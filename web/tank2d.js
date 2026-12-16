// @ts-check
// 水族箱 Canvas2D 渲染器（默认路径）
// 底图：程序化烘焙的精细像素场景（assets/tank_bg_360.png，360×640，1:1 颗粒）
// 运行时：鱼群平移游动（84×52 鱼精灵 1:1 绘制，与整站同颗粒）
// 固定像素画布 360×640：与 UI 共用同一套逻辑像素，由 #scaler 整数倍最邻近放大（1080P = 3×）
import { FISH } from './data.js';

export const TANK_W = 360, TANK_H = 640;
const BAND = { top: [0.16, 0.34], mid: [0.36, 0.58], bottom: [0.60, 0.74] };
const SPEED = { 1: 2.1, 2: 2.5, 3: 2.9, 4: 3.3 };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function createTank2D(canvas, PIX) {
  const ctx = canvas.getContext('2d', { alpha: false });
  canvas.width = TANK_W; canvas.height = TANK_H;
  ctx.imageSmoothingEnabled = false;
  let pool = [], raf = 0, last = 0, running = false, t = 0, lastFishStep = 0;
  let bgReady = false;
  const bg = new Image();

  // 鱼图离屏缓存
  const art = {};
  for (const f of FISH) {
    const p = PIX[f.id]; if (!p) continue;
    const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
    const g = c.getContext('2d');
    const img = g.createImageData(p.w, p.h); img.data.set(p.rgba); g.putImageData(img, 0, 0);
    art[f.id] = c;
  }

  // ── 底图加载 ──
  try {
    bg.onload = () => { bgReady = true; redraw(); };
    bg.onerror = () => { bgReady = false; };
    bg.src = 'assets/tank_bg_360.png';
  } catch (e) { bgReady = false; }

  function drawFallbackBg() {
    ctx.fillStyle = '#164a78';
    ctx.fillRect(0, 0, TANK_W, TANK_H);
  }

  function drawBackground() {
    if (bgReady) ctx.drawImage(bg, 0, 0);
    else drawFallbackBg();
  }

  // 缸体底图按 1:1 绘制；鱼精灵 84×52 同样 1:1（1 鱼像素 = 1 逻辑像素 = 1080P 屏 3×3 方格）
  const FISH_SCALE = 1;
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

    // 鱼群：8fps 固定台阶推进 + 整像素取整 —— 表现为像素点的跳跃，而非平滑动画
    const fishStep = Math.floor(t * 8) / 8;
    const fishDt = fishStep !== lastFishStep ? (fishStep - lastFishStep) : 0;
    lastFishStep = fishStep;
    for (const o of pool) {
      o.x += o.dir * SPEED[o.f.rarity] * fishDt;
      o.drift += dt * 0.3;
      o.y = o.baseY + Math.round(Math.sin(o.drift));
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
        const half = (art[f.id].width >> 1) + 1;
        pool.push({
          f, dir, half, drift: hash(i * 21) * 6.28, y: 0,
          x: Math.round(half + (0.1 + 0.8 * hash(i * 7 + f.rarity)) * (TANK_W - half * 2)),
          baseY: Math.round(TANK_H * (b[0] + (b[1] - b[0]) * hash(i * 13 + 3))),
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
