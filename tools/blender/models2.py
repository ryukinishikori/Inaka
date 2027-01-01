"""車・店・火の見やぐら・装置・UFO など → assets/models2.glb   （道具は models.py のものを使う）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import *
import signs2; U2 = signs2.UV
BK, DG, GY, WH = (.09, .09, .1), (.25, .26, .28), (.6, .62, .63), (.95, .95, .93)
def sm(m, V, F, info, ang=38):
    """折れ目の角度より浅い所だけなめらかにした面。info[i]=(材質,色)"""
    V = [Vector(v) for v in V]; N = []; adj = {}
    for i, f in enumerate(F):
        n = Vector()
        for a in range(1, len(f) - 1): n += (V[f[a]] - V[f[0]]).cross(V[f[a + 1]] - V[f[0]])
        N.append(n); [adj.setdefault(tuple(round(c, 4) for c in V[v]), []).append(i) for v in f]
    c = math.cos(math.radians(ang)); U = [n.normalized() if n.length > 1e-9 else Vector((0, 0, 1)) for n in N]
    for i, f in enumerate(F):
        if N[i].length < 1e-9: continue
        nn = [sum((N[j] for j in adj[tuple(round(q, 4) for q in V[v])] if U[j].dot(U[i]) > c), Vector()).normalized() for v in f]; m.poly(info[i][0], [V[v] for v in f], None, info[i][1], nn)
def half(p):
    """車体の 断面（右半分）。0=下 … 4=窓の 下 … 8=屋根の まん中"""
    y, wb, w, zb, zw, zr, wr = p; return [(wb, zb), (w * .985, zb + (zw - zb) * .18), (w, zb + (zw - zb) * .55), (w * .985, zw - .03), (w * .965, zw), (wr + (w * .965 - wr) * .08, zr - (zr - zw) * .10), (wr - .05, zr - .012), (wr * .5, zr + .012), (0, zr + .018)]
def whole(p): h = half(p); return [(x, p[0], z) for x, z in h] + [(-x, p[0], z) for x, z in h[-2::-1]]
def cut(st, y):                                                # y の ところの 断面
    y = min(max(y, st[0][0]), st[-1][0])
    for a, b in zip(st, st[1:]):
        if a[0] <= y <= b[0]: k = (y - a[0]) / (b[0] - a[0]); return [y] + [u + (v - u) * k for u, v in zip(a[1:], b[1:])]
def loft(m, st, mat, glass=lambda i, j: False, tint=WHITE, extra=None):
    """st: (y, 下幅, 最大幅, 下端z, 腰z, 屋根z, 屋根幅)。左右対称の車体。glass(i,j): i番目の区間・j番目の帯が窓か"""
    R_ = [whole(s) for s in st]
    n = len(R_[0]); V = [p for r in R_ for p in r]; F, I = [], []
    for i in range(len(R_) - 1):
        for j in range(n - 1): F.append([i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1]); g = glass(i, min(j, n - 2 - j)); I.append(g if isinstance(g, tuple) else ('carglass', (.30, .35, .37)) if g else (mat, tint))
    F.append(list(range(n))); I.append((mat, tint)); F.append([(len(R_) - 1) * n + j for j in range(n)][::-1]); I.append((mat, tint)); sm(m, V, F, I); return R_
def wheel(m, x, y, r=.29, w=.17, hub=(.72, .73, .74)):
    s = 1 if x > 0 else -1; q = dict(rz=0, ry=s * PI / 2); m.lathe('vc', [(0, -w * .5), (r * .95, -w * .5), (r, -w * .35), (r, w * .3), (r * .93, w * .5), (r * .70, w * .5), (r * .68, w * .42)], 18, x, y, r, tint=(.075, .075, .08), **q).lathe('chrome', [(r * .70, w * .44), (r * .66, w * .46), (r * .61, w * .40), (r * .60, w * .16)], 18, x, y, r, tint=hub, **q).lathe('vc', [(r * .61, w * .15), (0, w * .12)], 12, x, y, r, tint=(.05, .05, .055), **q)
    [m.box('chrome', w * .13, r * .15, r * .48, x + s * w * .36, y + math.cos(a) * r * .37, r + math.sin(a) * r * .37, rx=PI / 2 - a if False else a - PI / 2, tint=hub, seg=9, faces='xXyY', k=0) for a in np.arange(5) * 2 * PI / 5 + .3]; m.lathe('chrome', [(r * .17, w * .36), (r * .15, w * .46), (0, w * .47)], 10, x, y, r, tint=hub, **q)
def arch(m, x, y, r):
    s = 1 if x > 0 else -1; P = [(x, y + math.cos(a) * r, .29 + math.sin(a) * r) for a in np.linspace(0, PI, 13)] + [(x, y - r, .2), (x, y + r, .2)]; m.poly('vc', P if s > 0 else P[::-1], None, (.05, .05, .055)); m.tube('vc', P[:13], .018, 5, (.2, .2, .21))
def lamp2(m, x, y, z, w=.24, h=.13, back=False, ry=0):
    m.ball('chrome' if not back else 'gloss', .5, x, y, z, 9, (1, 1, .97) if not back else (.75, .06, .05), sx=w, sy=.12, sz=h)
def seat(m, x, y, z, w=.46, tint=(.34, .33, .32), head=True):
    """z=すわる 面の 高さ。前（-y）むき"""
    m.box('vc', w, .46, .14, x, y, z - .07, tint=tint, seg=9, faces='xXyZ', k=.02).box('vc', w, .11, .56, x, y + .27, z + .24, rx=-.18, tint=tint, seg=9, faces='xXyYZ', k=.02)
    if head: m.box('vc', w * .5, .07, .16, x, y + .335, z + .60, rx=-.18, tint=tint, seg=9, faces='xXyYZ', k=.02)
def cabin(m, st, g, rows, tint=(.34, .33, .32), dash=True):
    """窓から 見える 中：内ばり・ゆか・ハンドル・座席。rows=[(y, せきの x の ならび, はば)]"""
    I = [i for i in range(len(st) - 1) if any(g(i, j) is True for j in range(8))]; i0, i1 = I[0], I[-1]; q = lambda p: [(x * .965, y, z - (.02 if z > p[4] else 0)) for x, y, z in whole(p)]; R_ = [q(p) for p in st]; n = len(R_[0])
    for i in range(i0, i1 + 1):
        for j in range(n - 1):
            e = min(j, n - 2 - j)
            if g(i, e) is not True: m.poly('vc', [R_[i][j], R_[i][j + 1], R_[i + 1][j + 1], R_[i + 1][j]], None, (.15, .15, .16) if e < 3 else (.20, .20, .21) if e < 5 else (.60, .59, .56))
    a, b = st[i0], st[i1 + 1]; w = min(a[2], b[2]) * .95; zf = a[3] + .1; m.quad('vc', (-w, a[0], zf), (w, a[0], zf), (w, b[0], zf), (-w, b[0], zf), (.10, .10, .105), seg=9); za = max(a[4], a[5]) - .03
    if dash: y = a[0]; yd = y + .34; m.box('vc', w * 1.94, .34, za - zf, 0, y + .2, (za + zf) / 2, tint=(.10, .10, .11), seg=9, faces='yYZ', k=0).box('vc', .34, .1, .09, -w * .46, y + .22, za + .03, tint=(.07, .07, .08), seg=9, faces='xXyYZ', k=0).box('glow', .24, .012, .1, 0, y + .375, za - .1, tint=(.10, .22, .30), seg=9, faces='Y', k=0); [m.box('vc', .16, .012, .06, x, y + .375, za - .06, tint=(.03, .03, .035), seg=9, faces='Y', k=0) for x in (-w * .8, w * .2, w * .8)]; m.push(-w * .46, yd + .16, za - .05, rx=-.95); m.tube('vc', [(.165 * math.cos(t), .165 * math.sin(t), 0) for t in np.linspace(0, 2 * PI, 11)], .015, 4, (.05, .05, .055)).box('vc', .30, .05, .02, 0, 0, -.01, tint=(.07, .07, .075), seg=9, k=0).tube('vc', [(0, 0, 0), (0, 0, -.2)], .02, 5, (.06, .06, .06)); m.pop()
    for y, X, wd in rows: z = cut(st, y)[4] - .40; [seat(m, x, y, z, wd, tint, len(X) > 1) for x in X]
    m.box('chrome', .2, .025, .055, 0, a[0] + (st[i0 + 1][0] - a[0]) * .93 + .06, st[i0 + 1][5] - .11, tint=(.5, .5, .5), seg=9, faces='xXyY', k=0)     # ルームミラー
def seam(m, st, ys, lo=1):
    """ドアの 合わせ目：ys の たて線と、下の よこ線"""
    for s in (-1, 1):
        for y in ys: h = half(cut(st, y)); m.tube('vc', [(s * (x + .0015), y, z) for x, z in h[lo:5]], .0055, 3, (.05, .05, .055))
        P = [(s * (half(cut(st, y))[lo][0] + .0015), y, half(cut(st, y))[lo][1]) for y in np.linspace(ys[0], ys[-1], 3)]; m.tube('vc', P, .0055, 3, (.05, .05, .055))
        m.tube('vc', [(s * (half(cut(st, y))[4][0] + .004), y, half(cut(st, y))[4][1] + .004) for y in np.linspace(ys[0] - .05, ys[-1] + .12, 4)], .011, 3, (.05, .05, .055))      # 窓の 下の 黒い ゴム
def mirror(m, x, y, z):
    for s in (-1, 1): m.ball('carbody', .1, s * x, y, z, 7, (.96, .96, .96), sx=.9, sy=.6, sz=.66).box('chrome', .13, .012, .085, s * x, y + .05, z, tint=(.75, .8, .85), seg=9, faces='Y', k=0).tube('vc', [(s * (x - .08), y, z - .05), (s * (x - .2), y + .02, z - .09)], .02, 5, (.06, .06, .06))
def bumper(m, w, y, z, r=.085, tint=WHITE):
    k = 1 if y > 0 else -1; m.tube('carbody', [(-w * .93, y - k * .40, z), (-w * .95, y - k * .2, z), (-w * .82, y - k * .05, z), (-w * .5, y, z), (w * .5, y, z), (w * .82, y - k * .05, z), (w * .95, y - k * .2, z), (w * .93, y - k * .40, z)], [r * .2, r * .8, r, r, r, r, r * .8, r * .2], 8, tint); m.box('vc', w * 1.5, .05, .09, 0, y - k * .01, z - r - .02, tint=(.07, .07, .075), seg=9, k=0)
def grille(m, y, z, w, h, n=3):
    m.box('vc', w, .05, h, 0, y, z, tint=(.045, .045, .05), seg=9, faces='xXyzZ', k=0); [m.box('chrome', w * .96, .014, .014, 0, y - .03, z - h / 2 + h * (i + .5) / n, tint=(.72, .73, .75), seg=9, faces='yzZ', k=0) for i in range(n)]; m.ball('chrome', .045, 0, y - .035, z, 6, (.9, .9, .9), sy=.35)
def tail(m, x, y, z, w, h, up=True):
    """うしろの ランプ：赤・オレンジ・白。up=たてに ならべる"""
    for s in (-1, 1):
        m.box('vc', w + .025, .05, h + .025, s * x, y - .012, z, tint=(.06, .06, .065), seg=9, k=0)
        for a, b, c in ((-.5, -.22, (.92, .92, .90)), (-.2, .04, (.95, .45, .08)), (.06, .5, (.78, .05, .04))):
            q, d = (a + b) / 2, b - a; m.box('gloss', w if up else w * d, .05, h * d if up else h, s * (x if up else x + w * q), y, z + (h * q if up else 0), tint=c, seg=9, faces='xXYzZ', k=0)
def wipers(m, st, i):
    a, b = st[i], st[i + 1]; P = lambda x, k: (x, a[0] + (b[0] - a[0]) * k - .022, a[5] + (b[5] - a[5]) * k + .03 * (1 - abs(x))); [m.tube('vc', [P(x, .03), P(x + .05, .12), P(x + .46, .2)], [.012, .01, .007], 4, (.05, .05, .055)) for x in (-.50, -.02)]
def car(name, L, w, H, st, axles, r, glass, front, back, rows=(), doors=(), seats=(.34, .33, .32)):
    m = Model(name); S = [i for i in range(len(st) - 1) if glass(i, 4) is True]; I = [i for i in range(len(st) - 1) if glass(i, 5) is True]
    loft(m, st, 'carbody', lambda i, j: glass(i, j) or (('vc', (.055, .055, .06)) if j == 4 and S[0] < i < S[-1] else False)); cabin(m, st, glass, rows, seats)
    if doors: seam(m, st, doors)
    if name != 'bus': wipers(m, st, I[0])
    for y in axles: [(arch(m, s * (w + .004), y, r + .06), wheel(m, s * (w - .06), y, r)) for s in (-1, 1)]
    m.box('vc', w * 1.8, L * .9, .12, 0, 0, .28, tint=(.05, .05, .05)); front(m); back(m); e = .07 if doors else .012
    for y, sgn in ((-L / 2 - e, 1), (L / 2 + e, -1)): u = U2['plate']; q = [(-.17 * sgn, y, .40), (.17 * sgn, y, .40), (.17 * sgn, y, .57), (-.17 * sgn, y, .57)]; m.poly('sign2', q, [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])])
    return m
def cars():
    out = []
    # 軽ワゴン
    st = [(-1.70, .62, .66, .30, .78, .80, .5), (-1.66, .68, .715, .26, .86, .92, .6), (-1.52, .70, .735, .24, .95, 1.02, .62), (-1.02, .71, .74, .24, 1.02, 1.12, .64), (-.92, .71, .74, .24, 1.03, 1.20, .64), (-.30, .71, .74, .24, 1.04, 1.70, .60), (-.12, .71, .74, .24, 1.04, 1.74, .61), (.0, .71, .74, .24, 1.04, 1.76, .61), (.78, .71, .74, .24, 1.05, 1.77, .61), (.90, .71, .74, .24, 1.05, 1.77, .61), (1.42, .71, .735, .24, 1.05, 1.74, .60), (1.62, .70, .73, .26, 1.05, 1.66, .58), (1.68, .68, .71, .32, 1.0, 1.10, .56)]
    def g(i, j): return (i in (3, 4) and j >= 5 and i == 4) or (j == 4 and i in (5, 7, 9)) or (i == 11 and j >= 5)
    def fr(m): [lamp2(m, s * .5, -1.665, .80) for s in (-1, 1)]; grille(m, -1.70, .63, .62, .13); bumper(m, .70, -1.70, .44); mirror(m, .85, -.70, 1.14); [m.box('chrome', .02, .16, .03, s * .745, y, .92, tint=(.8, .8, .8)) for s in (-1, 1) for y in (.0, .95)]
    def bk(m): tail(m, .655, 1.665, .86, .10, .40); bumper(m, .70, 1.70, .44); m.box('chrome', .36, .03, .035, 0, 1.70, .86, tint=(.75, .75, .76), seg=9).tube('chrome', [(.45, 1.55, .27), (.45, 1.74, .27)], .025, 6, (.6, .6, .6))
    out.append(car('keicar', 3.4, .74, 1.77, st, (-1.13, 1.15), .27, g, fr, bk, ((-.02, (-.33, .33), .48), (.92, (0,), 1.2)), (-.62, .28, 1.22), (.48, .45, .40)))
    # セダン
    st = [(-2.12, .66, .72, .30, .62, .64, .55), (-2.06, .74, .80, .24, .70, .76, .66), (-1.8, .79, .845, .22, .80, .86, .70), (-1.0, .80, .85, .22, .90, .96, .70), (-.86, .80, .85, .22, .92, 1.02, .68), (-.10, .80, .85, .22, .94, 1.40, .56), (.10, .80, .85, .22, .94, 1.42, .56), (.62, .80, .85, .22, .95, 1.42, .56), (.76, .80, .85, .22, .95, 1.41, .56), (1.18, .80, .85, .22, .96, 1.32, .56), (1.62, .79, .845, .22, .96, 1.02, .66), (2.0, .77, .82, .24, .92, .95, .66), (2.1, .72, .76, .32, .82, .84, .6)]
    def g(i, j): return (i == 4 and j >= 5) or (j == 4 and i in (4, 5, 6, 8)) or (i == 9 and j >= 5)
    def fr(m): [lamp2(m, s * .54, -2.075, .665, .34, .13) for s in (-1, 1)]; grille(m, -2.10, .60, .72, .13, 4); bumper(m, .78, -2.10, .40, .08); mirror(m, .96, -.60, 1.02); [m.box('chrome', .02, .16, .025, s * .853, y, .82, tint=(.85, .85, .85)) for s in (-1, 1) for y in (.05, .95)]
    def bk(m): tail(m, .55, 2.085, .72, .36, .14, False); bumper(m, .78, 2.10, .40, .08); m.box('chrome', .6, .03, .03, 0, 2.09, .80, tint=(.75, .75, .76), seg=9).tube('chrome', [(.5, 1.95, .24), (.5, 2.15, .24)], .028, 6, (.6, .6, .6)); [m.tube('vc', [(s * .64, .9, 1.415), (s * .64, 1.0, 1.44)], .012, 4, BK) for s in (1,)]
    out.append(car('sedan', 4.2, .85, 1.42, st, (-1.32, 1.32), .30, g, fr, bk, ((.12, (-.37, .37), .5), (.98, (0,), 1.3)), (-.72, .32, 1.06), (.30, .31, .34)))
    # 軽トラ（荷台つき）
    st = [(-1.68, .62, .68, .34, .92, .95, .6), (-1.66, .69, .72, .28, 1.0, 1.05, .64), (-1.60, .70, .735, .26, 1.04, 1.14, .66), (-1.22, .71, .74, .26, 1.06, 1.68, .62), (-1.08, .71, .74, .26, 1.06, 1.75, .62), (-.56, .71, .74, .26, 1.06, 1.77, .62), (-.44, .70, .735, .26, 1.06, 1.74, .60)]
    def g(i, j): return (i == 2 and j >= 5) or (j == 4 and i in (3, 4))
    def fr(m): [lamp2(m, s * .52, -1.655, .74, .24, .18) for s in (-1, 1)]; grille(m, -1.675, .74, .62, .09, 2); bumper(m, .70, -1.68, .45, .08, (.55, .55, .56)); [m.box('vc', .08, .05, .2, s * .86, -1.28, 1.25, tint=BK).tube('vc', [(s * .74, -1.3, 1.2), (s * .86, -1.3, 1.25)], .012, 4, BK) for s in (-1, 1)]; m.quad('glass2', (.56, -.425, 1.15), (-.56, -.435, 1.15), (-.54, -.435, 1.6), (.54, -.435, 1.6), (.16, .19, .21))
    def bk(m):
        m.box('carbody', 1.42, 2.02, .05, 0, .66, .66); 
        for s in (-1, 1): m.box('carbody', .035, 2.02, .29, s * .71, .66, .82); [m.box('carbody', .05, .04, .27, s * .735, y, .81, tint=(.9, .9, .9)) for y in (-.2, .4, 1.0, 1.55)]
        m.box('carbody', 1.42, .035, .29, 0, 1.67, .82); m.tube('vc', [(-.68, -.34, .68), (-.68, -.34, 1.72), (.68, -.34, 1.72), (.68, -.34, .68)], .02, 6, WH).tube('vc', [(-.68, -.34, 1.3), (.68, -.34, 1.3)], .016, 5, WH); [m.box('gloss', .2, .03, .09, s * .56, 1.70, .55, tint=(.75, .1, .05)) for s in (-1, 1)]
    out.append(car('keitora', 3.36, .74, 1.77, st, (-1.16, .98), .27, g, fr, bk, ((-.84, (-.33, .33), .5),), (-1.28, -.50), (.28, .28, .29)))
    # 路線バス
    st = [(-4.45, 1.0, 1.06, .42, 1.25, 1.3, .98), (-4.40, 1.08, 1.13, .38, 1.28, 1.34, 1.02), (-4.22, 1.1, 1.15, .36, 1.3, 2.82, .98), (-4.0, 1.1, 1.15, .36, 1.3, 2.95, .98)] + [(y, 1.1, 1.15, .36, 1.3, 2.98, .98) for x in (-2.9, -1.7, -.5, .7, 1.9, 3.1) for y in (x - .07, x + .07)] + [(4.1, 1.1, 1.15, .36, 1.3, 2.97, .98), (4.32, 1.09, 1.14, .38, 1.3, 2.9, .97), (4.42, 1.05, 1.1, .45, 1.28, 1.6, .95)]
    def g(i, j):
        if (i == 1 and j >= 5) or (j == 4 and i >= 3 and i % 2 == 1 and i < 16) or (i == 17 and j >= 5): return True
        return ('carbody', (.96, .94, .86)) if j not in (1, 2) else ('carbody', (.80, .20, .16)) if j == 2 else ('carbody', (.16, .30, .55))
    def fr(m): [lamp2(m, s * .82, -4.43, .82, .26, .26) for s in (-1, 1)]; m.quad('sign2', (-.7, -4.30, 2.50), (.7, -4.30, 2.50), (.7, -4.22, 2.86), (-.7, -4.22, 2.86), uv=U2['busdest']).box('vc', 2.2, .08, .22, 0, -4.44, .5, tint=(.75, .75, .74)); [m.tube('vc', [(s * 1.1, -4.3, 2.6), (s * 1.3, -4.55, 2.5), (s * 1.3, -4.55, 2.2)], .018, 5, BK).box('vc', .16, .06, .34, s * 1.3, -4.55, 2.1, tint=BK) for s in (-1, 1)]; [m.quad('sign2', *(((s * 1.156, s * 1.0, .72), (s * 1.156, s * -1.0, .72), (s * 1.156, s * -1.0, 1.12), (s * 1.156, s * 1.0, 1.12)) if s < 0 else ((1.156, -1.0, .72), (1.156, 1.0, .72), (1.156, 1.0, 1.12), (1.156, -1.0, 1.12))), uv=U2['busname']) for s in (-1, 1)]; m.box('vc', .03, .95, 1.95, -1.15, -3.4, 1.45, tint=(.3, .33, .35)).box('glass2', .04, .8, 1.6, -1.15, -3.4, 1.5, tint=(.16, .19, .21)); [m.tube('vc', [(x, -3.9, 2.62), (x, 4.0, 2.62)], .018, 5, (.8, .8, .8)) for x in (-.35, .35)]; [m.tube('vc', [(x, y, 2.6), (x, y, .6)], .018, 5, (.95, .75, .2)) for x in (-.35, .35) for y in (-2.3, .1, 2.5)]
    def bk(m): [m.ball('gloss', .5, s * .9, 4.40, .95, 10, (.75, .07, .05), sx=.2, sy=.1, sz=.2) for s in (-1, 1)]; m.box('vc', 2.2, .08, .2, 0, 4.42, .5, tint=(.75, .75, .74))
    out.append(car('bus', 8.9, 1.15, 3.0, st, (-2.75, 2.35), .46, g, fr, bk, [(-3.3, (-.62,), .55)] + [(-1.9 + i * .82, (-.72, .72), .72) for i in range(7)] + [(4.0, (0,), 2.0)], (), (.16, .28, .50))); return out
def tractor():
    m = Model('tractor'); red = (.80, .14, .10); loft(m, [(-1.35, .2, .24, .62, .95, .98, .18), (-1.30, .24, .28, .58, 1.02, 1.06, .22), (-.9, .26, .30, .56, 1.08, 1.14, .24), (-.1, .28, .32, .56, 1.12, 1.18, .26), (-.05, .26, .30, .58, 1.10, 1.14, .24)], 'gloss', tint=red); m.box('vc', .42, 1.6, .3, 0, -.2, .55, tint=DG); [lamp2(m, s * .15, -1.33, .92, .12, .12) for s in (-1, 1)]; m.box('vc', .4, .02, .3, 0, -1.36, .74, tint=BK)
    for s in (-1, 1):
        for x, y, r, w in ((.52, -.95, .32, .18), (.62, .62, .58, .32)):
            m.lathe('vc', [(0, -w / 2), (r * .92, -w / 2), (r, -w * .3), (r, w * .3), (r * .92, w / 2), (r * .6, w / 2), (r * .55, w * .3), (0, w * .25)], 18, s * x, y, r, ry=s * PI / 2, tint=(.11, .11, .11)); m.lathe('gloss', [(r * .55, w * .31), (r * .2, w * .2), (0, w * .3)], 14, s * x, y, r, ry=s * PI / 2, tint=(.92, .78, .2)); n = 12 if r < .4 else 18
            for i in range(n): a = 2 * PI * i / n; m.box('vc', w * .95, .05, .05, s * x, y + math.cos(a) * r, r + math.sin(a) * r, rx=a, rz=.35 * (1 if i % 2 else -1), tint=(.13, .13, .13))
        P = [(s * .62, .62 + math.cos(a) * .68, .58 + math.sin(a) * .68) for a in np.linspace(.3, 2.7, 8)]
        for a, b in zip(P, P[1:]): m.quad('gloss', *((a, b, (b[0] - s * .3, b[1], b[2]), (a[0] - s * .3, a[1], a[2])) if s < 0 else ((a[0] - .3, a[1], a[2]), (b[0] - .3, b[1], b[2]), b, a)), red)
    m.box('vc', .42, .42, .1, 0, .6, .98, tint=BK).box('vc', .42, .08, .36, 0, .82, 1.18, tint=BK).tube('vc', [(0, .05, 1.1), (0, .22, 1.35)], .02, 5, BK).lathe('vc', [(.17, 0), (.185, .012), (.17, .024)], 16, 0, .2, 1.33, .5, tint=BK).tube('vc', [(.2, -.6, 1.1), (.2, -.6, 1.75)], .03, 6, DG); m.tube('vc', [(-.45, 1.0, .9), (-.45, 1.0, 2.0), (.45, 1.0, 2.0), (.45, 1.0, .9)], .03, 6, DG); m.box('vc', 1.3, .35, .3, 0, 1.45, .4, tint=red); [m.box('vc', .03, .3, .12, x, 1.5, .18, rx=x * 9, tint=GY) for x in np.linspace(-.6, .6, 13)]; return m
def gasstand():
    m = Model('gasstand'); m.box('concrete', 22, 15, .1, 0, 0, .05, seg=3); red = (.82, .15, .12)
    m.push(0, -2.6, 0); [m.box('gloss', .3, .3, 4.4, x, 0, 2.2, tint=(.95, .95, .93)) for x in (-3.6, 3.6)]; m.box('gloss', 11.5, 7, .12, 0, 0, 4.45, tint=(.94, .94, .92), seg=2.5)
    for a, b, c, e in (((-5.75, -3.5), (5.75, -3.5), 0, 1), ((5.75, -3.5), (5.75, 3.5), 0, 0), ((5.75, 3.5), (-5.75, 3.5), 0, 0), ((-5.75, 3.5), (-5.75, -3.5), 0, 0)): m.quad('gloss', (*a, 4.4), (*b, 4.4), (*b, 5.1), (*a, 5.1), red, 2).quad('gloss', *((*( (p[0] * 1.002), p[1] * 1.002), z) for p, z in ((a, 4.4), (b, 4.4), (b, 4.56), (a, 4.56))), (.96, .78, .16), 2)
    m.quad('sign2', (-2.2, -3.52, 4.6), (2.2, -3.52, 4.6), (2.2, -3.52, 5.06), (-2.2, -3.52, 5.06), uv=(U2['gas'][0], U2['gas'][1] + .03, U2['gas'][2], U2['gas'][3])); m.box('concrete', 9, 1.3, .18, 0, 0, .18)
    for x in (-1.6, 1.6):
        m.box('gloss', .9, .5, 1.5, x, 0, 1.0, tint=(.95, .95, .94)).box('gloss', .92, .52, .28, x, 0, 1.88, tint=red)
        for s in (-1, 1): m.box('vc', .66, .02, .32, x, s * .26, 1.5, tint=(.05, .07, .06)); [m.box('vc', .09, .022, .14, x - .2 + i * .13, s * .262, 1.52, tint=(.75, .9, .6)) for i in range(4)]; m.tube('vc', [(x + s * .48, 0, 1.5), (x + s * .62, 0, 1.0), (x + s * .62, 0, .5), (x + s * .5, 0, .75), (x + s * .5, 0, 1.2)], .022, 6, BK).box('gloss', .06, .1, .24, x + s * .5, 0, 1.25, tint=((.85, .2, .1), (.95, .8, .1))[s > 0])
    m.pop(); m.push(0, 4.6, .1); w, d, h = 9, 4.6, 3.1; m.box('concrete', w, d, .1, 0, 0, .05); [m.quad('plaster', (*a, 0), (*b, 0), (*b, h), (*a, h), (.96, .95, .92)) for a, b in (((w / 2, -d / 2), (w / 2, d / 2)), ((w / 2, d / 2), (-w / 2, d / 2)), ((-w / 2, d / 2), (-w / 2, -d / 2)))]; m.box('gloss', w + .5, d + .7, .22, 0, -.1, h + .1, tint=(.93, .93, .92)).quad('gloss', (-w / 2 - .25, -d / 2 - .46, h), (w / 2 + .25, -d / 2 - .46, h), (w / 2 + .25, -d / 2 - .46, h + .3), (-w / 2 - .25, -d / 2 - .46, h + .3), red)
    m.quad('plaster', (-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, -d / 2, .6), (-w / 2, -d / 2, .6), (.9, .9, .88)).quad('glass', (-w / 2, -d / 2, .6), (1.4, -d / 2, .6), (1.4, -d / 2, 2.5), (-w / 2, -d / 2, 2.5), (.45, .52, .54)).quad('plaster', (-w / 2, -d / 2, 2.5), (w / 2, -d / 2, 2.5), (w / 2, -d / 2, h), (-w / 2, -d / 2, h), (.95, .95, .92)); [m.box('chrome', .06, .06, 2.5, x, -d / 2, 1.25, tint=GY) for x in (-4.4, -3, -1.6, -.2, 1.4)]
    m.quad('tin', (1.5, -d / 2 - .01, .05), (4.4, -d / 2 - .01, .05), (4.4, -d / 2 - .01, 2.5), (1.5, -d / 2 - .01, 2.5), (.75, .78, .8)); u = U2['price']; m.pop()
    m.push(-9.6, -6.4, 0); m.box('chrome', .16, .16, 5.4, 0, 0, 2.7, tint=GY); [m.quad('sign2', *(((-.75, y, z0), (.75, y, z0), (.75, y, z1), (-.75, y, z1)) if y < 0 else ((.75, y, z0), (-.75, y, z0), (-.75, y, z1), (.75, y, z1))), uv=q) for y in (-.12, .12) for z0, z1, q in ((2.4, 4.4, U2['price']),)]; m.box('gloss', 1.6, .2, 2.1, 0, 0, 3.4, tint=BK); m.box('gloss', 2.6, .26, .9, 0, 0, 5.0, tint=red); [m.quad('sign2', *(((-1.25, y, 4.6), (1.25, y, 4.6), (1.25, y, 5.4), (-1.25, y, 5.4)) if y < 0 else ((1.25, y, 4.6), (-1.25, y, 4.6), (-1.25, y, 5.4), (1.25, y, 5.4))), uv=U2['gas']) for y in (-.14, .14)]; m.pop()
    [m.lathe('vc', [(.16, 0), (.3, .01), (.32, .1), (.3, .2), (.16, .21)], 14, 6.2 + (i // 4) * .75, 2.2, .1 + (i % 4) * .22, tint=(.12, .12, .12)) for i in range(8)]; [m.cyl('gloss', .29, .88, 8.4 + i * .65, 3.0, .55, 14, tint=((.2, .35, .6), (.75, .2, .15), (.3, .5, .3))[i]) for i in range(3)]; m.box('concrete', 22, .14, 1.0, 0, 7.4, .5, tint=(.9, .9, .88), seg=3); return m
def shokudo():
    m = Model('shokudo'); w, d = 11, 7.4; dk = (.62, .5, .42); m.box('concrete', w + 1, d + 1.4, .12, 0, -.2, .06, seg=2); m.push(0, 0, .1); frame_walls(m, w, d, 0, 3.0, True, (.97, .93, .84)); m.pop()
    m.box('boards', 3.4, .08, 2.3, -.6, -d / 2 - .02, 1.25, tint=(.5, .42, .34)); [glassdoor(m, x, .1, 1.35, 2.05, -d / 2 - .09) for x in (-1.3, .1)]; tiled_gable(m, w + 1.6, d + 2.0, 3.1, 2.3); [m.poly('plaster', q if e > 0 else [q[1], q[0], q[2]], None, (.95, .9, .8)) for e in (-1, 1) for q in ([(e * (w / 2 - .02), -d / 2, 3.1), (e * (w / 2 - .02), d / 2, 3.1), (e * (w / 2 - .02), 0, 5.2)],)]
    m.quad('sign2', (-4.2, -d / 2 - 1.12, 3.42), (2.6, -d / 2 - 1.12, 3.42), (2.6, -d / 2 - 1.0, 4.5), (-4.2, -d / 2 - 1.0, 4.5), uv=U2['shoku'], seg=2).box('wood', 7.0, .08, 1.2, -.8, -d / 2 - 1.0, 3.95, tint=dk, rx=-.1); u = U2['noren']
    for i in range(4): x = -1.9 + i * .66; m.quad('sign2', (x, -d / 2 - .3, 1.62 + .01 * i), (x + .63, -d / 2 - .27, 1.62), (x + .63, -d / 2 - .24, 2.25), (x, -d / 2 - .24, 2.25), uv=(u[0] + (u[2] - u[0]) * i / 4, u[1], u[0] + (u[2] - u[0]) * (i + 1) / 4, u[3]))
    m.tube('wood', [(-2.1, -d / 2 - .24, 2.27), (.9, -d / 2 - .24, 2.27)], .02, 6, (.7, .55, .4)); m.box('wood', 2.3, .5, .1, 3.2, -d / 2 - .3, .72, tint=dk).box('wood', 2.4, .55, .08, 3.2, -d / 2 - .28, 1.95, tint=dk)
    FC = [(.85, .5, .2), (.9, .85, .7), (.5, .3, .15), (.95, .75, .3), (.8, .25, .15), (.55, .65, .3)]
    for s in range(2): m.box('wood', 2.2, .42, .04, 3.2, -d / 2 - .28, .8 + s * .52, tint=(.85, .72, .55)); [m.lathe('vc', [(.05, 0), (.12, .05), (.13, .06), (0, .055)], 10, 2.35 + i * .42, -d / 2 - .3, .83 + s * .52, tint=(.94, .94, .92)).ball('vc', .1, 2.35 + i * .42, -d / 2 - .3, .87 + s * .52, 8, FC[(i + s * 3) % 6], sz=.45) for i in range(5)]
    m.quad('sign2', (-4.6, -d / 2 - .09, .9), (-3.4, -d / 2 - .09, .9), (-3.4, -d / 2 - .09, 1.8), (-4.6, -d / 2 - .09, 1.8), uv=U2['menu']); m.lathe('gloss', [(.08, 0), (.24, .06), (.29, .3), (.24, .54), (.08, .6)], 14, 1.35, -d / 2 - .75, 1.95, tint=(.85, .16, .12)); m.tube('chrome', [(w / 2 + .25, 1, .8), (w / 2 + .25, 1, 4.6), (w / 2 + .1, 1, 4.9)], .17, 10, GY).box('vc', .8, .35, .6, w / 2 + .25, -1.2, .45, tint=(.88, .88, .86)).lathe('vc', [(.0, .0), (.22, 0), (.22, .02)], 14, w / 2 + .66, -1.2, .45, ry=PI / 2, tint=DG)
    m.push(-4.9, -d / 2 - 1.3, 0); m.cyl('chrome', .02, 2.4, 0, 0, 1.2, 6, tint=GY).quad('sign2', (.03, 0, 1.0), (.63, .02, 1.0), (.63, 0, 2.3), (.03, 0, 2.3), uv=U2['kori']).quad('sign2', (.63, .01, 1.0), (.03, .01, 1.0), (.03, .01, 2.3), (.63, .01, 2.3), uv=(U2['kori'][2], U2['kori'][1], U2['kori'][0], U2['kori'][3])); m.pop(); [m.box('wood', 1.5, .34, .05, x, -d / 2 - 1.3, .44, tint=(.8, .68, .52)).box('wood', .05, .3, .42, x - .6, -d / 2 - 1.3, .22, tint=dk).box('wood', .05, .3, .42, x + .6, -d / 2 - 1.3, .22, tint=dk) for x in (3.2,)]; return m
def nobori():
    out = []
    for k in ('n_hiya', 'n_yasai', 'n_suika', 'n_wash', 'n_matsuri'):
        m = Model(k); m.cyl('vc', .018, 3.1, 0, 0, 1.55, 6, tint=(.95, .95, .95)).tube('vc', [(0, 0, 3.02), (.6, 0, 3.02)], .01, 5, WH).cyl('concrete', .17, .12, 0, 0, .06, 10); u = U2[k]; N = 6
        for i in range(N):
            z0, z1 = .75 + 2.25 * i / N, .75 + 2.25 * (i + 1) / N; f = lambda z: .05 * math.sin(z * 4); v0, v1 = u[1] + (u[3] - u[1]) * i / N, u[1] + (u[3] - u[1]) * (i + 1) / N
            m.poly('flag', [(.02, 0, z0), (.6, f(z0), z0), (.6, f(z1), z1), (.02, 0, z1)], [(u[0], v0), (u[2], v0), (u[2], v1), (u[0], v1)])
        out.append(m)
    return out
def firetower():
    m = Model('firetower'); H = 10.5; c = (.62, .30, .22); r = lambda z: 1.25 - .75 * z / H; P = lambda i, z: (math.cos(PI / 4 + i * PI / 2) * r(z) * 1.2, math.sin(PI / 4 + i * PI / 2) * r(z) * 1.2, z); L = [0, 1.8, 3.5, 5.1, 6.6, 8.0, 9.2]
    for i in range(4):
        m.tube('paint', [P(i, 0), P(i, H)], .055, 5, c); m.box('concrete', .5, .5, .3, *P(i, .1))
        for a, b in zip(L, L[1:]): m.tube('paint', [P(i, a), P(i + 1, b)], .022, 4, c).tube('paint', [P(i + 1, a), P(i, b)], .022, 4, c).tube('paint', [P(i, b), P(i + 1, b)], .03, 4, c)
    m.lathe('tin', [(0, 8.55), (1.25, 8.55), (1.25, 8.62), (0, 8.62)], 8, tint=c); [m.tube('paint', [(math.cos(a) * 1.2, math.sin(a) * 1.2, z) for a in np.linspace(0, 2 * PI, 9)], .02, 4, c) for z in (9.1, 9.6)]; [m.tube('paint', [(math.cos(a) * 1.2, math.sin(a) * 1.2, 8.6), (math.cos(a) * 1.2, math.sin(a) * 1.2, 9.6)], .02, 4, c) for a in np.linspace(0, 2 * PI, 9)[:8]]
    m.lathe('tin', [(1.35, H), (1.3, H + .06), (.6, H + .45), (0, H + 1.0)], 8, tint=(.45, .5, .5)).tube('paint', [(0, 0, H + .9), (0, 0, H + 1.8)], .02, 4, c); m.lathe('copper', [(.2, 0), (.21, .1), (.17, .4), (.08, .52), (0, .54)], 14, .2, 0, 9.35, tint=(.5, .46, .34)); [m.tube('paint', [(x, -1.02, 0), (x, -.42, 8.6)], .02, 4, c) for x in (-.2, .2)]; [m.tube('paint', [(-.2, -1.02 + .6 * z / 8.6, z), (.2, -1.02 + .6 * z / 8.6, z)], .014, 4, c) for z in np.arange(.3, 8.6, .33)]
    for a in (0, PI / 2, PI, 3 * PI / 2): m.push(0, 0, 7.4, 0, 0, a); m.lathe('gloss', [(.06, 0), (.09, .2), (.3, .55), (.3, .57), (.08, .22), (0, .2)], 12, 0, -.75, 0, PI / 2, tint=(.88, .88, .84)); m.pop()
    m.tube('vc', [(0, -.55, 1.9), (.16, -.55, 9.2)], .012, 4, (.85, .8, .6)); return m
def firehouse():
    m = Model('firehouse'); w, d, h = 4.6, 5, 3; m.box('concrete', w + .6, d + 1.6, .1, 0, -.4, .05); [m.quad('tin', (*a, 0), (*b, 0), (*b, h), (*a, h), (.93, .92, .86)) for a, b in (((w / 2, -d / 2), (w / 2, d / 2)), ((w / 2, d / 2), (-w / 2, d / 2)), ((-w / 2, d / 2), (-w / 2, -d / 2)))]; tiled_gable(m, d + .8, w + .9, h, 1.1, mat='tin') if 0 else m.box('tin', w + .7, d + .9, .14, 0, 0, h + .16, rx=.05, tint=(.75, .3, .25)); m.quad('sign2', (-w / 2 + .3, -d / 2 - .02, .1), (w / 2 - .3, -d / 2 - .02, .1), (w / 2 - .3, -d / 2 - .02, 2.7), (-w / 2 + .3, -d / 2 - .02, 2.7), uv=U2['fire'], seg=3)
    [m.box('gloss', .3, .2, h, s * (w / 2 - .15), -d / 2, h / 2, tint=(.93, .92, .88)) for s in (-1, 1)]; m.box('gloss', w, .2, .34, 0, -d / 2, h - .16, tint=(.93, .92, .88)); m.lathe('gloss', [(.0, .0), (.13, .02), (.16, .12), (.1, .24), (0, .26)], 12, 0, -d / 2 - .16, h - .1, tint=(.95, .1, .06)); m.box('gloss', .5, .3, .7, w / 2 + .3, -d / 2 + .6, .35, tint=(.82, .12, .1)); m.quad('sign2', (w / 2 + .02, -1.2, 1.3), (w / 2 + .02, .8, 1.3), (w / 2 + .02, .8, 2.3), (w / 2 + .02, -1.2, 2.3), uv=U2['warn']); return m
def chokubai():
    m = Model('chokubai'); w, d = 4.4, 2.2; dk = (.7, .58, .46); [m.box('wood', .1, .1, 2.5 if y < 0 else 2.2, x, y, 1.2, tint=dk) for x in (-2.1, 0, 2.1) for y in (-1, 1)]; m.box('tin', w + .7, d + 1.0, .05, 0, 0, 2.48, rx=-.13, tint=(.55, .68, .72)); m.quad('boards', (2.1, 1, .1), (-2.1, 1, .1), (-2.1, 1, 2.2), (2.1, 1, 2.2), (.7, .6, .5)).quad('boards', (-2.1, .98, .1), (2.1, .98, .1), (2.1, .98, 2.2), (-2.1, .98, 2.2), (.7, .6, .5)); u = U2['choku']; m.quad('sign2', (-1.0, -1.06, 1.86), (1.0, -1.06, 1.86), (1.0, -1.1, 2.56), (-1.0, -1.1, 2.56), uv=u)
    V_ = [((.80, .16, .12), 1), ((.32, .55, .2), 2.6), ((.36, .2, .42), 1.7), ((.92, .8, .25), 2.2), ((.92, .5, .15), 2)]
    for s, (y, z) in enumerate(((-.7, .62), (0, .95), (.6, 1.28))):
        m.box('wood', 4.1, .62, .06, 0, y, z, tint=(.82, .7, .54), rx=.16)
        for k in range(5):
            cx = -1.64 + k * .82; c, l = V_[(k + s * 2) % 5]; m.box('wood', .7, .5, .1, cx, y, z + .07, tint=(.9, .8, .6), rx=.16); [m.ball('gloss', .055, cx - .24 + (i % 5) * .12, y - .15 + (i // 5) * .15, z + .15 + (i // 5) * .024, 7, c, sy=l * .8, sx=1) for i in range(15)]
    m.lathe('chrome', [(.09, 0), (.09, .2), (.08, .2), (.08, .02)], 10, 1.9, -1.0, .72, tint=(.75, .7, .5)); 
    for i in range(7): x = -1.7 + (i % 5) * .42 + (i // 5) * .2; m.ball('gloss', .19, x, -1.45, .19 + (i // 5) * .3, 12, (.13, .30, .12))
    return m
def misc():
    out = []; m = Model('post'); m.box('concrete', .5, .5, .1, 0, 0, .05).box('gloss', .34, .3, .8, 0, 0, .5, tint=(.72, .1, .08)).box('gloss', .5, .42, .62, 0, 0, 1.2, tint=(.78, .11, .09)).quad('sign2', (-.24, -.215, .93), (.24, -.215, .93), (.24, -.215, 1.47), (-.24, -.215, 1.47), uv=U2['post']).box('gloss', .54, .46, .06, 0, 0, 1.54, tint=(.7, .1, .08)); out.append(m)
    m = Model('phonebox'); m.box('concrete', 1.0, 1.0, .1, 0, 0, .05); [m.box('chrome', .06, .06, 2.1, x, y, 1.15, tint=GY) for x in (-.43, .43) for y in (-.43, .43)]; m.box('gloss', 1.0, 1.0, .22, 0, 0, 2.26, tint=(.9, .95, .92)).quad('sign2', (-.42, -.505, 2.17), (.42, -.505, 2.17), (.42, -.505, 2.35), (-.42, -.505, 2.35), uv=U2['tel']); [m.quad('vinyl', *q, (.8, .9, .9)) for q in (((.43, -.43, .1), (.43, .43, .1), (.43, .43, 2.1), (.43, -.43, 2.1)), ((-.43, .43, .1), (-.43, -.43, .1), (-.43, -.43, 2.1), (-.43, .43, 2.1)), ((.43, .43, .1), (-.43, .43, .1), (-.43, .43, 2.1), (.43, .43, 2.1)))]; m.box('wood', .7, .3, .05, 0, .25, .9, tint=GY).box('gloss', .34, .26, .42, 0, .28, 1.15, tint=(.25, .62, .36)).box('vc', .2, .02, .12, .02, .14, 1.22, tint=(.7, .75, .7)).tube('vc', [(-.22, .2, 1.3), (-.24, .16, 1.15), (-.22, .2, 1.0)], .03, 6, BK); out.append(m)
    for n, k in (('warnsign', 'warn'), ('warnsign2', 'warn2')): m = Model(n); [m.box('wood', .08, .06, 1.7, x, .04, .85, tint=(.7, .6, .5)) for x in (-.5, .5)]; m.quad('sign2', (-.8, 0, 1.0), (.8, 0, 1.0), (.8, 0, 1.8), (-.8, 0, 1.8), uv=U2[k]).box('boards', 1.62, .03, .82, 0, .02, 1.4, tint=(.7, .6, .5)); out.append(m)
    m = Model('bosai'); m.cyl('concrete', .16, 8.5, 0, 0, 4.25, 10, r2=.11); [(m.push(0, 0, 8.0, 0, 0, a), m.lathe('gloss', [(.05, 0), (.1, .25), (.3, .5), (.31, .53), (.1, .28), (0, .26)], 12, 0, -.15, 0, PI / 2, tint=(.75, .77, .76)), m.pop()) for a in (0, PI / 2, PI, -PI / 2)]; m.box('vc', .4, .25, .6, 0, -.25, 1.6, tint=(.7, .72, .7)); out.append(m)
    m = Model('pool'); m.lathe('gloss', [(.9, 0), (1.05, .06), (1.08, .14), (1.0, .2), (1.05, .26), (1.08, .34), (1.0, .4), (.9, .38), (.88, .1)], 24, tint=(.3, .6, .9)); m.lathe('glass', [(.92, .27), (0, .27)][::-1], 24, tint=(.45, .8, .95)); m.ball('gloss', .13, .3, .2, .36, 12, (.95, .3, .25)); out.append(m)
    m = Model('asagao'); 
    for x in (-.6, 0, .6):
        m.lathe('vc', [(.1, 0), (.15, .22), (.13, .22)], 10, x, 0, 0, tint=(.35, .5, .75)); [m.cyl('vc', .008, 1.3, x + a, b, .8, 5, tint=(.3, .55, .35)) for a, b in ((-.1, -.05), (.1, -.05), (0, .1))]; [m.tube('vc', [(x + math.cos(a) * .11, math.sin(a) * .11, z) for a in np.linspace(0, 2 * PI, 9)], .006, 4, (.3, .55, .35)) for z in (.6, 1.0, 1.4)]
        for i in range(26): a = R.uniform(0, 6.28); z = R.uniform(.25, 1.45); q = Vector((x + math.cos(a) * .14, math.sin(a) * .14, z)); n = Vector((math.cos(a), math.sin(a), .4)).normalized(); s = n.cross(Vector((0, 0, 1))).normalized(); u = n.cross(s); g = .07; m.poly('vc', [q - s * g, q - u * g * .3 - s * g * .5, q - u * g * 1.2, q - u * g * .3 + s * g * .5, q + s * g, q + u * g * .7], None, (.2, .42, .15)) if i % 4 else m.lathe('vc', [(.012, 0), (.03, .04), (.07, .06)], 9, *(q + n * .03), rx=0, ry=PI / 2, rz=a, tint=((.35, .3, .8), (.8, .3, .55), (.5, .35, .8))[i % 3])
    out.append(m); return out
def devices():
    out = []; bam = (.62, .66, .34)
    m = Model('mortar'); m.box('wood', 1.5, .5, .12, 0, -.2, .06, tint=(.75, .62, .48)).box('wood', 1.5, .5, .12, 0, .25, .06, tint=(.75, .62, .48)); [m.box('wood', .1, .1, 1.0, x, .3, .5, rx=.2, tint=(.7, .58, .44)) for x in (-.7, .7)]; m.box('wood', 1.6, .1, .1, 0, .22, .9, tint=(.7, .58, .44))
    for x in (-.45, 0, .45): m.push(x, .02, .1, .18); m.lathe('gloss', [(0, 0), (.17, 0), (.17, 1.45), (.14, 1.45), (.14, .5), (0, .5)], 14, tint=(.24, .25, .27)); [m.lathe('straw', [(.18, z), (.19, z + .03), (.18, z + .07)], 12, tint=(.82, .70, .45)) for z in (.3, .8, 1.25)]; m.pop()
    out.append(m); m = Model('launcher'); m.box('wood', .9, .8, .08, 0, 0, 0, tint=(.7, .6, .45))
    for i in range(5):
        for j in range(4): m.lathe('vc', [(0, 0), (.075, 0), (.075, 1.25), (.055, 1.25), (.055, .2), (0, .2)], 9, (i - 2) * .17, .55, .14 + j * .17, PI / 2, tint=bam).lathe('gloss', [(.045, .9), (.05, 1.15), (0, 1.34)], 8, (i - 2) * .17, .55, .14 + j * .17, PI / 2, tint=((.9, .2, .15), (.95, .8, .2), (.2, .5, .85))[(i + j) % 3])
    [m.box('wood', .95, .06, .74, 0, y, .40, tint=(.7, .6, .45), faces='xXyY') for y in ()]; [m.box('straw', .95, .05, .04, 0, y, z, tint=(.8, .7, .45)) for y in (-.45, .3) for z in (.04, .75)]; out.append(m)
    m = Model('stand'); m.cyl('gloss', .3, .1, 0, 0, .05, 14, tint=DG).cyl('gloss', .09, .55, 0, 0, .35, 10, tint=GY); out.append(m)
    m = Model('dish'); m.lathe('gloss', [(0, 0), (.4, .05), (.8, .2), (1.15, .45), (1.17, .43), (.8, .16), (.4, .01), (0, -.04)], 26, 0, 0, 0, PI / 2, tint=(.93, .93, .9)); [m.tube('chrome', [(math.cos(a) * 1.1, -.42, math.sin(a) * 1.1), (0, -1.15, 0)], .02, 5, GY) for a in (.5, 2.6, 4.7)]; m.lathe('gloss', [(0, 0), (.1, 0), (.14, .1), (.08, .3), (.03, .34), (0, .34)], 12, 0, -1.0, 0, PI / 2, tint=(.85, .3, .15)); [m.lathe('copper', [(.17, z), (.19, z + .025), (.17, z + .05)], 14, 0, .0, 0, -PI / 2, tint=(.85, .5, .3)) for z in np.arange(.05, .55, .07)]; m.cyl('vc', .15, .6, 0, .32, 0, 12, rx=PI / 2, tint=(.3, .32, .35)); m.quad('sign2', (.5, .30, -.35), (-.5, .30, -.35), (-.5, .30, .35), (.5, .30, .35), uv=U2['beam']); [m.tube('vc', [(s * .1, .55, 0), (s * .3, .6, -.5), (s * .25, .3, -1.0)], .02, 5, c) for s, c in ((-1, (.8, .1, .1)), (1, BK))]; out.append(m)
    m = Model('battery'); m.box('gloss', .9, .6, .55, 0, 0, .3, tint=(.25, .42, .62)).box('vc', .92, .1, .3, 0, -.28, .42, tint=(.1, .1, .1)); [m.cyl('chrome', .03, .1, x, 0, .62, 8, tint=(.8, .6, .3)) for x in (-.3, .3)]; [m.lathe('vc', [(0, 0), (.05, 0), (.045, .02)], 10, x, -.335, .44, PI / 2, tint=c) for x, c in ((-.3, (.9, .2, .1)), (-.1, (.9, .8, .2)), (.1, (.2, .8, .3)))]; [m.lathe('vc', [(0, -.04), (.12, -.04), (.12, .04), (0, .04)], 12, x, y, .12, 0, PI / 2, tint=BK) for x in (-.47, .47) for y in (-.2, .2)]; out.append(m)
    m = Model('pumpcar'); red = (.82, .12, .1); m.box('gloss', .75, .5, .5, 0, 0, .5, tint=red).box('gloss', .5, .3, .25, 0, .05, .86, tint=DG).lathe('chrome', [(.09, 0), (.09, .2), (.11, .2), (.11, .26), (0, .26)], 12, .2, -.24, .5, PI / 2, tint=(.85, .8, .6)); m.tube('vc', [(-.45, .35, .3), (-.45, .35, .8), (.45, .35, .8), (.45, .35, .3)], .02, 5, GY); [m.lathe('vc', [(0, -.05), (.2, -.05), (.2, .05), (0, .05)], 14, x, 0, .2, 0, PI / 2, tint=BK) for x in (-.44, .44)]; [m.tube('cloth', [(.75 + math.cos(a) * r, .1 + math.sin(a) * r, .05 + k * .09) for a in np.linspace(0, 2 * PI, 13)], .04, 6, (.9, .88, .8)) for k, r in ((0, .3), (0, .2), (1, .28))]; out.append(m)
    m = Model('nozzle'); m.lathe('chrome', [(.03, 0), (.035, .1), (.03, .5), (.018, .75), (.02, .78)], 10, tint=(.9, .75, .4)).cyl('vc', .034, .2, 0, 0, .2, 10, tint=(.75, .15, .1)); out.append(m)
    m = Model('kusakari'); m.tube('chrome', [(0, 0, -.6), (0, 0, 1.1)], .014, 6, GY).box('gloss', .22, .2, .24, 0, 0, -.68, tint=(.9, .45, .1)).lathe('chrome', [(0, 0), (.13, 0), (.13, .004), (0, .004)], 20, 0, 0, 1.12, .5, tint=(.9, .9, .9)).tube('vc', [(-.22, -.1, .15), (0, 0, .1), (.22, -.1, .15)], .012, 5, BK); out.append(m)
    m = Model('sasumata'); m.tube('wood', [(0, 0, -.8), (0, 0, 1.3)], .017, 6, (.8, .65, .45)).tube('chrome', [(math.cos(a) * .24, 0, 1.55 + math.sin(a) * .24) for a in np.linspace(-.2 + PI, 2 * PI + .2, 11)], .014, 5, GY); out.append(m)
    m = Model('kuwa'); m.tube('wood', [(0, 0, -.6), (0, 0, .85)], .016, 6, (.8, .65, .45)).box('chrome', .16, .02, .3, 0, -.12, .8, rx=1.2, tint=(.55, .57, .6)); out.append(m)
    m = Model('megaphone'); m.lathe('gloss', [(.03, 0), (.04, .1), (.11, .3), (.115, .3)], 14, 0, 0, 0, PI / 2, tint=(.95, .95, .93)).lathe('gloss', [(.112, .28), (.12, .31), (.11, .31)], 14, 0, 0, 0, PI / 2, tint=(.85, .2, .15)); out.append(m)
    m = Model('onigiri'); P = [(0, .62), (.16, .56), (.5, -.12), (.52, -.3), (.4, -.42), (-.4, -.42), (-.52, -.3), (-.5, -.12), (-.16, .56)]; k = len(P); V = [(x * s, y, z * s + .42) for y, s in ((-.2, .86), (-.14, 1), (.14, 1), (.2, .86)) for x, z in P]; F = [[i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k] for i in range(3) for j in range(k)] + [list(range(k)), [3 * k + j for j in range(k)][::-1]]; sm(m, V, F, [('vc', (.97, .97, .94))] * len(F), 60); m.box('vc', .46, .42, .4, 0, 0, .19, tint=(.07, .09, .06)); out.append(m); return out
def ufos():
    out = []; al = (.72, .75, .78); m = Model('ufo'); m.lathe('chrome', [(0, -.35), (.7, -.34), (1.5, -.16), (2.3, 0), (2.36, .05), (2.3, .1), (1.5, .3), (.95, .45)], 36, tint=al); m.lathe('glassufo', [(.95, .45), (.88, .75), (.6, 1.05), (.25, 1.2), (0, 1.22)], 24, tint=(.45, .75, .7)); [m.ball('glow', .12, math.cos(a) * 1.9, math.sin(a) * 1.9, -.10, 8, (.6, 1, .7), sz=.6) for a in np.arange(12) * PI / 6]; m.lathe('glow', [(0, -.36), (.45, -.36), (.45, -.35)], 20, tint=(.7, 1, .8)); out.append(m)
    m = Model('mothership'); m.lathe('hull', [(0, -5), (9, -4.8), (10, -4.0), (24, -2.6), (25, -1.6), (39, -.6), (40, 0), (39, .7), (28, 2.4), (27, 3.4), (14, 5.6), (12, 8), (6, 10.5), (0, 11)], 64, tint=(.62, .65, .68)); rr = np.random.default_rng(5)
    for r0, z0, n in ((16, -3.6, 26), (32, -1.35, 44), (33, 1.75, 40), (20, 4.6, 26)):
        for i in range(n): a = 2 * PI * i / n; s = rr.uniform(.4, 1.4); m.box('hull', rr.uniform(1.2, 3), rr.uniform(1, 2.4), s, math.cos(a) * r0, math.sin(a) * r0, z0 + (-.2 if z0 < 0 else .2), rz=a, tint=tuple(np.array((.5, .53, .56)) * rr.uniform(.7, 1.15)))
    [m.ball('glow', .75, math.cos(a) * 38.4, math.sin(a) * 38.4, -.55, 8, (1, .85, .5) if i % 2 else (.5, .9, 1), sz=.6) for i, a in enumerate(np.arange(36) * PI / 18)]; m.lathe('glow', [(0, -5.05), (6, -5.05), (6.2, -4.9)], 32, tint=(.6, 1, .85)); [m.tube('glow', [(math.cos(a) * 10.5, math.sin(a) * 10.5, -4.1), (math.cos(a) * 23.5, math.sin(a) * 23.5, -2.75)], .22, 5, (.5, .85, 1)) for a in np.arange(12) * PI / 6]; out.append(m)
    m = Model('raygun'); m.lathe('gloss', [(.03, 0), (.05, .1), (.03, .25), (.02, .4), (.045, .42), (0, .44)], 10, tint=(.75, .3, .75)).box('gloss', .03, .06, .12, 0, .05, .04, tint=DG); out.append(m); return out
G = dict(tractor=tractor, gas=gasstand, shokudo=shokudo, nobori=nobori, tower=firetower, firehouse=firehouse, choku=chokubai, misc=misc, dev=devices, ufo=ufos)
if __name__ == '__main__':
    reset(); only = [a for a in sys.argv[1:]]; ms = []
    for k, f in G.items():
        if only and k not in only: continue
        r = f(); ms += r if isinstance(r, list) else [r]
    for m in ms: m.finish(ao=0 if m.name in ('mothership', 'ufo', 'raygun') else .8, dist=2.0, ground=m.name not in ('dish', 'launcher', 'nozzle', 'kusakari', 'sasumata', 'kuwa', 'megaphone', 'mothership', 'ufo'))
    if not only: export(os.path.join(ROOT, 'assets', 'models2.glb'))
    else:
        s = bpy.context.scene; sun(3.4, (.8, .25, .5), .05); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .72, .9, 1); ims = []; tx = {}
        for mt in bpy.data.materials:
            mt.use_nodes = True; n = mt.node_tree; b = n.nodes['Principled BSDF']; a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; b.inputs['Roughness'].default_value = .12 if mt.name in ('carbody', 'chrome', 'glass2', 'gloss') else .8; b.inputs['Metallic'].default_value = 1 if mt.name in ('chrome', 'hull') else 0; p = os.path.join(OUT, mt.name + '.webp')
            if os.path.exists(p):
                q = os.path.join(TMP, mt.name + '.png'); Image.open(p).convert('RGB').save(q); t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(q); x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; n.links.new(t.outputs[0], x.inputs[6]); n.links.new(a.outputs[0], x.inputs[7]); n.links.new(x.outputs[2], b.inputs[0])
            else: n.links.new(a.outputs[0], b.inputs[0])
        obs = [bpy.data.objects[m.name] for m in ms]
        for o in obs: o.hide_render = True
        for o in obs:
            o.hide_render = False; bb = np.array([c[:] for c in o.bound_box]); c = bb.mean(0); r = np.linalg.norm(bb.max(0) - bb.min(0)); e, z = .30, .55 if o.name not in ('mothership', 'ufo') else .5; dv = np.array([math.sin(z) * math.cos(e), -math.cos(z) * math.cos(e), math.sin(e) if o.name != 'mothership' else -.4]); L = c + dv * r * 3; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); cam.location = L; cam.rotation_euler = Vector(-dv).to_track_quat('-Z', 'Y').to_euler(); cam.data.type = 'ORTHO'; cam.data.ortho_scale = r * .92; cam.data.clip_end = 1000; s.camera = cam; ims.append(shoot(360, 300, 12)[..., :3]); o.hide_render = True
        n = 5; ims += [np.ones_like(ims[0])] * (-len(ims) % n); Image.fromarray((np.clip(np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]), 0, 1) * 255).astype(np.uint8)).save(os.environ.get('PREVIEW', '/tmp/m2.png'))
