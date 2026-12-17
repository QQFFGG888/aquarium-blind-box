// @ts-check
// 抽卡开包动画：捞网 → 搅动 → 出卡（6 镜关键帧 · 2.82s 落定即交棒揭示页）
// ------------------------------------------------------------------
// 镜 01 0.0s 起手待机 · 镜 02 0.4s 捞网出现 · 镜 03 1.0s 入水捞取
// 镜 04 1.6s 搅动加快 · 镜 05 2.2s 搅动高潮 · 镜 06 2.56s 弹出卡片（2.82s 落定：卡面 + 收好卡片按钮同帧出现）
// Canvas2D 绘制：画布 360×640 = 美术像素 1:1（与整站同颗粒，1080P 屏上每颗 = 3×3 设备像素方格，无 AA）
// 素材复用：assets/pack/pack_spin.png（精灵堆叠旋转卡包，待机/搅动旋转帧）
//           assets/cards/<id>.png（v15 像素卡面，弹出放大）
// 稀有度驱动（R/SR/SSR/UR：复杂度、动效强度、卡面环绕光效逐级不同）：
//   R   微光   · 单圈淡蓝虚线光晕 + 2 点轨道 + 6 星屑（无放射光 / 无震屏 / 无彩纸）
//   SR  银环   · 双圈冷银流光 + 8 条短放射光 + 4 枚方点 + 8 星屑 + 2 重冲击环
//   SSR 金辉   · 三圈金辉流光 + 12 条金辉放射光 + 4 枚菱形光 + 角星迸发 + 3 重冲击环
//   UR  霓彩星轨 · 四圈霓彩双色反向流转 + 16+8 双层放射光 + 6 枚菱形彩光 + 8 角星 + 4 重冲击环 + 16 片彩纸
//   前段同步逐级加强：残像 / 涟漪（2→5 道）/ 轨迹（1→4 层）/ 光核（6→24 粒）/ 卡包背光（1→4 层）/ 闪白 / 震屏

const ATLAS_URL = 'assets/pack/pack_spin.png';
const AW = 360, S = 1;
// 画布高度 AH 随逻辑屏高 H 变化（上下占满屏幕）；以下为模块级当前布局（每次播放按 layout 重设）
let AH = 640, CW = AW, CH = 640;

// 新配色：深海蓝（海蓝）/ 奶白（封口与网圈）/ 珊瑚橙（点缀、光核、星芒）；深蓝描边（去绿）
const C = {
  deep: '#46341c', lo: '#bea97c', mid: '#bea97c', hi: '#f0e3c4', hi2: '#fc7f60', light: '#fff9e8', white: '#fff9e8',
  sea0: '#082236', sea1: '#0d2c4d', sea2: '#164a78', sea3: '#1e5f94', sea4: '#4aa0d2', sea5: '#a8dcf5',
  ink: '#082236', bubble: '#d6ecfa', flash: '#fff8ea', plain: '#ffffff',
  coral: '#fc7f60', coralLight: '#ffb29a', mint: '#b8e2fb',
};

// 稀有度专属光效色板（全部像素硬色，无渐变）
const GOLD = { deep: '#e2a23c', mid: '#ffd86b', light: '#ffe9a6', hi: '#fff6d8' };
const PRISM = ['#ffd86b', '#8fe3ff', '#ffb29a', '#c9a2ff'];
const AURA = {
  mist: { halo: [C.sea5], glow: C.sea5, ring: [C.sea5, C.bubble], ray: [], spark: [C.sea5, C.bubble, C.light], orbit: [C.sea5, C.light] },
  ring: { halo: [C.sea5, C.light], glow: C.sea4, ring: [C.sea5, C.light], ray: [C.sea5, C.light], spark: [C.light, C.sea5, C.white], orbit: [C.sea5, C.white] },
  gold: { halo: [GOLD.mid, C.hi2, GOLD.light], glow: GOLD.deep, ring: [GOLD.mid, C.hi2, GOLD.light], ray: [GOLD.mid, GOLD.light, C.hi2, C.light], spark: [GOLD.mid, GOLD.hi, C.hi2, C.light], orbit: [GOLD.mid, GOLD.light] },
  prism: { halo: ['#c9a2ff', C.hi2, C.sea5, '#8fe3ff'], glow: '#c9a2ff', ring: [C.light, C.sea5, C.hi2, '#c9a2ff'], ray: [C.light, C.sea5, C.hi2, '#c9a2ff'], spark: ['#c9a2ff', C.sea5, C.hi2, '#8fe3ff'], orbit: ['#c9a2ff', C.hi2, C.sea5, '#8fe3ff'] },
};

// 时间轴（秒）
const T = { idle: 0, appear: 0.4, dip: 1.0, stir: 1.6, peak: 2.2, pop: 2.56, end: 2.82 };
// 落定即交棒：TOTAL = T.end（2.82s）。卡面缩放到 1.0 的同一帧，揭示页同帧显示卡面 + 标签 + 「收好卡片」按钮，
// 不再有落定停顿延迟；之后背景与卡面环绕光效以实时时间继续在揭示页背后流动（AMBIENT_MS 待机）。
const TOTAL = T.end;

// 稀有度 → 动效复杂度与强度（R/SR/SSR/UR = 1..4，逐级递增；每项数值变化都对应画面层次变化）
const META = {
  1: {
    tag: 'R', tier: 1, aura: 'mist',
    ghosts: 1, ripples: 2, trails: 1, core: 6, burst: 6, glow: 1,
    flash: 0.08, shake: 0, overshoot: 1.02,
    rays: 0, rayLen: [0, 0], rayStep: 0.14,
    rings: 1, halo: 1, orbit: 2, sparks: 6, corners: 0, confetti: 0,
  },
  2: {
    tag: 'SR', tier: 2, aura: 'ring',
    ghosts: 2, ripples: 3, trails: 2, core: 10, burst: 9, glow: 2,
    flash: 0.16, shake: 1, overshoot: 1.04,
    rays: 8, rayLen: [14, 24], rayStep: 0.12,
    rings: 2, halo: 2, orbit: 4, sparks: 8, corners: 0, confetti: 0,
  },
  3: {
    tag: 'SSR', tier: 3, aura: 'gold',
    ghosts: 2, ripples: 4, trails: 3, core: 16, burst: 12, glow: 3,
    flash: 0.26, shake: 2, overshoot: 1.06,
    rays: 12, rayLen: [20, 32], rayStep: 0.10,
    rings: 3, halo: 3, orbit: 4, sparks: 10, corners: 4, confetti: 0,
  },
  4: {
    tag: 'UR', tier: 4, aura: 'prism',
    ghosts: 3, ripples: 5, trails: 4, core: 24, burst: 16, glow: 4,
    flash: 0.36, shake: 3, overshoot: 1.08,
    rays: 16, rayLen: [24, 38], rayStep: 0.09,
    rings: 4, halo: 4, orbit: 6, sparks: 14, corners: 8, confetti: 16,
  },
};

// 舞台布局（基准 360×640 美术坐标；实际每次播放按 layout { H, packTop, cardTop } 纵向平移，
// 与界面层的整数像素布局（#packWrap 居中 / 揭示卡 --cardTop）逐像素对齐）
let PACK_BOX = { x: 60, y: 150 };        // 240×240 卡包帧盒（中心 180,packTop+120；卡包正面中心 ≈ 180,packTop+118）
let PACK_CX = 180, PACK_CY = 268;
let STAGE = { x: 180, y: 286 };          // 搅动轨道/光核中心
const CARD_CX = 180;
let CARD_CY = 302;                       // 弹出卡面中心（300×412 @ scale 1 → 顶边 = CARD_CY-206）
let RIPPLE_C = { x: 180, y: 318 };       // 水面涟漪中心
let PY = 0;                              // 卡包舞台区纵向偏移（packTop - 150）
let RIPPLES = [];                        // 本局涟漪时刻表（按 meta.ripples 取前 N 道）
const ORB = { cx: 180, cy: 286, rx: 58, ry: 30 };   // 搅动轨道（cy 随舞台纵向偏移）

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t) => t * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let atlasImg = null;
const cardCache = new Map();
function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image load fail: ' + src));
    im.src = src;
  });
}
function loadAtlas() { if (!atlasImg) atlasImg = loadImg(ATLAS_URL).catch((e) => { atlasImg = null; throw e; }); return atlasImg; }
function loadCard(id) { if (!cardCache.has(id)) cardCache.set(id, loadImg(`assets/cards/${id}.png`)); return cardCache.get(id); }

/**
 * 播放抽卡开包序列。
 * @param {HTMLElement} wrap 覆盖层容器（#gachaFx）
 * @param {{id:string, rarity:number, zh?:string}} fish
 * @returns {Promise<{promise:Promise<void>, skip:()=>void}>}
 */
export async function playPackSequence(wrap, fish, layout = {}) {
  const [atlas, card] = await Promise.all([loadAtlas(), loadCard(fish.id)]);
  const meta = META[fish.rarity] || META[1];
  if (!wrap.isConnected) return { promise: Promise.resolve(), skip() {}, stop() {} };

  // 按界面层传来的整数布局设定本次画布高度与舞台位置
  const H = Math.max(640, Math.round(layout.H || 640));
  const packTop = Math.round(layout.packTop == null ? 150 : layout.packTop);
  const cardTop = Math.round(layout.cardTop == null ? 96 : layout.cardTop);
  AH = H; CW = AW; CH = AH;
  PY = packTop - 150;
  PACK_BOX = { x: 60, y: packTop };
  PACK_CY = 268 + PY;
  STAGE = { x: 180, y: 286 + PY };
  CARD_CY = cardTop + 206;
  RIPPLE_C = { x: 180, y: 318 + PY };
  ORB.cy = 286 + PY;
  RIPPLES = [
    { t0: 1.1, cx: 226, cy: 314 + PY, maxR: 46, life: 0.5 },
    { t0: 1.72, cx: RIPPLE_C.x, cy: RIPPLE_C.y, maxR: 56, life: 0.5 },
    { t0: 1.94, cx: RIPPLE_C.x, cy: RIPPLE_C.y, maxR: 64, life: 0.52 },
    { t0: 2.12, cx: RIPPLE_C.x, cy: RIPPLE_C.y, maxR: 72, life: 0.56 },
    { t0: 2.3, cx: RIPPLE_C.x, cy: RIPPLE_C.y, maxR: 82, life: 0.52 },
  ];

  const canvas = document.createElement('canvas');
  canvas.className = 'gacha-canvas';
  canvas.width = CW; canvas.height = CH;
  canvas.style.width = CW + 'px';
  canvas.style.height = CH + 'px';
  wrap.insertBefore(canvas, wrap.firstChild);
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  if (!ctx) throw new Error('no 2d context');
  ctx.imageSmoothingEnabled = false;
  const badge = wrap.querySelector('.ga-badge');

  let t = 0, frozen = false, raf = 0, start = performance.now(), resolveP = () => {};
  const promise = new Promise((r) => { resolveP = r; });

  // ── 像素图元（坐标均为美术像素，内部 ×S 落盘；S=1 → 1 美术像素 = 1 逻辑像素） ──
  function R(x, y, w, h, c, a = 1) {
    if (w <= 0 || h <= 0 || a <= 0) return;
    ctx.globalAlpha = a; ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) * S, Math.round(y) * S, Math.round(w) * S, Math.round(h) * S);
    ctx.globalAlpha = 1;
  }
  const crw = (r, dy) => Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
  function disc(cx, cy, r, c, a = 1) {
    for (let dy = -r; dy <= r; dy++) { const w = crw(r, dy); R(cx - w, cy + dy, 2 * w + 1, 1, c, a); }
  }
  function ellipseFill(cx, cy, rx, ry, c, a = 1) {
    for (let dy = -ry; dy <= ry; dy++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5);
      R(cx - w, cy + dy, 2 * w + 1, 1, c, a);
    }
  }
  function ellipseDots(cx, cy, rx, ry, c, a, dot = 2) {
    const n = Math.max(30, Math.round(Math.PI * Math.sqrt(2 * (rx * rx + ry * ry)) * 0.9));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      R(cx + Math.cos(th) * rx, cy + Math.sin(th) * ry, dot, dot, c, a);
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
  function diamond(cx, cy, c, a = 1) {
    R(cx, cy - 2, 1, 5, c, a);
    R(cx - 1, cy - 1, 3, 3, c, a);
    R(cx - 2, cy, 5, 1, c, a);
  }
  function bubble(x, y, r, a = 1) {
    disc(x, y, r, C.bubble, a * 0.8);
    R(x - r + 1, y - r + 1, Math.max(1, r - 1), Math.max(1, r - 1), C.plain, a * 0.9);
    R(x - r, y + r - 1, 1, 1, C.sea4, a * 0.6);
  }

  // 卡面外扩矩形周长取点：u∈[0,1) 顺时针（左上角起）——环绕光效都沿这条外扩边流动，永远落在卡面外侧（不被卡面遮挡）
  function framePoint(off, u) {
    const x0 = 30 - off, x1 = 330 + off, y0 = CARD_CY - 206 - off, y1 = CARD_CY + 206 + off;
    const w = x1 - x0, h = y1 - y0;
    const seg = ((u % 1) + 1) % 1 * 2 * (w + h);
    if (seg < w) return { x: x0 + seg, y: y0 };
    if (seg < w + h) return { x: x1, y: y0 + (seg - w) };
    if (seg < 2 * w + h) return { x: x1 - (seg - w - h), y: y1 };
    return { x: x0, y: y1 - (seg - 2 * w - h) };
  }
  // 沿外扩矩形排布的像素光点圈（dash>1 时隔点成虚线，随 phase 沿周长流动）
  function frameRing(off, n, col, size, phase, a, dash) {
    if (a <= 0.02) return;
    const f = Math.floor(size / 2);
    for (let i = 0; i < n; i++) {
      if (dash > 1 && (i % dash) >= dash - 1) continue;
      const u = ((i / n + phase) % 1 + 1) % 1;
      const p = framePoint(off, u);
      R(p.x - f, p.y - f, size, size, col, a);
    }
  }

  function phaseOf(tt) {
    if (tt < T.appear) return 'idle';
    if (tt < T.dip) return 'appear';
    if (tt < T.stir) return 'dip';
    if (tt < T.peak) return 'stir';
    if (tt < T.pop) return 'peak';
    if (tt < T.end) return 'pop';
    return 'hold';
  }

  // ── 背景：深海四阶 + 缓动光柱 + 上浮微粒 ──
  function drawBackdrop(tt) {
    const bands = ['#051c30', '#082236', '#0a2a44', '#0c324f'];
    const bh = Math.ceil(AH / 4);
    for (let i = 0; i < 4; i++) R(0, i * bh, AW, bh, bands[i]);
    // 舞台背光：中心阶梯椭圆（呼吸）
    const br = 1 + 0.05 * Math.sin(tt * 2.2);
    ellipseFill(180, STAGE.y, Math.round(118 * br), Math.round(128 * br), C.sea3, 0.07);
    ellipseFill(180, STAGE.y, Math.round(94 * br), Math.round(102 * br), C.sea3, 0.08);
    ellipseFill(180, STAGE.y, Math.round(68 * br), Math.round(76 * br), C.sea4, 0.08);
    // 斜向光柱（缓动）
    for (let s = 0; s < 3; s++) {
      const off = (tt * (4 + s * 2) + s * 140) % 460 - 50;
      for (let y = 0; y < AH; y += 4) {
        const cxk = off + y * 0.42 + s * 34, wd = 18 + s * 7;
        const xa = Math.max(0, Math.round(cxk - wd / 2 - y * 0.05)), xb = Math.min(AW, Math.round(cxk + wd / 2 - y * 0.02));
        if (xb > xa) R(xa, y, xb - xa, 4, '#a8dcf5', 0.05 + s * 0.01);
      }
    }
    // 上浮微粒
    for (let i = 0; i < 22; i++) {
      const sp = 6 + rnd(i) * 10;
      const y = ((rnd(i + 9) * (AH + 40) - tt * sp) % (AH + 40) + (AH + 40)) % (AH + 40) - 20;
      const x = rnd(i + 31) * AW + Math.sin(tt * 0.8 + i) * 5;
      const sz = i % 5 === 0 ? 2 : 1;
      R(Math.round(x), Math.round(y), sz, sz, C.bubble, 0.14 + (i % 4) * 0.05);
    }
    R(0, 0, AW, 8, '#03101f', 0.35);
    R(0, AH - 10, AW, 10, '#03101f', 0.35);
  }

  // ── 卡包：图集 6×4 帧（drawImage，最近邻） ──
  function packFrameAt(tt) {
    if (tt >= T.stir && tt < T.peak) return Math.floor((tt - T.stir) * 40) % 24;
    if (tt >= T.peak && tt < T.pop) {
      const p = clamp01((tt - T.peak) / (T.pop - T.peak) / 0.9);
      return Math.floor((1 - p) * 10) % 24;
    }
    return 0;
  }
  function drawPack(tt, dx = 0, dy = 0, a = 1) {
    const f = packFrameAt(tt);
    const sx = (f % 6) * 240, sy = Math.floor(f / 6) * 240;
    ctx.globalAlpha = a;
    ctx.drawImage(atlas, sx, sy, 240, 240, (PACK_BOX.x + dx) * S, (PACK_BOX.y + dy) * S, 240 * S, 240 * S);
    ctx.globalAlpha = 1;
  }

  // ── 捞网：像素圆环网口 + 网格 + 斜柄 + 金珠 ──
  function drawNet(hx, hy, rot, a = 1, opt = {}) {
    const ghost = !!opt.ghost;
    const r = opt.r || 21;
    if (a <= 0.01) return;
    const ga = ghost ? a * 0.5 : a;
    const rimHi = ghost ? C.sea5 : C.light, rimLo = ghost ? C.sea4 : C.hi, rimDk = ghost ? C.sea4 : C.mid;
    // 柄（从网口边缘沿 rot 方向伸出 50 像素，阶梯斜线）
    const bx0 = hx + Math.cos(rot) * r, by0 = hy + Math.sin(rot) * r;
    const hx2 = hx + Math.cos(rot) * (r + 50), hy2 = hy + Math.sin(rot) * (r + 50);
    for (let i = 0; i <= 28; i++) {
      const p = i / 28, px = bx0 + (hx2 - bx0) * p, py = by0 + (hy2 - by0) * p;
      const wd = i < 4 ? 6 : 4;
      R(px - wd / 2, py - wd / 2, wd, wd, ghost ? C.sea5 : (i % 6 >= 3 && i % 6 <= 4 ? C.sea3 : (i % 2 ? C.hi : C.mid)), ga);
      if (!ghost && i % 2 === 0) R(px - wd / 2, py - wd / 2, wd, 1, C.light, ga);
    }
    if (!ghost) {
      R(hx2 - 4, hy2 - 4, 8, 8, C.deep, a);
      R(hx2 - 3, hy2 - 3, 6, 6, C.hi2, a);
      R(hx2 - 2, hy2 - 2, 2, 2, C.light, a);
    }
    // 网口圆环（粗 4 像素）
    for (let dy = -r; dy <= r; dy++) {
      const wo = crw(r, dy);
      const ri = r - 4;
      if (Math.abs(dy) >= ri) { R(hx - wo, hy + dy, 2 * wo + 1, 1, ghost ? rimDk : (dy < 0 ? rimHi : rimLo), ga); continue; }
      const wi = crw(ri, dy);
      R(hx - wo, hy + dy, wo - wi, 1, ghost ? rimDk : (dy < 0 ? rimHi : rimLo), ga);
      R(hx + wi + 1, hy + dy, wo - wi, 1, ghost ? rimDk : rimLo, ga);
    }
    if (ghost) return;
    // 网兜网格（细线，圈内）
    for (let gx = -r + 7; gx <= r - 7; gx += 7) {
      const hh = Math.floor(Math.sqrt(Math.max(0, (r - 5) * (r - 5) - gx * gx)));
      if (hh > 0) R(hx + gx, hy - hh, 1, hh * 2, C.sea5, a * 0.5);
    }
    for (let gy = -r + 7; gy <= r - 7; gy += 7) {
      const ww = Math.floor(Math.sqrt(Math.max(0, (r - 5) * (r - 5) - gy * gy)));
      if (ww > 0) R(hx - ww, hy + gy, ww * 2, 1, C.sea5, a * 0.5);
    }
  }

  // ── 涟漪：像素椭圆环（扩散 + 淡出） ──
  function drawRipple(tt, t0, cx, cy, maxR, life = 0.56) {
    const p = (tt - t0) / life;
    if (p <= 0 || p >= 1) return;
    const rx = 12 + easeOut(p) * maxR, ry = Math.max(2, rx * 0.34);
    const a = 0.85 * (1 - p) * (1 - p * 0.25);
    ellipseDots(cx, cy, rx, ry, p < 0.2 ? C.plain : (p < 0.6 ? C.bubble : C.sea5), a, p < 0.2 ? 3 : 2);
    if (p < 0.62) ellipseDots(cx, cy, rx * 0.7, Math.max(2, ry * 0.7), C.sea5, a * 0.5, 2);
  }

  // ── 高潮暖光：卡包背后的分层光晕（层数按稀有度 1..4） ──
  function drawPeakGlow(tt) {
    if (tt < T.peak || tt > T.pop + 0.1) return;
    const q = clamp01((tt - T.peak) / (T.pop - T.peak));
    const fade = tt > T.pop ? clamp01(1 - (tt - T.pop) / 0.1) : 1;
    const warm = meta.tier >= 3;
    if (meta.glow >= 1) ellipseFill(STAGE.x, STAGE.y, Math.round(46 + q * 22), Math.round(58 + q * 26), warm ? GOLD.light : C.hi, (0.07 + q * 0.10) * fade);
    if (meta.glow >= 2) ellipseFill(STAGE.x, STAGE.y, Math.round(58 + q * 34), Math.round(70 + q * 38), warm ? GOLD.mid : C.sea5, (0.07 + q * 0.12) * fade);
    if (meta.glow >= 3) ellipseFill(STAGE.x, STAGE.y, Math.round(44 + q * 26), Math.round(54 + q * 30), C.hi2, (0.08 + q * 0.14) * fade);
    if (meta.glow >= 4) ellipseFill(STAGE.x, STAGE.y, Math.round(30 + q * 18), Math.round(38 + q * 22), C.light, (0.08 + q * 0.14) * fade);
  }

  // ── 搅动轨道上的弧线轨迹与残像 ──
  const orbitPos = (ang) => ({ x: ORB.cx + Math.cos(ang) * ORB.rx, y: ORB.cy + Math.sin(ang) * ORB.ry });

  // 各阶段网口位置（确定性）
  function netAt(tt) {
    // 默认：离场在右下
    const off = { x: 432, y: 596 + PY, rot: 0.82 };
    if (tt < T.appear) return null;
    if (tt < T.dip) { // 镜02 捞网出现：自右下斜入 → 悬停缸上方
      const p = clamp01((tt - T.appear) / 0.58);
      const k = easeOut(p);
      const x = lerp(off.x, 268, k), y = lerp(off.y, 222 + PY, k) + (p >= 1 ? Math.sin(tt * 9) * 1.5 : 0);
      return { x, y, rot: lerp(0.82, 0.62, k) };
    }
    if (tt < T.stir) { // 镜03 入水捞取：由悬停转为探入水位面并小幅试探
      const p = clamp01((tt - T.dip) / 0.6);
      if (p < 0.28) { const k = easeInOut(p / 0.28); return { x: lerp(268, 228, k), y: lerp(222 + PY, 296 + PY, k), rot: lerp(0.62, 0.72, k) }; }
      const k = (p - 0.28) / 0.72;
      const ang = 2.4 + k * 2.6;
      return { x: 224 + Math.cos(ang) * 14, y: 296 + PY + Math.sin(ang) * 9, rot: 0.74 + Math.sin(ang) * 0.2 };
    }
    if (tt < T.peak) { // 镜04 搅动加快：绕卡包椭圆轨道加速划动
      const p = clamp01((tt - T.stir) / (T.peak - T.stir));
      const ang = 2.2 + Math.PI * 2 * (1.05 * p + 0.55 * p * p);
      const pos = orbitPos(ang);
      return { x: pos.x, y: pos.y, rot: ang + 0.5 };
    }
    if (tt < T.pop + 0.14) { // 镜05/06：高潮继续搅动 → 抽身退场
      const p = (tt - T.peak) / (T.pop - T.peak);
      if (p < 0.62) {
        const ang = 2.2 + Math.PI * 2 * 1.6 + p * 9.5;
        const pos = orbitPos(ang);
        return { x: pos.x, y: pos.y, rot: ang + 0.5 };
      }
      const k = clamp01((tt - (T.peak + 0.62 * (T.pop - T.peak))) / 0.42);
      const ang = 2.2 + Math.PI * 2 * 1.6 + 0.62 * 9.5;
      const pos = orbitPos(ang);
      const e = easeIn(k);
      return { x: lerp(pos.x, off.x, e), y: lerp(pos.y, off.y, e), rot: lerp(ang + 0.5, 0.9, e) };
    }
    return null;
  }

  // ── 气泡：涟漪附近上浮的确定性气泡 + 高潮爆发气泡 ──
  function drawBubbles(tt) {
    // 常驻气泡（入水后逐步出现）
    const spawns = [1.08, 1.2, 1.34, 1.68, 1.78, 1.88, 1.98, 2.08, 2.16, 2.24];
    for (let i = 0; i < spawns.length; i++) {
      const age = tt - spawns[i];
      if (age < 0 || age > 0.62) continue;
      const p = age / 0.62;
      const ox = 198 + (rnd(i + 2) - 0.5) * 62, oy = 322 + PY + (rnd(i + 5) - 0.5) * 14;
      const x = ox + Math.sin(age * 9 + i * 1.3) * 3;
      const y = oy - age * (46 + (i % 3) * 10);
      const r = (i % 3 === 0) ? 4 : 3;
      bubble(x, y, r, 0.88 * (1 - p * 0.5));
    }
    // 镜05 气泡爆发：一圈小泡炸开（数量按稀有度 burst）
    const bp = (tt - (T.peak + 0.06)) / 0.3;
    if (bp > 0 && bp < 1) {
      for (let i = 0; i < meta.burst; i++) {
        const a = (i / meta.burst) * Math.PI * 2 + 0.4;
        const rad = 26 + easeOut(bp) * (26 + (i % 3) * 8);
        const x = STAGE.x + Math.cos(a) * rad;
        const y = STAGE.y + Math.sin(a) * rad * 0.62;
        const rr = bp < 0.5 ? 2 + (i % 2) : Math.max(1, 4 - Math.floor(bp * 4));
        bubble(x, y, rr, (1 - bp) * 0.95);
      }
    }
  }

  // ── 光核聚拢（镜05：粒子数 6..24 随稀有度增加，SSR/UR 染金） ──
  function drawCore(tt) {
    const q = clamp01((tt - (T.peak + 0.02)) / (T.pop - T.peak - 0.04));
    if (tt < T.peak + 0.02 || tt > T.pop + 0.06) return;
    const fade = tt > T.pop ? clamp01(1 - (tt - T.pop) / 0.06) : 1;
    const n = meta.core;
    const tint = meta.tier >= 3 ? GOLD.mid : C.hi2;
    for (let i = 0; i < n; i++) {
      const ang = i * 2.399 + tt * (meta.tier >= 3 ? 2.8 : 2.2);
      const r0 = 86 + (i % 3) * 10;
      const r = r0 * Math.pow(1 - q, 1.5);
      if (r < 3) continue;
      const x = STAGE.x + Math.cos(ang) * r;
      const y = STAGE.y + Math.sin(ang) * r * 0.78;
      const sz = i % 3 === 0 ? 4 : 3;
      R(x - sz / 2, y - sz / 2, sz, sz, i % 4 === 0 ? C.plain : (i % 3 === 0 ? tint : C.light), (0.35 + q * 0.65) * fade);
    }
    // 中心光核
    const g = meta.tier >= 3 ? 1 + (meta.tier - 2) * 0.12 : 1;
    disc(STAGE.x, STAGE.y, Math.round((5 + q * 14) * g), tint, 0.35 * fade);
    disc(STAGE.x, STAGE.y, Math.round((3 + q * 8) * g), C.light, 0.55 * fade);
    disc(STAGE.x, STAGE.y, Math.round((1 + q * 4) * g), C.plain, 0.85 * fade);
    if (q > 0.72) {
      const rr = Math.round((q - 0.72) / 0.28 * 34);
      ellipseDots(STAGE.x, STAGE.y + 14, 40 + rr, 24 + rr * 0.5, C.white, 0.7 * (1 - (q - 0.72) / 0.28), 2);
    }
  }

  // ── 弹出卡面的缩放曲线（过冲幅度按稀有度 1.02..1.08，越稀有回弹越有力） ──
  function cardScaleAt(tt) {
    const p = (tt - T.pop) / (T.end - T.pop);
    if (p <= 0) return 0;
    const ov = meta.overshoot;
    const keys = [[0, 0.16], [0.32, 0.44], [0.6, 0.8], [0.82, ov], [1, 1.0]];
    for (let i = 0; i + 1 < keys.length; i++) {
      if (p <= keys[i + 1][0]) {
        const k = (p - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
        return lerp(keys[i][1], keys[i + 1][1], k);
      }
    }
    return 1.0;
  }

  // ── 放射光（SR 短细 / SSR 金辉长芒 / UR 双层四色霓彩）：从卡面外缘向屏外逐段变细变淡 ──
  function drawRays(tt, a) {
    if (!meta.rays || a <= 0) return;
    const pal = AURA[meta.aura].ray;
    const rot = (tt - T.pop) * (meta.tier >= 4 ? 0.66 : meta.tier >= 3 ? 0.55 : 0.42);
    const hx = 150, hy = 206;
    const lenMin = meta.rayLen[0], lenMax = meta.rayLen[1];
    const baseW = meta.tier >= 3 ? 5 : 4;
    for (let i = 0; i < meta.rays; i++) {
      const ang = rot + (i / meta.rays) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // 射线从卡面矩形边缘外侧开始，向外延伸（SR 12/20px，SSR 20/32px，UR 24/38px）
      const tEdge = Math.min(hx / Math.max(0.0001, Math.abs(ca)), hy / Math.max(0.0001, Math.abs(sa)));
      const extra = i % 2 ? lenMin : lenMax;
      for (let k = 0; k <= 1.001; k += meta.rayStep) {
        const r = tEdge + 5 + extra * k;
        const x = CARD_CX + ca * r, y = CARD_CY + sa * r;
        const w = k < 0.4 ? baseW : k < 0.75 ? baseW - 1 : 2;
        R(x - w / 2, y - w / 2, w, w, pal[i % pal.length], a * (1 - k) * (meta.tier >= 3 ? 0.95 : meta.tier === 2 ? 0.9 : 0.8));
      }
    }
    // UR 专属：第二层反向慢转的细碎光针，形成霓彩星轨的层次
    if (meta.tier >= 4) {
      const rot2 = -rot * 0.55;
      for (let i = 0; i < 8; i++) {
        const ang = rot2 + (i / 8) * Math.PI * 2 + 0.2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const tEdge = Math.min(hx / Math.max(0.0001, Math.abs(ca)), hy / Math.max(0.0001, Math.abs(sa)));
        for (let k = 0; k <= 1.001; k += 0.18) {
          const r = tEdge + 7 + (lenMin + 12) * k;
          R(CARD_CX + ca * r - 1, CARD_CY + sa * r - 1, 2, 2, PRISM[(i + 2) % PRISM.length], a * (1 - k) * 0.8);
        }
      }
    }
  }

  // ── 卡面环绕光效（背后）：贴身光晕环（沿卡面外扩矩形的像素虚线框，缓慢流动 + 呼吸） ──
  // R 1 圈淡蓝微光 / SR 2 圈冷银流光 / SSR 3 圈金辉（粗颗粒）/ UR 4 圈霓彩（双色交错、相邻圈反向流转）
  function drawHalo(live, a) {
    if (!meta.halo || a <= 0) return;
    const pal = AURA[meta.aura].halo;
    const n = 64 + meta.halo * 10;                  // 每圈光点数
    const dash = meta.tier === 1 ? 0 : meta.tier === 2 ? 4 : meta.tier === 3 ? 5 : 4;
    const spd = meta.tier === 1 ? 0.018 : meta.tier === 2 ? 0.03 : meta.tier === 3 ? 0.045 : 0.06;
    for (let i = 0; i < meta.halo; i++) {
      const off = Math.round(6 + i * 3.5);          // 距卡面边 6 / 10 / 13 / 17 px
      const col = pal[i % pal.length];
      const sz = meta.tier >= 3 ? (i % 2 === 0 ? 3 : 2) : (i === 0 ? 2 : 1);
      const pulse = 0.5 + 0.5 * Math.sin(live * (2.0 + meta.tier * 0.45) - i * 1.15);
      const dir = i % 2 ? -1 : 1;
      frameRing(off, n + i * 10, col, sz, live * spd * dir * (1 + i * 0.18) + i * 0.37, a * (0.24 + 0.30 * pulse), dash);
    }
    // 贴身呼吸辉光（SR 以上）：卡面四周外扩 6–10px 的像素光带（4 条硬边矩形，卡面背后只露出外圈；比大椭圆填充省 render）
    if (meta.tier >= 2) {
      const gp = 0.5 + 0.5 * Math.sin(live * 2.0);
      const gb = 6 + (meta.tier - 2) * 2;
      const col = AURA[meta.aura].glow;
      const ga = a * (0.06 + 0.05 * gp + (meta.tier - 2) * 0.02);
      const fy0 = CARD_CY - 206, fy1 = CARD_CY + 206;
      R(30 - gb, fy0 - gb, 300 + gb * 2, gb, col, ga);
      R(30 - gb, fy1, 300 + gb * 2, gb, col, ga);
      R(30 - gb, fy0, gb, 412, col, ga);
      R(330, fy0, gb, 412, col, ga);
    }
  }

  // ── 卡面环绕光效（前景）：沿外扩边环绕的轨道光点 ──
  // R 2 颗 2px 微粒 / SR 4 枚 3×3 方点 / SSR 4 枚菱形金光（拖尾）/ UR 6 枚菱形彩光（双色拖尾）
  function drawOrbit(live, a) {
    if (!meta.orbit || a <= 0) return;
    const pal = AURA[meta.aura].orbit;
    const spd = meta.tier === 1 ? 0.05 : meta.tier === 2 ? 0.075 : meta.tier === 3 ? 0.095 : 0.115;
    const base = (live - T.pop) * spd;
    for (let i = 0; i < meta.orbit; i++) {
      const off = 10 + (i % 2) * 4;
      const u = base + i / meta.orbit + (i % 2 ? 0.03 : 0);
      const p = framePoint(off, u);
      const x = Math.round(p.x), y = Math.round(p.y);
      const col = pal[i % pal.length];
      const tw = 0.65 + 0.35 * Math.sin(live * 6 + i * 1.9);
      const al = a * (0.55 + 0.45 * tw);
      if (meta.tier === 1) {
        R(x - 1, y - 1, 2, 2, col, al * 0.85);
      } else if (meta.tier === 2) {
        R(x - 1, y - 1, 3, 3, col, al);
        R(x - 1, y - 1, 1, 1, C.white, al);
      } else {
        // 拖尾：沿反方向回溯 2 个点，颜色交替
        for (let s = 1; s <= 2; s++) {
          const tp = framePoint(off, u - s * 0.012);
          R(Math.round(tp.x) - 1, Math.round(tp.y) - 1, 2, 2, pal[(i + s) % pal.length], al * (s === 1 ? 0.5 : 0.25));
        }
        diamond(x, y, col, al);
        R(x, y, 1, 1, C.white, al);
      }
    }
  }

  // ── 角星迸发（SSR 4 角 / UR 8 点）：弹出瞬间沿卡角十字星芒扩散 ──
  function drawCornerFlares(tt) {
    if (!meta.corners) return;
    const age = tt - (T.pop + 0.05);
    if (age < 0 || age > 0.42) return;
    const p = age / 0.42;
    const cols = AURA[meta.aura].spark;
    const pts = [[30, CARD_CY - 206], [330, CARD_CY - 206], [30, CARD_CY + 206], [330, CARD_CY + 206]];
    if (meta.corners >= 8) pts.push([30, CARD_CY], [330, CARD_CY], [CARD_CX, CARD_CY - 206], [CARD_CX, CARD_CY + 206]);
    for (let i = 0; i < meta.corners; i++) {
      const pt = pts[i % pts.length];
      const x = pt[0], y = pt[1];
      const len = 2 + Math.round(easeOut(p) * (meta.tier >= 4 ? 13 : 9));
      const al = (1 - p) * 0.95;
      const col = cols[i % cols.length];
      R(x - len, y, len * 2 + 1, 1, col, al);
      R(x, y - len, 1, len * 2 + 1, col, al);
      R(x - 1, y - 1, 3, 3, C.light, al);
    }
  }

  // ── 弹出冲击环：圈数按稀有度 1..4 递增，环色取自对应光效主题 ──
  function drawShockRings(tt) {
    const pal = AURA[meta.aura].ring;
    for (let i = 0; i < meta.rings; i++) {
      const t0 = T.pop + i * 0.075;
      const life = 0.24 + i * 0.05;
      const k = (tt - t0) / life;
      if (k <= 0 || k >= 1) continue;
      const rx = 132 + easeOut(k) * (52 + i * 12), ry = 178 + easeOut(k) * (72 + i * 16);
      const col = i === 0 && meta.tier === 1 ? C.plain : pal[i % pal.length];
      const n = 96 + i * 14;
      const size = meta.tier >= 3 ? 3 : 2;
      for (let d = 0; d < n; d++) {
        const th = (d / n) * Math.PI * 2;
        R(CARD_CX + Math.cos(th) * rx - (size >> 1), CARD_CY + Math.sin(th) * ry - (size >> 1), size, size, col, (1 - k) * (0.8 - i * 0.1));
      }
    }
  }

  // ── 环绕星屑：数量 6..14，形态随稀有度（微粒 / 方点+小星 / 四角星芒 + 高光核） ──
  function drawSparkles(tt, a) {
    if (a <= 0) return;
    const n = meta.sparks;
    const hold = tt >= T.end; // 落定后缓慢绕行
    const pal = AURA[meta.aura].spark;
    const speed = meta.tier >= 3 ? 0.42 : 0.5;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + 0.38 + (tt - T.pop) * (hold ? 0.16 + meta.tier * 0.02 : speed);
      const rx = 160 + (i % 2) * 12, ry = 212 + (i % 3) * 6;
      const x = CARD_CX + Math.cos(ang) * rx, y = CARD_CY + Math.sin(ang) * ry;
      const tw = 0.55 + 0.45 * Math.sin(tt * (meta.tier >= 3 ? 8 + meta.tier : 9) + i * 1.7);
      const col = pal[i % pal.length];
      const al = a * (0.5 + 0.5 * tw);
      if (meta.tier === 1) {
        R(x - 1, y - 1, 2, 2, col, al * 0.85);
      } else if (meta.tier === 2) {
        if (i % 2) R(x - 1, y - 1, 2, 2, col, al);
        else star4(x, y, 2, col, al * 0.9);
      } else {
        const r = i % 3 === 0 ? (meta.tier >= 4 ? 4 : 3) : 2 + (i % 2);
        star4(x, y, r, col, al);
        if (i % 5 === 0) R(x, y, 1, 1, C.white, a);
      }
    }
  }

  function drawConfetti(tt) {
    if (!meta.confetti) return;
    const age = tt - (T.pop + 0.02);
    if (age < 0 || age > 1.2) return;
    const cols = [C.hi2, C.sea5, C.light, '#c9a2ff', '#8fe3ff'];
    for (let i = 0; i < meta.confetti; i++) {
      const side = i % 2 ? 1 : -1;
      const x0 = 180 + side * (132 + rnd(i + 1) * 34);
      const y0 = CARD_CY - 206 + rnd(i + 4) * 60;
      const x = x0 + Math.sin(age * 5 + i) * 8;
      const y = y0 + age * (70 + rnd(i + 8) * 60);
      if (y > AH - 6) continue;
      R(x, y, 4, 6, cols[i % cols.length], 0.9 * clamp01(1.25 - age));
    }
  }

  // ── 单帧渲染（tt 可大于 TOTAL：动画时间轴夹在 TOTAL，背景/环绕光效/星屑用实时时间持续流动） ──
  function render(tt) {
    const live = tt;
    tt = Math.max(0, Math.min(TOTAL, tt));
    const ph = phaseOf(tt);
    ctx.clearRect(0, 0, CW, CH);
    drawBackdrop(live);

    // 震屏（搅动渐强 / 高潮 / 弹出；强度按稀有度 0..3）
    let shake = 0;
    if (ph === 'stir') shake = Math.sin(clamp01((tt - T.stir) / 0.6) * Math.PI) * (0.5 + meta.tier * 0.25);
    else if (ph === 'peak') shake = meta.shake * 0.6;
    else if (ph === 'pop') shake = meta.shake * (1 - clamp01((tt - T.pop) / 0.18));
    const sx = shake > 0.3 ? Math.round(Math.sin(tt * 47) * shake) : 0;
    const sy = shake > 0.3 ? Math.round(Math.cos(tt * 39) * shake * 0.7) : 0;

    ctx.save();
    ctx.translate(sx * S, sy * S);

    // 1) 卡包（弹出后隐藏，被卡面覆盖）
    const cardSc = cardScaleAt(tt);
    if (ph !== 'pop' && ph !== 'hold') {
      let bdx = 0, bdy = Math.round(Math.sin(tt * 1.4) * 2);
      if (ph === 'dip') bdx = Math.round(Math.sin(tt * 22) * 1.5);
      if (ph === 'stir') { bdx += Math.round(Math.sin(tt * 30) * 2); bdy = Math.round(Math.cos(tt * 24) * 1.5); }
      if (ph === 'peak') { bdx += Math.round(Math.sin(tt * 40) * 2); bdy = Math.round(Math.cos(tt * 34) * 1.5); }
      drawPeakGlow(tt);
      drawPack(tt, bdx, bdy, 1);
    }

    // 2) 涟漪（道数按稀有度：R 2 / SR 3 / SSR 4 / UR 5）
    for (let i = 0; i < RIPPLES.length && i < meta.ripples; i++) {
      const rp = RIPPLES[i];
      if (tt >= rp.t0) drawRipple(tt, rp.t0, rp.cx, rp.cy, rp.maxR, rp.life);
    }

    // 3) 气泡
    drawBubbles(tt);

    // 4) 搅动弧线轨迹（镜04/05：轨迹层数与长度按稀有度 1..4 递增）
    if (ph === 'stir' || ph === 'peak' || (ph === 'pop' && tt < T.pop + 0.06)) {
      const netNow = netAt(tt);
      if (netNow) {
        // 以当前网口位置反推轨道角
        const angNow = Math.atan2((netNow.y - ORB.cy) / ORB.ry, (netNow.x - ORB.cx) / ORB.rx);
        const trailLen = (ph === 'peak' ? 1.0 : 0.55) + meta.trails * 0.15;
        const trailN = 12 + meta.trails * 4;
        const trailCols = meta.tier >= 4 ? PRISM : (meta.tier >= 3 ? [GOLD.mid, GOLD.light, C.hi2, C.light] : null);
        for (let k = 1; k <= trailN; k++) {
          const q = k / trailN;
          const ang = angNow - q * trailLen;
          const pos = orbitPos(ang);
          const sz = q < 0.28 ? 5 : q < 0.58 ? 4 : 3;
          const col = trailCols ? trailCols[k % trailCols.length] : (q < 0.1 ? C.hi2 : (k % 4 === 0 ? C.white : C.sea5));
          R(pos.x - sz / 2, pos.y - sz / 2, sz, sz, col, (1 - q) * 0.9);
        }
        // 第二道内圈水纹（SR 以上，搅动加快中后段出现）
        if (meta.trails >= 2 && (ph !== 'stir' || tt > T.stir + 0.22)) {
          const rx2 = ORB.rx * 0.66, ry2 = ORB.ry * 0.66;
          const innerN = 10 + meta.trails * 2;
          for (let k = 1; k <= innerN; k++) {
            const q = k / innerN;
            const ang = angNow - q * 0.9;
            const x2 = ORB.cx + Math.cos(ang) * rx2, y2 = ORB.cy + Math.sin(ang) * ry2;
            const sz = q < 0.4 ? 4 : 3;
            R(x2 - sz / 2, y2 - sz / 2, sz, sz, meta.tier >= 3 ? GOLD.light : C.sea4, (1 - q) * (meta.tier >= 3 ? 0.7 : 0.62));
          }
        }
        // 第三道外圈金辉轨迹（SSR 以上：更宽轨道、金/霓彩色，UR 更长）
        if (meta.trails >= 3) {
          const rx3 = ORB.rx * 1.16, ry3 = ORB.ry * 1.16;
          const outN = 8 + meta.trails * 2;
          for (let k = 1; k <= outN; k++) {
            const q = k / outN;
            const ang = angNow - q * (0.6 + meta.trails * 0.08);
            const x3 = ORB.cx + Math.cos(ang) * rx3, y3 = ORB.cy + Math.sin(ang) * ry3;
            const sz = q < 0.35 ? 4 : 3;
            const col = meta.tier >= 4 ? PRISM[k % PRISM.length] : GOLD.mid;
            R(x3 - sz / 2, y3 - sz / 2, sz, sz, col, (1 - q) * 0.8);
          }
        }
        // 残像（更早的网口轮廓）
        const ghosts = ph === 'peak' ? meta.ghosts + 1 : meta.ghosts;
        for (let g = 1; g <= ghosts; g++) {
          const ang = angNow - g * 0.35 - 0.2;
          const pos = orbitPos(ang);
          drawNet(pos.x, pos.y, ang + 0.5, 0.85 * (1 - g / (ghosts + 1.3)), { ghost: true });
        }
      }
    }

    // 5) 捞网主体
    const net = netAt(tt);
    if (net) {
      let na = 1;
      if (tt < T.appear + 0.12) na = clamp01((tt - T.appear) / 0.12);
      if (tt > T.pop + 0.1) na = Math.max(0, 1 - (tt - (T.pop + 0.1)) / 0.3);
      drawNet(net.x, net.y, net.rot, na);
      // 入画残像方点 2 枚（镜02）
      if (tt >= T.appear && tt < T.appear + 0.75) {
        for (let i = 0; i < 2; i++) {
          const k = clamp01((tt - T.appear - 0.08 - i * 0.1) / 0.42);
          if (k <= 0 || k >= 1) continue;
          const q = 1 - easeOut(k);
          const x = lerp(432, 268, q), y = lerp(596, 222, q);
          const a = Math.sin(k * Math.PI) * (i ? 0.6 : 0.85);
          R(x - 3, y - 3, 6, 6, C.light, a);
          R(x - 1, y - 1, 2, 2, C.plain, a);
        }
      }
      // 入水水花（镜03：网口触水瞬间）
      if (tt >= 1.1 && tt < 1.3) {
        const k = (tt - 1.1) / 0.2;
        for (let i = 0; i < 6; i++) {
          const dx = -12 + i * 5, dy = -Math.sin(k * Math.PI) * (6 + (i % 3) * 3);
          R(226 + dx, 318 + PY + dy, 2, 2, C.bubble, (1 - k) * 0.9);
        }
      }
    }

    // 6) 光核聚拢（镜05）
    drawCore(tt);
    // 起手脉冲（镜01：按下反馈）
    if (tt >= 0 && tt < 0.42) {
      const k = tt / 0.42;
      ellipseDots(PACK_CX, RIPPLE_C.y, 18 + k * 34, (18 + k * 34) * 0.34, C.white, (1 - k) * 0.55, 2);
    }

    // 7) 弹出卡片阶段（落定后进入 hold/ambient：卡面保持在最终位置，环绕光效继续流转；
    //    揭示页 DOM 卡面在落定同一帧盖在其上，画布卡面作为无缝垫底，不出现空白帧）
    if (ph === 'pop' || ph === 'hold') {
      // 闪白（弹出瞬间）
      const fa = tt >= T.pop ? Math.max(0, 1 - (tt - T.pop) / 0.2) * meta.flash : 0;
      if (fa > 0.01) R(0, 0, AW, AH, C.flash, fa);
      const sc = cardSc;
      const auraA = ph === 'hold' ? 1 : clamp01((sc - 0.42) / 0.36);
      // 卡面背后：贴身光晕环 / 放射光 / 冲击环
      drawHalo(live, auraA);
      drawRays(live, auraA);
      drawShockRings(live);
      // 卡面投影
      ellipseFill(CARD_CX, CARD_CY + Math.round(206 * sc) + 8, Math.round(120 * sc), Math.round(12 * sc), '#04101f', 0.4);
      // 卡面（PNG 300×412 原生 → 按 scale 放大）
      const cw = 300 * sc, ch = 412 * sc;
      ctx.drawImage(card, Math.round(CARD_CX - cw / 2) * S, Math.round(CARD_CY - ch / 2) * S, Math.round(cw) * S, Math.round(ch) * S);
      // 卡面前景：轨道光点 / 角星迸发 / 星屑 / 彩纸
      drawOrbit(live, auraA);
      drawCornerFlares(live);
      drawSparkles(live, clamp01((tt - T.pop - 0.06) / 0.18));
      drawConfetti(live);
    }
    ctx.restore();

    // 「获得新鱼」标签只在弹出→落定期间显示在动画层；落定交棒后由揭示页 .rv-tag 同位置接续
    if (badge) badge.classList.toggle('on', tt >= T.pop - 0.02 && !ambient);
    return ph;
  }

  // ── 时钟 / 循环 / 收尾待机 / 彻底停止 ──
  // 落定（TOTAL）后不立即结束：动画时间轴停在 TOTAL，背景光柱 / 微粒 / 背光 + 卡面环绕光效继续播放，
  // 直到界面层调用 stop()（点击「收好卡片」或切换到其它视图）才停 —— 背景动效不会突然消失。
  let curPhase = 'idle';
  let resolved = false, stopped = false, ambient = false, lastAmbient = 0;
  const AMBIENT_MS = 33;                 // 收尾待机约 30fps（持续流动且省电）
  function resolveOnce() { if (!resolved) { resolved = true; resolveP(); } }
  function enterAmbient() {
    if (ambient || stopped) return;
    ambient = true;
    if (badge) badge.classList.remove('on');
    wrap.removeEventListener('pointerdown', onSkip);
    wrap.classList.add('ambient');
    resolveOnce();
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    wrap.removeEventListener('pointerdown', onSkip);
    if (badge) badge.classList.remove('on');
    wrap.classList.remove('ambient');
    resolveOnce();
  }
  function onSkip() {
    if (stopped) return;
    // 点击画面跳过：直接落到落定帧并进入背景待机（继续播放，不突然消失）
    frozen = false;
    t = TOTAL;
    curPhase = render(TOTAL);
    enterAmbient();
    start = performance.now() - TOTAL * 1000;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    if (stopped) return;
    if (!ambient) {
      if (!frozen) t = (now - start) / 1000;
      curPhase = render(t);
      // 只有真实播放到 TOTAL 才交棒进入待机；seek(TOTAL) 冻结在落定帧（验证/截图用，不触发交棒）
      if (!frozen && t >= TOTAL) enterAmbient();
    } else {
      if (now - lastAmbient < AMBIENT_MS) { raf = requestAnimationFrame(frame); return; }
      lastAmbient = now;
      t = Math.max(TOTAL, (now - start) / 1000);   // 实时时间持续增长（rAF 时间戳可能略早于 skip 时刻，钳在 ≥TOTAL）
      curPhase = render(t);
    }
    raf = requestAnimationFrame(frame);
  }
  wrap.addEventListener('pointerdown', onSkip);

  // 调试 / 验证接口：seek(t) 冻结时间轴渲染确定帧；skip() 跳到落定并进入背景待机；stop() 彻底停止（清理）
  // @ts-ignore
  window.__packAnim = {
    meta,
    state() { return { t: +t.toFixed(3), phase: curPhase, done: resolved, ambient, stopped, total: TOTAL, fish: fish.id, rarity: fish.rarity }; },
    seek(tt) { frozen = true; t = Math.max(0, Math.min(TOTAL, tt)); curPhase = render(t); return { t, phase: curPhase }; },
    resume() { frozen = false; start = performance.now() - t * 1000; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); },
    skip() { onSkip(); },
    stop,
  };

  curPhase = render(0);
  start = performance.now();
  raf = requestAnimationFrame(frame);
  return { promise, skip: onSkip, stop };
}
