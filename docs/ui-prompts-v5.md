# 水族箱盲盒 · 像素风 UI 生图提示词（v5）

## 一、调研结论（从参考图提炼）

参考：Steam《Fishly: Desktop Aquarium》截图（已下载到 `shots/refs/`）、TapTap《Pixel Aquarium》、
《小小水族箱》介绍文、GitHub `fishtank-apple`。

| 观察 | 对 UI 的指导 |
|---|---|
| 顶部 HUD 是一条深色细条，左边金币胶囊、右边方形图标按钮 | 顶栏要「薄」，信息用胶囊分组，不要整条大色块 |
| 弹窗面板是**比背景更深的蓝**、2px 深描边、四角圆点 | 面板做「深底浅边」，在场景上靠明度差分离，不靠粗金框 |
| 按钮、价格都是**小胶囊 + 图标**，没有一个盖住半个屏 | 主按钮 1 个就够，其余全部做小件 |
| 圆角都是**像素阶梯弧**（4~8px），不是直角 | 圆角要做成逐像素内缩的弧，不是 0 圆角 |
| 水体是**竖直三到四段色带**、光柱是半透明斜带 | 背景要分层色带 + 光束，别整片平滑渐变 |
| 场景饱和、UI 低饱和 | UI 色相统一压低，让鱼和草显得更艳 |

**反例（上一版为何丑）**：金框 5 层 16px 厚、面板全是直角矩形、装饰只有描边和菱形纹，
结果像「Excel 加了金边」——厚、呆、没有圆润的造型。

## 二、参考图

- 联系表：`shots/refs/refs-sheet.png`
- 原图：`shots/refs/fishly-*.jpg`
- 外链：
  - https://store.steampowered.com/app/5544940/Fishly_Desktop_Aquarium
  - https://www.taptap.io/tw/app/34141522
  - https://github.com/dofy/fishtank-apple

## 三、生图提示词

> 通用规则：三条 prompt 共用同一段「风格锚」，逐字不改，只替换「画面」段。这样三张才是同一套 UI。

### 3.1 风格锚（每次原样附上）

```
Pixel art mobile game UI design, portrait 9:16, 720x1280, crisp 1px grid, no anti-aliasing, no blur, no dithering noise.
Style: soft bright sea-blue theme. Panels use rounded pixel corners built from stepped 1px steps, layered 3-tone bevel
(light top-left, dark bottom-right), thin dark outline, small diamond studs on corners, subtle inner glow line.
Palette: panel #2b5a80 and #33749e, ornament gold #e8c05a and highlight #ffe9a8, text cream #f2f8fd, background deep navy #102436.
Flat color blocks only, hard shadows with 0 blur, pixel font 12px with 1px dark outline on busy backgrounds.
Charming, friendly, polished, cohesive, game UI mockup, front view, no perspective skew.
```

### 3.2 画面段 A —— 抽卡界面

```
Scene: gacha pack-opening screen.
Top: thin dark HUD bar with a small round emblem on the left and three rounded pill stat chips on the right (packs 5, collection 3/10, level 5).
Second row: three carved tab buttons, the first one raised and underlined in gold with a small diamond indicator.
Center: one big foil booster pack floating; crimped zigzag top and bottom edges, rounded pixel corners, vertical rib lines,
a circular medallion with a small fish silhouette, a gold name plate at the bottom of the pack.
Below: a wide rounded panel listing four rarity odds with small colored diamond gems (R 46%, SR 32%, SSR 16%, UR 6%),
then one big golden beveled button labeled OPEN PACK, then a thin pity progress bar panel.
Background: deep navy with a 12px diamond pattern band under the HUD.
```

### 3.3 画面段 B —— 图鉴界面

```
Scene: fish encyclopedia / collection screen.
Top: same thin HUD bar and same three carved tabs, the second tab active.
Row of three rounded filter chips: All 10, Collected 3, Locked 7.
Main area: a 3x3 grid of rounded pixel cards, each card has a layered bevel frame, a small rarity diamond gem in the top-left corner,
a fish sprite centered, and the fish name in pixel font below.
Three cards are unlocked and colorful; the other six show a black silhouette, a small lock icon and "???" name.
Bottom: a rounded collection progress panel with a 10-segment progress bar, 3 segments lit gold.
```

### 3.4 画面段 C —— 水族箱界面

```
Scene: aquarium main screen.
Background: a full-bleed pixel art underwater aquascape, portrait; teal water bands with soft light shafts at the top,
a large grey stone arch in the middle, bright green carpet plants at the sides, a winding pale sand path at the bottom.
Overlaid UI: the same thin HUD bar and carved tabs at the top, semi-transparent so the water shows through;
a small rounded progress panel at the bottom-left, one golden button at the bottom-right,
and a bottom dock with two rounded fish chip cards (fish sprite, name, rarity gem).
```

### 3.5 负面词

```
blurry, anti-aliasing, smooth gradient, glossy 3D render, photo, vector flat icon, drop shadow with blur,
thin 1px hairline frames, sharp 90-degree square boxes, oversized thick gold frames, cluttered layout,
text gibberish, watermark, neon oversaturation, CRT scanlines, chromatic aberration
```

### 3.6 参数建议

| 项 | 值 |
|---|---|
| 比例 | 9:16（1024×1820 或 1152×2048） |
| 图生图强度 | 0.45~0.6（以上一版截图做构图参考时） |
| 一致性 | 三张用同一 seed + 同一段风格锚 |
| 生成后 | 降到 720×1280，按 38 色板吸附（`tools/img2px.py` 的流程） |
