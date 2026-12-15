#!/usr/bin/env python3
"""生成抽卡动画演示的数据模块 docs/gacha-anim/fishdata.js。

来源（全部为项目内真源，不手写）：
  docs/card-faces/cards.js      24 张卡面的 rar/name/latin/temp/life/size/layer/origin/fish
  docs/card-faces/fish/big_*.png 卡面鱼图（32 色量化 PNG）→ 重新量化成 4 色 + 4 张 1-bit 遮罩（base64 位图）
产出的 fishdata.js 同时给 docs/gacha-anim 的开发页与 dist 单文件使用（零运行时外部资源）。
用法：python tools/build_gacha_data.py
"""
import base64
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CARDS_JS = ROOT / 'docs/card-faces/cards.js'
FISH_DIR = ROOT / 'docs/card-faces/fish'
OUT = ROOT / 'docs/gacha-anim/fishdata.js'

CARD_RE = re.compile(
    r"\{\s*rar:\s*'(\w+)',\s*name:\s*'([^']+)'(?:,\s*short:\s*'([^']+)')?,\s*latin:\s*'([^']+)',\s*"
    r"temp:\s*'([^']+)',\s*life:\s*'([^']+)',\s*size:\s*'([^']+)',\s*layer:\s*'([^']+)',\s*"
    r"origin:\s*\[([^\]]*)\],\s*fish:\s*'([\w-]+)',\s*fishDy:\s*(-?\d+)",
    re.S,
)


def parse_cards():
    src = CARDS_JS.read_text(encoding='utf-8')
    out = []
    for m in CARD_RE.finditer(src):
        rar, name, short, latin, temp, life, size, layer, origin, fish, dy = m.groups()
        lines = re.findall(r"'([^']*)'", origin)
        out.append({
            'rar': rar, 'name': name, 'short': short or '', 'latin': latin, 'temp': temp,
            'life': life, 'size': size, 'layer': layer, 'origin': lines, 'fish': fish, 'fishDy': int(dy),
        })
    return out


def pack_bits(bits):
    """0/1 位列表 → 字节 → base64。"""
    n = len(bits)
    buf = bytearray((n + 7) // 8)
    for i, b in enumerate(bits):
        if b:
            buf[i >> 3] |= 1 << (i & 7)
    return base64.b64encode(bytes(buf)).decode('ascii')


def fish_tones(fish_id):
    im = Image.open(FISH_DIR / f'big_{fish_id}.png').convert('RGBA')
    w, h = im.size
    px = im.load()
    rgb = Image.new('RGB', (w, h), (0, 0, 0))
    rpx = rgb.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= 128:
                rpx[x, y] = (r, g, b)
    q = rgb.quantize(colors=4, method=Image.MEDIANCUT, dither=Image.NONE)
    pal = q.getpalette()[:12]
    colors = [(pal[i * 3] << 16) | (pal[i * 3 + 1] << 8) | pal[i * 3 + 2] for i in range(4)]
    idx = q.load()
    # 只用不透明像素统计实际用到的调色板
    used = sorted({idx[x, y] for y in range(h) for x in range(w) if px[x, y][3] >= 128})
    masks_bits = [[0] * (w * h) for _ in range(4)]
    for y in range(h):
        for x in range(w):
            if px[x, y][3] >= 128:
                masks_bits[idx[x, y]][y * w + x] = 1
    masks = [pack_bits(bits) for bits in masks_bits]
    union = [1 if any(masks_bits[k][i] for k in range(4)) else 0 for i in range(w * h)]
    # 主色（不透明像素平均）用于剪影 / UI 点缀
    rs = gs = bs = n = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= 128:
                rs += r; gs += g; bs += b; n += 1
    dom = ((rs // max(1, n)) << 16) | ((gs // max(1, n)) << 8) | (bs // max(1, n))
    return {'w': w, 'h': h, 'colors': colors, 'masks': masks, 'union': pack_bits(union), 'dom': dom,
            'used': used}


def js_str(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main():
    cards = parse_cards()
    if len(cards) != 24:
        raise SystemExit(f'expected 24 cards, parsed {len(cards)}')
    lines = [
        '// 由 tools/build_gacha_data.py 从 docs/card-faces/ 生成，勿手改。',
        '// 每条：卡面数据 + 鱼图 4 色量化（4 张 base64 1-bit 遮罩 + union 剪影遮罩）。',
        'export const CARDS = [',
    ]
    for c in cards:
        t = fish_tones(c['fish'])
        origin = ', '.join(js_str(x) for x in c['origin'])
        lines.append('  { ' + ', '.join([
            f"rar: {js_str(c['rar'])}",
            f"name: {js_str(c['name'])}",
            f"short: {js_str(c['short'])}",
            f"latin: {js_str(c['latin'])}",
            f"temp: {js_str(c['temp'])}",
            f"life: {js_str(c['life'])}",
            f"size: {js_str(c['size'])}",
            f"layer: {js_str(c['layer'])}",
            f"origin: [{origin}]",
            f"fish: {js_str(c['fish'])}",
            f"fishDy: {c['fishDy']}",
            f"w: {t['w']}",
            f"h: {t['h']}",
            'colors: [' + ', '.join(f'0x{x:06x}' for x in t['colors']) + ']',
            'masks: [' + ', '.join(js_str(m) for m in t['masks']) + ']',
            f"union: {js_str(t['union'])}",
            f"dom: 0x{t['dom']:06x}",
        ]) + ' },')
    lines.append('];')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'wrote {OUT.relative_to(ROOT)}: {len(cards)} cards, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
