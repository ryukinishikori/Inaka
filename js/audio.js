// すべての音をその場で作る（Web Audio）
import { time, weather } from './daynight.js';
import { riverDist, pondR, PLACE, clamp, wild, tabi } from './terrain.js';
import * as zemi from './cicada.js';
import { initMusic, updateMusic, bgm, prepBgm } from './music.js';
import { onOpt } from './options.js';
import { later } from './timer.js';

export const tension = { v: 0 }, // 襲来のときの張りつめた空気
  still = { v: 0 }; // 肝だめしの 林：虫も 鳥も だまる
export { bgm, prepBgm };
let ctx,
  main,
  master,
  mus,
  amb,
  send,
  noiseBuf,
  voice = {},
  calls = [],
  beds = {},
  muted = false,
  next = {},
  chimeDone = false;
try {
  muted = localStorage.getItem('natsu-mute') === '1';
} catch {
  /* 保存できない環境 */
}
export const isMuted = () => muted;
// 音の 大きさ（0〜1）。0.8 が もとの 大きさ
const vol = { bgm: 1, se: 1 };
// セミの 声：v 大きさ　hi 高い 音を けずる ところ(Hz)　near いちばん 近い ところ(m)　gap つぎに 鳴く までの 長さ（ばい）　bed 鳴きつづける 声
const SEMI = [
  { v: 0, hi: 2000, near: 30, gap: 9, bed: 0 },
  { v: 0.34, hi: 3600, near: 26, gap: 7, bed: 0.1 },
  { v: 0.8, hi: 7000, near: 12, gap: 1.5, bed: 0.55 }
];
let semi = SEMI[1];
onOpt((k, v) => {
  if (k === 'semi') semi = SEMI[v] || SEMI[1];
  if (k !== 'bgm' && k !== 'se') return;
  vol[k] = v / 0.8;
  if (!ctx) return;
  const t = ctx.currentTime;
  mus.gain.setTargetAtTime(0.62 * vol.bgm, t, 0.05);
  for (const g of [master, amb]) g.gain.setTargetAtTime(vol.se, t, 0.05);
});
export const audioState = () => ctx?.state;

const SR = 32000,
  wrapBuf = d => {
    const b = ctx.createBuffer(1, d.length, SR);
    b.getChannelData(0).set(d);
    return b;
  };
export function startAudio(test) {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = test || new AC();
    const comp = ctx.createDynamicsCompressor(),
      G = (v, d) => {
        const g = ctx.createGain();
        g.gain.value = v;
        g.connect(d);
        return g;
      };
    main = ctx.createGain();
    main.gain.value = muted ? 0 : 2.4;
    const soft = ctx.createWaveShaper(),
      cv = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = (i / 1024 - 1) * 2,
        m = Math.abs(x);
      cv[i] = Math.sign(x) * (m < 0.6 ? m : 0.6 + 0.34 * Math.tanh((m - 0.6) / 0.34));
    }
    const pre = ctx.createGain();
    pre.gain.value = 0.5;
    soft.curve = cv; // 音割れどめ（.94 より上へは行かない）
    main.connect(comp).connect(pre).connect(soft).connect(ctx.destination);
    // 山と 家なみの ひびき
    const L = (ctx.sampleRate * 1.5) | 0,
      ir = ctx.createBuffer(2, L, ctx.sampleRate),
      conv = ctx.createConvolver();
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < L; i++) {
        const t = i / ctx.sampleRate;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - (0.4 * t) / 1.5);
        d[i] = lp * Math.exp(-t * 4.6) * Math.min(1, t * 90);
      }
      for (const [t, v] of [
        [0.19 + c * 0.03, 0.5],
        [0.34 - c * 0.02, 0.34],
        [0.61, 0.2]
      ])
        for (let i = 0; i < 260; i++) d[((t * ctx.sampleRate) | 0) + i] += (Math.random() * 2 - 1) * v * (1 - i / 260);
    }
    conv.buffer = ir;
    conv.connect(G(0.8, main));
    send = G(0.16, conv);
    master = G(vol.se, main);
    master.connect(send);
    amb = G(vol.se, main);
    mus = G(0.62 * vol.bgm, main);
    mus.connect(G(0.1, conv));
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    beds.river = bed('lowpass', 850, 0.6);
    beds.river2 = bed('bandpass', 2300, 0.7, 0.37, 0.25);
    beds.wind = bed('lowpass', 260, 0.5, 0.13, 0.45);
    beds.leaf = bed('bandpass', 3100, 0.5, 0.21, 0.6);
    beds.rain = bed('bandpass', 3000, 0.35);
    beds.rain2 = bed('lowpass', 700, 0.5);
    beds.car = bed('lowpass', 170, 1.2);
    beds.car2 = bed('bandpass', 95, 5, 24, 0.5);
    beds.dread = bed('lowpass', 62, 6, 0.7, 0.5);
    beds.dread2 = bed('bandpass', 140, 14, 0.23, 0.8);
    beds.cricket = bed('bandpass', 4600, 26, 17, 0.5);
    beds.suzu = bed('bandpass', 3950, 40, 24, 0.5); // 夜の虫
    initMusic(ctx, mus);
    let i = 0;
    for (const f of [
      () => {
        const b = wrapBuf(zemi.abura(SR)),
          q = ctx.createBufferSource(),
          g = ctx.createGain();
        q.buffer = b;
        q.loop = true;
        g.gain.value = 0;
        q.connect(g);
        q.start();
        beds.cicada = { g, on: 0, t: 0 };
      },
      () => {
        voice.min = [wrapBuf(zemi.minmin(SR, 0))];
      },
      () => voice.min.push(wrapBuf(zemi.minmin(SR, 1))),
      () => voice.min.push(wrapBuf(zemi.minmin(SR, 2))),
      () => {
        voice.kana = [wrapBuf(zemi.kana(SR, 0)), wrapBuf(zemi.kana(SR, 1))];
      },
      () => {
        voice.tsuku = [wrapBuf(zemi.tsuku(SR, 0))];
      }
    ])
      if (test) f();
      else setTimeout(f, 250 + 260 * i++); // すこしずつ 作る（止まって 見えないように）
  }
  resumeAudio();
}
export function resumeAudio() {
  if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
export function pauseAudio() {
  ctx?.suspend().catch(() => {});
}
export function toggleMute() {
  muted = !muted;
  if (ctx) main.gain.setTargetAtTime(muted ? 0 : 2.4, ctx.currentTime, 0.05);
  try {
    localStorage.setItem('natsu-mute', muted ? '1' : '0');
  } catch {
    /* 無視 */
  }
  return muted;
}
function noiseSrc() {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  return s;
}
function filter(type, f, q) {
  const n = ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}
function bed(type, f, q, am = 0, depth = 0) {
  // 鳴りっぱなしの音。大きさだけ変える
  const s = noiseSrc(),
    g = ctx.createGain();
  g.gain.value = 0;
  let n = s.connect(filter(type, f, q));
  if (am) {
    const a = ctx.createGain(),
      o = ctx.createOscillator(),
      od = ctx.createGain();
    a.gain.value = 1 - depth;
    o.frequency.value = am;
    od.gain.value = depth;
    o.connect(od).connect(a.gain);
    o.start();
    n = n.connect(a);
  }
  n.connect(g);
  s.start(0, Math.random() * 2);
  return { g, on: 0, t: 0 };
}
// 鳴っていない 音は つながない（計算も しない）
const setBed = (b, v) => {
  if (!b) return;
  if (v > 0.0008) {
    if (!b.on) {
      b.g.connect(amb);
      b.on = 1;
    }
    b.t = 0;
    b.g.gain.setTargetAtTime(v, ctx.currentTime, 0.5);
  } else if (b.on) {
    b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
    if (++b.t > 14) {
      b.g.disconnect();
      b.on = 0;
    }
  }
};
function out(vol, pan = 0) {
  const g = ctx.createGain();
  g.gain.value = vol;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(master);
  } else g.connect(master);
  return g;
}
function tone(type, f, t, len, vol, dest, attack = 0.005) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + len + 0.02);
  return o;
}
// セミは 木に とまっている。近いと 大きく はっきり、遠いと 小さく こもって 聞こえる
let ear = () => 0;
export const setEar = f => {
  ear = f;
};
function call(k, p, vol, far = 46) {
  const V = voice[k],
    near = semi.near;
  if (!V || !semi.v || calls.length > (semi.gap > 3 ? 0 : 3)) return;
  vol *= semi.v;
  const s = ctx.createBufferSource(),
    f = filter('lowpass', 9000, 0.4),
    g = ctx.createGain(),
    w = ctx.createGain(),
    a = Math.random() * 6.28,
    d = near + Math.random() * Math.max(8, far - near),
    P = ctx.createStereoPanner?.();
  s.buffer = V[(Math.random() * V.length) | 0];
  s.playbackRate.value = 0.965 + Math.random() * 0.07;
  s.connect(f).connect(g);
  if (P) g.connect(P).connect(amb);
  else g.connect(amb);
  g.connect(w).connect(send);
  const c = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, f, g, w, P, vol, inn: p.x > 900 };
  place(c, p, 0.001);
  calls.push(c);
  s.onended = () => {
    calls.splice(calls.indexOf(c), 1);
    g.disconnect();
    w.disconnect();
    P?.disconnect();
  };
  s.start(ctx.currentTime + 0.05);
}
function place(c, p, T = 0.12) {
  const dx = c.x - p.x,
    dz = c.z - p.z,
    d = Math.max(2, Math.hypot(dx, dz)),
    t = ctx.currentTime,
    y = ear() + Math.PI,
    hush = (1 - tension.v) * (p.x > 900 && !c.inn ? 0 : 1);
  c.g.gain.setTargetAtTime(c.vol * hush * Math.min(1, 11 / (d + 3)) * (c.inn ? 0.5 : 1), t, T);
  c.w.gain.setTargetAtTime(1 + d / 9, t, T);
  c.f.frequency.setTargetAtTime(c.inn ? 1500 : Math.min(semi.hi, Math.max(2200, 10500 - d * 175)), t, T);
  c.P?.pan.setTargetAtTime(((-dx * Math.cos(y) + dz * Math.sin(y)) / d) * 0.8, t, T);
}
// すずめの「ちゅん」と、たまに とんびの「ぴーひょろろ」
function bird() {
  const t = ctx.currentTime + 0.02;
  if (Math.random() < 0.18) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.setValueAtTime(2300, t);
    o.frequency.linearRampToValueAtTime(2650, t + 0.25);
    o.frequency.linearRampToValueAtTime(2100, t + 0.8);
    for (let i = 0; i < 7; i++) {
      o.frequency.linearRampToValueAtTime(2250 - i * 55, t + 0.86 + i * 0.12);
      o.frequency.linearRampToValueAtTime(1900 - i * 50, t + 0.92 + i * 0.12);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.12);
    g.gain.setValueAtTime(0.8, t + 0.8);
    g.gain.linearRampToValueAtTime(0, t + 1.75);
    o.connect(g).connect(out(0.035, Math.random() * 1.4 - 0.7));
    o.start(t);
    o.stop(t + 1.8);
    return;
  }
  const d = out(0.03, Math.random() * 1.6 - 0.8),
    n = 1 + ((Math.random() * 4) | 0);
  for (let i = 0, at = t; i < n; i++, at += 0.13 + Math.random() * 0.22) {
    const o = tone('sine', 4200 + Math.random() * 500, at, 0.07, 1, d, 0.008);
    o.frequency.exponentialRampToValueAtTime(3000, at + 0.07);
  }
}
function frog(v) {
  const f = filter('bandpass', 700 + Math.random() * 900, 4),
    base = 90 + Math.random() * 60,
    n = 2 + ((Math.random() * 4) | 0);
  f.connect(out(v, Math.random() * 1.8 - 0.9));
  let t = ctx.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 6; k++) tone('sawtooth', base * (1 + k * 0.03), t + k * 0.028, 0.035, 0.9, f, 0.004);
    t += 0.3 + Math.random() * 0.04;
  }
}
export function footstep(kind) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime,
    wet = kind === 'water' || kind === 'paddy';
  if (kind === 'niji') {
    tone('sine', [784, 880, 1047, 1175, 1319, 1568][(Math.random() * 6) | 0], t, 0.5, 0.07, master, 0.004);
    return;
  }
  const [f, q, v, len] = wet
    ? [900, 1.2, 0.34, 0.22]
    : kind === 'wood'
      ? [260, 3, 0.8, 0.1]
      : kind === 'stone' || kind === 'road'
        ? [1500, 1, 0.16, 0.07]
        : [2600, 0.7, 0.1, 0.1];
  const s = noiseSrc(),
    fl = filter('bandpass', f * (0.85 + Math.random() * 0.3), q),
    g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (wet) fl.frequency.exponentialRampToValueAtTime(f * 2.4, t + len);
  s.connect(fl).connect(g).connect(master);
  s.start(t, Math.random() * 2);
  s.stop(t + len);
  if (kind === 'wood') tone('sine', 130, t, 0.09, 0.22, master);
}
function furin() {
  const d = out(0.05, 0.3),
    t = ctx.currentTime;
  for (const [f, v] of [
    [2650, 1],
    [5480, 0.4],
    [7900, 0.15]
  ])
    tone('sine', f, t, 1.8, v, d);
}
export function jingle() {
  if (!ctx) return;
  const d = out(0.16),
    t = ctx.currentTime + 0.1;
  [523, 659, 784, 1047, 988, 1319].forEach((f, i) => {
    tone('sine', f, t + i * 0.16, 1.3, 1, d);
    tone('sine', f * 2, t + i * 0.16, 0.5, 0.2, d);
  });
}
function eveningChime() {
  // 夕方5時のチャイム（オリジナルの短い曲）
  const d = out(0.07, -0.3),
    t = ctx.currentTime + 0.2;
  let b = 0;
  for (const [f, l] of [
    [392, 1],
    [440, 1],
    [523, 2],
    [587, 1],
    [523, 1],
    [440, 2],
    [392, 1],
    [523, 1],
    [659, 1],
    [587, 1],
    [523, 4]
  ]) {
    for (const [dl, v] of [
      [0, 1],
      [0.42, 0.3]
    ]) {
      tone('sine', f, t + b * 0.55 + dl, 1.9, v, d, 0.02);
      tone('triangle', f * 2, t + b * 0.55 + dl, 1, v * 0.25, d, 0.02);
    }
    b += l;
  }
}

/* ---------- 遊びの音 ---------- */
const now = () => ctx.currentTime,
  ready = () => ctx && ctx.state === 'running';
function hiss(type, f, q, vol, len, f2, at = 0, attack = 0.004) {
  const s = noiseSrc(),
    fl = filter(type, f, q),
    g = ctx.createGain(),
    t = now() + at;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(fl).connect(g).connect(master);
  s.start(t, Math.random() * 2);
  s.stop(t + len + 0.02);
}
const filter1 = (f, d) => {
  const n = filter('lowpass', f, 0.7);
  n.connect(d);
  return n;
};
// うなり声：のどを ふるわせる（27Hz）＋ 口の 形（2つの 共鳴）＋ ざらつき
function growl(p = 1, len = 2.4, v = 1, rough = 27) {
  const t = now(),
    g = ctx.createGain(),
    am = ctx.createGain(),
    lfo = ctx.createOscillator(),
    ld = ctx.createGain(),
    sh = ctx.createWaveShaper(),
    c = new Float32Array(257);
  for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 3);
  sh.curve = c;
  am.gain.value = 0.6;
  lfo.frequency.value = rough;
  lfo.frequency.linearRampToValueAtTime(rough * 0.7, t + len);
  ld.gain.value = 0.4;
  lfo.connect(ld).connect(am.gain);
  lfo.start(t);
  lfo.stop(t + len + 0.1);
  for (const [f, q, w, a] of [
    [330, 2.2, 1, 2.1],
    [1050, 3, 0.5, 1.5],
    [2500, 2, 0.16, 1.2]
  ]) {
    const b = filter('bandpass', f * p ** 0.5, q);
    b.frequency.linearRampToValueAtTime(f * a * p ** 0.5, t + len * 0.3);
    b.frequency.linearRampToValueAtTime(f * 0.75 * p ** 0.5, t + len);
    const k = ctx.createGain();
    k.gain.value = w;
    sh.connect(b).connect(k).connect(g);
  }
  for (const [k, w] of [
    [1, 0.5],
    [1.012, 0.4],
    [0.5, 0.5]
  ]) {
    const o = tone('sawtooth', 74 * p * k, t, len, w, am, 0.12);
    o.frequency.linearRampToValueAtTime(112 * p * k, t + len * 0.28);
    o.frequency.linearRampToValueAtTime(56 * p * k, t + len);
  }
  const n = noiseSrc(),
    ng = ctx.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime(0.35, t + 0.2);
  ng.gain.linearRampToValueAtTime(0, t + len);
  n.connect(ng).connect(am);
  n.start(t, Math.random());
  n.stop(t + len);
  am.connect(sh);
  g.gain.value = 0.55 * v;
  g.connect(master);
  hiss('lowpass', 130 * p, 1.6, 0.9 * v, len, 38, 0, 0.2);
}
// 「イカッ！」と しゃべる（母音の 口の 形を まねる）
function ika(v = 0.6, p = 1) {
  const t = now(),
    sy = (at, len, F, f0, f1) => {
      const o = ctx.createOscillator(),
        e = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * p, t + at);
      o.frequency.linearRampToValueAtTime(f1 * p, t + at + len);
      e.gain.setValueAtTime(0.0001, t + at);
      e.gain.linearRampToValueAtTime(v, t + at + 0.03);
      e.gain.setValueAtTime(v, t + at + len * 0.7);
      e.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      for (const [f, q, w] of F) {
        const b = filter('bandpass', f, q),
          k = ctx.createGain();
        k.gain.value = w;
        o.connect(b).connect(k).connect(e);
      }
      e.connect(master);
      o.start(t + at);
      o.stop(t + at + len + 0.02);
    };
  sy(
    0,
    0.2,
    [
      [290, 5, 1],
      [2300, 9, 0.7],
      [3000, 9, 0.4]
    ],
    150,
    170
  );
  hiss('bandpass', 1900, 2, 0.5 * v, 0.05, null, 0.24);
  sy(
    0.28,
    0.62,
    [
      [760, 5, 1.1],
      [1250, 7, 0.9],
      [2600, 8, 0.3]
    ],
    190,
    105
  );
}
const SFX = {
  ika: (v, p) => ika(v, p),
  growl: (p, l, v) => growl(p, l, v),
  kiin: (len = 3) => {
    const t = now();
    for (const [f, v] of [
      [5200, 0.05],
      [5231, 0.05],
      [7800, 0.025],
      [3900, 0.02]
    ])
      tone('sine', f, t, len, v, master, 0.06);
    hiss('highpass', 6500, 1, 0.07, len, null, 0, 0.1);
    for (let i = 0; i < 7; i++) tone('sine', 2600 + Math.random() * 3800, t + i * 0.09, 0.6, 0.03, master, 0.002);
  },
  heart: (k = 1) => {
    for (const [d, v] of [
      [0, 1],
      [0.2, 0.7]
    ]) {
      const t = now() + d,
        o = tone('sine', 74, t, 0.24, 0.75 * v * k, master, 0.008);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    }
  },
  hyudoro: () => {
    const t = now(),
      d = out(0.07),
      o = tone('sine', 620, t, 2.3, 1, d, 0.5),
      l = ctx.createOscillator(),
      lg = ctx.createGain();
    o.frequency.linearRampToValueAtTime(880, t + 0.9);
    o.frequency.linearRampToValueAtTime(540, t + 2.2);
    l.frequency.value = 6;
    lg.gain.value = 24;
    l.connect(lg).connect(o.frequency);
    l.start();
    l.stop(t + 2.4);
    hiss('bandpass', 1500, 4, 0.1, 2, 800, 0, 0.5);
    for (let i = 0; i < 16; i++) {
      const v = 0.12 + 0.3 * Math.sin((i / 16) * Math.PI),
        q = tone('sine', 92, t + 0.7 + i * 0.1, 0.22, v, master, 0.003);
      q.frequency.exponentialRampToValueAtTime(52, t + 0.8 + i * 0.1);
    }
  },
  whisper: () => {
    const d = out(0.5, Math.random() < 0.5 ? -0.95 : 0.95);
    for (let i = 0; i < 6; i++) {
      const s = noiseSrc(),
        b = filter('bandpass', [900, 2400, 1500, 3000][(Math.random() * 4) | 0], 5),
        g = ctx.createGain(),
        t = now() + i * 0.17;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.05);
      g.gain.linearRampToValueAtTime(0, t + 0.15);
      s.connect(b).connect(g).connect(d);
      s.start(t, Math.random());
      s.stop(t + 0.16);
    }
  },
  scare: () => {
    const t = now();
    for (const f of [233, 247, 349, 370, 932, 988]) {
      const o = tone('sawtooth', f, t, 1.5, 0.07, filter1(3800, master), 0.005);
      o.frequency.linearRampToValueAtTime(f * 1.05, t + 1.2);
    }
    hiss('highpass', 1800, 0.7, 0.5, 0.5);
    SFX.stomp(0.9);
  },
  knock: () => {
    for (const d of [0, 0.26, 0.52]) {
      hiss('lowpass', 420, 3, 1.1, 0.09, 160, d);
      tone('sine', 150, now() + d, 0.09, 0.3, master, 0.002);
    }
  },
  melon: (k = 1) => {
    const t = now(),
      o = tone('sine', 205 * k, t, 0.22, 0.7, master, 0.002);
    o.frequency.exponentialRampToValueAtTime(128 * k, t + 0.12);
    hiss('lowpass', 560, 2, 0.6, 0.07);
    hiss('bandpass', 1600, 2, 0.15, 0.03);
  },
  splat: () => {
    hiss('lowpass', 1500, 0.8, 0.8, 0.18, 260);
    hiss('bandpass', 2400, 0.7, 0.35, 0.3, 700, 0.03);
    for (let i = 0; i < 6; i++)
      hiss('bandpass', 700 + Math.random() * 1400, 4, 0.22, 0.05, null, 0.08 + Math.random() * 0.35);
  },
  cheer: (len = 1.8, k = 1) => {
    const t = now();
    for (const [f, q, v] of [
      [900, 1, 0.3],
      [1700, 1.2, 0.2],
      [3200, 1, 0.07]
    ])
      hiss('bandpass', f, q, v * k, len, f * 1.15, 0, 0.25);
    for (let i = 0; i < 12; i++) {
      const f = 220 + Math.random() * 420,
        o = tone(
          'sawtooth',
          f,
          t + Math.random() * 0.5,
          0.5 + Math.random() * 0.7,
          0.014 * k,
          filter1(1900, master),
          0.08
        );
      o.frequency.linearRampToValueAtTime(f * 1.35, t + 1);
    }
    for (let i = 0; i < 26 * len; i++)
      hiss('bandpass', 1100 + Math.random() * 900, 1.4, 0.13 * k, 0.05, null, Math.random() * len);
  },
  boo: () => {
    const t = now();
    for (let i = 0; i < 9; i++) {
      const f = 120 + Math.random() * 90,
        o = tone('sawtooth', f, t + Math.random() * 0.3, 1.5, 0.05, filter1(520, master), 0.2);
      o.frequency.linearRampToValueAtTime(f * 0.82, t + 1.6);
    }
  },
  mic: () => {
    const o = tone('sine', 1900, now(), 0.9, 0.05, master, 0.25);
    o.frequency.linearRampToValueAtTime(2150, now() + 0.8);
    hiss('bandpass', 400, 2, 0.3, 0.08, null, 0.95);
    hiss('bandpass', 400, 2, 0.3, 0.08, null, 1.12);
  },
  // とおくの 空で 星が ひかる：キラーン
  kira: () => {
    [3136, 4186, 5274, 6272].forEach((f, i) => tone('sine', f, now() + i * 0.045, 1.3, 0.07 - i * 0.01, master, 0.002));
    tone('triangle', 2093, now(), 0.5, 0.05, master, 0.002);
  },
  // ボウリングの ピンが たおれる：パッカーン
  pin: () => {
    for (let i = 0; i < 11; i++) {
      const t = now() + (i ? 0.03 + Math.random() * 0.42 : 0),
        f = 620 + Math.random() * 900;
      tone('triangle', f, t, 0.09, i ? 0.13 : 0.3, master, 0.001);
      tone('square', f * 2.7, t, 0.03, 0.03, master, 0.001);
    }
    hiss('bandpass', 1500, 1.2, 0.5, 0.16);
    hiss('lowpass', 240, 1, 0.8, 0.3);
  },
  // とんで いく：ヒューーッ
  // 大きな 虫の 羽音
  buun: () => {
    for (const f of [84, 127]) {
      const o = tone('sawtooth', f, now(), 0.62, 0.05, filter1(900, master), 0.06);
      o.frequency.linearRampToValueAtTime(f * (1.05 + Math.random() * 0.12), now() + 0.6);
    }
  },
  // カモメ：ミャア、ミャア
  kamome: () => {
    const n = 2 + ((Math.random() * 3) | 0),
      v = 0.02 + Math.random() * 0.03;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.34,
        o = tone('sawtooth', 980, t, 0.3, v, filter1(2600, master), 0.03);
      o.frequency.linearRampToValueAtTime(1480, t + 0.07);
      o.frequency.exponentialRampToValueAtTime(820, t + 0.3);
    }
  },
  // 海や 谷に むかって さけぶ：こだまが かえる
  sakebi: () => {
    for (const [d, v] of [
      [0, 0.13],
      [0.75, 0.04],
      [1.4, 0.015]
    ]) {
      const t = now() + d,
        o = tone('sawtooth', 330, t, 0.95, v, filter1(1500, master), 0.05);
      o.frequency.linearRampToValueAtTime(470, t + 0.15);
      o.frequency.linearRampToValueAtTime(430, t + 0.9);
    }
  },
  hyu: () => {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = now();
    o.type = 'sine';
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(2600, t + 1.5);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.55);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 1.6);
  },
  star: (n = 9) => {
    for (let i = 0; i < n; i++)
      tone(
        'sine',
        [1568, 1760, 2093, 2349, 2637, 3136, 3520][(i * 2) % 7] * (i > 6 ? 1.5 : 1),
        now() + i * 0.06,
        0.7,
        0.045,
        master,
        0.002
      );
  },
  moo: () => {
    const t = now(),
      b = filter('bandpass', 420, 2),
      g = out(0.5);
    b.connect(g);
    b.frequency.linearRampToValueAtTime(760, t + 0.7);
    b.frequency.linearRampToValueAtTime(380, t + 1.5);
    for (const k of [1, 1.01]) {
      const o = tone('sawtooth', 132 * k, t, 1.6, 0.4, b, 0.15);
      o.frequency.linearRampToValueAtTime(165 * k, t + 0.6);
      o.frequency.linearRampToValueAtTime(112 * k, t + 1.5);
    }
  },
  roll: () => {
    for (let i = 0; i < 22; i++) {
      hiss('highpass', 1600, 0.7, 0.07 + i * 0.008, 0.06, null, i * 0.065);
      tone('triangle', 200, now() + i * 0.065, 0.05, 0.05 + i * 0.005, master, 0.001);
    }
  },
  steps: (k = 1, n = 4, gap = 0.55) => {
    for (let i = 0; i < n; i++) {
      hiss('bandpass', 1500, 1, (0.2 + i * 0.05) * k, 0.07, null, i * gap);
      hiss('lowpass', 300, 1, (0.3 + i * 0.06) * k, 0.08, null, i * gap);
    }
  },
  splash: () => {
    hiss('bandpass', 700, 0.8, 0.5, 0.5, 2600);
    hiss('lowpass', 500, 1, 0.5, 0.3);
  },
  bigsplash: () => {
    hiss('lowpass', 900, 0.7, 0.9, 0.9, 300);
    hiss('bandpass', 1500, 0.6, 0.5, 1.3, 4000, 0.05);
  },
  plip: (k = 1) => {
    const o = tone('sine', 500 * k, now(), 0.12, 0.16, master);
    o.frequency.exponentialRampToValueAtTime(1300 * k, now() + 0.1);
    hiss('bandpass', 2400, 1, 0.12, 0.12);
  },
  swish: () => hiss('bandpass', 700, 1.2, 0.22, 0.22, 2600, 0, 0.06),
  caught: () => [784, 988, 1319].forEach((f, i) => tone('triangle', f, now() + i * 0.08, 0.35, 0.1, master)),
  miss: () => [330, 262].forEach((f, i) => tone('triangle', f, now() + i * 0.14, 0.25, 0.07, master)),
  bite: () => {
    tone('square', 880, now(), 0.08, 0.05, master);
    tone('square', 1175, now() + 0.09, 0.12, 0.05, master);
  },
  bell: () => {
    for (let i = 0; i < 9; i++)
      for (const f of [1850, 2470, 3300, 4120])
        tone(
          'sine',
          f * (1 + Math.random() * 0.03),
          now() + i * 0.09 + Math.random() * 0.03,
          0.3,
          0.045 * (1 - i * 0.08),
          master
        );
    hiss('bandpass', 3200, 2, 0.1, 0.8);
  },
  clap: () => {
    for (const t of [0, 0.5]) {
      hiss('bandpass', 1300, 1.3, 0.8, 0.12, null, t);
      hiss('highpass', 2600, 0.7, 0.25, 0.05, null, t);
    }
  },
  can: () => {
    hiss('lowpass', 300, 2, 0.8, 0.15);
    hiss('bandpass', 1500, 3, 0.3, 0.12, null, 0.12);
    tone('square', 210, now() + 0.1, 0.1, 0.06, master);
  },
  pop: () => {
    tone('sine', 900, now(), 0.06, 0.2, master);
    hiss('highpass', 5000, 0.7, 0.12, 0.7, null, 0.05);
  },
  coin: () => [2100, 2800].forEach((f, i) => tone('sine', f, now() + i * 0.07, 0.25, 0.07, master)),
  pump: () => {
    tone('sawtooth', 95, now(), 0.16, 0.05, master);
    hiss('bandpass', 420, 4, 0.3, 0.3);
    hiss('bandpass', 1700, 0.8, 0.3, 0.9, 900, 0.22, 0.1);
  },
  creak: () => {
    const o = tone('sawtooth', 260, now(), 0.3, 0.018, master, 0.08);
    o.frequency.linearRampToValueAtTime(330, now() + 0.3);
  },
  /* 肝だめしの 林 */
  denwa: (k = 1) => {
    // 黒電話の ベル：リーン、リーン
    for (const s of [0, 1.05])
      for (let i = 0; i < 15; i++)
        for (const f of [1180, 1490]) tone('sine', f, now() + s + i * 0.05, 0.16, 0.045 * k, out(0.35), 0.002);
  },
  kishimi: (k = 1) => {
    const o = tone('sawtooth', 340, now(), 0.5, 0.02 * k, out(0.5), 0.1);
    o.frequency.linearRampToValueAtTime(420, now() + 0.22);
    o.frequency.linearRampToValueAtTime(300, now() + 0.5);
  },
  warai: () => {
    // とおくで こどもが くすくす
    const d = out(0.6, Math.random() < 0.5 ? -0.8 : 0.8);
    for (let i = 0; i < 6; i++) {
      const t = now() + i * 0.15 + (i > 2 ? 0.16 : 0),
        o = tone('triangle', 980 - i * 34, t, 0.1, 0.05, d, 0.01);
      o.frequency.linearRampToValueAtTime(790 - i * 30, t + 0.1);
      hiss('bandpass', 2600, 3, 0.05, 0.07, null, i * 0.15 + (i > 2 ? 0.16 : 0));
    }
  },
  mari: () => {
    for (const [t, v] of [
      [0, 0.5],
      [0.34, 0.36],
      [0.6, 0.24],
      [0.8, 0.15]
    ])
      tone('sine', 150, now() + t, 0.1, v, master, 0.002).frequency.linearRampToValueAtTime(95, now() + t + 0.1);
  },
  petari: () => {
    hiss('lowpass', 700, 1.2, 0.5, 0.06, 240);
    hiss('bandpass', 2100, 2, 0.08, 0.05);
  },
  kinzoku: () => {
    for (const f of [212, 447, 633]) tone('sine', f, now(), 2.6, 0.05, out(0.5), 0.01);
  },
  bikebell: () => {
    for (let i = 0; i < 6; i++) tone('sine', i % 2 ? 2350 : 2790, now() + i * 0.055, 0.3, 0.07, master);
  },
  spit: () => {
    hiss('bandpass', 1900, 2, 0.4, 0.07);
    tone('sine', 420, now(), 0.05, 0.1, master);
  },
  spark: () =>
    hiss('highpass', 3500 + Math.random() * 3000, 1, 0.08 + Math.random() * 0.07, 0.03 + Math.random() * 0.03),
  whistle: () => {
    const o = tone('sine', 700, now(), 1.4, 0.025, master, 0.2);
    o.frequency.linearRampToValueAtTime(2100, now() + 1.3);
  },
  boom: (d = 1) => {
    const t = now(),
      o = tone('sine', 110, t, 1.1, 0.8 * d, master, 0.003);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    hiss('lowpass', 210, 1, 1.2 * d, 1.5, 45);
    hiss('lowpass', 1400, 0.6, 0.5 * d, 0.22, 180);
    hiss('bandpass', 2900, 0.7, 0.09 * d, 1.4, 700, 0.05, 0.05);
    if (d > 0.6)
      for (let i = 0; i < 6; i++)
        hiss('bandpass', 900 + Math.random() * 2600, 3, 0.1 * d, 0.05, null, 0.25 + Math.random() * 0.9);
  },
  thunder: () => {
    for (let i = 0; i < 5; i++)
      hiss('bandpass', 1500 + Math.random() * 2500, 0.6, 0.32, 0.09, 500, i * 0.05 + Math.random() * 0.03);
    hiss('lowpass', 190, 0.8, 1.2, 1.1, 60, 0.12, 0.04);
    for (let i = 0; i < 6; i++)
      hiss(
        'lowpass',
        90 + Math.random() * 90,
        0.9,
        0.8 - i * 0.1,
        0.9,
        42,
        0.5 + i * 0.38 + Math.random() * 0.25,
        0.18
      );
  },
  tick: () => [1180, 1570].forEach((f, i) => tone('sine', f, now() + i * 0.055, 0.1, 0.045, master)),
  blip: (p = 1, d = 0) => {
    if (d > 40) return;
    const v = 0.05 / (1 + d * 0.08);
    for (let i = 0; i < 4; i++) {
      const o = tone('triangle', (230 + Math.random() * 90) * p, now() + i * 0.075, 0.07, v, master, 0.008);
      o.frequency.linearRampToValueAtTime((250 + Math.random() * 70) * p, now() + i * 0.075 + 0.06);
    }
  },
  pato: (v = 1) => {
    for (const k of [1, 1.004]) {
      const t = now(),
        o = tone('triangle', 640 * k, t, 2.4, 0.045 * v, filter1(1900, master), 0.25);
      for (let i = 0; i < 3; i++) {
        o.frequency.linearRampToValueAtTime(960 * k, t + 0.4 + i * 0.8);
        o.frequency.linearRampToValueAtTime(640 * k, t + 0.8 + i * 0.8);
      }
    }
  },
  siren: () => {
    const d = out(0.05, -0.2);
    for (const [i, f] of [440, 554, 659, 880].entries())
      for (const [dl, v] of [
        [0, 1],
        [0.38, 0.35]
      ])
        tone('sine', f, now() + i * 0.42 + dl, 1.2, v, d, 0.02);
    for (const dl of [0, 0.5]) {
      const o = tone('sawtooth', 210, now() + 2 + dl, 4.2, dl ? 0.1 : 0.3, filter1(900, d), 0.5);
      o.frequency.linearRampToValueAtTime(520, now() + 3.6 + dl);
      o.frequency.linearRampToValueAtTime(200, now() + 6 + dl);
    }
  },
  hansho: () => {
    for (let i = 0; i < 6; i++)
      for (const [f, v, l] of [
        [880, 0.1, 1.4],
        [1330, 0.07, 0.9],
        [2210, 0.05, 0.5],
        [3170, 0.03, 0.3]
      ])
        tone('sine', f * (1 + Math.random() * 0.004), now() + i * 0.42, l, v, master, 0.002);
  },
  horn: () => {
    for (const f of [415, 520])
      for (const t of [0, 0.22]) tone('square', f, now() + t, t ? 0.32 : 0.14, 0.022, filter1(1600, master), 0.01);
  },
  mortar: () => {
    hiss('lowpass', 240, 1, 1.1, 0.5, 60);
    hiss('bandpass', 900, 0.8, 0.35, 0.25, 300);
    const o = tone('sine', 420, now() + 0.1, 0.9, 0.03, master, 0.05);
    o.frequency.linearRampToValueAtTime(1500, now() + 0.9);
  },
  launch: () => hiss('bandpass', 1400, 0.9, 0.22, 0.5, 5200, 0, 0.03),
  jet: () => hiss('bandpass', 1700, 0.5, 0.35, 1.2, 2600, 0, 0.12),
  stomp: (k = 1) => {
    const t = now(),
      o = tone('sine', 82, t, 0.8, 0.75 * k, master, 0.003);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.35);
    hiss('lowpass', 120, 1.3, 1.5 * k, 1, 34);
    hiss('lowpass', 700, 0.7, 0.4 * k, 0.18, 120);
    if (k > 0.5) hiss('bandpass', 1700, 0.6, 0.09 * k, 0.8, 500, 0.08, 0.04);
  },
  giant: (p = 1) => {
    const f = filter('bandpass', 420 * p, 1.6),
      g = out(0.5);
    f.connect(g);
    f.frequency.linearRampToValueAtTime(760 * p, now() + 0.5);
    f.frequency.linearRampToValueAtTime(300 * p, now() + 1.5);
    for (const k of [1, 1.013, 0.5]) {
      const o = tone('sawtooth', 72 * p * k, now(), 1.7, 0.4, f, 0.15);
      o.frequency.linearRampToValueAtTime(98 * p * k, now() + 0.5);
      o.frequency.linearRampToValueAtTime(58 * p * k, now() + 1.6);
    }
  },
  eat: () => {
    for (let i = 0; i < 5; i++) hiss('lowpass', 520, 2, 0.5, 0.12, 200, i * 0.32);
  },
  ufo: (sec = 2) => {
    const d = out(0.045),
      o = tone('sine', 620, now(), sec, 1, d, 0.3),
      l = ctx.createOscillator(),
      lg = ctx.createGain();
    l.frequency.value = 7;
    lg.gain.value = 140;
    l.connect(lg).connect(o.frequency);
    l.start();
    l.stop(now() + sec);
  },
  zap: () => {
    const o = tone('square', 1500, now(), 0.3, 0.03, master);
    o.frequency.exponentialRampToValueAtTime(260, now() + 0.28);
  },
  fall: () => {
    const o = tone('triangle', 1500, now(), 1.3, 0.08, master, 0.02);
    o.frequency.exponentialRampToValueAtTime(180, now() + 1.25);
  },
  laser: () => {
    for (const [f, v] of [
      [110, 0.22],
      [221, 0.12],
      [880, 0.04]
    ]) {
      const o = tone('sawtooth', f * 0.6, now(), 2.3, v, filter1(2600, master), 0.3);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, now() + 0.5);
    }
    hiss('bandpass', 3000, 0.7, 0.3, 2, 900, 0.3, 0.1);
  },
  taiko: (k = 1) => {
    const t = now(),
      o = tone('sine', 138, t, 0.62, 0.85 * k, master, 0.002),
      q = tone('sine', 205, t, 0.22, 0.2 * k, master, 0.002);
    o.frequency.exponentialRampToValueAtTime(56, t + 0.12);
    q.frequency.exponentialRampToValueAtTime(110, t + 0.1);
    hiss('lowpass', 620, 1, 0.7 * k, 0.07);
    hiss('bandpass', 2300, 1.4, 0.14 * k, 0.03);
  },
  march: () => {
    for (let i = 0; i < 6; i++) later((i * 980 + 100) / 1000, () => ready() && SFX.taiko(i % 2 ? 0.7 : 1));
  },
  omen: () => {
    const g = out(0.4);
    for (const [f, v] of [
      [41, 0.7],
      [61.7, 0.4],
      [58.3, 0.4],
      [87.5, 0.12]
    ]) {
      const o = tone('sawtooth', f, now(), 7, v, filter1(260, g), 3);
      o.frequency.linearRampToValueAtTime(f * 0.94, now() + 6.5);
    }
    hiss('lowpass', 80, 1, 1, 5, 40, 1.5, 2);
  },
  alarm: () => {
    const g = out(0.09);
    for (let k = 0; k < 2; k++)
      for (const d of [0, 1.006]) {
        const o = tone('sawtooth', 200 * (d || 1), now() + k * 4.4, 4.3, 0.8, filter1(1100, g), 0.3);
        o.frequency.linearRampToValueAtTime(620 * (d || 1), now() + k * 4.4 + 1.5);
        o.frequency.setValueAtTime(620 * (d || 1), now() + k * 4.4 + 2.6);
        o.frequency.linearRampToValueAtTime(190, now() + k * 4.4 + 4.2);
      }
    hiss('lowpass', 90, 1.2, 1.4, 2, 30);
  },
  roar: (k = 'giant') => {
    (
      ({
        alien: () => {
          SFX.ufo(2.4);
          growl(2.3, 2, 0.3, 46);
        },
        tanabata: () => {
          SFX.star(14);
          for (const [i, f] of [294, 370, 440, 587].entries()) {
            const o = tone('sawtooth', f, now() + i * 0.07, 2.4, 0.05, filter1(1500, master), 0.5);
            o.detune.value = 6;
          }
        },
        suika: () => {
          ika(0.8);
          growl(0.9, 1.5, 0.5);
        },
        ryu: () => {
          growl(0.62, 3, 1, 21);
          const o = tone('sawtooth', 300, now() + 0.2, 2.2, 0.1, filter1(2400, master), 0.3);
          o.frequency.linearRampToValueAtTime(980, now() + 1);
          o.frequency.linearRampToValueAtTime(420, now() + 2.3);
          SFX.thunder();
        },
        raibo: () => {
          growl(1.05, 2.6, 0.9, 30);
          for (const [f, d] of [
            [430, 0],
            [437, 9]
          ]) {
            const o = tone('sawtooth', f, now() + 0.15, 1.9, 0.07, filter1(2100, master), 0.2);
            o.detune.value = d;
            o.frequency.linearRampToValueAtTime(760, now() + 0.8);
            o.frequency.linearRampToValueAtTime(350, now() + 1.9);
          }
          SFX.thunder();
        }
      })[k] ||
      (() => growl({ giant: 0.8, kaiju: 0.58, dokuro: 1.15, tako: 0.5 }[k] || 1, 2.4, 1, k === 'dokuro' ? 16 : 27))
    )();
  },
  // ダークマター：すいこむ ような 低い 音
  yami: () => {
    for (const f of [41, 61.7]) {
      const o = tone('sawtooth', f, now(), 2.6, 0.24, filter1(220, master), 0.6);
      o.frequency.exponentialRampToValueAtTime(f * 1.9, now() + 2.5);
    }
    hiss('bandpass', 300, 2, 0.5, 2.4, 1500, 0, 1.2);
  },
  gather: () => {
    for (let i = 0; i < 14; i++) {
      const o = tone('triangle', 160 + i * 42, now() + i * 0.14, 0.3, 0.05, master);
      o.frequency.linearRampToValueAtTime(200 + i * 46, now() + i * 0.14 + 0.2);
    }
  },
  homerun: () => {
    tone('triangle', 1650, now(), 0.4, 0.3, master, 0.001);
    tone('square', 820, now(), 0.12, 0.08, master, 0.001);
    hiss('bandpass', 2600, 2, 0.7, 0.08);
  },
  stamp: () => {
    hiss('lowpass', 300, 1.5, 1, 0.12);
    tone('sine', 120, now(), 0.15, 0.4, master);
  },
  page: () => hiss('bandpass', 2600, 0.7, 0.18, 0.22, 1200, 0, 0.05),
  door: () => {
    hiss('bandpass', 420, 2, 0.5, 0.22, 260, 0, 0.03);
    hiss('lowpass', 260, 1.5, 0.9, 0.12, null, 0.2);
  },
  chime: () =>
    [
      [988, 0],
      [784, 0.22],
      [587, 0.44],
      [784, 0.7],
      [880, 0.9],
      [587, 1.1]
    ].forEach(([f, t]) => tone('triangle', f, now() + t, 0.5, 0.05, master)),
  kan: (k = 1) => {
    tone('triangle', 740, now(), 0.5, 0.09 * k, master, 0.002);
    tone('sine', 1480, now(), 0.3, 0.05 * k, master, 0.002);
  },
  doorbell: () =>
    [0, 0.32].forEach(t => {
      tone('sine', 1318, now() + t, 0.5, 0.07, master);
      tone('sine', 1046, now() + t + 0.14, 0.5, 0.06, master);
      hiss('bandpass', 1800, 0.8, 0.1, 0.6, 700, 0.3);
    }),
  hassha: () =>
    [784, 988, 1175, 1568, 1175, 988].forEach((f, i) => tone('sine', f, now() + i * 0.17, 0.9, 0.06, master, 0.01)),
  engine: () => {
    const o = tone('sawtooth', 50, now(), 1.1, 0.12, filter1(500, master), 0.05);
    o.frequency.linearRampToValueAtTime(110, now() + 0.35);
    o.frequency.linearRampToValueAtTime(62, now() + 1);
    hiss('lowpass', 300, 1, 0.4, 0.5);
  },
  skid: () => hiss('bandpass', 2300, 5, 0.12, 0.25, 1900, 0, 0.03),
  crash: (k = 1) => {
    hiss('lowpass', 500, 1, 1 * k, 0.35, 120);
    hiss('bandpass', 2600, 1.5, 0.3 * k, 0.2);
  },
  hit: (k = 1) => {
    const r = 0.88 + Math.random() * 0.26,
      t = now();
    hiss('lowpass', 1100 * r, 1.1, 0.85 * k, 0.09, 180);
    const o = tone('sine', 210 * r, t, 0.13, 0.42 * k, master, 0.001);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.1);
    hiss('bandpass', 3000 * r, 1.2, 0.3 * k, 0.035);
  },
  bighit: () => {
    const r = 0.92 + Math.random() * 0.16,
      t = now(),
      o = tone('sine', 170 * r, t, 0.5, 0.95, master, 0.001);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    hiss('lowpass', 800 * r, 1, 1.4, 0.24, 80);
    hiss('bandpass', 2600 * r, 0.9, 0.55, 0.07);
    hiss('highpass', 5200, 0.7, 0.12, 0.3, null, 0.02, 0.01);
  },
  slash: () => hiss('bandpass', 2200, 1.4, 0.3, 0.16, 6500, 0, 0.02),
  // 小さな 犬：キャン！
  kyan: () => {
    const t = now(),
      o = tone('sawtooth', 820, t, 0.11, 0.07, filter1(2600, master), 0.004);
    o.frequency.linearRampToValueAtTime(1350, t + 0.03);
    o.frequency.linearRampToValueAtTime(700, t + 0.1);
  },
  // ハリセン：パァン！
  harisen: () => {
    hiss('bandpass', 900, 0.9, 0.3, 0.12, 2400, 0, 0.03);
    hiss('bandpass', 2100, 0.7, 1.1, 0.07, 900, 0.1);
    hiss('highpass', 4200, 0.7, 0.35, 0.14, null, 0.1, 0.002);
  },
  // チェーンソー：ブイイン
  chainsaw: () => {
    const t = now();
    for (const [f, v] of [
      [92, 0.11],
      [139, 0.07]
    ]) {
      const o = tone('sawtooth', f, t, 0.42, v, filter1(1700, master), 0.02);
      o.frequency.linearRampToValueAtTime(f * 2.1, t + 0.16);
      o.frequency.linearRampToValueAtTime(f * 1.5, t + 0.4);
    }
    hiss('bandpass', 3000, 2.2, 0.16, 0.34, 4200, 0, 0.03);
  },
  // 炎の 竜
  ryuken: () => {
    hiss('lowpass', 500, 1, 0.9, 0.5, 2600, 0, 0.06);
    const o = tone('sawtooth', 130, now(), 0.6, 0.08, filter1(900, master), 0.04);
    o.frequency.linearRampToValueAtTime(64, now() + 0.55);
    hiss('bandpass', 2200, 1.4, 0.3, 0.16, 6500, 0, 0.02);
  },
  gun: (k = 1) => {
    const o = tone('square', 1300 * k, now(), 0.12, 0.05, master, 0.001);
    o.frequency.exponentialRampToValueAtTime(320 * k, now() + 0.11);
    hiss('bandpass', 3800, 1, 0.12, 0.07);
  },
  gatling: () => {
    for (let i = 0; i < 4; i++) hiss('lowpass', 1500, 1, 0.22, 0.05, 300, i * 0.05);
  },
  hurt: () => {
    tone('sawtooth', 210, now(), 0.22, 0.1, filter1(900, master), 0.005).frequency.linearRampToValueAtTime(
      90,
      now() + 0.2
    );
    hiss('lowpass', 420, 1, 0.9, 0.18, 90);
  },
  just: () => {
    const o = tone('sine', 400, now(), 0.8, 0.12, master, 0.01);
    o.frequency.exponentialRampToValueAtTime(1900, now() + 0.12);
    hiss('bandpass', 5200, 3, 0.16, 0.6, 1200);
  },
  dash: () => hiss('bandpass', 900, 0.9, 0.35, 0.3, 3600, 0, 0.03),
  rail: () => {
    hiss('bandpass', 2600, 0.8, 0.5, 0.5, 500);
    const o = tone('sawtooth', 2400, now(), 0.5, 0.07, master, 0.002);
    o.frequency.exponentialRampToValueAtTime(140, now() + 0.45);
  },
  charge: () => {
    const o = tone('sine', 220, now(), 0.8, 0.07, master, 0.3);
    o.frequency.exponentialRampToValueAtTime(1500, now() + 0.75);
  },
  count: () => tone('square', 660, now(), 0.14, 0.05, master),
  start: () => {
    tone('square', 1320, now(), 0.5, 0.06, master);
    tone('square', 990, now(), 0.5, 0.04, master);
  },
  ok: () => [880, 1320].forEach((f, i) => tone('triangle', f, now() + i * 0.07, 0.2, 0.1, master)),
  ng: () => [200, 160].forEach((f, i) => tone('square', f, now() + i * 0.1, 0.16, 0.06, master)),
  medal: () =>
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
      tone('triangle', f, now() + i * 0.1, 0.5, 0.12, master);
      tone('sine', f / 2, now() + i * 0.1, 0.4, 0.08, master);
    }),
  lose: () => [392, 370, 349, 294].forEach((f, i) => tone('triangle', f, now() + i * 0.28, 0.6, 0.1, master)),
  yen: () => [1568, 2093, 2637].forEach((f, i) => tone('sine', f, now() + i * 0.06, 0.3, 0.07, master)),
  heal: () => [659, 880, 1109].forEach((f, i) => tone('sine', f, now() + i * 0.1, 0.6, 0.07, master)),
  down: () => {
    const o = tone('sawtooth', 330, now(), 1.4, 0.1, filter1(1200, master), 0.01);
    o.frequency.exponentialRampToValueAtTime(55, now() + 1.3);
    hiss('lowpass', 200, 1, 1, 0.8, 50, 0.2);
  },
  snore: () => hiss('lowpass', 300, 5, 0.5, 1.4, 160, 0, 0.7),
  shower: () => hiss('bandpass', 2600, 0.5, 0.3, 2.4, 2200, 0, 0.3),
  tv: () => {
    for (let i = 0; i < 9; i++) tone('triangle', 260 + Math.random() * 260, now() + i * 0.12, 0.1, 0.03, master);
  },
  whistle2: () => {
    for (const t of [0, 0.16]) {
      const o = tone('square', 2350, now() + t, t ? 0.5 : 0.1, 0.05, master, 0.005);
      o.frequency.setValueAtTime(2420, now() + t + 0.05);
    }
  },
  cat: () => {
    const o = tone('sawtooth', 620, now(), 0.55, 0.07, filter1(1700, master), 0.06);
    o.frequency.linearRampToValueAtTime(900, now() + 0.2);
    o.frequency.linearRampToValueAtTime(560, now() + 0.5);
  },
  wind: () => hiss('lowpass', 420, 0.7, 0.5, 3.2, 900),
  note: f => {
    tone('sine', f, now(), 0.7, 0.12, master, 0.004);
    tone('triangle', f * 2, now(), 0.35, 0.03, master, 0.004);
  },
  land: () => hiss('lowpass', 240, 1, 0.4, 0.12),
  hop: () => hiss('bandpass', 500, 1, 0.1, 0.09)
};
export const sfx = (n, ...a) => {
  if (ready()) SFX[n](...a);
};

let clock = 0,
  nearCar = () => [1e9, 0, 0];
export const setCarSource = f => {
  nearCar = f;
};
export function updateAudio(dt, p) {
  if (!ctx || ctx.state !== 'running') return;
  clock += dt;
  const dry = 1 - weather.rain;
  const due = (k, a, b) => {
    if (next[k] === undefined) next[k] = clock + Math.random() * a;
    if (clock < next[k]) return false;
    next[k] = clock + a + Math.random() * (b - a);
    return true;
  };
  const inn = p.x > 900,
    fall = inn ? 0 : clamp(1 - Math.hypot(p.x - 175, p.z + 238) / 62),
    river = inn ? 0 : Math.max(clamp(1 - riverDist(p.x, p.z) / 48), fall * 1.5),
    wood = inn ? 0.18 : 0.45 + 0.55 * clamp((wild(p.x, p.z) + 60) / 70),
    woods = inn ? 0 : clamp((wild(p.x, p.z) + 25) / 35),
    field = inn ? 0.1 : p.z > 90 || pondR(p.x, p.z) < 2 ? 1 : 0.35,
    gran = PLACE.home;
  if (due('bed', 0.25, 0.25)) {
    const [cd, cv, tr] = nearCar(),
      cg = clamp(1 - cd / 45) ** 2 * (0.25 + cv);
    setBed(beds.car, tr ? 0 : cg * 0.5);
    setBed(beds.car2, (tr ? 0.9 : 0.25) * cg);
    setBed(beds.rain, weather.rain * 0.2);
    setBed(beds.rain2, weather.rain * 0.25);
    // 町の外の 場所：波の 音は 寄せたり 返したり、高い ところは 風が 強い
    const D = tabi.d,
      sea = D?.sea ? D.sea(p.x - D.x, p.z) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * 0.72)) ** 2) : 0;
    setBed(beds.river, river * river * 0.26 + sea * 0.3);
    setBed(beds.river2, river * river * 0.07 + fall * fall * 0.1 + sea * 0.06);
    setBed(beds.wind, (0.07 + 0.04 * Math.sin(clock * 0.3)) * (D?.wind ?? 1));
    setBed(beds.dread, tension.v * 1.1 + still.v * 0.16);
    setBed(beds.dread2, tension.v * 0.35);
    setBed(beds.leaf, inn ? 0 : 0.012 + 0.02 * clamp(wood) * (0.5 + 0.5 * Math.sin(clock * 0.17)));
    send.gain.setTargetAtTime(inn ? 0.05 : 0.16, ctx.currentTime, 0.3);
    // 鳴きつづける 声は 山の 中だけ。波の ように 大きく なったり、だまったり
    setBed(
      beds.cicada,
      (1 - tension.v) * dry * time.noon * woods * 0.17 * semi.bed * Math.max(0, Math.sin(clock * 0.11) + 0.25)
    );
    const field0 = D?.quiet ? 0 : 1; // 虫の いない 場所
    setBed(
      beds.cricket,
      field0 * (1 - tension.v) * (1 - still.v) * time.night * 0.22 * (0.55 + 0.45 * Math.sin(clock * 2.1))
    );
    setBed(
      beds.suzu,
      field0 * (1 - tension.v) * (1 - still.v) * time.night * 0.2 * Math.max(0, Math.sin(clock * 0.9)) ** 2
    );
    for (const c of calls) place(c, p);
  }
  updateMusic(dt);
  if (tension.v > 0.3 || still.v > 0.4 || tabi.d?.quiet) return;
  const h = time.hour;
  if (dry > 0.5 && time.noon > 0.4 && due('min', 4 * semi.gap, 12 * semi.gap))
    call('min', p, 0.5 * (0.55 + 0.45 * wood));
  if (dry > 0.5 && h > 14.5 && h < 17.6 && due('tsu', 9 * semi.gap, 22 * semi.gap))
    call('tsuku', p, 0.42 * (0.5 + 0.5 * wood), 40);
  if (dry > 0.5 && Math.max(time.evening, time.morning * 0.5) > 0.3 && due('hig', 2.5 * semi.gap, 7 * semi.gap))
    call('kana', p, 0.34 * Math.max(time.evening, 0.5) * (0.5 + wood * 0.5), 62);
  if (dry > 0.5 && !inn && time.noon + time.morning > 0.5 && due('bird', 9, 30)) bird();
  if (time.night + time.evening * 0.4 > 0.3 && due('frog', 0.25, 1.3)) frog(0.13 * field * Math.max(time.night, 0.4));
  if (Math.hypot(p.x - gran.x, p.z - gran.z) < 22 && due('furin', 2, 6)) furin();
  if (time.hour > 17 && time.hour < 17.3) {
    if (!chimeDone) {
      chimeDone = true;
      eveningChime();
    }
  } else chimeDone = false;
}
export const sfxNames = () => Object.keys(SFX); // 点検用
export const levels = () => [mus, master].map(g => g.gain.value); // 点検用：音楽と 効果音の 大きさ
