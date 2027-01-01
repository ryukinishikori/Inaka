// 思い出スポットと手帳
import * as THREE from './three.js';
import { player } from './player.js';
import { surfaceAt } from './physics.js';
import { jingle } from './audio.js';
import { later } from './timer.js';
import { once } from './learn.js';

// r=見つかる距離, hint=見つける前に手帳に出る手がかり
export const SPOTS = [
  {
    id: 'bus',
    x: -12,
    z: 24,
    r: 1.7,
    name: 'バス停のベンチ',
    hint: '駅前通り。屋根の下でひと休み',
    text: '次のバスは、あと2時間こない。\nそれが、なんだかうれしかった。'
  },
  {
    id: 'dagashi',
    x: 20,
    z: -18,
    r: 2.2,
    name: '駄菓子屋の軒先',
    hint: '大きな交差点の東。赤と白の日よけの下',
    text: '10円玉をにぎりしめて、\nいちばん長く悩んだ場所。'
  },
  {
    id: 'tree',
    x: -163,
    z: -238,
    r: 3.4,
    name: '御神木のうら',
    hint: '北西の神社の、いちばん大きな木',
    text: 'かくれんぼで、ここだけは\n最後まで見つからなかった。'
  },
  {
    id: 'river',
    x: 180.5,
    z: -89,
    r: 3.2,
    name: '赤い橋のたもと',
    hint: '東の川に かかる、赤い橋',
    text: '水の音がひびいて、\nぼくだけの部屋みたいだった。'
  },
  {
    id: 'sun',
    x: 117.3,
    z: 62.3,
    r: 2.8,
    name: 'ひまわりの部屋',
    hint: '車屋の北。背の高い黄色い花の、奥のほう',
    text: 'まわりはぜんぶ、ひまわり。\n空だけが、まるく見えた。'
  },
  {
    id: 'kakashi',
    x: 15.4,
    z: 187.2,
    r: 2.2,
    name: '田んぼのかかし',
    hint: '南の田んぼで、ずっと立っている人',
    text: '「きょうも暑いね」と言ったら、\n風で、うなずいてくれた。'
  },
  {
    id: 'jizo',
    x: -180.6,
    z: -178,
    r: 2.2,
    name: '三人のお地蔵さん',
    hint: '学校の北、お墓のわき。赤いよだれかけ',
    text: 'おばあちゃんは通るたびに、\n「ただいま」と言っていた。'
  },
  {
    id: 'vending',
    x: -6.6,
    z: 54,
    r: 2.6,
    name: '踏切の おと',
    hint: '駅のよこ。カンカン、と鳴るところ',
    text: '遮断機が上がるまでの、\nあの 長い 何十秒か。'
  },
  {
    id: 'engawa',
    x: -88,
    z: 87.4,
    r: 2.2,
    name: 'おばあちゃんちの縁側',
    hint: '線路の南の、かやぶきの家',
    text: 'すいかの種を、だれが一番\n遠くまで飛ばせるか。ぼくの勝ち。'
  },
  {
    id: 'base',
    x: -212.4,
    z: -147.6,
    r: 2.6,
    name: 'ひみつ基地',
    hint: '学校の北西、森の中の小屋',
    text: '合言葉は「なつやすみ」。\nまだ、ちゃんと残っていた。'
  }
];
const $ = id => document.getElementById(id),
  KEY = 'natsu-memories';
let found = new Set(),
  marks = [],
  timer = 0;
try {
  const a = JSON.parse(localStorage.getItem(KEY) || '[]');
  if (Array.isArray(a)) found = new Set(a.filter(id => SPOTS.some(s => s.id === id)));
} catch {
  /* こわれた記録は無視 */
}

export function buildMemories(scene) {
  const g = new THREE.SphereGeometry(0.05, 10, 8);
  for (const s of SPOTS) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, fog: false }));
    s.y = surfaceAt(s.x, s.z, 90).y;
    m.position.set(s.x, s.y + 1.1, s.z);
    m.visible = false;
    scene.add(m);
    marks.push(m);
  }
  onFound();
}
let onFound = () => {};
export const setOnFound = f => {
  onFound = f;
};
export const isFound = id => found.has(id);
export const noticed = () => $('toast').classList.contains('on') || !$('card').hidden;
export function toast(title, text, sec = 6.5) {
  const t = $('toast');
  if (title && text && !/\d/.test(text) && !once('n:' + title + text.slice(0, 8))) text = '';
  sec = Math.min(sec, text.length > 30 ? 4.5 : 3);
  t.textContent = '';
  const b = document.createElement('b');
  b.textContent = title;
  t.append(b, text);
  t.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), sec * 1000);
}
export function updateMemories(now) {
  const p = player.pos;
  SPOTS.forEach((s, i) => {
    const m = marks[i],
      done = found.has(s.id),
      d = Math.hypot(p.x - s.x, p.z - s.z);
    m.visible = !done && d < 7; // ごく近くで、ホタルほどの 光が見える
    if (m.visible) {
      m.rotation.y = now * 1.5;
      m.position.y = s.y + 1.1 + Math.sin(now * 2) * 0.12;
      m.material.opacity = Math.min(0.9, (7 - d) / 4);
    }
    if (done || player.lock || d > s.r || Math.abs(p.y - s.y) > 0.9) return;
    found.add(s.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...found]));
    } catch {
      /* 保存できなくても遊べる */
    }
    onFound();
    jingle();
    toast('思い出：' + s.name, s.text);
    if (found.size === SPOTS.length)
      later(7.5, () =>
        toast('思い出が ぜんぶ そろった', 'ぜんぶ、ちゃんと覚えていた。\nさあ、もうすこし遠まわりして帰ろう。', 9)
      );
  });
}
