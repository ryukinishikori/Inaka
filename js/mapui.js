// 左上の 小さな地図と、ひらくと 画面いっぱいの 地図（ピンを たてられる）
import * as THREE from './three.js';
import { player, cam } from './player.js';
import { PLACE, HILL, FALL, POND, KIMO } from './map.js';
import { surfaceAt } from './physics.js';
import { tabi, FAR } from './terrain.js';
import { view, point, onLayout } from './view.js';
import { LS, life } from './store.js';
import { BASHO } from './basho.js';
import { sfx } from './audio.js';
import { hold } from './win.js';
import { tip, aimAt } from './hints.js';

const $ = id => document.getElementById(id),
  EX = { x: -262, z: -292, L: 582 },
  COL = [
    ['赤', '#e2452f'],
    ['青', '#2f7fd6'],
    ['黄', '#f2b81e'],
    ['緑', '#2f9a55'],
    ['紫', '#8a56c8']
  ],
  MAXP = 12,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const img = new Image();
let ready = false;
img.onload = () => {
  ready = true;
  if (open) paint();
};
img.src = 'assets/map.webp';
// いま いる 場所の 地図：町か、町の外の 場所（tabi.d.map = { src, x, z, L }：まん中から 見た 左上と 1辺の 長さ）
const sheet = () => {
  const d = tabi.d,
    m = d?.map;
  if (!d) return { img, ok: ready, ...EX, c: '#cfd8a8', c2: '#7a8f52' };
  if (!m) return { ok: false, x: d.x - 60, z: -60, L: 120, c: '#cfd8a8', c2: '#7a8f52' };
  if (!m.img) {
    m.img = new Image();
    m.img.onload = () => {
      m.ok = true;
      if (open) paint();
    };
    m.img.src = m.src;
  }
  return { img: m.img, ok: m.ok, x: d.x + m.x, z: m.z, L: m.L, c: m.c || '#cfd8a8', c2: m.c || '#7a8f52' };
};
const P = PLACE,
  NAME = [
    ['うち', P.home.x, P.home.z, 1],
    ['学校', P.school.x, P.school.z, 1],
    ['校庭', P.ground.x, P.ground.z],
    ['体育館', P.gym.x, P.gym.z],
    ['プール', P.pool.x, P.pool.z],
    ['スーパーひなた', P.super.x, P.super.z, 1],
    ['役場', P.hall.x, P.hall.z, 1],
    ['ヒナタマート', P.conbini.x, P.conbini.z],
    ['日向駅', P.station.x, P.station.z, 1],
    ['野球場', P.ball.x, P.ball.z, 1],
    ['ヒナタモータース', P.cars.x, P.cars.z, 1],
    ['おばあちゃんち', P.baa.x, P.baa.z, 1],
    ['水の公園', P.park.x, P.park.z],
    ['日向神社', P.shrine.x, P.shrine.z, 1],
    ['お墓', P.grave.x, P.grave.z],
    ['ガソリンスタンド', P.gas.x, P.gas.z],
    ['みんなの広場', P.plaza.x, P.plaza.z],
    ['だがし屋', 20, -18],
    ['ため池', POND.x, POND.z, 1],
    ['展望台', HILL.dx, HILL.dz, 1],
    ['日向の滝', 176, FALL.z, 1],
    ['赤い橋', 180, -89, 1],
    ['南の 田んぼ', -14, 176, 1],
    ['あやしい 林', KIMO.x, KIMO.z],
    ['日向組（金物）', P.kumi.x, P.kumi.z]
  ];
export const places = NAME;
// 町の外では、そこの 名まえ（tabi.d.names = [[名まえ, x, z, 大きいか]…]）
const names = () =>
  tabi.d
    ? (tabi.d.names || []).map(([n, x, z, b]) => [n, x + tabi.d.x, z, b])
    : NAME.concat(
        Object.keys(BASHO)
          .filter(k => BASHO[k].gate && (BASHO[k].fuda || life.tabi?.[k]))
          .map(k => [BASHO[k].fuda ? BASHO[k].name + 'へ' : BASHO[k].name, BASHO[k].gate[0], BASHO[k].gate[1], 1])
      );
let pins = LS.get('natsu-pins', [])
    .filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z))
    .slice(0, MAXP),
  root,
  marks = () => [],
  town = () => [],
  ruins = () => [],
  foes = () => [],
  bugs = () => [],
  open = false,
  S = { x: 0, z: 0, s: 1.5 },
  sel = null,
  mt = 0;
const save = () => {
  LS.set('natsu-pins', pins);
  flags();
};

/* ---------- 村に立つ 旗 ---------- */
const pole = new THREE.CylinderGeometry(0.03, 0.035, 3, 6).translate(0, 1.5, 0),
  cloth = (() => {
    const g = new THREE.PlaneGeometry(0.95, 0.6, 8, 1).translate(0.5, 2.62, 0),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5.5) * 0.07 * p.getX(i));
    g.computeVertexNormals();
    return g;
  })(),
  pm = new THREE.MeshLambertMaterial({ color: 0xe8e4da });
function flags() {
  root.traverse(o => {
    if (o.userData.m) o.material.dispose();
  });
  root.clear();
  for (const q of pins) {
    const g = new THREE.Group(),
      f = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ color: COL[q.c % 5][1], side: THREE.DoubleSide }));
    f.userData.m = 1;
    const s = new THREE.Mesh(pole, pm);
    s.castShadow = f.castShadow = true;
    g.add(s, f);
    g.position.set(q.x, surfaceAt(q.x, q.z, 90).y, q.z);
    g.rotation.y = 0.5;
    root.add(g);
  }
}

/* ---------- 左上の 小さな地図 ---------- */
const mc = $('mini'),
  mg = mc.getContext('2d'),
  R = 46,
  D = 2;
function dot(g, x, y, r, c, e = '#fff') {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = c;
  g.fill();
  if (e) {
    g.lineWidth = 1.5;
    g.strokeStyle = e;
    g.stroke();
  }
}
function pinAt(g, x, y, c, k = 1) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-1, -5, -6, -7, -6, -12);
  g.arc(0, -12, 6, Math.PI, 0);
  g.bezierCurveTo(6, -7, 1, -5, 0, 0);
  g.fillStyle = c;
  g.fill();
  g.lineWidth = 1.4;
  g.strokeStyle = '#fff';
  g.stroke();
  g.beginPath();
  g.arc(0, -12, 2.2, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
}
function me(g, x, y, a, k = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(k, k);
  g.beginPath();
  g.moveTo(0, -8);
  g.lineTo(5.6, 6);
  g.lineTo(0, 3);
  g.lineTo(-5.6, 6);
  g.closePath();
  g.fillStyle = '#ffd83a';
  g.strokeStyle = '#3a2a10';
  g.lineWidth = 1.6;
  g.stroke();
  g.fill();
  g.restore();
}
function block(g, x, y, [, , w, d, r, h], k) {
  g.save();
  g.translate(x, y);
  g.rotate(-r);
  g.fillStyle = h > 60 ? '#35506e' : h > 25 ? '#5b7690' : '#8a97a2';
  g.fillRect((-w * k) / 2, (-d * k) / 2, w * k, d * k);
  g.strokeStyle = '#ffffffb0';
  g.lineWidth = 0.8;
  g.strokeRect((-w * k) / 2, (-d * k) / 2, w * k, d * k);
  g.restore();
}
function cross(g, x, y, r) {
  g.beginPath();
  g.moveTo(x - r, y - r);
  g.lineTo(x + r, y + r);
  g.moveTo(x + r, y - r);
  g.lineTo(x - r, y + r);
  g.lineWidth = r * 1.1;
  g.strokeStyle = '#fff';
  g.stroke();
  g.lineWidth = r * 0.6;
  g.strokeStyle = '#d02818';
  g.stroke();
}
function mini() {
  const g = mg,
    p = player.pos,
    M = sheet(),
    away = !!tabi.d,
    far = player.car || player.bike ? 105 : 62,
    k = R / far,
    y = cam.yaw;
  g.setTransform(D, 0, 0, D, 0, 0);
  g.clearRect(0, 0, 100, 100);
  g.save();
  g.translate(50, 50);
  g.beginPath();
  g.arc(0, 0, R, 0, 7);
  g.fillStyle = M.c2;
  g.fill();
  g.clip();
  g.rotate(y);
  if (M.ok) {
    const q = M.img.width / M.L,
      r = far * 1.03;
    g.drawImage(
      M.img,
      (p.x - r - M.x) * q,
      (p.z - r - M.z) * q,
      r * 2 * q,
      r * 2 * q,
      -r * k,
      -r * k,
      r * 2 * k,
      r * 2 * k
    );
  }
  for (const b of town())
    if (Math.abs(b[0] - p.x) < far + 20 && Math.abs(b[1] - p.z) < far + 20)
      block(g, (b[0] - p.x) * k, (b[1] - p.z) * k, b, k);
  g.restore();
  g.save();
  g.translate(50, 50);
  const c = Math.cos(y),
    s = Math.sin(y),
    put = (x, z, lim = 1) => {
      const dx = (x - p.x) * k,
        dz = (z - p.z) * k;
      let a = dx * c - dz * s,
        b = dx * s + dz * c;
      const l = Math.hypot(a, b),
        m = R * lim;
      if (l > m) {
        a *= m / l;
        b *= m / l;
      }
      return [a, b, l > m];
    };
  for (const [x, z, n] of marks()) {
    void n;
    const [a, b, o] = put(x, z);
    if (!o) dot(g, a, b, 2, '#ff8a2a', null);
  }
  for (const [x, z] of ruins()) {
    const [a, b, o] = put(x, z);
    if (!o) cross(g, a, b, 3.4);
  }
  for (const [x, z, c] of bugs()) {
    const [a, b, o] = put(x, z);
    if (!o) dot(g, a, b, 2.4, c, '#0009');
  }
  for (const [x, z, big] of foes()) {
    const [a, b, o] = put(x, z);
    if (!o) dot(g, a, b, big ? 5 : 2, '#ff2a18', null);
  }
  for (const q of away ? [] : pins) {
    const [a, b, o] = put(q.x, q.z, 0.92);
    if (o) dot(g, a, b, 3.2, COL[q.c % 5][1]);
    else pinAt(g, a, b, COL[q.c % 5][1], 0.7);
  }
  const t = away ? null : tip.at;
  if (t) {
    const [a, b] = put(t[0], t[1], 0.9);
    dot(g, a, b, 4.2, '#d8402a', '#ffe27a');
  }
  g.beginPath();
  g.arc(0, 0, R, 0, 7);
  g.lineWidth = 2.5;
  g.strokeStyle = '#fbf6e8';
  g.stroke();
  me(g, 0, 0, Math.PI - player.face + y, 0.95);
  {
    const a = s * (R - 1),
      b = -c * (R - 1);
    g.font = '700 9px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    dot(g, a, b, 6, '#223a4e', '#fbf6e8');
    g.fillStyle = '#fff';
    g.fillText('北', a, b + 0.5);
  }
  g.restore();
}

/* ---------- 大きな地図 ---------- */
const bc = $('mapC'),
  bg = bc.getContext('2d'),
  toS = (x, z) => [(x - S.x) * S.s + view.w / 2, (z - S.z) * S.s + view.h / 2],
  toM = (x, y) => [(x - view.w / 2) / S.s + S.x, (y - view.h / 2) / S.s + S.z],
  dpr = () => Math.min(2, devicePixelRatio || 1);
const fitS = () => {
  const EX = sheet(),
    lo = Math.max(view.h / EX.L, (view.w / EX.L) * 0.62);
  S.s = clamp(S.s, lo, 6);
  const hw = view.w / 2 / S.s,
    hh = view.h / 2 / S.s,
    c = (v, a, L, h) => (h * 2 >= L ? a + L / 2 : clamp(v, a + h, a + L - h));
  S.x = c(S.x, EX.x, EX.L, hw);
  S.z = c(S.z, EX.z, EX.L, hh - 24 / S.s);
};
function label(g, t, x, y, f, c = '#2b2a26') {
  g.font = f;
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = '#fffdf2e0';
  g.strokeText(t, x, y);
  g.fillStyle = c;
  g.fillText(t, x, y);
}
function paint() {
  const w = view.w,
    h = view.h,
    d = dpr(),
    g = bg,
    M = sheet(),
    away = tabi.d;
  if (bc.width !== ((w * d) | 0) || bc.height !== ((h * d) | 0)) {
    bc.width = (w * d) | 0;
    bc.height = (h * d) | 0;
  }
  fitS();
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = M.c;
  g.fillRect(0, 0, w, h);
  const [x0, y0] = toS(M.x, M.z);
  g.imageSmoothingQuality = 'high';
  if (M.ok) g.drawImage(M.img, x0, y0, M.L * S.s, M.L * S.s);
  for (const b of town()) {
    const [a, c] = toS(b[0], b[1]);
    block(g, a, c, b, S.s);
  }
  for (const [x, z] of ruins()) {
    const [a, c] = toS(x, z);
    cross(g, a, c, 6);
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ui = '"Zen Kaku Gothic New",sans-serif';
  const used = [],
    free = (x, y, t, s) => {
      const a = t.length * s * 0.55 + 3;
      if (used.some(u => Math.abs(u[0] - x) < u[2] + a && Math.abs(u[1] - y) < s + 2)) return false;
      used.push([x, y, a]);
      return true;
    };
  for (const [n, x, z, big] of names()) {
    const [a, b] = toS(x, z),
      s = big ? 13 : 11;
    if ((big || S.s > 1.9) && free(a, b, n, s)) label(g, n, a, b, `700 ${s}px ${ui}`);
  }
  for (const [x, z, n] of marks()) {
    const [a, b] = toS(x, z);
    dot(g, a, b, S.s > 2.2 ? 4.5 : 3.2, '#ff8a2a');
    if (S.s > 2.6 && free(a, b + 13, n, 10)) label(g, n, a, b + 13, `700 10px ${ui}`, '#a04808');
  }
  for (const [x, z, big] of foes()) {
    const [a, b] = toS(x, z);
    dot(g, a, b, big ? 9 : 3, '#ff2a18', big ? '#fff' : null);
  }
  const t = away ? null : tip.at;
  if (t) {
    const [a, b] = toS(t[0], t[1]);
    dot(g, a, b, 7, '#d8402a', '#ffe27a');
    label(g, tip.name || 'ヒント', a, b - 16, `700 11px ${ui}`, '#b02a18');
  }
  for (const q of away ? [] : pins) {
    const [a, b] = toS(q.x, q.z);
    pinAt(g, a, b, COL[q.c % 5][1], sel?.pin === q ? 1.9 : 1.35);
  }
  if (sel && !sel.pin) {
    const [a, b] = toS(sel.x, sel.z);
    g.beginPath();
    g.arc(a, b, 11, 0, 7);
    g.lineWidth = 3;
    g.strokeStyle = '#223a4e';
    g.stroke();
    dot(g, a, b, 3, '#223a4e');
  }
  const p = player.pos;
  if (p.x < 900 || (away && p.x > FAR)) {
    const [a, b] = toS(p.x, p.z);
    dot(g, a, b, 14, '#ffd83a44', '#ffd83a');
    me(g, a, b, Math.PI - player.face, 1.25);
  }
}
const btn = (t, f, c = '') => {
  const b = document.createElement('button');
  b.textContent = t;
  b.className = c;
  b.addEventListener('click', f);
  return b;
};
function pickUp(x, z) {
  // 地図を さわった
  const near = (L, f, px) => {
      let b = null,
        r = px / S.s;
      for (const q of L) {
        const [a, c] = f(q),
          d = Math.hypot(a - x, c - z);
        if (d < r) {
          r = d;
          b = q;
        }
      }
      return b;
    },
    q = near(tabi.d ? [] : pins, e => [e.x, e.z - 12 / S.s], 24);
  if (q) {
    sel = { x: q.x, z: q.z, pin: q, n: 'ピン' };
  } else {
    const m = S.s > 2.2 ? near(marks(), e => [e[0], e[1]], 20) : null,
      n = near(names(), e => [e[1], e[2]], 24);
    sel = m
      ? { x: m[0], z: m[1], n: m[2] }
      : n
        ? { x: n[1], z: n[2], n: n[0] }
        : tabi.d
          ? null
          : { x: clamp(x, -258, 262), z: clamp(z, -262, 258), n: 'この ばしょ' };
  }
  sfx('page');
  card();
  paint();
}
function card() {
  const c = $('mapCard');
  c.hidden = !sel;
  if (!sel) return;
  const p = player.pos,
    d = p.x < 900 || tabi.d ? `${Math.round(Math.hypot(sel.x - p.x, sel.z - p.z) / 5) * 5}m` : '',
    b = document.createElement('b'),
    s = document.createElement('span'),
    r = document.createElement('div');
  b.textContent = sel.n;
  s.textContent = d;
  c.replaceChildren(b, s, r);
  if (sel.pin)
    r.append(
      btn('ここへ 行く', go, 'go'),
      btn('ピンを ぬく', () => {
        pins = pins.filter(q => q !== sel.pin);
        save();
        sel = null;
        sfx('miss');
        card();
        paint();
      })
    );
  else if (!tabi.d) {
    for (let i = 0; i < 5; i++) {
      const q = btn(
        '',
        () => {
          if (pins.length >= MAXP) {
            s.textContent = `ピンは ${MAXP}本まで`;
            return;
          }
          const n = { x: sel.x, z: sel.z, c: i };
          pins.push(n);
          save();
          sfx('stamp');
          sel = { x: n.x, z: n.z, pin: n, n: 'ピン' };
          card();
          paint();
        },
        'pn'
      );
      q.style.setProperty('--c', COL[i][1]);
      q.setAttribute('aria-label', COL[i][0] + 'の ピン');
      r.append(q);
    }
    r.append(btn('ここへ 行く', go, 'go'));
  }
}
function go() {
  aimAt({ x: sel.x, z: sel.z, n: sel.n === 'この ばしょ' ? 'めざす ばしょ' : sel.n });
  sfx('ok');
  close();
}
export function openMap() {
  if (open) return;
  open = true;
  sel = null;
  const p = player.pos;
  if (p.x < 900 || p.x > FAR) {
    S.x = p.x;
    S.z = p.z;
  }
  S.s = tabi.d ? 3 : 1.7;
  $('mapT').textContent = (tabi.d?.name || '日向町') + 'の 地図';
  $('mapT').nextSibling.hidden = !!tabi.d;
  $('map').hidden = false;
  $('mapCard').hidden = true;
  hold(true);
  sfx('page');
  paint();
}
function close() {
  if (!open) return;
  open = false;
  $('map').hidden = true;
  hold(false);
  sfx('page');
}
{
  const T = new Map();
  let mv = 0,
    d0 = 0,
    t0 = 0;
  const two = () => {
    const [a, b] = [...T.values()];
    return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  bc.addEventListener('pointerdown', e => {
    e.preventDefault();
    try {
      bc.setPointerCapture(e.pointerId);
    } catch {
      /* 無視 */
    }
    T.set(e.pointerId, point(e));
    if (T.size === 1) {
      mv = 0;
      t0 = e.timeStamp;
    }
    if (T.size === 2) {
      d0 = two()[0];
      mv = 99;
    }
  });
  bc.addEventListener('pointermove', e => {
    const o = T.get(e.pointerId);
    if (!o) return;
    const n = point(e);
    if (T.size === 1) {
      mv += Math.hypot(n[0] - o[0], n[1] - o[1]);
      if (mv > 7) {
        S.x -= (n[0] - o[0]) / S.s;
        S.z -= (n[1] - o[1]) / S.s;
      }
      T.set(e.pointerId, n);
    } else {
      T.set(e.pointerId, n);
      const [d, x, y] = two();
      if (d0 > 0) zoom(d / d0, x, y);
      d0 = d;
    }
    if (mv > 7) paint();
  });
  const up = e => {
    if (!T.delete(e.pointerId)) return;
    if (!T.size && mv <= 7 && e.type === 'pointerup' && e.timeStamp - t0 < 600) pickUp(...toM(...point(e)));
    d0 = 0;
  };
  bc.addEventListener('pointerup', up);
  bc.addEventListener('pointercancel', up);
  bc.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0016), ...point(e));
    },
    { passive: false }
  );
}
function zoom(k, x = view.w / 2, y = view.h / 2) {
  const [a, b] = toM(x, y);
  S.s *= k;
  fitS();
  const [c, d] = toM(x, y);
  S.x += a - c;
  S.z += b - d;
  paint();
}
$('mapX').addEventListener('click', close);
$('mapP').addEventListener('click', () => zoom(1.5));
$('mapM').addEventListener('click', () => zoom(1 / 1.5));
$('mapMe').addEventListener('click', () => {
  const p = player.pos;
  if (p.x < 900 || p.x > FAR) {
    S.x = p.x;
    S.z = p.z;
    S.s = Math.max(S.s, 2.6);
    paint();
  }
});
addEventListener('keydown', e => {
  if (open && (e.code === 'Escape' || e.code === 'KeyM')) close();
  else if (!open && e.code === 'KeyM' && !mc.hidden) openMap();
});
onLayout(() => {
  if (open) paint();
});

// o.marks() = ミニゲームの ばしょ [[x, z, 名前]…]、o.foes() = 敵 [[x, z, 大きいか]…]
export function initMap(scene, o) {
  root = new THREE.Group();
  scene.add(root);
  marks = o.marks;
  foes = o.foes || foes;
  bugs = o.bugs || bugs;
  town = o.town || town;
  ruins = o.hurt || ruins;
  flags();
  mc.addEventListener('click', () => {
    if (o.can()) openMap();
  });
}
export function updateMap(dt, show) {
  const v = show && (player.pos.x < 900 || (!!tabi.d?.map && player.pos.x > FAR));
  if (mc.hidden === v) mc.hidden = !v;
  if (v && (mt -= dt) < 0) {
    mt = 0.12;
    mini();
  }
}
