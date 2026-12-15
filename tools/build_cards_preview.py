#!/usr/bin/env python3
"""卡面预览合成：从 shots/cards-*.png 截图生成全部派生产物（消除手工 PIL 步骤）。

输入（由 `node tools/shot_cards.mjs` 生成，720×1280，画布 360×640 的 2× 截图）：
  shots/cards-2x.png      R  卡（默认选中）
  shots/cards-sr-2x.png   SR 卡
  shots/cards-ssr-2x.png  SSR 卡
  shots/cards-ur-2x.png   UR 卡
输出（写入 shots/）：
  cards-big1.png      单张大卡 R（2× 截图裁切）
  cards-big4.png      四稀有度大卡 2×2 对比（R / SR / SSR / UR）
  cards-thumbs.png    4 张缩略卡条带（2× 截图裁切后最近邻放大 ×2）
  cards-textproof.png 文字校对拼图：SR 鱼名（×4）+ UR 原产地（×2）+ R 信息盒（×2）

坐标约定（画布 360×640 坐标 x,y → 2× 截图坐标）：
  卡片区原点 BIG_X=30, BIG_Y=18 → 屏幕 (60, 36)；任意画布点 = (60 + 2x, 36 + 2y)。
用法：
  python tools/build_cards_preview.py        # 在任意目录运行均可（按脚本位置定位项目根）
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'shots'

# 画布 → 2× 截图坐标换算参数（与 docs/card-faces/cards.js 的 BIG_X / BIG_Y 对齐）
BIG_X, BIG_Y, SCALE = 30, 18, 2

TILES = ['cards-2x.png', 'cards-sr-2x.png', 'cards-ssr-2x.png', 'cards-ur-2x.png']

# 四卡对比中每张卡的裁切框（2× 截图像素）
CARD_CROP = (44, 20, 676, 876)
# 缩略卡条带裁切框与放大倍数
THUMB_CROP = (44, 906, 726, 1120)
THUMB_ZOOM = 2


def canvas_crop(img: Image.Image, x: int, y: int, w: int, h: int, zoom: int) -> Image.Image:
    """按画布 360×640 坐标裁切 2× 截图，并用最近邻放大 zoom 倍。"""
    box = (BIG_X * SCALE + x * SCALE, BIG_Y * SCALE + y * SCALE,
           BIG_X * SCALE + (x + w) * SCALE, BIG_Y * SCALE + (y + h) * SCALE)
    c = img.crop(box)
    return c.resize((c.width * zoom, c.height * zoom), Image.NEAREST)


def open_shot(name: str) -> Image.Image:
    p = SHOTS / name
    if not p.exists():
        raise SystemExit(f'missing input: {p} (run `node tools/shot_cards.mjs` first)')
    return Image.open(p).convert('RGB')


def main() -> None:
    shots = {n: open_shot(n) for n in TILES}
    r = shots['cards-2x.png']
    sr = shots['cards-sr-2x.png']
    ur = shots['cards-ur-2x.png']

    # 1) 单张大卡 R
    r.crop(CARD_CROP).save(SHOTS / 'cards-big1.png')

    # 2) 四稀有度大卡 2×2 对比
    tiles = [shots[n].crop(CARD_CROP) for n in TILES]
    w, h = tiles[0].size
    gap = 8
    sheet = Image.new('RGB', (w * 2 + gap, h * 2 + gap), (12, 34, 66))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 2) * (w + gap), (i // 2) * (h + gap)))
    sheet.save(SHOTS / 'cards-big4.png')

    # 3) 缩略卡条带
    c = r.crop(THUMB_CROP)
    c.resize((c.width * THUMB_ZOOM, c.height * THUMB_ZOOM), Image.NEAREST).save(SHOTS / 'cards-thumbs.png')

    # 4) 文字校对拼图（SR 鱼名 / UR 原产地 / R 信息盒）
    a = canvas_crop(sr, 50, 202, 112, 34, 4)      # 暹罗斗鱼 24px + 投影
    b = canvas_crop(ur, 30, 320, 240, 60, 2)      # 原产地两行长句
    c2 = canvas_crop(r, 28, 270, 246, 44, 2)      # 水温 / 寿命 / 水层
    pad = 8
    cw = max(a.width, b.width, c2.width) + pad * 2
    ch = a.height + b.height + c2.height + pad * 4
    proof = Image.new('RGB', (cw, ch), (18, 42, 76))
    proof.paste(a, (pad, pad))
    proof.paste(b, (pad, pad * 2 + a.height))
    proof.paste(c2, (pad, pad * 3 + a.height + b.height))
    proof.save(SHOTS / 'cards-textproof.png')

    print(f'cards preview composed: big1 {r.crop(CARD_CROP).size}, big4 {sheet.size}, '
          f'thumbs {c.width * THUMB_ZOOM}x{c.height * THUMB_ZOOM}, proof {proof.size}')


if __name__ == '__main__':
    main()
