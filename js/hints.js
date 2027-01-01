// 右上の 小さな紙：つぎの 目標を 1つだけ。たのまれごと → 地図で えらんだ 場所 → まだ 書けていない 絵日記 の 順
import { player, cam } from './player.js';
import { ICON } from './ui.js';
import { sfx } from './audio.js';
import { LS } from './store.js';
import { ges } from './gesture.js';
const $ = id => document.getElementById(id),
  box = $('tipCard');
let list = () => [],
  L = [],
  cur = null,
  tick = 0,
  came = false; // 目標の ところへ 1回 ついた
let aim = null,
  step = null, // はじめての 案内
  openT = 0;
export const tip = {
  get cur() {
    return cur;
  },
  get at() {
    return box.hidden ? null : goal();
  },
  get name() {
    return step ? step.t : aim ? aim.n : cur?.q;
  }
};
const goal = () => (step ? step.at?.() || null : aim ? [aim.x, aim.z] : cur ? pos(cur) : null);
// はじめての 案内：おわるまで ずっと 出しておく。null で いつもの ヒントに もどる
export function lead(s) {
  step = s;
  box.classList.toggle('lead', !!s);
  if (!s) {
    next();
    return;
  }
  show('flag', s.t, '', `${s.n}/${s.of}`);
  $('tipX').innerHTML = ges(s.g);
  way();
}
// 地図で えらんだ ばしょへ。ついたら ヒントに もどる
export function aimAt(a) {
  aim = a;
  if (step) return;
  box.classList.toggle('aim', !!a);
  if (!a) {
    next();
    return;
  }
  show(a.ic || 'flag', a.n, a.tx || '');
  way();
}
const show = (ic, t, x, n = '') => {
  $('tipT').dataset.n = n;
  box.classList.remove('in');
  void box.offsetWidth;
  box.classList.add('in');
  $('tipIc').innerHTML = ICON[ic];
  $('tipT').textContent = t;
  $('tipX').textContent = x;
};
const pos = e => (typeof e.at === 'function' ? e.at() : e.at || null),
  IC = { inv: 'horn', game: 'flag', fun: 'sit', mem: 'book', bug: 'net', fish: 'fish', ask: 'hand' };
const KEY = 'natsu-goal';
export function initHints(f) {
  list = f;
  const id = LS.get(KEY, ''),
    e = id && list().find(e => e.id === id);
  e ? put(e) : next();
  // 1回目＝くわしく、つづけて さわると つぎの 目標へ
  box.addEventListener('click', () => {
    sfx('page');
    if (step) return;
    if (openT > 0) {
      if (aim) aimAt(null);
      else next();
    }
    openT = 7;
    box.classList.add('open');
  });
}
function put(e) {
  cur = e || null;
  came = false;
  if (cur) LS.set(KEY, cur.id);
  if (aim || step) return;
  show(cur ? IC[cur.c] : 'book', cur ? cur.q : 'ぜんぶ 書けた！', cur ? cur.h : '');
  way();
}
// たのまれごとなど：この 目標に する
export const setGoal = id => {
  const e = list().find(e => e.id === id);
  if (e) put(e);
};
// つぎの 目標を 1つ えらぶ。いま できて、近くて、さっきと ちがう しゅるいの もの
// 決めたら、できるか 自分で かえるまで うごかさない
export function next() {
  if (aim || step) return;
  const all = list(),
    p = player.pos,
    last = cur;
  L = L.filter(e => all.includes(e)).slice(-12); // さいきん 出した もの
  if (last) L.push(last);
  let b = null,
    s = 1e9;
  for (const e of all) {
    if (L.includes(e) && all.length > 14) continue;
    const q = pos(e);
    let k = q ? Math.hypot(q[0] - p.x, q[1] - p.z) : 260;
    if (p.x > 900) k = 60;
    if (e.now && !e.now()) k += 900;
    if (e.c === 'ask') k -= 150;
    else if (last && e.c === last.c) k += 90;
    k += Math.random() * 50;
    if (k < s) {
      s = k;
      b = e;
    }
  }
  put(b);
}
function way() {
  const q = goal(),
    p = player.pos;
  $('tipW').hidden = !q || p.x > 900;
  if ($('tipW').hidden) return;
  const d = Math.hypot(q[0] - p.x, q[1] - p.z),
    a = cam.yaw + Math.PI - Math.atan2(q[0] - p.x, q[1] - p.z);
  $('tipA').style.transform = `rotate(${a.toFixed(2)}rad)`;
  $('tipD').textContent = d < 6 ? 'ここ！' : d < 1000 ? `${Math.round(d / 5) * 5}m` : '';
}
export function updateHints(dt, on) {
  if (box.hidden === on) box.hidden = !on;
  if (!on) return;
  if (openT > 0 && (openT -= dt) <= 0) box.classList.remove('open');
  if (aim && !aim.keep && !step && Math.hypot(aim.x - player.pos.x, aim.z - player.pos.z) < 7) {
    sfx('ok');
    aimAt(null);
  }
  if ((tick -= dt) < 0) {
    tick = 0.15;
    way();
  }
  if (aim || step || !cur) return;
  if (!list().includes(cur)) {
    next();
    return;
  }
  // ついたのに やらずに はなれた ときは、もう きょうみが ない と みて つぎへ
  const q = goal();
  if (!q || player.pos.x > 900) return;
  const d = Math.hypot(q[0] - player.pos.x, q[1] - player.pos.z);
  if (d < 5) came = true;
  else if (came && d > 45 && cur.c !== 'ask') next();
}
