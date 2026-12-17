// @ts-check
// 抽卡舞台 · 玻璃鱼缸 + 捞网像素场景（待机与开包动画共用，保证待机→入水→捞起→弹出全程同一套像素画）
// ------------------------------------------------------------------
// 画布局部坐标 240×240（对应 #packWrap 60,145,240,240；1 逻辑像素 = 1 画布像素，无 AA）。
// 参考 concept A：玻璃鱼缸（切角玻璃框 / 水面线 / 两条斜向光柱 / 水草 / 沙床 / 鱼影）+ 右上斜柄像素捞网 + 网内宝石
// 所有图元均为整数像素矩形；随机元素使用确定性 hash，同一 t 渲染结果完全一致。

export const SCENE = {
  W: 240, H: 240,
  // 鱼缸外框（局部坐标）：宽 196 × 高 124，中心 (120, 174)
  BOX: { x: 22, y: 112, w: 196, h: 124, ch: 10 },
  INNER: { x: 26, y: 118, w: 188, h: 112, ch: 6 },
  WATER_Y: 138,                         // 水面线（局部 y）
  NET_HOVER: { x: 126, y: 82, rot: -0.58 },   // 待机：悬停鱼缸上方，手柄斜向右上
  NET_DIP: { x: 127, y: 144, rot: -0.78 },    // 入水：网圈沉到水面下方
  NET_LIFT: { x: 126, y: 74, rot: -0.46 },    // 捞起：抬高，宝石全亮
  NET_EXIT: { x: 236, y: 6, rot: -0.34 },     // 退场：右上角滑出
  FISH_IDLE: [
    { x: 86, y: 186, dir: -1 },
    { x: 156, y: 176, dir: 1 },
    { x: 120, y: 202, dir: 1 },
  ],
};

const K = {
  ink: '#03101f', deep: '#04162a',
  glassRim: '#3a93dd', glassHi: '#6cc0f4', glassMid: '#4aa0d2', glassLo: '#1f5d97', glassDk: '#0d2c4d',
  air: '#0a2a4a', air2: '#0d3254',
  water: '#15497a', waterTop: '#1d5d92', waterMid: '#15497a', waterLow: '#123f6b', waterBot: '#0f355d',
  shaft: '#2f7ab5', shaftHi: '#3f8fca',
  surface: '#7cc8f0', surfaceHi: '#d6ecfa',
  sand: '#2a66a4', sandHi: '#4a8bc4', sandLo: '#1a4977',
  plantA: '#5b57c9', plantB: '#7b6fe2', plantC: '#2f9bb0', plantD: '#246f9a',
  fish: '#173f63', fishHi: '#21527a', fishGhost: '#8fc8f0',
  netRim: '#3a93dd', netHi: '#8fd4ff', netLo: '#1f5d97', netDk: '#0b2e50', netMesh: '#5aa6dc',
  gem: '#fff9e8', gemHi: '#ffffff', gemLo: '#a8dcf5',
};

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function chamferPoints(x, y, w, h, ch, step = 2) {
  const n = Math.floor(ch / step), pts = [];
  const add = (px, py) => pts.push([px, py]);
  add(x + ch, y); add(x + w - ch, y);
  for (let i = 0; i < n; i++) { const yy = y + (i + 1) * step; add(x + w - ch + i * step, yy); add(x + w - ch + (i + 1) * step, yy); }
  add(x + w, y + ch); add(x + w, y + h - ch);
  for (let i = 0; i < n; i++) { const xx = x + w - (i + 1) * step; add(xx, y + h - ch + i * step); add(xx, y + h - ch + (i + 1) * step); }
  add(x + w - ch, y + h); add(x + ch, y + h);
  for (let i = 0; i < n; i++) { const yb = y + h - (i + 1) * step; add(x + ch - i * step, yb); add(x + ch - (i + 1) * step, yb); }
  add(x, y + h - ch); add(x, y + ch);
  for (let i = 0; i < n; i++) { const xt = x + (i + 1) * step; add(xt, y + ch - i * step); add(xt, y + ch - (i + 1) * step); }
  return pts;
}

export function drawTankScene(ctx, st) {
  const S = SCENE;
  const t = st && typeof st.t === 'number' ? st.t : 0;
  const net = (st && st.net) || { x: S.NET_HOVER.x, y: S.NET_HOVER.y, rot: S.NET_HOVER.rot, alpha: 1, dip: 0, gem: 0.2 };
  const fish = (st && st.fish) || S.FISH_IDLE;
  const ripples = (st && st.water && st.water.ripples) || [];
  const bubbles = (st && st.bubbles) || [];
  const shaftA = st && st.water && typeof st.water.shaftA === 'number' ? st.water.shaftA : 1;
  const surfaceGlow = st && st.water && typeof st.water.surfaceGlow === 'number' ? st.water.surfaceGlow : 0;

  function R(x, y, w, h, c, a = 1) {
    if (w <= 0 || h <= 0 || a <= 0) return;
    ctx.globalAlpha = a; ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    ctx.globalAlpha = 1;
  }
  function fillChamfer(x, y, w, h, ch, c, a = 1) {
    const pts = chamferPoints(x, y, w, h, ch);
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    p.closePath();
    ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fill(p); ctx.globalAlpha = 1;
  }
  function diamond(cx, cy, r, c, a = 1) {
    for (let dy = -r; dy <= r; dy++) {
      const w = r - Math.abs(dy);
      R(cx - w, cy + dy, 2 * w + 1, 1, c, a);
    }
  }
  function star4(cx, cy, r, c, a = 1) {
    for (let d = -r; d <= r; d++) {
      const wd = Math.max(0, Math.round((r - Math.abs(d)) * 0.42));
      if (wd) { R(cx - wd, cy + d, 2 * wd + 1, 1, c, a); R(cx + d, cy - wd, 1, 2 * wd + 1, c, a); }
      else { R(cx, cy + d, 1, 1, c, a); R(cx + d, cy, 1, 1, c, a); }
    }
    R(cx - 1, cy - 1, 3, 3, c, a);
  }
  function bubble(x, y, r, a) {
    x = Math.round(x); y = Math.round(y);
    if (a <= 0.02) return;
    if (r <= 1) { R(x, y, 2, 2, '#bfe4fb', a); return; }
    if (r === 2) {
      R(x, y + 1, 4, 2, '#bfe4fb', a * 0.8); R(x + 1, y, 2, 4, '#bfe4fb', a * 0.8);
      R(x + 1, y + 1, 1, 1, '#fff9e8', a);
    } else {
      R(x + 1, y, 4, 6, '#bfe4fb', a * 0.72); R(x, y + 1, 6, 4, '#bfe4fb', a * 0.72);
      R(x + 1, y + 1, 2, 2, '#fff9e8', a * 0.95);
      R(x + 4, y + 4, 1, 1, '#7cc8f0', a * 0.85);
    }
  }
  function drawFishShadow(f) {
    const a = f.alpha == null ? 1 : f.alpha;
    if (a <= 0.02) return;
    const x = Math.round(f.x), y = Math.round(f.y);
    const col = f.ghost ? K.fishGhost : K.fish;
    const hi = f.ghost ? '#d6ecfa' : K.fishHi;
    const d = f.dir || -1; // -1 朝左（尾在右），1 朝右（镜像）
    const px = (lx, ly, w, h, c, alpha) => {
      const gx = d < 0 ? x - lx - w : x + lx;
      R(gx, y + ly, w, h, c, alpha * a);
    };
    // 身体（朝左时头在左）：体 8×4、背鳍、腹鳍、尾 3×4、浅色腹线
    px(-6, -2, 8, 4, col);
    px(-5, -3, 4, 1, col);
    px(-4, 2, 3, 1, col);
    px(2, -1, 3, 3, col);
    px(4, -2, 2, 1, col);
    px(4, 1, 2, 1, col);
    px(-5, 0, 5, 1, hi, f.ghost ? 0.5 : 0.65);
    px(-7, -1, 1, 2, hi, f.ghost ? 0.4 : 0.5);
  }
  function drawPlant(baseX, baseY, h, seed, mirror) {
    // 像素水草：2px 茎 + 交替侧叶（紫/蓝青双色，与参考图一致）
    const cols = [K.plantA, K.plantB, K.plantC, K.plantD];
    for (let s = 0; s < 3; s++) {
      const bx = baseX + (s - 1) * 6 * (mirror ? -1 : 1);
      const hh = Math.round(h * (0.72 + 0.28 * hash(seed + s * 7)));
      const lean = (s - 1) * 2 + (mirror ? -1 : 1);
      for (let i = 0; i < hh; i += 2) {
        const yy = baseY - i;
        const xx = Math.round(bx + (lean * i) / hh + Math.sin((i + seed) * 0.55) * 1.4);
        const col = i > hh * 0.62 ? cols[(s + 1) % 2] : (i > hh * 0.28 ? cols[1] : cols[(s + 3) % 4]);
        R(xx, yy - 2, 2, 2, col, 0.95);
        if (i > 3 && ((i >> 1) + s) % 2 === 0) {
          const dir = ((i >> 2) + s) % 2 === 0 ? 1 : -1;
          R(xx + dir * 2, yy - 3, 3, 2, cols[(s + 2) % 4], 0.9);
          R(xx + dir * 4, yy - 5, 2, 2, cols[(s + 1) % 4], 0.85);
        }
      }
    }
  }
  function drawNet(n) {
    const a = n.alpha == null ? 1 : n.alpha;
    if (a <= 0.01) return;
    const rot = n.rot || 0;
    const cx = n.x, cy = n.y;
    const rx = 20, ry = 17;
    // 1) 手柄：从网圈外缘沿 rot 斜向右上（深色描边 + 海蓝杆 + 亮青高光像素点）
    const L = n.handle == null ? 56 : n.handle;
    const c0 = Math.cos(rot), s0 = Math.sin(rot);
    for (let i = 0; i <= L; i += 2) {
      const px = Math.round(cx + c0 * (rx - 2 + i)), py = Math.round(cy + s0 * (ry - 2 + i));
      R(px - 2, py - 2, 5, 5, K.netDk, a * 0.92);
      R(px - 1, py - 1, 3, 3, K.netRim, a);
      if (i % 4 === 0) R(px - 1, py - 2, 2, 1, K.netHi, a);
    }
    const ex = Math.round(cx + c0 * (rx - 2 + L)), ey = Math.round(cy + s0 * (ry - 2 + L));
    R(ex - 3, ey - 3, 7, 7, K.netDk, a);
    R(ex - 2, ey - 2, 5, 5, K.netRim, a);
    R(ex - 2, ey - 3, 3, 2, K.netHi, a);
    R(ex + 1, ey + 1, 2, 2, K.netLo, a);
    // 2) 网圈 + 网格：按像素扫描旋转椭圆（2×2 棋盘网格）
    const cr = Math.cos(-rot), sr = Math.sin(-rot);
    for (let py = -Math.ceil(ry) - 4; py <= Math.ceil(ry) + 4; py++) {
      for (let px = -Math.ceil(rx) - 4; px <= Math.ceil(rx) + 4; px++) {
        const lx = px * cr - py * sr, ly = px * sr + py * cr;
        const rd = Math.sqrt((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry));
        const gx = Math.round(cx + px), gy = Math.round(cy + py);
        if (rd <= 1.12 && rd > 1.02) { R(gx, gy, 1, 1, K.netDk, a * 0.7); continue; }
        if (rd <= 1.02 && rd >= 0.80) {
          const light = -(lx / rx + ly / ry);
          const col = light > 0.42 ? K.netHi : light > -0.2 ? K.netRim : K.netLo;
          R(gx, gy, 1, 1, col, a);
          continue;
        }
        if (rd < 0.80) {
          // 网兜：2px 棋盘格（斜向网格）
          if (((px + py) & 2) === 0) R(gx, gy, 1, 1, K.netMesh, a * 0.58);
        }
      }
    }
    // 3) 网内宝石（待机微亮，捞起时全亮）
    const gem = n.gem || 0;
    if (gem > 0.02) {
      const gx = Math.round(cx), gy = Math.round(cy + 2);
      if (gem > 0.55) {
        const halo = Math.round((gem - 0.55) * 26);
        for (let dy = -halo; dy <= halo; dy++) {
          const w = Math.round(halo * Math.sqrt(Math.max(0, 1 - (dy / (halo + 0.5)) ** 2)));
          R(gx - w, gy + dy, 2 * w + 1, 1, K.gemLo, 0.16 * gem);
        }
      }
      const gr = 2 + Math.round(gem * 2);
      diamond(gx, gy, gr + 1, K.netDk, a * 0.85);
      diamond(gx, gy, gr, K.gem, a * gem);
      diamond(gx, gy, Math.max(1, gr - 1), K.gemHi, a * gem);
      if (gem > 0.7) {
        const rr = 2 + Math.round((gem - 0.7) * 8);
        star4(gx - 4, gy - 4, rr, K.gemHi, a * 0.85);
        star4(gx + 5, gy + 3, Math.max(1, rr - 1), K.gemLo, a * 0.8);
      }
    }
  }

  // ── 0) 鱼缸背后的柔和光晕 ──
  for (let dy = -78; dy <= 78; dy++) {
    const w = Math.round(104 * Math.sqrt(Math.max(0, 1 - (dy / 78.4) ** 2)));
    R(120 - w, 174 + dy, 2 * w + 1, 1, '#1e5f94', 0.08);
  }
  // ── 1) 鱼缸玻璃外框 ──
  fillChamfer(S.BOX.x, S.BOX.y, S.BOX.w, S.BOX.h, S.BOX.ch, K.ink, 1);
  fillChamfer(S.BOX.x + 2, S.BOX.y + 2, S.BOX.w - 4, S.BOX.h - 4, Math.max(4, S.BOX.ch - 2), K.glassRim, 1);
  // 玻璃浮雕边：上/左亮、下/右暗
  R(S.BOX.x + S.BOX.ch, S.BOX.y + 2, S.BOX.w - S.BOX.ch * 2, 2, K.glassHi, 1);
  R(S.BOX.x + 2, S.BOX.y + S.BOX.ch, 2, S.BOX.h - S.BOX.ch * 2, K.glassMid, 1);
  R(S.BOX.x + S.BOX.ch, S.BOX.y + S.BOX.h - 4, S.BOX.w - S.BOX.ch * 2, 2, K.glassLo, 1);
  R(S.BOX.x + S.BOX.w - 4, S.BOX.y + S.BOX.ch, 2, S.BOX.h - S.BOX.ch * 2, K.glassDk, 1);
  // 内腔
  fillChamfer(S.INNER.x, S.INNER.y, S.INNER.w, S.INNER.h, S.INNER.ch, K.air, 1);
  const innerClip = new Path2D();
  {
    const pts = chamferPoints(S.INNER.x, S.INNER.y, S.INNER.w, S.INNER.h, S.INNER.ch);
    innerClip.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) innerClip.lineTo(pts[i][0], pts[i][1]);
    innerClip.closePath();
  }
  ctx.save();
  ctx.clip(innerClip);
  // ── 2) 缸内：空气层 + 水体 + 光柱 + 沙床 + 水草 + 鱼影 ──
  const ix = S.INNER.x, iw = S.INNER.w, wy = S.WATER_Y, bottom = S.INNER.y + S.INNER.h;
  R(ix, S.INNER.y, iw, wy - S.INNER.y, K.air, 1);
  R(ix, wy - 4, iw, 4, K.air2, 0.85);
  R(ix, wy, iw, bottom - wy, K.water, 1);
  R(ix, wy, iw, 12, K.waterTop, 0.9);
  R(ix, 190, iw, 20, K.waterLow, 0.8);
  R(ix, 210, iw, bottom - 210, K.waterBot, 0.9);
  // 两条斜向光柱（2px 行阶梯，向下略变宽）
  for (let y = wy + 1; y < bottom; y += 2) {
    const p = (y - wy) / (bottom - wy);
    for (let b = 0; b < 2; b++) {
      const bx = b === 0 ? 74 + p * 26 : 142 + p * 24;
      const bw = 12 + p * 10 + b * 4;
      R(bx, y, bw, 2, K.shaft, 0.32 * shaftA);
      R(bx + 3, y, Math.max(2, bw * 0.4), 2, K.shaftHi, 0.24 * shaftA);
    }
  }
  // 沙床（阶梯起伏 + 卵石）
  for (let x = ix; x < ix + iw; x += 2) {
    const hsh = hash(x * 0.37 + 3);
    const topY = 217 - (hsh > 0.62 ? 2 : 0) - (hsh > 0.86 ? 2 : 0);
    R(x, topY, 2, bottom - topY, K.sand, 1);
    if (hsh > 0.55) R(x, topY, 2, 2, K.sandHi, 0.9);
  }
  R(ix, bottom - 6, iw, 6, K.sandLo, 0.55);
  const pebbles = [[40, 222, 5, 2], [64, 226, 4, 2], [96, 224, 6, 2], [148, 225, 4, 2], [176, 222, 5, 2], [198, 226, 4, 2]];
  for (const [px, py, pw, ph] of pebbles) { R(px, py, pw, ph, K.sandHi, 0.8); R(px + 1, py, Math.max(1, pw - 2), 1, '#8fc8f0', 0.55); }
  // 水草（左右两丛，紫/蓝青像素叶）
  drawPlant(50, 222, 30, 11, false);
  drawPlant(190, 222, 28, 23, true);
  // 鱼影
  for (const f of fish) drawFishShadow(f);
  ctx.restore();
  // ── 3) 捞网（可悬停 / 入水 / 抬起 / 退场；画在缸体内腔之外，可跨过玻璃上沿） ──
  drawNet(net);
  // 入水时给水下部分叠一层淡蓝水体色（让网圈看起来浸在水里），并保持水面线在网之上
  if (net.y != null && net.y > wy - 8) {
    const sub = Math.min(1, Math.max(0, (net.y - (wy - 8)) / 26));
    if (sub > 0) {
      ctx.save(); ctx.clip(innerClip);
      R(ix, wy + 1, iw, bottom - wy - 1, '#1b5688', 0.14 * sub);
      ctx.restore();
    }
  }
  // ── 4) 水面线 + 高光 ──
  R(ix, wy - 1, iw, 2, K.surface, 0.95);
  R(ix, wy + 1, iw, 1, K.glassRim, 0.85);
  R(ix + 22, wy - 1, 12, 1, K.surfaceHi, 0.9);
  R(ix + 104, wy - 1, 16, 1, K.surfaceHi, 0.8);
  R(ix + 146, wy - 1, 8, 1, K.surfaceHi, 0.7);
  if (surfaceGlow > 0.01) {
    R(ix, wy - 2, iw, 1, '#d6ecfa', 0.5 * surfaceGlow);
    R(ix, wy + 2, iw, 1, '#a8dcf5', 0.4 * surfaceGlow);
  }
  // ── 5) 水面涟漪（像素椭圆环） ──
  for (const rp of ripples) {
    const a = rp.a == null ? 1 : rp.a;
    if (a <= 0.02) continue;
    const cx = rp.x, cy = rp.y, rx = rp.rx, ry = rp.ry;
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy += 2) {
      const k = 1 - (dy / (ry + 0.5)) ** 2;
      if (k <= 0) continue;
      const w = Math.round(rx * Math.sqrt(k));
      R(cx - w, cy + dy, 3, 2, rp.col || K.surface, a);
      R(cx + w - 2, cy + dy, 3, 2, rp.col || K.surface, a);
      if (Math.abs(dy) > ry * 0.72) R(cx - w + 3, cy + dy, 2 * w - 6, 2, rp.col || K.surface, a * 0.75);
    }
  }
  // ── 6) 气泡 ──
  for (const b of bubbles) bubble(b.x, b.y, b.r || 2, b.a == null ? 1 : b.a);
  // ── 7) 宝石外溢星芒（捞起高潮） ──
  if (net.spark && net.spark > 0.01) {
    const gx = Math.round(net.x), gy = Math.round(net.y + 2);
    const sp = net.spark;
    const pts = [[-12, -10, 3], [11, -8, 2], [-9, 9, 2], [12, 9, 3], [0, -16, 2]];
    for (let i = 0; i < pts.length; i++) {
      const [dx, dy, r] = pts[i];
      const tw = 0.55 + 0.45 * Math.sin(t * 9 + i * 1.9);
      star4(gx + dx, gy + dy, r, i % 2 ? K.gemLo : K.gem, sp * tw);
    }
  }
  // ── 8) 玻璃前层：内壁亮线 / 顶部反光 / 底边反光 ──
  R(ix + 2, wy + 4, 2, bottom - wy - 14, '#a8dcf5', 0.16);
  R(ix + 3, wy + 6, 1, Math.round((bottom - wy - 20) * 0.5), '#d6ecfa', 0.22);
  R(S.BOX.x + 6, S.BOX.y + 4, S.BOX.w - 12, 2, K.glassHi, 0.55);
  R(S.BOX.x + 8, S.BOX.y + 6, Math.round(S.BOX.w * 0.35), 1, '#a8dcf5', 0.28);
  R(S.BOX.x + 6, S.BOX.y + S.BOX.h - 5, S.BOX.w - 12, 1, '#6cc0f4', 0.28);
  // 缸底四角小高光块
  R(S.BOX.x + 6, S.BOX.y + S.BOX.h - 12, 2, 4, '#6cc0f4', 0.35);
  R(S.BOX.x + S.BOX.w - 8, S.BOX.y + S.BOX.h - 12, 2, 4, '#6cc0f4', 0.35);
}
