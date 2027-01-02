// ため池の 栓：くさりを ひっぱると 水が ぬけ、池の 底に 階段が 出る。下は かっぱの 銭湯「かっぱの湯」
import * as THREE from './three.js';
import { model, hasModel, TEX } from './assets.js';
import { POND, pond, waterAt, heightAt } from './terrain.js';
import { hole, dry } from './ground.js';
import { surfaceAt } from './physics.js';
import { props } from './world.js';
import { player, cam } from './player.js';
import { ROOMS, room, addRoom, setRoom, fade, inRoom } from './rooms.js';
import { stage, caption } from './cast.js';
import { hush, say, alert } from './villagers.js';
import { life, wrong, saveLife, earn, heal, eat } from './store.js';
import { time } from './daynight.js';
import { spark, puff, splash, ring } from './fx.js';
import { sfx } from './audio.js';
import { later } from './timer.js';
import { join } from './sumu.js';
import { box, mesh, board, lam, me } from './parts.js';

const X = POND.x - 1,
  Z = POND.z, // 階段の まん中。東（さん橋）から 西へ おりる
  HX = 2.1,
  HZ = 1.25,
  DEEP = 2.4, // 水が 下がる ぶん
  POST = [POND.x + 11.5, POND.z + 1.75], // くさりの 柱
  HOLD = [POND.x + 12.2, POND.z + 1],
  N = 10, // 段
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = k => k * k * (3 - 2 * k),
  mix = (a, b, k) => a + (b - a) * k;
let scene,
  eye,
  A,
  O = null,
  base = 0, // 池の 底の 高さ
  top0 = 0, // いつもの 水面
  drained = false;
export const IKE_AT = HOLD;
export const isDry = () => drained;

// 石の 箱（もようは 大きさに あわせて くり返す）
function rock(w, h, d, tex, c, p, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d),
    u = g.attributes.uv,
    n = g.attributes.normal;
  for (let i = 0; i < u.count; i++) {
    const a = Math.abs(n.getX(i)) > 0.5 ? d : w,
      b = Math.abs(n.getY(i)) > 0.5 ? d : h;
    u.setXY(i, u.getX(i) * a * 0.5, u.getY(i) * b * 0.5);
  }
  const m = new THREE.Mesh(g, lam(c, { map: TEX[tex] }));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  p.add(m);
  return m;
}
const gray = k => new THREE.Color().setScalar(k).getHex();
function build() {
  if (O || !hasModel('ikesen')) return;
  base = heightAt(X, Z);
  top0 = waterAt(-60, 90) + pond.low;
  O = { low: 0 };
  // さん橋の 柱と くさり・立て札
  const y = surfaceAt(POST[0], POST[1] - 0.6, 90).y,
    g = (O.post = new THREE.Group());
  g.position.set(POST[0], y, POST[1]);
  box(0.17, 1.15, 0.17, 0x6b4d33, g, 0, 0.55, 0);
  const s = board([['ぬくな', 96]], 0.62, 0.34, '#f2ead2', '#b3271e', '#b3271e');
  s.position.set(0.1, 1.28, 0);
  s.rotation.y = Math.PI / 2;
  g.add(s);
  scene.add(g);
  O.link = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.055, 0.017, 6, 10),
    lam(0xb9bec2, { emissive: 0x22262a }),
    60
  );
  O.link.frustumCulled = false;
  scene.add(O.link);
  O.grip = mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 18), 0xc8342a, scene);
  // 栓
  O.sen = model('ikesen', scene);
  O.sen.scale.setScalar(1.75);
  O.sen.position.set(X, base - 0.3, Z);
  // 階段の 穴
  const q = (O.pit = new THREE.Group());
  q.position.set(X, base, Z);
  q.visible = false;
  scene.add(q);
  for (let i = 0; i < N; i++) {
    const k = 0.95 - i * 0.07,
      w = (HX * 2) / N;
    rock(w + 0.02, 0.5, HZ * 2, 'stone', gray(k), q, HX - w * (i + 0.5), -0.3 * i - 0.27, 0);
    rock(0.03, 0.3, HZ * 2, 'masonry', gray(k * 0.42), q, HX - w * i + 0.015, -0.3 * i - 0.2, 0); // けあげ
    box(0.05, 0.015, HZ * 2, gray(Math.min(1, k * 1.15)), q, HX - w * i - 0.02, -0.3 * i - 0.018, 0);
  }
  for (const s of [-1, 1]) {
    rock(HX * 2 + 0.6, 4, 0.3, 'masonry', 0x8c8c86, q, 0, -2, s * (HZ + 0.14));
    rock(HX * 2 + 1, 0.5, 0.5, 'stone', 0xd8d8d0, q, 0, 0.1, s * (HZ + 0.22)); // ふち石
  }
  rock(0.5, 0.5, HZ * 2 + 0.9, 'stone', 0xd8d8d0, q, -HX - 0.24, 0.1, 0);
  rock(0.3, 1.5, HZ * 2, 'masonry', 0x70706a, q, -HX - 0.13, -0.6, 0);
  // おくの 入口：あかりと のれん
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(HZ * 2, 2.2), new THREE.MeshBasicMaterial({ color: 0xffb765 }));
  lit.position.set(-HX - 0.1, -2.25, 0);
  lit.rotation.y = Math.PI / 2;
  q.add(lit);
  const n = board([['ゆ', 170]], HZ * 2 - 0.1, 0.95, '#23407a', '#fff8e6', '');
  n.position.set(-HX + 0.06, -1.75, 0);
  n.rotation.y = Math.PI / 2;
  n.material.emissive = new THREE.Color(0x3a3a3a);
  q.add(n);
  O.noren = n;
  const b = (O.lamp = new THREE.PointLight(0xffa850, 0, 7, 1.6));
  b.position.set(-HX + 0.7, -1.3, 0);
  // うずまき
  const w = (O.whirl = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader:
        'varying vec2 q; void main(){ q=position.xz; vec3 p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader:
        'uniform float t,k; varying vec2 q; void main(){ float r=length(q),a=atan(q.y,q.x); float s=sin(a*3.+log(r+.02)*9.+t*9.)*.5+.5; float f=smoothstep(.55,1.,s)*smoothstep(1.,.25,r); float h=smoothstep(.2,.02,r); gl_FragColor=vec4(mix(vec3(.82,.93,.92),vec3(.01,.03,.03),h),k*max(f*.75,h*.95)); }'
    })
  ));
  w.position.set(X, top0 + 0.02, Z);
  w.visible = false;
  scene.add(w);
  // 底に しずんで いた もの
  O.junk = [
    ['bicycle', 6, 4.5, 0.4, 1.35],
    ['stand', -7, -4, 0.3, 0.3],
    ['kakashi', -6.5, 5, 1.2, 1.1],
    ['anten', 0, 0, 0, 0]
  ]
    .filter(q => hasModel(q[0]))
    .map(([k, a, c, ry, rz]) => {
      const m = model(k, scene);
      m.position.set(X + a, heightAt(X + a, Z + c) + 0.1, Z + c);
      m.rotation.set(0, ry, rz);
      m.visible = false;
      return m;
    });
  // ぴちぴち はねる 魚
  O.fish = Array.from({ length: 9 }, (_, i) => {
    const m = model('fish', scene),
      a = i * 0.7 + 0.4,
      r = 4 + (i % 3) * 1.9;
    m.position.set(X + Math.cos(a) * r, 0, Z + Math.sin(a) * r);
    m.scale.setScalar(1.5 + (i % 3) * 0.5);
    m.visible = false;
    return { m, t: i * 0.3, x: m.position.x, z: m.position.z, v: 0, h: 0, y: heightAt(m.position.x, m.position.z) };
  });
  chain(0);
}
// くさり：柱から 水の 中へ。pull=ひっぱった 長さ
const M4 = new THREE.Matrix4(),
  Q4 = new THREE.Quaternion(),
  E3 = new THREE.Euler();
function chain(pull) {
  const y = O.post.position.y + 0.86,
    a = V(POST[0] - 0.08 + pull * 0.8, y + pull * 0.16, POST[1] - 0.12 - pull * 0.35),
    b = V(POST[0] - 5.5, top0 - 1, POST[1] - 0.9);
  for (let i = 0; i < 60; i++) {
    const k = i / 59;
    Q4.setFromEuler(E3.set(i % 2 ? 1.57 : 0, Math.atan2(b.x - a.x, b.z - a.z) + 1.57, 0.25));
    M4.compose(
      V(mix(a.x, b.x, k), mix(a.y, b.y, k) - Math.sin(k * Math.PI) * 0.35 * (1 - pull), mix(a.z, b.z, k)),
      Q4,
      V(1.35, 1, 1)
    );
    O.link.setMatrixAt(i, M4);
  }
  O.link.instanceMatrix.needsUpdate = true;
  O.grip.position.copy(a);
  O.grip.rotation.set(0, 1.2, 0);
}
// 水面の 高さ（low=下がった ぶん）
function setLow(v) {
  pond.low = v;
  if (!props.pondW) return;
  const p = props.pondW.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, top0 - v);
  p.needsUpdate = true;
  props.pondW.visible = v < DEEP - 0.05;
}
function open(on) {
  drained = on;
  hole.value.set(X, Z, on ? HX : 0, HZ);
  dry.value.set(POND.x, POND.z, 30, on ? 1 : 0);
  O.pit.visible = on;
  O.link.visible = O.grip.visible = !on;
  for (const m of O.junk) m.visible = on;
  for (const f of O.fish) f.m.visible = on;
}
const SEN = [POND.x + 17.5, POND.z + 4.6]; // 栓が おちる ところ（さん橋の よこの 岸）
function rest() {
  const x = SEN[0],
    z = SEN[1];
  O.sen.position.set(x, heightAt(x, z) + 0.35, z);
  O.sen.rotation.set(0.35, 0.6, -0.3);
}
function refill() {
  setLow(0);
  open(false);
  O.sen.position.set(X, base - 0.3, Z);
  O.sen.rotation.set(0, 0, 0);
  chain(0);
}

/* ---------- 栓を ぬく ---------- */
function pull() {
  let n = 0,
    k = 0,
    t = 0,
    ph = 0,
    back = null,
    s0 = null,
    bub = 0;
  const yaw = Math.atan2(HOLD[0] - X, HOLD[1] - Z);
  return {
    label: () => (ph ? '' : 'ひっぱる！'),
    hint: '',
    calm: true,
    quit: 'やめる',
    get film() {
      return ph > 0;
    },
    enter() {
      player.lock = true;
      player.hold = '';
      player.pos.set(HOLD[0], surfaceAt(HOLD[0], HOLD[1], 90).y, HOLD[1]);
      player.face = yaw + Math.PI; // 池の ほうを むく
      player.pose = 'pull';
      cam.yaw = yaw - 0.75;
      cam.pitch = 0.16;
      say(me, pickFirst(), 2.4);
    },
    exit() {
      back?.(time.hour);
      caption('');
      player.pose = null;
      if (!ph) chain(0);
      if (ph && !drained) {
        setLow(DEEP);
        open(true);
        rest();
      }
      O.whirl.visible = false;
      cam.yaw = yaw;
      cam.pitch = 0.3;
    },
    act() {
      if (ph) {
        t = 99;
        return;
      }
      n++;
      k = 1;
      player.shake = 0.06;
      sfx(n > 3 ? 'charge' : 'kishimi');
      splash(POST[0] - 4, POST[1] - 0.7, 0.4 + n * 0.3);
      if (n >= 4) {
        ph = 1;
        t = 0;
        sfx('pop');
        sfx('bigsplash');
        player.pose = null;
        hush();
        back = stage(time.hour);
        player.pose = 'floor';
        s0 = V(X, top0, Z);
        for (let i = 0; i < 4; i++) splash(X + rr(-1, 1), Z + rr(-1, 1), 3);
        life.ike = life.day;
        wrong('ike');
        A.fun('ike');
        caption('すぽーん！');
      }
    },
    update(dt) {
      t += dt;
      if (!ph) {
        k = Math.max(0, k - dt * 2.2);
        chain(Math.min(1, n * 0.14 + k * 0.35));
        return;
      }
      O.link.visible = O.grip.visible = false;
      const w = O.whirl.material.uniforms;
      w.t.value += dt;
      if (ph === 1) {
        // 栓が とんで いく
        const q = clamp(t / 1.9),
          y1 = heightAt(SEN[0], SEN[1]) + 0.35;
        O.sen.position.set(mix(X, SEN[0], q), mix(top0, y1, q) + Math.sin(q * Math.PI) * 9, mix(Z, SEN[1], q));
        O.sen.rotation.set(q * 9 + 0.35, 0.6, q * 6 - 0.3);
        eye.position.set(X + 17, top0 + 3.4, Z - 8.5);
        eye.lookAt(O.sen.position.clone().lerp(s0, 0.45));
        if (t > 1.9) {
          rest();
          sfx('stomp');
          for (let i = 0; i < 6; i++) puff(SEN[0] + rr(-1, 1), y1, SEN[1] + rr(-1, 1), 1.2, 1, 0xb8a888);
          ph = 2;
          t = 0;
          sfx('roll');
          caption('ゴボ　ゴボ　ゴボ……');
        }
      } else if (ph === 2) {
        // うずを まいて ぬける
        const q = clamp(t / 5.2),
          low = ease(q) * DEEP;
        setLow(low);
        O.whirl.visible = q < 0.93;
        O.whirl.position.y = top0 - low + 0.03;
        O.whirl.scale.setScalar(mix(3, 11, clamp(q * 3)) * mix(1, 0.45, clamp((q - 0.6) * 2.5)));
        w.k.value = clamp(q * 6) * clamp((0.95 - q) * 8);
        if ((bub -= dt) < 0) {
          bub = 0.55;
          sfx('plip', rr(0.35, 0.8));
          if (Math.random() < 0.5) sfx('splash');
          ring(X + rr(-5, 5), Z + rr(-4, 4), 2, top0 - low);
        }
        if (q > 0.35 && !O.pit.visible) open(true);
        const a = 0.95 + q * 0.5;
        eye.position.set(X + Math.sin(a) * 19, top0 + 9 - q * 2, Z + Math.cos(a) * 17);
        eye.lookAt(X, top0 - 1, Z);
        if (t > 5.2) {
          setLow(DEEP);
          ph = 3;
          t = 0;
          sfx('omen');
          caption('池の 底に、階段が ある。');
        }
      } else {
        const q = ease(clamp(t / 3.8));
        eye.position.set(X + mix(12, 4.9, q), base + mix(4.6, 1.75, q), Z + mix(4.5, 0.5, q));
        eye.lookAt(X - 0.9, base - mix(0.3, 1.0, q), Z);
        if (t > 4) A.end();
      }
      eye.fov = 50;
      eye.updateProjectionMatrix();
    }
  };
}
const pickFirst = () => (life.ike ? 'もう いっかい、ぬいちゃえ。' : '「ぬくな」って 書いて ある……。');

/* ---------- 階段を おりる ---------- */
function down() {
  let t = 0,
    st = 0,
    go = false;
  return {
    label: () => '',
    calm: true,
    enter() {
      player.lock = true;
      player.hold = '';
      player.pos.set(X + HX + 0.5, base, Z);
      player.face = -Math.PI / 2;
      player.auto = 1.6;
      cam.yaw = Math.PI / 2;
      cam.pitch = 0.42;
      addRoom(scene, 'sento');
      bath();
    },
    exit() {
      player.auto = 0;
    },
    act() {},
    update(dt) {
      t += dt;
      const x = X + HX + 0.5 - t * 1.5;
      player.pos.x = x;
      player.pos.y = base - clamp((X + HX - x) / (HX * 2)) * 3;
      if ((st -= dt) < 0) {
        st = 0.36;
        sfx('steps', 0.5, 1);
      }
      if (t > 1.7 && !go) {
        go = true;
        const r = ROOMS.sento;
        fade(() => {
          A.end();
          setRoom('sento');
          player.pos.set(r.in[0], 0, r.in[1] - 0.6);
          player.face = Math.PI;
          cam.yaw = 0;
          cam.pitch = 0.3;
          A.fun('sento');
          A.toast('かっぱの湯', '地下 1階', 3);
        });
      }
    }
  };
}

/* ---------- かっぱの湯 ---------- */
let B = null;
const BANDAI = [
    'いらっしゃい。……栓を ぬいたの、あんたか。',
    'きゅうに 湯が ふえたと 思ったら。……まあ、あったまって いき。',
    '創業 380年。上の 池は、うちの 貯水槽だよ。',
    'きゅうりは 持ちこみ 自由だ。',
    'お皿の 水は、シャンプーで あらわないで ください。',
    '人間の お客さんは、ひいひいじいちゃんの 代いらいだ。'
  ],
  GUEST = [
    'ふい〜。……お皿が かわく 心配の ない 場所は、ここだけだ。',
    '上の 世界は、まだ 暑いのかい。',
    '巨人も たまに 来るよ。足だけ 入れて 帰る。',
    'この絵は、わしが かいた。山の 高さは、ぜんぶ てきとうだ。',
    'つかりすぎると、ゆでガッパに なる。'
  ];
function kappa(x, y, z, f, s, towel) {
  const g = new THREE.Group(),
    b = model('kappa_body', g),
    h = model('kappa_head', g);
  h.position.set(0, 0.49, -0.01);
  g.position.set(x, y, z);
  g.rotation.y = f;
  g.scale.setScalar(s);
  if (towel) {
    const t = box(0.2, 0.05, 0.13, 0xf4f4f0, h, 0, 0.345, 0);
    t.castShadow = false;
  }
  ROOMS.sento.g.add(g);
  return { g, b, h, y, t: rr(0, 9) };
}
// おくの かべの ペンキ絵：日向町の 山と 川
function mural() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 340;
  const g = c.getContext('2d'),
    w = c.width,
    h = c.height,
    sky = g.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, '#3f92d2');
  sky.addColorStop(1, '#d4eefa');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const cloud = (x, y, s) => {
    g.fillStyle = '#ffffffe0';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(x + (i - 3) * 22 * s, y - Math.sin((i / 6) * 3.14) * 18 * s, 26 * s, 15 * s, 0, 0, 7);
      g.fill();
    }
  };
  cloud(170, 70, 1.3);
  cloud(820, 56, 1.5);
  cloud(930, 110, 0.8);
  const ridge = (y, a, f, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8)
      g.lineTo(x, y - Math.abs(Math.sin(x * f + a)) * 62 - Math.sin(x * f * 2.7 + a) * 14);
    g.lineTo(w, h);
    g.fill();
  };
  // 大きな 山（雪は なし。夏だから）
  g.fillStyle = '#4d7fae';
  g.beginPath();
  g.moveTo(230, 260);
  g.quadraticCurveTo(440, 190, 492, 58);
  g.lineTo(556, 58);
  g.quadraticCurveTo(610, 190, 830, 260);
  g.fill();
  g.fillStyle = '#8fb6d6';
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.moveTo(498 + i * 9, 60);
    g.lineTo(494 + i * 9 + (i - 3) * 16, 130 + (i % 3) * 26);
    g.lineTo(506 + i * 9 + (i - 3) * 9, 62);
    g.fill();
  }
  ridge(232, 0.4, 0.006, '#4f8a5e');
  ridge(262, 2.1, 0.009, '#2f6b45');
  // 川と 赤い 橋
  const r = g.createLinearGradient(0, 250, 0, h);
  r.addColorStop(0, '#8fd0ee');
  r.addColorStop(1, '#2f86c4');
  g.fillStyle = r;
  g.fillRect(0, 262, w, h);
  g.strokeStyle = '#ffffffb0';
  g.lineWidth = 2.5;
  for (let i = 0; i < 46; i++) {
    const x = (i * 197) % w,
      y = 270 + ((i * 53) % 66);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 18, y - 5, x + 38, y);
    g.stroke();
  }
  g.strokeStyle = '#c8342a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(640, 282);
  g.quadraticCurveTo(740, 226, 840, 282);
  g.stroke();
  g.lineWidth = 5;
  for (let x = 655; x < 830; x += 17) {
    const y = 282 - Math.sin(((x - 640) / 200) * 3.14) * 28;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 16);
    g.stroke();
  }
  // 松
  for (const [x, s] of [
    [70, 1.5],
    [955, 1.25]
  ]) {
    g.strokeStyle = '#5a3a24';
    g.lineWidth = 13 * s;
    g.beginPath();
    g.moveTo(x, h);
    g.quadraticCurveTo(x + 22 * s, h - 70 * s, x - 4 * s, h - 130 * s);
    g.stroke();
    g.fillStyle = '#1f5a34';
    for (const [a, b, q] of [
      [-30, 76, 46],
      [32, 98, 42],
      [-8, 132, 48],
      [18, 56, 34]
    ]) {
      g.beginPath();
      g.ellipse(x + a * s, h - b * s, q * s, 14 * s, 0, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px "Zen Kaku Gothic New", sans-serif';
  g.fillText('日向町　かっぱ画', 842, 328);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function bath() {
  if (B || !ROOMS.sento.g) return;
  const r = ROOMS.sento,
    g = r.g;
  B = { K: [] };
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(10.9, 3.1), new THREE.MeshLambertMaterial({ map: mural() }));
  pic.position.set(0, 3.2, -6.47);
  g.add(pic);
  // 湯
  B.water = new THREE.Mesh(
    new THREE.PlaneGeometry(8.75, 3.75, 24, 12).rotateX(-Math.PI / 2),
    new THREE.MeshPhongMaterial({
      color: 0x57b6bd,
      transparent: true,
      opacity: 0.78,
      shininess: 120,
      specular: 0xddffff,
      normalMap: TEX.water_n
    })
  );
  TEX.water_n.wrapS = TEX.water_n.wrapT = THREE.RepeatWrapping;
  B.water.position.set(0, 0.52, -4.3);
  g.add(B.water);
  // 池から おちて くる 水
  B.fall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.55, 3.05, 18, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { t: { value: 0 } },
      vertexShader:
        'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform float t; varying vec2 u; void main(){ float a=sin(u.x*44.+sin(u.y*7.+t*9.)*1.3)*.5+.5; float b=sin(u.x*90.+u.y*16.+t*26.)*.5+.5; gl_FragColor=vec4(mix(vec3(.36,.66,.68),vec3(.96,1.,1.),a*b*.9),.55+.4*a); }'
    })
  );
  B.fall.position.set(-2.4, 2.03, -4.6);
  g.add(B.fall);
  // のれん
  for (const [x, t] of [
    [-1.28, 'か'],
    [-0.43, 'っ'],
    [0.43, 'ぱ'],
    [1.28, '湯']
  ]) {
    const n = board([[t, 170]], 0.82, 0.82, '#23407a', '#fff8e6', '');
    n.position.set(x, 2.1, 2.66);
    g.add(n);
    (B.N ||= []).push(n);
  }
  const b = board(
    [
      ['入浴 50円', 46],
      ['足湯は むりょう', 30],
      ['きゅうり 10本で 1回', 24]
    ],
    1.3,
    0.9
  );
  b.position.set(-2.9, 2.0, 6.4);
  b.rotation.y = Math.PI;
  g.add(b);
  const K = B.K;
  K.push(kappa(-2.95, 1.0, 4.85, 1.35, 1.25, 0));
  K.push(kappa(-0.4, 0.18, -4.9, 0.25, 1.15, 1));
  K.push(kappa(2.9, 0.16, -5.1, -0.5, 1.05, 1));
  K.push(kappa(3.5, 0.15, -3.5, -1.5, 0.95, 0));
  const who = (k, i, label, lines, o) =>
    join(k, {
      g: K[i].g,
      label,
      pos: V(r.x + K[i].g.position.x, 0, K[i].g.position.z),
      tall: o.H,
      R: o.R,
      pitch: o.p,
      lines: () => lines,
      ...o.more
    });
  who('kappa0', 0, 'かっぱ（番台）', BANDAI, {
    H: 2.45,
    R: 1.4,
    p: 0.72,
    more: {
      deal: {
        l: 'コーヒー牛乳（100円）',
        f() {
          if (life.yen < 100) return 'お金が ないなら、きゅうりでも いいよ。';
          earn(-100);
          heal(30);
          eat(15);
          sfx('eat');
          return 'こしに 手を あてて のむのが、決まりだ。';
        }
      }
    }
  });
  who('kappa1', 2, 'ゆげの 中の かっぱ', GUEST, { H: 1.35, R: 1.9, p: 0.6, more: {} });
}
// 湯ぶねの ふちに すわって、足を つける
function soak() {
  let t = 0,
    st = 0;
  const r = ROOMS.sento;
  return {
    label: () => '立つ',
    hint: '',
    calm: true,
    enter() {
      player.lock = true;
      player.hold = '';
      player.pose = 'sit';
      player.pos.set(r.x + 1.6, 0.2, -2.42);
      player.face = Math.PI;
      cam.yaw = 2.5;
      cam.pitch = 0.16;
      sfx('splash');
      A.fun('ashiyu');
      say(me, 'はあ〜……。ごくらく。', 3);
    },
    exit() {
      player.pose = null;
      player.pos.set(r.x + 1.6, 0, -1.6);
      player.face = 0;
    },
    act() {
      A.end();
    },
    update(dt) {
      t += dt;
      if (time.hour < 21) time.sec += dt * 6;
      if ((st += dt) > 1) {
        st = 0;
        heal(6);
      }
      if (t > 4 && t - dt <= 4) {
        const k = B?.K[2];
        k &&
          say(
            { pos: V(r.x + k.g.position.x, 0, k.g.position.z), tall: 1.35, pitch: 0.6, label: 'かっぱ' },
            GUEST[0],
            4
          );
      }
    }
  };
}
// 牛乳の 冷蔵庫
const milk = () => {
  if (life.yen < 100) {
    sfx('ng');
    A.toast('100円 たりない', '', 2);
    return;
  }
  earn(-100);
  heal(30);
  eat(15);
  sfx('can');
  player.pose = 'eat';
  player.lock = true;
  later(1.1, () => sfx('eat'));
  later(2.2, () => {
    player.pose = null;
    player.lock = false;
    say(me, 'ぷはーっ！', 2);
  });
};

/* ---------- 場所 ---------- */
const free = () => !alert.on && !player.car && !player.bike;
export const ikeSpots = () => [
  {
    x: HOLD[0],
    z: HOLD[1],
    k: null,
    hide: 1,
    ok: p => !!O && !drained && room.key === null && free() && Math.hypot(p.x - HOLD[0], p.z - HOLD[1]) < 1.6,
    label: 'くさりを ひっぱる',
    go: () => A.mode(pull())
  },
  {
    x: X,
    z: Z,
    k: null,
    hide: 1,
    ok: p =>
      !!O &&
      drained &&
      room.key === null &&
      free() &&
      Math.hypot(p.x - X - HX - 0.7, p.z - Z) < 2.4 &&
      hasModel('room_sento'),
    label: '階段を おりる',
    go: () => A.mode(down())
  },
  { x: 0, z: 0, k: 'sento', hide: 1, ok: p => near(p, 'bath', 1.7), label: '足を つける', go: () => A.mode(soak()) },
  { x: 0, z: 0, k: 'sento', hide: 1, ok: p => near(p, 'milk', 1.1), label: 'コーヒー牛乳（100円）', go: milk }
];
const near = (p, s, r) => {
  if (room.key !== 'sento') return false;
  const q = inRoom('sento', s);
  return Math.hypot(p.x - q.x, p.z - q.z) < r;
};
export function initIke(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
}
let clock = 0;
export function updateIke(dt, busy) {
  if (!O) {
    if (scene) build();
    if (!O) return;
    if (life.ike === life.day) {
      setLow(DEEP);
      open(true);
      rest();
    }
  }
  clock += dt;
  // つぎの 朝や、襲来の ときは、もとどおり 水が ある
  if (drained && !busy && (life.ike !== life.day || alert.on) && room.key !== 'sento') refill();
  const p = player.pos;
  if (drained && p.x < 900 && Math.hypot(p.x - X, p.z - Z) < 60) {
    for (const f of O.fish) {
      if ((f.t -= dt) < 0) {
        f.t = rr(0.5, 2.6);
        f.v = rr(1.6, 2.8);
        f.r = rr(-2, 2);
      }
      f.v -= 9 * dt;
      f.h = Math.max(0, f.h + f.v * dt);
      if (!f.h) f.v = Math.max(0, f.v);
      f.m.position.set(f.x, f.y + 0.1 + f.h, f.z);
      f.m.rotation.set(
        1.45,
        (f.a = (f.a || 0) + (f.h ? (f.r || 0) * dt * 3 : 0)),
        f.h * 2 + Math.sin(clock * 22) * 0.16 * (f.h ? 1 : 0.2)
      );
    }
    O.noren.rotation.z = Math.sin(clock * 1.4) * 0.02;
    // 穴の まわりは ふち石で 入れない。東がわ（階段の 口）だけ あける
    if (!player.lock && p.y < base + 1.5) {
      const a = p.x - X,
        b = p.z - Z;
      if (Math.abs(a) < HX + 0.75 && Math.abs(b) < HZ + 0.75) {
        const e = [HX + 0.75 - a, HX + 0.75 + a, HZ + 0.75 - b, HZ + 0.75 + b],
          m = e.indexOf(Math.min(...e));
        if (m < 2) p.x = X + (m ? -1 : 1) * (HX + 0.75);
        else p.z = Z + (m === 2 ? 1 : -1) * (HZ + 0.75);
      }
    }
  }
  if (B && room.key === 'sento') {
    const w = B.water.geometry.attributes.position;
    for (let i = 0; i < w.count; i++)
      w.setY(i, Math.sin(w.getX(i) * 2.1 + clock * 1.9) * 0.016 + Math.sin(w.getZ(i) * 3 - clock * 2.3) * 0.013);
    w.needsUpdate = true;
    B.fall.material.uniforms.t.value = clock;
    const X0 = ROOMS.sento.x;
    if ((B.s = (B.s || 0) - dt) < 0) {
      B.s = 0.16;
      puff(X0 + rr(-4, 4), 0.7, rr(-6, -2.8), rr(0.5, 0.9), rr(1.4, 2.4), 0xe8f2f2);
      for (let i = 0; i < 3; i++)
        spark(
          X0 - 2.4 + rr(-0.5, 0.5),
          0.6,
          -4.6 + rr(-0.5, 0.5),
          rr(-1, 1),
          rr(1, 2.4),
          rr(-1, 1),
          0xc8e4e6,
          0.5,
          0.05
        );
    }
    if ((B.d = (B.d || 0) - dt) < 0) {
      B.d = rr(0.9, 1.6);
      sfx('plip', rr(0.5, 1.1));
    }
    B.K.forEach((k, i) => {
      const s = Math.sin(clock * 1.1 + k.t);
      if (i) k.g.position.y = k.y + s * 0.025;
      k.h.rotation.set(s * 0.05 + (i ? -0.06 : 0.05), Math.sin(clock * 0.4 + k.t * 2) * 0.35, 0);
      if (!i) {
        // 番台は、お客の ほうを 見る
        const a = Math.atan2(p.x - X0 - k.g.position.x, p.z - k.g.position.z) - k.g.rotation.y;
        k.h.rotation.y = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.1, 1.1);
      }
    });
    B.N.forEach((n, i) => (n.rotation.x = Math.sin(clock * 1.3 + i * 0.5) * 0.05));
  }
}
// 開発者メニュー・点検用
export const ikeDbg = {
  pull,
  get O() {
    return O;
  },
  at: HOLD,
  hole: [X, Z],
  dry() {
    build();
    life.ike = life.day;
    setLow(DEEP);
    open(true);
    rest();
    saveLife();
  }
};
