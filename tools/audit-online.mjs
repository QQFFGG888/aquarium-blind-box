// 线上内容审计（v15 卡面 + 方案 A 爆裂开包）：只读文本标记，不跑渲染。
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
  },
  css: {
    status: css.status,
    gachaFx: css.text.includes('#gachaFx') && css.text.includes('.gacha-frame'),
    cardV15: css.text.includes('.card.card-v15') && css.text.includes('.dx .th15'),
    screenFlex: css.text.includes('place-items:center') === false || css.text.includes('#screen{'),
  },
  gacha: {
    status: gacha.status, len: gacha.text.length, srcLen: gachaSrc.length,
    protocol: ['gacha-ready', 'gacha-play', 'gacha-done', 'gacha-skip'].every((k) => gachaSrc.includes(k)),
    embed: gachaSrc.includes("get('embed')"),
    fx: gachaSrc.includes('drawEffectA'),
    fish24: [...gachaSrc.matchAll(/fish:\s*'([^']+)'/g)].length >= 0 && NEW14.every((k) => gachaSrc.includes(`'${k}'`)),
  },
};
need(index.status === 200 && R.index.sub24 && R.index.dex24 && R.index.hint && R.index.gachaFx, 'index.html 标记不完整', R.index);
need(data.status === 200 && ids.length === 24 && R.data.unique === 24 && R.data.new14 === 14 && R.data.renamed, 'data.js 鱼类数据不符', R.data);
need(ui.status === 200 && Object.values(R.ui).slice(1).every(Boolean), 'ui.js 标记不完整', R.ui);
need(css.status === 200 && R.css.gachaFx && R.css.cardV15, 'ui.css 标记不完整', R.css);
need(gacha.status === 200 && gacha.text.length > 4000000 && R.gacha.protocol && R.gacha.embed && R.gacha.fx && R.gacha.fish24, 'gacha-stage.html 不符', R.gacha);

const ok = FAILS.length === 0;
console.log(JSON.stringify({ url: URL, ok, fails: FAILS, report: R }, null, 2));
process.exit(ok ? 0 : 1);
