// 田舎遊び（釣り・ザリガニ・水切り・すいかの種・ブランコ・線香花火・はやぐい）も、ミニゲームに
import * as THREE from './three.js';
import { model } from './assets.js';
import { player } from './player.js';
import { time } from './daynight.js';
import { props } from './world.js';
import { heightAt, riverDist, pondR, waterAt, PLACE } from './terrain.js';
import { FIELDS } from './map.js';
import { surfaceAt } from './physics.js';
import { spark, splash, ring } from './fx.js';
import { aim, mash, rr, clamp, sfx } from './game.js';
import { GAMES } from './games.js';
import { eat, heal } from './store.js';
const { baa: BB } = PLACE, lerp = (a, b, t) => a + (b - a) * t, buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* 対応していない */ } };
// in: どこで つれるか（river=川 up=滝の近くの川上 pond=池 cray=田んぼの水路）  pull=引きの 強さ
export const FISH = {
  oikawa: { name: 'オイカワ', r: 1, in: ['river'], cm: [8, 16], pull: .8, yen: 30, w: 4, at: '川', hour: 'いつでも', note: '夏の オスは、青と 赤の はで な 色に なる。つりの 入門に ぴったり。' }, ugui: { name: 'ウグイ', r: 1, in: ['river', 'up'], cm: [12, 31], pull: 1, yen: 40, w: 4, at: '川', hour: 'いつでも', note: 'おなかに 赤い すじ。なんでも 食べる 食いしんぼうで、よく つれる。' },
  ayu: { name: 'アユ', r: 3, in: ['river'], cm: [14, 28], pull: 1.3, yen: 200, w: 1.8, when: () => time.hour > 7 && time.hour < 18, at: '川', hour: '昼', note: '川の石に つく こけを 食べるので、スイカの ような いい においが する。「香魚」とも 書く。' }, yamame: { name: 'ヤマメ', r: 3, in: ['up', 'river'], cm: [15, 31], pull: 1.4, yen: 220, w: 1.6, when: () => time.hour < 9.5 || time.hour > 16, at: '川上', hour: '朝・夕方', note: '体の 横の 丸い もようは「パーマーク」。「渓流の 女王」と よばれる。' },
  iwana: { name: 'イワナ', r: 4, in: ['up'], cm: [18, 42], pull: 1.7, yen: 380, w: 1.8, at: '滝の 近く', hour: 'いつでも', note: 'いちばん 冷たい 川上に すむ。とても 用心ぶかい。大雨の日に 陸を はって 進むことも ある。' }, nijimasu: { name: 'ニジマス', r: 2, in: ['river', 'up'], cm: [20, 48], pull: 1.5, yen: 150, w: 1.6, at: '川', hour: 'いつでも', note: '体の 横に 赤い おび。かかると、水の 上へ 大ジャンプ する。' }, kajika: { name: 'カジカ', r: 3, in: ['up'], cm: [6, 15], pull: .7, yen: 160, w: 1.6, at: '滝の 近くの 川底', hour: 'いつでも', note: '石に 化けて 川底に いる。水が きれいな ところ にしか すめない。' },
  funa: { name: 'ギンブナ', r: 1, in: ['pond'], cm: [10, 30], pull: 1, yen: 30, w: 4, at: '池', hour: 'いつでも', note: '「つりは フナに 始まり、フナに 終わる」。ほとんどが メス。' }, koi: { name: 'コイ', r: 3, in: ['pond'], cm: [35, 88], pull: 2, yen: 300, w: 1.4, at: '池', hour: 'いつでも', note: '70年 生きた 記録も ある。口の ひげで 味が わかる。引きが とても 重い。' }, tanago: { name: 'タナゴ', r: 3, in: ['pond'], cm: [5, 10], pull: .5, yen: 180, w: 1.6, when: () => time.hour > 6 && time.hour < 18, at: '池', hour: '昼', note: '貝の 中に たまごを うむ、ふしぎな 魚。光ると 宝石みたい。' }, bass: { name: 'ブラックバス', r: 2, in: ['pond'], cm: [22, 55], pull: 1.8, yen: 120, w: 1.8, at: '池', hour: 'いつでも', note: 'アメリカから 来た 魚。口が 大きく、小魚を ひとのみ。池に もどしては いけない。' },
  namazu: { name: 'ナマズ', r: 3, in: ['river', 'pond'], cm: [32, 68], pull: 1.9, yen: 260, w: 3, when: () => time.hour > 18.5 || time.hour < 5.5, at: '川・池', hour: '夜', note: '体じゅうで 味が わかる。地しんの 前に あばれると いう 言い伝えが ある。' }, unagi: { name: 'ウナギ', r: 5, in: ['river'], cm: [38, 92], pull: 2.1, yen: 1200, w: .9, when: () => time.hour > 19 || time.hour < 5, at: '川', hour: '夜', note: '2500キロも はなれた 海で 生まれて、川まで 旅してくる。まぼろしの 大物。' },
  dojo: { name: 'ドジョウ', r: 2, in: ['cray'], cm: [6, 15], pull: .5, yen: 50, w: 0, at: '田んぼの 水路', hour: 'ザリガニつりで', note: '口の まわりに ひげが 10本。水面で 空気を すって、おしりから 出す。' }, zari: { name: 'アメリカザリガニ', r: 1, in: ['cray'], cm: [6, 13], pull: .5, yen: 30, w: 0, at: '田んぼの 水路', hour: 'ザリガニつりで', note: '後ろ向きに とぶように にげる。はさみが とれても、また 生えてくる。' },
  boot: { name: '長ぐつ', r: 1, in: ['river', 'pond', 'up'], cm: [24, 24], pull: .4, yen: 5, w: .55, at: 'どこでも', hour: 'いつでも', note: 'だれの だろう。もう かたほうも、きっと 川に いる。魚では ない。' }
};
export const hook = { caught: () => {} };                                  // 図鑑へ書く（play.js が入れる）
let fl, line, catchM, slice, stone; const tip = new THREE.Vector3();
export function initAsobi(scene) {
  fl = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe04030 })), b2 = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .2, 5), new THREE.MeshLambertMaterial({ color: 0xffffff })); b2.position.y = .1; fl.add(b, b2); fl.visible = false; scene.add(fl);
  line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xe8eeee, transparent: true, opacity: .6 })); line.frustumCulled = false; line.visible = false; scene.add(line);
  catchM = { fish: model('fish', scene), cray: model('crayfish', scene) }; for (const m of Object.values(catchM)) { m.visible = false; m.scale.setScalar(1.5); }
  slice = model('slice'); slice.scale.setScalar(1.3); slice.position.set(0, 0, .06); slice.visible = false; player.bones.rf.add(slice);
  stone = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6).scale(1, .4, 1), new THREE.MeshLambertMaterial({ color: 0x77736a })); stone.visible = false; scene.add(stone);
  const y = f => f.d ?? f.h ?? 10, r = FIELDS.filter(f => f.k === 'rice').sort((a, b) => Math.hypot(a.x + 42, a.z - 130) - Math.hypot(b.x + 42, b.z - 130))[0]; CRAY.f = r; CRAY.x = r.x; CRAY.z = r.z - y(r) / 2 - .9; for (let i = 0; i < 24 && surfaceAt(CRAY.x, CRAY.z, 90).kind === 'paddy'; i++) CRAY.z -= .4;
}
export const CRAY = { x: 0, z: 0 };
function setLine(a, b, sag) { const q = line.geometry.attributes.position; for (let i = 0; i < 9; i++) { const t = i / 8; q.setXYZ(i, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, b.z, t)); } q.needsUpdate = true; }
const rodTip = () => { player.bones.rod.updateWorldMatrix(true, false); return player.bones.rod.localToWorld(tip.set(0, 2.5, .12)); };
const weighted = t => { const ks = Object.keys(t).filter(k => t[k].w && (!t[k].when || t[k].when())); let r = Math.random() * ks.reduce((s, k) => s + t[k].w, 0); for (const k of ks) if ((r -= t[k].w) < 0) return k; return ks[0]; };
// 水ぎわに いるとき、水のほうを さがす
let wt = 0, wr = null; export function shore(p, now) {
  if (now - wt < .3 && now >= wt) return wr; wt = now; wr = null; if (p.x > 900 || (riverDist(p.x, p.z) > 30 && pondR(p.x, p.z) > 1.7)) return null; if (surfaceAt(p.x, p.z, p.y).kind === 'water') return null; let n = 0, sx = 0, sz = 0;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = p.x + Math.sin(a) * 4.6, z = p.z + Math.cos(a) * 4.6, k = surfaceAt(x, z, 90).kind, k2 = surfaceAt(p.x + Math.sin(a) * 6.5, p.z + Math.cos(a) * 6.5, 90).kind; if (k === 'water' && k2 === 'water') { n++; sx += Math.sin(a); sz += Math.cos(a); } } if (n > 2) wr = Math.atan2(sx, sz); return wr;
}
const INA = '川と田んぼ', add = (id, chap, name, rule, medal, d) => { GAMES[id] = { id, chap, name, rule, medal, ...d }; };

add('fish', INA, 'つり 名人', '75びょうで 合計 何センチ？　うきが しずんだら「あげる！」', [95, 60, 25], {
  sec: 75, unit: 'cm', stay: true, wait: 1.2, btn: g => g.fs === 'bite' ? 'あげる！' : g.fs === 'wait' ? 'あげる' : '…',
  setup(g) { const p = player.pos, a = shore(p, -9) ?? player.face; wt = 0; g.a = a; g.tx = p.x + Math.sin(a) * 5.4; g.tz = p.z + Math.cos(a) * 5.4; g.Y = waterAt(g.tx, g.tz); g.put(p.x, p.z, a); player.pose = 'fish'; player.hold = 'rod'; fl.visible = line.visible = true; this.cast(g); g.look(p.x - Math.sin(a - .6) * 3.4, p.y + 2, p.z - Math.cos(a - .6) * 3.4, g.tx, g.Y + .5, g.tz); },
  cast(g) { g.fs = 'cast'; g.u = 0; player.swing = .8; sfx('swish'); g.s0 = null; }, clean() { fl.visible = line.visible = catchM.fish.visible = false; },
  act(g) { if (g.fs === 'bite') { g.got = weighted(FISH); g.fs = 'up'; g.u = 0; splash(g.tx, g.tz, 1, g.Y); sfx('splash'); } else if (g.fs === 'wait') { g.fs = 'again'; g.u = 0; sfx('miss'); g.pop('はやすぎた！', 'ng'); } }, idle(g, dt, now) { this.move(g, dt, now, true); }, update(g, dt, now) { this.move(g, dt, now); },
  move(g, dt, now, still) {
    g.u += dt; const a = rodTip(), Y = g.Y, tx = g.tx, tz = g.tz; let y = Y + Math.sin(now * 2) * .012;
    if (g.fs === 'cast') { const k = Math.min(1, g.u / .8); g.s0 ||= [a.x, a.z]; fl.position.set(lerp(a.x, tx, k), lerp(a.y, Y, k * k) + Math.sin(k * Math.PI) * 1.2, lerp(a.z, tz, k)); if (k === 1) { g.fs = 'wait'; g.u = 0; g.bt = rr(1.2, 4); ring(tx, tz, .7, Y); sfx('plip'); } }
    else if (g.fs === 'wait') { if (g.u > g.bt - 1 && Math.sin(now * 17) > .5) { y -= .035; if (Math.random() < dt * 4) ring(tx, tz, .35, Y); } fl.position.set(tx, y, tz); if (!still && g.u > g.bt) { g.fs = 'bite'; g.u = 0; sfx('bite'); buzz([40, 30, 80]); g.pop('いまだ！', 'ok'); splash(tx, tz, .4, Y); } }
    else if (g.fs === 'bite') { fl.position.set(tx + Math.sin(now * 23) * .05, Y - .16, tz); if (g.u > 1) { g.fs = 'again'; g.u = 0; sfx('miss'); g.pop('にげられた……', 'ng'); } }
    else if (g.fs === 'again') { fl.position.set(tx, y, tz); if (g.u > .9) this.cast(g); }
    else if (g.fs === 'up') { const k = Math.min(1, g.u / .5), p = player.pos, hx = p.x + Math.sin(g.a) * .75, hz = p.z + Math.cos(g.a) * .75; fl.position.set(lerp(tx, hx, k), lerp(Y, p.y + 1.35, k), lerp(tz, hz, k)); const f = catchM.fish; f.visible = g.got !== 'boot'; f.position.copy(fl.position); f.position.y -= .3; f.rotation.set(-Math.PI / 2 + .1, Math.sin(now * 14) * .5, 0); if (k === 1 && g.got && !g.cnt) { g.cnt = 1; const d = FISH[g.got], cm = Math.round(rr(...d.cm) * 10) / 10; if (g.got !== 'boot') g.score += cm; g.pop(`${d.name}　${cm}cm`, 'ok'); sfx('caught'); buzz(60); hook.caught(g.got, cm); } if (g.u > 1.7) { f.visible = false; g.cnt = 0; this.cast(g); } }
    setLine(a, fl.position, g.fs === 'wait' ? .25 : .05);
  }
});
add('cray', INA, 'ザリガニ つり', '50びょうで 何びき？　つかんだら ボタンを 押しつづけて、ゆっくり 引き上げよう。', [6, 4, 2], {
  sec: 50, unit: 'ひき', btn: g => g.fs === 'grab' ? 'ひっぱる' : '…', setup(g) { g.put(CRAY.x, CRAY.z, 0); player.pose = 'crouch'; player.hold = 'rod'; g.hold = false; line.visible = true; g.z = CRAY.z + 1.5; g.y = Math.max(heightAt(CRAY.x, g.z), -3) + .05; g.look(CRAY.x + 2.5, player.pos.y + 2, CRAY.z - 1.5, CRAY.x, player.pos.y + .2, CRAY.z + 1.4); this.drop(g); },
  drop(g) { g.fs = 'wait'; g.u = 0; g.at = rr(.9, 2.6); g.k = 0; g.gauge(null); }, act(g) { g.hold = true; if (g.fs === 'wait' && g.u < g.at) { g.at += .5; g.pop('まだだよ', ''); } }, up(g) { g.hold = false; if (g.fs === 'grab' && g.k > .05) { g.fs = 'lost'; g.u = 0; g.gauge(null); g.pop('はなして にげた！', 'ng'); sfx('plip', .8); } }, clean() { line.visible = catchM.cray.visible = false; },
  update(g, dt, now) {
    g.u += dt; const c = catchM.cray, a = rodTip(), x = CRAY.x, e = new THREE.Vector3(x, g.y + .15 + g.k * .75, g.z), w = g.fs === 'wait'; c.visible = g.fs === 'grab' || g.fs === 'show' || (w && g.u > g.at - 1); c.position.set(x + (w ? (g.at - g.u) * .4 : 0), g.y + .04 + g.k * .75, g.z); c.rotation.set(w ? 0 : -1.2 + Math.sin(now * 9) * .1, w ? Math.PI / 2 : 0, 0);
    if (w && g.u > g.at) { g.fs = 'grab'; g.u = 0; sfx('bite'); buzz(50); g.pop('つかんだ！', 'ok'); } if (g.fs === 'grab') { if (g.hold) g.k += dt / (1.05 + g.score * .12); else if (g.u > 2.4) { g.fs = 'lost'; g.u = 0; g.pop('いっちゃった…', 'ng'); } g.gauge(Math.min(1, g.k)); if (g.k >= 1) { g.fs = 'show'; g.u = 0; g.gauge(null); const cm = Math.round(rr(6, 12) * 10) / 10; g.add(1, `${cm}cm！`, 'ok'); sfx('caught'); hook.caught('zari', cm); splash(x, g.z, .3, g.y + .1); } }
    if ((g.fs === 'lost' && g.u > .8) || (g.fs === 'show' && g.u > .9)) this.drop(g); setLine(a, e, .05);
  }
});
add('stone', INA, '水切り', 'ゲージを 白い線で とめて なげよう。3回 なげて、いちばん はねた回数！', [13, 9, 5], aim({
  shots: 3, go: 'なげる', unit: '回', speed: 1.35, mark: .78, width: .55, stay: true, total: g => `さいこう ${g.score}回`, setup(g) { const p = player.pos; g.a = shore(p, -9) ?? player.face; wt = 0; g.put(p.x, p.z, g.a); g.look(p.x - Math.sin(g.a - .35) * 4, p.y + 1.9, p.z - Math.cos(g.a - .35) * 4, p.x + Math.sin(g.a) * 9, p.y - .4, p.z + Math.cos(g.a) * 9); }, clean() { stone.visible = false; },
  shot(g, q, i, next) { const n = q < .3 ? 0 : Math.round(q ** 2.2 * 13 + rr(0, 2.4)); g.h = [4.2]; for (let k = 0; k < n; k++) g.h.push(Math.max(.4, 2 * .88 ** k)); g.hi = 0; g.ht = 0; g.hd = .6; g.nn = n; g.next = next; stone.visible = true; player.swing = 1; sfx('swish'); },
  update(g, dt) { if (!g.h) return; const i = g.hi, L = g.h[i], T = i ? Math.max(.1, .33 * .93 ** i) : .45; g.ht += dt / T; const k = Math.min(1, g.ht), p = player.pos, d = g.hd + L * k, x = p.x + Math.sin(g.a) * d, z = p.z + Math.cos(g.a) * d, Y = waterAt(x, z); stone.position.set(x, i ? Y + Math.sin(k * Math.PI) * .42 * .86 ** i : lerp(p.y + .75, Y, k), z); stone.rotation.y += dt * 40; if (k === 1) { g.hd += L; g.ht = 0; ring(x, z, .8, Y); sfx('plip', 1 + i * .06); spark(x, Y + .02, z, 1, 1.5, 0, 0xaac4cc, .3, .06); if (i) g.pop(`${i}`, 'ok'); if (++g.hi >= g.h.length) { stone.visible = false; splash(x, z, .5, Y); sfx('splash'); g.score = Math.max(g.score, g.nn); g.pop(g.nn ? `${g.nn}回！` : 'ぼちゃん。', g.nn ? 'ok' : 'ng'); g.h = null; g.after(1, g.next); } } }
}));
add('seed', INA, 'すいかの種とばし', 'えんがわから「ぷっ！」。3回 とばして、いちばん 遠いのは？', [8.4, 7.2, 5], aim({
  shots: 3, go: 'ぷっ！', unit: 'm', dig: 2, speed: 1.55, mark: .84, width: .55, total: g => `さいこう ${g.score.toFixed(2)}m`, setup(g) { const B = props.baa, x = g.x = BB.x - 1.9, z = g.z = B.z + 4.55; g.y = B.g; g.put(x, z, 0, B.g + .53 - .42 + .0); player.pose = 'sit'; slice.visible = true; g.look(x + 4, B.g + 1.9, z + 5.4, x - .4, B.g + .8, z + 1.2); eat(3); }, clean() { slice.visible = false; stone.visible = false; stone.scale.setScalar(1); },
  shot(g, q, i, next) { sfx('spit'); g.s = { t: 0, d: 1.2 + q ** 1.6 * 7.5 + rr(-.2, .4), next }; stone.visible = true; stone.scale.setScalar(.45); },
  update(g, dt) { const s = g.s; if (!s) return; s.t += dt / (.35 + s.d * .07); const k = Math.min(1, s.t); stone.position.set(g.x, g.y + lerp(1.1, .03, k) + Math.sin(k * Math.PI) * s.d * .13, g.z + .2 + s.d * k); if (k === 1) { const d = Math.round(s.d * 100) / 100; g.s = null; g.score = Math.max(g.score, d); g.pop(`${d.toFixed(2)}m！`, d > 7 ? 'ok' : ''); sfx('land'); g.after(1, s.next); } }
}));
add('swing', INA, 'ブランコ 大ジャンプ', 'まえに うごきだす ときに「こぐ」。25びょうで どこまで 高く？', [68, 56, 38], {
  sec: 25, unit: '度', btn: 'こぐ', setup(g) { const s = props.swing; g.th = .12; g.w = 0; g.lw = 0; g.s = s; player.pose = 'sit'; this.pos(g); g.look(s.position.x + 5.4, s.position.y - 1.6, s.position.z + 3.8, s.position.x, s.position.y - 2, s.position.z); }, clean() { props.swing.rotation.x = 0; },
  act(g) { const ok = g.w > 0 && Math.abs(g.th) < .95; g.w += ok ? .55 : -.04; g.pop(ok ? 'ぐーん！' : 'いまじゃない', ok ? 'ok' : 'ng'); sfx(ok ? 'swish' : 'creak'); }, pos(g) { const q = g.s.position, L = 2.75; g.s.rotation.x = -g.th; player.pos.set(q.x, q.y - Math.cos(g.th) * L - .53, q.z + Math.sin(g.th) * L); player.face = 0; player.tilt = -g.th; },
  update(g, dt) { g.w += (-9.8 / 2.75 * Math.sin(g.th) - g.w * .05) * dt; g.th += g.w * dt; if (Math.abs(g.th) > 1.3) { g.th = Math.sign(g.th) * 1.3; g.w = 0; } if (g.lw < 0 !== g.w < 0) { sfx('creak'); g.score = Math.max(g.score, Math.round(Math.abs(g.th) * 57.3)); } g.lw = g.w; this.pos(g); }
});
add('senko', INA, '線香花火', '風が ふいたら ボタンで 手を かざして まもろう。なんびょう もつ？', [30, 22, 12], {
  unit: '秒', dig: 1, btn: 'かばう', hideTime: true, hud: g => g.t.toFixed(1) + '秒', setup(g) { const B = props.baa; g.put(BB.x + .6, B.z + 7.6, .3); player.pose = 'crouch'; g.hp = 1; g.ws = 0; g.wt = 3; g.hold = false; g.look(BB.x + 2.1, B.g + 1.3, B.z + 9.1, BB.x + .75, B.g + .62, B.z + 7.9); g.hv = new THREE.Vector3(); }, act(g) { g.hold = true; }, up(g) { g.hold = false; },
  update(g, dt, now) {
    g.wt -= dt; if (g.ws === 0 && g.wt < 0) { g.ws = 1; g.wt = .75; g.pop('風が くる！', 'ng'); sfx('launch'); } else if (g.ws === 1 && g.wt < 0) { g.ws = 2; g.wt = rr(.8, 1.9); } else if (g.ws === 2 && g.wt < 0) { g.ws = 0; g.wt = rr(1, 3.2) * Math.max(.45, 1 - g.t / 50); g.pop(''); }
    g.hp -= dt * (g.ws === 2 ? g.hold ? .012 : .5 : g.hold ? .09 : .011); player.pose = g.hold ? 'eat' : 'crouch'; player.bones.rf.updateWorldMatrix(true, false); player.bones.rf.localToWorld(g.hv.set(0, -.04, .02)); const h = g.hv, y = h.y - .22, k = clamp(g.hp) * (g.t < 2 ? .3 : 1), wx = g.ws === 2 ? 2.4 : 0; g.gauge(clamp(g.hp));
    spark(h.x, y, h.z, 0, 0, 0, 0xffb060, .06, .1 + Math.sin(now * 20) * .015, 0); for (let i = 0; i < 9; i++) if (Math.random() < k * dt * 34) { const a = rr(0, 6.28), b = rr(-1, 1), s = rr(.6, 1.6), q = Math.sqrt(1 - b * b); for (let j = 0; j < 4; j++) spark(h.x, y, h.z, Math.cos(a) * q * s * (1 - j * .16) + wx, b * s * (1 - j * .16), Math.sin(a) * q * s * (1 - j * .16), 0xffc878, rr(.12, .3), .035, 1.5, 3); if (Math.random() < .4) sfx('spark'); }
    if (g.hp <= 0 || g.t > 45) { g.score = Math.round(g.t * 10) / 10; spark(h.x, y, h.z, 0, 0, 0, 0xff6020, .5, .09, 9.8); g.finish(g.score); g.pop('ぽとり。'); }
  }
});
const gobble = (id, name, rule, x, z, f, medal, food, unit, side = .7) => add(id, '店と役場', name, rule, medal, mash({ sec: 10, unit: unit || '口', btn: 'たべる！', setup(g) { g.put(x(), z(), f); const p = player.pos; g.look(p.x + Math.sin(f + side) * 2.6, p.y + 1.6, p.z + Math.cos(f + side) * 2.6, p.x, p.y + 1, p.z); player.pose = 'eat'; if (id === 'hiya') g.actor('cook', x() - 1.5, z() - .4, 1.2, 'fold'); }, tap(g) { g.score++; player.pose = 'eat'; if (g.n % 3 === 0) sfx('eat'); const p = player.pos; spark(p.x + Math.sin(f) * .3, p.y + 1.15, p.z + Math.cos(f) * .3, rr(-1, 1), rr(.5, 2), rr(-1, 1), 0xf0e090, .5, .05); if (g.n % 20 === 0) g.pop('いい食べっぷり！', 'ok'); }, update() { player.pose = 'eat'; }, after() { eat(food); heal(food * .7); } }));
gobble('hiya', '冷やし中華 はやぐい', '10びょう 連打！　大将も びっくりの 食べっぷりを 見せよう。', () => 38.4, () => -18.6, 0, [68, 52, 32], 45, '口', -.35);
gobble('soft', 'ソフトクリーム とけるまえに', '炎天下の ソフトクリーム。とけるまえに 食べきれ！　連打！', () => PLACE.gas.x + 2, () => PLACE.gas.z - 7.4, Math.PI, [68, 52, 32], 18);
gobble('tomato', '朝どれトマト まるかじり', '直売所の トマト。10びょうで 何口 いける？', () => props.choku[0] + 3.2, () => props.choku[1], Math.PI / 2, [68, 52, 32], 22);
