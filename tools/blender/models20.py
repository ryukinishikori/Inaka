"""お父さんの 出張先（となりの 銀河）：雑居ビル・会社の 中・つくえ・コピー機・湯わかし・タイムカード・岩・はんこ → assets/models20.glb と assets/rooms.json の kaisha"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import models5
from models5 import *
from models3 import *
from models4 import build
tn = lambda c, k: tuple(min(1, a * k) for a in c)
WHT, IVO, GRY, GR2, DK, STL, RED_, BLU, GRN, SKN = (.95, .95, .94), (.86, .84, .78), (.66, .68, .70), (.44, .46, .49), (.08, .08, .09), (.72, .74, .76), (.78, .20, .17), (.26, .42, .66), (.28, .50, .30), (.95, .80, .68)
TILE = (.80, .72, .60)
def bill():
    """ふつうの 雑居ビル 3階だて（前＝-y）。1階の 左が 会社の 入口"""
    m = Model('o_bill'); W, D, H = 12.4, 8.2, 10.4; f, b = -D / 2, D / 2; F = (0, 3.7, 6.9)
    m.box('concrete', W + 1.0, D + 1.4, .2, 0, -.1, .1, tint=(.80, .80, .82), seg=2)
    m.box('plaster', W, D, H - .2, 0, 0, H / 2 + .1, tint=TILE, seg=2, faces='xXyY'); m.box('concrete', W, D, .1, 0, 0, H - .1, tint=(.6, .62, .64), seg=3)
    [m.box('clean', W + .1, .1, .02, 0, f - .03, z, tint=tn(TILE, .72), seg=99) for z in np.arange(3.9, H, .42)]                     # タイルの 目地
    [m.box('clean', w, d, .5, x, y, H + .25, tint=tn(TILE, .9), seg=99) for w, d, x, y in ((W + .1, .16, 0, f), (W + .1, .16, 0, b), (.16, D, -W / 2, 0), (.16, D, W / 2, 0))]
    for z in F[1:]:
        m.box('clean', W + .16, .2, .2, 0, f - .04, z, tint=tn(TILE, .82), seg=99)
        for i in range(4):
            x = -4.5 + i * 3.0; on = (i * 7 + int(z * 3)) % 3; m.box('clean', 2.3, .12, 1.7, x, f - .03, z + 1.65, tint=(.50, .52, .55), seg=99); m.box('glowbox' if on == 0 else 'glass', 2.1, .1, 1.5, x, f - .06, z + 1.65, tint=(1, .96, .84) if on == 0 else (.45, .56, .66), seg=99); m.box('tin', .06, .06, 1.5, x, f - .12, z + 1.65, tint=STL, seg=99)
            [m.box('clean', 2.0, .02, .03, x, f - .115, z + 2.35 - j * .07, tint=(.86, .86, .82), seg=99) for j in range(4 + 5 * (i % 2))]   # ブラインド
    # 1階
    m.box('clean', W + .2, .16, .7, 0, f - .1, 3.25, tint=(.90, .91, .92), seg=99)
    m.box('tin', 2.6, .1, 2.5, -3.6, f - .04, 1.45, tint=(.42, .44, .47), seg=99); [m.box('glowbox', 1.12, .1, 2.2, -3.6 + s * .6, f - .08, 1.4, tint=(.94, .96, .92), seg=99) for s in (-1, 1)]; [m.tube('chrome', [(-3.6 + s * .12, f - .2, 1.0), (-3.6 + s * .12, f - .2, 1.7)], [.02, .02], 6, STL) for s in (-1, 1)]
    for x in (.2, 3.6): m.box('tin', 2.9, .1, 1.9, x, f - .04, 1.75, tint=(.42, .44, .47), seg=99); m.box('glowbox', 2.7, .1, 1.7, x, f - .07, 1.75, tint=(.96, .97, .92), seg=99); [m.box('clean', 2.66, .02, .025, x, f - .13, 2.55 - j * .08, tint=(.80, .82, .80), seg=99) for j in range(12)]
    m.box('clean', 2.9, 1.1, .1, -3.6, f - .55, 2.85, tint=(.34, .40, .50), seg=99); m.box('cloth', 1.6, .8, .03, -3.6, f - .6, .22, tint=(.24, .30, .26), seg=1)
    # 袖かんばんの わく（文字は ゲームの 中で）
    m.box('tin', .12, .95, 5.2, W / 2 - .5, f - .6, 7.0, tint=(.9, .9, .9), seg=99); [m.tube('tin', [(W / 2 - .5, f, z), (W / 2 - .5, f - .15, z)], [.03, .03], 5, STL) for z in (5, 7, 9)]
    # 横：外かいだん・室外機・メーター、上：給水タンクと アンテナ
    for k, z0 in enumerate(F[:2]):
        n = 12; s = 1 if k == 0 else -1
        for i in range(n): y = s * (-2.6 + i * .45); z = z0 + .2 + (i + 1) * 3.3 / n; m.box('tin', 1.0, .42, .05, W / 2 + .6, y, z, tint=(.52, .58, .56), seg=99)
        for x in (.1, 1.1): m.tube('tin', [(W / 2 + x, s * -2.7, z0 + .2), (W / 2 + x, s * 2.4, z0 + 3.5)], [.045, .045], 5, (.45, .52, .50)); m.tube('tin', [(W / 2 + x, s * -2.7, z0 + 1.2), (W / 2 + x, s * 2.4, z0 + 4.5)], [.025, .025], 5, (.45, .52, .50))
        m.box('tin', 1.1, 1.0, .06, W / 2 + .6, s * 2.9, z0 + 3.5, tint=(.52, .58, .56), seg=99); [m.tube('tin', [(W / 2 + 1.1, s * q, .1), (W / 2 + 1.1, s * q, z0 + 4.5)], [.03, .03], 5, (.45, .52, .50)) for q in (2.45, 3.35)]
    for i in range(4): x = -4.8 + i * 2.1; m.box('clean', .9, .36, .66, x, b + .25, .55, tint=(.88, .88, .84), seg=99); m.cyl('vc', .25, .02, x - .1, b + .44, .55, 16, tint=(.2, .2, .22), rx=PI / 2)
    m.cyl('clean', 1.1, 1.6, 3.2, 1.0, H + 1.5, 20, tint=(.84, .86, .84)); m.lathe('clean', [(1.12, 0), (.7, .25), (0, .34)], 20, 3.2, 1.0, H + 2.3, tint=(.80, .82, .80)); [m.tube('tin', [(3.2 + .8 * a, 1 + .8 * c, H), (3.2 + .8 * a, 1 + .8 * c, H + .8)], [.05, .05], 5, STL) for a in (-1, 1) for c in (-1, 1)]
    m.tube('tin', [(-4, 1, H), (-4, 1, H + 2.6)], [.03, .02], 5, STL); [m.tube('tin', [(-4 - w, 1, H + z), (-4 + w, 1, H + z)], [.012, .012], 4, STL) for w, z in ((.5, 1.6), (.42, 1.85), (.34, 2.1), (.26, 2.35))]
    m.lathe('clean', [(0, 0), (.3, .04), (.55, .2), (.62, .3), (.55, .24), (.28, .09), (0, .05)], 18, -1.4, -.5, H + .8, PI / 3, 0, 0, tint=WHT); m.tube('tin', [(-1.4, -.3, H), (-1.4, -.4, H + .85)], [.04, .04], 5, STL); return m
def desk(m, x, y, rz, seed, mon=True, mess=1):
    """灰色の 事務づくえ 1つ（すわる 人は -y がわ）"""
    r = np.random.default_rng(seed); m.push(x, y, 0, 0, 0, rz); m.box('clean', 1.2, .7, .035, 0, 0, .71, tint=(.80, .81, .80), seg=99); m.box('clean', .38, .62, .6, .38, 0, .40, tint=(.70, .72, .73), seg=99); [m.box('tin', .12, .02, .02, .38, -.325, z, tint=STL, seg=99) for z in (.62, .42, .22)]; [m.box('clean', .37, .012, .01, .38, -.312, z, tint=(.4, .42, .44), seg=99) for z in (.52, .32)]
    m.box('clean', .03, .62, .68, -.57, 0, .35, tint=(.70, .72, .73), seg=99); m.box('clean', 1.16, .02, .5, 0, .33, .44, tint=(.70, .72, .73), seg=99)
    if mon: m.box('vc', .50, .035, .32, -.12, .16, 1.02, -.08, 0, 0, tint=(.12, .12, .13), seg=99); m.box('glow', .46, .01, .28, -.12, .14, 1.022, -.08, 0, 0, tint=(.72, .86, .98), seg=99); m.box('vc', .05, .04, .16, -.12, .19, .82, tint=(.12, .12, .13), seg=99); m.box('vc', .22, .16, .015, -.12, .19, .735, tint=(.12, .12, .13), seg=99); m.box('vc', .42, .14, .02, -.14, -.12, .74, tint=(.20, .20, .22), seg=99); [m.box('vc', .39, .02, .008, -.14, -.165 + j * .03, .752, tint=(.78, .78, .76), seg=99) for j in range(4)]; m.ball('vc', .03, .17, -.12, .74, 8, (.2, .2, .22), sz=.5, sy=1.4)
    m.box('vc', .16, .2, .05, .46, .2, .75, tint=(.86, .84, .76), seg=99); m.tube('vc', [(.41, .12, .80), (.41, .28, .80)], [.022, .022], 7, (.86, .84, .76)); [m.ball('vc', .026, .41, y_, .79, 7, (.86, .84, .76)) for y_ in (.12, .28)]   # でんわ
    for k in range(mess): h = .04 + .22 * float(r.random()); px, py = (.25 + .22 * float(r.random()), .02 - .2 * float(r.random())); [m.box('clean', .21, .297, .008, px + .01 * float(r.normal()), py + .01 * float(r.normal()), .735 + i * .012, 0, 0, .12 * float(r.normal()), tint=tn(WHT, .9 + .1 * float(r.random())), seg=99) for i in range(int(h / .012))]
    m.cyl('gloss', .038, .09, -.45, -.1, .775, 10, tint=((.3, .5, .4), (.7, .3, .25), (.3, .4, .65), (.9, .88, .8))[seed % 4]); m.pop()
def ofchair(m, x, y, rz, c=(.30, .38, .52)):
    m.push(x, y, 0, 0, 0, rz); [m.tube('vc', [(0, 0, .09), (.27 * math.cos(a), .27 * math.sin(a), .05)], [.025, .02], 6, (.16, .16, .18)) for a in np.arange(5) / 5 * 2 * PI]; [m.ball('vc', .03, .27 * math.cos(a), .27 * math.sin(a), .03, 6, DK) for a in np.arange(5) / 5 * 2 * PI]; m.cyl('tin', .03, .32, 0, 0, .25, 8, tint=STL); m.box('cloth', .46, .44, .07, 0, 0, .44, tint=c, seg=99); m.box('cloth', .42, .06, .42, 0, -.22, .80, .10, 0, 0, tint=c, seg=99); m.tube('vc', [(0, -.16, .42), (0, -.27, .5), (0, -.25, .8)], [.02] * 3, 5, (.16, .16, .18)); m.pop()
def rkaisha():
    """会社の 中。手前が 入口。つくえの しま・課長の つくえ・コピー機・湯わかし・ロッカー"""
    W, D, H = 15, 10.4, 2.75; w, d = W / 2, D / 2
    m = room('kaisha', W, D, H, -4.6, wall=(.88, .88, .84), floor=('cloth',), ceil=(.90, .91, .90), base=(.34, .35, .37), ft=(.46, .49, .53))
    [m.box('vc', .012, 2 * d, .004, -w + i * 1.25, 0, .003, tint=(.33, .35, .38), seg=99, faces='Z') for i in range(1, 12)]; [m.box('vc', W, .012, .004, 0, -d + i * 1.3, .003, tint=(.33, .35, .38), seg=99, faces='Z') for i in range(1, 8)]        # タイルカーペット
    [m.box('vc', W, .012, .005, 0, -d + i * .86, H - .004, tint=(.72, .73, .72), seg=99, faces='z') for i in range(1, 12)]; [m.box('vc', .012, D, .005, -w + i * 1.25, 0, H - .004, tint=(.72, .73, .72), seg=99, faces='z') for i in range(1, 12)]
    for x in (-3.9, .3, 4.5): m.box('tin', 3.5, .08, 1.5, x, d - .04, 1.75, tint=(.55, .57, .60), seg=99); m.box('vc', 3.36, .05, 1.36, x, d - .07, 1.75, tint=(.02, .02, .04), seg=99); m.box('tin', .06, .1, 1.4, x, d - .08, 1.75, tint=(.62, .64, .66), seg=99); m.box('clean', 3.6, .16, .05, x, d - .1, .98, tint=(.82, .83, .82), seg=99); [m.box('clean', 3.4, .04, .02, x, d - .13, 2.47 - j * .045, tint=(.90, .90, .86), seg=99) for j in range(6)]; m.tube('vc', [(x + 1.6, d - .15, 2.45), (x + 1.6, d - .15, 1.5)], [.006, .006], 4, WHT)
    spot('win', .3, d - 1.0)
    # つくえの しま（3つずつ むかい合わせ）
    X = (-.7, .5, 1.7); Y = .3
    for i, x in enumerate(X): desk(m, x, Y - .36, 0, i, mess=1 + i % 2); desk(m, x, Y + .36, PI, i + 5, mess=3 if i == 1 else 1)
    for i, x in enumerate(X): i != 2 and ofchair(m, x, Y - 1.1, 0); i != 1 and ofchair(m, x, Y + 1.1, PI)
    solid(.5, Y, 3.62, 1.44); ofchair(m, X[1], Y + 1.12, PI); solid(X[1], Y + 1.2, .5, .4); spot('papa', X[1], Y + 1.0); spot('men', X[2], Y - 1.0); spot('teku', X[1], Y + 2.2)
    desk(m, 3.9, Y, -PI / 2, 11, mess=1); ofchair(m, 4.75, Y, PI / 2 + PI, (.24, .18, .16)); ofchair(m, 4.75, Y, PI / 2, (.24, .18, .16)) if False else None; solid(3.9, Y, .72, 1.22); spot('kacho', 4.62, Y); spot('kmae', 3.0, Y - 1.3)
    # コピー機（左の かべ）
    m.push(-6.85, 1.3, 0, 0, 0, PI / 2); m.box('clean', 1.1, .68, .82, 0, 0, .45, tint=(.86, .86, .83), seg=99); m.box('clean', 1.1, .68, .1, 0, 0, .93, tint=(.32, .34, .37), seg=99); m.box('clean', 1.06, .62, .09, 0, .02, 1.04, tint=(.84, .84, .81), seg=99); m.box('glow', .5, .08, .02, .15, -.345, .96, .4, 0, 0, tint=(.5, .9, .7), seg=99); [m.box('clean', .92, .02, .16, 0, -.345, z, tint=(.78, .78, .75), seg=99) for z in (.2, .4, .6)]; [m.box('vc', .2, .03, .03, 0, -.36, z, tint=(.3, .3, .32), seg=99) for z in (.2, .4, .6)]; m.box('clean', .36, .46, .04, -.72, 0, .74, 0, .25, 0, tint=(.80, .80, .77), seg=99); [m.box('clean', .21, .3, .006, -.7 + i * .004, .0, .775 + i * .008, 0, .25, i * .05, tint=WHT, seg=99) for i in range(5)]; m.pop(); solid(-6.85, 1.3, .8, 1.3); spot('copy', -5.7, 1.3)
    # 書類だな・ロッカー（右の かべ）
    for i in range(4): y = 4.3 - i * .95; m.box('clean', .45, .92, 1.9, w - .25, y, .95, tint=(.70, .73, .74), seg=99); m.box('clean', .02, .03, 1.8, w - .49, y, .95, tint=(.42, .44, .46), seg=99); [m.box('vc', .03, .04, .12, w - .5, y + s * .1, 1.0, tint=(.2, .2, .22), seg=99) for s in (-1, 1)]; [m.box('clean', .34, .26, .22, w - .28, y + s * .2, 2.02, 0, 0, .1 * s * i, tint=(.72, .55, .36), seg=99) for s in (-1, 1) if (i + s) % 3]
    solid(w - .25, 2.9, .5, 3.9)
    # 湯わかし室の すみ（右手前）
    m.push(w - .36, -3.4, 0, 0, 0, -PI / 2); m.box('clean', 2.2, .62, .84, 0, 0, .42, tint=(.84, .82, .76), seg=99); [m.box('clean', .5, .02, .6, -.82 + i * .55, -.315, .46, tint=(.90, .88, .82), seg=99) for i in range(4)]; m.box('chrome', 2.24, .66, .04, 0, 0, .86, tint=(.78, .80, .82), seg=3); m.box('vc', .6, .4, .02, -.55, 0, .885, tint=(.30, .32, .34), seg=99); m.tube('chrome', [(-.55, .25, .88), (-.55, .25, 1.15), (-.55, .05, 1.18), (-.55, .02, 1.12)], [.018] * 4, 7, STL)
    m.lathe('gloss', [(.13, .88), (.14, 1.1), (.13, 1.22), (.08, 1.26), (0, 1.27)], 16, .3, 0, 0, tint=(.92, .90, .84)); m.tube('vc', [(.3, -.13, 1.15), (.3, -.2, 1.13)], [.02, .015], 6, DK); m.cyl('gloss', .03, .01, .3, -.06, 1.265, 8, tint=RED_)                       # 電気ポット
    m.cyl('tin', .09, .18, .68, .05, .97, 12, tint=(.30, .46, .30)); [m.cyl('gloss', .036, .08, .55 + (i % 3) * .13, -.2, .92, 9, tint=((.9, .9, .86), (.34, .5, .42), (.64, .36, .28))[i % 3]) for i in range(3)]; m.box('clean', 2.2, .34, .6, 0, .12, 1.95, tint=(.84, .82, .76), seg=99); [m.box('vc', .012, .01, .5, -.55 + i * .55, -.055, 1.95, tint=(.5, .48, .42), seg=99) for i in range(3)]; m.pop(); solid(w - .36, -3.4, .7, 2.3); spot('yu', w - 1.4, -3.4)
    # ウォーターサーバー・植木・ゴミ箱・かさ立て・ダンボール
    m.box('clean', .32, .34, .95, -6.9, 3.2, .48, tint=WHT, seg=99); m.cyl('glass', .15, .4, -6.9, 3.2, 1.2, 16, tint=(.45, .72, .95)); m.box('vc', .16, .02, .18, -6.9, 3.02, .72, tint=(.25, .26, .28), seg=99); solid(-6.9, 3.2, .4, .4)
    m.lathe('clean', [(.0, 0), (.17, 0), (.21, .36), (.18, .36), (0, .32)], 16, -6.8, 4.6, 0, tint=(.92, .92, .90)); r = np.random.default_rng(4)
    for i in range(15): a = i * 2.4; q = .25 + .35 * float(r.random()); z = .9 + .8 * float(r.random()); m.tube('vc', [(-6.8, 4.6, .3), (-6.8 + q * .4 * math.cos(a), 4.6 - abs(q * .4 * math.sin(a)), z), (-6.8 + q * math.cos(a), 4.6 - abs(q * math.sin(a)) * .8, z - .12)], [.02, .035, .004], 4, tn((.20, .42, .20), .8 + .5 * float(r.random())))
    solid(-6.8, 4.6, .5, .5); m.lathe('vc', [(.0, .01), (.13, .01), (.16, .34), (.15, .34), (.12, .04)], 12, 2.6, -1.4, 0, tint=(.30, .42, .60)); [m.ball('clean', .05, 2.6 + .05 * math.cos(i * 2), -1.4 + .05 * math.sin(i * 2), .3 + .03 * i, 5, WHT, jitter=.3) for i in range(4)]
    for i, (x, y, z) in enumerate(((6.9, -1.6, .2), (6.85, -1.1, .2), (6.9, -1.4, .58))): m.box('clean', .48, .42, .38, x, y, z, 0, 0, .1 * i - .1, tint=(.74, .57, .38), seg=99); m.box('clean', .06, .43, .385, x, y, z, 0, 0, .1 * i - .1, tint=(.86, .76, .56), seg=99)
    solid(6.9, -1.4, .6, 1.0)
    # 入口の カウンター・タイムレコーダー
    m.box('clean', 2.6, .5, 1.0, -1.6, -3.2, .5, tint=(.72, .62, .50), seg=99); m.box('clean', 2.7, .56, .05, -1.6, -3.2, 1.02, tint=(.90, .88, .84), seg=99); m.box('vc', .18, .16, .05, -2.5, -3.2, 1.07, tint=(.86, .84, .76), seg=99); m.lathe('chrome', [(.055, 1.05), (.05, 1.08), (.01, 1.1), (0, 1.105)], 12, -.7, -3.25, 0, tint=(.88, .78, .40)); solid(-1.6, -3.2, 2.7, .6); spot('uke', -1.6, -4.2)
    m.box('clean', .1, .36, .46, -w + .06, -3.6, 1.35, tint=(.78, .80, .78), seg=99); m.box('glow', .02, .24, .09, -w + .12, -3.6, 1.48, tint=(.6, 1, .7), seg=99); m.box('vc', .03, .2, .02, -w + .115, -3.6, 1.34, tint=DK, seg=99); m.box('clean', .08, .5, .6, -w + .05, -3.0, 1.35, tint=(.56, .58, .60), seg=99); [m.box('clean', .03, .2, .08, -w + .1, -3.12 + .24 * (i % 2), 1.58 - .11 * (i // 2), tint=((.98, .95, .80), (.90, .95, .98))[i % 2], seg=99) for i in range(10)]; spot('time', -w + 1.1, -3.5); spot('board', -w + 1.3, -1.2); spot('door', -4.6, -d + .8)
    return m
def copyf():
    """コピー機の ふた（ひらく）"""
    m = Model('o_futa'); m.box('clean', 1.06, .62, .05, 0, -.31, .025, tint=(.84, .84, .81), seg=99); m.box('clean', 1.0, .56, .01, 0, -.31, -.004, tint=WHT, seg=99); return m
def iwa(n, seed):
    m = Model(n); r = np.random.default_rng(seed); blob(m, 'stone' if 'stone' in SCALE else 'vc', [(float(r.normal()) * .5, float(r.normal()) * .5, float(r.random()) * .35, .45 + .35 * float(r.random())) for _ in range(6)], lambda p, *a: tuple(.5 * c + .22 * max(0, min(1, p[2])) for c in (.86, .82, .92)), .15, 420, 1, .05, .8); return m
def hanko():
    """はんこ（下が 字の 面。原点＝字の 面）"""
    m = Model('o_hanko'); m.lathe('gloss', [(0, 0), (.5, 0), (.52, .05), (.5, .12), (.44, .3), (.42, 1.1), (.46, 1.5), (.5, 1.75), (.46, 2.0), (.3, 2.12), (0, 2.16)], 28, tint=(.52, .20, .12)); m.cyl('vc', .5, .04, 0, 0, 0, 28, tint=RED_); m.ball('gloss', .07, 0, -.43, 1.5, 8, (.95, .85, .5)); return m
def gomi():
    """宇宙バスの ていりゅうじょ の 屋根"""
    m = Model('o_yane'); [m.tube('tin', [(x, y, 0), (x, y, 2.4)], [.05, .05], 7, STL) for x in (-1.7, 1.7) for y in (.55,)]; m.box('tin', 4.0, 1.7, .08, 0, .1, 2.44, -.07, 0, 0, tint=(.48, .62, .60), seg=2); m.box('glass', 3.3, .03, 1.5, 0, .55, 1.3, tint=(.75, .86, .92), seg=99); [m.box('tin', 3.4, .05, .06, 0, .55, z, tint=STL, seg=99) for z in (.52, 2.08)]; m.box('glow', 1.2, .12, .06, 0, .1, 2.36, tint=(1, .97, .88), seg=99); return m
G = dict(bill=bill, rkaisha=rkaisha, futa=copyf, iwa1=lambda: iwa('o_iwa1', 2), iwa2=lambda: iwa('o_iwa2', 9), hanko=hanko, yane=gomi)
if __name__ == '__main__':
    build(G, 'models20.glb', ('w_',))
    if len(sys.argv) < 2: r = json.load(open(os.path.join(ROOT, 'assets', 'rooms.json'))); r['kaisha'] = models5.ROOMS['kaisha']; json.dump(r, open(os.path.join(ROOT, 'assets', 'rooms.json'), 'w'), separators=(',', ':'))
