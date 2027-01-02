"""となりの 銀河の 絵（うずまき。黒い ところは 足し算で 消える）→ assets/ginga.webp"""
import numpy as np, os
from PIL import Image, ImageFilter
N = 768; r0 = np.random.default_rng(7)
def noise(s):
    t = np.zeros((N, N)); a = 1
    for o in range(6): n = max(2, int(s * 2 ** o)); g = r0.random((n, n)); t += a * np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((N, N), 3), float) / 255; a *= .55
    return (t - t.min()) / (t.max() - t.min())
y, x = np.mgrid[0:N, 0:N] / (N / 2) - 1; w1, w2 = noise(4) - .5, noise(4) - .5; x, y = x + w1 * .09, y + w2 * .09
r = np.hypot(x, y) + 1e-4; th = np.arctan2(y, x); n1, n2, n3 = noise(5), noise(14), noise(40)
ph = th - np.log(r / .1) * 2.9; d = lambda p, k: np.abs((ph * 1 + p) % (2 * np.pi / k) - np.pi / k) / (np.pi / k)          # 0=うでの まん中
arm = np.exp(-(d(0, 2) / (.30 + .25 * r)) ** 2) + .45 * np.exp(-(d(.9, 2) / .22) ** 2); dust = np.exp(-(d(.55, 2) / .11) ** 2) * np.clip(r * 4, 0, 1)
fall = np.exp(-(r / .44) ** 2.0) * np.clip((1 - r) * 3, 0, 1); disk = fall * (.16 + arm * (.35 + 1.1 * n1 * n2 * 1.8)); core = np.exp(-(r / .11) ** 1.3)
knots = np.clip(n3 - .62, 0, 1) * 5 * arm * fall * np.clip(r * 5 - .6, 0, 1)
im = disk[..., None] * np.array([.52, .66, 1.0]) * 1.25 + (core * 1.25 + .5 * np.exp(-(r / .24) ** 2))[..., None] * np.array([1.0, .82, .56]) + knots[..., None] * np.array([1.0, .42, .62]) * .8
im *= (1 - .68 * dust * np.exp(-(r / .6) ** 2))[..., None]
st = np.zeros((N, N)); k = 5200; rr = np.abs(r0.normal(0, .36, k)); a = r0.random(k) * 6.283; px, py = ((rr * np.cos(a) + 1) * N / 2).astype(int), ((rr * np.sin(a) + 1) * N / 2).astype(int); ok = (px >= 0) & (px < N) & (py >= 0) & (py < N) & (rr < .95); st[py[ok], px[ok]] = r0.random(ok.sum()) ** 3
im += st[..., None] * np.array([.9, .95, 1.0]) * .9
R = np.hypot(*(np.mgrid[0:N, 0:N] / (N / 2) - 1)); im *= np.clip((1 - R) * 5, 0, 1)[..., None]
o = Image.fromarray((np.clip(1 - np.exp(-im * 1.5), 0, 1) * 255).astype('uint8')); b = o.filter(ImageFilter.GaussianBlur(7)); o = Image.fromarray(np.clip(np.asarray(o, float) * .92 + np.asarray(b, float) * .35, 0, 255).astype('uint8'))
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ginga.webp'); o.save(p, quality=82); print(os.path.getsize(p))
