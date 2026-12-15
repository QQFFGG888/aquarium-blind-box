import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport:{ width:480, height:900 }, deviceScaleFactor:1 });
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.addInitScript(()=>{ try{localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({v:1,packs:9999,opened:6,owned:{'paracheirodon-innesi':1,'hoplisoma-panda':1},tank:{'paracheirodon-innesi':1}}));}catch(e){} });
await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
await page.waitForTimeout(4000); // 充分预热（含 tank 场景烘焙）
await page.evaluate(()=>{ window.__fc={n:0,t0:0}; const f=()=>{window.__fc.n++;requestAnimationFrame(f);}; requestAnimationFrame(f); });
async function sample(label, ms=2000){
  await page.evaluate(()=>{ window.__fc.n=0; window.__fc.t0=performance.now(); });
  await page.waitForTimeout(ms);
  return await page.evaluate((label)=>{ const el=performance.now()-window.__fc.t0; return {label, fps:+(window.__fc.n/(el/1000)).toFixed(1)}; }, label);
}
const rows=[];
rows.push(await sample('pack-idle'));
await page.click('#nav button[data-v="dex"]'); await page.waitForTimeout(800);
rows.push(await sample('dex'));
await page.click('#nav button[data-v="tank"]'); await page.waitForTimeout(2500);
rows.push(await sample('tank', 2500));
await page.click('#nav button[data-v="pack"]'); await page.waitForTimeout(700);
rows.push(await sample('pack-back'));
console.log(JSON.stringify({rows, errs},null,2));
await browser.close();
