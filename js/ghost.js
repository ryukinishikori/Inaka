// へんな できごと その2：赤い ホタルの 夜と、お化け屋敷
import * as THREE from './three.js';
import { model, DATA } from './assets.js';
import { player, cam, warpTo } from './player.js';
import { surfaceAt, addBox } from './physics.js';
import { heightAt, riverDist, pondR } from './terrain.js';
import { time, weather, firefly, gloom } from './daynight.js';
import { room, ROOMS, setRoom, fade, fading } from './rooms.js';
import { sfx, jingle } from './audio.js';
import { GAMES } from './games.js';
import { rr, pick, clamp, shuffle } from './game.js';
import { say } from './villagers.js';
import { spark, puff } from './fx.js';
import { toast } from './memories.js';
import { life, saveLife, heal, earn } from './store.js';
import * as events from './events.js';
import { later } from './timer.js';

const $ = id => document.getElementById(id),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  lerp = (a, b, k) => a + (b - a) * k,
  V3 = THREE.Vector3,
  buzz = v => {
    try {
      navigator.vibrate?.(v);
    } catch {
      /* 対応していない */
    }
  };
let scene,
  eye,
  A = {};
const glowMat = {};
// 懐中電灯で 下から 照らした ような 明るさ（暗い 所でも 形が わかる）
let capT;
const cap = () => {
  if (capT) return capT;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0c1020';
  g.fillRect(0, 0, 128, 128);
  let q = g.createRadialGradient(60, 86, 4, 64, 72, 64);
  q.addColorStop(0, '#fffaf0');
  q.addColorStop(0.35, '#c4c0bc');
  q.addColorStop(0.75, '#4a4c60');
  q.addColorStop(1, '#10142a');
  g.fillStyle = q;
  g.beginPath();
  g.arc(64, 64, 64, 0, 7);
  g.fill();
  capT = new THREE.CanvasTexture(c);
  capT.colorSpace = THREE.SRGBColorSpace;
  return capT;
};
// 目の まえに 出る 顔。髪は 一本ずつ
let faceT;
const faceTex = () => {
  if (faceT) return faceT;
  const W = 512,
    H = 720,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    E = (x, y, rx, ry, col, blur = 0, rot = 0) => {
      g.save();
      g.filter = blur ? `blur(${blur}px)` : 'none';
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, rx, ry, rot, 0, 7);
      g.fill();
      g.restore();
    },
    grad = (x, y, r0, r1, L) => {
      const q = g.createRadialGradient(x, y, r0, x, y, r1);
      L.forEach(([k, v]) => q.addColorStop(k, v));
      return q;
    };
  E(256, 250, 205, 250, '#05060a', 14);
  g.fillStyle = grad(256, 640, 30, 300, [
    [0, '#8f979c'],
    [0.6, '#5c6570'],
    [1, '#22283200']
  ]);
  g.beginPath();
  g.moveTo(60, H);
  g.bezierCurveTo(80, 520, 190, 540, 214, 470);
  g.lineTo(298, 470);
  g.bezierCurveTo(322, 540, 432, 520, 452, H);
  g.fill();
  g.strokeStyle = '#30384588';
  g.lineWidth = 5;
  for (const [a, b] of [
    [214, 256],
    [298, 250]
  ]) {
    g.beginPath();
    g.moveTo(a, 500);
    g.quadraticCurveTo((a + b) / 2, 600, b, H);
    g.stroke();
  }
  g.fillStyle = grad(256, 300, 20, 220, [
    [0, '#dfe3e0'],
    [0.45, '#bcc4c4'],
    [0.8, '#717c86'],
    [1, '#2c3440']
  ]);
  g.beginPath();
  g.moveTo(256, 96);
  g.bezierCurveTo(372, 96, 392, 220, 372, 320);
  g.bezierCurveTo(358, 410, 312, 478, 256, 486);
  g.bezierCurveTo(200, 478, 154, 410, 140, 320);
  g.bezierCurveTo(120, 220, 140, 96, 256, 96);
  g.fill();
  for (const s of [-1, 1]) {
    const x = 256 + s * 55;
    E(x, 262, 44, 36, '#1c2030', 12, s * 0.18);
    E(x, 264, 31, 24, '#020204', 5, s * 0.14);
    E(x + s * -3, 266, 4.4, 4.8, '#f4f6f0', 1);
    E(x, 330, 16, 46, '#39425470', 12, s * -0.25);
    E(256 + s * 76, 384, 26, 54, '#2a324480', 16, s * 0.3);
  }
  E(256, 322, 9, 34, '#7d878f', 8);
  E(248, 344, 4, 3, '#20242e', 2);
  E(264, 344, 4, 3, '#20242e', 2);
  E(256, 414, 34, 56, '#1a1018', 9);
  E(256, 416, 24, 46, '#030103', 4);
  E(256, 376, 26, 5, '#8a7f82', 4);
  g.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const s = i % 2 ? 1 : -1,
      u = Math.random(),
      x0 = 256 + s * u * 120,
      over = u < 0.32 && Math.random() < 0.38,
      x1 = 256 + s * (over ? 20 + Math.random() * 60 : 96 + u * 84 + Math.random() * 30),
      x2 = 256 + s * (over ? 36 + Math.random() * 74 : 104 + Math.random() * 108),
      y2 = 500 + Math.random() * 230,
      v = (4 + Math.random() * 26) | 0;
    g.strokeStyle = `rgba(${v},${v + 2},${v + 8},${over ? 0.75 : 0.9})`;
    g.lineWidth = 0.7 + Math.random() * 2;
    g.beginPath();
    g.moveTo(x0 * 0.55 + 256 * 0.45, 70 + u * u * 70);
    g.bezierCurveTo(x0 + s * 24, 110, x1, 240, x2, y2);
    g.stroke();
  }
  const im = g.getImageData(0, 0, W, H),
    D = im.data;
  for (let i = 0; i < D.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    D[i] += n;
    D[i + 1] += n;
    D[i + 2] += n;
  }
  g.putImageData(im, 0, 0);
  faceT = new THREE.CanvasTexture(c);
  faceT.colorSpace = THREE.SRGBColorSpace;
  return faceT;
};
let faceM;
const face = () => {
  if (!faceM) {
    faceM = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 720 / 512),
      new THREE.MeshBasicMaterial({
        map: faceTex(),
        transparent: true,
        fog: false,
        depthTest: false,
        depthWrite: false
      })
    );
    faceM.renderOrder = 30;
    faceM.visible = false;
    faceM.frustumCulled = false;
    scene.add(faceM);
  }
  return faceM;
};
// t=0〜：とびだして くる 顔。カメラの まんまえに はりつく
function lunge(t) {
  const m = face(),
    k = Math.min(1, t * 7),
    d = lerp(2.2, 0.62, 1 - (1 - k) ** 2),
    f = TV0;
  eye.getWorldDirection(f);
  m.visible = true;
  m.position.copy(eye.position).addScaledVector(f, d);
  m.quaternion.copy(eye.quaternion);
  m.position.y += -0.04 + Math.sin(t * 90) * 0.006;
  m.rotateZ(Math.sin(t * 57) * 0.035);
  m.scale.setScalar(0.62 + Math.sin(t * 40) * 0.012);
  m.material.color.setScalar(Math.min(1.25, 0.2 + t * 9));
}
const TV0 = new V3(),
  unface = () => {
    if (faceM) faceM.visible = false;
  };
// 暗やみでも 見えるように、じぶんで うっすら 光る おばけ
function lit(name, k = 0.8, tint = 0xffffff) {
  const g = model(name);
  g.traverse(o => {
    if (!o.isMesh) return;
    const id = name + o.material.uuid + k + tint;
    o.material = glowMat[id] ||= new THREE.MeshMatcapMaterial({
      matcap: cap(),
      map: o.material.map || null,
      vertexColors: !!o.geometry.attributes.color,
      color: new THREE.Color(tint).multiplyScalar(k * 1.5),
      side: THREE.DoubleSide,
      fog: false
    });
    o.castShadow = false;
  });
  g.rotation.order = 'YXZ';
  return g;
}

/* ---------- 赤い ホタルの 夜 ---------- */
// 川や 池の そばで、ホタルが 赤く いっせいに 光る 夜が ある。ついて いくと……
const LINE = [
    [59, -272],
    [56.5, -240],
    [55, -213],
    [55, -190],
    [55, -171],
    [57, -140]
  ],
  PATH = [];
for (let i = 0; i < LINE.length - 1; i++) {
  const [a, b] = LINE[i],
    [c, d] = LINE[i + 1],
    n = Math.round(Math.hypot(c - a, d - b));
  for (let j = 0; j < n; j++) PATH.push([lerp(a, c, j / n), lerp(b, d, j / n)]);
}
const GOAL = PATH.length - 6;
export const night = { eerie: false, was: false, t: 0, seen: 0, on: false };
let gates,
  bulbs,
  dolls = [],
  ghost;
const toSun = () => {
  night.eerie = false;
};
export const planNight = () => {
  night.eerie = !A.done('horror') && !A.done('furi') ? life.day >= 2 || Math.random() < 0.5 : Math.random() < 0.38;
};
void toSun;
const nearWater = p => riverDist(p.x, p.z) < 24 || pondR(p.x, p.z) < 1.7;
export function initGhost(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
  planNight();
  yashikiOut();
}
function build() {
  if (gates) return;
  const red = new THREE.MeshLambertMaterial({ color: 0xa82416, emissive: 0x2c0604 }),
    post = new THREE.CylinderGeometry(0.13, 0.15, 3.1, 9).translate(0, 1.55, 0),
    beam = new THREE.BoxGeometry(4.1, 0.24, 0.3),
    b2 = new THREE.BoxGeometry(3.3, 0.17, 0.2),
    n = Math.floor(GOAL / 4.2);
  gates = new THREE.Group();
  const P = new THREE.InstancedMesh(post, red, n * 2),
    B = new THREE.InstancedMesh(beam, red, n),
    C = new THREE.InstancedMesh(b2, red, n),
    M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    one = new V3(1, 1, 1),
    up = new V3(0, 1, 0),
    L = [];
  for (let i = 0; i < n; i++) {
    const k = Math.min(PATH.length - 2, (5 + i * 4.2) | 0),
      [x, z] = PATH[k],
      [x2, z2] = PATH[k + 1],
      a = Math.atan2(x2 - x, z2 - z),
      c = Math.cos(a),
      s = -Math.sin(a),
      y = heightAt(x, z);
    q.setFromAxisAngle(up, a);
    for (const e of [-1, 1])
      P.setMatrixAt(
        i * 2 + (e > 0),
        M.compose(
          new V3(x + c * 1.5 * e, Math.min(y, heightAt(x + c * 1.5 * e, z + s * 1.5 * e)) - 0.1, z + s * 1.5 * e),
          q,
          one
        )
      );
    B.setMatrixAt(i, M.compose(new V3(x, y + 3.1, z), q, one));
    C.setMatrixAt(i, M.compose(new V3(x, y + 2.55, z), q, one));
    L.push(x + c * 1.25 * (i % 2 ? 1 : -1), y + 2.2, z + s * 1.25 * (i % 2 ? 1 : -1));
  }
  for (const m of [P, B, C]) {
    m.frustumCulled = false;
    gates.add(m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  bulbs = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { k: { value: 1 }, t: { value: 0 }, h: { value: 800 }, out_: { value: -1 } },
      vertexShader:
        'uniform float t,h; varying float b; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(h*1.5/-m.z,260.); b=.75+.25*sin(t*7.+position.z*3.)*sin(t*3.1+position.z); }',
      fragmentShader:
        'uniform float k; varying float b; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.4)*b*k; gl_FragColor=vec4(vec3(1.,.16,.07)*a*1.5+vec3(1.,.7,.4)*pow(max(0.,1.-r*4.),2.)*k,1.); }'
    })
  );
  bulbs.frustumCulled = false;
  gates.add(bulbs);
  gates.visible = false;
  scene.add(gates);
  for (const [i, k] of [22, 33, 43, 52, 60, 68, 75].entries()) {
    const [x, z] = PATH[k],
      d = lit('ichimatsu', 0.42);
    d.scale.setScalar(1.7);
    d.position.set(x + (i % 2 ? 1 : -1) * 1.15, surfaceAt(x + (i % 2 ? 1 : -1) * 1.15, z, 20).y, z);
    gates.add(d);
    dolls.push(d);
  }
  ghost = lit('yurei', 0.8);
  ghost.scale.setScalar(1.15);
  ghost.visible = false;
  scene.add(ghost);
}
// 道の どこに いるか。T = 進む 向き
const posOn = p => {
    let b = 0,
      d = 1e9;
    for (let i = 0; i < PATH.length; i++) {
      const q = (PATH[i][0] - p.x) ** 2 + (PATH[i][1] - p.z) ** 2;
      if (q < d) {
        d = q;
        b = i;
      }
    }
    return b;
  },
  dirOn = i => {
    const a = PATH[Math.max(0, i - 3)],
      b = PATH[Math.min(PATH.length - 1, i + 3)];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  };
const VOICE = [
  ['…………', 'ねえ'],
  ['うしろから', 'おーい、ごはんよー。……どうして こっちを 見ないの？'],
  ['うしろから', 'おとしものですよ'],
  ['すぐ うしろから', 'いっしょに かえろ']
];
function follow() {
  return {
    bgm: 'horror',
    quit: 'やめる',
    label() {
      return this.st === 1 ? 'ふりかえる' : '';
    },
    hint: '',
    enter() {
      player.lock = true;
      this.st = 0;
      this.t = 0;
      night.on = true;
      build();
      fade(() => {
        const [x, z] = PATH[2];
        setRoom(null);
        warpTo(x, z, dirOn(2));
        cam.pitch = 0.2;
        gates.visible = true;
        gloom.k = gloom.want = 1;
        firefly.off = 1;
        this.y0 = cam.yaw;
      });
      later(0.95, () => {
        if (A.mode() !== this) return;
        this.st = 1;
        player.lock = false;
        player.run = 0.5;
        player.hold = '';
        $('dark').hidden = false;
        toast(
          '赤い 鳥居の 道',
          '知らない 道だ。おくに、白い 明かりが 見える。\nおじいちゃんが 言っていた。「なにが あっても、ふりかえるな」',
          4.5
        );
      });
      this.d = 17;
      this.v = 0;
      this.s = 0;
      this.h = 1;
      this.sh = 2;
    },
    exit() {
      if (this.st !== 2) unface();
      night.on = false;
      night.eerie = false;
      gloom.want = 0;
      gloom.k = 0;
      gates.visible = ghost.visible = false;
      player.run = 1;
      firefly.off = 0;
      firefly.k = 0;
      $('dark').hidden = true;
      $('dark').classList.remove('deep');
      $('whis').hidden = true;
      if (this.st < 2) fade(() => home(false));
    },
    whis(a, b) {
      const e = $('whis');
      e.hidden = false;
      e.innerHTML = '<i></i><b></b>';
      e.firstChild.textContent = a;
      e.lastChild.textContent = `「${b}」`;
      e.classList.remove('in');
      void e.offsetWidth;
      e.classList.add('in');
      sfx('whisper');
    },
    act() {
      if (this.st === 1) {
        cam.yaw += Math.PI * 0.9;
        this.look();
      }
    },
    look() {
      if (this.st !== 1) return;
      this.st = 2;
      player.lock = true;
      player.speed = 0;
      this.t = 0;
      $('whis').hidden = true;
      sfx('scare');
      buzz([200, 60, 300]);
      player.shake = 0.5;
      $('dark').classList.remove('deep');
      cam.pitch = 0.05;
      ghost.visible = true;
      this.near = 1;
      A.fun('furi');
    },
    update(dt, now) {
      this.t += dt;
      bulbs.material.uniforms.t.value = now;
      if (this.st === 0) return;
      const p = player.pos;
      if (this.st === 2) {
        ghost.visible = false;
        lunge(this.t);
        if (this.t > 1.15 && !this.done) {
          this.done = 1;
          fade(() => {
            unface();
            home(true);
          });
          later(0.44, () => A.setMode(null));
        }
        return;
      }
      if (this.st === 3) {
        player.auto = 0;
        return;
      }
      const i = posOn(p),
        k = i / GOAL,
        T = dirOn(i);
      this.s = Math.max(this.s, k);
      const off = Math.hypot(PATH[i][0] - p.x, PATH[i][1] - p.z);
      if (off > 1.25) {
        p.x += (PATH[i][0] - p.x) * (1 - 1.2 / off);
        p.z += (PATH[i][1] - p.z) * (1 - 1.2 / off);
      }
      this.v = player.speed;
      const sp = 2.05 + k * 0.75;
      this.d = Math.min(18, this.d + (this.v * (Math.cos(wrap(player.face - T)) > 0 ? 1 : -1) - sp) * dt);
      const back = Math.abs(wrap(cam.yaw + Math.PI - T));
      if (this.t > 1.5) {
        if (back > 2) {
          this.look();
          return;
        }
        if (back > 1.35 && !this.w) {
          this.w = 1;
          this.whis('だれかの 声', 'そう、そのまま……こっち');
        }
        if (back < 1) this.w = 0;
      }
      if (this.d < 0.9) {
        this.whis('耳もと', 'つかまえた');
        this.look();
        return;
      }
      if ((this.sh -= dt) < 0) {
        this.sh = clamp(this.d * 0.16, 0.5, 2.4);
        sfx('steps', clamp(1.5 - this.d * 0.07, 0.3, 1.4), 2, 0.3);
        if (this.d < 6) sfx('heart', 1);
      }
      $('dark').classList.toggle('deep', this.d < 7);
      for (const d of dolls) d.rotation.y = Math.atan2(p.x - d.position.x, p.z - d.position.z);
      const gi = Math.max(0, i - Math.round(this.d));
      ghost.visible = back > 1.1;
      ghost.position.set(
        PATH[gi][0],
        surfaceAt(PATH[gi][0], PATH[gi][1], p.y + 2).y + 0.1 + Math.sin(now * 2) * 0.06,
        PATH[gi][1]
      );
      ghost.rotation.set(0, T, 0);
      for (const [j, at] of [0.16, 0.4, 0.62, 0.82].entries())
        if (k > at && !(this.vo > j)) {
          this.vo = j + 1;
          this.whis(...VOICE[j]);
        }
      bulbs.material.uniforms.k.value = k > 0.72 ? (Math.random() < 0.5 ? 0.15 : 0.5) : 1;
      if (i >= GOAL) {
        this.st = 3;
        player.lock = true;
        $('whis').hidden = true;
        gloom.want = 0;
        sfx('bell');
        firefly.off = 0;
        fade(() => {
          A.setMode(null);
          const q = PATH[PATH.length - 1];
          warpTo(q[0], q[1], dirOn(GOAL));
        }, false);
        later(0.9, () => {
          A.fun('horror');
          jingle();
          heal(40);
          earn(500);
          toast(
            'ふりかえらなかった',
            '気がつくと、いつもの 道に 立っていた。\n手の 中に、だれかの お守りと 500円。「えらいね」と、うしろで 声が した。',
            4.5
          );
        });
      }
    }
  };
}
function home(caught) {
  setRoom('home');
  const r = ROOMS.home,
    b = r.d.spot.bed;
  warpTo(r.x + b[0] + 0.1, b[1] + 1.3, Math.PI * 0.5, 0);
  cam.yaw = 0.7;
  cam.pitch = 0.5;
  ghost.visible = false;
  player.lock = false;
  if (!caught) {
    toast('うちに にげかえった', 'ふとんを 頭まで かぶった。', 3);
    return;
  }
  life.hp = Math.max(25, life.hp - 20);
  saveLife();
  later(0.5, () =>
    toast('……ゆめ？', 'ふとんの 中で 目が さめた。\nまくらもとに、ぬれた 足あとが ふたつ ついている。', 4.5)
  );
}
export const redSpot = {
  x: 0,
  z: 0,
  k: null,
  hide: 1,
  ok: p => !room.key && firefly.k > 0.5 && !events.busy() && nearWater(p),
  label: '赤い ホタルを 追う',
  go: () => A.setMode(follow())
};
export const startHorror = () => {
  night.eerie = true;
  A.setMode(follow());
};
export function updateGhost(dt, now, free) {
  const n = time.night > 0.55;
  if (n && !night.was) {
    night.was = true;
    night.t = night.seen = 0;
  } else if (!n && night.was && time.night < 0.3) {
    night.was = false;
    planNight();
  }
  if (!night.on) {
    const w = n && night.eerie && !events.busy() && weather.rain < 0.3 ? 1 : 0;
    firefly.k += clamp(w - firefly.k, -dt * 0.4, dt * 0.25);
    if (w && firefly.k > 0.9 && !room.key && free && nearWater(player.pos)) {
      night.t += dt;
      if (!night.seen && night.t > 1) {
        night.seen = 1;
        sfx('hyudoro');
        toast(
          'ホタルの 色が……',
          '赤い。しかも、いっせいに 光って、いっせいに 消える。\nまるで、どこかへ 来いと 言っている みたいに。',
          4.5
        );
      }
    }
  }
  void now;
  void fading;
}

/* ---------- お化け屋敷 ---------- */
const OB = { x: -217, z: -28, ry: Math.PI / 2 };
export const obakeDoor = [OB.x + 6.3, OB.z];
const SIGN = [3.75, 4.08, 7, 1.37];
function sign(m) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 200;
  const g = c.getContext('2d'),
    draw = () => {
      g.fillStyle = '#15100f';
      g.fillRect(0, 0, 1024, 200);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${(70 + Math.random() * 40) | 0},${(44 + Math.random() * 20) | 0},34,.16)`;
        g.fillRect(0, Math.random() * 200, 1024, Math.random() * 3);
      }
      g.font = '800 148px "Shippori Mincho B1","Hiragino Mincho ProN",serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      [...'お化け屋敷'].forEach((t, i) => {
        g.save();
        g.translate(150 + i * 181, 104 + [5, -7, 3, -4, 7][i]);
        g.rotate([-0.07, 0.05, -0.04, 0.08, -0.05][i]);
        g.fillStyle = '#d8301c';
        g.shadowColor = '#ff401880';
        g.shadowBlur = 18;
        g.fillText(t, 0, 0);
        g.restore();
      });
      for (let i = 0; i < 9; i++) {
        const x = 90 + Math.random() * 850,
          l = 18 + Math.random() * 40;
        g.fillStyle = '#b02414';
        g.fillRect(x, 130, 3.4, l);
        g.beginPath();
        g.arc(x + 1.7, 130 + l, 3.4, 0, 7);
        g.fill();
      }
    };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  document.fonts?.ready.then(() => {
    draw();
    t.needsUpdate = true;
  });
  const p = new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN[2], SIGN[3]),
    new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 })
  );
  p.position.set(0, SIGN[0], SIGN[1]);
  m.add(p);
}
function yashikiOut() {
  const m = model('obakeya', scene);
  m.position.set(
    OB.x,
    Math.min(
      heightAt(OB.x - 4, OB.z - 4),
      heightAt(OB.x + 4, OB.z + 4),
      heightAt(OB.x + 4, OB.z - 4),
      heightAt(OB.x - 4, OB.z + 4)
    ) + 0.03,
    OB.z
  );
  m.rotation.y = OB.ry;
  m.traverse(o => {
    o.receiveShadow = true;
  });
  sign(m);
  addBox(OB.x, OB.z, 9.2, 8.6, 5.2, -99, 99, OB.ry);
}
// ちょうちんの 赤い 明かり（光の 玉と、床の まるい 光）
let lamps;
const LAMP = [
  [7.3, 8],
  [1, 5.75],
  [-7.6, 2],
  [6, 0.25],
  [7.6, -3],
  [-2, -5.25],
  [-7.6, -8],
  [4.5, -10.7],
  [-3, 10.6],
  [-6.5, 5.6]
];
function lampOn(X) {
  if (!lamps) {
    lamps = new THREE.Group();
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        LAMP.flatMap(([x, z]) => [x, 2.35, z]),
        3
      )
    );
    const p = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 }, h: { value: 800 } },
        vertexShader:
          'uniform float t,h; varying float b; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(h*2.4/-m.z,420.); b=.8+.2*sin(t*8.+position.x*3.)*sin(t*3.3+position.z); }',
        fragmentShader:
          'varying float b; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.2,.08)*pow(max(0.,1.-r),2.2)*b*.75,1.); }'
      })
    );
    p.frustumCulled = false;
    lamps.add(p);
    const c = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
      col = [];
    for (let i = 0; i < c.attributes.position.count; i++) {
      const v = i ? 0 : 1;
      col.push(v, v, v);
    }
    c.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const f = new THREE.InstancedMesh(
        c,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color: 0x7a2010,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }),
        LAMP.length
      ),
      M = new THREE.Matrix4();
    LAMP.forEach(([x, z], i) => f.setMatrixAt(i, M.makeScale(3.1, 1, 3.1).setPosition(x, 0.03, z)));
    f.frustumCulled = false;
    lamps.add(f);
    lamps.p = p;
    scene.add(lamps);
  }
  lamps.position.x = X;
  lamps.visible = true;
}
let dollI;
const M4 = new THREE.Matrix4(),
  QT = new THREE.Quaternion(),
  UP = new V3(0, 1, 0),
  ONE = new V3(1.25, 1.25, 1.25),
  TV = new V3();
const SC = [
  // 場所, おばけの 出かた
  { id: 'ido', ok: (x, z) => z > 5.5 && x > -6.9, say: ['ぴちゃん……', '井戸の ほうから、水の 音'] },
  { id: 'ningyo', ok: (x, z) => z < 5.4 && z > 0 && x < 1.6, say: ['……くすくす', '人形の 数が、ひとつ たりない'] },
  {
    id: 'rokuro',
    ok: (x, z) => z < 0 && z > -5.5 && x > -5.2,
    say: ['ずる……ずる……', 'しょうじの むこうで、なにか のびた']
  },
  { id: 'kasa', ok: (x, z) => z < -5.5 && x < 6.6, say: ['から……ころ……', 'お墓の かげから げたの 音'] },
  { id: 'haka', ok: (x, z) => z < -5.5 && x < 1.2, say: ['…………', '急に、しずかに なった'] },
  { id: 'last', ok: (x, z) => z < -5.5 && x < -4.1, say: ['出口だ！', '……ほんとうに？'] }
];
GAMES.obake = {
  id: 'obake',
  chap: '町の 西の はずれ',
  name: 'お化け屋敷 きもだめし',
  rule: '音が したら 来る！　おばけが 出る しゅんかんに「目を つぶる」と こわくない。ただし、つぶった ままだと どんどん こわく なる。',
  medal: [84, 56, 28],
  unit: '点',
  bgm: 'horror',
  free: true,
  wait: 0.8,
  btn: g => (g.shut ? 'つぶっている' : '目を つぶる'),
  hud: g => `${Math.max(0, Math.round(g.score))}点`,
  tip: '出口まで 歩こう。「目を つぶる」は おしっぱなし',
  setup(g) {
    setRoom('obake');
    g.X = ROOMS.obake.x;
    g.put(g.X - 7.2, 7, Math.PI / 2, 0);
    cam.yaw = Math.PI * 1.5;
    cam.pitch = 0.2;
    gloom.k = gloom.want = 1;
    $('dark').hidden = false;
    lampOn(g.X);
    player.hold = '';
    player.camDist = 2.9;
    Object.assign(g, {
      score: 100,
      fear: 0.1,
      shut: 0,
      S: SC.map(s => ({ ...s, st: 0, u: 0 })),
      hb: 0,
      run: null,
      seen: 0,
      lk: 0
    });
    g.say_ = '';
    if (!dollI) {
      let geo, mat;
      model('ichimatsu').traverse(o => {
        if (o.isMesh && !geo) {
          geo = o.geometry;
          mat = o.material;
        }
      });
      dollI = new THREE.InstancedMesh(
        geo,
        new THREE.MeshMatcapMaterial({
          matcap: cap(),
          map: mat.map || null,
          vertexColors: !!geo.attributes.color,
          color: 0xb0a8b8
        }),
        DATA.obake.spot.dolls.length
      );
      dollI.frustumCulled = false;
    }
    g.obj(dollI, 0, 0, 0);
    g.yu = lit('yurei', 0.75);
    g.obj(g.yu, g.X - 4.6, -2.2, 9.2);
    g.yu.visible = false;
    g.fly = lit('ichimatsu', 0.8);
    g.obj(g.fly);
    g.fly.visible = false;
    g.ro = lit('rokuro', 0.8);
    g.ro.scale.setScalar(1.5);
    g.obj(g.ro);
    g.ro.visible = false;
    g.neck = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xa89484 }),
      40
    );
    g.neck.frustumCulled = false;
    g.obj(g.neck);
    g.neck.visible = false;
    g.ka = [0, 1, 2].map(() => {
      const k = lit('karakasa', 0.75);
      k.visible = false;
      return g.obj(k);
    });
    g.yu2 = [0, 1].map(() => {
      const k = lit('yurei', 0.7, 0xa8c8ff);
      k.visible = false;
      return g.obj(k);
    });
    g.end = lit('yurei', 0.8, 0xffe8d0);
    g.obj(g.end, g.X - 6.9, 0.05, -7.6);
    g.end.rotation.y = 0.5;
    g.end.visible = false;
  },
  act(g) {
    g.shut = 1;
    $('lids').classList.add('on');
  },
  up(g) {
    g.shut = 0;
    $('lids').classList.remove('on');
  },
  hit(g, s) {
    if (g.shut) {
      g.pop('見なかった ことに した！', 'ok');
      sfx('just');
      g.fear = Math.max(0, g.fear - 0.1);
      return false;
    }
    g.seen++;
    g.score -= 14;
    g.fear += 0.27;
    g.pop(pick(['ギャーーーッ！！', 'うわあああ！！', 'でたーーーっ！！']), 'big');
    sfx('scare');
    buzz([120, 40, 200]);
    player.shake = 0.4;
    const f = $('hurt');
    f.classList.remove('on');
    void f.offsetWidth;
    f.classList.add('on');
    void s;
    return true;
  },
  update(g, dt, now) {
    const p = player.pos,
      x = p.x - g.X,
      z = p.z,
      X = g.X;
    g.fear = clamp(g.fear + dt * (g.shut ? 0.11 : -0.022));
    g.hb -= dt;
    if (g.hb < 0) {
      g.hb = lerp(1.5, 0.5, g.fear);
      sfx('heart', 0.5 + g.fear * 0.8);
    }
    g.gauge(g.fear, null);
    player.run = g.shut ? 0.45 : 0.8;
    if (g.fear >= 1) {
      g.pop('もう むり！！', 'ng');
      g.score = Math.min(g.score, 20);
      this.end_(g);
      return;
    }
    lamps.p.material.uniforms.t.value = now;
    DATA.obake.spot.dolls.forEach(([a, b, c], i) => {
      QT.setFromAxisAngle(UP, Math.atan2(p.x - X - a, p.z - c));
      dollI.setMatrixAt(
        i,
        M4.compose(TV.set(X + a, b, c), QT, i === 16 && g.S[1].st > 1 ? TV.clone().set(0, 0, 0) : ONE)
      );
    });
    dollI.instanceMatrix.needsUpdate = true;
    for (const s of g.S) {
      if (s.st === 0 && s.ok(x, z) && !g.S.some(o => o.st === 1)) {
        s.st = 1;
        s.u = rr(1, 1.9);
        g.pop(s.say[0], 'yo');
        g.env.hint(s.say[1]);
        sfx(s.id === 'kasa' ? 'knock' : s.id === 'ningyo' ? 'whisper' : s.id === 'last' ? 'ok' : 'hyudoro');
      } else if (s.st === 1) {
        s.u -= dt;
        if (s.u < 0) {
          s.st = 2;
          s.u = 0;
          g.env.hint('');
          s.got = this.hit(g, s);
          this[s.id + '_0']?.(g, s, x, z);
        }
      } else if (s.st === 2) {
        s.u += dt;
        this[s.id](g, s, dt, now, x, z);
      }
    }
    if (z < -8.8 && x < -5.4 && g.S[5].st === 3) {
      this.end_(g);
      return;
    }
    if (g.t > 150) this.end_(g);
  },
  end_(g) {
    unface();
    $('lids').classList.remove('on');
    g.shut = 0;
    if (g.fear < 1) {
      sfx('ok');
      g.end.visible = true;
    }
    g.finish(Math.max(0, Math.round(g.score)));
  },
  face(o, p) {
    o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z);
  },
  front(g, d, h = 0) {
    const f = new V3();
    eye.getWorldDirection(f);
    return eye.position
      .clone()
      .addScaledVector(f, d)
      .add(new V3(0, h, 0));
  },
  ido(g, s, dt, now) {
    const y = g.yu,
      u = s.u;
    y.visible = true;
    if (s.got && u < 0.95) {
      lunge(u);
      y.visible = false;
    } else {
      if (s.got && u < 1.2) unface();
      y.position.set(g.X - 4.6, Math.min(0.55, -1.6 + u * 2.2) + Math.sin(now * 2) * 0.05, 9.2);
      if (Math.random() < dt * 14)
        spark(
          y.position.x + rr(-0.3, 0.3),
          y.position.y + rr(0.4, 1.6),
          y.position.z + rr(-0.3, 0.3),
          0,
          0,
          0,
          0x8ac8e8,
          0.6,
          0.05
        );
    }
    this.face(y, player.pos);
    if (u > 9) {
      y.visible = false;
      s.st = 3;
    }
  },
  ningyo(g, s, dt, now) {
    const d = g.fly,
      u = s.u;
    d.visible = true;
    if (s.got && u < 1) {
      d.scale.setScalar(2.2);
      d.position.copy(this.front(g, lerp(2.4, 0.7, Math.min(1, u * 5)), -0.92));
      d.rotation.z = Math.sin(now * 34) * 0.2;
    } else {
      const a = now * 1.4;
      d.scale.setScalar(1.5);
      d.position.set(player.pos.x + Math.sin(a) * 1.5, 0.9 + Math.sin(now * 3) * 0.3, player.pos.z + Math.cos(a) * 1.5);
      d.rotation.z = 0;
    }
    this.face(d, u < 1 ? eye.position : player.pos);
    if (player.pos.z < 0 || u > 12) {
      d.visible = false;
      s.st = 3;
      if (u > 2) puff(d.position.x, d.position.y, d.position.z, 0.5, 0.6, 0xc0b0c0);
    }
  },
  rokuro_0(g) {
    g.pop('首が のびてきた！　にげろ！', 'ng');
    g.hx = new V3(g.X - 7.4, 1.5, -4.9);
  },
  rokuro(g, s, dt, now, x, z) {
    const r = g.ro,
      p = player.pos,
      u = s.u;
    r.visible = g.neck.visible = true;
    const tx = p.x - 0.55,
      tz = p.z,
      sp = s.got && u < 0.6 ? 9 : 2.75 + u * 0.1;
    TV.set(tx, 1.45 + Math.sin(now * 3) * 0.12, tz).sub(g.hx);
    const l = TV.length();
    g.hx.addScaledVector(TV, Math.min(1, (sp * dt) / (l || 1)));
    r.position.copy(g.hx);
    this.face(r, p);
    r.rotation.z = Math.sin(now * 2.3) * 0.25;
    const a = new V3(g.X - 7.9, 0.9, -5.1);
    for (let i = 0; i < 40; i++) {
      const k = i / 39,
        w = Math.sin(k * 9 - now * 3) * 0.22 * Math.sin(k * 3.14);
      M4.makeTranslation(
        lerp(a.x, g.hx.x, k) + w * 0.4,
        lerp(a.y, g.hx.y - 0.1, k) + w + Math.sin(k * 3.14) * 0.5,
        lerp(a.z, g.hx.z, k) + Math.cos(k * 7 + now * 2) * 0.2 * Math.sin(k * 3.14)
      );
      g.neck.setMatrixAt(i, M4);
    }
    g.neck.instanceMatrix.needsUpdate = true;
    if (l < 0.85 && u > 1.2 && (g.lk -= dt) < 0) {
      g.lk = 1.6;
      g.score -= 6;
      g.fear += 0.1;
      g.pop('ぺろっ。なめられた！', 'ng');
      sfx('splat');
    }
    if (z < -5.6 || u > 20) {
      s.st = 3;
      r.visible = g.neck.visible = false;
    }
    void x;
  },
  kasa(g, s, dt, now) {
    const u = s.u;
    g.ka.forEach((k, i) => {
      k.visible = true;
      const t = u - i * 0.25,
        h = Math.abs(Math.sin(t * 5.2)) * 0.9;
      if (t < 0) {
        k.visible = false;
        return;
      }
      const a = i * 2.1 + u * 0.9,
        R = 1.9;
      k.position.set(
        lerp(g.X + [4.1, 0.3, -2.2][i], player.pos.x + Math.sin(a) * R, Math.min(1, t * 0.8)),
        h,
        lerp(-6.7, player.pos.z + Math.cos(a) * R, Math.min(1, t * 0.8))
      );
      k.scale.y = 1 - 0.18 * (1 - h / 0.9);
      this.face(k, player.pos);
      if (h < 0.08 && Math.random() < 0.3) sfx('knock');
    });
    if (u > 6.5) {
      s.st = 3;
      g.ka.forEach(k => {
        puff(k.position.x, 1, k.position.z, 0.8, 0.7, 0xb0a8c0);
        k.visible = false;
      });
    }
    void now;
    void dt;
  },
  haka(g, s, dt, now) {
    const u = s.u;
    g.yu2.forEach((k, i) => {
      k.visible = true;
      const e = i ? 1 : -1;
      if (s.got && u < 1.1 && !i) u < 0.85 ? lunge(u) : unface();
      k.position.set(
        player.pos.x + 1.2 * e + Math.sin(now + i) * 0.4,
        0.1 + Math.sin(now * 2 + i) * 0.08,
        player.pos.z - 1.9 - Math.sin(now * 0.7) * 0.4
      );
      this.face(k, player.pos);
    });
    if (u > 5) {
      s.st = 3;
      g.yu2.forEach(k => {
        k.visible = false;
      });
    }
    void dt;
  },
  last(g, s) {
    g.end.visible = true;
    this.face(g.end, player.pos);
    if (!s.x && s.u > 0.9) {
      s.x = 1;
      say(
        { pos: { x: g.end.position.x, y: 0, z: g.end.position.z }, tall: 2, label: '受付の おばけ', pitch: 0.7 },
        'おつかれさまでしたー。出口は あちらです。足もとに お気をつけて。',
        3.6
      );
    }
    if (s.u > 1.2) s.st = 3;
  },
  after(g, m) {
    g.env.hint('');
    void m;
  },
  clean(g) {
    unface();
    if (lamps) lamps.visible = false;
    gloom.k = gloom.want = 0;
    $('dark').hidden = true;
    $('lids').classList.remove('on');
    player.run = 1;
    if (room.key === 'obake') setRoom(null);
    g.env?.hint('');
  },
  say: [
    '「また いつでも どうぞ」と、受付の おばけが 言った。',
    '足が ふるえているけど、最後まで 歩いた！',
    'ほとんど 見なかった。目を つぶる 天才だ。',
    '受付の おばけが、自信を なくして いる。'
  ]
};
void shuffle;
