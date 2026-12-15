// @ts-check
// 水族箱 Canvas2D 渲染器（兼容模式）
// 底图：PixelCore 材质/法线/AO 理念程序化烘焙的精细像素场景（assets/tank_bg.png）
// 运行时：气泡、浮游微粒、光柱尘埃、水面焦散、鱼群平移游动
// 固定像素画布 320×480（竖屏，高宽比 3:2），整数倍放大由 ui.js 负责
import { FISH } from './data.js';

// 缸体画布 = 整块 720×1280 画布，与显示 1:1（不再裁切底图）。
// 鱼精灵 84×52 按 2× 绘制 —— 鱼 1 像素 = 2×2 画布像素。
export const TANK_W = 720, TANK_H = 1280;
const BAND = { top: [0.16, 0.34], mid: [0.36, 0.58], bottom: [0.60, 0.74] };
const SPEED = { 1: 4.2, 2: 5.0, 3: 5.8, 4: 6.6 };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function createTank2D(canvas, PIX) {
  const ctx = canvas.getContext('2d', { alpha: false });
  canvas.width = TANK_W; canvas.height = TANK_H;
  ctx.imageSmoothingEnabled = false;
  let pool = [], raf = 0, last = 0, running = false, t = 0, lastFishStep = 0;
  let bgReady = false;
  const bg = new Image();
  // 8 个景深层（后→前）：底砂/近草/近石/中石/中草/远草/背景/水面

  // 鱼图离屏缓存
  const art = {};
  for (const f of FISH) {
    const p = PIX[f.id]; if (!p) continue;
    const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
    const g = c.getContext('2d');
    const img = g.createImageData(p.w, p.h); img.data.set(p.rgba); g.putImageData(img, 0, 0);
    art[f.id] = c;
  }

  // ── 粒子系统 ──
  // 气泡：从底部随机位置上升，带轻微左右摆动，大小不一
  const bubbles = [];
  for (let i = 0; i < 26; i++) {
    bubbles.push({
      x: 12 + hash(i * 3.1) * (TANK_W - 24),
      y: TANK_H * (0.55 + hash(i * 7.7) * 0.45),
      r: 1 + Math.floor(hash(i * 5.3) * 2.6),
      sp: 6 + hash(i * 2.9) * 12,
      ph: hash(i * 4.7) * 6.28,
    });
  }
  // 浮游微粒：缓慢漂移的小亮点，遍布水体
  const motes = [];
  for (let i = 0; i < 60; i++) {
    motes.push({
      x: hash(i * 9.1) * TANK_W,
      y: TANK_H * (0.08 + hash(i * 6.3) * 0.8),
      r: hash(i * 8.8) > 0.82 ? 2 : 1,
      sp: 1.5 + hash(i * 3.7) * 4,
      ph: hash(i * 5.5) * 6.28,
      a: 0.25 + hash(i * 2.2) * 0.45,
      beam: hash(i * 7.1) > 0.68,   // 光柱中的尘埃更亮
    });
  }

  // ── 底图加载 ──
  try {
    bg.onload = () => { bgReady = true; redraw(); };
    bg.onerror = () => { bgReady = false; };
    bg.src = 'assets/tank_bg.png';
  } catch (e) { bgReady = false; }

  // ── 绘制背景兜底（底图未加载时） ──
  function drawFallbackBg() {
    ctx.fillStyle = '#1d5469';        // 原则 4：平涂，不用渐变
    ctx.fillRect(0, 0, TANK_W, TANK_H);
  }

  // ── 水面焦散波纹：顶部动态亮纹 ──
  /* 背景：按后→前逐层叠加。水草层用"整像素列偏移"模拟摇晃——
     每次位移都是 1~2 个整像素的跳变（6fps 步进），不产生亚像素或平滑位移。 */
  function drawBackground() {
    // 底图整张绘制（原生 320×448，由 CSS 整数倍 2× 放大）
    if (bgReady) ctx.drawImage(bg, 0, 0);
    else drawFallbackBg();
  }

  function drawSurface() {
    const baseY = Math.round(TANK_H * 0.045);
    for (let x = 0; x < TANK_W; x += 3) {
      const y = baseY + Math.round(Math.sin(x * 0.09 + t * 1.4) * 1.5 + Math.sin(x * 0.031 - t * 0.8) * 1.2);
      ctx.fillStyle = 'rgba(190,244,228,0.55)';
      ctx.fillRect(x, y, 3, 1);
      if ((x & 1) === 0) { ctx.fillStyle = 'rgba(140,214,204,0.35)'; ctx.fillRect(x + 1, y + 2, 2, 1); }
    }
  }

  // ── 光柱尘埃（在光柱区域的微粒，闪烁） ──
  function drawMotes(dt) {
    for (const m of motes) {
      m.y -= m.sp * dt * 0.35;
      m.x += Math.sin(t * 0.7 + m.ph) * 0.18;
      if (m.y < TANK_H * 0.04) { m.y = TANK_H * 0.88; m.x = hash(m.ph * 100 + t) * TANK_W; }
      const tw = 0.75 + 0.25 * Math.sin(t * 2.2 + m.ph * 3);
      const a = m.a * tw * (m.beam ? 1.6 : 1);
      ctx.fillStyle = m.beam ? `rgba(214,250,226,${Math.min(0.9, a)})` : `rgba(180,224,214,${Math.min(0.7, a)})`;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.r, m.r);
    }
  }

  // ── 气泡（上升 + 摆动 + 高光） ──
  function drawBubbles(dt) {
    for (const b of bubbles) {
      b.y -= b.sp * dt;
      b.x += Math.sin(t * 1.6 + b.ph) * 0.25;
      if (b.y < TANK_H * 0.05) { b.y = TANK_H * (0.86 + hash(b.ph * 50 + t) * 0.1); b.x = 12 + hash(b.ph * 90 + t) * (TANK_W - 24); }
      const x = Math.round(b.x), y = Math.round(b.y), r = b.r;
      // 气泡：暗边 + 亮面 + 高光点（像素风，非抗锯齿圆）
      ctx.fillStyle = 'rgba(150,214,210,0.35)';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(206,246,238,0.55)';
      ctx.fillRect(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2);
      ctx.fillStyle = 'rgba(245,255,250,0.85)';
      ctx.fillRect(x - r, y - r, 1, 1);
    }
  }

  // ── 前景水草：像素点拟合曲线 + 逐点行波摇曳（兼容模式也保留水草动画） ──
  const weeds = [];
  for (let i = 0; i < 16; i++) {
    weeds.push({
      x: 6 + i * 20 + hash(i * 3.3) * 8,
      h: 26 + hash(i * 5.1) * 34,
      ph: hash(i * 2.7) * 6.28,
      tone: i % 3,
    });
  }
  const WEED_TONES = ['rgba(46,120,54,0.92)', 'rgba(64,150,62,0.9)', 'rgba(96,178,74,0.85)'];
  function drawWeeds(dt) {
    const baseY = TANK_H * 0.865;
    for (const w of weeds) {
      ctx.fillStyle = WEED_TONES[w.tone];
      const segs = 9;
      for (let s = 0; s < segs; s++) {
        const fy = s / segs;                       // 0 根 → 1 尖
        const sway = Math.sin(t * 1.5 + w.ph + fy * 2.4) * (2 + fy * fy * 6);
        const x = Math.round(w.x + sway);
        const y = Math.round(baseY - fy * w.h);
        const width = fy > 0.75 ? 1 : 2;
        ctx.fillRect(x, y, width, 2);
      }
    }
  }

  // 缸体贴图按 2× 整数放大显示（画布 640×896 = 原素材 320×448 的 2 倍，
  // 鱼精灵素材仍是 84×52 的网格），这里同样用整数 2× 绘制，像素点大小与素材一致
  const FISH_SCALE = 2;
  function drawFish(o) {
    const c = art[o.f.id]; if (!c) return;
    const w = c.width * FISH_SCALE, h = c.height * FISH_SCALE;
    ctx.save();
    ctx.translate(Math.round(o.x), Math.round(o.y));
    ctx.scale(-o.dir, 1);   // 鱼图原生朝左：向右游(dir=1)时镜像
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, -(w >> 1), -(h >> 1), w, h);
    ctx.restore();
  }

  function frame(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - last) / 1000) || 0; last = ts; t += dt;

    drawBackground();
    // 底图已是完整像素画：不再叠加尘埃 / 水面波点 / 气泡——
    // 那些会在底图上额外产生孤立像素点（用户要求：逐点还原，禁止添加噪点）。

    // 鱼群：8fps 固定台阶推进 + 整像素取整 —— 表现为像素点的跳跃，而非平滑动画
    const fishStep = Math.floor(t * 8) / 8;
    const fishDt = fishStep !== lastFishStep ? (fishStep - lastFishStep) : 0;
    lastFishStep = fishStep;
    for (const o of pool) {
      o.x += o.dir * SPEED[o.f.rarity] * fishDt;
      o.drift += dt * 0.3;
      o.y = o.baseY + Math.sin(o.drift) * 2;
      if (o.x > TANK_W - o.half) { o.x = TANK_W - o.half; o.dir = -1; }
      else if (o.x < o.half) { o.x = o.half; o.dir = 1; }
      drawFish(o);
    }


    raf = requestAnimationFrame(frame);
  }

  function rebuild(tankMap) {
    pool = [];
    for (const f of FISH) {
      if (!tankMap || !tankMap[f.id]) continue;
      if (!art[f.id]) continue;
      const n = f.school >= 5 ? 5 : f.school >= 3 ? 3 : 1;
      const b = BAND[f.layer];
      for (let i = 0; i < n; i++) {
        const dir = (i + f.rarity) % 2 === 0 ? 1 : -1;
        const half = (art[f.id].width >> 1) + 2;
        pool.push({
          f, dir, half, drift: hash(i * 21) * 6.28, y: 0,
          x: Math.round(half + (0.1 + 0.8 * hash(i * 7 + f.rarity)) * (TANK_W - half * 2)),
          baseY: TANK_H * (b[0] + (b[1] - b[0]) * hash(i * 13 + 3)),
        });
      }
    }
    return pool.length;
  }

  function redraw() {
    drawBackground();
    for (const o of pool) drawFish(o);
  }

  return {
    rebuild, redraw,
    start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}
