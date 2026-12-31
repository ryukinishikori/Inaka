// 巨人と宇宙人。村の人には、いつものこと
import * as THREE from './three.js';
import { model, MAT } from './assets.js';
import { Rig, POSE } from './rig.js';
import { player, cam } from './player.js';
import { time, weather } from './daynight.js';
import { heightAt, riverZ } from './terrain.js';
import { surfaceAt } from './physics.js';
import { Npc, npcs, who, say, hush, alert, tractor, makeCar } from './villagers.js';
import { spark, splash, burst, puff } from './fx.js';
import { sfx, jingle } from './audio.js';
import { toast } from './memories.js';

const $ = id => document.getElementById(id), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], lerp = (a, b, t) => a + (b - a) * t, V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const FIELD = { x: -2, z: 60 }, inField = () => Math.hypot(player.pos.x - FIELD.x, player.pos.z - FIELD.z);
export const ev = { kind: null, phase: '', t: 0, hp: 0, count: 0, day: {}, queue: null };
let scene, api, tube, ropes = [], shots = [], later = [], cd = {}, dev = {}, giant, ship, ufos = [], aliens = [], beam, ray, laser, objective = '', goal = '', mash = 0, stats;
const after = (s, f) => later.push([s, f]), team = (...a) => a.map(k => who[k]);
const ground = (x, z) => surfaceAt(x, z, 60).y;

export function initEvents(s, a) {
  scene = s; api = a;
  tube = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .62, 10), new THREE.MeshLambertMaterial({ color: 0x9aa84c })); tube.visible = false; player.bones.rf.add(tube);
  const cyl = (r0, r1, c, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 1, 24, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
  beam = cyl(.5, 1, 0x7affc8, .13); ray = cyl(.03, .03, 0xe080ff, .9); laser = cyl(.55, .8, 0xfff0a0, .95);
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1, 7).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0xd8c08a })); m.visible = false; m.frustumCulled = false; scene.add(m); ropes.push(m); }
  const D = (name, by, x, z, how, parts) => { const g = new THREE.Group(); parts(g); g.visible = false; scene.add(g); dev[name] = { name, g, by, x, z, how, st: 'off', a: 0 }; };
  D('mortarA', 'jii', -9, 61, 'carry', g => model('mortar', g)); D('mortarB', 'obasan', 9.5, 60, 'carry', g => model('mortar', g)); D('pump', 'shobo', -2.6, 56.5, 'push', g => model('pumpcar', g));
  D('dish', 'gasu', -18, 60, 'push', g => { model('battery', g); const st = model('stand', g); st.position.set(1.25, 0, 0); const d = model('dish', g); d.position.set(1.25, 1.15, 0); g.userData.dish = d; });
  const t = makeCar('keitora', 'white'); t.visible = false; const l = model('launcher', t); l.position.set(0, .74, -.75); l.rotation.x = -.5; dev.truck = { name: 'truck', g: t, by: 'cook', x: 18, z: 60.5, how: 'drive', st: 'off', a: 0, path: [] };
}
const aim = (m, a, b, r = 1) => { m.visible = true; m.position.copy(a); const d = V(b.x - a.x, b.y - a.y, b.z - a.z), l = d.length(); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.scale.set(r, l, r); };
const bar = (name, v) => { $('boss').hidden = name === null; if (name) { $('bossName').textContent = name; $('bossIn').style.width = Math.max(0, v * 100) + '%'; } };
const quake = (k, x = player.pos.x, z = player.pos.z) => { const d = Math.hypot(player.pos.x - x, player.pos.z - z); player.shake = Math.max(player.shake, k * Math.min(1, 45 / Math.max(20, d))); };
const everyone = (f, gap = .35) => npcs.forEach((n, i) => after(i * gap, () => f(n, i)));

/* ---------- はじまりと終わり ---------- */
export const busy = () => !!ev.kind;
export function start(kind) {
  if (ev.kind) return false; ev.kind = kind; ev.phase = 'call'; ev.t = 0; ev.count++; ev.day[kind] = true; alert.on = true; cd = {}; stats = { me: 0 }; mash = 0; weather.force = 0; later = []; shots = []; hush();
  sfx('siren'); $('says').hidden = false;
  if (kind === 'giant') { toast('防災ひなた村', 'こちらは、ひなた村です。\n巨人が 出ました。手のあいている人は、\nいつもどおり お集まりください。', 6.5); ev.hp = 100; }
  else { toast('防災ひなた村', 'こちらは、ひなた村です。\n宇宙人が 征服に 来ました。\n順番に 対応しますので、お集まりください。', 6.5); }
  const A = kind === 'giant' ? ['おっ、もう そんな時間か。', 'さあ、やるか。', 'はいはい、いま行くよ。', 'きょうは ちょっと早いねえ。', 'よっこらしょ、と。'] : ['おや、また征服かい。', 'さあ、やるか。', 'ＵＦＯだ。洗濯物 入れとこう。', '夕飯までに 終わらせよう。', 'よーし、出動。'];
  npcs.forEach((n, i) => { n.path = []; n.then = null; n.hold(null); n.seat = null; n.pose = 'idle'; n.want = undefined; n.wait = 1e9; after(2.6 + i * .42, () => { say(n, i === 0 ? 'さあ、やるか。' : A[i % A.length], 2.4); if (n === who.ossan) { tractor.driver = null; n.held = n.fly = false; n.pos.x += 1.6; n.pos.z = 67.2; } }); });
  after(4.6, () => deploy(kind)); return true;
}
function deploy(kind) {
  const run = (id, x, z, sp, f) => who[id].go(x, z, sp, f), use = n => { const d = dev[n], w = who[d.by]; d.st = 'move'; d.g.visible = true; w.pose = d.how; if (d.how !== 'drive') w.go(d.x, d.z - 1.6, d.how === 'carry' ? 5 : 4.6, () => settle(d)); };
  use('mortarA'); use('mortarB'); kind === 'giant' ? use('pump') : use('dish');
  const t = dev.truck; t.st = 'wait'; t.g.visible = true; t.p = V(-23, 0, -7.4); t.a = Math.PI / 2; t.g.position.copy(t.p); t.v = 0; who.cook.go(-23.6, -5.6, 4, () => { who.cook.root.visible = false; who.cook.fly = true; who.cook.pos.y = -60; t.st = 'drive'; t.path = [[-6, -8.8], [0, -1], [0, 30], [0, 52], [10, 57], [18, 57.5]]; sfx('horn'); });
  if (kind === 'giant') { run('neesan', 3.4, 66, 5, n => { who.neesan.pose = 'aim'; who.neesan.hold('megaphone'); }); run('ossan', -13, 67, 5, () => { who.ossan.pose = 'waveBig'; }); run('girl', -4.4, 60.5, 5.2, () => { who.girl.pose = 'cheer'; }); run('gasu', 14.6, 60.4, 5.2, () => { who.gasu.pose = 'light'; }); run('baa', -12, 57.6, 4, () => { who.baa.pose = 'idle'; }); run('obaa', 6, 55, 4.6, () => { who.obaa.pose = 'cheer'; }); }
  else for (const [id, x, z, item] of [['neesan', 4, 62, 'megaphone'], ['ossan', -13, 65, 'net'], ['girl', -4.4, 60.5, 'net'], ['shobo', 1, 64, 'sasumata'], ['baa', -24, 55, null], ['obaa', -22, 54, null]]) { if (item && item !== 'megaphone') who[id].hold(item); run(id, x, z, 5, () => { if (item === 'megaphone') { who[id].pose = 'aim'; who[id].hold(item); } }); }
  ev.phase = 'come'; ev.t = 0; goal = 'みんなの所へ いこう（赤い橋の むこう）';
  kind === 'giant' ? giantIn() : aliensIn();
}
function settle(d) { const w = who[d.by]; d.st = 'set'; d.g.position.set(d.x, heightAt(d.x, d.z), d.z); d.g.rotation.set(0, 0, 0); for (let i = 0; i < 8; i++) puff(d.x + rr(-.8, .8), d.g.position.y + .1, d.z + rr(-.6, .6), rr(.5, 1), .8, 0xb8a888); sfx('land'); w.pose = 'light'; w.want = 0; if (d.name === 'pump') { w.go(-4.2, 62.2, 4, () => { w.hold('nozzle'); w.pose = 'aim'; w.want = 0; }); } }
function finish(title, text) {
  ev.phase = 'end'; ev.t = 0; goal = ''; bar(null); api.hint(''); api.gauge(null); player.lock = false; player.pose = null; tube.visible = false; jingle(); api.fun(ev.kind); toast(title, text, 7);
  const L = ['おつかれさん。', 'さ、仕事に もどるか。', 'また 来週なー。', '麦茶、のんでくかい？', 'きょうは 早かったねえ。', 'なべ、火に かけたままだった！']; everyone((n, i) => say(n, L[i % L.length], 2.4), .5); say(who.shobo, ev.kind === 'giant' ? '本日の 巨人、終了！' : '本日の 征服、終了！', 3);
  for (const n of npcs) { n.after = ev.kind === 'giant' ? pick(['さっきの巨人、いい ふみっぷりだったな。', '巨人のあとの 麦茶は うまい。']) : pick(['宇宙人さん、すいか 気に入ってたねえ。', 'つぎの征服は、らいしゅうだって。']); }
  after(6, () => {
    for (const d of Object.values(dev)) { if (d.st === 'off') continue; if (d.how === 'drive') { d.st = 'home'; d.path = [[10, 57], [0, 52], [0, 30], [0, 0], [-6, -8.8], [-23, -7.4]]; continue; } d.st = 'back'; }
    for (const n of npcs) { n.fly = false; n.hold(null); n.lift = 0; const s = n.stops[0], d = Object.values(dev).find(q => q.by === n.id && q.st === 'back'); if (n === who.cook) { if (n.pos.y < -20) { n.pos.set(17, 0, 58); n.fly = false; } } n.pose = d ? d.how : 'idle'; if (n === who.ossan) { n.go(tractor.x + 1.5, 67.2, 1.6, () => { n.held = true; tractor.driver = n; }); continue; } n.go(s.x, s.z, 1.7, () => { if (d) { d.st = 'off'; d.g.visible = false; } n.arrive(s); }); }
    alert.on = false; ev.last = ev.kind; ev.kind = null; ev.phase = ''; weather.force = undefined;
  });
}
function updateDevices(dt) {
  for (const d of Object.values(dev)) {
    const w = who[d.by]; if (d.st === 'move' || d.st === 'back') { const over = d.how === 'carry', f = over ? 0 : 1.15; d.g.position.set(w.pos.x + Math.sin(w.face) * f, w.pos.y + (over ? w.rig.top + .32 : 0), w.pos.z + Math.cos(w.face) * f); d.g.rotation.y = w.face; d.g.visible = w.root.visible || d.st === 'move'; }
    if (d.st === 'drive' || d.st === 'home') {
      const [x, z] = d.path[0] || [d.p.x, d.p.z], dx = x - d.p.x, dz = z - d.p.z, l = Math.hypot(dx, dz); if (l < 1.6) d.path.shift(); d.v += ((d.path.length > 1 ? 11 : 4.5) - d.v) * (1 - Math.exp(-dt * 1.4)); d.a += wrap(Math.atan2(dx, dz) - d.a) * (1 - Math.exp(-dt * 4)); d.p.x += Math.sin(d.a) * d.v * dt; d.p.z += Math.cos(d.a) * d.v * dt; if (Math.random() < dt * 14) puff(d.p.x - Math.sin(d.a) * 1.8, d.p.y + .2, d.p.z - Math.cos(d.a) * 1.8, rr(.4, .8), 1, 0xc0b090);
      if (!d.path.length) { if (d.st === 'home') { d.st = 'off'; d.g.visible = false; } else { d.st = 'set'; d.p.set(d.x, 0, d.z); d.a = 0; const c = who.cook; c.fly = false; c.pos.set(16, ground(16, 59), 59); c.root.visible = true; c.pose = 'light'; c.want = 0; sfx('land'); } }
      d.p.y += (surfaceAt(d.p.x, d.p.z, d.p.y + 1).y - d.p.y) * (1 - Math.exp(-dt * 12)); d.g.position.copy(d.p); d.g.rotation.y = d.a;
    }
    if (d.kick > 0) { d.kick -= dt * 3; d.g.position.y = heightAt(d.x, d.z) - Math.max(0, d.kick) * .08; }
  }
}

/* ---------- 弾：打ち上げ花火・ロケット花火 ---------- */
function fire(kind, a, target, hit, o = {}) { const T = target(); shots.push({ kind, a: a.clone(), p: a.clone(), target, hit, t: 0, dur: o.dur || Math.max(.45, a.distanceTo(T) / (kind === 'shell' ? 34 : 46)), arc: o.arc ?? (kind === 'shell' ? 14 : 4), c: o.c || pick([0xff6040, 0xffd040, 0x60c0ff, 0x80ff90]), m: o.m, off: o.off || 0 }); }
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.t += dt / s.dur; const k = Math.min(1, s.t), T = s.target(); s.p.set(lerp(s.a.x, T.x, k), lerp(s.a.y, T.y, k) + Math.sin(k * Math.PI) * s.arc, lerp(s.a.z, T.z, k)); if (s.off) s.p.x += Math.sin(k * 9 + s.off) * (1 - k) * 1.2;
    if (s.m) { s.m.position.copy(s.p); s.m.rotation.x += dt * 5; } else for (let j = 0; j < 3; j++) spark(s.p.x, s.p.y, s.p.z, rr(-.8, .8), rr(-.8, .8), rr(-1, 1), j ? 0xffc070 : s.c, rr(.2, .5), s.kind === 'shell' ? .6 : .32, 1); if (!s.m && Math.random() < .5) puff(s.p.x, s.p.y, s.p.z, .5, .7, 0xd8d8d8);
    if (k >= 1) { shots.splice(i, 1); if (s.m) scene.remove(s.m); s.hit?.(s.p); }
  }
}
const pop = (p, k) => { burst(p.x, p.y, p.z, k, k > .3 ? 90 : 34, k > .3 ? .95 : .6); for (let i = 0; i < 4; i++) puff(p.x + rr(-2, 2) * k, p.y + rr(-2, 2) * k, p.z, 3.4 * k * 1.6, 1.3, 0xe8e4e0); sfx('boom', k > .3 ? .5 : .28); };
const muzzle = n => { const d = dev[n]; return n === 'truck' ? V(d.g.position.x, 1.6 + d.g.position.y, d.g.position.z + .2) : V(d.x + rr(-.45, .45), heightAt(d.x, d.z) + 1.5, d.z + .3); };
function shootFrom(n, target, hit) {
  const d = dev[n]; if (d.st !== 'set') return false; const a = muzzle(n); if (n === 'truck') { for (let i = 0; i < 6; i++) after(i * .11, () => { const b = a.clone(); b.x += rr(-.35, .35); fire('rocket', b, target, p => hit(p, 1 / 6), { off: rr(1, 6) }); sfx('launch'); }); }
  else { fire('shell', a, target, p => hit(p, 1)); sfx('mortar'); d.kick = 1; for (let i = 0; i < 7; i++) puff(a.x + rr(-.2, .2), a.y, a.z + rr(0, .5), rr(.7, 1.5), 1.2, 0xd8d4cc); } return true;
}
const jetFrom = (p, to, n = 3) => { for (let i = 0; i < n; i++) { const T = 1.45 + rr(-.08, .08); spark(p.x, p.y, p.z, (to.x - p.x) / T + rr(-.6, .6), (to.y - p.y) / T + 4.9 * T + rr(-.6, .6), (to.z - p.z) / T + rr(-.6, .6), 0x7e9cac, T, .42, 9.8); } };

/* ---------- 巨人 ---------- */
const S = 22;
function giantIn() { if (!giant) { giant = { rig: new Rig('giant'), label: '巨人', pos: V(0, 0, 0), tall: 1.98 * S, far: 260 }; giant.rig.root.scale.setScalar(S); scene.add(giant.rig.root); } Object.assign(giant, { z: 268, x: 0, face: Math.PI, act: 'walk', at: 0, next: 5, hitT: 0, seat: null, sit: 0, turn: 0, half: false, said: 0, act2: null, done: false, eat: false }); giant.rig.root.visible = true; }
const gp = h => () => V(giant.x + rr(-1.5, 1.5), giant.pos.y + h * S * (giant.sit > .5 ? .55 : 1), giant.z - .14 * S);
function hurt(k, by = 0) { if (ev.phase !== 'fight') return; ev.hp -= k; giant.hitT = .5; if (by) stats.me += k; if (Math.random() < .16) say(giant, pick(['いたた。', 'まぶしいのう！', 'ひやっこい！', 'こそばゆい！']), 1.6, true); if (Math.random() < .22) sfx('giant', 1.25); }
function foot(z) { quake(.5, giant.x, z); sfx('stomp', Math.min(1, 60 / Math.max(30, Math.hypot(player.pos.x - giant.x, player.pos.z - z)))); for (let i = 0; i < 9; i++) puff(giant.x + rr(-5, 5), giant.pos.y + .5, z + rr(-5, 2), rr(3, 6), 1.8, 0xb8a684); }
function stomp() { foot(giant.z - 3); quake(1.1, giant.x, giant.z); for (const n of npcs) n.hop = 1; if (inField() < 70) { if (!player.air && player.stun <= 0) { player.stun = 1.1; player.vy = 3.4; player.air = true; player.fell = player.pos.y; } else if (player.air) say({ pos: player.pos, tall: 1.6, label: '', pitch: 1.6 }, 'よけた！', 1); } }
function updateGiant(dt, now) {
  const g = giant, r = g.rig, t = now, ph = r.phase; g.at += dt; g.hitT = Math.max(0, g.hitT - dt); let v = 0;
  if (ev.phase === 'come') { v = 9.5; g.z -= v * dt; if (g.z < 220 && !g.said) { g.said = 1; say(g, 'うおおおーい！', 3, true); sfx('giant', 1); } if (g.z < 176 && g.said === 1) { g.said = 2; say(who.ossan, '田んぼは 踏むなよーー！', 3); } if (g.z < 160 && g.said === 2) { g.said = 3; say(g, 'ふまん ふまん。道を あるく。', 3, true); } if (g.z <= 118) { g.said = 0; ev.phase = 'fight'; ev.t = 0; g.act = 'roar'; g.at = 0; say(g, 'ことしも きたぞー！', 3, true); sfx('giant', .9); say(who.neesan, 'まずは 花火から どうぞー！', 2.6); goal = 'ボタンで 攻撃！　筒や 軽トラの そばだと 大技'; } }
  if (ev.phase === 'leave') { v = 10; g.z += v * dt; if (g.z > 285) { r.root.visible = false; ev.phase = 'gone'; } }
  const want = ev.phase === 'leave' ? 0 : Math.PI; g.face += wrap(want - g.face) * (1 - Math.exp(-dt * 1.3)); g.sit += ((g.seat === null ? 0 : 1) - g.sit) * (1 - Math.exp(-dt * 3.4));
  if (v) { r.walk(dt, v, S); if (Math.floor(ph / Math.PI) !== Math.floor(r.phase / Math.PI)) foot(g.z); if (ev.phase === 'leave') r.set({ ru: -2.7, rf: -.3 + Math.sin(t * 3) * .4, ro: .2 }, 5, dt); }
  else if (ev.phase === 'fight') {
    if (g.at > g.next && !g.act2) { g.act2 = pick(['stomp', 'stomp', 'swat', 'roar']); g.at = 0; if (g.act2 === 'stomp') { say(g, 'どすーん！', 1.4, true); objective = 'くるぞ！　ジャンプで よけろ！'; } if (g.act2 === 'roar') { say(g, 'がおーー！', 1.6, true); sfx('giant', .85); } }
    let q = { ...POSE.idle(t * .5), lu: -.35 + Math.sin(t * .9) * .12, ru: -.35 - Math.sin(t * .9) * .12, lo: .32, ro: .32, lf: -.6, rf: -.6, tx: .1, hx: .16, lo2: .02, ro2: .02 }, k = 4;
    if (g.hitT > 0) { q = { ...q, lu: -1.6, ru: -1.4, lf: -1.5, rf: -1.6, li: .5, ri: .5, tx: -.12, hx: -.2, hz: Math.sin(t * 9) * .12 }; k = 7; }
    if (g.act2 === 'stomp') { if (g.at < 1.35) { q = { ...q, lt: -1.15, ls: 1.35, lo: .9, ro: .9, tz: -.1 }; k = 4; } else { q = { ...q, lt: 0, ls: .05 }; k = 18; if (!g.done) { g.done = true; after(.12, () => { stomp(); objective = ''; }); } if (g.at > 2.1) { g.act2 = null; g.done = false; g.next = rr(4.5, 7); g.at = 0; } } }
    else if (g.act2 === 'swat') { const s = g.at / 1.6; q = { ...q, ru: -1.5, rf: -.3, ro: .9 - s * 1.7, ty: .5 - s * 1.1 }; k = 6; if (g.at > 1.6) { g.act2 = null; g.at = 0; g.next = rr(3, 6); quake(.15); } }
    else if (g.act2 === 'roar') { q = { ...q, lu: -2.6, ru: -2.6, lo: .5, ro: .5, hx: -.35, tx: -.12 }; if (g.at > 1.9) { g.act2 = null; g.at = 0; g.next = rr(3, 6); } }
    r.set(q, k, dt); r.set({ px: 0, y: 0 }, 4, dt);
    if (ev.hp < 50 && !g.half) { g.half = true; say(g, 'ぐぬぬ……　はら へった！', 2.6, true); sfx('giant', .7); say(who.shobo, 'もうひと押し！　放水、強めー！', 2.6); }
    if (ev.hp <= 16) ropeStart();
  } else if (ev.phase === 'rope') { const m = mash; r.set({ ...POSE.idle(t), lu: -1.1 + Math.sin(t * 5) * .5, ru: -1.1 - Math.sin(t * 5) * .5, lo: .8, ro: .8, tz: Math.sin(t * 4) * .06 * (1 + m), tx: -.1 - m * .2, lt: -.55 * m, ls: .3, hx: -.1 }, 5, dt); }
  else if (g.seat !== null) r.set({ ...POSE.idle(t), lt: -1.42, rt: -1.42, ls: .5, rs: .5, lo2: .16, ro2: .16, tx: .22, hx: .1, lu: g.eat ? -.7 : .25, ru: g.eat ? -.7 : .25, lf: g.eat ? -2.0 + Math.sin(t * 7) * .1 : -.1, rf: g.eat ? -2.0 + Math.sin(t * 7) * .1 : -.1, li: g.eat ? .6 : 0, ri: g.eat ? .6 : 0, lo: g.eat ? 0 : .3, ro: g.eat ? 0 : .3 }, 4, dt);
  g.pos.set(g.x, Math.min(heightAt(g.x, g.z), 14), g.z); r.apply(g.seat === null ? null : lerp(.9, .1, Math.min(1, g.sit))); r.root.position.copy(g.pos); r.root.rotation.y = g.face; g.tall = g.seat === null ? 1.98 * S : 1.2 * S;
}
function ropeStart() {
  ev.phase = 'rope'; ev.t = 0; ev.hp = 16; mash = 0; giant.act2 = null; objective = ''; goal = 'れんだ！　みんなで ひっぱれ！'; api.gauge(0); say(who.jii, 'いまだ！　つなを かけろ！', 2.6); sfx('launch'); api.cancel();
  ['ossan', 'girl', 'neesan', 'shobo', 'obasan', 'gasu', 'cook', 'obaa'].forEach((id, i) => { const n = who[id], s = i % 2 ? 1 : -1; n.hold(null); n.go(s * 2.1 + rr(-.1, .1), 65.6 - (i >> 1) * 1.6, 6, () => { n.pose = 'pull'; n.want = 0; }); });
  if (inField() < 55) { player.pos.set(0, ground(0, 66), 66.4); player.face = 0; look(0, 118, 1.3); }
}
function ropeDone() {
  ev.phase = 'down'; ev.t = 0; api.gauge(null); goal = ''; player.lock = false; player.pose = null; giant.seat = .1; ropes.forEach(m => m.visible = false); bar(null);
  after(.45, () => { foot(giant.z); foot(giant.z - 8); quake(2.2, giant.x, giant.z); sfx('boom', .9); npcs.forEach(n => { n.hop = 1; n.pose = 'cheer'; }); say(who.ossan, '田んぼは セーフ！', 2.6); }); after(1.8, () => say(giant, 'まいった〜……　はらが へって ちからが でん。', 4, true));
  after(4.8, () => { say(who.baa, 'ほれ、おむすび。ひとつ 食べていきな。', 3); }); after(6.6, () => { const m = model('onigiri', scene); m.scale.setScalar(4.2); say(who.jii, 'おむすび、発射！', 2); sfx('mortar'); dev.mortarA.kick = 1; fire('shell', muzzle('mortarA'), () => V(giant.x, giant.pos.y + .62 * S, giant.z - .34 * S), () => { giant.eat = true; const h = model('onigiri', giant.rig.root); h.scale.setScalar(.22); h.position.set(0, .6, .3); giant.oni = h; sfx('eat'); }, { m, dur: 1.8, arc: 16 }); });
  after(9.6, () => say(giant, 'もぐもぐ……　うまい！！', 3, true)); after(11, () => sfx('eat')); after(13, () => { giant.eat = false; giant.rig.root.remove(giant.oni); say(giant, 'ごちそうさま。また くるわ。', 3.4, true); giant.seat = null; npcs.forEach(n => { n.pose = 'wave'; n.want = 0; n.hold(null); }); }); after(15.4, () => { ev.phase = 'leave'; say(who.baa, 'またおいでー。こんどは 歯をみがいて おいで。', 3.4); });
  after(20, () => finish('巨人を おいはらった！', `みんなで食べた おむすびは、\nいつもより おいしかった。${stats.me > 45 ? '\n「きょうの一番は、おまえだ」と、げんさん。' : ''}`));
}

/* ---------- 宇宙人 ---------- */
const SHIP = V(0, 44, 130);
function aliensIn() {
  if (!ship) { ship = { g: model('mothership', scene), label: '母船', pos: V(0, 0, 0), tall: -9, far: 300 }; ship.g.scale.setScalar(.85); for (let i = 0; i < 4; i++) ufos.push({ g: model('ufo', scene) }); for (let i = 0; i < 8; i++) { const a = new Npc('alien' + i, '宇宙人', { body: 'alien', shadow: false, pitch: 2.1, ghost: true }); aliens.push(a); } }
  ship.g.visible = true; ship.st = 'in'; ship.k = 0; ship.tilt = 0; ev.hp = 12; sfx('ufo', 3); after(3, () => say(ship, 'チキュウノ　ミナサン。セイフク　シマス。', 4, true)); after(6, () => say(who.neesan, 'では、こちらの番号札を 取って お待ちください。', 3.4));
  aliens.forEach((a, i) => { a.root.visible = false; a.fly = true; a.pos.set(0, -80, 90); a.st2 = 'wait'; a.hold(null); a.seat = null; a.pose = 'float'; a.path = []; a.want = undefined; a.lift = 0; after(6.5 + i * .55, () => { a.st2 = 'drop'; a.root.visible = true; a.pos.set(rr(-22, 12), 26, rr(53, 66)); a.pose = 'float'; if (i % 3 === 0) say(a, pick(['チキュウハ　ワレワレノモノ', 'ワレワレハ　ウチュウジンダ', 'ナツヤスミモ　イタダク']), 3); }); });
  ufos.forEach((u, i) => { u.hp = 2; u.st = 'in'; u.a = i * Math.PI / 2; u.r = 13 + i * 3.5; u.h = 11 + i * 1.6; u.k = 0; u.g.visible = false; after(4 + i * .7, () => { u.g.visible = true; u.st = 'fly'; }); u.p = SHIP.clone(); u.cool = rr(3, 8); });
}
function catchAlien(a, mine) {
  if (a.st2 !== 'free') return; a.st2 = 'caught'; ev.hp--; if (mine) stats.me += 8; sfx('caught'); say(a, pick(['ツカマッタ', 'アミハ　ズルイ', 'コウサンデス']), 2); for (let i = 0; i < 10; i++) spark(a.pos.x, a.pos.y + 1, a.pos.z, rr(-2, 2), rr(1, 3), rr(-2, 2), 0x90ffd0, .5, .12, 4); const i = aliens.filter(q => q.st2 === 'caught').length - 1;
  a.pose = 'idle'; a.lift = 0; a.go(-27 + i * 1.35, 52.4, 3.6, () => { a.want = 0; a.pose = 'eat'; a.seat = .12; if (i % 2 === 0) say(a, pick(['スイカ　ウマイ', 'アマイ　ナンダコレ', 'オカワリ']), 2.4); });
}
const ufoFree = () => ufos.filter(u => u.st === 'fly' && u.k > .8), ufoAt = u => () => u.p.clone();
function hitUfo(u, k, mine) { if (u.st !== 'fly') return; u.hp -= k; u.jolt = 1; if (mine) stats.me += k * 5; if (u.hp <= .05) { u.st = 'fall'; u.v = 0; ev.hp--; sfx('fall'); say({ pos: u.p, tall: 1, label: 'ＵＦＯ', far: 90, pitch: 2 }, 'アーレー', 2); } }
function floatUp(n) { n.floatT = 2.4; if (n !== player) { n.pose0 = n.pose; n.pose = 'float'; } sfx('zap'); }
function updateAliens(dt, now) {
  const s = ship; s.k = Math.min(1, s.k + dt / (s.st === 'out' ? 3.2 : 6)); const e = s.st === 'out' ? s.k ** 3 : 1 - (1 - s.k) ** 3; s.pos.copy(SHIP); if (s.st === 'out') { s.pos.y += e * 520; s.pos.z += e * 700; if (s.k >= 1) s.g.visible = false; } else { s.pos.y += (1 - e) * 170; s.pos.z += (1 - e) * 260; } s.pos.y += Math.sin(now * .6) * 1.2; s.g.position.copy(s.pos); s.tilt *= 1 - Math.min(1, dt * .8); s.g.rotation.set(Math.sin(now * .7) * .03 + s.tilt * Math.sin(now * 9) * .12, now * .12, s.tilt * .25);
  for (const u of ufos) {
    if (u.st === 'fly') { u.k = Math.min(1, u.k + dt / 2.4); u.a += dt * (.55 + u.r * .008); u.jolt = Math.max(0, (u.jolt || 0) - dt); const x = -4 + Math.cos(u.a) * u.r, z = 62 + Math.sin(u.a) * u.r * .55, y = u.h + Math.sin(now * 1.7 + u.r) * 1.1; u.p.set(lerp(SHIP.x, x, u.k), lerp(SHIP.y - 6, y, u.k), lerp(SHIP.z, z, u.k)); u.g.rotation.set(Math.sin(now * 2) * .12 + u.jolt * Math.sin(now * 40) * .5, now * 2, Math.cos(now * 1.6) * .12); }
    else if (u.st === 'fall') { u.v += 9 * dt; u.p.y -= u.v * dt; u.p.z += (riverZ(u.p.x) - u.p.z) * dt * 1.4; u.g.rotation.x += dt * 7; u.g.rotation.z += dt * 4; if (Math.random() < dt * 30) puff(u.p.x, u.p.y, u.p.z, 1.8, 1.3, 0x504c4c); if (u.p.y < -.2) { u.st = 'off'; u.g.visible = false; splash(u.p.x, u.p.z, 4); sfx('bigsplash'); } }
    u.g.position.copy(u.p);
  }
  for (const a of aliens) {
    if (a.st2 === 'drop') { a.pos.y -= 7 * dt; const y = ground(a.pos.x, a.pos.z); aim(beam, V(a.pos.x, y, a.pos.z), s.pos, 1); beam.scale.x = beam.scale.z = 1.6; if (a.pos.y <= y) { a.pos.y = y; a.fly = false; a.st2 = 'free'; a.pose = 'idle'; a.cool = rr(2, 6); a.think = 0; } }
    if (a.st2 === 'free') {
      a.think -= dt; a.cool -= dt; if (a.think < 0 && !a.path.length) { a.think = rr(.6, 2); a.go(rr(-22, 14), rr(53, 66.5), 2.5); a.pose = 'tele'; }
      if (a.cool < 0 && ev.phase === 'fight') { a.cool = rr(5, 10); const c = [...npcs.filter(n => !n.fly && !(n.floatT > 0)), player].filter(n => Math.hypot(n.pos.x - a.pos.x, n.pos.z - a.pos.z) < 13); if (c.length) { const n = pick(c); if (n !== player || !(player.lock || player.stun > 0)) { a.face = Math.atan2(n.pos.x - a.pos.x, n.pos.z - a.pos.z); aim(ray, V(a.pos.x, a.pos.y + .8, a.pos.z), V(n.pos.x, n.pos.y + .8, n.pos.z)); after(.25, () => { ray.visible = false; }); if (n === player) { floatUp(player); player.stun = 2.2; objective = 'ふわふわ光線だ〜'; after(2.2, () => { objective = ''; }); } else { floatUp(n); say(n, pick(['おお、腰が らくだ。', 'たかい たかーい。', 'またこれか。', '見晴らしが いいねえ。']), 2); } } } }
    }
    if (a.root.visible || a.st2 !== 'wait') { a.update(dt, now); a.root.visible = a.st2 !== 'gone' && a.st2 !== 'wait'; }
  }
  if (!aliens.some(a => a.st2 === 'drop' || a.st2 === 'lift')) beam.visible = false;
  if (ev.phase === 'come' && aliens.every(a => a.st2 !== 'wait' && a.st2 !== 'drop')) { ev.phase = 'fight'; ev.t = 0; goal = 'あみで 宇宙人、花火で ＵＦＯ！'; say(who.jii, 'かかれー！', 2); }
  if (ev.phase === 'fight') {
    // 村の人もつかまえる
    for (const id of ['shobo', 'ossan', 'girl']) { const n = who[id]; if (n.floatT > 0) continue; n.hunt = (n.hunt ?? rr(0, 4)) - dt; const f = aliens.filter(a => a.st2 === 'free'); if (!f.length) { n.path = []; n.pose = 'cheer'; continue; } let b = f[0], bd = 1e9; for (const a of f) { const d = Math.hypot(a.pos.x - n.pos.x, a.pos.z - n.pos.z); if (d < bd) { bd = d; b = a; } } if (n.hunt < 0) { n.path = [[b.pos.x, b.pos.z]]; n.speed = 3.1; if (bd < 1.1) { catchAlien(b); n.hunt = rr(10, 16); n.path = []; n.pose = 'cheer'; say(n, pick(['一匹！', 'はい、つぎー。', 'ごめんよー。']), 1.6); } } }
    if (ev.hp <= 0) chargeStart();
  }
}
function chargeStart() {
  ev.phase = 'charge'; ev.t = 0; mash = 0; api.gauge(0); goal = 'れんだ！　みんなで じゅうでん！'; say(ship, 'ボセンガ　アイテダ！', 3, true); after(1.2, () => say(who.gasu, 'パラボラ砲、いくぞ！　みんな まわせー！', 3)); api.cancel(); const D = dev.dish; ['jii', 'girl', 'shobo', 'ossan', 'gasu', 'neesan'].forEach((id, i) => { const n = who[id], a = i / 6 * Math.PI * 2; n.hold(null); n.go(D.x - .1 + Math.cos(a) * 1.7, D.z + Math.sin(a) * 1.7 - .3, 5.5, () => { n.pose = 'pull'; n.look(D.x, D.z); }); });
  if (inField() < 55) { player.pos.set(D.x + 4.6, ground(D.x + 4.6, 58), 58); player.face = -1.2; look(0, 130, 1.6); }
}
function chargeDone() {
  ev.phase = 'win'; ev.t = 0; api.gauge(null); goal = ''; player.lock = false; player.pose = null; bar(null); say(who.gasu, '発射ーーー！', 1.6); sfx('laser'); after(.35, () => { ev.laser = 1.9; ship.tilt = 1.4; quake(1.2); }); for (let i = 0; i < 9; i++) after(.6 + i * .2, () => { const p = ship.pos; burst(p.x + rr(-26, 26), p.y + rr(-4, 4), p.z - rr(4, 28), .42, 90, 1.3); sfx('boom', .4); });
  after(3.4, () => say(ship, 'マイリマシタ。キョウハ　カエリマス。', 3.4, true)); after(3.6, () => npcs.forEach(n => { n.pose = 'cheer'; n.path = []; })); after(6.2, () => say(who.obaa, 'ほれ、おみやげ。すいか 持ってきな。', 3)); after(8.6, () => { say(aliens[0], 'スイカ　アリガトウ', 2.6); npcs.forEach(n => { n.pose = 'wave'; n.want = 0; }); });
  after(10, () => aliens.forEach((a, i) => after(i * .3, () => { a.st2 = 'lift'; a.fly = true; a.seat = null; a.pose = 'float'; a.path = []; sfx('ufo', .5); }))); after(15, () => { aliens.forEach(a => { a.st2 = 'gone'; a.root.visible = false; }); beam.visible = false; ship.st = 'out'; ship.k = 0; sfx('ufo', 2.4); say(ship, 'マタ　ライシュウ', 2.4, true); });
  after(18.4, () => finish('地球は まもられた！', `宇宙人は すいかを もって 帰っていった。\n来週の 予約も していった。${stats.me > 40 ? '\n「あみの つかいかた、うまくなったねえ」' : ''}`));
}

/* ---------- 主人公のボタン ---------- */
function look(x, z, sec = 1) { ev.cam = { t: sec, yaw: Math.atan2(player.pos.x - x, player.pos.z - z) }; }
const ready = k => !(cd[k] > 0), nearDev = r => { let b = null; for (const n of ['mortarA', 'mortarB', 'truck', 'pump']) { const d = dev[n]; if (d.st !== 'set') continue; const q = Math.hypot(d.x - player.pos.x, d.z - player.pos.z) - (n === 'truck' ? 1 : 0); if (q < r) { r = q; b = n; } } return b; };
const handTip = () => player.bones.rf.localToWorld(V(0, -.05, .05));
export function button() {               // いま押せること。null ならふだんの遊び
  if (!ev.kind) return null; const f = inField();
  if (ev.phase === 'rope') return f < 60 ? { label: 'ひっぱれ！', go: () => { mash += .052; sfx('creak'); buzz(); quake(.12); } } : null;
  if (ev.phase === 'charge') return f < 60 ? { label: 'じゅうでん！', go: () => { mash += .05; sfx('plip', 1 + mash * 2); buzz(); const D = dev.dish; for (let i = 0; i < 6; i++) spark(D.x + rr(-.5, .5), D.g.position.y + .7, D.z, rr(-2, 2), rr(1, 4), rr(-2, 2), 0xffe070, .4, .1, 6); } } : null;
  if (ev.phase !== 'fight' || f > 70) return null; const d = nearDev(2.7), G = ev.kind === 'giant';
  if (!G) { const a = aliens.filter(q => q.st2 === 'free').map(q => [Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z), q]).sort((p, q) => p[0] - q[0])[0]; if (a && a[0] < 2.5) return { label: 'つかまえる！', go: () => { if (player.swing > 0) return; player.face = Math.atan2(a[1].pos.x - player.pos.x, a[1].pos.z - player.pos.z); player.swing = 1; sfx('swish'); after(.16, () => { if (Math.hypot(a[1].pos.x - player.pos.x, a[1].pos.z - player.pos.z) < 2.7) catchAlien(a[1], true); }); } }; if (!ufoFree().length) return d ? null : { label: 'あみをふる', go: swingNet }; }
  const tgt = () => { if (G) return gp(rr(1.05, 1.6)); const u = ufoFree().sort((a, b) => a.p.distanceTo(player.pos) - b.p.distanceTo(player.pos))[0]; return u ? Object.assign(ufoAt(u), { u }) : null; };
  if (d === 'pump') return G ? { label: 'ほうすい！', wait: !ready('pump'), go: () => { cd.pump = 1.2; ev.jet = 1.1; hurt(3, 1); sfx('jet'); } } : null;
  if (d) return { label: d === 'truck' ? 'ロケット はっしゃ！' : '点火！', wait: !ready(d), go: () => { const T = tgt(); if (!T) return; cd[d] = d === 'truck' ? 4.5 : 2.6; shootFrom(d, T, (p, k) => { pop(p, d === 'truck' ? .13 : .5); G ? hurt(6.5 * k, 1) : hitUfo(T.u, 2 * k, 1); }); if (d !== 'truck') { player.pose = 'light'; after(.35, () => { player.pose = 'ears'; }); after(1, () => { player.pose = null; }); } } };
  return { label: 'ロケット花火', wait: !ready('hand'), go: () => { const T = tgt(); if (!T) return; cd.hand = .8; ev.aimT = 1.2; player.face = Math.atan2(T().x - player.pos.x, T().z - player.pos.z); fire('rocket', handTip(), T, p => { pop(p, .16); G ? hurt(1.7, 1) : hitUfo(T.u, .7, 1); }); sfx('launch'); } };
}
const swingNet = () => { if (player.swing <= 0) { player.swing = 1; sfx('swish'); } }, buzz = () => { try { navigator.vibrate?.(18); } catch { /* 非対応 */ } };
export const canRush = () => ev.kind && ['come', 'fight', 'rope', 'charge'].includes(ev.phase) && inField() > 62;
export function rush() { api.fade(() => { player.bike = false; player.pos.set(-3, ground(-3, 53), 53); player.face = 0; look(0, 120, .01); }); }

/* ---------- 毎フレーム ---------- */
export function updateEvents(dt, now, idle) {
  if (time.hour < 7) ev.day = {};
  if (!ev.kind) {
    const h = time.hour, want = h > 12.8 && h < 16 && !ev.day.giant ? 'giant' : h > 17.2 && h < 19 && !ev.day.alien ? 'alien' : null; ev.hold = want ? (ev.hold || 0) + dt : 0; if (want && (idle || ev.hold > 25)) { api.cancel(); start(want); }
    updateDevices(dt); updateShots(dt); return;
  }
  ev.t += dt; for (const k in cd) cd[k] -= dt; for (let i = later.length - 1; i >= 0; i--) { later[i][0] -= dt; } const due = later.filter(l => l[0] <= 0); later = later.filter(l => l[0] > 0); due.forEach(l => l[1]());
  if (!ev.kind) return; updateDevices(dt); updateShots(dt);
  for (const n of npcs) { if (n.hop > 0) { n.hop -= dt * 2.2; n.lift = Math.sin(Math.max(0, n.hop) * Math.PI) * .45; } if (n.floatT > 0) { n.floatT -= dt; n.lift = Math.sin(Math.min(1, (2.4 - n.floatT) / 2.4) * Math.PI) * 2.1; n.path.length && (n.floatHold = true); if (n.floatT <= 0) { n.lift = 0; n.pose = n.pose0 || 'idle'; } } }
  if (player.floatT > 0) { player.floatT -= dt; player.lift = Math.sin(Math.min(1, (2.4 - player.floatT) / 2.4) * Math.PI) * 1.9; if (player.floatT <= 0) player.lift = 0; }
  const G = ev.kind === 'giant', near = inField();
  if (G && giant?.rig.root.visible) updateGiant(dt, now); if (!G && ship && ev.phase !== 'call') updateAliens(dt, now);
  if (ev.phase === 'fight') {
    ev.ai = (ev.ai ?? 1) - dt; if (ev.ai < 0) { ev.ai = G ? rr(1.6, 2.6) : rr(2.4, 4); const n = pick(['mortarA', 'mortarB', 'truck']); if (dev[n].st === 'set') { if (G) shootFrom(n, gp(rr(1.05, 1.6)), (p, k) => { pop(p, n === 'truck' ? .13 : .45); hurt(3 * k); }); else { const u = pick(ufoFree()); if (u) { const miss = Math.random() < .55; shootFrom(n, miss ? () => u.p.clone().add(V(4, 3, 2)) : ufoAt(u), (p, k) => { pop(p, n === 'truck' ? .13 : .4); if (!miss) hitUfo(u, 1.2 * k); }); } } if (Math.random() < .3) say(who[dev[n].by], pick(['たーまやー！', 'かーぎやー！', 'つぎ、いくぞー！', 'よーく ねらえー。']), 1.8); } }
    if (G && dev.pump.st === 'set' && who.shobo.item === 'nozzle') { const p = who.shobo.rig.handR.getWorldPosition(V(0, 0, 0)); jetFrom(p, gp(1.35)(), 2); ev.hp -= dt * .55; }
    bar(G ? '巨人' : 'ちきゅう征服', G ? ev.hp / 100 : ev.hp / 12);
  }
  if (ev.jet > 0) { ev.jet -= dt; const d = dev.pump; jetFrom(V(player.pos.x, player.pos.y + 1, player.pos.z), gp(1.5)(), 5); if (d) player.face = Math.atan2(giant.x - player.pos.x, giant.z - player.pos.z); }
  if (ev.phase === 'rope' || ev.phase === 'charge') { mash = Math.max(0, mash - dt * .045 + dt * (near > 60 ? .075 : ev.t > 14 ? .1 : .035)); api.gauge(Math.min(1, mash)); if (near < 60) { player.lock = true; player.pose = 'pull'; } if (ev.phase === 'rope') { const b = giant.rig.b, q = V(0, 0, 0); ropes.forEach((m, i) => { b[i ? 'calf_r' : 'calf_l'].o.getWorldPosition(q); aim(m, V(i ? 2.1 : -2.1, ground(0, 66) + .95, 60.5), V(q.x, q.y - 4, q.z)); }); } if (mash >= 1) ev.phase === 'rope' ? ropeDone() : chargeDone(); }
  if (dev.dish.st === 'set' && ship) { const d = dev.dish.g.userData.dish, w = V(0, 0, 0); d.getWorldPosition(w); const t = ship.pos; d.rotation.order = 'YXZ'; d.rotation.y = Math.atan2(t.x - w.x, t.z - w.z); d.rotation.x = -Math.atan2(t.y - w.y, Math.hypot(t.x - w.x, t.z - w.z)); if (ev.laser > 0) { ev.laser -= dt; aim(laser, w, t, 1 + Math.sin(now * 50) * .2); laser.visible = ev.laser > 0; } }
  for (const a of aliens) if (a.st2 === 'lift') { a.lift += dt * 9; aim(beam, V(-22, ground(-22, 52), 52.4), ship.pos, 1); beam.scale.x = beam.scale.z = 7; if (a.lift > 40) a.root.visible = false; }
  ev.aimT = (ev.aimT || 0) - dt; const hand = ev.kind && ['fight', 'come'].includes(ev.phase) && near < 70 && !player.lock && !player.bike && (G || ev.aimT > 0); tube.visible = !!hand; if (!player.lock && !player.bike) player.hold = hand ? 'gun' : ev.phase === 'end' ? 'net' : player.hold === 'gun' ? 'net' : player.hold;
  if (ev.cam) { const c = ev.cam; c.t -= dt; cam.yaw += wrap(c.yaw - cam.yaw) * (1 - Math.exp(-dt * 5)); cam.pitch += (-.24 - cam.pitch) * (1 - Math.exp(-dt * 4)); if (c.t <= 0) ev.cam = null; }
  if (ev.phase === 'fight' && !ev.seen && near < 40) { ev.seen = true; look(0, 120, 1.4); } if (ev.phase === 'call') ev.seen = false;
  const far = near > 62 && ev.phase !== 'end' && ev.phase !== 'call'; api.hint(objective || (goal ? goal + (far ? `　あと ${Math.round(near)}m` : '') : ''));
}
export const debug = { get giant() { return giant; }, get aliens() { return aliens; }, get ufos() { return ufos; }, dev, set mash(v) { mash = v; } };
