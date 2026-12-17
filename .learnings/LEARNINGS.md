# 经验与设计铁律 LEARNINGS

> 更新：2026-12-15　这层写「稳定的结论与偏好」，技术报错看 `ERRORS.md`，现状/命令看 `STATE_TRACKING.md`。
> 覆盖：2026-12-09 ~ 12-15 多轮对话与日志（详见 `.workbuddy/memory/`）。

---

## 1. 与用户协作

- **语言与风格**：简体中文；结论先行、结构化、短句；多步指令严格按顺序逐条完成并逐条汇报结果；不写冗长分析，不催促、不否定、不说教（用户为 ADHD，重启动门槛，适合「先做 1 个微动作 → 立即验证 → 再下一步」）。
- **用户按截图逐条验收**：交付前必须自己先看 1× 与放大图——中文字逐字、对齐、装饰是否压字/出界、稀有度是否递进清晰、四张稀有度是否放一起对比。
- **「回退」语义**：用户说回退上一版本 = 完整恢复到被认可的版本，再在其上按新要求润色；**不要夹带未获批准的新元素**（v9 回退 v7 即此例）。
- **「保留」语义**：用户点名保留的装饰（装饰边框、菱形、装饰线条、按钮/徽章类装饰）禁止以「简化」为由删掉；要去掉某类元素必须先确认或给出等价替换。
- **情绪信号**：连续感叹号 = 明显不满 → 先承认问题并回退到可控状态，再列改动；「不错」后可继续精修，但不要一次改太多维度。
- **不猜**：不确定先查证（L1 查项目细节 / L2 查来源 / L3 直说需要研究）；能力缺口主动说明并给选项。
- **每次交付必带**：改了什么文件、怎么验证（命令 + 实际输出，例如 `[]`）、已知遗留与下一步建议。

---

## 2. 视觉与设计铁律（卡面 v15 当前有效 · 2026-12-15：v9 厚框 + 四角菱钉无藤蔓；无波纹/水纹；24 鱼 6 页分页）

### 2.1 画布与像素网格

- **内部画布 = 360×640 像素方格网格**（360 列 × 640 行，一格 = 1 美术像素；2026-12-15 确认）。这是项目排列像素方格的网格尺寸，不是物理分辨率：720×1280 只是 2× 输出尺寸，`ui-tank` 的 720×1280 + unit 2 等价于同一 360×640 网格。
- **1 画布像素 = 1 美术像素**；`imageSmoothingEnabled=false`；页面只做整数倍最近邻放大（`fit()` 取 `min(floor(innerW/360), floor(innerH/640))`）。
- 所有坐标、线宽、圆角都用整数像素图元拼：`rrect / ringPx / rimPaint / poly / ellipse / cdia / diam`；圆角用阶梯拟合，菱形用 2px 方格阶梯（不再使用正弦波浪线、藤蔓卷须）。
- 可选图标/文字全部落在同一像素网格上：菱形台阶 = 2px 方格；插值/缩放只允许整数倍。

### 2.2 配色体系（按稀有度分色，降饱和 25–35%，「彩而不艳」）

| 项目 | 取值 | 说明 |
|---|---|---|
| 稀有度色 `RARITY` | R `#4a8fb8` / SR `#8fa3b5` / SSR `#d9a43a` / UR `#e0607a` | 与 `web/data.js` 一致；**稀有度标签字描边色必须等于它** |
| 稀有度牌填充 `BADGE_FILL` | R `#3f98e0` / SR `#8fb2e6` / SSR `#f4b62c`（各带 hi/lo 亮暗带） | R/SR/SSR 要「再突出一些」；UR 不用此表 |
| UR 镭射 | 斜向 6 色带 `#ff7ab8 #ffb066 #ffe66e #8fe08e #6fd2f8 #b08cff` + 白斜高光 | 填充与 UR 外框彩虹镶边均用 `RAINBOW` 系 |
| 主题 `THEMES` | R 蓝 / SR 银紫 / SSR 金 / UR 玫粉 四套 | 每套含 out/rim*/line/body*/mark/sky[4]/rays[4]/dust/plate*/panel*/head*/box*/text*（v10–v12 加的 hud1-3 字段已随回退移除） |
| SSR 画窗背景 | **金色系** `sky ['#f5dd96','#e9c264','#d5a53c','#be8d2a']`、rays `['#fff3c6','#fbe6a2','#f3d684','#e8c66e']`、dust `#fff7dc` | 与金色稀有度统一（曾为绿底，被要求改） |
| 鱼剪影 `SIL` | R `#0d2b55` / SR `#2e3352` / SSR `#46320a` / UR `#40153a`，alpha 0.62 | 与稀有度同色系、非纯黑；在鱼下层向右下偏移 |
| 宝石切面 `GEMS` | 四套 line/hi/mid/lo/deep | 画窗左上宝石徽章用 |
| 页面背景 `PAGE` | `#1b4b80 → #0f2d52` 四阶 + 金卷草角饰 + 星点 | 不含气泡环等（v8 气泡已删） |

### 2.3 标签与版式（大卡 300×412 @(30,18)）

- **名称标签（名牌）**：翼耳 + 高亮线 + 四角小方格菱形 + 左侧稀有度色条；鱼种名 **24px（12px ×2）白字 + 深色描边 + 右下投影**（`shadowOff [2,3]`）；鱼名正下方为**拉丁全名斜体**（无标签盒）；名称右侧**右对齐体长** + 双箭头长度符号（无标签盒）；字体只有 12px 与整数倍。
- **鱼类信息标签**：切角盒（右上 7px 切角 + 斜边饰线），上排三盒 **水温 / 寿命 / 水层**（label 12px `textDim`，value 12px `text`）；下排整宽盒 **原产地**（最多两行）。**不再出现**阵营签、底部稀有度签、单独拉丁名/体长标签盒。
- **稀有度标签**：只在右上角，骑在画窗右上框角；缎带牌（大卡 h28 / 缩略 h18）+ 左右 **2px 方格菱形钉（白芯）**；白字 + 稀有度色描边 + 稀有色系暗影；UR 镭射填充。
- **缩略卡 68×92**（@y=460）：只显示 鱼图 / 稀有度牌 / 鱼种名；选中态加亮环 + 三角标，其余压 22% 暗幕。共 24 张分 **6 页 × 4 张**（`PAGES`：R 占页 0–1、SR 占页 2–3、SSR 页 4、UR 页 5；`thumbXs(pg)` 按张数自动居中，4 张页 x=`[26,106,186,266]`）。分页条：`PAGER_Y=560` 左右箭头（20×20，禁用变暗）+ R/SR/SSR/UR 页签（`PAGE_GROUPS` 映射稀有度→页；当前稀有度用 `RARITY` 色填充高亮；重复点击同稀有度页签在其多页间循环）+ `DOTS_Y=584` 6 个页码点（当前页用该页稀有度色）；提示语 y=597。交互：点缩略卡 / 点箭头 / 点页签 / 点页码点 / ←→ 逐张切换（自动翻页）/ 数字键 1–4 跳到稀有度首页。5 字鱼名在缩略卡用 `card.short`（巧克力娃娃 → 巧克力）；缩略名牌上限 4 汉字（51px）。
- 样式顺序：外框 → 底板 → 角饰与边钉 → 画窗（天空→光柱→尘→星芒→宝石/圆徽光针→鱼剪影→鱼→标尺→稀有度牌）→ 面板（名牌→上分隔线→信息盒→下分隔线）。

### 2.4 装饰母题（v15：菱形 + 四角菱钉（无藤蔓） + 直线分隔；v8 / v10–v14 局部路线被否）

> 2026-12-15 时间线：① v10（1px HUD 细线）、v11（粗像素 HUD）、v12（单圈粗描边）三轮边框改造被否，整体回退到 v9（`a702369`）；② v13 删去内部波浪线（分隔线改 1px 直线 + 菱形组、画窗底部水纹删除），四角换 HUD 几何角饰；③ v14「边框四角还是太丑了，回退到之前的四角纹样」→ 四角恢复 v9 的 2px 方格菱形角钉 + 像素藤蔓卷须；④ **v15「去除藤蔓线」→ 删除 `vineStem/vineCurl`，四角只保留分层 2px 方格菱形角钉（r5 主钉 + 2 颗 r2 副钉），其余不变**。**不要再加回 HUD 几何角饰、藤蔓卷须、正弦波浪线、画窗水纹。**

| 母题 | 实现 | 位置 |
|---|---|---|
| **菱形** | `cdia(cx,cy,R,cell=2)` 2px 方格菱形；`dstud` 分层 out→plateStud→mark→plateStud→白芯；`diam(cx,cy,r,c)` 1px 阶梯菱形（小尺寸徽章/缩略卡用） | **四角主钉 `dstud` r5** @(16,16)、四角副钉 `dstud` r2 @(60,8)/(8,60)、四边中点 r4（150,9 / 150,403 / 9,206 / 291,206）、分隔线中央 r3（上）/r2（下）+ 伴随/端点钉、名牌四角小菱形、稀有度牌左右钉、画窗左上宝石徽章 `drawGem` |
| **分隔饰线** | `ornLine(yc,th,r)`：1px 细直线 `mixHex(th.mark,th.panel,0.3)`（x 43..124 / 176..257）+ 菱形组 | y=265（r3，伴随钉 fx=16）/ y=386（r2，伴随钉 fx=15）；端点钉 (37,yc)/(263,yc)，中央钉 150 |

- **外框**：`rrect(out)` → `rimPaint` 9px 高光边（UR 内 6px 起彩虹）→ `rring` 3px 内暗线 → `rrect(body)` 斜向受光 + 斜纹 → `rring` 1px 亮饰线 → 四角 `cardCorner`（仅 3 颗菱形钉）→ 四边中点菱形钉 r4。
- **画窗**：`rrect` 轮廓 + `rimPaint` 4px 浮雕边 + 内暗线；4 阶天空 + 斜射光柱 + 浮尘 + 4 处星芒（**无水纹**）+ 左上宝石徽章 + 左下圆徽 `drawCoin`（外圈 8 枚放射光针）+ 标尺条 40 刻度 + 右上稀有度牌（骑窗角）。
- **面板**：`out` 2px 外框 + `panel` 底 + 顶部/底部 1px 高光暗线 + 翼耳名牌 + 两条 1px 直线分隔（`ornLine` 直线 + 菱形组）+ 四角小菱形名牌。
- **页面**：`PAGE` 四阶背景 + 底部两角金卷草 `cornerFlourish` + 16 颗四尖星 + 缩略卡分页条（左右箭头 + R/SR/SSR/UR 页签 + 6 个页码点）。
- **不要再用**（v8 被否）：叶片、圆珠铆钉边框、扇贝、燕尾缎带、卷纹环耳、气泡、页面气泡环。
- **不要再用**（v10–v12 被否）：HUD 细线/粗像素线框边框（角卡扣、电路走线、刻度灯条、单圈粗描边等一切替换原外框的方案）；用户评价「太丑，缺少像素画质感」「越改越差」。边框改造应先确认再动手，不要用扁平 HUD 风格替换厚重像素卡框。
- **不要再用**（v13 被否）：HUD 几何角饰（方形节点芯片 / 45° 阶梯方点 / 1px 菱形环饰 / 双灯方点）、`cBox`。
- **不要再加回**（v13 删、v15 明确删）：`vineStem/vineCurl` 藤蔓卷须（v14 恢复后 v15 又被要求去除——四角只留菱形钉）、`waveLine` 正弦波纹（分隔线）、画窗底部两条水纹。

### 2.5 鱼图资产（两套，不可混用）

| 用途 | 路径 | 规格 | 生成 |
|---|---|---|---|
| 卡面设计稿 | `docs/card-faces/fish/big_<id>.png`、`thumb_<id>.png` | 24 种；big 宽 76–196（高 ≤136 画窗），thumb 宽 20–46（高 ≤34 画窗）；高身/竖图按高控宽（神仙鱼 big 118×125 / thumb 30×32、黑白魟 76×123 / 20×32、七彩神仙 132×122 / 30×28） | `tools/pixelate_fish_cards.py`（从 `assets/ref/<id>.s.png` 实拍图转绘，`FISH` 表 24 条） |
| 游戏主站 | `web/fish/<id>.png` + `sizes.json` | 统一 **84×52**，1 精灵像素 = 1 画布像素，FISH_SPEC v1（**24 种**，2026-12-15 与卡面 24 种对齐） | `tools/unify_fish_spec.py` |
| 主站卡面图 | `web/assets/cards/<id>.png`（300×412）、`web/assets/thumbs/<id>.png`（68×92） | 直接导出 v15 设计稿像素卡（24+24 张；卡面 2× 显示为 600×824 / 136×184） | `node tools/export_web_cards.mjs`（读 `docs/card-faces/index.html` 的 `__debug.select(i)` 后 2D canvas 裁切导出） |

- 参考素材抓取：`python tools/fetch_peekfish_refs.py <slug> ...` → `assets/ref/<slug>.webp`（peekfish 原图 960×640 RGBA）+ `<slug>.s.png`（alpha 裁边后缩到宽 256）；同时打印标题与 成体体长 / 适宜水温 / 寿命 / 原生分布 供建卡。sitemap：`https://peekfish.com/wp-sitemap-fish-zh-hans-1.xml`（728 条 /fish/ URL）。
- 转绘流程：LANCZOS 降采样 → alpha 二值化（保留 ≥96，半透明像素吸附近实心色）→ MEDIANCUT（大 32 色 / 缩略 20 色）→ 大图 UnsharpMask。
- 卡面 `CARDS`（24 条）：**R** 红绿灯・斑马鱼・孔雀鱼・熊猫鼠・白云金丝・三角灯・柠檬灯・月光鱼；**SR** 暹罗斗鱼・宝莲灯・巧克力娃娃・金鱼・珍珠马甲・丽丽鱼・荷兰凤凰・三间鼠；**SSR** 红魔鬼・地图鱼・斑马异型・神仙鱼；**UR** 亚洲龙鱼・七彩神仙・黑白魟・红尾鲶。其中主站 10 种全部上卡，其余 14 种为卡面扩充（`assets/ref/` 已抓齐）。字段内联自 `web/data.js` 与 peekfish 字段，改鱼名/数值需同步；`collectChars()` 自动收集全部字符，`layoutWarnings()` 自动检查文字越界（拉丁名上限放宽到 266px 以容纳 `Phractocephalus hemioliopterus`）。

### 2.6 抽卡动画（`docs/gacha-anim/`，pixelcore 引擎 · 2026-12-15）

- **目标**：用像素引擎 pixelcore（`web/engine/pixelcore.js` 的 `createApp` 固定 1/60 循环 + `UiBatch` 整数像素绘制 + 自有 Zpix 1-bit 字体）试作「拆开卡包」的抽卡动画，给 **2 种可切换方案**，**不同稀有度动效强度不同**。
- **方案 A「爆裂撕包」**：卡包蓄力抖动（封口亮缝渐亮）→ 撕口光核 + 卡包左右两半飞出淡出 → 爆闪震屏 + 竖直光柱 + 旋转星芒 + 冲击环 → 卡面从光柱中心向上扫光显现（clip 揭示 + 26px 上升）→ 落定停留，结果文字 + 等级菱形。
- **方案 B「星环翻牌」**：卡包向心收缩（中心裁切 + 汇聚粒子 + 收缩环）→ 光环外扩 + 旋转星芒 + 卡背从中心横向/纵向展开 → 横向翻牌（背面压缩到中线 → 正面从中线展开，折缝高光）→ 落定微回弹 + 轨道星点 + 结果文字。
- **稀有度强度参数**（`RAR_META`，同时驱动两方案）：`lv 1..4`、`durA/durB`（1.15/1.25 → 1.95/2.15s）、`rays 5/8/12/16`、`sparks 7/13/22/36`、`rings 1/1/2/3`、`flash 0.25/0.45/0.70/0.90`、`shake 1/2/3/4px`、`orbit 0/2/4/6`（方案 B 轨道星点）、`confetti 0/0/0/22`（UR 彩纸雨）、SSR/UR 追加二次闪与旋转星芒（UR 为彩虹色）。R 只有局部环闪，不铺满屏闪白。
- **画面组成**：背景深水四阶 + 舞台背光椭圆 + 缓动斜向光柱 + 上浮微粒；卡包 104×136（金框+海蓝竖褶面+圆盘鱼徽+金珠+底部金标）；卡面 300×412 与 v15 卡面同版式（`THEMES` 同一套降饱和配色 + 四角菱钉 + 画窗 + 4 色鱼图 + 名牌/信息盒/原产地/稀有度牌），鱼图由 `tools/build_gacha_data.py` 从 `docs/card-faces/fish/big_*.png` 重定量为 4 色 + 4 张 base64 位图遮罩（`fishdata.js`），用 `ui.bitmap` 逐色叠绘（单帧 ~数百 rect + 4 次 bitmap）。
- **交互**：顶部 A/B 方案按钮、底部 R/SR/SSR/UR 稀有度按钮、重新开包按钮（每次换该稀有度下一张鱼）、点卡包开包；键盘 空格=重播、1–4 切稀有度、A/B 切方案；每档显示强度说明 `动效强度 Lv.n · …`。
- **调试/验证接口**：`window.__gacha`（`play(fx,rar,next)` / `seek(t)` / `set(fx,rar)` / `idle()` / `state()` / `cards`）；`seek(t)` 置 `frozen` 且所有动效只由 `t/hold` 驱动 → 配合 `__px.pause(true)` + `__px.step(1)` 可确定性逐帧截图。`tools/shot_gacha.mjs` 自动做命中测试 + 2 方案 × 4 稀有度 × 8 关键帧 + 2 条 UR GIF 帧 → `tools/build_gacha_preview.py` 合成 `shots/gacha-{A,B}-sheet.png`、`gacha-{A,B}-UR.gif`、`gacha-hero-{A,B}.png`、`gacha-idle.png`。
- **单文件交付**：`node C:/Users/jianpeiyan/.workbuddy/skills/pixelcore/scripts/build-single.mjs docs/gacha-anim/index.html --out docs/gacha-anim/dist/gacha-anim.html`（内联引擎 + fishdata + zpix base64，双击/file:// 可开；**实际是 importmap + `data:text/javascript;base64` 模块**，在文本里 grep 标记前要先 base64 解码）。

### 2.7 主站接入（`web/` · 2026-12-15：v15 卡面 + 24 种鱼 + 方案 A 爆裂开包）

- **范围**：用户选定**方案 A 爆裂开包**并「将本地更新内容并入公开链接」→ 主站 `web/` 全面换装：卡面结果/图鉴浮卡用 v15 大卡 PNG（`assets/cards`）、图鉴 24 格用 v15 缩略卡（`assets/thumbs`，3 列网格）、`data.js` 鱼种 10 → **24 种**（与卡面 24 条一一对应：R8/SR8/SSR4/UR4；补全 14 种玩法字段与 `web/fish/*.png` 84×52 精灵）。
- **爆裂开包内嵌协议**（父页 `web/index.html` + `ui.js` 的 `playGachaAnim(f)` ↔ 子页 `web/gacha-stage.html` = `docs/gacha-anim/dist/gacha-anim.html` 副本）：
  - 子页 `?embed=1`：隐藏全部按钮/提示/键盘/画布点击，只保留动画本身；`pointerdown` 直接跳过。
  - 父页动态创建 `<iframe class="gacha-frame" src="gacha-stage.html?embed=1&k=N">` 放进 `#gachaFx`；子页 `app.start()` 后 `postMessage({type:'gacha-ready'})` → 父页回 `{type:'gacha-play', fx:'A', rar, fish: id}`（`rar` 取 `RARITY[f.rarity].tag`，并按 `fish` 定位到 `CARDS` 中对应卡与稀有度）→ 落定停留 0.5s 或点击画面，子页回 `{type:'gacha-done'}` → 父页移除 iframe / 清空 `#gachaFx` / resolve → `showView('reveal'); renderCard()`。父页 `wrap.onclick` 发 `gacha-skip`；兜底超时 `ms + 9000`（R 2600 / SR 2800 / SSR 3100 / UR 3500，软件渲染慢，正常由 `gacha-done` 结束）。
  - **必须用 `gacha-ready` 握手**：iframe `load` 事件早于子页模块执行，直接 postMessage 会丢。
  - 收集入账仍在父页点「收好卡片」时结算（`S.owned/opened/packs`）；揭示页头栏 `dexN` 在点「收好卡片」前不变是正常行为；新鱼才返还 1 包。
- **布局修正**：`#screen` 原来是 `display:grid; place-items:center`，在 360×640 视口下把 `#scaler` 压成 180×640 只露一角 → 改 `display:flex; align-items:center; justify-content:center` 且 `#scaler{flex:0 0 auto}`；`#v-dex{top:122px}` 避开顶栏(65)+导航(57)；未获得缩略卡用 `filter:grayscale(1) brightness(.42) contrast(1.05) opacity(.62) drop-shadow(...)` 变暗剪影。
- **线上核验脚本**（`tools/audit-online.mjs` 文本/资源审计 + `tools/verify-online.mjs` Playwright 交互全流程，均以 `https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3` 为目标、全通过 exit 0）：
  - 直接 `fetch` 静态资源会 **403**，需先访问一次分享链接拿会话 Cookie；`gacha-stage.html` 的标记要 base64 解码后查。
  - 视口 `360×640 @dsf2`、页面 `#scaler` 缩放 0.5 → 量尺寸要除以 `scaler.width/720` 换回 720×1280 设计像素（卡面 600×824、缩略 136×184、`#v-dex` top=122）；等 `img.complete && naturalWidth===300` 且 `cardIn` 0.4s 结束再量 rect；图鉴截图前等缩略图加载完（偶发首张图未到会显示纯色块）。
  - 断言：24 鱼数据 + 24×(card/thumb/fish) 全 200；`AQUARIUM · 24 种`、`4/24`、`爆裂开包`；开包 → iframe `state()` `fx==='A' && phase==='play'`；点击跳过 → `v-reveal.on`、`card-v15`、`alt` 与动画 `card` 一致、`nat 300×412`、rect 600×824、`packs 2`、`#gachaFx` 清空；图鉴 24 格 / 3 列 / owned +0 或 +1 / `hudDex` 一致 / 卡包 3(新鱼)或 2(重复)；水族箱视图正常；0 console/pageerror/HTTP≥400。
  - **桌面小窗口回归（§6）**：另开 1366×768@1 页面，断言 `#scaler` 完整在视口内、`elementFromPoint(#packBtn 中心) === packBtn`、点击开包→跳过→`v-reveal.on` 且 v15 卡面（缩放后 360 宽）完整在屏内；截图 `shots/online-desktop-reveal.png`。
- **视口适配与开包兜底（2026-12-15 线上修复）**：`index.html` 的 `fit()` 原 `k = Math.max(1, Math.floor(unit))` 会在笔记本窗口（unit<1）按 1:1 溢出，把「开启卡包」裁到屏外（用户只看到舞台待机玻璃缸）→ 改 `k = unit >= 2 ? Math.floor(unit) : unit`（每画布像素 ≥2 设备像素才取整数倍；其余等比适配，任何视口整页可见）；`playGachaAnim` 加 `gacha-ready` 6s 看门狗 + `frame.onerror` → 动画页不可用/超慢时直接进入揭晓页（ERRORS W15/W16）。

### 2.8 抽卡舞台待机：精灵堆叠 3D 旋转卡包（2026-12-16）

> 【已被 v2 取代】本节 15 层金框方盒卡包在 2026-12-16 第三轮被「枕形鼓包软包 v2（17 层 + 上下锯齿封口 + 青绿/奶白/珊瑚橙）」替换，见 §2.11；切片堆叠 / z-buffer / 补洞方法仍有效。

- **需求**：抽卡页卡包舞台的待机动画改为「自主旋转的 3D 效果卡包」；用**精灵堆叠**绘制多张像素画视图并堆叠，组合成旋转像素动画。
- **模型（精灵堆叠切片）**：卡包 = 15 层沿厚度（z）叠放的像素切片精灵，切片 104×148（卡面矩形 104×136 居中，上留 6px 给金珠）：
  - `z=0` 背封面、`z=14` 正封面：用与 `docs/gacha-anim/main.js` `drawPack` 同一套图元与配色（GOLD/SEA 同一色板）在 1px 分辨率重绘——金框 4 层（deep→mid→hi2→海蓝底）、竖褶条纹（SEA 混色不透明）、内金环、顶部烫金封边 + 5 颗金珠、中央徽章（金环 + 深海圆盘 + 金鱼）、四角星芒、底部金标 3 菱形钉。背封面底/内面更深（SEA[1]/SEA[0]）以便区分正反。
  - `z=1..13` 金箔边芯：圆角矩形填充金属渐变（`edge_color`：距中心 <0.34→hi、<0.68→mid、否则 lo → 侧视时 暗-中-亮-中-暗 的箔边受光）；`|z-7|<=2` 的 5 片顶部再画 5 个圆截面（半径 4→3→2→3→4 按 hi2/hi/mid 着色）→ 真正由切片堆叠出的立体金珠。
- **旋转视图渲染（`tools/gen_pack_spin.py`，numpy）**：24 个偏航角（15° 步进，0°→345°）+ 俯仰 13° 正交投影；每片绕 Y 轴：`Xr=X·cosθ+Z·sinθ, Zr=−X·sinθ+Z·cosθ`；屏幕 `sx=120+Xr, sy=118+Y·cosφ+Zr·sinφ`，深度 `depth=Zr·cosφ−Y·sinφ`；前向映射 + z-buffer（同像素按深度升序写入、近者覆盖；**必须全局 z 比较**，否则转到背面时前后片遮挡颠倒）；先画地面阴影（椭圆 `rx=12+32|cosθ|, ry=6, cy=191`，深蓝 alpha `104−9|dy|`，随旋转变宽窄）；每帧补洞（孤立空点：4 邻域 ≥3 不透明则填众数色，24 帧共约 100 点）；输出 240×240 帧（1 帧像素 = 1 画布像素 = 2 设计像素），图集 **6×4 = 1440×960** `web/assets/pack/pack_spin.png`（约 51KB，RGBA）+ `pack_spin.json`；预览 `shots/pack-spin-sheet.png`、`shots/pack-spin.gif`。
- **舞台渲染（`web/packstage.js` 重写为 Canvas2D）**：`createPackStage(canvas,{W:240,H:240})` 加载 `assets/pack/pack_spin.png`，`imageSmoothingEnabled=false`；`clock` 驱动 24 帧 8fps（3s/圈）+ 上下浮动 `round(sin(t·1.15)·2)`px + 三层阶梯椭圆背光（呼吸 alpha）+ 4 颗与 gacha 同形 `pixelStar4` 星芒（相位闪烁）+ 4 颗 2px 上浮水尘；rAF 节流 ~30fps 重绘；`visibilitychange` 暂停/恢复；`idle()/start()/stop()` 兼容旧接口（`setFish/play` 空实现）；暴露 `window.__packStage.debug()` → `{frame,frames:24,fps:8,running,clock}` 供核验。
- **清理**：旧玻璃缸待机图集（`assets/pack/atlas.png`/`tank/*`/`net`/`ripple`/`box_*`/`_preview_tank.png`）与 `ui.js` 的 `TANK_ATLAS` 已删除；`tools/gen_pack_assets.py` 头部标 `[历史/勿用]`。新舞台不依赖 WebGL（手机/旧浏览器更稳）。

### 2.9 卡包额度刷新机制（2026-12-16：每 2 分钟可领取 5 个 · 领取后刷新）

- **规则**：`QUOTA_MAX = 5`，`QUOTA_MS = 2 * 60 * 1000`。存档新增 `qLeft`（剩余可领取额度 0..5）、`qAt`（本轮冷却结束时间戳 ms，0 = 无冷却）；旧存档无字段（或非法）→ 迁移为 `qLeft=5, qAt=0`（立即可领）。
  - 领取 `claimQuota()`：一次领完当前额度 `S.packs += qLeft; S.qLeft = 0; S.qAt = now + 2min; save()` → toast「领取成功 · 卡包 +N」→ 进入 02:00 冷却；**领取后刷新 = 重新计时 2 分钟**。
  - 到期 `quotaState()`：`qLeft<=0 && now>=qAt` → `qLeft=5, qAt=0, save()`；`renderQuota(true)` 检测 `shownQuotaLeft: 0→>0` → toast「卡包额度已刷新 · 可领取 5 个」+ 按钮 `pop` 动画。
  - 移除旧「卡包 0 且图鉴未满自动补 1 包」的无限兜底（会让额度形同虚设）；保留「抽到新鱼返还 1 包」。
- **UI（`#v-pack` 内，`#stage` 与 `#packBtn` 之间）**：`#quota` 横条（420px 宽、金/海蓝配色、像素切角）：
  - 左：`卡包额度` + 5 格迷你卡包 `#qPips i`（`.on` 金框 #f3bd22 + 海蓝 #2892a6；空态灰暗）→ 下方 `#qSub` 文案（就绪「每 2 分钟可领取 5 个 · 领取后重新计时」/ 冷却「冷却中 · mm:ss 后可再次领取」）→ 冷却时显示 `#qProg` 进度条（宽度 = 已过时间占比，`width .25s linear`）。
  - 右：金色 `#qBtn`「领取 ×5」（就绪可点；冷却 `disabled` + `.cooling` 置灰）。
  - 零卡包引导：`refreshHud` 给 `#quota` 加 `.need`（领取按钮 1s 脉冲）；`#packBtn` 置灰（`.disabled` 保留可点）副文案「卡包已用完 · 先领取额度」；点开包时 toast「卡包用完了 · 点上方「领取 ×5」补充」/ 冷却中「…mm:ss 后可领取额度」。
  - 计时：`setInterval(() => { if (!document.hidden) renderQuota(true); }, 250)`；隐藏时跳过，回来自动按 `Date.now()` 对齐。调试：`window.__ui.quota = {state,claim,render,MAX,MS}`。
- **核验**：`verify-online.mjs` §2（舞台就绪/画布已绘制 240×240/帧推进/额度初始 5 格可领）、§2.5（领取 3→8、清空、冷却 02:00、倒计时/进度推进、模拟到期自动回满 + toast + 卡包不变）、§3–5（揭晓/图鉴/水族箱：8→7，新鱼返 1 = 8）、§6（桌面 1366×768 含额度条可见可点）、§7（零卡包老存档：迁移满额 → 置灰+高亮引导 → 点开包 toast → 领取 0→5 → 开包揭晓 5→4）；`VERIFY_URL` 环境变量可把脚本指向本地 `http://127.0.0.1:8899/index.html` 预演。

### 2.10 抽卡开包动画「捞网 → 搅动 → 出卡」六镜 + 抽卡页 UI 改版（2026-12-16 第二轮）

> 【UI 部分已被替换】本节的金框+海蓝配色（牌匾/角饰/开启按钮 5 金珠/额度条）在第三轮整体换为青绿/奶白/珊瑚橙，见 §2.11；六镜动画结构、时间轴、`__packAnim` 接口仍有效（仅配色色板更新）。

- **需求**：参考《抽卡动画序列 · 捞网 → 搅动 → 出卡》示意图（6 帧关键帧 · 总时长 2.8s · 残像/涟漪/气泡/光核/星芒/数据条）制作抽卡像素动画；优化抽卡界面 UI；**重点重做「开启卡包」按钮**——用户明确指出「当前的按钮和示意图中的按钮都与整体 UI 设计完全不契合」→ 只借鉴示意图的**序列结构与信息架构**（牌匾、舞台框、底部操作区），按钮与界面全部改用本作 v15 卡面 / 卡包的视觉语言（金浮雕框 + 海蓝竖褶 + 菱形钉/金珠），不照搬示意图的细青绿线框 HUD 按钮、也不保留旧米黄扁平按钮。
- **动画实现（`web/packanim.js`，Canvas2D，替代原 pixelcore iframe 方案 A）**：
  - 画布 720×1280（= 360×640 美术像素 ×2，`R()` 统一把美术坐标 ×2 落盘，`imageSmoothingEnabled=false`）；底图：深海四阶色带 + 呼吸背光椭圆 + 3 条缓动光柱 + 22 粒上浮微粒 + 上下暗角。
  - 复用素材：`assets/pack/pack_spin.png`（待机帧 0，搅动时按 40fps 循环 24 帧快速旋转，高潮减速回正）；`assets/cards/<id>.png`（v15 卡面 300×412 原生，按 scale 最近邻放大到 2× = 600×824）。
  - 时间轴 `T = { idle:0, appear:0.4, dip:1.0, stir:1.6, peak:2.2, pop:2.56, end:2.82 }` + `HOLD 0.72` → `TOTAL 3.54s`（2.8s 落定 + 0.72s 停留）。
  - **六镜**：① 起手待机（卡包浮动 + 按下脉冲环）→ ② 捞网出现（自右下斜入悬停 (268,222)，入画残像方点 2 枚）→ ③ 入水捞取（触水涟漪 1 圈 + 6 粒水花 + 气泡上浮；包体轻晃）→ ④ 搅动加快（绕包椭圆轨道 rx58/ry30 加速划动，弧线轨迹 26 点渐变 + 第二道内圈水纹 + 网框残像 + 涟漪/气泡）→ ⑤ 搅动高潮（卡包背后金色暖光 + 16 枚光核粒子旋聚 + 中心光核 + 一圈气泡爆发 + 4 圈涟漪 + 震屏 + 闪白）→ ⑥ 弹出卡片（0.26s 缩放 0.16→0.44→0.8→1.05→1.0；卡面矩形外沿放射光；星芒 6~14；UR 彩纸；扩散环；捞网退场；`获得新鱼` DOM 标签 `.ga-badge.on` 在 2.56s 出现；水面涟漪淡出）。
  - 捞网：像素圆环（粗 4px，上亮下暗）+ 圈内 7px 网格 + 沿 rot 方向 6→4px 阶梯斜柄 + 端头金珠；残像为 `ghost:true` 青色轮廓。涟漪 = 参数化椭圆点阵（2~3px 点）；光核粒子 = `2.399` 黄金角螺旋 + `(1-q)^1.5` 向心。
  - **稀有度强度 `META`（rarity 1..4）**：ghosts 1/2/2/3、ripples 3/3/4/4、sparks 6/8/10/14、rays 0/8/12/16（UR 彩虹色）、burst 6/9/12/16、flash .10/.16/.26/.36、shake 1/2/3/4、confetti 0/0/0/14。
  - 调试/验证接口 `window.__packAnim = { meta, state(), seek(t), resume(), skip() }`：`seek(t)` 冻结时间轴渲染确定帧（截图/相位断言用）；点击覆盖层或 `skip()` 立即结束；`ui.js` 的 `playGachaAnim` 负责创建 `.ga-badge`、调 `playPackSequence(wrap, f)`、`finally` 清空 `#gachaFx`。`initUI` 返回新增 `seqDemo(id)`（验证/截图用直接播指定鱼动画，不改存档）。
  - **退役**：`web/gacha-stage.html`（4.27MB pixelcore 单文件 iframe）不再加载，`docs/gacha-anim/` 作为历史演示保留；部署工具不会删除旧文件 → 用 <1KB 废弃占位页覆盖旧路径（见 ERRORS W22）。
- **抽卡页 UI 改版（`index.html` / `ui.css`）**：
  - **卡池牌匾** `#poolPlaque`（绝对定位于 `#stage` 内 top 136px，432×46）：深蓝底 + 竖向微纹 + 金框（外深金 2px + 亮金 #e0a51a 2px + 内暗金 + 顶部高光）+ 左菱形钉 `.pp-gem` + `第 1 期卡池 · 淡水鱼`（15px 奶白像素字）+ 右 6 根数据条 `.pp-bars`（金/青高低柱）。
  - **舞台四角** `.stc.tl/.tr/.bl/.br`：34×34 金色 L 形角线（3px #d99e12）+ 菱形钉（#f3bd22 金珠样式）——呼应 v15 卡框四角；位置 top 226 / bottom 170；`#packCanvas margin-top:56px` 让卡包居中落在角饰框内；`#v-pack` 间距 27→21。
  - **开启卡包按钮 `.packbtn`（480×138，重点）**：`pb-beads`（5 颗金珠菱形钉跨在顶边，取自卡包顶部 5 颗金珠）→ `pb-l.pb-deep`（#452a08 外深金框）/ `pb-mid`（#b07600 + 内 #d99e12）/ `pb-hi`（#f3bd22，顶部 #fbdc4a 高光条 + 底部 #d99e12 暗边）三层阶梯切角（12px 阶梯 clip-path）→ `pb-field`（inset 10px，海蓝竖褶 `repeating-linear-gradient(90deg,#1a6f8b 0 10px,#135a79 10px 20px)` + 内 2px 金线环 + 顶暗槽/底微光）→ `pb-row`：迷你卡包徽 `.pb-ico`（28×36 金框 + 内海蓝 + 中心金菱 + 顶珠）+ 26px 奶白金 `#fef3a0` 像素字「开启卡包」（深棕描边 + 投影）→ `pb-sub` 11px 浅青「消耗 1 个 · 剩余 N 个」/ 零卡包时「卡包已用完 · 先领取额度」。交互：`:active` 下沉 4px、`.disabled` 去饱和变灰（仍可点提示）、`.pulse` 弹跳；`filter: drop-shadow(0 7px 0 …)` 做投影。
  - **额度条金框化** `.quota`（480 宽，#e0a51a 2px 边 + 外深金环 + 内暗金环，去掉旧切角 clip-path）；`q-btn` 改小号金浮雕牌（顶 #fbdc4a 高光 / 底 #d99e12 暗边 / 外深金环），冷却态为蓝灰凹槽（#17354f + #2b587a 边）。
  - 文案：`#hint`「轻点按钮 · 捞网出卡」；`refreshHud` 的 `packBtnSub` 改「消耗 1 个 · 剩余 N 个」。
- **预览工具**：`node tools/shot_packanim.mjs`（自起临时静态服；截界面三态 `ui-pack-{ready,cooling,zero}.png`、`seqDemo('pterophyllum-scalare')`（SSR 神仙鱼）逐帧 `__packAnim.seek` 抓 `packseq-k0..5.png`（0.18/0.72/1.32/1.88/2.40/2.92s）、`packseq-pop.png`（含「获得新鱼」整页）、48 帧 GIF 帧 → `tools/build_packseq_preview.py` 合成 `packseq-sheet.png`（916×1074 3×2）与 `packseq.gif`（240×427 48 帧 70ms）；stdout `[]`）。
- **核验**：`verify-online.mjs` 重写（本地预演 23s / 线上 37s）：§1 资源（packstage/packanim/pack_spin/data zh 表）、§2 首屏（牌匾文字/钉/6 数据条、4 角饰、按钮结构 3 层金框 + 5 珠 + 28×36 徽 + 26px 字号 + 480×138 + 命中 + 文案、额度初始、舞台帧推进）、§2.5 额度（不变）、§3 **六镜动画**（`__packAnim.state()` 阶段/总时长 3.54、`seek` 相位表 idle/appear/dip/stir/peak/pop/hold、画布 720×1280 且绘制像素 >10 万、`seek(2.92)` 时 `.ga-badge.on` 文案「获得新鱼」、`skip()` → 揭晓页、揭示卡面与动画鱼/稀有度/中文名一致）、§4-5 图鉴/水族箱、§6 桌面 1366×768（含牌匾/额度/按钮可见 + 动画 seek→揭晓）、§7 零卡包老存档（引导→领取→动画→揭晓 5→4）；`audit-online.mjs` 同步（packanim.js 标记、占位页 <1KB、删 gacha 协议检查）。

### 2.11 第三轮：枕形软包卡包 v2 + 青绿/奶白/珊瑚橙新配色 + 揭示页收尾（2026-12-16）

> 【配色已被替换】本节的青绿主题在第四轮改为深海蓝（§2.12）；软包造型、切片堆叠与揭示页收尾结构仍有效。

- **用户要求**：① 删除「查看卡片」按钮、适当放大「收好卡片」；② 抽卡后卡片会重复浮出一次，优化该段动画；③ 不复用旧卡包样式与动画，重做为「中间鼓起、鼓鼓囊囊、顶部底部为锯齿状封口的卡包」；④ 重新设计卡包与抽卡按钮配色——「金色边框+蓝色的搭配太丑」。
- **卡包 v2（`tools/gen_pack_spin.py` 重写；`web/assets/pack/pack_spin.png|json` 72,488 bytes）**：
  - 造型：枕形鼓包软包。切片 104×148、中心 (52,74)；主体行 19..129，腰宽 `hw_body(y)=44+6·sin(t·π)`（中段鼓起、上下收腰），封口半宽 44；上下各 8px 周期三角锯齿封口：`tri(x)=|((x-2) mod 8)-4|`，`y_top(x)=2+(4-tri)`、`y_bot(x)=142+tri`；厚度 `thick(x,y)=round(TMAX·sqrt(1-u²)·sqrt(1-v²))`（TMAX=8 → `ZN=17, ZC=8`，封口厚 1）。
  - 配色：**TEAL 青绿/海玻璃**主体（deep (7,38,42) / dark (13,66,68) / lo (20,102,98) / mid (33,142,130) / hi (54,176,158) / light (108,220,192) / pale (184,246,226)）、**CREAM 奶白**封口（lo (190,169,124) / mid (216,199,156) / hi (240,227,196) / light (250,241,216) / white (255,249,232)）、**CORAL 珊瑚橙**点缀/鱼徽/菱钉（lo (206,74,52) / mid (228,90,64) / hi (252,127,96) / light (255,178,154)）、深青描边；彻底弃用金 `#f3bd22/#fbdc4a/#452a08` + 海蓝 `#11506d/#1a6f8b`。
  - 受光：`sv=sqrt(1-v²)`、`sc=sqrt(1-u²)·sv`，`br=0.46·sc+0.44·(-u)-0.26·v²+0.06`（左上来光），反光带 `sc>0.55 && |0.62u-0.52v+0.30|<0.085 → br+=0.22`；阈值 >0.50 light / >0.26 hi / >-0.02 mid / >-0.30 lo / else dark；横向压痕 y∈(25,120)→lo、y∈(26,121)→hi；封口奶白竖条纹 `x%4`。
  - 图案 `paint_details`：中央圆徽（奶白环 24/23/21/19 → 19 奶白 + 深青盘 + 内盘高光弧 + 珊瑚橙小鱼：尾鳍/背鳍/腹鳍/椭圆身/鳃线/嘴/2×2 深青眼+高光）、4 颗奶白星芒、4 颗珊瑚小点、底部奶白小标行（x37..67 / y113..122）+ 3 颗珊瑚菱、顶部封口珊瑚菱 (52,11)、底部封口青绿菱 (52,137)。
  - 切片：外表面 `z=ZC±t` 用 artF/artB；非主体层填 CREAM mid；内部 `|z-ZC|` 0→hi / 1→mid / ≤3→lo / else dark；z-buffer 正交投影（偏航 15° 步进 24 帧、俯仰 13°、补洞 350 点）；输出 6×4 图集 1440×960（`style: pillow-pouch-v2`、`palette: teal-cream-coral`、`thickness: 17`）。
  - 舞台 `packstage.js`：只改配色——星芒 `si % 2 === 0 ? '#fff9e8' : '#ffd0bc'`（带索引 `si` 循环）、水尘 `'#d6f5ea'`；FRAMES=24/FPS=8/上下浮动/三层背光不变。
- **全新配色方案（抽卡页 + 开启按钮 + 动画 + 揭示页）**：色板 青绿 `#072a2e/#0d4244/#146662/#1d7a78/#36b09e/#8fe8d2`、奶白 `#bea97c/#d8c79c/#f0e3c4/#fff9e8`、珊瑚橙 `#ce4a34/#e45a40/#fc7f60/#ffb29a`。
  - **「开启卡包」按钮（仍 480×138，`index.html` 新结构：`pb-zig-top/bot` + 3 层框 + `pb-field` + `pb-ico`/`pb-txt`/`pb-sub`；删 `pb-beads` 5 金珠）**：上下各一条 24px 高奶白锯齿封口（宽 432、周期 12px 三角齿，clip-path polygon 由脚本生成；`left/right:24px` 比主体窄，两侧露出青绿圆肩；`<i>` 做折痕线），枕形主体 top/bottom 10px：`pb-deep` #072a2e / `pb-mid` #0d4244 + 内 #36b09e / `pb-hi` #36b09e + 顶 #8fe8d2 底 #1d7a78 / `pb-field` top/bottom 20px、left/right 10px：奶白竖褶 `repeating-linear-gradient(90deg,#fff9e8 0 10px,#f0e3c4 10px 20px)` + 内 2px #bea97c + 1px #0d4244；`pb-txt` 28px 深青 #0b3b3d（薄荷投影 #9fe3cf）；`pb-sub` #1f6f68；`pb-ico` 34×46 迷你软包（奶白锯齿外沿 clip-path + 青绿枕形渐变身 + 珊瑚菱徽 11px）。
  - 卡池牌匾：深青底 #0a383b + 奶白 2px 框 + 内暗米环 + 珊瑚菱钉 + 数据条 青绿/奶白/珊瑚；四角 `.stc`：奶白 L 线 + 珊瑚菱钉；额度条：480 宽 #082e32 底 + 奶白框 + 内环，pips `.on` #36b09e + 奶白框，进度条 #4cc4ae；领取按钮改**珊瑚橙**小浮雕牌 `#fc7f60`（顶 #ffb29a / 底 #ce4a34 / 外 #2a0d07 环；冷却态 #0f3a3d + #1d4b4d 边）。
  - 背景统一：`#v-pack` 底 #041a1d + `padding-bottom: 12px`（提示不再贴底）、`#stage` radial `#0d4a4c→#072f33→#041a1d`、`#v-reveal`/`#gachaFx` 同为 #072a2e + 12px 点阵（切换零背景跳变）、`packanim.js` 背景四阶 `['#062326','#072a2e','#083034','#0a383b']` + 光柱 `#8fe8d2` + 暗角 `#031416`、`.ga-badge` 奶白字 + 深青描边。
- **揭示页收尾**：
  - 删除「查看卡片」：`index.html` 删 `#btnPeek`、`ui.js` 删 `$('btnPeek').onclick`、CSS 无残留（`openSheet` 仍保留给 `openFishCard` 兜底）。
  - `#btnNext` 放大为 **420×90**（`calc(--u*30)`）、24px/字距 8px、奶白字 `#fff9e8`、青绿竖褶 `#228a84/#1a6f6d` + 薄荷顶光 #4cc4ae + 深青底边 #0d4244 + **珊瑚底线**（背景层 `linear-gradient(180deg, transparent calc(100% - 20px), #fc7f60 calc(100% - 20px) calc(100% - 16px), transparent calc(100% - 16px))`）+ 4px #072a2e 边框 + 12px 阶梯切角，水平居中 x=150..570、y=1001..1091。
  - **卡片重复浮出根因**：`.card` 基础样式带 `animation: cardIn 0.4s steps(6)`（translateY(30u) scale(.85)→1），六镜动画落定后 `renderCard()` 重新插入 `.card.card-v15` 会再播一次入场；且旧揭示页居中布局卡面中心 y≈668 与动画落定帧中心 568 差约 100px。修：`#cardSlot .card.card-v15 { animation: none; }`（不影响图鉴浮卡 `.card.card-float` 的 `cardPop`），`#v-reveal` 改 `justify-content:flex-start; padding-top:156px; gap:21px` → 揭示卡面正好落在动画落定帧 **`(60,156,600,824)`**，切换零跳动、零二次浮出。
- **核验**：`audit-online.mjs` 改查 `pb-zig-top/bot`、`pb-ico`、无 `pb-beads`、无 `btnPeek`、新色板（含 `#1d7a78 #f0e3c4 #fc7f60 #072a2e #36b09e`，且无 `#f3bd22 #fbdc4a #452a08 #11506d #1a6f8b`）、`#cardSlot .card.card-v15 { animation: none; }`；`verify-online.mjs` §2 按钮 = 2 锯齿封口(高 24) + 3 层 + 徽 34×46 + 深青字 `rgb(11, 59, 61)` / 奶白面板 `rgb(255, 249, 232)`、领取按钮珊瑚橙 `rgb(252, 127, 96)`；§3 揭示页断言 rect `[60,156,600,824]`、`animationName:none`、`transform:none`、仅 1 按钮无 btnPeek、`#btnNext` `[150,1001,420,90]` 24px 奶白字青绿底且在屏内；§6/§7 加 `animName==='none'` 与 `btnIn`；首屏 evaluate 前等 `#loading.done` + 120ms（ERRORS W25）。**本地预演与线上均 `ok:true`、fails `[]`**；线上 `reveal.rect [60,156,600,824]`、桌面 `[503,94,360,494]`、零卡包 `[30,78,300,412]`、`btnIn:true`。

### 2.12 第四轮：深海蓝主题（去绿）+ 图鉴 4 列裸卡 + 揭示页背景动效延续 + 动画不遮 UI（2026-12-16）

- **用户要求**：① 修改主题色（当前偏绿）；② 图鉴每行 4 张卡片，不在缩略图下方垫色块，卡牌直接留间距相邻排列；③ 抽卡完成后继续播放背景动效，点「收好卡片」或切换到其它界面才停止，不要突然消失；④ 抽卡动画播放时游戏 UI 不能消失、不被遮挡。
- **主题色（青绿 → 深海蓝）**：
  - 卡包图集 `tools/gen_pack_spin.py`：`TEAL` → `SEA`：deep (8,22,44) / dark (13,42,78) / lo (21,66,112) / mid (36,102,154) / hi (62,144,196) / light (120,196,232) / pale (188,228,248) / white (236,248,255)；CREAM/CORAL 不变；`palette: ocean-cream-coral`；重生成 `pack_spin.png`（72,200 bytes）。
  - `web/packanim.js`：C 色板 sea0..sea5 → `#082236 / #0d2c4d / #164a78 / #1e5f94 / #4aa0d2 / #a8dcf5`，背景四阶 `['#051c30','#082236','#0a2a44','#0c324f']`、光柱 `#a8dcf5`、暗角 `#03101f`、bubble `#d6ecfa`；`web/packstage.js` 水尘 `#d6ecfa`（星芒奶白/珊瑚不变）。
  - `web/ui.css`：新主题 33 个色值逐一映射（`#041a1d→#04162a`、`#072a2e→#082236`、`#0d4244→#0d2c4d`、`#146662→#164a78`、`#1d7a78→#1e5f94`、`#36b09e→#4aa0d2`、`#8fe8d2→#a8dcf5`、`#4cc4ae→#6ec0e8` 等，含 `rgba(143,232,210)`→`rgba(168,220,245)`）；顶部旧绿残留（`.mark` → `#1e5f94/#7fb9df`、`#f6c98c→#ffb29a`、`#87a18f→#8fb6d4`、`#nav` 激活下划线 → `#4aa0d2`）；图鉴文字 `#dceefb/#8fbcd8`。
  - 同步 `docs/topbar-redesign/index.html|DESIGN.md` 色板与 `shots/topbar-design-*.png`（语境底图重新裁自换色后的线上截图）。
- **图鉴 4 列裸卡**：`#dex { grid-template-columns: repeat(4, minmax(0,1fr)); gap: 22px 24px; padding: 18px 36px 28px; }`；`.dx { padding:0; background:none; border:0; box-shadow:none; background-image:none; gap:3px }`，hover 只 `translateY(-2px)` 不 `brightness`；`.th15` 136×184 不变；`.nm/.lt` max-width 136px；24 张 = 6 行可滚动；彻底去掉旧蓝色卡座方块（#143a5c / #0c1c33）。
- **揭示页背景动效延续（ambient 待机）**：
  - `packanim.js` 的 `render(tt)`：`live = tt`，动画时间轴 `tt` 夹在 `[0,TOTAL]`，但 `drawBackdrop(live)`、`drawRays(live,…)`、`drawSparkles(live,…)`、`drawConfetti(live)` 使用实时时间 → 落定后光柱/微粒/背光呼吸 + 卡面放射光缓慢旋转 + 星芒闪烁继续；卡面缩放仍用 clamped tt=1。
  - 状态机：`frame()` 到 t≥TOTAL → `enterAmbient()`（移除 pointerdown、`wrap.classList.add('ambient')`、隐藏 badge、**resolve promise 但循环继续**）；ambient 每 33ms 重绘（约 30fps 省电），`t = Math.max(TOTAL, (now-start)/1000)`；`skip()` 直接 `t=TOTAL; render(TOTAL); enterAmbient()` 继续待机；新增 `stop()` 彻底停止并 resolve；`state()` 增 `ambient/stopped`；返回 `{promise, skip, stop}`；`window.__packAnim.stop()` 可用。
  - `ui.js`：新增 `gachaSeq` / `openToken` / `stopGachaFx()`；`playGachaAnim` 不再 finally 清理；`openPack` 在 `showView('reveal')` 前给 `#v-reveal` 加 `.fx-bg`（背景透明露出画布）；`showView(v)` 对 `v !== 'reveal'`：作废 opening token、清 busy、`stopGachaFx()`；点「收好卡片」→ `showView('pack')` 自动停止；动画中途点导航切走 → token 作废、openPack 返回后不抢回揭示页。
  - CSS：`#v-reveal.fx-bg { background-color: transparent; background-image:none }`、`#v-reveal.fx-bg::before { display:none }`；`#gachaFx.ambient { pointer-events:none }`、`#gachaFx.ambient .ga-badge { display:none }`。
  - 两个坑：① `render()` 末尾原会 `badge.classList.toggle('on', tt >= T.pop - 0.02)`，ambient 时 tt 被夹在 TOTAL → 每帧又把 badge 加回 on；改为 `&& live < TOTAL && !ambient`；② rAF `now` 可能略早于 skip 调用的 `performance.now()` → 首帧 t<TOTAL 又闪一下 badge；ambient t 用 `Math.max(TOTAL, …)` 钳制（ERRORS W28）。
- **动画不遮挡游戏 UI**：`#gachaFx` 改为 `left/right:0; top:122px; bottom:0; z-index:45; overflow:hidden`（只覆盖主内容区，顶栏/导航 z5 不重叠、可见可点）；`.gacha-canvas { position:absolute; left:0; top:-122px; width:720px; height:1280px }` 保持画布 720×1280 坐标；`.ga-badge` 由 top:70/font40 移到 wrap 内 `top:2px`（global 124..156，卡面上沿之上；font-size:32px）；`#v-reveal` 改 `top:122px; padding-top:34px; z-index:46`（卡面仍在 global 156，rect `[60,156,600,824]` 与动画落定帧重合；不拦截顶栏/导航点击）（ERRORS W27/W29）。
- **核验**：`verify-online.mjs` 新增/更新：duringAnim（fxTop=122、fxW=720、画布 720×1280、topBottom=65/navBottom=122、elementFromPoint 命中 nav `tank`）；揭示页 `fxOn && fxAmbient && fxBg && pointerEvents:none && badgeOn:false`；ambient hash 两次取样 h 不同且 t 递增（背景动效持续）；点「收好卡片」后 `afterCollect` 校验 fx 清理 + stopped；图鉴 `cols===4` + `.dx` 背景 rgba(0,0,0,0)/border 0/padding 0；零卡包场景 `switchStop`（揭晓页直接切导航 → fx 清理 + stopped）；按钮配色断言改 `rgb(10,49,86)` / `rgb(30,95,148)`；`audit-online.mjs` 新增 `fx`/`dex4`/ambient 标记与新海蓝 palette、禁止旧金/海蓝/青绿。本地预演与线上均 `ok:true`、fails `[]`、errs `[]`。
  - 线上实测：uiDuringAnim fxTop 122 / navHit tank；ambient t 3.933→4.633、h 变化；afterCollect stopped true；reveal rect `[60,156,600,824]` badgeOn false；dex cols 4 / 透明 / owned 5；桌面 1366×768 揭晓 rect `[503,94,360,494]`；零卡包 reveal packN 4、switchStop stopped true。

### 2.13 第五轮：顶部信息栏改版上线（放大标题）+ 开包即结算 + 等级菱点（2026-12-16）

- **用户确认**：选择「开包即结算」；等级菱点按设计展示；顶部信息栏的标题标签放大突出，其余按已完成设计稿同步到线上。
- **设计微调（标题放大突出）**：标题名牌 170×44/24px → **236×50 / 36px Zpix（12px 网格 3×）**，字距 0、8 向 2px `#03101f` 描边 + 4px 投影、左珊瑚色条 4×28；名牌高 50 比信息盒高 2px，成为全栏第一视觉锚点。为容纳标题：品牌徽章 global (36,23)；竖向饰线中心 x=328；信息盒宽度压为 **卡包 100（344..444）/ 图鉴 124（452..576）/ 等级 96（584..680）**；页签不变（三枚 204×40，激活高 42）。总高保持 122px，下游偏移全部不动。
- **实现（`web/index.html` / `ui.css` / `ui.js`）**：
  - `#top`+`#nav` 合并为 `#topbar`（720×122，卡框铭牌：2px 外暗线 + 4px 海蓝浮雕 + 2px 内暗线 + 斜光底板 + 四角 10×10 菱钉 + 36×36 宝石徽章）；副标题「AQUARIUM · 24 种」/旧徽标 `.mark`/3 个旧图标 `.ico-*`/旧 hover title 全部删除；旧 `#top/.brand/.stat/#nav` CSS 区块整段替换为 `#topbar ...` 限定样式。
  - 信息盒：卡包（左 4×28 珊瑚色条 + .alert 零态珊瑚描边/数值）、图鉴（`#dexN` 当前值 24px + `#dexTot` `/24` 12px + 底部 2px 进度条 `#dexFill` 宽度 = owned/FISH.length）、等级（`#lvN` + 3 颗 6px 菱点 `#lvPips`，亮 `#4aa0d2` / 暗 `#235f8a`，数量 = `S.opened % 3`）；`refreshHud()` 同步更新 `dexTot/dexFill/lvPips/sPack.alert`。
  - 页签：`#nav` 保留 id/`data-v`，class 改 `.tabs`，按钮 `.tab`（`.on` 上浮 2px + 双侧 8×8 菱钉 + 4px 珊瑚底线）；`showView` 的 `#nav button` 选择器不变。
- **开包即结算（I-09 决策 ①）**：`openPack()` 消耗 1 包的同时立刻 `roll → isNew → S.packs-- → owned++ / opened++ / tank 入缸 → 新鱼返 1 包 → save(); refreshHud()`；动画/揭示页只展示。`btnNext.onclick` 改为仅 `showView('pack')`（停止背景动效），不再重复写入；中途切走/离开也不丢结算。顶栏数字（卡包/图鉴进度/等级菱点）在动画开始时即刷新。
- **设计审计联动清理**：I-05 `#packBtnSub` 改为「消耗 1 个」（删除「剩余 N 个」，卡包数只在顶栏信息盒展示；零卡包仍「卡包已用完 · 先领取额度」）；I-06 额度条标题与 `.q-label` + 文案/日志中的「卡包额度」统一改「卡包补给」（避免与持有卡包同名）。
- **设计稿同步**：`docs/topbar-redesign/index.html`（236×50 标题、36px 字、盒宽 100/124/96、分隔线 319）与 `DESIGN.md`（坐标/层级/实现状态标注）更新；`shots/topbar-design-*.png` 重出于新线上截图（bg-*.png 重新裁切）。
- **核验**：`verify-online.mjs`：boot.header 断言 topbar `[0,0,720,122]`、标题 `36px` 且 rect 完整落在名牌内（titleRect `[100,23,195,36]` ⊂ plateRect `[78,16,236,50]`）、宝石徽章/4 菱钉/3 信息盒、页签 `抽卡/图鉴/水族箱` 且默认激活 pack、标签 `卡包/图鉴/等级`、图鉴 `/24`+进度 16.7%、3 颗菱点全灭（opened=0）、旧顶栏结构全删（`oldGone`）、`packSub==='消耗 1 个'`、`qLabel==='卡包补给'`；duringAnim topbar 0..122 可见且 nav 命中 tank；揭示页断言开包即结算（`opened=1 / ownedTotal=5 / packN=8(新鱼返1)`、菱点 1 颗亮、`dexFill=20.8%`）；收好卡片后 `ownedTotal=5/opened=1` 不重复结算；dex `#dexN` 当前值 + `/24` + 进度条；zero 场景老存档 opened=5 → 等级 2 / 菱点 2 亮 / 盒 `.alert`，开包即结算后 opened=6 / ownedTotal=5 / 等级 3 / 菱点 0 / packN=5；`audit-online.mjs` 同步新标记并断言旧顶栏已删。本地预演与线上均 `ok:true`、fails `[]`、errs `[]`。
  - 线上实测：header `[0,0,720,122]`、title `36px` rect `[100,23,195,36]` ⊂ plate `[78,16,236,50]`、`packSub='消耗 1 个'`、`qLabel='卡包补给'`；reveal packN 8 / opened 1 / ownedTotal 5 / pips 1；afterCollect opened 1 / ownedTotal 5；dex owned 5 / `/24` / 20.8%；zero boot alert true / lv2 / pips2；zero rev packN 5 / opened 6 / ownedTotal 5 / lv3 / pips0。

---

## 3. 卡面迭代史（被否方向与定稿依据）

| 版本 | 用户诉求 / 反馈 | 结论 |
|---|---|---|
| v1 | 弃用细像素，固定竖屏 360×640，粗像素、方格拟合曲线；先出四稀有度卡面 HTML | 高饱和太卡通 → 否 |
| v2 | 向原卡牌/标本卡样式靠、缩小次级字号、鱼图改实拍转绘 | 配色灰暗板岩 → 否（「不要灰暗，回退按稀有度分色只降饱和」） |
| v4 | 区分名称/信息/稀有度标签；稀有度只右上且描边同色；信息只留 水温/体长/拉丁名/原产地/水层；大卡放大 2 倍；缩略卡只留鱼图/稀有度/名称 | 建立现行版式与 THEMES 配色 |
| v5 | 保留并回融 v1 装饰（边框/菱形/线条/徽章）；拉丁名写名称下方、体长右侧右对齐（去标签盒）；新增寿命 | 信息盒结构定稿 |
| v6 | 优化稀有度牌与菱形位置；鱼图下垫黑色剪影右下偏移 | 稀有度牌改缎带牌；剪影机制建立 |
| v7 | 稀有度色填充、UR 镭射填充；菱形改 2px 方格；剪影改稀有度色系半透明 | 视觉语言基本定稿 |
| v8 | 去菱形化，新增叶片/铆钉/扇贝/缎带尾/环耳/气泡；字体修复（8× 超采样）+ 名称投影 | **装饰被否「元素又太乱」**；字体/投影保留 |
| **v9** | 回退 v7，只保留 菱形+藤蔓+波浪纹 并润色；SSR 金背景；R/SR/SSR 牌填充提亮 | 回退基线（2026-12-15 回退目标，`a702369`）；v13/v14 在其上精修 |
| v10 | 参考 HUD 设计图把边框改为 1px 细线 HUD（双层窄边/角卡扣/电路走线/刻度与灯/内嵌细线）；并去除全部波纹线 | 被否「太丑，新增纹理缺少像素画质感」→ v11 → 最终回退 v9 |
| v11 | 边框整体粗像素化（2–3px 倒角线、7×7 节点、5×5 焊盘、3px 刻度 + 4×4 灯） | 短暂通过，仍被否「越改越差」→ 回退 v9 |
| v12 | 外框合并为单圈 4px 粗描边 | 被否「回退到该版本的边框」→ 整体回退 v9（a702369） |
| v13 | 在 v9 上删去四角藤蔓卷须与内部波浪线（分隔线波纹 + 画窗水纹）；四角改为 HUD 角饰的像素几何纹样；新增 10 种鱼（共 14 种），缩略卡按稀有度分 4 页 + 分页条 | 鱼种/分页/直线分隔保留；**四角 HUD 几何纹样被否**「还是太丑了」→ v14 |
| v14 | 四角回退到 v9 纹样（分层 2px 方格菱形主钉 r5 + 副钉 r2 + 像素藤蔓卷须），强调块状像素阶梯；其余沿用 v13 | 四角菱钉保留；**藤蔓卷须在 v15 被要求去除** |
| **v15** | 去除藤蔓线（四角只留分层 2px 方格菱形主钉 r5 + 副钉 r2）；继续新增 10 种鱼（共 24 种，R8/SR8/SSR4/UR4，6 页 × 4 张，页签按稀有度分组 + 6 个页码点）；另交付 pixelcore 抽卡动画 2 方案（`docs/gacha-anim/`） | **当前定稿**（2026-12-15） |

---

## 4. 工程原则

1. **spec-first**：每个像素场景先写 `DECISIONS.md`（帧 / 平面 / 形状 / 材质 / 光 / 调色板 / BANNED / QA / regions）；实现与规格不一致时同步改文档（如 No local lamp）。
2. **实测驱动**：性能/渲染问题先量化（rAF 帧计数、context 计数、alpha 分档 dump），再改；不凭感觉调参。
3. **小步闭环**：一次只改一类问题 → 立刻重出截图/跑脚本 → 读图核对 → 再下一项；同一问题 3 次不收敛就停下说明。
4. **参考只量不贴**（pixelcore 法则 2/3）：参考图只取尺寸、比例、装饰密度与配色情绪；像素必须由图元重建并计算光（卡面是 UI 风格精绘，不套用场景光照 bake，但仍守「不贴图/不描图/整数像素」）。
5. **真源唯一**：鱼数据 `web/data.js`；卡面 `CARDS` 为设计稿副本（改后同步）；规格 `ui-tank/DECISIONS.md`；工具产物由 `tools/` 脚本生成，不手改产物。
6. **精简工作区**：废弃脚本/资源及时清（12-12 清理过 30MB 历史截图与未引用 vendor）；`shots/_*.png` 临时图、`.t0` 运行标记进 `.gitignore`；每个交付物能被 `tools/` 重现。
7. **可重现的验证钩子**：页面暴露 `window.__ready`、`window.__debug`（如 `{gh:[[12,GH]]}`），验证脚本等待 ready 再读状态/截图。
8. **文档不重复造轮子**：调研与审计长文在 `docs/`，原始日志在 `.workbuddy/memory/`，结论在 `.learnings/`。

---

## 5. 可复用套路（代码级速查）

- **Zpix 1-bit 栅格化**：`FontFace` 加载 woff2 → 96px 画到 canvas → 每 8×8 块求 alpha 覆盖率 → `sum*2 >= 255*K*K` 记 1 bit → 按全局 `minY..maxY` 裁剪统一 `GH` → `glyphs: Map<str,{bits,w,h,adv}>`（`adv` 用 12px `measureText` 四舍五入）。`m/w` 用 `OVERRIDE` 5×7 覆盖。
- **drawText 选项**：`{size, scale, align, outline, shadow, shadowOff, italic, bold}`；所有像素偏移 × scale；`bold` 再向右 +s 叠一层，描边取 7 邻域。
- **2px 方格菱形**：`bx=cx-1, by=cy-1; for dj=-R..R: hw=R-|dj|; fillRect(bx-hw*2, by+dj*2, (2hw+1)*2, 2)`；分层由外到内 1 格递进（`cdia` + `dstud`）。
- **分层圆角框（v9 外框）**：`rrect(out)` → `rimPaint` 9px 高光边（UR 内 6px 起彩虹 `ringPx`）→ `rring` 3px 内暗线 → `rrect(body)` + 斜向受光/斜纹 → `rring` 1px 亮饰线 → 角饰/边钉。
- **四角纹样（v15：菱钉，无藤蔓）**：`cardCorner(ox,oy,dx,dy,th)` 只画 3 颗 2px 方格菱形钉：主钉 `dstud(ox+dx*16, oy+dy*16, 5, th)` + 副钉 `dstud(…60,8 / 8,60, r2)`；块状像素质感来自 2px 方格 `cdia` 的台阶斜边（`cell=2`）。藤蔓 `vineStem/vineCurl` 已删除，不要再加。
- **直线分隔线**：`ornLine(yc,th,r)` = `R(43,yc,82,1,mixHex(th.mark,th.panel,0.3))` + `R(176,yc,82,1,…)` + `dstud` 端点(37/263)/伴随(150±fx)/中央(150) 菱形；不需要波纹。
- **分页条**：`thumbXs(pg)` 居中坐标（`total=n*TW+(n-1)*12; x0=floor((W-total)/2)`，步距 `TW+12`）；`pagerLayout()` 返回 `{prev,next,tabs,dots}`，同一份矩形既用于绘制也用于点击命中（`hit(r,x,y,pad)`）；页签宽 = `textW(tag,12)+14`，当前页用 `RARITY` 色填充高亮、当前稀有度页签按 `PAGE_GROUPS` 高亮；`setTab(k)` 在同稀有度多页（R 页 0-1、SR 页 2-3）间循环；页码点 5×5、步距 10、y=584。
- **版面自检**：`layoutWarnings()` 用与绘制相同的算术检查文字越界（鱼名结束 ≤ 体长箭头左缘−4、拉丁名 ≤246、信息数值 ≤62、原产地行 ≤234、缩略名 ≤51）；缺字检测 `collectChars().filter(ch => ch !== ' ' && !FONTS[12].glyphs.get(ch).bits.some(v => v))`；两者写入 `window.__debug`，`shot_cards.mjs` 断言为空。
- **鱼剪影**：canvas `drawImage` → `source-in` 填稀有度深色 → `destination-in` 填 `rgba(0,0,0,alpha)`；先垫 `(fx+dx, fy+dy)` 再画鱼。
- **预览流水线**：`node tools/shot_cards.mjs`（stdout `[]`）：断言 `total=24 / pages=6 / fit / missing` + 约 20 步键盘/点击交互 → 截 `cards-2x / cards-r2-2x / cards-{sr,sr2,ssr,ur}-2x / cards-1x` 并用 `__debug.select(i)` 逐张截 `shots/_card00..23.png` → 自动调用 `tools/build_cards_preview.py` 合成 `cards-big1 / cards-big4 / cards-thumbs / cards-pager（6 页 3×2）/ cards-all（24 张 6×4）/ cards-textproof`。坐标换算：大卡局部坐标用 `canvas_crop`（`+30,+18` 偏移，单卡裁 `(44,20,676,876)` 即画布 `(22,10)-(338,438)`），整页绝对坐标用 `page_crop`（`THUMB_BOX=(10,444,340,172)`）。抽卡动画预览另用 `node tools/shot_gacha.mjs`（详见 §2.6）。

### 改卡面 / 加鱼的清单

1. 改 `docs/card-faces/cards.js`（数据 `CARDS`、`PAGES` 分页、主题 `THEMES`、`BADGE_FILL`、`collectChars`）。
2. 若是新鱼：`python tools/fetch_peekfish_refs.py <slug>` 抓 `assets/ref/<slug>.{webp,s.png}` → 在 `tools/pixelate_fish_cards.py` 的 `FISH` 字典登记 big/thumb 宽度（big 高 ≤136，thumb 高 ≤34）→ `python tools/pixelate_fish_cards.py` → 在 `CARDS` 追加条目（`rar/name/latin/temp/life/size/layer/origin/fish/fishDy`；5 字名加 `short`）→ 更新 `PAGES`（每页 4 张）与 `PAGE_GROUPS`（稀有度→页列表）；抽卡动画数据另跑 `python tools/build_gacha_data.py`。
3. `node tools/shot_cards.mjs` → 期望 `[]`（自动校验缺字/越界/交互 + 重出全部预览）；看 `cards-all.png`、`cards-pager.png`、全分辨率单卡与 `cards-textproof.png`。
4. 改完更新 `STATE_TRACKING.md` 与当日 `.workbuddy/memory/` 日志。

### 2.14 全站 360×640 像素颗粒统一（2026-12-16 第六轮，提交 `9b29a23`）

- **口径**：整站唯一逻辑画布 = **360×640**（360 宽 × 640 高），所有边框/间距/元素尺寸/画布尺寸都落在 1 逻辑像素上；`#scaler` 固定 `360×640`，`fit()` 以**设备像素**取整数倍 `k = unit >= 1 ? floor(unit) : unit`（`unit = min(innerWidth*dpr/360, innerHeight*dpr/640)`），`transform: scale(k/dpr)`，`#scaler` 设 `image-rendering: pixelated`（继承给所有 canvas/img）。1080P 屏（360×640@3 或 1080×1920@1）→ `k=3` → 每颗逻辑像素 = **3×3 设备像素方格**；720P `k=2`；桌面 1366×768@1 `k=1` 居中 1:1。**不再有小数倍缩放**（旧实现 720×1280 + 分数 k 会让 1080P 上部分元素 1.5 设备像素发糊、桌面 0.6 倍糊化）。
- **文字网格**：Zpix 字模按 12px 设计，**只在 12 / 24px**（1× / 2×）下使用才能保证字形像素=1 逻辑像素；不要用 9/10/11/13/15/18/28/36px。**禁止 `font-weight: 700`（合成粗体）与 `font-style: italic`（合成斜体）**：Zpix 只有 400 一档，合成会加亚像素偏移把字糊掉。Zpix 是比例字宽（12px：汉字 13、大写/数字 0/5/8 为 7、1 为 4、空格 5、`·` 4；24px 恰好 ×2），所以居中文本可能落在半像素；修法：改用左对齐（图鉴名/拉丁名）、调整 letter-spacing 让整宽为偶数（页签 1px）、或用固定宽度容器。
- **禁用半像素变换**：`rotate(45deg)` 菱形、`translateX(-50%)`（奇数宽）、`scale(1.12)` 动画、flex 居中奇数余量都会产生半像素/抗锯齿。菱形一律用 `clip-path` 像素阶梯多边形（外暗菱形 + 内亮方块）；居中用整数宽容器/`margin: 0 auto; width: fit-content`（toast）；`pb-ico` 用 `margin-top: 1px` 把 23 高凑成 24 行高。
- **各画面 1:1 尺寸**（逻辑像素）：顶栏 360×70（外框 (4,3) 352×66；标题牌 144×32、标题 24px；信息盒 54/50/46×32 位于 x 188/245/298；页签 104×18、激活 104×20 于 y 43）；卡池牌匾 216×22 @ (72,74)；卡包舞台 canvas 240×240 @ (60,150)（与 packanim `PACK_BOX=(60,150)` 对齐）；额度条 240×38 @ y 509；开启卡包按钮 240×69 @ y 551（锯齿封口高 12、软包徽 17×23、主文案 24px）；提示 y 624；`#gachaFx` top 70、画布 360×640（`packanim.js` `S=1`）；揭示卡 300×412 @ (30,96)（`packanim.js` `CARD_CY=302`，让出 70..96 给 24px「获得新鱼」标签），btnNext 210×46 @ y 512；图鉴 4 列 68px 列宽、gap 12/10、首卡 (26,78)、缩略 68×92（1:1）；水族箱 `#view` 360×640 1:1、底图 `assets/tank_bg_360.png`（由 720×1280 nearest 2× 下采样）、鱼 84×52 在缸内与底栏缩略都 1:1；浮卡 300×412 居中 + 关闭按钮；加载界面文字 24/12px、鱼缸 62×52。
- **水族箱旧 bug（本轮顺手修）**：`fitTankCanvas()` 旧实现用 `getBoundingClientRect()`（受 `#scaler` transform 缩放影响）去算 320×480 基准的 CSS 尺寸，导致 720×1280 画布被显示成 ~352×528（缩小且 2:3 压扁、四周大片黑边）。现在直接固定 360×640 1:1（`ui.js` `TANK_W/H`、`tank2d.js` 同步 360×640，`SPEED` 减半、绘制坐标全按 360×640）。
- **验证**：`tools/shot_unify.mjs` 在 1080P（360×640@3）下截图 + 输出关键 rect，全部应为整数；`verify-online.mjs` 断言 scaler/画布/卡面/按钮/图鉴/水族箱全部按 360×640 网格（含 `--k` 整数、桌面 1366×768 `k=1`）。像素块校验：1080×1920 截图里截卡面/卡包画布/水族箱区域按 3×3 分块应 100% 块内同色（CSS 渐变背景区域不计）。

### 2.15 整数倍放大上下占满屏幕 + 按钮/顶栏收敛 + 抽卡背景 UX 动效（2026-12-16 第七轮，提交 `65f7ed7`）

- **画布口径升级**：逻辑宽度固定 **360**，逻辑高度 **H = floor(viewportDeviceH / k)**（k = `unit>=1 ? floor(min(vw/360, vh/640)) : unit`，`unit` 以设备像素计），H ≥ 640。也就是「整数倍最邻近放大 + 逻辑高度随屏幕伸展」：1080×1920@3 → 360×640；1080×2400@3 → 360×800（整屏无黑边）；桌面 1366×768@1 → k=1、H=768，360×768 垂直占满居中。`fit()` 写 `#scaler` 的 `width/height` 与 `transform: translate(ox/dpr, oy/dpr) scale(k/dpr)`（`ox/oy` 为整数设备像素偏移，避免半像素），并派发 `scalerfit` 事件。`#screen` 不再用 flex 居中（防设备像素余数造成 0.5px 偏移）。
- **随高度变化的整数布局（ui.js `computeLayout()`）**：`--cardTop = 70 + max(26, floor((H-70-462)/2))`（462 = 卡 412 + 间距 4 + 按钮 46），揭示页 `padding-top: calc(var(--cardTop) - 70px)`、`.ga-badge` `top: calc(var(--cardTop) - 94px)`；`#packWrap` 在 `#stage` 内 `margin-top = floor((stageH-240)/2)`；`showView('pack')` 重算（其他视图时 stage `display:none` 量不到高度）。`scalerfit → computeLayout → ui-layout → main.js` 里 `scene.resize(H)` + `fitTankCanvas()`。
- **packanim 布局参数化**：`playPackSequence(wrap, fish, layout = { H, packTop, cardTop })`；模块级 `let AH/CW/CH`、`PACK_BOX/STAGE/CARD_CY/RIPPLE_C/PY` 每次播放重设；背景四阶色带按 `ceil(AH/4)` 铺满、`STAGE` 椭圆/光柱/微粒用 AH；netAt / 气泡 / 水花 / 涟漪的纵向坐标都 +`PY`；彩屑 `y0 = CARD_CY - 206`。**坑**：`packanim.js` 的 `R/drawBackdrop/netAt/ORB` 等全部写在 `playPackSequence` 函数体内部（不是模块级），所以 `ORB` 的 `const` 必须挪到模块级再在播放时改 `ORB.cy`，否则赋值在声明前 → `ReferenceError: Cannot access 'ORB' before initialization`（见 ERRORS W34）。
- **tank2d 高度自适应**：`canvas 360×H`，底图 360×640 在画布内垂直居中 `dy = round((TH-640)/2)`，上下超出部分用底图最上 32 行 / 最下 32 行按 1:1 `drawImage` 平铺（不缩放，保持颗粒）；`resize(h)` 改 `canvas.height`、重建鱼群 `baseY` 并重绘。H=768/800 时延展区大多被顶栏(70)与底栏(84)遮住，仅露出极窄一条。
- **开启卡包按钮（无锯齿）**：删除全部 `.pb-zig*` 锯齿封口与 HTML 元素；按钮改 240×60 阶梯圆角三层框（deep 0 / mid 1 / hi 2–4px 海蓝浮雕，`pb-field` inset 4 奶白竖褶）+ 17×23 迷你包徽（也改成阶梯圆角、珊瑚菱徽 `left:6px; top:9px` 整数定位）。字段高度 52、内容 24+2+12=38 → 上下各 7px 整数居中。
- **领取按钮**：由珊瑚红 `#fc7f60` 改为海蓝 `#164a78`（奶白字、顶光 `#2f7fb4`、底暗 `#0b3558`、外圈 `#04162e` 阴影），冷却态 `#0b2c47`；珊瑚色只留作强调（标题色条、激活页签底线、卡池信息盒强调条等）。
- **顶栏**：删除左侧 `.crest` 菱形宝石徽章（HTML+CSS），标题名牌左移 `left:8px`（topbar x=12）宽 146、文字左对齐（left 8）；分隔线 `left:160`；信息盒保持 x 188/245/298。
- **删除卡池牌匾**：`#poolPlaque`（`.pool-plaque/.pp-*`）HTML+CSS 全部移除；verify/audit 改为断言不存在。
- **抽卡背景 UX 动效（`#stageFx`）**：3 条像素光柱（`rayDrift` steps(18) 位移 40px，17–23s）、6 颗 5×5 像素十字星（`twinkle` steps(4)）、8 颗 1–2px 上升气泡（`bubUp` steps(45) 上升 210px）、`#stage::before` 点阵 `dotBreath`；全部整数像素位移 + `steps()`，低透明度；`prefers-reduced-motion` 关闭。
- **原生滚动条**：全局 `scrollbar-width:none` + `::-webkit-scrollbar{display:none}`（注意 `#tankBar` 里旧的 `scrollbar-width: thin` 必须删掉，否则覆盖全局）；水族箱底栏补 `wheel` 横向滚动与指针拖拽（按 `scaler.clientWidth/360` 换算）。
- **验证**：`verify-online.mjs` 更新按钮 240×60/无 zig/领取色 `rgb(22,74,120)`/揭示卡 (30,124)/桌面 360×768 垂直占满，并新增第 8 节 360×800@3 高屏断言（H=800、wrap y=252、动画画布 360×800、reveal 卡顶 204/按钮顶 620、水族箱 buf 360×800）；`shot_unify.mjs` 支持 `url w h dpr prefix` 多视口出图（unify/tall/desk）。

### 2.16 修正：保持 9:16 比例 + 整数倍最邻近放大 + 暗色水族箱叠底（2026-12-16，提交 `4af77e9`）

- **教训（第七轮偏差）**：第七轮把逻辑高度做成 `H=floor(设备高/k)` 随屏幕伸展（360×800 等），虽然上下占满，但**改变了画面比例**（360×800 = 9:20），布局纵向被拉散、卡包/揭示位置随 H 变动。用户明确要求：**保证画面比例不变的前提下**按整数倍相邻采样放大，尽可能占满屏幕；无法整除的空余处用**暗色叠底的水族箱背景图**填充。
- **最终口径**：逻辑画布固定 **360×640（9:16 永不变形）**；`k = unit >= 1 ? floor(unit) : unit`（`unit = min(vw_dev/360, vh_dev/640)`，取能完整容纳 360×640 的最大整数倍，最邻近放大）；`fit()` 用**整数设备像素**居中 `translate(floor((vw-360k)/2)/dpr, floor((vh-640k)/2)/dpr) scale(k/dpr)`。1080×1920@3 → 满屏 360×640；360×800 CSS（1080×2400 设备）→ k=3、画布 360×640 居中、上下各留 80 逻辑像素（240 设备像素）；桌面 1366×768@1 → k=1、画布 360×640 居中（x=503,y=64）。
- **叠底背景 `#backdrop`**：`#screen` 内、`#scaler` 之前的绝对定位层，`background: #04162a url('assets/tank_bg.png') center/cover no-repeat; image-rendering: pixelated; filter: brightness(.5) saturate(.5);` 再叠 `::after` 深蓝暗层 `rgba(3,11,22,.55)`（实测高屏顶部空余带平均亮度约 28/255，是暗色水族箱纹理而非黑边）。屏幕任意比例下四周都由这层填充，不再出现纯黑边。
- 说明：`ui.js computeLayout()`、`packanim {H,packTop,cardTop}`、`tank2d.resize(H)` 的“随高度”能力保留但 H 恒为 640（`--cardTop` 124 / `#packWrap` margin-top 102 / 卡包区 172..412）；如未来真要变高，改 `fit()` 即可，但默认严禁改比例。`verify-online.mjs` 断言：逻辑画布 [360,640]、`#backdrop` 覆盖视口且背景为 `tank_bg.png`、高屏 360×800@3 rect `[0,80,360,640]` 且动画/揭示/水族箱均 360×640、桌面 1366×768 k=1 居中 360×640。

### 2.17 四周叠底改为自绘低明度蓝色背景（2026-12-16，提交 `e3eaea3`）

- 用户认为水族箱照片叠底（`tank_bg.png` + 压暗）不合适 → 改为**纯 CSS 自绘低明度蓝色背景**（无图片素材）：
  `#backdrop` 底色 `#04121f`，五层背景：中心冷光 `radial-gradient(96% 62% at 50% 42%, rgba(30,95,148,.20) → rgba(13,44,77,.10) → transparent)` + 两层像素点阵（24/36px 网格，1px 点，`rgba(168,220,245,.055)` / `rgba(74,160,210,.05)`）+ 4px 周期细扫描线 `rgba(168,220,245,.022)` + 纵向深海蓝渐变 `#071e35 → #05182b → #030e1a`；`::after` 暗角 `radial-gradient(120% 100% at 50% 50%, transparent 44%, rgba(1,7,14,.74))`。
- 实测空余区平均亮度约 RGB(7,29,50)（≈28/255），比之前的照片叠底更暗更静、与画布深海蓝无缝衔接；高屏上下留白与桌面左右留白都呈现统一的暗蓝底纹。
- verify/audit 断言同步：`#backdrop` 覆盖视口、computed backgroundImage 含 gradient 且不含 `url(`；audit 检查 CSS 中 `#backdrop` 规则含 `linear-gradient` 且无 `url(`。

### 2.18 图鉴裸卡去字 + 像素滚动条 + 八边形卡框按钮 + 鱼速分级 + 荷兰凤凰重绘（2026-12-17，提交 `e9c0e24`）

- **图鉴去文字**：除删除 HTML `.nm/.lt` 外，**缩略卡 PNG 本身也烘焙了鱼种名名牌**（`docs/card-faces/cards.js drawThumb` 的 `drawText(card.short||card.name, …)`）——只删 HTML 文字，卡片内仍显示名字。→ `drawThumb` 改为名牌只画 3 颗像素菱形饰（无任何文字），`node tools/export_web_cards.mjs` 重导 24 张 thumb；图鉴单元格高度 120 → 92，`el.title` 保留悬停提示。
- **像素风轻量滚动条（`.pxsb`）**：4px 轨道（`#03101f` + 1px `#0d3050` 内框）+ 4px 滑块（`#4aa0d2` + `#a8dcf5/#1e5f94` 浮雕）。`#dexSb` 纵向（`#v-dex` 右缘 right:2 top:6 bottom:8）、`#tankSb` 横向（`#v-tank` 底部 left:12 right:12 bottom:2）。`ui.js initPixelScroll(scroller, bar, 'y'|'x')`：按 `client/content` 比例算滑块长度（min 16px 整数），`scroll` 事件更新 `translateX/Y(整数px)`；支持拖拽滑块、轨道点击居中、滚轮转发；内容不需要滚动时加 `.off` 隐藏。**坑**：`measure()` 开头必须先 `bar.classList.remove('off')` 再量 `clientHeight`，否则隐藏态量到 0 永远回不来（W37）。`refreshScrollbars()` 用 rAF 合并，在 `renderDex/renderTankBar/showView/initUI/fonts.ready/ui-layout/resize` 调用。
- **开启卡包按钮（八边形卡框语言）**：去掉条纹填充与旧奶白配色；240×66，四层同心八边形阶梯切角（45° 1px 阶梯）：`pb-deep` inset0 clip 切角10 `#04162a` → `pb-mid` inset1 切角9 `#2f7fb4` + `inset 0 2px #a8dcf5 / inset 2px #6ec0e8 / inset 0 -2px #0d2c4d / inset -2px #1b5a8e` → `pb-hi` inset3 切角7 `#082236`（内暗线）→ `pb-field` inset4 切角6 `#10395c` + `inset 0 0 0 1px #4aa0d2`（内亮饰线）+ 118° 斜光渐变（非条纹）。文案 24px 奶白描边字 `#fff9e8` + 副文案 12px `#a9d8ef`；迷你卡框徽 17×23（`#a8dcf5` 外框 + 海蓝身 + 珊瑚菱徽）。切角多边形用脚本生成：右上 `(W-C,0)→(W-C,1)→(W-C+1,1)…`、右下 `(W,H-C)→(W-1,H-C)→(W-1,H-C+1)…` 对称。按钮高度 66 使卡包舞台居中 y 变 168、按钮 y=552（`ui.js animLayout` 读实际 DOM，自动一致）。
- **鱼速**：`tank2d.js` / `main.js` 共用 `SPEED={1:3.0,2:3.4,3:3.8,4:4.2}`（较旧 2.1/2.5/2.9/3.3 约 +25~43%）× `speciesSpeed(f)=0.72+0.28*f.speed`（`data.js` 已有的鱼种 speed 0.4–1.1 → 系数 0.83–1.03，细微差异）。`window.__scene.speeds()` 输出当前缸内各鱼种实际速度供验证。
- **荷兰凤凰重绘**：旧图灰暗是因为 LANCZOS 降采样+24 色量化把金黄与蓝珠点平均成灰米色。`tools/pixelate_fish_cards.py` 与 `tools/unify_fish_spec.py` 新增按鱼种的 `BOOST` 配置：先做选择性 HSV 增艳（整体 sat ×1.35–1.45、brightness ×1.06、contrast ×1.12–1.16，另按色相高斯权重额外提升青蓝 `blue` 0.5–0.6 / 金黄 `warm` 0.18–0.2），再走原管线；荷兰凤凰用 52 色（big 140×94，sharp 60）/24 色（thumb 38×25）/24 色（sprite 43×29 → 84×52 画布）。重跑两脚本只改 ramirezi 文件，再 `node tools/export_web_cards.mjs` 重导卡面（仅 `web/assets/cards/mikrogeophagus-ramirezi.png` 变化）。实测鱼精灵平均饱和度 0.452、平均亮度 133.4（旧版约 0.2x/130 灰米色）；`verify-online.mjs` 断言 sat≥0.36 & bri≥110。
- 验证：verify 新增图鉴无文字（cellText 空/高度 92）、纵向滚动条（4px 轨道、滑块 510、scrollTop150 → translateY 46）、底栏横向滚动条（336 轨道 / 比例滑块）、八边形按钮（240×66、bg rgb(16,57,92)、无 repeating-linear-gradient、octClip）、鱼速（全部 ≥2.4、存在 ≥3.0、至少 2 个不同值）、荷兰凤凰饱和度；audit 增加 `scrollbars/octBtn/pxscroll/pixelScroll/dexNoText/tank` 标记。


### 2.19 底部导航 + 顶栏等级经验条 + 稀有度经验映射 + 升级奖励卡包（2026-12-17 第九轮，提交 `e0120a7` / 截图 `a9d4603`）

- **底部导航 `#nav.bnav`**：从 `#topbar` 内移出，放到 `#app` 末尾（`</main>` 之后）。`position:absolute; left:0; right:0; bottom:0; height:46px; z-index:50`，底色 `#082a44` + 2px 海蓝顶边 `#4aa0d2` + 1px 高光 `#a8dcf5`，`padding:0 12px 4px; gap:6px`；三枚 `.tab`（flex:1, h 32；`.on` h 34 上浮 `#1e5f94` + 珊瑚 2px 底线 + 4×4 铆钉 `.tstud`）。逻辑盒 `[0,594,360,46]`、激活页签 `[12,602,108,34]`。原顶栏 `.tabs/.tab/.tstud` 规则删除；JS 绑定仍是 `#nav button[data-v]` 无需改。各视图让位：`#v-pack { padding:70px 0 50px }`、`#v-dex { top:70px; bottom:46px }`、`#tankBar { bottom:46px }`、`.pxsb.hsb { bottom:48px }`、`#cardModal z-index:55`（浮卡压在底栏上）。
- **新布局实测（360×640 逻辑像素）**：顶栏 360×70；标题牌 146×32 @(8,4)；`.vorn` left 160；卡包盒 `s-pack` left 174 w70、图鉴盒 `s-dex` left 256 w84（全局 178 / 260）；**等级盒 `s-lv` 与 `lvpips` 已删除**，第二行改为经验条 `#xpBox` (8,40,336,18) → 全局 `[12,43,336,18]`：`.xp-lv` 46×18（`#164a78` 浮雕 + 2px 阶梯角，`Lv` + `#lvN`）、`.xp-bar` 286×18、`.xp-fill` 宽 = `round((barW-6) × xp/need)`（满 280px，用 `repeating-linear-gradient(90deg, transparent 0 7px, rgba(4,22,42,.55) 7px 8px)` 做分段 + 顶光）、`#xpTxt` 右侧 12px `0/20`。`#packWrap` margin-top = floor((stageH-240)/2) → `[60,145,240,240]`；`#quota [60,464,240,38]`；`#packBtn [60,506,240,66]`；`#hint [121,576,118,14]`。
- **揭示页**：`NAV_H=46`、`REVEAL_H = 412+4+46+4+18 = 484`，`revealCardTop(H) = 70 + max(26, floor((H-NAV_H-70-REVEAL_H)/2))` → H=640 时被钳到 26 → 卡顶 **96**（全局 `[30,96,300,412]`）；`#btnNext [75,512,210,46]`；新增反馈条 `#gain [81,562,198,18]`（`.g-xp` 浅蓝小牌「经验 +N」，`.g-lv` 珊瑚色升级牌「升级 Lv.N · 卡包 +X」加 `.on` 触发 `lvPop`，未升级时隐藏）。
- **经验/等级规则（`web/ui.js`）**：`XP_BY_RARITY = { 1: 10, 2: 24, 3: 60, 4: 150 }`（R/SR/SSR/UR ≈ 1 : 2.4 : 6 : 15，高稀有度收益显著）；`LEVEL_PACK_REWARD = 2`（每次升级奖励一组 = 2 个卡包）；`xpNeed(lv) = 20 + (lv-1)*10`（1→2 需 20、2→3 需 30 …）。`addXp(amount)` 溢出自动连升，每级 `S.packs += 2`，返回 `{xp, levels, packs, lv}`。旧存档迁移：`S.lv = 1 + floor(opened/3)`、`S.xp = round(((opened%3)/3) × xpNeed(S.lv))`（opened=5 → Lv2 20/30）。`openPack()` 结算 `lastGain = {rarity, xp, levels, packs, lv}`；升级时 `pulseClass($('xpBox'),'lvup')`（`xpFlash`/`lvPulse`）与 `pulseClass($('packN'),'bump')`（`numBump`）；`renderCard()` 末尾 `renderGain()`；`refreshHud()` 维护 `#lvN/#xpTxt/#xpFill` 宽度与 `aria-valuemax/now`。`window.__ui.xp = { BY_RARITY, reward, need }` 供验证。
- **验证**：`verify-online.mjs` 新增第 9 节「升级奖励」场景（`addInitScript` 预置 `packs:2, lv:1, xp:18` + 4 种鱼 → 初始 `Lv1 / 18/20 / 252px` → 开包必升级 → 断言溢出后 `Lv2 / 22/30`、卡包 `2-1+(新鱼?1:0)+2`、`#gainXp/#gainLv/.on`、填充宽同步、截图 `shots/online-levelup.png`）；其余更新：`navBox [0,594,360,46]`、`sboxCount 2`、boot `packWrap y=145 / packBtn y=506`、reveal `(30,96,300,412)` / 按钮 512 / `#gain` 文案与宽度、揭示与零包场景包数用 `applyXp()` 精算、零包老档 `xpTxt '20/30'`、tall 同值；`audit-online.mjs` 标记改为 `xpBox/xpFill/xpTxt/gainXp/gainLv/bnav` + `XP_BY_RARITY`/`addXp`/`renderGain`/`revealCardTop`，并断言无 `lvPips`、无 `class="tabs"`。


### 2.20 经验条像素增长动画 + 升级金光粒子动效 + 八边形收好卡片按钮 + 胶囊圆角滚动条 + 倒角底栏页签（2026-12-17 第十轮，提交 `1eb5aca` / 截图 `6ac58a6`）

- **经验条增长动画（`web/ui.js`）**：新增显示态 `xpShown = { lv, xp }` 与 `paintXp(lv, xp)`；`refreshHud()` 只画 `xpShown`（开包结算/切视图时不再把宽度直接跳到 S 目标值）。揭示页 `renderCard()` 末尾 `startXpAnim()`：从 `xpShown` 逐格涨到 `S.lv/S.xp`，`XP_TICK_MS=24ms`，每格 `stepPx = clamp(ceil(totalPx/48), 1, 10)` 整数像素（例：Lv1 18/20 抽 R +10 → 5px/格 ≈ 1.25s）；`#xpBox.anim` 控制 `.xp-fill::after` 2px 亮青前沿（`xpHead` steps(2) 闪烁），动画在 `rAF` 累加时间片内每 24ms 推进一格（每帧最多 6 格防卡顿堆积）。跨级分段 `fills = [{ lv, from, to, endLevel }]`：涨满 → `hold=4` 格（约 96ms 让满格金光可见）→ `lvBurst(oldLv+1)` → 翻级归零 `paintXp(nl, 0)` → 继续涨；支持连升多级。`finishXpAnim(snap)` 用于中途切走（`openPack` token 失配时 snap 到 S）与 `__ui.xp.finish()`；`prefers-reduced-motion` 直接到位但仍弹升级标签。连续开包可中断：新动画从当前 `xpShown` 中间值续算。
- **升级动效（`lvBurst(lvNew)`）**：① 经验条 `.lvup`：`xpFlash`（bar 亮度 steps(3)）、`xpGold`（填充条 `step-end` 蓝↔金 #ffd45e）、`lvGold` / `lvGoldSub`（Lv 铭牌 `step-end` 镀金 #dfb045 深字 + 上跳 2px）；② `.xp-sweep` 14px 金白流光 `lvSweep .42s steps(9)` translateX 0→286px 扫过；③ `#lvFx.on`（`#scaler` 内 z-index 48，pointer-events none，1.15s 后移除）：26 颗 `lv-p` 像素粒子从经验条中心 (204,51) 迸射（`--dx/--dy` 为 8 的倍数、`steps(8)` 每格整数像素、5 色 #ffdc72/#ffe27a/#fff9e8/#a8dcf5/#ffb29a、2–4px、延迟 0–.18s、`lvParticle .72s`）+ 顶部 72px 处 24px 金色「升级！Lv.N」字牌（`lvWord 1.02s steps(10)` 上浮淡出）；④ `#packN.bump` 卡包数跳动；⑤ 「升级 Lv.N · 卡包 +X」标签改为**延迟弹出**：`renderGain()` 只写文案并置 `gainLvPending=true`，到 `lvBurst` 才 `showGainLv()` 加 `.on`（与涨满瞬间同步）。截图验证过连升场景（SSR 地图鱼 +60：18/20 → Lv3 28/40，连爆两次，字牌依次 Lv.2 / Lv.3）。
- **收好卡片按钮**：HTML 改为与 `#packBtn` 同结构（`class="btn pri packbtn"` + `.pb-l` ×3 + `.pb-field > .pb-row > (.pb-ico + .pb-txt)`），直接复用 `.packbtn .pb-*` 规则；`#btnNext { width: 210px; height: 46px }` 覆盖尺寸与四层切角多边形（deep 8 / mid 7 / hi 5 / field 4 阶梯），面板 `#10395c` + `inset 0 0 0 1px #4aa0d2` + 118° 斜光；24px 奶白字 + 17×23 迷你卡框徽。几何仍 210×46 @ (75,512)，`REVEAL_H` 不变。
- **像素滚动条胶囊圆角**：轨道 4→6px（纵向 `#dexSb` x 352..358，横向 `#tankSb` y 587..593、`.pxsb.hsb bottom: 47px`），轨道 `clip-path` 三阶胶囊（首末行内收 2/1/0），滑块 4px 居中（纵向 left 1 / 横向 top 1）一阶收圆（首行内收 1px）；`#tankBar` padding 改 `4px 5px 8px`（底栏 360×88 @ y=506），滚动条落在底栏底部 8px 内不与鱼名重叠。JS 拖拽/比例算法不变（bar 高度 510 未变 → 滑块 430）。
- **底部导航倒角页签**：三枚 `.tab` 改三层结构 `t-layer t-deep`（切角 6 `#04162a`）+ `t-layer t-rim`（inset 1 切角 5，暗态 `#143f63` / 激活 `#2f7fb4` + 海蓝浮雕 `inset 0 2px #a8dcf5` 等）+ `span.t-field`（inset 3 切角 4，暗态 `#0a2a45` / 激活 `#1e5f94` + `inset 0 0 0 1px #4aa0d2` + 底部 2px 珊瑚线 `#fc7f60` + 1px 暗隔线）+ `span.t-txt`（激活两侧 4×4 珊瑚菱钉 `::before/::after`，left/right 14px）；高度 32/34 不变，激活页签 `[12,601,108,34]`。`#nav.bnav` 底 `#061c30`、2px 顶边 `#2f7fb4`。
- **验证**：`verify-online.mjs` 新增 `startXpSample / finishXpSample`（16ms 轮询记录 `#xpFill.style.width`、lv 文本序列、`.anim / .lvup / #lvFx.on / #lvWord`），在主揭示 / zero / levelUp 三处采样并断言：widths 去重 ≥3（升级场景要求 252→280→0 且去重 ≥8）、`lvSeq` 逐级、`lvFxWord === '升级！Lv.N'`；boot 断言 `.tab` 三层切角 clip 前缀 polygon(6/5/4px；reveal 按钮断言 `.pb-txt` 24px 奶白 + `.pb-field` bg `rgb(16,57,92)` + 3 层 + deep clip(8px；滚动条断言 trackW 6 / thumbW 4 / 胶囊 clip 前缀（纵 `polygon(2px 0px, 4px 0px`、横 `polygon(2px 0px, calc(100% - 2px) 0px`）。本地与线上 `ok:true`。


### 2.21 中国原生鱼稀有度上调 + 白云金丝增艳重绘 + 外圈压暗/核心提明 + 半透明玻璃 UI（2026-12-17 第十一轮，提交 `1172f6d`）

- **中国原生鱼稀有度**：24 种鱼中的中国原生种为 **白云金丝**（广东白云山/汕尾，Tanichthys albonubes）与 **金鱼**（Carassius auratus，东亚中国/日本）。`web/data.js` 与 `docs/card-faces/cards.js` 两处同步：白云金丝 `rarity 1→3`（R→SSR，+2 级）、金鱼 `2→3`（SR→SSR，+1 级）。`CARDS` 重排为 R7 / SR7 / SSR6 / UR4 连续分组；`PAGES` 改 7 页 `[[0,1,2,3],[4,5,6],[7,8,9,10],[11,12,13],[14,15,16,17],[18,19],[20,21,22,23]]`、`PAGE_GROUPS = { R:[0,1], SR:[2,3], SSR:[4,5], UR:[6] }`（`thumbXs` 原生支持 2/3 张居中页）。卡池权重 total 712→666，SSR 总概率 9.0%→14.4%；稀有度联动卡面主题（SSR 金色卡框/徽章）、抽卡动画强度、经验（+60）与鱼速基础（SSR 3.8）。
- **白云金丝增艳**：`tools/pixelate_fish_cards.py` / `tools/unify_fish_spec.py` 的 `boost_hsv` 新增 `red` 通道（色相跨 0 环绕：`exp(-((min(h,1-h)-0.02)/0.05)^2)`），`BOOST['tanichthys-albonubes']`：big/thumb `{sat:1.40, bri:1.07, con:1.12, red:0.45, blue:0.42, warm:0.14, colors:40, tcolors:24, sharp:64}`；sprite `{sat:1.36, bri:1.07, con:1.10, red:0.45, blue:0.42, warm:0.14, colors:24, sharp:64}`（首轮 sat1.55/red0.6 到 0.675 偏猛，回调后适中）。实测平均饱和度：大卡 0.377→0.625、缩略 0.375→0.623、精灵 0.375→0.607（bri 132.8）。重跑两脚本仅改 `docs/card-faces/fish/{big,thumb}_tanichthys-albonubes.png` + `web/fish/tanichthys-albonubes.png`；`node tools/export_web_cards.mjs` 仅改 `web/assets/cards/{tanichthys-albonubes,carassius-auratus}.png` 与对应 thumbs（后者金色 SSR 化）。
- **视觉层次**：`ui.css` `:root` 新增 `--chrome-fx: saturate(.76) brightness(.86)`、`--art-fx: brightness(1.08) saturate(1.04)`。外圈压暗降饱和：`#topbar`、`#nav.bnav`、`#quota`、`.pxsb` 用 `filter: var(--chrome-fx)`；`#tankBar` `saturate(.8) brightness(.88)`；`.packbtn` `saturate(.86) brightness(.93)` + drop-shadow（`:active` 同步）；`#hint` `saturate(.84) brightness(.9)`；`.gain` `saturate(.88) brightness(.95)`。核心提明：`.card.card-v15 .face` / `#packCanvas` 用 `var(--art-fx)`；`.dx .th15 img` 前缀 `brightness(1.08) saturate(1.04)`（`.dx.lock` 覆盖不变）；**水族箱背景画布 `#view` 不改**（验证断言 computed filter === 'none'）。
- **半透明/部分透明组件**：顶栏玻璃（tb-frame `rgba(4,22,42,.86)` / tb-rim `rgba(47,127,180,.84)` / tb-line `rgba(8,34,54,.72)` / tb-panel `rgba(8,42,68,.62)` / titleplate & xp-lv `rgba(22,74,120,.84)` / sbox `rgba(15,61,98,.78)` / xp-bar `rgba(4,22,42,.88)` / xp-track `rgba(6,27,46,.78)`）；底栏 `rgba(6,28,48,.82)` + 页签层（t-deep `rgba(4,22,42,.86)`、t-rim 暗 `rgba(20,63,99,.78)` / 亮 `rgba(47,127,180,.86)`、t-field 暗 `rgba(10,42,69,.72)` / 亮 `rgba(30,95,148,.84)`，水族箱页可透出缸底）；`#quota` `rgba(7,37,60,.66)`；`.pxsb-track` `rgba(4,18,31,.62)`、thumb `rgba(74,160,210,.92)`；`.gain .g-xp` `rgba(15,61,98,.70)`、`.g-lv` `rgba(252,127,96,.86)`；`#hint` 玻璃小牌 `rgba(4,22,42,.42)`（固定高 14px，仅横向 padding，不改变流式布局）；`#cardModal` .86→.78；`#toast` `rgba(4,22,42,.86)`；`#tankBar` `rgba(8,22,38,.78)`；`#packWrap .stc` opacity .85→.55。
- **顺手修复**：`@keyframes pbPulse` 行尾多出的 `50% { transform: ... } }` 会被 CSS 解析器当作无效规则连带吞掉紧随其后的 `#hint` 规则（文件里有、CSSOM 无）→ 删除残留，`#hint` 样式首次真正生效（见 W43/W44）。
- **验证**：`verify-online.mjs` 新增 `alphaOf / brightOf / satOf` 计算样式解析；断言 `out.rar {albonubes:3, goldfish:3}`、白云金丝精灵 `sat≥0.55 & bri≥125`（实测 0.607 / 132.8）；`boot.theme` 外圈各组件 `sat≤.85 & bright≤.9`、`packCanvas brightness>1.02`、`#view filter==='none'`、半透明 alpha 阈值（panel<.8 / nav<.95 / quota<.8 / track<.8 / thumb<1 / gx<.8 / gl<.95 / hint<.5）、reveal 卡面 & dex 缩略图 `brightness>1.02`；`audit-online.mjs` 增加 `data.rarAlbonubes / rarCarassius` 与 css `chromeDim / artBright / translucent` 标记。本地与线上 `ok:true`。


### 2.22 像素风抽卡界面重设计（全屏像素底图 + 场景叠层 + 稀有度菱形徽章）+ 图鉴同底图与缩略卡鱼名 + 去渐变像素化（2026-12-17 第十二轮，提交 `c213cbb`）

- **像素资源（`tools/gen_pixel_bg.py`，全部纯色硬边、无渐变）**：
  - `web/assets/bg_pixel_360.png`（360×640 全屏底图）：深海蓝底 `#0c2c52` + 8px 点阵（`#1b4879`，每 4 点一颗 `#245a94`）+ 4 条 2px 阶梯量化的硬边斜向光带（`#0f335d` / `#0a2648`）+ 70 颗随机 1px 星屑 + 15 颗 5×5 星芒（`#5a9ad4`）。整屏连续，无截断边。
  - `web/assets/scene_pack_360.png`（360×640 透明叠层，烘焙在固定 360×640 逻辑坐标）：像素画框（外框 8..351 × 76..453，2px `#3a93dd` 外线 + 1px 透明间隙 + 1px `#1f5d97` 内线，阶梯圆角 r8：每 2 行内缩 2px）、四角 3px L 形角帽 `#6cc0f4`（叠在场景之上，避免被海床覆盖）、阶梯海床 `#0f355f`/`#1c5088` + 卵石 `#2a66a4`、左右各 5 株阶梯曲线水草剪影（`#0f3764`/`#184a7e`/`#2462a2`）、4 条 16×6 鱼影（`#1a4b80`/`#154170`）、静态星芒（`#cfe8fb`/`#8fc8f0` + 白芯）、卡包上下刻度排（8 枚 4×4 `#3f96dc`，x=147 起每 9px，y=125 与 y=396，顶行高光 `#6cc0f4`）与卡包四角星芒 (68,151)/(292,151)/(68,379)/(292,379)。
- **全屏底图落地**：`#app` 改为 `background-color:#0c2c52; background-image:url('assets/bg_pixel_360.png'); background-repeat:no-repeat; background-size:360px 640px; image-rendering:pixelated`（`#scaler` 底色同步 #0c2c52）；`#v-pack` 透明、`#stage` `background:none`（删除原径向渐变舞台背景及其造成的 y=70/460 截断）、`#stage::before` 改 16px SVG 点阵贴图（保留 `dotBreath`）；`#packScene` absolute inset 0 `z-index:0` 铺 scene_pack_360.png，`#stage` 升为 `z-index:1`，quota/packBtn/hint z2 位于其上；`#v-dex` 保持透明复用同一底图；`#v-reveal` 改用 `bg_pixel_360.png`（`background-position:0 -70px` 对齐全局，`.fx-bg` 仍透明覆盖），`#v-reveal::before` 关掉；`#tankBox/#view` 水族箱背景未动。
- **稀有度菱形徽章（参考卡背四周漂浮的 R/SR/SSR/UR）**：`#stage` 内 4 个 `<i class="rar-d" data-r="1..4"><b>…</b></i>`；36×40 阶梯像素菱形（`diamond_poly(36,40,2)`，2px 行阶、半宽按 2px 量化）+ `::before` inset3 的 30×34 内凹深色菱形；配色 `--rc/--rd/--rt`：R `#3f86c4/#1c4a80/#eaf4fb`、SR `#a7b0c2/#586479/#fff`、SSR `#e8b53c/#8f6114/#fff9e8`、UR `#e0557e/#8a2a4f/#fff0f4`；位置 `left:22/302, top:94/258`（stage 内 → 全局 y=164/328），左右对称且不压卡包（60..300）。`b` 必须 `font-style:normal`（`<i>` 内默认斜体）。
- **去平滑渐变、全面像素化**：新增 `svg_uri()` 把 1:1 像素点阵/刻度 SVG 以 data URI 贴图注入 CSS（`quote(..., safe="/:='(),")`）。顶栏 `.tb-panel` 6px 点阵纸、titleplate/sbox 去 sheen、`.xp-fill` 8px 刻度贴图（保留底色 #1e5f94）、`.xp-sweep` 纯色块、底栏 `.bnav`/`.t-field` 去渐变 + 激活菱钉纯色、`#stageFx .ray` 改 `rgba(126,192,240,.05)` 纯色块 + `clip-path` 斜切（仍保留 rayDrift 动画）、`.packbtn .pb-mid` 改亮海蓝 `#3a93dc`、`.pb-field` 6px 点阵贴图 + `#packBtn .pb-field::before` 140×5 刻度排（长-短-长-短-长 ｜ 像素星芒 ｜ 长-短-长-短-长）、`.pb-ico::before/::after` 纯色、`#btnNext .pb-field` 点阵贴图、滚动条滑块去渐变、`.quota`/`#cardModal`/`#loading` 点阵改 SVG tile。改完 `grep -c gradient web/ui.css` = 7 处，仅剩 `#backdrop`（画布外留边，审计要求含 gradient）与加载界面鱼缸玻璃反光 `repeating-linear-gradient`（非背景）。
- **卡包补给条像素线框 & 舞台角饰**：`.quota` 改外层亮蓝线框 `background-color:rgba(58,142,208,.86)` + `clip-path: CUT5`（阶梯圆角 5px），`::before` inset2 `rgba(10,42,73,.70)` + 点阵 tile + `clip-path: CUT4`，`> *` 置 z1；`.q-label` 加 ::before 5×5 像素菱形；`.q-btn` 改 `clip-path: CUT3`、去 border、改 inset 描边（保持底色 #164a78）；半透明 alpha 仍满足上一轮断言（bgQuota 采样改取 `::before`）。`#packWrap .stc` 改蓝色像素 L 角饰（`#5fb6f0` 2px 折线 + `#8fd4ff` 菱点）。
- **图鉴缩略卡鱼名**：`docs/card-faces/cards.js drawThumb` 恢复名牌文字 `drawText(card.short || card.name, TW >> 1, 62, '#ffffff', { size: 12, align: 'center', shadow: th.textOut })`，移除第八轮加的占位菱形与侧钉；重跑 `node tools/export_web_cards.mjs` 只改 24 张 `web/assets/thumbs/*.png`（大卡 PNG 未变）；HTML 卡片下方仍无文字。
- **验证**：`verify-online.mjs` 新增 `res.pixelBg`（两 PNG 200 且字节数 >2000/>1000）；`boot.pixel` 断言 `#app` 底图 360px 640px、`#v-pack` 透明、`#stage` background none、`#packScene [0,0,360,640]`、`.ray` 纯色 + polygon 斜切、`.tb-panel` 点阵贴图；4 枚 `.rar-d` 文案 R/SR/SSR/UR、rect `22,164,36,40 302,164,36,40 22,328,36,40 302,328,36,40`、36×40、clip `polygon(16px`、内凹色不同、`font-style normal`；`#quota` clip `polygon(5px`、`#qBtn` clip `polygon(3px` + bg rgb(22,74,120)；`#packBtn .pb-field` 点阵贴图 + 刻度排 140px 5px；`dex.viewBg` 透明 + `dexThumbName`（红绿灯 thumb 名牌区白色文字像素 131 ≥ 60）。`audit-online.mjs` 增加 `index.packScene`、`css.pixelFx`（bg_pixel/scene_pack/透明 v-pack/无 stage gradient）、`css.noSmoothGradient`、quota 半透明改 `rgba(10, 42, 73, .70)`、两 PNG 字节数校验。本地与线上 `ok:true`。


### 2.23 水族箱鱼类等效显示体长（20/40/60/80px，最大:最小 = 4:1；实际体长数据不变）（2026-12-17 第十三轮，提交 `44a6b6e`）

- **规则（`web/data.js` 末尾新增，不改动任何 `size` 文案）**：`DISPLAY_PX_PER_CM = 4`、`displayCmOf(sizeText)` 解析 `size` 首个数值为实际体长 cm，按边界清晰规则换算等效显示体长：`≤10 → 5`（3–10 cm，含 3 与 10）、`≤20 → 10`（>10 且 ≤20，含 20）、`≤30 → 15`（>20 且 ≤30，含 30）、`>30 → 20`；`displayPxOf(sizeText) = displayCmOf × 4` → **20 / 40 / 60 / 80 px**，最小:最大 = 1:4（不超过 4 倍）。实际体长 `size` 与 `unify_fish_spec.py` 的 `BODY_CM`、卡面/图鉴产物（`pixelate_fish_cards.py` 系列）均未改动，仅水族箱精灵与屏幕显示长度变化。
- **24 种分布**：5cm→20px 共 15 种（红绿灯3 / 宝莲灯3.5 / 熊猫鼠5 / 斑马异型7 / 暹罗斗鱼6.5 / 巧克力娃娃3.5 / 金鱼10 / 斑马鱼3.8 / 孔雀鱼6 / 白云金丝4 / 三角灯5 / 柠檬灯4 / 月光鱼5 / 丽丽鱼9.5 / 荷兰凤凰4）；10cm→40px 共 3 种（神仙鱼10.5 / 珍珠马甲12 / 七彩神仙13.7）；15cm→60px 无（无 20–30cm 鱼）；20cm→80px 共 6 种（红魔鬼35 / 地图鱼35 / 三间鼠40 / 黑白魟40 / 红尾鲶60 / 亚洲龙鱼90）。边界跳档示例：金鱼 10cm → 5cm 档（20px），神仙鱼 10.5cm → 10cm 档（40px）。
- **精灵重生成（`tools/unify_fish_spec.py` v2）**：`target_width(cm) = display_cm(cm) * 4`；`MAX_H = CANVAS_H - 1 = 51`（红魔鬼 80×51），比例保持原图；所有鱼仍 84×52 画布居中、1:1 像素（较大鱼直接从参考图在 80px 分辨率重绘，并非放大旧精灵，所以无需整数倍放大；水族箱 `imageSmoothingEnabled=false`、`FISH_SCALE=1` 保持 1:1 颗粒）。**黑白魟**参考图是俯视竖图（157×256，圆盘 + 长尾），`im.rotate(90, expand=True)` 旋转为横向（尾朝右、头朝左，与其它鱼原生朝左一致）→ 80×49，才能按 80px 横向游动（见 W47）。`sizes.json` 每条新增 `displayCm` / `displayPx`，spec 增 `displayRule`。
- **渲染层**：`tank2d.js` 对每条鱼按 alpha 列扫描得到可见体宽 `body[id]`，游动边界 `half = max(8, ceil(body/2)+1)`（20px 小鱼可更贴近缸边，80px 大鱼按实际体宽折返），新增 `display()` 返回 `{ actual, cm, px, bodyW }`；`main.js` 的 fallback scene 包装器补 `display: () => fb.display()`（原先只转发 speeds 等，`window.__scene.display` 取不到）。底栏鱼种缩略画布仍固定 84×52（`paintFishCanvas` 原尺寸 1:1），小鱼在缩略框里也相应变小。
- **验证**：`verify-online.mjs` 新增 `sizeRule`（10 个边界用例：3/5/10/10.1/10.5/20/20.5/30/30.5/90；24 鱼 px ∈ {20,40,60,80}，min 20 / max 80 / ratio ≤ 4；8 条实际 `size` 文案未变）、`spriteSpec`（sizes.json 24 条：bodyW=displayPx、displayCm×4=bodyW、高≤51、84×52、黑白魟 80×49 宽>高）、`spritePng`（24 张 PNG 实测 alpha 体宽与 displayPx 差 ≤2px）、`tank.display()`（24 种：红绿灯/金鱼 20、神仙鱼 40、红魔鬼/龙鱼/黑白魟 80，可见体宽差≤2）。线上 `sizeRule buckets {20:15,40:3,80:6}`、`spritePng bad []`；新尺寸下旧有 ramirezi / tanichthys 饱和度阈值仍通过（ram 0.426 / 137.9，tani 0.599 / 138.3）。`audit-online.mjs` 增加 data `displayRule/actualSizeKept`、tank `display`、`sizes.json` 校验（bodyW 集合 20,40,80、高≤51、displayPx=bodyW=displayCm×4、spec 含 displayPx）。本地与线上 `ok:true`。

### 2.24 抽卡动画优化：卡面与收好卡片按钮同帧显示 + 稀有度差异化复杂度/强度/环绕光效（2026-12-17 第十四轮，提交 `90a3371` / 截图 `fe8f71c`）

- **统一节奏（去掉落定停顿）**：`web/packanim.js` 删除 `HOLD = 0.72`，改为 `const TOTAL = T.end;`（2.82s）——卡面缩放到 1.0 的同一帧 `enterAmbient()` 落定交棒，`resolveOnce()` 后 `ui.js openPack()` 的 await 微任务（rAF 绘制前）同步执行 `showView('reveal'); renderCard();`，于是卡面 DOM、收好卡片按钮、经验/升级反馈条、获得新鱼标签同一帧出现（原先卡面 2.56s 弹出、按钮要到 3.54s 才出现，有 0.72s 空等）。
  - 标签接续：动画层 `.ga-badge` 只在弹出→落定期间显示（`tt >= T.pop - 0.02 && !ambient`）；揭示页新增 `<div class="rv-tag" aria-hidden="true">获得新鱼</div>`（`#v-reveal > .rv-tag` 绝对定位 `top: calc(var(--cardTop, 124px) - 94px)`，与 `.ga-badge` 全局 y=72 完全同位），落定交棒后由它原位接续不消失。
  - 统一入场：`@keyframes rvIn { 0% { transform: translateY(4px); } 100% { transform: translateY(0); } }`，`#v-reveal.on > .rv-tag, #v-reveal.on .btns, #v-reveal.on .gain { animation: rvIn .16s steps(4); }`（不加 `both`，动画结束后 transform 回到 none）；卡面保持 `animation: none`（Canvas 弹出即最终位），`prefers-reduced-motion` 关闭 rvIn。
  - 画布卡面在 hold/ambient 期间继续绘制作为 DOM 卡面的无缝垫底（DOM 卡在 `#v-reveal` z46 > `#gachaFx` z45 之上，像素位置完全重合），避免 DOM 图片解码晚一帧时出现空白。
  - `seek(TOTAL)` 冻结不交棒：`frame()` 只在 `!frozen && t >= TOTAL` 时 `enterAmbient()`（见 W48），验证里的落定帧截图/像素取样因此保持确定性。
- **稀有度差异化（`META` 四档，R/SR/SSR/UR = tier 1..4，全部逐级单调）**：
  - 前段复杂/强度：`ghosts 1/2/2/3`、`ripples 2/3/4/5`（涟漪时刻表 `RIPPLES` 由 `meta.ripples` 取前 N 道；旧代码第 5 道无条件播）、`trails 1/2/3/4`（轨迹长度 `0.55/1.0 + trails*0.15`、点数 `12+trails*4`；≥2 加内圈水纹、≥3 加外圈金辉/霓彩轨迹）、`core 6/10/16/24`、`burst 6/9/12/16`、`glow 1/2/3/4` 层卡包背光、`flash .08/.16/.26/.36`、`shake 0/1/2/3`（R 完全不震屏，搅动震幅 `0.5+tier*0.25`）、弹卡过冲 `overshoot 1.02/1.04/1.06/1.08`。SSR/UR 的背光、光核、轨迹改金/霓彩色。
  - 卡面环绕光效（`AURA` 四主题：`mist` / `ring` / `gold` / `prism`）：
    - `framePoint(off,u)` / `frameRing(...)`：沿卡面外扩矩形（`off` 6..17px）周长排布像素光点，**永远落在卡面外侧不被卡面遮挡**（旧椭圆轨道在 45° 处会跑进卡面里）。`drawHalo` 光晕圈 `halo 1/2/3/4` 圈、每圈 `64+halo*10` 点、size 2/3、虚线 `dash 0/4/5/4`、相邻圈反向流动 + 呼吸；SR 以上再加 4 条硬边矩形「贴身呼吸光带」（6–10px，替代大椭圆 `ellipseFill` 的 ~430 次 fillRect/帧）。
    - `drawRays`：`rays 0/8/12/16`、长度 `0/14–24/20–32/24–38px`、`rayStep .14/.12/.10/.09`、SR 细淡 0.9、SSR/UR 粗亮 0.95；UR 另加 8 条反向慢转细光针（第二层）。
    - `drawOrbit`：沿外扩边环绕的轨道光点 `orbit 2/4/4/6`、速度 0.05→0.115；R 2px 微粒 / SR 3×3 方点 / SSR 5×5 菱形金光（2 点拖尾）/ UR 6 枚四色菱形（双色拖尾）。
    - `drawShockRings`：冲击环 `rings 1/2/3/4` 重（间隔 0.075s，`96+i*14` 点，环色取对应主题）；`drawSparkles` 星屑 `6/8/10/14`（微粒 / 方点+小星 / 四角星芒+白芯）；`drawCornerFlares` 角星迸发 SSR 4 角 / UR 8 点；`drawConfetti` 仅 UR 16 片。
- **验证**：`verify-online.mjs` 总时长改 2.82（2.78–2.86）、meta 增 tier/aura 检查；主流程 skip 前启动 `startXpSample`，交棒后立即采 `out.handoff`（卡面/按钮/标签/经验反馈同帧可见 + `.btns` animationName `rvIn` + ambient），揭示页断言 `.rv-tag` 文本/不透明/top=72、`.btns` rvIn；新增第 3.5 节四稀有度 `seqDemo` 取样（不改存档）：`tier 1..4`、4 个 aura 主题、rays 0/8/12/16、halo/rings/orbit/sparks/corners/confetti 梯度、卡面外圈高亮像素 `bright 253<708<2190<3346`、四档环绕带 canvas hash 互不相同、落定帧 phase=hold、每轮 `showView('pack')` 清理成功；高屏改为**自然播放**（不 skip），MutationObserver 记录 `viewOn ≈ 3048ms`（2.5–3.45s，旧版含 HOLD 会 ≥3.54s）且卡面 rect `[30,96,300,412]`、按钮/标签同帧可见。`audit-online.mjs` 增 `index.rvTag`、`css.revealSync`、`anim.pop/tiers/sync`，`anim.ambient` 去掉旧 `live < TOTAL` 标记改 `!ambient`。本地与线上 `ok:true` fails []；线上截图新增 `shots/online-rarity-{r,sr,ssr,ur}.png`（冻结帧 2.82s 后等 300ms 让 gaPop 走完再截，标签完整）。
- **性能与稳定性**：UR 4 圈光晕（~300 点）+ 射线（~240 点）+ 轨道 + 星屑 + 冲击环在 30fps ambient 下偏重时会拖慢主线程（实测曾让 16ms 经验条采样跳过 24ms 的零位/起始 252px，见 W49）；把贴身辉光从 `ellipseFill` 改为 4 条矩形光带并下调光点数量后恢复流畅。

### 2.25 按钮颗粒感强化（加粗边框 + 2px 阶梯切角 + 大颗粒点阵/刻度）+ 开启卡包按钮循环反光（2026-12-17 第十五轮，提交 `a3741e5` / 截图 `6032811`）

- **适用范围**：两枚卡框主按钮 `.packbtn`（开启卡包 `#packBtn` 240×66、收好卡片 `#btnNext` 210×46）共用边框语言；外框尺寸与位置不变（`#packBtn [60,506,240,66]`、`#btnNext [75,512,210,46]`），只加粗内层边框、放大颗粒。
- **加粗边框（视觉厚度 5px → 10px）**：`pb-deep` inset 0（2px 深海蓝外描边 `#04162a`）→ `pb-mid` inset 2px（4px 海蓝浮雕边；`box-shadow: inset 0 3px #a8dcf5 / 3px 0 #6ec0e8 / 0 -3px #0d2c4d / -3px 0 #1b5a8e`，3px 高光斜面更粗）→ `pb-hi` inset 6px（2px 内暗线 `#082236`）→ `pb-field` inset 8px（面板内亮线改 `inset 0 0 0 2px #4aa0d2` + 内阴影 4px 4px 偏移）。面板尺寸：packBtn 224×50、btnNext 194×30；`#packBtn .pb-field` 加 `padding-top: 6px` 让内容下移避开刻度排（行顶 y=9、刻度 y=1..8 不重叠），btnNext 行 24px 居中于 30px 面板。
- **2px 颗粒阶梯切角**：旧 1px 细阶梯 polygon（10/9/7/6、8/7/5/4）改为 2px 台阶：packBtn deep 14 / mid 12 / hi 8 / field 6，btnNext deep 12 / mid 10 / hi 6 / field 4，迷你卡框徽 `.pb-ico` 17×23 外框 ch=4（2px 台阶）。每级台阶由 2px 水平+2px 垂直段构成（生成器见 `ERRORS.md` W50 的正确角点公式）。CSSOM 确认规则数 333、末尾仍为 `@media (prefers-reduced-motion)`。
- **大颗粒细节**：面板点阵 tile 6px(1px 点)→ **8px（2×2 点，opacity .18）**（packBtn / btnNext 同款）；`#packBtn .pb-field::before` 刻度排 140×5 → **156×7**：3px 粗刻度（长 14 / 短 6，左右各 5 段 `#3f96dc`）+ 中心 7×7 像素星芒 `#a8dcf5` + 3×3 白芯 `#fff9e8`；`.pb-ico` 边框 1px→2px（`::before inset:2px` + 2px 浮雕），珊瑚菱徽 5×5→**7×7**（`::after` 7×7 阶梯菱形、2px 高光/暗边）。
- **循环反光（仅开启卡包按钮）**：HTML `#packBtn .pb-field` 首子节点加 `<i class="pb-shine" aria-hidden="true"></i>`；CSS `#packBtn .pb-shine` 绝对定位 56×62、`z-index:0`（内容 `.pb-row/.pb-sub` 与刻度排 `z-index:1` 在上不被遮字）、`background-image` 为 56×62 SVG：8px 大颗粒斜向双光带（主带 16px 宽 `#fff9e8` .30 + 间隔 8px + 次带 8px `#a8dcf5` .20）；`@keyframes pbSheen { 0% translateX(-64px); 32% translateX(296px); 100% translateX(296px) }`，`animation: pbSheen 8s steps(30, end) infinite` → **2.56s 慢速扫过（每步 12px/85ms）+ 5.44s 间隔**后循环；`#packBtn.disabled/.busy .pb-shine { display:none }`，`prefers-reduced-motion` 隐藏。面板 `overflow:hidden` + clip-path 裁掉光带出界部分。
- **验证**：`verify-online.mjs` 新增 `boot.btn.layerGeom`（inset 2/6/8、面板 224×50、8px 点阵、3px 浮雕高光、2px 内亮线、deep/field clip 以 14px/6px+2px 台阶开头）、`out.btnShine`（WAAPI `getAnimations` 定位：dur 8000ms、steps(30)、infinite、bgSize 56px 62px；`tx0=-64`、20% 时 `txSweep=152`（中段）、32% 时 `txEnd=296`、60% 时 `txIdle=296`（空闲段停在屏外）），并截图 `shots/online-pack-shine.png`（暂停在 20% 反光中段）与 `shots/online-pack-btn.png`（按钮放大）；`rev.btnGeom` 断言收好卡片 inset 2/6/8、面板 194×30、8px 点阵、`shine === 0`，`btnClip` 前缀改 `polygon(12px 0`。`audit-online.mjs` 增 `index.btnShine`、`css.btnChunky`（inset8/8px 点阵/2px 内亮线/padding-top/156px 7px）、`css.btnShine`（pb-shine/pbSheen/8s steps(30)/32% & 100% 296px/reduced-motion 隐藏），更新 `octBtn`（14px+3px 浮雕）与 `revealOct`（12px+2px 浮雕）。本地与线上 `ok:true` fails []。

### 2.26 底栏鱼种选择条改用卡牌同款鱼图（1:1 不缩放）+ 显示体长规则调整（5–10cm→10cm）+ 三间鼠手动覆盖（2026-12-17 第十六轮，提交 `7f3a636` / 截图 `b83b5ba`）

- **底栏缩略与缸内精灵解耦**：第十三轮把 `web/fish/*.png` 缸内精灵按显示长度压缩到 20px 后，水族箱底栏 `#tankBar` 的 `.fishchip canvas`（原直接用 `PIX` 缸内精灵 1:1 画进 84×52 画布）里小型鱼变成 20×9 极小图。本轮为底栏单独建立卡牌同款鱼图：新增 `tools/export_barfish.mjs` 把 `docs/card-faces/fish/thumb_<id>.png`（图鉴缩略卡内 1:1 使用的鱼图，宽 20–46px、高 12–34px）原样复制到 `web/assets/barfish/<id>.png`（24 张）。`ui.js` 新增 `BAR_PIX`（`loadFishImages` 并行加载 `assets/barfish/<id>.png`，失败时回退 `PIX`），`paintFishCanvas(cv, f)` 固定 `BAR_W=84, BAR_H=52` 画布，把卡牌鱼图按原生像素用 `putImageData` 居中放到整数坐标 `(floor((84-w)/2), floor((52-h)/2))` —— **不缩放、不重采样**（红绿灯 34×16 落在 (25,18)，而不是把 34×16 塞进 canvas 再被 CSS 拉伸）。底栏画布 CSS 仍 84×52、`chipRect` 断言不变；缸内水族箱场景与 WebGL 仍用 `PIX`（20/40/80px 显示长度精灵），互不影响。
- **显示体长规则（`web/data.js` + `tools/unify_fish_spec.py` v3 同步）**：
  - `<5 cm`（3–4cm 小型鱼）→ 5cm（20px）；**5–10 cm → 10cm（40px）**（本轮新增）；>10–20cm（含 20）→ 10cm（40px）；>20–30cm（含 30）→ 15cm（60px）；>30cm → 20cm（80px）。实现合并为 `if (cm < 5) return 5; if (cm <= 20) return 10; if (cm <= 30) return 15; return 20;`，边界清晰（5/10/20/30 都归入较低档；4.9→5、5→10、20→10、20.5→15）。
  - **手动覆盖**：`DISPLAY_CM_OVERRIDE = { 'chromobotia-macracanthus': 10 }`（三间鼠实际约 40cm，手动指定显示 10cm/40px；不带 id 的 `displayCmOf('最多 40 cm')` 仍按分档得 20cm/80px）。`displayCmOf(sizeText, id)` / `displayPxOf(sizeText, id)` 增加可选 id；`tank2d.js display()` 传 `f.id`，`unify_fish_spec.py` 的 `display_cm(cm, name)` / `DISPLAY_CM_OVERRIDE` 同步；后续用户手动提出的鱼种长度优化只需在 `web/data.js` 的 `DISPLAY_CM_OVERRIDE` 与脚本的 `DISPLAY_CM_OVERRIDE` 各加一行并重跑 `python tools/unify_fish_spec.py`。
  - 新分布：20px×7（<5cm：红绿灯/宝莲灯/巧克力娃娃/斑马鱼/白云金丝/柠檬灯/荷兰凤凰）；40px×12（5–20cm 的 熊猫鼠/斑马异型/暹罗斗鱼/金鱼/孔雀鱼/三角灯/月光鱼/丽丽鱼/神仙鱼/珍珠马甲/七彩神仙 + 三间鼠覆盖）；80px×5（>30cm：红魔鬼/地图鱼/黑白魟/红尾鲶/亚洲龙鱼）；60px 档无鱼。实际 `size` 文案与卡面/图鉴产物均未改。
  - 重跑 `unify_fish_spec.py` 仅改 9 张精灵（8 种 5–10cm 鱼 + 三间鼠）：熊猫鼠 40×22、斑马异型 40×21、暹罗斗鱼 40×27、金鱼 40×26、孔雀鱼 40×21、三角灯 40×22、月光鱼 40×23、丽丽鱼 40×26、三间鼠 40×20；其余 15 张字节未变；`sizes.json` 更新 displayCm/displayPx、bodyW/bodyH 与 `spec.displayRule`（`<5cm->5cm; 5-20cm->10cm ...; override chromobotia-macracanthus->10cm`）。
- **验证**：`verify-online.mjs` 资源层新增 `assets/barfish/<id>.png` 24 张存在性；`sizeRule` 边界用例更新为 14 条（3/4/4.9→5、5/6.5/10/10.1/10.5/20→10、20.5/30→15、30.5/90→20）并断言分档桶 `{20:7,40:12,80:5}`、5–10cm 代表鱼 40px、<5cm 保持 20px、三间鼠覆盖 `actual '最多 40 cm' / cm 10 / px 40` 且无 id 时 `trioRaw.px === 80`；`spriteSpec` / `spritePng` 改传 id 并校验三间鼠 40×20 = 10cm/40px；`tank.display()` 断言更新（红绿灯 20、金鱼/熊猫鼠/三间鼠/神仙鱼 40、红魔鬼/龙鱼/黑白魟 80）；新增 `out.barArt`：读底栏第一格（红绿灯）画布 84×52 与 `assets/barfish/paracheirodon-innesi.png` 逐像素比对，断言源图 34×16、落点 (25,18)、247 个不透明像素完全一致、画布其余区域零额外像素（无缩放/无重采样/无残留）。`audit-online.mjs` 更新 `data.displayRule`（DISPLAY_CM_OVERRIDE、5–10cm→10cm 注释、<5 分支）、tank 标记改 `displayCmOf(f.size, f.id)`、新增 `ui.barArt`（BAR_PIX/assets/barfish/BAR_W/BAR_H/putImageData/无 tall 类）、sizes.json 校验（新分桶与三间鼠 trio）、24 张 barfish 字节数 >0。本地与线上 `ok:true` fails []；目检 `shots/online-tank.png` 底栏四鱼（红绿灯/熊猫鼠/暹罗斗鱼/金鱼）大小正常并与 `shots/online-dex.png` 图鉴卡鱼图一致。

### 2.27 屏幕像素边框 + 抽卡待机/开包动画重做为「玻璃鱼缸 + 捞网」四阶段（2026-12-17 第十七轮，提交 `fa9ba53` / 截图 `ce3d5a8`）

- **屏幕像素边框（`#frameCanvas`）**：新增 `<canvas id="frameCanvas" aria-hidden="true">` 插在 `#backdrop` 与 `#scaler` 之间（`ui.css`：`position:absolute; inset:0; z-index:1; pointer-events:none; image-rendering:pixelated`，`#scaler` 提到 `z-index:2`）；`index.html` 内联 `fit()` 新增 `paintFrame(vw, vh, ox, oy, k)`，在 `fit()` 末尾绘制并派发 `scalerfit`。画布尺寸 = 设备像素视口，几何走逻辑坐标 `P(x,y,w,h,color,alpha)`（`ox + x*k`）。只在非 9:16 的留白处可见（360×640 视口整屏无边框，tall/desktop 才画出）。
  - 造型：2px 台阶切角 `chamferPath(x0,y0,w,h,c)`（step=2）+ evenodd 双路径填环 `ring(dO,dI,cO,cI,color)`：外圈 `15/13/14/12 #03101f` → `13/9/12/10 #2f7fb4`（外海蓝框）→ 四向浮雕高光/暗边（上/左 `#6cc0f4/#4aa0d2`，下/右 `#0d2c4d/#1b5a8e`）→ `9/7/10/8 #082236`（内暗线）→ `7/5/8/6 #3a93dd`（内亮线）→ `5/4/6/5 #082236`。
  - 纹样：四角菱形角饰 `corners=[[-9,-9],[369,-9],[-9,649],[369,649]]`（r5 `#03101f` / r4 `#fc7f60` 珊瑚 / r2 `#ffb29a` / 2×2 `#ffe3d6` 高光）；四边中点 `sideMotif(180,-10,true)`、`sideMotif(180,650,true)`、`sideMotif(-10,320,false)`、`sideMotif(370,320,false)`（r5 ink / r4 `#6cc0f4` / r2 `#fff9e8` + 两侧刻度行 `offs=[9,25,33], lens=[12,12,4]`，`#4aa0d2` 带 1px `#6cc0f4` .55 高光）。
- **像素鱼缸场景 `web/tankscene.js`（新增，待机与开包共用）**：导出 `SCENE`（`W/H 240×240`、`BOX {22,112,196,124,ch10}`、`INNER {26,118,188,112,ch6}`、`WATER_Y 138`、`NET_HOVER {126,82,-0.58}`、`NET_DIP {127,144,-0.78}`、`NET_LIFT {126,74,-0.46}`、`NET_EXIT {236,6,-0.34}`、`FISH_IDLE` 3 条）与 `drawTankScene(ctx, st)`；`st = { t, net:{x,y,rot,alpha,dip,gem,spark}, fish:[{x,y,dir,alpha,ghost}], water:{shaftA,surfaceGlow,ripples}, bubbles }`。全部按整数逻辑坐标 `R/F` 填充，无渐变无抗锯齿（调用方 `imageSmoothingEnabled=false`）。
  - 绘制顺序：缸后光晕 → 玻璃外框（ink 底 + `#3a93dd` 2px 边 + 四向浮雕）→ `clip(innerClip)` 内画空气层/水体分层/两条斜向光柱 `shaftA`/阶梯沙床+卵石/左右两丛紫青像素水草/3 条鱼影 `drawFishShadow` → `restore()` 后 `drawNet(net)`（在缸体外，可跨玻璃上沿：斜向右上 56px 手柄 + 像素扫描旋转椭圆 rx20/ry17 的网圈/2px 棋盘网格网兜 + 网内宝石 `gem 0.2→1` 菱形+光晕+星芒）→ 入水淡蓝叠色（独立 clip）→ 水面线 2px + 三段高光 + `surfaceGlow` → 像素椭圆环涟漪 → 气泡 → `net.spark` 5 颗星芒 → 玻璃前层反光。
- **待机界面（`web/packstage.js` 重写）**：不再加载 `pack_spin.png` / 无 `drawImage`；`createPackStage(canvas, {W:240,H:240})` 约 30fps 用 `drawTankScene` 画静水鱼缸：`netY = NET_HOVER.y + round(sin(t*1.5))`、`netRot ±0.025`、`gem 0.22–0.34` 呼吸、`shaftA 0.86–1.0`、`surfaceGlow 0.12–0.20`，鱼静止、无涟漪无气泡；`debug()` 改 `{ kind:'tank', running, clock, tick: floor(clock*8), netX, netY, netRot, fish:3 }`（旧 `frame/frames/fps` 移除）；`#stage.playing #packCanvas { visibility:hidden }` 在开包动画时隐藏待机画布（`ui.js` `playGachaAnim` 加 `playing`、`stopGachaFx` 移除，失败回退时 `stage.idle(); stage.start()`）。
- **开包动画（`web/packanim.js` 重写为 concept A 四阶段，`T = { idle:0, dip:0.9, lift:1.8, pop:2.8, end:3.06 }`，`TOTAL = T.end` 落定即交棒）**：
  - 相位 `phaseOf`：`idle <0.9` / `dip <1.8` / `lift <2.8` / `pop <3.06` / `hold ≥3.06`（`seek(TOTAL)` 冻结 hold 不交棒）。
  - 前 3 阶段：画布透明底，`translate(PACK_LEFT=60, PACK_TOP=145)` 后 `drawTankScene` 叠在 DOM 舞台（`#packScene` 场景框/`.rar-d` 四枚菱形/`#stageFx`）之上；`#gachaFx` 背景改 `transparent`、`.gacha-canvas` 加 `filter: var(--art-fx)`；`idle` 悬停微浮（`tt<0.9` 末段 0.18s 微抬准备入水）→ `dip` 前 38% easeOut 沉到 `NET_DIP`，后 62% 绕网口搅动 `x±3 / y±2.5 / rot±0.12`，`gem 0.24±0.08`；同时 `fishAt` 三条鱼 1.02→1.60s 从 `FISH_IDLE` 四散到 `FISH_SCATTER`；`ripplesAt` 入水涟漪 r0（0.98 起，rx5→35，0.44s）+ r1（1.06 起，rx8→54，0.62s，`#d6ecfa`→`#7cc8f0`，前 45% 高亮）+ 捞起涟漪 r2（`T.lift+0.02` 起 rx6→36）；`bubblesAt` 入水水花 4 颗（0.98–1.14 溅起回落）+ 气泡 5 颗上浮（1.12–1.66）+ 捞起水珠 5 颗回落（1.84–2.34）。
  - `lift`：前 38% easeOut 从 `NET_DIP` 抬到 `NET_LIFT`，后段微摆；`gem` 由 0.3 easeOut 升到 1（p 0.12→0.50）+ `spark` 星芒；2 枚 `ghost` 鱼影残像（`T.lift-0.04 .. +0.72`，自水底升向网口淡出）。
  - `pop`（2.8→3.06，0.26s）：捞网 easeIn 飞向右上 `NET_EXIT` 并淡出；画布切换为全屏深海背景 `drawBackdrop`（沿用 r14，中心 `CARD_CY = cardTop + 206`）+ 震屏/闪白 + `drawPopBubbles`（3 颗回落气泡起于 `[118,176,3]/[244,164,2]/[206,146,2]`）+ `drawHalo/drawRays/drawShockRings` + 卡面 300×412 缩放弹出 + `drawOrbit/drawCornerFlares/drawSparkles/drawConfetti`；四档 `META`（tier/aura/rays/rings/halo/orbit/sparks/corners/confetti）与 r14 一致，UR 亮像素最多。`.ga-badge` 仍 `tt >= T.pop - 0.02 && !ambient` 显示，3.06s 落定交棒揭示页。
- **验证**：本地与线上 `ok:true` fails []：`res.stage`（tankscene 引用/无 pack_spin/240×240 draw）、`res.anim`（四阶段/时间轴 3.06/无 atlas）、`res.frameArt`（index/css/paintFrame 标记）、`boot.stage`（`kind:'tank'`、`tick`、`fish:3`、`cvPaint >6000`）、`stageMove`（tick/clock 递增）、`duringAnim.stagePlaying && packCvHidden && gachaBg rgba(0,0,0,0)`、`phaseMap`（0.3/1.2/2.1/2.92/3.06）、`phasePaint`（idle 28657 / dip 27555 / lift 28929 局部透明 vs pop/hold 230400 全不透明）、`rarityDemo` 改 `seek(state().total)` 后 hold 帧 bright 260→708→2157→2873、`desktop.frame`（1366×768 22647 px，角 [255,178,154,255] 珊瑚、顶/右 [255,249,232,255]、inside alpha 0）、`tall0.frame`（1080×2400 71343 px，edge [47,127,180,255]、top/bottom [255,249,232,255]、inside 0）、`tall.handoff.viewOn` 3275ms（区间 2700–3900）。`audit-online.mjs` 新增 `index.frameCanvas`、`ui.stageSyn`、`css.frame`、`scene.draw`，重写 `stage`/`anim` 标记后 `ok:true`。

### 2.28 鱼缸平口/兜网重设计 + 字体发暗回调 + 屏幕边框加厚丰富 + 去领取成功 toast + 水族箱鱼卡改为图鉴卡面风（2026-12-17 第十八轮，提交 `2afdd82` / 截图 `957759e`）

- **鱼缸顶部直角平口（`web/tankscene.js`）**：`SCENE.BOX/INNER` 新增 `topCh: 0`；用 `tankPoints(x,y,w,h,ch,topCh=0,step=2)` 替换 `chamferPoints`——`topCh=0` 时左上/右上角为直角，仅底部两角保留 2px 台阶切角；`fillTank()`/`innerClip` 同步。玻璃外框浮雕边改为：顶部通栏 2px 高光 `R(x+2,y+2,w-4,2,glassHi)` + 1px 内侧反光（y+5），左右浮雕柱自 y+4 到 y+h-ch，底部暗边仍从 x+ch 到 x+w-ch。
- **兜网重设计（`drawNet`）**：① 手柄改为屏幕像素反向映射到局部轴 `(u,v)`（`u=dx*c0+dy*s0`、`v=-dx*s0+dy*c0`）的实心旋转杆体（不再逐 u 点珠串）：杆 5px（墨线 + `#6cc0f4/#3a93dd/#1f5d97`），金属箍 7px（`#d6ecfa/#8fd4ff/#4aa0d2/#1f5d97/#0b2e50`），握把 9px（两端 3px 珊瑚环 `#ffd0bc→#fc7f60→#ce4a34` + 4px 一组缠绕棱纹 `gripRidge/gripBase/gripDeep`），端帽 9px 6 行圆头（5→7→9→9→7→5px）内嵌珊瑚菱钉 + 左上白高光；② 网圈 rx21/ry18 旋转椭圆扫描：>1.05 墨线外沿、0.88..1.05 浮雕圈（内/外沿压 `#0d2c4d`，受光阈值 `#d6ecfa/#8fd4ff/#3a93dd/#1f5d97/#123f68`）；③ 网兜：半透明深色内腔 `#04162a` .34 + 斜向菱格网眼（`lx*0.82±ly*0.57` 两组 mod 6 线，交点 `#a8dcf5` .72 / 线 `#5aa6dc` .50）+ 右下内阴影；④ 宝石多面切光（左上白亮面 + 右下 `K.gemLo` 暗面 + 白芯，>0.7 星芒）。
- **字体发暗回调（`web/ui.css`）**：`--chrome-fx` 由 `saturate(.76) brightness(.86)` 改 `none`（#topbar/#nav/.quota/.pxsb 上的 `filter: var(--chrome-fx)` 随之失效）；`#tankBar` 的 `filter: saturate(.8) brightness(.88)`、`#hint` 的 `filter: saturate(.84) brightness(.9)` 改/删，`.gain` filter 改 `none`。旧暗色统一提亮：`#a9d8ef/#8fbcd8/#a9cfe6/#7fb9df/#9fcbe4 → #d6ecfa`、`#8fb6d4 → #cfe9fb`、`.q-btn.cooling` `#6c98b5 → #a9d1ea`（共 18 处）。
- **屏幕边框加厚（`web/index.html` `paintFrame`）**：外扩范围 4..15px（厚 11px）→ **4..29px（总厚 25px，距画布留 4px 缝）**，仍为 2px 台阶切角 + 四向浮雕，层次：内墨线 `ring(5,4)` → 内亮线 `ring(7,5) #3a93dd` → 深槽 `ring(8,7)` → 主带 `ring(16,8) #15497a` + `bevel(16,14)` → 中缝 `ring(17,16)` → 外带 `ring(24,17) #2f7fb4` + `bevel(24,22)`（`#6cc0f4/#4aa0d2/#0d2c4d/#1b5a8e`）→ 外缝 `ring(25,24)` → 外唇 `ring(28,25) #3a93dd` + `bevel(28,26,1px)` → 最外墨线 `ring(29,28)`。装饰：外带串珠 3×3 亮青菱点（间距 12px，避开四角/中点区）、主带四等分位小菱钉（x=90/270、y=160/480）、四角珊瑚角饰加大 r8（r9 墨线 / r8 `#fc7f60` / r5 `#ffb29a` / r3 珊瑚环 / r2 `#ffe3d6` / 白高光）+ 沿两边内嵌珊瑚翼条（22×6 / 6×22，离角点 26..48px）+ 奶白端钉、四边中点主饰 r7（`#6cc0f4`/`#d6ecfa`/`#fff9e8`）+ 外带三段翼条（12/10/4px，末段珊瑚）。
- **去 toast（`web/ui.js`）**：`claimQuota()` 删除 `toast('领取成功 · 卡包 +' + n)`（保留 `pulseClass($('packBtn'), 'pulse')` 与卡包数即时刷新）；到期自动刷新提示 `卡包补给已刷新…` 保留。
- **水族箱鱼卡改图鉴卡面风（`ui.js` + `ui.css`）**：`renderTankBar()` 卡片改 84×100，结构 `.fc-base`（墨线底 + evenodd `clip-path` 挖空鱼窗 x5..79/y5..57，内含 `.fc-rim` 2px 浮雕框 + `.fc-line` 1px 暗线）+ `.thumb`（74×52 半透鱼窗 `rgba(23,50,90,.28)` + 1px 亮线/暗边，canvas 84×52 1:1 居中，鱼图同前）+ `.rb`（稀有度盾徽：`<i class=rb><b>R</b></i>`，墨线 1px 包边 + 内盾，R `#3f98e0` / SR `#8fb2e6` / SSR `#f4b62c` / UR `#e0607a` 文字 `#ffe66e`）+ `.nm`（74×35 名牌：R `#4f80ae` / SR `#99a2c0` / SSR `#d6a83a` / UR `#c85e94`，2px 亮线/暗边）+ `.tick`（选中：11×11 珊瑚菱形勾选钉 + 名牌转 `#fc7f60` 深字 + 鱼窗内边 cream/coral + 卡片上移 2px）；配色取自图鉴 68×92 缩略卡逐像素采样（`.fishchip[data-r]` CSS 变量 `--fc-*`）；删除阵营圆点 `.fac`；`#tankBar` 背景 `rgba(8,22,38,.78)` → `rgba(6,22,40,.26)`、`gap 6px / padding 5px 6px 9px`、`align-items:flex-start`，鱼窗才能透出背后的水族箱画面（注意 `.fishchip` 自身必须 `background: transparent`，不能整卡铺不透明底色，否则鱼窗仍看不到背景）。
- **验证**：本地与线上 `ok:true` fails []：`res.stage.flatTop/netArt`、`res.frameArt` 新 ring 标记；`boot.theme` 改验 7 处 `filter==='none'` + 8 处文字颜色通道和 ≥600（navIdle/topK/qSub 等 `rgb(214,236,250)`、hint、packSub、navActive `rgb(255,249,232)`）；`quotaClaim.toastOn===false` 且无「领取成功」；`tank.card`（84×100、`polygon(evenodd,…5px 5px…79px 57px)`、rimShadow 含 `0px 2px 0px 0px inset`、thumbBg α .28、barBg α .26、plateBg `#4f80ae`、rbBg `rgb(63,152,224)`、onNmBg `rgb(252,127,96)`、tickOn 1、cnt 文字亮色）；`desktop.frame`/`tall.frame`：painted 51819 / 162117、`depth===29`、`gap===4`，分层取样 inner `#3a93dd` → band `#15497a` → outer `#2f7fb4` → lip `#3a93dd` → outline `#03101f`；`phasePaint` idle 29342/dip 27753/lift 29532。`audit-online.mjs`：`index.frameCanvas` 新 ring 标记、`ui.noClaimToast/tankCard`、`css.brightText/tankCard`（替换旧 `chromeDim`）、`scene.flatTop/netArt`，全部 `ok:true`。

### 2.29 回退外框厚度 + 水族箱鱼卡稀有度原色/未选中变灰 + 鱼窗背景回退图鉴风（2026-12-17 第十九轮，提交 `28f45c3` / 截图 `78954f5`）

- **屏幕边框回退厚度（`web/index.html` `paintFrame`）**：直接用 `git show cde8eda:web/index.html` 里的 r17 `paintFrame` 函数逐行还原（外扩 4..15px、总厚 11px、`ring(15,13,14,12)` / `ring(13,9,12,10)` / `ring(9,7,10,8)` / `ring(7,5,8,6)` / `ring(5,4,6,5)` + 四向浮雕条 + 四角 r5 珊瑚菱形 + 四边中点 r5 菱形与刻度排），删除 r18 的 `bevel/串珠/四分位菱钉/大角饰翼条/三段翼条`；验证像素量回到 tall 71343 / desk 22647、`depth===15`、`gap===4`，桌面分层取样 inner `#3a93dd` → seam `#082236` → rim `#2f7fb4` → edge `#03101f`。
- **鱼卡选中/未选中（`web/ui.css`）**：颜色跟随稀有度（`.fishchip[data-r]` 的 `--fc-*` 变量）；**选中 `.on` 保持稀有度原色**——删除 r18 的 `.fishchip.on .nm { background:#fc7f60; color:#2a0d07 }` 与 `.fishchip.on .thumb { box-shadow: cream/coral }` 覆盖；**未选中 `.fishchip:not(.on)` 整卡变灰**：`filter: grayscale(1) brightness(.82) drop-shadow(0 1px 0 rgba(3,16,31,.55))`；选中提示只保留左上 11×11 珊瑚菱形勾选钉（`.fishchip.on .tick` 显示）+ `translateY(-2px)` 上浮。
- **鱼窗背景回退图鉴风（`web/ui.css`）**：`.thumb` 改回不透明——按图鉴 68×92 缩略卡窗口逐像素采样复刻：`2px solid var(--fc-win-edge)` 暗边 + `inset 0 0 0 2px var(--fc-line)` 亮线 + `inset 0 0 0 3px var(--fc-win-edge)` 暗线 + `linear-gradient(to bottom, b1 0 12px, b2 12px 24px, b3 24px 36px, b4 36px 100%)` 硬阶 4 段色阶（每段 12px，对应图鉴 9px×4 段）：R `#b2d4ee→#8cbadd→#6a9fcb→#5387b8`（暗边 `#17325a`/亮线 `#c8e0f2`）、SR `#e6ebf8→#c8d1e8→#a9b6d8→#8f9dc8`（`#262a4a`/`#eef1f8`）、SSR `#f5dd96→#e9c264→#d5a53c→#be8d2a`（`#2e2606`/`#fbeaa8`）、UR `#f2d6ec→#dfaede→#c488ce→#a86cbc`（`#36163a`/`#fbe4f2`）；删除 `--fc-win: rgba(...)`；底栏仍为半透明 `rgba(6,22,40,.26)`。
- **验证**：本地与线上 `ok:true` fails []：`res.frameArt.painted` 改回 r17 标记并断言 `!ht.includes('ring(29, 28')`；desktop/tall frame 改验 depth 15 / gap 4 / 分层色；`tank.card` 改验 `thumbBorder==='2px rgb(23, 50, 90)'`、`thumbBg==='rgb(140, 186, 221)'`、`thumbImg` 含 `rgb(178, 212, 238)` 与 `rgb(83, 135, 184)`、`onPlate===rgb(79,128,174)`（选中不被珊瑚覆盖）、`offPlate` 为合法稀有度名牌色、`onFilter` 无 grayscale、`offFilter` 含 `grayscale(1) brightness(0.82)`、`offTick==='0'`；`audit-online.mjs`：`index.frameCanvas` 回 r17 标记，`css.tankCard` 改验 4 段色阶/暗边/`grayscale(1) brightness(.82)` 且 `!includes('.fishchip.on .nm')` 与 `!includes('--fc-win: rgba')`。


### 2.30 新鱼提示门槛 + 卡包文案精简 + 顶栏卡包数增长动画 + 鱼类二维自由游动（2026-12-17 第二十轮，提交 `5931d6d` / 截图 `5d449b6`）

- **新鱼提示门槛（`web/ui.js` / `web/packanim.js` / `web/ui.css`）**：`openPack()` 在标记拥有前已有 `const isNew = !S.owned[f.id]` → `playGachaAnim(f, isNew)` → `playPackSequence(wrap, f, layout, { isNew })`；`packanim.js` 内 `const isNew = !(opts && opts.isNew === false)`（默认 true，兼容直接调 `__packAnim.demo`）；`.ga-badge`（获得新鱼）切换条件加 `isNew &&`（`isNew && tt >= T.pop - 0.02 && !ambient`），`state()` 增加 `isNew`。揭示页 `rv.classList.toggle('no-new', !isNew)`，`ui.css` 增 `#v-reveal.no-new > .rv-tag { display: none; }`（`.rv-tag` 文案仍「获得新鱼」，新鱼时原位接续 `.ga-badge`）；`seqDemo(id, opts)` 透传 `isNew`（`!opts || opts.isNew !== false`）。
- **卡包文案精简（`web/index.html` / `web/ui.js` / `web/ui.css`）**：删除 `#packBtn` 内 `<span class="pb-sub" id="packBtnSub">消耗 1 个</span>` 与 `.packbtn .pb-sub` 规则（按钮仅剩 `.pb-shine + .pb-row(ico + pb-txt '开启卡包')` 垂直居中）；`refreshHud()` 删除 `packBtnSub` 分支；补给条副文案改 `<div class="q-sub" id="qSub">每2分钟刷新</div>`，`renderQuota()` 同步 `sub.textContent = '每2分钟刷新'`（原「每两分钟可领取五个」）；`web/` 范围内不再出现「消耗 1 个」/`packBtnSub`。
- **顶栏卡包数增长动画（`web/ui.js` / `web/ui.css`）**：模块级 `let shownPacks = -1, packFxTimer = 0;`；`refreshHud()`：`const prevPacks = shownPacks; shownPacks = S.packs; if (prevPacks >= 0 && S.packs > prevPacks) packGainFx(S.packs - prevPacks);`（首屏 `shownPacks=-1` 不触发；领取补给/零卡包补给/升级返包等任一来源增加均触发）。`packGainFx(n)`：`pn.dataset.delta = '+'+n`、`sp.classList.remove('pkup'); void sp.offsetWidth; sp.classList.add('pkup')`，950ms 后清理 `pkup` 与 `data-delta`（`clearTimeout` 去重）。CSS：`#topbar .s-pack.pkup` 金色描边（`#ffd45e`）+ `pkFlash .72s steps(6)`（`filter: brightness(1)` → 1.4 → 1）、`#topbar .s-pack.pkup .s-v` `pkPop .72s steps(6)`（`translateY(-3px)` + 变 `#ffe27a` 回落）；`#topbar .s-pack.pkup .s-v::after { content: attr(data-delta); … }` 在数值右侧浮出 `+N`（`pkDelta .82s steps(7) both`，上移 11px 淡出）；`prefers-reduced-motion` 下 `animation: none` + `::after display: none`。`.s-v` 需 `position: relative` 才能让 `::after` 绝对定位到数值右侧。
- **鱼类二维自由游动（`web/tank2d.js` / `web/main.js`）**：新增 `bodyH[f.id]`（按 alpha 逐行扫可见体高）→ `vhalf = max(8, ceil((bodyH||art.height)/2)+1)`、`yMin = round(TH*0.12)+vhalf`、`yMax = round(TH*0.80)-vhalf`。`pickHeading(o, count)`：横向 `hx = (0.55+0.45*Math.random()) * spd * hSign`（`hSign` 36% 向左、否则向右）；纵向 `maxVy = Math.min(spd*0.34, Math.abs(hx)*0.5)`、`vy = (Math.random()*2-1)*maxVy` → 恒有 `|vy| ≤ min(0.34·spd, 0.5·|vx|)`；`dir = hx >= 0 ? 1 : -1`；`turnIn = 0.8 + 2.0*Math.random()`（0.8–2.8s 后再随机变向）。`frame()` 每 8fps 台阶：`turnIn -= fishDt` → ≤0 调 `pickHeading(o,true)` → `x += vx*fishDt; y += vy*fishDt`；触左右边翻 `vx/dir`（`turnIn = 0.5+1.2*random`），触 `yMin/yMax` 翻 `vy`。初始 `pickHeading(o,false)`；新增 `motion()` 返回 `[{id,spd,vx,vy,dir,x,y,yMin,yMax,turns,turnIn}]`；`main.js` fallback `state.scene` 转发 `motion: () => fb.motion()`。`speeds()`/`display()` 未变。
- **验证**：本地与线上 `ok:true` fails []：`boot.theme` 7 处 `filter==='none'` + 文字亮度通道和 ≥600；`H.hasSub===false`、`H.packSub===''`、`H.qSubInit==='每2分钟刷新'`；`boot.btn.txt==='开启卡包'` 且无副文案；`qc.subGone`；`qr.sub==='每2分钟刷新'`、`qr.pkupGone`（清理在 >0.95s 后采样）；`pgain`（领取后 140ms）：`pkup=true`、`data-delta '+5'`、`packN '8'`、`flash 'pkFlash'`、`pop 'pkPop'`、`deltaAnim 'pkDelta'`、`deltaColor rgb(255,226,122)`、`border rgb(255,212,94)`；`promptCase` 新鱼（`owned:{}`）→ `animState.isNew true`、`.ga-badge.on` opacity 1、揭示页 `no-new false`/`.rv-tag display block`，重复鱼（24 种全拥有）→ `isNew false`、无 badge、揭示页 `no-new true`/`rv-tag display none`（截图 `online-newfish-pop/-reveal.png`、`online-oldfish-pop/-reveal.png`）；水族箱 `mo1` → 2.3s → `mo2` 全部 `|vy| ≤ |vx|*0.5`、`|vx| ∈ [0.55,1.0]*spd`、`y ∈ [yMin,yMax]`、`x ∈ [0,360]` 且至少出现移动/纵向位移/`turns` 增加。`audit-online.mjs` 新增 `ui.newPrompt/packFx`、`css.packFx`、`anim.newGate`、`tank.motion`，`index.btnSub/index.quota/index.btn` 改反向检查后 `ok:true`。


### 2.31 待机→开包无缝交棒（消除点击后鱼缸/捞网闪断）+ 鱼类扩充至 50 种交接文档（2026-12-17 第二十一轮，提交见日志）

- **问题定位（逐帧探针 + 像素比对）**：旧流程 `playGachaAnim` 先给 `#stage` 加 `playing`（隐藏待机画布 `#packCanvas`）并 `stage.stop()`，再 `await playPackSequence`，而 `playPackSequence` 开头 `await loadCard(fish.id)` 才创建动画画布 → 隐藏与接管之间至少空 1 帧（探针：卡面即时命中时 `gapFrames=1`，卡面延迟 350ms 时 `gapFrames=22`）；且动画首帧姿态与待机最后一帧不一致（`shaftA` 待机 0.86±0.14 vs 动画 1±0.08、`surfaceGlow` 待机 0.12±0.08 vs 动画 0、网 `gem` 0.12 系数 vs 0.10、悬停 y/rot 相位不同），像素差 12831/28296 个不透明像素 → 即使接上也会「跳一下」。
- **修复（`web/packstage.js` / `web/packanim.js` / `web/ui.js`）**：
  - `packstage.js`：`draw()` 把本帧姿态存 `pose = { t, x, y, rot, gem, shaftA, surfaceGlow }`，暴露 `snapshot()`。
  - `ui.js`：`playGachaAnim` 在交棒前取 `const pose = stage.snapshot()`；`playPackSequence(wrap, f, animLayout(), { isNew, pose, onFirstFrame() { stEl.classList.add('playing'); stage.stop(); } })`。
  - `packanim.js`：`playPackSequence` 不再开头 `await loadCard`，改为 `const cardP = loadCard(fish.id)`（仅弹出阶段才用）；同步创建画布并 `render(0)`（按 `pose` 续接姿态）→ 调 `onFirstFrame()`（同一任务内隐藏待机画布）→ 再 `await cardP`（加载期间停在 t=0 待机姿态，不闪断；`stopped / !canvas.isConnected / !wrap.contains('on')` 则取消）→ 定义 `__packAnim` 并启动时间轴。`T0 = pose.t` 作初相位：待机段 `settle = 1 - clamp01(tt/0.72)` 让悬停摆幅收敛到 0（0.72→0.9s 微抬接原 DIP 段，入水点连续）；`shaftA = 0.86 + 0.14*sin((live+T0)*1.3)`、`surfaceGlow = 0.12+0.08*sin((live+T0)*1.7) + evGlow`；入水段 `gem` 0→20% 由 `gIdle` 平滑过渡到 `gDip`；`onSkip` 在 `!card` 时忽略。
  - `preloadPackCards(ids)` 导出并在 `initUI` 空闲时预热全部卡面（`requestIdleCallback`，回退 `setTimeout 800ms`），首次开包不再等网络。
- **验证（本地 + 线上均 `ok:true` fails [] errs []）**：`seam { swap:{hasCanvas:true, vis:'hidden', painted:28367, diff:0}, top:145, hasPose:true }`；慢网专项（禁用预热 + 卡面路由延迟 350ms）`swap.diff=0, animApi:false, gap:0, frames:18, sawHold:true`，动画随后正常启动（total 3.06）；新增 `res.seamless`（stage/anim/ui 源码标记）、`seam`、`seamSlow` 断言与 `audit-online` 的 `stage.seamless / anim.seamless / ui.seamless` 标记；线上 `tall.handoff.viewOn 3217ms` 等原有断言全部通过。
- **文档**：新增 `docs/fish-expansion-plan.md`（24→50 种扩充交接文档：现有 R7/SR7/SSR6/UR4 → 最终 R15/SR15/SSR12/UR8，抽卡份额 48.3/33.6/14.4/3.6% → 48.9/34.0/13.6/3.4%；26 槽位表含 id/拉丁/稀有度/阵营/水层/习性/群游/速度/体长/显示 px/尾参数/short；每鱼 A–E 交付物、管线命令、`PAGES` 13 页重建、全仓硬编码 24 联动清单、分 4 批交接与验收标准）。
