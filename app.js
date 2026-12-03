import { tally, ringgit, KINDS } from './tally.js';

const LABEL = {
  views: { en: 'Views', one: 'view', zh: '播放' },
  likes: { en: 'Likes', one: 'like', zh: '点赞' },
  saves: { en: 'Saves', one: 'save', zh: '收藏' },
  shares: { en: 'Shares', one: 'share', zh: '分享' },
  reposts: { en: 'Reposts', one: 'repost', zh: '转发' },
  follows: { en: 'New follows', one: 'new follow', zh: '新关注' },
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

let lang = 'en';
let model = null;
let asOf = null;

const $ = (id) => document.getElementById(id);
const t = (en, zh) => (lang === 'zh' ? zh : en);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (x) => x.toLocaleString('en-MY');
const parts = (iso) => iso.split('-').map(Number);
const countLine = (counts) => KINDS.map((k) => `${n(counts[k])} ${t(counts[k] === 1 ? LABEL[k].one : LABEL[k].en.toLowerCase(), LABEL[k].zh)}`).join(' · ');

function day(iso) {
  const [, m, d] = parts(iso);
  return t(`${d} ${MONTHS[m - 1]}`, `${m}月${d}日`);
}

function range(from, to) {
  const [, m1, d1] = parts(from);
  const [, m2, d2] = parts(to);
  if (lang === 'zh') return `${m1}月${d1}日–${m1 === m2 ? '' : `${m2}月`}${d2}日`;
  return m1 === m2 ? `${d1}–${d2} ${MONTHS[m1 - 1]}` : `${d1} ${MONTHS[m1 - 1]} – ${d2} ${MONTHS[m2 - 1]}`;
}

function today() {
  if (asOf) return asOf;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function status(week) {
  if (week.paidOn) return { cls: 'paid', text: t(`Sent to her · ${day(week.paidOn)}`, `已转给她 · ${day(week.paidOn)}`) };
  const now = today();
  if (now < week.from) return { cls: '', text: t(`Starts ${day(week.from)}`, `${day(week.from)}开始`) };
  if (now <= week.to) return { cls: 'live', text: t('Still counting', '还在数') };
  return { cls: 'live', text: t('Sending soon', '马上转') };
}

function pill(s) {
  return `<span class="pill ${s.cls}"><span class="dot"></span><span>${esc(s.text)}</span></span>`;
}

function renderHero(m) {
  const w = m.current;
  $('hero-week').textContent = t(`Week ${w.n} · ${range(w.from, w.to)}`, `第 ${w.n} 周 · ${range(w.from, w.to)}`);
  $('hero-total').textContent = ringgit(w.earned);
  const s = status(w);
  $('hero-status').className = `pill ${s.cls}`;
  $('hero-status').lastElementChild.textContent = s.text;
}

function renderTiles(m) {
  $('t-carried').textContent = ringgit(m.carried);
  $('t-carried').classList.toggle('over', m.carried > 0);
  $('t-carried-note').innerHTML = m.carried > 0
    ? t(`That's <b>about ${m.weeksToClear} more week${m.weeksToClear === 1 ? '' : 's'}</b> at ${ringgit(m.cap)} a week. I'll pay it off faster once I have more income.`,
        `按每周 ${ringgit(m.cap)}，<b>还要大约 ${m.weeksToClear} 周</b>才能还清。等我收入多了，会还得更快。`)
    : t(`Anything over ${ringgit(m.cap)} a week lands here. I promise to clear it once I have more income.`,
        `每周超过 ${ringgit(m.cap)} 的部分记在这里。等我收入多了，一定还清。`);
  $('t-lifetime').textContent = ringgit(m.lifetimePaid);
}

function renderBill(m) {
  const w = m.current;
  $('bill-sub').textContent = t(
    `Week ${w.n}, ${range(w.from, w.to)}.`,
    `第 ${w.n} 周，${range(w.from, w.to)}。`,
  );
  const head = `<div class="row th"><span>${t('From you', '来自你们')}</span><span class="rate">${t('Each', '每个')}</span><span>${t('This week', '本周')}</span><span>${t('Costs me', '我要付')}</span></div>`;
  const rows = KINDS.map((k) => {
    const rate = Math.round(m.rates[k] * 100);
    const per = rate < 100 && 100 % rate === 0 ? 100 / rate : 0;
    const each = per ? `RM1 / ${per}` : ringgit(rate);
    const note = per ? t(`RM1 every ${per} ${LABEL[k].en.toLowerCase()}`, `每 ${per} 个${LABEL[k].zh} RM1`) : `${ringgit(rate)} ${t('each', '每个')}`;
    return `<div class="row"><span class="what">${t(LABEL[k].en, LABEL[k].zh)}<small>${note}</small></span>`
      + `<span class="rate num grey">${each}</span><span class="num">${n(w.counts[k])}</span><span class="num">${ringgit(rate * w.counts[k])}</span></div>`;
  }).join('');
  $('bill').innerHTML = head + rows;

  const line = (k, v, cls = '') => `<dt class="${cls}">${k}</dt><dd class="num ${cls}">${v}</dd>`;
  $('bill-sum').innerHTML = [
    line(t('Owed this week', '这周欠下'), ringgit(w.earned)),
    line(t('Left over from last week', '上周还欠'), ringgit(w.carryIn)),
    line(t('Most I send in a week', '每周最多给'), ringgit(m.cap)),
    line(t('To her this week', '这周转给她'), ringgit(w.due), 'total'),
    line(t('Still owe her', '还欠她'), ringgit(w.carryOut), w.carryOut > 0 ? 'over' : ''),
  ].join('');
}

function renderLog(m) {
  const fig = (k, v, cls = '') => `<div><span>${k}</span><b class="num ${cls}">${v}</b></div>`;
  $('log').innerHTML = [...m.weeks].reverse().map((w) => {
    const counts = countLine(w.counts);
    const bought = w.bought
      ? `<p class="bought"><span>${t('Where it went: ', '用在了：')}</span>${esc(t(w.bought.en, w.bought.zh))}</p>`
      : '';
    return `<article class="week">
      <div class="top"><h3>${t(`Week ${w.n}`, `第 ${w.n} 周`)} <span class="grey">· ${range(w.from, w.to)}</span></h3>${pill(status(w))}</div>
      <p class="counts">${counts}</p>
      <div class="figs">
        ${fig(t('Owed', '欠下'), ringgit(w.earned))}
        ${fig(t('From last week', '上周欠的'), ringgit(w.carryIn))}
        ${fig(t('Sent', '已转'), ringgit(w.due))}
        ${fig(t('Still owe', '还欠'), ringgit(w.carryOut), w.carryOut > 0 ? 'over' : '')}
      </div>${bought}
    </article>`;
  }).join('') + renderWarmup(m, fig);
}

function renderWarmup(m, fig) {
  const wu = m.warmup;
  const s = wu.paidOn
    ? { cls: 'paid', text: t(`Sent to her · ${day(wu.paidOn)}`, `已转给她 · ${day(wu.paidOn)}`) }
    : { cls: '', text: t(`Sending ${day(m.weeks[0].from)}`, `${day(m.weeks[0].from)}转`) };
  return `<article class="week">
    <div class="top"><h3>${t('Warm-up bonus 💸', '热身红包 💸')} <span class="grey">· ${t('my last couple reel', '上一条情侣 Reel')}</span></h3>${pill(s)}</div>
    <p class="counts">${countLine(wu.counts)}</p>
    <div class="figs">
      ${fig(t('Bonus', '红包'), ringgit(wu.amount))}
      ${fig(t('Sent', '已转'), ringgit(wu.paidOn ? wu.amount : 0))}
    </div>
    <p class="bought"><span>${t(`Extra, on top of week 1. Doesn't count toward the ${ringgit(m.cap)} weekly cap.`, `第一周之外额外给的，不算进每周 ${ringgit(m.cap)} 的上限。`)}</span></p>
  </article>`;
}

function translateStatic() {
  document.querySelectorAll('[data-zh]').forEach((el) => {
    if (!el.dataset.en) el.dataset.en = el.textContent;
    el.textContent = lang === 'zh' ? el.dataset.zh : el.dataset.en;
  });
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}

function render() {
  translateStatic();
  if (!model) return;
  renderHero(model);
  renderTiles(model);
  renderBill(model);
  renderLog(model);
}

async function load() {
  const demo = location.hash === '#demo';
  $('demo').hidden = !demo;
  try {
    const res = await fetch(demo ? 'demo.json' : 'data.json', { cache: 'no-store' });
    const data = await res.json();
    asOf = data.asOf ?? null;
    model = tally(data);
  } catch (e) {
    model = null;
    $('app').innerHTML = `<p class="err wrap">${esc(t("The tally couldn't load: ", '账单加载失败：'))}${esc(e.message)}</p>`;
  }
  render();
}

try { lang = localStorage.getItem('gftax-lang') === 'zh' ? 'zh' : 'en'; } catch { /* storage blocked */ }
document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
  lang = b.dataset.lang;
  try { localStorage.setItem('gftax-lang', lang); } catch { /* storage blocked */ }
  render();
}));
$('demo-exit').addEventListener('click', (e) => { e.preventDefault(); history.replaceState(null, '', location.pathname); load(); scrollTo(0, 0); });
$('demo-link').addEventListener('click', (e) => { e.preventDefault(); location.hash = 'demo'; });
addEventListener('hashchange', () => { load(); scrollTo(0, 0); });
load();
