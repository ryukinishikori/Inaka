// 仮想スティック（左）と視点ドラッグ（右）。左ききの せっていでは 逆。パソコンでは WASD / 矢印キーも使える
export const input = { x: 0, y: 0, lookX: 0, lookY: 0 };
// 車の ボタン：左に ↑↓、右に ←→（おして いる あいだ 1）
export const wheel = { f: 0, b: 0, l: 0, r: 0, on: false };
import { point, view } from './view.js';
import { opt } from './options.js';
const cv = document.getElementById('c'),
  stick = document.getElementById('stick'),
  knob = document.getElementById('knob');
const R = 52,
  keys = new Set();
let moveId = null,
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
  for (const f of lift) f();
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
  const move = wheel.on ? false : opt('left') ? cx > view.w * 0.55 : cx < view.w * 0.45;
  if (move && moveId === null) {
    moveId = e.pointerId;
    ox = cx;
    oy = cy;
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
  } else if (e.pointerId === lookId) lookId = null;
};
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
addEventListener('blur', resetInput);
addEventListener('keydown', e => keys.add(e.code));
addEventListener('keyup', e => keys.delete(e.code));

// 2つ ならんだ ボタン。指を はなさずに となりへ すべらせても 切りかわる
const lift = [];
for (const id of ['pedal', 'steer']) {
  const box = document.getElementById(id),
    B = [...box.children];
  let who = null;
  const set = e => {
    let q = null,
      m = 1e9;
    if (e)
      for (const b of B) {
        const r = b.getBoundingClientRect(),
          d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
        if (d < m) {
          m = d;
          q = b;
        }
      }
    for (const b of B) {
      wheel[b.dataset.k] = b === q ? 1 : 0;
      b.classList.toggle('on', b === q);
    }
  };
  const off = e => {
    if (e && e.pointerId !== who) return;
    who = null;
    set(null);
  };
  lift.push(() => off());
  box.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (who !== null) return;
    who = e.pointerId;
    try {
      box.setPointerCapture(who);
    } catch {
      /* 無視してよい */
    }
    set(e);
  });
  box.addEventListener('pointermove', e => {
    if (e.pointerId === who) set(e);
  });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, off);
  box.addEventListener('contextmenu', e => e.preventDefault());
}
// 車：[左右, 前後（前が 1）]
export const driveVector = () => {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0),
    c = v => Math.max(-1, Math.min(1, v));
  return [
    c(wheel.r - wheel.l + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')),
    c(wheel.f - wheel.b + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'))
  ];
};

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
