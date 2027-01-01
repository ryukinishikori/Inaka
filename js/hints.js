// 右上の 小さな紙：まだ 書けていない 絵日記の ヒントを、つぎつぎに 入れかえて 見せる
import { player, cam } from './player.js';
import { ICON } from './ui.js';
import { sfx } from './audio.js';
const $ = id => document.getElementById(id), box = $('tipCard'), SEC = 9; let list = () => [], L = [], cur = null, t = 0, tick = 0, seen = 0; export const tip = { get cur() { return cur; }, get at() { return cur && !$('tipCard').hidden ? pos(cur) : null; } };
const pos = e => typeof e.at === 'function' ? e.at() : e.at || null, IC = { inv: 'horn', game: 'flag', fun: 'sit', mem: 'book', bug: 'net', fish: 'fish' };
export function initHints(f) { list = f; box.addEventListener('click', () => { sfx('page'); next(); }); next(); }
export function next() {                       // いま できることを 先に。ひとまわり するまで 同じものは 出さない
  t = SEC; const all = list(); L = L.filter(e => all.includes(e)); if (!L.length) { const r = a => a.map(e => [Math.random(), e]).sort((x, y) => x[0] - y[0]).map(x => x[1]); const now = r(all.filter(e => !e.now || e.now())), later = r(all.filter(e => e.now && !e.now())); L = [...now, ...later.slice(0, 6)]; }
  const p = player.pos, k = Math.min(L.length, 4); let i = 0; if (++seen % 2 && p.x < 900) { let b = 1e9; for (let j = 0; j < k; j++) { const q = pos(L[j]), d = q ? Math.hypot(q[0] - p.x, q[1] - p.z) : 400; if (d < b) { b = d; i = j; } } }     // 2回に1回は 近くのもの
  cur = L.splice(i, 1)[0] || null; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); $('tipIc').innerHTML = ICON[cur ? IC[cur.c] : 'book']; $('tipT').textContent = cur ? cur.q : 'ぜんぶ 書けた！'; $('tipX').textContent = cur ? cur.h : '夏休みの 絵日記が、さいごの ページまで うまった。'; way();
}
function way() { const q = cur && pos(cur), p = player.pos; $('tipW').hidden = !q || p.x > 900; if ($('tipW').hidden) return; const d = Math.hypot(q[0] - p.x, q[1] - p.z), a = cam.yaw + Math.PI - Math.atan2(q[0] - p.x, q[1] - p.z); $('tipA').style.transform = `rotate(${a.toFixed(2)}rad)`; $('tipD').textContent = d < 6 ? 'ここ！' : d < 1000 ? `${Math.round(d / 5) * 5}m` : ''; }
export function updateHints(dt, show) { if (box.hidden === show) box.hidden = !show; if (!show) return; if ((t -= dt) < 0) next(); if ((tick -= dt) < 0) { tick = .15; way(); } if (cur && !list().includes(cur)) next(); }
