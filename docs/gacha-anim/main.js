// @ts-check
// 拆包抽卡动画（像素引擎 pixelcore · 360×640 画布 = 卡面同款网格）
// 两种开包动效：A「爆裂撕包」／ B「星环翻牌」；稀有度 R/SR/SSR/UR 决定动效强度（星芒数、粒子、冲击环、闪白、震屏、时长）。
// 全部画面由 pixelcore 的 createApp + UiBatch 整数像素图元 + Zpix 点阵字（8× 超采样 1-bit）+ 卡面鱼图 4 色遮罩实时绘制。
// 未用/少用外部图片：鱼图来自 docs/card-faces/fish（由 tools/build_gacha_data.py 量化打包）。
// 打开方式：本地静态服务器（或 build-single 产出的 dist/gacha-anim.html 单文件）。
// 调试：window.__gacha.play(fx, rar) / seek(t) / set(fx, rar) / state()；场景 inspect 也会暴露状态。
import { createApp, setFrame, createUiTheme, createUiHits, drawPointer, font as PXFont } from '../../web/engine/pixelcore.js';
import { CARDS } from './fishdata.js';

const W = 360, H = 640, BW = 300, BH = 412, CX = 180, CY = 276;
const EMBED = new URLSearchParams(globalThis.location?.search ?? '').get('embed') === '1';   // 主站内嵌模式：隐藏控件，由 postMessage 触发/回报
const CARD_X = 30, CARD_Y = 70;                    // 大卡最终位置（300×412，中心 (180,276)）
setFrame(W, H);

// ============================ 调色板（与 docs/card-faces/cards.js 同一套降饱和稀有度主题） ============================
const h12 = (s) => parseInt(s.slice(1), 16);
const RAW_THEMES = {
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
const conv = (v) => typeof v === 'string' ? (v[0] === '#' ? h12(v) : v) : Array.isArray(v) ? v.map(conv)
  : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conv(x)])) : v;
const THE = {};
for (const k of Object.keys(RAW_THEMES)) THE[k] = conv(RAW_THEMES[k]);
const TC = (rar) => THE[rar];

const RARITY = { R: 0x4a8fb8, SR: 0x8fa3b5, SSR: 0xd9a43a, UR: 0xe0607a };
const BADGE_FILL = {
  R: { base: 0x3f98e0, hi: 0x8ed4fc, lo: 0x2a70b2 },
  SR: { base: 0x8fb2e6, hi: 0xcfe3fc, lo: 0x6884bc },
  SSR: { base: 0xf4b62c, hi: 0xffe384, lo: 0xc88a16 },
};
const GEMS = {
  R: { line: 0x122a4c, hi: 0xe8f4fc, mid: 0x6fa6d4, lo: 0x3d6a9c, deep: 0x274a76 },
  SR: { line: 0x2a2c46, hi: 0xffffff, mid: 0xc6b8e8, lo: 0x8c7cc0, deep: 0x5a4a8c },
  SSR: { line: 0x3e2a0a, hi: 0xfff6cc, mid: 0xefc454, lo: 0xc08c24, deep: 0x8a5e12 },
  UR: { line: 0x3a1832, hi: 0xffe6f4, mid: 0xec8cba, lo: 0xc05894, deep: 0x8a3668 },
};
const RAINBOW = [0x7fcfe0, 0xe8d47c, 0xe88ab8, 0xa890dc, 0xe6a070, 0x8fd4a8];
const SIL = { R: [0x0d2b55, 0.62], SR: [0x2e3352, 0.62], SSR: [0x46320a, 0.62], UR: [0x40153a, 0.62] };
const WHITE = 0xffffff, BLACK = 0x000000;
const PAGE = [0x1b4b80, 0x174170, 0x133761, 0x0f2d52];
const GOLD = { deep: 0x452a08, lo: 0x7a4f08, mid: 0xb07600, hi: 0xd99e12, hi2: 0xf3bd22, light: 0xfbdc4a, white: 0xfef3a0 };
const SEA = { 0: 0x0a2f47, 1: 0x11506d, 2: 0x1a6f8b, 3: 0x2892a6, 4: 0x4cb9c9, 5: 0x86dfe6 };

// 稀有度 → 动效强度参数（同一套参数驱动两种方案，数值逐级增强）
const RAR_META = {
  R: { lv: 1, durA: 1.15, durB: 1.25, rays: 5, sparks: 7, rings: 1, flash: 0.25, shake: 1, orbit: 0, confetti: 0, desc: '轻量：5 星芒短促撕包' },
  SR: { lv: 2, durA: 1.35, durB: 1.45, rays: 8, sparks: 13, rings: 1, flash: 0.45, shake: 2, orbit: 2, confetti: 0, desc: '中量：8 星芒 + 单环轻闪' },
  SSR: { lv: 3, durA: 1.60, durB: 1.75, rays: 12, sparks: 22, rings: 2, flash: 0.70, shake: 3, orbit: 4, confetti: 0, desc: '偏重：12 星芒 + 双环震屏' },
  UR: { lv: 4, durA: 1.95, durB: 2.15, rays: 16, sparks: 36, rings: 3, flash: 0.90, shake: 4, orbit: 6, confetti: 22, desc: '最重：彩虹 16 星芒 + 三环彩纸雨' },
};
const RARS = ['R', 'SR', 'SSR', 'UR'];
const FXS = [{ id: 'A', label: 'A 爆裂开包' }, { id: 'B', label: 'B 星环翻牌' }];

// ============================ 数学与颜色工具 ============================
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = (t) => Math.pow(clamp01(t), 3);
const easeInOut = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutBack = (t) => { t = clamp01(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function mixc(a, b, t) {
  t = clamp01(t);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

// ============================ Zpix 点阵字（12px；8× 超采样 → 1-bit；24px = scaleFont(2)） ============================
const UI_TEXT = [
  '爆裂开包', '星环翻牌', '重新开包', '点击卡包拆开', '获得', '动效强度', '空格重播 · 数字键 1-4 切换稀有度',
  '轻量：5 星芒短促撕包', '中量：8 星芒 + 单环轻闪', '偏重：12 星芒 + 双环震屏', '最重：彩虹 16 星芒 + 三环彩纸雨',
  '水族箱盲盒', '拆包动画', '点选下方按钮切换方案与稀有度', '水温', '寿命', '水层', '原产地', '盲盒卡包', '·', '：', '，', '（', '）',
];
let FONT_CJK = null, F24 = null, F12 = null;
function collectChars() {
  const parts = [...UI_TEXT];
  for (const c of CARDS) parts.push(c.name, c.latin, c.temp, c.life, c.size, c.layer, c.origin.join(''), c.rar, c.short);
  let s = parts.join('') + ' ';
  for (let i = 32; i < 127; i++) s += String.fromCharCode(i);
  return [...new Set([...s])].filter((ch) => ch !== '\n');
}
async function loadZpix() {
  const face = new FontFace('ZpixG', 'url(data:font/woff2;base64,' + window.ZPIX_B64 + ')');
  await face.load();
  document.fonts.add(face);
  const K = 8, GW = 28, GH0 = 20, GX = GW * K;
  const c = document.createElement('canvas'); c.width = GX; c.height = GH0 * K;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false; x.fillStyle = '#ffffff'; x.textBaseline = 'top';
  x.font = (12 * K) + 'px ZpixG';
  const chars = collectChars();
  const cells = new Map(); let minY = GH0, maxY = -1;
  for (const ch of chars) {
    x.clearRect(0, 0, c.width, c.height); x.fillText(ch, 0, 0);
    const img = x.getImageData(0, 0, c.width, c.height).data;
    const bits = new Uint8Array(GW * GH0); let x1 = -1, y0 = GH0, y1 = -1, ink = false;
    for (let gy = 0; gy < GH0; gy++) for (let gx = 0; gx < GW; gx++) {
      let sum = 0;
      for (let j = 0; j < K; j++) { let p = ((gy * K + j) * GX + gx * K) * 4 + 3; for (let i = 0; i < K; i++, p += 4) sum += img[p]; }
      if (sum * 2 >= 255 * K * K) { bits[gy * GW + gx] = 1; ink = true; if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy; }
    }
    cells.set(ch, { bits, x1, ink });
    if (ink && ch !== ' ') { if (y0 < minY) minY = y0; if (y1 > maxY) maxY = y1; }
  }
  x.font = '12px ZpixG';
  const adv = new Map(); for (const ch of chars) adv.set(ch, Math.max(1, Math.round(x.measureText(ch).width)));
  const GH = Math.max(1, maxY - minY + 1);
  const glyphs = new Map(); let missing = null;
  for (const ch of chars) {
    const cc = cells.get(ch), a = adv.get(ch);
    const w = Math.max(a, cc.ink ? cc.x1 + 1 : 1);
    const bits = new Uint8Array(w * GH);
    for (let yy = 0; yy < GH; yy++) {
      const sy = minY + yy; if (sy < 0 || sy >= GH0) continue;
      for (let xx = 0; xx < w && xx < GW; xx++) if (cc.bits[sy * GW + xx]) bits[yy * w + xx] = 1;
    }
    const g = { bits, w, h: GH, adv: a, yo: 0 };
    glyphs.set(ch.codePointAt(0), g);
    if (!cc.ink && ch !== ' ' && !missing) missing = g;
  }
  return {
    name: 'zpix', height: GH, lineHeight: GH + 2, space: adv.get(' ') || 4, glyphs, kern: new Map(),
    missing: missing || { bits: new Uint8Array(1), w: 1, h: 1, adv: 4, yo: 0 }, scale: 1,
  };
}
FONT_CJK = await loadZpix();
F12 = FONT_CJK;
F24 = PXFont.scaleFont(F12, 2);

const txt = (ui, s, x, y, color, o = {}) => PXFont.draw(ui, s, x, y, { font: o.big ? F24 : F12, color, ...o });
const tw = (s, big = false) => PXFont.measure(s, big ? F24 : F12);

// ============================ 整数像素图元（UiBatch 版，与 card-faces 同算法） ============================
function rrInset(r, j, h) {
  r = Math.min(r, h >> 1);
  const dy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
  return dy > 0 ? Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy))) : 0;
}
function rrect(ui, x, y, w, h, r, c, a = 1) {
  if (w <= 0 || h <= 0) return;
  for (let j = 0; j < h; j++) { const i = rrInset(r, j, h); ui.rect(x + i, y + j, w - 2 * i, 1, c, a); }
}
function rring(ui, x, y, w, h, r, t, c, a = 1) {
  for (let j = 0; j < h; j++) {
    const oi = rrInset(r, j, h), ox0 = x + oi, ox1 = x + w - 1 - oi;
    let ix0 = 1, ix1 = 0;
    const jj = j - t, hh = h - 2 * t;
    if (jj >= 0 && jj < hh) { const ii = rrInset(Math.max(0, r - t), jj, hh); ix0 = x + t + ii; ix1 = x + w - 1 - t - ii; }
    if (ix0 > ix1) { ui.rect(ox0, y + j, ox1 - ox0 + 1, 1, c, a); continue; }
    if (ox0 < ix0) ui.rect(ox0, y + j, ix0 - ox0, 1, c, a);
    if (ox1 > ix1) ui.rect(ix1 + 1, y + j, ox1 - ix1, 1, c, a);
  }
}
function ringPx(ui, x, y, w, h, r, t, fn) {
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
function rimPaint(ui, x, y, w, h, r, t, hi, light, mid, lo, a = 1) {
  ringPx(ui, x, y, w, h, r, t, (px, py, side, d) => {
    ui.rect(px, py, 1, 1, side === 'tl' ? (d < 2 ? hi : light) : (d < 2 ? mid : lo), a);
  });
}
function cdia(ui, cx, cy, R, cell, color, a = 1) {
  if (R < 0) return;
  const bx = cx - (cell >> 1), by = cy - (cell >> 1);
  for (let dj = -R; dj <= R; dj++) {
    const hw = R - Math.abs(dj);
    ui.rect(bx - hw * cell, by + dj * cell, (2 * hw + 1) * cell, cell, color, a);
  }
}
function diam1(ui, cx, cy, r, color, a = 1) {
  for (let dy = -r; dy <= r; dy++) { const wd = r - Math.abs(dy); ui.rect(cx - wd, cy + dy, 2 * wd + 1, 1, color, a); }
}
function dstud(ui, cx, cy, r, th) {
  cdia(ui, cx, cy, r, 2, th.out);
  if (r >= 2) cdia(ui, cx, cy, r - 1, 2, r === 2 ? th.mark : th.plateStud);
  if (r >= 3) cdia(ui, cx, cy, r - 2, 2, th.mark);
  if (r >= 4) cdia(ui, cx, cy, r - 3, 2, th.plateStud);
  ui.rect(cx - 1, cy - 1, 2, 2, WHITE);
}
function ellipse(ui, cx, cy, rx, ry, color, a = 1) {
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.4)) ** 2)) + 0.5);
    ui.rect(cx - w, cy + dy, 2 * w + 1, 1, color, a);
  }
}
function polyFill(ui, pts, color, a = 1) {
  let y0 = 1e9, y1 = -1e9;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      if ((p[1] <= yc && q[1] > yc) || (q[1] <= yc && p[1] > yc)) xs.push(p[0] + ((yc - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.round(xs[k]), xb = Math.round(xs[k + 1]);
      if (xb > xa) ui.rect(xa, y, xb - xa, 1, color, a);
    }
  }
}
function star4(ui, cx, cy, r, color, a = 1, core = null) {
  for (let d = -r; d <= r; d++) {
    const wd = Math.max(0, Math.round((r - Math.abs(d)) * 0.42));
    if (wd) { ui.rect(cx - wd, cy + d, 2 * wd + 1, 1, color, a); ui.rect(cx + d, cy - wd, 1, 2 * wd + 1, color, a); }
    else { ui.rect(cx, cy + d, 1, 1, color, a); ui.rect(cx + d, cy, 1, 1, color, a); }
  }
  ui.rect(cx - 1, cy - 1, 3, 3, color, a);
  if (core !== null) { ui.rect(cx - 1, cy - 1, 2, 2, core, a); ui.rect(cx, cy - 2, 1, 1, core, a); ui.rect(cx - 2, cy, 1, 1, core, a); }
}
function ringCircle(ui, cx, cy, R, thick, color, a = 1) {
  if (R <= 0) return;
  const ri = Math.max(0, R - thick);
  for (let dy = -R; dy <= R; dy++) {
    const w = Math.floor(Math.sqrt(Math.max(0, R * R - dy * dy)));
    const wi = Math.abs(dy) < ri ? Math.floor(Math.sqrt(Math.max(0, ri * ri - dy * dy))) : 0;
    if (wi <= 0) { ui.rect(cx - w, cy + dy, 2 * w + 1, 1, color, a); continue; }
    ui.rect(cx - w, cy + dy, w - wi, 1, color, a);
    ui.rect(cx + wi + 1, cy + dy, w - wi, 1, color, a);
  }
}
function circleRows(ui, cx, cy, R, color, a = 1) {
  for (let dy = -R; dy <= R; dy++) {
    const w = Math.floor(Math.sqrt(Math.max(0, R * R - dy * dy)));
    ui.rect(cx - w, cy + dy, 2 * w + 1, 1, color, a);
  }
}
function arrowPx(ui, ax, ay, c) {
  for (const [dx, dy] of [[0, 0], [10, 0], [0, 4], [10, 4]]) ui.rect(ax + dx, ay + dy, 1, 1, c);
  ui.rect(ax, ay + 1, 3, 1, c); ui.rect(ax + 8, ay + 1, 3, 1, c);
  ui.rect(ax, ay + 2, 11, 1, c);
  ui.rect(ax, ay + 3, 3, 1, c); ui.rect(ax + 8, ay + 3, 3, 1, c);
}

// ============================ 遮罩位图解码（4 色鱼图 + union 剪影） ============================
function b64bits(s, n) {
  const bin = atob(s), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}
for (const c of CARDS) {
  const n = c.w * c.h;
  c._masks = c.masks.map((m) => b64bits(m, n));
  c._union = b64bits(c.union, n);
}
const byRar = { R: [], SR: [], SSR: [], UR: [] };
for (const c of CARDS) byRar[c.rar].push(c);

// ============================ 卡面绘制（与 docs/card-faces v15 版式一致的程序化重绘） ============================
function drawGem(ui, cx, cy, rad, g, out) {
  const cell = 2, bx = cx - 1, by = cy - 1;
  cdia(ui, cx, cy, rad, cell, out);
  cdia(ui, cx, cy, rad - 1, cell, WHITE);
  cdia(ui, cx, cy, rad - 2, cell, g.line);
  cdia(ui, cx, cy, rad - 3, cell, g.mid);
  const rr = rad - 4;
  for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
    if (Math.abs(di) + Math.abs(dj) > rr) continue;
    const inner = Math.abs(di) + Math.abs(dj) <= Math.round(rr * 0.5);
    let col;
    if (dj <= 0) col = di <= 0 ? g.hi : (inner ? g.hi : g.mid);
    else col = di <= 0 ? (inner ? g.mid : g.lo) : (inner ? g.lo : g.deep);
    ui.rect(bx + di * cell, by + dj * cell, cell, cell, col);
  }
  ui.rect(bx - 3 * cell, by - 3 * cell, cell, cell, WHITE);
  ui.rect(bx - 2 * cell, by - 3 * cell, cell, cell, WHITE);
  ui.rect(bx - 3 * cell, by - 2 * cell, cell, cell, WHITE);
}
function drawCoin(ui, cx, cy, r, th) {
  ellipse(ui, cx, cy, r + 4, r + 4, th.line);
  ellipse(ui, cx, cy, r + 2, r + 2, WHITE);
  ellipse(ui, cx, cy, r, r, th.line);
  ellipse(ui, cx, cy, r - 2, r - 2, th.plate);
  ellipse(ui, cx, cy, r - 4, r - 4, th.plateHi);
  ellipse(ui, cx + 1, cy + 1, r - 6, r - 6, th.plate);
  star4(ui, cx, cy, Math.max(2, r - 7), th.plateStud, 1, WHITE);
  ui.rect(cx - r + 2, cy - r + 2, 2, 2, WHITE);
}
function badgeFill(ui, x, y, w, h, rarKey, rad) {
  const col = RARITY[rarKey], ix = x + 2, iy = y + 2, iw = w - 4, ih = h - 4;
  if (rarKey === 'UR') {
    const L = [0xff7ab8, 0xffb066, 0xffe66e, 0x8fe08e, 0x6fd2f8, 0xb08cff];
    for (let j = 0; j < ih; j++) {
      const ins = rrInset(rad, j, ih);
      for (let i = ins; i < iw - ins; i++) {
        let c = L[Math.floor((i + j) / 9) % L.length];
        if (((i * 2 - j + 200) % 44) < 7) c = mixc(c, WHITE, 0.6);
        if (j === 0) c = mixc(c, WHITE, 0.5);
        if (j === ih - 1) c = mixc(c, 0x3a1832, 0.35);
        ui.rect(ix + i, iy + j, 1, 1, c);
      }
    }
    return;
  }
  const F = BADGE_FILL[rarKey];
  rrect(ui, ix, iy, iw, ih, rad, F.base);
  rrect(ui, ix + 1, iy + 1, iw - 2, 4, Math.max(1, rad - 1), F.hi);
  rrect(ui, ix + 1, iy + ih - 5, iw - 2, 4, Math.max(1, rad - 1), F.lo);
}
function drawBadge(ui, x, y, rarKey, h = 28) {
  const col = RARITY[rarKey], tag = rarKey, big = h >= 26;
  const w = tw(tag) + (big ? 17 : 12);
  const cy = y + (h >> 1);
  if (big) {
    for (const pxc of [x - 5, x + w + 4]) { cdia(ui, pxc, cy, 3, 2, 0x0e1a2b); cdia(ui, pxc, cy, 2, 2, col); ui.rect(pxc - 1, cy - 1, 2, 2, WHITE); }
  } else {
    for (const pxc of [x - 3, x + w + 2]) { diam1(ui, pxc, cy, 3, 0x0e1a2b); diam1(ui, pxc, cy, 2, col); ui.rect(pxc, cy, 1, 1, WHITE); }
  }
  rrect(ui, x - 1, y - 1, w + 2, h + 2, 7, 0x0e1a2b);
  rrect(ui, x, y, w, h, 6, mixc(col, WHITE, 0.42));
  badgeFill(ui, x, y, w, h, rarKey, 4);
  const ty = y + ((h - 12) >> 1) - 1;
  txt(ui, tag, x + (w >> 1), ty, WHITE, { align: 'center', outline: col, shadow: mixc(col, BLACK, 0.58) });
  txt(ui, tag, x + (w >> 1) + 1, ty, WHITE, { align: 'center' });
  return w;
}
function ornLine(ui, ox, oy, yc, th, r) {
  const side = r >= 3 ? 2 : 1, fx = r >= 3 ? 16 : 15;
  const lc = mixc(th.mark, th.panel, 0.3);
  ui.rect(ox + 43, oy + yc, 82, 1, lc); ui.rect(ox + 176, oy + yc, 82, 1, lc);
  dstud(ui, ox + 37, oy + yc, side, th); dstud(ui, ox + 263, oy + yc, side, th);
  dstud(ui, ox + 150 - fx, oy + yc, side, th); dstud(ui, ox + 150 + fx, oy + yc, side, th);
  dstud(ui, ox + 150, oy + yc, r, th);
}
/** 卡面大卡 300×412：外框 / 四角菱钉 / 画窗（4 色鱼图 + 剪影）/ 名牌 / 信息盒 / 原产地 */
function drawCard(ui, card, th) {
  const ox = CARD_X + CARD_OFF.x, oy = CARD_Y + CARD_OFF.y;
  const rr = (x, y, w, h, r, c, a) => rrect(ui, ox + x, oy + y, w, h, r, c, a);
  const R1 = (x, y, w, h, c, a) => ui.rect(ox + x, oy + y, w, h, c, a);
  // 外框
  rr(0, 0, BW, BH, 16, th.out);
  rimPaint(ui, ox + 2, oy + 2, BW - 4, BH - 4, 14, 9, th.rimHi, th.rimLight, th.rimMid, th.rimLo);
  if (card.rar === 'UR') {
    ringPx(ui, ox + 2, oy + 2, BW - 4, BH - 4, 14, 9, (px, py, side, d) => {
      if (d < 6) return;
      ui.rect(px, py, 1, 1, RAINBOW[Math.floor((px + py * 1.35) / 15) % RAINBOW.length]);
    });
  }
  rring(ui, ox + 11, oy + 11, BW - 22, BH - 22, 9, 3, th.line);
  rr(14, 14, BW - 28, BH - 28, 7, th.body);
  R1(15, 15, BW - 30, 42, th.bodyHi); R1(15, BH - 15 - 48, BW - 30, 47, th.bodyLo);
  R1(15, 57, BW - 30, 1, th.bodyPat); R1(15, BH - 64, BW - 30, 1, th.bodyPat);
  rring(ui, ox + 14, oy + 14, BW - 28, BH - 28, 7, 1, th.mark);
  // 四角菱钉（r5 主钉 + r2 副钉，无藤蔓）与四边中点
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    dstud(ui, ox + (dx > 0 ? 16 : BW - 16), oy + (dy > 0 ? 16 : BH - 16), 5, th);
    dstud(ui, ox + (dx > 0 ? 60 : BW - 60), oy + (dy > 0 ? 8 : BH - 8), 2, th);
    dstud(ui, ox + (dx > 0 ? 8 : BW - 8), oy + (dy > 0 ? 60 : BH - 60), 2, th);
  }
  for (const [mx, my] of [[150, 9], [150, 403], [9, 206], [291, 206]]) dstud(ui, ox + mx, oy + my, 4, th);
  // 画窗 (20,20) 260×168
  const wx = 20, wy = 20, ww = 260, wh = 168;
  rr(wx, wy, ww, wh, 8, th.out);
  rimPaint(ui, ox + wx + 2, oy + wy + 2, ww - 4, wh - 4, 6, 4, th.winRimHi, th.winRimHi, th.winRimLo, th.winRimLo);
  rr(wx + 6, wy + 6, ww - 12, wh - 12, 4, th.line);
  const cx0 = 28, cy0 = 28, cw2 = 244, PH = 136;
  for (let j = 0; j < PH; j++) {
    const band = Math.min(3, Math.floor(j / 34));
    R1(cx0, cy0 + j, cw2, 1, th.sky[band]);
    for (const [c0, wd, col] of [[cw2 + 6, 22, th.rays[band]], [cw2 - 62, 9, th.rays[band]], [cw2 - 120, 26, th.sky[Math.max(0, band - 1)]]]) {
      const cxk = c0 - j * 0.66;
      const xa = Math.max(0, Math.round(cxk - wd / 2)), xb = Math.min(cw2 - 1, Math.round(cxk + wd / 2));
      if (xb >= xa) R1(cx0 + xa, cy0 + j, xb - xa + 1, 1, col);
    }
  }
  for (const [dx, dy] of [[186, 92], [198, 100], [174, 106], [210, 84], [44, 24]]) ui.rect(ox + cx0 + dx, oy + cy0 + dy, 1, 1, th.dust);
  star4(ui, ox + cx0 + 214, oy + cy0 + 34, 6, th.plateStud, 1, WHITE);
  star4(ui, ox + cx0 + 230, oy + cy0 + 62, 3, th.plateStud);
  star4(ui, ox + cx0 + 202, oy + cy0 + 118, 4, th.plateStud, 1, WHITE);
  star4(ui, ox + cx0 + 22, oy + cy0 + 96, 3, th.plateStud);
  drawGem(ui, ox + cx0 + 13, oy + cy0 + 13, 10, GEMS[card.rar], th.out);
  const ccx = cx0 + 19, ccy = cy0 + PH - 20;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, long = k % 2 === 0, r1 = long ? 19 : 17;
    for (let t = 15; t <= r1; t++) {
      const px = ccx + Math.round(Math.cos(a) * t), py = ccy + Math.round(Math.sin(a) * t);
      if (px >= cx0 && px < cx0 + cw2 && py >= cy0 && py < cy0 + PH) ui.rect(ox + px, oy + py, 1, 1, long ? th.plateStud : th.mark);
    }
  }
  drawCoin(ui, ox + ccx, oy + ccy, 9, th);
  // 鱼：剪影 + 4 色遮罩
  const iw = card.w, ih = card.h;
  const fx = cx0 + ((cw2 - iw) >> 1), fy = cy0 + ((PH - ih) >> 1) + card.fishDy;
  ui.bitmap(card._union, iw, ih, ox + fx + 3, oy + fy + 3, SIL[card.rar][0], SIL[card.rar][1]);
  for (let k = 0; k < 4; k++) ui.bitmap(card._masks[k], iw, ih, ox + fx, oy + fy, card.colors[k], 1);
  // 标尺条
  R1(cx0, cy0 + PH, cw2, 2, th.winRimHi);
  R1(cx0, cy0 + PH + 2, cw2, 14, th.winIn);
  for (let i = 0; i < 40; i++) { const tx = cx0 + 5 + i * 6, big = i % 5 === 0; R1(tx, cy0 + PH + 16 - (big ? 10 : 6), 2, big ? 9 : 5, th.winRim); }
  // 稀有度牌
  const bwv = tw(card.rar) + 17;
  drawBadge(ui, ox + cx0 + cw2 - bwv - 13, oy + cy0 - 2, card.rar, 28);
  // 数据面板
  const px0 = 20, py0 = 192, pw = 260, ph = 204;
  rr(px0, py0, pw, ph, 8, th.out);
  rr(px0 + 2, py0 + 2, pw - 4, ph - 4, 6, th.panel);
  R1(px0 + 8, py0 + 2, pw - 16, 1, th.panelHi);
  R1(px0 + 8, py0 + ph - 3, pw - 16, 1, th.panelLo);
  for (const [tx, hx] of [[23, 27], [266, 270]]) {
    rr(tx, 216, 11, 26, 4, th.line); rr(tx + 2, 218, 7, 22, 3, th.head);
    R1(hx - 1, 218, 5, 1, th.headHi); R1(hx - 1, 237, 5, 1, th.panelLo);
  }
  rr(32, 200, 236, 58, 7, th.line);
  rr(34, 202, 232, 54, 6, th.head);
  R1(38, 202, 224, 1, th.headHi); R1(38, 254, 224, 1, th.panelLo);
  for (const [sx, sy] of [[39, 207], [261, 207], [39, 249], [261, 249]]) { cdia(ui, ox + sx, oy + sy, 1, 2, th.plateStud); ui.rect(ox + sx, oy + sy, 1, 1, WHITE); }
  R1(42, 210, 6, 22, RARITY[card.rar]);
  txt(ui, card.name, ox + 56, oy + 207, th.text, { big: true, outline: th.textOut, shadow: mixc(th.textOut, BLACK, 0.55) });
  txt(ui, card.latin, ox + 57, oy + 237, th.textDim);
  const szw = tw(card.size);
  txt(ui, card.size, ox + 252, oy + 209, th.text, { align: 'right' });
  const ax = 252 - szw - 17, ay = 213;
  arrowPx(ui, ox + ax + 1, oy + ay + 1, th.textOut);
  arrowPx(ui, ox + ax, oy + ay, th.mark);
  ornLine(ui, ox, oy, 265, th, 3);
  // 信息盒
  const chamfer = (bx, by, w) => {
    polyFill(ui, [[ox + bx + w - 6, oy + by - 1], [ox + bx + w + 1, oy + by - 1], [ox + bx + w + 1, oy + by + 6]], th.panel);
    for (let k = 0; k < 7; k++) ui.rect(ox + bx + w - 7 + k, oy + by + k, 1, 1, th.boxOut);
    for (let k = 0; k < 5; k++) ui.rect(ox + bx + w - 8 + k, oy + by + k + 1, 1, 1, th.boxHi);
  };
  const box = (bx, by, w, h, label, value) => {
    rrect(ui, ox + bx, oy + by, w, h, 4, th.boxOut);
    rrect(ui, ox + bx + 2, oy + by + 2, w - 4, h - 4, 3, th.box);
    R1(bx + 5, by + 2, w - 17, 1, th.boxHi); R1(bx + 2, by + 4, 1, h - 8, th.boxHi);
    R1(bx + 5, by + h - 3, w - 10, 1, th.boxLo);
    chamfer(bx, by, w);
    txt(ui, label, ox + bx + 8, oy + by + 8, th.textDim);
    txt(ui, value, ox + bx + 8, oy + by + 24, th.text);
  };
  box(28, 274, 78, 44, '水温', card.temp);
  box(111, 274, 78, 44, '寿命', card.life);
  box(194, 274, 78, 44, '水层', card.layer);
  rr(28, 322, 244, 58, 4, th.boxOut);
  rr(30, 324, 240, 54, 3, th.box);
  R1(33, 324, 220, 1, th.boxHi); R1(30, 326, 1, 50, th.boxHi);
  R1(33, 379, 234, 1, th.boxLo);
  chamfer(28, 322, 244);
  txt(ui, '原产地', ox + 36, oy + 330, th.textDim);
  txt(ui, card.origin[0], ox + 36, oy + 346, th.text);
  if (card.origin[1]) txt(ui, card.origin[1], ox + 36, oy + 360, th.text);
  ornLine(ui, ox, oy, 386, th, 2);
}

/** 卡背 300×412（与正面同位置）：稀有度主题配色 + 中心分层菱形徽记 + 竖褶纹 */
function drawCardBack(ui, th, rar) {
  const ox = CARD_X, oy = CARD_Y;
  const rr = (x, y, w, h, r, c, a) => rrect(ui, ox + x, oy + y, w, h, r, c, a);
  const R1 = (x, y, w, h, c, a) => ui.rect(ox + x, oy + y, w, h, c, a);
  rr(0, 0, BW, BH, 16, th.out);
  rimPaint(ui, ox + 2, oy + 2, BW - 4, BH - 4, 14, 9, th.rimHi, th.rimLight, th.rimMid, th.rimLo);
  if (rar === 'UR') {
    ringPx(ui, ox + 2, oy + 2, BW - 4, BH - 4, 14, 9, (px, py, side, d) => {
      if (d < 6) return;
      ui.rect(px, py, 1, 1, RAINBOW[Math.floor((px + py * 1.35) / 15) % RAINBOW.length]);
    });
  }
  rring(ui, ox + 11, oy + 11, BW - 22, BH - 22, 9, 3, th.line);
  rr(14, 14, BW - 28, BH - 28, 7, mixc(th.out, th.panel, 0.55));
  // 竖褶纹
  for (let x = 24; x < BW - 24; x += 14) R1(x, 22, 2, BH - 44, th.panelHi, 0.35);
  rr(22, 22, BW - 44, BH - 44, 6, th.panelLo, 0.55);
  rring(ui, ox + 26, oy + 26, BW - 52, BH - 52, 5, 1, th.mark, 0.75);
  rring(ui, ox + 30, oy + 30, BW - 60, BH - 60, 4, 1, th.plateLo, 0.8);
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    dstud(ui, ox + (dx > 0 ? 16 : BW - 16), oy + (dy > 0 ? 16 : BH - 16), 5, th);
    dstud(ui, ox + (dx > 0 ? 60 : BW - 60), oy + (dy > 0 ? 8 : BH - 8), 2, th);
    dstud(ui, ox + (dx > 0 ? 8 : BW - 8), oy + (dy > 0 ? 60 : BH - 60), 2, th);
  }
  for (const [mx, my] of [[150, 9], [150, 403], [9, 206], [291, 206]]) dstud(ui, ox + mx, oy + my, 4, th);
  // 中心分层菱形徽记
  const cx = ox + 150, cy = oy + 198;
  cdia(ui, cx, cy, 24, 4, th.out);
  cdia(ui, cx, cy, 22, 4, th.plateStud);
  cdia(ui, cx, cy, 17, 4, th.mark);
  cdia(ui, cx, cy, 11, 4, th.plate);
  cdia(ui, cx, cy, 6, 4, th.rimLight);
  ui.rect(cx - 3, cy - 3, 6, 6, WHITE);
  ui.rect(cx - 7, cy - 7, 2, 2, WHITE);
  // 上下小菱形 + 文字
  for (const yy of [96, 300]) { dstud(ui, cx, oy + yy, 3, th); cdia(ui, cx, oy + yy, 1, 2, th.plateStud); }
  R1(96, 112, 108, 1, th.mark, 0.6); R1(96, 284, 108, 1, th.mark, 0.6);
  txt(ui, '水族箱盲盒', ox + 150, oy + 52, th.text, { align: 'center', outline: th.textOut, shadow: mixc(th.textOut, BLACK, 0.5) });
  txt(ui, '盲盒卡包', ox + 150, oy + 334, th.textDim, { align: 'center', shadow: th.textOut });
  // 四角光点
  for (const [sx, sy] of [[74, 150], [226, 150], [74, 246], [226, 246]]) star4(ui, ox + sx, oy + sy, 3, th.plateStud);
}

// ============================ 盲盒卡包（104×136，居中于 (cx,cy)） ============================
function drawPack(ui, cx, cy, opt = {}) {
  const al = opt.alpha === undefined ? 1 : opt.alpha;
  const glow = opt.glow || 0;                       // 0..1 蓄力亮缝
  const q = (x, y, w, h, c, a = 1) => ui.rect(x, y, w, h, c, a * al);
  // 地面阴影
  ellipse(ui, cx, cy + 78, 48, 8, BLACK, 0.32 * al);
  // 外框（金）+ 内面（海蓝）
  rrect(ui, cx - 52, cy - 68, 104, 136, 12, GOLD.deep, al);
  rrect(ui, cx - 49, cy - 65, 98, 130, 10, GOLD.mid, al);
  rrect(ui, cx - 47, cy - 63, 94, 126, 9, GOLD.hi2, al);
  rrect(ui, cx - 45, cy - 61, 90, 122, 8, SEA[2], al);
  // 竖褶条纹
  for (let i = 0; i < 11; i++) {
    const sx = cx - 42 + i * 8;
    if (i % 2 === 1) q(sx, cy - 57, 3, 114, SEA[1], 0.55 * al);
    else q(sx, cy - 57, 2, 114, SEA[3], 0.4 * al);
  }
  // 内金环
  rrect(ui, cx - 39, cy - 55, 78, 110, 6, GOLD.mid, al);
  rrect(ui, cx - 38, cy - 54, 76, 108, 6, GOLD.hi, al);
  rrect(ui, cx - 36, cy - 52, 72, 104, 5, SEA[1], al);
  rrect(ui, cx - 34, cy - 50, 68, 98, 4, SEA[2], al);
  // 顶部烫金封边 + 金珠
  rrect(ui, cx - 48, cy - 65, 96, 10, 5, GOLD.lo, al);
  rrect(ui, cx - 46, cy - 63, 92, 6, 4, GOLD.hi2, al);
  for (let i = 0; i < 5; i++) {
    const bx = cx - 36 + i * 18, by = cy - 68;
    ellipse(ui, bx, by, 4, 4, GOLD.deep, al);
    ellipse(ui, bx, by - 1, 3, 3, GOLD.hi2, al);
    q(bx - 1, by - 2, 2, 2, GOLD.white);
  }
  // 正面徽章圆盘 + 小鱼（椭圆鱼身 + 三角尾 + 背鳍 + 眼）
  const ey = cy - 4;
  circleRows(ui, cx, ey, 25, GOLD.deep, al);
  circleRows(ui, cx, ey, 23, GOLD.hi2, al);
  circleRows(ui, cx, ey, 20, GOLD.hi, al);
  circleRows(ui, cx, ey, 17, SEA[1], al);
  polyFill(ui, [[cx + 4, ey - 6], [cx + 14, ey - 11], [cx + 14, ey + 11], [cx + 4, ey + 6]], GOLD.hi2, al);
  polyFill(ui, [[cx - 4, ey - 7], [cx + 3, ey - 7], [cx, ey - 13]], GOLD.light, al);
  ellipse(ui, cx - 3, ey, 10, 6, GOLD.light, al);
  q(cx - 12, ey - 2, 3, 4, GOLD.hi2);
  q(cx - 8, ey - 2, 3, 3, SEA[0]);
  q(cx - 4, ey - 4, 5, 1, GOLD.white);
  q(cx + 2, ey - 5, 2, 2, GOLD.hi);
  // 四角星芒
  for (const [sx, sy, r] of [[cx - 28, cy - 38, 3], [cx + 28, cy - 38, 3], [cx - 28, cy + 32, 2], [cx + 28, cy + 32, 2]]) star4(ui, sx, sy, r, GOLD.white, al);
  // 底部金标
  rrect(ui, cx - 22, cy + 44, 44, 16, 6, GOLD.deep, al);
  rrect(ui, cx - 20, cy + 46, 40, 12, 4, GOLD.hi2, al);
  for (const dx of [-9, 0, 9]) cdia(ui, cx + dx, cy + 52, 1, 2, GOLD.lo, al);
  // 顶部撕口亮缝（蓄力/撕裂用）
  if (glow > 0) {
    const gy = cy - 64;
    const gw = Math.round(34 * clamp01(glow));
    q(cx - gw, gy, gw * 2, 1, WHITE, Math.min(1, glow * 1.4) * al);
    q(cx - gw, gy - 1, gw * 2, 1, GOLD.white, Math.min(0.8, glow * 0.9) * al);
    q(cx - gw, gy + 1, gw * 2, 1, GOLD.light, Math.min(0.8, glow * 0.9) * al);
  }
}

// ============================ 背景：深水四阶 + 缓动光柱 + 上浮微粒 ============================
function drawBackdrop(ui, t) {
  for (let i = 0; i < 4; i++) ui.rect(0, i * 160, W, 160, PAGE[i]);
  // 舞台背光：中心椭圆层级（随当前稀有度略微着色）
  const th = TC(STATE.rar);
  ellipse(ui, CX, CY + 6, 130, 152, mixc(PAGE[1], th.body, 0.10), 0.5);
  ellipse(ui, CX, CY + 6, 100, 120, mixc(PAGE[1], th.body, 0.16), 0.45);
  ellipse(ui, CX, CY + 6, 68, 84, mixc(PAGE[2], th.body, 0.22), 0.4);
  // 斜向光柱（缓动）
  for (let s = 0; s < 3; s++) {
    const off = (t * (4 + s * 2) + s * 140) % 460 - 50;
    for (let y = 0; y < H; y += 4) {
      const cxk = off + y * 0.42 + s * 34, wd = 18 + s * 7;
      const xa = Math.max(0, Math.round(cxk - wd / 2 - y * 0.05)), xb = Math.min(W, Math.round(cxk + wd / 2 - y * 0.02));
      if (xb > xa) ui.rect(xa, y, xb - xa, 4, 0x9ecdf0, 0.05 + s * 0.01);
    }
  }
  // 上浮微粒 / 气泡
  for (let i = 0; i < 22; i++) {
    const sp = 6 + rnd(i) * 10;
    const y = ((rnd(i + 9) * (H + 40) - t * sp) % (H + 40) + (H + 40)) % (H + 40) - 20;
    const x = rnd(i + 31) * W + Math.sin(t * 0.8 + i) * 5;
    const s = i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1;
    ui.rect(Math.round(x), Math.round(y), s, s, 0xcfe6f7, 0.12 + (i % 4) * 0.04);
  }
  // 上下暗角
  ui.rect(0, 0, W, 10, 0x04101f, 0.35);
  ui.rect(0, H - 12, W, 12, 0x04101f, 0.35);
}

// ============================ 粒子 / 星芒 / 冲击环 公共绘制 ============================
/** 放射星芒（中心在 (cx,cy)；n 条；内半径 r0 外半径 r1；旋转角 rot；颜色表）
 *  用 3px 阶梯块沿射线方向铺出粗像素光针（近粗远细），比多边形扫描线少一个数量级的矩形提交 */
function drawRays(ui, cx, cy, n, r0, r1, rot, colors, alpha) {
  const STEP = 3;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const long = i % 2 === 0;
    const L = long ? r1 : r1 * 0.68;
    const col = colors[i % colors.length];
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let d = r0; d < L; d += STEP) {
      const t = (d - r0) / Math.max(1, L - r0);
      const w = Math.max(1, Math.round((1 - t) * (4 + (long ? 2 : 0)) + 1));
      const x = Math.round(cx + ca * d), y = Math.round(cy + sa * d);
      ui.rect(x - (w >> 1), y - (w >> 1), w, w, col, alpha);
    }
    const tx = Math.round(cx + ca * L), ty = Math.round(cy + sa * L);
    star4(ui, tx, ty, long ? 3 : 2, WHITE, alpha, null);
  }
}
/** 爆发火花粒子：从中心向外，随 p 扩散并淡出；带颜色表 */
function drawBurstSparks(ui, cx, cy, p, count, colors, alpha = 1, spdMul = 1) {
  if (p <= 0 || p >= 1) return;
  for (let i = 0; i < count; i++) {
    const a = rnd(i + 3) * Math.PI * 2;
    const sp = (46 + rnd(i + 17) * 92) * spdMul;
    const d0 = 14 + rnd(i + 29) * 22;
    const e = easeOut(p);
    const d = d0 + sp * e;
    const x = Math.round(cx + Math.cos(a) * d * 1.05);
    const y = Math.round(cy + Math.sin(a) * d * 0.92 + p * p * 14);
    const life = 1 - p;
    const tw = 0.65 + 0.35 * Math.sin(p * 24 + i * 2.1);
    const al = alpha * life * tw;
    if (al <= 0.04) continue;
    const col = colors[i % colors.length];
    if (i % 3 === 0) star4(ui, x, y, 3, col, al, WHITE);
    else ui.rect(x, y, i % 2 ? 2 : 3, i % 2 ? 2 : 3, col, al);
  }
}
/** 漂浮闪烁微粒（环绕舞台 / 卡面），使用全局 t 做相位 */
function drawAmbientSparks(ui, cx, cy, count, colors, t, alpha, spreadX = 150, spreadY = 190) {
  for (let i = 0; i < count; i++) {
    const a = rnd(i + 71) * Math.PI * 2 + t * (0.25 + rnd(i + 5) * 0.3) * (i % 2 ? 1 : -1);
    const rr0 = 70 + rnd(i + 13) * 70;
    const x = Math.round(cx + Math.cos(a) * rr0 * (spreadX / 150));
    const y = Math.round(cy + Math.sin(a) * rr0 * 0.62 * (spreadY / 190));
    const tw = 0.5 + 0.5 * Math.sin(t * 3.4 + i * 1.7);
    const al = alpha * tw;
    if (al <= 0.05) continue;
    const col = colors[i % colors.length];
    if (i % 4 === 0) star4(ui, x, y, 2, col, al, WHITE);
    else ui.rect(x, y, 2, 2, col, al);
  }
}
/** 彩纸雨（UR 专属）：从顶部落下的小色块 */
function drawConfetti(ui, t, p, count) {
  if (p <= 0) return;
  for (let i = 0; i < count; i++) {
    const delay = rnd(i + 121) * 0.35;
    const e = clamp01((p - delay) / (1 - delay));
    if (e <= 0) continue;
    const x = Math.round(rnd(i + 151) * W + Math.sin(e * 8 + i) * 10);
    const y = Math.round(-10 + e * (H + 20) * (0.92 + rnd(i + 9) * 0.2));
    const col = RAINBOW[i % RAINBOW.length];
    const w = 2 + (i % 3), h = 3 + (i % 2);
    ui.rect(x, y, w, h, col, 0.9);
    ui.rect(x + (i % 2 ? 1 : 0), y + h - 1, 1, 1, WHITE, 0.7);
  }
}

// ============================ 状态机 ============================
const STATE = {
  fx: 'A', rar: 'R', phase: 'idle', t: 0, hold: 0, idleT: 0, frozen: false, shakeMul: 1,
  sel: { R: 0, SR: 0, SSR: 0, UR: 0 },
};
const meta = () => RAR_META[STATE.rar];
const dur = () => (STATE.fx === 'A' ? meta().durA : meta().durB);
const card = () => { const list = byRar[STATE.rar]; return list[STATE.sel[STATE.rar] % list.length]; };
const rarList = (rar) => byRar[rar];

let donePosted = false;
function startPlay(fx, rar, next = false) {
  donePosted = false;
  if (fx) STATE.fx = fx;
  if (rar) STATE.rar = rar;
  if (next) STATE.sel[STATE.rar] = (STATE.sel[STATE.rar] + 1) % rarList(STATE.rar).length;
  STATE.phase = 'play'; STATE.t = 0; STATE.hold = 0; STATE.frozen = false;
}
function toIdle() { STATE.phase = 'idle'; STATE.t = 0; STATE.hold = 0; }
function replay() { startPlay(null, null, true); }
function seek(t) {
  STATE.frozen = true;
  const d = dur();
  if (t >= d) { STATE.phase = 'done'; STATE.t = d; STATE.hold = t - d; } else { STATE.phase = 'play'; STATE.t = Math.max(0, t); STATE.hold = 0; }
}
STATE.paused = false;

// ============================ 方案 A：爆裂开包 ============================
// 阶段（占 dur 的比例）：蓄力 0..0.22 / 撕裂 0.22..0.38 / 爆闪+光柱 0.38..0.60 / 升卡 0.38..0.76 / 落定 0.76..0.9 / 停留
function drawEffectA(ui, th, c, ec) {
  const m = meta(), d = dur();
  const t = STATE.phase === 'idle' ? 0 : STATE.t;
  const tn = t / d;                                  // 0..1
  const P = STATE.phase === 'done' ? 1 : tn;
  const hold = STATE.phase === 'done' ? STATE.hold : Math.max(0, t - d * 0.9);
  const rar = STATE.rar;
  const mark = th.mark, plate = th.plateStud, gemCol = RARITY[rar];
  const rayCols = rar === 'UR' ? RAINBOW : [WHITE, mark, plate, mark];

  // 震屏（仅爆闪瞬间；按稀有度 1..4 px）
  const shakeT = seg(tn, 0.38, 0.5);
  let shx = 0, shy = 0;
  if (shakeT > 0 && shakeT < 1 && m.shake > 0) {
    const amp = m.shake * (1 - shakeT);
    shx = Math.round(Math.sin(t * 95) * amp);
    shy = Math.round(Math.cos(t * 83) * amp);
  }

  // 阶段1/2：卡包（蓄力抖动 → 撕裂两半飞出）
  if (tn < 0.38) {
    const cy = CY - 4;
    if (tn < 0.22) {
      const p = seg(tn, 0, 0.22);
      const amp = Math.max(1, m.shake - 0);
      const jx = (Math.floor(t * 30) % 2 === 0 ? 1 : -1) * amp * p;
      const jy = (Math.floor(t * 23) % 2 === 0 ? 1 : -1) * Math.min(1, Math.floor(p * 3));
      drawPack(ui, CX + jx, cy + jy, { glow: p });
      // 蓄力光环
      ringCircle(ui, CX, cy, 62 + Math.round(8 * p), 1, mark, 0.25 + 0.35 * p);
      drawAmbientSparks(ui, CX, cy, 4 + m.lv * 2, [mark, WHITE], t * 4, 0.4 + 0.4 * p, 120, 140);
    } else {
      const p = seg(tn, 0.22, 0.38);
      const off = Math.round(easeOut(p) * (22 + m.lv * 8));
      const fade = 1 - easeIn(p) * 0.85;
      ui.clip(0, 0, CX, H); drawPack(ui, CX - off, cy, { alpha: fade, glow: 1 }); ui.unclip();
      ui.clip(CX, 0, W - CX, H); drawPack(ui, CX + off, cy, { alpha: fade, glow: 1 }); ui.unclip();
      // 撕裂光核
      const core = 4 + Math.round(easeOut(p) * (5 + m.lv * 2));
      circleRows(ui, CX, cy, core + 4, mark, 0.5);
      circleRows(ui, CX, cy, core, WHITE, 0.95);
      // 锯齿裂口
      const gx = Math.round(8 + 28 * p);
      for (let x = -gx; x <= gx; x += 4) {
        const zy = Math.round(Math.sin(x * 0.7) * 3);
        ui.rect(CX + x, cy - 62 + zy, 2, 3, WHITE, 1 - p * 0.5);
      }
    }
  }

  // 阶段3+：光柱（在卡后）
  const beamP = seg(tn, 0.38, 0.52);
  const beamOut = 1 - 0.45 * seg(tn, 0.8, 0.98);
  if (beamP > 0) {
    const bw = Math.round((10 + m.lv * 6) * easeOut(beamP));
    const beamA = beamOut * (0.55 + 0.25 * Math.sin(t * 9));
    for (let k = 0; k < 3; k++) {
      const w2 = Math.max(2, Math.round(bw * (1 - k * 0.28)));
      ui.rect(CX - w2, 34 + k * 6, w2 * 2, 480 - k * 12, k === 2 ? WHITE : (k === 1 ? mark : gemCol), k === 2 ? 0.32 * beamA + 0.12 : 0.22 * beamA + 0.06);
    }
    // 光柱横向亮线
    for (let i = 0; i < 6; i++) {
      const ly = 60 + ((i * 73 + t * 90) % 440);
      ui.rect(CX - bw, Math.round(ly), bw * 2, 1, WHITE, 0.35 * beamA);
    }
  }

  // 星芒（爆闪开始后出现，位于卡后；SSR/UR 缓慢旋转）
  const rayP = seg(tn, 0.4, 0.68);
  if (rayP > 0) {
    const rotSpd = m.lv >= 3 ? (rar === 'UR' ? 1.4 : 0.9) : 0.15;
    const rot = t * rotSpd + (rar === 'UR' ? Math.sin(t * 2.2) * 0.1 : 0);
    const r1 = Math.round((190 + m.lv * 40) * easeOut(rayP) + Math.sin(t * 5) * (m.lv >= 3 ? 4 : 1));
    const r0 = Math.round(30 + m.lv * 6);
    drawRays(ui, CX, CY + shx * 0.3, m.rays, r0, r1, rot, rayCols, 0.72 + 0.2 * Math.sin(t * 7));
  }

  // 冲击环（数量 = rings）
  const ringP = seg(tn, 0.39, 0.7);
  if (ringP > 0 && ringP < 1) {
    for (let k = 0; k < m.rings; k++) {
      const p2 = clamp01(ringP * (1 + k * 0.25) - k * 0.18);
      if (p2 <= 0 || p2 >= 1) continue;
      const R = Math.round(18 + easeOut(p2) * (70 + m.lv * 16 + k * 18));
      ringCircle(ui, CX, CY, R, Math.max(1, 3 - k), k % 2 ? WHITE : (rar === 'UR' ? RAINBOW[k % RAINBOW.length] : gemCol), (1 - p2) * 0.85);
    }
  }

  // 卡面（升卡 + 光扫显现）
  if (tn >= 0.42) {
    const riseP = seg(tn, 0.42, 0.76);
    const yOff = Math.round((1 - easeOut(riseP)) * 26);
    const cardTh = th;
    if (riseP < 1) {
      const visH = Math.max(2, Math.round(BH * easeOut(riseP)));
      const y0 = CARD_Y + ((BH - visH) >> 1);
      CARD_OFF.x = 0; CARD_OFF.y = yOff;
      ui.clip(CARD_X, y0, BW, visH);
      drawCard(ui, c, cardTh);
      ui.unclip();
      CARD_OFF.y = 0;
      // 扫光边（可见窗口上下缘 + 左右细线）
      ui.rect(CARD_X, y0, BW, 2, WHITE, 0.9);
      ui.rect(CARD_X, y0 + visH - 2, BW, 2, WHITE, 0.9);
      ui.rect(CARD_X, y0, 1, visH, WHITE, 0.5);
      ui.rect(CARD_X + BW - 1, y0, 1, visH, WHITE, 0.5);
      // 卡后光晕
      star4(ui, CX, CY + yOff, 8, WHITE, 0.8, null);
    } else {
      CARD_OFF.x = 0; CARD_OFF.y = 0;
      drawCard(ui, c, cardTh);
    }
  }
  // 落地小回弹（微弱）
  // 火花 burst
  const spP = seg(tn, 0.38, 0.78);
  drawBurstSparks(ui, CX, CY, spP, m.sparks, rar === 'UR' ? RAINBOW.concat([WHITE]) : [gemCol, WHITE, mark], 1, 1 + m.lv * 0.12);
  // 停留环境粒子
  if (P > 0.75) {
    const a = seg(P, 0.75, 0.95);
    drawAmbientSparks(ui, CX, CY, Math.round(m.sparks * 0.45), rar === 'UR' ? RAINBOW : [gemCol, WHITE, mark], hold * 1.3 + t, 0.55 * a, 150, 200);
  }
  // 全屏闪白（R 仅局部环闪，不铺满屏）
  const flP = seg(tn, 0.37, 0.56);
  if (flP > 0 && flP < 1) {
    const peak = m.flash * (1 - flP) * (1 - flP);
    if (m.lv >= 2) ui.rect(0, 0, W, H, WHITE, peak * 0.62);
    else ringCircle(ui, CX, CY, Math.round(20 + flP * 90), 4, WHITE, (1 - flP) * 0.8);
  }
  // SSR / UR 二次闪（双击闪）
  if (m.lv >= 3) {
    const f2 = seg(tn, 0.52, 0.6);
    if (f2 > 0 && f2 < 1) ui.rect(0, 0, W, H, rar === 'UR' ? 0xfff0fa : 0xfff8dc, (1 - f2) * m.flash * 0.36);
  }
  // UR 彩纸雨
  if (m.confetti > 0) {
    const cp = seg(P, 0.62, 1);
    drawConfetti(ui, hold, STATE.phase === 'done' ? Math.min(1, 0.62 + seg(hold, 0, 0.5) * 0.38) : cp, m.confetti);
  }
}

// 画卡临时偏移（供升卡用；drawCard 以固定 CARD_X/CARD_Y 绘制）
const CARD_OFF = { x: 0, y: 0 };

// ============================ 方案 B：星环翻牌 ============================
// 阶段：内吸 0..0.22 / 展开卡背+光环 0.22..0.46 / 横向翻牌 0.46..0.60 / 落定 0.60..0.82 / 停留
function drawEffectB(ui, th, c, ec) {
  const m = meta(), d = dur();
  const t = STATE.phase === 'idle' ? 0 : STATE.t;
  const tn = t / d;
  const P = STATE.phase === 'done' ? 1 : tn;
  const hold = STATE.phase === 'done' ? STATE.hold : Math.max(0, t - d * 0.82);
  const rar = STATE.rar;
  const mark = th.mark, plate = th.plateStud, gemCol = RARITY[rar];
  const rayCols = rar === 'UR' ? RAINBOW : [WHITE, mark, plate, mark];

  const shakeT = seg(tn, 0.22, 0.36);
  let shx = 0, shy = 0;
  if (shakeT > 0 && shakeT < 1 && m.shake > 0) {
    const amp = m.shake * (1 - shakeT) * 0.8;
    shx = Math.round(Math.sin(t * 95) * amp);
    shy = Math.round(Math.cos(t * 83) * amp);
  }

  // 阶段1：卡包内吸（中心收缩裁切 + 汇聚粒子 + 收缩环）
  if (tn < 0.22) {
    const p = seg(tn, 0, 0.22);
    const rw = Math.max(2, Math.round(64 * (1 - easeIn(p)))), rh = Math.max(2, Math.round(82 * (1 - easeIn(p))));
    ui.clip(CX - rw, CY - 4 - rh, rw * 2, rh * 2);
    drawPack(ui, CX, CY - 4, { glow: p });
    ui.unclip();
    // 向心粒子
    for (let i = 0; i < 8 + m.lv * 4; i++) {
      const a = rnd(i + 3) * Math.PI * 2, r0 = 74 + rnd(i + 17) * 46;
      const rr0 = r0 * (1 - easeIn(p) * 0.85);
      const x = Math.round(CX + Math.cos(a) * rr0), y = Math.round(CY - 4 + Math.sin(a) * rr0 * 0.8);
      ui.rect(x, y, 2, 2, i % 2 ? mark : WHITE, 0.5 + 0.4 * p);
    }
    // 收缩环
    for (let k = 0; k < m.rings; k++) {
      const rr0 = Math.round(lerp(98 + k * 16, 10, easeOut(p)));
      ringCircle(ui, CX, CY - 4, rr0, 1, gemCol, 0.35 + 0.4 * p);
    }
    circleRows(ui, CX, CY - 4, 3 + Math.round(easeIn(p) * (4 + m.lv)), mark, 0.6);
    circleRows(ui, CX, CY - 4, 1 + Math.round(easeIn(p) * (2 + m.lv * 0.6)), WHITE, 0.95);
  }

  // 阶段2：光环展开 + 卡背展开
  const burstP = seg(tn, 0.2, 0.62);
  if (burstP > 0 && burstP < 1) {
    for (let k = 0; k < m.rings; k++) {
      const p2 = clamp01(burstP * (1 + k * 0.22) - k * 0.16);
      if (p2 <= 0 || p2 >= 1) continue;
      const R = Math.round(14 + easeOut(p2) * (78 + m.lv * 16 + k * 20));
      ringCircle(ui, CX, CY, R, Math.max(1, 3 - k), k % 2 ? WHITE : (rar === 'UR' ? RAINBOW[k % RAINBOW.length] : gemCol), (1 - p2) * 0.85);
    }
  }
  // 旋转星芒（卡后）
  const rayP = seg(tn, 0.22, 0.56);
  if (rayP > 0) {
    const rot = -t * (m.lv >= 3 ? 1.2 : 0.35) + Math.sin(t * 2) * 0.08;
    const r1 = Math.round((190 + m.lv * 40) * easeOut(rayP) + Math.sin(t * 5) * (m.lv >= 3 ? 4 : 1));
    const r0 = Math.round(34 + m.lv * 6);
    drawRays(ui, CX, CY, m.rays, r0, r1, rot, rayCols, 0.6 + 0.2 * Math.sin(t * 7));
  }
  // 轨道星点（数量 = orbit；围绕卡面中心旋转）
  if (m.orbit > 0 && tn >= 0.24) {
    const oa = seg(tn, 0.24, 0.5);
    for (let i = 0; i < m.orbit; i++) {
      const a = t * (1.6 + m.lv * 0.25) + (i / m.orbit) * Math.PI * 2;
      const rx = 148, ry = 176;
      const x = Math.round(CX + Math.cos(a) * rx), y = Math.round(CY + Math.sin(a) * ry * 0.72);
      const tw = 0.55 + 0.45 * Math.sin(t * 6 + i);
      ui.rect(x - 1, y - 1, 3, 3, RAINBOW[(i + Math.floor(t * 3)) % RAINBOW.length], (0.7 + 0.3 * tw) * oa);
      ui.rect(x, y, 2, 2, WHITE, 0.85 * oa);
    }
  }

  // 卡背展开 → 翻牌 → 卡面落定
  const unP = seg(tn, 0.22, 0.44);
  const flipP = seg(tn, 0.46, 0.60);
  const settleP = seg(tn, 0.60, 0.80);
  if (tn >= 0.22) {
    if (flipP <= 0) {
      // 卡背：横向由中心展开 + 轻微纵向展开
      const wv = Math.max(4, Math.round(BW * easeOut(unP)));
      const hv = Math.max(4, Math.round(BH * (0.25 + 0.75 * easeOutBack(unP))));
      const x0 = CARD_X + ((BW - wv) >> 1), y0 = CARD_Y + ((BH - hv) >> 1);
      ui.clip(x0, y0, wv, hv);
      drawCardBack(ui, th, rar);
      ui.unclip();
      ui.rect(x0, y0, 2, hv, WHITE, 0.8); ui.rect(x0 + wv - 2, y0, 2, hv, WHITE, 0.8);
      ui.rect(x0, y0, wv, 2, WHITE, 0.8); ui.rect(x0, y0 + hv - 2, wv, 2, WHITE, 0.8);
    } else if (flipP < 1) {
      // 横向翻牌：前半背面压缩 → 后半正面展开
      if (flipP < 0.5) {
        const k = flipP / 0.5;
        const cw = Math.max(2, Math.round(BW * (1 - easeIn(k) * 0.96)));
        const x0 = CARD_X + ((BW - cw) >> 1);
        ui.clip(x0, CARD_Y, cw, BH);
        drawCardBack(ui, th, rar);
        ui.unclip();
        // 折缝高光
        ui.rect(x0 + cw - 3, CARD_Y, 3, BH, WHITE, 0.85 * k);
        ui.rect(x0, CARD_Y, 1, BH, WHITE, 0.45);
      } else {
        const k = (flipP - 0.5) / 0.5;
        const cw = Math.max(2, Math.round(BW * (0.04 + 0.96 * easeOut(k))));
        const x0 = CARD_X + ((BW - cw) >> 1);
        ui.clip(x0, CARD_Y, cw, BH);
        drawCard(ui, c, th);
        ui.unclip();
        ui.rect(x0, CARD_Y, 3, BH, WHITE, 0.85 * (1 - k));
        ui.rect(x0 + cw - 1, CARD_Y, 1, BH, WHITE, 0.45);
        // 翻牌瞬间亮芯
        if (k < 0.4) { const hh = Math.round(BH * (1 - k / 0.4)); star4(ui, CX, CY, 8, WHITE, (1 - k / 0.4) * 0.9, null); ui.rect(CX - 1, CY - hh / 2, 2, hh, WHITE, 0.5 * (1 - k / 0.4)); }
      }
    } else {
      // 卡面落定（轻微回弹位移）
      let dy = 0;
      if (settleP < 1) dy = -Math.round(Math.sin(settleP * Math.PI) * 4);
      if (dy !== 0) {
        ui.clip(CARD_X, CARD_Y + dy, BW, BH);
        CARD_OFF.y = dy;
        drawCard(ui, c, th);
        CARD_OFF.y = 0;
        ui.unclip();
      } else {
        drawCard(ui, c, th);
      }
    }
  }

  // 翻牌闪白
  const flP = seg(tn, 0.44, 0.62);
  if (flP > 0 && flP < 1) {
    const peak = m.flash * (1 - flP) * (1 - flP);
    if (m.lv >= 2) ui.rect(0, 0, W, H, WHITE, peak * 0.6);
    else ringCircle(ui, CX, CY, Math.round(24 + flP * 84), 4, WHITE, (1 - flP) * 0.75);
  }
  if (m.lv >= 3) {
    const f2 = seg(tn, 0.58, 0.66);
    if (f2 > 0 && f2 < 1) ui.rect(0, 0, W, H, rar === 'UR' ? 0xfff0fa : 0xfff8dc, (1 - f2) * m.flash * 0.34);
  }
  // 翻牌后火花（从卡中心向两侧）
  const spP = seg(tn, 0.44, 0.82);
  drawBurstSparks(ui, CX, CY, spP, m.sparks, rar === 'UR' ? RAINBOW.concat([WHITE]) : [gemCol, WHITE, mark], 1, 0.9 + m.lv * 0.1);
  if (P > 0.7) {
    const a = seg(P, 0.7, 0.92);
    drawAmbientSparks(ui, CX, CY, Math.round(m.sparks * 0.45), rar === 'UR' ? RAINBOW : [gemCol, WHITE, mark], hold * 1.3 + t, 0.55 * a, 150, 200);
  }
  if (m.confetti > 0) {
    const cp = seg(P, 0.58, 1);
    drawConfetti(ui, hold, STATE.phase === 'done' ? Math.min(1, 0.58 + seg(hold, 0, 0.5) * 0.42) : cp, m.confetti);
  }
}

// ============================ 交互控件（顶部方案切换 / 底部稀有度 / 重播） ============================
const LAYOUT = {
  fxBtns: [{ id: 'fxA', x: 22, y: 10, w: 150, h: 24 }, { id: 'fxB', x: 188, y: 10, w: 150, h: 24 }],
  rarBtns: [],
  replay: { id: 'replay', x: 126, y: 548, w: 108, h: 26 },
  pack: { id: 'pack', x: 118, y: 198, w: 124, h: 156 },
};
(() => {
  const widths = RARS.map((r) => tw(r) + 24);
  const gap = 8, total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let x = Math.floor((W - total) / 2);
  RARS.forEach((r, i) => { LAYOUT.rarBtns.push({ id: 'rar' + r, rar: r, x, y: 516, w: widths[i], h: 24 }); x += widths[i] + gap; });
})();

function uiPlate(ui, x, y, w, h, r, o) {
  rrect(ui, x - 1, y - 1, w + 2, h + 2, r + 1, o.out);
  rrect(ui, x + 1, y + 1, w - 2, h - 2, Math.max(1, r - 1), o.fill);
  if (o.top !== undefined) rrect(ui, x + 2, y + 2, w - 4, Math.min(5, h - 6), Math.max(1, r - 2), o.top);
  if (o.rim !== undefined) ui.rect(x + 4, y + 2, w - 8, 1, o.rim);
  if (o.shade !== undefined) rrect(ui, x + 2, y + h - 7, w - 4, 5, Math.max(1, r - 2), o.shade);
  if (o.lip !== undefined) ui.rect(x + 4, y + h - 2, w - 8, 1, o.lip);
}
function btnStyle(active, state, accent) {
  if (active) {
    const col = accent;
    const o = state === 'press'
      ? { out: 0x0c1c33, fill: mixc(col, BLACK, 0.18), top: col, rim: undefined, shade: mixc(col, BLACK, 0.3), lip: 0x0c1c33, text: WHITE, tOut: 0x0e1a2b, tSh: mixc(col, BLACK, 0.55) }
      : state === 'hover'
        ? { out: 0x0c1c33, fill: mixc(col, WHITE, 0.14), top: mixc(col, WHITE, 0.42), rim: WHITE, shade: mixc(col, BLACK, 0.2), lip: 0x0c1c33, text: WHITE, tOut: 0x0e1a2b, tSh: mixc(col, BLACK, 0.55) }
        : { out: 0x0c1c33, fill: col, top: mixc(col, WHITE, 0.42), rim: mixc(col, WHITE, 0.5), shade: mixc(col, BLACK, 0.22), lip: 0x0c1c33, text: WHITE, tOut: 0x0e1a2b, tSh: mixc(col, BLACK, 0.55) };
    return o;
  }
  const o = state === 'press'
    ? { out: 0x0c1c33, fill: 0x142f54, top: 0x1c416e, rim: undefined, shade: 0x0f2444, lip: 0x0c1c33, text: 0xcfe2f0, tOut: 0x0c1c33, tSh: undefined }
    : state === 'hover'
      ? { out: 0x0c1c33, fill: 0x214d7e, top: 0x3a6fa6, rim: 0x6fa3d0, shade: 0x183b62, lip: 0x0c1c33, text: 0xeef6fd, tOut: 0x0c1c33, tSh: 0x0c1c33 }
      : { out: 0x0c1c33, fill: 0x1c416e, top: 0x2f5f92, rim: undefined, shade: 0x153358, lip: 0x0c1c33, text: 0x9cc0dd, tOut: 0x0c1c33, tSh: 0x0c1c33 };
  return o;
}
function drawControl(ui, r, label, active, state, accent) {
  const S = btnStyle(active, state, accent);
  const dy = state === 'press' ? 1 : 0;
  if (state !== 'press') rrect(ui, r.x + 1, r.y + 3, r.w, r.h, 5, 0x061426, 0.55);
  uiPlate(ui, r.x, r.y + dy, r.w, r.h, 5, S);
  const ty = r.y + dy + ((r.h - 12) >> 1) - 1;
  txt(ui, label, r.x + (r.w >> 1), ty, S.tOut, { align: 'center' });
  if (active) txt(ui, label, r.x + (r.w >> 1), ty, S.text, { align: 'center', shadow: S.tSh });
  else txt(ui, label, r.x + (r.w >> 1), ty, S.text, { align: 'center' });
}

// ============================ 场景 ============================
const theme = createUiTheme({
  ink: 0x0c1c33, fill: PAGE[1], frame: 0x4a7ba8, frameLo: 0x2c5580, inner: 0x0c1c33, cell: 0x143558,
  text: WHITE, textHi: WHITE, textDim: 0x9cc0dd, textOff: 0x6a8fb0, accent: GOLD.light, font: F12, fontBold: F12, shadow: 0x061426,
});
const hits = createUiHits({ theme, unit: 1 });
for (const b of LAYOUT.fxBtns) hits.add(b.id, b.x, b.y, b.w, b.h);
for (const b of LAYOUT.rarBtns) hits.add(b.id, b.x, b.y, b.w, b.h);
hits.add(LAYOUT.replay.id, LAYOUT.replay.x, LAYOUT.replay.y, LAYOUT.replay.w, LAYOUT.replay.h);
hits.add(LAYOUT.pack.id, LAYOUT.pack.x, LAYOUT.pack.y, LAYOUT.pack.w, LAYOUT.pack.h);

function onHit(id) {
  if (EMBED) return;
  if (id === 'fxA' || id === 'fxB') { STATE.fx = id === 'fxA' ? 'A' : 'B'; toIdle(); }
  else if (id && id.startsWith('rar')) { STATE.rar = id.slice(3); toIdle(); }
  else if (id === 'replay') { if (STATE.phase === 'idle') startPlay(STATE.fx, STATE.rar, false); else replay(); }
  else if (id === 'pack') { if (STATE.phase === 'idle') startPlay(STATE.fx, STATE.rar, false); }
}
window.addEventListener('keydown', (e) => {
  if (EMBED) return;
  if (e.code === 'Space') { e.preventDefault(); if (STATE.phase === 'idle') startPlay(STATE.fx, STATE.rar, false); else replay(); }
  else if (e.key >= '1' && e.key <= '4') { STATE.rar = RARS[+e.key - 1]; toIdle(); }
  else if (e.key === 'a' || e.key === 'A') { STATE.fx = 'A'; toIdle(); }
  else if (e.key === 'b' || e.key === 'B') { STATE.fx = 'B'; toIdle(); }
});

function setPaused(v) { STATE.paused = !!v; }

const scene = (app) => ({
  update(dt) {
    const id = hits.update(app.input);
    if (id) onHit(id);
    if (STATE.frozen) return;
    STATE.idleT += dt;
    if (STATE.phase === 'play') {
      STATE.t += dt;
      if (STATE.t >= dur()) { STATE.t = dur(); STATE.phase = 'done'; STATE.hold = 0; }
    } else if (STATE.phase === 'done') {
      STATE.hold += dt;
    }
    if (EMBED && STATE.phase === 'done' && !donePosted && STATE.hold >= 0.5) {
      donePosted = true;
      try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'gacha-done' }, '*'); } catch (e) {}
    }
  },
  drawUi(ui, app) {
    const th = TC(STATE.rar);
    const bgT = STATE.phase === 'idle' ? STATE.idleT : STATE.t;
    drawBackdrop(ui, STATE.frozen ? 0 : bgT);

    if (STATE.phase === 'idle') {
      // 待机：卡包浮动 + 点击提示
      const bob = Math.round(Math.sin(STATE.idleT * 2.1) * 2);
      const cy = CY - 4 + bob;
      const r = RARITY[STATE.rar];
      const pulse = 0.55 + 0.25 * Math.sin(STATE.idleT * 2.8);
      ringCircle(ui, CX, CY + 2, 70 + Math.round(Math.sin(STATE.idleT * 2.1) * 2), 2, mixc(r, PAGE[1], 0.35), 0.45);
      ringCircle(ui, CX, CY + 2, 84, 1, mixc(r, PAGE[1], 0.55), 0.3 * pulse);
      // 台座光斑
      ellipse(ui, CX, cy + 76, 46, 9, 0x06182e, 0.5);
      drawPack(ui, CX, cy, { glow: 0 });
      // 待机闪星
      for (const [dx, dy, ph] of [[-46, -42, 0], [42, -36, 1.7], [48, 30, 3.1], [-42, 34, 4.2]]) {
        const twk = 0.35 + 0.65 * Math.abs(Math.sin(STATE.idleT * 2.4 + ph));
        star4(ui, CX + dx, cy + dy, 3, GOLD.light, twk, WHITE);
      }
      if (!EMBED) {
        const hx = '点击卡包拆开';
        txt(ui, hx, CX, 382, 0xf4f9fd, { align: 'center', outline: 0x0c1c33, shadow: 0x061426 });
        const blink = 0.55 + 0.45 * Math.sin(STATE.idleT * 4);
        txt(ui, '点选下方按钮切换方案与稀有度', CX, 400, 0x9cc0dd, { align: 'center', alpha: 0.9 });
        star4(ui, 118, 388, 2 + Math.round(blink * 1), GOLD.light, 0.8);
        star4(ui, 242, 388, 3 - Math.round(blink * 1), GOLD.light, 0.8);
      }
    } else {
      const c = card();
      if (STATE.fx === 'A') drawEffectA(ui, th, c, null);
      else drawEffectB(ui, th, c, null);
      // 结果文字（落定后淡入）
      const cDone = STATE.phase === 'done' ? 1 : seg(STATE.t / dur(), 0.86, 0.98);
      if (cDone > 0) {
        const msg = '获得 ' + c.rar + ' · ' + c.name;
        const col = RARITY[c.rar];
        const mw = tw(msg);
        const left = CX - ((mw + 48) >> 1);
        // 稀有度等级菱形（lv 个亮起），与结果文字同一行
        for (let i = 0; i < 4; i++) {
          const on = i < meta().lv;
          const sx = left + 4 + i * 11, sy = 494;
          cdia(ui, sx, sy, 2, 2, 0x0c1c33, cDone);
          cdia(ui, sx, sy, 1, 2, on ? mixc(col, WHITE, 0.35) : 0x2a4d78, cDone);
          if (on) ui.rect(sx - 1, sy - 1, 1, 1, WHITE, cDone);
        }
        txt(ui, msg, left + 48, 489, mixc(col, WHITE, 0.55), { outline: 0x0c1c33, shadow: 0x061426, alpha: cDone });
      }
    }

    if (!EMBED) {
      // 顶部方案切换
      for (const b of LAYOUT.fxBtns) {
        const fx = b.id === 'fxA' ? 'A' : 'B';
        drawControl(ui, b, FXS.find((f) => f.id === fx).label, STATE.fx === fx, hits.state(b.id), RARITY[STATE.rar]);
      }
      // 底部稀有度切换
      for (const b of LAYOUT.rarBtns) {
        drawControl(ui, b, b.rar, STATE.rar === b.rar, hits.state(b.id), RARITY[b.rar]);
      }
      // 重播
      drawControl(ui, LAYOUT.replay, '重新开包', false, hits.state('replay'), RARITY[STATE.rar]);
      // 强度说明 + 操作提示
      const m = meta();
      txt(ui, '动效强度 Lv.' + m.lv + ' · ' + m.desc, CX, 586, mixc(RARITY[STATE.rar], WHITE, 0.35), { align: 'center', outline: 0x0c1c33 });
      txt(ui, '空格重播 · 数字键 1-4 切换稀有度', CX, 604, 0x7fa6c6, { align: 'center' });
      drawPointer(ui, app.input.pointer, theme);
    }
  },
  inspect: () => ({ fx: STATE.fx, rar: STATE.rar, phase: STATE.phase, t: +STATE.t.toFixed(3), hold: +STATE.hold.toFixed(3), dur: +dur().toFixed(3), card: card().name, level: meta().lv }),
});

// ============================ 启动 ============================
const app = await createApp({
  canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')),
  width: W, height: H, seed: 7, uiUnit: 'frame', scenes: { main: scene }, initial: 'main', input: { preset: 'menu' },
});
window.__gachaRenderer = app.renderer;
if (EMBED) {
  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'gacha-play') {
      const idx = CARDS.findIndex((c) => c.fish === d.fish);
      if (idx >= 0) {
        const c = CARDS[idx];
        STATE.rar = c.rar;
        STATE.sel[c.rar] = byRar[c.rar].indexOf(c);
      } else if (d.rar && RAR_META[d.rar]) STATE.rar = d.rar;
      startPlay(d.fx === 'B' ? 'B' : 'A', STATE.rar, false);
    } else if (d.type === 'gacha-skip') {
      if (!donePosted) { donePosted = true; try { if (window.parent !== window) window.parent.postMessage({ type: 'gacha-done' }, '*'); } catch (err) {} }
    }
  });
  // 内嵌模式：动画播放中点击画面 = 跳过（直接通知父页揭晓）
  const skipNow = () => {
    if (STATE.phase === 'play' && !donePosted) {
      donePosted = true;
      try { if (window.parent !== window) window.parent.postMessage({ type: 'gacha-done' }, '*'); } catch (err) {}
    }
  };
  document.getElementById('view').addEventListener('pointerdown', skipNow);
}
window.__gacha = {
  play(fx = STATE.fx, rar = STATE.rar, next = false) { startPlay(fx, rar, next); },
  replay() { replay(); },
  set(fx = STATE.fx, rar = STATE.rar) { STATE.fx = fx; STATE.rar = rar; toIdle(); },
  seek(t) { seek(t); },
  idle() { toIdle(); },
  state() { return { fx: STATE.fx, rar: STATE.rar, phase: STATE.phase, t: STATE.t, hold: STATE.hold, dur: dur(), level: meta().lv, card: card().name, cardIndex: CARDS.indexOf(card()), fxDur: STATE.fx === 'A' ? RAR_META[STATE.rar].durA : RAR_META[STATE.rar].durB }; },
  cards: CARDS.map((c) => ({ rar: c.rar, name: c.name })),
};
app.start();
if (EMBED) {
  try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'gacha-ready' }, '*'); } catch (e) {}
}
