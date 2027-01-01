// 戦いの 画面。「いま なにが おきていて、つぎに なにを すれば いいか」を、いつも 見せる
//   赤＝敵　青＝みかた　黄＝ぼく
import { side } from './options.js';
import * as THREE from './three.js';
import { player, cam } from './player.js';
import { W, gy, flatMat, threat, wave, JUMP } from './combat.js';
import { view } from './view.js';
import { sfx } from './audio.js';
import { life } from './store.js';

const $ = id => document.getElementById(id),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  el = (t, c, p) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    p?.append(e);
    return e;
  };
const NAME = {
  giant: ['小巨人', '巨人', '大巨人'],
  alien: ['宇宙人', '円ばん', '大宇宙人'],
  kaiju: ['子怪獣', '怪獣'],
  dokuro: ['がいこつ', '鬼火', '大がいこつ'],
  tako: ['子ダコ', '大ダコ'],
  tanabata: ['星の牛', 'かささぎ', '大牛'],
  suika: ['スイカ兵', 'ころがりスイカ', '大玉スイカ'],
  ryu: ['子竜', '竜']
};
export const foeName = f => NAME[W.kind]?.[f.T.no ?? 0] || '敵';

/* ---------- できごとの 記録（右上） ---------- */
const L = [];
let allyN = 0,
  allyT = 0,
  allyWho = '';
export function log(text, cls = '') {
  const b = $('btLog'),
    p = el('p', cls);
  p.textContent = text;
  b.append(p);
  L.push({ p, t: 5 });
  while (L.length > 2) L.shift().p.remove();
}
export function allyKill(n, f) {
  allyN++;
  allyWho = `${n?.label?.replace(/^(食堂の|消防団の|役場の|スタンドの|田中の|駄菓子屋の)/, '') || 'みんな'}が ${foeName(f)}を たおした`;
}
function logs(dt) {
  allyT -= dt;
  if (allyN && allyT < 0) {
    if (!L.length) log(allyN > 1 ? `みかたが ${allyN}体 たおした` : allyWho, 'al');
    allyN = 0;
    allyT = 7;
  }
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i];
    q.t -= dt;
    if (q.t < 0.5) q.p.style.opacity = Math.max(0, q.t * 2);
    if (q.t <= 0) {
      q.p.remove();
      L.splice(i, 1);
    }
  }
}

/* ---------- まん中の 大きな 文字 ---------- */
// bar＝あと何秒で 攻撃が 来るか（下の 線が へっていく）
let callT = 0;
export function call(big, small = '', cls = '', T = 1.8, bar = 0) {
  const c = $('btCall'),
    [b, q, i] = c.children;
  c.hidden = false;
  c.className = cls;
  b.textContent = big;
  q.textContent = small;
  i.hidden = !bar;
  i.style.animationDuration = bar + 's';
  c.classList.remove('in');
  void c.offsetWidth;
  c.classList.add('in');
  callT = T;
}
export const act = (n, t, s) => call(`第${n}幕　${t}`, s, 'act', 2.8);

/* ---------- はじめての 戦い ---------- */
const KEY = 'natsu-tut2';
let step = -1,
  got = 0,
  hops = 0,
  from = null,
  stepT = 0,
  every = 0;
const TUT = [
  {
    b: '',
    t: '左の まるを ゆびで 動かして、歩いてみよう',
    ok: () => from && Math.hypot(player.pos.x - from[0], player.pos.z - from[1]) > 3.5
  },
  { b: 'act', t: '右下を トントン 押そう。1回で 1発。近い敵に 自動で あたる', ok: () => got >= 4 },
  { b: '', t: '画面の 右がわを なぞると、見る 向きが かわる', ok: () => from && Math.abs(cam.yaw - from[2]) > 0.5 },
  { b: 'b3', t: '赤い 円と 帯は 敵の攻撃。外へ 出るか「よける」を 押そう', ok: () => player.dodge > 0 },
  {
    b: 'sub',
    t: '黄色い 輪は「ジャンプ」。足もとの 輪が かさなる 直前に！',
    go: () => {
      const a = player.face;
      wave(player.pos.x + Math.sin(a) * 13, player.pos.z + Math.cos(a) * 13, 22, 2, 5);
    },
    sec: 5.5,
    ok: () => hops > 0
  },
  { b: 'b4', t: '敵を たおすと「必殺」が たまる。光ったら 使おう', ok: () => stepT > 4.5 }
];
export const teaching = () => step >= 0 && step < TUT.length,
  hitOne = () => {
    got++;
  },
  hopOne = () => {
    hops++;
  };
const teach = b => {
  for (const k of ['act', 'b3', 'b4', 'sub']) $(k).classList.toggle('teach', k === b);
};
export function beginTut() {
  let o = false;
  try {
    o = localStorage.getItem(KEY) === '1';
  } catch {
    /* 読めなくても よい */
  }
  step = o ? -1 : 0;
  got = 0;
  stepT = 0;
  from = [player.pos.x, player.pos.z, cam.yaw];
  every = hops = 0;
  teach(step < 0 ? '' : TUT[0].b);
  return !o;
}
function tut(dt) {
  stepT += dt;
  const s = TUT[step];
  if (s.go && (every -= dt) <= 0) {
    every = s.sec;
    s.go();
  }
  if ((s.ok() && stepT > 0.8) || stepT > 22) {
    sfx('ok');
    step++;
    stepT = every = got = hops = 0;
    from = [player.pos.x, player.pos.z, cam.yaw];
    if (step >= TUT.length) {
      step = -1;
      teach('');
      try {
        localStorage.setItem(KEY, '1');
      } catch {
        /* 保存できなくても 遊べる */
      }
      call('よし、本番！', '赤い しるしは 外へ にげる　黄色は ジャンプ', 'act', 3);
    } else teach(TUT[step].b);
  }
}

/* ---------- 足もとの 輪 ---------- */
let rings = null,
  thr = null;
const M = new THREE.Matrix4(),
  C = new THREE.Color(),
  RED = 0xff3a28,
  BLUE = 0x40a8ff,
  GOLD = 0xffd83a;
export function initBattle(scene) {
  rings = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.84, 1, 30).rotateX(-Math.PI / 2),
    flatMat(0xffffff, 0.85),
    48
  );
  rings.frustumCulled = false;
  rings.renderOrder = 2;
  rings.count = 0;
  rings.visible = false;
  rings.setColorAt(0, C.set(RED));
  scene.add(rings);
  $('btCall').append(el('b'), el('span'), el('i'));
  for (let i = 0; i < 2; i++) el('i', '', $('btPip'));
}
function drawRings(now, tgt) {
  let n = 0;
  const put = (x, z, r, c) => {
    if (n >= 48) return;
    M.makeScale(r, 1, r).setPosition(x, gy(x, z) + 0.1, z);
    rings.setMatrixAt(n, M);
    rings.setColorAt(n++, C.set(c));
  };
  for (const f of W.foes)
    if (f.st !== 'dead') put(f.x, f.z, f.r * 1.25 + 0.25 + (f === tgt ? Math.sin(now * 9) * 0.12 + 0.12 : 0), RED);
  for (const q of W.squad) put(q.pos.x, q.pos.z, 0.62, q.down > 0 ? 0x8a96a8 : BLUE);
  if (!player.hide) {
    put(player.pos.x, player.pos.z, 0.8, GOLD);
    if (thr) {
      const r = 0.8 + thr.t * 1.9,
        c = thr.k === 'jump' ? JUMP : RED;
      if (thr.k === 'jump') for (const q of [0, 0.09, 0.18]) put(player.pos.x, player.pos.z, r + q, c);
    }
  }
  rings.count = n;
  rings.instanceMatrix.needsUpdate = true;
  rings.instanceColor.needsUpdate = true;
}

/* ---------- 敵の体力・ねらい・画面の外の矢印 ---------- */
const bars = [],
  arrows = [],
  warns = [],
  v = new THREE.Vector3();
const pool = (A, i, c, h) =>
  (A[i] ||= (() => {
    const e = el('div', c, $('bt2'));
    e.innerHTML = h;
    return e;
  })());
const proj = (x, y, z, c) => {
  v.set(x, y, z).applyMatrix4(c.matrixWorldInverse);
  const back = v.z > -0.4;
  v.applyMatrix4(c.projectionMatrix);
  return { x: v.x, y: v.y, back };
};
const px = q => [(q.x * 0.5 + 0.5) * view.w, (0.5 - q.y * 0.5) * view.h];
function marks(s, c) {
  const p = player.pos,
    S = W.foes
      .filter(f => f.st !== 'dead' && !(f.st === 'in' && f.t < 0.5))
      .map(f => [f.dist(p), f])
      .sort((a, b) => a[0] - b[0]);
  let b = 0,
    a = 0,
    w = 0;
  const T = s.target;
  for (const f of s.here ? W.foes : []) {
    if (f.st !== 'wind' || !f.tgt?.hero || w > 2) continue;
    const m = f.mid(),
      q = proj(m.x, m.y + f.T.tall * 0.5 + 0.6, m.z, c);
    if (q.back || Math.abs(q.x) > 0.96 || Math.abs(q.y) > 0.9) continue;
    const e = pool(warns, w++, 'wn', '<b>！</b>'),
      [x, y] = px(q);
    e.hidden = false;
    e.style.setProperty('--k', clamp(f.t / f.wd).toFixed(2));
    e.style.transform = `translate(${x.toFixed(1)}px,${Math.max(view.h * 0.3, y).toFixed(1)}px) translate(-50%,-100%)`;
  }
  for (; w < warns.length; w++) warns[w].hidden = true;
  for (const [d, f] of S) {
    const m = f.mid(),
      q = proj(m.x, m.y + f.T.tall * (f.T.air ? 0.6 : 0.55) + 0.35, m.z, c),
      on = !q.back && Math.abs(q.x) < 0.97 && Math.abs(q.y) < 0.95;
    if (on) {
      if (b < 9 && d < 34 && (f === T || f.hp < f.max || d < 16)) {
        const e = pool(bars, b++, 'hb', '<i></i><b></b>'),
          [x, y] = px(q);
        e.hidden = y < view.h * 0.27 && Math.abs(x - view.w / 2) < view.w * 0.24;
        e.classList.toggle('on', f === T);
        e.firstChild.style.setProperty('--h', clamp(f.hp / f.max).toFixed(2));
        const t = f === T && !(y < view.h * 0.32 && Math.abs(x - view.w / 2) < view.w * 0.25) ? foeName(f) : '';
        if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
        e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      }
    } else if (a < 4 && d < 26) {
      const A = Math.atan2(m.x - p.x, m.z - p.z) - (cam.yaw + Math.PI),
        e = pool(arrows, a++, 'oa', '<i></i>'),
        sx = -Math.sin(A),
        sy = -Math.cos(A);
      e.hidden = false;
      e.className = 'oa' + (f.st === 'wind' && f.tgt?.hero ? ' hot' : '');
      const k = Math.min(
        (view.w * 0.43) / Math.max(0.01, Math.abs(sx)),
        (view.h * 0.36) / Math.max(0.01, Math.abs(sy))
      );
      e.style.transform = `translate(${(view.w / 2 + sx * k).toFixed(1)}px,${(view.h / 2 + sy * k).toFixed(1)}px) translate(-50%,-50%) rotate(${Math.atan2(sx, -sy).toFixed(2)}rad)`;
    }
  }
  for (; b < bars.length; b++) bars[b].hidden = true;
  for (; a < arrows.length; a++) arrows[a].hidden = true;
  const K = $('btLock');
  let t = null;
  if (T) {
    const m = T.mid();
    t = [m.x, m.y, m.z, T.T.tall * 0.62 + 0.3];
  } else if (s.boss) t = [s.boss.x, s.boss.y, s.boss.z, 5];
  K.hidden = !t;
  if (t) {
    const q = proj(t[0], t[1], t[2], c);
    if (q.back) K.hidden = true;
    else {
      const e =
          ((c.projectionMatrix.elements[5] * view.h * 0.5) /
            Math.max(2, Math.hypot(t[0] - c.position.x, t[1] - c.position.y, t[2] - c.position.z))) *
          t[3],
        r = clamp(e, 15, view.h * 0.3),
        [x, y] = px(q);
      K.style.width = K.style.height = `${(r * 2).toFixed(0)}px`;
      K.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
      K.classList.toggle('boss', !T);
    }
  }
  const O = $('btBoss');
  O.hidden = !s.bossAt;
  if (s.bossAt) {
    const q = proj(s.bossAt.x, s.bossAt.y, s.bossAt.z, c),
      off = q.back || Math.abs(q.x) > 0.9 || q.y > 0.7 || q.y < -0.6,
      A = Math.atan2(s.bossAt.x - p.x, s.bossAt.z - p.z) - (cam.yaw + Math.PI);
    O.classList.toggle('off', off);
    const [x, y] = off ? [view.w / 2 - Math.sin(A) * view.w * 0.4, view.h * 0.34] : px(q);
    O.textContent = Math.sin(A) > 0 ? '◀ 親玉' : '親玉 ▶';
    O.hidden = !off;
    O.style.transform = `translate(${x.toFixed(1)}px,${(off ? y : Math.max(view.h * 0.3, y - 26)).toFixed(1)}px) translate(-50%,-50%)`;
  }
  // たおれた なかま
  const D = W.squad.find(n => n.down > 1 && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < 24),
    H = $('btHelp');
  H.hidden = !D;
  if (D) {
    const q = proj(D.pos.x, D.pos.y + 1, D.pos.z, c);
    H.hidden = q.back || Math.abs(q.x) > 0.95;
    const [x, y] = px(q);
    H.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}

/* ---------- レーダー ---------- */
let radT = 0;
function radar(dt, s) {
  if ((radT -= dt) > 0) return;
  radT = 0.1;
  const k = $('btRad'),
    g = k.getContext('2d'),
    n = k.width,
    c = n / 2,
    R = 42,
    sc = (c - 8) / R,
    p = player.pos,
    a = cam.yaw + Math.PI,
    sn = Math.sin(a),
    cs = Math.cos(a),
    dot = (x, z, r, col, shape = 0) => {
      let dx = x - p.x,
        dz = z - p.z;
      const d = Math.hypot(dx, dz),
        q = Math.min(1, R / (d || 1));
      dx *= q;
      dz *= q;
      const X = c - (dx * cs - dz * sn) * sc,
        Y = c - (dx * sn + dz * cs) * sc;
      g.fillStyle = col;
      g.beginPath();
      // 色だけに たよらない：みかた＝丸　敵＝三角　親玉＝ひし形
      if (shape === 3) {
        g.moveTo(X, Y - r * 1.25);
        g.lineTo(X + r * 1.15, Y + r * 0.85);
        g.lineTo(X - r * 1.15, Y + r * 0.85);
      } else if (shape === 4) {
        g.moveTo(X, Y - r * 1.3);
        g.lineTo(X + r, Y);
        g.lineTo(X, Y + r * 1.3);
        g.lineTo(X - r, Y);
      } else g.arc(X, Y, r, 0, 7);
      g.fill();
      if (shape === 4) {
        g.strokeStyle = '#fff';
        g.stroke();
      }
    };
  g.clearRect(0, 0, n, n);
  g.fillStyle = '#0d1a20b0';
  g.beginPath();
  g.arc(c, c, c - 2, 0, 7);
  g.fill();
  g.strokeStyle = '#ffffff50';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#ffffff1e';
  g.beginPath();
  g.moveTo(c, c);
  g.arc(c, c, c - 3, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
  g.fill();
  for (const q of W.squad) dot(q.pos.x, q.pos.z, 4, q.down > 0 ? '#7c8796' : '#4fb2ff');
  for (const f of W.foes) if (f.st !== 'dead') dot(f.x, f.z, f.T.heavy ? 8 : 5.5, '#ff4a34', 3);
  if (s.bossAt) dot(s.bossAt.x, s.bossAt.z, 10, '#ff9a1e', 4);
  g.fillStyle = '#ffe14a';
  g.beginPath();
  g.moveTo(c, c - 9);
  g.lineTo(c + 7, c + 7);
  g.lineTo(c - 7, c + 7);
  g.fill();
}

/* ---------- まいフレーム ---------- */
let on = false,
  safe = 0,
  last = '';
const set = (id, t) => {
  const e = $(id);
  if (e.textContent !== t) e.textContent = t;
};
function goal(s) {
  if (s.charge) return [`とどめだ！　${s.goal}`, 'hot'];
  if (!s.here) return ['みんなが たたかっている。うちで ひと休み', ''];
  if (teaching()) return [`${step + 1}/${TUT.length}　${side(TUT[step].t)}`, 'tut'];
  if (s.ride) return ['弱点に とりついた！　連打！', 'hot'];
  if (s.stag > 0) return [`親玉が ひるんだ！　「とびつけ！」　のこり ${Math.ceil(s.stag)}秒`, 'hot'];
  if (life.hp < 30)
    return [s.snack ? '体力が 少ない！　食べものボタンで 回復' : '体力が 少ない！　敵から はなれて よけよう', 'bad'];
  if (s.gauge >= 1) return ['必殺が つかえる！　「必殺」を 押そう', 'hot'];
  if (s.vill < 30) return ['村が あぶない！　敵の数を へらせ', 'bad'];
  if (s.crisis) return [`親玉の 攻撃を よけきれ！　あと${s.round - Math.min(s.round - 1, s.bossN)}回で ひるむ`, ''];
  return [
    `${s.left === 'あと 0体' ? '' : s.left.includes('秒') ? 'まもりぬけ！　' : '敵を たおせ！　'}${s.left}で 親玉が 出てくる`,
    ''
  ];
}
export function updateBattle(dt, now, s, c) {
  const show = !!s;
  if (show !== on) {
    on = show;
    $('bt').hidden = $('bt2').hidden = $('btRad').hidden = $('btLog').hidden = !on;
    rings.visible = on;
    $('app').classList.toggle('fight', on);
    if (!on) {
      $('btCall').hidden = true;
      $('b3').classList.remove('now');
      teach('');
    }
    last = '';
  }
  if (callT > 0 && (callT -= dt) <= 0) $('btCall').hidden = true;
  $('btLine').style.visibility = callT > 0 && $('btCall').classList.contains('foe') ? 'hidden' : '';
  logs(dt);
  if (!on) {
    if (rings) rings.count = 0;
    return;
  }
  set('btName', s.crisis ? s.K.boss : `${NAME[W.kind][0]}の 群れ`);
  set('btNum', s.charge ? '' : s.crisis ? `体力 ${Math.ceil((s.bossHp / s.bossMax) * 100)}%` : s.left);
  $('btFoe').style.setProperty('--h', s.crisis ? s.bossHp / s.bossMax : 1 - s.prog);
  set('btVil', `${Math.ceil(s.vill)}%`);
  $('btOur').style.setProperty('--h', s.vill / 100);
  $('btOur').classList.toggle('low', s.vill < 30);
  const [t, k] = goal(s);
  if (t !== last) {
    last = t;
    set('btGo', t);
    $('btGo').className = k;
  }
  const P = $('btPip');
  P.hidden = !(s.crisis && !s.charge && !(s.stag > 0) && !s.ride);
  if (!P.hidden) for (let i = 0; i < 2; i++) P.children[i].className = i < s.bossN ? 'on' : '';
  const play = s.here && !s.charge && !s.film;
  if (teaching() && play) tut(dt);
  rings.visible = s.here;
  thr = play && !player.fly && !(player.dodge > 0) ? threat(player.pos) : null;
  if (s.here) drawRings(now, s.target);
  marks(play ? s : { target: null }, c);
  if (!play) {
    for (const b of bars) b.hidden = true;
    for (const a of arrows) a.hidden = true;
    for (const a of warns) a.hidden = true;
  }
  radar(dt, s);
  // あぶない ときは、はっきり 知らせる。ジャンプは「よーい」→「いま！」
  const d = thr && !(player.inv > 0.6) && !(thr.k === 'jump' && player.air) ? thr : null,
    e = $('btDan'),
    now_ = d?.k === 'jump' && d.t < 0.55;
  if (d && (d.k !== 'out' || d.t < 1.9)) {
    safe = 0.12;
    set('btDan', d.k !== 'jump' ? '赤から 出ろ！' : now_ ? 'ジャンプ！' : 'ジャンプ よーい');
    e.className = d.k === 'jump' ? (now_ ? 'j go' : 'j') : '';
  } else safe -= dt;
  e.hidden = !(safe > 0 && play);
  $('btCall').classList.toggle('quiet', !e.hidden); // 足もとの 合図が 出ている あいだは、上の 文字を うすく
  $('b3').classList.toggle('now', !!d && d.k === 'out' && !e.hidden);
  $('sub').classList.toggle('now', !!now_);
}
