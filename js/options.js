// せってい：戦いの むずかしさ・襲来の 回数・音の 大きさ・左きき・ボタンの 大きさ・ふりがな
import { LS } from './store.js';
export const DEF = { lv: 1, raid: 1, bgm: 0.8, se: 1, left: 0, size: 1, ruby: 1, calm: 0 };
const s = LS.get('natsu-opt', {}),
  o = {},
  subs = [];
for (const k in DEF) o[k] = Number.isFinite(s[k]) ? s[k] : DEF[k];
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
export const lv = () => LEVEL[o.lv] || LEVEL[1];
