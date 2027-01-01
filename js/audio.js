// すべての音をその場で作る（Web Audio）
import { time, weather } from './daynight.js';
import { riverDist, pondR, PLACE, clamp, wild } from './terrain.js';

export const tension = { v: 0, buzz: 0 };      // 襲来のときの張りつめた空気
let ctx, master, noiseBuf, beds = {}, muted = false, next = {}, chimeDone = false;
try { muted = localStorage.getItem('natsu-mute') === '1'; } catch { /* 保存できない環境 */ }
export const isMuted = () => muted;
export const audioState = () => ctx?.state;

export function startAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 2.4; 
    const soft = ctx.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, m = Math.abs(x); cv[i] = Math.sign(x) * (m < .6 ? m : .6 + .34 * Math.tanh((m - .6) / .34)); }
    const pre = ctx.createGain(); pre.gain.value = .5; soft.curve = cv;      // 音割れどめ（.94 より上へは行かない）
    master.connect(comp).connect(pre).connect(soft).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    beds.river = bed('lowpass', 850, .6); beds.river2 = bed('bandpass', 2300, .7); beds.wind = bed('lowpass', 260, .5);
    beds.cicada = bed('bandpass', 5200, 5, 62, .5);          // アブラゼミ（ジー）
    beds.minmin = bed('bandpass', 3900, 9, 105, .6);         // ミンミンゼミ（ふくらみは後で付ける）
    beds.rain = bed('bandpass', 3000, .35); beds.rain2 = bed('lowpass', 700, .5);
    beds.car = bed('lowpass', 170, 1.2); beds.car2 = bed('bandpass', 95, 5, 24, .5);
    beds.dread = bed('lowpass', 62, 6, .7, .5); beds.dread2 = bed('bandpass', 140, 14, .23, .8); beds.buzz = bed('bandpass', 210, 7, 118, .7);
    beds.cricket = bed('bandpass', 4600, 26, 17, .5);        // 夜の虫
  }
  resumeAudio();
}
export function resumeAudio() { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); }
export function pauseAudio() { ctx?.suspend().catch(() => {}); }
export function toggleMute() {
  muted = !muted;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 2.4, ctx.currentTime, .05);
  try { localStorage.setItem('natsu-mute', muted ? '1' : '0'); } catch { /* 無視 */ }
  return muted;
}
function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }
function filter(type, f, q) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
function bed(type, f, q, am = 0, depth = 0) {   // 鳴りっぱなしの音。大きさだけ変える
  const s = noiseSrc(), g = ctx.createGain(); g.gain.value = 0;
  let n = s.connect(filter(type, f, q));
  if (am) { const a = ctx.createGain(), o = ctx.createOscillator(), od = ctx.createGain(); a.gain.value = 1 - depth; o.frequency.value = am; od.gain.value = depth; o.connect(od).connect(a.gain); o.start(); n = n.connect(a); }
  n.connect(g).connect(master); s.start(0, Math.random() * 2); return g.gain;
}
const setBed = (g, v) => g.setTargetAtTime(v, ctx.currentTime, .5);
function out(vol, pan = 0) {
  const g = ctx.createGain(); g.gain.value = vol;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master);
  return g;
}
function tone(type, f, t, len, vol, dest, attack = .005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(dest); o.start(t); o.stop(t + len + .02); return o;
}
function minmin(v) {              // ミーン ミンミンミン… ミー
  const g = beds.minmin; let t = ctx.currentTime + .05;
  g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + .5); t += .9; g.linearRampToValueAtTime(v * .15, t);
  for (let i = 0; i < 8; i++) { g.linearRampToValueAtTime(v, t + .12); g.linearRampToValueAtTime(v, t + .24); g.linearRampToValueAtTime(v * .12, t + .36); t += .36; }
  g.linearRampToValueAtTime(v, t + .2); g.linearRampToValueAtTime(0, t + 2);
}
function higurashi(v) {           // カナカナカナ…
  const d = out(v, Math.random() * 1.6 - .8), t0 = ctx.currentTime + .05, f = 3900 + Math.random() * 500; let t = t0;
  for (let i = 0; i < 26; i++) {
    const p = i / 26, o = tone('triangle', f, t, .1, Math.sin(Math.PI * Math.min(1, p * 1.05 + .12)) * .9 + .02, d, .012);
    o.frequency.setValueAtTime(f * 1.05, t); o.frequency.linearRampToValueAtTime(f * (.96 - p * .05), t + .09); t += .125 - p * .035;
  }
}
function frog(v) {
  const f = filter('bandpass', 700 + Math.random() * 900, 4), base = 90 + Math.random() * 60, n = 2 + (Math.random() * 4 | 0); f.connect(out(v, Math.random() * 1.8 - .9));
  let t = ctx.currentTime + .02;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 6; k++) tone('sawtooth', base * (1 + k * .03), t + k * .028, .035, .9, f, .004); t += .3 + Math.random() * .04; }
}
export function footstep(kind) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, wet = kind === 'water' || kind === 'paddy';
  const [f, q, v, len] = wet ? [900, 1.2, .34, .22] : kind === 'wood' ? [260, 3, .8, .1] : kind === 'stone' || kind === 'road' ? [1500, 1, .16, .07] : [2600, .7, .1, .1];
  const s = noiseSrc(), fl = filter('bandpass', f * (.85 + Math.random() * .3), q), g = ctx.createGain();
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  if (wet) fl.frequency.exponentialRampToValueAtTime(f * 2.4, t + len);
  s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len);
  if (kind === 'wood') tone('sine', 130, t, .09, .22, master);
}
function furin() { const d = out(.05, .3), t = ctx.currentTime; for (const [f, v] of [[2650, 1], [5480, .4], [7900, .15]]) tone('sine', f, t, 1.8, v, d); }
export function jingle() {
  if (!ctx) return; const d = out(.16), t = ctx.currentTime + .1;
  [523, 659, 784, 1047, 988, 1319].forEach((f, i) => { tone('sine', f, t + i * .16, 1.3, 1, d); tone('sine', f * 2, t + i * .16, .5, .2, d); });
}
function eveningChime() {         // 夕方5時のチャイム（オリジナルの短い曲）
  const d = out(.07, -.3), t = ctx.currentTime + .2; let b = 0;
  for (const [f, l] of [[392, 1], [440, 1], [523, 2], [587, 1], [523, 1], [440, 2], [392, 1], [523, 1], [659, 1], [587, 1], [523, 4]]) {
    for (const [dl, v] of [[0, 1], [.42, .3]]) { tone('sine', f, t + b * .55 + dl, 1.9, v, d, .02); tone('triangle', f * 2, t + b * .55 + dl, 1, v * .25, d, .02); } b += l;
  }
}

/* ---------- 遊びの音 ---------- */
const now = () => ctx.currentTime, ready = () => ctx && ctx.state === 'running';
function hiss(type, f, q, vol, len, f2, at = 0, attack = .004) {
  const s = noiseSrc(), fl = filter(type, f, q), g = ctx.createGain(), t = now() + at; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len + .02);
}
const filter1 = (f, d) => { const n = filter('lowpass', f, .7); n.connect(d); return n; };
const SFX = {
  splash: () => { hiss('bandpass', 700, .8, .5, .5, 2600); hiss('lowpass', 500, 1, .5, .3); },
  bigsplash: () => { hiss('lowpass', 900, .7, .9, .9, 300); hiss('bandpass', 1500, .6, .5, 1.3, 4000, .05); },
  plip: (k = 1) => { const o = tone('sine', 500 * k, now(), .12, .16, master); o.frequency.exponentialRampToValueAtTime(1300 * k, now() + .1); hiss('bandpass', 2400, 1, .12, .12); },
  swish: () => hiss('bandpass', 700, 1.2, .22, .22, 2600, 0, .06),
  caught: () => [784, 988, 1319].forEach((f, i) => tone('triangle', f, now() + i * .08, .35, .1, master)),
  miss: () => [330, 262].forEach((f, i) => tone('triangle', f, now() + i * .14, .25, .07, master)),
  bite: () => { tone('square', 880, now(), .08, .05, master); tone('square', 1175, now() + .09, .12, .05, master); },
  bell: () => { for (let i = 0; i < 9; i++) for (const f of [1850, 2470, 3300, 4120]) tone('sine', f * (1 + Math.random() * .03), now() + i * .09 + Math.random() * .03, .3, .045 * (1 - i * .08), master); hiss('bandpass', 3200, 2, .1, .8); },
  clap: () => { for (const t of [0, .5]) { hiss('bandpass', 1300, 1.3, .8, .12, null, t); hiss('highpass', 2600, .7, .25, .05, null, t); } },
  can: () => { hiss('lowpass', 300, 2, .8, .15); hiss('bandpass', 1500, 3, .3, .12, null, .12); tone('square', 210, now() + .1, .1, .06, master); },
  pop: () => { tone('sine', 900, now(), .06, .2, master); hiss('highpass', 5000, .7, .12, .7, null, .05); },
  coin: () => [2100, 2800].forEach((f, i) => tone('sine', f, now() + i * .07, .25, .07, master)),
  pump: () => { tone('sawtooth', 95, now(), .16, .05, master); hiss('bandpass', 420, 4, .3, .3); hiss('bandpass', 1700, .8, .3, .9, 900, .22, .1); },
  creak: () => { const o = tone('sawtooth', 260, now(), .3, .018, master, .08); o.frequency.linearRampToValueAtTime(330, now() + .3); },
  bikebell: () => { for (let i = 0; i < 6; i++) tone('sine', i % 2 ? 2350 : 2790, now() + i * .055, .3, .07, master); },
  spit: () => { hiss('bandpass', 1900, 2, .4, .07); tone('sine', 420, now(), .05, .1, master); },
  spark: () => hiss('highpass', 3500 + Math.random() * 3000, 1, .08 + Math.random() * .07, .03 + Math.random() * .03),
  whistle: () => { const o = tone('sine', 700, now(), 1.4, .025, master, .2); o.frequency.linearRampToValueAtTime(2100, now() + 1.3); },
  boom: (d = 1) => { hiss('lowpass', 160, 1.2, 1.3 * d, 1.5, 45); hiss('lowpass', 600, .7, .35 * d, .5, 100); hiss('bandpass', 3800, .8, .05 * d, 1.6, null, .5, .3); },
  thunder: () => hiss('lowpass', 130, .8, .8, 3, 40, 0, .3),
  blip: (p = 1, d = 0) => { if (d > 40) return; const v = .05 / (1 + d * .08); for (let i = 0; i < 4; i++) { const o = tone('triangle', (230 + Math.random() * 90) * p, now() + i * .075, .07, v, master, .008); o.frequency.linearRampToValueAtTime((250 + Math.random() * 70) * p, now() + i * .075 + .06); } },
  siren: () => { const d = out(.05, -.2); for (const [i, f] of [440, 554, 659, 880].entries()) for (const [dl, v] of [[0, 1], [.38, .35]]) tone('sine', f, now() + i * .42 + dl, 1.2, v, d, .02); for (const dl of [0, .5]) { const o = tone('sawtooth', 210, now() + 2 + dl, 4.2, dl ? .1 : .3, filter1(900, d), .5); o.frequency.linearRampToValueAtTime(520, now() + 3.6 + dl); o.frequency.linearRampToValueAtTime(200, now() + 6 + dl); } },
  hansho: () => { for (let i = 0; i < 6; i++) for (const [f, v, l] of [[880, .1, 1.4], [1330, .07, .9], [2210, .05, .5], [3170, .03, .3]]) tone('sine', f * (1 + Math.random() * .004), now() + i * .42, l, v, master, .002); },
  horn: () => { for (const f of [415, 520]) for (const t of [0, .22]) tone('square', f, now() + t, t ? .32 : .14, .022, filter1(1600, master), .01); },
  mortar: () => { hiss('lowpass', 240, 1, 1.1, .5, 60); hiss('bandpass', 900, .8, .35, .25, 300); const o = tone('sine', 420, now() + .1, .9, .03, master, .05); o.frequency.linearRampToValueAtTime(1500, now() + .9); },
  launch: () => hiss('bandpass', 1400, .9, .22, .5, 5200, 0, .03), jet: () => hiss('bandpass', 1700, .5, .35, 1.2, 2600, 0, .12),
  stomp: (k = 1) => { hiss('lowpass', 95, 1.4, 1.5 * k, 1.1, 32); hiss('lowpass', 420, .7, .3 * k, .5, 90, .03); tone('sine', 44, now(), .7, .5 * k, master, .01); },
  giant: (p = 1) => { const f = filter('bandpass', 420 * p, 1.6), g = out(.5); f.connect(g); f.frequency.linearRampToValueAtTime(760 * p, now() + .5); f.frequency.linearRampToValueAtTime(300 * p, now() + 1.5); for (const k of [1, 1.013, .5]) { const o = tone('sawtooth', 72 * p * k, now(), 1.7, .4, f, .15); o.frequency.linearRampToValueAtTime(98 * p * k, now() + .5); o.frequency.linearRampToValueAtTime(58 * p * k, now() + 1.6); } },
  eat: () => { for (let i = 0; i < 5; i++) hiss('lowpass', 520, 2, .5, .12, 200, i * .32); },
  ufo: (sec = 2) => { const d = out(.045), o = tone('sine', 620, now(), sec, 1, d, .3), l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 7; lg.gain.value = 140; l.connect(lg).connect(o.frequency); l.start(); l.stop(now() + sec); },
  zap: () => { const o = tone('square', 1500, now(), .3, .03, master); o.frequency.exponentialRampToValueAtTime(260, now() + .28); }, fall: () => { const o = tone('triangle', 1500, now(), 1.3, .08, master, .02); o.frequency.exponentialRampToValueAtTime(180, now() + 1.25); },
  laser: () => { for (const [f, v] of [[110, .22], [221, .12], [880, .04]]) { const o = tone('sawtooth', f * .6, now(), 2.3, v, filter1(2600, master), .3); o.frequency.exponentialRampToValueAtTime(f * 1.6, now() + .5); } hiss('bandpass', 3000, .7, .3, 2, 900, .3, .1); },
  taiko: (k = 1) => { const o = tone('sine', 92, now(), .55, .9 * k, master, .003); o.frequency.exponentialRampToValueAtTime(48, now() + .16); hiss('lowpass', 420, 1, .6 * k, .09); hiss('bandpass', 1500, 1.4, .1 * k, .04); },
  march: () => { for (let i = 0; i < 6; i++) setTimeout(() => ready() && SFX.taiko(i % 2 ? .7 : 1), i * 980 + 100); },
  omen: () => { const g = out(.4); for (const [f, v] of [[41, .7], [61.7, .4], [58.3, .4], [87.5, .12]]) { const o = tone('sawtooth', f, now(), 7, v, filter1(260, g), 3); o.frequency.linearRampToValueAtTime(f * .94, now() + 6.5); } hiss('lowpass', 80, 1, 1, 5, 40, 1.5, 2); },
  alarm: () => { const g = out(.09); for (let k = 0; k < 2; k++) for (const d of [0, 1.006]) { const o = tone('sawtooth', 200 * (d || 1), now() + k * 4.4, 4.3, .8, filter1(1100, g), .3); o.frequency.linearRampToValueAtTime(620 * (d || 1), now() + k * 4.4 + 1.5); o.frequency.setValueAtTime(620 * (d || 1), now() + k * 4.4 + 2.6); o.frequency.linearRampToValueAtTime(190, now() + k * 4.4 + 4.2); } hiss('lowpass', 90, 1.2, 1.4, 2, 30); },
  roar: (k = 'giant') => { const p = { giant: .8, kaiju: .55, dokuro: 1.1, orochi: .7, tako: .5, hornet: 2.2, alien: 2.8, mecha: 1.5, meteor: .4, shadow: .6 }[k] || 1; SFX.giant(p); SFX.giant(p * .51); hiss('lowpass', 150 * p, 2, 1.2, 2.6, 40, 0, .3); if (k === 'mecha' || k === 'alien') { const o = tone('square', 90, now(), 2.2, .12, filter1(700, master), .1); o.frequency.linearRampToValueAtTime(55, now() + 2); } },
  gather: () => { for (let i = 0; i < 14; i++) { const o = tone('triangle', 160 + i * 42, now() + i * .14, .3, .05, master); o.frequency.linearRampToValueAtTime(200 + i * 46, now() + i * .14 + .2); } },
  homerun: () => { tone('triangle', 1650, now(), .4, .3, master, .001); tone('square', 820, now(), .12, .08, master, .001); hiss('bandpass', 2600, 2, .7, .08); },
  stamp: () => { hiss('lowpass', 300, 1.5, 1, .12); tone('sine', 120, now(), .15, .4, master); }, page: () => hiss('bandpass', 2600, .7, .18, .22, 1200, 0, .05),
  door: () => { hiss('bandpass', 420, 2, .5, .22, 260, 0, .03); hiss('lowpass', 260, 1.5, .9, .12, null, .2); }, chime: () => [[988, 0], [784, .22], [587, .44], [784, .7], [880, .9], [587, 1.1]].forEach(([f, t]) => tone('triangle', f, now() + t, .5, .05, master)),
  kan: (k = 1) => { tone('triangle', 740, now(), .5, .09 * k, master, .002); tone('sine', 1480, now(), .3, .05 * k, master, .002); }, doorbell: () => [0, .32].forEach(t => { tone('sine', 1318, now() + t, .5, .07, master); tone('sine', 1046, now() + t + .14, .5, .06, master); hiss('bandpass', 1800, .8, .1, .6, 700, .3); }), hassha: () => [784, 988, 1175, 1568, 1175, 988].forEach((f, i) => tone('sine', f, now() + i * .17, .9, .06, master, .01)),
  engine: () => { const o = tone('sawtooth', 50, now(), 1.1, .12, filter1(500, master), .05); o.frequency.linearRampToValueAtTime(110, now() + .35); o.frequency.linearRampToValueAtTime(62, now() + 1); hiss('lowpass', 300, 1, .4, .5); }, skid: () => hiss('bandpass', 2300, 5, .12, .25, 1900, 0, .03), crash: (k = 1) => { hiss('lowpass', 500, 1, 1 * k, .35, 120); hiss('bandpass', 2600, 1.5, .3 * k, .2); },
  hit: (k = 1) => { hiss('lowpass', 900, 1.2, .8 * k, .1, 200); tone('square', 190 - k * 30, now(), .09, .12 * k, master, .001); hiss('bandpass', 3200, 1.4, .25 * k, .05); }, bighit: () => { hiss('lowpass', 500, 1, 1.4, .3, 70); tone('sine', 90, now(), .35, .7, master, .002); hiss('bandpass', 2400, 1, .5, .12); }, slash: () => hiss('bandpass', 2200, 1.4, .3, .16, 6500, 0, .02), gun: (k = 1) => { const o = tone('square', 1300 * k, now(), .12, .05, master, .001); o.frequency.exponentialRampToValueAtTime(320 * k, now() + .11); hiss('bandpass', 3800, 1, .12, .07); },
  gatling: () => { for (let i = 0; i < 4; i++) hiss('lowpass', 1500, 1, .22, .05, 300, i * .05); }, hurt: () => { tone('sawtooth', 210, now(), .22, .1, filter1(900, master), .005).frequency.linearRampToValueAtTime(90, now() + .2); hiss('lowpass', 420, 1, .9, .18, 90); }, just: () => { const o = tone('sine', 400, now(), .8, .12, master, .01); o.frequency.exponentialRampToValueAtTime(1900, now() + .12); hiss('bandpass', 5200, 3, .16, .6, 1200); }, dash: () => hiss('bandpass', 900, .9, .35, .3, 3600, 0, .03), rail: () => { hiss('bandpass', 2600, .8, .5, .5, 500); const o = tone('sawtooth', 2400, now(), .5, .07, master, .002); o.frequency.exponentialRampToValueAtTime(140, now() + .45); }, charge: () => { const o = tone('sine', 220, now(), .8, .07, master, .3); o.frequency.exponentialRampToValueAtTime(1500, now() + .75); },
  count: () => tone('square', 660, now(), .14, .05, master), start: () => { tone('square', 1320, now(), .5, .06, master); tone('square', 990, now(), .5, .04, master); }, ok: () => [880, 1320].forEach((f, i) => tone('triangle', f, now() + i * .07, .2, .1, master)), ng: () => [200, 160].forEach((f, i) => tone('square', f, now() + i * .1, .16, .06, master)), medal: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone('triangle', f, now() + i * .1, .5, .12, master); tone('sine', f / 2, now() + i * .1, .4, .08, master); }), lose: () => [392, 370, 349, 294].forEach((f, i) => tone('triangle', f, now() + i * .28, .6, .1, master)), yen: () => [1568, 2093, 2637].forEach((f, i) => tone('sine', f, now() + i * .06, .3, .07, master)), heal: () => [659, 880, 1109].forEach((f, i) => tone('sine', f, now() + i * .1, .6, .07, master)), down: () => { const o = tone('sawtooth', 330, now(), 1.4, .1, filter1(1200, master), .01); o.frequency.exponentialRampToValueAtTime(55, now() + 1.3); hiss('lowpass', 200, 1, 1, .8, 50, .2); },
  snore: () => hiss('lowpass', 300, 5, .5, 1.4, 160, 0, .7), shower: () => hiss('bandpass', 2600, .5, .3, 2.4, 2200, 0, .3), tv: () => { for (let i = 0; i < 9; i++) tone('triangle', 260 + Math.random() * 260, now() + i * .12, .1, .03, master); }, whistle2: () => { for (const t of [0, .16]) { const o = tone('square', 2350, now() + t, t ? .5 : .1, .05, master, .005); o.frequency.setValueAtTime(2420, now() + t + .05); } }, cat: () => { const o = tone('sawtooth', 620, now(), .55, .07, filter1(1700, master), .06); o.frequency.linearRampToValueAtTime(900, now() + .2); o.frequency.linearRampToValueAtTime(560, now() + .5); },
  wind: () => hiss('lowpass', 420, .7, .5, 3.2, 900),
  note: f => { tone('sine', f, now(), .7, .12, master, .004); tone('triangle', f * 2, now(), .35, .03, master, .004); },
  land: () => hiss('lowpass', 240, 1, .4, .12), hop: () => hiss('bandpass', 500, 1, .1, .09)
};
export const sfx = (n, ...a) => { if (ready()) SFX[n](...a); };

let clock = 0, nearCar = () => [1e9, 0, 0]; export const setCarSource = f => { nearCar = f; };
export function updateAudio(dt, p) {
  if (!ctx || ctx.state !== 'running') return;
  clock += dt;
  const dry = 1 - weather.rain; const due = (k, a, b) => { if (next[k] === undefined) next[k] = clock + Math.random() * a; if (clock < next[k]) return false; next[k] = clock + a + Math.random() * (b - a); return true; };
  const inn = p.x > 900, fall = inn ? 0 : clamp(1 - Math.hypot(p.x - 175, p.z + 238) / 62), river = inn ? 0 : Math.max(clamp(1 - riverDist(p.x, p.z) / 48), fall * 1.5), wood = (inn ? .18 : .45 + .55 * clamp((wild(p.x, p.z) + 60) / 70)), field = inn ? .1 : p.z > 90 || pondR(p.x, p.z) < 2 ? 1 : .35, gran = PLACE.home;
  if (due('bed', .25, .25)) {
    const [cd, cv, tr] = nearCar(), cg = clamp(1 - cd / 45) ** 2 * (.25 + cv); setBed(beds.car, tr ? 0 : cg * .5); setBed(beds.car2, (tr ? .9 : .25) * cg);
    setBed(beds.rain, weather.rain * .2); setBed(beds.rain2, weather.rain * .25); setBed(beds.river, river * river * .26); setBed(beds.river2, river * river * .07 + fall * fall * .1); setBed(beds.wind, .07 + .04 * Math.sin(clock * .3));
    setBed(beds.dread, tension.v * 1.5); setBed(beds.dread2, tension.v * .5); setBed(beds.buzz, tension.buzz * .3);
    setBed(beds.cicada, (1 - tension.v) * dry * time.noon * wood * .26 * (.75 + .25 * Math.sin(clock * .23))); setBed(beds.cricket, time.night * .4 * (.55 + .45 * Math.sin(clock * 2.1)));
  }
  if (tension.v > .3) return; if (dry > .5 && time.noon > .4 && due('min', 9, 17)) minmin(.6 * wood);
  if (dry > .5 && Math.max(time.evening, time.morning * .5) > .3 && due('hig', 2.5, 7)) higurashi(.055 * Math.max(time.evening, .5) * (.5 + wood * .5));
  if (time.night + time.evening * .4 > .3 && due('frog', .25, 1.3)) frog(.13 * field * Math.max(time.night, .4));
  if (Math.hypot(p.x - gran.x, p.z - gran.z) < 22 && due('furin', 2, 6)) furin();
  if (time.hour > 17 && time.hour < 17.3) { if (!chimeDone) { chimeDone = true; eveningChime(); } } else chimeDone = false;
}
