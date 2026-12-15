// 线上核验（v15 卡面 + 方案 A「爆裂开包」）：公开链接的交互全流程。
// 用法：node tools/verify-online.mjs   （软件 WebGL 较慢，建议后台运行；全部通过时 exit 0）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const URL = 'https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3';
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
  return o;
});
out.res = { fishCount: res.data.fishCount, dataOk: res.data.ok, gacha: res.gacha, missingAssets: res.cards };
check(res.data.ok, 'data.js 不可取');
check(res.data.fishCount === 24, 'data.js 鱼数量应为 24', res.data.fishCount);
check(['phractocephalus-hemioliopterus', 'symphysodon-aequifasciatus', 'potamotrygon-leopoldi', 'mikrogeophagus-ramirezi', 'danio-rerio', 'astronotus-ocellatus'].every((k) => res.data.ids.includes(k)), 'data.js 缺少新增鱼');
check(res.gacha.status === 200 && res.gacha.embed, 'gacha-stage.html 内嵌协议标记', res.gacha);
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
}));
out.boot = boot;
check(boot.ready, '主站未就绪 window.__ready', boot);
check(boot.sub.includes('24 种'), '副标题应含 24 种', boot.sub);
check(/\/24$/.test(boot.dexN), '图鉴计数分母应为 24', boot.dexN);
check(boot.hint.includes('爆裂开包'), '提示文案应为爆裂开包', boot.hint);
check(boot.err === '', '页面 err 框非空', boot.err);
await page.screenshot({ path: 'shots/online-pack.png' });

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
check(rev.packN === '2', '卡包数应减 1', rev.packN);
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
// 抽到新鱼返还 1 个卡包：新鱼 → 2+1=3；重复 → 仍为 2（防死锁保底仅在卡包归零时触发）
check(dex.hudPack === (dex.owned > bootOwned ? '3' : '2'), '卡包数应随「是否新鱼」结算（新鱼 3 / 重复 2）', { hudPack: dex.hudPack, newFish: dex.owned > bootOwned });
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
  const sc = document.getElementById('scaler').getBoundingClientRect();
  const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  return {
    ready: !!window.__ready,
    scaler: [Math.round(sc.left), Math.round(sc.top), Math.round(sc.width), Math.round(sc.height)],
    btn: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)],
    fitIn: sc.top >= -1 && sc.bottom <= innerHeight + 1 && sc.left >= -1 && sc.right <= innerWidth + 1,
    btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    hit: hit ? (hit.id || hit.className || hit.tagName) : null,
    scale: +(sc.width / 720).toFixed(3), err: (document.getElementById('err')?.textContent || '').slice(0, 120),
  };
});
check(desk.ready && desk.fitIn, '桌面 1366×768 整页未完整显示（缩放溢出裁切）', desk);
check(desk.btnIn && desk.hit === 'packBtn', '桌面 1366×768「开启卡包」不在视口内或不可点', desk);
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

out.errs = errs;
check(errs.length === 0, '页面存在错误', errs);
out.ok = fails.length === 0;
out.fails = fails;
console.log(JSON.stringify(out, null, 2));
await browser.close();
process.exit(out.ok ? 0 : 1);
