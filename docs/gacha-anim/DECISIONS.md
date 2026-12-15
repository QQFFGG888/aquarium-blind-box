# 拆包抽卡动画 · 设计规格（pixelcore 引擎）

- **Deliverable:** ui / 动效演示 —— 竖屏 360×640 内部画布（与 `docs/card-faces/` 同一像素方格网格，1 格 = 1 美术像素），pixelcore `createApp` 固定 1/60 s 循环 + `UiBatch` 整数像素图元绘制 + 自有 Zpix 1-bit 字库；输出 2 种开包动效（A/B 可切换）× R/SR/SSR/UR 四档强度。页面：`index.html` + `main.js` + `fishdata.js` + `zpix_b64.js`；单文件 `dist/gacha-anim.html`（build-single）。
- **Frame:** 360×640。卡面 300×412 @(30,70)（中心 (180,276)），卡包 104×136 居中于同一中心；顶部 y10–34 为方案按钮，底部 y489 结果文字、y516–540 稀有度页签、y548–574 重播、y586/604 强度说明与提示。栅格固定整数像素，`UiBatch.rect` 坐标全为整数。
- **Input:** 用户要求「用像素引擎做拆开卡包的抽卡动画，2 种效果，不同稀有度动效强度不同」。视觉语言来自 `docs/card-faces/` v15：四档降饱和主题色（R 蓝 / SR 银紫 / SSR 金 / UR 玫粉）、v9 厚浮雕外框、2px 方格菱形钉（无藤蔓）、SSR 金画窗、UR 镭射牌、深海四阶背景。
- **Planes:** 全部在 UI 层按 1 px 精确着色（无光照管线，保持卡面同款的「平涂 + 阶梯描边」像素画质感）：① 背景深水四阶 `PAGE` + 舞台背光椭圆（按稀有度微着色）+ 3 条缓动斜向光柱 + 22 颗上浮微粒；② 舞台特效（光柱、星芒、冲击环、火花、彩纸雨、闪白）；③ 卡包 / 卡背 / 卡面；④ 控件与文字。
- **SHAPES / FORMS:** 圆角矩形 `rrect / rring / rimPaint`；2px 方格菱形 `cdia / dstud`；1px 菱形 `diam1`；椭圆 `ellipse`；扫描线多边形 `polyFill`；圆环 `ringCircle`；四尖星 `star4`。卡包 = 金框（deep→mid→hi2）+ 海蓝竖褶面 + 圆盘鱼徽（椭圆鱼身+三角尾+背鳍+眼）+ 顶部 5 颗金珠 + 底部金标；卡背 = 主题深色底 + 竖褶纹 + 中心 4 层方块菱形徽记（cdia r24/22/17/11/6）+ 四角菱钉 + 「水族箱盲盒 / 盲盒卡包」；卡面 = 与 v15 程序化重绘（外框、四角 r5/r2 菱钉、画窗 4 色鱼图 + 剪影、宝石、圆徽、标尺、名牌、信息盒、原产地、稀有度牌、分隔线）。
- **MATERIALS / 鱼图:** `tools/build_gacha_data.py` 读 `docs/card-faces/fish/big_<id>.png`（32 色量化 PNG）→ 重新 MEDIANCUT 量化成 **4 色** + 4 张 1-bit 遮罩（base64）+ union 剪影 → `fishdata.js`（24 条，231 KB）。页面用 `ui.bitmap(mask,w,h,x,y,color)` 叠 4 层 + 剪影偏移 (+3,+3) 半透明，还原鱼图明暗层次。
- **LIGHT:** 无真实光源（UI 层不参与光照）；所有「发光」由白色 + 主题亮色（`mark/plateStud/rimLight`）+ 透明叠层表达；UR 用 6 色彩虹 `RAINBOW`。R 只做局部环闪，SR 起才有全屏闪白。
- **MOTION:** 所有动效为时间 t 的纯函数（`seek(t)` 可任意定格，用于验证截图）。
  - **方案 A「爆裂撕包」**（`durA` 1.15/1.35/1.60/1.95 s）：0–22% 卡包蓄力抖动 + 封口亮缝；22–38% 撕裂（白核 + 锯齿裂口 + 卡包左右两半飞出淡出）；38%+ 光柱升起；40%+ 星芒（3px 阶梯粗像素光针，SSR/UR 旋转）；42–76% 卡面在光柱中扫光显现并上升 26px；39–70% 冲击环（1/1/2/3 个）；停留阶段结果文字 + 等级菱形 + 环境星粒；UR 追加彩纸雨。
  - **方案 B「星环翻牌」**（`durB` 1.25/1.45/1.75/2.15 s）：0–22% 卡包向心收缩（中心裁切 + 汇聚粒子 + 收缩环）；22–44% 卡背从中心横向/纵向展开；44–60% 横向翻牌（背面压缩到中线 → 正面从中线展开，折缝高光 + 闪白）；60–80% 落定微回弹；停留阶段星芒外扩 + 轨道星点（0/2/4/6 颗）+ 结果文字；UR 彩纸雨。
  - **稀有度强度表**（`RAR_META`）：lv 1–4；星芒 5/8/12/16；火花 7/13/22/36；冲击环 1/1/2/3；闪白 0.25/0.45/0.70/0.90；震屏 1/2/3/4 px；轨道星 0/2/4/6；UR 彩纸 22 片；SSR/UR 二次闪。每档时长随强度递增。
- **PALETTE:** 复用 `docs/card-faces/cards.js` 的 `THEMES`（四套）、`RARITY`、`BADGE_FILL`、`GEMS`、`RAINBOW`、`SIL`，另加 `PAGE`、`GOLD`、`SEA`；全部在 `main.js` 顶部以十六进制字符串定义并递归转成 0xRRGGBB 数字（`conv` 必须递归普通对象，否则 UiBatch 得 0 → 黑块，见 `ERRORS.md` A1）。
- **Text:** Zpix 12px 8× 超采样 → 1-bit（同卡面 `initFont` 算法），24px 用 `scaleFont(F12,2)`；所有用到的字面量（含卡面标签 `水温/寿命/水层/原产地`）进 `collectChars()`；`shot_gacha.mjs` 断言无 `no glyph` 警告。
- **BANNED:** 不用外部图片/Sprite 贴图（鱼图只以 4 色遮罩位图参与 UI 绘制）；不用 CSS 渐变/非整数缩放/亚像素；不用 `Math.random`（用 `rnd(i)` 哈希）；不改卡面 v15 的任何设计结论。
- **QA:** `node tools/shot_gacha.mjs` → `[]`：① 命中测试（点 B 方案 / UR / 卡包 / 24 px 重播换下一张）② 2 方案 × 4 稀有度 × 8 关键帧 + 停留截图（`shots/gacha-{A,B}-sheet.png`）③ 2 条 UR GIF（`shots/gacha-{A,B}-UR.gif`）④ 主视觉 `shots/gacha-hero-{A,B}.png`、`gacha-idle.png` ⑤ 无 console error / 无 `no glyph` 警告。
- **调试接口:** `window.__gacha = { play(fx, rar, next), replay(), set(fx, rar), seek(t), idle(), state(), cards }`；`window.__gachaRenderer = app.renderer`（`captureDataURL('final', 2)` 抓帧）。
