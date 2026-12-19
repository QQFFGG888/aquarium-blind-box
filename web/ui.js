// @ts-check
// 界面层：抽卡 / 开卡 / 图鉴 / 详情。无表情符号，像素风，自然清新配色
import { FISH, FACTIONS, RARITY, TEMPER, LAYER } from './data.js';
import { createPackStage } from './packstage.js';
import { mountCardShine } from './cardshine.js';
import { playPackSequence, preloadPackCards } from './packanim.js';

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

/* ═══════════ 存档（localStorage 单档：同一浏览器 + 同一入口自动恢复；不跨设备/账号同步） ═══════════ */
const SAVE_KEY = 'aquarium-blind-box:v1';
const QUOTA_MAX = 5;                 // 每轮可领取的卡包补给：5 个
const QUOTA_MS = 2 * 60 * 1000;      // 额度刷新周期：每 2 分钟可领取一次
/* ═══════════ 等级经验：稀有度 → 经验（R/SR/SSR/UR 拉开大幅差距）· 升级奖励一组卡包 ═══════════ */
const XP_BY_RARITY = { 1: 10, 2: 24, 3: 60, 4: 150 };
const LEVEL_PACK_REWARD = 2;         // 每次升级奖励一组卡包（2 个）
const xpNeed = (lv) => 20 + (lv - 1) * 10;   // 升到下一级所需经验：Lv1→2 需 20，之后每级 +10
// 存储探测：隐私模式 / 禁用站点数据 / 沙箱环境里 localStorage 不可用 → 降级为内存档（本次可玩，关闭即丢）
const STORAGE = (() => {
  try {
    const ls = window.localStorage;
    if (!ls) return null;
    const probe = '__aquarium_storage_probe__';
    ls.setItem(probe, '1'); ls.removeItem(probe);
    return ls;
  } catch (e) { return null; }
})();
let storageOk = !!STORAGE;
let storageWarned = false;
const DEFAULT_SAVE = () => ({ v: 1, packs: 3, opened: 0, owned: {}, tank: {}, qLeft: QUOTA_MAX, qAt: 0, lv: 1, xp: 0 });
const isPlainObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const numOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v)) return +v;
  return null;
};
const KNOWN_FISH = new Set(FISH.map((f) => f.id));
/** 存档规范化：只保留已知鱼种与合法数值（丢弃旧版本残留 id / 损坏字段），旧档缺失字段按原规则迁移 */
function normalizeSave(raw) {
  const o = isPlainObj(raw) ? raw : {};
  const out = DEFAULT_SAVE();
  const packs = numOf(o.packs); if (packs !== null) out.packs = Math.max(0, Math.floor(packs));
  const opened = numOf(o.opened); if (opened !== null) out.opened = Math.max(0, Math.floor(opened));
  if (isPlainObj(o.owned)) {
    for (const id of Object.keys(o.owned)) {
      const n = numOf(o.owned[id]);
      if (KNOWN_FISH.has(id) && n !== null && Math.floor(n) > 0) out.owned[id] = Math.floor(n);
    }
  }
  if (isPlainObj(o.tank)) {
    for (const id of Object.keys(o.tank)) {
      if (KNOWN_FISH.has(id) && out.owned[id] > 0 && o.tank[id]) out.tank[id] = 1;
    }
  }
  // 额度字段迁移（旧存档无 qLeft/qAt → 直接给满额 5，可立即领取）
  const qLeft = numOf(o.qLeft); if (qLeft !== null) out.qLeft = Math.max(0, Math.min(QUOTA_MAX, Math.floor(qLeft)));
  const qAt = numOf(o.qAt); if (qAt !== null && qAt >= 0) out.qAt = Math.floor(qAt);
  if (out.qLeft > 0) out.qAt = 0;
  // 等级/经验迁移（旧存档按旧规则 opened/3 估算等级，余数折算为当前级经验）
  const lv = numOf(o.lv); if (lv !== null && lv >= 1) out.lv = Math.floor(lv);
  else out.lv = 1 + Math.floor(out.opened / 3);
  const xp = numOf(o.xp); if (xp !== null && xp >= 0) out.xp = Math.floor(xp);
  else out.xp = Math.round(((out.opened % 3) / 3) * xpNeed(out.lv));
  return out;
}
/** 读取存档：v1 旧档规范化后回写；损坏/非 v1 数据不覆盖原值（按新档运行）；无存档返回零起点新档 */
function load() {
  let raw = null;
  try { raw = STORAGE ? STORAGE.getItem(SAVE_KEY) : null; } catch (e) { raw = null; }
  if (raw) {
    try {
      const o = JSON.parse(raw);
      if (o && o.v === 1) return { state: normalizeSave(o), writeBack: true };
    } catch (e) { /* 损坏 JSON：按新档运行，不覆盖原值 */ }
    return { state: DEFAULT_SAVE(), writeBack: false };
  }
  return { state: DEFAULT_SAVE(), writeBack: true };
}
const loadedSave = load();
const S = loadedSave.state;
function warnStorageOnce() {
  if (storageWarned) return;
  storageWarned = true;
  const el = $('toast'); if (!el) return;
  el.textContent = '当前环境无法保存进度 · 关闭页面后本次游玩数据不会保留';
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}
let bootDone = false;
function save() {
  if (!STORAGE) { storageOk = false; if (bootDone) warnStorageOnce(); return false; }
  try { STORAGE.setItem(SAVE_KEY, JSON.stringify(S)); return true; }
  catch (e) { storageOk = false; if (bootDone) warnStorageOnce(); return false; }
}
/** 增加经验并结算升级奖励：经验溢出自动连升，每升 1 级奖励 LEVEL_PACK_REWARD 个卡包 */
function addXp(amount) {
  S.xp += amount;
  let levels = 0;
  while (S.xp >= xpNeed(S.lv)) { S.xp -= xpNeed(S.lv); S.lv += 1; levels += 1; }
  const packs = levels * LEVEL_PACK_REWARD;
  S.packs += packs;
  return { xp: amount, levels, packs, lv: S.lv };
}

/* ═══════════ 卡包补给：每 2 分钟可领取 5 个 · 领取后刷新，2 分钟后可再次领取 ═══════════ */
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
let shownPacks = -1, packFxTimer = 0;
function pulseClass(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
/** 顶栏卡包数增加反馈：信息盒金框闪光 + 数值弹跳 + 右侧「+N」上浮（0.95s 后清理） */
function packGainFx(n) {
  const sp = $('sPack'), pn = $('packN');
  if (!sp || !pn) return;
  pn.dataset.delta = '+' + n;
  sp.classList.remove('pkup'); void sp.offsetWidth; sp.classList.add('pkup');
  clearTimeout(packFxTimer);
  packFxTimer = setTimeout(() => { const s = $('sPack'); if (s) s.classList.remove('pkup'); const p = $('packN'); if (p) delete p.dataset.delta; }, 950);
}
/** 领取当前额度（一次领完剩余额度），随后进入 2:00 刷新冷却 */
function claimQuota() {
  const q = quotaState();
  if (!q.ready) { toast('卡包补给冷却中 · ' + fmtWait(q.waitMs) + ' 后可再次领取'); return; }
  const n = q.left;
  S.packs += n; S.qLeft = 0; S.qAt = Date.now() + QUOTA_MS;
  save();
  refreshHud();
  pulseClass($('packBtn'), 'pulse');
}
/** 渲染额度条：5 格额度图标 + 文案（就绪/倒计时）+ 进度条 + 按钮 */
function renderQuota(announce) {
  const q = quotaState();
  if (announce && shownQuotaLeft === 0 && q.left > 0) {
    toast('卡包补给已刷新 · 可领取 ' + q.left + ' 个');
    pulseClass($('qBtn'), 'pop');
  }
  shownQuotaLeft = q.left;
  const pips = document.querySelectorAll('#qPips i');
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < q.left);
  const btn = $('qBtn'), sub = $('qSub'), prog = $('qProg'), fill = $('qProgFill'), txt = $('qBtnTxt');
  if (btn) { btn.disabled = !q.ready; btn.classList.toggle('ready', q.ready); btn.classList.toggle('cooling', !q.ready); }
  if (txt) txt.textContent = '领取 ×' + (q.ready ? q.left : QUOTA_MAX);
  if (q.ready) {
    if (sub) sub.textContent = '每2分钟刷新';
    if (prog) prog.classList.remove('on');
    if (fill) fill.style.width = '0%';
  } else {
    if (sub) sub.textContent = '冷却中 · ' + fmtWait(q.waitMs) + ' 后可领';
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
const IMG = {};                       // id -> HTMLImageElement（水族箱鱼精灵 fish/<id>.png）
const PIX = {};                       // id -> { w, h, rgba }（供 WebGL 场景与卡片 canvas 共用）
const BAR_PIX = {};                   // id -> { w, h, rgba }（底栏鱼种选择条专用：卡牌同款鱼图 assets/barfish/<id>.png，原生像素 1:1 不缩放）
const BAR_W = 84, BAR_H = 52;         // 底栏缩略画布尺寸（与水族箱同网格；鱼图按原始像素居中，不缩放）
function readPix(im) {
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  return { w: c.width, h: c.height, rgba: x.getImageData(0, 0, c.width, c.height).data };
}
async function loadFishImages() {
  // 限定并发 6、单图 5s 超时（失败重试一次）、整体最多等 6.5s：避免个别图片请求无响应时卡死加载界面
  const jobs = [];
  for (const f of FISH) {
    jobs.push({ f, src: `fish/${f.id}.png`, kind: 'img' }, { f, src: `assets/barfish/${f.id}.png`, kind: 'bar' });
  }
  const loadJob = (job) => new Promise((resolve) => {
    let attempt = 0;
    const tryOnce = () => {
      const im = new Image();
      let settled = false;
      const finish = (ok) => { if (settled) return; settled = true; clearTimeout(tid); if (ok) resolve(true); else if (++attempt < 2) setTimeout(tryOnce, 120); else resolve(false); };
      const tid = setTimeout(() => finish(false), 5000);
      im.onload = () => {
        try {
          const pix = readPix(im);
          if (job.kind === 'img') { IMG[job.f.id] = im; PIX[job.f.id] = pix; }
          else BAR_PIX[job.f.id] = pix;
          finish(true);
        } catch (e) { finish(false); }
      };
      im.onerror = () => finish(false);
      im.src = attempt ? `${job.src}?retry=${Date.now()}` : job.src;
    };
    tryOnce();
  });
  let next = 0;
  const worker = async () => { while (next < jobs.length) await loadJob(jobs[next++]); };
  const workers = Array.from({ length: Math.min(6, jobs.length) }, worker);
  // 整体截止：超时后不再阻塞开场，后台 worker 继续补齐缓存
  await Promise.race([Promise.all(workers).catch(() => {}), new Promise((r) => setTimeout(r, 6500))]);
}

/* ═══════════ 底栏鱼缩略：与卡牌同款鱼图按原生像素 1:1 居中绘制（不做缩放，与图鉴卡里的鱼一致） ═══════════ */
function paintFishCanvas(cv, f) {
  const p = BAR_PIX[f.id] || PIX[f.id]; if (!p) return;
  cv.width = BAR_W; cv.height = BAR_H;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, BAR_W, BAR_H);
  // 原始像素 1:1 落在整数像素位置（不缩放、不重采样、不加深色描边）
  const dx = Math.floor((BAR_W - p.w) / 2), dy = Math.floor((BAR_H - p.h) / 2);
  const out = new ImageData(new Uint8ClampedArray(p.rgba), p.w, p.h);
  c.putImageData(out, dx, dy);
}

/* ═══════════ 抽卡 ═══════════ */
let queue = [], qi = 0;
let stage = null;          // 抽卡 WebGL2 舞台
let opening = false;
let lastGain = null;       // 最近一次开包的经验/升级结算结果（揭示页反馈标签用；经验条增长动画在揭示时播放）
function roll() {
  const total = FISH.reduce((a, f) => a + RARITY[f.rarity].w, 0);
  let r = Math.random() * total;
  for (const f of FISH) { r -= RARITY[f.rarity].w; if (r <= 0) return f; }
  return FISH[0];
}
let gachaSeq = null;       // 当前开包动画句柄（落定后进入背景待机，直到收好卡片/切走才 stop）
let openToken = 0;         // 开包流程令牌：用户在动画中途切走则作废本次结算流程

/* 彻底停止开包动画层（落定待机 → 点「收好卡片」或切换到其它视图时调用） */
function stopGachaFx() {
  const wrap = $('gachaFx');
  if (gachaSeq && typeof gachaSeq.stop === 'function') {
    try { gachaSeq.stop(); } catch (e) { /* ignore */ }
  }
  gachaSeq = null;
  if (wrap) { wrap.classList.remove('on', 'ambient'); wrap.innerHTML = ''; }
  const rv = $('v-reveal');
  if (rv) rv.classList.remove('fx-bg');
  const stEl = $('stage');
  if (stEl) stEl.classList.remove('playing');   // 揭下待机画布遮罩，恢复 idk 待机鱼缸场景
}

/* 整数像素布局：逻辑画布固定 360×640（9:16 比例不变；四周空余由 #backdrop 暗色水族箱背景填充）。
   这里计算画布内随内容变化的整数坐标：揭示卡顶边 --cardTop（卡面+按钮在顶栏下方整体垂直居中）、
   卡包舞台 #packWrap 在舞台内的整数 margin-top（垂直居中）。 */
let scalerH = 640;
const NAV_H = 46;                      // 底部导航栏高度
const REVEAL_H = 412 + 4 + 46 + 4 + 18; // 卡面 + 间距 + 按钮 + 间距 + 经验反馈条 = 484
function revealCardTop(H) {
  // 揭示页内容在「顶栏 70」与「底部导航栏」之间整数居中；至少留 26 给「获得新鱼」标签（24px + 2）
  return 70 + Math.max(26, Math.floor((H - NAV_H - 70 - REVEAL_H) / 2));
}
function computeLayout() {
  const sc = $('scaler'); if (!sc) return;
  const H = sc.clientHeight || 640;      // 未变换的逻辑高度
  scalerH = H;
  const cardTop = revealCardTop(H);
  sc.style.setProperty('--cardTop', cardTop + 'px');
  // 抽卡舞台：240×240 卡包在舞台内整数居中
  const stageEl = $('stage'), wrapEl = $('packWrap');
  if (stageEl && wrapEl) {
    const sh = stageEl.clientHeight;
    if (sh > 0) wrapEl.style.marginTop = Math.max(0, Math.floor((sh - 240) / 2)) + 'px';
  }
  window.dispatchEvent(new CustomEvent('ui-layout', { detail: { H } }));
}
/* 开包动画所需的当前布局（逻辑像素）：H、卡包舞台顶边 packTop、揭示卡面顶边 cardTop */
function animLayout() {
  const sc = $('scaler'); const sr = sc ? sc.getBoundingClientRect() : null;
  const kScale = sr && sr.width ? sr.width / 360 : 1;
  const wrapEl = $('packWrap') || $('packCanvas');
  let packTop = 172;
  if (wrapEl && sr) {
    const r = wrapEl.getBoundingClientRect();
    if (r.height > 0) packTop = Math.round((r.top - sr.top) / kScale);
  }
  const H = scalerH;
  return { H, packTop, cardTop: revealCardTop(H) };
}

/* 开包动画：concept A 玻璃鱼缸捞网捕捞（4 阶段：静水待机 0.0s / 入水搅动 0.9s / 捞起鱼影 1.8s / 弹出卡牌 2.8s，3.06s 落定即交棒）
   抽中的鱼按稀有度驱动卡面环绕光效与弹出强度；点击画面可跳过。
   待机鱼缸画布在动画期间隐藏（由动画画布绘制同一套 tankscene 场景，无缝衔接），落定同一帧切到揭示页：
   卡面 +（仅新车时）「获得新鱼」+「收好卡片」按钮 + 经验标签同步出现；落定后背景与环绕光效继续在揭示页背后播放。 */
async function playGachaAnim(f, isNew = true) {
  const wrap = $('gachaFx');
  if (!wrap) return null;
  stopGachaFx();
  wrap.innerHTML = '';
  const stEl = $('stage');
  // 无缝交棒（第二十一轮）：先取待机画布最后一帧的姿态快照；动画画布在同一任务内按同一姿态同步绘制首帧，
  // 再通过 onFirstFrame 回调隐藏待机画布 → 无空帧、无姿态跳变（卡面图加载慢时也停在待机姿态，不会消失）
  const pose = stage && typeof stage.snapshot === 'function' ? stage.snapshot() : null;
  // 第二十轮：仅抽出此前未拥有的新鱼时才创建「获得新鱼」标签（重复鱼不显示任何新鱼提示）
  if (isNew) {
    const badge = document.createElement('div');
    badge.className = 'ga-badge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = '获得新鱼';
    wrap.appendChild(badge);
  }
  wrap.classList.add('on');
  try {
    const seq = await playPackSequence(wrap, f, animLayout(), {
      isNew, pose,
      onFirstFrame() {
        if (stEl) stEl.classList.add('playing');   // 动画首帧已就绪：同一任务内隐藏待机鱼缸画布（动画画布接管同一姿态）
        if (stage) stage.stop();
      },
    });
    gachaSeq = seq;
    await seq.promise;       // 落定即返回（进入背景待机）；背景动效继续播放
    return seq;
  } catch (e) {
    console.warn('[pack] 动画失败', e);
    stopGachaFx();
    if (stage) { stage.idle(); stage.start(); }
    return null;
  }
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
  const token = ++openToken;
  // 开包即结算：消耗卡包的同时立刻写入图鉴/等级/入缸与新鱼返包（中途离开揭示页也不会丢结算）
  const f = roll();
  const isNew = !S.owned[f.id];
  S.packs--;
  S.owned[f.id] = (S.owned[f.id] || 0) + 1; S.opened++;
  if (S.tank[f.id] === undefined) S.tank[f.id] = 1;      // 抽到即入缸
  if (isNew) S.packs += 1;                               // 抽到新鱼种返还 1 个卡包
  // 经验结算：稀有度越高经验越多（R10/SR24/SSR60/UR150）；每次升级奖励一组卡包（+2）
  const xpGain = XP_BY_RARITY[f.rarity] || XP_BY_RARITY[1];
  const xpRes = addXp(xpGain);
  lastGain = { rarity: f.rarity, xp: xpGain, levels: xpRes.levels, packs: xpRes.packs, lv: xpRes.lv };
  // 升级动效（经验条金光/流光/粒子/卡包数跳动）不在此处触发，而在揭示页经验条涨满瞬间由 startXpAnim → lvBurst 触发
  save(); refreshHud();
  $('packBtn').classList.add('busy');
  queue = [f]; qi = 0;
  // 捞网 → 搅动 → 出卡：像素开包动画（按抽中鱼的稀有度决定动画复杂度 / 动效强度 / 环绕光效）；
  // 动画在卡面落定帧（T.end = 2.82s）即返回，下面同步切到揭示页 → 卡面与「收好卡片」按钮同帧显示
  const seq = await playGachaAnim(f, isNew);
  if (token !== openToken) { finishXpAnim(true); return; }   // 动画途中已切走：不再抢回揭示页（经验条直接对齐结算值）
  $('packBtn').classList.remove('busy');
  const rv = $('v-reveal');
  if (rv) { rv.classList.toggle('fx-bg', !!seq); rv.classList.toggle('no-new', !isNew); } // 非新鱼时隐藏揭示页「获得新鱼」标签；背景动效继续在揭示页背后播放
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
  // 逻辑像素画布上固定 1:1（240×240 源像素 = 240 逻辑像素）：
  // 卡包精灵的每颗像素 = 1 逻辑像素 = 1080P 屏上的 3×3 设备像素方格，与 UI/卡面同颗粒。
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
}

/* ═══════════ 卡片：亚克力观鱼盒 ═══════════ */
/* 构建一张卡（可复用于抽卡结果与图鉴浮卡） */
function buildCard(f) {
  // v15 卡面：docs/card-faces 导出的像素卡 PNG（300×412，按 1:1 显示：1 texel = 1 逻辑像素 = 1080P 屏 3×3 方格）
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
  renderGain();
  startXpAnim();          // 经验条从旧值逐格涨到新值（跨级时涨满 → 升级金光/粒子 → 翻级继续）
}

/* 揭示页正向反馈：显示本次获得的经验（按稀有度），升级时追加「升级 Lv.N · 卡包 +X」奖励标签 */
function renderGain() {
  const gain = $('gain'); if (!gain) return;
  const gx = $('gainXp'), gl = $('gainLv');
  if (!lastGain) {
    gain.classList.add('empty');
    gainLvPending = false;
    if (gx) gx.textContent = '经验 +0';
    if (gl) { gl.textContent = ''; gl.classList.remove('on'); }
    return;
  }
  gain.classList.remove('empty');
  if (gx) gx.textContent = '经验 +' + lastGain.xp;
  if (gl) {
    if (lastGain.levels > 0) {
      gl.textContent = '升级 Lv.' + lastGain.lv + ' · 卡包 +' + lastGain.packs;
      gl.classList.remove('on');
      gainLvPending = true;   // 等经验条涨满触发升级动效的瞬间再弹出（与金光/粒子同步，见 showGainLv）
    } else {
      gl.textContent = ''; gl.classList.remove('on');
      gainLvPending = false;
    }
  }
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
    // v15 缩略卡（docs/card-faces 导出的 68×92 像素卡，按 1:1 显示：1 texel = 1 逻辑像素；未获得时压成暗剪影）
    // 卡片下方不再显示鱼类名称 / 拉丁名（仅裸卡 + 悬停提示）
    el.innerHTML = `<div class="th15"><img src="assets/thumbs/${f.id}.png" alt="${f.zh}" width="68" height="92" draggable="false"></div>`;
    el.title = own ? f.zh : '未获得';
    el.onclick = () => (own ? openFishCard(f) : toast('尚未获得这条鱼'));
    box.appendChild(el);
  });
  refreshScrollbars();
}

/* ═══════════ 像素风轻量滚动条（图鉴纵向 / 水族箱底栏横向）：轨道 + 滑块，支持拖拽 / 轨道点击 / 滚轮 ═══════════ */
const pixelScrolls = [];
function initPixelScroll(scroller, bar, axis) {
  if (!scroller || !bar) return null;
  const thumb = bar.querySelector('.pxsb-thumb');
  if (!thumb) return null;
  const vertical = axis === 'y';
  let trackLen = 0, thumbLen = 16, scrollMax = 0, curPos = 0;
  function update() {
    if (scrollMax <= 0) return;
    const off = vertical ? scroller.scrollTop : scroller.scrollLeft;
    const range = trackLen - thumbLen;
    curPos = range <= 0 ? 0 : Math.round((off / scrollMax) * range);
    thumb.style.transform = vertical ? ('translateY(' + curPos + 'px)') : ('translateX(' + curPos + 'px)');
  }
  function measure() {
    bar.classList.remove('off');   // 先恢复显示再量尺寸（否则被 .off 隐藏时 clientHeight 恒为 0）
    const viewLen = vertical ? bar.clientHeight : bar.clientWidth;
    const contentLen = vertical ? scroller.scrollHeight : scroller.scrollWidth;
    const clientLen = vertical ? scroller.clientHeight : scroller.clientWidth;
    scrollMax = Math.max(0, contentLen - clientLen);
    if (scrollMax <= 0 || viewLen <= 0) { bar.classList.add('off'); return; }
    trackLen = viewLen;
    thumbLen = Math.min(trackLen, Math.max(16, Math.round(trackLen * clientLen / contentLen)));
    if (vertical) thumb.style.height = thumbLen + 'px'; else thumb.style.width = thumbLen + 'px';
    update();
  }
  function setFromThumbPos(pos) {
    if (scrollMax <= 0) return;
    const range = trackLen - thumbLen;
    const ratio = range <= 0 ? 0 : Math.max(0, Math.min(1, pos / range));
    if (vertical) scroller.scrollTop = Math.round(ratio * scrollMax);
    else scroller.scrollLeft = Math.round(ratio * scrollMax);
    update();
  }
  let dragging = false, startPtr = 0, startThumb = 0;
  const logicalPos = (e) => {
    const r = bar.getBoundingClientRect();
    const scale = r.width && bar.offsetWidth ? r.width / bar.offsetWidth : 1;  // 视口缩放（#scaler 的 transform scale）
    return (vertical ? e.clientY - r.top : e.clientX - r.left) / (scale || 1);
  };
  bar.addEventListener('pointerdown', (e) => {
    if (scrollMax <= 0) return;
    e.preventDefault();
    const pos = logicalPos(e);
    if (e.target === thumb) {
      dragging = true; startPtr = pos; startThumb = curPos;
    } else {
      setFromThumbPos(pos - thumbLen / 2);
    }
    try { bar.setPointerCapture(e.pointerId); } catch (err) {}
  });
  bar.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    setFromThumbPos(startThumb + (logicalPos(e) - startPtr));
  });
  const endDrag = () => { dragging = false; };
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', endDrag);
  bar.addEventListener('wheel', (e) => {
    if (scrollMax <= 0) return;
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (!d) return;
    if (vertical) scroller.scrollTop += d; else scroller.scrollLeft += d;
    e.preventDefault();
  }, { passive: false });
  scroller.addEventListener('scroll', update, { passive: true });
  window.addEventListener('ui-layout', measure);
  window.addEventListener('resize', measure);
  const api = { measure, update, bar, thumb };
  pixelScrolls.push(api);
  return api;
}
let scrollRaf = 0;
function refreshScrollbars() {
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0;
    for (const sb of pixelScrolls) { try { sb.measure(); } catch (e) {} }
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
    const on = S.tank[f.id] ? 1 : 0, R = RARITY[f.rarity];
    const b = document.createElement('button');
    b.className = 'fishchip' + (on ? ' on' : '');
    b.dataset.r = f.rarity;
    b.title = (on ? '从水族箱移除：' : '放入水族箱：') + f.zh;
    // 第十八轮：底栏鱼卡改为与图鉴 v15 缩略卡面一致的迷你卡（稀有度外框切角 + 半透明鱼窗 + 右上稀有度盾徽 + 底部名牌）
    b.innerHTML = `
      <span class="fc-base" aria-hidden="true"><span class="fc-rim"></span><span class="fc-line"></span></span>
      <span class="thumb">
        <canvas></canvas>
      </span>
      <i class="rb" aria-hidden="true"><b>${R.tag}</b></i>
      <span class="nm">${f.zh.split('（')[0]}</span>
      <i class="tick" aria-hidden="true"></i>`;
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
  fitTankCanvas();
  refreshScrollbars();
}

/* ═══════════ 水族箱画布：360×H 逻辑像素画布（H = 逻辑屏高），与整站同颗粒 1:1 铺满 ═══════════ */
// 宽固定 360，高随视口逻辑高度 H 伸展（上下占满屏幕）：底图 360×640 在画布内垂直居中，
// 超出部分用底图上下边缘 1:1 平铺延展；鱼精灵 84×52 按 1:1 绘制。
// 由 #scaler 的整数倍最邻近放大输出为屏幕像素方格（1080P 屏 = 3×）。
const TANK_W = 360, TANK_H = 640;
function fitTankCanvas() {
  const cv = $('view');
  if (!cv) return;
  const H = ($('scaler') && $('scaler').clientHeight) || TANK_H;
  cv.style.width = TANK_W + 'px';
  cv.style.height = Math.max(TANK_H, H) + 'px';
}

/* ═══════════ 视图切换 ═══════════ */
let onView = null;
function showView(v) {
  if (v !== 'reveal') {
    // 离开揭示页/抽卡动画：结算流程作废并彻底停止背景动效（切到任意其它界面都适用）
    if (opening) {
      openToken++;
      opening = false;
      const pb = $('packBtn'); if (pb) pb.classList.remove('busy');
    }
    stopGachaFx();
  }
  document.querySelectorAll('.view').forEach((s) => s.classList.remove('on'));
  $('v-' + v).classList.add('on');
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  if (v !== 'reveal') stopShines();
  if (v === 'pack') {
    refreshHud();
    computeLayout();
    if (stage) { stage.idle(); stage.start(); setTimeout(() => fitPackCanvas($('packCanvas'), STAGE_W, STAGE_H), 30); }
  } else if (stage) {
    stage.stop();
  }
  if (v === 'dex') renderDex();
  if (v === 'tank') { renderTankBar(); fitTankCanvas(); setTimeout(fitTankCanvas, 60); }
  refreshScrollbars();
  if (onView) onView(v);
}

/* ═══════════ 等级经验条像素动画：经验逐格增长（不直接跳变）· 涨满升级时触发金光/流光/粒子/「升级！Lv.N」字牌 ═══════════ */
const XP_TICK_MS = 24;                 // 每格推进间隔（ms）；每格推进整数像素宽度
let xpShown = { lv: S.lv, xp: S.xp };  // 经验条当前显示态（动画中为中间值；HUD 只画它）
let xpAnim = null;                     // 正在进行的增长动画句柄
let xpFxTimer = 0;                     // 升级动效层隐藏定时器
let gainLvPending = false;             // 「升级 Lv.N · 卡包 +X」标签等待涨满升级瞬间再弹出
function xpMaxW() {
  const bar = document.querySelector('#topbar .xp-bar');
  return Math.max(1, (bar ? bar.clientWidth : 286) - 6);
}
/** 按显示态绘制经验条：整数像素宽度 + 整数经验文本 + aria 更新 */
function paintXp(lv, xp) {
  lv = Math.max(1, Math.floor(lv) || 1);
  const need = xpNeed(lv);
  const cur = Math.max(0, Math.min(need, xp));
  xpShown.lv = lv; xpShown.xp = cur;
  const lvN = $('lvN'); if (lvN) lvN.textContent = String(lv);
  const xpTxt = $('xpTxt'); if (xpTxt) xpTxt.textContent = Math.floor(cur) + '/' + need;
  const bar = document.querySelector('#topbar .xp-bar');
  const fill = $('xpFill');
  if (bar && fill) {
    fill.style.width = Math.round(xpMaxW() * Math.min(1, cur / need)) + 'px';
    bar.setAttribute('aria-valuemax', String(need));
    bar.setAttribute('aria-valuenow', String(Math.floor(cur)));
  }
}
/** 弹出「升级 Lv.N · 卡包 +X」奖励标签（在涨满升级瞬间调用） */
function showGainLv() {
  if (!gainLvPending) return;
  gainLvPending = false;
  const gl = $('gainLv');
  if (gl) { gl.classList.remove('on'); void gl.offsetWidth; gl.classList.add('on'); }
}
/** 升级瞬间动效：经验条金光扫光（.lvup）+ Lv 铭牌镀金 + 像素粒子迸射 + 「升级！Lv.N」字牌 + 卡包数跳动 + 奖励标签弹出 */
function lvBurst(lvNew) {
  pulseClass($('xpBox'), 'lvup');
  pulseClass($('packN'), 'bump');
  const fx = $('lvFx'), word = $('lvWord');
  if (word) word.textContent = '升级！Lv.' + lvNew;
  if (fx) { fx.classList.remove('on'); void fx.offsetWidth; fx.classList.add('on'); }
  clearTimeout(xpFxTimer);
  xpFxTimer = setTimeout(() => { const f = $('lvFx'); if (f) f.classList.remove('on'); }, 1150);
  showGainLv();
}
/** 立即结束经验条动画：snap=true 时直接对齐存档目标值（跳过/切走时用） */
function finishXpAnim(snap) {
  if (xpAnim) { cancelAnimationFrame(xpAnim.raf); xpAnim = null; }
  const box = $('xpBox'); if (box) box.classList.remove('anim', 'lvup');
  const fx = $('lvFx'); if (fx) fx.classList.remove('on');
  clearTimeout(xpFxTimer);
  if (snap) paintXp(S.lv, S.xp);
  if (gainLvPending) {
    if (lastGain && lastGain.levels > 0) showGainLv(); else gainLvPending = false;
  }
}
/** 经验条增长动画：从显示态逐格涨到存档值；跨级时先涨满 → 升级动效停顿 → 翻级归零 → 继续涨 */
function startXpAnim() {
  const tLv = S.lv, tXp = S.xp;
  if (xpAnim) { cancelAnimationFrame(xpAnim.raf); xpAnim = null; }
  const fromLv = xpShown.lv, fromXp = xpShown.xp;
  const box = $('xpBox');
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const same = fromLv === tLv && Math.abs(fromXp - tXp) < 0.01;
  const behind = fromLv < tLv || (fromLv === tLv && fromXp < tXp);
  if (same || reduce || !behind) {
    if (same) {
      if (gainLvPending) { if (lastGain && lastGain.levels > 0) showGainLv(); else gainLvPending = false; }
      return;
    }
    if (reduce && fromLv < tLv) {
      // 减少动效偏好：直接到位，但仍弹出升级奖励标签并给一次静态高亮
      paintXp(tLv, tXp);
      showGainLv();
      pulseClass($('xpBox'), 'lvup');
      pulseClass($('packN'), 'bump');
      return;
    }
    paintXp(tLv, tXp);
    if (gainLvPending) { if (lastGain && lastGain.levels > 0) showGainLv(); else gainLvPending = false; }
    return;
  }
  // 分段：每个未满的当前级 → 涨满（endLevel）→ 翻级；最后一段涨到目标经验
  const fills = [];
  let lv = fromLv, xp = fromXp;
  while (lv < tLv) {
    fills.push({ lv, from: xp, to: xpNeed(lv), endLevel: true });
    lv += 1; xp = 0;
  }
  fills.push({ lv, from: xp, to: tXp, endLevel: false });
  const maxW = xpMaxW();
  const pxOf = (l, x) => Math.round(maxW * Math.max(0, Math.min(1, x / xpNeed(l))));
  let totalPx = 0;
  for (const seg of fills) totalPx += Math.max(0, pxOf(seg.lv, seg.to) - pxOf(seg.lv, seg.from));
  const stepPx = Math.max(1, Math.min(10, Math.ceil(totalPx / 48)));   // 每格推进像素数（约 48 格内走完）
  if (box) box.classList.add('anim');
  const st = { raf: 0, seg: 0, px: pxOf(fills[0].lv, fills[0].from), hold: 0 };
  xpAnim = st;
  let last = performance.now(), acc = 0;
  const advance = () => {
    const seg = fills[st.seg];
    if (!seg) { finishXpAnim(false); paintXp(tLv, tXp); return; }
    if (st.hold > 0) {
      // 涨满后的升级停顿：让满格金光/流光/粒子被看见，然后翻级归零
      st.hold -= 1;
      if (st.hold <= 0) {
        const nl = seg.lv + 1;
        st.seg += 1;
        if (st.seg < fills.length) {
          st.px = pxOf(fills[st.seg].lv, fills[st.seg].from);
          paintXp(nl, fills[st.seg].from);
        } else {
          finishXpAnim(false);
          paintXp(tLv, tXp);
        }
      }
      return;
    }
    const endPx = pxOf(seg.lv, seg.to);
    st.px = Math.min(endPx, st.px + stepPx);
    if (st.px >= endPx) {
      paintXp(seg.lv, seg.to);
      if (seg.endLevel) { st.hold = 4; lvBurst(seg.lv + 1); }
      else {
        st.seg += 1;
        if (st.seg < fills.length) st.px = pxOf(fills[st.seg].lv, fills[st.seg].from);
        else { finishXpAnim(false); paintXp(tLv, tXp); }
      }
    } else {
      paintXp(seg.lv, Math.min(seg.to, (st.px / maxW) * xpNeed(seg.lv)));
    }
  };
  const tick = (now) => {
    if (xpAnim !== st) return;
    acc += now - last; last = now;
    let guard = 0;
    while (xpAnim === st && acc >= XP_TICK_MS && guard++ < 6) { acc -= XP_TICK_MS; advance(); }
    if (xpAnim === st) st.raf = requestAnimationFrame(tick);
  };
  st.raf = requestAnimationFrame(tick);
}

function refreshHud() {
  const packN = $('packN');
  if (packN) packN.textContent = S.packs;
  // 第二十轮：顶栏卡包数值增加时（领取补给 / 升级奖励返包）播放简单增长动画（弹跳 + 金框闪光 + 「+N」上浮）
  const prevPacks = shownPacks; shownPacks = S.packs;
  if (prevPacks >= 0 && S.packs > prevPacks) packGainFx(S.packs - prevPacks);
  // 等级与经验：始终绘制当前显示态 xpShown（动画中为中间值）——刷新 HUD 不会让经验条直接跳到目标
  paintXp(xpShown.lv, xpShown.xp);
  // 图鉴：已获得唯一鱼种数 / 总数（动态取 FISH.length），底部 2px 进度条
  const owned = Object.keys(S.owned).length;
  $('dexN').textContent = owned;
  const dexTot = $('dexTot'); if (dexTot) dexTot.textContent = '/' + FISH.length;
  const dexFill = $('dexFill');
  if (dexFill) dexFill.style.width = (FISH.length ? Math.min(100, (owned / FISH.length) * 100) : 0).toFixed(1) + '%';
  const sp = $('sPack');
  if (sp) sp.classList.toggle('alert', S.packs <= 0);
  // 持有卡包数只在顶栏「卡包」信息盒展示；开启按钮仅保留主文案（副文案已删）
  const btn = $('packBtn');
  if (btn) btn.classList.toggle('disabled', S.packs <= 0);
  renderQuota(true);
}

/* ═══════════ 启动 ═══════════ */
let quotaTimer = 0;
export async function initUI(hooks = {}) {
  onView = hooks.onView || null;
  onTankChange = hooks.onTankChange || null;
  if (loadedSave.writeBack) save();   // 新档落盘标准初始态 / v1 旧档落盘规范化迁移结果

  await loadFishImages();
  await initStage();
  // 空闲时预热全部卡面图（不阻塞首屏；开包动画首帧不等待网络，点击后画面立即连续推进）
  const warmCards = () => { try { preloadPackCards(FISH.map((f) => f.id)); } catch (e) { /* ignore */ } };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warmCards, { timeout: 2500 });
  else setTimeout(warmCards, 800);

  $('packBtn').addEventListener('click', openPack);
  const qBtn = $('qBtn');
  if (qBtn) qBtn.addEventListener('click', claimQuota);
  // 额度倒计时每 250ms 刷新一次（到点自动补满并提示；隐藏标签页不跑，回来按时间戳对齐）
  clearInterval(quotaTimer);
  quotaTimer = setInterval(() => { if (!document.hidden) renderQuota(true); }, 250);

  $('btnNext').onclick = () => {
    // 开包即结算：鱼已于 openPack 时写入图鉴/等级/入缸并返包，这里只收起揭示页（同时停止背景动效）
    showView('pack');
  };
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

  // 新手起步：不预置任何鱼 / 等级 / 经验（图鉴 0/50、Lv1 0/20），首次开包从 0 开始累计
  xpShown.lv = S.lv; xpShown.xp = S.xp;   // 首屏直接对齐存档（不播增长动画）
  refreshHud();
  computeLayout();
  // 像素风滚动条：图鉴纵向、水族箱底栏横向（原生滚动条已隐藏）
  initPixelScroll($('dex'), $('dexSb'), 'y');
  initPixelScroll($('tankBar'), $('tankSb'), 'x');
  refreshScrollbars();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshScrollbars).catch(() => {});
  window.addEventListener('scalerfit', computeLayout);
  addEventListener('resize', fitTankCanvas);
  // 水族箱底栏：隐藏原生横向滚动条后，补上滚轮横滚与指针拖拽（触摸仍走原生滚动）
  const bar = $('tankBar');
  if (bar) {
    bar.addEventListener('wheel', (e) => {
      if (bar.scrollWidth <= bar.clientWidth) return;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!d) return;
      bar.scrollLeft += d;
      e.preventDefault();
    }, { passive: false });
    let dragOn = false, dragX = 0, dragL = 0;
    bar.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragOn = true; dragX = e.clientX; dragL = bar.scrollLeft;
    });
    bar.addEventListener('pointermove', (e) => {
      if (!dragOn) return;
      const sc = $('scaler'); const kw = sc && sc.clientWidth ? sc.clientWidth / 360 : 1;
      bar.scrollLeft = dragL - (e.clientX - dragX) / kw;
    });
    const endDrag = () => { dragOn = false; };
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);
    bar.addEventListener('pointerleave', endDrag);
  }
  // 存档可用性：本地存储被禁用时在加载层收起后提示一次（内存档仍可游玩）
  bootDone = true;
  if (!storageOk) setTimeout(warnStorageOnce, 900);
  // seqDemo：验证/截图用，直接播放指定鱼的开包动画（不改存档状态）
  const seqDemo = (id, opts) => { const f = FISH.find((x) => x.id === id) || FISH[0]; return playGachaAnim(f, !opts || opts.isNew !== false); };
  return { PIX, S, showView, renderTankBar, fitTankCanvas, layout: computeLayout, getH: () => scalerH, scrollbars: refreshScrollbars, seqDemo, storage: { key: SAVE_KEY, ok: () => storageOk }, quota: { state: quotaState, claim: claimQuota, render: renderQuota, MAX: QUOTA_MAX, MS: QUOTA_MS }, xp: { BY_RARITY: XP_BY_RARITY, reward: LEVEL_PACK_REWARD, need: xpNeed, busy: () => !!xpAnim, finish: () => finishXpAnim(true), shown: () => ({ lv: xpShown.lv, xp: xpShown.xp }) } };
}
