// 抽卡动画演示（docs/gacha-anim/）自动验证与截图：
//   node tools/shot_gacha.mjs
// 1) 打开页面（swiftshader 软件 WebGL），拦截 console error/warning 与 pageerror；用暂停 + 单步驱动做命中测试
//    （切方案 B / 切 UR / 点卡包开包 / 推进到 done / 点重播换下一张）。
// 2) 对 2 种方案 × 4 个稀有度按时间轴 seek + step(1) 截关键帧（dpr2，CDP captureScreenshot）→ shots/_gacc_<fx>_<rar>_<i>.png
// 3) 对 2 种方案 UR 按 0.07s 步进截 360×640 帧（dpr1）→ shots/_ggif_<fx>_<i>.png
// 4) 调用 tools/build_gacha_preview.py 合成对照表与 GIF。
// stdout 输出 JSON 错误数组（期望 []）。
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const url = pathToFileURL(path.resolve('docs/gacha-anim/index.html')).href;
const errs = [];
const warns = [];
const browser = await chromium.launch({
  headless: true,
  args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const attach = (page) => {
  page.on('pageerror', (e) => errs.push('PE:' + e.message));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error') errs.push('CE:' + t);
    else if (m.type() === 'warning') warns.push(t);
  });
};
/** 软件 WebGL 下整页截图很慢；用引擎自带读回通道 renderer.captureDataURL（关闭 captureSettle，取原始帧），
 *  在暂停 + step(1) 的确定性画面上抓帧（scale=2 时最近邻放大到 720×1280） */
const grab = async (page, file, scale) => {
  const data = await page.evaluate((s) => window.__gachaRenderer.captureDataURL('final', s), scale);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
};

// ---------- 1) 交互自检 + 关键帧（720×1280）
const ctx2 = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const page = await ctx2.newPage();
attach(page);
await page.goto(url);
await page.waitForFunction('window.__gacha && window.__px', null, { timeout: 20000 }).catch(() => errs.push('not ready'));
await page.waitForTimeout(500);
const state = () => page.evaluate(() => window.__gacha.state());
const step = async (n = 1) => page.evaluate((k) => window.__px.step(k), n);
const clickView = async (x, y) => {
  const p = await page.evaluate(([cx, cy]) => {
    const r = document.getElementById('view').getBoundingClientRect();
    return [r.left + cx * (r.width / 360), r.top + cy * (r.height / 640)];
  }, [x, y]);
  await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(40);
};
await page.evaluate(() => { window.__px.pause(true); window.__gachaRenderer.captureSettle = false; });
await step(1);
if ((await state()).phase !== 'idle') errs.push('initial phase != idle');
await grab(page, 'shots/gacha-idle.png', 2);

// 命中测试：切方案 B → 切 UR → 点卡包开包 → 单步推进到 done → 重播换下一张
await clickView(263, 22);
await step(2);
if ((await state()).fx !== 'B') errs.push('click fxB failed: ' + JSON.stringify(await state()));
await clickView(246, 528);
await step(2);
if ((await state()).rar !== 'UR') errs.push('click rarUR failed: ' + JSON.stringify(await state()));
await clickView(180, 270);
await step(2);
if ((await state()).phase !== 'play') errs.push('click pack failed: ' + JSON.stringify(await state()));
const fps = 1 / 60;
await step(Math.round(0.3 / fps));
const mid = await state();
if (!(mid.t > 0.2 && mid.phase === 'play')) errs.push('animation did not advance: ' + JSON.stringify(mid));
await step(140);
const done = await state();
if (done.phase !== 'done' || done.card !== '亚洲龙鱼' || done.level !== 4) errs.push('done state wrong: ' + JSON.stringify(done));
await clickView(180, 561);
await step(2);
const rp = await state();
if (rp.phase !== 'play' || rp.card === done.card) errs.push('replay did not start next card: ' + JSON.stringify(rp));

// 关键帧：方案 × 稀有度
const RARS = ['R', 'SR', 'SSR', 'UR'];
const FXS = ['A', 'B'];
const FRACS = [0.16, 0.28, 0.36, 0.46, 0.56, 0.70, 0.86, 1.0];
for (const fx of FXS) {
  for (const rar of RARS) {
    await page.evaluate(([f, r]) => { window.__gacha.set(f, r); window.__gacha.play(f, r); }, [fx, rar]);
    const d = (await state()).dur;
    for (let i = 0; i < FRACS.length; i++) {
      await page.evaluate((t) => { window.__gacha.seek(t); window.__px.step(1); }, FRACS[i] * d);
      await grab(page, `shots/_gacc_${fx}_${rar}_${i}.png`, 2);
    }
    await page.evaluate((t) => { window.__gacha.seek(t); window.__px.step(1); }, d + 0.35);
    const st = await state();
    if (st.phase !== 'done') errs.push(`seek hold ${fx}/${rar}: ${JSON.stringify(st)}`);
    await grab(page, `shots/_gacc_${fx}_${rar}_hold.png`, 2);
  }
}
await ctx2.close();

// ---------- 2) GIF 帧（360×640）：两种方案 UR 全流程
const ctx1 = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 });
const p1 = await ctx1.newPage();
attach(p1);
await p1.goto(url);
await p1.waitForFunction('window.__gacha && window.__px', null, { timeout: 20000 }).catch(() => errs.push('not ready (gif)'));
await p1.waitForTimeout(500);
await p1.evaluate(() => { window.__px.pause(true); window.__gachaRenderer.captureSettle = false; });
for (const fx of FXS) {
  await p1.evaluate((f) => { window.__gacha.set(f, 'UR'); window.__gacha.play(f, 'UR'); }, fx);
  const d = (await p1.evaluate(() => window.__gacha.state())).dur;
  const stepS = 0.07;
  let i = 0;
  for (let t = stepS; t <= d + 0.42; t += stepS, i++) {
    await p1.evaluate((tt) => { window.__gacha.seek(tt); window.__px.step(1); }, t);
    await grab(p1, `shots/_ggif_${fx}_${String(i).padStart(2, '0')}.png`, 1);
  }
  fs.writeFileSync(`shots/_ggif_${fx}_count.txt`, String(i));
}
await ctx1.close();
await browser.close();

// 字体缺字 / 警告检查
const missingWarn = warns.filter((l) => /no glyph/i.test(l));
if (missingWarn.length) errs.push('missing glyph warnings: ' + [...new Set(missingWarn)].slice(0, 6).join(' | '));

if (errs.length === 0) {
  const py = process.env.PYTHON || 'python';
  const comp = spawnSync(py, [path.resolve('tools/build_gacha_preview.py')], { encoding: 'utf8' });
  if (comp.status !== 0) errs.push('compose: ' + String(comp.stderr || comp.stdout || ('exit ' + comp.status)).trim().slice(0, 400));
  else if (comp.stdout) process.stderr.write(comp.stdout);
}
console.log(JSON.stringify(errs));
