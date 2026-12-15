# -*- coding: utf-8 -*-
"""生成 9 宫格像素 UI 框（两套配色 A/B）。

像素圆角用「到圆心的距离」量化成阶梯弧，不是真圆角；
边框用三色调倒角做体积：外描边(暗) → 亮边(左上) / 暗边(右下) → 底色 → 内描边。
每张图 48×48，切分 16px，供 CSS border-image 使用。
"""
import os
import numpy as np
from PIL import Image

OUT = "docs/ui-mockups/v43/frames"
os.makedirs(OUT, exist_ok=True)
N = 48
SLICE = 16


def mask_rr(w, h, r, inset=0):
    yy, xx = np.mgrid[0:h, 0:w]
    cx0, cy0 = r, r
    cx1, cy1 = w - 1 - r, h - 1 - r
    x = np.clip(xx, cx0, cx1) if r > 0 else xx
    y = np.clip(yy, cy0, cy1) if r > 0 else yy
    d = np.hypot(xx - x, yy - y)
    return (d <= r - inset + 0.5)


def inset_mask(m, n):
    """向内收缩 n 像素（4 邻域腐蚀）"""
    out = m.copy()
    for _ in range(n):
        e = out.copy()
        e[1:, :] &= out[:-1, :]
        e[:-1, :] &= out[1:, :]
        e[:, 1:] &= out[:, :-1]
        e[:, :-1] &= out[:, 1:]
        e[0, :] = e[-1, :] = e[:, 0] = e[:, -1] = False
        out = e
    return out


def edge_dist(m, n=3):
    """距外边界距离（0 = 最外）"""
    d = np.full(m.shape, 99, np.int32)
    cur = m
    for i in range(n):
        e = inset_mask(m, i + 1)
        d[(cur) & (~e)] = i
        cur = e
    return d


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def build(cols, r=7, t=4, studs=True, fill=True, sheen=True, size=N):
    """cols: dict out/light/base/dark/inner/fill"""
    m = mask_rr(size, size, r)
    d = edge_dist(m, t + 2)
    img = np.zeros((size, size, 4), np.float32)

    # 归一化方向：用来判断亮面/暗面（左上受光）
    yy, xx = np.mgrid[0:size, 0:size]
    light_side = (xx + yy) < size - 1     # 左上
    img[..., 0:3] = hexc(cols['base'])
    img[..., 3] = 255

    # 0: 外描边
    img[d == 0, 0:3] = hexc(cols['out'])
    # 1: 亮/暗倒角
    bev = (d == 1)
    img[bev & light_side, 0:3] = hexc(cols['light'])
    img[bev & ~light_side, 0:3] = hexc(cols['dark'])
    # 2: 底色
    img[d == 2, 0:3] = hexc(cols['base'])
    # 3: 内描边
    img[d == 3, 0:3] = hexc(cols['inner'])

    if fill:
        inner = inset_mask(m, t)
        img[inner, 0:3] = hexc(cols['fill'])
        if sheen:
            # 顶部一条极淡的抖动高光（棋盘格 2px），模拟玻璃反光
            yy2, xx2 = np.mgrid[0:size, 0:size]
            hi = inner & (yy2 < t + 2) & (((xx2 // 1 + yy2 // 1) % 2) == 0)
            img[hi, 0:3] = np.clip(img[hi, 0:3] * 1.0 + 26, 0, 255)

    if studs:
        # 四角各一颗 3×3 菱形钉
        pts = [(t, t), (t, size - 1 - t), (size - 1 - t, t), (size - 1 - t, size - 1 - t)]
        for (cy, cx) in pts:
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if abs(dy) + abs(dx) <= 1:
                        y, x = cy + dy, cx + dx
                        if 0 <= y < size and 0 <= x < size:
                            img[y, x, 0:3] = hexc(cols['stud'] if (dy + dx) < 0 else cols['dark'])

    # 圆角外透明
    img[~m, 3] = 0
    return np.clip(img, 0, 255).astype(np.uint8)


def build_button(cols, r=8, t=3, size=N):
    """按钮：实心金块 + 顶部高光带 + 底部暗带 + 圆角"""
    m = mask_rr(size, size, r)
    d = edge_dist(m, t + 2)
    img = np.zeros((size, size, 4), np.float32)
    img[..., 0:3] = hexc(cols['base']); img[..., 3] = 255
    inner = inset_mask(m, t)
    img[inner, 0:3] = hexc(cols['base'])

    yy, xx = np.mgrid[0:size, 0:size]
    img[d == 0, 0:3] = hexc(cols['out'])
    img[(d == 1) & ((xx + yy) < size - 1), 0:3] = hexc(cols['light'])
    img[(d == 1) & ((xx + yy) >= size - 1), 0:3] = hexc(cols['dark'])
    # 顶部 3 行高光带 / 底部 3 行暗带
    top = inner & (yy < (size - 1) / 2) & (yy <= 3 + (r - (np.abs(xx - (size - 1) / 2))))
    img[inner & (yy < 5), 0:3] = hexc(cols['light'])
    img[inner & (yy > size - 6), 0:3] = hexc(cols['dark'])
    img[inner & (yy >= 5) & (yy <= 6), 0:3] = hexc(cols['base'])
    img[~m, 3] = 0
    return np.clip(img, 0, 255).astype(np.uint8)


THEMES = {
    'A': {
        # 方案 A「鎏金浅海」：明亮柔和的蓝 + 暖金
        'panel': dict(out='#0b1622', light='#ffe9a8', base='#e0b552', dark='#9a7326', inner='#0b1622',
                      fill='#2b5a80', stud='#fff6cf'),
        'panel2': dict(out='#0b1622', light='#ffe9a8', base='#e0b552', dark='#9a7326', inner='#0b1622',
                       fill='#33749e', stud='#fff6cf'),
        'card': dict(out='#0e2334', light='#cfe8f6', base='#4a86ad', dark='#2b5573', inner='#0e2334',
                     fill='#1d4661', stud='#dff2ff'),
        'btn': dict(out='#4a3510', light='#ffecae', base='#f0c85e', dark='#b88b2c', inner='#4a3510',
                    fill='#f0c85e', stud='#fff6cf'),
    },
    'B': {
        # 方案 B「珊瑚暖潮」：青绿 + 珊瑚橙 + 贝壳白
        'panel': dict(out='#0a2426', light='#f6f0dc', base='#7fc4b4', dark='#3d7f76', inner='#0a2426',
                      fill='#1f4a4a', stud='#fffbe8'),
        'panel2': dict(out='#0a2426', light='#f6f0dc', base='#7fc4b4', dark='#3d7f76', inner='#0a2426',
                       fill='#26585a', stud='#fffbe8'),
        'card': dict(out='#0b1f22', light='#e8f2e4', base='#3f7f7a', dark='#245250', inner='#0b1f22',
                     fill='#16393a', stud='#f6f0dc'),
        'btn': dict(out='#3a1418', light='#ffd9b0', base='#f08a5a', dark='#b5503a', inner='#3a1418',
                    fill='#f08a5a', stud='#fff3d6'),
    },
}

for tag, th in THEMES.items():
    Image.fromarray(build(th['panel'], r=7, t=4, studs=True)).save(f"{OUT}/{tag}_panel.png")
    Image.fromarray(build(th['panel2'], r=7, t=4, studs=False)).save(f"{OUT}/{tag}_panel2.png")
    Image.fromarray(build(th['card'], r=6, t=3, studs=False, sheen=False)).save(f"{OUT}/{tag}_card.png")
    Image.fromarray(build_button(th['btn'])).save(f"{OUT}/{tag}_btn.png")
print('frames written to', OUT)
