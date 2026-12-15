# -*- coding: utf-8 -*-
"""把一张已经画好的像素插画，转译到本项目的画布网格与调色板（原则 7）。

输入：任意分辨率的参考图（AI 生成或手绘）
输出：web/assets/tank_bg.png，320×448，采样点全落在 38 色调色板上

步骤：
  1) 按缸体比例裁竖幅 → 面积平均降采样到 320×448（1 采样点 = 1 画布像素）
  2) 二近邻有序抖动吸附调色板（只在两色接近打平时抖，其余平涂）
  3) 去孤立点 → 边界平滑（把 1px 锯齿拉成长曲线）→ 小碎块并吞
  4) 按「局部亮度 + 景深」重新分配色阶：近景更亮更艳，远景压平
用法：
  python tools/img2px.py <图片> [横向构图重心 0~1] [抖动阈值]
"""
import sys
import numpy as np
import cv2
from PIL import Image
from palette import RAMPS, hex2rgb

OUT = "web/assets/tank_bg.png"
W, H = 640, 896
SCENE = ['water', 'rock', 'plant', 'sand', 'surface']
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0
B8 = np.kron(B4, np.ones((2, 2))) / 16.0   # 640×896 下用 8×8 抖动，避免花纹过大


def to_lab(rgb):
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


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    focus = float(sys.argv[2]) if len(sys.argv) > 2 else 0.56
    dith_t = float(sys.argv[3]) if len(sys.argv) > 3 else 0.88
    if not src:
        print('usage: img2px.py <image> [focus 0~1] [dither_t]')
        return

    im = Image.open(src).convert('RGB')
    sw, sh = im.size
    cw = int(round(sh * W / H))
    if cw <= sw:
        x0 = int(max(0, min(sw - cw, sw * focus - cw / 2)))
        crop = im.crop((x0, 0, x0 + cw, sh))
    else:
        ch = int(round(sw * H / W))
        y0 = int(max(0, (sh - ch) / 2))
        crop = im.crop((0, y0, sw, y0 + ch))
    small = np.array(crop.resize((W, H), Image.BOX)).astype(np.float32)

    # 源图本身带抖动网点，先轻微中值压一压，避免降采样后变成噪点
    small = cv2.medianBlur(small.astype(np.uint8), 3).astype(np.float32)

    # ── 关键：源图自身已有抖动，逐像素比较会把抖动打散成碎斑。
    #    改为「源图色板 → 目标色板」整体映射：先把源图量化出自己的 64 色，
    #    再把这 64 色各自吸附到项目调色板。源图的抖动就变成项目相邻两阶的抖动。
    cols = []
    for name in SCENE:
        for h in RAMPS[name]:
            cols.append(hex2rgb(h))
    P = np.array(cols, np.float32)
    NP = len(P)

    src8 = np.clip(small, 0, 255).astype(np.uint8)
    q = Image.fromarray(src8).quantize(colors=64, method=Image.MEDIANCUT, dither=Image.NONE)
    pal64 = np.array(q.getpalette()[:64 * 3], np.uint8).reshape(-1, 3)
    labp = to_lab(pal64.astype(np.float32))
    labt = to_lab(P)
    dd = (((labp[:, None, :] - labt[None, :, :]) ** 2) * np.array([1.0, 1.5, 1.5])).sum(2)
    # 映射：按「色相差异权重更高 + 明度分档」的代价选最近色。
    # 源图的石头是低明度青蓝、水体是高明度青，光看色相会互相吸；明度必须参与。
    lut = dd.argmin(1).astype(np.int32)

    idx = lut[np.array(q, np.int32).reshape(-1)]

    im_idx = idx.reshape(H, W).astype(np.int32)

    def nb_stack(a, with_center):
        r = range(-1, 2)
        cells = [(dy, dx) for dy in r for dx in r if with_center or (dy, dx) != (0, 0)]
        return np.stack([np.roll(np.roll(a, dy, 0), dx, 1) for dy, dx in cells], -1)

    # ⓪ 5×5 众数：先吃掉源图里 1~2px 的细线（石头高光丝、水纹丝）
    for _ in range(3):
        cnt = np.zeros((H, W, NP), np.int16)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                sh = np.roll(np.roll(im_idx, dy, 0), dx, 1)
                for q in np.unique(sh):
                    cnt[..., q] += (sh == q)
        best = cnt.argmax(-1)
        im_idx = np.where(cnt.max(-1) >= 13, best, im_idx)

    # ① 去孤立点
    for _ in range(3):
        nb = nb_stack(im_idx, False)
        same = (nb == im_idx[..., None]).sum(-1)
        lone = same <= 2
        if not lone.any():
            break
        cnt = np.zeros((H, W, NP), np.int16)
        for k in range(8):
            ii = nb[..., k]
            np.put_along_axis(cnt, ii[..., None], np.take_along_axis(cnt, ii[..., None], 2) + 1, 2)
        im_idx = np.where(lone, cnt.argmax(-1), im_idx)

    # ② 边界平滑
    for _ in range(2):
        nb = nb_stack(im_idx, True)
        cnt = np.zeros((H, W, NP), np.int16)
        for k in range(9):
            ii = nb[..., k]
            np.put_along_axis(cnt, ii[..., None], np.take_along_axis(cnt, ii[..., None], 2) + 1, 2)
        im_idx = np.where(cnt.max(-1) >= 5, cnt.argmax(-1), im_idx)

    # ③ 小碎块并吞
    for _ in range(3):
        merged = 0
        for v in np.unique(im_idx):
            m = (im_idx == v).astype(np.uint8)
            n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= 40:
                    continue
                blob = lb == i
                ring = cv2.dilate(blob.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                ring &= ~blob
                nb2 = im_idx[ring]
                nb2 = nb2[nb2 != v]
                if len(nb2) == 0:
                    continue
                im_idx[blob] = int(np.bincount(nb2).argmax())
                merged += 1
        if merged == 0:
            break

    # ③.5 最亮两阶做开运算：细线状高光降一阶，只留成片受光面
    for lo, hi in ((0, 4), (5, 9), (10, 14), (15, 18)):
        for stp in (hi, hi - 1):
            m = (im_idx == stp).astype(np.uint8)
            if m.sum() < 100:
                continue
            op = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            thin_line = (m > 0) & (op == 0)
            im_idx[thin_line] = stp - 1

    # ③.6 石头：只允许 3~4 个大面 —— 5×5 众数 3 遍 + 大块并吞
    rm = (im_idx >= 5) & (im_idx <= 9)
    for _ in range(3):
        cnt = np.zeros((H, W, NP), np.int16)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                sh = np.roll(np.roll(im_idx, dy, 0), dx, 1)
                for q in np.unique(sh):
                    cnt[..., q] += (sh == q)
        best = cnt.argmax(-1)
        im_idx = np.where(rm & (cnt.max(-1) >= 12), best, im_idx)
    for _ in range(3):
        merged = 0
        for v in range(5, 10):
            m = ((im_idx == v) & rm).astype(np.uint8)
            n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= 260:
                    continue
                blob = lb == i
                ring = cv2.dilate(blob.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                ring &= ~blob
                nb2 = im_idx[ring]
                nb2 = nb2[(nb2 >= 5) & (nb2 <= 9) & (nb2 != v)]
                if len(nb2) == 0:
                    continue
                im_idx[blob] = int(np.bincount(nb2).argmax())
                merged += 1
        if merged == 0:
            break

    # ④ 按「亮度 + 景深」重排色阶
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
    Lf = to_lab(small)[..., 0]
    Ls = cv2.GaussianBlur(Lf, (0, 0), 2.0)
    depth_near = np.clip((yy / H - 0.42) / 0.58, 0, 1)
    SEG = {'water': (0, 4), 'rock': (5, 9), 'plant': (10, 14), 'sand': (15, 18)}

    def relevel(lo, hi, steps, w_depth):
        m = (im_idx >= lo) & (im_idx <= hi)
        if m.sum() < 300:
            return
        v = Ls[m]
        p5, p95 = np.percentile(v, 5), np.percentile(v, 95)
        score = (Ls - p5) / max(p95 - p5, 1e-6) + w_depth * depth_near
        N = len(steps)
        qs = np.percentile(score[m], np.linspace(0, 100, N + 1)[1:-1])
        lv = np.zeros((H, W), np.int32)
        lv[m] = np.searchsorted(qs, score[m], side='right')
        for _ in range(4):
            cnt = np.zeros((H, W, N), np.int16)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    sh = np.roll(np.roll(lv, dy, 0), dx, 1)
                    for q in range(N):
                        cnt[..., q] += (sh == q)
            lv = np.where(cnt.max(-1) >= 5, cnt.argmax(-1), lv)
        lv = np.where(m, lv, 0)
        im_idx[m] = (lo + np.array(steps)[lv])[m]

    relevel(*SEG['water'], [1, 2, 3, 4], 0.10)
    relevel(*SEG['plant'], [1, 2, 3, 4], 0.30)
    relevel(*SEG['rock'], [1, 2, 3], 0.20)   # 石头只用 3 阶：面更大、更像石头
    relevel(*SEG['sand'], [1, 2, 3], 0.18)

    out = P[im_idx].astype(np.uint8)
    Image.fromarray(out).save(OUT)
    print('saved %s  crop=%s  colors=%d' % (OUT, crop.size,
          len(np.unique(out.reshape(-1, 3), axis=0))))


if __name__ == '__main__':
    main()
