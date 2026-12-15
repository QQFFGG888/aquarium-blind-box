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
const QUOTA_MAX = 5;                 // 每轮可领取的卡包额度：5 个
const QUOTA_MS = 2 * 60 * 1000;      // 额度刷新周期：每 2 分钟可领取一次
function load() {
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY)); if (o && o.v === 1) return o; } catch (e) {}
  return { v: 1, packs: 3, opened: 0, owned: {}, tank: {} };
}
const S = load();
// 额度字段迁移（旧存档无 qLeft/qAt → 直接给满额 5，可立即领取）
if (typeof S.qLeft !== 'number' || S.qLeft < 0 || S.qLeft > QUOTA_MAX) S.qLeft = QUOTA_MAX;
if (typeof S.qAt !== 'number' || S.qAt < 0) S.qAt = 0;
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

/* ═══════════ 卡包额度：每 2 分钟可领取 5 个 · 领取后刷新，2 分钟后可再次领取 ═══════════ */
function fmtWait(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
/** 当前额度状态（到点自动刷新并落盘）：{ left, total, waitMs, ready } */
function quotaState(now) {
  now = now || Date.now();
  if (S.qLeft <= 0 && (!S.qAt || now >= S.qAt)) { S.qLeft = QUOTA_MAX; S.qAt = 0; save(); }
  const waitMs = S.qLeft > 0 ? 0 : Math.max(0, (S.qAt || now) - now);
  return { left: S.qLeft, total: QUOTA_MAX, waitMs, ready: S.qLeft > 0 };
}
let shownQuotaLeft = -1;
function pulseClass(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
/** 领取当前额度（一次领完剩余额度），随后进入 2:00 刷新冷却 */
function claimQuota() {
  const q = quotaState();
  if (!q.ready) { toast('卡包额度冷却中 · ' + fmtWait(q.waitMs) + ' 后可再次领取'); return; }
  const n = q.left;
  S.packs += n; S.qLeft = 0; S.qAt = Date.now() + QUOTA_MS;
  save();
  refreshHud();
  toast('领取成功 · 卡包 +' + n);
  pulseClass($('packBtn'), 'pulse');
}
/** 渲染额度条：5 格额度图标 + 文案（就绪/倒计时）+ 进度条 + 按钮 */
function renderQuota(announce) {
  const q = quotaState();
  if (announce && shownQuotaLeft === 0 && q.left > 0) {
    toast('卡包额度已刷新 · 可领取 ' + q.left + ' 个');
    pulseClass($('qBtn'), 'pop');
  }
  shownQuotaLeft = q.left;
  const pips = document.querySelectorAll('#qPips i');
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < q.left);
  const btn = $('qBtn'), sub = $('qSub'), prog = $('qProg'), fill = $('qProgFill'), txt = $('qBtnTxt');
  if (btn) { btn.disabled = !q.ready; btn.classList.toggle('ready', q.ready); btn.classList.toggle('cooling', !q.ready); }
  if (txt) txt.textContent = '领取 ×' + (q.ready ? q.left : QUOTA_MAX);
  if (q.ready) {
    if (sub) sub.textContent = '每 2 分钟可领取 ' + QUOTA_MAX + ' 个 · 领取后重新计时';
    if (prog) prog.classList.remove('on');
    if (fill) fill.style.width = '0%';
  } else {
    if (sub) sub.textContent = '冷却中 · ' + fmtWait(q.waitMs) + ' 后可再次领取';
    if (prog) prog.classList.add('on');
    if (fill) fill.style.width = Math.max(0, Math.min(100, (1 - q.waitMs / QUOTA_MS) * 100)).toFixed(1) + '%';
  }
  const quota = $('quota');
  if (quota) quota.classList.toggle('need', S.packs <= 0 && q.ready);
}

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
/* 爆裂开包动画：动态 iframe 加载 pixelcore 单文件 gacha-stage.html（内嵌模式），
   postMessage 传入抽中的鱼与稀有度，动画落定后回传 gacha-done；点击画面可跳过。 */
let gachaSeq = 0;
function playGachaAnim(f) {
  return new Promise((resolve) => {
    const wrap = $('gachaFx');
    if (!wrap) { resolve(); return; }
    wrap.innerHTML = '';
    const frame = document.createElement('iframe');
    frame.className = 'gacha-frame'; frame.title = '爆裂开包'; frame.setAttribute('aria-hidden', 'true');
    let done = false, timer = 0, readyTimer = 0;
    const finish = () => {
      if (done) return; done = true;
      clearTimeout(timer); clearTimeout(readyTimer);
      window.removeEventListener('message', onMsg);
      wrap.classList.remove('on'); wrap.innerHTML = '';
      resolve();
    };
    const sendPlay = () => {
      try { frame.contentWindow.postMessage({ type: 'gacha-play', fx: 'A', rar: RARITY[f.rarity].tag, fish: f.id }, '*'); }
      catch (e) { setTimeout(finish, 1200); }
    };
    const onMsg = (e) => {
      if (!frame.contentWindow || e.source !== frame.contentWindow || !e.data) return;
      if (e.data.type === 'gacha-ready') { clearTimeout(readyTimer); sendPlay(); }
      else if (e.data.type === 'gacha-done') finish();
    };
    frame.onerror = () => finish();
    window.addEventListener('message', onMsg);
    // 握手看门狗：内嵌动画页 4.27MB，旧浏览器不支持 importmap 或网络过慢时等不到 gacha-ready
    // → 直接进入揭晓页（少一段动画，但绝不卡在开包流程）
    readyTimer = setTimeout(finish, 6000);
    // 兜底超时：R 2.6s / SR 2.8s / SSR 3.1s / UR 3.5s（动画时长 + 落定 0.5s）
    const ms = { 1: 2600, 2: 2800, 3: 3100, 4: 3500 }[f.rarity] || 3200;
    // 兜底超时放足：软件渲染/低端机帧率低时动画会变慢，正常由 gacha-done 结束；点击画面可随时跳过
    timer = setTimeout(finish, ms + 9000);
    wrap.onclick = () => {
      try { frame.contentWindow.postMessage({ type: 'gacha-skip' }, '*'); } catch (e) {}
      setTimeout(finish, 40);
    };
    wrap.classList.add('on');
    wrap.appendChild(frame);
    frame.src = `gacha-stage.html?embed=1&k=${++gachaSeq}`;
  });
}

async function openPack() {
  if (opening) return;
  if (S.packs <= 0) {
    const q = quotaState();
    if (q.ready) toast('卡包用完了 · 点上方「领取 ×' + q.left + '」补充');
    else toast('卡包用完了 · ' + fmtWait(q.waitMs) + ' 后可领取额度');
    return;
  }
  opening = true;
  S.packs--; save(); refreshHud();
  $('packBtn').classList.add('busy');
  const f = roll();
  queue = [f]; qi = 0;
  // 方案 A「爆裂撕包」：全屏抽卡动画（按抽中鱼的稀有度决定动效强度），结束后切到卡面揭示
  try { await playGachaAnim(f); }
  catch (e) { console.warn('[pack] 动画失败', e); }
  $('packBtn').classList.remove('busy');
  showView('reveal'); renderCard();
  opening = false;
}

/* ═══════════ 初始化抽卡舞台（精灵堆叠旋转卡包 · 240×240 帧） ═══════════ */
const STAGE_W = 240, STAGE_H = 240;
async function initStage() {
  const cv = /** @type {HTMLCanvasElement|null} */ ($('packCanvas'));
  if (!cv) return;
  try {
    stage = await createPackStage(cv, { W: STAGE_W, H: STAGE_H });
    fitPackCanvas(cv, STAGE_W, STAGE_H);
    addEventListener('resize', () => fitPackCanvas(cv, STAGE_W, STAGE_H));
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
  // v15 卡面：docs/card-faces 导出的像素卡 PNG（300×412，按 2× 600×824 显示，像素块 2×2）
  const el = document.createElement('div');
  el.className = 'card card-v15'; el.dataset.r = f.rarity;
  const img = document.createElement('img');
  img.className = 'face';
  img.src = `assets/cards/${f.id}.png`;
  img.alt = f.zh;
  img.width = 300; img.height = 412;
  img.draggable = false;
  img.onerror = () => { console.warn('[card] 卡面图缺失', img.src); };
  el.appendChild(img);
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
    // v15 缩略卡（docs/card-faces 导出的 68×92 像素卡，按 2× 136×184 显示；未获得时压成暗剪影）
    el.innerHTML = `
      <div class="th15"><img src="assets/thumbs/${f.id}.png" alt="${f.zh}" width="68" height="92" draggable="false"></div>
      <div class="nm">${own ? f.zh : '未获得'}</div>
      <div class="lt">${own ? f.latin : '--'}</div>`;
    el.onclick = () => (own ? openFishCard(f) : toast('尚未获得这条鱼'));
    box.appendChild(el);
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
    if (stage) { stage.idle(); stage.start(); setTimeout(() => fitPackCanvas($('packCanvas'), STAGE_W, STAGE_H), 30); }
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
  if (sub) sub.textContent = S.packs > 0 ? ('剩余 ' + S.packs + ' 个卡包') : '卡包已用完 · 先领取额度';
  const btn = $('packBtn');
  if (btn) btn.classList.toggle('disabled', S.packs <= 0);
  renderQuota(true);
}

/* ═══════════ 启动 ═══════════ */
let quotaTimer = 0;
export async function initUI(hooks = {}) {
  onView = hooks.onView || null;
  onTankChange = hooks.onTankChange || null;

  await loadFishImages();
  await initStage();

  $('packBtn').addEventListener('click', openPack);
  const qBtn = $('qBtn');
  if (qBtn) qBtn.addEventListener('click', claimQuota);
  // 额度倒计时每 250ms 刷新一次（到点自动补满并提示；隐藏标签页不跑，回来按时间戳对齐）
  clearInterval(quotaTimer);
  quotaTimer = setInterval(() => { if (!document.hidden) renderQuota(true); }, 250);

  $('btnNext').onclick = () => {
    const f = queue[qi];
    const isNew = !S.owned[f.id];
    S.owned[f.id] = (S.owned[f.id] || 0) + 1; S.opened++;
    if (S.tank[f.id] === undefined) S.tank[f.id] = 1;      // 抽到即入缸
    // 卡包补给：抽到新鱼种返还 1 个卡包；卡包不足由「卡包额度」每 2 分钟领取 5 个（不再无限兜底）
    if (isNew) S.packs += 1;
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
  return { PIX, S, showView, renderTankBar, fitTankCanvas, quota: { state: quotaState, claim: claimQuota, render: renderQuota, MAX: QUOTA_MAX, MS: QUOTA_MS } };
}
