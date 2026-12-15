# -*- coding: utf-8 -*-
"""轻量清理：只处理「顶部水面」与「水草边缘」，其余像素一律不动。

上一版做了全局 44 色量化 + 3 遍众数，改动 60% 像素，把画面洗平了 —— 这里只用两个局部手段：
  ① 孤立点：3×3 内同色邻居 ≤1 → 换成邻域众数（只 2 遍）
  ② 微碎块：同色连通块 < 5 逻辑像素 → 并给邻接主色（只 1 遍）
作用范围：mask = 顶部水面区 ∪ 水草边缘带（1~2 逻辑像素）

在 360×640 真实逻辑网格上做（底图是 2×2 纯色块），最后 2× 最近邻放回 720×1280。
用法：python tools/clean_bg_light.py [源图路径]
"""
import sys
import numpy as np
import cv2
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "G:/Desktop/PNG2.png"
OUT = "web/assets/tank_bg.png"
W, H = 360, 640          # 逻辑网格

TOP_H = 72               # 顶部水面带高度（逻辑行）
EDGE_W = 2               # 水草边缘带宽度（逻辑像素）
ISO_PASSES = 2
MIN_BLOB = 5


def main():
    im = Image.open(SRC).convert('RGB')
    a = np.array(im)
    assert a.shape[:2] == (H * 2, W * 2), a.shape
    small = a[::2, ::2].copy()                 # 2×2 块左上角 = 逻辑像素
    before = small.copy()

    key = (small[..., 0].astype(np.int32) << 16) | (small[..., 1].astype(np.int32) << 8) | small[..., 2].astype(np.int32)

    # ── 目标区域：顶部水面 + 水草边缘 ──
    hsv = cv2.cvtColor(small, cv2.COLOR_RGB2HSV)
    hh = hsv[..., 0].astype(np.float32) * 2
    ss = hsv[..., 1].astype(np.float32) / 255.0
    green = ((hh >= 60) & (hh < 155) & (ss > 0.28)).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (EDGE_W * 2 + 1, EDGE_W * 2 + 1))
    edge = (cv2.dilate(green, k) > 0) & ~(cv2.erode(green, k) > 0)
    top = np.zeros((H, W), bool)
    top[:TOP_H, :] = True
    target = edge | top

    def nb(a_, with_center=False):
        r = range(-1, 2)
        cells = [(dy, dx) for dy in r for dx in r if with_center or (dy, dx) != (0, 0)]
        return np.stack([np.roll(np.roll(a_, dy, 0), dx, 1) for dy, dx in cells], -1)

    # ① 孤立点（只动目标区）
    for _ in range(ISO_PASSES):
        n = nb(key)
        same = (n == key[..., None]).sum(-1)
        lone = target & (same <= 1)
        if not lone.any():
            break
        ys, xs = np.nonzero(lone)
        for y, x in zip(ys, xs):
            u, c = np.unique(n[y, x], return_counts=True)
            key[y, x] = u[c.argmax()]

    # ② 微碎块并吞（只动整块都落在目标区内的）
    for _ in range(1):
        merged = 0
        for v in np.unique(key):
            m = (key == v).astype(np.uint8)
            cnt, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, cnt):
                if st[i, cv2.CC_STAT_AREA] >= MIN_BLOB:
                    continue
                blob = lab == i
                if not target[blob].all():
                    continue
                ring = cv2.dilate(blob.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                ring &= ~blob
                v2 = key[ring]
                v2 = v2[v2 != v]
                if len(v2) == 0:
                    continue
                u, c = np.unique(v2, return_counts=True)
                key[blob] = u[c.argmax()]
                merged += 1
        if merged == 0:
            break

    small[..., 0] = (key >> 16) & 255
    small[..., 1] = (key >> 8) & 255
    small[..., 2] = key & 255
    out = np.repeat(np.repeat(small, 2, axis=0), 2, axis=1)
    Image.fromarray(out).save(OUT)

    chg = (small != before).any(-1)
    print('逻辑网格 %dx%d  改动 %.2f%% 像素（%d 点）  目标区覆盖率 %.1f%%  颜色 %d → %d'
          % (W, H, chg.mean() * 100, int(chg.sum()), target.mean() * 100,
             len(np.unique(before.reshape(-1, 3), axis=0)),
             len(np.unique(out.reshape(-1, 3), axis=0))))


if __name__ == '__main__':
    main()
