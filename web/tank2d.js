// @ts-check
// 水族箱 Canvas2D 渲染器（默认路径）
// 底图：程序化烘焙的精细像素场景（assets/tank_bg_360.png，360×640，1:1 颗粒）
// 运行时：鱼群平移游动（84×52 鱼精灵 1:1 绘制，与整站同颗粒；鱼体显示长度按「等效显示体长」20/40/60/80px 生成；
// 规则：<5cm→5cm、5–20cm→10cm、>20–30cm→15cm、>30cm→20cm，个别鱼种可在 data.js DISPLAY_CM_OVERRIDE 手动覆盖）
// 画布 360×H：宽固定 360 逻辑像素，高随视口逻辑高度 H 伸展（上下占满屏幕）；
// 底图 360×640 在画布内垂直居中，超出部分用底图上下边缘 1:1 平铺延展。
import { FISH, displayCmOf, displayPxOf } from './data.js';

export const TANK_W = 360, TANK_H = 640;
const BASE_W = 360, BASE_H = 640;
const BAND = { top: [0.16, 0.34], mid: [0.36, 0.58], bottom: [0.60, 0.74] };
// 游动速度：按稀有度给基础值（较上一版整体约 +40%），再乘以 data.js 的鱼种 speed 系数（0.4–1.1）形成细微差异
const SPEED = { 1: 3.0, 2: 3.4, 3: 3.8, 4: 4.2 };
const speciesSpeed = (f) => SPEED[f.rarity] * (0.72 + 0.28 * (typeof f.speed === 'number' ? f.speed : 0.8));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function createTank2D(canvas, PIX) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const TW = TANK_W;
  let TH = TANK_H;
  canvas.width = TW; canvas.height = TH;
  ctx.imageSmoothingEnabled = false;
  let pool = [], raf = 0, last = 0, running = false, t = 0, lastFishStep = 0, lastMap = null;
  let bgReady = false;
  const bg = new Image();

  // 鱼图离屏缓存 + 可见鱼体宽度（按 alpha 列扫描）：用于游动边界，不同显示长度的鱼按真实占位活动
  const art = {}, body = {};
  for (const f of FISH) {
    const p = PIX[f.id]; if (!p) continue;
    const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
    const g = c.getContext('2d');
    const img = g.createImageData(p.w, p.h); img.data.set(p.rgba); g.putImageData(img, 0, 0);
    art[f.id] = c;
    let x0 = p.w, x1 = -1;
    for (let x = 0; x < p.w; x++) {
      for (let y = 0; y < p.h; y++) if (p.rgba[(y * p.w + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }
    }
    body[f.id] = x1 >= x0 ? (x1 - x0 + 1) : p.w;
  }

  // ── 底图加载 ──
  try {
    bg.onload = () => { bgReady = true; redraw(); };
    bg.onerror = () => { bgReady = false; };
    bg.src = 'assets/tank_bg_360.png';
  } catch (e) { bgReady = false; }

  function drawBackground() {
    if (!bgReady) {
      ctx.fillStyle = '#164a78';
      ctx.fillRect(0, 0, TW, TH);
      return;
    }
    const dy = Math.round((TH - BASE_H) / 2);
    if (dy > 0) {
      // 顶部：用底图最上方 32 行水面色带 1:1 向上平铺；底部：用最下方 32 行细砂带 1:1 向下平铺（不缩放，保持颗粒）
      for (let y = dy - 32; y > -32; y -= 32) ctx.drawImage(bg, 0, 0, BASE_W, 32, 0, y, BASE_W, 32);
      for (let y = dy + BASE_H; y < TH + 32; y += 32) ctx.drawImage(bg, 0, BASE_H - 32, BASE_W, 32, 0, y, BASE_W, 32);
    }
    ctx.drawImage(bg, 0, dy, BASE_W, BASE_H);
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
      o.x += o.dir * o.spd * fishDt;
      o.drift += dt * 0.3;
      o.y = o.baseY + Math.round(Math.sin(o.drift));
      if (o.x > TW - o.half) { o.x = TW - o.half; o.dir = -1; }
      else if (o.x < o.half) { o.x = o.half; o.dir = 1; }
      drawFish(o);
    }

    raf = requestAnimationFrame(frame);
  }

  function rebuild(tankMap) {
    lastMap = tankMap || {};
    pool = [];
    for (const f of FISH) {
      if (!tankMap || !tankMap[f.id]) continue;
      if (!art[f.id]) continue;
      const n = f.school >= 5 ? 5 : f.school >= 3 ? 3 : 1;
      const b = BAND[f.layer];
      for (let i = 0; i < n; i++) {
        const dir = (i + f.rarity) % 2 === 0 ? 1 : -1;
        const half = Math.max(8, Math.ceil((body[f.id] || art[f.id].width) / 2) + 1);   // 20px 小鱼贴边更近，80px 大鱼按实际体宽
        pool.push({
          f, dir, half, spd: speciesSpeed(f), drift: hash(i * 21) * 6.28, y: 0,
          x: Math.round(half + (0.1 + 0.8 * hash(i * 7 + f.rarity)) * (TW - half * 2)),
          baseY: Math.round(TH * (b[0] + (b[1] - b[0]) * hash(i * 13 + 3))),
        });
      }
    }
    return pool.length;
  }

  function redraw() {
    drawBackground();
    for (const o of pool) drawFish(o);
  }

  /** 逻辑高度变化（上下占满屏幕）：改画布高度并重算鱼群纵向分布，底图自动居中 + 边缘平铺 */
  function resize(h) {
    const nh = Math.max(TANK_H, Math.round(h || TANK_H));
    if (nh === TH) return;
    TH = nh;
    canvas.height = TH;
    if (lastMap) rebuild(lastMap);
    redraw();
  }

  return {
    rebuild, redraw, resize,
    /** 调试 / 验证：当前缸内鱼种的实际游动速度（逻辑像素/秒） */
    speeds() { const map = {}; for (const o of pool) map[o.f.id] = +o.spd.toFixed(3); return map; },
    /** 调试 / 验证：各鱼种水族箱显示长度（等效显示体长换算；实际体长数据保持不变） */
    display() {
      const map = {};
      for (const f of FISH) {
        map[f.id] = { actual: f.size, cm: displayCmOf(f.size, f.id), px: displayPxOf(f.size, f.id), bodyW: body[f.id] || 0 };
      }
      return map;
    },
    start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}
