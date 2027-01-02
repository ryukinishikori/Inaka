// ミニゲームの 見物人：村の 人が あつまって、はげましたり、よろこんだり、がっかりしたり。金メダルなら 胴上げ
import * as THREE from './three.js';
import { player } from './player.js';
import { surfaceAt, resolve } from './physics.js';
import { who, say } from './villagers.js';
import { POSE } from './rig.js';
import { spark } from './fx.js';
import { sfx } from './audio.js';
import { time } from './daynight.js';

const KIDS = ['yuta', 'saku', 'girl'],
  // 場所ごとに 来そうな 人（chap = ゲームの 章）
  POOL = {
    学校: ['yuta', 'saku', 'girl', 'sensei', 'kantoku', 'jii'],
    お店: ['kaimono', 'obasan', 'saku', 'neesan', 'sanpo', 'ossan'],
    駅: ['ekiin', 'yuta', 'sanpo', 'ossan', 'girl', 'shobo'],
    田舎: ['jii', 'baa', 'yuta', 'saku', 'gasu', 'girl'],
    うち: ['mom', 'baa', 'saku', 'yuta'],
    ほか: ['yuta', 'girl', 'ossan', 'baa', 'saku', 'neesan', 'shobo']
  },
  NONE = new Set(['bath', 'kimo', 'senkyo', 'news']), // ひとりの ほうが よい もの
  SAY = {
    start: ['がんばれー！', 'いけー！', 'おっ、やってるな。', 'みてるよー！', 'しっかりー！'],
    ok: ['おおーっ！', 'うまい！', 'いいぞー！', 'すごーい！', 'その ちょうし！'],
    ng: ['ああっ……', 'おしい！', 'どんまーい！', 'まだまだ！'],
    hurry: ['あと すこし！', 'いそげー！', 'ラストー！'],
    m3: ['金メダルだーっ！！', 'てんさいだ！！', '日向町の ほこりだ！'],
    m2: ['やるなあ！', 'かっこよかった！'],
    m1: ['おつかれさま！', 'いい しょうぶだった！'],
    m0: ['つぎ、がんばろう！', 'おしかったなあ。', 'ラムネ、のむ？']
  };
const V = new THREE.Vector3(),
  eye = new THREE.PerspectiveCamera(),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  shuffle = a =>
    a
      .map(v => [Math.random(), v])
      .sort((x, y) => x[0] - y[0])
      .map(v => v[1]),
  // 手を 頭に：「ああーっ」
  AAH = t => ({ ...POSE.ears(t), hx: 0.35, tx: 0.12 }),
  CLAP = t => {
    const k = Math.abs(Math.sin(t * 11)) * 0.34;
    return { ...POSE.idle(t), lu: -0.95, ru: -0.95, lf: -1.05, rf: -1.05, li: 0.16 + k, ri: 0.16 + k };
  };
const chapOf = d => {
  for (const [k, r] of [
    ['学校', /学校/],
    ['お店', /店/],
    ['駅', /駅/],
    ['田舎', /川|田/],
    ['うち', /うち/]
  ])
    if (r.test(d.chap)) return k;
  return 'ほか';
};
// 立てる 所か：地面が 平らで、ものに ぶつからず、水や 田んぼで ない
function stand(x, z, y) {
  const s = surfaceAt(x, z, y + 1.1);
  if (Math.abs(s.y - y) > 0.75 || ['water', 'paddy'].includes(s.kind)) return null;
  const q = { x, y: s.y, z };
  resolve(q, 0.36);
  return Math.hypot(q.x - x, q.z - z) < 0.04 ? s.y : null;
}
const segD = (x, z, a, b) => {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    l = dx * dx + dz * dz || 1,
    t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};

export class Gallery {
  constructor(g) {
    this.g = g;
    this.L = [];
    this.set = false;
    this.quiet = 0;
    this.far = 0;
    this.n = 0;
    this.off = NONE.has(g.def.id) || g.def.alone;
  }
  names() {
    const g = this.g,
      used = new Set(g.actors.map(a => a[0])),
      late = time.hour > 21 || time.hour < 4,
      ids = [...shuffle(POOL[chapOf(g.def)]), ...shuffle(POOL.ほか)];
    return [...new Set(ids)].filter(
      k => who[k] && !used.has(who[k]) && !who[k].held && !who[k].talking && !(late && KIDS.includes(k))
    );
  }
  // カメラに うつって、じゃまに ならない 所を さがす
  spots(cam, n) {
    const g = this.g,
      p = player.pos,
      inn = p.x > 900, // 部屋の 中
      out = [],
      things = [
        ...g.objs.filter(o => o.visible && (o.position.x || o.position.z)).map(o => o.position),
        ...g.actors.map(a => a[0].pos)
      ].filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 30),
      at = (x, y, z) => V.set(x, y, z).project(cam).clone(),
      me = at(p.x, p.y + 1, p.z),
      aim = g.cam
        ? { x: g.cam[3], z: g.cam[5] }
        : { x: p.x + Math.sin(player.face) * 9, z: p.z + Math.cos(player.face) * 9 },
      dP = cam.position.distanceTo(p);
    for (let r = inn ? 1.6 : 2.6; r < (inn ? 4.6 : 9); r += 0.75)
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283 + r,
          x = p.x + Math.sin(a) * r,
          z = p.z + Math.cos(a) * r,
          q = at(x, p.y + 1, z),
          dc = Math.hypot(x - cam.position.x, z - cam.position.z);
        if (q.z > 1 || Math.abs(q.x) > 0.9 || Math.abs(q.y) > 0.8 || dc < (inn ? 2.2 : 3.4)) continue;
        // まえに 立つなら 画面の はし。うしろなら、ぼくに かくれない 所
        if (Math.abs(q.x - me.x) < (dc < dP + 0.4 ? 0.5 : 0.17)) continue;
        if (segD(x, z, p, aim) < (g.def.free ? 2.6 : 1.5)) continue;
        if (things.some(o => Math.hypot(o.x - x, o.z - z) < 1.15 || (!inn && segD(x, z, p, o) < 0.9))) continue;
        const y = stand(x, z, p.y);
        if (y !== null) out.push({ x, y, z, v: Math.abs(dc - (inn ? 4.5 : 8)) + Math.random() * 2.5 });
      }
    return this.choose(out, n);
  }
  // うごく ゲーム：これから とおる 道の わきに 先まわり
  ahead(n) {
    const p = player.pos,
      f = player.car?.a ?? player.face,
      w = player.car ? 5.2 : 3.2,
      out = [];
    for (let d = 15; d < 27; d += 2)
      for (const s of [-1, 1])
        for (const e of [0, 1.1, 2.2]) {
          const x = p.x + Math.sin(f) * d + Math.cos(f) * (w + e) * s,
            z = p.z + Math.cos(f) * d - Math.sin(f) * (w + e) * s,
            y = stand(x, z, p.y);
          if (y !== null) out.push({ x, y, z, v: Math.abs(d - 20) * 0.3 + e + Math.random() * 2 });
        }
    return this.choose(out, n);
  }
  choose(L, n) {
    L.sort((a, b) => a.v - b.v);
    const R = [];
    for (const q of L) {
      if (R.length >= n) break;
      if (R.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 0.95)) R.push(q);
    }
    return R;
  }
  place(S, ids) {
    const g = this.g,
      p = player.pos;
    this.L = S.slice(0, ids.length).map((q, i) => {
      const n = g.actor(ids[i], q.x, q.z, Math.atan2(p.x - q.x, p.z - q.z), 'idle', q.y),
        o = { id: ids[i], n, y: q.y, t: 0, d: rr(0, 0.25), k: '' };
      n.ctrl = o.f = (a, dt, now) => this.drive(o, dt, now);
      return o;
    });
  }
  // ひとり ぶんの 動き。k = ok / ng / end
  drive(o, dt) {
    const { n } = o,
      p = player.pos;
    n.root.visible = true;
    if (o.run) return; // 胴上げの とちゅう
    const a = Math.atan2(p.x - n.pos.x, p.z - n.pos.z);
    n.face += Math.atan2(Math.sin(a - n.face), Math.cos(a - n.face)) * (1 - Math.exp(-dt * 6));
    if (o.w > 0) {
      o.w -= dt;
      return;
    }
    o.t -= dt;
    if (o.t <= 0) {
      n.act = null;
      n.lift = 0;
      if (Math.random() < dt * 0.14) {
        n.act = CLAP;
        o.t = 1.4;
        o.k = 'clap';
      }
      return;
    }
    if (o.k === 'ok') n.lift = Math.abs(Math.sin(o.t * 9)) * 0.15 * Math.min(1, o.t * 3);
  }
  all(k, sec) {
    for (const o of this.L) {
      o.k = k;
      o.t = sec + Math.random() * 0.3;
      o.w = o.d;
      o.n.lift = 0;
      o.n.act = k === 'ok' ? POSE.cheer : k === 'ng' ? AAH : k === 'clap' ? CLAP : POSE.waveBig;
      o.n.actK = 12;
    }
  }
  tell(k, sure) {
    if (!this.L.length || (!sure && (this.quiet > 0 || Math.random() < 0.35))) return;
    this.quiet = 5;
    say(pick(this.L).n, pick(SAY[k]), 1.5);
  }
  update(dt, now) {
    const g = this.g;
    if (this.off) return;
    if (this.quiet > 0) this.quiet -= dt;
    if (!this.set) {
      if (!g.cam && !g.def.free && g.ct > 1.6) return; // カメラが きまるまで まつ
      this.set = true;
      let c = g.eye;
      if (g.cam) {
        c = eye;
        c.fov = g.cam[6] || 50;
        c.aspect = innerWidth / innerHeight;
        c.updateProjectionMatrix();
        c.position.set(...g.cam.slice(0, 3));
        c.lookAt(...g.cam.slice(3, 6));
        c.updateMatrixWorld();
      }
      if (!c) return;
      this.place(this.spots(c, player.pos.x > 900 ? 2 : 5), this.names());
      this.P = player.pos.clone();
      if (this.L.length) {
        this.all('wave', 1.6);
        this.tell('start', 1);
      }
      return;
    }
    this.L = this.L.filter(o => o.n.ctrl === o.f); // ゲームの 役に なった 人は ぬける
    if (g.st !== 'run') return;
    if (g.def.sec && g.left < 6 && !this.hur) {
      this.hur = 1;
      this.all('ok', 1.2);
      this.tell('hurry', 1);
    }
    // とおくへ 行く ゲームは、先まわり して まつ
    const p = player.pos;
    if (player.pos.x < 900 && Math.hypot(p.x - this.P.x, p.z - this.P.z) > 24 && (player.speed > 2 || player.car)) {
      const ids = this.L.map(o => o.id);
      this.P = p.clone();
      if (ids.length) {
        const S = this.ahead(ids.length);
        if (S.length) {
          this.place(S, ids);
          this.all('ok', 6);
          this.tell('start');
        }
      }
    }
    void now;
  }
  react(c) {
    if (c === 'ok') {
      this.n++;
      if (!this.L.length) return;
      this.all('ok', 0.9);
      if (this.n % 3 === 0) sfx('cheer', 0.9, 0.3);
      this.tell('ok');
    } else if (c === 'ng') {
      this.n = 0;
      if (!this.L.length) return;
      this.all('ng', 1);
      this.tell('ng');
    }
  }
  end(m) {
    if (!this.L.length) return;
    this.all(m > 1 ? 'ok' : m ? 'clap' : 'ng', m ? 3 : 1.2);
    if (m) sfx('cheer', 1.6 + m * 0.4, 0.3 + m * 0.2);
    this.tell('m' + m, 1);
  }
  // 胴上げ：わっしょい！ ×3。おわったら true
  canToss() {
    const p = player.pos;
    return (
      this.L.length >= 3 &&
      player.pos.x < 900 &&
      !player.car &&
      ![...Array(6).keys()].some(i => stand(p.x + Math.sin(i) * 0.8, p.z + Math.cos(i) * 0.8, p.y) === null)
    );
  }
  toss(u, dt) {
    // ねた からだの まん中（足もとから 0.75m よこ）を かこむ
    const p = player.pos,
      cx = p.x + Math.cos(player.face) * 0.75,
      cz = p.z - Math.sin(player.face) * 0.75,
      g = this.g,
      n = this.L.length;
    if (!this.up) {
      this.up = 1;
      this.h = 0;
      this.y = p.y;
      const a = player.face + 1.1,
        q = [cx + Math.sin(a) * 5.6, cz + Math.cos(a) * 5.6];
      g.look(q[0], p.y + 1.5, q[1], cx, p.y + 2.35, cz, 50);
      this.L.forEach((o, i) => {
        o.run = 1;
        o.to = [Math.sin((i / n) * 6.283) * 0.72, Math.cos((i / n) * 6.283) * 0.72];
      });
    }
    for (const o of this.L) {
      const q = o.n.pos,
        dx = cx + o.to[0] - q.x,
        dz = cz + o.to[1] - q.z,
        d = Math.hypot(dx, dz);
      if (d > 0.08) {
        const s = Math.min(d, 7.5 * dt);
        q.x += (dx / d) * s;
        q.z += (dz / d) * s;
        o.n.v = 5;
        o.n.act = null;
        o.n.face = Math.atan2(dx, dz);
      } else {
        o.n.v = 0;
        o.n.act = POSE.cheer;
        o.n.face = Math.atan2(-o.to[0], -o.to[1]);
      }
    }
    const t = (u - 1.15) / 0.82;
    if (t < 0) return false;
    if (t >= 3) {
      player.pose = null;
      player.lift = 0;
      return true;
    }
    player.pose = 'lie';
    const k = t % 1,
      i = t | 0;
    player.lift = 1.35 + Math.sin(k * Math.PI) * (0.75 + i * 0.3);
    if (i >= this.h) {
      this.h = i + 1;
      g.pop('わっしょい！', 'big');
      sfx('cheer', 0.8, 0.6);
      sfx('taiko', 0.8);
      for (let j = 0; j < 14; j++)
        spark(
          p.x,
          p.y + 2,
          p.z,
          rr(-3, 3),
          rr(2, 5),
          rr(-3, 3),
          pick([0xffd24a, 0xff6a5a, 0x6ac8ff, 0x8ae06a]),
          1.1,
          0.13,
          6
        );
    }
    return false;
  }
}
// できた ところに ぱっと 色とりどりの つぶ。つづくほど 多く
export function pachi(n) {
  const p = player.pos;
  for (let i = 0; i < Math.min(26, 8 + n * 3); i++)
    spark(
      p.x + rr(-0.5, 0.5),
      p.y + rr(1, 1.9),
      p.z + rr(-0.5, 0.5),
      rr(-2.2, 2.2),
      rr(1, 3.6),
      rr(-2.2, 2.2),
      pick([0xffe26a, 0xffffff, 0xffa84a, 0x9ae6ff]),
      0.7,
      0.09,
      5
    );
}
// 結果の カードに ふる 紙ふぶき
export function kami(el, n) {
  const b = document.createElement('div');
  b.className = 'kami';
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.style.cssText = `left:${rr(0, 100).toFixed(1)}%;background:${pick(['#f2b632', '#e4573d', '#4a9bd8', '#63b24a', '#ef8fb0'])};animation-delay:${rr(0, 1.1).toFixed(2)}s;animation-duration:${rr(1.6, 2.9).toFixed(2)}s;--r:${rr(200, 900) | 0}deg;--x:${rr(-40, 40) | 0}px`;
    b.append(e);
  }
  el.append(b);
  setTimeout(() => b.remove(), 4600);
}
