# -*- coding: utf-8 -*-
"""第五轮文档同步：LEARNINGS §2.13 / ERRORS W30 / STATE_TRACKING / KNOWLEDGE_GAPS / README / 日志。"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(rel):
    raw = (ROOT / rel).read_bytes().decode('utf-8')
    crlf = '\r\n' in raw
    return raw.replace('\r\n', '\n'), crlf


def save(rel, text, crlf):
    (ROOT / rel).write_bytes((text.replace('\n', '\r\n') if crlf else text).encode('utf-8'))


def rep(t, old, new, label):
    n = t.count(old)
    assert n == 1, f'{label}: {n}'
    return t.replace(old, new)


# LEARNINGS
t, c = load('.learnings/LEARNINGS.md')
SEC = """### 2.13 第五轮：顶部信息栏改版上线（放大标题）+ 开包即结算 + 等级菱点（2026-12-16）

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

"""
t = rep(t, '\n---\n\n## 3. 卡面迭代史', '\n' + SEC + '## 3. 卡面迭代史', '2.13')
save('.learnings/LEARNINGS.md', t, c)

# ERRORS
t, c = load('.learnings/ERRORS.md')
W30 = "| W30 | 36px 放大标题贴边/被名牌 clip-path 裁掉；验证脚本 `topVisible` 误报 false | ① 36px Zpix「水族箱盲盒」实测宽 195px（字距 0）/205px（字距 2），224 宽名牌内宽仅 220 → 文字溢出被裁；改名牌 236×50、字距 0、分隔线 x 314→319、信息盒宽度压为 100/124/96 腾出空间（titleRect `[100,23,195,36]` 完整落在 plateRect `[78,16,236,50]` 内）；② 360×640@2 下 `getBoundingClientRect()` 返回 CSS px（设计 px × 0.5），`tb.height > 100` 永远 false → 用 `Math.round(tb.height / sc) > 100`。 |\n"
i = t.index('| W29 |')
j = t.index('\n', i) + 1
t = t[:j] + W30 + t[j:]
save('.learnings/ERRORS.md', t, c)

# STATE_TRACKING
t, c = load('.learnings/STATE_TRACKING.md')
t = rep(t, '> 更新：2026-12-16 02:50', '> 更新：2026-12-16 12:30', 'state time')
t = rep(t,
        '**抽卡页 UI（深海蓝/奶白/珊瑚橙：上下锯齿封口软包按钮 / 奶白框牌匾与四角 / 珊瑚橙领取按钮；揭示页放大「收好卡片」、删除「查看卡片」、卡面与动画落定帧重合无二次入场；揭示页背后背景动效继续播放，点收好卡片/切视图才停止；抽卡动画只覆盖主内容区不遮顶栏导航；图鉴 4 列裸卡无底色块）**',
        '**抽卡页 UI（深海蓝/奶白/珊瑚橙）+ 新版卡框顶部信息栏（放大 36px 标题名牌 / 卡包·图鉴·等级信息盒（进度条+等级菱点+零包告警）/ 三枚缎带页签；旧顶栏徽标/副标题/图标已删）；开包即结算；卡包补给；揭示页背景动效延续；动画不遮顶栏导航；图鉴 4 列裸卡**',
        'state row1')
t = rep(t, '**已发布并线上核验通过（2026-12-16 02:50 含深海蓝主题 + 图鉴 4 列裸卡 + 背景动效延续 + 动画不遮 UI）**',
        '**已发布并线上核验通过（2026-12-16 12:25 含新版顶部信息栏 + 放大标题 + 开包即结算 + 等级菱点）**', 'state row2')
t = rep(t,
        '**12-16 第四轮**：主题改深海蓝（去绿）、图鉴 4 列裸卡、揭示页背景动效延续（ambient 待机至收好卡片/切视图）、抽卡动画只覆盖 y≥122 不遮顶栏导航（`LEARNINGS.md` §2.12）。',
        '**12-16 第四轮**：主题改深海蓝（去绿）、图鉴 4 列裸卡、揭示页背景动效延续（ambient 待机至收好卡片/切视图）、抽卡动画只覆盖 y≥122 不遮顶栏导航（`LEARNINGS.md` §2.12）。**12-16 第五轮**：顶部信息栏改版按设计上线（标题名牌放大为 236×50/36px，其余信息盒/页签按设计；开包即结算；等级菱点 `opened%3`；按钮副文案「消耗 1 个」、额度条改「卡包补给」）（`LEARNINGS.md` §2.13）。',
        'state milestone')
t = t.rstrip('\n') + """

- **顶部信息栏改版上线（放大标题）+ 开包即结算 + 等级菱点提交：`936577b`** feat(web): card-frame top info bar with enlarged title; open-settles-immediately; level pips（`web/index.html|ui.css|ui.js`、`tools/audit-online.mjs|verify-online.mjs`、`docs/topbar-redesign/*` 与 `shots/topbar-design-*` 同步、`shots/online-*`/`ui-pack-*`/`packseq-pop.png` 重出；设计稿 `docs/topbar-redesign/DESIGN.md` 标注实现状态）。
  - 发布与复测：2026-12-16 12:20 `workbuddy_sites_deploy` → `verified:true`（链接不变）；`audit-online.mjs` `ok:true`；`verify-online.mjs` 线上 `ok:true`（fails `[]`，errs `[]`：header `[0,0,720,122]`、title 36px rect `[100,23,195,36]` ⊂ plate `[78,16,236,50]`、labels `卡包/图鉴/等级`、dexFill 16.7%、pips 全灭；duringAnim topbar 0..122 navHit tank；reveal packN 8 / opened 1 / ownedTotal 5 / pips 1 / dexFill 20.8%；afterCollect opened 1 / ownedTotal 5；dex cols 4 / hud `5` + `/24` + 20.8%；桌面 1366×768 正常；zero boot alert/ lv2 / pips2，zero rev packN 5 / opened 6 / ownedTotal 5 / lv3 / pips0，switchStop stopped true）。
"""
save('.learnings/STATE_TRACKING.md', t, c)

# KNOWLEDGE_GAPS
t, c = load('.learnings/KNOWLEDGE_GAPS.md')
ROW = "| 顶部信息栏改版上线 + 开包即结算 + 等级菱点（2026-12-16 第五轮定） | 新顶部信息栏 `#topbar`（720×122，卡框铭牌）：宝石徽章 + **放大标题名牌 236×50 / 36px Zpix** + 竖向饰线 + 信息盒（卡包 100 带珊瑚条/零态 `.alert`、图鉴 124 带 `/24` + 2px 进度条 `#dexFill`、等级 96 带 3 颗 6px 菱点 `#lvPips` = `S.opened % 3`）+ 三枚缎带页签（激活上浮 + 8×8 菱钉 + 珊瑚底线）；旧 `.brand/.sub/.stat/.ico-*` 删除。**开包即结算**：`openPack` 立即 `packs-- + owned++ + opened++ + tank 入缸 + 新鱼返包 + save/refreshHud`，`btnNext` 仅 `showView('pack')`。I-05 `#packBtnSub` 改「消耗 1 个」；I-06「卡包额度」→「卡包补给」。 | 用户 2026-12-16 第五轮消息（开包即结算 / 等级菱点按设计 / 标题放大突出 / 其余按设计同步线上）；`LEARNINGS.md` §2.13、`ERRORS.md` W30、提交 `936577b` |\n"
anchor = '| 深海蓝主题 + 图鉴 4 列裸卡 + 背景动效延续 + 动画不遮 UI（2026-12-16 第四轮定） |'
i = t.index(anchor)
j = t.index('\n', i) + 1
t = t[:j] + ROW + t[j:]
save('.learnings/KNOWLEDGE_GAPS.md', t, c)

# README
t, c = load('.learnings/README.md')
t = rep(t, '已发布并线上核验通过。**2026-12-16 第四轮**',
        '已发布并线上核验通过。**2026-12-16 第五轮**：按设计稿上线**新版卡框顶部信息栏**（标题名牌放大 236×50 / 36px 字；卡包·图鉴·等级信息盒含进度条/等级菱点/零包告警；三枚缎带页签），并落地「**开包即结算**」与 I-05/I-06 清理（按钮副文案「消耗 1 个」、额度条改「卡包补给」）（`LEARNINGS.md` §2.13）。**2026-12-16 第四轮**',
        'readme stage')
save('.learnings/README.md', t, c)

# LOG
LOG = """
## 第五轮：顶部信息栏改版上线（放大标题）+ 开包即结算 + 等级菱点
- 用户确认：开包即结算；等级菱点按设计展示；顶部信息栏标题标签放大突出，其余按设计稿同步到线上
- 顶栏实现（index.html/ui.css/ui.js）：`#topbar` 卡框铭牌 720×122（四角 10×10 菱钉、宝石徽章、标题名牌 236×50/36px 字/左珊瑚条、竖向饰线 x328、信息盒 卡包 100/图鉴 124/等级 96、三页签 204×40 激活 42）；删除旧 `.brand/.sub/.stat/.ico-*` 及旧顶栏 CSS；`#nav` 保留 id/data-v；`refreshHud` 更新 packN/dexN/dexTot/dexFill/lvN/lvPips/sPack.alert/packBtnSub
- 开包即结算：`openPack` 消耗卡包同时立刻写入 owned/opened/tank + 新鱼返 1 包 + save/refreshHud；`btnNext` 只 `showView('pack')`；中途离开不丢结算；顶栏在动画期间即时刷新
- 设计清理：`#packBtnSub` 改「消耗 1 个」；「卡包额度」→「卡包补给」（index 标题/注释、ui.js 文案/注释/toast）
- 设计稿同步：`docs/topbar-redesign/index.html`（236×50/36px、盒宽 100/124/96、分隔线 319）、`DESIGN.md`（坐标/实现状态）、`shots/topbar-design-*` 重出（新线上截图裁 bg）
- 核验：`verify-online.mjs` 新增 header/duringAnim/即时结算/菱点/进度条/alert/无重复副文案断言；`audit-online.mjs` 同步；本地预演与线上 `ok:true` fails [] errs []；线上 header [0,0,720,122] title 36px rect [100,23,195,36] ⊂ plate [78,16,236,50]、reveal packN 8 opened 1 ownedTotal 5 pips 1 dexFill 20.8%、afterCollect opened 1 ownedTotal 5、dex 5/24 cols 4、zero boot alert lv2 pips2、zero rev packN 5 opened 6 lv3 pips0、switchStop stopped true
- 发布 `workbuddy_sites_deploy` → `verified:true`（链接不变）；提交 `936577b`；文档 `LEARNINGS.md` §2.13、`ERRORS.md` W30、`STATE_TRACKING.md`、`KNOWLEDGE_GAPS.md`、`README.md`、本日志
"""
t, c = load('.workbuddy/memory/2026-12-16.md')
save('.workbuddy/memory/2026-12-16.md', t.rstrip('\n') + '\n' + LOG, c)
print('docs patched 3')
