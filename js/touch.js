// 指の うごきで あそぶ：はらう・こする・まわす・ひっぱる・左右こうご・おしつづける。
// ミニゲームに pad: を つけると、画面の どこを さわっても その うごきに なる（長さは 画面の 高さ＝1）
import { point, view } from './view.js';
import { ges } from './gesture.js';

const $ = id => document.getElementById(id),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  F = new Map(); // さわって いる 指
let G = null,
  D = null,
  rest = 0, // うまく できてから たった 時間
  seen = false,
  tail = [];
export const fingers = () => F.size,
  touching = () => F.values();
export const good = () => {
  rest = 0;
  seen = true;
};

/* ---------- 出す・しまう ---------- */
export function padOn(g, d) {
  G = g;
  D = d;
  F.clear();
  tail = [];
  rest = 0;
  seen = false;
  const e = $('gmPad');
  e.hidden = false;
  e.className = 'on';
  $('gmHow').innerHTML = ges(d.g);
  $('gmKeys').replaceChildren(...Array.from({ length: d.keys || 0 }, () => document.createElement('u')));
}
export function padOff() {
  G = D = null;
  F.clear();
  $('gmPad').hidden = true;
}
// お手本の 指は、うまく できたら 消える。しばらく できないと、また 出る
export function padTick(dt) {
  if (!D) return;
  rest += dt;
  $('gmHow').classList.toggle('off', seen && rest < 4);
  const p = [...F.values()][0],
    L = $('gmLine');
  if (D.line && p) L.setAttribute('points', `${p.x0 * 100},${p.y0 * 100} ${p.x * 100},${p.y * 100}`);
  else {
    if (p) tail.push([p.x, p.y]);
    if (tail.length > 9 || (!p && tail.length)) tail.shift();
    L.setAttribute('points', tail.map(q => `${q[0] * 100},${q[1] * 100}`).join(' '));
  }
  L.parentNode.setAttribute('viewBox', `0 0 ${(view.w / view.h) * 100} 100`);
}

/* ---------- 指 ---------- */
const key = (x, n) => Math.min(n - 1, Math.max(0, Math.floor((x / (view.w / view.h)) * n)));
export function press(x, y, t, id = 1) {
  const p = { id, x, y, x0: x, y0: y, t, t0: t, s: [[x, y, t]], dx: 0, dy: 0, vx: 0, vy: 0, k: key(x, D?.keys || 2) };
  F.set(id, p);
  if (D?.keys) $('gmKeys').children[p.k]?.classList.add('on');
  if (G?.on) D.down?.(G, p);
}
export function slide(x, y, t, id = 1) {
  const p = F.get(id);
  if (!p) return;
  Object.assign(p, { x, y, t, dx: x - p.x0, dy: y - p.y0 });
  p.s.push([x, y, t]);
  while (p.s.length > 2 && t - p.s[0][2] > 0.09) p.s.shift();
  const [a, b, c] = p.s[0],
    q = Math.max(0.012, t - c);
  p.vx = (x - a) / q;
  p.vy = (y - b) / q;
  if (G?.on) D.move?.(G, p);
}
export function lift(id = 1) {
  const p = F.get(id);
  if (!p) return;
  F.delete(id);
  if (D?.keys && ![...F.values()].some(q => q.k === p.k)) $('gmKeys').children[p.k]?.classList.remove('on');
  if (G?.on) D.up?.(G, p);
}
{
  const e = $('gmPad'),
    at = v => {
      const [x, y] = point(v);
      return [x / view.h, y / view.h, v.timeStamp / 1000, v.pointerId];
    };
  e.addEventListener('pointerdown', v => {
    v.preventDefault();
    try {
      e.setPointerCapture(v.pointerId);
    } catch {
      /* 無視してよい */
    }
    press(...at(v));
  });
  e.addEventListener('pointermove', v => slide(...at(v)));
  for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, v => lift(v.pointerId));
  e.addEventListener('contextmenu', v => v.preventDefault());
}

/* ---------- うごきの 見わけ。key は キーボード（E）用 ---------- */
// はらう。dir の 向きに すばやく うごいた しゅんかん。late 秒 まって、いちばん 速い ところを とる
const DIR = { up: [0, -1], down: [0, 1], side: [1, 0] };
export const flick = (f, { dir = 'up', any = false, late = 0, min = 1 } = {}) => {
  const [ux, uy] = DIR[dir],
    fire = (g, p) => {
      p.done = true;
      good();
      const [vx, vy] = p.best;
      f(g, { vx, vy, v: Math.hypot(vx, vy), a: Math.atan2(vx, -vy) });
    };
  return {
    g: dir,
    move(g, p) {
      const v = Math.hypot(p.vx, p.vy);
      if (p.done) {
        if (v < 0.35) p.done = p.hot = false; // とまったら、もういちど はらえる
        return;
      }
      if (v < min || Math.hypot(p.x - p.s[0][0], p.y - p.s[0][1]) < 0.03) return;
      const c = (p.vx * ux + p.vy * uy) / v;
      if (!any && (dir === 'side' ? Math.abs(c) : c) < 0.55) return;
      if (!p.hot || v > Math.hypot(...p.best)) p.best = [p.vx, p.vy];
      p.hot ||= p.t;
      if (p.t - p.hot >= late) fire(g, p);
    },
    up(g, p) {
      if (p.hot && !p.done) fire(g, p);
    },
    key(g) {
      f(g, { vx: ux * 4, vy: uy * 4, v: 4, a: Math.atan2(ux, -uy) });
    }
  };
};
// こする・ポンプ。向きが かわる たびに 1回。d=+1 は 右・下
export const stroke = (f, { axis = 'x', min = 0.12, g = axis === 'x' ? 'rub' : 'pump' } = {}) => ({
  g,
  move(G_, p) {
    const q = p[axis];
    p.lo = Math.min(p.lo ?? p[axis + '0'], q);
    p.hi = Math.max(p.hi ?? p[axis + '0'], q);
    const d = p.d !== 1 && q - p.lo > min ? 1 : p.d !== -1 && p.hi - q > min ? -1 : 0;
    if (!d) return;
    p.d = d;
    p.lo = p.hi = q;
    good();
    f(G_, d, p);
  },
  key(G_) {
    this.kd = -(this.kd || 1);
    f(G_, this.kd, null);
  }
});
// くるくる まわす。まわった 角度（ラジアン）
export const spin = f => ({
  g: 'spin',
  move(g, p) {
    p.q ||= [p.x0, p.y0];
    const dx = p.x - p.q[0],
      dy = p.y - p.q[1];
    if (Math.hypot(dx, dy) < 0.022) return;
    const a = Math.atan2(dy, dx);
    if (p.a !== undefined) {
      const d = wrap(a - p.a);
      if (Math.abs(d) < 1.7) {
        if (Math.abs(d) > 0.15) good();
        f(g, Math.abs(d));
      }
    }
    p.a = a;
    p.q = [p.x, p.y];
  },
  key: g => f(g, 1.3)
});
// 左右の 足（手）で こうごに。ok=ちゃんと こうごに なっている
export const alt = f => ({
  g: 'alt',
  keys: 2,
  down(g, p) {
    const ok = p.k !== g.lastK;
    g.lastK = p.k;
    if (ok) good();
    f(g, ok, p.k);
  },
  key(g) {
    g.lastK = g.lastK ? 0 : 1;
    f(g, true, g.lastK);
  }
});
// 左右の 手で こうごに、下へ かく（クロール）
export const crawl = f => ({
  g: 'crawl',
  keys: 2,
  move(g, p) {
    if (p.done || p.dy < 0.12) return;
    p.done = true;
    const ok = p.k !== g.lastK;
    g.lastK = p.k;
    if (ok) good();
    f(g, ok, p.k);
  },
  key(g) {
    g.lastK = g.lastK ? 0 : 1;
    f(g, true, g.lastK);
  }
});
// n この ボタンを おす
export const keys = (n, f) => ({
  g: 'keys',
  keys: n,
  down(g, p) {
    good();
    f(g, p.k);
  },
  key: g => f(g, (Math.random() * n) | 0)
});
// おしつづける → はなす。どこを おしても いい
export const hold = (down, up) => ({
  g: 'hold',
  down(g) {
    if (F.size > 1) return;
    good();
    down(g);
  },
  up(g) {
    if (!F.size) up(g);
  },
  key: g => down(g),
  keyUp: g => up(g)
});
// ひっぱって はなす。on=ひっぱって いる あいだ go=はなした
export const pull = (on, go) => ({
  g: 'pull',
  line: true,
  move(g, p) {
    on(g, p.dx, p.dy, Math.hypot(p.dx, p.dy));
  },
  up(g, p) {
    if (Math.hypot(p.dx, p.dy) > 0.06) good();
    go(g, p.dx, p.dy, Math.hypot(p.dx, p.dy));
  },
  key(g) {
    const l = 0.2 + Math.random() * 0.2;
    on(g, 0, l, l);
    go(g, 0, l, l);
  }
});
// つかんで うごかす。p.x, p.y は 指の 場所
export const drag = (on, go) => ({
  g: 'drag',
  move: (g, p) => on(g, p),
  up(g, p) {
    good();
    go(g, p);
  },
  key: g => go(g, null)
});
