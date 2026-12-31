"""看板・時刻表・自販機の絵（文字は IPAゴシック。店名などはすべて架空）"""
import os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex'); F = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; random.seed(3)
f = lambda s: ImageFont.truetype(F, s)
def panel(w, h, bg): im = Image.new('RGB', (w, h), bg); return im, ImageDraw.Draw(im)
def text(d, x, y, t, s, c, w=0, a='mm'): d.text((x, y), t, font=f(s), fill=c, anchor=a, stroke_width=w, stroke_fill=c)
def vtext(d, x, y, t, s, c, w=0, gap=1.05): [text(d, x, y + i * s * gap, ch, s, c, w) for i, ch in enumerate(t)]
def aged(im, k=1):
    a = np.asarray(im).astype(float); h, w = a.shape[:2]; r = np.random.default_rng(w * h); n = sum(np.asarray(Image.fromarray((r.random((max(2, h // q), max(2, w // q))) * 255).astype('uint8')).resize((w, h), 3)).astype(float) / 255 * v for q, v in ((40, .5), (12, .3), (3, .2))); a *= (.8 + .3 * n)[..., None]; m = np.clip((n - .66) * 9 * k, 0, 1)[..., None]; a = a * (1 - m) + np.array([110, 68, 42]) * m; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
A = Image.new('RGB', (1024, 1024), (200, 195, 180))
def place(im, u0, v0, u1, v1): A.paste(im.resize((round((u1 - u0) * 1024), round((v1 - v0) * 1024)), 1), (round(u0 * 1024), round((1 - v1) * 1024)))
im, d = panel(1920, 256, (112, 80, 52)); [d.line((0, y, 1920, y + random.randint(-6, 6)), fill=(100 + random.randint(-12, 10), 70, 46), width=2) for y in range(0, 256, 9)]; text(d, 330, 130, '駄菓子', 150, (240, 226, 190), 4); text(d, 1010, 130, 'みどり屋', 190, (246, 236, 208), 6); text(d, 1640, 130, 'たばこ・氷', 90, (240, 226, 190), 2); d.rectangle((8, 8, 1911, 247), outline=(70, 48, 32), width=10); place(aged(im, .3), 0, .75, 1, 1)
im, d = panel(256, 384, (32, 84, 150)); d.rectangle((10, 10, 245, 373), outline=(240, 238, 225), width=5); vtext(d, 92, 80, 'ラムネ', 100, (248, 246, 236), 4); vtext(d, 200, 70, '冷えてます', 46, (250, 214, 90), 1, 1.2); place(aged(im), 0, .375, .25, .75)
im, d = panel(256, 384, (196, 44, 34)); d.ellipse((38, 30, 218, 210), fill=(246, 240, 222)); text(d, 128, 120, '塩', 130, (196, 44, 34), 4); vtext(d, 128, 255, '切手', 72, (248, 244, 230), 2); place(aged(im), .25, .375, .5, .75)
im, d = panel(512, 192, (236, 244, 248)); d.rectangle((0, 130, 512, 192), fill=(52, 128, 190)); text(d, 256, 68, 'アイスクリーム', 66, (206, 52, 60), 3); text(d, 256, 160, 'つめたい！おいしい！', 40, (255, 255, 255), 1); place(im, .5, .56, 1, .75)
im, d = panel(512, 768, (244, 241, 230)); d.rectangle((0, 0, 512, 90), fill=(38, 96, 70)); text(d, 256, 46, '日向集落　時刻表', 46, (255, 255, 255), 1); text(d, 130, 125, '駅前ゆき', 34, (30, 30, 30), 1); text(d, 380, 125, '平日 / 休日', 30, (30, 30, 30))
for i in range(13):
    y = 170 + i * 42; d.line((20, y - 21, 492, y - 21), fill=(150, 150, 140), width=2); text(d, 52, y, str(6 + i), 32, (38, 96, 70), 1); t = {0: '42', 1: '35', 3: '10', 6: '05', 9: '20', 11: '15'}.get(i, ''); text(d, 200, y, t, 32, (30, 30, 30)); text(d, 390, y, t if i in (1, 6, 11) else '', 32, (180, 40, 40))
text(d, 256, 735, '※お盆は運休する便があります', 28, (120, 50, 40)); place(aged(im, .5), 0, 0, .25, .375)
im, d = panel(512, 768, (238, 232, 214)); d.ellipse((0, 0, 511, 767), fill=(238, 232, 214)); d.rectangle((0, 300, 512, 470), fill=(206, 70, 44)); im2 = Image.new('RGB', (512, 512), (238, 232, 214)); e = ImageDraw.Draw(im2); e.ellipse((14, 14, 497, 497), outline=(206, 70, 44), width=26); e.rectangle((14, 190, 497, 322), fill=(206, 70, 44)); text(e, 256, 120, 'バスのりば', 66, (40, 60, 110), 2); text(e, 256, 256, '日向集落', 100, (255, 252, 240), 3); text(e, 256, 390, '山里交通', 62, (40, 60, 110), 2); place(aged(im2, .5), .25, 0, .5, .375)
im, d = panel(256, 384, (40, 34, 30)); d.rectangle((14, 14, 241, 369), outline=(190, 150, 70), width=8); vtext(d, 128, 90, '水神社', 96, (214, 176, 90), 4, 1.08); place(im, .5, .125, .625, .3125)
im, d = panel(192, 576, (240, 240, 232)); d.rectangle((0, 0, 192, 90), fill=(40, 120, 80)); text(d, 96, 46, '診療所', 52, (255, 255, 255), 1); vtext(d, 96, 160, 'この先三百米', 62, (30, 60, 110), 2, 1.08); place(aged(im, .5), .875, 0, 1, .375)
A.save(os.path.join(OUT, 'sign.webp'), quality=86, method=6)
V = Image.new('RGB', (1024, 1024))
for k, (bg, name, fg) in enumerate((((198, 44, 36), 'みなもと飲料', (255, 255, 255)), ((236, 240, 243), 'やまびこ茶房', (32, 92, 160)))):
    im, d = panel(512, 1024, bg); d.rectangle((16, 16, 496, 92), fill=(250, 250, 250) if k else (170, 30, 26)); text(d, 256, 54, name, 56, fg, 2); d.rectangle((16, 104, 496, 610), fill=(236, 246, 250))
    for r in range(3):
        y = 120 + r * 164; d.rectangle((24, y + 112, 488, y + 118), fill=(180, 190, 195)); cold = not (r == 2 and k)
        for c in range(8):
            x = 34 + c * 57; col = random.choice([(208, 52, 42), (42, 130, 70), (240, 170, 40), (50, 92, 180), (120, 72, 44), (242, 242, 236), (250, 120, 30), (90, 170, 200)]); d.rounded_rectangle((x, y + 14 + (c % 3 == 0) * -10, x + 38, y + 111), 8, fill=col); d.rectangle((x, y + 44, x + 38, y + 76), fill=tuple(min(255, q + 70) for q in col)); d.line((x + 7, y + 20, x + 7, y + 106), fill=(255, 255, 255), width=3); d.rectangle((x, y + 120, x + 38, y + 132), fill=(60, 120, 200) if cold else (210, 60, 50)); text(d, x + 19, y + 144, '100' if c % 2 else '120', 17, (30, 30, 30)); d.rectangle((x + 6, y + 134 - 1, x + 32, y + 136), fill=(60, 220, 120))
    d.rectangle((16, 630, 330, 800), fill=tuple(int(q * .9) for q in bg)); text(d, 172, 715, 'つめた～い' if not k else 'お茶どころ', 54, fg, 2); d.rectangle((350, 630, 496, 800), fill=(196, 200, 202)); d.rectangle((372, 650, 474, 680), fill=(20, 40, 30)); text(d, 423, 665, '0 0 0', 24, (80, 255, 120)); d.rectangle((400, 700, 446, 708), fill=(20, 20, 20)); d.ellipse((408, 736, 438, 766), fill=(120, 124, 126)); d.rounded_rectangle((60, 850, 452, 972), 12, fill=(34, 36, 38)); d.rounded_rectangle((74, 862, 438, 940), 8, fill=(62, 66, 70)); text(d, 256, 990, 'とりだし口', 22, fg); V.paste(im, (k * 512, 0))
V.save(os.path.join(OUT, 'vending.webp'), quality=86, method=6); print('signs ok')
