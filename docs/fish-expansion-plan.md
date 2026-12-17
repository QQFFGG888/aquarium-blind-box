# 水族箱盲盒 · 鱼类扩充交接文档（24 → 50 种）

> 读者：负责生成新增鱼类的模型。目标：**不改动现有 24 种鱼**的 id、稀有度、既有数据与资产；新增 **26 种**，总数达到 **50 种**，稀有度与玩法字段严格按本文表格落位。每批模型只做分到的槽位，共享文件由单一集成模型统一合入。

## 1. 总目标与稀有度对应

| 稀有度 | 判定标准（沿用现有） | 现有 | 新增 | 最终 | 单鱼权重（不改） |
|---|---|---:|---:|---:|---:|
| R 稀有 | 常见易得：入门群游小型鱼、常见工具鱼，成体多 ≤10 cm | 7 | **+8** | 15 | 46 |
| SR 超稀有 | 进阶人气种：特色体色/体态、常见中型鱼或特殊小型鱼 | 7 | **+8** | 15 | 32 |
| SSR 极稀有 | 名贵/大型/异型/高价种（异型、名贵慈鲷、大型鲶等） | 6 | **+6** | 12 | 16 |
| UR 终极稀有 | 旗舰珍稀：顶级大型鱼、魟、名贵锦鲤/金鱼品系 | 4 | **+4** | 8 | 6 |
| **合计** | | **24** | **+26** | **50** | |

- 稀有度保持对应：各档数量约翻倍，抽卡总权重份额基本不变——R 48.3%→48.9%、SR 33.6%→34.0%、SSR 14.4%→13.6%、UR 3.6%→3.4%。**不要改** `web/data.js` 的 `RARITY.w`、`FACTIONS`、`XP_BY_RARITY`。
- 既有特例仅此两例：白云金丝、金鱼因中国原生上调为 SSR；新鱼不得援引此理由改档。
- 结构配额（50 种最终值，供核对）：阵营 neon 15 / clean 8 / odd 8 / fight 10 / koi 4 / titan 5；水层 上 11 / 中 25 / 底 14；习性 peaceful 31 / semi 12 / aggressive 7。

**禁止重复的现有 24 种**：
- R：红绿灯 `paracheirodon-innesi`、斑马鱼 `danio-rerio`、孔雀鱼 `poecilia-reticulata`、熊猫鼠 `hoplisoma-panda`、三角灯 `trigonostigma-heteromorpha`、柠檬灯 `hyphessobrycon-pulchripinnis`、月光鱼 `xiphophorus-maculatus`
- SR：暹罗斗鱼 `betta-splendens`、宝莲灯 `paracheirodon-axelrodi`、巧克力娃娃 `carinotetraodon-travancoricus`、珍珠马甲 `trichopodus-leerii`、丽丽鱼 `trichogaster-lalius`、荷兰凤凰 `mikrogeophagus-ramirezi`、三间鼠 `chromobotia-macracanthus`
- SSR：红魔鬼 `amphilophus-citrinellus`、地图鱼 `astronotus-ocellatus`、斑马异型 `hypancistrus-zebra`、白云金丝 `tanichthys-albonubes`、金鱼 `carassius-auratus`、神仙鱼 `pterophyllum-scalare`
- UR：亚洲龙鱼 `scleropages-formosus`、七彩神仙 `symphysodon-aequifasciatus`、黑白魟 `potamotrygon-leopoldi`、红尾鲶 `phractocephalus-hemioliopterus`

## 2. 新增 26 种槽位表（照表执行）

字段含义：`速度`→`speed`；`群游`→`school`；`实际体长`→`size` 的数值（cm）；`显示` 为按现有等效显示体长规则自动得到的像素（<5→20 / 5–20→40 / >20–30→60 / >30→80，无需手填）；`尾F/A`→`tailF/tailA`；`short` 仅 5 字名必填（≤4 字）。

### R（8 条）

| # | 中文名 zh | id | 拉丁名 | 阵营 | 水层 | 习性 | 群游 | 速度 | 实际体长 | 显示 | 尾F/A | short |
|---|---|---|---|---|---|---|---|---|---|---:|---|---|---|
| R1 | 红鼻剪刀 | `hemigrammus-bleheri` | Hemigrammus bleheri | neon | mid | peaceful | 5 | 1.0 | 最多 6 cm | 40 | 2.4/0.9 | — |
| R2 | 黑裙鱼 | `gymnocorymbus-ternetzi` | Gymnocorymbus ternetzi | neon | mid | peaceful | 5 | 0.95 | 最多 6 cm | 40 | 2.0/1.0 | — |
| R3 | 玛丽鱼 | `poecilia-sphenops` | Poecilia sphenops | neon | top | peaceful | 3 | 0.9 | 最多 8 cm | 40 | 2.0/1.0 | — |
| R4 | 电光美人 | `melanotaenia-praecox` | Melanotaenia praecox | neon | top | peaceful | 4 | 1.05 | 最多 8 cm | 40 | 2.2/0.9 | — |
| R5 | 咖啡鼠 | `corydoras-aeneus` | Corydoras aeneus | clean | bottom | peaceful | 3 | 0.6 | 最多 7 cm | 40 | 1.4/0.6 | — |
| R6 | 小精灵鱼 | `otocinclus-vittatus` | Otocinclus vittatus | clean | bottom | peaceful | 3 | 0.6 | 最多 5 cm | 40 | 1.6/0.7 | — |
| R7 | 蓝曼龙 | `trichopodus-trichopterus` | Trichopodus trichopterus | odd | top | semi | 1 | 0.7 | 最多 15 cm | 40 | 1.6/1.0 | — |
| R8 | 虎皮鱼 | `puntigrus-tetrazona` | Puntigrus tetrazona | fight | mid | semi | 4 | 1.05 | 最多 7 cm | 40 | 2.2/1.0 | — |

### SR（8 条）

| # | 中文名 zh | id | 拉丁名 | 阵营 | 水层 | 习性 | 群游 | 速度 | 实际体长 | 显示 | 尾F/A | short |
|---|---|---|---|---|---|---|---|---|---|---:|---|---|---|
| SR1 | 一眉道人 | `sahyadria-denisonii` | Sahyadria denisonii | neon | mid | peaceful | 4 | 1.1 | 最多 15 cm | 40 | 2.6/0.9 | — |
| SR2 | 火翅金钻灯 | `danio-margaritatus` | Danio margaritatus | neon | mid | peaceful | 5 | 1.0 | 最多 3 cm | 20 | 2.0/0.9 | 火翅 |
| SR3 | 霓虹燕子 | `pseudomugil-furcatus` | Pseudomugil furcatus | neon | top | peaceful | 4 | 1.0 | 最多 5 cm | 40 | 2.8/1.2 | — |
| SR4 | 玻璃猫 | `kryptopterus-vitreolus` | Kryptopterus vitreolus | odd | mid | peaceful | 3 | 0.6 | 最多 8 cm | 40 | 1.2/0.6 | — |
| SR5 | 黄金大胡子 | `ancistrus-cirrhosus` | Ancistrus cirrhosus | clean | bottom | peaceful | 1 | 0.4 | 最多 15 cm | 40 | 1.6/0.8 | 大胡子 |
| SR6 | 蛇仔鱼 | `pangio-kuhlii` | Pangio kuhlii | clean | bottom | peaceful | 3 | 0.6 | 最多 10 cm | 40 | 1.0/0.5 | — |
| SR7 | 斑马雀 | `maylandia-zebra` | Maylandia zebra | fight | mid | aggressive | 2 | 0.8 | 最多 12 cm | 40 | 2.2/0.9 | — |
| SR8 | 兰寿金鱼 | `carassius-auratus-ranchu` | Carassius auratus (Ranchu) | koi | mid | peaceful | 2 | 0.55 | 约 15 cm | 40 | 2.2/1.3 | — |

### SSR（6 条）

| # | 中文名 zh | id | 拉丁名 | 阵营 | 水层 | 习性 | 群游 | 速度 | 实际体长 | 显示 | 尾F/A | short |
|---|---|---|---|---|---|---|---|---|---|---:|---|---|---|
| SSR1 | 埃及神仙 | `pterophyllum-altum` | Pterophyllum altum | fight | mid | semi | 2 | 0.55 | 最多 20 cm | 40 | 1.2/1.2 | — |
| SSR2 | 皇冠六间 | `cyphotilapia-frontosa` | Cyphotilapia frontosa | fight | mid | aggressive | 2 | 0.7 | 最多 35 cm | 80 | 2.0/1.0 | — |
| SSR3 | 金线皇冠豹 | `panaque-nigrolineatus` | Panaque nigrolineatus | clean | bottom | peaceful | 1 | 0.4 | 最多 40 cm | 80 | 1.4/0.7 | 皇冠豹 |
| SSR4 | 黑魔鬼 | `apteronotus-albifrons` | Apteronotus albifrons | odd | bottom | semi | 1 | 0.5 | 最多 50 cm | 80 | 0.9/0.6 | — |
| SSR5 | 招财鱼 | `osphronemus-goramy` | Osphronemus goramy | titan | mid | semi | 1 | 0.5 | 最多 45 cm | 80 | 1.6/1.0 | — |
| SSR6 | 汗鲨 | `pangasianodon-hypophthalmus` | Pangasianodon hypophthalmus | titan | bottom | peaceful | 2 | 0.5 | 最多 130 cm | 80 | 2.0/0.9 | — |

### UR（4 条）

| # | 中文名 zh | id | 拉丁名 | 阵营 | 水层 | 习性 | 群游 | 速度 | 实际体长 | 显示 | 尾F/A | short |
|---|---|---|---|---|---|---|---|---|---|---:|---|---|---|
| UR1 | 锦鲤 | `cyprinus-rubrofuscus` | Cyprinus rubrofuscus | koi | mid | peaceful | 2 | 0.6 | 最多 90 cm | 80 | 2.0/1.0 | — |
| UR2 | 龙睛金鱼 | `carassius-auratus-telescope` | Carassius auratus (Telescope) | koi | mid | peaceful | 2 | 0.55 | 约 15 cm | 40 | 2.4/1.3 | — |
| UR3 | 珍珠魟 | `potamotrygon-motoro` | Potamotrygon motoro | odd | bottom | peaceful | 1 | 0.4 | 约 50 cm（盘径） | 80 | 0.9/0.5 | — |
| UR4 | 巨骨舌鱼 | `arapaima-gigas` | Arapaima gigas | titan | top | aggressive | 1 | 0.45 | 最多 300 cm | 80 | 1.2/0.7 | — |

- 金鱼品系（兰寿/龙睛）沿用现有「金鱼」的变种写法 `Carassius auratus (变种名)`，id 独立即可；如参考源学名有更新以参考源为准，但 `id` 必须与表一致。
- 如某鱼参考图抓不到：可换同科/同定位近似种，但**必须保持该槽位的稀有度、阵营、水层、显示档位不变**，并在交付说明里写明替换与理由。

## 3. 每条鱼必须产出的交付物（A–E）

### A. `web/data.js` 追加条目（现有 24 条不动，新 26 条追加到数组末尾）

字段顺序与格式照抄现有条目（双引号、无尾逗号、`origin` 以「。」结尾，`temp` 用「–」与空格，`life` 不带「年」，`size` 用「最多 / 约 X cm」）：

```js
 {
  "id": "hemigrammus-bleheri",
  "zh": "红鼻剪刀",
  "latin": "Hemigrammus bleheri",
  "origin": "南美洲：亚马逊河流域。",
  "temp": "24–28 °C",
  "life": "约 5",
  "size": "最多 6 cm",
  "faction": "neon",
  "rarity": 1,
  "layer": "mid",
  "temper": "peaceful",
  "school": 5,
  "speed": 1.0,
  "tailF": 2.4,
  "tailA": 0.9
 },
```

- `origin / temp / life / size` 的原始资料取自参考源：`python tools/fetch_peekfish_refs.py <id>` 会打印成体体长/水温/寿命/原生分布，并保存参考图；按打印值录入（`temp` 改成 `"21–25 °C"` 这种短横+空格+°C 格式，`life` 只留数值段）。
- `rarity`：R=1 / SR=2 / SSR=3 / UR=4；`zh` ≤5 个汉字；`id` 全小写连字符，必须等于拉丁名 slug，并与卡面/资源文件名一致、全局唯一。

### B. `docs/card-faces/cards.js` 卡面数据

- 每条鱼在对应稀有度分组**末尾**追加一条：
```js
  { rar: 'R', name: '红鼻剪刀', latin: 'Hemigrammus bleheri', temp: '24-28℃', life: '约5年', size: '6 cm', layer: '中层',
    origin: ['南美洲：亚马逊河流域。'], fish: 'hemigrammus-bleheri', fishDy: 0 },
```
  - `rar` 与槽位一致；`temp` 用 ASCII 连字符 + `℃`；`life` 补「年」（`3-5年` / `最多5年` / `约5年` / `10年以上`）；`size` 去掉「最多/约」（`6 cm`；珍珠魟 `盘径 50 cm`）；`layer` 用 `上层/中层/底层`。
  - 5 字名必须带 `short`（表中已给）；`origin` 拆 1–2 行，**每行 ≤18 个全角字符**，超长拆行或行末用「…」截断；`fishDy` 默认 0。
  - 顺序：R（旧 7 + 新 R1–R8 = 15）→ SR（旧 7 + 新 SR1–SR8 = 15）→ SSR（旧 6 + 新 SSR1–SSR6 = 12）→ UR（旧 4 + 新 UR1–UR4 = 8）。
  - 重建分页（每页 ≤4 张、按稀有度连续，共 13 页）：
```js
const PAGES = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14],
  [15, 16, 17, 18], [19, 20, 21, 22], [23, 24, 25, 26], [27, 28, 29],
  [30, 31, 32, 33], [34, 35, 36, 37], [38, 39, 40, 41],
  [42, 43, 44, 45], [46, 47, 48, 49],
];
const PAGE_GROUPS = { R: [0, 1, 2, 3], SR: [4, 5, 6, 7], SSR: [8, 9, 10], UR: [11, 12] };
```
  - 同步文件头部注释（现为过时的「R 8 / SR 8 / SSR 4 / UR 4，6 页」）及 `docs/card-faces/index.html` 的 `<title>`（24 种→50 种）。
  - 卡片文字越界/缺字自检：打开卡面页读 `window.__debug.fit` 与 `window.__debug.missing`，两者必须为空数组（`fit` 会检查鱼名、拉丁名、体长、水温/寿命/水层、原产地每行、缩略名宽度；`missing` 检查 Zpix 缺字）。

### C. 参考图 `assets/ref/<id>.s.png`

- 规格：RGBA 透明底、裁到实体边界、宽 256（高按比例）；**鱼头朝左**（与现有全部一致；原图朝右先水平翻转）。
- 获取：`python tools/fetch_peekfish_refs.py <id>`（peekfish 页面抓取，产出 `<id>.webp` + `<id>.s.png`）。抓取失败则人工提供同规格透明抠图，仍命名为 `assets/ref/<id>.s.png`。
- 特殊：珍珠魟（`potamotrygon-motoro`）与黑白魟同为俯视竖图——卡面大图/缩略图直接用原图，**水族箱精灵须旋转 90°**：在 `tools/unify_fish_spec.py` 的 `process()` 里把旋转条件扩为 `if name in ('potamotrygon-leopoldi', 'potamotrygon-motoro'): im = im.rotate(90, expand=True)`。

### D. 两个生成脚本的增量（`tools/pixelate_fish_cards.py` / `tools/unify_fish_spec.py`）

- `pixelate_fish_cards.py`：在 `FISH` 字典加 `'<id>': {'big': <宽>, 'thumb': <宽>},`。硬约束：生成的 `big_<id>.png` 必须 **宽 ≤244 且高 ≤136**（大卡画窗 244×136），`thumb_<id>.png` 必须 **宽 ≤46 且高 ≤36**（建议高 ≤34）；按原图长宽比自动算高，高身鱼（神仙鱼类）要减小 `big` 宽度使高度不超限。原图偏灰/偏暗时才在 `BOOST` 加增艳项（参数参考 `ramirezi` / `albonubes` 两例）。
- `unify_fish_spec.py`：在 `BODY_CM` 字典加 `'<id>': <实际体长数字 cm>`（与 `data.js` 的 `size` 数值一致）；必要时同样加 `BOOST`。脚本自动按等效显示体长生成 84×52 精灵（体长 20/40/60/80 px，高 ≤51）并重写 `web/fish/sizes.json`。
- 显示体长强制覆盖仅用于极个别体型特殊鱼：若确需覆盖，必须**同时**改 `web/data.js` 的 `DISPLAY_CM_OVERRIDE` 与 `tools/unify_fish_spec.py` 的 `DISPLAY_CM_OVERRIDE`；本批 26 条默认全部不需要。
- 增量完成后重跑：
  - `python tools/pixelate_fish_cards.py` → 更新 `docs/card-faces/fish/big_<id>.png` 与 `thumb_<id>.png`
  - `python tools/unify_fish_spec.py` → 更新 `web/fish/<id>.png` 与 `web/fish/sizes.json`

### E. 导出 Web 资源

- `tools/export_web_cards.mjs`：`cards.length !== 24` 改为 `!== 50`；建议同时把 `__debug.fit`、`__debug.missing` 非空 push 进 `errs`。运行 `node tools/export_web_cards.mjs`（输出 `[]`），生成 `web/assets/cards/<id>.png`（300×412）与 `web/assets/thumbs/<id>.png`（68×92）。
- `tools/export_barfish.mjs`：`ids.length !== 24` 改成 `!== 50`。运行 `node tools/export_barfish.mjs`（期望 `{"ids":50,"copied":50,"missing":[]}`），生成 `web/assets/barfish/<id>.png`（直接复制卡面鱼图 `thumb_<id>.png`）。

## 4. 全仓硬编码 24 的联动修改清单

每加完一批鱼都必须同步这些位置（否则测试/工具会失败）：

| 文件 | 需要修改 |
|---|---|
| `web/index.html` | 顶栏静态初始值 `<em id="dexTot">/24</em>` → `/50`（运行时会被 `FISH.length` 覆盖，但断言与首帧一致） |
| `docs/card-faces/cards.js` | CARDS、PAGES、PAGE_GROUPS、头部注释（见 §3B）|
| `docs/card-faces/index.html` | `<title>` 里的「24 种鱼」→「50 种鱼」|
| `tools/pixelate_fish_cards.py` | 头部注释「当前 24 种鱼（R 7 / SR 7 / SSR 6 / UR 4）」更新；`FISH` 增 26 项 |
| `tools/unify_fish_spec.py` | `BODY_CM` 增 26 项；如珍珠魟旋转规则 |
| `tools/export_web_cards.mjs` | 卡数 24→50（+ fit/missing 断言）|
| `tools/export_barfish.mjs` | id 数 24→50 |
| `tools/verify-online.mjs` | `zhCount===24`→50、`fishCount===24`→50、`sizeRule.all.length===24`→50、显示桶 `sb[20]===7 && sb[40]===12 && sb[80]===5` → **8 / 29 / 13**、`spriteSpec.n===24`→50、`spritePng.length===24`→50、`dex.total===24`→50、`Object.keys(dmap).length===24`→50、`H.dexTot==='/24'`→`'/50'`、初始 `dexFill==='16.7%'`→`'8.0%'`（4/50）、所有 `owned/24` / `ownedCount/24` / `z0.dexTot` / `zRev` 百分比与 `/24` 同理改 50；文案里的「24 种全拥有」非必须但建议同步 |
| `tools/audit-online.mjs` | `index.dex24` 的 `/24`→`/50`；`ids.length===24 && R.data.unique===24`→50（`new14===14` 保留）；sizes `rows.length===24`→50、桶数 `b20===7 && b40===12 && b80===5`→**8 / 29 / 13**（`bwSet` 仍为 `'20,40,80'`）；`barSizes.length===24`→50 |
| `tools/build_gacha_data.py` / `tools/build_cards_preview.py` | 若使用：`len(cards)!=24`→50；`ALL_CARDS = 24`→50，总览网格 6 列×4 行→6 列×9 行，注释同步 |

> `web/ui-preview.html` 是早期原型页，不参与主站与验收，可不动。

## 5. 批次交接与集成

- 分 4 批并行：**Batch R**（R1–R8，8 条）、**Batch SR**（SR1–SR8，8 条）、**Batch SSR**（SSR1–SSR6，6 条）、**Batch UR**（UR1–UR4，4 条）。
- 每批模型按 §3 交：① 8/8/6/4 条 `data.js` 条目；② 对应 `cards.js` 条目（含 `short` 与 `origin` 1–2 行）；③ `assets/ref/<id>.s.png`（及参考源抓到的 origin/temp/life/size 原文）；④ `FISH` 与 `BODY_CM` 两行增量及 `big/thumb` 目标宽；⑤ 是否加了 `BOOST` / 特殊旋转 / 替换物种的说明。
- **共享文件只能由集成模型一次性落盘**：把四批条目按 R→SR→SSR→UR 顺序合入 `web/data.js`、`docs/card-faces/cards.js`（含 PAGES）、两个 py 脚本，再统一执行 §3D/3E 的导出与第 4 节计数更新；并行模型不要各自整文件覆盖。
- 生成顺序建议：先 ref 图 → `pixelate_fish_cards.py`（产出 big/thumb 让卡面能预览）→ `unify_fish_spec.py` → `cards.js`/`data.js` → 导出脚本 → 测试。

## 6. 验收标准（全过才算完成）

```bash
python tools/pixelate_fish_cards.py   # 50 行输出无报错；big ≤244×136，thumb ≤46×36
python tools/unify_fish_spec.py       # 50 行输出：body 宽 20/40/60/80，高 ≤51；sizes.json 50 项
node tools/export_web_cards.mjs       # 输出 []（且 __debug.fit=[]、__debug.missing=[]）
node tools/export_barfish.mjs         # {"ids":50,"copied":50,"missing":[]}
node tools/verify-online.mjs          # 更新断言后：ok:true，fails:[]，errs:[]
node tools/audit-online.mjs           # ok:true，fails:[]
```

- 数据：`FISH.length===50`、id 唯一、id/latin 无重复；稀有度 15/15/12/8；显示体长桶 20px×8 / 40px×29 / 80px×13（无 60px）；`sizes.json` 50 项且 `bodyW===displayPx`。
- 资源：`web/assets/cards`、`web/assets/thumbs`、`web/assets/barfish` 各 50 个 `<id>.png`；`web/fish` 50 张精灵；`docs/card-faces/fish` 50 对 big/thumb。
- 卡面：`__debug.fit`、`__debug.missing` 均为空；图鉴 50 张 = 13 页（R 4 / SR 4 / SSR 3 / UR 2）。
- 页面：主站首屏顶栏 `/50`、图鉴 50 格、抽卡概率档位与经验表不变；现有 24 种鱼的卡面/精灵/数据无改动。
