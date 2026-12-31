// 思い出スポットと手帳
import * as THREE from './three.js';
import { player } from './player.js';
import { surfaceAt } from './physics.js';
import { riverZ } from './terrain.js';
import { jingle } from './audio.js';

// r=見つかる距離, hint=見つける前に手帳に出る手がかり
export const SPOTS = [
  { id: 'bus', x: -58, z: -14.4, r: 1.7, name: 'バス停のベンチ', hint: '旅のはじまり。屋根の下でひと休み', text: '次のバスは、あと2時間こない。\nそれが、なんだかうれしかった。' },
  { id: 'dagashi', x: 10, z: -17.6, r: 2.2, name: '駄菓子屋の軒先', hint: '赤と白の日よけの下', text: '10円玉をにぎりしめて、\nいちばん長く悩んだ場所。' },
  { id: 'tree', x: 14.5, z: -199, r: 2.8, name: '御神木のうら', hint: '石段の上の、いちばん大きな木', text: 'かくれんぼで、ここだけは\n最後まで見つからなかった。' },
  { id: 'river', x: 0, z: riverZ(0) + 1.2, r: 2.2, under: true, name: '赤い橋の下', hint: '橋は渡るだけのものじゃない', text: '水がつめたくて、声がひびいて、\nぼくだけの部屋みたいだった。' },
  { id: 'sun', x: 115.5, z: -62, r: 2.6, name: 'ひまわりの部屋', hint: '背の高い黄色い花の、奥のほう', text: 'まわりはぜんぶ、ひまわり。\n空だけが、まるく見えた。' },
  { id: 'kakashi', x: 51, z: 129, r: 2.2, name: '田んぼのかかし', hint: '田んぼの中で、ずっと立っている人', text: '「きょうも暑いね」と言ったら、\n風で、うなずいてくれた。' },
  { id: 'jizo', x: -203.2, z: 63, r: 2.2, name: '三人のお地蔵さん', hint: '西の森のきわ。赤いよだれかけ', text: 'おばあちゃんは通るたびに、\n「ただいま」と言っていた。' },
  { id: 'vending', x: -200, z: -14.6, r: 2, name: 'ひとりぼっちの自販機', hint: '西へのびる道。夜はよく目立つ', text: 'こんな所で、だれを待ってるんだろう。\n冷えたラムネを一本買った。' },
  { id: 'engawa', x: -32, z: -71, r: 2, name: 'おばあちゃんちの縁側', hint: '風鈴の聞こえる、かやぶきの家', text: 'すいかの種を、だれが一番\n遠くまで飛ばせるか。ぼくの勝ち。' },
  { id: 'base', x: -175, z: -156.8, r: 2.4, name: 'ひみつ基地', hint: '北西の小道の先。赤い旗がめじるし', text: '合言葉は「なつやすみ」。\nまだ、ちゃんと残っていた。' }
];
const $ = id => document.getElementById(id), KEY = 'natsu-memories';
let found = new Set(), marks = [], timer = 0;
try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(a)) found = new Set(a.filter(id => SPOTS.some(s => s.id === id))); } catch { /* こわれた記録は無視 */ }

export function buildMemories(scene) {
  const g = new THREE.OctahedronGeometry(.13);
  for (const s of SPOTS) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, fog: false }));
    s.y = surfaceAt(s.x, s.z, s.under ? -2 : 20).y;
    m.position.set(s.x, s.y + 1.1, s.z); m.visible = false; scene.add(m); marks.push(m);
  }
  render();
}
function toast(title, text, sec = 6.5) {
  const t = $('toast'); t.textContent = '';
  const b = document.createElement('b'); b.textContent = title; t.append(b, text);
  t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), sec * 1000);
}
export function updateMemories(now) {
  const p = player.pos;
  SPOTS.forEach((s, i) => {
    const m = marks[i], done = found.has(s.id), d = Math.hypot(p.x - s.x, p.z - s.z);
    m.visible = !done && d < 14;                       // 近づくと小さな光が見える
    if (m.visible) { m.rotation.y = now * 1.5; m.position.y = s.y + 1.1 + Math.sin(now * 2) * .12; m.material.opacity = Math.min(1, (14 - d) / 5); }
    if (done || d > s.r || Math.abs(p.y - s.y) > .9) return;
    found.add(s.id);
    try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch { /* 保存できなくても遊べる */ }
    render(); jingle(); toast('思い出：' + s.name, s.text);
    if (found.size === SPOTS.length) setTimeout(() => toast('手帳がいっぱいになった', 'ぜんぶ、ちゃんと覚えていた。\nさあ、もうすこし遠まわりして帰ろう。', 9), 7500);
  });
}
function render() {
  $('count').textContent = `${found.size}/${SPOTS.length}`;
  $('list').replaceChildren(...SPOTS.map(s => {
    const li = document.createElement('li'), ok = found.has(s.id);
    if (ok) { const b = document.createElement('b'); b.textContent = s.name; li.append(b, document.createElement('br'), s.text.replace('\n', '')); }
    else { li.className = 'no'; li.textContent = '？？？　' + s.hint; }
    return li;
  }));
}
