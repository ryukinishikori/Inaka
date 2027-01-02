// 絵日記。できたことが1ページずつ増えていく（＝実績）
import { SPOTS, isFound, noticed } from './memories.js';
import { BUGS } from './bugs.js';
import { GAMES } from './games.js';
import { MED, fmt } from './game.js';
import { KIND, ORDER } from './kinds.js';
import { sfx, jingle } from './audio.js';
import { time, weather } from './daynight.js';
import { ICON } from './ui.js';
import { INV, GAME, FUN, MEM, BUG, FISH as FTEXT } from './diarytext.js';
import { sketch } from './pencil.js';
import { pic, putPic, hasPic, openAlbum, onPics } from './album.js';
import { IMG } from './bag.js';
import { later } from './timer.js';
import { life, dayOf } from './store.js';

import { openBook, closeBook, flip } from './hon.js';
const $ = id => document.getElementById(id),
  KEY = 'natsu-diary';
let P = {};
try {
  const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (o && typeof o === 'object') P = o;
} catch {
  /* こわれた記録は無視 */
}
P.pg ||= {};
P.day ||= 1;
P.img ||= {};
P.new ||= 0;
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(P));
  } catch {
    /* 保存できなくても遊べる */
  }
};
const night = () => time.hour > 20 || time.hour < 4,
  NOW = {
    hanabi: () => time.hour > 20 && time.hour < 22.5,
    rain: () => weather.rain > 0.2,
    stars: night,
    sunset: () => time.hour > 16.5 && time.hour < 19.2,
    bell: () => false
  };
// 前の版の 写真も、絵に かきなおす
function old() {
  for (const k of Object.keys(P.img)) {
    const u = P.img[k],
      m = new Image();
    m.onload = () =>
      sketch(m, d => {
        putPic(k, d);
        delete P.img[k];
        store();
      });
    m.onerror = () => {
      delete P.img[k];
    };
    if (hasPic(k)) {
      delete P.img[k];
      continue;
    }
    m.src = u;
  }
  if (!$('book').hidden) render();
}
onPics(() => {
  if (!$('book').hidden) {
    render();
    if (!$('pg').hidden && open) view(open);
  }
});
export const todo = () => all().filter(e => !P.pg[e.id]);
const TEASE = {
  giant: '空が 赤くなり、地面が 鳴る日',
  alien: '空が みどりに 光る日',
  kaiju: '鳥が いっせいに 逃げた日',
  dokuro: '昼なのに 星が 出た日',
  tako: '田んぼの水が 引いた日',
  tanabata: '天の川が やけに 近い夜',
  suika: '空に スイカが 見えた日',
  ryu: '雲が 竜に 見えた日',
  raibo: 'やっと 平和に なった日'
};
let CH = [],
  open = null,
  tab = 'inv',
  log,
  FISH,
  shots = [],
  onSnap = () => {};
export function initDiary(play) {
  log = play.log;
  FISH = play.FISH;
  const A = (c, L) => L.map(e => ({ c, q: e.t, ...e })),
    no = (T, k) => Object.keys(T).indexOf(k) + 1;
  // q,h = 右上の ヒントに 出る ことば  at = 行き先  now = いま できるか  x = 本文  s = 先生の ひとこと
  CH = [
    {
      k: 'inv',
      t: '襲来',
      L: A(
        'inv',
        ORDER.map(k => ({
          id: 'f_' + k,
          t: KIND[k].name,
          q: '襲来の 前ぶれ',
          h: TEASE[k] + 'が 来るらしい',
          x: INV[k][0],
          s: INV[k][1],
          ok: () => log.fun[k],
          big: 1,
          now: () => false
        }))
      )
    },
    {
      k: 'game',
      t: 'ゲーム',
      L: A(
        'game',
        Object.values(GAMES).map(d => ({
          id: 'g_' + d.id,
          t: d.name,
          h: d.chap + 'で。' + d.rule.split(/[。！？]/)[0],
          x: GAME[d.id][0],
          s: GAME[d.id][1],
          m: () => log.game[d.id]?.m || 0,
          ok: () => (log.game[d.id]?.m || 0) > 0,
          r: () => (log.game[d.id] ? `　${MED[log.game[d.id].m]} ${fmt(d, log.game[d.id].b)}` : '')
        }))
      )
    },
    {
      k: 'fun',
      t: 'くらし',
      L: A(
        'fun',
        Object.entries(FUN).map(([k, [t, h, x, c]]) => ({
          id: 'f_' + k,
          t,
          h,
          x,
          s: c,
          ok: () => log.fun[k],
          now: NOW[k]
        }))
      )
    },
    {
      k: 'mem',
      t: '思い出',
      L: A(
        'mem',
        SPOTS.map(s => ({
          id: 'm_' + s.id,
          t: s.name,
          q: '思い出の 場所',
          h: s.hint,
          x: MEM[s.id],
          ok: () => isFound(s.id),
          at: [s.x, s.z]
        }))
      )
    },
    {
      k: 'bug',
      t: '虫',
      L: A(
        'bug',
        Object.entries(BUGS).map(([k, b]) => ({
          id: 'b_' + k,
          t: b.name,
          q: `昆虫図鑑 No.${no(BUGS, k)}`,
          h: `${b.at}。${b.hour}`,
          x: BUG[k] || b.x,
          ok: () => log.bugs[k],
          r: () => `　${log.bugs[k]}ひき`,
          now: b.when
        }))
      )
    },
    {
      k: 'fish',
      t: '魚',
      L: A(
        'fish',
        Object.entries(FISH).map(([k, f]) => ({
          id: 'w_' + k,
          t: f.name,
          q: `魚図鑑 No.${no(FISH, k)}`,
          h: `${f.at}。${f.hour}`,
          x: FTEXT[k] || f.x,
          ok: () => log.fish[k],
          r: () => `　${log.fish[k][1]}cm`,
          now: f.when
        }))
      )
    }
  ];
  for (const e of all()) if (!e.at && /^[fg]_/.test(e.id)) e.at = () => play.where(e.id);
  openAlbum().then(old);
  let first = !Object.keys(P.pg).length;
  for (const e of all()) if (e.ok() && !P.pg[e.id]) P.pg[e.id] = first ? { d: P.day, w: 'はれ' } : page(); // 前の版の記録もページにする
  store();
  count();
  play.setOnLog(check);
  $('closeBtn').addEventListener('click', () => show(false));
  $('pgBack').addEventListener('click', () => {
    flip(note(), -1);
    $('pg').hidden = true;
  });
  for (const [id, d] of [
    ['pgPrev', -1],
    ['pgNext', 1]
  ])
    $(id).addEventListener('click', () => {
      const L = all().filter(e => P.pg[e.id]),
        i = L.indexOf(open);
      flip(note(), d);
      view(L[(i + d + L.length) % L.length]);
    });
  $('tabs').replaceChildren(
    ...CH.map(c => {
      const b = document.createElement('button');
      b.dataset.k = c.k;
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = c.t;
      b.addEventListener('click', () => {
        if (tab !== c.k) flip(note(), CH.findIndex(q => q.k === tab) < CH.indexOf(c) ? 1 : -1);
        tab = c.k;
        render();
        $('page').scrollTop = 0;
      });
      return b;
    })
  );
}
const all = () => CH.flatMap(c => c.L),
  page = () => ({
    d: P.day,
    w: weather.rain > 0.4 ? 'ゆうだち' : time.hour > 19 || time.hour < 5 ? 'ほしぞら' : 'はれ'
  });
export function count() {
  const L = all(),
    n = L.filter(e => P.pg[e.id]).length;
  $('count').textContent = P.new || '';
  $('count').hidden = !P.new;
  $('total').textContent = `${n} / ${L.length}`;
  $('totalIn').style.width = (n / L.length) * 100 + '%';
  return [n, L.length];
}
export function check() {
  // 新しくできたことが あれば 日記に書く
  if (!CH.length) return;
  const N = all().filter(e => e.ok() && !P.pg[e.id]);
  if (!N.length) return;
  for (const e of N) {
    P.pg[e.id] = page();
    P.new++;
    if (!hasPic(e.id))
      shots.push({
        id: e.id,
        t: performance.now() + (e.c === 'game' ? 500 : /^f_(deck|fall|sunset|stars|scope)$/.test(e.id) ? 2200 : 350)
      });
  }
  store();
  const [n, m] = count();
  stamp(N[0].t);
  if (n === m)
    later(5, () => {
      jingle();
      stamp('夏休み、ぜんぶ 書けた！');
    });
}
let st = 0;
function stamp(t) {
  if (noticed()) return; // ほかの お知らせが 出ている ときは、ボタンの 赤い 数字だけ
  const s = $('stamp');
  s.lastElementChild.textContent = t;
  s.classList.remove('on');
  void s.offsetWidth;
  s.classList.add('on');
  sfx('stamp');
  clearTimeout(st);
  st = setTimeout(() => s.classList.remove('on'), 3200);
}
export function photo(k, sec) {
  const id = 'f_' + k;
  if (!hasPic(id)) shots.push({ id, t: performance.now() + sec * 1000, film: 1 });
}
// 絵に する しゅんかん。{id, kind} を 返すと、main.js が いい向きから 写して take() に わたす
export function due() {
  const i = shots.findIndex(s => performance.now() >= s.t);
  if (i < 0) return null;
  const s = shots.splice(i, 1)[0];
  return {
    ...s,
    kind:
      s.film || s.id[0] === 'g' || /^f_(deck|fall|sunset|stars|scope)$/.test(s.id)
        ? 'asis'
        : s.id[0] === 'b' || s.id[0] === 'w'
          ? 'zoo'
          : 'boy'
  };
}
export function take(s, canvas) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 270;
  const g = c.getContext('2d'),
    w = canvas.width,
    h = canvas.height,
    z = s.kind === 'zoo' ? 0.62 : 1,
    k = Math.min(w / 16, h / 9) * z;
  try {
    g.drawImage(canvas, (w - k * 16) / 2, (h - k * 9) / 2, k * 16, k * 9, 0, 0, 480, 270);
  } catch {
    return;
  }
  const go = () => sketch(c, d => putPic(s.id, d), s.face);
  if (s.kind !== 'zoo') {
    go();
    return;
  }
  const m = new Image();
  m.onload = () => {
    g.fillStyle = '#fffbe870';
    g.fillRect(0, 0, 480, 270);
    g.save();
    g.translate(240, 138);
    g.rotate(s.id[0] === 'b' ? -0.06 : 0.03);
    g.shadowColor = '#3a402c88';
    g.shadowBlur = 9;
    g.shadowOffsetY = 7;
    const q = s.id[0] === 'b' ? 372 : 400;
    g.drawImage(m, -q / 2, -q / 3, q, q / 1.5);
    g.restore();
    go();
  };
  m.onerror = go;
  m.src = IMG(s.id.slice(2)); // 虫と魚は、つかまえた ものを 大きく かく
}
export function newDay() {
  P.day = life.day;
  store();
}
const date = d => `8月${dayOf(d)}日（${'金土日月火水木'[dayOf(d) % 7]}）`;
function render() {
  document.querySelectorAll('#tabs button').forEach(b => {
    const c = CH.find(q => q.k === b.dataset.k);
    b.classList.toggle('on', c.k === tab);
    b.lastChild.textContent = `${c.L.filter(e => P.pg[e.id]).length}/${c.L.length}`;
  });
  $('tip').textContent =
    {
      inv: '昼すぎと 夕方に やってくる。待ちきれないときは、空き地の 火の見やぐらの 半鐘を。勝つと 1ページ。',
      game: '右上の ヒントの 矢印が 行き先。銅メダル以上で 1ページ 書ける。',
      bug: 'つかまえると 1ページ。くわしいことは「図鑑」で。',
      fish: 'つると 1ページ。くわしいことは「図鑑」で。'
    }[tab] || '';
  $('tip').hidden = !$('tip').textContent;
  $('cards').replaceChildren(
    ...CH.find(c => c.k === tab).L.map(e => {
      const b = document.createElement('button'),
        pg = P.pg[e.id],
        im = document.createElement('i'),
        t = document.createElement('b'),
        s = document.createElement('small');
      b.className = 'card' + (pg ? '' : ' no');
      if (pg && pic(e.id)) im.style.backgroundImage = `url(${pic(e.id)})`;
      else im.innerHTML = pg ? ICON.book : '<em>？</em>';
      t.textContent = pg ? e.t : '？？？';
      s.textContent = pg ? date(pg.d) + (e.r?.() || '') : e.h;
      b.append(im, t, s);
      if (pg) {
        const h = document.createElement('u'),
          m = e.m?.() || 0;
        if (m) {
          h.className = 'md m' + m;
          h.textContent = MED[m];
        } else h.innerHTML = MARU;
        b.append(h);
        b.addEventListener('click', () => {
          flip(note());
          view(e);
        });
      }
      return b;
    })
  );
}
const MARU =
  '<svg viewBox="0 0 60 60"><path d="M30 24a6 6 0 1 1-6 6c0-7 6-11 12-9s9 9 6 15-11 9-18 6-10-11-7-19 12-12 21-9"/><path d="M30 5c5-3 10 0 10 5 5-1 9 3 8 8 5 1 7 6 4 10 4 3 3 9-1 11 1 5-3 9-8 8-1 5-6 7-10 4-3 4-9 3-11-1-5 1-9-3-8-8-5-1-7-6-4-10-4-3-3-9 1-11-1-5 3-9 8-8 1-5 7-8 11-8z"/></svg>';
function view(e) {
  open = e;
  const pg = P.pg[e.id],
    im = $('pgPic');
  $('pg').hidden = false;
  im.style.backgroundImage = pic(e.id) ? `url(${pic(e.id)})` : '';
  im.innerHTML = pic(e.id) ? '' : ICON.book;
  $('pgDate').textContent = `${date(pg.d).replace(/\d/g, c => String.fromCharCode(c.charCodeAt(0) + 65248))}　${pg.w}`;
  $('pgTitle').textContent = e.t;
  $('pgText').textContent = e.x;
  $('pgRec').textContent = e.r?.().trim() || '';
  $('pgSen').textContent = e.s || '';
  $('pgSen').hidden = !e.s;
  $('pgr').scrollLeft = 0;
  $('pgMaru').innerHTML = MARU;
}
const note = () => document.querySelector('#book .note');
export function show(v) {
  if (!v && !$('book').hidden) closeBook('nikki', note(), $('bookBtn'));
  $('book').hidden = !v;
  $('pg').hidden = true;
  if (v) {
    P.new = 0;
    store();
    count();
    render();
    openBook('nikki', note(), $('bookBtn'));
  }
  onSnap(v);
}
export const onShow = f => {
  onSnap = f;
};
