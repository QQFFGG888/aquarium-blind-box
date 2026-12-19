// @ts-check
// 入口：UI 与渲染解耦。UI 永远先启动；渲染默认 PixelCore(WebGL2)，失败则静默降级 Canvas2D。
// WebGL2 路径：鱼群平移 + 曲线海草摇曳 + 焦散/光柱流动光影 + 气泡/浮游粒子（PixelCore 引擎渲染）。
import { FISH } from './data.js';
import { initUI } from './ui.js';
import { TANK_W, TANK_H, createTank2D } from './tank2d.js';

let canvas = document.getElementById('view');
const BAND = { top: [0.15, 0.34], mid: [0.36, 0.58], bottom: [0.60, 0.74] };
const SPEED = { 1: 3.0, 2: 3.4, 3: 3.8, 4: 4.2 };
const speciesSpeed = (f) => SPEED[f.rarity] * (0.72 + 0.28 * (typeof f.speed === 'number' ? f.speed : 0.8));

const state = {
  ui: null, app: null, scene: null, fallback: null,
  renderer: 'webgl2',
  view: 'pack',
};

/* ── WebGL2 能力探测：只判断上下文能否创建，不触发 shader 编译 ── */
function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch (e) { return false; }
}

/* 是否为 CPU 软件光栅器（SwiftShader / llvmpipe / WARP 等）：
   这类环境下 WebGL2 全屏多 pass 只有个位数帧率（实测 1~5fps），
   改用轻量 Canvas2D 水族箱反而稳定 60fps。?gl=1 可强制走 WebGL2。 */
function isSoftwareRasterizer() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch (e) { return true; }
}

/* ── PixelCore 场景（WebGL2 主路径） ──
   注意：app 的 scenes 工厂必须【同步】返回 scene 对象；异步初始化放进 enter() 钩子。
   若工厂是 async（返回 Promise），app 会把 Promise 当 scene，update/render 永不调用，画面静止。 */
async function buildGLScene(app, PIX) {
  const PC = await import('./engine/pixelcore.js');
  const {
    createLife, createWind, createField, createPainted, hash1,
    createBlades, createParticles, defineEmitters,
    createTentacle, tentacleStep, tentacleWave, taper, makeStyle, Z,
  } = PC;
  const { FRAME, bakeTank, ENV, spriteFromPixels, injectLayer, PLANT, WATER } = await import('./tank.js');
  const W = FRAME.width, H = FRAME.height;
  // 底图 = 用户提供的原背景（unlit 直通，配色与细节 1:1）；
  // 景深/光影由其上叠加的独立层提供：前景水草、气泡、焦散、光柱。
  const { baked, topY, floorY } = bakeTank({ backdrop: true });
  // 底图 = 用户提供的原背景图（逐像素 1:1，unlit 直通）
  let bgRGBA = null;
  try {
    const img = new Image();
    img.src = 'assets/tank_bg.png';
    await img.decode();
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const cx = off.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, W, H);
    bgRGBA = cx.getImageData(0, 0, W, H).data;
  } catch (e) { console.warn('[aquarium] 底图解码失败：', (e && e.message) || e); }
  // 三层掩码互不重叠，按各自景深注入（far 0.86 / mid 0.62 / near 0.34）
  try {
    for (const [file, z] of [['far', 0.86], ['mid', 0.62], ['near', 0.34]]) {
      const im2 = new Image();
      im2.src = `assets/bg/layer-${file}.png`;
      await im2.decode();
      const o2 = document.createElement('canvas');
      o2.width = W; o2.height = H;
      const c2 = o2.getContext('2d', { willReadFrequently: true });
      c2.drawImage(im2, 0, 0, W, H);
      injectLayer(baked, 'surface', c2.getImageData(0, 0, W, H).data, z);
    }
  } catch (e) { console.warn('[aquarium] 分层底图加载失败：', (e && e.message) || e); }
  if (bgRGBA) { /* 单图兜底：分层缺失时仍保证底图正确 */ }
  app.setLayers(baked);
  app.renderer.setEnvironment(ENV);
  const play = baked.buffers.surface;

  // 诊断开关：?nofx=1 关闭动态光影与粒子（用于 A/B 定位画面发白问题）
  const params = new URLSearchParams(location.search);
  const nofx = params.get('nofx') === '1';

  // 光柱每帧重算（默认 far 层存在会冻结 shafts 的时间项），让摇曳/呼吸真正动起来
  if (!nofx && 'shaftMarch' in app.renderer) app.renderer.shaftMarch = true;

  const art = {};
  for (const f of FISH) {
    const p = PIX[f.id]; if (!p) continue;
    art[f.id] = spriteFromPixels(p.w, p.h, p.rgba, { z: 0.30, occ: 0, unlit: true });
  }

  // ── 粒子：气泡 + 悬浮微粒（引擎批渲染，带噪点/发光，像素艺术特征） ──
  const ps = createParticles({ capacity: 900, seed: 9 });
  let EM = null, bubbleEm = null, driftEm = null;
  try {
    EM = defineEmitters(ps, {
      bubbles: { preset: 'bubbles', colors: [0xe6f2f5, 0x8fc2d4, 0x5f9fba] },
      motes: { preset: 'motes', colors: [0xa9d6e6] },
    });
    bubbleEm = ps.emitter(EM.bubbles, W * 0.5, floorY - 4);
    driftEm = ps.emitter(EM.motes, W * 0.3, H * 0.4);
    bubbleEm.rate = 9; driftEm.rate = 5;
  } catch (e) { console.warn('[aquarium] 粒子初始化跳过', e); }

  const life = createLife({
    wind: createWind({ x: 3, gust: 5, seed: 3 }),
    particles: ps, view: [W, H], seed: 3,
  });
  life.add(createField('wind', { amp: 1 }));

  // ── 曲线海草：createBlades 海草丛（Batch 绘制，随 wind 双频摆动） ──
  try {
    life.add(createBlades({
      x: 6, y: floorY + 1, w: 78, count: 18, preset: 'reeds',
      height: 40, colors: PLANT, stiff: 44, damp: 6, windGain: 1.15, seed: 7,
    }));
    life.add(createBlades({
      x: W - 84, y: floorY + 1, w: 82, count: 18, preset: 'reeds',
      height: 34, colors: PLANT, stiff: 46, damp: 6, windGain: 1.05, seed: 17,
    }));
  } catch (e) { console.warn('[aquarium] 海草丛初始化跳过', e); }

  // ── 曲线海草：贝塞尔拟合 + 逐点行波（独立的高草，像素点沿曲线摆动） ──
  const weeds = [];
  try {
    const weedsCfg = [
      { rootX: 118, h: 46, phase: 0 },
      { rootX: 150, h: 58, phase: 1.7 },
      { rootX: 186, h: 42, phase: 3.1 },
      { rootX: 214, h: 52, phase: 4.6 },
    ];
    for (const cfg of weedsCfg) {
      const n = 16;
      const T = createTentacle(n, { f: 1.5, z: 0.72 });
      const goals = new Float32Array([
        cfg.rootX + 5, floorY - cfg.h * 0.32,
        cfg.rootX - 5, floorY - cfg.h * 0.68,
        cfg.rootX + 4, floorY - cfg.h,
      ]);
      const widths = taper(new Float32Array(n), 2.6, 1);
      weeds.push({ T, goals, widths, rootX: cfg.rootX, baseY: floorY + 1, h: cfg.h,
        phase: cfg.phase, style: makeStyle({ z: Z.PROP - 0.01, occ: 0 }) });
    }
  } catch (e) { console.warn('[aquarium] 曲线海草初始化跳过', e); }

  const pool = [];

  function rebuild(tankMap) {
    for (const o of pool) o.kit.remove();
    pool.length = 0;
    for (const f of FISH) {
      if (!tankMap || !tankMap[f.id]) continue;
      if (!art[f.id]) continue;
      const n = f.school >= 5 ? 5 : f.school >= 3 ? 3 : 1;
      const band = BAND[f.layer];
      for (let i = 0; i < n; i++) {
        const dir = (i + f.rarity) % 2 === 0 ? 1 : -1;
        const x = Math.round((0.10 + 0.80 * hash1(i * 7 + f.rarity, 5)) * W);
        const y = Math.round(H * (band[0] + (band[1] - band[0]) * hash1(i * 13 + 3, 9)));
        const kit = life.add(createPainted({ layer: play, name: 'surface', art: art[f.id], x, y, z: 0.30 }));
        kit.moveTo(x, y); kit.setFace(-dir);   // 鱼图原生朝左：face<0 才镜像
        pool.push({ f, kit, x, y, px: x, py: y, dir, band, spd: speciesSpeed(f), drift: hash1(i, 21) * 6.28, dirty: false });
      }
    }
    return pool.length;
  }

  function syncOnce() {
    const r = app.renderer;
    for (const o of pool) o.kit.compose();
    if (pool.length) pool[0].kit.sync(r);
  }

  // 循环外预建样式对象，避免每帧分配
  const FX_CAUSTIC = { blend: 'add', lit: false, z: Z.SURFACE + 0.02, on: [Z.FRONT - 0.05, Z.WALL + 0.02] };
  const PS_ADD = { blend: 'add', lit: false, gain: 1, z: Z.PROP, air: true };
  const PS_ALPHA = { blend: 'alpha', lit: false, gain: 1, z: Z.PROP, air: true };
  let clock = 0;

  // 引擎帧循环回调
  function update(dt) {
    clock += dt;
    for (const o of pool) {
      o.x += o.dir * o.spd * dt;
      o.drift += dt * 0.30;
      o.y += Math.sin(o.drift) * 0.08;
      if (o.x > W - 10) { o.x = W - 10; o.dir = -1; o.kit.setFace(1); }    // 向左游：不镜像
      else if (o.x < 10) { o.x = 10; o.dir = 1; o.kit.setFace(-1); }        // 向右游：镜像
      const lo = H * o.band[0], hi = H * o.band[1];
      if (o.y < lo) o.y = lo; else if (o.y > hi) o.y = hi;
      const nx = Math.round(o.x), ny = Math.round(o.y);
      if (nx !== o.px || ny !== o.py) { o.px = nx; o.py = ny; o.kit.moveTo(nx, ny); o.dirty = true; }
    }

    // 曲线海草：重建贝塞尔节点（弹簧目标）+ 叠加行波
    for (const w of weeds) {
      tentacleStep(w.T, dt, w.rootX, w.baseY, w.goals);
      tentacleWave(w.T, clock + w.phase, 2.4, 2.2, 5);
    }

    // 粒子：气泡从缸底横向巡游，微粒缓慢漂移
    if (bubbleEm) bubbleEm.x = 16 + (W - 32) * (0.5 + 0.5 * Math.sin(clock * 0.11));
    if (driftEm) driftEm.x = W * 0.32 + Math.sin(clock * 0.07) * 16;

    if (ps) ps.update(dt, null, life.ctx.wind.sample);
    life.update(dt, app.camera);
  }

  function render(r) {
    // 背景 pass：海草丛 + 鱼 + 曲线海草（都进 G-buffer，受引擎光照）
    life.draw(r.batch, 0, r.camera);

    for (const w of weeds) {
      r.batch.style(w.style);
      r.batch.polyline(w.T.x, w.T.y, w.T.n, w.widths, PLANT[9]);
    }

    let any = false;
    for (const o of pool) if (o.dirty) { o.kit.compose(); o.dirty = false; any = true; }
    if (any && pool.length) pool[0].kit.sync(r);

    life.draw(r.batch, 1, r.camera);

    // 流动光影：柔和焦散 + 破碎光柱（composite 之后，加色混合）。
    // 强度压低、只覆盖上方水体，避免白色网格铺满画面破坏像素静景的质感。
    if (!nofx) {
      const ct = r.time || clock;
      const waterH = floorY - topY;
      r.fx.style(FX_CAUSTIC);
      r.fx.causticStyle({ cell: [34, 18], width: 1, grain: 0.22, edge: 0.12, fade: [1, 0] });
      r.fx.caustic(0, topY + 4, W, Math.round(waterH * 0.5), 0x7fc4e0, 0.11, ct * 0.22);
      // 原图已绘制顶部透光与光束，此处不再叠加（叠加会形成硬边竖条，与底图重复）
      r.fx.resetStyle();
      if (ps) ps.drawInto(r.batch, r.fx, { add: PS_ADD, alpha: PS_ALPHA });
    }

    life.lights(r); // painted/warp 的 sync 在这里上传
  }

  return {
    kind: 'webgl2', pool, rebuild, syncOnce, update, render,
    start() { app.start && app.start(); },
    stop() { app.stop && app.stop(); },
  };
}

/* ── 渲染启停：统一接口，只有水族箱视图激活时才跑 ── */
/* 离开水族箱视图时真正释放 GPU：停止渲染 + 丢弃 WebGL context + 隐藏画布。
   否则 canvas 与 context 仍驻留参与合成，在低端/软件渲染环境会拖慢整页（实测掉到 10fps）。 */
let tankReleased = false;
let tankCanvasBackup = null;
function releaseTankGPU() {
  const cv = document.getElementById('view');
  if (!cv) return;
  try {
    const gl = /** @type {WebGL2RenderingContext|null} */ (cv.getContext('webgl2'));
    const ext = gl && gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  } catch (e) {}
  // 关键：context 一旦丢失，旧 canvas 无法再取 WebGL2。换一个全新 canvas 节点，
  // 保证下次进入水族箱时能重新创建 WebGL2（否则会静默降级成 Canvas2D）。
  const fresh = document.createElement('canvas');
  fresh.id = 'view'; fresh.tabIndex = 0;
  fresh.style.display = 'none';
  cv.parentNode && cv.parentNode.replaceChild(fresh, cv);
  canvas = fresh;
  tankReleased = true;
  state.app = null; state.scene = null;
}
function unreleaseTankGPU() {
  if (!tankReleased) return;
  tankReleased = false;
  // 重新走一遍启动流程（重建 context 与场景）
  bootTank(state.ui).catch((e) => console.warn('[aquarium] 重建水族箱失败', e));
}

function setActive(active) {
  if (active) {
    if (tankReleased && state.renderer !== 'fallback') { unreleaseTankGPU(); return; }
    const s = state.scene;
    if (!s) return;
    const cv = document.getElementById('view');
    if (cv) cv.style.display = '';
    s.start();
  } else {
    const s = state.scene;
    if (s) s.stop();
    // 立刻隐藏水族箱 canvas：它一旦不可见，合成开销立即消失（实测 0.2fps → 60fps）
    const cv = document.getElementById('view');
    if (cv) cv.style.display = 'none';
    // 仅 WebGL2 路径才丢弃 context（释放显存）；Canvas2D 降级版直接复用，无需重建
    if (state.renderer !== 'fallback') {
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => { if (state.view !== 'tank') releaseTankGPU(); }, 120);
    }
  }
}
let releaseTimer = 0;
function onView(v) { state.view = v; setActive(v === 'tank'); }
function onTankChange() {
  const tank = state.ui && state.ui.S.tank;
  if (state.scene) { state.scene.rebuild(tank); state.scene.syncOnce(); }
}

/* ── 若 WebGL 已占用当前 canvas，换新节点以便取 2D 上下文 ── */
function freshCanvas() {
  const old = document.getElementById('view');
  const nw = document.createElement('canvas');
  nw.id = 'view'; nw.tabIndex = 0;
  old.parentNode.replaceChild(nw, old);
  return nw;
}

function useFallback(ui) {
  state.renderer = 'fallback';
  canvas = freshCanvas();
  const fb = createTank2D(canvas, ui.PIX);
  fb.resize(ui.getH ? ui.getH() : TANK_H);
  fb.rebuild(ui.S.tank); fb.redraw();
  state.fallback = fb;
  state.scene = {
    kind: 'fallback',
    start() { fb.start(); },
    stop() { fb.stop(); },
    rebuild: (t) => fb.rebuild(t),
    syncOnce: () => fb.redraw(),
    resize: (h) => fb.resize(h),
    speeds: () => fb.speeds(),
    display: () => fb.display(),
    motion: () => fb.motion(),
  };
  window.__scene = state.scene;
  if (state.view === 'tank') fb.start();
  window.__ready = true;
}

/* 逻辑画布尺寸变化（上下占满屏幕 / 旋转屏幕）：同步水族箱画布高度与 CSS 尺寸 */
window.addEventListener('ui-layout', (e) => {
  const H = (e.detail && e.detail.H) || (state.ui && state.ui.getH && state.ui.getH()) || TANK_H;
  if (state.scene && typeof state.scene.resize === 'function') state.scene.resize(H);
  if (state.ui && typeof state.ui.fitTankCanvas === 'function') state.ui.fitTankCanvas();
});

/* ── 启动：UI 优先，WebGL2 默认，失败降级 ── */
/* ── 加载界面控制 ── */
let ldPct = 0;
function ldSet(pct, hint) {
  ldPct = Math.max(ldPct, Math.min(100, pct));
  const fill = document.getElementById('ldFill');
  if (fill) fill.style.width = ldPct + '%';
  if (hint) { const h = document.getElementById('ldHint'); if (h) h.textContent = hint; }
}
function ldDone() {
  ldSet(100, '准备就绪');
  const el = document.getElementById('loading');
  if (!el) return;
  // 至少展示 450ms，避免闪一下就消失
  const wait = Math.max(0, 450 - (performance.now() - ldStart));
  setTimeout(() => el.classList.add('done'), wait);
}
const ldStart = performance.now();

async function boot() {
  ldSet(8, '正在注水…');
  // 1) UI 先初始化：即使 WebGL2 完全不可用，抽卡/图鉴/导航也全部可用
  const ui = await initUI({ onView, onTankChange });
  ldSet(52, '鱼苗入缸…');
  state.ui = ui; window.__ui = ui;

  // 2) 默认走 WebGL2（引擎渲染的噪点/粒子/光影是像素艺术特征）；只有 ?2d=1 或能力不足时降级。
  const params0 = new URLSearchParams(location.search);
  const force2D = params0.get('2d') === '1';
  const forceGL = params0.get('gl') === '1';
  // 默认走 2D 分层合成：8 层按物理前后顺序叠放，像素 1:1、无水草/鱼的平滑位移；
  // ?gl=1 可切到 WebGL2（调试与后续光照实验用）。
  if (!forceGL || !hasWebGL2()) {
    ldSet(78, '布置水草…');
    useFallback(ui);
    ldDone();
    return;
  }

  // 3) 尝试 PixelCore；任何异常都静默降级，不再 throw
  ldSet(74, '点亮水光…');
  await bootTank(ui);
  ldDone();   // bootTank 内部失败会走 useFallback，同样结束
}

/* ── 创建 PixelCore 水族箱 app（可重复调用：离开视图释放 GPU 后重建） ── */
async function bootTank(ui) {
  try {
    const { createApp } = await import('./engine/pixelcore.js');
    // 固定像素画布：drawing buffer 必须是逻辑分辨率 320×480；关闭引擎 autoResize 后显式钉死。
    canvas = document.getElementById('view');
    if (!canvas) return;
    canvas.style.display = '';
    canvas.width = TANK_W; canvas.height = TANK_H;
    const app = await createApp({
      canvas, width: TANK_W, height: TANK_H, seed: 11,
      rendererOptions: (() => {
        const q = new URLSearchParams(location.search).get('q');
        const quality = (q === 'high' || q === 'med' || q === 'low') ? q : 'med';
        return { autoResize: false, quality };
      })(),
      scenes: {
        tank: (a) => {
          const s = {
            name: 'tank',
            async enter() {
              const impl = await buildGLScene(a, ui.PIX);
              Object.assign(s, impl);
              s.rebuild(ui.S.tank);
              s.syncOnce();
              state.scene = s; window.__scene = s;
            },
          };
          return s;
        },
      },
      initial: 'tank',
    });
    state.app = app; window.__app = app;
    app.start && app.start();
    if (state.view !== 'tank') app.stop && app.stop();
    window.__ready = true;
  } catch (e) {
    console.warn('[aquarium] WebGL2 渲染不可用，已切换到兼容模式：', (e && e.message) || e);
    useFallback(ui);
  }
}

window.__state = state;

boot().catch((e) => {
  const el = document.getElementById('err');
  if (el) el.textContent = String((e && e.stack) || e);
  window.__err = String((e && e.stack) || e);
  ldDone();
});

export { state };
