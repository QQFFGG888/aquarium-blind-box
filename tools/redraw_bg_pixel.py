# -*- coding: utf-8 -*-
"""
用【与鱼图相同的像素精度】重绘水族箱背景。

问题根因：
  鱼图是有限色阶像素画（359~2378 色，边缘清晰）；旧背景是从照片 LANCZOS 缩放而来，
  有 94685 种颜色，看起来像“照片打码”，与鱼图精度不一致。

本脚本用 PixelCore 同款思路（Oklab 感知色空间 + 有限色阶量化 + 最近邻像素块）把
用户提供的像素风参考图重绘为：
  · 有限色板（约 64 色，与鱼图同量级），色块边界清晰
  · 像素网格与鱼图一致：1 逻辑像素 = 1 画布像素，整数倍放大不糊
  · 饱和度适度降低（S 0.88）、曝光降低（亮度 0.92），但用 Oklab 保色相，不发灰
  · 石块保持原图蓝灰（不做偏色），水体保持通透

输出：web/assets/tank_bg.png (320×480 竖屏)，同时保存预览到 shots/。
"""
import colorsys
import numpy as np
from PIL import Image

SRC = "G:/workbuddy/clipboard-images/clipboard-2026-12-10T05-12-16-411Z-a8e43199.jpg"
OUT = "web/assets/tank_bg.png"
W, H = 320, 480          # 竖屏，高:宽 = 3:2
CROP_FRAC = 0.72         # 偏右竖切
PIXEL_BLOCK = 1          # 1:1 像素网格：背景与鱼共用同一像素点尺寸（320×480）
N_COLORS = 96            # 色板数：提高精度，减少色阶断层


def rgb_to_oklab(rgb):
    """sRGB(0-255) -> Oklab，感知均匀色空间，避免降饱和时发灰。"""
    r, g, b = [np.asarray(c, dtype=np.float64) / 255.0 for c in rgb]
    def lin(c):
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    R, G, B = lin(r), lin(g), lin(b)
    l = 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B
    m = 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B
    s = 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B
    l_, m_, s_ = np.cbrt(l), np.cbrt(m), np.cbrt(s)
    return (0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
            1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
            0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_)


def oklab_to_rgb(L, A, B):
    l_ = L + 0.3963377774 * A + 0.2158037573 * B
    m_ = L - 0.1055613458 * A - 0.0638541728 * B
    s_ = L - 0.0894841775 * A - 1.2914855480 * B
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    B_ = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    def enc(c):
        c = np.clip(c, 0, 1)
        return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)
    return np.stack([enc(R), enc(G), enc(B_)], axis=-1)


def main():
    src = Image.open(SRC).convert("RGB")
    crop_w = round(src.height * W / H)
    left = int((src.width - crop_w) * CROP_FRAC)
    crop = src.crop((left, 0, left + crop_w, src.height))

    # ① 降到粗像素网格再最近邻放大：像素块与鱼图同粗、边界清晰不糊
    small = crop.resize((W // PIXEL_BLOCK, H // PIXEL_BLOCK), Image.BOX)
    coarse = small.resize((W, H), Image.NEAREST)
    arr = np.asarray(coarse, dtype=np.uint8)

    # ② Oklab 空间调色：降曝光(亮度×0.99)、适度降饱和(a,b×0.88)，保色相不发灰
    L, A, B = rgb_to_oklab((arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]))
    L = np.clip(L * 0.93 + 0.012, 0, 1)   # 曝光降低，抬一点暗部避免死黑
    A = A * 0.96
    B = B * 0.96
    tuned = oklab_to_rgb(L, A, B)
    tuned8 = (np.clip(tuned, 0, 1) * 255).astype(np.uint8)

    # ③ 有限色板量化（median cut）：把连续色压到 64 色，对齐鱼图像素精度
    qimg = Image.fromarray(tuned8).quantize(colors=N_COLORS, method=Image.MEDIANCUT, dither=Image.NONE)
    out = qimg.convert("RGB")
    out.save(OUT)
    out.save("shots/bg_pixel_redraw.png")
    uniq = len(np.unique(np.asarray(out).reshape(-1, 3), axis=0))
    print(f"saved {OUT} {out.size} unique_colors={uniq}")


if __name__ == "__main__":
    main()
