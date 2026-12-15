import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const ROOT = path.resolve('web');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.woff2':'font/woff2' };
const server = http.createServer((q,r)=>{
  let p = decodeURIComponent(q.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end('nf');return;}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});
  fs.createReadStream(f).pipe(r);
});
await new Promise(r=>server.listen(8901,'127.0.0.1',r));
const browser = await chromium.launch({
  executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']
});
const page = await browser.newPage({viewport:{width:430,height:900},deviceScaleFactor:1});
const errs=[]; const failedReq=[];
page.on('pageerror',e=>errs.push(String(e)));
page.on('requestfailed',req=>failedReq.push(req.url()+' '+(req.failure()?.errorText||'')));
await page.goto('http://127.0.0.1:8901/',{waitUntil:'networkidle'});
await page.waitForFunction(()=>window.__ready===true,{timeout:15000});

// 1) 字体加载与生效
const font = await page.evaluate(async()=>{
  await document.fonts.ready;
  const loaded=[...document.fonts].map(f=>({family:f.family,status:f.status}));
  const bodyFF=getComputedStyle(document.body).fontFamily;
  const zpixOK=document.fonts.check('13px Zpix');
  return {loaded,bodyFF,zpixOK};
});

// 2) 切到抽卡并开包，拿到一张卡测悬停
await page.evaluate(()=>window.__ui.showView('pack'));
await page.click('#pack');
await page.waitForTimeout(1600);
const cardInfo = await page.evaluate(()=>{
  const c=document.querySelector('#cardSlot .card');
  if(!c)return {hasCard:false};
  return {hasCard:true, hasGlare:!!c.querySelector('.glare'), r:c.dataset.r};
});
// 悬停前 rotate
const before = await page.evaluate(()=>getComputedStyle(document.querySelector('#cardSlot .card')).rotate);
const box = await page.locator('#cardSlot .card').boundingBox();
await page.mouse.move(box.x+box.width*0.7, box.y+box.height*0.3);
await page.waitForTimeout(500);
const after = await page.evaluate(()=>{
  const c=document.querySelector('#cardSlot .card');
  return {rotate:getComputedStyle(c).rotate, glareOpacity:getComputedStyle(c.querySelector('.glare')).opacity, mx:c.style.getPropertyValue('--mx'), my:c.style.getPropertyValue('--my')};
});
await page.screenshot({path:path.resolve('shots/v09-hover.png')});

console.log(JSON.stringify({font,cardInfo,hover:{before,after},errs,failedReq},null,2));
await browser.close(); server.close();
