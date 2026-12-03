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
  if (week.paidOn) return { cls: 'paid', text: t(`Paid by UOB transfer · ${day(week.paidOn)}`, `已通过 UOB 转账 · ${day(week.paidOn)}`) };
  const now = today();
  if (now < week.from) return { cls: '', text: t(`Starts ${day(week.from)}`, `${day(week.from)}开始`) };
  if (now <= week.to) return { cls: 'live', text: t('Counting now', '统计中') };
  return { cls: 'live', text: t('Waiting for transfer', '等待转账') };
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
    ? t(`That's <b>about ${m.weeksToClear} more week${m.weeksToClear === 1 ? '' : 's'}</b> at the RM1,000 cap.`,
        `按 RM1,000 上限，<b>还要大约 ${m.weeksToClear} 周</b>才能还清。`)
    : t('Nothing over the cap yet.', '还没超过上限。');
  $('t-lifetime').textContent = ringgit(m.lifetimePaid);
}

function renderBill(m) {
  const w = m.current;
  $('bill-sub').textContent = t(
    `Week ${w.n}, ${range(w.from, w.to)}. Counts from Instagram Insights.`,
    `第 ${w.n} 周，${range(w.from, w.to)}。数字来自 Instagram 洞察。`,
  );
  const head = `<div class="row th"><span>${t('Engagement', '互动')}</span><span class="rate">${t('Rate', '单价')}</span><span>${t('This week', '本周')}</span><span>${t('Amount', '金额')}</span></div>`;
  const rows = KINDS.map((k) => {
    const rate = Math.round(m.rates[k] * 100);
    return `<div class="row"><span class="what">${t(LABEL[k].en, LABEL[k].zh)}<small>${ringgit(rate)} ${t('each', '每个')}</small></span>`
      + `<span class="rate num grey">${ringgit(rate)}</span><span class="num">${n(w.counts[k])}</span><span class="num">${ringgit(rate * w.counts[k])}</span></div>`;
  }).join('');
  $('bill').innerHTML = head + rows;

  const line = (k, v, cls = '') => `<dt class="${cls}">${k}</dt><dd class="num ${cls}">${v}</dd>`;
  $('bill-sum').innerHTML = [
    line(t('Earned this week', '本周累积'), ringgit(w.earned)),
    line(t('Carried in', '上周结转'), ringgit(w.carryIn)),
    line(t('Weekly cap', '每周上限'), ringgit(m.cap)),
    line(t('Paying this week', '本周付款'), ringgit(w.due), 'total'),
    line(t('Carried forward', '结转到下周'), ringgit(w.carryOut), w.carryOut > 0 ? 'over' : ''),
  ].join('');
}

function renderLog(m) {
  const fig = (k, v, cls = '') => `<div><span>${k}</span><b class="num ${cls}">${v}</b></div>`;
  $('log').innerHTML = [...m.weeks].reverse().map((w) => {
    const counts = countLine(w.counts);
    const bought = w.bought
      ? `<p class="bought"><span>${t('What she bought: ', '她买了：')}</span>${esc(t(w.bought.en, w.bought.zh))}</p>`
      : '';
    return `<article class="week">
      <div class="top"><h3>${t(`Week ${w.n}`, `第 ${w.n} 周`)} <span class="grey">· ${range(w.from, w.to)}</span></h3>${pill(status(w))}</div>
      <p class="counts">${counts}</p>
      <div class="figs">
        ${fig(t('Earned', '累积'), ringgit(w.earned))}
        ${fig(t('Carried in', '上周结转'), ringgit(w.carryIn))}
        ${fig(t('Paid', '付款'), ringgit(w.due))}
        ${fig(t('Carried forward', '结转'), ringgit(w.carryOut), w.carryOut > 0 ? 'over' : '')}
      </div>${bought}
    </article>`;
  }).join('') + renderWarmup(m, fig);
}

function renderWarmup(m, fig) {
  const wu = m.warmup;
  const s = wu.paidOn
    ? { cls: 'paid', text: t(`Sent by UOB transfer · ${day(wu.paidOn)}`, `已通过 UOB 转账 · ${day(wu.paidOn)}`) }
    : { cls: '', text: t(`Paying ${day(m.weeks[0].from)}`, `${day(m.weeks[0].from)}支付`) };
  return `<article class="week">
    <div class="top"><h3>${t('Warm-up bonus 💸', '热身红包 💸')} <span class="grey">· ${t('my last couple reel', '上一条情侣 Reel')}</span></h3>${pill(s)}</div>
    <p class="counts">${countLine(wu.counts)}</p>
    <div class="figs">
      ${fig(t('Bonus', '红包'), ringgit(wu.amount))}
      ${fig(t('Paid', '付款'), ringgit(wu.paidOn ? wu.amount : 0))}
    </div>
    <p class="bought"><span>${t('Paid on top of week 1. Not counted in it or the RM1,000 cap.', '在第一周之外另付，不计入第一周，也不算进 RM1,000 上限。')}</span></p>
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
