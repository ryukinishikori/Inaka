// もちもの：食べもの・道具・虫かご・クーラーボックス。買ったもの、つかまえたものは ここに 入る
import { LS, heal, eat, earn, life, MAXHP } from './store.js';
import { BUGS } from './bugs.js';
import { FISH } from './asobi.js';
import { openWin, drawWin, closeWin, el, btn } from './win.js';
import { sfx } from './audio.js';
import { drawLook } from './osyare.js';
import { BUKI, ORDER, owns, arm, equip } from './buki.js';
export const IMG = k => `assets/zoo/${k}.webp`,
  MAX = 9,
  ROOM = 24;
// hp=体力 food=おなか
export const ITEMS = {
  onigiri: { n: 'おにぎり', hp: 25, food: 20, t: 'しゃけだった。', d: '三角の はしから 食べるのが、ぼくの 流ぎ。' },
  bento: {
    n: 'からあげ弁当',
    hp: 60,
    food: 60,
    t: 'おなかが、ずっしり。',
    d: 'からあげが 5こ。最後の 1こは、だいじに とっておく。'
  },
  korokke: {
    n: 'コロッケ',
    hp: 20,
    food: 16,
    t: 'あつあつ、さくさく。',
    d: 'スーパーひなたの 名物。ソースは かけない派。'
  },
  suika: { n: 'すいか', hp: 40, food: 30, t: '切って そのまま がぶり。', d: 'たたくと「ぽんぽん」と いい音が する。' },
  yakizakana: {
    n: '焼き魚',
    hp: 45,
    food: 40,
    t: '自分で つった 魚は、とくべつに うまい。',
    d: 'クーラーの 魚を、うちの 台所で 焼いたもの。'
  },
  ramune: {
    n: 'ラムネ',
    hp: 15,
    food: 4,
    pow: 0.25,
    t: 'しゅわしゅわ。ビー玉が からん。',
    d: '戦いの ときに 飲むと、必殺の 力が たまる。'
  },
  mugicha: { n: '麦茶', hp: 8, food: 3, t: 'ごくごく。夏の 味。', d: 'まずは 水分。だいじ。' },
  kusuri: {
    n: 'きずぐすり',
    hp: 999,
    food: 0,
    t: 'しみる！　……けど、もう いたくない。',
    d: '体力が ぜんぶ もどる。ここぞ というときに。'
  },
  hana: { n: 'お花', t: '', d: 'お墓まいりの とき、自動で そなえる。' }
};
const TOOLS = [
  ['net', '虫あみ', 'いつでも ボタン一つで ふれる。虫が 近くに いると、ボタンが「つかまえる！」に かわる。'],
  ['rod', 'つりざお', '川や 池の 水ぎわに 行くと、つりが できる。'],
  ['cage', '虫かご', `虫が ${ROOM}ひきまで 入る。`],
  ['cooler', 'クーラーボックス', `魚が ${ROOM}ひきまで 入る。`]
];
const s = LS.get('natsu-bag', {}),
  ok = (L, T) =>
    (Array.isArray(L) ? L : [])
      .filter(q => q && T[q.k] && Number.isFinite(q.cm))
      .slice(0, ROOM)
      .map(q => ({ k: q.k, cm: q.cm }));
export const bag = { n: {}, bugs: ok(s.bugs, BUGS), fish: ok(s.fish, FISH) };
for (const k in ITEMS) {
  const v = Number(s.n?.[k]);
  if (v > 0) bag.n[k] = Math.min(MAX, Math.floor(v));
}
const first = !s.n;
if (first) {
  bag.n.onigiri = 2;
  bag.n.mugicha = 1;
}
export const saveBag = () => LS.set('natsu-bag', bag);
export const have = k => bag.n[k] || 0,
  give = (k, c = 1) => {
    const a = Math.min(MAX, have(k) + c),
      g = a - have(k);
    bag.n[k] = a;
    saveBag();
    return g;
  },
  take = k => {
    if (!have(k)) return false;
    bag.n[k]--;
    saveBag();
    return true;
  };
export const keep = (kind, k, cm) => {
  const L = kind === 'bug' ? bag.bugs : bag.fish;
  if ((kind === 'bug' ? BUGS : FISH)[k].no) return true; // 見たら はなす 生きもの
  if (L.length >= ROOM) return false;
  L.push({ k, cm });
  saveBag();
  return true;
};
// 戦いの とき、ボタン一つで つかう もの（へっている ぶんに ちょうどいいもの）
export const quick = () => {
  const need = MAXHP - life.hp,
    L = Object.keys(ITEMS).filter(k => have(k) && ITEMS[k].hp);
  return L.sort((a, b) => score(ITEMS[a].hp, need) - score(ITEMS[b].hp, need))[0] || null;
};
const score = (h, n) => (h >= n ? (h > 900 ? 300 : h - n) + 10 : n - h);
let use = () => {},
  api = {};
export const initBag = a => {
  api = a;
  use = a.use;
};
export function consume(k) {
  const d = ITEMS[k];
  if (!d?.hp || !take(k)) return false;
  heal(d.hp);
  eat(d.food);
  if (d.pow) api.power?.(d.pow);
  return true;
}
export const price = (kind, q) => {
  const d = (kind === 'bug' ? BUGS : FISH)[q.k],
    t = d.cm[1] - d.cm[0];
  return Math.round((d.yen * (0.7 + 0.8 * (t ? (q.cm - d.cm[0]) / t : 0))) / 5) * 5;
};

let pick = null,
  sell = null;
const pic = (k, cls = '') => {
  const i = el('i', 'zp ' + cls);
  i.style.backgroundImage = `url(${IMG(k)})`;
  return i;
};
export function openBag(tab = 'item', mode = null) {
  sell = mode;
  pick = null;
  openWin({
    title: mode ? (mode === 'bug' ? 'おばちゃんに 虫を ゆずる' : '魚を 買いとって もらう') : 'もちもの',
    cls: 'bagw',
    tab,
    sub: () => `さいふ ${life.yen.toLocaleString()}円`,
    close: () => {
      sell = null;
    },
    tabs: [
      { k: 'item', t: 'たべもの', n: () => Object.values(bag.n).reduce((a, b) => a + b, 0), draw: items },
      { k: 'bug', t: '虫かご', n: () => `${bag.bugs.length}/${ROOM}`, draw: e => live(e, 'bug') },
      { k: 'fish', t: 'クーラー', n: () => `${bag.fish.length}/${ROOM}`, draw: e => live(e, 'fish') },
      { k: 'buki', t: '武器', draw: wepons },
      { k: 'tool', t: 'どうぐ', draw: tools },
      { k: 'look', t: 'おしゃれ', draw: drawLook }
    ].filter(t => !mode || t.k === mode)
  });
}
function two(root) {
  const g = el('div', 'grid'),
    d = el('div', 'det');
  root.append(g, d);
  return [g, d];
}
const cell = (k, n, on, f, cls = '') => {
  const b = btn('', f, 'cell ' + cls + (on ? ' on' : ''));
  b.append(pic(k));
  if (n !== '') b.append(el('small', '', n));
  return b;
};
function items(root) {
  const L = Object.keys(ITEMS).filter(have),
    [g, d] = two(root);
  if (!L.includes(pick)) pick = L[0] || null;
  if (!L.length) {
    g.append(el('p', 'none', 'からっぽ。コンビニや スーパーで 買いものを しよう。'));
    return;
  }
  g.append(
    ...L.map(k =>
      cell('i_' + k, '×' + have(k), k === pick, () => {
        pick = k;
        sfx('blip', 1.4);
        drawWin();
      })
    )
  );
  const k = pick,
    q = ITEMS[k];
  d.append(pic('i_' + k, 'big'), el('h3', '', q.n), el('p', '', q.d));
  if (q.hp)
    d.append(
      el(
        'p',
        'ef',
        `体力 ＋${q.hp > 900 ? 'ぜんぶ' : q.hp}${q.food ? `　おなか ＋${q.food}` : ''}${q.pow ? '　必殺 ＋' + q.pow * 100 + '%' : ''}`
      ),
      btn(
        /ramune|mugicha/.test(k) ? 'のむ' : k === 'kusuri' ? 'つかう' : 'たべる',
        () => {
          closeWin();
          use(k);
        },
        'go'
      )
    );
}
function live(root, kind) {
  const L = kind === 'bug' ? bag.bugs : bag.fish,
    T = kind === 'bug' ? BUGS : FISH,
    [g, d] = two(root);
  if (!L.length) {
    g.append(
      el(
        'p',
        'none',
        kind === 'bug'
          ? '虫かごは からっぽ。木の みきや 草むらを さがしてみよう。'
          : 'クーラーは からっぽ。川や 池の 水ぎわで つりを しよう。'
      )
    );
    return;
  }
  if (!L.includes(pick)) pick = L[0];
  g.append(
    ...L.map(q =>
      cell(q.k, q.cm + 'cm', q === pick, () => {
        pick = q;
        sfx('blip', 1.4);
        drawWin();
      })
    )
  );
  const q = pick,
    f = T[q.k],
    out = () => {
      L.splice(L.indexOf(q), 1);
      pick = null;
      saveBag();
    };
  d.append(pic(q.k, 'big'), el('h3', '', f.name), el('p', 'ef', `大きさ ${q.cm}cm`));
  const row = el('div', 'row');
  d.append(row);
  if (sell) {
    const y = price(kind, q);
    row.append(
      btn(
        y ? `${y}円で うる` : 'これは 売れない',
        () => {
          if (!y) return;
          out();
          earn(y);
          sfx('yen');
          drawWin();
        },
        y ? 'go' : 'off'
      )
    );
    const all = L.reduce((a, b) => a + price(kind, b), 0);
    if (L.length > 1)
      row.append(
        btn(`ぜんぶ うる（${all}円）`, () => {
          for (let i = L.length - 1; i >= 0; i--) if (price(kind, L[i])) L.splice(i, 1);
          pick = null;
          saveBag();
          earn(all);
          sfx('yen');
          drawWin();
        })
      );
  } else
    row.append(
      btn('ずかんで 見る', () => api.zukan(kind, q.k), 'go'),
      btn('にがす', () => {
        out();
        sfx(kind === 'bug' ? 'swish' : 'splash');
        drawWin();
      })
    );
  if (!sell)
    d.append(
      el(
        'p',
        'sm',
        kind === 'bug'
          ? '駄菓子屋の おばちゃんが、買いとってくれる。'
          : 'スーパーで 売れる。うちの 台所で 焼くことも できる。'
      )
    );
}
// 武器：もっている ものから えらぶ
function wepons(root) {
  const g = el('div', 'tools');
  root.append(g);
  for (const k of ORDER.filter(owns)) {
    const q = BUKI[k],
      now = arm() === q,
      r = el('div', 'tool wep' + (now ? ' on' : '')),
      t = el('div');
    t.append(el('h3', '', q.n), el('p', '', q.d));
    r.append(
      t,
      btn(
        now ? 'もっている' : 'もつ',
        () => {
          if (now) return;
          equip(k);
          sfx('ok');
          drawWin();
        },
        now ? 'off' : 'go'
      )
    );
    g.append(r);
  }
  if (!life.buki.have.length) g.append(el('p', 'none', 'ほかの 武器は、町はずれの「日向組」で 買える。'));
}
function tools(root) {
  const g = el('div', 'tools');
  root.append(g);
  g.append(
    ...TOOLS.map(([k, n, t]) => {
      const r = el('div', 'tool');
      r.append(pic('i_' + k));
      const q = el('div');
      q.append(el('h3', '', n), el('p', '', t));
      r.append(q);
      return r;
    })
  );
}
