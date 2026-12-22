/* Integration Suite › Analyze: the analytics dashboard (SAP Help "Analytics Dashboard", "Find Your Way around Advanced API
   Analytics Dashboard" and its pictures, "Applying Chart Filters", "Custom Views and Charts", "Create and Work with Custom
   Reports"). This file holds the dashboard: runtime, artifact type and time zone, the report pages with the date-range selector,
   the filters, the action bar of each chart and the custom views, and the reports of classic API Management.
   js/is-mcpan.js adds the reports of the Integration Cell (artifact types API and MCP Server).
   Every number comes from the calls a runtime recorded: IS.apim().calls for API proxies (the seeded traffic of the Northwind proxy
   plus each call sent through a deployed proxy), S.is.mcpLog for the Integration Cell. */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.apim) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a); const A = () => IS.apim();
  const CELL = 'Integration Cell'; const CLASSIC = 'Classic API Management';
  const DAY = 864e5; const RETAIN = 180; // the dashboard keeps 6 months of data
  const GOOD = '#256f3a'; const BAD = '#aa0808';
  const UNID = { app: 'Unidentified Application', prod: 'Unidentified Product', dev: 'Unidentified Developer' };
  const emit = (act, o) => { if (window.PR) PR.emit('ap-analytics', Object.assign({ act }, o)); };
  // rt runtime, type artifact type, pick servers or APIs of the first chart, gran tab, range and span of the date-range selector,
  // f filters, ct chart types, leg legends, zoom, big full-screen chart, bar and flt visible parts, drill position in custom charts
  const UI = () => IS.ui.an || (IS.ui.an = { rt: '', type: 'api', page: 'overview', tz: 'UTC', pick: {}, gran: {}, range: {}, span: {}, f: {}, ct: {}, leg: {}, zoom: {}, big: '', bar: true, flt: false, drill: {} });
  const SETS = {}; // the reports by artifact type: proxy (classic API Management), api and mcp (Integration Cell)
  const RTS = () => [...(IS.mcp && IS.active('ci') && IS.mcp.icStatus() === 'Active' ? [CELL] : []), ...(IS.active('apim') ? [CLASSIC] : [])];
  const setId = () => { const u = UI(); return u.rt === CLASSIC ? 'proxy' : u.type; };
  const mayEdit = () => IS.canDesign() || IS.hasRc(['APIPortal.Administrator']);

  /* ---------- time zones, time stamps and touch points ---------- */
  const TZS = () => { let loc = 'UTC'; try { loc = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* old browser */ } return [...new Set(['UTC', loc, 'Asia/Kolkata', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo'])]; };
  const FMT = {}; const parts = (ms, tz) => { const f = FMT[tz] || (FMT[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })); const o = {}; f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; }); return o; };
  const dayOf = (ms, tz) => { const p = parts(ms, tz); return `${p.year}-${p.month}-${p.day}`; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dLabel = k => `${MON[+k.slice(5, 7) - 1]} ${+k.slice(8, 10)}`; const mLabel = k => `${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`; const fullD = k => `${dLabel(k)}, ${k.slice(0, 4)}`;
  // the day keys from `back` to `upto` days before today (0 = today) in the selected time zone
  const dayKeys = (back, upto, tz) => { const out = []; const t = Date.now(); for (let i = back; i >= upto; i--) { const k = dayOf(t - i * DAY, tz); if (!out.includes(k)) out.push(k); } return out; };
  const addDays = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const weekKey = k => addDays(k, -new Date(k + 'T00:00:00Z').getUTCDay()); // weeks start on Sunday
  const lastDay = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10);
  const monthsBack = (n, tz) => { let [y, m] = dayOf(Date.now(), tz).split('-').map(Number); const out = []; for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } } return out; };
  // the time of a call in the selected zone, once for each kind of touch point
  const stamp = (ts, tz) => { const p = parts(ts, tz); const day = `${p.year}-${p.month}-${p.day}`; return { ts, day, month: day.slice(0, 7), week: weekKey(day), hour: `${day} ${p.hour}:00`, half: `${day} ${p.hour}:${+p.minute >= 30 ? '30' : '00'}` }; };
  const GRAN = { Month: ['month', mLabel], Week: ['week', dLabel], Day: ['day', dLabel], Hour: ['hour', k => k.slice(11)], Minutes: ['half', k => k.slice(11)] };
  const TABS = { overview: ['Day'], health: ['Day', 'Hour', 'Minutes'], usage: ['Month', 'Week', 'Day'] }; const VIEW_TABS = ['Month', 'Week', 'Day', 'Hour', 'Minutes'];
  // the touch points of a report page and the part of them that is selected in the date-range selector
  function frame(page, tz) {
    const u = UI(); const view = !TABS[page]; const tabs = view ? VIEW_TABS : TABS[page]; const g = tabs.includes(u.gran[page]) ? u.gran[page] : view ? 'Day' : tabs[0]; const today = dayOf(Date.now(), tz); let all;
    if (g === 'Hour' || g === 'Minutes') { const n = g === 'Hour' ? 24 : 48; all = [...new Set([...Array(n).keys()].map(i => stamp(Date.now() - (n - 1 - i) * (DAY / n), tz)[GRAN[g][0]]))]; }
    else if (page === 'overview' || page === 'health') all = dayKeys(6, 0, tz);
    else { const ms = monthsBack(view ? 6 : 3, tz); if (g === 'Month') all = ms; else { const [a, b] = g === 'Day' ? u.span[page] || [view ? addDays(today, -29) : ms[0] + '-01', today] : [ms[0] + '-01', today]; all = []; for (let d = a; d <= b && d <= today; d = addDays(d, 1)) all.push(d); if (g === 'Week') all = [...new Set(all.map(weekKey))]; } }
    const r = page === 'overview' ? null : u.range[page + g]; let i = r ? all.indexOf(r[0]) : 0; let j = r ? all.indexOf(r[1]) : all.length - 1; if (i < 0 || j < i) { i = 0; j = all.length - 1; }
    const [f, lab] = GRAN[g]; const keys = all.slice(i, j + 1); const has = new Set(keys);
    return { page, g, tabs, tz, all, i, j, keys, lab, labels: keys.map(lab), of: x => x[f], in: rows => rows.filter(x => has.has(x[f])), xName: g === 'Hour' || g === 'Minutes' ? 'Time' : g };
  }
  // first and last day (or half hour) of the touch points from index i to j
  const period = (fr, i, j) => { const today = dayOf(Date.now(), fr.tz); const a = fr.all[i]; const b = fr.all[j]; const end = fr.g === 'Month' ? lastDay(b) : fr.g === 'Week' ? addDays(b, 6) : b; return [fr.g === 'Month' ? a + '-01' : a, end.length === 10 && end > today ? today : end]; };
  const when = k => (k.length > 10 ? `${fullD(k.slice(0, 10))}, ${k.slice(11)}` : fullD(k)); const periodTxt = (fr, i, j) => period(fr, i, j).map(when).join(' - ');

  /* ---------- groups and measures ---------- */
  const N = rs => rs.reduce((s, r) => s + (r.n || 1), 0); // one entry of the log can stand for several equal calls
  const mean = (rs, f) => { const n = N(rs); return n ? rs.reduce((s, r) => s + f(r), 0) / n : 0; }; // f gives the sum of an entry
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const shortUrl = u => { if (!u) return '(target not reached)'; const p = String(u).replace(/^https?:\/\/[^/]+/, '').split('/').filter(Boolean); return (p.length > 2 ? '…/' : '/') + p.slice(-2).join('/'); };
  const groupBy = (rows, f) => { const m = new Map(); rows.forEach(r => { const k = f(r); if (k === undefined || k === null || k === '') return; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
  const top = (rows, f, n = 5, meas = N) => [...groupBy(rows, f).entries()].map(([k, rs]) => ({ label: k, value: meas(rs), rows: rs })).sort((a, b) => b.value - a.value).slice(0, n);
  // a value keeps its colour in every chart and under every filter
  const SEEN = {}; const hues = (dim, names) => { const l = SEEN[dim] = SEEN[dim] || []; names.forEach(n => { if (!l.includes(n)) l.push(n); }); const used = []; return names.map(n => { let i = l.indexOf(n) % CHART_COLORS.length; while (used.includes(i) && used.length < CHART_COLORS.length) i = (i + 1) % CHART_COLORS.length; used.push(i); return CHART_COLORS[i]; }); };
  // one series for each of the top n groups of f over the buckets; the other groups fold into "Others" (SAP shows up to 25 values, then Others)
  function seriesOf(rows, keys, bucketOf, f, meas, n = 4, dim = '') {
    const m = meas || N; const val = (rs, k) => Math.round(m(rs.filter(r => bucketOf(r) === k))); const groups = f ? top(rows, f, 999, m) : [{ label: 'Calls', rows }]; const shown = groups.slice(0, n); const rest = groups.slice(n).flatMap(g => g.rows); const col = hues(dim, shown.map(g => g.label));
    const ser = shown.map((g, i) => ({ name: g.label, color: col[i], values: keys.map(k => val(g.rows, k)) })); if (rest.length) ser.push({ name: 'Others', other: true, color: CHART_OTHER, values: keys.map(k => val(rest, k)) }); return ser;
  }

  /* ---------- chart cards with SAP's action bar: legend, zoom in, zoom out, full screen, chart type, table ---------- */
  const TYPES = { Column: 'vertical-bar-chart', 'Stacked Column': 'vertical-stacked-chart', Line: 'line-chart', Heatmap: 'heatmap-chart', Bar: 'horizontal-bar-chart', 'Stacked Bar': 'horizontal-stacked-chart', Pie: 'pie-chart', Donut: 'donut-chart' };
  const cutL = l => (String(l).length > 18 ? String(l).slice(0, 17) + '…' : String(l));
  /* kind 'time': labels + series over the touch points; 'cat': items [{ label, value }]; 'cross': labels (values of one dimension) + series
     (values of another one). unit, measure, desc, head (html under the title), empty (text), wide, type (first chart type), pick(label) for a drill-down */
  function chart(key, title, o) {
    const u = UI(); const kind = o.kind || 'time'; const ser = o.series || []; const items = o.items || []; const labels = o.labels || []; const unit = o.unit ? ` ${o.unit}` : ''; const rnd = v => (o.unit || v >= 10 ? Math.round(v) : Math.round(v * 10) / 10); const num = v => fmtNum(rnd(v), rnd(v) % 1 ? 1 : 0) + unit;
    const types = o.types || (kind === 'cat' ? (o.unit ? ['Bar', 'Column'] : ['Bar', 'Column', 'Pie', 'Donut']) : kind === 'cross' ? ['Stacked Bar', 'Stacked Column', 'Column', 'Heatmap'] : ser.length < 2 ? ['Column', 'Line'] : o.unit ? ['Column', 'Line', 'Heatmap'] : ['Column', 'Stacked Column', 'Line', 'Heatmap']);
    const want = u.ct[key] || o.type || (o.stacked ? 'Stacked Column' : ''); const type = types.includes(want) ? want : types[0]; const full = u.big === key; const table = CHART_VIEW[key] === 'table'; const z = u.zoom[key] || 1; const noLegend = u.leg[key] === false;
    const any = kind === 'cat' ? items.length : ser.some(s => s.values.some(v => v > 0)); const none = o.empty || (any ? '' : 'No data for the selected period');
    const set = fn => { fn(); render(); }; const tb = (icon, tip, fn, on, off) => `<ui5-button design="Transparent" icon="${icon}" tooltip="${tip}" class="${on ? 'on' : ''}" ${off || none ? 'disabled' : ''} data-cb="${cb(fn)}"></ui5-button>`;
    const legend = kind === 'cross' || !!o.legend; const hasLeg = kind === 'cat' ? /Pie|Donut/.test(type) : ser.length > 1 || legend || type === 'Heatmap';
    const tools = o.noTools ? '' : `<div class="an-tools">${tb('legend', noLegend ? 'Show legend' : 'Hide legend', () => set(() => { u.leg[key] = noLegend; }), !noLegend && hasLeg, !hasLeg || table)}${tb('zoom-in', 'Zoom in', () => set(() => { u.zoom[key] = Math.min(3, z + 0.5); }), false, z >= 3)}${tb('zoom-out', 'Zoom out', () => set(() => { u.zoom[key] = Math.max(1, z - 0.5); }), false, z <= 1)}${tb(full ? 'exit-full-screen' : 'full-screen', full ? 'Exit full screen' : 'Full screen', () => set(() => { u.big = full ? '' : key; }), full)}
      <span class="an-seg">${tb(TYPES[type], table ? 'Chart' : `Chart type: ${type}`, el => (table ? set(() => { CHART_VIEW[key] = 'chart'; }) : showMenu(el, types.map(t => ({ label: `${t} Chart`, icon: TYPES[t], fn: () => set(() => { u.ct[key] = t; }) })))), !table)}${tb('table-view', 'Table', () => set(() => { CHART_VIEW[key] = 'table'; }), table)}</span></div>`;
    const grid = (head, rows) => `<div class="tablewrap"><table class="plain"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const bars = () => { const max = Math.max(...items.map(i => i.value), 0) || 1; return `<div class="chart barlist">${items.map(i => `<div class="bl-row ${o.pick && !i.other ? 'an-drill' : ''}" data-v="${esc(i.label)}" data-tip="<b>${esc(i.label)}</b><br>${esc(o.measure || 'Calls')}: ${num(i.value)}" ${o.pick && !i.other ? `data-cb="${cb(() => o.pick(i.label))}"` : ''}><div class="bl-lab" title="${esc(i.label)}">${esc(i.label)}</div><div class="bl-track"><div class="bl-bar" style="width:${Math.max(1, i.value / max * 100)}%"></div></div><div class="bl-val">${fmtCompact(rnd(i.value))}${unit}</div></div>`).join('')}</div>`; };
    const svg = () => (type === 'Line' ? lineChart : columnChart)(Object.assign({ unit: o.unit, width: innerWidth < 700 ? 420 : full ? 1300 : o.wide ? 1100 : 560, height: full ? 480 : o.wide ? 260 : 230, title, noSwitch: true, noLegend, legend, int: !o.unit, xName: o.xName || 'Day' },
      kind === 'cat' ? { labels: items.map(i => cutL(i.label)), series: [{ name: o.measure || 'Calls', values: items.map(i => rnd(i.value)) }] } : { labels: kind === 'cross' ? labels.map(cutL) : labels, series: ser, stacked: type === 'Stacked Column' }));
    const body = none ? `<div class="nodata small an-nodata">${none}</div>` : table ? (kind === 'cat' ? grid([o.xName || 'Name', o.measure || 'Calls'], items.map(i => [i.label, num(i.value)])) : grid([o.xName || 'Day', ...ser.map(s => s.name)], labels.map((l, i) => [l, ...ser.map(s => num(s.values[i] || 0))])))
      : type === 'Bar' ? bars() : /Pie|Donut/.test(type) ? pieChart({ items, hole: type === 'Donut', unit: o.unit, measure: o.measure || 'Calls', title, noLegend }) : type === 'Stacked Bar' ? stackBars({ labels, series: ser, unit: o.unit, noLegend, legend }) : type === 'Heatmap' ? heatChart({ labels, series: ser, unit: o.unit, noLegend }) : svg();
    return `<section class="is-card an-card ${o.wide ? 'wide' : ''} ${full ? 'full' : ''}" data-chart="${esc(title)}" data-key="${esc(key)}"><div class="an-ch"><div class="an-ct"><h4>${esc(title)}</h4>${o.desc ? `<p class="muted small">${o.desc}</p>` : ''}</div>${tools}</div>${o.head || ''}${z > 1 && !none ? `<div class="an-zoom"><div style="width:${z * 100}%">${body}</div></div>` : body}</section>`;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && IS.ui && IS.ui.an && IS.ui.an.big && !$('ui5-dialog[open]')) { IS.ui.an.big = ''; render(); } });
  // the three forms every report uses: over time, the top values of one dimension, two dimensions
  const time = (x, key, title, rows, f, o = {}) => chart(key, title, Object.assign({ labels: x.labels, xName: x.xName, legend: !!f, series: f ? seriesOf(rows, x.keys, x.of, f, o.meas, 4, o.dim) : [{ name: o.name || 'Calls', values: x.keys.map(k => Math.round((o.meas || N)(rows.filter(r => x.of(r) === k)))) }] }, o));
  const cat = (key, title, rows, f, o = {}) => chart(key, title, Object.assign({ kind: 'cat', items: top(rows, f, o.n || 5, o.meas) }, o));
  const cross = (key, title, rows, fx, fs, o = {}) => { const labels = top(rows, fx, o.n || 8).map(g => g.label); return chart(key, title, Object.assign({ kind: 'cross', labels, series: seriesOf(rows.filter(r => labels.includes(fx(r))), labels, fx, fs, null, 4, o.dim) }, o)); };
  // cards without a chart (New Developers, New Subscriptions)
  const listCard = (title, desc, head, rows, empty) => `<section class="is-card an-card" data-chart="${esc(title)}"><div class="an-ch"><div class="an-ct"><h4>${esc(title)}</h4><p class="muted small">${desc}</p></div></div>${rows.length ? `<table class="is-tbl an-tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` : `<div class="nodata small an-nodata">${empty}</div>`}</section>`;

  /* ---------- KPI tiles: the difference from last week, green when it is healthy ---------- */
  function kpi(label, cur, prev, unit, goodUp, id) {
    const d = prev ? (cur - prev) / prev * 100 : cur ? 100 : 0; const healthy = d === 0 || (d > 0) === goodUp; const a = Math.abs(d); const v = fmtNum(a, a >= 100 || a % 1 < 0.05 ? 0 : 1); const fmt = x => fmtNum(Math.round(x)) + (unit ? ` ${unit}` : '');
    return `<div class="an-kpi ${d === 0 ? '' : healthy ? 'good' : 'bad'}" id="${id}" data-cur="${Math.round(cur)}" data-prev="${Math.round(prev)}" data-tip="<b>${esc(label)}</b><br>Previous Value: ${fmt(prev)}<br>Current Value: ${fmt(cur)}<br>KPI Value: ${d > 0 ? '+' : d < 0 ? '-' : ''}${v}%"><span class="an-kl">${esc(label)}</span><span class="an-kv">${v}<span class="an-ku">${d === 0 ? '' : `<i class="${d > 0 ? 'up' : 'down'}"></i>`}<small>%</small></span></span><span class="an-kd">Difference from last week</span></div>`;
  }
  // "All …" or "Select … from the list" above the first chart of the overview
  const pickOf = id => UI().pick[id] || null;
  function picker(id, noun, names) {
    const u = UI(); const p = pickOf(id); const set = v => cb(() => { u.pick[id] = v; render(); });
    return `<div class="an-pick"><ui5-radio-button name="anPick" text="All ${noun}" ${p ? '' : 'checked'} data-chg="${set(null)}"></ui5-radio-button><ui5-radio-button name="anPick" text="Select ${noun} from the list" ${p ? 'checked' : ''} data-chg="${set(names.slice(0, 1))}"></ui5-radio-button>
      <ui5-multi-combobox id="anPickSel" placeholder="Select ${noun}" accessible-name="${noun}" ${p ? '' : 'disabled'}>${names.map(n => `<ui5-mcb-item text="${esc(n)}" ${p && p.includes(n) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox></div>`;
  }

  /* ---------- date-range selector and filters ---------- */
  function slider(fr) {
    const n = Math.max(1, fr.all.length - 1); const step = Math.ceil(fr.all.length / 13); const pos = k => k / n * 100;
    return `<div class="an-slide" data-g="${fr.g}"><div class="an-line"><i style="left:${pos(fr.i)}%;right:${100 - pos(fr.j)}%"></i>${fr.all.length <= 48 ? fr.all.map((k, x) => `<b style="left:${pos(x)}%"></b>`).join('') : ''}</div>
      <input type="range" class="an-sa" min="0" max="${n}" value="${fr.i}" aria-label="Start of the period"><input type="range" class="an-sb" min="0" max="${n}" value="${fr.j}" aria-label="End of the period">
      <div class="an-ticks">${fr.all.map((k, x) => (x === fr.all.length - 1 || (x % step === 0 && n - x >= step * 0.7) ? `<span style="left:${pos(x)}%">${esc(fr.lab(k))}</span>` : '')).join('')}</div></div>`;
  }
  function wireSlider(fr) {
    const s = $('.an-slide'); if (!s) return; const a = $('.an-sa', s); const b = $('.an-sb', s); const fill = $('.an-line i', s); const n = Math.max(1, fr.all.length - 1); const val = () => [+a.value, +b.value].sort((x, y) => x - y).map(x => Math.min(x, fr.all.length - 1));
    const show = () => { const [i, j] = val(); fill.style.left = i / n * 100 + '%'; fill.style.right = 100 - j / n * 100 + '%'; $('#anPeriod').textContent = periodTxt(fr, i, j); };
    const done = e => { const u = UI(); const [i, j] = val(); const mine = document.activeElement === e.target && '.' + e.target.className; u.range[fr.page + fr.g] = [fr.all[i], fr.all[j]]; if (fr.g === 'Month' || fr.g === 'Week') { u.span[fr.page] = period(fr, i, j); delete u.range[fr.page + 'Day']; } render(); if (mine && $(mine)) $(mine).focus(); };
    [a, b].forEach(x => { x.addEventListener('input', show); x.addEventListener('change', done); });
  }
  // filters of an artifact type: [key, label, value of a row, { values (fixed list), one (single choice), needs (key of the parent filter) }]
  const flt = id => { const u = UI(); return u.f[id] || (u.f[id] = {}); };
  const applyF = (id, rows) => { const f = flt(id); return rows.filter(r => SETS[id].filters.every(([k, , g]) => !(f[k] || []).length || f[k].includes(g(r)))); };
  const setF = (id, k, v) => { const f = flt(id); f[k] = v; SETS[id].filters.forEach(([c, , , o]) => { if (o && o.needs === k) f[c] = []; }); emit('filter', { type: id, k, v }); };
  function filterBar(id, all) {
    const f = flt(id); return `<div class="an-flt" id="anFlt">${SETS[id].filters.map(([k, l, g, o = {}]) => { const on = f[k] || []; const up = o.needs ? f[o.needs] || [] : null; const vals = o.values || [...new Set(all.filter(r => !up || up.includes(r[o.needs])).map(g).filter(Boolean))].sort();
      const field = o.one ? `<ui5-select class="an-f1" data-k="${k}" accessible-name="${l}">${['All', ...vals].map(v => `<ui5-option value="${esc(v)}" ${(on[0] || 'All') === v ? 'selected' : ''}>${esc(v)}</ui5-option>`).join('')}</ui5-select>`
        : `<ui5-multi-combobox class="an-f" data-k="${k}" placeholder="${up && !up.length ? 'Select the target type first' : 'All'}" accessible-name="${l}" ${up && !up.length ? 'disabled' : ''}>${vals.map(v => `<ui5-mcb-item text="${esc(v)}" ${on.includes(v) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>`;
      return `<div><ui5-label show-colon>${l}</ui5-label>${field}</div>`; }).join('')}</div>`;
  }
  function active(id) {
    const f = flt(id); const chips = SETS[id].filters.flatMap(([k, l]) => (f[k] || []).map(v => [k, l, v]));
    return `<div class="an-act"><span class="muted small">Active Filters:</span><div class="an-abox"><div class="an-chips" id="anActive">${chips.map(([k, l, v]) => `<span class="an-chip" title="${esc(l)}">${esc(v)}<ui5-icon name="decline" accessible-name="Remove the filter ${esc(v)}" data-cb="${cb(() => { setF(id, k, f[k].filter(x => x !== v)); render(); })}"></ui5-icon></span>`).join('') || '<i>No Filters Applied</i>'}</div>
      <ui5-button design="Transparent" icon="sys-cancel" tooltip="Remove all filters" id="anClearF" ${chips.length ? '' : 'disabled'} data-cb="${cb(() => { UI().f[id] = {}; render(); })}"></ui5-button></div></div>`;
  }
  // a multi-combobox stores each choice at once and redraws the page when its list closes
  const wireMcb = (el, store) => { let dirty = false; const vals = () => [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text); el.addEventListener('selection-change', () => { store(vals()); if (el.open) dirty = true; else render(); }); el.addEventListener('close', () => { if (dirty) { dirty = false; render(); } }); };

  /* ---------- the reports of classic API Management ---------- */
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
  // the calls of the API proxies with their application, product, developer and provider
  function rowsOf(tz) {
    const apps = (IS.apKeyApps ? IS.apKeyApps() : []); const byName = {}; apps.forEach(a => { byName[a.name] = a; });
    const prods = A().products || []; const ptitle = n => { const p = prods.find(x => x.name === n); return p ? (p.title || p.name) : n; }; const lim = Date.now() - RETAIN * DAY;
    return (A().calls || []).filter(c => Date.parse(c.t) >= lim).map(c => {
      const app = c.app ? byName[c.app] : null; const pn = app ? (app.products.find(n => ((prods.find(x => x.name === n) || {}).apis || []).includes(c.api)) || app.products[0]) : ''; const px = IS.proxy(c.api); const prov = c.prov || (px && px.target.kind === 'provider' ? px.target.provider : '');
      return Object.assign({}, c, stamp(Date.parse(c.t), tz), { appN: c.app || UNID.app, prodN: pn ? ptitle(pn) : UNID.prod, devN: app ? app.dev : UNID.dev, provN: prov, ui: uaInfo(c.ua), err4: c.st >= 400, lat: Math.max(1, Math.round((c.ms - (c.tms || 0)) * 0.6)) });
    });
  }
  const ms = rs => mean(rs, r => r.ms); const tms = rs => mean(rs.filter(r => r.tms), r => r.tms); const errs = rs => rs.filter(r => r.err4); const byErr = (rs, e) => rs.filter(r => r.err === e);
  // the tables of the developers and subscriptions that called for the first time in the period
  const newDevs = (all, from) => { const first = {}; all.forEach(r => { if (!/^Unidentified/.test(r.devN) && (!first[r.devN] || r.ts < first[r.devN])) first[r.devN] = r.ts; }); return Object.entries(first).filter(([, t]) => t >= from).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([d, t]) => [esc(d), fmtDate(new Date(t).toISOString())]); };
  SETS.proxy = {
    title: 'API', plural: 'APIs', rows: rowsOf,
    filters: [['api', 'APIs', r => r.api], ['prod', 'Products', r => r.prodN], ['app', 'Subscriptions for Applications', r => r.appN], ['dev', 'Developers', r => r.devN]],
    dims: { api: ['API Proxy', r => r.api], app: ['Application', r => r.appN], dev: ['Developer', r => r.devN], prod: ['Product', r => r.prodN], prov: ['API Provider', r => r.provN || '(no API provider)'], code: ['Response Code', r => String(r.st)], verb: ['Request Verb', r => r.verb], path: ['Request Path', r => r.path], turl: ['Target URL', r => r.turl || '(target not called)'], device: ['Device Type', r => r.ui.device], os: ['Operating System', r => r.ui.os], browser: ['Browser', r => r.ui.browser], agent: ['User Agent', r => r.ui.agent], fault: ['Fault Name', r => r.errName || '(none)'] },
    meas: { calls: ['Calls', N, ''], errors: ['Errors', rs => N(errs(rs)), ''], rt: ['Average Response Time', ms, 'ms'], trt: ['Average Target Response Time', tms, 'ms'], lat: ['Request Processing Latency', rs => mean(rs, r => r.lat), 'ms'], hits: ['Cache Hits', rs => N(rs.filter(r => r.cache === 'hit')), ''] },
    note: 'The dashboard counts every call that reaches a deployed API proxy: from the Test console, BAS, notebooks or any HTTP client. Calls whose API key is not verified show as <b>Unidentified</b> application, product and developer. Data is kept for 6 months.',
    overview(x, all, prev) {
      const wk = x.in(all); const names = [...new Set(all.map(r => r.api))].sort(); const p = pickOf('proxy'); const cr = p ? wk.filter(r => p.includes(r.api)) : wk; const prov = wk.filter(r => r.provN); const bad = errs(wk);
      const k = (l, f, unit, up, id) => kpi(l, f(wk), f(prev), unit, up, id); const day = (rs, ok) => x.keys.map(d => N(rs.filter(r => r.day === d && r.err4 !== ok)));
      return [k('Total API Calls', N, '', true, 'anKpiCalls') + k('API Response Time', ms, 'ms', false, 'anKpiRt') + k('Request Processing Latency', rs => mean(rs, r => r.lat), 'ms', false, 'anKpiLat') + k('Total API Errors', rs => N(errs(rs)), '', false, 'anKpiErr') + k('Target System Errors', rs => N(byErr(rs, 'target')), '', false, 'anKpiTerr') + k('Target Response Time', tms, 'ms', false, 'anKpiTrt'), [
        chart('ov-calls', 'API Calls', { labels: x.labels, stacked: true, wide: true, desc: 'Number of API calls per day.', head: picker('proxy', 'APIs', names), series: [{ name: 'Success', color: GOOD, values: day(cr, true) }, { name: 'Failure', color: BAD, values: day(cr, false) }] }),
        cat('ov-topapis-w', 'Top APIs of the Week', wk, r => r.api, { desc: 'The five APIs with the most calls in the last seven days.' }), cat('ov-topprods-w', 'Top Products of the Week', wk, r => r.prodN, { desc: 'Calls whose API key was not verified count as Unidentified Product.' }),
        cat('ov-topsubs-w', 'Top Subscriptions for Applications of the Week', wk, r => r.appN), cat('ov-topprov-w', 'Top API Providers of the Week', prov, r => r.provN, { empty: prov.length ? '' : 'No calls to APIs with an API provider as target in the last seven days.' }), cat('ov-topdev-w', 'Top Developers of the Week', wk, r => r.devN),
        time(x, 'ov-topapis', 'Top APIs', wk, r => r.api, { dim: 'api', desc: 'Daily calls per API.' }), time(x, 'ov-topprods', 'Top Products', wk, r => r.prodN, { dim: 'prod' }), time(x, 'ov-topsubs', 'Top Subscriptions for Applications', wk, r => r.appN, { dim: 'app' }), time(x, 'ov-topprov', 'Top API Providers', prov, r => r.provN, { dim: 'prov' }),
        cat('ov-topdev', 'Top Developers', wk, r => r.devN, { meas: rs => N(rs) / 7, measure: 'Average calls per day', desc: 'Average number of calls per day by developer.' }), cat('ov-codes', 'Top Response Codes', wk, r => String(r.st), { n: 8, xName: 'Response code' }), cat('ov-apierr', 'API Errors', bad, r => r.api, { measure: 'Errors' }),
        time(x, 'ov-apirt', 'API Response Time', wk, r => r.api, { dim: 'api', meas: ms, unit: 'ms', desc: 'Average response time per API and day.' }), cat('ov-deveng', 'Developer Engagement', wk, r => r.devN, { meas: rs => N(rs) / new Set(rs.map(r => r.appN)).size, measure: 'Calls per application', desc: 'Average number of calls per application, by developer.' }),
        cat('ov-beerr', 'Top Backend Errors', byErr(wk, 'target'), r => shortUrl(r.turl), { measure: 'Errors', desc: 'Errors returned by target systems, by target URL.' }), time(x, 'ov-pxerr', 'Top Proxy Errors', byErr(wk, 'policy'), r => r.api, { dim: 'api', desc: 'Daily calls that failed in a policy of the proxy.' }), cat('ov-slow', 'Slowest APIs', wk, r => r.api, { meas: ms, unit: 'ms', measure: 'Average response time' })]];
    },
    health(x, rows) {
      const cache = rows.filter(r => r.cache); const hit = c => x.keys.map(k => N(cache.filter(r => x.of(r) === k && r.cache === c))); const no = t => (cache.length ? '' : t);
      return [time(x, 'h-calls', 'API Calls', rows, null, { wide: true }), cat('h-codes', 'Response Code Count', rows, r => String(r.st), { n: 10, xName: 'Response code' }),
        chart('h-cache', 'Cache Response', { labels: x.labels, xName: x.xName, stacked: true, series: [{ name: 'Cache hit', values: hit('hit') }, { name: 'Cache miss', values: hit('miss') }], empty: no('No cache lookups in this period. Calls count here when a proxy has a Response Cache policy.') }),
        cat('h-beerr', 'Backend Error Call Count', byErr(rows, 'target'), r => shortUrl(r.turl), { n: 10, measure: 'Errors' }), time(x, 'h-bert', 'Backend Response Time', rows, null, { meas: tms, unit: 'ms', name: 'Target response time' }), cat('h-pxerr', 'Proxy Error Call Count', byErr(rows, 'policy'), r => r.api, { n: 10, measure: 'Policy errors' }),
        time(x, 'h-pxrt', 'Proxy Response Time', rows, r => r.api, { dim: 'api', meas: rs => mean(rs, r => r.ms - (r.tms || 0)), unit: 'ms', desc: 'Average time spent in the policies of each proxy.' }), cat('h-errcode', 'Error Count per Response Code', errs(rows), r => String(r.st), { n: 10, measure: 'Errors', xName: 'Response code' }),
        cat('h-cachert', 'Average Response Time', cache, r => (r.cache === 'hit' ? 'Cache hit' : 'Cache miss'), { meas: ms, unit: 'ms', measure: 'Average response time', desc: 'Average response time of cache operations.', empty: no('No cache operations in this period.') })];
    },
    usage(x, rows, all) {
      const from = Date.parse(period(x, x.i, x.j)[0].slice(0, 10)); const apps = IS.apKeyApps ? IS.apKeyApps() : []; const ui = (key, title, f) => cat(key, title, rows, f, { n: 8 }); const over = (key, title, f, dim) => time(x, key, title, rows, f, { dim });
      const subs = apps.map(a => { const s = a.sub && IS.st().dh ? IS.st().dh.subs.find(z => z.id === a.sub) : (A().apps || []).find(z => (z.title || z.name) === a.name); return { a, at: s && (s.at || s.created), n: N(rows.filter(r => r.appN === a.name)) }; }).filter(s => s.n && (!s.at || Date.parse(s.at) >= from));
      return [time(x, 'u-calls', 'API Calls', rows, null, { wide: true }), cat('u-deveng', 'Developer Engagement Status', rows, r => r.devN, { n: 10, desc: 'Calls by developer.' }),
        listCard('New Developers', 'Developers who started calling APIs in the selected period.', ['Developer', 'First Call'], newDevs(all, from), 'No new developers with API calls in this period. Developers appear once an application key of theirs is verified.'),
        listCard('New Subscriptions for Applications', 'New subscriptions that made at least one call.', ['Application', 'Product', 'Developer', 'Calls'], subs.map(s => [`<b>${esc(s.a.name)}</b>`, esc(s.a.products.join(', ')), esc(s.a.dev), fmtNum(s.n)]), 'No new subscriptions for applications with calls in this period.'),
        ui('u-browser', 'Top Browsers', r => r.ui.browser), ui('u-agent', 'Top User Agents', r => r.ui.agent), ui('u-os', 'Top Operating Systems', r => r.ui.os), ui('u-device', 'Top Device Types', r => r.ui.device),
        over('u-browser-c', 'Browser Call Count', r => r.ui.browser, 'browser'), over('u-agent-c', 'User Agent Call Count', r => r.ui.agent, 'agent'), over('u-os-c', 'Operating Systems Call Count', r => r.ui.os, 'os'), over('u-device-c', 'Device Types Call Count', r => r.ui.device, 'device'), cat('u-verb', 'Request Verb Call Count', rows, r => r.verb, { n: 6, xName: 'Verb' })];
    },
  };

  /* ---------- custom views: charts with one or more dimensions and measures ---------- */
  // a chart belongs to APIs or to MCP servers (kind); which runtime it shows depends on the selection above the reports
  const KIND = { api: 'API', mcp: 'MCP server' }; const views = () => { const s = IS.st(); if (!s.anViews) s.anViews = (s.apim && s.apim.views) || []; return s.anViews; };
  const setFor = kind => (kind === 'mcp' ? SETS.mcp : UI().rt === CLASSIC || !SETS.api ? SETS.proxy : SETS.api); const rowsFor = (kind, tz) => (kind === 'mcp' && UI().rt === CLASSIC ? [] : setFor(kind).rows(tz));
  // the dimensions of a Statistics Collector policy (classic API Management) come from the calls
  const dimOf = (kind, k) => (k.startsWith('x:') ? [`${k.slice(2)} (custom dimension)`, r => (r.dims || {})[k.slice(2)] ?? 'unknown'] : setFor(kind).dims[k]);
  const dimList = kind => { const own = new Set(); if (kind === 'api' && setFor(kind) === SETS.proxy) (A().calls || []).forEach(c => Object.keys(c.dims || {}).forEach(k => own.add(k))); return Object.keys(setFor(kind).dims).concat([...own].sort().map(k => 'x:' + k)); };
  const CH_TYPES = ['Bar', 'Column', 'Line', 'Pie', 'Donut', 'Table'];
  // one custom chart; x is the time frame of the view, plain = preview without tools
  function customChart(ch, rows, x, plain, view) {
    const u = UI(); const kind = ch.kind || 'api'; const dims = ch.dims.filter(Boolean); const key = plain ? 'cv-preview' : 'cv-' + ch.id; const tools = plain ? '' : `<ui5-button design="Transparent" icon="filter" tooltip="Filter" class="an-cflt" data-cb="${cb(() => chartDlg(view, ch, true))}"></ui5-button><ui5-button design="Transparent" icon="edit" tooltip="Edit chart" class="an-cedit" data-cb="${cb(() => chartDlg(view, ch))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete chart" class="an-cdel" data-cb="${cb(() => confirmDlg('Delete Chart', `Delete the chart ${esc(ch.title)}?`, () => { view.charts = view.charts.filter(c => c !== ch); commit('Chart deleted'); }, 'Delete', true))}"></ui5-button>`;
    const say = t => `<section class="is-card an-card wide" data-chart="${esc(ch.title)}"><div class="an-ch"><div class="an-ct"><h4>${esc(ch.title || 'Chart')}</h4></div><span class="grow"></span>${mayEdit() ? tools : ''}</div><div class="nodata small an-nodata">${t}</div></section>`;
    if (!dims.length) return say('Select a dimension to see the chart.'); const lost = dims.find(k => !dimOf(kind, k)); if (lost) return say(`The dimension ${esc(((SETS.proxy.dims[lost] || (SETS.api || SETS.proxy).dims[lost]) || [lost])[0])} is not recorded for ${esc(u.rt)}.`);
    const M = setFor(kind).meas; const meas = ch.meas.filter(m => M[m]); if (!meas.length) return say('Select a measure to see the chart.');
    const f = ch.filter || {}; const dr = plain ? [] : u.drill[ch.id] || []; let rs = rows.filter(r => Object.entries(f).every(([k, vals]) => { const d = dimOf(kind, k); return !d || !vals.length || !dims.includes(k) || vals.includes(d[1](r)); })); dr.forEach((v, i) => { const d = dimOf(kind, dims[i]); if (d) rs = rs.filter(r => d[1](r) === v); });
    const lv = Math.min(dr.length, dims.length - 1); const [dl, dg] = dimOf(kind, dims[lv]); const mk = meas.includes(u.ct['m:' + ch.id]) ? u.ct['m:' + ch.id] : meas[0]; const [ml, mf, mu] = M[mk]; const val = v => fmtNum(Math.round(v)) + (mu ? ` ${mu}` : '');
    const okM = g => meas.every(m => { const c = (ch.mf || {})[m]; if (!c || c[1] === '' || c[1] === undefined) return true; const eq = Math.round(M[m][1](g.rows)) === +c[1]; return c[0] === 'ne' ? !eq : eq; });
    const groups = top(rs, dg, 9999, mf).filter(okM); const shown = groups.slice(0, 25); const rest = groups.slice(25).flatMap(g => g.rows); if (rest.length) shown.push({ label: 'Others', other: true, rows: rest, value: mf(rest) });
    const deep = !plain && lv < dims.length - 1; const pick = deep ? l => { u.drill[ch.id] = dr.concat(l); render(); } : null; const crumb = (t, n) => `<a class="is-lnk" data-cb="${cb(() => { u.drill[ch.id] = dr.slice(0, n); render(); })}">${esc(t)}</a>`;
    const msel = meas.length > 1 && !plain ? `<ui5-select class="an-msel" data-ch="${ch.id}" accessible-name="Selected Measures">${meas.map(m => `<ui5-option value="${m}" ${m === mk ? 'selected' : ''}>${esc(M[m][0])}</ui5-option>`).join('')}</ui5-select>` : '';
    const head = `<div class="an-chd"><span class="small"><b>${esc(dims.map(k => dimOf(kind, k)[0]).join(' › '))}</b> by <b>${esc(meas.map(m => M[m][0]).join(', '))}</b></span><span class="grow"></span>${msel}${mayEdit() ? tools : ''}</div>${dr.length ? `<div class="an-crumbs small">${crumb(`All ${dimOf(kind, dims[0])[0]}`, 0)}${dr.map((v, i) => ` › ${crumb(v, i + 1)}`).join('')}</div>` : ''}`;
    const o = { desc: esc(ch.desc || ''), head, wide: true, unit: mu, measure: ml, noTools: !!plain, xName: dl };
    const pic = ch.type === 'Table' ? `<section class="is-card an-card wide" data-chart="${esc(ch.title)}"><div class="an-ch"><div class="an-ct"><h4>${esc(ch.title || 'Chart')}</h4>${o.desc ? `<p class="muted small">${o.desc}</p>` : ''}</div></div>${head}` : ch.type === 'Line' ? time(x, key, ch.title || 'Chart', groups.flatMap(g => g.rows), dg, Object.assign({}, o, { xName: x.xName, meas: mf, dim: dl, type: 'Line' })) : chart(key, ch.title || 'Chart', Object.assign({ kind: 'cat', items: shown, type: ch.type, pick }, o));
    const table = shown.length ? `<table class="is-tbl an-tbl" data-cv="${esc(ch.id || 'preview')}"><tr><th>${esc(dl)}</th>${meas.map(m => `<th>${esc(M[m][0])}</th>`).join('')}</tr>${shown.map(g => `<tr class="${pick && !g.other ? 'is-row' : ''}" ${pick && !g.other ? `data-cb="${cb(() => pick(g.label))}"` : ''}><td>${esc(g.label)}</td>${meas.map(m => `<td>${fmtNum(Math.round(M[m][1](g.rows)))}${M[m][2] ? ` ${M[m][2]}` : ''}</td>`).join('')}</tr>`).join('')}</table>` : ch.type === 'Table' ? '<div class="nodata small an-nodata">No data for the selected period</div>' : '';
    return pic.replace(/<\/section>$/, '') + (plain && ch.type !== 'Table' ? '' : table) + '</section>';
  }
  // Create Chart and Edit Chart; only = true shows just the filters of the chart (the filter icon above it)
  function chartDlg(view, ch, only) {
    const v = ch ? JSON.parse(JSON.stringify(ch)) : { title: '', desc: '', kind: '', dims: [''], meas: ['calls'], type: 'Bar', filter: {}, mf: {} }; if (ch && !v.kind) v.kind = 'api'; v.filter = v.filter || {}; v.mf = v.mf || {}; if (Array.isArray(v.dims) && !v.dims.length) v.dims = [''];
    const kinds = SETS.mcp && RTS().includes(CELL) ? ['api', 'mcp'] : ['api']; const { d, close } = dialogShell(only ? 'Filter' : ch ? 'Edit Chart' : 'Create Chart', 'xl'); let err = ''; const tz = UI().tz; const x = frame(view.id, tz); const inner = (sel, fn) => $$(sel, d).forEach(fn);
    const opt = (val, l, on) => `<ui5-option value="${esc(val)}" ${on ? 'selected' : ''}>${esc(l)}</ui5-option>`; const del = (list, i, id) => (list.length > 1 ? `<ui5-button design="Transparent" icon="decline" tooltip="Remove" class="${id}" data-i="${i}"></ui5-button>` : '');
    const preview = () => { const box = $('#anPrev', d); if (box) box.innerHTML = customChart(Object.assign({}, v, { title: v.title || 'Chart' }), v.kind ? x.in(rowsFor(v.kind, tz)) : [], x, true, view); };
    const save = () => {
      const dims = v.dims.filter(Boolean); if (!v.title.trim()) err = 'Enter a title.'; else if (!dims.length) err = 'Select at least one dimension.'; else if (!v.meas.length) err = 'Select at least one measure.'; else err = ''; if (err) { draw(); return; }
      const out = { title: v.title.trim(), desc: v.desc, kind: v.kind, dims, meas: v.meas, type: v.type, filter: Object.fromEntries(Object.entries(v.filter).filter(([k, l]) => dims.includes(k) && l.length)), mf: Object.fromEntries(Object.entries(v.mf).filter(([k, c]) => v.meas.includes(k) && c[1] !== '')) };
      if (ch) { Object.assign(ch, out); delete UI().drill[ch.id]; } else view.charts.push(Object.assign({ id: uid('ch') }, out)); close(); emit(ch ? 'chart-edit' : 'chart', { view: view.name, title: out.title, kind: out.kind, dims, meas: out.meas, type: out.type, filter: out.filter }); commit(ch ? 'Chart saved' : 'Chart created');
    };
    const draw = () => {
      const M = v.kind ? setFor(v.kind).meas : SETS.proxy.meas; const rows = v.kind ? rowsFor(v.kind, tz) : []; const dimRow = (k, i) => `<div class="an-cdr1"><ui5-select class="anDim" data-i="${i}" accessible-name="Dimension ${i + 1}">${k ? '' : opt('', 'Select a dimension', true)}${(v.kind && v.dims.some(Boolean) ? [v.kind] : kinds).flatMap(s => dimList(s).filter(z => z === k || s !== v.kind || !v.dims.includes(z)).map(z => opt(`${s}|${z}`, dimOf(s, z)[0], s === v.kind && z === k))).join('')}</ui5-select>${del(v.dims, i, 'anDimX')}</div>`;
      const need = k => (k === 'tv' ? v.dims.includes('tt') && !(v.filter.tt || []).length : false);
      d.innerHTML = `<div class="dlg-content an-cd"><div class="an-cdl">${err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err)}</ui5-message-strip>` : ''}
        ${only ? '' : `<ui5-label required show-colon>Title</ui5-label><ui5-input name="title" value="${esc(v.title)}" placeholder="Number of calls per tool"></ui5-input><ui5-label show-colon>Description</ui5-label><ui5-input name="desc" value="${esc(v.desc || '')}"></ui5-input>
        <div class="an-cdh"><ui5-label required show-colon>Dimensions</ui5-label><ui5-button design="Transparent" icon="add" tooltip="Add dimension" id="anDimAdd" ${v.dims.includes('') ? 'disabled' : ''}></ui5-button></div>${v.dims.map(dimRow).join('')}
        <div class="muted small">${v.kind ? `This is ${v.kind === 'mcp' ? 'an MCP server' : 'an API'} chart: the other dimensions must belong to ${v.kind === 'mcp' ? 'MCP servers' : 'APIs'} too.` : `The first dimension decides whether the chart shows ${kinds.map(k => KIND[k]).join(' or ')} data.`}</div>
        <div class="an-cdh"><ui5-label required show-colon>Measures</ui5-label><ui5-button design="Transparent" icon="add" tooltip="Add measure" id="anMeaAdd" ${v.meas.length < Object.keys(M).length ? '' : 'disabled'}></ui5-button></div>${v.meas.map((m, i) => `<div class="an-cdr1"><ui5-select class="anMea" data-i="${i}" accessible-name="Measure ${i + 1}">${Object.entries(M).filter(([k]) => k === m || !v.meas.includes(k)).map(([k, [l]]) => opt(k, l, k === m)).join('')}</ui5-select>${del(v.meas, i, 'anMeaX')}</div>`).join('')}
        <ui5-label show-colon>Chart Type</ui5-label><ui5-select id="anType" name="type">${CH_TYPES.map(t => opt(t, t === 'Line' ? 'Line (over time)' : t, t === v.type)).join('')}</ui5-select>
        <div class="an-cdh"><b>Filter</b></div>`}${v.dims.filter(Boolean).map(k => { const [l, g] = dimOf(v.kind, k); const up = k === 'tv' && (v.filter.tt || []).length ? v.filter.tt : null; const vals = k === 'tt' ? SETS.mcp.TT : [...new Set(rows.filter(r => !up || up.includes(r.tt)).map(g).filter(Boolean))].sort(); return `<ui5-label show-colon>${esc(l)}</ui5-label><ui5-multi-combobox class="anCf" data-k="${esc(k)}" placeholder="${need(k) ? 'Select the target type first' : 'All'}" ${need(k) ? 'disabled' : ''}>${vals.map(z => `<ui5-mcb-item text="${esc(z)}" ${(v.filter[k] || []).includes(z) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>`; }).join('') || '<div class="muted small">Filters appear for the dimensions of the chart.</div>'}
        ${v.dims.some(Boolean) ? v.meas.map(m => `<ui5-label show-colon>${esc(M[m] ? M[m][0] : m)}</ui5-label><div class="an-cdr1"><ui5-select class="anMfo" data-k="${m}" accessible-name="Condition">${[['eq', 'Equals to'], ['ne', 'Not Equals to']].map(([k, l]) => opt(k, l, (v.mf[m] || [])[0] === k)).join('')}</ui5-select><ui5-input class="anMfv" data-k="${m}" type="Number" value="${esc((v.mf[m] || ['', ''])[1])}" placeholder="Any value"></ui5-input></div>`).join('') : ''}</div>
        <div class="an-cdp"><span class="muted small">Preview, ${esc(periodTxt(x, x.i, x.j))}</span><div id="anPrev"></div></div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="anChOk">${ch ? 'Save' : 'OK'}</ui5-button><ui5-button design="Transparent" id="anChNo">Cancel</ui5-button></div>`;
      const on = (sel, ev, fn) => inner(sel, el => el.addEventListener(ev, () => fn(el))); const again = () => { err = ''; draw(); };
      on('[name="title"]', 'input', el => { v.title = el.value; preview(); }); on('[name="desc"]', 'input', el => { v.desc = el.value; }); on('#anType', 'change', el => { v.type = el.selectedOption.value; preview(); });
      on('.anDim', 'change', el => { const [s, k] = el.selectedOption.value.split('|'); if (!k) return; if (s !== v.kind) { v.kind = s; const M2 = setFor(s).meas; v.meas = v.meas.filter(m => M2[m]); if (!v.meas.length) v.meas = ['calls']; v.dims = ['']; } v.dims[Math.min(+el.dataset.i, v.dims.length - 1)] = k; again(); });
      on('#anDimAdd', 'click', () => { v.dims.push(''); again(); }); on('.anDimX', 'click', el => { v.dims.splice(+el.dataset.i, 1); if (!v.dims.some(Boolean)) { v.kind = ''; v.dims = ['']; } again(); });
      on('.anMea', 'change', el => { v.meas[+el.dataset.i] = el.selectedOption.value; again(); }); on('#anMeaAdd', 'click', () => { v.meas.push(Object.keys(M).find(k => !v.meas.includes(k))); again(); }); on('.anMeaX', 'click', el => { v.meas.splice(+el.dataset.i, 1); again(); });
      inner('.anCf', el => { const get = () => { v.filter[el.dataset.k] = [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text); if (el.dataset.k === 'tt') v.filter.tv = []; preview(); }; el.addEventListener('selection-change', () => { get(); if (el.dataset.k === 'tt' && !el.open) draw(); }); el.addEventListener('close', () => { if (el.dataset.k === 'tt') draw(); }); });
      const mf = k => { v.mf[k] = [$(`.anMfo[data-k="${k}"]`, d).selectedOption.value, String($(`.anMfv[data-k="${k}"]`, d).value).trim()]; preview(); }; on('.anMfo', 'change', el => mf(el.dataset.k)); on('.anMfv', 'input', el => mf(el.dataset.k));
      on('#anChOk', 'click', save); on('#anChNo', 'click', close); preview();
    };
    draw();
  }
  const nameErr = (v, cv) => (views().some(x => x !== cv && x.name === v) ? 'A custom view with this name exists.' : '');
  function addView(then) {
    if (views().length >= 30) { infoDlg('Add Custom View', '<p>The dashboard holds up to 30 custom views. Delete one that you no longer need first.</p>'); return; }
    form({ title: 'Add Custom View', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, max: 60, validate: v => nameErr(v) }], submit: 'OK',
      onSubmit: v => { const cv = { id: uid('cv'), name: v.name, charts: [], created: now(), by: IS.me() }; views().push(cv); UI().page = cv.id; emit('view', { name: v.name }); commit('Custom view created'); if (typeof then === 'function') then(cv); else setTimeout(() => chartDlg(cv), 350); } });
  }
  const renameView = cv => form({ title: 'Edit Name', size: 'sm', values: { name: cv.name }, fields: [{ name: 'name', label: 'Name', req: true, max: 60, validate: v => nameErr(v, cv) }], submit: 'Save', onSubmit: v => { cv.name = v.name; emit('view-edit', { name: v.name }); commit('Custom view renamed'); } });
  const deleteView = cv => confirmDlg('Delete Custom View', `Delete the custom view ${esc(cv.name)} with its ${plural(cv.charts.length, 'chart')}?`, () => { IS.st().anViews = views().filter(x => x !== cv); UI().page = 'overview'; emit('view-delete', { name: cv.name }); commit('Custom view deleted'); }, 'Delete', true);
  // the grid shows all charts of the view as small tiles; a chart can be taken out of the view and put back
  const gridView = cv => `<div class="an-mini">${cv.charts.map(ch => `<div class="is-card ${ch.off ? 'off' : ''}" data-mini="${esc(ch.title)}"><ui5-icon name="${TYPES[ch.type] || 'table-view'}"></ui5-icon><b>${esc(ch.title)}</b><span class="muted small">${esc(ch.dims.map(k => (dimOf(ch.kind || 'api', k) || [k])[0]).join(' › '))}</span>${B(ch.off ? 'Add to View' : 'Remove from View', () => { ch.off = !ch.off; commit(ch.off ? 'Chart removed from the view' : 'Chart added to the view'); }, 'Transparent')}</div>`).join('') || '<p class="muted">This view has no charts yet.</p>'}</div>`;

  /* ---------- the page ---------- */
  IS.pages.analyze = ctx => {
    const u = UI(); const rts = RTS(); if (!rts.length) return IS.active('ci') ? `<div class="is-pad">${illus('NoChartData', 'No API runtime is active', 'The dashboard shows the calls of APIs and MCP servers. Activate the Integration Cell in Settings › Runtimes, or the capability "Manage APIs" on the Home page.', B('Open Runtimes', () => go(H('settings', 'runtimes')), 'Emphasized'))}</div>` : IS.noApim();
    const q = ctx.q || {}; if (u.hash !== location.hash) { u.hash = location.hash; if (q.type) { u.rt = q.type === 'proxy' ? CLASSIC : CELL; if (q.type !== 'proxy') u.type = q.type; } if (q.page) u.page = q.page; u.big = ''; }
    if (!rts.includes(u.rt)) u.rt = rts[0]; const id = setId(); const S1 = SETS[id]; const tz = u.tz; const vs = views(); const cv = vs.find(v => v.id === u.page); if (!TABS[u.page] && !cv) u.page = 'overview'; const x = frame(u.page, tz); const all = cv ? null : S1.rows(tz); const may = mayEdit();
    const sig = [u.page, u.rt, u.type, tz, x.g].join('|'); if (sig !== u.sig) { u.sig = sig; setTimeout(() => emit('open', { page: cv ? cv.name : u.page, rt: u.rt, type: id, tz, g: x.g }), 0); }
    const sel = (l, sid, opts, cur, cls = '') => `<span class="an-c1"><ui5-label show-colon for="${sid}">${l}</ui5-label><ui5-select id="${sid}" class="${cls}">${opts.map(([v, t]) => `<ui5-option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</ui5-option>`).join('')}</ui5-select></span>`;
    const tabs = [['overview', 'Overview'], ['health', 'Health'], ['usage', 'Usage'], ...vs.map(v => [v.id, v.name])];
    const head = `<div class="is-mhead an-head"><div class="an-h1"><h1>Analyze</h1><span class="grow"></span>${may ? B('Add Custom View', () => addView(), 'Transparent', 'icon="add" id="anAdd"') : ''}</div>
      <div class="an-ctl">${sel('Runtime', 'anRt', rts.map(r => [r, r]), u.rt)}${u.rt === CELL ? sel('Artifact Type', 'anType0', ['api', 'mcp'].map(k => [k, SETS[k].title]), u.type) : ''}${sel('Time Zone', 'anTz', TZS().map(z => [z, z]), tz)}</div>
      <nav class="an-pages" id="anPages">${tabs.map(([k, l]) => `<a class="${u.page === k ? 'on' : ''}" data-page="${esc(k)}" tabindex="0" role="button" data-cb="${cb(() => { u.page = k; u.big = ''; render(); })}">${esc(l)}</a>`).join('')}</nav></div>`;
    const ib = (icon, tip, bid, fn, on) => `<ui5-button design="Transparent" icon="${icon}" tooltip="${tip}" id="${bid}" class="${on ? 'on' : ''}" data-cb="${cb(fn)}"></ui5-button>`; const flip = k => () => { u[k] = !u[k]; render(); };
    const refresh = ib('refresh', 'Refresh', 'anRefresh', () => { render(); toast('Reports refreshed with the latest calls'); });
    const gran = `<div class="an-gran" id="anGran">${x.tabs.map(t => `<a class="${x.g === t ? 'on' : ''}" data-g="${t}" tabindex="0" role="button" data-cb="${cb(() => { u.gran[u.page] = t; render(); })}">${t}</a>`).join('')}</div>`;
    const bar = (extra, icons, below) => `<div class="an-sub"><div class="an-sub1"><h2 id="anPeriod">${esc(periodTxt(x, x.i, x.j))}</h2>${extra}<span class="grow"></span>${icons}</div>${below}</div>`; let body;
    if (u.page === 'overview') { const prev = all.filter(r => dayKeys(13, 7, tz).includes(r.day)); const [k, charts] = S1.overview(x, all, prev); body = bar('', refresh, '') + `<div class="an-wrap"><div class="an-kpis chart">${k}</div>${learn(S1.note, 'docs')}<div class="an-grid">${charts.join('')}</div></div>`; }
    else if (!cv) { const rows = applyF(id, x.in(all)); body = bar('', ib('date-time', u.bar ? 'Hide the date-range selector' : 'Show the date-range selector', 'anRangeHide', flip('bar'), u.bar) + ib('filter', u.flt ? 'Hide the filters' : 'Show the filters', 'anFilter', flip('flt'), u.flt) + refresh, (u.bar ? gran + slider(x) : '') + (u.flt ? filterBar(id, all) : '') + active(id)) + `<div class="an-wrap"><div class="an-grid">${S1[u.page](x, rows, all).join('')}</div></div>`; }
    else {
      const cache = {}; const rowsK = k => cache[k] || (cache[k] = x.in(rowsFor(k, tz))); const list = cv.charts.filter(c => !c.off);
      body = bar(`<b class="an-vn">${esc(cv.name)}</b>${may ? ib('edit', 'Edit the name of the view', 'anViewEdit', () => renameView(cv)) + ib('delete', 'Delete the view', 'anViewDel', () => deleteView(cv)) : ''}`, `<span class="muted small">${plural(cv.charts.length, 'chart')}</span>${may ? B('Create', () => chartDlg(cv), 'Transparent', 'icon="add" id="anChartCreate"') : ''}` + ib('date-time', u.bar ? 'Hide the date-range selector' : 'Show the date-range selector', 'anRangeHide', flip('bar'), u.bar) + ib('grid', u.mini ? 'Show the charts' : 'Show all charts as a grid', 'anGridV', flip('mini'), u.mini) + refresh, u.bar ? gran + slider(x) : '')
        + `<div class="an-wrap">${u.mini ? gridView(cv) : `<div class="an-grid">${list.map(ch => customChart(ch, rowsK(ch.kind || 'api'), x, false, cv)).join('') || `<div class="is-card an-card wide"><div class="nodata">${cv.charts.length ? 'All charts are removed from this view. Open the grid to add them again.' : 'This custom view has no charts yet. Choose <b>Create</b> to add one.'}</div></div>`}</div>`}</div>`;
    }
    return { title: 'Analyze', html: `<div class="is-page an">${head}${body}</div>`, after: () => {
      const on = (sel2, fn) => { const el = $(sel2); if (el) el.addEventListener('change', () => { fn(el.selectedOption.value); u.big = ''; render(); }); };
      on('#anRt', v => { u.rt = v; }); on('#anType0', v => { u.type = v; }); on('#anTz', v => { u.tz = v; }); wireSlider(x);
      $$('.an-msel').forEach(s => s.addEventListener('change', () => { u.ct['m:' + s.dataset.ch] = s.selectedOption.value; render(); })); $$('.an-f1').forEach(s => s.addEventListener('change', () => { const v = s.selectedOption.value; setF(id, s.dataset.k, v === 'All' ? [] : [v]); render(); }));
      $$('ui5-multi-combobox.an-f').forEach(el => wireMcb(el, v => setF(id, el.dataset.k, v))); const pk = $('#anPickSel'); if (pk) wireMcb(pk, v => { u.pick[id] = v; });
    } };
  };
  IS.pages['monitor/apis'] = IS.pages.analyze; // the old address
  // also used by My Workspace in the Developer Hub (is-apeng.js) and by the reports of the Integration Cell (is-mcpan.js)
  IS.an = { DAY, RETAIN, UI, SETS, CELL, CLASSIC, UNID, stamp, frame, period, dayOf, dayKeys, weekKey, dLabel, mLabel, rowsOf, uaInfo, N, mean, avg, groupBy, top, seriesOf, chart, time, cat, cross, listCard, newDevs, kpi, picker, pickOf, applyF, views, addView, chartDlg };
})();
