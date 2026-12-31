// 村の人たちの暮らし、おしゃべり、道をゆく車
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { view } from './view.js';
import { heightAt, riverZ, roadZ, laneZ, tangent, at, fall } from './terrain.js';
import { surfaceAt, resolve, addCircle } from './physics.js';
import { player } from './player.js';
import { time, weather } from './daynight.js';
import { CAR } from './world.js';
import { sfx } from './audio.js';

const rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let scene, cam; export const npcs = [], who = {}, cars = []; export const alert = { on: false };   // on=事件中

/* ---------- ふきだし ---------- */
const camAt = new THREE.Vector3(), bubbles = [], tmp = new THREE.Vector3();
export function say(n, text, sec = 2.6, big = false) {
  let b = bubbles.find(q => q.n === n) || bubbles.find(q => !q.n); if (!b) { if (bubbles.length >= (alert.on ? 2 : 3)) { b = bubbles.reduce((a, q) => q.t < a.t ? q : a); } else { b = { el: document.createElement('div') }; document.getElementById('says').append(b.el); bubbles.push(b); } }
  b.n = n; b.t = sec + text.length * .05; b.el.className = 'say' + (big ? ' big' : ''); b.el.textContent = ''; if (n.label) { const s = document.createElement('i'); s.textContent = n.label; b.el.append(s); } b.el.append(text); b.el.hidden = false; b.w = b.el.offsetWidth / 2 + 8; b.h = b.el.offsetHeight + 10; n.talkT = big ? 0 : 1.6; if (!big) sfx('blip', n.pitch || 1, Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z));
}
function updateSays(dt, camera) {
  for (const b of bubbles) {
    if (!b.n) continue; b.t -= dt; const n = b.n; tmp.set(n.pos.x, n.pos.y + (n.tall || 1.9), n.pos.z); const d = tmp.distanceTo(camera.position); tmp.project(camera);
    const off = tmp.z > 1 || d > (n.far || 45); if (b.t <= 0) { b.n = null; b.el.hidden = true; continue; } b.el.style.visibility = off ? 'hidden' : '';
    b.el.style.opacity = d > 16 ? Math.max(.35, 1 - (d - 16) / 26) : 1; const x = Math.min(view.w - b.w, Math.max(b.w, (tmp.x * .5 + .5) * view.w)), y = Math.min(view.h - 110, Math.max(b.h + (alert.on ? 44 : 8), (.5 - tmp.y * .5) * view.h)); b.y = y; b.x = x; for (const o of bubbles) if (o !== b && o.n && Math.abs(o.x - x) < o.w + b.w && Math.abs(o.y - y) < b.h && o.t > b.t) { b.el.style.visibility = 'hidden'; } b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}
export const hush = () => bubbles.forEach(b => { b.n = null; b.el.hidden = true; });

/* ---------- 人 ---------- */
export const SIZE = { hook: .38, taru: .52, salt: .45 };          // 手に持つときの大きさ
export const TOOL = { kuwa: 3.35, kusakari: 3.05, sasumata: 2.95, nozzle: 2.65, net: .75, megaphone: 1.75, onigiri: 0, lightstick: 1.5, ofuda: .5, chochin: 0, salt: 0, hook: 1.5, bachi: 1.4, raygun: 1.5, launcher: 1.2, taru: 0, rod: 1.35 };
export class Npc {
  constructor(id, label, d) {
    Object.assign(this, { id, label, pitch: 1, lines: [], stops: [], ...d }); this.rig = new Rig(d.body || id, { shadow: d.shadow ?? true }); this.root = this.rig.root; const w = at(...(d.at || [0, 0])), f = (d.at || [])[2] || 0; this.pos = new THREE.Vector3(w.x, surfaceAt(w.x, w.z, 90).y, w.z); this.face = f + w.r; this.stops = this.stops.map(s => { const q = at(s.x, s.z); return { ...s, x: q.x, z: q.z, f: s.f === undefined ? undefined : s.f + q.r }; }); this.v = 0; this.path = []; this.pose = 'idle'; this.st = 0; this.wait = rr(3, 9); this.li = 0; this.t0 = rr(0, 9); this.item = null; this.items = {}; this.seat = null; this.lift = 0; this.stuck = 0; this.tall = this.rig.top + .42;
    scene.add(this.root); this.apply(0);
  }
  hold(k) { if (this.item === k) return; if (this.item) this.items[this.item].visible = false; this.item = k; if (!k) return; let m = this.items[k]; if (!m) { m = this.items[k] = model(k); m.rotation.x = TOOL[k] ?? 0; m.scale.setScalar(SIZE[k] || 1); this.rig.handR.add(m); } m.visible = true; }
  go(x, z, speed = 1.15, then) {       // 川はかならず橋を渡る
    this.path = []; const side = (px, pz) => pz > riverZ(px); if (side(this.pos.x, this.pos.z) !== side(x, z)) { const b0 = Math.abs(this.pos.x) < 62 ? 0 : this.pos.x < 0 ? -120 : 140, bz = riverZ(b0), a = [b0 + rr(-.8, .8), bz - 10], b = [b0 + rr(-.8, .8), bz + 10.5]; this.path.push(...(side(x, z) ? [a, b] : [b, a])); }
    this.path.push([x, z]); this.speed = speed; this.then = then; this.seat = null; this.stuck = 0;
  }
  look(x, z) { this.want = Math.atan2(x - this.pos.x, z - this.pos.z); }
  update(dt, now) {
    const p = this.pos, far = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); let v = 0; if (this.talkT > 0) this.talkT -= dt;
    if (this.path.length && !this.held) {
      const [x, z] = this.path[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), sp = this.speed * (alert.on && far > 45 ? 1.9 : 1);
      if (d < .35 + sp * .04) { this.path.shift(); if (!this.path.length) { const f = this.then; this.then = null; f?.(); } }
      else {
        let a = Math.atan2(dx, dz); if (this.side > 0) { this.side -= dt; a += 1.35 * this.dir; } const m = Math.min(d, sp * dt), ox = p.x, oz = p.z; p.x += Math.sin(a) * m; p.z += Math.cos(a) * m; if (!this.ghost) resolve(p, .28);
        const got = Math.hypot(p.x - ox, p.z - oz); v = got / Math.max(dt, .001); this.stuck = got < m * .45 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); if (this.stuck > .5) { this.stuck = 0; this.side = rr(.5, 1.1); this.dir = Math.random() < .5 ? -1 : 1; this.tries = (this.tries || 0) + 1; if (this.tries > 9) { this.tries = 0; p.x = x; p.z = z; } }
        this.want = a;
      }
    } else if (!alert.on && this.stops.length && !this.held) {
      this.wait -= dt; if (this.wait < 0) { this.st = (this.st + 1) % this.stops.length; const s = this.stops[this.st]; this.pose = 'idle'; this.hold(s.carry ? s.item : null); this.go(s.x, s.z, 1.1, () => this.arrive(s)); this.wait = 1e9; }
    }
    if (this.want !== undefined) this.face += wrap(this.want - this.face) * (1 - Math.exp(-dt * 7)); this.v += (v - this.v) * (1 - Math.exp(-dt * 10));
    if (!this.fly) { const s = surfaceAt(p.x, p.z, p.y); p.y += (Math.max(s.y, s.kind === 'water' ? fall(p.x) - .85 : -99) - p.y) * (1 - Math.exp(-dt * 14)); }
    this.root.visible = far < 130 && this.root.position.distanceToSquared(camAt.set(cam.position.x, cam.position.y - 1, cam.position.z)) > 1.3; if (this.root.visible) this.apply(dt, now, v);
  }
  arrive(s) { this.pose = s.pose || 'idle'; this.want = s.f; this.hold(s.item || null); this.seat = s.seat ?? null; this.wait = s.sec || rr(9, 20); if (s.y) this.pos.y = s.y; }
  apply(dt, now = 0) {
    const g = this.rig, t = now + this.t0, sz = this.rig.top / 1.5; const busyArms = this.path.length && ['push', 'carry'].includes(this.pose);
    if (this.v > .12) { g.walk(dt, this.v, sz, !busyArms); if (busyArms) { const q = POSE[this.pose](t); g.set({ lu: q.lu, ru: q.ru, lf: q.lf, rf: q.rf, li: q.li, ri: q.ri, tx: q.tx }, 12, dt); } }
    else g.set((this.talkT > 0 && ['idle', 'sit'].includes(this.pose) ? { ...POSE[this.pose](t), ...(this.pose === 'idle' ? POSE.talk(t) : {}) } : POSE[this.pose](t)), 9, dt);
    const near = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < 5 && !alert.on; g.set({ hy: near && this.v < .3 ? Math.max(-1, Math.min(1, wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.face))) : 0 }, 5, dt);
    g.apply(this.v > .12 ? null : this.seat); this.root.position.set(this.pos.x, this.pos.y + this.lift, this.pos.z); this.root.rotation.set(0, this.face, 0);
  }
  talk() {
    const l = this.linesNow(); this.look(player.pos.x, player.pos.z); if (this.seat !== null || ['hoe', 'mow'].includes(this.pose)) this.want = undefined; this.wait = Math.max(this.wait === 1e9 ? 1e9 : this.wait, 5); say(this, l[this.li++ % l.length], 3.2);
  }
  linesNow() { const h = time.hour; if (this.after && Math.random() < .5) return [this.after]; if (weather.rain > .4) return ['ひと雨きたねえ。すぐやむよ。']; if (h > 18.8 || h < 5.5) return this.night || ['もう おそいよ。気をつけて帰りなさいね。']; return this.lines; }
}
const G = 4.5;
function cast() {
  const add = (id, label, d) => { const n = new Npc(id, label, d); npcs.push(n); who[id] = n; };
  add('jii', 'げんさん', { at: [-9, 4.5, -1.2], pitch: .72, stops: [{ x: -11, z: 11.2, f: -2.6, pose: 'hoe', item: 'kuwa', sec: 24, carry: 1 }, { x: -20.8, z: 9, f: 1.6, pose: 'hoe', item: 'kuwa', sec: 20, carry: 1 }, { x: -8, z: 3, f: .6, pose: 'idle', sec: 8 }], lines: ['ことしの なすは、ええ出来だ。', '巨人か？　ああ、水曜と土曜だな。ゴミの日といっしょだ。', '半鐘を鳴らせば、みんな集まるぞ。火の見やぐらの下だ。', '腰が痛いと言っとる場合じゃない。筒はわしがかつぐ。'] });
  add('baa', 'おばあちゃん', { at: [-28.6, -66.8, .3], pitch: 1.12, stops: [{ x: -28.4, z: -65.6, f: .2, pose: 'idle', sec: 16 }, { x: -24.6, z: -64.4, f: 3.0, pose: 'light', sec: 9 }, { x: -36.5, z: -67.6, f: -1.4, pose: 'crouch', sec: 14 }], lines: ['おかえり。すいか、切ってあるよ。', '巨人さんにも、おむすび にぎってやらんとね。', 'ぼうしは ちゃんと かぶっていくんだよ。', '宇宙人さんは、もうちょっと食べんと。細くて心配だよ。'], night: ['花火、あぶないから 水をくんでおいで。'] });
  add('obaa', 'ヨシさん', { at: [113.6, -13.6, .1], pitch: 1.05, stops: [{ x: 113.6, z: -13.9, f: .1, pose: 'idle', sec: 30 }, { x: 110.6, z: -14.3, f: 2.9, pose: 'light', sec: 12 }], lines: ['ぜんぶ百円だよ。お代は 缶に入れとくれ。', 'トマト、食べてくかい？　冷えてるよ。', '巨人の足あとは、いい ため池になるんだよ。'] });
  add('ossan', '田中のおっちゃん', { at: [-60, 68.6, 0], pitch: .8, lines: ['おう！　田んぼは おれの命よ。', '巨人のやつ、道だけは ちゃんと歩くからな。えらいもんだ。', 'トラクターは ゆっくりが いちばん はやいんだ。'] });
  add('obasan', '駄菓子屋のおばちゃん', { at: [15.4, -17.2, .2], pitch: 1.2, stops: [{ x: 15.4, z: -17.2, f: .2, pose: 'idle', sec: 26 }, { x: 18.2, z: -16.6, f: -.6, pose: 'mow', sec: 14 }], lines: ['いらっしゃい。くじ、引いてくかい？', 'ロケット花火は 売り切れ。村の人が まとめ買いするからね。', 'UFOが来ると、テレビの写りが わるくなるのよ。'] });
  add('gasu', 'スタンドのケンさん', { at: [27.4, -5.2, 3.1], pitch: .92, stops: [{ x: 27.2, z: -5.6, f: 3.1, pose: 'wave', sec: 9 }, { x: 26.6, z: -1.2, f: 1.6, pose: 'idle', sec: 16 }, { x: 31.2, z: -5.4, f: 1.9, pose: 'mow', sec: 10 }], lines: ['オーライ、オーライ！', '自転車？　空気、入れてやるよ。ただでいいって。', 'パラボラ砲の電気は うちから引いてるんだ。', '宇宙人も たまに満タンにしていくよ。'] });
  add('cook', '食堂の大将', { at: [-31.2, -4, 3.0], pitch: .78, stops: [{ x: -31.0, z: -4.2, f: 3.0, pose: 'idle', sec: 22 }, { x: -36.4, z: -4.4, f: 2.5, pose: 'mow', sec: 12 }], lines: ['へい らっしゃい！　冷やし中華、はじめたよ。', '巨人の日は、大盛りの日だ。', 'オレのおたま、ＵＦＯに 当たったことあるぜ。'] });
  add('shobo', '消防団のコウジさん', { at: [-13, -16, .2], pitch: .86, stops: [{ x: -12.6, z: -15.8, f: .3, pose: 'idle', sec: 16 }, { x: -16.4, z: -16.2, f: 2.9, pose: 'crouch', sec: 14 }, { x: -10.9, z: -15.2, f: 2.4, pose: 'idle', sec: 10 }], lines: ['点検よし！　ホースよし！', '巨人には 水がいちばん。暑いだけなんだ、あいつは。', '第三分団は 巨人・宇宙人 担当なんだ。火事は 第一分団。', 'その半鐘を たたくと、出動だぞ。'] });
  add('neesan', '役場のゆみさん', { at: [-52, -13, 1.57], pitch: 1.3, stops: [{ x: -52, z: -13.3, f: .1, pose: 'idle', sec: 14 }, { x: 4, z: -13, f: 3.1, pose: 'idle', sec: 10 }, { x: 9.4, z: -16.4, f: 2.4, pose: 'talk', sec: 14 }, { x: -20, z: -13.2, f: 3, pose: 'idle', sec: 8 }], lines: ['征服の とどけ出は、窓口で うけたまわっています。', '防災無線、わたしが しゃべってるの。聞こえた？', 'きょうは 巨人も UFOも、だいたい 時間どおりね。'] });
  add('girl', 'みさき', { at: [5.4, 18, 0], pitch: 1.55, stops: [{ x: 5.6, z: 24, f: .4, pose: 'crouch', sec: 14 }, { x: 4.6, z: 8, f: -1.6, pose: 'waveBig', sec: 6 }, { x: 5.8, z: -15.8 + 4, f: 2.2, pose: 'idle', sec: 10 }, { x: 3, z: 20, f: -.6, pose: 'crouch', sec: 12 }], lines: ['ねえねえ、カブトムシ見た？', '宇宙人って、あみで つかまえられるんだよ。', '巨人の おなかの音、すっごいの！', 'しゅくだい？　……なんのこと？'] });
}
export function nearestNpc(p, r = 1.9) { let b = null; for (const n of npcs) { const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < r && !n.fly && n !== tractor.driver) { r = d; b = n; } } return b; }

/* ---------- 車・バス・トラクター ---------- */
const tractor = { g: null, x: -60, dir: 1, a: Math.PI / 2, driver: null }; export { tractor };
const COL = Object.keys(CAR); let beamG, beamM;
export function makeCar(kind, color) {
  const g = model(kind, scene); let body; g.children.forEach(m => { if (m.material.envMap && m.material.reflectivity < .3) { body = m.material = m.material.clone(); } }); g.userData.body = body; if (color) body.color.setRGB(...CAR[color]);
  const b = new THREE.Mesh(beamG, beamM); b.position.set(0, .1, 8); g.add(b); g.userData.beam = b; return g;
}
function traffic() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 60, 0, 32, 50, 40); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); beamG = new THREE.PlaneGeometry(7, 13).rotateX(-Math.PI / 2).rotateY(Math.PI); beamM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0xffe8b8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const [kind, color, dir, at, v, len] of [['bus', null, 1, -190, 9, 9], ['sedan', 'silver', -1, 120, 12, 4.2], ['keicar', 'pink', 1, 60, 10, 3.4], ['keitora', 'white', -1, -110, 9, 3.4], ['keicar', 'green', -1, 280, 11, 3.4]]) cars.push({ kind, g: makeCar(kind, color), dir, x: at, z: -10 - dir * 1.2, v, max: v, len, stop: 0, wait: 0, done: false });
  tractor.g = model('tractor', scene); tractor.driver = who.ossan; who.ossan.held = true;
}
function updateCars(dt) {
  const pl = player.pos, night = time.night; beamM.opacity = Math.max(night, time.evening * .5) * .5;
  for (const c of cars) {
    const g = c.g, tg = tangent(c.x), cs = Math.cos(tg); c.z = roadZ(c.x) - c.dir * 1.2 / cs; if (c.wait > 0) { c.wait -= dt; g.visible = false; if (c.wait <= 0) { c.x = -c.dir * 330; c.done = false; if (c.kind !== 'bus') c.g.userData.body.color.setRGB(...CAR[pick(COL)]); } continue; }
    let gap = 1e9; const look = (x, z, w, l = 0) => { const d = (x - c.x) * c.dir - c.len / 2 - l; if (d > -c.len * .4 && Math.abs(z - roadZ(x) + c.dir * 1.2 / cs) * cs < w) gap = Math.min(gap, d); };
    look(pl.x, pl.z, c.kind === 'bus' ? 1.55 : 1.25); for (const n of npcs) if (Math.abs(n.pos.z - roadZ(n.pos.x)) < 4) look(n.pos.x, n.pos.z, 1.5); for (const o of cars) if (o !== c && o.dir === c.dir && !(o.wait > 0) && (o.x - c.x) * c.dir > 0) look(o.x, o.z, 1, o.len / 2);
    if (c.kind === 'bus' && !c.done) { const d = (-53.5 - c.x) * c.dir; if (d > -1) gap = Math.min(gap, d + 3.4); if (d < .8 && c.v < .4) { c.stop += dt; if (c.stop > 7) { c.done = true; c.stop = 0; } } }
    const want = Math.min(alert.on ? c.max * .7 : c.max, Math.max(0, (gap - 3.2) * .9)); c.v += Math.max(-9 * dt, Math.min(2.4 * dt, want - c.v)); c.x += c.v * c.dir * dt * cs; if (want < .3 && gap < 5 && c.kind !== 'bus') { c.honk = (c.honk || 0) + dt; if (c.honk > 5) { c.honk = -9; if (Math.abs(pl.x - c.x) < 9) sfx('horn'); } }
    if (c.x * c.dir > 330) { c.wait = rr(4, 16) * (night > .5 ? 3 : 1); g.visible = false; continue; }
    const ax = pl.x - c.x, az = pl.z - c.z, px = Math.abs(ax * cs - az * Math.sin(tg)), sz = ax * Math.sin(tg) + az * cs, pz = Math.abs(sz), hw = c.kind === 'bus' ? 1.2 : .85; if (px < c.len / 2 + .35 && pz < hw + .35 && !player.lock && Math.abs(pl.y - g.position.y) < 1.2) { const k = Math.sign(sz || 1) * (hw + .37) - sz; pl.x += Math.sin(tg) * k; pl.z += cs * k; }
    g.visible = Math.abs(c.x - cam.position.x) < 300; { const L = c.len * .32, yf = heightAt(c.x + c.dir * L * cs, roadZ(c.x + c.dir * L * cs)), yb = heightAt(c.x - c.dir * L * cs, roadZ(c.x - c.dir * L * cs)); g.position.set(c.x, (yf + yb) / 2 + .08 + Math.sin(c.x * 1.7) * .006 * Math.min(1, c.v), c.z); g.rotation.set(-Math.atan2(yf - yb, L * 2), c.dir * Math.PI / 2 + tg, 0, 'YXZ'); } g.userData.beam.visible = beamM.opacity > .02;
  }
  const T = tractor, o = T.driver; if (o) {
    const tz = laneZ(T.x) - .3, tt = tangent(T.x), near = Math.hypot(pl.x - T.x, pl.z - tz) < 5; if (!near && !T.stop && weather.rain < .5 && time.night < .5) T.x += T.dir * 1.5 * dt * Math.cos(tt); if (T.x > 120) T.dir = -1; if (T.x < -120) T.dir = 1; T.a += wrap(T.dir * Math.PI / 2 + tt - T.a) * (1 - Math.exp(-dt * 1.2));
    T.z = tz; T.g.position.set(T.x, heightAt(T.x, tz) + .03 + Math.sin(T.x * 5) * .012, tz); T.g.rotation.y = T.a; o.pos.set(T.x - Math.sin(T.a) * .5, T.g.position.y, tz - Math.cos(T.a) * .5); o.fly = true; o.pose = 'drive'; o.seat = .98; o.face = T.a; o.want = undefined; o.v = 0;
    if (Math.abs(pl.x - T.x) < 1.6 && Math.abs(pl.z - tz) < 1.1 && !player.lock) pl.z = tz + Math.sign(pl.z - tz || 1) * 1.15;
  } T.g.visible = Math.hypot(T.x - cam.position.x, laneZ(T.x) - cam.position.z) < 220;
}
export const nearestCar = () => { let b = 1e9, v = 0; const p = player.pos; for (const c of cars) if (!(c.wait > 0)) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < b) { b = d; v = c.v / c.max; } } const t = Math.hypot(tractor.x - p.x, laneZ(tractor.x) - p.z); return t < b ? [t, .8, 1] : [b, v, 0]; };

export function initVillagers(s, camera) { scene = s; cam = camera; cast(); traffic(); }
let greet = 0;
export function updateVillagers(dt, now, camera, active) {
  for (const n of npcs) n.update(dt, now); updateCars(dt); updateSays(dt, camera); greet -= dt;
  const p = player.pos; for (const n of npcs) { const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (active && !alert.on && greet < 0 && d < 6 && !n.met && !player.lock) { n.met = true; greet = 6; say(n, pick(time.hour < 10 ? ['おはよう！', 'おはようさん。'] : time.hour < 17 ? ['こんにちは。', 'きょうも暑いねえ。', 'おお、元気そうだな。'] : ['おかえり。', 'こんばんは。'])); } if (d > 25) n.met = false;
    if (d < .55 && !player.lock && !n.fly) { const k = .55 / Math.max(d, .05); p.x = n.pos.x + (p.x - n.pos.x) * k; p.z = n.pos.z + (p.z - n.pos.z) * k; } }
}
