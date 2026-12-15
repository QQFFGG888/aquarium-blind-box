import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl'] });
const page = await browser.newPage({ viewport:{ width:480, height:900 } });
const errs=[]; page.on('pageerror',e=>errs.push('PE:'+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('CE:'+m.text());});
const r = await page.goto('https://aquarium-blind-box.app.workbuddy.host/?sharecode=X6JFOVOWX3', { waitUntil:'networkidle', timeout:60000 });
await page.waitForTimeout(3500);
const state = await page.evaluate(()=>({ ready: window.__ready, err: (window.__err||'').slice(0,120), loading: document.getElementById('loading')?.className }));
const mod = await page.evaluate(async ()=>{
  try { const t = await (await fetch('main.js')).text(); 
    return { hasFaceFix: t.includes('setFace(-dir)'), hasOldFace: /setFace\(dir\)/.test(t), len: t.length };
  } catch(e) { return { err: String(e) }; }
});
const ui = await page.evaluate(async ()=>{
  try { const t = await (await fetch('ui.js')).text(); 
    return { hasWobble: t.includes('bindCardWobble'), len: t.length };
  } catch(e) { return { err: String(e) }; }
});
console.log(JSON.stringify({status:r.status(), state, mod, ui, errs}, null, 2));
await browser.close();
