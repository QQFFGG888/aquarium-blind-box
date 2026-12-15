#!/usr/bin/env python3
"""抽卡动画预览合成：读取 tools/shot_gacha.mjs 的中间截图，输出对照表与 GIF。

输入（shots/ 下，均被 .gitignore 的 shots/_*.png 忽略）：
  _gacc_<fx>_<rar>_<i>.png / _hold.png   2× 关键帧（720×1280）
  _ggif_<fx>_<i>.png + _ggif_<fx>_count.txt  1× 动画帧（360×640）
输出（shots/）：
  gacha-A-sheet.png / gacha-B-sheet.png   4 稀有度 × 7 关键帧 对照表（R / SR / SSR / UR 行）
  gacha-A-UR.gif / gacha-B-UR.gif         两种方案 UR 满强度动画（约 14fps）
  gacha-hero-A.png / gacha-hero-B.png     720×1280 主视觉帧（爆闪升卡 / 翻牌落定）
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'shots'
RARS = ['R', 'SR', 'SSR', 'UR']
FRAME_IDX = [0, 1, 2, 3, 4, 5, 6]          # 0.16 / 0.28 / 0.36 / 0.46 / 0.56 / 0.70 / 0.86
TILE_W, TILE_H, GAP = 225, 400, 4


def build_sheet(fx: str) -> None:
    sheet = Image.new('RGB', (len(FRAME_IDX) * TILE_W + (len(FRAME_IDX) - 1) * GAP,
                              len(RARS) * TILE_H + (len(RARS) - 1) * GAP), (8, 20, 40))
    for r, rar in enumerate(RARS):
        for c, i in enumerate(FRAME_IDX):
            p = SHOTS / f'_gacc_{fx}_{rar}_{i}.png'
            if not p.exists():
                raise SystemExit(f'missing input: {p} (run `node tools/shot_gacha.mjs` first)')
            im = Image.open(p).convert('RGB').resize((TILE_W, TILE_H), Image.LANCZOS)
            sheet.paste(im, (c * (TILE_W + GAP), r * (TILE_H + GAP)))
    sheet.save(SHOTS / f'gacha-{fx}-sheet.png')


def build_gif(fx: str) -> None:
    cnt_p = SHOTS / f'_ggif_{fx}_count.txt'
    n = int(cnt_p.read_text()) if cnt_p.exists() else 0
    frames = []
    for i in range(n):
        im = Image.open(SHOTS / f'_ggif_{fx}_{i:02d}.png').convert('RGB')
        frames.append(im.convert('P', palette=Image.ADAPTIVE, colors=128))
    if not frames:
        raise SystemExit(f'no gif frames for {fx}')
    frames[0].save(SHOTS / f'gacha-{fx}-UR.gif', save_all=True, append_images=frames[1:],
                   duration=70, loop=0, optimize=True, disposal=2)


def main() -> None:
    for fx in ['A', 'B']:
        build_sheet(fx)
        build_gif(fx)
    # 主视觉：A 取爆闪升卡中段（UR），B 取翻牌后落定（SSR）
    hero = [('A', 'UR', 4, 'gacha-hero-A.png'), ('B', 'SSR', 5, 'gacha-hero-B.png')]
    for fx, rar, i, out in hero:
        im = Image.open(SHOTS / f'_gacc_{fx}_{rar}_{i}.png').convert('RGB')
        im.save(SHOTS / out)
    print('gacha preview composed: sheets A/B, gifs A/B, heroes A/B')


if __name__ == '__main__':
    main()
