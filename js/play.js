// できること ぜんぶ：ミニゲームの場所、買いもの、家での くらし、ボタンの はたらき
import * as THREE from './three.js';
import { model } from './assets.js';
import { player, cam, jump, dodge as roll, warpTo, goHome, DRIVE } from './player.js';
import { time, weather } from './daynight.js';
import { props } from './world.js';
import { PLACE, heightAt } from './terrain.js';
import { surfaceAt } from './physics.js';
import { BUGS, initBugs, updateBugs, netHit, nearestBug } from './bugs.js';
import { initFx, updateFx, spark, splash, puff } from './fx.js';
import { sfx, jingle, setCarSource } from './audio.js';
import { toast } from './memories.js';
import { initVillagers, updateVillagers, nearestNpc, npcs, who, say, tractorNear } from './villagers.js';
import { initTraffic, updateTraffic, nearestCar, nearMine, ride, getOff, mine, putCar, canBoard, train, cars } from './traffic.js';
import { ROOMS, room, inRoom, buildRooms, doorAt, goIn, goOut, fade, fading, setRoom } from './rooms.js';
import { Game, rr, pick } from './game.js';
import { GAMES, AKIYA } from './games.js';
import { initAsobi, shore, hook, CRAY, FISH } from './asobi.js';
import { life, heal, eat, earn, saveLife, MAXHP, LS, pace } from './store.js';
import * as events from './events.js';
import * as diary from './diary.js';
import { button, ICON } from './ui.js';
import { ORDER, KIND } from './kinds.js';
export { FISH, GAMES };

const $ = id => document.getElementById(id), { home: HO, baa: BB, gas: GS, super: SU, conbini: CO, ball: BA, cars: CA, plaza: PZ, shrine: SH, tower: TW, station: ST } = PLACE;
export const FUN = { bike: '自転車に乗った', ramune: '自販機で飲み物を買った', kuji: '駄菓子屋でくじを引いた', shrine: '神社でおまいりした', hanabi: '花火大会を見た', rain: '夕立にふられた', jizo: 'お地蔵さんに手を合わせた', rest: 'バス停でひと休みした', talk: '村の人と話した', air: '自転車に空気を入れてもらった', phone: '公衆電話で電話した', post: '手紙を出した', bell: '火の見やぐらの半鐘を鳴らした',
  view: '学校の屋上に立った', meal: 'うちで ごはんを食べた', sleep: 'ふとんで ねた', tv: 'テレビの 襲来予報を見た', shop: 'コンビニで 買いものをした', car: '自分の車を買った', train: '電車で となり町へ行った', grave: 'お墓まいりをした', ...Object.fromEntries(ORDER.map(k => [k, 1])) };
export const log = { bugs: {}, fish: {}, best: {}, fun: {}, game: {} };
{ const o = LS.get('natsu-play', {}); for (const k of Object.keys(log)) if (o && typeof o[k] === 'object' && o[k]) Object.assign(log[k], o[k]); for (const k in log.game) if (!log.game[k] || !Number.isFinite(log.game[k].b)) delete log.game[k]; }
let onLog = () => {}; const save = () => { LS.set('natsu-play', log); onLog(); }; export const setOnLog = f => { onLog = f; };
const fun = k => { if (!log.fun[k]) { log.fun[k] = 1; save(); } };
let scene, eye, mode = null, busy = 0, busyAll = false; const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* 対応していない */ } };
const hint = t => { $('hint').textContent = t || ''; $('hint').hidden = !t; }, gauge = v => { $('gauge').hidden = v === null; if (v !== null) $('gaugeIn').style.width = v * 100 + '%'; }, mark = v => { $('gaugeMark').hidden = v === null; if (v !== null) $('gaugeMark').style.left = v * 100 + '%'; };
const free = () => { player.lock = false; player.pose = null; player.hold = 'net'; player.tilt = 0; player.lift = 0; };
function setMode(m) { const o = mode; mode = null; o?.exit?.(); gauge(null); mark(null); mode = m; hint(m?.hint); if (!m) free(); else m.enter?.(); }
export const cancelMode = () => { if (mode) setMode(null); closeMenu(); }, inGame = () => mode instanceof Game ? mode : null;
const env = { hint, gauge, mark, get scene() { return scene; }, quit: () => setMode(null), rec: id => log.game[id] || { b: 0, m: 0, n: 0 }, save: (id, v, m) => { const d = GAMES[id], o = log.game[id] || { b: v ?? 0, m: 0, n: 0 }; o.n++; if (v !== null && (o.n === 1 || (d.low ? v < o.b || !o.ok : v > o.b))) { o.b = Math.round(v * 100) / 100; } if (v !== null) o.ok = 1; if (v === null && !o.ok) o.b = d.low ? 999 : 0; o.m = Math.max(o.m, m); log.game[id] = o; save(); } };
export const startGame = id => { if (events.busy() || mode) return; getOffAll(); setMode(new Game(GAMES[id], env)); };
const getOffAll = () => { if (player.car) getOff(); if (player.bike) dismount(); };

/* ---------- けがと たおれたとき ---------- */
export function hurt(n, dx = 0, dz = 0) {                            // 体力がへる。n 点、(dx,dz) の向きへ とばされる
  if (player.inv > 0 || player.fly || faintT > 0 || mode) return false; player.inv = 1.1; heal(-n); player.stun = .34; player.kb = [dx, dz]; if (player.car) { player.kb = null; player.stun = 0; } player.shake = Math.max(player.shake, .22 + n * .006); sfx('hurt'); buzz(70); const f = $('hurt'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); if (life.hp <= 0) faint(); return true;
}
let faintT = 0; export const fainted = () => faintT > 0;
function faint() {                                                   // 体力0：うちの ふとんで 目がさめる
  faintT = 3.2; if (player.car) getOff(); if (player.bike) dismount(); player.lock = true; player.pose = 'lie'; player.fight = false; sfx('down'); pace.slow(.3, 1.1); $('down').hidden = false; const fight = events.busy();
  setTimeout(() => fade(() => { $('down').hidden = true; wake(fight); }), 2000);
}
function wake(fight) { setRoom('home'); const b = inRoom('home', 'bed'); warpTo(b.x + .1, b.z + 1.3, Math.PI * .5, 0); cam.yaw = .7; cam.pitch = .5; free(); life.hp = fight ? 60 : 70; saveLife(); faintT = 0; player.inv = 2; events.onFaint?.(); if (who.mom) say(who.mom, fight ? 'むちゃするから！　……おにぎり、もっていきな。' : 'だいじょうぶ？　すこし ねていなさい。', 5); toast('うちに はこばれた', fight ? '村の みんなは まだ 戦っている。\nげんかんを 出て、もどろう！' : 'お母さんが、ぬれタオルを のせてくれていた。', 4.5); }

/* ---------- えらぶ画面（店・ねる など） ---------- */
function menu(title, text, items) {                                  // items: [[ことば, 右の字, できるか, すること]…]
  const c = $('cardIn'); c.innerHTML = '<small></small><h3></h3><p></p><div class="list"></div><div class="cbtn"></div>'; c.querySelector('small').textContent = `さいふ ${life.yen.toLocaleString()}円`; c.querySelector('h3').textContent = title; c.querySelector('p').textContent = text;
  for (const [t, r, ok, f] of items) { const b = document.createElement('button'); b.innerHTML = '<span></span><i></i>'; b.firstChild.textContent = t; b.lastChild.textContent = r; b.disabled = !ok; b.addEventListener('click', () => { closeMenu(); f(); }); c.querySelector('.list').append(b); } const q = document.createElement('button'); q.textContent = 'とじる'; q.addEventListener('click', closeMenu); c.querySelector('.cbtn').append(q); $('card').hidden = false; menuOn = true; player.lock = true; sfx('page');
}
let menuOn = false; function closeMenu() { if (!menuOn) return; menuOn = false; $('card').hidden = true; if (!mode) free(); }
const buy = (t, yen, f) => [t, yen ? yen + '円' : 'ただ', life.yen >= yen, () => { earn(-yen); sfx(yen ? 'yen' : 'ok'); f(); }];
const snack = (food, hp, title, text) => () => { player.lock = true; player.pose = 'eat'; player.hold = ''; sfx('eat'); busy = 1.8; setTimeout(() => { free(); eat(food); heal(hp); sfx('heal'); toast(title, text, 3.5); }, 1700); };
const SHOP = { conbini: () => menu('ヒナタマート', '「いらっしゃいませ。あたため ますか？」', [buy('おにぎり（体力＋25）', 130, () => { fun('shop'); snack(20, 25, 'おにぎり', 'しゃけ だった。')(); }), buy('ラムネ（体力＋10）', 120, () => { fun('shop'); snack(5, 10, 'ラムネ', 'しゅわしゅわ。ビー玉が からん。')(); }), buy('からあげ弁当（体力＋60）', 480, () => { fun('shop'); snack(60, 60, 'からあげ弁当', 'おなかが、ずっしり。')(); }), buy('きずぐすり（体力 ぜんかい）', 700, () => { fun('shop'); heal(999); sfx('heal'); toast('きずぐすり', 'しみる！　……けど、もう いたくない。', 3.5); })]), super: () => menu('スーパーひなた', 'きょうの お買い得', [buy('すいか（体力＋40）', 380, snack(30, 40, 'すいか', '切って そのまま がぶり。')), buy('コロッケ（体力＋20）', 80, snack(16, 20, 'コロッケ', 'あつあつ、さくさく。')), buy('麦茶（体力＋8）', 90, snack(3, 8, '麦茶', 'ごくごく。夏の 味。')), buy('お花（お墓まいり用）', 200, () => { life.flower = (life.flower || 0) + 1; saveLife(); toast('お花を 買った', 'お墓に そなえよう。', 3); })]) };
export const PRICE = { keitora: 1200, keicar: 1800, van: 2600, sedan: 3500, tractor: 4000, sports: 8000, bus: 12000 };
const carShop = () => menu('ヒナタモータース', '日向町では 10さいから 車に のれます（ゲームの 中だけ）', Object.entries(PRICE).map(([k, yen]) => life.cars.includes(k) ? [DRIVE[k].name, life.car === k ? 'つかっている' : 'のりかえる', life.car !== k, () => { deliver(k); toast(DRIVE[k].name, '店の まえに 出しておいたよ。', 3.5); }] : [`${DRIVE[k].name}　最高 ${Math.round(DRIVE[k].top * 3.6)}km/h`, yen.toLocaleString() + '円', life.yen >= yen, () => { earn(-yen); life.cars.push(k); deliver(k); fun('car'); jingle(); toast(`${DRIVE[k].name}を 買った！`, '店の まえに 出しておいたよ。\n敵に 体当たりも できるぞ。', 5); }]));
const deliver = k => putCar(k, CA.x + 16, CA.z + 13.5, Math.PI / 2);

/* ---------- うちの くらし ---------- */
const MEAL = { asa: ['ごはんと みそしる', 'たまごやきが、あまくて おいしい。'], hiru: ['そうめん', 'みょうがと しょうが。つるつる いける。'], yoru: ['カレーライス', '夏やさいの カレー。おかわりした。'] };
function dinner() { if (life.food > 96 && life.hp >= MAXHP) { say(who.mom, 'さっき 食べたばかりでしょ。', 3); return; } const t = inRoom('home', 'table'); warpTo(t.x, t.z, Math.PI, 0); cam.yaw = .6; cam.pitch = .45; player.lock = true; player.pose = 'floor'; player.hold = ''; const m = MEAL[time.hour < 10.5 ? 'asa' : time.hour < 16 ? 'hiru' : 'yoru'], p = player.pos, L = []; for (const [n, dx] of [[0xf8f6f0, -.24], [0xb04a28, 0], [0xf0e0a0, .24]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .06, .07, 12), new THREE.MeshLambertMaterial({ color: n })); b.position.set(p.x + dx, .42, p.z - .68); scene.add(b); L.push(b); } say(who.mom, 'はい、めしあがれ。', 3); let n = 0; const iv = setInterval(() => { sfx('eat'); if (++n > 2) clearInterval(iv); }, 900); busy = 3.6; setTimeout(() => { L.forEach(b => scene.remove(b)); free(); player.pos.z += .9; eat(60); heal(55); sfx('heal'); fun('meal'); toast(m[0], m[1] + '\nごちそうさまでした。', 4); }, 3500); }
function bed() { menu('ふとん', 'おひさまの においが する。', [['朝まで ぐっすり ねる', '体力 ぜんかい', true, () => sleep()], ['1時間 ひるねする', '体力＋30', time.hour < 22, () => { layDown(); setTimeout(() => fade(() => { time.set(Math.min(28.5, time.hour + 1)); heal(30); up(); }), 1500); }]]); }
const layDown = () => { const b = inRoom('home', 'bed'); warpTo(b.x - .55, b.z + .85, 0, 0); player.lock = true; player.pose = 'lie'; player.hold = ''; player.lift = .22; cam.yaw = 1.1; cam.pitch = .6; busy = 4; sfx('snore'); }, up = () => { free(); const b = inRoom('home', 'bed'); player.pos.set(b.x + 1.1, 0, b.z + .9); busy = 0; };
function sleep() { if (events.busy()) { say(who.mom, 'いまは ねてる 場合じゃ ないわよ！', 3); return; } layDown(); setTimeout(() => sfx('snore'), 1300); setTimeout(() => fade(() => morning()), 2300); }
export function morning(text) { time.set(6.5); events.newDay(); diary.newDay(); life.day++; life.hp = MAXHP; life.food = Math.max(35, life.food - 30); saveLife(); setRoom('home'); layDown(); up(); cam.yaw = .7; cam.pitch = .42; fun('sleep'); toast('あさ 6時半', text || 'ラジオ体操の 音楽が きこえる。\nきょうも いい天気だ。', 4); }
function tv() { player.lock = true; player.pose = 'floor'; player.hold = ''; const t = inRoom('home', 'tv'); warpTo(t.x + 1.15, t.z, -Math.PI / 2, 0); cam.yaw = 1.2; cam.pitch = .25; busy = 3; player.lock = true; player.pose = 'floor'; sfx('tv'); setTimeout(() => sfx('tv'), 1400); setTimeout(() => { free(); fun('tv'); toast('襲来予報', events.forecast(), 6); }, 2800); }

/* ---------- 電車で となり町へ ---------- */
function trainRide() { const d = time.hour; if (life.yen < 200) { toast('きっぷ', 'となり町まで 200円。おこづかいが たりない。', 3); return; } earn(-200); sfx('coin'); player.lock = true; player.hide = true; busy = 9; train.t = Math.min(train.t, 2.2); fun('train'); setTimeout(() => fade(() => { toast('となり町', pick(['えいがを 見て、クレープを 食べた。', '大きな 本屋で、図鑑を たちよみした。', 'デパートの 屋上で、ソフトクリーム。']) + '\n帰りの 電車は、夕日が きれいだった。', 5); }), 4200); setTimeout(() => fade(() => { player.hide = false; time.set(Math.min(28, d + 1.5)); eat(15); heal(20); const [x, z] = props.platform.L(4, 0); warpTo(x, z, props.ry0 + Math.PI, props.platform.y); free(); busy = 0; }), 7600); }

/* ---------- 場所と できること ---------- */
const at = (x, z, r, k = null) => p => room.key === k && Math.hypot(p.x - x, p.z - z) < r, nightish = () => time.hour > 18.6 || time.hour < 5.2, timed = (sec, f) => { busy = sec; f(); };
const DRINK = ['ラムネ', '麦茶', 'みかんジュース', 'サイダー', 'コーヒー牛乳', 'りんごジュース'], LOTS = [['大吉', '待ち人、もう近くに来ている。'], ['中吉', '寄り道に、よいことあり。'], ['小吉', '夕立に注意。でも虹が出る。'], ['吉', '大きな虫、とれる。'], ['末吉', '宿題は、あしたから本気出す。']];
const KUJI = [['一等！', '特大の スーパーボールと 1000円！　店のおばちゃんも 大よろこび。', 1000], ['二等', '紙ひこうきと 200円を もらった。', 200], ['三等', 'きなこ棒。つまようじの先が赤い。50円 もどってきた！', 50], ['はずれ', 'ちいさなガムをもらった。これはこれで、うれしい。', 0], ['はずれ', '「またおいで」と、おばちゃんが笑った。', 0]];
function pray(text, title, snd, f) { player.lock = true; player.pose = 'pray'; player.hold = ''; player.face = f; sfx(snd); setTimeout(() => sfx('clap'), snd === 'bell' ? 1100 : 100); busy = 2.6; setTimeout(() => { free(); toast(title, text, 5); }, 2500); }
let SPOTS = []; const G = (id, x, z, r = 2, k = null, y) => ({ id, x, z, y, k, ok: at(x, z, r, k), label: GAMES[id].name, go: () => startGame(id) }), D = (x, z, r, label, go, k = null, icon) => ({ x, z, k, icon, ok: at(x, z, r, k), label, go });
function spots() {
  const R = (room, n, id, r = 1.5) => { const q = inRoom(room, n); return G(id, q.x, q.z, r, room, 0); }, Q = (rm, n, label, go, r = 1.4) => { const q = inRoom(rm, n); return D(q.x, q.z, r, label, go, rm); }, S = props.swing.position, { school: SC, ground: GR, pool: PO } = PLACE, L = props.platform.L, [hx, hz] = L(13, -.4), [tx, tz] = props.choku, bl = [PZ.x + 3.5, PZ.z - 3.1], ak = AKIYA;
  const br = GAMES.dive, [sk, sz] = [GAMES.soko, 0]; void br; void sk; void sz;
  SPOTS = [
    /* 学校 */ G('run50', GR.x - 27, GR.z + 8, 2.6), G('pk', props.goalE - 12, GR.z, 2.6), G('daruma', SC.x + 16, SC.z - 8.6, 2.4), G('paper', props.roof.x + 6, props.roof.z + 3.6, 2.2, null, props.roof.y), R('class', 'quiz', 'calc'), R('gym', 'basket', 'hoop', 2), R('gym', 'jump', 'tobi', 2), G('swim', PO.x, PO.z + 11.2, 2.4), Q('class', 'roof', '屋上へ のぼる', () => { sfx('door'); fade(() => { setRoom(null); const r = props.roof; warpTo(r.x + 12, r.z + 2, 0, r.y); cam.pitch = .3; fun('view'); }); }), D(SC.x + 12, SC.z + .4, 1.8, '階段を おりる', () => { sfx('door'); goIn('class', 'roof'); }, null, 'door'),
    /* 店 */ G('cart', SU.x + 2, SU.z + 14.4, 2.2), G('load', SU.x + 20, SU.z - 15, 2.4), R('super', 'reg', 'regi'), R('super', 'sale', 'sale', 1.9), Q('super', 'shop', '買いものをする', SHOP.super, 1.8), Q('conbini', 'shop', '買いものをする', SHOP.conbini, 1.6), Q('conbini', 'reg', '買いものをする', SHOP.conbini, 1.3), R('conbini', 'work', 'order', 1.2), R('hall', 'stamp', 'stamp', 1.6),
    Q('hall', 'mado', '窓口で きく', () => toast('住民の窓口', `いまの 住民：${npcs.length + 1}人　お墓：${12 + life.graves.length}基\n守った回数 ${life.wins}回・負けた回数 ${life.loses}回`, 6)), Q('hall', 'tel', '襲来の 予報を 見る', () => { fun('tv'); toast('防災の けいじばん', events.forecast(), 6); }),
    Q('cars', 'buy', '車を 買う・えらぶ', carShop, 1.9), ...[0, 1, 2, 3].map(i => Q('cars', 'car' + i, '車を 見る', carShop, 3)),
    /* 駅と町 */ R('station', 'gate', 'kippu', 1.3), Q('station', 'home', 'ホームへ 出る', () => goOut(true), 1.3), G('hassha', hx, hz, 1.8, null, props.platform.y), { x: L(0, 0)[0], z: L(0, 0)[1], k: null, hide: 1, ok: p => room.key === null && canBoard(p), label: '電車に のる（200円）', go: trainRide }, G('race', -6, 77.6, 2.4), G('news', -78, 12.8, 2.2), G('kimo', -88, 22.6, 2.4), G('bell2', bl[0] - 2.2, bl[1] + 1.6, 1.5), G('cat', -76, 9.6, 1.5), G('bat', props.home.x + 1.6, props.home.z + 2.2, 2.4), G('drive', CA.x - 3, CA.z - 15, 2.6), { ...D(bl[0], bl[1] - .4, 1.4, '半鐘を 鳴らす（襲来！）', () => { player.lock = true; player.hold = ''; player.pose = 'cheer'; player.face = Math.PI; sfx('hansho'); busy = 2.8; setTimeout(() => { free(); fun('bell'); if (!events.busy()) events.start(events.next_()); }, 2700); }, null, 'bell') },
    D(20, -18.2, 2, 'くじを引く（50円）', () => { if (life.yen < 50) { toast('くじ', 'おこづかいが たりない。ミニゲームで かせごう。', 3); return; } earn(-50); timed(1.8, () => { sfx('coin'); setTimeout(() => { fun('kuji'); const k = Math.random() < .08 ? KUJI[0] : pick(KUJI.slice(1)); if (k[2]) earn(k[2]); toast(k[0], k[1], 5); k === KUJI[0] ? jingle() : sfx('caught'); }, 700); }); }), D(28.8, -19.6, 1.6, '飲み物を買う（120円）', () => { if (life.yen < 120) { toast('自動販売機', 'おこづかいが たりない。', 3); return; } earn(-120); timed(2.4, () => { sfx('coin'); setTimeout(() => sfx('can'), 500); setTimeout(() => sfx('pop'), 1500); const lucky = Math.random() < .14; setTimeout(() => { fun('ramune'); heal(12); eat(4); toast(pick(DRINK), lucky ? 'ピピピピ……「あたり」！　120円 もどってきた。' : 'ごくごく。のどの奥まで、夏がしみた。', 4); if (lucky) { earn(120); sfx('caught'); } }, 1700); }); }),
    G('hiya', 38.4, -18.2, 1.9), G('soft', GS.x + 2, GS.z - 7.6, 2.1), G('tomato', tx + 3.2, tz, 2), D(ST.x + 24, ST.z - 9.7, 1.3, '電話をかける', () => { player.lock = true; player.hold = ''; player.pose = 'talk'; player.face = 0; sfx('coin'); setTimeout(() => sfx('bite'), 700); busy = 3; setTimeout(() => { free(); fun('phone'); toast('もしもし？', pick(['「うん、元気。きょうはカブトムシをさがすの」', '「え？　巨人？　うん、さっき来たよ」', '「おばあちゃんち？　歩いて 10分。また 行くね」']), 5); }, 2900); }), D(ST.x + 22, ST.z - 9.9, 1.2, '手紙を出す', () => timed(1.2, () => { sfx('swish'); setTimeout(() => sfx('can'), 350); fun('post'); toast('てがみ', '「てんこうした 友だちへ。きょうも町は平和です」', 4); })),
    D(-11.6, 24, 1.5, 'ベンチで休む', () => setMode(rest())), D(SH.x, SH.z - 1.7, 2.2, '鈴を鳴らす', () => { fun('shrine'); const k = pick(LOTS); if (k[0] === '大吉') earn(200); pray(k[1] + (k[0] === '大吉' ? '\n帰り道で 200円 ひろった。' : ''), 'おみくじ：' + k[0], 'bell', Math.PI); }), D(props.jizo[0] - 1.6, props.jizo[1], 1.8, '手を合わせる', () => { fun('jizo'); pray('風がふいて、よだれかけが少しゆれた。', 'お地蔵さん', 'land', Math.PI / 2); }), { x: props.grave.x + 6, z: props.grave.z, k: null, ok: p => room.key === null && Math.abs(p.x - props.grave.x - 10) < 13 && Math.abs(p.z - props.grave.z - 1) < 5.5, label: 'お墓まいりを する', go: () => { fun('grave'); const g = events.nearGrave(player.pos), fl = life.flower > 0; if (fl) { life.flower--; saveLife(); } pray(g ? `${g.t}\n${g.d}日目「${g.n}」で 村が 負けた日の お墓。\n……本人は となりで 手を ふっている。` : 'ご先祖さま、きょうも 村を 見ていてください。', fl ? 'お花を そなえた' : 'お墓まいり', 'clap', Math.PI); if (fl) heal(20); } },
    /* 川と田んぼ */ G('dive', ...divePt(), 2.2), G('tractor', -56, 136, 2.6), G('soko', ...sokoPt(), 2.6), G('mushi', -141, -196, 3), G('pump', BB.x - 10, BB.z + 1.4, 1.5), G('swing', S.x, S.z + 1.4, 2), G('seed', BB.x - 1.9, BB.z + 2.2, 2), G('senko', BB.x + 3.4, BB.z + 7.6, 1.6), G('cray', CRAY.x, CRAY.z, 2.2), { ...G('stone', -41.9, 77.3), ok: p => stonePt(p) }, { ...G('fish', 0, 0), hide: 1, ok: p => room.key === null && shore(p, performance.now() / 1000) !== null },
    /* うち */ Q('home', 'table', 'ごはんを 食べる', dinner, 1.5), Q('home', 'bed', 'ふとん', bed, 1.5), Q('home', 'tv', 'テレビを 見る', tv, 1.3), R('home', 'desk', 'kanji', 1.2), R('home', 'kitchen', 'egg', 1.1), R('home', 'bath', 'bath', 1.4), Q('home', 'fridge', '冷蔵庫を あける', () => menu('れいぞうこ', 'ひんやり。', [buy('麦茶（体力＋8）', 0, snack(3, 8, '麦茶', 'うちの 麦茶が いちばん。')), buy('きのうの すいか（体力＋20）', 0, snack(14, 20, 'すいか', 'よく ひえてる。'))]), 1.1), G('water', HO.x - 3, HO.z + 9, 1.7), G('wash', props.garage.x + 3.4, props.garage.z + 2.4, 1.8),
    { x: 0, z: 0, k: null, hide: 1, ok: p => room.key === null && !player.bike && Math.hypot(p.x - props.bike.position.x, p.z - props.bike.position.z) < 1.7, label: '自転車にのる', go: () => { player.bike = true; fun('bike'); sfx('bikebell'); } }, { x: 0, z: 0, k: null, hide: 1, ok: p => room.key === null && nearMine(p), label: () => `${DRIVE[mine.c.kind].name}に のる`, go: () => { ride(); hint(''); } }
  ];
  badges();
}
import { BRIDGE, W } from './map.js';
const divePt = () => { const c = Math.cos(BRIDGE.ry), s = Math.sin(BRIDGE.ry); return [BRIDGE.x - c + s * 1.3, BRIDGE.z + s + c * 1.3]; }, sokoPt = () => { const [x, z] = W(1540, 888); return [x - 12, z + 6.5]; }, stonePt = p => room.key === null && Math.hypot(p.x + 41.9, p.z - 75) < 7 && shore(p, performance.now() / 1000) !== null;
function rest() { return { label: () => '立つ', hint: 'ひと休み…（時間が早く進む）', enter() { player.lock = true; player.pose = 'sit'; player.hold = ''; player.pos.set(-13, surfaceAt(-11.5, 24, 90).y - .02, 24); player.face = Math.PI / 2; cam.yaw = 2.2; cam.pitch = .06; fun('rest'); }, exit() { player.pos.x = -11.4; }, act() { setMode(null); }, update(dt) { time.sec += dt * 11; heal(dt * 2); } }; }
/* ミニゲームの 場所の しるし */
let marks = []; const MC = ['#ffffff', '#c8824a', '#c9d3dc', '#ffc93a'];
function badge(m) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.translate(48, 44); g.fillStyle = '#16262fe0'; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.moveTo(-10, 32); g.lineTo(0, 48); g.lineTo(10, 32); g.fill(); g.lineWidth = 6; g.strokeStyle = MC[m]; g.beginPath(); g.arc(0, 0, 33, 0, 7); g.stroke(); g.fillStyle = MC[m]; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8.5 : 20; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function badges() { const T = [0, 1, 2, 3].map(badge), M = T.map(t => new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); marks = SPOTS.filter(s => s.id && !s.hide).map(s => { const m = new THREE.Sprite(M[0]); m.visible = false; m.userData = { s, M, y: s.y ?? surfaceAt(s.x, s.z, 90).y }; scene.add(m); return m; }); }
function updateBadges(now, on) { const p = player.pos; for (const m of marks) { const { s, M, y } = m.userData, d = Math.hypot(s.x - p.x, s.z - p.z); m.visible = on && s.k === room.key && d < 70 && Math.abs(y - p.y) < 30; if (!m.visible) continue; m.material = M[log.game[s.id]?.m || 0]; const k = Math.min(1.5, .55 + d * .016, Math.hypot(eye.position.x - s.x, eye.position.z - s.z) * .1); m.scale.setScalar(k); m.position.set(s.x, y + (s.k ? 1.95 : 2.2) + k * .3 + Math.sin(now * 2.4 + s.x) * .07, s.z); } }

export function initPlay(s, camera) {
  scene = s; eye = camera; buildRooms(s); initTraffic(s, camera); initVillagers(s, camera); setCarSource(() => { const a = nearestCar(), b = tractorNear(); return b[0] < a[0] ? b : a; }); initFx(s); initBugs(s); initAsobi(s); spots();
  events.initEvents(s, { hint, gauge, fun, fade, hurt, morning, cancel: () => { cancelMode(); busy = 0; }, done: k => log.fun[k], unbike: () => { if (player.bike) dismount(); }, photo: diary.photo, free });
  hook.caught = (k, cm) => { const o = log.fish[k] || [0, 0]; log.fish[k] = [o[0] + 1, Math.max(o[1], cm)]; save(); };
  train.onHit = (side, v) => { if (hurt(20, 0, side * Math.min(13, v))) { player.pos.z += side * 1.1; toast('あぶない！', '線路に 入っちゃ だめ！', 3); } };
  cars.onHit = (c, side) => { if (c.v > 6) hurt(8, Math.cos(c.a) * side * 5, -Math.sin(c.a) * side * 5); sfx('horn'); };
  player.onLand = (kind, h) => { const p = player.pos; if (kind === 'dive' || kind === 'water') { if (kind === 'water' && h < .6) { sfx('splash'); return; } if (kind === 'water') return; splash(p.x, p.z, h > 1.6 ? 3 : 1.4); sfx(h > 1.6 ? 'bigsplash' : 'splash'); } else { sfx('land'); if (h > 7 && !player.fight) hurt(Math.min(40, (h - 5) * 4)); } };
  player.onSkid = () => {};
}

let cur = null, bug = null, npc = null, evb = null, door = null;
function swingNet() {
  if (player.swing > 0) return; player.swing = 1; sfx('swish');
  setTimeout(() => { const k = netHit(player.pos, player.face); if (!k) return; const d = BUGS[k], first = !log.bugs[k]; log.bugs[k] = (log.bugs[k] || 0) + 1; save(); first ? jingle() : sfx('caught'); buzz(50); const g = inGame(); if (g?.on && g.def.net) { g.add(1, d.name, 'ok'); return; } toast((first ? '【はじめて】' : '') + d.name + (first ? '' : `　${log.bugs[k]}ひき目`), d.note, first ? 5 : 3); }, 170);
}
export function act() {
  if (fading() || faintT > 0 || menuOn) return; if (mode) { const g = inGame(); if (g?.on && g.def.net) swingNet(); else mode.act?.(); return; } if (evb) { if (!evb.wait) evb.go(); return; } if (busy > 0) return;
  if (player.car) { sfx('horn'); return; }
  if (player.bike) { if (atStand() && !player.air2) { player.air2 = true; fun('air'); sfx('pump'); toast('空気まんたん！', 'ケンさん「これで びゅんびゅんだ」\n自転車が はやくなった。', 4); } else sfx('bikebell'); return; }
  if (npc) { fun('talk'); npc.talk(); return; } if (bug) { swingNet(); return; } if (door) { useDoor(); return; } if (cur) { cur.go(); return; } swingNet();
}
function useDoor() { if (room.key === 'home' && events.busy() && events.comeBack()) { sfx('door'); return; } if (room.key) goOut(); else { if (player.fight) return; goIn(door); } }
export const actUp = () => { mode?.up?.(); events.release(); };
const atStand = () => Math.hypot(player.pos.x - GS.x, player.pos.z - GS.z) < 9;
export function sub() { if (events.canRush()) { events.rush(); return; } if (fading() || menuOn) return; const g = inGame(); if (g) { if (g.free && !player.car && !player.bike && jump()) sfx('hop'); return; } if (mode) setMode(null); else if (player.car) { getOff(); } else if (player.bike) dismount(); else if (busy <= 0 && jump()) sfx('hop'); }
export function dodge() { if (!player.fight || mode) return; if (roll()) { sfx('dash'); events.onDodge?.(); } }
export const subUp = () => events.subUp?.(), leave = () => getOffAll();
export const special = () => events.special?.();
function dismount() { player.bike = false; props.bike.rotation.x = props.bike.rotation.z = 0; player.pos.x += Math.cos(player.face) * .7; player.pos.z -= Math.sin(player.face) * .7; }

let seenFw = 0, wet = 0, doorT = 0, lt = 0;
export function updatePlay(dt, now, camera, h, active) {
  const p = player.pos, on = events.busy(); if (busy > 0) busy -= dt; updateFx(dt, now, camera.position, h); updateTraffic(dt, now, npcs, on); updateVillagers(dt, now, camera, active); updateBadges(now, active && !on && !mode && !player.car); if (!active) return;
  events.updateEvents(dt, now, !mode && busy <= 0 && !menuOn && !fading() && faintT <= 0);
  updateBugs(dt, p, player.speed, () => {}); mode?.update?.(dt, now); const g = inGame(); if (g) { const f = g.view(camera, dt) || 56; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } } $('stick').style.visibility = g && !g.free ? 'hidden' : ''; player.fixed = (g && !g.free) || events.canRush(); if (faintT > 0) faintT -= dt * .1;
  life.food = Math.max(0, life.food - dt * .09); if (!on && !mode && life.hp < MAXHP && life.hp > 0 && life.food > 15) life.hp = Math.min(MAXHP, life.hp + dt * (room.key === 'home' ? 2.2 : .5)); if ((lt += dt) > 2) { lt = 0; saveLife(); }
  if (player.bike && (player.kind === 'water' || player.kind === 'paddy')) dismount();
  if (props.pumpT > 0 && !mode) props.pump.rotation.x = 0; if (!mode && props.pump.rotation.x) props.pump.rotation.x = 0;
  if (time.hour > 20.3 && time.hour < 22.5 && weather.rain < .2 && !room.key) { seenFw += dt; if (seenFw > 4 && !log.fun.hanabi) { fun('hanabi'); toast('花火大会', '南の山のむこうに、大きな花がひらいた。', 5); } }
  if (weather.rain > .7 && !on && !room.key) { wet += dt; if (wet > 3 && !log.fun.rain) { fun('rain'); toast('夕立だ！', '土のにおいが、ふわっと上がってきた。\nすぐにやむよ。', 5); } }
  const idle = !mode && !player.bike && !player.car; evb = on && !mode ? events.button() : null; bug = !idle || evb || room.key ? null : nearestBug(p); door = !idle || fading() || (evb && !room.key) ? null : doorAt(p);
  cur = !idle || player.air || on || menuOn ? null : SPOTS.find(s => s.ok(p)) || null; if (on && room.key && cur === null && idle) cur = SPOTS.find(s => s.k === room.key && /れいぞう|冷蔵|ごはん/.test(typeof s.label === 'string' ? s.label : '') && s.ok(p)) || null; npc = !idle || on || bug || busy > 0 || cur?.id || cur?.hide ? null : nearestNpc(p, cur || door ? 1.05 : 1.9);
  if (door && !cur && room.key === null && !evb && p.x < 900) { const o = ROOMS[door].out, d = Math.hypot(p.x - o[0], p.z - o[1]); doorT = d < .9 && player.speed > 1 ? doorT + dt : 0; }
  const name = mode ? mode.label() : player.car && !evb ? 'クラクション' : player.bike ? (atStand() && !player.air2 ? '空気を入れる' : 'ベル') : room.key && on && door ? '戦いに もどる' : evb && !room.key ? evb.label : npc ? 'はなす' : bug ? 'つかまえる！' : door ? (room.key ? 'そとへ 出る' : ROOMS[door].enter) : cur ? (typeof cur.label === 'function' ? cur.label() : cur.label) : 'あみをふる';
  if (room.key && evb) evb = null; const A = $('act'); button(A, name || '…'); A.classList.toggle('hot', !!(cur || bug || mode || npc || evb || door)); A.classList.toggle('wait', !!evb?.wait); A.hidden = !!mode && !name;
  const s = events.canRush() ? 'とばす' : g ? (g.free && !player.car && !player.bike ? 'ジャンプ' : '') : mode ? 'やめる' : player.car || player.bike ? 'おりる' : 'ジャンプ'; $('sub').hidden = !s; if (s) button($('sub'), s);
  const F = player.fight && !mode; $('b3').hidden = $('b4').hidden = !F; if (F) { button($('b3'), 'よける'); button($('b4'), '必殺'); const k = events.power?.() ?? 0; $('b4').style.setProperty('--k', k); $('b4').classList.toggle('full', k >= 1); }
}
export { SPOTS, goHome, room, goIn, goOut }; void rr; void spark; void puff; void model; void heightAt; void BA; void CO; void TW; void ICON; void KIND;
