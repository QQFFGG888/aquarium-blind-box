// 线上内容审计（v15 卡面 + 顶部信息栏 + 开包即结算 + 等级菱点 + 鱼缸捞网待机 + 卡包补给 + 四阶段捞鱼开包动画 + 加厚屏幕像素边框 + 明亮字体 + 图鉴卡面式鱼卡）：只读文本标记，不跑渲染。
// 用法：node tools/audit-online.mjs   （全部通过 exit 0）
const BASE = 'https://aquarium-blind-box.app.workbuddy.host/';
const URL = BASE + '?sharecode=X6JFOVOWX3';
const FAILS = [];
const need = (ok, msg, extra) => { if (!ok) FAILS.push(msg + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); };
// 先访问分享链接拿会话 Cookie（直接请求静态资源会 403）
let COOKIE = '';
{
  const r0 = await fetch(URL, { redirect: 'manual' });
  COOKIE = (r0.headers.getSetCookie ? r0.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
  if (!COOKIE) { const sc = r0.headers.get('set-cookie'); if (sc) COOKIE = sc.split(';')[0]; }
}
const get = async (p) => {
  const r = await fetch(BASE + p, { cache: 'no-store', headers: COOKIE ? { cookie: COOKIE } : {} });
  return { ok: r.ok, status: r.status, text: r.ok ? await r.text() : '' };
};
const sizeOf = async (p) => {
  const r = await fetch(BASE + p, { cache: 'no-store', headers: COOKIE ? { cookie: COOKIE } : {} });
  return r.ok ? (await r.arrayBuffer()).byteLength : 0;
};

const index = await get('index.html');
const data = await get('data.js');
const ui = await get('ui.js');
const css = await get('ui.css');
const stage = await get('packstage.js');
const anim = await get('packanim.js');
const scene = await get('tankscene.js');
const spin = await get('assets/pack/pack_spin.png');
const tankjs = await get('tank2d.js');
const sizesRaw = await get('fish/sizes.json');
const oldGacha = await get('gacha-stage.html');
const bgPxSize = await sizeOf('assets/bg_pixel_360.png');
const scenePxSize = await sizeOf('assets/scene_pack_360.png');

const ids = [...data.text.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
const NEW26 = ['hemigrammus-bleheri', 'gymnocorymbus-ternetzi', 'poecilia-sphenops', 'melanotaenia-praecox', 'corydoras-aeneus', 'otocinclus-vittatus', 'trichopodus-trichopterus', 'puntigrus-tetrazona', 'sahyadria-denisonii', 'danio-margaritatus', 'pseudomugil-furcatus', 'kryptopterus-vitreolus', 'ancistrus-cirrhosus', 'pangio-kuhlii', 'maylandia-zebra', 'carassius-auratus-ranchu', 'pterophyllum-altum', 'cyphotilapia-frontosa', 'panaque-nigrolineatus', 'apteronotus-albifrons', 'osphronemus-goramy', 'pangasianodon-hypophthalmus', 'cyprinus-rubrofuscus', 'carassius-auratus-telescope', 'potamotrygon-motoro', 'arapaima-gigas'];
const NEW14 = ['danio-rerio', 'poecilia-reticulata', 'tanichthys-albonubes', 'trigonostigma-heteromorpha', 'hyphessobrycon-pulchripinnis', 'xiphophorus-maculatus', 'trichopodus-leerii', 'trichogaster-lalius', 'mikrogeophagus-ramirezi', 'chromobotia-macracanthus', 'astronotus-ocellatus', 'pterophyllum-scalare', 'symphysodon-aequifasciatus', 'phractocephalus-hemioliopterus'];

const R = {
  index: {
    status: index.status,
    topbar: ['id="topbar"', 'titleplate', 'class="tp-txt"', 'id="sPack"', 'id="dexTot"', 'id="dexFill"', 'id="xpBox"', 'id="xpFill"', 'id="xpTxt"', 'id="gainXp"', 'id="gainLv"', 'id="nav" class="bnav"', 'data-v="pack"', 'data-v="dex"', 'data-v="tank"'].every((k) => index.text.includes(k)) && !index.text.includes('class="crest"') && !index.text.includes('lvPips') && !index.text.includes('class="tabs"'),
    noOldHeader: !index.text.includes('AQUARIUM · 24 种') && !index.text.includes('class="brand"') && !index.text.includes('ico-pack') && !index.text.includes('class="sub"') && !index.text.includes('id="top"') && !index.text.includes('pb-beads'),
    dex50: index.text.includes('id="dexTot"') && index.text.includes('/50'),
    hint: index.text.includes('轻点按钮 · 捞网出卡'),
    gachaFx: index.text.includes('id="gachaFx"'),
    quota: index.text.includes('id="quota"') && index.text.includes('id="qBtn"') && index.text.includes('id="qPips"') && index.text.includes('卡包补给') && !index.text.includes('卡包额度') && index.text.includes('id="qSub">每2分钟刷新<'),
    btnSub: !index.text.includes('packBtnSub') && !index.text.includes('消耗 1 个') && index.text.includes('<span class="pb-txt">开启卡包</span>'),
    plaqueGone: !index.text.includes('poolPlaque') && !index.text.includes('第 1 期卡池'),
    stageFx: index.text.includes('id="stageFx"') && index.text.includes('class="ray"') && index.text.includes('class="spark"') && index.text.includes('class="bub"'),
    packWrap: index.text.includes('id="packWrap"'),
    backdrop: index.text.includes('id="backdrop"'),
    scrollbars: index.text.includes('id="dexSb"') && index.text.includes('id="tankSb"') && index.text.includes('pxsb-thumb') && index.text.includes('pxsb-track'),
    xpUi: index.text.includes('id="xpBox"') && index.text.includes('id="xpFill"') && index.text.includes('id="gain"') && index.text.includes('升级奖励'),
    packScene: index.text.includes('id="packScene"') && (index.text.match(/class="rar-d"/g) || []).length === 4 && index.text.includes('<b>SSR</b>'),
    xpAnim: index.text.includes('class="xp-sweep"') && index.text.includes('id="lvFx"') && index.text.includes('id="lvWord"') && (index.text.match(/class="lv-p"/g) || []).length >= 20,
    navChamfer: (index.text.match(/class="t-layer t-deep"/g) || []).length === 3 && (index.text.match(/class="t-layer t-rim"/g) || []).length === 3 && (index.text.match(/class="t-field"/g) || []).length === 3 && (index.text.match(/class="t-txt"/g) || []).length === 3 && !index.text.includes('class="tstud'),
    revealOct: index.text.includes('class="btn pri packbtn" id="btnNext"') && index.text.includes('<span class="pb-txt">收好卡片</span>') && /id="btnNext"[\s\S]*?pb-deep[\s\S]*?pb-field/.test(index.text),
    corners: (index.text.match(/class="stc /g) || []).length === 4,
    btn: index.text.includes('pb-deep') && index.text.includes('pb-mid') && index.text.includes('pb-hi') && index.text.includes('pb-ico') && index.text.includes('pb-field') && index.text.includes('pb-txt') && index.text.includes('开启卡包') && !index.text.includes('packBtnSub') && !index.text.includes('消耗 1 个') && !index.text.includes('pb-zig') && !index.text.includes('pb-beads'),
    revealBtn: index.text.includes('id="btnNext"') && !index.text.includes('btnPeek'),
    rvTag: /id="v-reveal"[\s\S]{0,120}?class="rv-tag"[\s\S]{0,40}?获得新鱼/.test(index.text),
    btnShine: /id="packBtn"[\s\S]{0,700}?class="pb-field"[\s\S]{0,80}?class="pb-shine"/.test(index.text),
    frameCanvas: index.text.includes('<canvas id="frameCanvas" aria-hidden="true"></canvas>') && index.text.includes('id="backdrop" aria-hidden="true"></div><canvas id="frameCanvas"') && index.text.includes('function paintFrame(vw, vh, ox, oy, k)') && index.text.includes("ring(15, 13, 14, 12, '#03101f')") && index.text.includes("ring(13, 9, 12, 10, '#2f7fb4')") && index.text.includes("ring(7, 5, 8, 6, '#3a93dd')") && index.text.includes('chamferPath') && index.text.includes('#fc7f60') && index.text.includes('sideMotif(180, -10, true)') && index.text.includes('sideMotif(-10, 320, false)') && !index.text.includes('ring(29, 28'),
    noIframe: !index.text.includes('gacha-stage.html'),
  },
  data: {
    status: data.status, count: ids.length, unique: new Set(ids).size,
    new14: NEW14.filter((k) => ids.includes(k)).length,
    new26: NEW26.filter((k) => ids.includes(k)).length,
    renamed: !data.text.includes('红莲灯') && !data.text.includes('印度矮鲀') && !data.text.includes('L046'),
    displayRule: data.text.includes('DISPLAY_PX_PER_CM = 4') && data.text.includes('DISPLAY_CM_OVERRIDE') && data.text.includes("'chromobotia-macracanthus': 10") && data.text.includes('function displayCmOf') && data.text.includes('function displayPxOf') && data.text.includes('5–10 cm → 10 cm；大于 10 至 20 cm（含 20）→ 10 cm 等效（40 px）') && data.text.includes('if (cm < 5) return 5;'),
    actualSizeKept: data.text.includes('"size": "最多 3 cm"') && data.text.includes('"size": "约 10 cm"') && data.text.includes('"size": "约 40 cm（盘径）"') && data.text.includes('"size": "最多 90 cm"') && data.text.includes('"size": "最多 10.5 cm"'),
    rarAlbonubes: /"id": "tanichthys-albonubes",[\s\S]{0,400}?"rarity": 3,/.test(data.text),
    rarCarassius: /"id": "carassius-auratus",[\s\S]{0,400}?"rarity": 3,/.test(data.text),
  },
  ui: {
    status: ui.status,
    anim: ui.text.includes("from './packanim.js'") && ui.text.includes('playPackSequence') && ui.text.includes('ga-badge') && ui.text.includes('获得新鱼') && ui.text.includes('seqDemo'),
    cardV15: ui.text.includes('card-v15') && ui.text.includes('assets/cards/'),
    dexThumb: ui.text.includes('assets/thumbs/'),
    quota: ['QUOTA_MAX = 5', '2 * 60 * 1000', 'function claimQuota', 'function renderQuota', 'function quotaState', 'renderQuota(true)', '每2分钟刷新'].every((k) => ui.text.includes(k)),
    btnSub: !ui.text.includes('消耗 1 个') && !ui.text.includes('packBtnSub') && ui.text.includes('每2分钟刷新'),
    topbar: ['xpFill', 'xpTxt', 'dexFill', 'dexTot', "classList.toggle('alert'", "$('sPack')"].every((k) => ui.text.includes(k)) && !ui.text.includes('lvPips'),
    xp: ui.text.includes('XP_BY_RARITY = { 1: 10, 2: 24, 3: 60, 4: 150 }') && ui.text.includes('LEVEL_PACK_REWARD = 2') && ui.text.includes('function addXp') && ui.text.includes('function renderGain') && ui.text.includes('function revealCardTop'),
    xpAnim: ['function startXpAnim', 'function paintXp', 'function lvBurst', 'function finishXpAnim', 'function showGainLv', 'XP_TICK_MS', 'xpShown', '$(' + "'lvFx'" + ')'].every((k) => ui.text.includes(k)) && ui.text.includes('升级！Lv.'),
    settle: ui.text.includes('开包即结算') && (ui.text.match(/S\.opened\+\+/g) || []).length === 1 && ui.text.includes('S.owned[f.id] = (S.owned[f.id] || 0) + 1; S.opened++;'),
    quotaName: ui.text.includes('卡包补给') && !ui.text.includes('卡包额度'),
    fx: ui.text.includes('function stopGachaFx') && ui.text.includes('ambient') && ui.text.includes('fx-bg') && ui.text.includes('openToken'),
    noPeek: !ui.text.includes('btnPeek'),
    noOldAtlas: !ui.text.includes('TANK_ATLAS'),
    noIframe: !ui.text.includes('gacha-stage.html'),
    pixelScroll: ui.text.includes('initPixelScroll') && ui.text.includes('pxsb-thumb') && ui.text.includes('refreshScrollbars'),
    dexNoText: ui.text.includes("el.title = own ? f.zh : '未获得'") && !ui.text.includes('class="lt"'),
    barArt: ui.text.includes('BAR_PIX') && ui.text.includes('assets/barfish/') && ui.text.includes('BAR_W = 84, BAR_H = 52') && ui.text.includes('function paintFishCanvas') && ui.text.includes('putImageData') && !ui.text.includes("cv.classList.toggle('tall'"),
    stageSyn: ui.text.includes("classList.add('playing')") && ui.text.includes("classList.remove('playing')") && ui.text.includes('stage.stop()') && ui.text.includes('stage.idle()'),
    noClaimToast: !ui.text.includes('领取成功') && !ui.text.includes("toast('领取成功"),
    tankCard: ui.text.includes('class="fc-base"') && ui.text.includes('class="fc-rim"') && ui.text.includes('class="fc-line"') && ui.text.includes('class="rb" aria-hidden="true"><b>') && ui.text.includes('class="tick" aria-hidden="true"') && !ui.text.includes('class="fac"') && ui.text.includes('第十八轮：底栏鱼卡改为与图鉴 v15 缩略卡面一致的迷你卡'),
    newPrompt: ui.text.includes('async function playGachaAnim(f, isNew = true)') && ui.text.includes('isNew, pose,') && ui.text.includes("rv.classList.toggle('no-new', !isNew)") && ui.text.includes('const seqDemo = (id, opts)') && ui.text.includes('if (isNew) {') && ui.text.includes("badge.textContent = '获得新鱼'"),
    seamless: ui.text.includes("const pose = stage && typeof stage.snapshot === 'function' ? stage.snapshot() : null;") && ui.text.includes('onFirstFrame()') && ui.text.includes("stEl.classList.add('playing');") && ui.text.includes('preloadPackCards(FISH.map((f) => f.id))') && ui.text.includes("import { playPackSequence, preloadPackCards } from './packanim.js';"),
    packFx: ui.text.includes('let shownPacks = -1, packFxTimer = 0;') && ui.text.includes('function packGainFx(n)') && ui.text.includes("pn.dataset.delta = '+' + n") && ui.text.includes("sp.classList.add('pkup')") && ui.text.includes('if (prevPacks >= 0 && S.packs > prevPacks) packGainFx(S.packs - prevPacks);'),
    persist: ui.text.includes("const SAVE_KEY = 'aquarium-blind-box:v1';") && ui.text.includes('const STORAGE = (() => {') && ui.text.includes('function normalizeSave(raw)') && ui.text.includes('const KNOWN_FISH = new Set(FISH.map((f) => f.id));') && ui.text.includes('if (loadedSave.writeBack) save();') && ui.text.includes('无法保存进度') && ui.text.includes('storage: { key: SAVE_KEY, ok: () => storageOk }') && !ui.text.includes('预览预置') && !ui.text.includes('首次打开即有内容可看') && ui.text.includes('新手起步：不预置任何鱼'),
  },
  css: {
    status: css.status,
    brightText: css.text.includes('--chrome-fx: none;') && css.text.includes('--art-fx: brightness(1.08) saturate(1.04)') && css.text.includes('color: #d6ecfa') && css.text.includes('color: #cfe9fb') && !['#a9d8ef', '#8fbcd8', '#a9cfe6', '#8fb6d4', '#7fb9df', '#9fcbe4', '#6c98b5'].some((c) => css.text.includes(c)) && /^#hint \{[^}]*filter:/m.test(css.text) === false && /\.gain \{[^}]*filter: none;/.test(css.text) && /\.q-sub \{[^}]*color: #d6ecfa/.test(css.text),
    artBright: /\.card\.card-v15 \.face \{[^}]*filter: var\(--art-fx\)/.test(css.text) && /\.dx \.th15 img \{[^}]*filter: brightness\(1\.08\) saturate\(1\.04\)/.test(css.text) && /#packCanvas \{[^}]*filter: var\(--art-fx\)/.test(css.text) && !/#view \{[^}]*filter:/.test(css.text),
    translucent: css.text.includes('background-color: rgba(8, 42, 68, .62)') && css.text.includes('background-color: rgba(6, 28, 48, .82)') && css.text.includes('background-color: rgba(10, 42, 73, .70)') && css.text.includes('background-color: rgba(15, 61, 98, .70)') && css.text.includes('background-color: rgba(4, 18, 31, .62)') && css.text.includes('background-color: rgba(252, 127, 96, .86)') && css.text.includes('background-color: rgba(4, 22, 42, .42)'),
    topbar: css.text.includes('#topbar') && css.text.includes('.titleplate') && css.text.includes('font-size: 24px') && css.text.includes('.sbox') && css.text.includes('#topbar .xp-bar') && css.text.includes('#topbar .xp-fill') && css.text.includes('.s-pack.alert') && !css.text.includes('.lvpips') && !css.text.includes('#topbar .tabs') && !css.text.includes('#topbar .crest'),
    navBottom: css.text.includes('#nav.bnav') && css.text.includes('#nav .tab.on') && css.text.includes('.gain .g-lv'),
    xpAnim: css.text.includes('#lvFx') && css.text.includes('@keyframes lvParticle') && css.text.includes('@keyframes lvWord') && css.text.includes('@keyframes lvSweep') && css.text.includes('@keyframes xpGold') && css.text.includes('@keyframes lvGold') && css.text.includes('.xp.anim .xp-fill::after') && css.text.includes('step-end'),
    revealOct: css.text.includes('#btnNext .pb-deep') && css.text.includes('#btnNext .pb-mid') && css.text.includes('#btnNext .pb-hi') && css.text.includes('#btnNext .pb-field') && /#btnNext \.pb-deep \{[^}]*clip-path: polygon\(12px 0/.test(css.text) && /#btnNext \.pb-mid \{[^}]*inset: 2px; background: #2f7fb4;[^}]*box-shadow: inset 0 3px 0 #a8dcf5/.test(css.text) && /#btnNext \.pb-field \{[^}]*clip-path: polygon\(4px 0/.test(css.text) && !css.text.includes('#2468a0'),
    navChamfer: css.text.includes('#nav .t-deep') && css.text.includes('#nav .t-rim') && css.text.includes('#nav .t-field') && /#nav \.t-deep \{[^}]*clip-path: polygon\(6px 0/.test(css.text) && /#nav \.t-rim \{[^}]*clip-path: polygon\(5px 0/.test(css.text) && /#nav \.t-field \{[^}]*clip-path: polygon\(4px 0/.test(css.text),
    pxCapsule: /\.pxsb\.vsb \.pxsb-track \{[^}]*clip-path: polygon\(2px 0, 4px 0/.test(css.text) && /\.pxsb\.vsb \.pxsb-thumb \{[^}]*clip-path: polygon\(1px 0, 3px 0/.test(css.text) && /\.pxsb\.hsb \.pxsb-track \{[^}]*clip-path: polygon\(2px 0, calc\(100% - 2px\) 0/.test(css.text),
    pixelFx: css.text.includes("url('assets/bg_pixel_360.png')") && css.text.includes("url('assets/scene_pack_360.png')") && css.text.includes('#packScene') && css.text.includes('#stage .rar-d') && /#app \{[^}]*bg_pixel_360/.test(css.text) && /#v-pack \{[^}]*background-color: transparent/.test(css.text) && !/#stage \{[^}]*radial-gradient/.test(css.text) && !/#stage \{[^}]*linear-gradient/.test(css.text),
    noSmoothGradient: !/\.ray \{[^}]*linear-gradient/.test(css.text) && !/\.packbtn \.pb-field \{[^}]*linear-gradient/.test(css.text) && !/\.quota \{[^}]*radial-gradient/.test(css.text) && !/\.quota \{[^}]*linear-gradient/.test(css.text) && !/#btnNext \.pb-field \{[^}]*linear-gradient/.test(css.text),
    oldHeaderGone: !css.text.includes('#top {') && !css.text.includes('.brand-txt') && !css.text.includes('.ico-pack') && !css.text.includes('.stat .k'),
    gachaFx: css.text.includes('#gachaFx') && css.text.includes('.gacha-canvas') && css.text.includes('.ga-badge') && css.text.includes('#gachaFx.ambient') && css.text.includes('#v-reveal.fx-bg') && css.text.includes('top: 70px; bottom: 0; z-index: 45'),
    revealSync: css.text.includes('#v-reveal > .rv-tag') && css.text.includes('top: calc(var(--cardTop, 124px) - 94px)') && css.text.includes('@keyframes rvIn') && css.text.includes('#v-reveal.on .btns') && css.text.includes('#v-reveal.on .gain') && css.text.includes('animation: rvIn .16s steps(4)'),
    cardV15: css.text.includes('.card.card-v15') && css.text.includes('.dx .th15'),
    dex4: css.text.includes('grid-template-columns: repeat(4, 68px)') && css.text.includes('background: none; border: 0; box-shadow: none;'),
    quota: css.text.includes('.quota') && css.text.includes('.q-pips') && css.text.includes('.q-btn') && css.text.includes('.q-prog'),
    plaqueGone: !css.text.includes('.pool-plaque') && !css.text.includes('.pp-txt') && css.text.includes('#packWrap .stc'),
    stageFx: css.text.includes('#stageFx') && css.text.includes('@keyframes rayDrift') && css.text.includes('@keyframes bubUp') && css.text.includes('@keyframes twinkle') && css.text.includes('prefers-reduced-motion'),
    noScrollbar: css.text.includes('scrollbar-width: none') && css.text.includes('::-webkit-scrollbar'),
    claimBtn: /\.q-btn \{[^}]*background-color: #164a78;/.test(css.text) && !/\.q-btn \{[^}]*background-color: #fc7f60;/.test(css.text),
    btn: css.text.includes('.pb-deep') && css.text.includes('.pb-mid') && css.text.includes('.pb-hi') && css.text.includes('.pb-field') && css.text.includes('.pb-txt') && css.text.includes('clip-path') && !css.text.includes('.pb-zig') && !css.text.includes('.pb-beads') && !css.text.includes('.gacha-frame'),
    octBtn: /\.packbtn \.pb-deep \{[^}]*clip-path: polygon\(14px 0/.test(css.text) && /\.packbtn \.pb-mid \{[^}]*inset: 2px; background: #3a93dc;[^}]*box-shadow: inset 0 3px 0 #a8dcf5/.test(css.text) && !/\.packbtn \.pb-field \{[^}]*repeating-linear-gradient/.test(css.text),
    btnChunky: /\.packbtn \.pb-field \{[^}]*inset: 8px;[^}]*background-size: 8px 8px;[^}]*inset 0 0 0 2px #4aa0d2/.test(css.text) && /#packBtn \.pb-field \{[^}]*padding-top: 6px/.test(css.text) && css.text.includes('background-size: 156px 7px'),
    btnShine: css.text.includes('#packBtn .pb-shine') && css.text.includes('@keyframes pbSheen') && css.text.includes('animation: pbSheen 8s steps(30, end) infinite') && css.text.includes('32% { transform: translateX(296px); }') && css.text.includes('100% { transform: translateX(296px); }') && css.text.includes('#packBtn .pb-shine { display: none; }'),
    pxscroll: css.text.includes('.pxsb') && css.text.includes('.pxsb-track') && css.text.includes('.pxsb-thumb') && css.text.includes('.pxsb.vsb') && css.text.includes('.pxsb.hsb'),
    palette: ['#1e5f94', '#164a78', '#4aa0d2', '#4aa0d2', '#f0e3c4', '#fc7f60', '#082236'].every((c) => css.text.includes(c)) && !['#f3bd22', '#fbdc4a', '#452a08', '#11506d', '#1a6f8b', '#146662', '#1d7a78', '#36b09e', '#0d4a4c'].some((c) => css.text.includes(c)),
    reveal: css.text.includes('#cardSlot .card.card-v15 { animation: none; }') && css.text.includes('#btnNext {') && !css.text.includes('btnPeek'),
    px360: css.text.includes('width: 360px; height: 640px;') && css.text.includes('image-rendering: pixelated'),
    backdrop: css.text.includes('#backdrop') && css.text.includes('#backdrop::after') && /#backdrop \{[^}]*linear-gradient/.test(css.text) && !/#backdrop \{[^}]*url\(/.test(css.text),
    frame: css.text.includes('#frameCanvas {') && css.text.includes('z-index: 1; pointer-events: none; image-rendering: pixelated;') && css.text.includes('position: absolute; left: 0; top: 0; z-index: 2;') && css.text.includes('#stage.playing #packCanvas { visibility: hidden; }') && css.text.includes('.gacha-canvas { position: absolute; left: 0; top: -70px; display: block; width: 360px; height: 640px; filter: var(--art-fx); }') && css.text.includes('background-color: transparent;   /* 待机→入水→捞起阶段透明露出舞台场景'),
    tankCard: css.text.includes('.fishchip .fc-base') && css.text.includes('polygon(evenodd,') && css.text.includes('--fc-win-edge: #17325a; --fc-line: #c8e0f2; --fc-b1: #b2d4ee; --fc-b2: #8cbadd; --fc-b3: #6a9fcb; --fc-b4: #5387b8;') && css.text.includes('--fc-b1: #e6ebf8') && css.text.includes('--fc-b1: #f5dd96') && css.text.includes('--fc-b1: #f2d6ec') && css.text.includes('border: 2px solid var(--fc-win-edge)') && css.text.includes('linear-gradient(to bottom, var(--fc-b1) 0 12px, var(--fc-b2) 12px 24px, var(--fc-b3) 24px 36px, var(--fc-b4) 36px 100%)') && css.text.includes('.fishchip:not(.on) { filter: grayscale(1) brightness(.82)') && css.text.includes('.fishchip .rb b') && css.text.includes('.fishchip.on .tick') && css.text.includes('.fishchip[data-r="2"]') && !css.text.includes('.fishchip.on .nm') && !css.text.includes('--fc-win: rgba') && !css.text.includes('.fishchip .fac') && css.text.includes('background-color: rgba(6, 22, 40, .26)'),
    packFx: css.text.includes('#topbar .s-pack.pkup {') && css.text.includes('@keyframes pkFlash') && css.text.includes('@keyframes pkPop') && css.text.includes('@keyframes pkDelta') && css.text.includes('content: attr(data-delta)') && css.text.includes('#v-reveal.no-new > .rv-tag { display: none; }') && css.text.includes('#topbar .s-pack.pkup .s-v::after { display: none; }') && !css.text.includes('.pb-sub {'),
    loadingFont: css.text.includes("font-family: 'ZpixLoading';") && /src: url\('data:font\/woff2;base64,[A-Za-z0-9+/=]+'\) format\('woff2'\);/.test(css.text) && css.text.includes('font-display: block;') && /#loading \{[^}]*font-family: 'ZpixLoading'/.test(css.text),
  },
  stage: {
    status: stage.status, sceneStatus: scene.status,
    tank: stage.text.includes("from './tankscene.js'") && stage.text.includes('drawTankScene') && stage.text.includes('window.__packStage') && stage.text.includes('tick:') && stage.text.includes("getContext('2d')"),
    noSpin: !stage.text.includes('pack_spin') && !stage.text.includes('drawImage') && !stage.text.includes('FRAMES'),
    noOldAtlas: !stage.text.includes('atlas.png'),
    debug: stage.text.includes('window.__packStage'),
    seamless: stage.text.includes('snapshot()') && stage.text.includes('pose = { t, x: netX') && stage.text.includes('const shaftA = 0.86 + 0.14 * Math.sin(t * 1.3);') && stage.text.includes('const surfaceGlow = 0.12 + 0.08 * Math.sin(t * 1.7);') && stage.text.includes('water: { shaftA, surfaceGlow, ripples: [] }'),
  },
  scene: {
    status: scene.status,
    draw: scene.text.includes('export function drawTankScene') && scene.text.includes('export const SCENE') && ['NET_HOVER', 'NET_DIP', 'NET_LIFT', 'NET_EXIT', 'WATER_Y', 'FISH_IDLE'].every((k) => scene.text.includes(k)) && scene.text.includes('function drawPlant') && scene.text.includes('function drawNet') && scene.text.includes('function drawFishShadow'),
    flatTop: scene.text.includes('topCh: 0') && scene.text.includes('function tankPoints') && scene.text.includes("BOX: { x: 22, y: 112, w: 196, h: 124, ch: 10, topCh: 0 }") && scene.text.includes('顶部直角平口'),
    netArt: ['gripRidge', 'gripDeep', 'coralBand', 'ferCols', 'rodCols', 'cap1 = uEnd + 6', '金属箍', '端帽', '菱格网眼'].every((k) => scene.text.includes(k)),
  },
  anim: {
    status: anim.status, len: anim.text.length,
    tank: anim.text.includes("from './tankscene.js'") && anim.text.includes('drawTankScene') && anim.text.includes('function netPose') && anim.text.includes('function fishAt') && anim.text.includes('function ripplesAt') && anim.text.includes('function bubblesAt') && anim.text.includes('function drawPopBubbles'),
    noSpin: !anim.text.includes('pack_spin') && !anim.text.includes('loadAtlas'),
    card: anim.text.includes('assets/cards/'),
    phases: ['idle', 'dip', 'lift', 'pop', 'hold'].every((k) => anim.text.includes(`'${k}'`)),
    pop: anim.text.includes('const T = { idle: 0, dip: 0.9, lift: 1.8, pop: 2.8, end: 3.06 };') && anim.text.includes('const TOTAL = T.end;') && !anim.text.includes('HOLD'),
    rarity: ['SSR', 'UR'].every((k) => anim.text.includes(k)),
    tiers: ["aura: 'mist'", "aura: 'ring'", "aura: 'gold'", "aura: 'prism'"].every((k) => anim.text.includes(k)) && ['tier: 1', 'tier: 2', 'tier: 3', 'tier: 4'].every((k) => anim.text.includes(k)) && ['drawHalo', 'drawOrbit', 'drawCornerFlares', 'drawShockRings', 'frameRing'].every((k) => anim.text.includes(k)),
    net: anim.text.includes('drawTankScene') && anim.text.includes('ripplesAt') && anim.text.includes('bubblesAt') && anim.text.includes('drawBackdrop') && anim.text.includes('drawPopBubbles') && anim.text.includes('drawRays'),
    sync: anim.text.includes('if (!frozen && t >= TOTAL) enterAmbient()'),
    debug: anim.text.includes('window.__packAnim') && anim.text.includes('seek('),
    ambient: anim.text.includes('ambient') && anim.text.includes('AMBIENT_MS') && anim.text.includes('!ambient') && anim.text.includes('function stop()'),
    newGate: anim.text.includes('export async function playPackSequence(wrap, fish, layout = {}, opts = {})') && anim.text.includes('const isNew = !(opts && opts.isNew === false);') && anim.text.includes('isNew && tt >= T.pop - 0.02') && anim.text.includes('isNew };'),
    noIframe: !anim.text.includes('postMessage'),
    seamless: anim.text.includes('const pose = (opts && opts.pose) || null;') && anim.text.includes("const T0 = pose && typeof pose.t === 'number' ? pose.t : 0;") && anim.text.includes('onFirstFrame') && anim.text.includes('const cardP = loadCard(fish.id);') && anim.text.includes('await cardP') && anim.text.includes('export function preloadPackCards') && anim.text.includes('Math.sin((tt + T0) * 1.5) * settle') && anim.text.includes('baseGlow + evGlow') && anim.text.includes('if (stopped || !canvas.isConnected'),
  },
  spin: { status: spin.status, bytes: spin.text.length },
  tank: { status: tankjs.status, speed: tankjs.text.includes('speciesSpeed') && tankjs.text.includes('f.speed'), speeds: tankjs.text.includes('speeds()') && tankjs.text.includes('resize'), display: tankjs.text.includes('displayCmOf(f.size, f.id)') && tankjs.text.includes('displayPxOf(f.size, f.id)') && tankjs.text.includes('display()'), motion: tankjs.text.includes('function pickHeading') && tankjs.text.includes('motion()') && tankjs.text.includes('Math.abs(hx) * 0.5') && tankjs.text.includes('o.turnIn') && tankjs.text.includes('o.x += o.vx * fishDt; o.y += o.vy * fishDt;') },
};

need(index.status === 200 && R.index.topbar && R.index.noOldHeader && R.index.dex50 && R.index.hint && R.index.gachaFx && R.index.quota && R.index.btnSub && R.index.plaqueGone && R.index.stageFx && R.index.packWrap && R.index.backdrop && R.index.scrollbars && R.index.xpUi && R.index.xpAnim && R.index.navChamfer && R.index.revealOct && R.index.packScene && R.index.corners && R.index.btn && R.index.revealBtn && R.index.rvTag && R.index.btnShine && R.index.frameCanvas && R.index.noIframe, 'index.html 标记不完整', R.index);
need(data.status === 200 && ids.length === 50 && R.data.unique === 50 && R.data.new14 === 14 && R.data.new26 === 26 && R.data.renamed && R.data.rarAlbonubes && R.data.rarCarassius && R.data.displayRule && R.data.actualSizeKept, 'data.js 鱼类数据不符', R.data);
need(ui.status === 200 && Object.values(R.ui).slice(1).every(Boolean), 'ui.js 标记不完整', R.ui);
need(css.status === 200 && R.css.topbar && R.css.navBottom && R.css.xpAnim && R.css.revealOct && R.css.navChamfer && R.css.pxCapsule && R.css.brightText && R.css.tankCard && R.css.packFx && R.css.artBright && R.css.translucent && R.css.pixelFx && R.css.noSmoothGradient && R.css.oldHeaderGone && R.css.gachaFx && R.css.cardV15 && R.css.dex4 && R.css.quota && R.css.plaqueGone && R.css.stageFx && R.css.noScrollbar && R.css.claimBtn && R.css.btn && R.css.octBtn && R.css.btnChunky && R.css.btnShine && R.css.pxscroll && R.css.palette && R.css.reveal && R.css.revealSync && R.css.px360 && R.css.backdrop && R.css.frame && R.css.loadingFont, 'ui.css 标记不完整', R.css);
need(stage.status === 200 && R.stage.tank && R.stage.noSpin && R.stage.noOldAtlas && R.stage.debug && R.stage.seamless, 'packstage.js 待机场景或姿态快照标记不符', R.stage);
need(scene.status === 200 && R.scene.draw && R.scene.flatTop && R.scene.netArt, 'tankscene.js 鱼缸像素场景不符', R.scene);
need(anim.status === 200 && R.anim.tank && R.anim.noSpin && R.anim.card && R.anim.phases && R.anim.pop && R.anim.rarity && R.anim.tiers && R.anim.net && R.anim.sync && R.anim.newGate && R.anim.debug && R.anim.ambient && R.anim.noIframe && R.anim.seamless, 'packanim.js 应为四阶段鱼缸捞鱼开包动画（含无缝交棒）', R.anim);
need(spin.status === 200 && spin.text.length > 20000, 'pack_spin.png 历史图集仍应保留（旧资产不删）', R.spin);
need(tankjs.status === 200 && R.tank.speed && R.tank.speeds && R.tank.display && R.tank.motion, 'tank2d.js 鱼速/尺寸标记不符', R.tank);
{
  let so = null; try { so = JSON.parse(sizesRaw.text); } catch (e) {}
  const rows = so && so.sizes ? Object.values(so.sizes) : [];
  const bwSet = [...new Set(rows.map((s) => s.bodyW))].sort((x, y) => x - y);
  const trio = so && so.sizes ? so.sizes['chromobotia-macracanthus'] : null;
  const b20 = rows.filter((s) => s.displayPx === 20).length, b40 = rows.filter((s) => s.displayPx === 40).length, b80 = rows.filter((s) => s.displayPx === 80).length;
  const okSizes = sizesRaw.status === 200 && rows.length === 50 && rows.every((s) => s.w === 84 && s.h === 52 && s.bodyH <= 51 && s.bodyW <= s.displayPx && (s.bodyW === s.displayPx || (s.bodyH === 51 && s.bodyW < s.displayPx)) && s.displayPx === s.displayCm * 4) && (so.spec && String(so.spec.displayRule || '').includes('displayPx')) && String(so.spec && so.spec.displayRule || '').includes('override chromobotia-macracanthus->10cm') && b20 === 8 && b40 === 29 && b80 === 13 && trio && trio.displayCm === 10 && trio.displayPx === 40 && trio.bodyW === 40;
  need(okSizes, '鱼精灵规格（sizes.json）不符：应按新规则生成（<5cm→20px×8、5–20cm→40px×29、>30cm→80px×13；高身鱼触及高上限 51 时宽度可略缩，如埃及神仙 38×51；三间鼠手动 10cm/40px）', { status: sizesRaw.status, n: rows.length, bwSet, b20, b40, b80, trio });
}
need(!oldGacha.ok || oldGacha.text.length < 1000, '旧的 gacha-stage.html 应已替换为废弃占位页（部署不删旧文件）', { status: oldGacha.status, len: oldGacha.text.length });

need(bgPxSize > 2000 && scenePxSize > 1000, '像素底图/场景叠层资源缺失或过小', { bgPxSize, scenePxSize });
{
  const barSizes = await Promise.all(ids.map((id) => sizeOf('assets/barfish/' + id + '.png')));
  need(barSizes.length === 50 && barSizes.every((n) => n > 0), '底栏卡牌同款鱼图（assets/barfish/*.png）缺失', barSizes.filter((n) => !n).length);
}

const ok = FAILS.length === 0;
console.log(JSON.stringify({ url: URL, ok, fails: FAILS, report: R }, null, 2));
process.exit(ok ? 0 : 1);
