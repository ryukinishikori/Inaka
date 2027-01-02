"""図鑑の絵：虫と魚を立体で作り、写真のように撮る → assets/zoo/*.webp    python zoo.py [出力先] 名前…（なしなら全部）"""
import warnings; warnings.filterwarnings('ignore')
import bpy, bmesh, math, os, sys, tempfile, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); TMP = tempfile.mkdtemp(); PI = math.pi; W, H = 480, 320
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = bpy.data.collections.new('o'); sc.collection.children.link(col)
def lin(c): return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c[:3]) + (1,)
def hx(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def M(c, rough=.35, metal=0, coat=0, noise=0, c2=None, scale=30, bump=0, sheen=0, trans=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; b.inputs['Base Color'].default_value = lin(hx(c)); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Transmission Weight'].default_value = trans
    if noise or bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 5; co = n.new('ShaderNodeTexCoord'); l.new(co.outputs['Object'], t.inputs['Vector'])
        if noise: r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .5 - .2 / max(noise, .01) * .5; r.color_ramp.elements[1].position = .5 + .2 / max(noise, .01) * .5; r.color_ramp.elements[0].color = lin(hx(c)); r.color_ramp.elements[1].color = lin(hx(c2 or c)); l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump: u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; l.new(t.outputs['Fac'], u.inputs['Height']); l.new(u.outputs['Normal'], b.inputs['Normal'])
    return m
def TM(img, rough=.5, alpha=True, sheen=0, metal=0, trans=0):        # 絵をはる材質
    p = os.path.join(TMP, f't{len(bpy.data.images)}.png'); img.save(p); m = bpy.data.materials.new('t'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(p); l.new(i.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Sheen Weight'].default_value = sheen
    if alpha: l.new(i.outputs['Alpha'], b.inputs['Alpha'])
    return m
def add(me, mat, smooth=True):
    o = bpy.data.objects.new('o', me); col.objects.link(o); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); return o
def ell(x, y, z, rx, ry, rz, mat, rot=(0, 0, 0), taper=0, seg=40):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    for v in bm.verts: k = 1 + taper * v.co.y; v.co = Vector((v.co.x * rx * k, v.co.y * ry, v.co.z * rz * k))
    me = bpy.data.meshes.new('e'); bm.to_mesh(me); bm.free(); o = add(me, mat); o.location = (x, y, z); o.rotation_euler = rot; return o
def tube(pts, r, mat, n=8):
    pts = [Vector(p) for p in pts]; r = [r] * len(pts) if np.isscalar(r) else list(r); Q = []; R = []
    for i in range(len(pts) - 1):                                     # なめらかな曲線
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(6): t = k / 6; Q.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); R.append(r[i] + (r[i + 1] - r[i]) * t)
    Q.append(pts[-1]); R.append(r[-1]); V = []; F = []; u = None
    for i, p in enumerate(Q):
        t = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); u = (t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))) if u is None else u - t * u.dot(t)).normalized(); w = t.cross(u); V += [p + (u * math.cos(a) + w * math.sin(a)) * R[i] for a in (2 * PI * j / n for j in range(n))]
    for i in range(len(Q) - 1): F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    F += [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]; me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); return add(me, mat)
def legs(L, r, mat):                                                  # 左右おなじ足
    for p in L:
        for s in (-1, 1): q = [(x * s, y, z) for x, y, z in p]; tube(q, [r, r * .9, r * .6, r * .35][:len(q)] if len(q) > 2 else r, mat); [ell(*q[i], r * 1.15, r * 1.15, r * 1.15, mat, seg=12) for i in range(1, len(q) - 1)]
def sheet(x, y, z, w, h, mat, rot=(0, 0, 0), flip=False, curve=.0, n=14):      # 羽。左はしが 付け根
    V, F, U = [], [], []
    for j in range(n + 1):
        for i in range(n + 1): a, b = i / n, j / n; V.append(((-a if flip else a) * w, (b - .5) * h, curve * math.sin(a * PI) * w + curve * .3 * w * math.sin(b * 9) * .1)); U.append((a, b))
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; q = (a, a + 1, a + n + 2, a + n + 1); F.append(q[::-1] if flip else q)
    me = bpy.data.meshes.new('s'); me.from_pydata(V, [], F); uv = me.uv_layers.new(); [uv.data.__getitem__(l.index).__setattr__('uv', U[l.vertex_index]) for l in me.loops]; o = add(me, mat); o.location = (x, y, z); o.rotation_euler = rot; return o
# ------------ 羽の絵 ------------
S2 = 1024
def spline(P, n=40):
    P = [np.array(p, float) for p in P]; o = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for k in range(n): t = k / n; o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o
def wing(shape, base, edge=None, edge_w=0, veins=9, vein='#2a2420', vw=5, cell=None, spots=(), alpha=255, grad=None, scale_noise=10, net=0, margin_cells=None):
    """shape=0..1 のふち（付け根は左）。veins=すじの本数"""
    P = [(x * S2, y * S2 / 2) for x, y in spline(shape)]; im = Image.new('RGBA', (S2, S2 // 2), (0, 0, 0, 0)); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(P, fill=255); d = ImageDraw.Draw(im); d.rectangle((0, 0, S2, S2), fill=tuple(int(c * 255) for c in hx(base)) + (alpha,)); a = np.asarray(im).astype(float).copy(); yy, xx = np.mgrid[0:S2 // 2, 0:S2]; root = (shape[0][0] * S2, shape[0][1] * S2 / 2)
    if grad: k = np.clip(np.hypot(xx - root[0], yy - root[1]) / (S2 * grad[1]), 0, 1)[..., None]; a[..., :3] = a[..., :3] * k + np.array(hx(grad[0])) * 255 * (1 - k)
    if edge: q = np.asarray(m.filter(ImageFilter.GaussianBlur(edge_w))).astype(float) / 255; k = np.clip((.995 - q) / .28, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - k) + np.array(hx(edge)) * 255 * k; a[..., 3] = np.maximum(a[..., 3], k[..., 0] * 255) if alpha > 200 else a[..., 3]
    im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im); vc = tuple(int(c * 255) for c in hx(vein)) + (255,); n = len(P); tips = [P[int(n * (.16 + .68 * i / max(1, veins - 1)))] for i in range(veins)]; mid = (root[0] + S2 * .30, root[1] + (np.mean([t[1] for t in tips]) - root[1]) * .55)
    curves = []
    for i, t in enumerate(tips):
        s = (root[0] + (mid[0] - root[0]) * (.55 + .45 * math.sin(PI * i / max(1, veins - 1))), root[1] + (mid[1] - root[1]) + (i / max(1, veins - 1) - .5) * S2 * .11 * (-1 if tips[0][1] > tips[-1][1] else 1)); c = [root, s, ((s[0] + t[0]) / 2, s[1] * .4 + t[1] * .6), t]; q = [tuple((1 - u) ** 3 * np.array(c[0]) + 3 * u * (1 - u) ** 2 * np.array(c[1]) + 3 * u * u * (1 - u) * np.array(c[2]) + u ** 3 * np.array(c[3])) for u in np.linspace(0, 1, 30)]; curves.append(q); d.line(q, fill=vc, width=vw, joint='curve')
    if net:                                                            # トンボ・セミの こまかい あみ目
        for A, B in zip(curves, curves[1:]):
            for k in range(6, 30, max(1, 5 - net)): d.line([A[k], B[min(29, k + (k % 2))]], fill=vc, width=max(1, vw // 2))
    for (x, y, r, c) in spots:
        r = r if isinstance(r, tuple) else (r, r); d.ellipse(((x - r[0]) * S2, y * S2 / 2 - r[1] * S2, (x + r[0]) * S2, y * S2 / 2 + r[1] * S2), fill=tuple(int(v * 255) for v in hx(c)) + (255,))
    im = im.filter(ImageFilter.GaussianBlur(1.1)); d = ImageDraw.Draw(im); d.line(P + [P[0]], fill=vc, width=vw); a = np.asarray(im).astype(float).copy(); a[..., :3] += np.random.default_rng(1).normal(0, scale_noise, a.shape[:2])[..., None]; a[..., 3] *= np.asarray(m.filter(ImageFilter.GaussianBlur(.8))) / 255; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
# ------------ 虫 ------------
def cicada(body, mark, wc, clear=True, size=1, mark2=None, vein='#4a5a30'):
    B = M(body, .38, noise=.9, c2=mark, scale=7, bump=.25, coat=.15); D = M('#15130f', .3, coat=.4); G = M(mark2 or mark, .5, noise=.6, c2=body, scale=12)
    ell(0, -.55, .05, .33, .78, .27, B, taper=.22); ell(0, .32, .10, .42, .34, .30, B); ell(0, .62, .13, .43, .17, .25, G); ell(0, .82, .12, .36, .15, .2, B)
    for i in range(6): ell(0, -.25 - i * .17, .07, .335 - i * .035, .035, .275 - i * .025, M('#1a1712', .5))
    for s in (-1, 1): ell(s * .36, .84, .15, .1, .11, .11, M('#3a1a12', .12, coat=1)); tube([(s * .1, .93, .14), (s * .17, 1.06, .16), (s * .2, 1.16, .17)], .009, D)
    [ell(x, .86, .31, .025, .025, .02, M('#c02818', .15, coat=1), seg=10) for x in (-.05, .05)]; ell(0, .87, .33, .022, .022, .018, M('#c02818', .15, coat=1), seg=10)
    legs([[(.25, .55, -.05), (.52, .72, -.05), (.62, .98, -.16)], [(.28, .3, -.05), (.62, .34, -.05), (.82, .12, -.18)], [(.25, .1, -.05), (.55, -.1, -.05), (.72, -.45, -.2)]], .03, D)
    f = wing([(.02, .42), (.22, .2), (.55, .1), (.86, .22), (.98, .46), (.86, .62), (.5, .72), (.2, .64)], wc, None, 0, 9, vein, 7, alpha=70 if clear else 255, net=1, scale_noise=4); h = wing([(.02, .4), (.3, .2), (.7, .3), (.85, .55), (.6, .78), (.25, .7)], wc, None, 0, 7, vein, 7, alpha=60 if clear else 250, net=1)
    for s in (-1, 1): sheet(s * .22, .38, .24, 1.95, .98, TM(f, .12), (0, s * .28, -PI / 2 + s * .28 if s > 0 else PI / 2 + s * .28), s < 0, .05); sheet(s * .2, .15, .18, 1.1, .7, TM(h, .12), (0, s * .2, -PI / 2 + s * .42 if s > 0 else PI / 2 + s * .42), s < 0, .03)
def beetle(c, w=.5, l=.75, pro=.42, spots=None, stripe=None, metal=0, rough=.22, legc='#1a0f0a', head=.24, horn=None, ant=None, size=1, c2=None, bump=.05, hump=.34, belly=None):
    B = M(c, rough, metal, .8, .5 if c2 else 0, c2, 5, bump) ; D = M(legc, .25, coat=.6)
    ell(0, -.35, .08, w, l, hump, B, taper=.04); ell(0, -.35, .05, w * .93, l * .95, hump * .8, D); ell(0, l - .48 + pro * .5, .1, w * .88, pro, hump * .95, M(c, rough, metal, .8, bump=bump), taper=-.12); ell(0, l - .42 + pro * 1.35, .07, head, head * .8, .17, D)
    tube([(0, l - .42, hump + .075), (0, -.35, hump + .088), (0, -l - .2, hump * .72)], .007, D, 6)
    for s in (-1, 1): ell(s * head * .9, l - .38 + pro * 1.3, .1, .05, .055, .05, M('#0a0806', .08, coat=1), seg=14)
    y = l - .45; legs([[(w * .7, y + .15, 0), (w + .22, y + .36, .02), (w + .30, y + .8, -.16)], [(w * .8, y - .25, 0), (w + .36, y - .22, .03), (w + .58, y - .52, -.18)], [(w * .7, y - .65, 0), (w + .3, y - .85, .03), (w + .42, y - 1.35, -.2)]], .048, D)
    for (x, yy, r, k) in spots or []:
        for s in ((-1, 1) if x else (1,)): q = max(0, 1 - (x / w) ** 2 - ((yy + .35) / l) ** 2) if yy < l - .5 else max(0, 1 - (x / (w * .88)) ** 2 - ((yy - l + .48 - pro * .5) / pro) ** 2); z = (.08 + hump * math.sqrt(q)); nz = Vector((x / w ** 2 * s, (yy + .35) / l ** 2, (z - .08) / hump ** 2)).normalized(); o = ell(x * s, yy, z, r, r, .012, M(k, .3, coat=.6), seg=18); o.rotation_euler = nz.to_track_quat('Z', 'Y').to_euler()
    if stripe:
        for s in (-1, 1): tube([(s * w * .42 * math.sin(t * 2.2 + .5), l - .5 - t * (l * 1.75), .085 + hump * math.sqrt(max(0, 1 - (.42 * math.sin(t * 2.2 + .5)) ** 2 - ((l - .5 - t * l * 1.75 + .35) / l) ** 2))) for t in np.linspace(.02, .97, 9)], [.01] + [.055] * 7 + [.01], M(stripe, .18, .85, .8))
    for p, r in horn or []:
        for s in (-1, 1): tube([(x * s, a, z) for x, a, z in p], r, D, 10)
    if ant: [tube([(x * s, a, z) for x, a, z in ant], [.022, .018, .014, .01, .006][:len(ant)], D) for s in (-1, 1)]
def kabuto():
    beetle('#3a1a0c', .56, .78, .42, c2='#24100a', rough=.3, bump=.1); D = M('#2a130a', .22, coat=.9)
    tube([(0, .88, .12), (0, 1.25, .30), (0, 1.62, .62)], [.1, .07, .07], D, 12); [tube([(0, 1.55, .56), (s * .16, 1.74, .72), (s * .34, 1.82, .78)], [.06, .05, .03], D) for s in (-1, 1)]; tube([(0, .58, .48), (0, .86, .66), (0, 1.02, .68)], [.07, .05, .04], D, 10); [tube([(0, 1.0, .68), (s * .11, 1.08, .69)], [.04, .02], D) for s in (-1, 1)]
def stag(c, L, curve, teeth, w=.44, c2=None, ear=0):
    beetle(c, w, .7, .3, c2=c2, head=.36, rough=.28); D = M(c, .24, coat=.8); y = .78; ell(0, y, .1, .4, .24, .2, M(c, .32, coat=.5, bump=.15))
    if ear: [ell(s * .36, y - .05, .18, .1, .13, .08, D) for s in (-1, 1)]
    for s in (-1, 1):
        P = [(s * .2, y + .12, .1), (s * (.28 + curve), y + .12 + L * .35, .12), (s * (.26 + curve * .9), y + .12 + L * .72, .12), (s * .07, y + .12 + L, .1)]; tube(P, [.085, .07, .055, .02], D, 10); [tube([(s * (.26 + curve * (.95 if t > .3 else .6)), y + .12 + L * t, .12), (s * (.10 + curve * .5), y + .15 + L * t, .11)], [.045, .012], D) for t in teeth]; tube([(s * .33, y + .1, .1), (s * .62, y + .22, .1), (s * .76, y + .1, .1), (s * .84, y + .16, .1)], [.016, .014, .02, .035], D)
def dragon(c, tail, wc='#eef4f4', black=False, bands=None, size=1, tc=None, eye='#3a5a3a', stigma='#6a3020', wa=46, thick=.085, stripes=None):
    T = M(c, .4, noise=.5, c2=tc or c, scale=6); D = M('#14120f', .35, coat=.3); ell(0, .52, .12, .2, .34, .24, T)
    for x in stripes or []: [tube([(s * (.06 + x), .78, .25 - x * .8), (s * (.1 + x), .5, .32 - x), (s * (.08 + x), .24, .24 - x * .6)], .026, M('#14130f' if stripes else c, .4)) for s in (-1, 1)]
    for s in (-1, 1): ell(s * .12, .93, .14, .135, .14, .15, M(eye, .1, coat=1, noise=.5, c2='#101010', scale=9))
    ell(0, .98, .08, .1, .1, .1, T); n = 9
    for i in range(n): y0 = .22 - i * .20 * tail; r = thick * (1.15 if i < 2 else .9 + .25 * math.sin(i / n * PI)) ; ell(0, y0 - .08 * tail, .1, r, .115 * tail, r, M(bands[i % len(bands)] if bands else c, .35, coat=.35)); ell(0, y0 - .185 * tail, .1, r * .98, .012, r * .98, D)
    [tube([(s * .03, .22 - n * .2 * tail, .1), (s * .06, .1 - n * .2 * tail, .1)], .018, D) for s in (-1, 1)]
    legs([[(.1, .72, 0), (.28, .9, -.06), (.3, 1.08, -.16)], [(.12, .6, 0), (.36, .66, -.06), (.48, .84, -.18)]], .016, D)
    k = dict(alpha=255 if black else wa, net=3 if not black else 1, scale_noise=3); f = wing([(.01, .5), (.25, .4), (.6, .34), (.92, .36), (.99, .5), (.9, .66), (.55, .74), (.22, .66)], wc, None, 0, 9, '#1a1816', 4, spots=[] if black else [(.86, .385, (.035, .011), stigma)], **k); h = wing([(.01, .45), (.25, .34), (.6, .32), (.92, .38), (.98, .52), (.85, .72), (.45, .88), (.15, .78)], wc, None, 0, 10, '#1a1816', 4, spots=[] if black else [(.86, .405, (.035, .011), stigma)], **k)
    for s in (-1, 1): sheet(s * .1, .62, .26, 1.62, .78, TM(f, .1), (0, -s * .08, s * .1), s < 0, .02); sheet(s * .1, .4, .24, 1.52, .9, TM(h, .1), (0, -s * .04, -s * .12), s < 0, .02)
def butter(fw, hw, body='#1a1712', fs=(1.5, 1.35), hs=(1.25, 1.3), sheen=.3, fa=.5, ha=-.42, metal=0):
    D = M(body, .7, sheen=.6, bump=.4, scale=60); ell(0, .15, .1, .1, .3, .11, D); ell(0, -.32, .08, .075, .42, .08, D); ell(0, .5, .1, .085, .09, .09, D)
    for s in (-1, 1): ell(s * .07, .53, .11, .045, .05, .05, M('#15100c', .1, coat=1), seg=14); tube([(s * .03, .57, .13), (s * .2, .95, .2), (s * .3, 1.2, .2)], .009, D); ell(s * .305, 1.22, .2, .022, .05, .022, D, seg=12); sheet(s * .05, -.02, .08, hs[0], hs[1], TM(hw, .6, sheen=sheen, metal=metal), (0, -s * .14, s * ha), s < 0, .05); sheet(s * .05, .24, .12, fs[0], fs[1], TM(fw, .6, sheen=sheen, metal=metal), (0, -s * .2, s * fa), s < 0, .06)
FW = [(.01, .56), (.3, .3), (.66, .1), (.93, .06), (.99, .16), (.86, .5), (.74, .76), (.42, .74), (.15, .66)]; HW = [(.01, .36), (.3, .16), (.66, .18), (.9, .42), (.88, .7), (.66, .9), (.36, .86), (.13, .64)]; HT = [(.01, .3), (.35, .14), (.7, .2), (.86, .44), (.84, .62), (.92, .84), (.9, .98), (.82, .96), (.74, .8), (.58, .84), (.34, .78), (.13, .58)]
def ageha(): e = [(.90 - i * .018, .20 + i * .085, (.018, .022), '#f0e6b4') for i in range(7)]; butter(wing(FW, '#efe3ab', '#17140f', 26, 9, '#17140f', 17, spots=e + [(.34, .5, (.02, .05), '#17140f'), (.44, .45, (.02, .05), '#17140f'), (.54, .38, (.02, .05), '#17140f')]), wing(HT, '#efe3ab', '#17140f', 34, 7, '#17140f', 13, spots=[(.79 - i * .065, .50 + i * .055, (.028, .026), '#4a78c0') for i in range(5)] + [(.47, .80, .035, '#e0702a')] + [(.84 - i * .1, .58 + i * .06, (.018, .016), '#efe3ab') for i in range(4)]))
def monshiro(): butter(wing(FW, '#f4f3ea', None, 0, 8, '#cfcdbf', 4, spots=[(.95, .1, (.1, .07), '#3a3a3a'), (.6, .42, (.032, .03), '#2f2f2f'), (.57, .62, (.03, .028), '#2f2f2f')], grad=('#b9b8a8', .25)), wing(HW, '#f5f2e0', None, 0, 7, '#d3d0bd', 4, spots=[(.72, .24, (.03, .026), '#3a3a3a')], grad=('#b9b8a0', .25)), '#77746a')
def karasu(): butter(wing(FW, '#1c3c4c', '#0c0e12', 40, 9, '#08090c', 12, grad=('#123a3a', .5)), wing(HT, '#1c5a8c', '#0b0d12', 50, 7, '#08090c', 10, spots=[(.79 - i * .08, .54 + i * .065, (.02, .016), '#b8405a') for i in range(4)], grad=('#1a7a7a', .5)), '#0e1012', metal=.35)
def oomurasaki(): s = '#f2eedd'; butter(wing(FW, '#4a2f9a', '#2b211c', 30, 8, '#1d1520', 10, spots=[(.52, .42, (.05, .03), s), (.64, .5, (.04, .028), s), (.7, .3, (.04, .026), s), (.8, .22, (.03, .02), s), (.86, .36, (.024, .02), '#e8d488'), (.78, .58, (.024, .02), '#e8d488'), (.42, .62, (.05, .02), s)], grad=('#6a48d0', .55)), wing(HW, '#4a2f9a', '#2b211c', 40, 7, '#1d1520', 9, spots=[(.4, .34, (.06, .03), s), (.74, .44, (.024, .02), '#e8d488'), (.7, .6, (.024, .02), '#e8d488'), (.56, .7, (.022, .02), '#e8d488'), (.46, .8, (.035, .026), '#d8405a')], grad=('#6a48d0', .6)), '#2a201c')
def hopper(c, L=1, head='cone', c2=None, wingc=None, ant=.35, brown=None, hl=1.0, dark=None):
    B = M(c, .42, noise=.5, c2=c2 or c, scale=9, bump=.1); D = M(brown or c, .5); ell(0, -.25 * L, .1, .17, .78 * L, .17, B, taper=.15)
    if head == 'cone': ell(0, .78 * L, .15, .1, .34, .1, B, taper=-.5)
    else: ell(0, .6 * L, .14, .17, .17, .19, B)
    ell(0, .42 * L, .14, .18, .2, .2, B); w = M(wingc or c, .5, noise=.8, c2=dark or c2 or c, scale=16); [ell(s * .09, -.45 * L, .2, .09, .82 * L, .1, w, (0, s * .5, s * .03)) for s in (-1, 1)]
    for s in (-1, 1):
        ell(s * (.07 if head == 'cone' else .14), (.9 if head == 'cone' else .66) * L, .2, .04, .065, .05, M('#3a2a1a', .1, coat=1), seg=14); tube([(s * .05, (1.02 if head == 'cone' else .74) * L, .2), (s * .2, 1.1 * L + ant * .6, .28), (s * .36, 1.0 * L + ant * 1.5, .2)], [.018, .01, .005], D)
        tube([(s * .14, .2 * L, .1), (s * .52, -.35 * hl, .42), (s * .46, -.5 * hl, .40)], [.1, .06, .035], B, 10); tube([(s * .47, -.48 * hl, .4), (s * .62, -1.05 * hl, .08), (s * .7, -1.42 * hl, -.1)], [.036, .026, .016], D); tube([(s * .7, -1.42 * hl, -.1), (s * .8, -1.5 * hl, -.12)], .014, D)
    legs([[(.13, .5, 0), (.36, .62, -.02), (.44, .86, -.14)], [(.13, .25, 0), (.4, .18, 0), (.54, -.04, -.14)]], .028, D)
def mantis():
    c = '#5f9a34'; B = M(c, .45, noise=.5, c2='#87b04a', scale=6); ell(0, -.7, .1, .2, .72, .15, B, taper=.1); [ell(s * .07, -.68, .18, .13, .8, .07, M('#6fa83e', .5, noise=.5, c2='#527f2a', scale=14), (0, 0, s * .03)) for s in (-1, 1)]; tube([(0, -.05, .12), (0, .5, .2), (0, .86, .24)], [.11, .065, .08], B, 12); o = ell(0, 1.0, .27, .2, .1, .11, B)
    for s in (-1, 1): ell(s * .17, 1.03, .3, .07, .07, .08, M('#a8c070', .1, coat=1)); tube([(s * .04, 1.08, .32), (s * .25, 1.5, .4), (s * .5, 1.8, .36)], [.012, .008, .004], B); tube([(s * .08, .72, .18), (s * .40, .42, .24), (s * .46, .36, .25)], [.05, .075, .05], B, 10); tube([(s * .46, .36, .25), (s * .46, .8, .3), (s * .4, 1.16, .3)], [.05, .09, .035], B, 10); tube([(s * .4, 1.16, .3), (s * .3, .92, .36), (s * .36, .62, .34)], [.035, .032, .012], B); [tube([(s * .46, .55 + i * .09, .30), (s * .36, .58 + i * .09, .35)], [.014, .003], M('#c8d49a')) for i in range(7)]
    legs([[(.1, .05, .05), (.56, .3, .2), (.9, .05, -.15)], [(.1, -.12, .05), (.55, -.42, .2), (.92, -.9, -.15)]], .026, B)
def cricket(): hopper('#2a1a10', .82, 'r', '#120b07', '#33200f', .9, '#22140b', .8, '#140c08'); D = M('#0e0906', .12, coat=1); ell(0, .56, .16, .24, .19, .2, D); [tube([(s * .08, -.85, .12), (s * .2, -1.3, .14)], [.02, .005], D) for s in (-1, 1)]
def hotaru(): beetle('#17120f', .27, .78, .22, legc='#17120f', head=.15, rough=.5, ant=[(.08, .78, .1), (.25, 1.05, .14), (.34, 1.3, .1)], hump=.2); ell(0, .42, .14, .24, .19, .17, M('#e0604a', .4)); ell(0, .42, .27, .05, .17, .05, M('#1a0c0a', .4)); g = M('#e8ffa0', .4); b = g.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = lin(hx('#c8ff50')); b.inputs['Emission Strength'].default_value = 5; ell(0, -1.12, .03, .17, .16, .12, g)
BUG = {
 'bocy': lambda: bocy(),
 'minmin': lambda: cicada('#1a1f16', '#5aa070', '#dfeee6', vein='#3a7a50', mark2='#6fbf8a'), 'abura': lambda: cicada('#20140e', '#4a2c1a', '#8a5a34', False, mark2='#3a2014', vein='#4a2f1a'), 'higurashi': lambda: cicada('#5a4020', '#7a8a3a', '#e6efe4', vein='#4a6a3a', mark2='#6fae50'), 'tsukutsuku': lambda: cicada('#20301c', '#6a8a3a', '#e0ece4', vein='#3a5a3a', mark2='#3f6a30'), 'kuma': lambda: cicada('#0d0e0e', '#2a2c28', '#e4eeec', vein='#3f9a58', mark2='#14160f'),
 'kabuto': kabuto, 'kuwagata': lambda: stag('#3a160e', 1.0, .22, [.3, .62, .8], c2='#26100a'), 'miyama': lambda: stag('#4a3018', .95, .2, [.14, .66, .82], .46, '#2f1d10', 1), 'kokuwa': lambda: stag('#17130f', .5, .1, [.5], .4),
 'tamamushi': lambda: beetle('#1f9a4a', .34, 1.0, .3, stripe='#c02a5a', metal=.85, rough=.16, c2='#4ac060', legc='#1a7a5a', head=.2, hump=.28, ant=[(.1, 1.05, .1), (.24, 1.2, .12), (.3, 1.34, .1)]), 'kanabun': lambda: beetle('#8a5a24', .46, .68, .32, metal=.7, rough=.25, c2='#6a7a2a', legc='#4a3214', head=.19), 'tento': lambda: beetle('#d8321c', .66, .66, .2, spots=[(0, .14, .1, '#120c0a'), (.32, -.1, .11, '#120c0a'), (.24, -.55, .11, '#120c0a'), (.5, -.45, .09, '#120c0a')], rough=.12, legc='#120c0a', head=.24, hump=.48), 'kamikiri': lambda: beetle('#15161a', .36, .92, .26, spots=[(.1, .3, .05, '#eef0ee'), (.22, .05, .06, '#eef0ee'), (.1, -.2, .055, '#eef0ee'), (.25, -.4, .055, '#eef0ee'), (.1, -.62, .06, '#eef0ee'), (.22, -.85, .05, '#eef0ee'), (.07, -1.0, .045, '#eef0ee'), (.14, .58, .04, '#eef0ee')], rough=.2, head=.2, hump=.28, ant=[(.1, 1.0, .12), (.42, 1.45, .2), (.85, 1.4, .18), (1.15, .9, .1), (1.25, .3, 0)]), 'hotaru': hotaru,
 'akiakane': lambda: dragon('#c03a22', .95, tc='#8a3a20', eye='#7a2a1c'), 'shiokara': lambda: dragon('#8fb0cc', .95, tc='#6a88a4', eye='#2a4a4a', bands=['#a9c6dc'] * 6 + ['#20262c'] * 3), 'oniyanma': lambda: dragon('#15150f', 1.25, bands=['#15150f', '#e8c81a'], eye='#3aa83a', thick=.1, stripes=[.0, .07]), 'ginyanma': lambda: dragon('#6fb03a', 1.15, bands=['#58a8c8', '#58a8c8'] + ['#4a3a24'] * 7, eye='#4a7a3a', thick=.1, wc='#f3e6bc', wa=70), 'haguro': lambda: dragon('#0f5a3a', 1.2, '#14120f', True, eye='#101412', thick=.045, bands=['#0f7a4a']),
 'ageha': ageha, 'monshiro': monshiro, 'karasu': karasu, 'oomurasaki': oomurasaki,
 'batta': lambda: hopper('#6fa83e', 1.1, 'cone', '#8fbf56', hl=1.15), 'tonosama': lambda: hopper('#5f8f34', 1.0, 'r', '#7a8a3a', '#8a7444', .2, '#8a6a3a', 1.05, '#4a3a20'), 'kirigirisu': lambda: hopper('#4f8f34', .85, 'r', '#6aa84a', '#5f9a3a', 1.1, '#5f7a34', 1.2, '#3a2a18'), 'kamakiri': mantis, 'koorogi': cricket}
# ------------ 魚 ------------
def fish(L=3, hh=.42, ww=.5, back='#4a5a50', side='#b8c4bc', belly='#eef0ea', pat=None, fin='#8a9a8a', head=.2, tail=.5, snout=.3, peak=.35, scales=1, dors=(.42, .6, .42), anal=(.66, .8, .3), eel=0, whisk=0, gloss=.24, fork=.5, adip=0, metal=.12, seed=2, eye=1, tailr=.0, wide=1):
    n, k = 170, 84; r = np.random.default_rng(seed); prof = lambda t: np.maximum(.02, (np.clip(t / peak, 0, 1) ** snout * (t < peak) + (t >= peak) * (1 - (1 - .28 - eel * .5) * np.clip((t - peak) / (1 - peak), 0, 1) ** 1.25))) * (1 - .9 * np.clip((t - .62) / .38, 0, 1) ** 2.4 * (eel > .3)); T = np.linspace(0, 1, n); A = np.linspace(0, 2 * PI, k, endpoint=False)
    C = [np.array(hx(c)) for c in (back, side, belly)]; V = []; cols = []; N1 = r.normal(size=(40, 40))
    def noise(a, b): i, j = int(a * 39) % 39, int(b * 39) % 39; return N1[i, j]
    for t in T:
        h = prof(np.array(t)) * hh * L / 3 * 1.0; w = h * ww * (1 if t < .6 else 1 - (t - .6) * .9)
        for a in A:
            s = math.sin(a); z = s * h * (1 if s > 0 else .95); y = math.cos(a) * w; q = .5 + .5 * s; c = C[2] * (1 - min(1, q / .45)) + C[1] * min(1, q / .45) if q < .45 else C[1] * (1 - min(1, (q - .45) / .35)) + C[0] * min(1, (q - .45) / .35)
            if pat: c = pat(t, s, c, noise, r)
            gill = math.exp(-((t - head - .035 * math.cos(a) ** 2 * (1 if abs(s) < .7 else 0)) / .006) ** 2) * (abs(s) < .8); c = c * (1 - .5 * gill); c = c * (.86 + .14 * (t > .02))
            ph = (t * L * 15 * scales) % 1, (a * 9 * scales / PI * 2 + (int(t * L * 15 * scales) % 2) * .5) % 1; sc_ = (1 - .22 * ((1 - ph[0]) < .24) - .08 * ((ph[1]) < .16)) if t > head + .01 and t < .97 and scales else 1; c = np.clip(c * sc_ + r.normal(0, .012), 0, 1); V.append((t * L - L / 2, y, z)); cols.append(lin(tuple(c)))
    F = [(i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n - 1) for j in range(k)] + [tuple(range(k)), tuple(range((n - 1) * k, n * k))[::-1]]; me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array(cols, np.float32).ravel()); m = vmat(gloss, metal, .5); add(me, m)
    HT = lambda t: float(prof(np.array(t))) * hh * L / 3; X = lambda t: t * L - L / 2; fm = lambda: vmat(.35, 0, .1, .82); fc = np.array(hx(fin))
    def fan(base, tips, y=0, dy=0, c=fc):                          # ひれ：base と tips を すじで つなぐ
        q = len(base); V, K, F = [], [], []; m = 7
        for i in range(q):
            for j in range(m): t = j / (m - 1); V.append((base[i][0] * (1 - t) + tips[i][0] * t, y + dy * t, base[i][1] * (1 - t) + tips[i][1] * t)); K.append(lin(tuple(np.clip(c * (1.12 if i % 2 else .72) * (1 + .15 * t), 0, 1))))
        F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(q - 1) for j in range(m - 1)]; me = bpy.data.meshes.new('n'); me.from_pydata(V, [], F); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array(K, np.float32).ravel()); add(me, fm(), False)
    sp = lambda a, b, q=22: [a + (b - a) * i / (q - 1) for i in range(q)]; hf = lambda i, q=22: i / (q - 1)
    a, b, hgt = dors; fan([(X(t), HT(t) * .96) for t in sp(a, b)], [(X(t) + .12 * L / 3 + .1 * hf(i), HT(t) + hgt * L / 3 * (min(1, hf(i) * 5 + .15) * (1 - hf(i) ** 5) if eel > .3 else math.sin(PI * min(1, hf(i) * 1.1 + .28)) ** .6 * (1 - .45 * hf(i)))) for i, t in enumerate(sp(a, b))]); a, b, hgt = anal; fan([(X(t), -HT(t) * .92) for t in sp(a, b)], [(X(t) + .14 * L / 3, -HT(t) - hgt * L / 3 * math.sin(PI * min(1, hf(i) + .3)) ** .7) for i, t in enumerate(sp(a, b))])
    if eel < .3: e = HT(1); fan([(X(.975), e * (1 - 2 * hf(i, 34))) for i in range(34)], [(X(1) + tail * L / 3 * ((1 - fork) + fork * abs(1 - 2 * hf(i, 34)) ** 1.3) * (1 + tailr * (1 - abs(1 - 2 * hf(i, 34)))), (1 - 2 * hf(i, 34)) * (e + tail * .78 * L / 3)) for i in range(34)])
    if adip: fan([(X(t), HT(t) * .95) for t in sp(.80, .84, 6)], [(X(t) + .1, HT(t) + .11) for t in sp(.80, .84, 6)])
    t = head + .05; fan([(X(t) + .02 * i, -HT(t) * .35 - .012 * i) for i in range(12)], [(X(t) + .42 * L / 3 - .02 * i, -HT(t) * .5 - .03 * i * L / 3 - .05) for i in range(12)], -HT(t) * ww * 1.0, -.13); t = (dors[0] + dors[1]) / 2; fan([(X(t) + .02 * i, -HT(t) * .93) for i in range(9)], [(X(t) + .26 * L / 3 - .005 * i, -HT(t) - .2 * L / 3 - .006 * i) for i in range(9)], -HT(t) * ww * .3, -.05)
    te = head * .42; ze = HT(te) * .28; ye = -HT(te) * ww * .93; R = .062 * L / 3 * eye * (hh / .42) ** .5; ell(X(te), ye, ze, R, R * .5, R, M('#c9b060', .15, .6, 1)); ell(X(te), ye - R * .22, ze, R * .58, R * .4, R * .58, M('#050505', .04, coat=1)); tube([(X(.002), -.01, -HT(.01) * .1), (X(head * .2), -HT(head * .2) * ww * .9, -HT(head * .2) * .3)], .008, M('#3a2a24', .5))
    for i in range(whisk): tube([(X(.02 + i * .01), -HT(.03) * ww * .8, -HT(.03) * .2), (X(-.06 - i * .03), -.28, -.1 - i * .12), (X(-.02 + i * .1), -.46, -.34 - i * .1)], [.016, .01, .004], M(back, .4))
def vmat(rough, metal, coat, alpha=1):
    m = bpy.data.materials.new('v'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; a = n.new('ShaderNodeVertexColor'); a.layer_name = 'c'; l.new(a.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .1; b.inputs['Alpha'].default_value = alpha; return m
H_ = lambda c: np.array(hx(c)); mx = lambda a, b, k: a * (1 - k) + b * k; g = lambda x, s: math.exp(-(x / s) ** 2)
def p_oikawa(t, s, c, n, r): k = sum(g(t - (.34 + i * .075), .017) for i in range(8)) * (abs(s + .05) < .62) * (t > .28); c = mx(c, H_('#3f9fb8'), min(1, k) * .7); return mx(c, H_('#e88a7a'), .55 * g(s + .42, .22) * (t > .24))
def p_ugui(t, s, c, n, r): c = mx(c, H_('#d8622e'), .75 * g(s + .42, .09) * (t > .1)); return mx(c, H_('#2f3430'), .55 * g(s + .08, .08))
def p_ayu(t, s, c, n, r): return mx(c, H_('#eacb3a'), .9 * g(t - .25, .028) * g(s - .05, .32))
def p_yamame(t, s, c, n, r): k = sum(g(t - (.25 + i * .08), .02) for i in range(9)) * g(s, .45); c = mx(c, H_('#4a6a80'), min(1, k) * .72); c = mx(c, H_('#e0809a'), .3 * g(s + .05, .14)); return spot(t, s, c, '#20242a', .3, .9, .035)
def spot(t, s, c, col, lo, hi, size, n=90, seed=4, k=.85):
    global SP; key = (lo, hi, size, n, seed); SP = globals().setdefault('SPC', {})
    if key not in SP: q = np.random.default_rng(seed); SP[key] = (q.uniform(.03, .97, n), q.uniform(lo, hi, n), q.uniform(.5, 1, n) * size)
    a, b, z = SP[key]; d = np.min(np.hypot((t - a) * 3, (s - b) * .42) / z); return mx(c, H_(col), k * max(0, min(1, (1 - d) * 4)))
def p_iwana(t, s, c, n, r): return spot(t, s, c, '#f2ead0', -.35, .95, .045, 130)
def p_niji(t, s, c, n, r): c = mx(c, H_('#e0607a'), .8 * g(s - .02, .16)); return spot(t, s, c, '#1c1f20', .0, 1, .032, 190, 7)
def p_bass(t, s, c, n, r): k = g(s + .02, .15) * (.55 + .45 * math.sin(t * 60 + 2 * math.sin(t * 23))); return mx(c, H_('#232b1c'), max(0, k) * .85 * (t > .1))
def p_koi(t, s, c, n, r): return mx(c, H_('#6a4a22'), .3 * max(0, s))
def p_namazu(t, s, c, n, r): return mx(c, H_('#2a2a1e'), max(0, min(1, .5 * n(t * .9, .5 + s * .45))) * (s > -.5))
def p_tanago(t, s, c, n, r): c = mx(c, H_('#3aa0c0'), .8 * g(s - .05, .1) * (t > .45)); return mx(c, H_('#e07a9a'), .6 * g(t - .32, .12) * g(s + .25, .35))
def p_dojo(t, s, c, n, r): return spot(t, s, c, '#3a3020', -.1, 1, .05, 130, 9, .7)
def p_kajika(t, s, c, n, r): k = sum(g(t - q, .04) for q in (.38, .6, .82)) * (s > -.3); return spot(t, s, mx(c, H_('#33291e'), min(1, k) * .7), '#2a2018', -.3, 1, .04, 90, 12, .6)
def p_unagi(t, s, c, n, r): return c
def zari():
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models.glb')) if 0 else None; R = M('#a8281a', .28, coat=.7, noise=.5, c2='#6a150f', scale=6, bump=.15); ell(-.35, 0, .1, .55, .26, .24, R); [ell(.16 + i * .17, 0, .08 - i * .012, .13, .23 - i * .018, .18 - i * .014, R) for i in range(6)]
    for a in (-.6, -.3, 0, .3, .6): ell(1.2 + .12 * math.cos(a), math.sin(a) * .24, .0, .2, .075, .025, R, (0, 0, a))
    for s in (-1, 1):
        ell(-.8, s * .12, .22, .05, .05, .05, M('#0a0a0a', .08, coat=1), seg=14); tube([(-.86, s * .07, .15), (-1.3, s * .35, .35), (-1.5, s * 1.0, .25), (-1.1, s * 1.5, .1)], [.02, .012, .008, .004], R); tube([(-.6, s * .18, .05), (-.85, s * .55, .12), (-1.15, s * .52, .1)], [.06, .07, .07], R, 10); ell(-1.34, s * .5, .1, .27, .125, .1, R, (0, 0, -s * .12)); tube([(-1.5, s * .56, .1), (-1.75, s * .52, .1), (-1.9, s * .42, .1)], [.07, .05, .015], R); tube([(-1.48, s * .42, .1), (-1.7, s * .36, .1), (-1.86, s * .38, .1)], [.055, .04, .012], R)
        [tube([(-.35 + i * .13, s * .2, .02), (-.35 + i * .18, s * .52, .12), (-.3 + i * .22, s * .78, -.14)], [.035, .026, .012], R) for i in range(4)]
def boot():
    R = M('#2a4a6a', .3, coat=.4, bump=.1, scale=8); pts = [(0, 0, 1.6), (0, 0, .9), (.0, 0, .35), (-.15, 0, .1)]; tube(pts, [.36, .33, .3, .33], R, 28); ell(-.35, 0, .05, .62, .3, .26, R); ell(-.3, 0, -.18, .68, .32, .07, M('#d8d2c0', .6)); tube([(0, 0, 1.62), (0, 0, 1.58)], [.38, .38], M('#e0dccc', .5), 28); ell(0, 0, 1.66, .33, .33, .02, M('#0c0c0c', .9)); [tube([(-.6 + i * .3, -.3, .2), (-.5 + i * .3, -.34, .5 + .1 * i), (-.62 + i * .3, -.32, .8)], [.03, .024, .008], M('#3f7a3a', .5)) for i in range(3)]
def bocy():                                                         # ボッキディウム：頭の上に 4つの玉
    B = M('#3a2616', .28, coat=.6, noise=.4, c2='#1a0f08', scale=12, bump=.2); K = M('#140c08', .2, coat=.9); ell(0, .25, .42, .36, .82, .38, B, taper=-.25); ell(0, -.55, .5, .36, .32, .33, B); [ell(s * .28, -.72, .58, .13, .12, .13, M('#b82818', .1, coat=1)) for s in (-1, 1)]; ell(0, -.25, .78, .33, .42, .26, B, (.3, 0, 0))
    tube([(0, -.3, .95), (0, -.26, 1.35), (0, -.2, 1.75)], [.12, .075, .07], K, 12); T = [(-.72, -.42, 1.95), (.72, -.42, 1.95), (-.5, .32, 2.2), (.5, .32, 2.2)]
    for x, y, z in T:
        tube([(0, -.2, 1.74), (x * .5, -.2 + (y + .2) * .45, z + .02), (x, y, z)], [.06, .045, .04], K, 10); ell(x, y, z, .25, .25, .25, K, seg=28)
        for i in range(26): a, b = i * 2.4, math.acos(1 - 2 * (i + .5) / 26); d = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))); c = Vector((x, y, z)); tube([c + d * .24, c + d * .34, c + d * .42], [.008, .005, .002], M('#8a6a4a', .5), 4)
    tube([(0, -.2, 1.74), (0, .5, 2.0), (0, 1.3, 1.75), (0, 1.9, 1.25)], [.06, .07, .05, .012], K, 10); f = wing([(.02, .42), (.22, .2), (.55, .1), (.86, .22), (.98, .46), (.86, .62), (.5, .72), (.2, .64)], '#e8dcc0', None, 0, 8, '#5a4028', 6, alpha=120)
    for s in (-1, 1): sheet(s * .2, -.15, .62, 1.9, .8, TM(f, .12), (0, s * .62, PI / 2 - .12 if s > 0 else -PI / 2 + .12), s < 0, .05)
    legs([[(.22, -.45, .25), (.6, -.6, .2), (.7, -.8, -.1)], [(.26, -.1, .22), (.72, -.1, .2), (.84, -.25, -.1)], [(.24, .3, .22), (.66, .5, .2), (.8, .85, -.1)]], .035, K)
def mega():
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models7.glb')); m = vmat(.3, 0, .6); m.node_tree.nodes['Color Attribute'].layer_name = 'Color'
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name.split('.')[0] == 'mega': col.objects.link(o); [c.objects.unlink(o) for c in o.users_collection if c is not col]; o.scale *= .33; [o.data.materials.__setitem__(i, m) for i in range(len(o.data.materials)) if o.data.materials[i].name.split('.')[0] in ('skinwet', 'vc', 'bone', 'gloss')]
        elif o.type == 'MESH' and o.name not in col.objects: bpy.data.objects.remove(o)
FISH = {
 'oikawa': lambda: fish(3, .40, .42, '#4a6a62', '#bcd0d0', '#f0eee8', p_oikawa, '#d89a80', anal=(.6, .8, .55)), 'ugui': lambda: fish(3.1, .36, .5, '#4a5240', '#b6bca8', '#f0ead8', p_ugui, '#c88a5a'), 'ayu': lambda: fish(3.1, .36, .42, '#5a6a3c', '#c2c8a0', '#f2f0e0', p_ayu, '#c8b060', dors=(.38, .54, .62), adip=1, scales=1.6), 'yamame': lambda: fish(3, .42, .45, '#5a5f3c', '#c8b89a', '#f4efe4', p_yamame, '#c0905a', adip=1, scales=1.8, fork=.3), 'iwana': lambda: fish(3.2, .38, .55, '#4a4a34', '#8a8060', '#e0a860', p_iwana, '#b8784a', adip=1, scales=2, fork=.15), 'nijimasu': lambda: fish(3.2, .46, .45, '#4a5a44', '#b8bcae', '#f0eee4', p_niji, '#98a07a', adip=1, scales=1.8, fork=.3),
 'funa': lambda: fish(2.7, .62, .42, '#55583c', '#b4ae84', '#e8e2c4', None, '#8a8a64', dors=(.34, .72, .34), scales=.7, peak=.38, snout=.55), 'koi': lambda: fish(3.3, .54, .52, '#40382a', '#a8884a', '#e4cf9c', p_koi, '#8a6a3a', dors=(.34, .72, .3), scales=.62, peak=.36, snout=.5, whisk=1), 'tanago': lambda: fish(2.3, .66, .36, '#56704a', '#c4ccc0', '#f0e6e4', p_tanago, '#c89aa0', dors=(.42, .68, .5), anal=(.52, .78, .45), scales=.8, peak=.42, snout=.6, head=.22), 'bass': lambda: fish(3.1, .52, .48, '#3f5230', '#98a868', '#eceada', p_bass, '#7a8a5a', dors=(.36, .78, .36), head=.28, fork=.25, scales=.9, snout=.45),
 'namazu': lambda: fish(3.3, .42, .95, '#3a3a2a', '#6a6848', '#d8d2b4', p_namazu, '#55543a', dors=(.34, .4, .28), anal=(.5, .96, .24), scales=0, whisk=2, tail=.3, fork=0, peak=.16, snout=.4, eye=.5, gloss=.12, tailr=.3), 'unagi': lambda: fish(4.2, .2, .8, '#2f3226', '#5a5a3c', '#ece4c4', p_unagi, '#4a4a34', dors=(.34, 1, .18), anal=(.46, 1, .16), scales=0, eel=.55, peak=.1, snout=.5, eye=1.0, gloss=.1, head=.12), 'dojo': lambda: fish(3.2, .22, .8, '#5a4c30', '#a08a58', '#ece0bc', p_dojo, '#a08a5a', dors=(.5, .6, .3), anal=(.72, .8, .2), scales=0, whisk=3, tail=.32, fork=0, peak=.14, snout=.45, eye=.9, tailr=.35, eel=.2), 'kajika': lambda: fish(2.7, .42, 1.0, '#54452f', '#8a7450', '#d8c8a4', p_kajika, '#a88a5a', dors=(.32, .88, .42), anal=(.5, .86, .28), scales=0, peak=.2, snout=.4, head=.3, fork=0, tail=.42, tailr=.3, eye=1.3), 'zari': zari, 'boot': boot, 'mega': mega}
# ------------ 撮る ------------
def setup():
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 16; sc.render.resolution_x, sc.render.resolution_y = W * 2, H * 2; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; t = n.new('ShaderNodeTexGradient'); m = n.new('ShaderNodeMapping'); c = n.new('ShaderNodeTexCoord'); m.inputs['Rotation'].default_value = (0, PI / 2, 0); l.new(c.outputs['Generated'], m.inputs['Vector']); l.new(m.outputs['Vector'], t.inputs['Vector']); r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.25, .24, .2, 1); r.color_ramp.elements[1].color = (.95, 1, 1.08, 1); l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], n['Background'].inputs['Color']); n['Background'].inputs['Strength'].default_value = .62
    for loc, e, s in (((-3, 4, 6), 330, 2.2), ((4, 2, 3), 90, 3), ((0, -5, 4), 60, 3)): L = bpy.data.lights.new('a', 'AREA'); L.energy = e; L.size = s; o = bpy.data.objects.new('a', L); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    global FILL; L = bpy.data.lights.new('f', 'AREA'); L.size = 6; FILL = L; o = bpy.data.objects.new('f', L); sc.collection.objects.link(o); o.location = (-1.5, -7, 2.5); o.rotation_euler = (-Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); sc.camera = o; return o
def shoot(name, f, out, cam, view=None, roll=None, fill=None):            # view=見る 向き roll=ななめ（なければ いつもの）
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
    f(); bug = name in BUG; FILL.energy = 260 if name == 'bocy' else 0 if bug or name == 'zari' else 620; FILL.energy = FILL.energy if fill is None else fill; cam.data.ortho_scale = 10
    if view: v = Vector(view)
    elif name == 'zari': v = Vector((-.25, -.35, 1))
    elif name == 'boot': v = Vector((-.5, -1, .5))
    elif name == 'bocy': v = Vector((-.75, -.8, .42))
    elif name == 'mega': v = Vector((-.95, -.8, .12))
    else: v = Vector((.0, -.42, 1)) if bug else Vector((-.1, -1, .22))
    v.normalize(); cam.location = v * 12; q = v.to_track_quat('Z', 'Y'); cam.rotation_euler = q.to_euler(); bpy.context.view_layer.update(); R = cam.matrix_world.to_3x3().transposed(); P = np.array([(R @ (o.matrix_world @ Vector(x.co)))[:] for o in col.objects for x in o.data.vertices][::3]); lo, hi = P.min(0), P.max(0)
    if roll: cam.rotation_euler.rotate_axis('Z', roll); bpy.context.view_layer.update(); R = cam.matrix_world.to_3x3().transposed(); P = np.array([(R @ (o.matrix_world @ Vector(x.co)))[:] for o in col.objects for x in o.data.vertices][::3]); lo, hi = P.min(0), P.max(0)
    if bug and name != 'bocy' and roll is None:                                         # ななめに 置いて、大きく見せる
        cam.rotation_euler.rotate_axis('Z', .62 if name not in ('ageha', 'monshiro', 'karasu', 'oomurasaki', 'akiakane', 'shiokara', 'oniyanma', 'ginyanma', 'haguro', 'kamikiri') else .22); bpy.context.view_layer.update(); R = cam.matrix_world.to_3x3().transposed(); P = np.array([(R @ (o.matrix_world @ Vector(x.co)))[:] for o in col.objects for x in o.data.vertices][::3]); lo, hi = P.min(0), P.max(0)
    c = (lo + hi) / 2; cam.location = v * 12; cam.location += cam.matrix_world.to_3x3() @ Vector((c[0], c[1], 0)); cam.data.ortho_scale = max(hi[0] - lo[0], (hi[1] - lo[1]) * W / H) * 1.06
    p = os.path.join(TMP, name + '.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); im = Image.open(p).convert('RGBA'); a = np.asarray(im).astype(float); pr = a.copy(); pr[..., :3] *= a[..., 3:] / 255; s = Image.fromarray(pr.astype(np.uint8)).resize((W, H), Image.LANCZOS); b = np.asarray(s).astype(float); b[..., :3] = np.clip(b[..., :3] * 255 / np.maximum(b[..., 3:], 1), 0, 255); im = Image.fromarray(b.astype(np.uint8)); im.save(os.path.join(out, name + '.webp'), quality=84, method=6, alpha_quality=85); print(name, os.path.getsize(os.path.join(out, name + '.webp')) // 1024, 'KB', flush=True)
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'zoo'); os.makedirs(out, exist_ok=True); A = {**BUG, **FISH}; cam = setup()
    for k in sys.argv[2:] or A: shoot(k, A[k], out, cam)
