// ふりがな。文が 画面に 出た ときに、漢字の 上に 読みを つける（読みの 辞書は tools/yomi.py が 作る js/yomi.js）
import { EASY, RULE, WORDS } from './yomi.js';
import { opt, onOpt } from './options.js';

// ふりがなを つける ところ。かん字クイズの 答えが わかって しまうので、ゲームの 問題（#gmAsk）には つけない
const PLACES = [
  'toast',
  'cap',
  'talkP',
  'cardIn',
  'winBody',
  'pgr',
  'tip',
  'tipT',
  'tipX',
  'btCall',
  'says',
  'alarmSub'
];
const KANJI = /[一-龠々]/,
  hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
let book = null,
  longest = 0,
  rules = null;
function open() {
  book = new Map(WORDS.split(' ').map(w => w.split(':')));
  for (const w of book.keys()) longest = Math.max(longest, w.length);
  rules = {};
  for (const w in RULE) rules[w] = RULE[w].map(([b, a, r]) => [b && new RegExp(b), a && new RegExp(a), r]);
}
// まわりの 字を 見て、読みを きめる（一日＝いちにち、日が くれる＝ひ）
const read = (w, before, after) => {
  for (const [b, a, r] of rules[w] || []) if ((!b || b.test(before)) && (!a || a.test(after))) return r;
  return book.get(w);
};
// 文 → [[文字, 読み か ''], …]
// pre = この 文の すぐ 前に ある 字（数字の あとの「人」は「にん」）
export function furigana(s, hard, pre = '') {
  if (!book) open();
  const out = [],
    put = (t, r = '') => {
      const last = out[out.length - 1];
      if (!r && last && !last[1]) last[0] += t;
      else out.push([t, r]);
    };
  for (let i = 0; i < s.length;) {
    let w = '';
    for (let n = Math.min(longest, s.length - i); n > 0 && !w; n--) if (book.has(s.substr(i, n))) w = s.substr(i, n);
    if (!w) {
      put(s[i++]);
      continue;
    }
    const yomi = read(w, pre + s.slice(0, i), s.slice(i + w.length));
    i += w.length;
    if (!yomi || (hard && ![...w].some(c => KANJI.test(c) && !EASY.includes(c)))) {
      put(w);
      continue;
    }
    // 引き上げる → 引(ひ)き上(あ)げる：かなの ところには ふらない
    const parts = w.match(/[一-龠々]+|[^一-龠々]+/g),
      m = new RegExp(`^${parts.map(p => (KANJI.test(p) ? '(.+?)' : hira(p))).join('')}$`).exec(yomi);
    let k = 1;
    for (const p of parts) put(p, KANJI.test(p) && m ? m[k++] : '');
  }
  return out;
}
function paint(node) {
  const s = node.data,
    e = node.parentElement;
  if (!KANJI.test(s) || !e || e.closest('ruby,pre,.noruby')) return;
  const L = furigana(s, opt('ruby') === 1, node.previousSibling?.textContent.slice(-4) || '');
  if (!L.some(x => x[1])) return;
  const f = document.createDocumentFragment();
  for (const [t, r] of L) {
    if (!r) {
      f.append(t);
      continue;
    }
    const b = document.createElement('ruby'),
      y = document.createElement('rt');
    y.textContent = r;
    b.append(t, y);
    f.append(b);
  }
  node.replaceWith(f);
}
const walk = root => {
  if (root.nodeType === Node.TEXT_NODE) {
    paint(root);
    return;
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    L = [];
  while (w.nextNode()) L.push(w.currentNode);
  L.forEach(paint);
};
// もとの 文に もどす
const clear = root => {
  for (const r of root.querySelectorAll('ruby')) {
    r.querySelector('rt')?.remove();
    r.replaceWith(...r.childNodes);
  }
  root.normalize();
};
export function initRuby() {
  const roots = PLACES.map(id => document.getElementById(id)).filter(Boolean),
    eye = new MutationObserver(L => {
      if (!opt('ruby')) return;
      for (const m of L) {
        if (m.type === 'characterData') paint(m.target);
        else for (const n of m.addedNodes) if (n.isConnected) walk(n);
      }
    });
  for (const r of roots) eye.observe(r, { childList: true, characterData: true, subtree: true });
  let first = true;
  onOpt(k => {
    if (k !== 'ruby') return;
    if (!first) roots.forEach(clear);
    first = false;
    if (opt('ruby')) roots.forEach(walk);
  });
}
