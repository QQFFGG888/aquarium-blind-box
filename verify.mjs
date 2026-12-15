import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('G:/workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const ROOT = path.resolve('web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end('nf'); return; }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((r) => server.listen(8899, '127.0.0.1', r));

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args });
const page = await browser.newPage({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 1 });
const errors = [], warns = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text());
  if (m.type() === 'warning' && /aquarium/i.test(m.text())) warns.push(m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
await page.goto('http://127.0.0.1:8899/index.html' + (process.env.Q||''), { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2600);
const status = await page.evaluate(() => ({
  ready: !!window.__ready,
  renderer: window.__state ? window.__state.renderer : 'unknown',
  errText: document.getElementById('err')?.textContent || '',
}));
const shots = path.resolve('shots');
async function shot(view, name, wait = 900) {
  await page.evaluate((v) => window.__ui && window.__ui.showView(v), view);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: path.join(shots, name) });
}
await shot('tank', (process.env.TAG||'g1')+'-tank.png', 1400);
await shot('pack', (process.env.TAG||'g1')+'-pack.png');
await shot('dex', (process.env.TAG||'g1')+'-dex.png');
await page.evaluate(() => window.__ui.showView('pack')); await page.waitForTimeout(150);
await page.click('#pack'); await page.waitForTimeout(1700);
await page.screenshot({ path: path.join(shots, (process.env.TAG||'g1')+'-reveal.png') });
const finalErr = await page.evaluate(() => document.getElementById('err')?.textContent || '');
console.log(JSON.stringify({ status, finalErr, errors, warns }, null, 2));
await browser.close(); server.close();
