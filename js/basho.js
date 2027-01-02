// 町の 外の 場所（日向浜・巨人の村・遊園地…）の しくみ。行く ときに はじめて 読みこんで 組み立てる
// 1つの 場所は js/rooms.js の「部屋」と 同じ あつかい（room.key が 場所の 名まえに なる）なので、襲来や 虫は 出ない
import * as THREE from './three.js';
import { MAT, TEX, GEO, model, loadPack, unique, time as wave } from './assets.js';
import { FAR, tabi, heightAt } from './terrain.js';
import { addBox, addCircle, addPlatform, surfaceAt } from './physics.js';
import { ROOMS, room, setRoom, fade, fading } from './rooms.js';
import { player, cam, warpTo } from './player.js';
import { life, saveLife, earn, eat, heal } from './store.js';
import { farMat, cloudMats } from './world.js';
import { GAMES } from './games.js';
import { time } from './daynight.js';
import { later } from './timer.js';
import { sfx } from './audio.js';
import { hito } from './hito.js';
import { join } from './sumu.js';
import { board, mesh } from './parts.js';
import { stage } from './cast.js';
import { hush } from './villagers.js';

const $ = id => document.getElementById(id),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  STEP = 700;
export const BASHO = {};
let scene,
  A,
  going = false;
/* d = { name, sub, files, people, gate:[x, z, 帰った ときの 向き, 広さ], fuda:[x, z, 文字]（町の 道しるべ）, label, can:()=>行けるか, h:(x,z)=>高さ, kind, water, edge:[x0,z0,x1,z1]か 半径か (位置, 中心の x)=>直す,
   start:[x, z, 向き], door:[x, z]（帰り口。はぶくと start）, build(P), update(dt, now, P), arrive(P), sky, sea, wind, quiet, roof, bgm, map, names } */
export function basho(k, d) {
  const i = Object.keys(BASHO).length,
    e = d.edge || 60;
  BASHO[k] = Object.assign(d, {
    k,
    x: FAR + 400 + i * STEP,
    edge(p) {
      if (e.call) e(p, d.x);
      else if (typeof e === 'number') {
        const r = Math.hypot(p.x - d.x, p.z);
        if (r > e) {
          p.x = d.x + ((p.x - d.x) * e) / r;
          p.z *= e / r;
        }
      } else {
        p.x = clamp(p.x, d.x + e[0], d.x + e[2]);
        p.z = clamp(p.z, e[1], e[3]);
      }
    }
  });
  ROOMS[k] = { name: d.name, far: d, enter: '' };
}
// 絵日記や 地図で 「町の どこから 行くか」
export const gateOf = k => ROOMS[k]?.far?.gate || ROOMS[ROOMS[k]?.base]?.far?.gate || null;

/* ---------- 地面 ---------- */
// 3つの 絵（草・土・もう1つ）を、点ごとの 重みで まぜる。色も 点ごとに つけられる
function groundMat(third, rep) {
  const m = unique(new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gA: { value: TEX.grass }, gB: { value: TEX.dirt }, gC: { value: TEX[third] } });
    s.vertexShader =
      'attribute vec3 ww; varying vec3 gw; varying vec2 gp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngw=ww; gp=position.xz;');
    s.fragmentShader =
      'uniform sampler2D gA,gB,gC; varying vec3 gw; varying vec2 gp;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `{ vec2 q=gp*${rep.toFixed(3)}; vec3 a=texture2D(gA,q).rgb, b=texture2D(gB,q*.8).rgb, c=texture2D(gC,q*.7).rgb;
          float v=dot(texture2D(gB,gp*.021).rgb,vec3(.333))*2.6; vec3 t=a*gw.x*1.5+b*gw.y*1.7+c*gw.z*1.5; diffuseColor.rgb*=t*mix(1.,v,.35); }`
      );
  };
  return m;
}
// 地面に はりつく 板が ちらつかない ように
const FLATS = {},
  flat = n => {
    if (!FLATS[n]) {
      const m = (FLATS[n] = unique(MAT[n].clone()));
      m.polygonOffset = true;
      m.polygonOffsetFactor = m.polygonOffsetUnits = n === 'line' ? -6 : -3;
    }
    return FLATS[n];
  };
const near = new THREE.Object3D();
class Place {
  constructor(d) {
    this.d = d;
    this.k = d.k;
    this.api = A;
    this.x = d.x;
    this.L = [];
    this.g = new THREE.Group();
    this.g.position.x = d.x;
    scene.add(this.g);
  }
  h(x, z) {
    return this.d.h(x, z);
  }
  // 人の 立つ ところ（世界の 座標）
  at(x, z, f = 0, up = 0) {
    return [this.x + x, this.h(x, z) + up, z, f];
  }
  put(name, x, z, ry = 0, s = 1, y = this.h(x, z)) {
    const m = model(name, this.g);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.scale.setScalar(s);
    return m;
  }
  // 同じ ものを たくさん：L=[[x, z, 向き, 大きさ, 高さ]…]
  many(name, L, shadow = true) {
    const R = [];
    for (const { geo, mat } of GEO[name] || []) {
      const m = new THREE.InstancedMesh(geo, MAT[mat], L.length);
      L.forEach(([x, z, ry = 0, s = 1, y], i) => {
        near.position.set(x, y ?? this.h(x, z), z);
        near.rotation.set(0, ry, 0);
        near.scale.setScalar(s);
        near.updateMatrix();
        m.setMatrixAt(i, near.matrix);
      });
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      this.g.add(m);
      R.push(m);
    }
    return R;
  }
  // 地面。o = { x0, z0, x1, z1, nx, nz, mix:(x,z,h)=>[草,土,3つ目], col:(x,z,h)=>[r,g,b], third, rep }。高さは 見えて いる 三角と ぴったり 同じに なる
  ground(o) {
    const { x0, z0, x1, z1, nx, nz } = o,
      f = this.d.h,
      H = new Float32Array((nx + 1) * (nz + 1)),
      P = [],
      C = [],
      W = [],
      I = [],
      dx = (x1 - x0) / nx,
      dz = (z1 - z0) / nz;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * dx,
          z = z0 + j * dz,
          y = (H[j * (nx + 1) + i] = f(x, z));
        P.push(x, y, z);
        W.push(...(o.mix?.(x, z, y) || [0, 1, 0]));
        C.push(...(o.col?.(x, z, y) || [1, 1, 1]));
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + nx + 1;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('ww', new THREE.Float32BufferAttribute(W, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMat(o.third || 'gravel', o.rep || 0.35));
    m.receiveShadow = true;
    this.g.add(m);
    this.d.h = (x, z) => {
      const u = (x - x0) / dx,
        v = (z - z0) / dz;
      if (u < 0 || v < 0 || u >= nx || v >= nz) return f(x, z);
      const i = u | 0,
        j = v | 0,
        p = u - i,
        q = v - j,
        k = j * (nx + 1) + i,
        a = H[k],
        b = H[k + 1],
        c = H[k + nx + 1],
        e = H[k + nx + 2];
      return p + q <= 1 ? a + (b - a) * p + (c - a) * q : e + (c - e) * (1 - p) + (b - e) * (1 - q);
    };
    return m;
  }
  solid(x, z, w, d, top = 5, ry = 0, lo, hi) {
    return addBox(this.x + x, z, w, d, top, lo, hi, ry);
  }
  post(x, z, r, top) {
    addCircle(this.x + x, z, r, top);
  }
  floor(x, z, w, d, y, kind, ry) {
    return addPlatform(this.x + x, z, w, d, typeof y === 'function' ? (X, Z, c) => y(X - this.x, Z, c) : y, kind, ry);
  }
  // 話せる 人。at は この 場所の 座標 [x, z, 向き, 上げる 高さ]
  who(o) {
    const [x, z, f = 0, up = 0] = o.at;
    return hito({
      ...o,
      k: this.k + '_' + o.k,
      at: this.at(x, z, f, up),
      walk: o.walk?.map(([a, b, ...r]) => [this.x + a, b, ...r]),
      floor: o.walk ? (X, Z) => surfaceAt(X, Z, this.h(X - this.x, Z) + 0.9).y + up : undefined,
      on: () => room.key === this.k && (!o.on || o.on())
    });
  }
  // 人の 形を して いない 住人（幽霊・着ぐるみ など）。g は 前が +z。近づくと こっちを むく
  mono(k, g, x, z, f, o) {
    const y = o.y ?? this.h(x, z);
    g.position.set(x, y, z);
    g.rotation.y = f;
    if (!g.parent) this.g.add(g);
    const n = join(this.k + '_' + k, {
      id: this.k + '_' + k,
      label: o.name,
      g,
      pos: new THREE.Vector3(this.x + x, y, z),
      tall: 1.9,
      R: 1.5,
      face: f,
      f0: f,
      y0: y,
      ...o,
      lines: typeof o.lines === 'function' ? o.lines : () => o.lines
    });
    this.L.push(n);
    return n;
  }
  step(dt, now) {
    const p = player.pos;
    for (const n of this.L) {
      const d = Math.hypot(p.x - n.pos.x, p.z - n.pos.z);
      if (d > 70) continue;
      n.talkT = Math.max(0, n.talkT - dt);
      if (!n.fix) {
        const f = d < n.R + 3 ? Math.atan2(p.x - n.pos.x, p.z - n.pos.z) : n.f0,
          e = Math.atan2(Math.sin(f - n.face), Math.cos(f - n.face));
        n.face += e * (1 - Math.exp(-dt * 4));
        n.g.rotation.y = n.face;
      }
      if (n.fuwa) n.g.position.y = n.y0 + n.fuwa * (1 + Math.sin(now * 1.7 + n.pos.x) * 0.5);
      n.move?.(dt, now, n);
    }
  }
  // できること（ボタン）
  spot(x, z, r, label, go, o = {}) {
    const s = {
      x: this.x + x,
      z,
      y: o.y,
      k: this.k,
      hide: 1,
      ok: p => room.key === this.k && Math.hypot(p.x - this.x - x, p.z - z) < r && (!o.ok || o.ok(p)),
      label,
      go
    };
    A.spot(s);
    return s;
  }
  game(id, x, z, r = 2.2, ok) {
    A.spot({ ...A.gameSpot(id, this.x + x, z, r, this.k), ...(ok ? { on: ok } : {}) });
  }
  // 道：L=[[x, z]…] に そって、はば w。line=白い 線を ひく
  road(L, w, { mat: name = 'asphalt', line = true, up = 0.035 } = {}) {
    const c = new THREE.CatmullRomCurve3(
        L.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'centripetal'
      ),
      len = c.getLength(),
      n = Math.ceil(len / 1.5),
      strip = (a, b, m, y, on = () => true) => {
        const V = [],
          U = [],
          I = [],
          k = Math.max(1, Math.round((b - a) / 1.2));
        for (let i = 0; i <= n; i++) {
          const q = c.getPointAt(i / n),
            t = c.getTangentAt(i / n);
          for (let j = 0; j <= k; j++) {
            const o = a + ((b - a) * j) / k,
              x = q.x - t.z * o,
              z = q.z + t.x * o;
            V.push(x, this.h(x, z) + y, z);
            U.push(x / 3, z / 3);
            if (i < n && j < k && on(i)) {
              const e = i * (k + 1) + j,
                f = e + k + 1;
              I.push(e, e + 1, f, e + 1, f + 1, f);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(V.length).fill(1), 3));
        g.setIndex(I);
        g.computeVertexNormals();
        const e = new THREE.Mesh(g, flat(m));
        e.receiveShadow = true;
        this.g.add(e);
      };
    strip(-w / 2, w / 2, name, up);
    if (!line) return;
    for (const s of [-1, 1]) strip((s * (w - 0.5)) / 2 - 0.07, (s * (w - 0.5)) / 2 + 0.07, 'line', up + 0.012);
    if (w > 5) strip(-0.07, 0.07, 'line', up + 0.012, i => i % 4 < 2);
  }
  // 立て札
  sign(L, x, z, ry, w = 1.6, h = 0.7, { y = 1.5, bg, fg, edge, leg = true } = {}) {
    const g = new THREE.Group(),
      b = board(L, w, h, bg, fg, edge);
    g.position.set(x, this.h(x, z), z);
    g.rotation.y = ry;
    b.position.set(0, y, 0.045);
    g.add(b);
    mesh(new THREE.BoxGeometry(w, h, 0.03), 0xa89878, g, 0, y, 0.025);
    if (leg)
      for (const s of [-1, 1])
        mesh(
          new THREE.BoxGeometry(Math.max(0.07, w * 0.04), y + h / 2, Math.max(0.06, w * 0.02)),
          0x8a7458,
          g,
          s * w * 0.36,
          (y + h / 2) / 2,
          0
        );
    this.g.add(g);
    return g;
  }
}
/* ---------- 遠くの 山なみ・島・入道雲 ---------- */
// R=まん中からの 距離、f(角度 0〜1)=高さ。0 いかの ところは かかない
export function skyline(P, R, f, sh = 1, n = 240) {
  const p = [],
    c = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 6.2832,
      h = f(i / n);
    for (const [y, s] of [
      [-30, 1.25],
      [h * 0.45, 1.1],
      [h, sh]
    ]) {
      p.push(Math.sin(a) * R, y, Math.cos(a) * R);
      c.push(s, s, s);
    }
    if (i < n && (h > 0 || f((i + 1) / n) > 0))
      for (const o of [0, 1]) {
        const b = i * 3 + o;
        ix.push(b, b + 1, b + 3, b + 1, b + 4, b + 3);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  farMat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, farMat);
  m.renderOrder = -7;
  m.frustumCulled = false;
  P.g.add(m);
  return m;
}
// L = [[向き（ラジアン。0=南・+z）, 雲の 絵 0〜3, 大きさ, 高さ]…]
export function clouds(P, L, R = 800) {
  for (const [a, k, s, y] of L) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.625), cloudMats[k]);
    m.geometry.scale(1, -1, 1);
    m.geometry.index.array.reverse();
    m.position.set(Math.sin(a) * R, y, Math.cos(a) * R);
    m.rotation.order = 'YXZ';
    m.rotation.set(0, a + Math.PI, 0);
    m.renderOrder = -8;
    m.frustumCulled = false;
    P.g.add(m);
  }
}
// ミニゲーム（とおい 場所の もの）
export const game = (far, id, name, rule, medal, d) => {
  GAMES[id] = { id, chap: BASHO[far]?.name || '町の外', far, name, rule, medal, alone: true, ...d };
};
// 短い 映像。d = { sec, start(), tick(秒, dt, カメラ), end() }。ボタンで とばせる
export function film(d) {
  let t = 0,
    back = null;
  A.mode({
    film: true,
    calm: true,
    label: () => '',
    enter() {
      hush();
      back = stage(time.hour);
      $('app').classList.add('talky');
      d.start?.();
    },
    exit() {
      back?.(time.hour);
      $('app').classList.remove('talky');
      hush();
      d.end?.();
    },
    act: () => A.end(),
    update(dt) {
      t += dt;
      A.eye.fov = 50;
      d.tick(t, dt, A.eye);
      if (t > d.sec) A.end();
    }
  });
}
// 食べものの 店。L=[[名まえ, ねだん, おなか, 体力, 食べた あとの ひとこと]…]
export const eatShop = (title, text, L) => {
  const show = () =>
    A.menu(
      title,
      text,
      L.map(([n, yen, f, h, note]) => [
        n,
        yen.toLocaleString() + '円',
        life.yen >= yen,
        () => {
          earn(-yen);
          eat(f);
          heal(h);
          sfx('eat');
          A.toast(n, note, 3.5);
          show();
        }
      ])
    );
  show();
};
/* ---------- 海 ---------- */
// 広い 水面。深さは 点ごとに もって おき、浅い ところは すきとおって、波うちぎわに 白い あわが よせる
export function sea(P, { x0, z0, x1, z1, nx, nz, y = 0, deep = 0x0e5a78, shoal = 0x49b8b0, out = 900, mat: M0 }) {
  const V = [],
    D = [],
    I = [],
    X = [],
    Z = [];
  for (let i = 0; i <= nx; i++) X.push(x0 + ((x1 - x0) * i) / nx);
  for (let j = 0; j <= nz; j++) Z.push(z0 + ((z1 - z0) * j) / nz);
  X.unshift(x0 - out);
  X.push(x1 + out);
  Z.push(z1 + out * 0.3, z1 + out);
  for (const z of Z)
    for (const x of X) {
      V.push(x, y, z);
      D.push(x < x0 || x > x1 || z > z1 ? 9 : y - P.h(x, z));
    }
  const w = X.length;
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      if (D[a] < -1.2 && D[a + 1] < -1.2 && D[a + w] < -1.2 && D[a + w + 1] < -1.2) continue;
      I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('dep', new THREE.Float32BufferAttribute(D, 1));
  g.setIndex(I);
  const m = new THREE.Mesh(g, M0 || seaMat(deep, shoal));
  m.renderOrder = 2;
  m.frustumCulled = false;
  P.g.add(m);
  return m;
}
export const seaMat = (deep, shoal) =>
  new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
      deep: { value: new THREE.Color(deep) },
      shoal: { value: new THREE.Color(shoal) },
      tN: { value: TEX.water_n },
      top: A.sky.top,
      low: A.sky.low,
      sd: A.sky.sunDir,
      sc: A.sky.sunCol,
      amb: A.sky.amb,
      t: wave
    }),
    vertexShader: `varying vec3 w; varying float dp; attribute float dep; uniform float t;
      #include <fog_pars_vertex>
      void main(){ vec4 q=modelMatrix*vec4(position,1.); dp=dep; float k=smoothstep(.2,4.,dep);
        q.y+=k*(sin(q.z*.16+t*.9+sin(q.x*.03)*2.)*.16+sin(q.x*.11+q.z*.21+t*1.3)*.09); w=q.xyz; vec4 mvPosition=viewMatrix*q; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D tN; uniform vec3 top,low,sd,sc,deep,shoal; uniform float t,amb; varying vec3 w; varying float dp;
      #include <fog_pars_fragment>
      void main(){ vec2 p=w.xz; float dist=length(cameraPosition-w);
        vec3 a=texture2D(tN,p*.045+vec2(t*.008,-t*.014)).xyz*2.-1., b=texture2D(tN,p*.13+vec2(-t*.02,-t*.03)).xyz*2.-1., c0=texture2D(tN,p*.5+vec2(t*.05,-t*.06)).xyz*2.-1.;
        vec2 s2=(a.xy+b.xy*.8+c0.xy*.5*exp(-dist*.03))*.3/(1.+dist*.004); vec3 n=normalize(vec3(s2.x,1.,-s2.y)), V=normalize(cameraPosition-w);
        float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sky=mix(low,top,pow(clamp(R.y*1.5,0.,1.),.6));
        float d=max(dp+b.z*.05,0.); vec3 body=mix(shoal,deep,1.-exp(-d*.55))*(.35+.75*amb); body+=shoal*.25*max(a.x+b.y,0.)*amb;
        vec3 c=mix(body,sky,fr*.9); c+=sc*pow(max(dot(R,sd),0.),220.)*2.2;
        float sw=.5+.5*sin(t*.72+p.x*.05), edge=dp-(.05+.16*sw), lace=texture2D(tN,p*.22+vec2(0.,t*.02)).x*.6+texture2D(tN,p*.61-vec2(t*.03,0.)).y*.4;
        float foam=smoothstep(.16,.0,abs(edge))*.95+smoothstep(.5,.05,edge)*step(0.,edge)*smoothstep(.46,.62,lace)*.8;
        for(int i=0;i<3;i++){ float fi=float(i), f=fract(t*.06+fi*.333), at=mix(3.2,.35,f); foam+=smoothstep(.16*(1.-f*.4),.0,abs(dp-at-b.x*.15))*smoothstep(.36,.6,lace+f*.15)*(.25+.75*f); }
        c=mix(c,vec3(.96,.98,1.)*(.25+.8*amb),clamp(foam,0.,1.));
        float al=clamp(mix(smoothstep(-.02,.1,dp-.16*(1.-sw)*.6)*(.38+.62*(1.-exp(-d*1.1))),1.,fr)+foam*.5,0.,1.); gl_FragColor=vec4(c,al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });

/* ---------- 行く・帰る ---------- */
// 帰ったら、その場所だけの 絵と 形を 画面の メモリから おろす（また 行くと、ひとりでに のる）
function rest(P) {
  const own = new Set(Object.values(GEO).flatMap(L => L.map(q => q.geo))),
    tex = new Set(Object.values(TEX));
  P?.g.traverse(o => {
    if (o.geometry && !own.has(o.geometry)) o.geometry.dispose();
    for (const m of [].concat(o.material || []))
      for (const k of ['map', 'emissiveMap']) if (m[k] && !tex.has(m[k])) m[k].dispose();
  });
}
const gone = d => {
  d?.left?.(d.P);
  rest(d?.P);
};
const load = d =>
  (d.ready ||= loadPack(d.files, d.people).catch(e => {
    d.ready = null;
    throw e;
  }));
function make(d) {
  if (d.P) return;
  d.P = new Place(d);
  ROOMS[d.k].g = d.P.g;
  tabi.d = d; // 高さを しらべられる ように
  d.build(d.P);
  if (d.gate) d.P.spot(...(d.door || d.start).slice(0, 2), d.exitR || 2.6, d.exit || '日向町へ かえる', goBack);
}
// 場所の 名まえを 大きく 出す
export function chimei(name, sub = '', red = false) {
  const e = $('chimei');
  e.firstChild.textContent = name;
  e.lastChild.textContent = sub;
  e.classList.toggle('red', red);
  e.classList.remove('in');
  void e.offsetWidth;
  e.classList.add('in');
}
function stand(d, at = d.start) {
  setRoom(d.k);
  const [x, z, f = 0] = at;
  warpTo(d.x + x, z, f, surfaceAt(d.x + x, z, d.h(x, z) + (at[3] ?? 0.9)).y);
}
// at を 入れると、そこに 立つ（つづきから）
export function goTo(k, at, o = {}) {
  const d = BASHO[k];
  if (going || fading() || !d) return;
  going = true;
  A.off();
  if (!o.still) sfx(d.snd || 'chime');
  const was = tabi.d, // 町の 外から 町の 外へ（開発者メニュー）
    back = room.key === null ? [player.pos.x, player.pos.z] : was?.from;
  fade(
    ok => {
      going = false;
      o.before?.();
      if (!ok) {
        A.toast('いまは 行けない', '電波の いい ところで もう一度。', 3);
        return;
      }
      if (was && was !== d) gone(was);
      make(d);
      stand(d, at);
      d.from = d.gate || o.from || back || d.home || [0, 0];
      d.arrive?.(d.P, !!at);
      if (!at) {
        const first = !life.tabi[k];
        life.tabi[k] = (life.tabi[k] || 0) + 1;
        saveLife();
        chimei(d.name, d.sub || '');
        if (first) later(2.6, () => A.fun(d.fun || k));
      }
    },
    true,
    load(d)
  );
}
export function goBack(say = '') {
  const d = tabi.d;
  if (!d || going || fading()) return;
  sfx('chime');
  fade(() => home(say));
}
function home(say) {
  const d = tabi.d;
  if (!d) return;
  const [x, z, f = 0] = d.gate || d.from || d.home || [0, 0];
  setRoom(null);
  warpTo(x, z, f);
  gone(d);
  if (say) A.toast(say[0] || say, say[1] || '', 3.5);
}
// 帰り道が 空から など、ふつうと ちがう とき
export const leaveTo = (x, z, f = 0) => {
  const d = tabi.d;
  setRoom(null);
  warpTo(x, z, f);
  gone(d);
};
// いまの 居場所（つづきから の ため）
export const spotNow = () => {
  const d = tabi.d;
  if (!d) return null;
  const r = ROOMS[room.key],
    p = r.far ? player.pos : { x: r.out[0], z: r.out[1] };
  return [d.k, Math.round((p.x - d.x) * 100) / 100, Math.round(p.z * 100) / 100, player.face];
};

/* ---------- 町の がわの 入り口 ---------- */
export const gateAt = (p, car) => {
  for (const k in BASHO) {
    const d = BASHO[k];
    if (!d.gate || (car && d.walk)) continue;
    if (Math.hypot(p.x - d.gate[0], p.z - d.gate[1]) < d.gate[3] * (car ? 2.4 : 1) && (!d.can || d.can())) return d;
  }
  return null;
};
export const gateSpots = () =>
  Object.values(BASHO)
    .filter(d => d.gate)
    .map(d => ({
      x: d.gate[0],
      z: d.gate[1],
      k: null,
      hide: 1,
      ok: p => !p.car && room.key === null && gateAt(p) === d,
      label: () => d.label,
      go: () => goTo(d.k)
    }))
    // しまって いる 時間（夜だけ 開く 店など）
    .concat(
      Object.values(BASHO)
        .filter(d => d.gate && d.shut)
        .map(d => ({
          x: d.gate[0],
          z: d.gate[1],
          k: null,
          hide: 1,
          ok: p => !p.car && !d.can() && Math.hypot(p.x - d.gate[0], p.z - d.gate[1]) < d.gate[3],
          label: () => d.shut[0],
          go: () => A.toast(d.shut[1], d.shut[2] || '', 3)
        }))
    );
export function initBasho(s, api) {
  scene = s;
  A = api;
  life.tabi ||= {};
  for (const k in BASHO) {
    const d = BASHO[k];
    d.town?.(s, api);
    if (!d.fuda) continue;
    // 町の 道しるべ（青い 看板）
    const [x, z, L, ry = 0] = d.fuda,
      g = new THREE.Group(),
      b = board(L, 1.9, 0.95, '#1d5c9c', '#fff', '#fff');
    g.position.set(x, heightAt(x, z), z);
    g.rotation.y = ry;
    b.position.set(0, 2.5, 0.08);
    mesh(new THREE.BoxGeometry(1.9, 0.95, 0.03), 0x9aa0a6, g, 0, 2.5, 0.06);
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 3, 8), 0xb8bcc0, g, 0, 1.5, 0);
    g.add(b);
    s.add(g);
    addCircle(x, z, 0.12, 3);
  }
}
let tick = 0;
export function updateBasho(dt, now) {
  const d = tabi.d;
  if (d) {
    if (player.pos.x < FAR) d.inside?.(dt, now, d.P);
    else if (d.P) {
      d.P.step(dt, now);
      d.update?.(dt, now, d.P);
    }
    // 夏休みの さいごの 夜は、うちに かえる
    if (A.last() && time.hour > 19.5 && !going && !fading() && !A.busy())
      goBack(['日が くれた', 'さいごの 夜は うちで。']);
    return;
  }
  if ((tick -= dt) > 0) return;
  tick = 1;
  // 近くに きたら、先に 読んで おく
  const p = player.pos;
  if (p.x < 900)
    for (const k in BASHO) {
      const q = BASHO[k];
      if (!q.ready && q.gate && (!q.can || q.can()) && Math.hypot(p.x - q.gate[0], p.z - q.gate[1]) < 46)
        load(q).catch(() => {});
    }
}
export { $ as byId, clamp, mesh, board };
