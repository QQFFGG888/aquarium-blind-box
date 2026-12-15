# -*- coding: utf-8 -*-
"""从参考图反推场景四条色阶，并写回 tools/palette.py。

原则 3：每材质 4~6 色，暗端偏紫、亮端偏黄。
做法：按材质取 Lab 中位色，沿 t 缩 L，暗端向紫、亮端向黄插值。
用法：python tools/derive_palette.py <参考图> [横向重心]
"""
import re
import sys
import numpy as np
import cv2
from PIL import Image

W, H = 640, 896
PURPLE = np.array([22.0, -28.0], np.float32)
YELLOW = np.array([-8.0, 34.0], np.float32)


def to_lab(rgb):
    x = rgb / 255.0
    x = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805],
                  [0.2126, 0.7152, 0.0722],
                  [0.0193, 0.1192, 0.9505]])
    xyz = (x @ M.T) / np.array([0.95047, 1.0, 1.08883])
    e = 0.008356
    f = np.where(xyz > e, np.cbrt(np.maximum(xyz, 1e-9)), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16,
                     500 * (f[..., 0] - f[..., 1]),
                     200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    fy = (L + 16) / 116
    f = np.stack([fy + a / 500, fy, fy - b / 200], -1)
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883])
    M = np.array([[3.2406, -1.5372, -0.4986],
                  [-0.9689, 1.8758, 0.0415],
                  [0.0557, -0.2040, 1.0570]])
    lin = np.clip(xyz @ M.T, 0, 1)
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return np.clip(s * 255, 0, 255)


def ramp(base, n, lmin=0.30, lmax=1.25, lcap=94):
    out = []
    for i in range(n):
        t = i / (n - 1)
        L = float(np.clip(base[0] * (lmin + (lmax - lmin) * t), 4, lcap))
        ab = base[1:].copy()
        if t < 0.5:
            ab = ab * (0.50 + 0.72 * t) + PURPLE * (0.60 * (1 - 2 * t))
        else:
            ab = ab * (0.92 - 0.30 * (t - 0.5)) + YELLOW * (0.40 * (2 * t - 1))
        out.append('#%02x%02x%02x' % tuple(int(round(v)) for v in to_rgb(np.array([L, ab[0], ab[1]]))))
    return out


def main():
    src = sys.argv[1]
    focus = float(sys.argv[2]) if len(sys.argv) > 2 else 0.56
    im = Image.open(src).convert('RGB')
    sw, sh = im.size
    cw = int(round(sh * W / H))
    x0 = int(max(0, min(sw - cw, sw * focus - cw / 2)))
    crop = np.array(im.crop((x0, 0, x0 + cw, sh)).resize((W, H), Image.BOX))

    hsv = cv2.cvtColor(crop, cv2.COLOR_RGB2HSV)
    hh = hsv[..., 0].astype(np.float32) * 2
    ss = hsv[..., 1].astype(np.float32) / 255.0
    vv = hsv[..., 2].astype(np.float32) / 255.0
    masks = {
        'water': (hh >= 150) & (ss > 0.38) & (vv > 0.25),
        'rock': (hh >= 150) & (ss <= 0.38) & (ss > 0.08),
        'plant': (hh >= 60) & (hh < 150) & (ss > 0.25),
        'sand': (hh >= 15) & (hh < 60) & (ss > 0.18) & (vv > 0.45),
    }
    lab = to_lab(crop)
    new = {}
    for k, n in (('water', 5), ('rock', 5), ('plant', 5), ('sand', 4)):
        m = masks[k]
        if m.sum() < 500:
            print(k, 'mask too small', m.sum())
            continue
        new[k] = ramp(np.median(lab[m], axis=0), n, lcap=90 if k == 'sand' else 94)
        print(k, new[k])

    p = 'tools/palette.py'
    s = open(p, encoding='utf-8').read()
    for k, arr in new.items():
        s = re.sub(r"(    '%s':\s*)\[[^\]]*\]" % k, r"\1" + str(arr).replace("'", "'"), s)
    open(p, 'w', encoding='utf-8').write(s)
    print('palette.py updated')


if __name__ == '__main__':
    main()
