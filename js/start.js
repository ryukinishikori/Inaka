// はじめて 遊ぶ 人への 案内：1まいの カードと、5つの ステップ（右上の 紙に 出る）
import { player, cam } from './player.js';
import { LS, earn } from './store.js';
import { lead } from './hints.js';
import { bugsLive, summon } from './bugs.js';
import { boardAt } from './city.js';
import { toast } from './memories.js';
import { sfx, jingle } from './audio.js';
import { side } from './options.js';

const KEY = 'natsu-start',
  GIFT = 500,
  seen = { walk: 0, turn: 0, town: 0, yaw: null, pos: null };
let A,
  step = LS.get(KEY, -1), // -1 = まだ はじめていない　5 = おわった
  asked = false;
const sum = (o, f) => Object.values(o).reduce((a, x) => a + f(x), 0),
  bugs = () => sum(A.log().bugs, n => n),
  plays = () => sum(A.log().game, g => g.n || 0),
  base = { bugs: 0, plays: 0 }; // 案内を もう一度 見る ときは、いまの 数から かぞえる
const near = L => {
  const p = player.pos;
  let q = null,
    m = 1e9;
  for (const o of L) {
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < m) {
      m = d;
      q = o;
    }
  }
  return q && [q.x, q.z];
};
const STEP = [
  {
    t: '左がわを なぞって 歩く',
    x: '画面の 左がわに 指を おいて、行きたい ほうへ うごかす。大きく うごかすと 走る。',
    ok: () => seen.walk > 7
  },
  { t: '右がわを なぞって 見まわす', x: '画面の 右がわに 指を おいて、横に なぞる。', ok: () => seen.turn > 1.6 },
  {
    t: '虫を 1ぴき つかまえる',
    x: '矢印の 先の 虫に そっと 近づく。丸が 緑に なったら、右下の 大きな ボタン。',
    at: () => near(bugsLive),
    begin: () => summon('abura'),
    ok: () => bugs() > base.bugs
  },
  {
    t: 'ミニゲームで あそぶ',
    x: '矢印の 先に ミニゲームが ある。光る 輪に 入ったら、大きな ボタン。お金も もらえる。',
    at: () => near(A.games()),
    ok: () => plays() > base.plays
  },
  {
    t: '役場の 看板を 見る',
    x: '役場の 前に 町づくりの 看板が ある。お金を ためて、ここで 町を 大きくする。',
    at: () => boardAt,
    ok: () => seen.town > 0
  }
];
const save = n => {
  step = n;
  LS.set(KEY, n);
};
function open(n) {
  save(n);
  const s = STEP[n];
  if (!s) {
    lead(null);
    return;
  }
  s.begin?.();
  lead({ t: side(s.t), x: side(s.x), at: s.at, n: n + 1, of: STEP.length });
}
function finish() {
  open(STEP.length);
  earn(GIFT);
  jingle();
  toast(
    `案内は おしまい！　ごほうび ${GIFT}円`,
    'あとは じゆう。夜 6時を すぎたら、うちで ねると つぎの日。\n2日めからは、ときどき へんな ものが 村に やって来る……。',
    9
  );
}
const WELCOME = `<small>8月1日</small><h3>夏休みが はじまった</h3><ul class="goal">
<li><i>1</i><span>虫とりや ミニゲームで、<b>おこづかいを かせぐ</b></span></li>
<li><i>2</i><span>お金で ビルを たてて、<b>村を 大都会に する</b></span></li>
<li><i>3</i><span>ときどき 攻めてくる へんな ものから、<b>村を まもる</b></span></li></ul>
<p>夏休みは <b>8月31日</b>まで。</p>`;
export function beginStart() {
  if (asked || step >= STEP.length) return;
  asked = true;
  if (step >= 0) {
    open(step);
    return;
  }
  A.card(WELCOME, 'はじめる', () => open(0), [
    'あそびかたは しっている',
    () => {
      open(STEP.length);
      sfx('ok');
    }
  ]);
}
export const restart = () => {
  Object.assign(seen, { walk: 0, turn: 0, town: 0 });
  Object.assign(base, { bugs: bugs(), plays: plays() });
  open(0);
};
export const sawTown = () => {
  seen.town++;
};
export const learning = () => step >= 0 && step < STEP.length;
export function initStart(api) {
  A = api;
  const g = A.log();
  if (step < 0 && (Object.keys(g.fun).length || Object.keys(g.game).length || Object.keys(g.bugs).length))
    save(STEP.length); // 前から 遊んでいる 人には 出さない
}
export function updateStart(free) {
  if (!learning()) return;
  const p = player.pos;
  if (seen.pos) {
    const d = Math.hypot(p.x - seen.pos[0], p.z - seen.pos[1]);
    if (d < 2) seen.walk += d;
  }
  seen.pos = [p.x, p.z];
  if (seen.yaw !== null) seen.turn += Math.min(0.4, Math.abs(cam.yaw - seen.yaw));
  seen.yaw = cam.yaw;
  if (!free || !STEP[step].ok()) return;
  sfx('ok');
  if (step + 1 < STEP.length) open(step + 1);
  else finish();
}
