// 保存するもの：からだ・おこづかい・車・お墓。それと、時間の速さ
export const LS = {
  get(k, d) {
    try {
      const v = JSON.parse(localStorage.getItem(k) || 'null');
      return v && typeof v === typeof d && Array.isArray(v) === Array.isArray(d) ? v : d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* 保存できなくても遊べる */
    }
  }
};
export const MAXHP = 100,
  DAYSEC = 600; // これだけ 遊ぶと 1日ぶんの 収入が ぜんぶ 入る
const s = LS.get('natsu-life', {}),
  num = (v, d, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d),
  list = v => (Array.isArray(v) ? v : []);
export const life = {
  yen: num(s.yen, 300, 0, 9999999),
  hp: num(s.hp, MAXHP, 20, MAXHP),
  food: num(s.food, 70, 0, 100),
  cars: list(s.cars).filter(k => typeof k === 'string'),
  car: typeof s.car === 'string' ? s.car : null,
  graves: list(s.graves)
    .filter(g => g && typeof g.t === 'string')
    .slice(-24),
  wins: num(s.wins, 0, 0, 9999),
  loses: num(s.loses, 0, 0, 9999),
  day: num(s.day, 1, 1, 9999),
  nap: num(s.nap, 0, 0, 9999),
  nigiri: num(s.nigiri, 0, 0, 9999),
  mayor: num(s.mayor, 0, 0, 9999),
  ended: num(s.ended, 0, 0, 999), // エンディングを 見た 夏の 回数
  ask: Object.fromEntries(
    Object.entries(s.ask && typeof s.ask === 'object' && !Array.isArray(s.ask) ? s.ask : {}).filter(q =>
      [1, 2, 3].includes(q[1])
    )
  ), // お願いごと：1=うけた 3=みつけた 2=かなえた
  tanomi:
    s.tanomi && typeof s.tanomi.to === 'string' && typeof s.tanomi.thing === 'string' && Number.isFinite(s.tanomi.yen)
      ? {
          to: s.tanomi.to,
          thing: s.tanomi.thing,
          yen: num(s.tanomi.yen, 200, 0, 1000),
          day: num(s.tanomi.day, 0, 0, 9999)
        }
      : null, // とどけものの 頼みごと（その日 かぎり）
  warui: num(s.warui, 0, 0, 9999), // いたずらを した 回数（おかあさんの 耳に 入る）
  sumu: Object.fromEntries(
    Object.entries(s.sumu && typeof s.sumu === 'object' && !Array.isArray(s.sumu) ? s.sumu : {}).filter(
      ([k, v]) => /^[a-z]{2,10}$/.test(k) && Number.isFinite(v)
    )
  ), // 負けて 町に 住みついた 相手（負けた 日）
  kaki: num(s.kaki, 0, 0, 1e6), // かき氷を 食べた 日（1日 1ぱいで 売り切れ）
  plays: Object.fromEntries(
    Object.entries(s.plays && typeof s.plays === 'object' && !Array.isArray(s.plays) ? s.plays : {}).filter(
      ([k, v]) => /^[a-zA-Z0-9]{2,12}$/.test(k) && Number.isFinite(v)
    )
  ), // きょう 遊んだ ミニゲームの 回数（くり返すと おこづかいが へる）
  buki: (b => ({
    have: [...new Set(list(b.have).filter(k => typeof k === 'string' && /^[a-z]{2,10}$/.test(k)))],
    now: typeof b.now === 'string' ? b.now : 'bat'
  }))(s.buki && typeof s.buki === 'object' ? s.buki : {}), // 組長の 店で 買った 武器
  tabi: Object.fromEntries(
    Object.entries(s.tabi && typeof s.tabi === 'object' && !Array.isArray(s.tabi) ? s.tabi : {}).filter(
      ([k, v]) => /^[a-zA-Z]{2,12}$/.test(k) && Number.isFinite(v)
    )
  ), // 町の外の 場所へ 行った 回数と、そこで した こと
  ike: num(s.ike, 0, 0, 1e6), // 池の 栓を ぬいた 日
  saware: num(s.saware, 0, 0, 1e6), // 円盤に 吸い上げられた 回数
  yubi: num(s.yubi, 0, 0, 1e6), // 模型を つついた 回数
  futtobi: num(s.futtobi, 0, 0, 99999), // 村人を ふっとばした 回数（通知表に のる）
  aku: Object.fromEntries(
    Object.entries(s.aku && typeof s.aku === 'object' && !Array.isArray(s.aku) ? s.aku : {}).filter(
      ([k, v]) => /^[a-zA-Z]{2,10}$/.test(k) && (Number.isFinite(v) || (k === 'who' && typeof v === 'string'))
    )
  ), // きょうの 悪事（つぎの 朝の 新聞に のる）
  tale: num(s.tale, 0, 0, 9), // ものがたりの 場面を どこまで 見たか（9=おわり）
  metro: num(s.metro, 0, 0, 1), // 大都会 完成の 映像を 見た
  city: (c => ({
    done: list(c.done).filter(k => typeof k === 'string'),
    broken: list(c.broken).filter(k => typeof k === 'string'),
    rob: c.rob && typeof c.rob === 'object' && !Array.isArray(c.rob) ? c.rob : {},
    paid: num(c.paid, 0, 0, 9999),
    sec: num(c.sec, c.paid ? DAYSEC : 0, 0, DAYSEC), // きょう 起きて 遊んだ 秒数（町の 収入は この ぶんだけ）
    heat: num(c.heat, 0, 0, 5), // 強盗の 警戒レベル（1日で 1 下がる）
    stole: num(c.stole, 0, 0, 1e9),
    put: num(c.put, 0, 0, 1e9)
  }))(s.city && typeof s.city === 'object' ? s.city : {})
};
// 夏休みは 31日。おわったら 2回めの 8月1日へ（町や 絵日記は そのまま つづく）
export const DAYS = 31,
  dayOf = d => ((d - 1) % DAYS) + 1,
  summer = d => Math.floor((d - 1) / DAYS) + 1;
let dirty = false;
const subs = [];
export const onLife = f => {
  subs.push(f);
  f();
};
export const saveLife = () => {
  for (const f of subs) f();
  if (dirty) return;
  dirty = true;
  setTimeout(() => {
    dirty = false;
    LS.set('natsu-life', life);
  }, 400);
};
export const flushLife = () => LS.set('natsu-life', life); // 閉じる ときは すぐ 保存
/* つづきから：前に とじた ときの 時刻・場所。ほかの ところも along で いっしょに しまえる */
const old = LS.get('natsu-now', {}),
  box = [];
export const last =
  ['sec', 'x', 'z', 'day'].every(k => Number.isFinite(old[k])) &&
  old.day === life.day &&
  old.sec >= 0 &&
  old.sec < DAYSEC
    ? old
    : null;
export const along = (name, get, set) => {
  box.push([name, get]);
  if (last?.[name] !== undefined) set(last[name]);
};
export const putNow = o => LS.set('natsu-now', { ...Object.fromEntries(box.map(([n, get]) => [n, get()])), ...o });
export const earn = n => {
  life.yen = Math.max(0, life.yen + Math.round(n));
  saveLife();
};
// 悪事を 1つ かきとめる：poka=ポカッ hosi=星 pin=ストライク kuruma=車どろぼう hokaku=捕獲 goto=強盗
export const nikki = { fun() {} }; // 絵日記へ 知らせる（play.js が つなぐ）
export const wrong = (k, who) => {
  nikki.fun(k);
  if (life.aku.day !== life.day) life.aku = { day: life.day };
  const a = life.aku;
  a[k] = (a[k] || 0) + 1;
  if (who) a.who = who;
  if (k === 'hosi' || k === 'pin') life.futtobi++;
  life.warui++;
  saveLife();
};
// 同じ ゲームを 1日に なんども やると、おこづかいは 1ばい→半分→1/4→1わり
export const again = id => {
  if (life.plays.day !== life.day) life.plays = { day: life.day };
  const n = (life.plays[id] = (life.plays[id] || 0) + 1);
  return [1, 0.5, 0.25][n - 1] ?? 0.1;
};
// 起きて 遊んでいる 時間を かぞえる
export const work = dt => {
  life.city.sec = Math.min(DAYSEC, life.city.sec + dt);
};
export const heal = n => {
  const h = life.hp;
  life.hp = Math.min(MAXHP, Math.max(0, life.hp + n));
  if (h !== life.hp) saveLife();
};
export const eat = n => {
  life.food = Math.min(100, life.food + n);
  saveLife();
};
// 時間の速さ。hit=ヒットストップ、slow=見切りのスロー
export const pace = {
  k: 1,
  hold: 0,
  t: 0,
  to: 1,
  hit(t) {
    this.hold = Math.max(this.hold, t);
  },
  slow(k, t) {
    this.to = k;
    this.t = t;
  },
  step(real) {
    if (this.hold > 0) {
      this.hold -= real;
      return 0.04;
    }
    if (this.t > 0) {
      this.t -= real;
      this.k += (this.to - this.k) * 0.4;
    } else this.k += (1 - this.k) * 0.25;
    return this.k;
  }
};
