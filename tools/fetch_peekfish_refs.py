#!/usr/bin/env python3
"""从 peekfish.com 抓取新增鱼种的参考素材与基础字段（可重复运行）。

用法：python tools/fetch_peekfish_refs.py <slug> [<slug> ...]
产物：
  assets/ref/<slug>.webp   peekfish 原始图（960×640 RGBA 透明底）
  assets/ref/<slug>.s.png  裁掉透明边并缩放到宽 256 的抠图（卡面转绘源，与已有素材同规格）
并在 stdout 打印 og:title / og:image 及详情页字段（成体体长/适宜水温/寿命/原生分布/自然生境）供建卡录入。
"""
import html
import io
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / 'assets' / 'ref'
UA = {'User-Agent': 'Mozilla/5.0 (aquarium-blindbox asset fetch)'}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()


def text(fragment: str) -> str:
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', fragment))).strip()


def fetch(slug: str) -> None:
    page = get(f'https://peekfish.com/zh-hans/fish/{slug}/').decode('utf-8', 'ignore')
    title = re.search(r'<meta property="og:title" content="([^"]+)"', page)
    img = re.search(r'<meta property="og:image" content="([^"]+)"', page)
    print(f'== {slug} | {html.unescape(title.group(1)) if title else "?"}')
    if not img:
        raise SystemExit(f'no og:image for {slug}')
    print('   img meta:', img.group(1))
    for m in re.finditer(r'<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>', page, re.S):
        k, v = text(m.group(1)), text(m.group(2))
        if k in ('成体体长', '适宜水温', '寿命', '原生分布', '自然生境'):
            print(f'   {k}: {v}')

    raw = get(img.group(1))
    webp_path = REF / f'{slug}.webp'
    webp_path.write_bytes(raw)

    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    alpha = im.getchannel('A')
    bbox = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        im = im.crop(bbox)
    w0, h0 = im.size
    s = im.resize((256, max(1, round(256 * h0 / w0))), Image.LANCZOS)
    s.save(REF / f'{slug}.s.png')
    print(f'   saved {webp_path.name} + {slug}.s.png ({s.size[0]}x{s.size[1]})')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit('usage: python tools/fetch_peekfish_refs.py <slug> [<slug> ...]')
    for slug in sys.argv[1:]:
        fetch(slug)
