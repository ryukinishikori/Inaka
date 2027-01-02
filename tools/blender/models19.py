"""雲の 上の 役場：庁舎・雲・元栓・発券機・とびおり台・かさ・虹の 巻きとり・調停の 机・わたあめ屋・ヤギの 係員・てるてる坊主の 課長 → assets/models19.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build
tn = lambda c, k: tuple(min(1, a * k) for a in c)
WHT, CRM, MINT, WD, WD2, GOLD, DK, STL, RED_, BLU = (.95, .95, .93), (.93, .89, .78), (.42, .62, .58), (.52, .36, .24), (.34, .23, .17), (.88, .68, .26), (.09, .09, .10), (.70, .72, .74), (.80, .22, .18), (.30, .48, .72)
def yakuba():
    """昔の 木の 役場（前＝-y）。1階は 窓口が 4つ ならんで いて、中に 係が 立てる"""
    m = Model('k_yakuba'); W, D, H1, H2 = 17.2, 6.4, 3.9, 7.2; f, b = -D / 2, D / 2
    m.box('concrete', W + .8, D + 1.0, .22, 0, -.1, .11, tint=(.86, .86, .88), seg=2); m.box('wood', W - .4, D - .3, .04, 0, 0, .24, tint=(.60, .46, .34), seg=1)
    m.box('plaster', W, .2, H1, 0, b - .1, H1 / 2, tint=CRM, seg=2); [m.box('plaster', .2, D, H1, s * (W / 2 - .1), 0, H1 / 2, tint=CRM, seg=2) for s in (-1, 1)]
    m.box('plaster', W, .2, 1.05 - .22, 0, f + .1, .64, tint=MINT, seg=1); m.box('plaster', W, .22, H1 - 2.72, 0, f + .1, (H1 + 2.72) / 2, tint=CRM, seg=2)
    for i in range(5): x = -8.5 + i * 4.25; m.box('clean', .34, .34, H1, x, f + .02, H1 / 2, tint=WHT, seg=99); m.box('clean', .46, .46, .16, x, f + .02, .3, tint=WHT, seg=99); m.box('clean', .48, .48, .14, x, f + .02, 2.72, tint=WHT, seg=99)
    for i in range(4):
        x = -6.375 + i * 4.25; m.box('wood', 3.9, .78, .08, x, f + .08, 1.1, tint=WD, seg=1); m.box('clean', 3.9, .05, .5, x, f + .02, 2.5, tint=(.86, .92, .94), seg=99); [m.box('wood', .05, .07, 1.3, x + a, f + .06, 2.0, tint=WD2, seg=1) for a in (-1.3, 1.3)]
        m.box('wood', 2.6, .5, 1.9, x, b - .5, 1.2, tint=WD, seg=.8); r = np.random.default_rng(i); [m.box('clean', .1, .34, .36 + .1 * float(r.random()), x - 1.15 + j * .115, b - .62, .78 + k * .62, tint=(WHT, BLU, RED_, GOLD, MINT)[int(r.integers(5))], seg=99, faces='xXyzZ') for j in range(21) for k in range(3)]
        m.cyl('glow', .22, .12, x, 0, H1 - .22, 12, tint=(1, .94, .8)); m.tube('tin', [(x, 0, H1), (x, 0, H1 - .16)], [.02, .02], 4, STL)
    m.box('wood', W - .1, D - .1, .1, 0, 0, H1, tint=(.88, .84, .74), seg=2)
    # 2階：まん中だけ 高い。時計の やぐら
    m.box('clean', W + .6, D + .6, .2, 0, 0, H1 + .1, tint=WHT, seg=99); m.box('plaster', W - .6, D - .5, H2 - H1 - .2, 0, 0, (H1 + H2) / 2 + .1, tint=CRM, seg=2.4, faces='xXyY')
    for i in range(8): x = -7.1 + i * 2.03; abs(x) > 1.6 and (m.box('clean', 1.15, .1, 1.75, x, f + .22, 5.6, tint=WHT, seg=99), m.box('glass', .95, .05, 1.55, x, f + .17, 5.6, tint=(.75, .88, .96), seg=99), m.box('clean', .05, .08, 1.55, x, f + .14, 5.6, tint=WHT, seg=99), m.box('clean', .95, .08, .05, x, f + .14, 5.75, tint=WHT, seg=99))
    w, d = W / 2 + .35, D / 2 + .3; P = [(-w, -d, H2), (w, -d, H2), (w - 2.6, 0, H2 + 1.9), (-w + 2.6, 0, H2 + 1.9)]; R = MINT
    m.poly('clean', P, [(0, 0), (8, 0), (7, 2), (1, 2)], R); m.poly('clean', [(-x, -y, z) for x, y, z in P], [(0, 0), (8, 0), (7, 2), (1, 2)], R); [m.poly('clean', [(s * w, -d * s, H2), (s * w, d * s, H2), (s * (w - 2.6), 0, H2 + 1.9)], [(0, 0), (3, 0), (1.5, 2)], R) for s in (1, -1)]; m.box('clean', W + .7, D + .6, .16, 0, 0, H2 - .04, tint=WHT, seg=99)
    m.box('plaster', 3.6, 2.6, 5.4, 0, f + .75, H1 + 2.7, tint=CRM, seg=2, faces='xXyY'); m.box('clean', 4.0, 3.0, .2, 0, f + .75, H1 + 5.4, tint=WHT, seg=99); m.lathe('clean', [(0, 2.3), (.25, 1.5), (1.2, .75), (2.5, 0)], 4, 0, f + .75, H1 + 5.5, 0, 0, PI / 4, tint=R); m.ball('gloss', .22, 0, f + .75, H1 + 7.9, 10, GOLD); m.tube('gloss', [(0, f + .75, H1 + 7.9), (0, f + .75, H1 + 9)], [.05, .02], 6, GOLD)
    y = f - .57; m.cyl('clean', 1.12, .1, 0, y, 7.75, 32, tint=GOLD, rx=PI / 2); m.cyl('glowbox', 1.0, .1, 0, y - .03, 7.75, 32, tint=(1, .98, .9), rx=PI / 2); [m.box('vc', .06, .03, .2, .82 * math.sin(a), y - .1, 7.75 + .82 * math.cos(a), 0, a, 0, tint=DK, seg=99) for a in np.arange(12) / 12 * 2 * PI]; m.box('vc', .09, .03, .52, .16, y - .11, 7.93, 0, .75, 0, tint=DK, seg=99); m.box('vc', .06, .03, .78, -.12, y - .12, 8.1, 0, -.32, 0, tint=DK, seg=99)
    m.box('clean', 2.2, .1, 1.3, 0, f - .57, 5.4, tint=WHT, seg=99); m.box('glass', 1.9, .1, 1.1, 0, f - .6, 5.4, tint=(.75, .88, .96), seg=99); return m
def kumo(n, B, tris=900): m = Model(n); blob(m, 'vc', B, lambda p, *a: tuple(min(1, c + .22 * min(1, max(0, .5 + p[2] * .8))) for c in (.76, .80, .90)), .22, tris, 1, .05, .8); return m
def kumoA(): return kumo('k_kumo', [(0, 0, .25, 1.5), (1.5, .3, .1, 1.1), (-1.6, -.1, .1, 1.2), (.6, -.9, .0, 1.1), (-.7, 1.0, .05, 1.15), (.3, .2, 1.0, 1.0), (-.8, .0, .8, .8), (2.5, .1, -.1, .7), (-2.6, .2, -.1, .75)])
def kumoB(): return kumo('k_moko', [(0, 0, .1, 1.0), (.9, .3, 0, .7), (-.9, -.2, 0, .75), (.2, -.7, -.05, .7), (-.3, .5, .35, .65)], tris=420)
def ita(): return kumo('k_ita', [(0, 0, 0, 1, 2.6, 2.1, .55), (1.3, .6, -.1, 1, 1.5, 1.2, .5), (-1.4, -.5, -.1, 1, 1.5, 1.3, .5), (.4, -1.2, -.1, 1, 1.4, 1.0, .45), (-.6, 1.2, -.12, 1, 1.4, 1.0, .45)], tris=700)
def motosen():
    """雨の 元栓（前＝-y）。ハンドルは べつ"""
    m = Model('k_motosen'); C = (.34, .52, .66); m.tube('gloss', [(-1.5, .2, -.6), (-1.5, .2, .9), (-1.25, .2, 1.25), (-.9, .2, 1.35), (.9, .2, 1.35), (1.25, .2, 1.25), (1.5, .2, .9), (1.5, .2, -.6)], [.27] * 8, 14, C)
    for x, z, r in ((-1.5, .35, 0), (1.5, .35, 0)): m.cyl('gloss', .4, .12, x, .2, z, 14, tint=tn(C, .7)); [m.cyl('tin', .035, .18, x + .33 * math.cos(a), .2 + .33 * math.sin(a), z, 6, tint=STL) for a in np.arange(6) * PI / 3]
    for x in (-.62, .62): m.cyl('gloss', .4, .12, x, .2, 1.35, 14, tint=tn(C, .7), ry=PI / 2)
    m.ball('gloss', .5, 0, .2, 1.35, 16, tn(C, .85)); m.cyl('tin', .09, .6, 0, -.3, 1.35, 10, tint=STL, rx=PI / 2); m.cyl('clean', .2, .08, .95, -.08, 1.66, 16, tint=WHT, rx=PI / 2); m.cyl('gloss', .23, .05, .95, -.05, 1.66, 16, tint=GOLD, rx=PI / 2); m.box('vc', .02, .02, .15, .99, -.13, 1.69, 0, .6, 0, tint=RED_, seg=99); return m
def wheel():
    m = Model('k_handle'); R = .56; m.tube('gloss', [(R * math.cos(a), 0, R * math.sin(a)) for a in np.arange(25) / 24 * 2 * PI], [.055] * 25, 8, RED_); [m.tube('gloss', [(0, 0, 0), (R * math.cos(a), 0, R * math.sin(a))], [.05, .04], 6, RED_) for a in np.arange(5) / 5 * 2 * PI]; m.cyl('gloss', .13, .14, 0, 0, 0, 12, tint=tn(RED_, .8), rx=PI / 2); return m
def hakken():
    """番号札の 発券機"""
    m = Model('k_hakken'); m.box('gloss', .5, .42, 1.1, 0, 0, .55, tint=(.86, .88, .9), seg=99); m.box('gloss', .5, .3, .4, 0, .02, 1.24, -.35, 0, 0, tint=BLU, seg=99); m.box('glow', .34, .02, .18, 0, -.19, 1.3, -.35, 0, 0, tint=(.5, 1, .7), seg=99); m.cyl('gloss', .07, .05, 0, -.235, .98, 12, tint=RED_, rx=PI / 2); m.box('clean', .16, .1, .01, 0, -.25, .8, .3, 0, 0, tint=WHT, seg=99); m.tube('clean', [(0, -.28, .79), (.04, -.34, .6), (-.05, -.32, .35), (.06, -.38, .12), (.3, -.5, .02), (.6, -.4, .02), (.9, -.62, .02)], [.05] * 7, 4, WHT); return m
def dai():
    """とびおり台（-y へ つき出す）"""
    m = Model('k_dai'); [m.box('clean', .1, .1, 1.5, s * .55, y, .75, tint=WHT, seg=99) for s in (-1, 1) for y in (1.2, .1)]; m.box('clean', 1.1, 4.6, .1, 0, -.9, .62, tint=(.36, .62, .80), seg=99); [m.tube('tin', [(s * .55, 1.3, 1.5), (s * .55, -.2, 1.5)], [.035, .035], 6, STL) for s in (-1, 1)]; [m.box('wood', 1.1, .3, .07, 0, 1.45 + i * .3, .48 - i * .18, tint=WD, seg=1) for i in range(3)]; [m.box('vc', 1.1, .16, .01, 0, -3.1 + i * .4, .675, tint=(GOLD if i % 2 else DK), seg=99) for i in range(3)]; return m
def kasa():
    """ビニールがさ（手もとが 原点）"""
    m = Model('k_kasa'); m.tube('tin', [(0, 0, .05), (0, 0, 1.0)], [.01, .009], 6, STL); m.tube('gloss', [(0, 0, .12), (0, 0, -.06), (0, -.03, -.1), (0, -.08, -.09), (0, -.1, -.04)], [.018] * 5, 7, (.2, .2, .22)); n = 8; R = .74
    for i in range(n):
        a, b = i / n * 2 * PI, (i + 1) / n * 2 * PI; L = [(0, 1.0), (.3, .95), (.56, .84), (.74, .68)]
        for (r0, z0), (r1, z1) in zip(L, L[1:]): P = [(r0 * math.cos(a), r0 * math.sin(a), z0), (r1 * math.cos(a), r1 * math.sin(a), z1), (r1 * math.cos(b), r1 * math.sin(b), z1), (r0 * math.cos(b), r0 * math.sin(b), z0)]; P = P[1:] if r0 == 0 else P; c = (RED_, WHT)[i % 2]; m.poly('cloth', P, None, c); m.poly('cloth', P[::-1], None, tn(c, .8))
        m.tube('tin', [(r * math.cos(a), r * math.sin(a), z - .012) for r, z in L], [.005] * 4, 4, STL)
    m.cyl('tin', .012, .1, 0, 0, 1.04, 6, tint=STL); return m
def maki():
    """虹の 巻きとり（前＝-y）。まわる ドラムは べつ"""
    m = Model('k_maki'); [m.box('wood', .14, 1.5, .14, s * 1.05, 0, .07, tint=WD, seg=1) for s in (-1, 1)]; [m.tube('wood', [(s * 1.05, q * .6, .1), (s * 1.05, 0, 1.2)], [.07, .06], 6, WD) for s in (-1, 1) for q in (-1, 1)]; return m
def drum():
    m = Model('k_drum'); C = [(.86, .22, .20), (.93, .54, .18), (.95, .84, .28), (.35, .70, .34), (.28, .60, .84), (.24, .34, .72), (.56, .32, .68)]; [m.cyl('cloth', .62, .24, -.72 + i * .24, 0, 0, 20, tint=c, ry=PI / 2) for i, c in enumerate(C)]; [m.cyl('wood', .78, .06, s * .88, 0, 0, 20, tint=WD, ry=PI / 2) for s in (-1, 1)]; m.tube('tin', [(-1.15, 0, 0), (1.15, 0, 0), (1.3, 0, 0), (1.3, 0, .34), (1.5, 0, .34)], [.03] * 5, 6, STL); return m
def tsukue():
    m = Model('k_tsukue'); m.cyl('wood', .95, .06, 0, 0, .73, 24, tint=WD); m.lathe('wood', [(.42, 0), (.4, .04), (.09, .1), (.07, .7)], 12, tint=WD2); m.box('clean', .3, .42, .012, -.3, .1, .768, 0, 0, .2, tint=WHT, seg=99); m.box('clean', .3, .42, .012, .35, -.1, .768, 0, 0, -.3, tint=WHT, seg=99); m.cyl('gloss', .05, .1, .05, .45, .81, 10, tint=(.35, .5, .42)); m.cyl('gloss', .05, .1, .1, -.5, .81, 10, tint=(.35, .5, .42)); m.cyl('gloss', .05, .03, -.05, -.05, .775, 12, tint=RED_); return m
def isu():
    m = Model('k_isu'); m.box('cloth', .44, .42, .07, 0, 0, .45, tint=(.34, .44, .58), seg=99); m.box('cloth', .44, .06, .36, 0, .22, .82, -.12, 0, 0, tint=(.34, .44, .58), seg=99); [m.tube('tin', [(s * .2, -.19, 0), (s * .2, -.19, .44), (s * .2, .2, .44), (s * .2, .27, 1.0)], [.015] * 4, 6, STL) for s in (-1, 1)]; [m.tube('tin', [(s * .2, .2, .44), (s * .2, .24, 0)], [.015] * 2, 6, STL) for s in (-1, 1)]; return m
def wata():
    """雲の わたあめ屋"""
    m = Model('k_wata'); m.box('clean', 2.2, .9, .9, 0, 0, .45, tint=(.92, .62, .66), seg=99); m.box('clean', 2.4, 1.1, .07, 0, 0, .93, tint=WHT, seg=99); [m.box('clean', .07, .07, 2.5, s * 1.1, q * .48, 1.25, tint=WHT, seg=99) for s in (-1, 1) for q in (-1, 1)]; n = 8
    for i in range(n): a, b = -1.35 + i * 2.7 / n, -1.35 + (i + 1) * 2.7 / n; c = (WHT, (.94, .55, .62))[i % 2]; [m.poly('cloth', P, None, tn(c, k)) for P, k in (([(a, -1.0, 2.25), (b, -1.0, 2.25), (b, 0, 2.75), (a, 0, 2.75)], 1), ([(b, -1.0, 2.24), (a, -1.0, 2.24), (a, 0, 2.74), (b, 0, 2.74)], .7), ([(b, .8, 2.3), (a, .8, 2.3), (a, 0, 2.75), (b, 0, 2.75)], 1), ([(a, .8, 2.29), (b, .8, 2.29), (b, 0, 2.74), (a, 0, 2.74)], .7), ([(a, -1.0, 2.25), ((a + b) / 2, -1.01, 2.02), (b, -1.0, 2.25)], 1))]
    m.lathe('tin', [(.0, .97), (.4, .97), (.46, 1.2), (.43, 1.2), (.36, 1.02), (0, 1.02)], 18, .4, 0, 0, tint=STL); [(m.tube('wood', [(x, -.25, .95), (x, -.3, 1.3)], [.012, .012], 5, CRM), m.ball('cloth', .17, x, -.31, 1.45, 10, c, sz=1.15)) for x, c in ((-.95, WHT), (-.6, (1, .84, .88)), (-.25, WHT))]; return m
def yagi():
    """窓口の ヤギ：シャツと ネクタイの 上半身。足もとが 原点（前＝-y）"""
    m = Model('k_yagi'); m.lathe('cloth', [(.25, 0), (.27, .5), (.3, .85), (.29, 1.1), (.2, 1.3), (.12, 1.36)], 16, tint=(.90, .92, .95), sy=.8); m.tube('cloth', [(0, .02, 1.2), (0, -.05, 1.45), (0, -.1, 1.62)], [.15, .13, .12], 12, WHT); m.poly('cloth', [(-.05, -.235, 1.25), (0, -.25, 1.29), (.05, -.235, 1.25), (.065, -.262, .86), (0, -.262, .78), (-.065, -.262, .86)], None, (.22, .36, .58))
    for s in (-1, 1): m.tube('cloth', [(s * .24, 0, 1.2), (s * .36, -.08, .98), (s * .24, -.42, .95)], [.09, .08, .065], 9, (.90, .92, .95)); m.tube('cloth', [(s * .24, -.42, .95), (s * .2, -.54, .95)], [.055, .05], 8, WHT); m.cyl('vc', .05, .07, s * .19, -.58, .95, 8, tint=(.25, .21, .20), rx=PI / 2); m.cyl('cloth', .088, .05, s * .335, -.1, 1.0, 10, tint=(.20, .22, .26), ry=.3)
    return m
def yagih():
    m = Model('k_yagih'); m.ball('cloth', .15, 0, -.02, .06, 14, WHT, sx=.9, sy=1.05, sz=1.05); m.tube('cloth', [(0, -.08, .05), (0, -.2, 0), (0, -.32, -.05)], [.125, .1, .08], 12, WHT); m.ball('cloth', .082, 0, -.33, -.05, 10, (.98, .88, .86), sz=.85); [m.ball('vc', .012, s * .03, -.405, -.03, 6, DK) for s in (-1, 1)]
    for s in (-1, 1): m.ball('gloss', .035, s * .105, -.13, .1, 10, (.94, .82, .42)); m.box('vc', .035, .012, .012, s * .118, -.158, .1, 0, 0, s * .6, tint=DK, seg=99); m.tube('cloth', [(s * .12, .02, .12), (s * .25, .04, .08), (s * .34, .0, .0)], [.045, .05, .015], 7, WHT); m.tube('bone', [(s * .06, .02, .18), (s * .09, .1, .32), (s * .13, .24, .36)], [.035, .025, .008], 7, (.80, .74, .62))
    m.tube('cloth', [(0, -.27, -.1), (0, -.28, -.2), (0, -.24, -.3)], [.045, .035, .008], 7, (.96, .96, .94)); return m
def teru():
    """天気課の 課長：てるてる坊主（足もとは うく。前＝-y）"""
    m = Model('k_teru'); m.lathe('cloth', [(.52, 0), (.44, .1), (.36, .45), (.24, .8), (.13, .94), (.11, 1.0)], 20, tint=WHT, jitter=.03); m.lathe('cloth', [(.40, .16), (.33, .46), (.1, .9)], 14, tint=tn(WHT, .6)); m.ball('cloth', .33, 0, 0, 1.28, 20, WHT); m.tube('cloth', [(.13 * math.cos(a), .13 * math.sin(a), .98) for a in np.arange(17) / 16 * 2 * PI], [.03] * 17, 7, BLU); [m.ball('vc', .032, s * .11, -.3, 1.32, 9, DK, sz=1.5) for s in (-1, 1)]; m.tube('vc', [(-.1, -.305, 1.2), (-.05, -.322, 1.165), (0, -.327, 1.155), (.05, -.322, 1.165), (.1, -.305, 1.2)], [.012] * 5, 6, DK); [m.ball('vc', .05, s * .2, -.255, 1.2, 9, (.97, .66, .64), sy=.3, sz=.7) for s in (-1, 1)]
    for s in (-1, 1): m.tube('tin', [(.075 * math.cos(a) + s * .11, -.33, 1.32 + .075 * math.sin(a)) for a in np.arange(17) / 16 * 2 * PI], [.008] * 17, 5, DK)
    m.tube('tin', [(-.035, -.335, 1.33), (.035, -.335, 1.33)], [.008, .008], 4, DK); m.poly('cloth', [(-.045, -.2, .95), (.045, -.2, .95), (.06, -.4, .55), (0, -.43, .46), (-.06, -.4, .55)], None, RED_); m.tube('tin', [(0, 0, 1.6), (0, 0, 1.72)], [.012, .012], 5, GOLD); return m
def namida():
    """小さな 天の川（2人の あいだを ながれる）"""
    m = Model('k_amano'); r = np.random.default_rng(3); [m.ball('glow', .03 + .05 * float(r.random()) ** 3, (x := -1.9 + 3.8 * float(r.random())), .28 * math.sin(x * 1.3) + .22 * float(r.normal()), .05 + .05 * float(r.random()), 5, ((.7, .85, 1), (1, .95, .8), (.9, .75, 1))[int(r.integers(3))]) for _ in range(90)]; return m
G = dict(yakuba=yakuba, kumoA=kumoA, kumoB=kumoB, ita=ita, motosen=motosen, handle=wheel, hakken=hakken, dai=dai, kasa=kasa, maki=maki, drum=drum, tsukue=tsukue, isu=isu, wata=wata, yagi=yagi, yagih=yagih, teru=teru, amano=namida)
if __name__ == '__main__': build(G, 'models19.glb', ('w_',))
