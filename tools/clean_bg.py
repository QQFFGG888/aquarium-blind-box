# -*- coding: utf-8 -*-
"""底图清理：在真实逻辑网格（360×640）上消除孤立像素与小碎块，再 2× 放大回 720×1280。

为什么在 360×640 上做：
  底图是 2×2 纯色块（实测 100%），真实像素网格只有 360×640。
  直接在 720×1280 上滤波会把每个 2×2 块拆开，网格就废了。

清理三级（从轻到重，可调）：
  ① 去孤立点：3×3 内同色邻居 ≤1 → 取邻域众数
  ② 小连通块并吞：同色连通块面积 < MIN_AREA → 并给邻接区域的主色
  ③ 轻众数：3×3 内同色 ≥6 → 归它（把毛边拉直，只做 1 遍）

  0  调色板收束：先在逻辑网格上把近色合并到 N 色（否则相邻像素只差几级灰，看起来还是麻点）

用法：python tools/clean_bg.py [N_COLORS] [MIN_AREA] [ISOLATED_PASSES] [MODE_PASSES]
"""
import sys
import numpy as np
import cv2
from PIL import Image

SRC = "web/assets/tank_bg.png"
W2, H2 = 720, 1280
W, H = W2 // 2, H2 // 2          # 真实逻辑网格 360×640


def main():
    ncol = int(sys.argv[1]) if len(sys.argv) > 1 else 44
    min_area = int(sys.argv[2]) if len(sys.argv) > 2 else 12
    iso_passes = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    mode_passes = int(sys.argv[4]) if len(sys.argv) > 4 else 1

    im = Image.open(SRC).convert('RGB')
    assert im.size == (W2, H2), im.size
    a = np.array(im)

    # 取每个 2×2 块的左上角作为逻辑像素（块内本来就同色）
    small = a[::2, ::2].copy()

    # 0 调色板收束（只在逻辑网格上量化，2× 放大后才不会破坏块网格）
    if ncol > 0:
        q = Image.fromarray(small).quantize(colors=ncol, method=Image.MEDIANCUT, dither=Image.NONE)
        small = np.array(q.convert('RGB'))

    # 颜色编号：把 RGB 压成 int32 主键
    key = (small[..., 0].astype(np.int32) << 16) | (small[..., 1].astype(np.int32) << 8) | small[..., 2].astype(np.int32)

    def nb(a_, with_center=False):
        r = range(-1, 2)
        cells = [(dy, dx) for dy in r for dx in r if with_center or (dy, dx) != (0, 0)]
        return np.stack([np.roll(np.roll(a_, dy, 0), dx, 1) for dy, dx in cells], -1)

    def neighbors_at(mask_i):
        """取区域邻接的外部像素主键"""
        ring = cv2.dilate(mask_i.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        ring &= ~mask_i
        return key[ring]

    # ① 去孤立点
    for _ in range(iso_passes):
        n = nb(key)
        same = (n == key[..., None]).sum(-1)
        lone = same <= 1
        if not lone.any():
            break
        for y, x in zip(*np.nonzero(lone)):
            vals = key[y, x]
            # 邻域去重后取众数
            v = n[y, x]
            u, c = np.unique(v, return_counts=True)
            key[y, x] = u[c.argmax()]

    # ② 小连通块并吞
    for _ in range(3):
        merged = 0
        for v in np.unique(key):
            m = (key == v).astype(np.uint8)
            cnt, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, cnt):
                if st[i, cv2.CC_STAT_AREA] >= min_area:
                    continue
                blob = lab == i
                nbs = neighbors_at(blob)
                nbs = nbs[nbs != v]
                if len(nbs) == 0:
                    continue
                u, c = np.unique(nbs, return_counts=True)
                key[blob] = u[c.argmax()]
                merged += 1
        if merged == 0:
            break

    # ③ 轻众数（只 1 遍）
    for _ in range(mode_passes):
        n = nb(key, True)
        # 向量化：统计每个像素 3×3 的众数占比
        vals = np.unique(key)
        best = key.copy()
        best_cnt = np.zeros(key.shape, np.int32)
        for v in vals:
            c = (n == v).sum(-1)
            upd = c > best_cnt
            best[upd] = v
            best_cnt[upd] = c[upd]
        key = np.where(best_cnt >= 6, best, key)

    # 回写 RGB
    small[..., 0] = (key >> 16) & 255
    small[..., 1] = (key >> 8) & 255
    small[..., 2] = key & 255

    # 2× 最近邻放大回 720×1280，保持 2×2 块网格
    out = np.repeat(np.repeat(small, 2, axis=0), 2, axis=1)
    Image.fromarray(out).save(SRC)

    print('逻辑网格 %dx%d  颜色 %d → %d  改动像素 %.1f%%'
          % (W, H, len(np.unique(a[::2, ::2].reshape(-1, 3), axis=0)),
             len(np.unique(out.reshape(-1, 3), axis=0)),
             (out != a).any(-1).mean() * 100))


if __name__ == '__main__':
    main()
