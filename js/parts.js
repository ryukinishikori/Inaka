// 小さな 道具・看板・顔の 部品（住みついた 相手や、ふしぎな 場所で つかう）
import * as THREE from './three.js';
import { player } from './player.js';

// ぼくの ひとりごと（ふきだし）
export const me = {
  get pos() {
    return player.pos;
  },
  tall: 1.6,
  pitch: 1.35
};
export const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }),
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
export function board(L, w, h, bg = '#fffdf2', fg = '#2a2420', edge = '#b3271e', px = 256) {
  const c = document.createElement('canvas'),
    k = px / Math.max(w, h);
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
export function kao(p, x, y, z, s, { w = 1, c = 0x1a1410 } = {}) {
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
