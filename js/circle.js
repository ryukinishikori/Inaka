// 南の 田んぼの ミステリーサークル。上から 見ると「へのへのもへじ」。まん中に 立つと 円盤に 吸い上げられる
import * as THREE from './three.js';
import { model, hasModel } from './assets.js';
import { crop } from './ground.js';
import { surfaceAt } from './physics.js';
import { player, cam } from './player.js';
import { room } from './rooms.js';
import { stage, caption } from './cast.js';
import { hush, say, laySays, alert } from './villagers.js';
import { life, saveLife, earn } from './store.js';
import { time } from './daynight.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { later } from './timer.js';
import { Rig, POSE } from './rig.js';
import { board, lam, me } from './parts.js';

export const CIRCLE = { x: 14, z: 186, r: 14.6 };
const { x: X, z: Z, r: R } = CIRCLE,
  SX = 5200, // 円盤の 中（とおい ところに おいて ある）
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = k => k * k * (3 - 2 * k),
  mix = (a, b, k) => a + (b - a) * k;
const $ = id => document.getElementById(id);
let scene,
  eye,
  A,
  O = null,
  Y = 0,
  still = 0,
  armed = true,
  clock = 0;
// となりの 銀河へ（js/ginga.js が 入れる）
export const far = { go: null };
export const hasCircle = () => life.day >= 2;

// たおす もよう（白い ところ）。北が 上
function face(c, color) {
  const g = c.getContext('2d'),
    k = c.width / 512;
  g.save();
  g.scale(k, k);
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 30;
  g.beginPath();
  g.arc(256, 256, 232, 0, 7);
  g.stroke();
  const S = (w, ...L) => {
    g.lineWidth = w;
    for (const f of L) {
      g.beginPath();
      f();
      g.stroke();
    }
  };
  for (const x of [156, 356]) {
    // へ の
    S(24, () => (g.moveTo(x - 56, 146), g.lineTo(x - 14, 106), g.lineTo(x + 58, 148)));
    S(17, () => (g.moveTo(x + 7, 198), g.quadraticCurveTo(x - 2, 240, x - 24, 254), g.arc(x, 228, 36, 2.35, 7.2)));
  }
  // も
  S(
    22,
    () => (
      g.moveTo(262, 216),
      g.quadraticCurveTo(246, 262, 250, 292),
      g.quadraticCurveTo(262, 334, 300, 318),
      g.lineTo(306, 290)
    ),
    () => (g.moveTo(222, 246), g.lineTo(292, 250)),
    () => (g.moveTo(218, 280), g.lineTo(288, 284))
  );
  // へ（口）
  S(28, () => (g.moveTo(164, 420), g.lineTo(230, 376), g.lineTo(350, 428)));
  g.restore();
}
const canvas = n => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
};
function build() {
  if (O || !hasModel('mothership')) return;
  O = {};
  Y = surfaceAt(X, Z, 90).y;
  const a = canvas(512),
    g = a.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 512);
  face(a, '#fff');
  const t = new THREE.CanvasTexture(a);
  t.flipY = false;
  crop.map.value = t;
  crop.at.value.set(X, Z, R);
  // たおれた 稲
  const b = canvas(1024),
    q = b.getContext('2d');
  q.fillStyle = '#8f9a4e';
  q.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * 1024,
      y = Math.random() * 1024,
      r = Math.atan2(y - 512, x - 512) + 1.57 + rr(-0.25, 0.25),
      l = rr(14, 34);
    q.strokeStyle = ['#b9bd6a', '#757f3c', '#a3aa5a', '#cfca80', '#5f6a32'][i % 5];
    q.lineWidth = rr(1.4, 3.2);
    q.beginPath();
    q.moveTo(x, y);
    q.lineTo(x + Math.cos(r) * l, y + Math.sin(r) * l);
    q.stroke();
  }
  const m = canvas(1024);
  face(m, '#fff');
  q.globalCompositeOperation = 'destination-in';
  q.drawImage(m, 0, 0);
  const d = new THREE.CanvasTexture(b);
  d.colorSpace = THREE.SRGBColorSpace;
  d.anisotropy = 4;
  O.mat = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2),
    lam(0xffffff, { map: d, transparent: true, alphaTest: 0.3 })
  );
  O.mat.position.set(X, Y + 0.13, Z);
  O.mat.receiveShadow = true;
  scene.add(O.mat);
  // 夜は ぼんやり 光る
  const w = new THREE.CanvasTexture(m);
  O.glow = new THREE.Mesh(
    O.mat.geometry,
    new THREE.MeshBasicMaterial({
      map: w,
      color: 0x58ffb0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  O.glow.position.set(X, Y + 0.2, Z);
  scene.add(O.glow);
  O.glow.visible = false;
}
const beam = (r0, r1, h) =>
  new THREE.Mesh(
    new THREE.CylinderGeometry(r0, r1, h, 40, 1, true).translate(0, h / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader:
        'varying vec2 u; varying float e; void main(){ u=uv; vec3 n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); e=abs(dot(n,normalize(-m.xyz))); gl_Position=projectionMatrix*m; }',
      fragmentShader:
        'uniform float t,k; varying vec2 u; varying float e; void main(){ float r=.75+.25*sin(u.y*60.-t*14.); gl_FragColor=vec4(vec3(.45,1.,.72)*r*k*(.18+.3*pow(e,1.5))*smoothstep(0.,.05,u.y),1.); }'
    })
  );
function ship() {
  if (O.ufo) return;
  O.ufo = new THREE.Group();
  model('mothership', O.ufo).scale.setScalar(0.42);
  scene.add(O.ufo);
  O.beam = beam(2.2, 4.6, 1);
  scene.add(O.beam);
  // 円盤の 中：丸い 部屋・台・宇宙人 3人
  const g = (O.in = new THREE.Group());
  g.position.set(SX, 0, 0);
  scene.add(g);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(8, 40, 20, 0, 6.3, 0, 1.6),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { t: { value: 0 }, w: { value: 0 } },
      vertexShader:
        'varying vec3 q; void main(){ q=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform float t,w; varying vec3 q; void main(){ float a=atan(q.z,q.x)/6.2832, y=q.y/8.; float p=step(.04,fract(a*24.))*step(.05,fract(y*7.)); vec3 c=mix(vec3(.05,.1,.12),vec3(.17,.27,.3),p)*(.55+.7*y); float i=floor(a*24.)+floor(y*7.)*24.; float b=step(.86,fract(sin(i*12.99)*437.5))*step(.3,fract(t*.6+fract(sin(i*7.1)*91.))); c+=b*p*mix(vec3(.1,.9,.6),vec3(.9,.5,.9),fract(i*.37))*.55; c+=vec3(.3,1.,.75)*smoothstep(.03,0.,abs(y-.14))*.8; float e=fract(sin(floor(a*110.)*12.99)*437.5); c=mix(c,vec3(.01,.02,.05),w*.85)+w*vec3(.6,.85,1.)*smoothstep(.72,1.,fract(y*.8+t*(1.6+e*2.)+e*7.))*step(.45,e)*1.3; gl_FragColor=vec4(c,1.); }'
    })
  );
  O.dome = dome.material;
  g.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(8, 48).rotateX(-Math.PI / 2), lam(0x2c3d42));
  floor.receiveShadow = true;
  g.add(floor);
  for (const [r, c] of [
    [1.25, 0x7dffcf],
    [3.9, 0x4aa8a0],
    [6.6, 0x4aa8a0]
  ]) {
    const e = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.05, r + 0.05, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: c })
    );
    e.position.y = 0.02;
    g.add(e);
  }
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.3, 40), lam(0x9fb4b8));
  pad.position.y = 0.15;
  pad.receiveShadow = true;
  g.add(pad);
  O.tube = beam(1.0, 1.05, 6);
  O.tube.position.y = 0.3;
  g.add(O.tube);
  O.men = [
    [-1.9, 1.5, 0.95],
    [1.95, 1.35, 1],
    [0.15, -2.5, 1.12]
  ].map(([x, z, s], i) => {
    const r = new Rig('alien');
    r.root.scale.setScalar(1.36 * s);
    r.root.position.set(x, 0, z);
    r.root.rotation.y = Math.atan2(-x, -z);
    g.add(r.root);
    if (i < 2) {
      const b = board([[i ? '分析' : '調査票', 60]], 0.2, 0.26, '#d8fff0', '#124a38', '#2f9a75');
      b.rotation.set(-1.1, 0, 0);
      b.position.set(0, 0.02, 0.06);
      r.handL.add(b);
    }
    return {
      r,
      label: ['調査員', '分析員', '艦長'][i],
      pos: new THREE.Vector3(SX + x, 0, z),
      tall: 1.75 * s,
      pitch: [0.62, 0.72, 0.42][i],
      talkT: 0
    };
  });
  // しらべる 手
  O.arm = new THREE.Group();
  const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8).translate(0, 1.2, 0), lam(0xaab8bc)),
    m2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), new THREE.MeshBasicMaterial({ color: 0x7dffcf }));
  O.arm.add(m1, m2);
  g.add(O.arm);
  g.visible = O.ufo.visible = O.beam.visible = false;
}
// 3とおりの やりとり。[だれが, せりふ]
const TALK = [
  () => [
    [0, 'コレガ 地球ノ ショウガクセイ……。'],
    [1, `シンチョウ 145センチ。ツカマエタ 生キ物、${A.stat().bug}シュルイ。`],
    [1, `宿題……${A.stat().page}ページ！？`],
    [2, 'スクナイ。キケンナ 生物ダ。返却スル。']
  ],
  () => [
    [0, 'マタ オマエカ。'],
    [1, '会員カード、オ持チデスカ。'],
    [0, 'スタンプ 10コデ、分解 1回 ムリョウデス。'],
    [2, '持ッテ イナイ ヨウダ。返却スル。']
  ],
  () => [
    [2, '今日ハ 定休日ノ ハズダ。'],
    [2, 'ダレガ 吸イ上ゲタ。'],
    [0, '……スミマセン。クセデ。'],
    [2, '返却スル。タイムカード、押シテ オケ。']
  ],
  () => [
    [0, '地球人ノ オナカヲ 調ベマス。'],
    [1, '……グゥ、ト 鳴リマシタ。宣戦布告 デショウカ。'],
    [2, 'ハラペコ ナダケダ。返却スル。'],
    [2, 'ツイデニ、カラアゲヲ 買ッテ キテ ホシイ。']
  ]
];
function lift() {
  let t = 0,
    ph = 0,
    back = null,
    T = [],
    i = -1,
    gap = 0;
  const y0 = Y + 0.15,
    first = !life.saware,
    beamOn = (x, y, z, h, k) => {
      O.beam.position.set(x, y, z);
      O.beam.scale.set(1, h, 1);
      O.beam.material.uniforms.k.value = k;
      O.beam.visible = k > 0.01;
    },
    phase = n => {
      ph = n;
      t = 0;
    };
  return {
    film: true,
    calm: true,
    label: () => '',
    enter() {
      ship();
      hush();
      back = stage(time.hour);
      $('app').classList.add('talky');
      player.pos.set(X, y0, Z);
      player.face = 0.3;
      player.pose = 'sky';
      say(me, '……ん？', 1.6);
      sfx('ufo', 5);
      O.ufo.visible = true;
      T = TALK[(life.saware || 0) % TALK.length]();
    },
    exit() {
      back?.(Math.min(21, time.hour + 1));
      $('app').classList.remove('talky');
      caption('');
      hush();
      O.ufo.visible = O.beam.visible = O.in.visible = false;
      O.mat.visible = true;
      player.pos.set(X + 0.4, surfaceAt(X, Z, 90).y, Z + 3);
      player.pose = player.act = null;
      O.dome.uniforms.w.value = 0;
      player.air = false;
      cam.yaw = 0.4;
      cam.pitch = 0.3;
      life.saware = (life.saware || 0) + 1;
      if (first) earn(500);
      saveLife();
      A.fun('ufo');
      if (this.far) return;
      A.toast('返却されました', first ? 'おわびに 500円 もらった' : '……首の うしろに「検品ずみ」', 4);
    },
    act() {
      if (ph < 2) {
        phase(2);
        this.inside();
      } else if (ph === 2 && t > 0.3) {
        if (i >= T.length - 1) this.ask();
        else gap = 0;
      } else if (ph === 3) A.end();
    },
    // となりの 銀河まで 乗って いくか
    ask() {
      if (this.asked) return;
      this.asked = 1;
      gap = 99;
      if (!far.go) return this.back();
      hush();
      say(O.men[2], 'コノアト、となりノ 銀河ヘ 行クガ。', 3);
      later(1.9, () => {
        if (ph !== 2) return;
        A.menu('宇宙人の さそい', '「となりの 銀河まで、乗ッテ イクカ」', [
          ['となりの 銀河まで 乗って いく', '', true, () => this.warp()],
          ['田んぼに おろして もらう', '', true, () => this.back()]
        ]);
        this.wait = 1;
      });
    },
    back() {
      if (ph !== 2 || this.down) return;
      this.wait = 0;
      sfx('pop');
      A.fade(() => {
        if (ph === 2) phase(3);
        this.fall();
      }, false);
    },
    warp() {
      this.wait = 0;
      phase(4);
      hush();
      sfx('ufo', 4);
      say(O.men[0], 'ツギハー、アンドロメダー。アンドロメダー。', 2.6);
      later(2.5, () => ph === 4 && say(O.men[1], 'オ出口ハ、足モト デス。', 1.8));
    },
    inside() {
      O.beam.visible = O.ufo.visible = false;
      O.in.visible = true;
      player.pos.set(SX, 0.3, 0);
      player.face = 0;
      player.pose = 'ears';
      sfx('charge');
      i = -1;
      gap = 0.9;
    },
    update(dt) {
      t += dt;
      const P = player.pos;
      O.beam.material.uniforms.t.value = O.tube.material.uniforms.t.value = O.dome.uniforms.t.value = clock;
      eye.fov = 50;
      if (ph === 0) {
        // 円盤が おりて くる
        const q = ease(clamp(t / 2.2)),
          uy = y0 + mix(75, 27, q);
        O.ufo.position.set(X, uy, Z);
        O.ufo.rotation.y = clock * 0.5;
        beamOn(X, y0, Z, uy - y0 - 1, clamp((t - 1.9) * 3));
        eye.position.set(X + 4.6, y0 + 0.9, Z + 8.6);
        eye.lookAt(X - 0.5, y0 + mix(1.6, 5.6, q), Z - 1);
        for (let n = 0; n < 2; n++)
          spark(X + rr(-6, 6), Y + 0.9, Z + rr(-6, 6), rr(-3, 3), rr(0, 2), rr(-3, 3), 0x9fae55, 0.8, 0.05);
        if (t > 2.9) {
          phase(1);
          player.pose = 'float';
          sfx('launch');
          say(me, 'うわあああ……', 2.4);
        }
      } else if (ph === 1) {
        // 上から：へのへのもへじ
        const q = ease(clamp(t / 4.6));
        P.set(X, y0 + q * 30, Z);
        player.face += dt * 2.4;
        O.ufo.visible = false;
        beamOn(X, y0, Z, 60, 0.28);
        eye.position.set(X, y0 + 47, Z + 7);
        eye.lookAt(X, y0, Z - 0.6);
        if (Math.random() < 0.5)
          spark(X + rr(-3, 3), y0 + rr(0, 20), Z + rr(-3, 3), 0, rr(4, 9), 0, 0x9fffd0, 0.9, 0.09, 0);
        if (t > 1 && t - dt <= 1) caption('へのへのもへじ……？');
        if (t > 4.7) {
          caption('');
          A.fade(() => {
            if (ph !== 1) return;
            phase(2);
            this.inside();
          }, false);
          t = -9;
        }
      } else if (ph === 2 || ph === 4) {
        const a = 0.5 + t * 0.045;
        eye.position.set(SX + Math.sin(a) * 5.4, 2.1, Math.cos(a) * 5.4);
        eye.lookAt(SX, 1.15, 0);
        O.tube.material.uniforms.k.value = 0.55 + 0.1 * Math.sin(clock * 5);
        O.arm.position.set(Math.sin(clock * 1.3) * 0.25, 0.95 + Math.sin(clock * 2.1) * 0.5, 0.75);
        O.arm.rotation.z = Math.sin(clock) * 0.1;
        O.men.forEach((m, j) => {
          const on = m.talkT > 0;
          m.talkT -= dt;
          m.r.set(
            on
              ? { ...POSE.idle(clock), ...POSE.talk(clock * 1.2) }
              : { ...POSE.idle(clock + j), lu: -0.7, lf: -1.3, hx: 0.16 },
            9,
            dt
          );
          m.r.apply();
        });
        const w = O.dome.uniforms.w;
        w.value += ((ph === 4 ? 1 : 0) - w.value) * (1 - Math.exp(-dt * 2.5));
        if (ph === 4) {
          player.pose = 'act';
          player.act = k => ({
            ...POSE.idle(k),
            lu: -0.5,
            ru: -0.5,
            lo: 0.5,
            ro: 0.5,
            lt: -0.25,
            rt: -0.25,
            ls: 0.5,
            rs: 0.5,
            tx: -0.1
          });
          eye.position.x += Math.sin(clock * 41) * 0.008;
          eye.position.y += Math.sin(clock * 53) * 0.008;
          if (t > 4.4 && !this.far) {
            this.far = 1;
            far.go([X + 0.4, Z + 3], () => A.end());
          }
        } else if (this.wait && $('card').hidden)
          this.back(); // とじた ときは、おろして もらう
        else if ((gap -= dt) < 0) {
          if (++i < T.length) {
            hush();
            say(O.men[T[i][0]], T[i][1], 3);
            gap = 2.1 + T[i][1].length * 0.045;
          } else this.ask();
        }
      } else {
        // 空から もどって くる
        if (!this.down) this.fall();
        const q = clamp(t / 1.1);
        P.set(X, y0 + (1 - q * q) * 34, Z);
        player.face += dt * (q < 1 ? 7 : 0);
        player.pose = q < 1 ? 'float' : 'floor';
        eye.position.set(X + 4.2, y0 + 1.5, Z + 6.4);
        eye.lookAt(X, y0 + 0.8 + (1 - q) * 3, Z);
        if (q >= 1 && !this.hit) {
          this.hit = 1;
          sfx('stomp');
          for (let n = 0; n < 12; n++)
            puff(X + rr(-1.4, 1.4), y0 + 0.2, Z + rr(-1.4, 1.4), rr(0.7, 1.3), rr(0.7, 1.2), 0xb9b27a);
          player.shake = 0.3;
        }
        if (t > 2.9) A.end();
      }
      eye.updateProjectionMatrix();
      laySays(eye);
    },
    fall() {
      if (this.down) return;
      this.down = 1;
      hush();
      O.in.visible = false;
      O.beam.visible = false;
      sfx('fall');
    }
  };
}
export function initCircle(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
}
export function updateCircle(dt, free) {
  clock += dt;
  if (!O) {
    if (!scene || !hasCircle() || player.pos.x > 900 || Math.hypot(player.pos.x - X, player.pos.z - Z) > 170) return;
    build();
    if (!O) return;
  }
  const p = player.pos,
    d = p.x > 900 ? 999 : Math.hypot(p.x - X, p.z - Z),
    n = time.night || 0;
  O.glow.visible = n > 0.1 && d < 140;
  O.glow.material.opacity = n * (0.16 + 0.05 * Math.sin(clock * 1.7));
  if (d > 5) armed = true;
  still =
    free && armed && d < 2.4 && room.key === null && !alert.on && !player.car && !player.bike && !player.air
      ? still + dt
      : 0;
  if (still > 0.9) {
    still = 0;
    armed = false;
    A.mode(lift());
  }
}
export const circleDbg = {
  lift,
  build,
  get O() {
    return O;
  }
};
