// 画面の仕上げ：物のきわの影（AO）、遠くの空気、まぶしさ、色づくり。重い機種では自動で切る
import * as THREE from './three.js';
import { sky, mirror } from './ground.js';
export const look = {
  on: true,
  ao: true,
  bloom: true,
  mirror: true,
  haze: 1,
  sat: 1,
  night: 0,
  red: 0,
  vig: 0.2,
  inside: false,
  away: false // 町の 外（川が ないので、水の 映りこみは いらない）
};
let R,
  rt,
  mir,
  aoT,
  b1,
  b2,
  b3,
  W = 0,
  H = 0,
  ok = false;
const size = new THREE.Vector2();
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const sc = new THREE.Scene(),
  quad = new THREE.Mesh(tri);
quad.frustumCulled = false;
sc.add(quad);
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const mat = (fs, u, d = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: fs,
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    defines: d
  });
const U = {
  tC: { value: null },
  tD: { value: null },
  tA: { value: null },
  tB: { value: null },
  px: { value: new THREE.Vector2() },
  nf: { value: new THREE.Vector2() },
  tp: { value: new THREE.Vector2() },
  ip: { value: new THREE.Matrix4() },
  cw: { value: new THREE.Matrix4() },
  eye: { value: new THREE.Vector3() },
  o: { value: new THREE.Vector4() },
  g: { value: new THREE.Vector4() },
  t: { value: 0 },
  top: sky.top,
  low: sky.low,
  sd: sky.sunDir,
  sc: sky.sunCol,
  dir: { value: new THREE.Vector2() }
};
const LIN = 'uniform vec2 nf; float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }\n'; // 深さ → 距離(m)
const AO = mat(
  `uniform sampler2D tD; uniform vec2 px,tp; varying vec2 v; ${LIN}
  vec3 pos(vec2 u){ float z=lin(texture2D(tD,u).r); return vec3((u*2.-1.)*tp*z,-z); }
  void main(){ vec2 v0=(floor((v-.25*px)/px)+.5)*px; float d0=texture2D(tD,v0).r; if(d0>.99999){ gl_FragColor=vec4(1.,1.,0.,1.); return; }
    vec3 p=pos(v0); float z=-p.z; if(z>110.){ gl_FragColor=vec4(1.,z/1000.,0.,1.); return; }
    vec3 a=pos(v0+vec2(px.x,0.))-p, b=p-pos(v0-vec2(px.x,0.)), c=pos(v0+vec2(0.,px.y))-p, e=p-pos(v0-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e));
    float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, s=0., w=0.; vec2 k=.5/(tp*z);
    for(int i=0;i<N;i++){ float f=(float(i)+.5)/float(N), r=mix(.12,1.7,f*f), g=ph+float(i)*2.39996; vec2 u=v0+vec2(cos(g),sin(g))*r*k; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) continue; vec3 q=pos(u)-p; float l=dot(q,q); s+=max(0.,dot(n,q)-.02-z*.0012)/(l+.02)*sqrt(l)*(1.-smoothstep(1.,4.5,l)); w+=1.; }
    float ao=clamp(1.-s/max(w,1.)*1.9,0.,1.); ao=mix(ao,1.,smoothstep(60.,110.,z)); gl_FragColor=vec4(ao,z/1000.,0.,1.); }`,
  U,
  { N: 10 }
);
const DOWN = mat(
  `uniform sampler2D tC; uniform vec2 px; varying vec2 v; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i+=2) for(int j=-1;j<2;j+=2) c+=min(texture2D(tC,v+vec2(i,j)*px).rgb,vec3(6.)); c*=.25; float l=max(max(c.r,c.g),c.b); gl_FragColor=vec4(c*smoothstep(1.15,3.2,l),1.); }`,
  U
);
const BLUR = mat(
  `uniform sampler2D tB; uniform vec2 dir; varying vec2 v; void main(){ vec3 c=texture2D(tB,v).rgb*.227; c+=(texture2D(tB,v+dir*1.385).rgb+texture2D(tB,v-dir*1.385).rgb)*.316; c+=(texture2D(tB,v+dir*3.231).rgb+texture2D(tB,v-dir*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`,
  U
);
// 写真のように、明るい所が ゆっくり白くなる色づくり
export const GRADE = `vec3 gradeN( vec3 color ) { color = AgXToneMapping(color); float l = dot(color, vec3(.2126,.7152,.0722)); color = max(mix(vec3(l), color, 1.2), 0.); color = clamp(pow(color, vec3(1.24))*1.13, 0., 1.); l = dot(color, vec3(.2126,.7152,.0722)); return clamp(color + mix(vec3(-.006,.0,.012), vec3(.014,.004,-.014), smoothstep(.1,.8,l)), 0., 1.); }\n`;
const COPY = mat(
  `uniform sampler2D tC,tD; varying vec2 v; ${LIN} void main(){ float d=texture2D(tD,v).r; gl_FragColor=vec4(min(texture2D(tC,v).rgb,vec3(5.)),d>.99999?999.:lin(d)); }`,
  U
);
let FIN;
function makeFinal() {
  FIN = mat(
    `uniform sampler2D tC,tD,tA,tB; uniform vec2 px,tp; uniform mat4 cw; uniform vec3 top,low,sd,sc; uniform vec4 o,g; uniform float t; varying vec2 v; ${LIN}
  #include <tonemapping_pars_fragment>
  float aoAt(vec2 u,float z){ float s=0.,w=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec2 q=texture2D(tA,u+(vec2(i,j)-1.5)*px*2.).rg; float k=1./(.02+abs(q.g*1000.-z)/(.3+z*.02)); s+=q.r*k; w+=k; } return s/w; }
  void main(){ vec3 c=texture2D(tC,v).rgb; float d=texture2D(tD,v).r, z=lin(d);
    #ifdef SHARP
    vec3 b=(texture2D(tC,v+vec2(px.x,0.)).rgb+texture2D(tC,v-vec2(px.x,0.)).rgb+texture2D(tC,v+vec2(0.,px.y)).rgb+texture2D(tC,v-vec2(0.,px.y)).rgb)*.25; vec3 hi=c-b; c=max(c+clamp(hi*.38,-.1*(c+.02),.14*(c+.02)),0.);
    #endif
    if(d<.99999){ if(o.x>0.){ float a=mix(1.,aoAt(v,z),o.x); float l=dot(c,vec3(.3,.6,.1)); c*=mix(vec3(a),vec3(a)*vec3(1.,.985,.97)+vec3(0.,.004,.012)*(1.-a),.8); }
      vec3 r=(cw*vec4(normalize(vec3((v*2.-1.)*tp,-1.)),0.)).xyz; float s=max(dot(r,sd),0.), h=1.-exp(-max(0.,z-45.)*.00095*o.z); vec3 air=mix(mix(low,top,.42)*.82,sc*1.05,pow(s,6.)*.42); c=mix(c,air,h*.74); }      // 遠くほど 青くかすむ
    c+=texture2D(tB,v).rgb*o.y; vec2 q=v-.5; c*=1.-o.w*smoothstep(.1,.62,dot(q,q)*1.5);
    c=gradeN(c*g.x); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,g.y); c=LinearTosRGB(vec4(c,1.)).rgb; c+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c,1.); }`,
    U,
    { SHARP: 1 }
  );
}
export function initPost(renderer) {
  R = renderer;
  const gl = R.getContext();
  ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  makeFinal();
  return ok;
}
const T = (w, h, o = {}) =>
  new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    ...o
  });
function fit() {
  R.getDrawingBufferSize(size);
  if (size.x === W && size.y === H && rt) return;
  W = size.x;
  H = size.y;
  for (const r of [rt, mir, aoT, b1, b2, b3]) r?.dispose();
  rt?.depthTexture?.dispose();
  mir = T(W / 2, H / 2);
  mirror.on.value = 0;
  rt = T(W, H, { samples: 4, depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  R.setRenderTarget(rt);
  {
    const gl = R.getContext();
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      ok = false;
      R.setRenderTarget(null);
      return;
    }
  }
  aoT = T(W / 2, H / 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  b1 = T(W / 4, H / 4);
  b2 = T(W / 8, H / 8);
  b3 = T(W / 8, H / 8);
}
const pass = (m, to) => {
  quad.material = m;
  R.setRenderTarget(to);
  R.render(sc, cam);
};
export function draw(scene, camera, now = 0) {
  if (!look.on || !ok) {
    R.setRenderTarget(null);
    R.render(scene, camera);
    return;
  }
  fit();
  if (!ok) return draw(scene, camera, now);
  const au = R.shadowMap.autoUpdate;
  R.setRenderTarget(rt);
  R.clear();
  R.render(scene, camera);
  R.shadowMap.autoUpdate = false;
  const th = Math.tan((camera.fov * Math.PI) / 360);
  U.tp.value.set(th * camera.aspect, th);
  U.nf.value.set(camera.near, camera.far);
  U.cw.value.copy(camera.matrixWorld);
  U.tC.value = rt.texture;
  U.tD.value = rt.depthTexture;
  U.t.value = now % 7;
  if (look.mirror && !look.inside && !look.away) {
    pass(COPY, mir);
    mirror.tP.value = mir.texture;
    mirror.pv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    mirror.on.value = 1;
  } else mirror.on.value = 0;
  if (look.ao) {
    U.px.value.set(1 / W, 1 / H);
    pass(AO, aoT);
    U.tA.value = aoT.texture;
  }
  if (look.bloom) {
    U.px.value.set(1 / W, 1 / H);
    pass(DOWN, b1);
    U.tB.value = b1.texture;
    U.dir.value.set(8 / W, 0);
    pass(BLUR, b2);
    U.tB.value = b2.texture;
    U.dir.value.set(0, 8 / H);
    pass(BLUR, b3);
    U.tB.value = b3.texture;
    U.dir.value.set(16 / W, 0);
    pass(BLUR, b2);
    U.tB.value = b2.texture;
    U.dir.value.set(0, 16 / H);
    pass(BLUR, b3);
    U.tB.value = b3.texture;
  }
  U.px.value.set(1 / W, 1 / H);
  U.o.value.set(look.ao ? 0.9 : 0, look.bloom ? 0.5 : 0, look.inside ? 0 : look.haze, look.vig);
  U.g.value.set(1, look.sat, 0, 0);
  pass(FIN, null);
  R.shadowMap.autoUpdate = au;
}
