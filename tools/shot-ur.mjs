import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--allow-file-access-from-files'] });
const ctx = await browser.newContext({ viewport:{ width:480, height:900 }, deviceScaleFactor:3, hasTouch:false });
const page = await ctx.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
await page.evaluate(()=>{try{localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({v:1,packs:9999,opened:6,owned:{},tank:{}}));}catch(e){}});
await page.reload(); await page.waitForTimeout(1500);
await page.evaluate(async () => {
  const url = new URL('./data.js', location.href).href;
  const { FISH, RARITY } = await import(url);
  const total = FISH.reduce((a,f)=>a+RARITY[f.rarity].w,0);
  let acc=0, target=0;
  for (const f of FISH){ const w=RARITY[f.rarity].w; if(f.rarity===4){ target=(acc+w/2)/total; break;} acc+=w; }
  Math.random = () => target;
});
let got=false;
for(let i=0;i<5 && !got;i++){
  await page.evaluate(async () => {
    const url = new URL('./data.js', location.href).href;
    const { FISH, RARITY } = await import(url);
    const total = FISH.reduce((a,f)=>a+RARITY[f.rarity].w,0);
    let acc=0,target=0;
    for (const f of FISH){ const w=RARITY[f.rarity].w; if(f.rarity===4){ target=(acc+w/2)/total; break;} acc+=w; }
    Math.random = () => target;
  });
  await page.click('#packBtn'); await page.waitForTimeout(2900);
  const r=await page.evaluate(()=>document.querySelector('.card')?.dataset.r);
  if(r==='4'){ got=true; } else { await page.click('#btnNext'); await page.waitForTimeout(220); }
}
await page.waitForTimeout(900);
// 静止（鼠标移出卡片）
await page.mouse.move(10,10); await page.waitForTimeout(500);
await page.screenshot({ path:'shots/card-r4.png' });
const box = await page.locator('.card').boundingBox();
// 倾斜：鼠标推到右上角，产生大角度
await page.mouse.move(box.x+box.width*0.95, box.y+box.height*0.05, { steps: 8 });
await page.waitForTimeout(700);
await page.screenshot({ path:'shots/card-r4-tilt.png' });
// 标签特写
const rar = await page.locator('.tankbox .tb-rar').boundingBox();
if (rar) {
  await page.screenshot({ path:'shots/ur-tag.png', clip:{ x:rar.x-6, y:rar.y-6, width:rar.width+12, height:rar.height+12 } });
}
const tf = await page.evaluate(()=>document.querySelector('.card').style.transform);
console.log(JSON.stringify({got, tf, errs}, null, 2));
await browser.close();
