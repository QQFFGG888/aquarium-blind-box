# -*- coding: utf-8 -*-
"""卡面用鱼图：从 assets/ref/*.s.png（淡水鱼网站实拍抠图）重新转绘像素画，输出两档：
  docs/card-faces/fish/big_<id>.png   大卡画窗用（内容宽 128–196 px）
  docs/card-faces/fish/thumb_<id>.png 缩略卡用（内容宽 38–56 px）
步骤：按 alpha 裁实体 → LANCZOS 降采样到目标像素 → alpha 二值保留鳍形 + 半透明边吸附邻近实色
     → 有限调色板量化（无抖动）→ 大图轻度锐化。"""
import os
from PIL import Image, ImageFilter

SRC = 'assets/ref'
OUT = 'docs/card-faces/fish'
FISH = {
    'paracheirodon-innesi': {'big': 128, 'thumb': 34},
    'betta-splendens': {'big': 134, 'thumb': 38},
    'amphilophus-citrinellus': {'big': 152, 'thumb': 42},
    'scleropages-formosus': {'big': 196, 'thumb': 46},
}


def convert(name, tw, ncolors):
    im = Image.open(f'{SRC}/{name}.s.png').convert('RGBA')
    a = im.getchannel('A')
    solid = a.point(lambda v: 255 if v >= 110 else 0)
    bbox = solid.getbbox()
    if bbox:
        im = im.crop(bbox)
    w0, h0 = im.size
    th = max(6, round(tw * h0 / w0))
    small = im.resize((tw, th), Image.LANCZOS)

    src_a = small.getchannel('A')
    keep = src_a.point(lambda v: 255 if v >= 96 else 0)
    core = src_a.point(lambda v: 255 if v >= 200 else 0)
    kp, cp = keep.load(), core.load()
    rgb = small.convert('RGB')
    rp = rgb.load()
    out = Image.new('RGBA', (tw, th))
    op = out.load()
    for y in range(th):
        for x in range(tw):
            if not kp[x, y]:
                op[x, y] = (0, 0, 0, 0)
                continue
            r, g, b = rp[x, y]
            if not cp[x, y]:
                best = None
                bd = 1e9
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < tw and 0 <= ny < th and cp[nx, ny]:
                            d = dx * dx + dy * dy
                            if d < bd:
                                bd = d
                                best = rp[nx, ny]
                if best:
                    r, g, b = best
            op[x, y] = (r, g, b, 255)

    alpha = out.getchannel('A')
    q = out.convert('RGB').quantize(colors=ncolors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    if tw >= 100:
        q = q.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70, threshold=3))
    q.putalpha(alpha)
    return q, tw, th


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, sz in FISH.items():
        big, bw, bh = convert(name, sz['big'], 32)
        big.save(f'{OUT}/big_{name}.png')
        thumb, tw, th = convert(name, sz['thumb'], 20)
        thumb.save(f'{OUT}/thumb_{name}.png')
        print(f'{name}: big {bw}x{bh}  thumb {tw}x{th}')
