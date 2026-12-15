// 线上核验（v15 卡面 + 方案 A「爆裂开包」+ 精灵堆叠旋转卡包待机 + 卡包额度刷新）：公开链接的交互全流程。
// 用法：node tools/verify-online.mjs   （软件 WebGL 较慢，建议后台运行；全部通过时 exit 0）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const URL = process.env.VERIFY_URL || 'https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const check = (ok, msg, extra) => { if (!ok) fails.push(msg + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); return ok; };

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });

const out = { url: URL };

// ── 1) 资源层：线上 data.js / gacha-stage.html / 卡面与精灵 ──
const resp = await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
out.http = resp.status();
check(resp.status() === 200, 'HTTP status', resp.status());
const res = await page.evaluate(async () => {
  const o = {};
  const rData = await fetch('data.js', { cache: 'no-store' });
  const data = rData.ok ? await rData.text() : '';
  const ids = [...data.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
  o.data = { ok: rData.ok, status: rData.status, fishCount: ids.length, ids };
  const rG = await fetch('gacha-stage.html', { cache: 'no-store' });
  const gt = rG.ok ? await rG.text() : '';
  // 单文件用 data:text/javascript;base64 内联模块，解码后再查内嵌协议标记
  const dec = [...gt.matchAll(/data:text\/javascript;base64,([A-Za-z0-9+/=]+)/g)].map((m) => atob(m[1])).join('\n');
  o.gacha = { status: rG.status, len: gt.length, srcLen: dec.length, embed: ['gacha-ready', 'gacha-play', 'gacha-done', 'gacha-skip'].every((k) => dec.includes(k)) && dec.includes("get('embed')") && dec.includes('drawEffectA') };
  o.cards = {};
  for (const id of ids) {
    const chk = async (u) => { const r = await fetch(u, { cache: 'no-store' }); return r.status === 200 ? (await r.blob()).size : 0; };
    const card = await chk('assets/cards/' + id + '.png');
    const thumb = await chk('assets/thumbs/' + id + '.png');
    const fish = await chk('fish/' + id + '.png');
    if (!(card > 0 && thumb > 0 && fish > 0)) o.cards[id] = { card, thumb, fish };
  }
  // 新待机舞台：packstage.js（Canvas2D 旋转卡包）+ pack_spin.png 图集
  const rP = await fetch('packstage.js', { cache: 'no-store' });
  const pt = rP.ok ? await rP.text() : '';
  o.stage = { status: rP.status, atlas: pt.includes('assets/pack/pack_spin.png'), frames24: /FRAMES\s*=\s*24/.test(pt), fps8: /FPS\s*=\s*8/.test(pt), draw: pt.includes('drawImage'), oldAtlas: pt.includes('atlas.png') };
  const rA = await fetch('assets/pack/pack_spin.png', { cache: 'no-store' });
  o.spin = { status: rA.status, size: rA.ok ? (await rA.blob()).size : 0 };
  return o;
});
out.res = { fishCount: res.data.fishCount, dataOk: res.data.ok, gacha: res.gacha, stage: res.stage, spin: res.spin, missingAssets: res.cards };
check(res.data.ok, 'data.js 不可取');
check(res.data.fishCount === 24, 'data.js 鱼数量应为 24', res.data.fishCount);
check(['phractocephalus-hemioliopterus', 'symphysodon-aequifasciatus', 'potamotrygon-leopoldi', 'mikrogeophagus-ramirezi', 'danio-rerio', 'astronotus-ocellatus'].every((k) => res.data.ids.includes(k)), 'data.js 缺少新增鱼');
check(res.gacha.status === 200 && res.gacha.embed, 'gacha-stage.html 内嵌协议标记', res.gacha);
check(res.stage.status === 200 && res.stage.atlas && res.stage.frames24 && res.stage.fps8 && res.stage.draw && !res.stage.oldAtlas, 'packstage.js 应为旋转卡包精灵渲染器', res.stage);
check(res.spin.status === 200 && res.spin.size > 10000, 'pack_spin.png 图集不可取', res.spin);
check(Object.keys(res.cards).length === 0, '部分鱼资源缺失', res.cards);

// ── 2) 首屏：标题与统计 ──
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
const boot = await page.evaluate(() => ({
  ready: !!window.__ready,
  sub: document.querySelector('.brand .sub')?.textContent || '',
  dexN: document.getElementById('dexN')?.textContent || '',
  packN: document.getElementById('packN')?.textContent || '',
  hint: document.getElementById('hint')?.textContent || '',
  err: (document.getElementById('err')?.textContent || '').slice(0, 160),
  scaler: (() => { const r = document.getElementById('scaler').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
  stage: window.__packStage ? window.__packStage.debug() : null,
  cvPaint: (() => { const cv = document.getElementById('packCanvas'); if (!cv) return null; const c = cv.getContext('2d'); if (!c) return null; const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return { w: cv.width, h: cv.height, painted: n }; })(),
  quota: (() => {
    const g = (id) => document.getElementById(id);
    const p = [...document.querySelectorAll('#qPips i')];
    return { exists: !!g('quota'), pipsTotal: p.length, pipsOn: p.filter((e) => e.classList.contains('on')).length, btn: g('qBtnTxt')?.textContent || '', disabled: !!g('qBtn')?.disabled, sub: g('qSub')?.textContent || '' };
  })(),
}));
out.boot = boot;
check(boot.ready, '主站未就绪 window.__ready', boot);
check(boot.sub.includes('24 种'), '副标题应含 24 种', boot.sub);
check(/\/24$/.test(boot.dexN), '图鉴计数分母应为 24', boot.dexN);
check(boot.hint.includes('爆裂开包'), '提示文案应为爆裂开包', boot.hint);
check(boot.err === '', '页面 err 框非空', boot.err);
// 精灵堆叠旋转卡包待机：Canvas2D 240×240、24 帧 8fps、正在运行且画布已绘制
check(boot.stage && boot.stage.frames === 24 && boot.stage.fps === 8 && boot.stage.running === true, '旋转卡包舞台未就绪', boot.stage);
check(boot.cvPaint && boot.cvPaint.w === 240 && boot.cvPaint.h === 240 && boot.cvPaint.painted > 1500, '卡包画布未绘制（疑似图集未加载）', boot.cvPaint);
check(boot.quota.exists && boot.quota.pipsTotal === 5 && boot.quota.pipsOn === 5 && !boot.quota.disabled && /^领取 ×5$/.test(boot.quota.btn), '卡包额度条初始状态异常', boot.quota);
// 旋转动画推进：约 0.7s 后帧号应变化、clock 递增
const s1 = boot.stage;
await sleep(700);
const s2 = await page.evaluate(() => window.__packStage.debug());
out.stageMove = { from: s1, to: s2 };
check(s2.frame !== s1.frame && s2.clock > s1.clock, '旋转卡包帧未随时间推进', out.stageMove);
await page.screenshot({ path: 'shots/online-pack.png' });

// ── 2.5) 卡包额度：领取 5 个 → 2:00 冷却倒计时 → 到期自动刷新回满 ──
await page.click('#qBtn');
await sleep(500);
const qc = await page.evaluate(() => {
  const g = (id) => document.getElementById(id);
  const pips = [...document.querySelectorAll('#qPips i')];
  return {
    packN: g('packN').textContent, pipsOn: pips.filter((e) => e.classList.contains('on')).length,
    sub: g('qSub').textContent, btnDisabled: g('qBtn').disabled, btnCls: g('qBtn').className,
    progOn: g('qProg').classList.contains('on'), progW: g('qProgFill').style.width,
    qLeft: window.__ui.S.qLeft, waitMs: window.__ui.S.qAt - Date.now(),
    toast: g('toast').textContent, packSub: g('packBtnSub').textContent,
  };
});
out.quotaClaim = qc;
check(qc.packN === '8', '领取额度后卡包应 3 → 8', qc.packN);
check(qc.pipsOn === 0 && qc.qLeft === 0, '领取后 5 格额度应清空', qc);
check(qc.btnDisabled && /cooling/.test(qc.btnCls), '领取后按钮应禁用并进入冷却样式', qc);
check(/^冷却中 · \d\d:\d\d 后可再次领取$/.test(qc.sub), '冷却文案应显示 mm:ss 倒计时', qc.sub);
check(qc.progOn, '冷却中应显示进度条', qc);
check(qc.waitMs > 110000 && qc.waitMs <= 120000, '冷却应为 2 分钟（约 120s）', qc.waitMs);
check(qc.packSub.includes('剩余 8 个卡包'), '开启按钮副文案应显示剩余 8 个', qc.packSub);
await sleep(1300);
const qc2 = await page.evaluate(() => ({ sub: document.getElementById('qSub').textContent, progW: document.getElementById('qProgFill').style.width }));
out.quotaCool = qc2;
check(qc2.sub !== qc.sub && parseFloat(qc2.progW) > parseFloat(qc.progW), '冷却倒计时/进度应递减推进', { a: qc.sub, b: qc2.sub, w1: qc.progW, w2: qc2.progW });
await page.screenshot({ path: 'shots/online-quota-cooling.png' });
// 模拟 2 分钟到期：把 qAt 拨到过去 → tick 自动刷新回满并提示
await page.evaluate(() => { window.__ui.S.qAt = Date.now() - 20; });
await sleep(700);
const qr = await page.evaluate(() => {
  const g = (id) => document.getElementById(id);
  return {
    pipsOn: [...document.querySelectorAll('#qPips i')].filter((e) => e.classList.contains('on')).length,
    sub: g('qSub').textContent, btnDisabled: g('qBtn').disabled, btnTxt: g('qBtnTxt').textContent,
    packN: g('packN').textContent, toast: g('toast').textContent, progOn: g('qProg').classList.contains('on'),
    qLeft: window.__ui.S.qLeft, qAt: window.__ui.S.qAt,
  };
});
out.quotaRefresh = qr;
check(qr.pipsOn === 5 && qr.qLeft === 5, '到期后额度应自动回满 5 格', qr);
check(!qr.btnDisabled && /^领取 ×5$/.test(qr.btnTxt), '到期后领取按钮应恢复可用', qr);
check(/每 2 分钟可领取 5 个/.test(qr.sub), '回满后文案应恢复说明', qr.sub);
check(/已刷新/.test(qr.toast), '到期刷新应提示额度已刷新', qr.toast);
check(qr.packN === '8', '刷新额度不应改变已持有卡包数', qr.packN);
check(qr.qAt === 0 && !qr.progOn, '刷新后冷却字段与进度条应清空', qr);

// ── 3) 开启卡包 → iframe 播放方案 A 爆裂开包 ──
await page.click('#packBtn');
await page.waitForSelector('#gachaFx.on iframe.gacha-frame', { timeout: 8000 });
const frame = () => page.frames().find((f) => f.url().includes('gacha-stage.html'));
let st = null;
for (let i = 0; i < 120; i++) {
  const f = frame();
  if (f) {
    st = await f.evaluate(() => {
      if (!window.__gacha) return null;
      const s = window.__gacha.state();
      return { fx: s.fx, rar: s.rar, phase: s.phase, t: +Number(s.t || 0).toFixed(2), hold: +Number(s.hold || 0).toFixed(2), dur: s.dur, level: s.level, card: s.card, cardIndex: s.cardIndex };
    }).catch(() => null);
    if (st && st.phase === 'play' && st.t > 0.12) break;
    if (st && st.phase === 'done') break;
  }
  await sleep(250);
}
out.anim = st;
check(!!st, '未拿到 iframe 动画状态');
check(st && st.fx === 'A', '动画方案应为 A（爆裂开包）', st);
check(st && st.phase === 'play', '动画未进入 play 阶段', st);
out.animMeta = st ? { fx: st.fx, rar: st.rar, dur: st.dur, level: st.level, card: st.card, cardIndex: st.cardIndex } : null;
check(out.animMeta && out.animMeta.fx === 'A', 'state() 方案', out.animMeta);
await page.screenshot({ path: 'shots/online-anim.png' });

// 点击画面跳过（pointerdown → gacha-done）
await page.mouse.click(180, 320);
await page.waitForSelector('#v-reveal.on', { timeout: 15000 });
await page.waitForFunction(() => !document.getElementById('gachaFx').classList.contains('on') && !document.querySelector('#gachaFx iframe'), null, { timeout: 5000 }).catch(() => {});
// 等卡面图解码完成 + cardIn 入场动画（0.4s steps(6)）结束再量尺寸
await page.waitForFunction(() => {
  const img = document.querySelector('#v-reveal .card.card-v15 img.face');
  if (!img) return false;
  const r = img.getBoundingClientRect();
  return img.complete && img.naturalWidth === 300 && Math.abs(r.width - 300) < 1.5 && Math.abs(r.height - 412) < 1.5;
}, null, { timeout: 8000 }).catch(() => {});
const rev = await page.evaluate(() => {
  const v = document.getElementById('v-reveal');
  const img = v.querySelector('.card.card-v15 img.face');
  const r = img ? img.getBoundingClientRect() : null;
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 720;   // 设计坐标 → 视口缩放
  return {
    view: v.classList.contains('on'), fxOn: document.getElementById('gachaFx').classList.contains('on'),
    cardCls: v.querySelector('.card')?.className || '', rar: v.querySelector('.card')?.dataset.r || '',
    alt: img ? img.getAttribute('alt') : '',
    src: img ? img.getAttribute('src') : '', nat: img ? [img.naturalWidth, img.naturalHeight] : null,
    rect: r ? [Math.round(r.x / sc), Math.round(r.y / sc), Math.round(r.width / sc), Math.round(r.height / sc)] : null,
    packN: document.getElementById('packN')?.textContent || '', dexN: document.getElementById('dexN')?.textContent || '',
  };
});
out.reveal = rev;
check(rev.view, '未切到 v-reveal', rev);
check(/card-v15/.test(rev.cardCls) && /^assets\/cards\/[a-z-]+\.png$/.test(rev.src), '揭示卡面应为 v15 卡 PNG', rev);
check(rev.nat && rev.nat[0] === 300 && rev.nat[1] === 412, '卡面图原始尺寸应为 300×412', rev.nat);
check(rev.rect && rev.rect[2] === 600 && rev.rect[3] === 824, '卡面显示尺寸应为 600×824（设计像素，2× 放大）', rev.rect);
check(!rev.fxOn, '动画层未清理', rev.fxOn);
check(rev.packN === '7', '开包后卡包数应减 1（领取后 8 → 7）', rev.packN);
check(out.animMeta && rev.alt === out.animMeta.card, '揭示卡面与动画落定的鱼一致', { alt: rev.alt, anim: out.animMeta && out.animMeta.card });
check(out.animMeta && rev.rar === String(out.animMeta.level) && res.data.ids.some((id) => rev.src.endsWith('/' + id + '.png')), '揭示卡面稀有度/资源名有效', { rar: rev.rar, anim: out.animMeta });
await page.screenshot({ path: 'shots/online-reveal.png' });

// ── 4) 收好卡片 → 图鉴 24 格 ──
await page.click('#btnNext');
await sleep(600);
await page.click('#nav button[data-v="dex"]');
await sleep(900);
const dex = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('#dex .dx')];
  const first = cells[0];
  const th = first?.querySelector('.th15 img');
  const r = th ? th.getBoundingClientRect() : null;
  const sc = document.getElementById('scaler').getBoundingClientRect().width / 720;
  return {
    view: document.getElementById('v-dex').classList.contains('on'),
    total: cells.length, owned: cells.filter((c) => !c.classList.contains('lock')).length,
    firstSrc: th ? th.getAttribute('src') : '', firstNat: th ? [th.naturalWidth, th.naturalHeight] : null,
    firstRect: r ? [Math.round(r.x / sc), Math.round(r.y / sc), Math.round(r.width / sc), Math.round(r.height / sc)] : null,
    cols: getComputedStyle(document.getElementById('dex')).gridTemplateColumns.split(' ').length,
    dxTop: Math.round(document.getElementById('v-dex').getBoundingClientRect().top / sc),
    hudDex: document.getElementById('dexN')?.textContent || '', hudPack: document.getElementById('packN')?.textContent || '',
  };
});
out.dex = dex;
check(dex.view, '未切到图鉴', dex);
check(dex.total === 24, '图鉴格数应为 24', dex.total);
const bootOwned = parseInt(boot.dexN, 10) || 0;
check(dex.owned >= bootOwned, '收好卡片后图鉴已获得数不应减少', { before: bootOwned, after: dex.owned });
check(dex.owned === bootOwned || dex.owned === bootOwned + 1, '收好卡片后图鉴应 +0（重复）或 +1（新鱼）', { before: bootOwned, after: dex.owned });
check(dex.hudDex === dex.owned + '/24', '顶栏图鉴计数应与图鉴已获得一致', { hud: dex.hudDex, owned: dex.owned });
// 抽到新鱼返还 1 个卡包：领取后 8 → 开包 7 → 收好新鱼 +1 = 8；重复鱼则保持 7
check(dex.hudPack === (dex.owned > bootOwned ? '8' : '7'), '卡包数应随「是否新鱼」结算（新鱼 8 / 重复 7）', { hudPack: dex.hudPack, newFish: dex.owned > bootOwned });
check(/^assets\/thumbs\/[a-z-]+\.png$/.test(dex.firstSrc) && dex.firstNat[0] === 68 && dex.firstNat[1] === 92, '图鉴缩略应为 v15 68×92 PNG', dex);
check(dex.cols === 3, '图鉴应为 3 列', dex.cols);
check(dex.dxTop >= 118, '图鉴首排不应被顶栏遮挡（顶部应 ≥ 122 设计像素）', dex.dxTop);
check(dex.firstRect && dex.firstRect[2] === 136 && dex.firstRect[3] === 184, '图鉴缩略显示尺寸应为 136×184（2× 68×92）', dex.firstRect);
await page.screenshot({ path: 'shots/online-dex.png' });

// ── 5) 水族箱视图 ──
await page.click('#nav button[data-v="tank"]');
await sleep(1800);
const tank = await page.evaluate(() => ({
  view: document.getElementById('v-tank').classList.contains('on'),
  bar: document.querySelectorAll('#tankBar > *').length,
  err: (document.getElementById('err')?.textContent || '').slice(0, 160),
}));
out.tank = tank;
check(tank.view && tank.bar >= 1, '水族箱视图异常', tank);
check(tank.err === '', '水族箱 err 非空', tank.err);
await page.screenshot({ path: 'shots/online-tank.png' });

// ── 6) 桌面小窗口适配回归（1366×768 @1）：整页必须完整可见、按钮可点、点击后能进入揭晓页 ──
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
  return {
    ready: !!window.__ready,
    scaler: [Math.round(sc.left), Math.round(sc.top), Math.round(sc.width), Math.round(sc.height)],
    btn: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)],
    quotaIn: document.getElementById('quota').getBoundingClientRect().bottom <= innerHeight && document.getElementById('quota').getBoundingClientRect().top >= 0,
    qHit: qhit ? (qhit.id || qhit.className || qhit.tagName) : null,
    fitIn: sc.top >= -1 && sc.bottom <= innerHeight + 1 && sc.left >= -1 && sc.right <= innerWidth + 1,
    btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    hit: hit ? (hit.id || hit.className || hit.tagName) : null,
    scale: +(sc.width / 720).toFixed(3), err: (document.getElementById('err')?.textContent || '').slice(0, 120),
  };
});
check(desk.ready && desk.fitIn, '桌面 1366×768 整页未完整显示（缩放溢出裁切）', desk);
check(desk.btnIn && desk.hit === 'packBtn', '桌面 1366×768「开启卡包」不在视口内或不可点', desk);
check(desk.quotaIn && desk.qHit === 'qBtn', '桌面 1366×768 卡包额度条/领取按钮不可见或不可点', desk);
check(desk.err === '', '桌面 1366×768 页面 err 非空', desk.err);
await dpage.click('#packBtn');
await dpage.waitForSelector('#gachaFx.on iframe.gacha-frame', { timeout: 8000 }).catch(() => {});
await dpage.waitForTimeout(1200);
await dpage.mouse.click(683, 384);
const deskReveal = await dpage.waitForSelector('#v-reveal.on', { timeout: 15000 }).then(async () => {
  await dpage.waitForFunction(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face');
    if (!i) return false;
    const r = i.getBoundingClientRect();
    return i.complete && i.naturalWidth === 300 && Math.abs(r.width - 360) < 2;
  }, null, { timeout: 8000 }).catch(() => {});
  return await dpage.evaluate(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face'); const r = i.getBoundingClientRect();
    return { shown: true, src: i.getAttribute('src'), inVp: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] };
  });
}).catch(() => ({ shown: false }));
out.desktop = { ...desk, reveal: deskReveal };
check(deskReveal.shown && deskReveal.inVp && /^assets\/cards\/[a-z-]+\.png$/.test(deskReveal.src || ''), '桌面 1366×768 开包后未进入揭晓页或卡面不在屏内', deskReveal);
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
  return {
    packN: g('packN').textContent, packSub: g('packBtnSub').textContent, packCls: g('packBtn').className,
    qLeft: window.__ui.S.qLeft, qAt: window.__ui.S.qAt,
    pipsOn: [...document.querySelectorAll('#qPips i')].filter((e) => e.classList.contains('on')).length,
    qDisabled: g('qBtn').disabled, quotaCls: g('quota').className, sub: g('qSub').textContent,
  };
});
out.zeroPack = { boot: z0 };
check(z0.packN === '0', '零卡包存档应显示 0 包', z0);
check(z0.qLeft === 5 && z0.pipsOn === 5 && !z0.qDisabled, '旧存档迁移后应直接获得满额 5 格可领取额度', z0);
check(/disabled/.test(z0.packCls) && z0.packSub.includes('先领取额度'), '零卡包时开包按钮应置灰并提示先领取额度', z0);
check(/need/.test(z0.quotaCls), '零卡包时额度条应高亮引导（need）', z0.quotaCls);
await zpage.click('#packBtn');
await sleep(350);
const z1 = await zpage.evaluate(() => ({ toast: document.getElementById('toast').textContent, view: document.querySelector('.view.on')?.id }));
check(z1.view === 'v-pack' && /点上方「领取 ×5」/.test(z1.toast), '零卡包点「开启卡包」应提示先领取而非无反应', z1);
await zpage.click('#qBtn');
await sleep(450);
const z2 = await zpage.evaluate(() => ({ packN: document.getElementById('packN').textContent, qLeft: window.__ui.S.qLeft, sub: document.getElementById('qSub').textContent, toast: document.getElementById('toast').textContent }));
check(z2.packN === '5' && z2.qLeft === 0 && /冷却中/.test(z2.sub) && /领取成功/.test(z2.toast), '领取后卡包 0 → 5 并进入冷却', z2);
await zpage.screenshot({ path: 'shots/online-zero-claimed.png' });
await zpage.click('#packBtn');
await zpage.waitForSelector('#gachaFx.on iframe.gacha-frame', { timeout: 8000 }).catch(() => {});
// 线上加载 + 软件渲染下 iframe 进入 play 可能要几秒：轮询到 play 再点击跳过（同 §3），避免点空
const zframe = () => zpage.frames().find((f) => f.url().includes('gacha-stage.html'));
let zst = null;
for (let i = 0; i < 120; i++) {
  const f = zframe();
  if (f) {
    zst = await f.evaluate(() => { try { const s = window.__gacha.state(); return { phase: s.phase, fx: s.fx, card: s.card }; } catch (e) { return null; } }).catch(() => null);
    if (zst && zst.phase === 'play') break;
  }
  const done = await zpage.evaluate(() => document.getElementById('v-reveal').classList.contains('on'));
  if (done) break;
  await sleep(250);
}
out.zeroPack.anim = zst;
if (zst && zst.phase === 'play') await zpage.mouse.click(180, 320);
const zRev = await zpage.waitForSelector('#v-reveal.on', { timeout: 25000 }).then(async () => {
  await zpage.waitForFunction(() => { const i = document.querySelector('#v-reveal .card.card-v15 img.face'); return !!i && i.complete && i.naturalWidth === 300; }, null, { timeout: 10000 }).catch(() => {});
  await sleep(700);
  return await zpage.evaluate(() => {
    const i = document.querySelector('#v-reveal .card.card-v15 img.face'); const r = i.getBoundingClientRect();
    return { shown: true, src: i.getAttribute('src'), inVp: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], packN: document.getElementById('packN').textContent };
  });
}).catch(() => ({ shown: false }));
out.zeroPack.reveal = zRev;
check(zRev.shown && zRev.inVp && /^assets\/cards\/[a-z-]+\.png$/.test(zRev.src || ''), '零卡包领取后应能进入揭晓页并完整显示卡面', zRev);
check(zRev.packN === '4', '零卡包场景开包后卡包应 5 → 4', zRev.packN);
check(zerrs.length === 0, '零卡包场景存在页面错误', zerrs);
await zpage.screenshot({ path: 'shots/online-zero-reveal.png' });
await zctx.close();

out.errs = errs;
check(errs.length === 0, '页面存在错误', errs);
out.ok = fails.length === 0;
out.fails = fails;
console.log(JSON.stringify(out, null, 2));
await browser.close();
process.exit(out.ok ? 0 : 1);
