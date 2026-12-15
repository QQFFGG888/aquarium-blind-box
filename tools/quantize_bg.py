# -*- coding: utf-8 -*-
"""背景转译 v12 —— 照片原生像素 → 固定调色板（原则 3 / 7）。

关键点：
  · **不做任何重采样**。直接从 1100×523 的原图里裁出 320×448（与缸体比例一致），
    1 照片像素 = 1 画布像素，细节全保留、像素网格天然对齐
  · 颜色全部来自 tools/palette.py 的 38 色；只允许场景色阶
    （water / rock / plant / sand / surface），避免 UI 色跑进画面
  · 抖动只在「需要中间色」的地方：每个像素取**最近的两个调色板色**，用 Bayer 4×4
    按比例二选一 → 交界处即棋盘交错，其余为纯色（原则 3 原文）
  · 不描任何黑边（原则 8）。物体之间靠明度与色相分离
输出：web/assets/tank_bg.png（320×448）
"""
import sys
import numpy as np
import cv2
from PIL import Image
from palette import RAMPS, hex2rgb

SRC = "G:/workbuddy/clipboard-images/clipboard-2026-12-13T09-42-26-818Z-9a0b9c23.jpg"
OUT = "web/assets/tank_bg.png"
W, H = 320, 448

SCENE_RAMPS = ['water', 'rock', 'plant', 'sand', 'surface']

B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0


def srgb_to_lab(rgb):
    x = rgb / 255.0
    x = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805],
                  [0.2126, 0.7152, 0.0722],
                  [0.0193, 0.1192, 0.9505]])
    xyz = (x @ M.T) / np.array([0.95047, 1.0, 1.08883])
    e = 0.008356
    f = np.where(xyz > e, np.cbrt(np.maximum(xyz, 1e-9)), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16,
                     500 * (f[..., 0] - f[..., 1]),
                     200 * (f[..., 1] - f[..., 2])], -1)


DITH_T = 0.82


def main():
    global DITH_T
    if len(sys.argv) > 3:
        DITH_T = float(sys.argv[3])
    x_off = int(sys.argv[1]) if len(sys.argv) > 1 else 330
    y_off = int(sys.argv[2]) if len(sys.argv) > 2 else 34

    BAE_L = np.tile(B4, (H // 4 + 1, W // 4 + 1))[:H, :W]
    im = Image.open(SRC).convert('RGB')
    crop = im.crop((x_off, y_off, x_off + W, y_off + H))
    raw = np.array(crop)
    # 保边轻微平滑：去掉 JPEG 噪点，避免量化时在相邻两阶之间来回跳
    sm = cv2.bilateralFilter(raw, 5, 26, 5)
    rgb = sm.astype(np.float32)

    # 调色板（只取场景色阶）
    cols, tags = [], []
    for name in SCENE_RAMPS:
        for i, h in enumerate(RAMPS[name]):
            cols.append(hex2rgb(h))
            tags.append('%s%d' % (name, i))
    P = np.array(cols, np.float32)

    lab = srgb_to_lab(rgb.reshape(-1, 3))
    labp = srgb_to_lab(P)
    # 距离：Lab 加权（L 权重大，色相其次）
    d = (((lab[:, None, :] - labp[None, :, :]) ** 2) * np.array([1.0, 1.6, 1.6])).sum(2)
    order = np.argsort(d, axis=1)
    k1 = order[:, 0]
    k2 = order[:, 1]
    d1 = np.take_along_axis(d, k1[:, None], 1)[:, 0]
    d2 = np.take_along_axis(d, k2[:, None], 1)[:, 0]
    # 需要 k2 的比例：0 = 只要最近色，0.5 = 两色各半
    w = np.clip(d1 / np.maximum(d1 + d2, 1e-6), 0, 0.5) * 2.0   # 0..1

    bae = np.tile(B4, (H // 4 + 1, W // 4 + 1))[:H, :W].reshape(-1)
    # 只在两色接近打平（w 高）时抖动，且概率随接近程度上升 → 抖动只出现在交界带
    prob = np.clip((w - DITH_T) / (1.0 - DITH_T), 0, 1)
    pick2 = bae < prob * 0.70
    idx = np.where(pick2, k2, k1)

    # ── 边界熨平：像素卡通画的轮廓是干净长曲线，不是 1px 锯齿 ──
    im_idx = idx.reshape(H, W).astype(np.int32)
    vals = P.shape[0]

    def nb_stack(a):
        return np.stack([np.roll(np.roll(a, dy, 0), dx, 1)
                         for dy in (-1, 0, 1) for dx in (-1, 0, 1)], -1)

    # ① 去孤立点（4 遍）：邻域几乎没有同色 → 取邻域众数
    for _ in range(4):
        nb = nb_stack(im_idx)[..., 1:]           # 去掉中心
        same = (nb == im_idx[..., None]).sum(-1)
        lone = same <= 2
        if not lone.any():
            break
        cnt = np.zeros((H, W, vals), np.int16)
        for k in range(8):
            idxs = nb[..., k]
            np.put_along_axis(cnt, idxs[..., None],
                              np.take_along_axis(cnt, idxs[..., None], 2) + 1, 2)
        im_idx = np.where(lone, cnt.argmax(-1), im_idx)

    # ② 边界平滑（3 遍）：3×3 内某种颜色占 ≥5 → 直接归它，曲线被拉直
    for _ in range(2):
        nb = nb_stack(im_idx)                    # 含中心
        cnt = np.zeros((H, W, vals), np.int16)
        for k in range(9):
            idxs = nb[..., k]
            np.put_along_axis(cnt, idxs[..., None],
                              np.take_along_axis(cnt, idxs[..., None], 2) + 1, 2)
        best = cnt.argmax(-1)
        top = cnt.max(-1)
        im_idx = np.where(top >= 5, best, im_idx)

    # ③ 小碎块并吞：小于 MIN_REGION 的连通块并到邻域主色 —— 整块面才够"平"
    MIN_REGION = 14
    for _ in range(3):
        merged = 0
        for v in np.unique(im_idx):
            m = (im_idx == v).astype(np.uint8)
            n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= MIN_REGION:
                    continue
                blob = lab == i
                ring = cv2.dilate(blob.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                ring &= ~blob
                nb = im_idx[ring]
                nb = nb[nb != v]
                if len(nb) == 0:
                    continue
                im_idx[blob] = int(np.bincount(nb).argmax())
                merged += 1
        if merged == 0:
            break

    out = P[im_idx].astype(np.uint8)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # ═══ 分材质重上色：3 个色阶按局部亮度分工，近景更亮更艳、远景压平 ═══
    # 索引区间（SCENE_RAMPS 顺序）：water 0-4 / rock 5-9 / plant 10-14 / sand 15-18 / surface 19-20
    Lf = cv2.cvtColor(raw, cv2.COLOR_RGB2LAB)[..., 0].astype(np.float32)
    Ls = cv2.GaussianBlur(Lf, (0, 0), 2.2)
    depth_near = np.clip((yy / H - 0.42) / 0.58, 0, 1)      # 1 = 最近

    def relevel(lo, hi, steps, w_depth=0.30):
        """按「局部亮度 + 景深」打分分 N 阶；景深影响是平滑的，不会出现横向硬缝"""
        m = (im_idx >= lo) & (im_idx <= hi)
        if m.sum() < 400:
            return
        v = Ls[m]
        p5, p95 = np.percentile(v, 5), np.percentile(v, 95)
        score = (Ls - p5) / max(p95 - p5, 1e-6) + w_depth * depth_near
        N = len(steps)
        qs = np.percentile(score[m], np.linspace(0, 100, N + 1)[1:-1])
        lv = np.zeros((H, W), np.int32)
        lv[m] = np.searchsorted(qs, score[m], side='right')
        # 平滑成块
        for _ in range(5):
            cnt = np.zeros((H, W, N), np.int16)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    sh = np.roll(np.roll(lv, dy, 0), dx, 1)
                    for q in range(N):
                        cnt[..., q] += (sh == q)
            lv = np.where(cnt.max(-1) >= 5, cnt.argmax(-1), lv)
        lv = np.where(m, lv, 0)
        im_idx[m] = (lo + np.array(steps)[lv])[m]

    relevel(0, 4, [1, 2, 3, 4], 0.12)         # 水体：4 阶，保留照片水色层次
    relevel(10, 14, [1, 2, 3, 4], 0.34)      # 水草：4 阶，越近越亮越艳
    relevel(5, 9, [1, 2, 3, 4], 0.22)        # 造景石
    relevel(15, 18, [1, 2, 3], 0.20)         # 底砂

    # ═══ 水体：横向碎高光（参考图 6 的水面反光）═══
    rng = np.random.default_rng(2026)
    wm = (im_idx >= 0) & (im_idx <= 4)
    for y in range(22, H - 170, 4):
        if rng.random() < 0.6:
            for _ in range(int(rng.integers(2, 5))):
                x0 = int(rng.integers(0, W - 10))
                ln = int(rng.integers(3, 11))
                seg = slice(x0, min(W, x0 + ln))
                rr = wm[y, seg]
                if rr.any():
                    cur = im_idx[y, seg]
                    im_idx[y, seg] = np.where(rr & (cur < 4), 4, cur)

    # 水面：照片顶部的反光很碎，统一压成一条干净亮带（水色），再画白纹
    # 顶部统一成水体亮阶（去掉被切碎的水草残片），18~24 行用抖动过渡，避免一条硬直线
    im_idx[yy < 18] = 4
    band_tr = (yy >= 18) & (yy < 26) & (BAE_L < (26 - yy) / 8.0)
    im_idx[band_tr] = 4

    out = P[im_idx].astype(np.uint8)

    # ═══ 水面白色波纹（参考图 8 的白色裂纹纹理）═══
    surf = np.zeros((H, W), bool)
    for i in range(5):
        y0 = 3 + i * 3 + int(rng.integers(0, 3))
        ph = rng.random() * 6.28
        amp = 1.6 + rng.random() * 1.6
        for x in range(0, W):
            yv = int(y0 + amp * np.sin(x * 0.05 + ph) + 0.9 * np.sin(x * 0.021 + ph * 2))
            if 2 <= yv < 20 and rng.random() < 0.30:
                surf[yv, x] = True
    surf = cv2.morphologyEx(surf.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((2, 2), np.uint8)) > 0
    out[surf] = P[20]

    Image.fromarray(out).save(OUT)

    used = np.unique(idx)
    names = {}
    for u in used:
        base = tags[u][:-1]
        names[base] = names.get(base, 0) + 1
    print('size=%dx%d 用色=%d %s' % (W, H, len(used), names))


if __name__ == '__main__':
    main()
