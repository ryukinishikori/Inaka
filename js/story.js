// ものがたり：襲来を 1つ こえるたびに、お母さんの いかりが 1つ ふえる。8つ こえると、さいごの「雷母」が 来る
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

const FLAME =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.6 1.8c.9 3.4-.6 5-2.4 6.9C8.300 10.700 6 13 6 16.200 6 19.900 8.700 22.400 12 22.400s6-2.500 6-6.200c0-2.700-1.300-4.700-2.600-6.300-.2 1.400-.7 2.300-1.700 2.900.6-3.900.5-8.100-1.100-11z"/></svg>';
const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  LAST = ORDER.length, // 9 = 雷母
  PRIZE = 20000;
// [はじめの ひとこと, お母さん, ぼく, お母さんの ポーズ, ぼくの ポーズ]
const TALE = [
  ['巨人は、山へ 帰っていった。', 'おかえり。……ところで、宿題は？', 'あとで やる。', 'idle', 'idle'],
  [
    '宇宙人は、空へ 帰っていった。',
    '宇宙人が 来ても、宿題は なくならないのよ。',
    '電波が わるくて、よく 聞こえない。',
    'idle',
    'idle'
  ],
  ['怪獣は、山に もどった。', 'プリントが 怪獣に ふまれた？　……ぜんぶ？', '……ほんとだよ。', 'fold', 'bow'],
  ['おばけの 行列は、朝日に きえた。', 'おばけより こわいもの、知ってる？', '知らない。', 'fold', 'idle'],
  ['大ダコは、たこ焼きに なった。', '自由研究の タコ、食べちゃったの？', 'おいしかった。', 'fold', 'cheer'],
  [
    '天の川は、空に もどった。',
    'たんざくに「宿題が なくなりますように」って 書いたの、だれ？',
    '……ひこぼし。',
    'fold',
    'sky'
  ],
  [
    'スイカは、みんなの おなかに 入った。',
    'スイカの たねを かぞえる ひまが あるなら、計算ドリル。',
    '…………。',
    'fold',
    'bow'
  ],
  [
    '竜は、雲に もどった。',
    'ふふ。……ふふふふ。あしたが、たのしみね。',
    '（お母さんの かみの毛が、さか立って いる……）',
    'fold',
    'ears'
  ]
];
let A;
// いま なん章まで おわったか（順番に こえた 数）
export const chapter = () => {
  const n = ORDER.findIndex(k => !A.done(k));
  return n < 0 ? LAST : n;
};
// いかりの 炎：n こ ついた 絵
const meter = (n, pop) => {
  const b = $('ikari');
  b.hidden = !n;
  if (n)
    b.innerHTML = `<small>お母さんの いかり</small><div>${Array.from({ length: TALE.length }, (_, i) => `<i class="${i < n ? 'on' : ''}${pop && i === n - 1 ? ' new' : ''}">${FLAME}</i>`).join('')}</div>`;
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
// お母さんの まわりの 静電気。章が すすむほど 強い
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
      meter(n - 1);
    },
    clean() {
      m?.back();
      meter(0);
      mood.flash = 0;
    },
    done: () => A.end(),
    shots: [
      {
        sec: 3.6,
        fov: 46,
        text: a,
        tick: dt => buzz(n, dt),
        from: k => V(X + 6.5 - k, at(X, Z) + 2.3, Z + 10.5 - k * 1.4),
        to: () => V(X, at(X, Z) + 1.5, Z + 0.8)
      },
      {
        sec: 4.6,
        fov: 34,
        text: `おかあさん「${b}」`,
        tick: dt => buzz(n * 1.5, dt),
        start() {
          sfx('blip', 1.18);
          meter(n, 1);
          if (n > 2) {
            sfx('thunder');
            mood.flash = 0.3 + n * 0.08;
          }
          who.mom.talkT = 2.5;
        },
        from: k => V(X + 0.95 - k * 0.2, at(X, Z) + 1.42, Z + 2.5 - k * (0.3 + n * 0.06)),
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
