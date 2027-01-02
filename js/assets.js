// Blenderで作った素材（assets/）の読み込みと、材質
import * as THREE from './three.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LS } from './store.js';

export const time = { value: 0 }; // 風や水の動き
export const wind = { value: 1 };
const loader = new THREE.TextureLoader(),
  jobs = [];
export const TEX = {},
  MAT = {},
  GEO = {},
  PEOPLE = {};
export const CAST = [
  'boy',
  'girl',
  'jii',
  'baa',
  'obaa',
  'ossan',
  'obasan',
  'gasu',
  'cook',
  'shobo',
  'neesan',
  'mom',
  'giant',
  'alien',
  'orihime',
  'hikoboshi'
];
export const DATA = {};
let done = 0,
  onProgress = () => {};
// 1つでも 届かないと 始められないので、失敗したら もう一度。20秒 どれも 届かなければ、のこりを 取りなおす
const wait = new Set();
let moved = 0;
const track = (load, use) =>
  jobs.push(
    new Promise((ok, ng) => {
      const j = {
        n: 0,
        go() {
          j.n++;
          load(j.n > 1 ? '?r=' + j.n : '').then(
            // 同じ 名前だと、止まった ほうを また 待って しまう
            v => {
              if (!wait.delete(j)) return; // 2回 届いても、使うのは 1回
              moved = performance.now();
              try {
                use(v);
              } catch (e) {
                return ng(e);
              }
              done++;
              onProgress(done / jobs.length);
              ok();
            },
            e => (j.n < 3 ? setTimeout(j.go, 900 * j.n) : wait.has(j) && ng(e))
          );
        }
      };
      wait.add(j);
      j.go();
    })
  );
function watch() {
  moved = performance.now();
  let n = 0;
  const id = setInterval(() => {
    if (!wait.size || n > 2) return clearInterval(id);
    if (performance.now() - moved < 20000) return;
    n++;
    moved = performance.now();
    console.info('取りなおし', wait.size);
    for (const j of wait) j.go();
  }, 1000);
}

// 「かるい」画質では、画像の たて・よこを 半分に（メモリは 4分の1）
const LITE = LS.get('natsu-q', 2) >= 4;
function half(img) {
  const c = document.createElement('canvas');
  c.width = img.width / 2;
  c.height = img.height / 2;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function tex(name, { srgb = true, repeat = true } = {}) {
  const t = new THREE.Texture();
  t.flipY = false;
  TEX[name] = t;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  track(
    (q = '') => loader.loadAsync(`assets/tex/${name}.webp` + q),
    s => {
      t.image = LITE && s.image.width > 256 && !/^(p_boy|sign)/.test(name) ? half(s.image) : s.image;
      t.needsUpdate = true;
    }
  );
  return t;
}
const nrm = name => tex(name + '_n', { srgb: false });

let serial = 0;
// 材質ごとに別の描画プログラムを使わせる（これがないと取り違える）
export const unique = m => {
  const k = 'm' + serial++;
  m.customProgramCacheKey = () => k;
  return m;
};
// 夜の 窓あかり。at=建物の 四角 [x, z, 半分の はば, 半分の おくゆき]、on=あかりの ついて いる 窓の わりあい、home=ふつうの 家
export const nightWin = {
  zr: { value: Array.from({ length: 10 }, () => new THREE.Vector4(9e5, 9e5, 0, 0)) },
  zo: { value: new Array(10).fill(1) },
  hm: { value: 1 }
};
// 窓ごとに つく・消えるを きめる（rest=どの 建物でも ない ところの わりあい）
function litWin(s, rest) {
  Object.assign(s.uniforms, nightWin);
  s.vertexShader =
    'uniform vec4 zr[10]; uniform float zo[10],hm; varying float lf; varying vec3 lw;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      lw=(modelMatrix*vec4(position,1.)).xyz; lf=${rest}; for(int i=0;i<10;i++) if(abs(lw.x-zr[i].x)<zr[i].z&&abs(lw.z-zr[i].y)<zr[i].w) lf=zo[i];`
    );
  s.fragmentShader =
    'varying float lf; varying vec3 lw;\n' +
    s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      { vec3 q=floor(lw/vec3(3.1,2.75,3.1)+vec3(.37,.12,.61)); float k=fract(sin(dot(q,vec3(12.9898,39.346,78.233)))*43758.5453); totalEmissiveRadiance*=step(k,lf*1.001-.0005); }`
    );
}
// 葉っぱ用：裏も表と同じ明るさ、風のゆれ、遠くで消えすぎない透明処理
export function foliage(m, { sway = 0, height = 'position.y', size = 512, fill = 0.22 } = {}) {
  unique(m);
  m.side = THREE.DoubleSide;
  m.alphaTest = 0.42;
  m.alphaToCoverage = true;
  m.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.uniforms.uW = wind;
    s.vertexShader =
      'uniform float uT, uW;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x*.21 + instanceMatrix[3].z*.17; float a = ${sway.toFixed(3)}*uW*${height};
        transformed.x += (sin(uT*1.3+ph)+.4*sin(uT*3.1+ph*2.+position.x*2.))*a; transformed.z += sin(uT*1.1+ph*1.7+position.y)*a*.6; }
      #endif`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')
      )
      .replace(
        '#include <alphatest_fragment>',
        `{ vec2 d = fwidth(vMapUv)*${size.toFixed(1)}; diffuseColor.a *= 1. + max(0., .5*log2(max(dot(d,d),1.)))*${fill.toFixed(2)}; }
        #ifdef USE_ALPHATEST
        { float aw = max(fwidth(diffuseColor.a), .004); diffuseColor.a = clamp((diffuseColor.a - alphaTest)/aw + .5, 0., 1.); if (diffuseColor.a < .02) discard; }
        #endif`
      )
      .replace('#include <opaque_fragment>', THREE.ShaderChunk.opaque_fragment.replace('diffuseColor.a = 1.0;', ''))
      .replace(
        '#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replace(
          /directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+);/,
          'directLight.color *= mix(.38, 1., $1);'
        )
      ) // 葉どうしの影はやわらかく
      .replace(
        '#include <lights_lambert_pars_fragment>',
        THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
          'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
          'float dotNL = saturate( dot( geometryNormal, directLight.direction )*.72 + .28 ) + .6*pow(saturate(dot(-geometryViewDir, directLight.direction)), 3.);'
        )
      ); // 葉の内側まで回りこむ光と、逆光の透け
  };
  return m;
}
THREE.ShaderChunk.envmap_fragment = THREE.ShaderChunk.envmap_fragment.replaceAll(
  'specularStrength * reflectivity',
  'specularStrength * reflectivity * (.55 + 2.2 * pow(1. - saturate(dot(-normalize(vWorldPosition - cameraPosition), inverseTransformDirection(normal, viewMatrix))), 3.))'
); // 浅い角度で見るほど、強く映る
export function captureEnv(renderer, scene, x, y, z) {
  // 町の景色を写しておき、窓や車に映す
  const rt = new THREE.WebGLCubeRenderTarget(128, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter
    }),
    c = new THREE.CubeCamera(1, 950, rt);
  c.position.set(x, y, z);
  scene.add(c);
  c.update(renderer, scene);
  scene.remove(c);
  for (const n of ['carbody', 'glass2', 'carglass', 'hull', 'glassufo', 'glass', 'cityG']) MAT[n].envMap = rt.texture;
}
const L = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
const P = o => new THREE.MeshPhongMaterial({ vertexColors: true, ...o });
const N = k => ({ normalScale: new THREE.Vector2(k, -k) });

function skyCube() {
  // 車体や窓に映りこむ空
  const face = f => {
    const c = document.createElement('canvas'),
      n = (c.width = c.height = 128),
      g = c.getContext('2d');
    if (f === 2) {
      g.fillStyle = '#4f94d8';
      g.fillRect(0, 0, n, n);
      return c;
    }
    if (f === 3) {
      g.fillStyle = '#5a5c50';
      g.fillRect(0, 0, n, n);
      return c;
    }
    const l = g.createLinearGradient(0, 0, 0, n);
    l.addColorStop(0, '#4f94d8');
    l.addColorStop(0.47, '#d6ecf8');
    l.addColorStop(0.5, '#4c6240');
    l.addColorStop(0.58, '#6a6a5c');
    l.addColorStop(1, '#5a5c50');
    g.fillStyle = l;
    g.fillRect(0, 0, n, n);
    g.fillStyle = '#ffffffb0';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse((i * 47 + f * 31) % n, 34 + ((i * 13) % 20), 14 + (i % 4) * 4, 5 + (i % 3) * 3, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = '#4a6a3c';
    for (let x = 0; x < n; x += 2)
      g.fillRect(x, 62 - 5 * Math.abs(Math.sin(x * 0.07 + f)) - 2 * Math.sin(x * 0.3), 2, 9);
    return c;
  };
  const t = new THREE.CubeTexture([0, 1, 2, 3, 4, 5].map(face));
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const get =
    f =>
    (q = '') =>
      new GLTFLoader().loadAsync(`assets/${f}.glb` + q),
  putModel = g => {
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      let r = o;
      while (r.parent && r.parent !== g.scene) r = r.parent;
      (GEO[r.name] ||= []).push({ geo: o.geometry, mat: o.material.name.replace(/[._]\d{3}$/, '') });
    });
  };
// 人：形と 服の 絵
function person(n) {
  const hero = n === 'boy',
    m = (MAT['p_' + n] = (hero ? P : L)({ map: tex('p_' + n, { repeat: false }), vertexColors: false }));
  if (hero) {
    m.normalMap = tex('p_boy_n', { srgb: false, repeat: false });
    m.normalScale.set(1, 1);
    m.specular.set(0x1a1816);
    m.shininess = 16;
    TEX.p_boy.anisotropy = 8;
    tex('p_boy_m', { srgb: false, repeat: false });
  }
  m.color.setScalar(1.22);
  m.emissive.setScalar(['giant', 'alien', 'orihime', 'hikoboshi', 'raibo'].includes(n) ? 0.34 : 0.16);
  m.emissiveMap = m.map;
  return [
    get('people/' + n),
    g => {
      g.scene.traverse(o => {
        if (o.isMesh) o.material = m;
      });
      PEOPLE[n] = g.scene;
    }
  ];
}
// あとから 読む 人（日向組・海の家・おとうさん）
export const LATE = ['kumicho', 'waka', 'sita', 'papa', 'nagi'];
// あそびはじめてから 読む もの：虫の 立体（読みおわるまで 虫は 出ない）と、さいごの 襲来
export const loadLate = () =>
  Promise.all(
    [
      [get('mushi'), putModel],
      [get('models12'), putModel],
      person('raibo'),
      [get('models13'), putModel],
      [get('models14'), putModel],
      ...LATE.map(person)
    ].map(([load, use]) =>
      load()
        .catch(() => load('?r=2'))
        .then(use)
        .catch(() => {
          /* 読めなくても、ほかの ことは 遊べる */
        })
    )
  );
// 町の外の 場所で つかう もの：行く ときに はじめて 読む
const packs = {};
export const loadPack = (files = [], people = []) =>
  Promise.all(
    [...files.map(f => [f, () => [get(f), putModel]]), ...people.map(n => ['p_' + n, () => person(n)])].map(
      ([k, make]) => {
        if (packs[k] || PEOPLE[k.slice(2)]) return packs[k];
        const [load, use] = make();
        return (packs[k] = load()
          .catch(() => load('?r=2'))
          .then(use)
          .catch(e => {
            delete packs[k]; // つぎに また ためす
            throw e;
          }));
      }
    )
  );
export const hasModel = n => !!GEO[n];
export function loadAssets(progress) {
  onProgress = progress;
  for (const [n, k] of [
    ['wood', 0.8],
    ['boards', 0.9],
    ['plaster', 0.6],
    ['thatch', 1],
    ['stone', 1],
    ['masonry', 1.2],
    ['concrete', 0.7],
    ['tin', 1],
    ['paint', 0.7],
    ['bark', 1.1]
  ])
    MAT[n] = L({ map: tex(n), normalMap: nrm(n), ...N(k) });
  MAT.wood.color.setRGB(1.55, 1.72, 1.8);
  MAT.boards.color.setRGB(1.9, 2.05, 2.05);
  MAT.plaster.color.setScalar(1.15);
  MAT.kawara = P({ map: tex('kawara'), normalMap: nrm('kawara'), ...N(1), specular: 0x4a4e55, shininess: 24 });
  for (const n of ['grass', 'dirt', 'gravel', 'forest', 'asphalt', 'ricetop', 'canopy']) {
    tex(n);
    nrm(n);
  }
  nrm('water');
  MAT.asphalt = L({ map: TEX.asphalt, normalMap: TEX.asphalt_n, ...N(0.8) });
  MAT.sign = L({ map: tex('sign') });
  MAT.vending = L({ map: tex('vending'), emissive: 0xffffff, emissiveMap: TEX.vending, emissiveIntensity: 0.25 });
  MAT.shoji = unique(L({ emissive: 0xffa448, emissiveIntensity: 0 }));
  MAT.shoji.onBeforeCompile = s => litWin(s, 'hm');
  const env = skyCube();
  MAT.glass = unique(
    P({
      specular: 0xbfd0d8,
      shininess: 90,
      emissive: 0xffb060,
      emissiveIntensity: 0,
      envMap: env,
      combine: THREE.MixOperation,
      reflectivity: 0.42
    })
  );
  MAT.glass.onBeforeCompile = s => {
    litWin(s, 'hm');
    // 窓のおく：カーテン・障子・うす暗い部屋
    s.vertexShader =
      'varying vec3 gw,gn;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngw=(modelMatrix*vec4(position,1.)).xyz; gn=mat3(modelMatrix)*normal;'
      );
    s.fragmentShader =
      'varying vec3 gw,gn;\nfloat hh(float n){ return fract(sin(n*12.9898)*43758.5453); }\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      if(abs(gn.y)<.3){ float u=abs(gn.x)>abs(gn.z)?gw.z:gw.x; vec3 vd=normalize(gw-cameraPosition); float par=(abs(gn.x)>abs(gn.z)?vd.z/max(.2,abs(vd.x)):vd.x/max(.2,abs(vd.z)))*.22; float c=u+clamp(par,-.5,.5), id=floor(c/2.9), h=hh(id+floor(gw.y/2.7)*7.), f=fract(c/2.9);
        float w=h<.3?0.:h<.72?.24:1.; float cur=step(abs(f-.5)*2.,1.)*step(1.-w,abs(f-.5)*2.); float fold=.78+.22*sin(c*34.+sin(c*9.)*2.); vec3 cc=mix(vec3(.62,.60,.53),hh(id+3.)<.5?vec3(.52,.58,.60):vec3(.66,.58,.46),step(.5,hh(id+9.)));
        vec3 dark=vec3(.055,.06,.06)*(.7+.6*hh(floor(c*2.3)+floor(gw.y*1.7)*13.)); diffuseColor.rgb=mix(dark,cc*fold*.72,cur*.92)*(.5+diffuseColor.g); }`
      );
  };
  MAT.glowbox = unique(L({ emissive: 0xffc070, emissiveIntensity: 0 }));
  MAT.glowbox.onBeforeCompile = s => litWin(s, '1.');
  MAT.vc = L();
  MAT.skin = L();
  MAT.cloth = L({ side: THREE.DoubleSide });
  MAT.straw = L({ side: THREE.DoubleSide });
  MAT.gloss = P({ specular: 0x666666, shininess: 50 });
  MAT.copper = P({ map: TEX.concrete, normalMap: TEX.concrete_n, ...N(0.4), specular: 0x222222, shininess: 14 });
  MAT.chrome = P({ specular: 0xffffff, shininess: 120, emissive: 0x7f98a8, emissiveIntensity: 0.5 });
  MAT.wing = L({ side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false });
  MAT.mushi = P({ specular: 0x777777, shininess: 46 }); // 虫の 体と 羽（tools/blender/zoo3d.py）
  MAT.mushi.color.setScalar(1.75); // 木かげでも 見える ように 明るく
  MAT.mushi.emissive.set(0x14161a);
  MAT.mwing = L({
    map: tex('mwing', { repeat: false }),
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false
  });
  MAT.net = L({ side: THREE.DoubleSide, transparent: true, opacity: 0.35, depthWrite: false });
  MAT.vinyl = P({
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    specular: 0xffffff,
    shininess: 60
  });
  // 車・店・装置
  MAT.sign2 = L({ map: tex('sign2', { repeat: false }) });
  MAT.flag = foliage(L({ map: TEX.sign2 }), { size: 1024 });
  MAT.flag.alphaTest = 0;
  MAT.carbody = P({ specular: 0x888888, shininess: 110, envMap: env, combine: THREE.MixOperation, reflectivity: 0.2 });
  MAT.glass2 = P({ specular: 0xffffff, shininess: 140, envMap: env, combine: THREE.MixOperation, reflectivity: 0.5 });
  // 車の 窓：中の 座席が すけて 見える。ななめから 見るほど、空が うつる
  MAT.carglass = P({
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    specular: 0xffffff,
    shininess: 160,
    envMap: env,
    combine: THREE.MixOperation,
    reflectivity: 0.42
  });
  unique(MAT.carglass).onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <envmap_fragment>',
      `diffuseColor.a=mix(diffuseColor.a,.94,pow(1.-min(1.,abs(dot(normalize(normal),normalize(vViewPosition)))),3.));
      #include <envmap_fragment>`
    );
  };
  MAT.hull = P({ specular: 0x99aabb, shininess: 60, envMap: env, combine: THREE.MixOperation, reflectivity: 0.18 });
  MAT.glassufo = P({
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    specular: 0xffffff,
    shininess: 120,
    envMap: env,
    combine: THREE.MixOperation,
    reflectivity: 0.3
  });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  MAT.winsky = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); // 部屋の 窓の 外（時刻で 色が かわる）
  for (const n of ['carbody', 'glass2', 'carglass', 'hull', 'glassufo', 'glass'])
    MAT[n].userData.r = MAT[n].reflectivity;
  const card = n => tex(n, { repeat: false });
  MAT.leaf = foliage(L({ map: card('leaf') }), { sway: 0.008, size: 1024, fill: 0.13 });
  MAT.leaf.color.setRGB(1.12, 1.16, 0.92);
  MAT.cedar = foliage(L({ map: card('cedar') }), { sway: 0.004, size: 768, fill: 0.1 });
  MAT.cedar.color.setRGB(1.25, 1.3, 1.05);
  MAT.bamboo = foliage(L({ map: card('bamboo') }), { sway: 0.012 });
  MAT.sunflower = foliage(L({ map: card('sunflower') }), { sway: 0.03 });
  MAT.ajisai = foliage(L({ map: card('ajisai') }), { sway: 0.02, size: 256 });
  card('tuft');
  tex('rice');
  card('trees');
  for (const i of [1, 2, 3, 4]) card('cloud' + i);
  MAT.scale = P({ map: tex('scale'), normalMap: nrm('scale'), ...N(1.4), specular: 0x1c1a14, shininess: 14 });
  MAT.scale.color.setScalar(1.7);
  MAT.skinwet = P({ map: tex('skinwet'), normalMap: nrm('skinwet'), ...N(0.9), specular: 0x9a8a84, shininess: 60 });
  MAT.bone = P({
    map: TEX.plaster,
    normalMap: TEX.plaster_n,
    ...N(0.8),
    specular: 0x222018,
    shininess: 12,
    emissive: 0x2c3040
  });
  MAT.spine = L({ emissive: 0xffa020, emissiveIntensity: 0, side: THREE.DoubleSide }); // ヤマオロシの 背中の たけのこ
  MAT.teatop = L({ map: TEX.canopy, normalMap: TEX.canopy_n, ...N(1.2) });
  for (const f of [
    'models',
    'models2',
    'models3',
    'models4',
    'models5',
    'models6',
    'models7',
    'models8',
    'models9',
    'models10',
    'models11'
  ])
    track(get(f), putModel);
  MAT.sign3 = L({ map: tex('sign3', { repeat: false }) });
  MAT.clean = L({ normalMap: TEX.plaster_n, ...N(0.35) });
  MAT.siding = L({ map: tex('siding'), normalMap: nrm('siding'), ...N(1) });
  MAT.siding.color.setScalar(1.25);
  MAT.sand = L({ map: TEX.dirt, normalMap: TEX.dirt_n });
  MAT.gravel2 = L({ map: TEX.gravel, normalMap: TEX.gravel_n });
  MAT.gravel2.color.setRGB(1.5, 1.42, 1.3);
  track(
    q => fetch('assets/rooms.json' + q).then(r => r.json()),
    j => {
      DATA.rooms = j;
    }
  );
  track(
    q => fetch('assets/landform.json' + q).then(r => r.json()),
    j => {
      DATA.land = j;
    }
  );
  for (const n of CAST) track(...person(n));
  watch();
  // このあとで 読む もの（loadLate）が 届いても、はじめの 画面の 文字は かえない
  return Promise.all(jobs).then(() => {
    onProgress = () => {};
  });
}
export function model(name, parent) {
  // 1つだけ置く・動かす物
  const g = new THREE.Group();
  g.name = name;
  for (const { geo, mat } of GEO[name]) {
    const m = new THREE.Mesh(geo, MAT[mat]);
    m.castShadow = !['wing', 'net', 'vinyl'].includes(mat);
    m.receiveShadow = true;
    g.add(m);
  }
  parent?.add(g);
  return g;
}
