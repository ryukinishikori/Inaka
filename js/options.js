// せってい。かえると onOpt に 登録した ところへ すぐ 伝わる
//   lv 戦いの むずかしさ 0〜2　raid 襲来の 回数 0=なし 1=1日1回 2=2日に1回　bgm・se 音の 大きさ 0〜1
//   left 左きき　size ボタンの 大きさ 0〜3　ruby ふりがな 0=なし 1=むずかしい 字だけ 2=ぜんぶ　calm ゆれと 光を おさえる
//   semi セミの 声 0=なし 1=ときどき 遠くで 2=にぎやか
import { LS } from './store.js';
export const DEF = { lv: 1, raid: 1, bgm: 0.8, se: 0.8, left: 0, size: 1, ruby: 1, calm: 0, semi: 1 };
const s = LS.get('natsu-opt', {}),
  o = {},
  subs = [];
for (const k in DEF) o[k] = Number.isFinite(s[k]) ? s[k] : DEF[k];
// 前の版の「BGM：オフ」を 引きつぐ
try {
  if (s.bgm === undefined && localStorage.getItem('natsu-bgm') === '0') o.bgm = 0;
} catch {
  /* 読めなくても よい */
}
export const opt = k => o[k];
export const setOpt = (k, v) => {
  o[k] = v;
  LS.set('natsu-opt', o);
  for (const f of subs) f(k, v);
};
export const onOpt = f => {
  subs.push(f);
  for (const k in o) f(k, o[k]);
};
// むずかしさ：hurt=くらう いたさ drain=村の まもりの へりかた tell=予告の 長さ keep=くらっても 親玉が ひるむ pay=お礼
export const LEVEL = [
  { t: 'やさしい', hurt: 0.5, drain: 0.45, tell: 1.3, keep: true, pay: 0.8 },
  { t: 'ふつう', hurt: 1, drain: 1, tell: 1, keep: false, pay: 1 },
  { t: 'むずかしい', hurt: 1.35, drain: 1.3, tell: 0.88, keep: false, pay: 1.4 }
];
// 左ききの ときは、文の 中の「左・右」を 入れかえる
const SWAP = { 左がわ: '右がわ', 右がわ: '左がわ', 右下: '左下', 左下: '右下' };
export const side = s => (o.left ? s.replace(/左がわ|右がわ|右下|左下/g, k => SWAP[k]) : s);
export const lv = () => LEVEL[o.lv] || LEVEL[1];
// 手に つたわる ふるえ（対応している スマホだけ）
export const buzz = ms => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* 対応していない */
  }
};
