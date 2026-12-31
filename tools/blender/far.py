"""遠くの木（板に貼る写真）と入道雲を Cycles で撮影する"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import models as MD
def texmat(name, alpha):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; b.inputs['Specular IOR Level'].default_value = .1
    t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(OUT, name + '.webp')); a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    n.links.new(t.outputs[0], mx.inputs[6]); n.links.new(a.outputs[0], mx.inputs[7]); n.links.new(mx.outputs[2], b.inputs['Base Color'])
    if name == 'cedar':   # 重なりで真っ黒になるので、葉そのものの色を足す
        n.links.new(mx.outputs[2], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .55
    if alpha: n.links.new(t.outputs[1], b.inputs['Alpha'])
def trees():
    ims = []
    for f, H, ex in ((lambda: MD.cedar('c1', 21, 14, 2), 14.6, 1.15), (lambda: MD.cedar('c2', 22, 14, 2), 14.6, 1.15), (lambda: MD.broad('b1', 1, 9, 2), 9.6, .45), (lambda: MD.broad('b2', 5, 9, 2), 9.6, .45)):
        reset(); bpy.context.scene.cycles.transparent_max_bounces = 60; bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 1.2; [texmat(n, n != 'bark') for n in ('leaf', 'cedar', 'bark')]; f().finish(ao=0, ground=False); sun(1.6, (.75, .25, .3), .6); camera((0, -60, H / 2 - .1), (math.pi / 2, 0, 0), H); ims.append(bleed(shoot(512, 512, 48, alpha=True, exposure=ex), 30))
    save('trees', np.hstack(ims), 86)
def clouds():
    ims = []
    for seed, W, Hh in ((1, 1.0, 1.0), (2, 1.3, .62), (3, 1.35, .42)):
        s = reset(); r = np.random.default_rng(seed); s.cycles.volume_step_rate = 1.2; s.cycles.volume_bounces = 4; s.cycles.max_bounces = 6; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.42, .58, .85, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .75
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.5)); o = bpy.context.object; o.scale = (4, 2.4, 3); m = bpy.data.materials.new('cl'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); L = n.links.new
        def N(t, **k):
            q = n.nodes.new(t); [setattr(q, a, b) for a, b in k.items()]; return q
        geo = N('ShaderNodeNewGeometry'); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.5; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .58; off = N('ShaderNodeVectorMath'); off.inputs[1].default_value = (seed * 7.1, 0, 0); L(geo.outputs['Position'], off.inputs[0]); L(off.outputs[0], nz.inputs['Vector'])
        last = None
        for i in range(15):          # もくもくの塊
            t = i / 14; zc = .25 + t * 2.1 * Hh; sp = (1 - t * .75) * .95 * W; c = (r.uniform(-sp, sp), r.uniform(-.3, .3), zc); rad = (.62 - .22 * t) * r.uniform(.75, 1.15) * (.75 + .25 * Hh)
            d = N('ShaderNodeVectorMath', operation='DISTANCE'); d.inputs[1].default_value = c; L(geo.outputs['Position'], d.inputs[0]); q = N('ShaderNodeMath', operation='DIVIDE'); L(d.outputs['Value'], q.inputs[0]); q.inputs[1].default_value = rad
            if last: mn = N('ShaderNodeMath', operation='SMOOTH_MIN'); mn.inputs[2].default_value = .15; L(last, mn.inputs[0]); L(q.outputs[0], mn.inputs[1]); last = mn.outputs[0]
            else: last = q.outputs[0]
        sub = N('ShaderNodeMath', operation='MULTIPLY_ADD'); L(nz.outputs[0], sub.inputs[0]); sub.inputs[1].default_value = 1.5; sub.inputs[2].default_value = .25; d2 = N('ShaderNodeMath', operation='SUBTRACT'); L(sub.outputs[0], d2.inputs[0]); L(last, d2.inputs[1])
        sep = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], sep.inputs[0]); fl = N('ShaderNodeMapRange'); fl.inputs[1].default_value = .1; fl.inputs[2].default_value = .4; L(sep.outputs[2], fl.inputs[0]); k = N('ShaderNodeMath', operation='MULTIPLY'); k.inputs[1].default_value = 75; k.use_clamp = False; L(d2.outputs[0], k.inputs[0]); k2 = N('ShaderNodeMath', operation='MULTIPLY'); L(k.outputs[0], k2.inputs[0]); L(fl.outputs[0], k2.inputs[1]); mx = N('ShaderNodeMath', operation='MAXIMUM'); L(k2.outputs[0], mx.inputs[0]); mx.inputs[1].default_value = 0
        v = N('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (.98, .98, .98, 1); v.inputs['Anisotropy'].default_value = .35; L(mx.outputs[0], v.inputs['Density']); out = N('ShaderNodeOutputMaterial'); L(v.outputs[0], out.inputs['Volume']); o.data.materials.append(m)
        sun(5.5, (.75, .55, 0), .05); camera((0, -30, 1.5), (math.pi / 2, 0, 0), 4); im = shoot(512, 384, 40, alpha=True, exposure=.1); save('cloud%d' % seed, bleed(im, 30), 82)
if __name__ == '__main__': [globals()[a]() for a in sys.argv[1:] or ('trees', 'clouds')]
