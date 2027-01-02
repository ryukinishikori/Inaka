// ゲームの テスト。GROUPS の 1つの group は、1つの 画面を 使いまわして 上から 順に 動かす。
//   save = はじめに 入れておく 記録　tests = [名前, する こと]…
// する ことの 中：w.ev(関数, 引数) = 画面の 中で 動かす　run(秒) = ゲームの 時間を すすめる
import assert from 'node:assert/strict';
import { battle } from './bot.mjs';

const KNOW = { 'natsu-start': 5, 'natsu-tut2': 1 }, // 案内と れんしゅうは もう おわった ことに する
  KINDS = ['giant', 'alien', 'kaiju', 'dokuro', 'tako', 'tanabata', 'suika', 'ryu', 'raibo'],
  life = o => ({ ...KNOW, 'natsu-life': o });

// 画面に 出ている 部品の 場所（たて持ちでは 画面が まわるので、ゲームの 中の 座標に なおす）
const PARTS = [
  'mini',
  'stat',
  'btns',
  'tipCard',
  'btRad',
  'bt',
  'act',
  'sub',
  'go',
  'b3',
  'b4',
  'b5',
  'pedal',
  'steer',
  'spd',
  'stick'
];
const where = ids => {
  const A = document.getElementById('app').getBoundingClientRect(),
    rot = document.getElementById('app').classList.contains('rot'),
    out = {};
  for (const id of ids) {
    const e = document.getElementById(id),
      r = e.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
    out[id] = rot ? [r.y, A.right - r.right, r.height, r.width] : [r.x, r.y, r.width, r.height];
  }
  return [out, rot ? [A.height, A.width] : [A.width, A.height]];
};
const hits = ([o, [W, H]]) => {
  const k = Object.keys(o),
    bad = [];
  for (const a of k) {
    const [x, y, w, h] = o[a];
    if (x < 0 || y < 0 || x + w > W + 1 || y + h > H + 1) bad.push(`${a} が はみ出す`);
    for (const b of k)
      if (a < b) {
        const [X, Y, Q, E] = o[b];
        if (Math.min(x + w, X + Q) - Math.max(x, X) > 1 && Math.min(y + h, Y + E) - Math.max(y, Y) > 1)
          bad.push(`${a} と ${b} が 重なる`);
      }
  }
  return bad;
};
const press = (id, type, x, y, n = 1) =>
  document
    .getElementById(id)
    .dispatchEvent(new PointerEvent(type, { pointerId: n, clientX: x, clientY: y, bubbles: true, cancelable: true }));
const buttons = {
  name: '操作の ボタン',
  save: KNOW,
  tests: [
    [
      'はじめの 画面：4しゅるいの 影。おすと 朝の うちから',
      async w => {
        await w.page.reload();
        await w.ready();
        const r = await w.ev(async () => {
          const T = await import('./js/title.js'),
            g = __game,
            h1 = document.querySelector('#title h1');
          window.requestAnimationFrame = () => 0;
          const seen = [];
          for (const k of ['giant', 'kaiju', 'ship', 'dokuro']) {
            T.endTitle();
            T.initTitle(g.scene, k);
            for (let i = 0; i < 5; i++) g.tick(0.05, 0.05, performance.now() + i * 50);
            g.paintFrame(performance.now());
            seen.push(g.time.hour.toFixed(0));
          }
          return [h1.textContent, h1.getAttribute('aria-label'), seen.join()];
        });
        assert.deepEqual(r, ['日向町の平和な夏休み。', '日向町の平和な夏休み。', '18,18,18,18']);
        await w.begin();
        const [hour, far, on] = await w.ev(() => {
          const g = __game,
            p = g.player.pos;
          run(0.2);
          return [g.time.hour, Math.hypot(p.x + 85, p.z + 21), document.querySelector('.titling')];
        });
        assert.ok(hour < 9, `朝に もどる ${hour}`);
        assert.ok(far < 25, `うちの 前 ${far}`);
        assert.equal(on, null);
      }
    ],
    [
      '地図は 左上。さわると ひらく',
      async w => {
        const [o, [W, H]] = await w.ev(f => {
          __game.player.pos.set(8, __game.S(8, 40), 40);
          run(0.5);
          return eval(f)(['mini', 'stick']);
        }, `(${where})`);
        assert.ok(o.mini[0] < W * 0.2 && o.mini[1] + o.mini[3] < H * 0.34, `左上 ${o.mini}`);
        assert.ok(o.stick[1] > o.mini[1] + o.mini[3] + 30, 'スティックと はなれている');
        await w.page.tap('#mini');
        assert.equal(await w.ev(() => document.getElementById('map').hidden), false);
        await w.ev(() => document.getElementById('mapX').click());
      }
    ],
    [
      '虫あみの ボタンは かわらず、はなす・入るは 黄色い ボタン',
      async w => {
        const r = await w.ev(() => {
          const g = __game,
            P = g.player,
            at = () => [
              document.getElementById('act').textContent,
              document.getElementById('go').hidden ? '' : document.getElementById('go').textContent
            ],
            out = {};
          P.pos.set(-60, g.S(-60, 130), 130);
          run(0.5);
          out.free = at();
          const o = g.ROOMS.home.out;
          P.pos.set(o[0], g.S(o[0], o[1]), o[1]);
          run(0.5);
          out.door = at();
          g.play.hit();
          run(0.3);
          out.swing = [P.swing > 0, g.room.key];
          run(1.5);
          g.play.go();
          run(2);
          out.inn = [g.room.key, document.getElementById('act').hidden];
          g.play.cancelMode();
          g.goOut();
          run(2);
          return out;
        });
        assert.deepEqual(r.free, ['虫あみ', '']);
        assert.equal(r.door[0], '虫あみ');
        assert.ok(r.door[1], '入る ボタンが 出る');
        assert.deepEqual(r.swing, [true, null], 'あみは ふるだけで、入らない');
        assert.deepEqual(r.inn, ['home', true]);
      }
    ],
    [
      '車：左の ↑↓で 走る・止まる、右の ←→で まがる（指を すべらせても きく）',
      async w => {
        for (const tall of [false, true]) {
          await w.size(...(tall ? [390, 844] : [844, 390]));
          const r = await w.ev(async f => {
            const T = await import('./js/traffic.js'),
              g = __game,
              P = g.player,
              press = eval(f),
              mid = k => {
                const b = document.querySelector(`.drv [data-k=${k}]`).getBoundingClientRect();
                return [b.x + b.width / 2, b.y + b.height / 2];
              };
            T.putCar('keicar', 60, 160, 0);
            T.ride();
            run(0.5);
            const c = P.car,
              out = [];
            press('pedal', 'pointerdown', ...mid('f'), 1);
            run(1.5);
            out.push(c.v > 5);
            const a = c.a;
            press('steer', 'pointerdown', ...mid('l'), 2);
            run(0.4);
            out.push(c.a > a + 0.05);
            const b = c.a;
            press('steer', 'pointermove', ...mid('r'), 2); // はなさずに となりへ
            run(0.6);
            out.push(c.a < b - 0.05);
            press('steer', 'pointerup', ...mid('r'), 2);
            run(0.3);
            out.push(c.st === 0);
            press('pedal', 'pointermove', ...mid('b'), 1);
            run(3);
            out.push(c.v < -2);
            press('pedal', 'pointerup', ...mid('b'), 1);
            run(3);
            out.push(Math.abs(c.v) < 0.1);
            g.play.sub();
            run(0.3);
            out.push(!P.car && document.getElementById('pedal').hidden && !document.getElementById('act').hidden);
            T.putCar(null);
            return out;
          }, `(${press})`);
          assert.deepEqual(r, Array(7).fill(true), tall ? 'たて持ち' : 'よこ持ち');
        }
        await w.size(844, 390);
      }
    ],
    [
      'どの 大きさの 画面・ボタンでも、重ならない・はみ出さない',
      async w => {
        const bad = new Set();
        for (const scene of ['free', 'drive', 'fight', 'fightgo', 'fightcar']) {
          await w.ev(async scene => {
            const T = await import('./js/traffic.js'),
              g = __game,
              P = g.player;
            g.life.hp = 55; // 体力と おなかの 線も 出しておく
            g.life.food = 10;
            if (scene === 'free') {
              const o = g.ROOMS.home.out;
              P.pos.set(o[0], g.S(o[0], o[1]), o[1]);
            } else if (scene === 'drive') {
              T.putCar('keicar', 60, 160, 0);
              T.ride();
            } else if (scene === 'fight') {
              T.getOff();
              T.putCar(null);
              g.events.start('giant');
              run(7.3);
              g.events.dev('skip');
              run(4);
            } else if (scene === 'fightgo') T.putCar('keicar', P.pos.x + 2, P.pos.z, 0);
            else T.ride();
            run(0.5);
          }, scene);
          for (const [W, H] of [
            [568, 320],
            [667, 375],
            [844, 390],
            [1024, 768]
          ]) {
            await w.size(W, H);
            for (const size of [0, 1, 2, 3])
              for (const left of [0, 1]) {
                const q = await w.ev(
                  async ([f, size, left, ids]) => {
                    const { setOpt } = await import('./js/options.js');
                    setOpt('size', size);
                    setOpt('left', left);
                    run(0.05);
                    return eval(f)(ids);
                  },
                  [`(${where})`, size, left, PARTS]
                );
                for (const b of hits(q)) bad.add(`${scene} ${W}×${H} 大きさ${size}${left ? ' 左きき' : ''}：${b}`);
              }
          }
        }
        await w.ev(async () => {
          const { setOpt } = await import('./js/options.js'),
            T = await import('./js/traffic.js');
          setOpt('size', 1);
          setOpt('left', 0);
          T.getOff();
          T.putCar(null);
          __game.events.dev('stop');
          run(1);
        });
        await w.size(844, 390);
        assert.deepEqual([...bad], []);
      }
    ]
  ]
};

const first = {
  name: 'はじめて',
  tests: [
    [
      '外の サイトに たよらない',
      async w => {
        assert.deepEqual(w.outside, []);
        assert.match(await w.page.title(), /^日向町の平和な夏休み。$/);
      }
    ],
    [
      'せつめいの カード → 5つの 案内 → ごほうび',
      async w => {
        const step = () => w.ev(() => Number(localStorage.getItem('natsu-start')));
        await w.ev(() => run(1.5));
        assert.match(await w.ev(() => card()), /8月31日/);
        await w.ev(() => tapCard());
        assert.equal(await step(), 0);
        await w.ev(() => {
          for (let i = 0; i < 90; i++) {
            __game.player.pos.x += 0.1;
            run(0.05);
          }
        });
        assert.equal(await step(), 1, '歩いた');
        await w.ev(() => {
          for (let i = 0; i < 40; i++) {
            __game.cam.yaw += 0.05;
            run(0.05);
          }
        });
        assert.equal(await step(), 2, '見まわした');
        await w.ev(() => {
          __game.play.log.bugs.abura = 1;
          run(0.3);
        });
        assert.equal(await step(), 3, '虫を とった');
        await w.ev(() => {
          __game.play.log.game.kaki = { b: 1, m: 1, n: 1 };
          run(0.3);
        });
        assert.equal(await step(), 4, 'ゲームで あそんだ');
        const before = await w.ev(() => __game.life.yen);
        await w.ev(() => {
          __game.openTown();
          tapCard('.cbtn button');
          run(0.3);
        });
        assert.equal(await step(), 5, '看板を 見た');
        assert.equal(await w.ev(() => __game.life.yen), before + 500);
      }
    ],
    [
      '1日めは 襲来が 来ない',
      async w => {
        const kind = await w.ev(() => {
          __game.events.auto(true);
          for (let i = 0; i < 20; i++) run(10, 0.25);
          __game.events.auto(false);
          return __game.events.ev.kind || '';
        });
        assert.equal(kind, '');
      }
    ]
  ]
};

const money = {
  name: 'お金',
  save: life({ yen: 1000, city: { done: ['ginza', 'bank', 'ekimae', 'apart', 'asobi', 'dept'] } }),
  tests: [
    [
      'ねるだけでは ふえない',
      async w => {
        const [a, b] = await w.ev(() => {
          const g = __game;
          run(1);
          g.life.city.sec = 0;
          const from = g.life.yen;
          for (let i = 0; i < 5; i++) {
            g.play.morning();
            run(1);
          }
          return [from, g.life.yen];
        });
        assert.ok(b - a < 100, `5日 ねたら ${b - a}円 ふえた`);
      }
    ],
    [
      '起きて 遊んだ 時間の ぶんだけ 町の 収入が 入る',
      async w => {
        const got = await w.ev(() => {
          const g = __game,
            f = sec => {
              g.life.city.sec = sec;
              const from = g.life.yen;
              g.play.morning();
              run(1);
              return g.life.yen - from;
            };
          return [f(300), f(600)];
        });
        assert.ok(got[0] > 1000, `半日 ${got[0]}円`);
        assert.ok(Math.abs(got[1] - got[0] * 2) < got[0] * 0.05, `半日 ${got[0]}円・1日 ${got[1]}円`);
      }
    ],
    [
      'かき氷は 1日 1ぱい。同じ ミニゲームを くり返すと おこづかいが へる',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            P = g.play,
            { GAMES } = await import('./js/games.js'),
            one = id => {
              P.cancelMode();
              run(0.3);
              P.startGame(id);
              tapCard();
              run(4);
              P.inGame().finish(99);
              const y = g.life.yen;
              for (let i = 0; i < 60 && P.inGame()?.st !== 'result'; i++) run(0.4);
              const b = [...document.querySelectorAll('#cardIn .cbtn button')].map(e => e.textContent);
              P.cancelMode();
              return [g.life.yen - y, b.length];
            };
          const kaki = [GAMES.kaki.sold(), one('kaki')[1], GAMES.kaki.sold()];
          g.life.day++;
          kaki.push(GAMES.kaki.sold());
          const pk = [one('pk'), one('pk'), one('pk'), one('pk')].map(q => q[0]);
          return { kaki, pk };
        });
        assert.deepEqual(r.kaki, [false, 1, true, false]);
        assert.ok(r.pk[0] > r.pk[1] && r.pk[1] > r.pk[2] && r.pk[2] > r.pk[3] && r.pk[3] > 0, r.pk.join(' '));
      }
    ],
    [
      '強盗で つかまると 罰金',
      async w => {
        const [from, to] = await w.ev(async () => {
          const { heistDbg: H } = await import('./js/heist.js'),
            g = __game,
            P = g.player;
          g.setRoomT(null);
          g.time.set(11);
          run(3);
          const [x, z, f] = H.SHOPS.dept.at();
          P.pos.set(x, g.S(x, z), z);
          P.face = f + Math.PI;
          if (card()) tapCard();
          run(1);
          g.life.yen = 50000;
          g.play.act(); // 店の まえの ボタン
          run(0.3);
          tapCard('.list button');
          for (let i = 0; i < 400 && g.life.yen === 50000; i++) run(0.3); // 立ったまま にげない
          run(12);
          return [50000, g.life.yen];
        });
        assert.equal(from - to, 10000);
      }
    ],
    [
      '昼に ふとんで 朝まで ねられない',
      async w => {
        const off = await w.ev(() => {
          const g = __game;
          g.time.set(13);
          g.setRoomT('home');
          g.play.morning();
          run(1);
          g.time.set(13);
          run(0.3);
          g.play.act();
          run(0.3);
          return [...document.querySelectorAll('#cardIn .list button')].map(b => [b.textContent, b.disabled]);
        });
        const all = off.find(b => b[0].includes('朝まで'));
        assert.ok(all, 'ふとんの 画面が ひらく');
        assert.equal(all[1], true);
        await w.ev(() => tapCard('.cbtn button'));
      }
    ]
  ]
};

const pause = {
  name: '止める',
  save: KNOW,
  tests: [
    [
      'メニューを ひらいている あいだは、タイマーも 止まる',
      async w => {
        const r = await w.ev(async () => {
          const { later } = await import('./js/timer.js');
          let n = 0;
          later(1, () => n++);
          document.getElementById('menuBtn').click();
          run(5);
          const shut = n;
          document.getElementById('winX').click();
          run(1.5);
          return [shut, n];
        });
        assert.deepEqual(r, [0, 1]);
      }
    ],
    [
      'メニューを ひらいている あいだは、時刻も すすまない',
      async w => {
        const d = await w.ev(() => {
          document.getElementById('menuBtn').click();
          const a = __game.time.hour;
          run(20);
          document.getElementById('winX').click();
          return __game.time.hour - a;
        });
        assert.equal(d, 0);
      }
    ]
  ]
};

const endings = {
  name: 'エンディング',
  save: life({ day: 31, yen: 5000, wins: 3 }),
  tests: [
    [
      '8月31日の 夜 → 花火 → 通知表 → もういちど 8月1日',
      async w => {
        const text = await w.ev(() => {
          __game.time.set(19.9);
          run(34);
          return card();
        });
        assert.match(text, /通知表/);
        const r = await w.ev(() => {
          tapCard();
          run(3);
          return [__game.life.day, __game.life.ended, __game.life.yen >= 5000, __game.room.key];
        });
        assert.deepEqual(r, [32, 1, true, 'home']);
      }
    ],
    [
      '大都会 完成の 映像は 1回だけ',
      async w => {
        const r = await w.ev(() => {
          __game.setRoomT(null);
          __game.devTown('all');
          run(24);
          const t = card();
          tapCard();
          run(4);
          return [t, card(), __game.life.metro];
        });
        assert.match(r[0], /大都会 ヒナタ/);
        assert.deepEqual(r.slice(1), ['', 1]);
      }
    ]
  ]
};

const setting = {
  name: 'せってい',
  save: KNOW,
  tests: [
    [
      'ふりがなの 読み',
      async w => {
        const L = {
          '一日に 二百回 押す。日が くれる。':
            '一(いち)日(にち)に 二(に)百(ひゃく)回(かい) 押(お)す。日(ひ)が くれる。',
          '宇宙人が 三人、村の 人と 二人で':
            '宇宙(うちゅう)人(じん)が 三(さん)人(にん)、村(むら)の 人(ひと)と 二人(ふたり)で',
          '山の主が 来た。だれも 来ない。': '山(やま)の主(ぬし)が 来(き)た。だれも 来(こ)ない。'
        };
        const got = await w.ev(async L => {
          const { furigana } = await import('./js/ruby.js');
          return L.map(s =>
            furigana(s, false)
              .map(([t, r]) => t + (r && `(${r})`))
              .join('')
          );
        }, Object.keys(L));
        assert.deepEqual(got, Object.values(L));
      }
    ],
    [
      '左ききに すると、スティックが 右・ボタンが 左',
      async w => {
        const x = await w.ev(async () => {
          const { setOpt } = await import('./js/options.js');
          setOpt('left', 1);
          const at = id => document.getElementById(id).getBoundingClientRect().left;
          const r = [at('act'), at('stick')];
          setOpt('left', 0);
          return [...r, at('act'), at('stick')];
        });
        assert.ok(x[0] < x[1] && x[2] > x[3], x.join());
      }
    ],
    [
      '音の 大きさと、ゆれの ひかえめ',
      async w => {
        const [loud, off, shake, calm] = await w.ev(async () => {
          const { levels, sfx } = await import('./js/audio.js'),
            { setOpt } = await import('./js/options.js'),
            g = __game;
          const level = async v => {
            setOpt('bgm', v);
            setOpt('se', v);
            // 音が 鳴っていない あいだ、ブラウザは その 通り道を 休ませて、表示が 古いままに なる。鳴らしながら はかる
            for (let i = 0; i < 10; i++) {
              sfx('ok');
              await new Promise(f => setTimeout(f, 60));
            }
            return levels();
          };
          const swing = c => {
            setOpt('calm', c);
            run(2);
            const from = g.camera.position.clone();
            let most = 0;
            for (let i = 0; i < 20; i++) {
              g.player.shake = 1;
              run(0.05);
              most = Math.max(most, g.camera.position.distanceTo(from));
            }
            return most;
          };
          return [await level(1), await level(0), swing(0), swing(1)];
        });
        assert.ok(loud[0] > 0.5 && loud[1] > 1 && off[0] < 0.01 && off[1] < 0.01, `${loud} → ${off}`);
        assert.ok(shake > 0.05 && calm < shake * 0.3, `ゆれ ${shake} → ${calm}`);
      }
    ],
    [
      '小さすぎる 文字（11px みまん）と ボタン（44px みまん）が ない',
      async w => {
        const bad = await w.ev(() => {
          const out = new Set(),
            seen = e =>
              e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
              e.getBoundingClientRect().width > 2;
          const look = where => {
            const t = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
            while (t.nextNode()) {
              const e = t.currentNode.parentElement,
                s = t.currentNode.textContent.trim();
              if (s && seen(e) && !e.closest('rt') && parseFloat(getComputedStyle(e).fontSize) < 11)
                out.add(`${where}：文字「${s}」`);
            }
            for (const b of document.querySelectorAll('button')) {
              if (!seen(b) || b.id === 'tipCard' || getComputedStyle(b).pointerEvents === 'none') continue;
              const r = b.getBoundingClientRect();
              if (Math.min(r.width, r.height) < 42.5)
                out.add(`${where}：ボタン「${b.textContent}」${r.width | 0}×${r.height | 0}`);
            }
          };
          look('はじめ');
          for (const id of ['menuBtn', 'bagBtn', 'zukBtn']) {
            document.getElementById(id).click();
            for (let i = 0; i < document.querySelectorAll('#winTabs button').length; i++) {
              document.querySelectorAll('#winTabs button')[i].click();
              look(id + i);
            }
            document.getElementById('winX').click();
            run(0.2);
          }
          document.getElementById('bookBtn').click();
          look('絵日記');
          document.getElementById('closeBtn').click();
          run(0.2);
          __game.openTown();
          look('町づくり');
          tapCard('.cbtn button');
          return [...out];
        });
        assert.deepEqual(bad, []);
      }
    ],
    [
      'はじめから：記録は 消えて、せっていは のこる',
      async w => {
        await w.ev(async () => {
          const { setOpt } = await import('./js/options.js');
          setOpt('size', 3);
          __game.life.yen = 77777;
          __game.life.day = 9;
          run(3);
          document.getElementById('menuBtn').click();
        });
        const press = t =>
          w.ev(t => [...document.querySelectorAll('#winBody button')].find(b => plain(b).includes(t)).click(), t);
        await press('記録を消して');
        await Promise.all([w.page.waitForEvent('framenavigated'), press('ぜんぶ消して')]);
        await w.begin();
        const r = await w.ev(async () => {
          const { opt } = await import('./js/options.js');
          return [__game.life.yen, __game.life.day, opt('size')];
        });
        assert.deepEqual(r, [300, 1, 3]);
      }
    ]
  ]
};

const broken = {
  name: 'こわれた 記録',
  save: {
    ...KNOW,
    'natsu-life': '{"yen":"たくさん","day":-5,"city":[1,2],"graves":"x"}',
    'natsu-play': '[[[',
    'natsu-bag': '{"n":null}',
    'natsu-zukan': '5',
    'natsu-opt': '{"lv":"x","size":99}',
    'natsu-diary': 'null'
  },
  tests: [
    [
      'それでも ゲームが はじまる',
      async w => {
        const r = await w.ev(() => {
          run(3);
          return [__game.life.yen, __game.life.day];
        });
        assert.deepEqual(r, [300, 1]);
      }
    ],
    [
      '読みこみが 1回 しくじっても、もう一度 取りに いって はじめられる',
      async w => {
        const seen = {};
        await w.page.route(/(models5\.glb|rooms\.json|wood\.webp|people\/mom\.glb)(\?|$)/, r => {
          const u = r.request().url().split('?')[0];
          seen[u] = (seen[u] || 0) + 1;
          return seen[u] > 1 ? r.continue() : r.abort();
        });
        await w.page.reload();
        await w.ready();
        // あとから 読む ものが ぜんぶ 届いても、文字は そのまま
        await w.ev(async () => {
          const A = await import('./js/assets.js');
          for (let i = 0; i < 300 && !(A.PEOPLE.raibo && A.hasModel('yubi')); i++)
            await new Promise(r => setTimeout(r, 100));
          await new Promise(r => setTimeout(r, 500));
        });
        assert.match(await w.ev(() => document.getElementById('msg').textContent), /^タップ/);
        assert.deepEqual(Object.values(seen), [2, 2, 2, 2]);
        w.errors.length = 0; // わざと しくじらせた ぶん
      }
    ]
  ]
};

// アプリを 落として、もう一度 ひらく
const again = {
  name: 'つづきから',
  save: life({ day: 4, yen: 1234, cars: ['keitora'], car: 'keitora' }),
  tests: [
    [
      'とじて ひらいても、日・時刻・場所・自転車・車・お金が そのまま',
      async w => {
        const spot = f =>
          w.ev(f || (() => {}), 0).then(() =>
            w.ev(() => {
              const g = __game,
                p = g.player.pos,
                b = g.bikeObj.position,
                c = g.mine.c.g.position;
              return [g.life.day, g.life.yen, g.time.sec, p.x, p.z, b.x, b.z, c.x, c.z].map(Math.round);
            })
          );
        const was = await spot(() => {
          const g = __game;
          run(1);
          g.time.set(15);
          g.player.pos.set(-14, g.S(-14, 146), 146);
          g.bikeObj.position.set(-16, 0, 145);
          run(3);
        });
        assert.ok(was[2] > 300, String(was));
        await w.page.reload();
        await w.ready();
        const msg = await w.ev(() => document.getElementById('msg').textContent);
        assert.match(msg, /つづきから8月4日.*昼.*15:/);
        await w.begin();
        const now = await spot(() => run(0.1));
        now.forEach((v, i) => assert.ok(Math.abs(v - was[i]) <= 2, `${was} → ${now}`));
      }
    ],
    [
      '家の 中で とじても、家の 中から。戦いの とちゅうで とじたら、そのまえの 場所から',
      async w => {
        const r = await w.ev(() => {
          const g = __game;
          g.goIn('home');
          run(4);
          return [g.room.key, g.player.pos.x];
        });
        assert.equal(r[0], 'home');
        await w.page.reload();
        await w.begin();
        const q = await w.ev(() => {
          run(0.2);
          const g = __game,
            out = [g.room.key, g.player.pos.x];
          g.goOut();
          run(3);
          g.events.start('giant');
          run(9);
          dispatchEvent(new Event('natsu-keep'));
          out.push(g.events.busy());
          return out;
        });
        assert.deepEqual([q[0], Math.round(q[1]), q[2]], ['home', Math.round(r[1]), true]);
        await w.page.reload();
        await w.begin();
        const e = await w.ev(() => {
          run(0.2);
          const g = __game,
            p = g.player.pos;
          return [g.events.busy(), g.room.key, Math.hypot(p.x + 85, p.z + 21)];
        });
        assert.deepEqual(e.slice(0, 2), [false, null]);
        assert.ok(e[2] < 12, `家の まえ ${e[2]}`);
      }
    ]
  ]
};

// 2027年1月より 前の 版の 記録（案内・日にち・せっていが まだ なかった ころ）
const older = {
  name: '前の 版の 記録',
  save: {
    'natsu-life': {
      hp: 80,
      food: 60,
      yen: 43210,
      day: 45,
      wins: 7,
      graves: [],
      cars: [],
      city: { done: ['ginza', 'bank', 'ekimae', 'apart'], broken: [], paid: 45, rob: {} }
    },
    'natsu-play': { fun: { sleep: 1 }, game: { kaki: { b: 21, m: 2, n: 3 } }, bugs: { abura: 4 } },
    'natsu-tut2': '1',
    'natsu-bgm': '0'
  },
  tests: [
    [
      'お金・町・メダルが のこり、2回めの 夏の 8月14日に なる',
      async w => {
        const r = await w.ev(async () => {
          const { opt } = await import('./js/options.js'),
            { dayOf, summer } = await import('./js/store.js'),
            g = __game;
          run(3);
          const text = card();
          if (text) tapCard();
          run(1);
          return [
            g.life.yen,
            g.life.city.done.length,
            g.play.log.game.kaki.m,
            [dayOf(g.life.day), summer(g.life.day)],
            opt('bgm'),
            text
          ];
        });
        assert.deepEqual(r.slice(0, 4), [43210, 4, 2, [14, 2]]);
        assert.equal(r[4], 0);
        assert.equal(r[5], '', 'はじめての 案内は 出ない');
      }
    ]
  ]
};

// ミニゲーム：はじめて、てきとうに さわって、さいごまで 行く
const games = [0, 1, 2].map(part => ({
  name: `ミニゲーム${part + 1}`,
  save: { ...KNOW, 'natsu-q': 0 }, // かるい 画質
  tests: [
    [
      'ぜんぶ はじまって、ぜんぶ おわる',
      async w => {
        const bad = await w.ev(part => {
          const out = [],
            P = __game.play,
            L = Object.keys(P.GAMES)
              .filter(k => !P.GAMES[k].far) // 町の 外の ゲームは「町の 外」で
              .filter((_, i) => i % 3 === part);
          for (const id of L) {
            try {
              if (card()) tapCard(); // 虫とりの あとの「図鑑に のせる」など
              P.startGame(id);
              run(0.2);
              tapCard();
              let t = 0;
              // 歩いたり えらんだり しないと すすまない ゲームは、しばらく 動かして から 点を 入れて おわらせる
              const end = ['kimo', 'order', 'daruma', 'news'].includes(id) ? 25 : 1e9;
              while (t < 240 && P.inGame() && P.inGame().st !== 'result') {
                P.act();
                P.actUp();
                document.querySelector('#gmPick button')?.dispatchEvent(new PointerEvent('pointerdown'));
                run(0.5, 1 / 15);
                t += 0.5;
                if (t > end) P.inGame()?.finish(P.GAMES[id].medal[1]);
              }
              if (!P.inGame()) out.push(`${id} とちゅうで 消えた`);
              else if (t >= 240) out.push(`${id} 240秒 たっても おわらない`);
              P.cancelMode();
              run(0.3);
            } catch (e) {
              out.push(`${id} ${e.stack.split('\n').slice(0, 2).join(' ')}`);
              P.cancelMode();
            }
          }
          return out;
        }, part);
        assert.deepEqual(bad, []);
      }
    ]
  ]
}));

const miru = {
  name: '見物人',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      'ゲームが はじまると 村の 人が あつまり、できると よろこぶ。はじめての 金メダルで 胴上げ、おわると もとの 場所へ',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            P = g.play,
            { POSE } = await import('./js/rig.js');
          g.time.set(11);
          warp(-92, -60, 0);
          run(0.5);
          P.startGame('pk');
          const was = new Map(g.npcs.map(n => [n.id, n.pos.clone()]));
          tapCard();
          run(4);
          const G = P.inGame(),
            L = G.gal.L.map(o => o.n),
            p = g.player.pos,
            d = L.map(n => n.pos.distanceTo(p)),
            face = L.every(n => Math.abs(Math.sin(n.face - Math.atan2(p.x - n.pos.x, p.z - n.pos.z))) < 0.3);
          for (let i = 0; i < 3; i++) G.pop('ゴール！', 'ok');
          run(0.5);
          const joy = L.filter(n => n.act === POSE.cheer).length,
            ren = document.getElementById('gmPop').dataset.ren;
          G.finish(99);
          let top = 0;
          for (let i = 0; i < 60 && G.st !== 'result'; i++) {
            run(0.1);
            top = Math.max(top, g.player.lift);
          }
          const kami = document.querySelectorAll('.kami i').length;
          P.cancelMode();
          // 歩いて いた 人は、あつまるまでに 1〜2歩 すすんで いる
          const back = L.every(n => n.pos.distanceTo(was.get(n.id)) < 0.5 && !n.ctrl);
          return {
            n: L.length,
            d: [Math.min(...d), Math.max(...d)],
            face,
            joy,
            ren,
            top,
            kami,
            back,
            lift: g.player.lift,
            pose: g.player.pose
          };
        });
        assert.ok(r.n >= 3 && r.d[0] > 1.5 && r.d[1] < 12, JSON.stringify(r));
        assert.ok(r.face && r.joy >= 3, JSON.stringify(r));
        assert.equal(r.ren, '3れんぞく');
        assert.ok(r.top > 1.8 && r.kami > 40, JSON.stringify(r));
        assert.ok(r.back && !r.lift && !r.pose, JSON.stringify(r));
      }
    ]
  ]
};

// 指の うごき：ほんとうに 画面を なぞって 遊ぶ（よこ向き・たて向き）
const touch = {
  name: '指の うごき',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      'はらう・左右こうご・まわす・ひっぱる が、画面を なぞると きく',
      async w => {
        const start = id =>
            w.ev(id => {
              const P = __game.play;
              P.cancelMode();
              run(0.3);
              P.startGame(id);
              run(0.2);
              tapCard();
              run(3.2);
            }, id),
          m = w.page.mouse,
          step = () => w.ev(() => run(0.05)),
          // 指の 速さが だいじな うごき：機械が おそくても、いつも 1秒に 60回の 速さで なぞる
          trace = P =>
            w.ev(P => {
              const e = document.elementFromPoint(...P[0]),
                t0 = performance.now(),
                go = (type, [x, y], i) => {
                  const v = new PointerEvent(type, {
                    pointerId: 9,
                    clientX: x,
                    clientY: y,
                    bubbles: true,
                    cancelable: true
                  });
                  Object.defineProperty(v, 'timeStamp', { value: t0 + (i * 1000) / 60 });
                  e.dispatchEvent(v);
                };
              go('pointerdown', P[0], 0);
              P.slice(1).forEach((q, i) => go('pointermove', q, i + 1));
              const v = __game.play.inGame().v;
              go('pointerup', P.at(-1), P.length);
              return v;
            }, P);
        for (const tall of [false, true]) {
          await w.size(...(tall ? [390, 844] : [844, 390]));
          const at = (x, y) => (tall ? [390 - y, x] : [x, y]); // ゲーム画面の 場所 → 本当の 画面の 場所
          await start('pk');
          await trace(Array.from({ length: 6 }, (_, i) => at(600 + i * 8, 300 - i * 24)));
          const pk = await w.ev(() => {
            const g = __game.play.inGame();
            return [g.st2, g.tz - g.b.position.z > 0.2, g.ty > g.y + 0.3];
          });
          assert.deepEqual(pk, ['fly', true, true], `${tall ? 'たて' : 'よこ'}：上へ はらうと、その 向きに シュート`);

          await start('run50');
          for (let i = 0; i < 12; i++) {
            await m.move(...at(i % 2 ? 700 : 140, 330));
            await m.down();
            await m.up();
            await step();
          }
          assert.ok((await w.ev(() => __game.play.inGame().v)) > 3, '左右 こうごに おすと 走る');
          for (let i = 0; i < 6; i++) {
            await m.down();
            await m.up();
          }
          assert.ok((await w.ev(() => __game.play.inGame().v)) < 3, 'おなじ 足ばかりだと もつれる');

          await start('race');
          const spin = await trace(
            Array.from({ length: 41 }, (_, i) => at(500 + Math.cos(i / 3) * 60, 220 + Math.sin(i / 3) * 60))
          );
          assert.ok(spin > 4, `くるくる まわすと こげる（${spin}）`);

          await start('soko');
          await m.move(...at(400, 320));
          await m.down();
          for (let i = 1; i <= 8; i++) {
            await m.move(...at(400, 320 - i * 14));
            await step();
          }
          for (let i = 1; i <= 8; i++) {
            await m.move(...at(400 + i * 19, 208));
            await step();
          }
          await w.ev(() => run(0.5));
          await m.up();
          await w.ev(() => run(0.8));
          assert.equal(await w.ev(() => __game.play.inGame().score), 1, 'たわらを つかんで 上に のせる');
        }
        await w.ev(() => __game.play.cancelMode());
      }
    ],
    [
      'せんしゃ：どろを こすると おちる',
      async w => {
        await w.size(844, 390);
        const r = await w.ev(async () => {
          const T = await import('/js/touch.js'),
            P = __game.play;
          P.cancelMode();
          run(0.3);
          P.startGame('wash');
          run(0.2);
          tapCard();
          run(3.2);
          const g = P.inGame(),
            n = g.mud.length;
          let t = 0;
          for (let i = 0; i < 900 && g.on; i++) {
            const m = g.mud.find(m => m.k > 0);
            if (!m) break;
            const [x, y] = g.seen(m.m.position);
            if (!i) T.press(x, y, t);
            T.slide(x + Math.sin(i * 0.8) * 0.08, y, (t += 0.05));
            run(0.05);
          }
          return [n > 9, g.mud.every(m => m.k <= 0), g.st !== 'run'];
        });
        assert.deepEqual(r, [true, true, true]);
      }
    ]
  ]
};

// 村の 暮らし・見た目：直した ところが、また こわれて いないか
// 体の 動きと 当たり判定（校庭で ためす）
const bodyG = {
  name: '体の 動き',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      'うすい かべは どんなに 速くても 通りぬけない。低い 箱は とんで 乗れる',
      async w => {
        const r = await w.ev(async () => {
          const { addBox } = await import('./js/physics.js'),
            { input } = await import('./js/input.js'),
            { jump } = await import('./js/player.js'),
            g = __game,
            p = g.player,
            X = -112,
            Z = -82;
          const to = (x, dir) => {
            p.pos.set(x, g.S(x, Z), Z);
            p.face = (dir * Math.PI) / 2;
            g.cam.yaw = p.face + Math.PI;
            input.x = input.y = 0;
            run(0.4);
          };
          g.events.auto(false);
          const wall = addBox(X + 6, Z, 0.06, 6, 4),
            low = addBox(X - 8, Z, 6, 2.4, 0.6),
            out = {};
          to(X, 1);
          p.run = 7; // ふつうの 7ばい
          input.y = -1;
          run(1.2);
          p.run = 1;
          out.wall = p.pos.x < X + 6;
          to(X - 2, -1);
          input.y = -1;
          run(1.2);
          out.stop = p.pos.x > X - 5.1; // 歩くだけでは のぼれない
          jump();
          run(0.5);
          input.y = 0;
          run(0.7);
          out.on = +(p.pos.y - g.H(p.pos.x, p.pos.z)).toFixed(1);
          wall.top = low.top = -99;
          return out;
        });
        assert.deepEqual(r, { wall: true, stop: true, on: 0.6 });
      }
    ],
    [
      'ジャンプ：ひざを まげて とび、0.9m ほど 上がり、ついたら ひざで うける。早めに おしても きく',
      async w => {
        const r = await w.ev(async () => {
          const { jump } = await import('./js/player.js'),
            { input } = await import('./js/input.js'),
            g = __game,
            p = g.player,
            f = 1 / 60;
          input.x = input.y = 0;
          p.pos.set(-112, g.S(-112, -82), -82);
          run(1);
          const y0 = p.pos.y,
            tick = () => g.tick(f, f, performance.now());
          jump();
          let top = 0,
            bend = 0,
            n = 0;
          for (; n < 90 && (p.pre > 0 || p.air || !n); n++) {
            tick();
            if (p.pre > 0) bend = Math.max(bend, p.rig.c.ls);
            top = Math.max(top, p.pos.y - y0);
            if (p.air && jump()) return 'とんで いる あいだに また とべた';
            p.buf = 0;
          }
          let land = 0;
          for (let i = 0; i < 20; i++) {
            tick();
            land = Math.max(land, p.rig.c.ls);
          }
          run(1);
          jump();
          for (let i = 0; i < 90 && !(p.vy < -4); i++) tick();
          jump(); // つく 少し まえ
          for (let i = 0; i < 30 && p.air; i++) tick();
          for (let i = 0; i < 6; i++) tick();
          return { top, sec: n * f, bend, land, again: p.air };
        });
        assert.ok(r.top > 0.75 && r.top < 1.1, JSON.stringify(r));
        assert.ok(r.sec > 0.5 && r.sec < 0.95, JSON.stringify(r));
        assert.ok(r.bend > 0.5 && r.land > 0.5 && r.again, JSON.stringify(r));
      }
    ],
    [
      '見える 床と 立つ 高さが 合う（線路の 砂利・歩道・石段）。家具・展示車・石は 通りぬけない',
      async w => {
        const bad = await w.ev(async () => {
          const { surfaceAt, resolve, solidAt } = await import('./js/physics.js'),
            { railZ, heightAt } = await import('./js/terrain.js'),
            { placed } = await import('./js/world.js'),
            g = __game,
            out = [];
          for (const x of [-150, -60, 90, 150]) {
            const h = surfaceAt(x, railZ(x) + 0.5, 90).y - heightAt(x, railZ(x) + 0.5);
            if (h < 0.1 || h > 0.3) out.push(`線路 ${x} は ${h.toFixed(2)}`);
          }
          for (const n of ['vending', 'ohaka', 'l_bench', 'planter', 'pots']) {
            const L = placed.filter(q => q.name === n);
            const k = L.filter(({ x, z }) => {
              for (const a of [-0.3, 0, 0.3])
                for (const b of [-0.3, 0, 0.3]) if (solidAt(x + a, heightAt(x, z) + 0.15, z + b)) return true;
              return false;
            }).length;
            if (k < L.length * 0.8) out.push(`${n} は ${L.length}この うち ${k}こ だけ`);
          }
          for (const k of ['home', 'super', 'conbini', 'hall', 'class', 'station', 'cars']) {
            const r = g.ROOMS[k],
              p = { x: r.in[0], y: 0, z: r.in[1] };
            if (resolve(p, 0.24) && Math.hypot(p.x - r.in[0], p.z - r.in[1]) > 0.1)
              out.push(k + ' の 入口が ふさがって いる');
          }
          const c = g.ROOMS.cars;
          for (let i = 0; i < 4; i++) {
            const [x, z] = c.d.spot['car' + i];
            if (!solidAt(c.x + x, 0.5, z)) out.push(`展示車 ${i} を 通りぬける`);
          }
          return out;
        });
        assert.deepEqual(bad, []);
      }
    ]
  ]
};

const village = {
  name: '村の 暮らし',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '用事の 場所へ、ものに じゃまされずに 歩いて 行ける（部屋の 中・外）',
      async w => {
        const r = await w.ev(async () => {
          const { resolve, surfaceAt } = await import('./js/physics.js'),
            g = __game,
            V = g.player.pos.constructor,
            bad = [],
            step = 0.3;
          const free = (x, y, z) => {
            const p = new V(x, y, z);
            resolve(p, 0.32);
            return Math.hypot(p.x - x, p.z - z) < 0.06;
          };
          // (x0,z0) から 歩いて ひろがって、goal に つくか
          const walk = (x0, z0, goal, far, y) => {
            const Q = [[0, 0]],
              seen = new Set(['0,0']);
            while (Q.length) {
              const [i, j] = Q.shift();
              if (goal(x0 + i * step, z0 + j * step)) return true;
              for (const [a, b] of [
                [i + 1, j],
                [i - 1, j],
                [i, j + 1],
                [i, j - 1]
              ]) {
                const x = x0 + a * step,
                  z = z0 + b * step;
                if (seen.has(a + ',' + b) || Math.hypot(x - x0, z - z0) > far) continue;
                seen.add(a + ',' + b);
                if (free(x, y ?? surfaceAt(x, z, 90).y, z)) Q.push([a, b]);
              }
            }
            return false;
          };
          for (const k in g.ROOMS) {
            const m = g.ROOMS[k];
            if (k === 'cars' || !m.d) continue; // まだ 読みこんで いない 部屋・ とちゅうで 止まる しかけ・車の 台の 上
            for (const n in m.d.spot) {
              const [x, z] = m.d.spot[n];
              if (!walk(m.in[0], m.in[1], (a, b) => Math.hypot(a - m.x - x, b - z) < 1.3, 40, 0)) bad.push(k + ' ' + n);
            }
          }
          const L = g.play.SPOTS.filter(s => !s.k && s.y === undefined && Math.abs(s.x) < 900);
          for (const s of L) {
            let ok = false;
            for (let i = 0; i < 24 && !ok; i++) {
              const d = [0, 1, 1.6][i % 3],
                x = s.x + Math.cos(i * 0.8) * d,
                z = s.z + Math.sin(i * 0.8) * d;
              ok = free(x, surfaceAt(x, z, 90).y, z) && walk(x, z, (a, b) => Math.hypot(a - x, b - z) > 9, 12);
            }
            if (!ok) bad.push(`外 ${s.label}`);
          }
          return [L.length > 40, bad];
        });
        assert.deepEqual(r, [true, []]);
      }
    ],
    [
      '夜が ふけると、学校・役場・スーパーの 窓は 消えて、家の 窓は 少しずつ へる',
      async w => {
        const r = await w.ev(async () => {
          const D = await import('./js/daynight.js'),
            at = h => [0, 2, 3].map(i => D.zoneLit(i, h)); // 学校・スーパー・役場
          return [at(15), at(23.5), [19.5, 21.5, 23.5, 25.5].map(D.homeLit)];
        });
        assert.deepEqual(r[0], [1, 1, 1]);
        assert.deepEqual(r[1], [0, 0, 0]);
        for (let i = 1; i < 4; i++) assert.ok(r[2][i] < r[2][i - 1], '家の 窓 ' + r[2]);
      }
    ],
    [
      '村人は 時間で ちがう 場所に いて、お願いごとは はなす→ひきうける→おれいの 順に すすむ',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            K = await import('./js/kurashi.js'),
            pos = h => {
              g.time.set(h);
              for (let i = 0; i < 20; i++) run(2, 1 / 10);
              return g.npcs.map(n => [n.pos.x, n.pos.z]);
            },
            a = pos(8),
            b = pos(18),
            moved = a.filter((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) > 8).length;
          g.time.set(10);
          run(1);
          // ユウタ：「ＰＫで メダル とれたら」
          const n = g.npcs.find(n => n.id === 'yuta'),
            want = K.wants(n);
          const offer = K.talkAsk(n),
            s0 = K.asks.state('yuta');
          K.accept(n);
          const s1 = K.asks.state('yuta'),
            yen = g.life.yen;
          g.play.log.game.pk = { m: 1 };
          const ok = K.wants(n);
          K.talkAsk(n);
          return [moved, moved / a.length, [want, offer, s0, s1, ok, K.asks.state('yuta'), g.life.yen - yen]];
        });
        assert.ok(r[1] > 0.4, `8時と 18時で うごいた 人 ${r[0]}`);
        assert.deepEqual(r[2], ['new', 'new', 0, 1, 'ok', 2, 500]);
      }
    ],
    [
      '大都会に すると、人ごみが 歩いて いる',
      async w => {
        await w.ev(() => {
          __game.life.metro = 1;
          __game.devTown('all');
          run(3);
          if (card()) tapCard();
          __game.time.set(12);
          run(1);
        });
        let n = 0;
        for (let i = 0; i < 60 && n < 40; i++) {
          await w.page.waitForTimeout(200);
          n = await w.ev(async () => {
            const C = (await import('./js/crowd.js')).crowdDbg;
            run(0.4);
            return C.state() === 3 ? C.W().filter(w => w.f !== null).length : 0;
          });
        }
        assert.ok(n >= 40, `歩いて いる 人 ${n}`);
      }
    ],
    [
      '戦う 場所は 8しゅるい みんな ちがう（雷母は 校庭）。車には 席と 運転手が ある',
      async w => {
        const r = await w.ev(async () => {
          const { raibo, ...O } = __game.events.debug.FIELD,
            F = Object.values(O),
            A = await import('./js/assets.js'),
            { SEAT } = await import('./js/player.js');
          let near = 1e9;
          F.forEach((a, i) =>
            F.slice(i + 1).forEach(b => (near = Math.min(near, Math.hypot(a[0] - b[0], a[1] - b[1]))))
          );
          return [
            F.length,
            near,
            Object.keys(SEAT).filter(k => !A.GEO[k]?.some(g => g.mat === 'carglass')),
            !!A.GEO.driver
          ];
        });
        assert.equal(r[0], 8);
        assert.ok(r[1] > 25, `いちばん 近い 2つの 場所 ${r[1]}m`);
        assert.deepEqual(r.slice(2), [[], true]);
      }
    ]
  ]
};

// 開発者メニューの ボタンを ぜんぶ おして、40秒ずつ てきとうに 遊ぶ（へんな できごと・映像・ワープ・天気・町づくり）
const events = [0, 1].map(part => ({
  name: `できごと${part + 1}`,
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '開発者メニューの ぜんぶの ボタン',
      async w => {
        const bad = await w.ev(part => {
          const P = __game.play,
            out = [];
          const list = () => {
            if (card()) tapCard();
            run(0.2);
            document.getElementById('menuBtn').click();
            [...document.querySelectorAll('#winTabs button')].at(-1).click();
            return [...document.querySelectorAll('#winBody button')];
          };
          const all = list().map(plain);
          document.getElementById('winX').click();
          for (let i = part; i < all.length; i += 2) {
            try {
              const b = list()[i];
              if (!b) {
                out.push(`${all[i]}：メニューが ひらかない`);
                continue;
              }
              b.click();
              if (!document.getElementById('win').hidden) document.getElementById('winX').click();
              for (let k = 0; k < 40; k++) {
                run(1, 1 / 10);
                if (card()) tapCard();
                else if (k % 3 === 0) {
                  P.act();
                  P.actUp();
                }
              }
              __game.events.dev('stop');
              P.cancelMode();
              P.leave();
              run(1);
            } catch (e) {
              out.push(`${all[i]}：${e.stack.split('\n').slice(0, 3).join(' ')}`);
            }
          }
          return out;
        }, part);
        assert.deepEqual(bad, []);
      }
    ]
  ]
}));

// 襲来：「ふつう」で、よける人は 勝てる・連打だけの 人は 勝てない
const half = Number(process.env.RAIDS) || (process.env.CI ? 2 : KINDS.length), // GitHub では 日がわりで 2しゅるい
  day = Math.floor(Date.now() / 864e5),
  kinds = Array.from({ length: half }, (_, i) => KINDS[(day * half + i) % KINDS.length]),
  raid = k => [
    ...(k === 'raibo'
      ? [
          [
            '雷母の 形が 読みこまれる',
            async w =>
              assert.ok(
                await w.ev(async () => {
                  const A = await import('./js/assets.js');
                  for (let i = 0; i < 150 && !A.PEOPLE.raibo; i++) await new Promise(r => setTimeout(r, 200));
                  return !!A.PEOPLE.raibo;
                })
              )
          ]
        ]
      : []),
    [`${k} よければ 勝てる`, async w => assert.equal(...(await battle(w, k, 'dodge', 'かち')))],
    [
      // まぐれで 勝つ ことが たまに ある（宇宙人で 約4%）ので、2回 つづけて 勝てたら 失敗に する
      `${k} 連打だけでは 勝てない`,
      async w => {
        const a = await battle(w, k, 'mash', 'まけ');
        if (a[0] !== 'まけ') assert.equal(...(await battle(w, k, 'mash', 'まけ')));
      }
    ],
    [
      `${k} とどめの あと、成績が 出て 村に もどる`,
      async w => {
        const r = await w.ev(k => {
          const E = __game.events;
          E.dev('stop');
          run(1);
          if (card()) tapCard();
          E.start(k);
          run(7.5);
          E.dev('skip');
          E.dev('boss');
          run(2);
          E.dev('win');
          for (let i = 0; i < 90 && !card(); i++) {
            run(0.5);
            if (E.canRush()) E.rush();
            else if (E.ev.phase === 'charge') E.button()?.go();
          }
          const t = card();
          tapCard();
          for (let i = 0; i < 80 && E.busy(); i++) run(0.5);
          return [t, E.busy()];
        }, k);
        assert.match(r[0], /円/);
        assert.equal(r[1], false);
      }
    ]
  ],
  // 画面を ひらく 時間が もったいないので、2しゅるいずつ 同じ 画面で
  raids = Array.from({ length: Math.ceil(half / 2) }, (_, i) => ({
    name: `襲来${i + 1}`,
    save: { ...life({ tale: 9 }), 'natsu-q': 0 }, // ものがたりの 場面は 出さない
    tests: kinds.slice(i * 2, i * 2 + 2).flatMap(raid)
  }));

// ものがたり：巨人から 順に 来て、1つ こえるたびに 夕方の 場面。8つ こえると 雷母、おわりの 場面
const story = {
  name: 'ものがたり',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '襲来は 巨人から 順番に 来て、こえた あとに お母さんの 場面が 1回だけ 出る',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            E = g.events,
            f = g.play.log.fun,
            cap = () => document.getElementById('cap').textContent,
            out = [E.next_()],
            wait = ms => new Promise(r => setTimeout(r, ms));
          run(1);
          out.push(cap(), g.life.tale);
          f.giant = 1;
          out.push(E.next_());
          run(0.3);
          await wait(900); // 画面が 暗く なって から 場面が かわる
          run(4.5);
          out.push(cap(), g.who.mom.pos.x < 900);
          run(9);
          await wait(900);
          run(1);
          out.push(cap(), g.who.mom.pos.x > 900, g.life.tale, g.player.lock);
          return out;
        });
        assert.deepEqual(r, [
          'giant',
          '',
          0,
          'alien',
          'おかあさん「おかえり。手、あらってきなさい。」',
          true,
          '',
          true,
          1,
          false
        ]);
      }
    ],
    [
      '8つ こえると 雷母が 来て、たおすと おわりの 場面と ごほうび',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            E = g.events,
            f = g.play.log.fun,
            A = await import('./js/assets.js'),
            { ORDER } = await import('./js/kinds.js'),
            wait = ms => new Promise(r => setTimeout(r, ms)),
            out = [];
          while (!A.PEOPLE.raibo) await wait(200);
          for (const k of ORDER) if (k !== 'raibo') f[k] = 1;
          g.life.tale = 8;
          g.life.day = 9;
          E.newDay();
          out.push(E.ev.plan.b);
          E.start('raibo');
          run(7.5);
          run(1);
          out.push(E.ev.phase, g.who.mom.pos.x < 900);
          E.dev('skip');
          E.dev('boss');
          run(2);
          for (const k of ['yami', 'rain', 'wave', 'sweep', 'summon']) {
            E.god(true);
            E.debug.BOSS[k]();
            run(5);
          }
          E.god(false);
          E.dev('win');
          for (let i = 0; i < 90 && !card(); i++) {
            run(0.5);
            if (E.canRush()) E.rush();
            else if (E.ev.phase === 'charge') E.button()?.go();
          }
          out.push(card().includes('宿題'));
          tapCard();
          for (let i = 0; i < 80 && E.busy(); i++) run(0.5);
          out.push(g.who.mom.pos.x > 900, f.raibo);
          const yen = g.life.yen;
          for (let i = 0; i < 20 && !card(); i++) {
            run(2);
            await wait(150);
          }
          out.push(card().includes('平和な'), g.life.yen - yen, g.life.tale);
          tapCard();
          run(1);
          out.push(E.next_() !== 'raibo', g.player.lock);
          return out;
        });
        assert.deepEqual(r, ['raibo', 'film', true, true, true, 1, true, 20000, 9, true, false]);
      }
    ]
  ]
};

const kaiwa = {
  name: '村人との やりとり',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '話しかけると、立ちどまって むかい合い、頼みごとには「いいよ」「またこんど」で こたえられる',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            K = await import('./js/kurashi.js'),
            n = g.npcs.find(n => n.id === 'yuta'),
            wrap = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
          g.time.set(10);
          run(1);
          warp(n.pos.x + 1.6, n.pos.z + 0.4, -1.3);
          run(0.3);
          n.path = [[n.pos.x + 9, n.pos.z]]; // 歩いて いる とちゅうでも 止まる
          n.speed = 1.2;
          g.play.go();
          run(1.5);
          const p = g.player.pos,
            a = Math.atan2(p.x - n.pos.x, p.z - n.pos.z),
            out = [
              n.talking,
              wrap(a - n.face) < 0.3,
              wrap(a + Math.PI - g.player.face) < 0.3,
              Math.hypot(p.x - n.pos.x, p.z - n.pos.z) < 1.9,
              n.v < 0.1
            ];
          for (let i = 0; i < 6 && document.querySelector('#kw').hidden; i++) {
            g.play.hit();
            run(0.5);
          }
          const B = [...document.querySelectorAll('#kw button')].map(b => b.textContent);
          document.querySelector('#kw button').click();
          run(0.5);
          const st = K.asks.state('yuta');
          for (let i = 0; i < 6 && n.talking; i++) {
            g.play.hit();
            run(0.4);
          }
          g.play.hit(); // 連打の いきおいで、目の前の 人に あみを ふらない
          const swing = g.player.swing > 0;
          run(0.4);
          return [out, B, st, n.talking, g.player.lock || swing, document.querySelector('#kw').hidden];
        });
        assert.deepEqual(r, [[true, true, true, true, true], ['いいよ！', 'またこんど'], 1, false, false, true]);
      }
    ],
    [
      'はじめの 日から、道や 畑に 村の 人が いて、話しかけられる',
      async w => {
        let n = 0;
        for (let i = 0; i < 90 && n !== 3; i++)
          n = await w.ev(async () => {
            window.C ||= (await import('./js/crowd.js')).crowdDbg;
            run(0.4, 1 / 20);
            return C.state();
          });
        const r = await w.ev(() => {
          run(0.5);
          const S = C.S().filter(w => !w.gone && w.rank < 1),
            W = C.W().filter(w => w.f !== null);
          const o = S.find(w => w.k0 === 'hoe');
          warp(o.x + 1, o.z + 1, -2.4);
          run(0.3);
          __game.play.go();
          run(1);
          const talk = o.stay > 100,
            f = Math.atan2(__game.player.pos.x - o.x, __game.player.pos.z - o.z);
          const ok = Math.abs(Math.atan2(Math.sin(f - o.f), Math.cos(f - o.f))) < 0.3;
          __game.play.sub();
          run(3);
          return [S.length, W.length, talk, ok, o.k];
        });
        assert.ok(r[0] > 30, `立って いる 人 ${r[0]}`);
        assert.ok(r[1] > 8, `歩いて いる 人 ${r[1]}`);
        assert.deepEqual(r.slice(2), [true, true, 'hoe']);
      }
    ],
    [
      'ポカッと すると ころんで おこり、3回めは おまわりさん。こどもには あたらない',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            H = await import('./js/heist.js'),
            by = id => g.npcs.find(n => n.id === id);
          const hit = n => {
            warp(n.pos.x + 1.2, n.pos.z + 0.3, -1.4);
            n.path = [];
            run(0.1);
            g.play.dodge();
            run(0.9, 1 / 30);
          };
          const o = by('neesan');
          o.out = false;
          hit(o);
          const lie = o.roll < -1,
            hp = g.life.hp;
          run(2, 1 / 30);
          const up = o.roll === 0 && !o.ctrl && o.ika === 1;
          o.ika = 2;
          hit(o);
          run(3.5, 1 / 30);
          const cops = !!H.chasing();
          const k = by('yuta');
          hit(k);
          return [lie, up, cops, !k.ika && !k.roll, g.life.hp <= hp];
        });
        assert.deepEqual(r, [true, true, true, true, true]);
      }
    ],
    [
      '車を むだんで かりると、走って 追いかけられ、つかまると 持ちぬしに かえる',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            T = await import('./js/traffic.js'),
            H = await import('./js/heist.js'),
            I = (await import('./js/itazura.js')).itazuraDbg;
          for (let i = 0; i < 60 && H.chasing(); i++) run(1, 1 / 20);
          const free = !H.chasing() && !g.player.lock;
          let c = null,
            l = '';
          // 人が そばに いる 車では「はなす」が 先に 出るので、人の いない 車を さがす
          for (let i = 0; i < 300 && !/^車を/.test(l); i++) {
            run(0.2);
            c = T.cars.find(
              c =>
                g.npcs.every(n => Math.hypot(n.pos.x - c.x, n.pos.z - c.z) > 6) &&
                !(c.wait > 0) &&
                c.a !== undefined &&
                T.cars.indexOf(c) >= 0 &&
                g.DRIVE?.[c.kind] !== 0 &&
                !['bus', 'delivery'].includes(c.kind) &&
                Math.abs(c.x) < 150
            );
            if (!c) continue;
            warp(c.x + Math.cos(c.a) * 1.9, c.z - Math.sin(c.a) * 1.9, 0);
            c.v = 0;
            run(0.06);
            l = document.querySelector('#go').textContent;
          }
          g.play.go();
          run(2, 1 / 30);
          const on = !!g.player.car && !!H.chasing();
          for (let i = 0; i < 30 && I.loot; i++) run(1, 1 / 30);
          run(0.5);
          return [free, l, on, !!g.player.car, !!I.loot, g.player.lock];
        });
        assert.deepEqual(r, [true, '車を かりる（むだんで）', true, false, false, false]);
      }
    ]
  ]
};
const kimo = {
  name: '肝だめし',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '夜の 林で、ふしぎな ことが 13しゅるい おきて、あとかたが のこらない。昼は おきない',
      async w => {
        const r = await w.ev(async () => {
          const { kimo, WHAT } = await import('./js/kimo.js'),
            { KIMO } = await import('./js/map.js'),
            g = __game,
            out = [];
          g.time.set(11);
          warp(KIMO.x - 4, KIMO.z, 1.5);
          run(8);
          const day = [kimo.on, kimo.cur];
          g.time.set(20);
          run(1);
          // それぞれ 見える 所に 立って、ときどき うしろを むく（見て いない あいだに おきる ものが ある）
          const AT = {
              denwa: [-6, 1.5, 0.1],
              buranko: [-3, -3.5, 2.6],
              jizo: [-5.5, -1, 3.1],
              nana: [-3, -1, 3.1],
              kage: [-2, -0.5, 2.6],
              ashioto: [-9, -1, 1.5],
              ido: [-1, 1.5, 0.1]
            },
            miss = [];
          for (const id of WHAT) {
            const [x, z, f] = AT[id] || [-1.5, 0.5, 1.5],
              n = kimo.seen;
            g.time.set(20);
            kimo.next();
            warp(KIMO.x + x, KIMO.z + z, f);
            run(0.1);
            kimo.next(id);
            for (let i = 0; i < 70 && kimo.cur === id; i++) {
              g.cam.yaw = f + Math.PI + (i % 4 > 2 ? Math.PI : 0);
              g.player.lock = id === 'ashioto';
              g.player.auto = id === 'ashioto' && i < 3 ? 2.4 : 0;
              run(0.8);
            }
            if (kimo.cur === id) out.push(id + ' おわらない');
            if (kimo.seen === n) miss.push(id);
          }
          g.player.auto = 0;
          // 林を 出たら、もとどおり
          warp(KIMO.x - 60, KIMO.z, 1.5);
          run(2);
          return { day, out, on: kimo.on, miss, n: WHAT.length, dark: document.getElementById('dark').hidden };
        });
        assert.deepEqual(r.day, [false, null]);
        assert.deepEqual(r.out, []);
        assert.equal(r.n, 13);
        assert.deepEqual(r.miss, []);
        assert.ok(!r.on && r.dark);
      }
    ]
  ]
};
const ikimono = {
  name: '生きもの',
  save: { ...KNOW, 'natsu-q': 0 },
  tests: [
    [
      '虫の 輪は 近づかないと 出ない。名まえは つかまえるまで「？」。とぶ虫の 体が 見える 所に いる',
      async w => {
        const r = await w.ev(async () => {
          const B = await import('./js/bugs.js'),
            A = await import('./js/assets.js'),
            g = __game,
            live = B.bugsLive;
          for (let i = 0; i < 200 && !A.hasModel('z_kabuto'); i++) await new Promise(f => setTimeout(f, 50));
          g.time.set(11);
          for (let i = 0; i < 60 && !live.some(b => b.d.where === 'air'); i++) run(0.5);
          const fly = live.filter(b => b.d.where === 'air'),
            off = Math.max(...fly.map(b => b.g.position.distanceTo({ x: b.x, y: b.y, z: b.z }))),
            b = live.find(b => b.d.where === 'tree') || (B.summon('minmin'), live.at(-1)),
            tag = () => [...document.querySelectorAll('#bugTags>div')].filter(e => !e.hidden).map(e => e.textContent),
            // ほかの 虫は どけて、1ぴきだけに する
            see = d => {
              for (const q of live.splice(0)) if (q !== b) q.g.removeFromParent();
              live.push(b);
              warp(b.x + Math.sin(b.a) * d, b.z + Math.cos(b.a) * d, b.a + Math.PI);
              for (let i = 0; i < 6; i++) {
                run(0.1);
                for (const q of live.splice(0)) if (q !== b) q.g.removeFromParent();
                live.push(b);
              }
              B.drawMarks(g.camera, g.player.pos, true, innerWidth, innerHeight, 1);
              const t = tag();
              return [B.marks(), t.join()];
            };
          const out = { fly: fly.length, off, far: see(9), near: see(2) };
          g.play.log.bugs[b.k] = 1;
          out.known = see(2)[1];
          out.name = b.d.name;
          return out;
        });
        assert.ok(r.fly > 0 && r.off < 0.01, `とぶ虫の ずれ ${r.off}`);
        assert.deepEqual(r.far, [0, '']);
        assert.equal(r.near[0], 1);
        assert.match(r.near[1], /^？/);
        assert.ok(r.known.startsWith(r.name), r.known);
      }
    ],
    [
      'どの 虫・魚にも、絵・立体・図鑑の 文・絵日記が ある',
      async w => {
        const bad = await w.ev(async () => {
          const { BUGS } = await import('./js/bugs.js'),
            { FISH } = await import('./js/asobi.js'),
            T = await import('./js/diarytext.js'),
            A = await import('./js/assets.js'),
            out = [];
          for (let i = 0; i < 200 && !A.hasModel('z_kabuto'); i++) await new Promise(f => setTimeout(f, 50));
          for (const [kind, L, X] of [
            ['虫', BUGS, T.BUG],
            ['魚', FISH, T.FISH]
          ])
            for (const k in L) {
              const d = L[k];
              if (!(d.name && d.at && d.hour && d.note?.length > 15 && d.cm[1] >= d.cm[0])) out.push(k + ' 図鑑');
              if (!((X[k] || d.x)?.length > 40)) out.push(k + ' 絵日記');
              if (kind === '虫' && !d.glow && !A.hasModel('z_' + k)) out.push(k + ' 立体');
              const r = await fetch(`assets/zoo/${k}.webp`, { method: 'HEAD' });
              if (!r.ok) out.push(k + ' 絵');
            }
          return [Object.keys(BUGS).length, Object.keys(FISH).length, out];
        });
        assert.deepEqual(bad[2], []);
        assert.ok(bad[0] >= 50 && bad[1] >= 40, bad.join());
      }
    ]
  ]
};
// いたずら（虫あみ・車）、住みついた 相手、新聞、ふしぎな 場所
const itazura2 = {
  name: '町の へんな こと',
  save: { ...KNOW, 'natsu-q': 0, 'natsu-life': { day: 3, yen: 1000 } },
  tests: [
    [
      '虫あみで 正面から たたくと 星に なって 帰って くる。うしろからなら つかまって、図鑑に のる',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            H = (await import('./js/hosi.js')).hosiDbg,
            Z = await import('./js/zukan.js'),
            S = await import('./js/store.js'),
            n = g.npcs.find(n => n.id === 'neesan');
          g.time.set(9); // 昼ごはん（12時）に 出かける まえに おわらせる
          run(25, 1 / 10);
          n.out = false;
          n.path = [];
          const at = [n.pos.x, n.pos.z];
          warp(n.pos.x + 1.4, n.pos.z, -1.57);
          run(0.1);
          H.swat({ n, cap: false });
          run(1.2, 1 / 30);
          const up = n.pos.y - g.S(at[0], at[1]) > 6 || !n.root.visible;
          let near = 99; // もとの 場所まで 帰って くる（そのあと 昼ごはんなどへ 行くのは かまわない）
          for (let i = 0; i < 300 && H.J.length; i++) {
            run(0.2, 1 / 20);
            if (i > 20) near = Math.min(near, Math.hypot(n.pos.x - at[0], n.pos.z - at[1]));
          }
          const home = near < 1 && !n.ctrl && n.root.visible;
          n.trip = null;
          n.path = [];
          warp(n.pos.x + 1.4, n.pos.z, -1.57);
          run(0.1);
          H.swat({ n, cap: true });
          for (let i = 0; i < 12 && document.getElementById('card').hidden; i++) run(0.3, 1 / 30);
          const card = document.getElementById('cardIn').textContent;
          document.querySelector('#cardIn .cbtn button').click();
          run(3.5, 1 / 30);
          const k = g.npcs.find(n => n.id === 'yuta');
          H.swat({ n: k, cap: true });
          run(0.3, 1 / 30);
          return [up, home, /\d+cm/.test(card), !k.ctrl, S.life.futtobi, S.life.aku.hosi, S.life.aku.hokaku, !!n.ctrl];
        });
        assert.deepEqual(r, [true, true, true, true, 1, 1, 1, false]);
      }
    ],
    [
      '車で はねると ピンのように とんで「ストライク！」。おこづかいが もらえて、けがは しない',
      async w => {
        const r = await w.ev(async () => {
          const g = __game,
            H = (await import('./js/hosi.js')).hosiDbg,
            S = await import('./js/store.js'),
            n = g.npcs.find(n => n.id === 'gasu'),
            y = S.life.yen;
          n.out = false;
          warp(n.pos.x, n.pos.z + 6, 0);
          H.strike(n, { a: Math.PI, v: 14, D: { w: 1 } });
          run(0.4, 1 / 30);
          const t = !document.getElementById('strike').hidden;
          for (let i = 0; i < 60 && H.J.length; i++) run(1, 1 / 20);
          return [t, S.life.yen > y, S.life.futtobi, !n.ctrl && !n.roll];
        });
        assert.deepEqual(r, [true, true, 2, true]);
      }
    ],
    [
      'つぎの 朝、悪事が 新聞に のる。なにも しなければ のらない',
      async w => {
        const r = await w.ev(async () => {
          const S = await import('./js/store.js'),
            { paper } = await import('./js/shinbun.js');
          S.life.day++;
          const a = paper();
          S.life.day++;
          return [/日向新聞/.test(a), (a.match(/<h3>/g) || []).length, paper()];
        });
        assert.deepEqual(r, [true, 1, null]);
      }
    ],
    [
      '負けた 相手が 8人 住みついて、話せる。見えない ところには いない',
      async w => {
        const L = await w.ev(async () => {
          const U = await import('./js/sumu.js'),
            g = __game;
          U.moveIn();
          const bad = [];
          for (const k in U.SUMU) {
            const [x, z] = U.SUMU[k].at();
            warp(x + 3, z + 3, -2.4);
            run(0.3);
            const n = U.sumuDbg.L[k];
            if (!n?.g.visible) {
              bad.push(k + ' が いない');
              continue;
            }
            g.player.pos.set(n.pos.x + (n.R || 1.5) * 0.9, n.pos.y, n.pos.z + 0.4);
            if (U.nearestSumu(g.player.pos) !== n) bad.push(k + ' と 話せない');
            if (!n.own()?.length) bad.push(k + ' の せりふが ない');
          }
          return bad;
        });
        assert.deepEqual(L, []);
      }
    ],
    [
      '池の 栓を ぬくと 水が なくなり、底の 階段から かっぱの湯へ。つぎの 日には もとどおり',
      async w => {
        const r = await w.ev(async () => {
          for (let i = 0; i < 200; i++) {
            const A = await import('./js/assets.js');
            if (A.hasModel('ikesen') && A.hasModel('room_sento')) break;
            run(0.1);
            await new Promise(r => setTimeout(r, 100));
          }
          const I = await import('./js/ike.js'),
            R = await import('./js/rooms.js'),
            S = await import('./js/store.js'),
            T = await import('./js/terrain.js'),
            g = __game,
            go = () => document.getElementById('go').textContent,
            wet = T.pond.low;
          warp(I.IKE_AT[0] + 0.4, I.IKE_AT[1], -1.57);
          run(0.5);
          const a = go();
          g.play.go();
          run(0.8);
          for (let i = 0; i < 4; i++) {
            g.play.act();
            run(0.35);
          }
          for (let i = 0; i < 40 && g.play.modeNow?.(); i++) run(0.5, 1 / 20);
          const dry = I.isDry() && T.pond.low > 2;
          const [x, z] = I.ikeDbg.hole;
          warp(x + 3.2, z, -1.57);
          run(0.4);
          const b = go();
          g.play.go();
          for (let i = 0; i < 60 && R.room.key !== 'sento'; i++) {
            run(0.1);
            await new Promise(r => setTimeout(r, 10));
          }
          const room = R.room.key;
          R.goOut();
          for (let i = 0; i < 60 && R.room.key; i++) {
            run(0.1);
            await new Promise(r => setTimeout(r, 10));
          }
          run(1);
          S.life.day++;
          run(1);
          return [wet, a, dry, b, room, R.room.key, I.isDry(), T.pond.low];
        });
        assert.deepEqual(r, [0, 'くさりを ひっぱる', true, '階段を おりる', 'sento', null, false, 0]);
      }
    ],
    [
      '日向組で 武器を 買うと、手に もちかわり、はなれた 敵にも わざが とぶ。お金が たりないと 買えない',
      async w => {
        const r = await w.ev(async () => {
          const A = await import('./js/assets.js'),
            R = await import('./js/rooms.js'),
            S = await import('./js/store.js'),
            K = await import('./js/kumi.js'),
            B = await import('./js/buki.js'),
            C = await import('./js/combat.js'),
            g = __game,
            go = () => document.getElementById('go').textContent,
            wait = async f => {
              for (let i = 0; i < 200 && !f(); i++) {
                run(0.1);
                await new Promise(r => setTimeout(r, 50));
              }
            };
          await wait(() => A.hasModel('kumi') && A.PEOPLE.kumicho);
          const [x, , f] = R.ROOMS.kumi.out;
          warp(x + 0.4, R.ROOMS.kumi.out[1], f + Math.PI);
          run(0.5);
          const a = go();
          g.play.go();
          await wait(() => R.room.key === 'kumi');
          run(1);
          S.life.yen = 5000;
          const d = R.inRoom('kumi', 'desk');
          g.player.pos.set(d.x, 0, d.z);
          run(0.4);
          const b = go();
          g.play.go();
          run(0.1);
          const L = [...document.querySelectorAll('#card .list button')],
            can = L.filter(q => !q.disabled).length,
            n = L.length;
          L[0].click();
          run(4);
          const c = [S.life.buki.now, S.life.yen, S.life.buki.have.length];
          R.goOut();
          await wait(() => !R.room.key);
          run(1);
          S.life.buki.have = B.ORDER.slice(1);
          const E = g.events,
            bad = [];
          S.life.hp = 100;
          E.god(true);
          E.start('giant');
          run(7.5, 1 / 12);
          E.rush();
          run(2, 1 / 15);
          for (const k of B.ORDER.slice(1)) {
            B.equip(k);
            let hp = 0;
            const sum = () => C.W.foes.reduce((s, q) => s + Math.max(0, q.hp), 0);
            for (let i = 0; i < 12 && !hp; i++) {
              const o = sum(),
                l = C.W.foes.filter(q => q.st !== 'dead').length;
              E.button()?.go();
              run(0.5, 1 / 20);
              if (sum() < o || C.W.foes.filter(q => q.st !== 'dead').length < l) hp = 1;
            }
            if (!hp) bad.push(k + ' が あたらない');
            if (!g.player.bones.wep) bad.push(k + ' を もっていない');
          }
          E.dev('stop');
          E.god(false);
          B.equip('bat');
          run(2);
          return [a, b, n, can, ...c, bad];
        });
        assert.deepEqual(r, ['事務所に はいる', '武器を 見る', 10, 1, 'bokuto', 2000, 1, []]);
      }
    ],
    [
      'ミステリーサークルの まん中に 立つと 吸い上げられ、もとの 場所に 帰る。はじめだけ 500円',
      async w => {
        const r = await w.ev(async () => {
          const C = await import('./js/circle.js'),
            S = await import('./js/store.js'),
            g = __game,
            y = S.life.yen,
            out = [];
          for (let i = 0; i < 2; i++) {
            warp(C.CIRCLE.x + 20, C.CIRCLE.z - 12, -2.2);
            run(1);
            warp(C.CIRCLE.x + 0.3, C.CIRCLE.z + 0.3, 3.14);
            run(2);
            const up = !!g.play.modeNow();
            let ask = 0;
            for (let k = 0; k < 80 && g.play.modeNow(); k++) {
              run(0.5, 1 / 20);
              // 1回めは「おろして もらう」、2回めは 何も えらばずに とじる
              const q = document.getElementById('card');
              if (!q.hidden && /宇宙人の さそい/.test(q.textContent)) {
                ask++;
                const w = i ? /とじる/ : /おろして/;
                [...q.querySelectorAll('button')].find(b => w.test(b.textContent)).click();
              }
              await new Promise(r => setTimeout(r, 5));
            }
            out.push(
              up,
              ask === 1,
              Math.hypot(g.player.pos.x - C.CIRCLE.x, g.player.pos.z - C.CIRCLE.z) < 6,
              g.player.lock
            );
          }
          return [out, S.life.yen - y, S.life.saware];
        });
        assert.deepEqual(r, [[true, true, true, false, true, true, true, false], 500, 2]);
      }
    ],
    [
      '神社の 裏の 模型を つつくと、本物の 町に 指が おりて くる。あとに なにも のこらない',
      async w => {
        const r = await w.ev(async () => {
          const K = (await import('./js/mokei.js')).mokeiDbg,
            S = await import('./js/store.js'),
            g = __game,
            bad = [];
          warp(K.at[0] + 2.4, K.at[1] + 2.4, -2.6);
          run(1);
          const l = document.getElementById('go').textContent;
          for (const k in K.SPOT) {
            g.play.openMode(K.poke(k));
            let low = 1e9;
            for (let i = 0; i < 140 && g.play.modeNow(); i++) {
              run(0.2, 1 / 15);
              if (K.O.big.visible) low = Math.min(low, K.O.big.position.y - g.S(K.SPOT[k][1], K.SPOT[k][2]));
              await new Promise(r => setTimeout(r, 4));
            }
            if (g.play.modeNow()) bad.push(k + ' が おわらない');
            if (!(low < 20)) bad.push(`${k} に とどかない ${low}`);
            if (K.O.big.visible) bad.push(k + ' の 指が のこる');
            if (g.npcs.some(n => n.arms)) bad.push(k + ' の 人が 手を あげたまま');
            if (g.player.lock) bad.push(k + ' の あと 動けない');
          }
          return [l, bad, S.life.yubi, S.life.aku.yubi];
        });
        assert.deepEqual(r, ['つつく', [], 5, 5]);
      }
    ]
  ]
};

// 町の 外の 場所：行って、歩いて、ぜんぶの ボタンを おして、みんなと 話して、ゲームを して、つづきから はじめて、帰る
const farSet = async (w, k, hour) =>
  w.ev(
    async ([k, hour]) => {
      const B = await import('./js/basho.js'),
        P = __game.play,
        nap = ms => new Promise(r => setTimeout(r, ms)),
        tabi = (await import('./js/terrain.js')).tabi,
        last = s => s.textContent.replace(/[ 　]/g, '');
      window.F = {
        B,
        k,
        d: B.BASHO[k],
        tabi,
        nap,
        // 着くまで 待つ
        async until(f, sec = 40) {
          for (let i = 0; i < sec * 20 && !f(); i++) {
            run(0.1);
            await nap(20);
          }
          run(0.6);
          return !!f();
        },
        here: () => tabi.d?.k === k && !document.getElementById('fade').classList.contains('on'),
        async back() {
          __game.time.set(hour); // 夜だけの 店が とちゅうで しまらない ように
          if (F.here() && __game.room.key === k) return;
          await F.until(() => !document.getElementById('fade').classList.contains('on'), 5);
          if (!F.here()) B.goTo(k);
          else if (__game.room.key !== k) {
            __game.goOut(); // 中の 建物から 出る
            run(1);
          }
          await F.until(F.here);
        },
        // はじまった ことを、さいごまで 見る。えらぶ カードは とじる。おわらなければ やめる
        async out(name, bad) {
          for (let t = 0; t < 150; t += 0.5) {
            if (card()) document.querySelector('#cardIn .cbtn button:last-child').click();
            if (!P.modeNow() && !__game.player.lock && !document.getElementById('fade').classList.contains('on'))
              return;
            const q = document.querySelector('#kw:not([hidden]) button:last-child');
            if (q) q.click();
            else if (P.inGame()) P.cancelMode();
            else if (t % 2 === 0) P.hit();
            if (t === 100) P.sub();
            run(0.5, 1 / 15);
            if (t % 4 === 0) await nap(4);
          }
          bad.push(`${name} おわらない ${P.modeNow()?.talk ? '会話' : ''} ${last(document.getElementById('card'))}`);
          P.cancelMode();
        }
      };
    },
    [k, hour]
  );
const farTest = (k, hour = 11) => [
  `${k}：行って、歩いて、話して、遊んで、つづきから はじめて、帰る`,
  async w => {
    await farSet(w, k, hour);
    // 1. 行く：入り口が あれば、ボタンから
    const go = await w.ev(async hour => {
      const g = __game,
        d = F.d;
      g.life.yen = 50000;
      g.time.set(hour);
      if (d.gate) {
        warp(d.gate[0], d.gate[1], 0);
        run(0.5);
        const t = document.getElementById('go').textContent;
        if (!d.label.split(' ').every(q => t.includes(q.replace(/[一-龠]/g, '')) || t.includes(q)))
          return 'ボタン：' + t;
        g.play.go();
      } else F.B.goTo(F.k);
      const ok = await F.until(F.here);
      return ok ? (g.room.key === F.k ? '' : 'へや ' + g.room.key) : '着かない';
    }, hour);
    assert.equal(go, '');
    // 2. 歩く：どこへ 走っても、はしから 落ちない・うまらない
    const walk = await w.ev(async () => {
      const g = __game,
        d = F.d,
        bad = [],
        { input } = await import('./js/input.js'),
        { surfaceAt } = await import('./js/physics.js'),
        p = g.player.pos,
        from = [p.x, p.z];
      let far = 0;
      for (let i = 0; i < 20; i++) {
        g.cam.yaw = i * 2.4;
        input.y = -1;
        run(3, 1 / 20);
        input.y = 0;
        if (g.play.modeNow()) await F.out('歩く', bad);
        await F.back();
        far = Math.max(far, Math.hypot(p.x - from[0], p.z - from[1]));
        const y = surfaceAt(p.x, p.z, p.y + 0.9).y;
        if (!Number.isFinite(p.x + p.y + p.z) || p.y < y - 0.6)
          bad.push(`うまる ${[p.x - d.x, p.y, p.z].map(Math.round)} 床 ${y}`);
      }
      if (far < 8) bad.push(`歩けない ${far}`);
      return bad;
    });
    assert.deepEqual(walk, []);
    // 3. 中の 建物・ボタン・人
    const all = await w.ev(async () => {
      const g = __game,
        P = g.play,
        d = F.d,
        bad = [],
        { SPOTS } = await import('./js/play.js'),
        H = await import('./js/hito.js'),
        U = await import('./js/sumu.js');
      let spots = 0,
        talks = 0;
      const rooms = [F.k, ...Object.keys(g.ROOMS).filter(q => g.ROOMS[q].base === F.k && g.ROOMS[q].in)];
      for (const r of rooms) {
        const enter = async () => {
          await F.back();
          if (g.room.key === r) return;
          if (r === F.k) throw new Error(`もどれない：いま ${g.room.key} ${[g.player.pos.x, g.player.pos.z]}`);
          g.goIn(r); // 中の 建物へ
          await F.until(() => g.room.key === r && !document.getElementById('fade').classList.contains('on'), 5);
        };
        await enter();
        for (const q of SPOTS.filter(q => q.k === r && !q.id)) {
          await enter();
          const y = g.S(q.x, q.z);
          g.player.pos.set(q.x, Number.isFinite(q.y) ? q.y : y, q.z);
          run(0.3);
          const name = `${r}「${[].concat(typeof q.label === 'function' ? q.label() : q.label)[0]}」`;
          if (!q.ok(g.player.pos)) continue; // いまは できない（時間や 進みぐあい）
          spots++;
          try {
            q.go();
          } catch (e) {
            bad.push(`${name} ${e.message}`);
          }
          run(0.6);
          await F.out(name, bad);
        }
        const who = [...H.hitoDbg, ...Object.values(U.sumuDbg.L)];
        for (const n of who.filter(n => String(n.id || n.k).startsWith(F.k + '_'))) {
          await enter();
          const f = n.face || 0,
            q = n.pos || n.g?.position;
          if (!q) continue;
          g.player.pos.set(q.x + Math.sin(f) * 1.3, q.y, q.z + Math.cos(f) * 1.3);
          run(0.3);
          if (!/はなす/.test(document.getElementById('go').textContent)) continue;
          talks++;
          P.go();
          run(0.6);
          await F.out(`${n.id || n.k} との 会話`, bad);
        }
      }
      await F.back();
      return [bad, spots, talks];
    });
    assert.deepEqual(all[0], []);
    assert.ok(all[1] >= 1 && all[2] >= 2, `ボタン ${all[1]} 会話 ${all[2]}`);
    // 4. ゲーム
    const play = await w.ev(async () => {
      const P = __game.play,
        out = [];
      for (const id in P.GAMES) {
        if (P.GAMES[id].far !== F.k) continue;
        P.startGame(id);
        run(0.2);
        if (!P.inGame()) {
          out.push(`${id} はじまらない`);
          continue;
        }
        tapCard();
        let t = 0;
        for (; t < 240 && P.inGame() && P.inGame().st !== 'result'; t += 0.5) {
          P.act();
          P.actUp();
          run(0.5, 1 / 15);
        }
        if (!P.inGame()) out.push(`${id} とちゅうで 消えた`);
        else if (t >= 240) out.push(`${id} おわらない`);
        P.cancelMode();
        run(0.3);
      }
      return out;
    });
    assert.deepEqual(play, []);
    // 5. ここで とじても、ここから はじまる
    const was = await w.ev(() => {
      __game.player.pos.set(F.d.x + F.d.start[0], F.d.h(F.d.start[0], F.d.start[1]), F.d.start[1]);
      run(2.5);
      dispatchEvent(new Event('natsu-keep'));
      return [__game.player.pos.x, __game.player.pos.z];
    });
    await w.page.reload();
    await w.begin();
    await farSet(w, k, hour);
    const now = await w.ev(async () => {
      const g = __game;
      const ok = await F.until(F.here);
      return [ok, g.player.pos.x, g.player.pos.z];
    });
    assert.ok(now[0] && Math.hypot(now[1] - was[0], now[2] - was[1]) < 2, `${was} → ${now}`);
    // 6. 帰る
    const home = await w.ev(async () => {
      const g = __game,
        p = g.player.pos,
        d = F.d;
      F.B.goBack();
      await F.until(() => !F.tabi.d, 5);
      run(1);
      const [x, z] = d.gate || d.from || d.home || [0, 0];
      return [g.room.key, g.player.lock, Math.hypot(p.x - x, p.z - z) < 3];
    });
    assert.deepEqual(home, [null, false, true]);
  }
];
const places = [
  ['hama', 'kumo'],
  ['kyojin', 'ginga'],
  ['yuen', 'chitei']
].map((L, i) => ({
  name: `町の 外${i + 1}`,
  save: { ...KNOW, 'natsu-q': 0, 'natsu-life': { day: 4, yen: 50000 } },
  tests: [
    ...L.map(k => farTest(k, k === 'chitei' ? 21 : 11)),
    ...(i
      ? []
      : [
          [
            '町の 外から 町の 外へも 行ける（開発者メニュー）。なんど 行っても、町へ 帰れる',
            async w => {
              const r = await w.ev(async () => {
                const B = await import('./js/basho.js'),
                  { tabi } = await import('./js/terrain.js'),
                  g = __game,
                  out = [];
                warp(20, -10);
                run(0.5);
                for (const k of ['ginga', 'kumo', 'ginga', 'hama', 'kumo']) {
                  B.goTo(k);
                  for (let i = 0; i < 800 && tabi.d?.k !== k; i++) {
                    run(0.1);
                    await new Promise(r => setTimeout(r, 20));
                  }
                  run(2);
                  out.push(tabi.d?.k === k && g.room.key === k);
                }
                B.goBack();
                run(2);
                return [out, g.room.key, g.player.lock, g.player.pos.x < 900];
              });
              assert.deepEqual(r, [[true, true, true, true, true], null, false, true]);
            }
          ]
        ])
  ]
}));
export const GROUPS = [
  ...places,
  buttons,
  kaiwa,
  itazura2,
  ikimono,
  kimo,
  miru,
  story,
  ...events,
  touch,
  village,
  bodyG,
  ...games,
  ...raids,
  first,
  money,
  pause,
  endings,
  setting,
  broken,
  older,
  again
]; // おそい ものから
