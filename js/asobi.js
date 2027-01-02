// 田舎遊び（釣り・ザリガニ・水切り・すいかの種・ブランコ・線香花火・はやぐい）も、ミニゲームに
import * as THREE from './three.js';
import { model } from './assets.js';
import { player } from './player.js';
import { time } from './daynight.js';
import { props } from './world.js';
import { heightAt, riverDist, pondR, waterAt, PLACE } from './terrain.js';
import { FIELDS } from './map.js';
import { surfaceAt } from './physics.js';
import { spark, splash, ring } from './fx.js';
import { sling, mash, rr, clamp, sfx } from './game.js';
import { flick, stroke, spin } from './touch.js';
import { GAMES } from './games.js';
import { eat, heal, pace } from './store.js';
import { FISH2 } from './ikimono.js';
const { baa: BB } = PLACE,
  lerp = (a, b, t) => a + (b - a) * t,
  buzz = ms => {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* 対応していない */
    }
  };
// in: どこで つれるか（river=川 up=滝の近くの川上 pond=池 cray=田んぼの水路）  pull=引きの 強さ
export const FISH = {
  oikawa: {
    name: 'オイカワ',
    r: 1,
    in: ['river'],
    cm: [8, 16],
    pull: 0.8,
    yen: 30,
    w: 4,
    at: '川',
    hour: 'いつでも',
    note: '夏の オスは、青と 赤の はで な 色に なる。つりの 入門に ぴったり。'
  },
  ugui: {
    name: 'ウグイ',
    r: 1,
    in: ['river', 'up'],
    cm: [12, 31],
    pull: 1,
    yen: 40,
    w: 4,
    at: '川',
    hour: 'いつでも',
    note: 'おなかに 赤い すじ。なんでも 食べる 食いしんぼうで、よく つれる。'
  },
  ayu: {
    name: 'アユ',
    r: 3,
    in: ['river'],
    cm: [14, 28],
    pull: 1.3,
    yen: 200,
    w: 1.8,
    when: () => time.hour > 7 && time.hour < 18,
    at: '川',
    hour: '昼',
    note: '川の石に つく こけを 食べるので、スイカの ような いい においが する。「香魚」とも 書く。'
  },
  yamame: {
    name: 'ヤマメ',
    r: 3,
    in: ['up', 'river'],
    cm: [15, 31],
    pull: 1.4,
    yen: 220,
    w: 1.6,
    when: () => time.hour < 9.5 || time.hour > 16,
    at: '川上',
    hour: '朝・夕方',
    note: '体の 横の 丸い もようは「パーマーク」。「渓流の 女王」と よばれる。'
  },
  iwana: {
    name: 'イワナ',
    r: 4,
    in: ['up'],
    cm: [18, 42],
    pull: 1.7,
    yen: 380,
    w: 1.8,
    at: '滝の 近く',
    hour: 'いつでも',
    note: 'いちばん 冷たい 川上に すむ。とても 用心ぶかい。大雨の日に 陸を はって 進むことも ある。'
  },
  nijimasu: {
    name: 'ニジマス',
    r: 2,
    in: ['river', 'up'],
    cm: [20, 48],
    pull: 1.5,
    yen: 150,
    w: 1.6,
    at: '川',
    hour: 'いつでも',
    note: '体の 横に 赤い おび。かかると、水の 上へ 大ジャンプ する。'
  },
  kajika: {
    name: 'カジカ',
    r: 3,
    in: ['up'],
    cm: [6, 15],
    pull: 0.7,
    yen: 160,
    w: 1.6,
    at: '滝の 近くの 川底',
    hour: 'いつでも',
    note: '石に 化けて 川底に いる。水が きれいな ところ にしか すめない。'
  },
  funa: {
    name: 'ギンブナ',
    r: 1,
    in: ['pond'],
    cm: [10, 30],
    pull: 1,
    yen: 30,
    w: 4,
    at: '池',
    hour: 'いつでも',
    note: '「つりは フナに 始まり、フナに 終わる」。ほとんどが メス。'
  },
  koi: {
    name: 'コイ',
    r: 3,
    in: ['pond'],
    cm: [35, 88],
    pull: 2,
    yen: 300,
    w: 1.4,
    at: '池',
    hour: 'いつでも',
    note: '70年 生きた 記録も ある。口の ひげで 味が わかる。引きが とても 重い。'
  },
  tanago: {
    name: 'タナゴ',
    r: 3,
    in: ['pond'],
    cm: [5, 10],
    pull: 0.5,
    yen: 180,
    w: 1.6,
    when: () => time.hour > 6 && time.hour < 18,
    at: '池',
    hour: '昼',
    note: '貝の 中に たまごを うむ、ふしぎな 魚。光ると 宝石みたい。'
  },
  bass: {
    name: 'ブラックバス',
    r: 2,
    in: ['pond'],
    cm: [22, 55],
    pull: 1.8,
    yen: 120,
    w: 1.8,
    at: '池',
    hour: 'いつでも',
    note: 'アメリカから 来た 魚。口が 大きく、小魚を ひとのみ。池に もどしては いけない。'
  },
  namazu: {
    name: 'ナマズ',
    r: 3,
    in: ['river', 'pond'],
    cm: [32, 68],
    pull: 1.9,
    yen: 260,
    w: 3,
    when: () => time.hour > 18.5 || time.hour < 5.5,
    at: '川・池',
    hour: '夜',
    note: '体じゅうで 味が わかる。地しんの 前に あばれると いう 言い伝えが ある。'
  },
  unagi: {
    name: 'ウナギ',
    r: 5,
    in: ['river'],
    cm: [38, 92],
    pull: 2.1,
    yen: 1200,
    w: 0.9,
    when: () => time.hour > 19 || time.hour < 5,
    at: '川',
    hour: '夜',
    note: '2500キロも はなれた 海で 生まれて、川まで 旅してくる。まぼろしの 大物。'
  },
  dojo: {
    name: 'ドジョウ',
    r: 2,
    in: ['cray'],
    cm: [6, 15],
    pull: 0.5,
    yen: 50,
    w: 0,
    at: '田んぼの 水路',
    hour: 'ザリガニつりで',
    note: '口の まわりに ひげが 10本。水面で 空気を すって、おしりから 出す。'
  },
  zari: {
    name: 'アメリカザリガニ',
    r: 1,
    in: ['cray'],
    cm: [6, 13],
    pull: 0.5,
    yen: 30,
    w: 0,
    at: '田んぼの 水路',
    hour: 'ザリガニつりで',
    note: '後ろ向きに とぶように にげる。はさみが とれても、また 生えてくる。'
  },
  mega: {
    name: 'メガロドン',
    r: 5,
    in: ['river', 'pond', 'up'],
    cm: [1380, 1890],
    pull: 1.75,
    yen: 15000,
    w: 0,
    at: '川・池（なぜ）',
    hour: 'いつでも',
    note: '360万年前に いなく なった はずの、史上 最大の サメ。歯の 長さは 18センチ。海の 生きもの なのに、どうして 川に いるのかは、だれにも わからない。クーラーに 入ったのも わからない。'
  },
  boot: {
    name: '長ぐつ',
    r: 1,
    in: ['river', 'pond', 'up'],
    cm: [24, 24],
    pull: 0.4,
    yen: 5,
    w: 0.55,
    at: 'どこでも',
    hour: 'いつでも',
    note: 'だれの だろう。もう かたほうも、きっと 川に いる。魚では ない。'
  }
};
Object.assign(FISH, FISH2);
export const hook = { caught: () => {}, mega: () => 0.03, force: 0 }; // 図鑑へ書く（play.js が入れる）
let fl,
  line,
  catchM,
  slice,
  stone,
  shark = null;
const tip = new THREE.Vector3();
export function initAsobi(scene) {
  fl = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe04030 })),
    b2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
  b2.position.y = 0.1;
  fl.add(b, b2);
  fl.visible = false;
  scene.add(fl);
  line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())),
    new THREE.LineBasicMaterial({ color: 0xe8eeee, transparent: true, opacity: 0.6 })
  );
  line.frustumCulled = false;
  line.visible = false;
  scene.add(line);
  // つれた 生きもの：図鑑の 絵を、うすい 板に はって 見せる
  const board = () => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 2 / 3, 6, 1),
      new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, toneMapped: false })
    );
    m.renderOrder = 4;
    scene.add(m);
    return m;
  };
  catchM = { fish: board(), cray: model('crayfish', scene), mizu: board() };
  catchM.cray.scale.setScalar(1.5);
  for (const m of Object.values(catchM)) m.visible = false;
  slice = model('slice');
  slice.scale.setScalar(1.3);
  slice.position.set(0, 0, 0.06);
  slice.visible = false;
  player.bones.rf.add(slice);
  stone = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.4, 1),
    new THREE.MeshLambertMaterial({ color: 0x77736a })
  );
  stone.visible = false;
  scene.add(stone);
  const y = f => f.d ?? f.h ?? 10,
    r = FIELDS.filter(f => f.k === 'rice').sort(
      (a, b) => Math.hypot(a.x + 42, a.z - 130) - Math.hypot(b.x + 42, b.z - 130)
    )[0];
  CRAY.f = r;
  CRAY.x = r.x;
  CRAY.z = r.z - y(r) / 2 - 0.9;
  for (let i = 0; i < 24 && surfaceAt(CRAY.x, CRAY.z, 90).kind === 'paddy'; i++) CRAY.z -= 0.4;
}
export const CRAY = { x: 0, z: 0 };
const PICS = {};
const photo = k =>
  (PICS[k] ||= Object.assign(new THREE.TextureLoader().load(`assets/zoo/${k}.webp`), {
    colorSpace: THREE.SRGBColorSpace
  }));
// 板に k の 絵を はって、cm に あわせた 大きさ(m)に する。大きさを かえす
function picture(m, k, cm) {
  m.material.map = photo(k);
  m.material.color.setScalar(0.42 + 0.58 * (1 - time.night));
  m.material.needsUpdate = true;
  const w = clamp(0.3 + cm * 0.016, 0.45, 3.3);
  m.scale.set(w, w, 1);
  return w;
}
function setLine(a, b, sag) {
  const q = line.geometry.attributes.position;
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    q.setXYZ(i, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, b.z, t));
  }
  q.needsUpdate = true;
}
const rodTip = () => {
  player.bones.rod.updateWorldMatrix(true, false);
  return player.bones.rod.localToWorld(tip.set(0, 2.5, 0.12));
};
// その水で、いまの 時間に つれる もの。place = river / up / pond
const weighted = (t, place) => {
  const ks = Object.keys(t).filter(k => t[k].w && t[k].in.includes(place) && (!t[k].when || t[k].when()));
  let r = Math.random() * ks.reduce((s, k) => s + t[k].w, 0);
  for (const k of ks) if ((r -= t[k].w) < 0) return k;
  return ks[0];
};
export const waterKind = (x, z) => (pondR(x, z) < 1.5 && riverDist(x, z) > 14 ? 'pond' : z < -165 ? 'up' : 'river');
const WN = { river: '川', up: '滝の 川上', pond: '池' };
// 水ぎわに いるとき、水のほうを さがす
let wt = 0,
  wr = null;
export function shore(p, now) {
  if (now - wt < 0.3 && now >= wt) return wr;
  wt = now;
  wr = null;
  if (p.x > 900 || (riverDist(p.x, p.z) > 30 && pondR(p.x, p.z) > 1.7)) return null;
  if (surfaceAt(p.x, p.z, p.y).kind === 'water') return null;
  let n = 0,
    sx = 0,
    sz = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283,
      x = p.x + Math.sin(a) * 4.6,
      z = p.z + Math.cos(a) * 4.6,
      k = surfaceAt(x, z, 90).kind,
      k2 = surfaceAt(p.x + Math.sin(a) * 6.5, p.z + Math.cos(a) * 6.5, 90).kind;
    if (k === 'water' && k2 === 'water') {
      n++;
      sx += Math.sin(a);
      sz += Math.cos(a);
    }
  }
  if (n > 2) wr = Math.atan2(sx, sz);
  return wr;
}
const INA = '川と田んぼ',
  add = (id, chap, name, rule, medal, d) => {
    GAMES[id] = { id, chap, name, rule, medal, ...d };
  };

add('fish', INA, 'つり 名人', 'しずんだら おす。まいて、あばれたら はなす。', [150, 90, 35], {
  g: 'hold',
  sec: 90,
  unit: 'cm',
  stay: true,
  wait: 1.2,
  btn: g => (g.fs === 'bite' ? 'あげる！' : g.fs === 'wait' ? 'あげる' : g.fs === 'pull' ? 'まく' : '…'),
  setup(g) {
    const p = player.pos,
      a = shore(p, -9) ?? player.face;
    wt = 0;
    g.a = a;
    g.tx = p.x + Math.sin(a) * 5.4;
    g.tz = p.z + Math.cos(a) * 5.4;
    g.Y = waterAt(g.tx, g.tz);
    g.pl = waterKind(g.tx, g.tz);
    g.hold = false;
    g.put(p.x, p.z, a);
    player.pose = 'fish';
    player.hold = 'rod';
    fl.visible = line.visible = true;
    this.cast(g);
    g.look(p.x - Math.sin(a - 0.6) * 3.4, p.y + 2, p.z - Math.cos(a - 0.6) * 3.4, g.tx, g.Y + 0.5, g.tz);
  },
  cast(g) {
    g.fs = 'cast';
    g.u = 0;
    g.gauge(null);
    player.swing = 0.8;
    sfx('swish');
    g.s0 = null;
  },
  clean() {
    fl.visible = line.visible = catchM.fish.visible = false;
    if (shark) shark.visible = false;
  },
  hud: g => `${WN[g.pl]}　${Math.round(g.score)}cm`,
  act(g) {
    g.hold = true;
    if (g.fs === 'bite') {
      g.got = hook.force || Math.random() < hook.mega() ? 'mega' : weighted(FISH, g.pl);
      hook.force = 0;
      photo(g.got); // 絵を 先に 読んで おく
      const d = FISH[g.got];
      g.cm = Math.round((d.cm[0] + (d.cm[1] - d.cm[0]) * Math.random() ** 1.5) * 10) / 10;
      g.fs = 'pull';
      g.u = 0;
      g.d = 1;
      g.tn = 0.35;
      g.sl = 0;
      g.run = rr(0.7, 1.3);
      g.rn = 0;
      g.pw = d.pull * (0.8 + (0.4 * (g.cm - d.cm[0])) / (d.cm[1] - d.cm[0] + 0.1));
      splash(g.tx, g.tz, 1, g.Y);
      sfx('splash');
      g.pop(g.got === 'mega' ? 'な、なんだ これ！？' : g.pw > 1.5 ? '大物だ！' : 'かかった！', 'ok');
      if (g.got === 'mega') {
        sfx('growl', 1.2, 2, 0.25);
        player.shake = 0.3;
      }
    } else if (g.fs === 'wait') {
      g.fs = 'again';
      g.u = 0;
      sfx('miss');
      g.pop('はやすぎた！', 'ng');
    }
  },
  up(g) {
    g.hold = false;
  },
  idle(g, dt, now) {
    this.move(g, dt, now, true);
  },
  update(g, dt, now) {
    this.move(g, dt, now);
  },
  // 出た！　川を こわす いきおいで とびあがる メガロドン
  mega(g, dt, now) {
    if (!shark) {
      shark = model('mega');
      shark.rotation.order = 'YXZ';
      shark.scale.setScalar(1.35);
      g.scene.add(shark);
    }
    const p = player.pos,
      u = g.u,
      a = g.a,
      sx = Math.cos(a),
      sz = -Math.sin(a),
      ox = p.x + Math.sin(a) * 8,
      oz = p.z + Math.cos(a) * 8,
      Y = g.Y;
    if (g.left < 6) g.left = 6;
    fl.position.set(ox, Y, oz);
    if (!g.ms) {
      g.ms = 1;
      g.pop('……え？', 'yo');
      sfx('stomp');
      g.cut();
      g.look(
        p.x - Math.sin(a) * 4.6 - sx * 2.2,
        Math.max(Y, p.y) + 2.9,
        p.z - Math.cos(a) * 4.6 - sz * 2.2,
        ox,
        Y + 3.1,
        oz,
        70
      );
      shark.visible = false;
    }
    player.face = a;
    player.pose = u > 0.9 ? 'ears' : 'fish';
    if (u < 1.1) {
      player.shake = 0.12;
      if (Math.random() < dt * 30) {
        const q = rr(-5, 5),
          w = rr(-2, 2);
        ring(ox + sx * q + Math.sin(a) * w, oz + sz * q + Math.cos(a) * w, 2, Y);
        splash(ox + sx * q, oz + sz * q, 0.8, Y);
      }
      return;
    }
    if (g.ms === 1) {
      g.ms = 2;
      sfx('bigsplash');
      sfx('roar', 'kaiju');
      buzz([200, 50, 400]);
      player.shake = 0.6;
      for (let i = 0; i < 4; i++) splash(ox - sx * (3 + i), oz - sz * (3 + i), 5, Y);
      pace.slow(0.42, 2);
      g.pop('メガロドンだーーーっ！！', 'yo');
    }
    const k = Math.min(1, (u - 1.1) / 1.9),
      h = Math.sin(k * Math.PI) * 11 - 4.6,
      q = lerp(-8, 8, k);
    shark.visible = k < 1;
    shark.position.set(ox + sx * q, Y + h, oz + sz * q);
    shark.rotation.set(-Math.cos(k * Math.PI) * 1.05, Math.atan2(sx, sz), Math.sin(now * 5) * 0.12);
    if (k < 1 && Math.random() < dt * 60)
      splash(shark.position.x + rr(-2, 2), shark.position.z + rr(-2, 2), 0.5, shark.position.y - 1);
    if (k >= 1 && g.ms === 2) {
      g.ms = 3;
      sfx('bigsplash');
      sfx('boom');
      player.shake = 0.7;
      buzz(400);
      for (let i = 0; i < 6; i++) splash(ox + sx * rr(3, 8), oz + sz * rr(3, 8), 6, Y);
      g.score += g.cm;
      g.pop(`メガロドン　${(g.cm / 100).toFixed(1)}メートル`, 'ok');
      sfx('caught');
      hook.caught('mega', g.cm);
      player.pose = 'cheer';
    }
    if (k >= 1) player.pose = 'cheer';
    if (u > 5.4) {
      g.ms = 0;
      g.cut();
      g.look(p.x - Math.sin(a - 0.6) * 3.4, p.y + 2, p.z - Math.cos(a - 0.6) * 3.4, g.tx, g.Y + 0.5, g.tz);
      player.pose = 'fish';
      this.cast(g);
    }
  },
  move(g, dt, now, still) {
    g.u += dt;
    const a = rodTip(),
      Y = g.Y,
      tx = g.tx,
      tz = g.tz;
    let y = Y + Math.sin(now * 2) * 0.012;
    if (g.fs === 'cast') {
      const k = Math.min(1, g.u / 0.8);
      g.s0 ||= [a.x, a.z];
      fl.position.set(lerp(a.x, tx, k), lerp(a.y, Y, k * k) + Math.sin(k * Math.PI) * 1.2, lerp(a.z, tz, k));
      if (k === 1) {
        g.fs = 'wait';
        g.u = 0;
        g.bt = rr(1.2, 3.4);
        g.fk = Math.random() < 0.45 ? g.bt * rr(0.35, 0.6) : 99;
        ring(tx, tz, 0.7, Y);
        sfx('plip');
      }
    } else if (g.fs === 'wait') {
      const fake = g.u > g.fk && g.u < g.fk + 0.22;
      if (fake) y -= 0.06;
      if (g.u > g.bt - 0.8 && Math.sin(now * 17) > 0.5) {
        y -= 0.035;
        if (Math.random() < dt * 4) ring(tx, tz, 0.35, Y);
      }
      fl.position.set(tx, y, tz);
      if (!still && g.u > g.bt) {
        g.fs = 'bite';
        g.u = 0;
        sfx('bite');
        buzz([40, 30, 80]);
        g.pop('いまだ！', 'ok');
        splash(tx, tz, 0.4, Y);
      }
    } else if (g.fs === 'bite') {
      fl.position.set(tx + Math.sin(now * 23) * 0.05, Y - 0.16, tz);
      if (g.u > 0.75) {
        g.fs = 'again';
        g.u = 0;
        sfx('miss');
        g.pop('にげられた……', 'ng');
      }
    } else if (g.fs === 'pull') {
      // やりとり：巻く ↔ はなす
      g.run -= dt;
      if (g.run < 0) {
        g.rn = g.rn ? 0 : 1;
        g.run = g.rn ? rr(0.55, 0.95) * (0.7 + g.pw * 0.3) : rr(0.8, 1.8) / (0.7 + g.pw * 0.25);
        if (g.rn) {
          g.pop('あばれた！　はなして！', 'ng');
          sfx('splash');
          buzz(50);
        } else g.pop('いまのうちに まく！', 'ok');
      }
      if (g.hold) {
        g.tn += dt * (g.rn ? 0.9 + g.pw * 0.75 : 0.16 + g.pw * 0.1);
        g.d -= dt * (g.rn ? 0.05 : 0.56 / (0.55 + g.pw * 0.6));
      } else {
        g.tn -= dt * (g.rn ? 0.25 : 0.75);
        g.d += dt * (g.rn ? 0.05 + g.pw * 0.06 : 0.02);
      }
      g.tn = Math.max(0, g.tn);
      g.d = Math.min(1.15, g.d);
      g.sl = g.tn < 0.06 ? g.sl + dt : 0;
      g.gauge(Math.min(1, g.tn), 0.86);
      const q = 0.28 + 0.72 * Math.min(1, g.d),
        w = Math.sin(now * (g.rn ? 9 : 3)) * (g.rn ? 0.9 : 0.3),
        X = player.pos.x + Math.sin(g.a) * 5.4 * q + Math.cos(g.a) * w,
        Z = player.pos.z + Math.cos(g.a) * 5.4 * q - Math.sin(g.a) * w;
      fl.position.set(X, Y - 0.08, Z);
      if (Math.random() < dt * (g.rn ? 12 : 4)) {
        ring(X, Z, g.rn ? 0.9 : 0.45, Y);
        if (g.rn) splash(X, Z, 0.25 + g.pw * 0.15, Y);
      }
      if (g.tn >= 1) {
        g.fs = 'again';
        g.u = -0.5;
        g.gauge(null);
        sfx('ng');
        buzz(90);
        g.pop('ぷつん！　糸が 切れた…', 'ng');
      } else if (g.sl > 1.5) {
        g.fs = 'again';
        g.u = -0.3;
        g.gauge(null);
        sfx('miss');
        g.pop('ゆるめすぎた。にげられた…', 'ng');
      } else if (g.d <= 0) {
        g.fs = g.got === 'mega' ? 'mega' : 'up';
        g.ms = 0;
        g.u = 0;
        g.gauge(null);
        g.fx = [X, Z];
        splash(X, Z, 1, Y);
        sfx('splash');
      }
    } else if (g.fs === 'again') {
      fl.position.set(tx, y, tz);
      if (g.u > 0.9) this.cast(g);
    } else if (g.fs === 'mega') this.mega(g, dt, now);
    else if (g.fs === 'up') {
      const k = Math.min(1, g.u / 0.5),
        p = player.pos,
        hx = p.x + Math.sin(g.a) * 0.75,
        hz = p.z + Math.cos(g.a) * 0.75;
      fl.position.set(lerp(g.fx[0], hx, k), lerp(Y, p.y + 1.35, k), lerp(g.fx[1], hz, k));
      const f = catchM.fish;
      if (!f.visible) {
        g.wd = picture(f, g.got, g.cm);
        f.visible = true;
        if (g.cm >= 100) {
          g.pop('で、でっか！！', 'yo');
          player.shake = 0.3;
          sfx('bigsplash');
          pace.slow(0.5, 0.9);
        }
        if (g.got === 'denki') {
          sfx('zap');
          buzz([30, 30, 30, 30, 200]);
          player.shake = 0.5;
          g.pop('びりびりびりっ！！', 'ng');
        }
      }
      // カメラの ほうを 向けて、ぴちぴち はねる
      const big = Math.min(1, g.wd / 2);
      f.position.copy(fl.position);
      f.position.y += big * 0.55 - 0.2; // 大きい ものは 頭の 上へ
      f.quaternion.copy(g.facing || f.quaternion);
      f.rotateZ(0.5 - big * 0.35 + Math.sin(now * 14) * 0.16 * (1 - big * 0.6));
      f.rotateY(Math.sin(now * 11) * 0.35);
      if (k === 1 && g.got && !g.cnt) {
        g.cnt = 1;
        const d = FISH[g.got];
        if (g.got !== 'boot') g.score += g.cm;
        g.pop(`${d.name}　${g.cm}cm`, 'ok');
        sfx('caught');
        buzz(60);
        hook.caught(g.got, g.cm);
      }
      if (g.u > (g.cm >= 100 ? 2.8 : 1.9)) {
        f.visible = false;
        g.cnt = 0;
        this.cast(g);
      }
    }
    line.visible = g.fs !== 'mega';
    setLine(a, fl.position, g.fs === 'wait' ? 0.25 : g.fs === 'pull' ? 0.3 * (1 - Math.min(1, g.tn * 1.6)) : 0.05);
  }
});
add('cray', INA, 'ザリガニ つり', 'つかんだら、ちょんちょんと 引き上げる。', [8, 6, 3], {
  g: 'tap',
  sec: 50,
  unit: 'ひき',
  btn: g => (g.fs === 'grab' ? 'ひっぱる' : '…'),
  setup(g) {
    g.put(CRAY.x, CRAY.z, 0);
    player.pose = 'crouch';
    player.hold = 'rod';
    g.hold = false;
    line.visible = true;
    g.z = CRAY.z + 1.5;
    g.y = Math.max(heightAt(CRAY.x, g.z), -3) + 0.05;
    g.look(CRAY.x + 2.5, player.pos.y + 2, CRAY.z - 1.5, CRAY.x, player.pos.y + 0.2, CRAY.z + 1.4);
    this.drop(g);
  },
  drop(g) {
    g.fs = 'wait';
    g.u = 0;
    g.at = rr(0.8, 2.2);
    g.k = 0;
    g.pv = 0;
    g.gauge(null);
  },
  act(g) {
    g.hold = true;
    if (g.fs === 'wait' && g.u < g.at) {
      g.at += 0.5;
      g.pop('まだだよ', '');
    }
  },
  up(g) {
    g.hold = false;
  },
  clean() {
    line.visible = catchM.cray.visible = catchM.mizu.visible = false;
  },
  update(g, dt, now) {
    g.u += dt;
    const c = catchM.cray,
      a = rodTip(),
      x = CRAY.x,
      e = new THREE.Vector3(x, g.y + 0.15 + g.k * 0.75, g.z),
      w = g.fs === 'wait';
    c.visible = g.fs === 'grab' || (g.fs === 'show' && !g.mz) || (w && g.u > g.at - 1);
    const z = catchM.mizu;
    z.visible = g.fs === 'show' && !!g.mz;
    if (z.visible) {
      z.position.set(x, g.y + 0.1 + g.k * 0.75, g.z);
      z.quaternion.copy(g.facing || z.quaternion);
      z.rotateZ(Math.sin(now * 12) * 0.2);
    }
    c.position.set(x + (w ? (g.at - g.u) * 0.4 : 0), g.y + 0.04 + g.k * 0.75, g.z);
    c.rotation.set(w ? 0 : -1.2 + Math.sin(now * 9) * 0.1, w ? Math.PI / 2 : 0, 0);
    if (w && g.u > g.at) {
      g.fs = 'grab';
      g.u = 0;
      sfx('bite');
      buzz(50);
      g.pop('つかんだ！', 'ok');
    }
    if (g.fs === 'grab') {
      g.pv = Math.max(0, g.pv + dt * (g.hold ? 2.5 + g.score * 0.22 : -2.1));
      g.k = Math.max(0, g.k + dt * (g.pv * 0.72 - 0.06));
      g.gauge(Math.min(1, g.pv), 0.86);
      if (g.pv >= 1) {
        g.fs = 'lost';
        g.u = 0;
        g.gauge(null);
        g.pop('はやすぎ！　はなした！', 'ng');
        sfx('plip', 0.8);
      } else if (g.u > 2 && g.k < 0.04) {
        g.fs = 'lost';
        g.u = 0;
        g.gauge(null);
        g.pop('いっちゃった…', 'ng');
      }
      if (g.k >= 1) {
        g.fs = 'show';
        g.u = 0;
        g.gauge(null);
        const q = Math.random(),
          k = q < 0.04 ? 'tagame' : q < 0.09 ? 'gengo' : q < 0.22 ? 'dojo' : 'zari',
          d = FISH[k],
          cm = Math.round(rr(...d.cm) * 10) / 10;
        g.add(1, `${k === 'zari' ? '' : d.name + 'だ！　'}${cm}cm！`, 'ok');
        sfx('caught');
        hook.caught(k, cm);
        g.mz = k === 'zari' ? 0 : 1;
        if (g.mz) picture(catchM.mizu, k, 24);
        splash(x, g.z, 0.3, g.y + 0.1);
      }
    }
    if ((g.fs === 'lost' && g.u > 0.8) || (g.fs === 'show' && g.u > 0.9)) this.drop(g);
    setLine(a, e, 0.05);
  }
});
add('stone', INA, '水切り', '横へ、まっすぐ すばやく はらって なげる。', [13, 10, 6], {
  unit: '回',
  stay: true,
  hud: g => `${Math.min(3, g.i + 1)}/3　さいこう ${g.score}回`,
  // よこに、まっすぐ、すばやく はらう
  pad: flick(
    (g, f) => {
      if (g.gs !== 'aim') return;
      g.gs = 'fly';
      const flat = clamp(1.12 - Math.abs(f.vy / (f.vx || 0.01)) * 1.5),
        q = clamp(f.v / 6.5) * flat;
      if (flat < 0.5) g.pop('もっと よこに！', 'ng');
      GAMES.stone.shot(g, q, () => {
        if (++g.i >= 3) g.finish(g.score);
        else g.gs = 'aim';
      });
    },
    { dir: 'side', late: 0.07 }
  ),
  setup(g) {
    g.i = 0;
    g.gs = 'aim';
    const p = player.pos;
    g.a = shore(p, -9) ?? player.face;
    wt = 0;
    g.put(p.x, p.z, g.a);
    g.look(
      p.x - Math.sin(g.a - 0.35) * 4,
      p.y + 1.9,
      p.z - Math.cos(g.a - 0.35) * 4,
      p.x + Math.sin(g.a) * 9,
      p.y - 0.4,
      p.z + Math.cos(g.a) * 9
    );
  },
  clean() {
    stone.visible = false;
  },
  shot(g, q, next) {
    const n = q < 0.3 ? 0 : Math.round(q ** 2.2 * 13 + rr(0, 2.4));
    g.h = [4.2];
    for (let k = 0; k < n; k++) g.h.push(Math.max(0.4, 2 * 0.88 ** k));
    g.hi = 0;
    g.ht = 0;
    g.hd = 0.6;
    g.nn = n;
    g.next = next;
    stone.visible = true;
    player.swing = 1;
    sfx('swish');
  },
  update(g, dt) {
    if (!g.h) return;
    const i = g.hi,
      L = g.h[i],
      T = i ? Math.max(0.1, 0.33 * 0.93 ** i) : 0.45;
    g.ht += dt / T;
    const k = Math.min(1, g.ht),
      p = player.pos,
      d = g.hd + L * k,
      x = p.x + Math.sin(g.a) * d,
      z = p.z + Math.cos(g.a) * d,
      Y = waterAt(x, z);
    stone.position.set(x, i ? Y + Math.sin(k * Math.PI) * 0.42 * 0.86 ** i : lerp(p.y + 0.75, Y, k), z);
    stone.rotation.y += dt * 40;
    if (k === 1) {
      g.hd += L;
      g.ht = 0;
      ring(x, z, 0.8, Y);
      sfx('plip', 1 + i * 0.06);
      spark(x, Y + 0.02, z, 1, 1.5, 0, 0xaac4cc, 0.3, 0.06);
      if (i) g.pop(`${i}`, 'ok');
      if (++g.hi >= g.h.length) {
        stone.visible = false;
        splash(x, z, 0.5, Y);
        sfx('splash');
        g.score = Math.max(g.score, g.nn);
        g.pop(g.nn ? `${g.nn}回！` : 'ぼちゃん。', g.nn ? 'ok' : 'ng');
        g.h = null;
        g.after(1, g.next);
      }
    }
  }
});
add(
  'seed',
  INA,
  'すいかの種とばし',
  '下へ ひっぱって 息を すい、はなして ぷっ！',
  [8.5, 7.5, 5.5],
  sling({
    shots: 3,
    len: 0.4,
    unit: 'm',
    dig: 2,
    // 下へ ひっぱると 息を すう。すいすぎると むせる（げんかいは まい回 ちがう）
    on(g, w) {
      g.w = w;
      if (!w) g.gauge(null);
    },
    total: g => `さいこう ${g.score.toFixed(2)}m`,
    setup(g) {
      g.lim = rr(0.72, 0.98);
      const B = props.baa,
        x = (g.x = BB.x - 1.9),
        z = (g.z = B.z + 4.55);
      g.y = B.g;
      g.put(x, z, 0, B.g + 0.53 - 0.42 + 0.0);
      player.pose = 'sit';
      slice.visible = true;
      g.look(x + 4, B.g + 1.9, z + 5.4, x - 0.4, B.g + 0.8, z + 1.2);
      eat(3);
    },
    clean() {
      slice.visible = false;
      stone.visible = false;
      stone.scale.setScalar(1);
    },
    again(g) {
      g.lim = rr(0.72, 0.98);
    },
    shot(g, w, i, next) {
      const q = Math.min(1, w / g.lim);
      sfx('spit');
      g.s = { t: 0, d: 1.2 + q ** 1.6 * 7.5 + rr(-0.2, 0.4), next };
      stone.visible = true;
      stone.scale.setScalar(0.45);
    },
    update(g, dt) {
      const s = g.s;
      if (!s && g.w > 0) {
        const k = g.w / g.lim;
        g.gauge(Math.min(1, g.w) + (k > 0.88 ? rr(-0.04, 0.04) : 0));
        if (k > 0.88) {
          player.tilt = rr(-0.02, 0.02);
          if (k < 1 && g.uf !== 2) g.pop('うぷ……');
          g.uf = 2;
        } else g.uf = 0;
        g.ov = k > 1 ? (g.ov || 0) + dt : 0;
        if (g.ov > 0.28) {
          g.ov = g.w = 0;
          g.gs = 'fly';
          g.gauge(null);
          g.pop('げほっ！　すいすぎ', 'ng');
          sfx('ng');
          g.after(1, () => {
            if (++g.i >= 3) g.finish(g.score);
            else {
              g.gs = 'aim';
              g.lim = rr(0.72, 0.98);
            }
          });
        }
      }
      if (!s) return;
      s.t += dt / (0.35 + s.d * 0.07);
      const k = Math.min(1, s.t);
      stone.position.set(g.x, g.y + lerp(1.1, 0.03, k) + Math.sin(k * Math.PI) * s.d * 0.13, g.z + 0.2 + s.d * k);
      if (k === 1) {
        const d = Math.round(s.d * 100) / 100;
        g.s = null;
        g.score = Math.max(g.score, d);
        g.pop(`${d.toFixed(2)}m！`, d > 7 ? 'ok' : '');
        sfx('land');
        g.after(1, s.next);
      }
    }
  })
);
add('swing', INA, 'ブランコ 大ジャンプ', 'ゆれに あわせて、左、右、と こぐ。', [74, 62, 44], {
  sec: 25,
  unit: '度',
  // ゆれる 向きに あわせて、左右に こぐ（まえ＝画面の 左）
  pad: stroke((g, d, p) => GAMES.swing.act(g, p ? -d : Math.sign(g.w) || 1), { min: 0.11, g: 'rub' }),
  setup(g) {
    const s = props.swing;
    g.th = 0.12;
    g.w = 0;
    g.pushed = 0;
    g.lw = 0;
    g.s = s;
    player.pose = 'sit';
    this.pos(g);
    g.look(s.position.x + 5.4, s.position.y - 1.6, s.position.z + 3.8, s.position.x, s.position.y - 2, s.position.z);
  },
  clean() {
    props.swing.rotation.x = 0;
  },
  act(g, d) {
    const ok = g.w * d > 0 && Math.abs(g.th) < 0.95;
    if (ok && g.pushed === d) return;
    if (ok) g.pushed = d; // ひとゆれに 1回だけ
    g.w += d * (ok ? 0.42 : 0.05);
    g.pop(ok ? 'ぐーん！' : 'ぎゃく！', ok ? 'ok' : 'ng');
    sfx(ok ? 'swish' : 'creak');
  },
  pos(g) {
    const q = g.s.position,
      L = 2.75;
    g.s.rotation.x = -g.th;
    player.pos.set(q.x, q.y - Math.cos(g.th) * L - 0.53, q.z + Math.sin(g.th) * L);
    player.face = 0;
    player.tilt = -g.th;
  },
  update(g, dt) {
    g.w += ((-9.8 / 2.75) * Math.sin(g.th) - g.w * 0.05) * dt;
    g.th += g.w * dt;
    if (Math.abs(g.th) > 1.3) {
      g.th = Math.sign(g.th) * 1.3;
      g.w = 0;
    }
    if (g.lw < 0 !== g.w < 0) {
      sfx('creak');
      g.pushed = 0;
      g.score = Math.max(g.score, Math.round(Math.abs(g.th) * 57.3));
    }
    g.lw = g.w;
    this.pos(g);
  }
});
add('senko', INA, '線香花火', '風が ふいたら、おして 手を かざす。', [36, 26, 15], {
  g: 'hold',
  unit: '秒',
  dig: 1,
  btn: 'かばう',
  hideTime: true,
  hud: g => g.t.toFixed(1) + '秒',
  setup(g) {
    const B = props.baa;
    g.put(BB.x + 0.6, B.z + 7.6, 0.3);
    player.pose = 'crouch';
    g.hp = 1;
    g.ws = 0;
    g.wt = 3;
    g.hold = false;
    g.look(BB.x + 2.1, B.g + 1.3, B.z + 9.1, BB.x + 0.75, B.g + 0.62, B.z + 7.9);
    g.hv = new THREE.Vector3();
  },
  act(g) {
    g.hold = true;
  },
  up(g) {
    g.hold = false;
  },
  update(g, dt, now) {
    g.wt -= dt;
    if (g.ws === 0 && g.wt < 0) {
      g.ws = 1;
      g.wt = Math.max(0.42, 0.7 - g.t * 0.008);
      g.pop('風が くる！', 'ng');
      sfx('launch');
    } else if (g.ws === 1 && g.wt < 0) {
      g.ws = 2;
      g.wt = rr(0.8, 1.9);
    } else if (g.ws === 2 && g.wt < 0) {
      g.ws = 0;
      g.wt = rr(1, 3.2) * Math.max(0.45, 1 - g.t / 50);
      g.pop('');
    }
    g.hp -= dt * (g.ws === 2 ? (g.hold ? 0.016 : 0.62) : g.hold ? 0.11 : 0.0125);
    player.pose = g.hold ? 'eat' : 'crouch';
    player.bones.rf.updateWorldMatrix(true, false);
    player.bones.rf.localToWorld(g.hv.set(0, -0.04, 0.02));
    const h = g.hv,
      y = h.y - 0.22,
      k = clamp(g.hp) * (g.t < 2 ? 0.3 : 1),
      wx = g.ws === 2 ? 2.4 : 0;
    g.gauge(clamp(g.hp));
    spark(h.x, y, h.z, 0, 0, 0, 0xffb060, 0.06, 0.1 + Math.sin(now * 20) * 0.015, 0);
    for (let i = 0; i < 9; i++)
      if (Math.random() < k * dt * 34) {
        const a = rr(0, 6.28),
          b = rr(-1, 1),
          s = rr(0.6, 1.6),
          q = Math.sqrt(1 - b * b);
        for (let j = 0; j < 4; j++)
          spark(
            h.x,
            y,
            h.z,
            Math.cos(a) * q * s * (1 - j * 0.16) + wx,
            b * s * (1 - j * 0.16),
            Math.sin(a) * q * s * (1 - j * 0.16),
            0xffc878,
            rr(0.12, 0.3),
            0.035,
            1.5,
            3
          );
        if (Math.random() < 0.4) sfx('spark');
      }
    if (g.hp <= 0 || g.t > 60) {
      g.score = Math.round(g.t * 10) / 10;
      spark(h.x, y, h.z, 0, 0, 0, 0xff6020, 0.5, 0.09, 9.8);
      g.finish(g.score);
      g.pop('ぽとり。');
    }
  }
});
const gobble = (id, name, rule, x, z, f, medal, food, o = {}, side = 0.7) =>
  add(
    id,
    '店と役場',
    name,
    rule,
    medal,
    mash({
      sec: 10,
      unit: '口',
      btn: o.pad ? '' : 'かぶりつく',
      g: o.pad?.g || 'mash',
      ...o,
      tired: 'のどに つまった！',
      setup(g) {
        g.put(x(), z(), f);
        const p = player.pos;
        g.look(p.x + Math.sin(f + side) * 2.6, p.y + 1.6, p.z + Math.cos(f + side) * 2.6, p.x, p.y + 1, p.z);
        player.pose = 'eat';
        if (id === 'hiya') g.actor('cook', x() - 1.5, z() - 0.4, 1.2, 'fold');
      },
      tap(g) {
        g.score++;
        player.pose = 'eat';
        if (g.n % 3 === 0) sfx('eat');
        const p = player.pos;
        spark(
          p.x + Math.sin(f) * 0.3,
          p.y + 1.15,
          p.z + Math.cos(f) * 0.3,
          rr(-1, 1),
          rr(0.5, 2),
          rr(-1, 1),
          0xf0e090,
          0.5,
          0.05
        );
        if (g.n % 12 === 0) g.pop('いい食べっぷり！', 'ok');
      },
      update() {
        player.pose = 'eat';
      },
      after() {
        eat(food);
        heal(food * 0.7);
      }
    })
  );
gobble(
  'hiya',
  '冷やし中華 はやぐい',
  'めんを 上へ 上へ すする。つめこみすぎに 注意。',
  () => 38.4,
  () => -18.6,
  0,
  [38, 30, 18],
  45,
  // 上へ はらう たびに ずずっ
  { rv: 2, hot: 0.13, pad: stroke((g, d) => d < 0 && g.def.act(g), { axis: 'y', min: 0.15, g: 'up' }) },
  -0.35
);
gobble(
  'soft',
  'ソフトクリーム とけるまえに',
  'くるくる なめる。速すぎると 頭が キーン。',
  () => PLACE.gas.x + 2,
  () => PLACE.gas.z - 7.4,
  Math.PI,
  [42, 33, 20],
  18,
  {
    rv: 2,
    hot: 0.13,
    tired: '頭が キーン！',
    // ひとまわりの 半分で ひとなめ
    pad: spin((g, a) => {
      g.lick = (g.lick || 0) + a;
      while (g.lick > 3.1) {
        g.lick -= 3.1;
        g.def.act(g);
      }
    })
  }
);
gobble(
  'tomato',
  '朝どれトマト まるかじり',
  'ボタンを 連打。ゲージが いっぱいに なる まえに 休む。',
  () => props.choku[0] + 3.2,
  () => props.choku[1],
  Math.PI / 2,
  [78, 64, 44],
  22
);
