// 把 v15 卡面（docs/card-faces）逐张渲染并导出为主站公开资源：
//   web/assets/cards/<fish>.png   300×412 大卡（页面按 2× 600×824 显示，像素块 2×2）
//   web/assets/thumbs/<fish>.png  68×92  缩略卡（图鉴按 2× 136×184 显示）
// 用法：node tools/export_web_cards.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const ROOT = process.cwd();
const url = pathToFileURL(path.resolve('docs/card-faces/index.html')).href;
const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push('PE:' + e.message));
await page.goto(url);
await page.waitForFunction('window.__ready === true', null, { timeout: 20000 });
const debug = await page.evaluate(() => ({ cards: window.__debug.cards, fit: window.__debug.fit, missing: window.__debug.missing }));
const cards = debug.cards;
if (cards.length !== 50) errs.push('cards=' + cards.length);
if (debug.fit && debug.fit.length) errs.push('fit=' + JSON.stringify(debug.fit));
if (debug.missing && debug.missing.length) errs.push('missing=' + debug.missing.join(''));
const outCards = path.join(ROOT, 'web/assets/cards');
const outThumbs = path.join(ROOT, 'web/assets/thumbs');
fs.mkdirSync(outCards, { recursive: true });
fs.mkdirSync(outThumbs, { recursive: true });
for (let i = 0; i < cards.length; i++) {
  const res = await page.evaluate((idx) => {
    const D = window.__debug;
    D.select(idx);
    const cv = document.getElementById('view');
    const pg = D.page(), x = D.thumbX(pg)[D.pages[pg].indexOf(idx)];
    const crop = (sx, sy, sw, sh) => {
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
      return c.toDataURL('image/png');
    };
    return { card: crop(30, 18, 300, 412), thumb: crop(x, 460, 68, 92) };
  }, i);
  const fish = cards[i].fish;
  fs.writeFileSync(path.join(outCards, fish + '.png'), Buffer.from(res.card.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(outThumbs, fish + '.png'), Buffer.from(res.thumb.split(',')[1], 'base64'));
}
await browser.close();
console.log(JSON.stringify(errs));
