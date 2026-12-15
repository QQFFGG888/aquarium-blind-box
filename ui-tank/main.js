// @ts-check
// 抽卡屏 — a full-screen UI over a lit deep-water backdrop (pixelcore ui route).
// World (baked, lit, palette-snapped): water planes, air bubbles, gold frame + scroll corners, badge, blind box, panel.
// UI layer (drawUi, exact palette tones, never lit): pills, tabs, swags, gems + %, CTA, stars, progress, pointer.
//   node $S/scripts/shot.mjs index.html --hud --out shots/ui.png --scale 2
import plan from './plan.json' with { type: 'json' };
import { createApp, setFrame, withUrlEnv, bakeScene, blockoutScene, buildPalette, registerPalette, hexToLinear, createUiTheme,
  createUiHits, drawPointer, font } from './engine/pixelcore.js';
import { loadZpixFont } from './cjkfont.js';
// Zpix 12 px from the project's font file, rasterised to 1-bit glyphs (no hand-drawn CJK art)
const FONT_CJK = await loadZpixFont();
const CH = FONT_CJK.height;
const drawText = font.draw, measureText = font.measure, scaleFont = font.scaleFont, FONT_BOLD = font.FONT_BOLD, FONT_TINY = font.FONT_TINY;

const [W, H] = plan.size;                                    // 720 x 1280
setFrame(W, H);

// ---- palette: the single source of truth ------------------------------------------------------
const WATER = [0x041a33, 0x062a4e, 0x0a3a64, 0x0d4a7c, 0x125e92, 0x1c78a4, 0x2c96b6];
const SEA   = [0x0a2f47, 0x11506d, 0x1a6f8b, 0x2892a6, 0x4cb9c9, 0x86dfe6];
const GOLD  = [0x452a08, 0x7a4f08, 0xb07600, 0xd99e12, 0xf3bd22, 0xfbdc4a, 0xfef3a0];
const TEAL  = [0x0c4a55, 0x146e78, 0x1e949c, 0x2fb8b2, 0x63dcd0, 0xb4f5e9];
const INK   = [0x081524, 0x1f3350, 0x3d5a7a, 0x6d8cab, 0xa9c3d8, 0xdcebf7, 0xffffff];
const PINK  = [0x5c1448, 0xa82a78, 0xe6509f, 0xff8fcb, 0xffc4ea];
const VIOL  = [0x2c2450, 0x4c3f78, 0x7d6bb0, 0xb9a8e0, 0xe4dcf8];
const CYAN  = [0x2f8fd0, 0x62c3f2, 0xa8e8ff];
const ALL = [...WATER, ...SEA, ...GOLD, ...TEAL, ...INK, ...PINK, ...VIOL, ...CYAN];

const B = blockoutScene(plan, { view: [W, H] });
registerPalette('pal', buildPalette({ colors: ALL }));
const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: 'pal', bloom: { halo: 0 }, lights: { dither: 0.02 } }));
// one local lamp: the blind box's halo, soft so its pool is a glow and not hard rings
const LIGHTS = [];   // no local lamp: a point light on a flat-normal 720x1280 frame stalls software WebGL; the halo is WATER ramp steps

// ---- world painters ---------------------------------------------------------------------------
const LAYERS = [
  { name: 'bg2', z: 0.9, parallax: [0.5, 0.5] },
  { name: 'bg1', z: 0.7, parallax: [0.75, 0.75] },
  { name: 'surface', z: 0.42, parallax: [1, 1], finish: true },
];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** ordered dither threshold 0..1 of a px @param {number} x @param {number} y */
const bay = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** deep water: centre glow, dark rim and top/bottom, three tapered diagonal shafts, whole ramp steps only (no dither:
 *  a lone px is speckle), with a gentle dome normal so the key models a value gradient across the plane @param {any} pb */
function paintWater(pb) {
  const cx = 360, cy = 500;
  for (let y = 0; y < H; y++) {
    const ny = (y - 470) / 2400;
    for (let x = 0; x < W; x++) {
      const nx = (x - 330) / 1600;
      const d = Math.hypot((x - cx) * 0.94, y - cy);
      let t = 3;                                              // WATER[3] body
      if (d > 640) t = 2;                                      // far corners fall to WATER[2]
      if (d < 270) t = 4;                                      // halo of the display WATER[4]
      if (y < 90) t = 2;
      if (y > 1195) t = 2;
      // shafts: 0.42 px x per px y, solid bands whose lower end tapers to a point
      const s = x - y * 0.42;
      for (const [lo, hi, yEnd] of [[30, 122, 600], [198, 254, 700], [336, 412, 520]]) {
        if (s >= lo && s <= hi && y < yEnd - (hi - s) * 1.6) { t += 1; break; }
      }
      pb.brush({ z: 0.9, occ: 0, emis: 0, nx, ny });
      pb.put(x, y, WATER[Math.min(5, t)]);
    }
  }
}

/** air layer: two bubble clusters flanking the pack + three sparkles @param {any} pb */
function paintAir(pb) {
  const BUB = [
    [230, 470, 9], [258, 512, 7], [222, 552, 5], [246, 594, 6], [214, 622, 4],
    [492, 466, 9], [512, 510, 7], [470, 550, 5], [500, 592, 6], [522, 622, 4],
  ];
  pb.brush({ z: 0.7, occ: 0, emis: 0, nx: 0, ny: 0 });
  for (const [bx, by, r] of BUB) {
    for (let y = Math.floor(by - r - 1); y <= by + r + 1; y++) for (let x = Math.floor(bx - r - 1); x <= bx + r + 1; x++) {
      const d = Math.hypot(x - bx, y - by);
      if (Math.abs(d - r + 0.4) < 1.25) pb.put(x, y, SEA[4]);
    }
    const hx = Math.round(bx - r * 0.55), hy = Math.round(by - r * 0.55);
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2 + (r > 6 ? 1 : 0); b++) pb.put(hx + a, hy + b, SEA[5]);
    if (r >= 6) { pb.put(hx + 1, hy - 1, CYAN[2]); pb.put(hx, hy - 1, SEA[5]); }
  }
  const SPK = [[282, 436, 5], [438, 434, 5], [360, 384, 4]];
  for (const [sx, sy, r] of SPK) {
    pb.brush({ z: 0.69, occ: 0, emis: 0, nx: 0, ny: 0 });
    for (let d = -(r + 2); d <= r + 2; d++) {
      const wd = Math.max(0, r - Math.abs(d));
      pb.put(sx, sy + d, wd ? GOLD[5] : SEA[5]);
      pb.put(sx + d, sy, wd ? GOLD[5] : SEA[5]);
    }
    pb.brush({ z: 0.68, occ: 0, emis: 0, nx: 0, ny: 0 });
    pb.rect(sx - 1, sy - 1, 3, 3, GOLD[6]);
  }
}

// ---- geometry helpers for the surface layer ---------------------------------------------------
/** @param {any} pb @param {number} z @param {number} [nx] @param {number} [ny] */
function setB(pb, z, nx = 0, ny = 0) { pb.brush({ z, occ: 0, emis: 0, nx, ny }); }

/** span [x0, x1] of row j of a rounded box @returns {[number, number]} */
function rspan(x, w, r, j, h) {
  r = Math.min(r, Math.floor(Math.min(w, h) / 2));
  const dy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
  const inset = dy > 0 ? Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy))) : 0;
  return [x + inset, x + w - 1 - inset];
}
/** @param {any} pb */
function fillRound(pb, x, y, w, h, r, color) {
  for (let j = 0; j < h; j++) { const [a, b] = rspan(x, w, r, j, h); if (b >= a) pb.hline(a, b, y + j, color); }
}
/** ring t px thick inside a rounded box @param {any} pb */
function ringRound(pb, x, y, w, h, r, t, color) {
  for (let j = 0; j < h; j++) {
    const [ox0, ox1] = rspan(x, w, r, j, h);
    const jj = j - t, hh = h - 2 * t;
    let ix0 = 1, ix1 = 0;
    if (jj >= 0 && jj < hh) [ix0, ix1] = rspan(x + t, w - 2 * t, Math.max(0, r - t), jj, hh);
    if (ix0 > ix1) { if (ox1 >= ox0) pb.hline(ox0, ox1, y + j, color); continue; }
    if (ox0 < ix0) pb.hline(ox0, Math.min(ox1, ix0 - 1), y + j, color);
    if (ox1 > ix1) pb.hline(Math.max(ox0, ix1 + 1), ox1, y + j, color);
  }
}
/** normal of a px in a ring: outer lip faces out, inner lip faces the centre @returns {[number, number]} */
function ringNormal(i, j, w, h, b, bv) {
  const dl = i, dr = w - 1 - i, dt = j, db = h - 1 - j;
  const m = Math.min(dl, dr, dt, db);
  const outer = m < bv, inner = m >= b - bv;
  if (!outer && !inner) return [0, 0];
  let sx = 0, sy = 0;
  if (dl <= dr && dl <= dt && dl <= db) sx = -1; else if (dr <= dl && dr <= dt && dr <= db) sx = 1;
  if (dt <= db && dt <= dl && dt <= dr) sy = -1; else if (db <= dt && db <= dl && db <= dr) sy = 1;
  if (!sx && !sy) return [0, 0];
  const s = sx && sy ? Math.SQRT1_2 : 1, dir = outer ? 1 : -1;
  return [sx * s * dir, sy * s * dir];
}
/** a recessed rounded frame + face, bevel normals lit by the key; returns the face box @param {any} pb */
function stampRound(pb, x, y, w, h, r, o) {
  const b = o.border ?? 4, zF = o.z, zR = o.z + (o.recess ?? 0.05), k = o.tilt ?? 0.8, bv = o.bevel ?? 2;
  setB(pb, zR);
  fillRound(pb, x + b, y + b, w - 2 * b, h - 2 * b, Math.max(1, r - b), o.face);
  for (let j = 0; j < h; j++) {
    const [ox0, ox1] = rspan(x, w, r, j, h);
    const jj = j - b, hh = h - 2 * b;
    let ix0 = 1, ix1 = 0;
    if (jj >= 0 && jj < hh) [ix0, ix1] = rspan(x + b, w - 2 * b, Math.max(0, r - b), jj, hh);
    for (let px = ox0; px <= ox1; px++) {
      if (px >= ix0 && px <= ix1) continue;
      const [nx, ny] = ringNormal(px - x, j, w, h, b, bv);
      pb.brush({ z: zF, occ: 0, emis: 0, nx: nx * k, ny: ny * k });
      pb.put(px, y + j, o.frame);
    }
  }
  return { x: x + b, y: y + b, w: w - 2 * b, h: h - 2 * b };
}
/** a disc with a dome (or concave) normal, like a medal or a bead @param {any} pb */
function dome(pb, cx, cy, R, color, z, k = 0.85, concave = false) {
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    const s = (concave ? -1 : 1) * k * Math.min(1, Math.sqrt(d2) * 1.12);
    pb.brush({ z, occ: 0, emis: 0, nx: dx * s, ny: dy * s });
    pb.put(x, y, color);
  }
}
/** 4-point diamond stud @param {any} pb */
function diamond(pb, x, y, r, color, z) {
  setB(pb, z);
  for (let dy = -r; dy <= r; dy++) { const wd = r - Math.abs(dy); pb.hline(x - wd, x + wd, y + dy, color); }
}
/** polyline in local corner coordinates (u right, v down), square nib t px, mapped and mirrored @param {any} pb */
function ornLine(pb, map, pts, t, color, z) {
  setB(pb, z, -0.35, -0.35);
  for (let s = 0; s < pts.length - 1; s++) {
    const [u0, v0] = pts[s], [u1, v1] = pts[s + 1];
    const n = Math.max(1, Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)));
    for (let k = 0; k <= n; k++) {
      const u = Math.round(u0 + ((u1 - u0) * k) / n), v = Math.round(v0 + ((v1 - v0) * k) / n);
      for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) { const p = map(u + a, v + b); pb.put(p[0], p[1], color); }
    }
  }
}
/** spiral points @returns {number[][]} */
function curl(cx, cy, r0, r1, turns, steps = 72, dir = 1) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const tt = i / steps, th = dir * tt * turns * Math.PI * 2, r = r0 + (r1 - r0) * tt;
    pts.push([Math.round(cx + Math.cos(th) * r), Math.round(cy + Math.sin(th) * r)]);
  }
  return pts;
}

/** four corners of gold scrollwork (L-spiral, two acanthus curls, studs, teal leaf) @param {any} pb */
function cornerOrn(pb, x0, y0, sx, sy, z) {
  const map = (/** @type {number} */ u, /** @type {number} */ v) => [x0 + sx * u, y0 + sy * v];
  // squared spiral 回纹 hugging the corner
  ornLine(pb, map, [[6, 6], [52, 6], [52, 26], [18, 26], [18, 14], [36, 14]], 5, GOLD[3], z);
  // acanthus curls along both arms
  ornLine(pb, map, curl(74, 20, 16, 3, 1.45, 72, 1), 4, GOLD[4], z);
  ornLine(pb, map, curl(20, 74, 16, 3, 1.45, 72, -1).map(([u, v]) => [v, u]), 4, GOLD[4], z);
  // inner stem to the diagonal + small meander
  ornLine(pb, map, [[40, 52], [58, 70]], 4, GOLD[3], z);
  ornLine(pb, map, [[42, 42], [52, 42], [52, 52], [42, 52]], 3, GOLD[2], z);
  // studs
  setB(pb, z + 0.001, -0.4, -0.4);
  for (const [u, v, r, c] of [[66, 46, 4, GOLD[5]], [46, 66, 4, GOLD[5]], [78, 60, 3, GOLD[5]], [60, 78, 3, GOLD[5]]]) {
    for (let dy = -r; dy <= r; dy++) { const wd = r - Math.abs(dy); for (let dx = -wd; dx <= wd; dx++) { const p = map(u + dx, v + dy); pb.put(p[0], p[1], c); } }
  }
  // teal leaf accents at the curls' outer ends
  setB(pb, z + 0.002, 0.2, -0.2);
  for (const [u, v] of [[90, 32], [32, 90]]) {
    for (let dy = -3; dy <= 3; dy++) {
      const p = map(u, v + dy); pb.put(p[0], p[1], Math.abs(dy) < 2 ? TEAL[4] : TEAL[3]);
    }
  }
}

/** gold fish motif on a disc @param {any} pb */
function fishMotif(pb, cx, cy, s, z) {
  setB(pb, z, -0.25, -0.25);
  pb.ellipse(cx - 2 * s, cy, 14 * s, 9 * s, GOLD[5]);                                  // body
  pb.tri(cx + 9 * s, cy, cx + 22 * s, cy - 11 * s, cx + 22 * s, cy + 11 * s, GOLD[4]);  // tail
  pb.tri(cx - 5 * s, cy - 8 * s, cx + 6 * s, cy - 8 * s, cx + 1 * s, cy - 15 * s, GOLD[5]); // dorsal fin
  pb.tri(cx - 4 * s, cy + 8 * s, cx + 5 * s, cy + 8 * s, cx + 1 * s, cy + 13 * s, GOLD[4]); // belly fin
  setB(pb, z - 0.002, 0, 0);
  pb.rect(cx - 11 * s, cy - 3 * s, 3, 3, SEA[0]);                                      // eye
  pb.rect(cx - 15 * s, cy + 2, 2, 2, GOLD[4]);                                          // mouth shade
  if (s > 0.8) pb.rect(cx - 6 * s, cy - 6 * s, 3, 2, GOLD[6]);
  pb.rect(cx - 1, cy - 5 * s, 2, 2, GOLD[6]);                                           // glint
}

/** the surface layer: frame, corners, badge, blind box, probability panel @param {any} pb @param {number} Z0 */
function paintOrnaments(pb, Z0) {
  // -- outer cyan line (inset 24 px, 3 px) and inner gold line (inset 36 px, 4 px)
  setB(pb, Z0, -0.55, -0.55);
  pb.rect(24, 24, W - 48, 3, SEA[3]); pb.rect(24, 24, 3, H - 48, SEA[3]);
  setB(pb, Z0, 0.55, 0.55);
  pb.rect(24, H - 27, W - 48, 3, SEA[2]); pb.rect(W - 27, 24, 3, H - 48, SEA[2]);
  setB(pb, Z0, -0.75, -0.75);
  pb.rect(36, 36, W - 72, 4, GOLD[3]); pb.rect(36, 36, 4, H - 72, GOLD[3]);
  setB(pb, Z0, 0.75, 0.75);
  pb.rect(36, H - 40, W - 72, 4, GOLD[2]); pb.rect(W - 40, 36, 4, H - 72, GOLD[2]);

  // -- corners (behind the badge)
  cornerOrn(pb, 46, 46, 1, 1, Z0 + 0.012);
  cornerOrn(pb, W - 46, 46, -1, 1, Z0 + 0.012);
  cornerOrn(pb, 46, H - 46, 1, -1, Z0 + 0.012);
  cornerOrn(pb, W - 46, H - 46, -1, -1, Z0 + 0.012);
  // -- top centre chevron
  ornLine(pb, (u, v) => [344 + u, 46 + v], [[0, 0], [16, 14], [32, 0]], 4, GOLD[4], Z0 + 0.01);

  // -- badge: gold medal disc + teal enamel + fish (nearer than the corner scroll it sits on)
  dome(pb, 100, 82, 32, GOLD[3], Z0 + 0.004, 0.85);
  dome(pb, 100, 82, 23, TEAL[1], Z0, 0.5, true);
  fishMotif(pb, 98, 83, 0.62, Z0 - 0.004);

  // -- blind box: gold frame, SEA face, stripes, gold inner line, crown beads, emblem, sparkles, pill
  const face = stampRound(pb, 252, 400, 228, 280, 22, { z: Z0 - 0.005, frame: GOLD[3], face: SEA[2], border: 10, recess: 0.05, bevel: 3 });
  const zFace = Z0 - 0.005 + 0.05;
  setB(pb, zFace - 0.002);
  for (let x = face.x + 14; x < face.x + face.w - 14; x++) {
    const band = Math.floor((x - face.x - 14) / 12);
    if (band % 2 === 1) pb.rect(x, face.y + 14, 1, face.h - 28, SEA[3]);
  }
  setB(pb, zFace - 0.012, -0.3, -0.3);
  ringRound(pb, face.x + 10, face.y + 10, face.w - 20, face.h - 20, 12, 4, GOLD[3]);
  // crown beads along the top edge
  for (let i = 0; i < 7; i++) dome(pb, 276 + i * 28, 402, 8, GOLD[4], Z0 - 0.02, 0.85);
  for (let i = 0; i < 7; i++) dome(pb, 290 + i * 28, 396, 4, GOLD[5], Z0 - 0.022, 0.85);
  // emblem
  dome(pb, 360, 524, 46, GOLD[3], Z0 - 0.012, 0.85);
  dome(pb, 360, 524, 35, SEA[1], Z0 - 0.014, 0.5, true);
  fishMotif(pb, 358, 526, 1.0, Z0 - 0.018);
  diamond(pb, 300, 472, 8, GOLD[5], Z0 - 0.016); diamond(pb, 420, 472, 8, GOLD[5], Z0 - 0.016);
  diamond(pb, 304, 576, 6, GOLD[4], Z0 - 0.016); diamond(pb, 416, 576, 6, GOLD[4], Z0 - 0.016);
  // bottom pill
  stampRound(pb, 324, 630, 72, 36, 14, { z: Z0 - 0.02, frame: GOLD[4], face: GOLD[3], border: 6, recess: 0.03, bevel: 2 });
  for (const cx of [348, 360, 372]) diamond(pb, cx, 648, 3, GOLD[5], Z0 - 0.03);

  // -- probability panel: dark hairline, blue frame, recessed face
  setB(pb, Z0 - 0.002, 0, 0);
  ringRound(pb, 71, 763, 586, 160, 22, 3, WATER[0]);
  stampRound(pb, 78, 770, 576, 148, 18, { z: Z0, frame: WATER[4], face: WATER[2], border: 6, recess: 0.05, bevel: 2 });
}

const stages = [
  { name: 'water', paint: (/** @type {any} */ ctx) => paintWater(ctx.layers.bg2) },
  { name: 'air', paint: (/** @type {any} */ ctx) => paintAir(ctx.layers.bg1) },
  { name: 'orn', paint: (/** @type {any} */ ctx) => paintOrnaments(ctx.layers.surface, 0.42) },
];

// ---- the UI layer (exact tones, never lit) ----------------------------------------------------
const theme = createUiTheme({
  ink: INK[0], fill: WATER[3], frame: WATER[5], frameLo: WATER[2], inner: WATER[0], cell: WATER[1],
  text: 0xffffff, textHi: 0xffffff, textDim: INK[4], textOff: INK[3], accent: GOLD[5],
  font: FONT_CJK, fontBold: FONT_CJK, fontTiny: FONT_TINY, shadow: SEA[0],
});
const hits = createUiHits({ theme, unit: 2 });
const params = new URLSearchParams(globalThis.location?.search ?? '');

// layout on the 360 x 640 unit grid
const TAB_Y = 90, TAB_H = 46;
const TABS = [
  { id: 'gacha', label: '抽卡', x: 40, w: 84 },
  { id: 'dex', label: '图鉴', x: 138, w: 84 },
  { id: 'tank', label: '水族箱', x: 236, w: 84 },
];
const PILLS = [
  { label: '卡包 5', kind: 'gold', x: 116, y: 28, w: 68, h: 26 },
  { label: '图鉴 3-10', kind: 'teal', x: 190, y: 28, w: 78, h: 26 },
  { label: '等级 5', kind: 'grey', x: 274, y: 28, w: 52, h: 26 },
];
const CTA = { id: 'open', x: 104, y: 486, w: 152, h: 60 };
const GEMS = [
  { pct: '46%', color: CYAN[2], hi: CYAN[2], mid: CYAN[1], lo: CYAN[0], gl: INK[6] },
  { pct: '32%', color: INK[6], hi: VIOL[4], mid: VIOL[3], lo: VIOL[1], gl: INK[6] },
  { pct: '16%', color: GOLD[5], hi: GOLD[6], mid: GOLD[4], lo: GOLD[2], gl: INK[6] },
  { pct: '6%', color: PINK[3], hi: PINK[4], mid: PINK[2], lo: PINK[1], gl: INK[6] },
];
const PCT_FONT = scaleFont(FONT_BOLD, 2);                    // 14 px caps like the CJK glyphs
for (const t of TABS) hits.add(t.id, t.x, TAB_Y, t.w, TAB_H);
hits.add(CTA.id, CTA.x - 26, CTA.y, CTA.w + 52, CTA.h);
if (params.get('disabled')) hits.setDisabled(params.get('disabled'), true);

let sel = 'gacha', picked = '', flash = 0;

// ---- UI primitives (unit grid) ----------------------------------------------------------------
function uiRound(ui, x, y, w, h, r, color) {
  for (let j = 0; j < h; j++) { const [a, b] = rspan(x, w, Math.min(r, h >> 1), j, h); if (b >= a) ui.rect(a, Math.round(y) + j, b - a + 1, 1, color); }
}
function uiDiamond(ui, x, y, r, color) {
  for (let dy = -r; dy <= r; dy++) { const wd = r - Math.abs(dy); ui.rect(x - wd, y + dy, wd * 2 + 1, 1, color); }
}
/** a rounded outline ring t units thick (draws only the ring, never fills the inside) */
function uiRing(ui, x, y, w, h, r, t, color) {
  const rr = Math.min(r, h >> 1);
  for (let j = 0; j < h; j++) {
    const [a, b] = rspan(x, w, rr, j, h);
    if (b < a) continue;
    if (j < t || j >= h - t) { ui.rect(a, y + j, b - a + 1, 1, color); continue; }
    const [ia, ib] = rspan(x + t, w - 2 * t, Math.max(0, rr - t), j - t, h - 2 * t);
    if (ia > a) ui.rect(a, y + j, ia - a, 1, color);
    if (b > ib) ui.rect(ib + 1, y + j, b - ib, 1, color);
  }
}
/** a pill / tab plate with outline, top light and bottom shade */
function uiPlate(ui, x, y, w, h, r, o) {
  uiRound(ui, x - 1, y - 1, w + 2, h + 2, r + 1, o.out);
  uiRound(ui, x + 1, y + 1, w - 2, h - 2, Math.max(1, r - 1), o.fill);
  if (o.top) uiRound(ui, x + 2, y + 2, w - 4, Math.min(o.topH ?? 5, h - 6), Math.max(1, r - 2), o.top);
  if (o.rim) ui.rect(x + 4, y + 2, w - 8, 1, o.rim);
  if (o.shade) { const sh = o.shadeH ?? 5; uiRound(ui, x + 2, y + h - 2 - sh, w - 4, sh, Math.max(1, r - 2), o.shade); }
  if (o.lip) ui.rect(x + 4, y + h - 2, w - 8, 1, o.lip);
}

function drawPill(ui, p) {
  const S = {
    gold: { out: GOLD[0], fill: GOLD[3], top: GOLD[4], rim: GOLD[5], shade: GOLD[2], lip: GOLD[1], text: GOLD[0], shadow: null },
    teal: { out: TEAL[0], fill: TEAL[2], top: TEAL[3], rim: TEAL[4], shade: TEAL[0], lip: TEAL[0], text: INK[6], shadow: TEAL[0] },
    grey: { out: INK[0], fill: INK[2], top: INK[3], rim: INK[4], shade: INK[1], lip: INK[0], text: INK[6], shadow: INK[0] },
  }[p.kind];
  uiPlate(ui, p.x, p.y, p.w, p.h, 8, { ...S, topH: 5, shadeH: 5 });
  drawText(ui, p.label, p.x + (p.w >> 1), p.y + ((p.h - CH) >> 1), { font: FONT_CJK, color: S.text, align: 'center', shadow: S.shadow ?? undefined });
}

/** @param {any} ui @param {any} t @param {string} state @param {boolean} selected */
function drawTab(ui, t, state, selected) {
  const dy = state === 'press' ? 1 : 0, y = TAB_Y + dy, h = TAB_H;
  const G = selected
    ? { out: GOLD[0], fill: GOLD[4], top: GOLD[5], rim: GOLD[6], shade: GOLD[2], lip: GOLD[1] }
    : { out: TEAL[0], fill: TEAL[2], top: TEAL[3], rim: TEAL[4], shade: TEAL[0], lip: TEAL[0] };
  const S = state === 'disabled'
    ? { out: INK[0], fill: INK[2], top: INK[3], rim: undefined, shade: INK[1], lip: INK[0] }
    : state === 'press'
      ? { ...G, fill: selected ? GOLD[3] : TEAL[1], top: selected ? GOLD[4] : TEAL[2], rim: undefined, shade: selected ? GOLD[1] : TEAL[0] }
      : state === 'hover'
        ? { ...G, fill: selected ? GOLD[5] : TEAL[3], top: selected ? GOLD[6] : TEAL[4], rim: selected ? INK[6] : GOLD[5] }
        : G;
  // drop lip under the plate
  if (state === 'disabled') uiRound(ui, t.x, y + 1, t.w, h + 1, 7, INK[0]);
  else uiRound(ui, t.x, TAB_Y + 3, t.w, h + 2, 7, selected ? GOLD[0] : TEAL[0]);
  uiPlate(ui, t.x, y, t.w, h, 7, { ...S, topH: 6, shadeH: 7 });
  const text = state === 'disabled' ? INK[4] : INK[6];
  const sh = selected ? GOLD[1] : TEAL[0];
  const out = state === 'disabled' ? INK[0] : selected ? GOLD[0] : TEAL[0];
  if (selected && state !== 'disabled') drawText(ui, t.label, t.x + (t.w >> 1), y + ((h - CH) >> 1), { font: FONT_CJK, color: out, align: 'center', outline: out });
  drawText(ui, t.label, t.x + (t.w >> 1), y + ((h - CH) >> 1), { font: FONT_CJK, color: text, align: 'center', shadow: state === 'disabled' ? undefined : sh });
}

function drawSwag(ui, cx, half, y0, sag) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const tt = k / 12, x = Math.round(cx + side * half * (1 - tt)), yy = Math.round(y0 + sag * tt * tt);
      ui.rect(x, yy, 2, 2, k % 2 ? GOLD[4] : GOLD[5]);
      ui.rect(x, yy + 1, 2, 1, k % 2 ? GOLD[3] : GOLD[4]);
    }
    const mx = Math.round(cx + side * half * 0.55), my = Math.round(y0 + sag * 0.3) + 2;
    uiDiamond(ui, mx, my, 3, GOLD[4]);
    uiDiamond(ui, mx, my, 1, GOLD[6]);
  }
  uiDiamond(ui, cx, y0 + sag + 6, 5, GOLD[5]);
  uiDiamond(ui, cx, y0 + sag + 6, 3, GOLD[4]);
  uiDiamond(ui, cx, y0 + sag + 6, 1, GOLD[6]);
  ui.rect(cx - 1, y0 + sag + 12, 2, 3, GOLD[4]);
  ui.rect(cx - 1, y0 + sag + 14, 2, 1, GOLD[2]);
}

function drawGem(ui, cx, cy, r, g) {
  for (let dy = -r; dy <= r; dy++) {
    const hw = r - Math.abs(dy);
    for (let dx = -hw; dx <= hw; dx++) {
      const c = dx + dy < -1 ? g.hi : dx + dy > 2 ? g.lo : g.mid;
      ui.rect(cx + dx, cy + dy, 1, 1, c);
    }
  }
  for (let dy = -r; dy <= r; dy++) {
    const hw = r - Math.abs(dy);
    ui.rect(cx + hw, cy + dy, 1, 1, g.lo); ui.rect(cx - hw, cy + dy, 1, 1, g.hi);
  }
  ui.rect(cx - 2, cy - Math.round(r * 0.45), 2, 2, g.gl);
}

/** the wing of the CTA: four feathers fanning out from the plate @param {any} ui */
function drawWing(ui, ax, y, dir, S) {
  const blades = [[6, 26], [14, 42], [23, 36], [32, 22]];   // [dy, length] in units
  for (const [dy, len] of blades) {
    const yy = y + dy;
    for (let i = 0; i < len; i++) {
      const t = Math.min(1, (len - i) / 7);                 // tip taper
      const thick = Math.max(2, Math.round(t * 10));
      const off = (10 - thick) >> 1;
      const x = dir < 0 ? ax - i - 1 : ax + i;
      for (let r = 0; r < thick; r++) {
        const c = r === 0 ? S.wingHi : r === thick - 1 ? S.wingLo : S.wing;
        ui.rect(x, yy + off + r, 1, 1, c);
      }
    }
    // dark separation line under each feather
    const x0 = dir < 0 ? ax - len + 4 : ax, x1 = dir < 0 ? ax : ax + len - 4;
    ui.rect(x0, yy + 10, x1 - x0, 1, S.wingLo);
  }
  ui.rect(dir < 0 ? ax - 1 : ax, y + 6, 1, 38, S.out);      // seam against the plate
}

/** @param {any} ui @param {string} state */
function drawCta(ui, state) {
  const { x, w, h } = CTA;
  const S = state === 'disabled'
    ? { out: INK[0], fill: INK[2], top: INK[3], rim: undefined, shade: INK[1], lip: INK[0], wing: INK[2], wingHi: INK[3], wingLo: INK[1], text: INK[4], tOut: INK[0], tSh: undefined }
    : state === 'press'
      ? { out: GOLD[0], fill: GOLD[3], top: GOLD[4], rim: undefined, shade: GOLD[1], lip: GOLD[0], wing: GOLD[3], wingHi: GOLD[4], wingLo: GOLD[1], text: INK[6], tOut: GOLD[0], tSh: GOLD[1] }
      : state === 'hover'
        ? { out: GOLD[0], fill: GOLD[5], top: GOLD[6], rim: INK[6], shade: GOLD[3], lip: GOLD[2], wing: GOLD[5], wingHi: GOLD[6], wingLo: GOLD[3], text: INK[6], tOut: GOLD[0], tSh: GOLD[2] }
        : { out: GOLD[0], fill: GOLD[4], top: GOLD[5], rim: GOLD[6], shade: GOLD[2], lip: GOLD[1], wing: GOLD[4], wingHi: GOLD[5], wingLo: GOLD[2], text: INK[6], tOut: GOLD[0], tSh: GOLD[1] };
  const dy = state === 'press' ? 2 : 0;
  const y = CTA.y + dy;
  if (state !== 'press') uiRound(ui, x + 2, CTA.y + 6, w - 4, h + 4, 8, SEA[0]);   // ground shadow
  drawWing(ui, x - 2, y + 6, -1, S);
  drawWing(ui, x + w + 2, y + 6, 1, S);
  uiRound(ui, x - 1, y - 1, w + 2, h + 2, 9, S.out);
  uiRound(ui, x + 1, y + 1, w - 2, h - 2, 8, S.fill);
  uiRound(ui, x + 3, y + 3, w - 6, 16, 6, S.top);
  if (S.rim) ui.rect(x + 8, y + 3, w - 16, 1, S.rim);
  uiRound(ui, x + 3, y + h - 16, w - 6, 13, 6, S.shade);
  ui.rect(x + 8, y + h - 4, w - 16, 1, S.lip);
  if (state !== 'disabled') {
    for (const sx of [x + 7, x + w - 10]) { ui.rect(sx, y + 7, 3, 3, GOLD[6]); ui.rect(sx, y + 9, 3, 1, GOLD[2]); }
    for (const sx of [x + 7, x + w - 10]) { ui.rect(sx, y + h - 11, 3, 3, GOLD[2]); ui.rect(sx, y + h - 11, 3, 1, GOLD[1]); }
  }
  if (state === 'hover') { uiDiamond(ui, x + w - 16, y - 2, 4, GOLD[6]); uiDiamond(ui, x + 14, y + 6, 3, INK[6]); }
  const tx = x + (w >> 1), ty = y + ((h - CH) >> 1);
  drawText(ui, '开启卡包', tx, ty, { font: FONT_CJK, color: S.tOut, align: 'center', outline: S.tOut });
  drawText(ui, '开启卡包', tx, ty, { font: FONT_CJK, color: S.text, align: 'center', shadow: S.tSh });
}

function drawStars(ui) {
  for (let i = 0; i < 9; i++) {
    const cx = 180 + (i - 4) * 17, cy = 566;
    for (let d = -5; d <= 5; d++) {
      const wd = Math.max(0, 4 - Math.abs(d));
      ui.rect(cx - wd, cy + d, wd * 2 + 1, 1, GOLD[4]);
      ui.rect(cx + d, cy - wd, 1, wd * 2 + 1, GOLD[4]);
    }
    uiDiamond(ui, cx, cy, 2, GOLD[5]);
    ui.rect(cx - 1, cy - 1, 2, 2, GOLD[6]);
  }
}

function drawBar(ui) {
  const x = 44, y = 578, w = 272, h = 24;
  uiRound(ui, x - 1, y - 1, w + 2, h + 2, 6, GOLD[0]);
  uiRound(ui, x, y, w, h, 5, GOLD[2]);
  uiRound(ui, x + 2, y + 2, w - 4, h - 4, 4, SEA[0]);
  ui.rect(x + 5, y + 2, w - 10, 1, WATER[0]);
  for (let i = 0; i < 4; i++) {
    const sx = x + 10 + i * 27, sw = 24;
    uiRound(ui, sx, y + 6, sw, 13, 2, GOLD[3]);
    uiRound(ui, sx + 1, y + 6, sw - 2, 5, 2, GOLD[4]);
    ui.rect(sx + 2, y + 7, sw - 4, 1, GOLD[6]);
    ui.rect(sx + 2, y + 16, sw - 4, 2, GOLD[2]);
  }
  drawText(ui, '5/9', x + w - 8, y + 10, { font: FONT_TINY, color: INK[4], align: 'right', shadow: WATER[0] });
}

// ---- scene ------------------------------------------------------------------------------------
/** @param {any} app */
const scene = (app) => ({
  camera: { x: B.first[0], y: B.first[1] },
  update() {
    const id = hits.update(app.input);
    if (id) {
      picked = id;
      if (id === 'open') flash = 36;
      else if (TABS.some((t) => t.id === id)) sel = id;
    }
    if (flash > 0) flash--;
  },
  /** @param {any} ui */
  drawUi(ui) {
    for (const p of PILLS) drawPill(ui, p);
    for (const t of TABS) {
      drawTab(ui, t, hits.state(t.id), t.id === sel);
      drawSwag(ui, t.x + (t.w >> 1), (t.w >> 1) - 10, TAB_Y + TAB_H + 1, 11);
    }
    const cy = 422;
    for (let i = 0; i < 4; i++) {
      const g = GEMS[i], tw = measureText(g.pct, PCT_FONT);
      const cx = 39 + (i + 0.5) * 72;
      const gx = Math.round(cx - (14 + 5 + tw) / 2) + 7;
      drawGem(ui, gx, cy, 7, g);
      drawText(ui, g.pct, gx + 12, cy - 7, { font: PCT_FONT, color: g.color, shadow: SEA[0] });
    }
    if (flash > 0) {
      const k = Math.floor((36 - flash) / 6), grow = 2 + k * 2;
      const col = flash > 12 ? GOLD[5] : GOLD[3];
      uiRing(ui, 126 - grow, 200 - grow, 114 + grow * 2, 140 + grow * 2, 12 + grow, 2, col);
      uiRing(ui, 122 - grow, 196 - grow, 122 + grow * 2, 148 + grow * 2, 14 + grow, 1, flash > 12 ? GOLD[3] : GOLD[2]);
    }
    drawCta(ui, hits.state(CTA.id));
    drawStars(ui);
    drawBar(ui);
    drawPointer(ui, app.input.pointer, theme);
  },
  enter() {
    const baked = bakeScene({ layers: LAYERS, stages, view: [W, H], size: [W, H], seed: 7 });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('pal');
    app.setLayers(baked);
    /** @type {any} */ (globalThis).__px.bake = baked.stats;
  },
  /** @param {any} r */
  render(r) { for (const l of LIGHTS) r.addLight(l); },
  inspect: () => ({ warnings: B.warnings, sel, picked, flash, hover: hits.hover, focus: hits.focus, lamps: LIGHTS.length, regions: plan.regions.length }),
  boxes: () => {
    const out = [];
    for (const t of TABS) { const r = hits.rect(t.id); out.push({ name: t.id, state: hits.state(t.id), x: r.x * 2, y: r.y * 2, w: r.w * 2, h: r.h * 2 }); }
    out.push({ name: 'open', state: hits.state(CTA.id), x: CTA.x * 2, y: CTA.y * 2, w: CTA.w * 2, h: CTA.h * 2 });
    out.push({ name: 'pack', state: 'idle', x: 252, y: 392, w: 228, h: 288 });
    out.push({ name: 'prob', state: 'idle', x: 78, y: 770, w: 576, h: 148 });
    out.push({ name: 'bar', state: 'idle', x: 88, y: 1156, w: 544, h: 48 });
    return out;
  },
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H,
  seed: 7, uiUnit: 'frame', rendererOptions: { depth: B.stack.depth }, scenes: { main: scene }, initial: 'main', input: { preset: 'menu' } });
const px = /** @type {any} */ (globalThis).__px;
if (px) px.lights = () => LIGHTS;
app.start();
