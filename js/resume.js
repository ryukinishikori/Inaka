// つづきから：いまの 時刻・場所・部屋・自転車・車を おぼえておき、つぎに ひらいた とき そこから はじめる
import { life, dayOf, flushLife, last, putNow } from './store.js';
import { player, cam, warpTo } from './player.js';
import { time, clockText, hourOf } from './daynight.js';
import { room, setRoom, ROOMS } from './rooms.js';
import { props } from './world.js';
import { mine, putCar } from './traffic.js';
import { spotNow, goTo, BASHO } from './basho.js';

const r2 = v => Math.round(v * 100) / 100,
  ok = L => Array.isArray(L) && L.every(Number.isFinite);
export const label = () => (last ? `8月${dayOf(life.day)}日　${clockText(hourOf(last.sec))}` : '');

let safe = last, // さいごに おちついて 立って いた ところ
  on = false;
// 立って いられる ところだけ おぼえる（ゲームの 中・戦い・空中・運転中の 場所は、もどると おかしくなる）
function here() {
  if (room.key === 'sento') return; // 地下から もどる ときは、池の そばから
  const p = player.pos,
    b = props.bike.position,
    c = mine.c?.g.position,
    far = spotNow(); // 町の外に いる ときは、入り口に 立ってから そこへ 行きなおす
  safe = {
    x: far ? BASHO[far[0]].from[0] : r2(p.x),
    y: far ? null : r2(p.y),
    z: far ? BASHO[far[0]].from[1] : r2(p.z),
    f: r2(player.face),
    yaw: r2(cam.yaw),
    room: far ? '' : room.key || '',
    far,
    bike: [r2(b.x), r2(b.z), r2(props.bike.rotation.y)],
    car: c && life.car === mine.c.kind ? [r2(c.x), r2(c.z), r2(mine.c.a)] : null
  };
}
const put = () => safe && putNow({ ...safe, sec: r2(time.sec), day: life.day });
// はじめる とき、前の つづきの 場所に 立つ。もどれたら true
export function comeBack() {
  on = true;
  if (!last) return false;
  const k = last.room;
  if (last.x > 900 !== !!k || (k && !ROOMS[k]?.d)) return false;
  if (k) setRoom(k);
  warpTo(last.x, last.z, last.f || 0, k ? 0 : Number.isFinite(last.y) ? last.y : undefined);
  cam.yaw = last.yaw || 0;
  cam.pitch = k ? 0.42 : 0.14;
  if (ok(last.bike)) {
    props.bike.position.x = last.bike[0];
    props.bike.position.z = last.bike[1];
    props.bike.rotation.set(0, last.bike[2], 0);
  }
  if (ok(last.car) && life.car) putCar(life.car, ...last.car);
  const f = last.far;
  if (Array.isArray(f) && BASHO[f[0]] && ok(f.slice(1))) goTo(f[0], f.slice(1), { still: 1 });
  return true;
}
if (last) time.sec = last.sec;
let t = 0;
export function updateResume(dt, calm) {
  if ((t += dt) < 1) return;
  t = 0;
  if (calm) here();
  put();
}
// アプリや ページを とじる ときは、その場で しまう（アプリ版は、ほかの 画面に うつる 直前にも よぶ）
for (const e of ['pagehide', 'natsu-keep'])
  addEventListener(e, () => {
    flushLife();
    if (on) put();
  });
addEventListener('visibilitychange', () => document.hidden && dispatchEvent(new Event('natsu-keep')));
