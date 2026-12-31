// 襲来の台本：空の色、敵の数、村の人の持ち場とせりふ
// arms: 人 → [u, v, 構え, 持ち物, 撃つもの]   props: 持ち場に置く道具 [モデル, u, v, 向き, 大きさ]
export const KIND = {
  giant: {
    name: '巨人の大群', head: '巨人警報', count: 128, unit: '体', boss: '超大型巨人', bossH: 60,
    sky: { top: 0x3a0608, low: 0xe8401c, sun: 0xff9a68, sunI: 4.2, hem: 0xd86a58, hemI: 1.7, far: 0x5a1410, fogD: .0036, cloud: 0x8a2a1c }, ember: 0xff7a30,
    omen: '……地鳴りが、近づいてくる。', despair: ['山のむこうから、百をこえる 足音。', '見わたすかぎりの、巨人。'], cool: [['jii', '……日が落ちる前に、片づけるか。'], ['shobo', '全員、持ち場へ。いつもどおりだ。']], crisis: ['山より 大きいのが、来る。', ['baa', 'あわてなさんな。大きいほど、よく当たる。']],
    arms: { jii: [-9, 60.5, 'light', null, 'rocket'], obasan: [8.5, 60, 'light', null, 'rocket'], cook: [14, 57.5, 'aim', 'launcher', 'rocket'], shobo: [-3.6, 62, 'aim', 'nozzle', 'water'], gasu: [3.6, 62.4, 'aim', 'nozzle', 'water'], ossan: [-15, 61, 'aim', 'kuwa', 'rocket'], neesan: [-6.4, 57, 'aim', 'megaphone', ''], baa: [-12.4, 56.6, 'fold', null, ''], obaa: [11.4, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['mortar', -9, 61.7, 0, 1.3], ['mortar', 8.5, 61.2, 0, 1.3], ['mortar', -15, 62.4, 0, 1.3], ['pumpcar', 0, 58.4, 0, 1]],
    me: { label: '花火筒をうつ', type: 'shoot', style: 'rocket', cd: 1.25, dmg: 1.7 }, tip: '大きい巨人ほど 足が おそい。小さいのから ねらおう', end: { style: 'rocket', act: 'fall', go: '三尺玉、用意！' }, win: ['巨人の大群、おかえり いただきました。', '空が、うそみたいに 青い。'], after: ['jii', '来週は、もうちょっと 静かに 来てほしいな。']
  },
  alien: {
    name: '宇宙人の征服', head: '侵略警報', count: 240, unit: '機', boss: '母船', bossH: 80,
    sky: { top: 0x021a16, low: 0x2fae72, sun: 0x9affc8, sunI: 2.2, hem: 0x6adfae, hemI: 1.5, far: 0x0c3a2c, fogD: .0032, cloud: 0x1c5a44 }, ember: 0x7affc0,
    omen: '……ラジオが、知らない言葉を しゃべりだした。', despair: ['空が、ふたをされた。', '「チキュウハ、キョウデ オワリデス」'], cool: [['neesan', '役場です。征服の受付は、終了しました。'], ['gasu', 'さて……電波、とめちゃいますか。']], crisis: ['母船が、村の上に おりてくる。', ['obaa', '洗濯物が かわかないねえ。どいて もらおうか。']],
    arms: { gasu: [-9, 60, 'push', null, 'bolt'], jii: [9, 60, 'push', null, 'bolt'], shobo: [-3, 62, 'aim', 'raygun', 'bolt'], cook: [14, 58, 'aim', 'raygun', 'bolt'], ossan: [-15, 60, 'aim', 'net', 'bolt'], obasan: [4, 62.2, 'aim', 'raygun', 'bolt'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'fold', null, ''], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['dishset', -9, 61.6, 0, 1.5], ['dishset', 9, 61.6, 0, 1.5]],
    me: { label: 'アンテナ銃をうつ', type: 'shoot', style: 'bolt', cd: .7, dmg: 1.1 }, tip: '円盤は、電波を あびると 目をまわす', end: { style: 'bolt', act: 'fly', go: 'アンテナ、全開！' }, win: ['宇宙人、撤退しました。', '夕飯の したくに、まにあった。'], after: ['obaa', 'つぎは お茶のみに おいで。征服は なしで。']
  },
  kaiju: {
    name: '大怪獣 上陸', head: '怪獣警報', count: 9, unit: '頭', boss: '大怪獣 ヤマオロシ', bossH: 58,
    sky: { top: 0x1c0f26, low: 0xe0701c, sun: 0xffa050, sunI: 2.8, hem: 0xc88a78, hemI: 1.55, far: 0x40203a, fogD: .0042, cloud: 0x5a3040 }, ember: 0xffa040,
    omen: '……鳥が、いっせいに 飛び立った。', despair: ['ひと足ごとに、山が くずれる音。', '背びれが、青く 光りはじめた。'], cool: [['ossan', 'トラクター、あっためといたぞ。'], ['jii', '首に 鎖をかける。あとは、引くだけだ。']], crisis: ['熱線が、空を まっぷたつに した。', ['cook', '火加減が なっとらんな。……いくぞ。']],
    arms: { jii: [-8, 60.6, 'aim', 'hook', 'hook'], ossan: [-14, 60, 'aim', 'hook', 'hook'], cook: [13, 59, 'aim', 'hook', 'hook'], shobo: [-3.4, 62, 'aim', 'nozzle', 'water'], gasu: [3.6, 62, 'aim', 'nozzle', 'water'], obasan: [8.4, 60.4, 'light', null, 'rocket'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'fold', null, ''], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['tractor', -11, 58, 0, 1], ['tractor', 11, 58.4, 0, 1], ['pumpcar', 0, 58.4, 0, 1], ['mortar', 8.4, 61.6, 0, 1.3]],
    me: { label: '鎖をなげる', type: 'shoot', style: 'hook', cd: 1.2, dmg: 1.8 }, tip: '背びれが光ったら、赤い円から にげて', end: { style: 'hook', act: 'topple', go: 'せーの、で引くぞ！' }, win: ['大怪獣、山へ 帰っていきました。', '足あとが、ため池に なった。'], after: ['ossan', '畑が ふかふかだ。タダで たがやしてもらったな。']
  },
  hornet: {
    name: '巨大スズメバチの群れ', head: '蜂群警報', count: 480, unit: '匹', boss: '女王バチ', bossH: 34,
    sky: { top: 0x241804, low: 0xc89018, sun: 0xffc850, sunI: 2.5, hem: 0xd0a860, hemI: 1.6, far: 0x4a3408, fogD: .0048, cloud: 0x5c4410 }, ember: 0xffc040,
    omen: '……セミの声が、ぴたりと やんだ。', despair: ['空が、羽音で ふるえている。', '黒い雲だと 思ったものが、ぜんぶ ハチだった。'], cool: [['baa', '……蚊取り線香、大きいのを 出そうかね。'], ['ossan', '黒い服は 着とらんな？ よし、出るぞ。']], crisis: ['女王が、巣を 出た。', ['obasan', 'うちの 店先に 巣は いらないよ。']],
    arms: { ossan: [-14, 60, 'mow', 'net', 'smoke'], jii: [-8, 61, 'aim', 'nozzle', 'smoke'], shobo: [-2.6, 62, 'aim', 'nozzle', 'smoke'], gasu: [4.4, 62, 'aim', 'nozzle', 'smoke'], cook: [13, 59, 'mow', 'net', 'smoke'], obasan: [9, 60, 'mow', 'net', 'smoke'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-11, 57, 'light', null, 'smoke'], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'mow', 'net', ''] },
    props: [['katoributa', -11, 60, Math.PI, .7], ['katoributa', 11.6, 59.6, Math.PI, .7]],
    me: { label: '大あみをふる', type: 'net', style: 'smoke', cd: .55, dmg: 1.5 }, tip: '近くに来たハチを、あみで すくいとろう', end: { style: 'smoke', act: 'fly', go: '特大 蚊取り線香、点火！' }, win: ['ハチの群れ、巣へ 帰りました。', 'セミが、また 鳴きはじめた。'], after: ['baa', 'はちみつ、ひとびん 置いてったよ。律儀だねえ。']
  },
  mecha: {
    name: '機械兵団 侵攻', head: '機甲警報', count: 360, unit: '機', boss: '移動要塞', bossH: 44,
    sky: { top: 0x0e1218, low: 0x8a3a30, sun: 0xff8a70, sunI: 1.9, hem: 0x9098a8, hemI: 1.6, far: 0x2a2428, fogD: .0052, cloud: 0x3a3438 }, ember: 0xff5030,
    omen: '……電柱の 明かりが、ひとつずつ 消えていく。', despair: ['鉄の足音が、谷を うめつくす。', '「抵抗ハ、無意味デス」'], cool: [['gasu', '電気で 動くなら、話は 早い。'], ['shobo', '火の見やぐらに 避雷針。……用意、よし。']], crisis: ['要塞の砲口が、村を 向いた。', ['jii', '機械の修理は、昔から たたくと 決まっとる。']],
    arms: { gasu: [-9, 60.4, 'push', null, 'volt'], jii: [-14, 60, 'aim', 'kuwa', 'volt'], shobo: [-3, 62, 'aim', 'sasumata', 'volt'], cook: [13, 59, 'aim', 'kusakari', 'volt'], ossan: [4, 62, 'aim', 'kuwa', 'volt'], obasan: [8.8, 60.4, 'push', null, 'volt'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'fold', null, ''], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['battery', -9, 61.8, 0, 1.4], ['battery', 8.8, 61.8, 0, 1.4], ['spotlight', -5.6, 63, 0, 1], ['spotlight', 6.4, 63, 0, 1]],
    me: { label: '電撃をはなつ', type: 'shoot', style: 'volt', cd: .8, dmg: 1.2 }, tip: '電気は、となりの機械へも とびうつる', end: { style: 'volt', act: 'drop', go: '村じゅうの電気、集めろ！' }, win: ['機械兵団、機能停止。', '夜の明かりが、もどってきた。'], after: ['gasu', '部品、もらっとこう。トラクターに ちょうどいい。']
  },
  dokuro: {
    name: '百鬼夜行', head: '怪異警報', count: 1000, unit: '体', boss: 'がしゃどくろ', bossH: 50,
    sky: { top: 0x03020c, low: 0x2c2458, sun: 0x8a9cff, sunI: 1.5, hem: 0x6a70c0, hemI: 1.5, far: 0x120e28, fogD: .0056, cloud: 0x1c1838, night: 1 }, ember: 0x6ab4ff,
    omen: '……昼なのに、星が 出た。', despair: ['青い火の 行列が、とぎれない。', 'がしゃ、がしゃ、と 山が 起きあがる。'], cool: [['baa', 'ご先祖さまに しちゃあ、行儀が わるいねえ。'], ['jii', '太鼓を 出せ。拍子で 送る。']], crisis: ['大きな手が、田んぼを つかんだ。', ['neesan', 'お盆の受付は、来月です。']],
    arms: { jii: [-8, 60.6, 'drum', 'bachi', 'pulse'], cook: [8, 60.6, 'drum', 'bachi', 'pulse'], ossan: [-14, 60, 'drum', 'bachi', 'pulse'], shobo: [-3.2, 62, 'aim', 'ofuda', 'ofuda'], neesan: [3.4, 62, 'aim', 'ofuda', 'ofuda'], gasu: [13.4, 59, 'aim', 'ofuda', 'ofuda'], baa: [-11.4, 56.6, 'pray', null, 'ofuda'], obaa: [11, 55.8, 'pray', null, ''], obasan: [-5.6, 57, 'idle', 'chochin', ''], girl: [2.6, 56.4, 'idle', 'chochin', ''] },
    props: [['taiko', -8, 61.9, Math.PI, 1.15], ['taiko', 8, 61.9, Math.PI, 1.15], ['taiko', -14, 61.3, Math.PI, 1.15], ['taiko', 0, 60.2, Math.PI, 1.4]],
    me: { label: '太鼓をうつ', type: 'drum', style: 'pulse', cd: .32, dmg: .75 }, tip: '村の太鼓に あわせて うつと、よく ひびく', end: { style: 'pulse', act: 'fade', go: '全員、かしわ手！' }, win: ['百鬼夜行、お帰りになりました。', '灯りが ゆっくり、空へ のぼっていく。'], after: ['baa', 'また 盆に おいで。なすの牛、つくっとくから。']
  },
  meteor: {
    name: '巨大隕石 接近', head: '落下警報', count: 77, unit: '個', boss: '直径800mの隕石', bossH: 150,
    sky: { top: 0x2a0410, low: 0xff5a28, sun: 0xffb070, sunI: 3.4, hem: 0xe08070, hemI: 1.7, far: 0x5c1a18, fogD: .003, cloud: 0xa03a28 }, ember: 0xffb050,
    omen: '……太陽が、ふたつ ある。', despair: ['空いっぱいの 岩が、落ちてくる。', '計算では、あと 3分。'], cool: [['ossan', '草野球で きたえた腕、見せるか。'], ['shobo', '一球も、村に 入れるな。']], crisis: ['もう、空が 見えない。', ['jii', 'でかい球ほど、芯で とらえろ。']],
    arms: { ossan: [-9, 61, 'bat', 'kuwa', 'ball'], jii: [-14.6, 60, 'bat', 'kuwa', 'ball'], shobo: [-3, 62, 'bat', 'sasumata', 'ball'], cook: [9, 61, 'bat', 'kuwa', 'ball'], gasu: [3.4, 62, 'bat', 'kusakari', 'ball'], obasan: [14.4, 59, 'light', null, 'rocket'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'fold', null, ''], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['mortar', 14.4, 60.4, 0, 1.3], ['mortar', 0, 60.8, 0, 1.3]],
    me: { label: 'うちかえす', type: 'bat', style: 'ball', cd: .5, dmg: 6 }, tip: '赤い円が 小さくなった 瞬間に、うちかえせ！', end: { style: 'rocket', act: 'shatter', go: 'ど真ん中、いくぞ！' }, win: ['隕石、場外ホームラン。', 'くだけた星が、流れ星に なった。'], after: ['ossan', '見たか、いまの。……願いごと、言いそびれたな。']
  },
  orochi: {
    name: 'ヤマタノオロチ', head: '大蛇警報', count: 8, unit: '首', boss: '八つの首', bossH: 40,
    sky: { top: 0x060a14, low: 0x3a5a6a, sun: 0xa0c8e0, sunI: 1.4, hem: 0x7a98b0, hemI: 1.6, far: 0x141e2a, fogD: .0055, cloud: 0x20303c, rain: 1 }, ember: 0x90c8ff,
    omen: '……川の水が、さかさに 流れている。', despair: ['雷といっしょに、首が ひとつ、またひとつ。', '八つ ぜんぶが、こちらを 見た。'], cool: [['cook', '樽は 八つ。足りんと いわせるな。'], ['obaa', '昔から、あの子は 甘いものに 弱くてねえ。']], crisis: ['眠った首が、また 目をさます。', ['shobo', '想定内です。おかわりを。']],
    arms: { cook: [-9, 60.4, 'carry', 'taru', 'taru'], jii: [-14, 60, 'carry', 'taru', 'taru'], ossan: [9, 60.4, 'carry', 'taru', 'taru'], gasu: [14, 59, 'carry', 'taru', 'taru'], shobo: [-3, 62, 'aim', 'sasumata', 'rocket'], obasan: [3.6, 62, 'carry', 'taru', 'taru'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'fold', null, ''], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['taru', -10.6, 59, 0, 1.5], ['taru', -11.8, 58.6, 0, 1.5], ['taru', 10.8, 58.8, 0, 1.5], ['taru', 11.9, 58.4, 0, 1.5], ['taru', .4, 59.4, 0, 1.5], ['taru', 1.5, 59, 0, 1.5]],
    me: { label: '甘酒の樽をなげる', type: 'shoot', style: 'taru', cd: 1.2, dmg: 1.8 }, tip: '口をあけた首に 樽を なげると、ねむくなる', end: { style: 'taru', act: 'sleep', go: 'とっておきの大樽だ！' }, win: ['オロチ、ぐっすり おやすみです。', '雨あがりの川に、虹が 八本 かかった。'], after: ['obaa', 'おなか こわさないと いいけどねえ。']
  },
  tako: {
    name: '巨大ダコ 出現', head: '水神警報', count: 8, unit: '本', boss: 'ため池の大ダコ', bossH: 34,
    sky: { top: 0x04101c, low: 0x1e8a8a, sun: 0x90e0d8, sunI: 1.9, hem: 0x70b8c0, hemI: 1.6, far: 0x0c2c38, fogD: .0045, cloud: 0x1a4850 }, ember: 0x90f0e8,
    omen: '……田んぼの水が、すうっと 引いた。', despair: ['ぬるり、と 山より長い 足が のびる。', '村が まるごと、影に 入った。'], cool: [['cook', 'こいつは 塩もみからだな。'], ['ossan', '竿は まかせろ。いちばん太い糸で いく。']], crisis: ['ぜんぶの足が、空から 降ってくる。', ['obasan', 'たこ焼き何人前か、数えといて。']],
    arms: { cook: [-8, 61, 'toss', 'salt', 'salt'], obasan: [-3, 62, 'toss', 'salt', 'salt'], shobo: [3.6, 62, 'aim', 'nozzle', 'water'], jii: [-14, 60, 'toss', 'salt', 'salt'], ossan: [9, 61, 'fishing', 'rod', 'hook'], gasu: [14, 59, 'aim', 'hook', 'hook'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'toss', 'salt', 'salt'], obaa: [11, 55.6, 'fold', null, ''], girl: [2.6, 56.4, 'cheer', null, ''] },
    props: [['pumpcar', 0, 58.4, 0, 1], ['taru', -10, 59, 0, 1.3], ['tractor', 11.6, 57.6, 0, 1]],
    me: { label: '塩をまく', type: 'shoot', style: 'salt', cd: .7, dmg: 1.15 }, tip: '足が ふりおろされる前に、円の外へ', end: { style: 'hook', act: 'hoist', go: '一本釣りだ、引けえ！' }, win: ['大ダコ、空の かなたへ。', '田んぼに、海の においが 残った。'], after: ['cook', '……今夜は、たこ焼きに するか。ふつうの たこで。']
  },
  shadow: {
    name: '影の軍勢', head: '日食警報', count: 9999, unit: '', boss: '影の王', bossH: 52,
    sky: { top: 0x010103, low: 0x7c2832, sun: 0xffb0a0, sunI: 1.3, hem: 0x6a5a70, hemI: 1.25, far: 0x08050a, fogD: .0075, cloud: 0x120c12, night: 1, eclipse: 1 }, ember: 0x50203a,
    omen: '……自分の影が、先に 歩きだした。', despair: ['太陽が 食べられた。', '闇の中に、赤い目が いちめんに。'], cool: [['neesan', '停電の お知らせは、出しておきました。'], ['jii', '暗いのは 慣れとる。灯りを つけろ。']], crisis: ['影の王が、立ちあがる。', ['girl', 'こわくないよ。だって、みんな いるもん。']],
    arms: { shobo: [-3, 62, 'aim', 'lightstick', 'light'], gasu: [3.6, 62, 'aim', 'lightstick', 'light'], jii: [-9, 60.6, 'aim', 'lightstick', 'light'], cook: [9, 60.6, 'aim', 'lightstick', 'light'], ossan: [-14, 60, 'push', null, 'light'], obasan: [14, 59, 'push', null, 'light'], neesan: [-6, 57, 'aim', 'megaphone', ''], baa: [-12, 56, 'idle', 'chochin', ''], obaa: [11, 55.6, 'idle', 'chochin', ''], girl: [2.6, 56.4, 'waveBig', 'lightstick', 'light'] },
    props: [['spotlight', -14, 61.4, 0, 1.2], ['spotlight', 14, 60.4, 0, 1.2], ['spotlight', 0, 61, 0, 1.2]],
    me: { label: '光をあてる', type: 'beam', style: 'light', cd: 0, dmg: 2.3 }, tip: 'ボタンを おしたまま、影のほうを 見わたそう', end: { style: 'light', act: 'fade', go: 'ありったけの 灯りを！' }, win: ['影の軍勢、朝日に とけました。', '太陽が、いつもより まぶしい。'], after: ['girl', 'ね、いったでしょ。']
  }
};
export const ORDER = Object.keys(KIND);
