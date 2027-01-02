// 村の 人と 話す：おたがい 立ちどまって むかい合い、ふきだしを 1つずつ すすめる。頼みごとには「いいよ／またこんど」で こたえる
import { player, cam, talkCam } from './player.js';
import { say, quiet, next as more, who } from './villagers.js';
import { talkAsk, accept, whereIs } from './kurashi.js';
import { odd } from './vote.js';
import { wake as awake } from './chaos.js';
import { mindLine } from './mind.js';
import { resolve, blocked, surfaceAt } from './physics.js';
import { life, saveLife, earn } from './store.js';
import { time, weather } from './daynight.js';
import { rank } from './city.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { FOLK, BOAST, TANOMI } from './talk.js';

const $ = id => document.getElementById(id),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0];
let A;
// そうぞうしい しごとは 手を とめて、まっすぐ 立つ
const WORK = ['hoe', 'mow', 'crouch', 'push', 'carry', 'wave', 'waveBig', 'light', 'taiso', 'sky', 'cheer', 'talk'];

/* ---------- 名まえの ない 人の せりふ ---------- */
export function folkLine(w) {
  const h = time.hour,
    L = [
      ...FOLK.zutto,
      ...(weather.rain > 0.35 ? FOLK.ame : h < 10 ? FOLK.asa : h < 16 ? FOLK.hiru : h < 19.3 ? FOLK.yu : FOLK.yoru),
      ...(w.b < 4 ? FOLK.machi : FOLK.mura),
      ...(rank() > 1 ? FOLK.tokai : [])
    ].filter(s => !w.used?.has(s));
  if (!L.length) {
    w.used.clear();
    return pick(FOLK.zutto);
  }
  const s = pick(L);
  (w.used ||= new Set()).add(s);
  return s;
}

/* ---------- ちょっとした 頼みごと ---------- */
// 1日に なんども 出る：回覧板を とどける・肩たたき・草むしり・じゃんけん・えものを 見せる
const TO = ['jii', 'baa', 'obaa', 'gasu', 'cook', 'obasan', 'ekiin', 'shobo', 'kantoku', 'sanpo'];
function small(n) {
  const L = ['kata', 'janken'],
    t = life.tanomi;
  if (n.crowd) L.push('kusa');
  if (!t || t.day !== life.day) L.push('todoke', 'todoke');
  if (A.best()) L.push('mise');
  const k = pick(L),
    d = TANOMI[k];
  if (k !== 'todoke') return { k, q: pick(d.q) };
  const to = pick(TO.filter(i => i !== n.id && who[i] && !who[i].out)) || 'baa',
    thing = pick(d.mono);
  return { k, to, thing, q: `${thing}を ${who[to].label}に とどけて くれない？` };
}

/* ---------- 会話の モード ---------- */
export function talkMode(n) {
  const p = player.pos,
    folk = !!n.crowd,
    fixed = !folk && (!!n.ctrl || n === who.ossan?.ride);
  let t = 0,
    to = null, // ぼくの 立つ ところ
    picks = null,
    then = null, // つぎに すすむと する こと
    tap = null, // 肩たたきなどの 連打
    keep = null,
    extra = 0;
  const M = {
    talk: true,
    n,
    map: true,
    calm: true,
    quit: 'ばいばい',
    get picks() {
      return picks;
    },
    get tapping() {
      return tap;
    },
    label: () => (tap ? tap.l : picks ? '' : 'つぎ'),
    enter,
    update,
    exit,
    act() {
      if (tap) hitTap();
      else if (picks) picks[0][1]();
      else next();
    },
    choose: i => picks?.[i]?.[1](),
    next
  };
  const line = (s, f, o) => {
      say(n, s, 1e4);
      then = f || bye;
      picks = null;
      show();
      if (!o) more(n, true);
    },
    ask = (s, L) => {
      say(n, s, 1e4);
      picks = L;
      then = null;
      show();
    };
  function show() {
    const B = $('kw');
    B.hidden = !picks;
    B.replaceChildren(
      ...(picks || []).map(([l, f], i) => {
        const b = document.createElement('button');
        b.textContent = l;
        b.className = i ? '' : 'go';
        b.addEventListener('click', e => {
          e.stopPropagation();
          sfx('tick');
          f();
        });
        return b;
      })
    );
  }
  function next() {
    if (picks || tap || t < 0.25) return;
    const f = then;
    then = null;
    sfx('tick');
    f ? f() : bye();
  }
  const bye = () => A.end();

  function enter() {
    player.lock = true;
    player.speed = 0;
    $('kwT').hidden = false;
    $('app').classList.add('kaiwa');
    // 相手は 手を とめて 立ちどまる
    if (folk) n.stay = 1e4;
    else if (!fixed) {
      n.talking = true;
      keep = { pose: n.pose, want: n.want };
      if (WORK.includes(n.pose) && n.seat === null) n.pose = 'idle';
    }
    // むかい合う 場所：すわって いる 人には 正面、立って いる 人には いまの 向きから
    const q = n.pos,
      R = n.R || (n.seat > 0 || fixed ? 1.5 : 1.35),
      a0 = Math.atan2(p.x - q.x, p.z - q.z),
      list = n.seat > 0 ? [n.face, a0] : [a0, a0 + 0.6, a0 - 0.6];
    for (const a of list) {
      const s = { x: q.x + Math.sin(a) * R, y: p.y, z: q.z + Math.cos(a) * R };
      if (blocked(s.x, p.y + 0.8, s.z) || Math.abs(surfaceAt(s.x, s.z, p.y + 0.5).y - p.y) > 0.35) continue;
      to = s;
      break;
    }
    n.look?.(p.x, p.z);
    cam.mado = !!n.mado; // 窓口ごしの 相手。カメラは ぼくの がわに 置く
    cam.big = n.own || n.tall > 3 ? n.tall : 0;
    talkCam(q, 1e9);
    cam.side = Math.sin(cam.yaw - Math.atan2(q.x - p.x, q.z - p.z) - Math.PI) < 0 ? -1 : 1;
    // 大きな 相手：家に じゃまされない がわから 見る
    if (cam.big > 2.2) {
      const D = cam.big * 1.3 + 0.5,
        free = s => {
          const a = Math.atan2(q.x - p.x, q.z - p.z) + Math.PI + s * 0.92;
          let r = 1;
          while (r < D && !blocked((p.x + q.x) / 2 + Math.sin(a) * r, p.y + 2, (p.z + q.z) / 2 + Math.cos(a) * r))
            r += 0.5;
          return r;
        };
      if (free(-cam.side) > free(cam.side) + 0.6) cam.side = -cam.side;
    }
    begin();
  }
  function exit() {
    player.auto = 0;
    player.lock = false;
    cam.talk = null;
    $('kw').hidden = true;
    $('kwT').hidden = true;
    $('app').classList.remove('kaiwa');
    quiet(n);
    if (folk) n.stay = Math.min(n.stay, 1.6);
    else if (keep) {
      n.talking = false;
      if (n.pose === 'idle' && !n.trip && !n.path.length) n.pose = keep.pose;
      n.want = n.path.length ? n.want : keep.want;
      n.wait = Math.max(n.wait === 1e9 ? 1e9 : n.wait, 3);
    }
  }
  function update(dt) {
    t += dt;
    const q = n.pos;
    // 相手の ほうへ よって、むかい合う
    if (to) {
      const dx = to.x - p.x,
        dz = to.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.05 || t > 1.1) {
        to = null;
        player.auto = 0;
      } else {
        const m = Math.min(d, 1.7 * dt);
        p.x += (dx / d) * m;
        p.z += (dz / d) * m;
        resolve(p, 0.25, 0.37);
        player.auto = 1.5;
      }
    }
    const a = Math.atan2(q.x - p.x, q.z - p.z);
    player.face += Math.atan2(Math.sin(a - player.face), Math.cos(a - player.face)) * (1 - Math.exp(-dt * 10));
    if (tap) {
      tap.t -= dt;
      A.gauge(tap.n / tap.N);
      if (tap.t <= 0) endTap(false);
    }
    if (Math.hypot(q.x - p.x, q.z - p.z) > 5 + (n.R || 0)) bye();
  }

  /* ---- 話の すじ ---- */
  function begin() {
    if (n.ika > 0) return angry();
    if (n.own) {
      if (life.sumu[n.k] !== undefined) A.fun('sumu');
      return line(n.own(), menu);
    }
    if (awake.t > 0) return line(mindLine(), bye);
    const o = odd(n);
    if (o) return line(o, bye);
    // とどけもの
    const T = life.tanomi;
    if (T && T.to === n.id && T.day === life.day) {
      life.tanomi = null;
      return thanks(T.yen, `${T.thing}だね。わざわざ ありがとう！`);
    }
    const s = folk ? null : talkAsk(n);
    if (s === 'done') return then0(); // お礼は kurashi.js が 言う
    if (s) {
      const q = A.ask(n);
      if (s === 'again') return line(q.q, bye);
      return line(hello(), () =>
        ask(q.q, [
          [
            'いいよ！',
            () => {
              accept(n);
              yes();
              line(pick(['ほんと？　たのんだよ！', 'たすかる！　まってるね。', 'やった！　おねがいね。']), bye);
            }
          ],
          ['またこんど', no]
        ])
      );
    }
    line(folk ? folkLine(n) : n.linesNow()[0], menu);
  }
  const then0 = () => {
    then = bye;
    picks = null;
    show();
  };
  const hello = () => {
    const h = time.hour;
    return pick(
      h < 10
        ? ['おはよう！　ちょうど よかった。', 'おはよう。あのね。']
        : h < 17
          ? ['お、いい ところに 来た。', 'あ、ちょうど よかった！', 'ねえねえ、ちょっと いい？']
          : ['こんばんは。ちょっと いいかい？', 'お、いい ところに。']
    );
  };
  function yes() {
    player.pose = 'cheer';
    sfx('caught');
    A.later(0.9, () => player.pose === 'cheer' && (player.pose = null));
  }
  function no() {
    line(pick(['そっか。また 声を かけてね。', 'いいよ いいよ、気が むいたらね。', 'ざんねん。またね。']), bye);
  }
  // ひととおり 話した あと：頼まれたり、もっと 話したり
  function menu() {
    extra++;
    const wish = !n.own && (!n.wish || n.wish !== life.day);
    if (extra === 1 && wish && Math.random() < (folk ? 0.5 : 0.35)) {
      n.wish = life.day;
      return favor(small(n));
    }
    const b = A.best(),
      L = [
        ['もっと 話す', () => line(n.own ? n.own() : folk ? folkLine(n) : n.linesNow()[0], extra > 2 ? bye : menu)],
        ['ばいばい', () => A.end(pick(['またね！', 'きを つけてな。', 'じゃあね。']))]
      ];
    if (n.deal) L.splice(0, 0, [typeof n.deal.l === 'function' ? n.deal.l() : n.deal.l, () => line(n.deal.f(), menu)]);
    if (b && !n.own && n.boast !== b.name)
      L.splice(1, 0, [
        'じまんする',
        () => {
          n.boast = b.name;
          player.pose = 'cheer';
          A.later(1.2, () => player.pose === 'cheer' && (player.pose = null));
          line(pick(BOAST[Math.min(3, b.r)]).replace('＊', b.name), menu);
          if (!folk && !fixed && b.r > 2 && n.seat === null) {
            n.pose = 'waveBig';
            A.later(1.6, () => n.pose === 'waveBig' && (n.pose = 'idle'));
          }
        }
      ]);
    ask(pick(['ほかに なにか ある？', 'ん？　どうした？', 'それで、それで？']), L);
  }
  const thanks = (y, s) => {
    earn(y);
    saveLife();
    sfx('yen');
    A.toast('おれい', `＋${y.toLocaleString()}円`, 2.4);
    A.fun('ask');
    for (let i = 0; i < 14; i++)
      spark(
        n.pos.x + rr(-0.4, 0.4),
        n.pos.y + 1.5,
        n.pos.z + rr(-0.4, 0.4),
        rr(-1, 1),
        rr(1, 3),
        rr(-1, 1),
        0xffd84a,
        1,
        0.08,
        5
      );
    line(s, bye);
  };
  function favor(w) {
    const go = {
      todoke() {
        life.tanomi = { to: w.to, thing: w.thing, yen: Math.round(rr(20, 36)) * 10, day: life.day };
        saveLife();
        A.goal('tanomi');
        yes();
        line(`はい、${w.thing}。よろしくね！`, bye);
      },
      kata: () => startTap('トン！', 14, 5, 'kata'),
      kusa: () => startTap('ひっぱる！', 14, 5, 'kusa'),
      janken,
      mise() {
        const b = A.best();
        thanks([30, 60, 120, 300][Math.min(3, b.r)], pick(BOAST[Math.min(3, b.r)]).replace('＊', b.name));
      }
    }[w.k];
    ask(w.q, [
      ['いいよ！', go],
      ['またこんど', no]
    ]);
  }
  /* ---- 連打（肩たたき・草むしり） ---- */
  function startTap(l, N, sec, k) {
    picks = null;
    show();
    quiet(n);
    tap = { l, N, t: sec, n: 0, k };
    player.pose = k === 'kusa' ? 'crouch' : 'push';
    A.hint(`「${l}」を ${N}回！`);
  }
  function hitTap() {
    tap.n++;
    sfx(tap.k === 'kusa' ? 'swish' : 'hit', 0.3);
    if (tap.k === 'kusa') {
      puff(p.x + Math.sin(player.face) * 0.5, p.y + 0.1, p.z + Math.cos(player.face) * 0.5, 0.35, 0.4, 0xbfa878);
      for (let i = 0; i < 5; i++)
        spark(
          p.x + Math.sin(player.face) * 0.5,
          p.y + 0.3,
          p.z + Math.cos(player.face) * 0.5,
          rr(-1.5, 1.5),
          rr(2, 4),
          rr(-1.5, 1.5),
          0x6fae3c,
          0.8,
          0.07,
          9
        );
    } else if (!folk) n.lift = 0.03;
    player.swingK = 1;
    A.later(0.06, () => !folk && (n.lift = 0));
    if (tap.n >= tap.N) endTap(true);
  }
  function endTap(ok) {
    const k = tap.k;
    tap = null;
    player.pose = null;
    A.hint('');
    A.gauge(null);
    ok ? thanks(pick([100, 120, 150]), pick(TANOMI[k].ok)) : thanks(50, 'うん、そこそこ きいた。ありがとね。');
  }
  /* ---- じゃんけん ---- */
  function janken() {
    const H = ['グー', 'チョキ', 'パー'];
    ask(
      'さいしょは グー！　じゃん、けん……',
      H.map((h, i) => [
        h,
        () => {
          const o = (Math.random() * 3) | 0,
            r = (o - i + 3) % 3; // 1=かち 2=まけ
          if (!r) return ask(`${H[o]}！　あいこで……`, picks);
          sfx(r === 1 ? 'caught' : 'miss');
          r === 1
            ? thanks(100, `${H[o]}！　まけたー！　はい、100円。`)
            : line(`${H[o]}！　かったー！　わっはっは。`, bye);
        }
      ])
    );
  }
  /* ---- ポカッと した あと ---- */
  function angry() {
    ask(pick(['さっきの、いたかったぞ！', 'むすーっ。', 'なにか 言う ことは？']), [
      [
        'ごめんなさい',
        () => {
          n.ika = 0;
          player.pose = 'bow';
          A.later(1.4, () => player.pose === 'bow' && (player.pose = null));
          line(pick(['……よし、ゆるす。', 'わかれば いいんだよ。', 'もう しちゃ だめだよ。']), menu);
        }
      ],
      ['しらんぷり', () => line(pick(['まったく、さいきんの 子は！', 'おかあさんに 言いつけるよ！']), bye)]
    ]);
  }
  return M;
}

// 目標の 紙に のせる とどけもの
const ENT = { id: 'tanomi', c: 'ask', h: '', now: () => true, at: () => whereIs(life.tanomi?.to) };
export const tanomiNow = () => {
  const T = life.tanomi;
  if (!T || T.day !== life.day || !who[T.to]) return [];
  ENT.q = `${who[T.to].label}に ${T.thing}`;
  return [ENT];
};
export function initHanasu(api) {
  A = api;
  $('kwT').addEventListener('click', () => A.mode()?.talk && A.mode().next());
}
