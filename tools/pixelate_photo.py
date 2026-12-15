# -*- coding: utf-8 -*-
"""把原始照片像素网格化 —— 1 照片像素 = 1 美术像素，全程零重采样。

像素尺寸对齐：
  缸体画布 320×448（原生），CSS 上按 2× 显示（640×896）；
  鱼精灵 84×52（原生），同样按 2× 绘制。
  → 背景 1 美术像素 与 鱼 1 精灵像素，在屏幕上都是 2×2 画布像素，完全一致。

用法：
  python tools/pixelate_photo.py <照片> [x0] [y0] [色数] [色彩来源]
    色彩来源 palette = 用项目调色板；adaptive = 从照片自取（默认）
输出：web/assets/tank_bg.png（320×448）
"""
import sys
import numpy as np
import cv2
from PIL import Image
sys.path.insert(0, 'tools')
from palette import RAMPS, hex2rgb

OUT = "web/assets/tank_bg.png"
W, H = 640, 896
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0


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
    src = sys.argv[1]
    x0 = int(sys.argv[2]) if len(sys.argv) > 2 else 540
    y0 = int(sys.argv[3]) if len(sys.argv) > 3 else 45
    ncol = int(sys.argv[4]) if len(sys.argv) > 4 else 48
    cs = sys.argv[5] if len(sys.argv) > 5 else 'adaptive'

    im = Image.open(src).convert('RGB')
    sw, sh = im.size
    # 640×896 的原生区域在原图里取不满（原图只有 523 高），
    # 所以先按同比例裁一块，再放大到画布尺寸 —— 放大发生在上色之前，最终仍是 1 画布像素 = 1 点
    cw = int(round(sh * W / H))
    cx = int(max(0, min(sw - cw, x0 - cw / 2)))   # x0 传的是「画面中心」的横坐标
    crop = im.crop((cx, 0, cx + cw, sh)).resize((W, H), Image.LANCZOS)
    a = np.array(crop)

    # 轻微保边平滑：照片噪点会让抖动乱跳
    sm = cv2.bilateralFilter(a, 9, 40, 9)
    # 降一点饱和：水族灯下绿得发荧光，会和界面配色打架
    hsv = cv2.cvtColor(sm, cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[..., 1] *= float(sys.argv[6]) if len(sys.argv) > 6 else 0.92
    sm = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB)
    lab = to_lab(sm.astype(np.float32)).reshape(-1, 3)
    bae = np.tile(B4, (H // 4 + 1, W // 4 + 1))[:H, :W].reshape(-1)

    if cs == 'palette':
        cols = []
        for k in ('water', 'rock', 'plant', 'sand', 'surface'):
            for h in RAMPS[k]:
                cols.append(hex2rgb(h))
        P = np.array(cols, np.float32)
        labp = to_lab(P)
    else:
        q = crop.quantize(colors=ncol, method=Image.MEDIANCUT, dither=Image.NONE)
        P = np.array(q.getpalette()[:ncol * 3], np.uint8).reshape(-1, 3).astype(np.float32)
        labp = to_lab(P)
        ncol = len(P)

    d = (((lab[:, None, :] - labp[None, :, :]) ** 2) * np.array([1.0, 1.5, 1.5])).sum(2)
    order = np.argsort(d, axis=1)
    k1, k2 = order[:, 0], order[:, 1]
    d1 = np.take_along_axis(d, k1[:, None], 1)[:, 0]
    d2 = np.take_along_axis(d, k2[:, None], 1)[:, 0]
    w = np.clip(d1 / np.maximum(d1 + d2, 1e-6), 0, 0.5) * 2.0
    # 只在两色真正打平时抖动 → 交界处棋盘，其余纯色（原则 3）
    idx = np.where(bae < np.clip((w - 0.90) / 0.10, 0, 1) * 0.5, k2, k1)

    # ── 去噪：让画面纯净 ──
    im_idx = idx.reshape(H, W).astype(np.int32)
    NP = len(P)
    for _ in range(2):
        cnt = np.zeros((H, W, NP), np.int16)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                sh = np.roll(np.roll(im_idx, dy, 0), dx, 1)
                for q in np.unique(sh):
                    cnt[..., q] += (sh == q)
        im_idx = np.where(cnt.max(-1) >= 5, cnt.argmax(-1), im_idx)
    for _ in range(3):
        merged = 0
        for v in np.unique(im_idx):
            m = (im_idx == v).astype(np.uint8)
            n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= 32:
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
    idx = im_idx.reshape(-1)

    out = P[idx].astype(np.uint8).reshape(H, W, 3)
    Image.fromarray(out).save(OUT)
    print('saved %s  crop=(%d,0,%d,%d)  色数=%d  来源=%s'
          % (OUT, int(cx), int(cx + cw), int(crop.height),
             len(np.unique(out.reshape(-1, 3), axis=0)), cs))


if __name__ == '__main__':
    main()
