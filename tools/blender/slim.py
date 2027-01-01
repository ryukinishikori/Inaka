"""GLB を小さくする：法線・色・重みを1バイトにする（KHR_mesh_quantization）、同じ頂点をまとめる。 python slim.py assets/*.glb
   前に 小さくした ファイルの 頂点も まとめる： python slim.py --weld assets/models2.glb
   使わなくなった模型を取りのぞく： python slim.py --drop 名前,名前… assets/models3.glb"""
import sys, json, struct, numpy as np
CT = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
PLAIN = {'vc', 'gloss', 'carbody', 'carglass', 'glass2', 'chrome', 'glow', 'winsky', 'glowbox', 'hull', 'glassufo', 'vinyl', 'cloth', 'net'}   # models.py と 同じ
def slim(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    done = 'KHR_mesh_quantization' in j.get('extensionsUsed', []) and '--weld' not in sys.argv
    if done: return print(path, 'done already')
    def read(a):
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = NC[a['type']]; t = np.dtype(CT[a['componentType']]); w = c * t.itemsize; st = v.get('byteStride', w); return np.lib.stride_tricks.as_strided(np.frombuffer(B, 'u1', (a['count'] - 1) * st + w, o), (a['count'], w), (st, 1)).copy().view(t).reshape(-1, c)
    kind = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): kind[a] = k
    out = bytearray(); views = []
    def put(d, stride=None, target=None):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'byteStride': stride} if stride else {}), **({'target': target} if target else {})}); out.extend(d); return len(views) - 1
    if not j.get('skins') and not any('targets' in p for m in j['meshes'] for p in m['primitives']): return weld(path, j, read, len(b))
    for i, a in enumerate(j['accessors']):
        d = read(a); k = kind.get(i, ''); t = j['bufferViews'][a['bufferView']].get('target'); a.pop('byteOffset', None)
        if k == 'NORMAL': q = np.zeros((len(d), 4), 'i1'); q[:, :3] = np.round(np.clip(d, -1, 1) * 127); a.update(componentType=5120, normalized=True); a['bufferView'] = put(q.tobytes(), 4, t)
        elif k == 'COLOR_0' and a['componentType'] == 5123: q = np.round(d / 65535 * 255).astype('u1'); a.update(componentType=5121, normalized=True); a['bufferView'] = put(q.tobytes(), None, t)
        elif k == 'WEIGHTS_0': q = np.round(d / d.sum(1, keepdims=True) * 255).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); a.update(componentType=5121, normalized=True); a['bufferView'] = put(q.astype('u1').tobytes(), None, t)
        else: a['bufferView'] = put(d.tobytes(), None, t)
    for im in j.get('images', []): assert 'bufferView' not in im
    j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(out)}]
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, []) + ['KHR_mesh_quantization']))
    J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); out.extend(b'\0' * (-len(out) % 4)); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(out)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print(path, len(b), '->', 28 + len(J) + len(out))
def weld(path, j, read, n0):
    """同じ 頂点（場所・向き・色・UV）を 1つに まとめて、番号も 短く する"""
    out, V, A = bytearray(), [], []
    def put(d, stride, target, **a):
        out.extend(b'\0' * (-len(out) % 4)); V.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'byteStride': stride} if stride else {}), 'target': target}); out.extend(d); A.append({'bufferView': len(V) - 1, **a}); return len(A) - 1
    for m in j['meshes']:
        for p in m['primitives']:
            P = {k: read(j['accessors'][a]) for k, a in p['attributes'].items()}; I = read(j['accessors'][p['indices']]).ravel(); n = len(P['POSITION']); q = np.zeros((n, 4), 'i1'); nr = P['NORMAL']; q[:, :3] = nr if nr.dtype == np.int8 else np.round(np.clip(nr, -1, 1) * 127); col = P['COLOR_0']; c = np.round(col / 65535 * 255).astype('u1') if col.dtype == np.dtype('<u2') else col
            pos = np.round(P['POSITION'], 4).astype('<f4') + 0; plain = j['materials'][p['material']]['name'].split('.')[0] in PLAIN; uv = np.round(P['TEXCOORD_0'] * (0 if plain else 1), 4).astype('<f4') + 0; row = np.concatenate([x.copy().view('u1').reshape(n, -1) for x in (pos, q, np.ascontiguousarray(c), uv)], 1); _, first, inv = np.unique(row, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
            o = np.argsort(first); rank = np.empty_like(o); rank[o] = np.arange(len(o)); f = first[o]; I = rank[inv[I]].reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])].ravel(); t = '<u2' if len(f) < 65535 else '<u4'; pp = pos[f]
            p['attributes'] = dict(POSITION=put(pp.tobytes(), None, 34962, componentType=5126, count=len(f), type='VEC3', min=pp.min(0).tolist(), max=pp.max(0).tolist()), NORMAL=put(q[f].tobytes(), 4, 34962, componentType=5120, normalized=True, count=len(f), type='VEC3'), COLOR_0=put(c[f].tobytes(), None, 34962, componentType=5121, normalized=True, count=len(f), type='VEC4'), TEXCOORD_0=put(uv[f].tobytes(), None, 34962, componentType=5126, count=len(f), type='VEC2')); p['indices'] = put(I.astype(t).tobytes(), None, 34963, componentType=5123 if t == '<u2' else 5125, count=len(I), type='SCALAR')
    j.update(accessors=A, bufferViews=V, buffers=[{'byteLength': len(out)}]); [j.__setitem__(k, sorted(set(j.get(k, []) + ['KHR_mesh_quantization']))) for k in ('extensionsUsed', 'extensionsRequired')]
    J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); out.extend(b'\0' * (-len(out) % 4)); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(out)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print(path, n0, '->', 28 + len(J) + len(out), '(weld)')
def drop(path, names):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; keep = [q for q in j['nodes'] if q['name'] not in names]; assert not any('children' in q for q in j['nodes']) and len(j['nodes']) - len(keep) == len(names), 'なまえが ちがう'
    ms, ac, bv, out = [], [], [], bytearray(); am = {}
    def acc(i):
        if i not in am:
            a = dict(j['accessors'][i]); v = dict(j['bufferViews'][a['bufferView']]); d = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; out.extend(b'\0' * (-len(out) % 4)); v['byteOffset'] = len(out); out.extend(d); bv.append(v); a['bufferView'] = len(bv) - 1; ac.append(a); am[i] = len(ac) - 1
        return am[i]
    for q in keep:
        m = j['meshes'][q['mesh']]; m = {**m, 'primitives': [{**p, 'attributes': {k: acc(a) for k, a in p['attributes'].items()}, 'indices': acc(p['indices'])} for p in m['primitives']]}; ms.append(m); q['mesh'] = len(ms) - 1
    j.update(nodes=keep, meshes=ms, accessors=ac, bufferViews=bv, buffers=[{'byteLength': len(out)}]); j['scenes'][0]['nodes'] = list(range(len(keep))); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); out.extend(b'\0' * (-len(out) % 4)); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(out)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print(path, len(b) // 1024, '->', (28 + len(J) + len(out)) // 1024, 'KB')
if sys.argv[1] == '--drop': drop(sys.argv[3], sys.argv[2].split(','))
else: [slim(f) for f in sys.argv[1:] if f[:2] != '--']
