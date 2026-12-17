# -*- coding: utf-8 -*-
"""第十二轮像素风背景生成（全部为硬边纯色像素，无渐变）：
  1) web/assets/bg_pixel_360.png    360×640 全屏像素底图（深蓝底 + 8px 点阵 + 硬边斜向光带 + 星屑）
  2) web/assets/scene_pack_360.png  360×640 抽卡场景透明叠层（像素画框/角饰/海底/水草/鱼影/卡包刻度星芒）
用法：python tools/gen_pixel_bg.py
"""
import math, random, os
from PIL import Image

W, H = 360, 640
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'web/assets')

def hexc(h):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)

# ══════════════ 1) 全屏像素底图 ══════════════
def make_base():
    BASE = hexc('#0c2c52')
    DOT = hexc('#1b4879')
    DOT_HI = hexc('#245a94')
    BAND1 = hexc('#0f335d')
    BAND2 = hexc('#0a2648')
    SPK = hexc('#2f6aa4')
    im = Image.new('RGBA', (W, H), BASE)
    px = im.load()

    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H:
            px[x, y] = c

    # 斜向硬边光带（阶梯边缘 2px 步进；整屏连续，无渐变、无截断）
    def band(x_top, width, slope, color, step=2):
        for y in range(H):
            x0 = x_top - y * slope
            # 2px 阶梯量化，形成像素锯齿边
            q = int(math.floor(x0 / step)) * step
            for x in range(q, q + width):
                if 0 <= x < W:
                    px[x, y] = color
    band(232, 62, 0.58, BAND1)
    band(318, 46, 0.58, BAND1)
    band(128, 38, 0.58, BAND2)
    band(414, 58, 0.58, BAND2)

    # 8px 点阵（错位双层：主点阵 + 稀疏亮点）
    for y in range(4, H, 8):
        for x in range(4, W, 8):
            cur = px[x, y]
            px[x, y] = DOT_HI if ((x // 8 + y // 8) % 4 == 0) else DOT
    for y in range(0, H, 24):
        for x in range(12, W, 24):
            put(x, y, DOT_HI)

    # 星屑：确定性随机散布 1px 亮点与少量 5×5 小星芒（全部纯色像素）
    rnd = random.Random(20261217)
    for _ in range(70):
        put(rnd.randrange(W), rnd.randrange(H), SPK)
    stars = [(36, 112), (118, 52), (214, 34), (298, 92), (332, 196), (50, 236),
             (148, 330), (306, 388), (96, 472), (250, 498), (30, 560), (330, 566),
             (176, 118), (268, 268), (72, 392)]
    for (sx, sy) in stars:
        put(sx, sy, SPK)
        for k in (1, 2):
            put(sx - k, sy, DOT_HI); put(sx + k, sy, DOT_HI)
            put(sx, sy - k, DOT_HI); put(sx, sy + k, DOT_HI)
        put(sx, sy, hexc('#5a9ad4'))
    im.save(os.path.join(OUT, 'bg_pixel_360.png'))
    print('saved bg_pixel_360.png')

# ══════════════ 2) 抽卡场景叠层 ══════════════
def make_scene():
    sc = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = sc.load()
    T = (0, 0, 0, 0)

    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H:
            px[x, y] = c

    def fill(x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < W and 0 <= y < H:
                    px[x, y] = c

    def round_rect(x0, y0, x1, y1, r, color=None):
        """阶梯圆角矩形（r 为偶数；每 2 行内缩 2px 的像素圆角）。color=None 表示擦除为透明。"""
        col = T if color is None else color
        ins = [max(0, r - 2 - 2 * (i // 2)) for i in range(r)]
        for i in range(r):
            a = ins[i]
            for y in (y0 + i, y1 - i):
                for x in range(x0 + a, x1 - a + 1):
                    if 0 <= x < W and 0 <= y < H:
                        px[x, y] = col
        for y in range(y0 + r, y1 - r + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < W and 0 <= y < H:
                    px[x, y] = col

    # ---- 画框：2px 亮蓝外线 + 1px 间隙 + 1px 内线（阶梯圆角，纯色无渐变） ----
    C_FRAME = hexc('#3a93dd')
    C_FRAME_IN = hexc('#1f5d97')
    C_BRACKET = hexc('#6cc0f4')
    FX0, FY0, FX1, FY1 = 8, 76, 351, 453
    round_rect(FX0, FY0, FX1, FY1, 8, C_FRAME)
    round_rect(FX0 + 2, FY0 + 2, FX1 - 2, FY1 - 2, 6, None)
    round_rect(FX0 + 3, FY0 + 3, FX1 - 3, FY1 - 3, 6, C_FRAME_IN)
    round_rect(FX0 + 4, FY0 + 4, FX1 - 4, FY1 - 4, 4, None)

    # ---- 四角像素角帽（L 形 3px 厚，贴着画框内角） ----
    def bracket(x, y, sx, sy):
        # 横臂 18px、竖臂 18px、厚 3px，拐角内侧再叠 3×3 像素块（像素角帽）
        if sx > 0 and sy > 0:   # 左上
            fill(x, y, x + 18, y + 2, C_BRACKET); fill(x, y, x + 2, y + 18, C_BRACKET)
            fill(x + 3, y + 3, x + 5, y + 5, C_BRACKET)
        elif sx < 0 and sy > 0: # 右上
            fill(x - 18, y, x, y + 2, C_BRACKET); fill(x - 2, y, x, y + 18, C_BRACKET)
            fill(x - 5, y + 3, x - 3, y + 5, C_BRACKET)
        elif sx > 0 and sy < 0: # 左下
            fill(x, y - 2, x + 18, y, C_BRACKET); fill(x, y - 18, x + 2, y, C_BRACKET)
            fill(x + 3, y - 5, x + 5, y - 3, C_BRACKET)
        else:                   # 右下
            fill(x - 18, y - 2, x, y, C_BRACKET); fill(x - 2, y - 18, x, y, C_BRACKET)
            fill(x - 5, y - 5, x - 3, y - 3, C_BRACKET)
    # ---- 海底地面：阶梯状海床（画框内底部） ----
    C_FLOOR = hexc('#0f355f')
    C_FLOOR_HI = hexc('#1c5088')
    C_PEB = hexc('#2a66a4')
    segs = [(12, 444), (34, 441), (62, 443), (96, 439), (132, 442), (170, 440),
            (206, 443), (244, 440), (282, 442), (316, 439), (347, 443)]
    xs_min, xs_max = 12, 347
    for (xa, ya), (xb, yb) in zip(segs, segs[1:]):
        for x in range(xa, xb):
            py = ya
            for y in range(py, 450):
                put(x, y, C_FLOOR)
            put(x, py, C_FLOOR_HI)
    for x in range(12, 348):
        for y in range(444, 450):
            if px[x, y] == T:
                put(x, y, C_FLOOR)
    for (ppx, ppy) in [(52, 446), (88, 447), (148, 446), (198, 447), (242, 446), (296, 446), (318, 447)]:
        put(ppx, ppy, C_PEB); put(ppx + 1, ppy, C_PEB)

    # ---- 水草剪影（左右下角各一丛；阶梯曲线叶片，纯色） ----
    C_STEM = hexc('#0f3764')
    C_LEAF = hexc('#184a7e')
    C_LEAF_HI = hexc('#2462a2')

    def blade(bx, by, height, amp, freq, phase, c_stem, c_leaf, c_hi):
        for k in range(height):
            y = by - k
            off = int(round(amp * math.sin(k * freq + phase)))
            x = bx + off
            put(x, y, c_stem); put(x + 1, y, c_stem)
            if k % 2 == 0:
                put(x - 1, y, c_leaf)   # 叶缘 1px 暗侧
            if k % 7 == 3:
                side = 1 if (int(k / 7) % 2 == 0) else -1
                for j in range(5):
                    yy = y - (j // 2)
                    put(x + side * (2 + j), yy, c_leaf)
                    if j >= 1:
                        put(x + side * (2 + j), yy - 1, c_leaf)
                put(x + side * 6, y - 2, c_hi)
            if k % 11 == 5:
                put(x, y, c_hi)

    for (bx, hgt, amp, freq, ph, d) in [
        (22, 46, 4, 0.16, 0.2, 0), (31, 62, 5, 0.14, 1.4, 1), (41, 44, 3, 0.17, 2.6, 0),
        (50, 30, 3, 0.2, 0.8, 1), (58, 22, 2, 0.22, 3.0, 0),
    ]:
        blade(bx, 448, hgt, amp, freq, ph, C_STEM, C_LEAF, C_LEAF_HI)
    for (bx, hgt, amp, freq, ph) in [
        (300, 24, 2, 0.22, 0.4), (308, 40, 4, 0.17, 1.9), (319, 60, 5, 0.14, 0.6),
        (329, 46, 4, 0.16, 2.8), (338, 32, 3, 0.2, 1.2),
    ]:
        blade(bx, 448, hgt, amp, freq, ph, C_STEM, C_LEAF, C_LEAF_HI)

    # ---- 小鱼剪影（左右两侧中层；10×5 体 + 3px 尾） ----
    C_FISH = hexc('#1a4b80')
    C_FISH2 = hexc('#154170')
    BODY = {0: range(3, 9), 1: range(1, 11), 2: range(0, 12), 3: range(0, 12), 4: range(1, 11), 5: range(3, 9)}
    TAIL = {1: (14, 15), 2: (13, 14, 15), 3: (13, 14, 15), 4: (14, 15)}
    FIN = {0: (5, 6, 7)}

    def fish(x, y, flip, col):
        def putr(dx, dy):
            xx = x + (15 - dx) if flip else x + dx
            put(xx, y + dy, col)
        for ry, cols in BODY.items():
            for dx in cols:
                putr(dx, ry)
        for ry, cols in TAIL.items():
            for dx in cols:
                putr(dx, ry)
        for ry, cols in FIN.items():
            for dx in cols:
                putr(dx, ry)

    fish(20, 244, False, C_FISH)
    fish(26, 257, True, C_FISH2)
    fish(306, 288, True, C_FISH)
    fish(310, 302, False, C_FISH2)

    # ---- 四角像素角帽（叠在场景之上；L 形 3px 厚 + 内角 3×3 块） ----
    bracket(FX0 + 10, FY0 + 10, 1, 1)
    bracket(FX1 - 10, FY0 + 10, -1, 1)
    bracket(FX0 + 10, FY1 - 10, 1, -1)
    bracket(FX1 - 10, FY1 - 10, -1, -1)

    # ---- 静态星芒（5×5 / 3×3 像素十字） ----
    C_SPK = hexc('#cfe8fb')
    C_SPK_D = hexc('#8fc8f0')

    def plus(cx, cy, r, c):
        for k in range(-r, r + 1):
            put(cx + k, cy, c); put(cx, cy + k, c)
        put(cx, cy, hexc('#ffffff'))

    for (sx, sy, r) in [(30, 106, 2), (84, 98, 1), (146, 92, 1), (252, 94, 1), (330, 120, 2),
                        (42, 288, 1), (28, 372, 2), (316, 226, 1), (332, 414, 2), (98, 430, 1),
                        (262, 432, 2), (206, 100, 1)]:
        plus(sx, sy, r, C_SPK if r == 2 else C_SPK_D)

    # ---- 卡包四周装饰：上下刻度排 + 四角星芒 ----
    C_TICK = hexc('#3f96dc')
    C_TICK_HI = hexc('#6cc0f4')
    for y0 in (125, 396):
        x = 147
        for k in range(8):
            fill(x, y0, x + 3, y0 + 3, C_TICK)
            fill(x, y0, x + 3, y0, C_TICK_HI)
            x += 4 + 5
    for (sx, sy) in [(68, 151), (292, 151), (68, 379), (292, 379)]:
        plus(sx, sy, 2, C_SPK)

    sc.save(os.path.join(OUT, 'scene_pack_360.png'))
    print('saved scene_pack_360.png')

def preview():
    bg = Image.open(os.path.join(OUT, 'bg_pixel_360.png')).convert('RGBA')
    scene = Image.open(os.path.join(OUT, 'scene_pack_360.png')).convert('RGBA')
    comp = bg.copy(); comp.alpha_composite(scene)
    comp.save(os.path.join(ROOT, 'shots/_r12-preview-bg.png'))
    print('preview saved')

if __name__ == '__main__':
    make_base()
    make_scene()
    preview()
