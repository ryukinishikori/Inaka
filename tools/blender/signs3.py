"""3枚目の看板（学校・スーパー・役場・駅・コンビニ・車屋・店の棚・黒板など）。名前はすべて架空"""
import os, sys, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import signs as S
from signs import panel, text, vtext, aged
from PIL import Image, ImageDraw
A = Image.new('RGB', (1024, 1024), (225, 222, 212)); UV = {}; Q = random.Random(7)
def put(name, im, x, y, w, h): A.paste(im.resize((w, h), 1), (x, y)); UV[name] = (x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024)
W3 = (255, 255, 255)
im, d = panel(1024, 192, (214, 34, 30)); text(d, 512, 96, 'スーパーひなた', 130, W3, 7); put('super', im, 0, 0, 512, 96)
im, d = panel(1024, 192, (250, 250, 248)); d.rectangle((0, 0, 1024, 40), fill=(232, 88, 26)); d.rectangle((0, 152, 1024, 192), fill=(30, 130, 80)); text(d, 512, 98, 'ヒナタマート', 100, (200, 50, 20), 6); put('conb', im, 512, 0, 512, 96)
im, d = panel(1024, 192, (236, 232, 220)); text(d, 512, 96, '日向町立 日向小学校', 96, (40, 38, 34), 3); put('school', im, 0, 96, 384, 72)
im, d = panel(1024, 192, (222, 218, 208)); text(d, 512, 96, '日 向 町 役 場', 120, (44, 42, 40), 4); put('hall', im, 384, 96, 384, 72)
im, d = panel(512, 192, (250, 250, 250)); d.rectangle((0, 130, 512, 160), fill=(30, 110, 60)); text(d, 256, 60, 'ひ な た', 84, (20, 20, 20), 4); text(d, 90, 176, 'さとやま', 24, (20, 20, 20), 1); text(d, 420, 176, 'かわべ', 24, (20, 20, 20), 1); put('ekimei', im, 768, 96, 256, 96)
im, d = panel(512, 160, (30, 84, 168)); text(d, 256, 80, '日 向 駅', 110, W3, 5); put('eki', im, 0, 168, 256, 80)
im, d = panel(1024, 192, (24, 92, 190)); text(d, 512, 96, 'ヒナタ モータース', 118, W3, 6); put('cars', im, 256, 168, 448, 84)
im, d = panel(512, 160, (250, 214, 50)); text(d, 256, 80, '新車・中古車', 78, (190, 24, 24), 4); put('cars2', im, 704, 192, 192, 60)
im, d = panel(256, 256, (200, 30, 30)); text(d, 128, 76, 'とまれ', 56, W3, 3); put('tomare', im, 896, 192, 64, 64)
im, d = panel(256, 256, (30, 90, 190)); text(d, 128, 132, 'P', 210, W3, 8); put('p', im, 960, 192, 64, 64)
# 店の棚：いろいろな袋と箱
def shelf(seed, pal, n=(14, 20)):
    Q.seed(seed); im, d = panel(1024, 256, (54, 52, 50)); x = 4
    while x < 1020:
        w = Q.randint(*n) * 3; h = Q.randint(150, 226); c = Q.choice(pal); k = Q.randint(1, 4)
        for i in range(k):
            a = x + i * (w + 2); d.rectangle((a, 250 - h, a + w, 250), fill=c); d.rectangle((a + 3, 250 - h * .72, a + w - 3, 250 - h * .44), fill=Q.choice([(250, 248, 238), (252, 220, 70), (240, 70, 50)])); d.rectangle((a + 5, 250 - h * .3, a + w - 5, 250 - h * .22), fill=(255, 255, 255)); d.line((a, 250 - h, a, 250), fill=tuple(int(v * .6) for v in c), width=2)
        x += k * (w + 2) + 3
    return im
P1 = [(226, 60, 44), (240, 180, 40), (60, 140, 70), (40, 90, 170), (230, 120, 40), (250, 240, 220), (120, 60, 120), (200, 40, 90)]
put('shelf1', shelf(1, P1), 0, 256, 512, 128); put('shelf2', shelf(5, [(90, 170, 220), (240, 240, 240), (60, 120, 60), (230, 90, 60), (250, 210, 80), (120, 80, 50)], (8, 12)), 512, 256, 512, 128)
Q.seed(3); im, d = panel(1024, 256, (210, 216, 214))                        # 青果・冷蔵
for i in range(8):
    c = [(80, 150, 50), (210, 50, 40), (240, 150, 40), (110, 60, 130), (230, 210, 80), (60, 120, 50), (230, 110, 90), (190, 210, 120)][i]
    d.rectangle((i * 128 + 2, 30, i * 128 + 125, 250), fill=(60, 110, 70))
    for k in range(70): x, y = i * 128 + Q.randint(14, 112), Q.randint(44, 238); r = Q.randint(11, 17); v = Q.uniform(.75, 1.15); d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(min(255, int(q * v)) for q in c)); d.ellipse((x - r * .5, y - r * .6, x, y - r * .1), fill=tuple(min(255, int(q * v * 1.25)) for q in c))
put('fruit', im, 0, 384, 512, 128)
Q.seed(9); im, d = panel(1024, 256, (70, 52, 38)); x = 4                                # 本
while x < 1020: w = Q.randint(12, 34); h = Q.randint(160, 232); c = tuple(Q.randint(40, 200) for _ in range(3)); d.rectangle((x, 250 - h, x + w, 250), fill=c); d.rectangle((x + 3, 250 - h * .8, x + w - 3, 250 - h * .5), fill=(236, 228, 208)); x += w + 1
put('books', im, 512, 384, 512, 128)
im, d = panel(1024, 400, (38, 78, 58)); [d.line((Q.randint(0, 1000), Q.randint(0, 400), Q.randint(0, 1000), Q.randint(0, 400)), fill=(48, 88, 68), width=14) for _ in range(20)]; text(d, 820, 60, '八月のもくひょう', 50, (236, 236, 220), 1); text(d, 480, 190, '全員、無事に登校する', 84, (240, 240, 226), 2); text(d, 250, 330, '日直　ぼく', 54, (246, 200, 190), 1); put('kokuban', im, 0, 512, 512, 200)
im, d = panel(512, 320, (20, 60, 110)); d.rectangle((0, 200, 512, 320), fill=(40, 110, 60)); d.ellipse((370, 30, 470, 130), fill=(255, 190, 60)); d.rectangle((0, 250, 512, 320), fill=(20, 30, 60)); text(d, 256, 284, '午後は 巨人が 来るでしょう', 38, W3, 1); text(d, 150, 90, 'お天気', 70, W3, 3); put('tv', im, 512, 512, 256, 160)
im, d = panel(512, 320, (250, 248, 240)); text(d, 256, 46, '時 刻 表', 54, (30, 60, 130), 3); [(text(d, 70, 104 + i * 42, f'{6 + i * 3}', 36, (20, 20, 20), 1), text(d, 250, 104 + i * 42, ['12  47', '20', '20', '20  55', '31'][i], 36, (40, 40, 40), 1)) for i in range(5)]; put('jikoku', im, 768, 512, 128, 160)
im, d = panel(320, 400, (252, 246, 224)); d.rectangle((8, 8, 311, 391), outline=(200, 60, 40), width=8); text(d, 160, 70, '夏まつり', 66, (210, 50, 40), 4); d.ellipse((90, 120, 230, 260), fill=(240, 90, 60)); text(d, 160, 310, '8月 20日', 50, (40, 60, 120), 2); put('poster', im, 896, 512, 128, 160)
im, d = panel(512, 128, (250, 250, 250)); text(d, 256, 64, '総合まどぐち', 76, (30, 70, 140), 3); put('mado', im, 512, 672, 256, 56)
im, d = panel(512, 128, (200, 40, 34)); text(d, 256, 64, 'お会計', 86, W3, 4); put('reji', im, 768, 672, 128, 56)
im, d = panel(512, 128, (60, 44, 30)); text(d, 256, 64, '日向自動車', 86, (250, 230, 180), 3); put('small', im, 896, 672, 128, 56)
im, d = panel(1024, 256, (246, 244, 236)); [d.rectangle((i * 64, 0, i * 64 + 32, 256), fill=(206, 46, 40)) for i in range(16)]; put('stripe', im, 0, 712, 256, 64)
im, d = panel(512, 512, (34, 42, 74)); [(d.rectangle((6 + i * 84, 6 + j * 126, 84 + i * 84, 124 + j * 126), fill=(26, 40, 92)), [d.line((6 + i * 84 + q * 20, 6 + j * 126, 6 + i * 84 + q * 20, 124 + j * 126), fill=(90, 110, 160), width=1) for q in range(4)]) for i in range(6) for j in range(4)]; put('solar', im, 0, 776, 192, 192)
im, d = panel(512, 512, (196, 160, 104)); [d.rectangle((0, y * 64, 512, y * 64 + 62), fill=tuple(int(v * Q.uniform(.92, 1.06)) for v in (200, 162, 104))) for y in range(8)]; [d.line((Q.randint(0, 512), y * 64, 0, y * 64), fill=(150, 110, 66), width=2) for y in range(8)]; put('floor', im, 192, 776, 192, 192)
im, d = panel(512, 512, (160, 158, 104)); [d.line((0, y, 512, y), fill=(148, 148, 94) if y % 8 else (176, 172, 116), width=2) for y in range(0, 512, 4)]; d.rectangle((0, 0, 512, 22), fill=(48, 66, 44)); d.rectangle((0, 490, 512, 512), fill=(48, 66, 44)); put('tatami', im, 384, 776, 192, 192)
im, d = panel(256, 512, (236, 230, 214)); text(d, 128, 110, '一級河川', 46, (40, 40, 40), 1); vtext(d, 128, 300, '日向川', 80, (30, 60, 120), 2) if 'vtext' in dir(S) else None; put('kawa', im, 576, 776, 96, 192)
im, d = panel(512, 512, (250, 250, 246)); d.ellipse((60, 60, 452, 452), fill=W3, outline=(40, 40, 40), width=16); d.line((256, 256, 256, 120), fill=(20, 20, 20), width=18); d.line((256, 256, 350, 300), fill=(20, 20, 20), width=24); [d.ellipse((256 + 165 * __import__('math').cos(i * .5236) - 9, 256 + 165 * __import__('math').sin(i * .5236) - 9, 256 + 165 * __import__('math').cos(i * .5236) + 9, 256 + 165 * __import__('math').sin(i * .5236) + 9), fill=(20, 20, 20)) for i in range(12)]; put('clock', im, 672, 776, 128, 128)
im, d = panel(512, 128, (250, 250, 250)); text(d, 256, 64, '定期便 ひなた運送', 54, (30, 80, 170), 2); put('truck', im, 800, 776, 224, 56)
im, d = panel(512, 256, (252, 240, 200)); text(d, 256, 70, '本日 1000円', 74, (200, 30, 30), 4); text(d, 256, 180, 'タイムセール', 70, (200, 30, 30), 4); put('sale', im, 800, 832, 160, 72)
im, d = panel(512, 128, (40, 120, 60)); text(d, 256, 64, '改札口', 90, W3, 4); put('kaisatsu', im, 672, 904, 160, 48)
im, d = panel(256, 256, W3); d.rectangle((0, 0, 256, 256), fill=(228, 232, 234)); [d.rectangle((i * 64, 0, i * 64 + 61, 125), fill=(244, 246, 246)) for i in range(4)]; [d.rectangle((i * 64, 128, i * 64 + 61, 253), fill=(244, 246, 246)) for i in range(4)]; put('tile', im, 832, 904, 96, 96)
im, d = panel(512, 256, (252, 252, 252)); d.rectangle((0, 0, 512, 60), fill=(40, 100, 180)); text(d, 256, 30, '町営バス・広報ひなた', 36, W3, 1); [d.rectangle((20, 80 + i * 34, 490, 96 + i * 34), fill=(190, 190, 190)) for i in range(5)]; put('keiji', im, 928, 904, 96, 96)
for i, (k, t, c) in enumerate((('a_yasai', 'やさい', (46, 128, 62)), ('a_kashi', 'おかし', (222, 140, 20)), ('a_nomi', 'のみもの', (36, 104, 178)), ('a_men', 'カップめん', (206, 48, 36)))):   # 売り場の つり看板
    im, d = panel(600, 150, c); text(d, 300, 75, t, 96, W3, 4); put(k, im, 4 + i * 206, 972, 200, 50)
if __name__ == '__main__': A.save(os.path.join(S.OUT, 'sign3.webp'), quality=86, method=6); A.save('/tmp/claude-0/s/717260448240/scratchpad/sign3.png'); print(sorted(UV))
