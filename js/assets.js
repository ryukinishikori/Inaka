// Blenderで作った素材（assets/）の読み込みと、材質
import * as THREE from './three.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const time = { value: 0 };           // 風や水の動き
export const wind = { value: 1 };
const loader = new THREE.TextureLoader(), jobs = [];
export const TEX = {}, MAT = {}, GEO = {};
let done = 0, onProgress = () => {};
const track = p => { jobs.push(p.then(v => { done++; onProgress(done / jobs.length); return v; })); return p; };

function tex(name, { srgb = true, repeat = true } = {}) {
  const t = new THREE.Texture(); t.flipY = false; TEX[name] = t;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  track(loader.loadAsync(`assets/tex/${name}.webp`).then(s => { t.image = s.image; t.needsUpdate = true; }));
  return t;
}
const nrm = name => tex(name + '_n', { srgb: false });

let serial = 0;
// 材質ごとに別の描画プログラムを使わせる（これがないと取り違える）
export const unique = m => { const k = 'm' + serial++; m.customProgramCacheKey = () => k; return m; };
// 葉っぱ用：裏も表と同じ明るさ、風のゆれ、遠くで消えすぎない透明処理
export function foliage(m, { sway = 0, height = 'position.y', size = 512 } = {}) {
  unique(m); m.side = THREE.DoubleSide; m.alphaTest = .42;
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uW = wind;
    s.vertexShader = 'uniform float uT, uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x*.21 + instanceMatrix[3].z*.17; float a = ${sway.toFixed(3)}*uW*${height};
        transformed.x += (sin(uT*1.3+ph)+.4*sin(uT*3.1+ph*2.+position.x*2.))*a; transformed.z += sin(uT*1.1+ph*1.7+position.y)*a*.6; }
      #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <alphatest_fragment>', `{ vec2 d = fwidth(vMapUv)*${size.toFixed(1)}; diffuseColor.a *= 1. + max(0., .5*log2(max(dot(d,d),1.)))*.22; }\n#include <alphatest_fragment>`);
  };
  return m;
}
const L = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
const P = o => new THREE.MeshPhongMaterial({ vertexColors: true, ...o });
const N = k => ({ normalScale: new THREE.Vector2(k, -k) });

export function loadAssets(progress) {
  onProgress = progress;
  for (const [n, k] of [['wood', .8], ['boards', .9], ['plaster', .6], ['thatch', 1], ['stone', 1], ['masonry', 1.2], ['concrete', .7], ['tin', 1], ['paint', .7], ['bark', 1.1]])
    MAT[n] = L({ map: tex(n), normalMap: nrm(n), ...N(k) });
  MAT.wood.color.setScalar(1.45); MAT.boards.color.setScalar(1.6); MAT.plaster.color.setScalar(1.15);
  MAT.kawara = P({ map: tex('kawara'), normalMap: nrm('kawara'), ...N(1), specular: 0x4a4e55, shininess: 24 });
  for (const n of ['grass', 'dirt', 'gravel', 'forest', 'asphalt', 'ricetop']) { tex(n); nrm(n); }
  nrm('water');
  MAT.asphalt = L({ map: TEX.asphalt, normalMap: TEX.asphalt_n, ...N(.8) });
  MAT.sign = L({ map: tex('sign') });
  MAT.vending = L({ map: tex('vending'), emissive: 0xffffff, emissiveMap: TEX.vending, emissiveIntensity: .25 });
  MAT.shoji = L({ emissive: 0xffa448, emissiveIntensity: 0 });
  MAT.glass = P({ specular: 0xbfd0d8, shininess: 90, emissive: 0xffb060, emissiveIntensity: 0 });
  MAT.glowbox = L({ emissive: 0xffc070, emissiveIntensity: 0 });
  MAT.vc = L(); MAT.skin = L(); MAT.cloth = L({ side: THREE.DoubleSide }); MAT.straw = L({ side: THREE.DoubleSide });
  MAT.gloss = P({ specular: 0x666666, shininess: 50 });
  MAT.copper = P({ map: TEX.concrete, normalMap: TEX.concrete_n, ...N(.4), specular: 0x222222, shininess: 14 });
  MAT.chrome = P({ specular: 0xffffff, shininess: 120, emissive: 0x7f98a8, emissiveIntensity: .5 });
  MAT.wing = L({ side: THREE.DoubleSide, transparent: true, opacity: .75, depthWrite: false });
  MAT.net = L({ side: THREE.DoubleSide, transparent: true, opacity: .35, depthWrite: false });
  MAT.vinyl = P({ side: THREE.DoubleSide, transparent: true, opacity: .42, depthWrite: false, specular: 0xffffff, shininess: 60 });
  const card = n => tex(n, { repeat: false });
  MAT.leaf = foliage(L({ map: card('leaf') }), { sway: .008 }); MAT.leaf.color.setRGB(1.25, 1.2, .95); MAT.cedar = foliage(L({ map: card('cedar') }), { sway: .004 }); MAT.cedar.color.setRGB(1.7, 1.75, 1.35);
  MAT.bamboo = foliage(L({ map: card('bamboo') }), { sway: .012 }); MAT.sunflower = foliage(L({ map: card('sunflower') }), { sway: .03 });
  MAT.ajisai = foliage(L({ map: card('ajisai') }), { sway: .02, size: 256 });
  card('tuft'); tex('rice'); card('trees'); for (const i of [1, 2, 3]) card('cloud' + i);
  track(new GLTFLoader().loadAsync('assets/models.glb').then(g => {
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      let r = o; while (r.parent && r.parent !== g.scene) r = r.parent;
      (GEO[r.name] ||= []).push({ geo: o.geometry, mat: o.material.name.replace(/[._]?\d+$/, '') });
    });
  }));
  return Promise.all(jobs);
}
export function model(name, parent) {        // 1つだけ置く・動かす物
  const g = new THREE.Group(); g.name = name;
  for (const { geo, mat } of GEO[name]) { const m = new THREE.Mesh(geo, MAT[mat]); m.castShadow = !['wing', 'net', 'vinyl'].includes(mat); m.receiveShadow = true; g.add(m); }
  parent?.add(g); return g;
}
