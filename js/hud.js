// 左上の 体力・おこづかい・おなか
import { life, onLife, MAXHP } from './store.js';
const $ = id => document.getElementById(id);
let hp = -1;
export function initHud() {
  onLife(draw);
  setInterval(draw, 250);
}
function draw() {
  const h = Math.ceil(life.hp);
  if (h !== hp) {
    hp = h;
    $('hpIn').style.width = (h / MAXHP) * 100 + '%';
    $('hpN').textContent = h;
    $('hp').classList.toggle('low', h <= 30);
    $('hp').classList.toggle('full', h >= MAXHP);
  }
  const y = '¥' + life.yen.toLocaleString();
  if ($('yen').textContent !== y) $('yen').textContent = y;
  $('foodIn').style.width = Math.round(life.food) + '%';
  $('food').classList.toggle('low', life.food < 18);
  $('food').classList.toggle('full', life.food > 45);
}
