// 虫：時間と場所にあわせて主人公のまわりに現れる
import * as THREE from './three.js';
import { model } from './assets.js';
import { time, weather } from './daynight.js';
import { trunks } from './world.js';
import { heightAt, riverDist, pondR, wild, edgeDist } from './terrain.js';
import { FIELDS } from './map.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), day = () => time.hour > 6.5 && time.hour < 17.5, night = () => time.hour > 19.2 || time.hour < 5.5, inPaddy = (x, z) => FIELDS.some(f => (f.k === 'rice' || f.k === 'gold') && Math.hypot(f.x - x, f.z - z) < f.w * .55);
// where: tree=木の幹 / air=飛ぶ / ground=草むら
export const BUGS = {
  minmin: { name: 'ミンミンゼミ', m: 'cicada', where: 'tree', when: () => time.hour > 6.5 && time.hour < 15, w: 3, note: '近づくと、ぴたっと鳴きやむ。' },
  abura: { name: 'アブラゼミ', m: 'cicada', tint: [1.6, .9, .6], where: 'tree', when: () => time.hour > 10 && time.hour < 18.5, w: 3, note: 'にぎやかな夏の午後の声。' },
  higurashi: { name: 'ヒグラシ', m: 'cicada', tint: [.9, 1.5, .9], where: 'tree', when: () => time.hour > 16.5 && time.hour < 19.5 || time.hour < 6.8, w: 4, note: '夕方と夜明けに、カナカナと鳴く。' },
  kabuto: { name: 'カブトムシ', m: 'beetle', where: 'tree', broad: 1, when: () => night() || time.hour < 7.5, w: 3, note: '夜から早朝、広い葉の木にいた。大物だ！' },
  kuwagata: { name: 'ノコギリクワガタ', m: 'stag', where: 'tree', broad: 1, when: () => night() || time.hour < 7.5, w: 2, note: 'はさまれないように、そっと持つ。' },
  akiakane: { name: 'アキアカネ', m: 'dragonfly', wing: 1, where: 'air', when: () => time.hour > 7 && time.hour < 18.8, ok: inPaddy, w: 6, y: [1.0, 1.9], sp: 1.6, note: '田んぼの上に、群れていた。' },
  shiokara: { name: 'シオカラトンボ', m: 'dragonfly', tint: [.7, 1.8, 6], wing: 1, where: 'air', when: day, w: 2, y: [.8, 1.7], sp: 2.2, note: '水辺が好きな、青いトンボ。' },
  oniyanma: { name: 'オニヤンマ', m: 'oniyanma', wing: 1, where: 'air', when: day, ok: (x, z) => riverDist(x, z) < 18 || pondR(x, z) < 1.6 || wild(x, z) > -10, w: 1.6, y: [1.3, 2.1], sp: 4.6, note: '日本一大きなトンボ。はやい！' },
  ageha: { name: 'アゲハチョウ', m: 'swallowtail', flap: 1, where: 'air', when: day, w: 1.8, y: [.9, 1.8], sp: 1.2, note: '花から花へ、ひらひら。' },
  monshiro: { name: 'モンシロチョウ', m: 'whitefly', flap: 1, where: 'air', when: day, w: 2, y: [.6, 1.4], sp: 1, note: 'キャベツ畑の常連さん。' },
  batta: { name: 'ショウリョウバッタ', m: 'hopper', where: 'ground', when: () => time.hour > 6 && time.hour < 19, w: 2, note: '草むらから、キチキチと跳んだ。' },
  hotaru: { name: 'ゲンジボタル', m: null, where: 'air', when: () => time.hour > 19.5 && time.hour < 27.5, ok: (x, z) => riverDist(x, z) < 16 || pondR(x, z) < 1.7, w: 7, y: [.7, 1.7], sp: .5, glow: 1, note: '手の中で、ゆっくり光った。見たら、はなしてあげる。' }
};
const live = []; let scene, acc = 0, glowTex; const SCALE = 1.9;
export function initBugs(s) { scene = s; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#d8ff70'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
function body(k) {
  const d = BUGS[k], g = new THREE.Group(); g.scale.setScalar(SCALE);
  if (d.glow) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8ff60, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(.16); g.add(s); g.userData.glow = s; return g; }
  g.userData.w = []; const add = (n, sx) => { const m = model(n); m.scale.x = sx; m.children.forEach(c => { c.castShadow = false; if (d.tint) { c.material = c.material.clone(); c.material.color.setRGB(...d.tint); } }); g.add(m); return m; };
  if (d.flap) g.userData.w = [add(d.m, 1), add(d.m, -1)]; else { add(d.m, 1); if (d.wing) { const tint = d.tint; d.tint = null; g.userData.w = [add('dfwing', d.m === 'oniyanma' ? 1.7 : 1), add('dfwing', d.m === 'oniyanma' ? -1.7 : -1)]; d.tint = tint; } }
  return g;
}
function spawn(p) {
  const ks = Object.keys(BUGS).filter(k => BUGS[k].when() && (weather.rain < .3)); if (!ks.length) return;
  let t = R() * ks.reduce((s, k) => s + BUGS[k].w, 0), k = ks[0]; for (const q of ks) if ((t -= BUGS[q].w) < 0) { k = q; break; }
  const d = BUGS[k], b = { k, d, x: 0, y: 0, z: 0, a: R() * 6.28, t: R() * 9, flee: 0 };
  if (d.where === 'tree') {
    const c = trunks.filter(t => { const q = Math.hypot(t.x - p.x, t.z - p.z); return q > 7 && q < 30 && (!d.broad || t.broad) && !live.some(l => l.tree === t); }); if (!c.length) return; const tr = c[R() * c.length | 0]; b.tree = tr;
    b.a = Math.atan2(p.x - tr.x, p.z - tr.z) + rr(-.9, .9); const r = tr.broad ? tr.r * .93 : tr.r * .85; b.x = tr.x + Math.sin(b.a) * r; b.z = tr.z + Math.cos(b.a) * r; b.y = tr.y + rr(1.05, 1.75);
  } else {
    const a = R() * 6.28, r = rr(9, 26); b.x = p.x + Math.cos(a) * r; b.z = p.z + Math.sin(a) * r; if (edgeDist(b.x, b.z) > 240 || (d.ok && !d.ok(b.x, b.z)) || (d.where === 'ground' && (riverDist(b.x, b.z) < 13 || pondR(b.x, b.z) < 1.1 || inPaddy(b.x, b.z)))) return;
    b.y = d.where === 'ground' ? heightAt(b.x, b.z) + .05 : Math.max(heightAt(b.x, b.z), -.7) + rr(...d.y); b.hx = b.x; b.hz = b.z; b.hy = b.y;
  }
  b.g = body(k); scene.add(b.g); live.push(b);
}
const kill = i => { scene.remove(live[i].g); live.splice(i, 1); };
export function updateBugs(dt, p, speed, onFlee) {
  acc += dt; if (acc > .22) { acc = 0; if (live.length < 16) spawn(p); }
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i], d = b.d, g = b.g, u = g.userData, q = Math.hypot(b.x - p.x, b.z - p.z); b.t += dt;
    if (q > 42 || (b.flee > 2.6) || (!d.when() && q > 14)) { kill(i); continue; }
    if (!b.flee && q < 2.6 && speed > 4.2 && !d.glow) { b.flee = .01; b.a = Math.atan2(b.x - p.x, b.z - p.z) + rr(-.5, .5); onFlee(b); }   // 走って近づくと逃げる
    if (b.flee) { b.flee += dt; const s = d.where === 'ground' ? 3 : 5.5; b.x += Math.sin(b.a) * s * dt; b.z += Math.cos(b.a) * s * dt; b.y += (d.where === 'ground' ? Math.cos(b.flee * 3) * 2.2 : 2.6) * dt; g.position.set(b.x, b.y, b.z); g.rotation.set(0, b.a + Math.PI, 0); }
    else if (d.where === 'tree') { g.position.set(b.x, b.y, b.z); g.rotation.set(Math.PI / 2, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = b.a; g.rotation.x = Math.PI / 2; g.rotation.z = Math.sin(b.t * .3) * .3; }
    else if (d.where === 'ground') { g.position.set(b.x, b.y, b.z); g.rotation.y = b.a; if (q < 3 && R() < dt * .8) { b.flee = .01; b.a = Math.atan2(b.x - p.x, b.z - p.z); } }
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
