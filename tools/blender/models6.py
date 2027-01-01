"""家まわりの小物・展望台・滝 → assets/models6.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models4 import *
ST6, DK = (.72, .74, .76), (.2, .21, .22)
def aircon():
    m = Model('aircon'); m.box('vc', .82, .3, .62, 0, 0, .4, tint=(.88, .88, .85), seg=9).box('vc', .84, .32, .03, 0, 0, .72, tint=(.8, .8, .77), seg=9)
    m.cyl('vc', .235, .02, -.11, -.155, .41, 18, tint=(.16, .17, .18), rx=PI / 2)
    for i in range(9): m.box('vc', .46, .012, .012, -.11, -.172, .21 + i * .05, tint=(.72, .72, .7), seg=9, faces='yzZ')
    m.cyl('vc', .06, .03, -.11, -.17, .41, 10, tint=(.75, .75, .72), rx=PI / 2); m.box('vc', .2, .012, .5, .3, -.155, .4, tint=(.8, .8, .78), seg=9, faces='yxX')
    for s in (-.3, .3): m.box('concrete', .1, .36, .09, s, 0, .045, seg=9)
    m.tube('vc', [(.42, .05, .3), (.52, .1, .3), (.54, .19, .5), (.54, .2, 2.1), (.5, .26, 2.16)], .035, 6, (.86, .84, .78)); return m
def propane():
    m = Model('propane'); m.box('concrete', 1.05, .5, .1, 0, 0, .05, seg=9)
    for s in (-.25, .25):
        m.lathe('gloss', [(.17, .1), (.185, .16), (.185, 1.05), (.15, 1.2), (.06, 1.27), (.001, 1.27)], 14, s, 0, 0, tint=(.56, .58, .58))
        m.cyl('vc', .09, .1, s, 0, 1.3, 10, tint=(.5, .5, .5)); m.box('vc', .14, .01, .2, s, -.187, .78, tint=(.82, .14, .1), seg=9, faces='y')
    m.tube('vc', [(-.25, 0, 1.36), (-.25, .1, 1.5), (0, .18, 1.55), (.25, .1, 1.5), (.25, 0, 1.36)], .016, 5, (.75, .55, .2)); m.cyl('vc', .07, .1, 0, .2, 1.55, 10, tint=(.6, .62, .64)); m.tube('vc', [(0, .22, 1.5), (0, .24, .3)], .02, 5, (.7, .7, .68)); m.box('vc', 1.0, .02, .03, 0, .1, .8, tint=(.5, .5, .5), seg=9); return m
def meter():
    m = Model('meter'); m.box('vc', .3, .14, .42, 0, 0, 1.75, tint=(.72, .73, .72), seg=9).box('glass', .2, .02, .16, 0, -.075, 1.84, tint=(.35, .4, .42), seg=9).tube('vc', [(0, .03, 1.96), (0, .04, 3.0)], .022, 5, (.66, .66, .64)).box('vc', .24, .12, .24, .45, 0, .62, tint=(.8, .78, .7), seg=9).tube('vc', [(.45, .02, .5), (.45, .02, .05)], .02, 5, (.66, .66, .64)); return m
def gutter():
    m = Model('gutter'); m.tube('vc', [(0, -.5, 2.95), (0, -.16, 2.72), (0, 0, 2.5), (0, 0, .12), (.0, -.14, .05)], .035, 7, (.5, .44, .38)); [m.box('vc', .1, .06, .02, 0, .02, z, tint=(.35, .32, .3), seg=9) for z in (.7, 1.7)]; return m
def gatepost():
    m = Model('gatepost'); m.box('masonry', .5, .38, 1.35, 0, 0, .67, seg=.5).box('stone', .56, .44, .07, 0, 0, 1.38, seg=9); m.box('wood', .26, .03, .13, 0, -.2, 1.12, tint=(1.3, 1.15, .9), seg=9); m.box('vc', .3, .05, .2, 0, -.2, .82, tint=(.62, .12, .1), seg=9).box('vc', .24, .02, .025, 0, -.23, .87, tint=DK, seg=9); m.cyl('glowbox', .07, .16, .0, 0, 1.5, 10, tint=(1, .95, .85)); return m
def pots():
    m = Model('pots'); r = np.random.default_rng(3); cols = [(.85, .2, .25), (.95, .75, .2), (.95, .95, .95), (.55, .35, .8), (.95, .5, .65)]
    for i, (x, y, s) in enumerate([(-.75, 0, .17), (-.36, .08, .14), (-.02, -.04, .2), (.4, .06, .15), (.78, -.02, .18)]):
        m.lathe('vc', [(s * .68, 0), (s, s * 1.4), (s * 1.06, s * 1.4), (s * 1.06, s * 1.55), (s * .9, s * 1.5), (.001, s * 1.42)], 10, x, y, 0, tint=[(.62, .32, .2), (.35, .38, .42), (.6, .3, .18), (.8, .78, .72), (.55, .28, .17)][i])
        for k in range(14):
            a, q = r.uniform(0, 6.28), r.uniform(.02, s * 1.05); z = s * 1.5 + r.uniform(.05, .42); g = r.uniform(.7, 1.2); px, py = x + np.cos(a) * q, y + np.sin(a) * q; d = np.array([np.cos(a), np.sin(a)]) * .09; m.poly('cloth', [(px, py, z - .07), (px + d[0] - d[1] * .5, py + d[1] + d[0] * .5, z), (px + d[0] * 2, py + d[1] * 2, z + .02), (px + d[0] + d[1] * .5, py + d[1] - d[0] * .5, z)], None, (.16 * g, .36 * g, .1 * g))
            if k % 3 == 0: m.cyl('vc', .035, .03, px, py, z + .05, 6, tint=cols[(i + k) % 5])
    return m
def planter():
    m = Model('planter'); r = np.random.default_rng(5); m.box('vc', .68, .22, .2, 0, 0, .1, tint=(.48, .28, .2), seg=9).box('vc', .62, .17, .02, 0, 0, .2, tint=(.2, .15, .1), seg=9)
    for k in range(34):
        a = r.uniform(0, 6.28); x, y, z = r.uniform(-.3, .3), r.uniform(-.1, .1), r.uniform(.22, .48); g = r.uniform(.7, 1.3); c, s = np.cos(a) * .08, np.sin(a) * .08; m.poly('cloth', [(x, y, z - .07), (x + c - s * .5, y + s + c * .5, z), (x + c * 2, y + s * 2, z + .03), (x + c + s * .5, y + s - c * .5, z)], None, (.18 * g, .4 * g, .1 * g))
        if k % 4 == 0: m.cyl('vc', .03, .02, x, y, z + .06, 6, tint=[(.95, .3, .35), (.98, .85, .3), (.98, .98, .95)][k % 3])
    return m
def antenna():
    m = Model('antenna'); m.tube('chrome', [(0, 0, 0), (0, 0, 2.3)], .022, 6); m.tube('chrome', [(-.75, 0, 2.15), (.75, 0, 2.15)], .014, 5)
    for i in range(9): x = -.7 + i * .17; L = .34 - i * .014; m.tube('chrome', [(x, -L, 2.15), (x, L, 2.15)], .007, 4)
    for a in (0, 2.1, 4.2): m.tube('vc', [(0, 0, 1.5), (np.cos(a) * .9, np.sin(a) * .9, 0)], .004, 3, DK)
    return m
def dish2():
    m = Model('bsdish'); m.tube('vc', [(0, 0, 0), (0, -.3, 0), (0, -.34, .25)], .02, 6, (.7, .7, .7)); m.push(0, -.38, .3, -.5, 0, 0); n = 16; c = (0, .07, 0)
    for i in range(n): a, b = i / n * 2 * PI, (i + 1) / n * 2 * PI; P = lambda t: (np.cos(t) * .24, 0, np.sin(t) * .26); m.poly('vc', [c, P(a), P(b)], None, (.86, .86, .84)); m.poly('vc', [c, P(b), P(a)], None, (.7, .7, .68))
    m.tube('vc', [(0, 0, -.22), (0, -.26, 0)], .012, 5, DK); m.box('vc', .06, .1, .06, 0, -.28, 0, tint=(.6, .6, .6), seg=9); m.pop(); return m
def sudare():                                                       # まどに かけた すだれ
    m = Model('sudare'); r = np.random.default_rng(8)
    for i in range(26): g = r.uniform(.8, 1.12); m.box('vc', 1.7, .012, .052, 0, 0, 2.0 - i * .058, tint=(.72 * g, .58 * g, .34 * g), seg=9, faces='yYzZ')
    for x in (-.7, 0, .7): m.box('vc', .012, .02, 1.5, x, -.008, 1.27, tint=(.4, .3, .2), seg=9, faces='yxX')
    return m
def goya():                                                         # 緑のカーテン
    m = Model('goya'); r = np.random.default_rng(9)
    for x in (-1.2, 0, 1.2): m.tube('vc', [(x, -.55, .2), (x, .1, 2.55)], .012, 4, (.3, .45, .28)); m.box('vc', .7, .24, .22, x * .85, -.6, .11, tint=(.5, .3, .22), seg=9)
    for k in range(330):
        x, t = r.uniform(-1.3, 1.3), r.uniform(0, 1) ** .8; y, z = -.55 + .65 * t + r.uniform(-.07, .05), .22 + 2.35 * t; a = r.uniform(-.9, .9); s = r.uniform(.08, .13); g = r.uniform(.7, 1.35); c, q = np.cos(a) * s, np.sin(a) * s
        m.poly('cloth', [(x, y, z + s), (x - c, y - .03 - q * .4, z + s * .1), (x - c * .5, y - .05, z - s), (x + c * .5, y - .05, z - s), (x + c, y - .02 + q * .4, z + s * .1)], None, (.17 * g, .40 * g, .10 * g))
    for k in range(6): x, t = r.uniform(-1, 1), r.uniform(.3, .9); m.tube('vc', [(x, -.62 + .65 * t, .2 + 2.3 * t), (x + .01, -.63 + .65 * t, .2 + 2.3 * t - .22)], .032, 6, (.3, .5, .16))
    for k in range(8): x, t = r.uniform(-1.2, 1.2), r.uniform(.2, .95); m.cyl('vc', .035, .015, x, -.63 + .65 * t, .2 + 2.3 * t, 6, tint=(.95, .82, .15), rx=PI / 2)
    return m
def gomi():
    m = Model('gomi'); [m.box('vc', .03, .03, .9, x, y, .45, tint=(.3, .45, .35), seg=9) for x in (-.9, .9) for y in (-.45, .45)]; [m.box('vc', 1.83, .03, .03, 0, y, z, tint=(.3, .45, .35), seg=9) for y in (-.45, .45) for z in (.06, .9)]; [m.box('vc', .03, .93, .03, x, 0, z, tint=(.3, .45, .35), seg=9) for x in (-.9, .9) for z in (.06, .9)]
    for s in (-1, 1): m.poly('net', [(-.9, s * .45, .05), (.9, s * .45, .05), (.9, s * .45, .9), (-.9, s * .45, .9)], None, (.3, .55, .4))
    for x, y, s, c in ((-.5, 0, .28, (.86, .88, .86)), (0, .05, .32, (.9, .9, .88)), (.45, -.05, .27, (.55, .68, .82))): m.cyl('gloss', s, s * 1.3, x, y, s * .65, 9, tint=c).cyl('gloss', s * .45, s * .5, x, y, s * 1.5, 7, tint=c)
    m.box('vc', .5, .02, .34, 0, -.48, .68, tint=(.95, .95, .9), seg=9); m.box('vc', .42, .025, .05, 0, -.48, .76, tint=(.1, .45, .25), seg=9); return m
def manhole():
    m = Model('manhole'); m.cyl('vc', .36, .012, 0, 0, .006, 22, tint=(.3, .29, .28)); m.cyl('vc', .31, .014, 0, 0, .008, 22, tint=(.4, .39, .37)); [m.box('vc', .05, .22, .004, np.cos(a) * .17, np.sin(a) * .17, .017, tint=(.24, .23, .22), seg=9, faces='Z') for a in np.arange(8) * PI / 4]; return m
def hose():
    m = Model('hose'); m.cyl('vc', .05, .8, 0, 0, .4, 8, tint=(.62, .64, .64)); m.tube('chrome', [(0, -.04, .72), (0, -.16, .74), (0, -.17, .66)], .015, 6); m.box('concrete', .5, .5, .08, 0, -.15, .04, seg=9)
    for k in range(4): m.tube('vc', [(np.cos(a) * (.16 + k * .012) + .3, np.sin(a) * (.16 + k * .012) - .1, .05 + k * .03) for a in np.linspace(0, 2 * PI, 17)], .014, 5, (.2, .5, .75))
    m.cyl('vc', .15, .24, -.3, -.2, .12, 12, tint=(.25, .45, .72)); return m
# ---------------- 展望台 ----------------
def rail6(m, pts, z, step=1.5):
    for a, b in zip(pts, pts[1:]):
        L = np.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / step)); an = np.arctan2(b[1] - a[1], b[0] - a[0])
        for i in range(n + 1): t = i / n; m.box('wood', .11, .11, 1.12, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z + .56, seg=9, tint=(1.15, 1.05, .9), faces='xXyYZ')
        m.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, 0, 0, an); m.box('wood', L + .12, .15, .07, 0, 0, 1.14, seg=3, tint=(1.3, 1.15, .95)); [m.box('wood', L, .05, .09, 0, 0, h, seg=3, tint=(1.1, 1, .85), faces='yYZz') for h in (.35, .62, .89)]; m.pop()
def lookout():
    """2階だての木の展望台。下は 10×7、上は 7×5（高さ 3.4）。北が町の反対側"""
    m = Model('lookout'); W = (1.25, 1.1, .9)
    for i in range(24): m.box('wood', .4, 7, .09, -4.8 + i * .417, 0, .32, seg=3, tint=tuple(c * (.88 + .24 * ((i * 7) % 5) / 5) for c in W), faces='xXyYZ')
    m.box('wood', 10.1, .2, .24, 0, -3.5, .2, seg=3, tint=W).box('wood', 10.1, .2, .24, 0, 3.5, .2, seg=3, tint=W)
    for x in (-4.7, 0, 4.7):
        for y in (-3.3, 3.3): m.box('concrete', .5, .5, 3, x, y, -1.4, seg=2)
    for i in range(18): m.box('wood', .38, 5, .09, -3.3 + i * .39, 0, 3.72, seg=3, tint=tuple(c * (.88 + .24 * ((i * 5) % 7) / 7) for c in W))
    for x in (-3.35, 0, 3.35):
        for y in (-2.35, 2.35): m.box('wood', .24, .24, 6.5, x, y, 3.55, seg=3, tint=(1, .9, .74), faces='xXyY')
        m.box('wood', .18, 5.2, .26, x, 0, 3.53, seg=3, tint=(1, .9, .74))
    for y in (-2.35, 2.35): m.box('wood', 7.3, .18, .26, 0, y, 3.53, seg=3, tint=(1, .9, .74)); m.box('wood', 7.9, .18, .24, 0, y, 6.7, seg=3, tint=(1, .9, .74))
    hip(m, 9.2, 6.8, 6.8, 1.5, mat='roof')
    for i in range(16): x = 8.05 - i * .285; m.box('wood', .32, 1.3, .06, x, 1.7, .36 + (i + 1) * .213, seg=3, tint=W)                    # 階段（東から のぼる）
    for y in (1.02, 2.38): m.push(5.9, y, 2.02, 0, np.arctan2(3.4, 4.56), 0); m.box('wood', 5.7, .08, .26, 0, 0, 0, seg=3, tint=(1, .9, .74)); m.box('wood', 5.7, .07, .07, 0, 0, 1.0, seg=3, tint=(1.3, 1.15, .95)); m.pop()
    for y in (1.02, 2.38):
        for x, z in ((7.9, .36), (6.3, 1.55), (4.7, 2.75)): m.box('wood', .09, .09, 1.1, x, y, z + .5, seg=9, tint=(1.15, 1.05, .9), faces='xXyY')
    rail6(m, [(5, 3.5), (-5, 3.5), (-5, -3.5), (5, -3.5)], .36); rail6(m, [(3.5, 1.0), (3.5, -2.5), (-3.5, -2.5), (-3.5, 2.5), (3.5, 2.5)], 3.76)
    return m
def scope():                                                        # 100円の 望遠鏡
    m = Model('scope'); m.cyl('gloss', .17, .06, 0, 0, .03, 14, tint=(.2, .32, .5)).cyl('gloss', .06, 1.05, 0, 0, .55, 12, tint=(.25, .4, .62)).box('gloss', .24, .2, .2, 0, 0, 1.12, tint=(.85, .86, .88), seg=9).box('vc', .05, .01, .07, .06, -.102 + .2, 1.12, tint=DK, seg=9); m.push(0, 0, 1.32, 0, 0, 0)
    for s in (-.09, .09): m.cyl('gloss', .075, .5, s, -.03, 0, 12, tint=(.85, .86, .88), rx=PI / 2).cyl('vc', .06, .02, s, -.285, 0, 12, tint=(.05, .07, .1), rx=PI / 2).cyl('vc', .045, .08, s, .25, 0, 10, tint=DK, rx=PI / 2)
    m.pop(); return m
def panorama():                                                     # 景色の 案内板
    m = Model('panorama'); [m.box('wood', .1, .1, .95, x, .05, .47, seg=9) for x in (-.85, .85)]; m.push(0, 0, 1.0, -.55, 0, 0); m.box('boards', 2.1, .05, .75, 0, 0, 0, seg=2); m.box('vc', 1.96, .02, .62, 0, -.032, 0, tint=(.66, .82, .92), seg=9); r = np.random.default_rng(1)
    for c, h, q in (((.36, .52, .62), .1, 1), ((.26, .42, .34), .0, 2)):
        for i in range(14): x = -.96 + i * .138; a, b = h + .07 * np.sin(i * 1.3 + q * 2), h + .07 * np.sin(i * 1.3 + 1.3 + q * 2); m.poly('vc', [(x, -.045 - q * .002, -.3), (x + .138, -.045 - q * .002, -.3), (x + .138, -.045 - q * .002, b), (x, -.045 - q * .002, a)], None, c)
    for i in range(7): x = -.8 + i * .27; m.box('vc', .17, .004, .05, x, -.053, .2 - (i % 2) * .09, tint=(.98, .97, .92), seg=9, faces='y'); m.box('vc', .006, .004, .16, x, -.053, .06, tint=(.2, .2, .2), seg=9, faces='y')
    m.pop(); return m
def wishbell():                                                     # 見晴らしの 鐘
    m = Model('wishbell'); [m.box('gloss', .12, .12, 2.5, x, 0, 1.25, tint=(.92, .93, .94), seg=9) for x in (-.7, .7)]; m.tube('gloss', [(-.7, 0, 2.45), (-.4, 0, 2.8), (0, 0, 2.92), (.4, 0, 2.8), (.7, 0, 2.45)], .07, 8, (.92, .93, .94)); m.cyl('copper', .17, .28, 0, 0, 2.4, 14, tint=(1.5, 1.2, .5)).cyl('copper', .23, .07, 0, 0, 2.24, 14, tint=(1.5, 1.2, .5)); m.tube('straw', [(0, 0, 2.25), (0, 0, 1.3)], .018, 5, (.9, .3, .25)); m.box('stone', 2, .7, .12, 0, 0, .06, seg=1); return m
G6 = {f.__name__: f for f in (aircon, propane, meter, gutter, gatepost, pots, planter, antenna, dish2, sudare, goya, gomi, manhole, hose, lookout, scope, panorama, wishbell)}
if __name__ == '__main__': build(G6, 'models6.glb', ())
