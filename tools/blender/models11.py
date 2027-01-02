"""町はずれの 肝だめしの 場所（廃屋・電話ボックス・井戸・地蔵・枯れ木と ブランコ・入口の 柱・卒塔婆・てまり） → assets/models11.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models4 import *
OLD, OLD2, MOSS = (.40, .36, .33), (.27, .24, .23), (.66, .76, .58)
tone = lambda c, k: tuple(np.array(c) * k)

def haioku():
    """くずれかけた 空き家。幅 8.4・奥行 6。正面(-y)の 左は 縁側と やぶれた しょうじ、右は まっ暗な 入口"""
    m = Model('haioku'); rr = np.random.default_rng(4); w, d, h = 8.4, 6.0, 2.75; y0 = -d / 2
    for x in np.linspace(-w / 2, w / 2, 6):
        for y in (y0, d / 2): m.box('stone', .34, .34, .3, x, y, .14, tint=(.62, .66, .58), seg=9)
    m.box('boards', w, d, .1, 0, 0, .38, tint=OLD2, seg=2)
    # かべ：板が ところどころ ぬけ落ちて、中が 黒い
    m.box('vc', w - .3, d - .5, h - .1, 0, .2, .4 + h / 2, tint=(.012, .011, .014), seg=9, k=0)
    def planks(x0, x1, y, out, n, miss, z0=.38, z1=.38 + h):
        for i in range(n):
            if i in miss: continue
            x = x0 + (i + .5) * (x1 - x0) / n; cutz = z0 + (rr.uniform(.3, 1.3) if rr.random() < .16 else 0); m.box('boards', (x1 - x0) / n - .025, .05, z1 - cutz, x, y + rr.uniform(-.02, .02), (z1 + cutz) / 2, ry=rr.uniform(-.018, .018), tint=tone(OLD, rr.uniform(.65, 1.25)), seg=2)
    planks(2.9, w / 2, y0, -1, 5, (3,)); planks(-w / 2, -3.9, y0, -1, 1, ()); planks(-w / 2, w / 2, d / 2, 1, 26, (4, 5, 15, 21))
    for s in (-1, 1):
        face(m, s * w / 2, 0, s * PI / 2); planks(-d / 2, d / 2, 0, -1, 19, (3, 11, 12) if s > 0 else (6, 14)); m.pop()
    for x in (-w / 2, -3.9, -1.55, .8, 1.15, 2.85, w / 2): m.box('wood', .16, .16, h + .5, x, y0 - .03, .38 + h / 2, ry=rr.uniform(-.02, .02), tint=OLD2, seg=9)
    m.box('wood', w + .3, .18, .2, 0, y0 - .05, .38 + 2.1, ry=.012, tint=OLD2, seg=9); m.box('plaster', w, .06, .55, 0, y0, .38 + 2.45, tint=(.60, .58, .52), seg=3)
    # しょうじ 4まい：やぶれ穴だらけ。1まいは はずれて かたむく
    for i in range(4):
        cx = -3.9 + .59 + i * 1.175; m.push(cx, y0 + .06 - (.34 if i == 3 else 0), .44, -.16 if i == 3 else 0, .05 if i == 3 else 0, 0); W, H = 1.1, 1.98
        for c in range(4):
            for r in range(7):
                x0, z0 = -W / 2 + c * W / 4, r * H / 7; q = rr.random()
                if q < .30 or r == 0: continue
                P = [(x0, 0, z0), (x0 + W / 4, 0, z0), (x0 + W / 4, 0, z0 + H / 7), (x0, 0, z0 + H / 7)]; T = tone((.64, .58, .44), rr.uniform(.7, 1.1))
                if q < .5: P = [P[0], P[1], P[2]] if rr.random() < .5 else [P[0], P[2], P[3]]
                m.poly('cloth', P, None, T)
        for c in range(5): m.box('wood', .03 if 0 < c < 4 else .06, .04, H, -W / 2 + c * W / 4, 0, H / 2, tint=OLD2, seg=9, faces='xXyY')
        for r in range(8): m.box('wood', W, .035, .03 if 0 < r < 7 else .06, 0, 0, r * H / 7, tint=OLD2, seg=9, faces='zZyY')
        m.box('boards', W, .03, H / 7, 0, 0, H / 14, tint=OLD, seg=2); m.pop()
    # 縁側：板が おちて いる
    for i in range(9):
        if i in (3, 6): continue
        m.box('boards', .5, 1.0, .05, -3.85 + i * .54, y0 - .55, .42 + rr.uniform(-.02, .01), rx=rr.uniform(-.02, .02) + (.22 if i == 7 else 0), tint=tone(OLD, rr.uniform(.8, 1.3)), seg=2)
    for x in (-3.9, -1.5, .7): m.box('wood', .12, .12, 2.3, x, y0 - 1.02, 1.3, ry=rr.uniform(-.05, .05), tint=OLD2, seg=9)
    m.box('wood', 5.2, .12, .14, -1.5, y0 - 1.02, 2.5, ry=-.025, tint=OLD2, seg=9); m.push(-1.5, y0 - .62, 2.62, .24, -.02); m.quad('tin', (-2.9, -.95, 0), (2.9, -.95, 0), (2.9, .75, 0), (-2.9, .75, 0), (.62, .50, .44), 2).quad('tin', (2.9, -.95, -.03), (-2.9, -.95, -.03), (-2.9, .75, -.03), (2.9, .75, -.03), (.3, .25, .22), 2); m.pop()
    # 屋根：まん中が しずんだ 瓦。1か所 ぬけて、骨が 見える
    N, M = 14, 7; rise, e = 1.75, .75; zr = lambda u: -.34 * math.exp(-((u - .15) / .42) ** 2) - .05 * math.sin(u * 7)
    for s in (-1, 1):
        for i in range(N):
            for j in range(M):
                u0, u1, v0, v1 = -1 + 2 * i / N, -1 + 2 * (i + 1) / N, j / M, (j + 1) / M
                if s < 0 and i in (9, 10) and j in (3, 4) or s < 0 and i == 10 and j == 2: continue
                p = lambda u, v: (u * (w / 2 + .6), s * (d / 2 + e) * (1 - v), .38 + h + .12 + rise * v ** 1.12 + zr(u) * v - .05 * (1 - v) * math.sin(u * 5)); q = [p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)]; g = rr.uniform(.62, 1.0); uv = [(a[0] * .5, a[1] * .5) for a in q]
                t = tone((.82, .86, .78) if rr.random() < .7 else MOSS, g); m.poly('kawara', q if s < 0 else q[::-1], uv if s < 0 else uv[::-1], t); m.poly('boards', [(a[0], a[1], a[2] - .1) for a in (q[::-1] if s < 0 else q)], None, OLD2)
        for x in np.linspace(-w / 2 - .6, w / 2 + .6, 2): m.poly('boards', [(x, s * (d / 2 + e), .38 + h + .02), (x, s * (d / 2 + e), .38 + h + .14), (x, 0, .38 + h + .12 + rise + zr(x / (w / 2 + .6))), (x, 0, .38 + h + rise + zr(x / (w / 2 + .6)) - .05)][::(1 if s * x > 0 else -1)], None, OLD2)
    for i in range(18): u = -1 + (i + .5) * 2 / 18; m.cyl('kawara', .14, .56, u * (w / 2 + .6), 0, .38 + h + .2 + rise + zr(u), 8, ry=PI / 2 + rr.uniform(-.05, .05), tint=tone((.8, .84, .78), rr.uniform(.7, 1.05)))
    for s in (-1, 1): x = s * w / 2; m.poly('plaster', [(x, -d / 2, .38 + h), (x, d / 2, .38 + h), (x, 0, .38 + h + rise - .1)][::s], None, (.55, .52, .46))
    for i in range(3): m.box('wood', .1, .1, 1.9, 2.1 + i * .42, -1.9, 3.75, rx=-1.03, tint=OLD2, seg=9)
    # つた・おちた 瓦・たおれた たんす
    for i in range(16):
        x = rr.uniform(-w / 2 - .4, w / 2 + .4); z = .38 + h + .05; L = rr.uniform(.5, 1.7); m.tube('vc', [(x, y0 - .74, z), (x + .05, y0 - .8, z - L * .5), (x - .04, y0 - .76, z - L)], [.014, .01, .004], 4, (.20, .26, .13))
        for k in range(7): a = k / 7; m.poly('vc', [(x - .07, y0 - .82 + .02 * (k % 2), z - L * a), (x + .07, y0 - .8, z - L * a - .02), (x, y0 - .84, z - L * a - .14)], None, tone((.30, .42, .18), rr.uniform(.7, 1.2)))
    for i in range(12): m.box('kawara', .26, .28, .035, 2.6 + rr.uniform(-1.4, 1.4), y0 - 1.2 + rr.uniform(-.5, .5), .04, rz=rr.uniform(0, 3), rx=rr.uniform(-.2, .2), tint=tone((.8, .84, .78), rr.uniform(.6, 1)), seg=9)
    # 入口の お札・紙の はずれた ちょうちん
    for x, z, a in ((1.05, 1.9, .1), (2.95, 1.6, -.2), (2.9, 2.15, .06)): m.box('vc', .13, .012, .38, x, y0 - .13, z, ry=a, tint=(.78, .72, .56), seg=9).box('vc', .05, .014, .26, x, y0 - .134, z, ry=a, tint=(.42, .08, .07), seg=9)
    m.tube('vc', [(2.0, y0 - .55, 2.75), (2.02, y0 - .56, 2.45)], .008, 4, (.1, .1, .1)); m.lathe('cloth', [(.09, 0), (.16, .08), (.19, .25), (.15, .42), (.08, .48)], 10, 2.02, y0 - .56, 1.97, .12, .1, tint=(.52, .42, .32)); return m

def denwa():
    """むかしの 電話ボックス（クリーム色に 赤い 屋根）。とびらは -y"""
    m = Model('denwa'); C, w, h = (.80, .76, .62), .92, 2.12; rr = np.random.default_rng(2)
    m.box('concrete', 1.2, 1.2, .14, 0, 0, .07, seg=3)
    for x in (-1, 1):
        for y in (-1, 1): m.box('gloss', .09, .09, h, x * w / 2, y * w / 2, .14 + h / 2, tint=tone(C, .92), seg=9)
    for a in range(4):
        m.push(0, 0, 0, 0, 0, a * PI / 2); y = -w / 2
        m.box('gloss', w, .05, .42, 0, y, .35, tint=C, seg=9); [m.box('gloss', w, .05, .05, 0, y, z, tint=C, seg=9) for z in (.58, 1.07, 1.56, 2.03)]; m.box('gloss', .04, .05, 1.5, 0, y, 1.3, tint=C, seg=9)
        for i in range(2):
            for j in range(3):
                x0, z0 = -w / 2 + .04 + i * w / 2, .6 + j * .49
                if a == 0 and (i, j) == (1, 0): continue
                m.poly('glass2', [(x0, y, z0), (x0 + w / 2 - .06, y, z0), (x0 + w / 2 - .06, y, z0 + .46), (x0, y, z0 + .46)], None, (.72, .78, .74))
        m.box('vc', .5, .012, .11, 0, y - .034, 2.14, tint=(.9, .88, .78), seg=9); [m.box('vc', .035, .014, .055, -.18 + i * .09, y - .036, 2.14, tint=(.12, .12, .14), seg=9) for i in range(5)]; m.pop()
    m.lathe('gloss', [(.74, 2.24), (.74, 2.3), (.66, 2.42), (.42, 2.56), (.12, 2.62), (.1, 2.7), (0, 2.72)], 20, tint=(.50, .10, .08)); m.box('gloss', w + .12, w + .12, .1, 0, 0, 2.24, tint=C, seg=9)
    m.box('boards', .7, .34, .04, 0, .24, .98, tint=(.4, .33, .28), seg=3); G = (.16, .40, .30); m.box('gloss', .34, .26, .3, .02, .26, 1.16, tint=G, seg=9).box('gloss', .32, .12, .1, .02, .2, 1.36, rx=.5, tint=G, seg=9); m.cyl('gloss', .1, .02, .05, .12, 1.18, 14, rx=PI / 2, tint=(.85, .85, .8)); [m.cyl('vc', .014, .03, .05 + math.sin(k * .6) * .07, .115, 1.18 + math.cos(k * .6) * .07, 6, rx=PI / 2, tint=(.1, .1, .1)) for k in range(10)]
    m.tube('gloss', [(-.2, .16, 1.3), (-.23, .14, 1.2), (-.2, .16, 1.08)], [.04, .022, .04], 8, (.10, .26, .2)); m.tube('vc', [(-.2, .16, 1.07), (-.25, .1, .9), (-.1, .12, .86), (-.05, .2, 1.02)], .008, 5, (.1, .1, .1)); m.box('vc', .22, .2, .05, .28, .2, 1.02, tint=(.75, .68, .3), seg=9)
    for _ in range(26): a = rr.uniform(0, 6.28); z = rr.uniform(.16, .5); k = rr.integers(4); m.push(0, 0, 0, 0, 0, k * PI / 2); m.ball('vc', rr.uniform(.02, .06), rr.uniform(-.42, .42), -w / 2 - .02, z * .8 + .05, 5, tone((.34, .24, .16), rr.uniform(.8, 1.3)), sy=.2); m.pop()
    return m
def ido():
    """ふるい 井戸。板の ふたが 半分 あいて いる"""
    m = Model('ido'); rr = np.random.default_rng(6); R0 = .78
    for j in range(4):
        n = 12
        for i in range(n): a = (i + .5 * (j % 2)) * 2 * PI / n; m.box('stone', .40, .3, .24, math.cos(a) * R0, math.sin(a) * R0, .11 + j * .235, rz=a + PI / 2, ry=rr.uniform(-.03, .03), tint=tone(MOSS if rr.random() < .4 else (.74, .76, .70), rr.uniform(.7, 1.05)), seg=2)
    m.lathe('vc', [(.63, .9), (.62, .1), (0, .1)], 16, tint=(.01, .012, .014)); [m.box('wood', .13, .13, 2.5, s * 1.05, 0, 1.25, ry=s * .03, tint=OLD2, seg=9) for s in (-1, 1)]; m.cyl('wood', .06, 2.2, 0, 0, 2.1, 8, ry=PI / 2, tint=OLD)
    for s in (-1, 1): m.push(0, 0, 2.62, s * .55); m.box('boards', 2.7, 1.0, .05, 0, s * -.0 + (-.48 if s > 0 else .48), 0, tint=OLD, seg=2); m.pop()
    m.cyl('wood', .17, .1, .0, 0, 2.1, 12, ry=PI / 2, tint=OLD2); m.tube('straw', [(0, -.16, 2.1), (0, -.17, 1.5), (.02, -.16, 1.12)], .016, 5, (.55, .48, .36)); m.lathe('boards', [(.13, 0), (.16, .26), (.15, .26), (.12, .03), (0, .03)], 10, .02, -.16, .84, .1, .12, tint=OLD); m.tube('vc', [(-.13, -.16, 1.09), (.02, -.16, 1.24), (.17, -.16, 1.11)], .01, 4, (.2, .18, .16))
    for i in range(3): m.box('boards', .26, 1.5, .04, .25 + i * .28, .05 + rr.uniform(-.1, .1), 1.05 + i * .002, rz=rr.uniform(-.08, .08), tint=tone(OLD, rr.uniform(.8, 1.3)), seg=2)
    return m
def jizo1():
    """お地蔵さん 1体（高さ 1m あまり）"""
    m = Model('jizo1'); m.box('stone', .6, .55, .24, 0, 0, .12, tint=MOSS); m.push(0, 0, .24)
    m.lathe('stone', [(.26, 0), (.25, .1), (.22, .4), (.24, .62), (.18, .74), (.08, .8), (0, .8)], 14, sy=.8, tint=(.86, .9, .82)).ball('stone', .168, 0, -.01, .95, 14, (.92, .95, .9), sz=1.18); m.ball('stone', .07, 0, -.2, .5, 8, (.9, .92, .86))
    [m.tube('vc', [(s * .1, -.152, .975), (s * .065, -.168, .965), (s * .03, -.166, .975)], .007, 4, (.22, .23, .22)) for s in (-1, 1)]; m.tube('vc', [(-.03, -.165, .885), (0, -.17, .88), (.03, -.165, .885)], .006, 4, (.3, .24, .23)); m.ball('stone', .024, 0, -.17, .93, 6, (.8, .84, .78))
    m.lathe('cloth', [(.285, .40), (.262, .56), (.205, .73), (.1, .79)], 14, 0, -.015, 0, tint=(.52, .10, .10), sy=.88); m.pop(); return m
def kareki():
    """枯れ木。よこ枝(+x がわ・高さ 3.5)に ブランコを つるす"""
    m = Model('kareki'); rr = np.random.default_rng(9); B = (.62, .58, .56)
    m.tube('bark', [(0, 0, -.2), (.05, .02, 1.0), (-.06, .05, 2.3), (.08, .02, 3.5), (.0, -.05, 4.8), (.2, .0, 6.0), (.15, .1, 7.2)], [.42, .30, .26, .22, .16, .10, .03], 10, B); [m.tube('bark', [(0, 0, .35), (math.cos(a) * .5, math.sin(a) * .5, .08), (math.cos(a) * 1.0, math.sin(a) * 1.0, -.1)], [.2, .13, .04], 7, B) for a in np.arange(5) * 1.26]
    m.tube('bark', [(.05, .02, 3.3), (1.0, .05, 3.62), (2.0, 0, 3.55), (3.0, .1, 3.9), (3.6, .1, 4.5)], [.16, .13, .11, .06, .015], 8, B)
    def grow(p, dv, L, r, k):
        q = [np.array(p)]; v = np.array(dv, float)
        for _ in range(3): v = v + rr.normal(0, .28, 3); v /= np.linalg.norm(v); q.append(q[-1] + v * L / 3)
        m.tube('bark', [tuple(a) for a in q], [r, r * .75, r * .5, r * .18 if k else .006], 6 if r > .05 else 4, B)
        if k: [grow(q[i], v * .6 + rr.normal(0, .6, 3), L * rr.uniform(.45, .7), r * .5, k - 1) for i in (1, 2, 3)]
    for z, a, L in ((2.6, 2.6, 2.0), (3.9, 4.2, 2.2), (4.3, 1.2, 2.0), (5.0, 3.1, 1.9), (5.6, 5.4, 1.6), (6.0, .6, 1.4)): grow((0, 0, z), (math.cos(a), math.sin(a), .55), L, .11, 2)
    grow((2.9, .1, 3.85), (.5, -.5, .6), 1.2, .05, 1); return m
def kburanko():
    """木の 枝に つるした ブランコ（つり元が 原点。下へ 2.95）"""
    m = Model('kburanko'); [m.tube('straw', [(s * .24, 0, 0), (s * .24, 0, -2.95)], .016, 5, (.5, .42, .3)) for s in (-1, 1)]; m.box('boards', .62, .24, .045, 0, 0, -2.96, tint=OLD, seg=2); [m.ball('straw', .035, s * .24, 0, -2.99, 6, (.5, .42, .3)) for s in (-1, 1)]; return m
def haimon():
    """入口：かたむいた 2本の 柱と、たるんだ 縄・お札"""
    m = Model('haimon'); rr = np.random.default_rng(3); [m.box('wood', .2, .2, 2.9, s * 1.7, 0, 1.35, ry=s * .05 + .03, tint=OLD2, seg=9).box('stone', .5, .5, .2, s * 1.7, 0, .08, tint=MOSS, seg=9) for s in (-1, 1)]
    P = [(-1.66 + 3.4 * t, -.03, 2.32 - .62 * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, 15)]; m.tube('straw', P, [.035 + .03 * math.sin(i / 14 * PI) for i in range(15)], 7, (.52, .46, .34))
    for i in (2, 5, 7, 9, 12): x, y, z = P[i]; L = rr.uniform(.3, .5); [m.poly('cloth', [(x - .05 + j * .05 * s, y - .05, z - .05 - j * L / 3), (x + .07 + j * .05 * s, y - .05, z - .05 - j * L / 3), (x + .09 + j * .05 * s, y - .05, z - .05 - (j + 1) * L / 3), (x - .03 + j * .05 * s, y - .05, z - .05 - (j + 1) * L / 3)], None, (.78, .76, .68)) for s in (1,) for j in range(3)]
    return m
def sotoba():
    """かたむいた 墓石と 卒塔婆"""
    m = Model('sotoba'); rr = np.random.default_rng(8)
    for x, y, a, h in ((-.9, 0, .1, .8), (.2, .2, -.16, .95), (1.2, -.1, .07, .7)): m.push(x, y, 0, 0, a, rr.uniform(-.3, .3)); m.box('stone', .66, .6, .2, 0, 0, .08, tint=MOSS).box('stone', .46, .42, .2, 0, 0, .27, tint=(.7, .74, .68)).box('stone', .3, .28, h, 0, 0, .36 + h / 2, tint=tone((.78, .82, .76), rr.uniform(.8, 1)), seg=1); m.pop()
    for i in range(6): x = -1.3 + i * .5; z = rr.uniform(1.3, 1.9); m.push(x, .62 + rr.uniform(-.1, .1), 0, rr.uniform(-.1, .1), rr.uniform(-.16, .16)); m.box('boards', .11, .02, z, 0, 0, z / 2, tint=tone((.66, .58, .48), rr.uniform(.7, 1.1)), seg=3); m.poly('boards', [(-.055, -.011, z), (.055, -.011, z), (0, -.011, z + .1)], None, (.6, .54, .45)); [m.box('vc', rr.uniform(.03, .07), .006, .05, rr.uniform(-.01, .01), -.013, z - .25 - k * .13, tint=(.10, .09, .10), seg=9) for k in range(6)]; m.pop()
    return m
def temari():
    m = Model('temari'); R0 = .13; cs = [(.62, .12, .14), (.82, .72, .36), (.18, .28, .42), (.80, .78, .72)]
    V = lambda i, j: (math.sin(PI * i / 14) * math.cos(2 * PI * j / 24) * R0, math.sin(PI * i / 14) * math.sin(2 * PI * j / 24) * R0, math.cos(PI * i / 14) * R0 + R0)
    for i in range(14):
        for j in range(24): q = [V(i + 1, j), V(i + 1, j + 1), V(i, j + 1), V(i, j)]; c = cs[(abs((j % 6) - 3) + i) % 4 if 3 <= i <= 10 else (j // 3) % 4]; q = q[:3] if i == 0 else (q if i < 13 else [q[0], q[2], q[3]]); m.poly('cloth', q, None, c)
    return m
def kimos(): return [haioku(), denwa(), ido(), jizo1(), kareki(), kburanko(), haimon(), sotoba(), temari()]
if __name__ == '__main__': build(dict(kimos=kimos), 'models11.glb', ('kburanko', 'temari'))
