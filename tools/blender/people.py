"""人（主人公・村人・巨人・宇宙人）を作り assets/people/*.glb と assets/tex/p_*.webp に書き出す。
体の形は MakeHuman / MPFB2 の CC0 データ（PyPI の anny パッケージに同梱の data/mpfb2）を使う。
実行: MPFB_DATA=.../anny/data/mpfb2 python tools/blender/people.py [名前...]   PREVIEW=接頭辞 を付けると確認画像だけ作る"""
import sys, os, json, gzip; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D = os.environ['MPFB_DATA']; RNG = np.random.default_rng(4)

# ---------- 素体 ----------
def load_base():
    v, vt, f, g, groups = [], [], [], None, {}
    for l in open(f'{D}/3dobjs/base.obj'):
        t = l.split()
        if not t: continue
        if t[0] == 'v': v.append([float(q) for q in t[1:4]])
        elif t[0] == 'vt': vt.append([float(q) for q in t[1:3]])
        elif t[0] == 'g': g = t[1]; groups.setdefault(g, [])
        elif t[0] == 'f': groups[g].append(len(f)); f.append([[int(p) - 1 for p in q.split('/')[:2]] for q in t[1:]])
    return np.array(v), np.array(vt), f, groups
BV, BT, BF, BG = load_base()
JV = {g: sorted({p[0] for i in fs for p in BF[i]}) for g, fs in BG.items() if g.startswith('joint')}
RIG = json.load(open(f'{D}/rigs/standard/rig.game_engine.json')); RIG = RIG.get('bones', RIG)
WJ = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
def target(p):
    d = np.zeros_like(BV)
    for l in gzip.open(f'{D}/targets/{p}.target.gz', 'rt'):
        t = l.split()
        if len(t) == 4 and t[0][0] != '#': d[int(t[0])] = [float(q) for q in t[1:]]
    return d
KEEP = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')]
PAR = {'pelvis': None, 'spine_01': 'pelvis', 'spine_02': 'spine_01', 'spine_03': 'spine_02', 'neck_01': 'spine_03', 'head': 'neck_01'}
for s in 'lr': PAR.update({f'clavicle_{s}': 'spine_03', f'upperarm_{s}': f'clavicle_{s}', f'lowerarm_{s}': f'upperarm_{s}', f'hand_{s}': f'lowerarm_{s}', f'thigh_{s}': 'pelvis', f'calf_{s}': f'thigh_{s}', f'foot_{s}': f'calf_{s}'})
def joint(V, e): return V[JV[e['cube_name']]].mean(0) if e['strategy'] == 'CUBE' else V[e['vertex_indices']].mean(0)
def rot(ax, a):
    x, y, z = ax / np.linalg.norm(ax); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
def body(age, gender, muscle='average', weight='average', extra=(), height=None):
    """age: {'child':.7,'baby':.3} など。戻り値: 頂点(Blender座標 m), 関節, 重み(頂点×骨)"""
    V = BV.copy()
    for a, k in age.items():
        V += k * target(f'macrodetails/asian-{gender}-{a}') + k * target(f'macrodetails/universal-{gender}-{a}-{muscle}muscle-{weight}weight')
    for p, k in (*extra, ('mouth/mouth-angles-up', .7)): V += k * target(p)
    V = np.c_[V[:, 0], -V[:, 2], V[:, 1]] * .1
    H = {b: joint(V, RIG[b]['head']) for b in RIG}; T = {b: joint(V, RIG[b]['tail']) for b in RIG}
    W = {b: np.zeros(len(V)) for b in RIG}
    for b, l in WJ.items():
        if b in W and l: a = np.array(l); W[b][a[:, 0].astype(int)] = a[:, 1]
    for s in 'lr':                                       # 指を自然に曲げて、骨は手にまとめる
        nrm = np.cross(T[f'middle_01_{s}'] - H[f'middle_01_{s}'], H[f'index_01_{s}'] - H[f'pinky_01_{s}']) * (1 if s == 'l' else -1); g = 22 if s == 'l' else 50
        for fi in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            M = np.eye(4)
            for i in (1, 2, 3):
                b = f'{fi}_0{i}_{s}'; d = T[b] - H[b]; ax = np.cross(d, nrm) if fi != 'thumb' else H[f'middle_01_{s}'] - H[f'pinky_01_{s}']; r = rot(ax, math.radians(g * (.55 if fi == 'thumb' else 1)) * (-1 if fi != 'thumb' else (.6 if s == 'l' else -.6)))
                L = np.eye(4); L[:3, :3] = r; L[:3, 3] = H[b] - r @ H[b]; M = M @ L; w = W[b][:, None]; W['hand_' + s] += W[b]
                if not hasattr(body, 'acc'): body.acc = {}
                body.acc[b] = (M.copy(), w)
        dv = sum(w * ((V @ M[:3, :3].T + M[:3, 3]) - V) for b, (M, w) in body.acc.items() if b.endswith(s)); V = V + dv
    W['pelvis'] += W.pop('Root')
    for s in 'lr': W['foot_' + s] += W[f'ball_{s}']
    w = np.stack([W[b] for b in KEEP], 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
    z0 = V[sorted({p[0] for i in BG['body'] for p in BF[i]}), 2].min(); V[:, 2] -= z0
    for b in H: H[b] = H[b] - [0, 0, z0]; T[b] = T[b] - [0, 0, z0]
    k = 1 if height is None else height / V[sorted({p[0] for i in BG['body'] for p in BF[i]}), 2].max()
    return V * k, {b: (H[b] * k, T[b] * k) for b in KEEP}, w
# ---------- 形の部品 ----------
class Part:
    def __init__(s, V, F, W, UV, kind, scale=1, uv0=None): s.hem = None; s.V, s.F, s.W, s.UV, s.kind, s.scale, s.uv0 = np.asarray(V, float), [list(f) for f in F], W, UV, kind, scale, uv0
def from_body(V, W, faces, kind, scale=1, vmap=None):
    idx = sorted({p[0] for i in faces for p in BF[i]}); m = {a: b for b, a in enumerate(idx)}
    F = [[m[p[0]] for p in BF[i]] for i in faces]; uv = [[BT[p[1]] for p in BF[i]] for i in faces]
    q = Part(V[idx], F, W[idx], uv, kind, scale); q.idx = np.array(idx); q.uv0 = uv; return q
def nbr(F, n):
    a, b = [], []
    for f in F:
        for i in range(len(f)): a += [f[i], f[(i + 1) % len(f)]]; b += [f[(i + 1) % len(f)], f[i]]
    e = np.unique(np.c_[a, b], axis=0); return e[:, 0], e[:, 1], np.maximum(np.bincount(e[:, 0], minlength=n), 1)
def border(F):
    c = {}
    for f in F:
        for i in range(len(f)): a, b = f[i], f[(i + 1) % len(f)]; c[(min(a, b), max(a, b))] = c.get((min(a, b), max(a, b)), 0) + 1
    return [e for e, k in c.items() if k == 1]
def normals(V, F):
    n = np.zeros_like(V)
    for f in F: a = np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]]); n[f] += a
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def relax(V, F, it, k=.5, pin=None):
    a, b, c = nbr(F, len(V)); V = V.copy()
    for _ in range(it):
        m = np.stack([np.bincount(a, V[b, i], len(V)) for i in range(3)], 1) / c[:, None]; d = (m - V) * k
        if pin is not None: d[pin] = 0
        V += d
    return V
def cloth(V, W, J, sel, kind, off, it=12, fold=.004, hem=.012, scale=1, seed=0, shape=None):
    """体の面を写しとり、ふくらませてなめらかにし、しわと裾の折り返しをつけた服"""
    n = normals(V, [[p[0] for p in BF[i]] for i in BG['body']]); p = from_body(V, W, sel, kind, scale); N = n[p.idx]; q = p.V + N * (off(p.V) if callable(off) else off)[:, None] if callable(off) else p.V + N * off
    E = border(p.F); B = np.unique(np.array(E).ravel()); q = relax(q, p.F, it, .5, B); eb = {}
    for a, b in E: eb.setdefault(a, []).append(b); eb.setdefault(b, []).append(a)
    for _ in range(14):                                 # 裾の線をなめらかに
        o = q.copy()
        for a, l in eb.items():
            if len(l) == 2: q[a] = o[a] * .4 + (o[l[0]] + o[l[1]]) * .3
    N2 = normals(q, p.F); body_d = ((q - p.V) * N2).sum(1); q += N2 * np.maximum(0, .006 - body_d)[:, None]      # 体にめりこませない
    if shape: q = shape(q)
    if fold: q += N2 * ((noise3(q * [26, 26, 11], seed) - .5) * 2 * fold)[:, None]
    p.V = q; m = {int(b): len(q) + i for i, b in enumerate(B)}; inner = q[B] - N2[B] * hem; p.V = np.vstack([q, inner]); p.hem = np.zeros(len(p.V)); p.hem[B] = 1; p.hem[len(q):] = 1; p.W = np.vstack([p.W, p.W[B]]); es = {(f[i], f[(i + 1) % len(f)]): (fi, i) for fi, f in enumerate(p.F) for i in range(len(f))}
    for a, b in E:
        k = es.get((a, b)); a, b = (a, b) if k else (b, a); fi, i = es[(a, b)]; u, v = p.UV[fi][i], p.UV[fi][(i + 1) % len(p.UV[fi])]; p.F.append([b, a, m[a], m[b]]); p.UV.append([v, u, u, v]); p.uv0 = p.UV
    return p
def split4(p):
    """面を4つに割って細かくする"""
    V, W = list(p.V), list(p.W); mid = {}; F, U, U0 = [], [], []; h = list(p.hem) if p.hem is not None else [0] * len(V)
    def md(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: mid[k] = len(V); V.append((V[a] + V[b]) / 2); W.append((W[a] + W[b]) / 2); h.append((h[a] + h[b]) / 2)
        return mid[k]
    for f, u in zip(p.F, p.UV):
        n = len(f); u = [np.asarray(q, float) for q in u]; e = [md(f[i], f[(i + 1) % n]) for i in range(n)]; eu = [(u[i] + u[(i + 1) % n]) / 2 for i in range(n)]
        if n == 4:
            c = len(V); V.append(sum(V[i] for i in f) / 4); W.append(sum(W[i] for i in f) / 4); h.append(sum(h[i] for i in f) / 4); cu = sum(u) / 4
            for i in range(4): F.append([f[i], e[i], c, e[i - 1]]); U.append([u[i], eu[i], cu, eu[i - 1]])
        else:
            for i in range(3): F.append([f[i], e[i], e[i - 1]]); U.append([u[i], eu[i], eu[i - 1]])
            F.append(e); U.append(eu)
    r = Part(np.array(V), F, np.array(W), U, p.kind, p.scale); r.hem = np.array(h); return r
def straight(p):
    """すそ・そで口・えりを、まっすぐな線に そろえる（面の切れ目の ギザギザを なくす）"""
    if p.hem is None: return p
    on = p.hem > .99; nb = {}
    for f in p.F:
        for i in range(len(f)):
            a, b = f[i], f[(i + 1) % len(f)]; nb.setdefault(a, set()).add(b); nb.setdefault(b, set()).add(a)
    seen = set(); d = np.zeros_like(p.V); w = np.zeros(len(p.V))
    for s0 in np.nonzero(on)[0]:
        if s0 in seen: continue
        st, L = [s0], []; seen.add(s0)
        while st:
            a = st.pop(); L.append(a)
            for b in nb.get(a, ()):
                if on[b] and b not in seen: seen.add(b); st.append(b)
        if len(L) < 12: continue
        q = p.V[L]; c = q.mean(0); n = np.linalg.svd(q - c, full_matrices=False)[2][2]; d[L] = -np.outer((q - c) @ n, n) * .92; w[L] = 1
    for i in np.nonzero((p.hem > 0) & ~on)[0]:             # となりの 面も なじませる
        b = [j for j in nb.get(i, ()) if w[j]]
        if b: d[i] = d[b].mean(0) * .6
    p.V = p.V + d; return p
def drape(p, V, body, pin, slack=.05, frames=36, stiff=4):
    """Blender の布シミュレーションで、体に着せて本物のしわを作る"""
    s = bpy.context.scene; bm_ = bpy.data.meshes.new('col'); bm_.from_pydata(V.tolist(), [], body); bo = bpy.data.objects.new('col', bm_); s.collection.objects.link(bo); c = bo.modifiers.new('c', 'COLLISION'); bo.collision.thickness_outer = .003; bo.collision.cloth_friction = 12
    me = bpy.data.meshes.new('cl'); me.from_pydata(p.V.tolist(), [], p.F); o = bpy.data.objects.new('cl', me); s.collection.objects.link(o); g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > .01)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); q = m.settings; q.quality = 7; q.mass = .16; q.tension_stiffness = q.compression_stiffness = stiff; q.shear_stiffness = stiff * .6; q.bending_stiffness = .06; q.vertex_group_mass = 'pin'; q.pin_stiffness = 1; q.shrink_min = -slack; m.collision_settings.distance_min = .003; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = False; m.point_cache.frame_end = frames
    for fr in range(1, frames + 1): s.frame_set(fr)
    r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); N = np.array([v.co[:] for v in r.vertices]); d = np.linalg.norm(N - p.V, axis=1); print('布', p.kind, 'さいだいの動き', d.max().round(3), flush=True); bpy.data.objects.remove(o); bpy.data.objects.remove(bo); s.frame_set(1); p.V = N if np.isfinite(N).all() else p.V; return p
def iron(p, CV, cf, J, K):
    """胸まわりの不自然なひだをのばし、体にめりこんだ所を外へ出す"""
    E = {}; cnt = {}
    for f in p.F:
        for a, b in zip(f, list(f[1:]) + [f[0]]): E.setdefault(a, set()).add(b); E.setdefault(b, set()).add(a); k = (min(a, b), max(a, b)); cnt[k] = cnt.get(k, 0) + 1
    edge = {i for k, c in cnt.items() if c == 1 for i in k}; n = len(p.V); z = p.V[:, 2]; top = J['neck_01'][0][2]; low = J['pelvis'][0][2] + .04 * K; w = np.clip((z - low) / (.05 * K), 0, 1) * np.clip((top - .05 * K - z) / (.04 * K), 0, 1) * (p.V[:, 1] < 0) * (np.abs(p.V[:, 0]) < .14 * K); w = .12 + .5 * w
    T_ = BVHTree.FromPolygons(CV.tolist(), cf); idx = [i for i in range(n) if i in E and i not in edge]; nb = [list(E[i]) for i in idx]; W_ = w[idx][:, None]
    for r in range(26):
        A_ = np.array([p.V[q].mean(0) for q in nb]); p.V[idx] = p.V[idx] * (1 - W_ * (r < 26)) + A_ * W_ if r < 4 else np.where(W_ > .3, p.V[idx] * (1 - W_) + A_ * W_, p.V[idx])
    for i in range(n):
        h, nrm, _, d = T_.find_nearest(Vector(p.V[i])); s = (Vector(p.V[i]) - h).dot(nrm)
        if s < .006 * K: p.V[i] = np.array(h + nrm * .006 * K)
    for r in range(7): A_ = np.array([p.V[q].mean(0) for q in nb]); p.V[idx] = p.V[idx] * .5 + A_ * .5
    return p
def wrinkle(P, K):
    """細かいしわの高さ（法線マップ用）"""
    q = P / K; w = np.c_[noise3(q * 7, 31), noise3(q * 7, 32), noise3(q * 7, 33)] - .5; a = noise3((q + w * .16) * [17, 17, 8], 34); b = noise3((q + w * .1) * [34, 34, 19], 35); return (1 - np.abs(a * 2 - 1)) ** 2 * .0035 + (1 - np.abs(b * 2 - 1)) ** 2 * .0011
def noise3(P, seed=0):
    """値ノイズ 0..1"""
    P = np.asarray(P, float) + 100.3 + seed * 17.1; i = np.floor(P).astype(np.int64); f = P - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[..., 0] + dx) * 374761393 + (i[..., 1] + dy) * 668265263 + (i[..., 2] + dz) * 2147483647; h = (h ^ (h >> 13)) * 1274126177; h = ((h ^ (h >> 16)) & 0xffff) / 65535
                r = r + h * (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
    return r
def fbm3(P, s=0): return noise3(P, s) * .55 + noise3(np.asarray(P) * 2.1, s + 1) * .28 + noise3(np.asarray(P) * 4.3, s + 2) * .17
def lathe(prof, n, c, kind, bone, scale=1, sx=1, sy=1, tilt=0):
    V, F, UV = [], [], []; k = len(prof)
    for r, z in prof:
        for j in range(n + 1): a = 2 * math.pi * j / n; V.append([math.sin(a) * r * sx, -math.cos(a) * r * sy, z])
    for i in range(k - 1):
        for j in range(n): F.append([i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j]); UV.append([(j / n, i / k * .4), ((j + 1) / n, i / k * .4), ((j + 1) / n, (i + 1) / k * .4), (j / n, (i + 1) / k * .4)])
    V = np.array(V) @ rot(np.array([1., 0, 0]), tilt).T + c; W = np.zeros((len(V), len(KEEP))); W[:, KEEP.index(bone)] = 1
    return Part(V, F, W, UV, kind, scale)
def mino(parts, V, J, B, K, hipz, wz):
    """わらの 腰みの。ひもから 2だんに たらす"""
    top = wz + .05 * K; Vs, F, U, Ws = [], [], [], []; m = (np.abs(V[:, 2] - top) < .05 * K) & (np.abs(V[:, 0]) < .26 * K); c = np.array([0, (V[m][:, 1].min() + V[m][:, 1].max()) / 2]); rx, ry = np.abs(V[m][:, 0]).max() + .02 * K, np.ptp(V[m][:, 1]) / 2 + .02 * K
    for row in (0, 1):
        for a in np.linspace(0, 2 * math.pi, 96, endpoint=False) + row * .03:
            a = a + RNG.uniform(-.02, .02); L = (.30 if row else .19) * K * RNG.uniform(.85, 1.12); w = .030 * K; k0 = len(Vs); d = np.array([math.sin(a), -math.cos(a), 0]); t = np.array([math.cos(a), math.sin(a), 0]); fl = RNG.uniform(.9, 1.3); ux = RNG.uniform(0, .8)
            for i in range(4):
                s = i / 3; o = np.array([d[0] * rx, c[1] + d[1] * ry, top - L * s]) + d * ((.012 + .004 * (1 - row)) * K + .085 * K * s ** 1.3 * fl); ww = w * (1 - .35 * s)
                for g in (-1, 0, 1): Vs.append(o + t * ww * g * .5 + d * (.006 * K if g == 0 else 0)); q = np.zeros(len(KEEP)); h = np.clip((hipz - o[2]) / (.25 * K), 0, 1) * .55; sd = (1 + np.clip(d[0] * 2.2, -1, 1)) / 2; q[B['pelvis']] = 1 - h; q[B['thigh_l']] = h * sd; q[B['thigh_r']] = h * (1 - sd); Ws.append(q)
            for i in range(3):
                for j in (0, 1): z = k0 + i * 3 + j; F.append([z + 3, z + 4, z + 1, z]); U.append([(ux + j * .03, i * .08 + .08), (ux + j * .03 + .03, i * .08 + .08), (ux + j * .03 + .03, i * .08), (ux + j * .03, i * .08)])
    parts.append(Part(Vs, F, np.array(Ws), U, 'mino', .5)); n = 28; pel = lambda v: {'pelvis': .7, 'spine_01': .3}
    parts.append(ring([(math.sin(t) * (rx + .016 * K), c[1] - math.cos(t) * (ry + .016 * K), top + .004 * K * math.sin(t * 9)) for t in np.linspace(0, 2 * math.pi, n)], .016 * K, 6, 'mino', pel, .4))
# ---------- 人を組み立てる ----------
def build(name, sp):
    V, J, W = body(sp['age'], sp['sex'], sp.get('muscle', 'average'), sp.get('weight', 'average'), sp.get('extra', ()), sp['height']); dom = W.argmax(1); V = alienize(V, J, W) if sp.get('alien') else V; K = sp['height'] / 1.7
    def along(b):
        a, t = J[b]; d = t - a; return ((V - a) @ d) / (d @ d)
    T = {b: along(b) for b in ('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'neck_01')}; B = {b: i for i, b in enumerate(KEEP)}
    inb = lambda *n: np.isin(dom, [B[q] for q in n]); fsel = lambda m: [i for i in BG['body'] if all(m[p[0]] for p in BF[i])]
    trunk = inb('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'); wz = J['spine_01'][0][2]; hipz = J['thigh_l'][0][2]; hd = J['head'][0]
    parts, hide = [], np.zeros(len(V), bool); top, bot = sp.get('top'), sp.get('bottom'); bone_w = lambda b, n: np.eye(len(KEEP))[[B[b]]].repeat(n, 0)
    def arm(t): m = np.zeros(len(V), bool); [m.__ior__((inb('upperarm_' + s) & (T['upperarm_' + s] < t)) | (inb('lowerarm_' + s) & (T['lowerarm_' + s] < t - 1))) for s in 'lr']; return m
    def leg(t): m = np.zeros(len(V), bool); [m.__ior__((inb('thigh_' + s) & (T['thigh_' + s] < t)) | (inb('calf_' + s) & (T['calf_' + s] < t - 1))) for s in 'lr']; return m
    if bot:
        L = {'shorts': .82, 'pants': 1.9 if sp.get('shoes') != 'boots' else 1.5, 'wrap': .3}[bot['t']]; m = (trunk & (V[:, 2] < wz + .03 * K)) | leg(L); loose = bot.get('loose', .018) * K
        def sh(q):                                       # 太ももの外へ広げてゆったりさせる
            o = q.copy(); k = np.clip((hipz - q[:, 2]) / (hipz * .5), 0, 1); s = np.sign(q[:, 0]); cx = s * abs(J['thigh_l'][0][0]) * .95; o[:, 0] = cx + (q[:, 0] - cx) * (1 + .16 * k * (bot['t'] == 'shorts')); o[:, 0] = np.where(np.abs(o[:, 0]) < .006, .006 * s, o[:, 0]); return o
        parts.append(cloth(V, W, J, fsel(m), 'bottom', lambda q: loose * np.clip((wz + .05 * K - q[:, 2]) / (.2 * K), .3, 1), 14, .005 * K if not sp.get('drape') else 0, .012 * K, 1, 3, sh)); hide |= (trunk & (V[:, 2] < wz)) | leg(L - .12)
    if top:
        L = {'tank': .02, 'tee': .62, 'long': 1.86}[top['t']]; zb = hipz - (.02 if top['t'] != 'coat' else .1) * K - top.get('hem', -.05 if sp.get('apron') else 0) * K; m = (trunk & (V[:, 2] > zb)) | arm(L) | (leg(.3) & (V[:, 2] > zb)); loose = top.get('loose', .02) * K
        if top['t'] == 'tank': m &= ~(inb('clavicle_l', 'clavicle_r') & (np.abs(V[:, 0]) > abs(J['upperarm_l'][0][0]) * .82))
        def st(q):
            o = q.copy(); k = np.clip((J['spine_03'][0][2] - q[:, 2]) / (J['spine_03'][0][2] - zb), 0, 1) * (np.abs(q[:, 0]) < abs(J['upperarm_l'][0][0]) * 1.05); o[:, 0] *= 1 + .07 * k; o[:, 1] = q[:, 1] * (1 + .10 * k) - 0; return o
        parts.append(cloth(V, W, J, fsel(m), 'top', loose + .008 * K, 16, .006 * K if not sp.get('drape') else 0, .014 * K, 1, 7, st)); hide |= (trunk & (V[:, 2] > zb + .03 * K) & ~inb('clavicle_l', 'clavicle_r')) | arm(L - .15) | (inb('spine_03') & (V[:, 2] < J['neck_01'][0][2] - .17 * K))
        if sp.get('drape'): hide &= V[:, 2] < J['neck_01'][0][2] - .125 * K
    if sp.get('drape'):
        full = [[p[0] for p in BF[i]] for i in BG['body']]
        for i, p in enumerate(parts):
            p = split4(p); z = p.V[:, 2]
            if p.kind == 'top': nk = J['neck_01'][0]; pin = np.clip(1.45 - np.linalg.norm((p.V - nk) * [1, 1, .8], axis=1) / (.085 * K), 0, 1); CV = np.vstack([V] + [p2.V for p2 in parts[:i]]); o_ = len(V); cf = list(full)
            if p.kind == 'top':
                for p2 in parts[:i]: cf += [[a + o_ for a in g] for g in p2.F]; o_ += len(p2.V)
                p = drape(p, CV, cf, pin, .035); p = iron(p, CV, cf, J, K)
            else: pin = np.clip((z - (wz - .02 * K)) / (.03 * K), 0, 1); p = drape(p, V, full, pin, .045)
            p.uv0 = p.UV; parts[i] = p
    for p in parts: straight(p)
    if sp.get('mino'): mino(parts, V, J, B, K, hipz, wz)
    if sp.get('apron'):
        zb = J['calf_l'][0][2] + .07 * K; zt = J['spine_03'][0][2] + .06 * K; CV = np.vstack([p.V for p in parts]); n, mrow = 17, 13; X = np.linspace(-1, 1, n); Z = np.linspace(zt, zb, mrow); Y = np.zeros((mrow, n)); half = lambda z: K * (.105 + .075 * np.clip((zt - z) / (.16 * K), 0, 1) + .03 * np.clip((hipz - z) / (.4 * K), 0, 1))
        for i, z in enumerate(Z):
            for j, x in enumerate(X * half(z)):
                m = (np.abs(CV[:, 0] - x) < .03 * K) & (np.abs(CV[:, 2] - z) < .035 * K); Y[i, j] = CV[m][:, 1].min() if m.any() else np.nan
        for i in range(mrow): v = Y[i]; ok = ~np.isnan(v); Y[i] = np.interp(X, X[ok], v[ok]) if ok.sum() > 2 else Y[i - 1]
        for i in range(1, mrow):
            if Z[i] < hipz + .06 * K: Y[i] = np.minimum(Y[i], Y[i - 1] - .003 * K + .010 * K * np.sin(X * 8 + 1) * (i / mrow))
        for _ in range(3): Y[1:-1, 1:-1] = Y[1:-1, 1:-1] * .4 + .15 * (Y[:-2, 1:-1] + Y[2:, 1:-1] + Y[1:-1, :-2] + Y[1:-1, 2:])
        Y -= .014 * K; Vs = [[x * half(z), Y[i, j], z] for i, z in enumerate(Z) for j, x in enumerate(X)]; T_ = BVHTree.FromPolygons(V.tolist(), [[p[0] for p in BF[i]] for i in BG['body']]); Ws, F, U = [], [], []
        for i, z in enumerate(Z):
            for j, x in enumerate(X):
                if z > hipz - .02 * K: h_ = T_.find_nearest(Vector(Vs[i * n + j])); w = W[BF[BG['body'][h_[2]]][0][0]].copy(); w[[B[f'{q}_{t}'] for q in ('upperarm', 'lowerarm', 'hand') for t in 'lr']] = 0; w = w / max(w.sum(), 1e-6)
                else: w = np.zeros(len(KEEP)); k = np.clip((hipz - z) / (.4 * K), 0, 1) * .6; w[B['pelvis']] = 1 - k; w[B['thigh_l']] = k * (1 + x) / 2; w[B['thigh_r']] = k * (1 - x) / 2
                Ws.append(w)
        for i in range(mrow - 1):
            for j in range(n - 1): F.append([(i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1, i * n + j]); U.append([(q * .3 / n, -r_ * .5 / mrow) for q, r_ in ((j, i + 1), (j + 1, i + 1), (j + 1, i), (j, i))])
        parts.append(Part(Vs, F, np.array(Ws), U, 'apron', .7))
    sho = sp.get('shoes', 'sneaker')
    if sho != 'none':
        lim = {'sneaker': .93, 'boots': .30, 'sandal': 9}[sho]
        for s in 'lr':
            if sho == 'sandal': continue
            m = inb('foot_' + s) | (inb('calf_' + s) & (T['calf_' + s] > lim)); f = fsel(m)
            def shoe(q, s=s):                            # 指の形を消し、底を平らに
                o = q.copy(); c = q[q[:, 2] < .1 * K]; lo = q[:, 2] < .035 * K; o[lo, 2] = np.minimum(o[lo, 2], .004 * K); fr = q[:, 1].min(); k = np.clip((q[:, 2] - .035 * K) / (.05 * K), 0, 1); return o
            import bmesh; fq = V[inb('foot_' + s) & (V[:, 2] < .085 * K)]; fc = fq.mean(0); bm = bmesh.new(); [bm.verts.new(q) for q in np.vstack([(fq - fc) * [1.10, 1.06, 1.0] + fc, np.c_[(fq[:, :2] - fc[:2]) * [1.12, 1.07] + fc[:2], np.full(len(fq), -.004 * K)][::3]])]; h_ = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({g for g in h_['geom_interior'] + h_['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS'); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .02 * K], cuts=2, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); bm.faces.ensure_lookup_table()
            hv = np.array([v.co[:] for v in bm.verts]); hf = [[v.index for v in g.verts] for g in bm.faces if g.is_valid]; bm.free(); hf = [g for g in hf if len(set(g)) == 3]; lo = hv[:, 2] < .012 * K; hv2 = relax(hv, hf, 6, .5, lo); hw = np.zeros((len(hv), len(KEEP))); hw[:, B['foot_' + s]] = 1; hc_ = hv[:, :2].mean(0); hr = np.hypot(*(hv[:, :2] - hc_).T); ha = np.arctan2(hv[:, 0] - hc_[0], hv[:, 1] - hc_[1]) / 6.2832; un = lambda i, g: ha[i] + (1 if max(ha[j] for j in g) - ha[i] > .5 else 0); hu = [[(hv[i][1] / K * 1.2, hv[i][0] / K * 1.2 - 1) if all(hv[j][2] < .012 * K for j in g) else (un(i, g) * .5, (hv[i][2] + .7 * (hr.max() - hr[i])) / K * 1.2) for i in g] for g in hf]; parts.append(Part(hv2, hf, hw, hu, 'shoe', .8))
            parts.append(cloth(V, W, J, [i for i in f if min(V[p[0]][2] for p in BF[i]) > .035 * K], 'shoe', (.013 if sho == 'sneaker' else .020) * K, 20, 0, .01 * K, .8, 0, None)); hide |= inb('foot_' + s) | (inb('calf_' + s) & (T['calf_' + s] > lim + .1))
    if sho == 'sandal':
        for s in 'lr':
            f = V[inb('foot_' + s) & (V[:, 2] < .03 * K)]; x0, x1, y0, y1 = f[:, 0].min(), f[:, 0].max(), f[:, 1].min(), f[:, 1].max(); P = lathe([(0, -.018 * K), (.5, -.018 * K), (.52, -.004 * K), (.5, .002 * K), (0, .002 * K)], 16, np.array([(x0 + x1) / 2, (y0 + y1) / 2, 0]), 'sole', 'foot_' + s, .4, (x1 - x0) * 1.12, (y1 - y0) * 1.06); parts.append(P)
    # 肌（服にかくれる所は消す）
    face = inb('head', 'neck_01'); headv = inb('head') | (face & (V[:, 2] > J['neck_01'][0][2] + .05 * K)); vis = ~hide
    parts.append(from_body(V, W, [i for i in BG['body'] if any(vis[p[0]] for p in BF[i]) and not all(face[p[0]] for p in BF[i])], 'skin', 1)); parts.append(from_body(V, W, [i for i in BG['body'] if all(face[p[0]] for p in BF[i])], 'face', sp.get('facek', 2.1)))
    ey = {}
    for s in 'lr':
        p = from_body(V, W, BG[f'helper-{s}-eye'], 'eye', sp.get('eyetex', 1.6)); c = p.V.mean(0); ey[s] = (c, np.linalg.norm(p.V - c, axis=1).max()); p.W = bone_w('head', len(p.V)); p.V = c + (p.V - c) * sp.get('eyek', 1) if not sp.get('alien') else c + np.array([.016 if s == 'l' else -.016, -.011, .006]) + ((p.V - c) * [1.75, 1.05, 1.2]) @ rot(np.array([0, 1., 0]), -.55 if s == 'l' else .55).T; parts.append(p)
    hz = V[inb('head')]; ctr = np.array([0, (hz[:, 1].min() + hz[:, 1].max()) / 2, ey['l'][0][2] + .02 * K]); topz = hz[:, 2].max(); rx = np.abs(hz[hz[:, 2] > ctr[2] + .03 * K][:, 0]).max(); ry = (hz[:, 1].max() - hz[hz[:, 2] > ctr[2] + .03 * K][:, 1].min()) / 2; info = dict(eyes=ey, ctr=ctr, top=topz, rx=rx, ry=ry, K=K, J=J, face=face)
    hair(parts, V, W, info, sp, fsel, inb); hat(parts, info, sp, bone_w); sp.get('robe') and robe(parts, V, J, info, sp); return parts, J, info, V
def hair(parts, V, W, I, sp, fsel, inb):
    h = sp.get('hair');
    if not h: return
    c, K = I['ctr'], I['K']; ez = I['eyes']['l'][0][2]; fy = V[inb('head')][:, 1].min(); long = h.get('long', 0); front = ez + (.052 - h.get('fringe', 0)) * K; y = V[:, 1] - c[1]; r = I['ry']
    u = np.clip((y + r * .75) / (r * .75), 0, 1); line = front * (1 - u) + (ez - (.0 + .055 * (u > .9)) * K) * u; ear = (np.abs(V[:, 0]) > I['rx'] * .93) & (V[:, 2] < ez + .015 * K) & (np.abs(y) < .05 * K); m = inb('head') & (V[:, 2] > line + .004 * K * np.sin(V[:, 0] * 300 / K)) & ~ear
    if h.get('bald'): m &= V[:, 2] < ez + .05 * K
    if h.get('crown'): m &= V[:, 2] > ez + h['crown'] * K      # 頭の てっぺん だけ
    f = fsel(m); p = from_body(V, W, f, 'hair', .9); n = normals(p.V, p.F); th = h.get('vol', .016) * K; e = np.unique(np.array(border(p.F)).ravel()); o = np.full(len(p.V), th); o[e] = .002 * K; q = p.V + n * o[:, None]; p.V = relax(q, p.F, 4, .5, e); p.V += normals(p.V, p.F) * ((noise3(p.V * 60 / K, 5) - .5) * .008 * K)[:, None]; parts.append(p)
    # 毛束
    tree = BVHTree.FromPolygons(p.V.tolist(), p.F); Vs, F, U, N = [], [], [], h.get('n', 150); base = p.V; src = base[RNG.integers(0, len(base), N)] if not h.get('bald') else base[RNG.integers(0, len(base), N)]
    for s0 in src:
        q = s0.copy(); L = (h.get('lock', .05) + RNG.uniform(-.01, .015)) * K; w = RNG.uniform(.007, .013) * K * h.get('w', 1); bend = RNG.normal(0, 1, 3) * [1, 1, .2]; L *= h.get('side', 1) if q[2] < ez + .035 * K else 1; g = 4 if not long else 6; L += long * K * float(np.clip((q[1] - c[1] + r * .35) / (r * .3), 0, 1)); pts = []
        for i in range(g):
            out = q - (c + [0, 0, .02 * K]); out /= np.linalg.norm(out); d = np.array([q[0] * .15, (.35 if q[1] < c[1] - r * .4 else -.1 if q[1] < c[1] else .2) * -K * .05, -K * .09]); d = d - out * (d @ out) * (.9 if q[2] > ez else .3); d = (out * .05 * K + np.array([0, 0, .06 * K]) + bend * .03 * K * i if h.get('up') == 1 else out * (.055 - .03 * i) * K + np.array([0, .012 * K, (.05 + .05 * i) * K]) + bend * .012 * K * (i + .4)) if h.get('up') else d; d /= np.linalg.norm(d) + 1e-9; pts.append((q + out * .005 * K * (1 - i / g * .6), out)); q = q + d * L / (g - 1)
            hit = tree.find_nearest(Vector(q)); 
            if hit[0] is not None and q[2] > ez - .02 * K: a = np.array(hit[0]); b = np.array(hit[1]); q = a + b * .003 * K if (q - a) @ b < .003 * K else q
        k0 = len(Vs); ux = RNG.uniform(0, .9)
        for i, (a, out) in enumerate(pts):
            dr = pts[min(i + 1, g - 1)][0] - pts[max(i - 1, 0)][0]; sd = np.cross(dr, out); sd /= np.linalg.norm(sd) + 1e-9; ww = w * (1 - (i / (g - 1)) ** 2 * .9); Vs += [a - sd * ww, a + out * w * .45 * (1 - i / g), a + sd * ww]
        for i in range(g - 1):
            for j in (0, 1): a = k0 + i * 3 + j; F.append([a, a + 1, a + 4, a + 3]); U.append([(ux + j * .02, i * .06), (ux + j * .02 + .02, i * .06), (ux + j * .02 + .02, i * .06 + .06), (ux + j * .02, i * .06 + .06)])
    q = Part(Vs, F, None, U, 'lock', .25); q.W = np.zeros((len(Vs), len(KEEP))); q.W[:, KEEP.index('head')] = 1; parts.append(q)
def hat(parts, I, sp, bw):
    t = sp.get('hat'); c, K = I['ctr'] * 1, I['K']; ez = I['eyes']['l'][0][2]
    if not t: return
    k = 1.0; sit = t in ('straw', 'straww'); rx, ry = I['rx'] + (.014 if sit else .017) * K, I['ry'] + (.015 if sit else .018) * K; z = ez + (.056 if sit else .062) * K; h = (I['top'] - z) * .86 + .012 * K; ctr = np.array([0, c[1] + .004 * K, z]); R = lambda pr, kd, **q: parts.append(lathe([(r, zz * K) if False else (r, zz) for r, zz in pr], 28, ctr, kd, 'head', q.get('scale', .5), rx, ry, q.get('tilt', -.07)))
    if t in ('straw', 'straww'):
        b = 2.05 if t == 'straw' else 2.35; e = -.03 * K; R([(.80, .020 * K), (.90, .002 * K), (1.0, -.012 * K), (1.35, -.016 * K), (b - .05, e - .006 * K), (b, e), (b - .04, e + .006 * K), (1.35, -.006 * K), (1.04, 0), (1.0, h * .55), (.93, h * .85), (.72, h * 1.02), (.35, h * 1.08), (0, h * 1.08)], 'straw', scale=.8); R([(1.055, 0), (1.045, .028 * K), (1.0, .03 * K)], 'band', scale=.3)
    if t in ('cap', 'helmet'):
        R([(1.0, -.01 * K), (1.03, 0), (1.03, h * .55), (.96, h * .95), (.72, h * 1.24), (.3, h * 1.36), (0, h * 1.37)] if t == 'cap' else [(1.12, -.012 * K), (1.2, -.01 * K), (1.14, .012 * K), (1.12, h * .4), (1.0, h * .85), (.7, h * 1.15), (.3, h * 1.27), (0, h * 1.28)], 'cap')
        n = 11; Vs, F, U = [], [], []
        for i, (r, dz) in enumerate(((1.0, .0), (1.45, .004), (1.78 if t == 'cap' else 1.4, -.012))):
            for j in range(n): a = (j / (n - 1) - .5) * 1.9; Vs.append([math.sin(a) * rx * (1.02 + (r - 1) * .35), -math.cos(a) * ry * r * (1 if i == 0 else 1 - .12 * abs(a)), (dz - .02 * abs(a) ** 2 * (i / 2)) * K])
        k0 = len(Vs); Vs += [[x, y, zz - .004 * K] for x, y, zz in Vs]
        for i in range(2):
            for j in range(n - 1): a = i * n + j; F += [[a + n, a + n + 1, a + 1, a], [k0 + a, k0 + a + 1, k0 + a + n + 1, k0 + a + n]]; U += [[(j / n, .5 + i * .1)] * 4] * 2
        V = np.array(Vs) @ rot(np.array([1., 0, 0]), -.05).T + ctr; parts.append(Part(V, F, bw('head', len(V)), U, 'cap', .3))
    if t in ('hood', 'towel'):
        R([(1.02, -.012 * K), (1.05, 0), (1.04, h * .4), (.95, h * .75), (.7, h * 1.02), (.3, h * 1.1), (0, h * 1.1)], 'band' if t == 'towel' else 'cap', scale=.7)
        if t == 'hood':                                   # 農作業の日よけ帽（つば＋首おおい）
            n = 26; Vs, F, U = [], [], []
            for i in range(6):
                for j in range(n):
                    a = (j / (n - 1) - .5) * 2 * math.pi; fr = max(0, math.cos(a)); s = i / 5; r = 1.03 + s * (.62 * fr ** 1.5 + .16); zz = -.01 - s * (.03 * fr + .24 * (1 - fr) ** .7 * (1 - .15 * fr)); Vs.append([math.sin(a) * rx * r, -math.cos(a) * ry * r, zz * K + .004 * K * math.sin(a * 11) * s])
            k0 = len(Vs); Vs += [[x * .985, y * .985, zz - .003 * K] for x, y, zz in Vs]
            for i in range(5):
                for j in range(n - 1): a = i * n + j; F += [[a + n, a + n + 1, a + 1, a], [k0 + a, k0 + a + 1, k0 + a + n + 1, k0 + a + n]]; U += [[(j / n, i * .06), ((j + 1) / n, i * .06), ((j + 1) / n, i * .06 + .06), (j / n, i * .06 + .06)]] * 2
            V = np.array(Vs) + ctr; parts.append(Part(V, F, bw('head', len(V)), U, 'cap', .6))
def ring(pts, rad, n, kind, wf, scale=.6, flat=1.0, close=False):
    """曲がった管（髪の輪・帯・羽衣）。flat で平たく"""
    P = np.asarray(pts, float); rad = np.broadcast_to(rad, len(P)); V, F, U = [], [], []
    for i, c in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9; a = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(t, a)
        for j in range(n + 1): q = 2 * math.pi * j / n; V.append(c + (a * math.cos(q) + b * math.sin(q) * flat) * rad[i])
    for i in range(len(P) - 1):
        for j in range(n): k = i * (n + 1) + j; F.append([k, k + 1, k + n + 2, k + n + 1]); U.append([(j / n * .2, i * .04), ((j + 1) / n * .2, i * .04), ((j + 1) / n * .2, i * .04 + .04), (j / n * .2, i * .04 + .04)])
    V = np.array(V); W = np.zeros((len(V), len(KEEP)))
    for i, v in enumerate(V):
        for b, w in wf(v).items(): W[i, KEEP.index(b)] = w
    return Part(V, F, W, U, kind, scale)
def robe(parts, V, J, I, sp):
    """織姫・彦星：長い衣・広い袖・帯・羽衣・結い髪"""
    K, rb = I['K'], sp['robe']; hz, wz, cz = J['thigh_l'][0][2], J['spine_01'][0][2] + .04 * K, .03 * K; n, m = 40, 16; Vs, F, U, W = [], [], [], []; fem = sp['sex'] == 'female'; cy = J['pelvis'][0][1]
    for i in range(m):
        t = i / (m - 1); z = wz + .05 * K + (cz - wz - .05 * K) * t; rx = (.155 + .05 * min(1, t * 4) + (.30 if fem else .17) * t ** 1.5) * K; ry = (.115 + .05 * min(1, t * 4) + (.26 if fem else .15) * t ** 1.5) * K
        for j in range(n + 1):
            a = 2 * math.pi * j / n; f = 1 + .055 * t * math.sin(a * 11 + 1.5 * math.sin(a * 2)) ; Vs.append([math.sin(a) * rx * f, cy - math.cos(a) * ry * f + .07 * K * t * t * (math.cos(a) < 0), z + .012 * K * t * math.sin(a * 11)]); w = np.zeros(len(KEEP)); k = .62 * t; s_ = (1 + math.sin(a)) / 2; w[KEEP.index('pelvis')] = 1 - k; w[KEEP.index('thigh_l')] = k * s_ * .6; w[KEEP.index('thigh_r')] = k * (1 - s_) * .6; w[KEEP.index('calf_l')] = k * s_ * .4; w[KEEP.index('calf_r')] = k * (1 - s_) * .4; W.append(w)
    for i in range(m - 1):
        for j in range(n): a = i * (n + 1) + j; F.append([a + n + 1, a + n + 2, a + 1, a]); U.append([(j / n * .9, (i + 1) / m * .6), ((j + 1) / n * .9, (i + 1) / m * .6), ((j + 1) / n * .9, i / m * .6), (j / n * .9, i / m * .6)])
    parts.append(Part(Vs, F, np.array(W), U, 'robe', .9))
    for s, g in (('l', 1), ('r', -1)):                                # 広い袖
        a, b = J['lowerarm_' + s][0], J['hand_' + s][0]; d = b - a; L = np.linalg.norm(d); d = d / L; dn = np.array([0, 0, -1.]) - d * (-d[2]); dn /= np.linalg.norm(dn) + 1e-9; sd = np.cross(d, dn); Vs, F, U = [], [], []; q = 16
        for i in range(7):
            t = i / 6; c = a - d * .06 * K + d * (L + .08 * K) * t; R0 = .056 * K; R1 = R0 + (.10 if fem else .07) * K * t ** 1.2; dr = (.20 if fem else .12) * K * t ** 1.5
            for j in range(q + 1): an = 2 * math.pi * j / q; lo = max(0, math.cos(an)); Vs.append(c + sd * math.sin(an) * (R0 + (R1 - R0) * .35) + dn * (math.cos(an) * R0 + lo * (R1 - R0) + lo ** 2 * dr))
        for i in range(6):
            for j in range(q): k = i * (q + 1) + j; F += [[k, k + 1, k + q + 2, k + q + 1], [k + q + 1, k + q + 2, k + 1, k]]; U += [[(j / q * .3, i * .05), ((j + 1) / q * .3, i * .05), ((j + 1) / q * .3, i * .05 + .05), (j / q * .3, i * .05 + .05)]] * 2
        w = np.zeros((len(Vs), len(KEEP))); w[:, KEEP.index('lowerarm_' + s)] = 1; parts.append(Part(Vs, F, w, U, 'sleeve', .6))
    ob = lambda v: {'spine_01': .6, 'pelvis': .4}; T = np.linspace(0, 2 * math.pi, 29)
    for z, r0 in ((wz + .045 * K, .024), (wz + .01 * K, .026), (wz - .025 * K, .022)): parts.append(ring([(math.sin(t) * .190 * K, cy - math.cos(t) * .150 * K, z) for t in T], r0 * K, 6, 'gold' if z > wz + .02 * K or not fem else 'sash', ob, .3, .8))
    c, ez = I['ctr'], I['eyes']['l'][0][2]; top = I['top']; hw = lambda v: {'head': 1}
    nk = J['neck_01'][0]; parts.append(ring([(math.sin(t) * .082 * K, nk[1] - math.cos(t) * .078 * K, nk[2] + (.012 - .022 * math.cos(t)) * K) for t in T], .024 * K, 6, 'veil', lambda v: {'spine_03': 1}, .3, .8))    # えり
    if fem:
        for s in (-1, 1): parts.append(ring([(s * (.05 + .055 * math.sin(t)) * K, c[1] + .02 * K, top + (.055 - .062 * math.cos(t)) * K) for t in np.linspace(0, 2 * math.pi, 19)], .018 * K, 7, 'hair', hw, .4))      # 輪の髪
        parts.append(lathe([(0, 0), (.05 * K, .0), (.058 * K, .03 * K), (.04 * K, .06 * K), (0, .07 * K)], 14, np.array([0, c[1] + .03 * K, top - .012 * K]), 'hair', 'head', .4)); parts.append(ring([(math.sin(t) * .07 * K, c[1] - .035 * K - .02 * K * math.cos(t), top - .01 * K + .016 * K * math.cos(t * 3)) for t in np.linspace(-1.5, 1.5, 13)], .006 * K, 5, 'gold', hw, .2))
        for s in (-1, 1): parts.append(lathe([(0, 0), (.011 * K, .006 * K), (.011 * K, .018 * K), (0, .024 * K)], 8, np.array([s * .082 * K, c[1] - .02 * K, top - .03 * K]), 'gold', 'head', .2))
        sc = [(-.62, .10, -.30), (-.50, .02, -.05), (-.33, .05, .05), (-.24, .15, .13), (-.20, .24, .32), (0, .27, .46), (.20, .24, .32), (.24, .15, .13), (.33, .05, .05), (.50, .02, -.05), (.62, .10, -.30)]; z0 = J['spine_03'][0][2]; P = [np.array(p) * K + [0, cy, z0] for p in sc]; Q = []
        for i in range(len(P) - 1):
            a, b, c_, d_ = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            for k in range(5): t = k / 5; Q.append(.5 * (2 * b + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d_) * t * t + (3 * b - a - 3 * c_ + d_) * t ** 3))
        parts.append(ring(Q, [(.012 + .045 * math.sin(math.pi * i / (len(Q) - 1)) ** .6) * K for i in range(len(Q))], 8, 'veil', lambda v: {'spine_03': 1}, .7, .12))    # 羽衣
    else:
        for s in (-1, 1):                                             # みずら
            for dz in (0, .045): parts.append(ring([(s * (.098 + .012 * math.sin(t)) * K, c[1] + (.006 + .026 * math.sin(t)) * K, ez + (-.02 - dz + .026 * math.cos(t)) * K) for t in np.linspace(0, 2 * math.pi, 15)], .016 * K, 6, 'hair', hw, .3))
        parts.append(ring([(math.sin(t) * (I['rx'] + .02 * K), c[1] - math.cos(t) * (I['ry'] + .022 * K), ez + .06 * K) for t in T], .009 * K, 6, 'gold', hw, .3)); parts.append(lathe([(0, 0), (.05 * K, 0), (.05 * K, .045 * K), (.03 * K, .075 * K), (0, .08 * K)], 12, np.array([0, c[1] + .03 * K, top - .01 * K]), 'gold', 'head', .3))
# ---------- 1枚の絵にまとめる ----------
def col(P, a, b): return a[None] * (1 - P[:, None]) + b[None] * P[:, None]
MASK = {k: np.asarray(Image.open(f'{D}/textures/mpfb_{k}.jpg').convert('L')).astype(float) / 255 for k in ('lips', 'fingernails', 'eyelids', 'ears')}
def smp(k, uv): m = MASK[k]; h, w = m.shape; return m[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
A = lambda *c: np.array(c, float)
def alienize(V, J, W):
    h = W[:, KEEP.index('head')]; c = J['head'][0] + [0, 0, .06]; o = V - c; k = np.clip(o[:, 2] / .12, 0, 1.4); V = V.copy(); V[:, 0] += o[:, 0] * h * (.10 + .75 * k); V[:, 1] += o[:, 1] * h * (.05 + .55 * k); V[:, 2] += o[:, 2] * h * (.12 + .42 * k); lo = np.clip(-(o[:, 2] - .03) / .07, 0, 1); V[:, 0] -= o[:, 0] * h * lo * .3
    ey = sorted({p[0] for s in 'lr' for i in BG[f'helper-{s}-eye'] for p in BF[i]}); nose = (h > .6) & (np.abs(V[:, 0]) < .022) & (V[:, 1] < V[ey, 1].min() - .002) & (V[:, 2] < V[ey, 2].mean() + .01) & (V[:, 2] > V[ey, 2].mean() - .055); V[nose, 1] = V[ey, 1].min() - .002 + (V[nose, 1] - V[ey, 1].min()) * .15
    return V
def paint(kind, P, N, uv, I, sp):
    K = I['K']; Q = P / K; n1 = fbm3(Q * 38, 3); n2 = fbm3(Q * 9, 8); e = {s: I['eyes'][s][0] for s in 'lr'}; ez = e['l'][2]; ex = abs(e['l'][0]); fy = e['l'][1]
    if kind in ('skin', 'face'):
        sk = A(*sp.get('skin', (.80, .61, .47))); old = sp.get('old', 0); c = sk[None] * (.94 + .12 * n1[:, None]) * (.95 + .1 * n2[:, None])
        if sp.get('alien'): c = c * (.8 + .4 * fbm3(Q * [60, 60, 20], 4)[:, None]); return c
        red = A(.80, .42, .34) * (sk.mean() / .62); w = np.zeros(len(P)); x = np.abs(P[:, 0])
        J = I['J']
        for b in ('hand_l', 'hand_r', 'calf_l', 'calf_r', 'lowerarm_l', 'lowerarm_r'): w += .22 * np.exp(-((P - J[b][0]) ** 2).sum(1) / (.045 * K) ** 2)
        c = c * (1 - w[:, None]) + red * w[:, None]; c = c * (1 - .45 * smp('fingernails', uv)[:, None]) + A(.93, .76, .69) * .45 * smp('fingernails', uv)[:, None]
        if kind == 'face':
            g = lambda x0, y0, z0, r: np.exp(-(((x - x0) / r) ** 2 + ((P[:, 2] - z0) / r) ** 2) * 1.) * (P[:, 1] < fy + .03 * K)
            w = .30 * g(ex * 1.25, 0, ez - .042 * K, .024 * K) + .26 * g(0, 0, ez - .042 * K, .013 * K) + .2 * smp('ears', uv); c = c * (1 - w[:, None]) + red * w[:, None]; lp = np.clip(smp('lips', uv) * 1.2, 0, 1) * sp.get('lip', .62); c = c * (1 - lp[:, None]) + A(.70, .37, .33) * lp[:, None]
            c *= 1 - (sp.get('socket', .32) * g(ex, 0, ez + .001 * K, .016 * K))[:, None] * A(.7, 1, 1)
            # まつ毛の線とまゆ毛
            bx = (x - ex * .98) / (.0225 * K); bz = ez + (.0235 + sp.get('browz', 0)) * K - .0052 * K * bx ** 2 + .001 * K * bx + sp.get('browa', 0) * .012 * K * bx; th = (.0043 if sp['sex'] == 'male' else .0026) * K * np.clip(1.15 - np.abs(bx + .15) ** 2.2 * .9, 0, 1) * sp.get('brow', 1); br = np.clip(1.5 - np.abs(P[:, 2] - bz) / (th + 1e-6), 0, 1) * (np.abs(bx) < 1.15) * (P[:, 1] < fy + .012 * K); br *= .62 + .55 * noise3(Q * [900, 200, 260], 2); hc = A(*sp.get('hairc', (.055, .045, .04))); c = c * (1 - .85 * np.clip(br, 0, 1)[:, None]) + hc * .85 * np.clip(br, 0, 1)[:, None]
            for s in 'lr': d = np.linalg.norm(P - e[s], axis=1) / I['eyes'][s][1]; l = np.clip(1 - np.abs(d - 1.03) / .055, 0, 1) * (P[:, 2] > ez - .002 * K); c = c * (1 - .72 * l[:, None]) + A(.09, .06, .05) * .72 * l[:, None]
            if sp['sex'] == 'male' and sp.get('beard', 0): m = np.clip((ez - .062 * K - P[:, 2]) / (.02 * K), 0, 1) * (P[:, 1] < fy + .075 * K) * np.clip((P[:, 2] - (I['J']['head'][0][2] - .04 * K)) / (.02 * K), 0, 1) * (1 - np.clip(smp('lips', uv) * 2, 0, 1)); m = m * sp['beard'] * (.6 + .8 * noise3(Q * 420, 3)); c = c * (1 - np.clip(m, 0, .9)[:, None]) + hc * np.clip(m, 0, .9)[:, None]
            if sp.get('scar'): sx = P[:, 0] - ex * 1.05 - (P[:, 2] - ez + .02 * K) * .28; m = np.clip(1.4 - np.abs(sx) / (.0016 * K), 0, 1) * (np.abs(P[:, 2] - ez + .012 * K) < .042 * K) * (P[:, 1] < fy + .03 * K); c = c * (1 - .8 * m[:, None]) + A(.62, .30, .27) * .8 * m[:, None]
            if old: wr = np.clip(noise3(Q * [26, 30, 330], 6) - .55, 0, 1) * 2 * np.exp(-((P[:, 2] - ez - .055 * K) / (.022 * K)) ** 2) + np.clip(noise3(Q * [200, 60, 200], 9) - .6, 0, 1) * 1.3 * g(ex * 1.75, 0, ez - .004 * K, .016 * K); c *= 1 - .5 * old * np.clip(wr, 0, 1)[:, None]
        if sp.get('moss'):                                # 岩の はだに、上を むいた 面から こけと 草が はえる
            rk = fbm3(Q * 14, 41); c = c * (.72 + .56 * rk[:, None]); cr = np.clip(1 - np.abs(noise3(Q * [9, 9, 6], 44) * 2 - 1) / .09, 0, 1); c *= 1 - .45 * cr[:, None]
            ms = np.clip((N[:, 2] * .55 + fbm3(Q * 7, 42) - .50) * 3.2, 0, 1) * sp['moss']; gr = A(.24, .40, .13)[None] * (.6 + .8 * noise3(Q * 190, 43)[:, None]); c = c * (1 - ms[:, None]) + gr * ms[:, None]; fl = (noise3(Q * 52, 45) > .93) & (ms > .6); c[fl] = A(.96, .93, .72)
        if old: sp_ = np.clip(noise3(Q * 95, 12) - .76, 0, 1) * 4 * old; c = c * (1 - .35 * np.clip(sp_, 0, 1)[:, None]) + A(.45, .29, .2) * .35 * np.clip(sp_, 0, 1)[:, None]
        if sp.get('dirt'): d = np.clip(fbm3(Q * 6, 4) - .42, 0, 1) * 2.2 * sp['dirt']; c = c * (1 - np.clip(d, 0, .8)[:, None]) + A(.30, .23, .16) * np.clip(d, 0, .8)[:, None]
        return c
    if kind == 'eye':
        c = np.tile(A(.97, .96, .95) if sp.get('eyeao') else A(.90, .87, .84), (len(P), 1))
        for s in 'lr':
            ce, r = I['eyes'][s]; m = np.linalg.norm(P - ce, axis=1) < r * (4 if sp.get('alien') else 1.6); d = np.hypot(P[:, 0] - ce[0], P[:, 2] - ce[2]) / r; f = P[:, 1] < ce[1]
            if sp.get('alien'): c[m] = A(.015, .015, .02); continue
            ir = sp.get('iris', .52); k = m & f & (d < ir); c[k] = A(*sp.get('eyec', (.20, .115, .07))) * (.7 + .7 * noise3(P[k] / r * 14, 1)[:, None]); c[m & f & (d < ir + .01) & (d > ir - .07)] = A(.06, .04, .03); c[m & f & (d < ir * .44)] = .012; hl = np.hypot(P[:, 0] - ce[0] - r * .16, P[:, 2] - ce[2] - r * .2) / r; c[m & f & (hl < (.17 if sp.get('eyeao') else .1))] = 1.; h2 = np.hypot(P[:, 0] - ce[0] + r * .18, P[:, 2] - ce[2] + r * .2) / r; c[m & f & (h2 < .08) & ('eyeao' in sp)] = .8; ed = m & (~f | (d > .8)); c[ed] *= A(.86, .74, .72)
        return c
    if kind in ('hair', 'lock'):
        hc = A(*sp.get('hairc', (.055, .045, .04))); o = P - I['ctr']; an = np.arctan2(o[:, 0], o[:, 1]) * 40; s = noise3(np.c_[an * 2.2, o[:, 2] / K * 20, an * 0], 4); return hc[None] * (.55 + 1.15 * s[:, None]) + .035 * s[:, None]
    fold = .80 + .4 * fbm3(Q * [21, 21, 8], 21); weave = .97 + .06 * noise3(Q * 700, 5)
    def style(d):
        c = np.tile(A(*d['c']), (len(P), 1)); p = d.get('p')
        if p == 'stripe': c[(np.floor(P[:, 2] / (.021 * K)) % 2 == 0)] = A(*d['c2'])
        if p == 'check': a = (np.sin(P[:, 0] / K * 190) > .55) | (np.sin(P[:, 2] / K * 190) > .55); b = (np.sin(P[:, 0] / K * 95) > .8) | (np.sin(P[:, 2] / K * 95) > .8); c[a] = A(*d['c2']); c[b] = A(*d.get('c3', d['c2']))
        if p == 'dots': q = Q * 46; f = q - np.floor(q) - .5; c[(f[:, 0] ** 2 + f[:, 2] ** 2) < .035] = A(*d['c2'])
        if p == 'kasuri': q = np.floor(Q * [130, 0, 95]); c[noise3(q * .731, 3) > .72] = A(*d['c2'])
        if p == 'coat':                                   # はっぴ：えり・帯・すその模様
            x = np.abs(P[:, 0]); fr = P[:, 1] < I['ctr'][1] + .0; c[(x < .035 * K) & fr & (P[:, 2] < I['J']['neck_01'][0][2] + .05 * K)] = A(.92, .92, .9); zb = P[:, 2].min(); c[(P[:, 2] < zb + .075 * K) & (P[:, 2] > zb + .045 * K)] = A(*d['c2']); bk = (P[:, 1] > I['ctr'][1]) & (np.abs(np.hypot(P[:, 0], P[:, 2] - I['J']['spine_03'][0][2] + .02 * K) - .075 * K) < .012 * K); c[bk] = A(*d['c2'])
        if p == 'kimono':                                 # 合わせ えり
            nz = I['J']['neck_01'][0][2] + .03 * K; d_ = (nz - P[:, 2]) * .52; fr = P[:, 1] < I['J']['spine_03'][0][1]; c[fr & (np.abs(P[:, 0] - d_ + .045 * K) < .017 * K)] = A(*d['c2']); c[fr & (np.abs(P[:, 0] + d_ - .045 * K) < .017 * K) & (P[:, 0] < .01 * K)] = A(*d['c2']); k = fr & (np.abs(P[:, 0]) < .05 * K - d_) & (P[:, 2] > nz - .09 * K); c[k] = A(.95, .93, .9); c[~fr & (P[:, 2] > nz - .02 * K)] = A(*d['c2'])
        if p == 'zip': c[(np.abs(P[:, 0]) < .004 * K) & (P[:, 1] < I['ctr'][1])] = A(.12, .12, .12); c[(P[:, 2] > I['J']['spine_03'][0][2] + .06 * K) & (np.abs(P[:, 0]) > .02 * K)] = A(*d['c2'])
        if p in ('suit', 'tie'):                          # せびろ（えり・シャツ・ネクタイ）／ワイシャツに ネクタイ
            nz = I['J']['neck_01'][0][2] + .012 * K; x = np.abs(P[:, 0]); fr = (P[:, 1] < I['J']['spine_03'][0][1]) & (P[:, 2] < nz + .05 * K); dz = nz - P[:, 2]; vw = .062 * K * np.clip(1 - dz / (.235 * K), 0, 1); tw = (.011 + .010 * np.clip(dz / (.20 * K), 0, 1)) * K
            if p == 'suit': c[fr & (dz > 0) & (x < vw + .030 * K) & (x >= vw) & (dz < .23 * K)] *= .72; c[fr & (x < vw)] = A(*d['c2']); c[fr & (dz >= .235 * K) & (x < .0035 * K)] *= .45; c[fr & (np.hypot(x - .016 * K, dz - .27 * K) < .007 * K)] = A(.10, .09, .08); tl = .225
            else: c[fr & (np.abs(x - .045 * K) < .004 * K) & (dz < .03 * K)] *= .8; tl = .36
            t = fr & (x < tw) & (dz > -.004 * K) & (dz < tl * K); c[t] = A(*d['c3']); c[t & (np.floor((P[:, 2] + P[:, 0]) / (.020 * K)) % 3 == 0)] *= .62; c[fr & (x < .015 * K) & (np.abs(dz - .008 * K) < .012 * K)] = A(*d['c3']) * .85
        if p == 'aloha': q = np.stack([Q[:, 0], Q[:, 1], Q[:, 2]], 1) * 17; h = noise3(q, 7); g_ = noise3(q * 1.9 + 9, 8); c[h > .60] = A(*d['c2']); c[(h > .66) & (g_ > .5)] = A(*d['c3']); c[(np.abs(P[:, 0]) < .003 * K) & (P[:, 1] < I['ctr'][1])] *= .5
        if p == 'logo': c[(np.abs(P[:, 0]) < .055 * K) & (np.abs(P[:, 2] - I['J']['spine_03'][0][2] - .0 * K) < .028 * K) & (P[:, 1] < I['ctr'][1])] = A(*d['c2'])
        return c * fold[:, None] * weave[:, None] * (1 - d.get('dirt', 0) * np.clip(fbm3(Q * 7, 3) - .3, 0, 1)[:, None] * A(.8, 1, 1.3))
    if kind == 'top': return style(sp['top'])
    if kind == 'bottom': return style(sp['bottom'])
    if kind == 'apron': return style(sp['apron'])
    if kind in ('shoe', 'sole'): c = np.tile(A(*sp.get('shoec', (.75, .74, .7))), (len(P), 1)) * (.9 + .2 * n1[:, None]); c[P[:, 2] < .014 * K] = A(.86, .85, .8) if sp.get('shoes', 'sneaker') == 'sneaker' else c[P[:, 2] < .014 * K] * .7; return c
    if kind == 'straw': o = P - I['ctr']; r = np.hypot(o[:, 0], o[:, 1]) / K; a = np.arctan2(o[:, 0], o[:, 1]); q_ = r * 260 + o[:, 2] / K * 260; w = np.abs(np.sin(q_)) ** .6 * (.8 + .2 * np.sin(a * 90 + np.floor(q_ / math.pi) * 1.6)); return A(.86, .73, .48)[None] * (.62 + .42 * w[:, None]) * (.9 + .2 * n2[:, None])
    if kind in ('robe', 'sleeve', 'sash', 'veil', 'gold'):
        rb = sp['robe']; 
        if kind == 'gold': return A(.90, .68, .24)[None] * (.72 + .5 * n1[:, None])
        if kind == 'sash': return A(*rb['c3'])[None] * fold[:, None]
        if kind == 'veil': k = np.clip(np.abs(P[:, 0]) / K / .6, 0, 1); return col(k, A(*rb['veil']), A(1, .97, .86)) * (.92 + .1 * n2[:, None])
        t = np.clip(P[:, 2] / I['J']['spine_01'][0][2], 0, 1) if kind == 'robe' else np.clip((P[:, 2] - P[:, 2].min()) / (np.ptp(P[:, 2]) + 1e-6), 0, 1); c = col(1 - t, A(*rb['c']), A(*rb['c2'])) * (.86 + .28 * n2[:, None]); q = np.c_[np.arctan2(P[:, 0], P[:, 1]) * 9, P[:, 2] / K * 13]; f = q - np.floor(q) - .5; h = noise3(np.c_[np.floor(q), q[:, 0] * 0] * .77, 5); st = (np.abs(f[:, 0]) * np.abs(f[:, 1]) < .006) & (np.hypot(f[:, 0], f[:, 1]) < .34) & (h > .5); c[st] = A(1, .92, .58)
        if kind == 'robe': z = P[:, 2] / K; c[(z < .10) & (z > .075)] = A(.92, .72, .28); c[z < .05] = A(.96, .9, .78); fr = (P[:, 1] < I['ctr'][1] + .1 * K) & (np.abs(P[:, 0]) < .012 * K); c[fr] = A(*rb['c3'])
        return c
    if kind == 'mino': s = noise3(np.c_[uv[:, 0] * 260, uv[:, 1] * 9, uv[:, 0] * 0], 7); return A(.78, .64, .34)[None] * (.45 + .75 * s[:, None]) * (.9 + .2 * n2[:, None])
    if kind == 'band': return np.tile(A(*sp.get('bandc', (.66, .13, .11))), (len(P), 1)) * weave[:, None]
    if kind == 'cap': c = np.tile(A(*sp.get('hatc', (.2, .35, .3))), (len(P), 1)) * weave[:, None] * (.93 + .14 * n2[:, None]); o = P - I['ctr']; fr = (o[:, 1] < 0) & (np.abs(o[:, 0]) < .032 * K) & (np.abs(P[:, 2] - ez - .1 * K) < .017 * K); c[fr] = A(*sp.get('markc', sp.get('hatc', (.9, .9, .9)))); return c
    raise KeyError(kind)
def raster(tris, attrs, S):
    """UV平面の三角形を塗り、各画素の属性を補間する"""
    out = np.full((S, S, attrs.shape[2]), np.nan)
    for t, a in zip(tris * S, attrs):
        x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S), min(y1, S)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
        if abs(d) < 1e-9: continue
        b = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (Y - t[0, 1])) / d; c = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (X - t[0, 0]) * (t[1, 1] - t[0, 1])) / d; e = .7 / math.sqrt(abs(d)) ; m = (b > -e) & (c > -e) & (b + c < 1 + e)
        m &= np.isnan(out[y0:y1, x0:x1, 0]) | ((b >= 0) & (c >= 0) & (b + c <= 1)); b, c = np.clip(b[m], 0, 1), np.clip(c[m], 0, 1); out[y0:y1, x0:x1][m] = a[0] * (1 - b - c)[:, None] + a[1] * b[:, None] + a[2] * c[:, None]
    return out
def make(name, sp):
    parts, J, I, V0 = build(name, sp); S = sp.get('tex', 512); kinds = [p.kind for p in parts]; off = 0; Vs, Fs, Ws, Us, U0, Kd, Sc = [], [], [], [], [], [], []
    for pi, p in enumerate(parts):
        for f, u, u0 in zip(p.F, p.UV, p.uv0 or p.UV): Fs.append([i + off for i in f]); Us.append(u); U0.append(u0); Kd.append(pi)
        Vs.append(p.V); Ws.append(p.W); off += len(p.V)
    V, W = np.vstack(Vs), np.vstack(Ws); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], Fs); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.polygons.foreach_set('use_smooth', [True] * len(Fs))
    ul = me.uv_layers.new(name='UVMap'); flat = []
    for u, k in zip(Us, Kd): flat += [(q[0] * parts[k].scale + k * 9, q[1] * parts[k].scale) for q in u]
    ul.data.foreach_set('uv', np.array(flat, np.float32).ravel()); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    # 同じ部品の中で重なる島もまとめて詰める
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method='FRACTION', margin=.004, shape_method='AABB' if sp.get('fast') else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data; ul = me.uv_layers[0]; uv = np.empty(len(flat) * 2, np.float32); ul.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); N = normals(V, Fs)
    tree = BVHTree.FromPolygons(V.tolist(), Fs); n = 24; i = np.arange(n) + .5; ph = np.arccos(np.sqrt(1 - i / n)); th = math.pi * (1 + 5 ** .5) * i; dirs = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]; ao = np.ones(len(V)); K = I['K']; dist = .22 * K
    for q in range(len(V)):
        nn = N[q]; a = np.cross(nn, [0, 0, 1] if abs(nn[2]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a) + 1e-9; DD = dirs @ np.array([a, np.cross(nn, a), nn]); o = Vector(V[q] + nn * .004 * K); h = 0
        for d in DD:
            r = tree.ray_cast(o, Vector(d), dist)
            if r[0] is not None: h += 1 - r[3] / dist
        ao[q] = 1 - .62 * h / n
    tr, at, kk = [], [], []; k = 0
    for f, u0, kd in zip(Fs, U0, Kd):
        for a, b, c in [(0, j, j + 1) for j in range(1, len(f) - 1)]:
            ix = [a, b, c]; tr.append([uv[k + j] for j in ix]); at.append([np.r_[V[f[j]], N[f[j]], u0[j], ao[f[j]]] for j in ix]); kk.append(kd)
        k += len(f)
    tr, at, kk = np.array(tr), np.array(at), np.array(kk); img = np.zeros((S, S, 4))
    for kd, p in enumerate(parts):
        m = kk == kd; r = raster(tr[m], at[m], S); ok = ~np.isnan(r[..., 0]); q = r[ok]; c = paint(p.kind, q[:, :3], q[:, 3:6], q[:, 6:8], I, sp); s = q[:, 8:9] ** (sp.get('eyeao', .55) if p.kind == 'eye' else 1); img[ok] = np.c_[np.clip(c, 0, 1) * (s * A(1, .97, .95) + (1 - s) * A(.12, .03, .0) if p.kind in ('skin', 'face') else s), np.ones(len(q))]
    half = lambda a, q: a.reshape(a.shape[0] // q, q, a.shape[1] // q, q, -1).mean((1, 3))
    img = bleed(img, 10)[::-1]; q_ = S // sp.get('out', S); save('p_' + name, half(img[..., :3], q_), 88)
    if sp.get('mask'):                                    # 赤＝シャツ 緑＝ズボン 青＝帽子の リボンと くつ（ゲームの中で 色を かえる）
        M_ = np.zeros((S, S, 3))
        for kd, p in enumerate(parts):
            ch = {'top': 0, 'bottom': 1, 'band': 2, 'shoe': 2}.get(p.kind)
            if ch is not None: r = raster(tr[kk == kd], at[kk == kd], S); M_[..., ch] = np.maximum(M_[..., ch], ~np.isnan(r[..., 0]))
        save('p_' + name + '_m', half(M_[::-1], S // 512), 90)
    if sp.get('nmap'):                                   # 布・髪・麦わら・肌のこまかい凹凸
        H = np.zeros((S, S)); H[:] = np.nan; e3 = np.sqrt(np.median(np.linalg.norm(np.cross(at[:, 1, :3] - at[:, 0, :3], at[:, 2, :3] - at[:, 0, :3]), axis=1) / (np.abs((tr[:, 1, 0] - tr[:, 0, 0]) * (tr[:, 2, 1] - tr[:, 0, 1]) - (tr[:, 2, 0] - tr[:, 0, 0]) * (tr[:, 1, 1] - tr[:, 0, 1])) + 1e-12))); NM = np.zeros((S, S, 3)); NM[:] = (0, 0, 1)
        for kd, p in enumerate(parts):
            m = kk == kd; r = raster(tr[m], at[m], S); ok = ~np.isnan(r[..., 0]); q = r[ok][:, :3]; k_ = p.kind; o = q - I['ctr']; h = np.zeros(len(q))
            if k_ in ('top', 'bottom'): h = wrinkle(q, K) * K + .00022 * np.sin(q[:, 2] / K * 2600) * np.sin((q[:, 0] + q[:, 1]) / K * 2600)
            if k_ in ('hair', 'lock'): h = .0016 * noise3(np.c_[np.arctan2(o[:, 0], o[:, 1]) * 95, o[:, 2] / K * 24, o[:, 0] * 0], 4)
            if k_ == 'straw': rr_ = np.hypot(o[:, 0], o[:, 1]) / K; an = np.arctan2(o[:, 0], o[:, 1]); h = .0011 * (np.abs(np.sin(rr_ * 260 + o[:, 2] / K * 260)) ** .5 + .35 * np.sin(an * 90 + np.floor(rr_ * 260 / math.pi) * 1.6))
            if k_ in ('skin', 'face'): h = .00025 * noise3(q / K * 620, 9) + .0006 * noise3(q / K * 60, 10)
            if k_ == 'shoe': h = .0004 * noise3(q / K * 500, 9)
            g = np.full((S, S), np.nan); g[ok] = h; px = e3 / S * p.scale / p.scale; gx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) / (2 * px); gy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) / (2 * px); gx[np.isnan(gx)] = 0; gy[np.isnan(gy)] = 0; n_ = np.dstack([-gx, -gy, np.ones_like(gx)]); n_ /= np.linalg.norm(n_, axis=2, keepdims=True); NM[ok] = n_[ok]
        NM = NM[::-1] * .5 + .5; T_ = S // 4 if sp.get('out') else S // 2; NM = half(NM, S // T_); save('p_' + name + '_n', NM, 86)
    # 骨の重みと軽量化
    for j, b in enumerate(KEEP): 
        g = ob.vertex_groups.new(name=b); w = W[:, j]
        for v in np.nonzero(w > .02)[0]: g.add([int(v)], float(w[v]), 'REPLACE')
    share = dict(mino=1500, robe=1100, sleeve=420, sash=120, gold=420, veil=420, face=1500, skin=1250, top=760, bottom=560, hair=260, lock=1000, straw=330, cap=330, band=200, eye=90, shoe=300, sole=120, apron=330); kb = sp.get('tris', 5200) / 5200; share.update(dict(top=1700, bottom=800) if sp.get('dense') else {}); share['eye'] = 400 if sp.get('alien') else 240; nt = sum(len(f) - 2 for f in Fs)
    me.materials.clear(); [me.materials.append(bpy.data.materials.new(f'k{i}')) for i in range(len(parts))]; ks, kf = kinds.index('skin'), kinds.index('face'); me.polygons.foreach_set('material_index', [kf if k == ks else k for k in Kd]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT'); obs = list(bpy.context.selected_objects); cnt = {}
    for q in parts: cnt[q.kind] = cnt.get(q.kind, 0) + 1
    for q in obs:
        kd = parts[int(q.data.materials[0].name.split('.')[0][1:])].kind if len(q.data.materials) == 1 else parts[int(q.material_slots[q.data.polygons[0].material_index].name.split('.')[0][1:])].kind
        if kd in ('face', 'skin'):                        # 首の つぎ目を ぬいあわせる
            kd = 'face'; bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active = q; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
        t = sum(len(f.vertices) - 2 for f in q.data.polygons); want = (share['face'] + share['skin'] if kd == 'face' else share[kd]) * kb / cnt[kd]
        if t > want * 1.05:
            bpy.context.view_layer.objects.active = q; md = q.modifiers.new('d', 'DECIMATE'); md.ratio = want / t; md.use_collapse_triangulate = True
            if kd == 'face':                              # 目と口のまわりを細かく残す
                g = q.vertex_groups.new(name='_k'); ec = [I['eyes'][e][0] for e in 'lr']; mo = np.array([0, ec[0][1], ec[0][2] - .068 * K]); g_i = []
                for v in q.data.vertices: c = np.array(v.co); dd = min(np.linalg.norm(c - ec[0]), np.linalg.norm(c - ec[1]), np.linalg.norm(c - mo) * 1.1) / K; g.add([v.index], float(np.clip(dd / .075, .12, 1)), 'REPLACE')
                md.vertex_group = '_k'; md.vertex_group_factor = 1.0
            bpy.ops.object.modifier_apply(modifier='d')
            if '_k' in q.vertex_groups: q.vertex_groups.remove(q.vertex_groups['_k'])
    [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = name; ob.data.materials.clear(); ob.data.polygons.foreach_set('material_index', [0] * len(ob.data.polygons))
    me = ob.data; m = bpy.data.materials.new('p_' + name); me.materials.append(m); print(name, 'tris', nt, '->', len(me.polygons), flush=True)
    ar = bpy.data.armatures.new(name + '_rig'); ao_ = bpy.data.objects.new(name + '_rig', ar); bpy.context.scene.collection.objects.link(ao_); bpy.context.view_layer.objects.active = ao_; bpy.ops.object.mode_set(mode='EDIT')
    for b in KEEP: e = ar.edit_bones.new(b); e.head = J[b][0]; e.tail = Vector(J[b][0]) + Vector((0, 0, .05)); e.use_connect = False; e.parent = ar.edit_bones[PAR[b]] if PAR[b] else None
    bpy.ops.object.mode_set(mode='OBJECT'); ob.parent = ao_; md = ob.modifiers.new('a', 'ARMATURE'); md.object = ao_; ob.select_set(False); return ob, ao_
def preview(names, path):
    """確認用の画像"""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; sun(3.2, (.9, .2, .5), .1); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .85, 1); x = 0; out = []
    for nme, (ob, rig) in names.items():
        m = ob.data.materials[0]; m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); im = Image.open(os.path.join(OUT, f'p_{nme}.webp')).convert('RGB'); pth = os.path.join(TMP, nme + '.png'); im.save(pth); t.image = bpy.data.images.load(pth); b = m.node_tree.nodes['Principled BSDF']; m.node_tree.links.new(t.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .75
        ob.hide_render = True; out.append(ob)
    row = []
    for ob in out:
        ob.hide_render = False; H = ob.dimensions.z; cam = camera((1.2 * H, -4 * H, H * .62), (math.radians(88), 0, math.radians(16.5)), H * 1.18); a = shoot(300, 420, 24); cam2 = camera((.0, -4 * H, H * .90), (math.radians(90), 0, 0), H * .26); b = shoot(300, 300, 24); row.append(np.vstack([a, b])); ob.hide_render = True
    n = 1; rows = [np.hstack(row[i:i + n] + [np.ones_like(row[0])] * (n - len(row[i:i + n]))) for i in range(0, len(row), n)]; Image.fromarray((np.clip(np.vstack(rows), 0, 1) * 255).astype(np.uint8)).save(path)
BLK = (.055, .045, .04); GRY = (.55, .54, .52); WHT = (.86, .85, .82); child = {'child': .50, 'baby': .50}; EY2 = tuple((f'eyes/{q}-eye-scale-incr', .80) for q in 'lr') + tuple((f'eyes/{q}-eye-height{i}-incr', k) for q in 'lr' for i, k in ((1, .35), (2, .6), (3, .35))) + tuple((f'eyes/{q}-eye-push{i}-in', .5) for q in 'lr' for i in (1, 2)) + tuple((f'mouth/mouth-{q}', k) for q, k in (('lowerlip-volume-decr', .9), ('upperlip-volume-decr', .7), ('trans-backward', .5), ('scale-depth-decr', .5))) + (('nose/nose-point-width-decr', .4), ('nose/nose-width3-decr', .4)) + tuple((f'cheek/{q}-cheek-volume-incr', .45) for q in 'lr') + (('eyebrows/eyebrows-trans-up', .5), ('mouth/mouth-angles-up', .45), ('mouth/mouth-scale-horiz-incr', .1)); EY = tuple((f'eyes/{q}-eye-scale-incr', .55) for q in 'lr')
CAST = dict(
    boy=dict(age=child, extra=EY2, sex='male', height=1.27, skin=(.84, .63, .47), iris=.56, eyetex=3.6, facek=2.5, socket=.06, eyeao=.12, mask=1, out=1024, hairc=(.085, .062, .05), hair=dict(vol=.014, n=620, lock=.040, w=.62, side=.62), hat='straw', top=dict(t='tee', c=(.93, .93, .90), loose=.024), bottom=dict(t='shorts', c=(.20, .27, .40), loose=.022), shoes='sneaker', shoec=(.80, .20, .15), tex=2048, tris=17000, lip=.34, drape=1, nmap=1),
    girl=dict(age=child, extra=EY, sex='female', height=1.23, skin=(.84, .65, .50), hair=dict(vol=.014, n=230, lock=.05, long=.10, fringe=.018), hat='straw', bandc=(.95, .75, .25), top=dict(t='tee', c=(.98, .80, .25), p='dots', c2=(1, 1, .95), loose=.022), bottom=dict(t='shorts', c=(.45, .62, .78)), shoes='sneaker', shoec=(.95, .9, .85), tris=6000),
    jii=dict(age={'old': .85, 'young': .15}, sex='male', weight='min', height=1.60, skin=(.68, .47, .34), old=1, hair=dict(vol=.006, n=70, lock=.03), hairc=GRY, hat='cap', hatc=(.16, .36, .24), markc=(.92, .85, .4), beard=.35, top=dict(t='long', c=(.62, .68, .72), p='check', c2=(.36, .46, .56), c3=(.9, .9, .88), dirt=.3), bottom=dict(t='pants', c=(.40, .42, .36), loose=.026, dirt=.6), shoes='boots', shoec=(.10, .10, .11)),
    baa=dict(age={'old': 1}, sex='female', height=1.47, skin=(.74, .54, .41), old=1, hair=dict(vol=.01, n=60, lock=.03), hairc=(.62, .61, .59), hat='hood', hatc=(.80, .48, .56), top=dict(t='long', c=(.92, .90, .84), loose=.03), apron=dict(c=(.93, .92, .87)), bottom=dict(t='pants', c=(.22, .23, .36), p='kasuri', c2=(.80, .80, .82), loose=.032), shoes='boots', shoec=(.30, .20, .34)),
    obaa=dict(age={'old': 1}, sex='female', height=1.45, skin=(.78, .58, .45), old=1, hair=dict(vol=.024, n=260, lock=.028, w=.6), hairc=(.58, .57, .55), top=dict(t='long', c=(.52, .40, .52), p='kasuri', c2=(.74, .64, .72), loose=.026), apron=dict(c=(.95, .94, .90)), bottom=dict(t='pants', c=(.34, .28, .33), loose=.03), shoes='sandal', shoec=(.45, .3, .2)),
    ossan=dict(age={'young': .55, 'old': .45}, sex='male', weight='max', height=1.68, skin=(.72, .50, .36), old=.5, hair=dict(vol=.008, n=90, lock=.03), hat='towel', bandc=(.94, .94, .92), beard=.4, top=dict(t='tank', c=(.95, .95, .93), loose=.014), bottom=dict(t='pants', c=(.27, .33, .42), loose=.026, dirt=.4), shoes='sneaker', shoec=(.18, .18, .2)),
    obasan=dict(age={'young': .5, 'old': .5}, sex='female', weight='average', height=1.56, skin=(.82, .62, .49), old=.3, hair=dict(vol=.03, n=260, lock=.045, fringe=.012), hairc=(.13, .09, .07), top=dict(t='tee', c=(.86, .45, .42), p='dots', c2=(.98, .92, .85)), apron=dict(c=(.33, .52, .46)), bottom=dict(t='pants', c=(.30, .31, .34)), shoes='sandal', shoec=(.5, .35, .25)),
    gasu=dict(age={'young': 1}, sex='male', height=1.72, skin=(.79, .59, .45), hair=dict(vol=.012, n=130, lock=.04), hat='cap', hatc=(.82, .16, .13), markc=(.97, .97, .95), top=dict(t='tee', c=(.95, .95, .94), p='zip', c2=(.82, .16, .13)), bottom=dict(t='pants', c=(.18, .22, .34)), shoes='sneaker', shoec=(.15, .15, .16)),
    cook=dict(age={'young': .7, 'old': .3}, sex='male', weight='max', height=1.70, skin=(.80, .60, .47), old=.2, hair=dict(vol=.008, n=80, lock=.03), hat='towel', bandc=(.16, .24, .42), beard=.5, top=dict(t='tee', c=(.95, .94, .92), loose=.028), apron=dict(c=(.13, .18, .30)), bottom=dict(t='pants', c=(.20, .20, .22)), shoes='boots', shoec=(.92, .92, .92)),
    shobo=dict(age={'young': .8, 'old': .2}, sex='male', muscle='max', height=1.74, skin=(.75, .54, .40), hair=dict(vol=.01, n=90, lock=.03), hat='helmet', hatc=(.93, .92, .88), markc=(.80, .62, .15), top=dict(t='long', c=(.10, .15, .32), p='coat', c2=(.85, .18, .14), loose=.036, hem=.09), bottom=dict(t='pants', c=(.12, .16, .28)), shoes='boots', shoec=(.09, .09, .1)),
    neesan=dict(age={'young': 1}, sex='female', height=1.60, skin=(.85, .66, .53), hair=dict(vol=.016, n=260, lock=.06, long=.16, fringe=.016), hairc=(.10, .065, .05), hat='straww', bandc=(.25, .45, .62), top=dict(t='tee', c=(.55, .74, .86), p='stripe', c2=(.96, .97, .97)), bottom=dict(t='pants', c=(.33, .43, .58), loose=.014), shoes='boots', shoec=(.25, .42, .36)),
    # おかあさんと、宿題を やらない ぼくに 怒りくるって 巨大化した「雷母」（同じ 顔・同じ エプロン）
    mom=dict(age={'young': .8, 'old': .2}, sex='female', height=1.59, skin=(.85, .66, .53), old=.12, hair=dict(vol=.022, n=300, lock=.036, long=.06, fringe=-.004), hairc=(.10, .065, .05), top=dict(t='tee', c=(.90, .72, .58), p='stripe', c2=(.98, .95, .90)), apron=dict(c=(.95, .93, .87)), bottom=dict(t='pants', c=(.38, .40, .50), loose=.02), shoes='sandal', shoec=(.72, .30, .28)),
    raibo=dict(age={'young': .7, 'old': .3}, sex='female', height=1.6, skin=(.80, .47, .38), old=.35, extra=(('eyebrows/eyebrows-angle-down', 1.0), ('eyebrows/eyebrows-trans-down', .5), ('mouth/mouth-angles-down', 1.0), ('mouth/mouth-scale-horiz-incr', .5), ('eyes/l-eye-scale-incr', .95), ('eyes/r-eye-scale-incr', .95), ('mouth/mouth-laugh-lines-in', 1.0), ('chin/chin-width-incr', .4)), brow=3.0, browa=.35, eyec=(.95, .55, .08), iris=.5, eyetex=3.2, facek=1.5, socket=.5, hair=dict(vol=.03, n=720, lock=.17, w=1.7, fringe=-.012, up=1.6), hairc=(.045, .035, .06), top=dict(t='tee', c=(.90, .72, .58), p='stripe', c2=(.98, .95, .90), loose=.03), apron=dict(c=(.95, .93, .87)), bottom=dict(t='pants', c=(.30, .32, .44), loose=.03), shoes='sandal', shoec=(.72, .30, .28), tex=1024, tris=11000),
    # だいだらぼっち：日本の 昔話の 巨人。岩の はだに こけ、頭に 草、わらの 腰みの
    giant=dict(age={'young': .35, 'old': .65}, sex='male', muscle='average', weight='max', height=1.8, skin=(.47, .46, .39), moss=1, old=.5, dirt=.35, extra=(('nose/nose-scale-horiz-incr', .9), ('nose/nose-scale-vert-incr', .4), ('ears/l-ear-scale-incr', .9), ('ears/r-ear-scale-incr', .9), ('stomach/stomach-tone-decr', .6)), hair=dict(vol=.03, n=420, lock=.085, w=.9, crown=.075, up=1), hairc=(.20, .36, .10), beard=.5, brow=2.8, bottom=dict(t='wrap', c=(.60, .48, .26), loose=.03), mino=1, shoes='none', tex=1024, tris=11000),
    orihime=dict(age={'young': 1}, sex='female', height=1.64, skin=(.90, .72, .62), lip=1.0, hair=dict(vol=.018, n=240, lock=.05, long=.34, fringe=.008), hairc=(.05, .04, .06), top=dict(t='long', c=(.95, .52, .66), p='kimono', c2=(.99, .95, .85), loose=.03), bottom=dict(t='pants', c=(.9, .5, .62)), shoes='sneaker', shoec=(.85, .2, .3), tex=1024, tris=9000, robe=dict(c=(.95, .46, .62), c2=(.60, .30, .74), c3=(.26, .20, .52), veil=(.72, .84, .98))),
    hikoboshi=dict(age={'young': 1}, sex='male', height=1.76, skin=(.82, .63, .50), hair=dict(vol=.014, n=180, lock=.045, fringe=.004), hairc=(.05, .045, .05), top=dict(t='long', c=(.26, .44, .80), p='kimono', c2=(.96, .93, .8), loose=.032), bottom=dict(t='pants', c=(.9, .88, .82)), shoes='boots', shoec=(.2, .16, .2), tex=1024, tris=9000, robe=dict(c=(.24, .42, .80), c2=(.10, .14, .42), c3=(.92, .74, .3), veil=(.9, .9, 1))),
    # 大都会の 通行人（js/crowd.js）。白い 服は、ゲームの 中で 1人ずつ 色を かえる
    machi1=dict(age={'young': .8, 'old': .2}, sex='male', height=1.71, skin=(.80, .60, .46), hair=dict(vol=.014, n=150, lock=.04, fringe=.006), hairc=(.06, .05, .05), top=dict(t='long', c=(.95, .95, .95), loose=.016), bottom=dict(t='pants', c=(.13, .14, .19), loose=.014), shoes='sneaker', shoec=(.07, .06, .06), tris=2600),
    machi2=dict(age={'young': 1}, sex='male', height=1.74, skin=(.82, .62, .48), hair=dict(vol=.022, n=200, lock=.05, fringe=.016), hairc=(.20, .12, .07), top=dict(t='tee', c=(.95, .95, .95), loose=.03), bottom=dict(t='pants', c=(.22, .32, .50), loose=.02), shoes='sneaker', shoec=(.55, .16, .14), tris=2600),
    machi3=dict(age={'young': 1}, sex='female', height=1.60, skin=(.87, .69, .56), hair=dict(vol=.016, n=240, lock=.06, long=.14, fringe=.016), hairc=(.13, .08, .06), top=dict(t='long', c=(.95, .95, .95), loose=.02), bottom=dict(t='pants', c=(.42, .36, .30), loose=.02), shoes='sneaker', shoec=(.16, .13, .12), tris=2600),
    machi4=dict(age={'young': .5, 'old': .5}, sex='female', height=1.55, skin=(.84, .65, .52), old=.3, hair=dict(vol=.03, n=240, lock=.04, fringe=.012), hairc=(.10, .07, .06), top=dict(t='tee', c=(.95, .95, .95), loose=.03), bottom=dict(t='pants', c=(.20, .22, .32), loose=.026), shoes='sneaker', shoec=(.75, .70, .64), tris=2600),
    # 日向組（町はずれの 金物屋）の 3人と、出張中の お父さん、海の家の ナギさん
    kumicho=dict(age={'old': .55, 'young': .45}, sex='male', weight='average', height=1.72, skin=(.76, .55, .41), old=.6, scar=1, hair=dict(vol=.010, n=260, lock=.045, fringe=-.012, side=.45), hairc=(.50, .49, .47), beard=.3, top=dict(t='long', c=(.93, .92, .88), p='suit', c2=(.16, .05, .07), c3=(.86, .66, .22), loose=.026, hem=.05), bottom=dict(t='pants', c=(.92, .91, .87), loose=.026), shoes='sneaker', shoec=(.95, .94, .92), face_='ikatsui'),
    waka=dict(age={'young': .8, 'old': .2}, sex='male', muscle='max', height=1.82, skin=(.76, .56, .42), old=.15, hair=dict(vol=.014, n=300, lock=.05, fringe=-.010, side=.4), hairc=(.05, .045, .05), beard=.2, top=dict(t='long', c=(.085, .085, .10), p='suit', c2=(.40, .22, .52), c3=(.90, .90, .92), loose=.024, hem=.05), bottom=dict(t='pants', c=(.085, .085, .10), loose=.022), shoes='sneaker', shoec=(.05, .05, .05), face_='ikatsui'),
    sita=dict(age={'young': 1}, sex='male', weight='min', height=1.66, skin=(.80, .59, .44), hair=dict(vol=.024, n=620, lock=.016, w=1.25, fringe=-.008), hairc=(.06, .05, .045), top=dict(t='tee', c=(.80, .16, .20), p='aloha', c2=(.97, .90, .45), c3=(.20, .52, .40), loose=.032), bottom=dict(t='pants', c=(.93, .92, .90), loose=.034), shoes='sandal', shoec=(.25, .2, .18), face_='ikatsui'),
    papa=dict(age={'young': .7, 'old': .3}, sex='male', height=1.71, skin=(.80, .60, .46), old=.25, hair=dict(vol=.016, n=240, lock=.045, fringe=.006), hairc=(.07, .06, .055), beard=.25, top=dict(t='long', c=(.94, .95, .97), p='tie', c2=(.9, .9, .9), c3=(.22, .34, .62), loose=.024), bottom=dict(t='pants', c=(.24, .26, .32), loose=.022), shoes='sneaker', shoec=(.10, .08, .07)),
    nagi=dict(age={'young': 1}, sex='female', height=1.62, skin=(.66, .43, .29), hair=dict(vol=.016, n=240, lock=.06, long=.12, fringe=.000), hairc=(.26, .15, .08), top=dict(t='tank', c=(.98, .98, .96), p='logo', c2=(.16, .52, .72), loose=.02), bottom=dict(t='shorts', c=(.20, .58, .70), loose=.022), shoes='sandal', shoec=(.95, .75, .25)),
    alien=dict(age={'child': .8, 'baby': .2}, sex='male', muscle='min', weight='min', height=1.2, skin=(.55, .60, .58), alien=1, shoes='none', tris=5200, extra=tuple((f'ears/{q}-ear-scale-decr', 2.6) for q in 'lr')),
)
# 村人の 顔：目を すこし 大きく、まゆを 上げて、口の はしを 上げる。服の もようは 2倍の 大きさで 塗って ちぢめる（ふちが なめらか）
FACE = tuple((f'eyes/{q}-eye-scale-incr', .42) for q in 'lr') + tuple((f'eyes/{q}-eye-height{i}-incr', k) for q in 'lr' for i, k in ((1, .2), (2, .4), (3, .2))) + tuple((f'cheek/{q}-cheek-volume-incr', .4) for q in 'lr') + (('eyebrows/eyebrows-trans-up', .5), ('mouth/mouth-angles-up', .75), ('mouth/mouth-scale-horiz-incr', .18), ('mouth/mouth-lowerlip-volume-decr', .5))
for n in ('girl', 'jii', 'baa', 'obaa', 'ossan', 'obasan', 'gasu', 'cook', 'shobo', 'neesan', 'mom'):
    d = CAST[n]; d['extra'] = FACE + tuple(e for e in d.get('extra', ()) if 'scale-incr' not in e[0]); d.update(tex=1024, out=512, socket=.12, eyeao=.25, iris=.58, eyetex=3.2, facek=1.5, brow=.72 if d['sex'] == 'male' else .9, dense=1)
IKA = tuple((f'eyes/{q}-eye-scale-incr', .1) for q in 'lr') + (('eyebrows/eyebrows-angle-down', .9), ('eyebrows/eyebrows-trans-down', .35), ('mouth/mouth-angles-down', .45), ('chin/chin-width-incr', .3))      # いかつい 顔
for n in ('kumicho', 'waka', 'sita', 'papa', 'nagi'):
    d = CAST[n]; k = d.pop('face_', 0); d['extra'] = IKA if k else FACE; d.update(tex=1024, out=512, socket=.24 if k else .14, eyeao=.25, iris=.52, eyetex=3.2, facek=1.5, brow=1.5 if k else .8, browa=.25 if k else 0, dense=1)
if __name__ == '__main__':
    pv = os.environ.get('PREVIEW')
    for n in sys.argv[1:] or CAST:
        reset(); ob, rig = make(n, CAST[n])
        if pv: preview({n: (ob, rig)}, f'{pv}_{n}.png'); continue
        os.makedirs(os.path.join(ROOT, 'assets', 'people'), exist_ok=True); bpy.ops.object.select_all(action='SELECT'); p = os.path.join(ROOT, 'assets', 'people', n + '.glb')
        bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_image_format='NONE', export_skins=True, export_animations=False, export_all_influences=False, export_vertex_color='NONE'); print('GLB', os.path.getsize(p) // 1024, 'KB')
