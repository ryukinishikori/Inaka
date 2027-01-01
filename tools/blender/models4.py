"""町の建物・鉄道・車・武器 → assets/models4.glb   （道具は models.py / models2.py のものを使う）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import *
from models2 import sm, loft, car, cabin, seam, wipers, mirror, grille, bumper, tail, lamp2, wheel, BK, DG, GY, WH
import signs3; U3 = signs3.UV
SCALE['clean'] = 3; SCALE['roof'] = 1.8; SCALE['gravel2'] = 1.5; IV, CR, AL = (1.0, .97, .9), (.93, .9, .82), (.82, .85, .88)
def face(m, x, y, a): m.push(x, y, 0, 0, 0, a)                     # 壁の正面(-y)を a だけ回す
def sign(m, k, x, y, z, w, h, mat='sign3'): u = U3[k]; m.poly(mat, [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)], [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])])
def win(m, x, z, w, h, y=0, n=2, fr=AL, lite=True, sill=True):
    """アルミサッシの窓"""
    m.poly('glass', [(x - w / 2, y - .045, z), (x + w / 2, y - .045, z), (x + w / 2, y - .045, z + h), (x - w / 2, y - .045, z + h)], None, [(.30, .36, .40), (.30, .36, .40), (.52, .62, .70), (.46, .56, .66)])
    t = .05; m.box('vc', w + .08, .08, t, x, y - .03, z + h, tint=fr, faces='yzZ').box('vc', w + .14, .12, t, x, y - .04, z, tint=fr, faces='yzZ')
    for i in range(n + 1): m.box('vc', t, .07, h, x - w / 2 + w * i / n, y - .03, z + h / 2, tint=fr, faces='xXy')
def wallbox(m, mat, w, d, z0, h, tint=WHITE, x=0, y=0, seg=3, top=False): m.box(mat, w, d, h, x, y, z0 + h / 2, tint=tint, seg=seg, k=0, faces='xXyY' + ('Z' if top else ''))
def gable(m, w, d, z, rise, x=0, y=0, mat='roof', th=.14, oh=.0, rz=0, wall=None, seg=3.2):
    """軽い切妻。棟は x 方向。wall=(幅,奥行,色) なら妻壁もはる"""
    m.push(x, y, z, 0, 0, rz); W = w / 2; D = d / 2
    for s in (-1, 1):
        A, B, C, E = (-W * s * -1, s * D, 0), (W * s * -1, s * D, 0), (W * s * -1, 0, rise), (-W * s * -1, 0, rise)
        m.quad(mat, A, B, C, E, seg=seg); dn = lambda p: (p[0], p[1], p[2] - th); m.quad('vc', dn(B), dn(A), dn(E), dn(C), (.62, .58, .52), seg=99); m.quad('vc', dn(A), dn(B), B, A, (.5, .5, .5), seg=99)
        for e in (-1, 1): a, b = (e * W, s * D, 0), (e * W, 0, rise); q = [dn(a), dn(b), b, a]; m.poly('vc', q if e * s < 0 else q[::-1], None, (.55, .52, .48))
    m.box(mat, w + .06, .34, .12, 0, 0, rise + .03, seg=99, faces='yYZxX')
    if wall: ww, wd, t = wall; [m.poly('clean', [(e * ww / 2, -e * -1 * wd / 2 * -1, -.02), (e * ww / 2, e * wd / 2, -.02), (e * ww / 2, 0, rise * wd / d - .02)], None, t) for e in (-1, 1)]
    m.pop()
def hip(m, w, d, z, rise, x=0, y=0, mat='roof', th=.14, flat=0):
    m.push(x, y, z); W, D = w / 2, d / 2; r = max(0, W - D) + flat; P = [(-W, -D, 0), (W, -D, 0), (W, D, 0), (-W, D, 0)]; T = [(-r, 0, rise), (r, 0, rise)]
    m.quad(mat, P[0], P[1], T[1], T[0], seg=3.2); m.quad(mat, P[2], P[3], T[0], T[1], seg=3.2); m.poly(mat, [P[1], P[2], T[1]]); m.poly(mat, [P[3], P[0], T[0]])
    for i in range(4): a, b = P[i], P[(i + 1) % 4]; dn = lambda p: (p[0], p[1], p[2] - th); m.poly('vc', [dn(a), dn(b), b, a], None, (.5, .5, .5))
    m.poly('vc', [(p[0], p[1], -th) for p in P][::-1], None, (.62, .58, .52)); m.tube(mat, [(-r, 0, rise + .05), (r + .01, 0, rise + .05)], .12, 6); [m.tube(mat, [p, T[0 if p[0] < 0 else 1]], .1, 5) for p in P]; m.pop()
def ac(m, x, y, z=.1): m.box('vc', .8, .3, .6, x, y, z + .3, tint=(.9, .9, .88), seg=9).cyl('vc', .22, .02, x - .12, y - .16, z + .3, 12, tint=(.35, .36, .38), rx=PI / 2)
# ================= 家 =================
def house(name, w, d, fl, seed):
    """w×d。1階・2階・玄関・ベランダ・室外機"""
    m = Model(name); r = np.random.default_rng(seed); wt = [(.97, .94, .88), (.90, .86, .78), (.95, .95, .95), (.84, .80, .74), (.78, .70, .6)][seed % 5]; wd = [(.55, .4, .3), (.42, .36, .32), (.66, .52, .4)][seed % 3]; W, D = w - 1.1, d - 1.3; h1 = 2.75
    m.box('concrete', W + .1, D + .1, .36, 0, 0, .18, seg=4, faces='xXyY'); wallbox(m, 'clean', W, D, .34, h1, wt)
    if seed % 2: [m.box('boards', W + .02, .03, 1.05, 0, s * (D / 2), .9, tint=wd, seg=3, faces='yY') for s in (-1, 1)]
    dx = -W / 2 + 1.25 if seed % 2 else W / 2 - 1.25; y0 = -D / 2; s = -1 if dx > 0 else 1                       # 玄関
    m.box('vc', 1.7, .06, 2.15, dx, y0 - .01, 1.45, tint=(.30, .24, .2), seg=9).box('glass', .6, .04, 1.7, dx - .4, y0 - .05, 1.5, tint=(.5, .55, .55), seg=9).box('glass', .6, .04, 1.7, dx + .4, y0 - .05, 1.5, tint=(.5, .55, .55), seg=9).box('stone', 2, 1, .2, dx, y0 - .5, .1, seg=9); hip(m, 2.5, 1.9, 2.72, .5, dx, y0 - .55); [m.box('wood', .1, .1, 2.6, dx + q, y0 - 1.3, 1.3, tint=wd, seg=9, faces='xXyY') for q in (-1, 1)]
    cx = s * (W / 2 - 2.0) if W > 7 else s * (W / 2 - 1.25); ww = min(3.4, W - 4)
    if ww > 1: win(m, cx, .42, ww, 2.0, y0, 4 if ww > 2.4 else 2)
    face(m, 0, D / 2, PI); win(m, W / 4, 1.3, 1.4, .9); win(m, -W / 4, 1.5, .8, .6); m.pop(); face(m, W / 2, 0, PI / 2); win(m, -D / 5, 1.1, 1.5, 1.2); m.pop(); face(m, -W / 2, 0, -PI / 2); win(m, D / 5, 1.3, 1.1, .9); m.pop()
    ac(m, s * (W / 2 - .7), -y0 + .25); m.tube('vc', [(W / 2 + .05, y0 + .1, .2), (W / 2 + .05, y0 + .1, h1 + .3)], .04, 5, (.6, .55, .5))
    if fl == 1: gable(m, w, d, h1 + .3, d * .2, wall=(W, D, wt)) if seed % 2 else hip(m, w, d, h1 + .3, d * .2)
    else:
        W2, D2 = (W, D) if seed % 3 == 0 else (W * .78, D * .86); ox = 0 if W2 == W else -s * (W - W2) / 2 * (1 if seed % 2 else -1); oy = (D - D2) / 2; z2 = h1 + .34; h2 = 2.55
        if W2 == W: m.box('vc', W + .08, D + .08, .16, 0, 0, z2, tint=(.5, .46, .42), seg=9)
        else: hip(m, w, d, h1 + .24, .62, flat=.6)
        t2 = wt if seed % 4 else (.72, .62, .52); wallbox(m, 'clean', W2, D2, z2, h2, t2, ox, oy); yy = oy - D2 / 2; n = 2 if W2 > 6.4 else 1
        for i in range(n): win(m, ox + (i - (n - 1) / 2) * W2 * .48, z2 + .8, 1.7, 1.25, yy)
        face(m, ox, oy + D2 / 2, PI); win(m, W2 / 4, z2 + 1, 1.3, .9); win(m, -W2 / 4, z2 + 1, 1.3, .9); m.pop(); [(face(m, ox + e * W2 / 2, oy, e * PI / 2), win(m, 0, z2 + .9, 1.3, 1.1), m.pop()) for e in (-1, 1)]
        if seed % 3 == 0:                                      # ベランダ
            bw = W2 * .55; bx = -s * 0 + s * (W2 / 2 - bw / 2); m.box('vc', bw, 1.1, .12, bx, yy - .5, z2 + .1, tint=(.7, .7, .7), seg=9).box('clean', bw, .07, .95, bx, yy - 1.02, z2 + .6, tint=t2, seg=3); [m.box('clean', .07, 1.05, .95, bx + e * bw / 2, yy - .5, z2 + .6, tint=t2, seg=9) for e in (-1, 1)]; m.tube('chrome', [(bx - bw / 2, yy - 1.02, z2 + 1.14), (bx + bw / 2, yy - 1.02, z2 + 1.14)], .03, 5, (.8, .8, .8))
        rw, rd = W2 + 1.1, D2 + 1.1; zt = z2 + h2 - .02; (gable(m, rw, rd, zt, rd * .22, ox, oy, wall=(W2, D2, t2)) if seed % 2 == 0 else hip(m, rw, rd, zt, rd * .22, ox, oy))
    return m
def houses(): return [house('h7a', 7, 8, 1, 1), house('h7b', 7.5, 8.5, 2, 4), house('h9a', 9, 8.5, 2, 2), house('h9b', 9.5, 8.5, 2, 3), house('h9c', 9, 8, 1, 6), house('h11a', 11, 8.5, 2, 5), house('h11b', 11.5, 8.5, 2, 6), house('h13a', 13, 8.5, 2, 9), house('h15a', 15, 8.5, 2, 8), house('h15b', 15, 8.5, 1, 7)]
# ================= 大きな建物 =================
def rows(m, w, z0, fh, n, bay, hh=1.5, sill=.95, skip=(), y=0, fr=AL):
    for f in range(n):
        for i in range(bay):
            if (f, i) in skip: continue
            win(m, -w / 2 + w * (i + .5) / bay, z0 + f * fh + sill, w / bay - .7, hh, y, 3, fr)
def parapet(m, w, d, z, h=1.0, t=.25, tint=IV, x=0, y=0):
    for s in (-1, 1): m.box('clean', w, t, h, x, y + s * (d / 2 - t / 2), z + h / 2, tint=tint, seg=8, k=0).box('clean', t, d, h, x + s * (w / 2 - t / 2), y, z + h / 2, tint=tint, seg=8, k=0)
def school():
    m = Model('school'); w, d, fh = 74, 12, 3.6; H = fh * 3 + .3; wallbox(m, 'clean', w, d, 0, H, IV, seg=4); m.quad('concrete', (-w / 2, -d / 2, H), (w / 2, -d / 2, H), (w / 2, d / 2, H), (-w / 2, d / 2, H), (.62, .62, .64), seg=5); parapet(m, w, d, H, 1.15)
    ent = {(0, 9), (0, 8)}; face(m, 0, -d / 2, 0); rows(m, w, .2, fh, 3, 18, 1.75, .85, ent); m.pop(); face(m, 0, d / 2, PI); rows(m, w, .2, fh, 3, 18, 1.1, 1.5); m.pop()
    for f in (1, 2, 3): m.box('clean', w + .3, .5, .22, 0, -d / 2 - .22, f * fh + .25, tint=(.9, .87, .8), seg=6)
    for i in range(19): m.box('clean', .42, .42, H, -w / 2 + w * i / 18, -d / 2 - .16, H / 2, tint=IV, seg=4, faces='xXy', k=0)
    m.box('clean', 9.4, 4, .35, 0, -d / 2 - 2, 3.5, tint=(.9, .87, .8), seg=5); [m.box('clean', .5, .5, 3.4, s * 4.2, -d / 2 - 3.6, 1.7, tint=IV, seg=4) for s in (-1, 1)]; m.box('stone', 9, 3.6, .24, 0, -d / 2 - 1.9, .12, seg=3); [m.box('glass', 1.9, .05, 2.5, x, -d / 2 - .03, 1.5, tint=(.4, .46, .5), seg=9) for x in (-3, -1, 1, 3)]; sign(m, 'school', 0, -d / 2 - 4.03, 3.36, 8.4, .0 + .5)
    for x, ww in ((-8, 15),): m.push(x + 4, 1.4, 0); wallbox(m, 'clean', ww, 7, H, 3.2, IV, seg=4, top=True); [win(m, q, H + 1.1, 1.8, 1.1, -3.5) for q in (-5.4, -2.6, 2.6, 5.4)]; m.box('vc', 1.1, .06, 2.1, 0, -3.52, H + 1.05, tint=(.4, .5, .46), seg=9).box('clean', ww + .5, 7.5, .25, 0, 0, H + 3.25, tint=(.86, .84, .78), seg=6); m.pop()
    sign(m, 'clock', -4, -d / 2 - .46, H - .4, 1.9, 1.9); m.box('vc', 2.1, .1, 2.1, -4, -d / 2 - .38, H + .55, tint=(.3, .3, .3), seg=9)
    for x in (-32, 31): m.box('tin', 6.5, 5.5, .9, x, .6, H + 1.5, tint=(1, 1, 1), seg=3); [m.box('vc', .15, .15, 1.1, x + a * 3, .6 + b * 2.5, H + .55, tint=GY, seg=9) for a in (-1, 1) for b in (-1, 1)]
    for x in (-18, 18): m.cyl('tin', 1.3, 2.2, x, 2.5, H + 1.6, 14, tint=(.9, .93, .95)); m.box('vc', 2.4, 2.4, .5, x, 2.5, H + .25, tint=GY, seg=9)
    return m
def gym():
    m = Model('gym'); w, d = 27, 23; H = 7.2; wallbox(m, 'clean', w, d, 0, H, (.93, .92, .88), seg=4); N = 9; R_ = []
    for i in range(N + 1): a = -1 + 2 * i / N; R_.append((a * (w / 2 + .8), H + 3.2 * (1 - a * a)))
    for (x0, z0), (x1, z1) in zip(R_, R_[1:]): m.quad('tin', (x0, -d / 2 - .8, z0), (x1, -d / 2 - .8, z1), (x1, d / 2 + .8, z1), (x0, d / 2 + .8, z0), (.5, .56, .66), seg=4); [m.poly('clean', [(x0, e * d / 2, H - .1), (x1, e * d / 2, H - .1), (x1, e * d / 2, z1), (x0, e * d / 2, z0)][::1 if e < 0 else -1], None, (.93, .92, .88)) for e in (-1, 1)]; [m.poly('vc', [(x0, e * (d / 2 + .8), z0 - .3), (x1, e * (d / 2 + .8), z1 - .3), (x1, e * (d / 2 + .8), z1), (x0, e * (d / 2 + .8), z0)][::1 if e < 0 else -1], None, (.75, .78, .8)) for e in (-1, 1)]; m.poly('vc', [(x1, -d / 2 - .8, z1 - .3), (x0, -d / 2 - .8, z0 - .3), (x0, d / 2 + .8, z0 - .3), (x1, d / 2 + .8, z1 - .3)], None, (.6, .6, .6))
    for e in (-1, 1): face(m, e * w / 2, 0, e * PI / 2); [win(m, -d / 2 + d * (i + .5) / 6, 4.6, 2.8, 1.5, 0, 2) for i in range(6)]; [win(m, -d / 2 + d * (i + .5) / 6, .5, 1.6, .7, 0, 2) for i in range(6)]; m.pop()
    wallbox(m, 'clean', 22, 4, 0, 3.5, (.96, .96, .94), 0, -d / 2 - 2, seg=4); m.quad('tin', (-11.4, -d / 2 - 4.5, 3.5), (11.4, -d / 2 - 4.5, 3.5), (11.4, -d / 2, 4.5), (-11.4, -d / 2, 4.5), (1, 1, 1), seg=4); y = -d / 2 - 4; [m.box('glass', 1.5, .05, 2.3, q, y - .02, 1.25, tint=(.42, .48, .52), seg=9) for q in (-2.4, -.8, .8, 2.4)]; [win(m, q, 1, 2.2, 1.3, y) for q in (-8.5, -5.6, 5.6, 8.5)]; m.box('stone', 7, 1.6, .16, 0, y - .8, .08, seg=3); return m
def pool2():
    m = Model('pool2'); w, d = 11, 19; m.box('concrete', w, d, .9, 0, 0, .3, seg=3, faces='xXyY', tint=(.9, .92, .94)); W, D = 8, 15.6
    for s in (-1, 1): m.box('concrete', (w - W) / 2, d, .08, s * (w + W) / 4, 0, .74, tint=(.86, .9, .92), seg=3).box('concrete', W, (d - D) / 2, .08, 0, s * (d + D) / 4, .74, tint=(.86, .9, .92), seg=3)
    m.quad('vc', (-W / 2, -D / 2, .5), (W / 2, -D / 2, .5), (W / 2, D / 2, .5), (-W / 2, D / 2, .5), (.18, .66, .9), seg=3)
    for i in range(5): m.box('vc', .14, D - .4, .01, -W / 2 + W * (i + .5) / 5, 0, .51, tint=(.1, .3, .7), seg=9); m.box('vc', .5, .5, .5, -W / 2 + W * (i + .5) / 5, D / 2 + .5, 1.0, tint=(.9, .9, .9), seg=9)
    for s in (-1, 1):
        for i in range(8): m.tube('vc', [(s * w / 2, -d / 2 + d * i / 7, .7), (s * w / 2, -d / 2 + d * i / 7, 2.3)], .03, 4, (.5, .7, .6))
        for z in (1.1, 1.7, 2.3): m.tube('vc', [(s * w / 2, -d / 2, z), (s * w / 2, d / 2, z)], .02, 4, (.5, .7, .6))
    return m
def superm():
    m = Model('super'); w, d, H = 50, 21, 6.4; wallbox(m, 'clean', w, d, 0, H - .6, (.95, .94, .92), seg=5); m.quad('concrete', (-w / 2, -d / 2, H - .6), (w / 2, -d / 2, H - .6), (w / 2, d / 2, H - .6), (-w / 2, d / 2, H - .6), (.72, .72, .74), seg=6); parapet(m, w, d, H - .6, .7, .3, (.96, .95, .93)); wallbox(m, 'clean', 15, 9, H - .6, 2.4, (.93, .92, .9), 15, 4, seg=5, top=True); y = -d / 2
    for i in range(10): x = -w / 2 + 2.6 + i * 4.98; m.box('glass', 4.5, .05, 2.9, x, y - .03, 1.75, tint=(.5, .56, .58), seg=2); [m.box('vc', .09, .1, 3, x + q, y - .05, 1.7, tint=(.85, .85, .85), seg=9, faces='xXy') for q in (-2.25, -.75, .75, 2.25)]; m.box('vc', 4.9, .1, .12, x, y - .05, 3.25, tint=(.85, .85, .85), seg=9)
    m.box('vc', w + .6, 2.6, .18, 0, y - 1.2, 3.55, tint=(.94, .94, .92), seg=6).box('gloss', w + .7, .14, .75, 0, y - 2.5, 3.65, tint=(.86, .16, .10), seg=6, k=0); [m.box('vc', .22, .22, 3.5, -w / 2 + .6 + i * (w - 1.2) / 7, y - 2.2, 1.75, tint=(.9, .9, .9), seg=9) for i in range(8)]
    m.box('gloss', 15, .3, 2.9, -6, y - .25, 5.4, tint=(.84, .13, .12), seg=5, k=0); sign(m, 'super', -6, y - .42, 4.02, 14.6, 2.74); sign(m, 'stripe', 17.5, y - .05, 4.3, 8, 1.0); [sign(m, 'shelf1', -w / 2 + 7 + i * 7, y - .06, .4, 3, .9) for i in (0, 1, 4, 5)]
    for i in range(6):
        for j in range(2): m.push(-14 + i * 3.1, -1 + j * 4.2, H, .25); m.box('vc', 2.9, 3.8, .06, 0, 0, .5, tint=(.3, .32, .4), seg=9); u = U3['solar']; m.poly('sign3', [(-1.42, -1.86, .54), (1.42, -1.86, .54), (1.42, 1.86, .54), (-1.42, 1.86, .54)], [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])]); m.pop()
    face(m, 0, d / 2, PI); m.box('tin', 5, .1, 3.2, -14, -.03, 1.6, tint=(.72, .74, .76), seg=2).box('concrete', 7, 2, 1, -14, -1, .5, seg=3); [win(m, q, 2.5, 2, .8) for q in (-2, 4, 10, 16)]; m.pop(); [m.box('vc', 1.6, 1.2, 1.3, x, 7.6, H + .05, tint=(.84, .85, .84), seg=9) for x in (-20, -17.6, -4, 2)]; return m
def hall():
    m = Model('hall'); w, d, fh = 38, 15, 3.9; H = fh * 3; c = (.90, .85, .77); wallbox(m, 'clean', w, d, 0, H, c, seg=4); m.quad('concrete', (-w / 2, -d / 2, H), (w / 2, -d / 2, H), (w / 2, d / 2, H), (-w / 2, d / 2, H), (.68, .68, .68), seg=5); parapet(m, w, d, H, .9, .3, c); wallbox(m, 'clean', 16, 9, H, 3.4, c, -11, 2.5, seg=4, top=True); wallbox(m, 'clean', 9, 5, H, 2, (.85, .84, .82), 5, 2, seg=4, top=True)
    y = -d / 2
    for f in range(3):
        m.box('vc', w - 2, .05, 1.9, 0, y - .01, f * fh + 2, tint=(.34, .32, .30), seg=9)
        for i in range(13):
            x = -w / 2 + 1 + (w - 2) * (i + .5) / 13
            if f == 0 and 5 <= i <= 7: continue
            win(m, x, f * fh + 1.1, 2.3, 1.75, y - .02, 2, (.36, .34, .32))
        m.box('clean', w + .5, .6, .4, 0, y - .25, (f + 1) * fh - .1, tint=(.82, .76, .67), seg=6)
    for s in (-1, 1): face(m, s * w / 2, 0, s * PI / 2); rows(m, d, .2, fh, 3, 5, 1.6, 1, fr=(.36, .34, .32)); m.pop()
    face(m, 0, d / 2, PI); rows(m, w, .2, fh, 3, 11, 1.2, 1.2, {(0, 2)}, fr=(.36, .34, .32)); m.box('vc', 1.2, .06, 2.1, -w / 2 + w * 2.5 / 11, -.03, 1.1, tint=(.45, .5, .55), seg=9); m.pop()
    m.box('clean', 11, 4.6, .45, 0, y - 2.2, 3.55, tint=(.82, .76, .67), seg=5); [m.box('stone', .7, .7, 3.4, s * 4.8, y - 4, 1.7, tint=(.8, .78, .74), seg=2) for s in (-1, 1)]; [m.box('glass', 1.9, .05, 2.8, q, y - .05, 1.5, tint=(.42, .48, .52), seg=9) for q in (-3, -1, 1, 3)]; m.box('stone', 11, 4.6, .2, 0, y - 2.2, .1, seg=3); sign(m, 'hall', 0, y - 4.53, 3.34, 8, .44); sign(m, 'hall', 10, y - .6, H - .55, 9, 1.3)
    m.cyl('chrome', .06, 9, 15, y - 3, 4.5, 8, tint=(.9, .9, .9)); return m
def conb():
    m = Model('conbini'); w, d, H = 22, 10, 4.1; wallbox(m, 'clean', w, d, 0, H - .3, (.97, .97, .96), seg=4); m.quad('concrete', (-w / 2, -d / 2, H - .3), (w / 2, -d / 2, H - .3), (w / 2, d / 2, H - .3), (-w / 2, d / 2, H - .3), (.75, .75, .75), seg=5); parapet(m, w, d, H - .3, .5, .25, (.97, .97, .96)); y = -d / 2; u = U3['conb']
    for i in range(7): x = -w / 2 + 2 + i * 3; m.box('glass', 2.8, .05, 2.5, x, y - .03, 1.4, tint=(.62, .7, .72), seg=2); [m.box('vc', .07, .1, 2.6, x + q, y - .05, 1.35, tint=(.88, .88, .88), seg=9, faces='xXy') for q in (-1.4, 0, 1.4)]
    for i in range(3): sign(m, 'conb', -w / 2 + (i + .5) * w / 3, y - .62, 2.95, w / 3, 1.05)
    m.box('vc', w + .1, .6, 1.1, 0, y - .3, 3.47, tint=(.97, .97, .96), seg=9, faces='xXzZ'); m.box('stone', w, 1.5, .16, 0, y - .8, .08, seg=3); [sign(m, 'shelf1', -8 + i * 6, y - .07, .3, 2.6, .8) for i in range(3)]; m.box('vc', .5, .5, 1, 8.6, y - .6, .6, tint=(.3, .5, .8), seg=9).box('vc', .5, .5, 1, 9.3, y - .6, .6, tint=(.3, .6, .4), seg=9); sign(m, 'poster', 6, y - .08, .9, .8, 1); return m
def station():
    m = Model('station'); w = 42                                       # 原点はホームの中心。線路は +game z 側（-y）
    m.box('concrete', w, 7.2, 1.0, 0, 0, .5, tint=(.92, .9, .86), seg=3); m.box('vc', w, .5, .02, 0, -2.7, 1.012, tint=(.95, .8, .1), seg=6).box('stone', w, .35, .1, 0, -3.5, 1.0, tint=(.95, .95, .95), seg=6)
    wallbox(m, 'clean', 15, 3.6, 1, 2.9, (.95, .92, .84), -11, 1.6, seg=2.5); [win(m, x, 2, 1.6, 1.2, -.2) for x in (-16.5, -14, -8, -5.6)]; m.box('glass', 1.9, .05, 2.2, -11, -.23, 2.1, tint=(.45, .5, .52), seg=9); face(m, -11, 3.4, PI); [win(m, x, 2, 1.6, 1.2) for x in (-5.4, -3, 3, 5.4)]; m.box('glass', 2, .05, 2.2, 0, -.03, 2.1, tint=(.45, .5, .52), seg=9); m.pop(); m.box('boards', 15.06, .05, .9, -11, -.22, 1.45, tint=(.5, .38, .28), seg=3, faces='y')
    gable(m, 20, 7.6, 4.1, 1.7, -10, .2, wall=(18, 3.6, (.95, .92, .84))); gable(m, 21, 6.6, 3.9, 1.1, 10.5, 0)
    for x in np.linspace(2, 19, 6): m.box('vc', .18, .18, 3, x, .3, 2.4, tint=(.85, .87, .88), seg=9); m.tube('vc', [(x, .3, 3.3), (x, -2.2, 3.9)], .05, 4, (.85, .87, .88)); m.tube('vc', [(x, .3, 3.3), (x, 2.6, 3.9)], .05, 4, (.85, .87, .88))
    for x in (5, 12): m.box('wood', 2.2, .5, .07, x, .9, 1.46, tint=(.3, .5, .75), seg=3).box('wood', 2.2, .07, .45, x, 1.15, 1.75, tint=(.3, .5, .75), seg=3); [m.box('vc', .07, .4, .45, x + s * .9, .9, 1.22, tint=DG, seg=9) for s in (-1, 1)]
    m.box('vc', 2.7, .1, 1.1, 8.6, -1.2, 2.6, tint=(.9, .9, .9), seg=9); sign(m, 'ekimei', 8.6, -1.26, 2.1, 2.6, 1.0); [m.box('vc', .08, .08, 1.3, 8.6 + s * 1.2, -1.2, 1.6, tint=(.8, .8, .8), seg=9) for s in (-1, 1)]
    face(m, -10, 4.05, PI); sign(m, 'eki', 0, -.02, 3.95, 4.2, 1.0); m.pop(); sign(m, 'jikoku', -3, .16, 2, .8, 1); m.box('vc', .9, .06, 1.1, -3, .2, 2.5, tint=(.4, .4, .4), seg=9)
    for i in range(5): m.box('concrete', 4, .36, .2 * (5 - i), -11, 3.78 + .36 * i, .1 * (5 - i), seg=3)
    m.push(21, 0, 0); m.quad('concrete', (0, -2.4, 1.0), (4.6, -2.4, .05), (4.6, 2.4, .05), (0, 2.4, 1.0), (.9, .9, .88), seg=3); m.pop()
    for x in np.linspace(-20.6, 20.6, 15):
        if not -14 < x < -8: m.box('vc', .07, .07, 1.1, x, 3.5, 1.5, tint=(.9, .9, .9), seg=9)
    for a, b in ((-20.6, -14), (-8, 20.6)): [m.tube('vc', [(a, 3.5, z), (b, 3.5, z)], .025, 4, (.9, .9, .9)) for z in (1.5, 2.0)]
    return m
def carshop():
    m = Model('carshop'); w, d, H = 30, 15, 6; c = (.90, .92, .94); wallbox(m, 'clean', w, d, 0, H, c, seg=4); gable(m, w + 1.2, d + 1.6, H, 2.4, wall=(w, d, c)); y = -d / 2
    for i in range(3): x = -11 + i * 4.3; m.box('tin', 3.8, .1, 3.8, x, y - .02, 1.9, tint=(.25, .27, .3), seg=3).box('vc', 3.9, .16, .2, x, y - .06, 3.9, tint=(.9, .9, .9), seg=9)
    for i in range(5): x = 2.6 + i * 2.7; m.box('glass', 2.5, .05, 3.4, x, y - .03, 1.9, tint=(.55, .62, .66), seg=2); [m.box('vc', .08, .1, 3.5, x + q, y - .05, 1.85, tint=(.9, .9, .9), seg=9, faces='xXy') for q in (-1.25, 1.25)]
    m.box('gloss', w, .3, 1.5, 0, y - .3, 5.0, tint=(.1, .35, .75), seg=5, k=0); sign(m, 'cars', -5, y - .47, 4.3, 8.0, 1.42); sign(m, 'cars2', 8.5, y - .47, 4.4, 4.2, 1.25); [win(m, x, 1.2, 2, 1.2, 0) for x in ()]; return m
def ware():
    m = Model('ware'); w, d, H = 16, 10, 4.4; c = (.78, .78, .76); m.box('tin', w, d, H, 0, 0, H / 2, tint=c, seg=3, faces='xXyY', k=0); gable(m, w + .9, d + 1, H, 1.5, wall=(w, d, c)); m.box('tin', 4.6, .1, 3.5, -3, -d / 2 - .02, 1.75, tint=(.5, .55, .6), seg=3); [win(m, x, 2.1, 1.5, .8, -d / 2) for x in (3, 6)]; return m
# ================= 橋・鉄塔・線路 =================
def truss():
    m = Model('truss'); L, w, h = 41, 5.6, 4.6; RD = (.80, .16, .10); m.box('concrete', L, w + .4, .45, 0, 0, -.25, seg=4, tint=(.8, .8, .78)); [m.box('gloss', L, .35, .9, 0, s * (w / 2 + .1), -.5, tint=RD, seg=6, k=0) for s in (-1, 1)]; n = 8; u = (L - 2) / n
    for s in (-1, 1):
        y = s * (w / 2 + .1); m.box('gloss', L - 1, .32, .36, 0, y, .2, tint=RD, seg=9, k=0).box('gloss', L - 2 - 2 * u, .34, .36, 0, y, h, tint=RD, seg=9, k=0)
        for i in range(n + 1):
            x = -L / 2 + 1 + i * u
            if 0 < i < n: m.box('gloss', .24, .24, h, x, y, h / 2, tint=RD, seg=9, k=0)
            if i < n:
                a, b = ((x, 0), (x + u, h)) if i == 0 else ((x, h), (x + u, 0)) if i == n - 1 else ((x, h), (x + u, 0)) if i < n / 2 else ((x, 0), (x + u, h)); dx, dz = b[0] - a[0], b[1] - a[1]; m.box('gloss', math.hypot(dx, dz), .2, .22 if 0 < i < n - 1 else .36, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2 + .1, 0, -math.atan2(dz, dx), tint=RD, seg=9, k=0)
        m.box('gloss', L - 1, .08, .08, 0, y - s * .25, 1.1, tint=(.9, .9, .88), seg=9)
    for i in range(1, n): m.box('gloss', .2, w + .2, .24, -L / 2 + 1 + i * u, 0, h, tint=RD, seg=9, k=0)
    [m.box('concrete', 1.6, w + 1, 4.6, s * (L / 2 - .6), 0, -2.9, seg=3, tint=(.75, .75, .72)) for s in (-1, 1)]; return m
def tower():
    m = Model('tower'); H = 34; lv = [0, 6, 11, 15.5, 19.5, 23, 26, 29, 31.5, 34]; wd = lambda z: 3.3 * (1 - z / 42) ** 1.5 + .25
    for i, (a, b) in enumerate(zip(lv, lv[1:])):
        c = (.85, .2, .13) if i % 2 == 0 else (.95, .95, .93); A = [(sx * wd(a), sy * wd(a), a) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; B = [(sx * wd(b), sy * wd(b), b) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for k in range(4): q = (k + 1) % 4; m.tube('gloss', [A[k], B[k]], .12, 4, c); m.tube('gloss', [A[k], B[q]], .055, 3, c); m.tube('gloss', [A[q], B[k]], .055, 3, c); m.tube('gloss', [B[k], B[q]], .07, 3, c)
    for z, r in ((24, 4.4), (28, 3.8), (32, 3.2)):
        for s in (-1, 1): m.tube('gloss', [(s * .9, -.6, z), (s * r, 0, z + .3)], .07, 3, WH); m.tube('gloss', [(s * .9, .6, z), (s * r, 0, z + .3)], .07, 3, WH); m.tube('gloss', [(s * .8, 0, z + 1.3), (s * r, 0, z + .3)], .06, 3, WH); m.cyl('vc', .1, 1.1, s * r, 0, z - .3, 6, tint=(.5, .35, .25))
    return m
def railway():
    m = Model('track'); L = 9.0; m.poly('gravel2', [(-L / 2, -2.5, -.12), (L / 2, -2.5, -.12), (L / 2, -1.7, .12), (-L / 2, -1.7, .12)], None, (.85, .8, .76)); m.poly('gravel2', [(-L / 2, 1.7, .12), (L / 2, 1.7, .12), (L / 2, 2.5, -.12), (-L / 2, 2.5, -.12)], None, (.85, .8, .76)); m.quad('gravel2', (-L / 2, -1.7, .12), (L / 2, -1.7, .12), (L / 2, 1.7, .12), (-L / 2, 1.7, .12), (.85, .8, .76), 9)
    for i in range(15): m.box('wood', .22, 2.1, .1, -L / 2 + .3 + i * .6, 0, .15, tint=(.55, .45, .38), seg=9, faces='xXyYZ')
    for s in (-1, 1): m.box('chrome', L, .07, .15, 0, s * .535, .27, tint=(.50, .42, .38), seg=9, faces='yYZ', k=0)
    g = Model('gate'); [g.box('vc', .28, .28, .3, 0, 0, .15 + i * .3, tint=(.95, .78, .08) if i % 2 else (.08, .08, .08), seg=9) for i in range(4)]; g.cyl('vc', .06, 3.2, 0, 0, 1.6, 8, tint=(.9, .9, .9)); g.box('vc', .5, .4, 1.0, .0, .35, .5, tint=(.8, .8, .78), seg=9)
    [g.box('vc', 1.3, .03, .17, 0, -.08, 3.0, 0, s * .6, tint=(.95, .78, .08), seg=9) for s in (-1, 1)]; [g.lathe('vc', [(0, 0), (.2, 0), (.2, .05), (0, .06)], 12, s * .32, -.08, 2.35, PI / 2, tint=(.08, .08, .08)) for s in (-1, 1)]; g.box('vc', .8, .05, .08, 0, -.02, 2.35, tint=DG, seg=9)
    b = Model('gatebar'); [b.box('vc', .55, .05, .09, .3 + i * .55, 0, 0, tint=(.95, .78, .08) if i % 2 else (.1, .1, .1), seg=9, k=0) for i in range(11)]; l = Model('gatelamp'); l.lathe('glow', [(0, 0), (.15, 0), (0, .05)], 12, 0, 0, 0, PI / 2, tint=(1, .12, .05)); return [m, g, b, l]
def train():
    out = []
    for nm, cab in (('train', True), ('trainm', False)):
        m = Model(nm); L, w = 18, 1.42; z0, z1 = .95, 3.55; c = (.82, .84, .85); n = 7
        for s in (-1, 1):
            face(m, s * w, 0, s * PI / 2); m.quad('hull', (-L / 2 + .5, 0, z0), (L / 2 - (.9 if cab else .2), 0, z0), (L / 2 - (.9 if cab else .2), 0, z1), (-L / 2 + .5, 0, z1), c, 3) if False else None; m.pop()
        P = [(-w, z0), (w, z0), (w * 1.0, z1 - .35), (w * .86, z1 - .08), (w * .5, z1 + .06), (-w * .5, z1 + .06), (-w * .86, z1 - .08), (-w, z1 - .35)]; y0, y1 = -L / 2, L / 2
        sec = [(y0, .9 if cab else .99, .0), (y0 + .5, 1, 0), (y1 - .15, 1, 0), (y1, .99, 0)]; V = [(x * k, y, z if z < 3 else z0 + (z - z0) * (k if cab else 1)) for y, k, _ in sec for x, z in P]; nn = len(P); F, I = [], []
        for i in range(3):
            for j in range(nn): F.append([i * nn + j, (i + 1) * nn + j, (i + 1) * nn + (j + 1) % nn, i * nn + (j + 1) % nn][::1]); I.append(('hull', c if j in (1, 7) else (.5, .5, .52) if j == 0 else (.7, .72, .73)))
        F.append(list(range(nn))); I.append(('hull', (.93, .93, .9))); F.append([3 * nn + j for j in range(nn)][::-1]); I.append(('hull', (.6, .6, .6))); sm(m, V, F, I)
        for s in (-1, 1):
            face(m, s * (w + .012), 0, s * PI / 2)
            for i in range(n):
                x = -L / 2 + 1.5 + i * (L - 3) / (n - 1)
                if i in (1, 3, 5): m.box('vc', 1.3, .03, 1.95, x, 0, 1.98, tint=(.74, .76, .78), seg=9, faces='xXyzZ'); [m.poly('glass2', [(x + q - .24, -.02, 2.1), (x + q + .24, -.02, 2.1), (x + q + .24, -.02, 2.8), (x + q - .24, -.02, 2.8)], None, (.2, .24, .27)) for q in (-.32, .32)]
                else: m.poly('glass2', [(x - 1.1, -.012, 2.0), (x + 1.1, -.012, 2.0), (x + 1.1, -.012, 2.8), (x - 1.1, -.012, 2.8)], None, (.2, .24, .27)); m.box('vc', .05, .03, .8, x, 0, 2.4, tint=(.8, .8, .8), seg=9)
            m.box('vc', L - .9, .02, .16, .1 * s, 0, 1.75, tint=(.15, .45, .8), seg=9, faces='y').box('vc', L - .9, .02, .09, .1 * s, 0, 1.6, tint=(.95, .6, .15), seg=9, faces='y'); m.pop()
        if cab: m.poly('glass2', [(-.98, y0 - .015, 2.0), (.98, y0 - .015, 2.0), (.95, y0 - .015, 2.95), (-.95, y0 - .015, 2.95)], None, (.16, .19, .22)); [lamp2(m, s * .85, y0 - .01, 1.55, .3, .2) for s in (-1, 1)]; m.box('vc', 2.4, .03, .3, 0, y0 - .01, 1.2, tint=(.15, .45, .8), seg=9); m.box('glow', .9, .02, .2, 0, y0 - .02, 3.08, tint=(1, .55, .15), seg=9)
        m.box('vc', 2.2, L - 1, .5, 0, 0, .7, tint=(.2, .2, .22), seg=9)
        for y in (-5.8, 5.8): m.box('vc', 2.0, 2.6, .3, 0, y, .5, tint=(.16, .16, .17), seg=9); [m.cyl('chrome', .42, .12, s * .6, y + q, .42, 14, tint=(.4, .36, .34), ry=PI / 2) for s in (-1, 1) for q in (-1, 1)]
        for y in (-5, 0, 5): m.box('vc', 1.6, 2.4, .28, 0, y, 3.72, tint=(.6, .62, .62), seg=9)
        out.append(m)
    return out
def street():
    out = []; m = Model('signal'); m.cyl('vc', .09, 5.6, 0, 0, 2.8, 8, tint=(.55, .5, .46)).tube('vc', [(0, 0, 5.2), (2.4, 0, 5.4)], .05, 5, (.55, .5, .46)).box('vc', 1.25, .2, .42, 2.5, -.05, 5.15, tint=(.75, .76, .76), seg=9); out.append(m)
    for i, c in enumerate(((.1, .9, .6), (1, .75, .1), (1, .12, .08))): m.lathe('glow' if i == 0 else 'vc', [(0, .03), (.15, .03), (.16, 0)][::-1], 12, 2.1 + i * .4, -.16, 5.15, PI / 2, tint=c if i == 0 else tuple(v * .35 for v in c))
    m = Model('stopsign'); m.cyl('vc', .03, 2.5, 0, 0, 1.25, 6, tint=(.8, .8, .8)); u = U3['tomare']; m.poly('sign3', [(-.42, -.04, 2.65), (0, -.04, 1.95), (.42, -.04, 2.65)], [(u[0], u[3]), ((u[0] + u[2]) / 2, u[1]), (u[2], u[3])]); m.poly('vc', [(.42, -.03, 2.65), (0, -.03, 1.95), (-.42, -.03, 2.65)], None, GY); out.append(m)
    m = Model('psign'); m.cyl('vc', .05, 3, 0, 0, 1.5, 6, tint=(.8, .8, .8)); sign(m, 'p', 0, -.06, 2.4, 1, 1); m.box('vc', 1.04, .08, 1.04, 0, 0, 2.9, tint=(.2, .3, .6), seg=9); out.append(m)
    m = Model('bench'); [m.box('wood', 1.8, .11, .05, 0, -.18 + i * .15, .44, tint=(.75, .55, .38), seg=9) for i in range(3)]; [m.box('wood', 1.8, .04, .12, 0, .2, .62 + i * .16, tint=(.75, .55, .38), seg=9) for i in range(2)]; [m.box('vc', .07, .5, .44, s * .75, 0, .22, tint=DG, seg=9).box('vc', .07, .07, .5, s * .75, .22, .6, tint=DG, seg=9) for s in (-1, 1)]; out.append(m)
    m = Model('goal'); [m.tube('vc', [(s * 2.5, 0, 0), (s * 2.5, 0, 2)], .06, 6, WH).tube('vc', [(s * 2.5, 0, 2), (s * 2.5, 1.2, 0)], .03, 4, WH).tube('vc', [(s * 2.5, 0, 0), (s * 2.5, 1.2, 0)], .03, 4, WH) for s in (-1, 1)]; m.tube('vc', [(-2.5, 0, 2), (2.5, 0, 2)], .06, 6, WH).tube('vc', [(-2.5, 1.2, 0), (2.5, 1.2, 0)], .03, 4, WH); m.quad('net', (-2.5, 1.2, 0), (2.5, 1.2, 0), (2.5, 0, 2), (-2.5, 0, 2), (.95, .95, .95), 9); out.append(m)
    m = Model('bignet'); [m.cyl('vc', .11, 9, x, 0, 4.5, 6, tint=(.28, .5, .42)) for x in (-5, 5)]; [m.tube('vc', [(-5, 0, z), (5, 0, z)], .04, 4, (.28, .5, .42)) for z in (.1, 4.5, 9)]; m.quad('net', (-5, 0, 0), (5, 0, 0), (5, 0, 9), (-5, 0, 9), (.3, .55, .45), 9); [m.tube('vc', [(-5 + i * .9, 0, 0), (-5 + i * .9, 0, 9)], .008, 3, (.3, .55, .45)) for i in range(1, 12)]; [m.tube('vc', [(-5, 0, i * .9), (5, 0, i * .9)], .008, 3, (.3, .55, .45)) for i in range(1, 10)]; out.append(m)
    m = Model('fence'); [m.tube('vc', [(x, 0, 0), (x, 0, 1.1)], .03, 4, (.85, .88, .86)) for x in (-2, 0, 2)]; [m.tube('vc', [(-2, 0, z), (2, 0, z)], .02, 4, (.85, .88, .86)) for z in (.15, .62, 1.1)]; [m.tube('vc', [(-2 + i * .25, 0, .15), (-2 + i * .25, 0, 1.1)], .009, 3, (.85, .88, .86)) for i in range(1, 16)]; out.append(m)
    m = Model('hedge'); m.box('teatop', 3.0, .7, 1.1, 0, 0, .55, tint=(.75, .8, .62), seg=.8, faces='xXyYZ'); out.append(m)
    m = Model('blockwall'); m.box('concrete', 3.2, .16, 1.15, 0, 0, .57, tint=(.82, .81, .78), seg=3).box('concrete', 3.24, .22, .07, 0, 0, 1.18, tint=(.72, .71, .68), seg=9); out.append(m)
    m = Model('fountain'); m.lathe('stone', [(2.6, 0), (2.6, .5), (2.3, .5), (2.3, .3), (0, .3)], 18).lathe('vc', [(2.28, .36), (0, .37)], 18, tint=(.3, .55, .65)).lathe('stone', [(.35, .3), (.22, 1.1), (.9, 1.25), (.85, 1.35), (0, 1.3)], 12); out.append(m)
    m = Model('carport'); [m.box('vc', .1, .1, 2.3, x, y, 1.15, tint=(.75, .76, .77), seg=9) for x in (-1.5, 1.5) for y in (-2.2, 2.2)]; m.box('vinyl', 3.4, 5.2, .05, 0, 0, 2.35, tint=(.5, .6, .7), seg=9); [m.box('vc', 3.4, .07, .1, 0, y, 2.3, tint=(.75, .76, .77), seg=9) for y in (-2.5, -.8, .8, 2.5)]; out.append(m)
    m = Model('bikes'); [m.push(i * .55, 0, 0).tube('vc', [(0, -.9 + .33 * math.cos(a), .33 + .33 * math.sin(a)) for a in np.linspace(0, 2 * PI, 11)], .02, 4, BK).tube('vc', [(0, .2 + .33 * math.cos(a), .33 + .33 * math.sin(a)) for a in np.linspace(0, 2 * PI, 11)], .02, 4, BK).tube('gloss', [(0, .2, .33), (0, .0, .75), (0, -.7, .8), (0, -.9, .33)], .022, 4, [(.7, .15, .1), (.2, .4, .7), (.8, .8, .8), (.2, .5, .3)][i % 4]).box('vc', .12, .24, .05, 0, .02, .92, tint=BK, seg=9).tube('chrome', [(-.24, -.66, 1.0), (.24, -.66, 1.0)], .015, 4, GY).box('chrome', .3, .24, .2, 0, -.95, .85, tint=(.5, .5, .5), seg=9).pop() for i in range(5)]; out.append(m); return out
# ================= 車 =================
def cars2():
    out = []
    st = [(-2.2, .70, .78, .22, .52, .56, .5), (-2.1, .80, .88, .18, .58, .64, .7), (-1.7, .84, .92, .16, .70, .76, .76), (-.72, .86, .93, .16, .80, .88, .74), (-.58, .86, .93, .16, .82, .92, .70), (.22, .86, .93, .16, .84, 1.14, .54), (.42, .86, .93, .16, .84, 1.16, .54), (.72, .86, .93, .16, .85, 1.15, .54), (1.5, .86, .94, .16, .86, .96, .62), (2.0, .84, .92, .18, .84, .90, .66), (2.14, .78, .86, .26, .74, .80, .6)]
    def g(i, j): return (i == 4 and j >= 5) or (j == 4 and i in (4, 5, 6)) or (i == 7 and j >= 5)
    def fr(m): [lamp2(m, s * .6, -2.1, .58, .36, .1) for s in (-1, 1)]; bumper(m, .84, -2.16, .34, .07); m.box('vc', 1.1, .05, .12, 0, -2.22, .36, tint=(.05, .05, .055), seg=9, k=0); [m.box('vc', .34, .05, .1, s * .62, -2.19, .34, tint=(.04, .04, .045), seg=9, k=0) for s in (-1, 1)]; mirror(m, 1.02, -.36, .97)
    def bk(m): m.box('vc', 1.5, .04, .15, 0, 2.11, .70, tint=(.045, .045, .05), seg=9, k=0); [m.lathe('glow', [(.062, 0), (.03, .012), (0, .012)], 12, s * x, 2.135, .70, rx=-PI / 2, tint=(.85, .05, .04)) for s in (-1, 1) for x in (.44, .62)]; bumper(m, .84, 2.13, .40, .08); m.box('carbody', 1.7, .32, .04, 0, 2.0, 1.14, tint=WHITE, seg=9); [m.box('vc', .05, .2, .22, s * .6, 2.0, 1.02, tint=BK, seg=9).cyl('chrome', .06, .16, s * .5, 2.18, .3, 8, tint=(.8, .8, .8), rx=PI / 2) for s in (-1, 1)]
    out.append(car('sports', 4.3, .93, 1.16, st, (-1.36, 1.34), .32, g, fr, bk, ((.46, (-.38, .38), .5),), (-.52, .74), (.42, .10, .09)))
    st = [(-2.2, .68, .76, .30, .86, .90, .6), (-2.12, .78, .84, .26, .96, 1.04, .7), (-1.7, .82, .88, .24, 1.04, 1.14, .74), (-1.55, .83, .88, .24, 1.06, 1.22, .74), (-.75, .83, .88, .24, 1.08, 1.78, .70), (-.55, .83, .88, .24, 1.08, 1.84, .71), (.3, .83, .88, .24, 1.08, 1.87, .71), (.42, .83, .88, .24, 1.08, 1.87, .71), (1.5, .83, .88, .24, 1.08, 1.85, .71), (1.62, .83, .88, .24, 1.08, 1.84, .71), (2.06, .82, .87, .26, 1.08, 1.76, .68), (2.2, .78, .84, .34, 1.0, 1.1, .64)]
    def g(i, j): return (i == 3 and j >= 5) or (j == 4 and i in (4, 5, 7, 9)) or (i == 10 and j >= 5)
    def fr(m): [lamp2(m, s * .6, -2.15, .84, .34, .16) for s in (-1, 1)]; grille(m, -2.2, .72, .9, .2, 4); bumper(m, .82, -2.19, .44, .09); mirror(m, .99, -1.12, 1.24)
    def bk(m): tail(m, .765, 2.17, .86, .11, .38); bumper(m, .82, 2.19, .44, .09); m.box('chrome', .5, .03, .04, 0, 2.2, .86, tint=(.75, .75, .76), seg=9)
    out.append(car('van', 4.4, .88, 1.87, st, (-1.38, 1.4), .32, g, fr, bk, ((-.42, (-.40, .40), .52), (.50, (-.40, .40), .52), (1.34, (0,), 1.4)), (-.95, .08, 1.18), (.26, .25, .27)))
    m = Model('delivery'); st = [(-2.9, .9, .96, .45, 1.2, 1.24, .8), (-2.84, .95, 1.0, .4, 1.3, 1.42, .84), (-2.5, .97, 1.02, .38, 1.34, 2.2, .86), (-2.3, .97, 1.02, .38, 1.34, 2.3, .86), (-1.5, .97, 1.02, .38, 1.34, 2.3, .86), (-1.4, .96, 1.0, .38, 1.34, 2.26, .84)]; gl = lambda i, j: (i == 1 and j >= 5) or (j == 4 and i in (2, 3)); loft(m, st, 'carbody', gl); cabin(m, st, gl, ((-2.0, (-.55, .55), .55),), (.28, .29, .31)); seam(m, st, (-2.45, -1.52)); wipers(m, st, 1); mirror(m, 1.16, -2.5, 1.62); grille(m, -2.93, .80, .9, .2, 3); bumper(m, .96, -2.92, .50, .09, (.6, .6, .61)); m.box('clean', 2.1, 4.2, 2.1, 0, .9, 1.85, tint=(.97, .97, .96), seg=3).box('vc', 1.6, 4.6, .2, 0, .6, .62, tint=(.15, .15, .16), seg=9)
    for s in (-1, 1): face(m, s * 1.062, .9, s * PI / 2); sign(m, 'truck', 0, 0, 1.5, 3.4, .8); m.pop(); [wheel(m, s * .86, y, .38, .24) for y in (-2.1, 1.9)]; lamp2(m, s * .7, -2.86, .9, .3, .2); m.box('gloss', .25, .04, .14, s * .8, 3.02, .75, tint=(.75, .07, .05), seg=9)
    out.append(m); return out
# ================= 武器 =================
ME, EM, OR = (.30, .33, .37), (.12, .13, .15), (.9, .42, .1)
def arms():
    """握る所が原点。先は +z"""
    out = []; M = lambda n: (out.append(Model(n)) or out[-1])
    m = M('w_blade'); m.box('vc', .035, .05, .26, 0, 0, 0, tint=(.15, .1, .2), seg=9).box('chrome', .09, .11, .02, 0, 0, .14, tint=(.8, .7, .3), seg=9).box('chrome', .016, .055, .92, 0, 0, .61, tint=(.85, .9, .95), seg=9).box('glow', .02, .012, .9, 0, -.032, .61, tint=(.35, .9, 1), seg=9).box('glow', .045, .06, .03, 0, 0, .02, tint=(.35, .9, 1), seg=9)
    m = M('w_gatling'); [m.cyl('hull', .022, .85, math.cos(a) * .06, math.sin(a) * .06, .62, 7, tint=ME) for a in np.arange(6) * PI / 3]; [m.cyl('hull', .1, .05, 0, 0, z, 12, tint=EM) for z in (.25, .62, 1.0)]; m.cyl('hull', .12, .42, 0, 0, .0, 12, tint=(.38, .42, .36)).box('hull', .2, .26, .26, .2, .02, -.05, tint=(.38, .42, .36), seg=9).box('glow', .02, .16, .05, .305, .02, -.02, tint=(1, .6, .1), seg=9).box('vc', .05, .16, .05, 0, .17, .05, tint=EM, seg=9)
    m = M('w_missile'); m.box('hull', .44, .34, .6, 0, 0, .15, tint=(.42, .46, .38), seg=9); [m.cyl('vc', .05, .04, -.14 + (i % 3) * .14, -.08 + (i // 3) * .16, .46, 10, tint=(.85, .2, .12)) for i in range(6)]; m.box('glow', .1, .02, .06, 0, -.175, .2, tint=(.3, 1, .6), seg=9).box('vc', .06, .14, .06, 0, .2, .0, tint=EM, seg=9)
    m = M('w_hammer'); m.cyl('vc', .028, 1.25, 0, 0, .35, 8, tint=EM).box('hull', .26, .62, .28, 0, 0, 1.0, tint=(.75, .6, .12), seg=9).box('hull', .3, .1, .32, 0, -.3, 1.0, tint=ME, seg=9).cyl('chrome', .1, .16, 0, .36, 1.0, 10, tint=(.5, .5, .55), rx=PI / 2).cyl('glow', .07, .02, 0, .445, 1.0, 10, tint=(1, .55, .1), rx=PI / 2).box('glow', .28, .04, .05, 0, -.1, 1.08, tint=(1, .55, .1), seg=9)
    m = M('w_grenade'); m.cyl('hull', .05, .5, 0, 0, .42, 10, tint=ME).cyl('hull', .12, .2, 0, 0, .1, 12, tint=(.7, .3, .5)).box('hull', .06, .1, .34, 0, .03, -.15, tint=EM, seg=9).box('glow', .02, .03, .2, .05, 0, .42, tint=(1, .4, .7), seg=9)
    m = M('w_plasma'); m.box('hull', .06, .12, .3, 0, 0, .14, tint=(.2, .26, .4), seg=9).box('vc', .05, .07, .14, 0, .1, .02, .5, tint=EM, seg=9).cyl('glow', .022, .1, 0, -.02, .33, 8, tint=(.4, .7, 1)).box('glow', .065, .03, .16, 0, -.05, .14, tint=(.4, .7, 1), seg=9)
    m = M('w_saber'); m.cyl('chrome', .024, .24, 0, 0, 0, 10, tint=(.7, .7, .72)).cyl('glow', .022, .8, 0, 0, .53, 8, tint=(1, .35, .2)).cyl('glow', .011, .84, 0, 0, .53, 6, tint=(1, .95, .9))
    m = M('w_water'); m.cyl('hull', .05, .8, 0, 0, .42, 10, tint=(.75, .12, .08)).cyl('chrome', .065, .14, 0, 0, .86, 10, tint=(.8, .8, .8)).box('hull', .14, .2, .3, 0, .06, .05, tint=EM, seg=9).box('glow', .1, .03, .2, 0, -.05, .1, tint=(.3, .8, 1), seg=9)
    m = M('w_shield'); m.box('hull', .75, .05, 1.1, 0, 0, 0, tint=(.75, .12, .08), seg=9).box('glow', .6, .02, .04, 0, -.035, .35, tint=(.3, .8, 1), seg=9).box('glow', .6, .02, .04, 0, -.035, -.35, tint=(.3, .8, 1), seg=9).box('hull', .5, .03, .5, 0, -.03, 0, tint=(.9, .9, .88), seg=9)
    m = M('w_drone'); m.box('hull', .26, .3, .1, 0, 0, 0, tint=(.9, .9, .92), seg=9).ball('glow', .05, 0, -.16, -.02, 8, (1, .4, .6)); [(m.box('vc', .05, .26, .025, a * .17, b * .17, .02, rz=-a * b * PI / 4, tint=EM, seg=9), m.cyl('wing', .13, .005, a * .25, b * .25, .06, 12, tint=(.7, .75, .8)), m.cyl('vc', .025, .06, a * .25, b * .25, .03, 6, tint=EM)) for a in (-1, 1) for b in (-1, 1)]; m.cyl('hull', .018, .24, 0, -.1, -.09, 6, tint=EM, rx=PI / 2)
    m = M('w_rail'); [m.box('hull', .035, .06, 1.2, s * .04, -.02, .6, tint=(.85, .86, .9), seg=9) for s in (-1, 1)]; m.box('glow', .03, .03, 1.1, 0, -.02, .58, tint=(.75, .4, 1), seg=9).box('hull', .13, .2, .4, 0, .04, -.05, tint=(.3, .25, .4), seg=9).cyl('hull', .04, .22, 0, -.13, .12, 10, tint=EM).cyl('glow', .03, .01, 0, -.13, .235, 10, tint=(.75, .4, 1)).box('vc', .05, .1, .2, 0, .14, -.28, tint=EM, seg=9)
    m = M('w_bat'); m.lathe('gloss', [(0, -.16), (.03, -.15), (.022, -.12), (.022, .2), (.045, .5), (.05, .72), (.03, .8), (0, .81)], 12, tint=(.88, .66, .36)); [m.lathe('glow', [(.0515, z), (.0515, z + .03)], 12, tint=(.4, .95, 1)) for z in (.5, .58, .66)]; m.cyl('vc', .026, .2, 0, 0, 0, 8, tint=(.1, .3, .7))
    m = M('w_gun'); m.cyl('hull', .05, .36, 0, 0, .3, 12, tint=(.95, .5, .15)).lathe('glow', [(.03, .47), (.065, .5), (.03, .53)], 12, tint=(.4, .95, 1)).ball('glassufo', .075, 0, -.02, .1, 10, (.4, .9, .9)).box('hull', .05, .08, .18, 0, .07, .02, .4, tint=(.2, .45, .75), seg=9).box('hull', .07, .1, .2, 0, 0, .1, tint=(.95, .9, .85), seg=9)
    m = M('suit'); [(m.box('hull', .17, .2, .34, s * .15, 0, -.35, tint=(.8, .62, .12), seg=9), m.box('glow', .06, .01, .12, s * .15, -.105, -.3, tint=(1, .55, .1), seg=9)) for s in (-1, 1)]; return out
G = dict(houses=houses, school=school, gym=gym, pool2=pool2, superm=superm, hall=hall, conb=conb, station=station, carshop=carshop, ware=ware, truss=truss, tower=tower, railway=railway, train=train, street=street, arms=arms)
GLOWY = ('w_', 'suit', 'train', 'gatelamp', 'goal', 'bignet', 'fence')
def preview(ms, path, n=6, px=320, el=.35, az=.55):
    s = bpy.context.scene; sun(3.4, (.8, .25, .5), .05); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .85, 1); ims = []
    for mt in bpy.data.materials:
        mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; f = os.path.join(OUT, {'sign3': 'sign3', 'roof': 'kawara', 'clean': 'plaster', 'tin': 'tin', 'boards': 'boards', 'wood': 'wood'}.get(mt.name, '-') + '.webp')
        if os.path.exists(f):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(t.outputs[0], mx.inputs[0]); nt.links.new(a.outputs[0], mx.inputs[1]); nt.links.new(mx.outputs[0], b.inputs[0])
        else: nt.links.new(a.outputs[0], b.inputs[0])
        if mt.name == 'glow': nt.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.5
    obs = [bpy.data.objects[m.name] for m in ms]
    for o in obs: o.hide_render = True
    for o in obs:
        o.hide_render = False; bb = np.array([c[:] for c in o.bound_box]); c = bb.mean(0); r = np.linalg.norm(bb.max(0) - bb.min(0)); dv = np.array([math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)]); L = c + dv * r * 3; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); cam.location = L; cam.rotation_euler = Vector(-dv).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 105; cam.data.clip_end = 2000; s.camera = cam; ims.append(shoot(px, px, 10)[..., :3]); o.hide_render = True
    ims += [np.ones_like(ims[0])] * (-len(ims) % n); Image.fromarray((np.clip(np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]), 0, 1) * 255).astype(np.uint8)).save(path)
def build(G, out, glowy=()):
    reset(); only = [a for a in sys.argv[1:]]; ms = []
    for k, f in G.items():
        if only and k not in only: continue
        r = f(); ms += r if isinstance(r, list) else [r]
    big = ('school', 'gym', 'super', 'hall', 'station', 'carshop', 'conbini')
    for m in ms: m.finish(ao=0 if m.name.startswith(glowy) and glowy else .8, dist=3.0 if m.name in big else 2.0, ground=True)
    if only: preview(ms, os.environ.get('PREVIEW', '/tmp/m4.png'))
    else: export(os.path.join(ROOT, 'assets', out))
if __name__ == '__main__': build(G, 'models4.glb', GLOWY)
