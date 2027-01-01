"""町づくり：ビル・マンション・銀行・交番・デパート・観覧車・タワー・こわれた家の がれき → assets/models8.glb
   まどの模様（cityA・cityB・cityG）と 看板（neon）は js/citytex.js が かく。UV は 1 で 8ます ぶん"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models3 import *
F = 3.2                                                       # 1階ぶんの高さ
GREY, DARK, PALE, RED_, WARM = (.62, .63, .64), (.20, .21, .23), (.90, .89, .86), (.78, .12, .10), (1, .86, .58)
def wall(m, mat, w, d, z0, nf, nb, db, tint=WHITE, x=0, y=0, h=F, faces='yYxX', uo=0):
    """四方の壁。nb・db＝まどの かず（はば・おくゆき）、nf＝階数"""
    w2, d2, z1 = w / 2, d / 2, z0 + nf * h; q = {'y': ((x - w2, y - d2), (x + w2, y - d2), nb), 'X': ((x + w2, y - d2), (x + w2, y + d2), db), 'Y': ((x + w2, y + d2), (x - w2, y + d2), nb), 'x': ((x - w2, y + d2), (x - w2, y - d2), db)}
    for i, f in enumerate(faces):
        (a, b), (c, e), n = q[f]; u0 = (uo + i * 3) / 8; m.poly(mat, [(a, b, z0), (c, e, z0), (c, e, z1), (a, b, z1)], [(u0, 0), (u0 + n / 8, 0), (u0 + n / 8, nf / 8), (u0, nf / 8)], tint)
def cell(k):                                                   # 看板の絵：4列×8だん
    c, r = k % 4, k // 4; return (c / 4 + .004, r / 8 + .004, (c + 1) / 4 - .004, (r + 1) / 8 - .004)
def sign(m, k, x, y, z, w, h, ry=0, t=.25, vert=False, back=True):
    """光る看板。ry=0 で -y むき"""
    a, b, c, d = cell(k); m.push(x, y, z, rz=ry); U = [(a, d), (c, d), (c, b), (a, b)]; U = [(a, b), (a, d), (c, d), (c, b)] if vert else U
    U = [(c, d), (a, d), (a, b), (c, b)] if False else U; m.poly('neon', [(-w / 2, -t / 2, -h / 2), (w / 2, -t / 2, -h / 2), (w / 2, -t / 2, h / 2), (-w / 2, -t / 2, h / 2)], U)
    if back: m.poly('neon', [(w / 2, t / 2, -h / 2), (-w / 2, t / 2, -h / 2), (-w / 2, t / 2, h / 2), (w / 2, t / 2, h / 2)], U)
    m.box('clean', w + .12, t * .8, h + .12, tint=(.35, .36, .38), seg=99, faces='xXzZ' if back else 'xXzZY'); m.pop()
def roof(m, w, d, z, tank=True, ac=3, x=0, y=0, seed=0):
    r = np.random.default_rng(seed); m.poly('clean', [(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)], None, (.50, .52, .52))
    for s in (-1, 1): m.box('clean', w + .1, .2, .9, x, y + s * d / 2, z + .4, tint=PALE, seg=99); m.box('clean', .2, d + .1, .9, x + s * w / 2, y, z + .4, tint=PALE, seg=99)
    m.box('clean', w * .3, d * .28, 2.6, x + w * .22, y + d * .26, z + 1.3, tint=PALE, seg=99, faces='xXyYZ')
    if tank: m.cyl('clean', 1.0, 1.9, x + w * .22, y + d * .26, z + 3.9, 12, tint=(.86, .9, .92)); [m.box('clean', .1, .1, .5, x + w * .22 + a, y + d * .26 + b, z + 2.8, tint=DARK, seg=9, faces='xXyY') for a in (-.7, .7) for b in (-.7, .7)]
    for i in range(ac): m.box('clean', 1.1, .9, 1.0, x - w * .34 + (i % 3) * 1.5, y + (-.2 + .3 * (i // 3)) * d, z + .55, tint=(.78, .8, .8), seg=99, faces='xXyYZ'); m.cyl('clean', .36, .05, x - w * .34 + (i % 3) * 1.5, y + (-.2 + .3 * (i // 3)) * d, z + 1.08, 8, tint=DARK)
def shop(m, w, d, k, tint=DARK, h=3.9, x=0, y=0, side=True):
    """1階：ガラスの店さき・ひさし・光る看板"""
    m.box('clean', w, d, h, x, y, h / 2, tint=tint, seg=99, faces='xXY'); f = y - d / 2; z = 2.75
    m.box('clean', w, .3, h - z, x, f + .15, (h + z) / 2, tint=tint, seg=99, faces='yz'); [m.box('clean', .35, .4, z, x + s * (w / 2 - .17), f + .2, z / 2, tint=tint, seg=99, faces='xXy') for s in (-1, 1)]
    m.poly('glowbox', [(x - w / 2 + .3, f + .5, .1), (x + w / 2 - .3, f + .5, .1), (x + w / 2 - .3, f + .5, z), (x - w / 2 + .3, f + .5, z)], None, (.95, .88, .74)); n = max(2, int(w / 1.7))
    for i in range(n + 1): m.box('clean', .07, .08, z, x - w / 2 + .35 + (w - .7) * i / n, f + .42, z / 2, tint=(.75, .76, .78), seg=99, faces='xXy')
    rr = np.random.default_rng(k)
    for i in range(n): c = tuple(rr.uniform(.25, .9, 3)); m.box('clean', (w - .7) / n * .6, .1, rr.uniform(.6, 1.5), x - w / 2 + .35 + (w - .7) * (i + .5) / n, f + .47, .8, tint=c, seg=99, faces='y')
    m.box('clean', w + .1, .9, .12, x, f - .4, z + .1, tint=(.8, .8, .8), seg=99); sign(m, k, x, f - .12, z + .68, w * .92, .92, back=False)
def sleeve(m, k, x, y, z, h=5.2, w=1.05): sign(m, k, x, y, z, w, h, ry=PI / 2, vert=False, t=.3)
def balcony(m, w, y, z, tint=PALE, rail=True, x=0, n=3):
    m.box('clean', w, 1.15, .18, x, y - .57, z, tint=tint, seg=99, faces='xXyzZ'); m.box('clean', w, .08, 1.0, x, y - 1.13, z + .58, tint=tint if rail else (.55, .66, .70), seg=99, faces='yYZ')
    for i in range(n + 1): m.box('clean', .1, 1.1, F - .2, x - w / 2 + w * i / n, y - .55, z + F / 2, tint=tint, seg=99, faces='xXy')
# ---------------- 小さなビル（10×9 の 敷地） ----------------
def small():
    o = []; m = Model('c_pa'); W, D = 9.6, 8.6; T = (.93, .80, .66); shop(m, W, D, 0, (.42, .30, .24)); wall(m, 'cityA', W, D, 3.9, 5, 4, 3, T); roof(m, W, D, 3.9 + 5 * F, seed=1); m.box('clean', .5, .5, 5 * F + .9, -W / 2 + .1, -D / 2 + .1, 3.9 + 2.5 * F + .4, tint=(.75, .58, .42), seg=99); sleeve(m, 16, W / 2 + .75, -D / 2 + .9, 10); o.append(m)
    m = Model('c_pb'); T = (.80, .86, .90); shop(m, W, D, 1, (.24, .27, .31)); wall(m, 'cityG', W - .1, .3, 3.9, 7, 6, 1, WHITE, 0, -D / 2 + .12); wall(m, 'cityA', W, D - .4, 3.9, 7, 4, 3, T, 0, .2, faces='YxX'); roof(m, W, D, 3.9 + 7 * F, ac=5, seed=2); [m.box('clean', .35, .5, 7 * F + 1, s * (W / 2 - .1), -D / 2 - .05, 3.9 + 3.5 * F + .5, tint=PALE, seg=99) for s in (-1, 1)]; sleeve(m, 17, -W / 2 - .75, -D / 2 + .9, 13, 6.2); o.append(m)
    m = Model('c_zk'); T = (.66, .62, .60); shop(m, W, D, 2, (.30, .12, .14)); wall(m, 'cityA', W, D, 3.9, 5, 3, 3, T, faces='YxX'); m.box('clean', W, .3, 5 * F, 0, -D / 2 + .15, 3.9 + 2.5 * F, tint=(.34, .33, .36), seg=99, faces='y')          # 雑居ビル：階ごとに 看板
    for i in range(5): sign(m, 4 + i, -.9, -D / 2 - .05, 3.9 + F * (i + .5), W * .66, 1.9, back=False); m.poly('glowbox', [(W * .30, -D / 2 - .01, 4.6 + i * F), (W * .45, -D / 2 - .01, 4.6 + i * F), (W * .45, -D / 2 - .01, 6.4 + i * F), (W * .30, -D / 2 - .01, 6.4 + i * F)], None, (.9, .75, .5))
    roof(m, W, D, 3.9 + 5 * F, False, 3, seed=3); sleeve(m, 18, W / 2 + .8, -D / 2 + .8, 8.6, 6.6, 1.2); sleeve(m, 19, W / 2 + .8, -D / 2 + .8, 15.6, 5.2, 1.2); z = 3.9 + 5 * F; sign(m, 9, 0, -D / 2 + 1, z + 3.1, W * .96, 3.6); [m.tube('clean', [(x, -D / 2 + 1, z), (x, -D / 2 + 1, z + 1.3)], .08, 4, DARK) for x in (-3.5, 0, 3.5)]; o.append(m)
    m = Model('c_ma'); T = (.95, .91, .84); wall(m, 'cityA', W, D - 1, 0, 7, 4, 2, T, 0, .5, faces='YxX'); wall(m, 'cityB', W, D - 1, 0, 7, 3, 2, WHITE, 0, .5, faces='y'); [balcony(m, W, -D / 2 + 1, i * F, (.80, .62, .48) if i % 2 else PALE) for i in range(1, 7)]      # マンション
    roof(m, W, D - 1, 7 * F, ac=2, y=.5, seed=4); m.box('clean', 3.2, 1.6, .2, 0, -D / 2 - .1, 3.0, tint=(.5, .36, .28), seg=99); o.append(m)
    m = Model('c_mb'); T = (.72, .76, .80); wall(m, 'cityA', W, D - 1, 0, 10, 4, 2, T, 0, .5, faces='YxX'); wall(m, 'cityB', W, D - 1, 0, 10, 3, 2, WHITE, 0, .5, faces='y'); [balcony(m, W * .62, -D / 2 + 1, i * F, (.84, .86, .88), False, -W * .19, 2) for i in range(1, 10)]; m.box('clean', W * .34, .5, 10 * F + 1.6, W * .33, -D / 2 + .9, 5 * F + .8, tint=(.50, .30, .24), seg=99)
    roof(m, W, D - 1, 10 * F, ac=3, y=.5, seed=5); o.append(m)
    m = Model('c_oa'); wall(m, 'cityG', W, D, 4.4, 11, 7, 6); m.box('clean', W + .2, D + .2, .5, 0, 0, 4.3, tint=PALE, seg=99); shop(m, W - .6, D - .6, 3, (.5, .52, .54), 4.1); roof(m, W, D, 4.4 + 11 * F, False, 6, seed=6); [m.box('clean', .25, .25, 11 * F + 1.5, sx * W / 2, sy * D / 2, 4.4 + 5.5 * F + .7, tint=(.78, .8, .82), seg=99) for sx in (-1, 1) for sy in (-1, 1)]; o.append(m)
    m = Model('c_ob'); T = (.88, .88, .86); shop(m, W, D, 12, (.60, .60, .60), 4.0)                                                                                  # よこじまの オフィス
    for i in range(9): z = 4 + i * F; wall(m, 'cityG', W - .3, D - .3, z + 1.1, 1, 6, 5, WHITE, h=F - 1.1); m.box('clean', W, D, 1.1, 0, 0, z + .55, tint=T, seg=99, faces='xXyYzZ')
    roof(m, W, D, 4 + 9 * F, True, 5, seed=7); sleeve(m, 20, W / 2 + .7, -D / 2 + .9, 12, 5.4); o.append(m); return o
# ---------------- 目じるしの 建物 ----------------
def bank():
    m = Model('c_bank'); S = (.80, .76, .68); m.box('clean', 14.6, 8, .5, 0, 0, .25, tint=(.62, .6, .56), seg=99); m.box('clean', 14, 7, 7.6, 0, .4, 4.2, tint=S, seg=2.6, faces='xXyYZ'); [m.cyl('clean', .42, 5.4, x, -3.6, 3.2, 14, .36, tint=(.90, .87, .80)) for x in (-5.4, -3.2, 3.2, 5.4)]; [m.box('clean', 1.1, 1.1, .3, x, -3.6, z, tint=S, seg=99) for x in (-5.4, -3.2, 3.2, 5.4) for z in (.65, 6.0)]
    m.box('clean', 14.8, 1.9, 1.2, 0, -3.3, 6.75, tint=S, seg=99); m.box('clean', 15, 8.2, .4, 0, 0, 8.0, tint=(.70, .66, .58), seg=99); sign(m, 10, 0, -4.35, 6.75, 7.4, 1.0, back=False, t=.12); m.poly('glowbox', [(-1.9, -3.15, .5), (1.9, -3.15, .5), (1.9, -3.15, 4.2), (-1.9, -3.15, 4.2)], None, (.95, .85, .62)); [m.box('chrome', .09, .12, 3.7, x, -3.2, 2.35, tint=(.85, .72, .35), seg=99) for x in (-1.9, 0, 1.9)]
    for x in (-4.3, 4.3): m.poly('glowbox', [(x - .8, -3.13, 1.4), (x + .8, -3.13, 1.4), (x + .8, -3.13, 5), (x - .8, -3.13, 5)], None, (.8, .75, .6)); [m.box('clean', .06, .08, 3.6, x - .6 + i * .4, -3.18, 3.2, tint=DARK, seg=99, faces='xXy') for i in range(4)]
    wall(m, 'cityA', 14.02, 7.02, .8, 2, 5, 2, S, 0, .4, faces='YxX'); m.cyl('gloss', .75, .2, 0, -4.3, 7.0 + 1.9, 18, tint=(.95, .78, .25), rx=PI / 2); m.box('clean', 2.0, .3, .5, 0, -4.2, 8.2, tint=S, seg=99); return [m]
def koban():
    m = Model('c_koban'); m.box('clean', 5, 4, 3.3, 0, .3, 1.65, tint=(.90, .90, .88), seg=99, faces='xXYZ'); m.box('clean', 5.6, 5, .3, 0, 0, 3.4, tint=(.25, .30, .42), seg=99); m.poly('glowbox', [(-2.3, -1.2, .1), (2.3, -1.2, .1), (2.3, -1.2, 2.5), (-2.3, -1.2, 2.5)], None, (.92, .92, .86)); m.box('clean', 5, .2, .8, 0, -1.6, 2.9, tint=(.90, .90, .88), seg=99); sign(m, 11, 0, -1.75, 2.9, 2.6, .62, back=False, t=.1)
    for x in (-2.45, -.8, .8, 2.45): m.box('clean', .09, .1, 2.5, x, -1.25, 1.25, tint=(.5, .52, .55), seg=99)
    m.box('clean', 1.5, .6, .8, -1.3, -1.05, .4, tint=(.45, .36, .28), seg=99); m.ball('glow', .22, 0, -1.9, 3.75, 10, (1, .12, .08)); return [m]
def dept():
    m = Model('c_dept'); W, D, H_ = 34, 20, 4.8 + 7 * 3.6; T = (.93, .90, .84); m.box('clean', W, D, H_ - 4.8, 0, 0, 4.8 + (H_ - 4.8) / 2, tint=T, seg=5, faces='xXyYz'); shop(m, 14, D, 13, (.34, .30, .28), 4.8, -W / 2 + 7); shop(m, 14, D, 14, (.34, .30, .28), 4.8, W / 2 - 7); m.box('clean', 6, D - 2, 4.8, 0, 1, 2.4, tint=DARK, seg=99, faces='y'); m.poly('glowbox', [(-2.8, -D / 2 + .9, .1), (2.8, -D / 2 + .9, .1), (2.8, -D / 2 + .9, 4.4), (-2.8, -D / 2 + .9, 4.4)], None, (1, .92, .74))
    m.box('clean', 9, 3.4, .35, 0, -D / 2 - 1.5, 4.9, tint=(.78, .62, .30), seg=99); wall(m, 'cityG', 9, 1.6, 5.2, 7, 6, 1, WHITE, 0, -D / 2 - .5, h=3.55); wall(m, 'cityG', 8, .2, 6.2, 1, 6, 1, WHITE, -12, -D / 2 - .05, h=3, faces='y'); wall(m, 'cityG', 8, .2, 6.2, 1, 6, 1, WHITE, 12, -D / 2 - .05, h=3, faces='y')
    sign(m, 15, 0, -D / 2 - 1.5, H_ + 3.4, 15, 4.2); [m.tube('clean', [(x, -D / 2 - 1.3, H_), (x, -D / 2 - 1.3, H_ + 1.4)], .12, 5, DARK) for x in (-6, -2, 2, 6)]; [sign(m, k, x, -D / 2 - .25, 17.5, 2.1, 13, back=False, t=.06) for k, x in ((21, -8), (22, 8), (23, -14), (21, 14))]; roof(m, W, D, H_, True, 6, seed=9)
    for s in (-1, 1): sign(m, 15, s * (W / 2 + .2), 0, H_ - 3.4, 13, 3.6, ry=s * PI / 2, back=False, t=.1); wall(m, 'cityA', .1, D - 4, 6, 6, 1, 7, T, s * (W / 2 + .02), 0, h=3.1, faces='X' if s > 0 else 'x')
    m.tube('clean', [(9, 2, H_), (10.5, 1, H_ + 17)], .04, 4, (.9, .9, .9)); m.ball('gloss', 2.6, 10.8, .8, H_ + 19.6, 18, (.92, .20, .16), sz=1.06); m.ball('gloss', 2.63, 10.8, .8, H_ + 19.6, 18, (1, .95, .85), sz=.28); return [m]   # アドバルーン
def game():
    m = Model('c_game'); W, D = 14, 9; shop(m, W, D, 24, (.16, .10, .34), 4.2); m.box('clean', W, D, 6, 0, 0, 7.2, tint=(.24, .14, .46), seg=99, faces='xXyYZ'); sign(m, 25, 0, -D / 2 - .1, 7.6, W * .9, 4.2, back=False); [m.ball('glow', .16, -W / 2 + .4 + i * (W - .8) / 15, -D / 2 - .3, 10.1, 6, [(1, .2, .5), (.2, .9, 1), (1, .9, .2)][i % 3]) for i in range(16)]; roof(m, W, D, 10.24, False, 3, seed=11)
    m.lathe('gloss', [(.55, 0), (.9, .9), (.8, 2.0), (.35, 2.5)], 14, 0, -1, 11.4, tint=(.96, .94, .9)); m.box('gloss', .3, .3, 1.0, 0, -1, 14.2, tint=RED_, seg=9); [m.box('gloss', 1.66, 1.66, .16, 0, -1, 13.3 + i * .25, tint=RED_, seg=9) for i in (0, 1)]; f = Model('c_fami'); shop(f, W, D, 26, (.86, .44, .20), 4.0); f.box('clean', W + .5, D + .5, .6, 0, 0, 4.3, tint=(.84, .30, .14), seg=99); sign(f, 27, 0, 0, 9.3, 5.6, 3.6); f.tube('clean', [(0, 0, 4.4), (0, 0, 7.6)], .2, 8, (.85, .85, .85)); return [m, f]
def arch():
    m = Model('c_arch'); [m.tube('clean', [(s * 5.4, 0, 0), (s * 5.4, 0, 5.2)], .2, 8, (.86, .30, .22)) for s in (-1, 1)]; m.tube('clean', [(5.4 * math.cos(a), 0, 5.2 + 1.5 * math.sin(a)) for a in np.linspace(0, PI, 15)], .14, 6, (.86, .30, .22)); sign(m, 28, 0, 0, 5.6, 8.4, 1.25, t=.3); [m.ball('glow', .17, 5.4 * math.cos(a), 0, 5.35 + 1.5 * math.sin(a), 6, WARM) for a in np.linspace(0, PI, 13)]
    l = Model('c_lamp'); l.tube('clean', [(0, 0, 0), (0, 0, 4.4)], [.09, .06], 6, (.18, .22, .24)); l.tube('clean', [(-.8, 0, 4.1), (-.4, 0, 4.45), (.4, 0, 4.45), (.8, 0, 4.1)], .035, 4, (.18, .22, .24)); [l.ball('glow', .2, s * .8, 0, 3.95, 8, WARM) for s in (-1, 1)]; sign(l, 29, 0, 0, 3.05, .62, 1.3, t=.05); return [m, l]
def wheel():
    b = Model('c_wheelb'); R0 = 17; [b.tube('clean', [(s * 8.5, y, 0), (0, y * .55, 20.5)], [.5, .34], 8, (.92, .93, .95)) for s in (-1, 1) for y in (-3, 3)]; b.cyl('clean', .8, 5, 0, 0, 20.5, 14, tint=(.85, .2, .25), rx=PI / 2); b.box('clean', 22, 9, .5, 0, 0, .25, tint=(.72, .72, .70), seg=99); b.box('clean', 7, 3.4, 3, 8, -4, 1.9, tint=(.95, .80, .35), seg=99); sign(b, 30, 8, -5.9, 3.1, 6, .9, back=False); w = Model('c_wheel')
    for y in (-1.3, 1.3): w.tube('glow', [(R0 * math.cos(a), y, R0 * math.sin(a)) for a in np.linspace(0, 2 * PI, 33)], .26, 5, (1, .55, .75) if y < 0 else (.5, .85, 1)); w.tube('clean', [(R0 * .55 * math.cos(a), y, R0 * .55 * math.sin(a)) for a in np.linspace(0, 2 * PI, 25)], .08, 4, (.95, .95, .97)); [w.tube('clean', [(0, y, 0), (R0 * math.cos(a), y, R0 * math.sin(a))], .11, 3, (.95, .95, .97)) for a in np.arange(16) / 16 * 2 * PI]
    [w.tube('clean', [(R0 * math.cos(a), -1.3, R0 * math.sin(a)), (R0 * math.cos(a), 1.3, R0 * math.sin(a))], .09, 4, (.9, .9, .92)) for a in np.arange(16) / 16 * 2 * PI]; g = Model('c_gond'); g.lathe('gloss', [(.0, -2.7), (.95, -2.6), (1.1, -1.9)], 10, tint=(1, 1, 1)); g.lathe('glass2', [(1.1, -1.9), (1.05, -1.0)], 10, tint=(.2, .3, .36)); g.lathe('gloss', [(1.15, -1.0), (.9, -.62), (.0, -.45)], 10, tint=(1, 1, 1)); g.tube('clean', [(0, 0, 0), (0, 0, -.5)], .07, 4, DARK); return [b, w, g]
def towers():
    o = []; m = Model('c_tm'); W = 21; T = (.90, .88, .85); wall(m, 'cityA', W, W, 5, 27, 9, 9, T); [balcony(m, 6.4, -W / 2, 5 + i * F, (.66, .76, .80), False, s * 6.6, 2) for i in range(0, 27) for s in (-1, 1)]; shop(m, W - 2, W - 2, 31, (.42, .36, .30), 4.8); m.box('clean', W + 1, W + 1, .6, 0, 0, 4.9, tint=PALE, seg=99); roof(m, W, W, 5 + 27 * F, False, 6, seed=12); wall(m, 'cityG', W * .7, W * .7, 5 + 27 * F, 2, 7, 7); m.box('clean', W * .72, W * .72, .5, 0, 0, 5 + 29 * F, tint=PALE, seg=99); [m.ball('glow', .3, s * W / 2, q * W / 2, 5 + 27 * F + 1.2, 6, (1, .1, .05)) for s in (-1, 1) for q in (-1, 1)]; o.append(m)
    m = Model('c_sa'); z = 6; shop(m, 24, 20, 31, (.30, .32, .35), 5.6)                                      # 超高層：だんだん 細く
    for w, d, n in ((26, 22, 14), (22, 18, 12), (17, 14, 8)): wall(m, 'cityG', w, d, z, n, round(w / 1.6), round(d / 1.6)); [m.box('clean', .45, .45, n * F, sx * w / 2, sy * d / 2, z + n * F / 2, tint=(.80, .82, .85), seg=99, faces='xXyY') for sx in (-1, 1) for sy in (-1, 1)]; z += n * F; m.box('clean', w + .3, d + .3, .7, 0, 0, z, tint=(.80, .82, .85), seg=99)
    m.tube('clean', [(0, 0, z), (0, 0, z + 18)], [.5, .08], 6, (.85, .85, .88)); m.ball('glow', .5, 0, 0, z + 18, 8, (1, .1, .05)); o.append(m); m = Model('c_sb'); n = 34; z0 = 6; shop(m, 20, 20, 31, (.28, .28, .32), 5.6)            # ねじれた 超高層
    for i in range(0, n, 2):
        a0, a1 = i / n * .9, (i + 2) / n * .9; r0, r1 = 15 - 4 * (i / n) ** 2, 15 - 4 * ((i + 2) / n) ** 2; q = lambda r, a, k: (r * math.cos(a + k * PI / 2 + PI / 4), r * math.sin(a + k * PI / 2 + PI / 4))
        for k in range(4): A, B, C_, E_ = q(r0, a0, k), q(r0, a0, k + 1), q(r1, a1, k + 1), q(r1, a1, k); m.poly('cityG', [(*A, z0 + i * F), (*B, z0 + i * F), (*C_, z0 + (i + 2) * F), (*E_, z0 + (i + 2) * F)], [(k * 3 / 8, i / 8), ((k * 3 + 13) / 8, i / 8), ((k * 3 + 13) / 8, (i + 2) / 8), (k * 3 / 8, (i + 2) / 8)], (.86, .95, 1))
    z = z0 + n * F; m.cyl('clean', 11, .6, 0, 0, z, 4, tint=PALE, rz=.9 + PI / 4); m.tube('glow', [(11 * math.cos(.9 + PI / 4 + k * PI / 2), 11 * math.sin(.9 + PI / 4 + k * PI / 2), z + .5) for k in range(5)], .22, 4, (.4, .9, 1)); o.append(m); return o
def tower():
    m = Model('c_tower'); R_, W_ = (.90, .26, .12), (.95, .94, .92); H_ = 128; rad = lambda z: 1.3 + 13.5 * max(0, 1 - z / 118) ** 2.1; Z = [0, 9, 18, 27, 36, 45, 54, 64, 75, 87, 100, 112]; col = lambda i: R_ if i % 4 < 2 else W_; c = [(s, t) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]                                   # 赤と白の 鉄塔
    for i, (a, b) in enumerate(zip(Z, Z[1:])):
        ra, rb = rad(a), rad(b); k = max(.16, .55 - a * .0035); [m.tube('clean', [(s * ra, t * ra, a), (s * rb, t * rb, b)], k, 5, col(i)) for s, t in c]
        for (s, t), (p, q) in zip(c, c[1:] + c[:1]): m.tube('clean', [(s * rb, t * rb, b), (p * rb, q * rb, b)], k * .55, 4, col(i)); m.tube('clean', [(s * ra, t * ra, a), (p * rb, q * rb, b)], k * .42, 3, col(i)); m.tube('clean', [(p * ra, q * ra, a), (s * rb, t * rb, b)], k * .42, 3, col(i))
    r = rad(54); m.box('clean', r * 2 + 5, r * 2 + 5, .6, 0, 0, 54, tint=W_, seg=99); wall(m, 'cityG', r * 2 + 4.4, r * 2 + 4.4, 54.3, 2, 9, 9, h=2.7); m.box('clean', r * 2 + 5, r * 2 + 5, .8, 0, 0, 60, tint=W_, seg=99); m.cyl('clean', 3.1, 3.4, 0, 0, 101, 16, tint=W_); m.cyl('glow', 3.15, .5, 0, 0, 101, 16, tint=WARM); m.tube('clean', [(0, 0, 112), (0, 0, H_)], [.5, .12], 6, W_); m.ball('glow', .5, 0, 0, H_, 8, (1, .1, .05)); shop(m, 13, 13, 31, (.5, .24, .18), 5); [m.ball('glow', .28, s * rad(z), t * rad(z), z, 5, (1, .62, .28)) for z in (9, 27, 45, 75, 87) for s, t in c]; return [m]
def rubble():
    m = Model('c_rub'); r = np.random.default_rng(4)                                                         # がれき：板・かわら・柱
    for i in range(46): a = r.uniform(0, 6.28); q = math.sqrt(r.uniform(0, 1)); x, y = math.cos(a) * q * 4.6, math.sin(a) * q * 4; L = r.uniform(.7, 3.2); k = i % 4; m.box(['wood', 'kawara', 'clean', 'boards'][k], L, r.uniform(.14, .9), r.uniform(.08, .22), x, y, .25 + (1 - q) * r.uniform(.3, 1.5), r.uniform(-.5, .5), r.uniform(-.45, .45), r.uniform(0, 3.1), tint=[(.55, .42, .32), (.5, .52, .56), (.72, .70, .66), (.48, .38, .30)][k], seg=99)
    t = Model('c_tape'); P_ = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; [t.tube('clean', [(x * .5, y * .5, 0), (x * .5, y * .5, 1.05)], .035, 5, (.95, .5, .1)) for x, y in P_]
    for (a, b), (c, d) in zip(P_, P_[1:] + P_[:1]): [t.poly('cloth', [(a * .5 + (c - a) * .5 * i / 8, b * .5 + (d - b) * .5 * i / 8, .78), (a * .5 + (c - a) * .5 * (i + 1) / 8, b * .5 + (d - b) * .5 * (i + 1) / 8, .78), (a * .5 + (c - a) * .5 * (i + 1) / 8, b * .5 + (d - b) * .5 * (i + 1) / 8, .96), (a * .5 + (c - a) * .5 * i / 8, b * .5 + (d - b) * .5 * i / 8, .96)], None, (.98, .80, .08) if i % 2 else (.08, .08, .08)) for i in range(8)]
    c = Model('crane'); O = (.95, .66, .10); c.tube('clean', [(0, 0, 0), (0, 0, 26)], .5, 4, O); [c.tube('clean', [(0, 0, 24), (x, 0, 25.5)], .28, 4, O) for x in (-7, 21)]; c.tube('clean', [(0, 0, 26), (0, 0, 31)], .2, 4, O); [c.tube('clean', [(0, 0, 31), (x, 0, 25.6)], .05, 3, DARK) for x in (-6.5, 12, 20)]; c.box('clean', 2.4, 1.6, 1.8, -6.4, 0, 24.4, tint=GREY, seg=99); c.box('clean', 1.7, 1.7, 2, 1.2, -1, 23, tint=(.95, .92, .85), seg=99); c.tube('clean', [(17, 0, 25.4), (17, 0, 13)], .04, 3, DARK); c.box('clean', 3.4, .4, .5, 17, 0, 12.8, tint=(.75, .30, .16), seg=99); return [m, t, c]
def heist():
    g = Model('mizudeppo'); g.box('gloss', .055, .30, .075, 0, -.14, .02, tint=(.20, .80, .35), seg=9); g.box('gloss', .05, .08, .14, 0, -.02, -.07, tint=(1, .55, .10), seg=9); g.lathe('gloss', [(.0, -.07), (.045, -.06), (.05, .06), (.02, .08)], 10, 0, -.1, .11, tint=(.35, .75, 1)); g.cyl('gloss', .015, .06, 0, -.31, .03, 8, tint=(1, .55, .10), rx=PI / 2)
    b = Model('kanebukuro'); b.lathe('cloth', [(.0, 0), (.20, .02), (.27, .16), (.22, .34), (.08, .43), (.13, .5), (.10, .51)], 14, tint=(.80, .70, .48), jitter=.02); [b.box('vc', w, .02, h, x, -.262, z, rx=-.12, rz=0, tint=(.45, .28, .08), seg=9) for w, h, x, z in ((.16, .025, 0, .19), (.16, .025, 0, .145), (.026, .13, 0, .13))]; [b.tube('vc', [(0, -.262, .2), (s * .075, -.25, .29)], .013, 4, (.45, .28, .08)) for s in (-1, 1)]; b.tube('vc', [(.09 * math.cos(a), .09 * math.sin(a), .43) for a in np.linspace(0, 2 * PI, 13)], .018, 5, (.6, .2, .12)); return [g, b]
G8 = dict(small=small, bank=bank, koban=koban, dept=dept, game=game, arch=arch, wheel=wheel, towers=towers, tower=tower, rubble=rubble, heist=heist)
if __name__ == '__main__':
    reset(); only = sys.argv[1:]; ms = [m for k, f in G8.items() if not only or k in only for m in f()]; NO = ('c_gond', 'c_wheel', 'crane', 'c_tape', 'mizudeppo', 'kanebukuro', 'c_tower', 'c_sb', 'c_sa', 'c_tm')
    for m in ms: m.finish(ao=0 if m.name in NO else .6, dist=2.2, ground=m.name not in ('c_wheel',)); print(m.name, sum(len(p[1]) - 2 for p in m.p))
    if not only: export(os.path.join(ROOT, 'assets', 'models8.glb')); sys.exit()
    s = bpy.context.scene; sun(3.2, (.8, .25, .5), .05); s.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .85, 1); ims = []
    for mt in bpy.data.materials:
        mt.use_nodes = True; n = mt.node_tree; b = n.nodes['Principled BSDF']; a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; n.links.new(a.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .5
        if mt.name.startswith('city') or mt.name == 'neon': t = n.nodes.new('ShaderNodeTexChecker'); u = n.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; n.links.new(u.outputs[0], t.inputs[0]); t.inputs['Scale'].default_value = 16 if mt.name != 'neon' else 32; t.inputs[1].default_value = (.3, .5, .7, 1) if mt.name != 'neon' else (.9, .3, .5, 1); n.links.new(t.outputs[0], b.inputs[0])
    obs = [bpy.data.objects[m.name] for m in ms]
    for o in obs: o.hide_render = True
    for o in obs:
        o.hide_render = False; bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; c = sum(bb, Vector()) / 8; L = max((b - c).length for b in bb); d = Vector((.55, -1, .35)).normalized(); camera(c + d * L * 4, d.to_track_quat('Z', 'Y').to_euler(), L * 2.1); ims.append((np.clip(shoot(300, 330, 12), 0, 1) * 255).astype(np.uint8)[..., :3]); o.hide_render = True
    while len(ims) % 5: ims.append(np.full_like(ims[0], 200))
    Image.fromarray(np.vstack([np.hstack(ims[i:i + 5]) for i in range(0, len(ims), 5)])).save(os.environ.get('PV', '/tmp/pv8.png'))
