import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport:{ width:480, height:900 }, deviceScaleFactor:1 });
const errs=[]; page.on('pageerror',e=>errs.push('PE:'+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('CE:'+m.text());});
await page.addInitScript(()=>{ try{localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({v:1,packs:1,opened:0,owned:{},tank:{}}));}catch(e){} });
await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
await page.waitForTimeout(3400);
const snaps=[];
for (let i=0;i<4;i++){
  const before = await page.evaluate(()=>({packs:window.__ui.S.packs, kinds:Object.keys(window.__ui.S.owned).length}));
  await page.click('#packBtn'); await page.waitForTimeout(3100);
  const r = await page.evaluate(()=>document.querySelector('.card')?.dataset.r);
  const isNew = await page.evaluate(()=>{ const q=window.__ui; return true; });
  await page.click('#btnNext'); await page.waitForTimeout(500);
  const after = await page.evaluate(()=>({packs:window.__ui.S.packs, kinds:Object.keys(window.__ui.S.owned).length}));
  snaps.push({round:i+1, before, after, rarity:r});
}
const deadlock = await page.evaluate(()=>window.__ui.S.packs<=0 && Object.keys(window.__ui.S.owned).length < 10);
console.log(JSON.stringify({snaps, deadlock, errs},null,2));
await browser.close();
