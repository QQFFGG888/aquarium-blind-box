// 导出水族箱底栏鱼种选择条专用鱼图：直接复制卡牌同款鱼图（图鉴缩略卡内 1:1 使用的 thumb_<id>.png）
//   docs/card-faces/fish/thumb_<id>.png → web/assets/barfish/<id>.png
// 底栏缩略框 84×52 内按原生像素 1:1 居中绘制（不缩放），与卡牌显示完全一致。
// 用法：node tools/export_barfish.mjs
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const data = fs.readFileSync(path.join(ROOT, 'web/data.js'), 'utf8');
const ids = [...data.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
const srcDir = path.join(ROOT, 'docs/card-faces/fish');
const outDir = path.join(ROOT, 'web/assets/barfish');
fs.mkdirSync(outDir, { recursive: true });
let ok = 0;
const missing = [];
for (const id of ids) {
  const src = path.join(srcDir, 'thumb_' + id + '.png');
  if (!fs.existsSync(src)) { missing.push(id); continue; }
  fs.copyFileSync(src, path.join(outDir, id + '.png'));
  ok++;
}
console.log(JSON.stringify({ ids: ids.length, copied: ok, missing }));
if (ids.length !== 50 || ok !== ids.length) process.exit(1);
