#!/usr/bin/env python3
"""ゲームの 中の 文から、ふりがなの 辞書 js/yomi.js を 作る。

使い方:  pip install janome  →  python3 tools/yomi.py
文を 書きかえたら、もう一度 動かす。さいごに、辞書で ふった 読みと 文全体を 見て
ふった 読みが ちがう ところを ならべるので、おかしければ FIX か RULE に 足す。
"""
import collections
import glob
import json
import os
import re
import sys

from janome.tokenizer import Tokenizer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAN = '一-龠々'
# 小学 1〜3年で ならう 字。「むずかしい 字だけ」の ときは ふらない
EASY = (
    '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六'
    '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話'
    '悪安暗医委意育員院飲運泳駅央横屋温化荷界開階寒感漢館岸起期客究急級宮球去橋業曲局銀区苦具君係軽血決研県庫湖向幸港号根祭皿仕死使始指歯詩次事持式実写者主守取酒受州拾終習集住重宿所暑助昭消商章勝乗植申身神真深進世整昔全相送想息速族他打対待代第題炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発反坂板皮悲美鼻筆氷表秒病品負部服福物平返勉放味命面問役薬由油有遊予羊洋葉陽様落流旅両緑礼列練路和'
)
# 読みの まちがいを なおす。'' は ふらない
FIX = dict(
    w.split(':')
    for w in """出ろ:でろ 応えん:おうえん 宝物:たからもの 小吉:しょうきち 夜中:よなか 山道:やまみち 日本:にほん 日本一:にほんいち
    茄子:なす 香魚:あゆ 主:ぬし 雷母:らいぼ 叩き:たたき 大玉:おおだま 日向:ひなた 来る:くる 入れ:いれ 守り:まもり 吉:きち 物:もの 店:みせ 下:した 上:うえ
    味:あじ 色:いろ 流:りゅう 長:なが 角:つの 走:そう 巨:きょ 吸:きゅう 隕石:いんせき 降:こう 邪:じゃ 久:く 立:りっ 問:もん 行:  行っ:いっ
    背:せ 二人:ふたり 一人:ひとり 一人前:いちにんまえ 何人前:なんにんまえ 盛り:もり 遮断:しゃだん 深山:みやま 基:もとい""".split()
)
N = '0-9０-９一二三四五六七八九十百千万何'
# まわりの 字で 読みが かわる もの：字 → [(前の 字, 後の 字, 読み)…, さいごが ふつうの 読み]
RULE = {
    '体': [(f'[{N}]$', '', 'たい'), ('', '', 'からだ')],
    '日': [('月[0-9]+$', '', ''), (f'[{N}]$', '', 'にち'), ('', '', 'ひ')],
    '年': [(f'[{N}]$', '', 'ねん'), ('', '', 'とし')],
    '口': [('入$', '', 'ぐち'), ('', '', 'くち')],
    '中': [('', '^吉', 'ちゅう'), ('(上|み|来|前)$', '', 'ちゅう'), ('', '', 'なか')],
    '来': [('', '^(な|ら|よ)', 'こ'), ('', '', 'き')],
    '何': [('', '^[びぴ口問十度秒人年回だ件体本分時日枚]', 'なん'), ('', '', 'なに')],
    '手': [('じょ$', '', 'しゅ'), ('わ$', '', 'で'), ('', '', 'て')],
    '頭': [('[一二三0-9]$', '', 'とう'), ('', '', 'あたま')],
    '所': [('売$', '', 'じょ'), ('', '', 'ところ')],
    '音': [('果$', '', 'おん'), ('', '', 'おと')],
    '虫': [('う$', '', 'ちゅう'), ('', '', 'むし')],
    '人': [('宙$', '', 'じん'), (f'[{N}]$', '', 'にん'), ('', '', 'ひと')],
    '帰り': [('の$', '', 'がえり'), ('', '', 'かえり')],
    '金': [('', '^を', 'かね'), ('', '', 'きん')],
    '玉': [('(円|め|尺|ー)$', '', 'だま'), ('', '', 'たま')],
    '方': [('[ちきしりべみえ]$', '', 'かた'), ('', '', 'ほう')],
    '高': [('', '^得', 'こう'), ('', '', 'たか')],
    '街': [('[ンス店]$', '', 'がい'), ('', '', 'まち')],
    '車': [('[覧ン防]$', '', 'しゃ'), ('', '', 'くるま')],
    '時': [(f'[{N}]$', '', 'じ'), ('', '^こ', 'じ'), ('', '', 'とき')],
    '多': [('', '^弾', 'た'), ('', '', 'おお')],
    '紙': [('はり$', '', 'がみ'), ('', '', 'かみ')],
    '十分': [('', '^間', 'じゅっぷん'), (f'[{N}]$', '', 'じゅっぷん'), ('', '', 'じゅうぶん')],
    '間': [('(しゅん|分)$', '', 'かん'), ('', '^かく', 'かん'), ('', '', 'あいだ')],
    '切': [('', '^ぷ', 'きっ'), ('', '', 'せつ')],
    '球': [('[0-9]$', '', 'きゅう'), ('', '', 'たま')],
    '米': [('', '', 'こめ')],
    '筆': [('ん$', '', 'ぴつ'), ('', '', 'ふで')],
    '場': [('[動球車]$', '', 'じょう'), ('', '', 'ば')],
    '分': [('', '^団', 'ぶん'), ('[134680一三四六八十百]$', '', 'ぷん'), ('', '', 'ふん')],
    '分間': [('[134680一三四六八十百]$', '', 'ぷんかん'), ('', '', 'ふんかん')],
    '着': [('業$', '', 'ぎ'), ('', '', 'き')],
    '切り': [('', '', 'きり')],
    '勝ち': [('戦$', '', 'がち'), ('', '', 'かち')],
    '通り': [('[町場橋前ら]$', '', 'どおり'), ('', '', 'とおり')],
    '一': [('', '^(回|票|本|機|て|ぴ|頭|こ|セ|体|周|分半|足)', 'いっ'), ('', '^晩', 'ひと'), ('', '', 'いち')],
    '十': [('', '^(分|こ|才|回|本|キ|体|秒間)', 'じゅっ'), ('', '', 'じゅう')],
    '百': [('三$', '', 'びゃく'), ('', '', 'ひゃく')],
    '四': [('', '^[時年]', 'よ'), ('', '', 'よん')],
    '後': [('間$', '', 'ご'), ('', '', 'あと')],
    '箱': [('[宝びみ]$', '', 'ばこ'), ('', '', 'はこ')],
    '本': [('[一六八十1680]$', '', 'ぽん'), ('[三3何]$', '', 'ぼん'), ('', '', 'ほん')],
    '票': [('[一六八十1680]$', '', 'ぴょう'), ('[三3何]$', '', 'びょう'), ('', '', 'ひょう')],
    '発': [(f'[{N}]$', '', 'ぱつ'), ('', '', 'はつ')],
    '家': [('', '', 'いえ')],
    '月': [('[0-9]$', '', 'がつ'), ('', '', 'つき')],
}
# 辞書に 足す ことば
MORE = {'日向町': 'ひなたちょう', '日向市': 'ひなたし', '大都会': 'だいとかい', '村長選挙': 'そんちょうせんきょ'}


def hira(s):
    return ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s)


def texts():
    out = set()
    for f in sorted(glob.glob(ROOT + '/js/*.js')) + [ROOT + '/index.html']:
        if f.endswith(('yomi.js', 'pencil.js')):
            continue
        s = open(f, encoding='utf8').read()
        if f.endswith('.html'):
            out.update(re.findall(r'>([^<>]+)<', s))
            continue
        s = re.sub(r'(?m)^\s*//.*$|(?<=[;,{}()\]]) // .*$', '', s)
        for q in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", s):
            t = next(x for x in q.groups() if x is not None)
            out.update(re.split(r'<[^>]*>|\\n|\n|\$\{[^}]*\}', t))
    return sorted(t for t in out if re.search(f'[{KAN}]', t) and len(t) < 400)


def read(word, before, after):
    """まわりを 見て 読みを きめる（js/ruby.js と 同じ やりかた）"""
    if word in RULE:
        for b, a, r in RULE[word]:
            if re.search(b, before) and re.search(a, after):
                return r
    return BOOK.get(word)


def split(word, yomi):
    """引き上げる / ひきあげる → 引(ひ)き上(あ)げる が できるか"""
    parts = re.findall(f'[{KAN}]+|[^{KAN}]+', word)
    pat = ''.join('(.+?)' if re.match(f'[{KAN}]', p) else re.escape(hira(p)) for p in parts)
    return re.fullmatch(pat, yomi) is not None


T = Tokenizer()
L = texts()
seen = collections.defaultdict(collections.Counter)
for s in L:
    for w in T.tokenize(s):
        if re.search(f'[{KAN}]', w.surface) and w.reading != '*':
            seen[w.surface][hira(w.reading)] += 1
BOOK = {w: c.most_common(1)[0][0] for w, c in seen.items()}
BOOK.update(FIX)
BOOK.update(MORE)
for w in RULE:
    BOOK[w] = RULE[w][-1][2]
bad = [w for w, y in BOOK.items() if y and not split(w, y)]
for w in bad:
    print('読みと 合わない:', w, BOOK[w])
    del BOOK[w]

# 字だけの ことばは、もっと 長い ことばと 重なって まちがえる ことが ある。全部の 文で ためす
longest = max(map(len, BOOK))


def scan(s):
    i, out = 0, []
    while i < len(s):
        if re.match(f'[{KAN}ァ-ヶぁ-ん]', s[i]):
            for n in range(min(longest, len(s) - i), 0, -1):
                w = s[i : i + n]
                if w in BOOK:
                    out.append((i, w, read(w, s[:i], s[i + n :])))
                    i += n
                    break
            else:
                i += 1
            continue
        i += 1
    return out


if '-v' in sys.argv:
    for s in L:
        want, p = {}, 0
        for w in T.tokenize(s):
            i = s.index(w.surface, p)
            p = i + len(w.surface)
            if re.search(f'[{KAN}]', w.surface):
                want[i] = (w.surface, hira(w.reading))
        for i, w, y in scan(s):
            if i not in want or want[i][0] != w:
                print('切れめが ちがう:', s[max(0, i - 4) : i] + f'[{w}:{y}]' + s[i + len(w) :][:4], want.get(i))
        hit = set()
        for i, w, y in scan(s):
            hit.update(range(i, i + len(w)))
        miss = ''.join(c for i, c in enumerate(s) if re.match(f'[{KAN}]', c) and i not in hit)
        if miss:
            print('読みが ない:', miss, '／', s[:40])

words = ' '.join(f'{w}:{y}' for w, y in sorted(BOOK.items()) if y)
rule = {w: [list(r) for r in v] for w, v in RULE.items() if len(v) > 1}
open(ROOT + '/js/yomi.js', 'w', encoding='utf8').write(
    '// tools/yomi.py が 作る ファイル（手で なおさない）：ふりがなの 辞書\n'
    f'export const EASY = {EASY!r};\n'
    '// 字 → [前の 字, 後の 字, 読み]（上から さがす）\n'
    f'export const RULE = {json.dumps(rule, ensure_ascii=False)};\n'
    f'export const WORDS = {words!r};\n'
)
print('ことば', len(BOOK), '文', len(L))
