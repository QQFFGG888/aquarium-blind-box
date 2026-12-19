// @ts-check
// 卡面闪光渲染器：低分辨率 WebGL2 像素缓冲 + PIXELCORE GL 工具链
// ------------------------------------------------------------------
// 用 PIXELCORE 的 createProgram / drawFullscreen / FULLSCREEN_VS 编译与绘制，
// 输出严格的整数像素闪光（硬边斜带 + 稀疏闪点），按稀有度分级，跟手悬停倾斜。
// 画布为直通 alpha + CSS mix-blend-mode:screen，只叠加光，不改变卡面底色可读性。
import { createProgram, drawFullscreen, FULLSCREEN_VS, nearestPaletteColor } from './engine/pixelcore.js';

const FRAG = /* glsl */`#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform vec2  u_res;      // 低分辨率缓冲尺寸（整数像素）
uniform float u_time;
uniform vec2  u_tilt;     // 悬停倾斜 -1..1
uniform float u_rarity;   // 1..4
uniform vec3  u_col;      // 闪面主色（= 卡片主题色）
uniform vec3  u_col2;     // UR 副色（镭射对色）

vec3 hsv2rgb(vec3 c) {
  vec3 r = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return c.z * mix(vec3(1.0), r, c.y);
}

/* 4x4 有序抖动阈值（决定闪点分布，避免随机噪点显脏） */
float bayer4(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  int i = q.y * 4 + q.x;
  float m[16] = float[16](
    0., 8., 2.,10., 12., 4.,14., 6.,
    3.,11., 1., 9., 15., 7.,13., 5.);
  return (m[i] + 0.5) / 16.0;
}

/* 一条硬边斜带：沿对角方向推进，返回 0/1 */
float band(float coord, float speed, float offset, float w) {
  float v = fract(coord - u_time * speed + offset);
  return step(v, w);            // 硬边，不做 smoothstep
}

void main() {
  // ── 整数像素栅格：所有图案以像素格为单位，杜绝半像素 ──
  vec2 px = floor(gl_FragCoord.xy);
  vec2 uv = (px + 0.5) / u_res;

  // 光照方向随悬停倾斜移动（-1..1 → ±0.35）
  vec2 tilt = u_tilt * 0.35;
  // 对角坐标（0..~2）
  float diag = (uv.x * 1.25 + (1.0 - uv.y) * 0.95) + (tilt.x - tilt.y) * 0.5;

  // 分级：R=1 道淡带；SR=2 道；SSR=3 道+闪点；UR=2 道双色+闪点
  float a = 0.0;
  vec3  rgb = u_col;

  if (u_rarity < 1.5) {
    // R：单道极淡细带，慢
    a = band(diag, 0.18, 0.0, 0.055) * 0.16;
  } else if (u_rarity < 2.5) {
    // SR：两道错相，淡
    float b1 = band(diag, 0.26, 0.0, 0.065);
    float b2 = band(diag, 0.26, 0.5, 0.040);
    a = (b1 * 0.30 + b2 * 0.18);
  } else if (u_rarity < 3.5) {
    // SSR：三道 + 稀疏星点，克制
    float b1 = band(diag, 0.30, 0.00, 0.070);
    float b2 = band(diag, 0.30, 0.34, 0.045);
    float b3 = band(diag, 0.30, 0.67, 0.032);
    a = b1 * 0.34 + b2 * 0.20 + b3 * 0.14;
    vec2 cell = floor(px / 10.0);
    float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float tw = 0.5 + 0.5 * sin(u_time * 2.2 + h * 12.56);
    float star = step(0.90, h) * step(0.5, bayer4(px)) * tw;
    a += star * 0.28;
  } else {
    // UR：镭射只作为"转动时的表面反光"——一条斜向反光彩带，
    // 颜色沿反光方向做硬边量化彩虹（像素风），强度随倾斜增强。
    float tiltMag = clamp(length(u_tilt), 0.0, 1.0);
    // 反光中心随倾斜滑动（翻转卡片时光带掠过表面）
    float shift = (u_tilt.x * 0.55 - u_tilt.y * 0.4);
    float coord = diag + shift;
    // 一片较宽的反光区 + 一道更亮的核心带（硬边）
    float b1 = band(coord, 0.16, 0.00, 0.130);
    float b2 = band(coord, 0.16, 0.03, 0.055);
    float m = max(b1 * 0.55, b2);
    // 彩虹：横跨反光区的硬边量化色相（12 档），随倾斜/时间流动
    float hue = fract((uv.x * 1.35 + (1.0 - uv.y) * 0.65) * 1.15
                      + u_tilt.x * 0.30 - u_tilt.y * 0.22 + u_time * 0.05);
    hue = floor(hue * 12.0) / 12.0;
    rgb = hsv2rgb(vec3(hue, 1.0, 1.0));   // 全饱和，抵消 screen 冲淡
    // 强度：静止仅极淡微光；倾斜(转动)时明显 → "转动产生反光"
    a = m * (0.10 + 0.90 * tiltMag);
  }

  // 顶部略亮、底部收敛，模拟表面受光（用整数行分档，非渐变）
  float rowPct = uv.y;
  a *= mix(1.05, 0.78, step(0.55, rowPct));   // 硬分界两档

  a = clamp(a, 0.0, 0.55);
  if (a < 0.02) discard;
  fragColor = vec4(rgb, a);
}`;

/**
 * 卡面闪光层（单例）。
 * 全局只创建一个 WebGL2 上下文 + canvas，反复复用到每张新卡上，
 * 避免每抽一次卡就新建 context 导致 GPU 上下文耗尽（Chrome 上限约 16 个）而卡顿。
 * 返回 { canvas, apply(opt), setTilt(x,y), stop(), resume() }。
 */
let SHINE = null;          // 单例状态

function ensureShine() {
  if (SHINE) return SHINE;
  const canvas = document.createElement('canvas');
  canvas.className = 'card-shine';
  const gl = /** @type {WebGL2RenderingContext|null} */ (canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: false, preserveDrawingBuffer: false,
  }));
  if (!gl) return null;

  const prog = createProgram(gl, FULLSCREEN_VS, FRAG, 'card-shine');
  const vao = gl.createVertexArray();
  const locRes = gl.getUniformLocation(prog.program, 'u_res');
  const locTime = gl.getUniformLocation(prog.program, 'u_time');
  const locTilt = gl.getUniformLocation(prog.program, 'u_tilt');
  const locRar = gl.getUniformLocation(prog.program, 'u_rarity');
  const locCol = gl.getUniformLocation(prog.program, 'u_col');
  const locCol2 = gl.getUniformLocation(prog.program, 'u_col2');

  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);

  SHINE = {
    canvas, gl, prog, vao, locRes, locTime, locTilt, locRar, locCol, locCol2,
    W: 0, H: 0, t0: performance.now(), tilt: [0, 0], running: false, raf: 0,
    col: [1, 1, 1], col2: [1, 1, 1], rarity: 1,
  };
  return SHINE;
}

const parseRGB = (hex) => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
};

function resizeShared() {
  const S = SHINE; const c = S.canvas;
  const w = Math.max(24, Math.round((c.clientWidth || 240) / 3.5));
  const h = Math.max(24, Math.round((c.clientHeight || 320) / 3.5));
  if (w === S.W && h === S.H) return;
  S.W = w; S.H = h;
  c.width = w; c.height = h;
  S.gl.viewport(0, 0, w, h);
}

function renderOnce() {
  const S = SHINE;
  resizeShared();
  const gl = S.gl;
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  S.prog.use();
  gl.uniform2f(S.locRes, S.W, S.H);
  gl.uniform1f(S.locTime, (performance.now() - S.t0) / 1000);
  gl.uniform2f(S.locTilt, S.tilt[0], S.tilt[1]);
  gl.uniform1f(S.locRar, S.rarity);
  gl.uniform3fv(S.locCol, S.col);
  gl.uniform3fv(S.locCol2, S.col2);
  gl.bindVertexArray(S.vao);
  drawFullscreen(gl);
}

function loopShared() {
  const S = SHINE;
  if (!S || !S.running) return;
  renderOnce();
  S.raf = requestAnimationFrame(loopShared);
}

/**
 * 把共享闪光画布挂到指定容器，并应用稀有度参数。
 * @param {HTMLElement} host  .card-inner
 * @param {{rarity:number, colorHex:string, color2Hex?:string, palette?:string[]}} opt
 */
export function mountCardShine(host, opt) {
  const S = ensureShine();
  if (!S) return null;
  // 移动共享 canvas 到新卡（同一 DOM 节点反复复用）
  if (S.canvas.parentNode !== host) host.insertBefore(S.canvas, host.firstChild);
  S.rarity = opt.rarity;
  let c1 = opt.colorHex, c2 = opt.color2Hex || opt.colorHex;
  if (opt.palette && opt.palette.length) {
    const toNum = (x) => parseInt(x.replace('#', ''), 16);
    const toHex = (n) => '#' + n.toString(16).padStart(6, '0');
    const n1 = nearestPaletteColor(opt.palette, toNum(c1));
    const n2 = nearestPaletteColor(opt.palette, toNum(c2));
    if (typeof n1 === 'number') c1 = toHex(n1);
    if (typeof n2 === 'number') c2 = toHex(n2);
  }
  S.col = parseRGB(c1); S.col2 = parseRGB(c2);
  // 立即画一帧（静止态），再决定是否进入动画
  renderOnce();
  return {
    canvas: S.canvas,
    setTilt(nx, ny) {
      S.tilt = [Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny))];
      if (!S.running) { renderOnce(); }   // 未跑动画时按需重绘
    },
    /** 倾斜/悬停时才开始连续渲染 */
    start() { if (S.running) return; S.running = true; S.raf = requestAnimationFrame(loopShared); },
    stop() { S.running = false; cancelAnimationFrame(S.raf); },
  };
}

/* 页面不可见时暂停，省电、避免后台空转 */
document.addEventListener('visibilitychange', () => {
  if (!SHINE) return;
  if (document.hidden) {
    SHINE.running = false;
    cancelAnimationFrame(SHINE.raf);
  }
});
