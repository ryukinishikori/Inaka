// 右上の 小さな紙：まだ 書けていない 絵日記の ヒントを、つぎつぎに 入れかえて 見せる
import { player, cam } from './player.js';
import { ICON } from './ui.js';
import { sfx } from './audio.js';
const $ = id => document.getElementById(id),
  box = $('tipCard'),
  SEC = 9;
let list = () => [],
  L = [],
  cur = null,
  t = 0,
  tick = 0,
  seen = 0;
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
  show('flag', s.t, s.x, `${s.n}/${s.of}`);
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
  show('flag', a.n, '地図で えらんだ ばしょ。紙を さわると やめる。');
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
  IC = { inv: 'horn', game: 'flag', fun: 'sit', mem: 'book', bug: 'net', fish: 'fish' };
export function initHints(f) {
  list = f;
  box.addEventListener('click', () => {
    sfx('page');
    if (step) return;
    if (openT > 0) {
      if (aim) aimAt(null);
      else next();
    }
    openT = 7;
    t = Math.max(t, 8);
    box.classList.add('open');
  });
  next();
} // 1回目＝くわしく、つづけて さわると つぎへ
export function next() {
  // いま できることを 先に。ひとまわり するまで 同じものは 出さない
  t = SEC;
  if (aim || step) return;
  const all = list();
  L = L.filter(e => all.includes(e));
  if (!L.length) {
    const r = a =>
      a
        .map(e => [Math.random(), e])
        .sort((x, y) => x[0] - y[0])
        .map(x => x[1]);
    const now = r(all.filter(e => !e.now || e.now())),
      later = r(all.filter(e => e.now && !e.now()));
    L = [...now, ...later.slice(0, 6)];
  }
  const p = player.pos,
    k = Math.min(L.length, 4);
  let i = 0;
  if (++seen % 2 && p.x < 900) {
    let b = 1e9;
    for (let j = 0; j < k; j++) {
      const q = pos(L[j]),
        d = q ? Math.hypot(q[0] - p.x, q[1] - p.z) : 400;
      if (d < b) {
        b = d;
        i = j;
      }
    }
  } // 2回に1回は 近くのもの
  cur = L.splice(i, 1)[0] || null;
  show(
    cur ? IC[cur.c] : 'book',
    cur ? cur.q : 'ぜんぶ 書けた！',
    cur ? cur.h : '夏休みの 絵日記が、さいごの ページまで うまった。'
  );
  way();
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
  if (aim && !step && Math.hypot(aim.x - player.pos.x, aim.z - player.pos.z) < 7) {
    sfx('ok');
    aimAt(null);
  }
  if ((t -= dt) < 0) next();
  if ((tick -= dt) < 0) {
    tick = 0.15;
    way();
  }
  if (!aim && !step && cur && !list().includes(cur)) next();
}
