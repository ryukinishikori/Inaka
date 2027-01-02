"""海辺の町「日向浜」：海の家・パラソル・サーフボード・漁船・灯台・テトラポッド・堤防・松・たこつぼの 家 → assets/models15.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build, face, win, hip, wallbox
import models, models5
if 'tone_' not in globals(): tone_ = lambda c, k: tuple(min(1, a * k) for a in c)
IRN, STL, BLK2, RD, WHT, BLU, YEL = (.20, .21, .23), (.80, .84, .88), (.07, .07, .08), (.78, .14, .12), (.96, .95, .92), (.12, .36, .66), (.96, .76, .14)
SUN, OLD = (.66, .50, .34), (.52, .42, .32)
def ukiwa(m, x, y, z, r, a, b, ry=0, rx=0):                                # 浮き輪（しま もよう）
    m.push(x, y, z, rx, ry, 0); n = 16
    for i in range(n): t0, t1 = 2 * PI * i / n, 2 * PI * (i + 1) / n; m.tube('gloss', [(math.cos(t) * r, math.sin(t) * r, 0) for t in np.linspace(t0, t1, 3)], r * .3, 7, a if i % 4 < 2 else b)
    m.pop()
def umi():
    """海の家。正面 -y。床の 高さ .45。うけつけ（奥）と 座しき"""
    m = Model('h_umi'); W, D, H = 11, 7, 2.75
    m.box('boards', W, D, .1, 0, 0, .40, tint=SUN, seg=2)
    for x in np.linspace(-W / 2 + .2, W / 2 - .2, 6): [m.box('wood', .14, .14, .4, x, y, .18, tint=OLD, seg=9) for y in (-D / 2 + .2, D / 2 - .2)]
    m.box('wood', W, .1, .22, 0, -D / 2, .34, tint=OLD, seg=3); [m.box('boards', 2.4, .42, .07, 0, -D / 2 - .25 - i * .38, .30 - i * .13, tint=SUN, seg=2) for i in range(2)]
    for x in np.linspace(-W / 2 + .12, W / 2 - .12, 5):
        for y in (-D / 2 + .12, 0, D / 2 - .12): m.box('wood', .13, .13, H + (.5 if y == 0 else 0), x, y, .45 + (H + (.5 if y == 0 else 0)) / 2, tint=OLD, seg=3)
    m.box('boards', W, .08, H, 0, D / 2 - .05, .45 + H / 2, tint=(.70, .62, .50), seg=2.2)                          # 奥の かべ
    for s in (-1, 1): m.box('boards', .08, D * .46, H, s * (W / 2 - .05), D * .25, .45 + H / 2, tint=(.66, .58, .46), seg=2.2); m.box('straw', .03, D * .46, 1.5, s * (W / 2 + .02), -D * .24, 2.35, tint=(.80, .68, .42), seg=9)
    for s in (-1, 1):                                                       # 屋根：よしずと トタン
        a = (-W / 2 - .5, s * (D / 2 + .8), 3.0); b = (W / 2 + .5, s * (D / 2 + .8), 3.0); c = (W / 2 + .5, 0, 4.15); d = (-W / 2 - .5, 0, 4.15); m.quad('tin', *((a, b, c, d) if s < 0 else (b, a, d, c)), (.52, .70, .74) if s < 0 else (.60, .66, .66), seg=2); u = lambda p: (p[0], p[1], p[2] - .09); m.quad('straw', *((u(b), u(a), u(d), u(c)) if s < 0 else (u(a), u(b), u(c), u(d))), (.70, .58, .36), seg=2)
    m.tube('tin', [(-W / 2 - .5, 0, 4.17), (W / 2 + .5, 0, 4.17)], .1, 6, (.5, .66, .7))
    for x in np.arange(-W / 2 - .3, W / 2 + .3, .55): m.box('wood', .05, .05, .05, x, -D / 2 - .78, 2.97, tint=OLD, seg=9)
    m.box('boards', 6.6, .1, 1.05, 0, -D / 2 - .72, 3.62, tint=(.95, .90, .78), seg=2); m.box('vc', 6.8, .08, .08, 0, -D / 2 - .72, 4.17, tint=RD, seg=9); m.box('vc', 6.8, .08, .08, 0, -D / 2 - .72, 3.07, tint=RD, seg=9)   # かんばん（文字は あとで）
    for i in range(10): x = -W / 2 + .6 + i * (W - 1.2) / 9; m.lathe('glowbox', [(.05, -.17), (.1, -.13), (.125, -.05), (.125, .05), (.1, .13), (.05, .17)], 10, x, -D / 2 - .62, 2.72, tint=(1, .55, .38) if i % 2 else (1, .93, .80)); [m.cyl('vc', .055, .03, x, -D / 2 - .62, 2.72 + s * .18, 8, tint=BLK2) for s in (-1, 1)]
    m.tube('vc', [(-W / 2, -D / 2 - .62, 2.94), (0, -D / 2 - .62, 2.89), (W / 2, -D / 2 - .62, 2.94)], .012, 4, BLK2)
    # うけつけ
    m.box('boards', 4.6, .7, .95, -2.6, 1.9, .93, tint=(.74, .58, .40), seg=2).box('vc', 4.8, .84, .06, -2.6, 1.86, 1.43, tint=(.86, .84, .78), seg=9)
    m.box('chrome', .7, .5, .36, -4.2, 1.9, 1.64, tint=(.75, .78, .8), seg=9); m.cyl('vc', .2, .3, -3.3, 1.9, 1.62, 12, tint=(.25, .55, .75)); m.cyl('chrome', .05, .34, -3.3, 1.9, 1.9, 8)   # 鉄板・かき氷機
    for i, c in enumerate(((.9, .15, .15), (.2, .7, .3), (.95, .8, .15), (.2, .45, .9))): m.lathe('gloss', [(.05, 0), (.05, .2), (.02, .26), (.02, .31), (0, .31)], 9, -2.7 + i * .17, 1.95, 1.46, tint=c)
    for i in range(3): m.lathe('gloss', [(.06, 0), (.09, .09), (.085, .1), (.05, .01)], 10, -1.7 + i * .25, 1.9, 1.46, tint=(.75, .9, .96))
    m.box('gloss', 1.1, .8, .9, -.4 + .9, 2.6, .9, tint=(.82, .9, .95), seg=9); m.box('glass2', 1.0, .7, .03, .5, 2.55, 1.37, tint=(.6, .75, .8), seg=9)     # アイス
    for j in range(2): m.box('boards', 4.6, .3, .04, -2.6, D / 2 - .3, 1.95 + j * .5, tint=SUN, seg=2)
    for i in range(16): c = ((.95, .25, .2), (.95, .8, .2), (.3, .6, .9), (.35, .7, .35))[i % 4]; m.lathe('gloss', [(.06, 0), (.06, .2), (.025, .27), (0, .29)], 8, -4.6 + i * .265, D / 2 - .3, 1.97 + (i % 2) * .5, tint=c)
    # 座しき：ござと ちゃぶ台
    m.box('straw', 4.9, 5.2, .03, 2.75, .2, .47, tint=(.74, .72, .46), seg=9); [m.box('vc', 4.9, .09, .035, 2.75, .2 + s * 2.56, .471, tint=(.2, .34, .26), seg=9) for s in (-1, 1)]
    for x, y in ((1.7, -1.1), (3.9, -1.1), (2.8, 1.3)):
        m.box('wood', 1.15, .75, .05, x, y, .80, tint=(.66, .42, .24), seg=2); [m.box('wood', .06, .06, .32, x + a * .48, y + b * .3, .63, tint=(.5, .32, .2), seg=9) for a in (-1, 1) for b in (-1, 1)]
        for s in (-1, 1): m.box('cloth', .5, .5, .07, x, y + s * .68, .52, tint=((.72, .22, .2), (.2, .34, .58))[s > 0], seg=9)
    m.lathe('gloss', [(0, 0), (.09, .0), (.15, .1), (.14, .11), (.06, .02)], 12, 1.7, -1.1, .83, tint=(.9, .95, .97)); m.ball('gloss', .11, 1.7, -1.1, .97, 9, (.98, .55, .6)); m.lathe('gloss', [(.035, 0), (.035, .14), (.015, .2), (0, .21)], 8, 4.1, -1.0, .83, tint=(.55, .85, .8))
    for i, (x, c) in enumerate(((-4.9, RD), (-4.1, BLU), (-3.3, YEL))): ukiwa(m, x, D / 2 - .22, 3.05, .3, c, WHT, 0, PI / 2)
    for i, (x, c, d) in enumerate(((4.9, (.95, .5, .2), WHT), (4.2, (.2, .65, .6), WHT))): ukiwa(m, x, D / 2 - .22, 2.3, .36, c, d, 0, PI / 2)
    m.box('gloss', .5, .45, 1.1, -5.05, -2.9, 1.0, tint=(.86, .2, .18), seg=9)                                   # 赤い 冷水機
    return m
def para():
    o = []
    for k, (a, b) in enumerate((((.90, .16, .14), WHT), ((.10, .42, .74), WHT), ((.98, .74, .10), (.98, .50, .12)))):
        m = Model(f'h_para{k + 1}'); m.push(0, 0, 0, .16, .08, 0); m.cyl('chrome', .022, 2.5, 0, 0, 1.15, 8, tint=(.9, .9, .9)); n = 16
        for i in range(n):
            t0, t1 = 2 * PI * i / n, 2 * PI * (i + 1) / n; c = a if i % 2 else b; P = [(0, 2.45), (.55, 2.33), (1.05, 2.08), (1.35, 1.82), (1.36, 1.68)]
            for (r0, z0), (r1, z1) in zip(P, P[1:]):
                q = [(math.cos(t0) * r0, math.sin(t0) * r0, z0), (math.cos(t0) * r1, math.sin(t0) * r1, z1), (math.cos(t1) * r1, math.sin(t1) * r1, z1), (math.cos(t1) * r0, math.sin(t1) * r0, z0)]; m.poly('cloth', q if r0 > 0 else q[1:] , None, c)
            m.tube('chrome', [(0, 0, 2.4), (math.cos(t0) * 1.3, math.sin(t0) * 1.3, 1.84)], .006, 3, (.8, .8, .8)) if i % 2 == 0 else None
        m.ball('gloss', .05, 0, 0, 2.49, 8, a); m.pop(); m.box('cloth', 1.3, 2.0, .025, .9, -.3, .02, 0, 0, .15, tint=tone_(a, .9), seg=9); m.box('cloth', 1.3, .22, .03, .9 + .1, -.95, .022, 0, 0, .15, tint=b, seg=9); o.append(m)
    return o
def board():
    o = []
    for k, (a, b) in enumerate((((.98, .97, .93), (.16, .52, .76)), ((.98, .82, .24), (.86, .26, .16)), ((.45, .82, .78), WHT))):
        m = Model(f'h_board{k + 1}'); n = 22; S = lambda t: .27 * (math.sin(PI * min(1, t * .97 + .03) ** .82)) ** .62; zc = lambda t: .16 * max(0, (t - .72) / .28) ** 2 + .04 * max(0, (.15 - t) / .15) ** 2
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n; y0, y1 = 1.15 - t0 * 2.3, 1.15 - t1 * 2.3; w0, w1 = S(t0), S(t1)
            for s in (-1, 1):
                for j in range(4):
                    u0, u1 = j / 4, (j + 1) / 4; f = lambda w, u, zz: (s * w * u, None, zz + .035 * (1 - u ** 3)); g = lambda w, u, zz: (s * w * u, None, zz - .03 * (1 - u ** 3)); c = b if (j == 0 and abs(t0 - .5) < .5) or .30 < t0 < .36 or .66 < t0 < .69 else a
                    for h, flip, cc in ((f, 0, c), (g, 1, tone_(a, .8))):
                        q = [(*[h(w0, u0, zc(t0))[0], y0], h(w0, u0, zc(t0))[2]), (*[h(w0, u1, zc(t0))[0], y0], h(w0, u1, zc(t0))[2]), (*[h(w1, u1, zc(t1))[0], y1], h(w1, u1, zc(t1))[2]), (*[h(w1, u0, zc(t1))[0], y1], h(w1, u0, zc(t1))[2])]; m.poly('gloss', q if (s < 0) ^ flip else q[::-1], None, cc)
        for x in (-.13, 0, .13): q = [(x, .95 - abs(x) * 2, -.02), (x, .72 - abs(x) * 2, -.02), (x, .98 - abs(x) * 2, -.2)]; m.poly('gloss', q, None, BLK2).poly('gloss', q[::-1], None, BLK2)
        o.append(m)
    return o
def gyosen():
    """漁船。舳先 -y。水面が z=0"""
    m = Model('h_gyosen'); L = 9; n = 18; half = lambda t: 1.35 * (1 - max(0, (t - .55) / .45) ** 2.2) * (.86 + .14 * min(1, t / .2)); zt = lambda t: .95 + .75 * max(0, (t - .4) / .6) ** 2; yy = lambda t: L / 2 - t * L
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        for s in (-1, 1):
            R = lambda t: [(s * half(t) * .05, yy(t) + .6 * max(0, t - .8), -.55), (s * half(t) * .72, yy(t), -.3), (s * half(t) * .96, yy(t), .18), (s * half(t), yy(t) - .25 * max(0, t - .7), zt(t) - .16), (s * half(t) * 1.04, yy(t) - .3 * max(0, t - .7), zt(t))]; a, b = R(t0), R(t1)
            for j in range(4): q = [a[j], b[j], b[j + 1], a[j + 1]]; m.poly('gloss', q if s < 0 else q[::-1], None, ((.55, .12, .10), (.16, .34, .60), WHT, (.16, .34, .60))[j])
            i0, i1 = [(s * half(t) * .94, yy(t), zt(t)) for t in (t0, t1)]; w = [a[4], b[4], i1, i0]; m.poly('vc', w if s < 0 else w[::-1], None, (.3, .46, .66)); f0, f1 = [(s * half(t) * .94, yy(t), .42) for t in (t0, t1)]; w = [i0, i1, f1, f0]; m.poly('vc', w if s < 0 else w[::-1], None, (.80, .82, .80)); w = [f0, f1, (0, yy(t1), .42), (0, yy(t0), .42)]; m.poly('boards', w if s < 0 else w[::-1], None, (.66, .62, .54))
    q = [(-half(0) * .05, L / 2, -.55), (half(0) * .05, L / 2, -.55), (half(0) * 1.04, L / 2, zt(0)), (-half(0) * 1.04, L / 2, zt(0))]; m.poly('gloss', q[::-1], None, WHT)
    m.box('gloss', 1.7, 2.3, 1.7, 0, .9, 1.27, tint=WHT, seg=9); m.box('gloss', 1.95, 2.7, .1, 0, .85, 2.17, tint=(.16, .34, .6), seg=9); [m.box('glass', 1.4, .04, .62, 0, .9 + s * 1.16, 1.68, tint=(.35, .45, .5), seg=9) for s in (-1, 1)]; [m.box('glass', .04, 1.7, .58, s * .86, .9, 1.68, tint=(.35, .45, .5), seg=9) for s in (-1, 1)]
    m.cyl('vc', .05, 2.4, 0, 1.9, 3.2, 7, tint=WHT); m.tube('vc', [(0, 1.9, 4.2), (0, -3.6, 2.4)], .012, 4, BLK2); m.tube('vc', [(0, 1.9, 4.2), (0, 4.2, 1.2)], .012, 4, BLK2)
    for i in range(6): y = 1.3 - i * .78; z = 4.0 - i * .255; m.ball('glowbox', .12, 0, y, z, 9, (1, .96, .8), sz=1.3); m.cyl('vc', .05, .08, 0, y, z + .17, 7, tint=BLK2)     # 集魚灯
    for s in (-1, 1): [m.push(s * 1.44, y, .55, 0, PI / 2, 0).cyl('vc', .26, .18, 0, 0, 0, 12, tint=BLK2).cyl('vc', .1, .2, 0, 0, 0, 8, tint=(.3, .3, .3)).pop() for y in (-1.6, .4, 2.4)]
    m.ball('straw', .6, .2, -2.3, .5, 10, (.20, .42, .38), sz=.5, jitter=.06); [m.ball('gloss', .13, .55 - i * .24, -2.2 + (i % 2) * .4, .8, 8, (.96, .5, .14) if i % 2 else (.96, .86, .3)) for i in range(5)]
    return m
def todai():
    m = Model('h_todai'); m.cyl('concrete', 2.3, .8, 0, 0, .4, 20, tint=(.9, .9, .88)); m.cyl('concrete', 1.9, .3, 0, 0, .95, 20, tint=(.95, .95, .93)); R0, R1, z0, z1 = 1.35, .95, 1.1, 9.2; n = 5
    for i in range(n): a, b = i / n, (i + 1) / n; m.lathe('plaster', [(R0 + (R1 - R0) * a, z0 + (z1 - z0) * a), (R0 + (R1 - R0) * b, z0 + (z1 - z0) * b)], 24, tint=RD if i % 2 else (1, 1, .98))
    m.lathe('concrete', [(.95, 9.2), (1.45, 9.45), (1.5, 9.5), (1.5, 9.62), (0, 9.62)], 24, tint=(.95, .95, .93)); m.cyl('glass2', .72, 1.3, 0, 0, 10.27, 12, tint=(.7, .85, .9)); m.ball('glowbox', .34, 0, 0, 10.25, 10, (1, .95, .75)); m.lathe('gloss', [(.9, 10.92), (.86, 11.02), (.5, 11.4), (.1, 11.62), (0, 11.62)], 20, tint=RD); m.ball('chrome', .1, 0, 0, 11.75, 8, STL); m.cyl('chrome', .02, .9, 0, 0, 12.1, 5, tint=STL)
    for i in range(12): a = 2 * PI * i / 12; m.cyl('vc', .02, .75, math.cos(a) * 1.42, math.sin(a) * 1.42, 9.98, 5, tint=WHT)
    for z in (10.0, 10.34): m.tube('vc', [(math.cos(t) * 1.42, math.sin(t) * 1.42, z) for t in np.linspace(0, 2 * PI, 25)], .018, 5, WHT)
    m.box('gloss', .85, .12, 1.8, 0, -1.34, 2.0, tint=(.16, .4, .52), seg=9); m.box('vc', 1.05, .1, 2.0, 0, -1.28, 2.06, tint=(.85, .85, .82), seg=9)
    for z, a in ((4.6, 0), (6.9, 2.2)): r = R0 + (R1 - R0) * (z - z0) / (z1 - z0); m.push(0, 0, 0, 0, 0, a).box('glass', .34, .1, .6, 0, -r + .01, z, tint=(.3, .4, .45), seg=9).pop()
    return m
def tetra():
    m = Model('h_tetra'); c = (.74, .74, .71)
    for d in ((0, 0, 1), (.943, 0, -.333), (-.471, .816, -.333), (-.471, -.816, -.333)): v = Vector(d); m.tube('concrete', [v * .02, v * .55, v * 1.1], [.46, .40, .32], 9, c); e = v * 1.1; t = v.to_track_quat('Z', 'Y').to_matrix(); m.poly('concrete', [t @ Vector((math.cos(2 * PI * i / 9) * .32, math.sin(2 * PI * i / 9) * .32, 0)) + e for i in range(9)], None, tone_(c, 1.05))
    return m
def teibo():
    """堤防 1区間 10m。海がわ -y。上の はば 1.6、高さ 1.5（下は 砂に うまる）"""
    m = Model('h_teibo'); P = [(-1.5, -.8), (-.9, 1.35), (-.85, 1.5), (.75, 1.5), (.8, 1.35), (.9, -.8)]
    for (a, z0), (b, z1) in zip(P, P[1:]): [m.quad('concrete', (x0, a, z0), (x0 + 2.5, a, z0), (x0 + 2.5, b, z1), (x0, b, z1), (.88, .88, .85), seg=2.5) for x0 in (-5, -2.5, 0, 2.5)]
    for s in (-1, 1): q = [(s * 5, a, z) for a, z in P]; m.poly('concrete', q if s < 0 else q[::-1], None, (.8, .8, .78))
    m.box('vc', .03, 1.64, .012, 5, -.05, 1.5, tint=(.42, .42, .40), seg=9); return m
def kaidan():
    m = Model('h_kaidan'); n = 8
    for i in range(n): z = 1.5 - i * .2; m.box('concrete', 3, .34, 1.9, 0, -.85 - i * .32, z - .95, tint=(.86, .86, .83), seg=2.5)
    for s in (-1, 1): m.tube('chrome', [(s * 1.4, -.8, 1.5), (s * 1.4, -.8, 2.35), (s * 1.4, -.85 - n * .32, .85), (s * 1.4, -.85 - n * .32, 0)], .03, 6, STL)
    return m
def matsu(name, seed):
    """海風で かたむいた 松"""
    R = models.R = np.random.default_rng(seed); m = Model(name); k = R.uniform(.8, 1.5); pts = [Vector((0, 0, -.4)), Vector((0, 0, .3)), Vector((.25 * k, .1, 1.7)), Vector((.9 * k, .25, 3.1)), Vector((1.3 * k, .1, 4.6)), Vector((2.1 * k, -.2, 5.9)), Vector((2.5 * k, -.1, 6.8))]; m.tube('bark', pts, [.34, .27, .22, .18, .13, .08, .04], 9, (.95, .74, .60))
    T = [(pts[6] + Vector((.1, 0, .2)), 1.3), (pts[5] + Vector((.9, .3, .1)), 1.25), (pts[5] + Vector((-1.0, -.5, .25)), 1.2), (pts[4] + Vector((1.5, -.9, .1)), 1.35), (pts[4] + Vector((-1.2, .9, .2)), 1.25), (pts[3] + Vector((1.5, 1.1, .5)), 1.1), (pts[3] + Vector((-1.5, -.6, .7)), 1.1)]
    for c, r in T:
        b = min(pts[2:], key=lambda p: (p - c).length); m.tube('bark', [b, b.lerp(c, .55) + Vector((0, 0, -.15)), c], [.08, .06, .03], 5, (.9, .7, .58))
        for i in range(30):
            a = i * 2.39996; q = math.sqrt((i + .5) / 30); p = c + Vector((math.cos(a) * r * q, math.sin(a) * r * q, .42 * (1 - q * q) + R.uniform(-.08, .12))); t = (Vector((math.cos(a) * .5, math.sin(a) * .5, 1)) + Vector(R.normal(0, .35, 3))).normalized().to_track_quat('Z', 'Y').to_matrix(); s = R.uniform(.42, .6); ro = R.uniform(0, 6.28); Q = [t @ Vector((math.cos(ro) * x * s - math.sin(ro) * y * s, math.sin(ro) * x * s + math.cos(ro) * y * s, 0)) + p for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; g = (.55 + .35 * (1 - q)) * R.uniform(.85, 1.1)
            m.poly('cedar', Q, [(0, 0), (1, 0), (1, 1), (0, 1)], (g * .92, g, g * .92), [((v - c) * .5 + Vector((0, 0, .8))) for v in Q])
    return m
def kanshi():
    m = Model('h_kanshi')
    for x in (-.55, .55):
        for y in (-.5, .5): m.tube('wood', [(x * 1.25, y * 1.35, 0), (x * .9, y * .9, 2.0)], .05, 6, WHT)
    for z in (.5, 1.0, 1.5): m.box('wood', 1.25, .07, .07, 0, -.62 + z * .08, z, tint=WHT, seg=9)
    m.box('boards', 1.2, 1.1, .07, 0, 0, 2.0, tint=WHT, seg=2); m.box('boards', 1.1, .06, .7, 0, .5, 2.45, .15, tint=RD, seg=2); [m.box('wood', .06, 1.0, .06, s * .55, 0, 2.36, tint=WHT, seg=9) for s in (-1, 1)]
    m.cyl('chrome', .02, 1.9, 0, .5, 3.1, 6); n = 10
    for i in range(n): t0, t1 = 2 * PI * i / n, 2 * PI * (i + 1) / n; m.poly('cloth', [(0, .5, 4.05), (math.cos(t0) * 1.05, .5 + math.sin(t0) * 1.05, 3.6), (math.cos(t1) * 1.05, .5 + math.sin(t1) * 1.05, 3.6)], None, RD if i % 2 else YEL)
    ukiwa(m, .72, 0, 1.3, .3, RD, WHT, PI / 2); return m
def himono():
    """干物の 台：アジの ひらき・イカ。正面 -y"""
    m = Model('h_himono')
    for s in (-1, 1): m.tube('wood', [(s * 1.5, .45, 0), (s * 1.5, .1, 1.7)], .04, 6, OLD); m.tube('wood', [(s * 1.5, -.45, 0), (s * 1.5, .1, 1.7)], .04, 6, OLD)
    for z in (1.62, 1.0): m.tube('wood', [(-1.7, .1 if z > 1.3 else -.14, z), (1.7, .1 if z > 1.3 else -.14, z)], .025, 6, (.7, .6, .4))
    for j, z in enumerate((1.55, .94)):
        for i in range(8):
            x = -1.4 + i * .4; y = .07 if j == 0 else -.17
            if (i + j) % 3 == 2:                                            # イカ
                q = [(x - .1, y, z), (x + .1, y, z), (x + .1, y, z - .3), (x - .1, y, z - .3)]; m.poly('cloth', q[::-1], None, (.96, .82, .70)); m.poly('cloth', [(x - .17, y, z - .05), (x + .17, y, z - .05), (x, y, z + .1)], None, (.95, .78, .66)); [m.tube('cloth', [(x + k * .035, y, z - .3), (x + k * .05, y, z - .5)], .012, 4, (.95, .78, .68)) for k in (-2, -1, 0, 1, 2)]
            else:
                P = [(0, .02), (.1, -.05), (.13, -.18), (.08, -.3), (.02, -.37), (.07, -.45)]; q = [(x + a, y, z + b) for a, b in P] + [(x - a, y, z + b) for a, b in P[:0:-1]]; m.poly('cloth', q, None, (.82, .66, .50)); m.tube('vc', [(x, y - .008, z), (x, y - .008, z - .36)], .008, 4, (.94, .88, .78)); [m.box('vc', .025, .01, .34, x + s * .09, y - .003, z - .18, 0, s * .12, 0, tint=(.35, .42, .5), seg=9) for s in (-1, 1)]
    return m
def tsubo():
    """大ダコの 実家：人が すめる 大きさの たこつぼ。口は -y（海むき）へ 横だおし。高さ 約 7"""
    m = Model('h_tsubo'); C = (.66, .36, .24); R = lambda t: 3.5 * (math.sin(PI * (.10 + .80 * t)) ** .62) * (1 if t < .86 else 1); n = 26; S = 30; V = []
    for i in range(n + 1):
        t = i / n; y = 4.6 - t * 8.4; r = 3.45 * max(0, 1 - ((t - .42) / .46) ** 4) ** .5 if t < .78 else None
        if r is None or r < 1.9 and t > .6: r = 2.15 + .45 * max(0, (t - .84) / .16) ** 1.5
        V.append((y, max(.05, r)))
    V = [(4.62, .05)] + V; z0 = 2.75
    for (ya, ra), (yb, rb) in zip(V, V[1:]):
        for j in range(S):
            a0, a1 = 2 * PI * j / S, 2 * PI * (j + 1) / S; p = lambda y, r, a: (math.cos(a) * r, y, z0 + math.sin(a) * r); k = .88 + .14 * math.sin(ya * 5.1 + math.sin(a0 * 3) * .6) + .05 * math.sin(a0 * 7 + ya * 2); gl = max(0, math.sin(a0) - .35) * max(0, 1 - abs(ya - 1.6) / 2.6); c = np.array(C) * k * (1 - gl) + np.array((.34, .40, .36)) * gl
            m.poly('copper', [p(ya, ra, a0), p(yb, rb, a0), p(yb, rb, a1), p(ya, ra, a1)], None, tuple(c))
    yb, rb = V[-1]; m.tube('copper', [(math.cos(t) * rb, yb, z0 + math.sin(t) * rb) for t in np.linspace(0, 2 * PI, 31)], .24, 8, tone_(C, 1.1)); m.poly('vc', [(math.cos(t) * 2.2, yb + .9, z0 + math.sin(t) * 2.2) for t in np.linspace(0, 2 * PI, 25)[:-1]], None, (.30, .17, .12))
    for j in range(20): a0, a1 = 2 * PI * j / 20, 2 * PI * (j + 1) / 20; m.poly('vc', [(math.cos(a0) * rb, yb, z0 + math.sin(a0) * rb), (math.cos(a0) * 2.2, yb + .9, z0 + math.sin(a0) * 2.2), (math.cos(a1) * 2.2, yb + .9, z0 + math.sin(a1) * 2.2), (math.cos(a1) * rb, yb, z0 + math.sin(a1) * rb)][::-1], None, (.42, .24, .17))
    # げんかん（口の 中）
    y = yb + .84; m.box('vc', 1.9, .1, 2.5, 0, y, 1.75, tint=(.28, .18, .12), seg=9); [m.box('wood', .82, .06, 2.2, s * .43, y - .07, 1.68, tint=(.62, .42, .26), seg=2).box('glass', .6, .03, .9, s * .43, y - .11, 2.2, tint=(.6, .55, .4), seg=9) for s in (-1, 1)]; m.box('glowbox', .24, .16, .34, 1.35, y - .1, 2.5, tint=(1, .9, .7), seg=9); m.box('gloss', .34, .18, .42, -1.4, y - .1, 1.9, tint=RD, seg=9); m.box('stone', 2.6, .8, .5, 0, yb + .35, .42, seg=2).box('stone', 2.2, .6, .25, 0, yb - .35, .2, seg=2)
    for a, y1 in ((-.15, .9), (.15 + PI, .9), (-.1, 2.6)): r = 3.42; x = math.cos(a) * r; z = z0 + math.sin(a) * r; m.push(x, y1, z + .5, 0, 0, PI / 2 if math.cos(a) > 0 else -PI / 2); m.cyl('vc', .62, .16, 0, .02, 0, 20, tint=(.86, .80, .66), rx=PI / 2).cyl('glass', .5, .2, 0, 0, 0, 20, tint=(.5, .6, .6), rx=PI / 2); m.box('vc', .05, .24, 1.0, 0, 0, 0, tint=(.86, .8, .66), seg=9).box('vc', 1.0, .24, .05, 0, 0, 0, tint=(.86, .8, .66), seg=9).pop()
    m.cyl('masonry', .42, 1.6, 1.1, 2.0, 6.4, 10, tint=(.9, .6, .5)); m.cyl('vc', .5, .14, 1.1, 2.0, 7.2, 10, tint=(.6, .4, .32))
    m.cyl('chrome', .03, 2.4, -1.2, 1.2, 7.1, 6, tint=STL); [m.box('chrome', 1.1 - i * .14, .03, .03, -1.2, 1.2 + 0, 8.2 - i * .24, tint=STL, seg=9) for i in range(5)]
    for i in range(10): a = R_(i, 1) * 6.28; yq = 4 - R_(i, 2) * 6; rr_ = 3.3 * max(0, 1 - ((((4.6 - yq) / 8.4) - .42) / .46) ** 4) ** .5; z = z0 - .9 - R_(i, 3) * 1.2; x = (1 if i % 2 else -1) * math.sqrt(max(.1, rr_ ** 2 - (z - z0) ** 2)); [m.lathe('vc', [(.14, 0), (.1, .12), (.05, .13)], 7, x + R_(i, k + 4) * .3, yq + k * .22, z, tint=(.88, .86, .78)) for k in range(3)]     # フジツボ
    return m
R_ = lambda i, k: (math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1
def castle():
    """ばかに うまい 砂の 城"""
    m = Model('h_suna'); c = (.80, .66, .46); m.lathe('sand', [(1.5, -.1), (1.35, .15), (1.2, .2), (0, .22)], 18, tint=c)
    for i in range(3): w = 1.25 - i * .34; z = .2 + i * .42; m.lathe('sand', [(w * .72, z), (w * .6, z + .26)], 4, rz=PI / 4, tint=c); m.lathe('sand', [(w * .84, z + .25), (w * .8, z + .28), (w * .42, z + .44), (0, z + .46)], 4, rz=PI / 4, tint=tone_(c, .88))
    for s in (-1, 1): m.tube('sand', [(s * .1, 0, 1.52), (s * .17, 0, 1.56), (s * .2, 0, 1.64)], [.035, .03, .01], 5, tone_(c, 1.1))
    for i in range(6): a = 2 * PI * i / 6 + .3; m.lathe('sand', [(.14, .18), (.11, .5), (.15, .52), (.02, .7), (0, .7)], 8, math.cos(a) * 1.15, math.sin(a) * 1.15, 0, tint=c)
    m.cyl('vc', .008, .4, .0, .0, 1.8, 4, tint=WHT); m.box('cloth', .2, .01, .13, .1, 0, 1.93, tint=RD, seg=9); return m
def kutsu(): m = Model('h_shower'); m.cyl('chrome', .04, 2.3, 0, 0, 1.15, 8); m.tube('chrome', [(0, 0, 2.3), (0, -.2, 2.42), (0, -.42, 2.3)], .03, 7, STL); m.lathe('chrome', [(.02, .08), (.11, 0), (0, 0)], 10, 0, -.44, 2.2, tint=STL); m.box('concrete', 1.2, 1.2, .08, 0, -.3, .03, seg=2); m.cyl('gloss', .05, .03, 0, -.06, 1.1, 8, tint=RD, rx=PI / 2); return m
def okan():
    """お母さんダコの 身につける もの：パーマ・めがね（頭の 大きさ 1 ＝ tako_head と 同じ）"""
    m = Model('h_perm'); r = np.random.default_rng(3)
    for i in range(90):
        z = 1 - 1.15 * (i + .5) / 90; a = i * 2.39996; q = math.sqrt(1 - z * z); d = Vector((math.cos(a) * q, math.sin(a) * q, z))
        if d.y < -.55 and d.z < .55: continue
        p = Vector((d.x * 2.75, d.y * 2.75 + 1.05, 6.6 + d.z * 3.1)); m.ball('vc', r.uniform(.62, .85), *p, 8, tone_((.34, .18, .30), r.uniform(.8, 1.2)), jitter=.04)
    a = Model('h_epron'); n = 10
    for j in range(8):
        for i in range(n): f = lambda i, j: (math.sin((i / n - .5) * 2.1) * (1.0 + j * .07), -math.cos((i / n - .5) * 2.1) * (.95 + j * .09) - .05, -j * .26); q = [f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)]; a.poly('cloth', q, None, WHT if j < 7 else (.95, .6, .62))
    for s in (-1, 1): a.tube('cloth', [(s * .6, -.8, .0), (s * .75, -.5, .5), (s * .55, .1, .9)], .05, 5, WHT)
    a.box('cloth', .7, .03, .5, 0, -1.25, -.9, -.1, tint=(.95, .6, .62), seg=9); return [m, a]
G = dict(umi=umi, para=para, board=board, gyosen=gyosen, todai=todai, tetra=tetra, teibo=teibo, kaidan=kaidan, matsu=lambda: [matsu('h_matsu', 4), matsu('h_matsu2', 9)], kanshi=kanshi, himono=himono, tsubo=tsubo, castle=castle, shower=kutsu, okan=okan)
if __name__ == '__main__': build(G, 'models15.glb', ('w_',))
