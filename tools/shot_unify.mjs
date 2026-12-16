// 360×640 像素颗粒统一 — 本机截图核对（1080P = 360×640@3 → 1080×1920 截图）
// 用法：node tools/shot_unify.mjs [url]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = process.argv[2] || 'http://127.0.0.1:8899/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await page.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(600);

const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
const info = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const rect = (s) => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  const sc = document.getElementById('scaler').getBoundingClientRect();
  return {
    viewport: [innerWidth, innerHeight, devicePixelRatio],
    scaler: [sc.left, sc.top, sc.width, sc.height],
    k: getComputedStyle(document.getElementById('scaler')).getPropertyValue('--k'),
    docScroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    topbar: rect('#topbar'), frame: rect('#topbar .tb-frame'), crest: rect('#topbar .crest'),
    plate: rect('#topbar .titleplate'), title: rect('#topbar .tp-txt'), tpBar: rect('#topbar .tp-bar'),
    vorn: rect('#topbar .vorn'),
    pack: rect('#topbar .s-pack'), dex: rect('#topbar .s-dex'), lv: rect('#topbar .s-lv'),
    tabs: rect('#topbar .tabs'), tabOn: rect('#topbar .tab.on'), tab0: rect('#topbar .tab'),
    titleFs: getComputedStyle(q('#topbar .tp-txt')).fontSize,
    stage: rect('#stage'), canvas: rect('#packCanvas'), plaque: rect('#poolPlaque'),
    quota: rect('#quota'), qBtn: rect('#qBtn'), qSub: (() => { const e = q('#qSub'); return e ? [e.scrollWidth, e.clientWidth] : null; })(),
    packBtn: rect('#packBtn'), pbTxt: rect('#packBtn .pb-txt'), pbIco: rect('#packBtn .pb-ico'), pbField: rect('#packBtn .pb-field'),
    hint: rect('#hint'),
    stc: [rect('#stage .stc.tl'), rect('#stage .stc.bl')],
    /* overflow scan: elements whose scrollWidth > clientWidth + 1 */
    overflow: [...document.querySelectorAll('#topbar *, #v-pack *, #quota *, #packBtn *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0).map((e) => (e.id || e.className) + ':' + e.scrollWidth + '>' + e.clientWidth).slice(0, 10),
  };
});
console.log('PACK', JSON.stringify(info, null, 1));
await page.screenshot({ path: 'shots/unify-pack.png' });
// 局部放大：顶栏 360×70 → 2× 截图裁切
await page.screenshot({ path: 'shots/unify-topbar.png', clip: { x: 0, y: 0, width: 360, height: 70 } });

// 水族箱
await page.click('#nav button[data-v="tank"]');
await sleep(1600);
const tank = await page.evaluate(() => {
  const rect = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  const cv = document.getElementById('view');
  const chip = document.querySelector('.fishchip');
  const c2 = chip ? chip.querySelector('canvas') : null;
  return { box: rect('#tankBox'), view: rect('#view'), buf: cv ? [cv.width, cv.height] : null, bar: rect('#tankBar'), chip: rect('.fishchip'), chipCanvas: c2 ? rect('.fishchip canvas') : null, chipCss: c2 ? [c2.style.width, c2.style.height] : null, scrollX: document.getElementById('tankBar')?.scrollWidth };
});
console.log('TANK', JSON.stringify(tank));
await page.screenshot({ path: 'shots/unify-tank.png' });

// 图鉴
await page.click('#nav button[data-v="dex"]');
await sleep(700);
const dex = await page.evaluate(() => {
  const rect = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  const d = document.getElementById('dex');
  return { view: rect('#v-dex'), first: rect('.dx'), img: rect('.dx .th15 img'), cols: getComputedStyle(d).gridTemplateColumns, nm: rect('.dx .nm'), lt: rect('.dx .lt'), scrollH: d.scrollHeight };
});
console.log('DEX', JSON.stringify(dex));
await page.screenshot({ path: 'shots/unify-dex.png' });

// 浮卡
await page.click('.dx:not(.lock)');
await sleep(500);
console.log('MODAL', JSON.stringify(await page.evaluate(() => {
  const rect = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  return { modal: rect('#cardModal'), card: rect('#cmStage .card'), face: rect('#cmStage .face'), close: rect('#cmClose') };
})));
await page.screenshot({ path: 'shots/unify-modal.png' });
await page.click('#cmClose');
await sleep(300);

// 开包动画 → 揭示
await page.click('#nav button[data-v="pack"]');
await sleep(600);
await page.click('#packBtn');
await page.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
await page.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
await page.evaluate(() => window.__packAnim && window.__packAnim.seek(2.92));
await sleep(350);
console.log('ANIM', JSON.stringify(await page.evaluate(() => {
  const c = document.querySelector('#gachaFx canvas.gacha-canvas'); const r = c.getBoundingClientRect();
  const fx = document.getElementById('gachaFx').getBoundingClientRect();
  return { canvas: [r.left, r.top, r.width, r.height], buf: [c.width, c.height], fxTop: fx.top, badge: (() => { const b = document.querySelector('.ga-badge'); const br = b.getBoundingClientRect(); return [br.top, br.height, getComputedStyle(b).fontSize]; })() };
})));
await page.screenshot({ path: 'shots/unify-anim-pop.png' });
await page.evaluate(() => window.__packAnim && window.__packAnim.skip());
await page.waitForSelector('#v-reveal.on', { timeout: 8000 });
await sleep(700);
console.log('REVEAL', JSON.stringify(await page.evaluate(() => {
  const rect = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  return { view: rect('#v-reveal'), card: rect('#cardSlot .card'), face: rect('#cardSlot .face'), btn: rect('#btnNext'), btns: rect('#v-reveal .btns') };
})));
await page.screenshot({ path: 'shots/unify-reveal.png' });

console.log('ERRS', JSON.stringify(errs.slice(0, 10)));
await browser.close();
