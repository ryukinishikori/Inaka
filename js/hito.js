// 村の 外や 建物の 中に いる 人。話しかけると こたえる（会話の しくみは sumu.js の 住人と 同じ）
import * as THREE from './three.js';
import { PEOPLE, MAT, model, hasModel } from './assets.js';
import { Rig, POSE } from './rig.js';
import { join } from './sumu.js';
import { player } from './player.js';
import { onHead } from './parts.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const ALL = [];
// 服の 色だけ かえた 材料
const tints = {};
function dye(r, body, c) {
  const k = body + c;
  const m = (tints[k] ||= MAT['p_' + body].clone());
  m.color.copy(MAT['p_' + body].color).multiply(new THREE.Color(...c));
  r.mesh.material = m;
}
// がいこつ用：服は そのまま、肌の 色だけ 骨の 色に
function honeMat(body) {
  return (tints[body + 'hone'] ||= (() => {
    const m = MAT['p_' + body].clone();
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { vec3 q = diffuseColor.rgb; float r = max(q.r, .001), e = q.g / r;
          float k = smoothstep(.38, .48, e) * (1. - smoothstep(.74, .82, e)) * (1. - smoothstep(.66, .8, q.b / r)) * smoothstep(.1, .2, r);
          diffuseColor.rgb = mix(q, vec3(.98, .94, .82) * (.35 + .65 * r), k); }`
      );
    };
    m.customProgramCacheKey = () => 'hone';
    return m;
  })());
}
// mado = 窓口や 台の むこうに いる 人
// o = { k, body, name, at:[x, y, z, 向き], s:大きさ, tint, pose, seat, lines, deal, pitch, R, walk:[[x,z]…], sp, on:()=>いるか, hone:がいこつの 頭の 大きさ, put(rig, group) }
export function hito(o) {
  const n = { ...o, g: null, r: null, t: Math.random() * 20, i: 0, wait: 0 };
  ALL.push(n);
  return n;
}
function build(n, scene) {
  const g = new THREE.Group(),
    r = new Rig(n.body),
    s = n.s || 1,
    [x, y, z, f] = n.at;
  g.add(r.root);
  g.scale.setScalar(s);
  g.position.set(x, y, z);
  g.rotation.y = f;
  scene.add(g);
  if (n.hone) {
    r.mesh.material = honeMat(n.body);
    wear(r, 'd_hone', 0.07, 0.005, n.hone);
  } else if (n.tint) dye(r, n.body, n.tint);
  n.g = g;
  n.r = r;
  n.face = f;
  n.put?.(r, g, n);
  const L = typeof n.lines === 'function' ? n.lines : () => n.lines;
  n.p = join(n.k, {
    id: 'hito_' + n.k,
    label: n.name,
    g,
    pos: g.position,
    tall: (r.top + 0.42) * s + (n.seat ? n.seat - 0.5 : 0),
    R: n.R ?? 1 + 0.35 * s,
    pitch: n.pitch ?? 1,
    deal: n.deal,
    mado: n.mado,
    li: Math.floor(Math.random() * L().length),
    lines: L,
    face: f
  });
}
// めがね・サングラスなどを 顔に
export const wear = (r, name, y = 0.03, z = 0.1, s = 1) => {
  if (!hasModel(name)) return;
  const m = model(name, onHead(r));
  m.position.set(0, y, z);
  m.scale.setScalar(s);
  return m;
};
// near = いる 場所の 人だけ 動かす 距離
export function updateHito(dt, scene, near = 70) {
  const p = player.pos;
  for (const n of ALL) {
    const [x, , z] = n.g ? [n.g.position.x, 0, n.g.position.z] : [n.at[0], 0, n.at[2]],
      d = Math.hypot(x - p.x, z - p.z),
      on = d < (n.far || near) && (!n.on || n.on());
    if (!n.g) {
      if (!on || !PEOPLE[n.body]) continue;
      build(n, scene);
    }
    n.g.visible = on;
    if (!on) continue;
    const r = n.r,
      g = n.g,
      q = n.p;
    n.t += dt;
    q.talkT = Math.max(0, q.talkT - dt);
    const talk = q.stay > 10; // ぼくと 話して いる
    if (q.stay > 0 && q.stay <= 10) q.stay -= dt;
    let v = 0,
      f = n.at[3];
    if (n.walk && !talk && !(q.stay > 0)) {
      if ((n.wait -= dt) < 0) {
        const [wx, wz, rest = 0] = n.walk[n.i],
          dx = wx - g.position.x,
          dz = wz - g.position.z,
          e = Math.hypot(dx, dz);
        if (e < 0.25) {
          n.i = (n.i + 1) % n.walk.length;
          n.wait = rest;
          n.stand = n.walk[n.i === 0 ? n.walk.length - 1 : n.i - 1][3];
        } else {
          v = (n.sp || 1.1) * (n.s || 1);
          f = Math.atan2(dx, dz);
          const m = Math.min(e, v * dt);
          g.position.x += (dx / e) * m;
          g.position.z += (dz / e) * m;
          if (n.floor) g.position.y = n.floor(g.position.x, g.position.z);
        }
      } else f = n.stand ?? n.face;
    } else if (n.walk) f = n.face;
    if (talk && !n.seat && !n.fix) f = Math.atan2(p.x - g.position.x, p.z - g.position.z);
    n.face += wrap(f - n.face) * (1 - Math.exp(-dt * 6));
    g.rotation.y = q.face = n.face;
    if (v) r.walk(dt, v / (n.s || 1), r.top / 1.5);
    else {
      const k = talk && !n.seat ? 'talk' : n.pose || 'idle',
        P = n.act && !(talk && !n.seat) ? n.act(n.t) : (POSE[k] || POSE.idle)(n.t),
        a = Math.atan2(p.x - g.position.x, p.z - g.position.z);
      r.set({ ...(k === 'talk' ? POSE.idle(n.t) : {}), ...P }, 9, dt);
      // 近くの ぼくを 目で おう
      const want = d < 6 && !n.blind ? Math.max(-1, Math.min(1, wrap(a - n.face))) : 0;
      n.hy = damp(n.hy || 0, want, 5, dt);
      r.c.hy += (n.hy - r.c.hy) * Math.min(1, dt * 8);
    }
    r.apply(v ? null : (n.seat ?? null));
    n.step?.(dt, n.t, n);
  }
}
export const hitoDbg = ALL;
