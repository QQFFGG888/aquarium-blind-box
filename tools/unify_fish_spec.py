# -*- coding: utf-8 -*-
"""统一鱼类像素规格 v3（水族箱等效显示体长）

规格（所有鱼种强制一致，后续新鱼必须遵守）：
  - 画布：CANVAS_W × CANVAS_H = 84 × 52（含透明留白，图形居中）
  - 像素密度：1 精灵像素 = 1 画布像素（水族箱 1:1 绘制，不缩放，像素点大小完全一致）
  - 屏幕显示长度：按「等效显示体长」规则换算（仅影响显示，不改实际体长数据）：
        <5 cm            → 5 cm   （3–4 cm 小型鱼，含 <5 边界）
        5–20 cm          → 10 cm  （5–10 cm 与 >10–20 cm 均显示 10 cm，含 5/10/20 边界）
        >20 且 ≤30 cm    → 15 cm
        >30 cm           → 20 cm
        手动覆盖：chromobotia-macracanthus（三间鼠，40 cm）→ 10 cm（后续手动优化在此追加）
    显示像素 = 等效显示体长 × 4 px → 20 / 40 / 60 / 80 px（最小:最大 = 1:4）
  - 高 ≤ 51（画布 52 高仅留 1px 边）；长宽比按原图保持（黑白魟俯视竖图旋转 90° 横向绘制）

来源图：assets/ref/*.s.png
输出：web/fish/*.png + web/fish/sizes.json
"""
import os
import json
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

# 个别鱼种重绘增艳（只对这些鱼种生效；其余走原管线）
BOOST = {
    'mikrogeophagus-ramirezi': {'sat': 1.35, 'bri': 1.06, 'con': 1.12, 'blue': 0.6, 'warm': 0.18, 'colors': 24, 'sharp': 60},
    'tanichthys-albonubes': {'sat': 1.36, 'bri': 1.07, 'con': 1.10, 'red': 0.45, 'blue': 0.42, 'warm': 0.14, 'colors': 24, 'sharp': 64},
    # ── 扩充 26 种：与原图偏灰/偏暗对应的增艳项 ──
    'melanotaenia-praecox': {'sat': 1.24, 'bri': 1.04, 'con': 1.08, 'blue': 0.34, 'warm': 0.14},
    'trichopodus-trichopterus': {'sat': 1.26, 'bri': 1.05, 'con': 1.08, 'blue': 0.34},
    'ancistrus-cirrhosus': {'sat': 1.30, 'bri': 1.05, 'con': 1.12, 'warm': 0.22},
    'arapaima-gigas': {'sat': 1.24, 'bri': 1.07, 'con': 1.10, 'warm': 0.12},
    'pangasianodon-hypophthalmus': {'sat': 1.14, 'bri': 1.04, 'con': 1.06, 'blue': 0.15},
}


def boost_hsv(rgb, opt):
    arr = np.asarray(rgb.convert('RGB')).astype(float) / 255.0
    hsv = np.array(Image.fromarray((arr * 255).astype('uint8')).convert('HSV')).astype(float) / 255.0
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    blue = np.exp(-((h - 0.56) / 0.10) ** 2)
    warm = np.exp(-((h - 0.13) / 0.06) ** 2)
    red = np.exp(-((np.minimum(h, 1 - h) - 0.02) / 0.05) ** 2)   # 红色尾鳍/背鳍斑（色相跨 0 环绕）
    s2 = np.clip(s * opt['sat'] * (1 + opt.get('blue', 0) * blue + opt.get('warm', 0) * warm + opt.get('red', 0) * red), 0, 1)
    v2 = np.clip(v * opt['bri'] * (1 + 0.06 * warm), 0, 1)
    out = np.stack([h, s2, v2], axis=-1)
    rgb2 = Image.fromarray((out * 255).astype('uint8'), 'HSV').convert('RGB')
    return ImageEnhance.Contrast(rgb2).enhance(opt['con'])

SRC = 'assets/ref'
OUT = 'web/fish'
os.makedirs(OUT, exist_ok=True)

CANVAS_W, CANVAS_H = 84, 52
PAD = 2
MAX_W, MAX_H = CANVAS_W - PAD * 2, CANVAS_H - 1   # 80 × 51（长 80px = 20cm 等效显示体长的上限）

NCOLORS = 24
ALPHA_CUT = 96

# 真实体长（cm）：决定画布内占多大，仅影响占用像素，不影响像素点大小
BODY_CM = {
    'paracheirodon-innesi': 3.0,
    'paracheirodon-axelrodi': 3.5,
    'hoplisoma-panda': 5.0,
    'hypancistrus-zebra': 7.0,
    'betta-splendens': 6.5,
    'amphilophus-citrinellus': 35.0,
    'scleropages-formosus': 90.0,
    'carinotetraodon-travancoricus': 3.5,
    'potamotrygon-leopoldi': 40.0,
    'carassius-auratus': 10.0,
    'danio-rerio': 3.8,
    'poecilia-reticulata': 6.0,
    'astronotus-ocellatus': 35.0,
    'symphysodon-aequifasciatus': 13.7,
    'tanichthys-albonubes': 4.0,
    'trigonostigma-heteromorpha': 5.0,
    'hyphessobrycon-pulchripinnis': 4.0,
    'xiphophorus-maculatus': 5.0,
    'trichopodus-leerii': 12.0,
    'trichogaster-lalius': 9.5,
    'mikrogeophagus-ramirezi': 4.0,
    'chromobotia-macracanthus': 40.0,
    'pterophyllum-scalare': 10.5,
    'phractocephalus-hemioliopterus': 60.0,
    # ── 扩充新增 26 种（与 data.js 的 size 数值一致）──
    'hemigrammus-bleheri': 6.0,
    'gymnocorymbus-ternetzi': 6.0,
    'poecilia-sphenops': 8.0,
    'melanotaenia-praecox': 8.0,
    'corydoras-aeneus': 7.0,
    'otocinclus-vittatus': 5.0,
    'trichopodus-trichopterus': 15.0,
    'puntigrus-tetrazona': 7.0,
    'sahyadria-denisonii': 15.0,
    'danio-margaritatus': 3.0,
    'pseudomugil-furcatus': 5.0,
    'kryptopterus-vitreolus': 8.0,
    'ancistrus-cirrhosus': 15.0,
    'pangio-kuhlii': 10.0,
    'maylandia-zebra': 12.0,
    'carassius-auratus-ranchu': 15.0,
    'pterophyllum-altum': 20.0,
    'cyphotilapia-frontosa': 35.0,
    'panaque-nigrolineatus': 40.0,
    'apteronotus-albifrons': 50.0,
    'osphronemus-goramy': 45.0,
    'pangasianodon-hypophthalmus': 130.0,
    'cyprinus-rubrofuscus': 90.0,
    'carassius-auratus-telescope': 15.0,
    'potamotrygon-motoro': 50.0,
    'arapaima-gigas': 300.0,
}

# ── 水族箱屏幕显示长度：实际体长 → 等效显示体长（仅用于屏幕显示，不改 data.js 的实际体长数据）──
# 规则（边界清晰）：<5 cm → 5；5–20 cm（5–10 与 >10–20 均显示 10）→ 10；>20 且 ≤30 cm → 15；>30 cm → 20
# 手动覆盖（与 web/data.js 的 DISPLAY_CM_OVERRIDE 保持一致）：
DISPLAY_CM_OVERRIDE = {
    'chromobotia-macracanthus': 10,   # 三间鼠：实际约 40 cm，手动指定显示 10 cm（40px）
}
# 显示像素 = 等效显示体长 × 4：5/10/15/20 cm → 20/40/60/80 px；最小鱼 : 最大鱼 = 1 : 4
DISPLAY_PX_PER_CM = 4
def display_cm(cm, name=None):
    if name and name in DISPLAY_CM_OVERRIDE: return DISPLAY_CM_OVERRIDE[name]
    if cm < 5: return 5        # 小于 5 cm → 5 cm 等效（20px）
    if cm <= 20: return 10     # 5–10 cm → 10 cm；大于 10 至 20 cm（含 20）→ 10 cm 等效（40px）
    if cm <= 30: return 15     # 大于 20 至 30 cm（含 30）→ 15 cm 等效（60px）
    return 20                  # 大于 30 cm → 20 cm 等效（80px）

def target_width(cm, name=None):
    """鱼体在画布内的显示宽度（px）= 等效显示体长 × 4"""
    return display_cm(cm, name) * DISPLAY_PX_PER_CM


def process(name):
    im = Image.open(f'{SRC}/{name}.s.png').convert('RGBA')
    a = im.getchannel('A')
    solid = a.point(lambda v: 255 if v >= 110 else 0)
    bbox = solid.getbbox()
    if bbox:
        im = im.crop(bbox)
    if name in ('potamotrygon-leopoldi', 'potamotrygon-motoro'):
        # 魟鱼参考图是俯视竖图（圆盘 + 长尾）：旋转 90° 让尾部朝右、鱼头朝左（与其它鱼原生朝左一致），
        # 从而能按 80px 显示长度横向游动（旋转后 256×157 → 80×49）。
        im = im.rotate(90, expand=True)

    w0, h0 = im.size
    tw = min(MAX_W, target_width(BODY_CM[name], name))
    th = max(6, round(tw * h0 / w0))
    if th > MAX_H:
        th = MAX_H
        tw = max(6, round(th * w0 / h0))

    opt = BOOST.get(name)
    src_im = im
    if opt:
        rgb = boost_hsv(im.convert('RGB'), opt)
        src_im = rgb.convert('RGBA'); src_im.putalpha(im.getchannel('A'))
    small = src_im.resize((tw, th), Image.LANCZOS)

    # 边缘去羽化：alpha 二值化，半透明像素吸附最近实心像素颜色
    src_a = small.getchannel('A')
    core = src_a.point(lambda v: 255 if v >= 200 else 0)
    rgb = small.convert('RGB')
    keep = src_a.point(lambda v: 255 if v >= ALPHA_CUT else 0)

    body = Image.new('RGBA', (tw, th))
    op, cp, rp, kp = body.load(), core.load(), rgb.load(), keep.load()
    for y in range(th):
        for x in range(tw):
            if not kp[x, y]:
                op[x, y] = (0, 0, 0, 0)
                continue
            r, g, b = rp[x, y]
            if not cp[x, y]:
                best, bd = None, 1e9
                for dy in range(-3, 4):
                    for dx in range(-3, 4):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < tw and 0 <= ny < th and cp[nx, ny]:
                            d = dx * dx + dy * dy
                            if d < bd:
                                bd, best = d, rp[nx, ny]
                if best:
                    r, g, b = best
            op[x, y] = (r, g, b, 255)

    # 有限调色板量化（只量化前景）
    alpha = body.getchannel('A')
    ncol = opt.get('colors', NCOLORS) if opt else NCOLORS
    q = body.convert('RGB').quantize(colors=ncol, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    sharp = opt.get('sharp', 80) if opt else 80
    q = q.filter(ImageFilter.UnsharpMask(radius=0.6, percent=sharp, threshold=3))
    q.putalpha(alpha)

    # 统一贴到固定画布中心（不缩放，保持像素网格）
    canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    canvas.alpha_composite(q, ((CANVAS_W - tw) // 2, (CANVAS_H - th) // 2))
    canvas.save(f'{OUT}/{name}.png')
    return tw, th


if __name__ == '__main__':
    sizes = {}
    for name in BODY_CM:
        tw, th = process(name)
        sizes[name] = {'w': CANVAS_W, 'h': CANVAS_H, 'bodyW': tw, 'bodyH': th,
                       'displayCm': display_cm(BODY_CM[name], name), 'displayPx': target_width(BODY_CM[name], name)}
        print(f'{name:32s} body {tw}×{th} -> canvas {CANVAS_W}×{CANVAS_H}')
    with open(f'{OUT}/sizes.json', 'w', encoding='utf-8') as fp:
        json.dump({
            'spec': {'canvasW': CANVAS_W, 'canvasH': CANVAS_H,
                     'cardScale': 2, 'tankScale': 1, 'px': '1 sprite px = 1 canvas px',
                     'displayRule': '<5cm->5cm; 5-20cm->10cm (5-10cm and >10-20cm -> 10cm); >20-30cm->15cm; >30cm->20cm; override chromobotia-macracanthus->10cm; displayPx = displayCm*4 (20/40/60/80)'},
            'sizes': sizes,
        }, fp, ensure_ascii=False, indent=1)
    print('saved sizes.json (FISH_SPEC v3: <5->5, 5-20->10, override 三间鼠->10, 显示体长 20/40/60/80px)')
