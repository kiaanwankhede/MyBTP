/* Joule Studio, today's layout: Manage › Monitoring & Analytics of an agent.
   Monitoring has cards and three charts for a time range. Traces lists the runs and shows every step of one run.
   All figures come from the runs of the deployed agent. Practice traffic adds calls of other users, because a learner alone makes few of them.
   The evaluations are in jw-eval.js, the runs of workflows and extensions in jw-runs.js. */
'use strict';
window.JWO = (function () {
  const { g, icb, btn, I, emit } = JWG; const { open, lnk, tag, none, stamp, line } = JWP; const M = JWM; const { pages, view, dec, copyB, state, watched, deployB } = M; const enc = encodeURIComponent; const p2 = n => String(n).padStart(2, '0');

  /* ---------- runs of an asset, the newest first: {id, at, ok, ms, r (the full record)} ---------- */
  const SOURCES = { 'AI Agent': (s, a) => JWR.runsOf(s).filter(r => r.live && r.a === a.name).map(r => ({ id: r.id, at: r.at, ok: r.ok, ms: r.ms, r })) };
  const runsOf = (s, a) => (SOURCES[a.kind] ? SOURCES[a.kind](s, a) : []);

  /* ---------- the time range: a menu at the top right, the same one for all pages ---------- */
  const RANGES = [['h24', 'Last 24 Hours'], ['d7', 'Last 7 Days'], ['d14', 'Last 14 Days'], ['d30', 'Last 30 Days']]; const DAYS = { d7: 7, d14: 14, d30: 30 }; const range = { k: 'd7', from: '', to: '' }; const KEEP = 90;
  const day = (d, n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; const dateOf = t => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d); }; const short = d => `${p2(d.getMonth() + 1)}/${p2(d.getDate())}`;
  const rangeName = () => (range.k === 'own' ? `${short(dateOf(range.from))} to ${short(dateOf(range.to))}` : RANGES.find(q => q[0] === range.k)[1]);
  // the time range in equal parts {a, b, t}: hours when it is one day, otherwise days
  function parts() {
    const t = new Date(); const hours = (first, n) => Array.from({ length: n }, (_, i) => { const a = new Date(first.getTime() + i * 36e5); return { a, b: new Date(a.getTime() + 36e5), t: `${p2(a.getHours())}:00` }; });
    if (range.k === 'h24') return hours(new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours() - 23), 24);
    const first = range.k === 'own' ? dateOf(range.from) : day(t, 1 - DAYS[range.k]); const last = range.k === 'own' ? dateOf(range.to) : day(t); if (+first === +last) return hours(first, 24);
    const l = []; for (let d = first; d <= last; d = day(d, 1)) l.push({ a: d, b: day(d, 1), t: short(d) }); return l;
  }
  const inside = (l, P) => l.filter(r => { const t = new Date(r.at); return t >= P[0].a && t < P[P.length - 1].b; });
  function ownRange() {
    const t = new Date(); form({ title: 'Custom Range', size: 'sm', submit: 'Apply', fields: [{ name: 'from', label: 'From', type: 'date', req: true, value: range.from || iso(day(t, -13)), validate: v => (dateOf(v) > t ? 'This day is in the future' : dateOf(v) < day(t, -KEEP) ? `Traces are kept for ${KEEP} days` : '') }, { name: 'to', label: 'To', type: 'date', req: true, value: range.to || iso(t), validate: (v, x) => (x.from && dateOf(v) < dateOf(x.from) ? 'The last day is before the first one' : '') }],
      onSubmit: v => { Object.assign(range, { k: 'own', from: v.from, to: v.to }); render(); } });
  }
  const rangeB = () => btn(rangeName(), el => showMenu(el, [...RANGES.map(([k, l]) => ({ label: l, icon: k === range.k ? 'accept' : '', fn: () => { range.k = k; render(); } })), null, { label: 'Custom Range…', icon: range.k === 'own' ? 'accept' : '', fn: ownRange }]), { id: 'jwmRange', icon: 'calendar', menu: 1, ghost: 1 }) + icb('jwmRef', I('refresh'), 'Refresh', () => render());

  /* ---------- figures ---------- */
  // percentile between the two nearest values, so that P90 and P99 differ with few calls too
  const pct = (l, p) => { const q = l.map(r => r.ms).sort((x, y) => x - y); if (!q.length) return null; const i = p * (q.length - 1); const k = Math.floor(i); return Math.round(q[k] + ((q[k + 1] === undefined ? q[k] : q[k + 1]) - q[k]) * (i - k)); }; const bad = l => l.filter(r => !r.ok).length; const rate = l => (l.length ? bad(l) / l.length * 100 : null); const mean = l => (l.length ? l.reduce((t, r) => t + r.ms, 0) / l.length : null);
  const sec = ms => (ms === null ? '--' : `${fmtNum(ms / 1000, 1)} s`); const percent = v => (v === null ? '--' : `${fmtNum(v, v % 1 ? 1 : 0)}%`); const s2 = ms => (ms === null ? null : Math.round(ms / 10) / 100);
  // the top of an axis with four equal parts
  const top = v => { const p = Math.pow(10, Math.floor(Math.log10(v || 1))); return ([1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10].find(q => q * p >= v * 1.02) || 10) * p; };
  const kpis = l => `<div class="jw-kpis jwm-kp">${l.map(([t, v, sub, c]) => `<div class="jw-kpi" data-k="${esc(t)}"><small>${esc(t)}</small><div class="${c || ''}">${v}</div><small>${sub}</small></div>`).join('')}</div>`;
  // draws with the width that the page has, and again when the width changes: chat or list opened, window made smaller
  let eye = null; const fit = (el, draw) => { if (eye) eye.disconnect(); if (!el) return; let w = 0; const go1 = () => { const n = Math.round(el.clientWidth); if (!n || Math.abs(n - w) < 8) return; w = n; draw(n); }; go1(); eye = new ResizeObserver(go1); eye.observe(el); };

  /* ---------- the frame of the three tabs ---------- */
  const TABS = [['monitoring', 'Monitoring'], ['evaluations', 'Evaluations'], ['traces', 'Traces']];
  const tabs = (s, a, on) => `<span class="jwg-seg" id="jwmTabs" role="tablist">${TABS.map(([k, l]) => `<a role="tab" tabindex="0" data-k="${k}" aria-selected="${k === on}" class="${k === on ? 'on' : ''}" data-cb="${cb(() => open(s, `manage/${k}/${enc(a.name)}`))}">${l}</a>`).join('')}</span>`;
  // the agent of the page. Other assets have runs, but no such pages
  function agentAt(s, rest) {
    const l = watched(s); const n = dec(rest[0] || ''); const a = n ? l.find(q => q.name === n) : l.find(q => q.kind === 'AI Agent'); if (a && a.kind === 'AI Agent') return { a };
    return { page: { title: n || 'Monitoring & Analytics', html: a ? none('Not available for this asset', 'Monitoring, evaluations and traces exist for agents only. This asset has a list of its runs.', 'NoData', btn('Show Runs', () => open(s, M.monitor(a)))) : none('No such agent', 'This solution has no agent with this name. Choose an asset on the left.', 'PageNotFound') } };
  }
  const frame = (s, a, on, o) => Object.assign({ title: a.name, sub: tabs(s, a, on), act: rangeB() }, o);
  const nothing = (s, all, act = '') => (all.length ? none('No traces in this time range', 'Choose a longer time range at the top right.', 'NoFilterResults') : JWL.current(s) ? none('No traces yet', 'Talk to the agent, for example on the page Try. Every answer becomes a trace.', 'NoChartData', `${btn('Try', () => open(s, 'manage/try'), { id: 'jwmGoTry' })}${act}`) : none('Nothing is deployed', 'Traces come from the deployed agent. Deploy the solution first.', 'NoData', s.phase >= 5 ? deployB(s, 'jwmDeploy') : ''));

  /* ---------- practice traffic: 40 calls that other users could have sent in the last 14 days ----------
     The deployed agent really answers them, only their time is moved. On one working day the backend does not answer in time,
     so that the charts and the traces have something to find */
  const making = new Set(); const VALUES = { customerName: () => [...new Set(JWB.ORDERS.map(o => o[2]))], salesOrder: () => JWB.ORDERS.map(o => o[0]), businessPartner: () => JWB.ORDERS.map(o => o[1]), product: () => JWB.ORDERS.map(o => o[3]), supplierInvoice: () => JWB.INV.map(v => v.supplierInvoice), purchaseOrder: () => JWB.INV.map(v => v.purchaseOrder) };
  // questions that make the agent use its tools, in many variants
  function questions(s) {
    const T = JWR.tools(s, true).filter(t => !t.write); const l = []; if (T.some(t => t.sim)) l.push(...JWD.P[JWR.P(s).prof].prompts);
    T.filter(t => !t.sim).forEach(t => { const need = (t.schema || {}).required || []; const e = JWR.example(t); const k = need.find(q => VALUES[q]); const own = k && JWR.sample(t.schema.properties[k]); if (k) VALUES[k]().forEach((v, i) => l.push([own && e.includes(own) ? `${e.replace(own, v)}.` : `${e} ${v}.`, ...(/name$/i.test(k) ? [`Which orders does ${v} have?`, `Find the orders of ${v}`] : [`Show me ${v}`, `Can you check ${v} for me?`])][i % 3])); else l.push(`${e}.`); });
    // questions of different tools take turns
    return l.map((t, i) => [i * 5 % Math.max(1, l.length) + i / 1000, t]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  }
  const FAULT = { isError: true, status: 504, message: 'Gateway time-out: SAP S/4HANA did not answer within 30 seconds', description: 'Please try again later.', ms: 30000 };
  async function traffic(s, a) {
    if (making.has(s.id)) return; making.add(s.id); render(); const ask = questions(s); const other = ['What can you do for me?', 'Write a poem about the sea.', 'Hello!']; const today = day(new Date()); const work = n => ![0, 6].includes(day(today, -n).getDay()); const badDay = [3, 4, 5, 6].find(work); const plan = [];
    // working days get more calls than a weekend, the bad day gets six
    const free = Array.from({ length: 13 }, (_, i) => i + 1).filter(n => n !== badDay); const quiet = free.filter(n => !work(n)); const busy = free.filter(work); quiet.forEach(n => plan.push(n)); for (let i = 0; plan.length < 34; i++) plan.push(busy[i % busy.length]); for (let i = 0; i < 6; i++) plan.push(badDay);
    const into = []; const pick = (l, i) => l[i % l.length]; let q = Math.floor(Math.random() * 7); let failed = 0; const at = plan.map(n => { const d = day(today, -n); d.setHours(8 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 60), Math.floor(Math.random() * 60)); return { n, d }; }).sort((x, y) => x.d - y.d);
    try {
      let mem = null;
      for (let i = 0; i < at.length; i++) {
        const { n, d } = at[i]; const sick = n === badDay && failed < 4 && ask.length > 0; const thanks = mem && !sick && i % 6 === 5; if (!thanks) mem = {}; const text = thanks ? 'Thank you!' : ask.length && (sick || i % 8 !== 7) ? pick(ask, q++) : pick(other, i >> 3); if (thanks) d.setTime(new Date(into[into.length - 1].at).getTime() + 45000);
        const r = await JWR.ask(s, text, { live: true, fast: true, quiet: true, mem, where: 'practice', into, when: d.toISOString(), pace: 0.75 * Math.pow(2.2, Math.random()), fault: sick ? () => FAULT : null }); r.run.sim = 1; r.run.ver = ''; if (!r.ok) failed++; (r.run.spans || []).forEach(x => ['in', 'out'].forEach(k => { if (x[k] && x[k].length > 500) x[k] = `${x[k].slice(0, 500)}\n…`; }));
      }
      s.aruns = JWR.runsOf(s).concat(into).sort((x, y) => y.at.localeCompare(x.at)); JWR.trim(s.aruns); if (range.k !== 'd30') range.k = 'd14'; save(); emit('jw-watch', { sol: s.name, act: 'traffic', n: into.length, failed }); toast(`${into.length} practice calls added. The time range is now: ${rangeName()}`);
    } finally { making.delete(s.id); render(); }
  }
  const calls = (s, a, all) => { const n = all.filter(r => r.r.sim).length; const b = making.has(s.id); if (!n && !JWL.current(s)) return ''; return `<div class="jwp-msg jwm-pr" id="jwmPr">${I('lab')}<span>${n ? `<b>Practice traffic:</b> MyBTP made ${plural(n, 'trace')} of this agent with calls of invented users.` : '<b>Practice traffic:</b> here you are the only user of your agent. MyBTP can add 40 calls of other users over the last two weeks, with one bad day that you can investigate.'}</span>${n ? btn('Remove', () => { s.aruns = JWR.runsOf(s).filter(r => !r.sim); save(); toast('The practice traffic is removed'); render(); }, { id: 'jwmPrDel', ghost: 1 }) : btn(b ? 'Adding…' : 'Add Practice Traffic', () => traffic(s, a), { id: 'jwmPrAdd', ghost: 1, off: b })}</div>`; };

  /* ---------- Monitoring ---------- */
  const READ = `<ul class="jwm-read"><li><b>More errors, the same number of calls:</b> something in the agent changed, for example its configuration or its model.</li><li><b>Errors and calls rise together:</b> the agent may reach a limit under load.</li><li><b>Errors on one day only:</b> a system that the agent calls had a problem on that day.</li><li><b>Errors from one day on:</b> compare that day with your deployment history.</li><li><b>P50, P90 and P99:</b> half of the calls were faster than P50, 90 of 100 were faster than P90, 99 of 100 faster than P99. When P99 moves away from P50, a few calls take much longer: often a slow tool, or a model with a long input.</li></ul>`;
  pages.monitoring = (s, rest) => {
    const { a, page } = agentAt(s, rest); if (!a) return page; const all = runsOf(s, a); const P = parts(); const l = inside(all, P); const key = `${s.id}|read|mon`;
    const cards = () => kpis([['Error Rate', percent(rate(l)), `${bad(l)} of ${plural(l.length, 'trace')}`, l.length ? (bad(l) ? 'neg' : 'pos') : ''], ['Avg. Latency', sec(mean(l)), 'from the message to the answer'], ['Traces', String(l.length), esc(rangeName().toLowerCase())]]);
    const charts = w => {
      const cell = P.map(p => l.filter(r => { const t = new Date(r.at); return t >= p.a && t < p.b; })); const labels = P.map(p => p.t); const two = w > 860; const wide = Math.max(260, w - 34); const half = two ? Math.max(260, Math.floor((w - 16) / 2) - 34) : wide; const o = { labels, xName: P.length === 24 && P[0].b - P[0].a === 36e5 ? 'Hour' : 'Day', height: 210 }; const errors = cell.map(rate); const slow = [['P50', 0.5], ['P90', 0.9], ['P99', 0.99]].map(([name, p]) => ({ name, values: cell.map(c => s2(pct(c, p))) }));
      const card = (k, t, sub, html, cls = '') => `<section class="jwm-ch ${cls}" data-k="${k}"><h4>${t}</h4><p class="jw-small">${sub}</p>${html}</section>`;
      return `<div class="jwm-chs ${two ? 'two' : ''}">${card('count', 'Trace Count', 'Calls of the agent, successful and with an error', columnChart({ ...o, width: wide, key: 'jwm-count', title: 'Trace Count', stacked: true, int: true, series: [{ name: 'Successful', values: cell.map(c => c.length - bad(c)), color: '#168eff' }, { name: 'Error', values: cell.map(bad), color: '#d3203a' }] }), 'full')}
        ${card('rate', 'Trace Error Rate', 'Calls that ended with an error, in percent', lineChart({ ...o, width: half, key: 'jwm-rate', title: 'Trace Error Rate', unit: '%', dots: true, noEnd: true, ymax: errors.some(v => v > 10) ? 100 : 10, series: [{ name: 'Error rate', values: errors, color: '#d3203a' }] }))}${card('lat', 'Trace Latency', 'Seconds from the message to the answer', lineChart({ ...o, width: half, key: 'jwm-lat', title: 'Trace Latency', unit: 's', dots: true, noEnd: true, ymax: top(Math.max(...slow[2].values)), series: slow }))}</div>`;
    };
    const deps = (s.deploys || []).filter(d => { const t = new Date(d.at); return t >= P[0].a && t < P[P.length - 1].b; }).slice(0, 6); const how = () => line(key, 'hint', 'How to read these charts', '', '', () => READ, () => JWP.again(draw));
    const draw = () => `<div class="jwp-pad jwm-w">${l.length ? `${cards()}<div id="jwmCh"></div>${deps.length ? `<h3 class="jwp-h">Deployments in This Time Range</h3><ul class="jwm-dl">${deps.map(d => `<li>${lnk(`Deployment ${d.no}`, () => { g.open[`${s.id}|dep|${d.no}`] = true; open(s, 'manage/history'); })} <span class="mono">v${esc(d.ver || '1.0.0')}</span> <span class="jw-small">${stamp(d.at)}</span> ${state(M.word(d))}</li>`).join('')}</ul>` : ''}${how()}` : nothing(s, all)}${calls(s, a, all)}</div>`;
    return frame(s, a, 'monitoring', { html: draw(), after: () => fit($('#jwmCh'), w => { $('#jwmCh').innerHTML = charts(w); }) });
  };

  /* ---------- Traces ---------- */
  const WHERE = { try: 'Try', conv: 'Conversations', joule: 'Joule', jl: 'Joule Studio CLI', practice: 'Practice traffic', eval: 'Evaluation' }; const word = r => (r.ok ? 'Successful' : 'Error');
  const hit = (r, q) => !q || `${r.id} ${r.r.ctx || ''} ${r.r.text} ${r.r.reply} ${(r.r.tools || []).join(' ')} ${r.r.model || ''}`.toLowerCase().includes(q);
  pages.traces = (s, rest) => {
    const { a, page } = agentAt(s, rest); if (!a) return page; if (rest[1]) return one(s, a, dec(rest[1])); const all = runsOf(s, a); const P = parts(); const l = inside(all, P); const v = view(s, `tr|${a.name}`, { q: '', st: '', n: 25 });
    const row = r => `<tr tabindex="0" data-id="${r.id}" class="${r.ok ? '' : 'bad'}" data-cb="${cb(() => open(s, `manage/traces/${enc(a.name)}/${r.id}`))}"><td class="mono" title="${r.id}">${r.id.slice(0, 8)}…</td><td>${stamp(r.at)}</td><td class="jwm-tx"><span title="${esc(r.r.text)}">${esc(r.r.text)}</span><small>${stamp(r.at)} · ${sec(r.ms)}</small></td><td>${state(word(r))}</td><td>${sec(r.ms)}</td><td>${(r.r.tools || []).length}</td></tr>`;
    const rows = redraw => {
      const q = v.q.trim().toLowerCase(); const f = r => hit(r, q) && (!v.st || word(r) === v.st); const m = l.filter(f); const out = m.length || !q ? [] : all.filter(f); if (!m.length) return out.length ? `<p class="jw-small jwp-no">Nothing in this time range, but ${plural(out.length, 'trace')} outside of it. ${lnk('Show', () => { const t = out.map(r => new Date(r.at)).sort((x, y) => x - y); Object.assign(range, { k: 'own', from: iso(t[0]), to: iso(t[t.length - 1]) }); render(); })}</p>` : M.NOFIT;
      return `<table class="jw-tbl full jwm-tr" id="jwmTr"><thead><tr><th>Trace ID</th><th>Start Time</th><th>Message</th><th>Status</th><th>Latency</th><th>Tool Calls</th></tr></thead><tbody>${m.slice(0, v.n).map(row).join('')}</tbody></table>${m.length > v.n ? lnk(`Show more (${m.length - v.n})`, () => { v.n += 25; redraw(); }) : ''}`;
    };
    const html = `<div class="jwp-pad jwm-w">${l.length || (all.length && v.q) ? `${kpis([['Count', String(l.length), 'calls of the agent'], ['Error Rate', percent(rate(l)), `${bad(l)} of ${plural(l.length, 'trace')}`, bad(l) ? 'neg' : 'pos'], ['Latency (P90)', sec(pct(l, 0.9)), '90 of 100 calls were faster']])}${M.listPage(v, 'Search agent traces', [['', 'All Statuses'], ['Successful', 'Successful'], ['Error', 'Error']], rows).replace('jwp-pad', 'jwm-lp')}` : nothing(s, all)}${calls(s, a, all)}</div>`;
    return frame(s, a, 'traces', { html });
  };
  // one trace: what was asked and answered, the facts, and every step with its input and output
  function one(s, a, id) {
    const r = runsOf(s, a).find(q => q.id === id); const back = lnk(`${I('navigation-left-arrow')} All Traces`, () => open(s, `manage/traces/${enc(a.name)}`), 'jwm-back', 'id="jwmBack"'); if (!r) return frame(s, a, 'traces', { act: '', html: `<div class="jwp-pad jwm-w">${back}${none('This trace is not kept any more', 'MyBTP keeps the newest 120 traces of an agent.', 'PageNotFound')}</div>` });
    const x = r.r; const fail = (x.spans || []).filter(q => !q.ok && q.p).pop(); const key = `trace|${r.id}`; if (!g.tr[key]) g.tr[key] = { v: 'Traces', q: '', fmt: 'Formatted Text', run: r.id, sp: fail ? fail.id : '' }; const c = JWR.conf(s, true); const chat = runsOf(s, a).filter(q => q.r.ctx && q.r.ctx === x.ctx).length; let why = ''; if (fail) { try { why = JSON.parse(fail.out).message; } catch (e) { why = fail.out; } }
    const list = [['Trace ID', `<span class="mono">${esc(r.id)}</span> ${copyB(r.id, 'Copy the trace ID')}`], ['Start Time', (t => `${stamp(t).split(',')[0]}, ${new Date(t).toLocaleTimeString('en-GB')}`)(new Date(new Date(r.at).getTime() - r.ms).toISOString())], ['Duration', sec(r.ms)], ['Called From', esc(WHERE[x.where] || x.where)], ['Session', x.ctx ? `<span class="mono">${esc(x.ctx)}</span> ${chat > 1 ? lnk(`${chat} traces`, () => { view(s, `tr|${a.name}`, { q: '', st: '', n: 25 }).q = x.ctx; open(s, `manage/traces/${enc(a.name)}`); }) : ''}` : '--'], ['Version', x.ver ? `<span class="mono">${esc(x.ver)}</span>` : '--'], ['Model', esc(x.model || c.model)], ['Tokens', `${fmtNum(x.tin || 0)} in, ${fmtNum(x.tout || 0)} out`], ['Tool Calls', esc((x.tools || []).join(', ')) || 'none']];
    return frame(s, a, 'traces', { act: '', html: `<div class="jwp-pad jwm-w">${back}<h3 class="jwp-h jwm-th">Trace <span class="mono">${r.id.slice(0, 8)}</span> ${state(word(r))}${x.sim ? tag('practice traffic', 'line', 'MyBTP made this call. The agent answered it') : ''}</h3>
      ${r.ok ? '' : `<div class="jwp-msg jwm-bad">${I('error')}<span>${fail ? `The step <b>${esc(fail.n)}</b> failed after ${JWA.time(fail.ms)}: ${esc(why)}` : 'The agent could not answer.'}</span></div>`}
      <div class="jwm-qa"><div><b>User</b><p>${esc(x.text)}</p></div><div><b>Agent</b><div class="jw-md">${JW.md(x.reply || '')}</div></div></div>${kv(list)}<h3 class="jwp-h">Steps</h3><div class="jwm-tv">${JWP.traces([x], key, { one: 1, title: 'Execution' })}</div></div>` });
  }

  Object.assign(JWM, { runsOf }); return { SOURCES, runsOf, range, RANGES, rangeName, rangeB, parts, inside, pct, bad, rate, mean, sec, percent, kpis, fit, tabs, agentAt, frame, nothing, traffic, calls, WHERE, word, day, iso, dateOf, short, KEEP };
})();
