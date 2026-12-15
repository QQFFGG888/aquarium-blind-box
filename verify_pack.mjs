import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport:{ width:480, height:900 }, deviceScaleFactor:2 });
const errs=[];
page.on('console', m=>{ if(m.type()==='error') errs.push('console: '+m.text()); });
page.on('pageerror', e=>errs.push('pageerror: '+e.message));
const file = path.resolve('web/index.html');
await page.goto(pathToFileURL(file).href);
await page.waitForTimeout(1600);
// 待机
await page.screenshot({ path:'shots/pack-1-idle.png' });
const idle = await page.evaluate(()=>({ err:!!document.getElementById('err').textContent, errTxt:document.getElementById('err').textContent.slice(0,300), btn:!!document.getElementById('packBtn') }));
// 点击开卡
await page.click('#packBtn');
await page.waitForTimeout(700);
await page.screenshot({ path:'shots/pack-2-stir.png' });
await page.waitForTimeout(1050);
await page.screenshot({ path:'shots/pack-3-catch.png' });
await page.waitForTimeout(1400);
await page.screenshot({ path:'shots/pack-4-card.png' });
const after = await page.evaluate(()=>({ view: document.querySelector('.view.on')?.id, cardR: document.querySelector('.card')?.dataset.r }));
console.log(JSON.stringify({ idle, after, errs }, null, 2));
await browser.close();
