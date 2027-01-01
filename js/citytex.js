// 町づくりの ビルの 模様：まど3しゅるいと、光る 看板32まい。夜は まどと 看板が ともる
import * as THREE from './three.js';
import { MAT } from './assets.js';

let R = 5;
const rnd = (a = 1, b) => {
  R = (R * 16807) % 2147483647;
  const r = R / 2147483647;
  return b === undefined ? r * a : a + r * (b - a);
};
const cvs = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  },
  N = 8,
  K = 64;
const tex = (c, flip = false) => {
  const t = new THREE.CanvasTexture(c);
  t.flipY = flip;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
const LIT = ['#ffd890', '#ffe6b4', '#fff2d8', '#dce8ff', '#ffc878'];
// draw(昼の絵, 夜の絵, x, y, 明かりの色か null)
function windows(draw, full, night = '#000') {
  const a = cvs(N * K, N * K),
    b = cvs(N * K, N * K),
    g = a.getContext('2d'),
    e = b.getContext('2d');
  e.fillStyle = night;
  e.fillRect(0, 0, N * K, N * K);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      g.save();
      e.save();
      g.translate(i * K, j * K);
      e.translate(i * K, j * K);
      draw(g, e, i, j, rnd() < full ? LIT[Math.floor(rnd(LIT.length))] : null);
      g.restore();
      e.restore();
    }
  return [tex(a), tex(b)];
}
const pane = (g, x, y, w, h, top = '#7f9fb4', low = '#26333e') => {
  const q = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  q.addColorStop(0, top);
  q.addColorStop(0.45, '#4a6478');
  q.addColorStop(1, low);
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
};
function glow(e, x, y, w, h, c) {
  if (!c) return;
  e.fillStyle = c;
  e.globalAlpha = rnd(0.55, 1);
  e.fillRect(x, y, w, h);
  if (rnd() < 0.45) {
    e.globalAlpha = 0.5;
    e.fillStyle = '#3a2a14';
    e.fillRect(x, y, w * rnd(0.2, 0.5), h);
  }
  e.globalAlpha = 1;
}
const A = (g, e, i, j, c) => {
    // タイルの 壁に、まど
    g.fillStyle = '#e9e6e0';
    g.fillRect(0, 0, K, K);
    g.fillStyle = '#00000012';
    for (let y = 0; y < K; y += 4) g.fillRect(0, y, K, 1);
    for (let x = 0; x < K; x += 8) g.fillRect(x, 0, 1, K);
    g.fillStyle = `rgba(90,80,70,${rnd(0.02, 0.07)})`;
    g.fillRect(0, 0, K, K);
    g.fillStyle = '#00000030';
    g.fillRect(11, 13, 42, 36);
    g.fillStyle = '#f4f4f2';
    g.fillRect(12, 14, 40, 34);
    pane(g, 14, 16, 17, 30);
    pane(g, 33, 16, 17, 30);
    if (rnd() < 0.5) {
      g.fillStyle = ['#e8dcc4', '#c8d4dc', '#d8c8b8'][Math.floor(rnd(3))];
      g.globalAlpha = 0.7;
      g.fillRect(14, 16, 36, rnd(6, 24));
      g.globalAlpha = 1;
    }
    g.fillStyle = '#d6d3cc';
    g.fillRect(9, 49, 46, 4);
    g.fillStyle = '#00000022';
    g.fillRect(9, 53, 46, 3);
    glow(e, 14, 16, 17, 30, c);
    glow(e, 33, 16, 17, 30, c);
  },
  B = (g, e, i, j, c) => {
    // マンションの ベランダの おく
    g.fillStyle = '#d2cdc4';
    g.fillRect(0, 0, K, K);
    g.fillStyle = '#eeeeea';
    g.fillRect(7, 11, 36, 53);
    pane(g, 9, 13, 15, 51);
    pane(g, 26, 13, 15, 51);
    g.fillStyle = ['#d8e0e6', '#e8d8c0', '#c8d8c8', '#e0c8c8'][Math.floor(rnd(4))];
    g.globalAlpha = 0.75;
    g.fillRect(9, 13, rnd(6, 15), 51);
    g.globalAlpha = 1;
    g.fillStyle = '#f2f2ee';
    g.fillRect(48, 42, 13, 18);
    g.fillStyle = '#9a9a96';
    g.beginPath();
    g.arc(54.5, 51, 5, 0, 7);
    g.fill();
    if (rnd() < 0.5)
      for (let k = 0; k < 4; k++) {
        g.fillStyle = ['#ffffff', '#f2a0a0', '#90b8e0', '#f2dc90'][Math.floor(rnd(4))];
        g.fillRect(10 + k * 9, 17, 7, rnd(9, 15));
      }
    glow(e, 9, 13, 15, 51, c);
    glow(e, 26, 13, 15, 51, c);
  },
  G = (g, e, i, j, c) => {
    // ガラス張り
    const q = g.createLinearGradient(0, 0, K, K);
    q.addColorStop(0, '#9cc4dc');
    q.addColorStop(0.5, '#5d8aa6');
    q.addColorStop(1, '#3c637e');
    g.fillStyle = q;
    g.fillRect(0, 0, K, K);
    g.fillStyle = `rgba(20,40,60,${rnd(0.02, 0.28)})`;
    g.fillRect(0, 0, K, K);
    g.fillStyle = '#2c4656';
    g.fillRect(0, 50, K, 14);
    g.fillStyle = '#c4d0d6';
    g.fillRect(0, 0, 2, K);
    g.fillRect(31, 0, 2, K);
    g.fillRect(0, 49, K, 2);
    g.fillRect(0, K - 2, K, 2);
    glow(e, 3, 2, 27, 46, c);
    glow(e, 34, 2, 28, 46, rnd() < 0.85 ? c : null);
  };
/* 看板：[ことば, 地の色, 字の色, 実物の 横, たて, 縦書き?, 小さい字] */
const BOARD = [
  ['ヒナタ書店', '#1d5a8c', '#fff', 8.8, 0.92],
  ['くすり　ひなた薬局', '#1f9a58', '#fff', 8.8, 0.92],
  ['居酒屋　どんとこい', '#8c1d14', '#ffe08a', 8.8, 0.92],
  ['日向商事　本社', '#f0efe8', '#26384c', 8.8, 0.92],
  ['カラオケ　ミンミン', '#d6206e', '#fff', 6.3, 1.9],
  ['ラーメン　大巨人', '#e8b81c', '#a01810', 6.3, 1.9],
  ['えいかいわ　UFO', '#2aa06c', '#fff', 6.3, 1.9],
  ['うらない　おりひめ', '#5a2a9c', '#ffd8ff', 6.3, 1.9],
  ['ボウリング　スイカ', '#1c7a3c', '#ffb0a8', 6.3, 1.9],
  ['飲んで 勝て！　ラムネＸ', '#0e88c8', '#fff', 9.2, 3.6, 0, '巨人に きく'],
  ['日 向 銀 行', '#4a3a22', '#ffe2a0', 7.4, 1],
  ['交番　KOBAN', '#f4f4f0', '#1c3c8c', 2.6, 0.62],
  ['日向ビジネス', '#2b3a4a', '#d8ecff', 8.8, 0.92],
  ['化粧品　くつ　かばん', '#2c2420', '#ffe8c0', 12.9, 0.92],
  ['食品　おべんとう', '#2c2420', '#ffe8c0', 12.9, 0.92],
  ['ヒナタ百貨店', '#b0122a', '#fff6e0', 15, 4.2],
  ['喫茶 せみ', '#6a3c1c', '#ffe8c0', 1.05, 5.2, 1],
  ['ヒナタ 歯科', '#eef6fa', '#1a7ab0', 1.05, 6.2, 1],
  ['カラオケ', '#e0187a', '#fff', 1.2, 6.6, 1],
  ['ゲーム', '#f0c020', '#201040', 1.2, 5.2, 1],
  ['日向ビル', '#e8ecef', '#28405a', 1.05, 5.4, 1],
  ['夏の 大バーゲン', '#e4202c', '#fff', 2.1, 13, 1],
  ['襲来 応援 セール', '#1c50b0', '#fff', 2.1, 13, 1],
  ['屋上 ビアガーデン', '#f0e2b8', '#7a1c10', 2.1, 13, 1],
  ['ゲームセンター　ピコピコ', '#1a0c48', '#4af2ff', 12.9, 0.92],
  ['ピコピコ', '#2a0a5a', '#ff4ac0', 12.6, 4.2, 0, 'GAME'],
  ['ファミリーレストラン　こかげ', '#f4e8d0', '#b03010', 12.9, 0.92],
  ['こかげ', '#d83a14', '#fff6d8', 5.6, 3.6, 0, '24時間'],
  ['ヒナタ銀座', '#c8281c', '#fff2c8', 8.4, 1.25],
  ['祭', '#e84030', '#fff', 0.62, 1.3],
  ['大観覧車　600円', '#1f6ab4', '#fff', 6, 0.9],
  ['日向タワーズ', '#22262c', '#e8d8a8', 12, 0.92]
];
function neon() {
  const W = 512,
    H = 128,
    c = cvs(W * 4, H * 8),
    g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  BOARD.forEach(([t, bg, fg, w, h, vert, sub], i) => {
    const s = 100,
      X = w * s,
      Y = h * s;
    g.save();
    g.beginPath();
    g.rect((i % 4) * W, ((i / 4) | 0) * H, W, H);
    g.clip();
    g.translate((i % 4) * W, ((i / 4) | 0) * H);
    g.scale(W / X, H / Y);
    g.fillStyle = bg;
    g.fillRect(0, 0, X, Y);
    const q = g.createLinearGradient(0, 0, 0, Y);
    q.addColorStop(0, '#ffffff38');
    q.addColorStop(0.5, '#ffffff00');
    q.addColorStop(1, '#00000038');
    g.fillStyle = q;
    g.fillRect(0, 0, X, Y);
    g.strokeStyle = fg;
    g.globalAlpha = 0.55;
    const b = Math.min(X, Y) * 0.05;
    g.lineWidth = b;
    g.strokeRect(b, b, X - b * 2, Y - b * 2);
    g.globalAlpha = 1;
    g.fillStyle = fg;
    if (vert) {
      const a = [...t],
        k = Math.min(X * 0.78, (Y * 0.92) / a.length);
      g.font = `900 ${k}px sans-serif`;
      a.forEach((ch, j) => {
        g.save();
        g.translate(X / 2, Y / 2 + (j - (a.length - 1) / 2) * Math.min(k * 1.12, (Y * 0.94) / a.length));
        if (ch === 'ー') g.rotate(Math.PI / 2);
        g.fillText(ch, 0, 0);
        g.restore();
      });
    } else {
      let k = Y * (sub ? 0.46 : 0.72);
      g.font = `900 ${k}px sans-serif`;
      const m = g.measureText(t).width;
      if (m > X * 0.88) {
        k *= (X * 0.88) / m;
        g.font = `900 ${k}px sans-serif`;
      }
      g.fillText(t, X / 2, Y * (sub ? 0.42 : 0.54));
      if (sub) {
        g.font = `800 ${Y * 0.2}px sans-serif`;
        g.fillText(sub, X / 2, Y * 0.8);
      }
    }
    g.restore();
  });
  return tex(c, true);
}
export function buildCityTex() {
  const P = (map, em, o) =>
      new THREE.MeshPhongMaterial({
        vertexColors: true,
        map,
        emissive: 0xffffff,
        emissiveMap: em,
        emissiveIntensity: 0,
        specular: 0x556068,
        shininess: 50,
        ...o
      }),
    env = MAT.glass2.envMap,
    mix = { envMap: env, combine: THREE.MixOperation };
  MAT.cityA = P(...windows(A, 0.42), { specular: 0x222426, shininess: 18 });
  MAT.cityB = P(...windows(B, 0.5), { specular: 0x181a1c, shininess: 12 });
  MAT.cityG = P(...windows(G, 0.5), { ...mix, reflectivity: 0.3, specular: 0xa8b8c0, shininess: 110 });
  const n = neon();
  MAT.neon = new THREE.MeshLambertMaterial({
    vertexColors: true,
    map: n,
    emissive: 0xffffff,
    emissiveMap: n,
    emissiveIntensity: 0.2
  });
}
export function cityNight(k, amb) {
  if (!MAT.cityA) return;
  MAT.cityA.emissiveIntensity = MAT.cityB.emissiveIntensity = k * 0.95;
  MAT.cityG.emissiveIntensity = k * 0.8;
  MAT.cityG.reflectivity = 0.3 * amb;
  MAT.neon.emissiveIntensity = 0.16 + k * 1.05;
}
