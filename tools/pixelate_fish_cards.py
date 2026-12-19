# -*- coding: utf-8 -*-
"""卡面用鱼图：从 assets/ref/*.s.png（淡水鱼网站实拍抠图）重新转绘像素画，输出两档：
  docs/card-faces/fish/big_<id>.png   大卡画窗用（宽 76–196 px，高 ≤136 px 画窗）
  docs/card-faces/fish/thumb_<id>.png 缩略卡用（宽 20–46 px，高 ≤34 px 画窗）
当前 50 种鱼（R 15 / SR 15 / SSR 12 / UR 8），表按卡面顺序排列。
步骤：按 alpha 裁实体 → LANCZOS 降采样到目标像素 → alpha 二值保留鳍形 + 半透明边吸附邻近实色
     → 有限调色板量化（无抖动）→ 大图轻度锐化。"""
import os
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

# 个别鱼种重绘增艳（只对这些鱼种生效；其余走原管线）：提升饱和度/亮度，蓝色珠点与金黄体色分别加权
BOOST = {
    'mikrogeophagus-ramirezi': {'sat': 1.45, 'bri': 1.06, 'con': 1.16, 'blue': 0.5, 'warm': 0.18, 'colors': 52, 'tcolors': 24, 'sharp': 60},
    # 白云金丝（中国原生）：原图偏灰米色 —— 整体提饱和，红色尾/背斑（red）与蓝绿荧光带（blue）分别加权，银蓝侧线保留
    'tanichthys-albonubes': {'sat': 1.40, 'bri': 1.07, 'con': 1.12, 'red': 0.45, 'blue': 0.42, 'warm': 0.14, 'colors': 40, 'tcolors': 24, 'sharp': 64},
    # ── 扩充 26 种：原图偏灰/偏暗者增艳（其余走原管线）──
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
    blue = np.exp(-((h - 0.56) / 0.10) ** 2)      # 青蓝珠点
    warm = np.exp(-((h - 0.13) / 0.06) ** 2)      # 金黄体色
    red = np.exp(-((np.minimum(h, 1 - h) - 0.02) / 0.05) ** 2)   # 红色尾鳍/背鳍斑（色相跨 0 环绕）
    s2 = np.clip(s * opt['sat'] * (1 + opt.get('blue', 0) * blue + opt.get('warm', 0) * warm + opt.get('red', 0) * red), 0, 1)
    v2 = np.clip(v * opt['bri'] * (1 + 0.06 * warm), 0, 1)
    out = np.stack([h, s2, v2], axis=-1)
    rgb2 = Image.fromarray((out * 255).astype('uint8'), 'HSV').convert('RGB')
    return ImageEnhance.Contrast(rgb2).enhance(opt['con'])

SRC = 'assets/ref'
OUT = 'docs/card-faces/fish'
FISH = {
    # 按卡面顺序（R 15 / SR 15 / SSR 12 / UR 8）；big 控制在画窗 244×136 内，thumb 控制在 46×34 内
    # ── 既有 24 种（不改动）──
    'paracheirodon-innesi': {'big': 128, 'thumb': 34},        # R   红绿灯
    'danio-rerio': {'big': 156, 'thumb': 36},                # R   斑马鱼
    'poecilia-reticulata': {'big': 140, 'thumb': 36},        # R   孔雀鱼
    'hoplisoma-panda': {'big': 130, 'thumb': 34},            # R   熊猫鼠
    'tanichthys-albonubes': {'big': 142, 'thumb': 36},       # SSR 白云金丝（中国原生）
    'trigonostigma-heteromorpha': {'big': 138, 'thumb': 36}, # R   三角灯
    'hyphessobrycon-pulchripinnis': {'big': 138, 'thumb': 36},  # R 柠檬灯
    'xiphophorus-maculatus': {'big': 142, 'thumb': 36},      # R   月光鱼
    'betta-splendens': {'big': 134, 'thumb': 38},            # SR  暹罗斗鱼
    'paracheirodon-axelrodi': {'big': 132, 'thumb': 34},     # SR  宝莲灯
    'carinotetraodon-travancoricus': {'big': 140, 'thumb': 36},  # SR 巧克力娃娃
    'carassius-auratus': {'big': 144, 'thumb': 36},          # SSR 金鱼（中国原生）
    'trichopodus-leerii': {'big': 148, 'thumb': 40},         # SR  珍珠马甲
    'trichogaster-lalius': {'big': 140, 'thumb': 38},        # SR  丽丽鱼
    'mikrogeophagus-ramirezi': {'big': 140, 'thumb': 38},    # SR  荷兰凤凰
    'chromobotia-macracanthus': {'big': 152, 'thumb': 40},   # SR  三间鼠
    'amphilophus-citrinellus': {'big': 152, 'thumb': 42},    # SSR 红魔鬼
    'astronotus-ocellatus': {'big': 168, 'thumb': 42},       # SSR 地图鱼
    'hypancistrus-zebra': {'big': 140, 'thumb': 36},         # SSR 斑马异型
    'pterophyllum-scalare': {'big': 118, 'thumb': 30},       # SSR 神仙鱼（高身：控高 ≤136）
    'scleropages-formosus': {'big': 196, 'thumb': 46},       # UR  亚洲龙鱼
    'potamotrygon-leopoldi': {'big': 76, 'thumb': 20},       # UR  黑白魟（竖图：盘体近圆，尾细长）
    'symphysodon-aequifasciatus': {'big': 132, 'thumb': 30}, # UR  七彩神仙（近方形，控高 ≤136）
    'phractocephalus-hemioliopterus': {'big': 180, 'thumb': 44},  # UR 红尾鲶（大型鲶鱼）
    # ── 扩充新增 26 种 ──
    # R（8）
    'hemigrammus-bleheri': {'big': 138, 'thumb': 36},        # R   红鼻剪刀
    'gymnocorymbus-ternetzi': {'big': 128, 'thumb': 32},     # R   黑裙鱼
    'poecilia-sphenops': {'big': 142, 'thumb': 38},          # R   玛丽鱼
    'melanotaenia-praecox': {'big': 142, 'thumb': 38},       # R   电光美人
    'corydoras-aeneus': {'big': 130, 'thumb': 34},           # R   咖啡鼠
    'otocinclus-vittatus': {'big': 136, 'thumb': 36},        # R   小精灵鱼
    'trichopodus-trichopterus': {'big': 140, 'thumb': 34},   # R   蓝曼龙
    'puntigrus-tetrazona': {'big': 124, 'thumb': 34},        # R   虎皮鱼（高身控高）
    # SR（8）
    'sahyadria-denisonii': {'big': 158, 'thumb': 38},        # SR  一眉道人
    'danio-margaritatus': {'big': 132, 'thumb': 36},         # SR  火翅金钻灯
    'pseudomugil-furcatus': {'big': 136, 'thumb': 34},       # SR  霓虹燕子
    'kryptopterus-vitreolus': {'big': 146, 'thumb': 38},     # SR  玻璃猫
    'ancistrus-cirrhosus': {'big': 148, 'thumb': 38},        # SR  黄金大胡子
    'pangio-kuhlii': {'big': 220, 'thumb': 44},              # SR  蛇仔鱼（细长）
    'maylandia-zebra': {'big': 142, 'thumb': 38},            # SR  斑马雀
    'carassius-auratus-ranchu': {'big': 128, 'thumb': 32},   # SR  兰寿金鱼
    # SSR（6）
    'pterophyllum-altum': {'big': 94, 'thumb': 24},          # SSR 埃及神仙（高身：控高）
    'cyphotilapia-frontosa': {'big': 156, 'thumb': 40},      # SSR 皇冠六间
    'panaque-nigrolineatus': {'big': 166, 'thumb': 40},      # SSR 金线皇冠豹
    'apteronotus-albifrons': {'big': 176, 'thumb': 40},      # SSR 黑魔鬼（细长）
    'osphronemus-goramy': {'big': 160, 'thumb': 40},         # SSR 招财鱼
    'pangasianodon-hypophthalmus': {'big': 184, 'thumb': 42}, # SSR 汗鲨
    # UR（4）
    'cyprinus-rubrofuscus': {'big': 168, 'thumb': 40},       # UR  锦鲤
    'carassius-auratus-telescope': {'big': 124, 'thumb': 34}, # UR 龙睛金鱼
    'potamotrygon-motoro': {'big': 72, 'thumb': 20},         # UR  珍珠魟（俯视竖图）
    'arapaima-gigas': {'big': 220, 'thumb': 44},             # UR  巨骨舌鱼（最长）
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
    opt = BOOST.get(name)
    src_im = im
    if opt:
        rgb = boost_hsv(im.convert('RGB'), opt)
        src_im = rgb.convert('RGBA'); src_im.putalpha(im.getchannel('A'))
    small = src_im.resize((tw, th), Image.LANCZOS)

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
    sharp = 70
    if opt and 'sharp' in opt:
        sharp = opt['sharp']
    if tw >= 100:
        q = q.filter(ImageFilter.UnsharpMask(radius=0.6, percent=sharp, threshold=3))
    q.putalpha(alpha)
    return q, tw, th


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, sz in FISH.items():
        opt = BOOST.get(name, {})
        big, bw, bh = convert(name, sz['big'], opt.get('colors', 32))
        big.save(f'{OUT}/big_{name}.png')
        thumb, tw, th = convert(name, sz['thumb'], opt.get('tcolors', 20))
        thumb.save(f'{OUT}/thumb_{name}.png')
        print(f'{name}: big {bw}x{bh}  thumb {tw}x{th}')
