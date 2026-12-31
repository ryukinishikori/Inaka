// 襲来イベントの進行。前ぶれ → 警報 → 迎えうつ → 絶体絶命 → 決着 → 日常
import * as THREE from './three.js';
import { model } from './assets.js';
import { quality } from './ground.js';
import { player, cam } from './player.js';
import { time, weather, mood } from './daynight.js';
import { heightAt, at, laneZ } from './terrain.js';
import { npcs, who, say, hush, alert, tractor, TOOL, SIZE } from './villagers.js';
import { spark, splash, burst, puff } from './fx.js';
import { sfx, jingle, tension } from './audio.js';
import { toast } from './memories.js';
import { KIND, ORDER } from './kinds.js';
import { FOES, ground } from './foes.js';

const $ = id => document.getElementById(id), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), V = (x, y, z) => new THREE.Vector3(x, y, z), buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* 対応していない */ } };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), P = (u, v, h = 0) => { const [x, y, z] = ground(u, v); return V(x, y + h, z); };
export const ev = { kind: null, phase: '', t: 0, hp: 0, count: 0, day: {}, last: null };
let scene, api, K, root, mob, boss, props = [], later = [], shots = [], lines = [], marks = [], items = {}, item = null, cone, cd = 0, mash = 0, hold = false, strikeT = 0, bat = null, film = null, clock = 0, chat = 0, flash = 0, ember, goT = 0, beatN = 0, taught = 0;
export const busy = () => !!ev.kind;
const after = (t, f) => later.push([clock + t, f]);

export function initEvents(s, a) {
  scene = s; api = a; root = new THREE.Group(); scene.add(root);
  const g = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).translate(0, .5, 0);
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); lines.push({ m, t: 0 }); }
  for (let i = 0; i < 4; i++) { const o = new THREE.Group(), mk = (r0, r1, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3018, transparent: true, opacity: op, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = 3; o.add(m); return m; }; o.a = mk(.93, 1, .9); o.b = mk(.0, 1, .2); o.c = mk(.95, 1, .9); o.visible = false; scene.add(o); marks.push({ o, t: 0 }); }
  cone = new THREE.Mesh(new THREE.CylinderGeometry(4.2, .12, 34, 24, 1, true).translate(0, 17, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float k,e; void main(){ k=position.z/34.; vec3 n=normalize(normalMatrix*vec3(position.xy,0.)),v=normalize((modelViewMatrix*vec4(position,1.)).xyz); e=abs(dot(n,v)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float k,e; uniform float a; void main(){ gl_FragColor=vec4(vec3(1.,.9,.62)*pow(1.-k,1.6)*.42*e*e*a,1.); }' })); cone.visible = false; cone.frustumCulled = false; scene.add(cone);
}
/* ---------- 小さな部品 ---------- */
const quake = (k, p = player.pos) => { const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z); player.shake = Math.max(player.shake, k * Math.min(1, 42 / Math.max(20, d))); };
// 2点をむすぶ光・ひも。b は関数でもよい（追いかける）
function line(a, b, color, r, life, glow = true, op = 1) { const l = lines.find(q => !(q.t > 0)); if (!l) return null; l.a = a; l.b = b; l.t = l.T = life; l.r = r; l.o = op; l.m.material.color.set(color); l.m.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending; l.m.visible = true; return l; }
function updateLines(dt) { for (const l of lines) { if (!(l.t > 0)) continue; l.t -= dt; if (l.t <= 0) { l.m.visible = false; continue; } const a = typeof l.a === 'function' ? l.a() : l.a, b = typeof l.b === 'function' ? l.b() : l.b, d = b.clone().sub(a), n = d.length() || 1; l.m.position.copy(a); l.m.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(n)); l.m.scale.set(l.r, n, l.r); l.m.material.opacity = l.o * Math.min(1, l.t / Math.min(l.T, .35)); } }
function volt(a, b, r = .09, c = 0xa8d0ff) { let p = a.clone(); const n = 4; for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(a.distanceTo(b) * .055)); line(p, q, c, r, .22); p = q; } }
const caption = (who_, text) => { const c = $('cap'); c.textContent = ''; if (who_) { const i = document.createElement('i'); i.textContent = who_; c.append(i); } c.append(text || ''); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); };
const speak = pair => { const n = who[pair[0]]; caption(n?.label || '', pair[1]); sfx('blip', n?.pitch || 1); };
const flashNow = (k, c = '#fff') => { flash = Math.max(flash, k); $('flash').style.background = c; };

/* ---------- 弾・道具 ---------- */
const STY = { rocket: { v: 55, up: 7, c: 0xffa050 }, bolt: { v: 130, up: 0, c: 0x80ffd8 }, water: { v: 40, up: 4, c: 0xb8dcf0 }, hook: { v: 60, up: 5, c: 0xb09060 }, smoke: { v: 34, up: 3, c: 0xe8e4dc }, volt: { v: 260, up: 0, c: 0xa8d0ff }, pulse: { v: 62, up: 0, c: 0xffe0a0 }, ofuda: { v: 46, up: 3, c: 0xfff0c0 }, ball: { v: 95, up: 9, c: 0xffd080 }, taru: { v: 38, up: 9, c: 0xc89060 }, salt: { v: 42, up: 5, c: 0xffffff }, light: { v: 300, up: 0, c: 0xffe8a8 } };
function shoot(style, from, target, done, big = 1) {       // target() は狙う点
  const S = STY[style] || STY.rocket, to = target(), T = Math.max(.05, from.distanceTo(to) / S.v); let m = null;
  if (style === 'taru' || style === 'ofuda') { m = model(style); m.scale.setScalar(big * (style === 'taru' ? 1.4 : 2.2)); scene.add(m); }
  if (style === 'volt') { volt(from, to, .1 * big); if (big === 1) sfx('zap'); }
  if (style === 'light') line(from, to, 0xffe2a0, .22 * big, .4, true, .3);
  if (style === 'bolt') line(from, to, S.c, .09 * big, .16);
  if (style === 'hook') line(from, () => target(), 0x8a7048, .028 * big, 1.6 + T, false);
  shots.push({ style, S, from, target, done, big, m, t: 0, T, p: from.clone() });
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], S = s.S, o = s.p.clone(); s.t += dt; const k = Math.min(1, s.t / s.T), b = s.target(); s.p.copy(s.from).lerp(b, k); s.p.y += Math.sin(k * Math.PI) * S.up * s.big ** .5; const p = s.p, z = s.big;
    if (s.m) { s.m.position.copy(p); s.m.rotation.set(s.t * 7, s.t * 3, 0); }
    if (s.style === 'rocket' || s.style === 'ball') for (let j = 0; j < 3; j++) { const q = o.clone().lerp(p, j / 3); spark(q.x, q.y, q.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), j ? S.c : 0xfff0c0, rr(.25, .6), .5 * z, 2); }
    else if (s.style === 'smoke') puff(p.x, p.y, p.z, rr(1.4, 2.6) * z, 1.3, S.c);
    else if (s.style === 'water') for (let j = 0; j < 4; j++) spark(...o.clone().lerp(p, j / 4).add(V(rr(-.2, .2), rr(-.2, .2), 0)).toArray(), rr(-1, 1), rr(-2, 1), rr(0, 3), 0x90b8c8, rr(.3, .6), .22, 9);
    else if (s.style === 'salt') for (let j = 0; j < 5; j++) spark(p.x + rr(-1, 1) * k * 2, p.y + rr(-1, 1) * k * 2, p.z, 0, rr(-2, 1), 4, 0xffffff, rr(.2, .5), .12, 9);
    else if (s.style === 'pulse') for (let j = 0; j < 7; j++) { const a = rr(-.5, .5), d = (b.z - s.from.z) * k; spark(s.from.x + (b.x - s.from.x) * k + Math.sin(a) * d * .5, p.y + rr(-.4, 1), s.from.z + d * Math.cos(a), 0, rr(0, 2), 3, S.c, .4, .5 * z, 0); }
    else if (s.style === 'bolt' || s.style === 'light' || s.style === 'ofuda') spark(p.x, p.y, p.z, 0, 0, 0, S.c, .25, .7 * z, 0);
    if (k < 1) continue; shots.splice(i, 1); if (s.m) scene.remove(s.m); impact(s.style, b, z); s.done?.(b);
  }
}
function impact(style, p, z = 1) {
  if (style === 'rocket') { burst(p.x, p.y, p.z, .3 * z, 46, .7 * z); if (z > 1 || Math.random() < .4) sfx('boom', .35 * z); } else if (style === 'water') splash(p.x, p.z, .7, p.y); else if (style === 'smoke') for (let i = 0; i < 5; i++) puff(p.x + rr(-2, 2), p.y + rr(-1, 2), p.z + rr(-2, 2), rr(2, 4), 1.8, 0xe8e4dc);
  else { const c = STY[style].c; for (let i = 0; i < 16; i++) spark(p.x, p.y, p.z, rr(-7, 7) * z, rr(-3, 8) * z, rr(-7, 7) * z, c, rr(.3, .8), .4 * z, 6); }
  if (style === 'volt' && mob) { const q = mob.alive().find(o => { const d = mob.at(o).distanceTo(p); return d > .1 && d < 26; }); if (q) { volt(p, mob.at(q), .07); mob.hit(q); } }
}
/* ---------- 敵の攻撃：赤い円が合図 ---------- */
const HITC = { giant: 0xc8a888, alien: 0x80ffc0, kaiju: 0x70c8ff, mecha: 0xff5030, dokuro: 0x5aa0ff, meteor: 0xff8030, orochi: 0xc0e0ff, tako: 0x80c8c8, shadow: 0x402040, hornet: 0xffc040 };
const fighting = () => ev.phase === 'fight';
function strike(q, onMe) {
  if (!fighting() || strikeT > 0) return false; const m = marks.find(o => !(o.t > 0)); if (!m) return false; strikeT = boss?.want ? rr(1.6, 3) : rr(2.6, 4.6);
  const me = onMe ?? Math.random() < .6, n = me ? null : pick(npcs), p = me ? player.pos : n.pos; m.t = m.T = 1.6; m.r = 2.3; m.q = q; m.n = n; m.x = p.x + (me ? rr(-.6, .6) : 0); m.z = p.z + (me ? rr(-.6, .6) : 1.5); m.y = heightAt(m.x, m.z); m.from = boss?.want && Math.random() < .5 ? boss.mouth?.() || boss.aim() : q && mob.U.includes(q) ? mob.at(q) : boss ? boss.aim() : V(m.x, m.y + 60, m.z + 30);
  if (boss && 'ray' in boss) boss.charge = 1; return true;
}
function updateMarks(dt) {
  strikeT -= dt; if (boss && 'ray' in boss) boss.ray += ((marks.some(m => m.t > 0) ? 1 : 0) - boss.ray) * dt * 3;
  for (const m of marks) {
    if (!(m.t > 0)) continue; m.t -= dt; const k = clamp(m.t / m.T), o = m.o; o.visible = !film; o.position.set(m.x, m.y + .12, m.z); o.a.scale.setScalar(m.r); o.b.scale.setScalar(m.r); o.c.scale.setScalar(m.r * (1 + k * 1.8)); o.b.material.opacity = .12 + (1 - k) * .3;
    if (ev.kind === 'giant' || ev.kind === 'meteor') { const h = k * 46; for (let i = 0; i < 2; i++) spark(m.x + rr(-.4, .4), m.y + h + rr(0, 2), m.z + h * .6, 0, 4, 2, HITC[ev.kind], .4, 1.1, 0); if (Math.random() < .5) puff(m.x, m.y + h, m.z + h * .6, 1.5, .7, 0x8a7868); }
    if (m.t > 0) continue; o.visible = false; const c = HITC[ev.kind], p = V(m.x, m.y + .3, m.z); if (['alien', 'kaiju', 'mecha'].includes(ev.kind)) { line(m.from, p, c, ev.kind === 'kaiju' ? .7 : .22, .5); sfx(ev.kind === 'kaiju' ? 'laser' : 'zap'); } if (ev.kind === 'orochi') { volt(p.clone().setY(m.y + 70), p, .3); flashNow(.5); sfx('thunder'); }
    for (let i = 0; i < 24; i++) { const a = rr(0, 6.28); spark(m.x, m.y + .3, m.z, Math.cos(a) * rr(2, 9), rr(2, 9), Math.sin(a) * rr(2, 9), c, rr(.3, .9), .3, 12); } for (let i = 0; i < 6; i++) puff(m.x + rr(-1, 1), m.y + .4, m.z + rr(-1, 1), rr(1, 2), 1.3, ev.kind === 'shadow' ? 0x181018 : 0xa89878); quake(.34, p); sfx('stomp', .5);
    if (m === bat) { bat = null; }
    if (Math.hypot(player.pos.x - m.x, player.pos.z - m.z) < m.r && player.stun <= 0 && !film) { player.stun = 1.2; hold = false; buzz(120); flashNow(.4, '#c02010'); }
    else if (m.n && Math.random() < .7) say(m.n, pick(['おっと。', 'ぬるいぬるい。', '……それだけか？', 'はい、よけた。', '畑、ふむなよ。']), 1.4);
  }
}

/* ---------- 演出カメラ ---------- */
// shot: [秒, カメラ(u,v,高さ) 始→終, 注視点 始→終（関数でもよい）, 画角, 始まりにすること]
function play(list, done) { film = { list, i: -1, t: 0, d: 0, done }; $('app').classList.add('film'); hold = false; next(); }
function next() { film.i++; film.t = 0; const s = film.list[film.i]; if (!s) { const f = film.done; film = null; $('app').classList.remove('film'); caption('', ''); f?.(); return; } s[4]?.(); }
export function cine(camera, dt) {                // 毎フレーム、ふだんのカメラのあとで上書きする
  if (!film) { if (camera.fov !== 56) { camera.fov = 56; camera.updateProjectionMatrix(); } return false; } film.t += dt; if (film.t > film.list[film.i][0]) { next(); if (!film) return cine(camera, 0); }
  const [T, A, L, fov] = film.list[film.i], k = ease(clamp(film.t / T)), g = (q, k) => { if (typeof q === 'function') return q(k); const a = P(...q[0]), b = P(...(q[1] || q[0])); return a.lerp(b, k); };
  const a = g(A, k), l = g(L, k), h = heightAt(a.x, a.z) + .5; a.y = Math.max(a.y, h); const s = player.shake * .6, t = clock; camera.position.set(a.x + Math.sin(t * 41) * s + Math.sin(t * .9) * .03, a.y + Math.sin(t * 53) * s + Math.sin(t * 1.3) * .02, a.z); player.shake *= Math.exp(-dt * 3); camera.lookAt(l); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); return true;
}
export const canRush = () => !!film; export function rush() { if (!film) return; if (ev.phase === 'finish') { film.t = 1e9; return; } while (film) next(); }

/* ---------- はじまり ---------- */
export const next_ = () => ORDER.find(k => !api.done(k) && k !== ev.last) || pick(ORDER.filter(k => k !== ev.last));
export function start(kind) {
  if (ev.kind || !KIND[kind]) return false; K = KIND[kind]; Object.assign(ev, { kind, last: kind, phase: 'omen', t: 0, hp: 100, crisis: false }); ev.count++; alert.on = true; later = []; mash = 0; cd = 0; strikeT = 3; hush(); weather.force = K.sky.rain ? 1 : 0; mood.set(K.sky); document.documentElement.style.setProperty('--dread', '#' + new THREE.Color(K.sky.low).multiplyScalar(.35).getHexString()); $('app').classList.add('omen'); ember = K.ember;
  sfx('omen'); toast('', K.omen, 5); api.busyOff?.();
  for (const n of npcs) { n.path = []; n.then = null; n.seat = null; n.wait = 1e9; if (n !== who.ossan || !tractor.driver) { n.pose = 'idle'; n.look(...at0(0, 160)); } }
  const near = npcs.filter(n => Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) < 40).slice(0, 2); near.forEach((n, i) => after(2.6 + i * 1.7, () => say(n, i ? 'さ、行くか。' : '……来たな。', 2))); return true;
}
const at0 = (u, v) => { const p = at(u, v); return [p.x, p.z]; };
function muster() {                               // 村の人は、もう持ち場にいる
  api.cancel(); if (player.bike) api.unbike(); const [F, B] = FOES[ev.kind], env = { root, lite: quality.grass < .5, refill: () => fighting() || ev.phase === 'film' || ev.phase === 'crisis', strike, quake: (k, p) => quake(k * (film ? .8 : 1), p), player: () => player.pos, sting: () => { if (player.stun <= 0 && fighting()) { player.stun = .9; buzz(80); flashNow(.3, '#c08010'); } }, tracer: p => { const q = P(rr(-20, 20), rr(62, 76), .3); line(p, q, 0xff4028, .1, .18); for (let i = 0; i < 5; i++) spark(q.x, q.y, q.z, rr(-3, 3), rr(1, 5), rr(-3, 3), 0xffa060, .4, .16); } };
  mob = new F(env); boss = B ? new B(env) : null;
  for (const [n, u, v, ry, s] of K.props) { let m; if (n === 'dishset') { m = new THREE.Group(); model('battery', m); const st = model('stand', m), d = model('dish', m); st.position.set(1.1, 0, 0); d.position.set(1.1, 1.15, 0); } else { m = model(n); if (n === 'spotlight') { const c = new THREE.Mesh(cone.geometry, cone.material.clone()); c.position.set(0, 1.2, .3); c.rotation.x = -.12; c.scale.set(1.1, 1.1, 1.9); c.material.uniforms.a.value = .7; m.add(c); } } const p = at(u, v); m.position.set(p.x, heightAt(p.x, p.z), p.z); m.rotation.y = p.r + ry; m.scale.setScalar(s); scene.add(m); m.userData.u = u; props.push(m); }
  if (tractor.driver) { tractor.driver = null; who.ossan.fly = who.ossan.held = false; } const S = at(13, 48); player.pos.set(S.x, heightAt(S.x, S.z), S.z); player.face = S.r; cam.yaw = Math.PI + S.r - .05; cam.pitch = -.04; player.lock = true; player.hold = ''; player.pose = null; giveItem();
  for (const [id, a] of Object.entries(K.arms)) { const n = who[id], p = at(a[0] * .72, a[1] - 11); n.arm = { u: a[0], v: a[1], pose: a[2], item: a[3], style: a[4], t: rr(1, 4) }; n.path = []; n.then = null; n.seat = null; n.fly = false; n.root.visible = true; n.pos.set(p.x, heightAt(p.x, p.z), p.z); n.face = n.want = p.r; n.pose = 'idle'; n.hold(a[3]); if (a[2] === 'drum') n.t0 = 0; n.v = 0; n.ghost = true; }
}
const HELD = { rocket: 'tube', bolt: 'raygun', hook: 'hook', volt: 'sasumata', pulse: 'bachi', ball: 'kuwa', taru: 'taru', salt: 'salt', light: 'lightstick', smoke: '' };
function giveItem() { const k = HELD[K.me.style]; player.hold = K.me.type === 'net' ? 'net' : 'gun'; if (!k) return; item = items[k]; if (!item) { if (k === 'tube') { item = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .7, 10), new THREE.MeshLambertMaterial({ color: 0x9aa84c })); item.add(m); item.rotation.x = .1; } else { item = model(k); item.rotation.x = TOOL[k] ?? 0; item.scale.setScalar((SIZE[k] || 1) * .85); } items[k] = item; player.bones.rf.add(item); } item.visible = true; }
const LINE = ['obaa', 'girl', 'gasu', 'ossan', 'jii', 'shobo', 'cook', 'neesan', 'obasan', 'baa'];       // 横一列。まん中が前
function march() { for (const m of props) m.visible = false; LINE.forEach((id, i) => { const n = who[id], c = i - 4.5, u = c * 1.32, v = 46.5 - Math.abs(c) * .55, p = at(u, v), q = at(u, v + 14); n.pos.set(p.x, heightAt(p.x, p.z), p.z); n.face = p.r; n.go(q.x, q.z, 1.72); n.path = [[q.x, q.z]]; n.t0 = c; }); }
const hideProps = h => { for (const m of props) m.visible = !h; };
function post() { for (const m of props) m.visible = true; const S = at(7.8, 57.6); player.pos.set(S.x, heightAt(S.x, S.z), S.z); player.face = S.r; for (const id in K.arms) { const n = who[id], a = n.arm, p = at(a.u, a.v); n.path = []; n.then = null; n.pos.set(p.x, heightAt(p.x, p.z), p.z); n.face = n.want = p.r; n.pose = a.pose; } }
function opening() {
  ev.phase = 'film'; ev.t = 0; $('app').classList.remove('omen'); muster(); const J = who.jii;
  play([
    [5, [[-24, 70, 1.5], [-15, 67, 2.6]], [[14, 190, 13], [2, 190, 22]], 52, () => { sfx('alarm'); $('alarmBig').textContent = K.head; $('alarmSub').textContent = K.name; $('alarmNum').textContent = `確認された数　${K.count.toLocaleString()}${K.unit}`; $('alarm').hidden = false; after(1.2, () => caption('', K.despair[0])); }],
    [4.2, [[17, 72, 1.1], [12, 70, 1.4]], [[-14, 170, 15], [-6, 170, 21]], 30, () => { $('alarm').hidden = true; quake(.5); sfx('roar', ev.kind); caption('', K.despair[1]); }],
    [6.4, [[.9, 58.5, .45], [.4, 67, .95]], [[0, 44, 1.75], [0, 54, 1.35]], 29, () => { march(); sfx('march'); after(.9, () => speak(K.cool[0])); after(3.6, () => speak(K.cool[1])); }],
    [2.6, () => { const f = J.face, p = J.pos; return V(p.x + Math.sin(f + .55) * 1.25, p.y + 1.42, p.z + Math.cos(f + .55) * 1.25); }, () => V(J.pos.x, J.pos.y + 1.5, J.pos.z), 34, () => { post(); hideProps(true); J.pose = J.arm.item ? 'shoulder' : 'fold'; caption(J.label, 'さあ、やるか。'); sfx('blip', .7); sfx('taiko', 1); }]
  ], () => { $('alarm').hidden = true; post(); hideProps(false); player.lock = false; ev.phase = 'fight'; ev.t = 0; strikeT = 4; api.hint(K.tip); taught = 8; bar(); });
}
function crisis() {
  ev.crisis = true; ev.phase = 'crisis'; ev.t = 0; clearMarks(); player.lock = true; if (boss) { boss.want = 1; boss.go = Math.max(boss.go, .35); } mob.rally?.(); const n = who[K.crisis[1][0]] || who.jii, look = () => boss ? boss.aim().lerp(P(0, 160, 10), .35) : P(0, 150, 30), f = n.arm ? at(n.arm.u, n.arm.v).r : n.face;
  play([[5.6, [[-9, 63.5, .8], [-5, 62, 1.5]], look, 58, () => { sfx('roar', ev.kind); quake(.9); caption('', K.crisis[0]); flashNow(.25, '#000'); }], [3.4, () => V(n.pos.x + Math.sin(f + .4) * 1.45, n.pos.y + (n.tall - .55), n.pos.z + Math.cos(f + .4) * 1.45), () => V(n.pos.x, n.pos.y + n.tall - .5, n.pos.z), 38, () => { if (n.arm.pose !== 'waveBig' && n.arm.pose !== 'cheer') n.pose = n.arm.item && n.arm.item !== 'chochin' ? 'shoulder' : 'fold'; else n.pose = 'idle'; hideProps(true); speak(K.crisis[1]); }]],
    () => { hideProps(false); if (n.arm) n.pose = n.arm.pose; player.lock = false; ev.phase = 'fight'; ev.t = 0; strikeT = 1.5; });
}
/* ---------- 決着 ---------- */
function charge() { ev.phase = 'charge'; ev.t = 0; mash = 0; clearMarks(); player.lock = true; hold = false; player.stun = 0; caption('', ''); api.hint(''); say(who.shobo, K.end.go, 2.4, true); for (const id in K.arms) { const n = who[id]; if (n.arm.pose !== 'drum') n.pose = n.arm.style ? 'aim' : n.arm.pose; } sfx('gather'); }
function final() {
  ev.phase = 'finish'; ev.t = 0; api.gauge(null); bar(null); const st = K.end.style, tgt = () => boss ? boss.aim() : mob.at(mob.U[3]), mid = P(0, 62, 1.4); let once = false; api.photo?.(ev.kind, 1.6);
  const hit = () => { if (once) return; once = true; const p = tgt(); flashNow(1); sfx('boom', 1.6); setTimeout(() => sfx('boom', 1), 350); quake(1.1); for (let i = 0; i < 3; i++) burst(p.x + rr(-14, 14) * i, p.y + rr(-6, 14) * i, p.z - 10, 1.4 - i * .25, 220, 3.4); mob.flee(); if (boss) boss.falling = true; if (ev.kind === 'meteor') for (let i = 0; i < 120; i++) spark(p.x + rr(-50, 50), p.y + rr(-40, 40), p.z, rr(-60, 60), rr(-10, 40), rr(-70, 10), i % 3 ? 0xffd890 : 0x9ad8ff, rr(2, 4), rr(2, 5), 5); };
  play([[2.6, [[7, 53.5, 1.7], [4, 53, 2.6]], () => tgt().lerp(P(0, 120, 10), .4), 56, () => {
    caption('みんな', 'せーのっ！'); sfx('mortar'); for (const id in K.arms) { const n = who[id], a = n.arm; if (a.style) after(rr(.2, 1), () => shoot(st, V(n.pos.x, n.pos.y + 1.4, n.pos.z + .5), tgt, null, 1.6)); } after(.7, () => { sfx(st === 'rocket' ? 'whistle' : 'laser'); shoot(st, mid, tgt, hit, 5); if (['bolt', 'light', 'volt'].includes(st)) for (let i = 0; i < 3; i++) line(mid, tgt, STY[st].c, .5 + i * .8, 1.7, true, .55 - i * .17); if (st === 'hook') for (let i = 0; i < 6; i++) line(P((i - 2.5) * 5, 61, 1.2), tgt, 0x8a7048, .06, 4.5, false); });
  }], [5.4, [[10, 57, 1.4], [13, 54, 3.4]], () => tgt().lerp(P(0, 150, 14), .5), 60, () => { hit(); caption('', ''); after(1.6, () => { mood.off(); $('app').classList.add('dawn'); }); }],
  [5, () => { const n = who[K.after[0]], f = n.face; return V(n.pos.x + Math.sin(f + .7 - ev.t * .015) * 2.1, n.pos.y + n.tall - .5, n.pos.z + Math.cos(f + .7 - ev.t * .015) * 2.1); }, () => { const n = who[K.after[0]]; return V(n.pos.x, n.pos.y + n.tall - .52, n.pos.z); }, 42, () => { for (const id in K.arms) { const n = who[id]; n.pose = n.arm.item && !['lightstick', 'chochin', 'salt', 'taru', 'ofuda'].includes(n.arm.item) ? 'shoulder' : n === who.girl ? 'idle' : 'fold'; } weather.force = 0; after(.6, () => speak(K.after)); }]], finish);
}
function finish() {
  ev.phase = 'after'; ev.t = 0; jingle(); toast(K.win[0], K.win[1], 6); api.fun(ev.kind); player.lock = false; $('app').classList.remove('dawn'); if (ev.kind === 'orochi' || ev.kind === 'meteor') weather.bow = 1;
  const L = ['おつかれさん。', 'さ、仕事に もどるか。', '麦茶、のんでくかい？', 'なべ、火に かけたままだった！']; Object.keys(K.arms).filter(id => id !== K.after[0]).slice(0, 4).forEach((id, i) => after(1 + i * 1.8, () => say(who[id], L[i], 1.8)));
  after(3, () => { for (const id in K.arms) { const n = who[id]; n.hold(null); n.pose = 'idle'; n.ghost = false; if (n.stops.length) n.wait = rr(.2, 3); else if (n === who.ossan) n.go(tractor.x, laneZ(tractor.x) + 1.4, 1.6, () => { tractor.driver = n; n.wait = 1e9; }); } });
  after(8, cleanup);
}
function clearMarks() { for (const m of marks) { m.t = 0; m.o.visible = false; } bat = null; }
function cleanup() { mob?.free(); boss?.free(); mob = boss = null; for (const m of props) scene.remove(m); props = []; for (const s of shots) if (s.m) scene.remove(s.m); shots = []; for (const l of lines) { l.t = 0; l.m.visible = false; } clearMarks(); if (item) item.visible = false; item = null; cone.visible = false; player.hold = 'net'; player.lock = false; api.hint(''); api.gauge(null); bar(null); mood.off(); weather.force = null; setTimeout(() => { weather.bow = 0; }, 60000); alert.on = false; ev.kind = null; ev.phase = ''; later = []; $('app').classList.remove('film', 'omen', 'dawn'); }
function bar(v) { const b = $('boss'); if (v === null || !K) { b.hidden = true; return; } b.hidden = false; $('bossName').textContent = boss?.want ? K.boss : K.name; const n = Math.max(1, Math.ceil(K.count * ev.hp / 100)); $('bossNum').textContent = `のこり ${n.toLocaleString()}${K.unit}`; $('bossIn').style.width = ev.hp + '%'; }

/* ---------- ぼくの番 ---------- */
const hurt = d => { if (fighting()) ev.hp = Math.max(0, ev.hp - d); };
function aimAt() { const A = mob.alive(), f = cam.yaw + Math.PI; if (boss?.want && boss.go > .8 && Math.random() < .55) return [null, () => boss.aim()]; let b = null, bs = 1e9; for (const q of A) { const p = mob.at(q), dx = p.x - player.pos.x, dz = p.z - player.pos.z, s = Math.abs(wrap(Math.atan2(dx, dz) - f)) * 60 + Math.hypot(dx, dz) * .4; if (s < bs) { bs = s; b = q; } } return b ? [b, () => mob.at(b)] : boss ? [null, () => boss.aim()] : null; }
function fire() {
  if (cd > 0 || player.stun > 0) return; const M = K.me; cd = M.cd; if (M.type === 'beam') { hold = true; return; }
  if (M.type === 'bat') { const m = marks.filter(o => o.t > 0 && Math.hypot(o.x - player.pos.x, o.z - player.pos.z) < 3.4).sort((a, b) => a.t - b.t)[0]; player.swing = 1; sfx('swish'); if (m && m.t < .62) { const good = m.t < .3; m.t = 0; m.o.visible = false; sfx('homerun'); buzz(60); flashNow(.35); const a = aimAt(); if (a) shoot('ball', V(player.pos.x, player.pos.y + 1.1, player.pos.z), a[1], () => { if (a[0]) mob.hit(a[0]); boss?.hit(); }, good ? 1.8 : 1.1); hurt(M.dmg * (good ? 1.5 : 1)); say({ pos: player.pos, tall: 1.75 }, good ? 'ど真ん中！' : 'カキーン！', .9); strikeT = Math.min(strikeT, rr(.6, 1.4)); } else if (m) say({ pos: player.pos, tall: 1.75 }, 'はやい！', .7); return; }
  if (M.type === 'net') { player.swing = 1; sfx('swish'); const a = mob.near(player.pos.clone().setY(player.pos.y + 1.4), 6); a.slice(0, 5).forEach(q => mob.hit(q)); hurt(a.length ? M.dmg * (1 + a.length * .5) : .4); if (a.length) { sfx('caught'); buzz(30); say({ pos: player.pos, tall: 1.75 }, `${Math.min(5, a.length)}ひき！`, .8); } else { const t = aimAt(); if (t) shoot('smoke', V(player.pos.x, player.pos.y + 1.2, player.pos.z), t[1], () => t[0] && mob.hit(t[0]), .8); } return; }
  if (M.type === 'drum') { const b = (performance.now() / 500) % 1, good = Math.min(b, 1 - b) < .24; sfx('taiko', good ? 1.1 : .5); buzz(good ? 35 : 10); player.swing = .7; const A = mob.alive(); for (let i = 0; i < (good ? 3 : 1); i++) { const q = pick(A); if (q) shoot('pulse', V(player.pos.x, player.pos.y + 1, player.pos.z), () => mob.at(q), () => mob.hit(q), good ? 1.4 : .8); } hurt(M.dmg * (good ? 1.7 : .7)); return; }
  const a = aimAt(); if (!a) return; player.face = Math.atan2(a[1]().x - player.pos.x, a[1]().z - player.pos.z); const h = player.bones.rf.getWorldPosition(V()); sfx({ rocket: 'launch', bolt: 'zap', hook: 'swish', volt: 'zap', taru: 'swish', salt: 'swish' }[M.style] || 'launch'); shoot(M.style, h, a[1], () => { if (a[0]) mob?.hit(a[0]); else boss?.hit(); }, 1.25); hurt(M.dmg); for (let i = 0; i < 6; i++) spark(h.x, h.y, h.z, rr(-1, 1), rr(0, 2), rr(-1, 1), STY[M.style].c, .3, .12);
}
export function button() {
  if (film) return { label: '…', wait: true, go() {} }; if (ev.phase === 'charge') return { label: '連打！', go() { mash = Math.min(1, mash + .075); sfx('taiko', .5 + mash * .6); buzz(12); player.shake = Math.max(player.shake, mash * .06); } };
  if (fighting()) return { label: K.me.label, wait: player.stun > 0, go: fire }; return null;
}
export const release = () => { hold = false; };

/* ---------- 毎フレーム ---------- */
export function updateEvents(dt, now, idle) {
  clock += dt; tension.v += ((ev.kind && ev.phase !== 'after' && !(ev.phase === 'finish' && film?.i > 0) ? 1 : 0) - tension.v) * dt * .8; tension.buzz = ev.kind === 'hornet' && mob ? tension.v : 0; flash = Math.max(0, flash - dt * 1.9); $('flash').style.opacity = Math.min(1, flash).toFixed(2); updateLines(dt); const veil = mood.k > .02 && ev.phase !== 'after' ? mood.k * (ev.crisis ? 1 : .7) : 0; $('veil').style.opacity = veil.toFixed(2);
  if (time.hour < 7) ev.day = {}; if (!ev.kind) { const h = time.hour, slot = h > 12.6 && h < 16 ? 'a' : h > 17 && h < 19 ? 'b' : null; ev.hold = slot && !ev.day[slot] ? (ev.hold || 0) + dt : 0; if (ev.hold > 0 && (idle || ev.hold > 25)) { ev.day[slot] = true; start(next_()); } return; }
  ev.t += dt; for (let i = later.length - 1; i >= 0; i--) if (later[i][0] <= clock) { const f = later.splice(i, 1)[0][1]; f(); if (!ev.kind) return; }
  // 火の粉・灰が、風に舞う
  if (mood.k > .1 && Math.random() < dt * 34 * mood.k) { const c = film ? film.eye || player.pos : player.pos; spark(c.x + rr(-16, 16), player.pos.y + rr(0, 9), c.z + rr(-10, 22), rr(-1.5, 1.5), rr(.4, 1.8), rr(-2, 0), ember, rr(1.5, 3.5), rr(.03, .1), -.15); }
  if (ev.phase === 'omen') { mood.want = Math.min(.6, ev.t / 9); if (ev.t > 7.2) opening(); return; } if (ev.phase !== 'finish' && ev.phase !== 'after') mood.want = ev.crisis ? 1 : .94;
  if (K.sky.rain && Math.random() < dt * .16 && mood.want > .5) { mood.flash = 1; after(rr(.3, 1.2), () => sfx('thunder')); }
  mob?.update(dt, now); if (boss) { if (boss.falling) boss.down = Math.min(1, boss.down + dt / 4.2); if (boss.want) boss.update(dt, now); boss.g.visible = boss.want > 0 && (boss.down < 1); } updateShots(dt); updateMarks(dt); cd -= dt;
  if (ev.kind === 'meteor' && ev.phase === 'film' && boss) { boss.want = .3; }
  // 戦いのあいだ鳴りつづける太鼓
  const b = Math.floor(now * 2); if (b !== beatN) { beatN = b; if (fighting() || ev.phase === 'charge') { const s = b % 8; if ([0, 3, 4, 6].includes(s) || (ev.crisis && s % 2)) sfx('taiko', s === 0 ? .55 : .3); } }
  if (fighting()) {
    if (taught > 0 && (taught -= dt) <= 0) api.hint(''); hurt(dt * (ev.crisis ? .95 : 1.05)); bar();
    for (const id in K.arms) { const n = who[id], a = n.arm; if (!a.style) continue; a.t -= dt; if (a.t > 0) continue; a.t = a.style === 'water' ? .5 : a.style === 'light' ? .8 : rr(1.6, 3.4); const A = mob.alive(), q = pick(A), big = boss?.want && boss.go > .7 && Math.random() < .5; if (!q && !big) continue; const p = at(a.u, a.v + (a.pose === 'light' ? 1.2 : .5)), y = n.pos.y + 1.35, k = q; if (a.style === 'water') { const t = mob.at(k); if (Math.hypot(t.x - p.x, t.z - p.z) > 70) t.lerp(V(p.x, t.y, p.z), .45); shoot('water', V(p.x, y, p.z), () => t, null); continue; } if (a.style === 'rocket') sfx('launch'); shoot(a.style, V(p.x, y, p.z), big ? () => boss ? boss.aim() : p : () => mob.at(k), () => { if (big) boss?.hit(); else if (a.style !== 'light' || Math.random() < .8) mob?.hit(k); }); }
    if (ev.kind === 'meteor' && strikeT <= 0) strike(null, true); else if (strikeT < -3 && ev.kind !== 'hornet') strike(null);
    chat -= dt; if (chat < 0) { chat = rr(5, 8); const id = pick(Object.keys(K.arms)); say(who[id], pick(['よし、つぎ。', '右、手うすだ。', '落ちついて いこう。', '腰、いれろよ。', '水分とれよー。', 'まだまだ来るぞ。', '日暮れまでには おわる。', '焦らんでいい。']), 1.5); }
    if (K.me.type === 'beam') { const on = hold && player.stun <= 0; cone.visible = on; if (on) { player.bones.rf.getWorldPosition(cone.position); player.face = cam.yaw + Math.PI; cone.rotation.set(cam.pitch * .4, player.face, 0, 'YXZ'); cone.material.uniforms.a.value = .85 + Math.sin(now * 30) * .1; let n = 0; for (const q of mob.alive()) { const p = mob.at(q), d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); if (d < 46 && Math.abs(wrap(Math.atan2(p.x - player.pos.x, p.z - player.pos.z) - player.face)) < .16 && Math.random() < dt * 5) { mob.hit(q); n++; } } hurt(dt * K.me.dmg); } }
    if (!ev.crisis && ev.hp <= 52) crisis(); else if (ev.crisis && ev.hp <= 6) { cone.visible = false; charge(); }
  } else cone.visible = false;
  if (ev.phase === 'charge') { mash = clamp(mash + dt * .045); api.gauge(mash); if (mash >= 1) final(); }
}
export const debug = { get mob() { return mob; }, get boss() { return boss; }, get film() { return film; }, set mash(v) { mash = v; } };
