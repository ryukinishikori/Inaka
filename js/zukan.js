// 昆虫図鑑・魚図鑑。つかまえて「登録」すると、絵と 説明が うまっていく
import { LS, earn } from './store.js';
import { BUGS } from './bugs.js';
import { FISH } from './asobi.js';
import { HITO } from './mura.js';
import { openWin, drawWin, el, btn } from './win.js';
import { IMG, give, ITEMS } from './bag.js';
import { sfx, jingle } from './audio.js';
const KEY = 'natsu-zukan',
  T = { bug: BUGS, fish: FISH, hito: HITO },
  Z = LS.get(KEY, {});
for (const k of ['bug', 'fish', 'hito']) {
  const o = Z[k] && typeof Z[k] === 'object' ? Z[k] : {};
  Z[k] = {};
  for (const q in o) if (T[k][q] && Number.isFinite(o[q].max)) Z[k][q] = o[q];
}
Z.got = Array.isArray(Z.got) ? Z.got : [];
const save = () => LS.set(KEY, Z);
export const zuk = Z,
  KINDS = { bug: Object.keys(BUGS).length, fish: Object.keys(FISH).length, hito: Object.keys(HITO).length },
  of = (kind, k) => T[kind][k];
export const regN = k => Object.values(Z[k]).filter(q => q.reg).length,
  isReg = (kind, k) => !!Z[kind][k]?.reg,
  size = d =>
    Math.round(
      (d.cm[0] +
        (d.cm[1] - d.cm[0]) *
          Math.min(1, Math.max(0, ((Math.random() + Math.random() + Math.random()) / 3) * 1.5 - 0.25))) *
        10
    ) / 10;
export function migrate(log, day) {
  for (const k in log.bugs)
    if (BUGS[k] && !Z.bug[k]) {
      const c = size(BUGS[k]);
      Z.bug[k] = { c: log.bugs[k], max: c, d: day, reg: 1 };
    }
  for (const k in log.fish)
    if (FISH[k] && !Z.fish[k]) Z.fish[k] = { c: log.fish[k][0], max: log.fish[k][1], d: day, reg: 1 };
  save();
}
// つかまえた。{first:はじめて best:記録こうしん}
export function caught(kind, k, cm, day) {
  const q = (Z[kind][k] ||= { c: 0, max: 0, d: day }),
    best = q.c > 0 && cm > q.max,
    first = !q.reg;
  q.c++;
  q.max = Math.max(q.max, cm);
  save();
  return { first, best, n: q.c };
}
const GIFT = {
  5: ['おこづかい 500円', () => earn(500)],
  10: ['からあげ弁当 2こ', () => give('bento', 2)],
  16: [
    'きずぐすり 2こ と 1000円',
    () => {
      give('kusuri', 2);
      earn(1000);
    }
  ],
  24: ['おこづかい 3000円', () => earn(3000)],
  32: ['おこづかい 5000円', () => earn(5000)],
  42: ['おこづかい 8000円', () => earn(8000)],
  55: ['生きものはかせの 賞状と 20000円', () => earn(20000)],
  70: ['おこづかい 30000円', () => earn(30000)],
  85: ['世界で ひとりの 大はかせの 賞状と 50000円', () => earn(50000)]
};
// 村人図鑑の ごほうび（人数）
const GIFT2 = { 5: 1000, 12: 5000, 20: 10000, [Object.keys(HITO).length]: 30000 };
export function register(kind, k) {
  const q = Z[kind][k];
  if (!q || q.reg) return null;
  q.reg = 1;
  save();
  if (kind === 'hito') {
    const n = regN('hito'),
      y = GIFT2[n];
    if (!y || Z.got.includes('h' + n)) return '';
    Z.got.push('h' + n);
    save();
    earn(y);
    jingle();
    return `${n}人 つかまえた。なぜか おこづかい ${y.toLocaleString()}円。`;
  }
  const n = regN('bug') + regN('fish'),
    g = GIFT[n];
  if (g && !Z.got.includes(n)) {
    Z.got.push(n);
    save();
    g[1]();
    jingle();
    return `${n}しゅるい 登録の おいわい！　${g[0]}を もらった。`;
  }
  return '';
}
export const tall = f => (f.cm[0] ? `${f.cm[0]}cm` : '測らせて くれない');
export const rare = r => '●'.repeat(r) + '○'.repeat(5 - r);
let sel = { bug: null, fish: null, hito: null };
const pic = (k, cls) => {
  const i = el('i', 'zp ' + cls);
  i.style.backgroundImage = `url(${IMG(HITO[k] ? 'p_' + k : k)})`;
  return i;
};
export function openZukan(tab = 'bug', k = null) {
  if (k) sel[tab] = k;
  const W = {
    title: '生きもの図鑑',
    cls: 'zukw',
    book: 'zukan',
    from: 'zukBtn',
    tab,
    sub: () => {
      if (W.tab === 'hito') return 'うしろから そっと あみを ふると つかまる';
      const n = regN('bug') + regN('fish'),
        a = Object.keys(GIFT)
          .map(Number)
          .find(q => q > n);
      return a ? `あと ${a - n}しゅるいで ごほうび` : 'ぜんぶ 登録した！';
    },
    tabs: [
      { k: 'bug', t: '虫', n: () => `${regN('bug')}/${KINDS.bug}`, draw: e => page(e, 'bug') },
      { k: 'fish', t: '魚・水べ', n: () => `${regN('fish')}/${KINDS.fish}`, draw: e => page(e, 'fish') },
      { k: 'hito', t: '村人', n: () => `${regN('hito')}/${KINDS.hito}`, draw: e => page(e, 'hito') }
    ]
  };
  openWin(W);
}
function page(root, kind) {
  const L = Object.keys(T[kind]),
    g = el('div', 'grid'),
    d = el('div', 'det');
  root.append(g, d);
  if (!sel[kind]) sel[kind] = L.find(k => isReg(kind, k)) || L[0];
  g.append(
    ...L.map((k, i) => {
      const q = Z[kind][k],
        r = q?.reg,
        b = btn(
          '',
          () => {
            sel[kind] = k;
            sfx('blip', 1.4);
            drawWin();
          },
          'cell' + (r ? '' : ' no') + (k === sel[kind] ? ' on' : '')
        );
      b.append(pic(k, r ? '' : 'sil'), el('small', '', r ? T[kind][k].name : `No.${i + 1}`));
      return b;
    })
  );
  const k = sel[kind],
    f = T[kind][k],
    q = Z[kind][k],
    r = q?.reg,
    no = L.indexOf(k) + 1;
  d.append(
    el('small', 'no', `No.${String(no).padStart(2, '0')}　めずらしさ ${rare(f.r)}`),
    pic(k, 'big' + (r ? '' : ' sil')),
    el('h3', '', r ? f.name : '？？？')
  );
  const tb = el('dl');
  for (const [a, b] of [
    ['いる場所', f.at],
    ['時間', f.hour],
    f.man ? ['身長', r ? tall(f) : '？'] : ['大きさ', r ? `${f.cm[0]}〜${f.cm[1]}cm` : '？'],
    ...(r && f.man
      ? [
          ['つかまえた', f.cm[0] ? `${q.c}回　／　${q.c}回 にがした` : '0回'],
          ['はじめて', `${q.d}日目`]
        ]
      : r
        ? [
            [
              'ぼくの記録',
              `${q.max}cm${q.max >= f.cm[0] + (f.cm[1] - f.cm[0]) * 0.85 && f.cm[1] > f.cm[0] ? '　特大！' : ''}　／　${q.c}ひき`
            ],
            ['はじめて', `${q.d}日目`]
          ]
        : [])
  ])
    tb.append(el('dt', '', a), el('dd', '', b));
  d.append(
    tb,
    el(
      'p',
      '',
      r
        ? f.note
        : q
          ? 'まだ 登録していない。もう一度 つかまえて 登録しよう。'
          : f.man
            ? 'まだ つかまえて いない。相手に 見つからない ように、うしろから 近づこう。'
            : 'まだ 見つけていない。場所と 時間を たよりに さがそう。'
    )
  );
}
void ITEMS;
