// 空の まえぶれ：竜に 見える雲。えがいた絵を 遠くの 空に はる（1まいだけなので 軽い）
import * as THREE from './three.js';
import { time, mood, weather } from './daynight.js';

let cloud = null,
  eye = null;
export const omen = { dragon: 0, face: 0, eye: 0 };
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a);
// 竜の かたち：S字の 体・角・ひげ・足を、ふわふわの 丸で えがく
function paint() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d'),
    blob = (x, y, r, a) => {
      const q = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
      q.addColorStop(0, `rgba(255,255,255,${a})`);
      q.addColorStop(0.55, `rgba(250,250,255,${a * 0.62})`);
      q.addColorStop(1, 'rgba(235,240,255,0)');
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
  const at = t => [170 + t * 800, 250 + Math.sin(t * 8.6 + 0.6) * 118 * (0.45 + t * 0.7) + t * 10];
  const strand = (P, r, n = 26, a = 0.5) => {
    const C = new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], 0)));
    for (let i = 0; i <= n; i++) {
      const p = C.getPoint(i / n),
        k = r * (1 - (i / n) * 0.8);
      blob(p.x + rr(-1, 1) * k * 0.3, p.y + rr(-1, 1) * k * 0.3, k, a);
    }
  };
  for (let i = 0; i < 260; i++) {
    const t = i / 260,
      [x, y] = at(t),
      r = 50 * Math.sin(Math.PI * (0.24 + t * 0.74)) ** 0.7;
    blob(x + rr(-1, 1) * r * 0.35, y + rr(-1, 1) * r * 0.35, r * rr(0.55, 0.95), 0.16);
    if (i % 9 === 0) blob(x + rr(-4, 4), y - r * 1.05, r * rr(0.34, 0.5), 0.42);
  } // 体と 背びれ
  for (const t of [0.2, 0.27, 0.62, 0.7]) {
    const [x, y] = at(t);
    strand(
      [
        [x, y + 20],
        [x - 16, y + 74],
        [x - 46, y + 92]
      ],
      20
    );
    for (const k of [-16, -2, 12])
      strand(
        [
          [x - 46, y + 92],
          [x - 62 + k, y + 112],
          [x - 74 + k * 1.6, y + 124]
        ],
        8,
        10
      );
  } // 足と つめ
  const [hx, hy] = [150, 262];
  for (let i = 0; i < 70; i++) blob(hx + rr(-44, 40), hy + rr(-32, 26), rr(18, 36), 0.2);
  for (let i = 0; i < 46; i++) {
    blob(hx - 40 - i * 1.5, hy - 8 + rr(-8, 8), rr(12, 20), 0.2);
    blob(hx - 30 - i * 1.35, hy + 34 + i * 0.3 + rr(-5, 5), rr(8, 14), 0.2);
  } // 頭と 口
  strand(
    [
      [hx + 14, hy - 30],
      [hx + 44, hy - 84],
      [hx + 104, hy - 112]
    ],
    15
  );
  strand(
    [
      [hx + 42, hy - 80],
      [hx + 42, hy - 112],
      [hx + 62, hy - 136]
    ],
    9,
    14
  );
  strand(
    [
      [hx - 4, hy - 30],
      [hx + 14, hy - 78],
      [hx + 58, hy - 104]
    ],
    13
  ); // 角
  strand(
    [
      [hx - 96, hy],
      [hx - 128, hy - 50],
      [hx - 92, hy - 92],
      [hx - 124, hy - 130]
    ],
    9,
    34
  );
  strand(
    [
      [hx - 88, hy + 10],
      [hx - 126, hy + 60],
      [hx - 92, hy + 104],
      [hx - 110, hy + 138]
    ],
    8,
    34
  );
  for (let i = 0; i < 40; i++) blob(hx + 46 + rr(0, 46), hy + rr(-44, 48), rr(10, 24), 0.26); // ひげと たてがみ
  g.globalCompositeOperation = 'destination-out';
  blob(hx - 30, hy - 14, 11, 1);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function initOmen(scene) {
  const g = new THREE.Group();
  g.visible = false;
  scene.add(g);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(430, 215, 24, 6),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity: 0 })
  );
  m.renderOrder = -8;
  m.frustumCulled = false;
  g.add(m);
  eye = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffd040,
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0,
      blending: THREE.AdditiveBlending
    })
  );
  eye.position.set(-164.5, 1.5, 0.5);
  eye.renderOrder = -7;
  g.add(eye);
  cloud = g;
  g.userData.m = m;
  g.userData.b = m.geometry.attributes.position.array.slice();
}
// dragon=こさ（0〜1） face=見える 方角
export function updateOmen(dt, now, camera, inside) {
  const g = cloud,
    m = g.userData.m,
    k = (m.material.opacity += (Math.min(1, omen.dragon) * 0.92 - m.material.opacity) * Math.min(1, dt * 0.9));
  g.visible = k > 0.01 && !inside;
  if (!g.visible) return;
  if (!m.material.map) {
    m.material.map = paint();
    m.material.needsUpdate = true;
  }
  const a = omen.face,
    d = 520,
    e = 0.44;
  g.position.set(
    camera.position.x + Math.sin(a) * d * Math.cos(e),
    camera.position.y + d * Math.sin(e),
    camera.position.z + Math.cos(a) * d * Math.cos(e)
  );
  g.lookAt(camera.position);
  const P = m.geometry.attributes.position,
    b = g.userData.b;
  for (let i = 0; i < P.count; i++)
    P.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(b[i * 3] * 0.022 + now * (0.3 + omen.eye * 1.6)) * (5 + omen.eye * 13);
  P.needsUpdate = true;
  m.material.color.setScalar(1.15 - time.night * 0.75 - weather.rain * 0.4).lerp(mood.tint, 0.25 * mood.k);
  eye.material.opacity += (omen.eye - eye.material.opacity) * Math.min(1, dt * 2);
  eye.position.y = 1.5 + Math.sin(-164.5 * 0.022 + now * (0.3 + omen.eye * 1.6)) * (5 + omen.eye * 13);
}
