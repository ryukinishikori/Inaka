// 襲来の台本：空の色、敵の数、村の人の持ち場とせりふ
// sky.cyc: 空の色が つぎつぎ かわる　tell: 親玉の技の 名前
// props: 持ち場の うしろに置く道具 [モデル, u, v, 向き, 大きさ]   me.style: ぼくの銃のたま
export const KIND = {
  giant: {
    name: 'だいだら巨人の 大群',
    head: '巨人警報',
    count: 128,
    unit: '体',
    boss: '山ごえ だいだらぼっち',
    bossH: 60,
    sky: {
      top: 0x3a0608,
      low: 0xe8401c,
      sun: 0xff9a68,
      sunI: 4.2,
      hem: 0xd86a58,
      hemI: 1.7,
      far: 0x5a1410,
      fogD: 0.0036,
      cloud: 0x8a2a1c
    },
    ember: 0xff7a30,
    omen: '……地鳴りが、近づいてくる。',
    despair: ['山のむこうから、百をこえる 足音。', '見わたすかぎりの、巨人。'],
    cool: [
      ['jii', '……日が落ちる前に、片づけるか。'],
      ['shobo', '全員、持ち場へ。いつもどおりだ。']
    ],
    crisis: ['山より 大きいのが、来る。', ['baa', 'あわてなさんな。大きいほど、よく当たる。']],
    props: [
      ['mortar', -9, 61.7, 0, 1.3],
      ['mortar', 8.5, 61.2, 0, 1.3],
      ['mortar', -15, 62.4, 0, 1.3],
      ['pumpcar', 0, 58.4, 0, 1]
    ],
    me: { style: 'rocket' },
    tip: 'たおすほど 大群が くずれる',
    end: { style: 'rocket', act: 'fall', go: '三尺玉、用意！' },
    win: ['だいだら巨人、山へ お帰りに なりました。', '空が、うそみたいに 青い。'],
    after: ['jii', 'むかし話の とおりだ。足あとは、いい 池に なる。']
  },
  alien: {
    name: '宇宙人の征服',
    head: '侵略警報',
    count: 240,
    unit: '機',
    boss: '母船',
    bossH: 80,
    sky: {
      top: 0x021a16,
      low: 0x2fae72,
      sun: 0x9affc8,
      sunI: 2.2,
      hem: 0x6adfae,
      hemI: 1.5,
      far: 0x0c3a2c,
      fogD: 0.0032,
      cloud: 0x1c5a44
    },
    ember: 0x7affc0,
    omen: '……ラジオが、知らない言葉を しゃべりだした。',
    despair: ['空が、ふたをされた。', '「チキュウハ、キョウデ オワリデス」'],
    cool: [
      ['neesan', '役場です。征服の受付は、終了しました。'],
      ['gasu', 'さて……電波、とめちゃいますか。']
    ],
    crisis: ['母船が、村の上に おりてくる。', ['obaa', '洗濯物が かわかないねえ。どいて もらおうか。']],
    props: [
      ['dishset', -9, 61.6, 0, 1.5],
      ['dishset', 9, 61.6, 0, 1.5]
    ],
    me: { style: 'bolt' },
    tip: '円盤は 電波に よわい',
    end: { style: 'bolt', act: 'fly', go: 'アンテナ、全開！' },
    win: ['宇宙人、撤退しました。', '夕飯の したくに、まにあった。'],
    after: ['obaa', 'つぎは お茶のみに おいで。征服は なしで。']
  },
  kaiju: {
    name: '大怪獣 下山',
    head: '怪獣警報',
    count: 9,
    unit: '頭',
    boss: '山の主 ヤマオロシ',
    bossH: 58,
    sky: {
      top: 0x1c0f26,
      low: 0xe0701c,
      sun: 0xffa050,
      sunI: 2.8,
      hem: 0xc88a78,
      hemI: 1.55,
      far: 0x40203a,
      fogD: 0.0042,
      cloud: 0x5a3040
    },
    ember: 0xffa040,
    omen: '……鳥が、いっせいに 飛び立った。',
    despair: ['ひと足ごとに、山が くずれる音。', '背中の たけのこが、光りはじめた。'],
    cool: [
      ['ossan', 'トラクター、あっためといたぞ。'],
      ['jii', '首に 鎖をかける。あとは、引くだけだ。']
    ],
    crisis: ['はな息で、雲が ぜんぶ とんでいった。', ['cook', 'あの たけのこ、朝どりだな。……いくぞ。']],
    props: [
      ['tractor', -11, 58, 0, 1],
      ['tractor', 11, 58.4, 0, 1],
      ['pumpcar', 0, 58.4, 0, 1],
      ['mortar', 8.4, 61.6, 0, 1.3]
    ],
    me: { style: 'hook' },
    tip: '背中が 光ったら にげろ',
    tell: { sweep: ['どろの はな息！', 'どろが きたら ジャンプ'] },
    end: { style: 'hook', act: 'topple', go: 'せーの、で引くぞ！' },
    win: ['山の主、山へ 帰っていきました。', '足あとに、たけのこが 生えてきた。'],
    after: ['ossan', '畑が ふかふかだ。タダで たがやしてもらったな。']
  },
  dokuro: {
    name: '百鬼夜行',
    head: '怪異警報',
    count: 1000,
    unit: '体',
    boss: 'がしゃどくろ',
    bossH: 50,
    sky: {
      top: 0x03020c,
      low: 0x2c2458,
      sun: 0x8a9cff,
      sunI: 1.5,
      hem: 0x6a70c0,
      hemI: 1.5,
      far: 0x120e28,
      fogD: 0.0056,
      cloud: 0x1c1838,
      night: 1
    },
    ember: 0x6ab4ff,
    omen: '……昼なのに、星が 出た。',
    despair: ['青い火の 行列が、とぎれない。', 'がしゃ、がしゃ、と 山が 起きあがる。'],
    cool: [
      ['baa', 'ご先祖さまに しちゃあ、行儀が わるいねえ。'],
      ['jii', '太鼓を 出せ。拍子で 送る。']
    ],
    crisis: ['大きな手が、田んぼを つかんだ。', ['neesan', 'お盆の受付は、来月です。']],
    props: [
      ['taiko', -8, 61.9, Math.PI, 1.15],
      ['taiko', 8, 61.9, Math.PI, 1.15],
      ['taiko', -14, 61.3, Math.PI, 1.15],
      ['taiko', 0, 60.2, Math.PI, 1.4]
    ],
    me: { style: 'pulse' },
    tip: '太鼓に あわせて うて',
    end: { style: 'pulse', act: 'fade', go: '全員、かしわ手！' },
    win: ['百鬼夜行、お帰りになりました。', '灯りが ゆっくり、空へ のぼっていく。'],
    after: ['baa', 'また 盆に おいで。なすの牛、つくっとくから。']
  },
  tako: {
    name: '巨大ダコ 出現',
    head: '水神警報',
    count: 8,
    unit: '本',
    boss: 'ため池の大ダコ',
    bossH: 34,
    sky: {
      top: 0x04101c,
      low: 0x1e8a8a,
      sun: 0x90e0d8,
      sunI: 1.9,
      hem: 0x70b8c0,
      hemI: 1.6,
      far: 0x0c2c38,
      fogD: 0.0045,
      cloud: 0x1a4850
    },
    ember: 0x90f0e8,
    omen: '……田んぼの水が、すうっと 引いた。',
    despair: ['ぬるり、と 山より長い 足が のびる。', '村が まるごと、影に 入った。'],
    cool: [
      ['cook', 'こいつは 塩もみからだな。'],
      ['ossan', '竿は まかせろ。いちばん太い糸で いく。']
    ],
    crisis: ['ぜんぶの足が、空から 降ってくる。', ['obasan', 'たこ焼き何人前か、数えといて。']],
    props: [
      ['pumpcar', 0, 58.4, 0, 1],
      ['taru', -10, 59, 0, 1.3],
      ['tractor', 11.6, 57.6, 0, 1]
    ],
    me: { style: 'salt' },
    tip: '足が 来る前に 円の外へ',
    end: { style: 'hook', act: 'hoist', go: '一本釣りだ、引けえ！' },
    win: ['大ダコ、空の かなたへ。', '田んぼに、海の においが 残った。'],
    after: ['cook', '……今夜は、たこ焼きに するか。ふつうの たこで。']
  },
  tanabata: {
    name: '織姫と彦星の 襲来',
    head: '七夕警報',
    side: -1,
    count: 7777,
    unit: 'まい',
    boss: '織姫＆彦星',
    bossH: 40,
    sky: {
      top: 0x060a30,
      low: 0x3a3c9a,
      sun: 0xa8b8ff,
      sunI: 1.9,
      hem: 0x8a90e0,
      hemI: 1.65,
      far: 0x161a48,
      fogD: 0.0036,
      cloud: 0x2a2c60,
      night: 1,
      milky: 1
    },
    ember: 0xffe890,
    omen: '……天の川が、はっきり 見える。……近づいてない？',
    despair: ['天の川が、村に むかって 流れてくる。', '「ねがいごとが、おおすぎるのよ！！」'],
    cool: [
      ['neesan', '苦情の窓口は 5時までです。……いえ、行きます。'],
      ['ossan', '牛なら まかせろ。うちのと 同じだ。']
    ],
    crisis: ['ふたりの 手が、ぎゅっと つながれた。', ['obaa', 'あらまあ、なかよし。……でも、よそで やってちょうだい。']],
    props: [
      ['taru', -10, 59, 0, 1.3],
      ['spotlight', -5.6, 63, 0, 1],
      ['spotlight', 6.4, 63, 0, 1],
      ['tractor', 11.6, 57.6, 0, 1]
    ],
    me: { style: 'ofuda' },
    tip: '牛は 横に よけろ',
    tell: {
      rain: ['短冊の 苦情 百連発！', '赤から 走って 出ろ'],
      sweep: ['天の川 ビーム！', '光が きたら ジャンプ'],
      summon: ['「おいで、モーちゃん」', '']
    },
    end: { style: 'ofuda', go: '短冊に 書け！「ふたりきりに してあげます」！' },
    win: ['織姫と彦星、新婚旅行へ 出発。', '短冊が 一枚、「ごめんね」と 落ちていた。'],
    after: ['obaa', '年に一度の デートで、うちに 来なくてもねえ。']
  },
  suika: {
    name: 'スイカ隕石 大襲来',
    head: 'スイカ警報',
    count: 300,
    unit: '玉',
    boss: 'スイカ大王',
    bossH: 30,
    sky: {
      top: 0x0c3a1c,
      low: 0xf0465a,
      sun: 0xffb0a0,
      sunI: 3.4,
      hem: 0xd89090,
      hemI: 1.75,
      far: 0x1c4a28,
      fogD: 0.0032,
      cloud: 0xe06a78
    },
    ember: 0xff5a6a,
    omen: '……空に、スイカみたいな 星が ふえている。',
    despair: ['「タタイタナ？　ワレワレヲ、タタイタナ？」', 'スイカが、宣戦布告してきた。'],
    cool: [
      ['obasan', '一玉 800円の くせに、えらそうに。'],
      ['jii', '塩を 持ってこい。甘く してやる。']
    ],
    crisis: ['いちばん 大きい スイカが、口を あけた。', ['girl', 'タネ、とってからに してほしい……。']],
    props: [
      ['taru', -10.6, 59, 0, 1.5],
      ['taru', 10.8, 58.8, 0, 1.5],
      ['tractor', -14, 58, 0, 1],
      ['pumpcar', 0, 58.4, 0, 1]
    ],
    me: { style: 'salt' },
    tip: '赤い円に スイカが 落ちる',
    tell: {
      rain: ['スイカ隕石！', '赤から 走って 出ろ'],
      roll: ['大玉ころがし！', '赤から 出ろ'],
      slam: ['おしりアタック！', '赤から 出て、輪を ジャンプ']
    },
    end: { style: 'ball', go: '目かくし よし！　みんなで スイカ割りだ！' },
    win: ['スイカ大王、まっぷたつ。', '村じゅうで 三日間、スイカを 食べた。'],
    after: ['obasan', 'ほら、切ったよ。……さっきまで しゃべってたけど。']
  },
  ryu: {
    name: '雲の竜 襲来',
    head: '竜神警報',
    side: -1,
    count: 99,
    unit: 'ぴき',
    boss: '雲の竜',
    bossH: 60,
    sky: {
      top: 0x1a1040,
      low: 0x40c0a0,
      sun: 0xffe0a0,
      sunI: 2.9,
      hem: 0xb0b8d0,
      hemI: 1.75,
      far: 0x243050,
      fogD: 0.0036,
      cloud: 0xc0b0e0,
      cyc: [
        [0x1a1040, 0x38b898],
        [0x3a0a50, 0xff7a50],
        [0x04304a, 0xffc040],
        [0x50082a, 0xe058c0],
        [0x0a3a18, 0x60d0ff],
        [0x1c0c5a, 0xff5078]
      ]
    },
    ember: 0x90ffe0,
    omen: '……あの雲、なんとなく 竜に 見えない？',
    despair: ['見まちがいじゃ、なかった。', '空の色が、決まらない。'],
    cool: [
      ['jii', '「竜みたい」って 言ったのは、だれだ。'],
      ['baa', 'この子だよ。……さ、あやまりに 行こうかね。']
    ],
    crisis: ['雲が ほどけて、うろこに なった。', ['shobo', 'はしご車、あれには とどきません。とびましょう。']],
    props: [
      ['mortar', -9, 61.7, 0, 1.3],
      ['mortar', 8.5, 61.2, 0, 1.3],
      ['pumpcar', 0, 58.4, 0, 1],
      ['taiko', 14, 61.9, Math.PI, 1.15]
    ],
    me: { style: 'rocket' },
    tip: '光の帯は 横に よけろ',
    tell: {
      fire: ['竜の いぶき！', '赤の すきまへ'],
      sweep: ['ひげ ビーム！', '光が きたら ジャンプ'],
      rain: ['かみなり 百叩き！', '赤から 走って 出ろ']
    },
    end: { style: 'pulse', go: 'せーの、「やっぱり ちくわに 見える！」' },
    win: ['竜、てれて 雲に もどりました。', 'ちくわ雲が、ゆっくり 流れていく。'],
    after: ['jii', '……いや、やっぱり 竜だったな。だまっとけよ。']
  },
  // さいごの 襲来。宿題を やらない ぼくへの 怒りで、お母さんが……
  raibo: {
    name: '怒りの 雷母',
    head: '雷母警報',
    count: 3652,
    unit: 'ページ',
    boss: '雷母',
    bossH: 60,
    sky: {
      top: 0x0a0418,
      low: 0x6a3290,
      sun: 0xd8b8ff,
      sunI: 2.3,
      hem: 0x9a86c8,
      hemI: 1.6,
      far: 0x1e1034,
      fogD: 0.0036,
      cloud: 0x1a1428,
      rain: 1
    },
    ember: 0xffe14a,
    omen: '……うちの ほうから、雷の 音が する。',
    despair: ['宿題の 山が、歩いて くる。', ''],
    cool: [
      ['jii', '……母ちゃんだけは、わしも いまだに こわい。'],
      ['shobo', '全員、正座！……じゃなくて、持ち場へ！']
    ],
    crisis: ['右手の やみが、ふくらんでいく。', ['girl', '宿題、わたしも いっしょに 見てあげる！']],
    props: [
      ['taiko', -8, 61.9, Math.PI, 1.15],
      ['taiko', 8, 61.9, Math.PI, 1.15],
      ['mortar', -14, 61.4, 0, 1.3],
      ['mortar', 14, 61.4, 0, 1.3]
    ],
    me: { style: 'light' },
    tip: 'ためこんだ 宿題を かたづけろ',
    tell: {
      yami: ['ダークマター！', '赤から 出て、輪を ジャンプ'],
      rain: ['かみなり！', '赤から 走って 出ろ'],
      wave: ['お説教！', 'ジャンプ 3回'],
      sweep: ['おたま ビーム！', '光が きたら ジャンプ'],
      summon: ['宿題が ふえた！', '']
    },
    end: { style: 'light', go: 'せーの、「宿題、おわりました！」' },
    win: ['宿題、おわりました。', 'いつもの お母さんに もどった。'],
    after: ['mom', '……あら？　わたし、なにを していたのかしら。']
  }
};
export const ORDER = Object.keys(KIND);
