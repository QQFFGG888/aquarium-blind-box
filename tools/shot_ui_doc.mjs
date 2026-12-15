import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const path = require('path');
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto('file:///' + path.resolve('docs/UI设计-稀有度主题与动效规范.html').replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1600);
await page.screenshot({ path: path.resolve('shots/ui-doc.png'), fullPage: true });
console.log(JSON.stringify({ errs, title: await page.title() }));
await browser.close();
