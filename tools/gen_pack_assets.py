# -*- coding: utf-8 -*-
"""
# [历史/勿用] 2026-12-16 起抽卡舞台待机改为「精灵堆叠旋转卡包」（Canvas2D），
# 现行生成器为 tools/gen_pack_spin.py（输出 web/assets/pack/pack_spin.png）；本脚本的玻璃缸/抄网/观鱼盒资产已从 web/ 清除，仅留作历史参考。
抽卡像素美术资产生成器 v2
================================================================
产出（全硬边像素、透明背景、有限色板）：
  web/assets/pack/tank/tank_00..23.png   旋转透明玻璃鱼缸 24 帧
  web/assets/pack/net.png                抄网
  web/assets/pack/box_frame.png          亚克力观鱼盒正面框（刻度尺 + 透明窗）
  web/assets/pack/box_side.png           观鱼盒右侧厚度面
  web/assets/pack/ripple.png             涟漪环

玻璃缸：painter 排序（背面玻璃 → 水体+焦散 → 水面 → 正面玻璃+反光 → 亮边）。
坐标系 x 右 / y 上 / z 深度，绕 y 旋转。
"""
import numpy as np
from PIL import Image, ImageDraw
import math, os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web', 'assets', 'pack')
os.makedirs(os.path.join(OUT, 'tank'), exist_ok=True)

# ── 有限色板 ──
WATER_DK = (18, 52, 72)
WATER_MD = (30, 88, 112)
WATER_MD2= (44, 118, 140)
WATER_LT = (72, 158, 178)
WATER_HI = (140, 220, 220)
SURF     = (168, 236, 232)
GLASS_T  = (176, 232, 228)
EDGE     = (198, 244, 240)
EDGE_DK  = (104, 182, 184)
RIM      = (234, 254, 252)
CAUSTIC  = (108, 196, 206)

def rot_y(x, y, z, ang):
    ca, sa = math.cos(ang), math.sin(ang)
    return (x * ca - z * sa, y, x * sa + z * ca)

def make_projector(size, pitch, scale, cy_off=0.0):
    cx = size / 2.0
    cy = size / 2.0 + cy_off
    cp, sp = math.cos(pitch), math.sin(pitch)
    def proj(x, y, z, ang):
        xr, yr, zr = rot_y(x, y, z, ang)
        yp = yr * cp - zr * sp
        zp = yr * sp + zr * cp
        return (cx + xr * scale, cy - yp * scale, zp)
    return proj

def ipoly(pts):
    return [(int(round(p[0])), int(round(p[1]))) for p in pts]

def fill_mask(size, pts):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).polygon(ipoly(pts), fill=255)
    return m

def convex_hull(points):
    pts = sorted(set(points))
    if len(pts) <= 1: return pts
    def cross(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo = []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def draw_tank_frame(size, ang, W=1.62, D=1.06, H=0.94, wl=0.87, pitch=0.44, scale=56.0):
    proj = make_projector(size, pitch, scale, cy_off=size*0.085)
    hw, hd = W/2, D/2
    V = {}
    for xi, x in enumerate((-hw, hw)):
        for yi, y in enumerate((0.0, H)):
            for zi, z in enumerate((-hd, hd)):
                V[(xi, yi, zi)] = proj(x, y, z, ang)
    faces = {
        'bottom':  [(0,0,0),(1,0,0),(1,0,1),(0,0,1)],
        'top':     [(0,1,0),(1,1,0),(1,1,1),(0,1,1)],
        'back':    [(0,0,0),(1,0,0),(1,1,0),(0,1,0)],
        'front':   [(0,0,1),(1,0,1),(1,1,1),(0,1,1)],
        'left':    [(0,0,0),(0,0,1),(0,1,1),(0,1,0)],
        'right':   [(1,0,0),(1,0,1),(1,1,1),(1,1,0)],
    }
    fdepth = {k: sum(V[i][2] for i in ids)/4 for k, ids in faces.items()}
    cz = sum(v[2] for v in V.values())/8.0

    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))

    # 1) 背面玻璃（远侧三面，淡青）
    for k, ids in faces.items():
        if k in ('bottom', 'top'): continue
        if fdepth[k] < cz:
            lay = Image.new('RGBA', (size, size), (0,0,0,0))
            ImageDraw.Draw(lay).polygon(ipoly([V[i] for i in ids]), fill=GLASS_T + (30,))
            img = Image.alpha_composite(img, lay)

    # 2) 水体（内箱，水面以下）：顶亮底暗渐变（干净分段，无斜纹）
    iw, idp = hw - 0.045, hd - 0.045
    inner = []
    for x in (-iw, iw):
        for y in (0.0, wl*H):
            for z in (-idp, idp):
                inner.append(proj(x, y, z, ang))
    hull = convex_hull([(p[0], p[1]) for p in inner])
    hullmask = fill_mask(size, hull)
    ys = [p[1] for p in inner]; ymin, ymax = min(ys), max(ys)
    water = Image.new('RGBA', (size, size), (0,0,0,0))
    wd = ImageDraw.Draw(water)
    # 顶(浅)→底(深)：5 段干净色带
    stops = [WATER_HI, WATER_LT, WATER_MD2, WATER_MD, WATER_DK]
    n = len(stops)
    for i in range(n):
        y0 = int(round(ymin + (ymax-ymin)*i/n))
        y1 = int(round(ymin + (ymax-ymin)*(i+1)/n)) + 1
        wd.rectangle([0, y0, size, y1], fill=stops[i] + (255,))
    water.putalpha(hullmask)
    img = Image.alpha_composite(img, water)

    # 3) 焦散光斑（水体下部，硬边亮块，稀疏）
    ca = Image.new('RGBA', (size, size), (0,0,0,0))
    cd = ImageDraw.Draw(ca)
    rng = np.random.default_rng(7)
    for _ in range(7):
        bx = rng.uniform(0.14, 0.86); by = rng.uniform(0.62, 0.94)
        px = hull[0][0] + (hull[-1][0]-hull[0][0])*bx
        py = ymin + (ymax-ymin)*by
        rx = rng.integers(2, 5); ry = rng.integers(1, 2)
        cd.ellipse([px-rx, py-ry, px+rx, py+ry], fill=CAUSTIC + (66,))
    ca.putalpha(Image.composite(ca.split()[3], Image.new('L',(size,size),0), hullmask))
    img = Image.alpha_composite(img, ca)

    # 4) 水面（薄亮带 + 涟漪高光；不再整块灰白盖）
    surf = [proj(-iw, wl*H, -idp, ang), proj(iw, wl*H, -idp, ang),
            proj(iw, wl*H, idp, ang), proj(-iw, wl*H, idp, ang)]
    lay = Image.new('RGBA', (size, size), (0,0,0,0))
    ImageDraw.Draw(lay).polygon(ipoly(surf), fill=SURF + (120,))
    img = Image.alpha_composite(img, lay)
    lay = Image.new('RGBA', (size, size), (0,0,0,0))
    ld = ImageDraw.Draw(lay)
    sp = ipoly(surf); ld.line(sp + [sp[0]], fill=WATER_HI + (245,), width=1)
    # 水面内两条涟漪高光（硬边）
    for t in (0.35, 0.66):
        a = (surf[0][0]+(surf[1][0]-surf[0][0])*t, surf[0][1]+(surf[1][1]-surf[0][1])*t)
        b = (surf[3][0]+(surf[2][0]-surf[3][0])*t, surf[3][1]+(surf[2][1]-surf[3][1])*t)
        ld.line([(int(a[0]),int(a[1])),(int(b[0]),int(b[1]))], fill=RIM + (140,), width=1)
    img = Image.alpha_composite(img, lay)

    # 5) 正面玻璃（淡青）+ 两道光反斜带（玻璃最关键的反光线索）
    for k, ids in faces.items():
        if k in ('bottom', 'top'): continue
        if fdepth[k] >= cz:
            lay = Image.new('RGBA', (size, size), (0,0,0,0))
            ImageDraw.Draw(lay).polygon(ipoly([V[i] for i in ids]), fill=GLASS_T + (22,))
            img = Image.alpha_composite(img, lay)
    # 反光斜带：在正面投影区域内画两条斜向亮带（硬边）
    frontmask = Image.new('L', (size, size), 0)
    fids = [k for k in faces if k not in ('bottom','top') and fdepth[k] >= cz]
    if fids:
        fmask = Image.new('L', (size, size), 0)
        for k in fids:
            ImageDraw.Draw(fmask).polygon(ipoly([V[i] for i in faces[k]]), fill=255)
        for (x0f, wdt, alpha) in [(0.30, 0.055, 105), (0.50, 0.028, 70)]:
            refl = Image.new('RGBA', (size, size), (0,0,0,0))
            rd = ImageDraw.Draw(refl)
            x0 = size*x0f
            slope = size*0.55
            rd.polygon([(int(x0), 0), (int(x0+size*wdt), 0),
                        (int(x0+size*wdt-slope), size), (int(x0-slope), size)],
                       fill=(244, 254, 252, alpha))
            refl.putalpha(Image.composite(refl.split()[3], Image.new('L',(size,size),0), fmask))
            img = Image.alpha_composite(img, refl)

    # 6) 箱体 12 棱（近侧亮、远侧暗）
    edges = [
        ((0,0,0),(1,0,0)), ((1,0,0),(1,0,1)), ((1,0,1),(0,0,1)), ((0,0,1),(0,0,0)),
        ((0,1,0),(1,1,0)), ((1,1,0),(1,1,1)), ((1,1,1),(0,1,1)), ((0,1,1),(0,1,0)),
        ((0,0,0),(0,1,0)), ((1,0,0),(1,1,0)), ((1,0,1),(1,1,1)), ((0,0,1),(0,1,1)),
    ]
    lay = Image.new('RGBA', (size, size), (0,0,0,0))
    ld = ImageDraw.Draw(lay)
    for a, b in edges:
        pa, pb = V[a], V[b]
        dep = (pa[2]+pb[2])/2
        col, al = (RIM, 245) if dep >= cz else (EDGE_DK, 150)
        ld.line([(int(round(pa[0])), int(round(pa[1]))), (int(round(pb[0])), int(round(pb[1])))],
                fill=col + (al,), width=1)
    img = Image.alpha_composite(img, lay)

    # 7) 顶沿加厚（深一档青边 + 高光）
    lay = Image.new('RGBA', (size, size), (0,0,0,0))
    ld = ImageDraw.Draw(lay)
    top_ids = [(0,1,0),(1,1,0),(1,1,1),(0,1,1)]
    tp = ipoly([V[i] for i in top_ids])
    ld.line(tp + [tp[0]], fill=EDGE_DK + (200,), width=1)
    ld.line([(tp[0][0], tp[0][1]-1), (tp[1][0], tp[1][1]-1)], fill=RIM + (255,), width=1)
    img = Image.alpha_composite(img, lay)

    return img

# ── 抄网 ──
def draw_net(size=140):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    H = size
    htop = (H*0.34, H*0.28); hbot = (H*0.10, H*0.94)
    def band(p0, p1, w, col):
        for dy in range(-w, w+1):
            d.line([(p0[0]+dy, p0[1]), (p1[0]+dy, p1[1])], fill=col, width=1)
    band(hbot, htop, 3, (86, 58, 34, 255))
    band((hbot[0]-1, hbot[1]), (htop[0]-1, htop[1]), 1, (142, 102, 62, 255))
    band((hbot[0]+2, hbot[1]), (htop[0]+2, htop[1]), 1, (60, 40, 24, 255))
    cx, cy = H*0.46, H*0.27; rx, ry = H*0.30, H*0.15
    d.ellipse([cx-rx, cy-ry, cx+rx, cy+ry], outline=(206, 240, 236, 255), width=3)
    d.ellipse([cx-rx+2, cy-ry+2, cx+rx-2, cy+ry-2], outline=(120, 188, 188, 255), width=1)
    # 网兜
    bag = [(cx-rx+2, cy+3), (cx+rx-2, cy+3), (cx+rx*0.55, cy+ry*1.7), (cx-rx*0.55, cy+ry*1.7)]
    nl = Image.new('RGBA', (size,size), (0,0,0,0)); nd = ImageDraw.Draw(nl)
    nd.polygon([(int(p[0]),int(p[1])) for p in bag], fill=(176, 196, 196, 78))
    for i in range(1, 6):
        t = i/6
        lx = cx-rx+2 + (cx+rx-2-(cx-rx+2))*t
        nd.line([(int(lx), int(cy+3)), (int(cx-rx*0.55 + (cx+rx*0.55-(cx-rx*0.55))*t), int(cy+ry*1.7))],
                fill=(150,176,176,100), width=1)
    for i in range(1, 4):
        t = i/4; y = cy+3 + (cy+ry*1.7-(cy+3))*t; w = (rx-2)*(1-0.42*t)
        nd.line([(int(cx-w), int(y)), (int(cx+w), int(y))], fill=(150,176,176,100), width=1)
    img = Image.alpha_composite(img, nl)
    return img

# ── 亚克力观鱼盒正面框 ──
def draw_box_frame(w=260, h=164):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([2, 2, w-3, 16], fill=(212, 246, 242, 205))
    d.line([(2,2),(w-3,2)], fill=(242,254,252,255), width=1)
    d.line([(2,16),(w-3,16)], fill=(120,192,192,225), width=1)
    d.line([(2,16),(2,h-3)], fill=(202,242,240,195), width=2)
    d.line([(w-3,16),(w-3,h-3)], fill=(202,242,240,195), width=2)
    d.line([(3,17),(3,h-4)], fill=(242,254,252,150), width=1)
    d.rectangle([2, h-18, w-3, h-3], fill=(208,242,238,212))
    d.line([(2,h-18),(w-3,h-18)], fill=(120,192,192,225), width=1)
    d.line([(2,h-3),(w-3,h-3)], fill=(120,192,192,205), width=1)
    for i in range(0, w-10, 6):
        big = (i % 30 == 0)
        col = (88, 142, 142, 225) if big else (146, 196, 196, 175)
        d.line([(5+i, h-16), (5+i, h-16-(5 if big else 2))], fill=col, width=1)
    refl = Image.new('RGBA', (w,h), (0,0,0,0)); rd = ImageDraw.Draw(refl)
    rd.polygon([(int(w*0.16),18),(int(w*0.28),18),(int(w*0.10),h-20),(int(w*0.00),h-20)],
               fill=(232,252,252,26))
    img = Image.alpha_composite(img, refl)
    return img

def draw_box_side(w=46, h=164):
    img = Image.new('RGBA', (w, h), (0,0,0,0)); d = ImageDraw.Draw(img)
    poly = [(2,2),(w-3,10),(w-3,h-20),(2,h-18)]
    d.polygon([(int(x),int(y)) for x,y in poly], fill=(148,214,214,92))
    d.line([(2,2),(w-3,10)], fill=(222,250,248,205), width=1)
    d.line([(w-3,10),(w-3,h-20)], fill=(202,242,240,195), width=2)
    d.line([(2,h-18),(w-3,h-20)], fill=(120,192,192,205), width=1)
    return img

def draw_ripple(size=128):
    img = Image.new('RGBA', (size, size), (0,0,0,0)); d = ImageDraw.Draw(img)
    for r, a in [(size*0.46, 70), (size*0.34, 100), (size*0.22, 140)]:
        d.ellipse([size/2-r, size*0.5-r*0.5, size/2+r, size*0.5+r*0.5],
                  outline=(204, 246, 242, a), width=2)
    return img

if __name__ == '__main__':
    import json
    SIZE = 160; N = 24
    for i in range(N):
        draw_tank_frame(SIZE, i/N*2*math.pi).save(os.path.join(OUT, 'tank', 'tank_%02d.png' % i))
    draw_net(140).save(os.path.join(OUT, 'net.png'))
    draw_box_frame(260, 164).save(os.path.join(OUT, 'box_frame.png'))
    draw_box_side(46, 164).save(os.path.join(OUT, 'box_side.png'))
    draw_ripple(128).save(os.path.join(OUT, 'ripple.png'))

    # ── 打包图集（供单纹理 WebGL2 精灵批渲染）──
    A_W, A_H = 1024, 1024
    atlas = Image.new('RGBA', (A_W, A_H), (0, 0, 0, 0))
    meta = {'size': [A_W, A_H], 'sprites': {}}
    COLS = 6
    for i in range(N):
        col, row = i % COLS, i // COLS
        x, y = col*SIZE, row*SIZE
        atlas.alpha_composite(Image.open(os.path.join(OUT, 'tank', 'tank_%02d.png' % i)).convert('RGBA'), (x, y))
        meta['sprites']['tank%d' % i] = [x, y, SIZE, SIZE]
    # net / ripple / white 放底部条带
    nx, ny = 0, 648
    atlas.alpha_composite(Image.open(os.path.join(OUT, 'net.png')).convert('RGBA'), (nx, ny))
    meta['sprites']['net'] = [nx, ny, 140, 140]
    rx, ry = 150, 648
    atlas.alpha_composite(Image.open(os.path.join(OUT, 'ripple.png')).convert('RGBA'), (rx, ry))
    meta['sprites']['ripple'] = [rx, ry, 128, 128]
    wx, wy = 300, 648
    ImageDraw.Draw(atlas).rectangle([wx, wy, wx+7, wy+7], fill=(255, 255, 255, 255))
    meta['sprites']['white'] = [wx, wy, 8, 8]
    atlas.save(os.path.join(OUT, 'atlas.png'))
    with open(os.path.join(OUT, 'atlas.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f)

    sheet = Image.new('RGBA', (SIZE*6, SIZE), (16, 28, 44, 255))
    for k in range(6):
        sheet.alpha_composite(Image.open(os.path.join(OUT, 'tank', 'tank_%02d.png' % (k*4))).convert('RGBA'), (SIZE*k, 0))
    sheet.save(os.path.join(OUT, '_preview_tank.png'))
    print('assets ->', OUT)
