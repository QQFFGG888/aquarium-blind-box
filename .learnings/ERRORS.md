# 踩坑档案 ERRORS

> 更新：2026-12-15　用法：先按分类/症状关键词定位，再读「根因 → 修复」；编号在日志与提交信息中可回引。
> 分类：`E-RENDER` 渲染与 WebGL ｜ `E-FONT` 像素字体 ｜ `E-CARD` 卡面与像素图元 ｜ `E-ANIM` 抽卡动画（pixelcore） ｜ `E-PY` Python 图像/数据管线 ｜ `E-WEB` 前端原型 ｜ `E-PROC` 工具与流程

---

## E-RENDER 渲染 / WebGL / 动画

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| R1 | `[gl] link failed for composite`；headless 截图黑屏/无 WebGL | 本机 headless Chrome 软件 WebGL 未启用 swiftshader。`shot.mjs` 加 `--gpu swiftshader`；`round.mjs` 设 `PX_GPU=swiftshader`；Playwright 脚本加 `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --enable-webgl`。Chrome 路径：`C:/Users/jianpeiyan/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe`（`verify.mjs` 直接用 `C:/Program Files/Google/Chrome/Application/chrome.exe`）。 |
| R2 | 页面 60 秒无响应、`capture("final")` 超时 | **软件 WebGL 下全屏点光源（半径 210 / 130，soft 与否都卡死）**。删掉本地灯，光晕改为反照率 ramp 阶差（WATER[4]→[3]→[2]）；`ui-tank/DECISIONS.md` 同步写 "No local lamp"。 |
| R3 | 抽卡几次后卡顿；离开水族箱回抽卡 0.2fps | `cardshine` 每次 `renderCard` 新建 canvas + context 从不销毁（Chrome 上限约 16，超限强制丢弃）；tank 停止后 canvas 仍参与合成。修：单例 canvas+context；离开视图 `display:none`，120ms 后丢 context 并**替换新 canvas 节点**（旧 canvas 再取 WebGL2 会静默降级）；`isSoftwareRasterizer()` 直接走 Canvas2D（`?gl=1` 强制 WebGL2）。实测恢复 60fps。 |
| R4 | 舞台/水族箱帧率低，开不开特效一样 | `packstage` 每帧 `getUniformLocation`、idle 满帧绘制、舞台 340×340 偏大。修：缓存 uniform location；idle 80ms 节流（≈12.5fps）；`visibilitychange` 暂停；舞台 170（绘制量 1/4，pixelated 放大画质不变）。软光栅瓶颈是**填充率**不是特效开关。 |
| R5 | canvas 区域外/无 GL 时背景发黑 | `alpha:false` 时 CSS 背景不生效。修：shader 先用不透明底色初始化 `col` 再合成。 |
| R6 | 玻璃缸整体被洗白/发青 | straight-alpha 的 over 写成 `src + dst*(1-src.a)`。正确：`vec4 s=vec4(src.rgb*src.a,src.a); return s+dst*(1-src.a);`。 |
| R7 | GLSL 编译失败 / 颜色数量不对 | 函数须先声明后调用；`PAL` 数组长度与声明一致；`half` 是保留字（改 `hlf`）；`render()` 无返回值改 `void` 且声明一致；**改 `.glsl` 源文件后必须重新注入 HTML**。 |
| R8 | 悬停 3D 无效 / 卡片悬停变空白 | ①Chrome 158 不支持独立属性 `rotate: y 7deg x -2deg` → 用 `transform: perspective() rotateY() rotateX()`；②CSS 动画占用的 transform 优先于普通声明，hover 需 `!important`；③`.card:hover { animation-play-state: paused }` 会冻结一次性入场 `cardIn` 在起始帧 → 只暂停 UR 常驻 tilt。 |
| R9 | 外描边消失 / 元素被遮罩盖住 | `clip-path` 会裁掉 `box-shadow` → 改内阴影；`z-index` 被 `::before` 遮罩覆盖 → 显式分层。 |
| R10 | 低分辨率像素图直接放大发糊 | 只允许整数倍 + `image-rendering: pixelated`；舞台/画布先低分辨率绘制再整倍放大，不强制「必须整数倍填充容器」（`fitPackCanvas` 曾因强制整数只剩 1×）。 |

---

## E-FONT 像素字体（Zpix）

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| F1 | **中文全是乱码**（ui-tank 首版） | 手绘 14×14 字符串像素字笔画结构错误且未在 1× 逐字核对。**禁止自绘 CJK**；改用 Zpix 点阵字库（`web/assets/fonts/zpix.woff2`），并出逐字校对图（`ui-tank/shots/fix1_textproof.png`、`shots/cards-textproof.png`）。 |
| F2 | **中文笔画粘连**（魔/暹/温/寿/层/缅） | Zpix 12px 直接渲染时浏览器亚像素定位把 1px 笔画拆成 0.4/0.5 覆盖率；`alpha>=128` 把半强度边缘并入笔画。修：**96px（8×）渲染 → 8×8 块求覆盖率 → ≥0.5 取 1-bit**（实测笔画覆盖率 1.0、边缘溢色 0.1）；`alpha>=128` 只对 8× 采样后的块用。见 `docs/card-faces/cards.js` 的 `initFont()`。 |
| F3 | 14px / 16px 中文发糊、粗细不匀 | Zpix 只有 **12px 及其整数倍**落在设计网格；14/16px 覆盖率是 0.3–0.9 的分数。修：只保留 `FSIZE=12` + `scale` 整数倍（鱼名 24px = 12×2）；稀有度牌字改 12px 伪粗体（`bold` = 向右 +1px 再叠一层，描边取 7 邻域）。 |
| F4 | `3cm` 显示成 `3c■`（小写 m/w 实心块） | Zpix 的 `m`/`w` 字形是实心块 → `OVERRIDE` 用自建 5×7 字形（按字母 `n` 的墨迹上下沿对齐）。另：`glyphs.set` 的键必须是**字符串**（曾用 `codePointAt` 导致覆盖无效）。 |
| F5 | 温度显示 `°C` 怪异/占两格 | 用单字 `℃`（U+2103，Zpix 自带字形），不要写 `°` + `C`。 |
| F6 | `file://` 打开预览页字体加载失败 | 用内联 `zpix_b64.js`（`window.ZPIX_B64` → `FontFace` data URL），避免 fetch 被拦；`docs/card-faces/` 即此方案（1.29MB）。 |
| F7 | 24px 鱼名描边只有 1px、投影偏小 | `drawText` 的 outline 偏移必须乘 scale（±s），`shadowOff` 也是美术像素 × s；鱼名 `shadowOff [2,3]`。 |
| F8 | `R is not a function` | `drawGem(cx, cy, R, g, out)` 的形参 `R` 遮蔽全局矩形函数 `R` → 改名 `rad`。**规则**：全局短函数名 `P` / `R` / `rring` 等不得作形参或局部变量。 |
| F9 | 新文案出现缺字/占位错位 | 所有字符串必须在 `collectChars()` 收集（含标签、名称、拉丁名、原产地、提示语、ASCII 32–126）；boot 时检测非空格字符是否有墨迹写入 `__debug.missing`，`shot_cards.mjs` 断言为空（v13 起自动）；文字越界由 `layoutWarnings()` → `__debug.fit` 断言。缩略卡名牌上限 4 个汉字（51px），5 字鱼名必须给 `card.short`（巧克力娃娃 → 巧克力）。 |

---

## E-CARD 卡面 / 像素图元（`docs/card-faces/`）

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| C1 | 卡面「太高饱和太卡通」→ 改成低饱和板岩「又灰又暗」→ 再被否 | 两个极端都被拒。定稿：**按稀有度分色（THEMES 四套）只降饱和约 25–35%**——「彩而不艳」。见 `LEARNINGS.md` §2。 |
| C2 | v8 「元素又太乱」；v10–v12 「太丑，缺少像素画质感 / 越改越差」 | v8 堆叠叶片/铆钉/扇贝/燕尾/卷纹耳/气泡 → v9 回退 v7；v10 把 HUD 参考图的 1px 细线缩到 300×412 → 单薄线框；v11 加粗、v12 合单圈仍被否「越改越差」→ **2026-12-15 整体回退到 v9（a702369）**。**规则**：用户认可的是 v9 的厚浮雕层叠外框 + 2px 方格菱形 + 四角菱钉/藤蔓卷须（v13 删去内部波浪线；v14 将四角回退为 v9 纹样，见 C13 / C14），不要再用扁平 HUD 线框/单圈描边替换；边框改造须先确认再动手。 |
| C3 | 菱形边缘线像素与画面方格不一致 | 旧 `diam` 1px 斜边 ≠ 2px 美术方格。统一 `cdia(cx,cy,R,cell=2)` 方格菱形；`dstud` 分层：out → plateStud → mark → plateStud → 白芯。 |
| C4 | 鱼剪影太黑太硬 | 改 `SIL = { R:'#0d2b55', SR:'#2e3352', SSR:'#46320a', UR:'#40153a' }`，alpha 0.62；`makeSil`：`source-in` 上色 + `destination-in` 压 alpha；先画剪影再画鱼，偏移大卡 (+3,+3) / 缩略 (+2,+2)。 |
| C5 | 稀有度牌配色/描边/位置反复 | 描边色**始终用 `RARITY`（= data.js 稀有度色）**；只在右上角；UR 填充镭射彩虹（斜向 6 色带 + 白高光斜带）；R/SR/SSR 用 `BADGE_FILL` 鲜亮版（R `#3f98e0` / SR `#8fb2e6` / SSR `#f4b62c`）；左右 2px 方格菱形钉（白芯）。 |
| C6 | SSR 画窗背景发绿、与金色稀有度不统一 | SSR 的 `sky / rays / dust` 全部改金色系：`#f5dd96 → #e9c264 → #d5a53c → #be8d2a`，rays `#fff3c6 … #e8c66e`。 |
| C7 | 手绘像素鱼糊成块 | 删除手绘鱼，改**实拍转绘**：`assets/ref/<id>.s.png` → LANCZOS 降采样 → alpha 二值化（保留 ≥96，半透明像素吸附近实色）→ MEDIANCUT（大 32 色 / 缩略 20 色）→ 大图 UnsharpMask。`tools/pixelate_fish_cards.py`（`FISH` 表 14 种）；输出 `docs/card-faces/fish/big_*`（宽 76–196，高 ≤136 画窗）与 `thumb_*`（宽 20–46，高 ≤34 画窗）。**不要与 `web/fish/*.png`（84×52 FISH_SPEC v1）混用**。 |
| C8 | 标签体系跑偏（阵营签、底部稀有度、单独拉丁/体长标签） | v4 定稿：信息项只留 水温 / 寿命 / 水层 / 原产地；拉丁名原文直接写在鱼名正下方（斜体，无标签盒）；体长右对齐在名称右侧 + 双箭头符号；去掉阵营与底部稀有度；稀有度只在右上；缩略卡只显示 鱼图 / 稀有度 / 名称。 |
| C9 | 某些分隔线颜色不对/串色 | 旧 `dotLine` 用 `th.dot`（THEMES 无此键）→ `fillStyle = undefined` 被忽略而沿用上一次颜色，不报错。**像素函数颜色参数必须是真实色值**；现行分隔线用 `th.mark` 等显式颜色。 |
| C10 | 预览合成图没更新 / 与卡面不同步 | 派生产物 `cards-big1 / big4 / thumbs / pager / all / textproof` 由 `tools/build_cards_preview.py` 生成，`shot_cards.mjs` 截图成功后会自动调用它（失败写入错误数组）；若只手动替换了部分截图，需单独重跑 `python tools/build_cards_preview.py`。2× 截图中大卡区换算 `(60+2x, 36+2y)`；**`canvas_crop` 是大卡局部坐标（自动 +30,+18），整页区域（缩略卡/分页条/提示）必须用 `page_crop`**——曾误用 `canvas_crop` 裁分页条导致整体偏移 30/18px、条带顶部与左侧被裁。`shot_cards.mjs` stdout 必须是 `[]`。 |
| C11 | 文件内混用多套尺寸口径 | 卡面预览固定 360×640：大卡 300×412 @(30,18)；缩略卡 68×92 @y=460（4 张页 `[26,106,186,266]`，按张数居中 `thumbXs`）；分页条 y=560..580（◀▶ + 页签）；页码点 y=584..589（6 个 5×5）；提示 y=597；画窗 (20,20) 260×168（标本区 244×136 + 标尺 16）；面板 (20,192) 260×204。改版先对坐标表。 |
| C12 | 卡面边框 v10–v12 HUD 改造回退记录 | v10 细线 HUD、v11 粗像素 HUD、v12 单圈粗描边三版边框均被否；用户以截图指定回退版本，经比对与 `a702369:shots/cards-1x.png` 逐像素一致 → `git checkout a702369 -- docs/card-faces/cards.js docs/card-faces/index.html` 并重出预览。**v9 边框要点**：`rimPaint` 9px 高光边 + UR 6px 彩虹 + `rring` 3px 内暗线 + 斜光底板 + 1px 亮饰线；四角菱形钉 + 藤蔓卷须 + 副钉 r2；边中点 `dstud` r4；分隔线 `waveLine` + 菱形组（y=265 / 386）；画窗底部两条水纹（**波浪线/水纹随后在 v13 被删除；藤蔓在 v13 删除后于 v14 恢复；见 C13 / C14**）；v10–v12 的 `hud*` 字段与函数已不存在。 |
| C13 | v13：去波浪线 + 四角改 HUD 几何纹样 + 14 种鱼分页 | 用户要求「删去四角藤蔓卷须和内部的波浪线条；四角改为参考 HUD 图角饰的纹样并与当前配色协调」。v13 删除了 `waveLine` 及画窗两条水纹（**保留结论**）、`ornLine` 改 1px 直线 + 菱形组（**保留结论**）；四角改为 `cBox / cardCorner` 几何纹样（方形节点芯片 + 45° 阶梯方点 + 1px 菱形环饰 + 双灯方点）——**该角饰在 v14 被否并移除，见 C14**。另新增 14 鱼 4 页分页。 |
| C14 | v14：四角回退 v9 纹样（菱钉 + 藤蔓卷须），v13 HUD 角饰被否 | 用户反馈「边框四角还是太丑了。回退到之前的四角纹样。突出像素质感。」→ 删除 `cBox` 与 v13 `cardCorner`；从 `a702369` 恢复 `vineCurl / vineStem / cardCorner`（`dstud` r5 @(16,16) + r2 @(60,8)/(8,60) + 藤茎 `[24,8→31,8→38,10]` + 卷须 (44.5,10) r6.4→2.6）。保留 v13 的直线分隔（无正弦波纹）、画窗无水纹、分页与 `short`。验证：`shot_cards.mjs` → `[]`；与 `a702369:shots/cards-2x.png` 逐像素比对大卡左上/右上 64×64 diff=0（底角仅 y=386 分隔线因 v13 直线改动而不同）。**四角不要再换成 HUD 几何纹样**。 |
| C15 | v15：去除藤蔓线 + 24 种鱼 6 页分页 | 用户要求「1. 去除藤蔓线 2. 继续新增 10 种鱼类 3. 用像素引擎做拆包抽卡动画」。卡面：删除 `vineCurl/vineStem`，`cardCorner` 只保留 3 颗 2px 方格菱形钉（r5 @16,16 + r2 @60,8 / 8,60）；`CARDS` 扩到 24 条（R8/SR8/SSR4/UR4），`PAGES` 6 页 × 4 张，`PAGE_GROUPS={R:[0,1],SR:[2,3],SSR:[4],UR:[5]}`；分页条新增 6 个页码点（`DOTS_Y=584`）与 `setTab` 同稀有度多页循环。拉丁名宽度断言上限由 246 放到 256（`Phractocephalus hemioliopterus` 实测 251）。 |

---

## E-ANIM 抽卡动画（`docs/gacha-anim/`，pixelcore）

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| A1 | 卡面整片变黑、文字消失，只有少数显式数值颜色可见 | `THE` 主题对象由十六进制字符串转换时 `conv()` 只处理字符串/数组、漏了普通对象 → `ui.rect(... '#4a74a2')` 里字符串按位运算得 0（黑）。修：`conv` 递归 `Object.fromEntries(Object.entries(v).map(([k,x])=>[k, conv(x)]))`。**给 UiBatch 的颜色必须是 0xRRGGBB 数字。** |
| A2 | 动画帧率极低、截图一张要几秒到十几秒 | ① 放射星芒最初用 `polyFill` 三角形逐行扫描，r1≈350 时单帧上万次 `ui.rect`；改 **3px 阶梯块沿射线方向铺**（近粗远细 + 尖端 star4）→ 约 1.5k rect/帧。② 软件 WebGL 下整页 `page.screenshot`/CDP 抓 WebGL 合成帧慢且慢得不定；改用引擎读回 `renderer.captureDataURL('final', scale)` 且 `renderer.captureSettle = false`（关闭光照 settle 重渲染），配合 `__px.pause(true)` + `__px.step(1)` 确定性抓帧。 |
| A3 | 暂停/单步状态下点击按钮或卡包没有反应 | 场景 `update()` 在 `STATE.frozen` 分支里调用了 `hits.update(app.input)` 但丢弃返回值 → `onHit` 不执行。修：先 `const id = hits.update(app.input); if (id) onHit(id);` 再处理 frozen 的时间冻结。 |
| A4 | 卡面里的中文标签出现缺字方框 / console warning `ui font: no glyph for "温"` | `collectChars()` 只收集 `CARDS` 字段与 `UI_TEXT`，而卡面标签 `水温/寿命/水层/原产地` 是在 `drawCard` 里以字面量传给 `txt()` 的 → 未进字体栅格化集合。修：把这些字面量加进 `UI_TEXT`；`shot_gacha.mjs` 断言 console warning 中不含 `no glyph`。 |

---

## E-PY Python 图像 / 数据管线（`tools/`、`data/`）

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| P1 | 整图全白 | `cv2.cvtColor` 对 **float32 按 0..1 解释**，喂 0..255 全白 → 先转 uint8。 |
| P2 | 调色板回落偏色 | 8U Lab（L 0..255）与 float Lab（L 0..100）不能混用；回落/吸附要按 8U 解释。 |
| P3 | `connectedComponents` 报错/背景被当连通域 | OpenCV 5 只吃 8U 且 0 值为背景 → 标签 +1；小区域合并用**映射表 + 防环链式解析**（直接改标签会互指死循环）。 |
| P4 | 整幅发黑 / 偏色 | 索引区间不能猜：量化器 `P` 只有场景 21 色（water0-4/rock5-9/plant10-14/sand15-18/surface19-20），按全局 38 色写区间取不到正确色；`steps[lv]` 是**相对偏移**要 `lo + steps[lv]`；注意 `cv2` BGR 与调色板 RGB 顺序。 |
| P5 | 量化图变等高线地图 / 涂鸦 | 「先量化再描每个色阶边界」→ 26–40% 像素是线；「压平到 4–6 色」丢细节。修：`pyrMeanShiftFiltering(sp=7, sr=30)` 先切形状 → 每连通块中位色吸附 30–40 色板；**只描物体外轮廓，内部色阶不描线**。 |
| P6 | 光柱变棋盘纱窗 / 草毯露蓝点 / 前景硬线 | 平滑 fade 做阈值 → 实心平涂 + 1px 抖动边；草毯孔洞只补 **<60px** 小洞（否则吞掉砂路）；前景压暗用抖动过渡替代硬阈值。 |
| P7 | 装了库但 import 失败 | 中文 Windows 下 `pip` 与 `python` 可能不是同一解释器 → 用 `python -m pip`。已装：opencv-python-headless 5.1 / scipy 1.18 / scikit-image 0.26。 |
| P8 | 反复翻车的路线（勿重走） | 代码手绘整场景（石头像水晶、砂路像石头）；分材质竖向切带（材质一错整幅迷彩）；剪影多边形简化 + 内部三阶（通道错 + 近景全黑）；在已有底图上叠程序化草叶（竖排点阵噪点）；给像素画用 CSS/代码渐变。 |
| P10 | 精灵堆叠（sprite stacking）旋转视图出现破洞 / 背面遮挡颠倒 / 太慢 | ① **必须全局 z-buffer**：逐片按 z 顺序直接覆盖，转到背面（θ≈180°）时前后片遮挡关系颠倒 → 每片算 `depth=Zr·cosφ−Y·sinφ`，与 zbuf 比较后写；② numpy 向量化：每片取非透明像素 → 旋转/投影 `rint` → `np.argsort(depth)` 后按序 fancy-index 写入（同像素后写者=更近者胜），24 帧 × 15 片 < 2s；③ 前向映射只会压缩不会拉伸（|cosθ|≤1、cosφ≤1，相邻切片 x 偏移 sinθ≤1），所以基本无洞，残余孤立空点用「≥3 个 4 邻域不透明 → 填众数色」补一次（实测 24 帧约 100 点）；④ 输出帧 240×240（1 帧像素=1 画布像素），不要先大图再缩放。 |
| P12 | 用 Python 脚本改 JS 工具里的正则，结果写入文件变成 `/pop://s*2//.56/` 语法错误 | Python 普通字符串里反斜杠转义（如 `\s`）会被吞掉并发出 SyntaxWarning，写回 JS 后正则被破坏。修：改 JS 正则用 Edit 工具直接写，或 Python 用原始字符串并核对反斜杠数量；改完必跑 `node --check`。 |
| P13 | 精灵堆叠 `TMAX` 调大后 `IndexError: index 15 out of bounds`；星芒/水尘循环里引用未定义的 `i` | ① `TMAX=8` 时厚度层数必须同步 `ZN=2*TMAX+1=17, ZC=TMAX=8`（旧值 15/7 会越界）；② `for (const [dx,dy,r,ph] of SPARKS)` 没有索引，要按索引取交替色就改成 `for (let si=0; si<SPARKS.length; si++) { const [dx,dy,r,ph]=SPARKS[si]; ... }`；改完 `node --check` + 本地截图复核。 |
| P9 | 旧资源 404 / 叠层噪点 | `web/assets/bg8` 8 层资源与加载代码已失效（4 个 404）→ 连同 `drawWeeds`、`drawFallbackBg` 的 `createLinearGradient` 一并清理（平涂替代）。 |

---

## E-WEB 前端原型（`web/`、`verify*.mjs`）

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| W1 | 抽卡点击后不切视图，模块 404 | `cardshine.js` 在 `web/` 下却 `import '../engine/pixelcore.js'` → 应 `./engine/pixelcore.js`。 |
| W2 | 调色板吸附算错色 | `nearestPaletteColor(colors, hexNum)` 吃数字型 hex；字符串需 `parseInt`。 |
| W3 | 报错 TDZ / 卡面被闪白 | `shineInstances` 后置声明导致 TDZ → 提前声明并加 `stopShines()`；闪光 alpha 0.9 + screen 把卡洗白/发紫灰 → 降到 0.42、带子收窄、内层去噪点。 |
| W4 | 鱼永远按 1× 显示 | `buildCard` 在元素未插入 DOM 时 `clientWidth = 0`，且抽卡结果页同样受影响 → 暴露 `el.__fitFish`，插入后用 rAF 重新适配（基准占比 0.62→0.50）。 |
| W5 | 水族箱布局崩成右侧竖条 | 替换图鉴段 HTML 时误删 `#v-tank / #tankBox / #view / #tankBar / .fishchip` 样式 → 改前先读文件、用精确 Edit，不整段覆盖。 |
| W6 | **卡包死锁**（抽完永久无法继续） | 初始 3 包只减不增。修：捕获新鱼种 `packs += 1`；图鉴未满且 `packs <= 0` 保底 `packs = 1`。验证：初始 1 包连抽 4 次 packs 守恒 =1、图鉴 4→5 种、`deadlock=false`。 |
| W7 | 线上功能比本地落后 1 版 | 部署后未校验（历史：`main.js` 仍 `setFace(dir)`、`ui.js` 缺 `bindCardWobble`）。发布前 diff + 发布后核对关键标记；**2026-12-15 起固定跑 `node tools/audit-online.mjs`（文本/资源）与 `node tools/verify-online.mjs`（交互全流程），两者 exit 0 才视为线上已同步**。 |
| W8 | 朝向类 bug 回归过两次 | 无自动化回归测试，只靠截图。改动后至少跑 `verify.mjs` + `verify_pack.mjs` 并看关键视图截图。 |
| W9 | 鱼盖住缸 / 卡面鱼太小 | 初版鱼 2× 固定放大盖住缸 → 用 `96/fishW` 自适应整数倍；`fitPackCanvas` 按可用空间取最大倍数（不强制整数）；`initStage` 需 await 图片加载完成。 |
| W10 | 同屏鱼像素块大小不一 | 曾按种求整数倍（红绿灯 45px→3×、斗鱼 58px→2×）。**FISH_SPEC v1**：画布统一 84×52、1 精灵像素 = 1 画布像素；体长映射占用宽 40–80px；展示：卡面/图鉴 2×，水族箱/底栏 1×；由 `tools/unify_fish_spec.py` 生成，见 `web/fish/sizes.json`。 |
| W11 | 360×640 视口下整页只露左下角一小块、画面被压成 180px 宽 | `#screen` 用 `display:grid; place-items:center` 时 grid 子项 `#scaler`（720×1280）被压缩到容器宽 360。修：`#screen` 改 `display:flex; align-items:center; justify-content:center`，`#scaler{flex:0 0 auto}`（实测 rect 360×640、缩放 0.5 后完整居中）。 |
| W12 | 内嵌 iframe 抽卡动画不启动 / 点击画面无法跳过 | ① iframe `load` 事件早于子页模块执行，此时 `postMessage(gacha-play)` 无人监听 → 子页 `app.start()` 后先发 `gacha-ready`，父页收到再发 `gacha-play`；② 子 iframe 截获点击，父页 `wrap.onclick` 不触发（或只回报父页）→ 子页 `#view` 加 `pointerdown` 直接回 `gacha-done`，父页 `wrap.onclick` 发 `gacha-skip` 兜底；③ 软渲染帧率低动画被拉长，兜底超时改为 `ms + 9000`，正常由 `gacha-done` 结束。 |
| W13 | 图鉴首排被顶栏/导航遮住；未获得缩略卡成一整块纯黑 | ① `#v-dex` 默认从 y=0 开始 → `#v-dex{top:122px}`（顶栏 65 + 导航 57）；② `filter:brightness(0)` 会把整卡压成黑块 → 改 `grayscale(1) brightness(.42) contrast(1.05) opacity(.62) drop-shadow(2px 3px 0 rgba(4,10,22,.4))` 保留暗剪影层次；③ 验证脚本截图前要等缩略图 `complete`，否则会拍到还未解码的纯色格。 |
| W14 | 线上核验脚本直接 `fetch('data.js')` 全 403；在 `gacha-stage.html` 里 grep 不到 `gacha-ready`/`embed` | ① 公开域名需分享链接会话：先 GET `?sharecode=…` 取 `set-cookie`，后续请求带 Cookie（浏览器里 `page.evaluate(fetch)` 自动带）；② pixelcore 单文件是 importmap + `data:text/javascript;base64,…` 内联模块，标记须先 base64 解码再查（`audit-online.mjs` 的 `gachaSrc`）。 |
| W15 | **桌面/笔记本打开线上页面「无法进入」，一直只看到旋转水族箱待机画面**（「开启卡包」按钮点不到）；手机画面偏小 | `fit()` 原逻辑 `k = Math.max(1, Math.floor(min(iw*dpr/720, ih*dpr/1280)))` 强制最小 1 倍：1366×768 / 1440×900 / 1280×720 / 1536×864@1.25 等窗口 unit<1 仍按 1:1 显示 720×1280，flex 居中后上下各溢出（`#screen` overflow:hidden 不能滚）→ 底部按钮 y=864~930 落在屏外，可见区域只剩中间的舞台玻璃缸待机动画（`packstage.js` idle 旋转）；手机 390×844@3 unit=1.625 被 floor 成 1 → 只占 62% 宽。修：`k = unit >= 2 ? Math.floor(unit) : unit`（大屏整数设备像素比保像素块整齐；其余按视口等比适配）。实测 9 种视口 `fullyIn=true / btnInVp=true / fill=1`（1366×768 缩放 0.6 → 432×768、390×844@3 缩放 0.542 → 390×693、2560×1440@1 缩放 1.125）。防御：`tools/verify-online.mjs` §6 加 1366×768 回归（整页在屏内、`elementFromPoint` 命中 `#packBtn`、点击跳过 → 揭晓卡面在屏内）。 |
| W16 | 内嵌动画页加载失败/极慢（旧 WebView 不支持 importmap、弱网下载 4.27MB）→ 点开包后长时间停在深蓝遮罩 | 原来只有 `ms + 9000` 兜底（iframe 一直在加载、模块不执行时最长 12s+ 空白）。修：`playGachaAnim` 加握手看门狗 `readyTimer = setTimeout(finish, 6000)`（收到 `gacha-ready` 即清除）+ `frame.onerror = finish` → 最多 6s 直接进揭晓页（少一段动画但绝不卡在开包）。实测拦截 `gacha-stage.html` 请求后 6.5s 进入 `v-reveal`，卡面正常、`packN=2`、无报错。 |
| W17 | **「抽卡没有额度」永久卡在待机页**：`S.packs=0` 后点「开启卡包」只弹旧 toast「卡包已用完」无任何补充途径 | 旧流程在点击开包时立即 `packs--` 并落盘，若玩家在揭示页刷新/离开未点「收好卡片」，存档就停在 `packs=0`；旧防死锁「图鉴未满自动补 1 包」只在收好卡片时触发 → 永远补不回来。修：新增**卡包额度**（每 2 分钟可领 5 个；领取后 2:00 倒计时；到期自动回满，旧存档迁移为满额）+ 零卡包时置灰开包按钮/高亮领取按钮/toast 引导；删除旧的自动补 1 包无限兜底（LEARNINGS §2.9）。回归：`verify-online.mjs` §7 用 `addInitScript` 写入 `packs:0` 老存档验证全链路。 |
| W18 | 旧待机 `/抄网开包` 舞台资产不再需要；`TANK_ATLAS` 残留会误导 | 待机改为 Canvas2D 旋转卡包后，`web/assets/pack/atlas.png`、`tank/*`、`net/ripple/box_*` 与 `ui.js` 的 `TANK_ATLAS` 全部移除；`packstage.js` 不再用 `sprites` 参数与 WebGL；旧 `tools/gen_pack_assets.py` 头部标 `[历史/勿用]`。新画布尺寸 `STAGE_W=STAGE_H=240`（与图集帧 1:1），`fitPackCanvas` 按容器算整数 k 显示。 |
| W19 | 线上核验零卡包场景 `shown:false`，随后截图却发现已进入揭晓页 | 线上加载 4.27MB iframe + 软件渲染下轮询握手慢：固定 `sleep(1400)` 后点击跳过会落在 iframe 尚未就绪时被吞掉，动画自动播完超过 15s 等待 → 超时判失败（实际只是晚到）。修：与 §3 同款「轮询 iframe `__gacha.state().phase==='play'` 再点击跳过」，`waitForSelector('#v-reveal.on')` 放宽到 25s。教训：**内嵌 iframe 相关步骤一律轮询状态，不要用固定 sleep 后盲点**。 |
| W20 | 新开包动画（Canvas2D）弹出卡面的位置偏左上、还压住了「获得新鱼」标签 | 动画层混用了两套坐标：美术坐标 360×640 与画布坐标 720×1280（×2，`S=2`）。`drawImage(card, x, y, w, h)` 里 `w/h` 乘了 S，`x/y` 忘了乘 → 卡面落在 (30,78) 而不是 (60,156)。修：位图与所有图元一样统一走 `R()` 的 ×S 规则；卡面 `(CARD_CX-cw/2)*S, (CARD_CY-ch/2)*S`。教训：动画模块只保留一套「美术坐标 → 画布」换算，别在调用点手写混用。 |
| W21 | 弹出卡面的放射光只剩卡边几段零散短金线，不像放射光 | 射线按圆心半径 176..250 画，而卡面矩形 300×412 的半对角 = √(150²+206²)=255 → 射线全部落在卡面矩形内被遮住，仅在水平方向露出小段。修：按每条射线的方向求其与卡面矩形的出口距离 `tEdge = min(hx/|cosθ|, hy/|sinθ|)`，从 `tEdge+5` 起再向外延伸 22/32px → 金束贴着四边向外射出。 |
| W22 | 用 `git rm` 删除 web/ 里的大文件后重新发布，线上旧文件仍返回 200（4.27MB 旧 iframe 还能访问） | **发布工具只覆盖同名文件、不删除服务器上已存在的旧文件**。对策：把待删资源替换成 <1KB 的废弃占位页（`web/gacha-stage.html` 提示 + `location.replace('./')`）再发布，覆盖掉旧内容；审计脚本改为断言该路径内容长度 <1000 而非 404。新增大资源前先想清楚以后怎么下线。 |
| W23 | 点击「开启卡包」后直接 seek 到结尾帧，动画停在原地不 resolve、无法进揭晓页 | `window.__packAnim.seek(t)` 只冻结并渲染一帧；`finish()` 由 `frame()` 里 `t >= TOTAL` 或 `skip()`/点击触发，frozen 时时钟不走 → 验证脚本在 `seek(2.92)` 截图后必须再调 `skip()`（或 `resume()` 等它播完）才会 resolve。 |
| W24 | 抽卡六镜动画结束后，揭晓页的卡片又「浮出」一次（像重复弹出） | `.card` 基础样式自带 `animation: cardIn 0.4s steps(6)`（translateY(30u)+scale(.85)→1），六镜动画落定后 `renderCard()` 重新插入 `.card.card-v15` 又触发一次；同时旧揭示页居中布局使卡面中心 y≈668 与动画落定帧中心 y=568 偏差约 100px → 体感两次弹出。修：`#cardSlot .card.card-v15 { animation: none; }`（图鉴浮卡 `.card.card-float` 的 `cardPop` 不受影响），`#v-reveal` 改 `justify-content:flex-start; padding-top:156px; gap:21px` 让揭示卡面与动画落定帧 `(60,156,600,824)` 重合；核验脚本断言 rect + `animationName==='none'`。 |
| W25 | 本地预演 `verify-online.mjs` 首屏唯一失败：`hit:'loading'`（线上此前偶发也会中） | `boot()` 在 `ldDone()` 的 `setTimeout` 之前就置 `window.__ready=true`，而 `#loading.done`（带 pointer-events:none）要等至少 450ms 才加；验证脚本在 `__ready` 后立刻 `elementFromPoint` 会命中还在淡出的遮罩。修：`waitForFunction(__ready)` 后再等 `#loading.done`（`!l || l.classList.contains('done')`）+ `sleep(120)`；测试「按钮可点」前先确认遮罩已收起。 |
| W26 | 揭示页新按钮的珊瑚底线/竖褶不显示，或变成 9px 小方块平铺 | `#btnNext` 同时是 `.btn`，继承了 `.btn { background-size: 9px 9px }`（原用于点阵噪点）→ 多背景层全部按 9×9px 平铺，`calc(100% - 20px)` 在 9px 瓦片里变负数，珊瑚线消失。修：`#btnNext` 加 `background-size: auto;`。教训：用 ID 覆盖 `.btn` 的多背景时，把 `background-size/position/repeat` 一并重置。 |
| W27 | 点击「开启卡包」后顶部信息栏与导航整块消失，抽卡动画铺满全屏 | `#gachaFx { position:absolute; inset:0; z-index:45 }` 盖住了 `#top`/`#nav`（z-index:5）。修：动画层只覆盖主内容区 `top:122px; bottom:0`（顶栏 65 + 导航 57 = 122），画布 `.gacha-canvas` 用 `top:-122px` 抵消裁切保持 720×1280 坐标；DOM 标签 `.ga-badge` 画布坐标 top:70 会被裁掉 → 改为 wrap 内 `top:2px`（global 124..156，收窄为 32px 字号）；`#v-reveal` 同步 `top:122px; padding-top:34px; z-index:46` 保持卡面仍在 y=156 且不拦顶栏/导航点击；`showView(v!=='reveal')` 用 `openToken` 作废中途切走的开包流程，避免动画结束后抢回揭示页。 |
| W28 | 揭示页背景动效突然消失；改成持续待机后「获得新鱼」标签又出现/闪一下 | 旧 `finish()` 在 TOTAL 立即 cancelAnimationFrame 并清空 `#gachaFx`，揭示页换成静态 CSS 背景 → 动效突然消失。改为 ambient 待机后：① `render()` 末尾仍无条件 `badge.classList.toggle('on', tt >= T.pop - 0.02)`，ambient 时 tt 被夹在 TOTAL → 每帧又把 badge 加回 on；改 `&& live < TOTAL && !ambient`；② rAF 的 `now` 时间戳可能略早于 `skip()` 里 `performance.now() - TOTAL*1000` 的基准 → 首帧 `t` 比 TOTAL 小几毫秒，badge 闪回；ambient 分支用 `t = Math.max(TOTAL, (now - start)/1000)` 钳制。 |
| W29 | 揭示页「重复浮出」修好后，改用透明底让背景动效延续时卡面/按钮被旧背景或画布挡住 | `#gachaFx` z-index 45 高于 `.view`（auto），若不设层级，`#v-reveal` 的 DOM 卡面/按钮会在画布下面看不到；且 `#v-reveal` 原 `padding-top:156` 是相对整屏（inset:0）。修：`#v-reveal { top:122px; padding-top:34px; z-index:46 }`（122+34=156），`.fx-bg` 时背景透明、`::before` 隐藏，`#gachaFx.ambient { pointer-events:none }` 让点击穿透到按钮/导航；验证脚本断言 rect 仍为 `[60,156,600,824]`。 |
| W30 | 36px 放大标题贴边/被名牌 clip-path 裁掉；验证脚本 `topVisible` 误报 false | ① 36px Zpix「水族箱盲盒」实测宽 195px（字距 0）/205px（字距 2），224 宽名牌内宽仅 220 → 文字溢出被裁；改名牌 236×50、字距 0、分隔线 x 314→319、信息盒宽度压为 100/124/96 腾出空间（titleRect `[100,23,195,36]` 完整落在 plateRect `[78,16,236,50]` 内）；② 360×640@2 下 `getBoundingClientRect()` 返回 CSS px（设计 px × 0.5），`tb.height > 100` 永远 false → 用 `Math.round(tb.height / sc) > 100`。 |
| W31 | 1080P 手机上文字发糊、各界面颗粒大小不一（桌面更糊） | 旧 `#scaler` 720×1280 + `fit()` 分数倍（`k=1.5`/`0.6`），设计的 `--u: 3px`、9–15px 小字、`rotate(45deg)` 菱形、奇数宽居中、`36px` 标题（1.5× 字模）全落半像素。→ 全站改 360×640 逻辑画布 + 整数倍 `fit()`；文字只用 12/24px、去合成粗体/斜体、菱形用 clip-path、居中改整数；各画布 1:1（`S=1`、卡 300×412、缩略 68×92、缸 360×640）。自查：`tools/shot_unify.mjs` 看 rect 是否全为整数 + 3×3 分块同色率。 |
| W32 | 水族箱画面缩在屏幕中间且被压扁 | `fitTankCanvas()` 用 `getBoundingClientRect()`（含 scaler transform）算 CSS 宽高，且按旧 320×480 基准 → 360 宽屏上得到约 352×528。→ 画布固定 360×640（`ui.js`/`tank2d.js`），不再读 rect；`verify-online.mjs` 断言 `cvBuf [360,640]` 且 rect `[0,0,360,640]`。 |
| W33 | 竖屏高手机（20:9 等）上下出现大黑边，未占满屏幕 | 旧画布固定 360×640，按 min(宽比,高比) 取 k 后只能等比留黑边。→ 逻辑宽度固定 360，逻辑高 `H=floor(vh_dev/k)` 随视口伸展；`fit()` 整设备像素 translate+scale；`ui.js computeLayout()` 写 `--cardTop` / `#packWrap margin-top`；`packanim` 接收 `{H,packTop,cardTop}`；`tank2d.resize(H)` 并以底图上下边缘行 1:1 平铺延展。 |
| W34 | `ReferenceError: Cannot access 'ORB' before initialization`（开包动画启动即失败） | `packanim.js` 所有绘制 helper 都写在 `playPackSequence` 函数体内，`const ORB` 声明在函数中后部，却在开头赋值 `ORB.cy` → TDZ。→ 把 `ORB` 提到模块级（同其他布局变量），播放时只改属性。 |
| W35 | 隐藏原生滚动条后 `#tankBar` 仍有细滚动条 | 其规则里旧 `scrollbar-width: thin` 优先级覆盖全局 `* { scrollbar-width: none }`。→ 删掉局部 thin；补 wheel 横滚 + 指针拖拽。 |
| W36 | 为「上下占满屏幕」把逻辑高度改成自适应（360×800），画面比例被改坏（9:16 → 9:20），布局纵向变形 | 像素游戏的整数倍缩放必须**保持设计宽高比**：逻辑画布固定 360×640，只放大不拉伸；除不尽的空余区域用暗色叠底的水族箱背景层（`#backdrop`：tank_bg.png cover + brightness/saturate + 深蓝遮罩）填充，而不是改逻辑尺寸。→ 见 `LEARNINGS.md` §2.16、提交 `4af77e9`。 |
| W37 | 自定义滚动条一直不显示（`.off` 常驻，rect 全 0） | `measure()` 先读 `bar.clientHeight` 再移除 `.off`，隐藏态 `display:none` 下恒为 0 直接 return → 永远回不来。→ 测量前先 `bar.classList.remove('off')`，量完不满足再 add。 |
| W38 | 删掉图鉴 HTML 名称/拉丁名后，卡片下方仍显示鱼名 | 缩略卡 PNG 本身由 `docs/card-faces/cards.js drawThumb` 烘焙了 `drawText(card.short||card.name)` 名牌文字。→ 改 `drawThumb` 名牌只画菱形饰并 `node tools/export_web_cards.mjs` 重导 24 张 thumb（只改 cards.js 不够，web/assets/thumbs 必须重导）。 |
| W39 | 本地截图 `shots/r8-pack.png` 卡包页发灰、带一层半透明遮罩 | 只 `sleep(700)` 时 `#loading`（450ms 淡出）尚未加 `.done`，遮罩还在画面上。→ 截图前等 `#loading.done`（或 `sleep(1300)`）再截。 |
| W40 | 第九轮改版后 `verify-online.mjs` 首跑唯一失败：`sbox: 2`（断言期望 3） | 顶栏第三信息盒 `s-lv` 被经验条 `#xpBox` 取代，旧断言仍按「三信息盒」硬编码。→ 断言改为 2 个信息盒（卡包/图鉴）+ `#xpBox` 独立断言。教训：调整顶栏结构后同步核对 sbox 计数与 audit 标记。 |
| W41 | 升级瞬间 Lv 铭牌 / 经验条出现橄榄灰中间色（实测 rgb(89,108,103)），粒子每格位移带 0.25px 小数 | `steps(3)` 只离散时间、颜色仍在首尾关键帧间线性插值（蓝 #164a78 → 金 #dfb045 中段发浑）；粒子 `steps(8)` 而 `--dx/--dy` 非 8 的倍数 → 小数位移。修：配色闪改用 `step-end`（蓝↔金两态硬切）；粒子位移取 8 的倍数配合 `steps(8)`，每格整数像素。 |
| W42 | 补丁脚本在 CSS 段抛 `ValueError: unsupported format character ')' (0x29)`，且 index.html 已被改写一半需 `git checkout` 重来 | 把含大量 CSS `%`（`100%` / `50%`）的模板字符串用 Python `%` 格式化，未转义的单个 `%` 触发解析错误。→ 模板改用 `__CUT6__` 之类占位符 + `.replace()`，不对含 `%` 的 CSS 文本做 `%` 格式化；并尽量先把所有片段渲染好再统一落盘。 |
| W43 | CSS 文件里明明有 `#hint { ... }` 规则，浏览器却不生效（computed backgroundColor 透明、CSSOM 里查不到该选择器） | 前几轮遗留的 `@keyframes pbPulse { ... } 50% { transform: translateY(-2px); } }` 多出一段：解析器把 `50% {...}` 当无效规则丢弃后，紧跟的孤立 `}` 又吞掉了下一条 `#hint` 规则。→ 删除残留片段；教训：规则「写了没生效」先去 CSSOM 查 `rules.findIndex(r => r.selectorText === ...)`，能区分「选择器/优先级问题」与「被解析器吞掉」。 |
| W44 | 给 `#hint` 加玻璃底(padding 2px 6px)后，整个抽卡页底部流式布局上移 4px（packWrap 145→143、quota 464→460、packBtn 506→502） | hint 是 #v-pack 纵向 flex 的普通流成员，高度 +4 会挤压 `#stage:flex-1`。→ `#hint` 改为固定 `height: 14px` + 仅横向 padding + 1px 边框（12+2=14，与原高度一致），流式布局不动；验证里对 packWrap/quota/packBtn 的整数坐标断言全部保持。 |
| W45 | 改完 CSS 后 `#qBtn` 计算样式变成透明底、无 clip-path，且文件末尾规则疑似未生效（CSSOM 规则数停在 `.q-l`，后面的 `.q-btn`/stc/gachaFx/reduced-motion 全丢） | 用 `slice_between(start, end, new + end)` 时把 end 标记又拼进了 new，结果产出 `.q-l {.q-l {`、`.q-btn span {.q-btn span {` 这类重复左花括号，解析器从那里开始吞掉后续所有规则。→ 修正重复开头；教训：改完 CSS 用 `[...document.styleSheets[0].cssRules]` 看规则总数与末尾规则（应包含 `@media (prefers-reduced-motion)`），比肉眼读文件可靠。 |
| W46 | 补丁脚本再次因 `%` 格式化报 `TypeError: not enough arguments for format string`（把含 `%xx` 的 SVG data URI 拼进带 `100%` 的 CSS 模板） | 即使已有 W42 的教训，新脚本又用了 `% URI` 写法（data URI 经 quote 含大量 `%`，模板里还有 `100%`）。→ 一律 `__URI_X__` 占位符 + `.replace()` 注入；另：补丁脚本要么先渲染完所有片段再落盘，避免半途失败留下半改文件需 `git checkout` 重来。 |
| W47 | 黑白魟（盘径 40cm → 20cm 等效 → 80px 显示长度）参考图为俯视竖图 30×48，按 80px 宽会算出高 128px，塞不进 84×52 精灵画布 | 竖构图鱼在横向游动精灵里按「宽 = 显示长度」放不下：先看长宽比，把参考图旋转 90° 横向绘制（尾朝右、头朝左，与其它鱼原生朝左一致）得 80×49；同时把精灵 max 高从 48 放宽到 51（红魔鬼 80×51 贴边）。教训：等显示体长方案要同时约束「长 = 目标像素、长宽比自然、短边 ≤ 画布高」，不满足时优先旋转参考图/放宽内边距，别偷偷改显示长度。 |

| W48 | 删掉落定停顿后，验证脚本 `seek(2.92)`（旧 TOTAL 3.54 时是 hold 帧）会把时间夹到新 TOTAL=2.82，下一帧 `frame()` 见 `t>=TOTAL` 自动 `enterAmbient()` → 揭示页提前出现、动画层 `.ga-badge` 消失、`startXpSample` 在经验条已涨了若干格后才开始，主流程断言错位 | `seek()` 是「冻结时间轴渲染确定帧」的调试接口，不应触发真实播放结束的交棒。→ `frame()` 改为 `if (!frozen && t >= TOTAL) enterAmbient();`（真实播放 frozen=false 行为不变）；落定帧截图用 `seek(2.82)` 可稳定冻结在持卡+光效+标签画面。 |
| W49 | 线上验证偶发两条经验条断言失败：升级场景缺 `0px` 或起始 `252px`（采样器 16ms 轮询漏掉仅 24ms 的状态）；同时段 ambient 每 33ms 重绘明显变卡 | ① 新增的 UR/SSR 环绕光效里 `ellipseFill` 贴身辉光每帧 ~430 次 fillRect + 光点偏多，软件渲染下主线程出现 >24ms 卡顿；② `startXpSample` 放在 `waitForSelector('#v-reveal.on')`/新增 handoff evaluate 之后才启动，而 `renderCard()` 同帧已开始经验条动画（首 tick 24ms），容易被晚采。→ ① 贴身辉光改 4 条矩形光带、halo 点 `64+halo*10`、冲击环 `96+i*14`；② 三处流程都把 `startXpSample` 提前到 `skip()` 之前就绪；翻级归零断言容忍 `≤10px` 的零位采样（仍要求 280px 后出现 ≤10px 且随后继续增长）。复跑两次线上均 `ok:true`。 |
| W50 | 把按钮切角的 1px 细阶梯升级为 2px 台阶时，右/左下角公式写错导致边角出现外凸缺口（computed clipPath 里出现 `calc(100% - 2px) calc(100% - 2px), 100% calc(100% - 2px), 100% 100%` 之类错误连线） | 2px 台阶的角点必须「沿边先走 2px 再做垂直 2px」：右下角第 k 级横段终点 x = W-(k+1)*step（不是 W-(ch-(k+1)*step)，后者在 k=n-1 时算出 100% 造成跳到最右缘），左下角同理用 y = H-(k+1)*step；每个角循环 n=ch/step 次，且相邻重复点/首尾重复点要清理。→ 用生成器统一产出 9 处 clip-path（pack deep/mid/hi/field/ico、btnNext deep/mid/hi/field），改完在浏览器读 computed clipPath 前缀 + 放大截图核对四角对称。 |
| W53 | 本地验证主流程偶发「获得新鱼」标签 `.ga-badge` on=false 且揭示页经验条动画采样只剩终态（`sawAnim:false`），但直接 seek/skip 独立冒烟正常 | 主流程在捕获到 dip 相位后 `page.screenshot('online-anim.png')` 在软件渲染下耗时可能 >2s，期间动画自然播过 3.06s 并交棒进入 ambient/揭示页，后续 `seek(2.92)` 时 `ambient=true` 使徽章被隐藏、`skip()` 变空操作、XP 动画已结束。→ 截图前先 `seek(animState.t)` 冻结时间轴（`skip()` 仍可正常交棒）；自然播放时序交给高屏专项验证。 |
| W54 | 新水族箱鱼卡断言连续三处误报：`barCnt` 在 boot 为空串、`.fishchip` 首个就是选中态导致 `nmBg` 读到珊瑚色、`rimShadow` 正则 `/inset 0px 2px 0px/` 不匹配 | ① `#tankBar` 进入水族箱视图前不渲染 → 计数颜色改到 tank 段断言；② 测试机存档 4 种鱼全在缸 → 用 `.fishchip:not(.on)` 取名牌色、无未选中卡时退回读 `--fc-plate` 变量；③ 计算样式 `box-shadow` 把 `inset` 放末尾（`rgb(...) 0px 2px 0px 0px inset`）→ 正则改 `/0px 2px 0px 0px inset/`。另 `window.__packStage` 偶发未就绪时 `.debug()` 直接抛错中断全流程 → 改 `window.__packStage ? … : null` 并加 `s1 && s2` 断言。 |
| W51 | 用 Python `open(p,'w',encoding='utf-8').write(s)` 改 `tools/*.mjs` 后，`git diff --stat` 显示整个文件被重写（verify 2400 行、audit 371 行），行尾全部变成 CRLF | Windows 文本模式写文件把 `\n` 翻成 `\r\n`，而 `tools/*.mjs` 是 LF。→ 立即二进制 `b.replace(b'\r\n', b'\n')` 还原（diff 降回 106/37 行）；以后改 LF 文件用 `open(p,'w',newline='')` 或 `open(p,'wb')`。 |
| W52 | 高屏 360×800@3 的边框取样全 0 / `null`（`top:[0,0,0,0]`、`inside:[null,…]`），desktop 取样正常 | `#frameCanvas` 是设备像素（DSF3 → 1080×2400），`getBoundingClientRect` 是 CSS px：先把偏移乘了 k=3，`px()` 又按 `canvas.width/rect.width` 乘一次 → 坐标越界。→ 取样坐标一律用 CSS px（设 1 逻辑 px = 1 CSS px），只让 `px()` 内部乘缩放；贴边负坐标改用内侧点 `edge: px(left+40, top-11)`。 |
| W55 | 本地验证 `pkupGone` 失败（`pkupGone:false`），动画本身正常 | 领取后采样点（click + 140ms + evaluate + 360ms ≈ 500ms）早于 `packGainFx` 950ms 的清理定时器 → 清理断言移到到期刷新场景 `qr.pkupGone`（距清理已 >0.95s），`qc` 只留 `subGone`。 |
| W56 | 改 `tools/audit-online.mjs` 后 `node --check` 报 `SyntaxError: Unexpected token '}'`；修完又报线上 `index.btn` 失败 | ① 补丁把 `tank:` 行尾 `},` 截成 `}, motion: … },` → 改为 `display()'), motion: … },`；② `index.btn` 旧逻辑仍断言 `index.text.includes('id="packBtnSub"')`，与「删掉副文案」相反 → 改 `!includes('packBtnSub') && !includes('消耗 1 个')`。另 `ui.btnSub` 首次补丁断言行写错导致整组替换未落盘 → 修断言后重跑。 |
| W57 | 点击「开启卡包」后鱼缸与捞网闪断消失（等卡面加载后动画才出现），且动画首帧与待机姿态不一致 | 旧流程先隐藏待机画布再 `await loadCard` 后才创建动画画布（空 1 帧→慢网 22 帧）；动画首帧的光照/网姿态与待机公式不同（12831/28296 像素差）→ 待机暴露 `snapshot()`；动画先同步画首帧（同一 `pose` 续接、`T0` 初相位、`settle` 收敛）再经 `onFirstFrame` 隐藏待机画布，卡面改为异步不阻塞首帧；`initUI` 空闲预热全部卡面。验证用捕获阶段点击快照 + `MutationObserver` 断言 `playing` 出现时动画画布已存在且 `diff===0`，另加 350ms 卡面延迟慢网场景。 |
---

## E-PROC 工具与流程

| # | 症状 / 关键词 | 根因 → 修复 / 防御 |
|---|---|---|
| T1 | `round.mjs` 后台运行无输出 / 被 SIGTERM | 软件渲染单次 round 约 3.3 分钟；后台被终止 → **前台运行 + 长超时**（≥300s）。 |
| T2 | `--handover` 拒绝：`main.js changed after round 2` | handover 要求最近一轮 round 之后代码未改；改完必须先补跑 round 再 handover。 |
| T3 | 用户成了唯一 QA、反复返工 | 用「看起来差不多」验收。**必须脚本截图 + 读图**：卡面 `node tools/shot_cards.mjs`（期望 `[]`）；web `node verify.mjs` / `node verify_pack.mjs`；ui-tank `round.mjs` + `--strict`；文字看 1× 与放大 proof。 |
| T4 | 页面整段脚本不执行 | 改 CSS 用 `str.replace` 全局替换，把 CSS 塞进 `<script>` → 一律精确 Edit，改完跑验证。 |
| T5 | 画面永远像贴纸 | 参考图当素材搬运（量化照片、AI 图降采样、直接当底图、描图、flood-fill 抠贴图）五条路线全违反 pixelcore 法则 2 → **参考只量尺寸比例，图元重建 + 计算光**。详见 `docs/pipeline-audit.md`。 |
| T6 | 每轮都在重定「画布/配色/风格」 | 没写规格就动手。每屏先写 `DECISIONS.md`（帧 / 平面 / 形状 / 材质 / 光 / 调色板 / BANNED / QA / regions），改实现同步改规格。 |
| T7 | 同一问题修 3 次不收敛 | 停下 → 说明现象、已尝试方案与卡点，请求确认；不做反复小补丁。 |
| T8 | 预览/测试环境路径不一致 | 统一：Playwright 从 `G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core` 取；`verify.mjs` 本地静态服 `127.0.0.1:8899`；`verify_pack.mjs` 用 `file://`；`ui-tank` round 需 `CHROME` + `PX_PORT` + `PX_GPU=swiftshader`。 |
