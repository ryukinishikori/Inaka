// おしゃれ：ミニゲームの メダルを あつめると、服・ぼうしの リボン・虫あみ・自転車が ふえる
// メダルの 点：銅 1点・銀 2点・金 3点（同じ ゲームは いちばん よい メダルだけ）
import * as THREE from './three.js';
import { MAT } from './assets.js';
import { LS } from './store.js';
import { el, btn, drawWin } from './win.js';
import { sfx } from './audio.js';

// [キー, 名前, 色, いる点, 効き目の 説明]
export const SETS = {
  top: {
    t: 'シャツ',
    L: [
      ['white', 'しろ', 0xffffff, 0],
      ['mizu', 'みずいろ', 0x8cc8ea, 2],
      ['ki', 'ひまわり', 0xf2c230, 6],
      ['midori', 'わかば', 0x6fae4e, 12],
      ['aka', 'まつりの 赤', 0xd2402e, 22],
      ['kuro', 'よるの 黒', 0x3a3d46, 40],
      ['kin', 'でんせつの 金', 0xe8b430, 90]
    ]
  },
  bottom: {
    t: 'ズボン',
    L: [
      ['kon', 'こんいろ', 0x27426e, 0],
      ['cha', 'カーキ', 0x8a7648, 4],
      ['hai', 'グレー', 0x70757c, 10],
      ['aka', 'えんじ', 0x8a2c34, 26],
      ['shiro', 'まっしろ', 0xe6e6de, 50]
    ]
  },
  band: {
    t: 'リボンと くつ',
    L: [
      ['ai', 'あい色', 0x2c5a9a, 0],
      ['midori', 'みどり', 0x3a8a50, 3],
      ['daidai', 'だいだい', 0xe07a28, 8],
      ['hayai', 'いだてんの 白', 0xf0f0ea, 18, '歩くのも 走るのも 少し はやい'],
      ['kin', 'きん', 0xe0b040, 60, '歩くのも 走るのも 少し はやい']
    ]
  },
  net: {
    t: '虫あみ',
    L: [
      ['shiro', 'ふつうの あみ', 0xffffff, 0],
      ['ao', 'あおい あみ', 0x58b0f0, 5],
      ['ooki', 'おおきな あみ', 0xffb040, 15, 'とおくの 虫にも とどく'],
      ['kin', 'きんの あみ', 0xffd23c, 75, 'もっと とおくの 虫にも とどく']
    ]
  },
  bike: {
    t: '自転車',
    L: [
      ['ao', 'あお', 0x214d85, 0],
      ['aka', 'あか', 0xb02a24, 7],
      ['midori', 'みどり', 0x2f7a4a, 14],
      ['kuro', 'くろ', 0x26282c, 20],
      ['gear', 'きいろの 変速つき', 0xe6b21e, 30, 'スピードが 出る'],
      ['gin', 'ぎん', 0xc4ccd2, 110, 'もっと スピードが 出る']
    ]
  }
};
const s = LS.get('natsu-look', {}),
  on = {},
  find = (k, id) => SETS[k].L.find(q => q[0] === id);
let medals = () => ({}),
  seen = Number(s.seen) || 0;
for (const k in SETS) on[k] = typeof s[k] === 'string' && find(k, s[k]) ? s[k] : SETS[k].L[0][0];
const save = () => LS.set('natsu-look', { ...on, seen });
export const points = () => Object.values(medals()).reduce((a, o) => a + (o.m || 0), 0);
export const wear = k => on[k];

/* ---------- 効き目 ---------- */
export const reachK = () => ({ ooki: 1.25, kin: 1.5 })[on.net] || 1,
  footK = () => ({ hayai: 1.1, kin: 1.1 })[on.band] || 1,
  bikeK = () => ({ gear: 1.15, gin: 1.25 })[on.bike] || 1;

/* ---------- 色を ぬる ---------- */
const U = {
  kT: { value: new THREE.Color(1, 1, 1) },
  kB: { value: new THREE.Color() },
  kR: { value: new THREE.Color() }
};
const KAO = { kH: { value: new THREE.Vector4(0, 0, 0, 0) }, kHi: { value: 0 } };
export function hideHead(rig, on) {
  const k = rig.mesh.skeleton,
    i = k.bones.indexOf(rig.b.head.o),
    p = new THREE.Vector3().setFromMatrixPosition(k.boneInverses[i].clone().invert());
  p.applyMatrix4(rig.mesh.bindMatrix.clone().invert());
  KAO.kH.value.set(p.x, p.y, p.z, on ? 1 : 0);
  KAO.kHi.value = i;
}
// p_boy_m.webp：赤＝シャツ 緑＝ズボン 青＝リボンと くつ
export function dyeBoy(m, mask) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { kM: { value: mask } }, KAO);
    // 頭を かくす（がいこつに なった とき）：頭の 点を ぜんぶ 首の 中へ
    sh.vertexShader =
      'uniform vec4 kH; uniform float kHi;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  #ifdef USE_SKINNING
  if(kH.w>.5 && dot(vec4(lessThan(abs(skinIndex-vec4(kHi)),vec4(.5))),skinWeight)>.5) transformed=kH.xyz;
  #endif`
      );
    sh.fragmentShader =
      'uniform vec3 kT,kB,kR; uniform sampler2D kM;\n' +
      sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
  { vec3 k=texture2D(kM,vMapUv).rgb, c=diffuseColor.rgb; float l=dot(c,vec3(.3,.59,.11)), a=max(c.r,max(c.g,c.b)), q=smoothstep(.35,.6,(a-min(c.r,min(c.g,c.b)))/(a+.001));
    c=mix(c,c*kT,k.r); c=mix(c,kB*clamp(l/.056,.25,1.5),k.g*q); c=mix(c,kR*clamp(l/.235,.3,1.5),k.b*q); diffuseColor.rgb=c; }`
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;');
  };
}
let netM = null,
  bikeC = [];
export function dyeNet(net) {
  net.traverse(o => {
    if (o.material === MAT.net) {
      netM ||= MAT.net.clone();
      o.material = netM;
    }
  });
  paint();
}
// 自転車の 青い 部品だけ、色を ぬりなおせるように する
export function dyeBike(g) {
  const done = new Set();
  g.traverse(o => {
    const c = o.geometry?.attributes.color;
    if (!c || o.material !== MAT.gloss || done.has(c)) return;
    done.add(c);
    const L = [];
    for (let i = 0; i < c.count; i++) {
      const r = c.getX(i),
        b = c.getZ(i);
      if (b > r * 1.7 + 0.01) L.push([i, b / 0.52]);
    }
    if (L.length) bikeC.push([c, L]);
  });
  paint();
}
function paint() {
  const col = k => new THREE.Color(find(k, on[k])[2]);
  U.kT.value.copy(col('top'));
  U.kB.value.copy(col('bottom'));
  U.kR.value.copy(col('band'));
  if (netM) {
    netM.color.copy(col('net'));
    netM.opacity = on.net === 'shiro' ? 0.35 : 0.6;
  }
  const b = col('bike');
  for (const [c, L] of bikeC) {
    for (const [i, k] of L) c.setXYZ(i, Math.min(1, b.r * k), Math.min(1, b.g * k), Math.min(1, b.b * k));
    c.needsUpdate = true;
  }
}
export const initLook = f => {
  medals = f;
  paint();
};
// 点が ふえた とき：あたらしく もらえた ものの 名前
export function newGoods() {
  const p = points(),
    L = [];
  for (const k in SETS) for (const q of SETS[k].L) if (q[3] > seen && q[3] <= p) L.push(`${SETS[k].t}「${q[1]}」`);
  if (p > seen) {
    seen = p;
    save();
  }
  return L;
}
export function drawLook(root) {
  const p = points(),
    next = Object.values(SETS)
      .flatMap(q => q.L.map(r => r[3]))
      .filter(n => n > p)
      .sort((a, b) => a - b)[0],
    box = el('div', 'looks');
  box.append(
    el(
      'p',
      'sm',
      `ミニゲームの メダル：${p}点（銅1・銀2・金3）。${next ? `あと ${next - p}点で、つぎの ごほうび。` : 'ぜんぶ もらった！'}`
    )
  );
  for (const k in SETS) {
    const row = el('div', 'dye');
    row.append(el('b', '', SETS[k].t));
    for (const [id, n, c, need, ef] of SETS[k].L) {
      const ok = need <= p,
        b = btn(
          '',
          () => {
            if (!ok) return sfx('ng');
            on[k] = id;
            save();
            paint();
            sfx('ok');
            drawWin();
          },
          (on[k] === id ? 'on' : '') + (ok ? '' : ' off')
        ),
        i = el('i');
      i.style.background = '#' + c.toString(16).padStart(6, '0');
      b.append(i, el('span', '', ok ? n : `${need}点`));
      if (ef && ok) b.append(el('small', '', ef));
      b.setAttribute('aria-label', ok ? n : `${need}点で もらえる`);
      row.append(b);
    }
    box.append(row);
  }
  root.append(box);
}
