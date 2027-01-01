// 自動テスト：GitHub の Mac の中の iPhone シミュレーターで、本物の iOS の WebKit で 動くか 確かめる（公開するアプリには入らない）
(async () => {
  const A = NATSU_APP,
    log = A.log,
    wait = ms => new Promise(f => setTimeout(f, ms)),
    $ = id => document.getElementById(id),
    shot = async n => {
      await wait(2500);
      await new Promise(f => {
        A.shotDone = f;
        log('SHOT ' + n);
        setTimeout(f, 30000);
      });
    };
  const t0 = performance.now();
  while (!/^(タップ|よみこめません|メモリ|この)/.test($('msg').textContent)) {
    if (performance.now() - t0 > 240000) break;
    await wait(200);
  }
  log(`LOAD ${$('msg').textContent} ${(performance.now() / 1000).toFixed(1)}s`);
  const g = window.__game,
    { saveLife } = await import('./js/store.js'),
    fontOk = async f => {
      try {
        return (await document.fonts.load(f, '夏あ')).length > 0;
      } catch (e) {
        return String(e);
      }
    };
  if (A.restored || A.restore) {
    log(`RESTORE restored=${!!A.restored} yen=${g.life.yen}`);
    log('DONE');
    return;
  }
  const gl = g.renderer.getContext(),
    ex = gl.getExtension('WEBGL_debug_renderer_info'),
    cs = getComputedStyle(document.documentElement);
  log(
    'INFO ' +
      JSON.stringify({
        ua: navigator.userAgent,
        size: [innerWidth, innerHeight, devicePixelRatio],
        safe: ['--sl', '--sr', '--st', '--sb'].map(k => cs.getPropertyValue(k)),
        gpu: ex && gl.getParameter(ex.UNMASKED_RENDERER_WEBGL),
        maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        audioSession: navigator.audioSession?.type,
        version: A.version,
        dev: A.dev
      })
  );
  log(
    'FONTS ' +
      JSON.stringify([
        await fontOk('400 16px "Klee One"'),
        await fontOk('700 16px "Zen Kaku Gothic New"'),
        await fontOk('800 16px "Shippori Mincho B1"')
      ])
  );
  await shot('title');
  $('title').click();
  await wait(3000);
  await shot('first'); // はじめての カード
  document.querySelector('#cardIn .go')?.click();
  localStorage.setItem('natsu-start', '5');
  await wait(1000);
  await shot('play');
  const a = g.renderer.info.render;
  let n = 0,
    on = true;
  const c = () => {
    n++;
    if (on) requestAnimationFrame(c);
  };
  requestAnimationFrame(c);
  const f0 = g.eco.n;
  await wait(5000);
  on = false;
  log(
    `PERF raf=${(n / 5).toFixed(1)}fps game=${((g.eco.n - f0) / 5).toFixed(1)}fps calls=${a.calls} tris=${a.triangles} tex=${g.renderer.info.memory.textures} geo=${g.renderer.info.memory.geometries} audio=${g.audio.audioState()}`
  );
  log('BUZZ ' + navigator.vibrate([30, 40, 90]));
  $('menuBtn').click();
  await wait(500);
  [...document.querySelectorAll('#winTabs button')].find(b => /アプリ/.test(b.textContent)).click();
  await shot('about');
  $('winX').click();
  const C = await import('./js/city.js');
  g.life.metro = 1; // 大都会 完成の 映像は ここでは 出さない
  C.devTown('all');
  await wait(2000);
  g.player.pos.set(3, g.S(3, 10), 10);
  g.cam.yaw = 0;
  await shot('city');
  log('RAID ' + g.events.start('giant'));
  await wait(9000);
  await shot('raid');
  g.life.yen = 4321;
  saveLife();
  await wait(5000);
  log(`LAST tex=${g.renderer.info.memory.textures} lost=${gl.isContextLost()} yen=${g.life.yen}`);
  log('DONE');
})().catch(e => {
  NATSU_APP.log('ERROR autotest ' + e.message + ' ' + e.stack);
  NATSU_APP.log('DONE');
});
