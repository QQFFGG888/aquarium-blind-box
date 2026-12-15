// 抽卡页 UI + 开包动画（六镜：起手待机 → 捞网出现 → 入水捞取 → 搅动加快 → 搅动高潮 → 弹出卡片）截图与预览合成。
// 用法：node tools/shot_packanim.mjs   （stdout `[]` 表示全部断言通过；内部起临时静态服务，无需手动开服）
// 产物：shots/packseq-k0..5.png（6 关键帧画布原图 720×1280）、shots/packseq-pop.png（弹出整页，含「获得新鱼」）、
//       shots/ui-pack-{ready,cooling,zero}.png（界面三态）、shots/packseq-sheet.png（3×2 总览）、shots/packseq.gif（循环预览）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const SHOTS = path.join(ROOT, 'shots');
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  try {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    const fp = path.join(WEB, u === '/' ? 'index.html' : u);
    if (!fp.startsWith(WEB) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } catch (e) { res.writeHead(500); res.end('err'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const URL = `http://127.0.0.1:${PORT}/index.html`;

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });

async function newPage(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  return page;
}

// ── 1) 界面三态截图（就绪 / 冷却 / 零卡包） ──
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const page = await newPage(ctx);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  await sleep(2400);
  await page.screenshot({ path: path.join(SHOTS, 'ui-pack-ready.png') });
  await page.click('#qBtn');
  await sleep(1400);
  await page.screenshot({ path: path.join(SHOTS, 'ui-pack-cooling.png') });
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const page = await newPage(ctx);
  await page.addInitScript(() => { try { localStorage.setItem('aquarium-blind-box:v1', JSON.stringify({ v: 1, packs: 0, opened: 5, owned: { 'paracheirodon-innesi': 1, 'hoplisoma-panda': 1, 'betta-splendens': 1, 'carassius-auratus': 1 }, tank: { 'paracheirodon-innesi': 1 } })); } catch (e) {} });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  await sleep(2400);
  await page.screenshot({ path: path.join(SHOTS, 'ui-pack-zero.png') });
  await ctx.close();
}

// ── 2) 动画关键帧 + GIF 帧（SSR 神仙鱼 · seqDemo 直接驱动，不改存档） ──
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const page = await newPage(ctx);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  await sleep(1600);
  await page.evaluate(() => { window.__ui.seqDemo('pterophyllum-scalare'); });
  await page.waitForFunction(() => !!window.__packAnim, null, { timeout: 10000 });

  // 相位表断言
  const wantPhases = { idle: 0.1, appear: 0.62, dip: 1.3, stir: 1.86, peak: 2.4, pop: 2.66, hold: 2.95 };
  const got = await page.evaluate((want) => {
    const a = window.__packAnim; const o = {};
    for (const [k, t] of Object.entries(want)) o[k] = a.seek(t).phase;
    return { o, state: a.state(), meta: a.meta };
  }, wantPhases);
  for (const [k, t] of Object.entries(wantPhases)) {
    const exp = k === 'hold' ? 'hold' : k;
    // 2.95 在 hold；其余一一对应
    if (got.o[k] !== exp) errors.push(`phase@${t}s 期望 ${exp} 实际 ${got.o[k]}`);
  }
  if (!got.meta || !['R', 'SR', 'SSR', 'UR'].includes(got.meta.tag)) errors.push('meta.tag 异常 ' + JSON.stringify(got.meta));

  const grab = async (file) => {
    const dataUrl = await page.evaluate(() => document.querySelector('#gachaFx canvas.gacha-canvas').toDataURL('image/png'));
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  };

  // 6 关键帧（与示意图 0.0/0.4/1.0/1.6/2.2/2.8 同节点的代表画面）
  const KEY_T = [0.18, 0.72, 1.32, 1.88, 2.40, 2.92];
  for (let i = 0; i < KEY_T.length; i++) {
    await page.evaluate((t) => window.__packAnim.seek(t), KEY_T[i]);
    await sleep(120);
    await grab(path.join(SHOTS, `packseq-k${i}.png`));
  }
  // 弹出整页（含「获得新鱼」标签）
  await page.evaluate(() => window.__packAnim.seek(2.92));
  await sleep(260);
  const badge = await page.evaluate(() => { const b = document.querySelector('#gachaFx .ga-badge'); return { on: !!b && b.classList.contains('on'), text: b ? b.textContent : '' }; });
  if (!badge.on || badge.text !== '获得新鱼') errors.push('弹出帧缺少「获得新鱼」标签 ' + JSON.stringify(badge));
  await page.screenshot({ path: path.join(SHOTS, 'packseq-pop.png') });
  // GIF 帧：0 → 3.3s 每 0.07s 一帧
  const GIF_T = [];
  for (let t = 0; t <= 3.301; t += 0.07) GIF_T.push(+t.toFixed(2));
  for (let i = 0; i < GIF_T.length; i++) {
    await page.evaluate((t) => window.__packAnim.seek(t), GIF_T[i]);
    await sleep(35);
    await grab(path.join(SHOTS, `_seq_f${String(i).padStart(2, '0')}.png`));
  }
  await page.evaluate(() => window.__packAnim.skip());
  await sleep(300);
  await ctx.close();
}

await browser.close();
server.close();

// ── 3) 合成总览图 + GIF ──
const py = spawnSync('python', [path.join(ROOT, 'tools', 'build_packseq_preview.py')], { cwd: ROOT, encoding: 'utf8' });
if (py.status !== 0) errors.push('preview build fail: ' + (py.stderr || py.stdout || '').slice(0, 400));
// 清理临时 GIF 帧
for (const f of fs.readdirSync(SHOTS)) if (/^_seq_f\d+\.png$/.test(f)) fs.unlinkSync(path.join(SHOTS, f));

console.log(JSON.stringify(errors));
process.exit(errors.length ? 1 : 0);
