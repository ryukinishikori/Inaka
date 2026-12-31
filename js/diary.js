// 絵日記。できたことが1ページずつ増えていく（＝実績）
import { SPOTS, isFound } from './memories.js';
import { BUGS } from './bugs.js';
import { KIND, ORDER } from './kinds.js';
import { sfx, jingle } from './audio.js';
import { time, weather } from './daynight.js';
import { ICON } from './ui.js';

const $ = id => document.getElementById(id), KEY = 'natsu-diary';
let P = {}; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o && typeof o === 'object') P = o; } catch { /* こわれた記録は無視 */ }
P.pg ||= {}; P.day ||= 1; P.img ||= {}; P.new ||= 0;
const store = () => { for (let i = 0; i < 4; i++) try { localStorage.setItem(KEY, JSON.stringify(P)); return; } catch { const k = Object.keys(P.img)[0]; if (!k) return; delete P.img[k]; } };   // いっぱいなら古い写真から消す
const FUN = {      // [題, まだのときの手がかり, 日記の文]
  bell: ['半鐘を ならした', '火の見やぐらの 下で', '思いきり たたいたら、村じゅうの 人が 顔を出した。大人は だれも あわてない。'],
  dive: ['橋から とびこんだ', '赤い橋の らんかんの むこう', '足が ふるえたけど、とんだ。水の中は 音がなくて、泡が きらきらしていた。'], stone: ['水切り', '橋から 少し西の 川原で', '平たい石を さがすのが、もう半分 あそびだ。'], seed: ['すいかの種とばし', 'おばあちゃんちの えんがわ（昼）', 'ぼくの種が、いちばん 遠くまで とんだ。と 思う。'], swing: ['ブランコ', '高台の ひろば', 'こぐと、足の先が 空に入る。'], bike: ['自転車', 'バス停の そばに とめてある', '坂道を いっきに 下った。シャツが 帆みたいに ふくらんだ。'], pump: ['井戸水', 'おばあちゃんちの 庭', 'つめたすぎて、手が じーんと 歌った。'], ramune: ['じはんき', '光る箱を さがそう', 'どれに するか、いつも 3分は なやむ。'], kuji: ['くじびき', '駄菓子屋の 店先', 'はずれでも、紙を めくるときが いちばん 楽しい。'], shrine: ['おまいり', '長い石段の いちばん上', '「夏休みが のびますように」と お願いした。'], senko: ['線香花火', '夜の えんがわ', 'だれも しゃべらないで、火の玉を 見ていた。'], hanabi: ['花火大会', '夜8時すぎ、南の空', '音が あとから おなかに とどいた。'], rain: ['夕立', '午後、空が くらくなったら', 'びしょぬれになって、わらった。'], jizo: ['おじぞうさん', '西の森の きわ', '石なのに、すこし あたたかかった。'], rest: ['ひとやすみ', 'バス停の ベンチ', '雲が 山を こえるまで、ずっと 見ていた。'], talk: ['村の人', 'だれかに 話しかけよう', 'みんな ぼくの名前を もう 知っていた。'], eat: ['冷やし中華', '食堂の のれん', 'きゅうりが、しゃきしゃき いった。'], ice: ['ソフトクリーム', 'ガソリンスタンドの 前', 'なぜか、ここのが 日本一 おいしい。'], air: ['空気まんたん', '自転車で スタンドへ', 'タイヤが 新しくなったみたいに 走った。'], tomato: ['朝どれトマト', '東の 直売所', '青いにおいと、太陽の 味。'], phone: ['公衆電話', '駄菓子屋の となり', '10円玉が 落ちる音が、なんだか 大人だった。'], post: ['手紙', '赤い ポスト', 'おかあさんへ。ぼくは 元気です。村も 元気です。'], view: ['てっぺんの けしき', '北東の 丘を、ぐるぐる のぼる', '村が ぜんぶ、手のひらに のりそうだった。']
};
const WHERE = { tree: '木の みきを よく見て', air: '空を とんでいる', ground: '草むらの 中' }, LINE = {
  giant: '百をこえる巨人が 来た。空が まっ赤で、ぼくは ひざが ふるえた。げんさんは「来週は 静かに」と 言った。', alien: '空が 円盤で いっぱいに なった。役場の ゆみさんが「受付は 終了しました」と 言ったら、帰っていった。', kaiju: '山より 大きい 怪獣だった。鎖を かけて、みんなで 引いた。足あとは ため池に なるらしい。', hornet: '黒い雲だと 思ったら、ぜんぶ ハチだった。蚊取り線香は、大きいほど きく。', mecha: '鉄の足音で 地面が ゆれた。ケンさんは 電気を 一回 ながしただけで、部品を ひろって 帰った。', dokuro: '昼なのに 夜に なった。がいこつの 行列に、みんなで 太鼓を たたいた。こわいのに、すこし お祭りみたいだった。', meteor: '空ぜんぶが 岩に なった。田中の おっちゃんが 打ちかえした。流れ星に なった。', orochi: '首が 八つ、雷と いっしょに 来た。甘酒を のんで、ぐうぐう ねむった。', tako: '山より 長い足だった。おっちゃんが 釣りざおで 釣った。夕ごはんは たこ焼きだった。', shadow: '太陽が なくなって、まっくらに なった。みんなの 灯りを 集めたら、朝が 来た。'
};
const TEASE = { giant: '空が 赤くなり、地面が 鳴る日', alien: '空が みどりに 光る日', kaiju: '鳥が いっせいに 逃げた日', hornet: 'セミが ぴたりと だまった日', mecha: '電柱の 灯りが 消えた日', dokuro: '昼なのに 星が 出た日', meteor: '太陽が ふたつに 見えた日', orochi: '川が さかさに 流れた日', tako: '田んぼの水が 引いた日', shadow: '太陽が 食べられた日' };
let CH = [], open = null, tab = 'inv', log, FISH, shots = [], onSnap = () => {};
export function initDiary(play) {
  log = play.log; FISH = play.FISH; const rec = { stone: v => `　さいこう ${v}回`, seed: v => `　さいこう ${v.toFixed(2)}m`, swing: v => `　さいこう ${v}度` };
  CH = [
    { k: 'inv', t: '襲来', L: ORDER.map(k => ({ id: 'f_' + k, t: KIND[k].name, h: TEASE[k], x: LINE[k], ok: () => log.fun[k], big: 1 })) },
    { k: 'fun', t: 'あそび', L: Object.entries(FUN).map(([k, [t, h, x]]) => ({ id: 'f_' + k, t, h, x, ok: () => log.fun[k], r: () => log.best[k] && rec[k] ? rec[k](log.best[k]) : '' })) },
    { k: 'mem', t: '思い出', L: SPOTS.map(s => ({ id: 'm_' + s.id, t: s.name, h: s.hint, x: s.text.replace('\n', ''), ok: () => isFound(s.id) })) },
    { k: 'bug', t: '虫', L: Object.entries(BUGS).map(([k, b]) => ({ id: 'b_' + k, t: b.name, h: WHERE[b.where], x: b.note, ok: () => log.bugs[k], r: () => `　${log.bugs[k]}ひき` })) },
    { k: 'fish', t: '魚', L: Object.entries(FISH).map(([k, f]) => ({ id: 'w_' + k, t: f.name, h: k === 'zari' ? '田んぼの わきの 用水路' : k === 'namazu' ? '夜の 川' : '川の どこか', x: k === 'boot' ? 'だれの 長ぐつだろう。もう かたほうも 川に いるのかな。' : '手の中で、ぶるんと はねた。川に かえすと、すぐ 見えなくなった。', ok: () => log.fish[k], r: () => `　${log.fish[k][1]}cm` })) }
  ];
  let first = !Object.keys(P.pg).length; for (const e of all()) if (e.ok() && !P.pg[e.id]) P.pg[e.id] = first ? { d: P.day, w: 'はれ' } : page();   // 前の版の記録もページにする
  store(); count(); play.setOnLog(check); $('closeBtn').addEventListener('click', () => show(false)); $('pgBack').addEventListener('click', () => { sfx('page'); $('pg').hidden = true; }); for (const [id, d] of [['pgPrev', -1], ['pgNext', 1]]) $(id).addEventListener('click', () => { const L = all().filter(e => P.pg[e.id]), i = L.indexOf(open); sfx('page'); view(L[(i + d + L.length) % L.length]); });
  $('tabs').replaceChildren(...CH.map(c => { const b = document.createElement('button'); b.dataset.k = c.k; b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = c.t; b.addEventListener('click', () => { tab = c.k; sfx('page'); render(); $('page').scrollTop = 0; }); return b; }));
}
const all = () => CH.flatMap(c => c.L), page = () => ({ d: P.day, w: weather.rain > .4 ? 'ゆうだち' : time.hour > 19 || time.hour < 5 ? 'ほしぞら' : 'はれ' });
function count() { const L = all(), n = L.filter(e => P.pg[e.id]).length; $('count').textContent = P.new || ''; $('count').hidden = !P.new; $('total').textContent = `${n} / ${L.length}`; $('totalIn').style.width = n / L.length * 100 + '%'; return [n, L.length]; }
export function check() {                                 // 新しくできたことが あれば 日記に書く
  if (!CH.length) return; const N = all().filter(e => e.ok() && !P.pg[e.id]); if (!N.length) return; for (const e of N) { P.pg[e.id] = page(); P.new++; if (!P.img[e.id]) shots.push({ id: e.id, t: performance.now() + 350 }); } store(); const [n, m] = count(); stamp(N[0].t); if (n === m) setTimeout(() => { jingle(); stamp('夏休み、ぜんぶ 書けた！'); }, 5000);
}
let st = 0; function stamp(t) { const s = $('stamp'); s.lastElementChild.textContent = t; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); sfx('stamp'); clearTimeout(st); st = setTimeout(() => s.classList.remove('on'), 3200); }
export function photo(k, sec) { const id = 'f_' + k; if (!P.img[id]) shots.push({ id, t: performance.now() + sec * 1000 }); }
const cv = document.createElement('canvas'); cv.width = 256; cv.height = 144;
export function snap(canvas) {                          // 描いた直後によぶ
  const i = shots.findIndex(s => performance.now() >= s.t); if (i < 0) return; const { id } = shots.splice(i, 1)[0]; const g = cv.getContext('2d'), w = canvas.width, h = canvas.height, k = Math.min(w / 16, h / 9); g.drawImage(canvas, (w - k * 16) / 2, (h - k * 9) / 2, k * 16, k * 9, 0, 0, 256, 144); try { P.img[id] = cv.toDataURL('image/jpeg', .62); store(); } catch { /* 写真なしでもよい */ }
}
export function newDay() { P.day++; store(); }
const date = d => { const n = 31 + d, m = n > 62 ? 9 : 8; return `${m}月${(n - (m === 9 ? 62 : 31))}日`; };
function render() {
  document.querySelectorAll('#tabs button').forEach(b => { const c = CH.find(q => q.k === b.dataset.k); b.classList.toggle('on', c.k === tab); b.lastChild.textContent = `${c.L.filter(e => P.pg[e.id]).length}/${c.L.length}`; });
  $('tip').textContent = tab === 'inv' ? '昼すぎと 夕方に やってくる。待ちきれないときは、火の見やぐらの 半鐘を。' : ''; $('tip').hidden = tab !== 'inv';
  $('cards').replaceChildren(...CH.find(c => c.k === tab).L.map(e => {
    const b = document.createElement('button'), pg = P.pg[e.id], pic = document.createElement('i'), t = document.createElement('b'), s = document.createElement('small'); b.className = 'card' + (pg ? '' : ' no'); if (pg && P.img[e.id]) pic.style.backgroundImage = `url(${P.img[e.id]})`; else pic.innerHTML = pg ? ICON.book : '<em>？</em>'; t.textContent = pg ? e.t : '？？？'; s.textContent = pg ? date(pg.d) + (e.r?.() || '') : e.h; b.append(pic, t, s); if (pg) { const h = document.createElement('u'); h.innerHTML = MARU; b.append(h); b.addEventListener('click', () => { sfx('page'); view(e); }); } return b;
  }));
}
const MARU = '<svg viewBox="0 0 60 60"><path d="M30 24a6 6 0 1 1-6 6c0-7 6-11 12-9s9 9 6 15-11 9-18 6-10-11-7-19 12-12 21-9"/><path d="M30 5c5-3 10 0 10 5 5-1 9 3 8 8 5 1 7 6 4 10 4 3 3 9-1 11 1 5-3 9-8 8-1 5-6 7-10 4-3 4-9 3-11-1-5 1-9-3-8-8-5-1-7-6-4-10-4-3-3-9 1-11-1-5 3-9 8-8 1-5 7-8 11-8z"/></svg>';
function view(e) {
  open = e; const pg = P.pg[e.id], im = $('pgPic'); $('pg').hidden = false; im.style.backgroundImage = P.img[e.id] ? `url(${P.img[e.id]})` : ''; im.innerHTML = P.img[e.id] ? '' : ICON.book; $('pgDate').textContent = `${date(pg.d).replace(/\d/g, c => String.fromCharCode(c.charCodeAt(0) + 65248))}　${pg.w}`; $('pgTitle').textContent = e.t; $('pgText').textContent = e.x + (e.r?.() ? '\n' + e.r().trim() : ''); $('pgMaru').innerHTML = MARU;
}
export function show(v) { $('book').hidden = !v; $('pg').hidden = true; if (v) { P.new = 0; store(); count(); render(); sfx('page'); } onSnap(v); }
export const onShow = f => { onSnap = f; };
