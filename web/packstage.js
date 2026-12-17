// @ts-check
// 抽卡舞台（待机）：玻璃鱼缸 + 悬停像素捞网 · Canvas2D 像素场景（concept A 静水待机 0.0s）
// ------------------------------------------------------------------
// 与开包动画共用 tankscene.js（同一套鱼缸 / 捞网 / 水体 / 水草 / 鱼影 / 宝石像素绘制）：
// 待机时水面静止、鱼群静止，仅光柱轻微呼吸、捞网上下浮动 ±1px、网内宝石微亮闪烁；
// 全部坐标取整、imageSmoothingEnabled=false，无 AA。离屏自动暂停。

import { drawTankScene, SCENE } from './tankscene.js';

/**
 * 创建抽卡舞台（待机：玻璃鱼缸 + 捞网）。
 * @param {HTMLCanvasElement} canvas
 * @param {{W?:number, H?:number}} [cfg]
 */
export async function createPackStage(canvas, cfg = {}) {
  const W = cfg.W || SCENE.W, H = cfg.H || SCENE.H;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  ctx.imageSmoothingEnabled = false;

  let running = false, raf = 0, lastDraw = -1, clock = 0, mode = 'idle';
  let netY = SCENE.NET_HOVER.y, netX = SCENE.NET_HOVER.x, netRot = SCENE.NET_HOVER.rot;

  function draw() {
    const t = clock;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    netX = SCENE.NET_HOVER.x;
    netY = SCENE.NET_HOVER.y + Math.round(Math.sin(t * 1.5));
    netRot = SCENE.NET_HOVER.rot + Math.sin(t * 0.9) * 0.025;
    const gemPulse = 0.22 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2.1));
    drawTankScene(ctx, {
      t,
      net: { x: netX, y: netY, rot: netRot, alpha: 1, dip: 0, gem: gemPulse },
      fish: SCENE.FISH_IDLE,
      water: { shaftA: 0.86 + 0.14 * Math.sin(t * 1.3), surfaceGlow: 0.12 + 0.08 * Math.sin(t * 1.7), ripples: [] },
      bubbles: [],
    });
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (now - lastDraw < 33) return;                // 约 30fps 重绘（浮动取整像素）
    const dt = lastDraw < 0 ? 0.016 : Math.min(0.1, (now - lastDraw) / 1000);
    lastDraw = now;
    clock += dt;
    draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (mode === 'idle' && !running) { running = true; lastDraw = -1; raf = requestAnimationFrame(loop); }
  });

  draw();

  const api = {
    /** 待机：静水鱼缸 + 悬停捞网 */
    idle() { mode = 'idle'; },
    /** 兼容旧接口 */
    setFish() {},
    play() { return Promise.resolve(); },
    start() { if (running) return; running = true; lastDraw = -1; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get phase() { return mode; },
    /** 调试 / 验证：待机场景状态（时钟推进 / 捞网位置 / 帧计数） */
    debug() {
      return {
        kind: 'tank', running, clock: +clock.toFixed(2), tick: Math.floor(clock * 8),
        netX, netY, netRot: +netRot.toFixed(3), fish: SCENE.FISH_IDLE.length,
      };
    },
    W, H,
  };
  // @ts-ignore
  if (typeof window !== 'undefined') window.__packStage = api;
  return api;
}
