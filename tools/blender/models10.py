"""ぼくの実家（昭和の 二階建て・瓦屋根・縁側・げんかん・物干し） → assets/models10.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models4 import *
DKW, CRM = (.74, .57, .44), (1, .98, .92)

def lattice(m, x, z, w, h, y, n=9, c=DKW):
    """木の 格子"""
    for i in range(n): m.box('wood', .045, .05, h, x - w / 2 + w * (i + .5) / n, y, z + h / 2, tint=c, faces='xXy', seg=9)
    for v in (.04, .5, .96): m.box('wood', w, .06, .05, x, y, z + h * v, tint=c, faces='yzZ', seg=9)
def futon(m, x, y, z, w, c):
    """手すりに かけて ほして ある ふとん"""
    n = 6
    for i in range(n):
        a = x - w / 2 + w * i / n; b = a + w / n; q = .018 * math.sin(i * 2.1)
        m.poly('vc', [(a, y - .09 + q, z - .75), (b, y - .09 + q, z - .75), (b, y - .07, z), (a, y - .07, z)], None, c); m.poly('vc', [(a, y - .07, z), (b, y - .07, z), (b, y + .07, z + .02), (a, y + .07, z + .02)], None, c)
        m.poly('vc', [(b, y + .07, z + .02), (a, y + .07, z + .02), (a, y + .1, z - .5), (b, y + .1, z - .5)][::-1], None, c)
    for v in (.2, .5): m.box('vc', w, .012, .05, x, y - .095, z - v, tint=(.86, .34, .32), seg=9, faces='y')
def sudare(m, x, y, z, w, h):
    """すだれ：上から 半分 おろす"""
    n = int(h / .045)
    for i in range(n): m.box('wood', w, .012, .026, x, y, z - i * .045, tint=(.92, .80, .55), seg=9, faces='yY')
    for u in (-.36, 0, .36): m.box('vc', .02, .016, h, x + u * w, y - .004, z - h / 2, tint=(.45, .30, .18), seg=9, faces='yY')
def shirt(m, x, y, z, c, s=1.0):
    """ほして ある シャツ"""
    for sgn in (1, -1):
        q = [(x - .2 * s, y, z - .55 * s), (x + .2 * s, y, z - .55 * s), (x + .2 * s, y, z - .2 * s), (x + .36 * s, y, z - .26 * s), (x + .36 * s, y, z - .08 * s), (x + .12 * s, y, z), (x - .12 * s, y, z), (x - .36 * s, y, z - .08 * s), (x - .36 * s, y, z - .26 * s), (x - .2 * s, y, z - .2 * s)]
        for tri in ((0, 1, 2, 9), (9, 2, 5, 6), (2, 3, 4, 5), (9, 6, 7, 8)): p = [q[i] for i in tri]; m.poly('cloth', p if sgn > 0 else p[::-1], None, c)

def jikka():
    """幅 11・奥行 9（のき 先まで）。げんかんは 中心から 右へ 1、縁側は 左"""
    m = Model('jikka'); w, d, z0, h = 10.4, 6.6, .46, 2.68; y0 = -d / 2; oy = .5; dk = DKW
    m.push(0, oy, 0)
    m.box('concrete', w + .3, d + .3, .42, 0, 0, .2, seg=3); frame_walls(m, w, d, z0, h, False, CRM)
    # ---- 正面：左から 縁側・げんかん・台所
    ex, ew = -2.65, 4.9
    m.quad('plaster', (-w / 2, y0, z0 + 2.02), (w / 2, y0, z0 + 2.02), (w / 2, y0, z0 + h), (-w / 2, y0, z0 + h), CRM)
    for i in range(4): glassdoor(m, ex + (i - 1.5) * ew / 4, z0 + .03, ew / 4 - .02, 1.95, y0 - (.06 if i % 2 else .01))
    # 1まい あけて、中の しょうじと あかりが 見える
    m.quad('shoji', (ex - ew / 2, y0 + .28, z0), (ex + ew / 2, y0 + .28, z0), (ex + ew / 2, y0 + .28, z0 + 1.95), (ex - ew / 2, y0 + .28, z0 + 1.95), (1, .95, .82), 1.2)
    m.quad('boards', (.0, y0 - .005, .2), (.42, y0 - .005, .2), (.42, y0 - .005, z0 + 2.02), (.0, y0 - .005, z0 + 2.02), (.58, .46, .37)).quad('boards', (2.02, y0 - .005, .2), (w / 2, y0 - .005, .2), (w / 2, y0 - .005, z0 + 1.0), (2.02, y0 - .005, z0 + 1.0), (.58, .46, .37)).quad('plaster', (2.02, y0 - .005, z0 + 1.0), (w / 2, y0 - .005, z0 + 1.0), (w / 2, y0 - .005, z0 + 2.02), (2.02, y0 - .005, z0 + 2.02), CRM)
    win(m, 3.65, z0 + 1.02, 1.9, .95, y0 - .02, 2, (.62, .5, .4)); lattice(m, 3.65, z0 + .98, 2.0, 1.03, y0 - .15, 13)
    for x in (-w / 2, ex + ew / 2 + .02, .42, 2.02, w / 2): m.box('wood', .15, .15, h + .34, x, y0 - .01, h / 2 + .3, tint=dk, faces='xXy', seg=9)
    m.box('wood', w, .1, .14, 0, y0 - .03, z0 + 2.05, tint=dk, faces='yzZ')
    engawa(m, ex, y0 - .04, ew, 1.1)
    # 縁側の 上：ざぶとん・切った すいか・ぶたの かとり線香・すだれ・風鈴
    for i, c in enumerate(((.20, .30, .52), (.62, .22, .24))): m.box('vc', .5, .5, .07, ex + .1 + i * .68, y0 - .55, z0 + .09, tint=c, seg=9, k=.02)
    m.cyl('gloss', .26, .03, ex - 1.3, y0 - .55, z0 + .05, 16, tint=(.94, .94, .92))
    for i in range(4): m.push(ex - 1.44 + i * .1, y0 - .55, z0 + .07, .25, 0, .1); m.poly('vc', [(0, -.13, 0), (0, .13, 0), (0, 0, .19)], None, (.90, .22, .20)); m.poly('vc', [(0, .13, 0), (0, -.13, 0), (0, 0, .19)], None, (.90, .22, .20)); m.box('vc', .03, .28, .035, 0, 0, -.01, tint=(.16, .46, .20), seg=9); m.pop()
    m.ball('vc', .13, ex + 1.9, y0 - .6, z0 + .15, 10, (.93, .90, .86), sx=1.25); m.cyl('vc', .07, .06, ex + 1.72, y0 - .6, z0 + .16, 10, tint=(.35, .28, .25), ry=PI / 2); [m.ball('vc', .035, ex + 1.8, y0 - .6 + s * .09, z0 + .27, 6, (.90, .86, .82)) for s in (-1, 1)]
    sudare(m, ex - ew / 4, y0 - 1.12, 2.66, ew / 2 - .1, 1.15); sudare(m, ex + ew / 4, y0 - 1.12, 2.66, ew / 2 - .1, .62); furin(m, ex + ew / 2 - .25, y0 - 1.25, 2.58)
    for i in range(3): m.box('wood', .12, .12, 2.5, ex + (i / 2 - .5) * ew, y0 - 1.12, 1.52, tint=dk, faces='xXyY', seg=9)
    m.box('wood', ew + .3, .13, .17, ex, y0 - 1.12, 2.72, tint=dk, seg=9)
    # ---- げんかん：切妻の ひさし・ガラスの 引き戸・表札・ポスト・かさ立て
    gx = 1.22; m.box('stone', 2.0, 1.5, .16, gx, y0 - .75, .08, tint=(.86, .85, .82), seg=1); m.box('stone', 1.7, .4, .3, gx, y0 - .2, .15, tint=(.80, .79, .76), seg=9)
    for s in (-1, 1): glassdoor(m, gx + s * .39, .3, .78, 2.1, y0 - (.08 if s > 0 else .03)); m.box('wood', .15, .15, 2.5, gx + s * .95, y0 - 1.45, 1.3, tint=dk, faces='xXyY', seg=9).lathe('stone', [(.17, 0), (.15, .1), (0, .11)], 8, gx + s * .95, y0 - 1.45, .0)
    m.quad('glass', (gx - .78, y0 + .02, 2.42), (gx + .78, y0 + .02, 2.42), (gx + .78, y0 + .02, 2.78), (gx - .78, y0 + .02, 2.78), (.85, .78, .55), 9)
    m.push(gx, y0 - .78, 0, 0, 0, PI / 2); tiled_gable(m, 2.0, 2.9, 2.62, .78, th=.1, curve=.04); m.pop()
    m.poly('boards', [(gx - 1.2, y0 - 1.62, 2.58), (gx + 1.2, y0 - 1.62, 2.58), (gx, y0 - 1.62, 3.22)], None, (.62, .5, .4)); m.box('wood', 2.3, .12, .17, gx, y0 - 1.52, 2.55, tint=dk, seg=9)
    m.ball('glowbox', .11, gx, y0 - 1.0, 2.38, 10, (1, .93, .74)); m.cyl('vc', .05, .12, gx, y0 - 1.0, 2.52, 8, tint=(.2, .2, .2))
    m.box('wood', .16, .04, .42, gx + 1.02, y0 - .06, 1.75, tint=(.86, .74, .56), seg=9, k=.02); m.box('gloss', .3, .17, .36, gx - 1.0, y0 - .12, 1.32, tint=(.80, .14, .10), seg=9, k=.02).box('vc', .2, .01, .03, gx - 1.0, y0 - .21, 1.42, tint=(.1, .1, .1), seg=9)
    m.cyl('vc', .15, .5, gx + .68, y0 - .55, .42, 10, tint=(.24, .34, .46)); [m.tube('vc', [(gx + .62 + i * .1, y0 - .55, .3), (gx + .6 + i * .13, y0 - .58 + i * .03, 1.05)], .022, 5, c) for i, c in enumerate(((.15, .2, .4), (.8, .25, .2)))]
    # ---- 下屋の 瓦 → 二階
    skirt(m, w + 2.3, d + 2.3, w - 2.2, d - 1.0, 2.98, 3.95); W2, D2 = w - 2.0, d - .8; m.push(-.35, 0, 3.55); frame_walls(m, W2, D2, 0, 2.62, True, CRM); yy = -D2 / 2
    for x in (-2.55, -.6): glassdoor(m, x - .02, .82, 1.85, 1.42, yy - .06)
    win(m, 2.45, 1.02, 1.5, 1.05, yy - .06, 2, (.62, .5, .4))
    # 二階の てすりと、ほして ある ふとん
    m.box('wood', 5.0, .8, .07, -1.6, yy - .42, .42, tint=(.62, .5, .4), seg=2); [m.box('wood', .045, .045, .68, -4.05 + i * .233, yy - .78, .78, tint=dk, faces='xXy', seg=9) for i in range(22)]; m.box('wood', 5.1, .08, .08, -1.6, yy - .78, 1.14, tint=dk, seg=9); [m.box('wood', .07, .75, .07, -1.6 + s * 2.5, yy - .42, 1.14, tint=dk, seg=9) for s in (-1, 1)]
    futon(m, -3.0, yy - .78, 1.2, 1.35, (.95, .95, .97)); futon(m, -1.45, yy - .78, 1.2, 1.2, (.70, .80, .93))
    m.tube('chrome', [(-.55, yy - .62, 2.02), (.75, yy - .62, 2.02)], .018, 6, (.75, .77, .78)); [m.box('wood', .05, .05, 1.5, x, yy - .62, 1.25, tint=dk, seg=9) for x in (-.6, .82)]
    shirt(m, -.28, yy - .62, 2.0, (.93, .93, .95), .9); shirt(m, .42, yy - .62, 2.0, (.95, .80, .35), .8); m.pop()
    m.push(-.35, 0, 0); tiled_gable(m, W2 + 1.5, D2 + 2.1, 6.05, 2.0)
    for e in (-1, 1): gx2, gd, gz, rs = W2 / 2, D2, 6.1, 1.5; q = [(e * gx2, -gd / 2, gz), (e * gx2, gd / 2, gz), (e * gx2, 0, gz + rs)]; m.poly('plaster', q if e > 0 else [q[1], q[0], q[2]], None, CRM); m.box('wood', .08, gd, .14, e * (gx2 + .02), 0, gz + .05, tint=dk, seg=9).box('wood', .1, .16, rs, e * (gx2 + .02), 0, gz + rs / 2, tint=dk, seg=9)
    # テレビの アンテナ
    m.tube('chrome', [(2.6, .1, 7.6), (2.6, .1, 9.9)], .025, 6, (.72, .73, .75)); m.tube('chrome', [(2.0, .1, 9.7), (3.3, .1, 9.7)], .016, 5, (.72, .73, .75)); [m.tube('chrome', [(2.05 + i * .2, -.35 + i * .02, 9.7), (2.05 + i * .2, .55 - i * .02, 9.7)], .01, 4, (.72, .73, .75)) for i in range(7)]; [m.tube('vc', [(2.6, .1, 8.9), (2.6 + a, .1 + b, 7.55 - abs(b) * .5)], .006, 3, (.6, .6, .6)) for a, b in ((-1.1, .6), (1.1, .6), (0, -1.1))]; m.pop()
    # 雨どい・室外機・ガスボンベ・メーター
    for s in (-1, 1): m.tube('vc', [(s * (w / 2 + .06), y0 - .1, .1), (s * (w / 2 + .06), y0 - .1, 2.9)], .035, 6, (.42, .30, .24))
    face(m, w / 2, .6, PI / 2); ac(m, 0, -.25, .1); win(m, -1.9, 1.35, 1.1, .8); m.pop(); [m.cyl('gloss', .17, 1.1, w / 2 + .32, 2.2 + i * .42, .62, 12, tint=(.70, .72, .73)) for i in range(2)]; face(m, -w / 2, .8, -PI / 2); win(m, 0, 1.2, 1.5, 1.1); m.pop(); face(m, 0, d / 2, PI); win(m, 2.4, 1.2, 1.5, 1.0); win(m, -2.2, 1.4, .9, .7); m.pop()
    m.pop(); return m
def gate():
    """うちの 門：ひくい 板べいと 石の 門柱（入口を あけて 左右に）"""
    m = Model('jikka_gate')
    for s in (-1, 1):
        m.box('stone', .42, .42, 1.45, s * 1.35, 0, .72, tint=(.82, .80, .76), seg=.8).box('stone', .54, .54, .12, s * 1.35, 0, 1.5, tint=(.70, .69, .66), seg=9)
        L = 4.1; cx = s * (1.6 + L / 2); m.box('concrete', L, .2, .35, cx, 0, .17, seg=2); m.quad('boards', (cx - L / 2, -.05, .35), (cx + L / 2, -.05, .35), (cx + L / 2, -.05, 1.15), (cx - L / 2, -.05, 1.15), (.56, .44, .35)).quad('boards', (cx + L / 2, .05, .35), (cx - L / 2, .05, .35), (cx - L / 2, .05, 1.15), (cx + L / 2, .05, 1.15), (.56, .44, .35))
        for i in range(4): m.box('wood', .11, .15, 1.0, cx - L / 2 + .06 + (L - .12) * i / 3, 0, .7, tint=DKW, seg=9, faces='xXyY')
        m.box('kawara', L + .1, .42, .08, cx, 0, 1.2, tint=(.9, .92, .95), seg=2)
    m.box('wood', .17, .03, .5, 1.35, -.225, .98, tint=(.90, .80, .62), seg=9, k=.02); return m
def garden():
    """にわの 小物：手おしポンプ よこの たらい・植木ばち・三輪車"""
    m = Model('jikka_niwa')
    for i, (x, y, r, c) in enumerate(((0, 0, .2, (.70, .36, .24)), (.52, .1, .16, (.34, .42, .52)), (-.46, .12, .17, (.72, .40, .28)))):
        m.lathe('gloss', [(r * .7, 0), (r, r * 1.5), (r * 1.06, r * 1.5), (r * .95, r * 1.35), (0, r * 1.35)], 12, x, y, 0, tint=c)
        for k in range(9): a = k * .7 + i; m.tube('vc', [(x, y, r * 1.3), (x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, r * 1.3 + .22), (x + math.cos(a) * r * 1.2, y + math.sin(a) * r * 1.2, r * 1.3 + .26 + .05 * (k % 3))], [.012, .02, .004], 4, (.25, .46 + .04 * (k % 3), .18))
        for k in range(4): a = k * 1.57 + i; m.ball('vc', .055, x + math.cos(a) * r * .8, y + math.sin(a) * r * .8, r * 1.3 + .33, 6, ((.95, .35, .45), (.98, .80, .25), (.85, .45, .85))[i])
    return m
def jikkas(): return [jikka(), gate(), garden()]
if __name__ == '__main__': build(dict(jikkas=jikkas), 'models10.glb', ('jikka_niwa',))
