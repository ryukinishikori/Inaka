"""絵日記と 図鑑の 表紙 → assets/cover_nikki.webp, cover_zukan.webp   python tools/covers.py フォントの場所
クレヨンの 絵は、短い 線を たくさん 重ねて かく"""
import sys, os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); F = sys.argv[1]; W, H = 560, 700; Q = random.Random(3)
font = lambda n, s: ImageFont.truetype(os.path.join(F, n), s)
def paper(c, n=9):
    im = Image.new('RGB', (W, H), c); noise = Image.effect_noise((W, H), n * 4).convert('L'); return Image.blend(im, Image.merge('RGB', [noise] * 3), .07)
def crayon(im, inside, col, n, L=34, w=5, ang=.9, jit=.25):
    """inside(x,y) の ところだけ、col の 線で ぬる"""
    o = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(o)
    for _ in range(n):
        x, y = Q.uniform(0, W), Q.uniform(0, H)
        if not inside(x, y): continue
        a = ang + Q.uniform(-jit, jit); l = L * Q.uniform(.4, 1); x1, y1 = x + math.cos(a) * l, y + math.sin(a) * l
        if not inside(x1, y1): x1, y1 = (x + x1) / 2, (y + y1) / 2
        k = Q.uniform(-22, 18); d.line([(x, y), (x1, y1)], fill=tuple(int(max(0, min(255, c + k))) for c in col) + (Q.randint(90, 190),), width=Q.randint(w - 2, w))
    g = Image.effect_noise(im.size, 90).point(lambda v: 255 if v > 104 else 120); a = o.getchannel('A'); from PIL import ImageChops; o.putalpha(ImageChops.multiply(a, g)); im.paste(o, (0, 0), o)
def line(im, pts, col, w=6):
    o = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(o)
    for _ in range(3): d.line([(x + Q.uniform(-1.6, 1.6), y + Q.uniform(-1.6, 1.6)) for x, y in pts], fill=col + (190,), width=w, joint='curve')
    im.paste(o, (0, 0), o)
def nikki():
    im = paper((250, 244, 226)); X0, Y0, X1, Y1 = 44, 236, W - 40, H - 54; box = lambda x, y: X0 < x < X1 and Y0 < y < Y1
    ridge = lambda x: 420 - 62 * math.sin((x - 30) / 120) - 26 * math.sin(x / 41 + 1); hill = lambda x: 500 - 14 * math.sin(x / 70)
    crayon(im, lambda x, y: box(x, y) and y < ridge(x), (120, 190, 232), 5200, 40, 7, .15); crayon(im, lambda x, y: math.hypot((x - 200) / 1.5, y - 318) < 34 or math.hypot((x - 250) / 1.3, y - 300) < 40, (252, 252, 250), 2600, 26, 9, .3)
    crayon(im, lambda x, y: math.hypot(x - 436, y - 300) < 40, (244, 96, 60), 5200, 20, 7, 1); [line(im, [(436 + math.cos(a) * 50, 300 + math.sin(a) * 50), (436 + math.cos(a) * 72, 300 + math.sin(a) * 72)], (244, 110, 60), 7) for a in [i * .7 for i in range(9)]]
    crayon(im, lambda x, y: box(x, y) and ridge(x) < y < hill(x), (74, 146, 84), 6000, 34, 7, 1.2); crayon(im, lambda x, y: box(x, y) and y > hill(x), (150, 196, 84), 7000, 34, 7, 1.5)
    for cx, cy, r in ((130, 486, 46), (226, 530, 40)):                                     # ひまわり
        line(im, [(cx, cy + r), (cx + 6, Y1 - 6)], (60, 120, 50), 10)
        for i in range(13): a = i * 2 * math.pi / 13; line(im, [(cx + math.cos(a) * r * .55, cy + math.sin(a) * r * .55), (cx + math.cos(a) * r * 1.15, cy + math.sin(a) * r * 1.15)], (250, 196, 40), 15)
        crayon(im, lambda x, y: math.hypot(x - cx, y - cy) < r * .52, (122, 74, 40), 9000, 10, 6, .6)
    bx, by = 388, 500                                                                      # ぼく（むぎわらぼうし・あみ）
    crayon(im, lambda x, y: abs(x - bx) < 30 and by + 36 < y < by + 88, (250, 250, 250), 16000, 16, 7, .3); crayon(im, lambda x, y: abs(x - bx) < 27 and by + 88 < y < by + 116, (50, 90, 170), 14000, 12, 7, .2); crayon(im, lambda x, y: math.hypot(x - bx, y - by - 8) < 26, (246, 204, 166), 14000, 12, 6, .3); crayon(im, lambda x, y: (abs(x - bx) < 46 and abs(y - by + 10) < 7) or (abs(x - bx) < 24 and by - 32 < y < by - 8), (236, 190, 96), 16000, 14, 6, .1)
    [line(im, [(bx + s * 14, by + 116), (bx + s * 16, by + 140)], (246, 204, 166), 10) for s in (-1, 1)]; line(im, [(bx - 28, by + 48), (bx - 54, by + 76)], (246, 204, 166), 9); line(im, [(bx + 28, by + 48), (bx + 52, by + 30)], (246, 204, 166), 9); line(im, [(bx + 44, by + 62), (bx + 76, by - 60)], (140, 100, 60), 6); line(im, [(bx + 82 + math.cos(a / 3) * 30, by - 92 + math.sin(a / 3) * 30) for a in range(20)], (90, 130, 170), 6)
    [line(im, [(bx + s * 9, by + 4), (bx + s * 9, by + 9)], (40, 30, 30), 5) for s in (-1, 1)]; line(im, [(bx - 8, by + 18), (bx, by + 22), (bx + 8, by + 18)], (200, 60, 50), 4)
    d = ImageDraw.Draw(im); d.rectangle([X0, Y0, X1, Y1], outline=(70, 96, 70), width=3)
    d.rounded_rectangle([44, 36, W - 40, 214], 10, fill=(255, 253, 244), outline=(61, 107, 88), width=5); d.rounded_rectangle([54, 46, W - 50, 204], 6, outline=(61, 107, 88), width=2)
    d.text((W / 2 + 2, 104), 'えにっき', font=font('KleeOne-SemiBold.ttf', 88), fill=(47, 85, 70), anchor='mm'); d.text((W / 2 + 2, 176), 'なつやすみ　　６年１組', font=font('KleeOne-SemiBold.ttf', 27), fill=(90, 110, 90), anchor='mm')
    save(im, 'cover_nikki', (61, 107, 88))
def zukan():
    im = Image.new('RGB', (W, H)); p = im.load()
    for y in range(H):
        for x in range(W): k = math.hypot((x - W * .5) / W, (y - H * .56) / H); c = (26 + 40 * (1 - k), 78 + 78 * (1 - k), 112 + 66 * (1 - k)); p[x, y] = tuple(int(v) for v in c)
    d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 196], fill=(250, 246, 232)); d.rectangle([0, 196, W, 206], fill=(230, 74, 46))
    d.text((W / 2, 56), '小学生の', font=font('ZenKakuGothicNew-Bold.ttf', 30), fill=(60, 80, 90), anchor='mm'); d.text((W / 2, 126), '生きもの図鑑', font=font('ZenKakuGothicNew-Bold.ttf', 78), fill=(22, 62, 96), anchor='mm', stroke_width=2, stroke_fill=(22, 62, 96))
    def put(k, x, y, w, a=0, sh=True):
        o = Image.open(os.path.join(ROOT, 'assets/zoo', k + '.webp')).convert('RGBA'); o = o.resize((w, round(w * o.height / o.width)), Image.LANCZOS).rotate(a, Image.BICUBIC, expand=True); al = o.getchannel('A')
        if sh: s = Image.new('RGBA', o.size, (4, 20, 32, 255)); s.putalpha(al.point(lambda v: int(v * .5))); s2 = Image.new('RGBA', (o.width + 60, o.height + 60), (0, 0, 0, 0)); s2.paste(s, (30, 30)); s2 = s2.filter(ImageFilter.GaussianBlur(9)); im.paste(s2, (x - s2.width // 2 + 8, y - s2.height // 2 + 16), s2)
        im.paste(o, (x - o.width // 2, y - o.height // 2), o)
    put('kabuto', 268, 392, 520, 12); put('ageha', 430, 282, 210, -14); put('ayu', 180, 590, 330, 6); put('tamamushi', 462, 560, 170, 30); put('oniyanma', 120, 268, 220, 18)
    d = ImageDraw.Draw(im); d.rectangle([0, H - 40, W, H], fill=(230, 74, 46)); d.text((W / 2, H - 21), '昆虫　・　魚　・　まだ だれも 見ていない いきもの', font=font('ZenKakuGothicNew-Bold.ttf', 20), fill=(255, 250, 236), anchor='mm'); save(im, 'cover_zukan', (20, 56, 84))
def save(im, n, spine):
    d = ImageDraw.Draw(im, 'RGBA'); d.rectangle([0, 0, 22, H], fill=spine + (255,)); [d.line([(22 + i, 0), (22 + i, H)], fill=(0, 0, 0, 70 - i * 6)) for i in range(11)]; [d.line([(i, 0), (i, H)], fill=(255, 255, 255, 30 - i * 3)) for i in range(9)]; d.rectangle([0, 0, W - 1, H - 1], outline=(0, 0, 0, 60), width=2)
    o = os.path.join(ROOT, 'assets', n + '.webp'); im.save(o, quality=82, method=6); print(n, os.path.getsize(o))
nikki(); zukan()
