import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
const url = pathToFileURL(path.resolve('docs/card-faces/index.html')).href;
const errs = [];
const ctx = await browser.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errs.push('PE:' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CE:' + m.text()); });
await page.goto(url);
await page.waitForFunction('window.__ready === true', null, { timeout: 15000 }).catch(() => errs.push('not ready'));
await page.waitForTimeout(200);

// ---- 版面自检（cards.js boot 内计算）：总卡数 / 文字越界 / 缺字 ----
const dbg = await page.evaluate(() => ({
  total: window.__debug.total, fit: window.__debug.fit, missing: window.__debug.missing, pages: window.__debug.pages,
}));
if (dbg.total !== 14) errs.push('total=' + dbg.total);
if (dbg.fit.length) errs.push('fit: ' + dbg.fit.join(' | '));
if (dbg.missing.length) errs.push('missing glyphs: ' + dbg.missing.join(''));

// 720x1280 (k=2)：四稀有度代表卡 —— 默认页（R 红绿灯）+ 数字键 2/3/4 直达 SR / SSR / UR 页
const state = () => page.evaluate(() => [window.__debug.sel(), window.__debug.page()]);
const expectState = async (label, want) => {
  const got = await state();
  if (got[0] !== want[0] || got[1] !== want[1]) errs.push(`${label}: got [${got}] want [${want}]`);
};
const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(120); };
const clickCanvas = async (cx, cy) => {
  const p = await page.evaluate(([x, y]) => {
    const r = document.getElementById('view').getBoundingClientRect();
    return [r.left + x * (r.width / 360), r.top + y * (r.height / 640)];
  }, [cx, cy]);
  await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(120);
};
await page.screenshot({ path: 'shots/cards-2x.png' });
await expectState('default', [0, 0]);
const rars = ['sr', 'ssr', 'ur'], wantSel = [4, 8, 11];
for (let k = 0; k < 3; k++) {
  await key(String(k + 2));
  await expectState('key' + (k + 2), [wantSel[k], k + 1]);
  await page.screenshot({ path: `shots/cards-${rars[k]}-2x.png` });
}

// ---- 交互自检：键盘逐张切换（跨页自动翻页）+ 页签 / 箭头 / 缩略卡点击 ----
await key('ArrowRight'); await expectState('→ 跨页', [12, 3]);
await key('ArrowLeft'); await expectState('←', [11, 3]);
await key('ArrowLeft'); await expectState('← 跨页', [10, 2]);
const pg = await page.evaluate(() => window.__debug.pager);
const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];
await clickCanvas(...center(pg.prev)); await expectState('点击 ◀', [4, 1]);
await clickCanvas(...center(pg.tabs[0])); await expectState('点击 R 页签', [0, 0]);
const tx0 = await page.evaluate(() => window.__debug.thumbX(0));
await clickCanvas(tx0[2] + 34, 460 + 46); await expectState('点击第 3 张缩略卡', [2, 0]);
await clickCanvas(...center(pg.next)); await expectState('点击 ▶', [4, 1]);
await clickCanvas(...center(pg.tabs[3])); await expectState('点击 UR 页签', [11, 3]);
const tx3 = await page.evaluate(() => window.__debug.thumbX(3));
if (tx3.length !== 3 || pg.tabs[3].x >= 360) errs.push('pager layout: ' + JSON.stringify({ tx3, tabs: pg.tabs }));
await clickCanvas(tx3[2] + 34, 460 + 46); await expectState('点击 UR 页第 3 张', [13, 3]);
await key('1'); await expectState('返回第 1 页', [0, 0]);

// ---- 全部 14 张卡面截图（shots/_cardNN.png，供 cards-all.png 总览拼图） ----
for (let i = 0; i < dbg.total; i++) {
  await page.evaluate((k) => window.__debug.select(k), i);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/_card${String(i).padStart(2, '0')}.png` });
}
await page.close();

// 360x640 (k=1 原始像素)
const page1 = await (await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 })).newPage();
page1.on('pageerror', (e) => errs.push('PE:' + e.message));
await page1.goto(url);
await page1.waitForFunction('window.__ready === true', null, { timeout: 15000 }).catch(() => errs.push('not ready'));
await page1.waitForTimeout(200);
await page1.screenshot({ path: 'shots/cards-1x.png' });
await page1.close();
await browser.close();

// 预览合成（tools/build_cards_preview.py）：cards-big1 / cards-big4 / cards-thumbs / cards-pager / cards-all / cards-textproof
if (errs.length === 0) {
  const py = process.env.PYTHON || 'python';
  const comp = spawnSync(py, [path.resolve('tools/build_cards_preview.py')], { encoding: 'utf8' });
  if (comp.status !== 0) errs.push('compose: ' + String(comp.stderr || comp.stdout || ('exit ' + comp.status)).trim().slice(0, 300));
  else if (comp.stdout) process.stderr.write(comp.stdout);
}
console.log(JSON.stringify(errs));
