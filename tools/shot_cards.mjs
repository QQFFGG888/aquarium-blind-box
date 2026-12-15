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
// 720x1280 (k=2)：选中哪张缩略卡，就截哪张大卡
await page.screenshot({ path: 'shots/cards-2x.png' });
const rars = ['sr', 'ssr', 'ur'];
for (let i = 1; i <= 3; i++) {
  const box = await page.evaluate((k) => {
    const cv = document.getElementById('view'); const r = cv.getBoundingClientRect();
    const x = [26, 106, 186, 266][k] + 34, y = 460 + 46;
    return [r.left + x * (r.width / 360), r.top + y * (r.height / 640)];
  }, i);
  await page.mouse.click(box[0], box[1]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/cards-${rars[i - 1]}-2x.png` });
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
// 预览合成（tools/build_cards_preview.py）：cards-big1 / cards-big4 / cards-thumbs / cards-textproof
if (errs.length === 0) {
  const py = process.env.PYTHON || 'python';
  const comp = spawnSync(py, [path.resolve('tools/build_cards_preview.py')], { encoding: 'utf8' });
  if (comp.status !== 0) errs.push('compose: ' + String(comp.stderr || comp.stdout || ('exit ' + comp.status)).trim().slice(0, 300));
  else if (comp.stdout) process.stderr.write(comp.stdout);
}
console.log(JSON.stringify(errs));
