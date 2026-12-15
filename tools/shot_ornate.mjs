import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
const page = await (await browser.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 })).newPage();
for (const [n, f] of [['v4','ornate-v4-gold.html'],['v5','ornate-v5-sand.html'],['v6','ornate-v6-jade.html']]) {
  const p = path.resolve('docs/ui-mockups/' + f);
  try { await page.goto(pathToFileURL(p).href); } catch (e) { continue; }
  await page.waitForTimeout(600);
  await page.screenshot({ path: `shots/ui-mock-${n}.png` });
}
console.log('done'); await browser.close();
