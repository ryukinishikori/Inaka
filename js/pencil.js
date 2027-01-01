// 写真を、色鉛筆で かいたような 絵に する。すこしずつ 進めて、画面を 止めない
const W = 480,
  H = 270,
  w = 240,
  h = 135,
  N = w * h;
let R = 7;
const rnd = () => (R = (R * 16807) % 2147483647) / 2147483647,
  rr = (a, b) => a + rnd() * (b - a);
const cvs = (a, b) => {
    const c = document.createElement('canvas');
    c.width = a;
    c.height = b;
    return c;
  },
  small = cvs(w, h);
function* work(src, out, face) {
  R = 7 + ((src.width * 31 + Date.now()) % 9999);
  const sg = small.getContext('2d', { willReadFrequently: true });
  sg.drawImage(src, 0, 0, w, h);
  const S = sg.getImageData(0, 0, w, h).data,
    C = new Float32Array(N * 3),
    L = new Float32Array(N);
  yield;
  // 1. 明るさを ひろげて、細かいところを はぶく（面の色を そろえる）
  let lo = 255,
    hi = 0;
  const hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) hist[(S[i * 4] * 0.3 + S[i * 4 + 1] * 0.59 + S[i * 4 + 2] * 0.11) | 0]++;
  for (let i = 0, a = 0; i < 256; i++) {
    a += hist[i];
    if (a < N * 0.02) lo = i;
    if (a < N * 0.97) hi = i;
  }
  lo = Math.min(lo, 90);
  hi = Math.max(hi, lo + 70);
  const r = 2,
    I = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) I[i * 3 + k] = S[i * 4 + k];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let bv = 1e9,
        b0 = 0,
        b1 = 0,
        b2 = 0;
      for (let q = 0; q < 4; q++) {
        const x0 = q & 1 ? x : x - r,
          y0 = q & 2 ? y : y - r;
        let a = 0,
          b = 0,
          c = 0,
          l = 0,
          l2 = 0,
          n = 0;
        for (let j = Math.max(0, y0); j <= Math.min(h - 1, y0 + r); j++)
          for (let i = Math.max(0, x0); i <= Math.min(w - 1, x0 + r); i++) {
            const o = (j * w + i) * 3,
              u = I[o],
              v = I[o + 1],
              t = I[o + 2],
              m = u * 0.3 + v * 0.59 + t * 0.11;
            a += u;
            b += v;
            c += t;
            l += m;
            l2 += m * m;
            n++;
          }
        const va = l2 / n - (l / n) ** 2;
        if (va < bv) {
          bv = va;
          b0 = a / n;
          b1 = b / n;
          b2 = c / n;
        }
      }
      const o = y * w + x;
      C[o * 3] = b0;
      C[o * 3 + 1] = b1;
      C[o * 3 + 2] = b2;
    }
    if (y % 22 === 21) yield;
  }
  for (let i = 0; i < N; i++) {
    const o = i * 3,
      m = C[o] * 0.3 + C[o + 1] * 0.59 + C[o + 2] * 0.11,
      t = Math.pow(Math.min(1, Math.max(0, (m - lo) / (hi - lo))), 0.78),
      M = 46 + t * 204,
      k = M / (m + 4),
      s = 1.42;
    for (let j = 0; j < 3; j++) C[o + j] = Math.min(252, Math.max(18, M + (C[o + j] * k - M) * s));
    L[i] = M;
  }
  yield;
  // 2. 紙に うすく 下ぬり
  const g = out.getContext('2d', { willReadFrequently: true });
  g.globalAlpha = 1;
  g.fillStyle = '#fdf9ee';
  g.fillRect(0, 0, W, H);
  const D = sg.createImageData(w, h);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < 3; j++) D.data[i * 4 + j] = C[i * 3 + j];
    D.data[i * 4 + 3] = 255;
  }
  sg.putImageData(D, 0, 0);
  g.globalAlpha = 0.42;
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, W, H);
  g.lineCap = 'round';
  // 3. しゃっしゃっと ぬる。色の ちがう ところでは 手を 止める。面ごとに 向きを すこし 変える
  const at = (x, y) => (Math.min(h - 1, Math.max(0, y >> 1)) * w + Math.min(w - 1, Math.max(0, x >> 1))) * 3;
  for (let pass = 0; pass < 3; pass++) {
    const st = [5.2, 5.6, 8][pass];
    for (let y = 0; y < H; y += st) {
      for (let x = 0; x < W; x += st) {
        const px = x + rr(-3, 3),
          py = y + rr(-3, 3),
          o = at(px, py),
          a = C[o],
          b = C[o + 1],
          c = C[o + 2],
          m = L[o / 3];
        if (m > 240 && rnd() < 0.72) continue;
        if (pass === 2 && m > 165) continue;
        const key = (a > b + 14 ? 1 : 0) + (b > c + 14 ? 2 : 0) + (c > a + 14 ? 4 : 0) + ((m / 62) | 0) * 8,
          an = -0.95 + Math.sin(key * 12.9) * 0.42 + (pass === 2 ? 0.9 : 0) + rr(-0.09, 0.09),
          ux = Math.cos(an),
          uy = Math.sin(an),
          len = rr(7, 17);
        let l = 0;
        for (; l < len; l += 2) {
          const q = at(px + ux * l, py + uy * l);
          if (Math.abs(C[q] - a) + Math.abs(C[q + 1] - b) + Math.abs(C[q + 2] - c) > 66) break;
        }
        if (l < 2) l = 1.5;
        const j = rr(-15, 15),
          d = pass === 2 ? 0.78 : 1;
        g.strokeStyle = `rgb(${(a * d + j + rr(-7, 7)) | 0},${(b * d + j + rr(-7, 7)) | 0},${(c * d + j + rr(-7, 7)) | 0})`;
        g.globalAlpha = rr(0.42, 0.74);
        g.lineWidth = rr(0.9, 2);
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(
          px + (ux * l) / 2 + rr(-0.8, 0.8),
          py + (uy * l) / 2 + rr(-0.8, 0.8),
          px + ux * l,
          py + uy * l
        );
        g.stroke();
      }
      if (((y / st) | 0) % 5 === 4) yield;
    }
  }
  // 4. こい色の 線で ふちどり。ときどき はみだす
  const G = new Float32Array(N),
    A = new Float32Array(N);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let gx = 0,
        gy = 0,
        t = 0;
      for (let j = 0; j < 3; j++) {
        const v = (a, b) => C[((y + b) * w + x + a) * 3 + j],
          X = v(1, -1) + 2 * v(1, 0) + v(1, 1) - v(-1, -1) - 2 * v(-1, 0) - v(-1, 1),
          Y = v(-1, 1) + 2 * v(0, 1) + v(1, 1) - v(-1, -1) - 2 * v(0, -1) - v(1, -1),
          q = Math.hypot(X, Y);
        if (q > t) {
          t = q;
          gx = X;
          gy = Y;
        }
      }
      G[i] = t;
      A[i] = Math.atan2(gy, gx);
    }
  yield;
  const E = [];
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (G[i] < 150) continue;
      const dx = Math.round(Math.cos(A[i])),
        dy = Math.round(Math.sin(A[i]));
      if (G[i] < G[i + dx + dy * w] || G[i] < G[i - dx - dy * w]) continue;
      E.push(i);
    }
  yield;
  for (let n = 0; n < E.length; n++) {
    const i = E[n],
      s = Math.min(1, (G[i] - 130) / 420);
    if (rnd() > 0.34 + s * 0.5) continue;
    const x = (i % w) * 2,
      y = ((i / w) | 0) * 2,
      t = A[i] + Math.PI / 2 + rr(-0.16, 0.16),
      l = rr(3, 7),
      o = i * 3,
      k = 0.36;
    g.strokeStyle = `rgb(${(C[o] * k + 20) | 0},${(C[o + 1] * k + 14) | 0},${(C[o + 2] * k + 22) | 0})`;
    g.globalAlpha = 0.28 + s * 0.5;
    g.lineWidth = 0.8 + s * 0.8;
    const ux = Math.cos(t) * l,
      uy = Math.sin(t) * l,
      a = rr(-0.7, 0.7);
    g.beginPath();
    g.moveTo(x - ux + a, y - uy + a);
    g.quadraticCurveTo(x + rr(-0.9, 0.9), y + rr(-0.9, 0.9), x + ux + a, y + uy + a);
    g.stroke();
    if (n % 900 === 899) yield;
  }
  if (face && face.r > 5) {
    // ぼくの 顔。にこにこ
    const { x, y, r, turn } = face,
      sx = -Math.sin(turn) * r * 0.38,
      dot = (a, b, q, c, al = 0.9) => {
        g.fillStyle = c;
        g.globalAlpha = al;
        g.beginPath();
        g.ellipse(x + sx + a * r, y + b * r, q * r, q * r * 1.25, 0, 0, 7);
        g.fill();
      },
      c = Math.cos(turn);
    g.fillStyle = '#f6c9a0';
    g.globalAlpha = 0.9;
    g.beginPath();
    g.ellipse(x + sx * 0.5, y + r * 0.12, r * 0.92, r * 0.98, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#7a4a30';
    g.lineWidth = 1.1;
    g.globalAlpha = 0.75;
    g.beginPath();
    g.ellipse(x + sx * 0.5, y + r * 0.12, r * 0.94 + rr(-0.3, 0.3), r, rr(-0.1, 0.1), 0.15, 3.0);
    g.stroke();
    dot(-0.36 * c, 0.02, 0.1, '#1c1412');
    dot(0.36 * c, 0.02, 0.1, '#1c1412');
    dot(-0.58 * c, 0.4, 0.17, '#ff7a60', 0.42);
    dot(0.58 * c, 0.4, 0.17, '#ff7a60', 0.42);
    g.strokeStyle = '#b0301c';
    g.lineWidth = Math.max(1, r * 0.11);
    g.globalAlpha = 0.9;
    g.beginPath();
    g.arc(x + sx, y + r * 0.28, r * 0.32, 0.35, 2.8);
    g.stroke();
    g.strokeStyle = '#3a2418';
    g.lineWidth = Math.max(0.8, r * 0.08);
    for (const q of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + sx + q * 0.5 * c * r, y - r * 0.2);
      g.lineTo(x + sx + q * 0.22 * c * r, y - r * 0.24);
      g.stroke();
    }
  }
  // 5. 画用紙の ざらざらが 白く のこる。ふちは ぬりのこし
  const F = g.getImageData(0, 0, W, H),
    P = F.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        n = gr[((y & 127) << 7) | (x & 127)],
        e = Math.min(x, y, W - 1 - x, H - 1 - y),
        ed = e < 9 ? Math.max(0, 1 - (e - 2 + Math.sin(x * 0.21 + y * 0.17) * 2.4) / 5) : 0,
        k = Math.min(1, n * 0.36 + ed);
      P[o] += (253 - P[o]) * k;
      P[o + 1] += (249 - P[o + 1]) * k;
      P[o + 2] += (238 - P[o + 2]) * k;
    }
    if (y % 60 === 59) yield;
  }
  g.globalAlpha = 1;
  g.putImageData(F, 0, 0);
}
const gr = (() => {
  const a = new Float32Array(16384),
    b = new Float32Array(16384);
  for (let i = 0; i < 16384; i++) a[i] = Math.random();
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const v = (i, j) => a[(((y + j) & 127) << 7) | ((x + i) & 127)];
      b[(y << 7) | x] = Math.max(0, (v(0, 0) * 2 + v(1, 0) + v(0, 1) + v(1, 1)) / 5 - 0.36) * 1.9;
    }
  return b;
})();
const Q = [];
let cur = null;
export const drawing = () => Q.length + (cur ? 1 : 0);
export const sketch = (src, done, face) => {
  Q.push({ src, done, face });
};
export function pumpSketch(ms = 5) {
  const t = performance.now();
  while (performance.now() - t < ms) {
    if (!cur) {
      const j = Q.shift();
      if (!j) return;
      const out = cvs(W, H);
      cur = { j, out, it: work(j.src, out, j.face) };
    }
    if (cur.it.next().done) {
      const { j, out } = cur;
      cur = null;
      j.done(out.toDataURL('image/jpeg', 0.74));
    }
  }
}
