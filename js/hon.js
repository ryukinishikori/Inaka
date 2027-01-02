// 本を ひらく：ボタンから 本が とび出し、表紙が めくれて ページが ぱらぱら。とじると ボタンへ もどる
import { sfx } from './audio.js';
const $ = id => document.getElementById(id);
const OPEN = 980,
  SHUT = 460;
const mk = (cls, parent) => {
  const e = document.createElement('div');
  e.className = cls;
  parent?.append(e);
  return e;
};
// #app の 中での 場所（スマホを たてに 持って 画面を まわして いる ときも 同じ）
function at(e) {
  let x = 0,
    y = 0;
  const w = e.offsetWidth,
    h = e.offsetHeight;
  for (let n = e; n && n.id !== 'app'; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w, h };
}
let now = null;
function clear() {
  if (!now) return;
  now.T.forEach(clearTimeout);
  now.el.remove();
  now.box.classList.remove('hon-in');
  now = null;
}
function build(k, box, btn) {
  clear();
  const b = at(box),
    f = at(btn),
    el = mk('hon ' + k, $('app'));
  Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  // ボタンの まん中へ（とじた 本は 右半分だけ）
  el.style.setProperty('--fx', f.x + f.w / 2 - (b.x + b.w * 0.75) + 'px');
  el.style.setProperty('--fy', f.y + f.h / 2 - (b.y + b.h / 2) + 'px');
  const B = mk('hon-b', el);
  mk('hon-r', B);
  for (let i = 3; i >= 0; i--) {
    const L = mk('hon-l' + (i ? '' : ' cov'), B);
    L.style.setProperty('--i', i);
    mk('fr', L);
    mk('bk', L);
  }
  now = { el, box, T: [] };
  return now;
}
const say = (L, N) => L.forEach(t => N.T.push(setTimeout(() => sfx('page'), t)));
// k：nikki / zukan　box：ひらいた ときの ページ　btn：おした ボタン
export function openBook(k, box, btn) {
  const N = build(k, box, btn);
  N.el.classList.add('open');
  void box.offsetWidth;
  box.classList.add('hon-in');
  sfx('swish');
  say([330, 520, 640], N);
  N.T.push(setTimeout(clear, OPEN));
}
export function closeBook(k, box, btn) {
  const N = build(k, box, btn);
  N.el.classList.add('shut');
  sfx('page');
  N.T.push(setTimeout(clear, SHUT));
}
// 1まい めくる。d=1 つぎへ、-1 まえへ
export function flip(box, d = 1) {
  sfx('page');
  box.querySelector(':scope > .leaf')?.remove();
  const L = mk('leaf ' + (d > 0 ? 'nx' : 'pv'), box);
  mk('fr', L);
  mk('bk', L);
  setTimeout(() => L.remove(), 520);
}
