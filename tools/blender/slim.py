"""GLB を小さくする：法線・色・重みを1バイトにする（KHR_mesh_quantization）。 python slim.py assets/*.glb
   使わなくなった模型を取りのぞく： python slim.py --drop 名前,名前… assets/models3.glb"""
import sys, json, struct, numpy as np
CT = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def slim(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    if 'KHR_mesh_quantization' in j.get('extensionsUsed', []): return print(path, 'done already')
    def read(a):
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = NC[a['type']]; t = np.dtype(CT[a['componentType']]); assert v.get('byteStride', c * t.itemsize) == c * t.itemsize; return np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
    kind = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): kind[a] = k
    out = bytearray(); views = []
    def put(d, stride=None, target=None):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'byteStride': stride} if stride else {}), **({'target': target} if target else {})}); out.extend(d); return len(views) - 1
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
else: [slim(f) for f in sys.argv[1:]]
