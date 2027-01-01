"""カオス：竜・スイカ軍団・星の牛と短冊・メガロドン・お化け屋敷・選挙 → assets/models7.glb、お化け屋敷の中の当たり判定 → assets/obake.json"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models3 import *
RD, GN, BKG, SEED = (.86, .13, .12), (.20, .50, .14), (.035, .14, .05), (.05, .035, .03)
def two(m, mat, pts, tint, off=.03):
    """うすい板の表と裏。少しはなして、影で真っ黒になるのを防ぐ"""
    P = [V3(p) for p in pts]; n = (P[1] - P[0]).cross(P[-1] - P[0]).normalized() * off; t = tint if isinstance(tint, list) else [tint] * len(P); m.poly(mat, [p + n for p in P], None, t); m.poly(mat, [p - n for p in P][::-1], None, t[::-1])
# ---------------- 竜 ----------------
def ryu():
    out = []; G, B, AU = np.array((.05, .34, .26)), np.array((.80, .66, .34)), (.86, .62, .16); c = lambda p, n: (G if n[2] > -.3 else B) * (1 + .22 * math.sin(p[1] * 9) * math.sin(p[0] * 9)) * (.8 + .3 * max(0, n[2]))
    m = Model('ryu_head')                                               # 口先は -y
    blob(m, 'scale', [(0, .6, .1, .85), (0, -.05, .24, .82), (0, -.75, .22, .62), (0, -1.45, .16, .5), (0, -2.1, .14, .46), (.46, -.35, .58, .3), (-.46, -.35, .58, .3), (.26, -2.3, .36, .2), (-.26, -2.3, .36, .2), (.55, .2, .05, .42), (-.55, .2, .05, .42)], c, .14, 2600, 1.0)
    for s in (-1, 1):
        m.ball('glow', .17, s * .56, -.72, .56, 10, (1, .82, .2), sx=.6); m.ball('vc', .075, s * .665, -.79, .56, 6, BK, sy=.5, sz=1.9); cone(m, 'cloth', (s * .36, -.95, .74), (s * .78, .1, 1.02), .13, AU, 6)        # 目・まゆ
        A = [(s * .36, .05, .78), (s * .55, .8, 1.5), (s * .8, 1.7, 2.0), (s * 1.0, 2.7, 2.2)]; m.tube('bone', A, [.16, .13, .1, .02], 8, (.82, .70, .48)); m.tube('bone', [A[1], (s * .95, 1.0, 2.1), (s * 1.1, 1.3, 2.6)], [.1, .07, .01], 6, (.82, .70, .48)); m.tube('bone', [A[2], (s * 1.3, 1.9, 2.4), (s * 1.6, 2.3, 2.7)], [.08, .05, .01], 6, (.82, .70, .48))    # 枝わかれした角
        m.tube('gloss', [(s * .34, -2.3, .2), (s * 1.1, -2.7, .1), (s * 1.9, -2.2, -.3), (s * 2.5, -1.2, -.1), (s * 3.0, -.2, .3)], [.075, .06, .045, .03, .008], 6, AU)                                                              # ひげ
        cone(m, 'scale', (s * .75, .35, .45), (s * 1.55, 1.1, .75), .2, tuple(G * 1.2), 5)
        [cone(m, 'bone', (s * (.42 - i * .055), -1.05 - i * .27, -.08), (s * (.4 - i * .055), -1.1 - i * .27, -.08 - (.62 if i in (1, 4) else .26)), .07, (.95, .93, .86), 5) for i in range(6)]
    rr = np.random.default_rng(3)
    for i in range(34): a = rr.uniform(-2.1, 2.1); L = rr.uniform(1.2, 2.4); cone(m, 'cloth', (math.sin(a) * .7, .5 + rr.uniform(0, .5), .1 + math.cos(a) * .7), (math.sin(a) * (1.1 + L * .3), 1.4 + L, .2 + math.cos(a) * 1.25 + rr.uniform(-.3, .3)), .17, tuple(np.array((.92, .46, .10)) * rr.uniform(.7, 1.15)), 4)
    out.append(m); m = Model('ryu_jaw'); blob(m, 'scale', [(0, 0, 0, .58), (0, -.7, -.02, .46), (0, -1.4, 0, .36), (0, -2.0, .02, .3)], c, .14, 800, 1.0); m.ball('vc', .36, 0, -1.0, .16, 8, (.75, .12, .14), sy=2.3, sz=.25)
    [cone(m, 'bone', (s * (.38 - i * .05), -.85 - i * .28, .18), (s * (.36 - i * .05), -.9 - i * .28, .52), .055, (.95, .93, .86), 5) for i in range(5) for s in (-1, 1)]; [cone(m, 'cloth', (x, -1.7 + abs(x), -.25), (x * 1.6, -1.5 + abs(x) * 2, -1.5 + abs(x)), .14, (.92, .50, .12), 4) for x in (-.3, -.15, 0, .15, .3)]; out.append(m)
    m = Model('ryu_seg'); pr = [(.84, -.55), (1.03, -.3), (1.0, .1), (.88, .55)]; m.lathe('scale', pr, 14, tint=tuple(G * 1.15), jitter=.02); [m.lathe('gloss', [(.5, z - .17), (.66, z - .08), (.64, z + .08), (.48, z + .17)], 8, 0, -.5, 0, tint=tuple(B)) for z in (-.32, .02, .36)]
    two(m, 'cloth', [(0, .8, -.5), (0, 1.9, .3), (0, 1.45, .5), (0, .8, .55)], [(.92, .46, .10), (1, .74, .25), (.95, .6, .2), (.92, .46, .10)])
    out.append(m); m = Model('ryu_leg'); g = tuple(G * 1.2)              # 付け根が原点。下へ
    m.tube('scale', [(0, 0, 0), (0, .5, -.9), (0, -.1, -1.9), (0, -.35, -2.4)], [.55, .42, .28, .26], 8, g); m.ball('scale', .36, 0, -.45, -2.5, 8, g, sz=.7)
    for a in (-.7, -.1, .5, 2.9): x, y = math.sin(a), -math.cos(a); m.tube('scale', [(x * .2, -.45 + y * .2, -2.5), (x * .7, -.45 + y * .7, -2.45), (x * .95, -.45 + y * .95, -2.75)], [.16, .13, .1], 6, g); cone(m, 'bone', (x * .95, -.45 + y * .95, -2.72), (x * 1.3, -.45 + y * 1.3, -3.3), .11, (.93, .9, .8), 5)
    out.append(m); m = Model('tama'); m.ball('glow', 1, 0, 0, 0, 18, (1, .72, .9)); m.ball('glassufo', 1.25, 0, 0, 0, 18, (1, .8, .95)); out.append(m); return out
# ---------------- スイカ ----------------
def rind(p):
    """皮のしま。p は単位球の点"""
    a = math.atan2(p[0], p[1]); z = p[2]; w = math.cos(a * 9 + .9 * math.sin(z * 7) + .5 * math.sin(z * 17 + a * 3)); k = min(1, max(0, (w - .12) * 2.6)) * (1 - .5 * max(0, abs(z) - .86) / .14); g = .86 + .14 * math.sin(a * 31 + z * 23) ; return np.array(GN) * (1 - k) * g + np.array(BKG) * k
def gourd(m, r, c, n=20, sz=1.0, lo=-1.0, hi=1.0, mat='gloss', inside=False):
    """しま模様の玉（上下の一部だけも作れる）"""
    nz = n // 2 + 2; Z = np.linspace(math.acos(max(-1, min(1, hi))), math.acos(max(-1, min(1, lo))), nz); P = lambda i, j: np.array((math.sin(Z[i]) * math.sin(j / n * 2 * PI), math.sin(Z[i]) * math.cos(j / n * 2 * PI), math.cos(Z[i])))
    for i in range(nz - 1):
        for j in range(n):
            q = [P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1)]; d = np.linalg.norm(q[1] - q[2]) < 1e-6, np.linalg.norm(q[0] - q[3]) < 1e-6; q = [q[0], q[1], q[3]] if d[0] else [q[0], q[1], q[2]] if d[1] else q
            m.poly(mat, [(p[0] * r + c[0], p[1] * r + c[1], p[2] * r * sz + c[2]) for p in q], None, [tuple(rind(p)) for p in q], [tuple(p) for p in q])
def angry(m, r, c, k=1.0, mouth=True, sz=1.0):
    """おこった顔（-y がわ）"""
    f = lambda a, z, o=1.0: (c[0] + math.sin(a) * math.sqrt(max(0, 1 - z * z)) * r * o, c[1] - math.cos(a) * math.sqrt(max(0, 1 - z * z)) * r * o, c[2] + z * r * sz * o)
    for s in (-1, 1):
        p = f(s * .36, .2, .97); m.ball('gloss', .2 * r * k, *p, 10, (1, .97, .9), sy=.5); q = f(s * .31, .17, 1.055); m.ball('vc', .075 * r * k, *q, 8, (.1, .02, .02), sy=.6); m.tube('vc', [f(s * .12, .22, 1.07), f(s * .36, .36, 1.07), f(s * .66, .50, 1.05)], [.05 * r, .065 * r, .02 * r], 6, SEED)
    if mouth:
        n = 9; U = [(-.52 + 1.04 * i / (n - 1), -.24 + (.10 if i % 2 else 0) - .05 * abs(i - 4) * .6) for i in range(n)]; L = [(a * .96, -.36 - .10 * (i % 2) - .03 * (4 - abs(i - 4))) for i, (a, _) in enumerate(U)]
        for i in range(n - 1): m.poly('vc', [f(*L[i], 1.02), f(*L[i + 1], 1.02), f(*U[i + 1], 1.02), f(*U[i], 1.02)], None, (.9, .16, .13))
        for i in range(1, n - 1, 2): m.poly('vc', [f(U[i][0] - .07, U[i][1] - .035, 1.035), f(U[i][0], U[i][1] - .15, 1.045), f(U[i][0] + .07, U[i][1] - .035, 1.035)], None, (.98, .96, .9))
def stem(m, r, c): m.tube('vc', [(c[0], c[1], c[2] + r * .95), (c[0] + r * .05, c[1], c[2] + r * 1.12), (c[0] + r * .2, c[1], c[2] + r * 1.2)], [r * .06, r * .045, r * .04], 6, (.38, .44, .16)); m.tube('vc', [(c[0] + math.sin(a) * r * .09 + r * .1 + a * r * .02, c[1] + math.cos(a) * r * .09, c[2] + r * (1.14 + a * .012)) for a in np.linspace(0, 11, 20)], r * .014, 4, (.45, .55, .2))
def suika():
    out = []; m = Model('suika'); gourd(m, .17, (0, 0, .165), 22, .97); stem(m, .17, (0, 0, .165)); out.append(m)          # ふつうのスイカ
    m = Model('suikaface'); gourd(m, .17, (0, 0, .165), 22, .97); stem(m, .17, (0, 0, .165)); angry(m, .17, (0, 0, .165)); out.append(m)
    m = Model('suikahei'); R_ = .46; C_ = (0, 0, .98); gourd(m, R_, C_, 18); angry(m, R_, C_); stem(m, R_, C_)                  # スイカ兵（1.5m）
    for s in (-1, 1):
        m.tube('vc', [(s * .2, 0, .6), (s * .24, -.04, .34), (s * .22, .02, .1)], [.085, .07, .06], 7, (.24, .5, .16)); m.ball('gloss', .12, s * .22, -.06, .07, 8, (.10, .24, .10), sy=1.5, sz=.62)
        m.tube('vc', [(s * .42, 0, 1.0), (s * .68, -.1, .86), (s * .62, -.38, 1.0)], [.07, .06, .055], 7, (.24, .5, .16)); m.ball('gloss', .1, s * .62, -.43, 1.02, 8, (.9, .2, .16))
    m.tube('vc', [(math.sin(a) * .415, math.cos(a) * .415, 1.22) for a in np.linspace(0, 2 * PI, 21)], .045, 6, (.95, .94, .9)); m.ball('gloss', .05, 0, -.45, 1.23, 8, RD); [m.poly('cloth', [(.02 * s, .44, 1.24), (.16 * s, .6, 1.3), (.2 * s, .72, 1.0), (.08 * s, .6, .98)], None, (.95, .94, .9)) for s in (-1, 1)]; out.append(m)
    # 大スイカ（上あご・下あご。口の奥が +y、半径5、中心が原点）
    up, lo = Model('suikao'), Model('suikao_jaw'); R5 = 5.0; gourd(up, R5, (0, 0, 0), 40, .96, -.02, 1); gourd(lo, R5, (0, 0, 0), 40, .96, -1, -.02); stem(up, R5, (0, 0, -.15)); angry(up, R5, (0, 0, .4), 1.15, False, .96); rr = np.random.default_rng(5)
    for m, s in ((up, -1), (lo, 1)):
        rg = [(0, 0), (4.5, 0), (4.72, 0), (4.98, 0)]; cs = [RD, RD, (.96, .95, .82), (.35, .62, .22)]; z = -.1 * .96 - s * .02; n = 36
        for (r0, _), (r1, _), c0, c1 in zip(rg, rg[1:], cs, cs[1:]):
            for j in range(n): a, b = j / n * 2 * PI, (j + 1) / n * 2 * PI; P = lambda r, t: (math.sin(t) * r, math.cos(t) * r, z + (s * -.0 if 0 else 0)); q = [P(r0, a), P(r0, b), P(r1, b), P(r1, a)] if r0 else [P(0, 0), P(r1, b), P(r1, a)]; t = [c0, c0, c1, c1] if r0 else [(.95, .2, .18), c1, c1]; q, t = (q, t) if s > 0 else (q[::-1], t[::-1]); m.poly('gloss', q, None, t, [(0, 0, s)] * len(q))
        for _ in range(46): a, r = rr.uniform(0, 2 * PI), 4.1 * math.sqrt(rr.uniform(.03, 1)); m.ball('gloss', .16, math.sin(a) * r, math.cos(a) * r, z + s * .05, 6, SEED, sy=1.5, sz=.5)
        for i in range(11): a = PI + (i - 5) * .24 + (.12 if s > 0 else 0); cone(m, 'bone', (math.sin(a) * 4.62, math.cos(a) * 4.62, z), (math.sin(a) * 4.6, math.cos(a) * 4.6, z + s * (1.15 if i % 3 else 1.6)), .34, (.98, .96, .88), 6)
        out.append(m)
    return out
# ---------------- 七夕 ----------------
def tanabata():
    out = []; NV, ST = np.array((.10, .12, .34)), (1, .93, .55); m = Model('ushi'); c = lambda p, n: NV * (.8 + .5 * max(0, n[2])) if math.sin(p[1] * 4.1 + 1) * math.sin(p[2] * 3.7) * math.cos(p[0] * 3.3 + p[1]) < .16 else np.array((.90, .90, .98))      # 星の牛（体高1.5m。前は -y）
    blob(m, 'vc', [(0, .62, 1.08, .44), (0, .2, 1.1, .46), (0, -.25, 1.12, .43), (0, -.62, 1.22, .3), (0, -.9, 1.36, .22), (0, -1.12, 1.3, .19), (0, -1.28, 1.22, .15), (.2, .7, .9, .24), (-.2, .7, .9, .24), (.18, -.35, .88, .22), (-.18, -.35, .88, .22)], c, .09, 1500)
    for s in (-1, 1):
        for y in (.72, -.36): m.tube('vc', [(s * .2, y, .85), (s * .2, y + .04, .45), (s * .2, y, .1)], [.11, .075, .065], 7, tuple(NV * 1.3)); m.cyl('gloss', .08, .1, s * .2, y - .01, .05, 8, tint=(.9, .72, .28))
        m.tube('bone', [(s * .1, -.9, 1.52), (s * .3, -.92, 1.62), (s * .36, -1.0, 1.84)], [.05, .04, .008], 6, (1, .86, .45)); m.ball('vc', .1, s * .26, -.86, 1.45, 7, tuple(NV * 1.2), sx=1.3, sz=.5); m.ball('glow', .035, s * .155, -1.1, 1.42, 6, (1, .9, .4))
    m.ball('vc', .12, 0, -1.38, 1.2, 8, (.95, .72, .74), sz=.8); m.tube('gloss', [(0, -1.47, 1.16), (.05, -1.5, 1.08), (0, -1.5, 1.04), (-.05, -1.5, 1.08), (0, -1.47, 1.16)], .012, 5, (1, .8, .3)); m.tube('vc', [(0, 1.02, 1.2), (0, 1.2, .95), (.05, 1.22, .55)], [.03, .022, .02], 5, tuple(NV)); m.ball('glow', .08, .05, 1.22, .5, 6, ST)
    rr = np.random.default_rng(2); [m.ball('glow', rr.uniform(.018, .034), math.sin(a) * .44 * math.cos(b), y, 1.1 + .44 * math.sin(b), 5, ST) for a, b, y in [(rr.choice([-1, 1]) * PI / 2, rr.uniform(-.3, 1.3), rr.uniform(-.5, .9)) for _ in range(24)]]; out.append(m)
    for k, (c0, c1) in enumerate([((.95, .36, .48), 1), ((.36, .66, .95), 1), ((.98, .84, .32), 1)][:1]):
        m = Model('tanzaku'); H = .8; [m.poly('cloth', q, None, WH) for q in ([(-.16, 0, -H / 2), (.16, 0, -H / 2), (.16, .05, 0), (-.16, .05, 0)], [(-.16, .05, 0), (.16, .05, 0), (.16, 0, H / 2), (-.16, 0, H / 2)])]; [m.box('vc', .02 + .05 * (i % 2), .006, .05, rr.uniform(-.02, .02), .035 - abs(z) * .1, z, tint=(.12, .1, .12), seg=9) for i, z in enumerate(np.linspace(-.24, .24, 7))]; m.tube('vc', [(0, 0, H / 2 - .04), (0, .02, H / 2 + .2)], .008, 4, (.9, .85, .7)); out.append(m)
    m = Model('kasasagi'); m.lathe('gloss', [(0, -.3), (.07, -.22), (.1, 0), (.06, .2), (0, .3)], 8, rx=PI / 2, tint=(.06, .07, .12)); m.ball('gloss', .07, 0, -.3, .05, 8, (.05, .05, .08)); cone(m, 'gloss', (0, -.34, .05), (0, -.5, .04), .025, (.1, .1, .1), 5); m.ball('vc', .08, 0, -.02, -.04, 8, WH, sy=2); m.poly('cloth', [(-.05, .2, .02), (.05, .2, .02), (.07, .8, 0), (-.07, .8, 0)], None, (.06, .12, .2)); out.append(m)
    m = Model('kasa_wing'); m.poly('cloth', [(0, -.12, 0), (.3, -.16, .02), (.55, -.02, 0), (.3, .12, 0), (0, .14, 0)], None, [(.05, .07, .14), WH, (.05, .08, .2), (.06, .1, .24), (.05, .07, .14)]); out.append(m)
    m = Model('hoshi'); q = [(math.sin(i * PI / 5) * (1 if i % 2 == 0 else .44), math.cos(i * PI / 5) * (1 if i % 2 == 0 else .44)) for i in range(10)]; [m.poly('glow', [(0, s * .24, 0), (q[i][0], 0, q[i][1]), (q[(i + 1) % 10][0], 0, q[(i + 1) % 10][1])][::s], None, [(1, .97, .8), (1, .84, .36), (1, .78, .3)][::s] if 0 else (1, .88, .45)) for i in range(10) for s in (1, -1)]; out.append(m); return out
# ---------------- いきもの ----------------
def fish():
    out = []; U, D = np.array((.27, .33, .38)), np.array((.86, .87, .85)); c = lambda p, n: U * (1 + .1 * math.sin(p[1] * 5)) if p[2] > .12 + .07 * math.sin(p[1] * 3.1) else D; m = Model('mega')       # メガロドン（全長およそ12m。口先は -y）
    blob(m, 'skinwet', [(0, -4.1, .35, .75), (0, -3.3, .25, 1.15), (0, -2.1, .1, 1.5), (0, -.7, .05, 1.65), (0, .8, .1, 1.45), (0, 2.2, .2, 1.05), (0, 3.4, .28, .66), (0, 4.4, .36, .4), (0, 5.1, .42, .28)], c, .3, 3400, 2.4); n = 15
    for s in (1, -1):                                                 # 大きくあいた口（上下の歯ならび）
        A = [((i / (n - 1) - .5) * 2) for i in range(n)]; P = [(a * 1.12, -4.3 + a * a * 1.35, (-.28 if s > 0 else -1.05 + a * a * .5)) for a in A]; m.tube('vc', P, .14, 6, (.78, .22, .24)); [cone(m, 'bone', p, (p[0] * .97, p[1] - .06, p[2] - s * (.5 - .2 * abs(a))), .13, (.98, .97, .92), 4) for p, a in zip(P, A)]
    m.ball('vc', 1.0, 0, -3.35, -.62, 12, (.32, .05, .07), sx=1.08, sy=.95, sz=.48); blob(m, 'skinwet', [(0, -3.5, -1.12, .5), (0, -2.9, -1.05, .7), (.6, -3.1, -1.0, .45), (-.6, -3.1, -1.0, .45)], lambda p, n: D, .22, 500, 2.4)
    for s in (-1, 1):
        m.ball('gloss', .15, s * .86, -3.55, .55, 8, (.02, .02, .03)); [m.tube('vc', [(s * (1.36 - i * .01), -1.75 + i * .22, .62), (s * (1.58 - i * .01), -1.7 + i * .22, 0), (s * 1.4, -1.75 + i * .22, -.5)], .028, 4, (.14, .17, .2)) for i in range(5)]
        two(m, 'skinwet', [(s * 1.35, -.7, -.35), (s * 3.6, .7, -1.1), (s * 3.3, 1.1, -1.05), (s * 1.3, .5, -.45)], tuple(U * 1.3), .06)
    for w in ([(0, -.9, 1.5), (0, .55, 3.1), (0, .75, 2.9), (0, .75, 1.35)], [(0, 4.5, .5), (0, 6.5, 2.9), (0, 6.1, 1.2), (0, 5.5, .4)], [(0, 4.5, .4), (0, 5.5, .4), (0, 5.9, -.7), (0, 6.0, -1.5)], [(0, 2.9, .9), (0, 3.5, 1.35), (0, 3.4, .8)]): two(m, 'skinwet', w, tuple(U * 1.3), .06)
    out.append(m); m = Model('bocy'); K = (.10, .07, .05); m.ball('vc', .5, 0, 0, .5, 10, (.34, .22, .10), sy=1.9, sz=.9); m.ball('vc', .42, 0, -.85, .6, 10, (.28, .17, .08)); [m.ball('gloss', .14, s * .34, -1.02, .7, 8, (.75, .12, .06)) for s in (-1, 1)]      # ボッキディウム（体長およそ2。実物は5mm）
    m.tube('vc', [(0, -.7, .85), (0, -.6, 1.5), (0, -.5, 2.0)], .09, 7, K); T = [(-.75, -.6, 2.15), (.75, -.6, 2.15), (-.6, .15, 2.35), (.6, .15, 2.35)]; [m.tube('vc', [(0, -.5, 2.0), (x * .5, (y - .5) * .5, z + .05), (x, y, z)], .05, 6, K).ball('gloss', .27, x, y, z, 10, (.16, .09, .05)) for x, y, z in T]; [cone(m, 'vc', (x + a * .2, y + b * .2, z + .1), (x + a * .5, y + b * .5, z + .28), .012, K, 3) for x, y, z in T for a in (-1, 0, 1) for b in (-1, 1)]; m.tube('vc', [(0, -.5, 2.0), (0, .6, 2.25), (0, 1.9, 1.7)], [.07, .05, .02], 6, K)
    for s in (-1, 1): m.poly('wing', [(s * .2, -.4, .95), (s * .62, .2, .8), (s * .5, 1.9, .55), (s * .05, 1.7, .8)], None, (.92, .88, .74)); m.poly('wing', [(s * .05, 1.7, .8), (s * .5, 1.9, .55), (s * .62, .2, .8), (s * .2, -.4, .95)], None, (.92, .88, .74)); [m.tube('vc', [(s * .3, y, .35), (s * .85, y + .1, .35), (s * .95, y + .15, 0)], .035, 4, (.3, .2, .1)) for y in (-.5, 0, .5)]
    out.append(m); return out
# ---------------- お化け ----------------
def yokai():
    out = []; PL, HK = (.80, .84, .90), (.03, .03, .045); m = Model('yurei'); rr = np.random.default_rng(7)                              # 白い着物・長い髪（足は きえている）
    m.lathe('cloth', [(.02, .0), (.1, .1), (.2, .45), (.25, .85), (.2, 1.1), (.235, 1.3), (.14, 1.42), (.06, 1.46)], 14, tint=(.9, .93, .98), sy=.72, jitter=.05); m.ball('skin', .105, 0, -.02, 1.6, 12, PL, sz=1.25); m.box('vc', .22, .02, .05, 0, -.118, 1.68, tint=(.95, .95, .95), seg=9); m.poly('vc', [(-.05, -.13, 1.66), (.05, -.13, 1.66), (0, -.13, 1.78)], None, WH)
    for s in (-1, 1): m.tube('cloth', [(s * .2, 0, 1.32), (s * .26, -.16, 1.12), (s * .17, -.38, 1.1)], [.075, .1, .12], 8, (.88, .91, .97)); m.tube('skin', [(s * .17, -.36, 1.12), (s * .16, -.48, 1.13), (s * .15, -.52, 1.02)], [.032, .03, .02], 6, PL); m.ball('vc', .03, s * .042, -.108, 1.615, 6, (.02, .0, .02), sz=.7)
    m.ball('vc', .026, 0, -.115, 1.54, 6, (.25, .02, .05), sz=1.5)
    for i in range(70): a = rr.uniform(.55, 2 * PI - .55); x, y = math.sin(a) * .1, -math.cos(a) * .1 - .01; L = rr.uniform(.5, .85); m.tube('vc', [(x * .3, y * .3, 1.735), (x * 1.12, y * 1.12, 1.62), (x * 1.5, y * 1.5 + .02, 1.3), (x * 1.5 + rr.uniform(-.05, .05), y * 1.45 + .04, 1.62 - L)], [.016, .022, .018, .004], 4, HK)
    out.append(m); m = Model('karakasa'); m.lathe('cloth', [(.52, .55), (.36, .95), (.12, 1.42), (.02, 1.62)], 12, tint=(.62, .16, .13)); [m.tube('vc', [(math.sin(a) * .525, math.cos(a) * .525, .55), (math.sin(a) * .365, math.cos(a) * .365, .955), (0, 0, 1.63)], .01, 4, (.3, .2, .12)) for a in np.arange(12) * PI / 6]; m.ball('gloss', .15, 0, -.34, 1.02, 14, (.98, .97, .93), sy=.5); m.ball('vc', .07, 0, -.42, 1.02, 10, (.1, .05, .02), sy=.35); m.tube('vc', [(-.18, -.36, 1.2), (0, -.3, 1.26), (.18, -.36, 1.2)], .025, 5, HK)      # 一本足の かさ
    m.poly('vc', [(-.17, -.46, .78), (.17, -.46, .78), (.11, -.5, .66), (-.11, -.5, .66)], None, (.25, .04, .05)); [m.poly('cloth', q, None, (.9, .25, .3)) for q in ([(-.06, -.49, .72), (.06, -.49, .72), (.07, -.62, .45), (-.07, -.62, .45)], [(-.07, -.62, .45), (.07, -.62, .45), (.03, -.6, .25), (-.03, -.6, .25)])]; m.tube('skin', [(0, 0, .8), (0, .02, .4), (0, 0, .1)], [.07, .075, .05], 8, (.78, .58, .44)); m.box('wood', .14, .28, .03, 0, -.04, .09, seg=9).box('wood', .12, .03, .08, 0, -.12, .04, seg=9).box('wood', .12, .03, .08, 0, .05, .04, seg=9); [m.tube('skin', [(s * .3, -.1, .95), (s * .62, -.22, .9), (s * .68, -.36, 1.1)], [.03, .03, .025], 6, (.78, .58, .44)) for s in (-1, 1)]; out.append(m)
    m = Model('rokuro'); m.ball('skin', .13, 0, 0, 0, 14, (.88, .80, .76), sz=1.2); m.ball('vc', .15, 0, .05, .06, 12, HK, sz=1.05); m.ball('vc', .09, 0, .05, .24, 10, HK); m.tube('gloss', [(-.2, .05, .2), (.2, .05, .2)], .01, 5, (.9, .25, .2)); m.ball('gloss', .03, .2, .05, .2, 6, (.95, .6, .2)); [m.ball('vc', .022, s * .05, -.122, .02, 6, (.02, .01, .01), sz=.6) for s in (-1, 1)]; m.tube('vc', [(-.045, -.125, -.07), (0, -.135, -.085), (.045, -.125, -.07)], .012, 5, (.8, .08, .1)); [m.ball('vc', .02, s * .06, -.115, .07, 5, HK, sx=1.3, sz=.5) for s in (-1, 1)]; out.append(m)        # ろくろ首の 頭（首は ゲームで のばす）
    m = Model('kyoro'); m.lathe('skinwet', [(.5, -.55), (.52, 0), (.5, .55)], 9, tint=(.95, .85, .80)); out.append(m)                                 # 首の ふし
    m = Model('ichimatsu'); m.lathe('cloth', [(.13, 0), (.11, .16), (.085, .3), (.03, .36)], 10, tint=(.72, .12, .16), sy=.75); m.box('cloth', .2, .14, .06, 0, 0, .22, tint=(.9, .75, .3), seg=9); [m.box('cloth', .05, .09, .14, s * .11, -.02, .24, tint=(.72, .12, .16), seg=9) for s in (-1, 1)]; m.ball('gloss', .07, 0, 0, .42, 10, (.97, .93, .9), sz=1.1); m.ball('vc', .08, 0, .014, .44, 10, HK, sz=1.05); m.box('vc', .15, .05, .12, 0, .035, .4, tint=HK, seg=9); m.box('vc', .11, .03, .035, 0, -.052, .465, tint=HK, seg=9); [m.ball('gloss', .009, s * .025, -.068, .42, 5, (.05, .01, .01)) for s in (-1, 1)]; m.ball('vc', .007, 0, -.071, .39, 5, (.8, .1, .12)); out.append(m); return out
def obakeya():
    """お化け屋敷の外がわ（8×7m。入り口は -y）"""
    m = Model('obakeya'); D1, D2 = (.34, .29, .27), (.24, .20, .19); rr = np.random.default_rng(11); h = 3.5
    for x0, x1 in ((-4, -1.1), (1.1, 4)):
        n = round((x1 - x0) / .29); [m.box('boards', .27, .08, h - rr.uniform(0, .18), x0 + (i + .5) * (x1 - x0) / n, -3.5 + rr.uniform(-.03, .03), h / 2, rz=rr.uniform(-.02, .02), ry=rr.uniform(-.014, .014), tint=tuple(np.array(D1) * rr.uniform(.7, 1.3)), seg=2) for i in range(n)]
    for s in (-1, 1): [m.box('boards', .08, .3, h - rr.uniform(0, .2), s * 4, -3.35 + i * .29, h / 2, tint=tuple(np.array(D1) * rr.uniform(.7, 1.25)), seg=2, faces='xXZ') for i in range(24)]
    m.box('boards', 8, .08, h, 0, 3.5, h / 2, tint=D1, seg=2); [m.box('wood', .2, .2, 3.7, x, -3.62, 1.85, tint=D2) for x in (-4, -1.15, 1.15, 4)]; m.box('wood', 8.4, .22, .24, 0, -3.62, 2.75, tint=D2); m.box('vc', 2.2, .05, 2.6, 0, -2.6, 1.3, tint=(.015, .01, .015), seg=9)
    tiled_gable(m, 9.2, 8.6, 3.5, 1.9, mat='tin'); m.box('boards', 7.2, .1, 1.55, 0, -3.95, 3.75, rx=-.06, tint=(.16, .05, .05), seg=2); [m.box('wood', w, .14, t, x, -4.0, z, rx=-.06, tint=(.45, .34, .2), seg=3) for w, t, x, z in ((7.4, .1, 0, 4.53), (7.4, .1, 0, 2.98))]
    for x in np.linspace(-1.0, 1.0, 9): L = rr.uniform(1.0, 1.9); m.poly('cloth', [(x - .12, -3.55, 2.65), (x + .12, -3.55, 2.65), (x + .1, -3.6 + rr.uniform(-.1, .1), 2.65 - L), (x - .09, -3.6, 2.65 - L + rr.uniform(0, .2))], None, tuple(np.array((.5, .07, .07)) * rr.uniform(.6, 1.2)))
    for x in (-3.3, -2.2, 2.2, 3.3): m.lathe('glowbox', [(.12, 0), (.2, .07), (.24, .3), (.2, .52), (.12, .6)], 12, x, -4.05, 2.1, tint=(1, .32, .22)); [m.lathe('vc', [(.13, 0), (.13, .04), (0, .04)], 10, x, -4.05, z, tint=BK) for z in (2.07, 2.68)]
    for x, y, z, a in ((-2.6, -3.57, 1.6, .2), (2.8, -3.57, 1.3, -.3), (2.3, -3.57, 1.9, .1)): m.box('vc', .16, .015, .42, x, y, z, ry=a, tint=(.9, .86, .74), seg=9).box('vc', .07, .02, .3, x, y - .004, z, ry=a, tint=(.7, .1, .08), seg=9)
    [m.box('boards', 1.5, .05, .2, x, -3.6, z, ry=a, tint=(.4, .33, .28), seg=2) for x, z, a in ((-2.9, 2.2, .3), (-2.9, 2.25, -.35), (3.1, .8, .25))]; m.lathe('stone', [(.28, 0), (.2, .3), (.17, .9), (.3, 1.0), (.34, 1.15), (.1, 1.4), (0, 1.55)], 6, -1.9, -4.6, 0, tint=(.7, .74, .7)).lathe('stone', [(.28, 0), (.2, .3), (.17, .9), (.3, 1.0), (.34, 1.15), (.1, 1.4), (0, 1.55)], 6, 1.9, -4.6, 0, rx=.05, tint=(.7, .74, .7))
    m.box('wood', 1.0, .7, .9, 3.0, -4.7, .45, tint=(.5, .36, .24)).box('vc', .9, .02, .5, 3.0, -5.06, .5, tint=(.93, .9, .8), seg=9); return [m]
# ---------------- お化け屋敷の中（16×22m。入り口は手前 -y がわ の右、出口は奥の左） ----------------
OB = dict(w=16, d=22, h=3.2, solid=[], spot={})
def obakein():
    m = Model('room_obake'); rr = np.random.default_rng(4); W_, D_, H = OB['w'], OB['d'], OB['h']; C1, C2 = (.20, .17, .17), (.13, .11, .12)
    def wall(x0, y0, x1, y1, solid=True):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); m.push((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, a); n = max(1, round(L / .5))
        for i in range(n): x = -L / 2 + (i + .5) * L / n; t = tuple(np.array(C1) * rr.uniform(.7, 1.35)); m.box('boards', L / n - .01, .1, H, x, 0, H / 2, tint=t, seg=2, faces='yY')
        m.box('wood', L, .16, .14, 0, 0, .07, tint=C2, seg=3).box('wood', L, .16, .12, 0, 0, 2.1, tint=C2, seg=3); m.pop()
        if solid: OB['solid'].append([(x0 + x1) / 2, -(y0 + y1) / 2, abs(x1 - x0) + .2, abs(y1 - y0) + .2])
    m.quad('boards', (-W_ / 2, -D_ / 2, 0), (W_ / 2, -D_ / 2, 0), (W_ / 2, D_ / 2, 0), (-W_ / 2, D_ / 2, 0), (.24, .19, .17), 1.4); m.quad('boards', (-W_ / 2, D_ / 2, H), (W_ / 2, D_ / 2, H), (W_ / 2, -D_ / 2, H), (-W_ / 2, -D_ / 2, H), (.05, .045, .05), 3)
    w, d = W_ / 2, D_ / 2; [wall(*q, False) for q in ((-w, -d, w, -d), (w, -d, w, d), (w, d, -w, d), (-w, d, -w, -d))]
    # 右手前から入り、つづら折り：①井戸の間 ②人形の間 ③しょうじの廊下 ④墓場 → 左奥の出口
    wall(-w, -5.5, w - 3.2, -5.5); wall(-w + 3.2, 0, w, 0); wall(-w, 5.5, w - 3.2, 5.5); OB['door'] = [5.8, -D_ / 2]
    S = OB['spot']; Y = lambda k, x, y: S.__setitem__(k, [x, -y]); Y('start', 5.8, -9.8); Y('ido', -4.6, -9.2); Y('ningyo', 0, -.9); Y('shoji', 0, 5.0); Y('haka', 2, 8.6); Y('exit', -6.6, 9.9)
    m.lathe('stone', [(.95, 0), (1.0, .8), (.72, .82), (.7, .2), (0, .18)], 14, -4.6, -9.2, 0, tint=(.45, .5, .48)); OB['solid'].append([-4.6, 9.2, 2.0, 2.0]); [m.box('wood', .12, .12, 2.3, -4.6 + s * .95, -9.2, 1.15, tint=C2) for s in (-1, 1)]; m.box('wood', 2.2, .14, .14, -4.6, -9.2, 2.3, tint=C2); m.lathe('wood', [(.14, 0), (.18, .28), (.15, .27), (0, .05)], 10, -4.3, -9.2, 1.5, tint=(.5, .4, .3)); m.tube('straw', [(-4.3, -9.2, 1.78), (-4.5, -9.2, 2.25)], .015, 4)
    for z, dd in ((.35, .9), (.75, .6), (1.15, .3)): m.box('boards', 9, dd, .07, .2, -.35 - dd / 2, z, tint=(.5, .07, .07), seg=2); m.box('vc', 9, .03, .34, .2, -.35 - dd + .02, z - .2, tint=(.36, .04, .05), seg=3)     # 人形の ひな段
    OB['solid'].append([.2, .8, 9.1, 1.0]); S['dolls'] = [[-3.9 + i * .78, z + .035, .35 + q] for z, q in ((.35, .75), (.75, .45), (1.15, .15)) for i in range(11)]
    for i in range(7):                                            # しょうじ（廊下の奥がわ）
        x = -5.9 + i * 1.55; m.poly('shoji', [(x - .7, 5.38, .2), (x + .7, 5.38, .2), (x + .7, 5.38, 2.0), (x - .7, 5.38, 2.0)], None, (.62, .6, .55)); [m.box('wood', .05, .05, 1.9, x + a, 5.36, 1.1, tint=(.24, .17, .13), seg=3) for a in (-.72, 0, .72)]; [m.box('wood', 1.44, .04, .035, x, 5.36, z, tint=(.24, .17, .13), seg=3) for z in (.2, .65, 1.1, 1.55, 2.0)]
    for i, (x, y) in enumerate([(-3.5, 6.6), (-1.6, 6.5), (.3, 6.7), (2.2, 6.5), (4.1, 6.7), (-2.6, 10.2), (-.6, 10.3), (1.5, 10.2), (3.5, 10.3)]): g = rr.uniform(.45, .7); t = (g, g, g * 1.04); a = rr.uniform(-.08, .08); m.box('stone', .8, .8, .2, x, y, .1, tint=t).box('stone', .56, .56, .24, x, y, .32, tint=t).box('stone', .34, .34, .85, x, y, .86, ry=a, rx=a, tint=t); OB['solid'].append([x, -y, .8, .8])
    for x, y in ((7.3, -8), (1, -5.75), (-7.6, -2), (6, -.25), (7.6, 3), (-2, 5.25), (-7.6, 8), (4.5, 10.7)): m.lathe('glowbox', [(.07, 0), (.13, .05), (.16, .2), (.13, .35), (.07, .4)], 10, x, y, 2.2, tint=(1, .3, .2))
    for _ in range(46): x, y = rr.uniform(-w, w), rr.uniform(-d, d); L = rr.uniform(.3, 1.0); m.poly('cloth', [(x - .1, y, H), (x + .1, y, H), (x + .05, y + .05, H - L), (x - .06, y, H - L * .8)], None, (.13, .12, .12))
    m.poly('glow', [(-7.5, 10.9, 0), (-5.7, 10.9, 0), (-5.7, 10.9, 2.2), (-7.5, 10.9, 2.2)], None, [(.5, .7, .55)] * 2 + [(.85, 1, .85)] * 2); json.dump(OB, open(os.path.join(ROOT, 'assets', 'obake.json'), 'w'), separators=(',', ':'), default=float); return [m]
def senkyo():
    """村長選挙：演説台・ポスターの掲示板・マイク"""
    out = []; m = Model('enzetsu'); [m.box('boards', .62, .42, .32, x, 0, .16 + z * .33, tint=(.95, .7, .4), seg=9).box('vc', .4, .01, .12, x, -.215, .17 + z * .33, tint=(.95, .5, .1), seg=9) for x, z in ((-.33, 0), (.33, 0), (0, 1))]; m.box('wood', 1.6, .9, .1, 0, .1, .7, tint=(.7, .55, .4)); out.append(m)
    m = Model('mic'); m.cyl('gloss', .17, .03, 0, 0, .015, 14, tint=(.1, .1, .11)).cyl('chrome', .012, 1.2, 0, 0, .6, 8, tint=(.8, .8, .82)); m.push(0, 0, 1.22, .6, 0, 0).cyl('gloss', .022, .16, 0, 0, .06, 8, tint=(.12, .12, .13)).ball('chrome', .038, 0, 0, .16, 10, (.5, .5, .52)).pop(); out.append(m)
    m = Model('keijiban'); [m.box('wood', .1, .1, 2.1, x, .05, 1.05, tint=(.8, .66, .5), seg=3) for x in (-1.6, 1.6)]; m.box('boards', 3.4, .06, 1.35, 0, 0, 1.4, tint=(.95, .85, .7), seg=2); [m.box('vc', .012, .01, 1.3, x, -.035, 1.4, tint=(.3, .3, .3), seg=9) for x in (-.85, 0, .85)]; m.box('vc', 3.3, .012, .012, 0, -.035, 1.4, tint=(.3, .3, .3), seg=9); out.append(m); return out
G7 = dict(ryu=ryu, suika=suika, tanabata=tanabata, fish=fish, yokai=yokai, obakeya=obakeya, obakein=obakein, senkyo=senkyo)
NOAO7 = ('tama', 'hoshi', 'tanzaku', 'kasa_wing', 'suika', 'suikaface', 'bocy')
if __name__ == '__main__':
    reset(); only = sys.argv[1:]; ms = [m for k, f in G7.items() if not only or k in only for m in f()]
    for m in ms: m.finish(ao=0 if m.name in NOAO7 else .85, dist=3.0 if m.name in ('suikao', 'suikao_jaw', 'mega', 'ryu_head', 'room_obake', 'obakeya') else .8, ground=m.name in ('obakeya', 'keijiban', 'enzetsu'))
    if not only: export(os.path.join(ROOT, 'assets', 'models7.glb')); sys.exit()
    s = bpy.context.scene; sun(3.2, (.8, .25, .5), .05); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .85, 1); ims = []
    for mt in bpy.data.materials:
        mt.use_nodes = True; n = mt.node_tree; b = n.nodes['Principled BSDF']; a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; n.links.new(a.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .4
        if mt.name == 'glow': n.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.2
    obs = [bpy.data.objects[m.name] for m in ms]
    for o in obs: o.hide_render = True
    for o in obs:
        o.hide_render = False; bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; c = sum(bb, Vector()) / 8; L = max((b - c).length for b in bb); T = [o2 for o2 in bpy.data.objects if 0]
        d = Vector((.55, -1, .45)).normalized(); camera(c + d * L * 4, d.to_track_quat('Z', 'Y').to_euler(), L * 2.1); ims.append((np.clip(shoot(360, 330, 20), 0, 1) * 255).astype(np.uint8)[..., :3]); o.hide_render = True
    while len(ims) % 4: ims.append(np.full_like(ims[0], 200))
    Image.fromarray(np.vstack([np.hstack(ims[i:i + 4]) for i in range(0, len(ims), 4)])).save(os.environ.get('PV', '/tmp/pv7.png'))
