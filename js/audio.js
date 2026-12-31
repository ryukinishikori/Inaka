// すべての音をその場で作る（Web Audio）
import { time } from './daynight.js';
import { riverZ, clamp, edgeDist } from './terrain.js';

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
    master = ctx.createGain(); master.gain.value = muted ? 0 : 2.4; master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    beds.river = bed('lowpass', 850, .6); beds.river2 = bed('bandpass', 2300, .7); beds.wind = bed('lowpass', 260, .5);
    beds.cicada = bed('bandpass', 5200, 5, 62, .5);          // アブラゼミ（ジー）
    beds.minmin = bed('bandpass', 3900, 9, 105, .6);         // ミンミンゼミ（ふくらみは後で付ける）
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

let clock = 0;
export function updateAudio(dt, p) {
  if (!ctx || ctx.state !== 'running') return;
  clock += dt;
  const due = (k, a, b) => { if (next[k] === undefined) next[k] = clock + Math.random() * a; if (clock < next[k]) return false; next[k] = clock + a + Math.random() * (b - a); return true; };
  const river = clamp(1 - Math.abs(p.z - riverZ(p.x)) / 48), wood = .45 + .55 * clamp((edgeDist(p.x, p.z) - 100) / 110), field = p.z > 60 && p.z < 200 ? 1 : .35;
  if (due('bed', .25, .25)) {
    setBed(beds.river, river * river * .26); setBed(beds.river2, river * river * .07); setBed(beds.wind, .07 + .04 * Math.sin(clock * .3));
    setBed(beds.cicada, time.noon * wood * .26 * (.75 + .25 * Math.sin(clock * .23))); setBed(beds.cricket, time.night * .4 * (.55 + .45 * Math.sin(clock * 2.1)));
  }
  if (time.noon > .4 && due('min', 9, 17)) minmin(.6 * wood);
  if (Math.max(time.evening, time.morning * .5) > .3 && due('hig', 2.5, 7)) higurashi(.055 * Math.max(time.evening, .5) * (.5 + wood * .5));
  if (time.night + time.evening * .4 > .3 && due('frog', .25, 1.3)) frog(.13 * field * Math.max(time.night, .4));
  if (Math.hypot(p.x + 30, p.z + 70) < 22 && due('furin', 2, 6)) furin();
  if (time.hour > 17 && time.hour < 17.3) { if (!chimeDone) { chimeDone = true; eveningChime(); } } else chimeDone = false;
}
