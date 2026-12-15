# -*- coding: utf-8 -*-
"""卡包舞台待机：精灵堆叠（sprite stacking）3D 旋转卡包 v2 —— 鼓鼓囊囊的锯齿封口软包
================================================================
设计（对应「不要复用之前的卡包样式；中间鼓起、鼓鼓囊囊、顶部底部为锯齿状封口的卡包」）：
  * 造型：枕形软包 —— 中段鼓起（厚度随 (x,y) 呈椭球鼓包，最厚 17 层（TMAX=8 → 2×8+1）），左右收腰，
    顶部与底部是奶白色锯齿封口（8px 周期三角齿 + 4px 压纹竖棱），封口处只有 3 层薄片。
  * 配色：海玻璃青绿（TEAL）主体 + 奶白（CREAM）封口 + 珊瑚橙（CORAL）鱼徽/宝石点缀，
    深青描边（彻底弃用旧「金框 + 海蓝」）。
  * 精灵堆叠：把鼓包软包切成 Z=17 层沿厚度方向（z）叠放的像素切片——
      外表面切片 = 正/背面印刷画（按该像素的鼓包厚度 frontZ/backZ 决定它出现在哪几层）
      内部切片   = 侧边箔面（青绿渐变：中心亮边缘暗）或封口芯（奶白）
    再按 24 个偏航角（15° 步进）绕 Y 轴旋转 + 俯视投影（pitch 13°），逐像素 z-buffer 合成
    3D 视图（240×240 美术像素，无 AA）→ 图集 web/assets/pack/pack_spin.png（6×4，1440×960）。

运行：python tools/gen_pack_spin.py
"""
import math, os, json
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'web', 'assets', 'pack')
SHOTS = os.path.join(ROOT, 'shots')

# ── 新配色：青绿（海玻璃）/ 奶白（封口）/ 珊瑚橙（点缀）；深青描边 ──
TEAL = dict(deep=(7, 38, 42), dark=(13, 66, 68), lo=(20, 102, 98), mid=(33, 142, 130),
            hi=(54, 176, 158), light=(108, 220, 192), pale=(184, 246, 226), white=(232, 255, 246))
CREAM = dict(deep=(70, 52, 28), dark=(134, 111, 72), lo=(190, 169, 124), mid=(216, 199, 156),
             hi=(240, 227, 196), light=(250, 241, 216), white=(255, 249, 232))
CORAL = dict(deep=(100, 32, 22), dark=(160, 52, 36), lo=(206, 74, 52), mid=(228, 90, 64),
             hi=(252, 127, 96), light=(255, 178, 154), white=(255, 224, 210))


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


# ── 卡包几何（切片画布 104×148，中心 (52,74)） ──
SW, SH = 104, 148
CX, CY = 52, 74
BODY_T, BODY_B = 19, 129      # 鼓包主体行范围
SEAL_HW = 44                  # 封口半宽
ZN, ZC = 17, 8                # 厚度切片数 / 中心层（TMAX=8 → 2*8+1）
TMAX = 8                      # 中心鼓包最大半厚度


def tri(x, period=8):
    """4px 高的三角波：齿峰处 0（更高），齿谷处 4。"""
    return abs(((x - 2) % period) - period // 2)


def y_top(x):
    return 2 + (4 - tri(x))          # 2..6：顶部锯齿边界


def y_bot(x):
    return 142 + tri(x)              # 142..146：底部锯齿边界


def hw_body(y):
    t = max(0.0, min(1.0, (y - BODY_T) / (BODY_B - BODY_T)))
    return 44 + 6 * math.sin(t * math.pi)   # 腰部 44 → 中间 50 → 44


def build_geometry():
    mask = np.zeros((SH, SW), bool)
    body = np.zeros((SH, SW), bool)
    for x in range(SW):
        yt, yb = y_top(x), y_bot(x)
        for y in range(yt, yb + 1):
            if BODY_T <= y <= BODY_B:
                if abs(x + 0.5 - CX) > hw_body(y):
                    continue
                mask[y, x] = True; body[y, x] = True
            else:
                if abs(x + 0.5 - CX) > SEAL_HW:
                    continue
                mask[y, x] = True
    thick = np.zeros((SH, SW), np.int32)
    for y in range(SH):
        for x in range(SW):
            if not mask[y, x]:
                continue
            if body[y, x]:
                u = (x + 0.5 - CX) / hw_body(y)
                v = (y + 0.5 - CY) / 55.0
                b = math.sqrt(max(0.0, 1 - u * u)) * math.sqrt(max(0.0, 1 - min(1.0, v * v)))
                thick[y, x] = int(round(b * TMAX))
            else:
                thick[y, x] = 1          # 封口薄片：3 层
    return mask, body, thick


# ── 像素细节图元（直接写 RGB 画布） ──
def row(art, x0, x1, y, c):
    if y < 0 or y >= SH:
        return
    for x in range(max(0, int(x0)), min(SW - 1, int(x1)) + 1):
        art[y, x] = c


def circle(art, cx, cy, r, c):
    for dy in range(-r, r + 1):
        w = int(math.floor(math.sqrt(max(0, r * r - dy * dy))))
        row(art, cx - w, cx + w, cy + dy, c)


def star4(art, cx, cy, r, c):
    for d in range(-r, r + 1):
        wd = max(0, int(math.floor((r - abs(d)) * 0.42 + 0.5)))
        if wd:
            row(art, cx - wd, cx + wd, cy + d, c)
            for yy in range(cy - wd, cy + wd + 1):
                if 0 <= cx + d < SW and 0 <= yy < SH:
                    art[yy, cx + d] = c
        else:
            if 0 <= cy + d < SH:
                art[cy + d, cx] = c
            if 0 <= cx + d < SW:
                art[cy, cx + d] = c
    for yy in (cy - 1, cy, cy + 1):
        row(art, cx - 1, cx + 1, yy, c)


def diamond(art, cx, cy, r, c, core=None):
    for dy in range(-r, r + 1):
        wd = r - abs(dy)
        row(art, cx - wd, cx + wd, cy + dy, c)
    if core is not None and r >= 2:
        row(art, cx - 1, cx + 1, cy - 1, core)
        row(art, cx - 1, cx + 1, cy, core)
        row(art, cx - 1, cx + 1, cy + 1, core)
        row(art, cx - 1, cx, cy - 1, core)


def paint_details(art, side):
    back = (side == 'B')
    # ── 中央徽章：奶白圆环 + 深青圆盘 + 珊瑚橙小鱼 ──
    circle(art, 52, 74, 24, CREAM['mid'])
    circle(art, 52, 74, 23, CREAM['hi'])
    circle(art, 52, 74, 21, CREAM['light'])
    circle(art, 52, 74, 19, CREAM['white'])
    circle(art, 52, 74, 17, TEAL['deep'] if back else TEAL['dark'])
    # 内盘左上高光弧
    for y in range(58, 92):
        for x in range(36, 70):
            dx, dy = x - 52, y - 74
            rr = dx * dx + dy * dy
            if 14 * 14 >= rr >= 10 * 10 and (dx * 0.55 + dy * 0.85) < -5:
                art[y, x] = TEAL['lo'] if not back else TEAL['dark']
    # 小鱼（朝左）：尾鳍 → 背鳍 → 腹鳍 → 身体 → 鳃/眼/嘴
    for x in range(58, 70):
        lim = int((x - 58) * 0.80) + 2
        for dy in range(-lim, lim + 1):
            y = 75 + dy
            if 0 <= y < SH:
                art[y, x] = CORAL['mid'] if dy > 0 else CORAL['hi']
        if 0 <= 75 - lim < SH and 0 <= 75 + lim < SH:
            art[75 - lim, x] = CORAL['light']
    # 背鳍
    for y in range(62, 70):
        w0 = int((y - 61) * 1.1)
        row(art, 48 - max(0, 4 - w0), 48 + w0 + 4, y, CORAL['light'])
    # 腹鳍
    row(art, 46, 52, 82, CORAL['mid']); row(art, 47, 51, 83, CORAL['mid']); row(art, 48, 50, 84, CORAL['lo'])
    # 身体椭圆
    for y in range(67, 85):
        for x in range(37, 62):
            dx = (x - 49.5) / 10.6; dy = (y - 75.5) / 6.3
            if dx * dx + dy * dy <= 1.0:
                c = CORAL['hi']
                if y >= 79:
                    c = CORAL['light']
                elif y <= 71:
                    c = CORAL['mid']
                art[y, x] = c
    # 鳃线 / 嘴
    for y in range(70, 81):
        if 0 <= 53 < SW:
            art[y, 53] = CORAL['lo']
    if 0 <= 40 < SW:
        art[78, 40] = CORAL['lo']
    # 眼（2×2 深青 + 1px 奶白高光）
    for yy in (73, 74):
        if 0 <= yy < SH:
            art[yy, 44] = TEAL['deep']; art[yy, 45] = TEAL['deep']
    if 0 <= 73 < SH:
        art[73, 44] = CREAM['white']
    # ── 四角星芒（奶白；背面略暗） ──
    sc = CREAM['hi'] if back else CREAM['white']
    star4(art, 24, 40, 3, sc)
    star4(art, 80, 45, 2, sc)
    star4(art, 23, 106, 2, sc)
    star4(art, 82, 105, 3, sc)
    # 小珊瑚点
    for (px, py) in ((32, 48), (74, 34), (72, 112), (30, 98)):
        if 0 <= py < SH and 0 <= px < SW:
            art[py, px] = CORAL['hi']
    # ── 底部奶白小标：三颗珊瑚菱形 ──
    for y in range(113, 123):
        inset = 2 if y in (113, 122) else (1 if y in (114, 121) else 0)
        row(art, 37 + inset, 67 - inset, y, CREAM['hi'] if y not in (122,) else CREAM['lo'])
    row(art, 39, 65, 113, CREAM['white'])
    for dx, rr in ((-8, 2), (0, 2), (8, 2)):
        diamond(art, 52 + dx, 117, rr, CORAL['hi'], CORAL['light'])
    if back:
        for dx, rr in ((-8, 2), (0, 2), (8, 2)):
            diamond(art, 52 + dx, 117, rr, CORAL['mid'], CORAL['hi'])
    # ── 锯齿封口上的宝石点缀 ──
    diamond(art, 52, 11, 3, CORAL['hi'], CORAL['light'])      # 顶部封口：珊瑚菱形宝石
    diamond(art, 52, 137, 2, TEAL['hi'], TEAL['light'])       # 底部封口：青绿小菱形


def build_art(mask, body, side):
    art = np.zeros((SH, SW, 3), np.uint8)
    order_f = ['light', 'hi', 'mid', 'lo', 'dark']
    order_b = ['hi', 'mid', 'lo', 'dark', 'deep']
    idx = {k: i for i, k in enumerate(order_f)}
    for y in range(SH):
        for x in range(SW):
            if not mask[y, x]:
                continue
            if body[y, x]:
                hw = hw_body(y)
                u = (x + 0.5 - CX) / hw
                v = (y + 0.5 - CY) / 55.0
                # 枕形软包受光：左上打光 + 鼓包中心提亮 + 上下收暗（按 5 档色阶量化，保持硬边平涂）
                sv = math.sqrt(max(0.0, 1 - min(1.0, v * v)))
                sc = math.sqrt(max(0.0, 1 - u * u)) * sv
                br = 0.46 * sc + 0.44 * (-u) - 0.26 * (v * v) + 0.06
                # 左上斜向箔面反光带
                if sc > 0.55 and abs(u * 0.62 - v * 0.52 + 0.30) < 0.085:
                    br += 0.22
                if side == 'B':
                    br -= 0.24
                if br > 0.50:
                    tone = 'light'
                elif br > 0.26:
                    tone = 'hi'
                elif br > -0.02:
                    tone = 'mid'
                elif br > -0.30:
                    tone = 'lo'
                else:
                    tone = 'dark'
                c = TEAL[tone]
                # 鼓包上下沿的横向压痕（软包褶）
                if y in (25, 26, 120, 121) and tone in ('mid', 'hi', 'light'):
                    c = TEAL['lo']
                elif y in (27, 119) and tone == 'mid':
                    c = TEAL['hi']
            else:
                r = x % 4
                if side == 'B':
                    c = CREAM['hi'] if r in (0, 1) else (CREAM['mid'] if r == 2 else CREAM['light'])
                else:
                    c = CREAM['light'] if r in (0, 1) else (CREAM['lo'] if r == 2 else CREAM['hi'])
            art[y, x] = c
    paint_details(art, side)
    # 外轮廓 1px 深青描边（含锯齿齿尖）
    for y in range(SH):
        for x in range(SW):
            if not mask[y, x]:
                continue
            is_edge = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if xx < 0 or xx >= SW or yy < 0 or yy >= SH or not mask[yy, xx]:
                    is_edge = True
                    break
            if is_edge:
                art[y, x] = TEAL['deep']
    return art


def build_slices():
    """精灵堆叠：把鼓包软包切成 ZN=17 层沿 z 叠放的像素切片精灵。"""
    mask, body, thick = build_geometry()
    artF = build_art(mask, body, 'F')
    artB = build_art(mask, body, 'B')
    vol = np.zeros((ZN, SH, SW, 4), np.uint8)
    for y in range(SH):
        for x in range(SW):
            if not mask[y, x]:
                continue
            t = int(thick[y, x])
            zf = ZC + t; zb = ZC - t
            for z in range(zb, zf + 1):
                if z == zf:
                    c = artF[y, x]
                elif z == zb:
                    c = artB[y, x]
                elif not body[y, x]:
                    c = CREAM['mid']          # 封口芯
                else:
                    dz = abs(z - ZC)
                    c = TEAL['hi'] if dz == 0 else (TEAL['mid'] if dz == 1 else (TEAL['lo'] if dz <= 3 else TEAL['dark']))
                vol[z, y, x, :3] = c
                vol[z, y, x, 3] = 255
    return [vol[z] for z in range(ZN)]


# ── 渲染：堆叠切片 → 旋转视图 ──
FRAME = 240
CX_F, CY_F = 120.0, 118.0
PITCH = math.radians(13.0)
FRAME_COUNT = 24
COLS, ROWS = 6, 4
SLICE_CX, SLICE_CY = float(CX), float(CY)


def render_frame(slices, theta):
    D = len(slices)
    buf = np.zeros((FRAME, FRAME, 4), np.uint8)
    zbuf = np.full((FRAME, FRAME), -1e9, np.float32)
    ct, st = math.cos(theta), math.sin(theta)
    cp, sp = math.cos(PITCH), math.sin(PITCH)

    # 地面阴影（先画在底层，卡包像素随后覆盖它）
    ry = 6
    rx = 12 + 34 * abs(ct)
    scy = 193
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


def fill_holes(buf, max_pass=2):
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
            from collections import Counter
            c = Counter(tuple(int(v) for v in px[:3]) for px in nb).most_common(1)[0][0]
            buf[y, x, :3] = c
            buf[y, x, 3] = 255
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
        holes += fill_holes(buf)
        frames.append(buf)

    atlas = np.zeros((ROWS * FRAME, COLS * FRAME, 4), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, COLS)
        atlas[r * FRAME:(r + 1) * FRAME, c * FRAME:(c + 1) * FRAME] = f
    atlas_img = Image.fromarray(atlas, 'RGBA')
    atlas_path = os.path.join(OUT, 'pack_spin.png')
    atlas_img.save(atlas_path, optimize=True)
    meta = {
        'file': 'pack_spin.png', 'frame': FRAME, 'cols': COLS, 'rows': ROWS, 'count': FRAME_COUNT,
        'fps': 8, 'pitchDeg': 13, 'thickness': ZN, 'slice': [SW, SH], 'style': 'pillow-pouch-v2',
        'palette': 'teal-cream-coral',
        'source': 'tools/gen_pack_spin.py (sprite stacking v2: bulging pillow pouch, 17 slices x 24 yaw views)',
    }
    with open(os.path.join(OUT, 'pack_spin.json'), 'w', encoding='utf-8') as fp:
        json.dump(meta, fp, ensure_ascii=False, indent=1)

    bg = np.array([0x0b, 0x2a, 0x45, 255], np.uint8)
    sheet = np.tile(bg, (ROWS * FRAME, COLS * FRAME, 1))
    for i, f in enumerate(frames):
        r, c = divmod(i, COLS)
        y0, x0 = r * FRAME, c * FRAME
        sub = sheet[y0:y0 + FRAME, x0:x0 + FRAME]
        a = f[:, :, 3:4].astype(np.float32) / 255.0
        sub[:, :, :3] = (f[:, :, :3] * a + sub[:, :, :3] * (1 - a)).astype(np.uint8)
    Image.fromarray(sheet, 'RGBA').convert('RGB').save(os.path.join(SHOTS, 'pack-spin-sheet.png'))

    gif_frames = []
    for i, f in enumerate(frames):
        fr = np.tile(bg, (FRAME, FRAME, 1))
        a = f[:, :, 3:4].astype(np.float32) / 255.0
        fr[:, :, :3] = (f[:, :, :3] * a + fr[:, :, :3] * (1 - a)).astype(np.uint8)
        gif_frames.append(Image.fromarray(fr, 'RGBA').convert('RGB'))
    gif_frames[0].save(os.path.join(SHOTS, 'pack-spin.gif'), save_all=True, append_images=gif_frames[1:],
                       duration=[125] * FRAME_COUNT, loop=0, optimize=True)

    opaque = [(f[:, :, 3] > 0).sum() for f in frames]
    print(json.dumps({
        'atlas': atlas_path, 'size': [COLS * FRAME, ROWS * FRAME], 'frames': FRAME_COUNT,
        'holes_filled': int(holes), 'opaque_px_min_max': [int(min(opaque)), int(max(opaque))],
        'png_bytes': os.path.getsize(atlas_path),
    }, ensure_ascii=False))


if __name__ == '__main__':
    main()
