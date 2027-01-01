// メニュー：音・うちへ かえる・あそびかた・画質 と、開発者メニュー
import { openWin, closeWin, drawWin, el, btn } from './win.js';
import { sfx } from './audio.js';
import { opt, setOpt, side, LEVEL } from './options.js';
import { restart } from './start.js';
import { life, saveLife, MAXHP, LS, dayOf, summer } from './store.js';
import { time, weather } from './daynight.js';
import { player, warpTo, cam } from './player.js';
import { KIND, ORDER } from './kinds.js';
import { PLACE } from './terrain.js';
import { props } from './world.js';
import { setRoom } from './rooms.js';
import { ITEMS, MAX, bag, saveBag, give } from './bag.js';
import { BUGS, summon } from './bugs.js';
import { FISH, hook } from './asobi.js';
import { showBow, awaken, weatherShow } from './chaos.js';
import { startHorror, obakeDoor } from './ghost.js';
import { voteAt } from './vote.js';
import { caught, register, size } from './zukan.js';
import { toast } from './memories.js';
import * as events from './events.js';
import { openTown, devTown, townName } from './city.js';
import { partyNow } from './party.js';
let A = {};
export const initMenu = a => {
  A = a;
};
const sec = (root, t, L, cls = '') => {
    if (t) root.append(el('h4', '', t));
    const g = el('div', 'bt ' + cls);
    g.append(...L);
    root.append(g);
    return g;
  },
  say = (t, s = '') => toast(t, s, 2.5);
const HOW = [
  ['歩く', '画面の 左がわを なぞる。大きく 動かすと 走る。'],
  ['見まわす', '画面の 右がわを なぞる。'],
  ['なにかを する', '右下の 大きな 丸ボタン。近くに できることが あると 黄色に かわる。'],
  ['絵日記の ヒント', '右上の 紙。矢印と きょりが 行き先。紙を さわると つぎの ヒント。'],
  ['虫とり', '虫には 丸い しるしと 名前が つく。近づいて 緑に なったら「つかまえる！」。'],
  ['つり', '川や 池の 水ぎわで。うきが しずんだら「あげる！」。'],
  ['図鑑', 'はじめての 生きものは「登録する」。5しゅるいごとに ごほうび。'],
  [
    'お金',
    'ミニゲーム、襲来の お礼、お宝ほり、町の 収入で ふえる。町の 収入は、起きて 遊んだ 時間の ぶんだけ。店の 前で「あやしい こと」も できるが、つかまると 罰金で 大そん。'
  ],
  ['おしゃれ', 'ミニゲームの メダル（銅1 銀2 金3）が たまると、もちもので 服・あみ・自転車を かえられる。'],
  ['8月31日', '夏休みは 8月31日まで。さいごの 夜は 花火と 通知表。そのあとも、つづきから 遊べる。'],
  ['ねる', '夜 6時を すぎると、うちの ふとんで 朝まで ねられる。'],
  ['町づくり', 'お金を 出すと、ビルや 観覧車が たって 田舎が 都会に なる。メニューか、役場の 前の 看板から。'],
  ['こわれた 家', '襲来で こわれた 家は、地図に 赤い ×。近くで「なおす」か、町づくりで ぜんぶ なおす。'],
  ['体力', 'へったら もちものの 食べものを 食べるか、うちで ねる。']
];
const FIGHT = [
  ['ぼくたちは 青い輪、敵は 赤い輪', '左上の 丸い レーダーでも、敵の いる 方が わかる。'],
  [
    'うつ・なぐる（大ボタン）',
    '1回 おすと 1回 こうげき。いちばん 近い 敵を 自動で ねらう。近いと なぐる。視点は 右がわを なぞって 自分で 動かす。'
  ],
  [
    '赤は 外へ 出る',
    '赤い 円や 帯（ななめの しま もよう）が、うちがわから いっぱいに なったら 来る。その前に 歩いて 外へ。「よける」も つかえる。'
  ],
  ['黄色は ジャンプ', '黄色い 輪や 帯（上むきの 矢印の もよう）は とんで よける。「ジャンプ！」と 出たら おす。'],
  ['必殺', '丸い ゲージが いっぱいに なったら。村の みんなが いっせいに うつ。'],
  [
    'ながれ',
    '① 群れを たおす → ② 親玉の こうげきを 2回 よけきって ひるませ、とびつく → ③ とどめ。とどめは「れんだ」か「白い 線に 来た とき おす」の どちらか。'
  ],
  ['4つの かたち', '群れと 親玉・波が 3回・守りぬく・いきなり 親玉。日に よって かわる。1日に 来るのは 1回まで。'],
  ['村の まもり', '青い ゲージが 0に なると 負け。敵を 早く たおすほど へりにくい。']
];
const help = L => root => {
  const d = el('dl', 'how2');
  for (const [a, b] of L) d.append(el('dt', '', side(a)), el('dd', '', side(b)));
  root.append(d);
};
export function openMenu(tab) {
  openWin({
    title: 'メニュー',
    cls: 'menuw',
    tab,
    close: () => {
      sure = false;
    },
    sub: () => `8月${dayOf(life.day)}日${summer(life.day) > 1 ? `（${summer(life.day)}回めの 夏）` : ''}`,
    tabs: [
      { k: 'main', t: 'せってい', draw: main },
      { k: 'easy', t: 'あそびやすさ', draw: easy },
      { k: 'how', t: 'あそびかた', draw: help(HOW) },
      { k: 'fight', t: '戦いかた', draw: help(FIGHT) }
    ].concat(
      APP ? [{ k: 'about', t: 'アプリの こと', draw: about }] : [],
      !APP || APP.dev ? [{ k: 'dev', t: '開発者', draw: dev }] : []
    )
  });
}
// － ●●●●○ ＋ で えらぶ
const steps = (k, n, name) => {
  const v = Math.round(opt(k) * n),
    put = d => () => {
      setOpt(k, Math.min(n, Math.max(0, v + d)) / n);
      sfx('ok');
      drawWin();
    },
    e = el('div', 'steps');
  const dots = el('i', '', '●'.repeat(v) + '○'.repeat(n - v));
  dots.setAttribute('aria-label', `${name} ${v}／${n}`);
  e.append(el('b', '', name), btn('−', put(-1)), dots, btn('＋', put(1)));
  return e;
};
const choose = (k, L) =>
  L.map(([t, v]) =>
    btn(
      t,
      () => {
        setOpt(k, v);
        sfx('ok');
        drawWin();
      },
      opt(k) === v ? 'on' : ''
    )
  );
// あそびやすさ：人に あわせて かえる せってい
function easy(root) {
  sec(
    root,
    '戦いの むずかしさ（やさしいは、れんだでも 勝てる。むずかしいは お礼が 1.4ばい）',
    choose(
      'lv',
      LEVEL.map((l, i) => [l.t, i])
    )
  );
  sec(
    root,
    '襲来の 回数',
    choose('raid', [
      ['こない', 0],
      ['2日に 1回', 2],
      ['1日に 1回', 1]
    ])
  );
  sec(
    root,
    'ふりがな',
    choose('ruby', [
      ['なし', 0],
      ['むずかしい 字だけ', 1],
      ['ぜんぶの 漢字', 2]
    ])
  );
  sec(
    root,
    'ボタンの 大きさ',
    choose('size', [
      ['小さい', 0],
      ['ふつう', 1],
      ['大きい', 2],
      ['とても 大きい', 3]
    ])
  );
  sec(
    root,
    'ボタンの ばしょ',
    choose('left', [
      ['右きき（ボタンは 右）', 0],
      ['左きき（ボタンは 左）', 1]
    ])
  );
  sec(
    root,
    '画面の ゆれと、ぴかっと 光る えんしゅつ',
    choose('calm', [
      ['ふつう', 0],
      ['おさえる', 1]
    ])
  );
}
// はじめから：2回 たしかめて、記録だけを 消す（せっていは のこす）
let sure = false;
const KEEP = ['natsu-opt', 'natsu-q', 'natsu-fps', 'natsu-mute', 'natsu-bgm'];
function wipe() {
  for (const k of Object.keys(localStorage))
    if (k.startsWith('natsu-') && !KEEP.includes(k)) localStorage.removeItem(k);
  localStorage.setItem('natsu-life', '{}'); // アプリ版の ひかえも、これで 新しく なる
  Storage.prototype.setItem = () => {}; // 読みなおす までに 古い 記録を 書きもどさない
  const go = () => location.reload(),
    r = indexedDB.deleteDatabase('natsu-album');
  r.onsuccess = r.onerror = r.onblocked = go;
  setTimeout(go, 1500);
}
function again(root) {
  sec(root, '案内と れんしゅう', [
    btn('はじめての 案内を もう一度', () => {
      closeWin();
      restart();
    }),
    btn('つぎの 戦いで れんしゅうを 出す', () => {
      LS.set('natsu-tut2', 0);
      sfx('ok');
      say('つぎの 戦いで', 'あそびかたを もう一度 出します。');
      closeWin();
    })
  ]);
  if (!sure) {
    sec(root, 'はじめから', [
      btn(
        '記録を 消して はじめから',
        () => {
          sure = true;
          sfx('page');
          drawWin();
        },
        'red'
      )
    ]);
    return;
  }
  root.append(
    el(
      'p',
      'warn',
      `ほんとうに 消しますか？　町・お金（${life.yen.toLocaleString()}円）・絵日記・図鑑・メダルが、ぜんぶ なくなります。もとには もどせません。`
    )
  );
  sec(root, '', [
    btn('やめておく', () => {
      sure = false;
      sfx('page');
      drawWin();
    }),
    btn('ぜんぶ 消して はじめから', wipe, 'red')
  ]);
}
function main(root) {
  sec(root, '音', [
    steps('bgm', 5, '音楽'),
    steps('se', 5, '効果音'),
    btn(A.muted() ? '音を 出す' : '音を けす', () => {
      A.mute();
      drawWin();
    })
  ]);
  sec(root, '町づくり', [
    btn(`${townName()}を 大きくする`, () => {
      closeWin();
      if (events.busy()) say('襲来中は できません');
      else if (!A.playing()) setTimeout(openTown, 60);
    })
  ]);
  sec(root, 'いどう', [
    btn('うちへ かえる', () => {
      closeWin();
      A.home();
    })
  ]);
  sec(
    root,
    '画質（重いときは 自動で 下がります）',
    [
      ['きれい（熱くなりやすい）', 0],
      ['ふつう（おすすめ）', 2],
      ['かるい', 4]
    ].map(([t, n]) =>
      btn(
        t,
        () => {
          A.quality(n);
          sfx('ok');
          drawWin();
        },
        A.q() === n ? 'on' : ''
      )
    )
  );
  sec(
    root,
    'うごきの なめらかさ（60は 電池を たくさん 使い、熱くなります）',
    [
      [30, '30コマ（おすすめ）'],
      [60, '60コマ']
    ].map(([n, t]) =>
      btn(
        t,
        () => {
          A.fps(n);
          sfx('ok');
          drawWin();
        },
        A.fps() === n ? 'on' : ''
      )
    )
  );
  again(root);
}
/* ---------- アプリ版だけの ページ：プライバシー・素材・ライセンス ---------- */
const APP = window.NATSU_APP,
  MADE = [
    ['3Dエンジン', 'three.js（MIT License © 2010-2023 three.js authors）'],
    [
      '文字',
      'Klee One © The Klee Project Authors／Zen Kaku Gothic New © The Zen Kaku Gothic Project Authors／Shippori Mincho B1 © The Shippori Mincho Project Authors（どれも SIL Open Font License 1.1）'
    ],
    ['人の 形', 'MakeHuman / MPFB2（CC0 1.0）'],
    ['地面や 木の 質感', 'Poly Haven、ambientCG（CC0 1.0）'],
    [
      '山の 形',
      'Mapzen Terrain Tiles。Global ETOPO1 terrain data: U.S. National Oceanic and Atmospheric Administration. SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey.'
    ]
  ];
function about(root) {
  const d = el('dl', 'how2'),
    add = (a, b) => d.append(el('dt', '', a), el('dd', '', b));
  add(
    'プライバシー',
    'このアプリは、名前や 場所などの 情報を あつめません。広告も ありません。ゲームは 通信せずに 動きます。'
  );
  add(
    'ゲームの 記録',
    'この iPhone の 中だけに しまいます（iPhone の バックアップには ふくまれます）。アプリを 消すと、記録も 消えます。'
  );
  for (const [a, b] of MADE) add(a, b);
  add('お話', '町・店・人物は すべて 作りものです。');
  root.append(d);
  const go = [
    ['プライバシーポリシー', APP.privacy],
    ['お問い合わせ', APP.support]
  ]
    .filter(x => x[1])
    .map(([t, u]) =>
      btn(t, () => {
        location.href = u;
      })
    );
  if (go.length) sec(root, 'ホームページ（Safari で ひらきます）', go);
  const pre = el('pre', 'lic');
  sec(
    root,
    'ライセンスの 全文',
    [
      ['three.js', 'lib/three/LICENSE'],
      ['Klee One', 'lib/fonts/OFL-Klee.txt'],
      ['Zen Kaku Gothic New', 'lib/fonts/OFL-ZenKaku.txt'],
      ['Shippori Mincho B1', 'lib/fonts/OFL-Shippori.txt']
    ].map(([t, u]) =>
      btn(t, () =>
        fetch(u)
          .then(r => r.text())
          .then(x => {
            pre.textContent = x;
            pre.scrollIntoView({ block: 'nearest' });
          })
      )
    )
  );
  root.append(pre, el('p', 'sm', `バージョン ${APP.version}（${APP.build}）`));
}
/* ---------- 開発者メニュー ---------- */
const warp = (x, z, f = 0, y) => {
  A.stop();
  closeWin();
  setRoom(null);
  warpTo(x, z, f, y);
  cam.pitch = 0.14;
};
function dev(root) {
  const on = events.busy();
  root.append(el('p', 'sm', 'ためしに 動かすための メニューです。襲来を すきな ときに よべます。'));
  if (on)
    sec(root, `襲来の 進行（いま：${KIND[events.ev.kind]?.name || ''}）`, [
      btn('映像を とばす', () => {
        closeWin();
        events.dev('skip');
      }),
      btn('親玉まで すすめる', () => {
        closeWin();
        events.dev('boss');
      }),
      btn('親玉を ひるませる', () => {
        closeWin();
        events.dev('stag');
      }),
      btn('必殺を ためる', () => {
        closeWin();
        events.dev('power');
      }),
      btn('勝つ', () => {
        closeWin();
        events.dev('win');
      }),
      btn('負ける', () => {
        closeWin();
        events.dev('lose');
      }),
      btn('すぐ やめる', () => {
        closeWin();
        events.dev('stop');
      })
    ]);
  sec(
    root,
    '襲来を よぶ',
    ORDER.map(k =>
      btn(
        KIND[k].name,
        () => {
          closeWin();
          A.stop();
          events.dev('stop');
          if (events.start(k)) return;
          say('いまは よべません');
        },
        'red'
      )
    ),
    'wide'
  );
  sec(
    root,
    'へんな できごと',
    [
      [
        '赤い ホタルの 夜',
        () => {
          time.set(21);
          startHorror();
        }
      ],
      [
        '虹を 出す',
        () => {
          warp(-58, 58, 0.9);
          showBow(2);
        }
      ],
      ['能力 開花', () => awaken()],
      ['お化け屋敷へ', () => warp(...obakeDoor, -Math.PI / 2)],
      ['かき氷へ', () => warp(23.4, -16.3, Math.PI)],
      ['スイカ割りへ', () => warp(-118, -86, Math.PI)],
      ['村長選挙へ', () => warp(voteAt[0], voteAt[1] + 1.5, Math.PI)],
      [
        'つぎに つれるのは メガロドン',
        () => {
          hook.force = 1;
          warp(-51, 78.8, 0);
        }
      ],
      [
        'ボッキディウムを 呼ぶ',
        () => {
          summon('bocy');
          say('ボッキディウム', '近くの 木に とまった。');
        }
      ],
      ['天気予報', () => weatherShow()]
    ].map(([t, f]) =>
      btn(t, () => {
        if (on) {
          say('襲来中は できません');
          return;
        }
        A.stop();
        closeWin();
        f();
      })
    ),
    'wide'
  );
  sec(root, '映像', [
    btn('スイカパーティー', () => {
      if (on) {
        say('襲来中は できません');
        return;
      }
      A.stop();
      closeWin();
      setTimeout(partyNow, 60);
    })
  ]);
  sec(
    root,
    '町づくり',
    [
      ['つぎの 計画を 建てる', 'next'],
      ['ぜんぶ 建てる', 'all'],
      ['近くの 家を こわす', 'break'],
      ['はじめの 田舎に もどす', 'reset']
    ].map(([t, k]) =>
      btn(t, () => {
        if (on && k !== 'break') {
          say('襲来中は できません');
          return;
        }
        A.stop();
        closeWin();
        setTimeout(() => devTown(k), 60);
      })
    ),
    'wide'
  );
  sec(
    root,
    '時間',
    [
      ['朝 7時', 7],
      ['昼 11時', 11],
      ['夕方 17時', 17.2],
      ['夕焼け 18時半', 18.5],
      ['夜 21時', 21]
    ].map(([t, h]) =>
      btn(t, () => {
        time.set(h);
        events.ev.day = { a: true, b: true };
        sfx('ok');
        closeWin();
      })
    )
  );
  sec(root, '天気', [
    btn('晴れ', () => {
      weather.force = 0;
      closeWin();
    }),
    btn('夕立', () => {
      weather.force = 1;
      closeWin();
    }),
    btn('自動に もどす', () => {
      weather.force = null;
      closeWin();
    })
  ]);
  sec(root, 'ぼく', [
    btn('おこづかい ＋10000円', () => {
      life.yen += 10000;
      saveLife();
      sfx('yen');
      drawWin();
    }),
    btn('おこづかい ＋100000円', () => {
      life.yen += 100000;
      saveLife();
      sfx('yen');
      drawWin();
    }),
    btn('体力 まんたん', () => {
      life.hp = MAXHP;
      life.food = 100;
      saveLife();
      sfx('heal');
    }),
    btn(
      events.god() ? '無敵：オン' : '無敵：オフ',
      () => {
        events.god(!events.god());
        drawWin();
      },
      events.god() ? 'on' : ''
    ),
    btn(
      events.auto() ? '自動の 襲来：オン' : '自動の 襲来：オフ',
      () => {
        events.auto(!events.auto());
        drawWin();
      },
      events.auto() ? 'on' : ''
    ),
    btn('もちものを ぜんぶ 9こ', () => {
      for (const k in ITEMS) bag.n[k] = MAX;
      saveBag();
      sfx('ok');
      say('もちもの', 'ぜんぶ 9こに しました。');
    }),
    btn('虫と 魚を 1ぴきずつ 登録', () => {
      for (const [kind, T] of [
        ['bug', BUGS],
        ['fish', FISH]
      ]) {
        const k = Object.keys(T).find(q => !A.isReg(kind, q));
        if (k) {
          caught(kind, k, size(T[k]), life.day);
          register(kind, k);
          A.mark(kind, k);
        }
      }
      sfx('ok');
      drawWin();
    })
  ]);
  const P = PLACE,
    S = [
      ['うち', P.home.x + 1, P.home.z + 10.5],
      ['展望台', null],
      ['滝', null],
      ['学校', P.school.x, P.school.z + 12],
      ['神社', P.shrine.x, P.shrine.z + 6],
      ['駅', P.station.x + 20, P.station.z - 14],
      ['駄菓子屋', 20, -14],
      ['赤い橋', 180.5, -89],
      ['おばあちゃんち', P.baa.x, P.baa.z + 10],
      ['南の 田んぼ', -14, 120],
      ['車屋', P.cars.x, P.cars.z + 14],
      ['お墓', props.grave.x + 8, props.grave.z + 4]
    ];
  sec(
    root,
    'ワープ',
    S.map(([t, x, z]) =>
      btn(t, () => {
        if (on) {
          say('襲来中は ワープできません');
          return;
        }
        if (t === '展望台') {
          const d = props.deck,
            [a, b] = d.L(-0.5, 1.2);
          warp(a, b, d.ry - Math.PI / 2, d.up);
        } else if (t === '滝') {
          const f = A.fall();
          warp(f[0], f[1], f[2]);
        } else warp(x, z);
      })
    )
  );
}
void give;
