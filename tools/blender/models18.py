"""地底の 商店街：店さき（床屋・電気屋・食堂・写真館・まくら屋・シャッターの店）・鍾乳石・光る きのこ・ちょうちんおばけ・ひとだますくいの たらいと ポイ → assets/models18.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build
tn = lambda c, k: tuple(min(1, a * k) for a in c)
WD, WD2, CRM, RED_, BLU, GRN, YEL, DK, WHT, STL = (.46, .33, .23), (.30, .21, .16), (.84, .78, .64), (.70, .18, .15), (.24, .40, .58), (.26, .46, .36), (.90, .70, .24), (.09, .08, .09), (.93, .92, .88), (.66, .68, .70)
W, D, H1 = 6.6, 5.0, 3.0                                                # 店の はば・おくゆき・1階の 高さ
def shell(m, wall=CRM, trim=WD, roof=(.30, .31, .34), floor=(.36, .33, .31), inner=(.66, .58, .46), up=True):
    """昭和の 2階だて 商店。1階は ひらいて いて、中が 見える（前＝-y、y=-D/2 が 店さき）"""
    f, b, w = -D / 2, D / 2, W / 2
    m.box('concrete', W + .3, D + .5, .16, 0, -.15, .08, tint=floor, seg=2)
    for s in (-1, 1): m.box('wood', .22, .24, H1, s * (w - .1), f + .1, H1 / 2, tint=trim, seg=.6); m.box('plaster', .16, D, H1, s * (w - .08), 0, H1 / 2, tint=inner, seg=3, faces='xX')
    m.box('plaster', W, .16, H1, 0, b - .08, H1 / 2, tint=inner, seg=3, faces='yY'); m.poly('wood', [(-w, f, H1 - .02), (-w, b, H1 - .02), (w, b, H1 - .02), (w, f, H1 - .02)], [(0, 0), (0, 2), (3, 2), (3, 0)], tn(trim, .8))
    m.box('wood', W, .26, .3, 0, f + .1, H1 + .1, tint=trim, seg=1.2)
    if up:
        m.box('wood', W - .02, D - .3, .32, 0, .15, H1 + .12, tint=tn(trim, .8), seg=1.2, faces='xXY')
        z0, z1 = H1 + .25, 6.1; m.box('siding' if 0 else 'plaster', W, D - .3, z1 - z0, 0, .15, (z0 + z1) / 2, tint=wall, seg=2.4, faces='xXyY')
        for s in (-1, 1): m.box('wood', 1.9, .1, 1.5, s * 1.5, f + .28, 4.85, tint=trim, seg=.8); m.poly('glowbox', [(s * 1.5 - .84, f + .21, 4.2), (s * 1.5 + .84, f + .21, 4.2), (s * 1.5 + .84, f + .21, 5.5), (s * 1.5 - .84, f + .21, 5.5)], None, (.95, .72, .42) if s > 0 else (.20, .22, .30)); [m.box('wood', .05, .05, 1.4, s * 1.5 + a, f + .19, 4.85, tint=trim, seg=.5) for a in (-.42, 0, .42)]; m.box('wood', 1.8, .05, .05, s * 1.5, f + .19, 4.85, tint=trim, seg=.5)
        for s in (-1, 1): P = [(-w - .4, f - .5, 6.0), (w + .4, f - .5, 6.0), (w + .4, 0, 7.3), (-w - .4, 0, 7.3)]; P = P if s < 0 else [(x, -y, z) for x, y, z in P][::-1]; m.poly('kawara', P, [(0, 0), (5, 0), (5, 2), (0, 2)], tn(roof, 1.6)); m.poly('wood', [(x, y, z - .08) for x, y, z in P[::-1]], None, tn(trim, .6))
        for s in (-1, 1): m.poly('plaster', [(s * w, -D / 2 + .3, 6.05), (s * w, D / 2, 6.05), (s * w, .1, 7.2)][::s], None, wall)
def hisashi(m, c1, c2=WHT, n=11):
    f = -D / 2
    for i in range(n): a, b = -W / 2 + i * W / n, -W / 2 + (i + 1) * W / n; c = c1 if i % 2 else c2; m.poly('cloth', [(a, f - 1.25, 2.55), (b, f - 1.25, 2.55), (b, f, 3.1), (a, f, 3.1)], None, c); m.poly('cloth', [(b, f - 1.25, 2.53), (a, f - 1.25, 2.53), (a, f, 3.08), (b, f, 3.08)], None, tn(c, .6)); [m.poly('cloth', P, None, c) for P in ([(a, f - 1.25, 2.55), ((a + b) / 2, f - 1.26, 2.28), (b, f - 1.25, 2.55)], [(b, f - 1.25, 2.55), ((a + b) / 2, f - 1.26, 2.28), (a, f - 1.25, 2.55)])]
def board_(m, c, z=3.62, h=.78): m.box('wood', W * .94, .1, h, 0, -D / 2 - .1, z, tint=c, seg=1.5); m.box('wood', W * .97, .06, h + .12, 0, -D / 2 - .06, z, tint=WD2, seg=1.5)
def tokoya():
    m = Model('d_tokoya'); shell(m, (.74, .82, .84), (.86, .86, .84), floor=(.74, .76, .76), inner=(.70, .82, .84)); board_(m, WHT); hisashi(m, BLU)
    for i in range(8):                                                    # ゆかの 市松もよう
        for j in range(5): (i + j) % 2 and m.poly('clean', [(-3.1 + i * .77, -2.4 + j * .95, .165), (-2.33 + i * .77, -2.4 + j * .95, .165), (-2.33 + i * .77, -1.45 + j * .95, .165), (-3.1 + i * .77, -1.45 + j * .95, .165)], None, (.24, .26, .28))
    for x in (-1.35, 1.35):                                               # 鏡と 台と いす
        m.box('gloss', 1.5, .08, 1.3, x, D / 2 - .22, 1.95, tint=STL, seg=99); m.poly('glass2', [(x - .68, D / 2 - .27, 1.37), (x + .68, D / 2 - .27, 1.37), (x + .68, D / 2 - .27, 2.53), (x - .68, D / 2 - .27, 2.53)], None, (.72, .82, .86)); m.box('clean', 1.7, .42, .07, x, D / 2 - .38, 1.02, tint=WHT, seg=99); [m.cyl('gloss', .04, .2, x - .5 + i * .14, D / 2 - .4, 1.15, 8, tint=c) for i, c in enumerate((BLU, GRN, RED_, YEL))]; m.box('glowbox', 1.4, .1, .12, x, D / 2 - .26, 2.68, tint=(1, .97, .88), seg=99)
    m.box('cloth', 2.2, .5, .1, 0, -1.9 if 0 else 2.05, .48, tint=RED_, seg=99) if 0 else None
    for s in (-1, 1): m.cyl('clean', .02, 0.01, 0, 0, -5, 4) if 0 else None
    return m
def chair():
    """床屋の いす（前＝-y）"""
    m = Model('d_chair'); m.lathe('tin', [(.36, 0), (.36, .05), (.1, .09), (.08, .42)], 18, tint=STL); m.box('cloth', .62, .6, .14, 0, 0, .52, tint=(.50, .12, .12), seg=99); m.box('cloth', .6, .13, .78, 0, .33, .95, -.16, 0, 0, tint=(.50, .12, .12), seg=99); m.box('cloth', .3, .12, .2, 0, .42, 1.42, -.16, 0, 0, tint=(.50, .12, .12), seg=99); [m.box('tin', .09, .56, .05, s * .37, 0, .76, tint=STL, seg=99) for s in (-1, 1)]; [m.tube('tin', [(s * .37, .2, .5), (s * .37, .2, .76)], [.025, .025], 6, STL) for s in (-1, 1)]; m.box('tin', .44, .26, .04, 0, -.52, .22, tint=STL, seg=99); [m.tube('tin', [(s * .16, -.28, .46), (s * .16, -.5, .22)], [.02, .02], 5, STL) for s in (-1, 1)]; return m
def tv_(m, x, y, z, s, c, g):
    m.box('wood', s, s * .6, s * .8, x, y, z + s * .4, tint=c, seg=.6); m.box('glow', s * .62, .03, s * .5, x - s * .1, y - s * .31, z + s * .43, tint=g, seg=99); [m.cyl('tin', s * .045, .04, x + s * .36, y - s * .31, z + s * k, 8, tint=STL, rx=PI / 2) for k in (.58, .4)]; [m.tube('tin', [(x, y, z + s * .8), (x + s * .3 * q, y, z + s * 1.25)], [.008, .008], 4, STL) for q in (-1, 1)]; [m.tube('wood', [(x + a * s * .4, y + b * s * .2, z), (x + a * s * .44, y + b * s * .24, z - .1)], [.02, .015], 5, WD2) for a in (-1, 1) for b in (-1, 1)]
def denki():
    m = Model('d_denki'); shell(m, (.80, .74, .62), WD); board_(m, (.16, .32, .52)); hisashi(m, YEL, (.96, .92, .80)); r = np.random.default_rng(4)
    for z in (.5, 1.35, 2.2): m.box('wood', W - .7, .8, .07, 0, 1.9, z, tint=WD, seg=1)
    for i in range(5): tv_(m, -2.3 + i * 1.15, 1.85, 1.49, .72, tn(WD, .9 + .1 * (i % 3)), ((.55, .80, 1), (1, .72, .50), (.62, 1, .72), (.9, .6, 1), (.6, .7, .8))[i])
    for i in range(4): x = -2.2 + i * 1.4; m.cyl('gloss', .17, .04, x, 1.8, .58, 12, tint=(GRN, BLU, CRM, RED_)[i]); m.tube('gloss', [(x, 1.85, .56), (x, 1.85, .86)], [.03, .03], 6, WHT); m.lathe('tin', [(.0, 0), (.02, 0)], 6, tint=STL); [m.box('gloss', .05, .012, .17, x + .09 * math.cos(a), 1.72, .98 + .09 * math.sin(a), 0, a, 0, tint=(.6, .8, .9), seg=99) for a in (0, 1.57, 3.14, 4.71)]; m.push(x, 1.69, .98, rx=PI / 2); [m.tube('tin', [(R * math.cos(a), R * math.sin(a), 0) for a in np.arange(13) / 12 * 2 * PI], [.008] * 13, 4, STL) for R in (.21, .12)]; m.pop()
    for i in range(6): m.box('clean', .5, .46, .4, -2.4 + i * .95, 1.85, 2.44, tint=(CRM, WHT, (.8, .62, .44))[i % 3], seg=99)
    for s in (-1, 1): m.box('wood', 1.7, 1.2, .74, s * 2.1, -1.5, .5, tint=WD, seg=1); tv_(m, s * 2.1, -1.5, .97, .95, tn(WD, .8), (.5, .75, 1) if s > 0 else (1, .6, .4))
    return m
def meshi():
    m = Model('d_meshi'); shell(m, (.70, .58, .42), WD2, inner=(.52, .40, .28)); board_(m, WD2); m.box('wood', 4.6, .6, .08, -.7, -.5, 1.05, tint=(.62, .44, .28), seg=1); m.box('wood', 4.4, .4, .95, -.7, -.45, .56, tint=WD, seg=1); [m.cyl('wood', .2, .06, -2.4 + i * 1.1, -1.25, .6, 12, tint=RED_) for i in range(4)]; [m.cyl('wood', .05, .5, -2.4 + i * 1.1, -1.25, .33, 6, tint=WD2) for i in range(4)]
    for i in range(5): a, b = -2.9 + i * 1.16, -2.9 + (i + .94) * 1.16; c = (.13, .15, .30); [m.poly('cloth', P, None, c) for P in ([(a, -D / 2 - .05, 2.1), (b, -D / 2 - .05, 2.1), (b, -D / 2 - .02, 2.95), (a, -D / 2 - .02, 2.95)], [(b, -D / 2 - .04, 2.1), (a, -D / 2 - .04, 2.1), (a, -D / 2 - .01, 2.95), (b, -D / 2 - .01, 2.95)])]
    m.box('wood', W - .6, .5, .06, 0, 2.1, 1.7, tint=WD, seg=1); r = np.random.default_rng(2); [m.cyl('gloss', .06, .28, -2.6 + i * .3, 2.1, 1.87, 8, tint=((.24, .40, .26), (.42, .26, .14), (.8, .8, .76))[int(r.integers(3))]) for i in range(18)]
    m.cyl('tin', .34, .4, 1.6, 1.0, 1.1, 16, tint=STL); m.box('clean', 1.4, .9, .9, 1.5, 1.0, .6, tint=STL, seg=99); [m.box('clean', .34, .02, .62, -2.7 + i * .5, 2.35, 2.35, tint=(.95, .90, .74), seg=99) for i in range(11)]; return m
def shashin():
    m = Model('d_shashin'); shell(m, (.60, .68, .62), (.34, .28, .24), inner=(.50, .30, .30)); board_(m, (.94, .92, .86)); m.box('wood', W - .5, .1, .9, 0, -D / 2 + .3, .6, tint=WD2, seg=1); m.box('cloth', 2.6, .06, 2.5, 1.4, D / 2 - .25, 1.45, tint=(.42, .46, .58), seg=99)
    for i, (x, w) in enumerate(((-2.4, .8), (-1.35, .9), (-.2, 1.0))):    # ショーウインドーの 顔の ない 写真
        m.box('wood', w, .06, 1.2, x, -D / 2 + .24, 1.72, tint=(.66, .52, .26), seg=.5); m.poly('vc', [(x - w / 2 + .07, -D / 2 + .2, 1.19), (x + w / 2 - .07, -D / 2 + .2, 1.19), (x + w / 2 - .07, -D / 2 + .2, 2.25), (x - w / 2 + .07, -D / 2 + .2, 2.25)], None, ((.50, .56, .62), (.62, .54, .46), (.44, .52, .46))[i]); m.ball('vc', .17, x, -D / 2 + .19, 1.85, 12, (.92, .76, .62), sy=.15, sz=1.2); m.ball('vc', .19, x, -D / 2 + .2, 1.95, 12, (.12, .10, .10), sy=.1, sz=.95); m.ball('vc', .32, x, -D / 2 + .2, 1.38, 12, ((.2, .22, .3), (.66, .2, .24), (.9, .9, .88))[i], sy=.1, sz=.75)
    m.push(1.5, -.3, 0); [m.tube('wood', [(0, 0, 1.25), (.42 * math.cos(a), .42 * math.sin(a), .16)], [.025, .03], 6, WD) for a in (.5, 2.6, 4.7)]; m.box('wood', .42, .5, .4, 0, 0, 1.45, tint=WD2, seg=.5); m.cyl('tin', .11, .16, 0, .32, 1.45, 14, tint=(.8, .68, .3), rx=PI / 2); m.cyl('glass2', .09, .02, 0, .41, 1.45, 12, tint=(.2, .3, .4), rx=PI / 2); m.pop(); return m
def makura():
    m = Model('d_makura'); shell(m, (.82, .70, .66), WD, inner=(.74, .62, .56)); board_(m, (.88, .78, .80)); hisashi(m, (.80, .52, .58)); r = np.random.default_rng(7); P = ((.94, .92, .88), (.80, .62, .68), (.58, .68, .80), (.84, .78, .56), (.62, .76, .62))
    for z in (.45, 1.2, 1.95): m.box('wood', W - .7, .8, .07, 0, 1.9, z, tint=WD, seg=1); [m.ball('cloth', .3, -2.5 + i * .72, 1.85, z + .17 + .2 * j, 10, P[int(r.integers(5))], sx=1.05, sy=.8, sz=.38) for i in range(8) for j in range(2)]
    for s in (-1, 1): m.box('wood', 1.6, 1.1, .55, s * 2.1, -1.5, .42, tint=WD, seg=1); [m.ball('cloth', .34, s * 2.1 - .4 + (i % 2) * .8, -1.7 + (i // 2) * .5, .8 + .12 * (i // 4), 10, P[int(r.integers(5))], sx=1.1, sy=.8, sz=.4) for i in range(6)]
    return m
def shut():
    """シャッターの しまった 店"""
    m = Model('d_shut'); shell(m, (.66, .62, .56), (.38, .30, .24)); board_(m, (.54, .50, .44)); n = 22
    for i in range(n): z0, z1 = .16 + i * 2.76 / n, .16 + (i + 1) * 2.76 / n; m.poly('tin', [(-W / 2 + .2, -D / 2 + .1, z0), (W / 2 - .2, -D / 2 + .1, z0), (W / 2 - .2, -D / 2 + .04, z1 - .02), (-W / 2 + .2, -D / 2 + .04, z1 - .02)], [(0, 0), (2, 0), (2, .1), (0, .1)], tn((.56, .62, .62), .9 + .1 * (i % 2)))
    return m
def tsurara():
    """鍾乳石（上から たれる。つけ根が 原点）"""
    m = Model('d_tsurara'); r = np.random.default_rng(1); C = (.50, .46, .44)
    for x, y, h, w in ((0, 0, 5.2, .9), (1.1, .4, 3.2, .6), (-.9, .7, 2.6, .55), (.2, -1.0, 3.9, .6), (-.8, -.6, 1.6, .4)): P = [(w * 1.3, .5), (w * .85, -.3)] + [(w * (1 - t) ** 1.25 * (.72 + .12 * math.sin(t * 17 + x)), -h * t) for t in np.linspace(.1, .97, 9)] + [(0, -h)]; m.push(x, y, 0); m.lathe('stone', P[::-1], 9, tint=C); m.pop()
    return m
def iwa():
    """石筍（下から はえる）"""
    m = Model('d_iwa'); C = (.44, .41, .40)
    for x, y, h, w in ((0, 0, 2.6, .8), (.9, .5, 1.5, .6), (-.8, .4, 1.1, .55), (.1, -.8, .9, .5)): m.push(x, y, 0); m.lathe('stone', [(w * 1.3, -.3)] + [(w * (1 - t) ** .8 * (.8 + .12 * math.sin(t * 13 + x)), h * t) for t in np.linspace(.05, .97, 8)] + [(0, h)], 9, tint=C); m.pop()
    return m
def kinoko():
    m = Model('d_kinoko'); [(m.tube('vc', [(x, y, 0), (x + b * .3, y, h * .6), (x + b, y, h)], [.05 * h + .02, .04 * h + .015, .035 * h + .01], 7, (.80, .88, .84)), m.push(x + b, y, h), m.lathe('glow', [(0, .16 * h), (.14 * h, .13 * h), (.25 * h, .04 * h), (.27 * h, -.03 * h), (.1 * h, -.01 * h), (0, 0)], 14, tint=c), m.pop()) for x, y, h, b, c in ((0, 0, .95, .06, (.34, .92, .82)), (.28, .1, .55, .05, (.42, .80, 1)), (-.24, .14, .68, -.08, (.34, .92, .82)), (.1, -.25, .38, .02, (.62, .72, 1)), (-.12, -.2, .28, -.03, (.42, .80, 1)))]; return m
def bake():
    """ちょうちんおばけ：さけた 口と 大きな 目。まん中が 原点（高さ 1.5）"""
    m = Model('d_bake'); R = .52; z = lambda t: -.62 + 1.24 * t
    P = [(.3, -.66), (.32, -.60)] + [(R * (.62 + .38 * math.sin(PI * (t * .86 + .07))) + (.018 if i % 2 else 0), z(t)) for i, t in enumerate(np.linspace(0, 1, 19))] + [(.32, .62), (.3, .68)]; m.lathe('glowbox', P, 24, tint=(.98, .62, .34)); [m.lathe('gloss', [(.0, a), (.33, a), (.33, b), (.0, b)], 20, tint=DK) for a, b in ((-.78, -.66), (.66, .78))]; m.tube('gloss', [(-.26, 0, .74), (-.2, 0, .96), (0, 0, 1.02), (.2, 0, .96), (.26, 0, .74)], [.018] * 5, 6, DK)
    m.ball('gloss', .25, 0, -.42, .2, 18, WHT, sy=.5); m.ball('vc', .12, .01, -.525, .2, 12, DK, sy=.4); m.ball('glow', .035, .05, -.56, .26, 7, (1, 1, 1), sy=.4)
    Q = [(-.44, -.26, -.14), (-.3, -.43, -.22), (-.1, -.51, -.18), (.1, -.51, -.23), (.3, -.43, -.17), (.44, -.26, -.15)]; m.poly('vc', [(x, y - .012, zz + .02) for x, y, zz in Q] + [(x * .96, y - .012, zz - .22 + .1 * abs(x)) for x, y, zz in Q[::-1]], None, (.22, .03, .04))
    m.tube('cloth', [(0, -.46, -.3), (.01, -.66, -.34), (.02, -.78, -.52), (.0, -.76, -.74)], [.11, .12, .115, .07], 9, (.84, .24, .28)); return m
def tarai():
    m = Model('d_tarai'); n = 26; R = 1.55
    for i in range(n): a = (i + .5) / n * 2 * PI; m.box('wood', 2 * PI * R / n * .97, .07, .5, R * math.cos(a), R * math.sin(a), .25, 0, 0, a + PI / 2, tint=tn((.66, .50, .32), .88 + .24 * ((i * 5) % 4) / 4), seg=.4)
    [m.lathe('tin', [(R + .045, z), (R + .06, z + .03), (R + .045, z + .06)], 40, tint=(.74, .58, .28)) for z in (.09, .36)]; m.cyl('wood', R - .02, .05, 0, 0, .05, 32, tint=(.16, .18, .26)); return m
def poi():
    """ひとだま すくいの ポイ（まん中が 原点。もちては +y）"""
    m = Model('d_poi'); m.push(0, 0, 0); m.tube('gloss', [(.17 * math.cos(a), .17 * math.sin(a), 0) for a in np.arange(25) / 24 * 2 * PI], [.014] * 25, 6, (.30, .55, .85)); m.tube('gloss', [(0, .17, 0), (0, .46, .05)], [.016, .02], 6, (.30, .55, .85)); m.pop(); return m
def hone():
    """がいこつの 頭（人の 頭に かぶせる。まん中が 原点、はば .29）"""
    m = Model('d_hone'); C = (1.0, .97, .88); K = (.05, .04, .05); m.ball('bone', .15, 0, .022, .045, 20, C, sx=.96, sy=1.1, sz=.94); m.ball('bone', .112, 0, -.05, -.035, 16, C, sx=1.0, sy=.92, sz=.95)
    for s in (-1, 1): m.ball('vc', .042, s * .05, -.136, .012, 12, K, sx=1.05, sy=.5, sz=.98); m.ball('bone', .034, s * .088, -.1, -.045, 10, C, sy=1.1, sz=.7); m.tube('bone', [(s * .012, -.158, .05), (s * .052, -.15, .066), (s * .094, -.112, .045)], [.014, .016, .012], 8, C)
    m.poly('vc', [(-.021, -.1585, -.052), (.021, -.1585, -.052), (.003, -.166, -.012), (-.003, -.166, -.012)], None, K); m.ball('vc', .07, 0, -.085, -.098, 12, K, sx=1.0, sy=.92, sz=.42)
    for z, h in ((-.083, .024), (-.113, .022)): [m.box('bone', .0135, .016, h, .072 * math.sin(a), -.078 - .076 * math.cos(a), z, 0, 0, a, tint=(1, 1, .96), seg=99) for a in np.linspace(-1.05, 1.05, 9)]
    m.tube('bone', [(-.1, -.02, -.06), (-.088, -.07, -.115), (-.045, -.135, -.143), (0, -.15, -.147), (.045, -.135, -.143), (.088, -.07, -.115), (.1, -.02, -.06)], [.016, .022, .024, .027, .024, .022, .016], 9, C); return m
G = dict(hone=hone, tokoya=tokoya, denki=denki, meshi=meshi, shashin=shashin, makura=makura, shut=shut, chair=chair, tsurara=tsurara, iwa=iwa, kinoko=kinoko, bake=bake, tarai=tarai, poi=poi)
if __name__ == '__main__': build(G, 'models18.glb', ('w_',))
