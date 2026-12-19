// 线上核验（v15 卡面 + 顶部信息栏 + 开包即结算 + 等级菱点 + 鱼缸捞网待机 + 卡包补给 + 四阶段捞鱼开包动画 + 屏幕像素边框 + 图鉴 4 列裸卡）：公开链接的交互全流程。
// 用法：node tools/verify-online.mjs（软件渲染较慢，建议后台运行；全部通过 exit 0）
//       VERIFY_URL=http://127.0.0.1:8899/index.html node tools/verify-online.mjs 可指向本地预演。
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const URL = process.env.VERIFY_URL || 'https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const check = (ok, msg, extra) => { if (!ok) fails.push(msg + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); return ok; };
const pct = (n, d) => ((n / d) * 100).toFixed(1).replace(/\.0$/, '') + '%';   // CSSOM style.width 规范化：8.0% 会回读为 8%
const needFn = (lv) => 20 + (lv - 1) * 10;
const applyXp = (lv, xp, gain) => { xp += gain; let levels = 0; while (xp >= needFn(lv)) { xp -= needFn(lv); lv += 1; levels += 1; } return { lv, xp, levels }; };
// 计算样式解析：rgba 透明度 / 滤镜 brightness / saturate 数值
const alphaOf = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 1; const p = m[1].split(','); return p.length === 4 ? parseFloat(p[3]) : 1; };
const brightOf = (f) => { const m = /brightness\(([\d.]+)\)/.exec(f || ''); return m ? parseFloat(m[1]) : 1; };
const satOf = (f) => { const m = /saturate\(([\d.]+)\)/.exec(f || ''); return m ? parseFloat(m[1]) : 1; };
const lumOf = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 0; const p = m[1].split(',').map(Number); return p[0] + p[1] + p[2]; };
// 经验条像素增长动画采样：记录宽度/等级/文本变化序列、.anim/.lvup/#lvFx.on 是否出现，直到动画结束（或 maxMs 超时）
async function startXpSample(page, maxMs = 3600) {
  await page.evaluate((maxMs) => {
    const s = window.__xpSample = { widths: [], lvSeq: [], txtSeq: [], sawAnim: false, sawLvup: false, sawLvFx: false, lvFxWord: '', done: false };
    const fill = document.getElementById('xpFill'), box = document.getElementById('xpBox');
    const t0 = performance.now();
    const step = () => {
      const w = fill ? fill.style.width : '';
      if (!s.widths.length || s.widths[s.widths.length - 1] !== w) s.widths.push(w);
      const lv = document.getElementById('lvN')?.textContent || '';
      if (!s.lvSeq.length || s.lvSeq[s.lvSeq.length - 1] !== lv) s.lvSeq.push(lv);
      const tx = document.getElementById('xpTxt')?.textContent || '';
      if (!s.txtSeq.length || s.txtSeq[s.txtSeq.length - 1] !== tx) s.txtSeq.push(tx);
      if (box && box.classList.contains('anim')) s.sawAnim = true;
      if (box && box.classList.contains('lvup')) s.sawLvup = true;
      const fx = document.getElementById('lvFx');
      if (fx && fx.classList.contains('on')) { s.sawLvFx = true; const wd = document.getElementById('lvWord'); if (wd) s.lvFxWord = wd.textContent; }
      const anim = !!(box && box.classList.contains('anim'));
      if (performance.now() - t0 < maxMs && (anim || performance.now() - t0 < 120)) setTimeout(step, 16);
      else s.done = true;
    };
    step();
  }, maxMs);
}
async function finishXpSample(page, maxMs = 3600) {
  await page.waitForFunction(() => window.__xpSample && window.__xpSample.done, null, { timeout: maxMs + 3000 }).catch(() => {});
  return await page.evaluate(() => window.__xpSample || null);
}

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
// 主流程使用固定预置存档（与历史截图一致：4 种鱼 + 4 种入缸）；新玩家零起点与存档恢复见第 11 节
await page.addInitScript(() => {
  try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 3, opened: 0, owned: { 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1, 'betta-splendens': 1, 'carassius-auratus': 1 }, tank: { 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1, 'betta-splendens': 1, 'carassius-auratus': 1 } })); } catch (e) {}
});
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });

const out = { url: URL };

// ── 1) 资源层：data.js / packstage.js / packanim.js / tankscene.js / 卡面与精灵 ──
const resp = await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
out.http = resp.status();
check(resp.status() === 200, 'HTTP status', resp.status());
const res = await page.evaluate(async () => {
  const o = {};
  const rData = await fetch('data.js', { cache: 'no-store' });
  const data = rData.ok ? await rData.text() : '';
  const ids = [...data.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
  const zh = {};
  for (const m of data.matchAll(/"id":\s*"([^"]+)",\s*\n\s*"zh":\s*"([^"]+)"/g)) zh[m[1]] = m[2];
  const rarOf = (id) => { const i = data.indexOf('"id": "' + id + '"'); const mm = i >= 0 ? data.slice(i).match(/"rarity":\s*(\d+)/) : null; return mm ? +mm[1] : 0; };
  o.rar = { albonubes: rarOf('tanichthys-albonubes'), goldfish: rarOf('carassius-auratus') };
  o.data = { ok: rData.ok, status: rData.status, fishCount: ids.length, ids, zhCount: Object.keys(zh).length };
  o.zh = zh;
  o.cards = {};
  for (const id of ids) {
    const chk = async (u) => { const r = await fetch(u, { cache: 'no-store' }); return r.status === 200 ? (await r.blob()).size : 0; };
    const card = await chk('assets/cards/' + id + '.png');
    const thumb = await chk('assets/thumbs/' + id + '.png');
    const fish = await chk('fish/' + id + '.png');
    const bar = await chk('assets/barfish/' + id + '.png');
    if (!(card > 0 && thumb > 0 && fish > 0 && bar > 0)) o.cards[id] = { card, thumb, fish, bar };
  }
  const rP = await fetch('packstage.js', { cache: 'no-store' });
  const pt = rP.ok ? await rP.text() : '';
  const rT = await fetch('tankscene.js', { cache: 'no-store' });
  const tt = rT.ok ? await rT.text() : '';
  o.stage = {
    status: rP.status, sceneStatus: rT.status,
    tank: pt.includes("from './tankscene.js'") && pt.includes('drawTankScene') && pt.includes('window.__packStage') && pt.includes('tick:'),
    noSpin: !pt.includes('pack_spin') && !pt.includes('drawImage') && !pt.includes('FRAMES'),
    scene: tt.includes('export function drawTankScene') && tt.includes('export const SCENE') && ['NET_HOVER', 'NET_DIP', 'NET_LIFT', 'WATER_Y', 'FISH_IDLE'].every((k) => tt.includes(k)),
    flatTop: tt.includes('topCh: 0') && tt.includes('function tankPoints') && tt.includes("BOX: { x: 22, y: 112, w: 196, h: 124, ch: 10, topCh: 0 }") && tt.includes("INNER: { x: 26, y: 118, w: 188, h: 112, ch: 6, topCh: 0 }"),
    netArt: ['gripRidge', 'gripDeep', 'coralBand', 'ferCols', 'rodCols', 'cap1 = uEnd + 6'].every((k) => tt.includes(k)),
  };
  const rA = await fetch('packanim.js', { cache: 'no-store' });
  const at = rA.ok ? await rA.text() : '';
  o.anim = {
    status: rA.status, len: at.length,
    tank: at.includes("from './tankscene.js'") && at.includes('drawTankScene') && at.includes('function netPose') && at.includes('function fishAt') && at.includes('function ripplesAt') && at.includes('function bubblesAt') && at.includes('function drawPopBubbles'),
    noSpin: !at.includes('pack_spin') && !at.includes('loadAtlas'),
    card: at.includes('assets/cards/'),
    phases: ['idle', 'dip', 'lift', 'pop', 'hold'].every((k) => at.includes(`'${k}'`)),
    timeline: at.includes('const T = { idle: 0, dip: 0.9, lift: 1.8, pop: 2.8, end: 3.06 };') && at.includes('const TOTAL = T.end;'),
    sync: at.includes('const TOTAL = T.end;') && !at.includes('HOLD'),
    aura: ["aura: 'mist'", "aura: 'ring'", "aura: 'gold'", "aura: 'prism'"].every((k) => at.includes(k)) && at.includes('drawHalo') && at.includes('drawOrbit') && at.includes('drawCornerFlares') && at.includes('drawShockRings') && at.includes('frameRing') && at.includes('drawRays'),
    debug: at.includes('window.__packAnim') && at.includes('seek('),
  };
  const rI = await fetch('index.html', { cache: 'no-store' });
  const ht = rI.ok ? await rI.text() : '';
  const rC = await fetch('ui.css', { cache: 'no-store' });
  const ct = rC.ok ? await rC.text() : '';
  const rS = await fetch('assets/pack/pack_spin.png', { cache: 'no-store' });
  o.spin = { status: rS.status, size: rS.ok ? (await rS.blob()).size : 0 };
  o.frameArt = {
    html: ht.includes('id="frameCanvas"') && ht.includes('function paintFrame') && ht.includes('paintFrame(vw, vh, ox, oy, k)') && ht.indexOf('id="backdrop"') < ht.indexOf('id="frameCanvas"') && ht.indexOf('id="frameCanvas"') < ht.indexOf('id="scaler"'),
    css: /#frameCanvas[ ]*[{][^}]*position:[ ]*absolute[^}]*z-index:[ ]*1/.test(ct) && /#scaler[ ]*[{][^}]*z-index:[ ]*2/.test(ct) && /#frameCanvas[ ]*[{][^}]*image-rendering:[ ]*pixelated/.test(ct) && /[.]gacha-canvas[ ]*[{][^}]*filter:[ ]*var[(]--art-fx[)]/.test(ct) && ct.includes('#stage.playing #packCanvas') && /#gachaFx[ ]*[{][^}]*background-color:[ ]*transparent/.test(ct),
    painted: ht.includes("ring(15, 13, 14, 12, '#03101f')") && ht.includes("ring(13, 9, 12, 10, '#2f7fb4')") && ht.includes("ring(7, 5, 8, 6, '#3a93dd')") && ht.includes('#fc7f60') && ht.includes('sideMotif(180, -10, true)') && ht.includes('sideMotif(-10, 320, false)') && !ht.includes('ring(29, 28'),
  };
  const rBg = await fetch('assets/bg_pixel_360.png', { cache: 'no-store' });
  const rSc = await fetch('assets/scene_pack_360.png', { cache: 'no-store' });
  o.pixelBg = { status: rBg.status, bg: rBg.ok ? (await rBg.blob()).size : 0, scene: rSc.ok ? (await rSc.blob()).size : 0 };
  const rU = await fetch('ui.js', { cache: 'no-store' });
  const ut = rU.ok ? await rU.text() : '';
  const rM = await fetch('main.js', { cache: 'no-store' });
  const mt = rM.ok ? await rM.text() : '';
  o.loadingFont = {
    face: ct.includes("font-family: 'ZpixLoading';") && /src: url\('data:font\/woff2;base64,[A-Za-z0-9+/=]+'\) format\('woff2'\);/.test(ct) && ct.includes("font-display: block;"),
    rule: /#loading \{[^}]*font-family: 'ZpixLoading'/.test(ct),
    hintGlyphs: ['水族箱盲盒', '正在注水…', '鱼苗入缸…', '布置水草…', '点亮水光…', '准备就绪'].every((k) => mt.includes(k) || ht.includes(k)),
  };
  o.persist = {
    save: ut.includes("const SAVE_KEY = 'aquarium-blind-box:v1';") && ut.includes('const STORAGE = (() => {') && ut.includes('function normalizeSave(raw)') && ut.includes('const KNOWN_FISH = new Set(FISH.map((f) => f.id));'),
    cleanStart: !ut.includes('预览预置') && !ut.includes('首次打开即有内容可看') && ut.includes('新手起步：不预置任何鱼'),
    flow: ut.includes('if (loadedSave.writeBack) save();') && ut.includes('无法保存进度') && ut.includes('storage: { key: SAVE_KEY, ok: () => storageOk }'),
  };
  o.seamless = {
    stage: pt.includes('snapshot()') && pt.includes('pose = { t, x: netX') && pt.includes('const shaftA = 0.86 + 0.14 * Math.sin(t * 1.3);') && pt.includes('const surfaceGlow = 0.12 + 0.08 * Math.sin(t * 1.7);') && pt.includes('water: { shaftA, surfaceGlow, ripples: [] }'),
    anim: at.includes('const pose = (opts && opts.pose) || null;') && at.includes("const T0 = pose && typeof pose.t === 'number' ? pose.t : 0;") && at.includes('Math.sin((tt + T0) * 1.5) * settle') && at.includes('onFirstFrame') && at.includes('const cardP = loadCard(fish.id);') && at.includes('await cardP') && at.includes('export function preloadPackCards') && at.includes('if (stopped || !canvas.isConnected'),
    ui: ut.includes("const pose = stage && typeof stage.snapshot === 'function' ? stage.snapshot() : null;") && ut.includes('onFirstFrame()') && ut.includes("stEl.classList.add('playing');") && ut.includes('preloadPackCards(FISH.map((f) => f.id))') && ut.includes('isNew, pose,'),
  };
  return o;
});
out.res = { fishCount: res.data.fishCount, dataOk: res.data.ok, stage: res.stage, anim: res.anim, spin: res.spin, missingAssets: res.cards };
check(res.data.ok && res.data.zhCount === 50, 'data.js 不可取或缺少中文名', res.data.zhCount);
check(res.data.fishCount === 50, 'data.js 鱼数量应为 50', res.data.fishCount);
out.rar = res.rar;
check(res.rar && res.rar.albonubes === 3 && res.rar.goldfish === 3, '中国原生鱼稀有度应上调：白云金丝 R→SSR(3)、金鱼 SR→SSR(3)', res.rar);
check(['phractocephalus-hemioliopterus', 'symphysodon-aequifasciatus', 'potamotrygon-leopoldi', 'mikrogeophagus-ramirezi', 'danio-rerio', 'astronotus-ocellatus'].every((k) => res.data.ids.includes(k)), 'data.js 缺少新增鱼');
check(res.stage.status === 200 && res.stage.sceneStatus === 200 && res.stage.tank && res.stage.scene && res.stage.flatTop && res.stage.netArt && res.stage.noSpin, 'packstage.js 应改为玻璃鱼缸+像素捞网待机场景（tankscene.js：鱼缸顶部直角平口 topCh 0、重设计兜网、不再引用旋转卡包图集）', res.stage);
check(res.anim.status === 200 && res.anim.tank && res.anim.noSpin && res.anim.card && res.anim.phases && res.anim.timeline && res.anim.sync && res.anim.aura && res.anim.debug, 'packanim.js 应为四阶段鱼缸捞鱼开包动画（idle 0→dip 0.9→lift 1.8→pop 2.8→end 3.06 落定即交棒 + 四档稀有度环绕光效）', res.anim);
check(res.frameArt && res.frameArt.html && res.frameArt.css && res.frameArt.painted, '屏幕像素边框（#frameCanvas / paintFrame 切角多层环 + 四角菱形 + 四边纹样）应已接入 index.html 与 ui.css', res.frameArt);
out.frameArt = res.frameArt;
check(res.spin.status === 200 && res.spin.size > 10000, 'pack_spin.png 历史图集仍应保留可访问（旧资产不删）', res.spin);
out.pixelBg = res.pixelBg;
check(res.pixelBg && res.pixelBg.status === 200 && res.pixelBg.bg > 2000 && res.pixelBg.scene > 1000, '像素底图与抽卡场景叠层资源应可访问（bg_pixel_360.png / scene_pack_360.png）', res.pixelBg);
check(Object.keys(res.cards).length === 0, '部分鱼资源缺失', res.cards);
out.seamlessRes = res.seamless;
check(res.seamless && res.seamless.stage && res.seamless.anim && res.seamless.ui, '待机→开包无缝交棒实现标记缺失（packstage.snapshot / packanim pose+onFirstFrame+卡面异步 / ui 同任务交棒与卡面预热）', res.seamless);
out.persistRes = res.persist;
check(res.persist && res.persist.save && res.persist.cleanStart && res.persist.flow, '存档实现标记缺失（localStorage 探测 / normalizeSave 规范化 / 去除预览预置零起点 / 写回与不可用提示）', res.persist);
out.loadingFontRes = res.loadingFont;
check(res.loadingFont && res.loadingFont.face && res.loadingFont.rule && res.loadingFont.hintGlyphs, '加载界面像素字体标记缺失（内联 ZpixLoading 子集 @font-face + #loading 应用），且主脚本提示文案应与子集字形一致', res.loadingFont);

// ── 2) 首屏：新顶部信息栏（放大标题/信息盒/页签）/牌匾/角饰/额度条/新按钮/旋转卡包舞台 ──
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
// 等加载遮罩彻底收起（.done 带 pointer-events:none），避免 elementFromPoint 命中 #loading
await page.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(120);
const boot = await page.evaluate(() => ({
  ready: !!window.__ready,
  header: (() => {
    const g = (id) => document.getElementById(id);
    const q = (sel) => document.querySelector(sel);
    const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
    const tb = g('topbar') ? g('topbar').getBoundingClientRect() : null;
    const title = q('#topbar .tp-txt'); const tcs = title ? getComputedStyle(title) : null;
    const tr = title ? title.getBoundingClientRect() : null;
    const pl = q('#topbar .titleplate'); const pr = pl ? pl.getBoundingClientRect() : null;
    return {
      tb: tb ? [Math.round(tb.left / sc), Math.round(tb.top / sc), Math.round(tb.width / sc), Math.round(tb.height / sc)] : null,
      title: title ? title.textContent : '', titleFs: tcs ? parseFloat(tcs.fontSize) : 0, titleColor: tcs ? tcs.color : '',
      titleRect: tr ? [Math.round(tr.left / sc), Math.round(tr.top / sc), Math.round(tr.width / sc), Math.round(tr.height / sc)] : null,
      plateRect: pr ? [Math.round(pr.left / sc), Math.round(pr.top / sc), Math.round(pr.width / sc), Math.round(pr.height / sc)] : null,
      crest: !!q('#topbar .crest .gem'), studs: document.querySelectorAll('#topbar .stud').length,
      tabs: [...document.querySelectorAll('#nav button')].map((b) => b.textContent.trim()),
      activeTabs: [...document.querySelectorAll('#nav button.on')].map((b) => b.dataset.v),
      labels: [...document.querySelectorAll('#topbar .s-k')].map((e) => e.textContent.trim()),
      sboxCount: document.querySelectorAll('#topbar .sbox').length,
      dexTot: g('dexTot')?.textContent || '', dexFill: g('dexFill')?.style.width || '',
      packN: g('packN')?.textContent || '', dexN: g('dexN')?.textContent || '', lv: g('lvN')?.textContent || '',
      packSub: g('packBtnSub')?.textContent || '', hasSub: !!g('packBtnSub'), qSubInit: g('qSub')?.textContent || '', qLabel: q('#quota .q-label')?.textContent || '',
      navChamfer: (() => {
        const t = q('#nav .tab'); if (!t) return null;
        const cp = (e) => (e ? (getComputedStyle(e).clipPath || '') : '');
        return { layers: t.querySelectorAll('.t-layer').length, deep: cp(t.querySelector('.t-deep')).slice(0, 32), rim: cp(t.querySelector('.t-rim')).slice(0, 32), field: cp(t.querySelector('.t-field')).slice(0, 32), txt: t.querySelector('.t-txt')?.textContent || '' };
      })(),
      oldGone: !q('#top') && !q('.brand') && !q('.stat') && !q('.ico-pack') && !q('.mark') && !q('.sub'),
      k: getComputedStyle(g('scaler')).getPropertyValue('--k').trim(),
    };
  })(),
  dexN: document.getElementById('dexN')?.textContent || '',
  packN: document.getElementById('packN')?.textContent || '',
  hint: document.getElementById('hint')?.textContent || '',
  err: (document.getElementById('err')?.textContent || '').slice(0, 160),
  scaler: (() => { const r = document.getElementById('scaler').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
  navBox: (() => { const e = document.getElementById('nav'); if (!e) return null; const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; })(),
  xp: (() => { const g = (id) => document.getElementById(id); const bar = document.querySelector('#topbar .xp-bar'); const fill = g('xpFill'); const fr = fill ? fill.getBoundingClientRect() : null; return { lv: g('lvN')?.textContent || '', txt: g('xpTxt')?.textContent || '', fillW: fr ? Math.round(fr.width) : 0, fillStyle: fill?.style.width || '', barW: bar ? bar.clientWidth : 0, lvpipsGone: !document.getElementById('lvPips') && !document.querySelector('#topbar .lvpips') }; })(),
  theme: (() => {
    const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : null; };
    const f = (sel) => { const c = cs(sel); return c ? c.filter : ''; };
    const bg = (sel) => { const c = cs(sel); return c ? c.backgroundColor : ''; };
    const col = (sel) => { const c = cs(sel); return c ? c.color : ''; };
    return {
      topbar: f('#topbar'), nav: f('#nav'), quota: f('#quota'), tankBar: f('#tankBar'), pxsb: f('.pxsb'), packBtn: f('#packBtn'), hint: f('#hint'), gain: f('.gain'),
      packCanvas: f('#packCanvas'), view: f('#view'),
      bgPanel: bg('#topbar .tb-panel'), bgNav: bg('#nav'), bgQuota: (() => { const q = document.querySelector('#quota'); const c = q ? getComputedStyle(q, '::before').backgroundColor : ''; return c && c !== 'rgba(0, 0, 0, 0)' ? c : bg('#quota'); })(), bgTrack: bg('#dexSb .pxsb-track'), bgThumb: bg('#dexSb .pxsb-thumb'), bgGx: bg('.gain .g-xp'), bgGl: bg('.gain .g-lv'), bgHint: bg('#hint'),
      txt: { navIdle: col('#nav .tab:not(.on) .t-txt'), navActive: col('#nav .tab.on .t-txt'), topK: col('#topbar .s-k'), topV: col('#topbar .s-v'), qSub: col('#qSub'), hint: col('#hint') },
    };
  })(),
  pixel: (() => {
    const cs = (sel, pe) => { const e = document.querySelector(sel); return e ? getComputedStyle(e, pe || null) : null; };
    const lsc = (sel) => { const e = document.querySelector(sel); if (!e) return null; const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; };
    const stage = cs('#stage');
    return {
      appBgImg: (cs('#app').backgroundImage || '').includes('bg_pixel_360.png'), appBgSize: cs('#app').backgroundSize,
      vpackBg: cs('#v-pack').backgroundColor, stageImg: stage ? stage.backgroundImage : '', stageColor: stage ? stage.backgroundColor : '',
      sceneRect: lsc('#packScene'), sceneImg: (cs('#packScene').backgroundImage || '').includes('scene_pack_360.png'),
      rayImg: cs('#stageFx .ray') ? cs('#stageFx .ray').backgroundImage : '', rayClip: cs('#stageFx .ray') ? (cs('#stageFx .ray').clipPath || '') : '',
      rars: [...document.querySelectorAll('#stage .rar-d')].map((e) => ({ r: e.dataset.r, txt: e.textContent, rect: lsc('#stage .rar-d[data-r="' + e.dataset.r + '"]'), bg: getComputedStyle(e).backgroundColor, clip: (getComputedStyle(e).clipPath || '').slice(0, 40), inner: getComputedStyle(e, '::before').backgroundColor, fstyle: getComputedStyle(e.querySelector('b')).fontStyle })),
      quotaClip: cs('#quota').clipPath || '', quotaInner: cs('#quota', '::before') ? cs('#quota', '::before').backgroundColor : '', qbtnClip: cs('#qBtn').clipPath || '', qbtnBg: cs('#qBtn').backgroundColor,
      packFieldImg: cs('#packBtn .pb-field').backgroundImage || '', packFieldDot: (cs('#packBtn .pb-field').backgroundImage || '').includes('data:image/svg+xml'), packFieldSize: cs('#packBtn .pb-field').backgroundSize, packTicks: (cs('#packBtn .pb-field', '::before').backgroundImage || '').includes('data:image/svg+xml'), packTicksSize: cs('#packBtn .pb-field', '::before').backgroundSize,
      tbPanelImg: cs('#topbar .tb-panel').backgroundImage || '',
    };
  })(),
  plaque: { exists: !!document.querySelector('#poolPlaque'), title: document.body.textContent.includes('第 1 期卡池 · 淡水鱼') },
  corners: document.querySelectorAll('#packWrap .stc').length,
  packWrap: (() => { const e = document.getElementById('packWrap'); if (!e) return null; const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; })(),
  fx: { rays: document.querySelectorAll('#stageFx .ray').length, sparks: document.querySelectorAll('#stageFx .spark').length, bubs: document.querySelectorAll('#stageFx .bub').length, animated: [...document.querySelectorAll('#stageFx *')].filter((e) => getComputedStyle(e).animationName !== 'none').length },
  noScrollbar: getComputedStyle(document.getElementById('dex')).scrollbarWidth === 'none' && getComputedStyle(document.getElementById('tankBar')).scrollbarWidth === 'none',
  logical: [document.getElementById('scaler').clientWidth, document.getElementById('scaler').clientHeight],
  backdrop: (() => { const b = document.getElementById('backdrop'); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { covers: r.left <= 0 && r.top <= 0 && r.width >= innerWidth - 0.5 && r.height >= innerHeight - 0.5, bg: cs.backgroundImage.includes('gradient') && !cs.backgroundImage.includes('url(') }; })(),
  stage: window.__packStage ? window.__packStage.debug() : null,
  cvPaint: (() => { const cv = document.getElementById('packCanvas'); if (!cv) return null; const c = cv.getContext('2d'); if (!c) return null; const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return { w: cv.width, h: cv.height, painted: n }; })(),
  quota: (() => {
    const g = (id) => document.getElementById(id);
    const p = [...document.querySelectorAll('#qPips i')];
    return { exists: !!g('quota'), pipsTotal: p.length, pipsOn: p.filter((e) => e.classList.contains('on')).length, btn: g('qBtnTxt')?.textContent || '', disabled: !!g('qBtn')?.disabled, sub: g('qSub')?.textContent || '', claimBg: getComputedStyle(g('qBtn')).backgroundColor };
  })(),
  btn: (() => {
    const g = (id) => document.getElementById(id);
    const b = g('packBtn'); const r = b.getBoundingClientRect();
    const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const F = (e) => e.getBoundingClientRect();
    const txt = F(document.querySelector('#packBtn .pb-txt')); const ico = F(document.querySelector('#packBtn .pb-ico')); const field = F(document.querySelector('#packBtn .pb-field')); const br = F(b);
    return {
      cls: b.className, txt: document.querySelector('#packBtn .pb-txt')?.textContent || '', sub: g('packBtnSub')?.textContent || '', hasSub: !!g('packBtnSub'), subGone: !g('packBtnSub') && !document.querySelector('#packBtn .pb-sub') && !(document.querySelector('#packBtn .pb-field')?.textContent || '').includes('消耗'),
      zigs: document.querySelectorAll('#packBtn .pb-zig, #packBtn .pb-zig-top, #packBtn .pb-zig-bot').length,
      layers: document.querySelectorAll('#packBtn .pb-l').length,
      txtColor: getComputedStyle(document.querySelector('#packBtn .pb-txt')).color,
      fieldBg: getComputedStyle(document.querySelector('#packBtn .pb-field')).backgroundColor,
      fieldBgImg: getComputedStyle(document.querySelector('#packBtn .pb-field')).backgroundImage,
      octClip: getComputedStyle(document.querySelector('#packBtn .pb-deep')).clipPath.startsWith('polygon'),
      rect: [r.left, r.top, r.width, r.height].map((v) => Math.round(v / sc)), hit: hit ? (hit.id || hit.className || hit.tagName) : null,
      txtInBtn: txt.left >= br.left && txt.right <= br.right && txt.top >= br.top && txt.bottom <= br.bottom,
      icoInField: ico.left >= field.left && ico.right <= field.right && ico.top >= field.top && ico.bottom <= field.bottom,
      icoSize: [Math.round(ico.width / sc), Math.round(ico.height / sc)], txtFs: getComputedStyle(document.querySelector('#packBtn .pb-txt')).fontSize,
      layerGeom: (() => {
        const deep = document.querySelector('#packBtn .pb-deep'), mid = document.querySelector('#packBtn .pb-mid'), hi = document.querySelector('#packBtn .pb-hi'), fld = document.querySelector('#packBtn .pb-field');
        if (!deep || !mid || !hi || !fld) return null;
        const r0 = deep.getBoundingClientRect();
        const ins = (e) => Math.round((e.getBoundingClientRect().top - r0.top) / sc);
        return {
          midInset: ins(mid), hiInset: ins(hi), fieldInset: ins(fld),
          fieldW: Math.round(fld.getBoundingClientRect().width / sc), fieldH: Math.round(fld.getBoundingClientRect().height / sc),
          midShadow: getComputedStyle(mid).boxShadow, fieldShadow: getComputedStyle(fld).boxShadow,
          deepClip: (getComputedStyle(deep).clipPath || '').slice(0, 100), fieldClip: (getComputedStyle(fld).clipPath || '').slice(0, 100),
          fieldBgSize: getComputedStyle(fld).backgroundSize, shine: !!document.querySelector('#packBtn .pb-field .pb-shine'),
        };
      })(),
    };
  })(),
}));
out.boot = boot;
check(boot.ready, '主站未就绪 window.__ready', boot);
// 稀有度 → 经验映射：R10 / SR24 / SSR60 / UR150（高稀有度大幅经验），每级升级奖励 2 个卡包
const XP = await page.evaluate(() => (window.__ui && window.__ui.xp ? { by: window.__ui.xp.BY_RARITY, reward: window.__ui.xp.reward } : null));
out.xpApi = XP;
check(!!XP && XP.by[1] === 10 && XP.by[2] === 24 && XP.by[3] === 60 && XP.by[4] === 150 && XP.reward === 2, '稀有度经验表应为 R10 / SR24 / SSR60 / UR150，升级奖励 2 个卡包', XP);
check(!!XP && XP.by[4] >= XP.by[1] * 10 && XP.by[3] >= XP.by[2] * 2, '高稀有度卡牌应获得大幅经验（UR≥10×R，SSR≥2×SR）', XP && XP.by);
const XPB = XP ? XP.by : { 1: 10, 2: 24, 3: 60, 4: 150 };
const XPREW = XP ? XP.reward : 2;
// 荷兰凤凰鱼精灵应已重绘增艳（84×52，饱和度与亮度较旧版明显提高）
const ram = await page.evaluate(async () => {
  const im = new Image(); im.src = 'fish/mikrogeophagus-ramirezi.png';
  await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let n = 0, s = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 0) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      s += mx ? (mx - mn) / mx : 0; b += (d[i] + d[i + 1] + d[i + 2]) / 3; n++;
    }
  }
  return { w: im.naturalWidth, h: im.naturalHeight, sat: +(s / n).toFixed(3), bri: +(b / n).toFixed(1) };
});
out.ram = ram;
check(ram.w === 84 && ram.h === 52 && ram.sat >= 0.36 && ram.bri >= 110, '荷兰凤凰鱼精灵应已重绘增艳（不再灰暗，饱和度≥0.36）', ram);
const tani = await page.evaluate(async () => {
  const im = new Image(); im.src = 'fish/tanichthys-albonubes.png';
  await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let n = 0, s = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 0) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      s += mx ? (mx - mn) / mx : 0; b += (d[i] + d[i + 1] + d[i + 2]) / 3; n++;
    }
  }
  return { w: im.naturalWidth, h: im.naturalHeight, sat: +(s / n).toFixed(3), bri: +(b / n).toFixed(1) };
});
out.tani = tani;
check(tani.w === 84 && tani.h === 52 && tani.sat >= 0.55 && tani.bri >= 125, '白云金丝鱼精灵应已增艳（不再发灰：饱和度≥0.55，亮度≥125）', tani);
// 第十三轮：水族箱等效显示体长（仅屏幕显示长度换算，不改实际体长数据）
// 规则：3–10cm→5；>10 且 ≤20cm→10；>20 且 ≤30cm→15；>30cm→20；显示长度 = 等效 cm × 4 px → 20/40/60/80px（最小:最大=1:4）
const sizeRule = await page.evaluate(async () => {
  const D = await import('./data.js');
  const cases = [
    ['最多 3 cm', 5, 20], ['最多 4 cm', 5, 20], ['最多 4.9 cm', 5, 20],
    ['最多 5 cm', 10, 40], ['最多 6.5 cm', 10, 40], ['约 10 cm', 10, 40], ['最多 10 cm', 10, 40],
    ['最多 10.1 cm', 10, 40], ['最多 10.5 cm', 10, 40], ['最多 20 cm', 10, 40],
    ['最多 20.5 cm', 15, 60], ['最多 30 cm', 15, 60], ['最多 30.5 cm', 20, 80], ['最多 90 cm', 20, 80],
  ].map(([s, dcm, dpx]) => ({ s, dcm, dpx, cm: D.displayCmOf(s), px: D.displayPxOf(s) }));
  const all = D.FISH.map((f) => ({ id: f.id, actual: f.size, cm: D.displayCmOf(f.size, f.id), px: D.displayPxOf(f.size, f.id) }));
  const trioRaw = { cm: D.displayCmOf('最多 40 cm'), px: D.displayPxOf('最多 40 cm') };
  const overrideMap = D.DISPLAY_CM_OVERRIDE || {};
  const byId = Object.fromEntries(D.FISH.map((f) => [f.id, { actual: f.size, cm: D.displayCmOf(f.size, f.id), px: D.displayPxOf(f.size, f.id) }]));
  return { k: D.DISPLAY_PX_PER_CM, cases, all, trioRaw, overrideMap, byId };
});
out.sizeRule = { k: sizeRule.k, buckets: sizeRule.all.reduce((m, x) => { m[x.px] = (m[x.px] || 0) + 1; return m; }, {}), trio: sizeRule.byId['chromobotia-macracanthus'] };
check(sizeRule.k === 4 && sizeRule.cases.every((c) => c.cm === c.dcm && c.px === c.dpx), '等效显示体长边界应清晰：<5cm→5、5–20cm（含 5–10 与 >10–20）→10、>20–30cm→15、>30cm→20（px=等效cm×4）', sizeRule.cases);
const pxVals = sizeRule.all.map((x) => x.px);
const minPx = Math.min(...pxVals), maxPx = Math.max(...pxVals);
const sb = out.sizeRule.buckets;
check(sizeRule.all.length === 50 && pxVals.every((p) => p === 20 || p === 40 || p === 60 || p === 80) && minPx === 20 && maxPx === 80 && maxPx / minPx <= 4 && sb[20] === 8 && sb[40] === 29 && sb[80] === 13, '水族箱显示长度应只取 20/40/60/80px（50 种分档 20px×8 / 40px×29 / 80px×13），最小:最大 = 1:4 不超过 4 倍', { minPx, maxPx, ratio: maxPx / minPx, buckets: sb });
const bm = sizeRule.byId || {};
check(bm['paracheirodon-innesi'] && bm['paracheirodon-innesi'].px === 20 && bm['paracheirodon-axelrodi'] && bm['paracheirodon-axelrodi'].px === 20 && bm['hoplisoma-panda'] && bm['hoplisoma-panda'].px === 40 && bm['betta-splendens'] && bm['betta-splendens'].px === 40 && bm['carassius-auratus'] && bm['carassius-auratus'].px === 40 && bm['pterophyllum-scalare'] && bm['pterophyllum-scalare'].px === 40, '5–10cm 鱼类（熊猫鼠/暹罗斗鱼/金鱼等）应显示为 10cm（40px），<5cm 小型鱼（红绿灯/宝莲灯）保持 5cm（20px）', { inn: bm['paracheirodon-innesi'], axi: bm['paracheirodon-axelrodi'], panda: bm['hoplisoma-panda'], betta: bm['betta-splendens'], gold: bm['carassius-auratus'], angel: bm['pterophyllum-scalare'] });
check(sizeRule.overrideMap && sizeRule.overrideMap['chromobotia-macracanthus'] === 10 && bm['chromobotia-macracanthus'] && bm['chromobotia-macracanthus'].actual === '最多 40 cm' && bm['chromobotia-macracanthus'].cm === 10 && bm['chromobotia-macracanthus'].px === 40 && sizeRule.trioRaw.px === 80, '三间鼠应手动指定显示 10cm（40px），不按 40cm 体长分档为 20cm（80px）；实际体长保持 40cm', { map: sizeRule.overrideMap && sizeRule.overrideMap['chromobotia-macracanthus'], trio: bm['chromobotia-macracanthus'], raw: sizeRule.trioRaw });
const actualMap = { 'paracheirodon-innesi': '最多 3 cm', 'carassius-auratus': '约 10 cm', 'pterophyllum-scalare': '最多 10.5 cm', 'symphysodon-aequifasciatus': '最多 13.7 cm', 'amphilophus-citrinellus': '最多 35 cm', 'scleropages-formosus': '最多 90 cm', 'potamotrygon-leopoldi': '约 40 cm（盘径）', 'phractocephalus-hemioliopterus': '最多 60 cm' };
const actualKept = Object.keys(actualMap).filter((id) => { const r = sizeRule.all.find((x) => x.id === id); return r && r.actual === actualMap[id]; }).length;
check(actualKept === Object.keys(actualMap).length, '实际体长数据（data.js size 文案）不得改动，仅调整屏幕显示长度', { actualKept, expect: Object.keys(actualMap).length });
const spriteSpec = await page.evaluate(async () => {
  const r = await fetch('fish/sizes.json', { cache: 'no-store' }); const j = await r.json();
  const D = await import('./data.js');
  const rows = D.FISH.map((f) => { const s = j.sizes[f.id] || {}; return { id: f.id, want: D.displayPxOf(f.size, f.id), ecm: D.displayCmOf(f.size, f.id), bw: s.bodyW, bh: s.bodyH, w: s.w, h: s.h, dcm: s.displayCm, dpx: s.displayPx }; });
  return { n: rows.length, rows, rule: (j.spec && j.spec.displayRule) || '' };
});
out.spriteSpec = { n: spriteSpec.n, rule: spriteSpec.rule, bad: spriteSpec.rows.filter((r) => (r.bw !== r.want && !(r.bw < r.want && r.bh === 51)) || r.bw > r.want || r.dcm !== r.ecm || r.dcm * 4 !== r.want || r.dpx !== r.want || !(r.bh <= 51) || r.w !== 84 || r.h !== 52).map((r) => r.id), capped: spriteSpec.rows.filter((r) => r.bw < r.want).map((r) => r.id + ':' + r.bw + 'x' + r.bh + '/' + r.want), trio: spriteSpec.rows.find((r) => r.id === 'chromobotia-macracanthus') };
check(spriteSpec.n === 50 && spriteSpec.rule.includes('displayPx') && /chromobotia-macracanthus->10cm/.test(spriteSpec.rule) && out.spriteSpec.bad.length === 0 && out.spriteSpec.trio && out.spriteSpec.trio.bw === 40 && out.spriteSpec.trio.dcm === 10 && out.spriteSpec.trio.dpx === 40, '鱼精灵规格（sizes.json）应全部按新等效显示体长生成（三间鼠 40×20 = 10cm/40px）：bodyW = displayPx（20/40/80；高身鱼触及高上限 51 时按比例略缩，如埃及神仙 38×51）、高 ≤ 51、画布 84×52', out.spriteSpec);
const raySpec = spriteSpec.rows.find((r) => r.id === 'potamotrygon-leopoldi');
check(raySpec && raySpec.bw === 80 && raySpec.bh < raySpec.bw, '黑白魟应旋转为横向精灵（80×49，宽>高），以按 20cm 等效显示长度横向游动', raySpec);
const spritePng = await page.evaluate(async () => {
  const D = await import('./data.js');
  const j = await (await fetch('fish/sizes.json', { cache: 'no-store' })).json();
  const out = [];
  for (const f of D.FISH) {
    const im = new Image(); im.src = 'fish/' + f.id + '.png'; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, x1 = -1, y0 = c.height, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    out.push({ id: f.id, w: c.width, h: c.height, bw: x1 - x0 + 1, bh: y1 - y0 + 1, want: D.displayPxOf(f.size, f.id), spec: (j.sizes[f.id] || {}).bodyW });
  }
  return out;
});
const spriteTol = (want) => Math.max(2, Math.round(want * 0.08));
out.spritePng = { bad: spritePng.filter((r) => r.w !== 84 || r.h !== 52 || Math.abs(r.bw - r.spec) > spriteTol(r.want) || r.bh > 52).map((r) => r.id + ':' + r.bw + '/' + r.spec + '(want ' + r.want + ')') };
check(spritePng.length === 50 && out.spritePng.bad.length === 0, '50 张鱼精灵 PNG 实测可见体宽应吻合 sizes.json bodyW（1:1 像素、边缘去羽化容差 max(2px, 8%)，可见宽不得超出等效显示长度）', out.spritePng);
const H = boot.header;
check(H.tb && H.tb[0] === 0 && H.tb[1] === 0 && H.tb[2] === 360 && H.tb[3] === 70, '顶部信息栏应为 360×70 的卡框铭牌（360×640 逻辑像素网格）', H.tb);
check(H.k === '2', '360×640 逻辑画布应按设备像素整数倍缩放（360×640@2 时 --k 应为 2）', H.k);
check(boot.logical[0] === 360 && boot.logical[1] === 640, '逻辑画布应固定 360×640（画面比例 9:16 不随屏幕拉伸变形）', boot.logical);
check(boot.backdrop && boot.backdrop.covers && boot.backdrop.bg, '画面四周应铺满自绘低明度蓝色叠底背景（#backdrop：渐变/点阵，无图片素材）', boot.backdrop);
// 视觉层次：外圈 UI 降饱和/降明退后，核心画面微提明，部分组件半透明（水族箱背景画布不改动）
const TH = boot.theme;
check(TH && TH.topbar === 'none' && TH.nav === 'none' && TH.quota === 'none' && TH.pxsb === 'none' && TH.tankBar === 'none' && TH.hint === 'none' && TH.gain === 'none', '外圈 UI 不得再叠加压暗滤镜（第十八轮：字体发暗回调），#topbar/#nav/#quota/.pxsb/#tankBar/#hint/.gain 的 filter 均应为 none', { topbar: TH && TH.topbar, nav: TH && TH.nav, quota: TH && TH.quota, pxsb: TH && TH.pxsb, tankBar: TH && TH.tankBar, hint: TH && TH.hint, gain: TH && TH.gain });
check(TH && TH.txt && ['navIdle', 'navActive', 'topK', 'topV', 'qSub', 'hint'].every((k) => lumOf(TH.txt[k]) >= 600), 'UI 文字颜色应回调为明亮色（顶栏标签/导航未选中与选中/补给条副文案/提示条 通道和 ≥600）', TH && TH.txt);
check(TH && brightOf(TH.packCanvas) > 1.02 && satOf(TH.packCanvas) >= 1 && TH.view === 'none', '内部画面（卡包画布）应微提明；水族箱背景画布不得改动（filter:none）', { packCanvas: TH && TH.packCanvas, view: TH && TH.view });
check(TH && alphaOf(TH.bgPanel) < 0.8 && alphaOf(TH.bgNav) < 0.95 && alphaOf(TH.bgQuota) < 0.8 && alphaOf(TH.bgTrack) < 0.8 && alphaOf(TH.bgThumb) < 1 && alphaOf(TH.bgGx) < 0.8 && alphaOf(TH.bgGl) < 0.95 && alphaOf(TH.bgHint) < 0.5, '部分 UI 组件应为半透明/部分透明（顶栏面板/底栏/补给条/滚动条轨道与滑块/反馈标签/提示条）', TH);
// 第十二轮：全屏像素底图（无渐变、无截断）+ 抽卡场景叠层 + 稀有度菱形徽章 + 像素化按钮/额度条
const PX = boot.pixel;
check(PX && PX.appBgImg && PX.appBgSize === '360px 640px' && PX.vpackBg === 'rgba(0, 0, 0, 0)' && PX.stageImg === 'none' && PX.stageColor === 'rgba(0, 0, 0, 0)', '抽卡页应使用全屏像素底图（#app 360×640 无渐变），#v-pack/#stage 背景透明不再截断', PX);
check(PX && PX.sceneImg && PX.sceneRect && PX.sceneRect.join(',') === '0,0,360,640', '抽卡场景叠层（像素画框/水草/鱼影/刻度）应全屏 360×640 对齐', PX);
check(PX && PX.rayImg === 'none' && /^polygon\(/.test(PX.rayClip || '') && PX.tbPanelImg.includes('data:image/svg+xml'), '背景光柱/顶栏纹理应为纯色像素块或点阵贴图（无平滑渐变）', { rayImg: PX && PX.rayImg, rayClip: PX && PX.rayClip, tb: PX && PX.tbPanelImg.slice(0, 32) });
const rars = PX ? PX.rars : [];
const rarTxt = rars.map((x) => x.txt).join('/');
const rarRects = rars.map((x) => (x.rect || []).join(',')).join(' ');
check(rars.length === 4 && rarTxt === 'R/SR/SSR/UR' && new Set(rars.map((x) => x.bg)).size === 4 && rars.every((x) => x.rect && x.rect[2] === 36 && x.rect[3] === 40 && /^polygon\(16px/.test(x.clip) && x.inner !== x.bg && x.fstyle === 'normal'), '抽卡舞台应漂浮 R/SR/SSR/UR 四枚 36×40 阶梯像素菱形徽章（正体 12px 标签 + 内凹深色菱形）', rars);
check(rarRects === '22,164,36,40 302,164,36,40 22,328,36,40 302,328,36,40', '稀有度菱形徽章应左右对称分布在卡包两侧（不重叠卡包 60..300）', rarRects);
check(PX && /^polygon\(5px 0/.test(PX.quotaClip || '') && /^polygon\(3px 0/.test(PX.qbtnClip || '') && PX.qbtnBg === 'rgb(22, 74, 120)', '卡包补给条应为像素阶梯圆角线框（切角 5/4）与切角领取按钮（切角 3）', { quota: PX && PX.quotaClip.slice(0, 32), qbtn: PX && PX.qbtnClip.slice(0, 32), bg: PX && PX.qbtnBg });
check(PX && PX.packFieldDot && PX.packFieldSize === '8px 8px' && PX.packTicks && PX.packTicksSize === '156px 7px', '开启卡包按钮面板应为 8px 大颗粒点阵贴图 + 顶部加粗刻度排（156×7，1:1 像素，无渐变）', { dot: PX && PX.packFieldDot, tile: PX && PX.packFieldSize, ticks: PX && PX.packTicks, size: PX && PX.packTicksSize });
check(H.title === '水族箱盲盒' && H.titleFs === 24, '标题「水族箱盲盒」应为 24px（Zpix 12px 字模 2×，放大突出且对齐颗粒网格）', { title: H.title, fs: H.titleFs });
check(H.titleRect && H.plateRect && H.titleRect[0] > H.plateRect[0] && H.titleRect[0] + H.titleRect[2] <= H.plateRect[0] + H.plateRect[2] && H.titleRect[1] >= H.plateRect[1] && H.titleRect[1] + H.titleRect[3] <= H.plateRect[1] + H.plateRect[3], '放大标题应完整落在标题名牌内（不裁切/不溢出）', { title: H.titleRect, plate: H.plateRect });
check(!H.crest && H.studs === 4 && H.sboxCount === 2, '标题左侧菱形徽章应已删除；四角菱钉/两信息盒（卡包/图鉴）结构应完整', { crest: H.crest, studs: H.studs, sbox: H.sboxCount });
check(H.tabs.join('/') === '抽卡/图鉴/水族箱' && H.activeTabs.join(',') === 'pack', '导航页签应为 抽卡/图鉴/水族箱 且默认激活抽卡', { tabs: H.tabs, active: H.activeTabs });
check(H.navChamfer && H.navChamfer.layers === 2 && /^polygon\(6px 0(px)?,/.test(H.navChamfer.deep || '') && /^polygon\(5px 0(px)?,/.test(H.navChamfer.rim || '') && /^polygon\(4px 0(px)?,/.test(H.navChamfer.field || '') && H.navChamfer.txt === '抽卡', '底部导航页签应为倒角八边形（切角 6/5/4px 阶梯三层 + 文字层）', H.navChamfer);
check(H.labels.join('/') === '卡包/图鉴' && H.dexTot === '/50' && boot.dexN === '4' && H.dexFill === pct(4, 50), '信息盒标签应为 卡包/图鉴，图鉴计数/进度条初始值异常', { labels: H.labels, dex: boot.dexN, tot: H.dexTot, fill: H.dexFill });
check(boot.navBox && boot.navBox[0] === 0 && boot.navBox[1] === 594 && boot.navBox[2] === 360 && boot.navBox[3] === 46, '抽卡/图鉴/水族箱导航栏应固定在页面底端（360×46 @ y=594）', boot.navBox);
check(boot.xp.lv === '1' && boot.xp.txt === '0/20' && boot.xp.fillW === 0 && boot.xp.barW > 200 && boot.xp.lvpipsGone, '顶栏应显示等级经验进度条（初始 Lv1 / 0/20，旧等级菱点已移除）', boot.xp);
check(H.lv === '1', '等级初始应为 Lv1', H.lv);
check(H.oldGone, '旧顶栏结构（徽标/副标题/图标芯片）应已删除', H.oldGone);
check(H.hasSub === false && H.packSub === '', '开启卡包按钮应删去「消耗 1 个」文字显示（仅保留主文案）', { hasSub: H.hasSub, packSub: H.packSub });
check(H.qSubInit === '每2分钟刷新', '卡包补给副文案应为「每2分钟刷新」', H.qSubInit);
check(H.qLabel === '卡包补给', '额度条标题应为「卡包补给」（避免与持有卡包同名）', H.qLabel);
check(boot.hint.includes('捞网出卡'), '提示文案应更新为捞网出卡', boot.hint);
check(boot.err === '', '页面 err 框非空', boot.err);
check(!boot.plaque.exists && !boot.plaque.title, '卡池牌匾（第 1 期卡池 · 淡水鱼）应已删除', boot.plaque);
check(boot.corners === 4, '舞台四角角饰数量应为 4', boot.corners);
check(boot.packWrap && boot.packWrap[0] === 60 && boot.packWrap[1] === 145 && boot.packWrap[2] === 240 && boot.packWrap[3] === 240, '卡包舞台应在舞台内整数居中（360×640 时 60,145,240,240）', boot.packWrap);
check(boot.fx.rays === 3 && boot.fx.sparks === 6 && boot.fx.bubs === 8 && boot.fx.animated >= 15, '抽卡静态背景 UX 动效（光柱/星芒/气泡）未就绪', boot.fx);
check(boot.noScrollbar, '图鉴 / 水族箱底栏不应显示浏览器原生滚动条（scrollbar-width:none）');
check(boot.stage && boot.stage.kind === 'tank' && boot.stage.running === true && boot.stage.fish === 3 && typeof boot.stage.tick === 'number' && typeof boot.stage.netY === 'number', '鱼缸捞网待机舞台未就绪（tankscene 场景）', boot.stage);
check(boot.cvPaint && boot.cvPaint.w === 240 && boot.cvPaint.h === 240 && boot.cvPaint.painted > 6000, '待机鱼缸画布未绘制或绘制像素过少（tankscene 场景）', boot.cvPaint);
check(boot.quota.exists && boot.quota.pipsTotal === 5 && boot.quota.pipsOn === 5 && !boot.quota.disabled && /^领取 ×5$/.test(boot.quota.btn) && boot.quota.claimBg === 'rgb(22, 74, 120)', '卡包额度条初始状态异常（领取按钮应为海蓝低饱和配色，不再用红色）', boot.quota);
// 开启卡包按钮：无锯齿的阶梯圆角按钮（深海蓝描边 + 海蓝浮雕框 + 奶白竖褶面板 + 软包徽 + 副文案），整按钮命中可点
check(boot.btn.txt === '开启卡包' && boot.btn.hasSub === false && boot.btn.subGone === true && boot.btn.sub === '', '开启卡包按钮应删去「消耗 1 个」文字显示，仅保留主文案「开启卡包」', boot.btn);
check(boot.btn.zigs === 0 && boot.btn.layers === 3 && boot.btn.icoSize[0] >= 12 && boot.btn.icoSize[1] === 23, '开启卡包按钮不应再有锯齿（pb-zig），且三层海蓝框/软包徽 17×23 应完整', boot.btn);
check(boot.btn.txtColor === 'rgb(255, 249, 232)' && boot.btn.fieldBg === 'rgb(16, 57, 92)', '开启卡包按钮应为奶白字 + 深蓝卡框面板（卡牌边框同语言新配色）', boot.btn);
check(boot.btn.octClip && boot.btn.fieldBgImg.length > 0 && !/gradient/.test(boot.btn.fieldBgImg), '开启卡包按钮应为八边形阶梯切角边框，且面板不使用条纹/渐变填充（点阵贴图）', { oct: boot.btn.octClip, bgImg: boot.btn.fieldBgImg.slice(0, 60) });
check(boot.btn.rect[2] === 240 && boot.btn.rect[3] === 66 && boot.btn.txtInBtn && boot.btn.icoInField && boot.btn.hit === 'packBtn', '开启卡包按钮尺寸 240×66/内部布局/命中异常', boot.btn);
check(boot.btn.layerGeom && boot.btn.layerGeom.midInset === 2 && boot.btn.layerGeom.hiInset === 6 && boot.btn.layerGeom.fieldInset === 8 && boot.btn.layerGeom.fieldW === 224 && boot.btn.layerGeom.fieldH === 50 && boot.btn.layerGeom.fieldBgSize === '8px 8px', '开启卡包按钮边框应加粗：2px 外描边 + 4px 浮雕边 + 2px 内暗线 + 2px 内亮线（inset 2/6/8，面板 224×50，8px 大颗粒点阵）', boot.btn.layerGeom);
check(boot.btn.layerGeom && / 3px 0px 0px 0px inset/.test(boot.btn.layerGeom.midShadow) && /0px 0px 0px 2px inset/.test(boot.btn.layerGeom.fieldShadow) && /^polygon\(14px 0(px)?, calc\(100% - 14px\) 0(px)?, calc\(100% - 14px\) 2px, calc\(100% - 12px\) 2px/.test(boot.btn.layerGeom.deepClip || '') && /^polygon\(6px 0(px)?, calc\(100% - 6px\) 0(px)?, calc\(100% - 6px\) 2px, calc\(100% - 4px\) 2px/.test(boot.btn.layerGeom.fieldClip || ''), '按钮边框应为加粗浮雕（3px 高光斜面）+ 2px 颗粒阶梯切角（4 角对称阶梯）', { midShadow: boot.btn.layerGeom && boot.btn.layerGeom.midShadow.slice(0, 70), fieldShadow: boot.btn.layerGeom && boot.btn.layerGeom.fieldShadow.slice(0, 70), deep: (boot.btn.layerGeom && boot.btn.layerGeom.deepClip || '').slice(0, 70), field: (boot.btn.layerGeom && boot.btn.layerGeom.fieldClip || '').slice(0, 70) });
const bootOwned = parseInt(boot.dexN, 10) || 0;
// 待机场景推进：约 0.75s 后 tick 变化、clock 递增
const s1 = boot.stage;
await sleep(750);
const s2 = await page.evaluate(() => (window.__packStage ? window.__packStage.debug() : null));
out.stageMove = { from: s1, to: s2 };
check(s1 && s2 && s2.kind === 'tank' && s2.tick > s1.tick && s2.clock > s1.clock, '鱼缸待机动画未随时间推进（tick/clock）', out.stageMove);
await page.screenshot({ path: 'shots/online-pack.png' });
// 开启卡包按钮循环反光：慢速扫过（约 2.56s/轮）→ 停约 5.44s → 循环（WAAPI 定位到指定相位验证）
const shine = await page.evaluate(() => {
  const el = document.querySelector('#packBtn .pb-shine');
  if (!el) return null;
  const cs = getComputedStyle(el);
  const a = document.getElementById('packBtn').getAnimations({ subtree: true }).find((x) => x.animationName === 'pbSheen');
  const tx = () => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform); if (!m) return null; const p = m[1].split(',').map(Number); return p.length >= 6 ? Math.round(p[4]) : null; };
  const o = { exists: true, animName: cs.animationName, dur: cs.animationDuration, timing: cs.animationTimingFunction, iter: cs.animationIterationCount, bg: (cs.backgroundImage || '').includes('data:image/svg+xml'), bgSize: cs.backgroundSize, hasAnim: !!a };
  if (a) {
    const dur = a.effect.getTiming().duration;
    o.durMs = dur;
    a.pause();
    a.currentTime = 0; o.tx0 = tx();
    a.currentTime = dur * 0.20; o.txSweep = tx();
    a.currentTime = dur * 0.32; o.txEnd = tx();
    a.currentTime = dur * 0.60; o.txIdle = tx();
    a.currentTime = dur * 0.20;   // 停在扫过中段供截图
    window.__shineAnim = a;
  }
  return o;
});
out.btnShine = shine;
check(shine && shine.exists && shine.animName === 'pbSheen' && shine.dur === '8s' && shine.iter === 'infinite' && /^steps\(30/.test(shine.timing || '') && shine.bg && shine.bgSize === '56px 62px' && shine.hasAnim, '开启卡包按钮应有循环反光动画（pbSheen 8s infinite steps(30) 像素光带）', shine);
check(shine && shine.durMs === 8000 && shine.tx0 === -64 && shine.txSweep > -20 && shine.txSweep < 260 && shine.txEnd === 296 && shine.txIdle === 296, '反光动画应慢速扫过（约 2.56s/轮）后停约 5.44s 再播（空闲段光带回屏外再循环）', shine);
await sleep(180);
await page.screenshot({ path: 'shots/online-pack-shine.png' });
await page.locator('#packBtn').screenshot({ path: 'shots/online-pack-btn.png' });
await page.evaluate(() => { const a = window.__shineAnim; if (a) { a.currentTime = 0; a.play(); } });

// ── 2.5) 卡包补给：领取 5 个 → 2:00 冷却倒计时 → 到期自动刷新回满（含顶栏卡包数值增长动画）──
await page.click('#qBtn');
await sleep(140);
const pgain = await page.evaluate(() => {
  const sp = document.getElementById('sPack'), pn = document.getElementById('packN');
  const cs = getComputedStyle(sp), pcs = getComputedStyle(pn), acs = getComputedStyle(pn, '::after');
  return { pkup: sp.classList.contains('pkup'), delta: pn.dataset.delta || '', packN: pn.textContent, flash: cs.animationName, pop: pcs.animationName, deltaContent: acs.content, deltaAnim: acs.animationName, deltaColor: acs.color, border: cs.borderColor };
});
out.packGain = pgain;
await sleep(360);
const qc = await page.evaluate(() => {
  const g = (id) => document.getElementById(id);
  const pips = [...document.querySelectorAll('#qPips i')];
  return {
    packN: g('packN').textContent, pipsOn: pips.filter((e) => e.classList.contains('on')).length,
    sub: g('qSub').textContent, btnDisabled: g('qBtn').disabled, btnCls: g('qBtn').className,
    progOn: g('qProg').classList.contains('on'), progW: g('qProgFill').style.width,
    qLeft: window.__ui.S.qLeft, waitMs: window.__ui.S.qAt - Date.now(),
    toast: g('toast').textContent, toastOn: g('toast').classList.contains('on'), btnColor: getComputedStyle(g('qBtn')).color,
    subGone: !g('packBtnSub'), pkupGone: !g('sPack').classList.contains('pkup') && !g('packN').dataset.delta,
  };
});
out.quotaClaim = qc;
check(qc.packN === '8', '领取额度后卡包应 3 → 8', qc.packN);
check(qc.toastOn === false && !/领取成功/.test(qc.toast || '') && lumOf(qc.btnColor) >= 560, '领取卡包成功不应弹出 toast 提示（改用按钮脉冲 + 卡包数刷新反馈），且冷却态按钮文字应保持可读亮色', { toastOn: qc.toastOn, toast: qc.toast, btnColor: qc.btnColor });
check(qc.pipsOn === 0 && qc.qLeft === 0, '领取后 5 格额度应清空', qc);
check(qc.btnDisabled && /cooling/.test(qc.btnCls), '领取后按钮应禁用并进入冷却样式', qc);
check(/^冷却中 · \d\d:\d\d 后可领$/.test(qc.sub), '冷却文案应显示 mm:ss 倒计时', qc.sub);
check(qc.progOn, '冷却中应显示进度条', qc);
check(qc.waitMs > 110000 && qc.waitMs <= 120000, '冷却应为 2 分钟（约 120s）', qc.waitMs);
check(pgain.pkup && pgain.delta === '+5' && pgain.packN === '8' && pgain.flash === 'pkFlash' && pgain.pop === 'pkPop' && /\+5/.test(pgain.deltaContent || '') && pgain.deltaAnim === 'pkDelta' && pgain.deltaColor === 'rgb(255, 226, 122)', '抽卡额度增加（领取 +5）时顶栏卡包数值应播放增长动画：信息盒金框闪光 pkFlash + 数值弹跳 pkPop + 右侧「+5」上浮 pkDelta', pgain);
check(qc.subGone === true, '开启按钮不应再显示「消耗 1 个」文字', { subGone: qc.subGone });
await sleep(1300);
const qc2 = await page.evaluate(() => ({ sub: document.getElementById('qSub').textContent, progW: document.getElementById('qProgFill').style.width }));
out.quotaCool = qc2;
check(qc2.sub !== qc.sub && parseFloat(qc2.progW) > parseFloat(qc.progW), '冷却倒计时/进度应递减推进', { a: qc.sub, b: qc2.sub, w1: qc.progW, w2: qc2.progW });
await page.screenshot({ path: 'shots/online-quota-cooling.png' });
await page.evaluate(() => { window.__ui.S.qAt = Date.now() - 20; });
await sleep(700);
const qr = await page.evaluate(() => {
  const g = (id) => document.getElementById(id);
  return {
    pipsOn: [...document.querySelectorAll('#qPips i')].filter((e) => e.classList.contains('on')).length,
    sub: g('qSub').textContent, btnDisabled: g('qBtn').disabled, btnTxt: g('qBtnTxt').textContent,
    packN: g('packN').textContent, toast: g('toast').textContent, progOn: g('qProg').classList.contains('on'),
    qLeft: window.__ui.S.qLeft, qAt: window.__ui.S.qAt,
    pkupGone: !g('sPack').classList.contains('pkup') && !g('packN').dataset.delta,
  };
});
out.quotaRefresh = qr;
check(qr.pipsOn === 5 && qr.qLeft === 5, '到期后额度应自动回满 5 格', qr);
check(!qr.btnDisabled && /^领取 ×5$/.test(qr.btnTxt), '到期后领取按钮应恢复可用', qr);
check(/^每2分钟刷新$/.test(qr.sub), '回满后文案应恢复为「每2分钟刷新」', qr.sub);
check(/已刷新/.test(qr.toast), '到期刷新应提示额度已刷新', qr.toast);
check(qr.packN === '8', '刷新额度不应改变已持有卡包数', qr.packN);
check(qr.qAt === 0 && !qr.progOn, '刷新后冷却字段与进度条应清空', qr);
check(qr.pkupGone === true, '卡包增长动画应在约 0.95s 后自动清理（pkup 类与 data-delta 移除）', qr.pkupGone);

// ── 3) 开启卡包 → 静水待机 → 入水搅动 → 捞起鱼影 → 弹出卡牌 四阶段动画（Canvas2D） ──
// 无缝交棒探针：点击捕获阶段记录待机画布最后一帧；#stage 首次加上 playing 时（同一任务内）取动画首帧比对
await page.evaluate(() => {
  const rec = window.__seam = { swap: null, top: 145, hasPose: false };
  const gf = document.getElementById('gachaFx'), pc = document.getElementById('packCanvas'), st = document.getElementById('stage'), scaler = document.getElementById('scaler');
  window.addEventListener('click', (e) => {
    if (!(e.target.closest && e.target.closest('#packBtn'))) return;
    const pt = Math.round(document.querySelector('#packWrap').getBoundingClientRect().top / (scaler.getBoundingClientRect().width / 360));
    rec.top = pt;
    rec.hasPose = !!(window.__packStage && window.__packStage.snapshot && window.__packStage.snapshot());
    const idle = new Uint8ClampedArray(pc.getContext('2d').getImageData(0, 0, 240, 240).data);
    const mo = new MutationObserver(() => {
      if (!st.classList.contains('playing')) return;
      mo.disconnect();
      const gc = gf.querySelector('.gacha-canvas');
      const o = { hasCanvas: !!gc, vis: getComputedStyle(pc).visibility, painted: 0, diff: -1 };
      if (gc) {
        const d = gc.getContext('2d').getImageData(60, pt, 240, 240).data;
        let dd = 0, painted = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 0) painted++;
          if (d[i] !== idle[i] || d[i + 1] !== idle[i + 1] || d[i + 2] !== idle[i + 2] || d[i + 3] !== idle[i + 3]) dd++;
        }
        o.painted = painted; o.diff = dd;
      }
      rec.swap = o;
    });
    mo.observe(st, { attributes: true, attributeFilter: ['class'] });
  }, true);
});
await page.click('#packBtn');
await page.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
// 动画播放时：游戏 UI（顶栏 + 导航）必须可见可点，动画层只覆盖 y=122 以下的主内容区
const duringAnim = await page.evaluate(() => {
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  const fx = document.getElementById('gachaFx').getBoundingClientRect();
  const tb = document.getElementById('topbar').getBoundingClientRect();
  const nav = document.getElementById('nav').getBoundingClientRect();
  const nb = document.querySelector('#nav button[data-v="tank"]').getBoundingClientRect();
  const hit = document.elementFromPoint(nb.left + nb.width / 2, nb.top + nb.height / 2);
  const cvs = document.querySelector('#gachaFx canvas.gacha-canvas');
  return {
    fxTop: Math.round(fx.top / sc), fxLeft: Math.round(fx.left / sc), fxW: Math.round(fx.width / sc),
    topbarTop: Math.round(tb.top / sc), topbarH: Math.round(tb.height / sc), navTop: Math.round(nav.top / sc), navBottom: Math.round(nav.bottom / sc),
    topVisible: getComputedStyle(document.getElementById('topbar')).display !== 'none' && Math.round(tb.height / sc) >= 60,
    navVisible: getComputedStyle(document.getElementById('nav')).display !== 'none' && nav.height >= 18,
    navHit: hit ? (hit.closest('button') ? hit.closest('button').dataset.v : (hit.id || hit.tagName)) : null,
    cv: cvs ? [cvs.width, cvs.height] : null,
    stagePlaying: document.getElementById('stage').classList.contains('playing'),
    packCvHidden: getComputedStyle(document.getElementById('packCanvas')).visibility === 'hidden',
    gachaBg: getComputedStyle(document.getElementById('gachaFx')).backgroundColor,
  };
});
out.uiDuringAnim = duringAnim;
check(duringAnim.fxTop === 70 && duringAnim.fxLeft === 0 && duringAnim.fxW === 360 && duringAnim.cv && duringAnim.cv[0] === 360 && duringAnim.cv[1] === 640, '动画层应只覆盖主内容区（y=70 以下）且画布为 360×640（1 美术像素 = 1 逻辑像素）', duringAnim);
check(duringAnim.topVisible && duringAnim.navVisible && duringAnim.topbarTop === 0 && duringAnim.topbarH === 70 && duringAnim.navTop === 594 && duringAnim.navBottom === 640 && duringAnim.navHit === 'tank', '抽卡动画播放时顶栏与底部导航应可见且可点（不被动画遮挡）', duringAnim);
check(duringAnim.stagePlaying && duringAnim.packCvHidden && duringAnim.gachaBg === 'rgba(0, 0, 0, 0)', '开包动画播放时待机鱼缸画布应隐藏（#stage.playing），动画层背景应透明以露出舞台鱼缸场景', { stagePlaying: duringAnim.stagePlaying, packCvHidden: duringAnim.packCvHidden, gachaBg: duringAnim.gachaBg });
const seam = await page.evaluate(() => ({ swap: window.__seam && window.__seam.swap, top: window.__seam && window.__seam.top, hasPose: window.__seam && window.__seam.hasPose }));
out.seam = seam;
check(seam.hasPose && seam.top === 145 && seam.swap && seam.swap.hasCanvas && seam.swap.vis === 'hidden' && seam.swap.painted > 5000 && seam.swap.diff === 0, '待机→开包应无缝交棒：待机画布隐藏的同一任务内动画首帧已绘制，且与待机最后一帧逐像素一致（无空帧、无跳变）', seam);
let animState = null;
for (let i = 0; i < 90; i++) {
  animState = await page.evaluate(() => (window.__packAnim ? { ...window.__packAnim.state(), meta: window.__packAnim.meta } : null));
  if (animState && (animState.phase === 'dip' || animState.phase === 'lift')) break;
  if (animState && animState.done) break;
  await sleep(120);
}
out.anim = animState;
check(!!animState, '未拿到开包动画状态 window.__packAnim');
check(animState && ['idle', 'dip', 'lift', 'pop', 'hold'].includes(animState.phase) && animState.phase !== 'idle', '开包动画未进入播放阶段', animState);
check(animState && animState.total >= 3.02 && animState.total <= 3.10, '动画总时长应为 3.06s（待机 0.9s + 入水搅动 0.9s + 捞起 1.0s + 弹出 0.26s，落定即交棒揭示页）', animState && animState.total);
check(animState && animState.meta && ['R', 'SR', 'SSR', 'UR'].includes(animState.meta.tag) && animState.meta.tier >= 1 && animState.meta.tier <= 4 && ['mist', 'ring', 'gold', 'prism'].includes(animState.meta.aura) && animState.meta.sparks >= 6, '动画稀有度强度参数异常（应含 tier 与 aura 主题）', animState && animState.meta);
const isNewDraw = !!(animState && animState.isNew !== false);
check(animState && typeof animState.isNew === 'boolean', '动画状态应报告是否为新鱼 isNew', animState && animState.isNew);
// 截图前先冻结时间轴，避免软件渲染截图耗时期间自然播完交棒（否则后续 seek/采样会落在 ambient）
await page.evaluate((t) => window.__packAnim.seek(t), animState.t);
await sleep(80);
await page.screenshot({ path: 'shots/online-anim.png' });
// 四阶段相位表 + 各阶段画布绘制量（确定性 seek）
const phaseProbe = await page.evaluate(() => {
  const a = window.__packAnim; const o = { map: {}, paint: {} };
  const cv = document.querySelector('#gachaFx canvas.gacha-canvas'); const c = cv.getContext('2d');
  const count = () => { const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0, op = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 0) { n++; if (d[i + 3] > 240) op++; } } return { painted: n, opaque: op }; };
  for (const [k, t] of [['idle', 0.3], ['dip', 1.2], ['lift', 2.1], ['pop', 2.92], ['hold', 3.06]]) {
    const r = a.seek(t); o.map[k] = r.phase; const q = count(); o.paint[k] = { w: cv.width, h: cv.height, painted: q.painted, opaque: q.opaque };
  }
  return o;
});
const phaseMap = phaseProbe.map;
out.phaseMap = phaseMap;
out.phasePaint = phaseProbe.paint;
check(phaseMap.idle === 'idle' && phaseMap.dip === 'dip' && phaseMap.lift === 'lift' && phaseMap.pop === 'pop' && phaseMap.hold === 'hold', '四阶段相位时刻不符（idle 0→0.9 dip→1.8 lift→2.8 pop→3.06 hold）', phaseMap);
const pp = phaseProbe.paint;
check(pp.idle.w === 360 && pp.idle.h === 640 && pp.idle.painted > 5000 && pp.dip.painted > 5000 && pp.lift.painted > 5000 && pp.idle.opaque < pp.pop.opaque * 0.25 && pp.pop.opaque > 150000 && pp.hold.opaque > 150000, '待机/入水/捞起阶段应为透明底舞台鱼缸场景（画布仅局部绘制），弹出/落定阶段应铺满深海背景', pp);
// 画布尺寸/已绘制（暂停在 hold 帧）
const cvs = await page.evaluate(() => {
  const cv = document.querySelector('#gachaFx canvas.gacha-canvas'); const c = cv.getContext('2d');
  const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
  return { w: cv.width, h: cv.height, painted: n };
});
out.animCanvas = cvs;
check(cvs.w === 360 && cvs.h === 640 && cvs.painted > 50000, '动画画布尺寸应为 360×640 且已绘制', cvs);
// 弹出帧（seek 2.92，仍在 pop 阶段）：卡面 + 环绕光效 + 「获得新鱼」标签
await page.evaluate(() => window.__packAnim.seek(2.92));
await sleep(260);
const pop = await page.evaluate(() => {
  const b = document.querySelector('#gachaFx .ga-badge'); const cs = b ? getComputedStyle(b) : null;
  return { has: !!b, badge: b ? b.textContent : '', on: b ? b.classList.contains('on') : false, opacity: cs ? +cs.opacity : 0, isNew: window.__packAnim ? window.__packAnim.state().isNew : null };
});
out.popBadge = pop;
check(pop.isNew === isNewDraw && (isNewDraw ? (pop.has && pop.on && pop.badge === '获得新鱼' && pop.opacity > 0.5) : !pop.has), '弹出卡片时应仅在抽出此前未拥有的新鱼时显示「获得新鱼」标签（重复鱼不显示）', pop);
await page.screenshot({ path: 'shots/online-anim-pop.png' });
// 跳过（skip 等价点击画面）→ 进入揭晓页；采样器在交棒前就绪，避免漏掉经验条最初几格
await startXpSample(page);
await page.evaluate(() => window.__packAnim.skip());
await page.waitForSelector('#v-reveal.on', { timeout: 8000 });
// 交棒同一帧：卡面 + 「获得新鱼」+「收好卡片」按钮 + 经验反馈应同时出现（无先后延迟）
const handoff = await page.evaluate(() => {
  const rv = document.getElementById('v-reveal');
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  const card = rv.querySelector('#cardSlot .card.card-v15');
  const img = rv.querySelector('#cardSlot .card.card-v15 img.face');
  const btn = document.getElementById('btnNext');
  const bcs = btn ? getComputedStyle(btn) : null;
  const br = btn ? btn.getBoundingClientRect() : null;
  const tag = rv.querySelector('.rv-tag');
  const tcs = tag ? getComputedStyle(tag) : null;
  const g = document.getElementById('gain');
  const gcs = g ? getComputedStyle(g) : null;
  const btns = rv.querySelector('.btns');
  return {
    viewOn: rv.classList.contains('on'),
    cardNow: !!card && !!img && /^assets\/cards\/[a-z-]+\.png$/.test(img.getAttribute('src') || ''),
    btnNow: !!btn && bcs.display !== 'none' && bcs.visibility !== 'hidden' && parseFloat(bcs.opacity) > 0.5 && Math.round(br.width / sc) === 210 && br.height > 30,
    btnCenterOk: !!br && Math.abs((br.left + br.width / 2) / sc - 180) <= 1,
    tagNow: !!tag && tcs.display !== 'none' && parseFloat(tcs.opacity) > 0.5 && tag.textContent.trim() === '获得新鱼',
    gainNow: !!g && !g.classList.contains('empty') && gcs.visibility !== 'hidden' && gcs.display !== 'none',
    btnsAnim: btns ? getComputedStyle(btns).animationName : '',
    ambient: document.getElementById('gachaFx').classList.contains('ambient'),
    noNew: rv.classList.contains('no-new'),
    isNew: window.__packAnim ? window.__packAnim.state().isNew : null,
  };
});
out.handoff = handoff;
check(handoff.viewOn && handoff.cardNow && handoff.btnNow && handoff.btnCenterOk && handoff.gainNow && handoff.ambient && handoff.btnsAnim === 'rvIn' && handoff.isNew === isNewDraw && (isNewDraw ? (handoff.tagNow && !handoff.noNew) : (!handoff.tagNow && handoff.noNew === true)), '卡面落定后揭示页应在同一帧显示卡面 + 收好卡片按钮 + 经验反馈；仅新鱼同帧显示「获得新鱼」标签，重复鱼不显示', handoff);
await page.waitForFunction(() => {
  const fx = document.getElementById('gachaFx');
  const rv = document.getElementById('v-reveal');
  return fx.classList.contains('on') && fx.classList.contains('ambient') && !!document.querySelector('#gachaFx canvas.gacha-canvas') && rv.classList.contains('fx-bg');
}, null, { timeout: 5000 }).catch(() => {});
await page.waitForFunction(() => {
  const img = document.querySelector('#v-reveal .card.card-v15 img.face');
  if (!img) return false;
  const r = img.getBoundingClientRect();
  return img.complete && img.naturalWidth === 300 && Math.abs(r.width - 300) < 1.5 && Math.abs(r.height - 412) < 1.5;
}, null, { timeout: 8000 }).catch(() => {});
const revXpAnim = await finishXpSample(page);
out.revealXpAnim = revXpAnim;
const rev = await page.evaluate(() => {
  const v = document.getElementById('v-reveal');
  const img = v.querySelector('.card.card-v15 img.face');
  const card = v.querySelector('.card');
  const r = img ? img.getBoundingClientRect() : null;
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  const cardCs = card ? getComputedStyle(card) : null;
  const btn = document.getElementById('btnNext');
  const br = btn ? btn.getBoundingClientRect() : null;
  const bcs = btn ? getComputedStyle(btn) : null;
  return {
    view: v.classList.contains('on'), fxOn: document.getElementById('gachaFx').classList.contains('on'),
    fxAmbient: document.getElementById('gachaFx').classList.contains('ambient'),
    fxBg: v.classList.contains('fx-bg'),
    fxPointer: getComputedStyle(document.getElementById('gachaFx')).pointerEvents,
    badgeOn: (() => { const b = document.querySelector('#gachaFx .ga-badge'); return !!(b && b.classList.contains('on')); })(),
    cardCls: card?.className || '', rar: card?.dataset.r || '',
    alt: img ? img.getAttribute('alt') : '',
    src: img ? img.getAttribute('src') : '', nat: img ? [img.naturalWidth, img.naturalHeight] : null,
    rect: r ? [Math.round(r.x / sc), Math.round(r.y / sc), Math.round(r.width / sc), Math.round(r.height / sc)] : null,
    animName: cardCs ? cardCs.animationName : '', cardTransform: cardCs ? cardCs.transform : '',
    btnRect: br ? [Math.round(br.x / sc), Math.round(br.y / sc), Math.round(br.width / sc), Math.round(br.height / sc)] : null,
    btnIn: br ? br.top >= 0 && br.bottom <= innerHeight && br.left >= 0 && br.right <= innerWidth : false,
    btnFs: (() => { const t = btn?.querySelector('.pb-txt'); return t ? parseFloat(getComputedStyle(t).fontSize) : 0; })(),
    btnColor: (() => { const t = btn?.querySelector('.pb-txt'); return t ? getComputedStyle(t).color : ''; })(),
    btnBg: (() => { const f = btn?.querySelector('.pb-field'); return f ? getComputedStyle(f).backgroundColor : ''; })(),
    btnLayers: btn ? btn.querySelectorAll('.pb-l').length : 0,
    btnField: !!(btn && btn.querySelector('.pb-field')), btnIco: !!(btn && btn.querySelector('.pb-ico')),
    btnClip: (() => { const d = btn?.querySelector('.pb-deep'); return d ? (getComputedStyle(d).clipPath || '') : ''; })(),
    btnGeom: (() => {
      if (!btn) return null;
      const deep = btn.querySelector('.pb-deep'), mid = btn.querySelector('.pb-mid'), hi = btn.querySelector('.pb-hi'), fld = btn.querySelector('.pb-field');
      if (!deep || !mid || !hi || !fld) return null;
      const r0 = deep.getBoundingClientRect();
      const ins = (e) => Math.round((e.getBoundingClientRect().top - r0.top) / sc);
      return {
        midInset: ins(mid), hiInset: ins(hi), fieldInset: ins(fld),
        fieldW: Math.round(fld.getBoundingClientRect().width / sc), fieldH: Math.round(fld.getBoundingClientRect().height / sc),
        midShadow: getComputedStyle(mid).boxShadow, fieldShadow: getComputedStyle(fld).boxShadow,
        deepClip: (getComputedStyle(deep).clipPath || '').slice(0, 100), fieldClip: (getComputedStyle(fld).clipPath || '').slice(0, 100),
        fieldBgSize: getComputedStyle(fld).backgroundSize, shine: btn.querySelectorAll('.pb-shine').length,
      };
    })(),
    btnCount: v.querySelectorAll('.btns .btn').length, peek: !!document.getElementById('btnPeek'),
    packN: document.getElementById('packN')?.textContent || '', dexN: document.getElementById('dexN')?.textContent || '',
    ownedCount: Object.keys(window.__ui.S.owned).length, opened: window.__ui.S.opened,
    ownedTotal: Object.values(window.__ui.S.owned).reduce((a, b) => a + b, 0),
    lv: document.getElementById('lvN')?.textContent || '',
    xpTxt: document.getElementById('xpTxt')?.textContent || '',
    fillW: Math.round((document.getElementById('xpFill')?.getBoundingClientRect().width) || 0),
    barW: document.querySelector('#topbar .xp-bar')?.clientWidth || 0,
    gainXp: document.getElementById('gainXp')?.textContent || '',
    gainLv: document.getElementById('gainLv')?.textContent || '',
    gainLvOn: !!document.getElementById('gainLv')?.classList.contains('on'),
    dexFill: document.getElementById('dexFill')?.style.width || '',
    faceFilter: (() => { const im = v.querySelector('.card.card-v15 img.face'); return im ? getComputedStyle(im).filter : ''; })(),
    rvTag: (() => { const t = v.querySelector('.rv-tag'); if (!t) return null; const cs = getComputedStyle(t); const tr = t.getBoundingClientRect(); return { text: t.textContent.trim(), display: cs.display, opacity: +cs.opacity, top: Math.round(tr.top / sc) }; })(),
    btnAnim: (() => { const b = v.querySelector('.btns'); return b ? getComputedStyle(b).animationName : ''; })(),
  };
});
out.reveal = rev;
check(rev.view, '未切到 v-reveal', rev);
check(/card-v15/.test(rev.cardCls) && /^assets\/cards\/[a-z-]+\.png$/.test(rev.src), '揭示卡面应为 v15 卡 PNG', rev);
check(rev.nat && rev.nat[0] === 300 && rev.nat[1] === 412, '卡面图原始尺寸应为 300×412', rev.nat);
check(rev.rect && rev.rect[0] === 30 && rev.rect[1] === 96 && rev.rect[2] === 300 && rev.rect[3] === 412, '揭示卡面应落在六镜动画落定位置 (30,96,300,412)（360×640 网格，顶栏与底部导航之间居中）', rev.rect);
check(rev.animName === 'none' && rev.cardTransform === 'none', '揭示卡面不应再次播放入场浮出动画（cardIn）', { animName: rev.animName, transform: rev.cardTransform });
check(!rev.peek && rev.btnCount === 1, '揭示页应仅保留「收好卡片」按钮（查看卡片已删除）', { peek: rev.peek, btnCount: rev.btnCount });
check(rev.btnRect && rev.btnRect[2] === 210 && rev.btnRect[3] === 46 && Math.abs(rev.btnRect[0] + rev.btnRect[2] / 2 - 180) <= 1 && rev.btnIn, '「收好卡片」按钮应为 210×46 并居中在屏内', { rect: rev.btnRect, in: rev.btnIn });
check(rev.btnFs === 24 && rev.btnColor === 'rgb(255, 249, 232)' && rev.btnBg === 'rgb(16, 57, 92)', '「收好卡片」按钮应为深海蓝卡框面板（#10395c）+ 奶白 24px 字', { fs: rev.btnFs, color: rev.btnColor, bg: rev.btnBg });
check(rev.btnLayers === 3 && rev.btnField && rev.btnIco && /^polygon\(12px 0(px)?,/.test(rev.btnClip || ''), '「收好卡片」按钮应与「开启卡包」同风格：三层八边形 2px 颗粒阶梯切角（12/10/6/4px）+ 面板 + 迷你卡框徽', { layers: rev.btnLayers, field: rev.btnField, ico: rev.btnIco, clip: (rev.btnClip || '').slice(0, 40) });
check(rev.btnGeom && rev.btnGeom.midInset === 2 && rev.btnGeom.hiInset === 6 && rev.btnGeom.fieldInset === 8 && rev.btnGeom.fieldW === 194 && rev.btnGeom.fieldH === 30 && rev.btnGeom.fieldBgSize === '8px 8px' && / 3px 0px 0px 0px inset/.test(rev.btnGeom.midShadow) && /0px 0px 0px 2px inset/.test(rev.btnGeom.fieldShadow) && rev.btnGeom.shine === 0, '「收好卡片」按钮边框应同步加粗（inset 2/6/8、3px 浮雕高光、2px 内亮线、8px 大颗粒点阵；仅开启卡包按钮带反光层）', rev.btnGeom);
check(brightOf(rev.faceFilter) > 1.02 && satOf(rev.faceFilter) >= 1, '揭示页卡面应微提明（brightness>1.02），使核心画面更突出', rev.faceFilter);
check(rev.fxOn && rev.fxAmbient && rev.fxBg && rev.fxPointer === 'none' && !rev.badgeOn, '揭示页背后应继续播放背景动效：画布保留待机、透明底、不拦点击、动画层标签已交接', { fxOn: rev.fxOn, fxAmbient: rev.fxAmbient, fxBg: rev.fxBg, fxPointer: rev.fxPointer, badgeOn: rev.badgeOn });
check(rev.rvTag && rev.rvTag.text === '获得新鱼' && (isNewDraw ? (rev.rvTag.display !== 'none' && rev.rvTag.opacity > 0.9 && rev.rvTag.top === 72) : rev.rvTag.display === 'none'), isNewDraw ? '揭示页「获得新鱼」标签应在卡面上方原位显示（与原动画标签同一位置，落定后不消失）' : '重复鱼揭示页不应显示「获得新鱼」标签（.no-new 隐藏）', rev.rvTag);
check(rev.btnAnim === 'rvIn', '揭示页 收好卡片按钮 / 标签 / 经验反馈应使用统一入场动画 rvIn（与卡面同帧出现）', rev.btnAnim);
const isNewRev = rev.ownedCount > bootOwned;
const rGain = XPB[animState.rarity] || XPB[1];
const rXp = applyXp(1, 0, rGain);
const rNeed = needFn(rXp.lv);
const expectPacksAfterOpen = 8 - 1 + (isNewRev ? 1 : 0) + rXp.levels * XPREW;
check(rev.packN === String(expectPacksAfterOpen), '开包即结算：卡包数应为 8-1(+新鱼返1)+升级奖励(每级 2 包)', { packN: rev.packN, isNewRev, levels: rXp.levels, expect: expectPacksAfterOpen });
check(rev.opened === 1 && rev.ownedTotal === 5, '开包即结算：揭示页显示时已写入 opened=1 且 owned 总数=5（不依赖点收好卡片）', { opened: rev.opened, ownedTotal: rev.ownedTotal });
check(rev.lv === String(rXp.lv) && rev.xpTxt === rXp.xp + '/' + rNeed && rev.fillW === Math.round((rev.barW - 6) * rXp.xp / rNeed) && rev.barW > 200, '开包后顶栏等级经验条应立即按稀有度经验刷新（等级/数值/进度条像素宽）', { lv: rev.lv, xpTxt: rev.xpTxt, fillW: rev.fillW, barW: rev.barW, rGain, rXp, rNeed });
check(rev.gainXp === '经验 +' + rGain && (rXp.levels > 0 ? (rev.gainLv === '升级 Lv.' + rXp.lv + ' · 卡包 +' + rXp.levels * XPREW && rev.gainLvOn) : (rev.gainLv === '' && !rev.gainLvOn)), '揭示页应显示经验获得与升级奖励反馈标签（升级时显示 升级 Lv.N · 卡包 +X）', { gainXp: rev.gainXp, gainLv: rev.gainLv, gainLvOn: rev.gainLvOn, rGain, rXp });
check(revXpAnim && revXpAnim.sawAnim && revXpAnim.widths.length >= 3 && new Set(revXpAnim.widths).size >= 3, '经验提升应播放像素进度条增长动画（逐格推进，不直接跳到目标）', revXpAnim && { n: revXpAnim.widths.length, widths: revXpAnim.widths.slice(0, 8) });
check(revXpAnim && (rXp.levels > 0 ? (revXpAnim.sawLvup && revXpAnim.sawLvFx && revXpAnim.lvFxWord === '升级！Lv.' + rXp.lv) : (!revXpAnim.sawLvFx && !revXpAnim.sawLvup)), '升级瞬间应触发经验条金光 + 像素粒子 + 「升级！Lv.N」字牌（未升级不触发）', revXpAnim && { lvup: revXpAnim.sawLvup, lvFx: revXpAnim.sawLvFx, word: revXpAnim.lvFxWord, levels: rXp.levels, lv: rXp.lv });
check(rev.dexFill === pct(rev.ownedCount, 50), '图鉴进度条应即时刷新', rev.dexFill);
check(animState && rev.src.endsWith('/' + animState.fish + '.png') && rev.rar === String(animState.rarity), '揭晓卡面应与动画抽中的鱼一致', { fish: animState && animState.fish, rar: rev.rar, src: rev.src });
check(animState && rev.alt === res.zh[animState.fish], '揭晓卡面中文名应与动画鱼一致', { alt: rev.alt, fish: animState && animState.fish });
await page.screenshot({ path: 'shots/online-reveal.png' });
// 落定后背景动效持续：待机中画布像素哈希继续变化、时间推进
const ambHash = () => page.evaluate(() => {
  const cv = document.querySelector('#gachaFx canvas.gacha-canvas');
  const st = window.__packAnim ? window.__packAnim.state() : null;
  let h = 0;
  if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 0; i < d.length; i += 4 * 53) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; }
  return { h, t: st ? st.t : 0, ambient: st ? !!st.ambient : false, stopped: st ? !!st.stopped : null };
});
const ambA = await ambHash();
await sleep(650);
const ambB = await ambHash();
out.ambient = { a: ambA, b: ambB };
check(ambA.ambient && ambB.ambient && !ambA.stopped && !ambB.stopped && ambB.t > ambA.t && ambB.h !== ambA.h, '落定后背景动效应持续播放（待机中画布仍在变化，未突然消失）', out.ambient);

// ── 4) 收好卡片 → 停止背景动效 / 图鉴 50 格 ──
await page.click('#btnNext');
await sleep(600);
const afterCollect = await page.evaluate(() => ({
  view: document.querySelector('.view.on')?.id || '',
  fxOn: document.getElementById('gachaFx').classList.contains('on'),
  fxCanvas: !!document.querySelector('#gachaFx canvas'),
  fxAmbient: document.getElementById('gachaFx').classList.contains('ambient'),
  revealFxBg: document.getElementById('v-reveal').classList.contains('fx-bg'),
  stopped: window.__packAnim ? window.__packAnim.state().stopped : null,
  ownedTotal: Object.values(window.__ui.S.owned).reduce((a, b) => a + b, 0),
  opened: window.__ui.S.opened,
}));
out.afterCollect = afterCollect;
check(afterCollect.view === 'v-pack' && !afterCollect.fxOn && !afterCollect.fxCanvas && !afterCollect.fxAmbient && !afterCollect.revealFxBg && afterCollect.stopped === true, '点「收好卡片」后应停止并清理背景动效', afterCollect);
check(afterCollect.ownedTotal === 5 && afterCollect.opened === 1, '点「收好卡片」不应再次结算（开包即结算：owned 总数仍 5 / opened 仍 1）', { ownedTotal: afterCollect.ownedTotal, opened: afterCollect.opened });
// ── 3.5) 稀有度差异（确定性 demo，不改存档）：动画复杂度 / 动效强度 / 卡面环绕光效按 R→SR→SSR→UR 递增 ──
const rarityDemo = {};
for (const rar of [1, 2, 3, 4]) {
  const tag = ['', 'R', 'SR', 'SSR', 'UR'][rar];
  const fishId = await page.evaluate(async (rar) => {
    const m = await import('./data.js');
    const f = m.FISH.find((x) => x.rarity === rar);
    window.__ui.seqDemo(f.id);
    return f.id;
  }, rar);
  await page.waitForFunction((rar) => { const a = window.__packAnim; return !!a && a.state().rarity === rar && !a.state().stopped && a.meta.tier === rar; }, rar, { timeout: 8000 }).catch(() => {});
  await sleep(90);
  const d = await page.evaluate(() => {
    const a = window.__packAnim;
    const seekRes = a.seek(a.state().total);
    const meta = { ...a.meta };
    const cv = document.querySelector('#gachaFx canvas.gacha-canvas');
    const ctx = cv.getContext('2d');
    const cardTop = 96;
    const band = (x0, y0, x1, y1) => {
      const im = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      let h = 0, bright = 0;
      for (let i = 0; i < im.length; i += 4) {
        h = (h * 31 + im[i] * 3 + im[i + 1] * 5 + im[i + 2] * 7) >>> 0;
        if (im[i] + im[i + 1] + im[i + 2] > 330) bright++;
      }
      return { h, bright };
    };
    const bs = [band(0, cardTop, 30, cardTop + 412), band(330, cardTop, 360, cardTop + 412), band(30, 70, 330, cardTop), band(30, cardTop + 412, 330, 594)];
    return { meta, phase: seekRes.phase, hash: bs.map((b) => b.h).join('-'), bright: bs.reduce((s, b) => s + b.bright, 0) };
  });
  rarityDemo[tag] = { fish: fishId, tier: d.meta.tier, aura: d.meta.aura, rays: d.meta.rays, rings: d.meta.rings, halo: d.meta.halo, orbit: d.meta.orbit, sparks: d.meta.sparks, corners: d.meta.corners, confetti: d.meta.confetti, phase: d.phase, hash: d.hash, bright: d.bright };
  await sleep(300);   // 冻结帧上等「获得新鱼」标签 gaPop 动画走完再截图（画面仍是 3.06s 落定帧）
  await page.screenshot({ path: `shots/online-rarity-${tag.toLowerCase()}.png` });
  await page.evaluate(() => window.__ui.showView('pack'));
  await sleep(180);
  const cleaned = await page.evaluate(() => ({ fxOn: document.getElementById('gachaFx').classList.contains('on'), view: document.querySelector('.view.on')?.id || '' }));
  rarityDemo[tag].cleaned = cleaned.fxOn === false && cleaned.view === 'v-pack';
}
out.rarityDemo = rarityDemo;
const rd = rarityDemo;
const rdTags = ['R', 'SR', 'SSR', 'UR'];
check(rdTags.every((t) => rd[t] && rd[t].cleaned && rd[t].phase === 'hold'), '稀有度差异 demo 清理或落定帧异常', Object.fromEntries(rdTags.map((t) => [t, { cleaned: rd[t] && rd[t].cleaned, phase: rd[t] && rd[t].phase }])));
check(rd.R.tier === 1 && rd.SR.tier === 2 && rd.SSR.tier === 3 && rd.UR.tier === 4 && new Set(rdTags.map((t) => rd[t].aura)).size === 4, '四种稀有度应有不同等级与不同环绕光效主题（mist / ring / gold / prism）', rdTags.map((t) => [t, rd[t].tier, rd[t].aura]));
check(rd.R.rays === 0 && rd.SR.rays === 8 && rd.SSR.rays === 12 && rd.UR.rays === 16, '放射光应随稀有度递增（R 无 / SR 8 / SSR 12 / UR 16）', rdTags.map((t) => rd[t].rays));
check(rd.R.halo < rd.SR.halo && rd.SR.halo < rd.SSR.halo && rd.SSR.halo < rd.UR.halo && rd.R.rings < rd.SR.rings && rd.SR.rings < rd.SSR.rings && rd.SSR.rings < rd.UR.rings && rd.R.orbit < rd.SR.orbit && rd.SR.orbit <= rd.SSR.orbit && rd.SSR.orbit < rd.UR.orbit && rd.R.sparks < rd.SR.sparks && rd.SR.sparks < rd.SSR.sparks && rd.SSR.sparks < rd.UR.sparks && rd.R.corners === 0 && rd.SSR.corners === 4 && rd.UR.corners === 8 && rd.R.confetti === 0 && rd.UR.confetti === 16, '卡面环绕光效层次（光晕圈 / 冲击环 / 轨道光点 / 星屑 / 角星 / 彩纸）应随稀有度递增', rdTags.map((t) => ({ t, halo: rd[t].halo, rings: rd[t].rings, orbit: rd[t].orbit, sparks: rd[t].sparks, corners: rd[t].corners, confetti: rd[t].confetti })));
check(rd.R.bright < rd.SR.bright && rd.SR.bright < rd.SSR.bright && rd.SSR.bright < rd.UR.bright, '卡面外侧环绕带高亮像素数应随稀有度增强（动效强度递增）', rdTags.map((t) => [t, rd[t].bright]));
check(new Set(rdTags.map((t) => rd[t].hash)).size === 4, '四种稀有度卡面外侧环绕光效的像素画面应互不相同', rdTags.map((t) => rd[t].hash));
await page.click('#nav button[data-v="dex"]');
await sleep(900);
const dex = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('#dex .dx')];
  const first = cells[0];
  const th = first?.querySelector('.th15 img');
  const r = th ? th.getBoundingClientRect() : null;
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  return {
    view: document.getElementById('v-dex').classList.contains('on'),
    viewBg: getComputedStyle(document.getElementById('v-dex')).backgroundColor,
    total: cells.length, owned: cells.filter((c) => !c.classList.contains('lock')).length,
    firstSrc: th ? th.getAttribute('src') : '', firstNat: th ? [th.naturalWidth, th.naturalHeight] : null,
    firstRect: r ? [Math.round(r.x / sc), Math.round(r.y / sc), Math.round(r.width / sc), Math.round(r.height / sc)] : null,
    cols: getComputedStyle(document.getElementById('dex')).gridTemplateColumns.split(' ').length,
    dxTop: Math.round(document.getElementById('v-dex').getBoundingClientRect().top / sc),
    firstBg: first ? getComputedStyle(first).backgroundColor : '', firstBorder: first ? parseFloat(getComputedStyle(first).borderTopWidth) || 0 : null,
    firstPadL: first ? parseFloat(getComputedStyle(first).paddingLeft) || 0 : null,
    hudDex: document.getElementById('dexN')?.textContent || '', dexTot: document.getElementById('dexTot')?.textContent || '',
    dexFill: document.getElementById('dexFill')?.style.width || '',
    hudPack: document.getElementById('packN')?.textContent || '',
    names: document.querySelectorAll('#dex .dx .nm, #dex .dx .lt').length,
    thumbFilter: first ? getComputedStyle(first.querySelector('.th15 img')).filter : '',
    cellText: first ? (first.textContent || '').trim() : '',
    cellH: first ? Math.round(first.getBoundingClientRect().height / sc) : 0,
  };
});
out.dex = dex;
check(dex.view, '未切到图鉴', dex);
check(dex.total === 50, '图鉴格数应为 50', dex.total);
check(dex.owned >= bootOwned, '收好卡片后图鉴已获得数不应减少', { before: bootOwned, after: dex.owned });
check(dex.owned === bootOwned || dex.owned === bootOwned + 1, '收好卡片后图鉴应 +0（重复）或 +1（新鱼）', { before: bootOwned, after: dex.owned });
check(dex.hudDex === String(dex.owned) && dex.dexTot === '/50', '顶栏图鉴计数应与图鉴已获得一致（当前值 + /总数）', { hud: dex.hudDex, tot: dex.dexTot, owned: dex.owned });
check(dex.dexFill === pct(dex.owned, 50), '图鉴进度条宽度应与已获得数一致', dex.dexFill);
check(dex.hudPack === String(expectPacksAfterOpen), '卡包数应随新鱼返包与升级奖励结算', { hudPack: dex.hudPack, expect: expectPacksAfterOpen });
check(/^assets\/thumbs\/[a-z-]+\.png$/.test(dex.firstSrc) && dex.firstNat[0] === 68 && dex.firstNat[1] === 92, '图鉴缩略应为 v15 68×92 PNG', dex);
check(dex.cols === 4, '图鉴应为 4 列', dex.cols);
check(dex.firstBg === 'rgba(0, 0, 0, 0)' && dex.firstBorder === 0 && dex.firstPadL === 0, '图鉴卡片不应再垫底色块/边框/内边距（裸卡相邻排列）', { bg: dex.firstBg, border: dex.firstBorder, pad: dex.firstPadL });
check(dex.dxTop >= 70, '图鉴首排不应被顶栏遮挡（顶部应 ≥ 70 逻辑像素）', dex.dxTop);
check(dex.firstRect && dex.firstRect[0] === 26 && dex.firstRect[1] === 78 && dex.firstRect[2] === 68 && dex.firstRect[3] === 92, '图鉴缩略显示尺寸应为 68×92（1:1 颗粒，首卡 26,78）', dex.firstRect);
check(brightOf(dex.thumbFilter) > 1.02, '图鉴缩略卡应微提明（brightness>1.02）', dex.thumbFilter);
check(dex.names === 0 && dex.cellText === '' && dex.cellH === 92, '图鉴卡片下方不应再显示鱼类名称/拉丁名（卡片外无文字）', { names: dex.names, text: dex.cellText, h: dex.cellH });
check(dex.viewBg === 'rgba(0, 0, 0, 0)', '图鉴视图应为透明底，与抽卡页共用同一全屏像素底图', dex.viewBg);
const dexName = await page.evaluate(async () => {
  const im = new Image(); im.src = 'assets/thumbs/paracheirodon-innesi.png';
  await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 59, c.width, 24).data;
  let bright = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225 && d[i + 3] > 200) bright++;
  return { w: c.width, h: c.height, bright };
});
out.dexThumbName = dexName;
check(dexName.w === 68 && dexName.h === 92 && dexName.bright >= 60, '图鉴缩略卡名牌内应绘制鱼种中文名（白色文字像素≥60；卡片下方仍无文字）', dexName);
// 自定义像素滚动条（图鉴纵向）：可见、滑块按比例、滚动时跟随移动
const sbA = await page.evaluate(() => { const b = document.getElementById('dexSb'); const t = b ? b.querySelector('.pxsb-thumb') : null; const trk = b ? b.querySelector('.pxsb-track') : null; const tr = trk ? trk.getBoundingClientRect() : null; const r = t ? t.getBoundingClientRect() : null; return b && r && tr ? { off: b.classList.contains('off'), trackW: Math.round(tr.width), thumbW: Math.round(r.width), thumbH: Math.round(r.height), thumbTop: Math.round(r.top), trackClip: (getComputedStyle(trk).clipPath || '').slice(0, 44), thumbClip: (getComputedStyle(t).clipPath || '').slice(0, 44) } : null; });
await page.evaluate(() => { document.getElementById('dex').scrollTop = 150; });
await sleep(180);
const sbB = await page.evaluate(() => { const t = document.querySelector('#dexSb .pxsb-thumb'); const r = t.getBoundingClientRect(); return { top: Math.round(r.top), tf: t.style.transform }; });
out.pxscroll = { dex: { a: sbA, b: sbB } };
check(sbA && !sbA.off && sbA.trackW === 6 && sbA.thumbW === 4 && sbA.thumbH >= 16 && sbA.thumbH < 556, '图鉴应显示像素风纵向滚动条（6px 胶囊轨道 + 4px 按比例滑块）', sbA);
check(sbA && /^polygon\(2px 0(px)?, 4px 0(px)?/.test(sbA.trackClip || '') && /^polygon\(1px 0(px)?, 3px 0(px)?/.test(sbA.thumbClip || ''), '纵向像素滚动条两端应倒圆角（轨道 3 阶胶囊、滑块 1 阶收圆）', { trackClip: sbA && sbA.trackClip, thumbClip: sbA && sbA.thumbClip });
check(sbB.top > sbA.thumbTop && /translateY\(/.test(sbB.tf), '图鉴滚动后像素滚动条滑块应跟随移动', { a: sbA, b: sbB });
await page.evaluate(() => { document.getElementById('dex').scrollTop = 0; });
await sleep(150);
await page.screenshot({ path: 'shots/online-dex.png' });

// ── 5) 水族箱视图 ──
await page.click('#nav button[data-v="tank"]');
await sleep(1800);
const tank = await page.evaluate(() => {
  const cv = document.getElementById('view');
  const r = cv ? cv.getBoundingClientRect() : null;
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  const chip = document.querySelector('.fishchip .thumb canvas');
  const cr = chip ? chip.getBoundingClientRect() : null;
  return {
    view: document.getElementById('v-tank').classList.contains('on'),
    bar: document.querySelectorAll('#tankBar > *').length,
    cvBuf: cv ? [cv.width, cv.height] : null,
    cvRect: r ? [r.left, r.top, r.width, r.height].map((v) => Math.round(v / sc)) : null,
    chipRect: cr ? [cr.width / sc, cr.height / sc].map((v) => Math.round(v)) : null,
    card: (() => {
      const c = document.querySelector('.fishchip'); if (!c) return null;
      const base = c.querySelector('.fc-base'); const th = c.querySelector('.thumb'); const bar = document.getElementById('tankBar');
      const chips = [...document.querySelectorAll('.fishchip')]; const last = chips[chips.length - 1];
      const on = c.querySelector('.fishchip.on') || c; const anyRb = c.querySelector('.rb b');
      const onNm = on ? on.querySelector('.nm') : null; const tick = on ? on.querySelector('.tick') : null; const cnt = document.getElementById('tankCnt');
      const gcs = (e) => (e ? getComputedStyle(e) : null);
      // 临时把最后一张卡切到未选中态，读取变灰滤镜/原色名牌/隐藏勾选钉，读完立即还原
      const wasOn = last.classList.contains('on'); last.classList.remove('on');
      const offFilter = getComputedStyle(last).filter; const offPlate = getComputedStyle(last.querySelector('.nm')).backgroundColor; const offTick = getComputedStyle(last.querySelector('.tick')).opacity;
      if (wasOn) last.classList.add('on');
      return { w: Math.round(c.getBoundingClientRect().width / sc), h: Math.round(c.getBoundingClientRect().height / sc), baseClip: base ? (gcs(base).clipPath || '') : '', rimShadow: c.querySelector('.fc-rim') ? gcs(c.querySelector('.fc-rim')).boxShadow : '', thumbBg: th ? gcs(th).backgroundColor : '', thumbImg: th ? gcs(th).backgroundImage : '', thumbBorder: th ? (gcs(th).borderTopWidth + ' ' + gcs(th).borderTopColor) : '', thumbShadow: th ? gcs(th).boxShadow : '', onPlate: onNm ? gcs(onNm).backgroundColor : '', onFilter: gcs(on).filter, offFilter, offPlate, offTick, rbTxt: anyRb ? anyRb.textContent.trim() : '', rbBg: anyRb ? gcs(anyRb).backgroundColor : '', fac: document.querySelectorAll('.fishchip .fac').length, barBg: bar ? gcs(bar).backgroundColor : '', barFilter: bar ? gcs(bar).filter : '', tickOn: tick ? gcs(tick).opacity : '', cntColor: cnt ? gcs(cnt).color : '' };
    })(),
    barSb: (() => { const b = document.getElementById('tankSb'); const t = b ? b.querySelector('.pxsb-thumb') : null; const trk = b ? b.querySelector('.pxsb-track') : null; const tr = trk ? trk.getBoundingClientRect() : null; const r = t ? t.getBoundingClientRect() : null; return b && r && tr ? { off: b.classList.contains('off'), trackW: Math.round(tr.width), trackH: Math.round(tr.height), thumbW: Math.round(r.width), thumbH: Math.round(r.height), trackClip: (getComputedStyle(trk).clipPath || '').slice(0, 44), thumbClip: (getComputedStyle(t).clipPath || '').slice(0, 44) } : null; })(),
    speeds: (window.__scene && typeof window.__scene.speeds === 'function') ? window.__scene.speeds() : null,
    display: (window.__scene && typeof window.__scene.display === 'function') ? window.__scene.display() : null,
    err: (document.getElementById('err')?.textContent || '').slice(0, 160),
  };
});
out.tank = tank;
check(tank.view && tank.bar >= 1, '水族箱视图异常', tank);
check(tank.cvBuf && tank.cvBuf[0] === 360 && tank.cvBuf[1] === 640 && tank.cvRect && tank.cvRect[0] === 0 && tank.cvRect[1] === 0 && tank.cvRect[2] === 360 && tank.cvRect[3] === 640, '水族箱画布应为 360×640 并 1:1 铺满逻辑画布（不再出现缩小/压扁）', tank);
check(tank.chipRect && tank.chipRect[0] === 84 && tank.chipRect[1] === 52, '底栏鱼缩略画布应为 84×52（与整站同网格）', tank.chipRect);
const tc = tank.card || {};
check(tc.w === 84 && tc.h === 100 && (tc.baseClip || '').includes('evenodd') && (tc.baseClip || '').includes('5px 5px') && (tc.baseClip || '').includes('79px 57px') && /0px 2px 0px 0px inset/.test(tc.rimShadow || '') && tc.thumbBorder === '2px rgb(23, 50, 90)' && tc.thumbBg === 'rgb(140, 186, 221)' && /linear-gradient/.test(tc.thumbImg || '') && (tc.thumbImg || '').includes('rgb(178, 212, 238)') && (tc.thumbImg || '').includes('rgb(83, 135, 184)') && alphaOf(tc.barBg) > 0.05 && alphaOf(tc.barBg) <= 0.4 && tc.barFilter === 'none', '水族箱底栏鱼卡应为 84×100 图鉴卡面风格迷你卡（切角外框 evenodd 挖空鱼窗），鱼窗背景应回退为与图鉴一致的不透明 4 段色阶（R 蓝 #b2d4ee→#5387b8）+ 2px 暗边 + 2px 亮线，底栏不压暗', tc);
check(tc.onPlate === 'rgb(79, 128, 174)' && ['rgb(79, 128, 174)', 'rgb(153, 162, 192)', 'rgb(214, 168, 58)', 'rgb(200, 94, 148)'].includes(tc.offPlate) && tc.rbTxt === 'R' && tc.rbBg === 'rgb(63, 152, 224)' && tc.fac === 0 && tc.tickOn === '1' && !/grayscale/.test(tc.onFilter || '') && /grayscale[(]1[)]/.test(tc.offFilter || '') && /brightness[(]0.82[)]/.test(tc.offFilter || '') && tc.offTick === '0' && lumOf(tc.cntColor) >= 600, '鱼卡颜色应跟随稀有度：选中保持原色（R 名牌 #4f80ae，不再被珊瑚覆盖）+ 珊瑚勾选菱钉；未选中整卡 grayscale(1) brightness(.82) 变灰并隐藏勾选钉；底栏计数文字亮色', tc);
const barArt = await page.evaluate(async () => {
  const cv = document.querySelector('.fishchip .thumb canvas');
  if (!cv) return null;
  const im = new Image(); im.src = 'assets/barfish/paracheirodon-innesi.png';
  try { await im.decode(); } catch (e) { return null; }
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const src = g.getImageData(0, 0, c.width, c.height).data;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  const dx = Math.floor((cv.width - c.width) / 2), dy = Math.floor((cv.height - c.height) / 2);
  let opaque = 0, same = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4, j = ((dy + y) * cv.width + (dx + x)) * 4;
    if (src[i + 3] > 0) { opaque++; if (d[j] === src[i] && d[j + 1] === src[i + 1] && d[j + 2] === src[i + 2] && d[j + 3] === src[i + 3]) same++; }
  }
  let extra = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    if (x >= dx && x < dx + c.width && y >= dy && y < dy + c.height) continue;
    if (d[(y * cv.width + x) * 4 + 3] > 0) extra++;
  }
  return { buf: [cv.width, cv.height], src: [c.width, c.height], dx, dy, opaque, same, extra };
});
out.barArt = barArt;
check(barArt && barArt.buf[0] === 84 && barArt.buf[1] === 52 && barArt.src[0] === 34 && barArt.src[1] === 16 && barArt.dx === 25 && barArt.dy === 18 && barArt.opaque > 100 && barArt.same === barArt.opaque && barArt.extra === 0, '底栏鱼缩略应使用卡牌同款鱼图（红绿灯 34×16，而非 20×9 缸内精灵）按原生像素 1:1 居中绘制、不缩放（无额外绘制/无重采样）', barArt);
const dmap = tank.display || {};
const dRows = ['paracheirodon-innesi', 'carassius-auratus', 'hoplisoma-panda', 'chromobotia-macracanthus', 'pterophyllum-scalare', 'amphilophus-citrinellus', 'scleropages-formosus', 'potamotrygon-leopoldi'].map((id) => ({ id, px: dmap[id] && dmap[id].px, bw: dmap[id] && dmap[id].bodyW }));
check(Object.keys(dmap).length === 50 && dRows[0].px === 20 && dRows[1].px === 40 && dRows[2].px === 40 && dRows[3].px === 40 && dRows[4].px === 40 && dRows[5].px === 80 && dRows[6].px === 80 && dRows[7].px === 80 && dRows.every((r) => Math.abs(r.bw - r.px) <= 2), '水族箱渲染层应报告 50 种鱼的新显示长度（红绿灯 20px；金鱼/熊猫鼠/三间鼠/神仙鱼 40px；红魔鬼/龙鱼/黑白魟 80px）且可见体宽吻合', dRows);
check(tank.barSb && !tank.barSb.off && tank.barSb.trackW >= 200 && tank.barSb.trackH === 6 && tank.barSb.thumbH === 4 && tank.barSb.thumbW >= 16 && tank.barSb.thumbW < tank.barSb.trackW, '水族箱底栏应显示像素风横向滚动条（6px 胶囊轨道 + 4px 按比例滑块）', tank.barSb);
check(tank.barSb && /^polygon\(2px 0(px)?, calc\(100% - 2px\) 0(px)?/.test(tank.barSb.trackClip || '') && /^polygon\(1px 0(px)?, calc\(100% - 1px\) 0(px)?/.test(tank.barSb.thumbClip || ''), '横向像素滚动条两端应倒圆角（轨道 3 阶胶囊、滑块 1 阶收圆）', { trackClip: tank.barSb && tank.barSb.trackClip, thumbClip: tank.barSb && tank.barSb.thumbClip });
const spv = tank.speeds ? Object.values(tank.speeds) : [];
check(spv.length >= 1 && spv.every((v) => v >= 2.4) && spv.some((v) => v >= 3.0) && new Set(spv.map((v) => v.toFixed(3))).size >= 2, '缸内鱼速应整体提高且各鱼种存在细微差异', tank.speeds);
// 第二十轮：鱼群二维随机自由游动（上下前后 + 不定时变向；上下速度分量恒小于前后速度分量）
const mo1 = await page.evaluate(() => (window.__scene && typeof window.__scene.motion === 'function' ? window.__scene.motion() : null));
await sleep(2300);
const mo2 = await page.evaluate(() => (window.__scene && typeof window.__scene.motion === 'function' ? window.__scene.motion() : null));
out.tankMotion = { a: mo1, b: mo2 };
const mAll = [...(mo1 || []), ...(mo2 || [])];
check(mo1 && mo1.length >= 2 && mo2 && mo2.length === mo1.length && mAll.every((m) => Math.abs(m.vy) <= Math.abs(m.vx) * 0.5 + 0.002 && Math.abs(m.vy) < Math.abs(m.vx) && Math.abs(m.vx) <= m.spd + 0.002 && Math.abs(m.vx) >= m.spd * 0.55 - 0.002 && m.y >= m.yMin - 0.6 && m.y <= m.yMax + 0.6 && m.x >= 0 && m.x <= 360), '鱼群应二维自由游动：可向上/下/前/后及斜向移动，上/下速度分量恒小于前/后速度分量（|vy| ≤ 0.5|vx|，|vx| ∈ [0.55,1.0]×基础速度），且不越出缸体边界', { n: mo1 && mo1.length, sample: mAll.slice(0, 4) });
const mMoved = mo1 && mo2 ? mo2.filter((m, i) => mo1[i] && (Math.abs(m.x - mo1[i].x) > 0.05 || Math.abs(m.y - mo1[i].y) > 0.05)).length : 0;
const mMovedY = mo1 && mo2 ? mo2.filter((m, i) => mo1[i] && Math.abs(m.y - mo1[i].y) > 0.03).length : 0;
const mHasV = mAll.some((m) => Math.abs(m.vy) > 0.02);
const mTurned = mo1 && mo2 ? mo2.filter((m, i) => mo1[i] && (m.turns > mo1[i].turns || Math.sign(m.vx) !== Math.sign(mo1[i].vx) || Math.abs(m.vy - mo1[i].vy) > 0.01)).length : 0;
out.tankMotion.changed = { moved: mMoved, movedY: mMovedY, hasV: mHasV, turned: mTurned };
check(mMoved >= 1 && mMovedY >= 1 && mHasV && mTurned >= 1, '鱼群应发生二维位移（含纵向位移）并在不定时变换方向/速度分量', out.tankMotion.changed);
check(tank.err === '', '水族箱 err 非空', tank.err);
await page.screenshot({ path: 'shots/online-tank.png' });

// ── 6) 桌面小窗口适配回归（1366×768 @1）：整页可见、额度条/按钮可点、动画→揭晓正常 ──
const dctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
const dpage = await dctx.newPage();
const derrs = [];
dpage.on('pageerror', (e) => derrs.push('pageerror: ' + e.message));
dpage.on('console', (m) => { if (m.type() === 'error') derrs.push('console: ' + m.text()); });
await dpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await dpage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await dpage.waitForTimeout(700);
const desk = await dpage.evaluate(() => {
  const b = document.getElementById('packBtn').getBoundingClientRect();
  const q = document.getElementById('qBtn').getBoundingClientRect();
  const sc = document.getElementById('scaler').getBoundingClientRect();
  const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  const qhit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
  const pl = null;
  return {
    ready: !!window.__ready,
    scaler: [Math.round(sc.left), Math.round(sc.top), Math.round(sc.width), Math.round(sc.height)],
    btn: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)],
    quotaIn: document.getElementById('quota').getBoundingClientRect().bottom <= innerHeight && document.getElementById('quota').getBoundingClientRect().top >= 0,
    plaqueGone: !document.getElementById('poolPlaque'),
    logical: [document.getElementById('scaler').clientWidth, document.getElementById('scaler').clientHeight],
    backdrop: (() => { const b = document.getElementById('backdrop'); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { covers: r.left <= 0 && r.top <= 0 && r.width >= innerWidth - 0.5 && r.height >= innerHeight - 0.5, bg: cs.backgroundImage.includes('gradient') && !cs.backgroundImage.includes('url(') }; })(),
    qHit: qhit ? (qhit.id || qhit.className || qhit.tagName) : null,
    fitIn: sc.top >= -1 && sc.bottom <= innerHeight + 1 && sc.left >= -1 && sc.right <= innerWidth + 1,
    btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    hit: hit ? (hit.id || hit.className || hit.tagName) : null,
    scale: +(sc.width / 360).toFixed(3), k: getComputedStyle(document.getElementById('scaler')).getPropertyValue('--k').trim(), err: (document.getElementById('err')?.textContent || '').slice(0, 120),
    frame: (() => {
      const cv = document.getElementById('frameCanvas'); if (!cv) return null;
      const cs = getComputedStyle(cv); const c = cv.getContext('2d'); if (!c) return null;
      const d = c.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      const r = cv.getBoundingClientRect(); const cw = cv.width / r.width;
      const px = (x, y) => { const i = (Math.round((y - r.top) * cw) * cv.width + Math.round((x - r.left) * cw)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
      const cx = sc.left + sc.width / 2; const kk = sc.width / 360;
      const colX = Math.round((sc.left + 80 - r.left) * cw); const topRow = Math.floor((sc.top - r.top) * cw);
      let first = -1, last = -1;
      for (let y = 0; y < topRow; y++) { if (d[(y * cv.width + colX) * 4 + 3] > 0) { if (first < 0) first = y; last = y; } }
      const depth = +(((sc.top - r.top) - first / cw) / kk).toFixed(1), gap = +(((sc.top - r.top) - (last + 1) / cw) / kk).toFixed(1);
      return { w: cv.width, h: cv.height, z: cs.zIndex, pe: cs.pointerEvents, scalerZ: getComputedStyle(document.getElementById('scaler')).zIndex, painted: n, depth, gap, corner: px(sc.left - 9 * kk, sc.top - 9 * kk), top: px(cx, sc.top - 10 * kk), right: px(sc.right + 10 * kk, sc.top + sc.height / 2), inside: px(cx, sc.top + sc.height / 2), inner: px(sc.left + 80 * kk, sc.top - 6 * kk), seam: px(sc.left + 80 * kk, sc.top - 8 * kk), rim: px(sc.left + 80 * kk, sc.top - 11 * kk), edge: px(sc.left + 80 * kk, sc.top - 14.4 * kk) };
    })(),
  };
});
check(desk.ready && desk.fitIn, '桌面 1366×768 整页未完整显示（缩放溢出裁切）', desk);
check(desk.scaler[2] === 360 && desk.scaler[3] === 640 && desk.k === '1' && desk.logical[0] === 360 && desk.logical[1] === 640 && desk.backdrop && desk.backdrop.covers && desk.backdrop.bg, '桌面 1366×768 应整数 1× 等比显示 360×640 画布（比例不变）居中，四周由自绘低明度蓝色背景填满', desk);
check(desk.btnIn && desk.hit === 'packBtn', '桌面 1366×768「开启卡包」不在视口内或不可点', desk);
check(desk.quotaIn && desk.qHit === 'qBtn', '桌面 1366×768 卡包额度条/领取按钮不可见或不可点', desk);
check(desk.plaqueGone, '桌面 1366×768 仍存在已删除的卡池牌匾', desk);
check(desk.err === '', '桌面 1366×768 页面 err 非空', desk.err);
const df = desk.frame;
check(df && df.w === 1366 && df.h === 768 && df.z === '1' && df.scalerZ === '2' && df.pe === 'none' && df.painted > 6000 && df.depth === 15 && df.gap === 4 && df.corner[3] > 200 && df.corner[0] > 180 && df.top[3] > 200 && df.top[2] > 150 && df.right[3] > 200 && df.inside[3] === 0, '桌面 1366×768 画布四周应绘制像素风切角边框（外框厚度回退 r17：外扩 15px、距画布 4px 留缝、总厚 11px：多层蓝框 + 四角珊瑚菱形 + 四边中点刻度饰），且不遮挡画布内部', df);
check(df && df.inner[1] === 147 && df.inner[2] === 221 && df.seam[0] === 8 && df.seam[1] === 34 && df.seam[2] === 54 && df.rim[0] === 47 && df.rim[1] === 127 && df.rim[2] === 180 && df.edge[0] === 3 && df.edge[1] === 16 && df.edge[2] === 31, '边框分层应正确：内亮线 #3a93dd → 深槽 #082236 → 外框 #2f7fb4 → 最外墨线 #03101f', df);
await dpage.click('#packBtn');
await dpage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 }).catch(() => {});
await dpage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
await dpage.evaluate(() => window.__packAnim && window.__packAnim.seek(2.92));
await dpage.waitForTimeout(350);
await dpage.screenshot({ path: 'shots/online-desktop-pop.png' });
await dpage.evaluate(() => window.__packAnim && window.__packAnim.skip());
const deskReveal = await dpage.waitForSelector('#v-reveal.on', { timeout: 15000 }).then(async () => {
  await dpage.waitForFunction(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face');
    if (!i) return false;
    const r = i.getBoundingClientRect();
    return i.complete && i.naturalWidth === 300 && Math.abs(r.width - 300) < 2;
  }, null, { timeout: 8000 }).catch(() => {});
  await dpage.waitForTimeout(300);
  return await dpage.evaluate(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face'); const r = i.getBoundingClientRect();
    const card = document.querySelector('#v-reveal .card');
    const b = document.getElementById('btnNext').getBoundingClientRect();
    return {
      shown: true, src: i.getAttribute('src'), inVp: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      animName: getComputedStyle(card).animationName,
      btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    };
  });
}).catch(() => ({ shown: false }));
out.desktop = { ...desk, reveal: deskReveal };
check(deskReveal.shown && deskReveal.inVp && /^assets\/cards\/[a-z-]+\.png$/.test(deskReveal.src || '') && deskReveal.animName === 'none' && deskReveal.btnIn, '桌面 1366×768 开包后未进入揭晓页/卡面不在屏内/按钮出屏/卡面重复入场', deskReveal);
check(derrs.length === 0, '桌面 1366×768 存在页面错误', derrs);
await dpage.screenshot({ path: 'shots/online-desktop-reveal.png' });
await dctx.close();

// ── 7) 零卡包老存档恢复（用户实际场景）：packs=0 且无额度字段 → 引导领取 → 领取后可开包 ──
const zctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const zpage = await zctx.newPage();
const zerrs = [];
zpage.on('pageerror', (e) => zerrs.push('pageerror: ' + e.message));
zpage.on('console', (m) => { if (m.type() === 'error') zerrs.push('console: ' + m.text()); });
await zpage.addInitScript(() => {
  try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 0, opened: 5, owned: { 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1, 'betta-splendens': 1, 'carassius-auratus': 1 }, tank: { 'paracheirodon-innesi': 1 } })); } catch (e) {}
});
await zpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await zpage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await sleep(800);
const z0 = await zpage.evaluate(() => {
  const g = (id) => document.getElementById(id);
  const b = g('packBtn'); const r = b.getBoundingClientRect();
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 360;
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return {
    packN: g('packN').textContent, packSubGone: !g('packBtnSub'), panelText: (b.querySelector('.pb-field')?.textContent || '').replace(/\s+/g, ''), packCls: b.className,
    qLeft: window.__ui.S.qLeft, qAt: window.__ui.S.qAt,
    pipsOn: [...document.querySelectorAll('#qPips i')].filter((e) => e.classList.contains('on')).length,
    qDisabled: g('qBtn').disabled, quotaCls: g('quota').className, sub: g('qSub').textContent,
    packRect: [r.left, r.top, r.width, r.height].map((v) => Math.round(v / sc)), packHit: hit ? (hit.id || hit.tagName) : null,
    sPackAlert: g('sPack').classList.contains('alert'), lv: g('lvN').textContent,
    xpTxt: g('xpTxt').textContent,
    dex: g('dexN').textContent, dexTot: g('dexTot').textContent, dexFill: g('dexFill').style.width,
  };
});
out.zeroPack = { boot: z0 };
check(z0.packN === '0', '零卡包存档应显示 0 包', z0);
check(z0.qLeft === 5 && z0.pipsOn === 5 && !z0.qDisabled, '旧存档迁移后应直接获得满额 5 格可领取额度', z0);
check(/disabled/.test(z0.packCls) && z0.packSubGone === true && !/消耗/.test(z0.panelText), '零卡包时开包按钮应置灰且不再显示「消耗 1 个」文字（点击时 toast 提示先领取）', z0);
check(z0.packRect[2] === 240 && z0.packRect[3] === 66 && z0.packHit === 'packBtn', '零卡包置灰按钮仍应保持结构尺寸 240×66 并可点击提示', z0);
check(z0.sPackAlert === true, '零卡包时顶栏「卡包」信息盒应转珊瑚告警（.alert）', z0.sPackAlert);
check(z0.lv === '2' && z0.xpTxt === '20/30' && z0.dex === '4' && z0.dexTot === '/50' && z0.dexFill === pct(4, 50), '老存档迁移（opened=5）：等级 Lv2 / 经验 20/30 / 图鉴 4/50', { lv: z0.lv, xp: z0.xpTxt, dex: z0.dex, tot: z0.dexTot, fill: z0.dexFill });
check(/need/.test(z0.quotaCls), '零卡包时额度条应高亮引导（need）', z0.quotaCls);
await zpage.screenshot({ path: 'shots/online-zero.png' });
await zpage.click('#packBtn');
await sleep(350);
const z1 = await zpage.evaluate(() => ({ toast: document.getElementById('toast').textContent, view: document.querySelector('.view.on')?.id }));
check(z1.view === 'v-pack' && /点上方「领取 ×5」/.test(z1.toast), '零卡包点「开启卡包」应提示先领取而非无反应', z1);
await zpage.click('#qBtn');
await sleep(450);
const z2 = await zpage.evaluate(() => ({ packN: document.getElementById('packN').textContent, qLeft: window.__ui.S.qLeft, sub: document.getElementById('qSub').textContent, toast: document.getElementById('toast').textContent, pkup: document.getElementById('sPack').classList.contains('pkup'), delta: document.getElementById('packN').dataset.delta || '' }));
check(z2.packN === '5' && z2.qLeft === 0 && /冷却中/.test(z2.sub) && !/领取成功/.test(z2.toast), '领取后卡包 0 → 5 并进入冷却，且不弹出领取成功 toast', z2);
check(z2.pkup === true && z2.delta === '+5', '零卡包领取 5 个时顶栏卡包数值同样应播放增长动画（+5）', { pkup: z2.pkup, delta: z2.delta });
await zpage.click('#packBtn');
await zpage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 }).catch(() => {});
await zpage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
const zanim = await zpage.evaluate(() => (window.__packAnim ? { ...window.__packAnim.state(), meta: window.__packAnim.meta } : null));
out.zeroPack.anim = zanim;
check(zanim && ['R', 'SR', 'SSR', 'UR'].includes(zanim.meta && zanim.meta.tag), '零卡包场景动画未启动', zanim);
if (zanim) {
  await zpage.evaluate(() => window.__packAnim.seek(2.92));
  await zpage.waitForTimeout(250);
  await zpage.screenshot({ path: 'shots/online-zero-pop.png' });
  await startXpSample(zpage, 4200);   // 交棒前就绪，采到经验条从 20/30 增长的最初几格
  await zpage.evaluate(() => window.__packAnim.skip());
}
let zXpAnim = null;
const zRev = await zpage.waitForSelector('#v-reveal.on', { timeout: 15000 }).then(async () => {
  await zpage.waitForFunction(() => { const i = document.querySelector('#v-reveal .card.card-v15 img.face'); return !!i && i.complete && i.naturalWidth === 300; }, null, { timeout: 10000 }).catch(() => {});
  zXpAnim = await finishXpSample(zpage, 4200);
  await sleep(200);
  return await zpage.evaluate(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face'); const r = i.getBoundingClientRect();
    const card = document.querySelector('#v-reveal .card');
    const b = document.getElementById('btnNext').getBoundingClientRect();
    return {
      shown: true, src: i.getAttribute('src'), inVp: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      animName: getComputedStyle(card).animationName, btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
      packN: document.getElementById('packN').textContent,
      ownedCount: Object.keys(window.__ui.S.owned).length, opened: window.__ui.S.opened,
      ownedTotal: Object.values(window.__ui.S.owned).reduce((a, b) => a + b, 0),
      lv: document.getElementById('lvN').textContent,
      xpTxt: document.getElementById('xpTxt')?.textContent || '',
      gainXp: document.getElementById('gainXp')?.textContent || '',
      gainLv: document.getElementById('gainLv')?.textContent || '',
      gainLvOn: !!document.getElementById('gainLv')?.classList.contains('on'),
      dexFill: document.getElementById('dexFill')?.style.width || '',
    };
  });
}).catch(() => ({ shown: false }));
out.zeroPack.reveal = zRev;
out.zeroPack.xpAnim = zXpAnim;
check(zRev.shown && zRev.inVp && /^assets\/cards\/[a-z-]+\.png$/.test(zRev.src || '') && zanim && zRev.src.endsWith('/' + zanim.fish + '.png') && zRev.animName === 'none' && zRev.btnIn, '零卡包领取后应能进入揭晓页并完整显示卡面（无重复入场、按钮在屏内）', zRev);
const zNew = zRev.ownedCount > 4;
const zRar = zanim ? zanim.rarity : 1;
const zGain = XPB[zRar] || XPB[1];
const zXp = applyXp(2, 20, zGain);
const zExpectPacks = 5 - 1 + (zNew ? 1 : 0) + zXp.levels * XPREW;
check(zRev.packN === String(zExpectPacks), '零卡包场景开包即结算：卡包数应为 5-1(+新鱼返1)+升级奖励(每级 2 包)', { packN: zRev.packN, zNew, levels: zXp.levels, expect: zExpectPacks });
check(zRev.opened === 6 && zRev.ownedTotal === 5 && zRev.lv === String(zXp.lv) && zRev.xpTxt === zXp.xp + '/' + needFn(zXp.lv), '开包即结算：zero 场景已写入 opened=6 / owned 总数=5 / 等级与经验按稀有度结算（Lv2 20/30 起算）', { opened: zRev.opened, ownedTotal: zRev.ownedTotal, lv: zRev.lv, xp: zRev.xpTxt, zGain, zXp });
check(zRev.gainXp === '经验 +' + zGain && (zXp.levels > 0 ? (zRev.gainLv === '升级 Lv.' + zXp.lv + ' · 卡包 +' + zXp.levels * XPREW && zRev.gainLvOn) : (zRev.gainLv === '' && !zRev.gainLvOn)), 'zero 场景揭示页应显示经验/升级奖励反馈', { gainXp: zRev.gainXp, gainLv: zRev.gainLv });
check(zXpAnim && zXpAnim.sawAnim && zXpAnim.widths.length >= 3 && zXpAnim.sawLvup && zXpAnim.sawLvFx && zXpAnim.lvFxWord === '升级！Lv.' + zXp.lv, 'zero 场景：经验条应逐格增长并在涨满时触发升级金光/粒子/字牌', zXpAnim && { n: zXpAnim.widths.length, lvup: zXpAnim.sawLvup, lvFx: zXpAnim.sawLvFx, word: zXpAnim.lvFxWord, expectLv: zXp.lv });
check(zRev.dexFill === pct(zRev.ownedCount, 50), 'zero 场景开包后图鉴进度条应即时刷新', zRev.dexFill);
check(zerrs.length === 0, '零卡包场景存在页面错误', zerrs);
await zpage.screenshot({ path: 'shots/online-zero-reveal.png' });
// 揭晓页直接切换到其它界面 → 背景动效停止并清理
await zpage.click('#nav button[data-v="pack"]');
await sleep(450);
const zStop = await zpage.evaluate(() => ({
  view: document.querySelector('.view.on')?.id || '',
  fxOn: document.getElementById('gachaFx').classList.contains('on'),
  fxCanvas: !!document.querySelector('#gachaFx canvas'),
  revealFxBg: document.getElementById('v-reveal').classList.contains('fx-bg'),
  stopped: window.__packAnim ? window.__packAnim.state().stopped : null,
}));
out.zeroPack.switchStop = zStop;
check(zStop.view === 'v-pack' && !zStop.fxOn && !zStop.fxCanvas && !zStop.revealFxBg && zStop.stopped === true, '切换到其它界面后应停止并清理背景动效', zStop);
await zctx.close();

// ── 7.5) 新鱼提示门槛（确定性）：仅抽出此前未拥有的新鱼时才显示「获得新鱼」──
async function promptCase(labels, ownedEmpty, expectNew) {
  const cctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const cpage = await cctx.newPage();
  const cerrs = [];
  cpage.on('pageerror', (e) => cerrs.push('pageerror: ' + e.message));
  cpage.on('console', (m) => { if (m.type() === 'error') cerrs.push('console: ' + m.text()); });
  await cpage.addInitScript((empty) => {
    try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 3, opened: empty ? 1 : 50, owned: {}, tank: {} })); } catch (e) {}
  }, ownedEmpty);
  await cpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await cpage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
  await cpage.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
  await sleep(400);
  if (!ownedEmpty) {
    // 全部 50 种鱼均设为已拥有 → 任意抽取都是重复鱼；并放入 1 条鱼到缸
    await cpage.evaluate(async () => {
      const m = await import('./data.js');
      for (const f of m.FISH) window.__ui.S.owned[f.id] = 1;
      window.__ui.S.opened = 50; window.__ui.S.packs = 3;
      window.__ui.S.tank = { [m.FISH[0].id]: 1 };
    });
    await sleep(150);
  }
  const dexBefore = await cpage.evaluate(() => Object.keys(window.__ui.S.owned).length);
  await cpage.click('#packBtn');
  await cpage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
  await cpage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
  const st = await cpage.evaluate(() => {
    const a = window.__packAnim; a.seek(2.92);
    const b = document.querySelector('#gachaFx .ga-badge');
    return { isNew: a.state().isNew, fish: a.state().fish, hasBadge: !!b, badgeOn: !!(b && b.classList.contains('on')), badgeText: b ? b.textContent.trim() : '', badgeOp: b ? +getComputedStyle(b).opacity : 0 };
  });
  await sleep(240);
  const st2 = await cpage.evaluate(() => { const b = document.querySelector('#gachaFx .ga-badge'); return { badgeOn: !!(b && b.classList.contains('on')), badgeOp: b ? +getComputedStyle(b).opacity : 0 }; });
  await cpage.screenshot({ path: `shots/online-${labels}-pop.png` });
  await cpage.evaluate(() => window.__packAnim && window.__packAnim.skip());
  await cpage.waitForSelector('#v-reveal.on', { timeout: 8000 });
  await sleep(240);
  const rv = await cpage.evaluate(() => {
    const v = document.getElementById('v-reveal'); const t = v.querySelector('.rv-tag'); const cs = getComputedStyle(t);
    return { noNew: v.classList.contains('no-new'), tagDisplay: cs.display, tagOp: +cs.opacity, tagText: t.textContent.trim(), packN: document.getElementById('packN').textContent };
  });
  await cpage.screenshot({ path: `shots/online-${labels}-reveal.png` });
  await cctx.close();
  return { dexBefore, st, st2, rv, errs: cerrs };
}
const newFishCase = await promptCase('newfish', true, true);
const oldFishCase = await promptCase('oldfish', false, false);
out.fishPrompt = { new: newFishCase, old: oldFishCase };
check(newFishCase.st.isNew === true && newFishCase.st.hasBadge === true && newFishCase.st.badgeText === '获得新鱼' && newFishCase.st.badgeOn === true && newFishCase.st2.badgeOn === true && newFishCase.st2.badgeOp > 0.5 && newFishCase.rv.noNew === false && newFishCase.rv.tagDisplay !== 'none' && newFishCase.rv.tagText === '获得新鱼' && newFishCase.errs.length === 0, '首次抽到新鱼（图鉴为空）：弹出帧应显示「获得新鱼」标签，揭示页 .rv-tag 正常显示', newFishCase);
check(oldFishCase.st.isNew === false && oldFishCase.st.hasBadge === false && oldFishCase.rv.noNew === true && oldFishCase.rv.tagDisplay === 'none' && oldFishCase.errs.length === 0, '抽到已拥有的重复鱼（50 种全拥有）：动画层不创建「获得新鱼」标签，揭示页 .rv-tag 隐藏（.no-new）', oldFishCase);

// ── 8) 高屏适配（360×800 @3 = 1080×2400）：保持 9:16 比例整数倍放大居中；上下空余露出暗色水族箱背景 ──
const tctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 3 });
const tpage = await tctx.newPage();
const terrs = [];
tpage.on('pageerror', (e) => terrs.push('pageerror: ' + e.message));
tpage.on('console', (m) => { if (m.type() === 'error') terrs.push('console: ' + m.text()); });
await tpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await tpage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await tpage.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(700);
const tall0 = await tpage.evaluate(() => {
  const sc = document.getElementById('scaler'); const sr = sc.getBoundingClientRect(); const cs = getComputedStyle(sc);
  const lsc = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const k = sr.width / 360; return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; };
  const bd = document.getElementById('backdrop'); const br = bd ? bd.getBoundingClientRect() : null;
  const fc = document.getElementById('frameCanvas');
  let frame = null;
  if (fc) { const c = fc.getContext('2d'); const d = c.getImageData(0, 0, fc.width, fc.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; const cw = fc.width / fc.getBoundingClientRect().width; const px = (x, y) => { const i = (Math.round(y * cw) * fc.width + Math.round(x * cw)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }; const colX = Math.round(80 * cw); const topRow = Math.floor(sr.top * cw); let first = -1, last = -1; for (let y = 0; y < topRow; y++) { if (d[(y * fc.width + colX) * 4 + 3] > 0) { if (first < 0) first = y; last = y; } } const kk = sr.width / 360; frame = { w: fc.width, h: fc.height, painted: n, depth: +((sr.top - first / cw) / kk).toFixed(1), gap: +((sr.top - (last + 1) / cw) / kk).toFixed(1), inner: px(sr.left + 80, sr.top - 6), seam: px(sr.left + 80, sr.top - 8), rim: px(sr.left + 80, sr.top - 11), edge: px(sr.left + 80, sr.top - 14.4), top: px(sr.left + 180, sr.top - 10), bottom: px(sr.left + 180, sr.bottom + 10), inside: px(sr.left + 180, sr.top + 320) }; }
  return { frame, k: cs.getPropertyValue('--k').trim(), H: cs.getPropertyValue('--H').trim(), logical: [sc.clientWidth, sc.clientHeight], rect: [Math.round(sr.left), Math.round(sr.top), Math.round(sr.width), Math.round(sr.height)], wrap: lsc('#packWrap'), btn: lsc('#packBtn'), cardTop: cs.getPropertyValue('--cardTop').trim(), backdrop: br ? { covers: br.left <= 0 && br.top <= 0 && br.width >= innerWidth - 0.5 && br.height >= innerHeight - 0.5, bg: getComputedStyle(bd).backgroundImage.includes('gradient') && !getComputedStyle(bd).backgroundImage.includes('url(') } : null };
});
out.tall = { boot: tall0 };
check(tall0.k === '3' && tall0.H === '640px' && tall0.logical[0] === 360 && tall0.logical[1] === 640, '高屏 360×800@3 应保持 360×640 逻辑画布（9:16 比例不变）并按整数 3× 放大', tall0);
check(tall0.rect[0] === 0 && tall0.rect[1] === 80 && tall0.rect[2] === 360 && tall0.rect[3] === 640, '高屏下 360×640 画布应整数居中显示（上下各留 80px 空余，不拉伸变形）', tall0);
check(tall0.backdrop && tall0.backdrop.covers && tall0.backdrop.bg, '高屏上下空余应露出自绘低明度蓝色叠底背景（#backdrop 铺满视口）', tall0);
check(tall0.frame && tall0.frame.w === 1080 && tall0.frame.h === 2400 && tall0.frame.painted > 20000 && tall0.frame.depth === 15 && tall0.frame.gap === 4 && tall0.frame.inner[2] === 221 && tall0.frame.seam[0] === 8 && tall0.frame.seam[1] === 34 && tall0.frame.rim[2] === 180 && tall0.frame.edge[2] === 31 && tall0.frame.top[3] > 200 && tall0.frame.top[2] > 150 && tall0.frame.bottom[3] > 200 && tall0.frame.bottom[2] > 150 && tall0.frame.inside[3] === 0, '高屏 360×800@3 上下空余应绘制 r17 版像素边框（外扩 15px / 总厚 11px：多层切角蓝框 + 四边中点菱形刻度），且不遮挡画布内部', tall0.frame);
check(tall0.wrap && tall0.wrap[1] === 145 && tall0.wrap[3] === 240 && tall0.btn && tall0.btn[1] === 506 && tall0.btn[3] === 66, '高屏下卡包舞台应在 360×640 画布内整数居中（y=145）', tall0);
// 自然播放（不跳过）：3.06s 落定即交棒，卡面 /（新鱼时）「获得新鱼」/ 收好卡片按钮同帧出现
await tpage.evaluate(() => {
  window.__handoff = { t0: performance.now(), viewOn: 0 };
  const rv = document.getElementById('v-reveal');
  const mo = new MutationObserver(() => {
    const h = window.__handoff;
    if (h.viewOn || !rv.classList.contains('on')) return;
    h.viewOn = Math.round(performance.now() - h.t0);
    const sc = document.getElementById('scaler').getBoundingClientRect();
    const k = sc.width / 360;
    const btn = document.getElementById('btnNext');
    const bcs = getComputedStyle(btn);
    const br = btn.getBoundingClientRect();
    const tag = rv.querySelector('.rv-tag');
    const face = rv.querySelector('#cardSlot .face');
    const fr = face ? face.getBoundingClientRect() : null;
    h.card = !!face;
    h.cardRect = fr ? [Math.round((fr.left - sc.left) / k), Math.round((fr.top - sc.top) / k), Math.round(fr.width / k), Math.round(fr.height / k)] : null;
    h.btnVisible = bcs.display !== 'none' && bcs.visibility !== 'hidden' && parseFloat(bcs.opacity) > 0.5 && br.width > 200;
    h.tagVisible = !!tag && getComputedStyle(tag).display !== 'none' && parseFloat(getComputedStyle(tag).opacity) > 0.5 && tag.textContent.trim() === '获得新鱼';
    h.tagHidden = !!tag && getComputedStyle(tag).display === 'none';
    h.isNew = window.__packAnim ? window.__packAnim.state().isNew !== false : true;
    h.ambient = document.getElementById('gachaFx').classList.contains('ambient');
  });
  mo.observe(rv, { attributes: true, attributeFilter: ['class'] });
});
await tpage.click('#packBtn');
await tpage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
await tpage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
const tallAnim = await tpage.evaluate(() => { const c = document.querySelector('#gachaFx canvas.gacha-canvas'); return { w: c.width, h: c.height, cssH: c.style.height }; });
check(tallAnim.w === 360 && tallAnim.h === 640 && tallAnim.cssH === '640px', '高屏动画画布应保持 360×640', tallAnim);
await tpage.waitForSelector('#v-reveal.on', { timeout: 8000 });
const tallHandoff = await tpage.evaluate(() => window.__handoff);
out.tall.handoff = tallHandoff;
check(tallHandoff.viewOn >= 2700 && tallHandoff.viewOn <= 3900, '自然播放应在 3.06s 落定即切到揭示页（待机→入水→捞起→弹出四阶段，无落定停顿）', tallHandoff);
check(tallHandoff.card && tallHandoff.btnVisible && tallHandoff.ambient && (tallHandoff.isNew ? tallHandoff.tagVisible : tallHandoff.tagHidden) && tallHandoff.cardRect && tallHandoff.cardRect[0] === 30 && tallHandoff.cardRect[1] === 96 && tallHandoff.cardRect[2] === 300 && tallHandoff.cardRect[3] === 412, '卡面落定同一帧应显示卡面 + 收好卡片按钮（无先后延迟）；仅新鱼同帧显示「获得新鱼」标签', tallHandoff);
await sleep(400);
const tallRev = await tpage.evaluate(() => { const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360; const r = document.querySelector('#cardSlot .face').getBoundingClientRect(); const b = document.getElementById('btnNext').getBoundingClientRect(); return { card: [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)], btn: [Math.round((b.top - sr.top) / k), Math.round(b.height / k)] }; });
out.tall.reveal = tallRev;
check(tallRev.card[1] === 96 && tallRev.card[2] === 300 && tallRev.card[3] === 412 && tallRev.btn[0] === 512 && tallRev.btn[1] === 46, '高屏揭示页：卡面与按钮应在 360×640 画布内整数垂直居中（卡顶 96 / 按钮顶 512）', tallRev);
await tpage.click('#nav button[data-v="tank"]');
await sleep(1200);
const tallTank = await tpage.evaluate(() => { const cv = document.getElementById('view'); const r = cv.getBoundingClientRect(); const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360; return { buf: [cv.width, cv.height], rect: [Math.round(r.width / k), Math.round(r.height / k)] }; });
out.tall.tank = tallTank;
check(tallTank.buf[0] === 360 && tallTank.buf[1] === 640 && tallTank.rect[0] === 360 && tallTank.rect[1] === 640, '高屏水族箱画布应保持 360×640', tallTank);
check(terrs.length === 0, '高屏场景存在页面错误', terrs);
await tctx.close();

// ── 9) 升级奖励专项（确定性）：预置 Lv1 经验 18/20 + 2 卡包，任意开包必升级并奖励一组卡牌 ──
const lctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const lpage = await lctx.newPage();
const lerrs = [];
lpage.on('pageerror', (e) => lerrs.push('pageerror: ' + e.message));
lpage.on('console', (m) => { if (m.type() === 'error') lerrs.push('console: ' + m.text()); });
await lpage.addInitScript(() => {
  try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 2, opened: 0, lv: 1, xp: 18, owned: { 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1, 'betta-splendens': 1, 'carassius-auratus': 1 }, tank: { 'paracheirodon-innesi': 1 } })); } catch (e) {}
});
await lpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await lpage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await lpage.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(700);
const l0 = await lpage.evaluate(() => ({ lv: document.getElementById('lvN').textContent, txt: document.getElementById('xpTxt').textContent, fill: document.getElementById('xpFill').style.width, packs: document.getElementById('packN').textContent }));
await lpage.click('#packBtn');
await lpage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
await lpage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
const lRar = await lpage.evaluate(() => window.__packAnim.state().rarity);
await startXpSample(lpage, 4200);   // 交棒前就绪，保证采到 252px 起点与逐格增长序列
await lpage.evaluate(() => window.__packAnim.skip());
await lpage.waitForSelector('#v-reveal.on', { timeout: 8000 });
const lXpSample = await finishXpSample(lpage, 4200);
await sleep(150);
const l1 = await lpage.evaluate(() => ({
  lv: document.getElementById('lvN').textContent, txt: document.getElementById('xpTxt').textContent,
  fill: document.getElementById('xpFill').style.width, barW: document.querySelector('#topbar .xp-bar').clientWidth,
  packN: document.getElementById('packN').textContent, S: { lv: window.__ui.S.lv, xp: window.__ui.S.xp, packs: window.__ui.S.packs },
  ownedLen: Object.keys(window.__ui.S.owned).length,
  gainXp: document.getElementById('gainXp').textContent, gainLv: document.getElementById('gainLv').textContent,
  gainLvOn: document.getElementById('gainLv').classList.contains('on'),
}));
const lGain = XPB[lRar] || XPB[1];
const lXp = applyXp(1, 18, lGain);
const lIsNew = l1.ownedLen > 4;
const lExpectPacks = 2 - 1 + (lIsNew ? 1 : 0) + lXp.levels * XPREW;
out.levelUp = { before: l0, rarity: lRar, after: l1, expect: { ...lXp, packs: lExpectPacks }, xpAnim: lXpSample };
check(l0.lv === '1' && l0.txt === '18/20' && l0.fill === '252px', '升级测试预置态应为 Lv1 / 18/20 / 填充 252px', l0);
check(lXp.levels >= 1, '预置 18/20 经验时任意开包都应至少升 1 级', { rarity: lRar, lXp });
check(l1.S.lv === lXp.lv && l1.S.xp === lXp.xp && l1.lv === String(lXp.lv) && l1.txt === lXp.xp + '/' + needFn(lXp.lv), '升级后等级/经验应正确结算（溢出经验保留）', { after: l1, expect: lXp });
check(l1.S.packs === lExpectPacks && l1.packN === String(lExpectPacks), '每次升级应奖励一组卡牌（卡包 +2/级）并立即计入持有数', { packs: l1.S.packs, packN: l1.packN, expect: lExpectPacks, levels: lXp.levels });
const lExpectLvSeq = Array.from({ length: lXp.levels + 1 }, (_, i) => String(1 + i)).join(',');
const lW280 = lXpSample ? lXpSample.widths.indexOf('280px') : -1;
const lAfter280 = lW280 >= 0 ? lXpSample.widths.slice(lW280 + 1).map((w) => parseInt(w, 10)) : [];
check(lXpSample && lXpSample.sawAnim && new Set(lXpSample.widths).size >= 8 && lXpSample.widths.includes('252px') && lW280 > lXpSample.widths.indexOf('252px') && lAfter280.length >= 2 && Math.min(...lAfter280) <= 10 && lAfter280[lAfter280.length - 1] > Math.min(...lAfter280), '升级场景：经验条应从 252px 逐格涨满 280px → 翻级归零 → 继续涨（不直接跳到目标）', { n: lXpSample && lXpSample.widths.length, head: lXpSample && lXpSample.widths.slice(0, 32), after280: lAfter280.slice(0, 6) });
check(lXpSample && lXpSample.lvSeq.join(',') === lExpectLvSeq && lXpSample.sawLvup && lXpSample.sawLvFx && lXpSample.lvFxWord === '升级！Lv.' + lXp.lv, '升级场景：应逐级触发升级金光/粒子/「升级！Lv.N」字牌', { lvSeq: lXpSample && lXpSample.lvSeq, expect: lExpectLvSeq, lvup: lXpSample && lXpSample.sawLvup, lvFx: lXpSample && lXpSample.sawLvFx, word: lXpSample && lXpSample.lvFxWord });
check(l1.gainXp === '经验 +' + lGain && l1.gainLv === '升级 Lv.' + lXp.lv + ' · 卡包 +' + lXp.levels * XPREW && l1.gainLvOn, '揭示页应展示经验与升级奖励反馈标签', { gainXp: l1.gainXp, gainLv: l1.gainLv, gainLvOn: l1.gainLvOn });
check(l1.fill === Math.round((l1.barW - 6) * lXp.xp / needFn(lXp.lv)) + 'px' && l0.fill !== l1.fill, '顶部经验条宽度应随经验按比例更新', { before: l0.fill, after: l1.fill });
await lpage.screenshot({ path: 'shots/online-levelup.png' });
check(lerrs.length === 0, '升级奖励场景存在页面错误', lerrs);
await lctx.close();

// ── 10) 无缝交棒（慢网络卡面加载）：禁用空闲预热 + 卡面请求延迟 350ms，点击后立即出现待机姿态且全程不消失 ──
const sctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const spage = await sctx.newPage();
const serrs = [];
spage.on('pageerror', (e) => serrs.push('pageerror: ' + e.message));
spage.on('console', (m) => { if (m.type() === 'error') serrs.push('console: ' + m.text()); });
await spage.addInitScript(() => {
  try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 3, opened: 5, owned: { 'paracheirodon-innesi': 1 }, tank: { 'paracheirodon-innesi': 1 } })); } catch (e) {}
  window.requestIdleCallback = () => 0;   // 禁用卡面预热：强制首次开包等待网络
});
await spage.route('**/assets/cards/*.png', async (route) => { await sleep(350); await route.continue(); });
await spage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await spage.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await spage.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(500);
await spage.evaluate(() => {
  const rec = window.__seamSlow = { ready: false, frames: [], gap: 0, swap: null };
  const gf = document.getElementById('gachaFx'), pc = document.getElementById('packCanvas'), st = document.getElementById('stage'), scaler = document.getElementById('scaler');
  window.addEventListener('click', (e) => {
    if (!(e.target.closest && e.target.closest('#packBtn'))) return;
    const pt = Math.round(document.querySelector('#packWrap').getBoundingClientRect().top / (scaler.getBoundingClientRect().width / 360));
    const idle = new Uint8ClampedArray(pc.getContext('2d').getImageData(0, 0, 240, 240).data);
    const mo = new MutationObserver(() => {
      if (!st.classList.contains('playing')) return;
      mo.disconnect();
      const gc = gf.querySelector('.gacha-canvas');
      const o = { hasCanvas: !!gc, vis: getComputedStyle(pc).visibility, painted: 0, diff: -1, animApi: !!window.__packAnim };
      if (gc) {
        const d = gc.getContext('2d').getImageData(60, pt, 240, 240).data;
        let dd = 0, painted = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 0) painted++;
          if (d[i] !== idle[i] || d[i + 1] !== idle[i + 1] || d[i + 2] !== idle[i + 2] || d[i + 3] !== idle[i + 3]) dd++;
        }
        o.painted = painted; o.diff = dd;
      }
      rec.swap = o;
    });
    mo.observe(st, { attributes: true, attributeFilter: ['class'] });
  }, true);
  const tick = () => {
    if (rec.swap) {
      const gc = gf.querySelector('.gacha-canvas');
      const vis = getComputedStyle(pc).visibility;
      let painted = 0;
      if (gc) { const d = gc.getContext('2d').getImageData(60, 145, 240, 240).data; for (let i = 3; i < d.length; i += 64) if (d[i] > 0) painted++; }
      if (vis === 'hidden' && !(gc && painted > 0)) rec.gap++;
      rec.frames.push({ vis, painted, animApi: !!window.__packAnim });
      if (rec.frames.length >= 18) { rec.ready = true; return; }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await spage.click('#packBtn');
await spage.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
await sleep(120);
const seamSlowMid = await spage.evaluate(() => {
  const gf = document.getElementById('gachaFx'), pc = document.getElementById('packCanvas');
  const gc = gf.querySelector('.gacha-canvas');
  let painted = 0;
  if (gc) { const d = gc.getContext('2d').getImageData(60, 145, 240, 240).data; for (let i = 3; i < d.length; i += 64) if (d[i] > 0) painted++; }
  return { swap: window.__seamSlow.swap, midPainted: painted, midVis: getComputedStyle(pc).visibility, midAnimApi: !!window.__packAnim };
});
await spage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
await spage.waitForFunction(() => window.__seamSlow && window.__seamSlow.ready, null, { timeout: 10000 }).catch(() => {});
const seamSlowEnd = await spage.evaluate(() => ({
  swap: window.__seamSlow.swap, gap: window.__seamSlow.gap, frames: window.__seamSlow.frames.length,
  sawHold: window.__seamSlow.frames.some((f) => f.animApi === false && f.painted > 0),
  state: window.__packAnim ? window.__packAnim.state() : null,
}));
out.seamSlow = { mid: seamSlowMid, end: seamSlowEnd };
check(seamSlowMid.swap && seamSlowMid.swap.hasCanvas && seamSlowMid.swap.vis === 'hidden' && seamSlowMid.swap.painted > 5000 && seamSlowMid.swap.diff === 0 && seamSlowMid.swap.animApi === false, '慢网（卡面延迟 350ms）：点击后待机画布隐藏的同一任务内动画首帧已绘制且与待机逐像素一致（卡面未就绪时停在待机姿态）', seamSlowMid);
check(seamSlowMid.midPainted > 0 && seamSlowMid.midVis === 'hidden' && seamSlowMid.midAnimApi === false, '慢网等待卡面期间动画画布应保持可见的待机姿态（鱼缸与捞网不消失）', seamSlowMid);
check(seamSlowEnd.gap === 0 && seamSlowEnd.frames >= 10 && seamSlowEnd.state && seamSlowEnd.state.total === 3.06 && serrs.length === 0, '慢网场景全程不应出现「待机隐藏且动画画布为空」的空帧，卡面就绪后动画正常启动', seamSlowEnd);
await sctx.close();

// ── 11) 数据持久化：新玩家零起点 / 存档自动恢复 / 存档间隔离 / 损坏与旧档规范化 / 存储不可用降级 ──
const waitReady = async (pg) => {
  await pg.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
  await pg.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
  await sleep(450);
};
const uiSnap = (pg) => pg.evaluate(() => {
  const S = window.__ui.S; const g = (id) => document.getElementById(id);
  const raw = localStorage.getItem('aquarium-blind-box:v1');
  let saved = null; try { saved = raw ? JSON.parse(raw) : null; } catch (e) { saved = 'BAD_JSON'; }
  return {
    S: { packs: S.packs, opened: S.opened, owned: { ...S.owned }, tank: { ...S.tank }, qLeft: S.qLeft, qAt: S.qAt, lv: S.lv, xp: S.xp },
    hud: { packN: g('packN')?.textContent || '', dexN: g('dexN')?.textContent || '', dexTot: g('dexTot')?.textContent || '', dexFill: g('dexFill')?.style.width || '', lv: g('lvN')?.textContent || '', xpTxt: g('xpTxt')?.textContent || '', xpFill: g('xpFill')?.style.width || '' },
    saved, raw, storageOk: window.__ui.storage ? window.__ui.storage.ok() : null,
  };
});
const SAVE_EQ = (s) => JSON.stringify({ packs: s.packs, opened: s.opened, owned: s.owned, tank: s.tank, lv: s.lv, xp: s.xp });

// 11.1 新玩家首次进入（全新浏览器上下文 / 无任何旧存档）
const nctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const npage = await nctx.newPage();
const nerrs = [];
npage.on('pageerror', (e) => nerrs.push('pageerror: ' + e.message));
npage.on('console', (m) => { if (m.type() === 'error') nerrs.push('console: ' + m.text()); });
await npage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await waitReady(npage);
const np0 = await uiSnap(npage);
out.newPlayer = { initial: np0 };
check(np0.S.packs === 3 && np0.S.opened === 0 && Object.keys(np0.S.owned).length === 0 && Object.keys(np0.S.tank).length === 0 && np0.S.qLeft === 5 && np0.S.qAt === 0 && np0.S.lv === 1 && np0.S.xp === 0, '新玩家首次进入应从零开始：卡包 3、已开 0、已拥有 0 种、缸内 0 种、Lv1 / 经验 0、额度 5 且无冷却', np0.S);
check(np0.hud.packN === '3' && np0.hud.dexN === '0' && np0.hud.dexTot === '/50' && parseFloat(np0.hud.dexFill || '1') === 0 && np0.hud.lv === '1' && np0.hud.xpTxt === '0/20' && parseFloat(np0.hud.xpFill || '1') === 0, '新玩家 HUD 应显示 卡包 3 / 图鉴 0/50 / Lv1 0/20，无任何预置进度', np0.hud);
check(np0.saved && np0.saved.v === 1 && Object.keys(np0.saved.owned || {}).length === 0 && Object.keys(np0.saved.tank || {}).length === 0 && np0.saved.opened === 0 && np0.saved.packs === 3 && np0.saved.lv === 1 && np0.saved.xp === 0 && np0.raw.includes('"owned":{}'), '新玩家首次进入应落盘一份零起点标准初始档（owned/tank 为空，无任何预置鱼）', np0.saved);
// 新玩家图鉴 50 格全部未解锁
await npage.click('#nav button[data-v="dex"]');
await sleep(450);
const np0Extra = await npage.evaluate(() => ({
  dexCells: document.querySelectorAll('#dex .dx').length,
  dexLocked: document.querySelectorAll('#dex .dx.lock').length,
  saveKeyExists: window.__ui.storage && window.__ui.storage.ok(),
}));
out.newPlayer.extra = np0Extra;
check(np0Extra.dexCells === 50 && np0Extra.dexLocked === 50 && np0Extra.saveKeyExists === true, '新玩家图鉴应 50 格全部未解锁，且本地存储可用', np0Extra);
// 新玩家空水族箱视图
await npage.click('#nav button[data-v="tank"]');
await sleep(500);
const npTank0 = await npage.evaluate(() => ({
  hint: document.querySelector('#tankBar .bar-hint')?.textContent || '',
  chips: document.querySelectorAll('#tankBar .fishchip').length,
  fish: (window.__scene && typeof window.__scene.motion === 'function') ? window.__scene.motion().length : -1,
}));
out.newPlayer.tank0 = npTank0;
check(npTank0.chips === 0 && npTank0.hint === '暂无已抽到的鱼种' && npTank0.fish === 0, '新玩家水族箱应为空（提示暂无已抽到的鱼种，缸内 0 条）', npTank0);
await npage.click('#nav button[data-v="pack"]');
await sleep(400);
await npage.screenshot({ path: 'shots/online-newplayer.png' });

// 11.2 游玩后写入存档 → 同一入口重新打开自动恢复（刷新页面）
await npage.click('#qBtn');
await sleep(220);
await npage.click('#packBtn');
await npage.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
await npage.evaluate(() => window.__packAnim && window.__packAnim.skip());
await npage.waitForSelector('#v-reveal.on', { timeout: 8000 });
await sleep(160);
await npage.click('#btnNext');
await sleep(320);
const np1 = await uiSnap(npage);
const firstId = Object.keys(np1.S.owned)[0];
const firstRarity = await npage.evaluate(async (id) => { const D = await import('./data.js'); const f = D.FISH.find((x) => x.id === id); return f ? f.rarity : 0; }, firstId);
const gMap = { 1: 10, 2: 24, 3: 60, 4: 150 };
const gGain = gMap[firstRarity] || 10;
let eLv = 1, eXp = gGain, eLevels = 0;
while (eXp >= needFn(eLv)) { eXp -= needFn(eLv); eLv++; eLevels++; }
const ePacks = 3 + 5 - 1 + 1 + eLevels * 2;   // 初始 3 + 领取 5 - 开包 1 + 新鱼返 1 + 升级奖励
out.persistPlay = { afterPlay: np1, first: { id: firstId, rarity: firstRarity }, expect: { lv: eLv, xp: eXp, packs: ePacks, levels: eLevels } };
check(np1.S.opened === 1 && Object.keys(np1.S.owned).length === 1 && np1.S.owned[firstId] === 1 && np1.S.tank[firstId] === 1, '新玩家首次开包后应只新增这 1 种鱼并自动入缸', { owned: np1.S.owned, tank: np1.S.tank });
check(np1.S.lv === eLv && np1.S.xp === eXp && np1.S.packs === ePacks, '新玩家开包后的等级/经验/卡包应严格按稀有度经验与升级奖励结算', { got: { lv: np1.S.lv, xp: np1.S.xp, packs: np1.S.packs }, expect: { lv: eLv, xp: eXp, packs: ePacks } });
check(np1.saved && np1.saved.v === 1 && SAVE_EQ(np1.saved) === SAVE_EQ(np1.S) && np1.saved.qLeft === 0 && np1.saved.qAt > 0, '每次操作后应立即写入 localStorage（卡包/图鉴/入缸/等级/经验/额度与内存态一致）', { saved: np1.saved, live: np1.S });
const np1SavedStr = SAVE_EQ(np1.S);
await npage.reload({ waitUntil: 'domcontentloaded' });
await waitReady(npage);
const np2 = await uiSnap(npage);
out.persistPlay.reloaded = np2;
check(SAVE_EQ(np2.S) === np1SavedStr && np2.S.qLeft === 0 && np2.S.qAt > 0, '重新打开同一入口后应自动恢复：卡包/图鉴/入缸/等级/经验/额度冷却与关闭前完全一致', { before: np1.S, after: np2.S });
check(np2.hud.dexN === '1' && np2.hud.dexTot === '/50' && np2.hud.packN === String(ePacks) && np2.hud.lv === String(eLv) && np2.hud.xpTxt === eXp + '/' + needFn(eLv), '重开后 HUD（图鉴/卡包/等级/经验）应还原存档数值', np2.hud);
await npage.click('#nav button[data-v="tank"]');
await sleep(600);
const npTank1 = await npage.evaluate(() => {
  const mo = (window.__scene && typeof window.__scene.motion === 'function') ? window.__scene.motion() : [];
  return {
    chips: document.querySelectorAll('#tankBar .fishchip').length,
    on: document.querySelectorAll('#tankBar .fishchip.on').length,
    fish: mo.length, ids: [...new Set(mo.map((m) => m.id))],
  };
});
out.persistPlay.tankReload = npTank1;
check(npTank1.chips === 1 && npTank1.on === 1 && npTank1.fish >= 1 && npTank1.ids.length === 1 && npTank1.ids[0] === firstId, '重开后水族箱应恢复入缸的 1 种鱼（底栏 1 卡选中 + 场景仅有该鱼）', npTank1);
check(nerrs.length === 0, '新玩家/持久化流程存在页面错误', nerrs);
await nctx.close();

// 11.3 玩家隔离：另一个全新浏览器上下文（另一玩家）不受前一玩家存档影响
const ictx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const ipage = await ictx.newPage();
const ierrs = [];
ipage.on('pageerror', (e) => ierrs.push('pageerror: ' + e.message));
ipage.on('console', (m) => { if (m.type() === 'error') ierrs.push('console: ' + m.text()); });
await ipage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await waitReady(ipage);
const ip0 = await uiSnap(ipage);
out.isolation = ip0;
check(ip0.S.opened === 0 && Object.keys(ip0.S.owned).length === 0 && Object.keys(ip0.S.tank).length === 0 && ip0.hud.dexN === '0' && ip0.hud.dexTot === '/50' && ierrs.length === 0, '另一玩家（全新浏览器上下文）应完全从零开始，不读取上一玩家的本地存档', { owned: ip0.S.owned, dexN: ip0.hud.dexN, opened: ip0.S.opened });
await ictx.close();

// 11.4 旧档/脏数据规范化：未知鱼种、负数、非法字段被清洗；不崩溃
const mctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const mpage = await mctx.newPage();
const merrs = [];
mpage.on('pageerror', (e) => merrs.push('pageerror: ' + e.message));
mpage.on('console', (m) => { if (m.type() === 'error') merrs.push('console: ' + m.text()); });
await mpage.addInitScript(() => {
  try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: -5, opened: -3, owned: { 'ghost-fish': 99, 'paracheirodon-innesi': 2, 'hoplisoma-panda': -1, 'betta-splendens': 'bad' }, tank: { 'ghost-fish': 1, 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1 }, qLeft: 99, qAt: -5, lv: 0, xp: 'x' })); } catch (e) {}
});
await mpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await waitReady(mpage);
const mp = await uiSnap(mpage);
out.sanitize = mp;
check(mp.S.packs === 0 && mp.S.opened === 0 && Object.keys(mp.S.owned).join(',') === 'paracheirodon-innesi' && mp.S.owned['paracheirodon-innesi'] === 2 && Object.keys(mp.S.tank).join(',') === 'paracheirodon-innesi' && mp.S.qLeft === 5 && mp.S.qAt === 0 && mp.S.lv === 1 && mp.S.xp === 0, '脏存档应被规范化：未知鱼 id / 非正数 / 非法字段被丢弃，卡包与等级不出现负数或 NaN，鱼缸只保留已拥有鱼', mp.S);
check(mp.hud.dexN === '1' && mp.hud.dexTot === '/50' && mp.hud.dexFill === pct(1, 50) && mp.hud.packN === '0' && mp.hud.lv === '1' && mp.hud.xpTxt === '0/20', '脏存档规范化后 HUD 应按清洗结果展示（图鉴只计已知鱼 1/50、卡包 0、Lv1 0/20）', mp.hud);
check(mp.saved && Object.keys(mp.saved.owned || {}).join(',') === 'paracheirodon-innesi' && !('ghost-fish' in (mp.saved.owned || {})) && Object.keys(mp.saved.tank || {}).join(',') === 'paracheirodon-innesi' && mp.saved.qLeft === 5 && mp.saved.qAt === 0 && merrs.length === 0, 'v1 脏存档应在规范化后回写清洗结果，且页面无报错', { saved: mp.saved, errs: merrs });
await mctx.close();

// 11.5 存储不可用（隐私模式 / 禁用站点数据）降级：可玩、内存生效、明确提示不保留进度
const bctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const bpage = await bctx.newPage();
const berrs = [];
bpage.on('pageerror', (e) => berrs.push('pageerror: ' + e.message));
bpage.on('console', (m) => { if (m.type() === 'error') berrs.push('console: ' + m.text()); });
await bpage.addInitScript(() => {
  try { const boom = function () { throw new Error('storage blocked'); }; Storage.prototype.setItem = boom; Storage.prototype.getItem = boom; Storage.prototype.removeItem = boom; } catch (e) {}
});
await bpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await waitReady(bpage);
await sleep(1000);
const bp = await bpage.evaluate(() => ({
  ok: window.__ui.storage ? window.__ui.storage.ok() : null,
  packs: window.__ui.S.packs, opened: window.__ui.S.opened, owned: Object.keys(window.__ui.S.owned).length, lv: window.__ui.S.lv, xp: window.__ui.S.xp,
  toast: document.getElementById('toast')?.textContent || '', toastOn: document.getElementById('toast')?.classList.contains('on'),
  dexN: document.getElementById('dexN')?.textContent || '', dexTot: document.getElementById('dexTot')?.textContent || '',
}));
await bpage.click('#qBtn');
await sleep(250);
const bp2 = await bpage.evaluate(() => ({ packN: document.getElementById('packN')?.textContent || '', packs: window.__ui.S.packs }));
out.storageBlocked = { boot: bp, afterClaim: bp2 };
check(bp.ok === false && bp.packs === 3 && bp.opened === 0 && bp.owned === 0 && bp.lv === 1 && bp.xp === 0 && bp.dexN === '0' && bp.dexTot === '/50', '存储不可用时应降级为内存档并仍以零起点正常运行', bp);
check(/无法保存进度/.test(bp.toast) && bp.toastOn, '存储不可用时应提示玩家进度无法保存（本次游玩数据不会保留）', { toast: bp.toast, on: bp.toastOn });
check(bp2.packs === 8 && bp2.packN === '8' && berrs.length === 0, '存储不可用降级后仍可正常操作（领取补给生效于内存态）且无页面报错', { after: bp2, errs: berrs });
await bctx.close();

// ── 12) 加载界面像素字体（延迟主脚本，验证首帧加载界面即用已加载的 Zpix 像素字） ──
const ldctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const ldpage = await ldctx.newPage();
const lderr = [];
ldpage.on('pageerror', (e) => lderr.push('pageerror: ' + e.message));
ldpage.on('console', (m) => { if (m.type() === 'error') lderr.push('console: ' + m.text()); });
await ldpage.route('**/main.js', async (route) => { await sleep(1400); await route.continue(); });
await ldpage.goto(URL, { waitUntil: 'commit', timeout: 60000 });
await ldpage.waitForSelector('#loading .ld-title', { timeout: 8000 });
await ldpage.waitForFunction(() => getComputedStyle(document.querySelector('.ld-title')).fontFamily.includes('ZpixLoading'), null, { timeout: 8000 });
await sleep(180);
const loadingFont = await ldpage.evaluate(() => {
  const t = document.querySelector('.ld-title'), h = document.querySelector('.ld-hint'), L = document.getElementById('loading');
  const cs = getComputedStyle(t), hs = getComputedStyle(h);
  const faces = {};
  document.fonts.forEach((f) => { faces[f.family.replace(/^"|"$/g, '')] = f.status; });
  const r = t.getBoundingClientRect(), lr = L.getBoundingClientRect();
  return {
    on: !L.classList.contains('done'), title: t.textContent, hint: h.textContent,
    titleFont: cs.fontFamily.split(',')[0].replace(/^"|"$/g, ''), titleSize: cs.fontSize, titleH: Math.round(r.height),
    hintFont: hs.fontFamily.split(',')[0].replace(/^"|"$/g, ''), hintSize: hs.fontSize,
    faces,
    rect: [Math.round(r.left - lr.left), Math.round(r.top - lr.top), Math.round(r.width), Math.round(r.height)],
  };
});
await ldpage.screenshot({ path: 'shots/online-loading.png' });
out.loadingFont = loadingFont;
check(loadingFont.on === true && loadingFont.title === '水族箱盲盒' && loadingFont.hint === '正在注水…' && loadingFont.titleFont === 'ZpixLoading' && loadingFont.titleSize === '24px' && loadingFont.hintFont === 'ZpixLoading' && loadingFont.hintSize === '12px' && loadingFont.faces.ZpixLoading === 'loaded', '加载界面（主脚本尚未加载时）标题与提示应已使用 ZpixLoading 像素字体：24px / 12px、字体状态 loaded，无系统字体回退', loadingFont);
check(lderr.length === 0, '加载界面像素字体场景存在页面错误', lderr);
await ldctx.close();

out.errs = errs;
check(errs.length === 0, '页面存在错误', errs);
out.ok = fails.length === 0;
out.fails = fails;
console.log(JSON.stringify(out, null, 2));
await browser.close();
process.exit(out.ok ? 0 : 1);
