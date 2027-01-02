// ものがたり：襲来を 1つ こえるたびに、夕方の うちの 場面が 1つ。8つ こえると、さいごの 1つ（だれが 来るかは、来るまで ひみつ）
import * as THREE from './three.js';
import { player } from './player.js';
import { lend } from './cast.js';
import { who } from './villagers.js';
import { film } from './ending.js';
import { ORDER } from './kinds.js';
import { PLACE, heightAt } from './terrain.js';
import { surfaceAt } from './physics.js';
import { life, saveLife, earn } from './store.js';
import { time, mood } from './daynight.js';
import { spark } from './fx.js';
import { sfx, jingle } from './audio.js';

const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  LAST = ORDER.length, // 9 = 雷母
  PRIZE = 20000;
// [はじめの ひとこと, お母さん, ぼく, お母さんの ポーズ, ぼくの ポーズ]
// お母さんは いつも どおり。さいごに 何が 来るかは、ここでは 匂わせない
const TALE = [
  ['巨人は、山へ 帰っていった。', 'おかえり。手、あらってきなさい。', '……お母さん、さっき 巨人がね。', 'idle', 'idle'],
  ['宇宙人は、空へ 帰っていった。', '円盤？　せんたく物に 影が できて こまったわ。', '……そこ？', 'idle', 'idle'],
  ['怪獣は、山に もどった。', 'ヘドロの くつは、外で ぬいでね。', 'はーい。', 'idle', 'bow'],
  [
    'おばけの 行列は、朝日に きえた。',
    'お客さん、おおかったわね。麦茶 20ぱい 出したわ。',
    '……飲んだの？',
    'idle',
    'idle'
  ],
  [
    '大ダコは、たこ焼きに なった。',
    'ばんごはん、たこめしと たこさしと たこの からあげ。',
    'やったー！',
    'idle',
    'cheer'
  ],
  [
    '天の川は、空に もどった。',
    'ふたりとも、なかよくすれば いいのにねえ。',
    'お父さん、いつ 帰ってくるの？',
    'idle',
    'sky'
  ],
  [
    'スイカは、みんなの おなかに 入った。',
    'となりの 銀河に 出張中よ。スイカ、送っといたわ。',
    'となりの…… 銀河？',
    'idle',
    'idle'
  ],
  ['竜は、雲に もどった。', 'これで ぜんぶね。よく がんばりました。', 'やっと 平和な 夏休みだ！', 'idle', 'cheer']
];
let A;
// いま なん章まで おわったか（順番に こえた 数）
export const chapter = () => {
  const n = ORDER.findIndex(k => !A.done(k));
  return n < 0 ? LAST : n;
};
const X = PLACE.home.x + 1.4,
  Z = PLACE.home.z + 7.6,
  at = (x, z) => surfaceAt(x, z, heightAt(x, z) + 1).y;
// うちの まえに、お母さんと ぼくを 立たせる
function set(pose) {
  const m = lend(who.mom),
    { n } = m;
  n.pos.set(X, at(X, Z), Z);
  n.face = 0;
  n.pose = pose;
  const z = Z + 2.3;
  player.pos.set(X + 0.3, at(X + 0.3, z), z);
  Object.assign(player, { face: Math.PI + 0.13, pose: 'idle', hide: false });
  return m;
}
const mom = () => V(X, at(X, Z) + 1.3, Z),
  boy = () => V(player.pos.x, player.pos.y + 1.02, player.pos.z);
// お母さんの まわりの 静電気（おわりの 場面だけ）
function buzz(n, dt) {
  if (Math.random() > dt * n * 5) return;
  const m = mom();
  for (let i = 0; i < 3; i++)
    spark(
      m.x + rr(-0.5, 0.5),
      m.y + rr(-0.9, 0.6),
      m.z + rr(-0.3, 0.3),
      rr(-2, 2),
      rr(-1, 3),
      rr(-2, 2),
      i % 2 ? 0xffe870 : 0xb888ff,
      0.25,
      0.05,
      0
    );
}
function scene(n) {
  const [a, b, c, mp, bp] = TALE[n - 1],
    h = time.hour;
  let m = null;
  return film({
    hour: 18.3,
    after: h,
    set() {
      m = set(mp);
    },
    clean() {
      m?.back();
    },
    done: () => A.end(),
    shots: [
      {
        sec: 3.6,
        fov: 46,
        text: a,
        from: k => V(X + 6.5 - k, at(X, Z) + 2.3, Z + 10.5 - k * 1.4),
        to: () => V(X, at(X, Z) + 1.5, Z + 0.8)
      },
      {
        sec: 4.6,
        fov: 34,
        text: `おかあさん「${b}」`,
        start() {
          sfx('blip', 1.18);
          who.mom.talkT = 2.5;
        },
        from: k => V(X + 0.95 - k * 0.2, at(X, Z) + 1.42, Z + 2.5 - k * 0.36),
        to: mom
      },
      {
        sec: 3.6,
        fov: 34,
        text: `ぼく「${c}」`,
        start() {
          player.pose = bp;
          sfx('blip', 1.5);
        },
        from: () => V(X - 0.75, at(X, Z) + 1.25, Z + 0.35),
        to: boy
      }
    ]
  });
}
function epilogue(pay) {
  const h = time.hour;
  let m = null;
  return film({
    hour: 18.2,
    after: h,
    set() {
      m = set('idle');
    },
    clean: () => m?.back(),
    done() {
      A.end();
      if (pay) earn(PRIZE);
      jingle();
      A.card(
        `<small>ものがたり</small><h3>日向町の 平和な 夏休み。</h3><p>巨人から はじまった 襲来は、ぜんぶ おわった。<br>……自由研究は、まだ。</p>${pay ? `<em>＋${PRIZE.toLocaleString()}円</em>` : ''}`,
        'おわり'
      );
    },
    shots: [
      {
        sec: 4,
        fov: 46,
        text: 'その日の 夕方。',
        from: k => V(X + 6.5 - k, at(X, Z) + 2.3, Z + 10.5 - k * 1.4),
        to: () => V(X, at(X, Z) + 1.5, Z + 0.8)
      },
      {
        sec: 3.8,
        fov: 34,
        text: 'おかあさん「宿題、ほんとうに おわったのね。えらい。」',
        start: () => (who.mom.talkT = 2.5),
        from: k => V(X + 0.9, at(X, Z) + 1.42, Z + 2.4 - k * 0.3),
        to: mom
      },
      {
        sec: 3.2,
        fov: 34,
        text: 'ぼく「うん。……自由研究の ほかは。」',
        from: () => V(X - 0.75, at(X, Z) + 1.25, Z + 0.35),
        to: boy
      },
      {
        sec: 2.8,
        fov: 26,
        text: '……………………。',
        start() {
          who.mom.pose = 'fold';
          sfx('thunder');
          mood.flash = 1;
        },
        tick: dt => buzz(9, dt),
        from: k => V(X + 0.35, at(X, Z) + 1.46, Z + 1.9 - k * 0.5),
        to: () => mom().add(V(0, 0.1, 0))
      },
      {
        sec: 3.6,
        fov: 34,
        text: 'おかあさん「……カレー、できてるわよ。」',
        start() {
          who.mom.pose = 'idle';
          who.mom.talkT = 2;
          player.pose = 'cheer';
          A.fun('meal');
        },
        from: k => V(X + 2.9, at(X, Z) + 1.5, Z + 1.2 + k * 0.3),
        to: () => V(X + 0.1, at(X, Z) + 1.05, Z + 1.1)
      },
      {
        sec: 6,
        fov: 50,
        text: 'こうして 日向町に、平和な 夏休みが もどってきた。',
        from: k => V(74 - k * 18, 52 - k * 4, 96 - k * 12),
        to: () => V(-20, 6, -40)
      }
    ]
  });
}
// 場面を 見せる。n = 1〜8（こえた 襲来の 数）、9 = おわりの 場面
export function tell(n, pay = false) {
  A.fade(() => A.setMode(n >= LAST ? epilogue(pay) : scene(n)));
}
export function updateStory() {
  const n = chapter();
  if (n <= life.tale) return;
  life.tale = n;
  saveLife();
  tell(n, true);
}
export function initStory(api) {
  A = api;
}
