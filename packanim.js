// @ts-check
// 抽卡开包动画：玻璃鱼缸捞网捕捞（concept A · 4 阶段演出 · 3.06s 落定即交棒揭示页）
// ------------------------------------------------------------------
// 阶段 01 0.0s 静水待机：鱼缸 + 悬停捞网（与待机舞台 #packCanvas 同一套 tankscene 绘制；
//   首帧按待机画布最后一帧的姿态快照同步绘制，待机→动画无缝交棒，无空帧无跳变）
// 阶段 02 0.9s 入水搅动：捞网沉入水面 → 涟漪 1 圈 + 气泡 5 颗 + 鱼群四散
// 阶段 03 1.8s 捞起鱼影：捞网抬起 → 鱼影带 2 枚残像 + 宝石全亮 + 水珠回落
// 阶段 04 2.8s 弹出卡牌：卡面弹出（3.06s 落定；卡面 + 收好卡片按钮同帧出现）+ 捞网退场 + 气泡回落 3 颗
// 画布 360×640（美术像素 1:1）：弹出前透明底（露出 DOM 场景框/稀有度菱形/背景），弹出起绘制深海背景 + 卡面环绕光效
// 稀有度驱动（R/SR/SSR/UR）：卡面环绕光效主题 mist / ring / gold / prism 与弹出强度逐级递增

import { drawTankScene, SCENE } from './tankscene.js';

const AW = 360, S = 1;
// 画布高度 AH 随逻辑屏高 H 变化；以下为模块级当前布局（每次播放按 layout 重设）
let AH = 640, CW = AW, CH = 640;

// 配色：深海蓝 / 奶白 / 珊瑚橙（与整站一致）
const C = {
  deep: '#46341c', lo: '#bea97c', mid: '#bea97c', hi: '#f0e3c4', hi2: '#fc7f60', light: '#fff9e8', white: '#fff9e8',
  sea0: '#082236', sea1: '#0d2c4d', sea2: '#164a78', sea3: '#1e5f94', sea4: '#4aa0d2', sea5: '#a8dcf5',
  ink: '#082236', bubble: '#d6ecfa', flash: '#fff8ea', plain: '#ffffff',
  coral: '#fc7f60', coralLight: '#ffb29a', mint: '#b8e2fb',
};

// 稀有度专属环绕光效色板（像素硬色，无渐变）
const GOLD = { deep: '#e2a23c', mid: '#ffd86b', light: '#ffe9a6', hi: '#fff6d8' };
const PRISM = ['#ffd86b', '#8fe3ff', '#ffb29a', '#c9a2ff'];
const AURA = {
  mist: { halo: [C.sea5], glow: C.sea5, ring: [C.sea5, C.bubble], ray: [], spark: [C.sea5, C.bubble, C.light], orbit: [C.sea5, C.light] },
  ring: { halo: [C.sea5, C.light], glow: C.sea4, ring: [C.sea5, C.light], ray: [C.sea5, C.light], spark: [C.light, C.sea5, C.white], orbit: [C.sea5, C.white] },
  gold: { halo: [GOLD.mid, C.hi2, GOLD.light], glow: GOLD.deep, ring: [GOLD.mid, C.hi2, GOLD.light], ray: [GOLD.mid, GOLD.light, C.hi2, C.light], spark: [GOLD.mid, GOLD.hi, C.hi2, C.light], orbit: [GOLD.mid, GOLD.light] },
  prism: { halo: ['#c9a2ff', C.hi2, C.sea5, '#8fe3ff'], glow: '#c9a2ff', ring: [C.light, C.sea5, C.hi2, '#c9a2ff'], ray: [C.light, C.sea5, C.hi2, '#c9a2ff'], spark: ['#c9a2ff', C.sea5, C.hi2, '#8fe3ff'], orbit: ['#c9a2ff', C.hi2, C.sea5, '#8fe3ff'] },
};

// 时间轴（秒）：4 阶段关键帧（0.0 / 0.9 / 1.8 / 2.8）+ 弹出落定 3.06
const T = { idle: 0, dip: 0.9, lift: 1.8, pop: 2.8, end: 3.06 };
// 落定即交棒：TOTAL = T.end（3.06s）。卡面缩放到 1.0 的同一帧，揭示页同帧显示卡面 + 标签 + 收好卡片按钮。
const TOTAL = T.end;
const POP_DUR = T.end - T.pop;

// 稀有度 → 弹出阶段环绕光效复杂度与强度（R/SR/SSR/UR = 1..4，逐级递增）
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

// 舞台布局（基准 360×640 美术坐标；每次播放按 layout { H, packTop, cardTop } 纵向平移）
let PACK_TOP = 150;                      // #packWrap 顶边（全局逻辑 y；场景局部坐标 0..240 从这里起算）
const PACK_LEFT = 60;                    // #packWrap 左边（固定 x=60）
const CARD_CX = 180;
let CARD_CY = 302;                       // 弹出卡面中心（300×412 @ scale 1 → 顶边 = CARD_CY-206）

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t) => t * t;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const cardCache = new Map();
function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image load fail: ' + src));
    im.src = src;
  });
}
function loadCard(id) { if (!cardCache.has(id)) cardCache.set(id, loadImg(`assets/cards/${id}.png`)); return cardCache.get(id); }
/** 预热全部卡面图（空闲时后台调用：首次开包不再等网络，慢网下开场同样连续） */
export function preloadPackCards(ids) {
  if (!ids || typeof ids.length !== 'number') return;
  for (let i = 0; i < ids.length; i++) loadCard(ids[i]).catch(() => {});
}

/**
 * 播放抽卡开包序列（concept A · 玻璃鱼缸捞网捕捞）。
 * @param {HTMLElement} wrap 覆盖层容器（#gachaFx）
 * @param {{id:string, rarity:number, zh?:string}} fish
 * @param {{H?:number, packTop?:number, cardTop?:number}} layout
 * @param {{isNew?:boolean, pose?:{t:number}, onFirstFrame?:()=>void}} [opts]
 *        isNew=false 时不显示「获得新鱼」标签（重复鱼）；
 *        pose = 待机画布最后一帧姿态快照（首帧按同一姿态绘制，无缝续接）；
 *        onFirstFrame = 首帧同步绘制完成回调（调用方在此隐藏待机画布，同一任务内完成交棒）
 * @returns {Promise<{promise:Promise<void>, skip:()=>void}>}
 */
export async function playPackSequence(wrap, fish, layout = {}, opts = {}) {
  const meta = META[fish.rarity] || META[1];
  const isNew = !(opts && opts.isNew === false);
  const pose = (opts && opts.pose) || null;
  const T0 = pose && typeof pose.t === 'number' ? pose.t : 0;   // 待机场景时钟初相位（续接悬停摆动）
  if (!wrap.isConnected) return { promise: Promise.resolve(), skip() {}, stop() {} };

  const H = Math.max(640, Math.round(layout.H || 640));
  const packTop = Math.round(layout.packTop == null ? 150 : layout.packTop);
  const cardTop = Math.round(layout.cardTop == null ? 96 : layout.cardTop);
  AH = H; CW = AW; CH = AH;
  PACK_TOP = packTop;
  CARD_CY = cardTop + 206;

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
  let card = null;                       // 卡面图（弹出阶段才用）：异步加载、不阻塞首帧绘制
  const cardP = loadCard(fish.id);

  let t = 0, frozen = false, raf = 0, start = performance.now(), resolveP = () => {};
  const promise = new Promise((r) => { resolveP = r; });

  // ── 像素图元（坐标均为美术像素，S=1） ──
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
  // 卡面外扩矩形周长取点：u∈[0,1) 顺时针（左上角起）
  function framePoint(off, u) {
    const x0 = 30 - off, x1 = 330 + off, y0 = CARD_CY - 206 - off, y1 = CARD_CY + 206 + off;
    const w = x1 - x0, h = y1 - y0;
    const seg = ((u % 1) + 1) % 1 * 2 * (w + h);
    if (seg < w) return { x: x0 + seg, y: y0 };
    if (seg < w + h) return { x: x1, y: y0 + (seg - w) };
    if (seg < 2 * w + h) return { x: x1 - (seg - w - h), y: y1 };
    return { x: x0, y: y1 - (seg - 2 * w - h) };
  }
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
    if (tt < T.dip) return 'idle';
    if (tt < T.lift) return 'dip';
    if (tt < T.pop) return 'lift';
    if (tt < T.end) return 'pop';
    return 'hold';
  }

  // ── 深海背景（弹出阶段起绘制，落定后继续在揭示页背后流动） ──
  function drawBackdrop(tt) {
    const bands = ['#051c30', '#082236', '#0a2a44', '#0c324f'];
    const bh = Math.ceil(AH / 4);
    for (let i = 0; i < 4; i++) R(0, i * bh, AW, bh, bands[i]);
    const br = 1 + 0.05 * Math.sin(tt * 2.2);
    ellipseFill(180, CARD_CY, Math.round(118 * br), Math.round(128 * br), C.sea3, 0.07);
    ellipseFill(180, CARD_CY, Math.round(94 * br), Math.round(102 * br), C.sea3, 0.08);
    ellipseFill(180, CARD_CY, Math.round(68 * br), Math.round(76 * br), C.sea4, 0.08);
    for (let s = 0; s < 3; s++) {
      const off = (tt * (4 + s * 2) + s * 140) % 460 - 50;
      for (let y = 0; y < AH; y += 4) {
        const cxk = off + y * 0.42 + s * 34, wd = 18 + s * 7;
        const xa = Math.max(0, Math.round(cxk - wd / 2 - y * 0.05)), xb = Math.min(AW, Math.round(cxk + wd / 2 - y * 0.02));
        if (xb > xa) R(xa, y, xb - xa, 4, '#a8dcf5', 0.05 + s * 0.01);
      }
    }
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

  // ── 弹卡缩放曲线（过冲按稀有度 1.02..1.08） ──
  function cardScaleAt(tt) {
    const p = (tt - T.pop) / POP_DUR;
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

  // ── 放射光（SR 短细 / SSR 金辉长芒 / UR 双层四色霓彩） ──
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
      const tEdge = Math.min(hx / Math.max(0.0001, Math.abs(ca)), hy / Math.max(0.0001, Math.abs(sa)));
      const extra = i % 2 ? lenMin : lenMax;
      for (let k = 0; k <= 1.001; k += meta.rayStep) {
        const r = tEdge + 5 + extra * k;
        const x = CARD_CX + ca * r, y = CARD_CY + sa * r;
        const w = k < 0.4 ? baseW : k < 0.75 ? baseW - 1 : 2;
        R(x - w / 2, y - w / 2, w, w, pal[i % pal.length], a * (1 - k) * (meta.tier >= 3 ? 0.95 : meta.tier === 2 ? 0.9 : 0.8));
      }
    }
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

  // ── 卡面环绕光效（背后）：贴身光晕环（外扩矩形像素虚线框，缓慢流动 + 呼吸） ──
  function drawHalo(live, a) {
    if (!meta.halo || a <= 0) return;
    const pal = AURA[meta.aura].halo;
    const n = 64 + meta.halo * 10;
    const dash = meta.tier === 1 ? 0 : meta.tier === 2 ? 4 : meta.tier === 3 ? 5 : 4;
    const spd = meta.tier === 1 ? 0.018 : meta.tier === 2 ? 0.03 : meta.tier === 3 ? 0.045 : 0.06;
    for (let i = 0; i < meta.halo; i++) {
      const off = Math.round(6 + i * 3.5);
      const col = pal[i % pal.length];
      const sz = meta.tier >= 3 ? (i % 2 === 0 ? 3 : 2) : (i === 0 ? 2 : 1);
      const pulse = 0.5 + 0.5 * Math.sin(live * (2.0 + meta.tier * 0.45) - i * 1.15);
      const dir = i % 2 ? -1 : 1;
      frameRing(off, n + i * 10, col, sz, live * spd * dir * (1 + i * 0.18) + i * 0.37, a * (0.24 + 0.30 * pulse), dash);
    }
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
        for (let s = 1; s <= 2; s++) {
          const tp = framePoint(off, u - s * 0.012);
          R(Math.round(tp.x) - 1, Math.round(tp.y) - 1, 2, 2, pal[(i + s) % pal.length], al * (s === 1 ? 0.5 : 0.25));
        }
        diamond(x, y, col, al);
        R(x, y, 1, 1, C.white, al);
      }
    }
  }

  // ── 角星迸发（SSR 4 角 / UR 8 点） ──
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

  // ── 弹出冲击环：圈数按稀有度 1..4 递增 ──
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

  // ── 环绕星屑：数量 6..14，形态随稀有度 ──
  function drawSparkles(tt, a) {
    if (a <= 0) return;
    const n = meta.sparks;
    const hold = tt >= T.end;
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

  // ── 捞网 / 鱼群 / 涟漪 / 气泡 4 阶段参数（局部坐标 240×240） ──
  const HOV = SCENE.NET_HOVER, DIP = SCENE.NET_DIP, LIFT = SCENE.NET_LIFT, EXIT = SCENE.NET_EXIT;
  const WATER_Y = SCENE.WATER_Y;
  const FISH_IDLE = SCENE.FISH_IDLE;
  const FISH_SCATTER = [{ x: 52, y: 198, dir: -1 }, { x: 186, y: 170, dir: 1 }, { x: 152, y: 208, dir: 1 }];

  function netPose(tt) {
    const n = { x: HOV.x, y: HOV.y, rot: HOV.rot, alpha: 1, gem: 0.2, spark: 0 };
    if (tt < T.dip) {
      // 待机悬停：以 T0 为初相位续接摆动（0→0.72s 摆幅线性收敛到 0），0.72→0.9s 微抬准备入水
      const settle = 1 - clamp01(tt / 0.72);
      n.y = HOV.y + Math.round(Math.sin((tt + T0) * 1.5) * settle);
      n.rot = HOV.rot + Math.sin((tt + T0) * 0.9) * 0.025 * settle;
      n.gem = 0.22 + 0.12 * (0.5 + 0.5 * Math.sin((tt + T0) * 2.1));
      const a = easeIn(clamp01((tt - 0.72) / 0.18));
      n.y -= Math.round(a * 3); n.rot += a * 0.05;
      return n;
    }
    if (tt < T.lift) {
      const p = (tt - T.dip) / (T.lift - T.dip);
      if (p < 0.38) {
        const k = easeOut(p / 0.38);
        n.x = lerp(HOV.x, DIP.x, k); n.y = lerp(HOV.y - 3, DIP.y, k); n.rot = lerp(HOV.rot + 0.05, DIP.rot, k);
      } else {
        const q = (p - 0.38) / 0.62;
        n.x = DIP.x + Math.round(Math.sin(q * Math.PI * 4.5) * 3);
        n.y = DIP.y + Math.round(Math.sin(q * Math.PI * 5.5 + 0.6) * 2.5);
        n.rot = DIP.rot + Math.sin(q * Math.PI * 6) * 0.12;
      }
      // 宝石亮度自待机姿态平滑过渡到入水搅动（避免入水瞬间 1px 跳变）
      const gIdle = 0.22 + 0.12 * (0.5 + 0.5 * Math.sin((tt + T0) * 2.1));
      const gDip = 0.24 + 0.08 * Math.sin(tt * 6);
      n.gem = p < 0.2 ? lerp(gIdle, gDip, p / 0.2) : gDip;
      return n;
    }
    if (tt < T.pop) {
      const p = (tt - T.lift) / (T.pop - T.lift);
      const rise = 0.38;
      if (p < rise) {
        const k = easeOut(p / rise);
        n.x = lerp(DIP.x, LIFT.x, k); n.y = lerp(DIP.y, LIFT.y, k); n.rot = lerp(DIP.rot, LIFT.rot, k);
      } else {
        const q = (p - rise) / (1 - rise);
        n.x = LIFT.x + Math.round(Math.sin(q * Math.PI * 2) * 1.5);
        n.y = LIFT.y + Math.round(Math.sin(q * Math.PI * 2 + 0.8) * 1.5);
        n.rot = LIFT.rot + Math.sin(q * Math.PI * 2.2) * 0.04;
      }
      n.gem = lerp(0.3, 1, easeOut(clamp01((p - 0.12) / 0.38)));
      n.spark = clamp01((p - 0.22) / 0.35) * (0.72 + 0.28 * Math.sin(tt * 10));
      return n;
    }
    const k = easeIn(clamp01((tt - T.pop) / POP_DUR));
    n.x = lerp(LIFT.x, EXIT.x, k); n.y = lerp(LIFT.y, EXIT.y, k); n.rot = lerp(LIFT.rot, EXIT.rot, k);
    n.alpha = Math.max(0, 1 - k * 1.25); n.gem = 0; n.spark = 0;
    return n;
  }

  function fishAt(tt) {
    const out = [];
    const k = easeOut(clamp01((tt - 1.02) / 0.58));
    for (let i = 0; i < FISH_IDLE.length; i++) {
      const a = FISH_IDLE[i], b = FISH_SCATTER[i];
      const x = lerp(a.x, b.x, k);
      const y = lerp(a.y, b.y, k) + Math.round(Math.sin(tt * 3 + i * 2) * 0.8 * k);
      out.push({ x: Math.round(x), y: Math.round(y), dir: a.dir, alpha: 1 });
    }
    // 捞起时 2 枚鱼影残像：自水底升向网口并淡出
    if (tt >= T.lift - 0.04 && tt < T.lift + 0.72) {
      for (let g = 0; g < 2; g++) {
        const t0 = T.lift - 0.02 + g * 0.1;
        const q = clamp01((tt - t0) / 0.62);
        if (q <= 0 || q >= 1) continue;
        const e = easeOut(q);
        const sx = 112 + g * 24, sy = 182 - g * 6;
        const ex2 = 120 + g * 8, ey = 126;
        const x = lerp(sx, ex2, e) + Math.sin(q * 8 + g) * 4;
        const y = lerp(sy, ey, e);
        const a = Math.sin(q * Math.PI) * 0.78;
        out.push({ x: Math.round(x), y: Math.round(y), dir: g ? 1 : -1, alpha: a, ghost: true });
      }
    }
    return out;
  }

  function ripplesAt(tt) {
    const list = [];
    const r0 = (tt - 0.98) / 0.46;
    if (r0 > 0 && r0 < 1) {
      const rx0 = 5 + easeOut(r0) * 30;
      list.push({ x: 127, y: WATER_Y + 1, rx: rx0, ry: Math.max(2, rx0 * 0.24), a: 0.95 * (1 - r0), col: '#d6ecfa' });
    }
    const r1 = (tt - 1.06) / 0.62;
    if (r1 > 0 && r1 < 1) {
      const rx = 8 + easeOut(r1) * 46;
      list.push({ x: 127, y: WATER_Y + 1, rx, ry: Math.max(2, rx * 0.24), a: 0.95 * (1 - r1) * (1 - r1 * 0.25), col: r1 < 0.45 ? '#d6ecfa' : '#7cc8f0' });
    }
    const r2 = (tt - (T.lift + 0.02)) / 0.52;
    if (r2 > 0 && r2 < 1) {
      const rx = 6 + easeOut(r2) * 30;
      list.push({ x: 126, y: WATER_Y + 1, rx, ry: Math.max(2, rx * 0.24), a: 0.6 * (1 - r2), col: '#7cc8f0' });
    }
    return list;
  }

  function bubblesAt(tt) {
    const list = [];
    // 入水瞬间水花：4 颗小水珠自水面溅起回落
    const sp0 = [0.98, 1.03, 1.08, 1.14];
    for (let i = 0; i < sp0.length; i++) {
      const age = tt - sp0[i];
      if (age < 0 || age > 0.3) continue;
      const p = age / 0.3;
      const dir = i % 2 ? 1 : -1;
      const x = 127 + dir * (6 + i * 3) + dir * p * 6;
      const y = WATER_Y - Math.sin(p * Math.PI) * (10 + (i % 2) * 4) + p * 2;
      list.push({ x: Math.round(x), y: Math.round(y), r: i % 3 === 0 ? 2 : 1, a: 0.95 * (1 - p * 0.6) });
    }
    // 入水搅动：气泡 5 颗自网口上浮
    const sp1 = [1.12, 1.25, 1.38, 1.52, 1.66];
    for (let i = 0; i < sp1.length; i++) {
      const age = tt - sp1[i];
      if (age < 0 || age > 0.62) continue;
      const p = age / 0.62;
      const x = 118 + (i - 2) * 4 + Math.sin(age * 9 + i * 1.7) * 2.5;
      const y = 154 - p * (22 + (i % 3) * 4) - (i % 2) * 4;
      list.push({ x: Math.round(x), y: Math.round(y), r: i % 3 === 0 ? 3 : 2, a: 0.95 * (1 - p * 0.55) });
    }
    // 捞起：水珠/气泡从网底落回水面（竖向虚线感）
    const sp2 = [1.84, 1.95, 2.07, 2.20, 2.34];
    for (let i = 0; i < sp2.length; i++) {
      const age = tt - sp2[i];
      if (age < 0 || age > 0.46) continue;
      const p = age / 0.46;
      const x = 124 + (i % 2 ? 3 : -3) + Math.sin(age * 12 + i) * 1.5;
      const y = 104 + p * (36 + (i % 2) * 6);
      list.push({ x: Math.round(x), y: Math.round(y), r: i % 2 ? 2 : 1, a: 0.9 * (1 - p * 0.5) });
    }
    return list;
  }

  // 弹出阶段回落的气泡 3 颗（全局坐标，画在深海底景上）
  function drawPopBubbles(live) {
    const age = live - (T.pop + 0.02);
    if (age < 0 || age > 1.0) return;
    const starts = [[118, 176, 3], [244, 164, 2], [206, 146, 2]];
    for (let i = 0; i < 3; i++) {
      const [x0, y0, r] = starts[i];
      const p = clamp01(age / 0.55);
      const y = y0 + easeIn(p) * 34;
      const x = x0 + Math.sin(age * 5 + i * 2) * 4;
      const a = 0.9 * clamp01(1 - (age - 0.45) / 0.55);
      if (a <= 0.02) continue;
      if (r === 3) {
        R(x - 2, y - 3, 4, 6, '#bfe4fb', a); R(x - 3, y - 2, 6, 4, '#bfe4fb', a);
        R(x - 2, y - 2, 2, 2, '#fff9e8', a);
      } else {
        R(x - 1, y - 1, 4, 2, '#d6ecfa', a); R(x, y - 2, 2, 4, '#d6ecfa', a);
        R(x - 1, y - 1, 1, 1, '#fff9e8', a);
      }
    }
  }

  // ── 单帧渲染（tt 可大于 TOTAL：动画时间轴夹在 TOTAL，落定后背景/环绕光效用实时时间持续流动） ──
  function render(tt) {
    const live = tt;
    tt = Math.max(0, Math.min(TOTAL, tt));
    const ph = phaseOf(tt);
    ctx.clearRect(0, 0, CW, CH);
    if (tt < T.pop) {
      // 阶段 01-03：透明底，露出 DOM 场景框/稀有度菱形/背景；绘制鱼缸 + 捞网场景（与待机同一绘制）
      const net = netPose(tt);
      const fish = fishAt(tt);
      const ripples = ripplesAt(tt);
      const bubbles = bubblesAt(tt);
      // 光照状态与待机场景同一公式（以 T0 为初相位续接）：待机最后一帧 → 动画首帧逐像素一致
      const shaftA = 0.86 + 0.14 * Math.sin((live + T0) * 1.3);
      const baseGlow = 0.12 + 0.08 * Math.sin((live + T0) * 1.7);
      const evGlow = tt >= T.dip && tt < T.dip + 0.6 ? (1 - (tt - T.dip) / 0.6) * 0.8
        : tt >= T.lift && tt < T.lift + 0.5 ? (1 - (tt - T.lift) / 0.5) * 0.6 : 0;
      const surfaceGlow = baseGlow + evGlow;
      ctx.save();
      ctx.translate(PACK_LEFT, PACK_TOP);
      drawTankScene(ctx, { t: live + T0, net, fish, water: { shaftA, surfaceGlow, ripples }, bubbles });
      ctx.restore();
    } else {
      // 阶段 04：弹出卡牌 → 落定（深海底景 + 大卡 + 稀有度环绕光效 + 气泡回落 3 颗）
      drawBackdrop(live);
      const sc = cardScaleAt(tt);
      let shake = tt < T.pop + 0.18 ? meta.shake * (1 - clamp01((tt - T.pop) / 0.18)) : 0;
      const sx = shake > 0.3 ? Math.round(Math.sin(tt * 47) * shake) : 0;
      const sy = shake > 0.3 ? Math.round(Math.cos(tt * 39) * shake * 0.7) : 0;
      ctx.save();
      ctx.translate(sx * S, sy * S);
      drawPopBubbles(live);
      const fa = Math.max(0, 1 - (tt - T.pop) / 0.22) * meta.flash;
      if (fa > 0.01) R(0, 0, AW, AH, C.flash, fa);
      const auraA = tt >= T.end ? 1 : clamp01((sc - 0.42) / 0.36);
      drawHalo(live, auraA);
      drawRays(live, auraA);
      drawShockRings(live);
      ellipseFill(CARD_CX, CARD_CY + Math.round(206 * sc) + 8, Math.round(120 * sc), Math.round(12 * sc), '#04101f', 0.4);
      const cw = 300 * sc, ch = 412 * sc;
      ctx.drawImage(card, Math.round(CARD_CX - cw / 2) * S, Math.round(CARD_CY - ch / 2) * S, Math.round(cw) * S, Math.round(ch) * S);
      drawOrbit(live, auraA);
      drawCornerFlares(live);
      drawSparkles(live, clamp01((tt - T.pop - 0.06) / 0.18));
      drawConfetti(live);
      ctx.restore();
    }
    // 「获得新鱼」标签只在弹出→落定期间显示在动画层；落定交棒后由揭示页 .rv-tag 同位置接续
    if (badge) badge.classList.toggle('on', isNew && tt >= T.pop - 0.02 && !ambient);   // 仅抽出此前未拥有的新鱼时显示「获得新鱼」
    return ph;
  }

  // ── 时钟 / 循环 / 收尾待机 / 彻底停止 ──
  let curPhase = 'idle';
  let resolved = false, stopped = false, ambient = false, lastAmbient = 0;
  const AMBIENT_MS = 33;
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
    if (stopped || !card) return;     // 卡面未就绪前不跳过（时间轴尚未启动）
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
      t = Math.max(TOTAL, (now - start) / 1000);
      curPhase = render(t);
    }
    raf = requestAnimationFrame(frame);
  }
  wrap.addEventListener('pointerdown', onSkip);

  // 首帧同步绘制（姿态 = 待机画布最后一帧）→ 同一任务内通知调用方隐藏待机画布：待机→动画无缝交棒，无空帧
  curPhase = render(0);
  if (opts && typeof opts.onFirstFrame === 'function') { try { opts.onFirstFrame(); } catch (e) { /* ignore */ } }

  // 卡面图异步加载：加载期间画面停在待机姿态（t=0，不闪断）；就绪后再启动时间轴并暴露调试接口
  try { card = await cardP; } catch (e) { console.warn('[pack] 卡面加载失败', e); }
  if (stopped || !canvas.isConnected || !wrap.classList.contains('on')) { stop(); return { promise, skip: onSkip, stop }; }

  // 调试 / 验证接口：seek(t) 冻结时间轴渲染确定帧；skip() 跳到落定并进入背景待机；stop() 彻底停止（清理）
  // @ts-ignore
  window.__packAnim = {
    meta,
    state() { return { t: +t.toFixed(3), phase: curPhase, done: resolved, ambient, stopped, total: TOTAL, fish: fish.id, rarity: fish.rarity, isNew }; },
    seek(tt) { frozen = true; t = Math.max(0, Math.min(TOTAL, tt)); curPhase = render(t); return { t, phase: curPhase }; },
    resume() { frozen = false; start = performance.now() - t * 1000; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); },
    skip() { onSkip(); },
    stop,
  };

  start = performance.now();
  raf = requestAnimationFrame(frame);
  return { promise, skip: onSkip, stop };
}
