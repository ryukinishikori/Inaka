"""もちものの絵 → assets/zoo/i_*.webp    python items.py [出力先] 名前…"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoo import *
def box(x, y, z, w, d, h, mat, r=.04, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * w, v.co.y * d, v.co.z * h))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=4, affect='EDGES'); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = add(me, mat); o.location = (x, y, z); o.rotation_euler = rot; return o
def cyl(x, y, z, r, h, mat, r2=None, n=40): return tube([(x, y, z), (x, y, z + h * .5), (x, y, z + h)], [r, (r + (r2 or r)) / 2, r2 or r], mat, n)
def onigiri():
    R = M('#f6f3ea', .6, bump=.9, scale=26); N_ = M('#14201a', .55, bump=.3, scale=40)
    for (x, y, s, a) in ((-.55, 0, 1, .1), (.62, -.25, 1, -.25)):
        for t in range(3): A = PI / 2 + t * 2 * PI / 3 + a; ell(x + math.cos(A) * .34, y, .62 + math.sin(A) * .34, .44, .28, .44, R)
        ell(x, y, .62, .55, .3, .55, R); box(x - math.sin(a) * -.3, y, .26, .52, .64, .62, N_, .03, (0, -a, 0))
    box(0, -.1, -.06, 2.7, 1.5, .1, M('#3f7a4a', .5, bump=.2), .03); [ell(1.35 + i * .02, -.55 + i * .22, .06, .2, .1, .09, M('#e8c030', .35)) for i in range(3)]
def ramune():
    G = M('#8fd4dc', .05, coat=1); cyl(0, 0, 0, .42, 1.25, G); cyl(0, 0, 1.25, .42, .25, G, .24); cyl(0, 0, 1.5, .24, .2, G, .3); cyl(0, 0, 1.7, .3, .35, G, .2); cyl(0, 0, 2.05, .2, .3, G, .2); cyl(0, 0, 2.3, .25, .22, M('#3a8ac8', .3, coat=.6)); ell(0, -.1, 1.78, .15, .15, .15, M('#3ab0e0', .03, coat=1)); cyl(0, 0, .35, .43, .62, M('#f4f6f6', .4)); cyl(0, 0, .5, .435, .32, M('#3a8ad0', .4)); [ell(.43 * math.cos(a) * 1.0, .43 * math.sin(a), .65, .02, .09, .09, M('#ffffff', .4)) for a in (-1.9, -1.2)]
def bento():
    box(0, 0, .1, 2.6, 1.7, .32, M('#1a1a1c', .3, coat=.5), .08); box(-.62, 0, .22, 1.15, 1.5, .2, M('#f6f3ea', .6, bump=.9, scale=26), .06); ell(-.62, 0, .36, .14, .14, .1, M('#c8303a', .3, coat=.5)); K = M('#a8622a', .6, noise=.9, c2='#6a3414', scale=9, bump=1); [ell(.35 + (i % 2) * .5, -.45 + (i // 2) * .42, .36, .28, .24, .2, K, (0, 0, i)) for i in range(5)]; [ell(1.0, .5 - i * .05, .35, .16, .07, .1, M('#4f9a3a', .4, bump=.6), (0, 0, i * 1.1)) for i in range(5)]; ell(1.03, -.5, .34, .16, .16, .15, M('#d8301c', .15, coat=1)); box(.45, .6, .34, .5, .3, .16, M('#f2c84a', .45), .05)
def kusuri():
    box(0, 0, .5, 1.9, .8, 1.15, M('#f4f2ec', .35, coat=.4), .1); tube([(-.4, 0, 1.06), (-.36, 0, 1.3), (.36, 0, 1.3), (.4, 0, 1.06)], .05, M('#c0c4c6', .3, .6)); box(0, -.41, .5, .24, .05, .7, M('#d02a22', .4), .02); box(0, -.41, .5, .7, .05, .24, M('#d02a22', .4), .02); box(0, 0, .84, 1.92, .82, .03, M('#b8b8b4', .4), .01)
def suika():
    G = M('#2f7a34', .3, noise=.8, c2='#16401c', scale=4, coat=.3); R = M('#e0343a', .35, noise=.4, c2='#c8242c', scale=14, bump=.2)
    for dx, a in ((-.5, .25), (.55, -.2)):
        for r, t, m in ((1.0, .30, G), (.93, .31, M('#eef0d0', .4)), (.84, .32, R)):
            n = 26; V = [(0, s * t / 2, 0) for s in (-1, 1)]; F = []
            for i in range(n + 1): q = PI * 1.25 + PI * .5 * i / n; V += [(math.cos(q) * r, s * t / 2, math.sin(q) * r) for s in (-1, 1)]
            for i in range(n): b = 2 + i * 2; F += [(0, b, b + 2), (1, b + 3, b + 1), (b, b + 1, b + 3, b + 2)]
            F += [(0, 1, 3, 2), (0, 2 + n * 2, 3 + n * 2, 1)]; me = bpy.data.meshes.new('w'); me.from_pydata(V, [], F); o = add(me, m, False); o.location = (dx, dx * .3, .95); o.rotation_euler = (0, a, 0)
        for i in range(8): q = PI * 1.33 + PI * .34 * (i % 4) / 3; r = .42 + .24 * (i // 4); p = Vector((math.cos(q) * r, -.165, math.sin(q) * r)); c, s = math.cos(a), math.sin(a); ell(dx + p.x * c + p.z * s, dx * .3 + p.y, .95 - p.x * s + p.z * c, .03, .015, .045, M('#1a1210', .2, coat=1))
def korokke():
    K = M('#c8862f', .7, noise=1, c2='#8a4f18', scale=24, bump=1.4); ell(-.5, .1, .2, .62, .5, .22, K); ell(.5, -.15, .24, .62, .5, .22, K, (0, .1, .3)); [ell(-.9 + i * .2, .5 - (i % 3) * .05, .12, .22, .05, .12, M('#a8cc6a', .5), (0, 0, i)) for i in range(10)]; box(0, 0, -.04, 2.7, 1.6, .06, M('#f4f0e4', .5), .03)
def mugicha(): B = M('#8a4a18', .08, coat=1); cyl(0, 0, 0, .5, 1.5, B); cyl(0, 0, 1.5, .5, .3, B, .22); cyl(0, 0, 1.8, .2, .16, M('#e8e8e4', .3)); cyl(0, 0, 1.9, .23, .22, M('#3f7a3a', .4)); cyl(0, 0, .45, .51, .75, M('#f2e8c8', .5)); cyl(0, 0, .62, .515, .42, M('#4f8a3a', .5)); [ell(-.18 + i * .18, -.515, .83, .05, .02, .16, M('#f0d890', .5)) for i in range(3)]
def hana():
    G = M('#3f8a3a', .5); r = np.random.default_rng(2); P = M('#f2e6d4', .6, bump=.2)
    for i in range(13):
        a = r.uniform(-.55, .55); b = r.uniform(-.25, .25); L = r.uniform(1.5, 2.1); t = (math.sin(a) * L, b * 1.6, L * math.cos(a)); tube([(0, 0, 0), (t[0] * .4, t[1] * .4, t[2] * .5), t], .022, G); c = ['#f2f0ea', '#f0c83a', '#d85a8a', '#8a5ac8', '#e8823a'][i % 5]; [ell(t[0] + math.cos(q) * .12, t[1] - .04, t[2] + math.sin(q) * .12, .1, .03, .055, M(c, .5), (0, -q, 0)) for q in np.arange(9) * PI * 2 / 9]; ell(t[0], t[1] - .07, t[2], .07, .05, .07, M('#d8a020' if i % 5 != 1 else '#7a4a1a', .5))
    for i in range(8): a = r.uniform(-.7, .7); ell(math.sin(a) * 1.0, .05, 1.0 * math.cos(a), .09, .03, .3, G, (0, a, 0))
    tube([(0, 0, -.1), (0, 0, .5), (0, 0, 1.15)], [.14, .26, .66], P, 30); tube([(0, 0, .30), (0, 0, .38)], [.235, .25], M('#c83a4a', .4), 30)
def net():
    tube([(-1.6, 0, -.9), (0, 0, 0), (.9, 0, .5)], .045, M('#c8a050', .4, noise=.5, c2='#9a7430', scale=8)); A = np.linspace(0, 2 * PI, 25); tube([(1.45 + math.cos(a) * .6, math.sin(a) * .25, .82 + math.sin(a) * .55) for a in A], .025, M('#d8d8d4', .3, .7)); im = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(im); [d.line([(i, 0), (i + 0, 512)], fill=(240, 245, 245, 210), width=3) or d.line([(0, i), (512, i)], fill=(240, 245, 245, 210), width=3) for i in range(0, 512, 16)]; m = TM(im, .6)
    V, F, U = [], [], []; n = 12
    for j in range(n + 1):
        t = j / n
        for a in A[:-1]: V.append((1.45 + math.cos(a) * .6 * (1 - t ** 2 * .8) + t * .5, math.sin(a) * .25 * (1 - t ** 2 * .7) + .1 * t, .82 + math.sin(a) * .55 * (1 - t ** 2 * .8) - t * 1.3)); U.append((a / 6.283, t))
    for j in range(n):
        for i in range(24): F.append((j * 24 + i, j * 24 + (i + 1) % 24, (j + 1) * 24 + (i + 1) % 24, (j + 1) * 24 + i))
    me = bpy.data.meshes.new('n'); me.from_pydata(V, [], F); uv = me.uv_layers.new(); [uv.data.__getitem__(l.index).__setattr__('uv', U[l.vertex_index]) for l in me.loops]; add(me, m)
def rod(): tube([(-1.7, 0, -.8), (0, 0, .15), (1.7, 0, 1.0)], [.05, .032, .01], M('#b88a3a', .35, noise=.7, c2='#6a4a1a', scale=5, coat=.5)); tube([(-1.75, 0, -.83), (-1.3, 0, -.58), (-1.0, 0, -.42)], .068, M('#2a2622', .6, bump=.5)); tube([(1.7, 0, 1.0), (1.72, 0, .2), (1.6, 0, -.45)], .008, M('#f0f4f4', .3)); ell(1.68, 0, -.1, .09, .09, .09, M('#e8402a', .2, coat=1)); ell(1.68, 0, .0, .06, .06, .09, M('#f6f6f2', .2, coat=1)); tube([(1.6, 0, -.45), (1.56, 0, -.66), (1.47, 0, -.68), (1.46, 0, -.56)], .016, M('#c8ccd0', .2, .9))
def cage():
    G = M('#3f9a5a', .35, coat=.4); W_ = M('#6ac080', .35, coat=.3); box(0, 0, .08, 1.9, 1.1, .16, G, .05); box(0, 0, 1.2, 1.9, 1.1, .2, G, .07); box(0, 0, 1.34, .8, .6, .08, M('#f0d84a', .35, coat=.4), .03); [tube([(-.88 + i * .16, y, .14), (-.88 + i * .16, y, 1.14)], .016, W_) for i in range(12) for y in (-.5, .5)]; [tube([(x, -.4 + i * .16, .14), (x, -.4 + i * .16, 1.14)], .016, W_) for i in range(6) for x in (-.9, .9)]; tube([(-.9, 0, 1.25), (-.9, 0, 1.9), (0, 0, 2.25), (.9, 0, 1.9), (.9, 0, 1.25)], .035, M('#e8823a', .6)); tube([(-.7, 0, .2), (0, .1, .5), (.7, 0, .75)], .05, M('#6a4a2a', .8, bump=.6)); ell(0.1, -.02, .6, .2, .13, .11, M('#2a130a', .2, coat=1), (0, -.4, 0)); ell(.34, -.02, .7, .09, .1, .09, M('#2a130a', .2, coat=1))
def cooler(): B = M('#3a7ac0', .35, coat=.4); W_ = M('#f2f2ee', .35, coat=.4); box(0, 0, .5, 2.1, 1.15, 1.0, B, .1); box(0, 0, 1.1, 2.16, 1.2, .24, W_, .08); box(0, -.6, .95, .3, .08, .3, W_, .03); tube([(-1.1, 0, .9), (-1.14, 0, 1.45), (0, 0, 1.62), (1.14, 0, 1.45), (1.1, 0, .9)], .045, W_)
def yakizakana():
    fish(3, .40, .42, '#5a3a18', '#c08a3a', '#e0b45a', lambda t, s, c, n, r: mx(c, H_('#3a2210'), .8 * max(0, min(1, n(t, .5 + s * .4))) + .5 * g(math.sin(t * 24), .2)), '#6a4420', scales=1.6); [setattr(o, 'location', (o.location.x, o.location.y, o.location.z + .5)) for o in col.objects]; tube([(-2.1, 0, .46), (0, 0, .5), (2.2, 0, .5)], .04, M('#c8a468', .6)); box(0, .1, -.04, 4.2, 1.7, .08, M('#e8ecee', .2, coat=.8), .04)
IT = dict(onigiri=onigiri, ramune=ramune, bento=bento, kusuri=kusuri, suika=suika, korokke=korokke, mugicha=mugicha, hana=hana, net=net, rod=rod, cage=cage, cooler=cooler, yakizakana=yakizakana)
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'zoo'); os.makedirs(out, exist_ok=True); cam = setup(); FILLV = (-.35, -1, .5)
    import zoo
    for k in sys.argv[2:] or IT:
        for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
        IT[k](); zoo.FILL.energy = 430; v = Vector(FILLV if k != 'bento' and k != 'korokke' else (-.25, -.9, .95)).normalized(); cam.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); cam.location = v * 12; bpy.context.view_layer.update(); R = cam.matrix_world.to_3x3().transposed(); P = np.array([(R @ (o.matrix_world @ Vector(x.co)))[:] for o in col.objects for x in o.data.vertices][::2]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; cam.location = v * 12 + cam.matrix_world.to_3x3() @ Vector((c[0], c[1], 0)); cam.data.ortho_scale = max(hi[0] - lo[0], (hi[1] - lo[1]) * W / H) * 1.08
        p = os.path.join(TMP, k + '.png'); sc.render.filepath = p; sc.render.resolution_x, sc.render.resolution_y = 720, 480; bpy.ops.render.render(write_still=True); a = np.asarray(Image.open(p).convert('RGBA')).astype(float); a[..., :3] *= a[..., 3:] / 255; b = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((240, 160), Image.LANCZOS)).astype(float); b[..., :3] = np.clip(b[..., :3] * 255 / np.maximum(b[..., 3:], 1), 0, 255); f = os.path.join(out, 'i_' + k + '.webp'); Image.fromarray(b.astype(np.uint8)).save(f, quality=86, method=6); print(k, os.path.getsize(f) // 1024, 'KB', flush=True)
