"""サイディング（新しめの家の外壁）の模様を作る → assets/tex/siding.webp, siding_n.webp   python siding.py"""
import os, sys, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex'); n = 1024; r = np.random.default_rng(4)
def noise(beta, ax=1, ay=1, seed=0):
    g = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f, f); k = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2); k[0, 0] = 1; a = k ** (-beta / 2); a[0, 0] = 0
    x = np.fft.ifft2(np.fft.fft2(g.normal(size=(n, n))) * a).real; return (x - x.mean()) / x.std()
y, x = np.mgrid[0:n, 0:n] / n; rows = 12; t = (y * rows) % 1; row = (y * rows).astype(int)            # 3m の中に 12段
h = np.minimum(t / .05, 1) * np.minimum((1 - t) / .03, 1); h = np.clip(h, 0, 1) ** .7; off = (row % 2) * .5; seam = np.abs(((x + off * .5) * 2) % 1 - .5) * 2; h *= np.where(seam > .9965, .25, 1)
tex = noise(1.2, 1, 1, 2) * .5 + noise(.4, 1, 1, 3) * .5; H = h * 5 + tex * .16
shade = .93 + .012 * r.normal(size=(rows, 2))[row, ((x + off * .5) * 2).astype(int) % 2] + .018 * tex - .30 * (1 - h); drip = np.clip(noise(1.6, 1.2, .08, 5), 0, 3) * .016 + np.clip(noise(2.2, 1, 1, 6), 0, 3) * .012; shade -= drip
c = np.dstack([shade, shade * .992, shade * .972]); Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'siding.webp'), quality=84, method=6)
dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .55; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * .55; N = np.dstack([-dx, dy, np.ones_like(H)]); N /= np.linalg.norm(N, axis=2, keepdims=True); Image.fromarray(((N * .5 + .5) * 255).astype(np.uint8)).save(os.path.join(OUT, 'siding_n.webp'), quality=70, method=6)
