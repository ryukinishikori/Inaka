// 地面・草・稲・川の水・遠い木：シェーダーで描くもの
import * as THREE from './three.js';
import { TEX, time, wind, foliage, unique } from './assets.js';
import { heightAt, rnd } from './terrain.js';

export const quality = { grass: 1, tree: 1 };
const SIZE = 704,
  PX = 1408,
  CZ = 70,
  MUV = '/704.+vec2(.5,.4005682)'; // 704m四方（中心は z=70）を1408×1408の地図で持つ
export const maps = { mask: null, height: null, ao: null };
export const mirror = {
  tP: { value: null },
  pv: { value: new THREE.Matrix4() },
  on: { value: 0 },
  sn: { value: new THREE.Vector2() }
}; // ひとつ前の画面（水面に映す）
export const sky = {
  top: { value: new THREE.Color() },
  low: { value: new THREE.Color() },
  sunDir: { value: new THREE.Vector3(0, 1, 0) },
  sunCol: { value: new THREE.Color() },
  amb: { value: 1 }
};

/* paint(a,b): a=道(赤)・砂利(緑)・森の土(青)、b=草の高さ(赤)・田んぼ(緑)・あぜ(青) を描くキャンバス */
export function buildMaps(paint) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.setTransform(PX / SIZE, 0, 0, PX / SIZE, PX / 2, PX / 2 - (CZ * PX) / SIZE);
    return g;
  };
  const a = mk(),
    b = mk();
  paint(a, b);
  const A = a.getImageData(0, 0, PX, PX).data,
    B = b.getImageData(0, 0, PX, PX).data,
    m = new Uint8Array(PX * PX * 4),
    h = new Uint16Array(PX * PX * 2),
    half = THREE.DataUtils.toHalfFloat;
  const row = new Float32Array(PX);
  for (let j = 0; j < PX; j++)
    for (let i = 0; i < PX; i++) {
      const k = j * PX + i,
        x = ((i + 0.5) * SIZE) / PX - SIZE / 2,
        z = ((j + 0.5) * SIZE) / PX - SIZE / 2 + CZ;
      m[k * 4] = A[k * 4];
      m[k * 4 + 1] = A[k * 4 + 1];
      m[k * 4 + 2] = A[k * 4 + 2];
      m[k * 4 + 3] = B[k * 4];
      h[k * 2] = half(heightAt(x, z) + (B[k * 4 + 2] / 255) * 0.34);
      h[k * 2 + 1] = half(B[k * 4 + 1] / 255);
    }
  const t1 = (maps.mask = new THREE.DataTexture(m, PX, PX));
  t1.magFilter = THREE.LinearFilter;
  t1.minFilter = THREE.LinearMipmapLinearFilter;
  t1.generateMipmaps = true;
  t1.needsUpdate = true;
  const t2 = (maps.height = new THREE.DataTexture(h, PX, PX, THREE.RGFormat, THREE.HalfFloatType));
  t2.magFilter = t2.minFilter = THREE.LinearFilter;
  t2.needsUpdate = true;
  const t3 = (maps.ao = new THREE.DataTexture(new Uint8Array(PX * PX), PX, PX, THREE.RedFormat));
  t3.magFilter = t3.minFilter = THREE.LinearFilter;
}

// 建物が たつ 場所から、草と 稲を なくして 砂利に する
export function pave(L) {
  const m = maps.mask.image.data,
    h = maps.height.image.data,
    K = PX / SIZE;
  for (const [x, z, w, d] of L)
    for (
      let j = Math.max(0, Math.floor((z - d / 2 + SIZE / 2 - CZ) * K));
      j <= Math.min(PX - 1, (z + d / 2 + SIZE / 2 - CZ) * K);
      j++
    )
      for (
        let i = Math.max(0, Math.floor((x - w / 2 + SIZE / 2) * K));
        i <= Math.min(PX - 1, (x + w / 2 + SIZE / 2) * K);
        i++
      ) {
        const k = j * PX + i;
        m[k * 4] = 0;
        m[k * 4 + 1] = 255;
        m[k * 4 + 2] = m[k * 4 + 3] = 0;
        h[k * 2 + 1] = 0;
      }
  if (L.length) maps.mask.needsUpdate = maps.height.needsUpdate = true;
}
// しばらくの あいだ 草を どかす（もどす 関数を かえす）
export function mow(L) {
  const m = maps.mask.image.data,
    h = maps.height.image.data,
    a = m.slice(),
    b = h.slice();
  pave(L);
  return () => {
    m.set(a);
    h.set(b);
    maps.mask.needsUpdate = maps.height.needsUpdate = true;
  };
}
// 木を 切る。f(木) が true の ものを かかない
export function fell(f) {
  let n = 0;
  all.forEach((t, i) => {
    if (t.s > 0 && f(t)) {
      t.s = 0;
      farG.attributes.tp.setW(i, 0);
      n++;
    }
  });
  if (n) {
    farG.attributes.tp.needsUpdate = true;
    last.set(1e9, 0, 0);
  }
  return n;
}
// 木の下や建物のきわの、やわらかい暗がり
export function buildShade(draw) {
  const c = document.createElement('canvas'),
    n = (c.width = c.height = PX),
    g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.setTransform(PX / SIZE, 0, 0, PX / SIZE, PX / 2, PX / 2 - (CZ * PX) / SIZE);
  draw(g);
  const d = g.getImageData(0, 0, n, n).data,
    o = maps.ao.image.data;
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4];
  maps.ao.needsUpdate = true;
}
// 地面に あける 穴（x, z, はば/2, おくゆき/2）。池の 底の 階段
export const hole = { value: new THREE.Vector4(0, 0, 0, 0) };
export const dry = { value: new THREE.Vector4(0, 0, 1, 0) }; // 水の ぬけた 池（x, z, 半径, 1=どろ）
// 田んぼの ミステリーサークル：稲を たおす もよう（x, z, 半径）
export const crop = {
  at: { value: new THREE.Vector3(0, 0, 0) },
  map: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }
};
crop.map.value.needsUpdate = true;
export const CROP = `uniform sampler2D tCrop; uniform vec3 uCrop; float cropAt(vec2 p){ if(uCrop.z<=0.) return 0.; vec2 q=(p-uCrop.xy)/(uCrop.z*2.)+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; return texture2D(tCrop,q).r; }\n`;
const CLOUD = `float cloudShade(vec2 p){ p=p*.011+vec2(uT*.018,uT*.007); float n=sin(p.x*1.3+sin(p.y*.9)*1.4)*sin(p.y*1.1+sin(p.x*.8+1.7)*1.3)+.35*sin(p.x*3.1+p.y*2.3)*sin(p.y*3.7-p.x*1.9); return smoothstep(.28,.75,n); }\n`; // 雲の影
export function terrainMaterial() {
  const m = unique(new THREE.MeshLambertMaterial());
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {
      tMask: { value: maps.mask },
      tG: { value: TEX.grass },
      tGn: { value: TEX.grass_n },
      tD: { value: TEX.dirt },
      tDn: { value: TEX.dirt_n },
      tV: { value: TEX.gravel },
      tVn: { value: TEX.gravel_n },
      tF: { value: TEX.forest },
      tC: { value: TEX.canopy },
      tCn: { value: TEX.canopy_n },
      tAo: { value: maps.ao },
      tS: { value: TEX.stone },
      uT: time,
      uHole: hole,
      uDry: dry,
      amb: sky.amb
    });
    s.vertexShader =
      'attribute vec2 ex; varying vec2 xv; varying vec3 wp; varying vec3 wn;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position; wn=normal; xv=ex;');
    s.fragmentShader =
      `varying vec2 xv; varying vec3 wp; varying vec3 wn; uniform sampler2D tMask,tG,tGn,tD,tDn,tV,tVn,tF,tC,tCn,tAo,tS; uniform float uT,amb; uniform vec4 uHole,uDry; vec3 gN; float stp=0.;\n${CLOUD}` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 u=wp.xz; if(uHole.z>0.&&abs(u.x-uHole.x)<uHole.z&&abs(u.y-uHole.y)<uHole.w) discard; vec3 big=texture2D(tG,u*.021).rgb, mid=texture2D(tD,u*.09).rgb;
        float e=(mid.r-.33)*1.6;                                    // 境目をぎざぎざに
        vec4 mk=texture2D(tMask,(u+(vec2(mid.g,big.g)-.3)*2.2)${MUV});
        { vec2 o=abs(u${MUV}-.5); mk*=1.-smoothstep(.475,.492,max(o.x,o.y)); }                  // 地図の外まで 川原の色がのびないように
        vec2 u2=u*u; float r4=max(xv.y, sqrt(sqrt(dot(u2,u2)))-78.);
        float path=smoothstep(.38,.62,mk.r+e*.5), grav=smoothstep(.35,.65,mk.g+e*.4), wood=clamp(smoothstep(.3,.7,mk.b+e*.4)+smoothstep(208.,224.,r4),0.,1.);
        vec3 g=mix(texture2D(tG,u*.5).rgb,texture2D(tG,u*.137+.3).rgb,.45); g*=(1.0+big.g*2.3)*vec3(.69,.84,.52); g=mix(g,g*vec3(1.28,1.06,.72),smoothstep(.25,.6,mid.r)*.55);
        vec3 f=mix(texture2D(tF,u*.5).rgb,g*.7,.38);
        float farS=smoothstep(226.,250.,r4+mid.r*14.); vec2 cu=u*.0227; f=mix(f,mix(texture2D(tC,cu).rgb,texture2D(tC,cu.yx*.53+.37).rgb,.35)*vec3(.95,.92,.8)*(.62+big.g*1.6),farS);
        vec3 d=texture2D(tD,u*.33).rgb*(.75+mid.r*.6), v=texture2D(tV,u*.66).rgb;
        vec3 c=mix(g,f,wood); c=mix(c,d,path); c=mix(c,v,grav); { vec3 q=normalize(wn); float st=smoothstep(.80,.60,q.y+mid.r*.12-.04)*(1.-farS); vec2 su=abs(q.x)>abs(q.z)?wp.zy:wp.xy; vec3 rk=mix(texture2D(tS,su*.17).rgb,texture2D(tS,su*.06).rgb,.4)*vec3(.62,.6,.52)*(.6+big.g*1.3); stp=st; c=mix(c,rk,st*.95); } if(uDry.w>0.){ float w=uDry.w*(1.-smoothstep(uDry.z*.9,uDry.z,distance(u,uDry.xy)))*smoothstep(-.35,-1.,xv.x+e*.25); float pd=smoothstep(.3,.2,big.g+mid.g*.35); float l=dot(d,vec3(.3,.5,.2)); c=mix(c,mix(l*vec3(.62,.5,.38),vec3(.07,.085,.085)+l*.12,pd*.8)*1.1,w); } else c*=mix(1.,.5,smoothstep(-.55,-1.1,xv.x)); c*=1.-.62*texture2D(tAo,u${MUV}).r; c*=1.-.42*cloudShade(u)*smoothstep(.3,.9,amb);
        diffuseColor.rgb=c;
        vec3 n1=texture2D(tGn,u*.5).xyz*2.-1., n2=texture2D(tDn,u*.33).xyz*2.-1., n3=texture2D(tVn,u*.66).xyz*2.-1.;
        gN=mix(mix(mix(n1,n2,path),n3,grav),(texture2D(tCn,cu).xyz*2.-1.)*1.5,farS)*(1.-stp*.85);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize((viewMatrix*vec4(normalize(wn)+vec3(gN.x,0.,-gN.y)*.75,0.)).xyz);'
        );
  };
  return m;
}

// カメラのまわりだけに、くり返し草を生やす
function field(tex, S, cell, geo, body, frag, sway, size) {
  const n = cell.length / 2,
    g = new THREE.InstancedBufferGeometry();
  g.index = geo.index;
  Object.assign(g.attributes, geo.attributes);
  g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(cell), 2));
  g.instanceCount = n;
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = rnd();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = foliage(new THREE.MeshLambertMaterial({ map: tex }), { size }),
    base = m.onBeforeCompile,
    uC = { value: new THREE.Vector3() };
  m.onBeforeCompile = s => {
    base(s);
    Object.assign(s.uniforms, {
      tH: { value: maps.height },
      tMask: { value: maps.mask },
      tAo: { value: maps.ao },
      amb: sky.amb,
      uCrop: crop.at,
      tCrop: crop.map,
      uC
    });
    s.vertexShader =
      `attribute vec2 cell; attribute vec4 seed; uniform float amb; uniform sampler2D tH,tMask,tAo; uniform vec3 uC; varying vec3 tintV;\n` +
      s.vertexShader.replace('#include <common>', '#include <common>\n' + CLOUD + CROP).replace(
        '#include <begin_vertex>',
        `
        vec2 c=uC.xz+mod(cell-uC.xz+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)}; vec2 muv=c${MUV}; vec2 hp=texture2D(tH,muv).rg; vec4 mk=texture2D(tMask,muv);
        float a=seed.x*6.283, sc=1., transformed_w=1.; float fade=1.-smoothstep(${(S * 0.34).toFixed(1)},${(S * 0.5).toFixed(1)},distance(c,uC.xz)); tintV=vec3(1.);
        ${body}
        vec3 transformed=vec3(position.x*cos(a)*transformed_w,position.y,position.x*sin(a)*transformed_w); if(position.z>.5) transformed.xz=vec2(-transformed.z,transformed.x);
        tintV*=(1.-.55*texture2D(tAo,muv).r)*(1.-.42*cloudShade(c)*smoothstep(.3,.9,amb)); transformed*=sc*fade; float w=sin(uT*1.5+c.x*.22+c.y*.15)+.45*sin(uT*3.7+c.x*.9+c.y*.6);
        transformed.x+=w*${sway}*uW*position.y*position.y*sc; transformed.z+=w*${sway}*.5*uW*position.y*position.y*sc;
        transformed+=vec3(c.x,hp.x,c.y); if(sc*fade<.02) transformed=vec3(0.,-99.,0.);`
      );
    s.fragmentShader =
      'varying vec3 tintV;\n' +
      s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb*=tintV;${frag}`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData = { uC, n };
  return mesh;
}
function cross(uw = 1) {
  // 十字の板。z=1 の頂点は90度回す
  const p = [],
    u = [],
    n = [],
    ix = [];
  for (let k = 0; k < 2; k++) {
    for (const [x, y] of [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1]
    ]) {
      p.push(x, y, k);
      u.push((x + 0.5) * uw, 1 - y);
      n.push(0, 1, 0);
    }
    const b = k * 4;
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(ix);
  return g;
}
let grass, lawn, riceF;
export function buildFields(scene) {
  const G = 60,
    c1 = [];
  for (let i = 0; i < 13000; i++) c1.push(rnd(G), rnd(G));
  grass = field(
    TEX.tuft,
    G,
    c1,
    cross(0.25),
    `
    float tall=mk.a, okk=step(.12,tall)*(1.-step(.5,mk.r))*(1.-step(.5,mk.g))*(1.-step(.4,hp.y)); 
    float kind=seed.y<.62||tall<.4?0.:seed.y<.78?1.:seed.y<.9?2.:3.; vMapUv.x+=kind*.25;
    sc=okk*(tall<.4? .13+.16*seed.z : mix(.24,.95,tall*tall)*(.45+.75*seed.z*seed.z+.2*seed.x)); tintV=mix(vec3(.42,.56,.32),vec3(.76,.72,.46),seed.w)*mix(.5,1.15,position.y);`,
    '',
    '.09',
    512
  );
  const N = 17,
    c3 = [];
  for (let i = 0; i < 9000; i++) c3.push(rnd(N), rnd(N)); // 足もとの短い芝草
  lawn = field(
    TEX.tuft,
    N,
    c3,
    cross(0.25),
    `
    float tall=mk.a, okk=step(.1,tall)*(1.-step(.45,mk.r))*(1.-step(.45,mk.g))*(1.-step(.4,hp.y)); vMapUv.x+=step(.5,seed.y)*.25;
    sc=okk*(.12+.14*seed.z); transformed_w=1.9; tintV=mix(vec3(.41,.56,.31),vec3(.68,.69,.43),seed.w)*mix(.62,1.1,position.y);`,
    '',
    '.05',
    512
  );
  const RW = 33.6,
    c2 = [];
  for (let x = 0; x < RW - 0.1; x += 0.6)
    for (let z = 0; z < RW - 0.1; z += 0.42) c2.push(x + rnd(-0.04, 0.04), z + rnd(-0.05, 0.05));
  riceF = field(
    TEX.rice,
    RW,
    c2,
    cross(),
    `sc=step(.6,hp.y)*(.82+.2*seed.z)*(1.-.86*step(.5,cropAt(c))); tintV=mix(vec3(.52,.78,.38),vec3(.72,.88,.44),seed.w)*mix(.35,1.08,position.y);`,
    '',
    '.08',
    512
  );
  scene.add(grass, lawn, riceF);
}
export function updateFields(p) {
  for (const m of [grass, lawn, riceF]) {
    m.userData.uC.value.set(p.x, 0, p.z);
    m.geometry.instanceCount = Math.floor(m.userData.n * (m === riceF ? 1 : quality.grass));
  }
}

/* ---------- 川と用水路の水 ---------- */
export function waterMaterial(flow = 0.05, deep = 0x24382c, minA = 0.12) {
  return new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { deep: { value: new THREE.Color(deep) }, flow: { value: flow }, minA: { value: minA } }
    ]),
    vertexShader: `varying vec3 w; varying vec2 fl; attribute vec2 dir; #include <fog_pars_vertex>
      void main(){ w=position; fl=dir; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition; 
      #include <fog_vertex>
      }`.replace('dir; #include', 'dir;\n#include'),
    fragmentShader: `uniform sampler2D tN,tH,tP; uniform mat4 pv; uniform vec2 sn; uniform vec3 top,low,sd,sc,deep; uniform float t,flow,amb,minA,on; varying vec3 w; varying vec2 fl;
      #include <fog_pars_fragment>
      void main(){ vec2 f=fl*t*flow; vec3 a=texture2D(tN,w.xz*.16-f*1.6).xyz*2.-1., b=texture2D(tN,w.xz*.41+vec2(.3)-f*4.).xyz*2.-1.;
      vec3 V=normalize(cameraPosition-w); float dist=length(cameraPosition-w); vec3 n=normalize(vec3((a.x+b.x*.7)*.16,1.,-(a.y+b.y*.7)*.16)/(1.) );
      float fr=.03+.97*pow(1.-max(dot(n,V),0.),4.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 s=mix(low,top,pow(clamp(R.y*1.5,0.,1.),.6));
      vec3 far=mix(vec3(.05,.085,.045)*amb,s,smoothstep(.12,.4,R.y+n.x*.3)); s=mix(vec3(dot(far,vec3(.3,.6,.1))),far,.78);               // 岸の木々の映りこみ
      if(on>.5){ vec3 rr=reflect(-V,normalize(vec3(n.x*.45,1.,n.z*.45))); float st=.5+dist*.02; vec3 q=w; float hit=0.; vec2 hu; for(int i=0;i<14;i++){ q+=rr*st; st*=1.42; vec4 c4=pv*vec4(q,1.); if(c4.w<=.3) break; vec2 uv=c4.xy/c4.w*.5+.5; if(uv.x<.0||uv.x>1.||uv.y<0.||uv.y>1.) break; float zz=texture2D(tP,uv).a; if(zz>900.){ hit=.9; hu=uv; continue; } hit=0.; if(c4.w>zz&&c4.w-zz<st*1.3+2.){ hit=1.; hu=uv; break; } }
        if(hit>0.){ vec2 ed=smoothstep(vec2(0.),vec2(.12,.06),hu)*smoothstep(vec2(0.),vec2(.12,.02),1.-hu); s=mix(s,texture2D(tP,hu).rgb,hit*ed.x*ed.y); } }          // 景色そのものを 水面に映す
      float dep=max(0.,w.y-texture2D(tH,w.xz${MUV}).r); vec3 c=mix(deep*amb*(.6+.5*a.z),s,fr); c+=sc*pow(max(dot(R,sd),0.),260.)*1.6;
      float foam=smoothstep(.1,.0,dep)*.35+smoothstep(.8,.98,b.x*.5+.5)*smoothstep(.55,.2,dep)*.4; c=mix(c,vec3(.75)*amb,foam);
      float al=mix(smoothstep(.0,.9,dep)*.74+minA,1.,fr); gl_FragColor=vec4(c,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`
  });
}
export function waterMesh(verts, dirs, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('dir', new THREE.Float32BufferAttribute(dirs, 2));
  Object.assign(mat.uniforms, {
    tN: { value: TEX.water_n },
    tH: { value: maps.height },
    top: sky.top,
    low: sky.low,
    sd: sky.sunDir,
    sc: sky.sunCol,
    amb: sky.amb,
    t: time,
    ...mirror
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 2;
  return m;
}
export function fallMesh(x, z, w, y1, y0) {
  // 滝
  const n = 10,
    p = [],
    u = [],
    ix = [],
    q = 24;
  for (let j = 0; j <= q; j++)
    for (let i = 0; i <= n; i++) {
      const t = j / q,
        a = i / n - 0.5;
      p.push(
        x + a * w * (1 + t * 0.16) + Math.sin(i * 2.1) * 0.1,
        y1 + (y0 - y1) * Math.pow(t, 1.35),
        z - 0.6 + Math.sqrt(t) * 1.7 + Math.cos(i * 1.7) * 0.18
      );
      u.push(i / n, t);
      if (i < n && j < q) {
        const b = j * (n + 1) + i;
        ix.push(b, b + n + 1, b + 1, b + 1, b + n + 1, b + n + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { t: time, amb: sky.amb, sc: sky.sunCol, tD: { value: TEX.dirt } },
      vertexShader:
        'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t,amb; uniform vec3 sc; uniform sampler2D tD; varying vec2 v; void main(){ float y=pow(v.y,.72); float a=texture2D(tD,vec2(v.x*1.1,y*.28-t*.55)).r, b=texture2D(tD,vec2(v.x*2.7+.3,y*.2-t*.8)).g, c=texture2D(tD,vec2(v.x*6.+.7,y*.13-t*1.1)).r; float s=a*.9+b*.9+c*.8; float w=smoothstep(.62,1.25,s); float ed=smoothstep(0.,.14,v.x+(a-.3)*.16)*smoothstep(0.,.14,1.-v.x+(b-.3)*.16);
      vec3 k=mix(vec3(.16,.24,.25),vec3(.95,1.,1.04),w)*(amb*.9+.05)*(.8+.35*v.y); gl_FragColor=vec4(k,ed*mix(.55,.98,w)*smoothstep(0.,.03,v.y)); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    })
  );
  m.renderOrder = 3;
  return m;
}
export function mist(x, z, y) {
  // 水しぶき
  const n = 60,
    p = [],
    s = [];
  for (let i = 0; i < n; i++) {
    p.push(x, y, z);
    s.push(rnd(), rnd(), rnd(), rnd());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('s', new THREE.Float32BufferAttribute(s, 4));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: time, amb: sky.amb },
      vertexShader:
        'attribute vec4 s; uniform float t; varying float a; void main(){ float k=fract(t*(.12+.12*s.x)+s.y); vec3 p=position+vec3((s.z-.5)*10.*(1.+k*.5),k*3.6*(.4+s.w)+.1,(s.x-.2)*3.+k*5.); a=sin(k*3.14)*.085; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(260.,(1.5+k*3.)*900./-m.z); }',
      fragmentShader:
        'uniform float amb; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.92,.97,1.)*amb,a*pow(max(0.,1.-r),1.6)); }'
    })
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}

/* ---------- 木：近くは立体、遠くはBlenderで撮った写真 ---------- */
const MAXN = 44,
  NEAR = 42,
  uNear = { value: new THREE.Vector4(NEAR, NEAR, NEAR, NEAR) },
  uEye = { value: new THREE.Vector2() };
let lastQ = 0;
export const treeList = () => all;
let farG = null,
  near = [],
  all = [],
  last = new THREE.Vector3(1e9, 0, 0);
// list: {x,y,z,s,ry,type}  type 0,1=杉 2,3=広葉樹
export function buildTrees(scene, list, GEO, MAT) {
  all = list;
  const g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('normal', q.attributes.normal);
  const a = new Float32Array(list.length * 4),
    b = new Float32Array(list.length * 2);
  list.forEach((t, i) => {
    a.set([t.x, t.y, t.z, t.s], i * 4);
    b.set([t.type, rnd()], i * 2);
  });
  g.setAttribute('tp', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('tq', new THREE.InstancedBufferAttribute(b, 2));
  g.instanceCount = list.length;
  const m = foliage(new THREE.MeshLambertMaterial({ map: TEX.trees }), { size: 1024 }),
    base = m.onBeforeCompile;
  m.alphaTest = 0.5;
  m.onBeforeCompile = s => {
    base(s);
    s.uniforms.uNear = uNear;
    s.uniforms.uEye = uEye;
    s.vertexShader =
      `uniform vec4 uNear; uniform vec2 uEye; attribute vec4 tp; attribute vec2 tq; varying float vt; varying float vh;\n` +
      s.vertexShader
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nvMapUv=vec2(((tq.y>.5?uv.x:1.-uv.x)+tq.x)*.25,1.-uv.y); vt=tq.y; vh=uv.y;'
        )
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 toC=normalize(vec3(cameraPosition.x-tp.x,0.,cameraPosition.z-tp.z)+1e-4); vec3 sd=vec3(toC.z,0.,-toC.x); vec3 objectNormal=normalize(toC*.6+sd*(uv.x-.5)*1.6+vec3(0.,.35+uv.y*.7,0.));`
        )
        .replace(
          '#include <begin_vertex>',
          `float sz=tp.w*(tq.x<1.5?14.6:9.6); vec3 transformed=tp.xyz+sd*position.x*sz+vec3(0.,position.y*sz-.1,0.); int ti=int(tq.x+.5); float rn=ti<2?uNear.x:ti<3?uNear.z:uNear.w; if(distance(uEye,tp.xz)<rn) transformed=vec3(0.,-99.,0.);`
        );
    s.fragmentShader =
      'varying float vt; varying float vh;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb*=(vMapUv.x<.5?1.15:.82)*(.45+.6*vh)*mix(vec3(.6,.72,.6),vec3(1.,.95,.66),vt);'
      );
  };
  farG = g;
  const far = new THREE.Mesh(g, m);
  far.frustumCulled = false;
  scene.add(far);
  near = ['cedar_a', 'cedar_a', 'tree_a', 'tree_b'].map((n, i) =>
    i === 1
      ? null
      : GEO[n].map(({ geo, mat }) => {
          const o = new THREE.InstancedMesh(geo, MAT[mat], MAXN);
          o.count = 0;
          o.castShadow = o.receiveShadow = true;
          o.frustumCulled = false;
          scene.add(o);
          return o;
        })
  );
  near[1] = near[0];
}
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  PV = new THREE.Vector3(),
  SV = new THREE.Vector3();
export function updateTrees(cam) {
  if (last.distanceToSquared(cam) < 1.2 && lastQ === quality.tree) return;
  last.copy(cam);
  lastQ = quality.tree;
  const R = NEAR * quality.tree,
    pick = [[], [], [], []];
  for (const t of all) {
    if (!t.s) continue;
    const d = (t.x - cam.x) ** 2 + (t.z - cam.z) ** 2;
    if (d < R * R) pick[t.type === 1 ? 0 : t.type].push([d, t]);
  }
  // 近い順に MAXN 本までを立体に。あふれた分は、切り替え距離を縮めて遠景用の写真で描く
  [0, 2, 3].forEach(k => {
    const l = pick[k].sort((a, b) => a[0] - b[0]),
      n = Math.min(l.length, MAXN),
      r = l.length > MAXN ? Math.sqrt(l[MAXN][0]) - 1e-3 : R;
    uNear.value.setComponent(k, r);
    if (k === 0) uNear.value.setComponent(1, r);
    for (let i = 0; i < n; i++) {
      const t = l[i][1];
      M.compose(PV.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.ry), SV.setScalar(t.s * (t.type === 3 ? 9 / 8 : 1)));
      for (const o of near[k]) o.setMatrixAt(i, M);
    }
    near[k].forEach(o => {
      o.count = n;
      o.instanceMatrix.needsUpdate = true;
    });
  });
  uEye.value.set(cam.x, cam.z);
}
