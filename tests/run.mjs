// テストを ぜんぶ 動かす：npm test
//   npm test -- お金        名前に「お金」が 入る テストだけ（'お金|せってい' のように ならべられる）
//   WORKERS=1 npm test      1つずつ（おそい パソコン向け）
//   SHOTS=1 npm test        失敗しなくても 画面を tests/shots に 残す
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './server.mjs';
import { GROUPS } from './game.test.mjs';
import { names } from './names.test.mjs';

const only = process.argv[2] || '',
  dir = new URL('./shots/', import.meta.url).pathname;
let bad = 0,
  good = 0;
const say = (ok, name, sec, why = '') => {
  ok ? good++ : bad++;
  console.log(`${ok ? '○' : '×'} ${name}（${sec.toFixed(1)}秒）${why && '\n    ' + why.replaceAll('\n', '\n    ')}`);
};

if (!only) {
  const L = names();
  say(!L.length, 'コードに 出てくる 名前が、ぜんぶ 用意されている', 0, L.join('\n'));
}

const server = await serve(0),
  url = `http://localhost:${server.address().port}/`,
  browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });

// ゲームを ひらく。時計は 止めて、run(秒) で すすめる
async function open(save = {}) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }),
    page = await ctx.newPage(),
    errors = [],
    outside = [],
    live = new Set(); // まだ とどいて いない もの
  page.on('pageerror', e => errors.push(e.stack.split('\n').slice(0, 3).join(' | ')));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('requestfinished', r => live.delete(r));
  page.on('requestfailed', r => live.delete(r));
  page.on('request', r => {
    live.add(r);
    if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
  });
  await page.addInitScript(s => {
    Element.prototype.requestFullscreen = () => Promise.resolve(); // 全画面だと 画面の 大きさを かえられない
    // 読みこめたら 3枚だけ 描いて 止まる（描きつづけると、おそい 機械では ほかの テストまで 待たされる）
    const raf = window.requestAnimationFrame.bind(window);
    let n = 0;
    window.requestAnimationFrame = f =>
      /^タップ/.test(document.getElementById('msg')?.textContent) && ++n > 6 ? 0 : raf(f);
    if (sessionStorage.getItem('ready')) return; // 読みなおしても 記録を 上書きしない
    sessionStorage.setItem('ready', '1');
    for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k]));
  }, save);
  await page.goto(url);
  const ready = () =>
    page
      .waitForFunction(
        () => /^(タップ|よみこめません|このブラウザ|メモリ)/.test(document.getElementById('msg').textContent),
        null,
        { timeout: 120000, polling: 100 } // 描画は 止めるので、時間で 見はる（3つ 同時に ひらくと おそい）
      )
      .catch(async e => {
        const s = await page
          .evaluate(() =>
            [document.getElementById('msg').textContent, sessionStorage.getItem('natsu-lost')].join(' / ')
          )
          .catch(q => q.message);
        throw new Error(
          `${e.message}\n画面の 文字：${s}\nとどいて いない もの：${[...live].map(r => r.url().replace(url, ''))}\n${errors.join('\n')}`
        );
      });
  const begin = async () => {
    await ready();
    await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      document.getElementById('title').click();
      window.T = performance.now() / 1000;
      window.run = (sec, step = 1 / 20) => {
        for (let t = 0; t < sec; t += step) {
          T += step;
          __game.tick(step, step, T * 1000);
        }
      };
      window.warp = (x, z, f = 0) => {
        __game.player.pos.set(x, __game.S(x, z), z);
        __game.player.face = f;
        __game.cam.yaw = f + Math.PI;
      };
      window.card = () => (document.getElementById('card').hidden ? '' : document.getElementById('cardIn').textContent);
      window.tapCard = (s = '.go') =>
        (document.querySelector('#cardIn ' + s) || document.querySelector('#cardIn .cbtn button')).click();
      // ふりがなと すきまを のぞいた 文字
      window.plain = e => {
        const c = e.cloneNode(true);
        c.querySelectorAll('rt').forEach(r => r.remove());
        return c.textContent.replace(/[ 　]/g, '');
      };
      __game.events.auto(false);
    });
  };
  // 画面の 大きさ・向きを かえて、ゲームが あわせ終わるまで 待つ
  const size = async (W, H) => {
    await page.setViewportSize({ width: W, height: H });
    await page.waitForFunction(
      ([W, H]) => {
        const a = document.getElementById('app');
        return (
          innerWidth === W &&
          innerHeight === H &&
          a.clientWidth === Math.max(W, H) &&
          a.classList.contains('rot') === H > W
        );
      },
      [W, H],
      { polling: 50 }
    );
  };
  try {
    await begin();
  } catch (e) {
    await ctx.close(); // ひらけなかった ページを のこすと、裏で 動きつづけて ほかの テストが おそくなる
    throw e;
  }
  return { page, ctx, errors, outside, ready, begin, size, ev: (f, a) => page.evaluate(f, a) };
}

const jobs = GROUPS.map(g => ({ ...g, tests: g.tests.filter(t => new RegExp(only).test(g.name + t[0])) })).filter(
  g => g.tests.length
);
async function worker() {
  for (let g = jobs.shift(); g; g = jobs.shift()) {
    let w = null;
    for (const [name, f] of g.tests) {
      const t0 = Date.now(),
        full = `${g.name}：${name}`;
      let why = '';
      try {
        w ||= await open(g.save);
        await f(w);
        if (w.errors.length) why = '画面の エラー\n' + [...new Set(w.errors)].join('\n');
      } catch (e) {
        why = e.message.split('\n').slice(0, 24).join('\n');
      }
      if (w) w.errors.length = 0;
      if ((why || process.env.SHOTS) && w) {
        fs.mkdirSync(dir, { recursive: true });
        await w.ev(() => __game.paintFrame(T * 1000)).catch(() => {});
        await w.page.screenshot({ path: `${dir}${full.replace(/[ 　/]/g, '_')}.png` }).catch(() => {});
      }
      say(!why, full, (Date.now() - t0) / 1000, why);
    }
    await w?.ctx.close();
  }
}
await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 3 }, worker));
await browser.close();
server.close();
console.log(`\n${good}こ 合格、${bad}こ 失敗`);
process.exit(bad ? 1 : 0);
