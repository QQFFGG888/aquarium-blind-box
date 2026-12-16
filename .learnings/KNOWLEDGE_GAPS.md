# 未决问题与知识缺口 KNOWLEDGE_GAPS

> 更新：2026-12-16 01:50　用法：排期/接手前看 §1–2；提出新方案前先查 §3，避免重复调研或重走被否路线。
> 置信度分级：L1 需查项目细节 ｜ L2 需查外部来源 ｜ L3 完全不知道，需研究。

---

## 1. 技术债 / 未闭合项

| 项 | 现状 | 建议动作 |
|---|---|---|
| `ui-tank/` 未闭合指标 | round 多轮后 `flat 65% vs 22%`（水体静区偏大）仍差；字体修复后只跑了 round 4（新计时 min 1/45），**未重拍状态总表、未重新 `--handover`** | 若继续该路线：重跑一轮 round → 更新 `ui_states.png` 等 → `--handover`；若按 M4 用卡面 v15 语言重写，则冻结为历史验证产物（保留 DECISIONS/LOG 可追溯）。 |
| 无自动化回归测试 | 朝向类 bug 回归过两次；**卡面侧已有断言**（`shot_cards.mjs`：total=24、缺字 `missing=[]`、文字越界 `fit=[]`、约 20 步键盘/点击交互）；**线上已有** `audit-online.mjs` + `verify-online.mjs`（v15 卡面 / 方案 A / **旋转卡包舞台帧推进 / 卡包额度领取-冷却-到期刷新 / 零卡包老存档恢复** / 24 图鉴 / 水族箱 / 桌面 1366×768 适配）；本地 `web/` 浮卡弹层/详情仍靠截图目检 | 可把浮卡弹层与 `#sheet` 点击纳入本地断言；平台**真实 2 分钟等待**未自动跑（验证用把 `S.qAt` 拨到过去模拟到期），发版前可做一次 2 分钟真实等待手测。 |
| 14/16px 中文缺位 | Zpix 仅 12px 网格有效；14/16px 覆盖率分数发糊 → 现全部改 12px / 24px | 若确实需要中间字号：换用带 16px 点阵的字库（需评估一致性/体积）或整屏采用 12/24 两档（当前已如此）。 |
| 三套 UI 资产路径合流中 | `web/` 已接入 v15 卡面大卡/缩略卡与方案 A 动画（卡面/图鉴/揭示用 v15 PNG；抽卡舞台待机、水族箱、底栏仍是 pixelcore WebGL 与 84×52 精灵；顶栏/导航/按钮仍是 `web/` 原型 CSS）。`ui-tank/` 为 720×1280 抽卡细像素历史产物；`docs/card-faces/` 为 360×640 卡面设计真源 | M4 把三屏 UI 外壳（顶栏/导航/按钮/水族箱框）统一到 v15 卡面语言（360×640 像素方格网格）；`web/` 现有 `packstage.js`/`cardshine.js` 的旧卡面路径可在替换后清理 |
| 发布部署流程 | **发布**：内置工具 `workbuddy_sites_deploy` 覆盖同一应用（链接不变）；**只覆盖同名文件、不删除服务器旧文件**（删资源要放 <1KB 占位页覆盖，ERRORS W22）；**发布后核验已脚本化**：`audit-online.mjs` + `verify-online.mjs`（2026-12-16 01:40 线上与本地同步，均通过）；无版本号/构建戳，回滚只能重发旧目录 | 可加 `?v=` 构建戳或 `version.json` 并在 `verify-online` 里断言；保留上一版 `web/` 快照以便回滚（git 历史可 checkout 旧 commit 重新发布） |
| 内容量 | 主站 **24 种** = 卡面 24 种（`web/data.js`、`web/fish/`、`web/assets/cards|thumbs`、`assets/ref/`、`docs/card-faces/fish/`）；源数据 755 条；MVP 规划 60–100 种 | 抓取/转绘管线已有（`fetch_peekfish_refs.py` / `unify_fish_spec.py` / `pixelate_fish_cards.py` / `build_gacha_data.py` / `export_web_cards.mjs`），但逐种抠图/转绘/验收是人工成本瓶颈；加鱼清单见 `LEARNINGS.md` §5 末尾 |
| 背景偏色 | 源图 G=127 > B=99，渲染后饱和度约 -25%；用户此前要求暂缓 | 需要时再做通道校正；当前不改。 |
| 工具脚本历史包袱 | `tools/` 39 个脚本（含新增 `fetch_peekfish_refs.py`、`build_cards_preview.py`、`build_gacha_data.py`、`shot_gacha.mjs`、`build_gacha_preview.py`），多个背景量化/重绘脚本来自被否路线，无弃用标注 | 建 `tools/README` 或在文件头标 `[历史/勿用]`，防止误用旧管线覆盖现行资源。 |
| 移动端真机性能未测 | 只在桌面 headless Chrome / swiftshader 测过（60fps 为桌面软件渲染实测） | 发布前在目标手机 WebView 实测 4 视图帧率、内存、context 数；Canvas2D 降级路径也要覆盖。 |

---

## 2. 待确认问题（下次动手前先问）

| 问题 | 级别 | 备注 |
|---|---|---|
| M4 是否直接以卡面 v15 为唯一样式重写抽卡/图鉴/水族箱三屏，并替换 `ui-tank` 抽卡屏？ | L1 | 内部画布已定 360×640 像素方格网格（2026-12-15）；仍需用户确认进入 M4 的范围与是否保留 `ui-tank` 为历史产物。 |
| 下一批鱼种优先级 / 目标数量（60–100 中先做哪些）？ | L1 | 涉及 `assets/ref` 抓取与转绘排期；现主站/卡面/动画均为 24 种。 |
| 图鉴 / 水族箱两页的外壳（标题/操作区/底栏）是否继续统一到 v15 金框海蓝语言与 360×640 网格？ | L1 | 抽卡页已于 12-16 完成改版（牌匾/角饰/新开启按钮/金框额度条）；图鉴与水族箱页外壳仍是旧样式（卡面/缩略卡/立绘已 v15）。 |

---

## 3. 已确认结论（勿重复调研 / 勿重提）

| 议题 | 结论 | 依据 |
|---|---|---|
| **内部画布尺寸** | **360×640**，指排列像素方格的**网格尺寸**（360 列 × 640 行，一格 = 1 美术像素），不是物理分辨率；显示按整数倍最近邻放大（2× 输出即 720×1280 像素）。与 `ui-tank` 的 720×1280 内部 + unit 2 是同一 360×640 网格。 | 用户 2026-12-15 确认（M4 决策）；`LEARNINGS.md` §2.1 |
| **卡面预览流程** | `node tools/shot_cards.mjs` 已整合 `tools/build_cards_preview.py`（截图成功后自动合成 `cards-big1 / big4 / thumbs / pager / all / textproof`），并在截图前自动断言 24 张 / 6 页 / 无缺字 / 无文字越界 / 约 20 步交互；脚本可单独运行。 | 2026-12-15 落地并验证（v15 下 `[]` 通过） |
| **抽卡动画预览流程** | `node tools/shot_gacha.mjs`：暂停+单步驱动命中测试（切方案/稀有度/点卡包/重播）→ 2 方案 × 4 稀有度 × 8 关键帧 + 2 条 UR GIF 帧（用 `renderer.captureDataURL('final', scale)` + `captureSettle=false`，软件 WebGL 整页截图 3–12s/张太慢）→ `build_gacha_preview.py` 合成对照表与 GIF；单文件由 pixelcore `build-single.mjs` 生成。 | 2026-12-15 验证 |
| **卡面边框语言（v15，当前）** | 以 v9 厚浮雕层叠外框为基线（`rimPaint` 9px 高光边 + UR 6px 彩虹 + 3px 内暗线 + 斜光底板 + 1px 亮饰线；2px 方格分层菱形钉；宝石徽章/圆徽；翼耳名牌；SSR 金色画窗、RARITY/BADGE_FILL/UR 镭射、Zpix 8× 超采样、名称投影均保留）；**四角 = 分层 2px 方格菱形主钉 r5 + 副钉 r2，无藤蔓**（v15 去除藤蔓线）；**无内部波浪线/画窗水纹**，分隔线为 1px 细直线 + 菱形组。v10–v12 HUD 线框边框、v13 HUD 几何角饰、v14 曾恢复的藤蔓卷须均已作废删除。 | 用户 2026-12-15 四轮确认：回退 v9 → v13 换四角 HUD 纹样 → v14 回退 v9 四角 → v15「去除藤蔓线」；`LEARNINGS.md` §2.4、`ERRORS.md` C2 / C12–C15 |
| **RotSprite** | 可实现，但对「照片/设计图光栅化」无益且与 pixelcore 法则 2/3/1/9 冲突（搬运像素、不计算光）；只适合离线生成精灵的旋转帧（Scale2x/EPX 放大 8× → 8× 下最近邻旋转 → 按块降采样）。**不进主链路**。 | 2026-12-15 对话结论 |
| 软件 WebGL 点光源 | 全屏点光（半径 210 / 130，soft 与否）会让页面 60s 无响应 → 删本地灯，用反照率 ramp 阶差做光晕。 | `ui-tank/DECISIONS.md`、`ERRORS.md` R2 |
| Zpix 用法 | 12px 原生网格直接渲染 + alpha 二值化必粘连；必须 96px 8× 超采样后按 8×8 块覆盖率 ≥0.5 取 1-bit；14/16px 非网格必糊；`m/w` 需自建 5×7 覆盖；`℃` 用单字。 | `ERRORS.md` F2–F5、`docs/card-faces/cards.js` |
| 参考图与贴图 | 参考图只能量尺寸/比例/密度/色彩情绪，不能当贴图；量化照片、AI 图降采样、直接当底图、描图、flood-fill 抠贴图五条路线全部被否。 | `docs/pipeline-audit.md` |
| 已被否的美术路线 | 代码手绘整场景；分材质切带；剪影多边形简化+内部三阶；在已有底图上叠程序化草叶；CSS 渐变伪造材质；高饱和卡通；全灰暗板岩；v8 堆叠装饰；v10–v12 的 HUD 线框边框（细线 / 粗像素 / 单圈粗描边均被否，已回退 v9；勿再以 HUD 线框替换 v9 外框）；v13 后勿再加回正弦波浪线 / 画窗水纹；v13 的 HUD 几何角饰、v14 的藤蔓卷须均被否（v15 四角只留菱形钉），勿再替换四角纹样。 | `ERRORS.md` C1–C2 / C12–C15 / P8、`LEARNINGS.md` §2.4 / §3 |
| Remotion | 需 React + bundler，会破坏「双击即开」零构建静态站 → 改原生确定性 frame→state 时间轴 + WebGL2 精灵堆叠（效果等价）。如坚持 Remotion 需另做打包版。 | 12-12 日志第 2 轮 |
| 性能定论 | 6 次抽卡后卡顿主因是 WebGL context 泄漏（上限约 16）；离开水族箱掉 0.2fps 因旧 canvas 仍参与合成 → 丢 context + 换节点恢复 60fps；软光栅瓶颈是填充率不是特效开关。 | 12-12 日志第九轮 |
| PixelCore 定位 | 已 vendored 到 `web/engine` 与官方 v0.2.0 一致；本地技能装在 `C:/Users/jianpeiyan/.workbuddy/skills/pixelcore`；调研阶段曾判「不进主链路」，后续作为 UI 验证管线（`ui-tank/`）使用并完成交接。 | 12-12 日志第十二轮、`docs/调研报告…` §4.1、`docs/pipeline-audit.md` |
| 主站接入与发布（2026-12-15 定） | 主站 `web/` = v15 卡面 PNG（`assets/cards` 300×412、`assets/thumbs` 68×92，`export_web_cards.mjs` 导出）+ 24 种鱼（`data.js` 24 条、`fish/` 84×52 24 张）+ **方案 A 爆裂开包**内嵌（`web/gacha-stage.html?embed=1` iframe，`gacha-ready → gacha-play(fx:'A', rar, fish) → gacha-done`，点击画面跳过）；公开链接不变：`https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3`（appId `wbapp_qqDcHXzuQFKgt4rSzOXSWZ`，发布目录 `web/`），发布后必须跑 `audit-online.mjs` + `verify-online.mjs`（均 exit 0）。 | 用户 2026-12-15「采用第一种爆裂开包方案。将本地更新内容并入公开链接」；`LEARNINGS.md` §2.7、`ERRORS.md` W11–W14 |
| 待机舞台与卡包额度（2026-12-16 定） | 抽卡页待机 = **精灵堆叠 3D 旋转卡包**：15 层切片精灵（背封面/金箔边芯+立体金珠/正封面）× 24 视角（15° 步进、俯仰 13°）→ `web/assets/pack/pack_spin.png`（6×4 帧 240×240，由 `tools/gen_pack_spin.py` 生成），`web/packstage.js` 改用 Canvas2D 8fps 播放（旧 WebGL 玻璃缸/抄网图集与 `TANK_ATLAS` 已删）。**卡包额度**：`QUOTA_MAX=5`、`QUOTA_MS=2min`，领取后进入 2:00 冷却、到期自动回满；零卡包时置灰开包按钮 + 高亮「领取 ×5」+ toast 引导；移除旧自动补 1 包兜底（保留新鱼 +1）。 | 用户 2026-12-16 要求；`LEARNINGS.md` §2.8/§2.9、`ERRORS.md` W17–W19/P10 |
| 开包动画与抽卡页 UI（2026-12-16 第二轮定） | 开包动画 = **Canvas2D 六镜「捞网 → 搅动 → 出卡」`web/packanim.js`**（720×1280=360×640×2；六镜 0/0.4/1.0/1.6/2.2/2.56s + 落定 0.72s = 3.54s；复用 pack_spin 图集与 v15 卡面 PNG；稀有度 META 驱动强度；点击跳过；`__packAnim.seek` 确定性抓帧）。抽卡页 UI = 金框海蓝（v15 卡框/卡包语言）：牌匾「第 1 期卡池 · 淡水鱼」、四角金 L 角饰 + 菱形钉、**新开启按钮（5 金珠 + 3 层金浮雕框 + 海蓝竖褶面板 + 迷你卡包徽 + 26px 奶白字）**、金框额度条 + 小号金浮雕「领取 ×5」。只借鉴示意图的序列结构与信息架构，不采用其细青绿线框 HUD 按钮/旧米黄按钮；旧 pixelcore iframe（gacha-stage.html）退役为占位页。 | 用户 2026-12-16 消息（参考 anim_sequence_hd.png，「当前按钮与示意图按钮都不契合整体 UI」）；`LEARNINGS.md` §2.10、`ERRORS.md` W20–W23/P12 |
| 软包卡包 v2 + 新配色 + 揭示页收尾（2026-12-16 第三轮定） | 卡包 = **枕形鼓包软包 v2**（`gen_pack_spin.py`：切片 104×148、`TMAX=8`→17 层、上下 8px 周期锯齿奶白封口、青绿主体 + 珊瑚鱼徽、图集 72KB；旧的 15 层金框方盒作废）。配色彻底弃金+海蓝改为 **青绿/奶白/珊瑚橙**：开启按钮 = 上下奶白锯齿封口 + 青绿浮雕框 + 奶白竖褶面板 + 迷你软包徽（34×46）；牌匾/四角/额度条 = 奶白框 + 珊瑚菱钉；领取按钮 = 珊瑚橙；揭示页删「查看卡片」、`#btnNext` 420×90 青绿底奶白字 + 珊瑚底线、`#cardSlot .card.card-v15 { animation:none }` + 揭示卡面与动画落定帧重合 `(60,156,600,824)`。 | 用户 2026-12-16 第三轮消息（删查看卡片/放大收好卡片/去重浮出/锯齿软包/不要金+蓝）；`LEARNINGS.md` §2.11、`ERRORS.md` W24–W26 + P13、提交 `298eecc` |
| 深海蓝主题 + 图鉴 4 列裸卡 + 背景动效延续 + 动画不遮 UI（2026-12-16 第四轮定） | 主题由青绿改为**深海蓝**（`SEA` 色板 deep (8,22,44)…light (120,196,232)，`#1e5f94/#164a78/#4aa0d2/#a8dcf5` + 奶白 + 珊瑚橙；卡包图集 `palette: ocean-cream-coral`）。图鉴 `#dex` 4 列、`.dx` 无底色块/边框/内边距（裸卡 136×184 间距 24）。揭示页：`packanim` 落定后进入 ambient 待机（promise resolve 但循环以约 30fps 继续画背景光柱/微粒/放射光/星芒），揭示页 `.fx-bg` 透明叠在画布上，点「收好卡片」或 `showView(v!==reveal)` 调 `stopGachaFx()` 才停止。`#gachaFx` 仅覆盖 `y≥122`（画布 top −122 保持 720×1280 坐标），顶栏/导航始终可见可点。 | 用户 2026-12-16 第四轮消息（去绿 / 图鉴 4 列裸卡 / 背景动效延续 / 动画不遮 UI）；`LEARNINGS.md` §2.12、`ERRORS.md` W27–W29、提交 `ed5401c` |
| 顶部信息栏改版上线 + 开包即结算 + 等级菱点（2026-12-16 第五轮定） | 新顶部信息栏 `#topbar`（720×122，卡框铭牌）：宝石徽章 + **放大标题名牌 236×50 / 36px Zpix** + 竖向饰线 + 信息盒（卡包 100 带珊瑚条/零态 `.alert`、图鉴 124 带 `/24` + 2px 进度条 `#dexFill`、等级 96 带 3 颗 6px 菱点 `#lvPips` = `S.opened % 3`）+ 三枚缎带页签（激活上浮 + 8×8 菱钉 + 珊瑚底线）；旧 `.brand/.sub/.stat/.ico-*` 删除。**开包即结算**：`openPack` 立即 `packs-- + owned++ + opened++ + tank 入缸 + 新鱼返包 + save/refreshHud`，`btnNext` 仅 `showView('pack')`。I-05 `#packBtnSub` 改「消耗 1 个」；I-06「卡包额度」→「卡包补给」。 | 用户 2026-12-16 第五轮消息（开包即结算 / 等级菱点按设计 / 标题放大突出 / 其余按设计同步线上）；`LEARNINGS.md` §2.13、`ERRORS.md` W30、提交 `936577b` |
| 鱼图规格 | `web/fish` 用 FISH_SPEC v1（84×52，**24 种**）；`docs/card-faces/fish` 用卡面转绘规格（24 种：big 宽 76–196 高 ≤136 / thumb 宽 20–46 高 ≤34）；`web/assets/cards|thumbs` 是 v15 像素卡成品 PNG。用途不同，不可互替。动画演示用 `docs/gacha-anim/fishdata.js` 的 4 色遮罩版（来源同为卡面鱼图，不直接读 PNG）。 | `web/fish/sizes.json`、`tools/pixelate_fish_cards.py`、`tools/build_gacha_data.py`、`tools/export_web_cards.mjs` |
| 技术栈选择 | 调研推荐 Vite+TS，但实际落地选择**零构建静态站**（双击可开、file:// 可跑）；`verify_pack.mjs` 直接 file:// 验证。 | `web/` 现状、12-09/12-12 日志 |

- **已确认（2026-12-16）**：整站像素颗粒统一为 360×640 逻辑画布 + 整数倍最邻近放大（1080P = 3×），细则与各画面尺寸见 `LEARNINGS.md` §2.14；新界面/新画布直接按此网格做，不要再引入 720×1280 或分数缩放。

---

## 4. 知识缺口（L3 · 需要研究才能下结论）

- `round.mjs` 的 `flat %` 指标如何收敛（已多轮试调水体法线梯度/色带半径，在「生硬圆环」与「太平」间摆动；缺对该指标算法的完整理解）。
- 目标移动设备（中低端 Android WebView / iOS Safari）上 WebGL2 全屏多 pass 与 Canvas2D 降级的真实帧率与内存上限。
- 发布链路的**回滚方式**（现已知：发布 = `workbuddy_sites_deploy` 覆盖目录、链接不变、返回 `verified`；回滚需 checkout 旧版 `web/` 重发，未实测；无构建戳/版本号）。
- 若需要 16px 级中文点阵字，可选字库的授权、覆盖字符集与体积未评估。

---

## 5. 回顾与自评（按自进化技能，每周填一次）

| 指标 | 目标 | 本周 |
|---|---|---|
| 不确定 → 查证执行率 | 100% | 待评 |
| 主动提案数 | ≥1/天 | 待评 |
| 同一错误重复次数 | 逐周减少 | 待评（卡面编号错误：v4 一次、v7 `R` 遮蔽、v8 装饰过度） |
| 任务交付后主动确认率 | ≥80% | 待评 |
| 写文件是否内化（下次行为是否调用） | 写一条用一条 | 待评 |
