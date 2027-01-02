"""さいごの 襲来「雷母」の 道具（宿題の おばけ・雷太鼓の 輪・角・おたま・ダークマター） → assets/models12.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models3 import *
from models4 import build
K0, W0, RED, INK = (.05, .045, .05), (.94, .93, .88), (.80, .16, .12), (.10, .09, .12)
def eye(m, x, y, z, r, s, ang=.5):
    """つりあがった 目：白目・黒目・まゆ。s=どちらがわ"""
    m.ball('vc', r, x, y, z, 12, (.97, .96, .92), sy=.45); m.ball('vc', r * .42, x + s * -.25 * r, y - r * .40, z - .1 * r, 8, (.02, .02, .02), sy=.4); m.box('vc', r * 2.5, r * .5, r * .5, x, y - r * .36, z + r * 1.02, ry=s * -ang, tint=K0, seg=9)
def stroke(m, x, y, z, P, w, c=INK):
    """P=[(x0,z0,x1,z1)…] を 太い 線で 書く"""
    for x0, z0, x1, z1 in P: L = math.hypot(x1 - x0, z1 - z0); m.box('vc', L + w, .012, w, x + (x0 + x1) / 2, y, z + (z0 + z1) / 2, ry=-math.atan2(z1 - z0, x1 - x0), tint=c, seg=9)
# ドリル（1文字 1×1 の ますめ）
DO = [(.30, .95, .30, .05), (.30, .62, .72, .42), (.62, .98, .72, .82), (.82, 1.0, .92, .84)]; RI = [(.26, .92, .26, .38), (.72, .95, .72, .45), (.72, .45, .46, .05)]; RU = [(.30, .90, .30, .45), (.30, .45, .10, .08), (.60, .92, .60, .12), (.60, .12, .95, .42)]
def drill():
    """歩く 計算ドリル。高さ 1.75。手足つき、ぎざぎざの 口"""
    m = Model('drill'); w, h, d, z0 = 1.02, 1.26, .20, .42; c = (.16, .46, .66); m.push(0, 0, 0, -.06)
    for s in (-1, 1): m.box('vc', w, .03, h, 0, s * d / 2, z0 + h / 2, tint=c if s < 0 else tone_(c, .8), seg=9)
    m.box('vc', w - .05, d - .03, h - .05, .0, 0, z0 + h / 2, tint=(.93, .92, .86), seg=9); m.box('vc', .05, d + .03, h, -w / 2, 0, z0 + h / 2, tint=(.72, .16, .14), seg=9)
    for i in range(9): m.box('vc', .006, d - .06 + .002 * i, h - .06, w / 2 - .024, 0, z0 + h / 2, tint=(.75, .74, .7), seg=9) if i == 0 else None
    y = -d / 2 - .022; m.box('vc', .74, .012, .36, .03, y, z0 + 1.03, tint=(.97, .96, .92), seg=9)
    for i, P in enumerate((DO, RI, RU)): k = .21; stroke(m, -.28 + i * .215, y - .012, z0 + .935, [tuple(a * k for a in q) for q in P], .026)
    for s in (-1, 1): eye(m, s * .2 + .02, y - .01, z0 + .62, .135, s)
    # 口：黒い 穴に、とがった 歯
    m.poly('vc', [(-.32, y, z0 + .40), (-.24, y, z0 + .12), (.28, y, z0 + .12), (.36, y, z0 + .40)], None, (.16, .03, .04))
    for i in range(6): x = -.3 + i * .108; m.poly('vc', [(x, y - .015, z0 + .40), (x + .054, y - .03, z0 + .27), (x + .108, y - .015, z0 + .40)], None, W0)
    for i in range(5): x = -.23 + i * .1; m.poly('vc', [(x, y - .015, z0 + .12), (x + .1, y - .015, z0 + .12), (x + .05, y - .03, z0 + .23)], None, W0)
    m.pop()
    for s in (-1, 1):
        m.tube('vc', [(s * .24, 0, z0 + .03), (s * .27, -.05, .25), (s * .25, .02, .08)], .05, 6, K0); m.ball('vc', .12, s * .25, -.06, .07, 8, RED, sy=1.5, sz=.6)
        m.tube('vc', [(s * .5, 0, z0 + .62), (s * .72, -.06, z0 + .62), (s * .78, -.16, z0 + .92)], .045, 6, K0); m.ball('vc', .1, s * .78, -.17, z0 + 1.0, 8, W0)
    # 右手に 赤ペン
    m.push(.80, -.2, z0 + 1.05, .9, .2); m.cyl('vc', .035, .7, 0, 0, .1, 8, tint=RED).cyl('vc', .034, .12, 0, 0, .5, 8, r2=.004, tint=W0); m.pop(); return m
def enpitu():
    """とぶ えんぴつ。先が 前(-y)。長さ 2.2。プリントの つばさ"""
    m = Model('enpitu'); G_ = (.13, .36, .24); m.push(0, 0, .5, PI / 2)
    m.cyl('vc', .17, 1.35, 0, 0, 0, 6, tint=G_).cyl('vc', .165, .36, 0, 0, .855, 6, r2=.05, tint=(.86, .68, .44)).cyl('vc', .05, .13, 0, 0, 1.10, 6, r2=.004, tint=K0).cyl('vc', .18, .14, 0, 0, -.74, 12, tint=(.78, .64, .30)).cyl('vc', .17, .2, 0, 0, -.9, 12, tint=(.88, .46, .48)); m.pop()
    for s in (-1, 1):
        eye(m, s * .13, -.30, .66, .11, s)
        for k in range(2): a = s * (.15 + k * .1); m.push(s * .14, .05 + k * .28, .55, 0, -a * 1.6, s * .18); q = [(0, -.28, 0), (s * 1.0, -.18, .05), (s * 1.02, .30, .05), (0, .24, 0)]; m.poly('vc', q if s > 0 else q[::-1], None, W0); m.poly('vc', [(x, y_, z - .012) for x, y_, z in (q[::-1] if s > 0 else q)], None, tone_(W0, .9)); [m.box('vc', .62, .03, .006, s * .5, -.12 + j * .1, .034, tint=(.35, .45, .62) if j % 3 else RED, seg=9) for j in range(4)]; m.pop()
    m.poly('vc', [(-.1, -.60, .43), (.1, -.60, .43), (.06, -.52, .34), (-.06, -.52, .34)], None, (.5, .06, .06)); return m
def wadaiko():
    """せなかの 雷太鼓：8つの たいこを つないだ 輪（半径 1）。まん中が 原点、前が -y"""
    m = Model('wadaiko'); G_ = (.78, .58, .22); n = 40; m.tube('vc', [(math.sin(2 * PI * i / n), 0, math.cos(2 * PI * i / n)) for i in range(n + 1)], .035, 7, G_)
    for i in range(8):
        a = 2 * PI * (i + .5) / 8; m.push(math.sin(a), 0, math.cos(a), PI / 2, 0, 0); m.cyl('vc', .17, .26, 0, 0, 0, 14, tint=(.50, .10, .08)); [m.cyl('vc', .18, .03, 0, 0, s * .12, 14, tint=G_).cyl('vc', .155, .012, 0, 0, s * .138, 14, tint=(.90, .84, .70)) for s in (-1, 1)]
        for j in range(3): b = 2 * PI * j / 3 + .3; m.ball('vc', .038, math.cos(b) * .066, math.sin(b) * .066, .146, 8, K0, sz=.25); m.ball('vc', .02, math.cos(b + .75) * .088, math.sin(b + .75) * .088, .146, 6, K0, sz=.3)
        m.pop()
    return m
def tsuno():
    """角：根もとが 原点。上へ 1"""
    m = Model('tsuno'); P = [(0, 0, -.05), (.02, -.02, .25), (.09, -.05, .55), (.13, -.02, .80), (.12, .05, 1.0)]; m.tube('vc', P, [.17, .15, .115, .065, .008], 10, (.92, .76, .36)); [m.tube('vc', [(math.sin(a) * r * 1.03 + P[1][0], math.cos(a) * r * 1.03 + P[1][1], z) for a in np.linspace(0, 2 * PI, 13)], .012, 5, (.62, .44, .16)) for z, r in ((.12, .158), (.24, .15))]; return m
def otama():
    """おたま：持ち手の 下が 原点。上へ 1.9"""
    m = Model('otama'); S_ = (.72, .74, .78); m.tube('vc', [(0, 0, -.35), (0, 0, .9), (0, -.02, 1.35), (0, -.1, 1.55)], [.045, .035, .035, .04], 7, S_); m.tube('vc', [(0, 0, -.4), (0, 0, .3)], .06, 8, (.16, .14, .15)); m.push(0, -.36, 1.5, .25); m.lathe('vc', [(0, -.2), (.16, -.17), (.27, -.06), (.30, .06), (.28, .06), (.24, -.04), (.14, -.14), (0, -.165)], 16, tint=S_); m.pop(); return m
def darkm():
    """ダークマター：とげの ある まっ黒な かたまり（半径 やく1）。ゲームの 中で 2つ 重ねて 逆に 回す"""
    import bmesh; m = Model('darkm'); rr = np.random.default_rng(7); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); vs = []
    D = rr.normal(0, 1, (26, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    for v in bm.verts: p = np.array(v.co[:]); k = np.clip((D @ p - .88) / .12, 0, 1).max(); vs.append(p * (.74 + .5 * k ** 1.5 + .05 * math.sin(p[0] * 9) * math.sin(p[1] * 8 + 1) * math.sin(p[2] * 7)))
    fs = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); smoothfaces(m, 'vc', np.array(vs), fs, lambda p, n: (.012, .008, .018)); return m
def tone_(c, k): return tuple(a * k for a in c)
def raibos(): return [drill(), enpitu(), wadaiko(), tsuno(), otama(), darkm()]
if __name__ == '__main__': build(dict(raibos=raibos), 'models12.glb', ('enpitu', 'wadaiko', 'tsuno', 'otama', 'darkm'))
