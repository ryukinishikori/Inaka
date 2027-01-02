// 町はずれの 肝だめしの 林：夜に 行くと、かるい 心霊現象が ひとつずつ おきる。勝ち負けは なく、歩いて 見るだけ
import * as THREE from './three.js';
import { model } from './assets.js';
import { KIMO } from './map.js';
import { player } from './player.js';
import { heightAt } from './terrain.js';
import { surfaceAt } from './physics.js';
import { time, gloom, firefly } from './daynight.js';
import { room } from './rooms.js';
import { sfx, still } from './audio.js';
import { say } from './villagers.js';
import { toast } from './memories.js';
import { lit, night } from './ghost.js';
import { rr, pick, clamp, shuffle } from './game.js';
import { LS, earn } from './store.js';
import { later } from './timer.js';
import * as events from './events.js';

const $ = id => document.getElementById(id),
  { x: X, z: Z } = KIMO,
  V3 = THREE.Vector3,
  HOUSE = [X + 9.5, Z + 0.3], // 空き家（入口は 西がわ）
  BOOTH = [X - 6.3, Z + 4.3],
  WELL = [X - 0.6, Z + 7.4],
  DOOR = [X + 6.1, Z + 2.3],
  H = (x, z) => surfaceAt(x, z, heightAt(x, z) + 1).y,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = k => k * k * (3 - 2 * k),
  dist = (a, b) => Math.hypot(a.x - b[0], a.z - b[1]);
let scene,
  eye,
  A = {},
  O = null, // 動く もの ひとそろい
  now = 0; // いま おきている こと
let gap = 0,
  cur = null,
  tell = 0,
  deck = [],
  near = false,
  was = false;
const seen = new Set(LS.get('natsu-kimo', []));

/* ---------- 見た目の 部品 ---------- */
// ぼんやり 光る 玉（青い 人だま・電話ボックスの 明かり）
function orbs(n, color, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        k: { value: 1 },
        t: { value: 0 },
        h: { value: 800 },
        s: { value: size },
        c: { value: new THREE.Color(color) }
      },
      vertexShader:
        'uniform float t,h,s; varying float b; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(h*s/-m.z,300.); b=.8+.2*sin(t*9.+position.x*3.); }',
      fragmentShader:
        'uniform float k; uniform vec3 c; varying float b; void main(){ vec2 q=gl_PointCoord-.5; q.y=q.y>0.?q.y*1.25:q.y*.8; float r=length(q)*2.; float a=pow(max(0.,1.-r),2.2)*b*k; gl_FragColor=vec4(c*a*1.5+vec3(1.)*pow(max(0.,1.-r*3.2),2.)*k*.9,1.); }'
    })
  );
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  return m;
}
const put = (o, i, x, y, z) => {
  o.geometry.attributes.position.setXYZ(i, x, y, z);
  o.geometry.attributes.position.needsUpdate = true;
};
const paint = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const plane = (w, h, map, o = {}) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...o })
  );
  scene.add(m);
  return m;
};
// うすく すける 白い 人かげ
function shade(s = 1.1) {
  const g = lit('yurei', 0.62),
    L = [];
  g.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    L.push(o.material);
  });
  g.scale.setScalar(s);
  g.visible = false;
  g.userData.fade = k => {
    g.visible = k > 0.02;
    for (const m of L) m.opacity = k;
  };
  scene.add(g);
  return g;
}
function build() {
  if (O) return;
  O = {};
  // お地蔵さん 6体（と、ときどき 7体め）
  O.J = Array.from({ length: 7 }, (_, i) => {
    const x = X - 8.4 + i * 1.12,
      z = Z - 5.4 + Math.sin(i * 1.7) * 0.12;
    return { x, z, y: H(x, z) - 0.04, a: 0, on: i < 6 };
  });
  O.jz = [];
  model('jizo1').traverse(o => {
    if (!o.isMesh) return;
    const m = new THREE.InstancedMesh(o.geometry, o.material, 7);
    m.frustumCulled = false;
    m.receiveShadow = true;
    O.jz.push(m);
    scene.add(m);
  });
  setJizo();
  // ブランコ：枯れ木の よこ枝から
  O.sw = model('kburanko', scene);
  const a = -0.25,
    tx = X - 1.5 + Math.cos(a) * 2,
    tz = Z - 8.6 - Math.sin(a) * 2;
  O.sw.position.set(tx, heightAt(X - 1.5, Z - 8.6) + 3.5, tz);
  O.sw.rotation.set(0.02, a, 0, 'YXZ');
  O.sw.userData.a = a;
  // 立て札
  const px = KIMO.gate[0] + 1.1,
    pz = KIMO.gate[1] - 2.9;
  O.fuda = plane(
    1.15,
    0.8,
    paint(460, 320, g => {
      g.fillStyle = '#6b6252';
      g.fillRect(0, 0, 460, 320);
      for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(${i % 2 ? '30,24,18' : '130,118,96'},.14)`;
        g.fillRect(0, rr(0, 320), 460, rr(1, 5));
      }
      g.textAlign = 'center';
      g.fillStyle = '#7d1712';
      g.font = '800 74px "Shippori Mincho B1",serif';
      g.fillText('立入禁止', 230, 112);
      g.fillStyle = '#1d1712';
      g.font = '800 38px "Shippori Mincho B1",serif';
      g.fillText('夜は 来ないこと', 230, 190);
      g.fillText('何かが 鳴っても', 230, 244);
      g.fillText('出ないこと', 230, 292);
    }),
    { transparent: false, depthWrite: true }
  );
  O.fuda.material.dispose();
  O.fuda.material = new THREE.MeshLambertMaterial({ map: O.fuda.material.map, side: THREE.DoubleSide });
  O.fuda.position.set(px, H(px, pz) + 1.25, pz);
  O.fuda.rotation.set(0, KIMO.ry + Math.PI, 0.09, 'YXZ');
  const leg = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.7, 0.06),
    new THREE.MeshLambertMaterial({ color: 0x4a4036 })
  );
  leg.position.set(px + 0.04, H(px, pz) + 0.75, pz + 0.01);
  leg.rotation.copy(O.fuda.rotation);
  scene.add(leg);
  // 電話ボックスの 明かり
  O.lamp = orbs(1, 0xffe6a8, 3.2);
  put(O.lamp, 0, BOOTH[0], H(BOOTH[0] - 1, BOOTH[1]) + 1.95, BOOTH[1]);
  const pool = paint(128, 128, g => {
    const q = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    q.addColorStop(0, '#ffe2a0');
    q.addColorStop(0.5, '#6a5430');
    q.addColorStop(1, '#000');
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  });
  O.pool = plane(5.4, 5.4, pool, { blending: THREE.AdditiveBlending });
  O.pool.rotation.x = -Math.PI / 2;
  O.pool.position.set(BOOTH[0], H(BOOTH[0], BOOTH[1] - 1.2) + 0.1, BOOTH[1] - 0.7);
  // しょうじの 明かりと、うごく 人かげ
  const hy = heightAt(HOUSE[0], HOUSE[1]) + 0.45;
  O.mado = plane(
    4.7,
    1.95,
    paint(256, 106, g => {
      const q = g.createRadialGradient(120, 70, 6, 128, 60, 150);
      q.addColorStop(0, '#ffd58a');
      q.addColorStop(0.45, '#c9803a');
      q.addColorStop(1, '#3a1a0c');
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 106);
    }),
    { transparent: false, depthWrite: true }
  );
  O.mado.position.set(HOUSE[0] - 2.66, hy + 0.98, HOUSE[1] - 1.55);
  O.mado.rotation.y = -Math.PI / 2;
  O.kage = plane(
    1.1,
    1.75,
    paint(128, 204, g => {
      g.filter = 'blur(3px)';
      g.fillStyle = '#120804';
      g.beginPath();
      g.ellipse(64, 34, 20, 25, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(44, 30);
      g.bezierCurveTo(34, 80, 30, 96, 26, 204);
      g.lineTo(102, 204);
      g.bezierCurveTo(98, 96, 94, 80, 84, 30);
      g.fill();
    })
  );
  O.kage.rotation.y = -Math.PI / 2;
  O.kage.position.set(HOUSE[0] - 2.72, hy + 0.86, HOUSE[1]);
  O.mado.visible = O.kage.visible = false;
  O.hito = orbs(3, 0x4a8cff, 0.85);
  O.sh = shade(1.1);
  O.ball = model('temari', scene);
  O.ball.visible = false;
  O.doll = lit('ichimatsu', 0.55);
  O.doll.scale.setScalar(1.5);
  O.doll.visible = false;
  scene.add(O.doll);
}
const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = new V3(0, 1, 0),
  P0 = new V3(),
  S0 = new V3();
function setJizo() {
  O.J.forEach((j, i) => {
    Q.setFromAxisAngle(UP, j.a);
    M4.compose(P0.set(j.x, j.y, j.z), Q, S0.setScalar(j.on ? 1 : 0));
    for (const m of O.jz) m.setMatrixAt(i, M4);
  });
  for (const m of O.jz) m.instanceMatrix.needsUpdate = true;
}
// 画面に 見えて いるか（うしろや 画面の 外なら false）
function looks(x, y, z, edge = 1) {
  P0.set(x, y, z).project(eye);
  return P0.z < 1 && Math.abs(P0.x) < edge && Math.abs(P0.y) < edge + 0.1;
}
const face = (x, z) => Math.atan2(player.pos.x - x, player.pos.z - z),
  walking = () => player.speed > 1.2;

/* ---------- おきる こと ---------- */
// can = いま おこせるか / on = はじまり / run → true で おわり / off = かたづけ
// ok() を よぶと「見た」ことに なる
const W = {
  denwa: {
    name: 'だれも いない 電話',
    can: () => dist(player.pos, BOOTH) < 15 && dist(player.pos, BOOTH) > 2.2,
    on(s) {
      s.r = 0;
    },
    run(s, dt) {
      if (s.say) return s.u > s.say + 4;
      if ((s.r -= dt) < 0) {
        s.r = 2.6;
        sfx('denwa', clamp(1.25 - dist(player.pos, BOOTH) / 22, 0.25, 1));
      }
      if (s.u > 1.5) ok();
      return s.u > 16;
    },
    btn: {
      x: BOOTH[0],
      z: BOOTH[1] - 1.2,
      r: 1.9,
      label: '電話に 出る',
      go(s) {
        s.say = s.u;
        sfx('tick');
        ok();
        const t = pick([
          '……やっと 出て くれた。……うしろ、見て。',
          '……もしもし？　わたし。いま、林の 入口に いるの。',
          '午前 四時 四十四分を、おしらせします。……ずっと、四時 四十四分です。',
          '……お母さんです。ごはん、できてるわよ。……うちには、もう 帰ってるのにね。'
        ]);
        say({ pos: { x: BOOTH[0], y: 0, z: BOOTH[1] - 0.6 }, tall: 1.9, label: '電話の 声', pitch: 0.6 }, t, 4.5);
        later(3.6, () => sfx('whisper'));
      }
    }
  },
  buranko: {
    name: 'ひとりで ゆれる ブランコ',
    can: () => dist(player.pos, [O.sw.position.x, O.sw.position.z]) > 3.4,
    on(s) {
      s.k = 0;
    },
    run(s, dt) {
      const q = O.sw.position,
        d = dist(player.pos, [q.x, q.z]);
      if (d < 2.4) s.stop = 1; // ちかづくと、ぴたっと 止まる
      s.k = s.stop ? Math.max(0, s.k - dt * 5) : Math.min(1, s.k + dt * 0.35);
      const o = Math.sin(s.u * 1.85) * 0.5 * s.k;
      if (!s.stop && o * (s.o || 0) < 0 && s.k > 0.25) sfx('kishimi', clamp(1.2 - d / 18, 0.15, 1));
      s.o = o;
      O.sw.rotation.x = o;
      if (looks(q.x, q.y - 2.5, q.z) && s.k > 0.5 && d < 17) ok();
      return (s.stop && s.k === 0) || s.u > 22;
    },
    off() {
      O.sw.rotation.x = 0.02;
    }
  },
  jizo: {
    name: 'お地蔵さんが うごいた',
    can: () => dist(player.pos, [X - 5.5, Z - 5.4]) < 13 && !anyJizo(),
    turn(s) {
      for (const j of O.J) j.a = s.back ? Math.PI : face(j.x, j.z);
      setJizo();
    },
    on(s) {
      // ななめから 見て いたら こっちを むく。正面に いたら、みんな 背中を むける
      s.back = Math.abs(face(O.J[3].x, O.J[3].z)) < 0.75;
      this.turn(s);
      s.w = 0;
    },
    run(s, dt) {
      if (anyJizo(0.8)) {
        if (!s.w) sfx('hyudoro');
        s.w += dt;
        if (s.w > 0.5) ok();
      } else {
        this.turn(s);
        if (s.w > 1) return true;
      }
      return s.u > 26;
    }
  },
  nana: {
    name: 'お地蔵さんが 7体 いる',
    can: () => dist(player.pos, [X - 5.5, Z - 5.4]) < 13 && !anyJizo(),
    on(s) {
      O.J[6].on = true;
      O.J[6].a = face(O.J[6].x, O.J[6].z);
      setJizo();
      s.w = 0;
    },
    run(s, dt) {
      const j = O.J[6],
        v = looks(j.x, j.y + 0.8, j.z, 0.8);
      if (v) {
        s.w += dt;
        if (s.w > 0.7) ok();
      }
      return (!v && s.w > 1.2) || (!v && s.u > 26); // 目を はなすと、いなく なる
    },
    off() {
      O.J[6].on = false;
      setJizo();
    }
  },
  kage: {
    name: '林の おくに 立つ 人',
    can: () => !!spotIn(),
    on(s) {
      s.p = spotIn();
      s.k = 0;
      O.sh.position.set(s.p[0], H(...s.p) + 0.06, s.p[1]);
    },
    run(s, dt) {
      const g = O.sh,
        d = dist(player.pos, s.p),
        v = looks(s.p[0], g.position.y + 1.2, s.p[1], 0.95);
      if (d < 7.5 || s.u > 7) s.out = 1;
      s.k = clamp(s.k + (s.out ? -dt * 1.6 : dt * 0.5), 0, 0.8);
      g.rotation.y = face(...s.p);
      g.position.y = H(...s.p) + 0.06 + Math.sin(now * 1.6) * 0.04;
      g.userData.fade(smooth(s.k / 0.8) * 0.8);
      if (v && s.k > 0.45 && !s.h) {
        s.h = 1;
        sfx('hyudoro');
        ok();
      }
      return !!s.out && s.k === 0;
    },
    off() {
      O.sh.userData.fade(0);
    }
  },
  ashioto: {
    name: 'ひとりぶん 多い 足音',
    can: () => walking(),
    on(s) {
      s.w = 0;
    },
    run(s, dt) {
      if (s.n !== undefined) {
        if ((s.r -= dt) < 0) {
          s.r = 0.46;
          if (++s.n <= 4) sfx('steps', 0.6 + s.n * 0.45, 1);
          if (s.n === 2) ok();
        }
        return s.n > 6;
      }
      if (walking()) s.w += dt;
      else if (s.w > 1.4 && player.speed < 0.3) {
        s.n = 0;
        s.r = 0.34;
      }
      return s.u > 24;
    }
  },
  hitodama: {
    name: '青い 人だま',
    can: () => true,
    on() {
      O.hito.visible = true;
    },
    run(s, dt) {
      const p = player.pos,
        a0 = [X + 5.4, Z + 8.9],
        k = smooth(clamp(s.u / 3.5)),
        up = smooth(clamp((s.u - 10) / 2.6));
      O.hito.material.uniforms.t.value = now;
      O.hito.material.uniforms.k.value = Math.min(1, s.u) * (1 - up);
      for (let i = 0; i < 3; i++) {
        const a = s.u * 0.9 + i * 2.1,
          r = 2.6 + Math.sin(s.u * 0.7 + i) * 0.7;
        put(
          O.hito,
          i,
          lerp(a0[0] + i * 0.7 - 0.7, p.x + Math.sin(a) * r, k),
          lerp(H(...a0) + 0.8, p.y + 1.3 + Math.sin(s.u * 2.2 + i * 2) * 0.35, k) + up * 7,
          lerp(a0[1], p.z + Math.cos(a) * r, k)
        );
      }
      if (!s.h && s.u > 1) {
        s.h = 1;
        sfx('hyudoro');
      }
      if (s.u > 4) ok();
      void dt;
      return up >= 1;
    },
    off() {
      O.hito.visible = false;
    }
  },
  mado: {
    name: '空き家に ついた 明かり',
    can: () => dist(player.pos, HOUSE) > 6 && player.pos.x < HOUSE[0] - 4,
    on(s) {
      s.k = 0;
      sfx('creak');
    },
    run(s) {
      const u = s.u,
        on =
          u < 0.5
            ? Math.random() < 0.5
              ? 0.6
              : 0.1
            : u < 9
              ? 0.85 + 0.15 * Math.sin(now * 11) * Math.sin(now * 3.1)
              : 0;
      O.mado.visible = on > 0;
      O.mado.material.color.setScalar(on);
      // 歩いて きて、まん中で 止まり、こっちを むく
      const t = clamp((u - 1.6) / 3.4);
      O.kage.visible = on > 0.3 && u > 1.6;
      O.kage.position.z = HOUSE[1] - 1.55 + lerp(-2.6, 0.1, smooth(t));
      O.kage.position.y = O.mado.position.y - 0.12 + Math.abs(Math.sin(t * 15)) * 0.03 * (t < 1 ? 1 : 0);
      O.kage.scale.x = t < 1 ? 0.72 : lerp(0.72, 1, clamp((u - 5.4) * 2));
      if (u > 2.5 && looks(O.mado.position.x, O.mado.position.y, O.mado.position.z)) ok();
      if (u > 9 && !s.x) {
        s.x = 1;
        sfx('tick');
      }
      return u > 9.6;
    },
    off() {
      O.mado.visible = O.kage.visible = false;
    }
  },
  mari: {
    name: 'ころがって きた てまり',
    can: () => dist(player.pos, DOOR) > 4 && dist(player.pos, DOOR) < 16 && player.pos.x < DOOR[0] - 1,
    on(s) {
      s.p = [...DOOR];
      s.v = 3.1;
      O.ball.visible = true;
      sfx('mari');
    },
    run(s, dt) {
      const b = O.ball,
        g = s.back ? DOOR : [player.pos.x, player.pos.z],
        dx = g[0] - s.p[0],
        dz = g[1] - s.p[1],
        d = Math.hypot(dx, dz) || 1;
      if (s.back) s.v = 5;
      else s.v = d < 1.3 ? 0 : Math.min(3.1, d * 0.9);
      s.p[0] += (dx / d) * s.v * dt;
      s.p[1] += (dz / d) * s.v * dt;
      b.position.set(s.p[0], H(...s.p) + Math.abs(Math.sin(s.u * 5)) * 0.16 * Math.min(1, s.v), s.p[1]);
      b.rotateOnWorldAxis(S0.set(dz / d, 0, -dx / d), (s.v * dt) / 0.13);
      s.near = !s.back && d < 1.8;
      if (s.near) ok();
      if (!s.back && s.u > 15) s.back = 1; // ほうって おくと、ひとりで もどる
      if (s.back && d < 0.5 && !s.end) {
        s.end = s.u;
        b.visible = false;
        later(0.7, () => near && sfx('warai'));
      }
      return !!s.end && s.u > s.end + 2;
    },
    off() {
      O.ball.visible = false;
    },
    btn: {
      ok: s => s.near,
      label: 'てまりを かえす',
      go(s) {
        s.back = 1;
        sfx('mari');
      }
    }
  },
  tegata: {
    name: '画面に ついた 手の あと',
    can: () => true,
    on(s) {
      s.n = 0;
      s.r = 0.3;
      let e = $('tegata');
      if (!e) {
        e = document.createElement('div');
        e.id = 'tegata';
        $('dark').after(e);
      }
      e.innerHTML = '';
      s.e = e;
    },
    run(s, dt) {
      if ((s.r -= dt) < 0 && s.n < 5) {
        const a = [
          [22, 34, -18],
          [70, 52, 14],
          [44, 24, 4],
          [58, 62, 24],
          [34, 58, -30]
        ][s.n++];
        s.r = 0.42;
        s.e.insertAdjacentHTML(
          'beforeend',
          `<svg viewBox="0 0 100 130" style="left:${a[0]}%;top:${a[1]}%;transform:translate(-50%,-50%) rotate(${a[2]}deg) scaleX(${s.n % 2 ? 1 : -1})"><path d="M24 82C18 60 26 56 50 56s34 6 30 26c-3 20-10 34-30 34s-22-14-26-34Z"/><rect x="21" y="18" width="13" height="42" rx="6.5" transform="rotate(-8 27 40)"/><rect x="37" y="6" width="13" height="50" rx="6.5"/><rect x="53" y="9" width="13" height="48" rx="6.5" transform="rotate(5 59 33)"/><rect x="69" y="22" width="11" height="38" rx="5.5" transform="rotate(13 74 41)"/><rect x="2" y="58" width="13" height="40" rx="6.5" transform="rotate(-42 8 78)"/></svg>`
        );
        sfx('petari');
        if (s.n === 3) ok();
      }
      s.e.classList.toggle('out', s.u > 4.4);
      return s.u > 6.2;
    },
    off(s) {
      if (s.e) s.e.innerHTML = '';
    }
  },
  tokei: {
    name: '4時 44分の 時計',
    can: () => true,
    on(s) {
      s.t = $('clock').textContent;
      sfx('kinzoku');
    },
    run(s) {
      const z = s.u < 0.6 || s.u > 5.4;
      $('clock').textContent = z ? s.t.replace(/\d/g, () => (Math.random() * 10) | 0) : s.t.replace(/\d+:\d+/, '4:44');
      $('clock').classList.toggle('noroi', !z);
      if (s.u > 1.2) ok();
      return s.u > 6;
    },
    off(s) {
      $('clock').textContent = s.t;
      $('clock').classList.remove('noroi');
    }
  },
  ningyo: {
    name: 'ちかづいて くる 人形',
    can: () =>
      dist(player.pos, DOOR) < 15 && dist(player.pos, DOOR) > 5 && !looks(X + 4.6, H(X + 4.6, Z - 1) + 0.4, Z - 1),
    on(s) {
      s.p = [X + 4.6, Z - 1];
      s.w = 0;
      s.n = 0;
      O.doll.visible = true;
    },
    run(s, dt) {
      const d = O.doll,
        v = looks(s.p[0], d.position.y + 0.3, s.p[1], 1.05);
      if (v) {
        s.w += dt;
        s.hid = 0;
        if (s.w > 0.5) ok();
      } else if (s.w > 0.4 && (s.hid = (s.hid || 0) + dt) > 0.45) {
        // 見て いない あいだに、すこし ちかづく
        const q = dist(player.pos, s.p);
        s.hid = s.w = 0;
        if (++s.n > 3 || q < 3) {
          sfx('warai');
          return true;
        }
        const k = Math.max(0, 1 - (q * 0.45) / q);
        s.p = [lerp(player.pos.x, s.p[0], k), lerp(player.pos.z, s.p[1], k)];
        sfx('steps', 0.5, 2, 0.16);
      }
      d.position.set(s.p[0], H(...s.p), s.p[1]);
      d.rotation.y = face(...s.p);
      return s.u > 45 && !v;
    },
    off() {
      O.doll.visible = false;
    }
  },
  ido: {
    name: '井戸の そこで 数える 声',
    can: () => dist(player.pos, WELL) < 13,
    on(s) {
      s.n = 0;
      s.r = 0;
      sfx('plip');
    },
    run(s, dt) {
      const L = [
        'いちまーい……',
        'にーまーい……',
        'さんまーい……',
        '……きゅうまーい。……いちまい、たりない……',
        '……あ。あった。　よかったあ。'
      ];
      if ((s.r -= dt) < 0 && s.n < L.length) {
        say({ pos: { x: WELL[0], y: 0, z: WELL[1] }, tall: 1.2, label: '井戸の 声', pitch: 0.7 }, L[s.n], 2.4);
        sfx(s.n === 4 ? 'plip' : 'whisper');
        s.r = s.n++ === 2 ? 3.2 : 2.7;
        if (s.n === 2) ok();
      }
      return s.n >= L.length && s.r < 0;
    }
  }
};
export const WHAT = Object.keys(W);
const anyJizo = e => O.J.some(j => j.on && looks(j.x, j.y + 0.8, j.z, e));
// 人かげの 立つ 所：いま 見えて いて、とおすぎず ちかすぎない 所
const STAND = [
  [-3.5, -12.5],
  [6.5, -9],
  [9.5, 11],
  [-3.5, 12.6],
  [-11.5, 6.5],
  [4, 12.5],
  [-9.5, -8.8]
].map(([x, z]) => [X + x, Z + z]);
const spotIn = () =>
  STAND.find(q => {
    const d = dist(player.pos, q);
    return d > 9 && d < 24 && looks(q[0], H(...q) + 1, q[1], 0.75);
  });
// 見とどけた：はじめて なら、ちいさく 知らせる
function ok() {
  if (!cur || cur.ok) return;
  cur.ok = 1;
  if (seen.has(cur.id)) return;
  seen.add(cur.id);
  LS.set('natsu-kimo', [...seen]);
  const n = seen.size,
    id = cur.id;
  later(1.6, () => {
    toast(W[id].name, `ふしぎ ${n}／${WHAT.length}`, 3);
    if (n === 3) A.fun('kimodame');
    if (n === WHAT.length)
      later(3.5, () => {
        earn(13000);
        toast('ふしぎを ぜんぶ 見た', '足もとに、古い お札が 13まい。……ぜんぶ 千円札だった。', 6);
      });
  });
}
function end() {
  if (!cur) return;
  W[cur.id].off?.(cur);
  cur = null;
  gap = rr(4, 8);
}
function begin(id) {
  end();
  cur = { id, u: 0 };
  W[id].on(cur);
}
export const kimo = {
  get on() {
    return near;
  },
  get cur() {
    return cur?.id || null;
  },
  get seen() {
    return seen.size;
  },
  // 開発者メニュー・点検用：つぎの ものを すぐに
  next(id) {
    if (!O || !near) return null;
    end();
    gap = 0;
    if (id) begin(id);
    return id || null;
  }
};
// ボタン（できること）
export const kimoSpots = [
  {
    x: 0,
    z: 0,
    k: null,
    hide: 1,
    ok: p => {
      const b = cur && !cur.say && W[cur.id].btn;
      return !!b && !room.key && (b.ok ? b.ok(cur) : Math.hypot(p.x - b.x, p.z - b.z) < b.r);
    },
    get label() {
      return (cur && W[cur.id].btn?.label) || '';
    },
    go: () => cur && W[cur.id].btn?.go(cur)
  },
  {
    x: BOOTH[0],
    z: BOOTH[1],
    k: null,
    hide: 1,
    ok: p => !room.key && cur?.id !== 'denwa' && Math.hypot(p.x - BOOTH[0], p.z - BOOTH[1] + 1.2) < 1.5,
    label: '受話器を とる',
    go: () => {
      sfx('tick');
      toast('……ツー、ツー', '電話線は、とっくに 切れて いる。', 3);
    }
  },
  {
    x: WELL[0],
    z: WELL[1],
    k: null,
    hide: 1,
    ok: p => !room.key && Math.hypot(p.x - WELL[0], p.z - WELL[1]) < 2.1,
    label: '井戸を のぞく',
    go: () => {
      sfx('plip');
      toast(
        '井戸',
        time.night > 0.5 ? '水に 顔が うつった。……ふたつ。' : 'まっくら。下から つめたい 風が ふいて くる。',
        3.5
      );
    }
  },
  {
    x: DOOR[0],
    z: DOOR[1],
    k: null,
    hide: 1,
    ok: p => !room.key && cur?.id !== 'mari' && Math.hypot(p.x - DOOR[0] + 0.7, p.z - DOOR[1]) < 1.7,
    label: '空き家を のぞく',
    go: () => {
      sfx('creak');
      toast(
        '空き家',
        time.night > 0.5
          ? 'だれも いない。……はずの おくから、ねいき。'
          : 'ほこりだらけ。茶わんが ひとつだけ、ぬれて いる。',
        3.5
      );
    }
  }
];
export function initKimo(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
  for (const [x, z, r] of Array.from({ length: 6 }, (_, i) => [X - 8.4 + i * 1.12, Z - 5.4, 0.36])) A.circle(x, z, r);
}
export function updateKimo(dt, t, free) {
  now = t;
  const p = player.pos,
    d = Math.hypot(p.x - X, p.z - Z);
  if (!O) {
    if (d > 90 || room.key) return;
    build(); // はじめて ちかづいた ときに つくる
  }
  const dark = time.night > 0.5 || time.hour < 4,
    k = near ? KIMO.r + 4 : KIMO.r;
  near = d < k && !room.key && dark && !events.busy();
  // 電話ボックスの 明かりは、いつも ちかちか
  const l = dark ? (Math.sin(t * 1.7) + Math.sin(t * 4.3) > 1.2 && Math.random() < 0.6 ? 0.15 : 1) : 0;
  O.lamp.visible = O.pool.visible = l > 0 && d < 110;
  O.lamp.material.uniforms.k.value = l * 0.75;
  O.lamp.material.uniforms.t.value = t;
  O.pool.material.color.setScalar(l * 0.55);
  if (!night.on) {
    // 林の 中は いちだんと くらく、虫の 声も 止まる
    still.v += clamp((near ? 1 : 0) - still.v, -dt * 0.8, dt * 0.5);
    if (near || was) {
      gloom.want = near ? 0.42 : 0;
      firefly.off = near ? 1 : 0;
      $('dark').hidden = !near;
    }
  }
  if (near && !was) {
    gap = 3.5;
    tell = 0;
  }
  if (!near && was) {
    end();
    for (const j of O.J) j.a = 0;
    setJizo();
  }
  was = near;
  if (!near) return;
  if (!tell && seen.size < 1) {
    tell = 1;
    toast('あやしい 林', '……きゅうに、しずかに なった。', 3);
  }
  if (!free && !cur) return;
  if (cur) {
    cur.u += dt;
    if (W[cur.id].run(cur, dt)) end();
    return;
  }
  if ((gap -= dt) > 0) return;
  // まだ 見て いない ものを さきに
  if (!deck.length) deck = [...shuffle(WHAT.filter(i => seen.has(i))), ...shuffle(WHAT.filter(i => !seen.has(i)))];
  for (let i = deck.length - 1; i >= 0; i--)
    if (W[deck[i]].can()) {
      begin(deck.splice(i, 1)[0]);
      return;
    }
  gap = 1;
}
