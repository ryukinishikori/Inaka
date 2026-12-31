"""テクスチャ作り。`python textures.py 名前…` で一部だけ作り直せる"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
R = np.random.default_rng(7)
def wrap(P, T, m):                       # 端をまたぐ物を反対側にも置く
    x, y = P; return [(x + i * T, y + j * T) for i in (-1, 0, 1) for j in (-1, 0, 1) if -m < x + i * T < T + m and -m < y + j * T < T + m]
def tile_cam(T): camera((T / 2, T / 2, 20), (0, 0, 0), T)
def pair(name, n, q=82, exp=0, samples=64):
    save(name, shoot(n, n, samples, exposure=exp)[..., :3], q); save(name + '_n', shoot(n, n, normal=True)[..., :3], q)
def flat(T, col): return mesh('g', [(-T, -T, 0), (2 * T, -T, 0), (2 * T, 2 * T, 0), (-T, 2 * T, 0)], [(0, 1, 2, 3)], np.tile(hexc(col), (4, 1)))
def pick(cols, k=.06): return np.clip(hexc(cols[R.integers(len(cols))]) + R.normal(0, k) * np.array([1, 1, .6]), 0, 1)
def put(name, col, h, k, q=82): save(name, col, q); save(name + '_n', hnormal(h, k), q)

def grass():
    reset(); T = 2.0; flat(T, 0x5a5230); b = Bag(); sun(1.2, (.5, .4, 0))
    G = [0x5f7a30, 0x6f8a38, 0x4f6c2a, 0x7d9544, 0x8f9a52, 0x56752f]
    for _ in range(6500):
        a = R.uniform(0, 6.28); L = R.uniform(.05, .15); c = pick(G, .035)
        if R.random() < .06: c = pick([0xa89c60, 0xb5a86e])
        for x, y in wrap(R.uniform(0, T, 2), T, .2): b.blade((x, y, 0), (np.cos(a), np.sin(a), 0), (0, 0, 1), L, R.uniform(.005, .011), c * .6, R.uniform(.6, 1.5), 3, c)
    for _ in range(140):                 # クローバーやオオバコ
        p = R.uniform(0, T, 2); s = R.uniform(.018, .04); c = pick([0x5c8a3a, 0x4c7a34, 0x6d9446], .03)
        for x, y in wrap(p, T, .2):
            for k in range(R.integers(3, 6)): a = k * 2.1 + p[0] * 9; b.leaf((x, y, .05), (np.cos(a), np.sin(a), .15), (0, 0, 1), s * 1.3, s, c)
    b.obj(); tile_cam(T); pair('grass', 1024, 80, .35)
def forest():
    reset(); T = 2.0; flat(T, 0x3a2c1c); b = Bag(); sun(1, (.5, .4, 0))
    for _ in range(3800):
        a, t = R.uniform(0, 6.28), R.normal(0, .35, 2); c = pick([0x6b4a2a, 0x7d5a34, 0x5a3f26, 0x8a6a40, 0x4c3822, 0x94774a], .03); L = R.uniform(.04, .09); z = R.uniform(0, .03)
        for x, y in wrap(R.uniform(0, T, 2), T, .15): b.leaf((x, y, z), (np.cos(a), np.sin(a), t[0] * .5), (t[0], t[1], 1), L, L * .5, c, .1, .1)
    for _ in range(500):
        a = R.uniform(0, 6.28); c = pick([0x4f6c2a, 0x5f7a38, 0x46632c], .03); L = R.uniform(.06, .14)
        for x, y in wrap(R.uniform(0, T, 2), T, .2): b.blade((x, y, .02), (np.cos(a), np.sin(a), 0), (0, 0, 1), L, .01, c * .6, 1.2, 3, c)
    b.obj(); tile_cam(T); pair('forest', 512, 80, .3)
def ico(sub=1):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    v = np.array([q.co[:] for q in bm.verts]); f = [[q.index for q in p.verts] for p in bm.faces]; bm.free(); return v, f
def gravel():
    reset(); T = 1.5; flat(T, 0x6b6250); b = Bag(); V, F = ico(2); sun(1.3, (.5, .4, 0))
    for _ in range(1500):
        s = R.uniform(.012, .045) * (1.6 if R.random() < .05 else 1); sc = np.array([1, R.uniform(.6, 1), R.uniform(.4, .7)]) * s; a = R.uniform(0, 6.28); c = pick([0x9a958a, 0x87817a, 0xaaa294, 0x757068, 0xb0a58c, 0x8f8574], .03)
        v = V * (1 + .16 * np.sin(V @ R.normal(0, 3, 3))[:, None]) * sc; v = v @ np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])
        for x, y in wrap(R.uniform(0, T, 2), T, .1): b.add(v + (x, y, s * .15), F, c)
    b.obj(smooth=True); tile_cam(T); pair('gravel', 512, 80, .25)
def dirt():
    n = 1024; h = fbm(n, 2.4, 1); f = fbm(n, 1.2, 2, lo=20); c = ramp(h * .7 + f * .3, (.2, 0x7d6a4a), (.45, 0x98835f), (.65, 0xab966f), (.9, 0xbdaa84))
    peb = np.clip((fbm(n, .9, 5, lo=50) - .74) * 9, 0, 1); c = mixc(c, ramp(f, (.2, 0x8a8478), (.8, 0xb8b0a0)), peb); put('dirt', c, h * .6 + f * .12 + peb * .06, 22)
def asphalt():
    n = 512; a = fbm(n, .5, 3, lo=60); h = fbm(n, 2.3, 4); c = ramp(a * .8 + h * .2, (.2, 0x57554f), (.5, 0x716e68), (.7, 0x85817a), (.9, 0xa09b92)); put('asphalt', c, a, 2.4)
def plaster():
    n = 512; h = fbm(n, 2.5, 8); s = fbm(n, 2.0, 9, .25, 3); f = fbm(n, 1, 10, lo=30); c = ramp(h * .6 + f * .15 + .12, (.2, 0xb9aa8a), (.5, 0xd8ccb0), (.8, 0xe6dcc6)); c *= (.86 + .2 * s)[..., None]; put('plaster', c, h * .5 + f * .2, 7)
def wood(name, cols, planks, seed, gap=.02, rough=1.0):
    """縦方向(v)に木目。planks枚の板"""
    n = 1024 if name == 'boards' else 512; u = np.arange(n) / n; X, Y = np.meshgrid(u, u); r = np.random.default_rng(seed); c = np.zeros((n, n, 3)); H = np.zeros((n, n))
    g = fbm(n, 1.6, seed, 1, 14); g2 = fbm(n, 1.2, seed + 1, 1, 40, lo=12); warp = fbm(n, 2.6, seed + 2, 1, 3)
    for i in range(planks):
        m = (X * planks).astype(int) == i; sh, k = r.integers(n), r.uniform(.85, 1.12); G, G2, Wp = (np.roll(q, sh, 0) for q in (g, g2, warp))
        ring = .5 + .5 * np.sin((X * planks % 1 * 5 + Wp * 9 + r.uniform(0, 9)) * 2 * np.pi * .8); t = .38 * G + .34 * G2 + .2 * ring + .02
        c[m] = (ramp(t, *cols) * k)[m]; H[m] = (t * .5)[m]
        e = np.abs((X * planks % 1) - .5) * 2; seam = np.clip((e - (1 - gap * planks / 2)) / (gap * planks / 2), 0, 1) if planks > 1 else 0 * e; c[m] *= (1 - .75 * seam[m])[:, None]; H[m] -= seam[m] * .6
    put(name, np.clip(c, 0, 1), H, 5 * rough)
def wood_dark(): wood('wood', [(.15, 0x3a2a1e), (.45, 0x5a4330), (.7, 0x735840), (.95, 0x8d7054)], 1, 20)
def boards(): wood('boards', [(.15, 0x40352a), (.45, 0x635443), (.7, 0x7c6b57), (.95, 0x9a8a74)], 6, 30, .018)
def thatch():
    reset(); T = 2.0; flat(T, 0x4a3c26); b = Bag(); sun(1.5, (-.9, .2, 0))
    for _ in range(9000):
        x0, y0 = R.uniform(0, T, 2); c = pick([0x8f7a52, 0x7c6843, 0xa08a5e, 0x6d5b3c, 0x857756, 0x5e5038], .035); L = R.uniform(.25, .5); z = ((y0 / T * 4) % 1) * .06
        for x, y in wrap((x0, y0), T, .55): b.blade((x, y, z), (R.normal(0, .08), 0, 1), (R.normal(0, .06), -1, 0), L, R.uniform(.008, .016), c * .85, .06, 2, c * 1.1, side=(1, 0, 0))
    b.obj(); tile_cam(T); im = shoot(1024, 1024, 64, exposure=.3)[..., :3]; m = np.clip((fbm(1024, 2.4, 3) - .55) * 3, 0, .55); im = mixc(im, im * hexc(0x8f9a60) * 1.5, m)
    save('thatch', im); save('thatch_n', shoot(1024, 1024, normal=True)[..., :3])
def kawara():
    """桟瓦。横6枚×縦8枚 = 1.8m四方"""
    reset(); T = 1.8; b = Bag(); nx, ny = 6, 8; w, h = T / nx, T / ny; sun(1.4, (.7, -.5, 0), .6); u = np.linspace(0, 1, 13)
    prof = np.where(u < .68, -.035 * np.sin(u / .68 * np.pi), .05 * np.sin((u - .68) / .32 * np.pi))
    for i in range(-1, nx + 1):
        for j in range(-1, ny + 1):
            r = np.random.default_rng((i % nx) * 31 + (j % ny) * 7 + 1); c = hexc([0x5c6269, 0x666c72, 0x54595f, 0x6f7376, 0x606468][r.integers(5)]) + r.normal(0, .015); v = []
            for t, z in ((-.06, 0), (0, .035), (.5, .02), (1.1, 0)): v += [((i + q) * w, (j + t) * h, z + p + r.normal(0, .001)) for q, p in zip(u, prof)]
            m = 13; b.add(v, [(a * m + k, a * m + k + 1, (a + 1) * m + k + 1, (a + 1) * m + k) for a in range(3) for k in range(12)], c)
    b.obj(); tile_cam(T); im = shoot(1024, 1024, 96, exposure=.15)[..., :3]; d = fbm(1024, 2.1, 6); im = im * (.75 + .5 * d)[..., None]; im = mixc(im, hexc(0x7d8060) * np.ones_like(im), np.clip((fbm(1024, 1.8, 11) - .66) * 3, 0, .5))
    save('kawara', im); save('kawara_n', shoot(1024, 1024, normal=True)[..., :3])
def stone():
    n = 512; h = fbm(n, 2.0, 40); f = fbm(n, .7, 41, lo=30); c = ramp(h * .5 + f * .5, (.2, 0x6f6d66), (.5, 0x8f8c83), (.8, 0xa9a598)); moss = np.clip((fbm(n, 2.3, 42) - .56) * 4, 0, .75); c = mixc(c, ramp(f, (.2, 0x4e5a34), (.8, 0x7a8552)), moss); put('stone', c, h * .7 + f * .12, 9)
def masonry():
    """野面積みの石垣（ボロノイ）"""
    n = 512; r = np.random.default_rng(5); g = 7; P = np.array([((i + r.uniform(.12, .88)) / g, (j + r.uniform(.12, .88)) / g) for i in range(g) for j in range(g)]); u = (np.arange(n) + .5) / n; X, Y = np.meshgrid(u, u); w = (fbm(n, 2.6, 6) - .5) * .06; D = []
    for p in P: dx = np.abs((X + w - p[0] + .5) % 1 - .5); dy = np.abs((Y + w - p[1] + .5) % 1 - .5) * 1.25; D.append(np.hypot(dx, dy))
    D = np.array(D); I = D.argmin(0); S = np.sort(D, 0); e = S[1] - S[0]; dome = np.clip(e / .055, 0, 1) ** .5; f = fbm(n, 1.4, 7); c = ramp(f, (.2, 0x77736a), (.5, 0x928d82), (.8, 0xaaa598)) * r.uniform(.72, 1.1, len(P))[I][..., None]; c = mixc(c, hexc(0x3c4028) * np.ones_like(c), (1 - dome) * .9); put('masonry', c, dome * .5 + f * .15, 16)
def concrete():
    n = 512; h = fbm(n, 2.2, 50); f = fbm(n, .8, 51, lo=20); s = fbm(n, 2, 52, .2, 4); c = ramp(h * .5 + f * .3 + .1, (.2, 0x86837a), (.5, 0xa5a298), (.8, 0xbdb9ae)) * (.78 + .34 * s)[..., None]; put('concrete', np.clip(c, 0, 1), h * .3 + f * .25, 6)
def tin():
    n = 512; u = np.arange(n) / n; X, Y = np.meshgrid(u, u); w = np.sin(X * 2 * np.pi * 10); h = fbm(n, 2.0, 60, .5, 2); c = ramp(fbm(n, 1.6, 61), (.2, 0x70787a), (.5, 0x8c9496), (.8, 0x9fa6a5)); rust = np.clip((h - .5) * 5, 0, 1); c = mixc(c, ramp(fbm(n, 1, 62), (.2, 0x5a3420), (.5, 0x7d4a2a), (.8, 0x9a6238)), rust); c *= (.8 + .2 * w)[..., None]; put('tin', c, w * .055 + rust * .02 * h, 14)
def paint():
    n = 512; h = fbm(n, 1.8, 70, 1, 5); f = fbm(n, 1, 71, lo=20); c = ramp(f * .5 + h * .4, (.2, 0x8f2c1c), (.5, 0xb03c26), (.8, 0xc4543a)); ch = np.clip((h * .6 + f * .4 - .64) * 14, 0, 1); c = mixc(c, ramp(f, (.2, 0x5a4634), (.8, 0x8a7258)), ch); put('paint', c, h * .3 - ch * .06, 6)
def bark():
    n = 512; h = fbm(n, 1.7, 80, 1, 7); f = fbm(n, 1, 81, 1, 3, lo=16); c = ramp(h * .7 + f * .3, (.2, 0x35281e), (.45, 0x5a4636), (.65, 0x7a6450), (.9, 0x968270)); c = mixc(c, hexc(0x6f7850) * np.ones_like(c), np.clip((fbm(n, 2.2, 83) - .6) * 3, 0, .5)); put('bark', c, np.abs(h - .5) * -1.6 + f * .2, 14)
def water():
    n = 512; h = fbm(n, 3.2, 90) + .5 * fbm(n, 2.6, 91, 1.5, 1); save('water_n', hnormal(h, 26), 86)

# ---- 透明つきの葉・草 ----
def card(name, w, h, size, cam, q=84, samples=48, exp=.2):
    camera(*cam); a = shoot(w, h, samples, alpha=True, exposure=exp); save(name, bleed(a), q)
def upright(w, h): return ((0, -30, h / 2), (math.pi / 2, 0, 0), max(w, h))
def leafcard():
    """落葉広葉樹の枝先。小さな葉をびっしり"""
    reset(); sun(2.2, (.5, .2, 0), .5); b = Bag()
    def twig(p, d, L, dep):
        p = np.array(p, float); d = np.array(d, float); pts = [p]; n = 7
        for i in range(n):
            d = d + R.normal(0, .16, 3) * (1, 1, .5); d /= np.linalg.norm(d); p = p + d * L / n; pts.append(p)
            for s in (-1, 1):
                a = math.atan2(d[1], d[0]) + s * R.uniform(.5, 1.0)
                if dep: twig(p, (math.cos(a), math.sin(a), R.uniform(-.25, .3)), L * R.uniform(.4, .56) * (1.12 - i * .09), dep - 1)
                if dep < 2:
                    a += R.normal(0, .3); c = pick([0x4a6a2a, 0x557630, 0x3c5a26, 0x64823a, 0x708c44, 0x46662c], .03); L2 = R.uniform(.06, .092)
                    b.leaf(p, (math.cos(a), math.sin(a), R.uniform(-.4, .4)), (R.normal(0, .45), R.normal(0, .45), 1), L2, L2 * .5, c * R.uniform(.8, 1.12))
        b.tube(pts, np.linspace(.007, .002, n + 1) * (1 + dep), hexc(0x564430), 5)
    twig((0, -.98, 0), (0, 1, 0), 1.5, 2); b.obj(mat=vmat(.6, .35)); card('leaf', 1024, 1024, 0, ((0, 0, 20), (0, 0, 0), 2.0), 78, exp=.5)
def cedarcard():
    reset(); sun(2, (.5, .2, 0), .5); b = Bag()
    def sprig(p, a, L, dep):
        pts = [np.array(p, float)]; n = 9 if dep else 13
        for i in range(n):
            a += R.normal(0, .05); q = pts[-1] + np.array([math.cos(a), math.sin(a), R.normal(0, .05)]) * L / n; pts.append(q); k = 1 - i / n * .55
            for s in (-1, 1):
                if dep: sprig(q, a + s * R.uniform(.6, .9), L * .42 * k + .06, dep - 1)
                else: c = pick([0x34502a, 0x3e5c30, 0x2c4524, 0x4a6838, 0x587444], .025); aa = a + s * .6; b.blade(q, (0, 0, .4), (math.cos(aa), math.sin(aa), R.uniform(-.3, .3)), .045, .012, c, .2, 2, c * 1.2, side=(-math.sin(aa), math.cos(aa), 0))
        b.tube(pts, .006 * (dep + 1), hexc(0x4a4028), 4)
    sprig((0, -.97, 0), math.pi / 2, 1.8, 2); b.obj(mat=vmat(.7, .2)); card('cedar', 768, 768, 0, ((0, 0, 20), (0, 0, 0), 2.0), exp=.6)
def bamboocard():
    reset(); sun(2, (.5, .2, 0), .5); b = Bag()
    for i in range(16):
        a = math.pi / 2 + R.normal(0, .55); L = R.uniform(.7, 1.7); p0 = np.array([0, -.97, 0]); pts = [p0 + np.array([math.cos(a) * t + .25 * t * t * np.sign(math.cos(a)), math.sin(a) * t, R.normal(0, .04)]) * L for t in np.linspace(0, 1, 7)]; b.tube(pts, .004, hexc(0x7d8a48), 4)
        for p in pts[2:]:
            for _ in range(5): aa = a + R.normal(0, .8); c = pick([0x6d8a38, 0x7c9844, 0x5d7a30, 0x8ea858], .03); L2 = R.uniform(.14, .24); b.leaf(p, (math.cos(aa), math.sin(aa), R.uniform(-.4, .2)), (R.normal(0, .5), R.normal(0, .5), 1), L2, L2 * .15, c, .1, .3)
    b.obj(mat=vmat(.6, .35)); card('bamboo', 512, 512, 0, ((0, 0, 20), (0, 0, 0), 2.0), exp=.4)
def blades_scene(n, W, hmin, hmax, cols, wd, bend, seed=0, spread=.8, dome=False):
    b = Bag(); r = np.random.default_rng(seed)
    for _ in range(n):
        x = float(np.clip(r.normal(0, .19), -.45, .45)) * W * spread * 1.25 if dome else r.uniform(-W / 2, W / 2) * spread; c = pick(cols, .03); s = r.choice([-1, 1]) if not dome or r.random() < .3 else np.sign(x); L = r.uniform(hmin, hmax) * (1 - 1.1 * abs(x) / W if dome else 1); be = r.uniform(.05, bend)
        lim = (W / 2 - abs(x)) if s * x > 0 else W / 2 + abs(x); be = min(be, max(.03, lim * .95 / L))
        b.blade((x, r.uniform(-.1, .1), 0), (s, r.normal(0, .4), 0), (0, 0, 1), L, wd * r.uniform(.7, 1.3), c * .62, be, 6, c * 1.1, side=(1, r.normal(0, .3), 0))
    return b
def tuft():
    """道ばたの雑草。横に4種類：草、エノコログサ、ハルジオン風の花、ススキ葉"""
    ims = []
    for k in range(4):
        reset(); sun(2, (.9, .3, 0), .5); W = 1.0
        if k == 0: b = blades_scene(330, W, .3, .9, [0x62803a, 0x547230, 0x74904a, 0x8a9a5a, 0xa09a62], .0085, .9, 1, .8, True)
        if k == 1:
            b = blades_scene(210, W, .25, .62, [0x5c7a36, 0x6e8c42, 0x50702c], .0085, .9, 2, .8, True)
            for i in range(11):
                x = R.uniform(-.35, .35); h = R.uniform(.6, .85); s = np.sign(x + .01) * R.uniform(.03, .1); pts = [np.array([x + s * t * t, 0, h * t]) for t in np.linspace(0, 1, 7)]; b.tube(pts, .003, hexc(0x8a9a50), 4)
                for _ in range(130): t = R.uniform(0, 1); p = pts[-1] + np.array([s * .8 * t, 0, .09 * t - .03 * t * t]); a = R.uniform(0, 6.28); b.blade(p, (0, 0, .3), (math.cos(a), math.sin(a), .5), .024, .0035, pick([0xa3ac62, 0xb9bc78, 0x8c9a50], .03), .2, 1)
        if k == 2:
            b = blades_scene(200, W, .2, .55, [0x5a7a36, 0x6c8a42, 0x4c6c2e], .010, .9, 3, .8, True)
            for i in range(13):
                x = R.uniform(-.4, .4); h = R.uniform(.5, .9); b.tube([(x, 0, 0), (x * 1.04, 0, h * .5), (x * 1.1, 0, h)], .0035, hexc(0x6f8a42), 4); p = np.array([x * 1.1, 0, h]); wh = hexc([0xf4f0f4, 0xf0dce8, 0xfaf8f0][i % 3])
                for j in range(22): a = j / 22 * 6.283; b.blade(p, (0, -.2, 0), (math.cos(a), -.35, math.sin(a) * .75 + .12), .038, .007, wh, .1, 2, side=(-math.sin(a), 0, math.cos(a)))
                b.add(*[(ico(1)[0] * .013 + p + (0, -.02, .004)), ico(1)[1], hexc(0xe8bc34)])
        if k == 3: b = blades_scene(230, W, .5, .98, [0x748c4c, 0x647c40, 0x8a9c5e, 0xa29e6c], .011, 1.0, 4, .5, True)
        b.obj(mat=vmat(.7, .3)); camera(*upright(1, 1)); ims.append(shoot(512, 512, 40, alpha=True, exposure=.55)); 
    save('tuft', bleed(np.hstack(ims), 10), 86)
def rice():
    """出穂したての稲の株"""
    reset(); sun(2, (.9, .3, 0), .5); b = blades_scene(130, 1.0, .5, .92, [0x6c9034, 0x7da03e, 0x5d812c, 0x90ae4c], .017, .5, 5, .5)
    for i in range(16):
        x = R.uniform(-.2, .2); h = R.uniform(.74, .88); s = np.sign(x + .001) * R.uniform(.08, .2); pts = [np.array([x + s * t ** 3, 0, h * (t if t < .8 else .8 + (t - .8) * .5)]) for t in np.linspace(0, 1, 9)]; b.tube(pts, .003, hexc(0x9aae58), 4)
        for _ in range(46): t = R.uniform(.72, 1); p = np.array([x + s * t ** 3 + R.normal(0, .008), R.normal(0, .01), h * (.8 + (t - .8) * .5) + R.normal(0, .012)]); b.leaf(p, (np.sign(s) * .6, 0, -.6), (0, -1, 0), .02, .008, pick([0xbcb862, 0xa8b058, 0xcabe70], .03))
    b.obj(mat=vmat(.6, .35)); card('rice', 512, 512, 0, upright(1, 1), exp=.45)
def ricetop():
    """上から見た稲の海"""
    reset(); T = 3.0; flat(T, 0x35461c); b = Bag(); sun(1.6, (.6, .3, 0), .4)
    for i in range(10):
        for j in range(10):
            for _ in range(46):
                p = ((i + .5) * T / 10 + R.normal(0, .04), (j + .5) * T / 10 + R.normal(0, .05)); a = R.uniform(0, 6.28); c = pick([0x6c9034, 0x7da03e, 0x5d812c, 0x9ab052], .03); L = R.uniform(.25, .42)
                if R.random() < .12: c = pick([0xbcb862, 0xa8b058])
                for x, y in wrap(p, T, .4): b.blade((x, y, 0), (math.cos(a), math.sin(a), 0), (math.cos(a) * .35, math.sin(a) * .35, 1), L, .018, c * .5, .75, 3, c)
    b.obj(); tile_cam(T); pair('ricetop', 512, 80, .45)
def canopy():
    """空から見た森。杉と広葉樹の樹冠がぎっしり"""
    reset(); T = 44.0; flat(T, 0x141c0e); b = Bag(); sun(2.6, (.75, .35, 0), .25); pts = []
    while len(pts) < 150:
        p = R.uniform(0, T, 2); r = R.uniform(1.7, 3.1)
        if all(min(abs(p[0] - q[0]), T - abs(p[0] - q[0])) ** 2 + min(abs(p[1] - q[1]), T - abs(p[1] - q[1])) ** 2 > (.62 * (r + q[2])) ** 2 for q in pts): pts.append((*p, r))
        elif R.random() < .004: break
    zone = fbm(256, 2.6, 5)
    for x0, y0, r in pts:
        ced = zone[int(y0 / T * 256) % 256, int(x0 / T * 256) % 256] > .47; c0 = pick([0x2f4a24, 0x35522a, 0x2a4422, 0x3e5a30] if ced else [0x56762e, 0x668438, 0x4a6a2a, 0x7a9246], .02); H = R.uniform(5, 9)
        for k in range(300 if ced else 420):
            a = k * 2.39996; q = math.sqrt((k + .5) / (300 if ced else 420)); rr = r * q * (1 + .16 * math.sin(a * 3 + x0) + .1 * math.sin(a * 7 + y0)); bump = .5 * math.sin(math.cos(a) * rr * 2.6 + x0) * math.sin(math.sin(a) * rr * 2.6 + y0)
            z = H + (r * 2.1 * (1 - q) if ced else r * .9 * math.sqrt(max(0, 1 - q * q)) + bump); c = c0 * R.uniform(.75, 1.2); L = R.uniform(.35, .6)
            for x, y in wrap((x0 + math.cos(a) * rr, y0 + math.sin(a) * rr), T, 1): d = a + R.normal(0, .5); b.leaf((x, y, z), (math.cos(d), math.sin(d), -.5 if ced else -.2), (math.cos(a) * q * .8 + R.normal(0, .3), math.sin(a) * q * .8 + R.normal(0, .3), 1), L, L * (.35 if ced else .75), c)
    b.obj(); tile_cam(T); pair('canopy', 1024, 80, .55, 48)
def cells(n, k, seed, sy=1):
    """ずらして並べたうろこ。中心からの近さ 0..1 と、うろこごとの乱数"""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n * k; best = np.full((n, n), 9.); sec = best.copy(); idv = np.zeros((n, n))
    for j in range(k):
        for i in range(k):
            px, py = i + .5 * (j % 2) + r.uniform(-.18, .18), j + r.uniform(-.18, .18); v = r.random(); dx = np.abs(x - px); dx = np.minimum(dx, k - dx); dy = np.abs(y - py); dy = np.minimum(dy, k - dy); d = np.hypot(dx, dy * sy); m = d < best; sec = np.where(m, best, np.minimum(sec, d)); idv[m] = v; best = np.where(m, d, best)
    return np.clip((sec - best) * 1.6, 0, 1), idv
def scale():
    e, v = cells(512, 16, 3); h = e ** .5 + .15 * fbm(512, 1.6, 8); put('scale', np.repeat(((.45 + .5 * e ** .6) * (.8 + .3 * v))[..., None], 3, 2), h, 5)
def skinwet():
    e, v = cells(512, 22, 5); f = fbm(512, 2.2, 6); h = .5 * e ** .6 + f; put('skinwet', np.repeat((.66 + .3 * f + .12 * (v > .8) * e)[..., None], 3, 2), h, 3.5)
def flowers():
    """紫陽花・トマト葉などの低木用カード / 向日葵の花と葉"""
    reset(); sun(2, (.4, .2, 0), .5); b = Bag()
    for i in range(24): a = i / 24 * 6.283 + R.normal(0, .05); c = pick([0xe8a91c, 0xf0b828, 0xdf9a18], .02); b.leaf((math.cos(a) * .36, math.sin(a) * .36, 0), (math.cos(a), math.sin(a), R.uniform(0, .3)), (0, 0, 1), R.uniform(.48, .6), .19, c, .12)
    for i in range(24): a = (i + .5) / 24 * 6.283; c = pick([0xf5c236, 0xeeb52a], .02); b.leaf((math.cos(a) * .34, math.sin(a) * .34, .03), (math.cos(a), math.sin(a), R.uniform(.1, .4)), (0, 0, 1), R.uniform(.4, .5), .17, c, .12)
    V, F = ico(1)
    for i in range(900): r = .43 * math.sqrt((i + .5) / 900); a = i * 2.39996; c = hexc(0x3a2412) if r < .26 else hexc(0x8a5a1c); b.add(V * .011 + (math.cos(a) * r, math.sin(a) * r, .07 - r * r * .15), F, c + R.normal(0, .03))
    b.obj(mat=vmat(.7, .2)); camera((0, 0, 20), (0, 0, 0), 2.0); f = shoot(512, 512, 48, alpha=True, exposure=.3)
    reset(); sun(2, (.4, .2, 0), .5); b = Bag()
    p = [np.array([0, -.98 + t * 1.94, .1 * t]) for t in np.linspace(0, 1, 13)]; w = [.02, .5, .9, 1.12, 1.16, 1.08, .96, .82, .66, .5, .33, .16, .01]; v = []; cc = []
    for q, k in zip(p, w): 
        for s in (-1, -.5, 0, .5, 1): v.append(q + np.array([s * k / 2 * .95, -abs(s) * .1, abs(s) * .07 + R.normal(0, .006)])); cc.append(hexc(0x8aa04c) if s == 0 else pick([0x557a30, 0x4c702a], .015))
    b.add(v, [(r * 5 + c, r * 5 + c + 1, r * 5 + c + 6, r * 5 + c + 5) for r in range(12) for c in range(4)], np.array(cc)); b.obj(smooth=True, mat=vmat(.7, .2)); camera((0, 0, 20), (0, 0, 0), 2.0); l = shoot(512, 512, 32, alpha=True, exposure=.4)
    save('sunflower', bleed(np.hstack([f, l])), 86)
    reset(); sun(2, (.4, .2, 0), .5); b = Bag()                    # 紫陽花
    for i in range(130): a = R.uniform(0, 6.28); r = math.sqrt(R.uniform(0, 1)) * .72; d = a + R.normal(0, .6); L = R.uniform(.24, .4); b.leaf((math.cos(a) * r, math.sin(a) * r, R.uniform(-.3, 0)), (math.cos(d), math.sin(d), .1), (R.normal(0, .3), R.normal(0, .3), 1), L, L * .6, pick([0x476a2a, 0x557a32, 0x3b5a24, 0x638a3c], .02))
    for cx, cy, cr, cs in ((-.42, .3, .25, 0x7488c8), (.35, .42, .23, 0x9a86c4), (.1, -.1, .26, 0x6f92cc), (-.38, -.42, .22, 0xa48ac0), (.5, -.38, .24, 0x7f9ad0)):
        for i in range(120): a = i * 2.4; r = cr * math.sqrt(i / 120); c = np.clip(hexc(cs) + R.normal(0, .05), 0, 1); q = np.array([cx + math.cos(a) * r, cy + math.sin(a) * r, .3 - r * r * 2]); [b.leaf(q, (math.cos(k * 1.571 + i), math.sin(k * 1.571 + i), .1), (0, 0, 1), .036, .034, c, .05) for k in range(4)]
    b.obj(mat=vmat(.7, .2)); card('ajisai', 256, 256, 0, ((0, 0, 20), (0, 0, 0), 2.0), exp=.4)

ALL = dict(grass=grass, forest=forest, gravel=gravel, dirt=dirt, asphalt=asphalt, plaster=plaster, wood=wood_dark, boards=boards, thatch=thatch, kawara=kawara, stone=stone, masonry=masonry, concrete=concrete, tin=tin, paint=paint, bark=bark, water=water,
  leaf=leafcard, cedar=cedarcard, bamboo=bamboocard, tuft=tuft, rice=rice, ricetop=ricetop, canopy=canopy, scale=scale, skinwet=skinwet, flowers=flowers)
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: ALL[k]()
