# -*- coding: utf-8 -*-
"""程序化绘制界面背景纹理（像素艺术风）
- pack_bg.png：抽卡页背景（深海光斑 + 斜光束 + 气泡 + 悬浮微粒），避免大面积纯色
- card_bg.png：卡片立绘窗背景（低饱和雾蓝 + 水波光斑 + 微光）
- 配色与主界面统一为偏蓝低饱和，不使用紫色。
"""
import numpy as np
from PIL import Image, ImageDraw

def value_noise(w, h, scale, seed):
    g = np.random.default_rng(seed)
    gw, gh = max(2, w // scale + 2), max(2, h // scale + 2)
    grid = g.random((gh, gw))
    xs = np.linspace(0, gw - 1, w); ys = np.linspace(0, gh - 1, h)
    x0 = np.clip(xs.astype(int), 0, gw-2); y0 = np.clip(ys.astype(int), 0, gh-2)
    fx = np.clip(xs-x0,0,1)[None,:]; fy = np.clip(ys-y0,0,1)[:,None]
    fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
    a=grid[y0[:,None],x0[None,:]]; b=grid[y0[:,None],x0[None,:]+1]
    c=grid[y0[:,None]+1,x0[None,:]]; d=grid[y0[:,None]+1,x0[None,:]+1]
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy

def save_png(path, arr):
    a = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(path)
    print('saved', path, a.shape)

# ══ 抽卡页背景 430×900 ══
W, H = 430, 900
Y, X = np.mgrid[0:H, 0:W]
ty, tx = Y/H, X/W
# 底色：低饱和雾蓝渐变（顶部略亮）
top = np.array([34,86,124]); bot = np.array([14,40,66])
t = ty[...,None]
base = lerp = top[None,None,:]*(1-t) + bot[None,None,:]*t
# 大尺度光晕云纹（避免纯色）
cloud = value_noise(W,H,180,7)*0.6 + value_noise(W,H,70,8)*0.4
base = base * (0.82 + cloud[...,None]*0.36)
R,G,B = base[...,0], base[...,1], base[...,2]
# 斜向光束（硬边色带，像素风）
for cx0, wid, bi in [(0.18,0.09,1.0),(0.42,0.07,0.7),(0.66,0.10,0.9),(0.88,0.06,0.6)]:
    cx = cx0*W + ty*(0.14*W)
    d = np.abs(X-cx)
    m = (d < wid*W).astype(float) * bi
    fade = np.clip(1-ty*0.7,0,1)
    R += m*fade*16; G += m*fade*24; B += m*fade*34
# 悬浮微粒/光斑（像素点）
rng = np.random.default_rng(42)
for i in range(220):
    x = int(rng.integers(2,W-2)); y = int(rng.integers(2,H-2))
    s = 1 if rng.random()>0.85 else 1
    bright = rng.random()
    c = np.array([130,190,235])*(0.6+bright*0.6)
    for dx in range(s):
        for dy in range(s):
            if 0<=x+dx<W and 0<=y+dy<H:
                R[y+dy,x+dx]=c[0]; G[y+dy,x+dx]=c[1]; B[y+dy,x+dx]=c[2]
# 底部岩石剪影（横向起伏，压暗）
ridge = (H*(0.86+0.05*value_noise(W,1,60,21)[0]+0.02*value_noise(W,1,20,22)[0])).astype(int)
rock_tex = value_noise(W,H,16,23)
rock_col = np.array([16,42,64])
for x in range(W):
    y0 = ridge[x]
    v = rock_tex[y0:, x]
    c = rock_col[None,:]*(0.75+v[:,None]*0.4)
    R[y0:,x],G[y0:,x],B[y0:,x]=c[:,0],c[:,1],c[:,2]
# 色阶量化（统一像素风）
arr = np.stack([R,G,B],axis=-1)
arr = np.round(arr/6)*6
save_png('web/assets/pack_bg.png', arr)

# ══ 卡片立绘窗背景 300×200 ══
W2, H2 = 300, 200
Y2, X2 = np.mgrid[0:H2, 0:W2]
t2 = (Y2/H2)[...,None]
base2 = np.array([48,104,142])[None,None,:]*(1-t2) + np.array([28,64,96])[None,None,:]*t2
cloud2 = value_noise(W2,H2,60,3)*0.5+value_noise(W2,H2,20,4)*0.5
base2 = base2*(0.88+cloud2[...,None]*0.24)
R2,G2,B2 = base2[...,0],base2[...,1],base2[...,2]
# 水波光斑
for i in range(24):
    x=int(rng.integers(0,W2)); y=int(rng.integers(0,H2))
    rr=int(rng.integers(6,22))
    for a in range(0,360,30):
        import math
        px=int(x+rr*math.cos(math.radians(a))); py=int(y+rr*0.4*math.sin(math.radians(a)))
        if 0<=px<W2 and 0<=py<H2:
            G2[py,px]=min(255,G2[py,px]+26); B2[py,px]=min(255,B2[py,px]+34)
arr2=np.stack([R2,G2,B2],axis=-1); arr2=np.round(arr2/6)*6
save_png('web/assets/card_bg.png', arr2)
