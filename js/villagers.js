// 村の人たちの暮らし、おしゃべり、道をゆく車
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { view } from './view.js';
import { heightAt, waterAt, PLACE } from './terrain.js';
import { ROADS } from './map.js';
import { surfaceAt, resolve } from './physics.js';
import { player } from './player.js';
import { time, weather } from './daynight.js';
import { props } from './world.js';
import { ROOMS, room, inRoom } from './rooms.js';
import { sfx } from './audio.js';

const rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let scene, cam;
export const npcs = [],
  who = {};
export const alert = { on: false }; // on=事件中

/* ---------- ふきだし ---------- */
const camAt = new THREE.Vector3(),
  bubbles = [],
  tmp = new THREE.Vector3();
export function say(n, text, sec = 2.6, big = false) {
  let b = bubbles.find(q => q.n === n) || bubbles.find(q => !q.n);
  if (!b) {
    if (bubbles.length >= (alert.on ? 2 : 3)) {
      b = bubbles.reduce((a, q) => (q.t < a.t ? q : a));
    } else {
      b = { el: document.createElement('div') };
      document.getElementById('says').append(b.el);
      bubbles.push(b);
    }
  }
  b.n = n;
  b.t = sec + text.length * 0.05;
  b.el.className = 'say' + (big ? ' big' : '');
  b.el.textContent = '';
  if (n.label) {
    const s = document.createElement('i');
    s.textContent = n.label;
    b.el.append(s);
  }
  b.el.append(text);
  b.el.hidden = false;
  b.w = b.el.offsetWidth / 2 + 8;
  b.h = b.el.offsetHeight + 10;
  n.talkT = big ? 0 : 1.6;
  if (!big) sfx('blip', n.pitch || 1, Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z));
}
function updateSays(dt, camera) {
  for (const b of bubbles) {
    if (!b.n) continue;
    b.t -= dt;
    const n = b.n;
    tmp.set(n.pos.x, n.pos.y + (n.tall || 1.9), n.pos.z);
    const d = tmp.distanceTo(camera.position);
    tmp.project(camera);
    const off = tmp.z > 1 || d > (n.far || 45);
    if (b.t <= 0) {
      b.n = null;
      b.el.hidden = true;
      continue;
    }
    b.el.style.visibility = off ? 'hidden' : '';
    b.el.style.opacity = d > 16 ? Math.max(0.35, 1 - (d - 16) / 26) : 1;
    const x = Math.min(view.w - b.w, Math.max(b.w, (tmp.x * 0.5 + 0.5) * view.w)),
      y = Math.min(view.h - 110, Math.max(b.h + (alert.on ? 44 : 8), (0.5 - tmp.y * 0.5) * view.h));
    b.y = y;
    b.x = x;
    for (const o of bubbles)
      if (o !== b && o.n && Math.abs(o.x - x) < o.w + b.w && Math.abs(o.y - y) < b.h && o.t > b.t) {
        b.el.style.visibility = 'hidden';
      }
    b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}
export const hush = () =>
  bubbles.forEach(b => {
    b.n = null;
    b.el.hidden = true;
  });

/* ---------- 人 ---------- */
export const SIZE = { hook: 0.38, taru: 0.52, salt: 0.45, onigiri: 1 }; // 手に持つときの大きさ
export const TOOL = {
  kuwa: 3.35,
  kusakari: 3.05,
  sasumata: 2.95,
  nozzle: 2.65,
  net: 0.75,
  megaphone: 1.75,
  onigiri: 0,
  lightstick: 1.5,
  ofuda: 0.5,
  chochin: 0,
  salt: 0,
  hook: 1.5,
  bachi: 1.4,
  raygun: 1.5,
  launcher: 1.2,
  taru: 0,
  rod: 1.35
};
export const hear = { f: null }; // 町の ようすで かわる ひとこと
export class Npc {
  constructor(id, label, d) {
    Object.assign(this, { id, label, pitch: 1, lines: [], stops: [], ...d });
    this.rig = new Rig(d.body || id, { shadow: d.shadow ?? true });
    this.root = this.rig.root;
    if (d.tint) {
      const m = (this.rig.mesh.material = this.rig.mesh.material.clone());
      m.color.multiply(new THREE.Color(...d.tint));
    }
    const [x, z, f = 0] = d.at || [0, 0];
    this.pos = new THREE.Vector3(x, d.y ?? surfaceAt(x, z, d.high ? 90 : heightAt(x, z) + 1).y, z);
    this.face = f;
    this.home = [x, z, f];
    this.v = 0;
    this.path = [];
    this.pose = d.pose || 'idle';
    this.pose0 = this.pose;
    this.st = 0;
    this.wait = rr(3, 9);
    this.li = 0;
    this.t0 = rr(0, 9);
    this.item = null;
    this.items = {};
    this.seat = d.seat ?? null;
    this.lift = 0;
    this.stuck = 0;
    this.tall = this.rig.top + 0.42;
    this.roll = 0;
    this.hp = 100;
    scene.add(this.root);
    this.apply(0);
  }
  hold(k) {
    if (this.item === k) return;
    if (this.item) this.items[this.item].visible = false;
    this.item = k;
    if (!k) return;
    let m = this.items[k];
    if (!m) {
      m = this.items[k] = model(k);
      m.rotation.x = TOOL[k] ?? 0;
      m.scale.setScalar(SIZE[k] || 1);
      this.rig.handR.add(m);
    }
    m.visible = true;
  }
  go(x, z, speed = 1.15, then) {
    this.path = [[x, z]];
    this.speed = speed;
    this.then = then;
    this.seat = null;
    this.stuck = 0;
  }
  look(x, z) {
    this.want = Math.atan2(x - this.pos.x, z - this.pos.z);
  }
  update(dt, now) {
    const p = this.pos,
      pl = player.pos,
      far = Math.hypot(p.x - pl.x, p.z - pl.z);
    let v = 0;
    if (this.talkT > 0) this.talkT -= dt;
    if (this.ctrl) {
      this.ctrl(this, dt, now);
      this.root.visible = !this.gone;
      if (!this.gone) this.apply(dt, now);
      return;
    }
    if (this.out || (far > 190 && !this.held && !alert.on)) {
      this.root.visible = false;
      if (this.out) return;
      if (this.stops.length) return;
    }
    if (this.path.length && !this.held) {
      const [x, z] = this.path[0],
        dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz),
        sp = this.speed;
      if (d < 0.35 + sp * 0.04) {
        this.path.shift();
        if (!this.path.length) {
          const f = this.then;
          this.then = null;
          f?.();
        }
      } else {
        let a = Math.atan2(dx, dz);
        if (this.side > 0) {
          this.side -= dt;
          a += 1.35 * this.dir;
        }
        const m = Math.min(d, sp * dt),
          ox = p.x,
          oz = p.z;
        p.x += Math.sin(a) * m;
        p.z += Math.cos(a) * m;
        if (!this.ghost) resolve(p, 0.28);
        const got = Math.hypot(p.x - ox, p.z - oz);
        v = got / Math.max(dt, 0.001);
        this.stuck = got < m * 0.45 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
        if (this.stuck > 0.5) {
          this.stuck = 0;
          this.side = rr(0.5, 1.1);
          this.dir = Math.random() < 0.5 ? -1 : 1;
          this.tries = (this.tries || 0) + 1;
          if (this.tries > 9) {
            this.tries = 0;
            p.x = x;
            p.z = z;
          }
        }
        this.want = a;
      }
    } else if (!alert.on && this.stops.length && !this.held) {
      this.wait -= dt;
      if (this.wait < 0) {
        this.st = (this.st + 1) % this.stops.length;
        const s = this.stops[this.st];
        this.pose = 'idle';
        this.hold(s.carry ? s.item : null);
        this.go(s.x, s.z, s.v || this.sp || 1.1, () => this.arrive(s));
        this.wait = 1e9;
      }
    }
    if (this.want !== undefined) this.face += wrap(this.want - this.face) * (1 - Math.exp(-dt * 7));
    this.v += (v - this.v) * (1 - Math.exp(-dt * 10));
    if (!this.fly) {
      const s = surfaceAt(p.x, p.z, p.y);
      p.y += (Math.max(s.y, s.kind === 'water' ? waterAt(p.x, p.z) - 0.85 : -99) - p.y) * (1 - Math.exp(-dt * 14));
    }
    this.root.visible =
      far < 120 &&
      (p.x < 900 || !!room.key) &&
      this.root.position.distanceToSquared(camAt.set(cam.position.x, cam.position.y - 1, cam.position.z)) > 1.3;
    if (this.root.visible) this.apply(dt, now);
  }
  arrive(s) {
    this.pose = s.pose || 'idle';
    this.want = s.f;
    this.hold(s.item || null);
    this.seat = s.seat ?? null;
    this.wait = s.sec ?? rr(9, 20);
    if (s.y) this.pos.y = s.y;
  }
  apply(dt, now = 0) {
    const g = this.rig,
      t = now + this.t0,
      sz = this.rig.top / 1.5,
      busyArms = this.path.length && ['push', 'carry'].includes(this.pose);
    if (this.act) g.set(this.act(t), this.actK || 20, dt);
    else if (this.v > 0.12) {
      g.walk(dt, this.v, sz, !busyArms && !this.arms);
      if (this.arms) g.set(this.arms(t), 16, dt);
      if (busyArms) {
        const q = POSE[this.pose](t);
        g.set({ lu: q.lu, ru: q.ru, lf: q.lf, rf: q.rf, li: q.li, ri: q.ri, tx: q.tx }, 12, dt);
      }
    } else
      g.set(
        this.talkT > 0 && ['idle', 'sit'].includes(this.pose)
          ? { ...POSE[this.pose](t), ...(this.pose === 'idle' ? POSE.talk(t) : {}) }
          : POSE[this.pose](t),
        9,
        dt
      );
    const near = !this.ctrl && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < 5 && !alert.on;
    if (!this.ctrl)
      g.set(
        {
          hy:
            near && this.v < 0.3
              ? Math.max(
                  -1,
                  Math.min(1, wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.face))
                )
              : 0
        },
        5,
        dt
      );
    if (this.aimGun && this.item)
      this.items[this.item].rotation.x = 1.57 - (g.c.ru + g.c.rf) - g.c.tx + (this.aimY || 0);
    g.apply(this.v > 0.12 || this.act ? null : this.seat);
    if (this.roll) {
      Q.setFromEuler(E.set(this.roll, this.face + (this.spin || 0), 0, 'YXZ'));
      D.set(0, -0.75, 0).applyQuaternion(Q);
      this.root.position.set(this.pos.x + D.x, this.pos.y + this.lift + 0.75 + D.y, this.pos.z + D.z);
      this.root.quaternion.copy(Q);
    } else {
      this.root.position.set(this.pos.x, this.pos.y + this.lift, this.pos.z);
      this.root.rotation.set(0, this.face + (this.spin || 0), 0);
    }
  }
  talk() {
    const l = this.linesNow();
    this.look(player.pos.x, player.pos.z);
    if (this.seat !== null || ['hoe', 'mow'].includes(this.pose)) this.want = undefined;
    this.wait = Math.max(this.wait === 1e9 ? 1e9 : this.wait, 5);
    say(this, l[this.li++ % l.length], 3.2);
  }
  linesNow() {
    const c = Math.random() < 0.4 ? hear.f?.(this) : null;
    if (c) return [c];
    const h = time.hour;
    if (this.news && Math.random() < 0.6) return [this.news];
    if (weather.rain > 0.4 && !this.staff) return ['ひと雨きたねえ。すぐやむよ。'];
    if ((h > 18.8 || h < 5.5) && !this.staff) return this.night || ['もう おそいよ。気をつけて帰りなさいね。'];
    return this.lines;
  }
}
const Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  D = new THREE.Vector3();
const {
  school: SC,
  hall: HA,
  super: SU,
  conbini: CO,
  home: HO,
  baa: BB,
  gas: GS,
  park: PK,
  plaza: PZ,
  ground: GR
} = PLACE;
export const FIGHTERS = ['jii', 'baa', 'obaa', 'ossan', 'obasan', 'gasu', 'cook', 'shobo', 'neesan', 'girl'];
function cast() {
  const add = (id, label, d) => {
      const n = new Npc(id, label, d);
      npcs.push(n);
      who[id] = n;
      return n;
    },
    K = BB.z - 4;
  add('jii', 'げんさん', {
    at: [BB.x - 16, BB.z + 13, -1.2],
    pitch: 0.72,
    stops: [
      { x: BB.x - 17, z: BB.z + 15, f: -2.6, pose: 'hoe', item: 'kuwa', sec: 24, carry: 1 },
      { x: BB.x - 25, z: BB.z + 11, f: 1.6, pose: 'hoe', item: 'kuwa', sec: 20, carry: 1 },
      { x: BB.x - 14, z: BB.z + 9, f: 0.6, pose: 'idle', sec: 8 }
    ],
    lines: [
      'ことしの なすは、ええ出来だ。',
      'この刀か？　一秒に 三万回 ふるえる。大根も よく切れるぞ。',
      '半鐘を鳴らせば、みんな集まる。空き地の 火の見やぐらだ。',
      '腰が痛いと言っとる場合じゃない。巨人には ひざカックンだ。'
    ]
  });
  add('baa', 'おばあちゃん', {
    at: [BB.x + 1.5, K + 6.6, 0.3],
    pitch: 1.12,
    stops: [
      { x: BB.x + 1.5, z: K + 6.8, f: 0.2, pose: 'idle', sec: 16 },
      { x: BB.x + 4, z: K + 9, f: 3.0, pose: 'light', sec: 9 },
      { x: BB.x - 7.5, z: K + 6, f: -1.4, pose: 'crouch', sec: 14 }
    ],
    lines: [
      'おかえり。すいか、切ってあるよ。',
      'この ガトリングはねえ、嫁入り道具なんだよ。',
      'ぼうしは ちゃんと かぶっていくんだよ。',
      '毎分 六千発。豆まきの ときに 便利でねえ。'
    ],
    night: ['花火、あぶないから 水をくんでおいで。']
  });
  add('obaa', 'ヨシさん', {
    at: [props.choku[0] + 2.2, props.choku[1] - 2, 1.57],
    pitch: 1.05,
    stops: [
      { x: props.choku[0] + 2.1, z: props.choku[1] - 2, f: 1.57, pose: 'idle', sec: 30 },
      { x: props.choku[0] + 2.4, z: props.choku[1] + 2.2, f: -1.8, pose: 'light', sec: 12 }
    ],
    lines: [
      'ぜんぶ百円だよ。お代は 缶に入れとくれ。',
      'トマト、食べてくかい？　冷えてるよ。',
      'ミサイルは 野菜といっしょ。朝どりが いちばん 飛ぶの。'
    ]
  });
  add('ossan', '田中のおっちゃん', {
    at: [-60, 124, 0],
    pitch: 0.8,
    lines: [
      'おう！　田んぼは おれの命よ。',
      'ロケットハンマーはな、燃料が 軽油だ。トラクターと いっしょ。',
      'トラクターは ゆっくりが いちばん はやいんだ。'
    ]
  });
  add('obasan', '駄菓子屋のおばちゃん', {
    at: [25.3, -18.4, 0.2],
    pitch: 1.2,
    stops: [
      { x: 25.3, z: -18.4, f: 0.2, pose: 'idle', sec: 26 },
      { x: 18, z: -17.4, f: -0.6, pose: 'mow', sec: 14 }
    ],
    lines: [
      'いらっしゃい。くじ、引いてくかい？',
      'その丸いの？　あめ玉じゃないよ、グレネード。',
      'UFOが来ると、テレビの写りが わるくなるのよ。'
    ]
  });
  add('gasu', 'スタンドのケンさん', {
    at: [GS.x + 4.6, GS.z - 6.6, 3.1],
    pitch: 0.92,
    stops: [
      { x: GS.x + 4.6, z: GS.z - 6.8, f: 3.1, pose: 'wave', sec: 9 },
      { x: GS.x - 5, z: GS.z - 4, f: 1.6, pose: 'idle', sec: 16 },
      { x: GS.x + 7.6, z: GS.z - 3, f: 1.9, pose: 'mow', sec: 10 }
    ],
    lines: [
      'オーライ、オーライ！',
      '自転車？　空気、入れてやるよ。ただでいいって。',
      'プラズマ、満タンで。……あ、こっちの話。',
      '宇宙人も たまに満タンにしていくよ。'
    ]
  });
  add('cook', '食堂の大将', {
    at: [37.4, -18.2, 0.1],
    pitch: 0.78,
    stops: [
      { x: 37.4, z: -18.2, f: 0.1, pose: 'idle', sec: 22 },
      { x: 44.6, z: -17.4, f: -0.5, pose: 'mow', sec: 12 }
    ],
    lines: [
      'へい らっしゃい！　冷やし中華、はじめたよ。',
      'ビーム包丁はな、切り口が こげるのが 玉にきずだ。',
      '巨人の日は、大盛りの日だ。'
    ]
  });
  add('shobo', '消防団のコウジさん', {
    at: [PZ.x + 9, PZ.z - 1, 0.2],
    pitch: 0.86,
    stops: [
      { x: PZ.x + 9.4, z: PZ.z - 1, f: 0.3, pose: 'idle', sec: 16 },
      { x: PZ.x + 5, z: PZ.z + 2, f: 2.9, pose: 'crouch', sec: 14 },
      { x: PZ.x + 12, z: PZ.z + 1, f: 2.4, pose: 'idle', sec: 10 }
    ],
    lines: [
      '点検よし！　放水砲よし！',
      '巨人には 水がいちばん。ダイヤも切れる 水圧だけどね。',
      '第三分団は 巨人・宇宙人 担当なんだ。火事は 第一分団。',
      'その半鐘を たたくと、出動だぞ。'
    ]
  });
  add('neesan', '役場のゆみさん', {
    at: [HA.x - 7, HA.z + 13, 1.57],
    pitch: 1.3,
    stops: [
      { x: HA.x - 7, z: HA.z + 12.6, f: 0.1, pose: 'idle', sec: 14 },
      { x: HA.x + 7, z: HA.z + 13, f: 0.4, pose: 'talk', sec: 10 },
      { x: PK.x - 4, z: PK.z + 3, f: 2.4, pose: 'idle', sec: 14 }
    ],
    lines: [
      '征服の とどけ出は、窓口で うけたまわっています。',
      'ドローンは 町の備品です。さわらないでね。',
      'きょうは 巨人も UFOも、だいたい 時間どおりね。'
    ]
  });
  add('girl', 'みさき', {
    at: [PK.x + 2, PK.z + 1, 0],
    pitch: 1.55,
    stops: [
      { x: PK.x + 5, z: PK.z + 3, f: 1.4, pose: 'crouch', sec: 14 },
      { x: PK.x - 15, z: PK.z - 2, f: -2.2, pose: 'idle', sec: 10 },
      { x: PK.x + 14, z: PK.z + 4, f: 0.2, pose: 'waveBig', sec: 6 }
    ],
    lines: [
      'ねえねえ、カブトムシ見た？',
      'レールガン、じゆうけんきゅうで 作ったの。',
      '巨人の おなかの音、すっごいの！',
      'しゅくだい？　……なんのこと？'
    ]
  });
  // 町で くらす人たち
  const ex = (id, label, body, d) => add(id, label, { body, ...d, extra: 1 }),
    R = (k, n, dx = 0, dz = 0) => {
      const q = inRoom(k, n);
      return [q.x + dx, q.z + dz];
    },
    gx = GR.x,
    gz = GR.z;
  ex('mom', 'おかあさん', 'neesan', {
    at: [...R('home', 'mom'), 3.1],
    staff: 1,
    tint: [1.05, 0.92, 0.86],
    pitch: 1.18,
    pose: 'mow',
    lines: [
      'おかえり。手、あらった？',
      'ごはん できてるよ。ちゃぶ台に すわりなさい。',
      '巨人？　きのう ゴミ出しのときに 会ったわよ。',
      '宿題は？　……そう、そういう顔ね。'
    ]
  });
  ex('yuta', 'ゆうた', 'boy', {
    at: [gx - 10, gz + 4, 0],
    tint: [1, 0.86, 0.7],
    pitch: 1.45,
    sp: 4.4,
    stops: [
      [-22, 6],
      [4, -8],
      [20, 7],
      [-4, 9]
    ].map(([a, b]) => ({ x: gx + a, z: gz + b, sec: rr(0.3, 2) })),
    lines: [
      'ＰＫ しようぜ！　ゴールのとこで 待ってる！',
      '校舎の 屋上、紙ひこうきが めちゃくちゃ とぶんだって。',
      'おれ、跳び箱 8段 とべるし。'
    ]
  });
  ex('saku', 'さくら', 'girl', {
    at: [gx + 12, gz - 6, 0],
    tint: [0.84, 0.92, 1.1],
    pitch: 1.6,
    sp: 4,
    stops: [
      [-16, -6],
      [12, 9],
      [24, -9],
      [0, 2]
    ].map(([a, b]) => ({ x: gx + a, z: gz + b, sec: rr(0.5, 3) })),
    lines: ['だるまさんが ころんだ、校舎の うらで やってるよ。', 'となりの駅まで 電車で いったこと ある？']
  });
  ex('sensei', 'はやし先生', 'gasu', {
    at: [SC.x + 7, SC.z + 9, 0.2],
    tint: [0.8, 0.84, 0.95],
    pitch: 0.9,
    stops: [
      { x: SC.x + 7, z: SC.z + 9, f: 0.2, pose: 'fold', sec: 22 },
      { x: SC.x - 14, z: SC.z + 9, f: 0.2, pose: 'idle', sec: 15 }
    ],
    lines: [
      '夏休みでも、校庭は あいているぞ。',
      '避難訓練は しない。みんな もう 慣れてるからな。',
      '教室で 計算クイズを 出しておいた。やってみろ。'
    ]
  });
  const [ex1, ez1] = props.platform.L(-1, 0.6);
  ex('ekiin', '駅員さん', 'shobo', {
    at: [ex1, ez1, -0.14],
    y: props.platform.y,
    tint: [0.6, 0.68, 0.95],
    pitch: 0.84,
    stops: [
      { x: ex1, z: ez1, f: -0.14, pose: 'fold', sec: 30 },
      { ...(([x, z]) => ({ x, z }))(props.platform.L(9, 1)), f: -0.14, pose: 'idle', sec: 14 }
    ],
    lines: [
      'つぎの 電車は、もうすぐ。……たぶん。',
      '踏切で 電車と きょうそうする子が いてねえ。',
      '巨人の日は、徐行運転です。'
    ]
  });
  ex('part', 'レジの よしえさん', 'obasan', {
    at: [...R('super', 'reg', 0.9, -0.2), -1.57],
    staff: 1,
    tint: [0.9, 1.05, 0.9],
    pitch: 1.22,
    lines: ['いらっしゃいませー。', 'レジ、てつだってくれる？　おこづかい出すわよ。', '夕方の タイムセールは、戦場よ。']
  });
  ex('ten', 'コンビニの店長', 'gasu', {
    at: [...R('conbini', 'work', 0.1, 0), -1.57],
    staff: 1,
    tint: [1.05, 0.9, 0.8],
    pitch: 0.96,
    lines: [
      'いらっしゃいませ。あたため ますか？',
      '夜中に 宇宙人が おでん買いに くるんだ。',
      '24時間 あいてます。襲来の日も。'
    ]
  });
  ex('syacho', '車屋の 社長', 'ossan', {
    at: [...R('cars', 'buy', 0.3, -1.9), 0.1],
    staff: 1,
    tint: [0.8, 0.86, 1.05],
    pitch: 0.8,
    lines: [
      'いい車 あるよ！　子どもでも 乗れるやつ！',
      '日向町は ぜんぶ 私道だからね。10さいでも だいじょうぶ。',
      'ゲームの 中だけだよ、ほんとは。'
    ]
  });
  ex('kacho', '役場の 係長', 'jii', {
    at: [...R('hall', 'stamp', 0, -2.2), 0],
    staff: 1,
    tint: [0.85, 0.88, 0.95],
    pitch: 0.76,
    lines: [
      'はんこが、はんこが おわらん……。',
      '「巨人 来訪届」は、三枚つづりです。',
      '征服は、まず 番号札を とってください。'
    ]
  });
  ex('sanpo', 'さんぽの キヨさん', 'baa', {
    at: [PZ.x - 10, PZ.z + 13.4, 1.57],
    tint: [0.86, 1, 0.9],
    pitch: 1.1,
    sp: 0.8,
    stops: [
      { x: -52, z: 12, f: 0, sec: 9 },
      { x: -96, z: 10.4, f: 0, sec: 9 },
      { x: -76, z: 11, f: 3.1, sec: 12 }
    ],
    lines: [
      'きょうも いい天気だねえ。',
      'うちの ミケ、見なかったかい？　路地に いると 思うんだけど。',
      'この先の 空き家、夜に 灯りが つくんだよ。'
    ]
  });
  ex('kaimono', '買いもの帰りの人', 'obasan', {
    at: [SU.x - 6, SU.z + 14.6, 0],
    tint: [1, 0.88, 0.98],
    pitch: 1.25,
    stops: [
      { x: SU.x - 8, z: SU.z + 14.4, f: 0.2, sec: 8 },
      { x: SU.x + 4, z: SU.z + 14.6, f: 0.6, pose: 'talk', sec: 12 },
      { x: SU.x + 20, z: SU.z + 14.6, f: 0, sec: 8 }
    ],
    lines: ['たまごが 98円よ！　いそいで！', 'カートが そこらじゅうに 置きっぱなしで、こまるわよねえ。']
  });
  ex('machi', '電車を 待つ人', 'cook', {
    at: [...props.platform.L(5, -0.1), -0.14],
    y: props.platform.y,
    seat: 0.46,
    pose: 'sit',
    tint: [0.8, 0.85, 0.9],
    pitch: 0.85,
    lines: ['仕事は となり町。でも 襲来の日は、在宅。', '電車に のるなら、扉が あいたときに な。']
  });
  ex('kantoku', '野球の 監督', 'ossan', {
    at: [props.home.x - 4, props.home.z + 3, -2.3],
    tint: [1, 0.95, 0.8],
    pitch: 0.78,
    pose: 'fold',
    lines: ['バッティング練習、するか？　球は 速いぞ。', '隕石が来たら、うちの 打線の 出番だ。']
  });
}
export function nearestNpc(p, r = 1.9) {
  let b = null;
  for (const n of npcs) {
    const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
    if (d < r && !n.fly && !n.out && !n.ctrl && Math.abs(n.pos.y - p.y) < 1.6) {
      r = d;
      b = n;
    }
  }
  return b;
}

/* ---------- 田んぼの道をゆく トラクター ---------- */
const tractor = { g: null, d: 60, dir: 1, a: Math.PI / 2, driver: null, x: 0, z: 0 };
export { tractor };
let TR = [],
  TL = 0;
function buildTractor() {
  const l = ROADS.find(r => r.kind === 'dirt' && r.pts.length > 5 && r.pts[0][1] > 90 && r.pts[0][0] < -200).line;
  TR = [[...l[0], 0]];
  for (let i = 1; i < l.length; i++)
    TR.push([...l[i], TR[i - 1][2] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])]);
  TL = TR[TR.length - 1][2];
  tractor.g = model('tractor', scene);
  tractor.driver = who.ossan;
  who.ossan.held = true;
}
function updateTractor(dt) {
  const T = tractor,
    o = T.driver,
    pl = player.pos;
  if (o) {
    const at = d => {
      let i = 1;
      while (i < TR.length - 1 && TR[i][2] < d) i++;
      const a = TR[i - 1],
        b = TR[i],
        k = (d - a[2]) / (b[2] - a[2]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])];
    };
    const near = Math.hypot(pl.x - T.x, pl.z - T.z) < 5;
    if (!near && weather.rain < 0.5 && time.night < 0.5) T.d += T.dir * 1.5 * dt;
    if (T.d > TL - 6) T.dir = -1;
    if (T.d < 6) T.dir = 1;
    const [x, z, a] = at(T.d);
    T.a += wrap(a + (T.dir < 0 ? Math.PI : 0) - T.a) * (1 - Math.exp(-dt * 1.2));
    T.x = x;
    T.z = z;
    T.g.position.set(x, heightAt(x, z) + 0.03 + Math.sin(T.d * 5) * 0.012, z);
    T.g.rotation.y = T.a;
    o.pos.set(x - Math.sin(T.a) * 0.5, T.g.position.y, z - Math.cos(T.a) * 0.5);
    o.fly = true;
    o.pose = 'drive';
    o.seat = 0.98;
    o.face = T.a;
    o.want = undefined;
    o.v = 0;
    const dx = pl.x - x,
      dz = pl.z - z,
      f = dx * Math.sin(T.a) + dz * Math.cos(T.a),
      w = dx * Math.cos(T.a) - dz * Math.sin(T.a);
    if (Math.abs(f) < 1.9 && Math.abs(w) < 1.15 && !player.lock) {
      const k = Math.sign(w || 1) * 1.16 - w;
      pl.x += Math.cos(T.a) * k;
      pl.z -= Math.sin(T.a) * k;
    }
  }
  T.g.visible = Math.hypot(T.x - cam.position.x, T.z - cam.position.z) < 220;
}
export const tractorNear = () => [Math.hypot(tractor.x - player.pos.x, tractor.z - player.pos.z), 0.8, 1];

export function initVillagers(s, camera) {
  scene = s;
  cam = camera;
  cast();
  buildTractor();
}
let greet = 0;
export function updateVillagers(dt, now, camera, active) {
  for (const n of npcs) n.update(dt, now);
  updateTractor(dt);
  updateSays(dt, camera);
  greet -= dt;
  const p = player.pos;
  for (const n of npcs) {
    if (n.out || n.ctrl || Math.abs(n.pos.y - p.y) > 2) continue;
    const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
    if (active && !alert.on && greet < 0 && d < 6 && !n.met && !player.lock && !player.car) {
      n.met = true;
      greet = 6;
      say(
        n,
        n.id === 'mom'
          ? 'おかえり。'
          : n.staff
            ? 'いらっしゃい。'
            : pick(
                time.hour < 10
                  ? ['おはよう！', 'おはようさん。']
                  : time.hour < 17
                    ? ['こんにちは。', 'きょうも暑いねえ。', 'おお、元気そうだな。']
                    : ['おかえり。', 'こんばんは。']
              )
      );
    }
    if (d > 25) n.met = false;
    if (d < 0.55 && !player.lock && !n.fly && !player.car) {
      const k = 0.55 / Math.max(d, 0.05);
      p.x = n.pos.x + (p.x - n.pos.x) * k;
      p.z = n.pos.z + (p.z - n.pos.z) * k;
    }
  }
}
