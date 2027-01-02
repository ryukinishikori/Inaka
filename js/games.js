// 町のあちこちにある ミニゲーム
import * as THREE from './three.js';
import { model } from './assets.js';
import { player, cam, warpTo, DRIVE } from './player.js';
import { PLACE, heightAt, waterAt, railZ } from './terrain.js';
import { HOUSES, BRIDGE, W } from './map.js';
import { surfaceAt, wallAt } from './physics.js';
import { props } from './world.js';
import { inRoom } from './rooms.js';
import { train, mine, putCar, ride, getOff } from './traffic.js';
import { spark, splash, puff, ring } from './fx.js';
import { sling, quiz, beat, stack, freeze, route, rr, pick, clamp, sfx, shuffle } from './game.js';
import { good, fingers, touching, flick, stroke, spin, alt, crawl, keys, hold, drag } from './touch.js';
import { eat, heal, life, wrong, nikki } from './store.js';
import { Rig, POSE } from './rig.js';
import { say } from './villagers.js';
import { time } from './daynight.js';
const {
    school: SC,
    super: SU,
    hall: HA,
    conbini: CO,
    home: HO,
    baa: BB,
    park: PK,
    pool: PO,
    ground: GR,
    plaza: PZ,
    cars: CA
  } = PLACE,
  lerp = (a, b, k) => a + (b - a) * k,
  ease = k => k * k * (3 - 2 * k),
  TAU = Math.PI * 2,
  H = (x, z) => surfaceAt(x, z, 90).y;
const swingBat = s => {
    player.atk = { s, t: 0, T: 0.36 };
  },
  conf = (x, y, z, n = 26) => {
    for (let i = 0; i < n; i++)
      spark(
        x,
        y,
        z,
        rr(-3, 3),
        rr(2, 6),
        rr(-3, 3),
        pick([0xffd050, 0xff6a50, 0x60c0ff, 0x80e080]),
        rr(0.6, 1.3),
        0.1,
        7,
        1
      );
  };
export const GAMES = {};
const add = (id, chap, name, rule, medal, d) => {
  GAMES[id] = { id, chap, name, rule, medal, ...d };
};
const SCH = '学校',
  SHO = '店と役場',
  EKI = '駅と町',
  INA = '川と田んぼ',
  UCH = 'うちの中';

/* ================= 学校 ================= */
add('run50', SCH, '50メートル走', '左と 右を こうごに おして 走ろう。', [7.9, 8.8, 10.4], {
  low: true,
  unit: '秒',
  dig: 2,
  pad: alt((g, ok) => {
    if (ok) {
      g.v += 1.3 * (1 - g.v / 10);
      if (Math.random() < 0.5) puff(player.pos.x, player.pos.y + 0.1, player.pos.z, 0.4, 0.5, 0xc8b898);
    } else {
      g.v *= 0.8;
      g.pop('あしが もつれた！', 'ng');
      sfx('ng');
    }
  }),
  setup(g) {
    const x = (g.x0 = GR.x - 27),
      z = (g.z0 = GR.z + 4);
    g.v = 0;
    g.d = 0;
    g.put(x, z, Math.PI / 2);
    g.riv = [
      ['yuta', -2, 6.5, 5.8],
      ['saku', 2, 6, 5.8]
    ].map(([id, dz, v]) => {
      const n = g.actor(id, x, z + dz, Math.PI / 2, 'idle');
      n.vv = v * rr(0.95, 1.08);
      n.d = 0;
      return n;
    });
    for (const d of [0, 50]) {
      const s = g.box(0.12, 0.02, 7, 0xffffff, x + d, H(x + d, z) + 0.03, z);
      s.castShadow = false;
    }
    for (const s of [-1, 1]) g.box(0.08, 2.4, 0.08, 0xd03020, x + 50, H(x + 50, z) + 1.2, z + s * 3.6);
    g.tape = g.box(0.03, 0.07, 7.2, 0xffffff, x + 50, H(x + 50, z) + 1.05, z);
    g.look(x - 4, H(x, z) + 2, z + 6, x + 5, H(x, z) + 0.9, z);
  },
  update(g, dt) {
    g.v -= g.v * 0.52 * dt;
    g.d += g.v * dt;
    player.auto = g.v;
    g.put(g.x0 + g.d, g.z0, Math.PI / 2);
    for (const n of g.riv) {
      n.d += Math.min(n.vv, n.vv * (g.t + 0.25) * 1.3) * dt * (n.d > 54 ? 0 : 1);
      n.pos.x = g.x0 + n.d;
      n.v = n.d > 54 ? 0 : n.vv;
    }
    const x = g.x0 + g.d;
    g.look(x - 3.4, player.pos.y + 1.9, g.z0 + 6.4, x + 2.6, player.pos.y + 0.9, g.z0);
    if (g.d >= 50) {
      g.drop(g.tape);
      conf(x, player.pos.y + 1.4, g.z0);
      g.rank = 1 + g.riv.filter(n => n.d > 50).length;
      g.finish(g.t);
      g.pop(`${g.rank}ちゃく！`, 'ok');
    }
  },
  hud: g => `${Math.max(0, 50 - g.d).toFixed(0)}m`
});
add('pk', SCH, 'PKたいけつ', 'キーパーと 反対へ、上に はらって シュート。', [5, 4, 2], {
  unit: 'ゴール',
  // 上へ はらうと シュート。向きと 強さが そのまま ボールに なる
  pad: flick(
    (g, f) => {
      if (g.st2 !== 'aim') return;
      g.st2 = 'fly';
      g.u = 0;
      g.tz = GR.z + clamp(Math.tan(clamp(f.a, -1.2, 1.2)) * 4.6, -5, 5);
      g.ty = g.y + clamp(0.12 + (f.v - 1) * 0.27, 0.13, 3.4);
      const with_ = Math.random() < 0.84 ? g.ln : -g.ln;
      g.kz = with_ * rr(1, 1.75);
      sfx('bighit');
      player.atk = { s: 'b', t: 0, T: 0.3 };
    },
    { dir: 'up', late: 0.07 }
  ),
  setup(g) {
    g.gx = props.goalE;
    g.i = 0;
    g.st2 = 'aim';
    const z = GR.z,
      y = (g.y = H(g.gx - 10, z));
    g.put(g.gx - 11.6, z + 0.3, Math.PI / 2);
    g.k = g.actor('sensei', g.gx - 0.5, z, -Math.PI / 2, 'idle');
    g.b = g.ball(0.13, 0xffffff, g.gx - 10.8, y + 0.13, z);
    g.ln = pick([-1, 1]);
    g.lt = 1.4;
    g.look(g.gx - 17, y + 2.2, z + 1.7, g.gx, y + 0.9, z, 36);
  },
  update(g, dt, now) {
    const z = GR.z;
    if (g.st2 === 'aim') {
      // キーパーは、とぶ ほうへ 体が かたむく（だんだん 早く 入れかわる）
      if ((g.lt -= dt) < 0) {
        g.ln = -g.ln;
        g.lt = rr(0.7, 1.3) * (1 - g.i * 0.11);
      }
      g.k.pos.z += (z + g.ln * 0.6 - g.k.pos.z) * (1 - Math.exp(-dt * 7));
      g.k.roll = (g.k.roll || 0) + (-g.ln * 0.2 - (g.k.roll || 0)) * (1 - Math.exp(-dt * 7));
      g.k.pose = 'push';
    } else {
      g.u += dt / (g.st2 === 'fly' ? 0.42 : 1.5);
      const k = Math.min(1, g.u);
      if (g.st2 === 'fly') {
        g.b.position.set(
          lerp(g.gx - 10.8, g.gx - 0.1, k),
          lerp(g.y + 0.13, g.ty, k) + Math.sin(k * Math.PI) * 0.25,
          lerp(z, g.tz, k)
        );
        g.b.rotation.x += dt * 20;
        g.k.pose = 'cheer';
        const q = ease(clamp((k - 0.2) / 0.7));
        g.k.pos.z = lerp(g.k.pos.z, z + g.kz, q);
        g.k.lift = Math.sin(Math.min(1, q) * Math.PI * 0.6) * 0.5;
        if (k === 1) {
          const off = Math.abs(g.tz - z),
            up = g.ty - g.y,
            save = up < 1.5 && Math.abs(g.tz - (z + g.kz)) < 0.78 + (up < 0.5 ? 0.15 : 0),
            out = off > 2.36 || up > 1.94;
          if (out) {
            g.pop('わくの そと！', 'ng');
            sfx('ng');
          } else if (save) {
            g.pop('とめられた！', 'ng');
            sfx('bighit');
          } else {
            g.add(1, 'ゴール！', 'ok');
            sfx('ok');
            conf(g.gx, g.ty, g.tz);
          }
          g.st2 = 'rest';
          g.u = 0;
        }
      } else if (k === 1) {
        if (++g.i >= 5) {
          g.finish(g.score);
          return;
        }
        g.st2 = 'aim';
        g.k.lift = 0;
        g.k.roll = 0;
        g.b.position.set(g.gx - 10.8, g.y + 0.13, z);
      }
    }
  },
  hud: g => `${Math.min(5, g.i + 1)}本目　${g.score}ゴール`
});
const ONI = (n, k, dt) => {
  n.face +=
    Math.atan2(Math.sin(n.f0 + k * Math.PI - n.face), Math.cos(n.f0 + k * Math.PI - n.face)) *
    (1 - Math.exp(-dt * (k ? 16 : 9)));
  n.pose = k ? 'push' : 'ears';
};
add('daruma', SCH, 'だるまさんが ころんだ', 'おして すすむ。ふりむいたら はなす！', [17, 23, 35], {
  g: 'hold',
  ...freeze({
    dist: 22,
    words: 'だるまさんが　ころんだ！',
    caught: 'じーっ……',
    path: [SC.x + 20, SC.z - 8.6, SC.x - 2, SC.z - 8.6],
    setup(g) {
      const x = SC.x - 3.4,
        z = SC.z - 8.2;
      g.n = g.actor('saku', x, z, -Math.PI / 2, 'ears');
      g.n.f0 = -Math.PI / 2;
    },
    turn: (g, k, dt) => ONI(g.n, k, dt),
    update(g) {
      const p = player.pos;
      g.look(p.x + 4.2, p.y + 1.9, p.z - 1.3, p.x - 8, p.y + 0.7, p.z + 0.1, 40);
    }
  })
});
add('paper', SCH, '屋上 紙ひこうき', 'おすと 上むき、はなすと 下むき。遠くへ！', [235, 165, 100], {
  g: 'hold',
  unit: 'm',
  btn: '上むき',
  setup(g) {
    const r = props.roof;
    g.put(r.x + 6, r.z + 4.9, 0, r.y);
    g.p = g.obj(new THREE.Group(), r.x + 6.2, r.y + 1.5, r.z + 5.2);
    const s = new THREE.BufferGeometry();
    s.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0, 0.5, -0.34, 0.05, -0.42, 0, 0, -0.36, 0, 0, 0.5, 0, 0, -0.36, 0.34, 0.05, -0.42, 0, 0, 0.5, 0, -0.13,
          -0.36, 0, 0, -0.36
        ],
        3
      )
    );
    s.computeVertexNormals();
    g.p.add(
      new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, emissive: 0x777777 }))
    );
    g.p.scale.setScalar(1.5);
    g.v = 0;
    g.a = 0;
    g.hold = false;
    g.out = false;
    g.look(r.x + 8.4, r.y + 2.4, r.z + 1.2, r.x + 6, r.y + 0.9, r.z + 9);
  },
  start(g) {
    g.v = 10.5;
    g.a = 0.12;
    player.swing = 0.8;
    sfx('swish');
    g.y0 = g.p.position.y;
    g.w = rr(-0.6, 0.6);
  },
  act(g) {
    g.hold = true;
  },
  up(g) {
    g.hold = false;
  },
  update(g, dt) {
    const p = g.p.position;
    if (g.out) {
      g.rt -= dt;
      if (g.rt < 0) g.finish(g.score);
      return;
    }
    g.a += ((g.hold ? 0.62 : -0.62) - g.a) * dt * (g.hold ? 1.5 : 1.25);
    if (g.v < 4) g.a -= (4 - g.v) * dt * 1.3;
    g.v += (-9.8 * Math.sin(g.a) - g.v * g.v * 0.0052 - 0.28) * dt;
    g.v = Math.max(1.5, g.v);
    const lift = Math.min(1, (g.v / 7.5) ** 2);
    p.z += Math.cos(g.a) * g.v * dt;
    p.y += (Math.sin(g.a) * g.v - (1 - lift) * 4.2) * dt;
    g.gu = Math.max(-1, (g.gu ?? 2.4) - dt);
    if (g.gu <= -1) {
      g.gu = rr(1.6, 3.2);
      g.gs2 = pick([-1, -1, 1]);
      g.pop(g.gs2 > 0 ? '向かい風！' : 'つきおろし！', 'ng');
    }
    if (g.gu < -0.1) {
      if (g.gs2 > 0) {
        g.a += dt * 0.9;
        g.v -= dt * 2.4;
      } else g.a -= dt * 0.95;
    }
    p.x += g.w * dt + Math.sin(g.t * 1.3) * dt * 0.5;
    g.p.rotation.set(-g.a, 0, Math.sin(g.t * 1.3) * 0.2, 'YXZ');
    g.score = Math.max(0, p.z - props.roof.z - 5.2);
    g.look(p.x + 1.1, p.y + 1.1 + g.a * 0.5, p.z - 4.6, p.x, p.y - 0.1, p.z + 5);
    if (Math.random() < dt * 8) spark(p.x, p.y, p.z - 0.6, 0, 0, 0, 0xffffff, 0.5, 0.05, 0);
    const gy = Math.max(heightAt(p.x, p.z), -1);
    if (p.y < gy + 0.15 || wallAt(p.x, p.y, p.z) || g.score > 290) {
      g.out = true;
      g.rt = 1;
      sfx('land');
      g.pop('ちゃくち！', 'ok');
      ring(p.x, p.z, 0.8, gy + 0.05);
    }
  }
});
add(
  'calc',
  SCH,
  '教室 けいさんクイズ',
  'こたえは どれ？',
  [16, 12, 7],
  quiz({
    g: 'pick',
    unit: '問',
    setup(g) {
      const s = inRoom('class', 'quiz');
      g.put(s.x, s.z, Math.PI, 0);
      g.look(s.x + 0.9, 1.9, s.z + 2.1, s.x - 1.4, 1.5, s.z - 3);
    },
    tq: 5.5,
    tmin: 2.6,
    minus: -1,
    gen(i) {
      const k = i < 3 ? 0 : i < 7 ? 1 : 2,
        a = k === 2 ? rr(3, 9.9) | 0 : rr(3, k ? 49 : 9.9) | 0,
        b = k === 2 ? rr(3, 9.9) | 0 : rr(2, k ? 40 : 9.9) | 0,
        m = k === 1 && Math.random() < 0.5,
        v = k === 2 ? a * b : m ? a + b - b : a + b,
        q = k === 2 ? `${a} × ${b}` : m ? `${a + b} − ${b}` : `${a} ＋ ${b}`,
        x = new Set();
      while (x.size < 2) {
        const w = v + pick([-10, -2, -1, 1, 2, 10, a]);
        if (w !== v && w > 0) x.add(w);
      }
      return { q: q + ' ＝ ？', a: String(v), x: [...x].map(String) };
    }
  })
);
const DOTS = (g, n = 9) => (g.dots = Array.from({ length: n }, () => g.ball(0.045, 0xffe9a0, 0, -9, 0)));
add('hoop', SCH, 'フリースロー', '下へ ひっぱって、はなす。だんだん 遠く なるよ。', [11, 8, 5], {
  ...sling({
    shots: 6,
    setup(g) {
      const s = inRoom('gym', 'basket');
      g.s = s;
      g.rx = s.x + 6.3;
      g.b = g.ball(0.125, 0xd87028, s.x + 0.8, 1.5, 0);
      DOTS(g);
      GAMES.hoop.stand(g);
      g.look(s.x - 3.4, 2.1, 2.6, g.rx - 0.6, 2.4, 0);
    },
    again: g => GAMES.hoop.stand(g),
    // 力 w で なげた ときの、k（0〜1）の 場所
    on(g, w) {
      const P = [0.55, 0.45, 0.4, 0.34, 0.3, 0.3][g.i]; // 見えるのは とちゅうまで
      g.dots.forEach((o, i) => {
        o.visible = w > 0.12;
        if (o.visible) o.position.set(...GAMES.hoop.arc(g, w, ((i + 1) / g.dots.length) * P));
      });
      g.w = w;
    },
    shot(g, w, i, next) {
      const e = Math.abs(GAMES.hoop.land(g, w) - g.rx);
      g.f = { k: 0, w, hit: e < 0.24 ? 2 : e < 0.5 ? 1 : 0, over: GAMES.hoop.land(g, w) > g.rx, next };
      player.hold = '';
      player.atk = { s: 'gun', t: 0, T: 0.5 };
      sfx('swish');
    },
    update(g, dt) {
      const f = g.f;
      if (!f) {
        const p = player.pos;
        g.b.position.set(p.x + 0.36, p.y + 1.12 - (g.w || 0) * 0.3, p.z);
        return;
      }
      f.k += dt / 0.9;
      const k = f.k;
      if (k < 1) {
        const q = GAMES.hoop.arc(g, f.w, k);
        if (f.hit) q[0] += (g.rx - GAMES.hoop.land(g, f.w)) * k; // 入る ボールは、輪の まん中へ
        g.b.position.set(...q);
      } else {
        if (!f.done) {
          f.done = 1;
          if (f.hit) {
            g.add(f.hit, f.hit === 2 ? 'スパッ！ +2' : 'リングから イン +1', 'ok');
            sfx('ok');
            sfx('swish');
          } else {
            g.pop(f.over ? 'とおすぎ！' : 'とどかない！', 'ng');
            sfx('bighit');
          }
        }
        const q = (k - 1) * 0.9;
        g.b.position.y = Math.max(0.13, 3.05 - 4.9 * q * q - q * 0.4);
        if (!f.hit) g.b.position.x += (f.over ? -1.4 : -2.4) * dt;
        if (k > 1.9) {
          g.f = null;
          f.next();
        }
      }
    }
  }),
  stand(g) {
    g.d = [0, 0.9, 0.3, 1.8, 1.2, 2.7][g.i];
    g.put(g.s.x + 0.4 - g.d, 0.2, Math.PI / 2, 0);
    player.hold = 'carry';
    g.dots.forEach(o => (o.visible = false));
    if (g.i) g.look(g.s.x - 3.4 - g.d, 2.1, 2.6, g.rx - 0.6, 2.4, 0);
  },
  land: (g, w) => player.pos.x + 0.4 + w * 11,
  arc(g, w, k) {
    const x0 = player.pos.x + 0.4;
    return [lerp(x0, GAMES.hoop.land(g, w), k), lerp(1.7, 3.05, k) + Math.sin(k * Math.PI) * 1.7, lerp(0.2, 0, k)];
  }
});
add('tobi', SCH, 'とびばこ チャレンジ', '赤い 板の 上で、上に はらって とぶ。', [12, 10, 8], {
  unit: 'だん',
  pad: flick(g => GAMES.tobi.act(g), { dir: 'up' }),
  hud: g => `${g.n}だん`,
  setup(g) {
    const s = inRoom('gym', 'jump');
    g.x = s.x + 3.2;
    g.z1 = 3.4;
    g.n = 5;
    g.miss = 0;
    g.boxes = [];
    g.bd = g.box(0.8, 0.12, 1, 0xc89858, g.x, 0.1, g.z1 - 1.5);
    g.bd.rotation.x = 0.12;
    g.zone = g.disc(0.42, 0xff4030, g.x, 0.18, g.z1 - 1.5);
    this.build(g);
    this.run(g);
    g.look(g.x + 5.2, 2.1, g.z1 - 3.4, g.x, 1.1, g.z1 - 1.2);
  },
  build(g) {
    g.boxes.forEach(b => g.drop(b));
    g.boxes = [];
    g.h = 0.45 + g.n * 0.13;
    for (let i = 0; i < g.n; i++)
      g.boxes.push(
        g.box(
          1.12 - i * 0.035,
          0.125,
          0.62 - i * 0.012,
          i === g.n - 1 ? 0xf0ead8 : 0xd0a468,
          g.x,
          0.26 + i * 0.13,
          g.z1
        )
      );
  },
  run(g) {
    g.ps = 'run';
    g.zz = g.z1 - 9.2;
    g.v = 4.9 + g.n * 0.22;
    g.put(g.x, g.zz, 0, 0);
    g.u = 0;
  },
  act(g) {
    if (g.ps !== 'run') return;
    const e = Math.abs(g.zz - (g.z1 - 1.5));
    g.q = e < 0.24 ? 1 : e < 0.5 + (10 - g.n) * 0.03 ? 0.6 : 0;
    if (e > 1.6) {
      g.pop('はやい！', 'ng');
      return;
    }
    g.ps = 'fly';
    g.u = 0;
    g.z2 = g.zz;
    sfx('hop');
  },
  update(g, dt) {
    if (g.ps === 'run') {
      g.zz += g.v * dt;
      player.auto = g.v;
      g.put(g.x, g.zz, 0, 0);
      if (g.zz > g.z1 - 0.7) {
        g.ps = 'bad';
        g.u = 0;
        g.pop('ふみきれなかった！', 'ng');
        sfx('bighit');
      }
    } else if (g.ps === 'fly') {
      g.u += dt / 0.85;
      const k = Math.min(1, g.u),
        ok = g.q > 0;
      player.auto = 0;
      player.pose = k < 0.9 ? 'vault' : null;
      if (!ok && k > 0.42) {
        g.ps = 'bad';
        g.u = 0;
        g.pop('おしい！　しりもち', 'ng');
        sfx('bighit');
        return;
      }
      g.put(g.x, lerp(g.z2, g.z1 + 2.1, k), 0, Math.sin(k * Math.PI) * (g.h + 0.25));
      if (k === 1) {
        g.pop(g.q === 1 ? `${g.n}だん　かんぺき！` : `${g.n}だん　せいこう！`, 'ok');
        g.score = g.n;
        sfx('ok');
        sfx('land');
        conf(g.x, 1.3, g.z1 + 2, 14);
        g.ps = 'good';
        g.u = 0;
        player.pose = null;
      }
    } else {
      g.u += dt;
      player.auto = 0;
      if (g.ps === 'bad') {
        player.pose = 'sit';
        g.put(g.x, g.z1 - 1, 0, g.h * 0);
      }
      if (g.u > 1.1) {
        player.pose = null;
        if (g.ps === 'good') {
          if (g.n >= 12) {
            g.finish(12);
            return;
          }
          g.n++;
          this.build(g);
        } else if (++g.miss >= 2) {
          g.finish(g.score);
          return;
        }
        this.run(g);
      }
    }
  }
});
add('swim', SCH, '25メートル水泳', '左右の 手で 水を かく。つかれたら 指を はなして 息つぎ。', [15.5, 19, 26], {
  low: true,
  unit: '秒',
  dig: 1,
  rv: 2,
  hud: g => `${Math.max(0, 25 - (g.d / 27.6) * 25).toFixed(0)}m`,
  pad: crawl((g, ok) => {
    if (g.gasp > 0) return;
    const d = g.t - (g.at ?? -1);
    g.at = g.t;
    if (!ok) {
      g.v *= 0.8;
      g.pop('はんたいの 手！', 'ng');
      return;
    }
    const q = d < 0.26 ? 0.3 : d < 0.36 ? 0.75 : 1; // ばたばた しても すすまない
    g.v += 0.46 * q;
    g.air -= 0.062;
    g.sw = 0.35;
    splash(player.pos.x + (g.lastK ? 0.35 : -0.35), player.pos.z - 0.6, 0.35, g.y);
    sfx('plip', 1 + Math.random() * 0.2);
    if (q < 0.5) g.pop('あわてないで', 'ng');
  }),
  setup(g) {
    const y = (g.y = heightAt(PO.x, PO.z) + 0.5);
    Object.assign(g, { d: 0, v: 0.6, sw: 0, air: 1, gasp: 0, at: -1, lastK: 0 });
    g.put(PO.x + 0.8, PO.z + 7.2, Math.PI, y - 0.2);
    g.look(PO.x + 5.2, y + 2.5, PO.z + 8.5, PO.x, y, PO.z + 3);
    player.pose = 'swim';
  },
  update(g, dt) {
    g.v += (0.3 - g.v) * dt * 0.62;
    g.sw -= dt;
    g.gasp = Math.max(0, g.gasp - dt);
    // さわって いない あいだ、顔を 上げて 息つぎ
    g.air = Math.min(1, g.air + dt * (g.gasp > 0 ? 0.75 : g.sw < 0 ? 0.62 : 0.02));
    if (g.air <= 0) {
      g.air = 0.02;
      g.gasp = 1.3;
      g.v *= 0.4;
      g.pop('ぶはっ！　息つぎ！', 'ng');
      sfx('splash');
    }
    g.gauge(g.air);
    g.d += g.v * dt;
    const L = 13.8,
      m = g.d % (L * 2),
      b = m > L,
      u = b ? L * 2 - m : m;
    player.pose = 'swim';
    player.lift = 0.1;
    g.put(PO.x + 0.8, PO.z + 7 - u, b ? 0 : Math.PI, g.y - 0.36);
    player.tilt = 1.42 - (g.sw < 0 ? 0.16 : 0);
    if (Math.random() < dt * 9)
      spark(
        player.pos.x + rr(-0.3, 0.3),
        g.y + 0.05,
        player.pos.z + (b ? -0.8 : 0.8),
        rr(-0.4, 0.4),
        rr(0.8, 1.8),
        rr(-0.3, 0.3),
        0xd8f0f8,
        0.4,
        0.07
      );
    g.look(PO.x + 5.2, g.y + 2.6, player.pos.z + 2.6, PO.x + 0.5, g.y, player.pos.z - 0.5);
    if (g.d >= 27.6) {
      heal(4);
      g.finish(g.t);
    } else if (g.t > 90) g.finish(null);
  }
});

/* ================= 店と役場 ================= */
const cart = g => {
  const q = new THREE.Group(),
    m = (w, h, d, x, y, z, c) => {
      const b = g.box(w, h, d, c);
      g.objs.pop();
      b.position.set(x, y, z);
      q.add(b);
    };
  for (const s of [-1, 1]) {
    m(0.03, 0.34, 0.8, s * 0.26, 0.78, 0, 0xc8ccd0);
    m(0.03, 0.5, 0.03, s * 0.24, 0.35, -0.3, 0x888c90);
    m(0.03, 0.5, 0.03, s * 0.24, 0.35, 0.3, 0x888c90);
  }
  m(0.55, 0.03, 0.8, 0, 0.6, 0, 0xb0b4b8);
  m(0.55, 0.34, 0.03, 0, 0.78, 0.4, 0xc8ccd0);
  m(0.6, 0.05, 0.05, 0, 1.0, -0.46, 0xd83828);
  return g.obj(q);
};
add('cart', SHO, 'カート かいしゅう', 'カート 7だいを 集めて、入口へ もどそう。', [27, 36, 54], {
  g: 'walk',
  low: true,
  unit: '秒',
  dig: 1,
  free: true,
  tip: 'カートに さわると、うしろに つながる',
  hud: g => (g.list.length < 7 ? `${g.list.length}/7だい` : '入口へ！'),
  setup(g) {
    g.goal = [SU.x + 2, SU.z + 14];
    g.put(g.goal[0], g.goal[1] + 1, 0);
    cam.yaw = Math.PI;
    g.list = [];
    g.cs = [];
    for (let i = 0; i < 7; i++) {
      let x,
        z,
        n = 0;
      do {
        x = rr(SU.x - 15, SU.x + 36);
        z = rr(SU.z + 15.5, SU.z + 31);
        n++;
      } while (
        n < 40 &&
        (wallAt(x, H(x, z) + 0.5, z) || g.cs.some(c => Math.hypot(c.position.x - x, c.position.z - z) < 7))
      );
      const c = cart(g);
      c.position.set(x, H(x, z), z);
      c.rotation.y = rr(0, 6);
      g.cs.push(c);
      g.pin(x, z).userData.c = c;
    }
    g.tr = [];
    player.camDist = 6;
  },
  update(g, dt) {
    const p = player.pos;
    if (!g.tr.length || Math.hypot(g.tr[0][0] - p.x, g.tr[0][1] - p.z) > 0.25) {
      g.tr.unshift([p.x, p.z]);
      if (g.tr.length > 60) g.tr.pop();
    }
    for (const c of g.cs)
      if (!c.got && Math.hypot(c.position.x - p.x, c.position.z - p.z) < 1.5) {
        c.got = 1;
        g.list.push(c);
        const q = g.objs.find(o => o.userData.c === c);
        if (q) g.drop(q);
        g.pop(`${g.list.length}だい`, 'ok');
        sfx('can');
        if (g.list.length === 7) g.gp = g.pin(...g.goal, 0x50e080);
      }
    g.list.forEach((c, i) => {
      const q = g.tr[Math.min(g.tr.length - 1, 3 + i * 3)],
        r = g.tr[Math.min(g.tr.length - 1, 2 + i * 3)];
      if (!q) return;
      c.position.set(q[0], H(q[0], q[1]), q[1]);
      c.rotation.y = Math.atan2(r[0] - q[0], r[1] - q[1]) || 0;
    });
    player.run = 1 - g.list.length * 0.035;
    if (g.list.length === 7) {
      g.point(...g.goal);
      if (Math.hypot(p.x - g.goal[0], p.z - g.goal[1]) < 2.4) g.finish(g.t);
    } else {
      let b = null,
        d = 1e9;
      for (const c of g.cs)
        if (!c.got) {
          const q = Math.hypot(c.position.x - p.x, c.position.z - p.z);
          if (q < d) {
            d = q;
            b = c;
          }
        }
      g.point(b.position.x, b.position.z);
    }
    if (g.t > 120) g.finish(null);
  },
  clean() {
    player.run = 1;
  }
});
add(
  'load',
  SHO,
  '搬入口 ダンボールつみ',
  'はこが まん中に きたら おとす。',
  [14, 9, 5],
  stack({
    g: 'time',
    w: 1.1,
    h: 0.62,
    at: () => [SU.x + 21.5, SU.z - 13.6, Math.PI / 2],
    make: g => g.box(1.1, 0.6, 0.9, pick([0xc89860, 0xb88850, 0xd0a470])),
    scene(g) {
      const [x, z] = [SU.x + 21.5, SU.z - 13.6];
      g.put(x - 0.8, z + 1.7, 2.6);
      player.hold = 'carry';
    }
  })
);
/* ---------- レジうち：列に 宇宙人が ならんで、「地球」を 買おうと する ---------- */
function globe() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const q = c.getContext('2d'),
    L = [
      // だいたいの 大陸（経度・緯度の 円）
      [150, 34, 34, 16],
      [186, 40, 26, 18],
      [128, 62, 15, 20],
      [134, 78, 9, 14],
      [40, 34, 24, 14],
      [56, 46, 12, 8],
      [72, 78, 12, 20],
      [212, 88, 13, 8],
      [226, 46, 3, 6],
      [84, 14, 11, 7]
    ];
  q.fillStyle = '#2a74c8';
  q.fillRect(0, 0, 256, 128);
  q.fillStyle = '#58a04a';
  for (const [x, y, w, h] of L) {
    q.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU,
        r = 1 + 0.22 * Math.sin(a * 3 + x) + 0.12 * Math.sin(a * 7 + y);
      q.lineTo(x + Math.cos(a) * w * r, y + Math.sin(a) * h * r);
    }
    q.fill();
  }
  q.fillStyle = '#f6fbff';
  q.fillRect(0, 0, 256, 7);
  q.fillRect(0, 117, 256, 11);
  q.globalAlpha = 0.7;
  for (let i = 0; i < 26; i++) {
    q.beginPath();
    q.ellipse((i * 67) % 256, 16 + ((i * 41) % 96), 9 + (i % 5) * 3, 2 + (i % 3), 0.1, 0, TAU);
    q.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(),
    ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 28, 18),
      new THREE.MeshLambertMaterial({ map: t, emissive: 0x335577, emissiveIntensity: 0.55 })
    ),
    air = new THREE.Mesh(
      new THREE.SphereGeometry(0.235, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.2, depthWrite: false })
    ),
    moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 8),
      new THREE.MeshLambertMaterial({ color: 0xe8e4d4, emissive: 0x444444 })
    );
  ball.rotation.z = 0.4;
  g.add(ball, air, moon);
  g.ball = ball;
  g.moon = moon;
  return g;
}
const E_T = [
  [
    '「ワレワレハ、地球ヲ 1コ 買ウ。イクラダ？」',
    '売りものでは ありません',
    ['98円に なります', 'ふくろは いりますか？']
  ],
  ['「デハ、地球ヲ 半分ダケ。」', '量り売りは して いません', ['右と 左、どちらに します？', '半額シール はりますね']],
  ['「月デ 払ウ。オツリハ？」', '円で おねがいします', ['おつり、星 3こです', '一回ばらいで いいですか？']],
  [
    '「銀河ポイントカードハ、アル。」',
    'その カードは つかえません',
    ['きょうは 2倍デーです！', 'ポイント、つけて おきますね']
  ],
  ['「モット 上ノ 者ヲ 出セ。」', '店長も 売って いません', ['店長、58円です', 'どうぞ、おもちください']]
];
add(
  'regi',
  SHO,
  'レジうち',
  '合計は いくら？　へんな お客さんには、はっきり ことわる。',
  [13, 10, 6],
  quiz({
    g: 'pick',
    minus: -1,
    tq: 6,
    tmin: 3.2,
    unit: '人',
    setup(g) {
      const s = inRoom('super', 'reg');
      g.s = s;
      g.put(s.x + 0.1, s.z, -Math.PI / 2, 0);
      g.look(s.x - 0.1, 1.95, s.z + 2.75, s.x - 1.35, 1.12, s.z - 0.6);
      g.part = g.actor('part', s.x + 0.5, s.z - 2.6, 2.6, 'fold', 0);
      const P = shuffle(['kaimono', 'sanpo', 'machi', 'kantoku', 'sensei']).slice(0, 4);
      // 3人めに 宇宙人が しれっと ならんで いる
      g.line = [P[0], P[1], 0, P[2], P[3]].map((id, i) => {
        const [x, z] = this.at(g, i),
          n = id ? g.actor(id, x, z, 0, 'idle', 0) : this.alien(g, x, z);
        return { n, al: !id, i };
      });
      g.sp = globe();
      g.obj(g.sp, s.x - 1.1, 1.32, s.z + 0.05);
      g.sp.visible = false;
      g.eq = 0;
    },
    at: (g, i) => [g.s.x - 2.1 - (i ? 0.25 : 0), g.s.z - 0.1 - i * 1.05],
    alien(g, x, z) {
      const r = new Rig('alien');
      r.root.scale.setScalar(1.3);
      g.obj(r.root, x, 0, z);
      return { rig: r, pos: new THREE.Vector3(x, 0, z), face: 0, label: '宇宙人', pitch: 0.55, tall: 1.6, far: 60 };
    },
    gen(i, g) {
      // 前の 人が 帰って、列が 1つ すすむ
      if (i) {
        const o = g.line.shift();
        o.out = 0;
        (g.bye ||= []).push(o);
        g.line.push(o);
      }
      const al = g.line[0].al;
      g.al = al;
      g.sold = 0;
      g.sp.visible = al;
      if (al) {
        sfx('ufo', 0.5);
        nikki.fun('chikyu');
        const [q, a, x] = E_T[Math.min(g.eq++, E_T.length - 1)];
        return { q, a, x };
      }
      const M = [
          ['たまご', 98],
          ['とうふ', 58],
          ['ぎゅうにゅう', 180],
          ['すいか', 680],
          ['そうめん', 250],
          ['ラムネ', 120],
          ['なす', 130],
          ['アイス', 100],
          ['麦茶', 140],
          ['カレールウ', 210]
        ],
        [a, b] = shuffle(M),
        v = a[1] + b[1];
      const x = shuffle([v + 10, v - 10, v + 100, v - 20, v + 2, v + 30]).slice(0, 2);
      return { q: `${a[0]} ${a[1]}円 ＋ ${b[0]} ${b[1]}円`, a: v + '円', x: x.map(n => n + '円') };
    },
    good(g) {
      if (!g.al) return sfx('coin');
      say(g.line[0].n, pick(['……チッ。', 'マタ 来ル。', '地球ハ、ケチダ。', 'デハ、麦茶デ イイ。']), 1.4);
    },
    // 地球を 売って しまった
    bad(g) {
      if (!g.al) return;
      g.cool = 3;
      g.sold = 0.01;
      g.pop('地球を 売って しまった！', 'ng');
      sfx('alarm');
      sfx('ufo', 2);
      player.shake = 0.5;
      say(g.line[0].n, 'イイ 買イモノ デシタ。', 1.6);
      g.after(1.3, () => say(g.part, '返品！　返品でーす！！', 2, true));
      if (!g.told) {
        g.told = true;
        wrong('chikyu');
      }
    },
    update(g, dt, now) {
      const [ex, ez] = [g.s.x - 2.1, g.s.z + 3.4];
      g.line.forEach((o, i) => {
        const n = o.n,
          p = n.pos;
        let [x, z] = this.at(g, i),
          v = 0;
        if (o.out !== undefined) {
          // 買いものが おわった 人は、手前へ 歩いて 帰り、また 列の うしろに ならぶ
          [x, z] = [ex, ez];
          o.out += dt;
          if (p.z > ez - 0.2 || o.out > 2.4) {
            o.out = undefined;
            [x, z] = this.at(g, i + 1);
            p.set(x, 0, z);
          }
        }
        const dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz);
        if (d > 0.03) {
          v = Math.min(2.6, d / dt);
          p.x += (dx / d) * v * dt;
          p.z += (dz / d) * v * dt;
        }
        const f = d > 0.08 ? Math.atan2(dx, dz) : i ? 0 : Math.PI / 2;
        n.face += Math.atan2(Math.sin(f - n.face), Math.cos(f - n.face)) * (1 - Math.exp(-dt * 10));
        if (!o.al) {
          n.v = d > 0.08 ? v : 0;
          return;
        }
        v > 0.3 ? n.rig.walk(dt, v, 1) : n.rig.set((i ? POSE.idle : POSE.tele)(now), 9, dt);
        n.rig.apply();
        n.rig.root.position.copy(p);
        n.rig.root.rotation.y = n.face;
      });
      // 地球は ゆっくり 回り、月も 回って いる。売れると、宇宙人の 手もとへ とんで いく
      const e = g.sp,
        k = g.sold ? Math.min(1, (g.sold += dt) / 1.2) : 0;
      e.ball.rotation.y = now * 0.5;
      e.moon.position.set(Math.cos(now * 1.4) * 0.36, Math.sin(now * 1.4) * 0.1, Math.sin(now * 1.4) * 0.36);
      e.position.set(g.s.x - 1.1 - k * 0.7, 1.32 + Math.sin(k * 3) * 0.4 + Math.sin(now * 2) * 0.02, g.s.z + 0.05);
      e.scale.setScalar(g.sold > 2.2 ? Math.max(0.01, 1 - (g.sold - 2.2) * 3) : 1);
    }
  })
);
add('sale', SHO, 'たまごの タイムセール', 'たまごを 右へ、ぐいっ ぐいっと ひっぱれ！', [5, 4, 2], {
  unit: 'パック',
  // 自分の ほう（右）へ ぐいっ。さわって いれば ふんばれる
  pad: stroke(
    (g, d) => {
      if (d < 0 || g.rest > 0) return;
      g.k += 0.23;
      g.tug = 0.18;
      sfx('swish');
    },
    { min: 0.13, g: 'tug' }
  ),
  setup(g) {
    const s = inRoom('super', 'sale');
    g.s = s;
    g.put(s.x - 1.05, s.z + 0.2, Math.PI / 2, 0);
    g.n = g.actor('kaimono', s.x + 1.05, s.z + 0.2, -Math.PI / 2, 'pull', 0);
    g.egg = g.box(0.5, 0.16, 0.26, 0xfaf4e6, s.x, 1.05, s.z + 0.2);
    g.k = 0;
    g.rest = 0;
    g.look(s.x + 0.9, 1.8, s.z - 3.4, s.x, 0.95, s.z);
    player.pose = 'pull';
  },
  update(g, dt, now) {
    player.pose = 'pull';
    if (g.rest > 0) {
      g.rest -= dt;
      if (g.rest <= 0) {
        g.k = g.rt = 0;
        g.pop(`${g.score + 1}パック目！`);
      }
      return;
    }
    g.k -=
      (0.34 + g.score * 0.075) *
      dt *
      (1 + 0.3 * Math.sin(now * 3)) *
      (fingers() ? 0.8 : 1.15) *
      (1 + (g.rt = (g.rt || 0) + dt) * 0.03);
    // あいても、ときどき ぐいっと くる
    g.yk = (g.yk ?? 2) - dt;
    if (g.yk < 0) {
      g.yk = rr(1.6, 2.8);
      g.k -= 0.16;
      g.pop('ぐいっ！', 'ng');
      player.shake = 0.1;
    }
    g.tug = Math.max(0, (g.tug || 0) - dt);
    player.tilt = -0.25 * (g.tug / 0.18);
    const x = g.s.x - g.k * 0.8;
    g.egg.position.set(x, 1.05 + Math.sin(now * 20) * 0.01, g.s.z + 0.2);
    g.put(x - 1.05, g.s.z + 0.2, Math.PI / 2, 0);
    g.n.pos.x = x + 1.05;
    if (g.k >= 1) {
      g.add(1, 'とった！', 'ok');
      sfx('ok');
      g.rest = 1;
      if (g.score >= 5) g.finish(5);
    } else if (g.k <= -1) g.finish(g.score);
  },
  hud: g => `${g.score}パック`
});
add(
  'stamp',
  SHO,
  '役場の はんこ',
  'ぜんぶ ○なら「はんこ」。×が あれば「もどす」。',
  [24, 18, 11],
  quiz({
    g: 'pick',
    sec: 25,
    tq: 3.2,
    tmin: 1.4,
    unit: 'まい',
    keep: 1,
    minus: -1,
    setup(g) {
      const s = inRoom('hall', 'stamp');
      g.put(s.x, s.z, Math.PI, 0);
      g.look(s.x + 1.5, 1.95, s.z + 2, s.x - 0.2, 1.15, s.z - 1.6);
    },
    gen() {
      const ok = Math.random() < 0.5,
        r = ok ? ['○', '○', '○'] : shuffle(['×', pick(['○', '×']), '○']);
      return {
        q: `『${pick(['巨人 来訪届', '宇宙人 滞在許可', '虫とり あみ登録', '犬の 名まえ変更', '空き家 つかい道', '怪獣 足あと 調査', '夏まつり 出店', '隕石 ひろいもの'])}』　名まえ ${r[0]}　日づけ ${r[1]}　りゆう ${r[2]}`,
        a: ok ? 'はんこ' : 'もどす',
        x: [ok ? 'もどす' : 'はんこ']
      };
    },
    good(g) {
      if (g.opts[g.ans] === 'はんこ') {
        sfx('stamp');
        player.atk = { s: 'c', t: 0, T: 0.25 };
      } else sfx('page');
    }
  })
);
const ITEM = ['おにぎり', 'ラムネ', 'アイス', 'からあげ', 'あんぱん', '麦茶', 'おでん', 'でんち'];
add('order', SHO, 'コンビニ 注文おぼえ', '注文の じゅんばんを おぼえて わたそう。', [7, 5, 3], {
  g: 'pick',
  unit: '人',
  btn: '',
  setup(g) {
    const s = inRoom('conbini', 'work');
    g.put(s.x, s.z, -Math.PI / 2, 0);
    g.look(s.x + 1.9, 2.1, s.z + 1.9, s.x - 2, 1.1, s.z);
    g.c = g.actor(pick(['yuta', 'machi', 'kaimono']), s.x - 1.9, s.z, Math.PI / 2, 'talk', 0);
    g.actor('ten', s.x + 0.2, s.z - 2.2, 0.4, 'fold', 0);
  },
  start(g) {
    this.next(g);
  },
  next(g) {
    const n = Math.min(9, 2 + g.score);
    g.three = shuffle(ITEM).slice(0, g.score > 1 ? 4 : 3);
    g.seq = Array.from({ length: n }, () => pick(g.three));
    g.j = 0;
    g.noAsk();
    g.pop('');
    g.seq.forEach((w, i) =>
      g.after(0.35 + i * 0.58, () => {
        g.pop(w, 'yo');
        sfx('blip', 1.2, 2);
      })
    );
    g.after(0.5 + n * 0.58, () => {
      g.pop('どうぞ！');
      g.ask(`じゅんばんに わたそう（${n}こ）`, g.three, i => {
        if (g.three[i] === g.seq[g.j]) {
          g.j++;
          sfx('ok');
          g.pop('○'.repeat(g.j), 'ok');
          if (g.j === g.seq.length) {
            g.noAsk();
            g.add(1, 'ありがとう！', 'ok');
            sfx('yen');
            if (g.score >= 8) g.finish(8);
            else g.after(0.8, () => this.next(g));
          }
        } else {
          sfx('ng');
          g.finish(g.score);
          g.pop(`「${g.seq[g.j]}」でした`, 'ng');
        }
      });
    });
  }
});

/* ================= 駅と町 ================= */
add(
  'kippu',
  EKI,
  '改札 きっぷ切り',
  '● は おして 切る。➔ は 横に はらって 通す。',
  [92, 78, 58],
  beat({
    go: '',
    notes() {
      const L = [];
      let t = 0;
      for (let i = 0; i < 30; i++) {
        t += pick(i < 10 ? [0.75, 0.9] : [0.42, 0.6, 0.75, 0.5]);
        L.push([t, Math.random() < 0.34 ? 2 : 1]);
      }
      return L;
    },
    // さわって すぐ はなす＝切る　横に はらう＝通す
    pad: {
      g: 'time',
      down(g, p) {
        p.tt = g.t;
      },
      move(g, p) {
        if (!p.done && Math.abs(p.dx) > 0.08) {
          p.done = true;
          good();
          GAMES.kippu.act(g, 2, undefined, p.tt);
        }
      },
      up(g, p) {
        if (!p.done) GAMES.kippu.act(g, 1, undefined, p.tt);
      },
      key: g => GAMES.kippu.act(g, 1)
    },
    setup(g) {
      const s = inRoom('station', 'gate');
      g.put(s.x, s.z, Math.PI / 2, 0);
      g.look(s.x - 1.6, 2, s.z + 2.3, s.x + 1, 1.1, s.z);
      g.n = ['kaimono', 'yuta', 'sanpo'].map((id, i) => {
        const n = g.actor(id, s.x + 1.7, s.z - 3 - i * 2.2, 0, 'idle', 0);
        return n;
      });
      g.s = s;
    },
    hit(g, q, n) {
      if (q > 0) {
        sfx(n?.k === 2 ? 'swish' : 'can');
        player.atk = { s: 'a', t: 0, T: 0.2 };
      }
    },
    update(g, dt) {
      for (const n of g.n) {
        n.pos.z += 1.5 * dt;
        n.v = 1.5;
        if (n.pos.z > g.s.z + 3.2) n.pos.z = g.s.z - 3.3;
      }
    }
  })
);
add('race', EKI, '電車と きょうそう', '指を くるくる まわして ペダルを こげ！', [12.3, 13.8, 17], {
  low: true,
  unit: '秒',
  dig: 2,
  pad: spin((g, a) => {
    g.v += a * 0.78 * (1 - g.v / 13.5);
  }),
  line: [
    [-5, 76],
    [39, 83],
    [74, 87],
    [96, 90]
  ],
  hud: g => `${Math.max(0, g.L - g.d).toFixed(0)}m`,
  setup(g) {
    g.seg = [];
    let L = 0;
    for (let i = 1; i < this.line.length; i++) {
      const [a, b] = [this.line[i - 1], this.line[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      g.seg.push([a, b, L, l]);
      L += l;
    }
    g.L = L;
    g.d = 0;
    g.v = 0;
    g.b0 = [props.bike.position.clone(), props.bike.rotation.y];
    player.bike = true;
    this.at(g);
    train.st = 'race';
    train.dir = 1;
    train.v = 0;
    train.x = -24;
    for (const s of [-1, 1]) {
      const [x, z] = this.line[3];
      g.box(0.08, 2.6, 0.08, 0xd03020, x, H(x, z) + 1.3, z + s * 2.2);
    }
  },
  at(g) {
    const s = g.seg.find(q => g.d <= q[2] + q[3]) || g.seg[2],
      k = (g.d - s[2]) / s[3],
      x = lerp(s[0][0], s[1][0], k),
      z = lerp(s[0][1], s[1][1], k),
      f = Math.atan2(s[1][0] - s[0][0], s[1][1] - s[0][1]);
    g.put(x, z, f);
    player.auto = g.v;
    g.look(x - 7.4, player.pos.y + 2.5, z + 3.4, x + 5, player.pos.y + 1.2, z - 3.6);
  },
  idle(g) {
    this.at(g);
  },
  update(g, dt) {
    g.v -= g.v * 0.34 * dt;
    g.d = Math.min(g.L, g.d + g.v * dt);
    this.at(g);
    train.v = Math.min(21, train.v + 1.5 * dt);
    train.x += train.v * dt;
    if (g.d >= g.L) {
      const win = train.x + 27 < this.line[3][0] + 4;
      g.finish(g.t);
      g.pop(win ? '電車に 勝った！' : 'ゴール！', 'ok');
      sfx('bikebell');
    }
  },
  clean(g) {
    if (train.st === 'race') train.st = 'go';
    player.bike = false;
    if (g.b0) {
      props.bike.position.copy(g.b0[0]);
      props.bike.rotation.set(0, g.b0[1], 0);
    }
  }
});
const MEL = [
  784, 988, 1175, 1568, 1175, 988, 784, 880, 1047, 1319, 1760, 1319, 1047, 880, 988, 1175, 1480, 1976, 1480, 1175, 1568,
  1175, 988, 784
];
add(
  'hassha',
  EKI,
  '発車メロディー',
  '音の 色と おなじ ボタンを、丸に きたら おす。',
  [93, 80, 60],
  beat({
    go: '',
    mark: '♪',
    notes: () => {
      let t = 0;
      return MEL.map((f, i) => {
        const r = [t, 1, f, f < 1000 ? 0 : f < 1300 ? 1 : 2]; // 低い・まん中・高い
        t += i % 8 === 7 ? 0.9 : i % 4 === 3 ? 0.6 : 0.36;
        return r;
      });
    },
    pad: keys(3, (g, k) => GAMES.hassha.act(g, 1, k)),
    setup(g) {
      const [x, z] = props.platform.L(13, -0.4);
      g.put(x, z, props.ry0, props.platform.y);
      const [a, b] = props.platform.L(16.4, 2.1),
        [c, d] = props.platform.L(9, -2.6);
      g.look(a, props.platform.y + 2, b, c, props.platform.y + 1, d);
      if (train.st === 'away') train.t = Math.min(train.t, 1);
    },
    hit(g, q, n) {
      if (q > 0) {
        sfx('note', n.x);
        player.pose = 'aim';
      } else if (n) sfx('ng');
    },
    clean: () => {
      player.pose = null;
    }
  })
);
add(
  'news',
  EKI,
  '朝刊くばり',
  'しるしの 家の まえを 自転車で 通ろう。',
  [48, 62, 88],
  route({
    g: 'walk',
    r: 7,
    tip: 'しるしの 家の まえを とおろう',
    pts(g) {
      const L = HOUSES.filter(h => h.x < -50 && h.x > -185 && h.z > -52 && h.z < 12),
        o = shuffle(L).slice(0, 9),
        out = [];
      let c = [-78, 11];
      while (out.length < 8) {
        o.sort((a, b) => Math.hypot(a.x - c[0], a.z - c[1]) - Math.hypot(b.x - c[0], b.z - c[1]));
        const h = o.shift();
        out.push((c = [h.x, h.z + (h.d || 8) / 2 + 1.8]));
      }
      return out;
    },
    setup(g) {
      g.b0 = [props.bike.position.clone(), props.bike.rotation.y];
      g.put(-78, 12.6, -Math.PI / 2);
      cam.yaw = Math.PI / 2;
      cam.pitch = 0.2;
      player.bike = true;
    },
    got(g, x, z) {
      const b = g.box(0.34, 0.05, 0.24, 0xf0f0ea, player.pos.x, player.pos.y + 1.2, player.pos.z);
      b.userData.f = { k: 0, a: [player.pos.x, player.pos.y + 1.2, player.pos.z], b: [x, H(x, z) + 0.1, z] };
      sfx('swish');
    },
    update(g, dt) {
      for (const o of g.objs) {
        const f = o.userData.f;
        if (!f || f.k >= 1) continue;
        f.k = Math.min(1, f.k + dt * 1.7);
        o.position.set(
          lerp(f.a[0], f.b[0], f.k),
          lerp(f.a[1], f.b[1], f.k) + Math.sin(f.k * Math.PI) * 1.4,
          lerp(f.a[2], f.b[2], f.k)
        );
        o.rotation.y += dt * 14;
      }
    },
    clean(g) {
      player.bike = false;
      if (g.b0) {
        props.bike.position.copy(g.b0[0]);
        props.bike.rotation.set(0, g.b0[1], 0);
      }
    }
  })
);
export const AKIYA = { x: -73, z: 29.4 };
add('kimo', EKI, '空き家の きもだめし', 'おして すすむ。おばけが こっちを むいたら はなす！', [15.5, 21, 32], {
  g: 'hold',
  bgm: 'horror',
  ...freeze({
    dist: 18,
    words: 'ひゅう……　どろどろ……',
    caught: 'み　て　る',
    pitch: 0.5,
    path: [-88, 23.4, -74.4, 29.4],
    setup(g) {
      g.n = g.model('yurei', -73, H(-73, 29) + 0.1, 29.3, 0, 1);
      g.n.rotation.y = 1.2;
      g.L = new THREE.PointLight(0x6a80ff, 40, 16, 1.6);
      g.obj(g.L, -74, H(-73, 29) + 2.4, 28);
      g.sec = time.sec;
      time.set(21);
    },
    clean(g) {
      if (g.sec !== undefined) time.sec = g.sec;
      g.sec = undefined;
    },
    turn(g, k, dt) {
      const w = k ? -1.2 : 1.9;
      g.n.rotation.y +=
        Math.atan2(Math.sin(w - g.n.rotation.y), Math.cos(w - g.n.rotation.y)) * (1 - Math.exp(-dt * 9));
      g.n.position.y = H(-73, 29) + 0.35 + Math.sin(g.t * 2) * 0.15;
    },
    update(g) {
      const p = player.pos;
      g.look(p.x - 2.9, p.y + 1.7, p.z - 1.6, p.x + 4, p.y + 0.9, p.z + 1.9, 44);
      if (Math.random() < 0.2)
        spark(-73 + rr(-2, 2), p.y + rr(0.3, 2), 29 + rr(-1, 1), 0, 0.5, 0, 0x6a90ff, 1, 0.14, -0.5);
    }
  })
});
add(
  'bell2',
  EKI,
  '半鐘 れんしゅう',
  '丸に きたら、下へ ふりおろして カン！',
  [93, 80, 60],
  beat({
    go: '',
    pad: flick(g => GAMES.bell2.act(g), { dir: 'down' }),
    mark: '🔔',
    notes: () => {
      const L = [];
      let t = 0;
      for (let b = 0; b < 9; b++) {
        for (let i = 0; i < (b > 5 ? 4 : 3); i++) {
          L.push([t]);
          t += b > 5 ? 0.34 : 0.44;
        }
        t += 0.5;
      }
      return L;
    },
    setup(g) {
      const x = PZ.x + 3.5,
        z = PZ.z - 3.1;
      g.put(x, z, Math.PI);
      g.look(x + 2.6, H(x, z) + 1.5, z + 3, x - 0.3, H(x, z) + 2, z - 2);
    },
    hit(g, q) {
      if (q > 0) {
        sfx('note', 880);
        player.pose = 'cheer';
      }
    },
    clean: () => {
      player.pose = null;
    }
  })
);
const mkCat = (g, c) => {
  const q = new THREE.Group(),
    e = (sx, sy, sz, x, y, z, k = c) => {
      const b = g.ball(1, k);
      g.objs.pop();
      b.scale.set(sx, sy, sz);
      b.position.set(x, y, z);
      q.add(b);
    };
  e(0.13, 0.13, 0.24, 0, 0.2, 0);
  e(0.11, 0.1, 0.1, 0, 0.36, 0.22);
  for (const s of [-1, 1]) {
    e(0.03, 0.05, 0.02, s * 0.065, 0.46, 0.2);
    e(0.035, 0.1, 0.035, s * 0.07, 0.09, 0.14);
    e(0.035, 0.1, 0.035, s * 0.07, 0.09, -0.14);
    e(0.014, 0.018, 0.01, s * 0.04, 0.375, 0.315, 0x203010);
  }
  e(0.03, 0.03, 0.2, 0.05, 0.3, -0.34);
  return g.obj(q);
};
add('cat', EKI, 'まいごの ネコさがし', '鳴き声の するほうへ。3びき いるよ。', [45, 70, 105], {
  g: 'walk',
  low: true,
  unit: '秒',
  dig: 1,
  free: true,
  hud: g => `${g.n}/3ひき　${g.w || ''}`,
  setup(g) {
    g.n = 0;
    g.mt = 1;
    g.cs = [];
    const S = shuffle([
      [-60, -20],
      [-48, -2],
      [-63, 26],
      [-90, -46],
      [-113, -37],
      [-133, -4],
      [-117, 18],
      [-99, 24],
      [-54, 20],
      [-102, -38],
      [-95, 2.5],
      [-67, -37]
    ]);
    for (const [x0, z0] of S) {
      if (g.cs.length > 2) break;
      let x = x0,
        z = z0;
      if (wallAt(x, H(x, z) + 0.3, z)) continue;
      const c = mkCat(g, [0xe8a050, 0x303030, 0xf0ece4][g.cs.length]);
      c.scale.setScalar(1.35);
      c.position.set(x, H(x, z), z);
      c.rotation.y = rr(0, 6);
      g.cs.push(c);
    }
    g.put(-76, 11, Math.PI);
    cam.yaw = 0;
  },
  update(g, dt, now) {
    const p = player.pos;
    let b = null,
      d = 1e9;
    for (const c of g.cs) {
      c.rotation.z = Math.sin(now * 2) * 0.03;
      if (c.got) continue;
      const q = Math.hypot(c.position.x - p.x, c.position.z - p.z);
      if (q < d) {
        d = q;
        b = c;
      }
    }
    g.w = d < 8 ? 'すぐそこ！' : d < 18 ? 'ちかい！' : d < 36 ? 'なんとなく 気配…' : 'とおい…';
    g.mt -= dt;
    if (g.mt < 0 && d < 45) {
      g.mt = clamp(d / 9, 0.9, 4.5);
      sfx('cat');
      ring(b.position.x, b.position.z, d < 18 ? 1.2 : 0.01, b.position.y + 0.05);
    }
    if (d < 3.4 && !b.ran) {
      b.ran = 1;
      const [nx, nz] = [0, 1, 2, 3, 4, 5, 6, 7]
        .map(i => {
          const a = Math.atan2(b.position.x - p.x, b.position.z - p.z) + (i - 3.5) * 0.5;
          return [b.position.x + Math.sin(a) * 9, b.position.z + Math.cos(a) * 9];
        })
        .filter(([x, z]) => {
          for (let k = 0.2; k <= 1; k += 0.2) {
            const X = lerp(b.position.x, x, k),
              Z = lerp(b.position.z, z, k);
            if (wallAt(X, H(X, Z) + 0.3, Z)) return false;
          }
          return true;
        })
        .sort(() => Math.random() - 0.5)[0] || [b.position.x, b.position.z];
      b.to = [nx, nz];
      g.pop('にげた！', 'ng');
      sfx('cat');
    }
    for (const c of g.cs)
      if (c.to) {
        const dx = c.to[0] - c.position.x,
          dz = c.to[1] - c.position.z,
          l = Math.hypot(dx, dz);
        if (l < 0.15) c.to = null;
        else {
          const k = Math.min(1, (6.5 * dt) / l);
          c.position.x += dx * k;
          c.position.z += dz * k;
          c.position.y = H(c.position.x, c.position.z) + Math.abs(Math.sin(now * 16)) * 0.12;
          c.rotation.y = Math.atan2(dx, dz);
        }
      }
    if (d < 1.5 && !b.to) {
      b.got = 1;
      g.n++;
      g.pop('みつけた！', 'ok');
      sfx('caught');
      conf(b.position.x, b.position.y + 0.5, b.position.z, 12);
      if (g.n >= g.cs.length) g.finish(g.t);
    }
    if (g.t > 150) g.finish(null);
  }
});
add('bat', EKI, 'バッティング', 'ボールが 来たら、横へ すばやく はらって 打つ。', [6, 4, 2], {
  unit: '本',
  // よこに はらって スイング。速いほど とぶ。上むきなら 高く 上がる
  pad: flick((g, f) => GAMES.bat.act(g, f), { dir: 'side', any: true, min: 1.4 }),
  hud: g => `${Math.min(10, g.i + 1)}球目　${g.score}本`,
  setup(g) {
    const B = props.home,
      y = (g.y = H(B.x, B.z));
    g.B = B;
    g.put(B.x + 0.5, B.z - 1, -Math.PI / 2 - 0.78 + Math.PI / 2);
    player.face = -2.36 + 1.2;
    g.P = [B.x - 10.5, B.z - 10.5];
    g.m = g.actor('kantoku', ...g.P, 0.785, 'idle');
    g.b = g.ball(0.075, 0xffffff, g.P[0], y + 1.4, g.P[1]);
    g.b.visible = false;
    g.i = 0;
    g.ps = 'wait';
    g.u = 0;
    player.hold = 'bat';
    g.look(B.x + 2.5, y + 2, B.z + 3.6, B.x - 6, y + 1, B.z - 7);
    g.T = 0.8;
  },
  act(g, f) {
    if (g.sw > 0) return;
    g.sw = 0.45;
    swingBat('b');
    player.face = -2.36 + 1.2;
    sfx('swish');
    if (g.ps !== 'fly' || g.hit) return;
    const e = (g.u - 0.93) * g.T;
    g.e = e;
    if (Math.abs(e) < 0.1) {
      g.hit = true;
      const q = Math.abs(e) * 0.95 + clamp((3.4 - f.v) / 3) * 0.045 + (f.vy > f.v * 0.5 ? 0.04 : 0);
      g.ps = 'hit';
      g.h = {
        t: 0,
        d: q < 0.037 ? rr(66, 96) : q < 0.068 ? rr(34, 56) : rr(8, 24),
        a: -2.356 + e * 7,
        q,
        y: q < 0.037 ? 26 : q < 0.068 ? 9 : 4
      };
      sfx(q < 0.037 ? 'homerun' : 'bighit');
      player.shake = 0.2;
    }
  },
  update(g, dt) {
    g.sw = Math.max(0, (g.sw || 0) - dt);
    if (!g.sw) player.face = -2.36 + 1.2;
    g.u += dt / (g.ps === 'fly' ? g.T : 1);
    const [px, pz] = g.P,
      B = g.B,
      b = g.b;
    if (g.ps === 'wait') {
      g.m.pose = g.u > 0.5 ? 'toss' : 'idle';
      if (g.u > 1.2) {
        g.ps = 'fly';
        g.u = 0;
        g.hit = false;
        g.cv = rr(-0.25, 0.25);
        g.T = g.i < 2 ? 0.9 : pick([0.55, 0.68, 1.2, 0.62, 0.8]);
        b.visible = true;
        sfx('hop');
      }
    } else if (g.ps === 'fly') {
      const k = g.u;
      b.position.set(
        lerp(px, B.x, k),
        g.y + lerp(1.7, 0.95, k) + Math.sin(k * Math.PI) * (g.T > 1 ? 1.1 : 0.25),
        lerp(pz, B.z, k) + Math.sin(k * 3) * g.cv
      );
      if (k > 1.25) {
        g.pop('空ぶり！', 'ng');
        sfx('land');
        this.nx(g);
      }
    } else {
      const h = g.h;
      h.t += dt / (h.y > 20 ? 2.3 : 1.2);
      const k = h.t;
      b.position.set(
        B.x + Math.sin(h.a) * h.d * k,
        g.y + 1 + Math.max(-0.9, 4 * h.y * k * (1 - k) - k),
        B.z + Math.cos(h.a) * h.d * k
      );
      spark(b.position.x, b.position.y, b.position.z, 0, 0, 0, 0xffffff, 0.5, 0.12, 0);
      if (h.y > 20) g.look(B.x + 3.4, g.y + 2.2, B.z + 4.2, b.position.x, b.position.y, b.position.z);
      if (k >= 1) {
        if (h.q < 0.037) {
          g.add(1, `ホームラン！ ${Math.round(h.d)}m`, 'ok');
          sfx('ok');
        } else g.pop(h.q < 0.068 ? 'ヒット！' : 'ゴロ……', '');
        g.look(B.x + 2.5, g.y + 2, B.z + 3.6, B.x - 6, g.y + 1, B.z - 7);
        this.nx(g);
      }
    }
  },
  nx(g) {
    g.b.visible = false;
    g.ps = 'wait';
    g.u = 0;
    if (++g.i >= 10) g.finish(g.score);
  },
  clean() {
    player.hold = 'net';
  }
});
add(
  'drive',
  EKI,
  '町内 タイムアタック',
  '車で しるしを まわって もどってこよう。',
  [58, 72, 98],
  route({
    g: 'walk',
    color: 0x50c8ff,
    r: 8,
    limit: 220,
    tip: '↑で 走る、←→で まがる',
    pts: () => [
      [60, 85.5],
      [-5, 78],
      [-4, 36],
      [4, -9],
      [59, -11.5],
      [106, -14],
      [106.5, 11],
      [102, 51],
      [67, 51],
      [20, 45],
      [-4, 43],
      [-6, 76],
      [39, 83],
      [102, 91]
    ],
    setup(g) {
      if (train.st === 'away') train.t = Math.max(train.t, 40);
      g.old = mine.c ? [mine.c.kind, mine.c.g.position.x, mine.c.g.position.z, mine.c.a] : null;
      putCar(g.old ? g.old[0] : 'keitora', 104, 91.6, -1.62, !g.old);
      ride();
      cam.yaw = -1.62 + Math.PI;
      cam.pitch = 0.2;
    },
    clean(g) {
      if (player.car) getOff();
      if (g.old !== undefined) {
        g.old ? putCar(...g.old) : putCar(null);
      }
      g.old = undefined;
    }
  })
);

/* ================= 川と田んぼ ================= */
add('dive', INA, '赤い橋の 飛びこみ', 'おすと 丸まって まわる。はなして まっすぐ 入ろう。', [420, 320, 200], {
  rv: 2,
  // おして いる あいだ 丸まって まわる。はなすと のびる
  pad: hold(
    g => {
      g.tk = 1;
      if (g.ps === 'air') sfx('swish');
    },
    g => {
      g.tk = 0;
    }
  ),
  setup(g) {
    const c = Math.cos(BRIDGE.ry),
      s = Math.sin(BRIDGE.ry);
    g.n = [s, c];
    const x = BRIDGE.x - c * 1 + s * 2.6,
      z = BRIDGE.z + s * 1 + c * 2.6;
    g.o = [x, z];
    g.wy = waterAt(x + s * 4, z + c * 4);
    g.put(x, z, Math.atan2(s, c), BRIDGE.y + 1.05);
    g.r = 0;
    g.w = 0;
    g.tk = 0;
    g.ps = 'air';
    g.look(x + s * 9 + c * 6, g.wy + 2.6, z + c * 9 - s * 6, x + s * 2, g.wy + 3.6, z + c * 2);
  },
  start(g) {
    g.u = 0;
    sfx('hop');
  },
  update(g, dt) {
    const T = 2.5,
      [s, c] = g.n;
    if (g.ps === 'air') {
      g.u += dt;
      const k = g.u / T,
        x = g.o[0] + s * 5.5 * k,
        z = g.o[1] + c * 5.5 * k,
        y0 = BRIDGE.y + 1.05,
        y = lerp(y0, g.wy, k) + 4 * 4.6 * k * (1 - k);
      g.w += ((g.tk ? 12 : 1.1) - g.w) * (1 - Math.exp(-dt * (g.tk ? 3.4 : 6)));
      g.r += g.w * dt;
      g.put(x, z, Math.atan2(s, c), y - 0.2);
      player.pose = g.tk ? 'ball' : 'dive';
      player.tilt = g.r;
      player.lift = 0;
      g.look(x + s * 5 + c * 6, lerp(y, g.wy, 0.5) + 2, z + c * 5 - s * 6, x, y + 0.4, z);
      if (k >= 1) {
        g.ps = 'in';
        const turns = g.r / TAU,
          off = Math.abs(turns * 2 - Math.round(turns * 2)) * 180,
          n = Math.floor(turns + 0.04) + (Math.abs((turns % 1) - 0.5) < 0.2 ? 0.5 : 0),
          neat = Math.round(Math.max(0, 150 - off * 3.4));
        g.score = (Math.round(turns * 100) * (neat > 20 ? 1 : 0.6) + neat) | 0;
        splash(x, z, 3 - neat / 75, g.wy);
        sfx(neat > 90 ? 'splash' : 'bigsplash');
        player.pos.y = g.wy - 1.6;
        player.hide = true;
        g.pop(
          `${turns.toFixed(1)}回転　${neat > 120 ? 'しぶきゼロ！' : neat > 60 ? 'きれい！' : 'ばしゃーん'}`,
          neat > 60 ? 'ok' : ''
        );
        g.u = 0;
      }
    } else {
      g.u += dt;
      if (g.u > 1.2) g.finish(g.score);
    }
  },
  hud: g => `${((g.r || 0) / TAU).toFixed(1)}回転`,
  clean() {
    player.hide = false;
    player.pose = null;
  }
});
add(
  'tractor',
  INA,
  'トラクター はたおこし',
  'しるしを まわって、畑を ぜんぶ たがやそう。',
  [23, 30, 44],
  route({
    g: 'walk',
    r: 2.8,
    color: 0x80e060,
    limit: 110,
    tip: 'ゆっくり 大きく まがろう',
    pts() {
      const x = -36,
        z = 149,
        L = [];
      for (let i = 0; i < 5; i++) {
        const q = -10 + i * 5;
        L.push(i % 2 ? [x + 13, z + q] : [x - 13, z + q], i % 2 ? [x - 13, z + q] : [x + 13, z + q]);
      }
      return L;
    },
    setup(g) {
      g.old = mine.c ? [mine.c.kind, mine.c.g.position.x, mine.c.g.position.z, mine.c.a] : null;
      putCar('tractor', -56, 139, Math.PI / 2, true);
      ride();
      cam.yaw = Math.PI * 1.5;
      cam.pitch = 0.3;
      g.tr = 0;
    },
    update(g, dt) {
      const p = player.pos;
      g.tr += player.speed * dt;
      if (g.tr > 1.1) {
        g.tr = 0;
        const m = g.box(1.8, 0.05, 1.2, 0x5a4030, p.x, H(p.x, p.z) + 0.05, p.z);
        m.rotation.y = player.face;
        m.castShadow = false;
        puff(p.x, p.y + 0.2, p.z, 0.8, 0.8, 0x8a6a4a);
      }
    },
    clean(g) {
      if (player.car) getOff();
      if (g.old !== undefined) {
        g.old ? putCar(...g.old) : putCar(null);
      }
      g.old = undefined;
    }
  })
);
const SOKO = W(1540, 888);
add(
  'soko',
  INA,
  '倉庫の 米だわらつみ',
  'たわらを つかんで 持ち上げ、上で はなす。',
  [12, 8, 5],
  stack({
    drag: true,
    rv: 2,
    sec: 30,
    w: 1.25,
    h: 0.58,
    at: () => [SOKO[0] - 12, SOKO[1] + 3, -0.3],
    // 指で つかんで 上へ。はなすと 落ちる
    pad: drag(
      (g, p) => {
        if (g.fall) return;
        const s = (g.eyeD || 7) * 0.84;
        g.grab = { u: -2.3 + p.dx * s * g.ud, y: -p.dy * s * 1.15 };
      },
      (g, p) => {
        if (!p) g.grab = { u: (g.u = g.cx + rr(-0.5, 0.5)), y: (g.hy = g.top + 0.3) };
        GAMES.soko.let_(g);
      }
    ),
    make: g => {
      const m = g.box(1.25, 0.56, 0.8, 0xd8b868);
      return m;
    },
    scene(g) {
      g.put(SOKO[0] - 11, SOKO[1] + 5, -2);
      player.hold = 'carry';
    }
  })
);
add('mushi', INA, '虫とり大会', '虫に そっと 近づいて、あみを ふる。', [30, 20, 10], {
  g: 'walk',
  sec: 90,
  unit: 'てん',
  free: true,
  net: true,
  btn: 'あみをふる',
  tip: 'そうっと 近づいて「あみ」',
  setup(g) {
    player.hold = 'net';
    g.score = 0;
  },
  stay: true
});
add('pump', INA, '井戸くみ', 'ポンプを 上、下、上、下。大きく うごかそう。', [40, 32, 20], {
  sec: 10,
  unit: 'はい',
  rv: 2,
  pad: {
    ...stroke(
      (g, d) => {
        if (d < 0) return;
        g.score++;
        g.pow = 1;
        props.pumpT = 0.5;
        sfx('pump');
      },
      { axis: 'y', min: 0.15 }
    )
  },
  setup(g) {
    const x = BB.x - 10,
      z = BB.z + 0.5 - 4 + 4.3;
    g.pow = 0;
    g.put(x, z + 0.9, Math.PI);
    const y = H(x, z + 2);
    g.look(x + 2.2, y + 1.6, z + 2.2, x - 0.2, y + 0.9, z - 0.2);
    player.pose = 'push';
    g.bk = g.box(0.5, 0.42, 0.5, 0xb08050, x, y + 0.22, z - 0.45);
  },
  update(g, dt) {
    player.pose = 'push';
    g.pow = Math.max(0, g.pow - dt * 2.4);
    props.pump.rotation.x += (g.pow * 0.7 - props.pump.rotation.x) * (1 - Math.exp(-dt * 18));
    if (g.pow > 0.1)
      for (let i = 0; i < 3; i++)
        spark(
          BB.x - 10 + rr(-0.03, 0.03),
          props.baa.g + 0.8,
          BB.z + 0.3,
          rr(-0.1, 0.1),
          -0.4,
          0.05,
          0xa8c8d4,
          0.35,
          0.07
        );
  }
});

/* ================= うちの中 ================= */
const CLR = (a, b, k) => a.clone().lerp(b, clamp(k)),
  WHITE = [new THREE.Color(0xc8d0c0), new THREE.Color(0xfffdf4), new THREE.Color(0x3a2818)],
  EDGE = [new THREE.Color(0xe8ecd8), new THREE.Color(0xd89030), new THREE.Color(0x1c1410)];
add('egg', UCH, 'めだまやき 名人', 'ふちが きつね色に なったら、上へ はらって お皿へ。', [440, 360, 250], {
  pad: flick(g => GAMES.egg.toss(g), { dir: 'up' }),
  hud: g => `${Math.min(5, g.i + 1)}/5　${Math.round(g.score)}点`,
  setup(g) {
    const s = (g.s = inRoom('home', 'kitchen')),
      x = s.x,
      z = s.z - 0.62;
    g.put(s.x, s.z + 0.15, Math.PI, 0);
    player.hide = true;
    g.look(x - 0.3, 1.72, z + 0.72, x - 0.14, 0.98, z, 44);
    const M = (r, c, h, X, y) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.96, h, 28),
        new THREE.MeshLambertMaterial({ color: c })
      );
      m.receiveShadow = true;
      return g.obj(m, X, y, z);
    };
    M(0.21, 0x2a2a2c, 0.035, x, 0.97);
    g.box(0.05, 0.03, 0.26, 0x1c1c1e, x - 0.02, 0.98, z + 0.32);
    M(0.16, 0xf4f4f0, 0.02, x - 0.46, 0.96);
    g.e = M(0.13, 0xffffff, 0.012, x, 0.995);
    g.w = M(0.118, 0xffffff, 0.016, x, 0.998);
    g.k = g.ball(0.038, 0xffb020, x, 1.01, z);
    g.X = [x, z];
    g.i = 0;
    GAMES.egg.crack(g);
  },
  crack(g) {
    g.c = 0;
    g.sp = rr(0.5, 0.62) * (1 + g.i * 0.16); // 火の 強さは まい回 ちがう
    g.fl = null;
    sfx('pop');
  },
  // c=1 が ちょうど。0.9〜1.1 の あいだ、ふちが きつね色
  toss(g) {
    if (g.fl || g.c < 0.15) return;
    const n = Math.round(100 * clamp(1.12 - Math.abs(g.c - 1) * 2.6));
    g.fl = { u: 0, n };
    sfx('swish');
  },
  update(g, dt) {
    const [x, z] = g.X;
    let X = x,
      Y = 0;
    if (!g.fl) {
      g.c += g.sp * dt;
      if (Math.random() < dt * (6 + g.c * 10))
        puff(x + rr(-0.1, 0.1), 1.05, z, 0.16 + g.c * 0.1, 0.8, g.c > 1.15 ? 0x55504a : 0xffffff);
      if (Math.random() < dt * 7) sfx('spark');
      if (g.c > 1.7) GAMES.egg.toss(g);
    } else {
      const f = g.fl,
        k = Math.min(1, (f.u += dt / 0.55));
      X = x - 0.46 * k;
      Y = Math.sin(k * Math.PI) * 0.34;
      g.w.rotation.x = g.e.rotation.x = k * TAU;
      if (k === 1 && !f.done) {
        f.done = 1;
        const late = g.c > 1;
        g.add(
          f.n,
          f.n > 88 ? 'とろとろ 半じゅく！' : f.n > 60 ? 'いい焼きかげん' : late ? 'こげた……' : 'なま……',
          f.n > 60 ? 'ok' : 'ng'
        );
        sfx(f.n > 60 ? 'ok' : 'ng');
        g.after(0.8, () => {
          if (++g.i >= 5) g.finish(g.score);
          else GAMES.egg.crack(g);
        });
      }
    }
    const c = g.c,
      r = Math.min(1, 0.55 + c * 0.6);
    g.w.material.color.copy(c < 1 ? CLR(WHITE[0], WHITE[1], c * 1.5) : CLR(WHITE[1], WHITE[2], (c - 1.1) * 2.2));
    g.e.material.color.copy(c < 1 ? CLR(EDGE[0], EDGE[1], (c - 0.72) * 4) : CLR(EDGE[1], EDGE[2], (c - 1.06) * 4));
    g.w.scale.set(r, 1, r);
    g.e.scale.set(r, 1, r);
    g.w.position.set(X, 0.998 + Y, z);
    g.e.position.set(X, 0.995 + Y, z);
    g.k.position.set(X, 1.01 + Y, z);
  },
  clean() {
    player.hide = false;
  },
  after(g, m) {
    eat(14 + m * 7);
    heal(8 + m * 6);
  }
});
const KAN = [
  ['向日葵', 'ひまわり', 'あさがお', 'たんぽぽ'],
  ['西瓜', 'すいか', 'かぼちゃ', 'きゅうり'],
  ['蝉', 'せみ', 'はち', 'あり'],
  ['田舎', 'いなか', 'でんしゃ', 'たんぼ'],
  ['向こう', 'むこう', 'さこう', 'とうこう'],
  ['夕立', 'ゆうだち', 'ゆうひ', 'たちゆう'],
  ['線路', 'せんろ', 'せんじ', 'みちせん'],
  ['踏切', 'ふみきり', 'あしきり', 'とうせつ'],
  ['役場', 'やくば', 'えきば', 'やくじょう'],
  ['神社', 'じんじゃ', 'かみしゃ', 'しんたく'],
  ['蛍', 'ほたる', 'とんぼ', 'ちょう'],
  ['花火', 'はなび', 'かか', 'はなか'],
  ['風鈴', 'ふうりん', 'かぜすず', 'ふうせん'],
  ['土産', 'みやげ', 'どさん', 'つちうみ'],
  ['日向', 'ひなた', 'ひむこう', 'にっこう'],
  ['木陰', 'こかげ', 'きかげ', 'もくいん'],
  ['梅雨', 'つゆ', 'うめあめ', 'ゆうだち'],
  ['浴衣', 'ゆかた', 'よくい', 'きもの'],
  ['団扇', 'うちわ', 'だんご', 'せんす'],
  ['案山子', 'かかし', 'やまびこ', 'あんざん'],
  ['田圃', 'たんぼ', 'はたけ', 'でんぽ'],
  ['小川', 'おがわ', 'しょうせん', 'ちいかわ'],
  ['七夕', 'たなばた', 'しちゆう', 'ななゆう'],
  ['海女', 'あま', 'うみおんな', 'かいじょ'],
  ['五月雨', 'さみだれ', 'ごがつう', 'つゆあめ'],
  ['雪崩', 'なだれ', 'ゆきくずれ', 'せつほう'],
  ['時雨', 'しぐれ', 'じう', 'ときあめ'],
  ['吹雪', 'ふぶき', 'すいせつ', 'ふきゆき'],
  ['足袋', 'たび', 'あしぶくろ', 'ぞうり'],
  ['稲穂', 'いなほ', 'いねは', 'とうすい'],
  ['蚊帳', 'かや', 'かちょう', 'すだれ'],
  ['縁側', 'えんがわ', 'ふちがわ', 'のきした'],
  ['蜻蛉', 'とんぼ', 'かげろう虫', 'ほたる'],
  ['胡瓜', 'きゅうり', 'へちま', 'にがうり'],
  ['茄子', 'なす', 'かぶ', 'ちゃし'],
  ['南瓜', 'かぼちゃ', 'すいか', 'なんか'],
  ['玉蜀黍', 'とうもろこし', 'さとうきび', 'たまねぎ'],
  ['向かい風', 'むかいかぜ', 'おいかぜ', 'こうふう'],
  ['汽笛', 'きてき', 'きぶえ', 'けいてき'],
  ['灯籠', 'とうろう', 'ひかご', 'ちょうちん']
];
add(
  'kanji',
  UCH,
  '夏休みの 宿題',
  '漢字の 読みは どれ？',
  [16, 12, 7],
  quiz({
    g: 'pick',
    minus: -1,
    tq: 4.5,
    tmin: 2,
    unit: '問',
    setup(g) {
      const s = inRoom('home', 'desk');
      g.put(s.x, s.z, Math.PI, 0);
      g.look(s.x + 1.2, 1.8, s.z + 1.6, s.x - 0.1, 1, s.z - 1);
      g.L = shuffle(KAN);
    },
    gen(i, g) {
      const q = g.L[i % g.L.length];
      return { q: `「${q[0]}」`, a: q[1], x: [q[2], q[3]] };
    }
  })
);
add('bath', UCH, 'おふろで 10びょう', 'おして もぐる。10びょうで はなす。', [0.08, 0.25, 0.7], {
  low: true,
  unit: '秒ちがい',
  dig: 2,
  hideTime: true,
  // もぐって（おしつづけて）、10びょうで 顔を 出す
  pad: hold(
    g => {
      if (g.t0 !== null) return;
      g.t0 = g.t;
      sfx('splash');
      g.pop('ぶくぶく…');
    },
    g => {
      if (g.t0 === null) return;
      const s = g.t - g.t0,
        v = Math.abs(s - 10);
      if (s < 1) {
        g.t0 = null;
        return;
      }
      sfx('bigsplash');
      g.finish(Math.round(v * 100) / 100);
      g.pop(s.toFixed(2) + '秒！', v < 0.4 ? 'ok' : '');
    }
  ),
  setup(g) {
    const s = inRoom('home', 'bath');
    g.t0 = null;
    g.put(s.x + 1, s.z + 1.2, -Math.PI / 2, 0);
    player.pose = 'sit';
    player.pos.set(s.x + 1.15, 0.02, s.z + 1.35);
    player.face = -Math.PI / 2;
    g.look(s.x - 0.25, 1.95, s.z + 0.55, s.x + 1.3, 0.55, s.z + 1.5, 64);
    g.h = g.ball(0.001, 0xffffff, s.x + 1, 0.6, s.z + 1.2);
    g.s = s;
  },
  hud: g => (g.t0 === null ? '' : g.t - g.t0 < 2.5 ? (g.t - g.t0).toFixed(1) + '秒' : '？？秒'),
  update(g) {
    if (Math.random() < 0.25) puff(g.s.x + rr(0.3, 1.6), 0.75, g.s.z + rr(0.6, 1.8), 0.6, 1.6, 0xffffff);
    const u = g.t0 !== null;
    player.pos.y += ((u ? -0.26 : 0.02) - player.pos.y) * 0.2;
    if (u && Math.random() < 0.3)
      spark(player.pos.x + rr(-0.15, 0.1), 0.74, player.pos.z + rr(-0.1, 0.1), 0, 0.5, 0, 0xffffff, 0.3, 0.05, 2);
    if (g.t > (u ? g.t0 + 16 : 25)) g.finish(null);
  },
  after() {
    heal(25);
  },
  clean() {
    player.hide = false;
  }
});
const ray = new THREE.Raycaster(),
  mudG = new THREE.CircleGeometry(1, 9);
add('wash', UCH, '車庫で せんしゃ', 'どろの ところを ごしごし こすって、ぜんぶ おとそう。', [11, 15, 24], {
  see: true,
  low: true,
  unit: '秒',
  dig: 1,
  rv: 2,
  hud: g => `あと ${g.mud.filter(m => m.k > 0).length}こ`,
  pad: stroke(() => sfx('hop'), { min: 0.08, g: 'rub' }),
  setup(g) {
    const { x, z } = props.garage,
      y = H(x, z);
    g.put(x + 2.6, z + 2.6, -2.5);
    g.look(x + 3.1, y + 1.9, z + 4.6, x, y + 0.75, z, 50);
    g.c =
      mine.c && Math.hypot(mine.c.g.position.x - x, mine.c.g.position.z - z) < 6
        ? mine.c.g
        : g.model('keitora', x, y + 0.02, z, 0);
    g.c.updateMatrixWorld(true);
    player.hide = true;
    // カメラから 見える ところに、どろを つける
    g.mud = [];
    const E = new THREE.Vector3(x + 3.1, y + 1.9, z + 4.6),
      to = new THREE.Vector3();
    for (let i = 0; i < 400 && g.mud.length < 16; i++) {
      to.set(x + rr(-0.9, 0.9), y + rr(0.25, 1.75), z + rr(-1.5, 1.9));
      ray.set(E, to.sub(E).normalize());
      const h = ray.intersectObject(g.c, true)[0];
      if (!h?.face || h.object.material.transparent || g.mud.some(m => m.m.position.distanceTo(h.point) < 0.34))
        continue;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld),
        m = new THREE.Mesh(
          mudG,
          new THREE.MeshLambertMaterial({
            color: pick([0x6a4a2c, 0x7a5834, 0x5a4028]),
            transparent: true,
            polygonOffset: true,
            polygonOffsetFactor: -4
          })
        );
      if (n.dot(ray.ray.direction) > -0.15) continue;
      m.position.copy(h.point).addScaledVector(n, 0.015);
      m.lookAt(h.point.clone().add(n));
      m.rotateZ(rr(0, 6));
      m.scale.set(rr(0.13, 0.2), rr(0.1, 0.16), 1);
      g.obj(m);
      g.mud.push({ m, k: 1 });
    }
  },
  // 指の そばの どろが、こすった ぶん うすく なる
  scrub(g, X, Y, len) {
    for (const m of g.mud) {
      if (m.k <= 0) continue;
      const [a, b] = g.seen(m.m.position);
      if (Math.hypot(a - X, b - Y) > 0.12) continue;
      m.k -= len * 1.15;
      m.m.material.opacity = clamp(m.k * 1.2);
      const p = m.m.position;
      if (Math.random() < 0.5) puff(p.x + rr(-0.1, 0.1), p.y + rr(-0.1, 0.1), p.z + 0.1, rr(0.12, 0.24), 0.7, 0xffffff);
      if (m.k <= 0) {
        m.m.visible = false;
        sfx('ok');
        g.pop('ピカッ！', 'ok');
        conf(p.x, p.y, p.z, 5);
      }
    }
  },
  update(g, dt) {
    for (const p of touching()) {
      const q = (p.wq ||= [p.x0, p.y0]),
        l = Math.hypot(p.x - q[0], p.y - q[1]);
      if (l > 0) GAMES.wash.scrub(g, p.x, p.y, Math.min(l, 0.5));
      p.wq = [p.x, p.y];
    }
    if (g.mud.every(m => m.k <= 0)) g.finish(g.t);
    else if (g.t > 70) g.finish(null);
    void dt;
  },
  clean() {
    player.hide = false;
  }
});
add('water', UCH, '庭の 水やり', 'しおれた 花の そばへ 走ろう。', [21, 16, 10], {
  g: 'walk',
  sec: 30,
  unit: 'はな',
  free: true,
  tip: 'しるしの 花へ いそげ',
  setup(g) {
    const x = HO.x - 9,
      z = HO.z + 8;
    g.f = [];
    for (let i = 0; i < 7; i++) {
      let a = x + (i % 4) * 5.4 + rr(-0.8, 0.8),
        b = z + (i > 3 ? 3.4 : 0) + rr(-0.5, 0.5);
      if (wallAt(a, H(a, b) + 0.4, b)) a += 1.6;
      const m = g.model('sunflower', a, H(a, b), b, rr(0, 6), 0.55);
      g.f.push({ m, a, b, dry: 0, p: null });
    }
    g.w = 0.1;
    g.put(HO.x - 3, HO.z + 9.6, 0);
    cam.yaw = 0;
    cam.pitch = 0.4;
    player.camDist = 6;
  },
  update(g, dt) {
    g.w -= dt;
    if (g.w < 0) {
      g.w = Math.max(0.62, 1.6 - g.t * 0.045);
      const c = g.f.filter(f => !f.dry);
      if (c.length) {
        const f = pick(c);
        f.dry = 1;
        f.p = g.pin(f.a, f.b, 0xff5040);
      }
    }
    const p = player.pos;
    let n = null,
      d = 1e9;
    for (const f of g.f) {
      f.m.rotation.x += ((f.dry ? 0.75 : 0) - f.m.rotation.x) * dt * 5;
      if (!f.dry) continue;
      const q = Math.hypot(f.a - p.x, f.b - p.z);
      if (q < d) {
        d = q;
        n = f;
      }
      if (q < 1.7) {
        f.dry = 0;
        g.drop(f.p);
        g.add(1, 'ジャー！', 'ok');
        sfx('splash');
        for (let i = 0; i < 24; i++)
          spark(
            p.x,
            p.y + 1,
            p.z,
            (f.a - p.x) * 2 + rr(-0.6, 0.6),
            rr(1, 2.6),
            (f.b - p.z) * 2 + rr(-0.6, 0.6),
            0x90c8e8,
            0.6,
            0.07
          );
      }
    }
    if (n) g.point(n.a, n.b);
    else if (g.arrow) g.arrow.visible = false;
  }
});
export { mkCat };
void time;
void DRIVE;
void life;
void model;
void cam;
void warpTo;
void ring;
void railZ;
void CA;
void CO;
void HA;
void PK;
