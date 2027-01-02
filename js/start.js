// はじめて 遊ぶ 人への 案内：1まいの カードと、5つの ステップ（右上の 紙に 出る）
import { player, cam } from './player.js';
import { LS, earn } from './store.js';
import { lead } from './hints.js';
import { bugsLive, summon } from './bugs.js';
import { boardAt } from './city.js';
import { toast } from './memories.js';
import { sfx, jingle } from './audio.js';
import { side } from './options.js';
import { ICON } from './ui.js';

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
  { t: '左がわで 歩く', g: 'walk', ok: () => seen.walk > 7 },
  { t: '右がわで 見まわす', g: 'look', ok: () => seen.turn > 1.6 },
  {
    t: '虫を つかまえる',
    g: 'tap',
    at: () => near(bugsLive),
    begin: () => summon('abura'),
    ok: () => bugs() > base.bugs
  },
  { t: 'ミニゲームで あそぶ', g: 'tap', at: () => near(A.games()), ok: () => plays() > base.plays },
  { t: '役場の 看板を 見る', g: 'tap', at: () => boardAt, ok: () => seen.town > 0 }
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
  lead({ t: side(s.t), g: s.g, at: s.at, n: n + 1, of: STEP.length });
}
function finish() {
  open(STEP.length);
  earn(GIFT);
  jingle();
  toast(`案内は おしまい！　＋${GIFT}円`, '夜 6時から、うちで ねられる。', 4);
}
const WELCOME = `<small>8月1日</small><h3>夏休みが はじまった</h3><ul class="goal">
<li><i>${ICON.net}</i><b>かせぐ</b></li><li><i>${ICON.flag}</i><b>町を 大きく</b></li><li><i>${ICON.beam}</i><b>村を まもる</b></li></ul>
<p>8月31日まで</p><p class="sen">お母さん：<b>宿題も、わすれずにね。</b></p>`;
export function beginStart() {
  if (asked || step >= STEP.length) return;
  asked = true;
  if (step >= 0) {
    open(step);
    return;
  }
  A.card(WELCOME, 'はじめる', () => open(0), [
    '案内は いらない',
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
