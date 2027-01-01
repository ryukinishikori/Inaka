// かき氷で キーンと なると、ふだん 見えない ものが 2つ 見える：みんなの「心の声」と、地面に うまった「お宝」
import * as THREE from './three.js';
import { player, cam } from './player.js';
import { surfaceAt, blocked } from './physics.js';
import { heightAt, riverDist, pondR, edgeDist } from './terrain.js';
import { room } from './rooms.js';
import { npcs, say } from './villagers.js';
import { spark, puff } from './fx.js';
import { sfx, jingle } from './audio.js';
import { toast } from './memories.js';
import { life, earn } from './store.js';
import { view } from './view.js';
import { time } from './daynight.js';
import * as events from './events.js';
import { every, stop } from './timer.js';

const $ = id => document.getElementById(id),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const MIND = {
    jii: ['（腰が いたい。でも 言わない）', '（巨人より ばあさんが こわい）', '（入れ歯、どこ やったかな）'],
    baa: ['（じいさん、また 同じ話）', '（ガトリング、そろそろ みがかんと）', '（孫に 1000円 あげようかな）'],
    obaa: ['（トマトが こっちを 見てる）', '（にがいのは ピーマンの せいじゃ ない）'],
    ossan: ['（トラクターの 名前は マリリン）', '（ビール……ビール……）', '（村長より おれの方が 髪が ある）'],
    obasan: ['（当たりくじは まだ ある）', '（ガムは ぜんぶ おなじ味）'],
    gasu: ['（客が こない。しあわせ）', '（宇宙船は ハイオクかな）'],
    cook: ['（きょうの まかないは カレー）', '（塩と さとう、まちがえた）'],
    shobo: ['（ホースで 虹を つくりたい）', '（サイレン、鳴らしたい）'],
    neesan: ['（定時、定時、定時……）', '（ハンコ、さかさまに おした）'],
    girl: ['（早く 大人に なりたい）', '（背が のびた。2ミリ）'],
    mom: ['（宿題、やって ないわね）', '（へそくりは 米びつの 下）'],
    yuta: ['（じゃんけんは チョキしか 出さない）', '（宿題？　なにそれ）'],
    saku: ['（おなか すいた）', '（ちくわ……）'],
    sensei: ['（夏休み、おわらないで）', '（テスト、まだ 作ってない）'],
    ekiin: ['（電車が 好きすぎる）', '（指さし確認、ヨシ！）'],
    part: ['（レジが あわない）', '（夜勤あけの 朝日、まぶしい）'],
    ten: ['（卵が 安いと 世界が 平和）', '（半額シール、もう 貼ろうかな）'],
    syacho: ['（あの子、車を 買う 目だ）', '（ローンは 60回まで）'],
    kacho: ['（いま、目を あけて ねてます）', '（都会に するのが 夢なんだ）'],
    sanpo: ['（犬に さんぽ されている）', '（足が かってに うごく）'],
    kaimono: ['（なに 買うんだっけ）', '（ねぎ、ねぎ、ねぎ、ねぎ）'],
    machi: ['（ひまだなあ。平和だなあ）', '（竜、また 来ないかな）'],
    kantoku: ['（甲子園……いや まず 1点）', '（ベンチ、けったら 足が 折れそう）'],
    omawari: ['（あの ほっかむり、どこかで……）', '（パトカーの あんぱんが たのしみ）']
  },
  ETC = [
    '（この子、心を 読んでる？）',
    '（きょうも あついなあ）',
    '（かき氷、いいなあ）',
    '（なにも かんがえて いない）'
  ],
  REPLY = [
    '……いま、聞こえた？',
    'えっ、声に 出てた？',
    '心の なかは プライバシーです！',
    '……だれにも 言わないでね。',
    'ち、ちがうの。いまのは ちがうの。'
  ];
const T7 = () => {
  const q = events.plan?.().find(e => !e.done);
  return q ? `（きょうの ${q.t}、${q.K.name}が 来るって ほんとかな）` : '（きょうは もう なにも 来ないと いいな）';
};
const line = (n, i) => {
  const L = MIND[n.id] || ETC;
  return n.id === 'neesan' && i % 3 === 2 ? T7() : L[i % L.length];
};
const tags = [],
  pv = new THREE.Vector3();
let on = false,
  clock = 0,
  scene,
  A;

/* ---------- お宝：光の 柱が 立つ。ほると お金に なる ---------- */
const FIND = [
  ['昭和の 500円札', 500],
  ['じいちゃんの へそくり', 1800],
  ['小判', 3000],
  ['なくした 自転車の カギと 小ぜに', 180],
  ['アンモナイト（たぶん）', 1200],
  ['宇宙人の 落とし物', 1500],
  ['土器の かけら', 900],
  ['10年前の タイムカプセル', 700],
  ['金の カエル', 2600],
  ['ビンの ふた 99こ', 99]
];
let pool = [],
  pillarG,
  pillarM;
const spots = [];
function build() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d'),
    q = g.createLinearGradient(0, 64, 0, 0);
  q.addColorStop(0, '#fff');
  q.addColorStop(0.25, '#fffc');
  q.addColorStop(1, '#fff0');
  g.fillStyle = q;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  pillarG = new THREE.CylinderGeometry(0.55, 0.75, 16, 18, 1, true).translate(0, 8, 0);
  pillarM = new THREE.MeshBasicMaterial({
    map: t,
    color: 0xffb020,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const X = new THREE.BoxGeometry(1.5, 0.04, 0.3),
    xm = new THREE.MeshBasicMaterial({ color: 0xffe27a, fog: false });
  pool = Array.from({ length: 6 }, () => {
    const o = new THREE.Group(),
      a = new THREE.Mesh(pillarG, pillarM),
      b = new THREE.Mesh(X, xm),
      d = new THREE.Mesh(X, xm);
    b.rotation.y = 0.78;
    d.rotation.y = -0.78;
    b.position.y = d.position.y = 0.08;
    o.add(a, b, d);
    o.visible = false;
    scene.add(o);
    return o;
  });
}
function hideTreasure() {
  const p = player.pos;
  spots.length = 0;
  for (let i = 0, k = 0; i < 400 && k < 6; i++) {
    const a = rr(0, 6.28),
      r = 14 + k * 17 + rr(0, 14),
      x = p.x + Math.sin(a) * r,
      z = p.z + Math.cos(a) * r,
      h = heightAt(x, z),
      s = surfaceAt(x, z, 90);
    if (
      edgeDist(x, z) > 200 ||
      riverDist(x, z) < 15 ||
      pondR(x, z) < 1.2 ||
      Math.abs(s.y - h) > 0.25 ||
      ['water', 'paddy', 'road'].includes(s.kind) ||
      blocked(x, h + 0.6, z) ||
      spots.some(q => Math.hypot(q.x - x, q.z - z) < 14)
    )
      continue;
    const o = pool[k];
    o.position.set(x, h, z);
    o.visible = true;
    spots.push({ x, z, y: h, o });
    k++;
  }
}
export const treasures = () => (on ? spots.map(q => [q.x, q.z, '#ffd24a']) : []);
const nearT = p => spots.find(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.1);
export const digSpots = [
  { x: 0, z: 0, k: null, hide: 1, ok: p => on && !room.key && !!nearT(p), label: 'お宝を ほる！', go: () => dig() }
];
function dig() {
  const q = nearT(player.pos);
  if (!q) return;
  player.face = Math.atan2(q.x - player.pos.x, q.z - player.pos.z);
  player.pose = 'pray';
  player.lock = true;
  let n = 0;
  const t = every(0.33, () => {
    sfx('land');
    for (let i = 0; i < 14; i++)
      spark(
        q.x + rr(-0.3, 0.3),
        q.y + 0.1,
        q.z + rr(-0.3, 0.3),
        rr(-2, 2),
        rr(2, 5),
        rr(-2, 2),
        i % 3 ? 0x8a6238 : 0xffe27a,
        0.7,
        0.12,
        9
      );
    puff(q.x, q.y + 0.2, q.z, 0.8, 0.7, 0xa08058);
    if (++n < 3) return;
    stop(t);
    player.lock = false;
    player.pose = null;
    spots.splice(spots.indexOf(q), 1);
    q.o.visible = false;
    const [name, y] = pick(FIND);
    earn(y);
    life.dug = (life.dug || 0) + 1;
    A.fun('otakara');
    sfx('yen');
    jingle();
    for (let i = 0; i < 26; i++)
      spark(q.x, q.y + 0.3, q.z, rr(-2, 2), rr(3, 7), rr(-2, 2), pick([0xffd040, 0xfff0a0]), 1.1, 0.16);
    toast(`＋${y.toLocaleString()}円`, `「${name}」を ほりあてた！`, 3.4);
  });
}

/* ---------- はじまり・おわり・まいフレーム ---------- */
export function initMind(s, api) {
  scene = s;
  A = api;
  build();
}
export function mindOn() {
  on = true;
  clock = 0;
  hideTreasure();
}
export function mindOff() {
  on = false;
  spots.length = 0;
  for (const o of pool) o.visible = false;
  for (const t of tags) t.hidden = true;
}
export function mindTalk(n) {
  n.look(player.pos.x, player.pos.z);
  say(n, pick(REPLY), 2.8);
}
const put = (x, y, z) => {
  pv.set(x, y, z).applyMatrix4(eye.matrixWorldInverse);
  if (pv.z > -0.4) return null;
  pv.applyMatrix4(eye.projectionMatrix);
  return Math.abs(pv.x) > 0.95 || Math.abs(pv.y) > 0.93
    ? null
    : [(pv.x * 0.5 + 0.5) * view.w, (0.5 - pv.y * 0.5) * view.h];
};
let eye;
export function updateMind(dt, now, camera) {
  if (!on) return;
  eye = camera;
  clock += dt;
  pillarM.opacity = 0.86 + Math.sin(now * 3) * 0.14;
  const p = player.pos,
    off = A.busy() || events.busy() || !!room.key,
    L = [];
  if (!off) {
    for (const n of npcs)
      if (n.root.visible && !n.gone) {
        const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
        if (d < 30)
          L.push([
            d,
            n.pos.x,
            n.pos.y + (n.tall || 1.9) + 0.15,
            n.pos.z,
            line(n, Math.floor(clock / 6 + (n.pitch || 1) * 7)),
            'mind'
          ]);
      }
    for (const q of spots) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 130) L.push([d * 0.5, q.x, q.y + 3.2, q.z, `お宝　${Math.round(d)}m`, 'gold']);
    }
  }
  L.sort((a, b) => a[0] - b[0]);
  let i = 0;
  const used = [];
  for (const [, x, y, z, t, c] of L) {
    if (i > 8) break;
    const q = put(x, y, z);
    if (!q || used.some(u => Math.abs(u[0] - q[0]) < (c === 'mind' ? 130 : 80) && Math.abs(u[1] - q[1]) < 34)) continue;
    used.push(q);
    let e = tags[i];
    if (!e) {
      e = tags[i] = document.createElement('div');
      $('exps').append(e);
    }
    i++;
    e.hidden = false;
    e.className = c;
    if (e.textContent !== t) e.textContent = t;
    e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`;
  }
  for (; i < tags.length; i++) tags[i].hidden = true;
  for (const o of pool) o.visible = on && !off && spots.some(q => q.o === o);
}
void clamp;
void cam;
void time;
