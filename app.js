'use strict';
// Company X-Ray. Plain JS, no libraries. Data: data/companies.json (SEC EDGAR + curated filings),
// data/prices.json (Yahoo snapshot refreshed by GitHub Actions). Live prices are attempted in the browser.
const $ = s => document.querySelector(s);
const state = { companies: [], prices: {}, snapshot: null, id: null, market: ['All', 'US', 'India', 'Global'].includes(localStorage.getItem('xray_market')) ? localStorage.getItem('xray_market') : 'All', sort: ['growth', 'rev'].includes(localStorage.getItem('xray_sort')) ? localStorage.getItem('xray_sort') : 'growth', range: (r => r === 'ytd' ? 'ytd' : [21, 126, 252].includes(+r) ? +r : 252)(localStorage.getItem('xray_range')), live: {}, q: '', limit: 120 };
const YAHOO = { BLUESTARCO: 'BLUESTARCO.NS', DEEPAKNTR: 'DEEPAKNTR.NS', VOLTAS: 'VOLTAS.NS', DLF: 'DLF.NS', DABUR: 'DABUR.NS', ESCORTS: 'ESCORTS.NS', SRF: 'SRF.NS', TECHM: 'TECHM.NS', BAJAJFINSV: 'BAJAJFINSV.NS', VEDL: 'VEDL.NS', GODREJCP: 'GODREJCP.NS', ONGC: 'ONGC.NS', PIDILITIND: 'PIDILITIND.NS', TATACONSUM: 'TATACONSUM.NS', IOC: 'IOC.NS', HAVELLS: 'HAVELLS.NS', GRASIM: 'GRASIM.NS', DRREDDY: 'DRREDDY.NS', POWERGRID: 'POWERGRID.NS', ADANIENT: 'ADANIENT.NS', TATAPOWER: 'TATAPOWER.NS', KOTAKBANK: 'KOTAKBANK.NS', AXISBANK: 'AXISBANK.NS', SBIN: 'SBIN.NS', TMPV: 'TMPV.NS', HDFCBANK: 'HDFCBANK.NS', ICICIBANK: 'ICICIBANK.NS', AAPL: 'AAPL', MSFT: 'MSFT', AMZN: 'AMZN', GOOGL: 'GOOGL', TSLA: 'TSLA', NVDA: 'NVDA', META: 'META', DIS: 'DIS', NKE: 'NKE', WMT: 'WMT', KO: 'KO', RELIANCE: 'RELIANCE.NS', HUL: 'HINDUNILVR.NS', NESTLE: 'NESN.SW', TCS: 'TCS.NS', ADBE: 'ADBE', BA: 'BA', BBY: 'BBY', CAT: 'CAT', CCL: 'CCL', CMG: 'CMG', DE: 'DE', DHR: 'DHR', DLTR: 'DLTR', DOW: 'DOW', DVN: 'DVN', EOG: 'EOG', ETN: 'ETN', F: 'F', GE: 'GE', HAL: 'HAL', HON: 'HON', IQV: 'IQV', ISRG: 'ISRG', JNJ: 'JNJ', LIN: 'LIN', LMT: 'LMT', LUV: 'LUV', MA: 'MA', MCD: 'MCD', MCO: 'MCO', MLM: 'MLM', MSCI: 'MSCI', NEM: 'NEM', ORCL: 'ORCL', PAYX: 'PAYX', PH: 'PH', PYPL: 'PYPL', REGN: 'REGN', RIVN: 'RIVN', ROK: 'ROK', RSG: 'RSG', RTX: 'RTX', SBUX: 'SBUX', SHOP: 'SHOP', SLB: 'SLB', SNOW: 'SNOW', SYK: 'SYK', T: 'T', TGT: 'TGT', TMO: 'TMO', TMUS: 'TMUS', TXT: 'TXT', V: 'V', YUM: 'YUM', NUE: 'NUE', ITC: 'ITC.NS', BHARTIARTL: 'BHARTIARTL.NS', LT: 'LT.NS', TITAN: 'TITAN.NS', MM: 'M&M.NS', INFY: 'INFY.NS', SUNPHARMA: 'SUNPHARMA.NS', ETERNAL: 'ETERNAL.NS', TATASTEEL: 'TATASTEEL.NS', HINDALCO: 'HINDALCO.NS', HCLTECH: 'HCLTECH.NS', WIPRO: 'WIPRO.NS', BKNG: 'BKNG', CME: 'CME', DAL: 'DAL', UAL: 'UAL', DG: 'DG', CRM: 'CRM', COST: 'COST', TXN: 'TXN', MPC: 'MPC', VLO: 'VLO', VMC: 'VMC', MAR: 'MAR', RCL: 'RCL', PSX: 'PSX', HLT: 'HLT', FCX: 'FCX', ZTS: 'ZTS', SPGI: 'SPGI', COP: 'COP', WM: 'WM', ICE: 'ICE', CSCO: 'CSCO', GILD: 'GILD', COIN: 'COIN', AMGN: 'AMGN', ADP: 'ADP', LLY: 'LLY', VZ: 'VZ', OKE: 'OKE', WMB: 'WMB', KMI: 'KMI' };
const SYM = { USD: '$', INR: 'Rs ', CHF: 'CHF ' };

// ---------- formatting ----------
function money(v, c) { // v is in the company's reporting unit
  const u = c.unit, s = SYM[c.currency] || '';
  if (u === 'Rs crore') return v >= 1e5 ? `${s}${(v / 1e5).toFixed(2)} lakh cr` : `${s}${Math.round(v).toLocaleString('en-IN')} cr`;
  return Math.abs(v) >= 1e3 ? `${s}${(v / 1e3).toFixed(1)}B` : `${s}${Math.round(v)}M`;
}
const pct = (v, d = 1) => (v > 0 ? '+' : '') + v.toFixed(d) + '%';
const px = (v, cur) => (SYM[cur] || '') + v.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const shortPx = v => v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
// The Yahoo symbol: a company record carries one for the bulk list, the hand-written map covers the researched ones.
const symOf = c => c.symbol || YAHOO[c.id] || c.id;

// ---------- analysis ----------
function analyse(c) {
  const segs = c.segments.filter(s => s.cur != null).map(s => ({ ...s }));
  const tot = segs.reduce((a, s) => a + s.cur, 0);
  const totPrev = segs.reduce((a, s) => a + (s.prev ?? 0), 0);
  segs.forEach(s => { s.share = s.cur / tot * 100; });
  const avg = totPrev ? (tot / totPrev - 1) * 100 : null;
  const pool = segs.filter(s => s.share >= 3 && s.growth != null); // ignore tiny "other" lines when naming the weak spot
  const base = pool.length >= 2 ? pool : segs.filter(s => s.growth != null);
  const weak = [...base].sort((a, b) => a.growth - b.growth)[0];
  const strong = [...base].sort((a, b) => b.growth - a.growth)[0];
  const biggest = [...segs].sort((a, b) => b.cur - a.cur)[0];
  return { segs, tot, totPrev, avg, weak, strong, biggest };
}

// ---------- prices ----------
function series(id) { return state.prices[id]; }
function latest(id) {
  const s = series(id); const lv = state.live[id];
  if (lv) return { price: lv.price, prev: lv.prev ?? s?.pts[s.pts.length - 2]?.[1], time: lv.time, live: true, hi: lv.hi ?? s?.hi52, lo: lv.lo ?? s?.lo52 };
  if (!s) return null;
  const n = s.pts.length;
  return { price: s.price, prev: s.pts[n - 2]?.[1] ?? s.prevClose, time: s.time, live: false, hi: s.hi52, lo: s.lo52 };
}
const UA_NOTE = 'Yahoo blocks direct browser calls for most sites, so this tries a couple of public CORS relays. If none answer, the badge says SNAPSHOT.';
async function timedFetch(url, ms = 6000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
async function fetchLive(id, ms = 6000) {
  const key = localStorage.getItem('xray_td_key');
  const c = state.companies.find(x => x.id === id);
  if (key && c && c.market === 'US') {
    try { const j = await timedFetch(`https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symOf(c))}&apikey=${encodeURIComponent(key)}`, ms); if (j.close) return { price: +j.close, prev: +j.previous_close, time: Math.floor(Date.now() / 1000), hi: +j.fifty_two_week?.high || undefined, lo: +j.fifty_two_week?.low || undefined, via: 'Twelve Data' }; } catch (e) { }
  }
  const y = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symOf(c))}?range=5d&interval=1d`;
  const routes = [y, 'https://api.allorigins.win/raw?url=' + encodeURIComponent(y), 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(y)];
  for (const u of routes) {
    try {
      const res = (await timedFetch(u, ms)).chart.result[0], j = res.meta;
      const cl = (res.indicators.quote[0].close || []).filter(v => v != null);
      if (j.regularMarketPrice) return { price: j.regularMarketPrice, prev: cl.length > 1 ? cl[cl.length - 2] : undefined, time: j.regularMarketTime, hi: j.fiftyTwoWeekHigh, lo: j.fiftyTwoWeekLow, via: 'Yahoo Finance' };
    } catch (e) { }
  }
  return null;
}
// Live quotes for the rows in view, one at a time. Two misses in a row and the pass stops for the
// session: if the browser cannot reach a quote source, asking 1,237 more times only wastes time.
const liveQ = { ids: [], busy: false, fails: 0, off: false, at: {} };
function queueLive(ids) {
  if (liveQ.off) return;
  const now = Date.now();
  for (const id of ids) {
    if (liveQ.ids.includes(id) || (liveQ.at[id] && now - liveQ.at[id] < 180000)) continue;
    liveQ.ids.push(id);
  }
  pumpLive();
}
async function pumpLive() {
  if (liveQ.busy || liveQ.off) return;
  liveQ.busy = true;
  while (liveQ.ids.length && !liveQ.off) {
    const id = liveQ.ids.shift();
    const r = await fetchLive(id, 4000);
    liveQ.at[id] = Date.now();
    if (r) { liveQ.fails = 0; state.live[id] = r; paintRow(id); if (id === state.id) paintQuote(); }
    else if (++liveQ.fails >= 2) { liveQ.off = true; liveQ.ids.length = 0; }
    await new Promise(res => setTimeout(res, 400));
  }
  liveQ.busy = false;
}
// Repaint one sidebar row in place so the list does not jump while quotes arrive.
function paintRow(id) {
  const el = document.querySelector('#list .item[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  const c = state.companies.find(x => x.id === id), l = latest(id);
  if (!el || !c || !l) return;
  const box = el.querySelector('.px'); if (!box) return;
  const ch = l.prev ? (l.price / l.prev - 1) * 100 : null;
  box.innerHTML = px(l.price, c.currency) + (ch != null ? `<i class="${ch >= 0 ? 'up' : 'dn'}">${pct(ch, 2)}</i>` : '');
  el.classList.toggle('islive', !!l.live);
}
function paintQuote() { renderTop(); renderChart(); renderTrending(); }
// The rows currently inside the list viewport, so a refresh quotes what the reader can see.
function visibleRowIds() {
  const list = $('#list'); if (!list) return [];
  const box = list.getBoundingClientRect();
  return [...list.querySelectorAll('.item')].filter(el => {
    const r = el.getBoundingClientRect();
    return r.bottom > box.top && r.top < box.bottom;
  }).map(el => el.dataset.id);
}
async function refreshLive(id) {
  const r = await fetchLive(id);
  if (r) { state.live[id] = r; liveQ.off = false; } else delete state.live[id];
  renderList(); renderTrending(); if (state.id === id) { renderTop(); renderChart(); renderStats(); renderPitch(); }
  if (r) queueLive(visibleRowIds());
}

// ---------- render ----------
function visible() {
  const q = state.q.toLowerCase();
  return state.companies.filter(c => (state.market === 'All' || c.market === state.market) && (!q || (c.name + ' ' + c.id).toLowerCase().includes(q)));
}
// tone pins the line to the day's direction so it never disagrees with the number beside it.
function spark(id, w = 56, h = 20, stretch = false, tone = '') {
  const s = series(id);
  if (!s || !s.pts || s.pts.length < 10) return `<span class="spark-empty" style="width:${w}px"></span>`;
  const vs = s.pts.slice(-60).map(p => p[1]);
  const mn = Math.min(...vs), mx = Math.max(...vs), rg = mx - mn || 1;
  const up = vs[vs.length - 1] >= vs[0];
  const d = vs.map((v, i) => (i ? 'L' : 'M') + (i / (vs.length - 1) * w).toFixed(1) + ' ' + (2 + (1 - (v - mn) / rg) * (h - 4)).toFixed(1)).join(' ');
  return `<svg class="spark${stretch ? ' stretch' : ''}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${stretch ? ' preserveAspectRatio="none"' : ''} aria-hidden="true"><path d="${d}" fill="none" stroke="${tone === 'up' ? 'var(--up)' : tone === 'dn' ? 'var(--dn)' : up ? 'var(--up)' : 'var(--dn)'}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function renderTabs() {
  $('#tabs').innerHTML = ['All', 'US', 'India', 'Global'].map(m => `<button class="${state.market === m ? 'on' : ''}" data-m="${m}">${m}</button>`).join('');
}
// One row of the company list. The price block is replaced in place when a live quote lands.
function rowHTML(c) {
  const l = latest(c.id);
  const ch = l && l.prev ? (l.price / l.prev - 1) * 100 : null;
  return `<button class="item ${c.id === state.id ? 'on' : ''}${l && l.live ? ' islive' : ''}" data-id="${c.id}"><span class="nm"><b>${esc(c.name)}</b><small>${esc(symOf(c))} &middot; ${esc(c.exchange)}</small></span><span class="rt">${spark(c.id, 56, 20, false, ch == null ? '' : ch >= 0 ? 'up' : 'dn')}<span class="px">${l ? px(l.price, c.currency) : '-'}${ch != null ? `<i class="${ch >= 0 ? 'up' : 'dn'}">${pct(ch, 2)}</i>` : ''}</span></span></button>`;
}
// The list holds 1,237 rows; render a page of them and grow it on demand so scrolling stays smooth.
const PAGE = 120;
let rowObs = null;
function observeRows() {
  if (!('IntersectionObserver' in window)) return;
  if (rowObs) rowObs.disconnect();
  rowObs = new IntersectionObserver(entries => {
    const ids = entries.filter(e => e.isIntersecting).map(e => e.target.dataset.id);
    if (ids.length) queueLive(ids);
  }, { root: $('#list'), rootMargin: '160px' });
  document.querySelectorAll('#list .item').forEach(el => rowObs.observe(el));
}
function renderList() {
  const vis = visible();
  const shown = vis.slice(0, state.limit);
  const count = `<p class="count"><span><b>${num(vis.length)}</b>${state.q ? ' of ' + num(state.companies.length) : ''} companies</span>${liveQ.off ? '' : '<span class="lvkey">live on view</span>'}</p>`;
  const more = vis.length > shown.length
    ? `<button class="more" data-more="1">Show ${num(Math.min(PAGE, vis.length - shown.length))} more <span>${num(vis.length - shown.length)} left</span></button>` : '';
  $('#list').innerHTML = shown.length ? count + shown.map(rowHTML).join('') + more : '<p class="err">No match.</p>';
  observeRows();
}
// Biggest 1-day moves across covered companies, computed from the two latest closes (or a live quote).
function movers() {
  const rows = [];
  for (const c of state.companies) {
    const l = latest(c.id);
    if (!l || !l.prev) continue;
    rows.push({ c, l, chg: (l.price / l.prev - 1) * 100 });
  }
  return rows.sort((a, b) => b.chg - a.chg);
}
// The "In discussion today" strip: four biggest gainers and four biggest fallers on the day.
function renderTrending() {
  const el = $('#trending'); if (!el || !state.companies.length) return;
  const rows = movers();
  const pick = [...rows.slice(0, 4), ...rows.slice(-4).reverse()];
  el.innerHTML = pick.map(({ c, l, chg }) => `<button class="lead-card ${chg >= 0 ? 'up' : 'dn'}${c.id === state.id ? ' on' : ''}" data-id="${c.id}" title="${esc(c.name)} · ${esc(c.exchange)}">
      <span class="lc-top"><b>${esc(symOf(c))}</b><i class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '&#9650;' : '&#9660;'} ${Math.abs(chg).toFixed(2)}%</i></span>
      <span class="lc-nm">${esc(c.name)}</span>
      <span class="lc-mid"><span class="lc-px">${px(l.price, c.currency)}</span><em>${chg >= 0 ? '+' : '-'}${px(Math.abs(l.price - l.prev), c.currency)}</em></span>
      <span class="lc-spark">${spark(c.id, 120, 20, true, chg >= 0 ? 'up' : 'dn')}</span>
    </button>`).join('');
  const g = state.generated ? new Date(state.generated) : null;
  const note = $('#leadNote');
  if (note) note.textContent = `Largest one-day moves across ${num(state.companies.length)} covered companies \u00b7 ${g ? 'closes saved ' + g.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : 'saved closes'} \u00b7 rebuilt each time the daily price snapshot refreshes`;
}
function badge(id) {
  const l = latest(id); if (!l) return '';
  const when = new Date(l.time * 1000);
  if (l.live) return `<span class="badge live" title="${esc(state.live[id].via)}">LIVE &middot; ${esc(state.live[id].via)} &middot; ${when.toLocaleTimeString()}</span>`;
  return `<span class="badge" title="${esc(UA_NOTE)}">SNAPSHOT &middot; ${when.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>`;
}
// A flat or unavailable 52-week range has no meaningful percentage position.
function rangePosition(quote) {
  if (!quote || !Number.isFinite(quote.price) || !Number.isFinite(quote.hi) ||
      !Number.isFinite(quote.lo) || quote.hi <= quote.lo) return null;
  return (quote.price - quote.lo) / (quote.hi - quote.lo) * 100;
}
function renderTop() {
  const c = cur(); const l = latest(c.id); const s = series(c.id);
  document.title = c.name + (l ? ' - ' + px(l.price, c.currency) : '') + ' - Company X-Ray';
  const ch = l && l.prev ? l.price - l.prev : null, chp = ch != null ? ch / l.prev * 100 : null;
  const pos = rangePosition(l);
  const first = s?.pts[0]?.[1], r1 = l && first ? (l.price / first - 1) * 100 : null;
  const firstAt = s?.pts[0]?.[0] ? new Date(s.pts[0][0] * 1000) : null;
  const stat = (label, inner, sub) => `<div class="stat"><small>${label}</small><b>${inner}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
  const fromHigh = l && l.hi ? (l.price / l.hi - 1) * 100 : null;
  const aboveLow = l && l.lo ? (l.price / l.lo - 1) * 100 : null;
  $('#top').innerHTML = `<div class="th-row"><div><h1>${esc(c.name)}</h1><div class="chips"><span class="chip">${esc(symOf(c))}</span><span class="chip">${esc(c.exchange)}</span><span class="chip">${esc(c.market)}</span><span class="chip">${esc(c.currency)}</span>${c.totalOnly ? '<span class="chip">Total revenue only</span>' : ''}</div></div>
  <div class="bigpx">${l ? `<div class="n">${px(l.price, c.currency)}</div><div class="chgrow">${ch != null ? `<span class="chgpill ${ch >= 0 ? 'up' : 'dn'}">${ch >= 0 ? '+' : '-'}${px(Math.abs(ch), c.currency)} (${pct(chp, 2)})</span><span class="vs">vs previous close</span>` : '<span class="vs">Previous close unavailable</span>'}</div>${badge(c.id)}` : '<div class="err">No price data</div>'}</div></div>
  ${l ? `<div class="statstrip">${stat('Previous close', l.prev ? px(l.prev, c.currency) : '-')}${stat('52-week high', l.hi ? px(l.hi, c.currency) : '-', fromHigh != null ? `<span class="dn">${fromHigh.toFixed(1)}% from here</span>` : '')}${stat('52-week low', l.lo ? px(l.lo, c.currency) : '-', aboveLow != null ? `<span class="up">+${aboveLow.toFixed(1)}% above</span>` : '')}${stat('1-year return', r1 != null ? `<span class="${r1 >= 0 ? 'up' : 'dn'}">${pct(r1)}</span>` : '-', firstAt ? `since ${firstAt.toLocaleDateString([], { month: 'short', year: 'numeric' })}` : '')}${stat('52w range position', pos != null ? pos.toFixed(0) + '%' : '-', pos != null ? `<span class="rangebar" title="52-week low to 52-week high"><i style="left:${Math.max(1.5, Math.min(98.5, pos))}%"></i></span><span class="rlab"><span>${l.lo ? shortPx(l.lo) : ''}</span><span>${l.hi ? shortPx(l.hi) : ''}</span></span>` : '')}${stat('Exchange', `${esc(c.exchange)}<br>${esc(c.currency)}`)}</div>` : ''}`;
}
function renderChart() {
  const c = cur(), s = series(c.id), el = $('#chartCard');
  if (!s) { el.innerHTML = '<h2>Share price</h2><p class="err">No price series for this company.</p>'; return; }
  let pts = (state.range === 'ytd'
    ? s.pts.filter(p => new Date(p[0] * 1000).getFullYear() === new Date().getFullYear())
    : s.pts.slice(-state.range)).map(p => [p[0], p[1]]);
  const l = latest(c.id); if (l && l.live) pts.push([l.time, l.price]);
  if (pts.length < 2) { el.innerHTML = '<h2>Share price</h2><p class="err">Not enough price history for this window yet.</p>'; return; }
  // Draw at the card's real pixel width so axis labels keep their size on a phone.
  const wide = (el.clientWidth || 900) >= 620;
  const W = Math.max(300, Math.round((el.clientWidth || 900) - 44)), H = wide ? 300 : 210;
  const P = { l: wide ? 58 : 46, r: wide ? 14 : 8, t: 16, b: wide ? 26 : 22 };
  const ys = pts.map(p => p[1]), mn = Math.min(...ys), mx = Math.max(...ys), pad = (mx - mn) * .08 || 1;
  const x = i => P.l + i / (pts.length - 1) * (W - P.l - P.r), y = v => P.t + (1 - (v - (mn - pad)) / (mx - mn + 2 * pad)) * (H - P.t - P.b);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
  const up = pts.at(-1)[1] >= pts[0][1], col = up ? 'var(--up)' : 'var(--dn)';
  const ticks = [0, .25, .5, .75, 1].map(f => { const v = mn - pad + f * (mx - mn + 2 * pad); return `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="${P.l - 7}" y="${y(v) + 3.5}" text-anchor="end">${v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1)}</text>`; }).join('');
  const dl = i => new Date(pts[i][0] * 1000).toLocaleDateString([], wide ? { month: 'short', year: '2-digit' } : { month: 'short' });
  const xl = [0, .33, .66, 1].map(f => { const i = Math.round(f * (pts.length - 1)); return `<text x="${x(i)}" y="${H - 6}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${dl(i)}</text>`; }).join('');
  const ret = (pts.at(-1)[1] / pts[0][1] - 1) * 100;
  const baseY = y(pts[0][1]);
  el.innerHTML = `<div class="rng">${[[21, '1M'], [126, '6M'], [252, '1Y'], ['ytd', 'YTD']].map(([n, t]) => `<button data-r="${n}" class="${state.range === n ? 'on' : ''}">${t}</button>`).join('')}</div>
  <h2>Share price trend</h2><p class="sub">${ret >= 0 ? 'Up' : 'Down'} <b class="${ret >= 0 ? 'up' : 'dn'}">${pct(ret)}</b> over the selected window &middot; daily closes from Yahoo Finance${l && l.live ? ' &middot; last point live' : ''}</p>
  <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Price chart, ${esc(c.name)}">${ticks}<line x1="${P.l}" x2="${W - P.r}" y1="${baseY}" y2="${baseY}" stroke="var(--mut)" stroke-width="1" stroke-dasharray="3 4" opacity=".55"/><text x="${P.l + 4}" y="${baseY - 5}" fill="var(--mut)" font-size="10">start ${px(pts[0][1], c.currency)}</text>${xl}<defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${up ? '#34d08b' : '#ff6b6f'}" stop-opacity=".22"/><stop offset="1" stop-color="${up ? '#34d08b' : '#ff6b6f'}" stop-opacity="0"/></linearGradient></defs>
  <path d="${d} L${x(pts.length - 1)} ${H - P.b} L${P.l} ${H - P.b}Z" fill="url(#g)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(pts.length - 1)}" cy="${y(pts.at(-1)[1])}" r="3.5" fill="${col}"/><circle class="mk" r="4.5" style="fill:var(--panel);stroke:${up ? '#34d08b' : '#ff6b6f'};stroke-width:2;display:none"/></svg><div class="chartTip" style="display:none;position:absolute;top:8px;left:0;background:var(--panel2);border:1px solid var(--line2);color:var(--tx);padding:5px 11px;border-radius:7px;font:12px var(--mono);pointer-events:none;white-space:nowrap;z-index:2"></div>`;
  el.style.position = 'relative';
  const svgEl = el.querySelector('svg'), tip = el.querySelector('.chartTip'), mkEl = el.querySelector('.mk');
  svgEl.addEventListener('mousemove', e => {
    const r = svgEl.getBoundingClientRect(); if (!r.width) return;
    const fx = (e.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((fx - P.l) / (W - P.l - P.r) * (pts.length - 1))));
    const [t, v] = pts[i];
    tip.style.display = 'block';
    tip.style.left = Math.max(4, Math.min(r.width - 190, e.clientX - r.left + 12)) + 'px';
    tip.textContent = new Date(t * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) + '  ' + px(v, c.currency);
    mkEl.style.display = ''; mkEl.setAttribute('cx', x(i)); mkEl.setAttribute('cy', y(v));
  });
  svgEl.addEventListener('mouseleave', () => { tip.style.display = 'none'; mkEl.style.display = 'none'; });
}
function renderLadder() {
  const c = cur(), a = analyse(c);
  if (c.totalOnly) { const s = c.segments[0]; $('#ladderCard').innerHTML = `<h2>Total revenue only</h2><p class="sub">${esc(c.period)} &middot; ${esc(c.unit)}</p><p>${esc(c.name)} reported <b>${money(s.cur, c)}</b> of revenue, ${s.growth != null ? `<b class="${s.growth >= 0 ? 'up' : 'dn'}">${pct(s.growth)}</b> vs the prior year (${money(s.prev, c)})` : 'with no prior-year figure'}.</p><p class="sub">We have not added this company's product or segment split yet, so there is no ranking of weak and strong lines here, and no acquisition pitch. The total comes straight from the filing.</p>`; return; }
  const rows = [...a.segs].sort(state.sort === 'growth' ? (p, q) => (p.growth ?? 1e9) - (q.growth ?? 1e9) : (p, q) => p.cur - q.cur);
  const mx = Math.max(...a.segs.map(s => s.cur));
  $('#ladderCard').innerHTML = `<div class="seg"><button data-s="growth" class="${state.sort === 'growth' ? 'on' : ''}">By growth</button><button data-s="rev" class="${state.sort === 'rev' ? 'on' : ''}">By revenue</button></div>
  <h2>Reported lines ranked weakest to strongest</h2><p class="sub">${esc(c.period)} &middot; ${esc(c.unit)}${c.periodType === 'quarter' ? ' &middot; growth = YoY % reported for the quarter' : ' &middot; growth = vs previous year'}</p>
  <div class="ladder">${rows.map((s, i) => {
    const isW = a.weak && s.name === a.weak.name, isS = a.strong && s.name === a.strong.name;
    return `<div class="lrow ${isW ? 'weak' : isS ? 'strong' : ''}"><span class="rk">${String(i + 1).padStart(2, '0')}</span><span>${esc(s.name)}${isW ? ' <small class="dn">weak spot</small>' : isS ? ' <small class="up">engine</small>' : ''}</span><div class="bar"><i style="width:${Math.max(3, s.cur / mx * 66)}%"></i><em style="left:calc(${Math.max(3, s.cur / mx * 66)}% + 8px)">${money(s.cur, c)} &middot; ${s.share.toFixed(1)}%</em></div><span class="gr ${s.growth == null ? '' : s.growth >= 0 ? 'up' : 'dn'}">${s.growth == null ? 'n/a' : pct(s.growth)}</span></div>`;
  }).join('')}</div>
  ${a.avg != null ? `<p class="sub" style="margin-top:14px">Whole company, these lines combined: <b>${money(a.tot, c)}</b>, ${pct(a.avg)} vs prior period. The weak spot is the slowest-growing line with at least 3% of revenue.</p>` : ''}`;
}
function renderSrc() {
  const c = cur();
  $('#srcCard').innerHTML = `<h2>Where the product numbers come from</h2><p class="sub">Official filing, not a data vendor</p>
  <dl class="kv"><dt>Source</dt><dd>${esc(c.source)}</dd><dt>Filed</dt><dd>${esc(c.filed)}</dd><dt>Period</dt><dd>${esc(c.periodType === 'quarter' ? 'Quarterly' : 'Annual')}</dd><dt>Link</dt><dd><a href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">open filing</a></dd></dl>
  <p class="sub" style="margin-top:14px">${esc(c.note)}</p>`;
}
function renderStats() {
  const el = $('#statsCard'); if (!el) return;
  const c = cur(), l = latest(c.id), s = series(c.id);
  if (!l || !s) { el.innerHTML = ''; return; }
  const pos = rangePosition(l);
  const first = s.pts[0]?.[1], r1 = first ? (l.price / first - 1) * 100 : null;
  el.innerHTML = `<h2>Share snapshot</h2><p class="sub">${esc(s.exchange || c.exchange)} &middot; ${esc(c.currency)}</p>
  <dl class="kv"><dt>Price</dt><dd>${px(l.price, c.currency)}</dd><dt>52-week high</dt><dd>${l.hi ? px(l.hi, c.currency) : '-'}</dd><dt>52-week low</dt><dd>${l.lo ? px(l.lo, c.currency) : '-'}</dd><dt>Position in range</dt><dd>${pos != null ? pos.toFixed(0) + '%' : '-'}</dd><dt>1-year return</dt><dd class="${r1 != null ? (r1 >= 0 ? 'up' : 'dn') : ''}">${r1 != null ? pct(r1) : '-'}</dd></dl>`;
}
function pitch(c) {
  const a = analyse(c), l = latest(c.id), s = series(c.id);
  if (c.totalOnly || !a.weak) return null;
  const w = a.weak, st = a.strong, per = c.periodType === 'quarter' ? 'quarter' : 'year';
  const gap = a.avg != null ? w.growth - a.avg : null;
  const atAvg = a.avg != null && w.prev ? w.prev * (1 + a.avg / 100) - w.cur : null; // revenue missing vs growing at company pace
  const atBest = w.prev ? w.prev * (1 + st.growth / 100) - w.cur : null;
  const shrink = w.growth < 0;
  const pos = rangePosition(l);
  const r1 = l && s?.pts[0] ? (l.price / s.pts[0][1] - 1) * 100 : null;
  const items = [];
  items.push(a.biggest.name === st.name
    ? `<b class="gd">The core is worth owning.</b> ${esc(st.name)} is both the largest line (${money(st.cur, c)}, ${st.share.toFixed(0)}% of these revenues) and the fastest-growing at ${pct(st.growth)}.`
    : `<b class="gd">The core is worth owning.</b> ${esc(a.biggest.name)} is the largest line at ${money(a.biggest.cur, c)} (${a.biggest.share.toFixed(0)}% of these revenues), and ${esc(st.name)} is growing fastest at ${pct(st.growth)}.`);
  items.push(`<b class="hl">The weak spot is ${esc(w.name)}.</b> ${money(w.cur, c)} this ${per}, ${w.share.toFixed(1)}% of revenue, ${shrink ? `and it <b class="hl">shrank ${Math.abs(w.growth).toFixed(1)}%</b>` : `growing only ${pct(w.growth)}`}${gap != null ? `, ${Math.abs(gap).toFixed(1)} points behind the ${pct(a.avg)} the company grows overall` : ''}.`);
  if (atAvg != null && atAvg > 0) items.push(`<b>The size of the prize.</b> If ${esc(w.name)} grew at the company's own pace it would add about <b>${money(atAvg, c)}</b> of revenue; at ${esc(st.name)}'s pace, about <b>${money(atBest, c)}</b>.`);
  items.push(`<b>What a new owner changes.</b> ${shrink ? 'Stop the decline first: reprice or reposition the line, fold it into a bundle with the best-selling products, or cut cost to protect margin.' : 'Lift it to the company average: sell it through the same customers who already buy the ' + esc(st.name) + ' line, review pricing and mix, and strip out duplicate cost.'} This is a framework for thinking, not a forecast.`);
  if (pos != null) items.push(`<b>Timing.</b> The share price sits at ${pos.toFixed(0)}% of its 52-week range${r1 != null ? ` and is ${pct(r1)} over one year` : ''}. ${pos < 40 ? 'Near the lower part of its range, which is where an acquirer usually likes to start.' : pos > 75 ? 'Near the top of its range, so a buyer would pay up. The case needs a bigger fix to justify the premium.' : 'Mid-range, so the price does not hand the buyer an obvious edge.'}`);
  const risks = [
    'Segment numbers are one filing period. A weak year can be a blip, so check the next report before believing the trend.',
    `Large companies are rarely bought outright. In practice this is a case for buying or carving out the weak line, or for an activist push, not a takeover of the whole company.`,
    'A fix costs money and time, and a premium over the share price has to be earned back.',
    'Student project built from public data. It is not investment advice.'
  ];
  const text = `${c.name} (${YAHOO[c.id]}) - acquisition case built on ${w.name}\n\n` + items.map((t, i) => (i + 1) + '. ' + t.replace(/<[^>]+>/g, '')).join('\n') + '\n\nRisks\n- ' + risks.join('\n- ') + `\n\nSource: ${c.source} (filed ${c.filed}). Prices: Yahoo Finance.`;
  return { w, items, risks, text };
}
function renderPitch() {
  const c = cur(), p = pitch(c), el = $('#pitchCard');
  if (!p) { el.innerHTML = `<h2>Acquisition pitch</h2><p class="sub">${c.totalOnly ? 'No pitch for total-revenue-only companies: there is no product or segment split to find a weak spot in.' : 'Not enough growth data to find a weak spot.'}</p>`; return; }
  el.innerHTML = `<span class="tag">AUTO-WRITTEN FROM THE NUMBERS ABOVE</span><h3>Why a buyer should look at ${esc(c.name)}: the case built on ${esc(p.w.name)}</h3>
  <ol>${p.items.map(i => `<li>${i}</li>`).join('')}</ol><h4>Risks and honest limits</h4><ul>${p.risks.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
  <div class="acts"><button class="ghost" id="copyP">Copy pitch</button><button class="ghost" onclick="window.print()">Print / save PDF</button></div>`;
  $('#copyP').onclick = async e => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      await navigator.clipboard.writeText(p.text);
      button.textContent = 'Copied';
    } catch (error) {
      button.textContent = 'Copy failed - try again';
    } finally {
      button.disabled = false;
      setTimeout(() => { button.textContent = 'Copy pitch'; }, 2000);
    }
  };
}
function renderHonest() {
  const g = state.generated ? new Date(state.generated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown';
  $('#honest').className = 'card span2 honest';
  $('#honest').innerHTML = `<h2>What is live and what is not</h2><ul>
  <li><b>Share price:</b> the company you open is re-quoted every minute; every row you scroll to in the list gets the same quote when it comes into view, one request at a time. If the browser cannot reach a quote source it stops trying and the badge reads SNAPSHOT, showing the last saved close (saved ${esc(g)}).</li>
  <li><b>In discussion today:</b> the four biggest gainers and four biggest fallers across the ${num(state.companies.length)} covered companies, computed in your browser from the two latest closes in the daily price snapshot. It moves when the snapshot is rebuilt by the scheduled GitHub Action, not tick by tick.</li>
  <li><b>Product revenue:</b> companies only publish this when they report (quarterly or yearly), so it cannot be live. US data is read straight from SEC EDGAR 10-K filings by a script; India and global companies are copied by hand from their official results releases.</li>
  <li><b>Pitch:</b> the numbers and ranking are computed, the wording is a template. It finds the weak spot, it does not know why the product is weak.</li>
  <li><b>Coverage:</b> ${num(state.companies.length)} companies (${num(state.companies.filter(c => c.totalOnly).length)} of them total revenue only, with no segment split). Adding a US company is one entry in <code>scripts/config.mjs</code>.</li></ul>`;
}
const cur = () => state.companies.find(c => c.id === state.id);
function renderAll() { localStorage.setItem('xray_last', state.id); renderTabs(); renderList(); renderTrending(); renderTop(); renderChart(); renderLadder(); renderSrc(); renderStats(); renderPitch(); renderHonest(); renderResearch(cur()); }

// ---------- events ----------
function closeNav() { document.body.classList.remove('nav-open'); }
$('#menuBtn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
$('#backdrop').addEventListener('click', closeNav);
document.addEventListener('click', e => {
  const more = e.target.closest('[data-more]');
  if (more) { state.limit += PAGE; renderList(); return; }
  const t = e.target.closest('[data-m],[data-id],[data-r],[data-s]'); if (!t) return;
  if (t.dataset.m) { state.market = t.dataset.m; state.limit = PAGE; localStorage.setItem('xray_market', state.market); renderTabs(); renderList(); }
  else if (t.dataset.id) { state.id = t.dataset.id; location.hash = state.id; closeNav(); renderAll(); refreshLive(state.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (t.dataset.r) { state.range = t.dataset.r === 'ytd' ? 'ytd' : +t.dataset.r; localStorage.setItem('xray_range', state.range); renderChart(); }
  else if (t.dataset.s) { state.sort = t.dataset.s; localStorage.setItem('xray_sort', state.sort); renderLadder(); }
});
// keyboard: / focuses search, ArrowUp/ArrowDown or j/k steps through the visible companies
document.addEventListener('keydown', e => {
  if ($('#keyDlg').open || document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key === '/' && document.activeElement !== $('#q')) { e.preventDefault(); $('#q').focus(); return; }
  if (document.activeElement === $('#q') || document.activeElement === $('#keyIn')) return;
  const down = e.key === 'ArrowDown' || e.key === 'j', up = e.key === 'ArrowUp' || e.key === 'k';
  if (!down && !up) return;
  const list = visible(); if (!list.length) return;
  const i = list.findIndex(c => c.id === state.id);
  const n = down ? Math.min(list.length - 1, i + 1) : Math.max(0, i - 1);
  if (n === i) return;
  e.preventDefault();
  if (n >= state.limit) { state.limit = Math.min(list.length, n + 40); renderList(); }
  state.id = list[n].id; location.hash = state.id; renderAll(); refreshLive(state.id);
});
$('#q').addEventListener('input', e => { state.q = e.target.value; state.limit = PAGE; renderList(); });
// search: Enter opens the first match, Escape clears the box
$('#q').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const first = visible()[0];
    if (!first) return;
    state.id = first.id; location.hash = first.id; renderAll(); refreshLive(first.id);
    e.target.blur(); window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (e.key === 'Escape') {
    e.target.value = ''; state.q = ''; state.limit = PAGE; renderList(); e.target.blur();
  }
});
$('#keyBtn').onclick = () => { $('#keyIn').value = localStorage.getItem('xray_td_key') || ''; $('#keyDlg').showModal(); };
$('#keySave').onclick = () => { const v = $('#keyIn').value.trim(); v ? localStorage.setItem('xray_td_key', v) : localStorage.removeItem('xray_td_key'); setTimeout(() => refreshLive(state.id), 50); };
let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (cur()) renderChart(); }, 180); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== state.id && state.companies.some(c => c.id === h)) { state.id = h; renderAll(); refreshLive(h); } });

(async function init() {
  try {
    const [co, pr] = await Promise.all([fetch('data/companies.json').then(r => r.json()), fetch('data/prices.json').then(r => r.json())]);
    state.companies = co.companies; state.companies.forEach(c => { if (c.symbol) YAHOO[c.id] = c.symbol; }); state.generated = pr.generated || co.generated;
    for (const [k, v] of Object.entries(pr.series)) state.prices[k] = v;
    const chip = $('#statusChip');
    if (chip) chip.textContent = `Prices: Yahoo closes · saved ${state.generated ? new Date(state.generated).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'unknown'}`;
    const h = location.hash.slice(1), last = localStorage.getItem('xray_last');
    state.id = state.companies.some(c => c.id === h) ? h : state.companies.some(c => c.id === last) ? last : 'AAPL';
    renderAll();
    await refreshLive(state.id);
    // If the first quote attempt came back empty, the browser cannot reach a quote source: leave the
    // rows on the saved snapshot instead of firing 1,237 doomed requests.
    if (!state.live[state.id]) liveQ.off = true;
    renderList();
    setInterval(() => refreshLive(state.id), 60000);
  } catch (e) { $('#main').innerHTML = '<p class="err">Could not load data files. If you opened index.html straight from disk, serve the folder instead: <code>python -m http.server</code></p>'; console.error(e); }
})();
