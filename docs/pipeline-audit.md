# 管线审计：为什么完成度低、为什么反复返工

审计对象：本次「水族箱盲盒」从背景到 UI 的全部制作过程（2026-12-13 ~ 12-15）。
对照标准：`~/.workbuddy/skills/pixelcore/SKILL.md`（法则 1–10 + Workflow + UI 章 §7）。

---

## 一、pixelcore 的硬约束（决定什么算"对的做法"）

1. **法则 2**：`No sprite sheets, no pre-drawn bitmaps. A pasted image has its light painted in and
   no normals or depth: a sticker. References are measured, never used as textures.`
   —— 贴图 = 自带光的贴纸。参考图只能「量」，不能「用」。
2. **法则 3**：`Light is computed, never painted.` 实体必须是 albedo 中间调，`light` 视图单独就能读出结构。
3. **法则 4**：`Every surface has a shape, a form and a material.` 平涂无 form，等于剪贴画。
4. **法则 5/6/7**：纵深靠 plane 分层；调色板按 ramp 预算、最后 snap；成簇不成点。
5. **UI §7**：UI 层在调色板 snap 之后用**精确颜色**画在已受光的场景之上；面板保持中暗、安静；
   主题从 4–8 个色阶来；每个可交互元素有 idle/hover/press/disabled 四态；图标占格 60–75%。
6. **Workflow**：先写 `DECISIONS.md` 规格 → plan → 第一版 → **test strip（albedo/normal/light/occluder）**
   → 再上材质与光 → `round.mjs` 看回合 → `shot.mjs --strict` → 交接。

---

## 二、我实际做了什么（事实，不美化）

| 事实 | 数字 |
|---|---|
| 背景返工轮次 | 9 轮（量化→扁平→调色板→卡通→AI 图→网格→去噪→轻量清理→最终替换） |
| UI 返工轮次 | 6 轮（V1–V3 → V4 金框 → v4.3 描边 → 预览页 → 540×960 描图） |
| 留下的工具脚本 | 33 个（每轮换一条管线就新增几个） |
| 留下的截图 | 80 张 |
| 画布尺寸改动 | 720×1280 → 640×896 → 540×960 → 720×1280 → 640×896 → 540×960（改了 6 次） |
| 调色板颜色数 | 38 → 20 → 64 → 99 → 44 → 88（无一次做过 ramp/budget） |
| 写过的规格/计划文件 | **0**（没有 DECISIONS.md、没有 plan.json、没有 plan-check） |
| 跑过的 round / verdict | **0** |
| 跑过的 albedo/normal/light 视图 | **0** |

### 每一次「改像素源」的路线，全部是贴图 / 滤镜

1. 照片 → 量化 / mean-shift / 调色板吸附（多轮）
2. AI 生成图 → 降到 640×896 → 映射到 38 色板
3. 用户提供的 PNG2 → 直接当底图
4. 对底图做去噪 / 合并碎块（全局量化到 44 色，把细节洗平）
5. 从设计图 flood-fill 抠出 `sp-pack / sp-btn / sp-corner` 当贴图

**这五条全是法则 2 明文禁止的「sticker」**。它们共享同一个病：
把已经带光的位图搬来搬去，没有 shape / form / material，没有可计算的光。

### 过程性错误（同类反复出现）

- 改 CSS 时 `str.replace` 全局替换，把 CSS 塞进了 `<script>` → 页面整段脚本不执行（私有字段报错）。
- `clip-path` 会裁掉 `box-shadow`，外描边消失，改用内阴影补丁。
- 层级 `z-index` 反复被 `::before` 遮罩覆盖，只能再加一层。
- 自己写的规则（32–48 色、每材质 4–6 阶）自己反复违反（64 色、99 色）。
- 每次都用「看起来差不多」当验收，把用户当成唯一的 QA。

---

## 三、根因（三条，缺一不可）

1. **把参考图当「素材」，不当「测量对象」。**
   pixelcore 说 `References are measured, never used as textures`。我一直在搬运像素，而不是从参考里量出
   plane/shape/form/material/light，再用图元重建。搬运 → 永远是贴纸。
2. **没写规格就动手（spec-first 缺失）。**
   没有 DECISIONS.md、没有 plan 行、没有 FRAME/PALETTE/BANNED/QA。于是每一轮改的都是
   「这是什么」（画布、配色、风格），而不是「怎么画」。所以每次重来都从零开始。
3. **没有闭环检测，验收靠肉眼。**
   没有 round.mjs 的 verdict，没有 albedo/normal/light 视图，没有 `--strict` 冒烟，
   没有区域检查。错误只能由用户发现 → 用户成了唯一的 QA → 必然返工。

---

## 四、正确管线（照 pixelcore 执行）

```sh
S=~/.workbuddy/skills/pixelcore
export CHROME="C:/Users/jianpeiyan/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe"

node $S/scripts/round.mjs --start --budget 45 --kind ui
node $S/scripts/new-project.mjs ui-tank --kind ui --size 540x960
cd ui-tank && export PX_PORT=<printed port>
node $S/scripts/serve.mjs --port $PX_PORT --detach
```

1. **写规格**：填 `DECISIONS.md` 的 FRAME / PLANES / SHAPES / FORMS / MATERIALS / LIGHT / MOTION /
   PALETTE / FORMAT / BANNED / QA。先定死 540×960 与调色板，不再改。
2. **plan**：`node $S/scripts/refkit.mjs plan ref/x.png --size 540x960 --out plan.json --sheet shots/plan.png`
   从参考图出 plan，再按行改成自己的理解。
3. **背板用图元搭**：plane 分层 → `stampPanel`/`stampSlots` 做面板几何 → `paintSurface` + `patternOf`
   上材质 → `keyLight`/`addLight`/`bakeOcclusion` 算光。**不用任何贴图**。
4. **UI 用 drawUi**：`createUiTheme`（4–8 色）、`panel`、`drawButton`（idle/hover/press/disabled 四态）、
   `drawPointer`；文字用 `FONT_UI` / `FONT_BOLD`，整像素。**gold 不再用 CSS 渐变伪造**。
5. **先 test strip**：`shot.mjs index.html --view final,prelut,albedo,normal,light,occluder --scale 2`，
   大形与光不对就不上色。
6. **每 2–3 处改动跑一次 `round.mjs`**，按 `== NEXT ==` 一条条做；`shot.mjs --strict` 0 报错。
7. **BANNED** 写进规格：不用贴图、不量化照片、不描图、不用 CSS 渐变伪造材质与光。

---

## 五、对现有产物的处置

- `web/ui-preview.html` + `web/assets/ui/sp-*.png`：**降级为低保真布局/文案参考**，不作为最终实现。
- 下一步只做 **一个 UI 屏**（抽卡）验证像素原语管线，过了再扩三屏。
- 环境已验证：`selftest: PASS`（Node 22.22.2 / ffmpeg 9.0.1 / WebGL2 页面契约通过；
  需将 `CHROME` 指向 Playwright 自带 chromium）。
