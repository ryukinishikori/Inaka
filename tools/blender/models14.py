"""町はずれの 金物屋「日向組」と、そこで 買える いかつい 武器 → assets/models14.glb
武器は にぎる ところが 原点で、+z へ のびる（w_bat と 同じ）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models5 import *
from models10 import *
from models3 import *
from models4 import build, face, win, hip
import models5
if 'tone_' not in globals(): tone_ = lambda c, k: tuple(min(1, a * k) for a in c)
IRN, STL, GLD, BLK2, RD = (.20, .21, .23), (.80, .84, .88), (.92, .72, .26), (.07, .07, .08), (.66, .10, .10)
def blade(m, mat, L, w, t, bend, z0, tint, tip=.12, back=None, n=12):
    """そった 刃。+x が 刃、-x が みね"""
    P = []
    for i in range(n + 1): k = i / n; z = z0 + L * k; c = -bend * (k ** 2); q = 1 if k < 1 - tip else max(.02, (1 - k) / tip); P.append((c, z, w * q))
    for (c0, a0, w0), (c1, a1, w1) in zip(P, P[1:]):
        o0, o1, e0, e1 = c0 - w / 2, c1 - w / 2, c0 - w / 2 + w0, c1 - w / 2 + w1
        for s in (-1, 1):
            q = [(o0, s * t, a0), (e0, s * .001, a0), (e1, s * .001, a1), (o1, s * t, a1)]; m.poly(mat, q if s < 0 else q[::-1], None, tint)
        m.poly(mat, [(o0, t, a0), (o0, -t, a0), (o1, -t, a1), (o1, t, a1)], None, back or tint)
def wrap(m, r, z0, z1, a, b, n=7):                                          # つかの ひし形 もよう
    m.cyl('vc', r, z1 - z0, 0, 0, (z0 + z1) / 2, 10, tint=a)
    for i in range(n): z = z0 + (z1 - z0) * (i + .5) / n; [m.box('vc', r * 1.1, .004, .016, 0, s * r, z, 0, s * .6 * (1 if i % 2 else -1), 0, tint=b, seg=9) for s in (-1, 1)]
def chain(m, pts, r=.03, w=.012, tint=STL):
    pts = [Vector(p) for p in pts]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = (b - a).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u); u = v if i % 2 else u; L = (b - a).length * .72; c = (a + b) / 2
        m.tube('chrome', [c + d * (math.cos(t) * L) + u * (math.sin(t) * r) for t in np.linspace(0, 2 * PI, 9)], w, 5, tint)
def spikes(m, prof, n, L, tint, rows, tw=.5, mat='chrome'):
    for j, (z, r) in enumerate(prof):
        for i in range(rows): a = 2 * PI * (i + tw * j) / rows; d = Vector((math.cos(a), math.sin(a), 0)); m.tube(mat, [d * (r - .01) + Vector((0, 0, z)), d * (r + L) + Vector((0, 0, z))], [n, n * .15], 5, tint)
def weapons():
    o = []; M = lambda n: (o.append(Model(n)), o[-1])[1]
    m = M('w_bokuto'); P = [(-.05 * (k ** 2), 0, -.2 + 1.16 * k) for k in np.linspace(0, 1, 12)]; m.tube('wood', P, [.02] + [.021] * 4 + [.019] * 5 + [.014, .004], 8, (.60, .36, .20)); m.lathe('wood', [(.022, .07), (.046, .075), (.046, .09), (.022, .095)], 14, tint=(.46, .26, .15)); m.cyl('vc', .0225, .05, 0, 0, -.02, 8, tint=RD)
    m = M('w_harisen'); n = 15                                              # 特大ハリセン：じゃばらの 紙を ガムテープで まいた もの
    for i in range(n):
        a0, a1 = (-.5 + i / n) * .62, (-.5 + (i + 1) / n) * .62; y0, y1 = (.035 if i % 2 else -.035), (-.035 if i % 2 else .035); q = [(math.sin(a0) * .12, y0 * .3, .12), (math.sin(a1) * .12, y1 * .3, .12), (math.sin(a1) * 1.32, y1, math.cos(a1) * 1.32), (math.sin(a0) * 1.32, y0, math.cos(a0) * 1.32)]
        c = (.97, .96, .92) if i % 2 else (.90, .89, .84); m.poly('vc', q, None, c).poly('vc', q[::-1], None, c)
        e = [(math.sin(a) * r, y * (r / 1.32) * 1.02, math.cos(a) * r) for a, y, r in ((a0, y0, 1.2), (a1, y1, 1.2), (a1, y1, 1.322), (a0, y0, 1.322))]; m.poly('vc', e, None, RD).poly('vc', e[::-1], None, RD)
    m.cyl('vc', .04, .36, 0, 0, .0, 10, tint=(.72, .60, .40)).cyl('vc', .046, .06, 0, 0, .15, 10, tint=(.84, .72, .50))
    m = M('w_kugibat'); m.lathe('wood', [(0, -.18), (.034, -.17), (.024, -.13), (.024, .2), (.05, .5), (.058, .8), (.04, .9), (0, .91)], 12, tint=(.34, .22, .15)); wrap(m, .027, -.12, .16, (.12, .11, .12), (.55, .12, .10)); spikes(m, [(z, .048 + (z - .45) * .03) for z in (.46, .54, .62, .70, .78, .85)], .009, .085, STL, 6)
    for j in range(3): m.tube('chrome', [(math.cos(a) * .066, math.sin(a) * .066, .5 + j * .12 + a * .012) for a in np.linspace(0, 2 * PI, 13)], .005, 4, (.55, .50, .46))
    m = M('w_kusari'); m.cyl('wood', .02, .62, 0, 0, .12, 8, tint=(.42, .27, .17)); wrap(m, .022, -.16, .1, BLK2, (.5, .5, .5), 5); P = [(.0, .40), (.16, .46), (.30, .44), (.42, .34), (.48, .22)]; Q_ = [(.0, .33), (.15, .385), (.27, .37), (.38, .29), (.48, .22)]
    for (a, b), (c, d) in zip(zip(P, P[1:]), zip(Q_, Q_[1:])): q = [(a[0], 0, a[1]), (b[0], 0, b[1]), (d[0], 0, d[1]), (c[0], 0, c[1])]; [m.poly('chrome', [(x, s * .006, z) for x, _, z in (q if s > 0 else q[::-1])], None, STL) for s in (-1, 1)]
    m.box('chrome', .07, .05, .09, 0, 0, .37, tint=IRN, seg=9); chain(m, [(0, 0, -.2), (.02, .03, -.27), (.06, .05, -.34), (.1, .04, -.41), (.13, 0, -.48), (.13, -.04, -.55)], .018, .006, (.55, .57, .6)); m.lathe('chrome', [(0, -.66), (.045, -.63), (.05, -.58), (0, -.555)], 8, .13, -.04, 0, tint=IRN)
    m = M('w_fundo'); m.lathe('chrome', [(0, -.11), (.1, -.05), (.1, .05), (0, .11)], 8, tint=IRN); spikes(m, [(0, .09)], .02, .08, STL, 8)
    m = M('w_katana'); blade(m, 'chrome', 1.02, .042, .0045, .085, .12, (.86, .90, .95), .08, (.45, .48, .55), 14); m.lathe('gloss', [(.018, .085), (.062, .09), (.066, .10), (.062, .11), (.018, .115)], 20, tint=GLD); wrap(m, .019, -.2, .085, (.10, .07, .09), (.78, .12, .14), 9); m.cyl('gloss', .022, .03, 0, 0, -.21, 10, tint=GLD)
    for s in (-1, 1): m.poly('glow', [(-.004, s * .0052, .2), (.006, s * .0052, .2), (-.060, s * .0042, .98), (-.066, s * .0042, .98)][::s], None, (.45, .75, 1))
    m = M('w_kanabo'); m.lathe('chrome', [(0, -.3), (.06, -.28), (.06, -.24), (.034, -.22), (.034, .14), (.07, .22), (.125, .6), (.15, 1.15), (.155, 1.32), (.12, 1.42), (0, 1.46)], 8, tint=IRN); wrap(m, .038, -.2, .12, (.30, .10, .10), (.1, .1, .1), 6)
    for j, z in enumerate(np.linspace(.42, 1.34, 7)): r = .10 + (z - .4) * .058; [m.lathe('chrome', [(.038, 0), (.030, .02), (0, .055)], 6, math.cos(a) * r, math.sin(a) * r, z, 0, PI / 2, 0, tint=(.56, .58, .62)) if False else m.ball('chrome', .034, math.cos(a) * r, math.sin(a) * r, z, 6, (.56, .58, .62)) for a in [2 * PI * (i + .5 * (j % 2)) / 8 for i in range(8)]]
    for z in (.3, 1.36): m.lathe('gloss', [(.085 if z < 1 else .15, z), (.10 if z < 1 else .165, z + .02), (.085 if z < 1 else .15, z + .04)], 8, tint=GLD)
    m = M('w_chain')                                                        # チェーンソー（にぎりの うしろに エンジン）
    m.box('gloss', .17, .2, .34, 0, 0, .1, tint=(.95, .36, .06), seg=9).box('gloss', .14, .16, .1, -.02, 0, .3, tint=(.14, .14, .15), seg=9).cyl('vc', .07, .02, 0, -.11, .1, 14, tint=(.85, .85, .82), rx=PI / 2).cyl('chrome', .03, .09, .07, .07, .31, 8, tint=(.5, .5, .5))
    m.tube('vc', [(-.1, 0, -.06), (-.2, 0, .0), (-.2, 0, .2), (-.1, 0, .28)], .018, 7, BLK2); m.tube('vc', [(0, .1, .2), (0, .22, .22), (0, .22, .05), (0, .1, .03)], .018, 7, BLK2)
    m.box('chrome', .13, .012, .95, .0, 0, .80, tint=(.74, .77, .80), seg=9); m.cyl('chrome', .065, .012, 0, 0, 1.275, 14, tint=(.74, .77, .80), rx=PI / 2)
    E = [(.072, z) for z in np.linspace(.36, 1.27, 15)] + [(math.sin(a) * .075, 1.275 + math.cos(a) * .075) for a in np.linspace(1.2, -1.2, 6)] + [(-.072, z) for z in np.linspace(1.27, .36, 15)]
    for i, (x, z) in enumerate(E): m.box('chrome', .03, .03, .034, x, 0, z, tint=IRN if i % 2 else STL, seg=9); m.tube('chrome', [(x, 0, z), (x * 1.42 if abs(x) > .05 else x * 1.3, 0, z + (.03 if z < 1.28 else .045))], [.011, .002], 4, STL)
    m = M('w_denchu'); m.lathe('concrete', [(0, -1.1), (.17, -1.1), (.115, 5.0), (0, 5.0)], 12, tint=(.92, .92, .90))             # 電柱まるごと 1本
    for z, w in ((4.55, 1.5), (4.1, 1.2)): m.box('chrome', w, .07, .07, 0, -.13, z, tint=(.62, .64, .66), seg=9); [m.lathe('gloss', [(.03, 0), (.055, .03), (.03, .06), (.05, .09), (0, .13)], 8, x * w, -.13, z + .03, tint=(.93, .93, .90)) for x in (-.45, -.18, .18, .45)]
    m.cyl('hull', .24, .62, .36, 0, 3.4, 14, tint=(.72, .75, .76)); [m.tube('gloss', [(.36 + x, 0, 3.7), (.36 + x, 0, 3.86)], [.035, .02], 7, (.45, .22, .14)) for x in (-.1, .1)]
    for i, (x, c) in enumerate(((-.67, .4), (.67, -.5), (.2, .7))): m.tube('vc', [(x, -.13, 4.62), (x + c * .3, -.2, 4.2), (x + c * .7, -.1, 3.7), (x + c, .1, 3.3)], .016, 5, BLK2); m.ball('glow', .05, x + c, .1, 3.3, 6, (.6, .85, 1))
    for z in np.linspace(.9, 3.1, 7): m.cyl('chrome', .012, .5, 0, 0, z, 5, tint=(.6, .6, .6), ry=PI / 2)
    for i in range(6): m.lathe('vc', [(.1655 - i * .0016, -.2 + i * .16), (.1645 - i * .0016, -.04 + i * .16)], 12, tint=(.95, .78, .10) if i % 2 else BLK2)
    m = M('w_tekkyu'); m.cyl('vc', .03, .5, 0, 0, -.05, 8, tint=(.14, .13, .13)); m.cyl('gloss', .045, .05, 0, 0, .2, 10, tint=(.95, .75, .10)); chain(m, [(0, 0, .24 + i * .115) for i in range(11)], .042, .014); m.ball('chrome', .46, 0, 0, 1.92, 20, (.17, .18, .20)); m.lathe('chrome', [(.09, 1.42), (.07, 1.50)], 8, tint=IRN); m.lathe('vc', [(.4601, 1.84), (.4655, 1.92), (.4601, 2.0)], 20, tint=(.95, .75, .10))
    m = M('w_tama'); m.ball('chrome', .9, 0, 0, 0, 20, (.17, .18, .20)); m.lathe('vc', [(.9, -.16), (.912, 0), (.9, .16)], 20, tint=(.95, .75, .10))
    m = M('w_ryuken'); L = 1.95                                              # 昇り龍の 大剣：はばの ひろい 刃に、龍が まきつく
    blade(m, 'chrome', L, .34, .024, .10, .34, (.34, .30, .40), .16, (.12, .10, .14), 16)
    for s in (-1, 1): q = [(-.02, s * .0255, .42), (.06, s * .018, .42), (-.03, s * .018, 1.95), (-.10, s * .0225, 1.95)]; m.poly('glow', q[::s], None, (1, .30, .08))
    H = [(math.cos(a) * .20 - .05 * k * k, math.sin(a) * .085, .2 + k * 1.55) for k in np.linspace(0, 1, 46) for a in [k * 15]]; m.tube('gloss', H, [.046 * (1 - .75 * abs(k - .25) ** 1.2) for k in np.linspace(0, 1, 46)], 8, GLD)
    for i in range(2, 44, 2): a, b = Vector(H[i]), Vector(H[i + 1]); d = Vector((a.x, a.y * 2, 0)).normalized(); m.tube('gloss', [a + d * .03, a + d * .09 + Vector((0, 0, .03))], [.016, .002], 4, (.80, .22, .10))
    hx = H[-1]; m.push(hx[0], hx[1] - .02, hx[2] + .04, .2, .35, 0); m.box('gloss', .09, .10, .16, 0, 0, .04, tint=GLD, seg=9).box('gloss', .06, .07, .11, 0, -.005, .16, tint=GLD, seg=9).box('gloss', .05, .03, .1, 0, -.05, .13, .3, tint=(.8, .6, .2), seg=9); [m.tube('gloss', [(s * .03, .03, .0), (s * .07, .07, -.06), (s * .07, .12, -.14)], [.014, .01, .002], 5, (.95, .92, .8)).ball('glow', .016, s * .045, -.03, .1, 6, (1, .25, .1)) for s in (-1, 1)]; m.pop()
    m.lathe('gloss', [(.03, .26), (.16, .28), (.19, .32), (.15, .36), (.03, .37)], 8, tint=GLD); wrap(m, .034, -.34, .26, (.10, .06, .08), GLD, 10); m.lathe('gloss', [(0, -.44), (.055, -.41), (.06, -.37), (.03, -.34)], 10, tint=GLD); m.ball('glow', .035, 0, 0, -.45, 8, (1, .3, .1))
    return o
DK, PL = (.20, .17, .16), (.93, .91, .86)
def chochin(m, x, y, z, s=1.0, c=(1, .90, .74)):                            # 組の ちょうちん
    m.push(x, y, z); m.lathe('glowbox', [(.10 * s, -.30 * s), (.19 * s, -.22 * s), (.22 * s, -.1 * s), (.225 * s, 0), (.22 * s, .1 * s), (.19 * s, .22 * s), (.10 * s, .30 * s)], 14, tint=c); [m.cyl('vc', .115 * s, .05 * s, 0, 0, q * .32 * s, 12, tint=BLK2) for q in (-1, 1)]; m.tube('vc', [(0, 0, .34 * s), (0, 0, .48 * s)], .012, 4, BLK2); m.pop()
def kumi():
    """日向組：はば 25・おくゆき 21。門は 手前(-y)。原点は しき地の まん中"""
    m = Model('kumi'); W, D = 12.4, 10.4; hw = 2.25
    def hei(x0, y0, x1, y1):                                                # 黒い 板の へい・白い かべ・かわら
        L = math.hypot(x1 - x0, y1 - y0); m.push((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, math.atan2(y1 - y0, x1 - x0)); m.box('stone', L, .5, .3, 0, 0, .15, tint=(.62, .61, .60), seg=2.5).box('plaster', L, .26, .62, 0, 0, 1.78, tint=PL, seg=2.5, faces='yYxX').box('boards', L, .3, 1.2, 0, 0, .88, tint=(.34, .28, .26), seg=2.5, faces='yYxX')
        for i in range(int(L / 1.9) + 1): x = -L / 2 + i * L / int(L / 1.9); m.box('wood', .14, .38, 1.9, x, 0, 1.15, tint=DK, seg=9, faces='yYxX')
        for s in (-1, 1): m.quad('kawara', *((-L / 2, s * .46, 2.02), (L / 2, s * .46, 2.02), (L / 2, 0, 2.36), (-L / 2, 0, 2.36))[::1 if s < 0 else -1], (.55, .56, .6), 2.5)
        m.box('kawara', L, .2, .14, 0, 0, 2.38, tint=(.5, .5, .54), seg=2.5); m.pop()
    hei(-W, -D, -hw, -D); hei(hw, -D, W, -D); hei(W, -D, W, D); hei(-W, D, -W, -D); hei(-W, D, W, D)
    # 門
    for s in (-1, 1): m.box('wood', .34, .34, 3.1, s * 1.9, -D, 1.55, tint=DK, seg=9).box('wood', .26, .26, 2.9, s * 1.9, -D + 1.3, 1.45, tint=DK, seg=9).box('stone', .55, .55, .2, s * 1.9, -D, .1, tint=(.7, .7, .68), seg=9); m.box('boards', 1.7, .1, 2.5, s * 1.9, -D + .95, 1.4, 0, 0, PI / 2, tint=(.34, .27, .24), seg=2)
    m.box('wood', 5.2, .3, .34, 0, -D, 3.0, tint=DK, seg=2).box('wood', 4.6, .2, .24, 0, -D + 1.3, 2.9, tint=DK, seg=2); m.push(0, -D + .6, 0); tiled_gable(m, 5.9, 3.3, 3.2, 1.15, th=.13, curve=.1); m.pop()
    m.box('wood', 2.9, .1, .74, 0, -D - .2, 3.52, .12, tint=(.50, .36, .25), seg=9)                                                      # かんばん（文字は ゲームの 中で）
    for s in (-1, 1): chochin(m, s * 1.45, -D - .25, 2.45, 1.35)
    m.box('hull', .16, .3, .14, 2.35, -D - .3, 2.72, .3, tint=(.85, .85, .87), seg=9).cyl('gloss', .05, .04, 2.35, -D - .46, 2.68, 10, tint=(.05, .05, .08), rx=PI / 2).ball('glow', .018, 2.41, -D - .46, 2.74, 5, (1, .15, .1))       # 防犯カメラ
    # 玉じゃり と 石だたみ
    m.quad('gravel' if 'gravel' in SCALE else 'stone', (-W + .2, -D + .2, .03), (W - .2, -D + .2, .03), (W - .2, D - .2, .03), (-W + .2, D - .2, .03), (.86, .85, .83), 4)
    for i in range(6): m.box('stone', 1.5 + .2 * (i % 2), 1.15, .08, .1 * (-1) ** i, -D + 1.1 + i * 1.28, .05, tint=(.66, .65, .64), seg=9, k=.05)
    # 母屋（黒い りっぱな 家）
    w, d, h, y0 = 15.5, 7.6, 3.1, -1.6; yb = y0 + d; cy = y0 + d / 2; m.box('concrete', w + .5, d + .5, .5, 0, cy, .2, tint=(.7, .7, .7), seg=3)
    for a, b in (((-w / 2, y0), (w / 2, y0)), ((w / 2, y0), (w / 2, yb)), ((w / 2, yb), (-w / 2, yb)), ((-w / 2, yb), (-w / 2, y0))): m.quad('boards', (*a, .4), (*b, .4), (*b, 1.7), (*a, 1.7), (.34, .28, .26), 2.5); m.quad('plaster', (*a, 1.7), (*b, 1.7), (*b, h + .5), (*a, h + .5), PL, 2.5)
    for x in np.linspace(-w / 2, w / 2, 9): m.box('wood', .2, .16, h, x, y0 - .03, h / 2 + .4, tint=DK, seg=9, faces='xXy')
    m.box('wood', w, .14, .2, 0, y0 - .04, 2.75, tint=DK, seg=3, faces='yzZ')
    for s in (-1, 1):
        for i in range(3): x = s * (2.95 + i * 1.94); win(m, x, .95, 1.5, 1.5, y0 - .03, 2, (.3, .25, .22)); [m.box('wood', .05, .05, 1.6, x - .75 + j * .15, y0 - .14, 1.7, tint=DK, seg=9, faces='xXy') for j in range(11)]
    for s in (-1, 1): m.box('wood', .92, .06, 2.15, s * .47, y0 - (.1 if s > 0 else .05), 1.5, tint=(.42, .31, .25), seg=9); [m.box('wood', .045, .03, 2.0, s * .47 - .4 + j * .1, y0 - .14, 1.5, tint=DK, seg=9, faces='xXy') for j in range(9)]
    m.box('stone', 2.8, 1.3, .22, 0, y0 - .75, .12, tint=(.75, .74, .72), seg=2); m.push(0, y0 - .9, 0, 0, 0, PI / 2); tiled_gable(m, 2.7, 4.2, 3.0, 1.05, th=.12, curve=.09); m.pop(); [m.box('wood', .2, .2, 2.9, s * 1.6, y0 - 1.9, 1.5, tint=DK, seg=9) for s in (-1, 1)]
    for s in (-1, 1): chochin(m, s * 1.15, y0 - 1.75, 2.45, 1.0)
    m.push(0, cy, 0); tiled_gable(m, w + 2.2, d + 2.4, h + .45, 2.6, th=.16, curve=.16); m.pop()
    for s in (-1, 1): m.poly('plaster', [(s * w / 2, y0, h + .45), (s * w / 2, yb, h + .45), (s * w / 2, cy, h + 2.5)][::s], None, PL)
    for s in (-1, 1): m.push(s * (w / 2 + 1.05), cy, h + 3.1, 0, 0, 0); m.box('kawara', .3, .8, .7, 0, 0, .1, tint=(.5, .5, .55), seg=9); [m.tube('gloss', [(0, q * .25, .3), (0, q * .42, .75), (0, q * .3, 1.0)], [.08, .05, .01], 6, (.45, .46, .5)) for q in (-1, 1)]; m.pop()      # 鬼がわら
    # 石とうろう・松・さつき・やくそくの こいのぼり では なく 黒ぬりの 車どめ
    for x, y in ((-3.2, -6.6), (3.2, -6.6)): m.lathe('stone', [(.34, 0), (.34, .2), (.14, .28), (.12, 1.0), (.34, 1.14), (.34, 1.22), (.24, 1.24), (.24, 1.62), (.52, 1.68), (.1, 2.0), (.1, 2.12), (0, 2.24)], 6, x, y, 0, tint=(.66, .67, .64)); m.ball('glow', .1, x, y, 1.42, 6, (1, .7, .3))
    for x, y, s in ((-8.6, -6.2, 1.15), (8.8, -5.6, 1.0), (-9.6, 2.5, .9)):                                                              # 松
        P = [(x, y, 0), (x + .3 * s, y, .8 * s), (x - .2 * s, y + .1, 1.7 * s), (x + .25 * s, y, 2.6 * s)]; m.tube('bark' if 'bark' in SCALE else 'wood', P, [.17 * s, .14 * s, .11 * s, .06 * s], 7, (.52, .42, .34)); rr = np.random.default_rng(int(s * 100))
        for a, b, z, r in ((.9, 0, 1.55, .85), (-1.1, .2, 2.0, .9), (.3, -.5, 2.75, 1.0), (-.3, .8, 1.5, .7)):
            m.tube('wood', [(x, y, z * s - .35), (x + a * s, y + b * s, z * s)], [.05 * s, .03 * s], 5, (.5, .4, .32))
            for i in range(7): t = rr.uniform(0, 6.28); q = rr.uniform(0, .5) * r * s; m.ball('vc', rr.uniform(.34, .5) * r * s, x + a * s + math.cos(t) * q, y + b * s + math.sin(t) * q, z * s + rr.uniform(0, .12), 7, tone_((.13, .30, .15), rr.uniform(.8, 1.3)), sz=.38, jitter=.14)
    for x, y in ((-5.4, -7.8), (5.6, -8.2), (6.8, -7.5), (-6.6, -8.4)): m.ball('vc', .75, x, y, .35, 9, (.20, .38, .18), sz=.75, jitter=.1)
    # 犬小屋（番犬は 1ぴき）
    m.box('boards', 1.3, 1.3, .9, 7.4, -2.9 - 1.0, .5, tint=(.55, .40, .28), seg=2); m.push(7.4, -3.9, 0); gable(m, 1.6, 1.7, .95, .5, mat='roof'); m.pop(); m.box('vc', .55, .02, .6, 7.4, -4.56, .42, tint=(.04, .04, .05), seg=9)
    return m
def inu():
    """番犬の チワワ（とげの 首輪）。足もとが 原点、むきは -y"""
    m = Model('y_inu'); c = lambda p, n: (.80, .60, .40) if n[1] > -.2 or p[2] > .40 else (.95, .88, .78)
    blob(m, 'fur' if 'fur' in SCALE else 'clean', [(0, .04, .19, .075), (0, .12, .185, .07), (0, -.04, .21, .07), (0, -.09, .29, .05), (0, -.11, .37, .085), (0, -.17, .345, .05), (0, -.21, .335, .03)] + [(s * .04, y, z, r) for s in (-1, 1) for y, z, r in [(-.05 - .0005 * i, .15 - i * .018, .034 - i * .0012) for i in range(8)] + [(.125 + .001 * i, .15 - i * .018, .036 - i * .0013) for i in range(8)]] + [(0, .17 + .05 * math.sin(i * .35), .21 + i * .019, .03 - i * .0015) for i in range(9)], c, .02, 1800, .4)
    for s in (-1, 1): m.poly('vc', [(s * .03, -.1, .43), (s * .10, -.09, .40), (s * .13, -.1, .55)][::s], None, (.80, .58, .40)).poly('vc', [(s * .03, -.1, .43), (s * .10, -.09, .40), (s * .13, -.1, .55)][::-s], None, (.92, .70, .62)); m.ball('gloss', .022, s * .042, -.172, .385, 10, (.03, .03, .03)).ball('glow', .005, s * .036, -.193, .394, 5, (1, 1, 1))
    m.ball('gloss', .012, 0, -.238, .342, 8, (.05, .04, .04)); m.tube('gloss', [(math.cos(a) * .06, -.075 + math.sin(a) * .055, .275 + math.sin(a) * -.02) for a in np.linspace(0, 2 * PI, 15)], .012, 6, BLK2); [m.tube('chrome', [(math.cos(a) * .065, -.075 + math.sin(a) * .06, .275 - math.sin(a) * .02), (math.cos(a) * .1, -.075 + math.sin(a) * .1, .28 - math.sin(a) * .03)], [.008, .001], 5, STL) for a in np.linspace(0, 2 * PI, 11)[:-1]]
    return m
def shades():
    """サングラス：目の まん中が 原点、-y が まえ"""
    m = Model('y_shades')
    for s in (-1, 1): m.push(s * .034, -.012, 0, 0, 0, s * .12); m.lathe('gloss', [(0, 0), (.029, .001), (.031, .004), (.0, .006)], 14, 0, 0, 0, PI / 2, 0, 0, tint=(.02, .02, .025), sx=1.0, sy=.82); m.pop(); m.tube('gloss', [(s * .062, -.006, .004), (s * .078, .03, .006), (s * .082, .095, .002)], .0035, 5, (.05, .05, .05))
    m.tube('gloss', [(-.01, -.02, .006), (.01, -.02, .006)], .003, 5, (.05, .05, .05)); return m
def megane():
    m = Model('y_megane')
    for s in (-1, 1): m.tube('gloss', [(s * .034 + math.cos(a) * .027, -.014, math.sin(a) * .020) for a in np.linspace(0, 2 * PI, 17)], .0028, 5, (.08, .08, .10)); m.tube('gloss', [(s * .061, -.008, .004), (s * .077, .03, .006), (s * .082, .095, .002)], .003, 5, (.08, .08, .10))
    m.tube('gloss', [(-.008, -.017, .004), (.008, -.017, .004)], .0028, 5, (.08, .08, .10)); return m
def rkumi():
    """中：手前が 入口。おくに 組長の つくえ、左右の かべに 武器"""
    W, D, H = 13, 9.5, 3.5; w, d = W / 2, D / 2; WD = (.40, .29, .23)
    m = room('kumi', W, D, H, 0, wall=(.80, .74, .62), floor=('boards',), ceil=(.34, .27, .22), base=(.22, .15, .12), ft=(.52, .40, .33))
    for a, b, c, e in ((-w, d, w, d), (w, d, w, -d), (-w, -d, -w, d)): L = math.hypot(c - a, e - b); m.push((a + c) / 2, (b + e) / 2, 0, 0, 0, math.atan2(e - b, c - a) + (PI if (a, b) == (-w, -d) else 0) * 0); m.pop()
    m.quad('boards', (-w + .01, d - .012, 0), (w - .01, d - .012, 0), (w - .01, d - .012, 1.1), (-w + .01, d - .012, 1.1), WD, 2); m.quad('boards', (w - .012, d, 0), (w - .012, -d, 0), (w - .012, -d, 1.1), (w - .012, d, 1.1), WD, 2); m.quad('boards', (-w + .012, -d, 0), (-w + .012, d, 0), (-w + .012, d, 1.1), (-w + .012, -d, 1.1), WD, 2)
    for x in np.linspace(-w, w, 6): m.box('wood', .2, .12, H, x, d - .06, H / 2, tint=(.26, .18, .14), seg=9, faces='xXy'); m.box('wood', .22, D, .24, x, 0, H - .12, tint=(.26, .18, .14), seg=3, faces='xXz')
    m.quad('cloth', (-1.5, -d + .1, .012), (1.5, -d + .1, .012), (1.5, 2.2, .012), (-1.5, 2.2, .012), (.56, .09, .11), 1.5); [m.quad('cloth', (s * 1.38 - .05, -d + .1, .016), (s * 1.38 + .05, -d + .1, .016), (s * 1.38 + .05, 2.2, .016), (s * 1.38 - .05, 2.2, .016), (.86, .68, .28), 1.5) for s in (-1, 1)]    # 赤い じゅうたん
    # おく：組長の つくえ と 大きな いす
    m.box('wood', 2.8, 1.0, .09, 0, 2.6, .80, tint=(.36, .20, .14), seg=2).box('wood', 2.6, .06, .74, 0, 2.18, .40, tint=(.30, .17, .12), seg=2).box('wood', .1, .86, .76, -1.28, 2.6, .38, tint=(.30, .17, .12), seg=9).box('wood', .1, .86, .76, 1.28, 2.6, .38, tint=(.30, .17, .12), seg=9); solid(0, 2.6, 2.8, 1.0); spot('desk', 0, 1.55); spot('oya', 0, 3.55)
    m.box('gloss', .95, .16, 1.15, 0, 4.05, 1.02, tint=(.09, .07, .07), seg=9).box('gloss', .9, .8, .2, 0, 3.72, .46, tint=(.09, .07, .07), seg=9); [m.box('gloss', .14, .75, .1, s * .5, 3.72, .72, tint=(.09, .07, .07), seg=9) for s in (-1, 1)]; m.cyl('chrome', .05, .36, 0, 3.72, .2, 8, tint=STL)
    m.box('chrome', .42, .14, .05, -.95, 2.35, .87, tint=GLD, seg=9); m.lathe('glass', [(.16, .85), (.2, .93), (.22, .98), (.205, .98), (.15, .87), (0, .87)], 16, .95, 2.45, 0, tint=(.9, .95, 1)); [m.ball('gloss', .035, .95 + math.cos(i * 2.4) * .08, 2.45 + math.sin(i * 2.4) * .08, .92 + .02 * (i % 2), 6, ((.95, .3, .35), (.98, .8, .3), (.4, .75, .9), (.5, .85, .45))[i % 4]) for i in range(7)]   # あめ玉の いれもの
    m.lathe('gloss', [(.05, .85), (.055, .87), (.02, .9), (.02, .97), (.075, 1.12), (.08, 1.16), (0, 1.16)], 14, .35, 2.38, 0, tint=(.95, .97, 1)); m.ball('vc', .06, .35, 2.38, 1.19, 8, (.98, .94, .90)).ball('gloss', .026, .37, 2.36, 1.26, 7, (.86, .12, .14))                    # いちごパフェ
    # 神だな と 額（文字は ゲームの 中で）
    m.box('wood', 2.2, .4, .06, 0, d - .22, 2.62, tint=(.78, .60, .40), seg=2); m.box('wood', .55, .28, .36, 0, d - .24, 2.84, tint=(.86, .70, .48), seg=9); m.push(0, d - .24, 0); gable(m, .8, .46, 3.0, .2, mat='wood'); m.pop(); [m.lathe('gloss', [(.04, 2.65), (.055, 2.74), (.02, 2.82), (.03, 2.86)], 8, s * .55, d - .25, 0, tint=(.95, .95, .93)) for s in (-1, 1)]; m.tube('straw' if 'straw' in SCALE else 'vc', [(-.9, d - .42, 2.55), (-.3, d - .45, 2.46), (.3, d - .45, 2.46), (.9, d - .42, 2.55)], [.03, .06, .06, .03], 7, (.86, .76, .45))
    for s in (-1, 1): chochin(m, s * 1.75, d - .45, 2.75, 1.0); chochin(m, s * 2.6, d - .45, 2.75, 1.0)
    # 応接の ソファ（左手前）
    for y, r in ((-.2, 0), (-2.5, PI)): m.push(-3.6, y, 0, 0, 0, r).box('gloss', 2.3, .85, .36, 0, 0, .26, tint=(.14, .09, .08), seg=9).box('gloss', 2.3, .22, .5, 0, .36, .62, tint=(.14, .09, .08), seg=9); [m.box('gloss', .22, .85, .55, s * 1.1, 0, .36, tint=(.14, .09, .08), seg=9) for s in (-1, 1)]; [m.box('gloss', .96, .62, .13, s * .5, -.08, .48, tint=(.18, .12, .10), seg=9) for s in (-1, 1)]; m.pop(); solid(-3.6, y, 2.3, .85)
    spot('sofa', -3.6, -1.35); m.box('glass', 1.5, .7, .03, -3.6, -1.35, .44, tint=(.75, .88, .9), seg=9); [m.box('chrome', .05, .05, .42, -3.6 + a * .65, -1.35 + b * .28, .21, tint=STL, seg=9) for a in (-1, 1) for b in (-1, 1)]; solid(-3.6, -1.35, 1.5, .7)
    m.lathe('gloss', [(0, .46), (.14, .46), (.16, .52), (.145, .52), (.13, .48)], 12, -3.3, -1.35, 0, tint=(.25, .5, .35)); [m.box('vc', .1, .07, .02, -3.3 + i * .05 - .08, -1.35 + (i % 2) * .05, .49 + .012 * i, rz=i, tint=(.85, .6, .35), seg=9) for i in range(4)]    # せんべい
    # 右の かべ・左の かべ：武器かけ（武器は ゲームの 中で かける）
    for s in (-1, 1):
        for i in range(5): y = -3.5 + i * 1.5; (m.box('wood', .07, 1.3, 1.9, s * (w - .07), y, 1.9, tint=(.20, .13, .11), seg=9), m.box('cloth', .02, 1.14, 1.72, s * (w - .115), y, 1.9, tint=(.42, .07, .09), seg=9), m.box('glow', .06, .5, .03, s * (w - .2), y, 2.9, tint=(1, .9, .7), seg=9)); spot(f'r{i if s > 0 else 5 + i}', s * (w - .9), y)
    # 大きな 金庫・よろいかぶと 代わりの 「まねきねこ」
    m.box('hull', 1.0, .9, 1.35, 4.3, 3.9, .68, tint=(.22, .28, .26), seg=9).cyl('chrome', .14, .06, 4.1, 3.42, .8, 14, tint=GLD, rx=PI / 2).cyl('chrome', .05, .1, 4.5, 3.4, .8, 10, tint=STL, rx=PI / 2); solid(4.3, 3.9, 1.0, .9); spot('kinko', 4.1, 2.9)
    m.push(4.3, 3.85, 1.35); m.ball('gloss', .19, 0, 0, .2, 12, (.97, .96, .92), sz=1.1).ball('gloss', .15, 0, -.02, .47, 12, (.97, .96, .92)); [m.lathe('gloss', [(.05, 0), (0, .1)], 6, s * .09, 0, .57, tint=(.97, .96, .92)).ball('gloss', .016, s * .05, -.155, .49, 6, (.05, .05, .05)) for s in (-1, 1)]; m.tube('gloss', [(.15, -.06, .28), (.2, -.1, .45), (.19, -.11, .62)], [.05, .045, .05], 8, (.97, .96, .92)); m.tube('gloss', [(math.cos(a) * .13, -.02 + math.sin(a) * .13, .345) for a in np.linspace(0, 2 * PI, 13)], .018, 6, RD); m.ball('gloss', .035, 0, -.16, .32, 8, GLD); m.pop()
    m.cyl('gloss', .3, .75, 5.3, 2.9 - 5.0, .38, 14, r2=.36, tint=(.20, .32, .50)); solid(5.3, -2.1, .7, .7) if False else None
    return m
G = dict(weapons=weapons, kumi=kumi, inu=inu, shades=shades, megane=megane, rkumi=rkumi)
if __name__ == '__main__':
    build(G, 'models14.glb', ('w_',))
    if len(sys.argv) < 2: r = json.load(open(os.path.join(ROOT, 'assets', 'rooms.json'))); r['kumi'] = models5.ROOMS['kumi']; json.dump(r, open(os.path.join(ROOT, 'assets', 'rooms.json'), 'w'), separators=(',', ':'))
