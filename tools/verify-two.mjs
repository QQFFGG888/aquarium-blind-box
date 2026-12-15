import { createRequire } from 'node:module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--allow-file-access-from-files'] });
const ctx = await browser.newContext({ viewport:{ width:480, height:900 }, deviceScaleFactor:2, hasTouch:false });
const page = await ctx.newPage();
const errs=[]; page.on('pageerror',e=>errs.push('PE:'+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('CE:'+m.text());});
await page.addInitScript(()=>{ try{localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({v:1,packs:5,opened:12,owned:{'paracheirodon-innesi':2,'betta-splendens':1},tank:{'paracheirodon-innesi':2,'betta-splendens':1}}));}catch(e){} });
await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
await page.waitForTimeout(3400);

// 1) 浮卡：静止应无旋转
await page.click('#nav button[data-v="dex"]'); await page.waitForTimeout(700);
await page.click('#dex .dx:not(.lock)'); await page.waitForTimeout(900);
await page.mouse.move(10, 10); await page.waitForTimeout(500);
const rest = await page.evaluate(()=>{
  const c=document.querySelector('#cardModal .card');
  return { anim:getComputedStyle(c).animationName, tf:c.style.transform||'(none)' };
});
// 悬停卡片右侧
const box = await page.locator('#cardModal .card').boundingBox();
await page.mouse.move(box.x+box.width*0.9, box.y+box.height*0.2, { steps:6 });
await page.waitForTimeout(500);
const hoverA = await page.evaluate(()=>document.querySelector('#cardModal .card').style.transform);
// 移到左侧
await page.mouse.move(box.x+box.width*0.1, box.y+box.height*0.85, { steps:6 });
await page.waitForTimeout(500);
const hoverB = await page.evaluate(()=>document.querySelector('#cardModal .card').style.transform);
// 移出
await page.mouse.move(5,5); await page.waitForTimeout(700);
const back = await page.evaluate(()=>document.querySelector('#cardModal .card').style.transform);
await page.screenshot({ path:'shots/fix-card.png' });
await page.click('#cmClose'); await page.waitForTimeout(300);

// 2) 鱼朝向：记录两次位置与方向
await page.click('#nav button[data-v="tank"]'); await page.waitForTimeout(2500);
await page.screenshot({ path:'shots/fix-tank-a.png' });
await page.waitForTimeout(2500);
await page.screenshot({ path:'shots/fix-tank-b.png' });
console.log(JSON.stringify({rest, hoverA, hoverB, back, errs},null,2));
await browser.close();
