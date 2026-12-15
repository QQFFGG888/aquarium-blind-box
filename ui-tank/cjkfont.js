// @ts-check
// Zpix (最像素, 12 px pixel font — the same face the game UI uses) rasterised to 1-bit glyphs for the pixelcore
// bitmap-font kit. Every CJK/ASCII glyph comes from the font file: no hand-drawn art, no approximated strokes.
//   const FONT_CJK = await loadZpixFont();   // browser only (FontFace + canvas 2D)
// Rasterising at its design size 12 px with alpha >= 128 keeps the 1-bit pixel grid; all glyphs share one line box
// (rows minY .. minY+H-1) so CJK and digits sit on the same baseline.

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const CJK = '抽卡图鉴水族箱包等级开启';

/**
 * @param {string} [url] woff2 URL relative to the page
 * @returns {Promise<any>} a pixelcore Font (name 'zpix', height 12)
 */
export async function loadZpixFont(url = './fonts/zpix.woff2') {
  const face = new FontFace('ZpixUi', `url(${url})`);
  await face.load();
  document.fonts.add(face);
  const SIZE = 12, CW = 32, CH = 24, ALPHA = 128;
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  ctx.font = `${SIZE}px ZpixUi`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.imageSmoothingEnabled = false;

  const chars = [...new Set([...(ASCII + CJK)])];
  /** @type {Map<string, { img: Uint8ClampedArray, adv: number, x1: number, y0: number, y1: number, ink: boolean }>} */
  const cells = new Map();
  let minY = CH, maxY = -1;
  for (const ch of chars) {
    ctx.clearRect(0, 0, CW, CH);
    ctx.fillText(ch, 0, 0);
    const adv = Math.max(1, Math.round(ctx.measureText(ch).width));
    const img = ctx.getImageData(0, 0, CW, CH).data;
    let x1 = -1, y0 = CH, y1 = -1, ink = false;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      if (img[(y * CW + x) * 4 + 3] >= ALPHA) { ink = true; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    cells.set(ch, { img, adv, x1, y0, y1, ink });
    if (ink && ch !== ' ') { if (y0 < minY) minY = y0; if (y1 > maxY) maxY = y1; }
  }
  const H = Math.max(1, maxY - minY + 1);                    // one shared line box (12 rows for Zpix)
  /** @type {Map<number, any>} */
  const glyphs = new Map();
  for (const ch of chars) {
    const c = cells.get(ch);
    const w = Math.max(Math.round(c.adv), c.ink ? c.x1 + 1 : 1);
    const bits = new Uint8Array(w * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < w && x < CW; x++) {
      const sy = minY + y;
      if (sy >= 0 && sy < CH && c.img[(sy * CW + x) * 4 + 3] >= ALPHA) bits[y * w + x] = 1;
    }
    glyphs.set(ch.codePointAt(0), { bits, w, h: H, adv: c.adv, yo: 0 });
  }
  // '?' stand-in for anything not rasterised (the kit warns once per missing char)
  const q = glyphs.get(63);
  const missing = q ? { ...q } : { bits: null, w: 0, h: 0, adv: 6, yo: 0 };
  const sp = cells.get(' ');
  return { name: 'zpix', height: H, lineHeight: H + 2, space: sp ? sp.adv : 4, glyphs, kern: new Map(), missing, scale: 1 };
}
