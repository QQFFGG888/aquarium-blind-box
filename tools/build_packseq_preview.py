# -*- coding: utf-8 -*-
"""合成抽卡六镜动画预览：shots/packseq-sheet.png（3×2 关键帧总览）+ shots/packseq.gif（循环预览）
输入：shots/packseq-k0..5.png（720×1280 关键帧）、shots/_seq_fNN.png（GIF 帧，按序号）
"""
import os, glob
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'shots')
BG = (8, 14, 24)

def main():
    # 1) 3×2 关键帧总览（每帧缩至 300×533）
    W, H = 300, 533
    GAP = 8
    sheet = Image.new('RGB', (W * 3 + GAP * 2, H * 2 + GAP), BG)
    for i in range(6):
        im = Image.open(os.path.join(SHOTS, f'packseq-k{i}.png')).convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, ((i % 3) * (W + GAP), (i // 3) * (H + GAP)))
    sheet.save(os.path.join(SHOTS, 'packseq-sheet.png'))

    # 2) GIF（240×427，70ms/帧，循环）
    files = sorted(glob.glob(os.path.join(SHOTS, '_seq_f*.png')))
    if files:
        frames = [Image.open(f).convert('RGB').resize((240, 427), Image.LANCZOS) for f in files]
        frames[0].save(os.path.join(SHOTS, 'packseq.gif'), save_all=True, append_images=frames[1:],
                       duration=[70] * len(frames), loop=0, optimize=True)
    print('packseq preview ok', len(files), 'gif frames')

if __name__ == '__main__':
    main()
