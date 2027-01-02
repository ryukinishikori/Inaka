"""巨人の村：下駄・湯のみ・みかん・お菓子・ござ・ハエたたき・缶・半鐘・虫かご・殺虫剤・草・たんぽぽ・アリ → assets/models16.glb
ほんとうの 大きさ（m）で つくり、ゲームの 中で 10倍に する"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models3 import *
from models4 import build
if 'tone_' not in globals(): tone_ = lambda c, k: tuple(min(1, a * k) for a in c)
WHT, BLK2, RD, STL = (.96, .95, .92), (.07, .07, .08), (.78, .14, .12), (.80, .84, .88)
def geta():
    m = Model('g_geta')
    for s, a in ((-1, -.12), (1, .2)):
        m.push(s * .075, s * .02, 0, 0, 0, a); m.box('wood', .095, .235, .018, 0, 0, .052, tint=(.72, .52, .32), seg=.08); [m.box('wood', .09, .02, .045, 0, y, .022, tint=(.60, .42, .26), seg=.08) for y in (-.045, .06)]
        for t in (-1, 1): m.tube('cloth', [(0, -.062, .061), (t * .012, -.05, .082), (t * .034, .0, .088), (t * .041, .05, .061)], [.006, .0085, .0085, .006], 6, RD)
        m.pop()
    return m
def yunomi():
    m = Model('g_yunomi'); m.lathe('gloss', [(0, 0), (.022, 0), (.023, .006), (.033, .012), (.036, .05), (.036, .088), (.033, .088), (.032, .07), (0, .07)], 20, tint=(.30, .42, .44)); m.cyl('gloss', .032, .002, 0, 0, .074, 20, tint=(.50, .56, .18)); [m.lathe('vc', [(.0366, z), (.0366, z + .004)], 20, tint=(.90, .90, .84)) for z in (.03, .038)]; m.tube('vc', [(-.014, .004, .076), (.012, -.006, .077)], .0016, 5, (.36, .28, .12)); return m
def mikan():
    m = Model('g_mikan'); m.ball('gloss', .036, 0, 0, .029, 16, (.98, .52, .08), sz=.82); m.cyl('vc', .005, .004, 0, 0, .0575, 6, tint=(.3, .42, .14)); [m.poly('cloth', [(0, 0, .058), (.016 * math.cos(a) - .008 * math.sin(a), .016 * math.sin(a) + .008 * math.cos(a), .064), (.034 * math.cos(a), .034 * math.sin(a), .058), (.016 * math.cos(a) + .008 * math.sin(a), .016 * math.sin(a) - .008 * math.cos(a), .064)], None, (.22, .42, .12)) for a in (.4,)]; return m
def kashi():
    """菓子ばち：せんべいと 角砂糖"""
    m = Model('g_kashi'); m.lathe('gloss', [(0, 0), (.05, 0), (.05, .008), (.10, .03), (.125, .05), (.12, .052), (.095, .034), (0, .02)], 24, tint=(.42, .10, .07)); r = np.random.default_rng(2)
    for i in range(9): a = i * 2.4; d = .015 + .007 * i; m.cyl('vc', .038, .007, math.cos(a) * d, math.sin(a) * d, .032 + i * .0055, 14, tint=(.66 + r.uniform(-.05, .05), .38, .16), rx=r.uniform(-.25, .25), ry=r.uniform(-.25, .25))
    return m
    m = Model('g_sato'); m.box('vc', .019, .019, .019, 0, 0, .0095, tint=(.99, .98, .96), seg=.01, k=.02); r = np.random.default_rng(1); [m.box('vc', .0022, .0022, .0022, *(r.uniform(-.009, .009, 2)), .0192, rz=r.uniform(0, 3), tint=(1, 1, 1), seg=9) for _ in range(10)]; return m
def goza():
    m = Model('g_goza'); W, D = 2.2, 1.8; m.box('straw', W, D, .008, 0, 0, .006, tint=(.78, .76, .46), seg=.12); [m.box('cloth', W, .06, .0095, 0, s * (D / 2 - .03), .006, tint=(.70, .16, .14), seg=.3) for s in (-1, 1)]; [m.box('vc', .004, D - .12, .001, x, 0, .0105, tint=(.62, .58, .32), seg=9) for x in np.arange(-W / 2 + .1, W / 2, .1)]; return m
def hae():
    """ハエたたき：にぎる ところが 原点。-y へ のびる"""
    m = Model('g_hae'); m.tube('gloss', [(0, .06, 0), (0, -.10, 0)], .0075, 8, (.16, .42, .72)); m.tube('gloss', [(0, -.1, 0), (0, -.33, .004)], .0035, 6, (.90, .90, .92)); W, L, y0 = .115, .125, -.33
    for i in range(10): x = -W / 2 + W * i / 9; m.box('gloss', .004, L, .003, x, y0 - L / 2, .004, tint=(.20, .62, .78), seg=9)
    for i in range(11): m.box('gloss', W, .004, .003, 0, y0 - L * i / 10, .004, tint=(.20, .62, .78), seg=9)
    [m.box('gloss', .007, L + .007, .005, s * W / 2, y0 - L / 2, .004, tint=(.16, .5, .7), seg=9) for s in (-1, 1)]; [m.box('gloss', W + .007, .007, .005, 0, y, .004, tint=(.16, .5, .7), seg=9) for y in (y0, y0 - L)]; return m
def can():
    m = Model('g_can'); R_, H = .033, .122; m.lathe('gloss', [(R_ - .004, 0), (R_, .006), (R_, H - .010)], 24, tint=(.20, .66, .46)); m.lathe('chrome', [(R_, H - .010), (R_ - .005, H - .001), (R_ - .006, H - .001), (R_ - .007, H - .005), (0, H - .005)], 24, tint=STL); m.lathe('chrome', [(0, .004), (R_ - .008, .002), (R_ - .004, 0)], 24, tint=STL)
    [m.lathe('gloss', [(R_ + .0002, z), (R_ + .0002, z + h)], 24, tint=c) for z, h, c in ((.018, .006, WHT), (.090, .006, WHT), (.030, .003, (.98, .82, .2)))]; m.tube('chrome', [(0, -.016, H - .003), (0, -.004, H - .002)], .003, 6, STL); m.cyl('vc', .007, .001, 0, -.014, H - .0042, 10, tint=(.12, .12, .14)); return m
def hansho():
    """半鐘の 柱。かねは まえ（-y）に つるす"""
    m = Model('g_hansho'); O_ = (.36, .26, .18); [m.tube('wood', [(x, 0, 0), (x * .8, 0, 2.55)], .05, 8, O_) for x in (-.55, .55)]; [m.tube('wood', [(-.62, 0, z), (.62, 0, z)], .04, 7, O_) for z in (.55, 2.4)]; m.tube('wood', [(0, .0, 2.4), (0, 0, 2.46)], .05, 6, O_)
    for s in (-1, 1): a, b, c, d = (-.8, s * .42, 2.56), (.8, s * .42, 2.56), (.8, 0, 2.8), (-.8, 0, 2.8); m.quad('tin', *((a, b, c, d) if s < 0 else (b, a, d, c)), (.30, .40, .42), seg=.5); u = lambda p: (p[0], p[1], p[2] - .03); m.quad('wood', *((u(b), u(a), u(d), u(c)) if s < 0 else (u(a), u(b), u(c), u(d))), O_, seg=.5)
    m.tube('vc', [(0, 0, 2.4), (0, 0, 2.2)], .014, 6, BLK2); m.lathe('copper', [(0, .5), (.06, .5), (.14, .47), (.185, .40), (.20, .2), (.215, .05), (.235, 0), (.215, 0), (.19, .05), (.17, .4), (0, .44)], 22, 0, 0, 1.70, tint=(.46, .40, .20)); [m.lathe('copper', [(r, z), (r + .006, z + .008), (r, z + .016)], 22, 0, 0, 1.70, tint=(.58, .50, .26)) for r, z in ((.213, .1), (.2, .3))]; return m
def kago():
    """虫かご（こびと用）"""
    m = Model('g_kago'); W, D, H = .20, .13, .14; G = (.20, .62, .36); [m.box('gloss', W, D, .012, 0, 0, z, tint=G, seg=9) for z in (.006, H)]
    for i in range(15): x = -W / 2 + .006 + (W - .012) * i / 14; [m.box('gloss', .003, .003, H, x, s * (D / 2 - .004), H / 2, tint=(.94, .94, .90), seg=9) for s in (-1, 1)]
    for i in range(9): y = -D / 2 + .006 + (D - .012) * i / 8; [m.box('gloss', .003, .003, H, s * (W / 2 - .004), y, H / 2, tint=(.94, .94, .90), seg=9) for s in (-1, 1) if not (s > 0 and abs(y) < .035)]
    m.box('gloss', .004, .075, .10, W / 2 + .025, -.055, .055, 0, 0, -.9, tint=G, seg=9); m.tube('gloss', [(-.07, 0, H), (-.06, 0, H + .05), (.06, 0, H + .05), (.07, 0, H)], .005, 7, (.95, .80, .18)); m.ball('vc', .012, -.04, 0, .018, 8, (.5, .76, .24)); m.box('straw', W - .02, D - .02, .012, 0, 0, .016, tint=(.56, .50, .26), seg=.03); return m
def spray():
    m = Model('g_spray'); m.lathe('gloss', [(0, 0), (.032, 0), (.033, .004), (.033, .185), (.028, .20), (.014, .207), (0, .207)], 20, tint=(.95, .80, .14)); [m.lathe('gloss', [(.0334, z), (.0334, z + h)], 20, tint=c) for z, h, c in ((.0, .03, RD), (.15, .03, RD))]; m.cyl('gloss', .013, .026, 0, 0, .219, 12, tint=WHT); m.box('gloss', .012, .03, .012, 0, -.012, .236, tint=RD, seg=9); return m
def zabuton():
    m = Model('g_zabuton'); m.box('cloth', .55, .55, .06, 0, 0, .035, tint=(.42, .16, .30), seg=.12); m.lathe('cloth', [(0, .072), (.012, .068), (0, .064)], 8, tint=(.9, .8, .4)); [m.tube('cloth', [(a * .27, b * .27, .035), (a * .31, b * .31, .02)], [.008, .004], 5, (.9, .8, .4)) for a in (-1, 1) for b in (-1, 1)]; return m
def kusa():
    """草むら：まがった ほそ長い 葉"""
    o = []
    for q, (n, hh) in enumerate(((15, .72), (11, .48))):
        m = Model(f'g_kusa{q + 1}'); r = np.random.default_rng(7 + q)
        for i in range(n):
            a = r.uniform(0, 2 * PI); h = hh * r.uniform(.55, 1.05); b = r.uniform(.12, .5) * h; w = r.uniform(.010, .017); x0, y0 = r.uniform(-.09, .09, 2); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); c = np.array((.34, .52, .16)) * r.uniform(.8, 1.25); P = []
            for k in np.linspace(0, 1, 6): P.append((Vector((x0, y0, 0)) + d * b * k ** 2 + Vector((0, 0, h * (k - .22 * k ** 3))), w * (1 - k ** 2.2) + .0008, tuple(np.clip(c * (.55 + .75 * k), 0, 1))))
            for (p, w0, c0), (e, w1, c1) in zip(P, P[1:]): m.poly('cloth', [p - s * w0, p + s * w0, e + s * w1, e - s * w1], None, [c0, c0, c1, c1])
        if q == 0: [(m.tube('vc', [(x, y, 0), (x + .02, y, .5), (x + .06, y + .02, .78)], [.004, .003, .002], 5, (.46, .56, .24)), [m.ball('vc', .011, x + .03 + .006 * i, y + .004 * i, .60 + i * .024, 6, (.66, .62, .34), sz=1.6) for i in range(8)]) for x, y in ((.02, .03), (-.07, -.05))]
        o.append(m)
    return o
def tampopo():
    m = Model('g_tampopo'); G = (.30, .48, .16)
    for i in range(9):
        a = i * .7; d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); P = [(0, .006, .004), (.05, .016, .02), (.07, .007, .024), (.10, .019, .022), (.12, .008, .018), (.15, .014, .010), (.18, .001, .004)]
        for (r0, w0, z0), (r1, w1, z1) in zip(P, P[1:]): m.poly('cloth', [d * r0 - s * w0 + Vector((0, 0, z0)), d * r0 + s * w0 + Vector((0, 0, z0)), d * r1 + s * w1 + Vector((0, 0, z1)), d * r1 - s * w1 + Vector((0, 0, z1))], None, tuple(np.array(G) * (.8 + .25 * (i % 3))))
    m.tube('vc', [(0, 0, 0), (.01, 0, .12), (.0, .01, .22)], .004, 6, (.56, .62, .30))
    for j, (n, r0, h) in enumerate(((26, .034, .006), (20, .024, .012), (12, .013, .016))):
        for i in range(n): a = 2 * PI * i / n + j * .2; d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)) * .0035; c = Vector((0, .01, .222)); m.poly('cloth', [c - s, c + s, c + d * r0 + s + Vector((0, 0, h)), c + d * r0 - s + Vector((0, 0, h))], None, (.99, .80 + .04 * j, .10))
    m.ball('vc', .010, 0, .01, .217, 8, G, sz=.9); m.tube('vc', [(.03, .02, 0), (.05, .04, .14), (.06, .05, .27)], .0038, 6, (.60, .58, .36)); m.ball('vc', .006, .06, .05, .272, 7, (.5, .42, .28)); r = np.random.default_rng(3)
    for i in range(70):
        d = Vector(r.normal(size=3)).normalized(); c = Vector((.06, .05, .274)); e = c + d * .034; m.tube('vc', [c, e], .0004, 3, (.92, .92, .90)); u = d.orthogonal().normalized(); v = d.cross(u); [m.poly('cloth', [e, e + d * .004 + (u * math.cos(t) + v * math.sin(t)) * .008, e + d * .004 + (u * math.cos(t + .9) + v * math.sin(t + .9)) * .008], None, (.98, .98, .97)) for t in (0, 2.1, 4.2)]
    return m
def ari():
    """アリ（長さ 1）。頭は -y"""
    m = Model('g_ari'); K = (.10, .07, .06); m.ball('gloss', .17, 0, -.33, .24, 12, K, sx=.9, sz=.85); m.ball('gloss', .11, 0, -.06, .24, 10, K, sy=1.5); m.ball('gloss', .045, 0, .13, .24, 8, K); m.ball('gloss', .20, 0, .36, .27, 12, K, sx=.85, sy=1.25, sz=.85)
    for s in (-1, 1):
        for i, (y, a) in enumerate(((-.14, -.5), (-.05, 0), (.04, .5))): d = Vector((s * math.cos(a), math.sin(a), 0)); m.tube('gloss', [Vector((s * .06, y, .22)), Vector((0, y, .36)) + d * .2, Vector((0, y, .0)) + d * .42], [.022, .018, .01], 5, K)
        m.tube('gloss', [(s * .06, -.44, .30), (s * .14, -.60, .46), (s * .12, -.78, .40)], [.016, .013, .009], 5, K); m.ball('gloss', .034, s * .125, -.39, .29, 7, (.35, .32, .30)); m.tube('gloss', [(s * .05, -.47, .18), (s * .07, -.56, .14), (s * .015, -.60, .13)], [.022, .018, .004], 5, (.26, .12, .08))
    return m
G = dict(geta=geta, yunomi=yunomi, mikan=mikan, kashi=kashi, goza=goza, hae=hae, can=can, hansho=hansho, kago=kago, spray=spray, zabuton=zabuton, kusa=kusa, tampopo=tampopo, ari=ari)
if __name__ == '__main__': build(G, 'models16.glb', ('w_',))
