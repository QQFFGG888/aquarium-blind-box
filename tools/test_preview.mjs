import { createRequire } from 'node:module';
import path from 'path'; import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
const page = await (await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push('PE:' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text()); });
await page.goto(pathToFileURL(path.resolve('web/ui-preview.html')).href);
await page.waitForTimeout(500);
// 开包 → 弹窗
await page.click('#btnOpen'); await page.waitForTimeout(1100);
const modalOpen = await page.evaluate(() => document.getElementById('modal').classList.contains('on'));
await page.screenshot({ path: 'shots/pv-modal.png' });
await page.click('#mClose'); await page.waitForTimeout(200);
// 图鉴筛选 + 点卡
await page.click('.tab[data-view="dex"]'); await page.waitForTimeout(300);
await page.click('.chip[data-filter="own"]'); await page.waitForTimeout(200);
const ownCount = await page.evaluate(() => document.querySelectorAll('#grid .card').length);
await page.click('.chip[data-filter="all"]'); await page.waitForTimeout(200);
await page.click('#grid .card'); await page.waitForTimeout(300);
const cardModal = await page.evaluate(() => document.getElementById('modal').classList.contains('on'));
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
// 水族箱 投放
await page.click('.tab[data-view="tank"]'); await page.waitForTimeout(300);
await page.click('#btnDrop'); await page.waitForTimeout(500);
const swim = await page.evaluate(() => document.querySelectorAll('.swim').length);
await page.screenshot({ path: 'shots/pv-tank-swim.png' });
console.log(JSON.stringify({ modalOpen, ownCount, cardModal, swim, errs }));
await browser.close();
