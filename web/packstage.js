// @ts-check
// 抽卡舞台：WebGL2 精灵堆叠渲染器 + 帧驱动时间轴
// ------------------------------------------------------------------
// 设计：Remotion 的确定性 frame→state 架构（同样输入时间 → 同样画面），
// 但用原生 WebGL2 + 精灵批渲染实现，保持双击即开、零构建。
// 精灵来源：assets/pack/atlas.png（24 帧旋转玻璃缸 + 抄网 + 涟漪 + 白块）。
//
// 时间轴阶段（秒）：
//   idle     0       玻璃缸自主慢速旋转 + 水面浮动（循环）
//   open     0~0.55  抄网从右下方探入
//   stir     0.55~1.5 抄网在水中画圈搅动，涟漪扩散、水花飞溅
//   catch    1.5~2.2 抄网抬起，鱼随网出水，水珠落下，闪光
//   done             → 回调切到卡面（观鱼盒）
// 全部坐标对齐整数像素，texture NEAREST，无 AA。

const VERTS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;      // 目标像素坐标（左上原点）
layout(location=1) in vec2 aUV;       // 图集 UV（0..1）
layout(location=2) in float aAlpha;
uniform vec2 uRes;                    // 绘制缓冲尺寸（像素）
out vec2 vUV; out float vAlpha;
void main() {
  vec2 clip = vec2(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUV = aUV; vAlpha = aAlpha;
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUV; in float vAlpha;
out vec4 fragColor;
void main() {
  vec4 c = texture(uTex, vUV);
  fragColor = vec4(c.rgb, c.a * vAlpha);
}`;

/** 精灵批：收集一次帧内所有 sprite 顶点，一次 draw。 */
class SpriteBatch {
  constructor(gl, res) {
    this.gl = gl;
    this.res = res;
    this.cap = 4000;
    this.verts = new Float32Array(this.cap * 5);
    this.n = 0;
    this._locRes = null;   // 缓存 uniform location，避免每帧查询
    this._locTex = null;
  }
  begin() { this.n = 0; }
  /** 以 (x,y) 为左上角、w×h 尺寸描一个 sprite；flipX 水平镜像 */
  push(sx, sy, sw, sh, x, y, w, h, alpha, flipX) {
    const v = this.verts; let n = this.n;
    const x0 = x, y0 = y, x1 = x + w, y1 = y + h;
    let u0 = (sx) / 1024, v0 = (sy) / 1024, u1 = (sx + sw) / 1024, v1 = (sy + sh) / 1024;
    if (flipX) { const t = u0; u0 = u1; u1 = t; }
    // 两个三角形：TL,TR,BR / TL,BR,BL
    this._v(n++, x0, y0, u0, v0, alpha);
    this._v(n++, x1, y0, u1, v0, alpha);
    this._v(n++, x1, y1, u1, v1, alpha);
    this._v(n++, x0, y0, u0, v0, alpha);
    this._v(n++, x1, y1, u1, v1, alpha);
    this._v(n++, x0, y1, u0, v1, alpha);
    this.n = n;
  }
  _v(i, x, y, u, v, a) {
    const o = i * 5; const vv = this.verts;
    vv[o] = Math.round(x); vv[o + 1] = Math.round(y); vv[o + 2] = u; vv[o + 3] = v; vv[o + 4] = a;
  }
  flush(prog, vbo, tex) {
    const gl = this.gl;
    gl.useProgram(prog);
    if (!this._locRes) this._locRes = gl.getUniformLocation(prog, 'uRes');
    if (!this._locTex) this._locTex = gl.getUniformLocation(prog, 'uTex');
    gl.uniform2f(this._locRes, this.res[0], this.res[1]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this._locTex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.verts.subarray(0, this.n * 5), gl.DYNAMIC_DRAW);
    const stride = 5 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
  }
}

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

/**
 * 创建抽卡舞台。
 * @param {HTMLCanvasElement} canvas
 * @param {{sprites:Record<string,number[]>, W:number, H:number}} cfg
 */
export async function createPackStage(canvas, cfg) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, depth: false, stencil: false });
  if (!gl) throw new Error('no webgl2');
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERTS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));

  const vbo = gl.createBuffer();
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);

  // 加载图集
  const tex = gl.createTexture();
  await new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      res(null);
    };
    img.onerror = () => rej(new Error('atlas load fail'));
    img.src = 'assets/pack/atlas.png';
  });

  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const W = cfg.W, H = cfg.H;
  canvas.width = W; canvas.height = H;
  gl.viewport(0, 0, W, H);

  const batch = new SpriteBatch(gl, [W, H]);
  const fishBatch = new SpriteBatch(gl, [W, H]);
  const S = cfg.sprites;

  // 鱼纹理（抽中后载入，供捞鱼/网兜显示）
  let fishTex = null, fishW = 0, fishH = 0;
  function setFish(rgba, w, h) {
    fishW = w; fishH = h;
    fishTex = fishTex || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fishTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function drawFish(x, y, scale, alpha, flipX) {
    if (!fishTex) return;
    const w = fishW * scale, h = fishH * scale;
    // 直接用整张纹理（0..1 UV），单独 batch
    const v = fishBatch.verts; let n = fishBatch.n;
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2), x1 = x0 + w, y1 = y0 + h;
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
    if (flipX) { /* 不翻转 UV，靠位置镜像即可，保持像素原样 */ }
    fishBatch._v(n++, x0, y0, u0, v0, alpha);
    fishBatch._v(n++, x1, y0, u1, v0, alpha);
    fishBatch._v(n++, x1, y1, u1, v1, alpha);
    fishBatch._v(n++, x0, y0, u0, v0, alpha);
    fishBatch._v(n++, x1, y1, u1, v1, alpha);
    fishBatch._v(n++, x0, y1, u0, v1, alpha);
    fishBatch.n = n;
  }

  // ── 时间轴：阶段定义 ──
  const T = { open: 0.55, stir: 1.5, catch: 2.25, total: 2.5 };
  let mode = 'idle';       // idle | play
  let t0 = 0;              // play 起始时间
  let clock = 0;           // idle 累计
  let phase = 'idle';
  let lastPhase = '';
  let onPhase = null;      // (phase)=>void

  // ── 确定性辅助 ──
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => t * t * (3 - 2 * t);           // smoothstep，仅用于插值参数（非像素混合）
  const easeOut = (t) => 1 - (1 - t) * (1 - t);
  // 整数像素吸附
  const snap = (v) => Math.round(v);

  // 缸在舞台中的位置（居中偏上）
  // 设计稿基准 340×340；SC 把全部硬编码尺寸按舞台等比缩放，
  // 这样画布可取任意整数倍分辨率而比例不变。
  const SC = W / 340;
  const TANK_W = Math.round(236 * SC), TANK_H = Math.round(236 * SC);
  const tankX = snap((W - TANK_W) / 2);
  const tankY = snap((H - TANK_H) / 2 - Math.round(8 * SC));

  // 旋转帧：idle 慢速 0.35fps，搅动时加速
  function tankFrame(idleT, boost) {
    const rate = 3.2 + boost * 9.0;   // 帧/秒
    const f = (idleT * rate) % 24;
    return Math.floor(f);
  }

  function drawTank(numFramesPerSec, phaseT, extraY) {
    const f = Math.floor((phaseT * numFramesPerSec) % 24 + 24) % 24;
    const sp = S['tank' + f];
    batch.push(sp[0], sp[1], sp[2], sp[3], tankX, tankY + (extraY || 0), TANK_W, TANK_H, 1.0, false);
    return { f, x: tankX, y: tankY + (extraY || 0) };
  }

  // 水面位置（缸内，用于涟漪/抄网入水点）
  const waterY = tankY + TANK_H * 0.46;

  function drawRipple(cx, cy, scale, alpha) {
    const sp = S.ripple;
    const w = Math.round(96 * scale * SC), h = Math.round(40 * scale * SC);
    batch.push(sp[0], sp[1], sp[2], sp[3], snap(cx - w / 2), snap(cy - h / 2), snap(w), snap(h), alpha, false);
  }

  function drawNet(x, y, alpha, flipX) {
    const sp = S.net;
    // 网尺寸（比缸小一档）
    const w = Math.round(118 * SC), h = Math.round(118 * SC);
    batch.push(sp[0], sp[1], sp[2], sp[3], snap(x - w / 2), snap(y - h / 2), w, h, alpha, !!flipX);
  }

  function drawWhite(x, y, w, h, alpha) {
    const sp = S.white;
    batch.push(sp[0], sp[1], sp[2], sp[3], snap(x), snap(y), snap(w), snap(h), alpha, false);
  }

  // ── 每帧状态渲染 ──
  function renderIdle(dt) {
    clock += dt;
    batch.begin();
    // 缓慢上下浮动（整数像素）
    const bob = snap(Math.sin(clock * 0.9) * 2.2);
    drawTank(3.0, clock, bob);
    // 水面偶尔的微涟漪
    const ra = 0.35 + 0.25 * Math.sin(clock * 1.6);
    drawRipple(tankX + TANK_W / 2 + snap(Math.sin(clock * 0.7) * 10), waterY + bob, 0.5, ra * 0.6);
    batch.flush(prog, vbo, tex);
  }

  // 水面飞溅粒子（确定性，无随机）
  const SPLASH = 10;
  function drawSplash(progress, cx, cy, energy) {
    for (let i = 0; i < SPLASH; i++) {
      const a = (i / SPLASH) * Math.PI * 2 + 0.6;
      const spd = 18 + (i % 3) * 9;
      const lx = cx + Math.cos(a) * spd * progress * 1.4;
      const ly = cy - Math.abs(Math.sin(a)) * spd * progress * 1.8 + progress * progress * 46;
      const sz = (i % 2) ? Math.max(1, Math.round(2 * SC)) : Math.max(1, Math.round(3 * SC));
      const fade = (1 - progress) * energy;
      if (fade > 0.02) drawWhite(lx, ly + progress * progress * 40, sz, sz, fade);
    }
  }

  function renderPlay(now) {
    const t = (now - t0) / 1000;      // 秒
    batch.begin();
    // 缸：搅动时旋转加快，整体轻微下沉抖动
    const boost = t > T.open ? clamp01((t - T.open) / (T.stir - T.open)) : 0;
    const shakeX = (t > T.open && t < T.catch) ? snap(Math.sin(t * 40) * 2) : 0;
    const tankBob = t > T.catch ? snap((t - T.catch) * 3) : 0;
    // 手动推进旋转帧（play 期间用连续时间）
    const frameProg = t * (3.2 + boost * 9.0);
    const f = Math.floor((frameProg % 24 + 24)) % 24;
    const sp = S['tank' + f];
    batch.push(sp[0], sp[1], sp[2], sp[3], tankX + shakeX, tankY + tankBob, TANK_W, TANK_H, 1.0, false);

    const wcx = tankX + TANK_W / 2 + shakeX;
    const wcy = waterY + tankBob;

    let ph;
    if (t < T.open) {
      ph = 'open';
      // 抄网从右下方探入到水面
      const k = ease(clamp01(t / T.open));
      const nx = lerp(W + 30, wcx - 6, k);
      const ny = lerp(H * 0.95, wcy - 6, k);
      drawNet(nx, ny, clamp01(t / 0.2), true);
    } else if (t < T.stir) {
      ph = 'stir';
      // 在水中画圈搅动
      const k = clamp01((t - T.open) / (T.stir - T.open));
      const ang = k * Math.PI * 3.2;
      const r = 16 + Math.sin(k * Math.PI) * 8;
      const nx = wcx + Math.cos(ang) * r;
      const ny = wcy + Math.sin(ang) * r * 0.42 + 6;
      drawNet(nx, ny, 1.0, true);
      // 涟漪
      drawRipple(wcx, wcy, 0.6 + k * 0.7, 0.55 * (1 - k * 0.4));
      drawRipple(wcx, wcy, 0.35 + k * 1.1, 0.4 * (1 - k));
      // 水花
      drawSplash(k, wcx, wcy, 0.9);
    } else if (t < T.catch) {
      ph = 'catch';
      // 抄网抬出水面，向右上提
      const k = clamp01((t - T.stir) / (T.catch - T.stir));
      const nx = lerp(wcx + 10, wcx + 34, easeOut(k));
      const ny = lerp(wcy + 8, tankY - 26, easeOut(k));
      drawNet(nx, ny, 1.0, true);
      // 网兜里的鱼：自适应到约 78px 宽，居中落在网兜（网圈下方）
      fishBatch.begin();
      const fsc = Math.max(1, Math.round((78 * SC) / (fishW || 45)));
      const fx = nx - Math.round(5 * SC) + Math.sin(t * 6) * 1.2;
      const fy = ny + Math.round(16 * SC) + Math.sin(t * 5) * 1.0;
      drawFish(fx, fy, fsc, clamp01(k * 1.6), false);
      // 出水涟漪 + 水珠下落
      drawRipple(wcx, wcy, 0.8 + k * 0.5, 0.5 * (1 - k));
      for (let i = 0; i < 8; i++) {
        const dk = clamp01((t - T.stir) / (T.catch - T.stir));
        const dx = nx + Math.sin(i * 1.7) * 16 + dk * 10;
        const dy = ny + dk * dk * (40 + i * 6);
        drawWhite(dx, dy, 2, 2, (1 - dk) * 0.9);
      }
    } else {
      ph = 'catch';
      // 收尾：网兜带鱼上浮 + 白闪
      const k = clamp01((t - T.catch) / (T.total - T.catch));
      batch.push(S['tank0'][0], S['tank0'][1], S['tank0'][2], S['tank0'][3],
        tankX, tankY, TANK_W, TANK_H, 1 - k * 0.6, false);
      fishBatch.begin();
      const fsc2 = Math.max(1, Math.round((96 * SC) / (fishW || 45)));
      drawFish(wcx + 34 + k * 10, tankY - 26 - k * 18, fsc2, 1 - k * 0.4, false);
      drawWhite(0, 0, W, H, k * 0.9);
      if (k > 0.55) ph = 'done';
    }

    phase = ph;
    if (phase !== lastPhase) { lastPhase = phase; if (onPhase) onPhase(phase, t); }
    if (t >= T.total) { mode = 'idle'; if (onPhase) onPhase('done', t); }

    batch.flush(prog, vbo, tex);
    if (fishBatch.n > 0) fishBatch.flush(prog, vbo, fishTex);
  }

  let raf = 0, last = 0, running = false, lastDraw = 0;
  const IDLE_MS = 80;   // 待机约 12.5fps：旋转本身只有 3fps，足够；开卡动画满帧
  function loop(now) {
    if (!running) return;
    if (mode === 'idle') {
      if (now - lastDraw < IDLE_MS) { raf = requestAnimationFrame(loop); return; }
      const dt = (now - lastDraw) / 1000;
      lastDraw = now; last = now;
      gl.clear(gl.COLOR_BUFFER_BIT);
      renderIdle(dt);
    } else {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      gl.clear(gl.COLOR_BUFFER_BIT);
      renderPlay(now);
    }
    raf = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (mode === 'idle') { running = true; last = 0; raf = requestAnimationFrame(loop); }
  });

  return {
    /** 待机：玻璃缸自主旋转 */
    idle() { mode = 'idle'; clock = 0; },
    /** 设置抽中的鱼（rgba 像素 + 尺寸），供捞鱼阶段显示 */
    setFish(rgba, w, h) { setFish(rgba, w, h); },
    /** 播放开卡动画；返回 Promise，在 done 阶段 resolve */
    play() {
      return new Promise((resolve) => {
        mode = 'play'; t0 = performance.now(); lastPhase = '';
        const h = (ph) => { if (ph === 'done') { onPhase = null; resolve(); } };
        onPhase = h;
      });
    },
    start() { if (running) return; running = true; last = 0; lastDraw = 0; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get phase() { return phase; },
    W, H,
  };
}
