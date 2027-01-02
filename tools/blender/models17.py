"""閉園した 遊園地「ひなたランド」：入場門・券売所・回転木馬・コーヒーカップ・お化け屋敷・コースター・着ぐるみ・パンダカー・ポップコーン車 → assets/models17.glb
古びた 色（ペンキが やけて うすい・さびが たれて いる）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build
tn = lambda c, k: tuple(min(1, a * k) for a in c)
RED_, CRM, BLU, YEL, GRN, PNK = (.72, .24, .20), (.90, .84, .70), (.36, .52, .64), (.88, .70, .28), (.36, .54, .40), (.86, .58, .58)
RST, DK, WHT = (.40, .22, .13), (.10, .09, .10), (.92, .90, .85)
def rust(m, x, y, z, h, n=3, w=.05, seed=0):
    """さびの たれ（y むきの 面に はる）"""
    r = np.random.default_rng(seed)
    for i in range(n): a = x + r.uniform(-.4, .4); k = h * r.uniform(.4, 1); m.poly('vc', [(a - w / 2, y, z - k), (a + w / 2, y, z - k), (a + w, y, z), (a - w, y, z)], None, [(.55, .36, .24), (.55, .36, .24), RST, RST])
def petals(m, r0, r1, n, z, tint, y=0, w=None, mat='gloss'):
    """まるく ならんだ 花びら（-y むき）"""
    for i in range(n):
        a = i / n * 2 * PI; w_ = w or PI * r0 / n * 1.25; d, s = np.array((math.cos(a), math.sin(a))), np.array((-math.sin(a), math.cos(a)))
        P = [d * r0 - s * w_ * .6, d * (r0 + r1) / 2 - s * w_, d * r1, d * (r0 + r1) / 2 + s * w_, d * r0 + s * w_ * .6]
        m.poly(mat, [(p[0], y - .02 * (k == 2), z + p[1]) for k, p in enumerate(P)], None, tint); m.poly(mat, [(p[0], y + .03, z + p[1]) for p in P[::-1]], None, tn(tint, .8))
def gate():
    m = Model('u_gate')
    for s in (-1, 1):
        x = s * 5.2; m.box('clean', 2.2, 2.2, 5.6, x, 0, 2.8, tint=CRM, seg=99, faces='xXyY'); m.box('clean', 2.5, 2.5, .5, x, 0, .25, tint=tn(RED_, .8), seg=99); m.box('clean', 2.5, 2.5, .35, x, 0, 5.6, tint=RED_, seg=99)
        m.lathe('gloss', [(1.75, 5.75), (1.2, 6.5), (.35, 7.9), (.06, 9.0), (0, 9.05)], 16, tint=RED_ if s < 0 else BLU, x=x) if 0 else None
        m.push(x, 0, 0); m.lathe('gloss', [(1.75, 5.78), (1.25, 6.5), (.4, 7.8), (.07, 9.0), (0, 9.05)], 16, tint=RED_ if s < 0 else BLU); m.ball('gloss', .2, 0, 0, 9.15, 10, YEL); m.pop()
        for k in range(4): m.box('clean', 2.24, 2.24, .28, x, 0, 1.0 + k * 1.15, tint=(RED_, YEL, GRN, BLU)[k], seg=99, faces='xXyY')
        rust(m, x, -1.125, 5.4, 2.2, 5, .06, int(s + 3)); rust(m, x, -1.125, 3.3, 1.3, 3, .05, int(s + 8)); m.poly('vc', [(x - .55, -1.13, 1.5), (x + .55, -1.13, 1.5), (x + .55, -1.13, 3.0), (x - .55, -1.13, 3.0)], None, DK)
    P = [(x, 0, 6.0 + 1.5 * math.cos(x / 5.4 * PI / 2)) for x in np.linspace(-4.3, 4.3, 13)]
    for y in (-.55, .55): m.tube('gloss', [(a, y, c) for a, b, c in P], [.13] * 13, 6, YEL); m.tube('gloss', [(a, y, c - 1.5) for a, b, c in P], [.13] * 13, 6, YEL)
    for i in range(0, 13, 2): a, b, c = P[i]; [m.tube('gloss', [(a, y, c - 1.5), (a, y, c)], [.07, .07], 5, YEL) for y in (-.55, .55)]; m.tube('gloss', [(a, -.55, c), (a, .55, c)], [.07, .07], 5, YEL)
    m.push(0, -.3, 8.25); m.cyl('gloss', 1.05, .3, 0, 0, 0, 24, tint=(.62, .36, .18), rx=PI / 2); petals(m, 1.0, 1.9, 14, 0, YEL, 0); [m.ball('vc', .15, s * .36, -.2, .15, 8, DK, sz=1.4, sy=.4) for s in (-1, 1)]; m.tube('vc', [(a, -.19, -.28 - .22 * math.cos(a * 2.4)) for a in np.linspace(-.5, .5, 7)], [.05] * 7, 5, DK); m.pop()
    for s in (-1, 1):                                                    # 回転ゲート
        for x in (1.1, 3.1): m.box('clean', .35, .9, 1.05, s * x, 0, .52, tint=BLU, seg=99); m.box('clean', .4, .95, .08, s * x, 0, 1.08, tint=WHT, seg=99); [m.tube('tin', [(s * x, 0, .8), (s * x - s * .7 * math.cos(a), .55 * math.sin(a), .8 + .25 * math.sin(a + 1))], [.03, .03], 5, (.7, .7, .7)) for a in (0, 2.1, 4.2)]
    return m
def kippu():
    m = Model('u_kippu'); R = 1.5; V = [(R * math.cos(a), R * math.sin(a)) for a in np.arange(6) / 6 * 2 * PI]
    for i in range(6):
        a, b = V[i], V[(i + 1) % 6]; f = i == 4; z0, z1 = 1.05, 2.1; w = lambda lo, hi, c: m.poly('clean', [(a[0], a[1], lo), (b[0], b[1], lo), (b[0], b[1], hi), (a[0], a[1], hi)], None, c)
        w(0, z0, RED_ if i % 2 else WHT); w(z1, 2.6, CRM)
        if not f: m.poly('glass2', [(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], None, (.3, .4, .42))
        m.tube('gloss', [(a[0], a[1], 0), (a[0], a[1], 2.6)], [.06, .06], 5, YEL)
    m.box('clean', 1.7, .5, .08, 0, -1.42, 1.05, tint=WHT, seg=99); m.lathe('gloss', [(2.0, 2.55), (1.95, 2.75), (1.0, 3.3), (.1, 4.1), (0, 4.12)], 12, tint=RED_); m.ball('gloss', .14, 0, 0, 4.2, 8, YEL)
    for i in range(12): a = (i + .5) / 12 * 2 * PI; m.poly('cloth', [(1.99 * math.cos(a - .24), 1.99 * math.sin(a - .24), 2.58), (2.06 * math.cos(a), 2.06 * math.sin(a), 2.28), (1.99 * math.cos(a + .24), 1.99 * math.sin(a + .24), 2.58)], None, WHT if i % 2 else YEL); m.poly('cloth', [(1.99 * math.cos(a + .24), 1.99 * math.sin(a + .24), 2.58), (2.06 * math.cos(a), 2.06 * math.sin(a), 2.28), (1.99 * math.cos(a - .24), 1.99 * math.sin(a - .24), 2.58)], None, WHT if i % 2 else YEL)
    return m
def meri():
    m = Model('u_meri'); R = 4.6; m.lathe('clean', [(R + .25, 0), (R + .25, .3), (R, .32), (0, .34)], 28, tint=(.60, .46, .34)); [m.lathe('gloss', [(R + .27, z), (R + .27, z + .07)], 28, tint=c) for z, c in ((.05, RED_), (.18, YEL))]
    for i in range(8):                                                   # まん中の かがみ
        a, b = i / 8 * 2 * PI, (i + 1) / 8 * 2 * PI; p, q = (1.15 * math.cos(a), 1.15 * math.sin(a)), (1.15 * math.cos(b), 1.15 * math.sin(b)); m.poly('clean', [(*p, .34), (*q, .34), (*q, 4.0), (*p, 4.0)], None, CRM if i % 2 else PNK); c, d = [((p[k] * .8 + q[k] * .2) * 1.015, (p[k] * .2 + q[k] * .8) * 1.015) for k in (0, 0)][0], None
        u = lambda t: (1.17 * ((1 - t) * p[0] / 1.15 + t * q[0] / 1.15), 1.17 * ((1 - t) * p[1] / 1.15 + t * q[1] / 1.15)); m.poly('glass2', [(*u(.18), 1.1), (*u(.82), 1.1), (*u(.82), 3.0), (*u(.18), 3.0)], None, (.62, .72, .76))
    n = 16
    for i in range(n):
        a, b = i / n * 2 * PI, (i + 1) / n * 2 * PI; c = (RED_, WHT)[i % 2]; A, B = (math.cos(a), math.sin(a)), (math.cos(b), math.sin(b)); e = R + .5; t = 5.9; m.poly('cloth', [(A[0] * e, A[1] * e, 4.3), (B[0] * e, B[1] * e, 4.3), (0, 0, t)], None, c); m.poly('cloth', [(B[0] * e, B[1] * e, 4.28), (A[0] * e, A[1] * e, 4.28), (0, 0, t - .1)], None, tn(c, .7))
        for o in (0, 1): P = [(A[0] * e, A[1] * e, 4.3), (B[0] * e, B[1] * e, 4.3), ((A[0] + B[0]) * e / 2 * 1.01, (A[1] + B[1]) * e / 2 * 1.01, 3.62)]; m.poly('cloth', P[::-1] if not o else P, None, YEL if i % 2 else BLU)
    m.ball('gloss', .3, 0, 0, 6.0, 12, YEL); m.lathe('gloss', [(R + .55, 4.26), (R + .55, 4.38)], 28, tint=YEL); return m
def uma():
    """木馬。鞍の 高さが z=0 ちかく。棒つき"""
    m = Model('u_uma'); C, MN = (.88, .85, .78), (.60, .34, .30)
    blob(m, 'gloss', [(0, -.42, -.10, .22), (0, 0, -.08, .21), (0, .42, -.06, .25), (0, -.62, .12, .15), (0, -.74, .32, .125), (0, -.82, .50, .125), (0, -1.0, .42, .09), (0, -1.1, .36, .075)], lambda p, n: C, .07, 1400, 9)
    for s in (-1, 1):
        for y, k in ((-.5, -1), (.52, 1)): a = s * k > 0; m.tube('gloss', [(s * .13, y, -.14), (s * .15, y + (-.26 if k < 0 else .16), -.40 if k < 0 else -.44), (s * .15, y + ((-.05 if a else -.3) if k < 0 else (.42 if a else .05)), -.70)], [.09, .058, .04], 7, C); m.ball('gloss', .055, s * .15, y + ((-.05 if a else -.3) if k < 0 else (.42 if a else .05)), -.73, 7, MN)
        m.ball('vc', .026, s * .1, -.9, .52, 7, DK); cone(m, 'gloss', (s * .05, -.74, .58), (s * .07, -.72, .72), .035, C, 5)
    for i in range(7): t = i / 6; m.ball('gloss', .085, .0, -.60 - .14 * t + .09, .14 + .46 * t, 7, MN, sx=.55)
    for i in range(6): m.ball('gloss', .07 + .012 * i * (i < 4), 0, .66 + .05 * i, .04 - .09 * i, 7, MN, sx=.7)
    m.ball('cloth', .25, 0, .0, .02, 10, RED_, sy=1.15, sz=.62); m.ball('gloss', .09, 0, .28, .17, 8, YEL, sx=1.6); m.tube('gloss', [(a, -.5 - .03 * abs(a) * 4, .02 - abs(a) * .9) for a in (-.22, -.12, 0, .12, .22)], [.02] * 5, 5, YEL); m.tube('tin', [(0, -.17, -1.5), (0, -.17, 3.0)], [.032, .032], 8, (.86, .74, .42)); return m
def cup():
    m = Model('u_cup'); m.lathe('gloss', [(1.35, 0), (1.4, .06), (.7, .1), (.5, .14)], 22, tint=WHT); m.lathe('gloss', [(.5, .14), (.86, .26), (1.08, .6), (1.16, 1.02), (1.2, 1.06), (1.1, 1.05), (1.02, .62), (.84, .36), (0, .34)], 24, tint=(1, 1, 1)); m.lathe('gloss', [(1.13, .78), (1.155, .9)], 24, tint=YEL)
    m.tube('gloss', [(1.1, 0, .9), (1.5, 0, .95), (1.56, 0, .66), (1.3, 0, .42), (1.0, 0, .42)], [.07] * 5, 7, (1, 1, 1)); m.lathe('cloth', [(.98, .42), (.66, .44), (.66, .36)], 24, tint=(.50, .30, .22)); m.cyl('tin', .05, .5, 0, 0, .58, 8, tint=(.7, .7, .7)); m.lathe('tin', [(.34, .8), (.38, .83), (.34, .86), (.30, .83), (.34, .8)], 18, tint=(.8, .8, .78)); [m.tube('tin', [(0, 0, .83), (.34 * math.cos(a), .34 * math.sin(a), .83)], [.022, .022], 5, (.8, .8, .78)) for a in (0, 2.1, 4.2)]; return m
def obake():
    """お化け屋敷：大きな 鬼の 口が 入り口。まがった 屋根"""
    m = Model('u_obake'); W, D, H_ = 15, 9, 6.2; PL, VI = (.30, .27, .30), (.34, .26, .40)
    for i in range(20): x0 = -W / 2 + i * W / 20; t = tn(PL, .78 + .4 * ((i * 7) % 5) / 5); h = H_ + .25 * math.sin(i * 2.1); hole = abs(x0 + W / 40) < 2.2; m.box('wood', W / 20 - .03, .18, h - (4.1 if hole else 0), x0 + W / 40, -D / 2, (h + (4.1 if hole else 0)) / 2, tint=t, seg=1.2, faces='xXyYz')
    for s in (-1, 1): m.box('wood', .2, D, H_, s * W / 2, 0, H_ / 2, tint=tn(PL, .8), seg=1.6, faces='xX')
    m.box('wood', W, .2, H_, 0, D / 2, H_ / 2, tint=tn(PL, .8), seg=1.6, faces='yY'); [m.poly('vc', P, None, (.015, .01, .02)) for P in ([(-3, -D / 2 + 1.6, 0), (3, -D / 2 + 1.6, 0), (3, -D / 2 + 1.6, 4.3), (-3, -D / 2 + 1.6, 4.3)], [(-2.5, -D / 2, 0), (-2.5, -D / 2 + 1.7, 0), (-2.5, -D / 2 + 1.7, 4.3), (-2.5, -D / 2, 4.3)], [(2.5, -D / 2 + 1.7, 0), (2.5, -D / 2, 0), (2.5, -D / 2, 4.3), (2.5, -D / 2 + 1.7, 4.3)], [(-3, -D / 2, 4.28), (-3, -D / 2 + 1.7, 4.28), (3, -D / 2 + 1.7, 4.28), (3, -D / 2, 4.28)], [(-3, -D / 2, .02), (3, -D / 2, .02), (3, -D / 2 + 1.7, .02), (-3, -D / 2 + 1.7, .02)])]
    for s in (-1, 1):                                                    # 屋根（ぐにゃり）
        N = 9; X = np.linspace(-W / 2 - .7, W / 2 + .7, N); top = [H_ + 2.6 + 1.0 * math.sin(i * .9) for i in range(N)]
        for i in range(N - 1): a, b = X[i], X[i + 1]; P = [(a, s * (D / 2 + .8), H_ - .15), (b, s * (D / 2 + .8), H_ - .15), (b, 0, top[i + 1]), (a, 0, top[i])]; m.poly('tin', P if s < 0 else P[::-1], [(0, 0), (1, 0), (1, 2), (0, 2)], tn(VI, .8 + .3 * (i % 2)))
    for s in (-1, 1): m.poly('wood', [(s * W / 2, -D / 2, H_ - .1), (s * W / 2, D / 2, H_ - .1), (s * W / 2, 0, H_ + 2.9)][::s], None, tn(PL, .7))
    # 鬼の 顔
    F, y = (.62, .16, .16), -D / 2 - .25
    blob(m, 'gloss', [(0, y, 6.3, 1.5, 1.9, .55, 1.0), (-2.2, y, 5.3, 1.0, .9, .5, 1.1), (2.2, y, 5.3, 1.0, .9, .5, 1.1), (-2.75, y, 3.6, .8, .6, .5, 1.5), (2.75, y, 3.6, .8, .6, .5, 1.5), (-2.9, y, 1.6, .75, .5, .5, 1.6), (2.9, y, 1.6, .75, .5, .5, 1.6), (0, y - .25, 5.0, .7, .9, .8, .8)], lambda p, n: tn(F, .8 + .35 * max(0, n[2])), .28, 2200, 9)
    for s in (-1, 1): m.ball('gloss', .62, s * 1.35, y - .55, 6.3, 14, (.94, .88, .62), sy=.5); m.ball('vc', .2, s * 1.28, y - .87, 6.24, 9, DK, sy=.4); m.tube('gloss', [(s * .5, y - .85, 6.75), (s * 1.4, y - .9, 7.25), (s * 2.2, y - .6, 7.15)], [.14, .24, .1], 7, (.14, .10, .12)); cone(m, 'gloss', (s * 1.5, y, 7.3), (s * 2.3, y - .3, 9.4), .42, (.90, .84, .66), 9, (s * .35, 0, .1))
    for i in range(7): x = -2.1 + i * .7; k = 1.35 if i in (1, 5) else .7; cone(m, 'gloss', (x, y - .35, 4.35 - .25 * abs(x) * .4), (x * .96, y - .4, 4.35 - .25 * abs(x) * .4 - k), .3, (.94, .90, .76), 7)
    for x, z, w, h in ((-5.5, 3.7, 1.5, 1.9), (5.5, 3.7, 1.5, 1.9)):        # 割れた まど
        m.box('wood', w + .3, .12, h + .3, x, -D / 2 - .1, z, tint=tn(PL, .55), seg=1); m.poly('glowbox', [(x - w / 2, -D / 2 - .17, z - h / 2), (x + w / 2, -D / 2 - .17, z - h / 2), (x + w / 2, -D / 2 - .17, z + h / 2), (x - w / 2, -D / 2 - .17, z + h / 2)], None, (.30, .60, .36)); m.box('wood', w * 1.25, .06, .22, x, -D / 2 - .24, z, 0, .32, 0, tint=tn(PL, 1.5), seg=1); m.box('wood', w * 1.25, .06, .22, x, -D / 2 - .26, z + .3, 0, -.24, 0, tint=tn(PL, 1.3), seg=1)
    for s in (-1, 1): m.box('wood', .3, .3, 2.9, s * 6.9, -D / 2 - 1.1, 1.45, tint=DK, seg=1); m.ball('glow', .34, s * 6.9, -D / 2 - 1.1, 3.15, 10, (.55, .85, .45), sz=1.25)
    m.box('clean', 7, 2.4, .16, 0, -D / 2 - 1.3, .08, tint=(.36, .33, .33), seg=99); return m
def cart():
    """コースターの 車（2人のり 1りょう）。レールの 上が z=0、まえ＝-y"""
    m = Model('u_cart'); V = [(-.66, .95), (-.72, .1), (-.60, -.75), (-.28, -1.18)]; P = V + [(-x, y) for x, y in V[::-1]]; n = len(P)
    for i in range(n - 1): a, b = P[i], P[i + 1]; m.poly('gloss', [(b[0], b[1], .22), (a[0], a[1], .22), (a[0] * 1.06, a[1] * 1.04, .78 - .14 * (a[1] < -.5)), (b[0] * 1.06, b[1] * 1.04, .78 - .14 * (b[1] < -.5))][::-1], None, tn(RED_, 1.1)); m.poly('gloss', [(b[0] * .9, b[1] * .9, .26), (a[0] * .9, a[1] * .9, .26), (a[0] * 1.06, a[1] * 1.04, .78 - .14 * (a[1] < -.5)), (b[0] * 1.06, b[1] * 1.04, .78 - .14 * (b[1] < -.5))], None, (.24, .14, .12))
    m.box('gloss', 1.42, .1, .62, 0, .95, .53, tint=RED_, seg=99); m.poly('clean', [(x * .95, y * .95, .25) for x, y in P], None, DK); m.poly('gloss', [(-.66, -.55, .70), (-.3, -1.22, .66), (.3, -1.22, .66), (.66, -.55, .70)], None, YEL); m.box('cloth', 1.16, .5, .16, 0, .5, .38, tint=(.16, .15, .17), seg=99); m.box('cloth', 1.16, .14, .42, 0, .83, .60, -.12, 0, 0, tint=(.16, .15, .17), seg=99); m.tube('tin', [(-.6, -.25, .86), (.6, -.25, .86)], [.045, .045], 7, (.82, .82, .80))
    m.push(0, -1.27, .56); m.cyl('gloss', .17, .05, 0, 0, 0, 14, tint=(.62, .36, .18), rx=PI / 2); petals(m, .16, .31, 10, 0, YEL, -.01); m.pop()
    for s in (-1, 1): m.box('tin', .12, 1.7, .14, s * .55, 0, .14, tint=(.35, .35, .37), seg=99); [m.cyl('tin', .11, .1, s * .55, y, .1, 10, tint=(.55, .55, .56), ry=PI / 2) for y in (-.6, .6)]; m.poly('gloss', [(s * .748, .7, .44), (s * .742, -.3, .44), (s * .742, -.3, .58), (s * .748, .7, .58)][::-s], None, YEL)
    return m
# ---- 着ぐるみ「ひなたん」：ひまわりの たてがみの くま ----
BR, BL_ = (.74, .48, .26), (.93, .82, .62)
def khead():
    """くびの つけ根が 原点"""
    m = Model('u_khead'); z = .40; m.ball('cloth', .44, 0, 0, z, 20, BR, sx=1.1, sy=.95)
    for r0, r1, n, y, t in ((.42, .72, 15, .06, (.90, .68, .16)), (.40, .64, 13, -.02, (.97, .80, .26))): petals(m, r0, r1, n, z, t, y, mat='cloth')
    for s in (-1, 1): m.ball('cloth', .15, s * .36, .0, z + .40, 10, BR, sy=.6); m.ball('cloth', .09, s * .36, -.07, z + .40, 8, BL_, sy=.5); m.ball('gloss', .085, s * .17, -.385, z + .07, 12, DK, sz=1.25, sy=.45); m.ball('vc', .026, s * .17 + .025, -.425, z + .115, 6, WHT, sy=.4); m.ball('cloth', .075, s * .29, -.335, z - .08, 8, (.90, .52, .46), sy=.3)
    m.ball('cloth', .2, 0, -.35, z - .08, 12, BL_, sy=.62, sz=.76); m.ball('gloss', .06, 0, -.485, z - .01, 8, DK, sx=1.3, sy=.6); m.tube('vc', [(a * .13, -.474 + .03 * abs(a), z - .13 - .035 * math.cos(a * 1.57)) for a in np.linspace(-1, 1, 7)], [.011] * 7, 5, DK)
    m.poly('cloth', [(.16, -.345, z + .24), (.29, -.30, z + .22), (.27, -.27, z + .34), (.15, -.315, z + .36)], None, (.50, .58, .72)); [m.tube('vc', [(.15 + .045 * i, -.35, z + .215 + .002 * i), (.155 + .045 * i, -.35, z + .26)], [.005, .005], 4, WHT) for i in range(4)]; return m
def kbody():
    m = Model('u_kbody'); m.lathe('cloth', [(0, -.06), (.22, -.04), (.37, .08), (.43, .28), (.41, .5), (.32, .72), (.2, .84), (.12, .9)], 22, tint=BR); m.ball('cloth', .33, 0, -.155, .36, 16, BL_, sy=.9, sz=1.05)
    m.ball('cloth', .1, 0, .46, .22, 8, BR); m.tube('tin', [(0, .42, .2), (0, .435, .36), (0, .41, .55), (0, .31, .76)], [.014] * 4, 5, (.85, .85, .82)); m.push(0, -.452, .5, rx=.22); m.box('gloss', .3, .015, .17, 0, 0, 0, tint=WHT, seg=99); m.box('vc', .24, .004, .03, 0, -.011, .035, tint=RED_, seg=99); m.box('vc', .2, .004, .02, 0, -.011, -.03, tint=DK, seg=99); m.pop(); return m
def karm():
    """かたが 原点・下むき"""
    m = Model('u_karm'); m.tube('cloth', [(0, 0, .05), (0, 0, -.14), (0, -.01, -.34), (0, -.02, -.44)], [.10, .125, .115, .10], 10, BR); m.ball('cloth', .135, 0, -.03, -.52, 10, WHT, sz=1.05); m.ball('cloth', .05, 0, -.13, -.46, 7, WHT); return m
def kleg():
    m = Model('u_kleg'); m.tube('cloth', [(0, 0, .06), (0, 0, -.1), (0, 0, -.24)], [.15, .16, .145], 10, BR); m.ball('cloth', .17, 0, -.07, -.27, 10, (.62, .24, .20), sy=1.45, sz=.62); return m
def panda():
    """100円で 歩く パンダの のりもの（前＝-y）"""
    m = Model('u_panda'); W_, B_ = (.90, .89, .84), (.13, .12, .14); m.ball('cloth', .40, 0, .05, .64, 16, W_, sy=1.75, sz=.92); m.ball('cloth', .37, 0, -.42, .70, 12, B_, sy=.8); m.ball('cloth', .40, 0, -.86, 1.02, 16, W_, sy=.92)
    for s in (-1, 1): m.ball('cloth', .14, s * .30, -.80, 1.36, 9, B_, sy=.6); m.ball('cloth', .115, s * .16, -1.19, 1.08, 9, B_, sy=.35, sz=1.3); m.ball('gloss', .042, s * .15, -1.225, 1.10, 8, WHT, sy=.5); m.ball('vc', .022, s * .15, -1.245, 1.10, 6, DK, sy=.5); [m.tube('cloth', [(s * .27, y, .62), (s * .29, y - .02, .32), (s * .29, y - .05, .12)], [.17, .155, .15], 10, B_) for y in (-.48, .48)]; m.cyl('tin', .09, .06, s * .29, -.48, .07, 10, tint=DK, ry=PI / 2)
    m.ball('cloth', .13, 0, -1.2, .92, 9, W_, sy=.6, sz=.8); m.ball('vc', .045, 0, -1.285, .96, 7, DK, sx=1.3, sy=.5); m.ball('cloth', .09, 0, .88, .68, 7, W_); m.box('gloss', .5, .55, .12, 0, .12, .98, tint=RED_, seg=99); m.tube('tin', [(-.3, -.42, 1.28), (-.12, -.45, 1.22), (.12, -.45, 1.22), (.3, -.42, 1.28)], [.022] * 4, 6, (.75, .75, .74)); m.tube('tin', [(0, -.45, .9), (0, -.45, 1.22)], [.03, .03], 6, (.75, .75, .74)); m.box('gloss', .24, .2, .3, 0, -.22, 1.12, tint=YEL, seg=99); m.box('vc', .07, .02, .015, 0, -.325 + .43, 1.2, tint=DK, seg=99); return m
def wagon():
    m = Model('u_wagon'); m.box('gloss', 1.5, .9, .75, 0, 0, .78, tint=RED_, seg=99); m.box('gloss', 1.56, .96, .07, 0, 0, 1.18, tint=YEL, seg=99); [m.box('gloss', 1.52, .02, .1, 0, -.455, z, tint=YEL, seg=99) for z in (.5, 1.05)]
    m.box('glass2', 1.1, .7, .75, -.12, 0, 1.6, tint=(.55, .62, .62), seg=99, faces='xXyY'); [m.tube('gloss', [(x, y, 1.2), (x, y, 2.35)], [.035, .035], 6, YEL) for x in (-.7, .7) for y in (-.4, .4)]; r = np.random.default_rng(5)
    [m.ball('gloss', .06, -.12 + r.uniform(-.48, .48), r.uniform(-.28, .28), 1.25 + r.uniform(0, .3), 5, (.97, .92, .72)) for i in range(46)]
    n = 8
    for i in range(n): a, b = -.9 + i * 1.8 / n, -.9 + (i + 1) * 1.8 / n; c = RED_ if i % 2 else WHT; [m.poly('cloth', P, None, tn(c, k)) for s in (-1, 1) for P, k in (([(a, s * .7, 2.3), (b, s * .7, 2.3), (b, 0, 2.75), (a, 0, 2.75)][::-s], 1), ([(a, s * .7, 2.28), (b, s * .7, 2.28), (b, 0, 2.73), (a, 0, 2.73)][::s], .7))]; [m.poly('cloth', P, None, c) for s in (-1, 1) for P in ([(a, s * .7, 2.3), (b, s * .7, 2.3), ((a + b) / 2, s * .71, 2.12)], [(b, s * .7, 2.3), (a, s * .7, 2.3), ((a + b) / 2, s * .71, 2.12)])]
    for s in (-1, 1): m.push(.35, s * .5, .42); [m.tube('gloss', [(.4 * math.cos(a), 0, .4 * math.sin(a)), (.4 * math.cos(a + .4), 0, .4 * math.sin(a + .4))], [.03, .03], 5, YEL) for a in np.arange(16) / 16 * 2 * PI]; [m.tube('gloss', [(0, 0, 0), (.4 * math.cos(a), 0, .4 * math.sin(a))], [.016, .016], 4, YEL) for a in np.arange(8) / 8 * 2 * PI]; m.pop()
    m.tube('wood', [(-.7, 0, .5), (-.72, 0, 0)], [.04, .04], 6, (.5, .34, .22)); return m
def gomi():
    """口を あけた カエルの ごみ箱"""
    m = Model('u_gomi'); G_ = (.40, .62, .34); m.lathe('gloss', [(.30, 0), (.34, .1), (.36, .6), (.34, .74)], 16, tint=G_); m.ball('gloss', .36, 0, .02, .9, 14, G_, sz=.72); [(m.ball('gloss', .11, s * .2, -.08, 1.16, 9, WHT), m.ball('vc', .05, s * .2, -.175, 1.17, 7, DK, sy=.5)) for s in (-1, 1)]; m.ball('vc', .25, 0, -.18, .84, 10, (.16, .05, .06), sy=.72, sz=.5); m.box('gloss', .3, .02, .16, 0, -.365, .34, tint=WHT, seg=99); return m
G = dict(gate=gate, kippu=kippu, meri=meri, uma=uma, cup=cup, obake=obake, cart=cart, khead=khead, kbody=kbody, karm=karm, kleg=kleg, panda=panda, wagon=wagon, gomi=gomi)
if __name__ == '__main__': build(G, 'models17.glb', ('w_',))
