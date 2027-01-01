"""本物らしい雲：密度のかたまりを作り、光が雲の中で何度も散らばるようすを計算する（numpy）。  python clouds.py 番号 [出力] [大きさ]"""
import sys, os, numpy as np
from scipy import ndimage as nd
from PIL import Image
k = int(sys.argv[1]); out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../../assets/tex/cloud%d.webp' % (k + 1)); Q = float(sys.argv[3]) if len(sys.argv) > 3 else 1
R = np.random.default_rng(40 + k); NX, NY, NZ = int(640 * Q), int(230 * Q), int(400 * Q); AX, AY = 1.6, .575                # よこ・おくゆき・たて（たて=1）
SPEC = [  # 大きな泡：[よこ0-1, 高さ0-1, 半径]
    [(.2, .1, .11), (.33, .16, .15), (.5, .2, .18), (.66, .15, .15), (.8, .1, .11), (.44, .42, .165), (.57, .48, .155), (.5, .68, .14), (.4, .6, .1), (.62, .7, .1), (.53, .83, .085)],   # 入道雲
    [(.15, .12, .09), (.3, .2, .15), (.47, .28, .18), (.62, .2, .15), (.78, .14, .11), (.4, .44, .12), (.55, .47, .11), (.88, .09, .07)],                                             # わた雲
    [(.1, .1, .07), (.22, .14, .1), (.37, .17, .12), (.5, .13, .1), (.63, .2, .12), (.78, .14, .1), (.9, .09, .06), (.3, .28, .07), (.66, .33, .08)],                                 # 横に長い雲
    [(.28, .15, .11), (.42, .22, .16), (.58, .26, .16), (.72, .15, .12), (.5, .46, .11), (.36, .38, .08)],                                                                          # 小さい雲
][k]
x = np.linspace(0, AX, NX, dtype=np.float32)[:, None, None]; y = np.linspace(-AY / 2, AY / 2, NY, dtype=np.float32)[None, :, None]; z = np.linspace(0, 1, NZ, dtype=np.float32)[None, None, :]
def fbm(seed, lo, oct=4, g=.5):
    r = np.random.default_rng(seed); o = np.zeros((NX, NY, NZ), np.float32); a = 1.; t = 0; n = lo
    for _ in range(oct):
        s = (int(n * AX) + 2, int(n * AY) + 2, int(n) + 2); q = nd.zoom(r.random(s).astype(np.float32), 2, order=3); o += a * nd.zoom(q, (NX / q.shape[0], NY / q.shape[1], NZ / q.shape[2]), order=1)[:NX, :NY, :NZ]; t += a; a *= g; n *= 2
    return o / t
balls = []
for bx, bz, r in SPEC:                                       # 泡の上に、小さな泡を たくさん（カリフラワーの形）
    c = (bx * AX, R.uniform(-.05, .05), bz); balls.append((*c, r))
    for _ in range(20):
        a, e = R.uniform(0, 6.28), R.uniform(-.1, 1.5); s = r * R.uniform(.24, .46); d = r * R.uniform(.72, 1.0); q = (c[0] + d * np.cos(a) * np.cos(e), c[1] + d * np.sin(a) * np.cos(e), c[2] + d * np.sin(e), s); balls.append(q)
        for _ in range(7): a2, e2 = R.uniform(0, 6.28), R.uniform(-.1, 1.5); s2 = s * R.uniform(.26, .5); balls.append((q[0] + s * np.cos(a2) * np.cos(e2), q[1] + s * np.sin(a2) * np.cos(e2), q[2] + s * np.sin(e2), s2))
w = (fbm(1, 9, 4) - .5) * .09; w2 = (fbm(2, 9, 4) - .5) * .09; X = x + w; Z = z + w2; Y = y + w * .7 - w2 * .7; del w, w2
sdf = np.full((NX, NY, NZ), 9., np.float32); m = .1
for bx, by, bz, r in balls:
    i0, i1 = (int(np.clip(v / AX * NX, 0, NX)) for v in (bx - r - m, bx + r + m)); k0, k1 = (int(np.clip(v * NZ, 0, NZ)) for v in (bz - r - m, bz + r + m)); j0, j1 = (int(np.clip((v / AY + .5) * NY, 0, NY)) for v in (by - r - m, by + r + m))
    if i1 <= i0 or k1 <= k0 or j1 <= j0: continue
    s = np.s_[i0:i1, j0:j1, k0:k1]; d = np.sqrt((X[s] - bx) ** 2 + (Y[s] - by) ** 2 + (Z[s] - bz) ** 2) - r; h = np.clip(.5 + .5 * (sdf[s] - d) / .012, 0, 1); sdf[s] = sdf[s] * (1 - h) + d * h - .012 * h * (1 - h)
del X, Y, Z
n = fbm(9, 26, 4, .6); base = np.clip((z - .06 - .05 * (fbm(12, 6, 3) - .3)) / .07, 0, 1)
den = np.clip((-sdf + (n - .55) * .07) / .035, 0, 1) * base * (.45 + 1.1 * n); edge = np.clip(np.minimum(x, AX - x) / .05, 0, 1) * np.clip((1 - z) / .04, 0, 1); den = (den * edge).astype(np.float32); del sdf, n, base
den = nd.gaussian_filter(den, .6 * Q); SG = 95.
def toward(d, steps, L):                                     # その向きへ すすむ間の、雲の こさ
    t = np.zeros_like(den); p = 0
    for i in range(steps):
        q = L * ((i + 1) / steps) ** 1.7; s = np.array(d) * (p + q) / 2; t += (q - p) * nd.shift(den[::1], (-s[0] / AX * NX, -s[1] / AY * NY, -s[2] * NZ), order=1, prefilter=False); p = q
    return t * SG
SUN = np.array([-.52, -.5, .69]); tau = toward(SUN / np.linalg.norm(SUN), 20, .75); up = toward((0, 0, 1), 7, .5); dn = toward((0, 0, -1), 4, .25); fr = toward((0, -1, 0), 6, .3)
L = sum(.62 ** o * np.exp(-tau * .42 ** o) for o in range(6)) / 2.55; A = .5 * np.exp(-up * .1) + .25 * np.exp(-fr * .12) + .1 * np.exp(-dn * .12)
step = AY / NY * SG; T = np.exp(-(np.cumsum(den, 1) - den) * step); a = T * (1 - np.exp(-den * step)); al = a.sum(1); col = np.stack([(a * (L * s + A * c)).sum(1) for s, c in ((1.12, .62), (1.07, .78), (.98, 1.05))], -1) / np.maximum(al, 1e-4)[..., None]
col = col / (col * .42 + .62) * .98; col = np.where(al[..., None] > .02, np.clip(col, 0, 1), np.array([.8, .86, .95])); im = np.concatenate([np.clip(col, 0, 1) ** (1 / 1.34), al[..., None]], -1).transpose(1, 0, 2)[::-1]
Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((1024, 640), Image.LANCZOS).save(out, **({'quality': 80, 'alpha_quality': 90} if out.endswith('webp') else {}))
