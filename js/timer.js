// ゲームの中の 時間で うごく タイマー。
// ブラウザの setTimeout は、メニューや 絵日記を ひらいている あいだも 進んでしまう。
// こちらは ゲームが 止まっている あいだ いっしょに 止まる。main.js の tick が 毎コマ stepTimers を よぶ
let list = [];
export const later = (sec, f) => {
  const t = { left: sec, f, every: 0 };
  list.push(t);
  return t;
};
export const every = (sec, f) => {
  const t = { left: sec, f, every: sec };
  list.push(t);
  return t;
};
export const stop = t => {
  list = list.filter(q => q !== t);
};
export const stepTimers = dt => {
  for (const t of list) t.left -= dt;
  for (const t of [...list]) {
    if (t.left > 0 || !list.includes(t)) continue; // 先に うごいた タイマーが、これを 止めた かも
    if (t.every) t.left += t.every;
    else stop(t);
    t.f();
  }
};
