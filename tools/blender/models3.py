"""襲来する者たち・応戦の道具・自転車（部品ごと）・東屋や茶畑 → assets/models3.glb   （道具は models.py のものを使う）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import *
from textures import ico
from models2 import sm, wheel, BK, DG, GY, WH
import bmesh
V3 = Vector
def smoothfaces(m, mat, vs, fs, col, uvk=1.0):
    """なめらかな面。模様は向いている方向から貼る"""
    N = np.zeros((len(vs), 3)); vs = np.asarray(vs, float)
    for f in fs:
        a = vs[f]; n = np.cross(a[1] - a[0], a[2] - a[0]) if len(f) == 3 else np.cross(a[2] - a[0], a[3] - a[1])
        for i in f: N[i] += n
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    for f in fs:
        n = N[f].mean(0); k = int(np.argmax(np.abs(n))); ax = [(1, 2), (0, 2), (0, 1)][k]
        m.poly(mat, [vs[i] for i in f], [(vs[i][ax[0]] / uvk, vs[i][ax[1]] / uvk) for i in f], [tuple(np.clip(col(vs[i], N[i]), 0, 1)) for i in f], [N[i] for i in f])
def blob(m, mat, balls, col, res=.3, tris=3000, uvk=1.0, bump=0, freq=1.0, seed=0):
    """粘土の玉をくっつけた、生き物らしい形。balls: (x,y,z,半径[,sx,sy,sz])"""
    mb = bpy.data.metaballs.new('mb'); mb.resolution = res; mb.render_resolution = res; mb.threshold = .35; o = bpy.data.objects.new('mb', mb); bpy.context.scene.collection.objects.link(o)
    for b in balls:
        e = mb.elements.new(type='ELLIPSOID' if len(b) > 4 else 'BALL'); e.co = b[:3]; e.radius = b[3] * 1.42; e.stiffness = 2
        if len(b) > 4: e.size_x, e.size_y, e.size_z = b[4:7]
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); bpy.data.metaballs.remove(mb); q = bpy.data.objects.new('q', me); bpy.context.scene.collection.objects.link(q)
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > tris: d = q.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n; d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(q.evaluated_get(dg)); q.data = me2; me = me2
    vs = np.array([v.co[:] for v in me.vertices]); fs = [list(p.vertices) for p in me.polygons]
    if bump: vs = vs + np.array([v.normal[:] for v in me.vertices]) * (bump * (np.sin(vs[:, 0] * 3.1 * freq + seed) * np.sin(vs[:, 1] * 2.7 * freq + 1) * np.sin(vs[:, 2] * 3.3 * freq + 2)))[:, None]
    bpy.data.objects.remove(q); smoothfaces(m, mat, vs, fs, col, uvk); return m
def cone(m, mat, a, b, r, tint, n=6, bend=(0, 0, 0)):
    a, b = V3(a), V3(b); q = [a.lerp(b, t) + V3(bend) * (4 * t * (1 - t)) for t in np.linspace(0, 1, 5)]; m.tube(mat, q, [r, r * .82, r * .55, r * .28, r * .02], n, tint)
def fin(m, mat, base, h, w, tint, d=(0, 1, 0)):
    """背びれ：とがった板"""
    b = V3(base); d = V3(d); P = [b - d * w / 2, b - d * w * .32 + V3((0, 0, h * .55)), b + d * w * .1 + V3((0, 0, h)), b + d * w * .2 + V3((0, 0, h * .5)), b + d * w / 2]; t = [tint, tint, tuple(min(1, c * 2.2) for c in tint), tint, tint]
    for s in (-1, 1): Q = [p + V3((s * .1 * w * (.8 if i in (0, 4) else .25), 0, 0)) for i, p in enumerate(P)]; m.poly(mat, Q if s < 0 else Q[::-1], None, t if s < 0 else t[::-1])

# ================= 敵 =================
def kaiju():
    """高さ約10のかたまりで作り、ゲーム側で4〜5倍にする"""
    out = []; back, belly = np.array((.16, .19, .17)), np.array((.42, .38, .28)); rr = np.random.default_rng(3)
    c = lambda p, n: (back if n[1] > -.35 else back * .4 + belly * .6) * (1 + .18 * math.sin(p[0] * 7 + p[2] * 9) * math.sin(p[1] * 8)) * (.75 + .3 * max(0, n[2]))
    m = Model('kaiju_body'); blob(m, 'scale', [(0, .15, 4.1, 1.45), (0, .2, 5.0, 1.25), (0, -.05, 5.9, 1.3), (.65, -.35, 6.6, 1.0), (-.65, -.35, 6.6, 1.0), (0, -.1, 7.1, 1.05), (0, -.5, 7.8, .82), (0, -.95, 8.45, .74), (.95, .15, 3.9, 1.15), (-.95, .15, 3.9, 1.15), (0, .95, 3.9, 1.2), (1.5, -.4, 6.85, .62), (-1.5, -.4, 6.85, .62), (0, -1.35, 8.85, .66), (.3, -1.75, 8.8, .42), (-.3, -1.75, 8.8, .42), (0, -2.3, 8.75, .42), (.17, -2.85, 8.68, .28), (-.17, -2.85, 8.68, .28), (.42, -1.5, 9.18, .25), (-.42, -1.5, 9.18, .25), (.36, -1.95, 9.05, .17), (-.36, -1.95, 9.05, .17), (.6, -1.1, 8.6, .33), (-.6, -1.1, 8.6, .33)], c, .17, 6500, 1.3, .06, 1.6)
    for i in range(11): t = i / 10; y = -.2 + 1.15 * t + .7 * t * t; z = 9.3 - 5.0 * t; h = (.5 + 1.5 * math.sin(PI * min(1, t * 1.05 + .08))); fin(m, 'spine', (0, y + .75 + .55 * math.sin(PI * t), z), h, .9 + h * .45, (.32, .4, .5)); [fin(m, 'spine', (s * .75, y + .62 + .5 * math.sin(PI * t), z - .3), h * .5, .6, (.26, .33, .42)) for s in (-1, 1) if 1 < i < 9]
    [m.ball('glow', .085, s * .56, -1.78, 8.98, 8, (1, .6, .08), sx=.7) for s in (-1, 1)]; [m.ball('vc', .03, s * .615, -1.81, 8.98, 6, BK, sx=.6, sz=2) for s in (-1, 1)]; [cone(m, 'bone', (s * .45, -1.15, 9.3), (s * .85, -.3, 10.1), .17, (.55, .5, .4), 6, (0, 0, .15)) for s in (-1, 1)]
    for s in (-1, 1): [cone(m, 'bone', (s * (.42 - i * .045), -1.75 - i * .22, 8.52), (s * (.4 - i * .045), -1.77 - i * .22, 8.2), .06, (.9, .86, .72), 5) for i in range(6)]
    out.append(m); m = Model('kaiju_jaw'); blob(m, 'scale', [(0, .1, 0, .55), (0, -.45, -.02, .45), (0, -.95, 0, .32), (0, -1.35, .02, .22)], c, .16, 700, 1.6); [cone(m, 'bone', (s * (.34 - i * .05), -.45 - i * .2, .2), (s * (.33 - i * .05), -.45 - i * .2, .48), .05, (.9, .86, .72), 5) for i in range(5) for s in (-1, 1)]; m.ball('vc', .4, 0, -.45, .16, 8, (.5, .1, .08), sy=1.8, sz=.3); out.append(m)
    m = Model('kaiju_leg'); blob(m, 'scale', [(0, 0, -.1, 1.15), (.1, -.35, -1.1, .95), (.1, -.1, -2.1, .72), (.1, .1, -2.9, .62), (.1, -.35, -3.5, .7), (.1, -1.0, -3.72, .5)], c, .2, 1500, 1.6, .05); [cone(m, 'bone', (.1 + x, -1.35, -3.7), (.1 + x * 1.25, -2.0, -3.95), .17, (.8, .76, .64)) for x in (-.42, 0, .42)]; out.append(m)
    m = Model('kaiju_arm'); blob(m, 'scale', [(0, 0, 0, .62), (.12, -.2, -.75, .5), (.15, -.7, -1.35, .4), (.12, -1.25, -1.6, .34), (.1, -1.6, -1.7, .34)], c, .16, 800, 1.6); [cone(m, 'bone', (.1 + x, -1.75, -1.75), (.1 + x * 1.5, -2.25, -2.05), .09, (.8, .76, .64)) for x in (-.24, 0, .24)]; out.append(m)
    m = Model('kaiju_tail'); m2 = [(0, .1, 0, 1.25), (0, 1.1, -.5, 1.1)]; blob(m, 'scale', [(0, i * 1.05, -.2 - 1.9 * (1 - math.exp(-i * .28)), 1.2 * (1 - i / 11) + .12) for i in range(10)], c, .22, 1600, 1.6, .05); [fin(m, 'spine', (0, i * 1.0, 1.05 * (1 - i / 11) + -.2 - 1.9 * (1 - math.exp(-i * .28))), 1.1 * (1 - i / 10), .9, (.32, .4, .5)) for i in range(9)]; out.append(m); return out
def hornet():
    m = Model('hornet'); O, B, Y = (.95, .52, .08), (.13, .08, .05), (.98, .78, .16)
    m.lathe('gloss', [(0, -.75), (.2, -.7), (.36, -.45), (.42, -.1)], 14, 0, .55, 0, rx=PI / 2, tint=O); m.lathe('gloss', [(.42, -.1), (.42, .1)], 14, 0, .55, 0, rx=PI / 2, tint=B)
    pr = [(.42, 0), (.44, .2), (.43, .4), (.39, .6), (.33, .8), (.24, 1.0), (.12, 1.16), (0, 1.22)]; m.push(0, 1.0, .02, -PI / 2 + .2)
    for i in range(7): (r0, z0), (r1, z1) = pr[i], pr[i + 1]; zm = z0 + (z1 - z0) * .55; rm = r0 + (r1 - r0) * .55; m.lathe('gloss', [(r0, z0 - .55), (rm, zm - .55)], 14, tint=B if i % 2 == 0 else (.35, .17, .05)); m.lathe('gloss', [(rm, zm - .55), (r1, z1 - .55)], 14, tint=Y if i < 6 else B)
    m.pop(); cone(m, 'gloss', (0, 2.1, -.22), (0, 2.6, -.38), .05, B); m.ball('gloss', .42, 0, -.02, .02, 12, B, sx=.95, sy=1.15, sz=.95); m.ball('gloss', .3, 0, -.02, .22, 10, O, sx=1, sy=1.2, sz=.8)
    m.ball('gloss', .34, 0, -.68, -.05, 12, O, sx=1.25, sy=.75, sz=1.05); [m.ball('gloss', .17, s * .3, -.72, .06, 8, B, sx=.7, sy=.8, sz=1.5) for s in (-1, 1)]; [cone(m, 'gloss', (s * .17, -.86, -.27), (s * .03, -1.06, -.34), .08, B) for s in (-1, 1)]; [m.tube('gloss', [(s * .1, -.9, .18), (s * .25, -1.12, .42), (s * .42, -1.5, .28)], [.03, .025, .015], 5, B) for s in (-1, 1)]
    for s in (-1, 1):
        for y0, y1, z1 in ((-.2, -.75, -.7), (.05, .05, -.85), (.25, .95, -.75)): m.tube('gloss', [(s * .25, y0, -.2), (s * .75, (y0 + y1) / 2, -.12), (s * .85, y1, -.6), (s * .8, y1 + .12, z1 - .15)], [.06, .05, .035, .015], 5, (.55, .3, .06))
    w = Model('hornetwing')
    for y, L, k in ((-.1, 1.65, .5), (.3, 1.1, .4)): P = [(0, y, 0), (L * .45, y - k * .32, .03), (L * .9, y - k * .1, .02), (L, y + k * .3, 0), (L * .75, y + k * .75, -.02), (L * .3, y + k * .5, 0)]; [w.poly('wing', Q, None, (.85, .68, .4)) for Q in (P,)]
    return [m, w]
def mecha():
    S, D, RD = (.42, .45, .48), (.2, .21, .23), (1, .1, .05); out = []
    m = Model('mecha_body'); m.lathe('hull', [(0, -1.0), (.7, -.95), (1.25, -.55), (1.5, 0), (1.35, .5), (.9, .95), (.35, 1.1), (0, 1.12)], 14, tint=S); m.lathe('hull', [(1.5, -.12), (1.66, -.08), (1.66, .1), (1.5, .14)], 14, tint=D); m.lathe('hull', [(.5, 0), (.52, .3), (.42, .34), (.38, .2)], 14, 0, -1.25, .1, rx=PI / 2, tint=D); m.ball('glow', .38, 0, -1.42, .1, 10, RD, sy=.5)
    [m.box('hull', .5, .3, .5, math.cos(a) * 1.28, math.sin(a) * 1.28, .45, rz=a, tint=D) for a in np.arange(5) * PI / 5 + .3]; [m.tube('hull', [(s * .5, .2, 1.0), (s * .55, .5, 2.2 + s * .3)], .035, 5, D) for s in (-1, 1)]; [m.ball('glow', .08, s * .55, .5, 2.25 + s * .3, 6, RD) for s in (-1, 1)]; [m.cyl('hull', .12, 1.4, s * 1.0, -1.1, -.55, 8, rx=PI / 2, tint=D) for s in (-1, 1)]; [m.lathe('hull', [(0, 0), (.3, 0), (.3, .5), (0, .5)], 10, s * .6, 1.0, .1, rx=-PI / 2, tint=D) for s in (-1, 1)]; out.append(m)
    m = Model('mecha_up'); m.ball('hull', .42, 0, 0, 0, 10, D); m.tube('hull', [(0, 0, 0), (0, -.5, 1.0), (0, -1.0, 2.1)], [.3, .26, .2], 8, S); m.box('hull', .3, .35, 1.3, .0, -.62, 1.0, rx=.46, tint=D); m.ball('hull', .32, 0, -1.0, 2.1, 10, D); out.append(m)       # 付け根→ひざ（外側は -y）
    m = Model('mecha_low'); m.tube('hull', [(0, 0, 0), (0, -.25, -1.6), (0, -.35, -4.2), (0, -.38, -5.6)], [.2, .3, .2, .05], 8, S); m.box('hull', .42, .5, 1.5, 0, -.28, -1.5, tint=D); m.lathe('hull', [(.24, 0), (.27, .2), (.2, .3)], 8, 0, -.36, -4.6, tint=D); out.append(m)
    m = Model('fortress'); rr = np.random.default_rng(8); m.lathe('hull', [(0, -5), (8, -4.6), (13, -2), (14.5, 1), (12, 5), (8, 7), (7, 10), (4, 12), (0, 12.5)], 12, tint=(.3, .32, .35)); m.lathe('hull', [(14.4, .2), (15.4, .5), (15.4, 1.8), (14.2, 2.0)], 12, tint=D)
    for i in range(90): a = rr.uniform(0, 6.28); z = rr.uniform(-2, 9); r = np.interp(z, [-2, 1, 5, 7, 10], [13, 14.4, 12, 8, 7]); m.box('hull', rr.uniform(.8, 3), rr.uniform(.6, 1.6), rr.uniform(.6, 2.6), math.cos(a) * r, math.sin(a) * r, z, rz=a + PI / 2, tint=tuple(np.array(S) * rr.uniform(.4, .95)))
    m.lathe('hull', [(2.6, 0), (2.7, 1.6), (2.2, 1.8), (2.0, .8)], 20, 0, -12.6, 1.5, rx=PI / 2, tint=D); m.ball('glow', 2.0, 0, -13.2, 1.5, 16, RD, sy=.5)
    for s in (-1, 1): [m.tube('hull', [(s * x, -8, 5.5 + x * .1), (s * x * 1.05, -17, 6.5)], [.7, .5], 10, D) for x in (3.4, 6.2)]; [m.ball('glow', .4, s * (4 + i * 2), -11.4 + i * .9, 3.6, 8, RD) for i in range(3)]; m.tube('hull', [(s * 3, 3, 11), (s * 3.4, 3.5, 19)], [.35, .12], 6, D)
    [m.ball('glow', .28, math.cos(a) * 15.3, math.sin(a) * 15.3, 1.15, 6, (1, .55, .2)) for a in np.arange(24) * PI / 12]; out.append(m); return out
def skeleton():
    out = []; I = (.86, .82, .7); D = (.16, .13, .1); c = lambda p, n: np.array(I) * (.72 + .3 * max(0, n[2])) * (1 + .1 * math.sin(p[0] * 9 + p[2] * 5))
    def bone(m, a, b, r, k=1.7, n=8): a, b = V3(a), V3(b); q = [a.lerp(b, t) for t in (0, .08, .2, .5, .8, .92, 1)]; m.tube('bone', q, [r * k * .8, r * k, r * 1.05, r * .9, r * 1.05, r * k, r * k * .8], n, I)
    m = Model('skull'); blob(m, 'bone', [(0, .1, .25, 1.0), (0, .55, .3, .85), (0, -.35, .1, .72), (0, -.55, -.35, .42), (.42, -.4, -.12, .34), (-.42, -.4, -.12, .34)], c, .13, 2600, 1.2)
    for s in (-1, 1): m.ball('vc', .33, s * .4, -.84, .12, 10, D, sy=.55, sz=1.05); m.ball('glow', .11, s * .4, -1.02, .1, 8, (.45, .75, 1))
    m.poly('vc', [(-.12, -1.02, -.32), (.12, -1.02, -.32), (0, -1.06, -.02)], None, D); [m.box('bone', .13, .13, .24, x, -.95 + abs(x) * .32, -.68, tint=I) for x in np.linspace(-.42, .42, 7)]; out.append(m)
    m = Model('skulljaw'); m.tube('bone', [(s * .62 if abs(s) == 1 else s * .62, y, z) for s, y, z in ((-1, .05, .2), (-.95, -.05, -.35), (-.75, -.5, -.6), (0, -.92, -.66), (.75, -.5, -.6), (.95, -.05, -.35), (1, .05, .2))], [.1, .13, .16, .19, .16, .13, .1], 8, I); [m.box('bone', .13, .12, .22, x, -.86 + abs(x) * .45, -.42, tint=I) for x in np.linspace(-.42, .42, 7)]; out.append(m)
    m = Model('ribcage')                # 腰から首まで。高さ約6
    for i in range(13): z = i * .46; m.lathe('bone', [(.05, -.17), (.3, -.15), (.24, 0), (.3, .15), (.05, .17)], 8, 0, .45 * math.sin(i / 12 * PI) + .25, z, tint=I); cone(m, 'bone', (0, .55 + .45 * math.sin(i / 12 * PI), z), (0, 1.05 + .4 * math.sin(i / 12 * PI), z - .18), .1, I, 5)
    for i in range(8):
        z = 5.2 - i * .42; w = 1.15 + .75 * math.sin((i + 1) / 9 * PI); y = .25 + .45 * math.sin((z / .46) / 12 * PI)
        for s in (-1, 1): m.tube('bone', [(s * .2, y, z), (s * w * .75, y + .2, z - .02), (s * w * 1.1, y - .45, z - .25), (s * w * .85, y - 1.35, z - .55), (s * .22, y - 1.65, z - .55)], [.1, .12, .12, .1, .07], 6, I)
    m.box('bone', .3, .14, 2.4, 0, -1.1, 3.6, rx=-.12, tint=I); [bone(m, (s * .15, -.95, 5.0), (s * 1.75, -.1, 5.45), .11) for s in (-1, 1)]; blob(m, 'bone', [(s * x, .35, z, r) for s in (-1, 1) for x, z, r in ((.45, -.2, .5), (.95, .05, .48), (1.2, .4, .34), (.5, -.75, .3))], c, .14, 900, 1.2); out.append(m)
    m = Model('bonearm'); bone(m, (0, 0, 0), (0, 0, -3.0), .17); out.append(m)
    m = Model('bonehand'); bone(m, (-.13, 0, 0), (-.1, 0, -2.7), .11); bone(m, (.13, 0, 0), (.1, 0, -2.7), .09)
    for i, x in enumerate(np.linspace(-.42, .42, 5)): L = [.75, 1.05, 1.15, 1.05, .8][i]; q = [(x * .4, 0, -2.8), (x, -.05, -3.35), (x * 1.25, -.3, -3.35 - L * .5), (x * 1.3, -.75, -3.35 - L * .75)]; [bone(m, q[j], q[j + 1], .07 - j * .01, 1.5, 6) for j in range(3)]
    out.append(m); m = Model('gaikotsu')                # 行列の骸骨（1.7m）
    m.ball('bone', .13, 0, 0, 1.56, 8, I, sz=1.1); m.box('bone', .13, .12, .09, 0, -.05, 1.42, tint=I); [m.ball('glow', .03, s * .05, -.115, 1.58, 5, (.4, .75, 1)) for s in (-1, 1)]; m.tube('bone', [(0, .02, .92), (0, .05, 1.15), (0, .02, 1.42)], .028, 5, I); [m.tube('bone', [(s * .02, .05, z), (s * .15, -.02, z - .03), (s * .03, -.11, z - .06)], .014, 4, I) for z in (1.36, 1.29, 1.22, 1.15) for s in (-1, 1)]; m.box('bone', .24, .1, .08, 0, .02, .9, tint=I); [m.tube('bone', [(s * .17, 0, 1.37), (s * .24, -.02, 1.1), (s * .2, -.24, 1.0)], .02, 5, I) for s in (-1, 1)]; [m.tube('bone', [(s * .08, 0, .88), (s * .09, -.05 * s, .46), (s * .09, .06 * s, .04)], .026, 5, I).box('bone', .07, .2, .04, s * .09, .06 * s - .05, .03, tint=I) for s in (-1, 1)]; m.lathe('cloth', [(.34, 1.62), (.02, 1.8)], 10, tint=(.35, .28, .18)); out.append(m); return out
def orochi():
    out = []; G, B = np.array((.12, .24, .2)), np.array((.5, .46, .3)); c = lambda p, n: (G if n[2] > -.35 else B) * (1 + .2 * math.sin(p[1] * 9) * math.sin(p[0] * 9)) * (.8 + .25 * max(0, n[2])); m = Model('orochi_head')       # 口先は -y
    blob(m, 'scale', [(0, .5, .1, .9), (0, -.1, .2, .85), (0, -.8, .2, .7), (0, -1.5, .12, .52), (0, -2.1, .05, .38), (.45, -.3, .55, .32), (-.45, -.3, .55, .32), (.2, -2.2, .22, .16), (-.2, -2.2, .22, .16)], c, .15, 2200, 1.1)
    for s in (-1, 1): m.ball('glow', .15, s * .6, -.68, .52, 8, (1, .12, .05), sx=.6); m.ball('vc', .06, s * .69, -.74, .52, 5, BK, sy=.5, sz=1.8); m.tube('bone', [(s * .42, .1, .8), (s * .7, .8, 1.35), (s * .85, 1.7, 1.45), (s * .75, 2.3, 1.75)], [.16, .13, .09, .02], 7, (.72, .66, .5)); m.tube('gloss', [(s * .3, -2.2, .1), (s * 1.0, -2.3, -.1), (s * 1.6, -1.7, -.35), (s * 2.1, -1.0, -.2)], [.06, .05, .035, .01], 5, (.75, .6, .25)); [cone(m, 'bone', (s * (.5 - i * .07), -1.0 - i * .28, -.1), (s * (.48 - i * .07), -1.05 - i * .28, -.1 - (.55 if i == 3 else .28)), .06, (.92, .88, .75), 5) for i in range(5)]
    for i in range(9): a = (i - 4) * .32; cone(m, 'cloth', (math.sin(a) * .7, .6, .2 + math.cos(a) * .7), (math.sin(a) * 1.5, 2.2, .3 + math.cos(a) * 1.2), .2, (.55, .12, .08), 5)
    out.append(m); m = Model('orochi_jaw'); blob(m, 'scale', [(0, 0, 0, .6), (0, -.7, -.02, .5), (0, -1.4, 0, .36), (0, -1.9, .02, .26)], c, .15, 700, 1.1); m.ball('vc', .4, 0, -.9, .16, 8, (.55, .08, .08), sy=2, sz=.25); [cone(m, 'bone', (s * (.4 - i * .06), -.8 - i * .28, .2), (s * (.38 - i * .06), -.85 - i * .28, .5), .05, (.92, .88, .75), 5) for i in range(4) for s in (-1, 1)]; out.append(m)
    m = Model('orochi_seg')            # 首のふし。上(z)へ積む
    pr = [(.82, -.55), (1.02, -.3), (1.0, .1), (.86, .55)]; m.lathe('scale', pr, 14, tint=tuple(G * 1.1), jitter=.02); [m.lathe('scale', [(.45, -.5), (.62, -.25), (.6, .1), (.42, .5)], 8, 0, -.52, 0, tint=tuple(B)) for _ in (0,)]; fin(m, 'cloth', (0, .75, -.45), 1.0, .01, (.5, .1, .07)); m.poly('cloth', [(0, .8, -.5), (0, 1.75, .25), (0, 1.5, .5), (0, .8, .55)], None, (.55, .13, .08)); m.poly('cloth', [(0, .8, .55), (0, 1.5, .5), (0, 1.75, .25), (0, .8, -.5)], None, (.55, .13, .08)); out.append(m); return out
def tako():
    out = []; R0, W0 = np.array((.62, .16, .1)), np.array((.86, .62, .5)); c = lambda p, n: (R0 if n[2] > -.3 else W0) * (1 + .22 * math.sin(p[0] * 4 + 1) * math.sin(p[1] * 5) * math.sin(p[2] * 4)); m = Model('tako_head')
    blob(m, 'skinwet', [(0, 1.2, 5.6, 3.0), (0, .7, 3.9, 2.5), (0, .3, 2.2, 2.0), (0, 0, .8, 2.2), (0, 2.0, 7.4, 2.2), (1.35, -1.0, 2.7, .85), (-1.35, -1.0, 2.7, .85)], c, .34, 3200, 3, .1, .6)
    for s in (-1, 1): m.ball('glow', .5, s * 1.6, -1.6, 2.8, 12, (1, .6, .15), sy=.8); m.box('vc', .7, .1, .13, s * 1.68, -2.0, 2.72, rz=s * .15, tint=BK); m.ball('skinwet', .64, s * 1.55, -1.5, 3.08, 12, tuple(R0), sy=.95, sz=.72)
    out.append(m); m = Model('tako_seg'); m.lathe('skinwet', [(.98, -.55), (1.02, 0), (.9, .55)], 12, tint=tuple(R0 * 1.1), jitter=.02); m.ball('skinwet', .75, 0, -.38, 0, 8, tuple(W0), sy=1, sz=.95); [m.lathe('skinwet', [(.3, 0), (.34, .12), (.22, .2), (.1, .08), (0, .06)], 10, x, -.98, z, rx=PI / 2, tint=(.95, .78, .68)) for x, z in ((-.36, -.27), (.36, .27))]; out.append(m); return out
def shadow():
    K, m = (.035, .03, .05), Model('kage'); m.lathe('kage', [(.03, .0), (.12, .02), (.13, .5), (.2, .85)], 6, .12, 0, 0, tint=K).lathe('kage', [(.03, .0), (.12, .02), (.13, .5), (.2, .85)], 6, -.12, 0, 0, tint=K); m.lathe('kage', [(.3, .62), (.21, 1.0), (.27, 1.3), (.2, 1.5), (.07, 1.56), (.06, 1.62)], 8, tint=K, sy=.7); m.ball('kage', .13, 0, -.01, 1.72, 8, K); m.lathe('kage', [(.36, 1.76), (.18, 1.88), (0, 1.98)], 10, tint=K)
    [m.box('kage', .3, .26, .12, s * .32, 0, 1.44, ry=s * .35, tint=K) for s in (-1, 1)]; m.tube('kage', [(.34, 0, 1.42), (.42, -.12, 1.1), (.32, -.36, 1.12)], .055, 5, K).tube('kage', [(-.34, 0, 1.42), (-.44, -.06, 1.1), (-.36, -.2, .9)], .055, 5, K).tube('kage', [(.32, -.36, .2), (.32, -.38, 2.5)], .018, 4, K); cone(m, 'kage', (.32, -.38, 2.45), (.32, -.38, 2.9), .05, K, 4); [m.ball('glow', .022, s * .05, -.135, 1.72, 5, (1, .06, .03)) for s in (-1, 1)]
    b = Model('kageking'); b.lathe('kage', [(3.4, 0), (2.6, 2.2), (1.9, 4.5), (2.3, 6.0), (1.9, 7.2), (.7, 7.8), (.6, 8.1)], 14, tint=K, sy=.75, jitter=.07); b.ball('kage', 1.0, 0, -.1, 8.7, 12, K); [cone(b, 'kage', (s * .5, 0, 9.3), (s * 1.9, .2, 11.2), .3, K, 6, (s * .5, 0, -.2)) for s in (-1, 1)]; [b.lathe('kage', [(1.6, -.2), (1.3, .5), (0, .9)], 10, s * 2.3, 0, 6.6, ry=s * .45, tint=K) for s in (-1, 1)]; [b.ball('glow', .16, s * .38, -1.0, 8.75, 8, (1, .05, .02), sx=1.6) for s in (-1, 1)]
    a = Model('kagearm'); a.tube('kage', [(0, 0, 0), (0, -.3, -1.8), (0, -1.3, -3.4), (0, -2.2, -4.2)], [.7, .55, .45, .35], 8, K); [cone(a, 'kage', (x, -2.2, -4.2), (x * 1.8, -3.2, -5.0), .15, K, 5) for x in (-.3, -.1, .1, .3)]; return [m, b, a]
def meteor():
    m = Model('meteor'); V, F = ico(4) ; V = np.asarray(V); rr = np.random.default_rng(2); q = np.zeros(len(V))
    for f in (1.3, 2.3, 4.1, 7.5): d = rr.normal(0, 1, (3, 3)); q += np.abs(np.sin((V @ d) * f + rr.uniform(0, 6, 3)).sum(1)) / f * .28
    for _ in range(9): c = rr.normal(0, 1, 3); c /= np.linalg.norm(c); a = np.linalg.norm(V - c, axis=1) / rr.uniform(.2, .5); q -= .13 * np.exp(-a ** 4) - .05 * np.exp(-(a - 1.1) ** 2 * 18)
    cr = np.abs(np.sin(V[:, 0] * 5 + 2 * np.sin(V[:, 1] * 3)) + np.sin(V[:, 2] * 6 + 2 * np.sin(V[:, 0] * 4))) ; q -= .05 * np.exp(-(cr / .12) ** 2); W = V * (.75 + q)[:, None]; look = {tuple(np.round(w, 5)): k for w, k in zip(W, cr)}
    smoothfaces(m, 'meteor', W, [list(f) for f in F], lambda p, n: np.array((.23, .17, .15)) * (.8 + .3 * n[2]) + np.array((1.6, .5, .1)) * math.exp(-(look[tuple(np.round(p, 5))] / .16) ** 2), .8); return [m]
# ================= 道具 =================
def props():
    out = []; W = (.42, .24, .13); m = Model('taiko'); m.lathe('paint', [(.62, -.62), (.76, -.3), (.8, 0), (.76, .3), (.62, .62)], 20, 0, 0, 1.25, rx=PI / 2, tint=(.62, .16, .1)); [m.lathe('vc', [(.62, 0), (.6, .03), (0, .03)], 20, 0, s * .62, 1.25, rx=PI / 2 if s < 0 else -PI / 2, tint=(.9, .85, .72)) for s in (-1, 1)]; [m.ball('gloss', .03, math.cos(a) * .63, s * .58, 1.25 + math.sin(a) * .63, 5, BK) for a in np.arange(20) * PI / 10 for s in (-1, 1)]; [m.box('wood', .1, 1.3, .1, s * .5, 0, .06, tint=W).box('wood', .1, .1, .75, s * .62, -.45, .4, ry=s * .25, tint=W).box('wood', .1, .1, .75, s * .62, .45, .4, ry=s * .25, tint=W) for s in (-1, 1)]; m.box('wood', 1.3, .1, .1, 0, 0, .3, tint=W); out.append(m)
    m = Model('bachi'); m.tube('boards', [(0, 0, -.1), (0, 0, .34)], .017, 6, (.95, .85, .65)); out.append(m)
    m = Model('ofuda'); m.box('vc', .09, .004, .26, 0, 0, .13, tint=(.96, .93, .84)).box('vc', .05, .006, .17, 0, 0, .13, tint=(.75, .1, .06)); out.append(m)
    m = Model('chochin'); m.lathe('glowbox', [(.09, 0), (.16, .05), (.19, .2), (.16, .35), (.09, .4)], 12, 0, 0, -.45, tint=(1, .62, .3)); [m.lathe('vc', [(.1, 0), (.1, .03), (0, .03)], 10, 0, 0, z, tint=BK) for z in (-.47, -.05)]; m.tube('vc', [(0, 0, -.03), (0, 0, .1)], .008, 4, BK); out.append(m)
    m = Model('lightstick'); m.lathe('gloss', [(0, 0), (.028, 0), (.028, .2), (.05, .26), (.05, .3), (0, .3)], 10, tint=(.85, .2, .12)); m.lathe('glow', [(.045, .3), (0, .302)], 10, tint=(1, .96, .8)); out.append(m)
    m = Model('hook'); m.tube('chrome', [(0, 0, .4), (0, 0, -.2), (0, -.18, -.42), (0, -.4, -.3), (0, -.42, -.1)], [.05, .05, .06, .05, .01], 6, GY); m.lathe('chrome', [(.1, .4), (.13, .44), (.1, .48), (.07, .44)], 10, tint=GY); out.append(m)
    m = Model('salt'); m.lathe('cloth', [(0, 0), (.2, .0), (.24, .12), (.2, .3), (.07, .38), (.13, .46)], 10, tint=(.93, .9, .82)); m.ball('vc', .07, 0, 0, .44, 6, WH); out.append(m)
    m = Model('taru'); [m.lathe('boards', [(.36, 0), (.44, .3), (.44, .6), (.36, .9)], 16, tint=(1, .85, .6))]; m.lathe('boards', [(.36, .9), (.33, .88), (0, .88)], 16, tint=(1, .88, .66)); [m.lathe('cloth', [(r, z - .035), (r + .025, z), (r, z + .035)], 16, tint=(.75, .62, .35)) for r, z in ((.41, .16), (.445, .42), (.41, .74))]; out.append(m)
    m = Model('katoributa'); c = lambda p, n: np.array((.85, .83, .78)) * (.8 + .2 * max(0, n[2])); m.lathe('gloss', [(.62, -1.0), (.95, -.7), (1.05, 0), (.95, .7), (.62, 1.0)], 20, 0, 0, 1.25, rx=PI / 2, tint=(.88, .86, .8)); m.lathe('vc', [(.62, -.98), (.55, -.7), (0, -.4)], 20, 0, 0, 1.25, rx=PI / 2, tint=(.1, .08, .07)); m.lathe('gloss', [(.62, 1.0), (.4, 1.15), (.36, 1.4), (.28, 1.42), (0, 1.38)], 16, 0, 0, 1.25, rx=PI / 2, tint=(.88, .86, .8)); [m.ball('vc', .06, s * .13, -1.43 if 0 else 1.0 - 2.42, 1.25, 6, (.25, .2, .2)) for s in (-1, 1)]; [m.lathe('gloss', [(.2, 0), (.16, .4), (0, .42)], 8, s * .5, y, .4, rx=PI, tint=(.88, .86, .8)) for s in (-1, 1) for y in (-.55, .55)]; [cone(m, 'gloss', (s * .5, -.8, 2.0), (s * .72, -1.0, 2.55), .22, (.88, .86, .8)) for s in (-1, 1)]; [m.ball('vc', .06, s * .36, -1.05, 1.62, 6, BK) for s in (-1, 1)]
    m.tube('vc', [(math.cos(a) * (.08 + a * .021), -.2, 1.25 + math.sin(a) * (.08 + a * .021)) for a in np.linspace(0, 18, 60)], .035, 5, (.18, .4, .18)); m.ball('glow', .07, .12, -.2, 1.33, 6, (1, .3, .08)); out.append(m)
    m = Model('spotlight'); m.lathe('hull', [(0, 0), (.6, 0), (.6, .12), (.15, .14), (.12, .9), (0, .9)], 12, tint=DG); m.lathe('hull', [(0, -.5), (.4, -.45), (.52, .3), (.56, .32)], 16, 0, 0, 1.3, rx=PI / 2, tint=(.4, .42, .4)); m.lathe('glow', [(.5, .28), (0, .3)], 16, 0, 0, 1.3, rx=PI / 2, tint=(1, .97, .85)); out.append(m); return out
# ================= 自転車（部品） =================
def bike():
    c, k, al = (.13, .3, .52), (.1, .1, .11), (.8, .81, .82); out = []; m = Model('bike_wheel')           # 車輪。中心が原点
    m.tube('vc', [(0, math.cos(a) * .32, math.sin(a) * .32) for a in np.linspace(0, 2 * PI, 33)], .017, 6, k).tube('chrome', [(0, math.cos(a) * .302, math.sin(a) * .302) for a in np.linspace(0, 2 * PI, 33)], .009, 5, al); m.tube('chrome', [(-.045, 0, 0), (.045, 0, 0)], .02, 8, al)
    for i in range(28): a = i / 28 * 2 * PI; s = 1 if i % 2 else -1; o = .35 if i % 4 < 2 else -.35; m.tube('chrome', [(s * .03, math.cos(a + o) * .02, math.sin(a + o) * .02), (0, math.cos(a) * .3, math.sin(a) * .3)], .0016, 3, al)
    out.append(m); m = Model('bike_frame'); F = lambda *p, r=.016, t=c, mt='gloss': m.tube(mt, p, r, 8, t)       # 後輪軸(0,.52,.33) クランク(0,.08,.29) 前輪軸(0,-.56,.33)
    F((0, -.375, .8), (0, -.33, .62), r=.019); F((0, -.36, .75), (0, -.25, .45), (0, -.08, .31), (0, .08, .29), r=.017); F((0, -.345, .66), (0, -.2, .42), (0, 0, .33), (0, .17, .47), r=.012); F((0, .08, .29), (0, .235, .74), r=.017); F((0, .2, .64), (0, .235, .86), r=.013, t=al, mt='chrome')
    for s in (-1, 1): F((s * .02, .1, .29), (s * .05, .52, .33), r=.009); F((s * .015, .215, .67), (s * .05, .52, .33), r=.008); m.tube('chrome', [(s * .09, .52, .33), (s * .09, .74, .70)], .005, 4, al).tube('chrome', [(s * .09, .36, .71), (s * .09, .78, .71)], .006, 5, al)
    [m.tube('chrome', [(-.09, y, .71), (.09, y, .71)], .005, 4, al) for y in (.36, .5, .64, .78)]; arc = lambda cy, r, a0, a1: [(0, cy + math.cos(a) * r, .33 + math.sin(a) * r) for a in np.linspace(a0, a1, 14)]
    for q in (arc(.52, .362, -.1, 2.6),):
        for a, b in zip(q, q[1:]): m.poly('chrome', [(-.028, a[1], a[2]), (.028, a[1], a[2]), (.028, b[1], b[2]), (-.028, b[1], b[2])], None, al).poly('chrome', [(-.028, b[1], b[2] - .002), (.028, b[1], b[2] - .002), (.028, a[1], a[2] - .002), (-.028, a[1], a[2] - .002)], None, al)
    m.lathe('vc', [(0, -.045), (.05, -.035), (.085, 0), (.05, .02), (0, .025)], 14, 0, .27, .885, tint=k, sy=1.35).ball('vc', .035, 0, .14, .885, 8, k, sy=2.4, sz=.7); m.box('gloss', .016, .47, .075, .05, .3, .315, rx=-.09, tint=(.16, .16, .17)); m.ball('gloss', .022, 0, .8, .62, 6, (.85, .08, .05)); m.tube('chrome', [(-.05, .52, .33), (-.13, .58, .03)], .008, 4, al); out.append(m)
    m = Model('bike_handle')            # 前輪・かご・ハンドル。操舵の軸は (0,-.375,.8) を通る
    [m.tube('gloss', [(s * .03, -.40, .66), (s * .045, -.46, .55), (s * .05, -.56, .33)], .011, 6, c) for s in (-1, 1)]; m.tube('gloss', [(-.03, -.40, .66), (.03, -.40, .66)], .012, 6, c).tube('chrome', [(0, -.40, .66), (0, -.36, .93)], .013, 8, al); [m.tube('chrome', [(0, -.36, .93), (s * .12, -.38, .97), (s * .22, -.33, 1.0), (s * .255, -.2, .995), (s * .26, -.12, .985)], .011, 6, al).tube('vc', [(s * .255, -.2, .995), (s * .26, -.08, .98)], .017, 8, k).tube('chrome', [(s * .24, -.27, .985), (s * .25, -.16, .96)], .005, 4, al) for s in (-1, 1)]
    q = [(0, -.56 + math.cos(a) * .36, .33 + math.sin(a) * .36) for a in np.linspace(.35, PI - .1, 14)]; [m.poly('chrome', [(-.026, a[1], a[2]), (.026, a[1], a[2]), (.026, b[1], b[2]), (-.026, b[1], b[2])], None, al).poly('chrome', [(-.026, b[1], b[2] - .002), (.026, b[1], b[2] - .002), (.026, a[1], a[2] - .002), (-.026, a[1], a[2] - .002)], None, al) for a, b in zip(q, q[1:])]
    for z, sc in ((.72, .82), (.78, .88), (.84, .93), (.90, .97), (.95, 1.0)): x, y0, y1 = .165 * sc, -.60 - .13 * sc, -.60 + .13 * sc; m.tube('chrome', [(-x, y0, z), (x, y0, z), (x, y1, z), (-x, y1, z), (-x, y0, z)], .004 if z < .95 else .007, 4, al)
    [m.tube('chrome', [(a * .165 * .82, -.6 + b * .13 * .82, .72), (a * .165, -.6 + b * .13, .95)], .003, 3, al) for a, b in [(x, y) for x in np.linspace(-1, 1, 9) for y in (-1, 1)] + [(x, y) for y in np.linspace(-1, 1, 7)[1:-1] for x in (-1, 1)]]; [m.tube('chrome', [(x, -.6 - .1, .72), (x, -.6 + .1, .72)], .003, 3, al) for x in np.linspace(-.13, .13, 7)]; m.lathe('chrome', [(0, -.05), (.035, -.03), (.045, .02), (0, .02)], 10, 0, -.71, .64, rx=PI / 2, tint=al).ball('chrome', .028, .1, -.36, .985, 8, al); out.append(m)
    m = Model('bike_crank')              # クランク。ペダルは別（いつも水平）
    m.lathe('chrome', [(.03, -.004), (.088, -.004), (.09, 0), (.088, .004), (.03, .004)], 26, .045, 0, 0, ry=PI / 2, tint=al); m.tube('chrome', [(-.07, 0, 0), (.07, 0, 0)], .013, 8, al); [m.tube('chrome', [(s * .07, 0, 0), (s * .085, 0, s * .16)], [.012, .009], 6, al) for s in (-1, 1)]; out.append(m)
    m = Model('bike_pedal'); m.box('vc', .085, .085, .022, 0, 0, 0, tint=k).box('gloss', .085, .006, .016, 0, -.044, 0, tint=(.95, .5, .1)).box('gloss', .085, .006, .016, 0, .044, 0, tint=(.95, .5, .1)); out.append(m); return out
# ================= 村 =================
def village():
    out = []; W = (.8, .66, .5); m = Model('azumaya'); [m.box('wood', .16, .16, 2.5, sx * 1.5, sy * 1.5, 1.35, tint=W).lathe('stone', [(.2, 0), (.17, .14), (0, .14)], 8, sx * 1.5, sy * 1.5, 0) for sx in (-1, 1) for sy in (-1, 1)]; [m.box('wood', 3.3, .13, .2, 0, s * 1.5, 2.5, tint=W).box('wood', .13, 3.3, .2, s * 1.5, 0, 2.5, tint=W) for s in (-1, 1)]
    A, Z, H = 2.35, 2.55, 3.75
    for r in range(4): a, b = V3((math.cos(r * PI / 2) - math.sin(r * PI / 2), math.sin(r * PI / 2) + math.cos(r * PI / 2), 0)) * A, V3((-math.cos(r * PI / 2) - math.sin(r * PI / 2), -math.sin(r * PI / 2) + math.cos(r * PI / 2), 0)) * A; a.z = b.z = Z; t = V3((0, 0, H)); a2, b2 = a.lerp(t, .5) - V3((0, 0, .1)), b.lerp(t, .5) - V3((0, 0, .1)); m.quad('boards', a, b, b2, a2, (.62, .5, .4), 1.2).poly('boards', [a2, b2, t], None, (.62, .5, .4)); m.poly('wood', [a2 - V3((0, 0, .06)), b2 - V3((0, 0, .06)), b - V3((0, 0, .06)), a - V3((0, 0, .06))], None, (.5, .42, .34)).poly('wood', [a2 - V3((0, 0, .06)), t - V3((0, 0, .06)), b2 - V3((0, 0, .06))], None, (.5, .42, .34)); m.tube('wood', [a, a2, t], .06, 5, W)
    m.lathe('copper', [(.2, 0), (.22, .1), (.08, .3), (0, .42)], 8, 0, 0, H - .08); [m.box('wood', 2.7, .4, .07, 0, 1.25, .46, tint=W), m.box('wood', .4, 2.4, .07, -1.25, 0, .46, tint=W), m.box('wood', .4, 2.4, .07, 1.25, 0, .46, tint=W)]; [m.box('wood', .1, .34, .44, x, y, .22, tint=W) for x, y in ((-1, 1.25), (1, 1.25), (-1.25, -.9), (1.25, -.9))]; m.box('wood', 1.2, .8, .07, 0, 0, .7, tint=W).box('wood', .12, .12, .66, 0, 0, .33, tint=W); out.append(m)
    m = Model('ohaka'); rr = np.random.default_rng(4)
    for i in range(7): x, y = (i % 4) * 1.5 - 2.2, (i // 4) * 1.7 - .6; g = float(rr.uniform(.72, 1)); t = (g,) * 3; m.box('stone', .95, .95, .2, x, y, .1, tint=t).box('stone', .66, .66, .24, x, y, .32, tint=t).box('stone', .46, .46, .2, x, y, .54, tint=t).box('stone', .3, .3, .75, x, y, 1.0, tint=t); [m.cyl('stone', .035, .22, x + s * .24, y - .3, .54, 6, tint=t) for s in (-1, 1)]; [cards(m, 'leaf', (x + s * .24, y - .3, .78), .22, 2, (x, y, .5), flat=1) for s in (-1, 1)]
    out.append(m); m = Model('teahedge'); L = 4.0; n = 9; rr = np.random.default_rng(6)            # 茶の木の列（4m）
    for i in range(n - 1):
        x0, x1 = -L / 2 + L * i / (n - 1), -L / 2 + L * (i + 1) / (n - 1)
        for j in range(7): a0, a1 = PI * j / 7, PI * (j + 1) / 7; f = lambda a, x: (x, -math.cos(a) * .62, math.sin(a) ** .7 * .72); q = [f(a0, x0), f(a0, x1), f(a1, x1), f(a1, x0)]; g = lambda a: .35 + .75 * math.sin(a); m.poly('teatop', q, [(p[0] / 1.2, j / 4 + (0 if k in (0, 1) else .25)) for k, p in enumerate(q)], [(g(a0) * .8, g(a0), g(a0) * .7)] * 2 + [(g(a1) * .8, g(a1), g(a1) * .7)] * 2, [(0, -math.cos(a), math.sin(a) + .2) for a in (a0, a0, a1, a1)])
    for i in range(30): a = rr.uniform(.35, PI - .35); x = rr.uniform(-L / 2, L / 2); p = V3((x, -math.cos(a) * .6, math.sin(a) ** .7 * .7)); cards(m, 'leaf', p, .42, 1, (x, 0, .1), flat=.5)
    out.append(m); return out
G = dict(kaiju=kaiju, hornet=hornet, mecha=mecha, skel=skeleton, orochi=orochi, tako=tako, kage=shadow, meteor=meteor, props=props, bike=bike, village=village)
NOAO = ('meteor', 'hornetwing', 'lightstick', 'ofuda', 'bike_wheel', 'kage', 'kageking', 'kagearm')
if __name__ == '__main__':
    reset(); only = sys.argv[1:]; ms = [m for k, f in G.items() if not only or k in only for m in f()]
    big = ('kaiju', 'fortress', 'tako_head', 'ribcage', 'skull', 'bonearm', 'bonehand', 'orochi', 'mecha', 'tako')
    for m in ms: m.finish(ao=0 if m.name in NOAO else .85, dist=3.0 if m.name.startswith(big) else .8, ground=m.name in ('azumaya', 'ohaka', 'teahedge', 'taiko', 'taru', 'katoributa'))
    if not only: export(os.path.join(ROOT, 'assets', 'models3.glb')); sys.exit()
    s = bpy.context.scene; sun(3.2, (.8, .25, .5), .05); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .85, 1); ims = []
    for mt in bpy.data.materials:
        mt.use_nodes = True; n = mt.node_tree; b = n.nodes['Principled BSDF']; a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; n.links.new(a.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .4
        if mt.name == 'glow': n.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 2
    obs = [bpy.data.objects[m.name] for m in ms]
    for o in obs: o.hide_render = True
    for o in obs:
        o.hide_render = False; bb = np.array([c[:] for c in o.bound_box]); c = bb.mean(0); r = np.linalg.norm(bb.max(0) - bb.min(0)); e, z = .22, .65; dv = np.array([math.sin(z) * math.cos(e), -math.cos(z) * math.cos(e), math.sin(e)]); L = c + dv * r * 3; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); cam.location = L; cam.rotation_euler = Vector(-dv).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 105; cam.data.clip_end = 2000; s.camera = cam; ims.append(shoot(320, 320, 12)[..., :3]); o.hide_render = True
    n = 6; ims += [np.ones_like(ims[0])] * (-len(ims) % n); Image.fromarray((np.clip(np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]), 0, 1) * 255).astype(np.uint8)).save(os.environ.get('PREVIEW', '/tmp/m3.png'))
