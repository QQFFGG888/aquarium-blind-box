# -*- coding: utf-8 -*-
"""
轴测玻璃水族箱 · 分层精灵生成器 v3
================================================================
产出 4 张带 alpha 的深度层 + 1 张合成图，供单文件 HTML 分层堆叠 + 动画。
  iso_sprites/layer_back.png   后壁/水体/体积光/底砂/后景造景
  iso_sprites/layer_fish.png   鱼群（中景）
  iso_sprites/layer_front.png  前景水草/蕨芽/气泡
  iso_sprites/layer_glass.png  玻璃/水面/顶盖灯
  iso_sprites/aquarium.png     全层合成（自查用）

v3 改进：
  - 多面卵石（7~9 面 + 苔藓斑 + 裂纹 + 高光边），不再是规则灰方块
  - 两种水草：细长丝草 + 宽叶丛草，加标志性卷曲蕨芽
  - 造景丰富度：石堆遗迹、宝箱、气泵+气管、鹅卵石堆、沉木
  - 鱼群更大更鲜艳（霓虹蓝红/橙/红/黄），分层游动
  - 玻璃青边更清晰、有厚度；顶盖为有立体明暗的深灰灯罩
  - 4 层分离，支持 HTML 中差异动画（鱼平移、前景摇曳、水波扰动）
坐标系：x 右, y 前, z 上。水面 z=WZ，缸底 z=0，砂面 z=SANDZ。
"""
import numpy as np
from PIL import Image
import math, random

random.seed(11); np.random.seed(11)

# ───────────────────────── 画布与投影 ═════════════════════════
W, H = 560, 480
SX, SY = 252, 187
ISO = math.radians(30); COS, SIN = math.cos(ISO), math.sin(ISO)
P, ZS = 40.0, 30.0; SCALE = 1.0
BX, BY, BZ = 7.2, 5.6, 5.0
WZ = 4.0; SANDZ = 1.0

def proj(x, y, z):
    return (SX + (x - y) * COS * P * SCALE,
            SY + (x + y) * SIN * P * SCALE - z * ZS * SCALE)

def new_canvas():
    global canvas
    canvas = np.zeros((H, W, 4), dtype=np.float32)

# ───────────────────────── 工具 ═════════════════════════
def shade(c, f): return (c[0] * f, c[1] * f, c[2] * f)
def mix(c1, c2, t): return tuple(c1[i] * (1 - t) + c2[i] * t for i in range(3))
def hexc(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def blend(dst, src, a):
    if a <= 0: return
    dst[0] = dst[0] * (1 - a) + src[0] * a
    dst[1] = dst[1] * (1 - a) + src[1] * a
    dst[2] = dst[2] * (1 - a) + src[2] * a
    dst[3] = min(1.0, dst[3] + a * (1 - dst[3]))

def _span(points, yy):
    xs = []; n = len(points)
    for i in range(n):
        x1, y1 = points[i]; x2, y2 = points[(i + 1) % n]
        if (y1 <= yy < y2) or (y2 <= yy < y1):
            xs.append(x1 + (yy - y1) / (y2 - y1) * (x2 - x1))
    xs.sort(); return xs

def put_poly(points, color, alpha=1.0, texture=0.0, seed=0):
    y0 = max(0, int(math.floor(min(p[1] for p in points))))
    y1 = min(H - 1, int(math.ceil(max(p[1] for p in points))))
    rng = np.random.default_rng(seed)
    for yy in range(y0, y1 + 1):
        xs = _span(points, yy)
        for k in range(0, len(xs) - 1, 2):
            xa = int(math.ceil(xs[k])); xb = int(math.floor(xs[k + 1]))
            for xx in range(max(0, xa), min(W - 1, xb) + 1):
                c = color
                if texture > 0:
                    nz = rng.normal(0, texture); c = (c[0] + nz, c[1] + nz, c[2] + nz)
                blend(canvas[yy, xx], c, alpha)

def put_poly_grad(points, ctop, cbot, alpha=1.0, texture=0.0, seed=0):
    ymin = min(p[1] for p in points); ymax = max(p[1] for p in points)
    y0 = max(0, int(math.floor(ymin))); y1 = min(H - 1, int(math.ceil(ymax)))
    rng = np.random.default_rng(seed)
    for yy in range(y0, y1 + 1):
        t = (yy - ymin) / (ymax - ymin) if ymax > ymin else 0
        base = mix(ctop, cbot, t)
        xs = _span(points, yy)
        for k in range(0, len(xs) - 1, 2):
            xa = int(math.ceil(xs[k])); xb = int(math.floor(xs[k + 1]))
            for xx in range(max(0, xa), min(W - 1, xb) + 1):
                c = base
                if texture > 0:
                    nz = rng.normal(0, texture); c = (c[0] + nz, c[1] + nz, c[2] + nz)
                blend(canvas[yy, xx], c, alpha)

def put_line(p0, p1, color, width=1, alpha=1.0):
    x0, y0 = p0; x1, y1 = p1
    steps = int(math.hypot(x1 - x0, y1 - y0) * 2) + 1
    r = width // 2
    for i in range(steps + 1):
        t = i / steps; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                xx = int(x) + dx; yy = int(y) + dy
                if 0 <= xx < W and 0 <= yy < H:
                    blend(canvas[yy, xx], color, alpha)

def put_disc(cx, cy, r, color, alpha=1.0, texture=0.0, seed=0):
    rng = np.random.default_rng(seed)
    for yy in range(max(0, int(cy - r)), min(H, int(cy + r) + 1)):
        for xx in range(max(0, int(cx - r)), min(W, int(cx + r) + 1)):
            d = math.hypot(xx - cx, yy - cy)
            if d <= r:
                c = color
                if texture > 0:
                    nz = rng.normal(0, texture); c = (c[0] + nz, c[1] + nz, c[2] + nz)
                blend(canvas[yy, xx], c, alpha * (1.0 - 0.22 * (d / r)))

def put_box(x, y, z, sx, sy, sz, base, seed=0, texture=3.0):
    """轴测立方体：顶亮 / 前中 / 右暗，返回 8 顶点投影。"""
    v = []
    for dx in (-1, 1):
        for dy in (-1, 1):
            for dz in (-1, 1):
                v.append(proj(x + dx * sx, y + dy * sy, z + dz * sz))
    # 索引 0(-,-,-)1(-,-,+)2(-,+,-)3(-,+,+)4(+,-,-)5(+,-,+)6(+,+,-)7(+,+,+)
    put_poly([v[1], v[3], v[7], v[5]], shade(base, 1.14), texture=texture, seed=seed)
    put_poly([v[0], v[1], v[5], v[4]], shade(base, 0.92), texture=texture, seed=seed + 1)
    put_poly([v[4], v[5], v[7], v[6]], shade(base, 0.68), texture=texture, seed=seed + 2)
    put_line(v[1], v[5], shade(base, 1.35), width=1, alpha=0.6)
    put_line(v[5], v[7], shade(base, 1.2), width=1, alpha=0.45)
    return v

# ───────────────────────── 调色板（偏蓝绿，自然清新） ═════════════════════════
PAL = {
    'sand':    hexc('#c9b896'), 'sand_lt': hexc('#e2d3b0'), 'sand_dk': hexc('#9c8b6e'),
    'rock':    hexc('#7c847f'), 'rock_lt': hexc('#aeb7ac'), 'rock_dk': hexc('#4a5350'), 'rock_hi': hexc('#ced6c8'), 'moss': hexc('#6f8f5a'),
    'plant':   hexc('#5fb869'), 'plant_lt': hexc('#8ed87a'), 'plant_dk': hexc('#347a43'), 'plant_hi': hexc('#c2ef9c'),
    'wood':    hexc('#7a5a3c'), 'wood_lt': hexc('#a07a52'), 'wood_dk': hexc('#4a3320'),
    'water_top': hexc('#6fbcd6'), 'water_bot': hexc('#2f6f8c'),
    'glass':   hexc('#4fc4b8'), 'glass_hi': hexc('#a8ede0'), 'glass_dk': hexc('#2f8f88'),
    'hood':    hexc('#3a4046'), 'hood_lt': hexc('#5a6268'), 'hood_dk': hexc('#22272b'),
    'gold':    hexc('#e2b84b'), 'fish_hi': hexc('#f2e6c8'), 'bubble': hexc('#d0f0ee'),
    'fish_b':  hexc('#3f9fd4'), 'fish_o': hexc('#e8963c'), 'fish_r': hexc('#d4555a'), 'fish_y': hexc('#e2c34b'),
    'light':   hexc('#d8efe4'), 'caustic': hexc('#d8eccf'), 'surface': hexc('#8fd4cf'),
}

# ═══════════════ BACK 层 ═══════════════
def draw_tank_back():
    back = [proj(0, BY, 0), proj(BX, BY, 0), proj(BX, BY, BZ), proj(0, BY, BZ)]
    put_poly_grad(back, PAL['water_bot'], PAL['water_top'], texture=2.0, seed=1)
    left = [proj(0, 0, 0), proj(0, BY, 0), proj(0, BY, BZ), proj(0, 0, BZ)]
    put_poly_grad(left, shade(PAL['water_bot'], 0.9), shade(PAL['water_top'], 0.94), texture=2.0, seed=2)
    right = [proj(BX, 0, 0), proj(BX, BY, 0), proj(BX, BY, BZ), proj(BX, 0, BZ)]
    put_poly_grad(right, shade(PAL['water_bot'], 0.95), shade(PAL['water_top'], 0.97), texture=2.0, seed=6)

def draw_volumetric():
    for (x0, y0, x1, y1, a) in [
        (0.8, 0.6, 2.0, 1.8, 0.12), (3.2, 1.0, 4.2, 2.8, 0.10),
        (5.4, 1.8, 6.2, 3.6, 0.11), (2.4, 3.0, 3.2, 4.4, 0.09),
    ]:
        q = [proj(x0, y0, WZ), proj(x0 + 0.45, y0, WZ),
             proj(x1 + 1.1, y1, SANDZ), proj(x1, y1, SANDZ)]
        put_poly(q, PAL['light'], alpha=a)

def draw_sand():
    top = [proj(0, 0, SANDZ), proj(BX, 0, SANDZ), proj(BX, BY, SANDZ), proj(0, BY, SANDZ)]
    put_poly_grad(top, PAL['sand_lt'], PAL['sand'], texture=6.0, seed=3)
    for k in range(9):
        pts = []
        for i in range(48):
            x = BX * i / 47; y = (k + 0.5) * BY / 9 + 0.16 * math.sin(x * 1.7 + k * 1.3)
            pts.append(proj(x, y, SANDZ))
        for i in range(len(pts) - 1):
            put_line(pts[i], pts[i + 1], PAL['caustic'], width=2, alpha=0.15)
    rng = np.random.default_rng(31)
    for _ in range(360):
        p = proj(rng.uniform(0, BX), rng.uniform(0, BY), SANDZ)
        put_disc(p[0], p[1], rng.uniform(0.6, 1.6),
                 PAL['sand_lt'] if rng.random() < 0.6 else PAL['sand_dk'], alpha=0.4)
    front = [proj(0, 0, 0), proj(BX, 0, 0), proj(BX, 0, SANDZ), proj(0, 0, SANDZ)]
    put_poly_grad(front, PAL['sand'], PAL['sand_dk'], texture=5.0, seed=4)
    right = [proj(BX, 0, 0), proj(BX, BY, 0), proj(BX, BY, SANDZ), proj(BX, 0, SANDZ)]
    put_poly_grad(right, shade(PAL['sand'], 0.92), shade(PAL['sand_dk'], 0.9), texture=5.0, seed=5)

def draw_pebble(cx, cy, r, seed):
    """鹅卵石：亮顶 + 暗底 + 高光点。"""
    rng = np.random.default_rng(seed)
    p = proj(cx, cy, SANDZ)
    put_disc(p[0], p[1] + r * 0.3, r, shade(PAL['rock'], 0.7), alpha=0.35)  # 接触阴影
    c = PAL['rock'] if rng.random() < 0.6 else PAL['rock_lt']
    put_disc(p[0], p[1], r, c, alpha=1.0, texture=3.0, seed=seed)
    put_disc(p[0] - r * 0.25, p[1] - r * 0.3, r * 0.55, shade(c, 1.18), alpha=0.75)
    put_disc(p[0] - r * 0.35, p[1] - r * 0.45, r * 0.18, PAL['rock_hi'], alpha=0.8)

def draw_rock(cx, cy, cz, rx, ry, h, seed, moss=True):
    """多面卵石：7 面切割 + 苔藓 + 裂纹 + 高光棱。"""
    rng = np.random.default_rng(seed)
    sp = proj(cx, cy, SANDZ)
    put_disc(sp[0], sp[1], rx * 24, PAL['sand_dk'], alpha=0.3)
    n = 8; ang0 = rng.random() * math.pi * 2
    top = []; bot = []
    for i in range(n):
        a = ang0 + i * 2 * math.pi / n
        rr = rng.uniform(0.82, 1.1)
        px = cx + math.cos(a) * rx * rr; py = cy + math.sin(a) * ry * rr
        top.append(proj(px, py, cz + h * rng.uniform(0.88, 1.12)))
        bot.append(proj(px, py, cz - h * 0.25))
    for i in range(n):
        a, b = top[i], top[(i + 1) % n]; c, d = bot[(i + 1) % n], bot[i]
        facing = math.cos(ang0 + (i + 0.5) * 2 * math.pi / n)
        v = 0.6 + 0.34 * (0.5 + 0.5 * facing)
        put_poly([a, b, c, d], shade(PAL['rock'], v), texture=4.0, seed=seed + i)
    put_poly(top, shade(PAL['rock'], 1.16), texture=4.5, seed=seed + 20)
    for i in range(n):
        if i % 2 == 0:
            put_line(top[i], top[(i + 1) % n], PAL['rock_hi'], width=1, alpha=0.55)
    for _ in range(3):
        a = int(rng.integers(0, n)); b = (a + 2) % n
        put_line(top[a], top[b], PAL['rock_dk'], width=1, alpha=0.35)
    if moss:
        for _ in range(10):
            u, v = rng.random(), rng.random()
            c0, c1, c2 = top[0], top[n // 3], top[2 * n // 3]
            x = c0[0] * (1 - u - v) + c1[0] * u + c2[0] * v
            y = c0[1] * (1 - u - v) + c1[1] * u + c2[1] * v
            put_disc(x, y, rng.uniform(0.8, 2.0), PAL['moss'], alpha=0.45)

def draw_ruin(cx, cy, cz, seed):
    """石堆遗迹：错落堆叠的石砖（参考图造景）。"""
    rng = np.random.default_rng(seed)
    for layer in range(3):
        for b in range(3 - layer):
            x = cx + (b - (2 - layer) / 2) * 0.72 + rng.uniform(-0.05, 0.05)
            y = cy + rng.uniform(-0.1, 0.1)
            z = cz + layer * 0.52
            col = shade(PAL['rock'], 0.9 + 0.12 * rng.random())
            put_box(x, y, z, 0.38, 0.34, 0.26, col, seed=seed + layer * 5 + b, texture=3.5)

def draw_chest(cx, cy, cz, seed):
    """宝箱：木箱 + 金锁 + 盖。"""
    put_box(cx, cy, cz, 0.42, 0.34, 0.3, PAL['wood'], seed=seed, texture=4.0)
    put_box(cx, cy, cz + 0.42, 0.44, 0.36, 0.14, PAL['wood_dk'], seed=seed + 1, texture=3.0)
    p = proj(cx, cy - 0.35, cz + 0.2)
    put_disc(p[0], p[1], 2.2, PAL['gold'], alpha=1.0)
    put_disc(p[0], p[1], 1.0, PAL['wood_dk'], alpha=0.9)
    put_line(proj(cx - 0.42, cy - 0.35, cz + 0.3), proj(cx + 0.42, cy - 0.35, cz + 0.3), PAL['gold'], width=1, alpha=0.7)

def draw_pump(cx, cy, cz, seed):
    """气泵 + 出气管（缸内后角）。"""
    p = proj(cx, cy, cz + 0.5)
    put_disc(p[0], p[1], 9, PAL['hood'], alpha=0.95, texture=3.0, seed=seed)
    put_disc(p[0], p[1] - 3, 6, PAL['hood_lt'], alpha=0.85)
    put_disc(p[0], p[1] - 3, 3, PAL['glass_hi'], alpha=0.55)
    # 气管向上
    pts = []
    for i in range(14):
        z = cz + 0.8 + i * 0.28
        pts.append(proj(cx + 0.1 * math.sin(i * 0.8), cy, z))
    for i in range(len(pts) - 1):
        put_line(pts[i], pts[i + 1], PAL['glass_hi'], width=2, alpha=0.55)

def draw_wood(cx, cy, cz, length, seed):
    rng = np.random.default_rng(seed)
    for i in range(10):
        t = i / 9; x = cx + length * (t - 0.5); y = cy + rng.normal(0, 0.04)
        z = cz + 0.18 * math.sin(t * math.pi); p = proj(x, y, z)
        r = max(2, int(9 * (1 - 0.3 * abs(t - 0.5))))
        put_disc(p[0], p[1], r, shade(PAL['wood'], 0.8 + 0.35 * t), alpha=1.0, texture=5.0, seed=seed + i)
        put_disc(p[0], p[1] - r * 0.4, r * 0.55, PAL['wood_lt'], alpha=0.5)
        put_disc(p[0], p[1] + r * 0.5, r * 0.5, PAL['wood_dk'], alpha=0.45)
    for k in range(2):
        x = cx + length * (0.18 + 0.5 * k)
        for i in range(5):
            p = proj(x + 0.24 * i * (1 if k == 0 else -1), cy, cz + 0.18 + 0.2 * i)
            put_disc(p[0], p[1], max(1, 5 - i), PAL['wood'], alpha=0.95, texture=4.0, seed=seed + 20 + k)

# ═══════════════ 水草（前后层共用） ═══════════════
def draw_strand_plant(cx, cy, cz, height, seed, front=False):
    """细长丝草：多条弯曲长叶，明暗双色。"""
    rng = np.random.default_rng(seed)
    base = PAL['plant_lt'] if front else PAL['plant']
    for blade in range(7):
        lean = rng.uniform(-0.5, 0.5)
        pts = []
        for i in range(10):
            t = i / 9
            x = cx + lean * t + 0.18 * math.sin(t * 3 + blade + seed) * t
            z = cz + height * rng.uniform(0.8, 1.0) * t
            pts.append(proj(x, cy + rng.uniform(-0.15, 0.15), z))
        for i in range(len(pts) - 1):
            put_line(pts[i], pts[i + 1], PAL['plant_dk'], width=2, alpha=0.85)
            put_line((pts[i][0] - 1, pts[i][1]), (pts[i + 1][0] - 1, pts[i + 1][1]), base, width=1, alpha=0.8)

def draw_broad_plant(cx, cy, cz, height, seed, front=False):
    """宽叶丛草：每节一对柳叶形，明暗 + 中脉。"""
    rng = np.random.default_rng(seed)
    base = PAL['plant_lt'] if front else PAL['plant']
    segs = 13
    pts = []
    for i in range(segs):
        t = i / (segs - 1)
        x = cx + 0.25 * math.sin(t * 2.5 + seed) * t
        pts.append(proj(x, cy, cz + height * t))
    for i in range(segs - 1):
        put_line(pts[i], pts[i + 1], PAL['plant_dk'], width=3, alpha=0.92)
        put_line((pts[i][0] - 1, pts[i][1]), (pts[i + 1][0] - 1, pts[i + 1][1]), base, width=1, alpha=0.9)
    for i in range(2, segs):
        t = i / (segs - 1); L = (11 * (1 - 0.5 * t)) * (1.0 if front else 0.8)
        for side in (-1, 1):
            bx, by = pts[i]; ex = bx + side * L; ey = by - L * 0.5; mx = (bx + ex) / 2
            put_poly([(bx, by), (mx, by - L * 0.65), (ex, ey), (mx, by - L * 0.1)], PAL['plant_dk'], alpha=0.9)
            put_poly([(bx, by - 1), (mx, by - L * 0.65 - 1), (ex, ey - 1)], base, alpha=0.85)
            if front and i % 2 == 0:
                put_line((bx, by - 2), (ex, ey - 2), PAL['plant_hi'], width=1, alpha=0.5)

def draw_fern_curl(cx, cy, cz, h, seed):
    """卷曲蕨芽（标志性螺旋）。"""
    pts = []
    for i in range(34):
        t = i / 33; a = t * math.pi * 3.4
        r = h * (1 - t) * 0.42
        pts.append(proj(cx + math.cos(a) * r, cy, cz + h * t + math.sin(a) * r * 0.4))
    for i in range(len(pts) - 1):
        put_line(pts[i], pts[i + 1], PAL['plant_dk'], width=2, alpha=0.8)
        put_line((pts[i][0] - 1, pts[i][1]), (pts[i + 1][0] - 1, pts[i + 1][1]), PAL['plant_lt'], width=1, alpha=0.85)

# ═══════════════ FISH 层 ═══════════════
def draw_fish(cx, cy, cz, length, base, stripe, seed, face=1):
    p = proj(cx, cy, cz); L = int(length * 32); Hy = int(length * 13)
    # 尾鳍
    tx = p[0] - face * L * 0.62
    put_poly([(p[0] - face * L * 0.36, p[1]), (tx, p[1] - Hy * 1.05),
              (tx - face * Hy * 0.15, p[1]), (tx, p[1] + Hy * 1.05)], shade(base, 0.72), alpha=0.9)
    # 身体：背暗腹亮
    for yy in range(-Hy, Hy + 1):
        w = int(L * 0.5 * math.sqrt(max(0, 1 - (yy / Hy) ** 2)))
        for xx in range(-w, w + 1):
            tv = (yy + Hy) / (2 * Hy) if Hy else 0.5
            v = 0.74 + 0.48 * tv
            hx = (xx + w) / (2 * w) if w else 0.5
            v *= 0.93 + 0.14 * (hx if face > 0 else 1 - hx)
            px = int(p[0] + face * xx); py = int(p[1] + yy)
            if 0 <= px < W and 0 <= py < H:
                blend(canvas[py, px], shade(base, v), 1.0)
    # 霓虹侧条纹（参考图蓝红鱼的红带）
    if stripe:
        for yy in range(-Hy // 2, Hy // 2 + 1):
            w = int(L * 0.42 * math.sqrt(max(0, 1 - (yy / Hy) ** 2)))
            for xx in range(-w, w + 1):
                px = int(p[0] + face * xx); py = int(p[1] + yy)
                if 0 <= px < W and 0 <= py < H:
                    blend(canvas[py, px], stripe, 0.85)
    # 鳞片弧线
    for r in range(3):
        for i in range(max(1, L // 6)):
            xx = p[0] - face * L * 0.28 + face * i * 6
            yy = p[1] - Hy * 0.45 + r * Hy * 0.38
            put_line((xx, yy), (xx + face * 2, yy - 1), PAL['fish_hi'], width=1, alpha=0.4)
    # 背鳍/腹鳍
    put_poly([(p[0] - face * L * 0.12, p[1] - Hy * 0.72),
              (p[0] + face * L * 0.12, p[1] - Hy * 1.35),
              (p[0] + face * L * 0.32, p[1] - Hy * 0.5)], shade(base, 0.88), alpha=0.85)
    put_poly([(p[0] - face * L * 0.05, p[1] + Hy * 0.6),
              (p[0] + face * L * 0.1, p[1] + Hy * 1.05),
              (p[0] + face * L * 0.22, p[1] + Hy * 0.55)], shade(base, 0.7), alpha=0.8)
    # 眼睛
    ex = p[0] + face * L * 0.33; ey = p[1] - Hy * 0.28; er = max(2.2, length * 1.5)
    put_disc(ex, ey, er, PAL['fish_hi'], alpha=1.0)
    put_disc(ex, ey, er * 0.55, (22, 26, 30), alpha=1.0)
    put_disc(ex - face * 0.6, ey - 0.6, 1.0, (255, 255, 255), alpha=0.95)

def draw_bubbles(x, y, z0, z1, seed):
    rng = np.random.default_rng(seed)
    for i in range(11):
        z = z0 + (z1 - z0) * (i / 11); xx = x + rng.normal(0, 0.06)
        p = proj(xx, y, z); r = rng.uniform(1.3, 3.2)
        for yy in range(int(p[1] - r), int(p[1] + r) + 1):
            for xx2 in range(max(0, int(p[0] - r)), min(W, int(p[0] + r) + 1)):
                d = math.hypot(xx2 - p[0], yy - p[1])
                if r * 0.55 < d <= r: blend(canvas[yy, xx2], PAL['bubble'], 0.55)
                elif d <= r * 0.55: blend(canvas[yy, xx2], PAL['bubble'], 0.1)
        put_disc(p[0] - r * 0.4, p[1] - r * 0.4, 0.9, (255, 255, 255), alpha=0.9)

# ═══════════════ GLASS 层 ═══════════════
def draw_glass():
    g = PAL['glass']
    front = [proj(0, 0, 0), proj(BX, 0, 0), proj(BX, 0, BZ), proj(0, 0, BZ)]
    put_poly(front, g, alpha=0.07)
    right = [proj(BX, 0, 0), proj(BX, BY, 0), proj(BX, BY, BZ), proj(BX, 0, BZ)]
    put_poly(right, shade(g, 0.9), alpha=0.05)
    water = [proj(0, 0, WZ), proj(BX, 0, WZ), proj(BX, BY, WZ), proj(0, BY, WZ)]
    put_poly(water, PAL['surface'], alpha=0.3)
    for k in range(7):
        pts = []
        for i in range(34):
            x = BX * i / 33; y = (k + 0.5) * BY / 7 + 0.12 * math.sin(x * 3 + k)
            pts.append(proj(x, y, WZ))
        for i in range(len(pts) - 1):
            put_line(pts[i], pts[i + 1], PAL['glass_hi'], width=1, alpha=0.2)
    top = [proj(0, 0, BZ), proj(BX, 0, BZ), proj(BX, BY, BZ), proj(0, BY, BZ)]
    for i in range(4): put_line(top[i], top[(i + 1) % 4], PAL['glass_hi'], width=2, alpha=0.85)
    for x, y in [(0, 0), (BX, 0), (BX, BY), (0, BY)]:
        put_line(proj(x, y, 0), proj(x, y, BZ), PAL['glass'], width=2, alpha=0.6)
    bot = [proj(0, 0, 0), proj(BX, 0, 0), proj(BX, BY, 0), proj(0, BY, 0)]
    for i in range(4): put_line(bot[i], bot[(i + 1) % 4], PAL['glass_dk'], width=1, alpha=0.5)
    # 柔和窗光（多条，不同长度，避免单根生硬白线）
    for (sx, ex, ty, a) in [(0.7, 2.3, 0.3, 0.14), (1.0, 2.6, 0.45, 0.09), (4.9, 5.7, 0.42, 0.1)]:
        put_line(proj(sx, 0, BZ), proj(ex, 0, WZ * ty), PAL['glass_hi'], width=3, alpha=a)

def draw_hood():
    """深灰顶盖灯罩，架在缸顶远侧边缘（y 靠 0 → 投影落在画面上方，不遮挡造景）。"""
    y0, y1 = -0.15, 0.62; z0, z1 = BZ + 0.06, BZ + 0.34
    put_poly([proj(0, y0, z1), proj(BX, y0, z1), proj(BX, y1, z1), proj(0, y1, z1)], PAL['hood_lt'], texture=2.5, seed=40)
    put_poly([proj(0, y1, z0), proj(BX, y1, z0), proj(BX, y1, z1), proj(0, y1, z1)], PAL['hood'], texture=2.0, seed=41)
    put_poly([proj(BX, y0, z0), proj(BX, y1, z0), proj(BX, y1, z1), proj(BX, y0, z1)], PAL['hood_dk'], texture=2.0, seed=42)
    put_line(proj(0, y1, z1), proj(BX, y1, z1), PAL['hood_lt'], width=2, alpha=0.9)
    put_line(proj(0.3, y1 - 0.04, z0), proj(BX - 0.3, y1 - 0.04, z0), PAL['glass_hi'], width=1, alpha=0.45)

# ═══════════════ 分层合成 ═══════════════
layers = {}

new_canvas()
draw_tank_back(); draw_volumetric(); draw_sand()
for i, cfg in enumerate([(1.0, 4.6, 11, 0.6), (4.6, 4.7, 10, 0.5)]):
    draw_pebble(cfg[0], cfg[1], cfg[2], seed=60 + i)
draw_ruin(2.5, 3.6, SANDZ, seed=70)
draw_chest(5.6, 4.2, SANDZ, seed=71)
draw_pump(0.8, 4.6, SANDZ, seed=72)
draw_rock(4.6, 3.8, SANDZ + 0.5, 0.75, 0.7, 0.8, seed=11)
draw_wood(4.4, 2.9, SANDZ + 0.2, 1.8, seed=12)
for i, cfg in enumerate([(1.2, 4.3, 2.6, -0.2), (3.6, 4.4, 3.0, 0.15),
                         (5.8, 4.2, 2.4, -0.1), (6.6, 4.0, 2.6, 0.2)]):
    draw_strand_plant(cfg[0], cfg[1], SANDZ, cfg[2], seed=100 + i, front=False)
for i, cfg in enumerate([(2.0, 4.5, 2.2), (4.9, 4.4, 2.4)]):
    draw_broad_plant(cfg[0], cfg[1], SANDZ, cfg[2], seed=130 + i, front=False)
layers['back'] = canvas.copy()

new_canvas()
# 大鱼醒目 + 小鱼群（放大缩短纵向位置差，避免被前景水草/顶盖遮挡）
draw_fish(2.5, 2.4, WZ * 0.78, 1.45, PAL['fish_b'], PAL['fish_r'], seed=200, face=1)
draw_fish(5.0, 2.0, WZ * 0.72, 1.15, PAL['fish_o'], None, seed=201, face=-1)
draw_fish(3.5, 3.2, WZ * 0.9, 0.8, PAL['gold'], None, seed=202, face=1)
draw_fish(5.8, 2.8, WZ * 0.55, 0.7, PAL['fish_b'], PAL['fish_r'], seed=203, face=-1)
draw_fish(1.2, 3.3, WZ * 0.6, 0.62, PAL['fish_y'], None, seed=204, face=1)
layers['fish'] = canvas.copy()

new_canvas()
for i, cfg in enumerate([(1.3, 0.9, 3.3, 0.1), (2.7, 0.7, 3.7, -0.15),
                         (4.0, 0.9, 3.1, 0.2), (5.5, 0.8, 3.5, -0.1), (6.3, 1.2, 2.9, 0.15)]):
    draw_strand_plant(cfg[0], cfg[1], SANDZ, cfg[2], seed=300 + i, front=True)
for i, cfg in enumerate([(1.8, 1.1, 2.8), (4.4, 1.0, 3.0), (5.9, 1.3, 2.6)]):
    draw_broad_plant(cfg[0], cfg[1], SANDZ, cfg[2], seed=330 + i, front=True)
draw_fern_curl(0.9, 1.4, SANDZ, 1.8, seed=340)
draw_fern_curl(6.0, 1.2, SANDZ, 1.6, seed=341)
for i in range(12):
    draw_pebble(0.5 + i * 0.55, 0.5 + (i % 3) * 0.12, 5 + (i % 4) * 1.5, seed=350 + i)
layers['front'] = canvas.copy()

new_canvas()
draw_bubbles(2.0, 1.2, SANDZ, WZ * 0.9, seed=50)
draw_bubbles(5.2, 2.6, SANDZ, WZ * 0.85, seed=51)
layers['bubble'] = canvas.copy()

new_canvas()
draw_glass(); draw_hood()
layers['glass'] = canvas.copy()

# ── 导出各层 RGBA ──
def to_rgba(c):
    out = np.zeros((H, W, 4), dtype=np.uint8)
    a = c[:, :, 3]; rgb = c[:, :, :3]; nz = a > 0.001
    div = np.divide(rgb, a[:, :, None], out=np.zeros_like(rgb), where=nz[:, :, None])
    out[:, :, :3] = np.clip(div, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(a * 255, 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

for name, c in layers.items():
    to_rgba(c).save('iso_sprites/layer_%s.png' % name)

# 合成图（严格按 back→fish→front→glass 的源覆盖顺序）
new_canvas()
for name in ['back', 'fish', 'front', 'bubble', 'glass']:
    c = layers[name]
    a = c[:, :, 3][:, :, None]
    canvas[:, :, :3] = canvas[:, :, :3] * (1 - a) + c[:, :, :3] * a
    canvas[:, :, 3] = canvas[:, :, 3] + a[:, :, 0] * (1 - canvas[:, :, 3])
img = to_rgba(canvas)
img.save('iso_sprites/aquarium.png')
bg = Image.new('RGBA', (W, H), (214, 224, 224, 255)); bg.alpha_composite(img)
bg.convert('RGB').save('shots/sprites-aquarium.png')
print('saved layers + aquarium', img.size)
