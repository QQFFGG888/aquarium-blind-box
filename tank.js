// @ts-check
// 水族箱场景 — 基于 PixelCore 引擎（MIT, commit d6ed15e496217985402e6ef0f6c37bb6d35d7b42）
// 固定像素画布 320×480（竖屏，高宽比 3:2）· 全局光照 · 光柱 · 四层纵深 · 表面细节
import {
  setFrame, bakeScene, layerStack, Z, OCC_CAST,
  rampFrom, buildPalette, registerPalette, mixRamps, hexToLinear,
  valueNoise, hash1, clamp, createSprite, materialId, zToByte,
  shapeRect, shapePoly, shapeOp, shapeEdge, shapeFill, shapeFn,
  formFlat, formPlane, formRound, formBevel, formRelief, formRidged,
  patternOf, paintSurface, bakeOcclusion, keyLight,
} from './engine/pixelcore.js';

// ── 固定像素画布（竖屏 3:2 = 高:宽 480:320，整数倍放大，像素点大小恒定）──
export const FRAME = { width: 320, height: 480 };
const S = setFrame(FRAME.width, FRAME.height), px = S.px;

// ── 调色板：低饱和偏蓝（雾蓝水色 + 蓝灰岩石 + 灰绿水草 + 冷灰砂），无紫色 ──
// 相比旧版青绿，色相整体往蓝移、饱和度下调，更沉静通透；保留足够色阶避免发灰死板。
const ROCK  = rampFrom([0x101820, 0x1c2833, 0x33434f, 0x536778, 0x7d92a2, 0xb4c4ce], 18);
const PLANT = rampFrom([0x10201f, 0x1a3834, 0x2c554a, 0x437565, 0x6c9b86, 0xa3c2ad], 18);
const SAND  = rampFrom([0x343a42, 0x5c626b, 0x8b8e92, 0xb3b2ad, 0xd6d3c8], 10);
const WATER = rampFrom([0x071826, 0x0c2e44, 0x114760, 0x1a6480, 0x3b8ba6, 0x8fc2d4], 16);
const WARM  = rampFrom([0x5a4a3a, 0x9b8060, 0xd0b48c, 0xece0c8], 5);
// 主光把受光面推亮的补充色阶（让高光有冷蓝意，不发灰）
const ROCK_LIT = mixRamps([ROCK.slice(5, 16)], [[0.58, 0.72, 0.86], [0.84, 0.92, 1.0], [1.0, 1.0, 1.0]], { fill: [0.10, 0.13, 0.16], steps: 8 });
const PLANT_LIT = mixRamps([PLANT.slice(6, 17)], [[0.52, 0.74, 0.62], [0.78, 0.92, 0.80], [1.0, 1.0, 0.96]], { fill: [0.06, 0.11, 0.13], steps: 8 });
registerPalette('tank', buildPalette({ ramps: [ROCK, PLANT, SAND, WATER, WARM, ...ROCK_LIT, ...PLANT_LIT] }));

// ── 纵深层：精细底图自带雾化山峦与全部光影，引擎只需承载动态元素 ──
// 关闭引擎雾(from/to 近0)：否则 haze 把明亮翠绿底图往深蓝雾色压，导致发暗发蓝。
const STACK = layerStack({
  planes: [{ name: 'mid', z: 0.80 }, { name: 'far', z: 0.93 }],
  near: 1,
  haze: { color: [0.16, 0.30, 0.32], near: [0.10, 0.24, 0.26], from: 0, to: 0.05 },
});

/** 水面线与缸底位置（占画面比例） */
export const WATER_TOP = 0.05;
export const FLOOR = 0.82;

/**
 * 把一张 RGBA 像素图写进 PixelBuf sprite：albedo 存颜色，aux 存深度/遮挡/法线，
 * 之后由引擎的延迟光照统一打光（体积感来自 computeNormals 生成的法线）。
 * @param {number} w @param {number} h @param {Uint8ClampedArray} rgba
 * @param {{z?:number, occ?:number, normals?:boolean}} [o]
 */
export function spriteFromPixels(w, h, rgba, o = {}) {
  const s = createSprite(w, h, { z: o.z ?? 0.46, occ: o.occ ?? 0 });
  const zb = s.zb;                                            // 深度字节必须非 0，否则渲染时视为空
  // unlit：鱼作为侧视像素立绘保持 albedo 原色，不参与主光投射（否则每条鱼拖出硬黑影、且被打白）。
  // sprite 自带 mat 字节后，painted 写入时会把 unlit id 一起带给目标像素（见 live/painted.js put）。
  const unlit = o.unlit ? materialId({ unlit: true }) : 0;
  if (unlit) s.needMat();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (rgba[i + 3] < 110) continue;                       // 透明像素不写入
    s.albedo[i] = rgba[i]; s.albedo[i + 1] = rgba[i + 1]; s.albedo[i + 2] = rgba[i + 2]; s.albedo[i + 3] = 255;
    s.aux[i] = zb; s.aux[i + 1] = s.occ; s.aux[i + 2] = 0; s.aux[i + 3] = 128;
    if (unlit) { const mi = (y * w + x) * 2; s.mat[mi] = unlit; s.mat[mi + 1] = 0; }
  }
  if (!unlit && o.normals !== false) s.computeNormals(0, 0, w, h, 2);
  return s;
}

/** 一块岩石：多面体轮廓 + 浮雕（受光面朝上，背光面由引擎压暗） */
function paintRock(pb, cx, baseY, w, h, z, seed, body = 8) {
  const shape = shapeEdge(shapePoly([
    cx - w * 0.50, baseY,
    cx - w * 0.44, baseY - h * 0.58,
    cx - w * 0.16, baseY - h * 0.98,
    cx + w * 0.14, baseY - h * 0.90,
    cx + w * 0.40, baseY - h * 0.52,
    cx + w * 0.50, baseY,
  ]), { kind: 'chip', sides: 'all', seed });
  paintSurface(pb, shape,
    formRelief({ shape, round: px(9), bumps: [[0.035 / S.k, S.len(7)], [0.10 / S.k, S.len(3)]], seed }),
    { ramp: ROCK, body, pattern: patternOf('grain', { cell: [px(13), px(4)], seed }), wear: 0.45, seed }, { z });
  return shape;
}

/**
 * 把精细底图注入 surface G-buffer（unlit 准直通），保住原图配色与细节。
 * unlit 让 albedo 直接输出，绕过 grade/toe；动态光影（焦散/光柱/气泡）仍叠加其上。
 */
export function injectLayer(baked, name, rgba, z = 0.50) {
  const S = baked.buffers[name];
  if (!S) return;
  const W = S.w, H = S.h;
  const a = S.albedo, u = S.aux;
  const m = S.needMat();
  // 空层在 bg 模式下可能没有 albedo 引用，按"名字或 albedo"双条件挂回材质，
  // 否则引擎会把底图当受光像素处理，被暗环境光压暗（实测整体暗 25%）。
  for (const L of baked.layers) if (L.name === name || L.albedo === a) L.mat = m;
  const unlit = materialId({ unlit: true });
  const zb = zToByte(z);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const si = (y * W + x) * 4;
      if (rgba[si + 3] < 8) continue;
      a[si] = rgba[si]; a[si + 1] = rgba[si + 1]; a[si + 2] = rgba[si + 2]; a[si + 3] = 0;
      u[si] = zb; u[si + 1] = 0; u[si + 2] = 128; u[si + 3] = 128;
      const mi = (y * W + x) * 2;
      m[mi] = unlit; m[mi + 1] = 0;
    }
  }
}

/** 一片水草：高低错落的叶片，圆柱体造型让每片叶子有明暗 */
function paintPlants(pb, x0, x1, baseY, maxH, z, seed, tone = 9) {
  for (let x = x0; x < x1; x += 2) {
    const n = valueNoise((x * 0.07) / S.k, seed, seed);
    const lean = Math.round((valueNoise((x * 0.05) / S.k, seed + 3, seed) - 0.5) * 7);
    const h = Math.max(3, Math.round(maxH * (0.28 + 0.72 * n)));
    const bw = 2 + Math.round(valueNoise((x * 0.11) / S.k, seed + 8, seed) * 2);   // 叶宽 2~4px
    const shape = shapePoly([x, baseY, x + lean, baseY - h, x + bw + lean, baseY - h, x + bw, baseY]);
    paintSurface(pb, shape, formRound({ of: 'cylinderX', box: [x, baseY - h, bw, h] }),
      { ramp: PLANT, body: clamp(tone + Math.round(n * 5), 3, 15), pattern: patternOf('none', { cell: [2, 2], seed: seed + x }), seed: seed + x }, { z });
  }
}

/** 起伏的砂底：朝上的倾斜平面，受主光最多 */
function paintSand(pb, floorY, seed) {
  const shape = shapeFn(0, 0, pb.w, pb.h, (x, y) => {
    const top = floorY + Math.round(Math.sin(x * 0.028) * 3 + valueNoise(x * 0.07, 7, seed) * 4);
    return y >= top ? 1 : 0;
  });
  paintSurface(pb, shape, formPlane({ pitch: 52 }),
    { ramp: SAND, body: 7, pattern: patternOf('none', { cell: [2, 2], seed }), occ: 255, seed }, { z: Z.SURFACE });
  // 砂面的碎石点缀
  // 沉积层：几条水平的深浅带，让砂面有"层层堆积"而不是一块灰板
  for (let k = 0; k < 4; k++) {
    const y0 = floorY + 6 + k * Math.round((pb.h - floorY - 8) / 4);
    pb.brush({ z: Z.SURFACE, occ: 255 });
    for (let x = 0; x < pb.w; x += 3) {
      if (hash1(x + k * 31, seed) > 0.45) pb.rect(x, y0 + (x % 2), 3, 1, SAND[k % 2 ? 5 : 4]);
    }
  }
  // 砂粒：大量 1px 深浅点，形成细密颗粒感
  for (let i = 0; i < 1500; i++) {
    const x = Math.floor(hash1(i, seed) * pb.w), y = floorY + 2 + Math.floor(hash1(i + 90, seed) * (pb.h - floorY - 4));
    pb.brush({ z: Z.SURFACE, occ: 255 });
    // 高对比颗粒：少量亮砂 + 少量深砂，肉眼才读得出「砂」
    const tone = i % 9 === 0 ? 9 : (i % 7 === 0 ? 2 : (i % 3 === 0 ? 8 : 5));
    pb.rect(x, y, 1, 1, SAND[tone]);
  }
}

/** 水面：一条亮的波纹带 + 其上的空气层 */
function paintWaterSurface(pb, topY) {
  const air = shapeRect(0, 0, pb.w, topY);
  paintSurface(pb, air, formFlat(), { ramp: WATER, body: 8, pattern: patternOf('none', { cell: [8, 8], seed: 2 }), seed: 2 });
  for (let x = 0; x < pb.w; x += 3) {
    const y = topY + Math.round(Math.sin(x * 0.21) * 1 + valueNoise(x * 0.15, 3, 4) * 2);
    pb.brush({ z: Z.SURFACE, occ: 0 });
    pb.rect(x, y, 2, 1, WATER[14]);
    if (x % 6 === 0) pb.rect(x + 1, y + 1, 1, 1, WATER[11]);
  }
}

/**
 * 烘焙整个水族箱。
 * @param {Array<{id:string,w:number,h:number}>} [fishList]
 */
export function bakeTank(opts = {}) {
  const W = FRAME.width, H = FRAME.height;
  const topY = Math.round(H * WATER_TOP), floorY = Math.round(H * FLOOR);
  // backdrop 模式：精细底图将注入 surface 层，跳过程序化静态层，避免二者重复叠加导致画面杂乱/发白。
  const bg = !!opts.backdrop;

  const baked = bakeScene({
    seed: 11, view: [W, H], grid: null, layers: STACK.layers,
    // 底图模式下保留空层：injectBackdrop 会在 setLayers 之前填充 surface buffer，
    // 若此处剔除空 surface 层，底图与 painted 鱼都会失去载体。
    keepEmpty: bg,
    stages: [
      // ① 远景：水体 + 最远的岩石剪影（雾化最重）
      { name: 'far', paint(ctx) {
          if (bg) return;
          const F = ctx.layers.far;
          paintSurface(F, shapeRect(0, 0, F.w, F.h), formFlat(),
            { ramp: WATER, body: 6, pattern: patternOf('grain', { cell: [px(9), px(4)], seed: 1 }), wear: 0.15, seed: 1 });
          const ridge = shapeFn(0, 0, F.w, F.h, (x, y) => {
            const t = Math.round(F.h * (0.50 + 0.16 * valueNoise((x * 0.022) / S.k, 3, 5) + 0.05 * valueNoise((x * 0.08) / S.k, 9, 5)));
            return y >= t ? 1 : 0;
          });
          paintSurface(F, ridge, formRelief({ shape: ridge, round: px(12), bumps: [[0.05 / S.k, S.len(8)]], seed: 5 }),
            { ramp: ROCK, body: 4, pattern: patternOf('grain', { cell: [px(16), px(4)], seed: 5 }), detail: STACK.planes[1].detail, seed: 5 });
          // 远景水草
          paintPlants(F, 0, F.w, F.h, Math.round(F.h * 0.16), undefined, 3, 4);
        } },
      // ② 中景：岩石群 + 后排水草（参考图的青灰岩石 + 嫩绿草坡）
      { name: 'mid', paint(ctx) {
          if (bg) return;
          const M = ctx.layers.mid, base = M.h;
          paintPlants(M, 0, M.w, base, Math.round(M.h * 0.30), undefined, 11, 6);
          paintRock(M, M.w * 0.14, base, px(58), px(70), undefined, 21, 5);
          paintRock(M, M.w * 0.50, base, px(44), px(46), undefined, 22, 4);
          paintRock(M, M.w * 0.85, base, px(62), px(78), undefined, 23, 5);
          bakeOcclusion(M);
        } },
      // ③ 主景：水面 + 砂底 + 近处岩石与水草（底图模式下由精细底图整体取代）
      { name: 'surface', paint(ctx) {
          if (bg) return;
          const P = ctx.layers.surface;
          paintWaterSurface(P, topY);
          paintSand(P, floorY, 31);
          // 主景岩石群（低饱和蓝灰岩石，受主光与 GI；body 取 ramp 中低段避免洗白）
          paintRock(P, W * 0.20, floorY + 2, px(56), px(64), Z.WALL, 43, 11);
          paintRock(P, W * 0.50, floorY + 2, px(40), px(40), Z.WALL, 44, 10);
          paintRock(P, W * 0.82, floorY + 2, px(60), px(72), Z.WALL, 45, 11);
          // 前后空间：两块更小的近石 + 一块扁石，体量与高度都不同
          paintRock(P, W * 0.08, floorY + 4, px(30), px(24), Z.PROP, 41, 12);
          paintRock(P, W * 0.94, floorY + 4, px(28), px(20), Z.PROP, 42, 12);
          paintRock(P, W * 0.66, floorY + 3, px(20), px(14), Z.PROP, 46, 11);
          paintPlants(P, 0, Math.round(W * 0.36), floorY + 2, px(50), Z.PROP, 51, 9);
          paintPlants(P, Math.round(W * 0.66), W, floorY + 2, px(46), Z.PROP, 52, 9);
          paintPlants(P, Math.round(W * 0.28), Math.round(W * 0.44), floorY + 2, px(26), Z.PROP, 53, 7);
          paintPlants(P, Math.round(W * 0.44), Math.round(W * 0.58), floorY + 1, px(16), Z.PROP, 54, 10);
          bakeOcclusion(P);
        } },
      // ④ 近景：压暗的前景水草剪影，制造纵深（底图模式下也要画：这是"层"而不是背景）
      { name: 'fore', paint(ctx) {
          if (bg) {
            // 底图模式：只在左右下角压两簇极暗剪影，拉开前景，不遮改底图内容
            const N = ctx.layers.fore;
            N.brush({ mat: { unlit: true } });
            for (const [cx0, w0, tone, sd] of [[0.02, 0.20, WATER[2], 0], [0.98, 0.18, WATER[1], 5]]) {
              const x0 = Math.round(N.w * cx0), span = Math.round(N.w * w0);
              const xa = Math.max(0, Math.min(x0, x0 - span)), xb = Math.min(N.w, Math.max(x0, x0 + span));
              shapeFill(N, shapeEdge(shapeFn(0, 0, N.w, N.h, (x, y) => {
                if (x < xa || x > xb) return 0;
                const t = Math.max(0, 1 - Math.abs(x - x0) / span);
                return y >= N.h - N.h * (0.02 + 0.05 * t * t) ? 1 : 0;
              }), { kind: 'step', sides: 'top', amp: px(3), cell: px(7), seed: 70 + sd }), tone);
            }
            return;
          }
          const N = ctx.layers.fore;
          N.brush({ mat: { unlit: true } });
          for (const [k, tone, sd] of [[1, PLANT[2], 0], [0.66, PLANT[1], 3], [0.36, PLANT[0], 7]]) {
            const rise = (x) => N.h * (0.028 + 0.040 * Math.max(0, 1 - Math.min(x, N.w - x) / (N.w * 0.26)));
            shapeFill(N, shapeEdge(shapeFn(0, 0, N.w, N.h, (x, y) => (y >= N.h - rise(x) * k ? 1 : 0)),
              { kind: 'step', sides: 'top', amp: px(5), cell: px(9), seed: 60 + sd }), tone);
          }
        } },
    ],
  });
  return { baked, topY, floorY };
}

/** 光照环境：主光自水面斜下 + 全局光照（天光下漏 / 缸底反弹）+ 平行光柱（低饱和冷蓝） */
export const ENV = (() => {
  const KEY = keyLight({ azimuth: 98, elevation: 64 });
  return STACK.apply({
    palette: 'tank',
    // 暗环境：避免 albedo 被抬亮洗白，保留色块与明暗层次（对齐 starter 的低亮度基准）
    sky: { top: [0.015, 0.03, 0.055], bottom: [0.02, 0.05, 0.085] },
    ambient: { near: [0.06, 0.09, 0.14], far: [0.10, 0.16, 0.24] },
    // 鱼是 painted 立绘、底图已烘焙光影：关闭方向光投影，避免每条鱼拖出硬边黑影；
    // 适度降低主光强度，让鱼保持像素原色而不被打白。
    sun: { color: [0.86, 0.93, 1.0], intensity: 0.68, cast: { floor: 0, floorFar: 0 } },
    // 全局光照：水面漏下的冷白天光 + 缸底砂面的冷灰反弹（低强度）
    gi: { sky: [0.05, 0.10, 0.17], skyBelow: 0.30, emissiveGain: 1.6 },
    // 轮廓光：鱼身与背景岩壁同色时靠它拉开层次
    rim: { plane: true, width: 1, color: [0.66, 0.78, 0.96], gain: 0.45 },
    // 光柱：自水面开口斜射而下，带缓慢摇曳/呼吸（时间动画字段）
    // 关闭引擎 parallel 光柱：它会在平滑水域投下等间距横向硬条带（nofx 下仍存在，已实测确认）。
    // 底图自带波光光束，动态水波光影改由 main.js 的 fx.caustic/streak 提供（composite 之后加色，柔和可控）。
    // 引擎 parallel 光柱会在平滑水域投出大块等距硬带（实测整屏灰蓝斜带），此处保持关闭；
    // 柔和光柱改由 main.js 的 fx.streak 叠加绘制（见 r.fx.streak），可控且不糊底。
    shafts: { mode: 'parallel', dir: [0.22, 1], color: [0.82, 0.92, 1.0], intensity: 0, levels: 1,
      streak: { contrast: 0, speed: 3, sway: 3.2, swayPeriod: 9, breathe: 0, breathePeriod: 7, fps: 12 },
      noise: 0, motes: 0,
      source: { x: 0.40, y: 0, radius: 0.32, radiusY: 1.0, power: 2 } },
    // 波光起晕：阈值下调只让水面焦散/高光发光，水面之上的普通亮部不溢光
    bloom: { threshold: 0.86, intensity: 0.70, radius: S.len(7), halo: 0, quant: 0.05 },
    lights: { wobble: 0.1, dither: 0.03 },
    grade: { dither: 0.04, ditherFar: 0 },
    toe: [0.02, 0.025, 0.035, 5],
    litClamp: 0.6, emissiveGain: 0.5,
  }, KEY);
})();

export { STACK, S, px, ROCK, PLANT, SAND, WATER, WARM };
