// ミニゲームの土台：ルールのカード → 3・2・1 → 本番 → 結果（金・銀・銅と、おこづかい）
import * as THREE from './three.js';
import { model } from './assets.js';
import { player, cam, warpTo } from './player.js';
import { surfaceAt } from './physics.js';
import { sfx } from './audio.js';
import { earn, pace, again } from './store.js';
import { who } from './villagers.js';
import { ICON } from './ui.js';
import { ges } from './gesture.js';
import { padOn, padOff, padTick, pull } from './touch.js';
import { Gallery, pachi, kami } from './kenbutsu.js';

const $ = id => document.getElementById(id),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  V3 = THREE.Vector3;
export const MED = ['', '銅', '銀', '金'],
  PAY = [60, 300, 600, 1000];
const show = (id, v) => {
    $(id).hidden = !v;
  },
  geo = {},
  mats = {};
const G = (k, f) => (geo[k] ||= f()),
  lam = c => (mats[c] ||= new THREE.MeshLambertMaterial({ color: c })),
  glow = c =>
    (mats['g' + c] ||= new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide
    }));
export const medalOf = (d, v) =>
  v === null
    ? 0
    : d.medal.findIndex(m => (d.low ? v <= m + 1e-6 : v >= m - 1e-6)) < 0
      ? 0
      : 3 - d.medal.findIndex(m => (d.low ? v <= m + 1e-6 : v >= m - 1e-6));
export const fmt = (d, v) => (d.dig ? v.toFixed(d.dig) : Math.round(v)) + (d.unit || '点');

export class Game {
  constructor(def, env) {
    this.def = def;
    this.env = env;
    this.scene = env.scene;
    this.st = 'card';
    this.objs = [];
    this.actors = [];
    this.late = [];
    this.hint = '';
    this.home = [player.pos.x, player.pos.z, player.face, player.pos.y];
    this.cp = new V3();
    this.cl = new V3();
    this.sm = true;
  }
  get free() {
    return this.st === 'run' && !!this.def.free;
  }
  get on() {
    return this.st === 'run';
  }
  label() {
    const d = this.def;
    return this.st === 'run'
      ? typeof d.btn === 'function'
        ? d.btn(this)
        : d.btn || ''
      : this.st === 'card'
        ? 'はじめる'
        : this.st === 'result'
          ? d.sold?.()
            ? 'おわる'
            : 'もういちど'
          : '';
  }

  /* カード */
  enter() {
    player.lock = true;
    player.hold = '';
    this.stage(true);
    this.rules();
    sfx('page');
  }
  card(html, a, b, fa, fb) {
    const c = $('cardIn');
    c.innerHTML = html;
    const row = document.createElement('div');
    row.className = 'cbtn';
    for (const [t, f, k] of [
      [b, fb, ''],
      [a, fa, 'go']
    ]) {
      if (!t) continue;
      const q = document.createElement('button');
      q.textContent = t;
      q.className = k;
      q.addEventListener('click', f);
      row.append(q);
    }
    c.append(row);
    show('card', true);
  }
  rules() {
    const d = this.def,
      r = this.env.rec(d.id);
    this.st = 'card';
    show('gm', false);
    this.card(
      `<div class="gc">${ges(d.g || d.pad?.g || 'tap')}<div><h3></h3><p></p></div></div><ul>${[3, 2, 1].map(m => `<li class="m${m}${r.m >= m ? ' has' : ''}"><i>${MED[m]}</i>${fmt(d, d.medal[3 - m])}</li>`).join('')}</ul>`,
      'はじめる',
      'やめる',
      () => this.begin(),
      () => this.env.quit()
    );
    $('cardIn').querySelector('h3').textContent = d.name;
    $('cardIn').querySelector('p').textContent = (r.n || 0) < 3 ? d.rule : 'ベスト ' + fmt(d, r.b); // なれたら 説明は 出さない
  }
  begin() {
    if (this.st === 'count' || this.st === 'run') return;
    show('card', false);
    this.clean();
    this.st = 'count';
    this.ct = 2.7;
    this.cn = 4;
    this.t = 0;
    this.score = 0;
    this.left = this.def.sec || 0;
    this.over = false;
    this.cam = null;
    this.fov = 0;
    this.sm = true;
    player.lock = true;
    player.pose = null;
    player.auto = 0;
    show('gm', true);
    show('gmAsk', false);
    show('gmLane', false);
    this.pop('');
    $('gmName').textContent = this.def.name;
    $('gmScore').textContent = '';
    $('gmTime').textContent = '';
    this.def.setup?.(this);
    player.lock = true;
    if (this.def.pad) padOn(this, this.def.pad);
    this.gal = new Gallery(this);
    this.ren = 0; // つづけて できた 数
  }
  finish(v) {
    if (this.over) return;
    this.over = true;
    this.def.done?.(this);
    if (v !== null && v !== undefined) this.score = v;
    else if (v === null) this.score = null;
    this.st = 'end';
    this.ct = this.def.wait ?? 1.3;
    player.auto = 0;
    player.lock = true;
    show('gmAsk', false);
    show('gmLane', false);
    padOff();
    this.env.gauge(null);
    this.env.mark(null);
    this.env.hint('');
    this.pop(v === null ? 'ざんねん！' : 'おわり！');
    sfx('whistle2');
    const m = medalOf(this.def, this.score);
    this.gal?.end(m);
    if (m > 1) pace.slow(0.4, 0.5);
    // はじめての 金メダルは、みんなで 胴上げ
    this.dou = m === 3 && this.env.rec(this.def.id).m < 3 && this.gal?.canToss() ? 1 : 0;
    this.du = 0;
  }
  result() {
    const d = this.def,
      v = this.score,
      m = medalOf(d, v),
      old = this.env.rec(d.id),
      best = v !== null && (!old.n || (d.low ? v < old.b : v > old.b)),
      yen = Math.round((PAY[m] * again(d.id) + (best && old.n ? 200 : 0)) * (this.env.boost?.() || 1) * 0.1) * 10;
    this.st = 'result';
    show('gm', false);
    const got = this.env.save(d.id, v, m) || [];
    earn(yen);
    sfx(m ? 'medal' : 'lose');
    this.card(
      `<div class="res"><div class="medal m${m}"><b>${m ? MED[m] : '−'}</b></div><div><h3></h3><strong>${v === null ? 'きろく なし' : fmt(d, v)}</strong><p>${best ? '<u>ベスト！</u>　' : ''}＋${yen}円</p></div></div>${got.length ? `<div class="got">ごほうび：${got.join('、')}</div>` : ''}`,
      d.sold?.() ? '' : 'もういちど',
      'おわる',
      () => this.begin(),
      () => this.env.quit()
    );
    $('cardIn').querySelector('h3').textContent = d.name;
    if (m) kami($('cardIn'), [0, 16, 28, 54][m]);
    if (d.after) d.after(this, m);
  }

  /* 本番で使う道具 */
  pop(t, c = '') {
    const p = $('gmPop');
    p.textContent = t;
    p.className = c;
    if (t) {
      p.classList.remove('in');
      void p.offsetWidth;
      p.classList.add('in');
    }
    this.pt = t && !/yo|keep/.test(c) ? 1.4 : 0; // しばらくしたら 消す
    if (c !== 'ok') delete p.dataset.ren;
    if (!t || this.st !== 'run') return;
    this.gal?.react(c);
    if (c === 'ng') this.ren = 0;
    if (c === 'ok') {
      this.ren++;
      pachi(this.ren);
      if (this.ren > 2) p.dataset.ren = `${this.ren}れんぞく`;
      else delete p.dataset.ren;
    }
  }
  add(n, t, c) {
    this.score += n;
    if (t) this.pop(t, c || (n > 0 ? 'ok' : 'ng'));
  }
  after(s, f) {
    this.late.push([this.t + s, f]);
  }
  ask(q, opts, f) {
    $('gmQ').textContent = q;
    $('gmPick').replaceChildren(
      ...opts.map((o, i) => {
        const b = document.createElement('button');
        b.textContent = o;
        if (o.length > 8) b.className = 'long';
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          if (this.st === 'run') f(i, b);
        });
        return b;
      })
    );
    show('gmAsk', true);
    this.opts = opts;
    this.pick = f;
  }
  noAsk() {
    show('gmAsk', false);
  }
  obj(o, x, y, z) {
    if (x !== undefined) o.position.set(x, y, z);
    this.scene.add(o);
    this.objs.push(o);
    return o;
  }
  model(n, x, y, z, ry = 0, s = 1) {
    const o = this.obj(model(n), x, y, z);
    o.rotation.order = 'YXZ';
    o.rotation.y = ry;
    o.scale.setScalar(s);
    return o;
  }
  box(w, h, d, c, x, y, z) {
    const m = new THREE.Mesh(
      G('box', () => new THREE.BoxGeometry(1, 1, 1)),
      lam(c)
    );
    m.scale.set(w, h, d);
    m.castShadow = true;
    m.receiveShadow = true;
    return this.obj(m, x, y, z);
  }
  ball(r, c, x, y, z) {
    const m = new THREE.Mesh(
      G('ball', () => new THREE.SphereGeometry(1, 14, 10)),
      lam(c)
    );
    m.scale.setScalar(r);
    m.castShadow = true;
    return this.obj(m, x, y, z);
  }
  ring(r, c, x, y, z, flat = true) {
    const m = new THREE.Mesh(
      G('ring', () => new THREE.RingGeometry(0.86, 1, 36)),
      glow(c)
    );
    m.scale.setScalar(r);
    if (flat) m.rotation.x = -Math.PI / 2;
    m.renderOrder = 2;
    return this.obj(m, x, y, z);
  }
  disc(r, c, x, y, z) {
    const m = new THREE.Mesh(
      G('disc', () => new THREE.CircleGeometry(1, 30)),
      glow(c)
    );
    m.scale.setScalar(r);
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 2;
    return this.obj(m, x, y, z);
  }
  pin(x, z, c = 0xffc83a, y) {
    // ここだよ、のしるし
    const g = new THREE.Group(),
      a = new THREE.Mesh(
        G('cone', () => new THREE.ConeGeometry(0.34, 0.7, 4).rotateX(Math.PI)),
        glow(c)
      ),
      r = new THREE.Mesh(
        G('ring', () => new THREE.RingGeometry(0.86, 1, 36)),
        glow(c)
      ),
      b = new THREE.Mesh(
        G('beam', () => new THREE.CylinderGeometry(0.5, 0.5, 14, 10, 1, true).translate(0, 7, 0)),
        (mats['b' + c] ||= new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending
        }))
      );
    a.position.y = 2.6;
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.06;
    g.add(a, r, b);
    g.userData.pin = a;
    return this.obj(g, x, y ?? surfaceAt(x, z, 90).y, z);
  }
  point(x, z) {
    if (!this.arrow) {
      const s = new THREE.Shape();
      s.moveTo(0, 0.55);
      s.lineTo(0.3, 0);
      s.lineTo(0.1, 0.06);
      s.lineTo(0.1, -0.4);
      s.lineTo(-0.1, -0.4);
      s.lineTo(-0.1, 0.06);
      s.lineTo(-0.3, 0);
      this.arrow = this.obj(
        new THREE.Mesh(
          G('arrow', () => new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI)),
          glow(0xffd24a)
        )
      );
      this.arrow.material.depthTest = false;
      this.arrow.renderOrder = 9;
    }
    const p = player.pos;
    this.arrow.visible = true;
    this.arrow.position.set(p.x, p.y + (player.car ? 3 : 2.25), p.z);
    this.arrow.rotation.y = Math.atan2(x - p.x, z - p.z);
  }
  actor(id, x, z, f = 0, pose = 'idle', y) {
    const n = who[id];
    if (!this.actors.some(a => a[0] === n))
      this.actors.push([n, n.pos.clone(), n.face, n.pose, n.item, n.seat, n.fly, n.held]);
    n.ctrl = a => {
      a.root.visible = true;
    };
    n.gone = false;
    n.seat = null;
    n.hold(null);
    n.v = 0;
    n.roll = n.spin = n.lift = 0;
    n.pos.set(x, y ?? surfaceAt(x, z, 90).y, z);
    n.face = f;
    n.pose = pose;
    return n;
  }
  // 3Dの 場所 → 画面の 場所（touch.js と おなじ はかり方）。def.see が いる
  seen(v) {
    const q = new V3().copy(v).applyMatrix4(this.vp);
    return [((q.x + 1) / 2) * this.asp, (1 - q.y) / 2];
  }
  drop(o) {
    this.scene.remove(o);
    const i = this.objs.indexOf(o);
    if (i >= 0) this.objs.splice(i, 1);
  }
  put(x, z, f = 0, y) {
    const p = player.pos;
    p.set(x, y ?? surfaceAt(x, z, 90).y, z);
    player.face = f;
    player.air = false;
    player.vy = 0;
    player.tilt = 0;
    player.lift = 0;
  }
  look(px, py, pz, lx, ly, lz, fov) {
    this.cam = [px, py, pz, lx, ly, lz, fov];
  }
  cut() {
    this.sm = true;
  }
  gauge(v, mark) {
    this.env.gauge(v);
    this.env.mark(mark ?? null);
  }
  clean() {
    for (const o of this.objs) this.scene.remove(o);
    this.objs = [];
    this.arrow = null;
    for (const [n, p, f, pose, item, seat, fly, held] of this.actors) {
      n.ctrl = null;
      n.pos.copy(p);
      n.face = f;
      n.pose = pose;
      n.hold(item);
      n.seat = seat;
      n.fly = fly;
      n.held = held;
      n.roll = n.spin = n.lift = 0;
      n.act = null;
      n.v = 0;
      n.root.scale.setScalar(n.sc || 1);
    }
    this.actors = [];
    this.late = [];
    this.def.clean?.(this);
    this.env.gauge(null);
    this.env.mark(null);
    this.env.hint('');
    player.auto = 0;
    player.tilt = 0;
    player.lift = 0;
    player.atk = null;
    player.camDist = 4.6;
  }
  exit() {
    const ran = this.st !== 'card';
    this.stage(false);
    this.clean();
    show('card', false);
    show('gm', false);
    show('gmAsk', false);
    show('gmLane', false);
    padOff();
    this.st = 'off';
    if (ran && !this.def.stay) {
      const [x, z, f, y] = this.home;
      warpTo(x, z, f, y);
    }
  }

  // 遊んでいる あいだは、体力や ボタンを かくす
  stage(v) {
    $('app').classList.toggle('play', v);
    $('app').classList.toggle('roam', v && !!this.def.free);
  }
  act() {
    if (this.st === 'card') {
      if ($('card').hidden) return;
      this.begin();
    } else if (this.st === 'result') this.begin();
    else if (this.st === 'run') this.def.pad ? this.def.pad.key?.(this) : this.def.act?.(this);
  }
  up() {
    if (this.st === 'run') this.def.pad ? this.def.pad.keyUp?.(this) : this.def.up?.(this);
  }
  update(dt, now) {
    const d = this.def;
    if (d.pad) padTick(dt);
    if (this.st === 'count') {
      this.ct -= dt;
      const n = Math.ceil(this.ct / 0.8 - 0.35);
      if (n !== this.cn && n >= 0 && n <= 3) {
        this.cn = n;
        if (n > 0) {
          this.pop(String(n), 'big');
          sfx('count');
        }
      }
      d.idle?.(this, dt, now);
      if (this.ct <= 0) {
        this.st = 'run';
        this.pop('スタート！', 'big');
        sfx('start');
        if (d.free) player.lock = false;
        if (d.tip) this.env.hint(d.tip);
        d.start?.(this);
      }
    } else if (this.st === 'run') {
      this.t += dt;
      if (d.sec) {
        this.left = Math.max(0, this.left - dt);
      }
      for (let i = this.late.length - 1; i >= 0; i--)
        if (this.t >= this.late[i][0]) {
          const f = this.late.splice(i, 1)[0][1];
          f();
          if (this.st !== 'run') return;
        }
      if (this.pt > 0 && (this.pt -= dt) <= 0) this.pop('');
      d.update?.(this, dt, now);
      if (this.st !== 'run') return;
      const tt = d.sec ? this.left.toFixed(1) : d.low && !d.hideTime ? this.t.toFixed(1) : '';
      if (tt !== this.ot) $('gmTime').textContent = this.ot = tt;
      $('gmTime').classList.toggle('hurry', !!d.sec && this.left < 6);
      const sc = d.hud ? d.hud(this) : d.low ? '' : fmt(d, this.score || 0);
      if (sc !== this.os) $('gmScore').textContent = this.os = sc;
      if (d.sec && this.left <= 0) d.low ? this.finish(null) : this.finish(this.score);
    } else if (this.st === 'end') {
      this.ct -= dt;
      d.idle?.(this, dt, now);
      if (this.ct <= 0 && (!this.dou || this.gal.toss((this.du += dt), dt))) this.result();
    }
    if (['count', 'run', 'end'].includes(this.st)) this.gal?.update(dt, now);
    for (const o of this.objs)
      if (o.userData.pin) {
        o.userData.pin.position.y = 2.6 + Math.sin(now * 4) * 0.2;
        o.userData.pin.rotation.y = now * 2;
      }
  }
  view(camera, dt) {
    this.eye = camera;
    this.facing = camera.quaternion;
    // 固定カメラ
    if (!this.cam || this.st === 'card' || this.st === 'off') {
      this.sm = true;
      return this.fov && this.st !== 'card' ? this.fov : undefined;
    }
    const [a, b, c, d, e, f, fov] = this.cam,
      k = this.sm ? 1 : 1 - Math.exp(-dt * 6);
    this.cp.x += (a - this.cp.x) * k;
    this.cp.y += (b - this.cp.y) * k;
    this.cp.z += (c - this.cp.z) * k;
    this.cl.x += (d - this.cl.x) * k;
    this.cl.y += (e - this.cl.y) * k;
    this.cl.z += (f - this.cl.z) * k;
    this.sm = false;
    camera.position.copy(this.cp);
    camera.lookAt(this.cl);
    if (this.def.see) {
      camera.updateMatrixWorld();
      (this.vp ||= new THREE.Matrix4()).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.asp = camera.aspect;
    }
    // カメラの すぐ まえに 立った 村人は かくす
    for (const n of Object.values(who))
      if (!n.ctrl && Math.hypot(n.pos.x - camera.position.x, n.pos.z - camera.position.z) < 2.6) n.root.visible = false;
    return fov;
  }
}

/* ---------- 型 ---------- */
const rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0];
export { rr, pick, clamp, sfx, cam, V3 };
export const shuffle = a => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
// 下へ ひっぱって、はなす。ためた ぶんだけ とぶ。shots 回
// o.on(g, 力 0〜1.2, 向き)  o.shot(g, 力, i, next, 向き)
export const sling = o => ({
  ...o,
  btn: '',
  hud: g => `${Math.min(o.shots, g.i + 1)}/${o.shots}　${o.total ? o.total(g) : fmt(o, g.score)}`,
  setup(g) {
    g.i = 0;
    g.gs = 'aim';
    o.setup?.(g);
  },
  pad: pull(
    (g, dx, dy, l) => {
      if (g.gs === 'aim') o.on(g, Math.min(1.2, l / (o.len || 0.42)), Math.atan2(-dx, dy));
    },
    (g, dx, dy, l) => {
      if (g.gs !== 'aim') return;
      const w = Math.min(1.2, l / (o.len || 0.42));
      o.on(g, 0, 0);
      if (w < 0.12) return;
      g.gs = 'fly';
      o.shot(
        g,
        w,
        g.i,
        () => {
          g.i++;
          if (g.i >= o.shots) g.finish(g.score);
          else {
            g.gs = 'aim';
            o.again?.(g);
          }
        },
        Math.atan2(-dx, dy)
      );
    }
  )
});
// 3つから選ぶ。gen(i) → {q, a, x:[はずれ,はずれ]}
export const quiz = o => ({
  sec: 30,
  ...o,
  btn: '',
  setup(g) {
    g.i = 0;
    g.cool = 0;
    o.setup?.(g);
  },
  start(g) {
    o.start?.(g);
    this.next(g);
  },
  next(g) {
    const { q, a, x } = o.gen(g.i++, g),
      L = o.keep ? [a, ...x].sort() : shuffle([a, ...x]);
    g.ans = L.indexOf(a);
    g.ask(q, L, (i, b) => {
      if (g.cool > 0) return;
      if (i === g.ans) {
        b.classList.add('ok');
        g.add(1, '○', 'ok');
        sfx('ok');
        g.cool = 0.22;
        o.good?.(g);
      } else {
        b.classList.add('ng');
        g.add(o.minus || 0, '×', 'ng');
        sfx('ng');
        g.cool = 0.9;
        o.bad?.(g, L[i]);
      }
    });
    g.qT = g.qt = Math.max(o.tmin || 2.2, (o.tq || 5) - g.i * 0.12);
  },
  update(g, dt, now) {
    if (g.cool > 0) {
      if ((g.cool -= dt) <= 0) this.next(g);
    } else if (g.qt > 0) {
      g.qt -= dt;
      $('gmQ').style.setProperty('--q', Math.max(0, g.qt / g.qT).toFixed(3));
      if (g.qt <= 0) {
        g.pop('時間ぎれ！', 'ng');
        sfx('ng');
        g.cool = 0.5;
      }
    }
    o.update?.(g, dt, now);
  }
});
// 連打。とばしすぎると 息が 切れて、しばらく 動けない
export const mash = o => ({
  sec: 10,
  ...o,
  setup(g) {
    g.n = 0;
    g.pow = 0;
    g.heat = 0;
    g.rest = 0;
    o.setup?.(g);
  },
  act(g) {
    if (g.rest > 0) return;
    g.n++;
    g.pow = Math.min(1, g.pow + 0.16);
    g.heat += o.hot || 0.068;
    if (g.heat >= 1) {
      g.rest = 1.5;
      g.pop(o.tired || '息ぎれ！', 'ng');
      sfx('ng');
      return;
    }
    o.tap ? o.tap(g) : g.score++;
  },
  update(g, dt, now) {
    g.pow = Math.max(0, g.pow - dt * 0.9);
    g.heat = Math.max(0, g.heat - dt * (g.rest > 0 ? 0.62 : 0.55));
    if (g.rest > 0) g.rest -= dt;
    g.gauge(Math.min(1, g.heat), 0.9);
    o.update?.(g, dt, now);
  }
});
// 流れてくる しるしに あわせて押す。notes: [秒, 種類]（種類 1=押す 0=押さない）
export const beat = o => ({
  ...o,
  btn: o.pad ? '' : o.go || 'トン！',
  hud: g => `${Math.round(g.score)}点`,
  setup(g) {
    g.notes = (typeof o.notes === 'function' ? o.notes(g) : o.notes).map(([t, k = 1, x, r]) => ({
      t: t + 1.6,
      k,
      x,
      r,
      el: null
    }));
    g.combo = 0;
    g.full = g.notes.filter(n => n.k).length;
    o.setup?.(g);
  },
  start(g) {
    const L = $('gmLane');
    L.querySelectorAll('b').forEach(e => e.remove());
    show('gmLane', true);
    for (const n of g.notes) {
      const b = (n.el = document.createElement('b'));
      b.className = n.k === 2 ? 'sl' : n.r === undefined ? '' : 'r' + n.r;
      b.textContent = n.k === 2 ? '➔' : o.mark || '●';
      L.append(b);
    }
  },
  // kind: 2=横に はらう　r: どの ボタン　t: さわった 時間
  act(g, kind = 1, r, t = g.t) {
    let b = null,
      e = 0.17;
    for (const n of g.notes)
      if (!n.done && Math.abs(n.t - t) < e) {
        e = Math.abs(n.t - t);
        b = n;
      }
    if (!b) {
      g.combo = 0;
      g.score = Math.max(0, g.score - 40 / g.full);
      g.pop('からぶり', 'ng');
      o.hit(g, 0, null);
      return;
    }
    b.done = true;
    b.el.remove();
    if (b.k !== kind || (r !== undefined && r !== b.r)) {
      g.combo = 0;
      g.add(-100 / g.full, 'それは ちがう！', 'ng');
      sfx('ng');
      o.hit(g, -1, b);
      return;
    }
    const q = e < 0.06 ? 1 : 0.55;
    g.combo++;
    g.add((q * 100) / g.full, q === 1 ? 'ぴったり！' : 'いいね', q === 1 ? 'ok' : '');
    o.hit(g, q, b);
  },
  update(g, dt, now) {
    const W = $('gmLane').clientWidth || 300;
    let live = 0;
    for (const n of g.notes) {
      if (n.done) continue;
      const d = n.t - g.t;
      if (d < -0.18) {
        n.done = true;
        n.el.remove();
        if (n.k) {
          g.combo = 0;
          o.hit(g, 0, n);
        }
        continue;
      }
      live++;
      n.el.style.transform = `translateX(${46 + d * 185}px)`;
      n.el.style.opacity = d * 185 > W - 60 ? 0 : 1;
    }
    o.update?.(g, dt, now);
    if (!live && !g.over) {
      g.over2 = (g.over2 || 0) + dt;
      if (g.over2 > 0.5) {
        g.over2 = 0;
        g.finish(Math.max(0, Math.round(g.score)));
      }
    }
  }
});
// ゆれる箱を つみあげる。drag なら、箱を つかんで 上へ はこぶ
export const stack = o => ({
  unit: 'こ',
  ...o,
  btn: o.drag ? '' : 'おとす',
  setup(g) {
    const [x, z, a] = o.at();
    g.ax = Math.cos(a);
    g.az = -Math.sin(a);
    g.o = [x, z, a];
    g.gy = surfaceAt(x, z, 90).y;
    g.top = 0;
    g.w = o.w;
    g.cx = 0;
    g.fall = null;
    g.hw = o.w / 2;
    g.list = [];
    o.scene?.(g);
    g.base = this.make(g, 0, 0);
    g.top = o.h;
    this.next(g);
    g.ud = 1; // 画面の 右が、つむ 向きの プラス
    g.eyeD = 7;
    g.look(x + Math.sin(a) * 7, g.gy + 2.2, z + Math.cos(a) * 7, x, g.gy + 1.4, z);
  },
  make(g, u, y) {
    const m = o.make(g);
    m.position.set(g.o[0] + g.ax * u, g.gy + y + o.h / 2, g.o[1] + g.az * u);
    m.rotation.y = g.o[2];
    return m;
  },
  next(g) {
    g.m = this.make(g, o.drag ? -2.3 : 0, o.drag ? 0 : g.top + 2.2);
    g.ph = rr(0, 6);
    g.u = o.drag ? -2.3 : 0;
    g.hy = 0;
    g.uv = g.hv = 0;
    g.grab = null;
  },
  // 指に ついてくる。重いので、おくれて ゆれる
  lug(g, dt) {
    const q = g.grab,
      tu = q ? clamp(q.u, -2.8, 2.4) : -2.3,
      ty = q ? Math.max(0, q.y) : 0;
    g.uv += ((tu - g.u) * 46 - g.uv * 5.2) * dt;
    g.hv += ((ty - g.hy) * 50 - g.hv * 9) * dt;
    g.u += g.uv * dt;
    g.hy = Math.max(0, g.hy + g.hv * dt);
    // つんである 山に あたったら 止まる
    if (g.hy < g.top && Math.abs(g.u - g.cx) < o.w * 0.98) {
      g.u = g.cx + Math.sign(g.u - g.cx || -1) * o.w * 0.98;
      g.uv = 0;
    }
  },
  let_(g) {
    if (!g.m || g.fall || !g.grab) return;
    g.grab = null;
    if (g.hy < g.top || Math.abs(g.u - g.cx) > o.w * 0.75) return; // まだ 山の 上に いない：下に もどる
    g.fall = { u: g.u, v: 0, y: g.hy };
    sfx('swish');
  },
  act(g) {
    if (!g.m || g.fall) return;
    g.fall = { u: g.u, v: 0, y: g.top + 2.2 };
    sfx('swish');
  },
  update(g, dt) {
    const [x, z, a] = g.o,
      n = g.score;
    g.ph += dt * (1.8 + n * 0.16);
    if (!g.fall) {
      if (o.drag) {
        for (let i = 0; i < 3; i++) this.lug(g, Math.min(dt, 0.1) / 3);
        g.m.rotation.z = clamp(g.uv * 0.06, -0.3, 0.3);
      } else {
        g.u = Math.sin(g.ph) * (1.5 + Math.min(1, n * 0.06));
        g.hy = g.top + 2.2;
      }
      g.m.position.set(x + g.ax * g.u, g.gy + g.hy + o.h / 2, z + g.az * g.u);
    } else {
      const f = g.fall;
      f.v += 16 * dt;
      f.y -= f.v * dt;
      if (!f.out && f.y <= g.top) {
        const e = f.u - g.cx,
          lim = o.w * 0.42;
        if (Math.abs(e) > lim) {
          f.out = Math.sign(e);
          f.v = 1;
          sfx('ng');
          g.pop('あっ！', 'ng');
        } else {
          f.y = g.top;
          const fine = Math.abs(e) < o.w * 0.07;
          g.cx = fine ? g.cx : f.u;
          g.top += o.h;
          g.add(1, fine ? 'ぴったり！' : 'のった！', fine ? 'ok' : '');
          sfx(fine ? 'ok' : 'land');
          g.m.rotation.z = 0;
          g.m.position.set(x + g.ax * (fine ? g.cx : f.u), g.gy + f.y + o.h / 2, z + g.az * (fine ? g.cx : f.u));
          g.fall = null;
          if (g.score >= 20) {
            g.drop(g.m);
            g.finish(20);
            return;
          }
          this.next(g);
          g.eyeD = 7 + g.top * 0.25;
          g.look(
            x + Math.sin(a) * (7 + g.top * 0.25),
            g.gy + 2 + g.top * 0.8,
            z + Math.cos(a) * (7 + g.top * 0.25),
            x,
            g.gy + 0.8 + g.top * 0.72,
            z
          );
          return;
        }
      }
      g.m.position.set(x + g.ax * f.u, g.gy + f.y + o.h / 2, z + g.az * f.u);
      if (f.out) {
        f.u += f.out * dt * 1.4;
        g.m.rotation.z -= f.out * dt * 3;
        if (f.y < -0.2) {
          sfx('crash', 0.5);
          g.finish(g.score);
        }
      }
    }
  }
});
// だるまさんがころんだ。押しているあいだ進み、見られているときに動いたら もどされる
export const freeze = o => ({
  low: true,
  unit: '秒',
  dig: 1,
  limit: 95,
  ...o,
  btn: 'すすむ',
  hud: g => `あと ${Math.max(0, o.dist - g.d).toFixed(0)}m`,
  setup(g) {
    g.d = 0;
    g.v = 0;
    g.hold = false;
    g.ps = 'say';
    g.pt2 = 0;
    g.T = 2.4;
    o.setup(g);
    this.place(g);
  },
  act(g) {
    g.hold = true;
  },
  up(g) {
    g.hold = false;
  },
  place(g) {
    const [x0, z0, x1, z1] = o.path,
      k = g.d / o.dist,
      x = x0 + (x1 - x0) * k,
      z = z0 + (z1 - z0) * k;
    player.pos.set(x, surfaceAt(x, z, 90).y, z);
    player.face = Math.atan2(x1 - x0, z1 - z0);
  },
  update(g, dt, now) {
    g.v += ((g.hold ? 3.1 : 0) - g.v) * (1 - Math.exp(-dt * (g.hold ? 5 : 7)));
    g.d += g.v * dt;
    player.auto = g.v;
    this.place(g);
    g.pt2 += dt;
    const k = g.pt2 / g.T;
    if (g.ps === 'say') {
      const n = Math.min(o.words.length, Math.ceil(k * o.words.length));
      if (n !== g.wn) {
        g.wn = n;
        g.pop(o.words.slice(0, n), 'yo');
        sfx('blip', o.pitch || 1.4, 3);
      }
      o.turn(g, 0, dt);
      if (k >= 1) {
        g.ps = 'look';
        g.pt2 = 0;
        g.T = rr(0.9, 1.9);
        g.pop(o.caught, 'ng keep');
        sfx('bite');
      }
    } else {
      o.turn(g, 1, dt);
      if (g.pt2 > 0.27 && g.v > 0.5) {
        g.d = Math.max(0, g.d - 7);
        g.v = 0;
        g.hold = false;
        g.pop('みつかった！　もどって', 'ng');
        sfx('ng');
        g.ps = 'say';
        g.pt2 = -0.6;
        g.T = rr(1.7, 3.2);
        g.wn = 0;
      } else if (k >= 1) {
        g.ps = 'say';
        g.pt2 = 0;
        g.T = pick([0.75, 0.95, 1.3, 1.9, 2.8]);
        g.wn = 0;
      }
    }
    o.update?.(g, dt, now);
    if (g.d >= o.dist) g.finish(g.t);
    else if (g.t > o.limit) g.finish(null);
  }
});
// 場所を じゅんに まわる。pts: [[x,z],…]
export const route = o => ({
  low: true,
  unit: '秒',
  dig: 1,
  free: true,
  limit: 150,
  ...o,
  hud: g => `${g.k}/${g.pts.length}`,
  setup(g) {
    g.pts = o.pts(g);
    g.k = 0;
    o.setup?.(g);
    g.p = g.pin(...g.pts[0], o.color);
  },
  update(g, dt, now) {
    const [x, z] = g.pts[g.k],
      p = player.pos;
    g.point(x, z);
    o.update?.(g, dt, now);
    if (Math.hypot(p.x - x, p.z - z) < (o.r || 3)) {
      g.k++;
      sfx('ok');
      o.got?.(g, x, z);
      g.pop(g.k >= g.pts.length ? 'ゴール！' : `${g.k}/${g.pts.length}`, 'ok');
      g.drop(g.p);
      if (g.k >= g.pts.length) {
        g.finish(g.t);
        return;
      }
      g.p = g.pin(...g.pts[g.k], o.color);
    }
    if (g.t > o.limit) g.finish(null);
  }
});
