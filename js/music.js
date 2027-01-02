import { onOpt } from './options.js';
// BGM。楽器も 曲も その場で作る（オリジナル）。ふだんは 一曲 ながれたら 休んで、セミと 川の音を 聞かせる
const rr = (a, b) => a + Math.random() * (b - a),
  SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const no = s => {
    const m = /^([a-g])([#b]?)(\d)$/.exec(s);
    return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
  },
  hz = m => 440 * 2 ** ((m - 69) / 12);
// 'f#5/3 r/1' → [[はじまり(8分), 音, 長さ]…]
const seq = (s, t = 0) => {
  const o = [];
  for (const q of s.trim().split(/\s+/)) {
    const [n, l] = q.split('/');
    if (n !== 'r') o.push([t, no(n), +l]);
    t += +l;
  }
  return o;
};
let C,
  bus,
  buf = {},
  want = '',
  cur = null,
  tracks = {},
  on = true,
  rest = 0,
  opt = {};
// 音楽の 大きさが 0の ときは、鳴らさないで 休む
onOpt((k, v) => {
  if (k !== 'bgm' || on === v > 0) return;
  on = v > 0;
  if (on) rest = 0;
  else if (C) stop(0.3);
});

/* ---------- 楽器 ---------- */
function ks(f, sec, damp, bright) {
  const sr = 32000,
    N = (sr * sec) | 0,
    b = C.createBuffer(1, N, sr),
    d = b.getChannelData(0),
    P = Math.round(sr / f);
  let lp = 0;
  for (let i = 0; i < P; i++) {
    lp += (Math.random() * 2 - 1 - lp) * bright;
    d[i] = lp;
  }
  for (let i = P; i < N; i++) d[i] = damp * (0.5 * d[i - P] + 0.5 * d[i - P + 1 > i - 1 ? i - 1 : i - P + 1]);
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < N; i++) d[i] *= (0.9 / m) * Math.min(1, (N - i) / 900);
  return [b, sr / P];
}
function setup() {
  for (const [k, s, a, br] of [
    ['gt', 1.9, 0.996, 0.45],
    ['koto', 1.5, 0.9945, 0.95],
    ['sham', 0.5, 0.982, 1]
  ])
    buf[k] = [131, 262, 523].map(f => ks(f, s, a, br));
  const n = C.createBuffer(1, 32000, 32000),
    d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  buf.n = n;
}
const env = (g, t, a, v, l, r) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.setValueAtTime(v, t + Math.max(a, l));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, l) + r);
};
const pan = (x, d) => {
  if (!C.createStereoPanner) return d;
  const p = C.createStereoPanner();
  p.pan.value = x;
  p.connect(d);
  return p;
};
function osc(type, f, t, l, v, d, a = 0.01, r = 0.2, det = 0) {
  const o = C.createOscillator(),
    g = C.createGain();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = det;
  env(g, t, a, v, l, r);
  o.connect(g).connect(d);
  o.start(t);
  o.stop(t + Math.max(a, l) + r + 0.03);
  return o;
}
const lpf = (f, d, q = 0.7) => {
  const n = C.createBiquadFilter();
  n.type = 'lowpass';
  n.frequency.value = f;
  n.Q.value = q;
  n.connect(d);
  return n;
};
const pluck = k => (m, t, l, v, d) => {
  const f = hz(m),
    [b, f0] = buf[k][f < 190 ? 0 : f < 380 ? 1 : 2],
    s = C.createBufferSource(),
    g = C.createGain();
  s.buffer = b;
  s.playbackRate.value = f / f0;
  g.gain.setValueAtTime(v, t);
  g.gain.setValueAtTime(v, t + l);
  g.gain.exponentialRampToValueAtTime(0.0001, t + l + 0.5);
  s.connect(g).connect(d);
  s.start(t);
  s.stop(t + l + 0.55);
};
const nz = (type, f, q, v, l, t, d) => {
  const s = C.createBufferSource(),
    n = C.createBiquadFilter(),
    g = C.createGain();
  s.buffer = buf.n;
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  env(g, t, 0.002, v, 0.002, l);
  s.connect(n).connect(g).connect(d);
  s.start(t, Math.random() * 0.5);
  s.stop(t + l + 0.05);
};
const INS = {
  gt: pluck('gt'),
  koto: pluck('koto'),
  sham: pluck('sham'),
  fue: (m, t, l, v, d) => {
    const f = hz(m),
      o = osc('sine', f * 0.985, t, l, v, d, 0.05, 0.12);
    o.frequency.linearRampToValueAtTime(f, t + 0.06);
    const q = C.createOscillator(),
      g = C.createGain();
    q.frequency.value = 5.4;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(l > 0.4 ? f * 0.009 : 0, t + Math.min(l, 0.5));
    q.connect(g).connect(o.frequency);
    q.start(t);
    q.stop(t + l + 0.2);
    osc('triangle', f * 2, t, l, v * 0.16, d, 0.06, 0.1);
    nz('bandpass', f * 1.5, 3, v * 0.16, l, t, d);
  },
  box: (m, t, l, v, d) => {
    const f = hz(m);
    osc('sine', f, t, 0.01, v, d, 0.002, 1.5);
    osc('sine', f * 3.01, t, 0.01, v * 0.22, d, 0.002, 0.5);
    osc('sine', f * 6.2, t, 0.01, v * 0.07, d, 0.002, 0.15);
  },
  boxd: (m, t, l, v, d) => {
    const f = hz(m) * (1 + rr(-0.012, 0.012));
    osc('sine', f, t, 0.01, v, d, 0.002, 1.9);
    osc('sine', f * 2.96, t, 0.01, v * 0.25, d, 0.002, 0.6);
  },
  pf: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(Math.min(7000, f * 7), d);
    osc('triangle', f, t, 0.01, v, q, 0.004, 1.1 + l);
    osc('triangle', f * 1.002, t, 0.01, v * 0.4, q, 0.004, 1.5 + l);
    osc('sine', f * 2.003, t, 0.01, v * 0.3, q, 0.003, 0.7);
    osc('sine', f * 4.01, t, 0.01, v * 0.07, q, 0.002, 0.2);
  },
  pad: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(Math.min(2400, f * 3.4), d);
    osc('sawtooth', f, t, l, v * 0.5, q, 0.5, 0.9, -6);
    osc('sawtooth', f, t, l, v * 0.5, q, 0.6, 0.9, 7);
  },
  str: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(Math.min(4200, f * 5), d);
    osc('sawtooth', f, t, l, v * 0.5, q, 0.06, 0.18, -7);
    osc('sawtooth', f, t, l, v * 0.5, q, 0.07, 0.18, 8);
  },
  brass: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(f * 1.5, d, 1);
    q.frequency.setValueAtTime(f * 1.5, t);
    q.frequency.linearRampToValueAtTime(f * 6, t + 0.07);
    q.frequency.linearRampToValueAtTime(f * 3, t + l + 0.1);
    osc('sawtooth', f, t, l * 0.85, v * 0.6, q, 0.02, 0.1, -5);
    osc('sawtooth', f, t, l * 0.85, v * 0.6, q, 0.025, 0.1, 6);
  },
  tuba: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(f * 4, d, 1);
    osc('sawtooth', f, t, l * 0.55, v, q, 0.012, 0.09);
    osc('sine', f, t, l * 0.55, v * 0.7, d, 0.01, 0.09);
  },
  cla: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(Math.min(3600, f * 4), d);
    osc('square', f, t, l * 0.7, v * 0.5, q, 0.015, 0.06);
  },
  bass: (m, t, l, v, d) => {
    const f = hz(m),
      q = lpf(f * 5, d, 2);
    q.frequency.setValueAtTime(f * 7, t);
    q.frequency.exponentialRampToValueAtTime(f * 2, t + 0.15);
    osc('sawtooth', f, t, l * 0.6, v * 0.6, q, 0.004, 0.08);
    osc('sine', f, t, l * 0.7, v * 0.8, d, 0.004, 0.08);
  },
  ther: (m, t, l, v, d) => {
    const f = hz(m),
      o = osc('sine', f * 0.9, t, l, v, d, 0.09, 0.15);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    const q = C.createOscillator(),
      g = C.createGain();
    q.frequency.value = 6.5;
    g.gain.value = f * 0.02;
    q.connect(g).connect(o.frequency);
    q.start(t);
    q.stop(t + l + 0.2);
  },
  mar: (m, t, l, v, d) => {
    const f = hz(m);
    osc('sine', f, t, 0.01, v, d, 0.002, 0.32);
    osc('sine', f * 3.98, t, 0.01, v * 0.25, d, 0.002, 0.09);
  }
};
// 太鼓：o=大 x=ふち k=かね s=小太鼓 h=しゃりん
const DR = {
  o: (t, v, d) => {
    const o = osc('sine', 128, t, 0.02, v, d, 0.002, 0.42);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.1);
    osc('sine', 190, t, 0.01, v * 0.22, d, 0.002, 0.12);
    nz('lowpass', 700, 1, v * 0.5, 0.06, t, d);
  },
  x: (t, v, d) => {
    nz('bandpass', 1900, 3, v * 0.5, 0.05, t, d);
    osc('triangle', 620, t, 0.003, v * 0.22, d, 0.001, 0.05);
  },
  k: (t, v, d) => {
    for (const f of [2350, 3180, 4710]) osc('sine', f, t, 0.002, v * 0.1, d, 0.001, 0.16);
    nz('bandpass', 3300, 5, v * 0.12, 0.04, t, d);
  },
  s: (t, v, d) => {
    nz('highpass', 1700, 0.7, v * 0.3, 0.1, t, d);
    osc('triangle', 210, t, 0.003, v * 0.3, d, 0.001, 0.08);
  },
  h: (t, v, d) => nz('highpass', 7000, 0.7, v * 0.1, 0.04, t, d)
};

/* ---------- 曲 ---------- */
const arp = (ch, pat, l = 1, v = 1) => {
    const o = [];
    ch.forEach((c, b) =>
      pat.forEach((k, i) => {
        if (k >= 0)
          o.push([
            b * pat.length * l + i * l,
            no(c[k % c.length]) + 12 * ((k / c.length) | 0),
            l * 2.4,
            v * (i % 4 ? 0.8 : 1)
          ]);
      })
    );
    return o;
  },
  hold = (ch, bar, a = 0) => ch.flatMap((c, b) => c.slice(a).map(n => [b * bar, no(n), bar * 0.96]));
const drum = (L, bars) => {
  const o = [];
  for (let b = 0; b < bars; b++)
    for (const [k, s, v] of L) {
      const q = Array.isArray(s) ? s[b % s.length] : s;
      [...q].forEach((c, i) => {
        if (c !== '.') o.push([b * 8 + (i * 8) / q.length, k, (c === 'X' ? 1 : 0.6) * v]);
      });
    }
  return o;
};
const day = () => {
  const ch = [
    'd3 a3 d4 f#4',
    'c#3 a3 e4 a4',
    'b2 f#3 b3 d4',
    'f#2 c#3 a3 c#4',
    'g2 d3 b3 d4',
    'f#2 d3 a3 d4',
    'e2 b2 g3 b3',
    'a2 e3 g3 c#4',
    'g2 d3 b3 d4',
    'a2 e3 a3 c#4',
    'f#2 c#3 a3 c#4',
    'b2 f#3 b3 d4',
    'e2 b2 g3 b3',
    'a2 e3 g3 c#4',
    'd3 a3 d4 f#4',
    'd3 a3 d4 f#4'
  ].map(s => s.split(' '));
  return {
    bpm: 78,
    len: 128,
    rest: [60, 120],
    v: 0.8,
    P: [
      ['gt', arp(ch, [0, 1, 2, 3, 2, 1, 2, 1]), 0.2, -0.25],
      [
        'fue',
        seq(
          'f#5/3 e5/1 d5/4 e5/3 d5/1 a4/4 b4/2 d5/2 f#5/3 e5/1 c#5/6 r/2 b4/2 d5/2 g5/3 f#5/1 a5/4 f#5/4 g5/2 f#5/2 e5/2 b4/2 a4/2 c#5/2 e5/4 g5/3 f#5/1 e5/2 d5/2 e5/3 f#5/1 a5/4 f#5/2 e5/2 c#5/2 a4/2 d5/6 r/2 b4/2 e5/2 g5/2 f#5/2 e5/4 c#5/4 d5/8 r/8'
        ),
        0.075,
        0.2
      ]
    ]
  };
};
const evening = () => {
  const ch = [
    'f2 c3 a3',
    'g2 d3 b3',
    'e2 b2 g3',
    'a2 e3 c4',
    'd2 a2 f3',
    'g2 d3 b3',
    'c3 g3 e4',
    'c3 g3 e4',
    'f2 c3 a3',
    'g2 d3 b3',
    'e2 b2 g#3',
    'a2 e3 c4',
    'd2 a2 f3',
    'e2 b2 g#3',
    'a2 e3 c4',
    'a2 e3 c4'
  ].map(s => s.split(' '));
  return {
    bpm: 66,
    len: 128,
    rest: [50, 90],
    v: 0.85,
    P: [
      ['pf', arp(ch, [0, -1, 1, 2, -1, 1, 2, 1]), 0.11, -0.2],
      [
        'pf',
        seq(
          'c5/3 d5/1 e5/2 a5/2 g5/3 e5/1 d5/4 e5/2 d5/2 b4/2 d5/2 c5/6 r/2 a4/2 d5/2 f5/3 e5/1 d5/4 b4/4 c5/2 e5/2 g5/4 e5/6 r/2 a5/3 g5/1 f5/2 e5/2 d5/3 e5/1 g5/4 e5/2 d5/2 b4/2 g#4/2 a4/6 r/2 f5/2 e5/2 d5/2 a4/2 b4/4 g#4/4 a4/8 r/8'
        ),
        0.15,
        0.15
      ],
      [
        'pad',
        hold(
          ch.map(c => [c[1], c[2]]),
          8
        ),
        0.022,
        0
      ]
    ]
  };
};
const night = () => {
  const ch = [
    'c3 g3 b3 e4',
    'a2 e3 g3 c4',
    'f2 c3 e3 a3',
    'g2 d3 f3 b3',
    'e2 b2 d3 g3',
    'a2 e3 g3 c4',
    'd3 f3 a3 c4',
    'g2 d3 f3 b3'
  ].map(s => s.split(' '));
  return {
    bpm: 58,
    len: 64,
    rest: [60, 110],
    v: 0.8,
    P: [
      ['pad', hold(ch, 8), 0.022, 0],
      [
        'box',
        seq('e5/4 g5/2 b5/2 a5/4 r/4 c6/3 b5/1 a5/2 e5/2 d5/4 r/4 g5/4 b5/2 d6/2 c6/4 r/4 a5/2 g5/2 f5/2 a5/2 g5/8'),
        0.08,
        0.2
      ],
      [
        'box',
        seq('r/2 g4/2 r/4 r/2 e4/2 r/4 r/2 a4/2 r/4 r/2 b4/2 r/4 r/2 d4/2 r/4 r/2 e4/2 r/4 r/2 f4/2 r/4 r/2 b4/2 r/4'),
        0.04,
        -0.3
      ]
    ]
  };
};
// 戦い：曲の 形は 同じで、敵ごとに 音階・楽器・速さを かえる。[度数, 長さ(16分)]
const SC = {
  in: [0, 1, 5, 7, 8],
  yo: [0, 3, 5, 7, 10],
  min: [0, 2, 3, 5, 7, 8, 11],
  whole: [0, 2, 4, 6, 8, 10],
  maj: [0, 2, 4, 7, 9],
  dim: [0, 1, 3, 4, 6, 7, 9, 10]
};
const BT = {
  giant: { s: 'min', r: 38, b: 132, L: 'brass', A: 'sham', B: [0, 0, 7, 0, 0, 0, 8, 7] },
  alien: { s: 'whole', r: 40, b: 150, L: 'ther', A: 'cla', B: [0, 12, 0, 12, 2, 14, 2, 14] },
  kaiju: { s: 'dim', r: 36, b: 126, L: 'brass', A: 'str', B: [0, 0, 0, 1, 0, 0, 3, 1] },
  dokuro: { s: 'in', r: 40, b: 138, L: 'fue', A: 'koto', B: [0, 0, 12, 0, 1, 0, 12, 1] },
  tako: { s: 'min', r: 41, b: 128, L: 'str', A: 'mar', B: [0, 7, 12, 7, 0, 6, 12, 6] },
  tanabata: { s: 'yo', r: 43, b: 146, L: 'str', A: 'box', B: [0, 0, 7, 7, 10, 10, 5, 5] },
  suika: { s: 'maj', r: 43, b: 156, L: 'fue', A: 'sham', B: [0, 7, 0, 7, 5, 7, 2, 7] },
  ryu: { s: 'yo', r: 38, b: 140, L: 'fue', A: 'koto', B: [0, 0, 12, 0, 10, 0, 7, 10] },
  raibo: { s: 'in', r: 37, b: 152, L: 'brass', A: 'koto', B: [0, 0, 1, 0, 0, 12, 1, 8] }
};
const LEAD = [
    [4, 3],
    [3, 1],
    [4, 4],
    [5, 3],
    [4, 1],
    [3, 4],
    [2, 3],
    [3, 1],
    [4, 2],
    [2, 2],
    [0, 6],
    [-1, 2],
    [4, 3],
    [5, 1],
    [7, 4],
    [6, 3],
    [5, 1],
    [4, 4],
    [3, 2],
    [4, 2],
    [5, 2],
    [3, 2],
    [4, 8]
  ],
  RUN = [
    [0, 2, 4, 2, 5, 4, 2, 4],
    [0, 2, 4, 5, 7, 5, 4, 2]
  ];
function battle(k, boss) {
  const q = BT[k] || BT.giant,
    S = SC[q.s],
    up = boss ? 3 : 0,
    deg = (n, o) => q.r + up + o + S[((n % S.length) + S.length) % S.length] + 12 * Math.floor(n / S.length),
    lead = [],
    run = [],
    bass = [],
    ho = [];
  let t = 0;
  const lo = q.L === 'fue' ? 48 : q.L === 'brass' ? 24 : 36;
  for (const [d, l] of LEAD) {
    if (d >= 0) lead.push([32 + t / 2, deg(d, lo), (l / 2) * 0.92]);
    t += l;
  }
  for (let b = 0; b < 8; b++) {
    for (let i = 0; i < 8; i++)
      bass.push([b * 8 + i, q.r + up + q.B[i] - (q.r > 39 ? 12 : 0) + [0, 0, -2, 0][b >> 1], 0.8, i % 2 ? 0.75 : 1]);
    for (let i = 0; i < 16; i++)
      if (b < 4 || i % 4 !== 1)
        run.push([
          b * 8 + i / 2,
          deg(RUN[(b >> 1) & 1][i % 8], 24 + (i > 7 ? 12 : 0) * (boss ? 1 : 0)),
          0.5,
          i % 4 ? 0.7 : 1
        ]);
    if (b % 2 === 0) for (const d of [0, 2, 4]) ho.push([b * 8, deg(d, 24), 1.4], [b * 8 + 3, deg(d, 24), 0.7]);
  }
  return {
    bpm: q.b * (boss ? 1.08 : 1),
    len: 64,
    rest: 0,
    v: 1,
    P: [
      ['bass', bass, 0.16, 0],
      [q.A, run, { sham: 0.13, koto: 0.12, str: 0.05, cla: 0.05, mar: 0.12, box: 0.06 }[q.A], -0.3],
      [q.L, lead, { fue: 0.13, brass: 0.12, ther: 0.09, str: 0.12 }[q.L], 0.2],
      ['brass', ho, boss ? 0.07 : 0.045, 0.1]
    ],
    D: drum(
      boss
        ? [
            ['o', ['X.xxX.x.', 'X.xxXxxx'], 0.6],
            ['s', '..X...Xx', 0.3],
            ['x', 'x.x.x.x.x.x.x.x.', 0.25]
          ]
        : [
            ['o', ['X..xX.x.', 'X..xX.xx'], 0.5],
            ['x', '..x...x.', 0.35],
            ...(k === 'suika' ? [['k', 'X.xxX.xx', 0.6]] : [])
          ],
      8
    )
  };
}
const horror = () => ({
  bpm: 46,
  len: 64,
  rest: 0,
  v: 1,
  P: [
    [
      'boxd',
      seq('e5/3 f5/1 e5/4 r/8 b4/2 c5/2 e5/2 c5/2 b4/4 r/4 e5/3 f5/1 a5/4 r/8 f5/2 e5/2 c5/2 b4/2 a4/4 r/4'),
      0.07,
      0.3
    ],
    [
      'pad',
      [
        [0, 33, 30],
        [0, 34, 30],
        [32, 32, 30],
        [32, 39, 30]
      ],
      0.07,
      0
    ],
    ['boxd', seq('r/8 r/4 e6/4 r/16 r/12 f6/4 r/16'), 0.025, -0.6]
  ]
});
const march = () => {
  const ch = ['f2 a3 c4', 'f2 a3 c4', 'c2 a#3 c4', 'f2 a3 c4', 'a#1 a#3 d4', 'f2 a3 c4', 'g2 b3 f4', 'c2 a#3 e4'].map(
      s => s.split(' ')
    ),
    T = [],
    H = [];
  ch.forEach((c, b) => {
    T.push([b * 8, no(c[0]), 1.6], [b * 8 + 4, no(c[0]) + 7 - (b === 2 || b === 7 ? 12 : 0), 1.6]);
    for (const i of [2, 6]) for (const n of [c[1], c[2]]) H.push([b * 8 + i, no(n), 0.9]);
  });
  return {
    bpm: 118,
    len: 64,
    rest: 0,
    v: 0.9,
    P: [
      ['tuba', T, 0.16, 0],
      ['cla', H, 0.07, -0.3],
      [
        'cla',
        seq(
          'c5/1 f5/1 a5/1 f5/1 c5/2 a4/2 c5/1 d5/1 c5/1 a4/1 f4/4 e5/1 g5/1 a#5/1 g5/1 e5/2 c5/2 f5/1 g5/1 f5/1 c5/1 a4/4 d5/1 f5/1 a#5/2 a5/1 g5/1 f5/2 c5/2 a5/2 f5/4 g5/1 f5/1 d5/1 b4/1 g4/2 b4/2 c5/2 e5/2 c5/4'
        ),
        0.13,
        0.2
      ]
    ],
    D: drum(
      [
        ['o', 'X...X...', 0.35],
        ['s', '..x...xx', 0.35],
        ['k', 'X.......', 0.5]
      ],
      8
    )
  };
};
const rainbow = () => {
  const ch = [
    'd3 a3 d4 f#4 a4',
    'e3 b3 d4 g#4 b4',
    'c#3 a3 c#4 e4 a4',
    'b2 f#3 b3 d4 f#4',
    'g2 d3 b3 d4 g4',
    'a2 e3 a3 c#4 e4',
    'd3 a3 d4 f#4 a4',
    'd3 a3 d4 e4 a4'
  ].map(s => s.split(' '));
  return {
    bpm: 96,
    len: 64,
    rest: 0,
    v: 0.8,
    P: [
      ['box', arp(ch, [0, 2, 4, 6, 8, 6, 4, 2]), 0.05, 0.2],
      [
        'pad',
        hold(
          ch.map(c => c.slice(0, 3)),
          8
        ),
        0.03,
        0
      ],
      ['fue', seq('a5/4 f#5/2 a5/2 b5/6 g#5/2 a5/4 e5/4 f#5/6 d5/2 g5/3 a5/1 b5/4 c#6/4 a5/4 d6/8 r/8'), 0.06, -0.2]
    ]
  };
};
const asobi = () => {
  const ch = ['g2 b3 d4', 'c3 c4 e4', 'd3 a3 c4', 'g2 b3 d4', 'e3 g3 b3', 'c3 c4 e4', 'a2 a3 c4', 'd3 a3 c4'].map(s =>
      s.split(' ')
    ),
    T = [],
    H = [];
  ch.forEach((c, b) => {
    T.push([b * 8, no(c[0]), 1.5], [b * 8 + 4, no(c[0]) + 7, 1.5]);
    for (const i of [2, 3, 6]) for (const n of [c[1], c[2]]) H.push([b * 8 + i, no(n), 0.6]);
  });
  return {
    bpm: 112,
    len: 64,
    rest: 0,
    v: 0.55,
    P: [
      ['gt', T, 0.2, 0],
      ['gt', H, 0.09, -0.3],
      [
        'mar',
        seq(
          'd5/1 g5/1 b5/2 a5/1 g5/1 e5/2 g5/1 e5/1 c5/2 e5/2 g5/2 f#5/1 a5/1 d6/2 c6/1 a5/1 f#5/2 g5/4 r/4 b5/1 b5/1 e5/2 g5/1 f#5/1 e5/2 c6/1 b5/1 a5/2 g5/2 e5/2 a5/1 c6/1 e6/2 d6/1 c6/1 a5/2 f#5/2 a5/2 d5/4'
        ),
        0.15,
        0.2
      ]
    ],
    D: drum(
      [
        ['x', 'X.x.X.xx', 0.22],
        ['h', 'x.x.x.x.', 0.6]
      ],
      8
    )
  };
};

/* ---------- 町の 外の 曲 ---------- */
const cs = L => L.map(s => s.split(' '));
// 海辺の 町：ゆるい ボサノバ
const hama = () => {
  const ch = cs([
      'f2 a3 c4 e4',
      'd3 a3 c4 f4',
      'g2 bb3 d4 f4',
      'c3 bb3 d4 e4',
      'f2 a3 c4 e4',
      'd3 a3 c4 f4',
      'bb2 bb3 d4 f4',
      'c3 bb3 c4 e4',
      'bb2 a3 d4 f4',
      'c3 g3 c4 e4',
      'a2 g3 c4 e4',
      'd3 f#3 c4 d4',
      'g2 bb3 d4 f4',
      'c3 bb3 d4 e4',
      'f2 a3 c4 e4',
      'f2 a3 c4 d4'
    ]),
    B = [],
    H = [];
  ch.forEach((c, b) => {
    B.push(
      [b * 8, no(c[0]), 2],
      [b * 8 + 3, no(c[0]) + 7, 0.9],
      [b * 8 + 4, no(c[0]) + 7, 2],
      [b * 8 + 7, no(c[0]), 0.9]
    );
    for (const i of b % 2 ? [1, 4, 6] : [0, 3, 6]) for (const n of c.slice(1)) H.push([b * 8 + i, no(n), 0.8]);
  });
  return {
    bpm: 104,
    len: 128,
    rest: [14, 30],
    v: 0.7,
    P: [
      ['gt', B, 0.17, 0],
      ['gt', H, 0.075, -0.3],
      [
        'mar',
        seq(
          'c5/2 a4/1 c5/2 e5/3 d5/1 c5/2 a4/5 bb4/2 d5/1 f5/2 d5/3 e5/1 d5/2 c5/5 c5/2 a4/1 c5/2 g5/3 f5/1 e5/2 c5/5 d5/2 f5/1 a5/2 f5/3 g5/3 e5/1 c5/4 a5/3 f5/1 d5/4 g5/3 e5/1 c5/4 e5/1 g5/1 c6/2 b5/1 g5/3 f#5/2 a5/2 d5/4 bb4/1 d5/1 f5/2 a5/2 g5/2 e5/1 g5/1 bb5/2 a5/1 g5/3 f5/2 c5/1 a4/2 c5/3 f5/2 r/6'
        ),
        0.13,
        0.25
      ]
    ],
    D: drum(
      [
        ['h', 'xXxXxXxX', 0.7],
        ['x', ['X..X..X.', '..X.X...'], 0.13]
      ],
      16
    )
  };
};
// 巨人の 村：大きな 足どりの 上を、小さな 笛が ちょこちょこ 歩く
const kyojin = () => {
  const T = seq(
    'd2/3 a2/1 d2/4 f2/3 c3/1 f2/4 g2/3 d3/1 g2/4 a2/3 e3/1 a2/4 d2/3 a2/1 d2/4 bb2/3 f3/1 bb2/4 g2/3 d3/1 a2/4 d2/4 r/4'
  );
  return {
    bpm: 84,
    len: 64,
    rest: [14, 28],
    v: 0.75,
    P: [
      ['tuba', T, 0.17, -0.1],
      ['brass', hold(cs(['d3 f3', 'c3 f3', 'd3 g3', 'c#3 e3', 'd3 f3', 'd3 f3', 'd3 g3', 'd3 a3']), 8), 0.022, -0.3],
      [
        'fue',
        seq(
          'r/8 a5/0.5 c6/0.5 a5/0.5 g5/0.5 f5/1 a5/1 c6/2 r/2 r/8 a5/0.5 b5/0.5 c#6/0.5 a5/0.5 e5/1 g5/1 a5/2 r/2 d6/1 a5/1 f5/1 a5/1 d6/2 r/2 f6/1 d6/1 bb5/1 d6/1 f6/2 r/2 g5/0.5 a5/0.5 bb5/1 c#6/1 e6/1 d6/1 c#6/1 a5/2 d6/2 r/6'
        ),
        0.05,
        0.35
      ]
    ],
    D: drum([['o', ['X...x...', 'X...X...'], 0.34]], 8)
  };
};
// 閉園した 遊園地：音の くるった 回転木馬（3拍子）
const yuen = () => {
  const ch = cs([
      'a2 c4 e4',
      'e2 b3 d4',
      'f2 a3 c4',
      'c3 g3 c4',
      'd3 a3 f4',
      'a2 c4 e4',
      'b2 a3 d4',
      'e2 g#3 d4',
      'a2 c4 e4',
      'e2 b3 d4',
      'f2 a3 c4',
      'c3 g3 e4',
      'd3 a3 f4',
      'a2 c4 e4',
      'e2 g#3 b3',
      'a2 c4 e4'
    ]),
    O = [],
    B = [];
  ch.forEach((c, b) => {
    B.push([b * 6, no(c[0]) + 12, 2]);
    for (const i of [2, 4]) for (const n of c.slice(1)) O.push([b * 6 + i, no(n), 1]);
  });
  return {
    bpm: 92,
    len: 96,
    rest: [12, 26],
    v: 0.7,
    P: [
      ['boxd', B, 0.1, -0.2],
      ['boxd', O, 0.035, 0.2],
      ['cla', B.map(([t, n]) => [t, n - 12, 1.4]), 0.03, -0.1],
      [
        'boxd',
        seq(
          'e5/3 f5/1 e5/2 d5/4 b4/2 c5/3 d5/1 e5/2 g5/6 f5/3 e5/1 d5/2 e5/2 c5/2 a4/2 b4/3 c5/1 d5/2 g#4/6 a4/2 c5/2 e5/2 b5/4 g5/2 a5/3 g5/1 f5/2 e5/6 d5/2 f5/2 a5/2 c6/4 a5/2 b5/3 g#5/1 e5/2 a5/4 r/2'
        ),
        0.085,
        0.1
      ]
    ]
  };
};
// 地底の 商店街：提灯の 下の、あやしくて 楽しい 歌謡曲
const chitei = () => {
  const ch = cs([
      'd2 a3 d4 f4',
      'd2 a3 d4 f4',
      'g2 bb3 d4 g4',
      'd2 a3 d4 f4',
      'bb2 bb3 d4 f4',
      'f2 a3 c4 f4',
      'e2 g3 bb3 d4',
      'a2 g3 c#4 e4',
      'd2 a3 d4 f4',
      'c2 g3 c4 e4',
      'bb2 f3 bb3 d4',
      'a2 g3 c#4 e4',
      'g2 bb3 d4 g4',
      'd2 a3 d4 f4',
      'a2 g3 c#4 e4',
      'd2 a3 d4 f4'
    ]),
    B = [],
    H = [];
  ch.forEach((c, b) => {
    const r = no(c[0]) + (no(c[0]) < 40 ? 12 : 0);
    for (const [i, k] of [
      [0, 0],
      [2, 7],
      [4, 12],
      [6, 7]
    ])
      B.push([b * 8 + i, r + k, 1.5]);
    for (const i of [2, 6]) for (const n of c.slice(1)) H.push([b * 8 + i, no(n), 0.5]);
  });
  return {
    bpm: 116,
    len: 128,
    rest: [12, 26],
    v: 0.62,
    P: [
      ['bass', B, 0.11, 0],
      ['cla', H, 0.022, -0.35],
      [
        'sham',
        seq(
          'd5/2 f5/1 e5/1 d5/2 a4/2 d5/1 e5/1 f5/2 a5/4 bb5/2 a5/1 g5/1 f5/2 d5/2 a5/3 f5/1 d5/4 f5/2 d5/1 f5/1 bb5/2 a5/2 c6/2 a5/1 f5/1 c5/4 d5/1 e5/1 g5/2 bb5/2 g5/2 a5/2 g5/1 e5/1 c#5/2 a4/2 d5/2 f5/2 a5/2 d6/2 c6/2 g5/1 e5/1 c5/4 d5/1 f5/1 bb5/2 d6/2 bb5/2 a5/3 g5/1 e5/4 g5/1 bb5/1 d6/2 bb5/1 g5/1 d5/2 f5/2 a5/2 d5/4 e5/1 g5/1 bb5/2 a5/1 g5/1 c#5/2 d5/4 r/4'
        ),
        0.14,
        0.2
      ]
    ],
    D: drum(
      [
        ['o', 'x...x...', 0.2],
        ['x', '..X...X.', 0.2],
        ['k', ['x.......', '......x.'], 0.22],
        ['h', 'xxxxxxxx', 0.5]
      ],
      16
    )
  };
};
// 雲の 上の 役場：足もとの ない、ふわふわの 曲
const kumo = () => {
  const ch = cs([
    'c3 g3 b3 e4 f#4',
    'd3 a3 c4 f#4 a4',
    'b2 g3 b3 d4 f#4',
    'e3 g3 b3 d4 g4',
    'a2 g3 c4 e4 g4',
    'd3 a3 c4 f#4 a4',
    'g2 d3 b3 d4 f#4',
    'g2 d3 b3 d4 a4'
  ]);
  return {
    bpm: 80,
    len: 64,
    rest: [14, 30],
    v: 0.75,
    P: [
      ['koto', arp(ch, [0, 2, 3, 4, 3, 2, 4, 3]), 0.05, -0.3],
      [
        'pad',
        hold(
          ch.map(c => c.slice(1, 4)),
          8
        ),
        0.022,
        0
      ],
      [
        'fue',
        seq(
          'b5/4 a5/1 g5/1 f#5/2 a5/6 r/2 g5/3 f#5/1 d5/2 f#5/2 b4/6 r/2 c5/2 e5/2 g5/2 b5/2 a5/4 f#5/4 g5/3 a5/1 b5/2 d6/2 d6/6 r/2'
        ),
        0.055,
        0.2
      ],
      ['box', seq('r/6 e6/1 f#6/1 r/14 b5/1 d6/1 r/14 g6/1 e6/1 r/14 f#6/1 d6/1 r/8'), 0.04, 0.35]
    ]
  };
};
// となりの 銀河：広くて、しずか
const ginga = () => {
  const ch = cs([
    'a2 e3 b3 c#4',
    'f#2 e3 a3 c#4',
    'd3 a3 c#4 f#4',
    'e3 b3 d4 f#4',
    'a2 e3 b3 c#4',
    'c#3 g#3 b3 e4',
    'd3 a3 c#4 f#4',
    'e3 b3 d4 a4'
  ]);
  return {
    bpm: 56,
    len: 64,
    rest: [10, 22],
    v: 0.75,
    P: [
      ['pad', hold(ch, 8), 0.024, 0],
      ['box', arp(ch, [-1, 2, -1, 3, -1, 5, -1, -1]), 0.045, 0.3],
      ['ther', seq('e5/6 c#5/2 b4/6 r/2 a4/4 c#5/4 f#5/6 r/2 e5/4 a5/4 g#5/6 e5/2 f#5/6 c#5/2 b4/5 r/3'), 0.03, -0.25]
    ]
  };
};
// 会社の 中：どこの 会社にも ながれている、あれ
const kaisha = () => {
  const ch = cs([
      'eb3 g3 bb3 d4',
      'c3 g3 bb3 eb4',
      'f2 ab3 c4 eb4',
      'bb2 ab3 c4 d4',
      'g2 bb3 d4 f4',
      'c3 g3 bb3 e4',
      'f2 ab3 c4 eb4',
      'bb2 ab3 d4 f4'
    ]),
    B = [],
    H = [];
  ch.forEach((c, b) => {
    B.push([b * 8, no(c[0]), 2.6], [b * 8 + 3, no(c[0]), 0.8], [b * 8 + 4, no(c[0]) + 7, 2.6]);
    for (const i of [0, 3, 6]) for (const n of c.slice(1)) H.push([b * 8 + i, no(n), 0.3]);
  });
  return {
    bpm: 92,
    len: 64,
    rest: [8, 18],
    v: 0.5,
    P: [
      ['gt', B, 0.13, 0],
      ['pf', H, 0.03, -0.25],
      [
        'cla',
        seq(
          'bb4/3 d5/1 eb5/2 g5/2 f5/3 eb5/1 bb4/4 c5/3 eb5/1 ab5/2 g5/2 f5/6 r/2 d5/3 f5/1 bb5/2 a5/2 g5/3 e5/1 c5/4 ab4/2 c5/2 eb5/2 f5/2 d5/2 bb4/4 r/2'
        ),
        0.045,
        0.2
      ]
    ],
    D: drum([['h', 'x.xxx.xx', 0.45]], 8)
  };
};
const TR = { day, evening, night, horror, march, rainbow, asobi, hama, kyojin, yuen, chitei, kumo, ginga, kaisha },
  get = (n, o) => {
    const k = n === 'battle' ? `b_${o.kind}_${o.boss ? 1 : 0}` : n;
    if (!tracks[k]) {
      const q = (tracks[k] = n === 'battle' ? battle(o.kind, o.boss) : TR[n]());
      q.E = [
        ...q.P.flatMap(([i, L, v, p]) => L.map(e => [e[0], INS[i], e[1], e[2], v * (e[3] || 1), p])),
        ...(q.D || []).map(([t, k, v]) => [t, DR[k], null, 0, v, k === 'x' ? 0.25 : 0])
      ].sort((a, b) => a[0] - b[0]);
    }
    return tracks[k];
  };

/* ---------- ながす ---------- */
// 一度だけ 合成して 録音しておき、あとは それを 流すだけ（スマホが 熱くならないように）
const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext,
  tape = new Map();
function record(n, o) {
  const key = n + (o.kind || '') + (o.boss ? 1 : 0);
  let r = tape.get(key);
  if (r) {
    tape.delete(key);
    tape.set(key, r);
    return r;
  }
  r = { b: null, T: get(n, o) };
  tape.set(key, r);
  while (tape.size > 4) tape.delete(tape.keys().next().value);
  const T = r.T,
    k = 30 / T.bpm,
    L = T.len * k;
  let off;
  for (const sr of [24000, 44100]) {
    try {
      off = new OAC(2, ((L + 2.6) * sr) | 0, sr);
      break;
    } catch {
      /* つぎの こまかさで */
    }
  }
  if (!off) return r;
  const real = C;
  C = off;
  const pans = {};
  for (const e of T.E) {
    const d = (pans[e[5]] ||= pan(e[5], off.destination)),
      t = e[0] * k;
    if (e[2] === null) e[1](t, e[4] * rr(0.9, 1.05), d);
    else e[1](e[2], t + rr(0, 0.006), e[3] * k, e[4] * rr(0.9, 1.06), d);
  }
  C = real;
  const done = b => {
    if (!T.rest)
      for (let c = 0; c < b.numberOfChannels; c++) {
        const d = b.getChannelData(c),
          N = (L * b.sampleRate) | 0;
        for (let i = N; i < d.length; i++) d[i - N] += d[i];
      }
    r.b = b;
  };
  const q = off.startRendering();
  if (q?.then) q.then(done);
  else off.oncomplete = e => done(e.renderedBuffer);
  return r;
}
export const prepBgm = (n, o = {}) => {
  if (C && on) record(n, o);
};
export function initMusic(ctx, dest) {
  C = ctx;
  bus = dest;
  setup();
}
function stop(f = 1.2) {
  if (!cur) return;
  const { g, s } = cur,
    t = C.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(0, t + f);
  s.stop(t + f + 0.05);
  cur = null;
}
// name='' で とめる
export function bgm(name, o = {}) {
  const k = name + (o.kind || '') + (o.boss ? 1 : 0);
  if (k === want) return;
  want = k;
  opt = { name, ...o };
  if (C) stop(name === 'battle' ? 0.25 : 1.3);
  rest = ['day', 'evening', 'night'].includes(name) ? rr(3, 9) : 0;
}
export function updateMusic(dt) {
  if (!C || !on || !want || !opt.name || cur || (rest -= dt) > 0) return;
  const r = record(opt.name, opt);
  if (!r.b) return;
  const T = r.T,
    g = C.createGain(),
    s = C.createBufferSource();
  s.buffer = r.b;
  g.gain.value = T.v;
  s.connect(g).connect(bus);
  if (!T.rest) {
    s.loop = true;
    s.loopEnd = (T.len * 30) / T.bpm;
  }
  s.start(C.currentTime + 0.03);
  const me = (cur = { g, s });
  s.onended = () => {
    g.disconnect();
    if (cur === me) {
      cur = null;
      rest = rr(...T.rest);
    }
  };
}
export const _rec = record; // 点検用
