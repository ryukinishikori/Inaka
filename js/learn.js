// 「もう おぼえた」ことは、2どと 文で 説明しない。何回 見せたかを おぼえておく
import { LS } from './store.js';
const KEY = 'natsu-learn',
  N = LS.get(KEY, {});
let dirty = 0;
const put = () => {
  clearTimeout(dirty);
  dirty = setTimeout(() => LS.set(KEY, N), 400);
};
// はじめの n 回だけ true（よぶたびに 1回と かぞえる）
export function once(k, n = 1) {
  const c = N[k] || 0;
  if (c >= n) return false;
  N[k] = c + 1;
  put();
  return true;
}
export const knows = (k, n = 1) => (N[k] || 0) >= n;
export const forget = () => {
  for (const k in N) delete N[k];
  LS.set(KEY, N);
};
