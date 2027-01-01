// 仮想スティック（左）と視点ドラッグ（右）。左ききの せっていでは 逆。パソコンでは WASD / 矢印キーも使える
export const input = { x: 0, y: 0, lookX: 0, lookY: 0 },
  tap = { hit: () => false, go() {} }; // tap=左下の 地図を ちょんと さわったとき
import { point, view } from './view.js';
import { opt } from './options.js';
const cv = document.getElementById('c'),
  stick = document.getElementById('stick'),
  knob = document.getElementById('knob');
const R = 52,
  keys = new Set();
let mapT = 0,
  moveId = null,
  lookId = null,
  ox = 0,
  oy = 0,
  lx = 0,
  ly = 0;

function setStick(dx, dy) {
  const l = Math.hypot(dx, dy),
    k = l > R ? R / l : 1;
  knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  const m = Math.min(1, l / R),
    dead = m < 0.12 ? 0 : m;
  input.x = l ? (dx / l) * dead : 0;
  input.y = l ? (dy / l) * dead : 0;
}
function endMove() {
  moveId = null;
  setStick(0, 0);
  stick.classList.remove('on');
  stick.style.left = stick.style.top = '';
}
export function resetInput() {
  endMove();
  lookId = null;
  keys.clear();
  input.lookX = input.lookY = 0;
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {
    /* 無視してよい */
  }
  const [cx, cy] = point(e);
  const move = opt('left') ? cx > view.w * 0.55 : cx < view.w * 0.45;
  if (move && moveId === null) {
    moveId = e.pointerId;
    ox = cx;
    oy = cy;
    mapT = tap.hit(cx, cy) ? e.timeStamp : 0;
    stick.style.left = ox + 'px';
    stick.style.top = oy + 'px';
    stick.classList.add('on');
  } else if (lookId === null) {
    lookId = e.pointerId;
    lx = cx;
    ly = cy;
  }
});
cv.addEventListener('pointermove', e => {
  const [cx, cy] = point(e);
  if (e.pointerId === moveId) {
    if (Math.hypot(cx - ox, cy - oy) > 12) mapT = 0;
    setStick(cx - ox, cy - oy);
  } else if (e.pointerId === lookId) {
    input.lookX += cx - lx;
    input.lookY += cy - ly;
    lx = cx;
    ly = cy;
  }
});
const up = e => {
  if (e.pointerId === moveId) {
    endMove();
    if (mapT && e.type === 'pointerup' && e.timeStamp - mapT < 450) tap.go();
    mapT = 0;
  } else if (e.pointerId === lookId) lookId = null;
};
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
addEventListener('blur', resetInput);
addEventListener('keydown', e => keys.add(e.code));
addEventListener('keyup', e => keys.delete(e.code));

export function moveVector() {
  let x = input.x,
    y = input.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const l = Math.hypot(x, y);
  return l > 1 ? [x / l, y / l] : [x, y];
}
