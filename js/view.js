import { onOpt } from './options.js';
// いつも横画面で遊べるようにする。たて持ちのときは画面全体を90度まわして描く
export const view = { w: 1, h: 1, rot: false };
const app = document.getElementById('app'),
  subs = [];
export const onLayout = f => {
  subs.push(f);
  f();
};
export function layout() {
  const W = innerWidth,
    H = innerHeight;
  view.rot = H > W;
  view.w = Math.max(W, H);
  view.h = Math.min(W, H);
  app.classList.toggle('rot', view.rot);
  app.style.width = view.w + 'px';
  app.style.height = view.h + 'px';
  subs.forEach(f => f());
}
export const point = e => (view.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]); // 指の位置 → ゲーム画面の位置
export function goLandscape() {
  // できる機種では全画面にして、本当に横向きで固定する
  if (!matchMedia('(pointer: coarse)').matches) return;
  try {
    document.documentElement
      .requestFullscreen?.({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  } catch {
    /* 対応していない機種はそのまま */
  }
}
for (const t of ['resize', 'orientationchange']) addEventListener(t, layout);
layout();
// 左きき・ボタンの 大きさ・ゆれを おさえる
onOpt((k, v) => {
  if (k === 'left') app.classList.toggle('left', !!v);
  if (k === 'calm') app.classList.toggle('calm', !!v);
  if (k === 'size') app.style.setProperty('--b', [0.9, 1.04, 1.18, 1.34][v] || 1.04);
});
