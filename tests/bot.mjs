// 戦いを 自動で あそぶ。dodge＝予告を 見て よける人　mash＝ボタンを 連打するだけの 人
export async function battle(w, kind, how, want) {
  const r = await w.ev(
    async ([kind, how]) => {
      const C = await import('./js/combat.js'),
        { cam, jump } = await import('./js/player.js'),
        { input } = await import('./js/input.js'),
        { setOpt } = await import('./js/options.js'),
        g = __game,
        E = g.events,
        me = g.player;
      setOpt('lv', 1);
      E.god(false);
      E.dev('stop');
      run(1);
      if (card()) tapCard();
      g.life.hp = g.life.food = 100;
      E.start(kind);
      run(7.4);
      E.dev('skip');
      const dt = 0.1,
        go = (dx, dz) => {
          const l = Math.hypot(dx, dz) || 1,
            s = Math.sin(cam.yaw) / l,
            c = Math.cos(cam.yaw) / l;
          input.x = dx * c - dz * s;
          input.y = dx * s + dz * c;
        };
      let t = 0,
        seen = 0,
        tap = 0;
      const dodge = () => {
        const a = C.threat(me.pos);
        if (!a) {
          seen = 0;
          return;
        }
        seen += dt;
        if (a.k === 'jump') {
          if (a.t < 0.32 && !me.air) jump();
          return;
        }
        if (seen < 0.35) return; // 人が 気づくまでの 時間
        for (const R of [2.5, 5, 8])
          for (let i = 0; i < 16; i++) {
            const q = (i / 16) * 6.283,
              to = { x: me.pos.x + Math.sin(q) * R, y: me.pos.y, z: me.pos.z + Math.cos(q) * R };
            if (C.threat(to)?.k === 'out') continue;
            go(to.x - me.pos.x, to.z - me.pos.z);
            if (a.t < 0.45) g.play.dodge();
            return;
          }
      };
      while (t < 300 && E.ev.kind && !['after', 'lost'].includes(E.ev.phase)) {
        run(dt, 1 / 20);
        t += dt;
        input.x = input.y = 0;
        if (E.canRush()) {
          E.rush();
          continue;
        }
        if (how === 'dodge' && E.ev.phase === 'fight') {
          dodge();
          if (E.power() >= 1) E.special();
        }
        if ((tap -= dt) > 0) continue;
        tap = 0.2;
        if (how === 'dodge' && E.ev.phase === 'charge' && E.ev.fin === 'time') {
          // 白い 線に 来た ときだけ おす
          if (Math.abs(parseFloat(document.getElementById('gaugeIn').style.width) - 80) < 8) E.button().go();
        } else {
          // 連打する 人は、右下の ボタンだけ。よける 人は、黄色い ボタンが 出たら それも おす
          if (how === 'dodge') g.play.act();
          else g.play.hit();
          g.play.actUp();
        }
      }
      input.x = input.y = 0;
      const end = E.ev.phase === 'lost' ? 'まけ' : E.ev.phase === 'after' ? 'かち' : E.ev.phase;
      return [end, `${Math.round(t)}秒 村の まもり ${Math.round(E.ev.vill)}%`];
    },
    [kind, how]
  );
  return [r[0], want, r[1]];
}
