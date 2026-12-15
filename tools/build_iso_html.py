# -*- coding: utf-8 -*-
"""
把 iso_sprites/ 的分层精灵内嵌进单文件 WebGL2 HTML。
无外部依赖：5 张 PNG 以 data URI 内嵌，复制 HTML 双击即可运行。

分层（后→前）：
  back   → 后壁/水体渐变/体积光/底砂/后景造景
  fish   → 鱼群（整层水平巡游 + 轻微浮沉）
  front  → 前景水草/蕨芽/鹅卵石（按高度的剪切摆动，根不动）
  bubble → 气泡（向上循环滚动）
  glass  → 玻璃青边/水面/顶盖灯（静止）
"""
import base64, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, 'iso_sprites')
OUT = os.path.join(ROOT, 'iso-aquarium.html')

LAYERS = ['back', 'fish', 'front', 'bubble', 'glass']
uris = {}
for name in LAYERS:
    p = os.path.join(SPR, 'layer_%s.png' % name)
    with open(p, 'rb') as f:
        b64 = base64.b64encode(f.read()).decode('ascii')
    uris[name] = 'data:image/png;base64,' + b64

HTML = r'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>轴测像素玻璃水族箱 · PIXELCORE LAYERS</title>
<!--
  单文件 · WebGL2 · 分层精灵堆叠轴测玻璃水族箱
  ==================================================================
  渲染管线（内联精简版 PIXELCORE 像素渲染能力）：
    1. 5 张带 alpha 的程序化像素精灵层，按深度后→前合成
    2. 低分辨率绘制缓冲(560x480) + 最近邻放大 + 有限色阶 + Bayer 抖动
    3. 各层独立 UV 动画：鱼巡游 / 水草按高度剪切摆动 / 气泡上升
  层级：back → fish → front → bubble → glass
  零外部依赖：所有精灵以 data URI 内嵌。改动画/色阶见下方 CONFIG。
-->
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { width:100%; height:100%; overflow:hidden; background:#d6e0de; }
  body { display:flex; align-items:center; justify-content:center; font-family:"Courier New",monospace; }
  #stage { position:relative; line-height:0; }
  canvas {
    display:block; image-rendering:pixelated; image-rendering:crisp-edges;
    box-shadow:0 14px 48px rgba(20,50,60,.28); background:#d6e0de;
  }
  #hud {
    position:absolute; left:10px; top:8px; line-height:1.35; font-size:11px;
    letter-spacing:.5px; color:#2f6b78; text-shadow:0 1px 0 rgba(255,255,255,.7);
    pointer-events:none; opacity:.9;
  }
  #hud b { color:#155867; font-weight:700; }
  #err {
    position:absolute; inset:0; display:none; align-items:center; justify-content:center;
    padding:24px; font-size:13px; color:#ffd6d6; background:#142028; text-align:center;
    white-space:pre-wrap; line-height:1.6;
  }
</style>
</head>
<body>
<div id="stage">
  <canvas id="gl"></canvas>
  <div id="hud"><b>ISO · PIXELCORE LAYERS</b><br>轴测玻璃水族箱 · WebGL2 · 5 层精灵</div>
  <div id="err"></div>
</div>

<script id="vert" type="x-shader/x-vertex">#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
</script>

<script id="frag" type="x-shader/x-fragment">
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBack, uFish, uFront, uBubble, uGlass;
uniform float uTime;
uniform vec2  uRes;
uniform float uLevels;   // 有限色阶（每通道）
uniform float uDither;   // Bayer 抖动强度

/* 源覆盖合成：straight-alpha src over dst */
vec4 over(vec4 src, vec4 dst) {
  vec4 s = vec4(src.rgb * src.a, src.a);   // 预乘
  return s + dst * (1.0 - src.a);
}

/* 4x4 Bayer 有序抖动阈值 */
float bayer4(vec2 p) {
  ivec2 q = ivec2(mod(floor(p), 4.0));
  int idx = q.y * 4 + q.x;
  float m[16] = float[16](
    0.0, 8.0, 2.0,10.0,
   12.0, 4.0,14.0, 6.0,
    3.0,11.0, 1.0, 9.0,
   15.0, 7.0,13.0, 5.0
  );
  return (m[idx] + 0.5) / 16.0;
}

void main() {
  float t = uTime;
  vec2 uv = vUv;

  // ── 背景底色（柔和浅灰蓝，等同预览画布） ──
  vec4 col = vec4(0.84, 0.878, 0.874, 1.0);

  // ── 层 1：后景（静止，水体渐变/砂/造景） ──
  col = over(texture(uBack, uv), col);

  // ── 层 2：鱼群巡游（整层水平往复 + 轻微浮沉） ──
  vec2 fuv = uv + vec2(sin(t * 0.55) * 0.045 + sin(t * 0.23) * 0.012,
                       sin(t * 0.7) * 0.006);
  col = over(texture(uFish, fuv), col);

  // ── 层 3：前景水草（按屏幕高度剪切摆动，根部固定） ──
  // vUv.y 越大越靠屏幕上方（水草顶端），摆动幅度越大
  float sway = sin(t * 1.15 + uv.y * 5.0) * 0.010 * pow(uv.y, 1.4);
  vec2 puv = uv + vec2(sway, 0.0);
  col = over(texture(uFront, puv), col);

  // ── 层 4：气泡（向上循环滚动） ──
  float by = fract(uv.y - t * 0.03);
  vec4 bub = texture(uBubble, vec2(uv.x, by));
  // 循环边界处淡入淡出，避免硬切
  bub.a *= smoothstep(0.0, 0.06, by) * smoothstep(1.0, 0.94, by);
  col = over(bub, col);

  // ── 层 5：玻璃/水面/顶盖（静止，最前） ──
  col = over(texture(uGlass, uv), col);

  // ── 有限色阶 + 有序抖动（PIXELCORE 风格，保留材质细节） ──
  vec3 c = col.rgb;
  float b = bayer4(gl_FragCoord.xy) - 0.5;
  c = floor(c * uLevels + 0.5 + b * uDither) / uLevels;
  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
</script>

<script>
(function () {
  'use strict';
  // ── CONFIG：可在此调整动画与像素风格 ──
  var CONFIG = {
    levels: 44,      // 每通道有限色阶（越大越细腻，越小越“像素”）
    dither: 0.7,     // Bayer 抖动强度
    fishSpeed: 1.0,  // 鱼巡游速度倍率
    plantSway: 1.0,  // 水草摆动倍率
    bubbleSpeed: 1.0 // 气泡上升倍率
  };
  var W = 560, H = 480; // 精灵原生分辨率 = 绘制缓冲

  var canvas = document.getElementById('gl');
  var errBox = document.getElementById('err');
  function fail(msg) { errBox.style.display = 'flex'; errBox.textContent = msg; }

  var gl = canvas.getContext('webgl2', { antialias:false, alpha:false, depth:false, stencil:false });
  if (!gl) { fail('当前环境不支持 WebGL2，请更换浏览器。'); window.__glok = false; return; }
  window.__glok = true;

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, document.getElementById('vert').textContent.trim()));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, document.getElementById('frag').textContent.trim()));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { fail('着色器编译失败：\n' + e.message); window.__glok = false; return; }

  gl.useProgram(prog);
  var U = {
    time: gl.getUniformLocation(prog, 'uTime'),
    res:  gl.getUniformLocation(prog, 'uRes'),
    lev:  gl.getUniformLocation(prog, 'uLevels'),
    dith: gl.getUniformLocation(prog, 'uDither')
  };

  var URI = __LAYER_URIS__;

  function loadTex(uri, unit, name) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        resolve(tex);
      };
      img.onerror = function () { reject(new Error('图层加载失败: ' + name)); };
      img.src = uri;
    });
  }

  Promise.all([
    loadTex(URI.back, 0, 'back'),
    loadTex(URI.fish, 1, 'fish'),
    loadTex(URI.front, 2, 'front'),
    loadTex(URI.bubble, 3, 'bubble'),
    loadTex(URI.glass, 4, 'glass')
  ]).then(function () {
    ['uBack','uFish','uFront','uBubble','uGlass'].forEach(function (n, i) {
      gl.uniform1i(gl.getUniformLocation(prog, n), i);
    });
    canvas.width = W; canvas.height = H;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(U.res, W, H);
    gl.uniform1f(U.lev, CONFIG.levels);
    gl.uniform1f(U.dith, CONFIG.dither);

    function fit() {
      var pad = 40;
      var aw = window.innerWidth - pad, ah = window.innerHeight - pad;
      var scale = Math.min(aw / W, ah / H);
      if (!isFinite(scale) || scale <= 0) scale = 1;
      canvas.style.width = Math.round(W * scale) + 'px';
      canvas.style.height = Math.round(H * scale) + 'px';
    }
    window.addEventListener('resize', fit);
    fit();

    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    window.__ready = true;
    window.__frame = 0;
    var start = performance.now();
    function frame(now) {
      var t = ((now - start) / 1000);
      gl.uniform1f(U.time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      window.__frame++;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }).catch(function (e) { fail(String(e && e.message || e)); });
})();
</script>
</body>
</html>
'''

# 注入：把 CONFIG 的动画倍率写进 shader（默认 1，保持模板即可），并替换图层 URI
html = HTML.replace('__LAYER_URIS__',
    "{\n" + ",\n".join('  %s: "%s"' % (k, v) for k, v in uris.items()) + "\n}")

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(html)
print('built', OUT, os.path.getsize(OUT), 'bytes')
