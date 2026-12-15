# -*- coding: utf-8 -*-
"""项目全局调色板 v2 —— 整个界面唯一真源（38 色，落在 32~48 区间）。

原则 3：整套前端只用这一套固定调色板；每种材质/物体 4~6 色，构成一条
「暗 → 亮」色阶；暗端偏紫、亮端偏黄；过渡区用棋盘抖动交错相邻两阶。

色阶分配（38）：
  neutral 5  界面底色 / 文字（黑 → 暖白）
  water   5  水体（深紫蓝 → 浅青）
  rock    5  造景石（紫黑 → 暖灰）
  plant   5  水草（紫黑绿 → 黄绿）
  sand    4  底砂（紫褐 → 米黄）
  surface 2  水面反光
  warm    5  红系鱼 / UR 稀有度
  cool    4  蓝系鱼
  gold    3  SSR 稀有度 / 金鱼
稀有度映射：R→cool，SR→neutral，SSR→gold，UR→warm（不额外占色位）

用法：
  from palette import RAMPS, PALETTE_HEX, ramp_rgb, nearest
  python tools/palette.py     # 写出 web/assets/palette.json 与 web/palette.js
"""
import json
import os

RAMPS = {
    'neutral': ['#0a0812', '#1c1928', '#3a3550', '#756f92', '#f0ecdf'],
    'water':   ['#0d2a3a', '#17515c', '#2a7b7e', '#55a09a', '#8cc4b8'],
    'rock':    ['#1b2432', '#2b3646', '#3d4a5c', '#53637a', '#6d8095'],
    'plant':   ['#2e2e24', '#455428', '#587e22', '#82a541', '#adcd60'],
    'sand':    ['#4a3630', '#8a7150', '#c0a878', '#e8dcb0'],
    'surface': ['#a8d6bd', '#dcefe0'],
    'warm':    ['#43141f', '#86202e', '#c9473a', '#ef8a4c', '#f6c98c'],
    'cool':    ['#0f2649', '#1d4d84', '#3d8ac2', '#7cc3e0'],
    'gold':    ['#6a4a12', '#a87d28', '#dfb045'],
}

ORDER = ('neutral', 'water', 'rock', 'plant', 'sand', 'surface', 'warm', 'cool', 'gold')

PALETTE_HEX = []
for name in ORDER:
    for h in RAMPS[name]:
        if h.lower() not in [x.lower() for x in PALETTE_HEX]:
            PALETTE_HEX.append(h)

# 稀有度 → 色阶（不新增色位）
RARITY_RAMP = {1: 'cool', 2: 'neutral', 3: 'gold', 4: 'warm'}


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb2hex(c):
    return '#%02x%02x%02x' % (int(c[0]), int(c[1]), int(c[2]))


def ramp_rgb(name):
    return [hex2rgb(h) for h in RAMPS[name]]


def all_rgb():
    return [hex2rgb(h) for h in PALETTE_HEX]


def nearest(rgb):
    """把任意颜色吸附到调色板（原则 7：素材必须用调色板颜色转译）"""
    import numpy as np
    p = np.array(all_rgb(), np.float32)
    c = np.array(rgb, np.float32)
    return PALETTE_HEX[int(((p - c) ** 2).sum(1).argmin())]


def dump():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data = {'size': len(PALETTE_HEX), 'colors': PALETTE_HEX,
            'ramps': RAMPS, 'rarityRamp': {str(k): v for k, v in RARITY_RAMP.items()}}
    pj = os.path.join(root, 'web', 'assets', 'palette.json')
    with open(pj, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    js = os.path.join(root, 'web', 'palette.js')
    with open(js, 'w', encoding='utf-8') as f:
        f.write('// 由 tools/palette.py 生成，勿手改\n')
        f.write('export const PALETTE = %s;\n' % json.dumps(PALETTE_HEX))
        f.write('export const RAMPS = %s;\n' % json.dumps(RAMPS))
        f.write('export const RARITY_RAMP = %s;\n' % json.dumps(RARITY_RAMP))
        f.write('export const PALETTE_SIZE = %d;\n' % len(PALETTE_HEX))
        # CSS 变量（界面直接引用，避免二次维护）
        lines = []
        for name in ORDER:
            for i, h in enumerate(RAMPS[name]):
                lines.append('  --%s-%d: %s;' % (name, i, h))
        f.write('\nexport const CSS_VARS = `\n' + '\n'.join(lines) + '\n`;\n')
    return pj, js


if __name__ == '__main__':
    a, b = dump()
    print('palette colors:', len(PALETTE_HEX))
    print(' ->', a)
    print(' ->', b)
