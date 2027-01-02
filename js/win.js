// もちもの・図鑑・メニューで いっしょに使う「窓」
import { sfx } from './audio.js';
import { openBook, closeBook, flip } from './hon.js';
const $ = id => document.getElementById(id);
let cur = null,
  held = false,
  notify = () => {};
export const onWin = f => {
    notify = f;
  },
  winOpen = () => !!cur || held,
  hold = v => {
    held = v;
    notify(v);
  }; // hold = 地図など、ほかの 画面が ひらいている
export const el = (tag, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== '') e.textContent = text;
  return e;
};
export const btn = (text, f, cls = '') => {
  const b = el('button', cls, text);
  b.addEventListener('click', f);
  return b;
};
const box = () => document.querySelector('#win .wbox');
// def: { book：本の 名まえ（ひらく 演出）, from：おした ボタン, title, cls, tab, tabs: [{ k, t, n(), draw(el) }], sub() }
export function openWin(def) {
  const first = !cur;
  cur = def;
  def.tab ||= def.tabs[0].k;
  $('win').hidden = false;
  $('win').className = def.cls || '';
  drawWin();
  $('winBody').scrollTop = 0;
  if (first) {
    def.book ? openBook(def.book, box(), $(def.from)) : sfx('page');
    notify(true);
  }
}
export function closeWin() {
  if (!cur) return;
  const c = cur;
  cur = null;
  c.book ? closeBook(c.book, box(), $(c.from)) : sfx('page');
  $('win').hidden = true;
  notify(false);
  c.close?.();
}
export function drawWin() {
  if (!cur) return;
  const d = cur;
  $('winT').textContent = d.title;
  $('winSub').textContent = d.sub?.() || '';
  $('winTabs').hidden = d.tabs.length < 2;
  $('winTabs').replaceChildren(
    ...d.tabs.map(t => {
      const b = btn(
        '',
        () => {
          if (d.book && d.tab !== t.k) flip(box(), d.tabs.findIndex(q => q.k === d.tab) < d.tabs.indexOf(t) ? 1 : -1);
          else sfx('page');
          d.tab = t.k;
          drawWin();
          $('winBody').scrollTop = 0;
        },
        t.k === d.tab ? 'on' : ''
      );
      b.append(el('span', '', t.t));
      const n = t.n?.();
      if (n !== undefined) b.append(el('small', '', String(n)));
      return b;
    })
  );
  const y = $('winBody').scrollTop;
  $('winBody').replaceChildren();
  d.tabs.find(t => t.k === d.tab).draw($('winBody'));
  $('winBody').scrollTop = y;
}
$('winX').addEventListener('click', closeWin);
$('win').addEventListener('pointerdown', e => {
  if (e.target === $('win')) closeWin();
});
addEventListener('keydown', e => {
  if (cur && e.code === 'Escape') closeWin();
});
