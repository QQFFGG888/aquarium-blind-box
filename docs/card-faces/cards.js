/* 水族箱盲盒 · 卡牌卡面设计 v11（内部画布 360×640 像素方格网格，1 格 = 1 美术像素）
 * - 边框：粗像素 HUD 语言（v10 的 1px 细线升级为 2–3px 粗线 + 倒角高光/阴影 + 7×7 节点 + 5×5 焊盘 + 4×4 灯，找回像素画质感）
 *   外框 = 1px 深同系轮廓 + 2px 亮边 + 1px 深槽 + 2px 内装饰线（UR 两层均彩虹）+ 底板 panelLo
 *   四角 = 7×7 方节点 + 3px 三行倒角 L 卡扣；四边中点 = 7×7 方节点（骑在边框上）+ 2px 直角电路走线 + 5×5 焊盘；
 *   刻度与灯 = 3px 宽刻度（短 4 / 长 7）+ 4×4 方灯；画窗/面板 = 粗像素内嵌框（1px 轮廓 + 2px 亮线 + 1px 内亮线）
 * - 稀有度递进（TIER 0→3）：R 基础粗框+角卡扣+中点节点 → SR 加 2px 内折线/单支走线/底边刻度 →
 *   SSR 加腿端焊盘/角灯/对称双支走线/顶底刻度灯 → UR 彩虹外线+内线/双折走线/侧边垂直刻度列/腿中段灯/侧灯
 * - 已去除全部波纹线与藤蔓；分隔线 = 2px 直线 + 分层方格菱形组
 * - 保留：按稀有度分色（R 蓝 / SR 银紫 / SSR 金 / UR 玫粉+彩虹；SSR 画窗金色）、稀有度牌鲜亮填充与左右菱形钉、
 *   宝石徽章、圆形星徽、翼耳名牌、鱼名 24px 描边+投影、Zpix 8× 超采样点阵字、实拍转绘鱼图 */
(() => {
'use strict';
const W = 360, H = 640, BW = 300, BH = 412, TW = 68, TH = 92;
const BIG_X = 30, BIG_Y = 18, THUMB_Y = 460, THUMB_X = [26, 106, 186, 266];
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
  { rar: 'R', name: '红绿灯', latin: 'Paracheirodon innesi', temp: '21-25℃', life: '2-3年', size: '3 cm', layer: '中层',
    origin: ['南美洲亚马逊河上游水系：', '索利蒙伊斯河的支流溪流。'], fish: 'paracheirodon-innesi', fishDy: 0 },
  { rar: 'SR', name: '暹罗斗鱼', latin: 'Betta splendens', temp: '24-26℃', life: '3-5年', size: '6.5 cm', layer: '上层',
    origin: ['东南亚：湄公河流域。'], fish: 'betta-splendens', fishDy: 0 },
  { rar: 'SSR', name: '红魔鬼', latin: 'Amphilophus citrinellus', temp: '21-26℃', life: '10-12年', size: '35 cm', layer: '中层',
    origin: ['尼加拉瓜和哥斯达黎加：圣胡安河流域，', '包括尼加拉瓜湖、马那瓜湖…'], fish: 'amphilophus-citrinellus', fishDy: 0 },
  { rar: 'UR', name: '亚洲龙鱼', latin: 'Scleropages formosus', temp: '24-30℃', life: '10-20年', size: '90 cm', layer: '上层',
    origin: ['东南亚：缅甸南部至马来半岛和', '印度尼西亚，以及泰国东部至豆蔻山脉。'], fish: 'scleropages-formosus', fishDy: 0 },
];
const LABELS = ['水温', '寿命', '水层', '原产地'];
const HINT = '点选下方缩略卡切换';
// 稀有度色：与 data.js 的 RARITY 一致（= 稀有度标签的字描边色）
const RARITY = { R: '#4a8fb8', SR: '#8fa3b5', SSR: '#d9a43a', UR: '#e0607a' };
// 稀有度档位：0=R 1=SR 2=SSR 3=UR（边框装饰递增）
const TIER = { R: 0, SR: 1, SSR: 2, UR: 3 };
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
    out: '#122a4c', hud1: '#7fb6e2', hud2: '#cfe6f8', hud3: '#4a7eab', rimHi: '#c2dcf0', rimLight: '#84b0d6', rimMid: '#4f82b2', rimLo: '#356090', line: '#1a365c',
    body: '#4a74a2', bodyHi: '#638eb9', bodyLo: '#3c618a', bodyPat: '#557fa9', mark: '#8fc4e8',
    winOut: '#17325a', winRimHi: '#c8e0f2', winRim: '#8db8da', winRimLo: '#527fa9', winIn: '#234870',
    sky: ['#b2d4ee', '#8cbadd', '#6a9fcb', '#5387b8'], rays: ['#dceef9', '#c2dff2', '#abd0e8', '#97c1dd'], dust: '#e6f3fb',
    plate: '#4f80ae', plateHi: '#84b2d6', plateLo: '#396087', plateStud: '#c2e0f4',
    panel: '#2e4f76', panelHi: '#48709a', panelLo: '#223c5c', head: '#28476c', headHi: '#48709a',
    box: '#3c6088', boxHi: '#5f88ae', boxLo: '#2c4a6c', boxOut: '#1a3253',
    text: '#f4f9fd', textDim: '#b9d3e6', textOut: '#0e2342',
  },
  SR: {
    out: '#2a2c46', hud1: '#c8d3ec', hud2: '#f2f5fd', hud3: '#8b96b8', rimHi: '#f6f7fb', rimLight: '#d6dbe8', rimMid: '#a9b3c9', rimLo: '#7f8ba7', line: '#303652',
    body: '#939bb8', bodyHi: '#b8bfd4', bodyLo: '#7881a1', bodyPat: '#a2aac2', mark: '#eef1fa',
    winOut: '#262a4a', winRimHi: '#eef1f8', winRim: '#c4cbe0', winRimLo: '#8a95b3', winIn: '#343b5e',
    sky: ['#e6ebf8', '#c8d1e8', '#a9b6d8', '#8f9dc8'], rays: ['#f6f8fd', '#e6ecf8', '#d6def2', '#c2cfea'], dust: '#ffffff',
    plate: '#99a2c0', plateHi: '#cad1e4', plateLo: '#747e9e', plateStud: '#f0f3fb',
    panel: '#3a4066', panelHi: '#58608c', panelLo: '#2b3050', head: '#33395c', headHi: '#58608c',
    box: '#4a5180', boxHi: '#6d76a6', boxLo: '#383e66', boxOut: '#22274a',
    text: '#f6f8fe', textDim: '#c3cbe4', textOut: '#1c1f3e',
  },
  SSR: {
    out: '#3e2a0a', hud1: '#ffd257', hud2: '#fff2c0', hud3: '#d09a26', rimHi: '#fbe9a8', rimLight: '#edc95c', rimMid: '#d6a83a', rimLo: '#b08524', line: '#4a3310',
    body: '#c99a34', bodyHi: '#e2b954', bodyLo: '#a87f22', bodyPat: '#d6a83e', mark: '#fbeaa8',
    winOut: '#2e2606', winRimHi: '#fbeaa8', winRim: '#edc95c', winRimLo: '#b88d26', winIn: '#5a4410',
    sky: ['#f5dd96', '#e9c264', '#d5a53c', '#be8d2a'], rays: ['#fff3c6', '#fbe6a2', '#f3d684', '#e8c66e'], dust: '#fff7dc',
    plate: '#d6a83a', plateHi: '#f0d474', plateLo: '#a87f22', plateStud: '#fbeaa8',
    panel: '#5c4412', panelHi: '#84661f', panelLo: '#46330c', head: '#523c0e', headHi: '#84661f',
    box: '#71561a', boxHi: '#9c7a2c', boxLo: '#5a4310', boxOut: '#3a2808',
    text: '#fdf8e8', textDim: '#ecd9a4', textOut: '#33200a',
  },
  UR: {
    out: '#3a1832', hud1: '#ff8fc4', hud2: '#ffdcee', hud3: '#b47ad8', rimHi: '#f8d4e6', rimLight: '#e684b4', rimMid: '#c85e94', rimLo: '#9a4074', line: '#461e40',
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

// ============================ 装饰件（菱形 / 藤蔓 / 波浪纹） ============================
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
/** 角局部坐标系矩形：以 (ox,oy) 为角、(dx,dy) 为向卡内方向，u/v 为整数像素格（含端点） */
function cornerRect(ox, oy, dx, dy, u0, v0, u1, v1, c) {
  const ax = ox + dx * u0, bx = ox + dx * u1, ay = oy + dy * v0, by = oy + dy * v1;
  R(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax) + 1, Math.abs(by - ay) + 1, c);
}
/** 彩虹圆角环（UR 边框用）：按像素位置取 RAINBOW 斜向色带 */
function rainbowRing(x, y, w, h, r, t, span) {
  ringPx(x, y, w, h, r, t, (px, py) => {
    T.fillStyle = RAINBOW[Math.floor((px + py * 1.35) / span) % RAINBOW.length];
    T.fillRect(px, py, 1, 1);
  });
}
/** 5×5 方形节点（缩略卡节点 / 走线焊盘通用）：深同系描边 + 亮芯 3×3 + 2×2 白高光 */
function hudNode5(cx, cy, th, c) {
  R(cx - 2, cy - 2, 5, 5, th.out);
  R(cx - 1, cy - 1, 3, 3, c || th.hud2);
  R(cx - 1, cy - 1, 2, 2, '#ffffff');
}
/** 7×7 大节点（四边中点）：深描边 + 主体亮色 + 内芯 + 白高光 */
function hudNode7(cx, cy, th, tier) {
  R(cx - 3, cy - 3, 7, 7, th.out);
  R(cx - 2, cy - 2, 5, 5, th.hud1);
  R(cx - 1, cy - 1, 3, 3, th.hud2);
  R(cx - 1, cy - 1, 2, 2, '#ffffff');
  if (tier >= 2) R(cx - 2, cy - 2, 2, 2, th.hud2);
}
/** 7×7 角方节点（角局部坐标）：深描边 + 主体 + 内芯 + 白高光 */
function hudCornerNode(ox, oy, dx, dy, th, tier) {
  cornerRect(ox, oy, dx, dy, 8, 8, 14, 14, th.out);
  cornerRect(ox, oy, dx, dy, 9, 9, 13, 13, th.hud1);
  cornerRect(ox, oy, dx, dy, 10, 10, 12, 12, th.hud2);
  cornerRect(ox, oy, dx, dy, 10, 10, 11, 11, '#ffffff');
  if (tier >= 2) cornerRect(ox, oy, dx, dy, 9, 9, 10, 10, th.hud2);
}
/** 像素 HUD 角卡扣（粗像素版）：7×7 方节点 + 3px 三行倒角 L 折线 + SR 2px 内折线 + SSR 5×5 焊盘/角灯 + UR 腿中段灯 */
function hudCorner(ox, oy, dx, dy, th, tier) {
  const barEnd = [30, 34, 31, 35][tier];          // 卡扣腿终点（含端点）
  const padU = barEnd + 3;                        // SSR/UR 腿端 5×5 焊盘中心
  const cHi = mixHex(th.hud1, '#ffffff', 0.32);
  const cLo = mixHex(th.hud1, th.out, 0.42);
  hudCornerNode(ox, oy, dx, dy, th, tier);
  // 3px 厚 L 卡扣：外缘高光 / 主体 / 内缘暗部
  cornerRect(ox, oy, dx, dy, 15, 8, barEnd, 10, th.hud1);
  cornerRect(ox, oy, dx, dy, 15, 8, barEnd, 8, cHi);
  cornerRect(ox, oy, dx, dy, 15, 10, barEnd, 10, cLo);
  cornerRect(ox, oy, dx, dy, 8, 15, 10, barEnd, th.hud1);
  cornerRect(ox, oy, dx, dy, 8, 15, 8, barEnd, cHi);
  cornerRect(ox, oy, dx, dy, 10, 15, 10, barEnd, cLo);
  // 2px 内层折线（SR 起，hud3 双色倒角）
  if (tier >= 1) {
    const cHi3 = mixHex(th.hud3, '#ffffff', 0.3);
    cornerRect(ox, oy, dx, dy, 17, 13, barEnd, 13, cHi3);
    cornerRect(ox, oy, dx, dy, 17, 14, barEnd, 14, th.hud3);
    cornerRect(ox, oy, dx, dy, 13, 17, 13, barEnd, cHi3);
    cornerRect(ox, oy, dx, dy, 14, 17, 14, barEnd, th.hud3);
  }
  // 腿端 5×5 焊盘（SSR 起）
  if (tier >= 2) {
    cornerRect(ox, oy, dx, dy, padU - 2, 7, padU + 2, 11, th.out);
    cornerRect(ox, oy, dx, dy, padU - 1, 8, padU + 1, 10, th.hud2);
    cornerRect(ox, oy, dx, dy, padU - 1, 8, padU, 9, '#ffffff');
    cornerRect(ox, oy, dx, dy, 7, padU - 2, 11, padU + 2, th.out);
    cornerRect(ox, oy, dx, dy, 8, padU - 1, 10, padU + 1, th.hud2);
    cornerRect(ox, oy, dx, dy, 8, padU - 1, 9, padU, '#ffffff');
  }
  // 角芯方灯（SSR 起，3×3）与腿中段灯（UR，3×3）
  if (tier >= 2) {
    cornerRect(ox, oy, dx, dy, 17, 17, 19, 19, tier === 3 ? th.hud2 : th.hud1);
    cornerRect(ox, oy, dx, dy, 17, 17, 18, 18, '#ffffff');
  }
  if (tier === 3) {
    cornerRect(ox, oy, dx, dy, 23, 8, 25, 10, th.hud2);
    cornerRect(ox, oy, dx, dy, 23, 8, 24, 9, '#ffffff');
    cornerRect(ox, oy, dx, dy, 8, 23, 10, 25, th.hud2);
    cornerRect(ox, oy, dx, dy, 8, 23, 9, 24, '#ffffff');
  }
}
/** 电路走线：2px 粗直角折线（pts 为各段起/拐/终点的左上角像素，t 为线宽） */
function hudTrace(pts, c, t = 2) {
  T.fillStyle = c;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const xa = pts[i], ya = pts[i + 1], xb = pts[i + 2], yb = pts[i + 3];
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), y0 = Math.min(ya, yb), y1 = Math.max(ya, yb);
    T.fillRect(x0, y0, x1 - x0 + t, y1 - y0 + t);
  }
}
/** 走线末端 5×5 焊盘 */
function hudPad(cx, cy, th) { hudNode5(cx, cy, th, th.hud2); }
/** 水平刻度与状态灯：3px 宽刻度（短 4 / 长 7）+ 4×4 方灯；yBase 为基线，向上生长 */
function hudTicks(x0, yBase, n, step, th, lampMod) {
  for (let k = 0; k < n; k++) {
    const x = x0 + k * step;
    if (lampMod && k % lampMod === 2) {
      R(x, yBase - 3, 4, 4, th.hud1);
      R(x, yBase - 3, 3, 3, th.hud2);
      P(x, yBase - 3, '#ffffff');
    } else if (k % 4 === 0) {
      R(x, yBase - 6, 3, 7, th.hud2);
      P(x, yBase - 6, '#ffffff');
    } else {
      R(x, yBase - 3, 3, 4, k % 2 ? th.hud3 : th.hud1);
    }
  }
}
/** 垂直刻度与状态灯（UR 侧边）：3px 高刻度（短 4 / 长 7）+ 4×4 方灯；dir=+1 向右生长（左边缘），-1 向左生长（右边缘） */
function hudTicksV(y0, xBase, n, step, th, lampMod, dir) {
  const rect = (len, y, h, c) => { const x = dir > 0 ? xBase : xBase - len + 1; R(x, y, len, h, c); };
  for (let k = 0; k < n; k++) {
    const y = y0 + k * step;
    if (lampMod && k % lampMod === 2) {
      rect(4, y, 4, th.hud1); rect(3, y, 3, th.hud2);
      P(dir > 0 ? xBase : xBase - 3, y, '#ffffff');
    } else if (k % 4 === 0) {
      rect(7, y, 3, th.hud2);
      P(dir > 0 ? xBase : xBase - 6, y, '#ffffff');
    } else {
      rect(4, y, 3, k % 2 ? th.hud3 : th.hud1);
    }
  }
}
/** 大卡像素 HUD 边框（粗像素版）：轮廓 + 2px 亮边 + 深槽 + 2px 内装饰线 + 四角卡扣 + 四边中点走线/方节点 + 刻度与灯 */
function hudFrame(th, tier) {
  // 外框：1px 深同系轮廓 + 2px 亮边 + 1px 深槽 + 2px 内装饰线（UR 两层均彩虹）+ 底板
  rrect(0, 0, BW, BH, 12, th.out);
  if (tier === 3) rainbowRing(1, 1, BW - 2, BH - 2, 11, 2, 18);
  else rrect(1, 1, BW - 2, BH - 2, 11, th.hud1);
  rrect(3, 3, BW - 6, BH - 6, 9, th.out);
  if (tier === 3) rainbowRing(4, 4, BW - 8, BH - 8, 8, 2, 13);
  else rrect(4, 4, BW - 8, BH - 8, 8, th.hud2);
  rrect(6, 6, BW - 12, BH - 12, 7, th.panelLo);
  // 四角 L 卡扣 + 7×7 方节点
  hudCorner(0, 0, 1, 1, th, tier); hudCorner(BW, 0, -1, 1, th, tier);
  hudCorner(0, BH, 1, -1, th, tier); hudCorner(BW, BH, -1, -1, th, tier);
  // 四边中点：2px 直角走线 + 5×5 焊盘（SR 单支单折 → SSR 对称双支 → UR 双折 + 侧灯）
  const tc = th.hud1;
  const mx = (pts) => pts.map((v, i) => (i % 2 === 0 ? 298 - v : v));
  if (tier >= 1) {
    // 顶边
    if (tier === 3) {
      hudTrace([150, 7, 150, 11, 165, 11, 165, 15, 169, 15], tc);
      hudTrace([148, 7, 148, 11, 133, 11, 133, 15, 129, 15], tc);
      hudPad(171, 16, th); hudPad(128, 16, th);
    } else {
      hudTrace([150, 7, 150, 13, 164, 13], tc); hudPad(166, 14, th);
      if (tier === 2) { hudTrace([148, 7, 148, 13, 133, 13], tc); hudPad(133, 14, th); }
    }
    // 底边
    if (tier === 3) {
      hudTrace([150, 403, 150, 399, 168, 399], tc); hudPad(171, 400, th);
      hudTrace([148, 403, 148, 399, 130, 399], tc); hudPad(128, 400, th);
    } else {
      hudTrace([150, 403, 150, 399, 164, 399], tc); hudPad(166, 400, th);
      if (tier === 2) { hudTrace([148, 403, 148, 399, 133, 399], tc); hudPad(133, 400, th); }
    }
    // 左 / 右边
    if (tier === 1) {
      const p1 = [7, 205, 12, 205, 12, 224];
      hudTrace(p1, tc); hudPad(13, 226, th);
      hudTrace(mx(p1), tc); hudPad(286, 226, th);
    } else if (tier === 2) {
      const p1 = [7, 205, 12, 205, 12, 226], p2 = [12, 205, 12, 194, 14, 194];
      hudTrace(p1, tc); hudPad(13, 228, th);
      hudTrace(p2, tc); hudPad(16, 195, th);
      hudTrace(mx(p1), tc); hudPad(286, 228, th);
      hudTrace(mx(p2), tc); hudPad(283, 195, th);
    } else {
      const p1 = [7, 205, 12, 205, 12, 232], p2 = [12, 205, 12, 190, 14, 190];
      hudTrace(p1, tc); hudPad(13, 234, th);
      hudTrace(p2, tc); hudPad(16, 191, th);
      R(14, 214, 4, 4, th.hud1); R(15, 215, 2, 2, th.hud2);
      hudTrace(mx(p1), tc); hudPad(286, 234, th);
      hudTrace(mx(p2), tc); hudPad(283, 191, th);
      R(282, 214, 4, 4, th.hud1); R(283, 215, 2, 2, th.hud2);
    }
  }
  // 四边中点 7×7 方节点（骑在边框上：上 150,3 / 下 150,408 / 左 3,206 / 右 296,206）
  hudNode7(150, 3, th, tier);
  hudNode7(150, BH - 4, th, tier);
  hudNode7(3, 206, th, tier);
  hudNode7(BW - 4, 206, th, tier);
  // 刻度与灯：SR 底边一组 → SSR 顶底两组 → UR 顶底 + 左右垂直刻度列
  const lampMod = tier === 3 ? 4 : tier === 2 ? 5 : 8;
  if (tier === 1) {
    hudTicks(46, 404, 13, 6, th, lampMod); hudTicks(179, 404, 13, 6, th, lampMod);
  } else if (tier >= 2) {
    hudTicks(46, 18, 13, 6, th, lampMod); hudTicks(179, 18, 13, 6, th, lampMod);
    hudTicks(46, 404, 13, 6, th, lampMod); hudTicks(179, 404, 13, 6, th, lampMod);
  }
  if (tier === 3) {
    hudTicksV(48, 11, 13, 6, th, 4, 1); hudTicksV(48, 288, 13, 6, th, 4, -1);
    hudTicksV(262, 11, 13, 6, th, 4, 1); hudTicksV(262, 288, 13, 6, th, 4, -1);
  }
}
/** 分隔饰线：2px 直线 + 端点/伴随/中央分层菱形（已去除波纹线；r 为中央菱形半径） */
function ornLine(yc, th, r) {
  const side = r >= 3 ? 2 : 1, fx = r >= 3 ? 16 : 15;
  const lc = mixHex(th.hud1, th.panel, 0.28);
  R(43, yc - 1, 82, 2, lc);
  R(176, yc - 1, 82, 2, lc);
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
  const th = THEMES[card.rar], rar = RARITY[card.rar], gem = GEMS[card.rar], tier = TIER[card.rar];

  // ---- 像素 HUD 边框：双层 1px 窄边 + 角 L 卡扣 + 四边中点电路走线 + 刻度与灯 ----
  hudFrame(th, tier);

  // ---- 画窗 (20,20) 260×168：粗像素内嵌框（1px 轮廓 + 2px 亮线 + 1px 内亮线）+ 标本区 244×136 + 标尺条 16 ----
  const wx = 20, wy = 20, ww = 260, wh = 168;
  rrect(wx, wy, ww, wh, 8, th.out);
  rring(wx + 1, wy + 1, ww - 2, wh - 2, 7, 2, th.hud1);
  rrect(wx + 3, wy + 3, ww - 6, wh - 6, 5, th.winOut);
  rring(wx + 4, wy + 4, ww - 8, wh - 8, 4, 1, th.winRimHi);
  rrect(wx + 6, wy + 6, ww - 12, wh - 12, 4, th.winIn);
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

  // ---- 数据面板 (20,192) 260×204：粗像素内嵌框（1px 轮廓 + 2px 亮线 + 深槽 + 1px 亮线） ----
  const px0 = 20, py0 = 192, pw = 260, ph = 204;
  rrect(px0, py0, pw, ph, 8, th.out);
  rring(px0 + 1, py0 + 1, pw - 2, ph - 2, 7, 2, th.hud1);
  rrect(px0 + 3, py0 + 3, pw - 6, ph - 6, 5, th.panelLo);
  rring(px0 + 4, py0 + 4, pw - 8, ph - 8, 4, 1, th.panelHi);
  rrect(px0 + 5, py0 + 5, pw - 10, ph - 10, 4, th.panel);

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

  // 直线 + 分层菱形分隔饰线（无波纹）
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

  // 底部直线 + 小菱形分隔饰线（无波纹）
  ornLine(385, th, 2);
}

// ============================ 缩略卡 68×92：只显示鱼图 / 稀有度 / 鱼种名 ============================
function drawThumb(card, img, sil) {
  const th = THEMES[card.rar], tier = TIER[card.rar];
  // 粗像素 HUD 边框：1px 轮廓 + 2px 亮边 + 1px 深槽 + 2px 内装饰线（UR 两层彩虹）+ 5×5 角节点 + 2px 直腿（SSR 起）+ 5×5 中点节点（SR 起）
  rrect(0, 0, TW, TH, 8, th.out);
  if (tier === 3) rainbowRing(1, 1, TW - 2, TH - 2, 7, 2, 12);
  else rrect(1, 1, TW - 2, TH - 2, 7, th.hud1);
  rrect(3, 3, TW - 6, TH - 6, 6, th.out);
  if (tier === 3) rainbowRing(4, 4, TW - 8, TH - 8, 5, 2, 10);
  else rrect(4, 4, TW - 8, TH - 8, 5, th.hud2);
  rrect(6, 6, TW - 12, TH - 12, 4, th.panelLo);
  const nodeC = tier >= 1 ? th.hud2 : th.hud1;
  for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TW, 0, -1, 1], [0, TH, 1, -1], [TW, TH, -1, -1]]) {
    cornerRect(ox, oy, dx, dy, 3, 3, 7, 7, th.out);
    cornerRect(ox, oy, dx, dy, 4, 4, 6, 6, tier >= 1 ? th.hud2 : th.hud1);
    cornerRect(ox, oy, dx, dy, 4, 4, 5, 5, '#ffffff');
    if (tier >= 2) {
      cornerRect(ox, oy, dx, dy, 8, 4, 13, 5, th.hud1);
      cornerRect(ox, oy, dx, dy, 4, 8, 5, 13, th.hud1);
    }
  }
  if (tier >= 1) {
    for (const [cx, cy] of [[TW >> 1, 4], [TW >> 1, TH - 4], [4, TH >> 1], [TW - 4, TH >> 1]]) hudNode5(cx, cy, th, nodeC);
  }
  // 画窗：粗像素内嵌框（1px 轮廓 + 2px 亮线 + 1px 内亮线）
  rrect(7, 7, TW - 14, 44, 4, th.out);
  rrect(8, 8, TW - 16, 42, 3, th.hud1);
  rrect(10, 10, TW - 20, 38, 2, th.winOut);
  rring(10, 10, TW - 20, 38, 2, 1, th.winRimHi);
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
  diam(11, 61, 1, th.plateStud); diam(TW - 12, 61, 1, th.plateStud);
  drawText(card.name, TW >> 1, 62, '#ffffff', { size: 12, align: 'center', shadow: th.textOut });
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
let sel = 0;

function drawSheet() {
  for (let i = 0; i < 4; i++) R(0, i * 160, W, 160, PAGE[i]);
  cornerFlourish(10, H - 10, 1, -1);
  cornerFlourish(W - 10, H - 10, -1, -1);
  const sp = [[24, 44, 2], [92, 30, 2], [176, 22, 3], [268, 34, 2], [336, 60, 2], [20, 240, 2], [340, 300, 2],
    [14, 436, 2], [346, 444, 2], [180, 596, 2], [40, 616, 2], [96, 588, 2], [300, 620, 2], [330, 588, 2], [70, 444, 2], [282, 444, 2]];
  for (const [sx, sy, r] of sp) star4(sx, sy, r, SPARK, '#ffffff');
  // 大卡
  rrect(BIG_X + 4, BIG_Y + 6, BW, BH, 12, 'rgba(4,10,22,0.5)');
  main.drawImage(BIG_CACHE[sel], BIG_X, BIG_Y);
  // 缩略卡
  for (let i = 0; i < 4; i++) {
    const x = THUMB_X[i];
    rrect(x + 2, THUMB_Y + 3, TW, TH, 7, 'rgba(4,10,22,0.45)');
    main.drawImage(THUMB_CACHE[i], x, THUMB_Y);
    if (i !== sel) rrect(x, THUMB_Y, TW, TH, 8, 'rgba(8,16,32,0.22)');
    if (i === sel) {
      rring(x - 3, THUMB_Y - 3, TW + 6, TH + 6, 10, 2, THEMES[CARDS[i].rar].mark);
      poly([[x + TW / 2 - 6, THUMB_Y - 10], [x + TW / 2 + 6, THUMB_Y - 10], [x + TW / 2, THUMB_Y - 4]], THEMES[CARDS[i].rar].mark);
    }
  }
  drawText(HINT, 180, 578, '#cfe2f0', { size: 12, align: 'center', outline: '#0c1c33' });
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
function pick(i) {
  i = (i + CARDS.length) % CARDS.length;
  if (i === sel) return;
  sel = i;
  drawSheet();
}
function bindInput() {
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    if (y >= THUMB_Y - 12 && y <= THUMB_Y + TH + 6) {
      for (let i = 0; i < 4; i++) if (x >= THUMB_X[i] - 4 && x <= THUMB_X[i] + TW + 4) pick(i);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pick(sel + (e.key === 'ArrowRight' ? 1 : -1));
    else if (e.key >= '1' && e.key <= '4') pick(+e.key - 1);
  });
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
  window.__debug = { gh: SIZES.map((s) => [s, FONTS[s].GH]) };
  window.__ready = true;
}
window.addEventListener('resize', fit);
boot();
})();
