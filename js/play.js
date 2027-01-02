// できること ぜんぶ：ミニゲームの場所、買いもの、家での くらし、ボタンの はたらき
import * as THREE from './three.js';
import { model } from './assets.js';
import { sky } from './ground.js';
import { player, cam, jump, dodge as roll, warpTo, goHome, DRIVE } from './player.js';
import { time, weather } from './daynight.js';
import { props } from './world.js';
import { PLACE, heightAt, tabi } from './terrain.js';
import { surfaceAt, addCircle } from './physics.js';
import { BUGS, initBugs, updateBugs, netHit, nearestBug, drawMarks, bugsLive, RARE } from './bugs.js';
import { initFx, updateFx, spark, splash, puff } from './fx.js';
import { sfx, jingle, setCarSource } from './audio.js';
import { toast } from './memories.js';
import { initLook, newGoods } from './osyare.js';
import { hear, initVillagers, updateVillagers, nearestNpc, npcs, who, say, tractorNear } from './villagers.js';
import {
  initTraffic,
  updateTraffic,
  nearestCar,
  nearMine,
  ride,
  getOff,
  mine,
  putCar,
  canBoard,
  train,
  cars
} from './traffic.js';
import { ROOMS, room, inRoom, buildRooms, doorAt, goIn, goOut, fade, fading, setRoom } from './rooms.js';
import { Game, rr, pick } from './game.js';
import { GAMES, AKIYA } from './games.js';
import { initAsobi, shore, hook, CRAY, FISH } from './asobi.js';
import { life, heal, eat, earn, saveLife, MAXHP, LS, pace, dayOf, DAYS, nikki } from './store.js';
import * as events from './events.js';
import { buzz } from './options.js';
import * as diary from './diary.js';
import { ITEMS, bag, give, take, have, keep, consume, quick, openBag, initBag, saveBag, IMG, MAX } from './bag.js';
import { caught, register, migrate, isReg, regN, size, rare, openZukan, of, tall } from './zukan.js';
import { every, later, stop } from './timer.js';
import { initHints, updateHints, tip, setGoal } from './hints.js';
import { winOpen } from './win.js';
import { initCrowd, updateCrowd, nearestFolk } from './crowd.js';
import { initKurashi, updateKurashi, askList as asksNow, closed, openAt, wants } from './kurashi.js';
import { initHanasu, talkMode, tanomiNow } from './hanasu.js';
import { initItazura, updateItazura, pokeWho, poke, carNear, steal, netWho, swat } from './itazura.js';
import { ASK } from './talk.js';
import { initMap, updateMap } from './mapui.js';
import { initLookout, scope, gaze, arrive, arriveFall, onDeck, deckAt, fallSeat } from './lookout.js';
import { button, ICON } from './ui.js';
import { wheel, resetInput } from './input.js';
import { ORDER, KIND } from './kinds.js';
import { initChaos, updateChaos, resetChaos, bowSpots, weatherShow, wake as awake, onNiji, niji } from './chaos.js';
import { initSumu, updateSumu, nearestSumu } from './sumu.js';
import { paper } from './shinbun.js';
import { initIke, updateIke, ikeSpots, IKE_AT } from './ike.js';
import { initBasho, updateBasho, gateSpots, gateOf, gateAt, goTo } from './basho.js';
import { FAR_FUN } from './tabi.js';
import { initKumi, updateKumi, kumiSpots, KUMI_AT } from './kumi.js';
import { updateBuki } from './buki.js';
import { updateHito } from './hito.js';
import { initCircle, updateCircle, hasCircle, CIRCLE } from './circle.js';
import { initMokei, updateMokei, mokeiSpots, MOKEI_AT } from './mokei.js';
import { initGhost, updateGhost, redSpot, night as ghostNight } from './ghost.js';
import { initKimo, updateKimo, kimoSpots, kimo } from './kimo.js';
import { voteAt } from './vote.js';
import { digSpots, treasures } from './mind.js';
import {
  initCity,
  updateCity,
  citySpots,
  smash,
  gossip,
  boost,
  marks as cityMarks,
  boxes as cityBoxes,
  boardAt,
  wheelAt
} from './city.js';
import { initParty, party } from './party.js';
import { initStory, updateStory } from './story.js';
import { initEnding, isLast, endSummer, isMetro, metropolis } from './ending.js';
import { initStart, updateStart, sawTown } from './start.js';
import { heistSpots, initHeist, updateHeist } from './heist.js';
export { FISH, GAMES };

const $ = id => document.getElementById(id),
  {
    home: HO,
    baa: BB,
    gas: GS,
    super: SU,
    conbini: CO,
    ball: BA,
    cars: CA,
    plaza: PZ,
    shrine: SH,
    tower: TW,
    station: ST
  } = PLACE;
export const FUN = {
  bike: '自転車に乗った',
  ramune: '自販機で飲み物を買った',
  kuji: '駄菓子屋でくじを引いた',
  shrine: '神社でおまいりした',
  hanabi: '花火大会を見た',
  rain: '夕立にふられた',
  jizo: 'お地蔵さんに手を合わせた',
  rest: 'バス停でひと休みした',
  talk: '村の人と話した',
  air: '自転車に空気を入れてもらった',
  phone: '公衆電話で電話した',
  post: '手紙を出した',
  bell: '火の見やぐらの半鐘を鳴らした',
  view: '学校の屋上に立った',
  deck: '展望台に のぼった',
  sunset: '展望台で 夕日を 見た',
  stars: '展望台で 星を 見た',
  horror: '赤い ホタルに ついて いった',
  furi: '夜道で ふりかえった',
  kimodame: '川ぞいの 林で 肝だめしを した',
  hosi: '村の人が 星に なった',
  pin: '車で ストライクを 出した',
  hokaku: '村の人を 虫あみで つかまえた',
  chikyu: '宇宙人が 地球を 買おうと した',
  sumu: '住みついた 相手と 話した',
  ike: 'ため池の 栓を ぬいた',
  sento: '池の 底の 銭湯へ 行った',
  ashiyu: 'かっぱの湯に 足を つけた',
  kumi: '町はずれの 事務所に 入った',
  buki: '組長から 武器を 買った',
  ikatsui: 'いちばん いかつい 武器を 手に 入れた',
  ufo: '田んぼから 吸い上げられた',
  mokei: '町の 模型を つついた',
  niji: '虹の 上を 歩いた',
  chest: '虹の ふもとの 宝箱を あけた',
  exp: 'かき氷で 能力が 開花した',
  otakara: 'うまった お宝を ほりあてた',
  town: '町づくりに お金を 出した',
  fix: 'こわれた 家を なおした',
  spaty: '村じゅうで スイカパーティー',
  kanran: '大観覧車に のった',
  goto: '大きな 声では 言えない しごとを した',
  scope: '望遠鏡を のぞいた',
  wish: '願いの鐘を 鳴らした',
  fall: '滝を ながめた',
  reg: '図鑑に 登録した',
  grill: 'つった魚を 焼いて 食べた',
  meal: 'うちで ごはんを食べた',
  sleep: 'ふとんで ねた',
  tv: 'テレビの 襲来予報を見た',
  shop: 'コンビニで 買いものをした',
  car: '自分の車を買った',
  train: '電車で となり町へ行った',
  grave: 'お墓まいりをした',
  hama: '日向浜へ 行った',
  kyojin: '巨人の村へ 行った',
  tenohira: '巨人の てのひらに のった',
  kyokan: '巨人の サイダーを 飲んだ',
  kabutobi: 'カブトムシで とんだ',
  yuen: 'ひなたランドへ 行った',
  taisyoku: 'ひなたんの 退職',
  mokuba: 'とまらない 回転木馬',
  kanran: '観覧車の せんきゃく',
  panda: '100円ぶんの パンダ',
  baito: 'お化け屋敷で はたらいた',
  chitei: '地底の 商店街へ 行った',
  honecut: '骨カットに された',
  denkyu: 'ちょうちんの 電球を かえた',
  shinrei: '心霊写真に なった',
  kumo: '雲の 上の 役場へ 行った',
  tenki: '天気を かえて もらった',
  yagi: '書類を ヤギに 出した',
  rikon: '織姫と 彦星の 調停',
  tobiori: '雲から とびおりた',
  ginga: 'となりの 銀河へ 行った',
  papa: 'お父さんに 会った',
  meishi: '宇宙人と 名刺を 交換した',
  tikyu: 'お父さんと 地球を 見た',
  okan: '大ダコの お母さんに 会った',
  todai: '灯台に のぼった',
  ...Object.fromEntries(ORDER.map(k => [k, 1]))
};
export const log = { bugs: {}, fish: {}, best: {}, fun: {}, game: {} };
{
  const o = LS.get('natsu-play', {});
  for (const k of Object.keys(log)) if (o && typeof o[k] === 'object' && o[k]) Object.assign(log[k], o[k]);
  for (const k in log.game) if (!log.game[k] || !Number.isFinite(log.game[k].b)) delete log.game[k];
}
let onLog = () => {};
const save = () => {
  LS.set('natsu-play', log);
  onLog();
};
export const setOnLog = f => {
  onLog = f;
};
const fun = k => {
  if (FUN[k] && !log.fun[k]) {
    log.fun[k] = 1;
    save();
  }
};
let scene,
  eye,
  mode = null,
  busy = 0,
  busyAll = false;
const hint = t => {
    $('hint').textContent = t || '';
    $('hint').hidden = !t;
  },
  gauge = v => {
    $('gauge').hidden = v === null;
    if (v !== null) $('gaugeIn').style.width = v * 100 + '%';
  },
  mark = v => {
    $('gaugeMark').hidden = v === null;
    if (v !== null) $('gaugeMark').style.left = v * 100 + '%';
  };
const free = () => {
  player.lock = false;
  player.pose = null;
  player.hold = 'net';
  player.tilt = 0;
  player.lift = 0;
};
let pause = 0; // 会話を 連打で おえた いきおいで、目の前の 人に あみを ふらない
function setMode(m) {
  const o = mode;
  if (o?.talk && !m) pause = 0.7;
  mode = null;
  o?.exit?.();
  gauge(null);
  mark(null);
  mode = m;
  hint(m?.hint);
  if (!m) free();
  else m.enter?.();
}
export const cancelMode = () => {
    if (mode) setMode(null);
    closeMenu();
  },
  inGame = () => (mode instanceof Game ? mode : null),
  tune = () =>
    mode?.bgm ??
    (mode instanceof Game
      ? mode.st === 'card'
        ? undefined
        : (mode.def.bgm ?? (mode.def.notes ? '' : 'asobi'))
      : tabi.d?.bgm);
// おちついて 立って いる（つづきを おぼえて よい）
export const calm = () =>
  !mode &&
  !events.busy() &&
  !player.lock &&
  !player.air &&
  !player.car &&
  !player.bike &&
  faintT <= 0 &&
  busy <= 0 &&
  !fading() &&
  !['water', 'paddy'].includes(player.kind);
export const filming = () => !!mode?.film,
  modeNow = () => mode;
const env = {
  hint,
  gauge,
  mark,
  boost,
  get scene() {
    return scene;
  },
  quit: () => setMode(null),
  // あそび方が かわった ゲーム（rv）は、メダルは のこして、記録だけ とりなおす
  rec: id => {
    const o = log.game[id];
    return !o ? { b: 0, m: 0, n: 0 } : (o.v || 1) === (GAMES[id].rv || 1) ? o : { b: 0, m: o.m, n: 0 };
  },
  save: (id, v, m) => {
    const d = GAMES[id],
      o = { b: v ?? 0, ...env.rec(id), v: d.rv || 1 };
    o.n++;
    if (v !== null && (o.n === 1 || (d.low ? v < o.b || !o.ok : v > o.b))) {
      o.b = Math.round(v * 100) / 100;
    }
    if (v !== null) o.ok = 1;
    if (v === null && !o.ok) o.b = d.low ? 999 : 0;
    o.m = Math.max(o.m, m);
    log.game[id] = o;
    save();
    return newGoods();
  }
};
export const openMode = m => {
  getOffAll();
  setMode(m);
};
export const startGame = id => {
  if (events.busy() || mode || menuOn) return; // カードを 読んで いる あいだは はじめない
  getOffAll();
  setMode(new Game(GAMES[id], env));
};
const getOffAll = () => {
  if (player.car) getOff();
  if (player.bike) dismount();
};

/* ---------- けがと たおれたとき ---------- */
export function hurt(n, dx = 0, dz = 0) {
  // 体力がへる。n 点、(dx,dz) の向きへ とばされる
  if (player.inv > 0 || player.fly || faintT > 0 || mode) return false;
  player.inv = 1.1;
  heal(-n);
  player.stun = 0.34;
  player.kb = [dx, dz];
  if (player.car) {
    player.kb = null;
    player.stun = 0;
  }
  player.shake = Math.max(player.shake, 0.22 + n * 0.006);
  sfx('hurt');
  buzz(70);
  const f = $('hurt');
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  if (life.hp <= 0) faint();
  return true;
}
let faintT = 0;
export const fainted = () => faintT > 0;
function faint() {
  // 体力0：うちの ふとんで 目がさめる
  faintT = 3.2;
  if (player.car) getOff();
  if (player.bike) dismount();
  player.lock = true;
  player.pose = 'lie';
  player.fight = false;
  sfx('down');
  pace.slow(0.3, 1.1);
  $('down').hidden = false;
  const fight = events.busy();
  later(2, () =>
    fade(() => {
      $('down').hidden = true;
      wake(fight);
    })
  );
}
function wake(fight) {
  setRoom('home');
  const b = inRoom('home', 'bed');
  warpTo(b.x + 0.1, b.z + 1.3, Math.PI * 0.5, 0);
  cam.yaw = 0.7;
  cam.pitch = 0.5;
  free();
  life.hp = fight ? 60 : 70;
  saveLife();
  faintT = 0;
  player.inv = 2;
  events.onFaint?.();
  if (who.mom)
    say(who.mom, fight ? 'むちゃするから！　……おにぎり、もっていきな。' : 'だいじょうぶ？　すこし ねていなさい。', 5);
  toast('うちに はこばれた', fight ? 'げんかんから、戦いに もどれる。' : '', 4.5);
}

/* ---------- えらぶ画面（店・ねる など） ---------- */
function menu(title, text, items) {
  // items: [[ことば, 右の字, できるか, すること]…]
  const c = $('cardIn');
  c.innerHTML = '<small></small><h3></h3><p></p><div class="list"></div><div class="cbtn"></div>';
  c.querySelector('small').textContent = `さいふ ${life.yen.toLocaleString()}円`;
  c.querySelector('h3').textContent = title;
  if (text[0] === '<') {
    c.querySelector('p').outerHTML = text;
    c.classList.add('wide');
  } else c.querySelector('p').textContent = text;
  for (const [t, r, ok, f, note] of items) {
    const b = document.createElement('button');
    b.innerHTML = '<span></span><i></i>';
    b.firstChild.textContent = t;
    if (note) {
      const s = document.createElement('small');
      s.textContent = note;
      b.firstChild.append(s);
      b.className = 'nt';
    }
    b.lastChild.textContent = r;
    b.disabled = !ok;
    b.addEventListener('click', () => {
      closeMenu();
      f();
    });
    c.querySelector('.list').append(b);
  }
  const q = document.createElement('button');
  q.textContent = 'とじる';
  q.addEventListener('click', closeMenu);
  c.querySelector('.cbtn').append(q);
  $('card').hidden = false;
  menuOn = true;
  player.lock = true;
  sfx('page');
}
let markL = null,
  menuOn = false;
function closeMenu() {
  if (!menuOn) return;
  menuOn = false;
  $('card').hidden = true;
  if (!mode) free();
}
const buy = (t, yen, f) => [
  t,
  yen ? yen + '円' : 'ただ',
  life.yen >= yen,
  () => {
    earn(-yen);
    sfx(yen ? 'yen' : 'ok');
    f();
  }
];
// 食べる・つかう。戦いの さいちゅうは、その場で ぱくっと
export function use(k) {
  const d = ITEMS[k];
  if (!d?.hp || !have(k) || faintT > 0) return;
  if (player.fight) {
    if (consume(k)) {
      sfx('heal');
      events.ate?.(d);
    }
    return;
  }
  if (mode || busy > 0) return;
  player.lock = true;
  player.pose = 'eat';
  player.hold = '';
  sfx(/ramune|mugicha/.test(k) ? 'pop' : 'eat');
  busy = 1.8;
  later(1.7, () => {
    free();
    if (consume(k)) {
      if (k === 'yakizakana') fun('grill');
      sfx('heal');
      toast(d.n, d.t, 3.5);
    }
  });
}
// 買うと もちものに 入る。つづけて 買える
const stock = (k, yen) => [
  `${ITEMS[k].n}（${ITEMS[k].hp ? '体力＋' + (ITEMS[k].hp > 900 ? 'ぜんぶ' : ITEMS[k].hp) : 'お墓まいり用'}）${have(k) ? '　もっている ' + have(k) : ''}`,
  have(k) >= MAX ? 'もう もてない' : yen ? yen + '円' : 'ただ',
  life.yen >= yen && have(k) < MAX,
  () => {
    earn(-yen);
    give(k);
    sfx(yen ? 'yen' : 'ok');
    toast('＋ ' + ITEMS[k].n, '', 2);
  }
];
const shop =
  (title, text, L, extra = () => []) =>
  () => {
    const open = () =>
      menu(title, text, [
        ...L.map(([k, y]) => {
          const q = stock(k, y);
          return [
            q[0],
            q[1],
            q[2],
            () => {
              q[3]();
              if (title === 'ヒナタマート') fun('shop');
              open();
            }
          ];
        }),
        ...extra()
      ]);
    open();
  };
const SHOP = {
  conbini: shop('ヒナタマート', '「いらっしゃいませ。あたため ますか？」', [
    ['onigiri', 130],
    ['ramune', 120],
    ['bento', 480],
    ['kusuri', 700]
  ]),
  super: shop(
    'スーパーひなた',
    'つった魚も 買いとります。',
    [
      ['suika', 380],
      ['korokke', 80],
      ['mugicha', 90],
      ['hana', 200]
    ],
    () => [['魚を 買いとって もらう', `${bag.fish.length}ひき`, bag.fish.length > 0, () => openBag('fish', 'fish')]]
  ),
  vend: shop(
    '自動販売機',
    '',
    [
      ['ramune', 120],
      ['mugicha', 100]
    ],
    () => []
  )
};
function grill() {
  const L = bag.fish.filter(q => !['boot', 'zari', 'bass'].includes(q.k) && FISH[q.k].yen < 1000);
  return [
    '魚を 焼いてもらう',
    L.length ? `クーラーに ${L.length}ひき` : '魚が いない',
    L.length > 0 && have('yakizakana') < MAX,
    () => {
      const q = L.sort((a, b) => FISH[a.k].yen - FISH[b.k].yen)[0];
      bag.fish.splice(bag.fish.indexOf(q), 1);
      give('yakizakana');
      saveBag();
      sfx('eat');
      say(who.mom, `${FISH[q.k].name}ね。はい、焼けたわよ。`, 3);
      toast('焼き魚', FISH[q.k].name, 4);
    }
  ];
}
export const PRICE = {
  keitora: 28000,
  keicar: 45000,
  van: 78000,
  sedan: 120000,
  tractor: 150000,
  sports: 480000,
  bus: 780000
};
const carShop = () =>
  menu(
    'ヒナタモータース',
    '10さいから のれる（ゲームの 中だけ）',
    Object.entries(PRICE).map(([k, yen]) =>
      life.cars.includes(k)
        ? [
            DRIVE[k].name,
            life.car === k ? 'つかっている' : 'のりかえる',
            life.car !== k,
            () => {
              deliver(k);
              toast(DRIVE[k].name, '店の まえに あるよ。', 3.5);
            }
          ]
        : [
            `${DRIVE[k].name}　最高 ${Math.round(DRIVE[k].top * 3.6)}km/h`,
            yen.toLocaleString() + '円',
            life.yen >= yen,
            () => {
              earn(-yen);
              life.cars.push(k);
              deliver(k);
              fun('car');
              jingle();
              toast(`${DRIVE[k].name}を 買った！`, '店の まえに あるよ。', 5);
            }
          ]
    )
  );
const deliver = k => putCar(k, CA.x + 16, CA.z + 13.5, Math.PI / 2);

/* ---------- うちの くらし ---------- */
const MEAL = {
  asa: ['ごはんと みそしる', 'たまごやきが、あまくて おいしい。'],
  hiru: ['そうめん', 'みょうがと しょうが。つるつる いける。'],
  yoru: ['カレーライス', '夏やさいの カレー。おかわりした。']
};
function dinner() {
  if (life.food > 96 && life.hp >= MAXHP) {
    say(who.mom, 'さっき 食べたばかりでしょ。', 3);
    return;
  }
  const t = inRoom('home', 'table');
  warpTo(t.x, t.z, Math.PI, 0);
  cam.yaw = 0.6;
  cam.pitch = 0.45;
  player.lock = true;
  player.pose = 'floor';
  player.hold = '';
  const m = MEAL[time.hour < 10.5 ? 'asa' : time.hour < 16 ? 'hiru' : 'yoru'],
    p = player.pos,
    L = [];
  for (const [n, dx] of [
    [0xf8f6f0, -0.24],
    [0xb04a28, 0],
    [0xf0e0a0, 0.24]
  ]) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.06, 0.07, 12),
      new THREE.MeshLambertMaterial({ color: n })
    );
    b.position.set(p.x + dx, 0.42, p.z - 0.68);
    scene.add(b);
    L.push(b);
  }
  say(who.mom, 'はい、めしあがれ。', 3);
  let n = 0;
  const iv = every(0.9, () => {
    sfx('eat');
    if (++n > 2) stop(iv);
  });
  busy = 3.6;
  later(3.5, () => {
    L.forEach(b => scene.remove(b));
    free();
    player.pos.z += 0.9;
    eat(60);
    heal(55);
    sfx('heal');
    fun('meal');
    toast(m[0], m[1], 4);
  });
}
const BEDTIME = 18; // これより 前は 朝まで ねられない（ねるだけで 日が すすむのを ふせぐ）
function bed() {
  const night = time.hour >= BEDTIME || time.hour < 5,
    napped = life.nap === life.day;
  menu('ふとん', night ? 'おひさまの においが する。' : 'まだ 明るい。', [
    ['朝まで ぐっすり ねる', night ? '体力 ぜんかい' : '夕方 6時から', night, () => sleep()],
    [
      '1時間 ひるねする',
      napped ? 'また あした' : '体力＋30',
      time.hour < 22 && !napped,
      () => {
        life.nap = life.day;
        saveLife();
        layDown();
        later(1.5, () =>
          fade(() => {
            time.set(Math.min(28.5, time.hour + 1));
            heal(30);
            up();
          })
        );
      }
    ]
  ]);
}
const layDown = () => {
    const b = inRoom('home', 'bed');
    warpTo(b.x - 0.55, b.z + 0.85, 0, 0);
    player.lock = true;
    player.pose = 'lie';
    player.hold = '';
    player.lift = 0.22;
    cam.yaw = 1.1;
    cam.pitch = 0.6;
    busy = 4;
    sfx('snore');
  },
  up = () => {
    free();
    const b = inRoom('home', 'bed');
    player.pos.set(b.x + 1.1, 0, b.z + 0.9);
    busy = 0;
  };
function sleep() {
  if (events.busy()) {
    say(who.mom, 'いまは ねてる 場合じゃ ないわよ！', 3);
    return;
  }
  if (isLast()) {
    endSummer(morning);
    return;
  }
  layDown();
  later(1.3, () => sfx('snore'));
  later(2.3, () => fade(() => morning()));
}
export function morning(text) {
  time.set(6.5);
  life.day++;
  events.newDay();
  diary.newDay();
  life.hp = MAXHP;
  life.food = Math.max(35, life.food - 30);
  saveLife();
  setRoom('home');
  layDown();
  up();
  cam.yaw = 0.7;
  cam.pitch = 0.42;
  fun('sleep');
  const d = dayOf(life.day);
  toast(
    `8月${d}日　あさ 6時半`,
    text || (d === DAYS ? '夜は、みんなと 花火を 見よう。' : d === DAYS - 1 ? 'あと 2日。' : ''),
    4
  );
  news(2.6);
}
// 朝の 新聞。ほかの 画面が 出て いる ときは、しまうまで まつ
function news(s = 0) {
  const h = paper();
  if (!h) return false;
  const day = life.day;
  const show = () => {
    if (life.day !== day || events.busy()) return;
    if (menuOn || mode || fading()) return later(1, show);
    infoCard(h, '……なるほど');
  };
  s ? later(s, show) : show();
  return true;
}
// 開発者メニュー：きょうの 悪事（なければ 見本）で、あしたの 新聞を 先に 読む
export function oldNews() {
  const o = life.aku,
    any = o.day === life.day && Object.keys(o).length > 1;
  life.aku = { ...(any ? o : { hosi: 2, pin: 3, ike: 1, who: '田中のおっちゃん' }), day: life.day - 1 };
  news();
  life.aku = o;
}
function tv() {
  player.lock = true;
  player.pose = 'floor';
  player.hold = '';
  const t = inRoom('home', 'tv');
  warpTo(t.x + 1.15, t.z, -Math.PI / 2, 0);
  cam.yaw = 1.2;
  cam.pitch = 0.25;
  busy = 3;
  player.lock = true;
  player.pose = 'floor';
  sfx('tv');
  later(1.4, () => sfx('tv'));
  later(2, () => {
    free();
    fun('tv');
    weatherShow();
  });
}

/* ---------- 電車で となり町へ ---------- */
function trainRide() {
  const d = time.hour;
  if (life.yen < 200) {
    toast('きっぷ', '200円 たりない。', 3);
    return;
  }
  earn(-200);
  sfx('coin');
  player.lock = true;
  player.hide = true;
  busy = 9;
  train.t = Math.min(train.t, 2.2);
  fun('train');
  later(4.2, () =>
    fade(() => {
      toast(
        'となり町',
        pick([
          'えいがを 見て、クレープを 食べた。',
          '大きな 本屋で、たちよみした。',
          'デパートの 屋上で、ソフトクリーム。'
        ]),
        5
      );
    })
  );
  later(7.6, () =>
    fade(() => {
      player.hide = false;
      time.set(Math.min(28, d + 1.5));
      eat(15);
      heal(20);
      const [x, z] = props.platform.L(4, 0);
      warpTo(x, z, props.ry0 + Math.PI, props.platform.y);
      free();
      busy = 0;
    })
  );
}

/* ---------- 場所と できること ---------- */
const at =
    (x, z, r, k = null) =>
    p =>
      room.key === k && Math.hypot(p.x - x, p.z - z) < r,
  nightish = () => time.hour > 18.6 || time.hour < 5.2,
  timed = (sec, f) => {
    busy = sec;
    f();
  };
const DRINK = ['ラムネ', '麦茶', 'みかんジュース', 'サイダー', 'コーヒー牛乳', 'りんごジュース'],
  LOTS = [
    ['大吉', '待ち人、もう近くに来ている。'],
    ['中吉', '寄り道に、よいことあり。'],
    ['小吉', '夕立に注意。でも虹が出る。'],
    ['吉', '大きな虫、とれる。'],
    ['末吉', '宿題は、あしたから本気出す。']
  ];
const KUJI = [
  ['一等！', '特大の スーパーボールと 1000円！　店のおばちゃんも 大よろこび。', 1000],
  ['二等', '紙ひこうきと 200円を もらった。', 200],
  ['三等', 'きなこ棒。つまようじの先が赤い。50円 もどってきた！', 50],
  ['はずれ', 'ちいさなガムをもらった。これはこれで、うれしい。', 0],
  ['はずれ', '「またおいで」と、おばちゃんが笑った。', 0]
];
function pray(text, title, snd, f) {
  player.lock = true;
  player.pose = 'pray';
  player.hold = '';
  player.face = f;
  sfx(snd);
  later((snd === 'bell' ? 1100 : 100) / 1000, () => sfx('clap'));
  busy = 2.6;
  later(2.5, () => {
    free();
    toast(title, text, 5);
  });
}
let SPOTS = [];
const G = (id, x, z, r = 2, k = null, y) => ({
    id,
    x,
    z,
    y,
    k,
    ok: at(x, z, r, k),
    label: () => (GAMES[id].sold?.() ? 'きょうは 売り切れ' : GAMES[id].name),
    go: () => (GAMES[id].sold?.() ? GAMES[id].none() : startGame(id))
  }),
  D = (x, z, r, label, go, k = null, icon) => ({ x, z, k, icon, ok: at(x, z, r, k), label, go });
function spots() {
  const R = (room, n, id, r = 1.5) => {
      const q = inRoom(room, n);
      return G(id, q.x, q.z, r, room, 0);
    },
    Q = (rm, n, label, go, r = 1.4) => {
      const q = inRoom(rm, n);
      return D(q.x, q.z, r, label, go, rm);
    },
    S = props.swing.position,
    { school: SC, ground: GR, pool: PO } = PLACE,
    L = props.platform.L,
    [hx, hz] = L(13, -0.4),
    [tx, tz] = props.choku,
    bl = [PZ.x + 3.5, PZ.z - 3.1],
    ak = AKIYA;
  const br = GAMES.dive,
    [sk, sz] = [GAMES.soko, 0];
  void br;
  void sk;
  void sz;
  SPOTS = [
    ...gateSpots(), // 町の 外への 入り口は、ほかの ことより 先に
    redSpot,
    ...kimoSpots,
    ...ikeSpots(), // 池では、つりより 先に
    ...kumiSpots(),
    /* 学校 */ G('run50', GR.x - 27, GR.z + 8, 2.6),
    G('pk', props.goalE - 12, GR.z, 2.6),
    G('daruma', SC.x + 16, SC.z - 8.6, 2.4),
    G('paper', props.roof.x + 6, props.roof.z + 3.6, 2.2, null, props.roof.y),
    R('class', 'quiz', 'calc'),
    R('gym', 'basket', 'hoop', 2),
    R('gym', 'jump', 'tobi', 2),
    G('swim', PO.x, PO.z + 11.2, 2.4),
    Q('class', 'roof', '屋上へ のぼる', () => {
      sfx('door');
      fade(() => {
        setRoom(null);
        const r = props.roof;
        warpTo(r.x + 12, r.z + 2, 0, r.y);
        cam.pitch = 0.3;
        fun('view');
      });
    }),
    D(
      SC.x + 12,
      SC.z + 0.4,
      1.8,
      '階段を おりる',
      () => {
        sfx('door');
        goIn('class', 'roof');
      },
      null,
      'door'
    ),
    /* 店 */ G('cart', SU.x + 2, SU.z + 14.4, 2.2),
    G('load', SU.x + 20, SU.z - 15, 2.4),
    R('super', 'reg', 'regi'),
    R('super', 'sale', 'sale', 1.9),
    Q('super', 'shop', '買いものをする', SHOP.super, 1.8),
    Q('conbini', 'shop', '買いものをする', SHOP.conbini, 1.6),
    Q('conbini', 'reg', '買いものをする', SHOP.conbini, 1.3),
    R('conbini', 'work', 'order', 1.2),
    R('hall', 'stamp', 'stamp', 1.6),
    Q('hall', 'mado', '窓口で きく', () => toast('住民の窓口', `守った ${life.wins}回・負けた ${life.loses}回`, 6)),
    Q('hall', 'tel', '天気予報を 見る', () => {
      fun('tv');
      weatherShow();
    }),
    Q('cars', 'buy', '車を 買う・えらぶ', carShop, 1.9),
    ...[0, 1, 2, 3].map(i => Q('cars', 'car' + i, '車を 見る', carShop, 3)),
    /* 駅と町 */ R('station', 'gate', 'kippu', 1.3),
    Q('station', 'home', 'ホームへ 出る', () => goOut(true), 1.3),
    G('hassha', hx, hz, 1.8, null, props.platform.y),
    {
      x: L(0, 0)[0],
      z: L(0, 0)[1],
      k: null,
      hide: 1,
      ok: p => room.key === null && canBoard(p),
      label: '電車に のる（200円）',
      go: trainRide
    },
    G('race', -6, 77.6, 2.4),
    G('news', -78, 12.8, 2.2),
    G('kimo', -88, 22.6, 2.4),
    G('bell2', bl[0] - 2.2, bl[1] + 1.6, 1.5),
    G('cat', -76, 9.6, 1.5),
    G('bat', props.home.x + 1.6, props.home.z + 2.2, 2.4),
    G('drive', CA.x - 3, CA.z - 15, 2.6),
    {
      ...D(
        bl[0],
        bl[1] - 0.4,
        1.4,
        '半鐘を 鳴らす（襲来！）',
        () => {
          player.lock = true;
          player.hold = '';
          player.pose = 'cheer';
          player.face = Math.PI;
          sfx('hansho');
          busy = 2.8;
          later(2.7, () => {
            free();
            fun('bell');
            if (!events.busy()) events.start(events.next_());
          });
        },
        null,
        'bell'
      )
    },
    D(20, -18.2, 2, 'くじを引く（50円）', () => {
      if (life.yen < 50) {
        toast('くじ', 'お金が たりない。', 3);
        return;
      }
      earn(-50);
      timed(1.8, () => {
        sfx('coin');
        later(0.7, () => {
          fun('kuji');
          const k = Math.random() < 0.08 ? KUJI[0] : pick(KUJI.slice(1));
          if (k[2]) earn(k[2]);
          toast(k[0], k[1], 5);
          k === KUJI[0] ? jingle() : sfx('caught');
        });
      });
    }),
    D(28.8, -19.6, 1.6, '飲み物を買う', () => {
      fun('ramune');
      SHOP.vend();
    }),
    D(21.6, -20, 1.4, '虫を ゆずる', () =>
      bag.bugs.length ? openBag('bug', 'bug') : toast('駄菓子屋の おばちゃん', '「虫を 買いとるよ」', 4)
    ),
    G('hiya', 38.4, -18.2, 1.9),
    G('soft', GS.x + 2, GS.z - 7.6, 2.1),
    G('tomato', tx + 3.2, tz, 2),
    D(ST.x + 24, ST.z - 9.7, 1.3, '電話をかける', () => {
      player.lock = true;
      player.hold = '';
      player.pose = 'talk';
      player.face = 0;
      sfx('coin');
      later(0.7, () => sfx('bite'));
      busy = 3;
      later(2.9, () => {
        free();
        fun('phone');
        toast(
          'もしもし？',
          pick([
            '「うん、元気。きょうはカブトムシをさがすの」',
            '「え？　巨人？　うん、さっき来たよ」',
            '「おばあちゃんち？　歩いて 10分。また 行くね」'
          ]),
          5
        );
      });
    }),
    D(ST.x + 22, ST.z - 9.9, 1.2, '手紙を出す', () =>
      timed(1.2, () => {
        sfx('swish');
        later(0.35, () => sfx('can'));
        fun('post');
        toast('てがみ', '「てんこうした 友だちへ。きょうも町は平和です」', 4);
      })
    ),
    D(-11.6, 24, 1.5, 'ベンチで休む', () => setMode(rest())),
    D(SH.x, SH.z - 1.7, 2.2, '鈴を鳴らす', () => {
      fun('shrine');
      const k = pick(LOTS);
      if (k[0] === '大吉') earn(200);
      pray(k[1] + (k[0] === '大吉' ? '\n帰り道で 200円 ひろった。' : ''), 'おみくじ：' + k[0], 'bell', Math.PI);
    }),
    D(props.jizo[0] - 1.6, props.jizo[1], 1.8, '手を合わせる', () => {
      fun('jizo');
      pray('風がふいて、よだれかけが少しゆれた。', 'お地蔵さん', 'land', Math.PI / 2);
    }),
    {
      x: props.grave.x + 6,
      z: props.grave.z,
      k: null,
      ok: p => room.key === null && Math.abs(p.x - props.grave.x - 10) < 13 && Math.abs(p.z - props.grave.z - 1) < 5.5,
      label: 'お墓まいりを する',
      go: () => {
        fun('grave');
        const g = events.nearGrave(player.pos),
          fl = take('hana');
        pray(
          g
            ? `${g.t}\n${g.d}日目「${g.n}」で 村が 負けた日の お墓。\n……本人は となりで 手を ふっている。`
            : 'ご先祖さま、きょうも 村を 見ていてください。',
          fl ? 'お花を そなえた' : 'お墓まいり',
          'clap',
          Math.PI
        );
        if (fl) heal(20);
      }
    },
    /* 川と田んぼ */ G('dive', ...divePt(), 2.2),
    G('tractor', -56, 136, 2.6),
    G('soko', ...sokoPt(), 2.6),
    G('mushi', -141, -196, 3),
    G('pump', BB.x - 10, BB.z + 1.4, 1.5),
    G('swing', S.x, S.z + 1.4, 2),
    G('seed', BB.x - 1.9, BB.z + 2.2, 2),
    G('senko', BB.x + 3.4, BB.z + 7.6, 1.6),
    G('cray', CRAY.x, CRAY.z, 2.2),
    { ...G('stone', -41.9, 77.3), ok: p => stonePt(p) },
    { ...G('fish', 0, 0), hide: 1, ok: p => room.key === null && shore(p, performance.now() / 1000) !== null },
    /* へんな できごと */ G('kaki', 23, -17, 1.35),
    G('suikawari', -118, -88, 2.6),
    G('senkyo', ...voteAt, 2.6),
    ...citySpots((x, z, r) => at(x, z, r)),
    ...heistSpots((x, z, r) => at(x, z, r)),
    ...digSpots,
    ...bowSpots((x, z, r) => at(x, z, r)),
    /* うち */ Q('home', 'table', 'ごはんを 食べる', dinner, 1.5),
    Q('home', 'bed', 'ふとん', bed, 1.5),
    Q('home', 'tv', 'テレビを 見る', tv, 1.3),
    R('home', 'desk', 'kanji', 1.2),
    R('home', 'kitchen', 'egg', 1.1),
    R('home', 'bath', 'bath', 1.4),
    Q(
      'home',
      'fridge',
      '冷蔵庫を あける',
      () =>
        menu('れいぞうこ', '', [
          stock('mugicha', 0),
          [
            'おにぎりを にぎってもらう',
            life.nigiri === life.day ? 'また あした' : 'ただ',
            life.nigiri !== life.day && have('onigiri') < MAX,
            () => {
              life.nigiri = life.day;
              saveLife();
              give('onigiri', 2);
              sfx('ok');
              toast('おにぎり', '×2', 3);
            }
          ],
          grill()
        ]),
      1.1
    ),
    G('water', HO.x - 3, HO.z + 9, 1.7),
    G('wash', props.garage.x + 3.4, props.garage.z + 2.4, 1.8),
    /* 展望台と滝 */ high(G('scope', ...deckAt(-2.9, 0.4).slice(0, 2), 1.1)),
    high(D(...deckAt(-2.9, 1.7).slice(0, 2), 0.95, '望遠鏡を のぞく', () => setMode(scope()))),
    high(D(...deckAt(-2.9, -1.3).slice(0, 2), 1.1, 'けしきを ながめる', () => setMode(gaze('deck')))),
    D(...props.wish, 1.9, '願いの鐘を 鳴らす', wish),
    D(...fallSeat().slice(0, 2), 1.7, '滝を ながめる', () => setMode(gaze('fall'))),
    {
      x: props.deck.L(7, 3.4)[0],
      z: props.deck.L(7, 3.4)[1],
      k: null,
      ok: p => room.key === null && Math.hypot(p.x - props.deck.L(7, 4.5)[0], p.z - props.deck.L(7, 4.5)[1]) < 1.6,
      label: '飲み物を買う',
      go: () => {
        fun('ramune');
        SHOP.vend();
      }
    },
    {
      x: 0,
      z: 0,
      k: null,
      hide: 1,
      ok: p =>
        room.key === null && !player.bike && Math.hypot(p.x - props.bike.position.x, p.z - props.bike.position.z) < 1.7,
      label: '自転車にのる',
      go: () => {
        player.bike = true;
        fun('bike');
        sfx('bikebell');
      }
    },
    {
      x: 0,
      z: 0,
      k: null,
      hide: 1,
      ok: p => room.key === null && nearMine(p),
      label: () => `${DRIVE[mine.c.kind].name}に のる`,
      go: () => {
        ride();
        hint('');
      }
    },
    ...mokeiSpots()
  ];
}
const high = s => {
  const f = s.ok;
  s.y = props.deck.up;
  s.ok = p => Math.abs(p.y - props.deck.up) < 0.9 && f(p);
  return s;
};
const WISH = [
  ['夏休みが、ずっと つづきますように', '風が ふいて、鐘が もう一度 小さく 鳴った。'],
  ['でっかい カブトムシに 会えますように', '夜の 木を 見に いこう。なんだか 会える気がする。'],
  ['つぎの 襲来も、勝てますように', '「まかせとけ」と、ふもとから 声が した 気がした。'],
  ['みんなが、元気で いますように', '夕飯の においが、ここまで 上がってきた。']
];
function wish() {
  menu(
    '願いの鐘',
    'なにを 願う？',
    WISH.map(([t, r]) => [
      t,
      '',
      true,
      () => {
        fun('wish');
        pray(r, '「' + t + '」', 'bell', Math.atan2(props.wish[0] - player.pos.x, props.wish[1] - player.pos.z));
      }
    ])
  );
}
import { BRIDGE, W, KIMO } from './map.js';
const divePt = () => {
    const c = Math.cos(BRIDGE.ry),
      s = Math.sin(BRIDGE.ry);
    return [BRIDGE.x - c + s * 1.3, BRIDGE.z + s + c * 1.3];
  },
  sokoPt = () => {
    const [x, z] = W(1540, 888);
    return [x - 12, z + 6.5];
  },
  stonePt = p =>
    room.key === null && Math.hypot(p.x + 41.9, p.z - 75) < 7 && shore(p, performance.now() / 1000) !== null;
function rest() {
  return {
    label: () => '立つ',
    hint: 'ひと休み…（時間が早く進む）',
    enter() {
      player.lock = true;
      player.pose = 'sit';
      player.hold = '';
      player.pos.set(-13, surfaceAt(-11.5, 24, 90).y - 0.02, 24);
      player.face = Math.PI / 2;
      cam.yaw = 2.2;
      cam.pitch = 0.06;
      fun('rest');
    },
    exit() {
      player.pos.x = -11.4;
    },
    act() {
      setMode(null);
    },
    update(dt) {
      time.sec += dt * 11;
      heal(dt * 2);
    }
  };
}
/* いまの ヒントの 場所だけ、近くで 地面が うっすら 光る。ほかの 遊び場は、ごく近くで 名前が 出る */
let glow = null;
function guide(now, on) {
  const p = player.pos,
    q = on && p.x < 900 ? tip.at : null,
    d = q ? Math.hypot(q[0] - p.x, q[1] - p.z) : 99;
  if (!glow) {
    glow = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 0.95, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, depthWrite: false, fog: false })
    );
    scene.add(glow);
  }
  glow.visible = d < 26;
  if (glow.visible) {
    glow.position.set(q[0], (q[2] ?? surfaceAt(q[0], q[1], 90).y) + 0.07, q[1]);
    glow.material.opacity = 0.28 + 0.14 * Math.sin(now * 2.6);
  }
  const L = $('near'),
    s =
      on && !cur && !busy && !player.car && !winOpen()
        ? SPOTS.reduce((b, s) => {
            if (!s.id || s.hide || s.k !== room.key || (s.y !== undefined && Math.abs(s.y - p.y) > 2)) return b;
            const e = Math.hypot(s.x - p.x, s.z - p.z);
            return e < (b ? b[0] : 6.5) ? [e, s] : b;
          }, null)
        : null;
  if (!s) {
    L.hidden = true;
    return;
  }
  const v = nv.set(s[1].x, (s[1].y ?? (s[1].k ? 0 : surfaceAt(s[1].x, s[1].z, 90).y)) + 1.5, s[1].z).project(eye);
  L.hidden = v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9;
  if (!L.hidden) {
    if (L.textContent !== GAMES[s[1].id].name) L.textContent = GAMES[s[1].id].name;
    L.style.transform = `translate(${((v.x * 0.5 + 0.5) * view.w).toFixed(1)}px,${((0.5 - v.y * 0.5) * view.h).toFixed(1)}px) translate(-50%,-100%)`;
  }
}
const nv = new THREE.Vector3();
import { view } from './view.js';
// 絵日記の ヒントの 行き先 [x, z]
const DOOR = {
    meal: 'home',
    sleep: 'home',
    tv: 'home',
    grill: 'home',
    shop: 'conbini',
    car: 'cars',
    view: 'class',
    train: 'station'
  },
  SPOT_AT = {
    town: () => boardAt,
    fix: () => cityMarks()[0] || boardAt,
    kanran: () => wheelAt() || boardAt,
    goto: () => [CO.x + 7.2, CO.z + 7],
    otakara: () => [23, -17],
    bike: () => [props.bike.position.x, props.bike.position.z],
    air: () => [GS.x, GS.z - 6],
    ramune: () => [28.8, -18.6],
    kuji: () => [20, -17.4],
    rest: () => [-11.6, 24],
    phone: () => [ST.x + 24, ST.z - 10.5],
    post: () => [ST.x + 22, ST.z - 10.7],
    shrine: () => [SH.x, SH.z - 1.7],
    jizo: () => [props.jizo[0] - 1.6, props.jizo[1]],
    grave: () => [props.grave.x + 6, props.grave.z],
    bell: () => [PZ.x + 3.5, PZ.z - 3.5],
    deck: () => [props.deck.X, props.deck.Z, props.deck.up],
    sunset: () => [props.deck.X, props.deck.Z, props.deck.up],
    stars: () => [props.deck.X, props.deck.Z, props.deck.up],
    scope: () => deckAt(-2.9, 1.7),
    exp: () => [23, -17],
    niji: () => (niji.on ? [-52, 62] : null),
    chest: () => (niji.on ? [109, 171.5] : null),
    horror: () => [-41.9, 77.3],
    furi: () => [-41.9, 77.3],
    kimodame: () => KIMO.gate,
    chikyu: () => ROOMS.super.out.slice(0, 2),
    ike: () => IKE_AT,
    sento: () => IKE_AT,
    ashiyu: () => IKE_AT,
    kumi: () => KUMI_AT,
    buki: () => KUMI_AT,
    ikatsui: () => KUMI_AT,
    ufo: () => (hasCircle() ? [CIRCLE.x, CIRCLE.z] : null),
    mokei: () => MOKEI_AT,
    wish: () => props.wish,
    fall: () => fallSeat().slice(0, 2)
  };
export function where(id) {
  const k = id.slice(2);
  if (id[0] === 'g') {
    if (k === 'fish') return [-51, 78.8];
    if (GAMES[k]?.far) return gateOf(GAMES[k].far)?.slice(0, 2) || null;
    const s = SPOTS.find(s => s.id === k);
    return s ? (s.k ? ROOMS[s.k].out.slice(0, 2) : s.y !== undefined ? [s.x, s.z, s.y] : [s.x, s.z]) : null;
  }
  if (DOOR[k]) return ROOMS[DOOR[k]].out.slice(0, 2);
  return SPOT_AT[k]?.() || FAR_FUN[k]?.() || null;
}
export const markGot = (kind, k) => {
    const c = size((kind === 'bug' ? BUGS : FISH)[k]);
    if (kind === 'bug') log.bugs[k] ||= 1;
    else log.fish[k] ||= [1, c];
    keep(kind, k, c);
    save();
  },
  fallPoint = () => [161.5, -228.5, 1.2];
/* はじめての 生きもの：図鑑に 登録する カード */
const fresh = [];
function gotCard() {
  const [kind, k, cm] = fresh.shift(),
    d = of(kind, k);
  if (isReg(kind, k)) return;
  const c = $('cardIn');
  c.innerHTML =
    '<div class="got"><i></i><div><small></small><h3></h3><p class="rr"></p></div></div><div class="cbtn"></div>';
  c.querySelector('i').style.backgroundImage = `url(${IMG(d.man ? 'p_' + k : k)})`;
  c.querySelector('small').textContent = d.man ? '村人を つかまえた！' : 'はじめて！';
  c.querySelector('h3').textContent = d.name;
  c.querySelector('.rr').textContent =
    `${d.man ? tall(d) : cm > 999 ? (cm / 100).toFixed(1) + 'メートル' : cm + 'cm'}　${rare(d.r)}`;
  const b = document.createElement('button');
  b.className = 'go';
  b.textContent = '図鑑に のせる';
  b.addEventListener('click', () => {
    const t = register(kind, k);
    closeMenu();
    sfx('stamp');
    fun('reg');
    if (t) toast('図鑑', t, 4);
  });
  c.querySelector('.cbtn').append(b);
  $('card').hidden = false;
  menuOn = true;
  player.lock = true;
  jingle();
}
// 読むだけの カード（天気予報など）
// f = ボタンを 押した あと　alt = [もう1つの ボタンの 文字, 押した あと]
function infoCard(html, t = 'とじる', f = null, alt = null) {
  const c = $('cardIn');
  c.innerHTML = html + '<div class="cbtn"></div>';
  const add = (text, cls, g) => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = text;
    b.addEventListener('click', () => {
      closeMenu();
      sfx('ok');
      g?.();
    });
    c.querySelector('.cbtn').append(b);
  };
  if (alt) add(alt[0], '', alt[1]);
  add(t, 'go', f);
  $('card').hidden = false;
  menuOn = true;
  player.lock = true;
  sfx('page');
}
// 戦いの 成績
function result(R) {
  if (menuOn || fading()) {
    later(0.8, () => result(R));
    return;
  }
  if (mode) cancelMode();
  const c = $('cardIn');
  c.innerHTML =
    '<div class="fin"><div class="rk"><b></b></div><div><h3></h3><p></p><dl></dl></div></div><em></em><div class="cbtn"></div>';
  c.querySelector('.rk b').textContent = R.r;
  c.querySelector('.rk').dataset.r = R.r;
  c.querySelector('h3').textContent = R.t;
  c.querySelector('p').textContent = R.x;
  const d = c.querySelector('dl');
  for (const [a, b] of R.L) {
    const x = document.createElement('dt'),
      y = document.createElement('dd');
    x.textContent = a;
    y.textContent = b;
    d.append(x, y);
  }
  c.querySelector('em').textContent = `＋${R.yen}円`;
  const b = document.createElement('button');
  b.className = 'go';
  b.textContent = 'とじる';
  b.addEventListener('click', () => {
    closeMenu();
    sfx('ok');
  });
  c.querySelector('.cbtn').append(b);
  $('card').hidden = false;
  menuOn = true;
  player.lock = true;
}
// つかまえた：かず・記録・かごへ
function gotOne(kind, k, cm) {
  const d = (kind === 'bug' ? BUGS : FISH)[k],
    r = caught(kind, k, cm, life.day),
    ok = keep(kind, k, cm);
  if (r.first) {
    if (!fresh.some(f => f[1] === k)) fresh.push([kind, k, cm]);
  }
  return { ...r, d, ok };
}
export function initPlay(s, camera) {
  scene = s;
  eye = camera;
  buildRooms(s);
  initTraffic(s, camera);
  initVillagers(s, camera);
  setCarSource(() => {
    const a = nearestCar(),
      b = tractorNear();
    return b[0] < a[0] ? b : a;
  });
  initFx(s);
  initBugs(s, k => !log.bugs[k]);
  initAsobi(s);
  spots();
  events.initEvents(s, {
    hint,
    gauge,
    mark,
    fun,
    fade,
    hurt,
    morning,
    cancel: () => {
      cancelMode();
      busy = 0;
    },
    done: k => log.fun[k],
    unbike: () => {
      if (player.bike) dismount();
    },
    photo: diary.photo,
    free,
    result,
    smash,
    boost,
    party: f => {
      getOffAll();
      setMode(party(f));
    }
  });
  hook.caught = (k, cm) => {
    const o = log.fish[k] || [0, 0];
    log.fish[k] = [o[0] + 1, Math.max(o[1], cm)];
    save();
    gotOne('fish', k, cm);
  };
  migrate(log, life.day);
  if (life.flower) {
    give('hana', life.flower);
    delete life.flower;
  }
  initLook(() => log.game);
  initBag({ use, power: k => events.charge(k), zukan: openZukan });
  initLookout(camera, { fun, end: () => setMode(null) });
  const X = {
    fun,
    free,
    setMode,
    mode: () => mode,
    done: k => log.fun[k],
    busy: () => !!mode || menuOn,
    card: infoCard,
    fade,
    log: () => log,
    sawTown,
    games: () => SPOTS.filter(s => s.id && s.k === null && !s.hide),
    ids: () => ghostNight,
    h: () => viewH
  };
  Object.assign(X, { menu, end: () => setMode(null), filming: () => !!mode?.film });
  hear.f = gossip;
  initCity(s, camera, X);
  initHeist(s, camera, X);
  initCrowd(s);
  initKurashi(s, {
    bag,
    have,
    take,
    saveBag,
    log,
    where,
    toast,
    fun,
    later,
    goal: setGoal,
    free: () => !mode && !menuOn && !player.lock
  });
  initSumu(s, log.fun);
  nikki.fun = fun;
  const odd = {
    mode: openMode,
    end: () => setMode(null),
    fade,
    fun,
    toast,
    menu,
    stat: () => ({ bug: regN('bug') + regN('fish'), page: diary.count()[0] })
  };
  initIke(s, eye, odd);
  initKumi(s, odd);
  initBasho(s, {
    ...odd,
    sky,
    eye,
    off: getOffAll,
    last: isLast,
    busy: () => !!mode || menuOn || player.lock,
    free,
    done: k => log.fun[k],
    spot: q => SPOTS.push(q),
    game: startGame,
    gameSpot: (id, x, z, r, k) => G(id, x, z, r, k),
    log: () => log,
    h: () => viewH
  });
  initCircle(s, eye, odd);
  initMokei(s, eye, odd);
  initItazura(s, { toast, fun, later, hurt, buzz, got: gotHito, end: () => mode?.talk && setMode(null) });
  initHanasu({
    mode: () => mode,
    // bye＝わかれの ことば
    end: bye => {
      const n = mode?.talk && mode.n;
      if (!n) return;
      setMode(null);
      if (bye) say(n, bye, 1.4);
    },
    ask: n => ASK[n.id],
    best,
    hint,
    gauge,
    toast,
    fun,
    later,
    goal: setGoal
  });
  initParty(s, camera, X);
  initEnding(camera, X);
  initStory(X);
  initStart(X);
  initChaos(s, camera, X);
  initGhost(s, camera, X);
  initKimo(s, camera, { ...X, circle: addCircle });
  hook.mega = () =>
    log.fish.mega ? 0.03 : Math.min(0.5, 0.03 + 0.035 * Object.values(log.fish).reduce((a, q) => a + q[0], 0));
  initMap(s, {
    can: () => !mode && !menuOn && !fading() && faintT <= 0 && !winOpen() && !events.canRush(),
    bugs: () => (events.busy() || room.key ? [] : [...bugsLive.map(b => [b.x, b.z, RARE[b.d.r]]), ...treasures()]),
    foes: () => events.horde?.() || [],
    town: cityBoxes,
    hurt: cityMarks,
    marks: () =>
      tabi.d
        ? SPOTS.filter(q => q.id && q.k === tabi.d.k).map(q => [q.x, q.z, GAMES[q.id].name])
        : (markL ||= SPOTS.filter(q => q.id && !gateOf(q.k)).map(q => {
            const o = q.k ? ROOMS[q.k].out : [q.x, q.z];
            return [o[0], o[1], GAMES[q.id].name];
          }))
  });
  train.onHit = (side, v) => {
    if (hurt(20, 0, side * Math.min(13, v))) {
      player.pos.z += side * 1.1;
      toast('あぶない！', '線路に 入っちゃ だめ！', 3);
    }
  };
  cars.onHit = (c, side) => {
    if (c.v > 6) hurt(8, Math.cos(c.a) * side * 5, -Math.sin(c.a) * side * 5);
    sfx('horn');
  };
  player.onLand = (kind, h) => {
    const p = player.pos;
    if (kind === 'dive' || kind === 'water') {
      if (kind === 'water' && h < 0.6) {
        sfx('splash');
        return;
      }
      if (kind === 'water') return;
      splash(p.x, p.z, h > 1.6 ? 3 : 1.4);
      sfx(h > 1.6 ? 'bigsplash' : 'splash');
    } else {
      sfx('land');
      if (h > 0.5) dust(Math.min(9, 4 + h * 2), 0.5);
      if (h > 7 && !player.fight && player.spring <= 1) hurt(Math.min(40, (h - 5) * 4));
    }
  };
  player.onSkid = () => {
    sfx('skid');
    dust(6, 0.45);
  };
}
// 足もとの 砂ぼこり（ぬれた ところと 部屋の 中では 出さない）
function dust(n, size) {
  const p = player.pos;
  if (p.x > 900 || player.kind === 'water' || player.kind === 'paddy') return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + Math.random();
    puff(
      p.x + Math.cos(a) * 0.28,
      p.y + 0.06,
      p.z + Math.sin(a) * 0.28,
      size,
      0.5,
      player.kind === 'grass' ? 0xb9b58c : 0xd2c6ac
    );
  }
}

let cur = null,
  bug = null,
  npc = null,
  evb = null,
  door = null;
// 虫あみで 村人を つかまえた（すぐ はなして あげる）
function gotHito(k) {
  const d = of('hito', k),
    r = caught('hito', k, d.cm[0], life.day);
  if (r.first) {
    if (!fresh.some(f => f[1] === k)) fresh.push(['hito', k, d.cm[0]]);
  } else toast(`${d.name}　${tall(d)}`, k === 'mom' ? '' : `${r.n}回目　はなして あげた`, 3);
}
function swingNet() {
  if (player.swing > 0) return;
  player.swing = 1;
  sfx('swish');
  const q = room.key ? null : nearestBug(player.pos),
    man = q || mode ? null : netWho(player.pos);
  if (man) {
    const p = player.pos,
      t = man.n.pos,
      a = Math.atan2(t.x - p.x, t.z - p.z),
      v = Math.max(0, Math.hypot(t.x - p.x, t.z - p.z) - 1.3) * 7;
    player.face = a;
    if (v > 0) player.kb = [Math.sin(a) * v, Math.cos(a) * v];
    later(0.17, () => !mode && !events.busy() && swat(man));
    return;
  }
  if (q) {
    const p = player.pos,
      a = Math.atan2(q.x - p.x, q.z - p.z),
      d = Math.hypot(q.x - p.x, q.z - p.z),
      v = Math.max(0, d - 1.5) * 7;
    player.face = a;
    if (v > 0) player.kb = [Math.sin(a) * v, Math.cos(a) * v];
  } // 虫の ほうを むいて ふみこむ
  later(0.17, () => {
    const k = netHit(player.pos, player.face);
    if (!k) return;
    const d = BUGS[k],
      cm = size(d);
    log.bugs[k] = (log.bugs[k] || 0) + 1;
    save();
    const r = gotOne('bug', k, cm);
    sfx('caught');
    buzz(50);
    const g = inGame();
    if (g?.on && g.def.net) {
      g.add(d.r > 3 ? 3 : d.r > 2 ? 2 : 1, `${d.name}　＋${d.r > 3 ? 3 : d.r > 2 ? 2 : 1}`, 'ok');
      return;
    }
    if (!r.first)
      toast(
        `${d.name}　${cm}cm`,
        (r.best ? '記録こうしん！　' : '') +
          `${r.n}ひき目${d.no ? '　はなして あげた' : r.ok ? '' : '\n虫かごが いっぱい'}`,
        3
      );
  });
}
const stuck = () => fading() || faintT > 0 || menuOn || winOpen();
// 右下の 大きな ボタン：いつも 虫あみ（戦いでは 攻撃、ミニゲームでは その ゲームの 動き、乗り物では ベル・クラクション）
export function hit() {
  if (stuck()) return;
  if (mode) {
    const g = inGame();
    if (g?.on && g.def.net) swingNet();
    else mode.act?.();
    return;
  }
  if (evb) {
    if (!evb.wait) evb.go();
    return;
  }
  if (busy > 0 || pause > 0) return;
  if (player.car) {
    sfx('horn');
    return;
  }
  if (player.bike) {
    sfx('bikebell');
    return;
  }
  if (!room.key || netOn) swingNet();
}
// 黄色い ボタン：話す・入る・乗る・あそぶ など、いま ここで できる ことが ある ときだけ 出る
let pokeOn = null,
  netOn = null, // あみの とどく 村人
  thief = null;
let can = null,
  ring = { l: '', t: 0 };
export function go() {
  if (stuck() || mode || !can || (busy > 0 && !evb)) return;
  can.go();
}
// パソコンの E キー：黄色い ボタンが あれば それ、なければ 右下の ボタン
export const act = () => (can && !mode ? go() : hit());
// いままでで いちばん めずらしい えもの（じまん話に）
function best() {
  let b = null;
  for (const [L, K] of [
    [log.bugs, KIND],
    [log.fish, FISH]
  ])
    for (const k in L) if (K[k] && k !== 'boot' && (!b || K[k].r > b.r)) b = K[k];
  return b && { name: b.name, r: Math.min(3, b.r - 1) };
}
function talkTo() {
  fun('talk');
  setMode(talkMode(npc));
}
function pumpUp() {
  player.air2 = true;
  fun('air');
  sfx('pump');
  toast('空気まんたん！', '自転車が はやくなった。', 4);
}
const doorName = on =>
  room.key && door === room.key
    ? on
      ? '戦いに もどる'
      : 'そとへ 出る'
    : closed(door)
      ? 'しまっている'
      : ROOMS[door].enter;
function canDo(on) {
  if (mode || menuOn || fading()) return null;
  // 車や 自転車で 町の はしまで 来た ときは、とめて 先へ 行ける
  const q = (player.car || player.bike) && !on && !player.air2 && !player.heist && gateAt(player.pos, true);
  if (q && Math.abs(player.car?.v || 0) < 9) return { l: q.label, go: () => goTo(q.k) };
  if (player.car) return null;
  if (player.bike) return atStand() && !player.air2 ? { l: '空気を入れる', go: pumpUp } : null;
  if (evb) {
    const j = events.canLeap();
    if (j) return { l: 'とびかかる！', go: j };
    const f = events.canRide();
    return f && { l: '車に のる', go: f };
  }
  if (npc) return { l: 'はなす', go: talkTo };
  if (thief)
    return {
      l: thief.kind === 'bus' ? 'バスを かりる（むだんで）' : '車を かりる（むだんで）',
      go: () => steal(thief)
    };
  if (door && (room.key || !player.fight)) return { l: doorName(on), go: useDoor };
  return cur && { l: typeof cur.label === 'function' ? cur.label() : cur.label, go: () => cur.go() };
}
// 車の ボタン：左に ↑↓、右に ←→、まん中に 速さ
function showDrive() {
  const on = !!player.car && !menuOn && !$('app').classList.contains('film');
  if (wheel.on !== on) {
    wheel.on = on;
    resetInput();
    for (const id of ['pedal', 'steer', 'spd']) $(id).hidden = !on;
    $('app').classList.toggle('drive', on);
  }
  if (!on) return;
  const v = Math.round(Math.abs(player.car.v) * 3.6),
    b = $('spd').firstChild;
  if (b.textContent !== String(v)) b.textContent = v;
}
function showGo(dt) {
  const G = $('go');
  ring.t -= dt;
  G.hidden = !can?.l;
  if (!can?.l) return;
  if (G.dataset.l !== can.l) {
    G.classList.remove('in');
    void G.offsetWidth;
    G.classList.add('in');
  }
  button(G, can.l);
  // 新しく 出た ときは、小さな 音と ふるえで 知らせる（同じ ものは くり返さない）
  if (ring.l !== can.l || ring.t < -8) {
    if (ring.t < 0) {
      sfx('tick');
      buzz(10);
      ring.t = 1.5;
    }
  } else ring.t = Math.max(ring.t, 0);
  ring.l = can.l;
}
function useDoor() {
  if (room.key === 'home' && events.busy() && events.comeBack()) {
    sfx('door');
    return;
  }
  if (room.key && door === room.key) goOut();
  else {
    if (player.fight) return;
    if (closed(door)) {
      sfx('ng');
      toast(openAt(door), '', 2);
      return;
    }
    goIn(door);
  }
}
export const actUp = () => {
  mode?.up?.();
};
const atStand = () => Math.hypot(player.pos.x - GS.x, player.pos.z - GS.z) < 9;
export function sub() {
  if (events.canRush()) {
    events.rush();
    return;
  }
  if (fading() || menuOn) return;
  const g = inGame();
  if (g) {
    if (g.free && !player.car && !player.bike && jump()) sfx('hop');
    return;
  }
  if (mode) {
    if (mode.sub) mode.sub();
    else setMode(null);
  } else if (player.car) {
    getOff();
  } else if (player.bike) dismount();
  else if (busy <= 0 && jump()) sfx('hop');
}
export function dodge() {
  if (!player.fight && !mode && pokeOn) return poke(pokeOn);
  if (!player.fight || mode) return;
  if (roll()) {
    sfx('dash');
    events.onDodge?.();
  }
}
export const subUp = () => events.subUp?.(),
  leave = () => getOffAll();
export const snackNow = () => {
  const k = quick();
  if (k && player.fight && life.hp < MAXHP) use(k);
};
export const special = () => events.special?.();
function dismount() {
  player.bike = false;
  props.bike.rotation.x = props.bike.rotation.z = 0;
  player.pos.x += Math.cos(player.face) * 0.7;
  player.pos.z -= Math.sin(player.face) * 0.7;
}

let viewH = 800,
  seenFw = 0,
  wet = 0,
  doorT = 0,
  lt = 0;
export function updatePlay(dt, now, camera, h, active) {
  viewH = h;
  const p = player.pos,
    on = events.busy();
  if (busy > 0) busy -= dt;
  updateFx(dt, now, camera.position, h);
  updateTraffic(dt, now, npcs, on);
  updateVillagers(dt, now, camera, active);
  updateKurashi(dt, now, active);
  updateCrowd(dt, camera, !!mode?.film);
  guide(now, active && !on && !mode);
  updateHints(dt, active && !on && !tabi.d && !(mode && $('app').classList.contains('film')));
  $('tipCard').classList.toggle('dim', !!mode && !mode.calm);
  updateMap(dt, active && (!mode || mode.map) && !player.fight);
  if (!active) return;
  if (fresh.length && !menuOn && !mode && !on && busy <= 0 && !fading() && faintT <= 0 && !(player.swing > 0))
    gotCard();
  if (!mode && !on && !room.key && !player.bike && !player.car && busy <= 0 && !menuOn) {
    if (!log.fun.deck && onDeck(p)) {
      fun('deck');
      setMode(arrive());
    } else if (!log.fun.fall && Math.hypot(p.x - props.fall.x, p.z - props.fall.z) < 17) {
      fun('fall');
      setMode(arriveFall());
    }
  }
  events.updateEvents(
    dt,
    now,
    !mode && busy <= 0 && !menuOn && !fading() && faintT <= 0,
    !!tabi.d || mode?.calm || onDeck(player.pos, 5) || onNiji() || ghostNight.on
  );
  const idle0 = !mode && !menuOn && !on && busy <= 0 && !fading() && !winOpen();
  updateStart(idle0);
  if (idle0 && !fresh.length && !tabi.d) {
    if (isLast() && time.hour > 19.8) endSummer(morning);
    else if (isMetro()) metropolis();
    else updateStory();
  }
  updateCity(dt, now, camera, !mode && !menuOn && !on && busy <= 0 && !fading() && !winOpen());
  updateHeist(dt, now, !mode && !menuOn && !fading() && faintT <= 0);
  updateSumu(dt, $('app').classList.contains('film'));
  pause -= dt;
  updateIke(dt, !!mode || fading());
  updateKumi(dt);
  updateBasho(dt, now);
  updateBuki();
  updateHito(dt, scene);
  updateCircle(dt, !mode && !menuOn && busy <= 0 && !fading() && faintT <= 0);
  updateMokei(dt);
  updateItazura(dt, now, !mode && !on && !menuOn && !fading() && faintT <= 0);
  updateGhost(dt, now, !mode && !menuOn && busy <= 0 && !fading() && faintT <= 0);
  updateKimo(dt, now, !mode && !menuOn && busy <= 0 && !fading() && faintT <= 0);
  updateChaos(dt, now, !mode && !menuOn && busy <= 0 && !fading() && faintT <= 0);
  updateBugs(dt, p, player.speed, () => {});
  mode?.update?.(dt, now);
  const g = inGame();
  drawMarks(
    camera,
    p,
    !on &&
      !room.key &&
      !menuOn &&
      !player.car &&
      (!mode || (g?.on && g.def.net)) &&
      !$('app').classList.contains('film'),
    view.w,
    view.h,
    now,
    g?.on && g.def.net ? 11 : awake.t > 0 ? 3 : 5
  );
  if (g) {
    const f = g.view(camera, dt) || 56;
    if (camera.fov !== f) {
      camera.fov = f;
      camera.updateProjectionMatrix();
    }
  }
  $('stick').style.visibility = (g && !g.free) || mode?.talk ? 'hidden' : '';
  player.fixed = (g && !g.free) || events.canRush() || (mode && $('app').classList.contains('film'));
  if (faintT > 0) faintT -= dt * 0.1;
  life.food = Math.max(0, life.food - dt * 0.09);
  if (!on && !mode && life.hp < MAXHP && life.hp > 0 && life.food > 15)
    life.hp = Math.min(MAXHP, life.hp + dt * (room.key === 'home' ? 2.2 : 0.5));
  if ((lt += dt) > 2) {
    lt = 0;
    saveLife();
  }
  if (player.bike && (player.kind === 'water' || player.kind === 'paddy')) dismount();
  if (props.pumpT > 0 && !mode) props.pump.rotation.x = 0;
  if (!mode && props.pump.rotation.x) props.pump.rotation.x = 0;
  if (time.hour > 20.3 && time.hour < 22.5 && weather.rain < 0.2 && !room.key && !mode && !events.busy()) {
    seenFw += dt;
    if (seenFw > 4 && !log.fun.hanabi) {
      fun('hanabi');
      toast('花火大会', '', 5);
    }
  }
  if (weather.rain > 0.7 && !on && !room.key) {
    wet += dt;
    if (wet > 3 && !log.fun.rain) {
      fun('rain');
      toast('夕立だ！', '', 5);
    }
  }
  const idle = !mode && !player.bike && !player.car;
  evb = on && !mode ? events.button() : null;
  bug = !idle || evb || room.key ? null : nearestBug(p);
  door = !idle || fading() || (evb && !room.key) ? null : doorAt(p);
  cur = !idle || player.air || on || menuOn ? null : SPOTS.find(s => s.ok(p)) || null;
  if (on && room.key && cur === null && idle)
    cur =
      SPOTS.find(
        s => s.k === room.key && /れいぞう|冷蔵|ごはん/.test(typeof s.label === 'string' ? s.label : '') && s.ok(p)
      ) || null;
  npc = !idle || on || busy > 0 || cur?.id || cur?.hide ? null : nearestNpc(p, cur || door ? 0.7 : 1.9);
  // 頭の 上に しるしが ある 人は、ほかの ことより 先に 話せる
  if (!npc && idle && !on && !(busy > 0)) {
    const n = nearestNpc(p, 1.7);
    if (n && wants(n)) npc = n;
  }
  // 名まえの ない 人とも 話せる
  if (!npc && idle && !on && !cur && !door && !(busy > 0)) npc = nearestSumu(p) || nearestFolk(p, 1.9);
  if (door && !cur && room.key === null && !evb && p.x < 900) {
    const o = ROOMS[door].out,
      d = Math.hypot(p.x - o[0], p.z - o[1]);
    doorT = d < 0.9 && player.speed > 1 ? doorT + dt : 0;
  }
  if (room.key && evb) evb = null;
  // ポカッ：人の すぐ そばに いる ときだけ
  pokeOn = idle && !on && !player.fight && !(busy > 0) && !menuOn && !fading() ? pokeWho(p) : null;
  netOn = idle && !on && !bug && !player.fight && !(busy > 0) && !menuOn && !fading() ? netWho(p) : null;
  thief = idle && !on && !room.key && !npc && !cur && !door && !player.air ? carNear(p) : null;
  can = canDo(on);
  showGo(dt);
  const A = $('act'),
    name = mode
      ? mode.label()
      : evb
        ? evb.label
        : player.car
          ? 'プップー'
          : player.bike
            ? 'ベル'
            : bug
              ? 'つかまえる！'
              : netOn
                ? netOn.cap
                  ? 'そっと つかまえる'
                  : 'ふっとばす！'
                : '虫あみ';
  button(A, name || '…');
  A.classList.toggle('hot', !!(mode || evb));
  A.classList.toggle('bug', !!(bug || netOn?.cap) && !mode && !evb);
  A.classList.toggle('smash', !!netOn && !netOn.cap && !bug && !mode && !evb);
  A.classList.toggle('wait', !!evb?.wait);
  A.hidden = mode ? !name : !!room.key && !netOn;
  const s =
    events.canRush() || (mode && $('app').classList.contains('film'))
      ? 'とばす'
      : g
        ? g.free && !player.car && !player.bike
          ? 'ジャンプ'
          : ''
        : mode
          ? (mode.quit ?? 'やめる')
          : player.car || player.bike
            ? 'おりる'
            : 'ジャンプ';
  $('sub').hidden = !s;
  if (s) button($('sub'), s);
  showDrive();
  const F = player.fight && !mode && !player.car;
  $('b4').hidden = !F;
  $('b3').hidden = !F && !pokeOn;
  if (pokeOn && !F) button($('b3'), 'ポカッ');
  if (F) {
    button($('b3'), 'よける');
    button($('b4'), '必殺');
    const k = events.power?.() ?? 0;
    $('b4').style.setProperty('--k', k);
    $('b4').classList.toggle('full', k >= 1);
    const q = quick();
    $('b5').hidden = !q;
    if (q) {
      $('b5').firstChild.style.backgroundImage = `url(${IMG('i_' + q)})`;
      $('b5').lastChild.textContent = `${ITEMS[q].n}×${have(q)}`;
      $('b5').classList.toggle('full', life.hp < 45);
    }
  } else $('b5').hidden = true;
}
// 目標の 紙：お願いごと と とどけもの
export const askList = () => [...tanomiNow(), ...asksNow()];
export { SPOTS, quick, openBag, openZukan, initHints, save as saveLog, goHome, room, goIn, goOut };
void rr;
void spark;
void model;
void heightAt;
void BA;
void CO;
void TW;
void ICON;
void KIND;
