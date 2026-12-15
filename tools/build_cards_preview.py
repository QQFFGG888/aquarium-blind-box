#!/usr/bin/env python3
"""卡面预览合成：从 shots/cards-*.png 截图生成全部派生产物（消除手工 PIL 步骤）。

输入（由 `node tools/shot_cards.mjs` 生成，720×1280，画布 360×640 的 2× 截图）：
  shots/cards-2x.png      R  页 1（默认选中：红绿灯）
  shots/cards-r2-2x.png   R  页 2（白云金丝）
  shots/cards-sr-2x.png   SR 页 1（暹罗斗鱼）
  shots/cards-sr2-2x.png  SR 页 2（珍珠马甲）
  shots/cards-ssr-2x.png  SSR 页（红魔鬼）
  shots/cards-ur-2x.png   UR 页（亚洲龙鱼）
  shots/_card00..23.png   全部 24 张卡面（循环选中，仅用于总览拼图；被 .gitignore 忽略）
输出（写入 shots/）：
  cards-big1.png      单张大卡 R（2× 截图裁切）
  cards-big4.png      四稀有度大卡 2×2 对比（R / SR / SSR / UR）
  cards-thumbs.png    R 页 1 的 4 张缩略卡条带（2× 截图裁切后最近邻放大 ×2）
  cards-pager.png     六页缩略卡 + 分页条对照（3 列 × 2 行：R1 R2 SR1 / SR2 SSR UR）
  cards-all.png       24 张卡面总览（6 列 × 4 行，半尺寸）
  cards-textproof.png 文字校对拼图（鱼名 / 长拉丁名 / 长原产地 / 信息盒）

坐标约定（画布 360×640 坐标 x,y → 2× 截图坐标）：任意画布点 = (60 + 2x, 36 + 2y)。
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
PAGER_TILES = ['cards-2x.png', 'cards-r2-2x.png', 'cards-sr-2x.png', 'cards-sr2-2x.png', 'cards-ssr-2x.png', 'cards-ur-2x.png']

# 大卡裁切框（2× 截图像素，对应画布 300×412 大卡 + 外扩 4px 投影）
CARD_CROP = (44, 20, 676, 876)
# 缩略卡条带裁切框（画布 360×640 绝对坐标：缩略卡 y460..552 + 分页条 y560..580 + 页码点 y584..589 + 提示 y597..608）
THUMB_BOX = (10, 444, 340, 172)
THUMB_ZOOM = 2
ALL_CARDS = 24


def canvas_crop(img: Image.Image, x: int, y: int, w: int, h: int, zoom: int) -> Image.Image:
    """按大卡局部坐标（大卡原点 = 画布 30,18）裁切 2× 截图，并用最近邻放大 zoom 倍。"""
    box = (BIG_X * SCALE + x * SCALE, BIG_Y * SCALE + y * SCALE,
           BIG_X * SCALE + (x + w) * SCALE, BIG_Y * SCALE + (y + h) * SCALE)
    c = img.crop(box)
    return c.resize((c.width * zoom, c.height * zoom), Image.NEAREST)


def page_crop(img: Image.Image, x: int, y: int, w: int, h: int) -> Image.Image:
    """按画布 360×640 绝对坐标裁切 2× 截图（保持 2× 像素）。"""
    return img.crop((x * SCALE, y * SCALE, (x + w) * SCALE, (y + h) * SCALE))


def open_shot(name: str) -> Image.Image:
    p = SHOTS / name
    if not p.exists():
        raise SystemExit(f'missing input: {p} (run `node tools/shot_cards.mjs` first)')
    return Image.open(p).convert('RGB')


def grid(tiles, cols, gap, bg, last_center=True):
    """把等尺寸 tiles 按 cols 列排成网格；末行不足时居中。"""
    w, h = tiles[0].size
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w + (cols - 1) * gap, rows * h + (rows - 1) * gap), bg)
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        in_row = min(cols, len(tiles) - r * cols)
        x0 = (cols - in_row) * (w + gap) // 2 if (last_center and r == rows - 1 and in_row < cols) else 0
        sheet.paste(t, (x0 + c * (w + gap), r * (h + gap)))
    return sheet


def main() -> None:
    shots = {n: open_shot(n) for n in TILES}
    r = shots['cards-2x.png']
    sr = shots['cards-sr-2x.png']
    ur = shots['cards-ur-2x.png']

    # 1) 单张大卡 R
    r.crop(CARD_CROP).save(SHOTS / 'cards-big1.png')

    # 2) 四稀有度大卡 2×2 对比
    tiles = [shots[n].crop(CARD_CROP) for n in TILES]
    sheet = grid(tiles, 2, 8, (12, 34, 66))
    sheet.save(SHOTS / 'cards-big4.png')

    # 3) 缩略卡条带（第 1 页 R ×4）
    c = page_crop(r, *THUMB_BOX)
    c.resize((c.width * THUMB_ZOOM, c.height * THUMB_ZOOM), Image.NEAREST).save(SHOTS / 'cards-thumbs.png')

    # 4) 分页对照：六页的缩略卡 + 分页条（3 列 × 2 行：R1 R2 SR1 / SR2 SSR UR）
    strips = [page_crop(open_shot(n), *THUMB_BOX) for n in PAGER_TILES]
    pager = grid(strips, 3, 8, (12, 34, 66), last_center=False)
    pager.save(SHOTS / 'cards-pager.png')

    # 5) 24 张卡面总览（半尺寸，6 列 × 4 行）
    mini = []
    for i in range(ALL_CARDS):
        im = open_shot(f'_card{i:02d}.png').crop(CARD_CROP)
        mini.append(im.resize((im.width // 2, im.height // 2), Image.LANCZOS))
    grid(mini, 6, 8, (12, 34, 66), last_center=False).save(SHOTS / 'cards-all.png')

    # 6) 文字校对拼图（最长鱼名 / 长拉丁名 / 长原产地 / 信息盒）
    rows = [
        (sr, 50, 202, 112, 34, 4),                       # 暹罗斗鱼 24px 鱼名 + 投影
        (open_shot('_card10.png'), 50, 202, 144, 34, 3), # 巧克力娃娃（5 字最长鱼名）
        (open_shot('_card22.png'), 30, 200, 240, 46, 2), # 黑白魟：鱼名 + 盘径 + 拉丁名
        (open_shot('_card21.png'), 30, 320, 240, 60, 2), # 七彩神仙：两行最长原产地
        (ur, 30, 320, 240, 60, 2),                       # 亚洲龙鱼：两行原产地
        (r, 28, 270, 246, 44, 2),                        # 红绿灯：水温 / 寿命 / 水层
    ]
    parts = [canvas_crop(img, *box) for img, *box in rows]
    pad = 8
    cw = max(p.width for p in parts) + pad * 2
    ch = sum(p.height for p in parts) + pad * (len(parts) + 1)
    proof = Image.new('RGB', (cw, ch), (18, 42, 76))
    y = pad
    for p in parts:
        proof.paste(p, (pad, y))
        y += p.height + pad
    proof.save(SHOTS / 'cards-textproof.png')

    print(f'cards preview composed: big1 {tiles[0].size}, big4 {sheet.size}, '
          f'thumbs {c.width * THUMB_ZOOM}x{c.height * THUMB_ZOOM}, pager {pager.size}, '
          f'all {len(mini)} cards, proof {proof.size}')


if __name__ == '__main__':
    main()
