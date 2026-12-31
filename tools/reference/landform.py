"""京都・美山「かやぶきの里」周辺の実際の標高データ（AWS Terrain Tiles）から、
ゲームのまわりの山の形と、遠くの稜線を作る。 実行: python tools/reference/landform.py"""
import math, urllib.request, io, json, os, numpy as np
from PIL import Image
LAT, LON = 35.3133, 135.6222
SC = 1.75                       # ゲームの1mを、実際の何mにするか
def px(lat, lon, z): n = 256 * 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def grid(z, r):
    cx, cy = px(LAT, LON, z); x0, x1, y0, y1 = int((cx - r) // 256), int((cx + r) // 256), int((cy - r) // 256), int((cy + r) // 256)
    A = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    for ty in range(y0, y1 + 1):
        for tx in range(x0, x1 + 1):
            im = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{tx}/{ty}.png').read())).convert('RGB')).astype(float)
            A[(ty - y0) * 256:(ty - y0 + 1) * 256, (tx - x0) * 256:(tx - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    m = 156543.034 * math.cos(math.radians(LAT)) / 2 ** z; cx -= x0 * 256; cy -= y0 * 256
    def at(x, y):               # 東へx m、南へy m の標高（なめらかに補間）
        u, v = np.clip(cx + x / m, 0, A.shape[1] - 2), np.clip(cy + y / m, 0, A.shape[0] - 2); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
        return A[j, i] * (1 - a) * (1 - b) + A[j, i + 1] * a * (1 - b) + A[j + 1, i] * (1 - a) * b + A[j + 1, i + 1] * a * b
    return at
near, far = grid(14, 260), grid(11, 300); base = 239.
N, STEP = 80, 12.; q = (np.arange(N) - (N - 1) / 2) * STEP; X, Z = np.meshgrid(q, q + 60)
H = near(X * SC, Z * SC + 40) - base
sky = []
for r0, r1 in ((1100, 2700), (2700, 9500)):
    R = np.arange(r0, r1, 45.); a = np.arange(240) / 240 * 2 * math.pi
    h = far(np.cos(a)[:, None] * R, np.sin(a)[:, None] * R) - base - 12; sky.append([round(float(v), 4) for v in (np.maximum(h, 0) / R).max(1)])
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'landform.json')
json.dump({'n': N, 'step': STEP, 'cz': 60, 'h': [int(v) for v in np.clip(H, 0, 900).round().ravel()], 'sky': sky}, open(p, 'w'), separators=(',', ':')); print(os.path.getsize(p), H.min(), H.max(), [max(s) for s in sky])
