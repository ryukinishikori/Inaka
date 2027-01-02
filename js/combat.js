// 戦いの エンジン：近くまで来る敵（1体ずつ考えて動く）、予告の円と帯、衝撃波、敵の弾、みんなの弾
import * as THREE from './three.js';
import { GEO, MAT, model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt, waterAt, riverDist, pondR } from './terrain.js';
import { resolve, surfaceAt, roofAt } from './physics.js';
import { spark, puff, splash, burst } from './fx.js';
import { Batch, lowpoly, drawKaiju, arena } from './foes.js';
import { player } from './player.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3,
  V = (x, y, z) => new V3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  lerp = (a, b, t) => a + (b - a) * t;
export const gy = (x, z) => {
  const h = heightAt(x, z);
  return riverDist(x, z) < 16
    ? Math.max(h, waterAt(200, z) - 0.7)
    : pondR(x, z) < 1.1
      ? Math.max(h, waterAt(-60, 90) - 0.7)
      : h;
}; // 水の 上だけ 水面に あわせる
// 全体で使うもの。hero(n,dx,dz)=ぼくに当たった、npc(n,dmg,dx,dz)=村の人に当たった、dead(f)=敵をたおした
export const W = {
  scene: null,
  foes: [],
  squad: [],
  col: 0xff5030,
  kind: '',
  hero: () => false,
  npc: () => {},
  dead: () => {},
  num: () => {},
  heroIn: () => true,
  mob: null,
  boss: null,
  maxTok: 1,
  stop: false,
  sq: 0.1,
  on: false,
  bossHit: () => {}
};
const quake = (k, x, z) => {
  const d = Math.hypot(player.pos.x - x, player.pos.z - z);
  player.shake = Math.max(player.shake, k * Math.min(1, 16 / Math.max(6, d)));
};

/* ---------- 光の線 ---------- */
const lines = [];
let scene;
export function line(a, b, color, r, life, glow = true, op = 1) {
  const l = lines.find(q => !(q.t > 0));
  if (!l) return null;
  l.a = a;
  l.b = b;
  l.t = l.T = life;
  l.r = r;
  l.o = op;
  l.m.material.color.set(color);
  l.m.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
  l.m.visible = true;
  return l;
}
const dir = V(0, 0, 0),
  UP = V(0, 1, 0);
// 光の すじを ぜんぶ けす（映像の 場面が かわる とき）
export const noLines = () => {
  for (const l of lines) {
    l.t = 0;
    l.m.visible = false;
  }
};
function updateLines(dt) {
  for (const l of lines) {
    if (!(l.t > 0)) continue;
    l.t -= dt;
    if (l.t <= 0) {
      l.m.visible = false;
      continue;
    }
    const a = typeof l.a === 'function' ? l.a() : l.a,
      b = typeof l.b === 'function' ? l.b() : l.b,
      n = dir.copy(b).sub(a).length() || 1;
    l.m.position.copy(a);
    l.m.quaternion.setFromUnitVectors(UP, dir.divideScalar(n));
    l.m.scale.set(l.r, n, l.r);
    l.m.material.opacity = l.o * Math.min(1, l.t / Math.min(l.T, 0.25));
  }
}
export function volt(a, b, r = 0.07, c = 0xa8d0ff) {
  let p = a.clone();
  const n = 4,
    d = a.distanceTo(b);
  for (let i = 1; i <= n; i++) {
    const q = a.clone().lerp(b, i / n);
    if (i < n) q.add(V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(d * 0.07));
    line(p, q, c, r, 0.2);
    p = q;
  }
}

/* ---------- 予告：円・帯・衝撃波 ---------- */
const marks = [],
  lanes = [],
  waves = [];
// 色だけに たよらない ための もよう。赤い ところ＝ななめの しま（外へ 出る）　黄＝上むきの 矢印（ジャンプ）
const pattern = draw => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff90';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#fff';
  g.lineWidth = 15;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const STRIPE = pattern(g => {
    for (let i = -128; i < 256; i += 43) {
      g.beginPath();
      g.moveTo(i, 132);
      g.lineTo(i + 136, -4);
      g.stroke();
    }
  }),
  ARROW = pattern(g => {
    for (const y of [46, 110]) {
      g.beginPath();
      g.moveTo(20, y);
      g.lineTo(64, y - 34);
      g.lineTo(108, y);
      g.stroke();
    }
  });
export const flatMat = (c, op) => flat(null, c, op).material;
const flat = (g, c, op) => {
  const q = new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: op,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide
  });
  q.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n{ float l = length(mvPosition.xyz); vec4 p = projectionMatrix * vec4(mvPosition.xyz * max(.35, 1. - 1.3 / l), 1.); gl_Position.z = p.z / p.w * gl_Position.w; }'
    );
  };
  const m = new THREE.Mesh(g || new THREE.BufferGeometry(), q);
  m.renderOrder = 3;
  m.frustumCulled = false;
  return m;
};
export function initCombat(s) {
  scene = W.scene = s;
  const g = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).translate(0, 0.5, 0);
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })
    );
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 4;
    s.add(m);
    lines.push({ m, t: 0 });
  }
  const R = (a, b) => new THREE.RingGeometry(a, b, 36).rotateX(-Math.PI / 2),
    D = R(0.0, 1),
    E = R(0.93, 1);
  for (let i = 0; i < 18; i++) {
    const o = new THREE.Group(),
      a = flat(E, 0xff3018, 0.95),
      b = flat(D, 0xff3018, 0.5),
      c = flat(D, 0xff3018, 0.2);
    c.material.map = STRIPE;
    c.material.opacity = 0.3;
    for (const k of [a, b, c]) k.material.depthTest = false;
    o.add(a, b, c);
    o.visible = false;
    s.add(o);
    marks.push({ o, a, b, c, t: 0 });
  }
  const P = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Group(),
      a = flat(P, 0xff3018, 0.22),
      b = flat(P, 0xff5030, 0.4);
    a.material.map = STRIPE;
    a.material.opacity = 0.32;
    a.material.depthTest = b.material.depthTest = false;
    o.add(a, b);
    o.visible = false;
    s.add(o);
    lanes.push({ o, a, b, t: 0 });
  }
  const T = new THREE.TorusGeometry(1, 0.03, 5, 44).rotateX(Math.PI / 2),
    T2 = new THREE.CylinderGeometry(1, 1, 1, 44, 1, true).translate(0, 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const o = new THREE.Group(),
      a = new THREE.Mesh(T, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, fog: false })),
      b = new THREE.Mesh(
        T2,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false
        })
      ),
      c = flat(R(0.84, 1), JUMP, 0.6);
    o.add(a, b, c);
    o.visible = false;
    s.add(o);
    waves.push({ o, a, b, c, r: 0, on: false, hit: new Set() });
  }
  bm = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
    60
  );
  bm.frustumCulled = false;
  bm.count = 0;
  s.add(bm);
  tm = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
    90
  );
  tm.frustumCulled = false;
  tm.count = 0;
  for (const m of [bm, tm]) {
    m.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  s.add(tm);
}
// 円。T秒後に f() 。q に敵を入れると、その敵が倒れたとき消える
export function mark(x, z, r, T, f, q = null, col = 0xff3018) {
  const m = marks.find(o => !(o.t > 0));
  if (!m) {
    return null;
  }
  Object.assign(m, { x, z, r, t: T, T, f, q, y: surfaceAt(x, z, 90).y });
  for (const k of [m.a, m.b, m.c]) k.material.color.set(col);
  return m;
}
// 帯の もようが のびないように、長さに あわせて くり返す
function paintLane(m, tex) {
  m.tex ||= [STRIPE, ARROW].map(t => t.clone());
  const t = m.tex[tex === ARROW ? 1 : 0];
  t.repeat.set(Math.max(1, Math.round(m.w / 3)), Math.max(1, Math.round(m.len / 3)));
  m.a.material.map = t;
}
export function lane(x, z, a, len, w, T, q = null, hold = 0) {
  const m = lanes.find(o => !(o.t > 0));
  if (!m) return null;
  Object.assign(m, { x, z, face: a, len, w, t: T + hold, T, hold, q, jump: 0 });
  m.a.material.color.set(0xff3018);
  m.b.material.color.set(0xff5030);
  paintLane(m, STRIPE);
  return m;
}
export const hop = m => {
    if (m) {
      m.jump = 1;
      m.a.material.color.set(JUMP);
      m.b.material.color.set(JUMP);
      paintLane(m, ARROW);
    }
    return m;
  },
  JUMP = 0xffd21e; // 赤＝外へ出る　黄＝ジャンプ
export const clearMarks = () => {
  for (const m of marks) {
    m.t = 0;
    m.o.visible = false;
  }
  for (const m of lanes) {
    m.t = 0;
    m.o.visible = false;
  }
  for (const w of waves) {
    w.on = false;
    w.o.visible = false;
  }
  bul.length = 0;
};
// いま ぼくに せまっている 攻撃。k: 'out'＝円や帯から出る 'jump'＝とびこえる　t＝あと何秒で とどくか
export function threat(p) {
  let b = null;
  const put = (k, t) => {
    if (!b || t < b.t) b = { k, t };
  };
  for (const w of waves) {
    if (!w.on || w.hit.has(0)) continue;
    const d = Math.hypot(p.x - w.x, p.z - w.z),
      t = (d - w.r - 0.4) / w.v;
    if (t > -0.05 && d < w.R && t < 1.7) put('jump', Math.max(0, t));
  }
  for (const m of marks)
    if (m.t > 0 && (!m.q || m.q.st !== 'dead') && Math.hypot(m.x - p.x, m.z - p.z) < m.r + 0.45) put('out', m.t);
  for (const m of lanes) {
    if (!(m.t > 0)) continue;
    const dx = p.x - m.x,
      dz = p.z - m.z,
      s = Math.sin(m.face),
      c = Math.cos(m.face),
      f = dx * s + dz * c,
      w = Math.abs(dx * c - dz * s);
    if (!m.jump && f > -0.6 && f < m.len + 0.6 && w < m.w * 0.5 + 0.5) put('out', Math.max(0, m.t - m.hold));
  }
  const n = W.near?.(p);
  if (n !== null && n !== undefined) put('jump', n);
  return b;
}
export const dangerAt = (x, z, pad = 0.4) => {
  for (const m of marks) if (m.t > 0 && m.t < 0.55 && Math.hypot(m.x - x, m.z - z) < m.r + pad) return m;
  for (const w of waves) if (w.on && Math.abs(Math.hypot(w.x - x, w.z - z) - w.r - 1.6) < 1.2) return w;
  return null;
};
function updateMarks(dt, hide) {
  for (const m of marks) {
    if (!(m.t > 0)) continue;
    if (m.q && m.q.st === 'dead') {
      m.t = 0;
      m.o.visible = false;
      continue;
    }
    m.t -= dt;
    const k = clamp(m.t / m.T);
    m.o.visible = !hide;
    m.o.position.set(m.x, m.y + 0.14, m.z);
    m.a.scale.setScalar(m.r);
    m.b.scale.setScalar(m.r * Math.max(0.02, 1 - k));
    m.c.scale.setScalar(m.r);
    const me = !m.q || m.q.tgt?.hero || Math.hypot(player.pos.x - m.x, player.pos.z - m.z) < m.r + 1.5;
    m.a.material.opacity = me ? 1 : 0.16;
    m.c.material.opacity = me ? 0.22 : 0.05;
    m.b.material.opacity = me ? 0.5 : 0.1;
    if (m.t <= 0) {
      m.o.visible = false;
      m.f?.(m);
    }
  }
  for (const m of lanes) {
    if (!(m.t > 0)) continue;
    if (m.q && m.q.st === 'dead') {
      m.t = 0;
      m.o.visible = false;
      continue;
    }
    m.t -= dt;
    const k = 1 - clamp((m.t - m.hold) / m.T),
      y0 = gy(m.x, m.z),
      y1 = gy(m.x + Math.sin(m.face) * m.len, m.z + Math.cos(m.face) * m.len);
    m.o.visible = !hide && m.t > 0;
    m.o.position.set(m.x, y0 + 0.25, m.z);
    m.o.rotation.set(-Math.atan2(y1 - y0, m.len), m.face, 0, 'YXZ');
    m.a.scale.set(m.w, 1, m.len);
    m.b.scale.set(m.w, 1, m.len * ease(k));
    const me = !m.q || m.q.tgt?.hero;
    m.a.material.opacity = me ? 0.3 : 0.07;
    m.b.material.opacity = me ? 0.5 : 0.1;
  }
  for (const w of waves) {
    if (!w.on) continue;
    const o = w.r;
    w.r += w.v * dt;
    const k = w.r / w.R;
    if (k >= 1) {
      w.on = false;
      w.o.visible = false;
      continue;
    }
    w.o.visible = !hide;
    w.o.position.set(w.x, w.y + 0.2, w.z);
    w.o.scale.set(w.r, 0.95, w.r);
    w.a.material.opacity = 1;
    w.b.material.opacity = 0.5 * (1 - k * 0.35);
    w.c.material.opacity = 0.6 * (1 - k * 0.4);
    for (let i = 0; i < 2; i++) {
      const a = rr(0, 6.28);
      puff(w.x + Math.sin(a) * w.r, w.y + 0.3, w.z + Math.cos(a) * w.r, 0.8, 0.5, 0xb0a080);
    }
    const p = player.pos,
      d = Math.hypot(p.x - w.x, p.z - w.z);
    if (!w.hit.has(0) && d > o - 0.5 && d < w.r + 0.5) {
      const low = p.y - gy(p.x, p.z) < 0.75;
      w.hit.add(0);
      if (low) W.hero(w.dmg, ((p.x - w.x) / d) * 9, ((p.z - w.z) / d) * 9, '黄色い 輪は、くる 直前に ジャンプ');
      else W.over?.();
    }
    for (const n of W.squad) {
      const e = Math.hypot(n.pos.x - w.x, n.pos.z - w.z);
      if (!w.hit.has(n) && e > o - 0.5 && e < w.r + 0.5) {
        w.hit.add(n);
        if (!(n.lift > 0.5) && Math.random() < 0.25) W.npc(n, w.dmg, (n.pos.x - w.x) / e, (n.pos.z - w.z) / e);
        else n.jumpT = 1;
      }
    }
  }
}
export function wave(x, z, R, dmg, v = 6) {
  const w = waves.find(q => !q.on);
  if (!w) return;
  Object.assign(w, { on: true, x, z, y: gy(x, z), R, v, r: 0.6, dmg });
  w.hit.clear();
  w.a.material.color.set(0xfff0a0);
  w.b.material.color.set(JUMP);
}
// ある場所を中心に、ぼく・村の人へ当たり判定
export function strikeAt(x, z, r, dmg, pow = 8, high = 1.7, why = '赤い 円は、まんなかが いっぱいに なる前に 出よう') {
  let any = false;
  const p = player.pos,
    d = Math.hypot(p.x - x, p.z - z);
  if (d < r + 0.25 && p.y - gy(x, z) < high) {
    if (W.hero(dmg, ((p.x - x) / (d || 1)) * pow, ((p.z - z) / (d || 1)) * pow, why)) any = true;
  }
  for (const n of W.squad) {
    if (n.down > 0 || n.evade > 0) continue;
    const e = Math.hypot(n.pos.x - x, n.pos.z - z);
    if (e < r + 0.2 && n.lift < high) {
      W.npc(n, dmg, (n.pos.x - x) / (e || 1), (n.pos.z - z) / (e || 1));
      any = true;
    }
  }
  return any;
}

/* ---------- 敵の弾 ---------- */
let bm, tm;
const bul = [],
  M = new THREE.Matrix4(),
  M2 = new THREE.Matrix4(),
  K = new THREE.Matrix4(),
  K2 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  E = new THREE.Euler(),
  C = new THREE.Color(),
  S = V(1, 1, 1),
  T0 = V(0, 0, 0),
  T1 = V(0, 0, 0);
export function bullet(x, y, z, tx, ty, tz, v, dmg, r = 0.28, col = W.col, home = 0) {
  if (bul.length > 56) bul.shift();
  const d = Math.hypot(tx - x, ty - y, tz - z) || 1;
  bul.push({
    x,
    y,
    z,
    vx: ((tx - x) / d) * v,
    vy: ((ty - y) / d) * v,
    vz: ((tz - z) / d) * v,
    dmg,
    r,
    col,
    t: 5,
    home,
    v
  });
}
function updateBullets(dt) {
  const p = player.pos;
  for (let i = bul.length - 1; i >= 0; i--) {
    const b = bul[i];
    b.t -= dt;
    if (b.home > 0) {
      b.home -= dt;
      const d = Math.hypot(p.x - b.x, p.y + 1 - b.y, p.z - b.z) || 1,
        k = dt * 1.6;
      b.vx += (((p.x - b.x) / d) * b.v - b.vx) * k;
      b.vy += (((p.y + 1 - b.y) / d) * b.v - b.vy) * k;
      b.vz += (((p.z - b.z) / d) * b.v - b.vz) * k;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (Math.random() < dt * 24) spark(b.x, b.y, b.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), b.col, 0.3, b.r * 0.8, 0);
    let gone = b.t < 0 || b.y < gy(b.x, b.z);
    if (!gone && Math.hypot(p.x - b.x, p.y + 0.9 - b.y, p.z - b.z) < b.r + 0.55) {
      const d = Math.hypot(b.vx, b.vz) || 1;
      W.hero(b.dmg, (b.vx / d) * 6, (b.vz / d) * 6, '赤い 弾は、よこへ 歩けば あたらない');
      gone = !(player.dodge > 0);
    }
    if (!gone)
      for (const n of W.squad)
        if (
          !(n.down > 0) &&
          !(n.evade > 0) &&
          Math.hypot(n.pos.x - b.x, n.pos.y + 1 - b.y, n.pos.z - b.z) < b.r + 0.4
        ) {
          const d = Math.hypot(b.vx, b.vz) || 1;
          W.npc(n, b.dmg * 0.8, b.vx / d, b.vz / d);
          gone = true;
          break;
        }
    if (gone) {
      for (let j = 0; j < 8; j++) spark(b.x, b.y, b.z, rr(-4, 4), rr(0, 5), rr(-4, 4), b.col, 0.35, 0.12);
      bul.splice(i, 1);
    }
  }
  bm.count = bul.length;
  bul.forEach((b, i) => {
    M.makeScale(b.r, b.r, b.r).setPosition(b.x, b.y, b.z);
    bm.setMatrixAt(i, M);
    bm.setColorAt(i, C.set(0xff3c28));
  });
  bm.instanceMatrix.needsUpdate = true;
  if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
}

/* ---------- みんなの弾 ---------- */
// v=速さ up=山なり c=色 aoe=まきこみ
export const STY = {
  rocket: { v: 62, up: 3, c: 0xffa050, aoe: 2.2 },
  bolt: { v: 130, up: 0, c: 0x80ffd8 },
  water: { v: 44, up: 1.4, c: 0xb8dcf0 },
  smoke: { v: 42, up: 1, c: 0xe8e4dc, aoe: 2 },
  volt: { v: 240, up: 0, c: 0xa8d0ff },
  pulse: { v: 62, up: 0, c: 0xffe0a0, aoe: 1.6 },
  ofuda: { v: 52, up: 1, c: 0xfff0c0 },
  ball: { v: 95, up: 1, c: 0xffd080 },
  taru: { v: 42, up: 4, c: 0xc89060, aoe: 2.4 },
  salt: { v: 46, up: 2, c: 0xffffff, aoe: 1.5 },
  light: { v: 300, up: 0, c: 0xffe8a8 },
  tracer: { v: 170, up: 0, c: 0xffd060 },
  missile: { v: 34, up: 0, c: 0xffb060, aoe: 2.6, curl: 1 },
  nade: { v: 24, up: 5, c: 0x90ff90, aoe: 3.4 },
  plasma: { v: 48, up: 0, c: 0xff70ff, aoe: 2 },
  laser: { v: 320, up: 0, c: 0x80e8ff },
  rail: { v: 900, up: 0, c: 0xc0f0ff }
};
const shots = [];
// target: 敵(Foe) か、点を返す関数。done(命中点)
export function shoot(style, from, target, dmg = 0, o = {}) {
  const A = STY[style],
    fo = typeof target === 'function' ? null : target,
    to = fo ? fo.mid() : target(),
    d = from.distanceTo(to),
    T = Math.max(0.04, d / A.v),
    s = {
      style,
      A,
      from: from.clone(),
      target: fo ? () => fo.mid() : target,
      fo,
      dmg,
      t: 0,
      T,
      p: from.clone(),
      to,
      big: o.big || 1,
      done: o.done,
      by: o.by,
      m: null,
      up: o.up || 0
    };
  if (A.curl) {
    s.T = T * 1.25;
    s.cv = V(rr(-1, 1), rr(0.5, 1.3), rr(-1, 1)).multiplyScalar(Math.min(12, d * 0.5));
  }
  if (A.make) scene.add((s.m = A.make(s)));
  if (style === 'taru' || style === 'ofuda') {
    s.m = model(style);
    s.m.scale.setScalar(s.big * (style === 'taru' ? 1 : 1.8));
    scene.add(s.m);
  }
  if (style === 'volt') volt(from, to, 0.05 * s.big);
  if (style === 'laser' || style === 'light') line(from, to, A.c, 0.04 * s.big, 0.12);
  if (style === 'rail') {
    line(from, to, 0xffffff, 0.05, 0.3);
    line(from, to, 0x60c8ff, 0.22, 0.45, true, 0.5);
    for (let i = 0; i < 30; i++) {
      const q = from.clone().lerp(to, i / 30);
      spark(q.x, q.y, q.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), 0x90e0ff, 0.5, 0.12, 0);
    }
  }
  shots.push(s);
  return s;
}
function updateShots(dt) {
  let n = 0;
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i],
      A = s.A,
      o = T0.copy(s.p);
    s.t += dt;
    const k = Math.min(1, s.t / s.T);
    if (!s.fo || s.fo.st !== 'dead') s.to.copy(s.target());
    const b = s.to;
    s.p.copy(s.from).lerp(b, k);
    if (A.curl) {
      const c = 4 * k * (1 - k) * (1 - k * 0.5);
      s.p.addScaledVector(s.cv, c);
    } else s.p.y += Math.sin(k * Math.PI) * A.up * Math.min(1, s.T * 2);
    const p = s.p,
      z = s.big,
      al = !!s.by && s.by !== 'me' && !(s.big > 1.5);
    if (al && !s.m) {
      spark(p.x, p.y, p.z, 0, 0, 0, 0x58b4ff, 0.14, 0.2, 0);
    }
    if (A.fly) A.fly(s, k, o);
    else if (s.m) {
      s.m.position.copy(p);
      s.m.rotation.set(s.t * 9, s.t * 4, 0);
    }
    if (al || A.fly) {
      /* みかたの 弾は ひかえめに */
    } else if (s.style === 'rocket' || s.style === 'missile') {
      for (let j = 0; j < 2; j++) {
        const q = T1.copy(o).lerp(p, j / 2);
        spark(
          q.x,
          q.y,
          q.z,
          rr(-0.6, 0.6),
          rr(-0.6, 0.6),
          rr(-0.6, 0.6),
          j ? A.c : 0xfff0c0,
          rr(0.2, 0.45),
          0.26 * z,
          1
        );
      }
      if (Math.random() < 0.3) puff(p.x, p.y, p.z, 0.5 * z, 0.7, 0xd0ccc4);
    } else if (s.style === 'smoke') puff(p.x, p.y, p.z, rr(0.7, 1.2) * z, 0.7, A.c);
    else if (s.style === 'water')
      for (let j = 0; j < 3; j++) {
        const q = T1.copy(o).lerp(p, j / 3);
        spark(q.x, q.y, q.z, rr(-0.6, 0.6), rr(-0.6, 0.6), rr(-0.6, 0.6), 0x9ac8dc, rr(0.2, 0.4), 0.16, 6);
      }
    else if (s.style === 'salt')
      for (let j = 0; j < 4; j++)
        spark(
          p.x + rr(-0.5, 0.5),
          p.y + rr(-0.5, 0.5),
          p.z + rr(-0.5, 0.5),
          0,
          rr(-1, 1),
          0,
          0xffffff,
          rr(0.15, 0.35),
          0.07,
          6
        );
    else if (s.style === 'pulse')
      for (let j = 0; j < 5; j++)
        spark(p.x + rr(-1, 1), p.y + rr(-0.6, 0.6), p.z + rr(-1, 1), 0, 1, 0, A.c, 0.3, 0.22, 0);
    else if (['plasma', 'nade', 'ball'].includes(s.style)) {
      spark(
        p.x,
        p.y,
        p.z,
        rr(-0.5, 0.5),
        rr(-0.5, 0.5),
        rr(-0.5, 0.5),
        A.c,
        0.28,
        (s.style === 'plasma' ? 0.5 : 0.22) * z,
        0
      );
    }
    if (
      !s.m &&
      !A.fly &&
      !['volt', 'laser', 'rail', 'light', 'water', 'smoke', 'salt', 'pulse'].includes(s.style) &&
      n < 90
    ) {
      const L = T1.copy(p).sub(o),
        l = L.length() || 0.01;
      Q.setFromUnitVectors(T0.set(0, 0, 1), L.divideScalar(l));
      const w = s.style === 'tracer' ? 0.05 : s.style === 'bolt' ? 0.08 : 0.13;
      S.set(w * z, w * z, Math.max(s.style === 'tracer' || s.style === 'bolt' ? 1.1 : 0.36, Math.min(3, l)));
      M.compose(p, Q, S);
      tm.setMatrixAt(n, M);
      tm.setColorAt(n, al ? C.set(0x58b4ff) : C.set(A.c));
      n++;
    }
    if (k < 1) continue;
    shots.splice(i, 1);
    if (s.m) scene.remove(s.m);
    impact(s, b.clone());
  }
  tm.count = n;
  tm.instanceMatrix.needsUpdate = true;
  if (tm.instanceColor) tm.instanceColor.needsUpdate = true;
}
function impact(s, p) {
  const z = s.big,
    A = s.A,
    al = !!s.by && s.by !== 'me' && z < 1.6;
  if (al) {
    for (let i = 0; i < 4; i++) spark(p.x, p.y, p.z, rr(-4, 4), rr(-1, 5), rr(-4, 4), 0x80c8ff, rr(0.15, 0.3), 0.13, 6);
    if (A.aoe && Math.random() < 0.25) sfx('boom', 0.12);
  } else if (A.hit) A.hit(s, p);
  else if (A.aoe) {
    if (['rocket', 'missile', 'nade', 'taru'].includes(s.style)) {
      boomFx(p.x, p.y, p.z, 0.55 * z, A.c);
      if (Math.random() < 0.5) sfx('boom', 0.22 * z);
    } else if (s.style === 'smoke')
      for (let i = 0; i < 3; i++) puff(p.x + rr(-1, 1), p.y + rr(-0.5, 1), p.z + rr(-1, 1), rr(1, 2), 1.1, 0xe8e4dc);
    else
      for (let i = 0; i < 12; i++) spark(p.x, p.y, p.z, rr(-6, 6), rr(-2, 7), rr(-6, 6), A.c, rr(0.2, 0.5), 0.2 * z, 5);
  } else if (s.style !== 'water' || Math.random() < 0.3)
    for (let i = 0; i < (s.style === 'tracer' || s.style === 'laser' ? 4 : 9); i++)
      spark(p.x, p.y, p.z, rr(-5, 5), rr(-2, 6), rr(-5, 5), A.c, rr(0.15, 0.4), 0.13 * z, 6);
  if (s.fo) {
    const o = { by: s.by, up: s.up, x: s.from.x, z: s.from.z };
    if (s.fo.st !== 'dead') s.fo.hurt(s.dmg, o);
    if (A.aoe)
      for (const f of W.foes)
        if (f !== s.fo && f.st !== 'dead' && f.mid().distanceTo(p) < A.aoe * z + f.r) f.hurt(s.dmg * 0.6, o);
    if (s.style === 'volt') {
      const f = W.foes.find(q => q !== s.fo && q.st !== 'dead' && q.mid().distanceTo(p) < 8);
      if (f) {
        volt(p, f.mid(), 0.04);
        f.hurt(s.dmg * 0.6, o);
      }
    }
  }
  s.done?.(p);
}
export function boomFx(x, y, z, k = 1, c = 0xff9040) {
  for (let i = 0; i < 18 * k + 6; i++) {
    const a = rr(0, 6.28),
      v = rr(3, 13) * k ** 0.5;
    spark(
      x,
      y,
      z,
      Math.cos(a) * v,
      rr(1, 11) * k ** 0.5,
      Math.sin(a) * v,
      i % 3 ? c : 0xfff0c0,
      rr(0.25, 0.7),
      rr(0.2, 0.55) * k ** 0.5,
      9,
      1.4
    );
  }
  for (let i = 0; i < 4 * k + 1; i++)
    puff(
      x + rr(-1, 1) * k,
      y + rr(0, 1) * k,
      z + rr(-1, 1) * k,
      rr(1, 2) * k ** 0.5,
      rr(0.6, 1.2),
      i % 2 ? 0x6a5a50 : 0xd08850
    );
  quake(0.16 * k, x, z);
}
export const explode = (x, y, z, r, dmg, o = {}) => {
  boomFx(x, y, z, r / 3, o.c);
  for (const f of W.foes)
    if (f.st !== 'dead' && Math.hypot(f.x - x, f.z - z) < r + f.r) f.hurt(dmg, { x, z, up: o.up || 0, by: o.by });
};

/* ================= 敵 ================= */
const LANE = '赤い 帯は、よこへ 出れば あたらない';
// 攻撃のしかた。k=種類 min,max=使うきょり wind=ため r=大きさ
const A = {
  swipe: (r, dmg, wind = 0.42) => ({ k: 'swipe', min: 0, max: r + 1.6, wind, r, dmg, T: 0.26, rest: 0.5 }),
  leap: (r, dmg, max = 13, wind = 0.5, ring = 0) => ({
    k: 'leap',
    min: 3,
    max,
    wind,
    r,
    dmg,
    T: 0.52,
    rest: 0.6,
    ring
  }),
  charge: (w, dmg, v = 17, wind = 0.6) => ({ k: 'charge', min: 4, max: 17, wind, r: w, dmg, v, T: 0.75, rest: 0.7 }),
  shot: (n, dmg, v = 17, wind = 0.42, home = 0) => ({
    k: 'shot',
    min: 4,
    max: 24,
    wind,
    n,
    dmg,
    v,
    T: 0.14 * n + 0.05,
    rest: 0.45,
    home
  }),
  stomp: (r, dmg, wind = 0.75) => ({ k: 'stomp', min: 0, max: r + 3.5, wind, r, dmg, T: 0.3, rest: 0.85 }),
  beam: (dmg, wind = 0.62) => ({ k: 'beam', min: 5, max: 26, wind, r: 0.9, dmg, T: 0.34, rest: 0.6 }),
  dive: (dmg, v = 19, wind = 0.45) => ({ k: 'dive', min: 2, max: 20, wind, r: 1.1, dmg, v, T: 0.95, rest: 0.25 }),
  breath: (dmg, r = 7, wind = 0.55) => ({ k: 'breath', min: 0, max: r + 2, wind, r, dmg, T: 1, rest: 0.6 })
};
// n=モデルの描きかた s=大きさ tall=高さ r=太さ hp sp=速さ keep=とる間合い w=出やすさ heavy=ひるみにくい air=飛ぶ高さ
export const TYPES = {
  giant: [
    {
      d: 'giant',
      s: 1.55,
      tall: 2.7,
      r: 0.6,
      hp: 34,
      sp: 7.4,
      keep: 2,
      w: 6,
      agi: 1,
      atk: [A.swipe(1.9, 8, 0.36), A.leap(2.2, 12)]
    },
    {
      d: 'giant',
      s: 2.5,
      tall: 4.4,
      r: 1,
      hp: 80,
      sp: 5.2,
      keep: 3,
      w: 3,
      atk: [A.swipe(2.9, 13, 0.5), A.charge(2.4, 16), A.leap(3, 15, 12, 0.6)]
    },
    {
      d: 'giant',
      s: 4,
      tall: 7,
      r: 1.7,
      hp: 190,
      sp: 3.6,
      keep: 4,
      w: 1,
      heavy: 1,
      atk: [A.stomp(12, 15), A.swipe(4.2, 18, 0.65)]
    }
  ],
  alien: [
    {
      d: 'alien',
      s: 1.35,
      tall: 1.9,
      r: 0.45,
      hp: 28,
      sp: 5.4,
      keep: 9,
      w: 5,
      agi: 1,
      atk: [A.shot(3, 6, 19), A.beam(10), A.leap(1.8, 9, 10)]
    },
    {
      d: 'ufo',
      s: 0.62,
      tall: 1.2,
      r: 1.3,
      hp: 46,
      sp: 8,
      keep: 9,
      w: 3,
      air: 4.2,
      atk: [A.dive(11), A.beam(11, 0.55)]
    },
    {
      d: 'alien',
      s: 2.7,
      tall: 3.8,
      r: 0.9,
      hp: 120,
      sp: 4.4,
      keep: 6,
      w: 1,
      heavy: 1,
      atk: [A.shot(6, 7, 17, 0.6, 1), A.stomp(11, 13), A.charge(2.2, 15)]
    }
  ],
  kaiju: [
    {
      d: 'kaiju',
      s: 0.3,
      tall: 2.8,
      r: 0.85,
      hp: 42,
      sp: 6.6,
      keep: 2.4,
      w: 5,
      atk: [A.swipe(2.3, 9, 0.4), A.charge(2, 13, 18)]
    },
    {
      d: 'kaiju',
      s: 0.56,
      tall: 5.2,
      r: 1.5,
      hp: 110,
      sp: 4.6,
      keep: 4,
      w: 2,
      heavy: 1,
      atk: [A.breath(5, 8), A.charge(3, 17, 15, 0.7), A.stomp(11, 14)]
    }
  ],
  dokuro: [
    {
      d: 'gaikotsu',
      s: 1.2,
      tall: 2.1,
      r: 0.5,
      hp: 22,
      sp: 5.6,
      keep: 1.9,
      w: 8,
      agi: 1,
      atk: [A.swipe(1.8, 7, 0.4), A.leap(1.9, 9, 9, 0.45)]
    },
    { d: 'wisp', s: 1, tall: 1, r: 0.6, hp: 20, sp: 6, keep: 10, w: 3, air: 2.2, atk: [A.shot(3, 7, 11, 0.5, 2.4)] },
    {
      d: 'gaikotsu',
      s: 2.7,
      tall: 4.6,
      r: 1.1,
      hp: 130,
      sp: 4,
      keep: 3.2,
      w: 1,
      heavy: 1,
      atk: [A.swipe(3.3, 15, 0.55), A.stomp(12, 13)]
    }
  ],
  tako: [
    {
      d: 'tako',
      s: 0.3,
      tall: 2,
      r: 0.9,
      hp: 42,
      sp: 6,
      keep: 6,
      w: 5,
      hop: 1,
      atk: [A.leap(2.4, 11, 13, 0.5), A.shot(3, 6, 15, 0.45)]
    },
    {
      d: 'tako',
      s: 0.62,
      tall: 4,
      r: 1.7,
      hp: 115,
      sp: 4.6,
      keep: 6,
      w: 2,
      hop: 1,
      heavy: 1,
      atk: [A.leap(4, 16, 14, 0.75, 1), A.shot(7, 7, 14, 0.6)]
    }
  ],
  tanabata: [
    {
      d: 'ushi',
      s: 1.2,
      tall: 1.8,
      r: 0.85,
      hp: 36,
      sp: 7.6,
      keep: 5,
      w: 6,
      atk: [A.charge(1.9, 12, 20, 0.5), A.leap(2, 10, 11, 0.5)]
    },
    {
      d: 'kasa',
      s: 2.4,
      tall: 0.9,
      r: 0.7,
      hp: 24,
      sp: 9,
      keep: 8,
      w: 4,
      air: 2.8,
      agi: 1,
      atk: [A.dive(9, 20, 0.42), A.shot(3, 6, 18, 0.42)]
    },
    {
      d: 'ushi',
      s: 2.5,
      tall: 3.7,
      r: 1.7,
      hp: 135,
      sp: 5,
      keep: 6,
      w: 1.4,
      heavy: 1,
      atk: [A.charge(3.2, 17, 18, 0.7), A.stomp(12, 14)]
    }
  ],
  suika: [
    {
      d: 'suikahei',
      s: 1.3,
      tall: 1.9,
      r: 0.6,
      hp: 34,
      sp: 6.4,
      keep: 3,
      w: 6,
      agi: 1,
      atk: [A.swipe(1.9, 8, 0.4), A.shot(6, 5, 20, 0.42)]
    },
    {
      d: 'ball',
      s: 1,
      tall: 1.8,
      r: 0.9,
      hp: 34,
      sp: 8,
      keep: 6,
      w: 4,
      roll: 1,
      fall: 1,
      atk: [A.charge(2, 12, 20, 0.5), A.leap(2.2, 12, 14, 0.5)]
    },
    {
      d: 'ball',
      s: 2.1,
      tall: 4,
      r: 1.9,
      hp: 125,
      sp: 5.4,
      keep: 7,
      w: 1.3,
      roll: 1,
      fall: 1,
      heavy: 1,
      atk: [A.leap(3.8, 17, 15, 0.7, 1), A.charge(3.6, 17, 17, 0.7)]
    }
  ],
  ryu: [
    {
      d: 'ryu',
      s: 0.5,
      tall: 1,
      r: 0.8,
      hp: 40,
      sp: 8.4,
      keep: 7,
      w: 6,
      air: 2.8,
      agi: 1,
      atk: [A.dive(10, 20, 0.45), A.shot(2, 7, 16, 0.45)]
    },
    {
      d: 'ryu',
      s: 0.95,
      tall: 1.9,
      r: 1.35,
      hp: 125,
      sp: 6,
      keep: 7,
      w: 2,
      air: 3.6,
      heavy: 1,
      atk: [A.breath(6, 9), A.shot(4, 8, 15, 0.5, 1), A.dive(15, 18, 0.6)]
    }
  ],
  raibo: [
    {
      d: 'drill',
      s: 1.05,
      tall: 1.85,
      r: 0.6,
      hp: 32,
      sp: 6.6,
      keep: 2,
      w: 7,
      agi: 1,
      atk: [A.swipe(1.9, 8, 0.4), A.leap(2, 10, 11, 0.5)]
    },
    {
      d: 'enpitu',
      s: 1.05,
      tall: 0.9,
      r: 0.65,
      hp: 24,
      sp: 9,
      keep: 8,
      w: 4,
      air: 2.6,
      agi: 1,
      atk: [A.dive(10, 21, 0.45), A.shot(3, 6, 18, 0.45)]
    },
    {
      d: 'drill',
      s: 2.7,
      tall: 4.7,
      r: 1.5,
      hp: 140,
      sp: 4.4,
      keep: 3.4,
      w: 1,
      heavy: 1,
      atk: [A.stomp(12, 14), A.swipe(3.3, 15, 0.6)]
    }
  ]
};
const HOT = [1, 2, 3, 4, 5].map(k => new THREE.Color().setScalar(1 + k * 0.9)),
  WHITE = new THREE.Color(1.3, 1.3, 1.3);
export class Foe {
  constructor(T, x, z) {
    Object.assign(this, {
      T,
      x,
      z,
      y: gy(x, z),
      fx: 0,
      fz: 0,
      mx: 0,
      mz: 0,
      vy: 0,
      h: T.air || 0,
      face: rr(0, 6),
      hp: T.hp * 1.5,
      max: T.hp * 1.5,
      st: 'in',
      t: 0,
      ph: rr(0, 6.28),
      s: T.s * rr(0.92, 1.08),
      r: T.r,
      cd: rr(0.5, 1.8),
      tgt: null,
      sq: 0,
      tilt: 0,
      lean: 0,
      flash: 0,
      age: 0,
      sd: Math.random() < 0.5 ? 1 : -1,
      phase: rr(0, 6),
      lift: T.fall ? 52 : T.air ? 9 : 0,
      sink: 0,
      think: 0,
      hits: new Set(),
      poise: 0,
      cm: V(x, 0, z)
    });
  }
  mid() {
    return this.cm.set(this.x, this.y + this.h + this.lift + this.T.tall * (this.T.air ? 0 : 0.5), this.z);
  }
  dist(p) {
    return Math.hypot(p.x - this.x, p.z - this.z);
  }
  choose() {
    const L = [];
    if (W.heroIn()) L.push([{ pos: player.pos, hero: true }, this.dist(player.pos) * 0.6]);
    for (const n of W.squad) if (!(n.down > 0)) L.push([{ pos: n.pos, n }, this.dist(n.pos) + rr(0, 7)]);
    L.sort((a, b) => a[1] - b[1]);
    this.tgt = L[0]?.[0] || { pos: V(arena.x, 0, arena.z), hero: false };
  }
  // dmg をうける。o.x,o.z=どこから o.up=打ち上げ o.by='me'など
  hurt(dmg, o = {}) {
    if (this.st === 'dead') return false;
    if (o.by && o.by !== 'me') dmg *= W.sq;
    const T = this.T,
      crit = o.crit || Math.random() < 0.08;
    dmg *= (crit ? 1.6 : 1) * (this.st === 'rest' ? 1.25 : 1);
    this.hp -= dmg;
    this.flash = 1;
    this.sq = 0.7;
    const d = this.dist({ x: o.x ?? this.x, z: (o.z ?? this.z) + 0.01 }) || 1,
      ux = (this.x - (o.x ?? this.x)) / d,
      uz = (this.z - (o.z ?? this.z)) / d,
      k = (o.push ?? 4) / (T.heavy ? 3 : 1);
    this.fx += ux * k;
    this.fz += uz * k;
    if (o.by === 'me') W.num(this.mid(), Math.round(dmg), crit ? 'crit' : '');
    W.hitBy?.(this, dmg, o);
    if (this.hp <= 0) {
      this.st = 'dead';
      this.t = 0;
      this.vy = rr(7, 11);
      this.fx = ux * rr(7, 13);
      this.fz = uz * rr(7, 13);
      this.spin = rr(6, 12) * this.sd;
      W.dead(this, o);
      sfx(
        {
          giant: 'giant',
          kaiju: 'giant',
          ryu: 'giant',
          suika: 'splat',
          raibo: 'page',
          tanabata: this.T.d === 'ushi' ? 'moo' : 'hit'
        }[W.kind] || 'hit',
        W.kind === 'giant' ? 3 / T.s ** 0.5 : 1.2
      );
      return true;
    }
    this.poise += dmg;
    if (this.poise > (T.heavy ? 70 : 18) || (o.up && !T.heavy)) {
      this.poise = 0;
      if (o.up && !T.heavy) {
        this.st = 'air';
        this.vy = o.up;
        this.t = 0;
        this.spin = 7 * this.sd;
      } else if (this.st !== 'air') {
        this.st = 'hurt';
        this.t = 0;
      } else this.vy = Math.max(this.vy, 3.4);
    }
    return true;
  }
  update(dt, now) {
    const T = this.T;
    this.t += dt;
    this.age += dt;
    this.flash = Math.max(0, this.flash - dt * 7);
    this.sq *= Math.exp(-dt * 9);
    this.poise = Math.max(0, this.poise - dt * 8);
    if (W.stop && this.st !== 'dead' && this.st !== 'air') {
      this.t -= dt;
      this.sp2 = 0;
      return true;
    }
    const fr = Math.exp(-dt * (this.st === 'dead' || this.st === 'air' ? 0.6 : 5));
    this.fx *= fr;
    this.fz *= fr;
    let mx = 0,
      mz = 0,
      tilt = 0;
    const g = this.tgt?.pos || player.pos,
      d = this.dist(g) || 0.01,
      to = Math.atan2(g.x - this.x, g.z - this.z);
    let turn = 5;
    if (this.st === 'in') {
      this.sink = 0;
      if (T.fall) {
        const k = this.t / 1.8;
        this.lift = Math.max(0, (1 - k) * 52);
        this.lean += dt * 7;
        for (let i = 0; i < 2; i++)
          spark(
            this.x + rr(-0.5, 0.5) * T.r,
            this.y + this.lift + T.r * 2,
            this.z + rr(-0.5, 0.5) * T.r,
            0,
            rr(4, 8),
            0,
            i ? 0xff5040 : 0xa0ff70,
            rr(0.3, 0.6),
            T.r * 0.6,
            0
          );
        if (k >= 1) {
          this.lift = 0;
          this.lean = 0;
          this.st = 'rest';
          this.rest = 0.5;
          this.t = 0;
          this.sq = 1;
          strikeAt(this.x, this.z, T.r + 0.8, T.heavy ? 12 : 7);
          boomFx(this.x, this.y + 0.3, this.z, T.r * 0.6, W.col);
          sfx('splat', 0.8);
          this.choose();
        }
        turn = 0;
      } else {
        if (!this.tgt) this.choose();
        this.lift *= Math.exp(-dt * 3);
        const v = Math.max(13, T.sp * 2.2);
        mx = Math.sin(to) * v;
        mz = Math.cos(to) * v;
        tilt = 0.22;
        if (T.r > 0.5 && !T.air && Math.random() < dt * 14)
          puff(this.x + rr(-1, 1) * T.r, this.y + 0.2, this.z + rr(-1, 1) * T.r, T.r * 0.9, 0.9, 0xa89470);
        if (d < 15 || this.t > 3.2) {
          this.lift = 0;
          this.st = 'move';
          this.cd = rr(0.3, 1.4);
          this.choose();
        }
      }
    } else if (this.st === 'move') {
      this.cd -= dt;
      this.think -= dt;
      if (this.think < 0) {
        this.think = rr(0.7, 1.6);
        this.choose();
        if (Math.random() < 0.4) this.sd *= -1;
        if (T.agi && Math.random() < 0.35 * T.agi && d < 12) {
          const a = to + (Math.PI / 2) * this.sd;
          this.fx += Math.sin(a) * 11;
          this.fz += Math.cos(a) * 11;
          this.vy = 4;
          this.hopping = true;
        }
      }
      const keep = T.keep,
        go = d > keep + 1.2 ? 1 : d < keep - 1.4 ? -0.7 : 0,
        side = go > 0 ? 0.28 * Math.sin(now * 1.7 + this.ph) : 0.75 * this.sd;
      let sp = T.sp * (d > 18 ? 1.5 : 1);
      if (T.hop) {
        this.hopT = (this.hopT || 0) + dt * 1.9;
        const k = this.hopT % 1;
        this.lift = Math.sin(Math.PI * Math.min(1, k / 0.7)) * T.tall * 0.4;
        if (k > 0.7) sp = 0;
      }
      mx = (Math.sin(to) * go + Math.cos(to) * side) * sp;
      mz = (Math.cos(to) * go - Math.sin(to) * side) * sp;
      if (go === 0) {
        mx *= 0.6;
        mz *= 0.6;
      }
      if (this.cd < 0 && this.tgt) {
        const L = T.atk.filter(a => d >= a.min && d <= a.max);
        if (
          L.length &&
          (!this.tgt.hero ||
            W.foes.filter(f => f !== this && (f.st === 'wind' || f.st === 'act') && f.tgt?.hero).length < W.maxTok)
        )
          this.begin(pick(L), to, d);
        else this.cd = 0.25;
      }
    } else if (this.st === 'wind') {
      const a = this.atk;
      turn = this.t < this.wd - 0.16 && a.k !== 'charge' && a.k !== 'beam' ? 9 : 0;
      const k = this.t / this.wd;
      tilt = -0.35 * k;
      this.sq = Math.sin(now * 50) * 0.08 * k + 0.12 * k;
      if (T.air && a.k === 'dive') this.lift = k * 1.2;
      if (k >= 1) {
        this.st = 'act';
        this.t = 0;
        this.hits.clear();
        this.shotN = 0;
        this.fire();
      }
    } else if (this.st === 'act') {
      turn = 0;
      [mx, mz, tilt] = this.act(dt, now);
      if (this.t > this.atk.T) {
        this.end();
      }
    } else if (this.st === 'rest') {
      tilt = 0.18;
      this.lift *= Math.exp(-dt * 7);
      if (this.t > this.rest) {
        this.st = 'move';
        this.cd = rr(0.5, 1.7) * (W.maxTok > 2 ? 0.7 : 1);
      }
      turn = 2;
    } else if (this.st === 'hurt') {
      tilt = -0.5 * (1 - this.t / 0.3);
      turn = 0;
      this.lift *= Math.exp(-dt * 7);
      if (this.t > 0.3) {
        this.st = 'move';
        this.cd = Math.max(this.cd, rr(0.3, 0.8));
      }
    } else if (this.st === 'air' || this.st === 'dead') {
      turn = 0;
      this.vy -= 20 * dt;
      this.lift += this.vy * dt;
      this.lean += this.spin * dt;
      if (this.st === 'dead') {
        if (Math.random() < 0.5) puff(this.mid().x, this.cm.y, this.cm.z, T.r * 0.7, 0.6, 0xd8ccc0);
        if (this.t > 0.75 || (this.lift < 0 && this.t > 0.2)) {
          this.pop();
          return false;
        }
      } else if (this.lift <= (T.air ? -T.air + 0.4 : 0) && this.vy < 0) {
        this.lift = T.air ? this.lift : 0;
        this.lean = 0;
        this.st = 'rest';
        this.rest = 0.55;
        this.t = 0;
        puff(this.x, this.y + 0.2, this.z, T.r, 0.6, 0xa89878);
      }
    }
    if (this.hopping) {
      this.vy -= 20 * dt;
      this.lift += this.vy * dt;
      if (this.lift < 0 || this.st !== 'move') {
        this.lift = Math.max(0, this.lift);
        this.hopping = false;
      }
    }
    if (turn) this.face += clamp(wrap(to - this.face), -turn * dt, turn * dt);
    const e = 1 - Math.exp(-dt * 8);
    this.mx += (mx - this.mx) * (this.st === 'act' ? 1 : e);
    this.mz += (mz - this.mz) * (this.st === 'act' ? 1 : e);
    const { x: x0, z: z0 } = this;
    this.x += (this.mx + this.fx) * dt;
    this.z += (this.mz + this.fz) * dt;
    // 建物は、めりこまずに よじのぼる。屋根の 上を こえて、とびおりて くる
    const up = T.air || T.fall ? null : roofAt(this.x, this.z, Math.min(1, T.r * 0.6));
    if (up !== null && up > this.y + 0.7 && this.st !== 'dead') {
      this.y = Math.min(up, this.y + dt * 15);
      this.x = x0;
      this.z = z0;
    } else if (up === null && T.r < 1.2 && !T.air && this.st !== 'dead') {
      rp.x = this.x;
      rp.z = this.z;
      rp.y = this.y + 0.3;
      resolve(rp, T.r * 0.6);
      this.x = rp.x;
      this.z = rp.z;
    }
    const dx = this.x - arena.x,
      dz = this.z - arena.z,
      D = Math.hypot(dx, dz);
    if (D > 46) {
      this.x = arena.x + (dx / D) * 46;
      this.z = arena.z + (dz / D) * 46;
    }
    if (up === null || up <= this.y + 0.7) this.y += ((up ?? gy(this.x, this.z)) - this.y) * (1 - Math.exp(-dt * 12));
    this.tilt += (tilt - this.tilt) * (1 - Math.exp(-dt * 14));
    this.sp2 = Math.hypot(this.mx, this.mz);
    this.phase += ((this.sp2 * dt) / this.s) * (T.d === 'giant' ? 1 : 1.3) + dt * 0.5;
    return true;
  }
  begin(a, to, d) {
    this.atk = a;
    this.st = 'wind';
    this.t = 0;
    this.face = to;
    const g = this.tgt.pos,
      w = (this.wd = this.tgt.hero ? Math.max(W.easy ? 1.7 : 1.15, a.wind * (W.easy ? 3 : 2.2)) : a.wind);
    if (a.k === 'leap') {
      const q = this.tgt.hero ? 0.22 : 0;
      this.ax = g.x + (this.tgt.hero ? player.speed * Math.sin(player.face) * q : 0);
      this.az = g.z + (this.tgt.hero ? player.speed * Math.cos(player.face) * q : 0);
      mark(this.ax, this.az, a.r, w + a.T * 0.96, null, this);
    } else if (a.k === 'charge' || a.k === 'beam') {
      this.al = a.k === 'beam' ? 26 : a.v * a.T;
      lane(this.x, this.z, to, this.al, a.r, w, this);
    } else if (a.k === 'stomp') mark(this.x, this.z, this.T.r + 2.2, w, null, this);
    else if (a.k === 'swipe')
      mark(
        this.x + Math.sin(to) * (this.r + a.r * 0.5),
        this.z + Math.cos(to) * (this.r + a.r * 0.5),
        a.r,
        w + 0.1,
        null,
        this
      );
    else if (a.k === 'dive') {
      this.ax = g.x;
      this.az = g.z;
      lane(this.x, this.z, to, Math.min(22, d + 6), a.r * 1.5, w, this);
    }
    if (a.k !== 'swipe' && Math.random() < 0.5) sfx(a.k === 'beam' ? 'charge' : 'bite');
  }
  fire() {
    const a = this.atk,
      s = Math.sin(this.face),
      c = Math.cos(this.face);
    if (a.k === 'swipe') {
      this.fx += s * 9;
      this.fz += c * 9;
      sfx('swish');
    } else if (a.k === 'leap') {
      this.ox = this.x;
      this.oz = this.z;
      sfx('hop');
    } else if (a.k === 'charge') sfx('dash');
    else if (a.k === 'dive') {
      sfx('dash');
      this.dl = Math.hypot(this.ax - this.x, this.az - this.z) + 6;
    } else if (a.k === 'stomp') {
      const q = this.T.r;
      wave(this.x, this.z, a.r, a.dmg, 5.5);
      strikeAt(this.x, this.z, q + 2, a.dmg);
      boomFx(this.x, this.y + 0.3, this.z, 0.9, 0xc0a080);
      sfx('stomp', 0.8);
      quake(0.4, this.x, this.z);
      this.sq = 1;
    } else if (a.k === 'beam') {
      const y = this.mid().y,
        p = V(this.x + s, y, this.z + c),
        q = V(this.x + s * this.al, gy(this.x + s * this.al, this.z + c * this.al) + 0.6, this.z + c * this.al);
      line(p, q, 0xffffff, 0.08, 0.32);
      line(p, q, W.col, 0.32, 0.36, true, 0.6);
      sfx('laser');
      const hit = (P, hgt) => {
        const dx = P.x - this.x,
          dz = P.z - this.z,
          f = dx * s + dz * c,
          w = Math.abs(dx * c - dz * s);
        return f > 0 && f < this.al && w < a.r * 0.5 + 0.35 && P.y - gy(P.x, P.z) < hgt;
      };
      if (hit(player.pos, 1.5)) W.hero(a.dmg, s * 8, c * 8, LANE);
      for (const n of W.squad) if (!(n.down > 0) && !(n.evade > 0) && hit(n.pos, 9)) W.npc(n, a.dmg, s, c);
      for (let i = 2; i < this.al; i += 2)
        spark(this.x + s * i, this.y + 0.5, this.z + c * i, rr(-2, 2), rr(1, 5), rr(-2, 2), W.col, 0.5, 0.2);
    }
  }
  act(dt, now) {
    const a = this.atk,
      s = Math.sin(this.face),
      c = Math.cos(this.face),
      k = this.t / a.T;
    if (a.k === 'swipe') {
      if (k > 0.35 && !this.hits.has(1)) {
        this.hits.add(1);
        strikeAt(this.x + s * (this.r + a.r * 0.4), this.z + c * (this.r + a.r * 0.4), a.r, a.dmg, 9);
        arc(this.x + s * this.r, this.y + this.T.tall * 0.45, this.z + c * this.r, this.face, a.r, W.col);
      }
      return [0, 0, 0.55];
    }
    if (a.k === 'leap') {
      const q = Math.min(1, k);
      this.x = lerp(this.ox, this.ax, q);
      this.z = lerp(this.oz, this.az, q);
      this.lift = Math.sin(q * Math.PI) * (2.4 + this.T.tall * 0.5);
      this.lean = this.T.roll ? this.lean + dt * 14 : 0;
      return [0, 0, 0.9 * q - 0.3];
    }
    if (a.k === 'charge') {
      for (const [P, n] of [[player.pos, null], ...W.squad.map(n => [n.pos, n])]) {
        if (this.hits.has(n) || (n && (n.down > 0 || n.evade > 0))) continue;
        if (Math.hypot(P.x - this.x, P.z - this.z) < this.r + 0.55 && P.y - this.y < this.T.tall * 0.7) {
          this.hits.add(n);
          n ? W.npc(n, a.dmg, s, c) : W.hero(a.dmg, s * 12, c * 12, LANE);
        }
      }
      puff(this.x, this.y + 0.2, this.z, this.T.r * 0.7, 0.6, 0xa89878);
      this.phase += dt * 9;
      return [s * a.v * (1 - k * 0.4), c * a.v * (1 - k * 0.4), 0.5];
    }
    if (a.k === 'shot') {
      if (this.t > this.shotN * 0.14 && this.shotN < a.n) {
        const i = this.shotN++,
          m = this.mid(),
          g = this.tgt.pos,
          w = (i - (a.n - 1) / 2) * (a.n > 5 ? 0.2 : 0.07),
          d = this.dist(g),
          A0 = Math.atan2(g.x - this.x, g.z - this.z) + w;
        bullet(
          m.x + s * this.r,
          m.y,
          m.z + c * this.r,
          this.x + Math.sin(A0) * d,
          g.y + 0.9,
          this.z + Math.cos(A0) * d,
          a.v * (this.tgt.hero ? 0.56 : 0.8),
          a.dmg,
          0.34 + this.T.r * 0.1,
          W.col,
          a.home && this.tgt.hero ? a.home : 0
        );
        this.sq = 0.5;
        if (i % 2 === 0) sfx(W.kind === 'suika' ? 'gun' : 'zap');
      }
      return [0, 0, -0.15];
    }
    if (a.k === 'dive') {
      const L = this.T.air,
        v = this.dl / a.T;
      this.lift = -Math.sin(Math.min(1, k * 1.05) * Math.PI) * (L - 0.9);
      for (const [P, n] of [[player.pos, null], ...W.squad.map(n => [n.pos, n])])
        if (
          !this.hits.has(n) &&
          !(n && (n.down > 0 || n.evade > 0)) &&
          Math.hypot(P.x - this.x, P.y + 1 - (this.y + this.h + this.lift), P.z - this.z) < this.r * 0.7 + 0.75
        ) {
          this.hits.add(n);
          n ? W.npc(n, a.dmg, s, c) : W.hero(a.dmg, s * 9, c * 9, LANE);
        }
      return [s * v, c * v, 0.5 - k];
    }
    if (a.k === 'breath') {
      this.face += clamp(
        wrap(Math.atan2(this.tgt.pos.x - this.x, this.tgt.pos.z - this.z) - this.face),
        -1.1 * dt,
        1.1 * dt
      );
      const m = this.mid(),
        y = this.T.air ? m.y : this.y + this.T.tall * 0.8;
      for (let i = 0; i < 5; i++) {
        const q = this.face + rr(-0.25, 0.25),
          v = rr(9, 15);
        spark(
          m.x + s * this.r,
          y,
          m.z + c * this.r,
          Math.sin(q) * v,
          rr(-6, -1),
          Math.cos(q) * v,
          i % 2 ? W.col : 0xffe0a0,
          rr(0.35, 0.65),
          rr(0.3, 0.7),
          1
        );
      }
      if (this.t > this.shotN * 0.24) {
        this.shotN++;
        if (this.shotN % 2) sfx('launch');
        const chk = P => {
          const dx = P.x - this.x,
            dz = P.z - this.z,
            l = Math.hypot(dx, dz);
          return l < a.r && Math.abs(wrap(Math.atan2(dx, dz) - this.face)) < 0.42 && P.y - this.y < 2.2;
        };
        if (chk(player.pos)) W.hero(a.dmg * 1.6, s * 5, c * 5, '火の いきは、よこへ まわりこもう');
        for (const n of W.squad) if (!(n.down > 0) && !(n.evade > 0) && chk(n.pos)) W.npc(n, a.dmg, s, c);
      }
      return [0, 0, -0.1];
    }
    return [0, 0, 0.3];
  }
  end() {
    const a = this.atk;
    if (a.k === 'leap') {
      this.x = this.ax;
      this.z = this.az;
      this.lift = 0;
      this.lean = 0;
      strikeAt(this.x, this.z, a.r, a.dmg);
      this.sq = 1;
      for (let i = 0; i < 5; i++)
        puff(
          this.x + rr(-1, 1) * a.r * 0.6,
          this.y + 0.3,
          this.z + rr(-1, 1) * a.r * 0.6,
          rr(0.7, 1.3) * this.T.r,
          0.8,
          0xa89878
        );
      sfx('stomp', clamp(this.T.r * 0.4, 0.15, 0.8));
      quake(0.14 * this.T.r, this.x, this.z);
      if (a.ring) wave(this.x, this.z, 11, a.dmg * 0.7, 5.5);
    }
    if (a.k === 'dive') this.lift = 0;
    this.st = 'rest';
    this.rest = a.rest * rr(0.9, 1.2);
    this.t = 0;
  }
  pop() {
    const m = this.mid(),
      k = this.T.r;
    for (let i = 0; i < 14; i++)
      spark(m.x, m.y, m.z, rr(-6, 6), rr(0, 8), rr(-6, 6), W.col, rr(0.3, 0.8), 0.22 * k ** 0.5, 5);
    for (let i = 0; i < 3 + k * 2; i++)
      puff(
        m.x + rr(-1, 1) * k,
        m.y + rr(-1, 1) * k * 0.6,
        m.z + rr(-1, 1) * k,
        rr(0.8, 1.5) * k,
        rr(0.8, 1.4),
        W.kind === 'suika' ? 0xf06070 : 0xf0e8e0
      );
  }
}
const rp = { x: 0, y: 0, z: 0 };
// 弧をえがく ひっかき・斬撃の あと
export function arc(x, y, z, face, r, col, tilt = 0) {
  const n = 9;
  let p = null;
  for (let i = 0; i <= n; i++) {
    const a = face + (i / n - 0.5) * 2.5,
      q = V(x + Math.sin(a) * r, y + (i / n - 0.5) * tilt * r, z + Math.cos(a) * r);
    if (p) line(p, q, col, 0.055 * (1 + Math.sin((i / n) * 3.14)), 0.17);
    p = q;
  }
}

/* ---------- 敵を描く ---------- */
const Xv = V(0, 0, 0),
  Yv = V(0, 0, 0),
  Zv = V(0, 0, 0),
  DN = V(0.01, -1, 0.02);
class Skin {
  constructor(kind) {
    this.g = new THREE.Group();
    scene.add(this.g);
    this.B = {};
    this.rigs = [];
    const b = (k, name, n) => {
      const q = (this.B[k] = new Batch(this.g, name, n, true));
      for (const m of q.ms) {
        m.setColorAt(0, WHITE);
      }
      return q;
    };
    const ds = new Set(TYPES[kind].map(t => t.d));
    if (ds.has('giant'))
      for (let i = 0; i < 10; i++) {
        const r = new Rig('giant');
        r.mesh.frustumCulled = false;
        r.mesh.material = r.mesh.material.clone();
        r.root.visible = false;
        this.g.add(r.root);
        this.rigs.push(r);
      }
    if (ds.has('alien'))
      b(
        'alien',
        lowpoly('alien', r => r.set(POSE.tele(0), 99, 1), 0, 0.045),
        20
      );
    if (ds.has('ufo')) b('ufo', 'ufo', 14);
    if (ds.has('kaiju')) {
      ['kaiju_body', 'kaiju_jaw', 'kaiju_tail'].forEach((n, i) => b('k' + i, n, 14));
      b('k3', 'kaiju_leg', 28);
      b('k4', 'kaiju_arm', 28);
    }
    if (ds.has('gaikotsu')) b('gaikotsu', 'gaikotsu', 24);
    if (ds.has('tako')) b('tako', 'tako_head', 14);
    if (ds.has('ushi')) b('ushi', 'ushi', 20);
    if (ds.has('kasa')) {
      b('kasa', 'kasasagi', 16);
      b('w0', 'kasa_wing', 16);
      b('w1', 'kasa_wing', 16);
    }
    if (ds.has('suikahei')) b('suikahei', 'suikahei', 20);
    if (ds.has('ball')) b('ball', 'suikaface', 18);
    if (ds.has('drill')) b('drill', 'drill', 20);
    if (ds.has('enpitu')) b('enpitu', 'enpitu', 16);
    if (ds.has('ryu')) {
      b('s0', 'ryu_head', 14);
      b('s1', 'ryu_jaw', 14);
      b('s2', 'ryu_seg', 140);
    }
  }
  base(f, turn = 0) {
    const T = f.T,
      pv = T.tall * 0.5,
      q = f.sq;
    Q.setFromEuler(
      E.set(f.tilt + (f.st === 'dead' || f.st === 'air' ? f.lean : 0), f.face + turn, f.T.roll ? 0 : 0, 'YXZ')
    );
    S.set(f.s * (1 + q * 0.18), f.s * (1 - q * 0.22), f.s * (1 + q * 0.18));
    T0.set(0, -pv, 0).applyQuaternion(Q);
    return M.compose(T1.set(f.x + T0.x, f.y + f.h + f.lift + pv + T0.y - f.sink * T.tall * 1.1, f.z + T0.z), Q, S);
  }
  draw(dt, now) {
    const B = this.B;
    for (const k in B) B[k].begin();
    let ri = 0;
    for (const f of W.foes) {
      const c = f.flash > 0.05 ? HOT[Math.min(4, (f.flash * 5) | 0)] : WHITE,
        d = f.T.d,
        v = f.sp2 || 0,
        w = f.phase;
      if (d === 'giant') {
        const r = (f.rig ||= this.rigs.find(q => !q.used));
        if (!r) continue;
        r.used = f;
        const o = r.root;
        o.visible = true;
        this.base(f).decompose(o.position, o.quaternion, o.scale);
        if (f.st === 'dead' || f.st === 'air') r.set(POSE.float(now * 2), 14, dt);
        else if (f.st === 'wind')
          r.set(
            f.atk.k === 'stomp' || f.atk.k === 'leap'
              ? { ru: -2.9, lu: -2.9, tx: -0.3, lt: -0.5, rt: -0.3, ls: 1, rs: 0.9 }
              : { ru: -2.5, lu: -0.6, ty: 0.7, tx: -0.1 },
            16,
            dt
          );
        else if (f.st === 'act')
          r.set(
            f.atk.k === 'charge'
              ? { ru: -1.4, lu: -1.4, tx: 0.5 }
              : f.atk.k === 'leap'
                ? { ru: -2.8, lu: -2.8, tx: 0.5, lt: -0.9, rt: -0.7, ls: 1.2, rs: 1.2 }
                : { ru: -0.6, lu: -0.7, ty: -0.9, tx: 0.5 },
            24,
            dt
          );
        else r.walk(dt, v / f.s);
        r.apply();
        r.mesh.material.emissive?.setRGB(f.flash * 0.8 + 0.1, f.flash * 0.8 + 0.07, f.flash * 0.8 + 0.05);
        ri++;
        continue;
      }
      if (d === 'alien') {
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(w * 3) * 0.14 * Math.min(1, v / 3)));
        B.alien.add(M, c);
      } else if (d === 'ufo') {
        this.base(f, now * 1.5);
        M.multiply(M2.makeRotationZ(Math.sin(now * 3 + f.ph) * 0.14));
        B.ufo.add(M, c);
      } else if (d === 'kaiju') {
        K.copy(this.base(f));
        drawKaiju(K, w * 2, f.st === 'wind' || f.st === 'act' ? 0.7 : 0.15 + 0.1 * Math.sin(now * 4), (i, m) =>
          B['k' + i].add(m, c)
        );
      } else if (d === 'kasa') {
        M2.copy(this.base(f));
        B.kasa.add(M2, c);
        [1, -1].forEach((s, i) => {
          K.compose(
            T0.set(s * 0.05, 0.03, 0),
            Q2.setFromEuler(E.set(0, 0, s * Math.sin(now * 13 + f.ph) * 0.8)),
            S.set(s, 1, 1)
          );
          B['w' + i].add(K2.multiplyMatrices(M2, K), c);
        });
      } else if (d === 'ushi') {
        this.base(f);
        M.multiply(M2.makeRotationX(Math.sin(w * 3) * 0.09 * Math.min(1, v / 4)));
        B.ushi.add(M, c);
        if (v > 5 && Math.random() < dt * 8)
          spark(f.x + rr(-0.5, 0.5), f.y + rr(0.4, 1.6) * f.s, f.z + rr(-0.5, 0.5), 0, 1, 0, 0xffe890, 0.7, 0.2, 0);
      } else if (d === 'suikahei') {
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(w * 4) * 0.17 * Math.min(1, v / 3)));
        B.suikahei.add(M, c);
      } else if (d === 'drill') {
        // のっしのっしと、左右に ゆれて 歩く
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(w * 4) * 0.2 * Math.min(1, v / 3)));
        B.drill.add(M, c);
      } else if (d === 'enpitu') {
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(now * 9 + f.ph) * 0.2));
        B.enpitu.add(M, c);
      } else if (d === 'ball') {
        f.rl = (f.rl || 0) + ((v * dt) / f.r) * (f.st === 'wind' ? 3 : 1) + (f.st === 'wind' ? dt * 12 : 0);
        const s = (f.r / 0.17) * (1 + f.sq * 0.12);
        Q.setFromEuler(E.set(f.rl + f.lean, f.st === 'act' || v < 1 ? f.face : Math.atan2(f.mx, f.mz), 0, 'YXZ'));
        T0.set(0, -0.165 * s, 0).applyQuaternion(Q);
        M.compose(T1.set(f.x + T0.x, f.y + f.h + f.lift + f.r + T0.y, f.z + T0.z), Q, S.setScalar(s));
        B.ball.add(M, c);
      } else if (d === 'gaikotsu') {
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(w * 3.4) * 0.12 * Math.min(1, v / 3)));
        B[d].add(M, c);
        if (Math.random() < dt * 3)
          spark(
            f.x + rr(-0.4, 0.4),
            f.y + rr(0.5, 1.6) * f.s,
            f.z + rr(-0.4, 0.4),
            0,
            rr(0.5, 1.5),
            0,
            0x5aa0ff,
            rr(0.4, 0.8),
            0.16,
            -1
          );
      } else if (d === 'wisp') {
        const m = f.mid();
        for (let i = 0; i < 3; i++)
          spark(
            m.x + rr(-0.25, 0.25),
            m.y + rr(-0.2, 0.2),
            m.z + rr(-0.25, 0.25),
            0,
            rr(1, 2.6),
            0,
            f.flash > 0.1 ? 0xffffff : i ? 0x50a0ff : 0xc0e8ff,
            rr(0.2, 0.45),
            rr(0.4, 0.8),
            -1
          );
      } else if (d === 'ryu') {
        // 空を およぐ 子竜。体は 頭の 通ったあとを ついてくる
        const m = f.mid(),
          L = (f.tr ||= Array.from({ length: 10 }, (_, i) =>
            V(m.x - Math.sin(f.face) * i * f.s * 0.95, m.y, m.z - Math.cos(f.face) * i * f.s * 0.95)
          )),
          sw = Math.sin(w * 2.2 + f.ph);
        L[0].set(
          m.x + Math.cos(f.face) * sw * f.s * 0.5,
          m.y + Math.sin(now * 2.6 + f.ph) * 0.3 + (f.st === 'wind' ? 0.8 : 0),
          m.z - Math.sin(f.face) * sw * f.s * 0.5
        );
        const seg = f.s * 0.98;
        for (let i = 1; i < L.length; i++) {
          const a = L[i - 1],
            b = L[i];
          b.y += Math.sin(now * 4.4 - i * 0.8 + f.ph) * dt * 1.6;
          T0.copy(b).sub(a);
          if (T0.lengthSq() < 0.0001) T0.set(0, 0, 1);
          b.copy(a).addScaledVector(T0.normalize(), seg);
          b.y = Math.max(b.y, gy(b.x, b.z) + f.s * 0.6);
          Yv.copy(b).sub(a).normalize();
          Xv.crossVectors(Yv, DN).normalize();
          Zv.crossVectors(Xv, Yv);
          const r = f.s * 0.82 * Math.sin(Math.PI * (0.3 + (i / L.length) * 0.66));
          K.makeBasis(Xv.multiplyScalar(r), Yv.multiplyScalar(seg), Zv.multiplyScalar(r));
          K.setPosition(T1.copy(a).add(b).multiplyScalar(0.5));
          B.s2.add(K, c);
        }
        Q.setFromEuler(E.set(0.05 + f.tilt * 0.6 + (f.st === 'dead' ? f.lean : 0), f.face + sw * 0.12, 0, 'YXZ'));
        M2.compose(L[0], Q, S.setScalar(f.s * 0.95));
        B.s0.add(M2, c);
        K.compose(
          T0.set(0, -0.2, -0.1),
          Q2.setFromEuler(
            E.set(f.st === 'wind' || f.st === 'act' ? 0.75 : 0.25 + Math.sin(now * 5 + f.ph) * 0.12, 0, 0)
          ),
          S.set(1, 1, 1)
        );
        B.s1.add(K2.multiplyMatrices(M2, K), c);
      } else if (d === 'tako') {
        this.base(f);
        M.multiply(M2.makeRotationZ(Math.sin(now * 3 + f.ph) * 0.08));
        B.tako.add(M, c);
      }
    }
    for (const k in B) B[k].end();
    for (const r of this.rigs)
      if (r.used && !W.foes.includes(r.used)) {
        r.used.rig = null;
        r.used = null;
        r.root.visible = false;
      }
  }
  free() {
    for (const k in this.B) this.B[k].free();
    for (const r of this.rigs) {
      r.mesh.material.dispose();
    }
    scene.remove(this.g);
  }
}
let skin = null;
export const begin = (kind, col) => {
    end();
    W.kind = kind;
    W.col = col;
    skin = new Skin(kind);
    W.foes.length = 0;
  },
  end = () => {
    skin?.free();
    skin = null;
    W.foes.length = 0;
    clearMarks();
    for (const s of shots) if (s.m) scene.remove(s.m);
    shots.length = 0;
    for (const q of thrown) if (q.m) scene.remove(q.m);
    thrown.length = 0;
    for (const l of lines) {
      l.t = 0;
      l.m.visible = false;
    }
    tm.count = bm.count = 0;
  };
// 敵を出す。うしろの 大群の 列から とびだして、こっちへ 走ってくる。first=はじめから 近くにいる
export function spawn(max = 9, tier = 1, first = false) {
  if (W.foes.filter(f => f.st !== 'dead').length >= max) return null;
  const L = TYPES[W.kind].filter((t, i) => i < 1 + tier),
    sum = L.reduce((a, t) => a + t.w, 0);
  let r = Math.random() * sum,
    T = L[0];
  for (const t of L)
    if ((r -= t.w) < 0) {
      T = t;
      break;
    }
  const big = W.foes.filter(f => f.T.heavy && f.st !== 'dead').length;
  if (T.heavy && big >= 2) T = L[0];
  let x, z;
  for (let i = 0; i < 9; i++) {
    if (T.fall) {
      const h = W.heroIn() ? 0.7 : 0,
        a = arena.a + rr(-2, 2),
        d = rr(7, 16);
      x = lerp(arena.x, player.pos.x, h) + Math.sin(a) * d;
      z = lerp(arena.z, player.pos.z, h) + Math.cos(a) * d;
    } else {
      const a = arena.a + (first ? rr(-0.5, 0.5) : rr(-0.95, 0.95)),
        d = first ? rr(13, 24) : rr(40, 45);
      x = arena.x + Math.sin(a) * d;
      z = arena.z + Math.cos(a) * d;
    }
    const s = surfaceAt(x, z, 90);
    if (s.y - gy(x, z) < 1 && Math.hypot(x - player.pos.x, z - player.pos.z) > 5) break;
  }
  const f = new Foe(T, x, z);
  T.no = TYPES[W.kind].indexOf(T);
  f.face = arena.a + Math.PI;
  if (T.fall) mark(x, z, T.r + 0.8, 1.8, null, f);
  W.foes.push(f);
  return f;
}
/* ---------- とんでくる 大きな もの（岩・星・スイカ・火の玉） ---------- */
const thrown = [],
  ROCK = { giant: ['rock'], tanabata: ['hoshi', 1.1], suika: ['suika', 6], raibo: ['drill', 1.3] };
// k = なげる 形 [名前, 大きさ]
export function toss(a, b, T, size, done, k = ROCK[W.kind]) {
  let m = null;
  if (k) {
    if (k[0] === 'rock') {
      m = new THREE.Mesh(
        (toss.g ||= new THREE.IcosahedronGeometry(1, 1)),
        (toss.m ||= new THREE.MeshLambertMaterial({ color: 0x7a7064, flatShading: true }))
      );
      m.scale.set(size, size * 0.8, size * 0.9);
    } else {
      m = model(k[0]);
      m.scale.setScalar(size * k[1]);
    }
    scene.add(m);
  }
  thrown.push({
    a: a.clone(),
    b: b.clone(),
    t: 0,
    T,
    m,
    size,
    done,
    up: a.y - b.y > 30 ? 0 : 6 + a.distanceTo(b) * 0.16,
    s: rr(4, 9)
  });
}
function updateThrown(dt) {
  for (let i = thrown.length - 1; i >= 0; i--) {
    const q = thrown[i];
    q.t += dt;
    const k = Math.min(1, q.t / q.T),
      p = T0.copy(q.a).lerp(q.b, k);
    p.y += Math.sin(k * Math.PI) * q.up;
    if (q.m) {
      q.m.position.copy(p);
      q.m.rotation.set(q.t * q.s, q.t * q.s * 0.6, 0);
    }
    const fire = !q.m;
    for (let j = 0; j < (fire ? 4 : 1); j++)
      spark(
        p.x + rr(-0.4, 0.4) * q.size,
        p.y + rr(-0.4, 0.4) * q.size,
        p.z + rr(-0.4, 0.4) * q.size,
        rr(-1, 1),
        rr(-1, 1),
        rr(-1, 1),
        j % 2 ? 0xfff0c0 : W.col,
        rr(0.25, 0.5),
        q.size * (fire ? 1 : 0.5),
        0
      );
    if (k >= 1) {
      const e = q.b.clone();
      if (q.m) scene.remove(q.m);
      thrown.splice(i, 1);
      q.done?.(e);
    }
  }
}
export function updateCombat(dt, now, hide = false) {
  for (let i = W.foes.length - 1; i >= 0; i--) if (!W.foes[i].update(dt, now)) W.foes.splice(i, 1);
  const F = W.foes;
  for (let i = 0; i < F.length; i++)
    for (let j = i + 1; j < F.length; j++) {
      const a = F[i],
        b = F[j];
      if (a.st === 'dead' || b.st === 'dead') continue;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        d = Math.hypot(dx, dz) || 0.01,
        m = (a.r + b.r) * 0.95;
      if (d < m) {
        const k = ((m - d) / d) * 0.5;
        a.x -= dx * k;
        a.z -= dz * k;
        b.x += dx * k;
        b.z += dz * k;
      }
    }
  // ぼくと 敵が かさならないように
  const p = player.pos;
  if (!player.fly && p.x < 900)
    for (const f of F) {
      if (f.st === 'dead' || f.T.air || p.y - f.y > f.T.tall) continue;
      const d = Math.hypot(p.x - f.x, p.z - f.z),
        m = f.r + 0.3;
      if (d < m && d > 0.01 && f.st !== 'act' && !(player.dodge > 0)) {
        p.x = f.x + ((p.x - f.x) / d) * m;
        p.z = f.z + ((p.z - f.z) / d) * m;
      }
    }
  updateMarks(dt, hide);
  updateBullets(dt);
  updateShots(dt);
  updateThrown(dt);
  updateLines(dt);
  skin?.draw(dt, now);
}
export const nearFoe = (p, r = 99, flt) => {
  let b = null;
  for (const f of W.foes) {
    if (f.st === 'dead' || (f.st === 'in' && f.t < 0.4) || (flt && !flt(f))) continue;
    const d = f.dist(p) - f.r * 0.6;
    if (d < r) {
      r = d;
      b = f;
    }
  }
  return b;
};
export { quake as shakeAt, rr, pick, clamp, ease, wrap, V, GEO, splash, burst };
