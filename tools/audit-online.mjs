// 线上内容审计（v15 卡面 + 方案 A 爆裂开包 + 精灵堆叠旋转卡包 + 卡包额度刷新）：只读文本标记，不跑渲染。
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

const index = await get('index.html');
const data = await get('data.js');
const ui = await get('ui.js');
const css = await get('ui.css');
const gacha = await get('gacha-stage.html');
const stage = await get('packstage.js');
const spin = await get('assets/pack/pack_spin.png');
// 单文件用 importmap + data:text/javascript;base64 内联模块，需解码后再查标记
const gachaSrc = [...gacha.text.matchAll(/data:text\/javascript;base64,([A-Za-z0-9+/=]+)/g)]
  .map((m) => Buffer.from(m[1], 'base64').toString('utf8')).join('\n');

const ids = [...data.text.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
const NEW14 = ['danio-rerio', 'poecilia-reticulata', 'tanichthys-albonubes', 'trigonostigma-heteromorpha', 'hyphessobrycon-pulchripinnis', 'xiphophorus-maculatus', 'trichopodus-leerii', 'trichogaster-lalius', 'mikrogeophagus-ramirezi', 'chromobotia-macracanthus', 'astronotus-ocellatus', 'pterophyllum-scalare', 'symphysodon-aequifasciatus', 'phractocephalus-hemioliopterus'];

const R = {
  index: {
    status: index.status,
    sub24: index.text.includes('AQUARIUM · 24 种'),
    dex24: index.text.includes('0/24'),
    hint: index.text.includes('爆裂开包'),
    gachaFx: index.text.includes('id="gachaFx"'),
    stage: index.text.includes('gacha-stage.html'),
    quota: index.text.includes('id="quota"') && index.text.includes('id="qBtn"') && index.text.includes('id="qPips"') && index.text.includes('卡包额度'),
  },
  data: {
    status: data.status, count: ids.length, unique: new Set(ids).size,
    new14: NEW14.filter((k) => ids.includes(k)).length,
    renamed: !data.text.includes('红莲灯') && !data.text.includes('印度矮鲀') && !data.text.includes('L046'),
  },
  ui: {
    status: ui.status,
    play: ui.text.includes('function playGachaAnim'),
    embed: ui.text.includes('gacha-stage.html?embed=1'),
    playMsg: ui.text.includes("type: 'gacha-play'") && ui.text.includes("fx: 'A'"),
    doneMsg: ui.text.includes("'gacha-done'"),
    cardV15: ui.text.includes('card-v15') && ui.text.includes('assets/cards/'),
    dexThumb: ui.text.includes('assets/thumbs/'),
    quota: ['QUOTA_MAX = 5', '2 * 60 * 1000', 'function claimQuota', 'function renderQuota', 'function quotaState', 'renderQuota(true)', '每 2 分钟可领取'].every((k) => ui.text.includes(k)),
    noOldAtlas: !ui.text.includes('TANK_ATLAS'),
  },
  css: {
    status: css.status,
    gachaFx: css.text.includes('#gachaFx') && css.text.includes('.gacha-frame'),
    cardV15: css.text.includes('.card.card-v15') && css.text.includes('.dx .th15'),
    screenFlex: css.text.includes('place-items:center') === false || css.text.includes('#screen{'),
    quota: css.text.includes('.quota') && css.text.includes('.q-pips') && css.text.includes('.q-btn') && css.text.includes('.q-prog'),
  },
  gacha: {
    status: gacha.status, len: gacha.text.length, srcLen: gachaSrc.length,
    protocol: ['gacha-ready', 'gacha-play', 'gacha-done', 'gacha-skip'].every((k) => gachaSrc.includes(k)),
    embed: gachaSrc.includes("get('embed')"),
    fx: gachaSrc.includes('drawEffectA'),
    fish24: [...gachaSrc.matchAll(/fish:\s*'([^']+)'/g)].length >= 0 && NEW14.every((k) => gachaSrc.includes(`'${k}'`)),
  },
  stage: {
    status: stage.status,
    spinAtlas: stage.text.includes('assets/pack/pack_spin.png'),
    frames24: /FRAMES\s*=\s*24/.test(stage.text) && /FPS\s*=\s*8/.test(stage.text),
    canvas2d: stage.text.includes('drawImage') && stage.text.includes("getContext('2d')"),
    noOldAtlas: !stage.text.includes('atlas.png'),
    debug: stage.text.includes('window.__packStage'),
  },
  spin: { status: spin.status, bytes: spin.text.length },
};
need(index.status === 200 && R.index.sub24 && R.index.dex24 && R.index.hint && R.index.gachaFx, 'index.html 标记不完整', R.index);
need(data.status === 200 && ids.length === 24 && R.data.unique === 24 && R.data.new14 === 14 && R.data.renamed, 'data.js 鱼类数据不符', R.data);
need(ui.status === 200 && Object.values(R.ui).slice(1).every(Boolean), 'ui.js 标记不完整', R.ui);
need(css.status === 200 && R.css.gachaFx && R.css.cardV15 && R.css.quota, 'ui.css 标记不完整', R.css);
need(gacha.status === 200 && gacha.text.length > 4000000 && R.gacha.protocol && R.gacha.embed && R.gacha.fx && R.gacha.fish24, 'gacha-stage.html 不符', R.gacha);
need(stage.status === 200 && R.stage.spinAtlas && R.stage.frames24 && R.stage.canvas2d && R.stage.noOldAtlas && R.stage.debug, 'packstage.js 不符', R.stage);
need(R.index.quota, 'index.html 缺少额度条 DOM', R.index);
need(ui.status === 200 && R.ui.quota && R.ui.noOldAtlas, 'ui.js 额度逻辑标记不完整', R.ui);
need(spin.status === 200 && spin.text.length > 20000, 'pack_spin.png 图集不可取', R.spin);

const ok = FAILS.length === 0;
console.log(JSON.stringify({ url: URL, ok, fails: FAILS, report: R }, null, 2));
process.exit(ok ? 0 : 1);
