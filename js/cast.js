// 映像に 村の 人を あつめて、おわったら もとの 場所と しごとに もどす
import { npcs } from './villagers.js';
import { player, cam } from './player.js';
import { weather, time } from './daynight.js';

const $ = id => document.getElementById(id);
// いっしょに うつる 人（となり町の 人など、いま いない 人は のぞく）。もどす ための 控えを 持つ
export function gather(max) {
  return npcs
    .filter(n => n.pos.x < 900 || n.staff || n.stops)
    .slice(0, max)
    .map(lend);
}
// 1人だけ かりる
export function lend(n) {
  const { pose, item, seat, out, gone, fly, held, ctrl, path, wait, ghost, face } = n,
    was = { pose, seat, out, gone, fly, held, ctrl, path, wait, ghost, face },
    pos = n.pos.clone();
  n.hold(null);
  Object.assign(n, { held: null, fly: null, out: false, gone: false, v: 0, roll: 0, spin: 0, lift: 0, path: [] });
  n.ctrl = a => {
    a.root.visible = true;
  };
  const back = () => {
    Object.assign(n, was);
    n.pos.copy(pos);
    n.hold(item);
    n.v = 0;
    n.act = null;
  };
  return { n, back };
}
export const caption = s => {
  const c = $('cap');
  const t = document.createElement('span'); // ふりがなが ついても、字の あいだが あかないように
  t.textContent = s;
  c.replaceChildren(t);
  c.classList.remove('in');
  void c.offsetWidth;
  if (s) c.classList.add('in');
};
// 主人公と 時間・天気を あずかる。返り値を よぶと もとに もどる
export function stage(hour) {
  const pos = player.pos.clone(),
    { face } = player,
    yaw = cam.yaw;
  $('app').classList.add('film');
  time.set(hour);
  weather.force = 0;
  Object.assign(player, { lock: true, hold: '', speed: 0 });
  return h => {
    $('app').classList.remove('film');
    caption('');
    weather.force = null;
    time.set(h);
    player.pos.copy(pos);
    Object.assign(player, { face, pose: null, hold: 'net', hide: false });
    cam.yaw = yaw;
  };
}
