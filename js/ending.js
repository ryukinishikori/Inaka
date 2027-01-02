// エンディング：8月31日の 夜（花火と 通知表）と、大都会 完成
import * as THREE from './three.js';
import { player } from './player.js';
import { gather, stage, caption } from './cast.js';
import { hush } from './villagers.js';
import { surfaceAt } from './physics.js';
import { heightAt } from './terrain.js';
import { mow } from './ground.js';
import { time } from './daynight.js';
import { burst, spark } from './fx.js';
import { sfx, jingle } from './audio.js';
import { later } from './timer.js';
import { life, saveLife, dayOf, summer, DAYS } from './store.js';
import { props } from './world.js';
import { setRoom } from './rooms.js';
import { count } from './diary.js';
import { regN } from './zukan.js';
import { BUGS } from './bugs.js';
import { FISH } from './asobi.js';
import { GAMES } from './games.js';
import { PLAN, people, rank, townName } from './city.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t),
  N = Math.PI;
let A, eye;

/* ---------- 映像の 台本を 順番に 見せる ---------- */
// SHOT = [{ sec, fov, from, to, text, start, tick }]  from/to = k(0→1) から カメラの 場所と 見る 先
export function film({ hour, set, shots, clean, done, after }) {
  let i = -1,
    t = 0,
    back = null;
  const next = () => {
    t = 0;
    const s = shots[++i];
    if (!s) return;
    if (s.text) caption(s.text);
    s.start?.();
  };
  return {
    film: true,
    calm: true,
    label: () => '',
    bgm: 'asobi',
    enter() {
      hush();
      setRoom(null);
      back = stage(hour);
      set?.();
      next();
    },
    exit() {
      clean?.();
      back?.(after);
      done();
    },
    act() {
      if (t > 0.5) t = 99;
    },
    update(dt) {
      t += dt;
      if (t > shots[i].sec) {
        if (i === shots.length - 1) {
          A.end();
          return;
        }
        next();
      }
      const s = shots[i],
        k = ease(clamp(t / s.sec));
      s.tick?.(dt, t);
      eye.position.copy(s.from(k));
      eye.lookAt(s.to(k));
      if (eye.fov !== s.fov) {
        eye.fov = s.fov;
        eye.updateProjectionMatrix();
      }
    }
  };
}
// c の まわりに 花火を つづけて 上げる
function fireworks(c, wide, high, gap) {
  let t = 0;
  return dt => {
    if ((t -= dt) > 0) return;
    t = rr(gap * 0.5, gap * 1.4);
    const x = c.x + rr(-wide, wide),
      y = c.y + rr(high * 0.7, high * 1.25),
      z = c.z + rr(-wide, wide);
    for (let j = 0; j < 14; j++)
      spark(x, y - j * 3.4, z, rr(-0.4, 0.4), 3, 0, 0xffd890, 0.25 + 0.05 * (14 - j), 0.7, 0);
    burst(x, y, z, rr(0.8, 1.35), 190, 2.3);
    later(0.35, () => sfx('boom', rr(0.35, 0.7)));
  };
}

/* ---------- 8月31日の 夜 ---------- */
const CX = 160.6, // 河原の 会場
  CZ = -203.4,
  gy = (x, z) => surfaceAt(x, z, 90).y;
function lastNight(done) {
  let cast = [],
    grass = null;
  const d = props.deck,
    [dx, dz] = d.L(-0.5, 1.2),
    df = d.ry - N / 2,
    sky = V(CX + 150, gy(CX, CZ) + 20, CZ - 20),
    bang = fireworks(sky, 44, 92, 0.5);
  return film({
    hour: 18.35,
    after: 21,
    done,
    clean() {
      grass?.();
      for (const c of cast) c.back();
    },
    shots: [
      {
        sec: 5,
        fov: 52,
        text: '8月31日。夏休み さいごの 夕方。',
        from: k => V(74 - k * 18, 52 - k * 4, 96 - k * 12),
        to: () => V(-20, 6, -40)
      },
      {
        sec: 5.5,
        fov: 50,
        text: 'ずっと つづくと 思っていたのに、あっというまだった。',
        start() {
          player.pos.set(dx, d.up, dz);
          player.face = df;
          player.pose = 'idle';
        },
        from: k => V(dx - Math.sin(df) * (3.4 - k) + Math.cos(df) * 0.7, d.up + 1.75, dz - Math.cos(df) * (3.4 - k)),
        to: () => V(dx + Math.sin(df) * 12, d.up + 0.8, dz + Math.cos(df) * 12)
      },
      {
        sec: 5,
        fov: 48,
        text: '夜、村の みんなが 河原に あつまった。',
        start() {
          time.set(20.4);
          grass = mow([[CX - 0.5, CZ, 9, 15]]);
          cast = gather(22);
          cast.forEach(({ n }, j) => {
            const row = j % 2,
              z = CZ + (Math.floor(j / 2) - 5) * 1.05 + row * 0.5 + (j >= 10 ? 0.9 : 0),
              x = CX + 2.3 - row * 1.5 + rr(-0.25, 0.25);
            n.pos.set(x, gy(x, z) + 0.05, z);
            n.face = N / 2 + rr(-0.15, 0.15);
            n.pose = ['sky', 'sky', 'wave', 'sky', 'idle'][j % 5];
            n.seat = null;
          });
          const x = CX + 3.1;
          player.pos.set(x, gy(x, CZ) + 0.05, CZ);
          player.face = N / 2;
          player.pose = 'sky';
        },
        from: k => V(CX + 8.6 - k, gy(CX + 3, CZ) + 1.9, CZ + 7 - k * 3),
        to: () => V(CX + 0.6, gy(CX, CZ) + 1.05, CZ - 0.6)
      },
      {
        sec: 8,
        fov: 66,
        text: 'どーん。音が、おなかに ひびく。',
        start: () => A.fun('hanabi'),
        tick: bang,
        from: k => V(CX - 5.2 + k * 0.8, gy(CX, CZ) + 1.35, CZ + 1.6 - k),
        to: () => V(CX + 30, gy(CX, CZ) + 15, CZ - 4)
      },
      {
        sec: 5.5,
        fov: 38,
        text: 'あしたから 学校だ。ぼくは この 夏を、ぜったいに わすれない。',
        tick: bang,
        from: k => V(CX + 6.1 - k * 0.5, gy(CX + 3, CZ) + 1.3, CZ + 1.5 - k * 0.4),
        to: () => V(CX + 3.05, gy(CX + 3, CZ) + 1.2, CZ)
      }
    ]
  });
}
const WORDS = {
  kokugo: '絵日記を 読むと、きみの 夏の 音や においまで 伝わってきます。',
  rika: '虫や 魚を よく 見ていますね。りっぱな 研究者です。',
  taiiku: '外で よく あそびました。日やけが、なによりの 宿題です。',
  shakai: '町を ここまで 大きくした 小学生は、先生の 知るかぎり きみだけです。',
  hero: '村を まもって くれて ありがとう。でも、あぶない ことは ほどほどに。'
};
// 「村人を ふっとばした 回数」への ひとこと
const FLY = n =>
  n === 0
    ? ''
    : n < 10
      ? '……ふっとばした 回数の らんは、ことしから できました。なぜでしょう。'
      : n < 50
        ? `……先生も、うち 1回に 入って います。`
        : `……${n}回は、県の 新記録です。おうちの 方と お話が あります。`;
// 通知表：[教科, なにを, いくつ, ぜんぶで いくつ]
function report() {
  const [pg, all] = count(),
    medals = Object.values(A.log().game).filter(o => o.m > 0).length,
    L = [
      ['kokugo', '国語', '絵日記', pg, all, 'ページ'],
      [
        'rika',
        '理科',
        '虫と 魚',
        regN('bug') + regN('fish'),
        Object.keys(BUGS).length + Object.keys(FISH).length,
        'しゅるい'
      ],
      ['taiiku', '体育', 'ミニゲームの メダル', medals, Object.keys(GAMES).length, 'こ'],
      ['shakai', '社会', '町づくり', life.city.done.length, PLAN.length, 'こ'],
      ['hero', '道徳', '村を まもった', life.wins, 12, 'かい']
    ],
    fly = life.futtobi,
    best = L.reduce((a, b) => (b[3] / b[4] > a[3] / a[4] ? b : a)),
    row = ([, t, x, n, m, u]) => {
      const k = n / m;
      return `<tr><th>${t}</th><td>${x}</td><td>${n}${u}</td><td><b>${k >= 0.6 ? '◎' : k >= 0.25 ? '○' : '△'}</b></td></tr>`;
    };
  return `<small>${summer(life.day) > 1 ? `${summer(life.day)}回めの ` : ''}夏休み おしまい</small><h3>通知表</h3><table class="tuchi">${L.map(row).join('')}<tr class="fly"><th>その他</th><td>村人を ふっとばした 回数</td><td>${fly}かい</td><td><b>${fly === 0 ? '◎' : fly < 10 ? '△' : fly < 50 ? '✕' : '？'}</b></td></tr></table><p class="sen">先生から：${WORDS[best[0]]}${FLY(fly)}</p><em>${townName()}　人口 ${people().toLocaleString()}人</em>`;
}
export const isLast = () => dayOf(life.day) === DAYS && life.ended < summer(life.day);
// morning = つぎの 朝に する
export function endSummer(morning) {
  A.fade(() =>
    A.setMode(
      lastNight(() => {
        life.ended = summer(life.day);
        saveLife();
        jingle();
        A.card(report(), 'もういちど 8月1日へ', () =>
          A.fade(() => morning('ふしぎな ことに、また 8月1日。\n町も お金も 絵日記も、そのまま つづきから 遊べる。'))
        );
      })
    )
  );
}

/* ---------- 大都会 完成 ---------- */
export const isMetro = () => rank() === 4 && life.city.done.length >= PLAN.length && !life.metro;
export function metropolis() {
  const c = V(26, heightAt(26, 6), 4),
    bang = fireworks(V(c.x, c.y + 30, c.z), 90, 76, 0.42),
    orbit = (a0, a1, r, h) => k => {
      const a = a0 + (a1 - a0) * k,
        x = c.x + Math.sin(a) * r,
        z = c.z + Math.cos(a) * r;
      return V(x, Math.max(c.y + h, heightAt(x, z) + 8), z);
    };
  A.fade(() =>
    A.setMode(
      film({
        hour: 18.6,
        after: 20,
        shots: [
          {
            sec: 5.5,
            fov: 50,
            text: '田んぼと 山しか なかった 日向町は、',
            from: orbit(0.78, 1.08, 190, 62),
            to: () => V(c.x, c.y + 14, c.z)
          },
          {
            sec: 8,
            fov: 54,
            text: '大都会 ヒナタに なった。',
            start() {
              time.set(20.6);
              jingle();
              sfx('cheer');
            },
            tick: bang,
            from: orbit(2.2, 3, 165, 52),
            to: () => V(c.x, c.y + 26, c.z)
          },
          {
            sec: 6,
            fov: 46,
            text: '……でも 夜に なると、カエルの 声は ちゃんと 聞こえる。',
            tick: bang,
            from: k => V(-60 + k * 3, heightAt(-60, 150) + 1.9, 152 - k * 4),
            to: () => V(-4, c.y + 24, c.z)
          }
        ],
        done() {
          life.metro = 1;
          saveLife();
          A.fun('metro');
          A.card(
            `<small>町づくり 完成</small><div class="town up"><h3>大都会 ヒナタ</h3><b>計画 ${PLAN.length}こ ぜんぶ たった！</b><p>人口 <em>${people().toLocaleString()}</em>人　つかった お金 <em>${life.city.put.toLocaleString()}</em>円<br>${summer(life.day) > 1 ? `${summer(life.day)}回めの 夏の ` : ''}8月${dayOf(life.day)}日に かんせい</p></div>`,
            'やった！'
          );
        }
      })
    )
  );
}
export function initEnding(camera, api) {
  eye = camera;
  A = api;
}
