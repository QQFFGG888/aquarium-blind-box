// 像素颗粒统一 — 本机截图核对（默认 1080P = 360×640@3 → 1080×1920 截图）
// 用法：node tools/shot_unify.mjs [url] [w] [h] [dpr] [prefix]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = process.argv[2] || 'http://127.0.0.1:8899/index.html';
const VW = +(process.argv[3] || 360), VH = +(process.argv[4] || 640), DPR = +(process.argv[5] || 3);
const PFX = process.argv[6] || 'unify';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await page.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('done'); }, null, { timeout: 5000 }).catch(() => {});
await sleep(600);

const info = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const rect = (s) => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); const sc = document.getElementById('scaler').getBoundingClientRect(); const k = sc.width / 360; return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  const logical = (sel) => { const e = q(sel); if (!e) return null; const sc = document.getElementById('scaler'); const r = e.getBoundingClientRect(); const sr = sc.getBoundingClientRect(); const s = sr.width / 360; return [Math.round((r.left - sr.left) / s), Math.round((r.top - sr.top) / s), Math.round(r.width / s), Math.round(r.height / s)]; };
  const sc = document.getElementById('scaler');
  const cs = getComputedStyle(sc);
  const over = [];
  document.querySelectorAll('#topbar *, #v-pack *, #quota *, #packBtn *').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0) over.push((e.id || e.className) + ':' + e.scrollWidth + '>' + e.clientWidth); });
  return {
    viewport: [innerWidth, innerHeight, devicePixelRatio],
    k: cs.getPropertyValue('--k').trim(), H: cs.getPropertyValue('--H').trim(), logW: sc.clientWidth, logH: sc.clientHeight,
    scalerCss: [sc.style.width, sc.style.height], transform: cs.transform,
    scalerRect: [sc.getBoundingClientRect().left, sc.getBoundingClientRect().top, sc.getBoundingClientRect().width, sc.getBoundingClientRect().height].map((v) => Math.round(v * 100) / 100),
    docScroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    topbar: logical('#topbar'), plate: logical('#topbar .titleplate'), title: logical('#topbar .tp-txt'), vorn: logical('#topbar .vorn'),
    packBox: logical('#topbar .s-pack'), dexBox: logical('#topbar .s-dex'), lvBox: logical('#topbar .s-lv'), tabs: logical('#topbar .tabs'), tabOn: logical('#topbar .tab.on'),
    crest: !!q('#topbar .crest'), plaque: !!q('#poolPlaque'),
    titleFs: getComputedStyle(q('#topbar .tp-txt')).fontSize,
    stage: logical('#stage'), packWrap: logical('#packWrap'), canvas: logical('#packCanvas'),
    stc: [logical('#packWrap .stc.tl'), logical('#packWrap .stc.br')],
    fx: { rays: document.querySelectorAll('#stageFx .ray').length, sparks: document.querySelectorAll('#stageFx .spark').length, bubs: document.querySelectorAll('#stageFx .bub').length, anim: [...document.querySelectorAll('#stageFx *')].filter((e) => getComputedStyle(e).animationName !== 'none').length },
    quota: logical('#quota'), qBtn: logical('#qBtn'), qBtnBg: getComputedStyle(q('#qBtn')).backgroundColor, qBtnColor: getComputedStyle(q('#qBtn')).color,
    packBtn: logical('#packBtn'), zigs: document.querySelectorAll('#packBtn .pb-zig, #packBtn .pb-zig-top, #packBtn .pb-zig-bot').length,
    pbTxt: logical('#packBtn .pb-txt'), pbIco: logical('#packBtn .pb-ico'), pbField: logical('#packBtn .pb-field'), pbSub: logical('#packBtn .pb-sub'),
    hint: logical('#hint'),
    overflow: over,
    scrollbar: { dex: getComputedStyle(q('#dex')).scrollbarWidth, bar: getComputedStyle(q('#tankBar')).scrollbarWidth },
  };
});
console.log('PACK', JSON.stringify(info));
await page.screenshot({ path: `shots/${PFX}-pack.png` });
await page.screenshot({ path: `shots/${PFX}-topbar.png`, clip: { x: info.scalerRect[0], y: info.scalerRect[1], width: info.scalerRect[2], height: Math.min(VH, info.scalerRect[2] * 70 / 360) } });

// 水族箱
await page.click('#nav button[data-v="tank"]');
await sleep(1600);
const tank = await page.evaluate(() => {
  const logical = (s) => { const e = document.querySelector(s); if (!e) return null; const sc = document.getElementById('scaler'); const sr = sc.getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; };
  const cv = document.getElementById('view');
  return { view: logical('#view'), buf: cv ? [cv.width, cv.height] : null, bar: logical('#tankBar'), chip: logical('.fishchip'), chipCanvas: logical('.fishchip canvas'), scrollX: document.getElementById('tankBar')?.scrollWidth };
});
console.log('TANK', JSON.stringify(tank));
await page.screenshot({ path: `shots/${PFX}-tank.png` });

// 图鉴
await page.click('#nav button[data-v="dex"]');
await sleep(700);
const dex = await page.evaluate(() => {
  const logical = (s) => { const e = document.querySelector(s); if (!e) return null; const sc = document.getElementById('scaler'); const sr = sc.getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; };
  const d = document.getElementById('dex');
  return { view: logical('#v-dex'), first: logical('.dx'), img: logical('.dx .th15 img'), cols: getComputedStyle(d).gridTemplateColumns, scrollH: d.scrollHeight, clientH: d.clientHeight };
});
console.log('DEX', JSON.stringify(dex));
await page.screenshot({ path: `shots/${PFX}-dex.png` });

// 开包动画 → 揭示
await page.click('#nav button[data-v="pack"]');
await sleep(500);
await page.click('#packBtn');
await page.waitForSelector('#gachaFx.on canvas.gacha-canvas', { timeout: 8000 });
await page.waitForFunction(() => !!window.__packAnim, null, { timeout: 8000 }).catch(() => {});
await page.evaluate(() => window.__packAnim && window.__packAnim.seek(2.92));
await sleep(350);
const anim = await page.evaluate(() => {
  const c = document.querySelector('#gachaFx canvas.gacha-canvas'); const r = c.getBoundingClientRect();
  const sr = document.getElementById('scaler').getBoundingClientRect(); const k = sr.width / 360;
  const fx = document.getElementById('gachaFx').getBoundingClientRect();
  const b = document.querySelector('.ga-badge'); const br = b.getBoundingClientRect();
  return { canvas: [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)], buf: [c.width, c.height], css: [c.style.width, c.style.height], fxTop: Math.round((fx.top - sr.top) / k), badge: [Math.round((br.top - sr.top) / k), Math.round(br.height / k)] };
});
console.log('ANIM', JSON.stringify(anim));
await page.screenshot({ path: `shots/${PFX}-anim-pop.png` });
await page.evaluate(() => window.__packAnim && window.__packAnim.skip());
await page.waitForSelector('#v-reveal.on', { timeout: 8000 });
await sleep(700);
const reveal = await page.evaluate(() => {
  const logical = (s) => { const e = document.querySelector(s); if (!e) return null; const sc = document.getElementById('scaler'); const sr = sc.getBoundingClientRect(); const k = sr.width / 360; const r = e.getBoundingClientRect(); return [Math.round((r.left - sr.left) / k), Math.round((r.top - sr.top) / k), Math.round(r.width / k), Math.round(r.height / k)]; };
  return { view: logical('#v-reveal'), card: logical('#cardSlot .card'), face: logical('#cardSlot .face'), btn: logical('#btnNext'), cardTopVar: getComputedStyle(document.getElementById('scaler')).getPropertyValue('--cardTop').trim() };
});
console.log('REVEAL', JSON.stringify(reveal));
await page.screenshot({ path: `shots/${PFX}-reveal.png` });

console.log('ERRS', JSON.stringify(errs.slice(0, 10)));
await browser.close();
