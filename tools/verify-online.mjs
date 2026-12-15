import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl'] });
const page = await browser.newPage({ viewport:{ width:480, height:900 }, deviceScaleFactor:2 });
const errs=[]; page.on('pageerror',e=>errs.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
page.on('response', r=>{ if(r.status()>=400) errs.push('HTTP '+r.status()+' '+r.url()); });
await page.goto('https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3', { waitUntil:'networkidle', timeout:60000 });
await page.waitForTimeout(2500);
const st = await page.evaluate(()=>({
  title: document.title,
  hasCanvas: !!document.querySelector('#packCanvas'),
  hasBtn: !!document.getElementById('packBtn'),
  ready: !!window.__ready,
  errBox: (document.getElementById('err')?.textContent||'').slice(0,120)
}));
await page.screenshot({ path:'shots/online-check.png' });
console.log(JSON.stringify({st, errs}, null, 2));
await browser.close();
