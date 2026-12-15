# -*- coding: utf-8 -*-
"""卡包舞台待机：精灵堆叠（sprite stacking）3D 旋转卡包图集
================================================================
思路（对应「用精灵堆叠绘制多张像素画视图，再堆叠成旋转动画」）：
  1) 把卡包拆成一摞沿厚度方向（z）叠放的**像素切片精灵**（slice sprites，104×148）：
       z=0      背封面（金框 + 海蓝竖褶 + 鱼徽 + 金标）
       z=1..11  金箔边芯（中亮边暗的金属渐变；中间 5 片顶部带由小到大的金珠截面）
       z=12     正封面（与 gacha-anim `drawPack` 同款：金框 / 竖褶 / 徽章 / 四角星芒 / 金标 / 金珠）
  2) **旋转堆叠**：24 个偏航角（0°,15°,…,345°），把每片像素绕 Y 轴旋转 + 俯视投影（pitch 13°），
     逐像素写 z-buffer 合成 3D 效果视图（240×240 美术像素，1 像素 = 1 画布像素，无 AA）。
  3) 24 张视图按 6×4 拼成图集 web/assets/pack/pack_spin.png（1440×960）+ pack_spin.json。
  4) 预览：shots/pack-spin-sheet.png（24 帧总览）、shots/pack-spin.gif（循环预览）。

运行：python tools/gen_pack_spin.py
"""
import math, os, json
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'web', 'assets', 'pack')
SHOTS = os.path.join(ROOT, 'shots')

# ── 配色（与 docs/gacha-anim/main.js 的 GOLD / SEA 一致） ──
GOLD = dict(
    deep=(0x45, 0x2a, 0x08), lo=(0x7a, 0x4f, 0x08), mid=(0xb0, 0x76, 0x00),
    hi=(0xd9, 0x9e, 0x12), hi2=(0xf3, 0xbd, 0x22), light=(0xfb, 0xdc, 0x4a), white=(0xfe, 0xf3, 0xa0),
)
SEA = {0: (0x0a, 0x2f, 0x47), 1: (0x11, 0x50, 0x6d), 2: (0x1a, 0x6f, 0x8b),
       3: (0x28, 0x92, 0xa6), 4: (0x4c, 0xb9, 0xc9), 5: (0x86, 0xdf, 0xe6)}

def mix(a, b, t):
    return tuple(int(math.floor(a[i] + (b[i] - a[i]) * t + 0.5)) for i in range(3))

def jsround(v):
    return int(math.floor(v + 0.5))


class Pix:
    """RGBA 像素画布（numpy uint8），坐标左上原点，全部整数像素。"""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)

    def rect(self, x, y, w, h, c, alpha=255):
        x0 = max(0, int(x)); y0 = max(0, int(y))
        x1 = min(self.w, int(x + w)); y1 = min(self.h, int(y + h))
        if x1 <= x0 or y1 <= y0:
            return
        self.a[y0:y1, x0:x1, 0:3] = c[:3]
        self.a[y0:y1, x0:x1, 3] = alpha


def rr_inset(r, j, h):
    """圆角矩形第 j 行的左右内缩量（与 docs/gacha-anim/main.js rrInset 同式）。"""
    r = min(r, h >> 1)
    if j < r:
        dy = r - j - 0.5
    elif j >= h - r:
        dy = j - (h - r) + 0.5
    else:
        dy = 0
    return jsround(r - math.sqrt(max(0.0, r * r - dy * dy))) if dy > 0 else 0


def rrect(p, x, y, w, h, r, c, alpha=255):
    for j in range(h):
        i = rr_inset(r, j, h)
        p.rect(x + i, y + j, w - 2 * i, 1, c, alpha)


def circle_rows(p, cx, cy, R, c, alpha=255):
    for dy in range(-R, R + 1):
        w = int(math.floor(math.sqrt(max(0, R * R - dy * dy))))
        p.rect(cx - w, cy + dy, 2 * w + 1, 1, c, alpha)


def ellipse(p, cx, cy, rx, ry, c, alpha=255):
    for dy in range(-ry, ry + 1):
        w = int(math.floor(rx * math.sqrt(max(0.0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5))
        p.rect(cx - w, cy + dy, 2 * w + 1, 1, c, alpha)


def poly_fill(p, pts, c, alpha=255):
    ys = [q[1] for q in pts]
    for y in range(math.floor(min(ys)), math.ceil(max(ys)) + 1):
        yc = y + 0.5
        xs = []
        n = len(pts)
        for i in range(n):
            a = pts[i]; b = pts[(i + 1) % n]
            if (a[1] <= yc < b[1]) or (b[1] <= yc < a[1]):
                xs.append(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            xa = jsround(xs[k]); xb = jsround(xs[k + 1])
            if xb > xa:
                p.rect(xa, y, xb - xa, 1, c, alpha)


def star4(p, cx, cy, r, c, core=None):
    for d in range(-r, r + 1):
        wd = max(0, jsround((r - abs(d)) * 0.42))
        if wd:
            p.rect(cx - wd, cy + d, 2 * wd + 1, 1, c)
            p.rect(cx + d, cy - wd, 1, 2 * wd + 1, c)
        else:
            p.rect(cx, cy + d, 1, 1, c)
            p.rect(cx + d, cy, 1, 1, c)
    p.rect(cx - 1, cy - 1, 3, 3, c)
    if core is not None:
        p.rect(cx - 1, cy - 1, 2, 2, core)
        p.rect(cx, cy - 2, 1, 1, core)
        p.rect(cx - 2, cy, 1, 1, core)


def cdia(p, cx, cy, R, cell, c):
    if R < 0:
        return
    bx = cx - (cell >> 1); by = cy - (cell >> 1)
    for dj in range(-R, R + 1):
        hw = R - abs(dj)
        p.rect(bx - hw * cell, by + dj * cell, (2 * hw + 1) * cell, cell, c)


# ── 切片尺寸：宽 104 / 高 148，卡面矩形居中（上留 6px 给金珠，下留 6px 边距） ──
SW, SH = 104, 148
OY = 6                     # 卡面矩形左上角在切片画布中的 y
SLICE_CX, SLICE_CY = 52.0, 74.0   # 卡包中心在切片画布中的坐标
THICK = 15                 # 厚度方向切片数（精灵堆叠层数）
NX, NY = 16, 16            # 留空：保留给后续加层


def draw_cover(back=False):
    """正 / 背封面像素画（1 像素 = 1 切片像素；图元与 gacha-anim drawPack 一致）。"""
    p = Pix(SW, SH)
    cx, cy = 52, OY + 68
    G, S = GOLD, SEA
    base_sea = S[1] if back else S[2]

    # 1) 金框四层 + 海蓝底
    rrect(p, cx - 52, cy - 68, 104, 136, 12, G['deep'])
    rrect(p, cx - 49, cy - 65, 98, 130, 10, G['mid'])
    rrect(p, cx - 47, cy - 63, 94, 126, 9, G['hi2'])
    rrect(p, cx - 45, cy - 61, 90, 122, 8, base_sea)

    # 2) 竖褶条纹（不透明混色，避免半透明边）
    if back:
        c_dark = mix(S[1], S[0], 0.55); c_light = mix(S[1], S[2], 0.5)
    else:
        c_dark = mix(S[2], S[1], 0.55); c_light = mix(S[2], S[3], 0.40)
    for i in range(11):
        sx = cx - 42 + i * 8
        if i % 2 == 1:
            p.rect(sx, cy - 57, 3, 114, c_dark)
        else:
            p.rect(sx, cy - 57, 2, 114, c_light)

    # 3) 内金环 + 内面
    rrect(p, cx - 39, cy - 55, 78, 110, 6, G['mid'])
    rrect(p, cx - 38, cy - 54, 76, 108, 6, G['hi'])
    rrect(p, cx - 36, cy - 52, 72, 104, 5, S[0] if back else S[1])
    rrect(p, cx - 34, cy - 50, 68, 98, 4, S[1] if back else S[2])

    # 4) 顶部烫金封边 + 正面金珠
    rrect(p, cx - 48, cy - 65, 96, 10, 5, G['lo'])
    rrect(p, cx - 46, cy - 63, 92, 6, 4, G['hi2'])
    for i in range(5):
        bx = cx - 36 + i * 18; by = cy - 68
        ellipse(p, bx, by, 4, 4, G['deep'])
        ellipse(p, bx, by - 1, 3, 3, G['hi2'])
        p.rect(bx - 1, by - 2, 2, 2, G['white'])

    # 5) 中央徽章（金环 + 深海蓝圆盘 + 金鱼）
    ey = cy - 4
    circle_rows(p, cx, ey, 25, G['deep'])
    circle_rows(p, cx, ey, 23, G['hi2'])
    circle_rows(p, cx, ey, 20, G['hi'])
    circle_rows(p, cx, ey, 17, S[1])
    poly_fill(p, [[cx + 4, ey - 6], [cx + 14, ey - 11], [cx + 14, ey + 11], [cx + 4, ey + 6]], G['hi2'])
    poly_fill(p, [[cx - 4, ey - 7], [cx + 3, ey - 7], [cx, ey - 13]], G['light'])
    ellipse(p, cx - 3, ey, 10, 6, G['light'])
    p.rect(cx - 12, ey - 2, 3, 4, G['hi2'])
    p.rect(cx - 8, ey - 2, 3, 3, S[0])
    p.rect(cx - 4, ey - 4, 5, 1, G['white'])
    p.rect(cx + 2, ey - 5, 2, 2, G['hi'])

    # 6) 四角星芒
    for sx, sy, r in ((cx - 28, cy - 38, 3), (cx + 28, cy - 38, 3), (cx - 28, cy + 32, 2), (cx + 28, cy + 32, 2)):
        star4(p, sx, sy, r, G['white'])

    # 7) 底部金标（3 颗菱形钉）
    rrect(p, cx - 22, cy + 44, 44, 16, 6, G['deep'])
    rrect(p, cx - 20, cy + 46, 40, 12, 4, G['hi2'])
    for dx in (-9, 0, 9):
        cdia(p, cx + dx, cy + 52, 1, 2, G['lo'])
    return p


def edge_color(z, D):
    """金箔厚度渐变：越靠厚度中心越亮（lo → mid → hi → mid → lo），旋转到侧面时像受光的箔边。"""
    mid = (D - 1) / 2.0
    d = abs(z - mid) / mid
    if d < 0.34:
        return GOLD['hi']
    if d < 0.68:
        return GOLD['mid']
    return GOLD['lo']


def build_slices():
    """精灵堆叠的每一层：背封面 / 边芯（中部 5 片带金珠截面）/ 正封面。"""
    D = THICK
    zc = D // 2
    back = draw_cover(True)
    front = draw_cover(False)
    slices = []
    for z in range(D):
        if z == 0:
            sp = back
        elif z == D - 1:
            sp = front
        else:
            p = Pix(SW, SH)
            cx, cy = 52, OY + 68
            rrect(p, cx - 52, cy - 68, 104, 136, 12, edge_color(z, D))
            # 金珠的 3D 截面：半径 2→3→4→3→2 逐层堆出小球
            if abs(z - zc) <= 2:
                rad = {0: 4, 1: 3, 2: 2}[abs(z - zc)]
                col = {4: GOLD['hi2'], 3: GOLD['hi'], 2: GOLD['mid']}[rad]
                for i in range(5):
                    circle_rows(p, cx - 36 + i * 18, cy - 68, rad, col)
            sp = p
        slices.append(sp.a)
    return slices


# ── 渲染：堆叠切片 → 旋转视图 ──
FRAME = 240
CX_F, CY_F = 120.0, 118.0
PITCH = math.radians(13.0)
FRAME_COUNT = 24
COLS, ROWS = 6, 4


def render_frame(slices, theta):
    D = len(slices)
    buf = np.zeros((FRAME, FRAME, 4), np.uint8)
    zbuf = np.full((FRAME, FRAME), -1e9, np.float32)
    ct, st = math.cos(theta), math.sin(theta)
    cp, sp = math.cos(PITCH), math.sin(PITCH)

    # 地面阴影（先画在底层，卡包像素随后覆盖它）
    ry = 6
    rx = 12 + 32 * abs(ct)
    scy = 191
    for dy in range(-ry, ry + 1):
        w = int(math.floor(rx * math.sqrt(max(0.0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5))
        a = int(104 - abs(dy) * 9)
        y = scy + dy
        if 0 <= y < FRAME:
            x0, x1 = max(0, 120 - w), min(FRAME, 120 + w + 1)
            buf[y, x0:x1, 0:3] = (0x05, 0x10, 0x1e)
            buf[y, x0:x1, 3] = max(a, 0)

    for z in range(D):
        arr = slices[z]
        ys, xs = np.nonzero(arr[:, :, 3] > 0)
        X = xs.astype(np.float32) - SLICE_CX
        Y = ys.astype(np.float32) - SLICE_CY
        Z = z - (D - 1) / 2.0
        Xr = X * ct + Z * st
        Zr = -X * st + Z * ct
        sx = np.rint(CX_F + Xr).astype(np.int32)
        sy = np.rint(CY_F + Y * cp + Zr * sp).astype(np.int32)
        depth = Zr * cp - Y * sp
        m = (sx >= 0) & (sx < FRAME) & (sy >= 0) & (sy < FRAME)
        sx, sy, depth = sx[m], sy[m], depth[m]
        cols = arr[ys[m], xs[m]]
        order = np.argsort(depth, kind='stable')
        sx, sy, depth, cols = sx[order], sy[order], depth[order], cols[order]
        ok = depth > zbuf[sy, sx]
        if not ok.any():
            continue
        sx, sy, depth, cols = sx[ok], sy[ok], depth[ok], cols[ok]
        buf[sy, sx, :3] = cols[:, :3]
        buf[sy, sx, 3] = 255
        zbuf[sy, sx] = depth
    return buf


def fill_holes(buf, zbuf, max_pass=2):
    """补洞：被 ≥3 个不透明邻居包围的透明像素，用最多邻居的颜色填充（防前向映射的孤立空点）。"""
    total = 0
    H, W = buf.shape[:2]
    for _ in range(max_pass):
        alpha = buf[:, :, 3] > 0
        holes = []
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if alpha[y, x]:
                    continue
                nb = []
                if alpha[y - 1, x]: nb.append(buf[y - 1, x])
                if alpha[y + 1, x]: nb.append(buf[y + 1, x])
                if alpha[y, x - 1]: nb.append(buf[y, x - 1])
                if alpha[y, x + 1]: nb.append(buf[y, x + 1])
                if len(nb) >= 3:
                    holes.append((x, y, nb))
        if not holes:
            break
        total += len(holes)
        for x, y, nb in holes:
            # 取邻居里出现最多的颜色
            from collections import Counter
            c = Counter(tuple(int(v) for v in px[:3]) for px in nb).most_common(1)[0][0]
            buf[y, x, :3] = c
            buf[y, x, 3] = 255
            zbuf[y, x] = 1e9
    return total


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(SHOTS, exist_ok=True)
    slices = build_slices()

    frames = []
    holes = 0
    for i in range(FRAME_COUNT):
        theta = 2 * math.pi * i / FRAME_COUNT
        buf = render_frame(slices, theta)
        zb = np.zeros((FRAME, FRAME), np.float32)  # 补洞只作用于空点，zbuf 仅占位
        holes += fill_holes(buf, zb)
        frames.append(buf)

    # 图集 6×4
    atlas = np.zeros((ROWS * FRAME, COLS * FRAME, 4), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, COLS)
        atlas[r * FRAME:(r + 1) * FRAME, c * FRAME:(c + 1) * FRAME] = f
    atlas_img = Image.fromarray(atlas, 'RGBA')
    atlas_path = os.path.join(OUT, 'pack_spin.png')
    atlas_img.save(atlas_path, optimize=True)
    meta = {
        'file': 'pack_spin.png', 'frame': FRAME, 'cols': COLS, 'rows': ROWS, 'count': FRAME_COUNT,
        'fps': 8, 'pitchDeg': 13, 'thickness': THICK, 'slice': [SW, SH],
        'source': 'tools/gen_pack_spin.py (sprite stacking: 15 slices x 24 yaw views)',
    }
    with open(os.path.join(OUT, 'pack_spin.json'), 'w', encoding='utf-8') as fp:
        json.dump(meta, fp, ensure_ascii=False, indent=1)

    # 预览 1：24 帧总览（深蓝底，6×4）
    bg = np.array([0x0b, 0x2a, 0x45, 255], np.uint8)
    sheet = np.tile(bg, (ROWS * FRAME, COLS * FRAME, 1))
    for i, f in enumerate(frames):
        r, c = divmod(i, COLS)
        y0, x0 = r * FRAME, c * FRAME
        sub = sheet[y0:y0 + FRAME, x0:x0 + FRAME]
        a = f[:, :, 3:4].astype(np.float32) / 255.0
        sub[:, :, :3] = (f[:, :, :3] * a + sub[:, :, :3] * (1 - a)).astype(np.uint8)
    Image.fromarray(sheet, 'RGBA').convert('RGB').save(os.path.join(SHOTS, 'pack-spin-sheet.png'))

    # 预览 2：GIF（24 帧循环，8fps，深蓝底）
    gif_frames = []
    for i, f in enumerate(frames):
        fr = np.tile(bg, (FRAME, FRAME, 1))
        a = f[:, :, 3:4].astype(np.float32) / 255.0
        fr[:, :, :3] = (f[:, :, :3] * a + fr[:, :, :3] * (1 - a)).astype(np.uint8)
        gif_frames.append(Image.fromarray(fr, 'RGBA').convert('RGB'))
    gif_frames[0].save(os.path.join(SHOTS, 'pack-spin.gif'), save_all=True, append_images=gif_frames[1:],
                       duration=[125] * FRAME_COUNT, loop=0, optimize=True)

    # 自检输出
    opaque = [(f[:, :, 3] > 0).sum() for f in frames]
    print(json.dumps({
        'atlas': atlas_path, 'size': [COLS * FRAME, ROWS * FRAME], 'frames': FRAME_COUNT,
        'holes_filled': int(holes), 'opaque_px_min_max': [int(min(opaque)), int(max(opaque))],
        'png_bytes': os.path.getsize(atlas_path),
    }, ensure_ascii=False))


if __name__ == '__main__':
    main()
