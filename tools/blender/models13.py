"""ふしぎな 場所の もの（空から おりて くる 巨大な 指・地下の 銭湯「かっぱの湯」・かっぱ・池の 栓） → assets/models13.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build
import models5
if 'tone_' not in globals(): tone_ = lambda c, k: tuple(min(1, a * k) for a in c)
def skin_(p, n, hot=()):
    k = .5 + .5 * math.sin(p[0] * 2.3 + math.sin(p[2] * 1.7)) * math.sin(p[1] * 1.9 + p[2] * .8); c = np.array((.90, .67, .53)) * (.95 + .09 * k)
    for x, y, z, r in hot: q = max(0, 1 - math.dist(p, (x, y, z)) / r); c = c * (1 - .32 * q) + np.array((.90, .46, .40)) * .32 * q
    return tuple(c * (.9 + .1 * max(0, n[2] * .5 + .5)))
def yubi():
    """人さし指を 下へ のばした 手。指さきが 原点。指の 太さ 半径 1 ＝ 手の 長さ 約 17"""
    m = Model('yubi'); F = lambda P, r: [(*(np.array(a) * (1 - t) + np.array(b) * t), r0 * (1 - t) + r1 * t) for (a, r0), (b, r1) in zip(zip(P, r), zip(P[1:], r[1:])) for t in np.linspace(0, 1, 6)[:-1]] + [(*P[-1], r[-1])]
    B = F([(0, 0, .95), (0, .05, 3.2), (.05, .1, 6.2), (0, .5, 9.2)], [.92, .98, 1.06, 1.18])                       # 人さし指
    for i, x in enumerate((2.0, 3.95, 5.7)): r = 1.05 - i * .08; B += F([(x, .5, 9.6 + i * .35), (x, -2.1, 8.5 + i * .4), (x - .05, -2.7, 10.0 + i * .3), (x - .1, -1.7, 11.2 + i * .2)], [r * 1.05, r, r * .95, r * .9])   # にぎった 指
    B += F([(-1.3, .2, 12.2), (-1.5, -1.6, 10.6), (-.2, -2.9, 9.7), (1.3, -3.4, 9.5)], [1.15, 1.02, .95, .82])        # 親指
    B += [(.2, .7, 11, 1.9), (2.2, .8, 11.2, 2.0), (4.2, .8, 11.6, 1.95), (5.4, .7, 12.2, 1.6), (.6, .8, 13.4, 2.1), (2.6, .9, 13.6, 2.3), (4.4, .8, 13.8, 1.9), (1.6, .8, 15.6, 2.0), (3.2, .8, 15.8, 2.0), (2.4, .8, 17.6, 2.05), (2.4, .8, 19.6, 2.0), (2.4, .8, 21.6, 2.05), (2.45, .8, 23.6, 2.15), (2.5, .8, 25.6, 2.3), (2.5, .8, 27.6, 2.45), (2.5, .8, 29.6, 2.6)]
    hot = [(0, .2, .5, 1.9), (0, 1.0, 3.3, 1.3), (0, 1.1, 6.3, 1.4), (0, 1.5, 9.3, 2.0), (2, 1.6, 9.8, 1.8), (4, 1.6, 10.2, 1.7), (5.7, 1.5, 10.5, 1.6)]
    blob(m, 'clean', B, lambda p, n: skin_(p, n, hot), .3, 9000, 2.2)
    n = 9; P = [[(math.sin(a) * .66 * (1 if j < n - 1 else .9), .1 + math.cos(a) * (.94 + .02 * math.sin(j)), .62 + j * .2 - .16 * (math.cos(a * 1.4) if j == 0 else 0)) for a in np.linspace(-.85, .85, 9)] for j in range(n)]       # つめ
    for j in range(n - 1):
        for i in range(8): m.poly('gloss', [P[j][i + 1], P[j][i], P[j + 1][i], P[j + 1][i + 1]], None, [(.96, .90, .84) if j < 1 else ((.95, .80, .76) if q == 0 or j < n - 2 else (.95, .88, .85)) for q in range(4)])
    for z, y in ((3.25, 1.02), (3.0, 1.0), (3.5, 1.02), (6.25, 1.14), (5.95, 1.12), (6.55, 1.14)): m.tube('vc', [(math.sin(a) * .9, y * math.cos(a) * .98 + .08, z - .08 * math.cos(a * 2)) for a in np.linspace(-.8, .8, 7)], .035, 4, (.70, .46, .36))       # 関節の しわ
    return m
G0, G1, BE, SH = (.36, .56, .24), (.22, .40, .17), (.82, .78, .50), (.36, .30, .14)
def kcol(p, n):
    k = .5 + .5 * math.sin(p[0] * 21 + 2 * math.sin(p[2] * 17)) * math.sin(p[1] * 19 + p[2] * 9); c = np.array(G0) * (1 - k * .45) + np.array(G1) * k * .45; f = max(0, min(1, (-n[1] - .35) * 2.4)) * (1 if p[2] < .47 and abs(p[0]) < .2 else 0)
    return tuple(c * (1 - f) + np.array(BE) * f)
def kappa():
    """かっぱ：こしから 上（湯ぶねと 番台から 見える ところだけ）。高さ 0〜.55 が 体、頭は べつ"""
    m = Model('kappa_body'); blob(m, 'skinwet', [(0, 0, .0, .2), (0, 0, .14, .21), (0, 0, .28, .2), (0, 0, .4, .17), (0, 0, .5, .09), (.17, 0, .43, .09), (-.17, 0, .43, .09)] + [(s * x, y, z, r) for s in (-1, 1) for x, y, z, r in ((.235, -.01, .36, .068), (.27, -.03, .27, .06), (.285, -.07, .18, .055), (.265, -.14, .12, .05), (.235, -.22, .1, .046), (.215, -.28, .1, .05))], kcol, .035, 2600, .5)
    for s in (-1, 1): [m.tube('skinwet', [(s * .215, -.3, .1), (s * (.215 + k * .035), -.36, .095), (s * (.215 + k * .045), -.4, .075)], [.018, .016, .01], 5, G0) for k in (-1, 0, 1)]
    def up(q): return (1 - q) ** .5
    R, S = 5, 14; V = [[(math.sin(2 * PI * i / S) * .225 * r / R, .12 + .15 * up((r / R) ** 2 * .96), .24 + math.cos(2 * PI * i / S) * .29 * r / R) for i in range(S)] for r in range(R + 1)]           # こうら
    for r in range(R):
        for i in range(S): j = (i + 1) % S; c = tone_(SH, .8 + .5 * ((i + r) % 2) * .4 + .25 * (r < 2)); q = [V[r][i], V[r][j], V[r + 1][j], V[r + 1][i]]; m.poly('gloss', q if r else [V[0][0], V[1][j], V[1][i]], None, c)
    m.tube('vc', [(math.sin(2 * PI * i / 20) * .23, .135, .24 + math.cos(2 * PI * i / 20) * .295) for i in range(21)], .022, 6, (.66, .56, .30)); out = [m]
    m = Model('kappa_head'); blob(m, 'skinwet', [(0, 0, .15, .155), (.05, 0, .14, .14), (-.05, 0, .14, .14), (0, -.05, .1, .12), (.075, -.06, .08, .07), (-.075, -.06, .08, .07)], kcol, .03, 1700, .5)
    m.tube('gloss', [(-.085, -.135, .085), (0, -.235, .1), (.085, -.135, .085)], [.03, .034, .03], 8, (.90, .72, .26)); m.tube('gloss', [(-.08, -.13, .062), (0, -.205, .068), (.08, -.13, .062)], [.022, .026, .022], 8, (.78, .58, .2)); [m.ball('vc', .007, s * .018, -.262, .112, 6, (.2, .14, .06)) for s in (-1, 1)]    # くちばし
    for s in (-1, 1): m.ball('gloss', .036, s * .072, -.132, .175, 12, (.97, .96, .9)).ball('gloss', .02, s * .070, -.158, .173, 10, (.03, .03, .03), sy=.5).ball('glow', .005, s * .076, -.170, .182, 5, (1, 1, 1))
    rr = np.random.default_rng(4)
    for i in range(46): a = 2 * PI * i / 46; L = .1 + .03 * rr.random(); m.tube('vc', [(math.sin(a) * .105, -math.cos(a) * .1, .285), (math.sin(a) * .15, -math.cos(a) * .145, .27), (math.sin(a) * (.172 + .01 * rr.random()), -math.cos(a) * .165, .285 - L * (.55 if abs(a) < .8 or abs(a - 2 * PI) < .8 else 1))], [.016, .015, .004], 4, tone_((.08, .07, .06), .7 + rr.random() * .9))    # かみ
    m.lathe('gloss', [(0, .292), (.07, .293), (.1, .305), (.115, .318), (.108, .322), (.085, .306), (0, .3)], 20, tint=(.93, .91, .84)).lathe('glassufo', [(.094, .311), (0, .311)][::-1], 20, tint=(.6, .85, .95)); out.append(m)        # お皿と 水
    return out
def sento():
    """地下の 銭湯。入口が 前(-y)、おくに 大きな 湯ぶね"""
    W, D, H = 11, 13, 4.8; TL, TB = (.80, .90, .92), (.36, .62, .74)
    m = room('sento', W, D, H, 3.4, wall=(.90, .93, .92), floor=('sign3', 'tile'), ceil=(.84, .88, .88), base=(.3, .5, .6), tile=1.0); w, d = W / 2, D / 2
    for a, b, c, e in ((-w, d, w, d), (w, d, w, -2.6), (-w, -2.6, -w, d)):                                                           # 下半分の 青い タイル
        L = math.hypot(c - a, e - b); n = int(L / .25); m.push(a, b, 0, 0, 0, math.atan2(e - b, c - a))
        for i in range(n):
            for j in range(6): t = tone_(TB if (i + j) % 2 and j < 5 else TL, .94 + .1 * ((i * 7 + j * 3) % 5) / 5); m.box('gloss', L / n - .012, .02, .24, (i + .5) * L / n, -.012, .125 + j * .25, tint=t, seg=9, faces='y', k=0)
        m.pop()
    m.box('wood', W, 3.7, .06, 0, -d + 1.85, .03, tint=(.62, .44, .30), seg=1.2)                                                       # 脱衣所の 板の間
    # 番台
    m.box('wood', 1.5, 1.2, 1.15, -2.9, -4.9, .58, tint=(.50, .33, .21), seg=2).box('wood', 1.7, 1.4, .07, -2.9, -4.9, 1.18, tint=(.66, .46, .30), seg=2).box('wood', .06, 1.2, .5, -3.6, -4.9, 1.45, tint=(.50, .33, .21), seg=2); solid(-2.9, -4.9, 1.7, 1.4); spot('bandai', -1.55, -4.7)
    m.box('vc', .34, .26, .16, -2.4, -4.45, 1.29, tint=(.75, .2, .16), seg=9)                                                              # 料金箱
    # ロッカー
    m.box('wood', .5, 2.8, 1.8, 5.2, -4.6, .9, tint=(.58, .42, .28), seg=2); solid(5.2, -4.6, .5, 2.8)
    for i in range(5):
        for j in range(4): m.box('wood', .03, .5, .4, 4.94, -5.74 + i * .56, .28 + j * .44, tint=tone_((.72, .54, .36), .92 + .12 * ((i * 3 + j) % 3)), seg=9).box('chrome', .03, .05, .07, 4.92, -5.58 + i * .56, .28 + j * .44, tint=(.8, .8, .8), seg=9)
    # 牛乳の 冷蔵庫
    m.box('hull', .9, .62, 1.5, .1, -6.1, .75, tint=(.88, .93, .95), seg=9).box('glass2', .78, .03, 1.12, .1, -5.78, .86, tint=(.6, .75, .8), seg=9); solid(.1, -6.1, .9, .62); spot('milk', .1, -5.2)
    for i in range(5):
        for j, c in enumerate(((.55, .36, .22), (.96, .95, .90), (.97, .78, .45))): m.cyl('gloss', .045, .2, -.2 + i * .15, -5.9, .44 + j * .36, 8, tint=c).cyl('vc', .03, .06, -.2 + i * .15, -5.9, .56 + j * .36, 8, tint=(.9, .9, .85))
    # せんぷう機・体重計・長いす
    fan(m, -4.9, -3.4, -1, .06); m.box('hull', .36, .44, .1, 3.9, -3.2, .11, tint=(.9, .9, .88), seg=9).cyl('chrome', .03, .95, 3.9, -3.0, .6, 8, tint=GY).cyl('vc', .15, .06, 3.9, -3.02, 1.12, 16, tint=(.95, .95, .92), rx=PI / 2); solid(3.9, -3.05, .36, .3)
    m.box('wood', 1.8, .45, .07, -.2, -3.3, .42, tint=(.70, .50, .32), seg=3); [m.box('wood', .06, .4, .4, -.2 + s * .8, -3.3, .2, tint=(.5, .34, .22), seg=9) for s in (-1, 1)]; solid(-.2, -3.3, 1.8, .45)
    # のれんの はり
    m.box('wood', W, .16, .2, 0, -2.66, 2.62, tint=(.50, .33, .21), seg=2); [m.box('wood', .16, .16, H, x, -2.66, H / 2, tint=(.50, .33, .21), seg=2) for x in (-2.0, 2.0)]; [solid(x, -2.66, .2, .2) for x in (-2, 2)]
    [m.box('clean', w - 2.0, .1, 1.0, s * (w + 2.0) / 2, -2.66, .5, tint=(.92, .94, .92), seg=2) for s in (-1, 1)]; [solid(s * (w + 2.0) / 2, -2.66, w - 2.0, .14) for s in (-1, 1)]
    # 洗い場：かがみ・じゃ口・いす・おけ
    for s in (-1, 1):
        x = s * (w - .2); m.box('gloss', .4, 4.0, .5, x, -.2, .25, tint=(.86, .92, .93), seg=9); solid(x, -.2, .44, 4.0)
        for i in range(4): y = -1.7 + i * 1.0; m.box('chrome', .03, .5, .62, s * (w - .03), y, 1.25, tint=(.82, .90, .94), seg=9).tube('chrome', [(s * (w - .05), y, .74), (s * (w - .2), y, .74), (s * (w - .24), y, .66)], .022, 6, GY); [m.ball('gloss', .03, s * (w - .08), y + q * .1, .76, 6, c) for q, c in ((-1, (.8, .15, .12)), (1, (.15, .35, .75)))]; yy = y + .08 * math.sin(i * 3 + s); m.lathe('gloss', [(.16, 0), (.15, .2), (0, .22)], 14, s * (w - .95), yy, 0, tint=(.70, .86, .92)); m.lathe('gloss', [(.0, .512), (.1, .512), (.13, .62), (.14, .62), (.11, .5), (0, .5)], 16, s * (w - .22), y - .24, 0, tint=(.97, .80, .16))
    m.push(1.9, .6, 0); [m.lathe('gloss', [(.1, 0), (.14, .1), (.13, .1), (.1, .012), (0, .012)], 16, *p, tint=(.97, .80, .16)) for p in ((0, 0, 0), (0, 0, .07), (0, 0, .14), (.27, .05, 0), (.27, .05, .07), (.13, .1, .24))]; m.pop(); solid(2.03, .62, .5, .4)
    # 湯ぶね
    x0, x1, y0, y1, h, t = -4.5, 4.5, 2.3, 6.3, .62, .3
    for X, Y, a, b in (((x0 + x1) / 2, y0, x1 - x0 + t, t), (x0, (y0 + y1) / 2, t, y1 - y0), (x1, (y0 + y1) / 2, t, y1 - y0)):
        m.box('gloss', a, b, h, X, Y, h / 2, tint=(.52, .74, .82), seg=.5).box('gloss', a + .06, b + .06, .05, X, Y, h, tint=(.90, .94, .94), seg=.5); solid(X, Y, a, b)
    m.box('vc', x1 - x0, y1 - y0, .02, 0, (y0 + y1) / 2, .03, tint=(.30, .62, .70), seg=1); solid(0, (y0 + y1) / 2, x1 - x0, y1 - y0); spot('bath', 1.6, 1.7)
    # 池から つづく 太い 管
    m.cyl('copper', .5, 1.3, -2.4, 4.6, H - .55, 20, tint=(.45, .55, .42)).cyl('copper', .58, .16, -2.4, 4.6, H - 1.2, 20, tint=(.38, .48, .36)).cyl('copper', .62, .1, -2.4, 4.6, H - .06, 20, tint=(.38, .48, .36)).cyl('vc', .46, .02, -2.4, 4.6, H - 1.285, 20, tint=(.02, .03, .03)); [m.ball('chrome', .035, -2.4 + math.cos(a) * .55, 4.6 + math.sin(a) * .55, H - 1.1, 6, GY) for a in np.linspace(0, 2 * PI, 9)[:-1]]
    return m
def sen():
    """池の 栓（ゴム）：下の 面が 原点。半径 1"""
    m = Model('ikesen'); K = (.10, .10, .11); m.lathe('gloss', [(0, 0), (.72, 0), (.84, .5), (.86, .56), (1, .58), (1.02, .68), (.96, .76), (.3, .8), (.26, .92), (0, .94)], 32, tint=K); m.tube('chrome', [(math.cos(a) * .24, 0, 1.12 + math.sin(a) * .24) for a in np.linspace(0, 2 * PI, 17)], .045, 8, (.85, .86, .88)); return m
G = dict(yubi=yubi, kappa=kappa, sento=sento, ikesen=sen)
if __name__ == '__main__':
    build(G, 'models13.glb', ('yubi',))
    if len(sys.argv) < 2: r = json.load(open(os.path.join(ROOT, 'assets', 'rooms.json'))); r['sento'] = models5.ROOMS['sento']; json.dump(r, open(os.path.join(ROOT, 'assets', 'rooms.json'), 'w'), separators=(',', ':'))
