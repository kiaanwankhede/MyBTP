/* Integration Suite › Monitor › APIs: API analytics (SAP Help "Advanced API Analytics", "Find Your Way around Advanced API
   Analytics Dashboard", "Create and Work with Custom Reports"). Report pages Overview, Health and Usage, a time zone switcher,
   date-range selector, filters, chart action bar and custom views. Every number comes from the calls the API runtime recorded
   (IS.apim().calls): the seeded traffic of the Northwind proxy plus each call sent through a deployed proxy. */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.apim) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const A = () => IS.apim();
  const UI = () => { if (!IS.ui.an) IS.ui.an = { page: 'overview', tz: 'UTC', api: '', hg: 'Day', ug: 'Month', f: { api: [], prod: [], app: [], dev: [] }, ct: {}, big: {}, hideRange: false, drill: {} }; return IS.ui.an; };
  const DAY = 864e5; const RETAIN = 180; // the dashboard keeps 6 months of data
  const UNID = { app: 'Unidentified Application', prod: 'Unidentified Product', dev: 'Unidentified Developer' };
  const GOOD = '#256f3a'; const BAD = '#aa0808';

  /* ---------- time zones and buckets ---------- */
  const TZS = () => { let loc = 'UTC'; try { loc = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* old browser */ } return [...new Set(['UTC', loc, 'Asia/Kolkata', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo'])]; };
  const FMT = {}; const parts = (ms, tz) => { const f = FMT[tz] || (FMT[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })); const o = {}; f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; }); return o; };
  const dayOf = (ms, tz) => { const p = parts(ms, tz); return `${p.year}-${p.month}-${p.day}`; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dLabel = k => `${MON[+k.slice(5, 7) - 1]} ${+k.slice(8, 10)}`; const mLabel = k => `${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
  // the day keys from `from` to `to` (both day offsets from today, 0 = today) in the selected time zone
  const dayKeys = (back, upto, tz) => { const out = []; const now = Date.now(); for (let i = back; i >= upto; i--) { const k = dayOf(now - i * DAY, tz); if (!out.includes(k)) out.push(k); } return out; };
  const weekKey = k => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.toISOString().slice(0, 10); }; // weeks start on Sunday

  /* ---------- user agents ---------- */
  const UAM = {};
  const uaInfo = s => { s = String(s || ''); if (UAM[s]) return UAM[s];
    const m = re => { const r = re.exec(s); return r ? r[1] : ''; }; let browser = 'Unidentified Platform'; let agent = 'Unidentified Agent';
    if (s) {
      if (/Edg\//.test(s)) { browser = 'Microsoft Edge'; agent = 'Edge ' + m(/Edg\/(\d+)/); } else if (/Chrome\//.test(s)) { browser = 'Chrome'; agent = 'Chrome ' + m(/Chrome\/(\d+)/); } else if (/Firefox\//.test(s)) { browser = 'Firefox'; agent = 'Firefox ' + m(/Firefox\/(\d+)/); }
      else if (/Safari\//.test(s) && /Version\//.test(s)) { browser = /Mobile/.test(s) ? 'Mobile Safari' : 'Safari'; agent = browser + ' ' + m(/Version\/(\d+)/); }
      else { const r = /^([\w.-]+)\/(\d+(?:\.\d+)?)/.exec(s); agent = r ? `${r[1]} ${r[2]}` : s.split(/[\s/]/)[0]; }
    }
    const os = /Windows/.test(s) ? 'Windows' : /iPhone|iPad|iOS/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /Linux|X11|CrOS/.test(s) ? 'Linux' : 'Unidentified Operating System';
    const device = /iPad|Tablet/.test(s) ? 'Tablet' : /Mobile|iPhone|Android/.test(s) ? 'Smartphone' : browser !== 'Unidentified Platform' ? 'Desktop' : 'Unidentified Device Type';
    return (UAM[s] = { browser, agent, os, device }); };

  /* ---------- the call rows, enriched with application, product, developer and provider ---------- */
  function rowsOf(tz) {
    const apps = (IS.apKeyApps ? IS.apKeyApps() : []); const byName = {}; apps.forEach(a => { byName[a.name] = a; });
    const prods = A().products || []; const ptitle = n => { const p = prods.find(x => x.name === n); return p ? (p.title || p.name) : n; };
    const lim = Date.now() - RETAIN * DAY;
    return (A().calls || []).filter(c => Date.parse(c.t) >= lim).map(c => {
      const ts = Date.parse(c.t); const p = parts(ts, tz); const app = c.app ? byName[c.app] : null;
      const pn = app ? (app.products.find(n => ((prods.find(x => x.name === n) || {}).apis || []).includes(c.api)) || app.products[0]) : '';
      const px = IS.proxy(c.api); const prov = c.prov || (px && px.target.kind === 'provider' ? px.target.provider : '');
      return Object.assign({}, c, { ts, day: `${p.year}-${p.month}-${p.day}`, month: `${p.year}-${p.month}`, hour: +p.hour, half: +p.hour * 2 + (+p.minute >= 30 ? 1 : 0),
        appN: c.app || UNID.app, prodN: pn ? ptitle(pn) : UNID.prod, devN: app ? app.dev : UNID.dev, provN: prov, ui: uaInfo(c.ua), err4: c.st >= 400,
        lat: Math.max(1, Math.round((c.ms - (c.tms || 0)) * 0.6)) });
    });
  }
  const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
  const shortUrl = u => { if (!u) return '(target not reached)'; const p = String(u).replace(/^https?:\/\/[^/]+/, '').split('/').filter(Boolean); return (p.length > 2 ? '…/' : '/') + p.slice(-2).join('/'); };
  const groupBy = (rows, f) => { const m = new Map(); rows.forEach(r => { const k = f(r); if (k === undefined || k === null || k === '') return; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
  const top = (rows, f, n = 5, meas = rs => rs.length) => [...groupBy(rows, f).entries()].map(([k, rs]) => ({ label: k, value: meas(rs), rows: rs })).sort((a, b) => b.value - a.value).slice(0, n);
  // daily (or other bucket) series for the top N groups of f; other groups fold into "Others" (SAP shows up to 25 values, then Others)
  function seriesOf(rows, keys, bucketOf, f, meas, n = 4) {
    const groups = f ? top(rows, f, 99, meas || (rs => rs.length)) : [{ label: 'Calls', rows }];
    const shown = groups.slice(0, n); const rest = groups.slice(n).flatMap(g => g.rows);
    const ser = shown.map(g => ({ name: g.label, values: keys.map(k => { const rs = g.rows.filter(r => bucketOf(r) === k); return meas ? Math.round(meas(rs)) : rs.length; }) }));
    if (rest.length) ser.push({ name: 'Others', other: true, values: keys.map(k => { const rs = rest.filter(r => bucketOf(r) === k); return meas ? Math.round(meas(rs)) : rs.length; }) });
    return ser;
  }

  /* ---------- chart cards with an action bar: chart type, enlarge, and the Chart/Table switch of charts.js ---------- */
  const CTYPES = { time: ['Column', 'Line'], cat: ['Bar', 'Column'] };
  function chart(key, title, o) {
    const u = UI(); const kind = o.kind || 'time'; const type = u.ct[key] || CTYPES[kind][0]; const big = !!u.big[key];
    const typeSel = `<ui5-select class="an-ctype" data-key="${esc(key)}" accessible-name="Chart type">${CTYPES[kind].map(t => `<ui5-option value="${t}" ${t === type ? 'selected' : ''}>${t} Chart</ui5-option>`).join('')}</ui5-select>`;
    const tools = `${o.noType ? '' : typeSel}<ui5-button design="Transparent" icon="${big ? 'exitfullscreen' : 'full-screen'}" tooltip="${big ? 'Default size' : 'Enlarge'}" data-cb="${cb(() => { u.big[key] = !big; render(); })}"></ui5-button>`;
    let body;
    if (o.empty) body = `<div class="nodata small an-nodata">${o.empty}</div>`;
    else if (kind === 'cat') {
      const items = o.items || []; if (!items.length) body = '<div class="nodata small an-nodata">No data for the selected period</div>';
      else if (type === 'Column') body = columnChart({ labels: items.map(i => String(i.label).length > 18 ? String(i.label).slice(0, 17) + '…' : String(i.label)), series: [{ name: o.measure || 'Calls', values: items.map(i => i.value) }], unit: o.unit, width: big || o.wide ? 1100 : 560, height: 220, key, title, xName: o.xName || 'Value' });
      else body = barList(items.map(i => ({ label: String(i.label), value: Math.round(i.value) })), {}) + (o.unit ? `<div class="muted small an-unit">Values in ${esc(o.unit)}</div>` : '');
    } else {
      const ser = o.series || []; const any = ser.some(s => s.values.some(v => v > 0));
      if (!any) body = '<div class="nodata small an-nodata">No data for the selected period</div>';
      else body = (type === 'Line' ? lineChart : columnChart)({ labels: o.labels, series: ser.map(s => Object.assign({}, s, s.other ? { color: CHART_OTHER } : {})), stacked: !!o.stacked, unit: o.unit, width: big || o.wide ? 1100 : 560, height: big || o.wide ? 260 : 230, key, title, xName: o.xName || 'Day' });
    }
    return `<div class="is-card an-card ${big || o.wide ? 'wide' : ''}" data-chart="${esc(title)}"><div class="an-ch"><h4>${esc(title)}</h4><span class="grow"></span>${tools}</div>${o.desc ? `<p class="muted small an-desc">${o.desc}</p>` : ''}${body}</div>`;
  }

  /* ---------- KPI tiles (Overview) ---------- */
  function kpi(label, cur, prev, unit, goodUp, id) {
    const d = prev ? (cur - prev) / prev * 100 : cur ? 100 : 0; const up = d > 0.05; const down = d < -0.05; const healthy = d === 0 || (goodUp ? up : down) || (!up && !down);
    const fmt = v => unit ? `${fmtNum(Math.round(v))} ${unit}` : fmtNum(Math.round(v));
    return `<div class="an-kpi" id="${id}" data-tip="<b>${esc(label)}</b><br>Current week: ${fmt(cur)}<br>Last week: ${fmt(prev)}<br>Difference: ${d > 0 ? '+' : ''}${fmtNum(d, 1)}%"><span class="an-kl">${esc(label)}</span><span class="an-kv">${fmtCompact(Math.round(cur))}${unit ? `<small> ${unit}</small>` : ''}</span>
      <span class="an-kd ${healthy ? 'good' : 'bad'}">${I(up ? 'arrow-top' : down ? 'arrow-bottom' : 'less')}${d > 0 ? '+' : ''}${fmtNum(d, 1)}% <span class="muted">vs. last week</span></span></div>`;
  }

  /* ---------- filters and the date-range selector (Health, Usage, custom views) ---------- */
  const FILTERS = [['api', 'APIs', r => r.api], ['prod', 'Products', r => r.prodN], ['app', 'Subscriptions for Applications', r => r.appN], ['dev', 'Developers', r => r.devN]];
  const applyF = rows => { const f = UI().f; return rows.filter(r => FILTERS.every(([k, , g]) => !f[k].length || f[k].includes(g(r)))); };
  function filterDlg(all) {
    const f = UI().f; const opts = k => [...new Set(all.map(FILTERS.find(x => x[0] === k)[2]))].sort();
    form({ title: 'Filters', size: 'md', intro: 'Show the reports only for the values you select. Leave a group empty to include all values.', values: { api: f.api.slice(), prod: f.prod.slice(), app: f.app.slice(), dev: f.dev.slice() },
      fields: FILTERS.map(([k, l]) => ({ name: k, label: l, type: 'checks', options: opts(k).map(v => ({ v, l: v })) })), submit: 'Apply',
      onSubmit: v => { FILTERS.forEach(([k]) => { f[k] = v[k] || []; }); render(); } });
  }
  const chips = () => { const f = UI().f; const all = FILTERS.flatMap(([k, l]) => f[k].map(v => [k, l, v])); if (!all.length) return '';
    return `<div class="an-active"><span class="muted small">Active Filters:</span>${all.map(([k, l, v]) => `<span class="an-chip" title="${esc(l)}">${esc(v)}<ui5-icon name="decline" data-cb="${cb(() => { f[k] = f[k].filter(x => x !== v); render(); })}"></ui5-icon></span>`).join('')}<a class="is-lnk small" id="anClearF" data-cb="${cb(() => { FILTERS.forEach(([k]) => { f[k] = []; }); render(); })}">Clear All</a></div>`; };
  // dual-handle slider over the retained days: value [back, upto] in days before today
  function rangeSel(key, span, def) {
    const u = UI(); const r = u[key] || (u[key] = def.slice()); const hide = u.hideRange; const tz = u.tz; const now = Date.now();
    const lab = `${dLabel(dayOf(now - r[0] * DAY, tz))} ${dayOf(now - r[0] * DAY, tz).slice(0, 4)} – ${dLabel(dayOf(now - r[1] * DAY, tz))} ${dayOf(now - r[1] * DAY, tz).slice(0, 4)}`;
    const left = (span - r[0]) / span * 100; const right = (span - r[1]) / span * 100;
    return `<div class="an-range ${hide ? 'hidden' : ''}" id="anRange"><div class="an-rbar"><span class="an-rlab" id="anRangeLab">${esc(lab)} · ${r[0] - r[1] + 1} days</span><span class="grow"></span>
      <ui5-button design="Transparent" icon="${hide ? 'show' : 'hide'}" tooltip="${hide ? 'Show date-range selector' : 'Hide date-range selector'}" id="anRangeHide" data-cb="${cb(() => { u.hideRange = !hide; render(); })}"></ui5-button>
      <ui5-button design="Transparent" icon="refresh" tooltip="Refresh" id="anRefresh" data-cb="${cb(() => { render(); toast('Reports refreshed with the latest calls'); })}"></ui5-button></div>
      ${hide ? '' : `<div class="an-slider" data-key="${key}" data-span="${span}"><div class="an-strack"></div><div class="an-sfill" style="left:${left}%;right:${100 - right}%"></div>
        <input type="range" class="an-sa" min="0" max="${span}" value="${span - r[0]}" aria-label="Start date"><input type="range" class="an-sb" min="0" max="${span}" value="${span - r[1]}" aria-label="End date"></div>
        <div class="an-sticks muted small"><span>${dLabel(dayOf(now - span * DAY, tz))}</span><span>Today</span></div>`}</div>`;
  }
  const wireSlider = () => { $$('.an-slider').forEach(s => { const a = $('.an-sa', s); const b = $('.an-sb', s); const span = +s.dataset.span; const key = s.dataset.key;
    const upd = () => { let x = +a.value; let y = +b.value; if (x > y) [x, y] = [y, x]; UI()[key] = [span - x, span - y]; render(); };
    a.addEventListener('change', upd); b.addEventListener('change', upd); }); };
  const spanDays = () => { const c = A().calls || []; const first = c.length ? Date.parse(c[0].t) : Date.now(); return Math.min(RETAIN, Math.max(30, Math.ceil((Date.now() - first) / DAY) + 1)); };

  /* ---------- report pages ---------- */
  function overview(all, tz) {
    const u = UI(); const keys = dayKeys(6, 0, tz); const prevKeys = dayKeys(13, 7, tz);
    const wk = all.filter(r => keys.includes(r.day)); const pw = all.filter(r => prevKeys.includes(r.day));
    const m = rs => ({ calls: rs.length, rt: avg(rs.map(r => r.ms)), lat: avg(rs.map(r => r.lat)), err: rs.filter(r => r.err4).length, terr: rs.filter(r => r.err === 'target').length, trt: avg(rs.filter(r => r.tms).map(r => r.tms)) });
    const a = m(wk); const b = m(pw);
    const kpis = `<div class="an-kpis chart">${kpi('Total API Calls', a.calls, b.calls, '', true, 'anKpiCalls')}${kpi('API Response Time', a.rt, b.rt, 'ms', false, 'anKpiRt')}${kpi('Request Processing Latency', a.lat, b.lat, 'ms', false, 'anKpiLat')}${kpi('Total API Errors', a.err, b.err, '', false, 'anKpiErr')}${kpi('Target System Errors', a.terr, b.terr, '', false, 'anKpiTerr')}${kpi('Target Response Time', a.trt, b.trt, 'ms', false, 'anKpiTrt')}</div>`;
    const apis = [...new Set(all.map(r => r.api))].sort(); const sel = u.api && apis.includes(u.api) ? u.api : '';
    const cr = wk.filter(r => !sel || r.api === sel);
    const callsChart = chart('ov-calls', 'API Calls', { labels: keys.map(dLabel), stacked: true, series: [{ name: 'Success', color: GOOD, values: keys.map(k => cr.filter(r => r.day === k && !r.err4).length) }, { name: 'Failure', color: BAD, values: keys.map(k => cr.filter(r => r.day === k && r.err4).length) }], wide: true,
      desc: `Number of API calls per day. <ui5-select id="anApiSel" class="an-apisel" accessible-name="API Calls"><ui5-option value="" ${sel ? '' : 'selected'}>All APIs</ui5-option>${apis.map(x => `<ui5-option value="${esc(x)}" ${x === sel ? 'selected' : ''}>${esc(x)}</ui5-option>`).join('')}</ui5-select>` });
    const prov = wk.filter(r => r.provN);
    const day = r => r.day;
    return kpis + `<div class="an-grid">${callsChart}
      ${chart('ov-topapis-w', 'Top APIs of the Week', { kind: 'cat', items: top(wk, r => r.api), desc: 'The 5 APIs with the most calls in the last 7 days.' })}
      ${chart('ov-topprods-w', 'Top Products of the Week', { kind: 'cat', items: top(wk, r => r.prodN), desc: 'Calls by product. Calls whose API key was not verified count as Unidentified Product.' })}
      ${chart('ov-topsubs-w', 'Top Subscriptions for Applications of the Week', { kind: 'cat', items: top(wk, r => r.appN) })}
      ${chart('ov-topprov-w', 'Top API Providers of the Week', { kind: 'cat', items: top(prov, r => r.provN), empty: prov.length ? '' : 'No calls to APIs with an API provider as target in the last 7 days.' })}
      ${chart('ov-topdev-w', 'Top Developers of the Week', { kind: 'cat', items: top(wk, r => r.devN) })}
      ${chart('ov-topapis', 'Top APIs', { labels: keys.map(dLabel), series: seriesOf(wk, keys, day, r => r.api), desc: 'Daily calls per API.' })}
      ${chart('ov-topprods', 'Top Products', { labels: keys.map(dLabel), series: seriesOf(wk, keys, day, r => r.prodN) })}
      ${chart('ov-topsubs', 'Top Subscriptions for Applications', { labels: keys.map(dLabel), series: seriesOf(wk, keys, day, r => r.appN) })}
      ${chart('ov-topprov', 'Top API Providers', { labels: keys.map(dLabel), series: seriesOf(prov, keys, day, r => r.provN) })}
      ${chart('ov-topdev', 'Top Developers', { kind: 'cat', items: top(wk, r => r.devN, 5, rs => rs.length / 7), measure: 'Average calls per day', desc: 'Average number of calls per day by developer.' })}
      ${chart('ov-codes', 'Top Response Codes', { kind: 'cat', items: top(wk, r => String(r.st), 8), xName: 'Response code' })}
      ${chart('ov-apierr', 'API Errors', { kind: 'cat', items: top(wk.filter(r => r.err4), r => r.api), measure: 'Errors' })}
      ${chart('ov-apirt', 'API Response Time', { labels: keys.map(dLabel), series: seriesOf(wk, keys, day, r => r.api, rs => avg(rs.map(r => r.ms))), unit: 'ms', desc: 'Average response time per API and day.' })}
      ${chart('ov-deveng', 'Developer Engagement', { kind: 'cat', items: [...groupBy(wk, r => r.devN).entries()].map(([k, rs]) => ({ label: k, value: rs.length / new Set(rs.map(r => r.appN)).size })).sort((x, y) => y.value - x.value).slice(0, 5), measure: 'Calls per application', desc: 'Average number of calls per application, by developer.' })}
      ${chart('ov-beerr', 'Top Backend Errors', { kind: 'cat', items: top(wk.filter(r => r.err === 'target'), r => shortUrl(r.turl)), measure: 'Errors', desc: 'Errors returned by target systems, by target URL.' })}
      ${chart('ov-pxerr', 'Top Proxy Errors', { labels: keys.map(dLabel), series: seriesOf(wk.filter(r => r.err === 'policy'), keys, day, r => r.api), desc: 'Daily calls that failed in a policy of the proxy.' })}
      ${chart('ov-slow', 'Slowest APIs', { kind: 'cat', items: top(wk, r => r.api, 5, rs => avg(rs.map(r => r.ms))), unit: 'ms', measure: 'Average response time' })}</div>`;
  }
  function health(all, tz) {
    const u = UI(); const span = spanDays(); const r = u.hr || (u.hr = [6, 0]); const keysAll = dayKeys(r[0], r[1], tz);
    const rows = applyF(all.filter(x => keysAll.includes(x.day)));
    const g = u.hg; const keys = g === 'Hour' ? [...Array(24).keys()] : g === 'Minutes' ? [...Array(48).keys()] : keysAll;
    const labs = g === 'Hour' ? keys.map(h => `${String(h).padStart(2, '0')}:00`) : g === 'Minutes' ? keys.map(h => `${String(Math.floor(h / 2)).padStart(2, '0')}:${h % 2 ? '30' : '00'}`) : keys.map(dLabel);
    const bOf = g === 'Hour' ? x => x.hour : g === 'Minutes' ? x => x.half : x => x.day; const xName = g === 'Day' ? 'Day' : 'Time of day';
    const tabs = `<div class="an-gran" id="anHGran">${['Day', 'Hour', 'Minutes'].map(t => `<a class="${g === t ? 'on' : ''}" data-g="${t}" data-cb="${cb(() => { u.hg = t; render(); })}">${t}</a>`).join('')}</div>`;
    const cache = rows.filter(x => x.cache);
    const html = `<div class="an-bar">${tabs}<span class="grow"></span>${B('', () => filterDlg(all), 'Transparent', 'icon="filter" tooltip="Filters" id="anFilter"')}</div>${rangeSel('hr', span, [6, 0])}${chips()}
      <div class="an-grid">${chart('h-calls', 'API Calls', { labels: labs, series: [{ name: 'Calls', values: keys.map(k => rows.filter(x => bOf(x) === k).length) }], wide: true, xName })}
      ${chart('h-codes', 'Response Code Count', { kind: 'cat', items: top(rows, x => String(x.st), 10), xName: 'Response code' })}
      ${chart('h-cache', 'Cache Response', { labels: labs, stacked: true, series: [{ name: 'Cache hit', values: keys.map(k => cache.filter(x => bOf(x) === k && x.cache === 'hit').length) }, { name: 'Cache miss', values: keys.map(k => cache.filter(x => bOf(x) === k && x.cache === 'miss').length) }], xName, empty: cache.length ? '' : 'No cache lookups in this period. Calls count here when a proxy has a Response Cache policy.' })}
      ${chart('h-beerr', 'Backend Error Call Count', { kind: 'cat', items: top(rows.filter(x => x.err === 'target'), x => shortUrl(x.turl), 10), measure: 'Errors' })}
      ${chart('h-bert', 'Backend Response Time', { labels: labs, series: [{ name: 'Target response time', values: keys.map(k => Math.round(avg(rows.filter(x => bOf(x) === k && x.tms).map(x => x.tms)))) }], unit: 'ms', xName })}
      ${chart('h-pxerr', 'Proxy Error Call Count', { kind: 'cat', items: top(rows.filter(x => x.err === 'policy'), x => x.api, 10), measure: 'Policy errors' })}
      ${chart('h-pxrt', 'Proxy Response Time', { labels: labs, series: seriesOf(rows, keys, bOf, x => x.api, rs => avg(rs.map(x => x.ms - (x.tms || 0)))), unit: 'ms', xName, desc: 'Average time spent in the policies of each proxy.' })}
      ${chart('h-errcode', 'Error Count per Response Code', { kind: 'cat', items: top(rows.filter(x => x.err4), x => String(x.st), 10), measure: 'Errors', xName: 'Response code' })}
      ${chart('h-cachert', 'Average Response Time', { kind: 'cat', items: cache.length ? [...groupBy(cache, x => x.cache === 'hit' ? 'Cache hit' : 'Cache miss').entries()].map(([k, rs]) => ({ label: k, value: avg(rs.map(x => x.ms)) })) : [], unit: 'ms', measure: 'Average response time', desc: 'Average response time of cache operations.', empty: cache.length ? '' : 'No cache operations in this period.' })}</div>`;
    return html;
  }
  function usage(all, tz) {
    const u = UI(); const span = spanDays(); const now = new Date(); const back0 = Math.round((Date.now() - Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)) / DAY);
    const r = u.ur || (u.ur = [Math.min(span, back0), 0]); const keysAll = dayKeys(r[0], r[1], tz); const rows = applyF(all.filter(x => keysAll.includes(x.day)));
    const g = u.ug; const keys = g === 'Month' ? [...new Set(keysAll.map(k => k.slice(0, 7)))] : g === 'Week' ? [...new Set(keysAll.map(weekKey))] : keysAll;
    const labs = g === 'Month' ? keys.map(mLabel) : g === 'Week' ? keys.map(k => 'Week of ' + dLabel(k)) : keys.map(dLabel); const bOf = g === 'Month' ? x => x.month : g === 'Week' ? x => weekKey(x.day) : x => x.day;
    const tabs = `<div class="an-gran" id="anUGran">${['Month', 'Week', 'Day'].map(t => `<a class="${g === t ? 'on' : ''}" data-g="${t}" data-cb="${cb(() => { u.ug = t; render(); })}">${t}</a>`).join('')}</div>`;
    const apps = IS.apKeyApps ? IS.apKeyApps() : []; const firstOf = {}; all.forEach(x => { if (x.devN !== UNID.dev && (!firstOf[x.devN] || x.ts < firstOf[x.devN])) firstOf[x.devN] = x.ts; });
    const from = Date.now() - r[0] * DAY; const newDevs = Object.entries(firstOf).filter(([, t]) => t >= from).sort((x, y) => y[1] - x[1]);
    const subs = apps.map(a => { const s = a.sub && IS.st().dh ? IS.st().dh.subs.find(z => z.id === a.sub) : (A().apps || []).find(z => (z.title || z.name) === a.name); return { name: a.name, prods: a.products.join(', '), at: s && (s.at || s.created), dev: a.dev, calls: rows.filter(x => x.appN === a.name).length }; }).filter(s => s.calls || (s.at && Date.parse(s.at) >= from));
    const tbl = (head, list, row, empty) => list.length ? `<table class="is-tbl an-tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${list.map(row).join('')}</table>` : `<div class="nodata small an-nodata">${empty}</div>`;
    const card = (title, body, desc) => `<div class="is-card an-card" data-chart="${esc(title)}"><div class="an-ch"><h4>${esc(title)}</h4></div>${desc ? `<p class="muted small an-desc">${desc}</p>` : ''}${body}</div>`;
    const byCnt = f => ({ labels: labs, series: seriesOf(rows, keys, bOf, f), xName: g });
    return `<div class="an-bar">${tabs}<span class="grow"></span>${B('', () => filterDlg(all), 'Transparent', 'icon="filter" tooltip="Filters" id="anFilter"')}</div>${rangeSel('ur', span, [Math.min(span, back0), 0])}${chips()}
      <div class="an-grid">${chart('u-calls', 'API Calls', { labels: labs, series: [{ name: 'Calls', values: keys.map(k => rows.filter(x => bOf(x) === k).length) }], wide: true, xName: g })}
      ${chart('u-deveng', 'Developer Engagement Status', { kind: 'cat', items: top(rows, x => x.devN, 10), desc: 'Calls by developer.' })}
      ${card('New Developers', tbl(['Developer', 'First Call'], newDevs, ([d, t]) => `<tr><td>${esc(d)}</td><td>${fmtDate(new Date(t).toISOString())}</td></tr>`, 'No new developers with API calls in this period. Developers appear once an application key of theirs is verified.'), 'Developers who started calling APIs in the selected period.')}
      ${card('New Subscriptions for Applications', tbl(['Application', 'Product', 'Developer', 'Calls'], subs, s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.prods)}</td><td>${esc(s.dev)}</td><td>${fmtNum(s.calls)}</td></tr>`, 'No subscriptions for applications with calls in this period.'))}
      ${chart('u-browser', 'Top Browsers', { kind: 'cat', items: top(rows, x => x.ui.browser, 8) })}
      ${chart('u-agent', 'Top User Agents', { kind: 'cat', items: top(rows, x => x.ui.agent, 8) })}
      ${chart('u-os', 'Top Operating Systems', { kind: 'cat', items: top(rows, x => x.ui.os, 8) })}
      ${chart('u-device', 'Top Device Types', { kind: 'cat', items: top(rows, x => x.ui.device, 8) })}
      ${chart('u-browser-c', 'Browser Call Count', byCnt(x => x.ui.browser))}
      ${chart('u-agent-c', 'User Agent Call Count', byCnt(x => x.ui.agent))}
      ${chart('u-os-c', 'Operating Systems Call Count', byCnt(x => x.ui.os))}
      ${chart('u-device-c', 'Device Types Call Count', byCnt(x => x.ui.device))}
      ${chart('u-verb', 'Request Verb Call Count', { kind: 'cat', items: top(rows, x => x.verb, 6), xName: 'Verb' })}</div>`;
  }

  /* ---------- custom views ---------- */
  const DIMS = { api: ['API Proxy', r => r.api], app: ['Application', r => r.appN], dev: ['Developer', r => r.devN], prod: ['Product', r => r.prodN], prov: ['API Provider', r => r.provN || '(no API provider)'], code: ['Response Code', r => String(r.st)], verb: ['Request Verb', r => r.verb], path: ['Request Path', r => r.path], turl: ['Target URL', r => r.turl || '(target not called)'], device: ['Device Type', r => r.ui.device], os: ['Operating System', r => r.ui.os], browser: ['Browser', r => r.ui.browser], agent: ['User Agent', r => r.ui.agent], fault: ['Fault Name', r => r.errName || '(none)'] };
  const MEAS = { calls: ['Calls', rs => rs.length, ''], errors: ['Errors', rs => rs.filter(r => r.err4).length, ''], rt: ['Average Response Time', rs => avg(rs.map(r => r.ms)), 'ms'], trt: ['Average Target Response Time', rs => avg(rs.filter(r => r.tms).map(r => r.tms)), 'ms'], lat: ['Request Processing Latency', rs => avg(rs.map(r => r.lat)), 'ms'], hits: ['Cache Hits', rs => rs.filter(r => r.cache === 'hit').length, ''] };
  const customDims = all => { const ks = new Set(); all.forEach(r => Object.keys(r.dims || {}).forEach(k => ks.add(k))); return [...ks].sort(); };
  const dimOf = k => k.startsWith('x:') ? [`${k.slice(2)} (custom dimension)`, r => (r.dims || {})[k.slice(2)] ?? 'unknown'] : DIMS[k];
  function chartDlg(view, all, ch) {
    const cdims = customDims(all); const dimOpts = Object.entries(DIMS).map(([k, v]) => ({ v: k, l: v[0] })).concat(cdims.map(k => ({ v: 'x:' + k, l: `${k} (custom dimension from a Statistics Collector policy)` })));
    form({ title: ch ? 'Edit Chart' : 'Create Chart', size: 'md', values: ch ? { title: ch.title, desc: ch.desc, dims: ch.dims.slice(), meas: ch.meas.slice(), type: ch.type } : { dims: ['api'], meas: ['calls'], type: 'Bar' },
      fields: [{ name: 'title', label: 'Title', req: true, placeholder: 'Number of calls per device' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'dims', label: 'Dimensions', type: 'checks', options: dimOpts, hint: 'The first dimension groups the chart. With more than one, select a bar or a table row to drill down to the next dimension.' },
        { name: 'meas', label: 'Measures', type: 'checks', options: Object.entries(MEAS).map(([k, v]) => ({ v: k, l: v[0] })) },
        { name: 'type', label: 'Chart Type', type: 'select', placeholder: false, options: ['Bar', 'Column', 'Line', 'Table'].map(t => ({ v: t, l: t === 'Line' ? 'Line (over time)' : t })) }],
      submit: ch ? 'Save' : 'OK', onSubmit: v => { if (!(v.dims || []).length) return 'Choose at least one dimension.'; if (!(v.meas || []).length) return 'Choose at least one measure.';
        if (ch) Object.assign(ch, { title: v.title, desc: v.desc, dims: v.dims, meas: v.meas, type: v.type }); else view.charts.push({ id: uid('ch'), title: v.title, desc: v.desc, dims: v.dims, meas: v.meas, type: v.type, filter: {} });
        if (window.PR) PR.emit('ap-analytics', { act: ch ? 'chart-edit' : 'chart', view: view.name, title: v.title, dims: v.dims, meas: v.meas, type: v.type }); commit(ch ? 'Chart saved' : 'Chart created'); } });
  }
  function chartFilterDlg(ch, all) {
    const fields = ch.dims.map(k => { const [l, g] = dimOf(k) || [k, () => '']; return { name: k, label: l, type: 'checks', options: [...new Set(all.map(g))].sort().map(v => ({ v, l: v })) }; });
    form({ title: `Filter: ${ch.title}`, size: 'md', intro: 'Choose the values of each dimension to include. Leave a dimension empty to include all values.', values: Object.assign({}, ch.filter || {}), fields, submit: 'OK', onSubmit: v => { ch.filter = {}; ch.dims.forEach(k => { if ((v[k] || []).length) ch.filter[k] = v[k]; }); commit('Filter applied'); } });
  }
  function customChart(view, ch, rows, keys) {
    const u = UI(); const dr = u.drill[ch.id] || []; const fl = ch.filter || {};
    let rs = rows.filter(r => Object.entries(fl).every(([k, vals]) => { const d = dimOf(k); return !d || !vals.length || vals.includes(d[1](r)); }));
    dr.forEach((v, i) => { const d = dimOf(ch.dims[i]); if (d) rs = rs.filter(r => d[1](r) === v); });
    const level = Math.min(dr.length, ch.dims.length - 1); const [dl, dg] = dimOf(ch.dims[level]) || ['?', () => '']; const mk = u.ct['m:' + ch.id] && ch.meas.includes(u.ct['m:' + ch.id]) ? u.ct['m:' + ch.id] : ch.meas[0]; const [ml, mf, mu] = MEAS[mk];
    const groups = [...groupBy(rs, dg).entries()].map(([k, g]) => ({ label: k, rows: g, value: mf(g) })).sort((a, b) => b.value - a.value);
    const shown = groups.slice(0, 25); const rest = groups.slice(25); if (rest.length) shown.push({ label: 'Others', rows: rest.flatMap(g => g.rows), value: mf(rest.flatMap(g => g.rows)) });
    const canDrill = level < ch.dims.length - 1; const drillTo = lab => () => { if (!canDrill || lab === 'Others') return; u.drill[ch.id] = dr.concat(lab); render(); };
    const crumbs = dr.length ? `<div class="an-crumbs small"><a class="is-lnk" data-cb="${cb(() => { u.drill[ch.id] = []; render(); })}">All ${esc((dimOf(ch.dims[0]) || ['?'])[0])}</a>${dr.map((v, i) => ` › <a class="is-lnk" data-cb="${cb(() => { u.drill[ch.id] = dr.slice(0, i + 1); render(); })}">${esc(v)}</a>`).join('')}</div>` : '';
    const fmtV = v => mu ? `${fmtNum(Math.round(v))} ${mu}` : fmtNum(Math.round(v));
    let body;
    if (!shown.length) body = '<div class="nodata small an-nodata">No data for the selected period</div>';
    else if (ch.type === 'Line') body = lineChart({ labels: keys.map(dLabel), series: seriesOf(rs, keys, r => r.day, dg, mf, 4).map(s => Object.assign({}, s, s.other ? { color: CHART_OTHER } : {})), unit: mu, width: 1100, height: 240, key: 'cv-' + ch.id, title: ch.title, xName: 'Day' });
    else if (ch.type === 'Column') body = columnChart({ labels: shown.map(g => String(g.label).slice(0, 18)), series: [{ name: ml, values: shown.map(g => Math.round(g.value)) }], unit: mu, width: 1100, height: 240, key: 'cv-' + ch.id, title: ch.title, xName: dl });
    else if (ch.type === 'Bar') { const max = Math.max(...shown.map(g => g.value), 1); body = `<div class="chart barlist">${shown.map(g => `<div class="bl-row ${canDrill && g.label !== 'Others' ? 'an-drill' : ''}" data-v="${esc(g.label)}" data-tip="<b>${esc(g.label)}</b><br>${esc(ml)}: ${fmtV(g.value)}" data-cb="${cb(drillTo(g.label))}"><div class="bl-lab" title="${esc(g.label)}">${esc(g.label)}</div><div class="bl-track"><div class="bl-bar" style="width:${Math.max(1, g.value / max * 100)}%"></div></div><div class="bl-val">${fmtCompact(Math.round(g.value))}${mu ? ' ' + mu : ''}</div></div>`).join('')}</div>`; }
    else body = '';
    const table = `<table class="is-tbl an-tbl" data-cv="${ch.id}"><tr><th>${esc(dl)}</th>${ch.meas.map(k => `<th>${esc(MEAS[k][0])}</th>`).join('')}</tr>${shown.map(g => `<tr class="${canDrill && g.label !== 'Others' ? 'is-row' : ''}" data-cb="${cb(drillTo(g.label))}"><td>${esc(g.label)}</td>${ch.meas.map(k => `<td>${(v => MEAS[k][2] ? `${fmtNum(Math.round(v))} ${MEAS[k][2]}` : fmtNum(Math.round(v)))(MEAS[k][1](g.rows))}</td>`).join('')}</tr>`).join('')}</table>`;
    const msel = ch.meas.length > 1 ? `<ui5-select class="an-msel" data-ch="${ch.id}" accessible-name="Selected Measures">${ch.meas.map(k => `<ui5-option value="${k}" ${k === mk ? 'selected' : ''}>${esc(MEAS[k][0])}</ui5-option>`).join('')}</ui5-select>` : '';
    const nf = Object.values(fl).reduce((s, v) => s + v.length, 0);
    return `<div class="is-card an-card wide" data-chart="${esc(ch.title)}"><div class="an-ch"><h4>${esc(ch.title)}</h4><span class="grow"></span>${msel}
      <ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => chartFilterDlg(ch, rows))}">${nf ? nf : ''}</ui5-button><ui5-button design="Transparent" icon="edit" tooltip="Edit chart" data-cb="${cb(() => chartDlg(view, rows, ch))}"></ui5-button>
      <ui5-button design="Transparent" icon="delete" tooltip="Delete chart" data-cb="${cb(() => confirmDlg('Delete Chart', `Delete the chart ${esc(ch.title)}?`, () => { view.charts = view.charts.filter(x => x !== ch); commit('Chart deleted'); }, 'Delete'))}"></ui5-button></div>
      ${ch.desc ? `<p class="muted small an-desc">${esc(ch.desc)}</p>` : ''}<p class="small an-dm"><b>${esc(ch.dims.map(k => (dimOf(k) || [k])[0]).join(' › '))}</b> by <b>${esc(ch.meas.map(k => MEAS[k][0]).join(', '))}</b></p>${crumbs}${body}${table}</div>`;
  }
  function customPage(view, all, tz) {
    const span = spanDays(); const key = 'cr:' + view.id; const r = UI()[key] || (UI()[key] = [29, 0]); const keys = dayKeys(r[0], r[1], tz); const rows = all.filter(x => keys.includes(x.day));
    return `<div class="an-bar"><span class="muted small">${view.charts.length} of 30 charts</span><span class="grow"></span>${B('Create', () => chartDlg(view, all), 'Transparent', 'icon="add" id="anChartCreate"')}</div>${rangeSel(key, span, [29, 0])}
      <div class="an-grid">${view.charts.map(ch => customChart(view, ch, rows, keys)).join('') || `<div class="is-card an-card wide"><div class="nodata">This custom view has no charts yet. Choose <b>Create</b> to add one.</div></div>`}</div>`;
  }
  function addView() {
    if ((A().views || []).length >= 30) { infoDlg('Custom View', '<p>You can create up to 30 custom views.</p>'); return; }
    form({ title: 'Create Custom View', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: v => (A().views || []).some(x => x.name === v) ? 'A custom view with this name exists.' : '' }], submit: 'OK',
      onSubmit: v => { A().views = A().views || []; const cv = { id: uid('cv'), name: v.name, charts: [], created: now(), by: IS.me() }; A().views.push(cv); UI().page = cv.id; if (window.PR) PR.emit('ap-analytics', { act: 'view', name: v.name }); commit('Custom view created'); } });
  }
  function renameView(cv) {
    form({ title: 'Rename Custom View', size: 'sm', values: { name: cv.name }, fields: [{ name: 'name', label: 'Name', req: true, validate: v => (A().views || []).some(x => x !== cv && x.name === v) ? 'A custom view with this name exists.' : '' }], submit: 'Save',
      onSubmit: v => { cv.name = v.name; commit('Custom view renamed'); } });
  }
  const viewMenu = (el, cv) => showMenu(el, [{ label: 'Rename', icon: 'edit', fn: () => renameView(cv) }, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Custom View', `Delete the custom view ${esc(cv.name)} and its ${cv.charts.length} charts?`, () => { A().views = A().views.filter(x => x !== cv); UI().page = 'overview'; commit('Custom view deleted'); }, 'Delete') }]);

  // the selects that switch the chart type
  const wireCharts = () => $$('.an-ctype').forEach(s => s.addEventListener('change', () => { UI().ct[s.dataset.key] = s.selectedOption.value; render(); }));
  // also used by My Workspace in the Developer Hub (is-apeng.js) and by the analysis of the MCP servers (is-mcpan.js)
  IS.an = { DAY, UI, TZS, dayOf, dayKeys, weekKey, dLabel, mLabel, rowsOf, avg, groupBy, top, seriesOf, chart, kpi, wireCharts };

  IS.pages['monitor/apis'] = () => {
    if (!IS.active('apim')) return IS.noApim();
    const u = UI(); const tz = u.tz; const all = rowsOf(tz); const views = A().views || [];
    if (!['overview', 'health', 'usage'].includes(u.page) && !views.some(v => v.id === u.page)) u.page = 'overview';
    const cv = views.find(v => v.id === u.page);
    const tabs = [['overview', 'Overview'], ['health', 'Health'], ['usage', 'Usage'], ...views.map(v => [v.id, v.name])];
    const bar = `<div class="an-pages" id="anPages">${tabs.map(([k, l]) => `<a class="${u.page === k ? 'on' : ''}" data-page="${esc(k)}" data-cb="${cb(() => { u.page = k; render(); })}">${esc(l)}${cv && cv.id === k ? `<ui5-icon name="edit" class="an-ren" id="anViewMenu" title="Rename or delete" data-cb="${cb(el => viewMenu(el, cv))}"></ui5-icon>` : ''}</a>`).join('')}
      <ui5-button design="Transparent" icon="add" id="anAdd" data-cb="${cb(el => showMenu(el, [{ label: 'Custom View', icon: 'add-document', fn: addView }]))}">Add</ui5-button><span class="grow"></span>
      <ui5-label for="anTz" show-colon>Time Zone</ui5-label><ui5-select id="anTz" class="an-tz">${TZS().map(z => `<ui5-option value="${esc(z)}" ${z === tz ? 'selected' : ''}>${esc(z)}</ui5-option>`).join('')}</ui5-select></div>`;
    const body = u.page === 'health' ? health(all, tz) : u.page === 'usage' ? usage(all, tz) : cv ? customPage(cv, all, tz) : overview(all, tz);
    const sub = u.page === 'overview' ? 'Last 7 days compared with the 7 days before' : u.page === 'health' ? 'Performance and errors of your APIs' : u.page === 'usage' ? 'Who calls your APIs, and how' : 'Custom view';
    return { title: 'API Analytics', html: `<div class="is-page an">${IS.objHead([], 'API Analytics', 'line-chart', '', sub)}<div class="an-wrap">${bar}
      ${learn('Analytics counts every call that reaches a deployed API proxy: from the Test console, BAS, notebooks or any HTTP client. Calls whose API key is not verified show as <b>Unidentified</b> application, product and developer. Data is kept for 6 months.', 'docs')}${body}</div></div>`,
      after: () => {
        const tzs = $('#anTz'); if (tzs) tzs.addEventListener('change', () => { u.tz = tzs.selectedOption.value; render(); });
        const as = $('#anApiSel'); if (as) as.addEventListener('change', () => { u.api = as.selectedOption.value; render(); });
        wireCharts();
        $$('.an-msel').forEach(s => s.addEventListener('change', () => { u.ct['m:' + s.dataset.ch] = s.selectedOption.value; render(); }));
        wireSlider();
        if (window.PR) PR.emit('ap-analytics', { act: 'open', page: u.page, tz });
      } };
  };
})();
