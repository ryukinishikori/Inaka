// 田舎遊び：虫とり、釣り、水切り、ザリガニ、ブランコ、自転車、花火など
import * as THREE from './three.js';
import { model } from './assets.js';
import { player, cam, jump } from './player.js';
import { time, weather } from './daynight.js';
import { props, DITCH_Z } from './world.js';
import { heightAt, riverZ, riverDist, waterAt, fall, uv, at as W, laneZ, SHRINE, HILL } from './terrain.js';
import { addBox, surfaceAt } from './physics.js';
import { BUGS, initBugs, updateBugs, netHit, nearestBug } from './bugs.js';
import { initFx, updateFx, spark, splash, ring } from './fx.js';
import { sfx, jingle, setCarSource } from './audio.js';
import { toast } from './memories.js';
import { initVillagers, updateVillagers, nearestNpc, nearestCar } from './villagers.js';
import * as events from './events.js';
import * as diary from './diary.js';
import { button } from './ui.js';
import { ORDER } from './kinds.js';

const $ = id => document.getElementById(id), KEY = 'natsu-play', rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], lerp = (a, b, t) => a + (b - a) * t;
export const FISH = {
  oikawa: { name: 'オイカワ', cm: [8, 15], w: 4 }, ugui: { name: 'ウグイ', cm: [12, 28], w: 4 }, ayu: { name: 'アユ', cm: [14, 26], w: 2, when: () => time.hour > 7 && time.hour < 18 }, yamame: { name: 'ヤマメ', cm: [15, 29], w: 2, when: () => time.hour < 9 || time.hour > 16 }, funa: { name: 'フナ', cm: [10, 27], w: 3 },
  namazu: { name: 'ナマズ', cm: [32, 61], w: 4, when: () => time.hour > 19 }, boot: { name: '長ぐつ', cm: [24, 24], w: .7 }, zari: { name: 'アメリカザリガニ', cm: [6, 12], w: 0 }
};
export const FUN = { dive: '橋から川に飛びこんだ', stone: '水切りをした', seed: 'すいかの種をとばした', swing: 'ブランコをこいだ', bike: '自転車に乗った', pump: '井戸水をくんだ', ramune: '自販機で飲み物を買った', kuji: '駄菓子屋でくじを引いた', shrine: '神社でおまいりした', senko: '線香花火をした', hanabi: '花火大会を見た', rain: '夕立にふられた', jizo: 'お地蔵さんに手を合わせた', rest: 'バス停でひと休みした',
  talk: '村の人と話した', eat: '食堂で冷やし中華を食べた', ice: 'スタンドでソフトクリームを食べた', air: '自転車に空気を入れてもらった', tomato: '直売所でトマトをかじった', phone: '公衆電話で電話した', post: '手紙を出した', bell: '火の見やぐらの半鐘を鳴らした', view: '丘のてっぺんに立った', ...Object.fromEntries(ORDER.map(k => [k, 1])) };
export const log = { bugs: {}, fish: {}, best: {}, fun: {} };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k of Object.keys(log)) if (o && typeof o[k] === 'object' && o[k]) Object.assign(log[k], o[k]); } catch { /* こわれた記録は無視 */ }
let onLog = () => {}; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* 保存できなくても遊べる */ } onLog(); };
export const setOnLog = f => { onLog = f; };
const fun = k => { if (!log.fun[k]) { log.fun[k] = 1; save(); } };
const best = (k, v) => { const b = log.best[k] || 0; if (v > b) { log.best[k] = v; save(); return true; } return false; };

let G0 = 0; const put = (u, v, y, f = 0) => { const p = W(u, v), q = player.pos; q.set(p.x, y ?? surfaceAt(p.x, p.z, 90).y, p.z); player.face = p.r + f; return p; };   // 設計図の場所に立たせる
let scene, mode = null, busy = 0, fl, line, catchM, slice, stone, gaugeV = 0;
const tip = new THREE.Vector3(), buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* 対応していない */ } };
const hint = t => { $('hint').textContent = t || ''; $('hint').hidden = !t; }, gauge = v => { $('gauge').hidden = v === null; if (v !== null) { gaugeV = v; $('gaugeIn').style.width = v * 100 + '%'; } };
const face = a => { player.face = a; };
function setMode(m) { mode?.exit?.(); mode = m; hint(m?.hint); gauge(null); $('gaugeMark').hidden = true; if (!m) { player.lock = false; player.pose = null; player.hold = 'net'; player.tilt = 0; } else m.enter?.(); }
export const cancelMode = () => { if (mode) setMode(null); };

const fade = f => { $('fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('fade').classList.remove('on'), 120); }, 420); };
export function initPlay(s, camera) {
  scene = s; { const p = W(-30, -72); G0 = heightAt(p.x, p.z); } initVillagers(s, camera); setCarSource(nearestCar); events.initEvents(s, { hint, gauge, fun, fade, cancel: () => { if (mode) setMode(null); busy = 0; }, done: k => log.fun[k], unbike: () => dismount(), photo: diary.photo }); initFx(s); initBugs(s);
  fl = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe04030 })), b2 = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .2, 5), new THREE.MeshLambertMaterial({ color: 0xffffff })); b2.position.y = .1; fl.add(b, b2); fl.visible = false; scene.add(fl);
  line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xe8eeee, transparent: true, opacity: .6 })); line.frustumCulled = false; line.visible = false; scene.add(line);
  catchM = { fish: model('fish', scene), cray: model('crayfish', scene) }; for (const m of Object.values(catchM)) { m.visible = false; m.scale.setScalar(1.5); }
  slice = model('slice'); slice.scale.setScalar(1.3); slice.position.set(0, .0, .06); slice.visible = false; player.bones.rf.add(slice);
  stone = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6).scale(1, .4, 1), new THREE.MeshLambertMaterial({ color: 0x77736a })); stone.visible = false; scene.add(stone);
  player.onLand = (kind, h) => {
    const p = player.pos; if (kind === 'dive' || kind === 'water') { if (kind === 'water' && h < .6) { sfx('splash'); return; } if (kind === 'water') return; splash(p.x, p.z, h > 1.6 ? 3 : 1.4); sfx(h > 1.6 ? 'bigsplash' : 'splash'); if (h > 1.9) { fun('dive'); toast('ざっぶーん！', '川の水は、びっくりするほど冷たかった。', 4); } } else { sfx('land'); }
  };
}
function setLine(a, b, sag) { const q = line.geometry.attributes.position; for (let i = 0; i < 9; i++) { const t = i / 8; q.setXYZ(i, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, b.z, t)); } q.needsUpdate = true; }
const rodTip = () => { player.bones.rod.updateWorldMatrix(true, false); return player.bones.rod.localToWorld(tip.set(0, 2.5, .12)); };
function gotFish(k) {
  const f = FISH[k], cm = Math.round(rr(...f.cm) * 10) / 10, o = log.fish[k] || [0, 0], first = !o[0], rec = cm > o[1]; log.fish[k] = [o[0] + 1, Math.max(o[1], cm)]; save(); sfx('caught'); buzz(60);
  toast((first ? '【はじめて】' : '') + f.name, k === 'boot' ? '……だれの長ぐつだろう。' : `${cm}cm${rec && !first ? '　じこベスト！' : ''}　川へ返してあげた。`.replace('川へ', k === 'zari' ? '水路へ' : '川へ'), 4.5);
}
const weighted = t => { const ks = Object.keys(t).filter(k => t[k].w && (!t[k].when || t[k].when())); let r = Math.random() * ks.reduce((s, k) => s + t[k].w, 0); for (const k of ks) if ((r -= t[k].w) < 0) return k; return ks[0]; };

/* ---------- 釣り ---------- */
function fishing() {
  let st, t, biteAt, tx, tz, sx, sz, got = 0;
  const cast = () => { st = 'cast'; t = 0; player.swing = .8; sfx('swish'); hint('えさを投げた…'); };
  return {
    label: () => st === 'bite' ? 'あげる！' : st === 'wait' ? 'あげる' : '…', hint: '',
    enter() { const p = player.pos, z = riverZ(p.x), d = z > p.z ? 1 : -1; face(d > 0 ? .35 : Math.PI - .35); cam.yaw = player.face + Math.PI - .55; cam.pitch = .22; player.lock = true; player.pose = 'fish'; player.hold = 'rod'; tx = p.x + 1.4; tz = riverZ(p.x + 1.4) - d * .6; fl.visible = line.visible = true; cast(); },
    exit() { fl.visible = line.visible = catchM.fish.visible = false; },
    act() {
      if (st === 'bite') { got = weighted(FISH); st = 'up'; t = 0; splash(tx, tz, 1); sfx('splash'); hint(''); }
      else if (st === 'wait') { st = 'again'; t = 0; sfx('miss'); hint('はやすぎた！　うきが しずむまで待とう'); }
    },
    update(dt, now) {
      t += dt; const a = rodTip(); const Y0 = waterAt(tx); let y = Y0 + Math.sin(now * 2) * .012;
      if (st === 'cast') { const k = Math.min(1, t / .8); if (k < .05) { sx = a.x; sz = a.z; } fl.position.set(lerp(a.x, tx, k), lerp(a.y, Y0, k * k) + Math.sin(k * Math.PI) * 1.2, lerp(a.z, tz, k)); if (k === 1) { st = 'wait'; t = 0; biteAt = rr(2.2, 6.5); ring(tx, tz, .7); sfx('plip'); hint('うきが ぐっと しずんだら「あげる！」'); } }
      else if (st === 'wait') { if (t > biteAt - 1.1 && Math.sin(now * 17) > .5) { y -= .035; if (Math.random() < dt * 4) ring(tx, tz, .35); } fl.position.set(tx, y, tz); if (t > biteAt) { st = 'bite'; t = 0; sfx('bite'); buzz([40, 30, 80]); hint('いまだ！'); splash(tx, tz, .4); } }
      else if (st === 'bite') { fl.position.set(tx + Math.sin(now * 23) * .05, Y0 - .16, tz); if (t > 1.15) { st = 'again'; t = 0; sfx('miss'); hint('にげられた……'); } }
      else if (st === 'again') { fl.position.set(tx, y, tz); if (t > 1.3) cast(); }
      else if (st === 'up') { const k = Math.min(1, t / .55), p = player.pos, hx = p.x + Math.sin(player.face) * .75, hz = p.z + Math.cos(player.face) * .75; fl.position.set(lerp(tx, hx, k), lerp(Y0, p.y + 1.35, k), lerp(tz, hz, k)); const f = catchM.fish; f.visible = got !== 'boot'; f.position.copy(fl.position); f.position.y -= .3; f.rotation.set(-Math.PI / 2 + .1, Math.sin(now * 14) * .5, 0); if (k === 1 && got) { gotFish(got); got = 0; } if (t > 3.2) { f.visible = false; cast(); } }
      setLine(a, fl.position, st === 'wait' ? .25 : .05);
    }
  };
}
/* ---------- ザリガニ釣り：ボタンを押しつづけて、ゆっくり引き上げる ---------- */
function crayfish() {
  let st, t, at, hold = false, k = 0, x, z, g0 = 0;
  const drop = () => { st = 'wait'; t = 0; at = rr(1.8, 5); k = 0; gauge(null); hint('するめに よってくるのを待つ…'); };
  return {
    label: () => st === 'grab' ? 'ひっぱる' : '…', enter() { const p = player.pos; player.lock = true; player.pose = 'crouch'; player.hold = 'rod'; const dz = laneZ(p.x) + DITCH_Z - 69, d = p.z < dz ? 1 : -1; g0 = heightAt(p.x, dz) + .02; face(d > 0 ? 0 : Math.PI); cam.yaw = player.face + Math.PI - .7; cam.pitch = .5; x = p.x; z = dz; line.visible = true; drop(); }, exit() { line.visible = catchM.cray.visible = false; },
    act() { hold = true; if (st === 'wait') { hint('まだだよ。じっと待つ…'); at += .6; } }, up() { hold = false; if (st === 'grab' && k > .05) { st = 'lost'; t = 0; sfx('plip', .8); hint('はなして にげた！'); gauge(null); } },
    update(dt, now) {
      t += dt; const c = catchM.cray, a = rodTip(), e = new THREE.Vector3(x, g0 + .15 + k * .75, z); c.visible = st === 'grab' || st === 'show' || (st === 'wait' && t > at - 1.2); c.position.set(x + (st === 'wait' ? (at - t) * .4 : 0), g0 + .1 + k * .75 - .06, z); c.rotation.set(st === 'wait' ? 0 : -1.2 + Math.sin(now * 9) * .1, st === 'wait' ? Math.PI / 2 : 0, 0);
      if (st === 'wait' && t > at) { st = 'grab'; t = 0; sfx('bite'); buzz(50); gauge(0); hint('つかんだ！　ボタンを おしつづけて'); }
      if (st === 'grab') { if (hold) k += dt / 1.7; else if (t > 3) { st = 'lost'; t = 0; hint('いっちゃった……'); gauge(null); } gauge(Math.min(1, k)); if (k >= 1) { st = 'show'; t = 0; gauge(null); splash(x, z, .4, g0 + .2); gotFish('zari'); hint(''); } }
      if ((st === 'lost' && t > 1.3) || (st === 'show' && t > 2.6)) drop(); setLine(a, e, .05);
    }
  };
}
/* ---------- ゲージを止める遊び ---------- */
function timing(o) {
  let st = 'aim', t = 0, v = 0; const self = {
    label: () => st === 'aim' ? o.go : '…', hint: o.hint, enter() { player.lock = true; o.enter?.(); $('gaugeMark').hidden = false; $('gaugeMark').style.left = o.mark * 100 + '%'; gauge(0); }, exit() { o.exit?.(); },
    act() { if (st !== 'aim') return; st = 'fly'; const q = Math.max(0, 1 - Math.abs(v - o.mark) / .55); $('gaugeMark').hidden = true; gauge(null); hint(''); t = 0; o.shoot(q, () => { st = 'aim'; t = 0; $('gaugeMark').hidden = false; hint(o.hint); }); },
    update(dt, now) { t += dt; if (st === 'aim') { v = Math.abs((t * o.speed) % 2 - 1); gauge(v); } o.update?.(dt, now); }
  }; return self;
}
function skipping() {
  let hops = null, i = 0, t = 0, x, z, dist, end;
  return timing({ go: 'なげる', hint: '白い線で止めると よく はねる', mark: .78, speed: 1.35, enter() { face(1.15 + W(-32, 30).r); cam.yaw = player.face + Math.PI - .35; cam.pitch = .16; player.hold = ''; }, exit() { stone.visible = false; },
    shoot(q, fin) {
      const n = q < .3 ? 0 : Math.round(q ** 2.2 * 13 + rr(0, 2.4)); hops = [4.2]; for (let k = 0; k < n; k++) hops.push(3.4 * .87 ** k + .2); i = 0; t = 0; x = player.pos.x + .5; z = player.pos.z + .3; dist = 0; stone.visible = true; player.swing = 1; sfx('swish');
      end = () => { stone.visible = false; sfx('splash'); splash(x, z, .5); const rec = best('stone', n); fun('stone'); toast(n ? `${n}回 はねた！` : 'ぼちゃん。', n > 11 ? '川の神さまも、きっと見ていた。' : n > 6 ? (rec ? 'じこベスト！' : 'いい石だった。') : n ? '平たい石をさがそう。' : 'まっすぐ沈んだ。', 3); hops = null; setTimeout(fin, 1300); };
    },
    update(dt) {
      if (!hops) return; const L = hops[i], T = i ? Math.max(.12, .36 * .93 ** i) : .45; t += dt / T; const k = Math.min(1, t), nx = x + L * k, first = i === 0, tz = first ? lerp(z, riverZ(x + L) - 1, k) : lerp(z, riverZ(nx), .25 * k);
      stone.position.set(nx, first ? lerp(player.pos.y + .75, waterAt(nx), k) : waterAt(nx) + Math.sin(k * Math.PI) * .42 * .86 ** i, tz); stone.rotation.y += dt * 40; if (k === 1) { x = nx; z = tz; ring(x, z, .8); sfx('plip', 1 + i * .06); spark(x, waterAt(x) + .02, z, 1, 1.5, 0, 0xaac4cc, .3, .06); i++; t = 0; if (i >= hops.length) end(); }
    } });
}
function melon() {
  let s = null, fin, o0; return timing({ go: 'ぷっ！', hint: 'すいかの種を どこまで飛ばせるかな', mark: .84, speed: 1.55, enter() { o0 = put(-31.9, -70.9, G0 + .03); cam.yaw = 1.0 + o0.r; cam.pitch = .14; player.pose = 'sit'; player.hold = ''; slice.visible = true; }, exit() { slice.visible = false; stone.visible = false; stone.scale.setScalar(1); put(-31.9, -69.6, G0); },
    shoot(q, f) { sfx('spit'); s = { t: 0, d: 1.2 + q ** 1.6 * 7.6 + rr(-.2, .4) }; fin = f; stone.visible = true; stone.scale.setScalar(.35); },
    update(dt) { if (!s) return; s.t += dt / (.35 + s.d * .07); const k = Math.min(1, s.t); stone.position.set(o0.x + Math.sin(o0.r) * s.d * k, G0 + lerp(1.1, .02, k) + Math.sin(k * Math.PI) * s.d * .13, o0.z + Math.cos(o0.r) * (.2 + s.d * k)); if (k === 1) { const d = Math.round(s.d * 100) / 100, rec = best('seed', d); s = null; fun('seed'); sfx('land'); toast(`${d.toFixed(2)}m`, d > 8 ? 'おばあちゃんが、手をたたいて笑った。' : rec ? 'じこベスト！' : 'あまくて、つめたい。もうひとくち。', 3); setTimeout(fin, 1200); } } });
}
/* ---------- ブランコ ---------- */
function swing() {
  let th = .12, w = 0, last = 0, r0 = 0; const L = 2.75, s = props.swing;
  return { label: () => 'こぐ', hint: '前へ動きだすときに「こぐ」', enter() { player.lock = true; player.pose = 'sit'; player.hold = ''; r0 = s.rotation.y; face(r0); cam.yaw = 2.4 + r0; cam.pitch = .08; player.camDist = 5.6; }, exit() { player.camDist = 4.6; put(-20, -99.5); s.rotation.x = 0; },
    act() { const good = w > 0 && Math.abs(th) < .95; w += good ? .6 : -.04; sfx(good ? 'swish' : 'creak'); },
    update(dt) { w += (-9.8 / L * Math.sin(th) - w * .045) * dt; th += w * dt; if (Math.abs(th) > 1.25) { th = Math.sign(th) * 1.25; w = 0; } if (last < 0 !== w < 0) { sfx('creak'); const d = Math.round(Math.abs(th) * 57.3); if (d > 25) { fun('swing'); if (best('swing', d) && d > 55) toast(`${d}度！`, '足の先が、空にさわった。', 2.5); } } last = w; s.rotation.x = -th; const q = s.position; player.pos.set(q.x + Math.sin(r0) * Math.sin(th) * L, q.y - Math.cos(th) * L - .53, q.z + Math.cos(r0) * Math.sin(th) * L); player.tilt = -th; } };
}
/* ---------- 線香花火 ---------- */
function senko() {
  let t = 0; const hand = new THREE.Vector3();
  return { label: () => '…', hint: 'しずかに 見つめる', enter() { player.lock = true; player.pose = 'crouch'; player.hold = ''; const o = put(-30, -67.5, G0, .3); cam.yaw = 1.25 + o.r; cam.pitch = .16; player.camDist = 2.8; }, exit() { player.camDist = 4.6; },
    update(dt, now) {
      t += dt; player.bones.rf.updateWorldMatrix(true, false); player.bones.rf.localToWorld(hand.set(0, -.04, .02)); const y = hand.y - .22, k = t < 3 ? .1 : t < 9 ? .9 : t < 15 ? .55 : t < 20 ? .2 : 0;
      if (t < 20.5) { spark(hand.x, y, hand.z, 0, 0, 0, t < 3 ? 0xff7a30 : 0xffb060, .06, .1 + Math.sin(now * 20) * .015, 0); for (let i = 0; i < 9; i++) if (Math.random() < k * dt * 34) { const a = rr(0, 6.28), b = rr(-1, 1), s = rr(.6, 1.6) * (t < 9 ? 1.2 : .8), q = Math.sqrt(1 - b * b); for (let j = 0; j < 4; j++) spark(hand.x, y, hand.z, Math.cos(a) * q * s * (1 - j * .16), b * s * (1 - j * .16), Math.sin(a) * q * s * (1 - j * .16), 0xffc878, rr(.12, .3), .035, 1.5, 3); if (Math.random() < .5) sfx('spark'); } for (let j = 0; j < 2; j++) spark(lerp(hand.x, hand.x, .5), lerp(hand.y, y, Math.random()), hand.z, 0, 0, 0, 0x553322, .05, .02, 0); }
      else if (t < 20.7) { spark(hand.x, y, hand.z, 0, 0, 0, 0xff6020, .5, .09, 9.8); t = 20.8; } if (t > 22.5) { fun('senko'); toast('ぽとり。', '最後の火の玉が落ちて、\n虫の声が大きくなった。', 5); setMode(null); }
    } };
}
function rest() { return { label: () => '立つ', hint: 'ひと休み…（時間が早く進む）', enter() { player.lock = true; player.pose = 'sit'; player.hold = ''; const o = put(-58, -15.55); player.pos.y -= .06; cam.yaw = .5 + o.r; cam.pitch = .06; fun('rest'); }, exit() { put(-58, -13.6); }, act() { setMode(null); }, update(dt) { time.sec += dt * 11; } }; }

/* ---------- その場でできること ---------- */
const timed = (sec, f) => { busy = sec; f(); };
function pray(text, title, snd) { player.lock = true; player.pose = 'pray'; player.hold = ''; sfx(snd); setTimeout(() => sfx('clap'), snd === 'bell' ? 1100 : 100); busy = 2.6; setTimeout(() => { player.lock = false; player.pose = null; player.hold = 'net'; toast(title, text, 5); }, 2500); }
const DRINK = ['ラムネ', '麦茶', 'みかんジュース', 'サイダー', 'コーヒー牛乳', 'りんごジュース'];
const LOTS = [['大吉', '待ち人、もう近くに来ている。'], ['中吉', '寄り道に、よいことあり。'], ['小吉', '夕立に注意。でも虹が出る。'], ['吉', '大きな虫、とれる。'], ['末吉', '宿題は、あしたから本気出す。']];
const KUJI = [['一等！', '特大のスーパーボールをもらった。店のおばちゃんも大よろこび。'], ['二等', '紙ひこうきをもらった。'], ['三等', 'きなこ棒をもらった。つまようじの先が赤い。もう一本！'], ['はずれ', 'ちいさなガムをもらった。これはこれで、うれしい。'], ['はずれ', '「またおいで」と、おばちゃんが笑った。']];
const river = p => { const d = riverDist(p.x, p.z); return d > 4.4 && d < 9 && Math.abs(p.x) > 5 && Math.abs(p.x + 62) > 4 && Math.abs(p.x + 120) > 4 && Math.abs(p.x - 140) > 4; };
const at = (x, z, r) => { const w = W(x, z); return p => Math.hypot(p.x - w.x, p.z - w.z) < r; }, turn = (u, v, f) => face(W(u, v).r + f), nightish = () => time.hour > 18.6 || time.hour < 5.2;
const SPOTS = [
  { ok: at(-20, -100.6, 1.9), label: 'ブランコにのる', go: () => setMode(swing()) },
  { ok: at(-31.9, -69.6, 2.3), label: () => nightish() ? '線香花火をする' : 'すいかを食べる', go: () => setMode(nightish() ? senko() : melon()) },
  { ok: at(-40, -70.6, 1.9), label: '井戸水をくむ', go: () => timed(1.3, () => { fun('pump'); sfx('pump'); props.pumpT = 1; }) },
  { ok: (a => b => a[0](b) || a[1](b))([at(21.8, -19.4, 1.8), at(-200, -15, 1.8)]), label: '飲み物を買う', go: () => timed(2.4, () => { sfx('coin'); setTimeout(() => sfx('can'), 500); setTimeout(() => sfx('pop'), 1500); const lucky = Math.random() < .14; setTimeout(() => { fun('ramune'); toast(pick(DRINK), lucky ? 'ピピピピ……「あたり」！　もう一本もらった。' : 'ごくごく。のどの奥まで、夏がしみた。', 4); if (lucky) sfx('caught'); }, 1700); }) },
  { ok: at(11, -18, 2.1), label: 'くじを引く', go: () => timed(1.8, () => { sfx('coin'); setTimeout(() => { fun('kuji'); const k = Math.random() < .08 ? KUJI[0] : pick(KUJI.slice(1)); toast(k[0], k[1], 5); k === KUJI[0] ? jingle() : sfx('caught'); }, 700); }) },
  { ok: at(0, SHRINE.z - 3.6, 2), label: '鈴を鳴らす', go: () => { fun('shrine'); turn(0, -190, Math.PI); const k = pick(LOTS); pray(k[1], 'おみくじ：' + k[0], 'bell'); } },
  { ok: at(-203, 63, 1.9), label: '手を合わせる', go: () => { fun('jizo'); turn(-204, 63, -Math.PI / 2); pray('風がふいて、よだれかけが少しゆれた。', 'お地蔵さん', 'land'); } },
  { ok: at(-58, -14.7, 1.6), label: 'ベンチで休む', go: () => setMode(rest()) },
  { ok: p => Math.hypot(p.x - props.bike.position.x, p.z - props.bike.position.z) < 1.7, label: '自転車にのる', go: () => { player.bike = true; fun('bike'); sfx('bikebell'); } },
  { ok: p => Math.abs(p.x + 32) < 10 && p.z < riverZ(p.x) && riverDist(p.x, p.z) > 4 && riverDist(p.x, p.z) < 10.5, label: '水切りをする', go: () => setMode(skipping()) },
  { ok: at(-33.4, -2.9, 1.9), label: '冷やし中華を食べる', go: () => meal('eat', 'eat', '冷やし中華', 'すっぱくて、つめたくて、からしが鼻にぬけた。\n大将「おかわりは ただだぞ」', 0) },
  { ok: at(112, -14, 1.9), label: 'トマトを食べる', go: () => meal('tomato', 'eat', '朝どれトマト', 'がぶっ。川のにおいと、太陽の味がした。', .1) },
  { ok: at(30, -5.2, 2.6), label: 'ソフトクリームを買う', go: () => meal('ice', 'coin', 'ソフトクリーム', 'とけるのと、食べるのの、きょうそうだ。', Math.PI) },
  { ok: at(6.9, -13.9, 1.2), label: '電話をかける', go: () => { player.lock = true; player.hold = ''; player.pose = 'talk'; turn(6.9, -15, Math.PI); sfx('coin'); setTimeout(() => sfx('bite'), 700); busy = 3; setTimeout(() => { free(); fun('phone'); toast('もしもし？', pick(['「うん、元気。きょうはカブトムシをさがすの」', '「え？　巨人？　うん、さっき来たよ」', '「あと一週間いてもいい？……やった！」']), 5); }, 2900); } },
  { ok: at(5, -13.4, 1.4), label: '手紙を出す', go: () => timed(1.2, () => { sfx('swish'); setTimeout(() => sfx('can'), 350); fun('post'); toast('てがみ', '「おかあさんへ。きょうも村は平和です」', 4); }) },
  { ok: at(-8.6, -16.2, 1.9), label: '半鐘を鳴らす', go: () => { player.lock = true; player.hold = ''; player.pose = 'cheer'; turn(-8.6, -17, Math.PI); sfx('hansho'); busy = 2.8; setTimeout(() => { free(); fun('bell'); if (!events.busy()) events.start(events.next_()); }, 2700); } },
  { ok: river, label: '釣りをする', go: () => setMode(fishing()) },
  { ok: p => Math.abs(uv(p.x, p.z)[1] - DITCH_Z) < 1.9 && Math.abs(p.x) > 3.4 && Math.abs(p.x) < 148, label: 'ザリガニ釣り', go: () => setMode(crayfish()) }
];
const free = () => { player.lock = false; player.pose = null; player.hold = 'net'; };
function meal(k, snd, title, text, f) { player.lock = true; player.hold = ''; player.pose = 'eat'; face(f + W(player.pos.x, player.pos.z).r); sfx(snd); setTimeout(() => sfx('eat'), 700); busy = 2.7; setTimeout(() => { free(); fun(k); toast(title, text, 5); }, 2600); }
let cur = null, bug = null, npc = null, evb = null;
export function act() {
  if (busy > 0) return; if (mode) { mode.act?.(); return; } if (evb) { if (!evb.wait) evb.go(); return; }
  if (player.bike) { if (atStand() && !player.air2) { player.air2 = true; fun('air'); sfx('pump'); toast('空気まんたん！', 'ケンさん「これで びゅんびゅんだ」\n自転車が はやくなった。', 4); } else sfx('bikebell'); return; }
  if (npc) { fun('talk'); npc.talk(); return; }
  if (cur && !bug) { cur.go(); return; }
  if (player.swing > 0) return; player.swing = 1; sfx('swish');
  setTimeout(() => {
    const k = netHit(player.pos, player.face); if (!k) return; const d = BUGS[k], first = !log.bugs[k]; log.bugs[k] = (log.bugs[k] || 0) + 1; save(); first ? jingle() : sfx('caught'); buzz(50); toast((first ? '【はじめて】' : '') + d.name + (first ? '' : `　${log.bugs[k]}ひき目`), d.note, first ? 5 : 3);
  }, 170);
}
export const actUp = () => { mode?.up?.(); events.release(); };
const stand = W(30, -5), atStand = () => Math.hypot(player.pos.x - stand.x, player.pos.z - stand.z) < 8;
export function sub() { if (events.canRush()) { events.rush(); return; } if (mode) setMode(null); else if (player.bike) dismount(); else if (busy <= 0 && jump()) sfx('hop'); }
function dismount() { player.bike = false; props.bike.rotation.x = props.bike.rotation.z = 0; player.pos.x += Math.cos(player.face) * .7; player.pos.z -= Math.sin(player.face) * .7; }
const top = W(HILL.u, HILL.v); let seenFw = 0, wet = 0;
export function updatePlay(dt, now, camera, h, active) {
  const p = player.pos; if (busy > 0) busy -= dt; updateFx(dt, now, camera.position, h); updateVillagers(dt, now, camera, active); if (!active) return;
  events.updateEvents(dt, now, !mode && !player.bike && busy <= 0);
  updateBugs(dt, p, player.speed, () => {}); mode?.update?.(dt, now);
  if (player.bike) { if (player.kind === 'water' || player.kind === 'paddy') dismount(); }
  if (props.pumpT > 0) { props.pumpT -= dt / 1.2; props.pump.rotation.x = Math.sin(Math.min(1, 1 - props.pumpT) * Math.PI) * .7; if (props.pumpT < .8) for (let i = 0; i < 3; i++) spark(W(-40, -71.16).x + rr(-.02, .02), G0 + .78, W(-40, -71.16).z, rr(-.1, .1), -.4, .25, 0xa8c8d4, .35, .06); if (props.pumpT <= 0) toast('井戸水', '手がきーんとするくらい、つめたい。', 3); }
  if (time.hour > 20.3 && time.hour < 22.5 && weather.rain < .2) { seenFw += dt; if (seenFw > 4 && !log.fun.hanabi) { fun('hanabi'); toast('花火大会', '南の山のむこうに、大きな花がひらいた。', 5); } }
  if (weather.rain > .7 && !events.busy()) { wet += dt; if (wet > 3 && !log.fun.rain) { fun('rain'); toast('夕立だ！', '土のにおいが、ふわっと上がってきた。\nすぐにやむよ。', 5); } }
  if (!log.fun.view && Math.hypot(p.x - top.x, p.z - top.z) < 7) { fun('view'); toast('てっぺん', '川も、田んぼも、ぜんぶ見える。', 5); }
  const on = events.busy(); evb = on ? events.button() : null; bug = mode || player.bike || evb ? null : nearestBug(p); cur = mode || player.bike || player.air || on ? null : SPOTS.find(s => s.ok(p)) || null;
  npc = mode || player.bike || on || bug || busy > 0 ? null : nearestNpc(p, cur ? 1.15 : 1.9);
  const lab = mode ? mode.label() : player.bike ? (atStand() && !player.air2 ? '空気を入れる' : 'ベル') : evb ? evb.label : npc ? 'はなす' : bug ? 'つかまえる！' : cur ? (typeof cur.label === 'function' ? cur.label() : cur.label) : 'あみをふる'; button($('act'), lab); $('act').classList.toggle('hot', !!(cur || bug || mode || npc || evb)); $('act').classList.toggle('wait', !!evb?.wait);
  const s = events.canRush() ? 'とばす' : mode ? 'やめる' : player.bike ? 'おりる' : 'ジャンプ'; button($('sub'), s);
}
