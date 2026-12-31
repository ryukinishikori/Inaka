"""Blender(bpy)共通の道具。実行例: python tools/blender/textures.py"""
import bpy, numpy as np, os, math, tempfile
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'tex')
TMP = tempfile.mkdtemp()

def lin(c):
    c = np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def hexc(h): return np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.max_bounces = 5
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    return s

def mesh(name, verts, faces, cols=None, smooth=False, mat=None):
    """cols は頂点ごとの sRGB"""
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(verts).tolist(), [], [list(map(int, f)) for f in faces])
    if cols is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.c_[lin(cols), np.ones(len(cols))].astype(np.float32).ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat or vmat()); return ob

def vmat(rough=.9, trans=0):
    m = bpy.data.materials.new('v'); m.use_nodes = True; n = m.node_tree
    at = n.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'
    b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .15
    n.links.new(at.outputs['Color'], b.inputs['Base Color'])
    if trans:
        t = n.nodes.new('ShaderNodeBsdfTranslucent'); mx = n.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = trans
        n.links.new(at.outputs['Color'], t.inputs[0]); n.links.new(b.outputs[0], mx.inputs[1]); n.links.new(t.outputs[0], mx.inputs[2])
        n.links.new(mx.outputs[0], n.nodes['Material Output'].inputs[0])
    return m

def nmat():
    m = bpy.data.materials.new('n'); m.use_nodes = True; n = m.node_tree
    g = n.nodes.new('ShaderNodeNewGeometry'); a = n.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'
    a.inputs[1].default_value = a.inputs[2].default_value = (.5, .5, .5); e = n.nodes.new('ShaderNodeEmission')
    n.links.new(g.outputs['Normal'], a.inputs[0]); n.links.new(a.outputs[0], e.inputs[0]); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0])
    return m

def sun(energy=2, rot=(.6, .3, 0), angle=.3):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.angle = angle
    o = bpy.data.objects.new('s', l); o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); return o

def camera(loc, rot, scale):
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 500
    o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; return o

def shoot(w, h, samples=64, alpha=False, normal=False, exposure=0):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.film_transparent = alpha
    s.cycles.samples = 8 if normal else samples; s.cycles.filter_width = 1.2
    s.view_settings.view_transform = 'Raw' if normal else 'Standard'; s.view_settings.exposure = 0 if normal else exposure
    vl = bpy.context.view_layer; vl.material_override = nmat() if normal else None
    f = os.path.join(TMP, 'r.png'); s.render.filepath = f; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True); vl.material_override = None
    return np.asarray(Image.open(f)).astype(float) / 255

def bleed(a, n=24):
    """透明部分に色を広げて、縁が黒くなるのを防ぐ"""
    c, al = a[..., :3] * 1, a[..., 3]; m = al > .3; c[~m] = 0; m = m.astype(float)
    for _ in range(n):
        cs = sum(np.roll(c * m[..., None], s, (0, 1)) for s in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)))
        ms = sum(np.roll(m, s, (0, 1)) for s in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)))
        new = (m == 0) & (ms > 0); c[new] = cs[new] / ms[new][:, None]; m[new] = 1
    c[m == 0] = c[m > 0].mean(0) if (m > 0).any() else 0
    return np.dstack([c, al])

def save(name, a, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); p = os.path.join(OUT, name + '.webp')
    im.save(p, quality=q, method=6, exact=True); print(name, im.size, os.path.getsize(p) // 1024, 'KB', flush=True)

# ---- 継ぎ目のないノイズ ----
def fbm(n, beta=2.0, seed=0, ax=1, ay=1, lo=0):
    """周波数空間で作るので上下左右がつながる。ax,ayで引き伸ばし。0..1"""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f, f)
    k = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2); k[0, 0] = 1
    a = k ** (-beta / 2); a[k < lo] = 0; a[0, 0] = 0
    x = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * a).real
    x = (x - x.mean()) / (x.std() + 1e-9); return np.clip(x * .2 + .5, 0, 1)
def hnormal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5
def ramp(t, *stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.array([hexc(s[1]) for s in stops])
    return np.dstack([np.interp(t, xs, cs[:, i]) for i in range(3)])
def mixc(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]

# ---- 草・葉をたくさん並べる ----
class Bag:
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], 0
    def add(s, v, f, c):
        v = np.asarray(v, float); s.v.append(v); s.f += [[i + s.n for i in q] for q in f]
        c = np.asarray(c, float); s.c.append(np.broadcast_to(c, (len(v), 3)) if c.ndim == 1 else c); s.n += len(v)
    def obj(s, name='bag', smooth=False, mat=None): return mesh(name, np.vstack(s.v), s.f, np.clip(np.vstack(s.c), 0, 1), smooth, mat)
    def blade(s, p, d, up, L, w, col, bend=.4, seg=4, tip=None, side=None):
        """p根元 d曲がる向き up伸びる向き"""
        p, d, up = (np.asarray(q, float) for q in (p, d, up)); sd = np.cross(d, up) if side is None else np.asarray(side, float); sd = sd / (np.linalg.norm(sd) + 1e-9)
        t = np.linspace(0, 1, seg + 1)[:, None]; c = p + up * L * t * (1 - bend * .35 * t) + d * L * bend * t ** 2
        wd = w * np.maximum(.04, np.sin(np.pi * (.22 + .78 * t)) ) / 2
        v = np.empty((2 * seg + 2, 3)); v[0::2] = c - sd * wd; v[1::2] = c + sd * wd
        cc = np.repeat(np.asarray(col) * (1 - t) + np.asarray(col if tip is None else tip) * t, 2, 0)
        s.add(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(seg)], cc)
    def leaf(s, p, d, nrm, L, w, col, fold=.18, droop=.15):
        """中央で折れた葉っぱ"""
        p, d, nrm = (np.asarray(q, float) for q in (p, d, nrm)); d = d / np.linalg.norm(d); sd = np.cross(d, nrm); sd /= np.linalg.norm(sd) + 1e-9; nrm = np.cross(sd, d)
        v = [p]; pr = [(.12, .45), (.35, .95), (.62, .85), (.85, .42)]
        for t, k in pr:
            c = p + d * L * t - nrm * L * droop * t * t; v += [c - sd * w * k / 2 + nrm * w * fold * k, c, c + sd * w * k / 2 + nrm * w * fold * k]
        v.append(p + d * L - nrm * L * droop); f = [(0, 1, 2), (0, 2, 3)]
        for i in range(3): a = 1 + i * 3; f += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
        f += [(10, 13, 11), (11, 13, 12)]; col = np.asarray(col); cc = np.tile(col, (14, 1)); cc[[2, 5, 8, 11]] = np.clip(col * 1.25 + .03, 0, 1); s.add(v, f, cc)
    def tube(s, pts, rad, col, n=6):
        pts = np.asarray(pts, float); rad = np.broadcast_to(rad, len(pts)); a = np.linspace(0, 2 * np.pi, n, endpoint=False); v = []
        for i, p in enumerate(pts):
            t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9
            u = np.cross(t, [0, 0, 1] if abs(t[2]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(t, u)
            v.append(p + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * rad[i])
        s.add(np.vstack(v), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(pts) - 1) for j in range(n)], col)
