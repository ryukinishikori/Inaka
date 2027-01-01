// アプリ版だけで動く つなぎ。ゲーム本体（../js）より先に読まれる。
// window.NATSU_APP は iPhone 側（GameViewController.swift）が入れる
(() => {
  const A = (window.NATSU_APP ||= { version: '', build: '', save: {} }),
    post = m => {
      try {
        webkit.messageHandlers.natsu.postMessage(m);
      } catch {
        /* パソコンで 確かめるとき */
      }
    };

  /* ---- 記録：ゲームが しまうたび、アプリ側にも ひかえを 置く ---- */
  const mine = k => k.startsWith('natsu-'),
    LS = localStorage;
  if (A.restore) LS.clear(); // テスト用：消えた ときの まね
  if (LS.getItem('natsu-life') === null && A.save?.['natsu-life']) {
    for (const [k, v] of Object.entries(A.save)) if (mine(k)) LS.setItem(k, v);
    A.restored = true;
  }
  delete A.save;
  let timer = 0;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    const all = {};
    for (let i = 0; i < LS.length; i++) {
      const k = LS.key(i);
      if (mine(k)) all[k] = LS.getItem(k);
    }
    if (all['natsu-life']) post({ t: 'save', all });
  };
  const later = () => {
      timer ||= setTimeout(flush, 3000);
    },
    set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    set.call(this, k, v);
    if (this === LS && mine(String(k))) later();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      dispatchEvent(new Event('pagehide'));
      flush();
    }
  }); // ホームに もどる ときは すぐ

  /* ---- 落ちた あとは、画質を 1つ 下げて はじめる ---- */
  if (A.crash) {
    const q = Number(LS.getItem('natsu-q') ?? 2) || 0;
    LS.setItem('natsu-q', String(Math.min(4, q + 1)));
  }

  /* ---- ふるえる（iPhone の ブラウザ部分には 無い） ---- */
  const buzz = ms => post({ t: 'buzz', hard: ms >= 60 });
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: p => {
      let t = 0;
      [].concat(p).forEach((ms, i) => {
        if (i % 2 === 0) setTimeout(buzz, t, ms);
        t += ms;
      });
      return true;
    }
  });

  /* ---- 音：マナーモードの ときは 鳴らさない。ほかの アプリの 音楽は 止めない ---- */
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch {
    /* 古い iOS */
  }

  /* ---- 画面が 暗くならないように。3分 さわらなければ ふつうに もどす ---- */
  let on = null,
    last = performance.now();
  const awake = v => {
    if (v !== on) {
      on = v;
      post({ t: 'awake', on: v });
    }
  };
  addEventListener(
    'pointerdown',
    () => {
      last = performance.now();
      awake(true);
    },
    true
  );
  setInterval(() => {
    if (performance.now() - last > 180000) awake(false);
  }, 15000);

  addEventListener('DOMContentLoaded', () => {
    /* 描画が 止められて もどらない ときは、タイトルから やりなおす（記録は のこる） */
    document.getElementById('c').addEventListener('webglcontextlost', () => {
      setTimeout(() => {
        dispatchEvent(new Event('pagehide'));
        flush();
        location.reload();
      }, 600);
    });
    document.querySelector('#title .how').textContent =
      '左で歩く　・　右をなぞって見まわす　・　右上の ヒントを たよりに 遊ぼう';
  });

  /* ---- 自動テスト（デバッグ用の アプリだけ） ---- */
  if (A.test)
    addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('script');
      s.src = 'autotest.js';
      document.head.append(s);
    });
  A.log = m => post({ t: 'test', m: String(m).slice(0, 3000) });
  if (A.test) {
    addEventListener('error', e => A.log('ERROR ' + (e.message || e.target?.src || e.target?.href)), true);
    addEventListener('unhandledrejection', e => A.log('REJECT ' + e.reason));
    const ce = console.error;
    console.error = (...a) => {
      A.log('CONSOLE ' + a.map(x => x?.stack || x).join(' '));
      ce(...a);
    };
  }
})();
