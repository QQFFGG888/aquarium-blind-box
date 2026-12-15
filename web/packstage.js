// @ts-check
// 抽卡舞台（待机）：精灵堆叠 3D 旋转卡包 · Canvas2D 精灵帧动画
// ------------------------------------------------------------------
// 图集：assets/pack/pack_spin.png（6×4 帧，每帧 240×240，透明底 + 烘焙地面阴影）
// 生成：tools/gen_pack_spin.py —— 15 层像素切片精灵（背封面 / 金箔边芯 + 立体金珠 / 正封面）
//       按 24 个偏航角（15° 步进）旋转投影 + z-buffer 堆叠成 3D 效果视图。
// 待机：24 帧 8fps 连续自转（3 秒一圈）+ 上下浮动 ±2px + 阶梯椭圆背光 + 四角星芒闪烁；
//       全部坐标取整、imageSmoothingEnabled=false，无 AA。离屏自动暂停。

const ATLAS_URL = 'assets/pack/pack_spin.png';
const FRAME = 240, COLS = 6, ROWS = 4, FRAMES = 24, FPS = 8;

/** 阶梯椭圆光晕（整数像素行填充） */
function pixelEllipse(ctx, cx, cy, rx, ry, style) {
  ctx.fillStyle = style;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5);
    ctx.fillRect(cx - w, cy + dy, 2 * w + 1, 1);
  }
}

/** 4 向像素星芒（与 gacha-anim star4 同形） */
function pixelStar4(ctx, cx, cy, r, style) {
  ctx.fillStyle = style;
  for (let d = -r; d <= r; d++) {
    const wd = Math.max(0, Math.round((r - Math.abs(d)) * 0.42));
    if (wd) {
      ctx.fillRect(cx - wd, cy + d, 2 * wd + 1, 1);
      ctx.fillRect(cx + d, cy - wd, 1, 2 * wd + 1);
    } else {
      ctx.fillRect(cx, cy + d, 1, 1);
      ctx.fillRect(cx + d, cy, 1, 1);
    }
  }
  ctx.fillRect(cx - 1, cy - 1, 3, 3);
}

/**
 * 创建抽卡舞台（待机旋转卡包）。
 * @param {HTMLCanvasElement} canvas
 * @param {{W?:number, H?:number}} [cfg]
 */
export async function createPackStage(canvas, cfg = {}) {
  const W = cfg.W || FRAME, H = cfg.H || FRAME;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  ctx.imageSmoothingEnabled = false;

  // 加载旋转卡包图集
  const atlas = new Image();
  await new Promise((res, rej) => {
    atlas.onload = () => res(null);
    atlas.onerror = () => rej(new Error('pack_spin atlas load fail'));
    atlas.src = ATLAS_URL;
  });

  // 舞台中心与星芒（画布像素坐标，基于 240×240 设计；其它尺寸按比例偏移）
  const cx = W / 2, cy = H / 2;
  const ox = Math.round((W - FRAME) / 2), oy = Math.round((H - FRAME) / 2);
  // [dx, dy, 半径, 相位]
  const SPARKS = [
    [-66, -36, 3, 0.0],
    [68, -24, 2, 1.3],
    [-60, 52, 2, 2.1],
    [64, 56, 3, 3.4],
  ];
  const DUST = [
    [-74, 0.7, 0], [78, 1.1, 60], [-46, 0.5, 112], [52, 0.9, 150],
  ];

  let running = false, raf = 0, lastDraw = -1, clock = 0, curFrame = 0;
  let mode = 'idle';

  function draw() {
    const t = clock;
    ctx.clearRect(0, 0, W, H);

    // 1) 舞台背光：三层阶梯椭圆（呼吸式明暗）
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.8);
    pixelEllipse(ctx, cx, cy + 2, 100, 106, 'rgba(40,146,166,0.10)');
    pixelEllipse(ctx, cx, cy + 2, 80, 86, 'rgba(42,152,172,0.12)');
    pixelEllipse(ctx, cx, cy + 2, 58, 64, 'rgba(76,185,201,0.12)');
    ctx.globalAlpha = 1;

    // 2) 旋转卡包帧（图集 6×4；上下浮动取整像素）
    curFrame = Math.floor(t * FPS) % FRAMES;
    const bob = Math.round(Math.sin(t * 1.15) * 2);
    const sx = (curFrame % COLS) * FRAME;
    const sy = Math.floor(curFrame / COLS) * FRAME;
    ctx.drawImage(atlas, sx, sy, FRAME, FRAME, ox, oy + bob, FRAME, FRAME);

    // 3) 四角星芒闪烁（确定性相位，像素星形）
    for (let si = 0; si < SPARKS.length; si++) {
      const [dx, dy, r, ph] = SPARKS[si];
      const k = (Math.sin(t * 1.7 + ph) + 1) / 2;
      if (k < 0.45) continue;
      ctx.globalAlpha = Math.min(1, (k - 0.45) / 0.35);
      pixelStar4(ctx, Math.round(cx + dx), Math.round(cy + dy + Math.sin(t * 0.9 + ph) * 2), k > 0.85 ? r : Math.max(1, r - 1), (si % 2 === 0 ? '#fff9e8' : '#ffd0bc'));
      ctx.globalAlpha = 1;
    }

    // 4) 缓缓上浮的微小水尘（1px 点）
    for (const [dx, spd, ph] of DUST) {
      const span = 150;
      const y = ((t * 7 * spd + ph) % span) - 75;
      const x = cx + dx + Math.round(Math.sin(t * 0.7 + ph) * 3);
      const a = 0.16 + 0.14 * Math.sin(t * 2.1 + ph);
      if (a > 0.05) {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#d6f5ea';
        ctx.fillRect(Math.round(x), Math.round(cy + y), 2, 2);
        ctx.globalAlpha = 1;
      }
    }
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (now - lastDraw < 33) return;                // 约 30fps 重绘（旋转 8fps，浮动取整像素）
    const dt = lastDraw < 0 ? 0.016 : Math.min(0.1, (now - lastDraw) / 1000);
    lastDraw = now;
    clock += dt;
    draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (mode === 'idle' && !running) { running = true; lastDraw = -1; raf = requestAnimationFrame(loop); }
  });

  /** 首帧立即画一次（避免启动时空白） */
  draw();

  const api = {
    /** 待机：卡包自主旋转 */
    idle() { mode = 'idle'; },
    /** 兼容旧接口（开包动画已由爆裂开包 iframe 承担） */
    setFish() {},
    play() { return Promise.resolve(); },
    start() { if (running) return; running = true; lastDraw = -1; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get phase() { return mode; },
    /** 调试 / 验证：当前旋转帧、总帧数、帧率 */
    debug() { return { frame: curFrame, frames: FRAMES, fps: FPS, running, clock: +clock.toFixed(2) }; },
    W, H,
  };
  // @ts-ignore
  if (typeof window !== 'undefined') window.__packStage = api;
  return api;
}
