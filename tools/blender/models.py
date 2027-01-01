"""建物・木・小物を作り、影の濃さ(AO)を頂点色に焼いて assets/models.glb に書き出す。
座標は Blender 式: x=右, y=奥(ゲームでは -z), z=上。正面は -y。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Matrix, Vector, Euler
R = np.random.default_rng(11); PI = math.pi
SCALE = dict(wood=1.0, boards=1.5, plaster=3, thatch=2.0, kawara=1.8, stone=1.5, masonry=2.2, concrete=2.5, tin=1.6, paint=1.2, bark=1.0, dirt=3)
WHITE = (1, 1, 1)

# 絵を はらない 材質。UV を 0 に そろえると、同じ 頂点が まとまって ファイルが 小さく なる
PLAIN = {'vc', 'gloss', 'carbody', 'carglass', 'glass2', 'chrome', 'glow', 'winsky', 'glowbox', 'hull', 'glassufo', 'vinyl', 'cloth', 'net'}
class Model:
    def __init__(s, name): s.name, s.p, s.stack = name, [], [Matrix()]
    def push(s, x=0, y=0, z=0, rx=0, ry=0, rz=0): s.stack.append(s.stack[-1] @ Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4()); return s
    def pop(s): s.stack.pop(); return s
    def poly(s, mat, pts, uv=None, tint=WHITE, smooth=None):
        m = s.stack[-1]; w = [m @ Vector(p) for p in pts]
        if uv is None:
            a = Vector(pts[1]) - Vector(pts[0]); n = a.cross(Vector(pts[-1]) - Vector(pts[0])); n.normalize(); a.normalize(); b = n.cross(a); k = SCALE.get(mat, 1); uv = [((Vector(p)).dot(a) / k, Vector(p).dot(b) / k) for p in pts]
        nn = None if smooth is None else [(m.to_3x3() @ Vector(q)).normalized() for q in smooth]
        s.p.append((mat, w, uv, tint if isinstance(tint, list) else [tint] * len(pts), nn)); return s
    def quad(s, mat, a, b, c, d, tint=WHITE, seg=1.3, uv=None):
        """大きな面は影をきれいに焼くために分割"""
        a, b, c, d = map(Vector, (a, b, c, d)); nu = max(1, math.ceil(max((b - a).length, (c - d).length) / seg)); nv = max(1, math.ceil(max((d - a).length, (c - b).length) / seg))
        P = lambda u, v: (a.lerp(b, u)).lerp(d.lerp(c, u), v); k = SCALE.get(mat, 1); U = (b - a).length / k; V = (d - a).length / k; o = (round(a.x * 7.3 + a.z * 3.1, 2) % 1, round(a.y * 5.7 + a.x * 1.3, 2) % 1) if mat not in ('kawara', 'thatch', 'vending') else (0, 0)
        for i in range(nu):
            for j in range(nv):
                q = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
                s.poly(mat, [P(*t) for t in q], [(o[0] + t[0] * U, o[1] + t[1] * V) if uv is None else (uv[0] + t[0] * (uv[2] - uv[0]), uv[1] + t[1] * (uv[3] - uv[1])) for t in q], tint)
        return s
    def box(s, mat, w, d, h, x=0, y=0, z=0, rx=0, ry=0, rz=0, tint=WHITE, seg=1.3, faces='xXyYzZ', k=.07):
        """中心座標。木目が長い辺にそうようにUVを決める"""
        t = tuple(np.clip(np.array(tint) * (1 + R.normal(0, k)), 0, 1)); s.push(x, y, z, rx, ry, rz); w, d, h = w / 2, d / 2, h / 2; o = R.uniform(0, 1, 2)
        F = dict(y=((-w, -d, -h), (w, -d, -h), (w, -d, h), (-w, -d, h)), Y=((w, d, -h), (-w, d, -h), (-w, d, h), (w, d, h)), x=((-w, d, -h), (-w, -d, -h), (-w, -d, h), (-w, d, h)), X=((w, -d, -h), (w, d, -h), (w, d, h), (w, -d, h)), Z=((-w, -d, h), (w, -d, h), (w, d, h), (-w, d, h)), z=((-w, d, -h), (w, d, -h), (w, -d, -h), (-w, -d, -h)))
        for f in faces:
            a, b, c, e = map(Vector, F[f])
            if mat in ('wood', 'boards') and (b - a).length > (e - a).length: a, b, c, e = b, c, e, a
            sc = SCALE.get(mat, 1); U, V = (b - a).length / sc, (e - a).length / sc; nu = max(1, math.ceil((b - a).length / seg)); nv = max(1, math.ceil((e - a).length / seg))
            for i in range(nu):
                for j in range(nv):
                    q = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
                    s.poly(mat, [(a.lerp(b, u)).lerp(e.lerp(c, u), v) for u, v in q], [(o[0] + u * U, o[1] + v * V) for u, v in q], t)
        return s.pop()
    def lathe(s, mat, prof, n=12, x=0, y=0, z=0, rx=0, ry=0, rz=0, tint=WHITE, sx=1, sy=1, jitter=0):
        """(半径,高さ)の並びを回転させた形"""
        s.push(x, y, z, rx, ry, rz); k = SCALE.get(mat, 1); L = 0; rm = max(p[0] for p in prof); reps = max(1, round(2 * PI * rm / k)); J = R.normal(0, jitter, (len(prof), n)) if jitter else None
        for i in range(len(prof) - 1):
            (r0, z0), (r1, z1) = prof[i], prof[i + 1]; dl = math.hypot(r1 - r0, z1 - z0); nz, nr = (r0 - r1) / (dl + 1e-9), (z1 - z0) / (dl + 1e-9)
            for j in range(n):
                a0, a1 = 2 * PI * j / n, 2 * PI * (j + 1) / n; j1 = (j + 1) % n; g = lambda r, i, jj: r * (1 + (J[i][jj] if jitter else 0)); P = lambda r, a, zz: (math.cos(a) * r * sx, math.sin(a) * r * sy, zz)
                q = [P(g(r0, i, j), a0, z0), P(g(r0, i, j1), a1, z0), P(g(r1, i + 1, j1), a1, z1), P(g(r1, i + 1, j), a0, z1)]; nn = [(math.cos(a) * nr, math.sin(a) * nr, nz + 1e-6) for a in (a0, a1, a1, a0)]; uv = [(j / n * reps, L / k), ((j + 1) / n * reps, L / k), ((j + 1) / n * reps, (L + dl) / k), (j / n * reps, (L + dl) / k)]
                if r1 < 1e-6: q, nn, uv = q[:3], nn[:3], uv[:3]
                elif r0 < 1e-6: q, nn, uv = [q[0], q[2], q[3]], [nn[0], nn[2], nn[3]], [uv[0], uv[2], uv[3]]
                s.poly(mat, q, uv, tint, nn)
            L += dl
        return s.pop()
    def cyl(s, mat, r, h, x=0, y=0, z=0, n=10, r2=None, tint=WHITE, rx=0, ry=0, rz=0): r2 = r if r2 is None else r2; return s.lathe(mat, [(0, -h / 2), (r, -h / 2), (r, -h / 2 + 1e-4), (r2, h / 2 - 1e-4), (r2, h / 2), (0, h / 2)], n, x, y, z, rx, ry, rz, tint)
    def ball(s, mat, r, x=0, y=0, z=0, n=10, tint=WHITE, sx=1, sy=1, sz=1, jitter=0): return s.lathe(mat, [(math.sin(PI * i / (n // 2 + 1)) * r, -math.cos(PI * i / (n // 2 + 1)) * r * sz) for i in range(n // 2 + 2)], n, x, y, z, tint=tint, sx=sx, sy=sy, jitter=jitter)
    def tube(s, mat, pts, rad, n=6, tint=WHITE):
        pts = [Vector(p) for p in pts]; rad = [rad] * len(pts) if np.isscalar(rad) else rad; L = 0; rings = []; k = SCALE.get(mat, 1); u = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = (t.cross(Vector((0, 0, 1)) if abs(t.z) < .95 else Vector((1, 0, 0))) if u is None else u - t * u.dot(t)).normalized(); w = t.cross(u); L += (p - pts[i - 1]).length if i else 0
            rings.append([(p + (u * math.cos(a) + w * math.sin(a)) * rad[i], u * math.cos(a) + w * math.sin(a), L / k) for a in (2 * PI * j / n for j in range(n + 1))])
        reps = max(1, round(2 * PI * max(rad) / k))
        for A, B in zip(rings, rings[1:]):
            for j in range(n): q = [A[j], A[j + 1], B[j + 1], B[j]]; s.poly(mat, [e[0] for e in q], [(jj / n * reps, e[2]) for e, jj in zip(q, (j, j + 1, j + 1, j))], tint, [e[1] for e in q])
        return s
    def finish(s, ao=1.0, dist=3.0, ground=True):
        V, F, UV, C, N, MI, mats, custom = [], [], [], [], [], [], [], False
        for mat, w, uv, t, nn in s.p:
            if mat not in mats: mats.append(mat)
            F.append(range(len(V), len(V) + len(w))); V += [v[:] for v in w]; UV += [(0, 0)] * len(w) if mat in PLAIN else uv; C += t; MI.append(mats.index(mat)); fn = (w[1] - w[0]).cross(w[-1] - w[0]).normalized()[:]; N += [n[:] for n in nn] if nn else [fn] * len(w)
        V = np.array(V); N = np.array(N); ob = mesh(s.name, V, F, np.ones((len(V), 3))); me = ob.data; me.materials.clear()
        for m in mats: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
        me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', [True] * len(F))
        ul = me.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', np.array(UV, np.float32).ravel()); me.normals_split_custom_set(N.tolist())
        shade = np.ones(len(V))
        if ao:                              # 半球に光線を飛ばして、すきま・軒下を暗くする
            from mathutils.bvhtree import BVHTree
            vv = V.tolist(); ff = [list(f) for f, (m, *_) in zip(F, s.p) if m not in ('leaf', 'cedar', 'bamboo', 'sunflower', 'ajisai', 'glass', 'carglass')]
            if ground: i = len(vv); vv += [(-60, -60, V[:, 2].min() - .001), (60, -60, V[:, 2].min() - .001), (60, 60, V[:, 2].min() - .001), (-60, 60, V[:, 2].min() - .001)]; ff.append([i, i + 1, i + 2, i + 3])
            t = BVHTree.FromPolygons(vv, ff); n = 28; i = np.arange(n) + .5; ph = np.arccos(np.sqrt(1 - i / n)); th = PI * (1 + 5 ** .5) * i; dirs = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]; cache = {}
            fc = np.zeros_like(V)
            for f in F: fc[list(f)] = V[list(f)].mean(0)
            for q in range(len(V)):
                key = tuple(np.round(np.r_[V[q], N[q]], 2))
                if key not in cache:
                    nn = N[q]; a = np.cross(nn, [0, 0, 1] if abs(nn[2]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a) + 1e-9; b = np.cross(nn, a); D = dirs @ np.array([a, b, nn]); o = Vector(V[q] + (fc[q] - V[q]) * .06 + nn * .012); h = 0
                    for d in D:
                        r = t.ray_cast(o, Vector(d), dist)
                        if r[0] is not None: h += 1 - (r[3] / dist) ** .7
                    cache[key] = 1 - h / n
                shade[q] = cache[key]
            shade = 1 - ao * (1 - shade) * .72
        col = np.array(C) ** 1.35 * shade[:, None]
        a = me.color_attributes['Col']; a.data.foreach_set('color', np.c_[col, np.ones(len(V))].astype(np.float32).ravel()); me.color_attributes.active_color = a
        print(s.name, len(V), 'verts', mats, flush=True); return ob

# ================= 部品 =================
def shoji(m, x, z, w, h, y=0):
    m.quad('shoji', (x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h), (.97, .94, .86), 1); d = (.62, .5, .4)
    for u in (-.5, .5): m.box('wood', .05, .05, h, x + u * (w - .05), y - .01, z + h / 2, tint=d, faces='xXy')
    for v in (.02, .3, 1 - .02): m.box('wood', w, .05, .05, x, y - .01, z + h * v, tint=d, faces='yzZ')
    m.box('boards', w - .08, .03, h * .27, x, y - .01, z + h * .16, tint=(.75, .62, .5), faces='y')
    for u in (-.17, .17): m.box('wood', .018, .02, h * .68, x + u * w, y - .012, z + h * .65, tint=d, faces='xXy')
    for v in (.48, .65, .82): m.box('wood', w, .02, .018, x, y - .012, z + h * v, tint=d, faces='yzZ')
def glassdoor(m, x, z, w, h, y=0):
    m.quad('glass', (x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h), (.5, .55, .55), 1); d = (.8, .66, .52)
    for u in (-.5, 0, .5): m.box('wood', .06, .05, h, x + u * (w - .06), y - .01, z + h / 2, tint=d, faces='xXy')
    for v in (.015, .35, .67, .985): m.box('wood', w, .05, .06, x, y - .01, z + h * v, tint=d, faces='yzZ')
def tiled_gable(m, w, d, z, rise, x=0, y=0, mat='kawara', th=.16, curve=.12):
    """切妻。棟はx方向。軒が少し反る"""
    m.push(x, y, z); N = 5
    for s in (-1, 1):
        P = [(s * d / 2 * (1 - t), rise * (t ** 1.0) - curve * math.sin(PI * t)) for t in np.linspace(0, 1, N + 1)]; L = 0
        for (y0, z0), (y1, z1) in zip(P, P[1:]):
            dl = math.hypot(y1 - y0, z1 - z0); nx = max(1, round(w / 1.8)); 
            for i in range(nx):
                xa, xb = -w / 2 + w * i / nx, -w / 2 + w * (i + 1) / nx
                q = [(xa, y0, z0), (xb, y0, z0), (xb, y1, z1), (xa, y1, z1)]; uv = [(xa / 1.8, L / 1.8), (xb / 1.8, L / 1.8), (xb / 1.8, (L + dl) / 1.8), (xa / 1.8, (L + dl) / 1.8)]
                if s < 0: m.poly(mat, q, uv); 
                else: m.poly(mat, [q[1], q[0], q[3], q[2]], [(-uv[1][0], uv[1][1]), (-uv[0][0], uv[0][1]), (-uv[3][0], uv[3][1]), (-uv[2][0], uv[2][1])])
                qq = [(a, b, c - th) for a, b, c in q]; m.poly('boards', [qq[1], qq[0], qq[3], qq[2]] if s < 0 else qq, None, (.6, .5, .42))
            for e in (-1, 1): a, b = ((e * w / 2, y0, z0), (e * w / 2, y1, z1)); q = [(a[0], a[1], a[2] - th * 1.5), (b[0], b[1], b[2] - th * 1.5), b, a]; m.poly('wood', q if (e * s) < 0 else q[::-1], None, (.6, .5, .4))
            L += dl
        y0, z0 = P[0]; a, b = (-w / 2, y0, z0 - th), (w / 2, y0, z0 - th); q = [a, b, (w / 2, y0, z0 + .02), (-w / 2, y0, z0 + .02)]; m.poly('stone', q if s < 0 else [q[1], q[0], q[3], q[2]], None, (.5, .52, .55))
        if mat == 'kawara':                    # 軒先の丸瓦
            for i in range(int(w / .3)): m.lathe('stone', [(.055, 0), (.055, .07), (0, .07)], 6, -w / 2 + .24 + i * .3, y0, z0 + .03, PI / 2 if s < 0 else -PI / 2, tint=(.5, .53, .56))
    if mat == 'kawara':
        for k, (ww, hh) in enumerate(((.42, .12), (.34, .12), (.28, .12))): m.box('stone', w + .1, ww, hh, 0, 0, rise + .05 + k * .11, tint=(.5, .53, .56))
        m.lathe('stone', [(.13, 0), (.13, w + .2)], 8, -w / 2 - .1, 0, rise + .38, 0, PI / 2, 0, (.46, .49, .52))
        for e in (-1, 1): m.box('stone', .14, .5, .6, e * (w / 2 + .1), 0, rise + .22, tint=(.42, .45, .48)).box('stone', .12, .26, .24, e * (w / 2 + .12), 0, rise + .58, tint=(.42, .45, .48))
    m.pop()
def skirt(m, w0, d0, w1, d1, z0, z1, mat='kawara', x=0, y=0):
    """下屋（四方にまわる庇）"""
    m.push(x, y, 0); A = [(-w0 / 2, -d0 / 2, z0), (w0 / 2, -d0 / 2, z0), (w0 / 2, d0 / 2, z0), (-w0 / 2, d0 / 2, z0)]; B = [(-w1 / 2, -d1 / 2, z1), (w1 / 2, -d1 / 2, z1), (w1 / 2, d1 / 2, z1), (-w1 / 2, d1 / 2, z1)]
    for i in range(4):
        j = (i + 1) % 4; a, b, c, e = map(Vector, (A[i], A[j], B[j], B[i])); u = (b - a).normalized(); n = max(1, round((b - a).length / 1.6)); up = ((c + e) / 2 - (a + b) / 2); L = up.length
        for k in range(n):
            q = [a.lerp(b, k / n), a.lerp(b, (k + 1) / n), e.lerp(c, (k + 1) / n), e.lerp(c, k / n)]; m.poly(mat, q, [((p - a).dot(u) / 1.8, (0 if g < 2 else L) / 1.8) for g, p in enumerate(q)]); m.poly('boards', [p - Vector((0, 0, .14)) for p in (q[1], q[0], q[3], q[2])], None, (.6, .5, .42))
        m.poly('stone', [a - Vector((0, 0, .15)), b - Vector((0, 0, .15)), b + Vector((0, 0, .03)), a + Vector((0, 0, .03))], None, (.48, .5, .53))
        if mat == 'kawara':
            m.tube('stone', [a + Vector((0, 0, .08)), e + Vector((0, 0, .1))], .11, 6, (.48, .5, .53))
            for k in range(int((b - a).length / .3)): p = a + u * (.2 + k * .3); m.push(*p, 0, 0, math.atan2(u.y, u.x)); m.lathe('stone', [(.055, 0), (.055, .07), (0, .07)], 6, 0, 0, .03, PI / 2, tint=(.5, .53, .56)); m.pop()
    m.pop()
def frame_walls(m, w, d, z0, h, front=True, tint=(1, .98, .94), bays=6):
    """真壁（柱と白壁、腰は板張り）"""
    dk = (.72, .6, .5)
    for (ax, ay, bx, by) in (((-w / 2, -d / 2, w / 2, -d / 2),) if front else ()) + ((w / 2, -d / 2, w / 2, d / 2), (w / 2, d / 2, -w / 2, d / 2), (-w / 2, d / 2, -w / 2, -d / 2)):
        L = math.hypot(bx - ax, by - ay); a = math.atan2(by - ay, bx - ax); m.push(ax, ay, z0, 0, 0, a); m.quad('plaster', (0, 0, h * .36), (L, 0, h * .36), (L, 0, h), (0, 0, h), tint); m.quad('boards', (0, -.015, 0), (L, -.015, 0), (L, -.015, h * .37), (0, -.015, h * .37), (.62, .52, .44)); n = max(2, round(L / 1.9))
        for i in range(n + 1): m.box('wood', .14, .1, h, L * i / n, -.03, h / 2, tint=dk, faces='xXy')
        for zz in (.03, h * .37, h * .74, h - .08): m.box('wood', L, .09, .1, L / 2, -.035, zz, tint=dk, faces='yzZ')
        m.pop()
def engawa(m, x, y, w, dep, z=.5):
    n = int(dep / .15)
    for i in range(n): m.box('wood', w, .142, .04, x, y - .075 - i * .15, z, tint=(.86, .72, .56), faces='xXyYZ', seg=2.2)
    m.box('wood', w, .07, .14, x, y - dep + .03, z - .09, tint=(.6, .48, .38)); k = max(2, round(w / 1.8))
    for i in range(k + 1): m.box('wood', .1, .1, z - .05, x - w / 2 + .06 + (w - .12) * i / k, y - dep + .06, z / 2 - .02, tint=(.6, .48, .38)).lathe('stone', [(.17, 0), (.15, .09), (0, .1)], 7, x - w / 2 + .06 + (w - .12) * i / k, y - dep + .06, 0)
    m.box('stone', 1.2, .45, .26, x, y - dep - .3, .13, tint=(.95, .93, .9))      # くつぬぎ石
def furin(m, x, y, z): m.ball('glass', .07, x, y, z, 8, (.7, .9, .95)).cyl('vc', .004, .25, x, y, z - .15, 4, tint=(.4, .3, .25)).box('vc', .06, .004, .16, x, y, z - .32, tint=(.85, .4, .35))

# ================= 建物 =================
def kominka():                                                     # 茅葺きの家
    m = Model('kominka'); w, d, h, z0 = 12, 7.6, 2.75, .5
    m.box('masonry', w + .5, d + .5, .3, 0, 0, .12); frame_walls(m, w, d, z0, h, False)
    ex, ew = -1.9, 7.9; dk = (.72, .6, .5)
    for i in range(4): shoji(m, ex + (i - 1.5) * ew / 4, z0 + .03, ew / 4 - .03, 1.95, -d / 2 - (.04 if i % 2 else 0))
    m.quad('plaster', (-w / 2, -d / 2, z0 + 2), (w / 2, -d / 2, z0 + 2), (w / 2, -d / 2, z0 + h), (-w / 2, -d / 2, z0 + h)).box('wood', w, .12, .16, 0, -d / 2 - .03, z0 + 2.05, tint=dk)
    glassdoor(m, 4.1, z0 - .35, 1.9, 2.35, -d / 2 - .02); m.quad('boards', (2.05, -d / 2 - .01, z0 - .3), (3.15, -d / 2 - .01, z0 - .3), (3.15, -d / 2 - .01, z0 + 2), (2.05, -d / 2 - .01, z0 + 2), (.7, .58, .48)).quad('boards', (5.05, -d / 2 - .01, z0 - .3), (6, -d / 2 - .01, z0 - .3), (6, -d / 2 - .01, z0 + 2), (5.05, -d / 2 - .01, z0 + 2), (.7, .58, .48))
    for x in (-6, -3.95, -1.9, .1, 2.05, 3.15, 5.05, 6): m.box('wood', .16, .16, h + .5, x, -d / 2, h / 2 + .2, tint=dk, faces='xXy')
    engawa(m, ex, -d / 2 - .02, ew + .1, 1.25)
    for i in range(4): m.box('wood', .13, .13, 2.6, ex + (i / 3 - .5) * ew, -d / 2 - 1.2, 1.3 + .25, tint=dk)
    m.box('wood', ew + .3, .14, .18, ex, -d / 2 - 1.2, 2.75, tint=dk)
    # 茅葺き屋根：厚い軒、ふくらんだ面、入母屋の棟
    W, D, zb, H = w + 3.0, d + 4.0, 2.75, 5.3; prof = [(0, 0), (.02, .55), (.25, 1.6), (.5, 2.85), (.75, 4.15), (1, H)]; rl = 6.2; n = 5
    def ring(t, zz, grow=0):
        rx = (W / 2) * (1 - t) + (rl / 2) * t + grow; ry = (D / 2) * (1 - t) + .12 * t + grow; e = 2.6 + 4 * t; out = []
        for a in np.linspace(0, 2 * PI, 41)[:-1]: c, s = math.cos(a), math.sin(a); out.append(Vector((math.copysign(abs(c) ** (2 / e), c) * rx, math.copysign(abs(s) ** (2 / e), s) * ry, zb + zz)))
        return out
    rr = [ring(t, zz) for t, zz in prof]; Ls = [0]
    for i in range(1, len(prof)): Ls.append(Ls[-1] + math.hypot((prof[i][0] - prof[i - 1][0]) * D / 2, prof[i][1] - prof[i - 1][1]))
    per = [0]
    for j in range(40): per.append(per[-1] + (rr[1][(j + 1) % 40] - rr[1][j]).length)
    per = [p * round(per[-1] / 2) * 2 / per[-1] / 2 for p in per]; cen = Vector((0, 0, zb))
    for i in range(len(rr) - 1):
        for j in range(40):
            k = (j + 1) % 40; q = [rr[i][j], rr[i][k], rr[i + 1][k], rr[i + 1][j]]; nn = []
            for ii, jj in ((i, j), (i, k), (i + 1, k), (i + 1, j)):
                a, b = rr[ii][(jj + 1) % 40] - rr[ii][jj - 1], rr[min(ii + 1, len(rr) - 1)][jj] - rr[max(ii - 1, 0) if ii != 1 else 1][jj]; v = a.cross(b); nn.append(v.normalized() if v.length > 1e-6 else Vector((0, 0, 1)))
            m.poly('thatch', q, [(per[j], Ls[i] / 2), (per[j + 1], Ls[i] / 2), (per[j + 1], Ls[i + 1] / 2), (per[j], Ls[i + 1] / 2)], (.8, .74, .62) if i == 0 else WHITE, nn)
    inner = [Vector((v.x * .84, v.y * .8, zb + .28)) for v in rr[0]]
    for j in range(40): k = (j + 1) % 40; m.poly('thatch', [rr[0][k], rr[0][j], inner[j], inner[k]], [(per[j + 1], .7), (per[j], .7), (per[j], 0), (per[j + 1], 0)], (.6, .5, .38))
    m.poly('boards', [v - Vector((0, 0, .02)) for v in inner[::-1]], None, (.5, .42, .34))
    m.lathe('thatch', [(.34, 0), (.4, .1), (.4, rl + .5), (.34, rl + .6)], 10, -rl / 2 - .3, 0, zb + H + .02, 0, PI / 2, 0, (.75, .68, .55)); 
    for i in range(6): x = (i - 2.5) * 1.08; m.tube('wood', [(x, -.75, zb + H - .75), (x, -.12, zb + H + .52), (x + .1, .18, zb + H + .72)], .07, 6, (.7, .6, .5)).tube('wood', [(x + .1, .75, zb + H - .75), (x + .1, .12, zb + H + .52), (x, -.18, zb + H + .72)], .07, 6, (.7, .6, .5))
    m.tube('wood', [(-rl / 2 - .2, 0, zb + H + .46), (rl / 2 + .2, 0, zb + H + .46)], .06, 6, (.8, .7, .55)); furin(m, ex + 2.6, -d / 2 - 1.15, 2.6); return m
def tiled_house(name, two):
    m = Model(name); w, d, z0 = 12, 7.6, .45; h = 2.7; dk = (.66, .54, .45)
    m.box('concrete', w + .3, d + .3, .4, 0, 0, .18); frame_walls(m, w, d, z0, h, False, (1, 1, .98) if two else (.93, .86, .74)); ex, ew = -1.9, 7.6
    m.quad('plaster', (-w / 2, -d / 2, z0 + 2), (w / 2, -d / 2, z0 + 2), (w / 2, -d / 2, z0 + h), (-w / 2, -d / 2, z0 + h)).quad('boards', (-6, -d / 2, z0), (-5.7, -d / 2, z0), (-5.7, -d / 2, z0 + 2), (-6, -d / 2, z0 + 2), dk).quad('boards', (1.9, -d / 2, z0 - .2), (6, -d / 2, z0 - .2), (6, -d / 2, z0 + 2), (1.9, -d / 2, z0 + 2), (.7, .58, .48))
    for i in range(4): (glassdoor if two else shoji)(m, ex + (i - 1.5) * ew / 4, z0 + .03, ew / 4 - .03, 1.95, -d / 2 - (.05 if i % 2 else .01))
    glassdoor(m, 4.1, z0 - .3, 1.8, 2.3, -d / 2 - .05)
    for x in (-6, -5.7, -1.9, 1.95, 3.1, 5.1, 6): m.box('wood', .14, .14, h + .3, x, -d / 2, h / 2 + .3, tint=dk, faces='xXy')
    m.box('wood', w, .1, .14, 0, -d / 2 - .03, z0 + 2.05, tint=dk); engawa(m, ex, -d / 2 - .04, ew, 1.05)
    if two:
        skirt(m, w + 3.2, d + 3.4, w - 2.6, d - 1.2, 2.95, 4.05); W2, D2 = w - 2.4, d - 1; m.push(0, 0, 3.6); frame_walls(m, W2, D2, 0, 2.7, True, (1, 1, .98))
        for x in (-2.6, .9): glassdoor(m, x, .95, 2.6, 1.3, -D2 / 2 - .06)
        for i in range(24): m.box('wood', .03, .03, .6, -4.1 + i * .27, -D2 / 2 - .45, .75, tint=(.5, .42, .35), faces='xXy')
        m.box('wood', 6.6, .06, .06, -.95, -D2 / 2 - .45, 1.06, tint=(.5, .42, .35)).box('wood', 6.6, .5, .05, -.95, -D2 / 2 - .25, .44, tint=(.5, .42, .35)); m.pop(); tiled_gable(m, W2 + 1.7, D2 + 2.4, 6.15, 2.1); gx, gd, gz, rise = W2 / 2, D2, 6.2, 1.55
    else: skirt(m, w + 3, d + 3.2, w - 1.6, d * .62, 2.95, 4.15); tiled_gable(m, w - 1.0, d * .62 + .7, 4.05, 1.75); gx, gd, gz, rise = w / 2 - 1, d * .5, 4.05, 1.4
    for e in (-1, 1): q = [(e * gx, -gd / 2, gz), (e * gx, gd / 2, gz), (e * gx, 0, gz + rise)]; m.poly('plaster', q if e > 0 else [q[1], q[0], q[2]]); m.box('wood', .08, gd, .14, e * (gx + .02), 0, gz + .05, tint=dk).box('wood', .1, .16, rise, e * (gx + .02), 0, gz + rise / 2, tint=dk)
    # 室外機・雨どい・ガスボンベなど暮らしの物
    m.box('vc', .8, .32, .6, 5, d / 2 + .35, .35, tint=(.82, .82, .78)).cyl('vc', .25, .02, 5.1, d / 2 + .53, .37, 12, rx=PI / 2, tint=(.25, .25, .25)); [m.cyl('vc', .17, 1.1, -5 + i * .4, d / 2 + .3, .6, 10, tint=(.72, .74, .74)) for i in range(2)]
    m.tube('vc', [(-w / 2 - .05, -d / 2 - .08, .1), (-w / 2 - .05, -d / 2 - .08, 2.7)], .035, 6, (.4, .3, .24)); return m
def dagashi():
    m = Model('dagashi'); w, d = 9, 7; dk = (.62, .5, .42); m.box('concrete', w, d, .14, 0, 0, .07)
    for a, b, c, e in (((w / 2, -d / 2), (w / 2, d / 2), 0, 0), ((w / 2, d / 2), (-w / 2, d / 2), 0, 0), ((-w / 2, d / 2), (-w / 2, -d / 2), 0, 0)): m.quad('boards', (*a, .1), (*b, .1), (*b, 3.1), (*a, 3.1), (.66, .56, .47)); m.quad('plaster', (a[0] * .98, a[1] * .98, .1)[:3] if 0 else (b[0] * .985, b[1] * .985, .12), (a[0] * .985, a[1] * .985, .12), (a[0] * .985, a[1] * .985, 3), (b[0] * .985, b[1] * .985, 3), (.86, .78, .62))
    m.box('boards', w, d, .1, 0, 0, 3, tint=(.5, .42, .34)); [m.box('wood', .2, .2, 3, x, -d / 2 + .1, 1.5, tint=dk) for x in (-4.4, -1.5, 1.5, 4.4)]; m.box('wood', w, .2, .3, 0, -d / 2 + .05, 2.85, tint=dk); glassdoor(m, 3.0, .14, 2.7, 2.5, -d / 2 + .2); glassdoor(m, 2.7, .14, 2.7, 2.5, -d / 2 + .3)
    m.push(0, 0, 3.1); frame_walls(m, w - .3, d - .6, 0, 2.7, True, (.95, .88, .74)); [glassdoor(m, x, .95, 2.6, 1.25, -(d - .6) / 2 - .07) for x in (-2.4, 2.4)]; m.pop(); tiled_gable(m, w + 1.5, d + 1.4, 5.65, 2.1); skirt(m, w + .9, d + 2.6, w - .6, d - .8, 2.95, 3.65)
    for e in (-1, 1): q = [(e * 4.3, -3.2, 5.7), (e * 4.3, 3.2, 5.7), (e * 4.3, 0, 7.4)]; m.poly('plaster', q if e > 0 else [q[1], q[0], q[2]], None, (.95, .88, .74))
    for i in range(18): x = -4.5 + i * .5; m.quad('vc', (x, -d / 2 - 1.75, 2.42), (x + .5, -d / 2 - 1.75, 2.42), (x + .5, -d / 2 - .1, 2.92), (x, -d / 2 - .1, 2.92), (.78, .28, .22) if i % 2 else (.92, .88, .8)).quad('vc', (x, -d / 2 - 1.76, 2.2), (x + .5, -d / 2 - 1.76, 2.2), (x + .5, -d / 2 - 1.75, 2.42), (x, -d / 2 - 1.75, 2.42), (.78, .28, .22) if i % 2 else (.92, .88, .8))
    m.quad('sign', (-3, -d / 2 - .5, 3.55), (3, -d / 2 - .5, 3.55), (3, -d / 2 - .38, 4.35), (-3, -d / 2 - .38, 4.35), uv=(0, .75, 1, 1)).box('wood', 6.1, .06, .9, 0, -d / 2 - .4, 3.95, tint=(.5, .4, .32), rx=.0)
    m.quad('sign', (-4.35, -d / 2 - .02, .9), (-3.75, -d / 2 - .02, .9), (-3.75, -d / 2 - .02, 1.8), (-4.35, -d / 2 - .02, 1.8), uv=(0, .375, .25, .75)); m.quad('sign', (4.0, -d / 2 - .02, 1.1), (4.55, -d / 2 - .02, 1.1), (4.55, -d / 2 - .02, 1.95), (4.0, -d / 2 - .02, 1.95), uv=(.25, .375, .5, .75))
    CS = [(.86, .3, .24), (.95, .74, .26), (.36, .66, .42), (.3, .54, .8), (.92, .58, .7), (.95, .92, .84), (.6, .4, .26)]
    for bx, by, bw in ((-3.2, -2.9, 2), (-.9, -2.9, 2), (-3.2, -1.3, 2), (-.9, -1.3, 2), (-2, .9, 4.4)):
        for l, (oy, z) in enumerate(((0, .5), (.35, .85))): m.box('wood', bw, .55, .05, bx, by + oy, z, tint=(.8, .66, .5)); m.box('wood', bw, .03, .1, bx, by + oy - .28, z + .05, tint=(.8, .66, .5)); [m.box('vc', .19, .3 + R.uniform(0, .15), R.uniform(.08, .22), bx - bw / 2 + .14 + i * .225, by + oy, z + .1, tint=CS[R.integers(7)], k=.15) for i in range(int(bw / .225))]
        m.box('boards', bw, .5, .5, bx, by + .2, .3, tint=(.6, .5, .4))
    for i in range(7): m.lathe('glass', [(.12, 0), (.15, .05), (.15, .24), (.09, .29)], 9, -4 + i * .62, 1.6, 1.25, tint=(.75, .85, .85)).ball('vc', .12, -4 + i * .62, 1.6, 1.36, 8, CS[i % 7]).cyl('vc', .1, .04, -4 + i * .62, 1.6, 1.56, 8, tint=(.8, .2, .18))
    m.box('wood', 4.6, .4, .05, -2.2, 1.6, 1.22, tint=(.8, .66, .5)); [m.box('vc', .22, .02, .5, -3.8 + i * .5, -2.9, 2.3, tint=CS[(i * 3) % 7]) for i in range(9)]
    m.box('vc', 1.5, .75, .85, 3.2, -d / 2 - .75, .5, tint=(.92, .94, .95)).quad('glass', (2.5, -d / 2 - 1.1, .94), (3.9, -d / 2 - 1.1, .94), (3.9, -d / 2 - .4, 1.02), (2.5, -d / 2 - .4, 1.02), (.6, .75, .8)).quad('sign', (2.5, -d / 2 - 1.135, .3), (3.9, -d / 2 - 1.135, .3), (3.9, -d / 2 - 1.135, .75), (2.5, -d / 2 - 1.135, .75), uv=(.5, .56, 1, .75))
    for i in range(2): x = -4.1 + i * .5; m.box('vc', .42, .42, 1.15, x, -d / 2 - .5, .72, tint=((.86, .25, .2), (.95, .75, .2))[i]).ball('glass', .2, x, -d / 2 - .5, 1.42, 8, (.8, .85, .9)).cyl('vc', .05, .05, x, -d / 2 - .73, .8, 8, rx=PI / 2, tint=(.75, .75, .75))
    m.box('wood', 1.8, .4, .06, .4, -d / 2 - .9, .45, tint=(.7, .75, .85)); [m.box('wood', .06, .36, .44, .4 + s, -d / 2 - .9, .22, tint=(.6, .5, .4)) for s in (-.75, .75)]; return m
def shrine():
    m = Model('shrine'); dk = (.66, .5, .4); m.box('masonry', 10, 8.6, .7, 0, 0, .35).box('stone', 10.3, 8.9, .14, 0, 0, .76)
    for i in range(4): m.box('stone', 3, .36, .19, 0, -4.4 - .36 * (3 - i) - .1, .1 + i * .19)
    m.push(0, .6, .83)
    for x in (-3.4, -1.15, 1.15, 3.4):
        for y in (-2.4, 0, 2.4): m.lathe('stone', [(.3, 0), (.26, .12), (0, .13)], 10, x, y, 0).cyl('wood', .15, 3.5, x, y, 1.8, 10, tint=dk)
    m.box('wood', 8.6, 6.4, .12, 0, 0, .75, tint=(.8, .66, .52)); [m.box('wood', .1, .1, .7, x, -3.1, .35, tint=dk) for x in np.linspace(-4.2, 4.2, 7)]
    for a in ((3.4, -2.4, 3.4, 2.4), (3.4, 2.4, -3.4, 2.4), (-3.4, 2.4, -3.4, -2.4)): m.quad('boards', (a[0], a[1], .8), (a[2], a[3], .8), (a[2], a[3], 3.5), (a[0], a[1], 3.5), (.7, .55, .44))
    for x, s in ((-2.28, 2.1), (2.28, 2.1)): m.quad('boards', (x - s / 2, -2.4, .8), (x + s / 2, -2.4, .8), (x + s / 2, -2.4, 1.6), (x - s / 2, -2.4, 1.6), (.7, .55, .44)); m.quad('shoji', (x - s / 2, -2.38, 1.6), (x + s / 2, -2.38, 1.6), (x + s / 2, -2.38, 3.4), (x - s / 2, -2.38, 3.4), (.9, .84, .7)); [m.box('wood', .035, .04, 1.8, x - s / 2 + s * i / 9, -2.42, 2.5, tint=dk, faces='xXy') for i in range(10)]; [m.box('wood', s, .04, .035, x, -2.42, 1.6 + .36 * i, tint=dk, faces='yzZ') for i in range(6)]
    for s in (-.55, .55): m.quad('boards', (s - .55, -2.36, .8), (s + .55, -2.36, .8), (s + .55, -2.36, 3.4), (s - .55, -2.36, 3.4), (.62, .46, .36)); m.box('vc', .1, .03, .3, s * .25, -2.4, 2.1, tint=(.75, .6, .25))
    for z in (.85, 1.6, 3.4): [m.box('wood', 7, .14, .14, 0, y, z, tint=dk) for y in ((-2.42, 2.42) if z > 1 else (2.42,))]
    m.box('wood', 9, .24, .28, 0, -3.3, 3.55, tint=dk); [m.cyl('wood', .14, 3.5, x, -3.9, 1.75, 10, tint=dk) for x in (-1.9, 1.9)]; m.box('wood', 5, .26, .3, 0, -3.9, 3.35, tint=dk)
    for s in (-1, 1): [m.box('wood', .2, .5, .16, s * 1.9, -3.9, 3.05 + i * .1, tint=dk) for i in range(2)]
    # 反りのある銅板葺き風の屋根（流造）
    N = 8; F = [(-5.6 + 5.6 * t, 3.1 + 3.3 * t ** 1.55) for t in np.linspace(0, 1, N + 1)]; B = [(4.1 - 4.1 * t, 3.55 + 2.85 * t ** 1.3) for t in np.linspace(0, 1, N + 1)]; wd = 9.6; g = (.62, .78, .7)
    for P, s in ((F, -1), (B, 1)):
        L = 0
        for (y0, z0), (y1, z1) in zip(P, P[1:]):
            dl = math.hypot(y1 - y0, z1 - z0); nn0 = Vector((0, z0 - z1, y1 - y0)).normalized() * (1 if s < 0 else -1)
            for i in range(5):
                xa, xb = -wd / 2 + wd * i / 5, -wd / 2 + wd * (i + 1) / 5; li = lambda x: .16 * (abs(x) / (wd / 2)) ** 3 * 1.6; q = [(xa, y0, z0 + li(xa)), (xb, y0, z0 + li(xb)), (xb, y1, z1 + li(xb)), (xa, y1, z1 + li(xa))]; uv = [(xa / 1.6, L / 1.6), (xb / 1.6, L / 1.6), (xb / 1.6, (L + dl) / 1.6), (xa / 1.6, (L + dl) / 1.6)]
                m.poly('copper', q if s < 0 else [q[1], q[0], q[3], q[2]], uv if s < 0 else [uv[1], uv[0], uv[3], uv[2]], g, [nn0] * 4); r = [(a, b, c - .2) for a, b, c in q]; m.poly('boards', [r[1], r[0], r[3], r[2]] if s < 0 else r, None, (.6, .46, .36))
            for e in (-1, 1): q = [(e * wd / 2, y0, z0 + .02), (e * wd / 2, y1, z1 + .02), (e * wd / 2, y1, z1 + .28), (e * wd / 2, y0, z0 + .28)]; m.poly('wood', q if e * s < 0 else q[::-1], None, dk)
            L += dl
        y0, z0 = P[0]; q = [(-wd / 2, y0, z0 - .22), (wd / 2, y0, z0 - .22), (wd / 2, y0, z0 + .12), (-wd / 2, y0, z0 + .12)]; m.poly('wood', q if s < 0 else [q[1], q[0], q[3], q[2]], None, dk)
    m.box('wood', wd + .3, .5, .35, 0, 0, 6.6, tint=(.5, .4, .33)); [m.cyl('wood', .15, 1.5, x, 0, 6.95, 8, rx=PI / 2, tint=(.6, .48, .38)) for x in np.linspace(-3.6, 3.6, 5)]
    for e in (-1, 1): [m.box('wood', .14, .2, 3.2, e * (wd / 2 + .03), s * .72, 7.0, rx=s * .62, tint=(.6, .48, .38)) for s in (-1, 1)]; m.poly('boards', [(e * 3.4, -2.4, 3.5), (e * 3.4, 2.4, 3.5), (e * 3.4, 0, 6.2)] if e > 0 else [(e * 3.4, 2.4, 3.5), (e * 3.4, -2.4, 3.5), (e * 3.4, 0, 6.2)], None, (.7, .55, .44))
    m.box('wood', 1.7, .8, .6, 0, -4.2, .3, tint=(.75, .6, .46)); [m.box('wood', .07, .8, .06, -.72 + i * .18, -4.2, .62, tint=(.75, .6, .46)) for i in range(9)]      # 賽銭箱
    m.ball('vc', .2, 0, -3.95, 3.0, 12, (.78, .62, .28)); [m.tube('vc', [(math.cos(a) * .04, -4.0 + math.sin(a) * .04, 2.8), (math.cos(a) * .05, -4.05, 1.9), (math.cos(a) * .06, -4.1, 1.1)], .035, 5, c) for a, c in ((0, (.75, .25, .2)), (2.1, (.92, .9, .84)), (4.2, (.86, .7, .3)))]
    pts = [Vector((x, -4.05, 3.18 - .16 * math.cos(x / 2.1 * PI / 2) )) for x in np.linspace(-2.1, 2.1, 17)]; [m.tube('straw', [p + Vector((0, math.cos(i * 1.1 + k * PI) * .06, math.sin(i * 1.1 + k * PI) * .06)) for i, p in enumerate(pts)], [.04 + .06 * math.cos((i - 8) / 8 * PI / 2) for i in range(17)], 6, (.86, .78, .55)) for k in (0, 1)]
    for x in (-1.4, -.5, .5, 1.4):
        for k in range(4): m.box('vc', .13, .012, .16, x + (.06 if k % 2 else -.03), -4.13 - .01 * k, 2.86 - k * .14, tint=(.96, .96, .94), faces='yY')
    m.pop(); return m
def torii():
    m = Model('torii'); r = WHITE
    for s in (-1, 1): m.lathe('paint', [(.27, 0), (.25, .1), (.21, 5)], 14, s * 2.45, 0, 0, 0, -s * .045, 0, r).lathe('stone', [(.42, 0), (.42, .3), (.36, .4), (.27, .42)], 12, s * 2.45, 0, 0).cyl('vc', .285, .5, s * 2.435, 0, .65, 14, tint=(.13, .12, .12), ry=-s * .045)
    m.box('paint', 5.6, .2, .34, 0, 0, 3.95); [m.box('paint', .1, .24, .12, s * 2.75, 0, 4.16) for s in (-1, 1)]; n = 12; X = np.linspace(-3.5, 3.5, n + 1); zz = lambda x: 4.95 + .22 * (abs(x) / 3.5) ** 2.6
    for x0, x1 in zip(X, X[1:]): a = math.atan2(zz(x1) - zz(x0), x1 - x0); L = math.hypot(x1 - x0, zz(x1) - zz(x0)) + .01; m.push((x0 + x1) / 2, 0, (zz(x0) + zz(x1)) / 2, 0, -a, 0); m.box('paint', L * .98, .32, .26, 0, 0, 0, k=0).box('vc', L, .42, .22, 0, 0, .24, tint=(.16, .15, .15), k=0).box('copper', L, .52, .06, 0, 0, .37, tint=(.4, .46, .43), k=0); m.pop()
    m.box('paint', .4, .14, .8, 0, 0, 4.5).quad('sign', (-.34, -.12, 4.1), (.34, -.12, 4.1), (.34, -.16, 4.95), (-.34, -.16, 4.95), uv=(.5, .125, .625, .3125)); m.box('vc', .78, .06, .95, 0, -.06, 4.53, tint=(.12, .11, .11)); return m
def lantern():
    m = Model('lantern'); m.lathe('stone', [(.52, 0), (.52, .16), (.42, .2), (.4, .34), (.2, .42), (.16, .6), (.15, .95), (.2, 1.0), (.2, 1.06), (.16, 1.1), (.17, 1.35), (.38, 1.5), (.4, 1.58), (0, 1.58)], 6).box('stone', .46, .46, .44, 0, 0, 1.8).quad('glowbox', (-.15, -.235, 1.66), (.15, -.235, 1.66), (.15, -.235, 1.95), (-.15, -.235, 1.95), (.95, .85, .6)).quad('glowbox', (.15, .235, 1.66), (-.15, .235, 1.66), (-.15, .235, 1.95), (.15, .235, 1.95), (.95, .85, .6)); m.lathe('stone', [(0, 2.0), (.6, 2.0), (.62, 2.1), (.32, 2.24), (.14, 2.4), (.07, 2.44), (.13, 2.56), (.09, 2.68), (0, 2.76)], 6); return m
def komainu():
    m = Model('komainu'); m.box('stone', .9, 1.2, .8, 0, 0, .4).box('stone', 1.05, 1.35, .12, 0, 0, .85); g = dict(n=10); m.push(0, 0, .91); m.ball('stone', .3, 0, .22, .32, sy=1.2, sz=1.0, **g).ball('stone', .27, 0, -.1, .55, sz=1.35, **g).ball('stone', .27, 0, -.28, 1.02, **g).ball('stone', .17, 0, -.5, .94, sx=1.1, **g)
    [m.cyl('stone', .085, .6, s * .16, -.3, .3, 8).ball('stone', .11, s * .16, -.37, .07, sy=1.4, sz=.7, n=8).ball('stone', .16, s * .24, .2, .16, sy=1.4, n=8).ball('stone', .08, s * .23, -.2, 1.2, n=6) for s in (-1, 1)]; [m.ball('stone', .1, math.cos(a) * .27, -.18 + abs(math.sin(a)) * .08, 1.0 + math.sin(a) * .24, 6) for a in np.linspace(0, 6.28, 11)]; m.ball('stone', .17, 0, .52, .62, 8, sz=1.8); m.pop(); return m
def busstop():
    m = Model('busstop'); dk = (.75, .64, .54); m.box('concrete', 5, 2.8, .1, 0, 0, .05); m.quad('boards', (-2.3, 1.05, .15), (2.3, 1.05, .15), (2.3, 1.05, 2.35), (-2.3, 1.05, 2.35), (.8, .72, .63)); m.quad('boards', (2.3, 1.08, .15), (-2.3, 1.08, .15), (-2.3, 1.08, 2.35), (2.3, 1.08, 2.35), (.8, .72, .63))
    for s in (-1, 1): m.box('boards', .05, 1.9, 1.5, s * 2.28, .1, .95, tint=(.8, .72, .63)); [m.box('wood', .11, .11, z, s * 2.3, y, z / 2, tint=dk) for y, z in ((-1, 2.5), (1.05, 2.3))]
    m.box('wood', 4.8, .1, .14, 0, -1, 2.45, tint=dk); [m.box('wood', .07, 2.6, .1, x, 0, 2.47, rx=-.09, tint=dk) for x in np.linspace(-2.2, 2.2, 6)]; m.push(0, 0, 2.56, -.09); m.quad('tin', (-2.7, -1.6, 0), (2.7, -1.6, 0), (2.7, 1.5, 0), (-2.7, 1.5, 0), WHITE).quad('tin', (2.7, -1.6, -.02), (-2.7, -1.6, -.02), (-2.7, 1.5, -.02), (2.7, 1.5, -.02), (.6, .6, .6)); m.pop()
    [m.box('wood', 3.6, .13, .04, 0, .42 + i * .15, .47, tint=(.75, .8, .88)) for i in range(3)]; m.box('wood', 3.6, .04, .14, 0, .9, .85, tint=(.75, .8, .88)); [m.box('wood', .06, .4, .45, x, .57, .24, tint=dk) for x in (-1.5, 0, 1.5)]
    m.quad('sign', (-1.9, 1.03, 1.15), (-1.0, 1.03, 1.15), (-1.0, 1.03, 2.05), (-1.9, 1.03, 2.05), uv=(0, 0, .25, .375)).quad('sign', (1.0, 1.03, 1.2), (1.55, 1.03, 1.2), (1.55, 1.03, 2.02), (1.0, 1.03, 2.02), uv=(.25, .375, .5, .75))
    m.push(3.3, -.9, 0); m.lathe('concrete', [(.28, 0), (.26, .16), (.2, .2), (0, .2)], 14).cyl('vc', .028, 2.3, 0, 0, 1.3, 8, tint=(.75, .75, .72)); m.lathe('vc', [(0, 0), (.3, 0), (.3, .03), (0, .03)], 20, 0, 0, 2.5, PI / 2, tint=(.9, .88, .82))
    for s in (1, -1): 
        P = [(math.cos(a) * .29, math.sin(a) * .29) for a in np.linspace(0, 2 * PI, 21)[:-1]]; m.poly('sign', [(s * x, s * -.035 if s > 0 else .005, 2.5 + z) for x, z in P], [(.375 + x / .29 * .125, .1875 + z / .29 * .1875) for x, z in P])
    m.quad('sign', (-.22, -.045, 1.15), (.22, -.045, 1.15), (.22, -.045, 1.9), (-.22, -.045, 1.9), uv=(0, 0, .25, .375)).box('vc', .46, .03, .78, 0, -.02, 1.525, tint=(.8, .8, .76)); m.pop(); return m
def vending():
    m = Model('vending')
    for i, c in enumerate(((.78, .17, .14), (.93, .94, .95))): x = (i - .5) * 1.12; m.box('gloss', 1.02, .72, 1.83, x, 0, .98, tint=c, k=0).box('vc', .9, .6, .08, x, 0, .04, tint=(.2, .2, .2)); m.quad('vending', (x - .44, -.365, .1), (x + .44, -.365, .1), (x + .44, -.365, 1.83), (x - .44, -.365, 1.83), uv=(i * .5, 0, i * .5 + .5, 1), seg=3)
    m.box('vc', .34, .34, .8, 1.4, -.05, .4, tint=(.3, .5, .75)).box('concrete', 2.9, 1.0, .06, .15, 0, .03); return m
def bridge():
    m = Model('bridge'); L, W, n = 16, 4.4, 40; z = lambda y: .12 + .55 * (1 - (y / (L / 2)) ** 2); tilt = lambda y: math.atan(-.55 * 2 * y / (L / 2) ** 2)
    for i in range(n): y = -L / 2 + (i + .5) * L / n; m.box('wood', W, L / n - .012, .09, 0, y, z(y) - .045, rx=tilt(y), tint=(.85, .8, .74), seg=2.3)
    for s in (-1, 1):
        for i in range(16): y = -L / 2 + i + .5; m.box('paint', .24, 1.03, .34, s * (W / 2 - .3), y, z(y) - .27, rx=tilt(y)); m.box('paint', .1, 1.02, .1, s * (W / 2 - .1), y, z(y) + .88, rx=tilt(y)); m.box('paint', .06, 1.02, .08, s * (W / 2 - .1), y, z(y) + .5, rx=tilt(y))
        for i in range(9): y = -L / 2 + i * 2 * .99 + .08; m.box('paint', .16, .16, 1.15, s * (W / 2 - .1), y, z(y) + .5); m.lathe('copper', [(.11, 0), (.12, .03), (.07, .07), (.1, .14), (.07, .22), (0, .27)], 8, s * (W / 2 - .1), y, z(y) + 1.06, tint=(.4, .5, .42)) if i % 2 == 0 else None
        for y in (-3, 3): m.cyl('wood', .17, 3, s * (W / 2 - .5), y, -1.15, 9, tint=(.55, .48, .42))
        m.box('masonry', 1, 2.2, 1.7, s * (W / 2 + .3), -L / 2 + .6, -.75).box('masonry', 1, 2.2, 1.7, s * (W / 2 + .3), L / 2 - .6, -.75)
    for y in (-3, 3): m.box('wood', W, .24, .24, 0, y, .1, tint=(.55, .48, .42))
    m.box('masonry', W, 1, 1.5, 0, -L / 2 + .6, -.8).box('masonry', W, 1, 1.5, 0, L / 2 - .6, -.8); return m
def concrete_bridge():
    m = Model('cbridge'); L, W = 16, 3.2; z = lambda y: .12 + .55 * (1 - (y / (L / 2)) ** 2); tilt = lambda y: math.atan(-.55 * 2 * y / (L / 2) ** 2)
    for i in range(16): y = -L / 2 + i + .5; m.box('concrete', W, 1.03, .36, 0, y, z(y) - .18, rx=tilt(y), k=.01); [m.box('concrete', .2, 1.03, .22, s * (W / 2 - .1), y, z(y) + .1, rx=tilt(y), k=.01) for s in (-1, 1)]
    for s in (-1, 1):
        for i in range(9): y = -L / 2 + i * 1.98 + .08; m.cyl('vc', .035, .85, s * (W / 2 - .1), y, z(y) + .5, 6, tint=(.62, .66, .62))
        for h in (.55, .9): m.tube('vc', [(s * (W / 2 - .1), y, z(y) + h) for y in np.linspace(-L / 2 + .05, L / 2 - .05, 13)], .03, 6, (.62, .66, .62))
    for y in (-3, 3): m.box('concrete', W - .4, .5, 2.4, 0, y, -1.05)
    m.box('masonry', W + 1, 1, 1.6, 0, -L / 2 + .5, -.75).box('masonry', W + 1, 1, 1.6, 0, L / 2 - .5, -.75); return m
def pole():
    m = Model('pole'); m.lathe('concrete', [(.17, 0), (.1, 8.6), (0, 8.62)], 10); g = (.55, .56, .55)
    m.box('vc', 1.9, .08, .08, 0, 0, 7.4, tint=g).box('vc', 1.3, .08, .08, 0, 0, 6.8, tint=g); [m.lathe('gloss', [(.02, 0), (.055, .03), (.03, .06), (.055, .09), (.03, .12), (.045, .15), (0, .17)], 8, x, 0, 7.43, tint=(.93, .93, .9)) for x in (-.85, 0, .85)]
    m.lathe('vc', [(0, 0), (.24, 0), (.26, .05), (.26, .62), (.2, .7), (0, .72)], 12, .42, 0, 5.85, tint=(.62, .65, .64)); [m.cyl('vc', .014, .3, s * .16, 0, 2.2 + i * .45, 5, ry=PI / 2, tint=g) for i, s in enumerate((-1, 1) * 5)]; m.lathe('vc', [(.17, .9), (.172, 1.9)], 10, tint=(.86, .72, .16)); [m.lathe('vc', [(.176, 1 + i * .3), (.177, 1.13 + i * .3)], 10, tint=(.12, .12, .12)) for i in range(3)]; m.quad('sign', (-.13, -.165, 2.1), (.13, -.165, 2.1), (.13, -.155, 2.85), (-.13, -.155, 2.85), uv=(.875, 0, 1, .375)); return m
def lamp():
    m = Model('lamp'); m.tube('vc', [(0, 0, 5), (0, -.6, 5.25), (0, -1.1, 5.2)], .025, 6, (.6, .6, .58)).lathe('vc', [(.2, 5.05), (.16, 5.14), (.04, 5.22), (0, 5.22)], 12, 0, -1.15, 0, tint=(.45, .55, .5)).ball('glowbox', .08, 0, -1.15, 5.06, 8, (1, .95, .8)); return m
def truck():
    m = Model('truck'); c = (.93, .93, .9); b = (.1, .1, .1); m.box('gloss', 1.44, 1.05, .62, 0, -1.05, .78, tint=c, k=0); W = .72
    P = [(-1.6, .62), (-1.62, 1.0), (-1.32, 1.72), (-.52, 1.76), (-.5, .62)]
    for s in (-1, 1): q = [(s * W, y, z) for y, z in P]; m.poly('gloss', q[::-1] if s > 0 else q, None, c); q = [(s * (W + .006), y, z) for y, z in ((-1.4, 1.08), (-1.24, 1.62), (-.62, 1.65), (-.6, 1.08))]; m.poly('glass', q[::-1] if s > 0 else q, None, (.25, .3, .33)); m.box('gloss', .1, .06, .18, s * .86, -1.35, 1.2, tint=(.15, .15, .15))
    for (y0, z0), (y1, z1), t, mt in ((P[0], P[1], c, 'gloss'), (P[1], P[2], c, 'gloss'), (P[2], P[3], c, 'gloss'), (P[3], P[4], c, 'gloss')): m.quad(mt, (-W, y0, z0), (W, y0, z0), (W, y1, z1), (-W, y1, z1), t)
    m.quad('glass', (-.64, -1.605, 1.06), (.64, -1.605, 1.06), (.6, -1.36, 1.66), (-.6, -1.36, 1.66), (.25, .3, .33)); [m.lathe('gloss', [(0, 0), (.1, 0), (.09, .03), (0, .04)], 12, s * .5, -1.61, .82, PI / 2, tint=(.95, .95, .9)).box('gloss', .12, .02, .08, s * .64, -1.62, .68, tint=(.9, .5, .15)) for s in (-1, 1)]; m.box('vc', 1.4, .06, .14, 0, -1.63, .5, tint=(.3, .3, .3)).box('vc', .33, .01, .16, 0, -1.67, .52, tint=(.95, .85, .2))
    m.box('gloss', 1.46, 2.0, .06, 0, .6, .74, tint=(.8, .82, .82)); [m.box('gloss', .04, 2.0, .3, s * .72, .6, .92, tint=c, k=0) for s in (-1, 1)]; m.box('gloss', 1.44, .04, .3, 0, 1.6, .92, tint=c, k=0).box('vc', 1.2, 2.9, .16, 0, .1, .55, tint=b).tube('vc', [(-.68, -.4, .8), (-.68, -.4, 1.85), (.68, -.4, 1.85), (.68, -.4, .8)], .02, 5, c)
    for y in (-1.05, .95): [m.lathe('vc', [(0, 0), (.15, 0), (.16, .02), (.26, .02), (.28, .05), (.28, .14), (0, .14)], 16, s * .73, y, .28, 0, s * -PI / 2 if 0 else (-PI / 2 if s > 0 else PI / 2), 0, (.16, .16, .16)).lathe('vc', [(0, 0), (.14, 0)], 12, s * .735, y, .28, 0, PI / 2 if s > 0 else -PI / 2, 0, (.7, .7, .7)) for s in (-1, 1)]
    [m.box('boards', .5, .36, .28, x, y, .92, tint=t) for x, y, t in ((-.35, .1, (.95, .8, .55)), (.3, .2, (.95, .8, .55)), (-.2, .9, (.55, .7, .9)))]; [m.ball('vc', .07, -.5 + (i % 4) * .1, .02 + (i // 4) * .12, 1.08, 6, (.82, .2, .15)) for i in range(12)]; return m
def bicycle():
    m = Model('bicycle'); c = (.2, .36, .56); k = (.12, .12, .12); al = (.75, .76, .76)
    for y in (-.55, .55): ring = [(0, y + math.cos(a) * .32, .34 + math.sin(a) * .32) for a in np.linspace(0, 2 * PI, 21)]; m.tube('vc', ring, .02, 5, k).tube('vc', [(0, y + math.cos(a) * .36, .34 + math.sin(a) * .36) for a in np.linspace(.2, PI - .2, 9)], .022, 4, al); [m.tube('vc', [(0, y, .34), (0, y + math.cos(a) * .31, .34 + math.sin(a) * .31)], .003, 3, al) for a in np.linspace(0, 2 * PI, 15)[:-1]]
    F = lambda *p, r=.018, t=c: m.tube('gloss', p, r, 6, t); F((0, -.55, .34), (0, -.42, .78), (0, -.4, .95)); F((0, -.42, .74), (0, -.2, .42), (0, .1, .3)); F((0, .1, .3), (0, .2, .78)); F((0, .1, .3), (0, .55, .34)); F((0, .17, .62), (0, .55, .34)); F((-.27, -.24, 1.0), (-.2, -.4, 1.0), (0, -.42, .96), (.2, -.4, 1.0), (.27, -.24, 1.0), t=al)
    [m.cyl('vc', .02, .12, s * .275, -.2, .99, 6, rx=PI / 2, tint=k).box('vc', .09, .06, .02, s * .13, .1 - s * .14, .3, tint=k) for s in (-1, 1)]; m.ball('vc', .12, 0, .24, .82, 8, k, sy=1.3, sz=.4).box('vc', .18, .4, .02, 0, .58, .73, tint=al)
    for h, r in ((0, .14), (.09, .155), (.18, .17), (.25, .18)): m.tube('vc', [(math.cos(a) * r, -.62 + math.sin(a) * r * .8, .76 + h) for a in np.linspace(0, 2 * PI, 13)], .005, 3, al)
    [m.tube('vc', [(math.cos(a) * .14, -.62 + math.sin(a) * .112, .76), (math.cos(a) * .18, -.62 + math.sin(a) * .144, 1.01)], .004, 3, al) for a in np.linspace(0, 2 * PI, 13)[:-1]]; return m
def pump():
    m = Model('pump'); g = (.3, .42, .36); m.box('concrete', 1.6, 1.6, .2, 0, 0, .1).lathe('gloss', [(.16, .2), (.16, .24), (.07, .28), (.07, .6), (.12, .64), (.12, 1.05), (.14, 1.08), (.05, 1.14), (.02, 1.3), (0, 1.3)], 12, 0, 0, 0, tint=g).tube('gloss', [(0, -.1, .85), (0, -.3, .86), (0, -.36, .76)], .04, 8, g); m.box('boards', .8, .8, .5, 0, -.42, .3, tint=(.7, .75, .7)); m.lathe('vc', [(.2, .02), (.23, .2), (.23, .22), (.21, .22)], 14, 0, -.42, .55, tint=(.35, .55, .8)); return m
def pumphandle(): m = Model('pumphandle'); m.tube('gloss', [(0, -.08, 0), (0, .1, .05), (0, .55, -.12), (0, .72, -.3)], .02, 6, (.3, .42, .36)); return m
def jizo():
    m = Model('jizo'); dk = (.62, .52, .44); m.box('masonry', 3.8, 1.5, .3, 0, 0, .15)
    for i in range(3):
        x = -1.1 + i * 1.1; h = (.95, 1.1, .92)[i]; m.box('stone', .6, .55, .24, x, .1, .42); m.push(x, .1, .54); m.lathe('stone', [(.26, 0), (.25, .1), (.22, .4 * h), (.24, .62 * h), (.18, .74 * h), (.08, .8 * h), (0, .8 * h)], 12, sy=.8).ball('stone', .165, 0, -.01, .95 * h, 12, sz=1.18); m.ball('stone', .06, 0, -.2, .5 * h, 8)
        m.lathe('cloth', [(.27, .42 * h), (.255, .56 * h), (.2, .73 * h), (.1, .79 * h)], 12, 0, -.015, 0, tint=(.75, .14, .12), sy=.88).lathe('cloth', [(.172, 0), (.165, .07), (.1, .14), (0, .16)], 10, 0, -.005, 1.0 * h, tint=(.78, .16, .13)); m.pop(); m.lathe('vc', [(.05, 0), (.045, .14), (.05, .16)], 8, x + .34, -.35, .3, tint=(.85, .87, .85)); [m.ball('vc', .04, x + .34 + math.cos(k * 2.1) * .05, -.35 + math.sin(k * 2.1) * .05, .58 + k * .03, 6, ((.95, .8, .3), (.9, .5, .6), (.95, .95, .95))[k]) for k in range(3)]; m.cyl('vc', .012, .2, x + .34, -.35, .5, 4, tint=(.3, .5, .25))
    [m.box('wood', .11, .11, 2.3, s * 1.75, y, 1.3, tint=dk) for s in (-1, 1) for y in (-.6, .6)]; m.quad('boards', (-1.75, .62, .3), (1.75, .62, .3), (1.75, .62, 2.4), (-1.75, .62, 2.4), (.6, .5, .42)); tiled_gable(m, 4.4, 2.3, 2.4, .75, curve=.04); return m
def hideout():
    m = Model('hideout')
    for i in range(12): m.box('boards', .26, .03, 1.9 + R.uniform(-.1, .2), -1.5 + i * .27, 1.2, .95, ry=R.normal(0, .02), tint=(.9, .84, .74), k=.15)
    for i in range(8): m.box('boards', .03, .27, 1.8 + R.uniform(-.1, .15), -1.62, -1 + i * .28, .9, tint=(.9, .84, .74), k=.15)
    [m.tube('bark', [(x, y, 0), (x + .03, y, 2.35 if y < 0 else 2.0)], .06, 7) for x in (-1.6, 1.6) for y in (-1.2, 1.2)]; m.push(0, 0, 2.2, -.13); m.quad('tin', (-2, -1.6, 0), (2, -1.6, 0), (2, 1.5, 0), (-2, 1.5, 0)).quad('tin', (2, -1.6, -.02), (-2, -1.6, -.02), (-2, 1.5, -.02), (2, 1.5, -.02), (.55, .55, .55)); [m.ball('stone', .14, x, y, .1, 8, sz=.7) for x, y in ((-1.3, -1), (1.2, .4), (.2, 1))]; m.pop()
    m.box('boards', 1, .6, .5, .5, .5, .25, tint=(.95, .82, .62)).box('vc', .4, .28, .02, .4, .45, .52, tint=(.95, .75, .3)).lathe('vc', [(.05, 0), (.05, .16), (.02, .2), (.02, .24)], 8, .8, .5, .5, tint=(.5, .75, .75)).box('boards', 1.3, .5, .28, -.8, .1, .14, tint=(.95, .82, .62)).tube('bark', [(1.6, -1.2, 2.2), (1.63, -1.2, 3.4)], .03, 6); [m.quad('cloth', (1.63 + i * .2, -1.2 + .05 * math.sin(i), 2.9), (1.83 + i * .2, -1.2 + .05 * math.sin(i + 1), 2.9), (1.83 + i * .2, -1.2 + .05 * math.sin(i + 1), 3.35), (1.63 + i * .2, -1.2 + .05 * math.sin(i), 3.35), (.8, .2, .15)) for i in range(4)]; return m
def kakashi():
    m = Model('kakashi'); m.cyl('wood', .035, 1.5, 0, 0, .75, 7, tint=(.9, .85, .7)).tube('wood', [(-.8, 0, 1.4), (.8, 0, 1.4)], .03, 6, (.9, .85, .7)); m.lathe('cloth', [(.3, .75), (.27, 1.0), (.22, 1.4), (.1, 1.52)], 12, tint=(.32, .42, .62), sy=.6)
    for s in (-1, 1): m.tube('cloth', [(s * .1, 0, 1.4), (s * .45, 0, 1.39), (s * .68, 0, 1.36)], [.13, .11, .12], 8, (.32, .42, .62)).lathe('vc', [(.05, 0), (.07, .1), (0, .14)], 7, s * .72, 0, 1.4, 0, s * PI / 2, 0, (.92, .92, .88)); m.ball('cloth', .05, s * .07, -.17, 1.78, 6, (.08, .08, .08), sy=.3)
    m.ball('cloth', .19, 0, 0, 1.72, 12, (.93, .88, .76)).tube('cloth', [(-.07, -.18, 1.63), (0, -.19, 1.61), (.07, -.18, 1.63)], .008, 4, (.5, .15, .12)).lathe('straw', [(.42, 1.8), (.4, 1.82), (.2, 1.94), (.05, 2.05), (0, 2.06)], 14, tint=(.88, .76, .5)).tube('cloth', [(-.17, -.02, 1.86), (-.12, -.12, 1.6), (0, -.15, 1.53), (.12, -.12, 1.6), (.17, -.02, 1.86)], .015, 4, (.9, .9, .85)); return m
def swing():
    m = Model('swing'); m.box('wood', .55, .22, .04, 0, 0, -2.75, tint=(.85, .72, .55)); [m.tube('straw', [(s * .24, 0, -2.75), (s * .24, 0, .1)], .014, 5, (.8, .7, .52)) for s in (-1, 1)]; return m
def mirror():
    m = Model('mirror'); o = (.86, .42, .12); m.cyl('vc', .045, 2.9, 0, 0, 1.45, 8, tint=o); m.push(0, -.1, 2.9, .12); m.lathe('gloss', [(0, 0), (.3, .06), (.42, .12), (.44, .1), (.44, .02), (.3, -.06), (0, -.1)], 20, 0, 0, 0, PI / 2, tint=o); m.lathe('chrome', [(.41, 0), (.3, .04), (.15, .07), (0, .08)], 20, 0, -.1, 0, PI / 2, tint=(.85, .9, .95)); m.pop(); return m
def guardrail():
    m = Model('guardrail'); [m.cyl('vc', .05, .95, x, .06, .45, 7, tint=(.85, .85, .82)) for x in (-1.9, 0, 1.9)]; P = [(0, .4), (-.06, .45), (-.06, .52), (0, .57), (-.06, .62), (-.06, .69), (0, .74)]; [m.quad('gloss', (-2, y0, z0), (2, y0, z0), (2, y1, z1), (-2, y1, z1), (.88, .88, .85), 2.1).quad('gloss', (2, y0 + .01, z0), (-2, y0 + .01, z0), (-2, y1 + .01, z1), (2, y1 + .01, z1), (.7, .7, .68), 2.1) for (y0, z0), (y1, z1) in zip(P, P[1:])]; return m
def wallseg(): m = Model('wallseg'); m.box('masonry', 4, .5, 1.0, 0, 0, .45, seg=1).box('stone', 4.02, .56, .08, 0, 0, .98); return m
def shed():
    m = Model('shed'); w, d = 5, 3.6; [m.quad('tin', (*a, 0), (*b, 0), (*b, 2.6), (*a, 2.6), (.8, .85, .9)) for a, b in (((2.5, -1.8), (2.5, 1.8)), ((2.5, 1.8), (-2.5, 1.8)), ((-2.5, 1.8), (-2.5, -1.8)))]; [m.quad('tin', (*b, 0), (*a, 0), (*a, 2.6), (*b, 2.6), (.45, .45, .45)) for a, b in (((2.49, -1.8), (2.49, 1.79)), ((2.5, 1.79), (-2.5, 1.79)), ((-2.49, 1.8), (-2.49, -1.8)))]; m.quad('boards', (-2.5, -1.8, 0), (-.4, -1.8, 0), (-.4, -1.8, 2.5), (-2.5, -1.8, 2.5), (.75, .66, .56)); tiled_gable(m, 5.8, 4.8, 2.6, .9, mat='tin', curve=0, th=.05); m.box('vc', .9, 1.5, .5, 1.1, .2, .55, tint=(.75, .2, .15)).box('vc', .5, .5, .4, 1.1, .3, 1.0, tint=(.75, .2, .15)); [m.tube('wood', [(2.2 - i * .16, 1.6, 0), (2.25 - i * .16, 1.7, 1.6)], .02, 5, (.85, .72, .55)) for i in range(5)]; [m.cyl('vc', .22, .3, -1.6 + i * .5, -2.1, .15, 12, r2=.26, tint=((.3, .5, .75), (.75, .75, .72), (.35, .5, .35))[i]) for i in range(3)]; return m
def laundry():
    m = Model('laundry'); [m.cyl('vc', .025, 1.9, x, 0, .95, 7, tint=(.75, .78, .78)).cyl('concrete', .2, .12, x, 0, .06, 10) for x in (-1.6, 1.6)]; m.tube('vc', [(-1.9, 0, 1.85), (1.9, 0, 1.85)], .018, 6, (.45, .65, .6)); T = [(.95, .95, .93), (.55, .7, .85), (.93, .9, .8), (.85, .55, .5), (.95, .95, .95)]
    for i, t in enumerate(T):
        x = -1.5 + i * .62; h = (.85, .6, .95, .55, .7)[i]; W = (.5, .48, .5, .4, .45)[i]
        for a in range(4): g = lambda k: .025 * math.sin(k * 2.2 + i); q = [(x + W * a / 4, g(a) , 1.85 - h), (x + W * (a + 1) / 4, g(a + 1), 1.85 - h), (x + W * (a + 1) / 4, g(a + 1) * .3, 1.85), (x + W * a / 4, g(a) * .3, 1.85)]; m.poly('cloth', q, None, t); m.poly('cloth', [(p[0], p[1] + .004, p[2]) for p in q[::-1]], None, t)
    return m
def greenhouse():
    m = Model('greenhouse'); A = np.linspace(0, PI, 11); [m.tube('vc', [(math.cos(a) * 2.4, y, math.sin(a) ** .8 * 2.5) for a in A], .022, 5, (.7, .72, .7)) for y in np.linspace(-6, 6, 9)]
    for (a0, a1) in zip(A, A[1:]): p = lambda a, y: (math.cos(a) * 2.43, y, math.sin(a) ** .8 * 2.53); n = lambda a: (math.cos(a), 0, math.sin(a)); m.poly('vinyl', [p(a0, -6), p(a0, 6), p(a1, 6), p(a1, -6)], None, (.92, .95, .93), [n(a0), n(a0), n(a1), n(a1)])
    return m
# ================= 植物 =================
def cards(m, mat, c, size, n, cen, uv=(0, 0, 1, 1), flat=.5, up=.3):
    """葉のカード。法線を木の中心から外向きにそろえ、やわらかく光らせる"""
    for _ in range(n):
        q = R.normal(0, 1, 4); q /= np.linalg.norm(q); M = Matrix.Identity(3); e = Euler((R.normal(0, flat), R.normal(0, flat), R.uniform(0, 6.28))); M = e.to_matrix(); s = size * R.uniform(.8, 1.2); P = [M @ Vector((x * s / 2, y * s / 2, 0)) + Vector(c) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        nn = [(p - Vector(cen)).normalized() + Vector((0, 0, up)) for p in P]; t = R.uniform(.82, 1.08); m.poly(mat, P, [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], (t, t, t * .97), nn)
def broad(name, seed, H=9, hi=1):
    """こんもりした広葉樹。楕円の樹冠の表面に葉のかたまりを散らす"""
    global R; R = np.random.default_rng(seed); m = Model(name); cen = Vector((0, 0, H * .6)); rx, rz = H * .36, H * .34
    lobes = [(cen + Vector((math.cos(a) * rx * .5, math.sin(a) * rx * .5, z * rz)), H * r) for a, z, r in [(k * 1.35 + R.uniform(0, .6), -.35 + .22 * (k % 5) + R.uniform(-.1, .1), R.uniform(.17, .23)) for k in range(9)]] + [(cen + Vector((0, 0, rz * .62)), H * .2)]
    m.tube('bark', [(0, 0, -.3), (0, 0, .15), (.04, 0, H * .15), (.1, .05, H * .32), (.05, 0, H * .6)], [H * .06, H * .042, H * .034, H * .028, H * .012], 9)
    for c, r in lobes[:-1]: st = Vector((.07, .02, H * R.uniform(.2, .38))); mid = st.lerp(c, .5) + Vector((0, 0, -.04 * H)); m.tube('bark', [st, mid, c], [H * .018, H * .012, H * .005], 5)
    for c, r in lobes:
        n = 34 if hi == 1 else 80; sz = H * (.15 if hi == 1 else .12)
        for i in range(n):
            z = 1 - 1.75 * (i + .5) / n; a = i * 2.39996 + seed; q = math.sqrt(max(0, 1 - z * z)); d = Vector((math.cos(a) * q, math.sin(a) * q, z)); p = c + d * r * R.uniform(.75, 1.05); h = min(1, max(0, (p.z - (cen.z - rz)) / (2 * rz))); g = (.5 + .5 * h) * R.uniform(.85, 1.1)
            t = (d + Vector(R.normal(0, .45, 3))).normalized().to_track_quat('Z', 'Y').to_matrix(); ro = R.uniform(0, 6.28); s = sz * R.uniform(.85, 1.25); P = [t @ Vector((math.cos(ro) * x * s - math.sin(ro) * y * s, math.sin(ro) * x * s + math.cos(ro) * y * s, 0)) / 1.6 + p for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            nn = [((v - c).normalized() * .6 + (v - cen).normalized() * .6 + Vector((0, 0, .35))) for v in P]; m.poly('leaf', P, [(0, 0), (1, 0), (1, 1), (0, 1)], (g, g, g), nn)
    return m
def cedar(name, seed, H=14, hi=1):
    """杉。細長く、枝先がたれる"""
    global R; R = np.random.default_rng(seed); m = Model(name); m.tube('bark', [(0, 0, -.3), (0, 0, .4), (.03, 0, H * .5), (0, .04, H * .97)], [H * .026, H * .019, H * .012, .02], 8); n = 78 if hi == 1 else 130
    for i in range(n):
        t = (i / n) ** .95; z = H * (.17 + .81 * t); L = (H * .175 * (1 - t) ** .7 + .3) * R.uniform(.8, 1.12); k = 7 if hi == 1 else 8
        for j in range(k):
            a = i * 2.4 + j * 2 * PI / k + R.normal(0, .2); dr = -.5 + .75 * t + R.normal(0, .15); d = Vector((math.cos(a), math.sin(a), dr)).normalized(); s0 = Vector((-math.sin(a), math.cos(a), 0)); u0 = d.cross(s0); ro = R.normal(0, .8); s = s0 * math.cos(ro) + u0 * math.sin(ro); w = L * (.27 if hi == 1 else .33); o = Vector((0, 0, z)) + d * L * .08; tip = o + d * L + Vector((0, 0, -.12 * L))
            nn = [Vector((math.cos(a), math.sin(a), .5)).normalized()] * 4; g = (.62 + .38 * t) * R.uniform(.85, 1.1); g0 = g * .5; m.poly('cedar', [o - s * w, o + s * w, tip + s * w, tip - s * w], [(0, 0), (1, 0), (1, 1), (0, 1)], [(g0,) * 3, (g0,) * 3, (g,) * 3, (g,) * 3], nn)
    return m
def bamboo():
    global R; R = np.random.default_rng(3); m = Model('bamboo')
    for i in range(9):
        a, r = R.uniform(0, 6.28), R.uniform(.1, 1.3); x, y = math.cos(a) * r, math.sin(a) * r; H = R.uniform(8, 11.5); lx, ly = R.normal(0, .8, 2); pts = [Vector((x + lx * t ** 2.4, y + ly * t ** 2.4, H * t - .4 * t ** 5)) for t in np.linspace(0, 1, 9)]; c = [(.5, .62, .3), (.44, .56, .28), (.62, .66, .36)][i % 3]; m.tube('vc', pts, [.055 * (1 - .8 * t) + .008 for t in np.linspace(0, 1, 9)], 6, c)
        for p in pts[3:]: cards(m, 'bamboo', p + Vector((0, 0, .1)), 1.7, 3, (x, y, H * .55), flat=.8)
    return m
def sunflower():
    global R; R = np.random.default_rng(4); m = Model('sunflower'); m.tube('vc', [(0, 0, -.05), (.02, 0, .8), (0, .02, 1.5), (0, -.08, 1.68), (0, -.16, 1.7)], [.02, .018, .015, .014, .012], 5, (.42, .55, .25))
    for i in range(7): a = i * 2.4; z = .35 + i * .18; s = .5 - i * .025; d = Vector((math.cos(a), math.sin(a), 0)); q = Vector((-math.sin(a), math.cos(a), 0)); pts = [(0, .12), (.5, .2), (1, -.1)]; [m.poly('sunflower', [Vector((0, 0, z + z0 * s)) + d * s * t0 - q * s * .5, Vector((0, 0, z + z0 * s)) + d * s * t0 + q * s * .5, Vector((0, 0, z + z1 * s)) + d * s * t1 + q * s * .5, Vector((0, 0, z + z1 * s)) + d * s * t1 - q * s * .5], [(.5, t0), (1, t0), (1, t1), (.5, t1)], (1, 1, 1), [(d.x * .3, d.y * .3, 1)] * 4) for (t0, z0), (t1, z1) in zip(pts, pts[1:])]
    m.push(0, -.17, 1.7, PI / 2 - .25); s = .27; m.poly('sunflower', [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [(0, 0), (.5, 0), (.5, 1), (0, 1)], WHITE, [(0, 0, 1)] * 4); m.pop(); return m
def ajisai():
    global R; R = np.random.default_rng(9); m = Model('ajisai')
    for i in range(16): a = R.uniform(0, 6.28); e = R.uniform(.15, 1.4); d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))); c = d * .62 + Vector((0, 0, .2)); t = d.to_track_quat('Z', 'Y').to_matrix(); s = .42; P = [t @ Vector((x * s, y * s, 0)) + c for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; g = .7 + .3 * math.sin(e); m.poly('ajisai', P, [(0, 0), (1, 0), (1, 1), (0, 1)], (g, g, g), [d + Vector((0, 0, .5))] * 4)
    return m
def shrub():
    global R; R = np.random.default_rng(10); m = Model('shrub'); [cards(m, 'leaf', (math.cos(a) * r, math.sin(a) * r, z), 1.15, 2, (0, 0, .1), flat=.8) for a, r, z in ((R.uniform(0, 6.28), R.uniform(0, .55), R.uniform(.2, .95)) for _ in range(9))]; return m
def rock(): 
    global R; R = np.random.default_rng(12); m = Model('rock'); m.ball('stone', 1, 0, 0, .15, 10, jitter=.13, sz=.7); return m
def stepstone(): 
    global R; R = np.random.default_rng(13); m = Model('stepstone'); m.lathe('stone', [(.55, -1.2), (.58, 0), (.5, .1), (0, .12)], 10, jitter=.05); return m
# ================= 人 =================
def boy():
    """麦わら帽子の少年。関節ごとに分け、ゲーム側で動かす"""
    sk, sh, pt, hr = (.86, .64, .49), (.93, .92, .87), (.17, .22, .32), (.11, .085, .07); out = []
    m = Model('boy_body'); m.lathe('cloth', [(.02, .62), (.135, .64), (.142, .72), (.135, .82), (.15, .95), (.145, 1.04), (.085, 1.1), (.05, 1.12)], 16, tint=sh, sy=.68); m.lathe('cloth', [(.0, .54), (.13, .55), (.15, .6), (.142, .73)], 16, tint=pt, sy=.76); m.lathe('skin', [(.05, 1.08), (.045, 1.17)], 10, tint=sk); out.append(m)
    m = Model('boy_head'); m.ball('skin', .115, 0, 0, .13, 18, sk, sy=1.02, sz=1.16); m.lathe('vc', [(.121, .1), (.127, .16), (.115, .22), (.07, .265), (0, .28)], 16, 0, .012, 0, tint=hr); m.ball('vc', .11, 0, .035, .125, 12, hr, sz=1.1); [m.ball('skin', .026, s * .115, .005, .125, 8, sk, sx=.5).ball('vc', .0135, s * .042, -.108, .135, 8, (.07, .05, .05), sy=.4, sz=1.35).box('vc', .034, .004, .006, s * .042, -.113, .168, tint=hr) for s in (-1, 1)]; m.ball('skin', .015, 0, -.118, .105, 8, sk).tube('vc', [(-.022, -.108, .068), (0, -.112, .063), (.022, -.108, .068)], .0035, 4, (.62, .32, .28))
    m.lathe('straw', [(.27, .185), (.26, .195), (.19, .205), (.13, .215), (.125, .3), (.09, .33), (0, .34)], 22, 0, .01, 0, .1, tint=(.9, .77, .5)).lathe('straw', [(.13, .205), (.2, .197), (.27, .183)], 22, 0, .01, 0, .1, tint=(.62, .52, .34)).lathe('cloth', [(.134, .22), (.13, .255)], 22, 0, .01, 0, .1, tint=(.6, .16, .13)); out.append(m)
    m = Model('boy_thigh'); m.lathe('cloth', [(.078, 0), (.08, -.1), (.076, -.2), (.06, -.2)][::-1], 10, tint=pt).lathe('skin', [(.045, -.29), (.05, -.2), (.055, -.1)], 10, tint=sk); out.append(m)
    m = Model('boy_shin'); m.lathe('skin', [(.03, -.24), (.042, -.12), (.046, 0), (.04, .03)], 10, tint=sk).lathe('cloth', [(.034, -.26), (.036, -.2)], 8, tint=(.92, .92, .9)); m.ball('cloth', .05, 0, -.045, -.265, 10, (.7, .2, .16), sx=.85, sy=1.9, sz=.75).box('vc', .085, .2, .02, 0, -.045, -.297, tint=(.92, .92, .9)); out.append(m)
    m = Model('boy_uparm'); m.lathe('cloth', [(.052, -.1), (.056, 0), (.04, .035), (0, .045)], 10, tint=sh).lathe('skin', [(.028, -.2), (.036, -.08)], 9, tint=sk); out.append(m)
    m = Model('boy_forearm'); m.lathe('skin', [(.02, -.18), (.03, -.06), (.03, 0), (.02, .02)], 9, tint=sk).ball('skin', .034, 0, 0, -.21, 9, sk, sx=.75, sz=1.35); out.append(m)
    m = Model('net'); m.cyl('vc', .009, 1.25, 0, 0, .45, 6, tint=(.72, .6, .36)); ring = [(math.cos(a) * .15, 0, 1.22 + math.sin(a) * .15) for a in np.linspace(0, 2 * PI, 17)]; m.tube('vc', ring, .006, 4, (.5, .6, .55)); [m.poly('net', [(math.cos(a) * .15 * r0, y0, 1.22 + math.sin(a) * .15 * r0), (math.cos(b) * .15 * r0, y0, 1.22 + math.sin(b) * .15 * r0), (math.cos(b) * .15 * r1, y1, 1.22 + math.sin(b) * .15 * r1), (math.cos(a) * .15 * r1, y1, 1.22 + math.sin(a) * .15 * r1)], None, (.9, .95, .92)) for a, b in zip(np.linspace(0, 2 * PI, 13), np.linspace(0, 2 * PI, 13)[1:]) for (r0, y0), (r1, y1) in (((1, 0), (.85, .16)), ((.85, .16), (.3, .32)))]; out.append(m)
    m = Model('rod'); m.tube('vc', [(0, 0, -.2), (0, 0, .8), (0, -.03, 1.7), (0, -.12, 2.5)], [.012, .01, .007, .003], 6, (.72, .62, .35)); out.append(m); return out
# ================= 生き物 =================
def bugs():
    out = []; W = (.8, .85, .85)
    def wing(m, pts, t, z=0): m.poly('wing', [(x, y, z) for x, y in pts], None, t); 
    m = Model('cicada'); m.ball('vc', .011, 0, 0, .012, 8, (.2, .22, .13), sy=1.9).ball('vc', .01, 0, -.022, .012, 8, (.25, .3, .16), sx=1.3); [m.ball('vc', .003, s * .011, -.026, .015, 5, (.1, .05, .04)) for s in (-1, 1)]; [m.poly('wing', [(s * .004, -.014, .022), (s * .018, -.004, .012), (s * .016, .045, .01), (s * .002, .035, .021)][::s], None, (.62, .5, .35)) for s in (-1, 1)]; out.append(m)
    m = Model('beetle'); c = (.22, .1, .05); m.ball('gloss', .018, 0, .012, .013, 10, c, sy=1.4, sz=.8).ball('gloss', .015, 0, -.016, .013, 10, c, sz=.85).tube('gloss', [(0, -.026, .012), (0, -.042, .017), (0, -.056, .029)], [.004, .003, .0025], 5, c); [m.tube('gloss', [(0, -.056, .029), (s * .007, -.061, .035)], .002, 4, c) for s in (-1, 1)]; [m.tube('gloss', [(s * .012, y, .01), (s * .028, y * 1.4, .014), (s * .036, y * 1.8, 0)], .0016, 4, c) for s in (-1, 1) for y in (-.012, .004, .02)]; out.append(m)
    m = Model('stag'); c = (.07, .055, .05); m.ball('gloss', .015, 0, .014, .011, 10, c, sy=1.6, sz=.7).ball('gloss', .015, 0, -.012, .011, 10, c, sy=.7, sz=.7).ball('gloss', .012, 0, -.025, .011, 8, c, sy=.7, sz=.7); [m.tube('gloss', [(s * .007, -.03, .011), (s * .015, -.045, .012), (s * .004, -.062, .012)], [.0035, .003, .001], 5, c) for s in (-1, 1)]; [m.tube('gloss', [(s * .012, y, .01), (s * .026, y * 1.4, .013), (s * .034, y * 1.8, 0)], .0015, 4, c) for s in (-1, 1) for y in (-.012, .004, .02)]; out.append(m)
    for n, c in (('dragonfly', (.78, .2, .1)), ('oniyanma', (.12, .12, .08))):
        m = Model(n); k = 1.7 if n == 'oniyanma' else 1; m.tube('vc', [(0, .008 * k, 0), (0, .03 * k, .001), (0, .055 * k, 0)], .0028 * k, 5, c).ball('vc', .0065 * k, 0, 0, 0, 8, c, sy=1.4).ball('gloss', .006 * k, 0, -.013 * k, .001, 8, (.2, .55, .35) if k > 1 else (.5, .1, .08), sx=1.3); [m.ball('vc', .0031 * k, 0, (.018 + i * .009) * k, 0, 5, (.85, .75, .15), sy=.4) for i in range(4 if k > 1 else 0)]; out.append(m)
    m = Model('dfwing'); [m.poly('wing', [(0, y, .003), (.045, y - .006 + e, .004), (.047, y + .004 + e, .004), (.004, y + .009, .003)], None, W) for y, e in ((-.006, 0), (.004, .004))]; out.append(m)
    for n, c in (('swallowtail', (.93, .85, .5)), ('whitefly', (.97, .97, .92))): m = Model(n); k = 1.5 if n == 'swallowtail' else .9; m.poly('wing', [(0, -.01 * k, 0), (.03 * k, -.028 * k, 0), (.036 * k, -.012 * k, 0), (.02 * k, .002 * k, 0), (0, .004 * k, 0)], None, c if k < 1 else [(.1, .1, .08), (.1, .1, .08), (.12, .12, .1), c, c]); m.poly('wing', [(0, 0, 0), (.02 * k, .002 * k, 0), (.026 * k, .018 * k, 0), (.012 * k, .03 * k, 0), (0, .012 * k, 0)], None, c if k < 1 else [c, c, (.15, .2, .45), (.1, .1, .08), c]); out.append(m)
    m = Model('hopper'); g = (.42, .62, .22); m.ball('vc', .006, 0, 0, .012, 8, g, sy=4, sz=1.2); [m.tube('vc', [(s * .006, .002, .012), (s * .012, .022, .028), (s * .012, .038, 0)], .0018, 4, g) for s in (-1, 1)]; out.append(m)
    m = Model('fish'); m.ball('gloss', .035, 0, 0, 0, 12, (.62, .66, .55), sx=.45, sy=3.2); m.poly('wing', [(0, .1, 0), (0, .15, .035), (0, .14, 0), (0, .15, -.035)], None, (.55, .55, .4)).poly('wing', [(0, -.03, .03), (0, .0, .055), (0, .035, .03)], None, (.55, .55, .4)); [m.ball('vc', .006, s * .012, -.085, .008, 6, (.05, .05, .05)) for s in (-1, 1)]; out.append(m)
    m = Model('crayfish'); c = (.66, .13, .08); m.ball('gloss', .02, 0, -.02, .02, 8, c, sy=1.7); [m.ball('gloss', .016 - i * .0015, 0, .015 + i * .015, .018, 7, c, sy=.7) for i in range(5)]; [m.tube('gloss', [(s * .012, -.04, .02), (s * .035, -.055, .025), (s * .032, -.08, .022)], .004, 5, c).ball('gloss', .011, s * .03, -.098, .022, 7, c, sy=2) for s in (-1, 1)]; m.poly('gloss', [(-.018, .09, .016), (0, .08, .018), (.018, .09, .016), (0, .115, .014)], None, c); out.append(m)
    m = Model('melon'); 
    for i in range(20): a0, a1 = 2 * PI * i / 20, 2 * PI * (i + 1) / 20; [m.poly('gloss', [tuple(.16 * v for v in (math.cos(a) * math.sin(p), math.sin(a) * math.sin(p), -math.cos(p) + 1)) for a, p in ((a0, p0), (a1, p0), (a1, p1), (a0, p1))], None, (.12, .24, .1) if i % 2 else (.35, .52, .24), [(math.cos(a) * math.sin(p), math.sin(a) * math.sin(p), -math.cos(p)) for a, p in ((a0, p0), (a1, p0), (a1, p1), (a0, p1))]) for p0, p1 in zip(np.linspace(.02, PI, 8), np.linspace(.02, PI, 8)[1:])]
    out.append(m); m = Model('slice'); A = np.linspace(0, PI, 9)
    for s in (-1, 1): [m.poly('vc', [(math.cos(a) * .1 * r, s * .012 * (1.4 - r), .1 - math.sin(a) * .1 * r) for a, r in ((a0, r0), (a1, r0), (a1, r1), (a0, r1))][::-s], None, t) for a0, a1 in zip(A, A[1:]) for r0, r1, t in ((0.01, .82, (.86, .2, .17)), (.82, .92, (.93, .92, .78)), (.92, 1, (.2, .4, .16)))]
    out.append(m); return out

SOLID = [kominka, lambda: tiled_house('house_a', False), lambda: tiled_house('house_b', True), dagashi, shrine, torii, lantern, komainu, busstop, vending, bridge, concrete_bridge, pole, lamp, truck, bicycle, pump, pumphandle, jizo, hideout, kakashi, swing, mirror, guardrail, wallseg, shed, laundry, greenhouse, rock, stepstone]
PLANT = [lambda: broad('tree_a', 1), lambda: broad('tree_b', 5, 8), lambda: cedar('cedar_a', 2), bamboo, sunflower, ajisai, shrub]
def export(path):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
    print('GLB', os.path.getsize(path) // 1024, 'KB')
if __name__ == '__main__':
    reset(); only = sys.argv[1:]
    for f in SOLID: f().finish()
    for f in PLANT: f().finish(ao=.55, dist=2.5)
    for m in boy(): m.finish(ao=.22, dist=.2, ground=False)
    for m in bugs(): m.finish(ao=0, ground=False)
    export(os.path.join(ROOT, 'assets', 'models.glb'))
