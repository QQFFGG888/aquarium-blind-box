# -*- coding: utf-8 -*-
"""鱼图重制 v4：分段压缩的【等效显示体长】 + 清晰像素艺术风
- 只改变屏幕显示长度，不改 data/fish.json 里的真实体长数据。
- 分段规则（真实体长 cm → 等效显示体长 cm），边界清晰、左开右闭：
      3–5        → 5
      (5, 10]    → 原值（当前尺寸）
      (10, 20]   → 10
      (20, 30]   → 15
      >30        → 20
  最小等效 5cm、最大 20cm，显示长度差距正好 4 倍，观感协调。
- 等效体长线性映射到像素（DISPLAY_PX_PER_CM），小鱼约 45px、大鱼约 180px，
  都在 320×568 画布内，且严格保持 4:1 的比例关系。
- 竖构图（魟鱼俯视）按高度约束并单独限高，避免长尾被拉得过长。
- 从原始 .s.png 重采样，裁掉羽化边；alpha 二值化；有限调色板量化。
"""
import os
import json
from PIL import Image, ImageFilter

SRC = 'assets/ref'
OUT = 'web/fish'
os.makedirs(OUT, exist_ok=True)

# ── 尺寸校准：以红绿灯为基准的真实体长（cm） ──
# 数据来源：data/fish.json（peekfish 抓取）+ 黑白魟取权威盘径 40cm（FishBase/EOL/百度百科一致）。
BODY_CM = {
    'paracheirodon-innesi': 3.0,        # 红绿灯（基准）
    'paracheirodon-axelrodi': 3.5,      # 宝莲灯
    'hoplisoma-panda': 5.0,             # 熊猫鼠
    'hypancistrus-zebra': 7.0,          # 熊猫异型
    'betta-splendens': 6.5,             # 暹罗斗鱼
    'amphilophus-citrinellus': 35.0,    # 红魔鬼
    'scleropages-formosus': 90.0,       # 亚洲龙鱼
    'carinotetraodon-travancoricus': 3.5,  # 巧克力娃娃
    'potamotrygon-leopoldi': 40.0,      # 黑白魟（盘径）
    'carassius-auratus': 10.0,          # 金鱼
}
DISPLAY_PX_PER_CM = 9.0        # 等效显示体长 → 像素：5cm→45px, 20cm→180px（严格 4:1）
MAX_W, MAX_H = 190, 180        # 画布 320×568 内的安全上限
# 俯视魟鱼（竖图含长尾）：圆盘按高度约束，单独限高避免长尾突兀。
HEIGHT_CAP = {'potamotrygon-leopoldi': 112}


def display_cm(actual_cm):
    """真实体长 → 等效显示体长（cm）。分段左开右闭，边界清晰。"""
    v = float(actual_cm)
    if v <= 5:      return 5.0          # 3–5cm（含端点）
    if v <= 10:     return v            # 大于5 至 10cm：当前尺寸
    if v <= 20:     return 10.0         # 大于10 至 20cm
    if v <= 30:     return 15.0         # 大于20 至 30cm
    return 20.0                          # 大于30cm

NCOLORS = 24          # 有限调色板：色块清晰又有层次
ALPHA_CUT = 96        # alpha 阈值：低于此视为背景
EDGE_KEEP = 150       # 边缘保留阈值：半透明但接近实体的像素保留


def process(name):
    im = Image.open(f'{SRC}/{name}.s.png').convert('RGBA')
    a = im.getchannel('A')

    # 1) 用较高阈值裁掉羽化边，只留实体区域
    solid = a.point(lambda v: 255 if v >= 110 else 0)
    bbox = solid.getbbox()
    if bbox:
        im = im.crop(bbox)

    w0, h0 = im.size
    # 真实体长 → 等效显示体长 → 像素（分段压缩 + 线性）；横构图按宽度约束，竖构图（魟）按高度约束
    equiv = display_cm(BODY_CM[name])
    length_px = DISPLAY_PX_PER_CM * equiv
    if w0 >= h0:
        tw = int(max(30, min(length_px, MAX_W)))
        th = max(6, round(tw * h0 / w0))
    else:
        cap = HEIGHT_CAP.get(name, MAX_H)
        th = int(max(30, min(length_px, cap)))
        tw = max(6, round(th * w0 / h0))

    # 2) 高质量降采样到目标尺寸（保留纹理）
    small = im.resize((tw, th), Image.LANCZOS)
    px = small.load()

    # 3) 边缘去羽化（不改变形状）：alpha 二值化保留鱼的通透鳍形，
    #    但把每个保留像素的 RGB 吸附到"最近的全实心像素"的颜色，
    #    去掉半透明混合带来的灰蓝边，同时不填充鳍的镂空。
    src_a = small.getchannel('A'); sp = src_a.load()
    # 全实心参考：alpha >= 200 视为颜色可靠的源
    core = src_a.point(lambda v: 255 if v >= 200 else 0); cp = core.load()
    rgb = small.convert('RGB'); rp = rgb.load()
    # 保留形状：alpha >= ALPHA_CUT
    keep = src_a.point(lambda v: 255 if v >= ALPHA_CUT else 0); kp = keep.load()

    out = Image.new('RGBA', (tw, th))
    op = out.load()
    for y in range(th):
        for x in range(tw):
            if not kp[x, y]:
                op[x, y] = (0, 0, 0, 0); continue
            r, g, b = rp[x, y]
            if not cp[x, y]:
                # 半透明像素：找最近实心像素的颜色吸附
                best = None; bd = 1e9
                for dy in range(-3, 4):
                    for dx in range(-3, 4):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < tw and 0 <= ny < th and cp[nx, ny]:
                            d = dx * dx + dy * dy
                            if d < bd: bd = d; best = rp[nx, ny]
                if best: r, g, b = best
            op[x, y] = (r, g, b, 255)

    # 4) 有限调色板量化：只量化不透明前景，避免色块混乱
    alpha = out.getchannel('A')
    fg = out.convert('RGB')
    q = fg.quantize(colors=NCOLORS, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    q.putalpha(alpha)

    # 5) 轻度锐化，强化像素色块边界（不引入模糊）
    q = q.filter(ImageFilter.UnsharpMask(radius=0.6, percent=80, threshold=3))
    q.putalpha(alpha)

    q.save(f'{OUT}/{name}.png')
    return tw, th


if __name__ == '__main__':
    sizes = {}
    for name in BODY_CM:
        tw, th = process(name)
        sizes[name] = {'w': tw, 'h': th}
        print(f'{name}: {tw}x{th}  ({BODY_CM[name]}cm → 显示 {display_cm(BODY_CM[name])}cm)')
    # 同步尺寸表，供验证脚本/外部工具读取
    with open(f'{OUT}/sizes.json', 'w', encoding='utf-8') as fp:
        json.dump(sizes, fp, ensure_ascii=False, indent=1)
    print('saved', f'{OUT}/sizes.json')
