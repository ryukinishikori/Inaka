// へんな できごと その3：宇宙人 対 村人、村長選挙の 演説バトル
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { player } from './player.js';
import { surfaceAt } from './physics.js';
import { PLACE } from './terrain.js';
import { sfx, jingle } from './audio.js';
import { GAMES } from './games.js';
import { rr, pick, clamp, shuffle } from './game.js';
import { who, say } from './villagers.js';
import { spark, puff } from './fx.js';
import { toast } from './memories.js';
import { life, saveLife } from './store.js';
import { later } from './timer.js';

const $ = id => document.getElementById(id),
  HA = PLACE.hall,
  lerp = (a, b, k) => a + (b - a) * k;
export const voteAt = [HA.x + 13, HA.z + 14];
const CX = HA.x + 3,
  CZ = HA.z + 13.5;
// [宇宙人の 公約, [いい 返し, みんなの 声], [まあまあ, 声], [だめ, 声]]
const TALK = [
  [
    '給食を、ぜんぶ チューブに します。3秒で 食べおわります。効率、300%。',
    ['カレーの 日は、朝から うれしい！　それは チューブに 入らない！', 'そうだ！　カレーは 心だ！'],
    ['チューブの フタを、ぜったい みんな なくします！', 'たしかに なくす……'],
    ['……ちょっと 食べてみたい', 'おい！！']
  ],
  [
    '月曜日を 2回に します。やる気、2倍。',
    ['月曜日は、1回でも 多い！！！', 'うおおおお！！　そのとおり！！'],
    ['カレンダーが 印刷しなおしに なります！', 'まあ、そうね'],
    ['日曜日も 2回なら……', 'それは ずるいぞ']
  ],
  [
    '税金は ゼロ。かわりに、一家に 一頭、牛を いただきます。',
    ['牛は 税金じゃ ない！　名前が ある！　花子だ！！', '花子ーーー！！（モー）'],
    ['うちは 牛を かっていません！', 'うちもだ'],
    ['ゼロなら いいかも', '牛の 身にも なれ！']
  ],
  [
    '語尾に かならず『ワレワレハ』を つけて いただきます。',
    ['それは 語尾じゃ ない！　語頭だ！！', '国語の 先生が 泣いて よろこんでいる！'],
    ['長くて 言いにくいです！', 'うむ、長い'],
    ['わかりました、ワレワレハ', 'もう なじんでる！']
  ],
  [
    '襲来を、週2回から 週1回に へらします。',
    ['襲来させている 本人が、なにを 言うか！！', 'おまえかーーー！！'],
    ['できれば ゼロに して ください！', 'ていねいだな'],
    ['半分に なるなら、助かります', 'だまされてるぞ！']
  ],
  [
    '道を ぜんぶ、動く 歩道に します。村じゅう、歩かずに 行けます。',
    ['より道が できない！　夏休みは、より道で できている！！', 'より道、ばんざい！！'],
    ['おばあちゃんが 転びます！', 'わたしゃ 転ばないよ'],
    ['自転車で のっても いいですか', 'そこじゃ ない！']
  ],
  [
    'ワレワレは 頭が 大きい。町の ことを、2倍 考えられます。',
    ['大きさじゃ ない！　中に みんなの 顔が 入って いるかだ！！', '（ハンカチを 出す 音）'],
    ['ぼうしの 代金も 2倍です！', '赤字だ！'],
    ['かしこそう……', '気を しっかり！']
  ],
  [
    '夏休みを 400日に します。',
    ['それは もう 夏じゃ ない！　終わるから、夏なんだ！！', '……泣ける……'],
    ['宿題も 400日ぶんに なります！', 'ひえっ'],
    ['さんせーーーい！！！', '子どもは 投票 できないぞ']
  ],
  [
    '村の 名前を「ワレワレ村」に かえます。',
    ['日向町は、町だ！　村じゃ ない！！！', 'そこは ゆずれない！！'],
    ['ハンコを ぜんぶ 作りなおしです！', 'ゆみさんが 倒れた！'],
    ['ちょっと かっこいい', 'かっこよくは ない']
  ]
];
// 絵だけの 人（宇宙人）
function dummy(g, body, x, z, f, label, pitch) {
  const r = new Rig(body),
    d = {
      rig: r,
      pos: new THREE.Vector3(x, surfaceAt(x, z, 20).y, z),
      face: f,
      pose: 'idle',
      label,
      pitch,
      tall: 1.75,
      lift: 0,
      far: 60
    };
  g.obj(r.root, x, d.pos.y, z);
  r.root.rotation.y = f;
  return d;
}
function sash(text, color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 320;
  const q = c.getContext('2d');
  q.fillStyle = '#fff';
  q.fillRect(0, 0, 64, 320);
  q.strokeStyle = color;
  q.lineWidth = 6;
  q.strokeRect(4, 4, 56, 312);
  q.fillStyle = color;
  q.font = 'bold 46px sans-serif';
  q.textAlign = 'center';
  [...text].forEach((t, i) => q.fillText(t, 32, 70 + i * (240 / text.length)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 0.74),
    new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })
  );
}
const poll = (v, n) => {
  $('pollIn').style.width = clamp(v, 0, 100) + '%';
  $('pollA').textContent = n ?? Math.round(v) + '%';
};
GAMES.senkyo = {
  id: 'senkyo',
  chap: '役場の まえ',
  name: '村長選挙 演説バトル',
  rule: '宇宙人が 村長に 立候補した。げんさんに、いちばん 心に ひびく 返しを 教えよう。決めぜりふは「声の 大きさ」で きまる！',
  medal: [72, 60, 51],
  unit: '%',
  bgm: 'battle',
  wait: 1,
  btn: g => (g.gs === 'aim' ? 'いまだ！' : g.gs === 'yell' ? 'さけぶ！' : ''),
  hud: g => (g.rd < 6 ? `第${g.rd + 1}回戦` : '開票'),
  setup(g) {
    Object.assign(g, { rd: 0, v: 50, sv: 50, L: shuffle(TALK).slice(0, 4), gs: 'pre', u: 0, go_: 0, n: 0 });
    const y = surfaceAt(CX, CZ, 20).y;
    g.Y = y;
    g.put(CX - 4.6, CZ + 0.6, 0.5);
    player.hold = '';
    for (const s of [-1, 1]) {
      g.model('enzetsu', CX + s * 2.2, y, CZ, 0);
      g.model('mic', CX + s * 2.2, y + 0.7, CZ + 0.32, 0, 0.72);
    }
    g.model('keijiban', CX + 6.6, y, CZ - 0.6, -0.35);
    g.t_ = g.actor('jii', CX - 2.2, CZ - 0.1, 0, 'idle', y + 0.72);
    g.al = dummy(g, 'alien', CX + 2.2, CZ - 0.1, 0, '宇宙人 候補', 0.55);
    g.al.pos.y = y + 0.72;
    g.al.rig.root.scale.setScalar(1.36);
    const sa = sash('本人', '#c02020'),
      sb = sash('げんさん', '#1a50a0');
    sa.position.set(0.02, 0.68, 0.135);
    sa.scale.setScalar(0.72);
    sa.rotation.set(-0.05, 0, 0.62);
    g.al.rig.root.add(sa);
    g.sb = sb;
    sb.position.set(0, 1.08, 0.17);
    sb.rotation.set(-0.05, 0, 0.62);
    g.t_.root.add(sb);
    g.cr = ['cook', 'baa', 'obasan', 'neesan', 'girl', 'yuta', 'sensei', 'gasu'].map((n, i) => {
      const x = CX + ((i % 4) - 1.5) * 1.6 + (i > 3 ? 0.7 : 0) + rr(-0.2, 0.2),
        z = CZ + 4.4 + (i > 3 ? 1.5 : 0);
      return g.actor(n, x, z, Math.PI, 'idle');
    });
    g.sh = [];
    $('poll').hidden = false;
    poll(50);
    this.wide(g);
    g.cut();
  },
  // せりふは 下の まどに、一文字ずつ
  talk(g, n, t) {
    const e = $('talkP');
    e.hidden = false;
    e.className = n === g.al ? 'al' : '';
    e.innerHTML = '<i></i><b></b>';
    e.firstChild.textContent = n.label;
    g.ty = { s: t, i: 0, e: e.lastChild, p: n === g.al ? 0.5 : 0.8 };
    return t.length / 24;
  },
  hush(g) {
    $('talkP').hidden = true;
    g.ty = null;
  },
  wide(g) {
    g.look(CX - 1, g.Y + 3.5, CZ + 9.2, CX, g.Y + 1.35, CZ, 52);
  },
  onA(g) {
    g.look(CX + 3.5, g.Y + 1.95, CZ + 2.5, CX + 2.05, g.Y + 1.72, CZ, 42);
  },
  onT(g) {
    g.look(CX - 3.5, g.Y + 1.95, CZ + 2.5, CX - 2.05, g.Y + 1.72, CZ, 42);
  },
  onC(g) {
    g.look(CX + 1.2, g.Y + 2.6, CZ + 0.9, CX, g.Y + 1.05, CZ + 5.4, 54);
  },
  start(g) {
    sfx('mic');
    this.round(g);
  },
  round(g) {
    g.gs = 'alien';
    g.u = 0;
    g.cut();
    this.onA(g);
    g.al.pose = 'talk';
    g.q = g.L[g.rd];
    g.env.hint('');
    if (g.rd >= 4) {
      this.final(g);
      return;
    }
    sfx('ufo', 0.5);
    this.add_(g, -6);
    g.after(this.talk(g, g.al, g.q[0]) + 1.3, () => this.ask_(g));
  },
  ask_(g) {
    this.hush(g);
    g.gs = 'ask';
    g.u = 0;
    g.al.pose = 'idle';
    this.wide(g);
    const o = shuffle([0, 1, 2]);
    g.tq = 11 - g.rd;
    g.ask(
      'なんて 言いかえす？',
      o.map(i => g.q[i + 1][0]),
      (i, b) => {
        if (g.gs !== 'ask') return;
        b.classList.add('on');
        this.picked(g, o[i]);
      }
    );
    $('gmPick').classList.add('long');
  },
  picked(g, k) {
    g.k = k;
    g.gs = 'aim';
    g.u = 0;
    g.noAsk();
    g.cut();
    this.onT(g);
    g.t_.pose = 'talk';
    g.pop(k === 2 ? '……え、それを 言うの？' : '声の 大きさ！', '');
    g.env.hint('しるしの ところで 止める');
    g.mk = rr(0.62, 0.88);
    g.ph = Math.random() * 2;
  },
  act(g) {
    if (g.gs === 'aim' && g.u > 0.25) {
      const q = clamp(1 - Math.abs(g.gv - g.mk) / 0.3);
      g.gauge(null);
      g.env.hint('');
      g.gs = 'say';
      const t = g.q[g.k + 1][0];
      const len = this.talk(g, g.t_, q < 0.25 ? t.replace(/！/g, '').slice(0, 9) + '……（声が ちいさい）' : t);
      sfx('mic');
      player.shake = 0.1 + q * 0.15;
      g.t_.pose = q > 0.5 ? 'cheer' : 'talk';
      g.after(len + 1.1, () => this.react(g, q));
    } else if (g.gs === 'yell') {
      g.n++;
      g.score_ = Math.min(1, (g.score_ || 0) + 0.034);
      sfx('taiko');
      spark(CX - 2.2, g.Y + 2.5, CZ + 0.4, rr(-3, 3), rr(1, 4), rr(0, 4), 0xffe070, 0.5, 0.14);
      player.shake = 0.08;
    }
  },
  react(g, q) {
    this.hush(g);
    const base = [15, 7, -9][g.k],
      d = base > 0 ? base * (0.35 + 0.65 * q) : base;
    g.gs = 'react';
    g.cut();
    this.onC(g);
    g.al.pose = g.t_.pose = 'idle';
    for (const c of g.cr)
      c.pose =
        d > 8 ? pick(['cheer', 'waveBig']) : d > 0 ? pick(['wave', 'idle', 'talk']) : pick(['idle', 'bow', 'ears']);
    d > 8 ? sfx('cheer', 2, 1) : d > 0 ? sfx('clap') : sfx('boo');
    say(pick(g.cr), g.q[g.k + 1][1], 2, true);
    g.pop(d > 8 ? '心に ひびいた！！' : d > 0 ? 'まあまあ ひびいた' : 'しーん……', d > 0 ? 'ok' : 'ng');
    this.add_(g, d);
    if (d > 8)
      for (let i = 0; i < 40; i++)
        spark(
          CX + rr(-4, 4),
          g.Y + rr(3, 5),
          CZ + rr(3, 7),
          rr(-1, 1),
          rr(-1, 1),
          rr(-1, 1),
          pick([0xff8080, 0xffe080, 0x80d0ff]),
          1.5,
          0.13,
          2,
          1
        );
    g.after(2.5, () => {
      g.rd++;
      for (const c of g.cr) c.pose = 'idle';
      this.round(g);
    });
  },
  final(g) {
    this.talk(g, g.al, pick(['さいごに、催眠光線を つかいます。', 'では、ワレワレに 投票したく なる 光を 見せます。']));
    g.al.pose = 'tele';
    sfx('alarm');
    g.after(2.1, () => {
      g.gs = 'yell';
      g.u = 0;
      g.score_ = 0;
      this.wide(g);
      g.pop('目を さませ！！', 'big');
      g.env.hint('連打！！');
      g.t_.pose = 'cheer';
      this.talk(g, g.t_, 'みんなーーーっ！！　今夜は カレーじゃーーーっ！！');
    });
  },
  count(g) {
    this.hush(g);
    g.gs = 'count';
    g.u = 0;
    g.env.hint('');
    g.gauge(null);
    this.wide(g);
    g.al.pose = 'idle';
    g.pop('開票！', 'big');
    sfx('roll');
    for (const c of g.cr) c.pose = 'idle';
    const win = g.sv > 50;
    g.fin = Math.round(clamp(g.sv, 3, 97));
    g.after(3.4, () => {
      g.pop(win ? '当選！！' : '落選……', 'big');
      win ? (jingle(), sfx('cheer', 3, 1.2)) : sfx('ufo', 2);
      this[win ? 'onT' : 'onA'](g);
      g.cut();
      if (win) {
        g.t_.pose = 'cheer';
        for (const c of g.cr) c.pose = 'cheer';
        this.talk(g, g.t_, 'えー、明日から 村長……いや 町長の げんさんじゃ！');
        g.up_ = 1;
        g.after(2.6, () => {
          this.wide(g);
          this.talk(g, g.al, '……ワレワレハ、つぎの 選挙に かけます。');
        });
      } else {
        g.al.pose = 'waveBig';
        this.talk(g, g.al, 'では、さっそく。あしたから 月曜日を 2回に します。');
        for (const c of g.cr) c.pose = 'bow';
        life.mayor = life.day;
        saveLife();
      }
      for (let i = 0; i < 90; i++)
        spark(
          CX + rr(-5, 5),
          g.Y + rr(4, 7),
          CZ + rr(-1, 6),
          rr(-1, 1),
          rr(-1.5, 0),
          rr(-1, 1),
          win ? pick([0xff8080, 0xffe080, 0x80d0ff, 0xffffff]) : 0x70ff90,
          2.6,
          0.14,
          1.2,
          1
        );
      g.after(5.6, () => {
        this.hush(g);
        g.finish(g.fin);
      });
    });
  },
  add_(g, d) {
    g.v = clamp(g.v + d, 3, 97);
  },
  idle(g, dt, now) {
    this.anim(g, dt, now);
  },
  update(g, dt, now) {
    g.u += dt;
    this.anim(g, dt, now);
    if (g.ty && g.ty.i < g.ty.s.length) {
      const o = g.ty.i | 0;
      g.ty.i += dt * 24;
      const k = Math.min(g.ty.s.length, g.ty.i | 0);
      if (k !== o) {
        g.ty.e.textContent = g.ty.s.slice(0, k);
        if (k % 2) sfx('blip', g.ty.p, 6);
      }
    }
    if (g.gs === 'ask') {
      $('gmQ').style.setProperty('--q', Math.max(0, 1 - g.u / g.tq).toFixed(3));
      if (g.u > g.tq) {
        g.noAsk();
        g.k = 2;
        g.gs = 'say';
        this.talk(g, g.t_, '……えー、その、あの……');
        g.q = [g.q[0], g.q[1], g.q[2], ['', '（長い ちんもく）']];
        g.after(1.5, () => this.react(g, 0));
      }
    }
    if (g.gs === 'aim') {
      g.gv = Math.abs(((g.u * (1.15 + g.rd * 0.16) + g.ph) % 2) - 1);
      g.gauge(g.gv, g.mk);
      if (g.u > 7) this.act(g);
    }
    if (g.gs === 'yell') {
      g.score_ = Math.max(0, (g.score_ || 0) - dt * 0.055);
      g.gauge(g.score_, 0.8);
      const on = Math.min(1, g.u / 5.5);
      for (const [i, c] of g.cr.entries()) {
        c.spin = g.score_ > (i + 1) / 9 ? 0 : Math.sin(now * 3 + i) * 0.5;
        c.pose = g.score_ > (i + 1) / 9 ? 'cheer' : 'float';
      }
      if (Math.random() < dt * 30)
        spark(CX + 2.2, g.Y + 2.6, CZ + 0.3, rr(-5, 3), rr(-0.5, 1), rr(4, 8), 0x80ff90, 0.8, 0.2, 0);
      if (on >= 1) {
        const q = g.score_;
        for (const c of g.cr) c.spin = 0;
        this.add_(g, q > 0.8 ? 14 : q > 0.45 ? 4 : -10);
        g.pop(
          q > 0.8 ? 'みんなの 目が さめた！！' : q > 0.45 ? '半分 さめた' : '催眠に かかった……',
          q > 0.45 ? 'ok' : 'ng'
        );
        sfx(q > 0.45 ? 'cheer' : 'zap');
        g.gs = 'wait_';
        g.gauge(null);
        g.env.hint('');
        g.after(1.9, () => this.count(g));
      }
    }
    if (g.gs === 'count' && g.u < 3.3) {
      const k = g.u / 3.3,
        wob = Math.sin(g.u * 7) * 22 * (1 - k);
      poll(lerp(50 + wob, g.fin, k * k), Math.round(lerp(0, g.fin, k)));
    }
  },
  anim(g, dt, now) {
    const a = g.al;
    if (!a) return;
    a.rig.set((POSE[a.pose] || POSE.idle)(now), 9, dt);
    a.rig.apply();
    if (g.up_ && g.gs === 'count' && g.u > 7) {
      a.lift += dt * (1 + a.lift * 1.6);
      if (Math.random() < dt * 20) puff(a.pos.x, a.pos.y + a.lift, a.pos.z, 0.4, 0.6, 0x90ffb0);
    }
    a.rig.root.position.set(a.pos.x, a.pos.y + a.lift, a.pos.z);
    if (g.gs !== 'count') {
      g.sv += (g.v - g.sv) * (1 - Math.exp(-dt * 3));
      poll(g.sv);
    } else g.sv = g.v;
  },
  after(g, m) {
    if (!m)
      later(0.4, () =>
        toast(
          '宇宙人 町長の 一日',
          'きょう 一日、村の 人の 話し方が へんに なる。\nあしたに なれば、みんな わすれる。',
          4.5
        )
      );
  },
  clean(g) {
    $('poll').hidden = $('talkP').hidden = true;
    g.ty = null;
    $('gmPick').classList.remove('long');
    if (g.sb) {
      g.sb.parent?.remove(g.sb);
      g.sb = null;
    }
    for (const c of g.cr || []) c.spin = 0;
    g.up_ = 0;
  },
  say: [
    '一票 たりなかった。月曜日が 2回に なる……。',
    'せりかち！　薄氷の 勝利だ。',
    'いい 演説だった。げんさんが 泣いている。',
    '圧勝！　宇宙人まで げんさんに 投票した。'
  ]
};
// 宇宙人が 町長の 日は、みんなの 話し方が へん
const DECREE = [
  'ワレワレハ、げんきです。……あら、やだ。',
  '月曜日が 2回 あるの。きょうは 1回目の ほう。',
  '町長が、あいさつは ピポパに しろって。ピポパ。',
  '給食が チューブに なったの。……カレー味よ。',
  '町役場、浮いてるらしいわよ。10センチ。'
];
export const odd = n => {
  if (life.mayor !== life.day) return false;
  n.look(player.pos.x, player.pos.z);
  say(n, pick(DECREE), 3.2);
  return true;
};
void model;
