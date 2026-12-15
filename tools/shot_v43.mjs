import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless: true, args: ['--allow-file-access-from-files'] });
const page = await (await browser.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 })).newPage();
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
for (const tag of ['A','B']) for (const s of ['pack','dex','tank']) {
  await page.goto(pathToFileURL(path.resolve(`docs/ui-mockups/v43/${s}-${tag}.html`)).href);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shots/v43-${s}-${tag}.png` });
}
console.log('errs', JSON.stringify(errs)); await browser.close();
