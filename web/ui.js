// @ts-check
// 界面层：抽卡 / 开卡 / 图鉴 / 详情。无表情符号，像素风，自然清新配色
import { FISH, FACTIONS, RARITY, TEMPER, LAYER } from './data.js';
import { createPackStage } from './packstage.js';
import { mountCardShine } from './cardshine.js';

/* ═══════════ 稀有度主题（主题色 = 闪面色，一处定义同时驱动 CSS 与 WebGL2 闪光） ═══════════ */
const THEME = {
  1: { shine: '#a6d8ff', bezel: '#3f7aa6', cbg: '#33596f', cbg2: '#4b7896', cbg3: '#274659',
       cink: '#eaf4fb', cink2: '#b8d2e4', cline: '#1a3648',
       tank: '#7f9aa8', tankWater: '#c2d6de', glow: '#a6d8ff', glowA: 0 },
  2: { shine: '#e9f2fa', bezel: '#c6d5e1', cbg: '#586b7a', cbg2: '#738798', cbg3: '#465764',
       cink: '#f4f9fd', cink2: '#ccd9e3', cline: '#2e3a44',
       tank: '#9aa7b2', tankWater: '#d4dde4', glow: '#e9f2fa', glowA: 0.45 },
  3: { shine: '#ffdc72', bezel: '#e5b94f', cbg: '#7d6420', cbg2: '#a1812b', cbg3: '#5f4c17',
       cink: '#fff6dc', cink2: '#eed49a', cline: '#463512',
       tank: '#b09a55', tankWater: '#e2d4a4', glow: '#ffdc72', glowA: 0.62 },
  4: { shine: '#c896ff', bezel: '#9d6ce0', cbg: '#563f8c', cbg2: '#6f52ad', cbg3: '#443074',
       cink: '#f3ecff', cink2: '#cbb8ea', cline: '#2e1f52',
       tank: '#8f82aa', tankWater: '#c9bfe0', glow: '#c896ff', glowA: 0.78, shine2: '#9fd8ff' },
};
// 卡面闪光用受限色板（PIXELCORE 最近色吸附，保证像素感）
const SHINE_PALETTE = [
  0xa6d8ff, 0xe9f2fa, 0xffffff, 0xffdc72, 0xfff0b0, 0xc896ff, 0x9d6ce0,
  0x7fe0ff, 0xaaffd0, 0xffc0e0,
];
// 当前卡的闪光句柄（单例渲染器，只需停动画）
let shinCurrent = null;
function stopShines() {
  if (shinCurrent) { try { shinCurrent.stop(); } catch (e) {} }
}

/* ═══════════ 存档 ═══════════ */
const SAVE_KEY = 'aquarium-blind-box:v1';
function load() {
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY)); if (o && o.v === 1) return o; } catch (e) {}
  return { v: 1, packs: 3, opened: 0, owned: {}, tank: {} };
}
const S = load();
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

/* ═══════════ 工具 ═══════════ */
const $ = (id) => document.getElementById(id);
let toastTimer = 0;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1500);
}

/* ═══════════ 像素图加载与缓存 ═══════════ */
const IMG = {};                       // id -> HTMLImageElement
const PIX = {};                       // id -> { w, h, rgba }（供 WebGL 场景与卡片 canvas 共用）
async function loadFishImages() {
  await Promise.all(FISH.map((f) => new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      IMG[f.id] = im; PIX[f.id] = { w: c.width, h: c.height, rgba: x.getImageData(0, 0, c.width, c.height).data };
      res();
    };
    im.onerror = () => res();
    im.src = `fish/${f.id}.png`;
  })));
}

/* ═══════════ 卡片立绘：像素图直接放大绘制（保持像素点一致） ═══════════ */
function paintFishCanvas(cv, f) {
  const p = PIX[f.id]; if (!p) return;
  cv.width = p.w; cv.height = p.h;
  cv.classList.toggle('tall', p.h > p.w * 1.15);        // 竖图按高度约束
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, cv.width, cv.height);
  // 直接绘制原始像素：不加深色描边，避免黑色硬轮廓
  const out = c.createImageData(p.w, p.h);
  out.data.set(p.rgba);
  c.putImageData(out, 0, 0);
}

/* ═══════════ 抽卡 ═══════════ */
let queue = [], qi = 0;
let stage = null;          // 抽卡 WebGL2 舞台
let opening = false;
function roll() {
  const total = FISH.reduce((a, f) => a + RARITY[f.rarity].w, 0);
  let r = Math.random() * total;
  for (const f of FISH) { r -= RARITY[f.rarity].w; if (r <= 0) return f; }
  return FISH[0];
}
async function openPack() {
  if (opening) return;
  if (S.packs <= 0) { toast('卡包已用完'); return; }
  opening = true;
  S.packs--; save(); refreshHud();
  $('packBtn').classList.add('busy');
  const f = roll();
  queue = [f]; qi = 0;
  // 把抽中的鱼喂给舞台：捞鱼阶段网兜里显示这条鱼
  const px = PIX[f.id];
  if (stage && px) { try { stage.setFish(px.rgba, px.w, px.h); } catch (e) {} }
  try {
    if (stage) { stage.start(); await stage.play(); }
    else await new Promise((r) => setTimeout(r, 900));
  } catch (e) { console.warn('[pack] 动画失败', e); }
  $('packBtn').classList.remove('busy');
  showView('reveal'); renderCard();
  opening = false;
}

/* ═══════════ 初始化抽卡舞台 ═══════════ */
// 图集精灵坐标（与 tools/gen_pack_assets.py 保持一致）。内联避免 file:// 下 fetch 被拦。
const TANK_ATLAS = (() => {
  const s = {};
  for (let i = 0; i < 24; i++) { const col = i % 6, row = Math.floor(i / 6); s['tank' + i] = [col * 160, row * 160, 160, 160]; }
  s.net = [0, 648, 140, 140];
  s.ripple = [150, 648, 128, 128];
  s.white = [300, 648, 8, 8];
  return s;
})();

async function initStage() {
  const cv = /** @type {HTMLCanvasElement|null} */ ($('packCanvas'));
  if (!cv) return;
  const W = 238, H = 238;
  try {
    stage = await createPackStage(cv, { sprites: TANK_ATLAS, W, H });
    fitPackCanvas(cv, W, H);
    addEventListener('resize', () => fitPackCanvas(cv, W, H));
    stage.start(); stage.idle();
  } catch (e) {
    console.warn('[pack] 舞台初始化失败：', e);
    cv.style.display = 'none';
  }
}
function fitPackCanvas(cv, W, H) {
  const box = cv.parentElement;
  if (!box) return;
  const r = box.getBoundingClientRect();
  if (r.width < 2) return;
  // 整数倍缩放：像素精灵在非整数倍下会出现棋盘状撕裂，必须取整。
  // 允许 2% 溢出（由容器 overflow:hidden 吸收），避免 floor 后尺寸骤降一档。
  const raw = Math.min(r.width / W, (r.height || 360) / H);
  const k = Math.max(1, Math.round(raw > 1.02 ? raw : raw));
  cv.style.width = (W * k) + 'px';
  cv.style.height = (H * k) + 'px';
}

/* ═══════════ 卡片：亚克力观鱼盒 ═══════════ */
/* 构建一张卡（可复用于抽卡结果与图鉴浮卡） */
function buildCard(f) {
  const R = RARITY[f.rarity], F = FACTIONS[f.faction];
  const el = document.createElement('div');
  el.className = 'card'; el.dataset.r = f.rarity;
  // 注入稀有度主题变量（主题色 = 闪面色，CSS 与 WebGL2 共用同一套色）
  const TH = THEME[f.rarity] || THEME[1];
  el.style.setProperty('--shine', TH.shine);
  el.style.setProperty('--shine2', TH.shine2 || TH.shine);
  el.style.setProperty('--bezel', TH.bezel);
  el.style.setProperty('--cbg', TH.cbg);
  el.style.setProperty('--cbg-2', TH.cbg2);
  el.style.setProperty('--cbg-3', TH.cbg3);
  el.style.setProperty('--cink', TH.cink);
  el.style.setProperty('--cink-2', TH.cink2);
  el.style.setProperty('--cline', TH.cline);
  el.style.setProperty('--tank-bg', TH.tank);
  el.style.setProperty('--tank-water', TH.tankWater);
  el.style.setProperty('--glow', TH.glow);
  el.style.setProperty('--glow-a', String(TH.glowA));
  const lenNum = f.size ? f.size.replace(/[^0-9.]/g, '') : '--';
  const origin = (f.origin || '--').replace(/[。.]$/, '');
  el.innerHTML = `
    <div class="card-inner">
      <canvas class="card-shine"></canvas>
      <!-- 模块化装饰层：角标 / 内框线 / 顶部冠带（按稀有度递进） -->
      <div class="orn tl"></div><div class="orn tr"></div>
      <div class="orn bl"></div><div class="orn br"></div>
      <div class="inner-rule"></div>
      <div class="crown"><i class="gem"></i><span class="wing l"></span><span class="wing r"></span></div>
      <!-- 亚克力观鱼盒 -->
      <div class="tankbox" data-r="${f.rarity}">
        <div class="tb-water"></div>
        <div class="tb-glass"></div>
        <div class="tb-lid"><i></i></div>
        <div class="tb-deco"></div>
        <canvas class="tb-fish"></canvas>
        <div class="tb-bubbles"><i></i><i></i><i></i><i></i></div>
        <div class="tb-scale"></div>
        <div class="tb-fac" style="color:${F.color}">${F.name}</div>
        <div class="tb-rar">${R.tag}</div>
      </div>
      <!-- 信息板（主题色随稀有度） -->
      <div class="plate-info">
        <div class="pi-orn"></div>
        <div class="pi-name"><span class="pi-nail l"></span><h3>${f.zh}</h3><span class="len num">${lenNum}<i>cm</i></span><span class="pi-nail r"></span></div>
        <div class="pi-latin">${f.latin}</div>
        <div class="pi-sep"></div>
        <div class="pi-facts">
          <div class="pf"><em>水温</em><b class="num">${f.temp || '--'}</b></div>
          <div class="pf"><em>寿命</em><b class="num">${f.life ? f.life + ' 年' : '--'}</b></div>
          <div class="pf"><em>原产地</em><b class="origin">${origin}</b></div>
        </div>
        <div class="pi-foot">
          <span class="tag" style="color:${F.color}"><i></i>${F.name}</span>
          <span class="tag">${LAYER[f.layer]}</span>
          <span class="tag r" data-r="${f.rarity}">${R.tag}</span>
        </div>
        <div class="pi-orn bottom"></div>
      </div>
    </div>`;
  // 鱼像素图载入观鱼盒
  const cv = el.querySelector('canvas.tb-fish');
  const p = PIX[f.id];
  if (p && cv) {
    cv.width = p.w; cv.height = p.h;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const out = c.createImageData(p.w, p.h); out.data.set(p.rgba);
    c.putImageData(out, 0, 0);
    // 鱼尺寸按盒宽整数倍放大。注意：此时 el 可能尚未插入文档，
    // clientWidth 为 0 会退化到 1 倍，因此暴露 __fitFish 供插入后重新适配。
    // FISH_SPEC v1：所有鱼统一 84×52 画布，卡面/图鉴固定 2× 显示 —— 像素点大小一致
    const FISH_SCALE = 2;
    const fitFish = () => {
      cv.style.width = (p.w * FISH_SCALE) + 'px';
      cv.style.height = (p.h * FISH_SCALE) + 'px';
    };
    el.__fitFish = fitFish;
    fitFish();
  }

  // ── WebGL2 卡面闪光（单例，复用同一 context）+ 悬停 3D 倾斜 ──
  // 静止只画一帧；仅在悬停/倾斜时进入连续渲染，避免空转与 context 泄漏。
  const inner = el.querySelector('.card-inner');
  if (inner) {
    const shine = mountCardShine(inner, {
      rarity: f.rarity, colorHex: TH.shine, color2Hex: TH.shine2 || TH.shine,
      palette: SHINE_PALETTE,
    });
    shinCurrent = shine;

    const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (canHover && shine) {
      let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
      const apply = () => {
        raf = 0;
        cx += (tx - cx) * 0.25; cy += (ty - cy) * 0.25;
        // 原则 6：禁止在代码里旋转/拉伸图片 —— 卡面不做任何几何变换，
        // 指针只驱动「闪面」的颜色/色相，不驱动形变
        shine.setTilt((cx / 10), (-cy / 10));
        if (Math.abs(cx - tx) > 0.05 || Math.abs(cy - ty) > 0.05) raf = requestAnimationFrame(apply);
      };
      el.addEventListener('pointermove', (e) => {
        shine.start();                       // 开始连续渲染
        const r = el.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        tx = Math.max(-10, Math.min(10, nx * 10));
        ty = Math.max(-10, Math.min(10, ny * 10));
        if (!raf) raf = requestAnimationFrame(apply);
      });
      el.addEventListener('pointerleave', () => {
        tx = 0; ty = 0;
        if (!raf) raf = requestAnimationFrame(apply);
        // 回正后停止连续渲染（保留最后一帧）
        setTimeout(() => shine.stop(), 420);
      });
    }
  }
  return el;
}

/* 抽卡结果：把当前卡渲染进结果槽 */
function renderCard() {
  const slot = $('cardSlot');
  slot.innerHTML = '';
  const card = buildCard(queue[qi]);
  slot.appendChild(card);
  if (card.__fitFish) requestAnimationFrame(card.__fitFish);
}

/* 图鉴浮卡：点选陈列的鱼 → 卡牌浮现并自主微旋转 */
function openFishCard(f) {
  const modal = $('cardModal');
  const stage = $('cmStage');
  if (!modal || !stage) { openSheet(f); return; }
  stage.innerHTML = '';
  const card = buildCard(f);
  card.classList.add('card-float');
  stage.appendChild(card);
  modal.dataset.r = f.rarity;
  modal.classList.add('on');
  modal.setAttribute('aria-hidden', 'false');
  // 布局生效后再适配鱼尺寸（否则 clientWidth 为 0）
  if (card.__fitFish) requestAnimationFrame(card.__fitFish);
  bindCardWobble(modal, card);
}
/* 浮卡悬停晃动：跟随指针做轻微 3D 转动，移出则回正（无自主旋转） */
let wobbleCleanup = null;
function bindCardWobble(modal, card) {
  if (wobbleCleanup) wobbleCleanup();
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const apply = () => {
    raf = 0;
    cx += (tx - cx) * 0.18;
    cy += (ty - cy) * 0.18;
    // 原则 6：不做几何变换。指针位置仅用于闪面倾斜参数（颜色变化，非形变）
    if (Math.abs(cx - tx) > 0.03 || Math.abs(cy - ty) > 0.03) raf = requestAnimationFrame(apply);
  };
  const onMove = (e) => {
    const r = card.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;   // -1..1
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    tx = Math.max(-6, Math.min(6, nx * 6));                // 轻微：最大 6°
    ty = Math.max(-5, Math.min(5, -ny * 5));
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(apply); };
  // 只在悬停卡牌本体时转动（绑遮罩会导致鼠标任意位置都转角）
  card.addEventListener('pointermove', onMove);
  card.addEventListener('pointerleave', onLeave);
  wobbleCleanup = () => {
    card.removeEventListener('pointermove', onMove);
    card.removeEventListener('pointerleave', onLeave);
    if (raf) cancelAnimationFrame(raf);
    wobbleCleanup = null;
    card.style.transform = '';
  };
}

function closeFishCard() {
  const modal = $('cardModal');
  if (!modal) return;
  modal.classList.remove('on');
  modal.setAttribute('aria-hidden', 'true');
  if (wobbleCleanup) wobbleCleanup();
  stopShines();
}


/* ═══════════ 详情 ═══════════ */
function openSheet(f) {
  const R = RARITY[f.rarity], F = FACTIONS[f.faction];
  $('sheetBox').innerHTML = `
    <div class="hd">
      <b>${f.zh}</b>
      <span class="tag" style="color:${F.color}"><i></i>${F.name}</span>
      <span class="tag r" data-r="${f.rarity}">${R.tag}</span>
    </div>
    <div class="lat">${f.latin}</div>
    <div class="row"><em>原产地</em><b>${f.origin || '--'}</b></div>
    <div class="row"><em>适宜水温</em><b class="num">${f.temp || '--'}</b></div>
    <div class="row"><em>寿命</em><b class="num">${f.life ? f.life + ' 年' : '--'}</b></div>
    <div class="row"><em>成体体长</em><b class="num">${f.size || '--'}</b></div>
    <div class="row"><em>阵营</em><b>${F.name} · ${F.desc}</b></div>
    <div class="row"><em>习性</em><b>${TEMPER[f.temper]} · 活动水层${LAYER[f.layer]}</b></div>
    <div class="src">
      资料来源：peekfish.com（中文品种名 / 拉丁学名 / 原产地 / 适宜水温 / 寿命 / 成体体长）<br>
      阵营、稀有度、性情与活动水层为本项目玩法设计，非生物学分类。<br>
      像素图由参考图经调色板量化转绘，仅供预览。
    </div>
    <button class="btn close" id="sheetClose">关闭</button>`;
  $('sheet').classList.add('on');
  $('sheetClose').onclick = () => $('sheet').classList.remove('on');
}

/* ═══════════ 图鉴 ═══════════ */
function renderDex() {
  const box = $('dex'); box.innerHTML = '';
  FISH.forEach((f) => {
    const own = S.owned[f.id] || 0, R = RARITY[f.rarity];
    const el = document.createElement('div');
    el.className = 'dx' + (own ? '' : ' lock'); el.dataset.r = f.rarity;
    // 每格 = 淡水鱼观察盒：水色分层 + 玻璃反光 + 底部刻度 + 稀有度标签
    el.innerHTML = `
      <div class="th">
        <div class="th-water"></div>
        <div class="th-glass"></div>
        <div class="th-scale"></div>
        <canvas></canvas>
        ${own ? '' : '<div class="th-unknown" aria-hidden="true">?</div>'}
        <span class="rr">${R.tag}</span>
      </div>
      <div class="nm">${own ? f.zh : '未获得'}</div>
      <div class="lt">${own ? f.latin : '--'}</div>`;
    el.onclick = () => (own ? openFishCard(f) : toast('尚未获得这条鱼'));
    box.appendChild(el);
    if (own) paintFishCanvas(el.querySelector('canvas'), f);
  });
}

/* ═══════════ 水族箱鱼种勾选条：只显示已抽到的鱼种卡片缩略图 ═══════════ */
let onTankChange = null;
function renderTankBar() {
  const bar = $('tankBar'); bar.innerHTML = '';
  const owned = FISH.filter((f) => (S.owned[f.id] || 0) > 0);
  if (!owned.length) {
    const hint = document.createElement('div');
    hint.className = 'bar-hint'; hint.textContent = '暂无已抽到的鱼种';
    bar.appendChild(hint);
    return;
  }
  owned.forEach((f) => {
    const on = S.tank[f.id] ? 1 : 0, R = RARITY[f.rarity], F = FACTIONS[f.faction];
    const b = document.createElement('button');
    b.className = 'fishchip' + (on ? ' on' : '');
    b.dataset.r = f.rarity;
    b.title = (on ? '从水族箱移除：' : '放入水族箱：') + f.zh;
    b.innerHTML = `
      <span class="thumb">
        <canvas></canvas>
        <i class="fac" style="background:${F.color}"></i>
        <i class="rb">${R.tag}</i>
        <i class="tick"></i>
      </span>
      <span class="nm">${f.zh.split('（')[0]}</span>`;
    b.onclick = () => {
      // 用实时值判断（不能用闭包里的 on，否则连续点击状态错乱）
      const cur = S.tank[f.id] ? 1 : 0;
      if (cur) delete S.tank[f.id];
      else S.tank[f.id] = 1;
      save();
      // 重建底栏（更新高亮/对勾），并通知场景重绘
      renderTankBar();
      if (onTankChange) onTankChange();
    };
    bar.appendChild(b);
    paintFishCanvas(b.querySelector('canvas'), f);
  });
  const c = document.createElement('span'); c.className = 'cnt num'; c.id = 'tankCnt';
  bar.appendChild(c);
  const n = FISH.filter((f) => S.tank[f.id]).length;
  c.textContent = n + ' 种在缸';
}

/* ═══════════ 水族箱画布：固定 320×480 像素画布（竖屏 3:2），贴合空间放大 ═══════════ */
// 逻辑画布固定（场景按此烘焙）。显示时取能填满可用空间的最大倍数，
// 用 image-rendering:pixelated 保证像素块锐利、无糊感；画面尽量饱满接近参考图。
const TANK_W = 320, TANK_H = 480;
function fitTankCanvas() {
  const box = $('tankBox'), cv = $('view');
  if (!box || !cv) return;
  const r = box.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  // 留极小内边距；贴合可用宽高的较大倍数（不再强制整数倍）
  const pad = 8;
  const k = Math.min((r.width - pad) / TANK_W, (r.height - pad) / TANK_H);
  const kk = Math.max(0.5, k);
  cv.style.width = Math.floor(TANK_W * kk) + 'px';
  cv.style.height = Math.floor(TANK_H * kk) + 'px';
}

/* ═══════════ 视图切换 ═══════════ */
let onView = null;
function showView(v) {
  document.querySelectorAll('.view').forEach((s) => s.classList.remove('on'));
  $('v-' + v).classList.add('on');
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  if (v !== 'reveal') stopShines();
  if (v === 'pack') {
    refreshHud();
    if (stage) { stage.idle(); stage.start(); setTimeout(() => fitPackCanvas($('packCanvas'), 238, 238), 30); }
  } else if (stage) {
    stage.stop();
  }
  if (v === 'dex') renderDex();
  if (v === 'tank') { renderTankBar(); fitTankCanvas(); setTimeout(fitTankCanvas, 60); }
  if (onView) onView(v);
}

function refreshHud() {
  $('packN').textContent = S.packs;
  $('lvN').textContent = 1 + Math.floor(S.opened / 3);
  $('dexN').textContent = Object.keys(S.owned).length + '/' + FISH.length;
  const sub = $('packBtnSub');
  if (sub) sub.textContent = S.packs > 0 ? ('剩余 ' + S.packs + ' 个卡包') : '卡包已用完';
  const btn = $('packBtn');
  if (btn) btn.classList.toggle('disabled', S.packs <= 0);
}

/* ═══════════ 启动 ═══════════ */
export async function initUI(hooks = {}) {
  onView = hooks.onView || null;
  onTankChange = hooks.onTankChange || null;

  await loadFishImages();
  await initStage();

  $('packBtn').addEventListener('click', openPack);

  $('btnNext').onclick = () => {
    const f = queue[qi];
    const isNew = !S.owned[f.id];
    S.owned[f.id] = (S.owned[f.id] || 0) + 1; S.opened++;
    if (S.tank[f.id] === undefined) S.tank[f.id] = 1;      // 抽到即入缸
    // 卡包补给：捕获新鱼返还 1 个；图鉴未满且卡包为 0 时保底 1 个（防永久死锁）
    if (isNew) S.packs += 1;
    if (S.packs <= 0 && FISH.some((x) => !S.owned[x.id])) S.packs = 1;
    save(); refreshHud(); showView('pack');
  };
  $('btnPeek').onclick = () => openSheet(queue[qi]);
  document.querySelectorAll('#nav button').forEach((b) => (b.onclick = () => showView(b.dataset.v)));
  $('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('sheet').classList.remove('on'); });
  // 图鉴浮卡：点背景或关闭按钮收起
  const cm = $('cardModal');
  if (cm) {
    cm.addEventListener('click', (e) => {
      if (e.target === cm || e.target.id === 'cmClose') closeFishCard();
    });
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFishCard(); });

  // 预览预置：首次打开即有内容可看
  if (S.opened === 0) {
    ['paracheirodon-innesi', 'hoplisoma-panda', 'betta-splendens', 'carassius-auratus'].forEach((id) => { S.owned[id] = 1; S.tank[id] = 1; });
    save();
  }
  refreshHud();
  addEventListener('resize', fitTankCanvas);
  return { PIX, S, showView, renderTankBar, fitTankCanvas };
}
