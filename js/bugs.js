// 虫：時間と場所にあわせて主人公のまわりに現れる
import * as THREE from './three.js';
import { model } from './assets.js';
import { time, weather } from './daynight.js';
import { trunks } from './world.js';
import { heightAt, riverDist, pondR, wild, edgeDist } from './terrain.js';
import { FIELDS } from './map.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), day = () => time.hour > 6.5 && time.hour < 17.5, night = () => time.hour > 19.2 || time.hour < 5.5, inPaddy = (x, z) => FIELDS.some(f => (f.k === 'rice' || f.k === 'gold') && Math.hypot(f.x - x, f.z - z) < f.w * .55);
// where: tree=木の幹 / air=飛ぶ / ground=草むら。r=めずらしさ(1〜5) cm=大きさ s=ゲームの中での大きさ yen=売るとき
const nearWater = (x, z) => riverDist(x, z) < 20 || pondR(x, z) < 1.7, woods = (x, z) => wild(x, z) > -6, hr = (a, b) => () => time.hour > a && time.hour < b, dawn = () => night() || time.hour < 7.5;
export const BUGS = {
  minmin: { name: 'ミンミンゼミ', r: 1, cm: [5.7, 6.6], yen: 20, m: 'cicada', tint: [.8, 1.25, .95], where: 'tree', when: hr(6.5, 15), w: 3, at: '木の みき', hour: '朝〜昼すぎ', note: '「ミーンミンミン」と 鳴く、夏の 主役。すきとおった 羽に、黒と 緑の もよう。近づくと、ぴたっと 鳴きやむ。' },
  abura: { name: 'アブラゼミ', r: 1, cm: [5.3, 6.2], yen: 20, m: 'cicada', tint: [1.6, .9, .6], where: 'tree', when: hr(10, 18.5), w: 3, at: '木の みき', hour: '昼〜夕方', note: '「ジリジリジリ」と、油で あげるような 声。羽が 茶色くて すきとおらない セミは、世界でも めずらしい。' },
  tsukutsuku: { name: 'ツクツクボウシ', r: 2, cm: [4.0, 4.8], yen: 50, m: 'cicada', tint: [.75, 1.15, .6], s: .82, where: 'tree', when: hr(13, 18.8), w: 1.5, at: '木の みき', hour: '午後', note: '「オーシンツクツク」が 聞こえたら、夏休みも あと半分。歌に 出だしと 終わりが ある。' },
  higurashi: { name: 'ヒグラシ', r: 2, cm: [4.1, 5.0], yen: 60, m: 'cicada', tint: [.9, 1.5, .9], where: 'tree', when: () => time.hour > 16.5 && time.hour < 19.5 || time.hour < 6.8, w: 4, at: '森に 近い 木', hour: '夕方・夜明け', note: '「カナカナカナ……」と すずしい 声。聞くと、なぜか 家に 帰りたくなる。' },
  kuma: { name: 'クマゼミ', r: 3, cm: [6.0, 7.0], yen: 90, m: 'cicada', tint: [.45, .5, .48], s: 1.15, where: 'tree', when: hr(6.5, 11), w: 1, at: '日あたりの いい木', hour: '午前中', note: '日本で いちばん 大きな セミの なかま。「シャアシャア」と、朝から 大合唱。' },
  kabuto: { name: 'カブトムシ', r: 3, cm: [4.0, 8.5], yen: 200, m: 'beetle', where: 'tree', broad: 1, when: dawn, w: 2.6, at: '広い葉の 木', hour: '夜〜早朝', note: '虫の 王さま。自分の 体重の 20倍の ものを 引っぱれる。角の 長さを 友だちと くらべよう。' },
  kuwagata: { name: 'ノコギリクワガタ', r: 3, cm: [3.5, 7.4], yen: 220, m: 'stag', where: 'tree', broad: 1, when: dawn, w: 1.8, at: '広い葉の 木', hour: '夜〜早朝', note: '水牛の 角みたいに まがった 大あご。おこると、体を 起こして 立ちむかってくる。' },
  miyama: { name: 'ミヤマクワガタ', r: 4, cm: [4.5, 7.8], yen: 500, m: 'stag', tint: [1.7, 1.2, .8], s: 1.08, where: 'tree', broad: 1, when: dawn, ok: t => woods(t.x, t.z), w: .8, at: '山の 木', hour: '夜〜早朝', note: '「深山」と 書いて ミヤマ。すずしい 山が すき。頭の 後ろに、耳のような 出っぱりが ある。' },
  kokuwa: { name: 'コクワガタ', r: 2, cm: [2.2, 5.4], yen: 80, m: 'stag', tint: [.5, .45, .45], s: .7, where: 'tree', broad: 1, when: dawn, w: 2.2, at: '広い葉の 木', hour: '夜〜早朝', note: '小さいけれど 長生き。冬を こして、3年 生きることも ある。' },
  tamamushi: { name: 'タマムシ', r: 5, cm: [2.5, 4.1], yen: 800, m: 'beetle', tint: [.25, 2.6, 1], s: .62, where: 'tree', broad: 1, when: hr(10, 15.5), w: .35, at: '広い葉の 木の 高い所', hour: 'まひるの 晴れた日', note: '金緑に にじ色の すじ。1300年前の「玉虫厨子」の かざりにも 使われた、生きた 宝石。' },
  kanabun: { name: 'カナブン', r: 1, cm: [2.2, 3.0], yen: 30, m: 'beetle', tint: [1.9, 1.6, .5], s: .5, where: 'tree', broad: 1, when: day, w: 2, at: '広い葉の 木', hour: '昼', note: '木の しるに 集まる。前の 羽を とじたまま、後ろの 羽だけで ブーンと とぶ。' },
  kamikiri: { name: 'ゴマダラカミキリ', r: 2, cm: [2.5, 3.5], yen: 90, m: 'stag', tint: [.35, .38, .45], s: .62, where: 'tree', when: day, w: 1.2, at: '木の みき', hour: '昼', note: '黒い 背中に、白い 星。体より 長い ひげが じまん。つかむと「キイキイ」と 鳴く。' },
  akiakane: { name: 'アキアカネ', r: 1, cm: [3.2, 4.6], yen: 20, m: 'dragonfly', wing: 1, where: 'air', when: hr(7, 18.8), ok: inPaddy, w: 6, y: [1.0, 1.9], sp: 1.9, at: '田んぼの 上', hour: '朝〜夕方', note: '夏は 山ですごし、秋に 赤くなって 里に おりてくる。「赤とんぼ」と よばれる トンボ。' },
  shiokara: { name: 'シオカラトンボ', r: 1, cm: [4.7, 6.1], yen: 30, m: 'dragonfly', tint: [.7, 1.8, 6], wing: 1, where: 'air', when: day, w: 2, y: [.8, 1.7], sp: 2.6, at: 'どこでも', hour: '昼', note: '塩を ふったような、白っぽい 青。同じ場所に もどってくるので、まちぶせが こつ。' },
  haguro: { name: 'ハグロトンボ', r: 2, cm: [5.4, 6.8], yen: 70, m: 'dragonfly', tint: [.12, 1.1, .7], dark: 1, wing: 1, where: 'air', when: day, ok: (x, z) => riverDist(x, z) < 22, w: 2, y: [.6, 1.2], sp: 1.1, at: '川の そば', hour: '昼', note: 'まっ黒な 羽を ひらひら。とまるとき、ゆっくり 羽を とじたり 開いたり する。神さまの 使いとも いう。' },
  ginyanma: { name: 'ギンヤンマ', r: 4, cm: [6.5, 8.4], yen: 400, m: 'oniyanma', tint: [.6, 1.7, .9], wing: 1, where: 'air', when: day, ok: (x, z) => pondR(x, z) < 1.9, w: 1, y: [1.1, 2], sp: 5.6, at: '池の 上', hour: '昼', note: '池の 上を 行ったり 来たり、パトロール。時速 60キロ とも いわれる。' },
  oniyanma: { name: 'オニヤンマ', r: 4, cm: [8.2, 11.4], yen: 450, m: 'oniyanma', wing: 1, where: 'air', when: day, ok: (x, z) => riverDist(x, z) < 18 || wild(x, z) > -10, w: 1.3, y: [1.3, 2.1], sp: 5.2, at: '川や 山道', hour: '昼', note: '日本一 大きな トンボ。幼虫は 川の底で 5年も くらす。ハチさえ つかまえて 食べる。' },
  monshiro: { name: 'モンシロチョウ', r: 1, cm: [4.5, 6.0], yen: 20, m: 'whitefly', flap: 1, where: 'air', when: day, w: 2, y: [.6, 1.4], sp: 1.3, at: '野原や 畑', hour: '昼', note: 'キャベツが 大すき。羽の 黒い もんが 目じるし。' },
  ageha: { name: 'アゲハチョウ', r: 2, cm: [6.5, 9.0], yen: 60, m: 'swallowtail', flap: 1, where: 'air', when: day, w: 1.6, y: [.9, 1.8], sp: 1.7, at: '野原や 庭', hour: '昼', note: '幼虫は みかんの 葉を 食べる。いつも 同じ 道を とぶので「チョウの 道」が ある。' },
  karasu: { name: 'カラスアゲハ', r: 3, cm: [8.0, 12.0], yen: 200, m: 'swallowtail', tint: [.12, .3, .5], s: 1.15, flap: 1, where: 'air', when: day, ok: woods, w: 1.1, y: [1, 2], sp: 2.4, at: '山の 近く', hour: '昼', note: '黒い 羽が、光の 向きで 青や 緑に かがやく。水たまりに 水を のみに くる。' },
  oomurasaki: { name: 'オオムラサキ', r: 5, cm: [7.5, 11.0], yen: 1000, m: 'swallowtail', tint: [.5, .32, 1.5], s: 1.2, flap: 1, where: 'air', when: hr(9, 16), ok: (x, z) => wild(x, z) > 0, w: .4, y: [1.4, 2.2], sp: 3.4, at: '深い 森', hour: '昼', note: '日本の 国蝶。紫の 羽を もつのは オスだけ。スズメバチを 追いはらうほど 力が 強い。' },
  bocy: { name: 'ボッキディウム・チンチンナブリフェルム', r: 5, cm: [.4, .6], yen: 2400, m: 'bocy', s: .058, where: 'tree', when: day, w: .55, at: '木の みき', hour: '昼', note: '本当に いる 虫。南アメリカの ツノゼミの なかまで、頭の 上に 丸い 玉が 4つ。名前は「すずを つけた 小さな もの」という 意味。なぜ 日向町に いるのかは なぞ。' },
  batta: { name: 'ショウリョウバッタ', r: 1, cm: [4.0, 8.0], yen: 30, m: 'hopper', where: 'ground', when: hr(6, 19), w: 2, at: '草むら', hour: '昼', note: 'とぶとき「キチキチキチ」と 鳴る。後ろ足を そろえて 持つと、おじぎを する。' },
  tonosama: { name: 'トノサマバッタ', r: 3, cm: [3.5, 6.5], yen: 150, m: 'hopper', tint: [1.1, .85, .6], s: 1.1, hop: 1.7, where: 'ground', when: hr(8, 18), w: 1, at: '広い 草むら', hour: '昼', note: '一回で 50メートル とぶことも ある、バッタの 殿さま。そっと 近づかないと、すぐ にげる。' },
  kirigirisu: { name: 'キリギリス', r: 2, cm: [2.5, 4.0], yen: 90, m: 'hopper', tint: [.7, 1.05, .55], s: .9, where: 'ground', when: hr(10, 17), w: 1.1, at: '草むらの おく', hour: 'まひる', note: '「ギーッ、チョン」。暑い ほど 元気に 鳴く。かむ力が 強いので 注意。' },
  kamakiri: { name: 'オオカマキリ', r: 3, cm: [6.8, 9.5], yen: 180, m: 'hopper', tint: [.85, 1.25, .5], s: 1.35, hop: .5, where: 'ground', when: hr(7, 18), w: .8, at: '草むら', hour: '昼', note: '草に 化けて、じっと 待つ 名ハンター。どこから 見ても 目が 合う。' },
  tento: { name: 'ナナホシテントウ', r: 1, cm: [.5, .9], yen: 20, m: 'beetle', tint: [6, .7, .3], s: .32, hop: .35, where: 'ground', when: day, w: 1.4, at: '草むら', hour: '昼', note: '星は ぜんぶで 七つ。上へ 上へと のぼって、てっぺんから とびたつ。' },
  koorogi: { name: 'エンマコオロギ', r: 2, cm: [2.6, 3.2], yen: 50, m: 'hopper', tint: [.26, .2, .17], s: .7, where: 'ground', when: night, w: 2.2, at: '草むら', hour: '夜', note: '「コロコロリー」。えんま大王みたいな 顔だけど、歌は いちばん やさしい。' },
  hotaru: { name: 'ゲンジボタル', r: 3, cm: [1.2, 2.0], yen: 0, m: null, where: 'air', when: hr(19.5, 27.5), ok: nearWater, w: 7, y: [.7, 1.7], sp: .5, glow: 1, at: '川や 池の そば', hour: '夜', note: 'おしりの 光で 会話する。大人に なると、水しか のまない。見たら、はなしてあげよう。' }
};
const live = [], tinted = {}; let scene, acc = 0, glowTex; const SCALE = 1.9;
export function initBugs(s) { scene = s; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#d8ff70'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
function body(k) {
  const d = BUGS[k], g = new THREE.Group(); g.scale.setScalar(SCALE * (d.s || 1));
  if (d.glow) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8ff60, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(.16); g.add(s); g.userData.glow = s; return g; }
  g.userData.w = []; const add = (n, sx) => { const m = model(n); m.scale.x = sx; m.children.forEach(c => { c.castShadow = false; if (d.tint) { const q = k + c.material.uuid; c.material = tinted[q] ||= Object.assign(c.material.clone(), { color: new THREE.Color(...d.tint) }); } }); g.add(m); return m; };
  if (d.flap) g.userData.w = [add(d.m, 1), add(d.m, -1)]; else { add(d.m, 1); if (d.wing) { const tint = d.tint; d.tint = d.dark ? [.12, .12, .14] : null; g.userData.w = [add('dfwing', d.m === 'oniyanma' ? 1.7 : 1), add('dfwing', d.m === 'oniyanma' ? -1.7 : -1)]; d.tint = tint; } }
  return g;
}
function spawn(p) {
  const ks = Object.keys(BUGS).filter(k => BUGS[k].when() && (weather.rain < .3)); if (!ks.length) return;
  let t = R() * ks.reduce((s, k) => s + BUGS[k].w, 0), k = ks[0]; for (const q of ks) if ((t -= BUGS[q].w) < 0) { k = q; break; }
  const d = BUGS[k], b = { k, d, x: 0, y: 0, z: 0, a: R() * 6.28, t: R() * 9, flee: 0 };
  if (d.where === 'tree') {
    const c = trunks.filter(t => { const q = Math.hypot(t.x - p.x, t.z - p.z); return q > 7 && q < 30 && (!d.broad || t.broad) && (!d.ok || d.ok(t)) && !live.some(l => l.tree === t); }); if (!c.length) return; const tr = c[R() * c.length | 0]; b.tree = tr;
    b.a = Math.atan2(p.x - tr.x, p.z - tr.z) + rr(-.9, .9); const r = tr.broad ? tr.r * .93 : tr.r * .85; b.x = tr.x + Math.sin(b.a) * r; b.z = tr.z + Math.cos(b.a) * r; b.y = tr.y + rr(1.05, 1.75);
  } else {
    const a = R() * 6.28, r = rr(9, 26); b.x = p.x + Math.cos(a) * r; b.z = p.z + Math.sin(a) * r; if (edgeDist(b.x, b.z) > 240 || (d.ok && !d.ok(b.x, b.z)) || (d.where === 'ground' && (riverDist(b.x, b.z) < 13 || pondR(b.x, b.z) < 1.1 || inPaddy(b.x, b.z)))) return;
    b.y = d.where === 'ground' ? heightAt(b.x, b.z) + .05 : Math.max(heightAt(b.x, b.z), -.7) + rr(...d.y); b.hx = b.x; b.hz = b.z; b.hy = b.y;
  }
  b.g = body(k); scene.add(b.g); live.push(b);
}
// すぐ 近くの 木に とまらせる（開発者メニュー）
export function summon(k) { const p = player_(), c = trunks.filter(t => { const q = Math.hypot(t.x - p.x, t.z - p.z); return q > 3; }).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return null; const d = BUGS[k], r = c.broad ? c.r * .93 : c.r * .85, a = Math.atan2(p.x - c.x, p.z - c.z), b = { k, d, a, tree: c, x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, y: c.y + 1.35, t: 0, flee: 0 }; b.g = body(k); scene.add(b.g); live.push(b); return b; }
let last_ = { x: 0, z: 0 }; const player_ = () => last_;
const kill = i => { scene.remove(live[i].g); live.splice(i, 1); };
export function updateBugs(dt, p, speed, onFlee) {
  last_ = p;  acc += dt; if (acc > .22) { acc = 0; if (live.length < 16) spawn(p); }
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i], d = b.d, g = b.g, u = g.userData, q = Math.hypot(b.x - p.x, b.z - p.z); b.t += dt;
    if (q > 42 || (b.flee > 2.6) || (!d.when() && q > 14)) { kill(i); continue; }
    if (!b.flee && !d.glow && q < 2.1 + d.r * .45 && speed > 4.4 - d.r * .42 && (speed > 4.2 || R() < dt * (.5 + d.r * .35))) { b.flee = .01; b.a = Math.atan2(b.x - p.x, b.z - p.z) + rr(-.5, .5); onFlee(b); }   // 走ると にげる。めずらしい虫は、歩いても 気づく
    if (b.flee) { b.flee += dt; const s = (d.where === 'ground' ? 3 : 5.5) * (d.hop || 1); b.x += Math.sin(b.a) * s * dt; b.z += Math.cos(b.a) * s * dt; b.y += (d.where === 'ground' ? Math.cos(b.flee * 3) * 2.2 : 2.6) * dt; g.position.set(b.x, b.y, b.z); g.rotation.set(0, b.a + Math.PI, 0); }
    else if (d.where === 'tree') { g.position.set(b.x, b.y, b.z); g.rotation.set(Math.PI / 2, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = b.a; g.rotation.x = Math.PI / 2; g.rotation.z = Math.sin(b.t * .3) * .3; }
    else if (d.where === 'ground') { g.position.set(b.x, b.y, b.z); g.rotation.y = b.a; if (q < 3 && R() < dt * (.35 + d.r * .25)) { b.flee = .01; b.a = Math.atan2(b.x - p.x, b.z - p.z); } }
    else {
      const s = d.sp, hov = d.wing && Math.sin(b.t * .7 + i) > .55 ? .1 : 1; b.a += (Math.sin(b.t * .9 + i * 2) * 1.2 + (Math.hypot(b.x - b.hx, b.z - b.hz) > 5 ? 1.6 : 0)) * dt * hov; b.x += Math.sin(b.a) * s * dt * hov; b.z += Math.cos(b.a) * s * dt * hov;
      b.y = b.hy + Math.sin(b.t * (d.flap ? 3.1 : 1.1)) * (d.flap ? .22 : .12); g.position.set(b.x, b.y, b.z); g.rotation.y = b.a + Math.PI;
    }
    if (u.w?.length) { const f = d.flap ? Math.sin(b.t * 17) * 1.1 + .15 : Math.sin(b.t * 60) * .3; u.w[0].rotation.z = f; u.w[1].rotation.z = -f; }
    if (u.glow) u.glow.material.opacity = Math.max(.05, Math.sin(b.t * 1.7)) ** 2;
  }
}
export function netHit(p, face) {       // あみの届く範囲にいる、いちばん近い虫
  const x = p.x + Math.sin(face) * 1.05, z = p.z + Math.cos(face) * 1.05; let best = -1, bd = 1.35;
  live.forEach((b, i) => { const d = Math.hypot(b.x - x, b.z - z); if (d < bd && Math.abs(b.y - p.y - 1.2) < 1.7) { bd = d; best = i; } });
  if (best < 0) return null; const k = live[best].k; kill(best); return k;
}
export function nearestBug(p, r = 2.6) { let b = null; for (const l of live) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < r && !l.flee && Math.abs(l.y - p.y - 1.2) < 1.7) { r = d; b = l; } } return b; }
export const bugsLive = live;
