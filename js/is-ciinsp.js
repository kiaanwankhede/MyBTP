/* SAP Integration Suite, Cloud Integration: Monitor › Inspect (resource consumption of the tenant).
   Overview tiles for Database Resources (Connections, Data Store, Transactions, Monitoring Storage), System Resources
   (Memory, Temporary Storage) and Content Resources (Content Size, Integration Flows), each for the past 24 hours; one usage
   page per resource with the Time filter (Past Day, Past Week, Past Month, Custom, Previous and Next), level-coloured bars
   and the functions behind a bar (Show Messages, Inspect Top Consumers, Show Data Stores, Show Message With Max. Duration,
   Zoom In and Zoom Out); top consumer heat maps with the cell functions (Show Messages, Show Integration Content, Inspect
   Integration Flow, Show Flow Step, Copy Name to Clipboard ...); Inspect Resource Consumption for an Individual Integration
   Flow; Top Consuming Integration Flows; and Recommendations when a resource reaches warning or critical.
   Sources: SAP Help "Inspect" and its subpages (Data Store Usage, Top Data Stores by Usage and by Message Size, Database
   Connection Usage, Top Integration Flows by Database Connection Usage and with Failed Connection Attempts, Database
   Transaction Usage, Top Integration Flows by Maximum Transaction Duration, Monitoring Storage Usage, Top Integration Flows
   by Message Processing Log Count, System Memory Usage, Integration Flows by System Memory Usage, Content Size, Temporary
   Storage, Top Integration Flows by Storage Usage, Top Consuming Integration Flows, Resource Consumption for Individual
   Integration Flow).
   The numbers come from what really ran in this tenant: message processing logs, data store entries, deployed artifacts and
   the design of each integration flow (transaction handling; data store, JMS, JDBC, script, mapping and splitter steps).
   A small baseline for the runtime's own database work keeps the connection and transaction charts from being empty.
   Effects are scaled so that a few test messages show them. A real tenant reads consumption every hour, MyBTP right away. */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const R = () => IS.rtStore();
  const UI = () => (IS.ui.ins = IS.ui.ins || { time: 'day', shift: 0, top: 6, agg: 'avg', st: 'All', dres: 'space', msz: 'avg', vis: 'Local', fres: 'connections', sel: null });
  const HOUR = 36e5, DAY = 864e5, MIN = 6e4, MB = 1048576;
  const P = (...p) => H('monitor', 'inspect', ...p);
  const MON = (...p) => H('monitor', 'integrations', ...p);
  const emit = (act, o = {}) => { if (window.PR) PR.emit('is-inspect', Object.assign({ act }, o)); };
  const LV = { ok: ['OK', 'Positive', '#30914c'], warn: ['Warning', 'Critical', '#e76500'], crit: ['Critical', 'Negative', '#d20a0a'] };
  const ENT = { ds: 35 * 1024, mon: 35 * 1024, temp: 6 * 1024, content: 2 * 1024 }; // entitlements and limits in MB
  const BLUE = ['#d1e8ff', '#9ccbff', '#5ba9ff', '#168eff', '#0a5bb0'];
  const SEM = ['#8fd16f', '#d7d24a', '#f5a623', '#e76500', '#d20a0a'];
  const RES = {
    connections: { t: 'Database Connection Usage', tile: 'Connections', icon: 'connected', sec: 'db', top: 'Top Integration Flows' },
    datastore: { t: 'Data Store Usage', tile: 'Data Store', icon: 'database', sec: 'db', top: 'Top Data Stores' },
    transactions: { t: 'Database Transaction Usage', tile: 'Transactions', icon: 'shipping-status', sec: 'db', top: 'Top Integration Flows' },
    monitoring: { t: 'Monitoring Storage Usage', tile: 'Monitoring Storage', icon: 'monitor-payments', sec: 'db', top: 'Top Integration Flows' },
    memory: { t: 'System Memory Usage', tile: 'Memory', icon: 'it-system', sec: 'sys', top: 'Top Integration Flows' },
    tempstorage: { t: 'Temporary Storage', tile: 'Temporary Storage', icon: 'document', sec: 'sys', top: 'Top Integration Flows' },
    content: { t: 'Content Size', tile: 'Content Size', icon: 'product', sec: 'content' },
    flows: { t: 'Top Consuming Integration Flows', tile: 'Integration Flows', icon: 'process', sec: 'content' },
  };
  // resource types of the individual integration flow page (SAP Help "Inspect Resource Consumption for Individual Integration Flow")
  const FRES = [['connections', 'Database Connection Usage'], ['transactions', 'Database Transactions'], ['monitoring', 'Monitoring Storage'], ['memory', 'Memory Usage'], ['tempstorage', 'Temporary Storage'], ['content', 'Content Size']];

  /* ---------- formatting ---------- */
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  const hb = (k, t) => hash(`${IS.st().tenant}|${k}|${Math.floor(t / HOUR)}`);
  const fmtH = t => new Date(t).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fmtD = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const rangeText = (a, b) => `${fmtD(a)}, ${fmtH(a)} – ${fmtD(a) === fmtD(b - 1) ? '' : fmtD(b) + ', '}${fmtH(b)}`;
  IS.rangeText = rangeText;
  const mbTxt = v => v >= 1024 ? fmtNum(v / 1024, (v / 1024) % 1 ? 2 : 0) + ' GB' : v >= 10 ? fmtNum(v, 1) + ' MB' : v >= 0.01 || !v ? fmtNum(v, v ? 2 : 0) + ' MB' : fmtNum(v * 1024, 1) + ' KB';
  const kbTxt = v => v >= 1024 ? fmtNum(v / 1024, 2) + ' MB' : fmtNum(v, v && v < 10 ? 1 : 0) + ' KB';
  const minTxt = v => v >= 1 ? fmtNum(v, 1) + ' min' : fmtNum(v * 60, v * 60 < 10 ? 1 : 0) + ' sec';
  const pct = v => fmtNum(v, v && v < 10 ? 1 : 0) + ' %';
  const lvTag = (k, id = '') => `<ui5-tag design="${LV[k][1]}" ${id ? `id="${id}"` : ''}>${LV[k][0]}</ui5-tag>`;
  const lvConn = v => v > 90 ? 'crit' : v >= 70 ? 'warn' : 'ok';
  const lvTx = v => v > 60 ? 'crit' : v >= 5 ? 'warn' : 'ok';
  const lvEnt = e => v => v > e ? 'warn' : 'ok';
  // MB series that stay below 1 MB are drawn in KB, so the axis reads 0, 2.5, 5 instead of 0.0
  const unitOf = vals => Math.max(0, ...vals) < 1 ? ['KB', 1024] : ['MB', 1];
  const h4 = t => `<h4 class="ins-h4">${esc(t)}</h4>`;

  /* ---------- time window (Time filter, Previous / Next) ---------- */
  const eod = t => { const d = new Date(t); d.setHours(24, 0, 0, 0); return +d; };
  function win(o = {}) {
    const u = UI(); const now = Date.now(); const time = o.time || u.time;
    let from, to;
    if (time === 'custom' && u.from && u.to) { from = u.from; to = u.to; }
    else { const l = time === 'month' ? 30 * DAY : time === 'week' ? 7 * DAY : DAY; to = time === 'day' ? Math.ceil(now / HOUR) * HOUR : eod(now); from = to - l; }
    const len = to - from; const sh = o.shift === undefined ? (u.shift || 0) : o.shift; from -= sh * len; to -= sh * len;
    const step = len <= 2 * DAY ? HOUR : DAY; const buckets = [];
    for (let t = from; t < to; t += step) buckets.push({ a: t, b: Math.min(to, t + step) });
    return { from, to, len, step, buckets, time, shift: sh };
  }
  const labOf = (b, W) => W.step === HOUR ? fmtH(b.a) : fmtD(b.a);
  const canPrev = W => W.from - W.len >= Date.now() - 31 * DAY;
  function timeBar(extra = '') {
    const u = UI(); const W = win();
    return `<div class="ins-fbar" id="insBar"><div><ui5-label show-colon>Time</ui5-label><div class="ins-time"><ui5-select id="insTime">${[['day', 'Past Day'], ['week', 'Past Week'], ['month', 'Past Month'], ['custom', 'Custom']].map(([k, l]) => `<ui5-option value="${k}" ${u.time === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>
      <ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Previous" id="insPrev" ${canPrev(W) ? '' : 'disabled'} data-cb="${cb(() => { u.shift = (u.shift || 0) + 1; u.sel = null; render(); })}"></ui5-button><ui5-button design="Transparent" icon="navigation-right-arrow" tooltip="Next" id="insNext" ${u.shift ? '' : 'disabled'} data-cb="${cb(() => { u.shift = Math.max(0, (u.shift || 0) - 1); u.sel = null; render(); })}"></ui5-button></div><span class="ins-range" id="insRange">${esc(rangeText(W.from, W.to))}</span></div>${extra}</div>`;
  }
  const sel = (id, label, cur, opts) => `<div><ui5-label show-colon>${esc(label)}</ui5-label><ui5-select id="${id}" class="ins-sel">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<ui5-option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</ui5-option>`; }).join('')}</ui5-select></div>`;
  const topIn = (label = 'Top Integration Flows') => `<div><ui5-label show-colon>${esc(label)}</ui5-label><ui5-step-input id="insTop" min="1" max="15" value="${UI().top}"></ui5-step-input></div>`;
  const stSel = () => sel('insSt', 'Message Processing Status', UI().st, ['All', ...(IS.MSG_STATUSES || ['Completed', 'Failed'])]);
  function customDlg() {
    const u = UI(); const now = Date.now(); const d0 = new Date(u.from || now - DAY); const d1 = new Date(u.to || Math.ceil(now / HOUR) * HOUR);
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const hours = Array.from({ length: 24 }, (_, h) => ({ v: String(h), l: String(h).padStart(2, '0') + ':00' }));
    form({ title: 'Custom Time Range', size: 'sm', intro: 'Choose a period within the past 30 days. Dates in the future cannot be selected.',
      fields: [{ name: 'fd', label: 'From', type: 'date', value: iso(d0), req: true }, { name: 'fh', label: 'From Time', type: 'select', placeholder: false, value: String(d0.getHours()), options: hours },
        { name: 'td', label: 'To', type: 'date', value: iso(d1), req: true }, { name: 'th', label: 'To Time', type: 'select', placeholder: false, value: String(d1.getHours()), options: hours }],
      submit: 'OK', onSubmit: v => {
        const at = (d, h) => { const x = new Date(d + 'T00:00:00'); x.setHours(+h); return +x; };
        const a = at(v.fd, v.fh); const b = at(v.td, v.th);
        if (!(b > a)) return 'The end of the period must be after its start.';
        if (a < now - 30 * DAY - HOUR) return 'You can select dates up to 30 days in the past.';
        if (b > Math.ceil(now / HOUR) * HOUR) return 'Dates in the future cannot be selected.';
        Object.assign(u, { time: 'custom', from: a, to: b, shift: 0, sel: null }); emit('time', { time: 'custom' }); render(); return undefined;
      } });
  }

  /* ---------- data: messages, integration flow design, per-hour figures ---------- */
  const DB_STEPS = /^(dsWrite|dsGet|dsSelect|dsDelete|writeVars|persist|aggregator|idemCall)$/;
  const mw = n => (n.t === 'groovy' || n.t === 'js') ? 4 : /Splitter$/.test(n.t) ? 3 : /Mapping$/.test(n.t) ? 2.5 : n.t === 'requestReply' ? 1.5 : 1;
  function design(aid) {
    const a = IS.allArts().find(x => x.aid === aid); const m = a && ((a.rt && a.rt.snap) || a.model);
    const d = { a, aid, name: a ? a.name : aid, trans: 'Not Required', db: 0, jms: 0, jdbc: 0, scripts: 0, maps: 0, split: 0, heavy: null };
    if (m && m.nodes) {
      const nodes = Object.entries(m.nodes);
      d.trans = (m.pools || []).map(p => p.trans).find(t => t && t !== 'Not Required') || 'Not Required';
      nodes.forEach(([, n]) => { if (DB_STEPS.test(n.t)) d.db++; if (n.t === 'groovy' || n.t === 'js') d.scripts++; if (/Mapping$/.test(n.t)) d.maps++; if (/Splitter$/.test(n.t)) d.split++; });
      (m.chans || []).forEach(c => { if (/JMS/.test(c.adapter)) d.jms++; if (/JDBC/.test(c.adapter)) d.jdbc++; });
      const top = nodes.filter(([, n]) => (IS.STEPS[n.t] || {}).shape === 'task').sort((x, y) => mw(y[1]) - mw(x[1]))[0];
      if (top) d.heavy = { id: top[0], name: (top[1].cfg && top[1].cfg.name) || IS.STEPS[top[1].t].l };
    }
    d.conn = (d.db + d.jms + d.jdbc + 1) * (d.trans === 'Required for JDBC' ? 3 : d.trans === 'Required for JMS' ? 2 : 1); // connections one message holds
    d.memW = 1 + 2 * d.scripts + 1.5 * d.maps + 3 * d.split + d.jdbc;
    return d;
  }
  const msz = m => m.size != null ? m.size : 900 + (m.steps || []).length * 180; // bytes
  const mplSz = m => 2400 + (m.steps || []).length * 380 + (m.trace || []).length * (msz(m) + 600) + (m.att || []).length * 1500;
  function data() {
    const list = R().msgs.slice().sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    const byH = new Map(); list.forEach(m => { const h = Math.floor(Date.parse(m.start) / HOUR); if (!byH.has(h)) byH.set(h, []); byH.get(h).push(m); });
    const dc = {}; const D = aid => dc[aid] || (dc[aid] = design(aid));
    let acc = 0; const cum = list.map(m => { acc += mplSz(m); return [Date.parse(m.start), acc]; });
    return { list, byH, D, cum, hc: {} };
  }
  const hourMsgs = (X, t) => X.byH.get(Math.floor(t / HOUR)) || [];
  const stOk = m => UI().st === 'All' || m.status === UI().st;
  // database connections in one hour: per-minute demand of the messages (connections held), the runtime's own baseline
  function hConn(X, t) {
    if (X.hc[t]) return X.hc[t];
    const L = hourMsgs(X, t); const per = {}; const flows = {}; let dem = 0, att = 0, peak = 0, failed = 0;
    L.forEach(m => { const d = X.D(m.art); const k = Math.floor(Date.parse(m.start) / MIN); const o = per[k] = per[k] || { tot: 0, by: {} }; o.tot += d.conn; o.by[m.art] = (o.by[m.art] || 0) + d.conn;
      const f = flows[m.art] = flows[m.art] || { dem: 0, peak: 0, failed: 0, att: 0, n: 0 }; const a = (d.db + d.jms + d.jdbc + 1) * 3; f.dem += d.conn; f.att += a; f.n++; att += a; dem += d.conn; });
    const bA = 2 + hb('ca', t) * 7; const bM = bA + 3 + hb('cm', t) * 10;
    Object.values(per).forEach(o => { peak = Math.max(peak, o.tot); const over = bM + o.tot * 4 - 100; const fl = over > 0 ? Math.ceil(over / 4) : 0; failed += fl;
      Object.entries(o.by).forEach(([art, v]) => { const f = flows[art]; f.peak = Math.max(f.peak, v); if (fl) f.failed += Math.max(1, Math.round(fl * v / o.tot)); }); });
    Object.values(flows).forEach(f => { f.avg = Math.min(100, f.dem * 4 / 60); f.max = Math.min(100, f.peak * 4); f.succ = Math.max(0, f.att - f.failed); });
    return (X.hc[t] = { avg: Math.min(100, bA + dem * 4 / 60), max: Math.min(100, bM + peak * 4), failed, succ: Math.max(0, att - failed) + Math.round(30 + hb('cs', t) * 60), flows });
  }
  // longest database transaction in one hour (minutes); the runtime's own jobs take a few seconds
  function hTx(X, t) {
    let max = (4 + hb('tx', t) * 36) / 60, mid = null; const flows = {};
    hourMsgs(X, t).forEach(m => { const d = X.D(m.art); const v = (m.dur || 20) / MIN * (d.trans === 'Not Required' ? 0.25 : 1); const f = flows[m.art] = flows[m.art] || { max: 0, mid: null }; if (v > f.max) { f.max = v; f.mid = m.id; } if (v > max) { max = v; mid = m.id; } });
    return { max, mid, flows };
  }
  function monMB(X, tEnd) { const lo = tEnd - 30 * DAY; let a = 0, b = 0; for (const [t, acc] of X.cum) { if (t < lo) a = acc; if (t < tEnd) b = acc; else break; } return (b - a) / MB; }
  function hMem(X, t) {
    const flows = {}; let n = 0, max = 0;
    hourMsgs(X, t).forEach(m => { const d = X.D(m.art); const f = flows[m.art] = flows[m.art] || { n: 0, alloc: 0, max: 0 }; const s = msz(m); f.alloc += (s + 2000) * d.memW; f.max = Math.max(f.max, s); if (stOk(m)) { n++; f.n++; } max = Math.max(max, s); });
    return { n, max: max / 1024, exh: 0, flows };
  }
  function hTemp(X, t) {
    const flows = {}; let tot = 0, max = 0;
    hourMsgs(X, t).forEach(m => { const d = X.D(m.art); const s = msz(m); const v = s * (1 + d.split) / MB; const f = flows[m.art] = flows[m.art] || { mb: 0, max: 0 }; f.mb += v; f.max = Math.max(f.max, s / MB); tot += v; max = Math.max(max, s / MB); });
    return { mb: tot, max, flows };
  }
  function dsAt(T) {
    let g = 0, l = 0; const sizes = []; const by = {};
    Object.values(R().ds).forEach(d => (d.entries || []).forEach(e => { const at = Date.parse(e.at), ex = Date.parse(e.expires || '2999-01-01'); if (at >= T || ex <= T) return;
      const sz = String(e.body || '').length + JSON.stringify(e.headers || {}).length + 400; if (d.vis === 'Global') g += sz; else l += sz; sizes.push(sz);
      const o = by[d.name] = by[d.name] || { name: d.name, vis: d.vis === 'Global' ? 'Global' : 'Local', art: d.art, sum: 0, n: 0, max: 0 }; o.sum += sz; o.n++; o.max = Math.max(o.max, sz); }));
    return { g: g / MB, l: l / MB, avg: sizes.length ? sizes.reduce((x, y) => x + y, 0) / sizes.length / 1024 : 0, max: sizes.length ? Math.max(...sizes) / 1024 : 0, by };
  }
  const jar = a => { const m = (a.rt && a.rt.snap) || a.model || a.data || {}; let n = JSON.stringify(m).length; if (m.res) Object.values(m.res).forEach(o => Object.values(o || {}).forEach(c => { n += String(c).length; })); return (n * 0.32 + 9000) / MB; };
  const contentAt = T => IS.allArts().filter(a => a.rt && Date.parse(a.rt.at) <= T).map(a => ({ a, mb: jar(a) }));
  const hours = b => { const out = []; for (let t = b.a; t < b.b; t += HOUR) out.push(t); return out; };
  const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const maxOf = a => a.length ? Math.max(...a) : 0;
  const sumOf = a => a.reduce((x, y) => x + y, 0);
  // integration flows that ran in a window (or are deployed, for content size)
  const flowsIn = (X, W) => [...new Set(X.list.filter(m => { const t = Date.parse(m.start); return t >= W.from && t < W.to; }).map(m => m.art))];

  /* ---------- the figure of each resource per bucket (tenant or one integration flow) ---------- */
  function figs(X, res, W, aid) {
    const u = UI();
    return W.buckets.map(b => {
      const hs = hours(b);
      if (res === 'connections') { const v = hs.map(t => hConn(X, t)); const g = o => aid ? (o.flows[aid] || { avg: 0, max: 0, failed: 0, succ: 0 }) : o;
        return { avg: avgOf(v.map(o => g(o).avg)), max: maxOf(v.map(o => g(o).max)), failed: sumOf(v.map(o => g(o).failed)), succ: sumOf(v.map(o => g(o).succ)) }; }
      if (res === 'transactions') { let max = 0, mid = null; hs.forEach(t => { const o = hTx(X, t); const f = aid ? (o.flows[aid] || { max: 0, mid: null }) : o; if (f.max > max) { max = f.max; mid = f.mid; } }); return { max, mid }; }
      if (res === 'monitoring') { const L = X.list.filter(m => { const t = Date.parse(m.start); return t >= b.a && t < b.b && (!aid || m.art === aid); });
        return { mb: aid ? sumOf(X.list.filter(m => m.art === aid && Date.parse(m.start) < b.b && Date.parse(m.start) >= b.b - 30 * DAY).map(mplSz)) / MB : maxOf(hs.map(t => monMB(X, t + HOUR))), n: L.filter(stOk).length }; }
      if (res === 'memory') { const v = hs.map(t => hMem(X, t)); const g = o => aid ? (o.flows[aid] || { n: 0, max: 0, alloc: 0 }) : o;
        return { n: sumOf(v.map(o => g(o).n)), max: maxOf(v.map(o => aid ? g(o).max / 1024 : o.max)), exh: 0, alloc: sumOf(v.map(o => g(o).alloc || 0)) }; }
      if (res === 'tempstorage') { const v = hs.map(t => hTemp(X, t)); const g = o => aid ? (o.flows[aid] || { mb: 0, max: 0 }) : o; return { mb: maxOf(v.map(o => g(o).mb)), max: maxOf(v.map(o => g(o).max)) }; }
      if (res === 'datastore') { const v = hs.map(t => dsAt(t + HOUR)); return { g: avgOf(v.map(o => o.g)), l: avgOf(v.map(o => o.l)), avg: avgOf(v.map(o => o.avg)), max: maxOf(v.map(o => o.max)), by: v[v.length - 1].by, byAll: v.map(o => o.by) }; }
      if (res === 'content') { const v = contentAt(b.b); const f = aid ? v.filter(x => x.a.aid === aid) : v; return { mb: sumOf(f.map(x => x.mb)), arts: f }; }
      return {};
    });
  }

  /* ---------- popover with context information and functions (bars, bullets and heat map cells) ---------- */
  function pop(ev, title, rows, acts, id = 'insPop') {
    $$('ui5-popover.ins-pop').forEach(p => { p.open = false; p.remove(); }); $$('.ins-anchor').forEach(x => x.remove());
    const an = document.createElement('span'); an.className = 'ins-anchor'; an.style.cssText = `position:fixed;left:${ev.clientX}px;top:${ev.clientY}px;width:1px;height:1px`; document.body.appendChild(an);
    const p = document.createElement('ui5-popover'); p.className = 'ins-pop'; p.id = id; p.setAttribute('header-text', title); p.setAttribute('placement', 'Bottom');
    p.innerHTML = `<div class="ins-pk">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div><div class="ins-pa">${acts.map((a, i) => `<a class="ins-act ${a.disabled ? 'off' : ''}" data-i="${i}" ${a.disabled ? `title="${esc(a.disabled === true ? '' : a.disabled)}"` : ''}>${esc(a.label)}</a>`).join('')}</div>`;
    document.body.appendChild(p); p.opener = an; p.open = true;
    p.addEventListener('click', e => { const x = e.target.closest('a.ins-act'); if (!x || x.classList.contains('off')) return; p.open = false; acts[+x.dataset.i].fn(); });
    p.addEventListener('close', () => setTimeout(() => { p.remove(); an.remove(); }, 0));
  }
  const copy = (txt, what = 'Name') => { const ok = () => toast(`${what} copied to clipboard`); try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (e) { ok(); } emit('copy', { what, txt }); };
  const showMsgs = (b, aid, st) => { emit('show-messages', { aid: aid || '' }); go(MON('messages') + `?time=custom&from=${b.a}&to=${b.b}${aid ? '&art=' + encodeURIComponent(aid) : ''}${st && st !== 'All' ? '&st=' + encodeURIComponent(st) : ''}`); };
  const showContent = aid => { const a = IS.allArts().find(x => x.aid === aid); emit('show-content', { aid }); go(MON('content') + (a ? `?a=${encodeURIComponent(a.id)}` : '')); };
  const inspectFlow = (aid, r) => { UI().fres = r || UI().fres; emit('inspect-flow', { aid, res: r }); go(P('flow', aid)); };
  function zoomActs(b, W) {
    const u = UI();
    return [{ label: 'Zoom In', disabled: W.step === HOUR ? 'Already showing hours' : false, fn: () => { Object.assign(u, { time: 'custom', from: b.a, to: b.b, shift: 0, sel: null }); emit('zoom', { dir: 'in' }); render(); } },
      { label: 'Zoom Out', disabled: W.time === 'month' && !W.shift ? 'Past Month is the widest period' : false, fn: () => {
        if (W.time === 'day' && !W.shift) Object.assign(u, { time: 'week', shift: 0 }); else if (W.time === 'week' && !W.shift) Object.assign(u, { time: 'month', shift: 0 });
        else { const now = Date.now(); const to = Math.min(eod(now), eod(b.b + 3 * DAY)); Object.assign(u, { time: 'custom', from: Math.max(to - 7 * DAY, eod(now) - 31 * DAY), to, shift: 0 }); }
        u.sel = null; emit('zoom', { dir: 'out' }); render(); } }];
  }

  /* ---------- heat maps (top consumers) ---------- */
  function heat(id, title, rows, W, fmtV, o = {}) {
    const all = rows.flatMap(r => r.vals); const max = Math.max(0, ...all); const sl = UI().sel;
    const shade = v => { if (!v) return ''; const k = Math.min(4, Math.floor(v / (max || 1) * 4.999)); return (o.sem ? SEM : BLUE)[k]; };
    const every = W.buckets.length > 24 ? 3 : W.buckets.length > 12 ? 2 : 1;
    const on = b => sl && b.a < sl.b && b.b > sl.a;
    const body = rows.length ? `<table><thead><tr><th class="ins-hn"></th>${W.buckets.map((b, i) => `<th class="${on(b) ? 'sel' : ''}">${i % every === 0 ? esc(labOf(b, W)) : ''}</th>`).join('')}</tr></thead><tbody>${rows.map((r, ri) => `<tr><th class="ins-hn" title="${esc(r.name)}">${esc(r.name)}</th>${r.vals.map((v, i) => `<td class="${on(W.buckets[i]) ? 'sel' : ''}" data-r="${ri}" data-ci="${i}" style="${v ? `background:${shade(v)}` : ''}" data-tip="<b>${esc(r.name)}</b><br>${esc(rangeText(W.buckets[i].a, W.buckets[i].b))}<br>${esc(fmtV(v))}"></td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="ins-hl"><span>${o.sem ? 'Few' : 'Low'}</span>${(o.sem ? SEM : BLUE).map(c => `<i style="background:${c}"></i>`).join('')}<span>${o.sem ? 'Critical' : 'High'}</span><span class="muted">· darkest = ${esc(fmtV(max))}</span></div>`
      : `<div class="is-empty">${esc(o.empty || 'No data for the selected time period.')}</div>`;
    return `<div class="is-card ins-card"><div class="ins-ch"><h3>${esc(title)}</h3>${o.tools || ''}</div><div class="ins-heat chart" id="${id}">${body}</div></div>`;
  }
  function wireHeat(id, rows, W, cell) { $$(`#${id} td[data-ci]`).forEach(td => td.addEventListener('click', ev => { const r = rows[+td.dataset.r]; const i = +td.dataset.ci; cell(ev, r, W.buckets[i], r.vals[i]); })); }
  const topN = rows => rows.sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.min(15, UI().top || 6)));
  function flowCell(res, W, fmtV, extra) {
    return (ev, r, b, v) => {
      const d = r.d || {}; const a = d.a;
      const acts = [{ label: 'Show Messages', fn: () => showMsgs(b, r.key, UI().st) }, { label: 'Show Integration Content', disabled: a && a.rt ? false : 'The integration flow is not deployed', fn: () => showContent(r.key) }, { label: 'Inspect Integration Flow', fn: () => inspectFlow(r.key, res) }, ...(extra ? extra(r, b) : []), ...zoomActs(b, W), { label: 'Copy Name to Clipboard', fn: () => copy(r.name) }];
      emit('cell', { res, aid: r.key }); pop(ev, r.name, [['Time', esc(rangeText(b.a, b.b))], [r.vl || 'Value', esc(fmtV(v))], ...(r.more ? r.more(b, v) : [])], acts, 'insCellPop');
    };
  }

  /* ---------- the usage page of one resource ---------- */
  const chartKey = r => 'ins-' + r;
  function usage(res, X) {
    const u = UI(); const W = win(); const F = figs(X, res, W); const labels = W.buckets.map(b => labOf(b, W));
    let filters = '', main = '', second = '', tips = '', head = '', contentSeries = [];
    const refsFor = (vals, refs) => refs.filter(r => maxOf(vals) >= r.value * 0.5);
    if (res === 'connections') {
      const k = u.agg === 'max' ? 'max' : 'avg'; const vals = F.map(f => f[k]);
      filters = sel('insAgg', 'Database Connection Usage', u.agg, [['avg', 'Average'], ['max', 'Maximum']]);
      head = `Usage in percent of all database connections (${u.agg === 'max' ? 'maximum' : 'average'} per ${W.step === HOUR ? 'hour' : 'day'})`;
      main = columnChart({ labels, series: [['ok', 'OK (less than 70%)'], ['warn', 'Warning (70% to 90%)'], ['crit', 'Critical (more than 90%)']].map(([lv, n]) => ({ name: n, color: LV[lv][2], values: vals.map(v => lvConn(v) === lv ? v : 0) })), stacked: true, unit: '%', ymax: 100, refs: [{ name: 'Warning', value: 70 }, { name: 'Critical', value: 90 }], key: chartKey(res), title: 'Database connection usage', xName: 'Time', height: 270 });
      second = h4('Connection Attempts') + lineChart({ labels, series: [{ name: 'Successful attempts', color: '#30914c', values: F.map(f => f.succ) }, { name: 'Failed attempts', color: '#d20a0a', values: F.map(f => f.failed) }], dots: true, int: true, key: chartKey(res) + '-att', title: 'Connection attempts', xName: 'Time', height: 200 });
      tips = ['If not enough database connections are available, check the top consuming integration flows.', 'Open the integration flow, select the Integration Process (or Local Integration Process) and check Transaction Handling on the Processing tab. If it is Required for JDBC, check whether Not Required (or Required for JMS) works for the scenario.', 'Each data store, variable, JMS or JDBC step needs a connection; inside a JDBC transaction the connection is held until the whole process ends.'];
    } else if (res === 'datastore') {
      filters = sel('insDres', 'Resource', u.dres, [['space', 'Total Data Store Space Usage'], ['size', 'Data Store Message Size']]) + (u.dres === 'size' ? sel('insMsz', 'Message Size', u.msz, [['avg', 'Average'], ['max', 'Maximum']]) : '');
      if (u.dres === 'size') { head = `${u.msz === 'max' ? 'Maximum' : 'Average'} size of the messages stored in data stores`; main = lineChart({ labels, series: [{ name: u.msz === 'max' ? 'Maximum message size' : 'Average message size', values: F.map(f => +(u.msz === 'max' ? f.max : f.avg).toFixed(2)) }], unit: 'KB', dots: true, key: chartKey(res) + '-size', title: 'Data store message size', xName: 'Time', height: 270 }); }
      else { const ex = F.map(f => f.g + f.l > ENT.ds); const [un, k] = unitOf(F.map(f => f.g + f.l)); const r = v => +(v * k).toFixed(3); head = `Space used by data stores (average per ${W.step === HOUR ? 'hour' : 'day'}, in ${un}) · entitlement ${mbTxt(ENT.ds)}`;
        main = columnChart({ labels, series: [{ name: 'Global (OK)', color: '#256f3a', values: F.map((f, i) => ex[i] ? 0 : r(f.g)) }, { name: 'Local (OK)', color: '#8fd16f', values: F.map((f, i) => ex[i] ? 0 : r(f.l)) }, { name: 'Global (Entitlement Exceeded)', color: '#b44f00', values: F.map((f, i) => ex[i] ? r(f.g) : 0) }, { name: 'Local (Entitlement Exceeded)', color: '#f5a356', values: F.map((f, i) => ex[i] ? r(f.l) : 0) }], stacked: true, unit: un, refs: refsFor(F.map(f => f.g + f.l), [{ name: 'Entitlement', value: ENT.ds }]), key: chartKey(res), title: 'Total data store space usage', xName: 'Time', height: 270 }); }
      tips = ['Check whether each data store is used by any integration scenario at all, and whether its expiration period can be shorter.', 'If the top data stores contain many overdue entries, find out why they are not consumed in time, and delete overdue entries that are no longer needed (Monitor › Manage Stores › Data Stores).', 'Data stores are temporary storage for transactional data. Do not use them to keep failed messages for monitoring; use tracing to inspect how messages are processed.'];
    } else if (res === 'transactions') {
      const vals = F.map(f => f.max); head = `Longest database transaction per ${W.step === HOUR ? 'hour' : 'day'}, in minutes`;
      main = columnChart({ labels, series: [['ok', 'OK (less than 5 minutes)'], ['warn', 'Warning (5 to 60 minutes)'], ['crit', 'Critical (more than 60 minutes)']].map(([lv, n]) => ({ name: n, color: LV[lv][2], values: vals.map(v => lvTx(v) === lv ? +v.toFixed(3) : 0) })), stacked: true, unit: 'min', refs: refsFor(vals, [{ name: 'Warning', value: 5 }, { name: 'Critical', value: 60 }]), key: chartKey(res), title: 'Maximum transaction duration', xName: 'Time', height: 270 });
      tips = ['Design integration scenarios so that transactions are short lived; long transactions put load on the database.', 'For the top integration flows, check Transaction Handling of the integration process. Required for JDBC keeps one transaction open across all steps, including calls to slow receivers.'];
    } else if (res === 'monitoring') {
      const vals = F.map(f => f.mb); const [un, k] = unitOf(vals); filters = stSel(); head = `Monitoring data in the database (${un}) · assigned capacity ${mbTxt(ENT.mon)} · retention 30 days`;
      main = columnChart({ labels, series: [{ name: 'OK (less than 100%)', color: '#30914c', values: vals.map(v => v > ENT.mon ? 0 : +(v * k).toFixed(3)) }, { name: 'Entitlement exceeded', color: '#e76500', values: vals.map(v => v > ENT.mon ? v : 0) }], stacked: true, unit: un, refs: refsFor(vals, [{ name: 'Capacity', value: ENT.mon }]), key: chartKey(res), title: 'Monitoring storage usage', xName: 'Time', height: 250 });
      second = h4('Message Processing Log Count') + lineChart({ labels, series: [{ name: `Message processing logs${u.st !== 'All' ? ' (' + u.st + ')' : ''}`, color: '#168eff', values: F.map(f => f.n) }], dots: true, int: true, key: chartKey(res) + '-mpl', title: 'Message processing log count', xName: 'Time', height: 190 });
      tips = ['Find the integration flows that write the most message processing logs (Inspect Top Consumers) and make sure their log level is Info: Monitor › Manage Integration Content › select the flow › Log Configuration.', 'Set Message Processing Status to Failed to find flows with many failed messages, and fix the cause of the failures.', 'Monitoring data is removed only by the cleanup job after the retention period (30 days). Extend the time to Past Week or Past Month to see when a large number of logs was written.'];
    } else if (res === 'memory') {
      filters = stSel(); head = 'Message load: processed messages and the largest message per period';
      main = columnChart({ labels, series: [{ name: `Message processing logs${u.st !== 'All' ? ' (' + u.st + ')' : ''}`, color: '#168eff', values: F.map(f => f.n) }], int: true, key: chartKey(res), title: 'Message load', xName: 'Time', height: 240 });
      second = h4('Maximum Message Size (KB)') + lineChart({ labels, series: [{ name: 'Maximum message size', color: '#168eff', values: F.map(f => +f.max.toFixed(2)) }], unit: 'KB', dots: true, key: chartKey(res) + '-size', title: 'Maximum message size', xName: 'Time', height: 180 })
        + `<div class="ins-exh" id="insExh"><h4>Memory Exhaustion</h4>${F.some(f => f.exh) ? columnChart({ labels, series: [{ name: 'Memory exhaustion events', color: '#d20a0a', values: F.map(f => f.exh) }], key: chartKey(res) + '-exh', title: 'Memory exhaustion', xName: 'Time', height: 160 }) : `<ui5-message-strip design="Positive" hide-close-button>No memory exhaustion was detected in the selected time period.</ui5-message-strip>`}</div>`;
      tips = ['If memory exhaustion is detected, find the integration flow and flow step on the top consumers screen (Show Flow Step).', 'Script steps: stream large payloads instead of reading the whole body as a String; use a Message Mapping for XML or JSON mappings.', 'JDBC receiver: do not load too many records per request.', 'Splitter steps: with an Iterating Splitter and parallel processing, reduce the number of parallel processes, or reduce the bulk size or rate of incoming messages.', 'Mappings need a lot of memory: reduce the rate of incoming messages when memory is short.'];
    } else if (res === 'tempstorage') {
      const vals = F.map(f => f.mb); const [un, k] = unitOf(vals); head = `Storage used by temporary files (${un}) · recommended limit ${mbTxt(ENT.temp)}`;
      main = columnChart({ labels, series: [{ name: 'OK', color: '#30914c', values: vals.map(v => v > ENT.temp ? 0 : +(v * k).toFixed(3)) }, { name: 'Entitlement Exceeded', color: '#e76500', values: vals.map(v => v > ENT.temp ? v : 0) }], stacked: true, unit: un, refs: refsFor(vals, [{ name: 'Limit', value: ENT.temp }]), key: chartKey(res), title: 'Temporary storage usage', xName: 'Time', height: 250 });
      second = h4('Maximum File Size') + lineChart({ labels, series: [{ name: 'Max. file size', color: '#168eff', values: F.map(f => +(f.max * 1024).toFixed(2)) }], unit: 'KB', dots: true, key: chartKey(res) + '-file', title: 'Maximum file size', xName: 'Time', height: 180 });
      tips = ['Check whether the maximum file size is very large (hundreds of MB or more). If it is, process smaller messages.', 'Check for delays in message processing at the time the storage was high: delayed messages make temporary files pile up.'];
    } else if (res === 'content') {
      const arts = new Map(); F.forEach(f => f.arts.forEach(x => arts.set(x.a.aid, x.a)));
      const top = [...arts.values()].sort((a, b) => jar(b) - jar(a)); const shown = top.slice(0, 4); const rest = top.slice(4);
      const [un, k] = unitOf(F.map(f => f.mb)); const r3 = v => +(v * k).toFixed(3);
      const series = shown.map(a => ({ name: a.name, aid: a.aid, values: F.map(f => r3((f.arts.find(x => x.a.aid === a.aid) || { mb: 0 }).mb)) })); contentSeries = series;
      if (rest.length) series.push({ name: `Other (${rest.length})`, other: true, values: F.map(f => r3(sumOf(f.arts.filter(x => rest.some(r => r.aid === x.a.aid)).map(x => x.mb)))) });
      head = `Compressed size of the deployed artifacts (.jar files, in ${un}) · entitlement ${mbTxt(ENT.content)}`;
      main = series.length ? columnChart({ labels, series, stacked: true, unit: un, refs: refsFor(F.map(f => f.mb), [{ name: 'Entitlement', value: ENT.content }]), key: chartKey(res), title: 'Content size', xName: 'Time', height: 270 }) : `<div class="is-empty">${illus('NoData', 'No deployed content', 'Deploy an integration flow, value mapping or script collection to see the file size it occupies.')}</div>`;
      tips = ['If the total file size of the deployed artifacts reaches the limit, limit the size of deployed integration content: remove unused resources (scripts, schemas, archives) from integration flows and undeploy artifacts you no longer need.', 'Content size shows compressed .jar files. Monitor › Manage Integration Content › the artifact › View Deployed Artifact › References lists the uncompressed resources.'];
    }
    const emptyNote = res !== 'content' && !X.list.length ? `<ui5-message-strip design="Information" hide-close-button id="insNoMsgs">No messages were processed in this tenant yet. Deploy an integration flow and send it messages (for example with the HTTP client on Manage Integration Content) to see your own consumption.</ui5-message-strip>` : '';
    const html = `<div class="is-page ins">${IS.objHead([['Inspect', P()], [RES[res].t, null]], RES[res].t, RES[res].icon, '')}
      ${timeBar(filters)}<div class="ins-wrap">${emptyNote}
      <div class="is-card ins-card" id="insMain"><div class="ins-ch"><h3>${esc(head)}</h3><span class="muted small">Choose a bar for details and functions</span></div>${main}${second ? `<div class="ins-second" id="insSecond">${second}</div>` : ''}</div>
      <ui5-panel class="ins-tips" header-text="Troubleshooting" collapsed id="insTips"><ul>${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></ui5-panel></div></div>`;
    const barFn = (ev, i, si) => {
      const b = W.buckets[i]; const f = F[i]; const rows = [['Time', esc(rangeText(b.a, b.b))]]; const acts = [{ label: 'Show Messages', fn: () => showMsgs(b, null, ['monitoring', 'memory'].includes(res) ? u.st : null) }];
      const top = { label: 'Inspect Top Consumers', fn: () => { u.sel = { a: b.a, b: b.b }; emit('top', { res }); go(P(res, 'top')); } };
      if (res === 'connections') { rows.push(['Average Usage', pct(f.avg)], ['Maximum Usage', pct(f.max)], ['Status', lvTag(lvConn(u.agg === 'max' ? f.max : f.avg))], ['Successful Attempts', fmtNum(f.succ)], ['Failed Attempts', `<span class="${f.failed ? 'is-red' : ''}">${fmtNum(f.failed)}</span>`]); acts.push(top); }
      if (res === 'datastore') { rows.push(['Global Data Stores', mbTxt(f.g)], ['Local Data Stores', mbTxt(f.l)], ['Average Message Size', kbTxt(f.avg)], ['Maximum Message Size', kbTxt(f.max)], ['Status', lvTag(lvEnt(ENT.ds)(f.g + f.l))]); acts.push(top, { label: 'Show Data Stores', fn: () => go(MON('datastores')) }); }
      if (res === 'transactions') { rows.push(['Maximum Duration', minTxt(f.max)], ['Status', lvTag(lvTx(f.max))], ['Longest Transaction', f.mid ? 'Message processing' : 'Runtime job (no message)']); acts.push(top, { label: 'Show Message With Max. Duration', disabled: f.mid ? false : 'The longest transaction in this period was a runtime job', fn: () => go(MON('messages') + `?id=${encodeURIComponent(f.mid)}`) }); }
      if (res === 'monitoring') { rows.push(['Monitoring Data', mbTxt(f.mb)], ['Message Processing Logs', fmtNum(f.n)], ['Status', lvTag(lvEnt(ENT.mon)(f.mb))]); acts.push(top); }
      if (res === 'memory') { rows.push(['Message Processing Logs', fmtNum(f.n)], ['Maximum Message Size', kbTxt(f.max)], ['Memory Exhaustion Events', `<span class="${f.exh ? 'is-red' : ''}">${f.exh}</span>`]); acts.push(top); }
      if (res === 'tempstorage') { rows.push(['Storage Usage', mbTxt(f.mb)], ['Max. File Size', mbTxt(f.max)], ['Status', lvTag(lvEnt(ENT.temp)(f.mb))]); acts.push(top); }
      if (res === 'content') { // the stack segment that was chosen names the artifact; the whole column falls back to the largest one
        const seg = si != null ? (contentSeries[si] || null) : null; const pick = seg && seg.aid ? f.arts.find(x => x.a.aid === seg.aid) : f.arts.slice().sort((p, q) => q.mb - p.mb)[0];
        rows.push(['Content Size', mbTxt(f.mb)], ['Deployed Artifacts', fmtNum(f.arts.length)]);
        if (pick) { rows.push(['Artifact', `${esc(pick.a.name)} (${mbTxt(pick.mb)})`]); acts.splice(0, 1, { label: 'Inspect Content', fn: () => inspectFlow(pick.a.aid, 'content') }, { label: 'Show Integration Content', fn: () => showContent(pick.a.aid) }); } else acts.splice(0, 1); }
      acts.push(...zoomActs(b, W)); emit('bar', { res, i }); pop(ev, RES[res].t, rows, acts);
    };
    return { title: RES[res].t, html, after: () => { wireBar(); $$('#insMain [data-ci]').forEach(el => el.addEventListener('click', ev => barFn(ev, +el.dataset.ci, el.dataset.si != null ? +el.dataset.si : null))); emit('open', { res, time: u.time }); } };
  }

  /* ---------- top consumers of a resource ---------- */
  function topPage(res, X) {
    const u = UI(); const W = win(); const hs = W.buckets.map(hours); let filters = topIn(RES[res].top), cards = '', wire = [];
    const fl = flowsIn(X, W);
    const rowFor = (aid, vals, extra = {}) => { const d = X.D(aid); return Object.assign({ key: aid, name: d.name, d, vals, score: extra.score != null ? extra.score : (u.agg === 'max' ? maxOf(vals) : sumOf(vals)) }, extra); };
    if (res === 'connections') {
      filters += sel('insAgg', 'Database Connection Usage', u.agg, [['avg', 'Average'], ['max', 'Maximum']]);
      const k = u.agg === 'max' ? 'max' : 'avg';
      const rows = topN(fl.map(aid => rowFor(aid, hs.map(h => { const v = h.map(t => (hConn(X, t).flows[aid] || {})[k] || 0); return k === 'max' ? maxOf(v) : avgOf(v); }), { vl: k === 'max' ? 'Maximum Usage' : 'Average Usage' })).filter(r => r.score > 0));
      const rows2 = topN(fl.map(aid => { const vals = hs.map(h => sumOf(h.map(t => (hConn(X, t).flows[aid] || {}).failed || 0))); const att = sumOf(hs.map(h => sumOf(h.map(t => (hConn(X, t).flows[aid] || {}).att || 0)))); return rowFor(aid, vals, { score: att ? sumOf(vals) / att : 0, vl: 'Unavailable Count' }); }).filter(r => sumOf(r.vals) > 0));
      cards = heat('insHeat1', 'Top Integration Flows by Database Connection Usage', rows, W, pct, { empty: 'No integration flow used database connections in the selected time period.' })
        + heat('insHeat2', 'Top Integration Flows with Failed Connection Attempts', rows2, W, v => `${fmtNum(v)} failed attempt${v === 1 ? '' : 's'}`, { sem: true, empty: 'No integration flow requested a database connection while none was free in the selected time period.' });
      wire = [['insHeat1', rows, flowCell(res, W, pct)], ['insHeat2', rows2, flowCell(res, W, v => `${fmtNum(v)} failed attempts`)]];
    } else if (res === 'transactions') {
      const rows = topN(fl.map(aid => rowFor(aid, hs.map(h => maxOf(h.map(t => (hTx(X, t).flows[aid] || {}).max || 0))), { vl: 'Maximum Duration', score: null })).map(r => Object.assign(r, { score: avgOf(r.vals) })).filter(r => r.score > 0));
      cards = heat('insHeat1', 'Top Integration Flows by Maximum Transaction Duration', rows, W, minTxt, { empty: 'No integration flow ran database transactions in the selected time period.' });
      wire = [['insHeat1', rows, flowCell(res, W, minTxt, (r, b) => { let mid = null, mx = 0; hours(b).forEach(t => { const f = hTx(X, t).flows[r.key]; if (f && f.max > mx) { mx = f.max; mid = f.mid; } }); return [{ label: 'Show Message With Max. Duration', disabled: mid ? false : 'No message in this period', fn: () => go(MON('messages') + `?id=${encodeURIComponent(mid)}`) }]; })]];
    } else if (res === 'monitoring') {
      filters += stSel();
      const rows = topN(fl.map(aid => rowFor(aid, W.buckets.map(b => X.list.filter(m => m.art === aid && stOk(m) && Date.parse(m.start) >= b.a && Date.parse(m.start) < b.b).length), { vl: 'Message Processing Logs' })).filter(r => r.score > 0));
      cards = heat('insHeat1', 'Top Integration Flows by Message Processing Log Count', rows, W, v => `${fmtNum(v)} message processing log${v === 1 ? '' : 's'}`, { empty: 'No message processing logs match the selected time period and status.' });
      wire = [['insHeat1', rows, flowCell(res, W, v => `${fmtNum(v)} message processing logs`)]];
    } else if (res === 'memory') {
      filters += sel('insAgg', 'Aggregation', u.agg, [['avg', 'Average'], ['max', 'Maximum']]);
      const raw = fl.map(aid => ({ aid, vals: hs.map(h => { const v = h.map(t => (hMem(X, t).flows[aid] || {}).alloc || 0); return u.agg === 'max' ? maxOf(v) : sumOf(v); }) }));
      const top = Math.max(0, ...raw.flatMap(r => r.vals)) || 1;
      const rows = topN(raw.map(r => rowFor(r.aid, r.vals.map(v => v / top * 100), { vl: 'Memory Allocation (relative)' })).filter(r => r.score > 0));
      const rows2 = topN(fl.map(aid => rowFor(aid, hs.map(h => maxOf(h.map(t => (hMem(X, t).flows[aid] || {}).max || 0)) / 1024), { vl: 'Largest Message', score: null })).map(r => Object.assign(r, { score: maxOf(r.vals) })).filter(r => r.score > 0));
      const stepActs = r => { const d = r.d; return [{ label: 'Show Flow Step', disabled: d.heavy && d.a ? false : 'The integration flow model is not available', fn: () => { const a = d.a; IS.ui.ifSel = { k: 'node', id: d.heavy.id }; IS.ui.sheet = 1; emit('flow-step', { aid: r.key, step: d.heavy.name }); go(H('design', 'integrations', a._pkg || (IS.pkgOfArt(a) || {}).id, 'art', a.id)); } },
        { label: 'Copy Flow Step to Clipboard', disabled: d.heavy ? false : 'No flow step', fn: () => copy(d.heavy.id, 'Flow step ID') }, { label: 'Copy Flow ID to Clipboard', fn: () => copy(r.key, 'Integration flow ID') }]; };
      cards = heat('insHeat1', 'Top Integration Flows by Memory Allocation', rows, W, v => `${fmtNum(v, 0)} % of the highest allocation`, { empty: 'No integration flow processed messages in the selected time period.' })
        + heat('insHeat2', 'Top Integration Flows by Message Size', rows2, W, kbTxt, { empty: 'No integration flow processed messages in the selected time period.' });
      wire = [['insHeat1', rows, flowCell(res, W, v => `${fmtNum(v, 0)} % of the highest allocation`, stepActs)], ['insHeat2', rows2, flowCell(res, W, kbTxt, stepActs)]];
      rows.forEach(r => { r.more = () => [['Main Consumer Step', esc(r.d.heavy ? r.d.heavy.name : '-')]]; });
    } else if (res === 'tempstorage') {
      const rows = topN(fl.map(aid => rowFor(aid, hs.map(h => maxOf(h.map(t => (hTemp(X, t).flows[aid] || {}).mb || 0))), { vl: 'Storage Usage', score: null })).map(r => Object.assign(r, { score: avgOf(r.vals) })).filter(r => r.score > 0));
      const rows2 = topN(fl.map(aid => rowFor(aid, hs.map(h => maxOf(h.map(t => (hTemp(X, t).flows[aid] || {}).max || 0))), { vl: 'Max. File Size', score: null })).map(r => Object.assign(r, { score: maxOf(r.vals) })).filter(r => r.score > 0));
      cards = heat('insHeat1', 'Top Integration Flows by Storage Usage', rows, W, mbTxt, { empty: 'No temporary files were written in the selected time period.' }) + heat('insHeat2', 'Top Integration Flows by Maximum File Size', rows2, W, mbTxt, { empty: 'No temporary files were written in the selected time period.' });
      wire = [['insHeat1', rows, flowCell(res, W, mbTxt)], ['insHeat2', rows2, flowCell(res, W, mbTxt)]];
    } else if (res === 'datastore') {
      filters = sel('insVis', 'Data Store Visibility', u.vis, ['Local', 'Global']) + topIn('Top Data Stores') + sel('insMsz', 'Message Size', u.msz, [['avg', 'Average'], ['max', 'Maximum']]);
      const F = figs(X, 'datastore', W); const names = [...new Set(F.flatMap(f => f.byAll.flatMap(by => Object.values(by).filter(o => o.vis === u.vis).map(o => o.name))))];
      const ds = n => R().ds[n] || { name: n };
      const mk = (n, fn, vl) => ({ key: n, name: n, ds: ds(n), vals: F.map(f => fn(f.byAll.map(by => by[n]).filter(Boolean))), vl });
      const rows = topN(names.map(n => mk(n, L => avgOf(L.map(o => o.sum / MB)), 'Database Usage')).map(r => Object.assign(r, { score: sumOf(r.vals) })).filter(r => r.score > 0));
      const rows2 = topN(names.map(n => mk(n, L => u.msz === 'max' ? maxOf(L.map(o => o.max / 1024)) : avgOf(L.map(o => o.sum / o.n / 1024)), u.msz === 'max' ? 'Maximum Message Size' : 'Average Message Size')).map(r => Object.assign(r, { score: maxOf(r.vals) })).filter(r => r.score > 0));
      const dsCell = fmtV => (ev, r, b, v) => {
        const owner = r.ds.art; const acts = [{ label: 'Show Messages', fn: () => showMsgs(b, u.vis === 'Local' ? owner : null) }, { label: 'Show Data Stores', fn: () => go(MON('datastores')) }, { label: 'Inspect Data Store', fn: () => { emit('inspect-ds', { ds: r.key }); go(P('ds', r.key)); } }, ...zoomActs(b, W), { label: 'Copy Name to Clipboard', fn: () => copy(r.name) }];
        if (u.vis === 'Local') acts.push({ label: 'Show Database Connections', fn: () => go(P('connections', 'top')) }, { label: 'Show Integration Content', disabled: owner ? false : 'No owning integration flow', fn: () => showContent(owner) });
        emit('cell', { res, ds: r.key }); pop(ev, r.name, [['Time', esc(rangeText(b.a, b.b))], [r.vl, esc(fmtV(v))], ['Visibility', u.vis === 'Local' ? `Integration Flow ${esc(owner || '')}` : 'Global']], acts, 'insCellPop');
      };
      cards = heat('insHeat1', `Top ${u.vis} Data Stores by Usage`, rows, W, mbTxt, { empty: `No ${u.vis.toLowerCase()} data store held entries in the selected time period.` }) + heat('insHeat2', `Top ${u.vis} Data Stores by Message Size`, rows2, W, kbTxt, { empty: `No ${u.vis.toLowerCase()} data store held entries in the selected time period.` });
      wire = [['insHeat1', rows, dsCell(mbTxt)], ['insHeat2', rows2, dsCell(kbTxt)]];
    }
    const html = `<div class="is-page ins">${IS.objHead([['Inspect', P()], [RES[res].t, P(res)], ['Top Consumers', null]], `${RES[res].tile}: Top Consumers`, RES[res].icon, '')}
      ${timeBar(filters)}<div class="ins-wrap"><p class="muted small">Sorted from the highest to the lowest consumer. The darkest cell is the highest value in the selected time period${u.sel ? '; the period you came from is outlined' : ''}. Choose a cell for details and functions.</p>${cards}</div></div>`;
    return { title: RES[res].tile + ': Top Consumers', html, after: () => { wireBar(); wire.forEach(([id, rows, fn]) => wireHeat(id, rows, W, fn)); emit('open-top', { res }); } };
  }

  /* ---------- one data store ---------- */
  function dsPage(name, X) {
    const W = win(); const F = figs(X, 'datastore', W); const labels = W.buckets.map(b => labOf(b, W)); const d = R().ds[name];
    const vals = F.map(f => { const L = f.byAll.map(by => by[name]).filter(Boolean); return { mb: avgOf(L.map(o => o.sum / MB)), n: maxOf(L.map(o => o.n)), max: maxOf(L.map(o => o.max / 1024)) }; });
    const html = `<div class="is-page ins">${IS.objHead([['Inspect', P()], [RES.datastore.t, P('datastore')], ['Top Consumers', P('datastore', 'top')], [name, null]], name, 'database', B('Show Data Stores', () => go(MON('datastores')), 'Transparent', 'id="insShowDs"'), d ? (d.vis === 'Global' ? 'Global data store' : `Local data store of integration flow ${esc(d.art || '')}`) + ` · ${d.entries.length} entries now` : 'The data store no longer exists')}
      ${timeBar()}<div class="ins-wrap"><div class="is-card ins-card" id="insMain"><div class="ins-ch"><h3>Space used by this data store (${unitOf(vals.map(v => v.mb))[0]})</h3></div>${columnChart({ labels, series: [{ name: 'Usage', color: d && d.vis === 'Global' ? '#256f3a' : '#8fd16f', values: vals.map(v => +(v.mb * unitOf(vals.map(z => z.mb))[1]).toFixed(3)) }], unit: unitOf(vals.map(v => v.mb))[0], key: 'ins-ds-' + name, title: 'Data store usage', xName: 'Time', height: 250 })}
      <div class="ins-second">${h4('Entries')}${lineChart({ labels, series: [{ name: 'Entries', values: vals.map(v => v.n) }], dots: true, int: true, key: 'ins-ds-n-' + name, title: 'Entries', xName: 'Time', height: 170 })}</div></div></div></div>`;
    return { title: name, html, after: () => { wireBar(); emit('open-ds', { ds: name }); } };
  }

  /* ---------- Inspect Resource Consumption for an Individual Integration Flow ---------- */
  function flowPage(aid, X) {
    const u = UI(); const W = win(); const d = X.D(aid); const r = FRES.some(x => x[0] === u.fres) ? u.fres : 'connections'; const labels = W.buckets.map(b => labOf(b, W)); const F = figs(X, r, W, aid);
    let chart = '', second = '';
    if (r === 'connections') { const vals = F.map(f => u.agg === 'max' ? f.max : f.avg); chart = columnChart({ labels, series: [['ok', 'OK (less than 70%)'], ['warn', 'Warning (70% to 90%)'], ['crit', 'Critical (more than 90%)']].map(([lv, n]) => ({ name: n, color: LV[lv][2], values: vals.map(v => lvConn(v) === lv ? +v.toFixed(2) : 0) })), stacked: true, unit: '%', ymax: 100, refs: [{ name: 'Warning', value: 70 }, { name: 'Critical', value: 90 }], key: 'ins-f-conn', title: 'Database connection usage', xName: 'Time', height: 260 }); }
    if (r === 'transactions') { const vals = F.map(f => f.max); chart = columnChart({ labels, series: [['ok', 'OK (less than 5 minutes)'], ['warn', 'Warning (5 to 60 minutes)'], ['crit', 'Critical (more than 60 minutes)']].map(([lv, n]) => ({ name: n, color: LV[lv][2], values: vals.map(v => lvTx(v) === lv ? +v.toFixed(4) : 0) })), stacked: true, unit: 'min', key: 'ins-f-tx', title: 'Maximum transaction duration', xName: 'Time', height: 260 }); }
    if (r === 'monitoring') chart = lineChart({ labels, series: [{ name: `Message processing logs${u.st !== 'All' ? ' (' + u.st + ')' : ''}`, color: '#168eff', values: F.map(f => f.n) }], dots: true, int: true, key: 'ins-f-mon', title: 'Message processing logs', xName: 'Time', height: 260 });
    if (r === 'memory') { chart = columnChart({ labels, series: [{ name: `Message processing logs${u.st !== 'All' ? ' (' + u.st + ')' : ''}`, color: '#168eff', values: F.map(f => f.n) }], int: true, key: 'ins-f-mem', title: 'Message load', xName: 'Time', height: 230 }); second = h4('Maximum Message Size (KB)') + lineChart({ labels, series: [{ name: 'Maximum message size', color: '#30914c', values: F.map(f => +f.max.toFixed(2)) }], unit: 'KB', dots: true, key: 'ins-f-mem2', title: 'Maximum message size', xName: 'Time', height: 170 }); }
    if (r === 'tempstorage') { const [un, k] = unitOf(F.map(f => f.mb)); chart = columnChart({ labels, series: [{ name: 'Storage usage', color: '#30914c', values: F.map(f => +(f.mb * k).toFixed(3)) }], unit: un, key: 'ins-f-tmp', title: 'Temporary storage', xName: 'Time', height: 230 }); second = h4('Maximum File Size') + lineChart({ labels, series: [{ name: 'Max. file size', color: '#168eff', values: F.map(f => +(f.max * 1024).toFixed(2)) }], unit: 'KB', dots: true, key: 'ins-f-tmp2', title: 'Maximum file size', xName: 'Time', height: 170 }); }
    if (r === 'content') { const [un, k] = unitOf(F.map(f => f.mb)); chart = columnChart({ labels, series: [{ name: 'Content size', color: '#168eff', values: F.map(f => +(f.mb * k).toFixed(3)) }], unit: un, key: 'ins-f-cnt', title: 'Content size', xName: 'Time', height: 260 }); }
    const filters = sel('insFres', 'Resource Type', r, FRES) + (r === 'connections' ? sel('insAgg', 'Database Connection Usage', u.agg, [['avg', 'Average'], ['max', 'Maximum']]) : '') + (['monitoring', 'memory'].includes(r) ? stSel() : '');
    const facts = [['Transaction Handling', esc(d.trans)], ['Database Steps', String(d.db + d.jms + d.jdbc)], ['Script, Mapping and Splitter Steps', `${d.scripts} / ${d.maps} / ${d.split}`], ['Runtime Status', d.a && d.a.rt ? esc(d.a.rt.status) : 'Not deployed']];
    const html = `<div class="is-page ins">${IS.objHead([['Inspect', P()], [d.name, null]], d.name, 'process', (d.a ? B('Show Integration Content', () => showContent(aid), 'Transparent', 'id="insFlowContent"') + B('Open in Editor', () => go(H('design', 'integrations', d.a._pkg || (IS.pkgOfArt(d.a) || {}).id, 'art', d.a.id)), 'Transparent', 'id="insFlowEdit"') : ''), `Resource consumption of the integration flow ${esc(aid)}`)}
      ${timeBar(filters)}<div class="ins-wrap"><div class="ins-facts" id="insFacts">${facts.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>
      <div class="is-card ins-card" id="insMain"><div class="ins-ch"><h3>${esc(FRES.find(x => x[0] === r)[1])}</h3><span class="muted small">Choose a bar or bullet for details and functions</span></div>${chart}${second ? `<div class="ins-second">${second}</div>` : ''}</div></div></div>`;
    const barFn = (ev, i) => { const b = W.buckets[i]; const f = F[i]; const rows = [['Time', esc(rangeText(b.a, b.b))]];
      if (r === 'connections') rows.push(['Average Usage', pct(f.avg)], ['Maximum Usage', pct(f.max)], ['Failed Attempts', fmtNum(f.failed)]);
      if (r === 'transactions') rows.push(['Maximum Duration', minTxt(f.max)]);
      if (r === 'monitoring' || r === 'memory') rows.push(['Message Processing Logs', fmtNum(f.n)]);
      if (r === 'memory') rows.push(['Maximum Message Size', kbTxt(f.max)]);
      if (r === 'tempstorage') rows.push(['Storage Usage', mbTxt(f.mb)], ['Max. File Size', mbTxt(f.max)]);
      if (r === 'content') rows.push(['Content Size', mbTxt(f.mb)]);
      pop(ev, d.name, rows, [{ label: 'Show Messages', fn: () => showMsgs(b, aid, ['monitoring', 'memory'].includes(r) ? u.st : null) }, { label: 'Show Integration Content', disabled: d.a && d.a.rt ? false : 'The integration flow is not deployed', fn: () => showContent(aid) }, ...zoomActs(b, W)]); };
    return { title: d.name, html, after: () => { wireBar(); $$('#insMain [data-ci]').forEach(el => el.addEventListener('click', ev => barFn(ev, +el.dataset.ci))); emit('open-flow', { aid, res: r }); } };
  }

  /* ---------- Top Consuming Integration Flows (Integration Flows tile) ---------- */
  const SHARE = [['connections', 'Database Connections'], ['transactions', 'Database Transactions'], ['monitoring', 'Monitoring Storage'], ['memory', 'System Memory'], ['content', 'Content Size']];
  function shares(X, W) {
    const fl = new Set(flowsIn(X, W)); IS.allArts().filter(a => a.type === 'IntegrationFlow' && a.rt).forEach(a => fl.add(a.aid));
    const per = {}; const hrs = []; for (let t = W.from; t < W.to; t += HOUR) hrs.push(t);
    [...fl].forEach(aid => { per[aid] = { connections: 0, transactions: 0, monitoring: 0, memory: 0, content: 0, max: {} }; });
    hrs.forEach(t => { const c = hConn(X, t), x = hTx(X, t), m = hMem(X, t);
      Object.entries(c.flows).forEach(([aid, f]) => { if (per[aid]) { per[aid].connections += f.dem; per[aid].max.connections = Math.max(per[aid].max.connections || 0, f.max); } });
      Object.entries(x.flows).forEach(([aid, f]) => { if (per[aid]) { per[aid].transactions = Math.max(per[aid].transactions, f.max); per[aid].max.transactions = per[aid].transactions; } });
      Object.entries(m.flows).forEach(([aid, f]) => { if (per[aid]) { per[aid].memory += f.alloc; per[aid].max.memory = Math.max(per[aid].max.memory || 0, f.max); } }); });
    X.list.forEach(m => { const t = Date.parse(m.start); if (t >= W.from && t < W.to && per[m.art]) per[m.art].monitoring += mplSz(m); });
    Object.keys(per).forEach(aid => { const a = IS.allArts().find(z => z.aid === aid); per[aid].content = a && a.rt ? jar(a) : 0; });
    const tot = {}; SHARE.forEach(([k]) => { tot[k] = sumOf(Object.values(per).map(p => p[k])) || 1; });
    const rows = Object.entries(per).map(([aid, p]) => { const sh = {}; SHARE.forEach(([k]) => { sh[k] = p[k] / tot[k] * 100; }); return { aid, d: X.D(aid), p, sh, score: sumOf(Object.values(sh)) }; }).sort((a, b) => b.score - a.score).slice(0, 5);
    return { rows, tot };
  }
  function flowsPage(X) {
    const W = win(); const { rows } = shares(X, W);
    const chart = rows.length ? columnChart({ labels: rows.map(r => r.d.name.length > 22 ? r.d.name.slice(0, 21) + '…' : r.d.name), series: SHARE.map(([k, n]) => ({ name: n, values: rows.map(r => +r.sh[k].toFixed(1)) })), unit: '%', key: 'ins-flows', title: 'Top consuming integration flows', xName: 'Integration Flow', height: 300 })
      : `<div class="is-empty">${illus('NoData', 'No integration flows', 'Deploy integration flows and process messages to compare their resource consumption.')}</div>`;
    const html = `<div class="is-page ins">${IS.objHead([['Inspect', P()], [RES.flows.t, null]], RES.flows.t, 'process', '')}
      ${timeBar()}<div class="ins-wrap"><div class="is-card ins-card" id="insMain"><div class="ins-ch"><h3>The 5 integration flows with the highest resource consumption (share of the total consumption of each resource)</h3><span class="muted small">Choose a bar for details and functions</span></div>${chart}</div></div></div>`;
    const ent = (k, r) => ({ connections: pct(r.p.max.connections || 0) + ' of all connections', transactions: minTxt(r.p.transactions) + ' (warning from 5 min)', monitoring: mbTxt(r.p.monitoring / MB) + ' of ' + mbTxt(ENT.mon), memory: kbTxt(r.p.max.memory ? r.p.max.memory / 1024 : 0) + ' largest message', content: mbTxt(r.p.content) + ' of ' + mbTxt(ENT.content) }[k]);
    const colorOf = (k, r) => { if (k === 'connections') return lvConn(r.p.max.connections || 0); if (k === 'transactions') return lvTx(r.p.transactions); return 'ok'; };
    // the hover band of a category lies over its bars: find the bar under the pointer to know the resource
    const pick = (el, ev) => { if (el.dataset.si != null) return +el.dataset.si; const ps = $$(`#insMain path[data-ci="${el.dataset.ci}"]`); let best = null, d0 = 1e9; ps.forEach(pp => { const r = pp.getBoundingClientRect(); const d = ev.clientX < r.left ? r.left - ev.clientX : ev.clientX > r.right ? ev.clientX - r.right : 0; if (d < d0) { d0 = d; best = pp; } }); return best ? +best.dataset.si : 0; };
    return { title: RES.flows.t, html, after: () => { wireBar(); $$('#insMain [data-ci]').forEach(el => el.addEventListener('click', ev => { const r = rows[+el.dataset.ci]; const k = SHARE[pick(el, ev)][0]; const lv = colorOf(k, r);
      pop(ev, r.d.name, [['Resource', esc(SHARE.find(x => x[0] === k)[1])], ['Usage Relative to Other Integration Flows', pct(r.sh[k])], ['Usage Relative to the Entitlement', `<span class="ins-lv ${lv}">${esc(ent(k, r))}</span>`], ['Maximum Detected Usage', `<span class="ins-lv ${lv}">${esc(k === 'transactions' ? minTxt(r.p.transactions) : k === 'connections' ? pct(r.p.max.connections || 0) : k === 'content' ? mbTxt(r.p.content) : k === 'memory' ? kbTxt((r.p.max.memory || 0) / 1024) : mbTxt(r.p.monitoring / MB))}</span>`]],
        [{ label: 'Show Messages', fn: () => showMsgs({ a: W.from, b: W.to }, r.aid) }, { label: 'Show Integration Content', disabled: r.d.a && r.d.a.rt ? false : 'The integration flow is not deployed', fn: () => showContent(r.aid) }, { label: 'Inspect Integration Flow', fn: () => inspectFlow(r.aid, FRES.some(x => x[0] === k) ? k : 'connections') }]); emit('bar', { res: 'flows', aid: r.aid, k }); })); emit('open', { res: 'flows' }); } };
  }

  /* ---------- overview ---------- */
  function tilesData(X) {
    const W = W24(); const hrs = W.buckets.map(b => b.a);
    const c = hrs.map(t => hConn(X, t)); const tx = hrs.map(t => hTx(X, t)); const mem = hrs.map(t => hMem(X, t)); const tmp = hrs.map(t => hTemp(X, t));
    const dsNow = dsAt(Date.now() + 1); const monNow = monMB(X, Date.now() + 1); const cont = contentAt(Date.now() + 1);
    const n24 = X.list.filter(m => Date.parse(m.start) >= W.from).length; const failed24 = c.reduce((s, o) => s + o.failed, 0);
    const sh = shares(X, W).rows;
    return {
      connections: { v: pct(maxOf(c.map(o => o.max))), sub: `Max. usage · ${fmtNum(failed24)} failed attempts`, lv: failed24 ? 'crit' : lvConn(maxOf(c.map(o => o.max))), spark: c.map(o => o.max), sl: lvConn },
      datastore: { v: mbTxt(dsNow.g + dsNow.l), sub: `of ${mbTxt(ENT.ds)} · ${Object.keys(R().ds).length} data stores`, lv: lvEnt(ENT.ds)(dsNow.g + dsNow.l), spark: hrs.map(t => { const o = dsAt(t + HOUR); return o.g + o.l; }), sl: lvEnt(ENT.ds) },
      transactions: { v: minTxt(maxOf(tx.map(o => o.max))), sub: 'Max. duration', lv: lvTx(maxOf(tx.map(o => o.max))), spark: tx.map(o => o.max), sl: lvTx },
      monitoring: { v: mbTxt(monNow), sub: `of ${mbTxt(ENT.mon)} · ${fmtNum(n24)} message processing logs`, lv: lvEnt(ENT.mon)(monNow), spark: hrs.map(t => monMB(X, t + HOUR)), sl: lvEnt(ENT.mon) },
      memory: { v: fmtNum(n24), sub: 'messages · 0 memory exhaustion events', lv: mem.some(o => o.exh) ? 'crit' : 'ok', spark: mem.map(o => o.n), sl: () => 'ok', unit: '' },
      tempstorage: { v: mbTxt(maxOf(tmp.map(o => o.mb))), sub: `of ${mbTxt(ENT.temp)} recommended limit`, lv: lvEnt(ENT.temp)(maxOf(tmp.map(o => o.mb))), spark: tmp.map(o => o.mb), sl: lvEnt(ENT.temp) },
      content: { v: mbTxt(sumOf(cont.map(x => x.mb))), sub: `of ${mbTxt(ENT.content)} · ${cont.length} deployed artifact${cont.length === 1 ? '' : 's'}`, lv: lvEnt(ENT.content)(sumOf(cont.map(x => x.mb))), spark: hrs.map(t => sumOf(contentAt(t + HOUR).map(x => x.mb))), sl: lvEnt(ENT.content) },
      flows: { v: fmtNum(sh.length), sub: sh.length ? `Top: ${sh[0].d.name}` : 'No integration flows consumed resources', lv: 'ok', spark: null },
    };
  }
  const W24 = () => win({ time: 'day', shift: 0 });
  function spark(vals, lvf, W) {
    if (!vals) return '<div class="ins-spark empty"></div>'; const mx = Math.max(...vals, 0) || 1; const w = 4, gap = 2;
    return `<svg class="ins-spark chart" viewBox="0 0 ${vals.length * (w + gap)} 28" preserveAspectRatio="none">${vals.map((v, i) => { const h = Math.max(v ? 2 : 0, v / mx * 26); return `<rect x="${i * (w + gap)}" y="${28 - h}" width="${w}" height="${h}" rx="1" fill="${LV[lvf(v)][2]}" data-tip="<b>${esc(fmtH(W.buckets[i].a))}</b><br>${esc(String(+v.toFixed(4)))}"/>`; }).join('')}</svg>`;
  }
  const REC = {
    connections: ['Database connections', 'Check Transaction Handling of the top consuming integration flows: Required for JDBC holds a connection for the whole process. Use Not Required where the scenario allows it.'],
    datastore: ['Data store', 'Delete overdue entries that are no longer needed and shorten the expiration period of large data stores.'],
    transactions: ['Database transactions', 'Shorten long transactions: avoid calls to slow receivers inside a JDBC transaction.'],
    monitoring: ['Monitoring storage', 'Set the log level of the top flows to Info and fix the cause of failing messages.'],
    memory: ['Memory', 'Stream large payloads in scripts, reduce parallel splitter processing and the rate of incoming messages.'],
    tempstorage: ['Temporary storage', 'Process smaller messages and look for processing delays.'],
    content: ['Content size', 'Undeploy unused artifacts and remove unused resources from integration flows.'],
  };
  function recDlg(T) {
    const bad = Object.keys(REC).filter(k => T[k].lv !== 'ok');
    emit('recommendations', { res: bad });
    infoDlg('Recommendations', `<div class="ins-rec" id="insRecList">${bad.map(k => `<div class="ins-reci"><div>${lvTag(T[k].lv)} <b>${esc(REC[k][0])}</b>: ${esc(T[k].v)}</div><p>${esc(REC[k][1])}</p><a href="${k === 'content' ? P(k) : P(k, 'top')}" class="ins-recl">${k === 'content' ? 'Inspect content size' : 'Inspect top consumers'}</a></div>`).join('')}</div>`);
  }
  function overview(X) {
    const T = tilesData(X); const W = W24(); const bad = Object.values(T).some(t => t.lv !== 'ok');
    const tile = k => { const t = T[k]; return `<a class="ins-tile ${t.lv}" id="insT-${k}" href="${P(k)}"><div class="h">${I(RES[k].icon)}<b>${esc(RES[k].tile)}</b></div><div class="n"><span>${esc(t.v)}</span></div><div class="s">${k === 'flows' ? '' : lvTag(t.lv)}<span class="muted small">${esc(t.sub)}</span></div>${spark(t.spark, t.sl || (() => 'ok'), W)}<div class="f">Past 24 Hours</div></a>`; };
    const sec = (h, sub, keys) => `<section class="ins-sec"><h3>${esc(h)}</h3><p class="muted small">${esc(sub)}</p><div class="ins-tiles">${keys.map(tile).join('')}</div></section>`;
    const html = `<div class="is-page ins">${IS.objHead([['Monitor', null], ['Inspect', null]], 'Inspect', 'inspection', bad ? B('Recommendations', () => recDlg(T), 'Emphasized', 'id="insRec"') : '', 'Consumption of integration resources by your active integration flows')}
      <div class="ins-wrap">${learn('Every tenant has limited resources: database connections, data store space, memory, temporary storage and file space for deployed content. Inspect shows how your integration flows use them. Try it: deploy an integration flow whose integration process uses Transaction Handling <b>Required for JDBC</b> and has data store steps, send it a few messages quickly, and watch Connections turn critical. Then switch it to <b>Not Required</b>, redeploy and compare.', 'docs')}
      ${sec('Database Resources', 'Usage of the tenant database and its connection pool.', ['connections', 'datastore', 'transactions', 'monitoring'])}
      ${sec('System Resources', 'System memory and temporary files used by your integration flows.', ['memory', 'tempstorage'])}
      ${sec('Content Resources', 'File size of your deployed artifacts, and the flows with the highest consumption.', ['content', 'flows'])}</div></div>`;
    return { title: 'Inspect', html, after: () => emit('overview', { lv: Object.fromEntries(Object.entries(T).map(([k, t]) => [k, t.lv])) }) };
  }
  IS.inspectTiles = () => tilesData(data()); // used by tests and Show me demos

  /* ---------- filter wiring ---------- */
  function wireBar() {
    const u = UI();
    const on = (id, fn) => { const s = $('#' + id); if (s) s.addEventListener('change', e => { const o = (e.detail && e.detail.selectedOption) || s.selectedOption; fn(o ? o.getAttribute('value') : s.value); }); };
    on('insTime', v => { if (v === 'custom') { render(); setTimeout(customDlg, 30); return; } Object.assign(u, { time: v, shift: 0, sel: null }); emit('time', { time: v }); render(); });
    on('insAgg', v => { u.agg = v; render(); }); on('insSt', v => { u.st = v; render(); }); on('insDres', v => { u.dres = v; render(); }); on('insMsz', v => { u.msz = v; render(); }); on('insVis', v => { u.vis = v; render(); }); on('insFres', v => { u.fres = v; render(); });
    const top = $('#insTop'); if (top) top.addEventListener('change', () => { u.top = Math.max(1, Math.min(15, Math.round(+top.value || 6))); render(); });
  }

  /* ---------- route ---------- */
  IS.pages['monitor/inspect'] = ctx => {
    if (!IS.active('ci')) return `<div class="is-pad">${illus('NoData', 'Cloud Integration is not active', 'Inspect shows the resources used by Cloud Integration. Add the capability Build Integration Scenarios first (Home › Add Capabilities).')}</div>`;
    const [, , a, b] = ctx.parts; const X = data();
    if (!a) return overview(X);
    if (a === 'flow' && b) return flowPage(b, X);
    if (a === 'ds' && b) return dsPage(b, X);
    if (!RES[a]) { go(P()); return { html: '' }; }
    if (a === 'flows') return flowsPage(X);
    if (b === 'top' && a !== 'content') return topPage(a, X);
    return usage(a, X);
  };
})();
