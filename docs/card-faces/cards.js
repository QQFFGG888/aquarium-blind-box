/* 水族箱盲盒 · 卡牌卡面设计 v15
 * 固定画布 360×640，1 画布像素 = 1 美术像素；内部画布 360×640 像素方格网格。
 * - 四角：保留 v9 的分层 2px 方格菱形角钉（r5 主钉 + 两颗 r2 副钉），**去除藤蔓卷须**（v15 用户要求）；
 *   四角不再有 HUD 几何角饰（v13 被否）与藤蔓线（v14 被否）
 * - 保留：v9 厚浮雕层叠外框 / 2px 方格菱形 / SSR 金画窗 / 鲜亮牌填充 / 字体 8× 超采样 / 名称投影；
 *   分隔线为 1px 细直线 + 菱形组（无正弦波纹）、画窗底部无水纹
 * - 鱼种 50 种（R 15 / SR 15 / SSR 12 / UR 8），分 13 页（每页 ≤4 张：R 4 页 / SR 4 页 / SSR 3 页 / UR 2 页）；
 *   底部分页条：◀ ▶ 箭头 + R/SR/SSR/UR 稀有度页签（重复点击在同稀有度多页间切换）+ 13 个页码点；
 *   数字键 1-4 跳到对应稀有度首页，←→ 逐张切换并自动翻页
 * - 缩略卡名牌宽度有限（约 4 个汉字）：5 字鱼名在缩略卡用 card.short（如 巧克力娃娃 → 巧克力） */
(() => {
'use strict';
const W = 360, H = 640, BW = 300, BH = 412, TW = 68, TH = 92;
const BIG_X = 30, BIG_Y = 18, THUMB_Y = 460;
const cv = document.getElementById('view');
const main = cv.getContext('2d');
main.imageSmoothingEnabled = false;
let T = main;

// ============================ 整数像素图元 ============================
const P = (x, y, c) => { T.fillStyle = c; T.fillRect(x, y, 1, 1); };
const R = (x, y, w, h, c) => { if (w > 0 && h > 0) { T.fillStyle = c; T.fillRect(x, y, w, h); } };
function rrInset(r, j, h) {
  r = Math.min(r, h >> 1);
  const dy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
  return dy > 0 ? Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy))) : 0;
}
function rrect(x, y, w, h, r, c) {
  T.fillStyle = c;
  for (let j = 0; j < h; j++) { const i = rrInset(r, j, h); T.fillRect(x + i, y + j, w - 2 * i, 1); }
}
function ringPx(x, y, w, h, r, t, fn) {
  for (let j = 0; j < h; j++) {
    const oi = rrInset(r, j, h), ox0 = x + oi, ox1 = x + w - 1 - oi;
    let ix0 = 1, ix1 = 0;
    const jj = j - t, hh = h - 2 * t;
    if (jj >= 0 && jj < hh) { const ii = rrInset(Math.max(0, r - t), jj, hh); ix0 = x + t + ii; ix1 = x + w - 1 - t - ii; }
    if (ix0 > ix1) { for (let px = ox0; px <= ox1; px++) fn(px, y + j, j < t ? 'tl' : 'br', j < t ? j : h - 1 - j); continue; }
    for (let px = ox0; px <= ox1; px++) {
      if (px >= ix0 && px <= ix1) continue;
      fn(px, y + j, px < ix0 ? 'tl' : 'br', px < ix0 ? px - ox0 : ox1 - px);
    }
  }
}
function rring(x, y, w, h, r, t, c) { T.fillStyle = c; ringPx(x, y, w, h, r, t, (px, py) => T.fillRect(px, py, 1, 1)); }
function rimPaint(x, y, w, h, r, t, hi, light, mid, lo) {
  ringPx(x, y, w, h, r, t, (px, py, side, d) => {
    T.fillStyle = side === 'tl' ? (d < 2 ? hi : light) : (d < 2 ? mid : lo);
    T.fillRect(px, py, 1, 1);
  });
}
function poly(pts, c) {
  let y0 = 1e9, y1 = -1e9;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  T.fillStyle = c;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.round(xs[k]), xb = Math.round(xs[k + 1]);
      if (xb > xa) T.fillRect(xa, y, xb - xa, 1);
    }
  }
}
function diam(cx, cy, r, c) {
  if (r < 0) return;
  T.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) { const wd = r - Math.abs(dy); T.fillRect(cx - wd, cy + dy, 2 * wd + 1, 1); }
}
function ellipse(cx, cy, rx, ry, c) {
  T.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5);
    T.fillRect(cx - w, cy + dy, 2 * w + 1, 1);
  }
}
function star4(cx, cy, r, c, core) {
  for (let d = -r; d <= r; d++) {
    const wd = Math.max(0, Math.round((r - Math.abs(d)) * 0.42));
    T.fillStyle = c;
    if (wd) { T.fillRect(cx - wd, cy + d, 2 * wd + 1, 1); T.fillRect(cx + d, cy - wd, 1, 2 * wd + 1); }
    else { T.fillRect(cx, cy + d, 1, 1); T.fillRect(cx + d, cy, 1, 1); }
  }
  T.fillStyle = c; T.fillRect(cx - 1, cy - 1, 3, 3);
  if (core) { T.fillStyle = core; T.fillRect(cx - 1, cy - 1, 2, 2); T.fillRect(cx, cy - 2, 1, 1); T.fillRect(cx - 2, cy, 1, 1); }
}
function curl(cx, cy, r0, r1, turns, t, c, dir = 1) {
  const steps = Math.max(24, Math.round(turns * 34));
  T.fillStyle = c;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, th = dir * u * turns * Math.PI * 2, rad = r0 + (r1 - r0) * u;
    T.fillRect(Math.round(cx + Math.cos(th) * rad - t / 2), Math.round(cy + Math.sin(th) * rad - t / 2), t, t);
  }
}

// ============================ 数据（web/data.js） ============================
const CARDS = [
  // ---- 第 1-4 页 · R（15 张：4+4+4+3）----
  { rar: 'R', name: '红绿灯', latin: 'Paracheirodon innesi', temp: '21-25℃', life: '2-3年', size: '3 cm', layer: '中层',
    origin: ['南美洲亚马逊河上游水系：', '索利蒙伊斯河的支流溪流。'], fish: 'paracheirodon-innesi', fishDy: 0 },
  { rar: 'R', name: '斑马鱼', latin: 'Danio rerio', temp: '18-24℃', life: '最多5年', size: '3.8 cm', layer: '中层',
    origin: ['南亚：巴基斯坦、印度、孟加拉国、', '尼泊尔及缅甸，不丹也有记录。'], fish: 'danio-rerio', fishDy: 0 },
  { rar: 'R', name: '孔雀鱼', latin: 'Poecilia reticulata', temp: '22-28℃', life: '2-3年', size: '6 cm', layer: '上层',
    origin: ['南美洲及加勒比地区：委内瑞拉、', '巴巴多斯、特立尼达岛、巴西北部…'], fish: 'poecilia-reticulata', fishDy: 0 },
  { rar: 'R', name: '熊猫鼠', latin: 'Hoplisoma panda', temp: '22-25℃', life: '5-10年', size: '5 cm', layer: '底层',
    origin: ['南美洲：亚马逊河上游流域。'], fish: 'hoplisoma-panda', fishDy: 0 },
  { rar: 'R', name: '三角灯', latin: 'Trigonostigma heteromorpha', temp: '21-28℃', life: '5-8年', size: '5 cm', layer: '中层',
    origin: ['泰国南部、马来半岛、新加坡及', '印度尼西亚民丹岛一带水域。'], fish: 'trigonostigma-heteromorpha', fishDy: 0 },
  { rar: 'R', name: '柠檬灯', latin: 'Hyphessobrycon pulchripinnis', temp: '20-28℃', life: '约6年', size: '4 cm', layer: '中层',
    origin: ['南美洲：塔帕若斯河流域。'], fish: 'hyphessobrycon-pulchripinnis', fishDy: 0 },
  { rar: 'R', name: '月光鱼', latin: 'Xiphophorus maculatus', temp: '20-25℃', life: '约3年', size: '5 cm', layer: '中层',
    origin: ['中美洲：墨西哥韦拉克鲁斯至', '伯利兹北部。'], fish: 'xiphophorus-maculatus', fishDy: 0 },
  // ---- 扩充 R（8 条，接在既有 R 末尾）----
  { rar: 'R', name: '红鼻剪刀', latin: 'Hemigrammus bleheri', temp: '23-26℃', life: '5-6年', size: '6 cm', layer: '中层',
    origin: ['南美洲：内格罗河和梅塔河流域。'], fish: 'hemigrammus-bleheri', fishDy: 0 },
  { rar: 'R', name: '黑裙鱼', latin: 'Gymnocorymbus ternetzi', temp: '20-26℃', life: '3-6年', size: '6 cm', layer: '中层',
    origin: ['南美洲：巴拉圭河和瓜波雷河流域，', '向南至阿根廷。'], fish: 'gymnocorymbus-ternetzi', fishDy: 0 },
  { rar: 'R', name: '玛丽鱼', latin: 'Poecilia sphenops', temp: '21-28℃', life: '最多3年', size: '8 cm', layer: '上层',
    origin: ['中美洲至南美洲北部：墨西哥至', '哥伦比亚一带水域。'], fish: 'poecilia-sphenops', fishDy: 0 },
  { rar: 'R', name: '电光美人', latin: 'Melanotaenia praecox', temp: '23-27℃', life: '5-8年', size: '8 cm', layer: '上层',
    origin: ['印度尼西亚：新几内亚北部', '曼伯拉莫河水系。'], fish: 'melanotaenia-praecox', fishDy: 0 },
  { rar: 'R', name: '咖啡鼠', latin: 'Corydoras aeneus', temp: '21-27℃', life: '5-10年', size: '7 cm', layer: '底层',
    origin: ['南美洲：安第斯山脉以东，', '从哥伦比亚至拉普拉塔河流域。'], fish: 'corydoras-aeneus', fishDy: 0 },
  { rar: 'R', name: '小精灵鱼', latin: 'Otocinclus vittatus', temp: '25-28℃', life: '3-5年', size: '5 cm', layer: '底层',
    origin: ['南美洲：亚马逊河、奥里诺科河', '及巴拉那河流域。'], fish: 'otocinclus-vittatus', fishDy: 0 },
  { rar: 'R', name: '蓝曼龙', latin: 'Trichopodus trichopterus', temp: '24-30℃', life: '4-6年', size: '15 cm', layer: '上层',
    origin: ['东南亚：湄公河水系及马来半岛、', '印度尼西亚部分地区。'], fish: 'trichopodus-trichopterus', fishDy: 0 },
  { rar: 'R', name: '虎皮鱼', latin: 'Puntigrus tetrazona', temp: '23-28℃', life: '5-8年', size: '7 cm', layer: '中层',
    origin: ['东南亚：苏门答腊、婆罗洲及', '马来半岛。'], fish: 'puntigrus-tetrazona', fishDy: 0 },
  // ---- 第 5-8 页 · SR（15 张：4+4+4+3）----
  { rar: 'SR', name: '暹罗斗鱼', latin: 'Betta splendens', temp: '24-26℃', life: '3-5年', size: '6.5 cm', layer: '上层',
    origin: ['东南亚：湄公河流域。'], fish: 'betta-splendens', fishDy: 0 },
  { rar: 'SR', name: '宝莲灯', latin: 'Paracheirodon axelrodi', temp: '23-29℃', life: '4-5年', size: '3.5 cm', layer: '中层',
    origin: ['南美洲：奥里诺科河上游和', '内格罗河流域。'], fish: 'paracheirodon-axelrodi', fishDy: 0 },
  { rar: 'SR', name: '巧克力娃娃', short: '巧克力', latin: 'Carinotetraodon travancoricus', temp: '23-28℃', life: '约5年', size: '3.5 cm', layer: '中层',
    origin: ['印度。'], fish: 'carinotetraodon-travancoricus', fishDy: 0 },
  { rar: 'SR', name: '珍珠马甲', latin: 'Trichopodus leerii', temp: '24-30℃', life: '8年以上', size: '12 cm', layer: '上层',
    origin: ['东南亚：马来半岛、泰国及', '印度尼西亚苏门答腊和婆罗洲。'], fish: 'trichopodus-leerii', fishDy: 0 },
  { rar: 'SR', name: '丽丽鱼', latin: 'Trichogaster lalius', temp: '22-28℃', life: '4-6年', size: '9.5 cm', layer: '上层',
    origin: ['南亚：巴基斯坦、印度和孟加拉国。'], fish: 'trichogaster-lalius', fishDy: 0 },
  { rar: 'SR', name: '荷兰凤凰', latin: 'Mikrogeophagus ramirezi', temp: '27-30℃', life: '2-3年', size: '4 cm', layer: '底层',
    origin: ['南美洲：委内瑞拉和哥伦比亚', '奥里诺科河流域。'], fish: 'mikrogeophagus-ramirezi', fishDy: 0 },
  { rar: 'SR', name: '三间鼠', latin: 'Chromobotia macracanthus', temp: '24-30℃', life: '10-20年', size: '40 cm', layer: '底层',
    origin: ['印度尼西亚：苏门答腊和婆罗洲。'], fish: 'chromobotia-macracanthus', fishDy: 0 },
  // ---- 扩充 SR（8 条，接在既有 SR 末尾）----
  { rar: 'SR', name: '一眉道人', latin: 'Sahyadria denisonii', temp: '15-25℃', life: '约5年', size: '15 cm', layer: '中层',
    origin: ['印度：西高止山脉喀拉拉邦和', '卡纳塔克邦河流。'], fish: 'sahyadria-denisonii', fishDy: 0 },
  { rar: 'SR', name: '火翅金钻灯', short: '火翅', latin: 'Danio margaritatus', temp: '20-26℃', life: '3-5年', size: '3 cm', layer: '中层',
    origin: ['东南亚：缅甸掸邦南部萨尔温江', '水系及泰国北部。'], fish: 'danio-margaritatus', fishDy: 0 },
  { rar: 'SR', name: '霓虹燕子', latin: 'Pseudomugil furcatus', temp: '24-27℃', life: '1-2年', size: '5 cm', layer: '上层',
    origin: ['巴布亚新几内亚东部低地：', '戴克阿克兰湾至科林伍德湾。'], fish: 'pseudomugil-furcatus', fishDy: 0 },
  { rar: 'SR', name: '玻璃猫', latin: 'Kryptopterus vitreolus', temp: '20-26℃', life: '6-8年', size: '8 cm', layer: '中层',
    origin: ['东南亚：泰国半岛及东南部，', '马来半岛北部亦有记录。'], fish: 'kryptopterus-vitreolus', fishDy: 0 },
  { rar: 'SR', name: '黄金大胡子', short: '大胡子', latin: 'Ancistrus cirrhosus', temp: '22-28℃', life: '8-12年', size: '15 cm', layer: '底层',
    origin: ['南美洲：巴拉那河与乌拉圭河流域。'], fish: 'ancistrus-cirrhosus', fishDy: 0 },
  { rar: 'SR', name: '蛇仔鱼', latin: 'Pangio kuhlii', temp: '21-26℃', life: '约10年', size: '10 cm', layer: '底层',
    origin: ['东南亚：马来半岛、苏门答腊及', '婆罗洲的缓流溪流。'], fish: 'pangio-kuhlii', fishDy: 0 },
  { rar: 'SR', name: '斑马雀', latin: 'Maylandia zebra', temp: '24-28℃', life: '8-10年', size: '12 cm', layer: '中层',
    origin: ['非洲：马拉维湖岩石沿岸水域。'], fish: 'maylandia-zebra', fishDy: 0 },
  { rar: 'SR', name: '兰寿金鱼', latin: 'Carassius auratus (Ranchu)', temp: '18-26℃', life: '10-15年', size: '15 cm', layer: '中层',
    origin: ['中国：人工培育的金鱼品系。'], fish: 'carassius-auratus-ranchu', fishDy: 0 },
  // ---- 第 9-11 页 · SSR（12 张：4+4+4；白云金丝 / 金鱼为中国原生鱼，稀有度上调）----
  { rar: 'SSR', name: '红魔鬼', latin: 'Amphilophus citrinellus', temp: '21-26℃', life: '10-12年', size: '35 cm', layer: '中层',
    origin: ['尼加拉瓜和哥斯达黎加：圣胡安河流域，', '包括尼加拉瓜湖、马那瓜湖…'], fish: 'amphilophus-citrinellus', fishDy: 0 },
  { rar: 'SSR', name: '地图鱼', latin: 'Astronotus ocellatus', temp: '20-28℃', life: '10-13年', size: '35 cm', layer: '中层',
    origin: ['南美洲：亚马逊河西部及', '奥里诺科河流域。'], fish: 'astronotus-ocellatus', fishDy: 0 },
  { rar: 'SSR', name: '斑马异型', latin: 'Hypancistrus zebra', temp: '26-30℃', life: '10-15年', size: '7 cm', layer: '底层',
    origin: ['巴西：欣古河流域。'], fish: 'hypancistrus-zebra', fishDy: 0 },
  { rar: 'SSR', name: '白云金丝', latin: 'Tanichthys albonubes', temp: '14-22℃', life: '5-7年', size: '4 cm', layer: '上层',
    origin: ['中国广东：广州白云山及汕尾一带，', '海南和越南北部广宁省也有野生种群。'], fish: 'tanichthys-albonubes', fishDy: 0 },
  { rar: 'SSR', name: '金鱼', latin: 'Carassius auratus', temp: '20-22℃', life: '10-30年', size: '10 cm', layer: '中层',
    origin: ['东亚：中国和日本，其他地区多为', '人工引入种群。'], fish: 'carassius-auratus', fishDy: 0 },
  { rar: 'SSR', name: '神仙鱼', latin: 'Pterophyllum scalare', temp: '26-30℃', life: '8-10年', size: '10.5 cm', layer: '中层',
    origin: ['南美洲：亚马逊河流域，包括', '乌卡亚利河与索利蒙伊斯河等。'], fish: 'pterophyllum-scalare', fishDy: 0 },
  // ---- 扩充 SSR（6 条，接在既有 SSR 末尾）----
  { rar: 'SSR', name: '埃及神仙', latin: 'Pterophyllum altum', temp: '28-30℃', life: '约10年', size: '20 cm', layer: '中层',
    origin: ['南美洲：内格罗河上游及', '奥里诺科河上游支流。'], fish: 'pterophyllum-altum', fishDy: 0 },
  { rar: 'SSR', name: '皇冠六间', latin: 'Cyphotilapia frontosa', temp: '23-27℃', life: '10-15年', size: '35 cm', layer: '中层',
    origin: ['非洲：坦噶尼喀湖北半部，', '为该湖特有种。'], fish: 'cyphotilapia-frontosa', fishDy: 0 },
  { rar: 'SSR', name: '金线皇冠豹', short: '皇冠豹', latin: 'Panaque nigrolineatus', temp: '23-29℃', life: '10-15年', size: '40 cm', layer: '底层',
    origin: ['南美洲：奥里诺科河及亚马逊河', '中下游南岸支流。'], fish: 'panaque-nigrolineatus', fishDy: 0 },
  { rar: 'SSR', name: '黑魔鬼', latin: 'Apteronotus albifrons', temp: '23-28℃', life: '最多15年', size: '50 cm', layer: '底层',
    origin: ['南美洲：委内瑞拉至巴拉圭河', '与巴拉那河水系。'], fish: 'apteronotus-albifrons', fishDy: 0 },
  { rar: 'SSR', name: '招财鱼', latin: 'Osphronemus goramy', temp: '20-30℃', life: '20年以上', size: '45 cm', layer: '中层',
    origin: ['东南亚：苏门答腊、婆罗洲、', '爪哇及湄公河流域。'], fish: 'osphronemus-goramy', fishDy: 0 },
  { rar: 'SSR', name: '汗鲨', latin: 'Pangasianodon hypophthalmus', temp: '22-26℃', life: '约20年', size: '130 cm', layer: '底层',
    origin: ['东南亚：湄公河与昭披耶河流域。'], fish: 'pangasianodon-hypophthalmus', fishDy: 0 },
  // ---- 第 12-13 页 · UR（8 张：4+4）----
  { rar: 'UR', name: '亚洲龙鱼', latin: 'Scleropages formosus', temp: '24-30℃', life: '10-20年', size: '90 cm', layer: '上层',
    origin: ['东南亚：缅甸南部至马来半岛和', '印度尼西亚，以及泰国东部至豆蔻山脉。'], fish: 'scleropages-formosus', fishDy: 0 },
  { rar: 'UR', name: '七彩神仙', latin: 'Symphysodon aequifasciatus', temp: '26-30℃', life: '10-15年', size: '13.7 cm', layer: '中层',
    origin: ['南美洲：亚马逊河东部、下游，及', '内格罗河与索利蒙伊斯河以东支流。'], fish: 'symphysodon-aequifasciatus', fishDy: 0 },
  { rar: 'UR', name: '黑白魟', latin: 'Potamotrygon leopoldi', temp: '20-29℃', life: '20年以上', size: '盘径 40 cm', layer: '底层',
    origin: ['巴西：欣古河流域，', '包括欣古河和弗雷斯科河。'], fish: 'potamotrygon-leopoldi', fishDy: 0 },
  { rar: 'UR', name: '红尾鲶', latin: 'Phractocephalus hemioliopterus', temp: '21-26℃', life: '15年以上', size: '60 cm', layer: '底层',
    origin: ['南美洲：亚马逊河和奥里诺科河流域。'], fish: 'phractocephalus-hemioliopterus', fishDy: 0 },
  // ---- 扩充 UR（4 条，接在既有 UR 末尾）----
  { rar: 'UR', name: '锦鲤', latin: 'Cyprinus rubrofuscus', temp: '15-25℃', life: '25-35年', size: '90 cm', layer: '中层',
    origin: ['亚洲：黑龙江至红河水系，', '锦鲤为人工培育品系。'], fish: 'cyprinus-rubrofuscus', fishDy: 0 },
  { rar: 'UR', name: '龙睛金鱼', latin: 'Carassius auratus (Telescope)', temp: '18-26℃', life: '10-15年', size: '15 cm', layer: '中层',
    origin: ['中国：人工培育的金鱼品系。'], fish: 'carassius-auratus-telescope', fishDy: 0 },
  { rar: 'UR', name: '珍珠魟', latin: 'Potamotrygon motoro', temp: '24-26℃', life: '20年以上', size: '盘径 50 cm', layer: '底层',
    origin: ['南美洲：乌拉圭河、巴拉那河、', '奥里诺科河及亚马逊河流域。'], fish: 'potamotrygon-motoro', fishDy: 0 },
  { rar: 'UR', name: '巨骨舌鱼', latin: 'Arapaima gigas', temp: '24-30℃', life: '15-20年', size: '300 cm', layer: '上层',
    origin: ['南美洲：亚马逊河流域。'], fish: 'arapaima-gigas', fishDy: 0 },
];
// 缩略卡分页：按稀有度分组（R 15 张 4+4+4+3 / SR 15 张 4+4+4+3 / SSR 12 张 4+4+4 / UR 8 张 4+4），共 13 页
const PAGES = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14],
  [15, 16, 17, 18], [19, 20, 21, 22], [23, 24, 25, 26], [27, 28, 29],
  [30, 31, 32, 33], [34, 35, 36, 37], [38, 39, 40, 41],
  [42, 43, 44, 45], [46, 47, 48, 49],
];
const PAGE_TAGS = ['R', 'SR', 'SSR', 'UR'];
const PAGE_GROUPS = { R: [0, 1, 2, 3], SR: [4, 5, 6, 7], SSR: [8, 9, 10], UR: [11, 12] };
const HINT = '点选缩略卡切换，左右键翻页';
const LABELS = ['水温', '寿命', '水层', '原产地'];
// 稀有度色：与 data.js 的 RARITY 一致（= 稀有度标签的字描边色）
const RARITY = { R: '#4a8fb8', SR: '#8fa3b5', SSR: '#d9a43a', UR: '#e0607a' };
// 稀有度牌填充色（R/SR/SSR 更鲜亮突出；UR 用镭射彩虹）
const BADGE_FILL = {
  R: { base: '#3f98e0', hi: '#8ed4fc', lo: '#2a70b2' },
  SR: { base: '#8fb2e6', hi: '#cfe3fc', lo: '#6884bc' },
  SSR: { base: '#f4b62c', hi: '#ffe384', lo: '#c88a16' },
};

// 菱形宝石徽章的切面配色
const GEMS = {
  R: { line: '#122a4c', hi: '#e8f4fc', mid: '#6fa6d4', lo: '#3d6a9c', deep: '#274a76' },
  SR: { line: '#2a2c46', hi: '#ffffff', mid: '#c6b8e8', lo: '#8c7cc0', deep: '#5a4a8c' },
  SSR: { line: '#3e2a0a', hi: '#fff6cc', mid: '#efc454', lo: '#c08c24', deep: '#8a5e12' },
  UR: { line: '#3a1832', hi: '#ffe6f4', mid: '#ec8cba', lo: '#c05894', deep: '#8a3668' },
};
// 稀有度主题：v1 色相整体降饱和约 25–35%（SSR 画窗背景为金色系）
const THEMES = {
  R: {
    out: '#122a4c', rimHi: '#c2dcf0', rimLight: '#84b0d6', rimMid: '#4f82b2', rimLo: '#356090', line: '#1a365c',
    body: '#4a74a2', bodyHi: '#638eb9', bodyLo: '#3c618a', bodyPat: '#557fa9', mark: '#8fc4e8',
    winOut: '#17325a', winRimHi: '#c8e0f2', winRim: '#8db8da', winRimLo: '#527fa9', winIn: '#234870',
    sky: ['#b2d4ee', '#8cbadd', '#6a9fcb', '#5387b8'], rays: ['#dceef9', '#c2dff2', '#abd0e8', '#97c1dd'], dust: '#e6f3fb',
    plate: '#4f80ae', plateHi: '#84b2d6', plateLo: '#396087', plateStud: '#c2e0f4',
    panel: '#2e4f76', panelHi: '#48709a', panelLo: '#223c5c', head: '#28476c', headHi: '#48709a',
    box: '#3c6088', boxHi: '#5f88ae', boxLo: '#2c4a6c', boxOut: '#1a3253',
    text: '#f4f9fd', textDim: '#b9d3e6', textOut: '#0e2342',
  },
  SR: {
    out: '#2a2c46', rimHi: '#f6f7fb', rimLight: '#d6dbe8', rimMid: '#a9b3c9', rimLo: '#7f8ba7', line: '#303652',
    body: '#939bb8', bodyHi: '#b8bfd4', bodyLo: '#7881a1', bodyPat: '#a2aac2', mark: '#eef1fa',
    winOut: '#262a4a', winRimHi: '#eef1f8', winRim: '#c4cbe0', winRimLo: '#8a95b3', winIn: '#343b5e',
    sky: ['#e6ebf8', '#c8d1e8', '#a9b6d8', '#8f9dc8'], rays: ['#f6f8fd', '#e6ecf8', '#d6def2', '#c2cfea'], dust: '#ffffff',
    plate: '#99a2c0', plateHi: '#cad1e4', plateLo: '#747e9e', plateStud: '#f0f3fb',
    panel: '#3a4066', panelHi: '#58608c', panelLo: '#2b3050', head: '#33395c', headHi: '#58608c',
    box: '#4a5180', boxHi: '#6d76a6', boxLo: '#383e66', boxOut: '#22274a',
    text: '#f6f8fe', textDim: '#c3cbe4', textOut: '#1c1f3e',
  },
  SSR: {
    out: '#3e2a0a', rimHi: '#fbe9a8', rimLight: '#edc95c', rimMid: '#d6a83a', rimLo: '#b08524', line: '#4a3310',
    body: '#c99a34', bodyHi: '#e2b954', bodyLo: '#a87f22', bodyPat: '#d6a83e', mark: '#fbeaa8',
    winOut: '#2e2606', winRimHi: '#fbeaa8', winRim: '#edc95c', winRimLo: '#b88d26', winIn: '#5a4410',
    sky: ['#f5dd96', '#e9c264', '#d5a53c', '#be8d2a'], rays: ['#fff3c6', '#fbe6a2', '#f3d684', '#e8c66e'], dust: '#fff7dc',
    plate: '#d6a83a', plateHi: '#f0d474', plateLo: '#a87f22', plateStud: '#fbeaa8',
    panel: '#5c4412', panelHi: '#84661f', panelLo: '#46330c', head: '#523c0e', headHi: '#84661f',
    box: '#71561a', boxHi: '#9c7a2c', boxLo: '#5a4310', boxOut: '#3a2808',
    text: '#fdf8e8', textDim: '#ecd9a4', textOut: '#33200a',
  },
  UR: {
    out: '#3a1832', rimHi: '#f8d4e6', rimLight: '#e684b4', rimMid: '#c85e94', rimLo: '#9a4074', line: '#461e40',
    body: '#a04e86', bodyHi: '#c06ea2', bodyLo: '#823c6c', bodyPat: '#ae5c92', mark: '#f8c0d8',
    winOut: '#36163a', winRimHi: '#fbe4f2', winRim: '#ec96c4', winRimLo: '#c0609c', winIn: '#502256',
    sky: ['#f2d6ec', '#dfaede', '#c488ce', '#a86cbc'], rays: ['#fbecfa', '#f2d6f2', '#e6c0ea', '#d8acde'], dust: '#ffffff',
    plate: '#c85e94', plateHi: '#ea96be', plateLo: '#9a4074', plateStud: '#f8d4e6',
    panel: '#4e2248', panelHi: '#72396a', panelLo: '#3a1736', head: '#441b3f', headHi: '#72396a',
    box: '#5e2b58', boxHi: '#874780', boxLo: '#4a2046', boxOut: '#31122e',
    text: '#fdf4fa', textDim: '#ecc2e0', textOut: '#33102e',
  },
};
const RAINBOW = ['#7fcfe0', '#e8d47c', '#e88ab8', '#a890dc', '#e6a070', '#8fd4a8'];
const PAGE = ['#1b4b80', '#174170', '#133761', '#0f2d52'];
const GOLD = { hi: '#e6cb82', mid: '#caa35a', lo: '#96763a', dark: '#5a4420' };
const SPARK = '#cfe3f2';

// ============================ Zpix 点阵字（12px 原生网格 + 8× 超采样二值化） ============================
// Zpix 是 12px 点阵字库：只有 12px 及其整数倍落在设计网格上。浏览器在 12px 直接渲染时会因
// 亚像素定位把 1px 笔画拆成 0.4/0.5 覆盖率，>=128 直接二值化会把半强度边缘并入，导致
// 「魔/暹/温/寿/层」等复杂字笔画粘连。这里统一在 96px（8×）渲染，再按 8×8 块求覆盖率，
// 以 0.5 为阈值取 1-bit（笔画像素覆盖率为 1.0，边缘溢色仅 0.1，阈值切分后字形干净）。
// 其他字号一律由 scale 整数倍放大得到；14/16px 等非网格字号不再使用。
const FSIZE = 12, SS = 8, SIZES = [12];
let FONTS = {};
const OVERRIDE = {                                // Zpix 的小写 m/w 是实心块，用 5×7 字形覆盖
  m: ['#.#.#', '#####', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  w: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
};
function collectChars() {
  const parts = [...LABELS, HINT];
  for (const c of CARDS) parts.push(c.name, c.temp, c.life, c.size, c.layer, c.origin.join(''), c.latin);
  let s = parts.join('') + ' ';
  for (let i = 32; i < 127; i++) s += String.fromCharCode(i);
  return [...new Set([...s])].filter((ch) => ch !== '\n');
}
async function initFont() {
  const face = new FontFace('Zpix', 'url(data:font/woff2;base64,' + window.ZPIX_B64 + ')');
  await face.load();
  document.fonts.add(face);
  const K = SS, GW = 28, GH0 = 20, GX = GW * K;
  const c = document.createElement('canvas'); c.width = GX; c.height = GH0 * K;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false; x.fillStyle = '#ffffff'; x.textBaseline = 'top';
  x.font = (FSIZE * K) + 'px Zpix';
  const chars = collectChars();
  const cells = new Map(); let minY = GH0, maxY = -1;
  for (const ch of chars) {
    x.clearRect(0, 0, c.width, c.height);
    x.fillText(ch, 0, 0);
    const img = x.getImageData(0, 0, c.width, c.height).data;
    const bits = new Uint8Array(GW * GH0);
    let x1 = -1, y0 = GH0, y1 = -1, ink = false;
    for (let gy = 0; gy < GH0; gy++) for (let gx = 0; gx < GW; gx++) {
      let sum = 0;
      for (let j = 0; j < K; j++) {
        let p = ((gy * K + j) * GX + gx * K) * 4 + 3;
        for (let i = 0; i < K; i++, p += 4) sum += img[p];
      }
      if (sum * 2 >= 255 * K * K) {
        bits[gy * GW + gx] = 1; ink = true;
        if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy;
      }
    }
    cells.set(ch, { bits, x1, ink });
    if (ink && ch !== ' ') { if (y0 < minY) minY = y0; if (y1 > maxY) maxY = y1; }
  }
  // 字宽：回到 12px 度量（半角 6px，全角 12px）
  x.font = FSIZE + 'px Zpix';
  const advMap = new Map();
  for (const ch of chars) advMap.set(ch, Math.max(1, Math.round(x.measureText(ch).width)));
  const GH = Math.max(1, maxY - minY + 1);
  const glyphs = new Map();
  for (const ch of chars) {
    const cc = cells.get(ch), adv = advMap.get(ch);
    const w = Math.max(adv, cc.ink ? cc.x1 + 1 : 1);
    const bits = new Uint8Array(w * GH);
    for (let yy = 0; yy < GH; yy++) {
      const sy = minY + yy; if (sy < 0 || sy >= GH0) continue;
      for (let xx = 0; xx < w && xx < GW; xx++) if (cc.bits[sy * GW + xx]) bits[yy * w + xx] = 1;
    }
    glyphs.set(ch, { bits, w, h: GH, adv });
  }
  const n = glyphs.get('n');
  let nTop = GH, nBot = -1;
  if (n) for (let j = 0; j < GH; j++) { for (let k = 0; k < n.w; k++) if (n.bits[j * n.w + k]) { if (j < nTop) nTop = j; if (j > nBot) nBot = j; break; } }
  if (nBot < 0) { nTop = 0; nBot = 6; }
  const rows = nBot - nTop + 1;
  for (const ch of Object.keys(OVERRIDE)) {
    const art = OVERRIDE[ch], cols = 5, adv = 6;
    const bits = new Uint8Array(cols * GH);
    for (let i = 0; i < rows; i++) {
      const sr = Math.min(6, Math.floor(i * 7 / rows));
      for (let k = 0; k < cols; k++) if (art[sr][k] === '#') bits[(nTop + i) * cols + k] = 1;
    }
    glyphs.set(ch, { bits, w: cols, h: GH, adv });
  }
  FONTS[FSIZE] = { glyphs, GH };
}
function textW(str, size = 12, s = 1) {
  const F = FONTS[size]; let w = 0;
  for (const ch of str) { const gl = F.glyphs.get(ch); w += gl ? gl.adv : Math.ceil(size * 0.55); }
  return (w - (str.length ? 1 : 0)) * s;
}
function drawText(str, x, y, color, o = {}) {
  const size = o.size || 12, s = o.scale || 1, F = FONTS[size];
  const w = textW(str, size, s);
  if (o.align === 'center') x -= Math.round(w / 2);
  else if (o.align === 'right') x -= w;
  const blit = (dx, dy, col) => {
    T.fillStyle = col;
    let tx = x + dx;
    for (const ch of str) {
      const gl = F.glyphs.get(ch);
      if (!gl) { tx += Math.ceil(size * 0.55) * s; continue; }
      for (let j = 0; j < gl.h; j++) {
        const shear = o.italic ? Math.round((gl.h - 1 - j) * 0.16) * s : 0;
        const py = y + dy + j * s;
        for (let k = 0; k < gl.w; k++) if (gl.bits[j * gl.w + k]) T.fillRect(tx + k * s + shear, py, s, s);
      }
      tx += gl.adv * s;
    }
  };
  const so = o.shadowOff || [1, 1];
  if (o.shadow) blit(so[0] * s, so[1] * s, o.shadow);
  if (o.outline) {
    if (o.bold) {
      for (const [ox, oy] of [[-1, 0], [1, 0], [2, 0], [0, -1], [0, 1], [1, -1], [1, 1]]) blit(ox * s, oy * s, o.outline);
    } else {
      blit(-s, 0, o.outline); blit(s, 0, o.outline); blit(0, -s, o.outline); blit(0, s, o.outline);
    }
  }
  if (o.bold) blit(s, 0, color);
  blit(0, 0, color);
  return w;
}

// ============================ 装饰件（菱形角饰） ============================
function hexRgb(h) { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const m = (i) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
  return '#' + m(0) + m(1) + m(2);
}
/** 方格菱形：半径 R 个 cell×cell 方块，(cx,cy) 为中心；斜边台阶 = cell px，与画面像素方格一致 */
function cdia(cx, cy, R, cell, color) {
  if (R < 0) return;
  T.fillStyle = color;
  const bx = cx - (cell >> 1), by = cy - (cell >> 1);
  for (let dj = -R; dj <= R; dj++) {
    const hw = R - Math.abs(dj);
    T.fillRect(bx - hw * cell, by + dj * cell, (2 * hw + 1) * cell, cell);
  }
}
/** 分层菱形钉（2px 方格菱形）：深色外圈 → 亮银 → 主题亮色 → 亮银 → 白芯 */
function dstud(cx, cy, r, th) {
  cdia(cx, cy, r, 2, th.out);
  if (r >= 2) cdia(cx, cy, r - 1, 2, r === 2 ? th.mark : th.plateStud);
  if (r >= 3) cdia(cx, cy, r - 2, 2, th.mark);
  if (r >= 4) cdia(cx, cy, r - 3, 2, th.plateStud);
  R(cx - 1, cy - 1, 2, 2, '#ffffff');
}
/** 四角（v9 纹样去藤蔓）：分层 2px 方格菱形角钉 r5 + 两颗边框副菱形 r2（无藤蔓线） */
function cardCorner(ox, oy, dx, dy, th) {
  dstud(ox + dx * 16, oy + dy * 16, 5, th);
  dstud(ox + dx * 60, oy + dy * 8, 2, th);
  dstud(ox + dx * 8, oy + dy * 60, 2, th);
}
/** 分隔饰线：1px 细直线 + 端点小菱形 + 左右伴随菱形 + 中央分层菱形（无波纹；r 为中央菱形半径） */
function ornLine(yc, th, r) {
  const side = r >= 3 ? 2 : 1, fx = r >= 3 ? 16 : 15;
  const lc = mixHex(th.mark, th.panel, 0.3);
  R(43, yc, 82, 1, lc);
  R(176, yc, 82, 1, lc);
  dstud(37, yc, side, th);
  dstud(263, yc, side, th);
  dstud(150 - fx, yc, side, th);
  dstud(150 + fx, yc, side, th);
  dstud(150, yc, r, th);
}
/** 双箭头体长符号（11×5） */
function arrowPx(ax, ay, c) {
  for (const [dx, dy] of [[0, 0], [10, 0], [0, 4], [10, 4]]) P(ax + dx, ay + dy, c);
  R(ax, ay + 1, 3, 1, c); R(ax + 8, ay + 1, 3, 1, c);
  R(ax, ay + 2, 11, 1, c);
  R(ax, ay + 3, 3, 1, c); R(ax + 8, ay + 3, 3, 1, c);
}

function drawGem(cx, cy, rad, g, out) {              // 2px 方格菱形宝石徽章
  const cell = 2, bx = cx - 1, by = cy - 1;
  cdia(cx, cy, rad, cell, out);
  cdia(cx, cy, rad - 1, cell, '#ffffff');
  cdia(cx, cy, rad - 2, cell, g.line);
  cdia(cx, cy, rad - 3, cell, g.mid);
  const rr = rad - 4;
  for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
    if (Math.abs(di) + Math.abs(dj) > rr) continue;
    const inner = Math.abs(di) + Math.abs(dj) <= Math.round(rr * 0.5);
    let c;
    if (dj <= 0) c = di <= 0 ? g.hi : (inner ? g.hi : g.mid);
    else c = di <= 0 ? (inner ? g.mid : g.lo) : (inner ? g.lo : g.deep);
    R(bx + di * cell, by + dj * cell, cell, cell, c);
  }
  R(bx - 3 * cell, by - 3 * cell, cell, cell, '#ffffff');
  R(bx - 2 * cell, by - 3 * cell, cell, cell, '#ffffff');
  R(bx - 3 * cell, by - 2 * cell, cell, cell, '#ffffff');
}
function drawCoin(cx, cy, r, th) {                // 粗环圆形星徽
  ellipse(cx, cy, r + 4, r + 4, th.line);
  ellipse(cx, cy, r + 2, r + 2, '#ffffff');
  ellipse(cx, cy, r, r, th.line);
  ellipse(cx, cy, r - 2, r - 2, th.plate);
  ellipse(cx, cy, r - 4, r - 4, th.plateHi);
  ellipse(cx + 1, cy + 1, r - 6, r - 6, th.plate);
  star4(cx, cy, Math.max(2, r - 7), th.plateStud, '#ffffff');
  R(cx - r + 2, cy - r + 2, 2, 2, '#ffffff');
}

// ============================ 稀有度标签（鲜亮填充；UR 彩色镭射；左右菱形钉） ============================
function badgeFill(x, y, w, h, rarKey, rad) {
  const col = RARITY[rarKey];
  const ix = x + 2, iy = y + 2, iw = w - 4, ih = h - 4;
  if (rarKey === 'UR') {                          // 彩色镭射：斜向彩虹带 + 白色高光斜带
    const L = ['#ff7ab8', '#ffb066', '#ffe66e', '#8fe08e', '#6fd2f8', '#b08cff'];
    for (let j = 0; j < ih; j++) {
      const ins = rrInset(rad, j, ih);
      for (let i = ins; i < iw - ins; i++) {
        let c = L[Math.floor((i + j) / 9) % L.length];
        if (((i * 2 - j + 200) % 44) < 7) c = mixHex(c, '#ffffff', 0.6);
        if (j === 0) c = mixHex(c, '#ffffff', 0.5);
        if (j === ih - 1) c = mixHex(c, '#3a1832', 0.35);
        R(ix + i, iy + j, 1, 1, c);
      }
    }
    return;
  }
  const F = BADGE_FILL[rarKey];
  rrect(ix, iy, iw, ih, rad, F.base);
  rrect(ix + 1, iy + 1, iw - 2, 4, Math.max(1, rad - 1), F.hi);
  rrect(ix + 1, iy + ih - 5, iw - 2, 4, Math.max(1, rad - 1), F.lo);
}
/** 右上角稀有度标签：鲜亮缎带牌（UR 为彩色镭射），左右方格菱形钉，白字 + 稀有度色描边 + 稀有色系暗影 */
function drawBadge(x, y, rarKey, h = 28, size = 12, bold = true) {
  const col = RARITY[rarKey], tag = rarKey;
  const big = h >= 26;
  const w = textW(tag, size) + (bold ? 1 : 0) + (big ? 16 : 12);
  const cy = y + (h >> 1);
  if (big) {
    for (const pxc of [x - 5, x + w + 4]) {
      cdia(pxc, cy, 3, 2, '#0e1a2b');
      cdia(pxc, cy, 2, 2, col);
      R(pxc - 1, cy - 1, 2, 2, '#ffffff');
    }
  } else {
    for (const pxc of [x - 3, x + w + 2]) {
      diam(pxc, cy, 3, '#0e1a2b'); diam(pxc, cy, 2, col); P(pxc, cy, '#ffffff');
    }
  }
  rrect(x - 1, y - 1, w + 2, h + 2, 7, '#0e1a2b');
  rrect(x, y, w, h, 6, mixHex(col, '#ffffff', 0.42));
  badgeFill(x, y, w, h, rarKey, 4);
  const ty = y + ((h - 12) >> 1) - 1;
  drawText(tag, x + (w >> 1), ty, '#ffffff', { size, align: 'center', outline: col, shadow: mixHex(col, '#000000', 0.58), bold });
  return w;
}

// ============================ 大卡 300×412 ============================
function drawBig(card, img, sil) {
  const th = THEMES[card.rar], rar = RARITY[card.rar], gem = GEMS[card.rar];

  // ---- 外框：描边 + 高光边 + UR 彩虹镶边 + 内暗线 ----
  rrect(0, 0, BW, BH, 16, th.out);
  rimPaint(2, 2, BW - 4, BH - 4, 14, 9, th.rimHi, th.rimLight, th.rimMid, th.rimLo);
  if (card.rar === 'UR') {
    ringPx(2, 2, BW - 4, BH - 4, 14, 9, (px, py, side, d) => {
      if (d < 6) return;
      T.fillStyle = RAINBOW[Math.floor((px + py * 1.35) / 15) % RAINBOW.length];
      T.fillRect(px, py, 1, 1);
    });
  }
  rring(11, 11, BW - 22, BH - 22, 9, 3, th.line);
  // ---- 底板：斜向受光 + 斜纹 ----
  rrect(14, 14, BW - 28, BH - 28, 7, th.body);
  for (let j = 0; j < BH - 28; j++) {
    const ins = rrInset(7, j, BH - 28), ry = 14 + j;
    for (let i = ins; i < BW - 28 - ins; i++) {
      const rx = 14 + i;
      const t1 = 54 + Math.floor(i * 0.2);
      const t2 = BH - 28 - 54 - Math.floor((BW - 28 - i) * 0.14);
      let c;
      if (j < t1) c = th.bodyHi; else if (j > t2) c = th.bodyLo; else c = ((rx + ry) % 8 < 2) ? th.bodyPat : th.body;
      if (j === t1 || j === t2) c = th.bodyPat;
      T.fillStyle = c; T.fillRect(rx, ry, 1, 1);
    }
  }
  rring(14, 14, BW - 28, BH - 28, 7, 1, th.mark);       // 亮饰线
  // 四角：分层菱形角钉 + 副菱形（2px 方格阶梯，无藤蔓）
  cardCorner(0, 0, 1, 1, th); cardCorner(BW, 0, -1, 1, th);
  cardCorner(0, BH, 1, -1, th); cardCorner(BW, BH, -1, -1, th);
  // 四边中点分层菱形钉
  for (const [mx, my] of [[150, 9], [150, 403], [9, 206], [291, 206]]) dstud(mx, my, 4, th);

  // ---- 画窗 (20,20) 260×168：标本区 244×136 + 标尺条 16 ----
  const wx = 20, wy = 20, ww = 260, wh = 168;
  rrect(wx, wy, ww, wh, 8, th.out);
  rimPaint(wx + 2, wy + 2, ww - 4, wh - 4, 6, 4, th.winRimHi, th.winRimHi, th.winRimLo, th.winRimLo);
  rrect(wx + 6, wy + 6, ww - 12, wh - 12, 4, th.line);
  const cx0 = wx + 8, cy0 = wy + 8, cw2 = ww - 16;      // 28,28 244×152
  const PICT_H = 136, RULER_H = 16;
  for (let j = 0; j < PICT_H; j++) {
    const band = Math.min(3, Math.floor(j / 34));
    R(cx0, cy0 + j, cw2, 1, th.sky[band]);
    for (const [c0, wd, col] of [[cw2 + 6, 22, th.rays[band]], [cw2 - 62, 9, th.rays[band]], [cw2 - 120, 26, th.sky[Math.max(0, band - 1)]]]) {
      const cxk = c0 - j * 0.66;
      const xa = Math.max(0, Math.round(cxk - wd / 2)), xb = Math.min(cw2 - 1, Math.round(cxk + wd / 2));
      if (xb >= xa) R(cx0 + xa, cy0 + j, xb - xa + 1, 1, col);
    }
  }
  for (const [dx, dy] of [[186, 92], [198, 100], [174, 106], [210, 84], [44, 24]]) P(cx0 + dx, cy0 + dy, th.dust);
  // 星芒（画在鱼下层，避免遮挡）
  star4(cx0 + 214, cy0 + 34, 6, th.plateStud, '#ffffff');
  star4(cx0 + 230, cy0 + 62, 3, th.plateStud, null);
  star4(cx0 + 202, cy0 + 118, 4, th.plateStud, '#ffffff');
  star4(cx0 + 22, cy0 + 96, 3, th.plateStud, null);
  // 左上方格菱形宝石徽章 + 左下圆形星徽（外圈 8 枚放射光针）
  drawGem(cx0 + 13, cy0 + 13, 10, gem, th.out);
  const ccx = cx0 + 19, ccy = cy0 + PICT_H - 20;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, long = k % 2 === 0, r1 = long ? 19 : 17;
    for (let t = 15; t <= r1; t++) {
      const px = ccx + Math.round(Math.cos(a) * t), py = ccy + Math.round(Math.sin(a) * t);
      if (px >= cx0 && px < cx0 + cw2 && py >= cy0 && py < cy0 + PICT_H) P(px, py, long ? th.plateStud : th.mark);
    }
  }
  drawCoin(ccx, ccy, 9, th);
  // 小鱼：先垫一层右下方偏移的稀有度色系半透明剪影，再画鱼身
  if (img) {
    const fx = cx0 + ((cw2 - img.width) >> 1), fy = cy0 + ((PICT_H - img.height) >> 1) + card.fishDy;
    if (sil) T.drawImage(sil, fx + 3, fy + 3);
    T.drawImage(img, fx, fy);
  }
  // 标尺条
  R(cx0, cy0 + PICT_H, cw2, 2, th.winRimHi);
  R(cx0, cy0 + PICT_H + 2, cw2, RULER_H - 2, th.winIn);
  for (let i = 0; i < 40; i++) {
    const tx = cx0 + 5 + i * 6, big = i % 5 === 0;
    R(tx, cy0 + PICT_H + RULER_H - (big ? 10 : 6), 2, big ? 9 : 5, th.winRim);
  }
  // 右上稀有度标签（骑在画窗右上框角上，左右方格菱形钉）
  const bw = textW(card.rar, 12) + 1 + 16;
  drawBadge(cx0 + cw2 - bw - 13, cy0 - 2, card.rar, 28, 12, true);

  // ---- 数据面板 (20,192) 260×204 ----
  const px0 = 20, py0 = 192, pw = 260, ph = 204;
  rrect(px0, py0, pw, ph, 8, th.out);
  rrect(px0 + 2, py0 + 2, pw - 4, ph - 4, 6, th.panel);
  R(px0 + 8, py0 + 2, pw - 16, 1, th.panelHi);
  R(px0 + 8, py0 + ph - 3, pw - 16, 1, th.panelLo);

  // ① 名称标签：翼耳名牌（翼耳 + 高亮线 + 四角方格菱形 + 稀有度色条）
  //    鱼种名 24px（描边 + 右下投影）；正下方为拉丁名原文（斜体）；右侧右对齐体长 + 双箭头
  for (const [tx, hx] of [[23, 27], [266, 270]]) {
    rrect(tx, 216, 11, 26, 4, th.line);
    rrect(tx + 2, 218, 7, 22, 3, th.head);
    R(hx - 1, 218, 5, 1, th.headHi);
    R(hx - 1, 237, 5, 1, th.panelLo);
  }
  rrect(32, 200, 236, 58, 7, th.line);
  rrect(34, 202, 232, 54, 6, th.head);
  R(38, 202, 224, 1, th.headHi);
  R(38, 254, 224, 1, th.panelLo);
  for (const [sx, sy] of [[39, 207], [261, 207], [39, 249], [261, 249]]) { cdia(sx, sy, 1, 2, th.plateStud); P(sx, sy, '#ffffff'); }
  R(42, 210, 6, 22, rar);
  drawText(card.name, 56, 207, th.text, { size: 12, scale: 2, outline: th.textOut, shadow: mixHex(th.textOut, '#000000', 0.55), shadowOff: [2, 3] });
  drawText(card.latin, 57, 236, th.textDim, { size: 12, italic: true });
  const szw = drawText(card.size, 252, 209, th.text, { size: 12, align: 'right' });
  const ax = 252 - szw - 17, ay = 213;
  arrowPx(ax + 1, ay + 1, th.textOut);
  arrowPx(ax, ay, th.mark);

  // 细直线 + 分层菱形分隔饰线
  ornLine(265, th, 3);

  // ② 鱼类信息标签：水温 / 寿命 / 水层（一行三盒）+ 原产地（整宽盒，最多两行）
  const chamfer = (bx, by, w) => {                 // 右上角切角 + 斜边饰线
    poly([[bx + w - 6, by - 1], [bx + w + 1, by - 1], [bx + w + 1, by + 6]], th.panel);
    for (let k = 0; k < 7; k++) P(bx + w - 7 + k, by + k, th.boxOut);
    for (let k = 0; k < 5; k++) P(bx + w - 8 + k, by + k + 1, th.boxHi);
  };
  const box = (bx, by, w, h, label, value) => {
    rrect(bx, by, w, h, 4, th.boxOut);
    rrect(bx + 2, by + 2, w - 4, h - 4, 3, th.box);
    R(bx + 5, by + 2, w - 17, 1, th.boxHi);
    R(bx + 2, by + 4, 1, h - 8, th.boxHi);
    R(bx + 5, by + h - 3, w - 10, 1, th.boxLo);
    chamfer(bx, by, w);
    drawText(label, bx + 8, by + 8, th.textDim, { size: 12 });
    drawText(value, bx + 8, by + 24, th.text, { size: 12 });
  };
  box(28, 274, 78, 44, LABELS[0], card.temp);
  box(111, 274, 78, 44, LABELS[1], card.life);
  box(194, 274, 78, 44, LABELS[2], card.layer);
  rrect(28, 322, 244, 58, 4, th.boxOut);
  rrect(30, 324, 240, 54, 3, th.box);
  R(33, 324, 220, 1, th.boxHi);
  R(30, 326, 1, 50, th.boxHi);
  R(33, 379, 234, 1, th.boxLo);
  chamfer(28, 322, 244);
  drawText(LABELS[3], 36, 330, th.textDim, { size: 12 });
  drawText(card.origin[0], 36, 346, th.text, { size: 12 });
  if (card.origin[1]) drawText(card.origin[1], 36, 360, th.text, { size: 12 });

  // 底部细直线 + 小菱形分隔饰线
  ornLine(386, th, 2);
}

// ============================ 缩略卡 68×92：只显示鱼图 / 稀有度 / 装饰名牌（不写鱼名与拉丁名） ============================
function drawThumb(card, img, sil) {
  const th = THEMES[card.rar];
  rrect(0, 0, TW, TH, 8, th.out);
  rimPaint(1, 1, TW - 2, TH - 2, 7, 4, th.rimHi, th.rimLight, th.rimMid, th.rimLo);
  if (card.rar === 'UR') {
    ringPx(1, 1, TW - 2, TH - 2, 7, 4, (px, py, side, d) => {
      if (d < 2) return;
      T.fillStyle = RAINBOW[Math.floor((px + py * 1.35) / 9) % RAINBOW.length];
      T.fillRect(px, py, 1, 1);
    });
  }
  rring(4, 4, TW - 8, TH - 8, 4, 1, th.line);
  // 画窗
  rrect(6, 6, TW - 12, 46, 4, th.winOut);
  rimPaint(8, 8, TW - 16, 42, 3, 2, th.winRimHi, th.winRim, th.winRimLo, th.winRimLo);
  rrect(11, 11, TW - 22, 36, 2, th.sky[1]);
  for (let j = 0; j < 36; j++) {
    R(11, 11 + j, TW - 22, 1, th.sky[Math.min(3, Math.floor(j / 9))]);
    const cxk = (TW - 22) + 4 - j * 0.5, xa = Math.max(0, Math.round(cxk - 4)), xb = Math.min(TW - 23, Math.round(cxk + 4));
    if (xb >= xa) R(11 + xa, 11 + j, xb - xa + 1, 1, th.rays[Math.min(3, Math.floor(j / 9))]);
  }
  if (img) {
    const fx = 11 + (((TW - 22) - img.width) >> 1), fy = 11 + ((36 - img.height) >> 1) + 2;
    if (sil) T.drawImage(sil, fx + 2, fy + 2);
    T.drawImage(img, fx, fy);
  }
  // 稀有度标签（右上，左右小菱形钉）
  const bw = textW(card.rar, 12) + 12;
  drawBadge(TW - 9 - bw, 6, card.rar, 18, 12, false);
  // 名牌（小翼耳 + 小菱形钉 + 鱼种名）
  rrect(2, 59, 6, 20, 2, th.line); rrect(4, 61, 4, 16, 1, th.head);
  rrect(TW - 8, 59, 6, 20, 2, th.line); rrect(TW - 6, 61, 4, 16, 1, th.head);
  rrect(6, 55, TW - 12, 29, 4, th.line);
  rrect(8, 57, TW - 16, 25, 3, th.plate);
  R(10, 57, TW - 20, 1, th.plateHi);
  R(10, 80, TW - 20, 1, th.plateLo);
  // 图鉴缩略卡：仅在名牌内显示鱼种中文名（不显示拉丁名；卡片下方无文字）
  drawText(card.short || card.name, TW >> 1, 62, '#ffffff', { size: 12, align: 'center', shadow: th.textOut });
}

// ============================ 背景与页面 ============================
function cornerFlourish(ox, oy, sx, sy) {
  const m = (u, v) => [ox + sx * u, oy + sy * v];
  curl(ox + sx * 34, oy + sy * 15, 12, 3, 1.4, 3, GOLD.dark, sx * sy > 0 ? 1 : -1);
  curl(ox + sx * 34 + 1, oy + sy * 15 + 1, 12, 3, 1.4, 2, GOLD.mid, sx * sy > 0 ? 1 : -1);
  curl(ox + sx * 15, oy + sy * 34, 12, 3, 1.4, 3, GOLD.dark, sx * sy > 0 ? -1 : 1);
  curl(ox + sx * 15 + 1, oy + sy * 34 + 1, 12, 3, 1.4, 2, GOLD.mid, sx * sy > 0 ? -1 : 1);
  const seg = (u0, v0, u1, v1, c) => { for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) { const p = m(u, v); R(p[0], p[1], 1, 1, c); } };
  seg(4, 4, 18, 6, GOLD.dark); seg(5, 5, 18, 5, GOLD.hi);
  seg(4, 4, 6, 18, GOLD.dark); seg(5, 5, 5, 18, GOLD.hi);
  const stud = (u, v, r, c) => { const p = m(u, v); diam(p[0], p[1], r, c); };
  stud(8, 8, 3, GOLD.dark); stud(8, 8, 2, GOLD.mid); stud(7, 7, 1, GOLD.hi);
  stud(46, 28, 2, GOLD.dark); stud(46, 28, 1, GOLD.mid);
  stud(28, 46, 2, GOLD.dark); stud(28, 46, 1, GOLD.mid);
}

const BIG_CACHE = [], THUMB_CACHE = [];
let sel = 0, page = 0;
const pageOf = (i) => PAGES.findIndex((p) => p.includes(i));

/** 当前页缩略卡横坐标：4 张时 = [26,106,186,266]（与 v9 一致）；3 张时居中 = [66,146,226] */
function thumbXs(pg) {
  const ids = PAGES[pg], n = ids.length;
  const total = n * TW + (n - 1) * 12;
  const x0 = Math.floor((W - total) / 2);
  return ids.map((_, k) => x0 + k * (TW + 12));
}
/** 分页条布局（画布坐标）：[◀] R SR SSR UR [▶]（y=560..580）+ 6 个页码点（y=584..589） */
const PAGER_Y = 560, PAGER_H = 20, DOTS_Y = 584;
function pagerLayout() {
  const gap = 4, widths = PAGE_TAGS.map((t) => textW(t, 12) + 14);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let x = Math.floor((W - total) / 2);
  const tabs = widths.map((w) => { const r = { x, y: PAGER_Y, w, h: PAGER_H }; x += w + gap; return r; });
  const bo = 20, bg = 8, dn = PAGES.length, dw = 5, dg = 5;
  let dx = Math.floor((W - (dn * dw + (dn - 1) * dg)) / 2);
  const dots = PAGES.map(() => { const r = { x: dx, y: DOTS_Y, w: dw, h: dw }; dx += dw + dg; return r; });
  return {
    tabs, dots,
    prev: { x: tabs[0].x - bg - bo, y: PAGER_Y, w: bo, h: PAGER_H },
    next: { x: tabs[tabs.length - 1].x + tabs[tabs.length - 1].w + bg, y: PAGER_Y, w: bo, h: PAGER_H },
  };
}
function drawPageDot(r, active, tag) {
  const col = RARITY[tag];
  rrect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 2, '#0c1c33');
  rrect(r.x, r.y, r.w, r.h, 1, active ? col : '#2a5a8c');
  if (active) R(r.x + 1, r.y, r.w - 2, 1, mixHex(col, '#ffffff', 0.5));
}
function drawPagerArrow(r, dir, on) {
  rrect(r.x, r.y, r.w, r.h, 5, '#0c1c33');
  rrect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4, on ? '#245282' : '#173356');
  R(r.x + 3, r.y + 1, r.w - 6, 1, on ? '#3f74a8' : '#22436c');
  const cx = r.x + (r.w >> 1), cy = r.y + (r.h >> 1), c = on ? '#e4f0fa' : '#5d7fa6';
  for (let i = 0; i < 5; i++) R(dir > 0 ? cx - 3 + i : cx + 3 - i, cy - 4 + i, 1, 9 - 2 * i, c);
}
function drawPagerTab(r, tag, active) {
  const col = RARITY[tag], ty = r.y + ((r.h - 12) >> 1) - 1;
  if (active) {
    rrect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 6, '#0c1c33');
    rrect(r.x, r.y, r.w, r.h, 5, col);
    rrect(r.x + 1, r.y + 1, r.w - 2, 5, 4, mixHex(col, '#ffffff', 0.42));
    rrect(r.x + 1, r.y + r.h - 5, r.w - 2, 4, 4, mixHex(col, '#000000', 0.22));
    drawText(tag, r.x + (r.w >> 1), ty, '#ffffff', { size: 12, align: 'center', outline: '#0e1a2b', shadow: mixHex(col, '#000000', 0.55) });
  } else {
    rrect(r.x, r.y, r.w, r.h, 5, '#0c1c33');
    rrect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4, '#1c416e');
    R(r.x + 3, r.y + 1, r.w - 6, 1, '#2f5f92');
    drawText(tag, r.x + (r.w >> 1), ty, '#9cc0dd', { size: 12, align: 'center', shadow: '#0c1c33' });
  }
}

function drawSheet() {
  for (let i = 0; i < 4; i++) R(0, i * 160, W, 160, PAGE[i]);
  cornerFlourish(10, H - 10, 1, -1);
  cornerFlourish(W - 10, H - 10, -1, -1);
  const sp = [[24, 44, 2], [92, 30, 2], [176, 22, 3], [268, 34, 2], [336, 60, 2], [20, 240, 2], [340, 300, 2],
    [14, 436, 2], [346, 444, 2], [180, 596, 2], [40, 616, 2], [96, 588, 2], [300, 620, 2], [330, 588, 2], [70, 444, 2], [282, 444, 2]];
  for (const [sx, sy, r] of sp) star4(sx, sy, r, SPARK, '#ffffff');
  // 大卡
  rrect(BIG_X + 4, BIG_Y + 6, BW, BH, 16, 'rgba(4,10,22,0.5)');
  main.drawImage(BIG_CACHE[sel], BIG_X, BIG_Y);
  // 缩略卡（当前页：按稀有度分页，3 张页居中）
  const ids = PAGES[page], xs = thumbXs(page);
  for (let k = 0; k < ids.length; k++) {
    const idx = ids[k], x = xs[k];
    rrect(x + 2, THUMB_Y + 3, TW, TH, 8, 'rgba(4,10,22,0.45)');
    main.drawImage(THUMB_CACHE[idx], x, THUMB_Y);
    if (idx !== sel) rrect(x, THUMB_Y, TW, TH, 8, 'rgba(8,16,32,0.22)');
    if (idx === sel) {
      rring(x - 3, THUMB_Y - 3, TW + 6, TH + 6, 10, 2, THEMES[CARDS[idx].rar].mark);
      poly([[x + TW / 2 - 6, THUMB_Y - 10], [x + TW / 2 + 6, THUMB_Y - 10], [x + TW / 2, THUMB_Y - 4]], THEMES[CARDS[idx].rar].mark);
    }
  }
  // 分页条：左右箭头 + R/SR/SSR/UR 页签（高亮当前稀有度）+ 6 个页码点
  const pg = pagerLayout();
  drawPagerArrow(pg.prev, -1, page > 0);
  drawPagerArrow(pg.next, 1, page < PAGES.length - 1);
  pg.tabs.forEach((r, k) => drawPagerTab(r, PAGE_TAGS[k], PAGE_GROUPS[PAGE_TAGS[k]].includes(page)));
  pg.dots.forEach((r, k) => drawPageDot(r, k === page, CARDS[PAGES[k][0]].rar));
  drawText(HINT, 180, 597, '#cfe2f0', { size: 12, align: 'center', outline: '#0c1c33' });
}

const FISH_IMG = {}, THUMB_IMG = {}, FISH_SIL = {}, THUMB_SIL = {};
// 剪影：不用纯黑，取各稀有度色系的深色 + 半透明
const SIL = { R: ['#0d2b55', 0.62], SR: ['#2e3352', 0.62], SSR: ['#46320a', 0.62], UR: ['#40153a', 0.62] };
/** 鱼图剪影（垫在鱼身下做右下偏移投影）：稀有度色系 + 半透明 */
function makeSil(img, col, alpha) {
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = col;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = 'rgba(0,0,0,' + alpha + ')';
  x.fillRect(0, 0, c.width, c.height);
  return c;
}
function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
function fit() {
  const k = Math.max(1, Math.min(Math.floor(window.innerWidth / W), Math.floor(window.innerHeight / H)));
  cv.style.width = (W * k) + 'px';
  cv.style.height = (H * k) + 'px';
}
function select(i) {
  if (i < 0 || i >= CARDS.length) return;
  const pg = pageOf(i);
  if (i === sel && pg === page) return;
  sel = i; page = pg;
  drawSheet();
}
function setPage(p) {
  p = Math.max(0, Math.min(PAGES.length - 1, p));
  if (p === page) return;
  page = p;
  if (!PAGES[p].includes(sel)) sel = PAGES[p][0];
  drawSheet();
}
function pick(i) { select(((i % CARDS.length) + CARDS.length) % CARDS.length); }
/** 点击稀有度页签：若当前页已属该稀有度且该稀有度占多页，则切到其下一页（循环），否则跳到首页 */
function setTab(k) {
  const g = PAGE_GROUPS[PAGE_TAGS[k]];
  if (g.includes(page) && g.length > 1) setPage(g[(g.indexOf(page) + 1) % g.length]);
  else setPage(g[0]);
}
function hit(r, x, y, pad = 2) { return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
function bindInput() {
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    const pg = pagerLayout();
    if (hit(pg.prev, x, y)) { setPage(page - 1); return; }
    if (hit(pg.next, x, y)) { setPage(page + 1); return; }
    for (let k = 0; k < pg.tabs.length; k++) if (hit(pg.tabs[k], x, y)) { setTab(k); return; }
    for (let k = 0; k < pg.dots.length; k++) if (hit(pg.dots[k], x, y, 3)) { setPage(k); return; }
    if (y >= THUMB_Y - 12 && y <= THUMB_Y + TH + 6) {
      const ids = PAGES[page], xs = thumbXs(page);
      for (let k = 0; k < ids.length; k++) if (x >= xs[k] - 4 && x <= xs[k] + TW + 4) { select(ids[k]); return; }
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') pick(sel + 1);
    else if (e.key === 'ArrowLeft') pick(sel - 1);
    else if (e.key >= '1' && e.key <= '4') setPage(PAGE_GROUPS[PAGE_TAGS[+e.key - 1]][0]);
  });
}
/** 版面自检：文字宽度是否越界（鱼名/拉丁名/信息盒数值/原产地行/缩略名） */
function layoutWarnings() {
  const out = [];
  for (const c of CARDS) {
    const nm = textW(c.name, 12, 2), sw = textW(c.size, 12);
    const arrowX = 252 - sw - 17;
    if (56 + nm > arrowX - 4) out.push(`${c.name}: 鱼名右缘 ${56 + nm} > ${arrowX - 4}`);
    if (57 + textW(c.latin, 12) > 256) out.push(`${c.name}: 拉丁名宽 ${57 + textW(c.latin, 12)}`);  // 面板内侧右缘 ~274，留 ≥18px
    for (const [k, v] of [['水温', c.temp], ['寿命', c.life], ['体长', c.size], ['水层', c.layer]])
      if (textW(v, 12) > 62) out.push(`${c.name}: ${k}宽 ${textW(v, 12)}`);
    c.origin.forEach((l, i) => { if (textW(l, 12) > 234) out.push(`${c.name}: 原产地第${i + 1}行宽 ${textW(l, 12)}`); });
    const tn = c.short || c.name;
    if (textW(tn, 12) > 51) out.push(`${c.name}: 缩略名宽 ${textW(tn, 12)}`);  // 4 个汉字 = 51（名牌上限）
  }
  return out;
}
async function boot() {
  await initFont();
  for (const card of CARDS) {
    FISH_IMG[card.fish] = await loadImg('./fish/big_' + card.fish + '.png');
    THUMB_IMG[card.fish] = await loadImg('./fish/thumb_' + card.fish + '.png');
    FISH_SIL[card.fish] = makeSil(FISH_IMG[card.fish], SIL[card.rar][0], SIL[card.rar][1]);
    THUMB_SIL[card.fish] = makeSil(THUMB_IMG[card.fish], SIL[card.rar][0], SIL[card.rar][1]);
  }
  for (const card of CARDS) {
    const b = document.createElement('canvas'); b.width = BW; b.height = BH;
    const bc = b.getContext('2d'); bc.imageSmoothingEnabled = false;
    T = bc; drawBig(card, FISH_IMG[card.fish], FISH_SIL[card.fish]); T = main;
    BIG_CACHE.push(b);
    const t = document.createElement('canvas'); t.width = TW; t.height = TH;
    const tc = t.getContext('2d'); tc.imageSmoothingEnabled = false;
    T = tc; drawThumb(card, THUMB_IMG[card.fish], THUMB_SIL[card.fish]); T = main;
    THUMB_CACHE.push(t);
  }
  drawSheet();
  bindInput();
  fit();
  const missing = collectChars().filter((ch) => ch !== ' ' && !FONTS[12].glyphs.get(ch).bits.some((v) => v));
  window.__debug = {
    gh: SIZES.map((s) => [s, FONTS[s].GH]),
    total: CARDS.length, pages: PAGES, pageTags: PAGE_TAGS, pageGroups: PAGE_GROUPS,
    cards: CARDS.map((c) => ({ rar: c.rar, name: c.name, fish: c.fish })),
    sel: () => sel, page: () => page,
    pager: pagerLayout(), thumbX: (p) => thumbXs(p),
    fit: layoutWarnings(), missing,
    select, setPage, setTab, pick,
  };
  window.__ready = true;
}
window.addEventListener('resize', fit);
boot();
})();
