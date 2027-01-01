// セミの声を 計算で作る。発音膜が パチパチ鳴る → おなかの空洞で ひびく、をまねる（音のファイルは使わない）
const TAU = Math.PI * 2,
  mix = (a, b, k) => a + (b - a) * k,
  cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  sm = k => {
    k = cl(k);
    return k * k * (3 - 2 * k);
  };
function rnd(seed) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
// at(t) → { a:大きさ, r:1秒に鳴る回数, f:[共鳴の高さ×4], g:[強さ×4], n:ざらつき }
function tymbal(sr, sec, at, seed = 1) {
  const N = (sr * sec) | 0,
    o = new Float32Array(N),
    R = rnd(seed),
    y1 = [0, 0, 0, 0],
    y2 = [0, 0, 0, 0],
    c1 = [0, 0, 0, 0],
    c2 = [0, 0, 0, 0],
    gg = [0, 0, 0, 0],
    bw = [150, 190, 260, 420],
    q = new Float32Array(1024);
  let ph = 0,
    side = 1,
    p = at(0),
    jit = 1,
    wob = 0,
    hp = 0,
    hx = 0,
    h1 = 0,
    h2 = 0;
  for (let i = 0; i < N; i++) {
    if ((i & 63) === 0) {
      p = at(i / sr);
      wob += (R() - 0.5) * 0.0022;
      wob *= 0.97;
      for (let k = 0; k < 4; k++) {
        const f = Math.min(sr * 0.45, p.f[k] * (1 + wob)),
          r = Math.exp((-Math.PI * bw[k]) / sr);
        c1[k] = 2 * r * Math.cos((TAU * f) / sr);
        c2[k] = -r * r;
        gg[k] = p.g[k] * (1 - r) * 1.6;
      }
    }
    ph += (p.r * jit * (1 + wob * 2)) / sr;
    if (ph >= 1) {
      ph -= 1;
      side = -side;
      jit = 1 + (R() - 0.5) * 0.014;
      const a = (side > 0 ? 1 : 0.78) * (0.88 + R() * 0.24),
        step = sr / p.r / 5.2;
      for (let k = 0; k < 4; k++) {
        const j = (i + k * step * (1 + R() * 0.08)) & 1023;
        q[j] += a * [1, -0.72, 0.5, -0.3][k];
      }
    } // あばら骨の数だけ 続けて パチパチ
    const x = (q[i & 1023] + (R() - 0.5) * p.n) * p.a;
    q[i & 1023] = 0;
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const y = x * gg[k] + c1[k] * y1[k] + c2[k] * y2[k];
      y2[k] = y1[k];
      y1[k] = y;
      s += y;
    }
    hp = 0.86 * (hp + s - hx);
    hx = s;
    h2 = 0.86 * (h2 + hp - h1);
    h1 = hp;
    o[i] = h2;
  }
  let m = 0;
  for (const v of o) m = Math.max(m, Math.abs(v));
  const E = (sr * 0.02) | 0;
  for (let i = 0; i < N; i++) {
    const v = (o[i] / (m || 1)) * 1.5;
    o[i] = Math.tanh(v) * 0.95 * Math.min(1, (N - i) / E);
  }
  return o;
}
const MI = { f: [1180, 3420, 4480, 6100], g: [0.3, 0.8, 1, 0.4] },
  NN = { f: [900, 2750, 3900, 5200], g: [0.6, 0.95, 0.34, 0.05] },
  blend = (A, B, k, u = 1) => ({
    f: A.f.map((v, i) => mix(v, B.f[i], k) * u),
    g: A.g.map((v, i) => mix(v, B.g[i], k))
  });
// ミーーン ミンミンミンミン… ミーー。v=個体のちがい
export function minmin(sr, v = 0) {
  const R = rnd(7 + v * 13),
    n = 9 + ((R() * 5) | 0),
    T0 = 1.75,
    per = 0.39 + R() * 0.05,
    T = [];
  let t = T0;
  for (let i = 0; i < n; i++) {
    const d = per * (1.12 - (0.2 * i) / n) * (0.97 + R() * 0.06);
    T.push([t, d]);
    t += d;
  }
  const T2 = t,
    sec = T2 + 2.7,
    hi = 0.96 + R() * 0.09,
    rate = 228 * hi;
  return tymbal(
    sr,
    sec,
    t => {
      let a,
        k,
        u = hi,
        r = rate;
      if (t < T0) {
        const q = t / T0;
        a = sm(t / 0.55) * 0.62;
        k = 1 - sm(t / 0.35) + sm((q - 0.72) / 0.16);
        u *= 0.965 + 0.035 * sm(q * 2);
        if (q > 0.8) a *= 1 - 0.72 * sm((q - 0.8) / 0.2);
      } else if (t < T2) {
        const i = T.findIndex(([s, d]) => t < s + d),
          [s, d] = T[i],
          q = (t - s) / d,
          big = 0.55 + 0.45 * sm((i / n) * 1.3);
        k = 1 - sm(q / 0.14) + sm((q - 0.5) / 0.2);
        a = big * (0.2 + 0.8 * sm(q / 0.1)) * (1 - 0.7 * sm((q - 0.5) / 0.3));
        u *= 1 + 0.03 * Math.sin(Math.PI * cl(q * 1.5)) - 0.035 * sm((q - 0.5) / 0.4);
        r *= 1 + 0.03 * Math.sin(Math.PI * cl(q * 1.4));
      } else {
        const q = (t - T2) / (sec - T2);
        k = (1 - sm(q / 0.05)) * 0.8 + 0.55 * sm((q - 0.2) / 0.8);
        a = (0.25 + 0.75 * sm(q / 0.05)) * (1 - q) ** 1.5;
        u *= 1 - 0.13 * q ** 1.3;
        r *= 1 - 0.22 * q;
      }
      return { a, r, n: 0.05, ...blend(MI, NN, cl(k), u) };
    },
    3 + v
  );
}
// ジリジリジリ…（アブラゼミ）。つなぎ目なしで くりかえす
export function abura(sr, sec = 4) {
  const X = 0.25,
    o = tymbal(
      sr,
      sec + X,
      t => {
        const w = 0.72 + 0.28 * Math.sin(t * TAU * 29 + Math.sin(t * 11) * 2);
        return {
          a: w * (0.9 + 0.1 * Math.sin(t * 5)),
          r: 372 + 22 * Math.sin(t * TAU * 1.5),
          n: 0.5,
          f: [2600, 4300, 6400, 8800],
          g: [0.14, 0.7, 1, 0.7]
        };
      },
      11
    ),
    N = (sr * sec) | 0,
    L = (X * sr) | 0,
    r = o.slice(0, N);
  for (let i = 0; i < L; i++) {
    const k = i / L;
    r[i] = o[i] * Math.sqrt(k) + o[N + i] * Math.sqrt(1 - k);
  }
  return r;
}
// カナカナカナ…（ヒグラシ）。笛のように すんだ音
export function kana(sr, v = 0) {
  const R = rnd(31 + v * 17),
    n = 24 + ((R() * 10) | 0),
    f0 = 4150 * (0.95 + R() * 0.1),
    T = [];
  let t = 0.05;
  for (let i = 0; i < n; i++) {
    const q = i / n,
      d = mix(0.155, 0.098, sm(q * 1.6)) * (1 + 0.25 * sm((q - 0.75) * 4));
    T.push([t, d, Math.min(1, 0.25 + q * 3.2) * (1 - 0.8 * sm((q - 0.55) / 0.45))]);
    t += d;
  }
  const N = ((t + 0.15) * sr) | 0,
    o = new Float32Array(N);
  let ph = 0,
    j = 0;
  for (let i = 0; i < N; i++) {
    const s = i / sr;
    while (j < n - 1 && s > T[j + 1][0]) j++;
    const [a, d, g] = T[j],
      q = (s - a) / d;
    if (q < 0) continue;
    const f = f0 * (1.035 - 0.085 * sm(q * 1.4) - (0.05 * j) / n + 0.006 * Math.sin(s * 61)),
      e = sm(q / 0.1) * Math.exp(-q * 2.6) * (1 - sm((q - 0.85) / 0.15));
    ph += (TAU * f) / sr;
    o[i] =
      (Math.sin(ph) + 0.22 * Math.sin(ph * 2 + 0.4) + 0.1 * Math.sin(ph * 1.5)) *
      e *
      g *
      0.8 *
      (1 + 0.18 * Math.sin(s * TAU * 410));
  }
  return o;
}
// ツクツクボーシ…（夏の おわりの 午後）
export function tsuku(sr, v = 0) {
  const R = rnd(71 + v * 7),
    S = [],
    put = (a, d, k) => {
      S.push([a, d, k]);
    };
  let t = 1.3;
  const n = 7 + ((R() * 4) | 0);
  for (let i = 0; i < n; i++) {
    const p = 0.135 - (0.02 * i) / n;
    put(t, p, 'tu');
    put(t + p, p * 0.8, 'ku');
    put(t + p * 2, p, 'tu');
    put(t + p * 3, p * 0.8, 'ku');
    put(t + p * 4, 0.3, 'oo');
    put(t + p * 4 + 0.3, 0.17, 'si');
    t += p * 4 + 0.52;
  }
  for (let i = 0; i < 3; i++) {
    put(t, 0.5, 'yo');
    t += 0.58;
  }
  const end = t,
    sec = t + 1.2;
  return tymbal(
    sr,
    sec,
    t => {
      if (t < 1.3 || t > end) {
        const q = t < 1.3 ? sm(t / 0.6) * (1 - sm((t - 1.1) / 0.2)) : 1 - sm((t - end) / 1.1);
        return { a: 0.34 * q, r: 330, n: 0.4, f: [2400, 4100, 5600, 7600], g: [0.1, 0.8, 0.8, 0.3] };
      }
      let c = null;
      for (const s of S)
        if (t >= s[0] && t < s[0] + s[1]) {
          c = s;
          break;
        }
      if (!c) return { a: 0, r: 260, n: 0, f: MI.f, g: MI.g };
      const q = (t - c[0]) / c[1],
        k = c[2],
        e = sm(q / 0.12) * (1 - sm((q - 0.7) / 0.3));
      let u = 1,
        b = 0;
      if (k === 'tu') u = 1.1 - 0.12 * q;
      else if (k === 'ku') {
        u = 0.86;
        b = 0.7;
      } else if (k === 'oo') {
        u = 0.78 + 0.1 * q;
        b = 0.8 - 0.4 * q;
      } else if (k === 'si') u = 1.15;
      else {
        u = 0.8 + 0.36 * sm(q * 1.5);
        b = 0.5 * (1 - q);
      }
      return { a: e * (k === 'ku' ? 0.6 : 0.95), r: 290 * u, n: k === 'si' ? 0.5 : 0.08, ...blend(MI, NN, b, u) };
    },
    9 + v
  );
}
