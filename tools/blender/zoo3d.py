"""ゲームの 中の 虫：図鑑と 同じ 形を、軽い 立体に する → assets/mushi.glb（体 z_名前・羽 z_名前_l / _r）と assets/tex/mwing.webp（羽の 絵）
   python zoo3d.py。体の 長さ（足と ひげを のぞく）を 1 に そろえ、足の 先を 0 に する。頭は −Z"""
import sys, os, math, subprocess
H_ERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_ERE)
import zoo, zoo2, numpy as np
from zoo import bpy, bmesh, Vector, Image, lin, hx, col, ROOT, TMP
from mathutils import noise as NZ
LOD = 1; CW, CH, AW, AH = 204, 102, 1024, 1024; atlas = Image.new('RGBA', (AW, AH), (128, 110, 90, 0)); cells = []
e0, t0, s0, M0 = zoo.ell, zoo.tube, zoo.sheet, zoo.M
def M(c, *a, **k):
    m = bpy.data.materials.new('m'); m['c'] = lin(hx(c))[:3]; m['c2'] = lin(hx(k.get('c2') or c))[:3]; m['n'] = k.get('noise', 0); m['s'] = k.get('scale', 30); m['metal'] = k.get('metal', a[1] if len(a) > 1 else 0); return m
def TM(img, *a, **k):
    m = bpy.data.materials.new('w'); key = hash(img.tobytes())
    if key in cells: m['cell'] = cells.index(key); return m
    m['cell'] = i = len(cells); q = img.resize((CW - 6, CH - 6), Image.LANCZOS); a_ = np.asarray(q).copy(); al = a_[..., 3]
    if 20 < np.median(al[al > 0]) < 150: a_[..., 3] = np.clip(al.astype(int) * 1.5, 0, 255).astype(np.uint8)      # すきとおる 羽は、遠くでも 見える ように すこし こく
    atlas.paste(Image.fromarray(a_), (i % 5 * CW + 3, i // 5 * CH + 3)); cells.append(key); return m
def ell(x, y, z, rx, ry, rz, mat, rot=(0, 0, 0), taper=0, seg=40):
    r = max(rx, ry, rz); flat = min(rx, ry, rz) < .02; o = e0(x, y, z, rx, ry, rz, mat, rot, taper, max(5, int((7 if flat else 14 if r > .5 else 11 if r > .25 else 8 if r > .1 else 6) * LOD))); o['k'] = 1 if r > .1 else 0; return o
def tube(pts, r, mat, n=8):
    R = max(r) if not np.isscalar(r) else r; pts = [Vector(p) for p in pts]; rr = [r] * len(pts) if np.isscalar(r) else list(r); V, F, u = [], [], None; n = 3 if R < .035 else max(4, int((5 if R < .1 else 8 if R < .2 else 12) * LOD))
    Q, K = [], []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(2 if R >= .035 and len(pts) < 8 else 1): t = k / 2; Q.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); K.append(rr[i] + (rr[i + 1] - rr[i]) * t)
    Q.append(pts[-1]); K.append(rr[-1])
    for i, p in enumerate(Q):
        t = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); u = (t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))) if u is None else u - t * u.dot(t)).normalized(); w = t.cross(u); V += [p + (u * math.cos(q) + w * math.sin(q)) * max(K[i], .012) for q in (2 * math.pi * j / n for j in range(n))]
    for i in range(len(Q) - 1): F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    F += [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]; me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); o = zoo.add(me, mat); o['k'] = 1 if R > .07 or (pts[0] - pts[-1]).length > 2.5 else 0; return o
def sheet(x, y, z, w, h, mat, rot=(0, 0, 0), flip=False, curve=.0, n=14): o = s0(x, y, z, w, h, mat, rot, flip, curve, 3); o['k'] = 1; o['w'] = 'l' if flip else 'r'; return o
def legs(L, r, mat): [tube([(x * s, y, z) for x, y, z in p], [r * 1.15, r, r * .5][:len(p)], mat) for p in L for s in (-1, 1)]
for m in (zoo, zoo2): m.ell, m.tube, m.sheet, m.M, m.TM, m.legs = ell, tube, sheet, M, TM, legs
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = bpy.data.collections.new('o'); sc.collection.children.link(col); zoo.col = zoo2.col = col; zoo.sc = zoo2.sc = sc
mb, mw = bpy.data.materials.new('mushi'), bpy.data.materials.new('mwing'); tot = 0; KEEP = []
def bake(name, parts, sc_, off, mat, wing):
    V, F, C, U, N = [], [], [], [], []
    for o in parts:
        me = o.data; W = o.matrix_world; m = me.materials[0]; b = len(V); R = W.to_3x3().inverted().transposed()
        for v in me.vertices:
            p = (W @ v.co + off) * sc_; nr = (R @ v.normal).normalized(); V.append(p); N.append(nr)
            if wing: C.append((1, 1, 1, 1))
            else: k = max(0, min(1, .5 + NZ.noise(v.co * m['s'] * .35) * 1.3)) * min(1, m['n'] * 1.2); c = np.array(m['c']) * (1 - k) + np.array(m['c2']) * k; C.append((*(np.clip(c * (.62 + .38 * (.5 + .5 * nr.z)) * (1 + .25 * m['metal']), 0, 1)), 1))
        uv = me.uv_layers[0].data if wing else None
        for p in me.polygons:
            F.append([b + i for i in p.vertices])
            if wing: i = m['cell']; U += [((i % 5 * CW + 3 + uv[l].uv.x * (CW - 6)) / AW, 1 - (i // 5 * CH + 3 + (1 - uv[l].uv.y) * (CH - 6)) / AH) for l in p.loop_indices]
            else: U += [(0, 0)] * len(p.vertices)
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.polygons.foreach_set('use_smooth', [True] * len(F)); l = me.uv_layers.new(); l.data.foreach_set('uv', np.array(U, np.float32).ravel()); a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(C, np.float32).ravel()); me.normals_split_custom_set_from_vertices(N); me.materials.append(mat); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); KEEP.append(o); return sum(len(f) - 2 for f in F)
FLAP = {'hachi', 'aosuji', 'asagi', 'sukashi', 'morpho', 'yonaguni', 'meganeura', 'akiakane', 'shiokara', 'oniyanma', 'ginyanma', 'haguro', 'ageha', 'monshiro', 'karasu', 'oomurasaki', 'shumoku'}
for name, f in {**zoo.BUG, **zoo2.BUG2}.items():
    if name == 'hotaru': continue
    LOD = .62 if name in ('arthro', 'bocy', 'hachi') else 1; f(); bpy.context.view_layer.update(); P = np.array([(o.matrix_world @ v.co)[:] for o in col.objects if o.get('k') for v in o.data.vertices]); lo, hi = P.min(0), P.max(0); z0 = min((o.matrix_world @ v.co).z for o in col.objects for v in o.data.vertices); k = 1 / max(hi[0] - lo[0], hi[1] - lo[1]); off = Vector((0, -(lo[1] + hi[1]) / 2, -z0)); A = list(col.objects); B = [o for o in A if 'w' not in o]; n = bake('z_' + name, B, k, off, mb, False)
    if name in FLAP: n += sum(bake(f'z_{name}_{s}', [o for o in A if o.get('w') == s], k, off, mw, True) for s in 'lr')
    elif len(B) < len(A): n += bake(f'z_{name}_w', [o for o in A if 'w' in o], k, off, mw, True)
    tot += n; print(name, n, end=' ｜ '); [bpy.data.objects.remove(o, do_unlink=True) for o in A]
print('\nぜんぶで', tot, 'まい　羽の 絵', len(cells)); assert len(cells) <= 50
bpy.ops.object.select_all(action='DESELECT'); out = os.path.join(ROOT, 'assets', 'mushi.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_normals=True, export_texcoords=True, export_animations=False, export_skins=False)
a = np.asarray(atlas).copy(); m = a[..., 3] > 0                                            # ふちの 色を 外へ ひろげる（白い ふちどりを ふせぐ）
for _ in range(4):
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): r_, rm = np.roll(a, d, ax), np.roll(m, d, ax); q = ~m & rm; a[q, :3] = r_[q, :3]; m = m | q
w = os.path.join(ROOT, 'assets', 'tex', 'mwing.webp'); Image.fromarray(a).save(w, quality=80, method=6, alpha_quality=80, exact=True); print(os.path.getsize(out) // 1024, 'KB', os.path.getsize(w) // 1024, 'KB')
