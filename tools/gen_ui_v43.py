# -*- coding: utf-8 -*-
"""生成两套深化方案 × 三屏（抽卡 / 图鉴 / 水族箱）的 UI 概念稿 HTML。
目录：docs/ui-mockups/v43/
"""
import os

OUT = "docs/ui-mockups/v43"
os.makedirs(OUT, exist_ok=True)

FISH = {
    'innesi': ('paracheirodon-innesi', '红绿灯', 'R', '#4a8fb8'),
    'axelrodi': ('paracheirodon-axelrodi', '宝莲灯', 'SR', '#8fa3b5'),
    'panda': ('hoplisoma-panda', '熊猫鼠', 'R', '#4a8fb8'),
    'zebra': ('hypancistrus-zebra', '熊猫异型', 'SSR', '#d9a43a'),
    'betta': ('betta-splendens', '暹罗斗鱼', 'SR', '#8fa3b5'),
    'citrinellus': ('amphilophus-citrinellus', '红魔鬼', 'SSR', '#d9a43a'),
    'arowana': ('scleropages-formosus', '亚洲龙鱼', 'UR', '#e0607a'),
    'puffer': ('carinotetraodon-travancoricus', '巧克力娃娃', 'SR', '#8fa3b5'),
    'ray': ('potamotrygon-leopoldi', '黑白魟', 'UR', '#e0607a'),
    'goldfish': ('carassius-auratus', '金鱼', 'SR', '#8fa3b5'),
}

HEAD = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>{title}</title>
<link rel="stylesheet" href="ui.css"></head>
<body class="{theme}">
"""

ICON_PACK = """<svg class="ico" viewBox="0 0 12 12" shape-rendering="crispEdges">
<rect x="2" y="1" width="8" height="10" fill="{g}"/><rect x="2" y="4" width="8" height="1" fill="{gl}"/>
<rect x="4" y="6" width="4" height="3" fill="{hi}"/></svg>"""
ICON_BOOK = """<svg class="ico" viewBox="0 0 12 12" shape-rendering="crispEdges">
<rect x="1" y="2" width="4" height="9" fill="#8cc4b8"/><rect x="6" y="2" width="5" height="9" fill="#55a09a"/>
<rect x="2" y="4" width="2" height="1" fill="#0b1622"/><rect x="7" y="4" width="3" height="1" fill="#0b1622"/></svg>"""
ICON_STAR = """<svg class="ico" viewBox="0 0 12 12" shape-rendering="crispEdges">
<rect x="5" y="1" width="2" height="10" fill="{hi}"/><rect x="1" y="4" width="10" height="2" fill="{hi}"/>
<rect x="3" y="3" width="6" height="4" fill="{g}"/></svg>"""

CREST = """<svg class="crest" width="60" height="60" viewBox="0 0 30 30" shape-rendering="crispEdges">
<path d="M3 1h24v1h2v2h1v22h-1v2h-1v1H3v-1H1v-2H0V4h1V2h1z" fill="{g}"/>
<path d="M4 4h22v22H4z" fill="{deep}"/>
<rect x="7" y="7" width="16" height="5" fill="{g2}"/><rect x="7" y="12" width="16" height="1" fill="{dim}"/>
<rect x="8" y="17" width="3" height="5" fill="#587e22"/><rect x="12" y="18" width="3" height="4" fill="#82a541"/>
<rect x="17" y="15" width="5" height="3" fill="{hi}"/><rect x="19" y="14" width="2" height="1" fill="#fff8d8"/>
</svg>"""


def topbar(t):
    return f"""<header id="top">
{CREST.format(g=t['gold'], g2=t['goldlo'], deep=t['deep'], dim=t['dim'], hi=t['hi'])}
<div class="brand"><h1>水族箱盲盒</h1><p>AQUARIUM BLIND BOX</p></div>
<div class="stats">
  <div class="chip pnl2">{ICON_PACK.format(g=t['gold'],gl=t['goldlo'],hi=t['hi'])}<div class="col"><span>卡包</span><b>5</b></div></div>
  <div class="chip pnl2">{ICON_BOOK}<div class="col"><span>图鉴</span><b>3/10</b></div></div>
  <div class="chip pnl2">{ICON_STAR.format(g=t['gold'],hi=t['hi'])}<div class="col"><span>等级</span><b>5</b></div></div>
</div></header>"""


def tabs(active):
    items = [('pack', '抽 卡'), ('dex', '图 鉴'), ('tank', '水 族 箱')]
    out = []
    for k, label in items:
        cls = ' class="on"' if k == active else ''
        out.append(f'<a href="#" {cls}>{label}</a>')
    return '<nav id="tabs">' + ''.join(out) + '</nav>'


def _circle_rects(cx, cy, r):
    """用矩形行拼出像素圆（行数 = 2r+1）"""
    out = []
    for dy in range(-r, r + 1):
        w = int((r * r - dy * dy) ** 0.5)
        out.append(f'<rect x="{cx - w}" y="{cy + dy}" width="{2 * w + 1}" height="1"/>')
    return ''.join(out)


def pack_svg(t):
    """卡包：锯齿封口 + 圆角袋身 + 竖棱 + 中央徽章 + 底部名牌"""
    deep, g, g2, panel, hi = t['deep'], t['gold'], t['goldlo'], t['panel'], t['hi']
    crimp = ''.join(
        f'<path d="M{8 + i * 8} 0h4l-2 4z" fill="{g}"/>' for i in range(13))
    crimp2 = ''.join(
        f'<path d="M{8 + i * 8} 168h4l-2 -4z" fill="{g}"/>' for i in range(13))
    ribs = ''.join(
        f'<rect x="{18 + i * 12}" y="26" width="3" height="116" fill="#ffffff" opacity=".07"/>'
        for i in range(8))
    stars = ''.join(
        f'<rect x="{x}" y="{y}" width="3" height="3" fill="{hi}"/><rect x="{x - 3}" y="{y}" width="9" height="3" fill="{hi}" opacity=".5"/>'
        for x, y in ((30, 34), (86, 46), (36, 120), (90, 112)))
    circ = _circle_rects(60, 74, 27)
    circ2 = _circle_rects(60, 74, 21)
    body = "M14 10h92l8 8v132l-8 8H14l-8-8V18z"
    inner = "M18 16h84l4 4v128l-4 4H18l-4-4V20z"
    return f"""<svg viewBox="0 0 120 168" width="360" height="504" shape-rendering="crispEdges">
  {crimp}{crimp2}
  <path d="{body}" fill="{g}"/>
  <path d="{inner}" fill="{deep}"/>
  <path d="M20 20h80l4 4v120l-4 4H20l-4-4V24z" fill="{panel}"/>
  <g fill="{g2}">{ribs}</g>
  {stars}
  <g fill="{g}">{circ}</g>
  <g fill="{deep}">{circ2}</g>
  <!-- 徽章内：鱼 -->
  <rect x="46" y="66" width="22" height="14" fill="{g}"/>
  <rect x="68" y="62" width="6" height="22" fill="{g}"/>
  <rect x="50" y="70" width="6" height="6" fill="{deep}"/>
  <rect x="60" y="68" width="4" height="10" fill="{hi}"/>
  <!-- 底部名牌 -->
  <rect x="26" y="126" width="68" height="22" fill="{deep}"/>
  <rect x="29" y="129" width="62" height="16" fill="{g2}"/>
  <rect x="33" y="135" width="54" height="4" fill="{hi}" opacity=".8"/>
</svg>"""


GEM = """<svg viewBox="0 0 12 12" width="18" height="18" shape-rendering="crispEdges">
<path d="M5 0h2v2h2v2h2v4H9v2H7v2H5v-2H3v-2H1V4h2V2h2z" fill="{c}"/>
<rect x="4" y="3" width="2" height="2" fill="#ffffff" opacity=".7"/></svg>"""

THEMES = {
    'A': dict(cls='themeA', name='鎏金浅海', deep='#102436', panel='#2b5a80', gold='#e8c05a', goldlo='#9a7326',
              hi='#ffe9a8', dim='#a9cfe8', sub='#7fb1cf', accent='#f08a4c'),
    'B': dict(cls='themeB', name='珊瑚暖潮', deep='#0b1d1e', panel='#1f4a4a', gold='#f08a5a', goldlo='#b5503a',
              hi='#ffd9b0', dim='#a9d3c8', sub='#6fada2', accent='#e8c05a'),
}


def pack_page(t):
    odds = [('R', '46%', '#4a8fb8'), ('SR', '32%', '#8fa3b5'), ('SSR', '16%', '#d9a43a'), ('UR', '6%', '#e0607a')]
    odd_html = ''.join(
        f'<div class="odd"><span class="tag" style="background:{c}">{n}</span>'
        f'<div class="k">{p}</div><div class="v">基础概率</div></div>' for n, p, c in odds)
    return f"""<div class="page" id="v-pack"><div class="stage">
  <div class="banner"><span class="title-ribbon">深海秘境 · 第 1 期</span></div>
  <div class="pack">{pack_svg(t)}</div>
  <div class="odds pnl">{odd_html}</div>
  <div class="cta-wrap"><div class="btn">开 启 卡 包</div></div>
  <div class="pity pnl"><div class="prog" style="width:100%;padding:0"><h3>保底进度 12 / 30</h3>
    <div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
  </div></div>
</div></div>"""


def dex_page(t):
    cards = []
    owned = [('innesi', True), ('panda', True), ('betta', True),
             ('axelrodi', False), ('zebra', False), ('citrinellus', False),
             ('arowana', False), ('puffer', False), ('ray', False)]
    for key, has in owned:
        fid, zh, rar, col = FISH[key]
        lock = '' if has else ' lock'
        lock_ico = '' if has else '<svg class="lock-ico" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="4" y="7" width="8" height="7" fill="#0b1622"/><rect x="5" y="4" width="6" height="4" fill="none" stroke="#0b1622" stroke-width="2"/><rect x="7" y="9" width="2" height="3" fill="#4a86ad"/></svg>'
        cards.append(f"""<div class="dcard crd{lock}"><span class="rar">{GEM.format(c=col)}</span>
  <span class="lv">{rar}</span>
  <img src="../../../web/fish/{fid}.png" alt="">
  <span class="nm">{zh if has else '？？？'}</span>{lock_ico}
</div>""")
    return f"""<div class="page" id="v-dex"><div class="stage">
  <div class="filters">
    <span class="filter pnl2 on">全部 10</span>
    <span class="filter pnl2">已收集 3</span>
    <span class="filter pnl2">未解锁 7</span>
  </div>
  <div class="grid">{''.join(cards)}</div>
  <div class="dexbar pnl"><h3>图鉴收集度</h3>
    <div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <p>3 / 10 种 · 继续抽卡解锁更多鱼类</p></div>
</div></div>"""


def tank_page(t):
    slots = [('innesi', '红绿灯', '#4a8fb8'), ('betta', '暹罗斗鱼', '#8fa3b5')]
    slot_html = ''.join(f"""<div class="slot crd">{GEM.format(c=c)}
  <img src="../../../web/fish/{FISH[k][0]}.png" alt=""><em>{name}</em></div>""" for k, name, c in slots)
    return f"""<div id="v-tank">
  <img id="tankbg" src="../../../web/assets/tank_bg.png" alt="">
  <div class="float prog pnl">
    <h3>图鉴进度</h3>
    <div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <p>已收集 3 / 10 种</p>
  </div>
  <div class="float go"><div class="btn" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">喂 食</div></div>
  <div class="dock">{slot_html}<div class="hint">2 种在缸 · 点击切换</span></div>
</div>"""


def build():
    for tag, t in THEMES.items():
        for key, fn, title in (('pack', pack_page, '抽卡'), ('dex', dex_page, '图鉴'), ('tank', tank_page, '水族箱')):
            html = (HEAD.format(theme=t['cls'], title=f'{tag} · {t["name"]} · {title}')
                    + topbar(t) + tabs(key) + fn(t) + "\n</body></html>\n")
            with open(f"{OUT}/{key}-{tag}.html", "w", encoding="utf-8") as f:
                f.write(html)
    print('6 html written to', OUT)


if __name__ == '__main__':
    build()
