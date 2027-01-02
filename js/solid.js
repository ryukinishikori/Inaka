// 見た目どおりの 当たり判定。
//   床：歩道・砂利・石段など、地面より 少し 高い ところを ます目（25cm）に 写しておく → 足が 床に うまらない
//   物：形を 真上から 見た ます目（10cm）に 写して 箱に まとめる → 見える ものには ぶつかる・低い ものには 乗れる
import { GEO, MAT } from './assets.js';
import { heightAt } from './terrain.js';
import { addBox, solidAt, setLift } from './physics.js';

/* ---------- 床 ---------- */
const C = 0.25,
  X0 = -264,
  N = 2112,
  lift = new Uint8Array(N * N), // 地面からの 高さ（cm）
  STEP = 0.36, // これより 低い 段は、歩いて のぼれる
  LOW = 0.24; // 部屋の 中は これまで（ちゃぶ台には 歩いて のぼらない）
export const floorUp = (x, z) => {
  const i = Math.floor((x - X0) / C),
    j = Math.floor((z - X0) / C);
  return i < 0 || j < 0 || i >= N || j >= N ? 0 : lift[j * N + i] / 100;
};
const halls = []; // 部屋の 中の 床 [x, 格子]
setLift((x, z) => {
  if (x < 900) return floorUp(x, z);
  for (const [X, g] of halls)
    if (Math.abs(x - X) < 20) {
      const o = g.at(x, z);
      return o < 0 || g.up[o] < 0.015 ? 0 : g.up[o];
    }
  return 0;
});
// p=位置の ならび　ix=三角形の 番号
export function feedFloor(p, ix) {
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3,
      b = ix[k + 1] * 3,
      c = ix[k + 2] * 3,
      ax = p[a],
      az = p[a + 2],
      bx = p[b],
      bz = p[b + 2],
      cx = p[c],
      cz = p[c + 2],
      den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (den > -1e-5 && den < 1e-5) continue; // たての 面
    const ay = p[a + 1],
      by = p[b + 1],
      cy = p[c + 1],
      ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      vx = cx - ax,
      vy = cy - ay,
      vz = cz - az,
      ny = uz * vx - ux * vz,
      nx = uy * vz - uz * vy,
      nz = ux * vy - uy * vx;
    if (ny < 0.7 * Math.hypot(nx, ny, nz)) continue; // 上むきの 面だけ
    const h = (ay + by + cy) / 3 - heightAt((ax + bx + cx) / 3, (az + bz + cz) / 3);
    if (h < 0 || h > STEP + 0.1) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - X0) / C)),
      i1 = Math.min(N - 1, Math.floor((Math.max(ax, bx, cx) - X0) / C)),
      j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - X0) / C)),
      j1 = Math.min(N - 1, Math.floor((Math.max(az, bz, cz) - X0) / C));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + 0.5) * C,
          z = X0 + (j + 0.5) * C,
          u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den,
          v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
        if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
        const q = Math.round((u * ay + v * by + (1 - u - v) * cy - heightAt(x, z)) * 100);
        if (q > 0 && q <= STEP * 100 && q > lift[j * N + i]) lift[j * N + i] = q;
      }
  }
}
// 同じ 形を ならべた 物（線路の 砂利など）
export function feedShape(geo, m) {
  const p = [],
    ix = [];
  tris(geo, t => t.forEach(v => (ix.push(ix.length), p.push(...v))), m);
  feedFloor(p, ix);
}

/* ---------- 形を ます目に 写す ---------- */
// 三角形の、高さ lo〜hi の ところだけを 切りとる
function clip(T, lo, hi) {
  let P = T;
  for (const [y, s] of [
    [lo, 1],
    [hi, -1]
  ]) {
    const Q = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        da = (a[1] - y) * s,
        db = (b[1] - y) * s;
      if (da >= 0) Q.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        Q.push([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]);
      }
    }
    P = Q;
    if (P.length < 2) return P;
  }
  return P;
}
export class Grid {
  constructor(x0, z0, x1, z1, c) {
    Object.assign(this, {
      x0,
      z0,
      c,
      w: Math.max(1, Math.ceil((x1 - x0) / c)),
      h: Math.max(1, Math.ceil((z1 - z0) / c))
    });
    this.on = new Uint8Array(this.w * this.h);
    this.top = new Float32Array(this.w * this.h).fill(-99);
  }
  at(x, z) {
    const i = Math.floor((x - this.x0) / this.c),
      j = Math.floor((z - this.z0) / this.c);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }
  // 多角形の ふちと 中を ぬる
  fill(P, f) {
    const { c } = this;
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / (c * 0.5)) + 1;
      for (let k = 0; k <= n; k++) {
        const t = k / n,
          o = this.at(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
        if (o >= 0) f(o, a[1] + (b[1] - a[1]) * t);
      }
    }
    if (P.length < 3) return;
    const zs = P.map(p => p[2]),
      j0 = Math.max(0, Math.ceil((Math.min(...zs) - this.z0) / c - 0.5)),
      j1 = Math.min(this.h - 1, Math.floor((Math.max(...zs) - this.z0) / c - 0.5));
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + 0.5) * c,
        X = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i],
          b = P[(i + 1) % P.length];
        if (a[2] <= z !== b[2] <= z) {
          const t = (z - a[2]) / (b[2] - a[2]);
          X.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      if (X.length < 2) continue;
      X.sort((a, b) => a[0] - b[0]);
      const [l, r] = [X[0], X[X.length - 1]],
        i0 = Math.max(0, Math.ceil((l[0] - this.x0) / c - 0.5)),
        i1 = Math.min(this.w - 1, Math.floor((r[0] - this.x0) / c - 0.5));
      for (let i = i0; i <= i1; i++) {
        const t = (this.x0 + (i + 0.5) * c - l[0]) / (r[0] - l[0] || 1);
        f(j * this.w + i, l[1] + (r[1] - l[1]) * t);
      }
    }
  }
  tri(T, lo, hi) {
    const P = clip(T, lo, hi);
    if (P.length > 1)
      this.fill(P, o => {
        this.on[o] = 1;
      });
    this.fill(T, (o, y) => {
      if (y > this.top[o]) this.top[o] = y;
    });
  }
  // from の ますから 歩いて いけない ところを ぜんぶ ふさぐ。from なし＝外がわ から
  close(from) {
    const { w, h, on } = this,
      seen = new Uint8Array(w * h),
      q = [];
    const go = o => {
      if (!seen[o] && !on[o]) {
        seen[o] = 1;
        q.push(o);
      }
    };
    if (from >= 0) go(from);
    else {
      for (let i = 0; i < w; i++) (go(i), go((h - 1) * w + i));
      for (let j = 0; j < h; j++) (go(j * w), go(j * w + w - 1));
    }
    while (q.length) {
      const o = q.pop(),
        i = o % w;
      if (i) go(o - 1);
      if (i < w - 1) go(o + 1);
      if (o >= w) go(o - w);
      if (o < w * (h - 1)) go(o + w);
    }
    for (let o = 0; o < on.length; o++) if (!seen[o]) on[o] = 1;
  }
  // ぬった ところを、できるだけ 少ない 箱に わける。[x, z, 幅, 奥行き, 上の 高さ]
  boxes() {
    const { w, h, on, c } = this,
      left = on.slice(),
      R = [];
    for (let o = 0; o < left.length; o++) {
      if (!left[o]) continue;
      const i = o % w,
        j = (o / w) | 0;
      let a = 1,
        b = 1;
      while (i + a < w && left[o + a]) a++;
      const full = (jj, n) => {
        for (let k = 0; k < n; k++) if (!left[jj * w + i + k]) return false;
        return true;
      };
      while (j + b < h && full(j + b, a)) b++;
      let top = -99;
      for (let y = 0; y < b; y++)
        for (let x = 0; x < a; x++) {
          left[(j + y) * w + i + x] = 0;
          top = Math.max(top, this.top[(j + y) * w + i + x]);
        }
      R.push([this.x0 + (i + a / 2) * c, this.z0 + (j + b / 2) * c, a * c, b * c, top]);
    }
    return R;
  }
}
// 形の 三角形を 1つずつ
export function tris(geo, f, m = null) {
  const P = geo.attributes.position,
    I = geo.index,
    n = I ? I.count : P.count,
    g = k => {
      const i = I ? I.getX(k) : k,
        x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i);
      if (!m) return [x, y, z];
      const e = m.elements;
      return [
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14]
      ];
    };
  for (let k = 0; k < n; k += 3) f([g(k), g(k + 1), g(k + 2)]);
}
export const soft = mat => !MAT[mat] || MAT[mat].transparent || MAT[mat].alphaTest > 0;

/* ---------- 町に 置いた 物 ---------- */
// 布・葉・旗など、ぶつからなくて よい もの
const PASS =
  /^(laundry|sudare|goya|noren|asagao|hose|antenna|bsdish|gutter|meter|track|manhole|kaki|sakura|tree|hedge_s|psign|wire|nobori|n_matsuri|torii|bridge|truss|station|shrine|h\d|kominka)/;
const shapes = new Map();
function shape(name) {
  if (shapes.has(name)) return shapes.get(name);
  let L = [];
  const G = (GEO[name] || []).filter(g => !soft(g.mat));
  if (G.length && !PASS.test(name)) {
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (const g of G) {
      g.geo.computeBoundingBox();
      const { min, max } = g.geo.boundingBox;
      a = Math.min(a, min.x);
      b = Math.min(b, min.z);
      c = Math.max(c, max.x);
      d = Math.max(d, max.z);
    }
    if (c - a < 24 && d - b < 24) {
      const g = new Grid(a - 0.1, b - 0.1, c + 0.1, d + 0.1, 0.1);
      for (const q of G) tris(q.geo, t => g.tri(t, 0.12, 1.3));
      g.close();
      L = join(g.boxes());
    }
  }
  shapes.set(name, L);
  return L;
}
// くっついた こまかい 箱を、1つの 箱に まとめる（すきまが 少ない ときだけ）
function join(L) {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < L.length && !again; i++)
      for (let j = i + 1; j < L.length; j++) {
        const [x, z, w, d, t] = L[i],
          [X, Z, W, D, T] = L[j],
          a = Math.min(x - w / 2, X - W / 2),
          b = Math.min(z - d / 2, Z - D / 2),
          c = Math.max(x + w / 2, X + W / 2),
          e = Math.max(z + d / 2, Z + D / 2),
          all = (c - a) * (e - b);
        if (all - w * d - W * D > Math.max(0.06, all * 0.22)) continue;
        L.splice(j, 1);
        L[i] = [(a + c) / 2, (b + e) / 2, c - a, e - b, Math.max(t, T)];
        again = true;
        break;
      }
  }
  return L;
}
// すでに 手で 置いた 当たりが あれば、それを つかう
function covered(x, z, w, d, ry, y) {
  const c = Math.cos(ry),
    s = Math.sin(ry);
  let n = 0;
  for (const a of [-0.35, 0, 0.35])
    for (const b of [-0.35, 0, 0.35]) if (solidAt(x + a * w * c + b * d * s, y, z - a * w * s + b * d * c)) n++;
  return n > 5;
}
export function solidify(name, x, z, ry, y, s) {
  const g = heightAt(x, z);
  if (y - g > 0.7 || y - g < -1.5) return; // 屋根の 上など
  const k = Array.isArray(s) ? s : [s, s, s],
    c = Math.cos(ry),
    t = Math.sin(ry);
  for (const [a, b, w, d, top] of shape(name)) {
    const W = w * k[0],
      D = d * k[2],
      h = y + top * k[1],
      X = x + a * k[0] * c + b * k[2] * t,
      Z = z - a * k[0] * t + b * k[2] * c,
      q = h - heightAt(X, Z);
    if (q < 0.1 || covered(X, Z, W, D, ry, y + Math.min(0.5, q * 0.6))) continue;
    const o = addBox(X, Z, Math.max(0.12, W - 0.06), Math.max(0.12, D - 0.06), Math.min(q, 12), -99, 99, ry);
    o.thin = Math.min(W, D) < 0.9; // ほそい 物は カメラの じゃまに しない
  }
}

/* ---------- 部屋の 中 ---------- */
// 家具と 段さを、部屋の 形から つくる。door=[x, z] 入って すぐの ところ（ここから 行けない すきまは ふさぐ）
export function solidRoom(root, X, w, d, door) {
  const g = new Grid(X - w / 2, -d / 2, X + w / 2, d / 2, 0.08),
    up = (g.up = new Float32Array(g.w * g.h)),
    all = [];
  root.updateMatrixWorld(true);
  root.traverse(m => {
    if (m.isMesh) tris(m.geometry, t => all.push(t), m.matrixWorld);
  });
  for (const t of all) {
    const [a, b, c] = t,
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2],
      ny = uz * vx - ux * vz,
      l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
    if (ny > 0.7 * l && Math.max(a[1], b[1], c[1]) < LOW)
      g.fill(t, (o, y) => {
        if (y > up[o]) up[o] = y;
      });
  }
  for (const t of all) g.tri(t, LOW + 0.02, 1.35);
  // 壁ぎわの 1ますは、部屋の 壁が うけもつ
  g.close(g.at(door[0], door[1]));
  for (const [x, z, W, D, top] of g.boxes()) addBox(x, z, W, D, top > 1.5 ? 99 : top);
  halls.push([X, g]);
  return g;
}
