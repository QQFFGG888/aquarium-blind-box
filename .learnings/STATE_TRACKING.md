# 项目状态追踪 STATE_TRACKING

> 更新：2026-12-15 19:10　版本控制：git 仓库已初始化（基线 commit `08515f6`，655 files，见文末）
> 项目目标见 `README.md`（保持原样，未在审计中改变）。每次任务收工后更新本文件的状态与时间戳。

## 1. 目录地图

| 路径 | 角色 | 状态 |
|---|---|---|
| `web/` | 可运行主站原型（抽卡 / 揭示 / 图鉴 / 水族箱 4 视图 `v-pack` `v-reveal` `v-dex` `v-tank`） | 可运行；10 种鱼；WebGL2 pixelcore + Canvas2D 降级 |
| `ui-tank/` | pixelcore 管线的抽卡单屏（720×1280 内部 / 360×640 unit，46 色板） | 已交接（round 3，88%）；存在未闭合项与字体后未重交接 |
| `docs/card-faces/` | **卡面设计 v9**（已回退至 `a702369`；R/SR/SSR/UR，内部画布 360×640 像素方格网格，含 `cards.js`、`index.html`、`zpix_b64.js`、`fish/`） | 当前活跃设计真源；预览已重出（与参考截图逐像素一致） |
| `docs/ui-mockups/`、`docs/ui-prompts-v5*.md`、`docs/UI设计-稀有度主题与动效规范.html` | 早期 UI 概念稿 / 规范 / 提示词 | 历史存档，非实现真源 |
| `docs/pipeline-audit.md`、`docs/调研报告-技术路线与工作管线.md` | 管线审计、技术路线调研（含抓取管线、PixelCore 评估） | 只读参考 |
| `data/` | 源数据：`fish.json`（755 条）、`fish_clean.json`、`fish_fields.json`、`og.json`、`ref_b64.json`、`cache/*.html` | 静态数据 |
| `assets/ref/` | 10 种鱼实拍图（`.webp` + 抠图 `.s.png`） | 卡面/主站鱼图的源头 |
| `web/fish/` | 10 张 84×52 精灵 + `sizes.json`（FISH_SPEC v1） | 主站用 |
| `web/assets/` | 背景 `tank_bg.png`、`card_bg.png`、`pack_bg.png`、`palette.json`、`fonts/zpix.woff2` 等 | 主站用 |
| `tools/` | 36 个文件（35 个脚本 + `new_frag.glsl`：鱼图像素化、卡面截图、预览合成、背景量化、精灵/资产生成、验证） | 混有旧管线历史脚本，见 `KNOWLEDGE_GAPS.md` |
| `shots/` | 验证与交付截图（`cards-*.png`、`pack-*.png`、`bg-*` 等） | 16MB；`_*.png` 临时图已 ignore |
| `verify.mjs`、`verify_pack.mjs` | 主站冒烟验证（Playwright） | 可用 |
| `.workbuddy/memory/` | 按日工作日志（12-09 ~ 12-15，6 篇，append-only） | 原始时间线 |
| `.learnings/` | 本次审计产出的主题知识库（README / ERRORS / LEARNINGS / STATE_TRACKING / KNOWLEDGE_GAPS） | 新增 |

## 2. 模块现状

| 模块 | 现状 | 验证 / 备注 |
|---|---|---|
| **卡面设计 v9**（活跃，已回退至 `a702369`） | **内部画布 360×640 像素方格网格（一格=1 美术像素）**；4 张卡：R 红绿灯 / SR 暹罗斗鱼 / SSR 红魔鬼 / UR 亚洲龙鱼；大卡 300×412 + 4 缩略卡；字体 Zpix 12px 8× 超采样；鱼名 24px 描边+投影；**边框=厚浮雕层叠外框**（rimPaint 9px 高光边 + UR 内 6px 彩虹 + 3px 内暗线 + 斜光底板 + 1px 亮饰线；2px 方格分层菱形角钉/边中点/牌侧钉；四角藤蔓卷须；波浪线分隔线 + 画窗底部水纹；切角信息盒）；SSR 画窗金色；R/SR/SSR 牌填充提亮（`BADGE_FILL`）；UR 镭射；**v10–v12 HUD 边框改造已全部作废回退** | `node tools/shot_cards.mjs` → `[]`（自动合成全部预览）；预览：`shots/cards-2x.png`、`cards-{sr,ssr,ur}-2x.png`、`cards-1x.png`、`cards-big1.png`、`cards-big4.png`、`cards-thumbs.png`、`cards-textproof.png`；`shots/cards-1x.png` 与用户认可截图逐像素一致 |
| **主站 web/** | 4 视图可切换；卡包/抄网/揭晓/卡面摇摆/图鉴观察盒/水族箱；卡包补给防死锁；单例 shine；离开水族箱释放 context；软渲染走 Canvas2D；修复后 swiftshader 实测 ≈60fps | `node verify.mjs`（本地 8899 端口静态服 + Chrome）；`node verify_pack.mjs`（file:// + 截图 `shots/pack-*.png`）；`node tools/verify-economy.mjs` 等 |
| **pixelcore 抽卡屏 ui-tank/** | 世界层 bake（水体圆顶法线+三条光柱；金框/卷草/徽章/卡包/概率面板）→ UI 层 `drawUi` 四态；字体已改 8× 超采样 Zpix（`cjkfont.js`）。3 轮 round 后 `HANDOVER: OK at 88 % (min 40/45)`（round 3）。之后字体修复 + round 4（新计时 min 1/45，lone-px 0.0%，flat 65% 未闭合），**未重拍状态总表、未重新 `--handover`** | `ui-tank/DECISIONS.md`、`ui-tank/shots/LOG.md`、`shots/rounds/r03/sheet.png`、`fix1_textproof.png` |
| **数据/资产** | 源数据 755 条；已接入 10 种鱼；卡面用 4 种；两套鱼图规格（见 `LEARNINGS.md` §2.5） | `web/data.js`（10 条完整玩法字段）、`web/fish/sizes.json` |
| **Git** | `main` 分支；`.gitignore` 忽略 `.t0`、`ui-tank/.t0`、`shots/_*.png`、缓存与系统文件 | 初始 `08515f6`；`git status` 干净（本目录文档提交为第二个 commit） |

## 3. 常用命令

| 目的 | 命令 | 期望 / 备注 |
|---|---|---|
| 卡面截图 + 预览合成（一键） | `node tools/shot_cards.mjs` | stdout `[]`；重写 `cards-2x / cards-{sr,ssr,ur}-2x / cards-1x`；成功时自动调用 `tools/build_cards_preview.py` 生成 `cards-big1 / cards-big4 / cards-thumbs / cards-textproof`（失败会写入错误数组，不输出半成品合成图） |
| 卡面预览合成（单独重跑） | `python tools/build_cards_preview.py` | 仅依赖 `shots/cards-*.png` 已有截图；输出尺寸：big1 632×856、big4 1272×1720、thumbs 1364×428、proof 1000×720；坐标换算与裁切框集中在脚本顶部常量 |
| 卡面鱼图重生成 | `python tools/pixelate_fish_cards.py` | 读 `assets/ref/<id>.s.png` → 写 `docs/card-faces/fish/`；宽度表 `FISH` 在脚本顶部 |
| 主站验证 | `node verify.mjs`（可加 `?q=` 参数，环境变量 `Q`）；`node verify_pack.mjs` | 0 console/pageerror；关键状态字段通过 |
| pixelcore 抽卡屏 round | `CHROME="C:/Users/jianpeiyan/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe" PX_PORT=<port> PX_GPU=swiftshader node ~/.workbuddy/skills/pixelcore/scripts/round.mjs …`（`--start --budget 45 --kind ui`；交接用 `--handover`） | 软件渲染约 3.3 min/轮，**前台运行**；刚改过代码需先补跑 round 再 handover |
| 其它工具 | `tools/*.mjs`（`check_albedo`、`check_v09`、`audit-online`、`verify-online`、`verify-two`、`shot_*` 等） | 多数为某一轮专用，先读文件头再决定是否复用 |

## 4. 验证门禁（DoD）

- **改卡面**：`shot_cards.mjs` 错误 `[]` → 重合成预览 → 读 1× `cards-1x.png` + 2× 单卡/四卡对比 + 文字 proof（鱼名/标签/原产地/℃/拉丁名）→ 检查四稀有度主题色、装饰不压字/不出界、投影与缩略卡一致。
- **改主站**：`verify.mjs`、`verify_pack.mjs` 无报错 → 检查视图切换、卡包计数守恒、朝向/布局回归 → 看关键截图。
- **改 ui-tank**：跑 round → `lone-px ≤ 1%`、regions ok、0 console/GL error → 再 `--handover`；改动 `main.js` 后必须补跑一轮。
- **通用**：不猜（L1/L2/L3）→ 改完必验证 → 交付写文件路径 + 结果 + 遗留 → 更新 `STATE_TRACKING.md` 与当日 memory 日志。

## 5. 路线与里程碑（与项目目标一致）

1. **M0 调研**（12-09）：技术路线与数据/图片管线 → `docs/调研报告-技术路线与工作管线.md`。
2. **M1 主站原型**（12-09 ~ 12-13）：`web/` 4 视图、pixelcore 接入、性能治理、FISH_SPEC v1、工作区清理 → 可运行。
3. **M2 管线验证**（12-15）：`ui-tank/` 抽卡单屏按 pixelcore 规格→round→交接（88%）；未闭合 `flat 65%`；字体修复待重交接。
4. **M3 卡面定稿**（12-15）：`docs/card-faces/` 最终定为 **v9**（v10–v12 的 HUD 线框边框改造被用户否决并整体回退至 `a702369`：厚浮雕层叠外框 + 2px 方格菱形 + 藤蔓卷须 + 波浪线 + 宝石/圆徽 + 翼耳名牌；字体 8× 超采样/名称投影/SSR 金背景/牌提亮保留）；预览合成已脚本化（`tools/build_cards_preview.py`，由 `shot_cards.mjs` 自动调用）。
5. **M4 三屏扩展（下一步）**：**内部画布已定：360×640 像素方格网格（360 列 × 640 行，一格 = 1 美术像素；非物理分辨率，显示按整数倍放大）**。以 v9 卡面语言统一实现 抽卡 / 图鉴 / 水族箱（取代 `ui-tank` 细像素方案，并与 `web/` 原型合流）。
6. **M5 内容扩容与发布**：10 种 → MVP 60–100 种（规划 755）；发布前核对线上版本。

## 6. Git 基线记录

- `08515f6` chore: initial import of aquarium blind-box project baseline（2026-12-15，655 files：web/ ui-tank/ data/ assets/ docs/ tools/ shots/ verify*.mjs .workbuddy/）。
- 忽略规则：`.t0`、`ui-tank/.t0`、`shots/_*.png`、`__pycache__/`、`node_modules/`、系统文件、`*.tmp`。
- `c3b3293` docs: add self-evolution pitfall audit knowledge base（`.learnings/` 五份文档 + 当日日志）。
- 后续提交：`tools/build_cards_preview.py` 入库并使 `shot_cards.mjs` 一键化；同步记录「内部画布 360×640 像素方格网格」决策（`.learnings/` 更新 + 当日日志）。
