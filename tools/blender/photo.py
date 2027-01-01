"""写真からできた CC0 素材（Poly Haven / ambientCG。npm の aframe-enviropacks に同こんのもの）を、ゲーム用の質感に直す。  python photo.py 素材フォルダ [名前…]"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
A = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/tex')
def load(p, n=1024, crop=None):
    im = Image.open(os.path.join(A, p)).convert('RGB'); im = im.crop(crop) if crop else im; return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255
def save(name, a, q=78): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
blur = lambda a, s: nd.gaussian_filter(a, [s, s] + [0] * (a.ndim - 2), mode='wrap')
def even(a, s=90, k=.8): b = blur(a, s); m = a.mean((0, 1)); return a * (1 - k) + np.clip(a / np.maximum(b, .02) * m, 0, 1.4) * k          # 大きなむらを ならす（くり返しが目立たない）
def tone(a, mean, con=1, sat=1): l = lum(a)[..., None]; m = l.mean(); d = (l - m) * con; return np.array(mean) * (1 + d / max(m, .05)) + (a - l) * sat * .8
def fbm(n, seed, lo=4, oct=6, g=.5):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); a = 1; t = 0; k = lo
    for _ in range(oct):
        if k > n: break
        q = r.random((k, k)).astype(np.float32); q = np.pad(q, 3, mode='wrap'); z = nd.zoom(q, n / k, order=3)[int(3 * n / k):int(3 * n / k) + n, int(3 * n / k):int(3 * n / k) + n]; o += a * z; t += a; a *= g; k *= 2
    return o / t
def nrm(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, 1 / l * .5 + .5], -1)
def hp(a, s=40): l = lum(a) if a.ndim == 3 else a; return l - blur(l, s)
def asphalt():      # 岩の細かな粒を、灰色のアスファルトに。つぎはぎ・ひび・タイヤのあと
    n = 1024; a = load('rock_05_2k_jpg/rock_05_diff_2k.jpg'); h = hp(a, 12); g = hp(np.rot90(load('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg')), 9); gr = np.random.default_rng(3).random((n, n)).astype(np.float32); gr = blur(gr, .9); gr = (gr - gr.mean()) / gr.std()
    f = fbm(n, 5, 3); v = .385 + h * .5 + g * .55 + gr * .022 + (f - .5) * .12; c = v[..., None] * np.array([1.0, .985, .955])
    w = np.abs(fbm(n, 21, 4, 7, .62) - .5); cr = np.clip(1 - w / .0045, 0, 1) * (fbm(n, 22, 3, 3) > .56); cr = blur(cr, .8); c *= (1 - cr * .6)[..., None]; save('asphalt', c, 80); save('asphalt_n', nrm(h * .8 + g + gr * .02 - cr * .2, 2.8), 55)
def plaster():      # ひびわれた砂岩を、もう少し白い モルタル壁に。雨だれの黒ずみは 弱く
    a = load('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg'); a = even(a, 60, .9); l = hp(a, 30); n = 1024; st = nd.zoom(np.random.default_rng(4).random((6, 128)), (n / 6, n / 128), order=3, mode='grid-wrap')[:n, :n]; f = fbm(n, 8, 3); gr = blur(np.random.default_rng(9).random((n, n)).astype(np.float32), .8) - .5
    c = np.array([.845, .815, .745]) * (1 + l * .75 + (f - .5) * .1 + (st - .5) * .05 + gr * .12)[..., None]; save('plaster', c, 76); save('plaster_n', nrm(l * .55 + gr * .12, 3.4), 72)
def dirt():
    a = even(load('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg'), 70, .7); save('dirt', tone(a, (.60, .535, .43), 1.1, .28), 78); save('dirt_n', nrm(hp(a, 20), 4), 55)
def boards():       # 下見板：横向きに重ねた板。焼き杉のように 黒っぽく
    a = load('brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg'); save('siding', tone(a, (.33, .27, .22), 1.1, .5), 78); b = np.asarray(Image.open(os.path.join(A, 'brown_planks_04_2k_jpg/brown_planks_04_nor_2k.jpg')).convert('RGB').resize((1024, 1024)), np.float32) / 255; save('siding_n', b, 74)
    r = np.rot90(a); save('boards', tone(r, (.34, .275, .215), 1.15, .6), 78); m = np.rot90(b).copy(); x, y = m[..., 0].copy(), m[..., 1].copy(); m[..., 0], m[..., 1] = 1 - y, x; save('boards_n', m, 74)
def wood():
    a = load('WoodFloor041_2K-JPG/WoodFloor041_2K_Color.jpg', 1024); b = a[:, 250:506]; b = np.concatenate([b, b[:, ::-1]], 1); b = np.asarray(Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS), np.float32) / 255; w = load('Wood027_2K-JPG/Wood027_2K_Color.jpg', 512); w = np.rot90(w); l = hp(w, 30) * 2.2 + hp(blur(b, .6), 50) * .25; c = np.array([.35, .25, .175]) * (1 + l * 2.6)[..., None]; save('wood', c, 80); save('wood_n', nrm(l, 2.6), 74)
def floor():
    a = load('WoodFloor041_2K-JPG/WoodFloor041_2K_Color.jpg'); save('floor', tone(a, (.56, .44, .31), .75, .45), 78)
def bark():
    a = load('bark_brown_02_2k_jpg/bark_brown_02_diff_2k.jpg'); save('bark', tone(a, (.36, .305, .245), 1.15, .8), 76); b = np.asarray(Image.open(os.path.join(A, 'bark_brown_02_2k_jpg/bark_brown_02_nor_2k.jpg')).convert('RGB').resize((1024, 1024)), np.float32) / 255; save('bark_n', b, 72)
def stone():
    a = load('mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg'); save('stone', tone(even(a, 80, .6), (.47, .475, .43), .95, .62), 76); b = np.asarray(Image.open(os.path.join(A, 'mossy_rock_2k_jpg/mossy_rock_nor_2k.jpg')).convert('RGB').resize((1024, 1024)), np.float32) / 255; save('stone_n', b, 72)
def concrete():     # 型わくの あとと、気泡、雨だれ
    n = 1024; a = load('rock_05_2k_jpg/rock_05_diff_2k.jpg'); l = hp(a, 14); f = fbm(n, 31, 3); st = nd.zoom(np.random.default_rng(14).random((4, 90)), (n / 4, n / 90), order=3, mode='grid-wrap')[:n, :n]; r = np.random.default_rng(6); p = np.zeros((n, n), np.float32); q = r.integers(0, n, (420, 2)); p[q[:, 0], q[:, 1]] = 1; p = np.clip(blur(p, 1.5) * 14, 0, 1)
    c = np.array([.60, .595, .57]) * (1 + l * .5 + (f - .5) * .26 + (st - .5) * .16 - p * .4)[..., None]; save('concrete', c, 76); save('concrete_n', nrm(l * .5 - p * .2, 3), 72)
def gravel2():
    pass
for f in sys.argv[2:] or ['asphalt', 'plaster', 'dirt', 'boards', 'wood', 'floor', 'bark', 'stone', 'concrete']: globals()[f](); print(f)
