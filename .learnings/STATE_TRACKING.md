# 项目状态追踪 STATE_TRACKING

> 更新：2026-12-16 01:45　版本控制：git 仓库已初始化（基线 commit `08515f6`，655 files，见文末 Git 基线记录）
> 项目目标见 `README.md`（保持原样，未在审计中改变）。每次任务收工后更新本文件的状态与时间戳。

## 1. 目录地图

| 路径 | 角色 | 状态 |
|---|---|---|
| `web/` | 可运行主站（抽卡 / 揭示 / 图鉴 / 水族箱 4 视图 `v-pack` `v-reveal` `v-dex` `v-tank`）；**v15 卡面 PNG + 24 种鱼 + 方案 A 爆裂开包动画内嵌（`gacha-stage.html` iframe）**；**抽卡页待机 = 精灵堆叠 3D 旋转卡包（`packstage.js` Canvas2D + `assets/pack/pack_spin.png`）**；**卡包额度条（每 2 分钟可领取 5 个 · 领取后刷新）**；**开包动画 `packanim.js`（Canvas2D 六镜：捞网→搅动→出卡 2.8s + 0.72s 落定，取代旧 pixelcore iframe，`gacha-stage.html` 仅留废弃占位页）**；**抽卡页 UI 改版（卡池牌匾 / 四角金饰 / 金浮雕框+海蓝竖褶「开启卡包」按钮 / 金框额度条）**；线上 https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3 （appId `wbapp_qqDcHXzuQFKgt4rSzOXSWZ`） | 可运行；**24 种鱼**；WebGL2 pixelcore + Canvas2D 降级；**已发布并线上核验通过（2026-12-16 01:40 含六镜动画 + UI 改版）** |
| `ui-tank/` | pixelcore 管线的抽卡单屏（720×1280 内部 / 360×640 unit，46 色板） | 已交接（round 3，88%）；存在未闭合项与字体后未重交接 |
| `docs/card-faces/` | **卡面设计 v15**（v9 厚框基线 + 四角分层 2px 方格菱形钉（无藤蔓）+ 直线分隔无波浪线/水纹；**24 种鱼 R8/SR8/SSR4/UR4 分 6 页 × 4 张**；内部画布 360×640 像素方格网格，含 `cards.js`、`index.html`、`zpix_b64.js`、`fish/` 48 张） | 当前活跃设计真源；预览 `cards-1x/2x/big1/big4/thumbs/pager/all/textproof` 全部重出并自检通过 |
| `docs/gacha-anim/` | **拆包抽卡动画演示 · 历史存档**（pixelcore 引擎 360×640；主站开包已改用 `web/packanim.js`）：`index.html`、`main.js`（含 `?embed=1` 内嵌模式）、`fishdata.js`（24 鱼 4 色遮罩，由 `tools/build_gacha_data.py` 生成）、`zpix_b64.js`、`dist/gacha-anim.html`（build-single 单文件，`web/gacha-stage.html` 即其副本） | 2 种开包方案（A 爆裂撕包 / B 星环翻牌）× 4 档稀有度动效强度；**方案 A 已并入主站抽卡流程**；`node tools/shot_gacha.mjs` 验证并通过；`docs/gacha-anim/DECISIONS.md` 记规格 |
| `docs/ui-mockups/`、`docs/ui-prompts-v5*.md`、`docs/UI设计-稀有度主题与动效规范.html` | 早期 UI 概念稿 / 规范 / 提示词 | 历史存档，非实现真源 |
| `docs/pipeline-audit.md`、`docs/调研报告-技术路线与工作管线.md` | 管线审计、技术路线调研（含抓取管线、PixelCore 评估） | 只读参考 |
| `data/` | 源数据：`fish.json`（755 条）、`fish_clean.json`、`fish_fields.json`、`og.json`、`ref_b64.json`、`cache/*.html` | 静态数据 |
| `assets/ref/` | **24 种**鱼实拍参考素材（`.webp` 原图 + 256 宽透明底抠图 `.s.png`）：主站 10 种 + 卡面扩充 14 种（斑马鱼、孔雀鱼、地图鱼、七彩神仙、白云金丝、三角灯、柠檬灯、月光鱼、珍珠马甲、丽丽鱼、荷兰凤凰、三间鼠、神仙鱼、红尾鲶） | 卡面/主站鱼图的源头（`tools/fetch_peekfish_refs.py` 抓取） |
| `web/fish/` | **24 张** 84×52 精灵 + `sizes.json`（FISH_SPEC v1） | 主站用（卡面 24 种已全量同步） |
| `web/assets/` | 背景 `tank_bg.png`、`card_bg.png`、`pack_bg.png`、`palette.json`、`fonts/zpix.woff2`；**`cards/<id>.png`（24 张 v15 大卡 300×412）、`thumbs/<id>.png`（24 张 v15 缩略卡 68×92）**；**`pack/pack_spin.png`（6×4 帧旋转卡包图集 1440×960）+ `pack_spin.json`**（旧 `atlas.png`/`tank/*`/`net`/`ripple`/`box_*` 已删） | 主站用（卡面由 `export_web_cards.mjs` 导出；卡包图集由 `tools/gen_pack_spin.py` 生成） |
| `tools/` | 44 个文件（43 个脚本 + `new_frag.glsl`：**旋转卡包精灵图集 `gen_pack_spin.py`**、**开包动画预览 `shot_packanim.mjs` + `build_packseq_preview.py`**、素材抓取 `fetch_peekfish_refs.py`、鱼图像素化 `pixelate_fish_cards.py`、卡面截图 `shot_cards.mjs`、预览合成 `build_cards_preview.py`、抽卡动画数据 `build_gacha_data.py`、动画截图 `shot_gacha.mjs`、动画预览合成 `build_gacha_preview.py`、**主站卡面导出 `export_web_cards.mjs`**、**线上审计 `audit-online.mjs` / 线上交互核验 `verify-online.mjs`**、背景量化、精灵/资产生成、验证；`gen_pack_assets.py` 已标 `[历史/勿用]`） | 混有旧管线历史脚本，见 `KNOWLEDGE_GAPS.md` |
| `shots/` | 验证与交付截图（`cards-*.png`、`gacha-*.png/gif`、`pack-*.png`、`bg-*`、**`pack-spin-sheet.png` / `pack-spin.gif`**、**`packseq-{k0..k5,pop,sheet}.png` / `packseq.gif`**、**`ui-pack-{ready,cooling,zero}.png`**、**线上核验 `online-{pack,anim,anim-pop,reveal,dex,tank,quota-cooling,zero,zero-pop,zero-reveal,desktop-pop,desktop-reveal}.png`** 等） | 约 22MB；`_*.png` 临时图（含 `_card00..23.png`、`_gacc_*`、`_ggif_*`）已 ignore |
| `verify.mjs`、`verify_pack.mjs` | 主站冒烟验证（Playwright） | 可用 |
| `.workbuddy/memory/` | 按日工作日志（12-09 ~ 12-15，6 篇，append-only） | 原始时间线 |
| `.learnings/` | 本次审计产出的主题知识库（README / ERRORS / LEARNINGS / STATE_TRACKING / KNOWLEDGE_GAPS） | 新增 |

## 2. 模块现状

| 模块 | 现状 | 验证 / 备注 |
|---|---|---|
| **卡面设计 v15**（活跃） | **内部画布 360×640 像素方格网格（一格=1 美术像素）**；**24 张卡**（R8/SR8/SSR4/UR4）：R 红绿灯/斑马鱼/孔雀鱼/熊猫鼠/白云金丝/三角灯/柠檬灯/月光鱼；SR 暹罗斗鱼/宝莲灯/巧克力娃娃/金鱼/珍珠马甲/丽丽鱼/荷兰凤凰/三间鼠；SSR 红魔鬼/地图鱼/斑马异型/神仙鱼；UR 亚洲龙鱼/七彩神仙/黑白魟/红尾鲶；大卡 300×412 + 缩略卡 **6 页 × 4 张**（`PAGES` / `PAGE_GROUPS`：R 页0-1、SR 页2-3、SSR 页4、UR 页5）+ 分页条（◀▶ + R/SR/SSR/UR 页签（同稀有度多页循环）+ 6 个页码点；←→ 逐张自动翻页、1–4 跳稀有度首页、点击可选）；字体 Zpix 12px 8× 超采样；鱼名 24px 描边+投影；**外框=v9 厚浮雕层叠外框**（rimPaint 9px 高光边 + UR 内 6px 彩虹 + 3px 内暗线 + 斜光底板 + 1px 亮饰线）；**四角=分层 2px 方格菱形主钉 r5 + 副钉 r2（无藤蔓，v15 去除）**；分隔线=1px 细直线 + 菱形组；**无波浪线、画窗无水纹**；SSR 画窗金色；R/SR/SSR 牌填充提亮（`BADGE_FILL`）；UR 镭射；5 字名 `short`（巧克力娃娃→巧克力） | `node tools/shot_cards.mjs` → `[]`（自动断言 24 张/6 页/无缺字/无越界 + 约 20 步交互，合成全部预览）；预览：`cards-2x.png`、`cards-r2-2x.png`、`cards-{sr,sr2,ssr,ur}-2x.png`、`cards-1x.png`、`cards-big1.png`、`cards-big4.png`、`cards-thumbs.png`（1360×688）、`cards-pager.png`（2056×696，六页 3×2）、`cards-all.png`（1936×1736，24 卡 6×4）、`cards-textproof.png`（1000×1372） |
| **抽卡动画 `web/packanim.js`**（当前生效） | **Canvas2D 六镜「捞网 → 搅动 → 出卡」**（720×1280 = 360×640 美术像素×2）：`T={idle:0,appear:0.4,dip:1.0,stir:1.6,peak:2.2,pop:2.56,end:2.82}+HOLD 0.72=3.54s`；① 起手待机（脉冲环）② 捞网右下斜入悬停+残像方点 ③ 入水涟漪/水花/气泡 ④ 绕包椭圆轨道搅动+弧线轨迹 26 点+内圈水纹+网框残像 ⑤ 高潮暖光+16 光核粒子聚拢+气泡爆发+4 涟漪+震屏闪白 ⑥ 卡面 0.26s 弹出放大（0.16→1.05→1.0）+ 放射光（SSR/UR）+ 星芒 6~14 + UR 彩纸 + 扩散环 + 「获得新鱼」DOM 标签；复用 `pack_spin.png`（搅动快速旋转帧）与 `assets/cards/*.png`；稀有度 META 驱动强度；`window.__packAnim.{state,seek,resume,skip}`；点击可跳过 | `node tools/shot_packanim.mjs` → `[]`（界面三态 + 6 关键帧 + 弹出整页 + GIF/总览）；`verify-online.mjs` §3 断言六镜相位表/总时长/画布绘制/标签/揭晓一致 |
| 抽卡动画 docs/gacha-anim（历史） | pixelcore 引擎 360×640：`createApp` + `UiBatch` 整数像素图元 + 自有 Zpix 8× 超采样字体 + 4 色鱼图遮罩；两方案 **A 爆裂撕包**（蓄力→撕口光核/卡包两半飞出→爆闪震屏+光柱+旋转星芒+冲击环→卡面扫光升卡→结果） / **B 星环翻牌**（卡包内吸→光环+卡背展开→横向翻牌→落定）；稀有度 R/SR/SSR/UR → lv1-4（时长、星芒 5/8/12/16、火花 7/13/22/36、冲击环 1/1/2/3、闪白 0.25/0.45/0.70/0.90、震屏 1/2/3/4px、轨道星 0/2/4/6、UR 彩纸雨、SSR/UR 二次闪） | `node tools/shot_gacha.mjs` → `[]`（命中测试 + 2×4×8 关键帧 + 2 条 UR GIF）；产物 `shots/gacha-idle.png`、`gacha-{A,B}-sheet.png`、`gacha-{A,B}-UR.gif`、`gacha-hero-{A,B}.png`；单文件 `docs/gacha-anim/dist/gacha-anim.html` |
| **主站 web/**（v15 卡面 + 旋转卡包待机 + 额度机制 + 六镜开包动画 + 抽卡页 UI 改版） | 4 视图可切换；**24 种鱼**；**抽卡页 UI（金框海蓝 · v15 语言）**：卡池牌匾 `#poolPlaque`「第 1 期卡池 · 淡水鱼」+ 菱形钉 + 6 数据条；舞台四角 `.stc` 金 L 角饰 + 菱形钉；**开启卡包按钮 `.packbtn`（480×138）：5 金珠 + 3 层金浮雕框 + 海蓝竖褶面板 + 迷你卡包徽 + 26px 奶白像素字「开启卡包」+ 副文案「消耗 1 个 · 剩余 N 个」/「卡包已用完 · 先领取额度」**；额度条金框化 + 小号金浮雕「领取 ×5」；`#hint`「轻点按钮 · 捞网出卡」；**抽卡待机：`packstage.js`（Canvas2D 240×240）播放 `pack_spin.png` 24 帧 8fps 自转**；**额度：每 2 分钟领 5 个，领取后 2:00 冷却，到期回满**；**开启 → `#gachaFx` Canvas2D 六镜动画 `packanim.js`（2.8s + 0.72s 落定，点击跳过）→ 揭示页 v15 大卡 600×824**；图鉴 3 列 24 格 v15 缩略卡；水族箱/底栏 84×52 精灵；`#screen` flex 居中 + 视口自适应 | `node tools/audit-online.mjs`（exit 0）+ `node tools/verify-online.mjs`（线上约 37s / 本地预演 23s，exit 0；覆盖资源/首屏+按钮结构/舞台帧推进/额度领取-冷却-刷新/六镜相位表+seek 标签/揭晓/图鉴/水族箱/桌面 1366×768/零卡包老存档；`VERIFY_URL` 可指向本地）；`node tools/shot_packanim.mjs` → `[]` |
| **公开链接（线上）** | https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3 （appId `wbapp_qqDcHXzuQFKgt4rSzOXSWZ`，发布目录 `web/`，`.wbapp_*.genie` 标记）；2026-12-15 23:07 重新发布覆盖（`verified: true`） | 线上核验通过：24 鱼数据 + 24×(card/thumb/fish) 资源全 200；`AQUARIUM · 24 种` / `4/24` / `爆裂开包`；抽中 UR 红尾鲶 `fx A · dur 1.95 · lv4` → 揭示 `card-v15` 600×824 `phractocephalus-hemioliopterus.png`；图鉴 24 格/3 列/owned 5 → `5/24`、新鱼返还卡包 3；水族箱正常；0 console/page/HTTP 错误。**01:40 线上更新**：开包动画换 Canvas2D 六镜「捞网→搅动→出卡」（packanim.js，旧 gacha-stage.html 占位覆盖）+ 抽卡页 UI 改版（牌匾/角饰/新开启按钮/金框额度条）→ 重新发布 `verified:true`、audit/verify 均 `ok:true`。**23:35 线上修复**：桌面小窗口只看到待机玻璃缸（"开启卡包"被裁到屏外，ERRORS W15）→ `fit()` 改为 `unit>=2` 取整数倍、其余等比适配 + 开包握手 6s 看门狗（W16），重新发布并复测通过（含 1366×768 桌面回归） |
| **pixelcore 抽卡屏 ui-tank/** | 世界层 bake（水体圆顶法线+三条光柱；金框/卷草/徽章/卡包/概率面板）→ UI 层 `drawUi` 四态；字体已改 8× 超采样 Zpix（`cjkfont.js`）。3 轮 round 后 `HANDOVER: OK at 88 % (min 40/45)`（round 3）。之后字体修复 + round 4（新计时 min 1/45，lone-px 0.0%，flat 65% 未闭合），**未重拍状态总表、未重新 `--handover`** | `ui-tank/DECISIONS.md`、`ui-tank/shots/LOG.md`、`shots/rounds/r03/sheet.png`、`fix1_textproof.png` |
| **数据/资产** | 源数据 755 条；**主站接入 24 种鱼**（与卡面 24 条一一对应，R8/SR8/SSR4/UR4；统一短名 宝莲灯 / 斑马异型 / 巧克力娃娃）；卡面 24 种；参考素材 24 种；三套鱼图（卡面 fish / 主站 fish 84×52 / 主站 assets/cards+thumbs，见 `LEARNINGS.md` §2.5） | `web/data.js`（24 条完整玩法字段）、`web/fish/sizes.json`（24）、`web/assets/cards|thumbs`（24+24，`tools/export_web_cards.mjs` 导出）、`assets/ref/`、`docs/card-faces/fish/`、`docs/gacha-anim/fishdata.js` |
| **Git** | `main` 分支；`.gitignore` 忽略 `.t0`、`ui-tank/.t0`、`shots/_*.png`、缓存与系统文件 | 初始 `08515f6`；v15 并入主站 + 发布后 `git status` 干净（哈希见 §6） |

## 3. 常用命令

| 目的 | 命令 | 期望 / 备注 |
|---|---|---|
| 卡面截图 + 预览合成（一键） | `node tools/shot_cards.mjs` | stdout `[]`；先断言 `__debug.total=24 / pages=6 / fit=[] / missing=[]` 并跑约 20 步键盘/点击交互（失败写入错误数组），再重写 `cards-2x / cards-r2-2x / cards-{sr,sr2,ssr,ur}-2x / cards-1x` 与 `shots/_card00..23.png`；成功时自动调用 `tools/build_cards_preview.py` 生成 `cards-big1 / cards-big4 / cards-thumbs / cards-pager / cards-all / cards-textproof` |
| 卡面预览合成（单独重跑） | `python tools/build_cards_preview.py` | 依赖 `shots/cards-*.png` 与 `shots/_card00..23.png`；输出尺寸：big1 632×856、big4 1272×1720、thumbs 1360×688、pager 2056×696（六页 3×2）、all 1936×1736（24 卡 6×4）、proof 1000×1372；坐标换算（`canvas_crop` 大卡局部 / `page_crop` 整页绝对）与裁切框集中在脚本顶部常量 |
| 卡面鱼图重生成 | `python tools/pixelate_fish_cards.py` | 读 `assets/ref/<id>.s.png` → 写 `docs/card-faces/fish/big_* / thumb_*`（24 种）；宽度表 `FISH` 在脚本顶部 |
| 参考素材抓取 | `python tools/fetch_peekfish_refs.py <slug> ...` | 写 `assets/ref/<slug>.webp` + `<slug>.s.png`（256 宽），并打印 体长/水温/寿命/原生分布 字段 |
| 抽卡动画数据 | `python tools/build_gacha_data.py` | 解析 `docs/card-faces/cards.js` 的 24 条卡面数据 + 读 `docs/card-faces/fish/big_*.png` → 写 `docs/gacha-anim/fishdata.js`（每鱼 4 色 + 4 张 base64 位图遮罩 + union 剪影） |
| 抽卡动画验证与预览 | `node tools/shot_gacha.mjs` | stdout `[]`；swiftshader 下用 `__px.pause(true)` + `__px.step(1)` + `renderer.captureDataURL('final', scale)`（`captureSettle=false`）抓帧（软件 WebGL 整页截图 3–12s/张，读回约 1–2s/张）；总耗时约 2.5–3 分钟，超过 120s 请后台运行；产物 `shots/gacha-idle.png`、`gacha-{A,B}-sheet.png`、`gacha-{A,B}-UR.gif`、`gacha-hero-{A,B}.png` |
| 抽卡动画单文件（历史） | `node C:/Users/jianpeiyan/.workbuddy/skills/pixelcore/scripts/build-single.mjs docs/gacha-anim/index.html --out docs/gacha-anim/dist/gacha-anim.html` | 仅用于 `docs/gacha-anim/` 历史演示（pixelcore 方案 A/B）；**主站开包已改用 `web/packanim.js`，不要再把它复制回 `web/gacha-stage.html`**（该路径现为废弃占位页） |
| 主站卡面导出（v15 → web） | `node tools/export_web_cards.mjs` | 打开 `docs/card-faces/index.html`，按 `__debug.cards` 逐张 `__debug.select(i)` 导出 `web/assets/cards/<id>.png`（裁 30,18,300,412）与 `web/assets/thumbs/<id>.png`（裁 thumbX,460,68,92）；stdout `[]`；共 24+24 张 |
| 主站精灵同步 | `python tools/unify_fish_spec.py` | 读 `web/data.js` 的 24 种 → 写 `web/fish/<id>.png`（84×52）+ `sizes.json`；`BODY_CM` 表在脚本顶部 |
| 主站验证（本地） | `node verify.mjs`（可加 `?q=` 参数，环境变量 `Q`）；`node verify_pack.mjs` | 0 console/pageerror；关键状态字段通过 |
| 线上审计（文本/资源） | `node tools/audit-online.mjs` | exit 0；先访问分享链接取 Cookie，再拉 index/data/ui/css/packstage/packanim/pack_spin 核 24 鱼/短名/牌匾+角饰+新按钮标记/额度逻辑/六镜动画模块/旧 gacha-stage 占位页 <1KB |
| 线上交互核验（Playwright） | `node tools/verify-online.mjs`（可加 `VERIFY_URL=http://127.0.0.1:8899/index.html` 本地预演） | swiftshader；主流程 360×640@2 + 桌面回归 1366×768@1 + 零卡包老存档场景；线上约 37s / 本地约 23s（建议后台跑）；exit 0 且 `ok:true`；§1 资源（data zh 表/packstage/packanim/pack_spin）→§2 首屏（牌匾/角饰/按钮结构 3 层+5 珠+28×36 徽+26px/额度初始/舞台帧推进）→§2.5 领取 3→8、冷却、到期自动回满→§3 六镜动画（state/相位表/画布绘制/`seek(2.92)` 获得新鱼标签/`skip()`→揭晓并与动画鱼一致）→§4 图鉴→§5 水族箱→§6 桌面（含牌匾/额度/按钮可点 + 动画→揭晓）→§7 零卡包老存档恢复→开包揭晓；写 `shots/online-{pack,anim,anim-pop,reveal,dex,tank,quota-cooling,zero,zero-pop,zero-reveal,desktop-pop,desktop-reveal}.png` |
| 抽卡页 UI + 开包动画预览 | `node tools/shot_packanim.mjs` | 自起临时静态服；stdout `[]`；产出 `shots/ui-pack-{ready,cooling,zero}.png`、`shots/packseq-k0..5.png`、`packseq-pop.png`、48 帧 GIF 帧 → `build_packseq_preview.py` 合成 `packseq-sheet.png`/`packseq.gif`；断言六镜相位表与「获得新鱼」标签 |
| 旋转卡包图集生成 | `python tools/gen_pack_spin.py` | 15 层切片 × 24 视角 → `web/assets/pack/pack_spin.png`（1440×960，6×4 帧，240×240/帧）+ `pack_spin.json`；预览 `shots/pack-spin-sheet.png`、`shots/pack-spin.gif`；stdout 打印 atlas/帧数/补洞数/字节数 |
| 发布到公开链接 | 内置发布工具 `workbuddy_sites_deploy`（`directory = …/水族箱盲盒/web`，`userAskedToPublish: true`，`domainPrefix: aquarium-blind-box`，`entryHtml: index.html`） | 覆盖同一应用（链接不变）；返回 `verified:true`；发布前确保 `web/` 全部落盘，发布后必须跑上面两条线上核验 |
| pixelcore 抽卡屏 round | `CHROME="C:/Users/jianpeiyan/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe" PX_PORT=<port> PX_GPU=swiftshader node ~/.workbuddy/skills/pixelcore/scripts/round.mjs …`（`--start --budget 45 --kind ui`；交接用 `--handover`） | 软件渲染约 3.3 min/轮，**前台运行**；刚改过代码需先补跑 round 再 handover |
| 其它工具 | `tools/*.mjs`（`check_albedo`、`check_v09`、`audit-online`、`verify-online`、`verify-two`、`shot_*` 等） | 多数为某一轮专用，先读文件头再决定是否复用 |

## 4. 验证门禁（DoD）

- **改卡面**：`shot_cards.mjs` 错误 `[]`（含 total/fit/missing/交互断言）→ 重合成预览 → 读 1× `cards-1x.png` + 2× 单卡/四卡对比 + `cards-pager.png`（分页条与 3 张页居中）+ `cards-all.png`（24 卡总览）+ 文字 proof（鱼名/标签/原产地/℃/拉丁名）→ 检查四稀有度主题色、装饰不压字/不出界、投影与缩略卡一致。
- **改主站**：`verify.mjs`、`verify_pack.mjs` 无报错 → 检查视图切换、卡包计数守恒、朝向/布局回归 → 看关键截图；**若发布：发布后 `node tools/audit-online.mjs` 与 `node tools/verify-online.mjs` 均 exit 0，并目检 `shots/online-*.png`（首屏含旋转卡包与额度条 / 动画进行中 / v15 大卡 / 图鉴 / 水族箱 / 冷却态 / 零卡包领取态）**；改舞台/额度/开包动画/抽卡页 UI 后先跑 `node tools/shot_packanim.mjs`（期望 `[]`）并目检 `shots/ui-pack-*.png`、`shots/packseq-sheet.png`，再本地 `VERIFY_URL=http://127.0.0.1:8899/index.html node tools/verify-online.mjs` 预演。
- **改卡面并同步主站**：`shot_cards.mjs` `[]` → `python tools/build_gacha_data.py`（如需动画数据）→ `node tools/export_web_cards.mjs` `[]` →（若改动画 `main.js`）重建单文件并复制 `web/gacha-stage.html` → 本地冒烟 → 发布 → 线上核验两条。
- **改 ui-tank**：跑 round → `lone-px ≤ 1%`、regions ok、0 console/GL error → 再 `--handover`；改动 `main.js` 后必须补跑一轮。
- **通用**：不猜（L1/L2/L3）→ 改完必验证 → 交付写文件路径 + 结果 + 遗留 → 更新 `STATE_TRACKING.md` 与当日 memory 日志。

## 5. 路线与里程碑（与项目目标一致）

1. **M0 调研**（12-09）：技术路线与数据/图片管线 → `docs/调研报告-技术路线与工作管线.md`。
2. **M1 主站原型**（12-09 ~ 12-13）：`web/` 4 视图、pixelcore 接入、性能治理、FISH_SPEC v1、工作区清理 → 可运行。
3. **M2 管线验证**（12-15）：`ui-tank/` 抽卡单屏按 pixelcore 规格→round→交接（88%）；未闭合 `flat 65%`；字体修复待重交接。
4. **M3 卡面定稿**（12-15）：`docs/card-faces/` 最终定为 **v15**（v9 厚浮雕层叠外框 + 2px 方格菱形 + 宝石/圆徽 + 翼耳名牌 + 字体 8× 超采样/名称投影/SSR 金背景/牌提亮；四角只留分层 2px 方格菱形主钉 r5 + 副钉 r2（藤蔓线在 v15 去除）；内部波浪线/画窗水纹已删且分隔线为 1px 直线 + 菱形组；鱼种 **24 种** R8/SR8/SSR4/UR4 分 6 页 × 4 张 + 分页条/页码点；v10–v12 HUD 线框边框、v13 HUD 几何角饰均被否）；预览合成已脚本化并带自动自检（`shot_cards.mjs` 断言 total/pages/fit/missing/交互 + `build_cards_preview.py` 6 张合成图）。
5. **M3.5 抽卡动画试验**（12-15）：`docs/gacha-anim/` 用 pixelcore 引擎做拆包抽卡动画 **2 种方案**（A 爆裂撕包 / B 星环翻牌），R/SR/SSR/UR 四档动效强度；`tools/shot_gacha.mjs` 自动验证 + 对照表 + GIF；build-single 产出单文件 HTML。方案 A 曾并入主站（`?embed=1` iframe）；**2026-12-16 第二轮按《抽卡动画序列 · 捞网→搅动→出卡》示意图重做为 Canvas2D 六镜 `web/packanim.js`（2.8s + 0.72s 落定），旧 iframe 退役**；同时完成抽卡页 UI 改版与「开启卡包」按钮重做（`LEARNINGS.md` §2.10）。
6. **M4 主站换装 + 线上同步**（12-15 完成第一版；12-16 追加待机动画重做 + 额度机制）：主站 `web/` 接入 v15 卡面 PNG（大卡 + 图鉴缩略卡）、24 种鱼、方案 A 爆裂开包动画，并**重新发布到公开链接**（同一链接覆盖）。下一步三屏统一（**内部画布 360×640 像素方格网格**，一格 = 1 美术像素）仍待做：抽卡/图鉴/水族箱逐步从 `web/` 原型样式迁到 v15 卡面语言（`ui-tank/` 为历史产物）。
7. **M5 内容扩容**：卡面 24 种 = 主站 24 种 → MVP 60–100 种（源数据 755 条）；每次发布前核对线上版本（`audit-online` + `verify-online`）。**12-16 已上线**：抽卡待机改为精灵堆叠 3D 旋转卡包（`gen_pack_spin.py` + Canvas2D `packstage.js`）；卡包额度每 2 分钟可领 5 个（领取后 2:00 冷却、到期自动回满、零卡包引导）。

## 6. Git 基线记录

- `08515f6` chore: initial import of aquarium blind-box project baseline（2026-12-15，655 files：web/ ui-tank/ data/ assets/ docs/ tools/ shots/ verify*.mjs .workbuddy/）。
- 忽略规则：`.t0`、`ui-tank/.t0`、`shots/_*.png`、`__pycache__/`、`node_modules/`、系统文件、`*.tmp`。
- `c3b3293` docs: add self-evolution pitfall audit knowledge base（`.learnings/` 五份文档 + 当日日志）。
- 后续提交：`a702369` chore(tools): automate card preview composition + record 360x640 canvas grid decision（= v9 卡面快照）；`aa1fc40` v10 → `a4dc522` v11 → `54ae525` v12 → `77abc15` revert(card-faces): roll back border and visuals to v9 (a702369)。
- v13 提交：`d1f6e66` feat(card-faces): v13 remove vines/wave lines, HUD geometric corners, expand cards to 14 fish with paged thumbnails（`docs/card-faces/` v13 + 14 种 `fish/` + 4 种新参考素材 + `tools/fetch_peekfish_refs.py` + `shot_cards.mjs`/`build_cards_preview.py` 自检与预览扩展 + 预览图 + `.learnings/` 同步）。
- v14 提交：`975c08f` revert(card-faces): v14 restore v9 corner ornament (diamond studs + vine curls); drop v13 HUD corners（四角回退 v9 纹样，保留 v13 直线分隔/无水纹/14 鱼分页；大卡左上/右上 64×64 与 `a702369` diff=0）。
- v15 + 抽卡动画提交：`a6d6240` feat(card-faces): v15 remove vines, expand to 24 fish / 6 pages; add pixelcore gacha animation demo（卡面 v15 去藤蔓、24 鱼 6 页、`docs/gacha-anim/` 两方案动画 + 单文件 `dist/gacha-anim.html`、`tools/build_gacha_data.py` / `shot_gacha.mjs` / `build_gacha_preview.py`、10 种新参考素材与 48 张鱼图、预览 `shots/gacha-*`、`.learnings/` 同步）。
- **v15 并入主站 + 发布提交：`08fd870`** feat(web): adopt v15 card faces, 24 fish, and plan-A burst gacha animation; publish online（`web/data.js` 24 鱼、`web/fish/` 24 精灵、`web/assets/cards|thumbs` 24+24、`web/gacha-stage.html`（embed 单文件副本）、`web/index.html|ui.js|ui.css`（方案 A 爆裂开包 iframe + v15 卡面/图鉴 + 布局修复）、`tools/export_web_cards.mjs`（新）/ `audit-online.mjs` / `verify-online.mjs`（重写）/ `unify_fish_spec.py`、`docs/card-faces/cards.js`（`__debug.cards`）与 `docs/gacha-anim/main.js`+dist（EMBED 模式）、`shots/online-*.png`（删旧 `online-check.png`）、`.learnings/` + 当日日志）。
  - 发布记录：2026-12-15 23:07 `workbuddy_sites_deploy`（directory `web/`，userAskedToPublish，domainPrefix `aquarium-blind-box`，entryHtml `index.html`）→ `verified:true`；链接 https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3 （未变）。
  - 线上核验：`node tools/audit-online.mjs` → `ok:true`（exit 0）；`node tools/verify-online.mjs` → `ok:true`（exit 0，约 35s；抽中 UR 红尾鲶：fx A / dur 1.95 / lv4 → 揭示 v15 卡 600×824；图鉴 24 格 3 列 owned 5；水族箱正常；0 错误）。
- **线上修复提交：`309f9f1`** fix(web): fit canvas to any viewport; add gacha-ready watchdog（`web/index.html` `fit()` 适配任意视口、`web/ui.js` 开包握手 6s 看门狗 + `frame.onerror`、`tools/verify-online.mjs` §6 桌面 1366×768 回归、`shots/online-desktop-reveal.png`、`.learnings/` ERRORS W15/W16 + LEARNINGS §2.7 + STATE_TRACKING + 日志）。
  - 复测：2026-12-15 23:30 重新发布 `verified:true` → `audit-online.mjs` `ok:true`；`verify-online.mjs` `ok:true`（44s，含桌面回归：scaler `[467,0,432,768]`、btn `[568,672,230,71]`、`hit:'packBtn'`、scale 0.6、揭示 `trichogaster-lalius.png` rect `[503,117,360,494]` 在屏内）。
- **旋转卡包待机 + 卡包额度提交：`53fe9d7`** feat(web): sprite-stacked rotating card pack stage + pack quota (5 / 2min)（`tools/gen_pack_spin.py` + `web/assets/pack/pack_spin.png|json` + `web/packstage.js` Canvas2D 重写 + `web/ui.js|index.html|ui.css` 额度条/冷却/零卡包引导 + 清旧舞台图集 + `tools/audit-online.mjs|verify-online.mjs` 扩展 + 预览/线上截图 + `.learnings/` 与 `memory/2026-12-16.md`）。
  - 发布与复测：2026-12-16 00:40 `workbuddy_sites_deploy` → `verified:true`（链接不变）；`audit-online.mjs` `ok:true`；`verify-online.mjs` `ok:true`（62s，fails `[]`：舞台帧 19→1/clock 8.45→9.25、领取 3→8、冷却 02:00→01:59、模拟到期自动回满+toast、抽中 SR 巧克力娃娃、揭晓 packN 7、图鉴 owned 5/hudPack 8、桌面含额度条、零卡包老存档 → 领取 0→5 → 抽中 SR 丽丽鱼 揭晓 rect `[30,98,300,412]` packN 4）。
