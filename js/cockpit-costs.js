/* BTP Cockpit: Costs and Usage (global account), Usage Analytics (subaccount and directory), Budgets.
   From SAP Help: Monitoring Usage and Consumption Costs in Your Global Account (Overview, Billing, Usage and Budgets
   tabs), Managing Budgets in Your Global Account, View Subaccount Usage Analytics, View Directory Usage Analytics.
   All amounts are made up by a fixed formula from what each subaccount really has in this dummy, so they stay the
   same between visits and change when you add instances or subscriptions. Prices are not SAP prices. */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const SA = id => S.subaccounts.find(s => s.id === id);
  const DIR = id => S.directories.find(d => d.id === id);
  const iconBtn = (icon, tip, fn) => `<ui5-button icon="${icon}" design="Transparent" tooltip="${esc(tip)}" data-cb="${cb(fn)}"></ui5-button>`;
  const actBtn = items => `<ui5-button icon="overflow" design="Transparent" tooltip="Actions" data-menu="1" data-cb="${cb(el => showMenu(el, items))}"></ui5-button>`;
  const UI = { sel: null, accSel: null, viewBy: 'price', bdMode: 'plans', distMode: 'month', bdAll: false, forecast: false, collapsed: {}, uaSel: [], uaPeriod: 12, uaSvc: '', uaPlan: '', uaChart: 'column', daView: 'svc' };

  /* ---------- months: the last 12, the current one is estimated ---------- */
  const TODAY = new Date();
  const MONTHS = Array.from({ length: 12 }, (_, i) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en-US', { month: 'short' }) + ' ' + String(d.getFullYear()).slice(2), long: d.toLocaleString('en-US', { month: 'long', year: 'numeric' }) }; });
  const EST = 11; const CUR = MONTHS[11].key;
  const monthIdx = k => MONTHS.findIndex(m => m.key === k);

  /* ---------- price list of the dummy (EUR per unit) ---------- */
  const P = {
    'aicore:extended': ['Capacity Units', 'CU', 1.3, 180], 'aicore:standard': ['Capacity Units', 'CU', 1.3, 60], 'aicore:free': ['Capacity Units', 'CU', 0, 20],
    'hana-cloud:hana': ['Capacity Units', 'CU', 0.95, 420], 'hana-cloud:hana-free': ['Capacity Units', 'CU', 0, 30], 'hana-cloud:relational-data-lake': ['Capacity Units', 'CU', 0.95, 100], 'hana-cloud:tools': ['Active Users', 'Users', 0, 2],
    'cloudfoundry:MEMORY': ['GB Memory', 'GB-hours', 0.1, 380], 'kymaruntime:aws': ['Capacity Units', 'CU', 0.27, 600], 'kymaruntime:azure': ['Capacity Units', 'CU', 0.27, 600], 'kymaruntime:gcp': ['Capacity Units', 'CU', 0.27, 600],
    'abap:standard': ['ABAP Compute Unit Hours', 'ACU-hours', 0.42, 720], 'abap:free': ['ABAP Compute Unit Hours', 'ACU-hours', 0, 100],
    'objectstore:standard': ['Storage', 'GB', 0.3, 80], 'document-information-extraction:blocks_of_100': ['Pages', 'Blocks of 100', 9, 12], 'document-information-extraction:default': ['Active Users', 'Users', 0, 3],
    'process-automation:build-default': ['Active Users', 'Users', 18, 6], 'process-automation:standard': ['API Calls', 'Calls', 0.002, 8000], 'sap-build-apps:build-default': ['Active Users', 'Users', 18, 4],
    'build-workzone-standard:standard': ['Active Users', 'Users', 1.1, 25], 'sapappstudio:standard-edition': ['Active Users', 'Users', 25, 3], 'sapappstudio:build-default': ['Active Users', 'Users', 25, 3],
    'ai-launchpad:standard': ['Active Users', 'Users', 15, 3], 'integrationsuite:enterprise_agreement': ['Messages', 'Blocks of 10,000', 4.5, 30], 'build-code:standard': ['Active Users', 'Users', 30, 3],
    'automation-pilot:standard': ['Execution Time', 'Hours', 0.5, 20], 'destination:lite': ['API Calls', 'Calls', 0, 1500], 'xsuaa:application': ['Tokens Issued', 'Tokens', 0, 9000],
    'connectivity:lite': ['Data Transferred', 'MB', 0, 120], 'html5-apps-repo:app-host': ['Storage', 'MB', 0, 15], 'alm-ts:lite': ['Transport Requests', 'Requests', 0, 12], 'print:receiver': ['Print Documents', 'Documents', 0, 40],
    'joule:foundation': ['Active Users', 'Users', 0, 6], 'document-translation:default': ['Characters', 'Million characters', 12, 2], 'identity:default': ['Active Users', 'Users', 0.25, 40] };
  const priceOf = (t, p) => { const x = P[`${t}:${p}`]; if (x) return { metric: x[0], unit: x[1], price: x[2], base: x[3] }; if (t === 'postgresql-db') return { metric: 'Capacity Units', unit: 'CU', price: 0.25, base: 300 }; return { metric: 'Usage', unit: 'Units', price: 0, base: 5 }; };
  const rnd = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  const SEEDED = ['sa-ai', 'sa-build', 'sa-lv-dev', 'sa-lv-test'];
  const startIdx = sa => { if (SEEDED.includes(sa.id)) return 0; const k = String(sa.created || '').slice(0, 7); const i = monthIdx(k); return i < 0 ? (k < MONTHS[0].key ? 0 : 12) : i; };

  /* every usage line: one per subaccount and service plan, 12 monthly quantities */
  let cacheKey = ''; let cache = null;
  function lines() {
    const key = JSON.stringify(S.subaccounts.map(s => [s.id, s.name, s.subs.map(x => x.svc + x.plan), s.insts.map(i => i.svc + i.plan), s.cf && s.cf.memory, s.dir, s.labels]));
    if (key === cacheKey && cache) return cache;
    const out = [];
    S.subaccounts.forEach(sa => {
      const st = startIdx(sa); const add = (t, p, mult, space) => {
        const pr = priceOf(t, p); const q = MONTHS.map((m, i) => { if (i < st) return 0; const r = rnd(sa.id + t + p + m.key + (space || '')); const grow = 0.75 + 0.25 * (i - st) / Math.max(1, 11 - st); let v = pr.base * mult * (0.7 + 0.6 * r) * grow; if (i === EST) v *= Math.min(1, TODAY.getDate() / 30 + 0.05); return pr.unit === 'Users' || pr.unit === 'Requests' || pr.unit === 'Documents' ? Math.round(v) : Math.round(v * 10) / 10; });
        out.push({ sa, t, p, space: space || '', ...pr, q }); };
      const seen = new Set();
      sa.insts.forEach(i => { const k = i.svc + ':' + i.plan; if (seen.has(k + i.space)) return; seen.add(k + i.space); const n = sa.insts.filter(x => x.svc === i.svc && x.plan === i.plan && x.space === i.space).length; add(i.svc, i.plan, n, i.env === 'Cloud Foundry' ? i.space : ''); });
      sa.subs.forEach(x => { if (!seen.has(x.svc + ':' + x.plan)) { seen.add(x.svc + ':' + x.plan); add(x.svc, x.plan, 1); } });
      if (sa.cf) { const gb = Math.max(1, (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY') || {}).qty || 1); const spaces = sa.cf.spaces.length ? sa.cf.spaces : [{ name: 'dev' }]; spaces.forEach(sp => { add('cloudfoundry', 'MEMORY', gb / spaces.length, sp.name); }); }
      ['destination:lite', 'xsuaa:application'].forEach(k => { const [t, p] = k.split(':'); if (sa.ents.some(e => e.svc === t && e.plan === p) && !seen.has(k)) add(t, p, 1); });
    });
    // services that SAP bills for the whole global account only
    const ga = { id: 'GA', name: 'REPORTED-AT-GLOBAL-ACCOUNT-LEVEL', region: '', labels: [], created: S.ga.created };
    out.push({ sa: ga, t: 'identity', p: 'default', space: '', ...priceOf('identity', 'default'), q: MONTHS.map((m, i) => i === EST ? Math.round(40 * (TODAY.getDate() / 30 + 0.05)) : Math.round(38 + 6 * rnd('ga' + m.key))) });
    cache = out.map(l => ({ ...l, cost: l.q.map(v => Math.round(v * l.price * 100) / 100) })); cacheKey = key; return cache;
  }
  const sum = a => a.reduce((x, y) => x + y, 0);
  const plusArr = (a, b) => a.map((v, i) => v + (b[i] || 0));
  const zero = () => MONTHS.map(() => 0);
  const planName = l => `${svc(l.t).name} - ${l.p}`;
  const pathNames = sa => { const out = []; let d = sa.dir ? DIR(sa.dir) : null; while (d) { out.unshift(d); d = d.parent ? DIR(d.parent) : null; } return out; };
  C.costLines = lines; C.costMonths = () => MONTHS;

  /* SAP AI Core usage in detail (SAP Help "Metering and Pricing for SAP AI Core"): the export splits it by application (the model of the
     generative AI hub) and by instance (the resource group). The shares are made up; together they give the line of that month. */
  const APPS = [['gpt-5.4', .3], ['gpt-5-mini', .22], ['gemini-3.5-flash', .2], ['anthropic--claude-4.6-sonnet', .17], ['text-embedding-3-small', .11]];
  function split(l, i) {
    if (l.t !== 'aicore' || l.p !== 'extended' || !(l.q[i] > 0)) return [];
    const rgs = (((S.ai || {}).rgs) || [{ id: 'default' }]).filter(r => !r.created || String(r.created).slice(0, 7) <= MONTHS[i].key).map(r => r.id);
    const w = APPS.map(([a, x]) => [a, x * (0.5 + rnd(`app${l.sa.id}${a}${MONTHS[i].key}`))]).sort((a, b) => b[1] - a[1]); if (w[0][1] < w[1][1] * 1.25) w[0][1] = w[1][1] * 1.25; // one clear leader
    const parts = w.flatMap(([a, x]) => rgs.map((rg, k) => [a, rg, x * (k ? 0.35 : 1) * (0.8 + 0.4 * rnd(`rg${rg}${a}${MONTHS[i].key}`))]));
    const sumA = {}; parts.forEach(x => { sumA[x[0]] = (sumA[x[0]] || 0) + x[2]; }); parts.forEach(x => { x[2] = x[2] / sumA[x[0]] * w.find(y => y[0] === x[0])[1]; }); // keep the ranking of the models
    const tot = sum(parts.map(x => x[2])); let left = l.q[i];
    return parts.map(([app, rg, x], k) => { const q = k === parts.length - 1 ? Math.round(left * 10) / 10 : Math.round(l.q[i] * x / tot * 10) / 10; left -= q; return { app, rg, q, cost: Math.round(q * l.price * 100) / 100 }; }).filter(x => x.q > 0);
  }
  C.aicoreSplit = split;

  /* cloud credits of the CPEA contract */
  function credits() { if (!S.ga.credits) S.ga.credits = { total: 15000, start: MONTHS[0].key, end: MONTHS[11].key }; return S.ga.credits; }
  /* budgets: upgrade the old shape once */
  function budgets() {
    S.ga.budgets = (S.ga.budgets || []).map(b => b.id ? b : { id: guid(), name: b.name, desc: '', type: b.type || 'Cost', amount: b.amount, scopeSa: [], scopePlans: [], start: (b.start || MONTHS[0].key) + (String(b.start).length === 7 ? '-01' : ''), end: b.end ? (String(b.end).length === 7 ? b.end + '-28' : b.end) : '', thresholds: (b.thresholds || []).slice(0, 3), email: true, created: now() });
    return S.ga.budgets;
  }
  const todayIso = () => new Date().toISOString().slice(0, 10);
  const isActive = b => !b.end || b.end >= todayIso();
  const budgetLines = b => lines().filter(l => (!b.scopeSa.length || b.scopeSa.includes(l.sa.id)) && (!b.scopePlans.length || b.scopePlans.includes(`${l.t}:${l.p}`)));
  const budgetSeries = b => budgetLines(b).reduce((a, l) => plusArr(a, b.type === 'Cost' ? l.cost : l.q), zero());
  function checkBudgets() {
    budgets().filter(isActive).forEach(b => { const spent = budgetSeries(b)[EST]; b.fired = b.fired || {};
      b.thresholds.forEach(t => { const k = `${CUR}:${t}`; if (spent >= b.amount * t / 100 && !b.fired[k]) { b.fired[k] = true; if (b.email !== false) C.notify(`Budget ${b.name}: ${t}% reached`, `Estimated ${b.type === 'Cost' ? 'costs' : 'charged usage'} this month: ${b.type === 'Cost' ? '€' : ''}${fmtNum(spent, 2)} of ${b.type === 'Cost' ? '€' : ''}${fmtNum(b.amount, 2)}. An e-mail went to the global account administrators.`, t >= 100 ? 'High' : 'Medium'); } }); });
    save();
  }

  /* ======================= COSTS AND USAGE PAGE ======================= */
  const q = () => CTX.q;
  const link = (upd) => { const p = Object.assign({}, q(), upd); Object.keys(p).forEach(k => { if (p[k] === '' || p[k] == null) delete p[k]; }); return `${base}/ga/usage?${new URLSearchParams(p)}`; };
  C.GA.usage = ctx => {
    credits(); budgets(); checkBudgets();
    const cpea = /CPEA|Enterprise Agreement|Pay-As-You-Go/.test(S.ga.commercial);
    const tab = ctx.q.tab || (cpea ? 'overview' : 'usage');
    const tabList = cpea ? [{ id: 'overview', label: 'Overview' }, { id: 'billing', label: 'Billing' }, { id: 'usage', label: 'Usage' }, { id: 'budgets', label: 'Budgets' }] : [{ id: 'usage', label: 'Usage' }];
    const body = { overview, billing, usage: usageTab, budgets: budgetsTab }[tab] || overview;
    const r = body(ctx);
    return { html: head(cpea ? 'Costs and Usage' : 'Usage', btn('Bookmark', () => copy(location.href.replace(/#.*/, '') + link({})), 'ghost', 'icon="bookmark" tooltip="Copy a link to this tab and its filters"') + menuBtn('Export', [{ label: 'Export Current Tab', icon: 'excel-attachment', fn: () => exportTab(tab, ctx) }, { label: 'Custom', icon: 'action-settings', fn: customExport }]),
      `${esc(S.ga.commercial)} · Costs in EUR · Data until ${new Date().toLocaleDateString()} · Values of ${MONTHS[EST].long} are estimates`) +
      learn('Costs and usage are shown for the <b>global account</b>, the only billable entity; amounts per directory and subaccount are estimates. The current month is <b>estimated</b> until the monthly balance statement is generated (striped bars). Services billed only for the whole global account appear under <b>REPORTED-AT-GLOBAL-ACCOUNT-LEVEL</b>. All amounts here are invented.', 'docs') +
      tabs(tabList, tab, id => `${base}/ga/usage?tab=${id}`) + (r.html || r), after: r.after };
  };

  /* ---------- Overview tab ---------- */
  function overview() {
    const L = lines(); const total = L.reduce((a, l) => plusArr(a, l.cost), zero());
    const done = total.slice(0, EST); const nonZero = done.map((v, i) => ({ v, i })).filter(x => x.v > 0);
    const hi = nonZero.reduce((a, b) => b.v > a.v ? b : a, nonZero[0] || { v: 0, i: 0 }); const lo = nonZero.reduce((a, b) => b.v < a.v ? b : a, nonZero[0] || { v: 0, i: 0 });
    const avg = nonZero.length ? sum(nonZero.map(x => x.v)) / nonZero.length : 0;
    const day = TODAY.getDate(); const dim = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0).getDate(); const forecast = total[EST] / Math.max(1, day) * dim;
    const cr = credits(); const usedCr = sum(total); const remCr = cr.total - usedCr;
    const cum = total.reduce((a, v, i) => { a.push((a[i - 1] || 0) + v); return a; }, []);
    const fcMonths = Array.from({ length: 6 }, (_, i) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1 + i, 1); return d.toLocaleString('en-US', { month: 'short' }) + ' ' + String(d.getFullYear()).slice(2); });
    const trend = avg; const fcCum = UI.forecast ? fcMonths.map((_, i) => cum[EST] - total[EST] + forecast + trend * (i + 1)) : [];
    const overrun = UI.forecast && fcCum.length && fcCum[fcCum.length - 1] > cr.total;
    const kpi = (l, v, s) => `<div class="kpi"><div class="kpi-l">${esc(l)}</div><div class="kpi-v">€${fmtNum(v, 2)}</div>${s ? `<div class="kpi-s">${esc(s)}</div>` : ''}</div>`;
    const bySa = {}; const byPlan = {};
    L.forEach(l => { const k = l.sa.name; bySa[k] = bySa[k] || { m: 0, y: 0 }; bySa[k].m += l.cost[EST]; bySa[k].y += sum(l.cost); const pk = planName(l); byPlan[pk] = byPlan[pk] || { m: 0, y: 0 }; byPlan[pk].m += l.cost[EST]; byPlan[pk].y += sum(l.cost); });
    const src = UI.bdMode === 'plans' ? byPlan : bySa;
    const bd = Object.entries(src).map(([label, v]) => ({ label, value: v.y })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
    const distSrc = Object.entries(src).map(([label, v]) => ({ label, value: UI.distMode === 'month' ? v.m : v.y })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
    const distTot = sum(distSrc.map(x => x.value)) || 1; distSrc.forEach(x => { x.share = x.value / distTot * 100; });
    // recommendations, as described in SAP Help
    const recs = [];
    budgets().filter(isActive).forEach(b => { const s = budgetSeries(b)[EST]; const top = Math.max(0, ...b.thresholds.filter(t => s >= b.amount * t / 100)); if (top) recs.push(['alert', 'Budget Alerts', `Budget ${b.name} reached ${top}% this month. Review the costs in its scope.`, () => go(link({ tab: 'budgets' }))]); });
    if (!budgets().filter(isActive).length) recs.push(['money-bills', 'Budget Management', 'You have no active budget. Set one up to get alerts before costs grow.', () => go(link({ tab: 'budgets' }))]);
    if (budgets().some(b => !isActive(b))) recs.push(['money-bills', 'Budget Management', 'Some budgets have expired. Create them again as new budgets if you still need them.', () => go(link({ tab: 'budgets' }))]);
    if (cum[EST] - total[EST] + forecast > cr.total * 0.9) recs.push(['alert', 'Cloud Credit Monitoring', 'Your cloud credits are forecast to run out in this period. Overages are billed at list price.', null]);
    Object.entries(L.reduce((a, l) => { const k = planName(l); a[k] = a[k] || [0, 0]; a[k][0] += l.cost[EST - 1]; a[k][1] += l.cost[EST - 2]; return a; }, {})).forEach(([k, [m1, m2]]) => { if (m2 > 20 && m1 > m2 * 1.25) recs.push(['line-chart', 'Cost Spikes', `${k} rose ${fmtNum((m1 / m2 - 1) * 100, 0)}% from ${MONTHS[EST - 2].label} to ${MONTHS[EST - 1].label}.`, () => go(link({ tab: 'billing', q: k.split(' - ')[0] }))]); });
    return `<div class="ovgrid">
      <ui5-card class="ovcard wide"><ui5-card-header slot="header" title-text="Monthly Cost Summary" subtitle-text="Last 12 months, all regions"></ui5-card-header><div class="ovbody">
        <div class="kpis">${kpi('Estimated costs so far this month', total[EST], `${MONTHS[EST].long}, until day ${day}`)}${kpi('Forecasted total cost for current month', forecast)}${kpi('Total cost for previous month', total[EST - 1], MONTHS[EST - 1].long)}${kpi('Highest cost month', hi.v, MONTHS[hi.i].long)}${kpi('Lowest cost month', lo.v, MONTHS[lo.i].long)}${kpi('Average monthly cost', avg)}</div>
        ${columnChart({ key: 'ov-monthly', title: 'Monthly costs', labels: MONTHS.map(m => m.label), series: [{ name: 'Costs', values: total }], estFrom: EST, money: true, refs: [{ name: 'Average', value: avg }] })}</div></ui5-card>
      <ui5-card class="ovcard wide"><ui5-card-header slot="header" title-text="Cloud Platform Enterprise Agreement" subtitle-text="Cloud credits ${esc(MONTHS[0].long)} to ${esc(MONTHS[11].long)}"><div slot="action" class="row" style="gap:.5rem"><ui5-switch ${UI.forecast ? 'checked' : ''} data-chg="${cb(el => { UI.forecast = el.checked; render(); })}"></ui5-switch><span class="small">Show forecast</span></div></ui5-card-header><div class="ovbody">
        <div class="kpis">${kpi('Total cloud credits', cr.total)}${kpi('Used so far', usedCr, `${fmtNum(usedCr / cr.total * 100, 1)}%`)}${kpi('Remaining', remCr)}</div>
        <ui5-progress-indicator value="${Math.min(100, Math.round(usedCr / cr.total * 100))}" value-state="${usedCr > cr.total ? 'Negative' : usedCr > cr.total * 0.8 ? 'Critical' : 'Positive'}" display-value="${fmtNum(usedCr / cr.total * 100, 0)}% of cloud credits used"></ui5-progress-indicator>
        ${overrun ? '<ui5-message-strip design="Critical" hide-close-button style="margin-top:.5rem">At this rate the cloud credits run out before the period ends. Contact SAP if you need more; overages are billed at list price.</ui5-message-strip>' : ''}
        ${lineChart({ key: 'ov-credits', title: 'Cumulative cloud credit usage', labels: [...MONTHS.map(m => m.label), ...(UI.forecast ? fcMonths : [])], series: [{ name: 'Cloud credits used', values: [...cum, ...fcCum] }], estFrom: UI.forecast ? EST : EST, money: true, area: true, refs: [{ name: 'Total credits', value: cr.total }] })}</div></ui5-card>
      <ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Cost and Usage Recommendations" subtitle-text="${plural(recs.length, 'recommendation')}"></ui5-card-header><div class="ovbody">${recs.length ? `<ui5-list separators="Inner">${recs.map(([ic, t, d, fn]) => `<ui5-li icon="${ic}" description="${esc(d)}" wrapping-type="Normal" ${fn ? `type="Active" data-cb="${cb(fn)}"` : ''}>${esc(t)}</ui5-li>`).join('')}</ui5-list>` : '<div class="nodata small">No recommendations right now.</div>'}</div></ui5-card>
      <ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Cost Breakdown" subtitle-text="Costliest ${UI.bdMode === 'plans' ? 'service plans' : 'subaccounts'}, last 12 months"><ui5-button slot="action" design="Transparent" icon="${UI.bdAll ? 'collapse-all' : 'expand-all'}" tooltip="${UI.bdAll ? 'Show top 5' : 'Show all'}" data-cb="${cb(() => { UI.bdAll = !UI.bdAll; render(); })}"></ui5-button></ui5-card-header><div class="ovbody">
        ${seg(['Service Plans', 'Subaccounts'], UI.bdMode === 'plans' ? 'Service Plans' : 'Subaccounts', t => { UI.bdMode = t === 'Service Plans' ? 'plans' : 'sa'; render(); })}${barList(UI.bdAll ? bd : bd.slice(0, 5), { money: true })}</div></ui5-card>
      <ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Cost Distribution" subtitle-text="Share of costs by ${UI.bdMode === 'plans' ? 'service plan' : 'subaccount'}"></ui5-card-header><div class="ovbody">
        ${seg(['Current Month', 'Last 12 Months'], UI.distMode === 'month' ? 'Current Month' : 'Last 12 Months', t => { UI.distMode = t === 'Current Month' ? 'month' : 'year'; render(); })}${barList(distSrc.slice(0, UI.bdAll ? 99 : 5), { money: true })}</div></ui5-card>
    </div>`;
  }

  /* ---------- filters shared by Billing and Usage ---------- */
  function filterBar(ctx, opts = {}) {
    const L = lines(); const svcs = [...new Set(L.map(l => l.t))].map(t => svc(t)).sort((a, b) => a.name.localeCompare(b.name));
    const accts = [...S.directories.map(d => ({ v: 'dir:' + d.id, l: `${d.name} (Directory)` })), ...S.subaccounts.map(s => ({ v: 'sa:' + s.id, l: s.name })), { v: 'sa:GA', l: 'REPORTED-AT-GLOBAL-ACCOUNT-LEVEL' }];
    const sel = (name, all, list, val) => `<ui5-select style="width:16rem" data-chg="${cb(el => go(link({ [name]: el.value, sel: '' })))}"><ui5-option value="" ${!val ? 'selected' : ''}>${all}</ui5-option>${list.map(o => `<ui5-option value="${esc(o.v)}" ${val === o.v ? 'selected' : ''}>${esc(o.l)}</ui5-option>`).join('')}</ui5-select>`;
    return `<div class="toolbar">${searchBox(ctx.q.q || '', v => go(link({ q: v })), 'Search services, plans, accounts, labels, product IDs, metrics')}
      ${sel('svc', 'All Services', svcs.map(s => ({ v: s.tech, l: s.name })), ctx.q.svc)}${sel('acct', 'All Subaccounts/Directories', accts, ctx.q.acct)}
      <ui5-select style="width:11rem" data-chg="${cb(el => go(link({ month: el.value })))}">${MONTHS.slice().reverse().map(m => `<ui5-option value="${m.key}" ${(ctx.q.month || CUR) === m.key ? 'selected' : ''}>${esc(m.long)}${m.key === CUR ? ' (est.)' : ''}</ui5-option>`).join('')}</ui5-select>
      ${iconBtn('reset', 'Reset filters', () => go(`${base}/ga/usage?tab=${ctx.q.tab || 'billing'}`))}${opts.extra || ''}</div>`;
  }
  function filtered(ctx) {
    const s = (ctx.q.q || '').toLowerCase();
    return lines().filter(l => (!ctx.q.svc || l.t === ctx.q.svc) && (!ctx.q.acct || (ctx.q.acct === 'sa:' + l.sa.id) || (ctx.q.acct.startsWith('dir:') && pathNames(l.sa).some(d => 'dir:' + d.id === ctx.q.acct))) &&
      (!s || [svc(l.t).name, l.t, l.p, l.sa.name, l.metric, l.unit, ...(l.sa.labels || []), ...pathNames(l.sa).map(d => d.name)].join(' ').toLowerCase().includes(s)));
  }

  /* ---------- Billing tab ---------- */
  function billing(ctx) {
    const mi = monthIdx(ctx.q.month || CUR); const view = ctx.q.view || 'service'; const onlyCharged = ctx.q.charged !== '0';
    const F = filtered(ctx).filter(l => l.price > 0 || !onlyCharged);
    const viewSeg = seg(['View by Service', 'View by Account'], view === 'service' ? 'View by Service' : 'View by Account', t => go(link({ view: t === 'View by Service' ? 'service' : 'account', sel: '' })));
    const chk = view === 'service' ? `<ui5-checkbox text="Show only services with charged usage" ${onlyCharged ? 'checked' : ''} data-chg="${cb(el => go(link({ charged: el.checked ? '' : '0' })))}"></ui5-checkbox>`
      : `<ui5-checkbox text="Show only subaccounts" ${ctx.q.flat ? 'checked' : ''} data-chg="${cb(el => go(link({ flat: el.checked ? '1' : '' })))}"></ui5-checkbox>${iconBtn('expand-all', 'Expand All', () => { UI.collapsed = {}; render(); })}${iconBtn('collapse-all', 'Collapse All', () => { S.directories.forEach(d => { UI.collapsed[d.id] = true; }); render(); })}`;
    let chart, tbl;
    if (view === 'service') {
      const groups = {}; F.forEach(l => { const k = `${l.t}:${l.p}`; (groups[k] = groups[k] || []).push(l); });
      const rows = Object.entries(groups).map(([k, ls]) => ({ k, t: ls[0].t, p: ls[0].p, metric: ls[0].metric, unit: ls[0].unit, ls, q: ls.reduce((a, l) => plusArr(a, l.q), zero()), cost: ls.reduce((a, l) => plusArr(a, l.cost), zero()) })).sort((a, b) => b.cost[mi] - a.cost[mi]);
      const sel = rows.find(r => r.k === ctx.q.sel);
      chart = chartFor(sel ? sel.ls : F, sel ? `${svc(sel.t).name} - ${sel.p}` : 'All service plans', 'sa');
      tbl = table([{ h: 'Service', f: r => `<b>${esc(svc(r.t).name)}</b><div class="small muted mono">${esc(r.t)}</div>` }, { h: 'Plan', f: r => esc(r.p) }, { h: 'Metric', f: r => `${esc(r.metric)} <span class="muted small">(${esc(r.unit)})</span>` },
        { h: 'Charged Usage', f: r => fmtNum(r.q[mi], r.q[mi] % 1 ? 1 : 0) }, { h: 'Cost', f: r => `€${fmtNum(r.cost[mi], 2)}${mi === EST ? ' <span class="small muted">est.</span>' : ''}` },
        { h: 'Actions', w: '5rem', f: r => actBtn([{ label: 'View Details', icon: 'detail-view', fn: () => planDetails(r, mi) }, { label: 'Open in SAP Price List', icon: 'action', fn: () => window.open(`https://discovery-center.cloud.sap/search/${encodeURIComponent(svc(r.t).name)}`, '_blank', 'noopener') }]) }],
        rows, { onRow: r => go(link({ sel: r.k === ctx.q.sel ? '' : r.k })), sel: r => r === sel, empty: 'No service plans with charged usage match the filters.' });
    } else {
      const flat = !!ctx.q.flat; const rows = [];
      const cost = sa => F.filter(l => l.sa === sa || l.sa.id === sa.id).reduce((a, l) => plusArr(a, l.cost), zero());
      const dirCost = d => S.subaccounts.filter(s => pathNames(s).includes(d)).reduce((a, s) => plusArr(a, cost(s)), zero());
      const walk = (pid, depth) => { if (!flat) S.directories.filter(d => (d.parent || null) === pid).forEach(d => { rows.push({ kind: 'dir', o: d, depth, c: dirCost(d) }); if (!UI.collapsed[d.id]) walk(d.id, depth + 1); });
        S.subaccounts.filter(s => flat ? pid === null : (s.dir || null) === pid).forEach(s => rows.push({ kind: 'sa', o: s, depth, c: cost(s) })); };
      walk(null, 0); const gaL = F.filter(l => l.sa.id === 'GA'); if (gaL.length) rows.push({ kind: 'ga', o: gaL[0].sa, depth: 0, c: gaL.reduce((a, l) => plusArr(a, l.cost), zero()) });
      const selRow = rows.find(r => `${r.kind}:${r.o.id}` === ctx.q.sel);
      const selLines = selRow ? (selRow.kind === 'dir' ? F.filter(l => l.sa.id !== 'GA' && pathNames(l.sa).includes(selRow.o)) : F.filter(l => l.sa.id === selRow.o.id)) : F;
      chart = chartFor(selLines, selRow ? selRow.o.name : 'All subaccounts', 'plan');
      tbl = table([{ h: 'Name', f: r => `<span class="tname" style="padding-left:${r.depth * 1.25}rem">${r.kind === 'dir' ? `<ui5-icon class="twisty" name="${UI.collapsed[r.o.id] ? 'navigation-right-arrow' : 'navigation-down-arrow'}" data-cb="${cb(() => { UI.collapsed[r.o.id] = !UI.collapsed[r.o.id]; render(); })}"></ui5-icon><ui5-icon name="folder-blank"></ui5-icon>` : `<span class="twisty"></span><ui5-icon name="${r.kind === 'ga' ? 'globe' : 'it-host'}"></ui5-icon>`}${esc(r.o.name)}</span>` },
        { h: 'Type', f: r => r.kind === 'dir' ? 'Directory' : r.kind === 'ga' ? 'Global Account Level' : 'Subaccount' }, { h: 'Labels', f: r => (C.labelList ? C.labelList(r.o.labels) : '') }, { h: 'Cost', f: r => `€${fmtNum(r.c[mi], 2)}` },
        { h: 'Actions', w: '5rem', f: r => r.kind === 'ga' ? '' : actBtn([{ label: 'View Details', icon: 'detail-view', fn: () => acctDetails(r, mi, F) }, { label: (r.o.labels || []).length ? 'Edit Labels' : 'Add Labels', icon: 'tag', fn: () => editLabels(r.o) }]) }],
        rows, { onRow: r => go(link({ sel: `${r.kind}:${r.o.id}` === ctx.q.sel ? '' : `${r.kind}:${r.o.id}` })), sel: r => r === selRow });
    }
    const totalM = sum(F.map(l => l.cost[mi]));
    return filterBar(ctx) + `<div class="toolbar">${viewSeg}${chk}<span class="grow"></span><b>Total ${esc(MONTHS[mi].long)}: €${fmtNum(totalM, 2)}</b></div>` + `<div class="card">${chart}</div>` + tbl;
  }
  function chartFor(ls, title, breakdown) {
    const vb = UI.viewBy; const tot = ls.reduce((a, l) => plusArr(a, l.cost), zero());
    const pick = `<div class="toolbar" style="margin-top:0"><h3 style="margin:0">${esc(title)}</h3><span class="grow"></span><ui5-label show-colon>View By</ui5-label><ui5-select style="width:18rem" data-chg="${cb(el => { UI.viewBy = el.value; render(); })}">
      ${[['price', 'List Price'], ['cum', 'Cumulative List Price'], ['bd', breakdown === 'sa' ? 'Cost Breakdown by Subaccounts' : 'Cost Breakdown by Service Plans']].map(([v, l]) => `<ui5-option value="${v}" ${vb === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select></div>`;
    if (vb === 'cum') return pick + lineChart({ key: 'bill-cum', title, labels: MONTHS.map(m => m.label), series: [{ name: 'Cumulative list price', values: tot.reduce((a, v, i) => { a.push((a[i - 1] || 0) + v); return a; }, []) }], estFrom: EST, money: true, area: true });
    if (vb === 'bd') {
      const g = {}; ls.forEach(l => { const k = breakdown === 'sa' ? l.sa.name : planName(l); g[k] = plusArr(g[k] || zero(), l.cost); });
      const ranked = Object.entries(g).sort((a, b) => sum(b[1]) - sum(a[1])); const top = ranked.slice(0, 5); const rest = ranked.slice(5).reduce((a, [, v]) => plusArr(a, v), zero());
      return pick + columnChart({ key: 'bill-bd', title, labels: MONTHS.map(m => m.label), stacked: true, series: [...top.map(([n, v]) => ({ name: n, values: v })), ...(ranked.length > 5 ? [{ name: 'Other', values: rest, other: true }] : [])], estFrom: EST, money: true });
    }
    return pick + columnChart({ key: 'bill-price', title, labels: MONTHS.map(m => m.label), series: [{ name: 'List price', values: tot }], estFrom: EST, money: true });
  }
  function planDetails(r, mi) {
    const byFlat = r.ls.map(l => ({ l, n: l.sa.name, path: pathNames(l.sa).map(d => d.name).join(' / ') }));
    infoDlg(`${svc(r.t).name} - ${r.p}`, `<p class="small muted" style="margin-top:0">${esc(MONTHS[mi].long)} · Metric: ${esc(r.metric)} (${esc(r.unit)})</p>` + table([{ h: 'Subaccount', f: x => `<b>${esc(x.n)}</b>${x.path ? `<div class="small muted">${esc(x.path)}</div>` : ''}${x.l.space ? `<div class="small muted">Space ${esc(x.l.space)}</div>` : ''}` }, { h: 'Charged Usage', f: x => fmtNum(x.l.q[mi], 1) }, { h: 'Cost', f: x => `€${fmtNum(x.l.cost[mi], 2)}` },
      { h: '', w: '4rem', f: x => x.l.sa.id === 'GA' ? '' : iconBtn('switch-views', 'Switch to View by Account', () => { $$('.overlay').forEach(o => o.remove()); go(link({ view: 'account', sel: `sa:${x.l.sa.id}` })); }) }], byFlat) + splitHtml(r.ls, mi), 'wide');
    if (r.t === 'aicore' && window.PR) PR.emit('costs-details', { svc: r.t, month: MONTHS[mi].key });
  }
  // View Details of SAP AI Core: usage per model (application) and resource group (instance), as in the export
  function splitHtml(ls, mi) {
    const rows = ls.flatMap(l => split(l, mi).map(x => Object.assign({ sa: l.sa.name }, x))); if (!rows.length) return '';
    const by = k => Object.entries(rows.reduce((a, x) => { a[x[k]] = (a[x[k]] || 0) + x.q; return a; }, {})).map(([n, q]) => ({ n, q })).sort((a, b) => b.q - a.q);
    const t = (h, list) => table([{ h, f: x => `<span class="mono">${esc(x.n)}</span>` }, { h: `Usage (${ls[0].unit})`, f: x => fmtNum(x.q, 1) }], list);
    return `<h3>Applications <span class="muted small">models of the generative AI hub</span></h3>${t('Application', by('app'))}<h3>Instances <span class="muted small">resource groups</span></h3>${t('Instance', by('rg'))}<p class="small muted">The export has one row per application and instance.</p>`;
  }
  function acctDetails(r, mi, F) {
    const ls = r.kind === 'dir' ? F.filter(l => l.sa.id !== 'GA' && pathNames(l.sa).includes(r.o)) : F.filter(l => l.sa.id === r.o.id);
    const g = {}; ls.forEach(l => { const k = `${l.t}:${l.p}`; g[k] = g[k] || { t: l.t, p: l.p, q: 0, c: 0, metric: l.metric }; g[k].q += l.q[mi]; g[k].c += l.cost[mi]; });
    infoDlg(`${r.o.name} - ${MONTHS[mi].long}`, table([{ h: 'Service Plan', f: x => `<b>${esc(svc(x.t).name)}</b> - ${esc(x.p)}` }, { h: 'Metric', f: x => esc(x.metric) }, { h: 'Charged Usage', f: x => fmtNum(x.q, 1) }, { h: 'Cost', f: x => `€${fmtNum(x.c, 2)}` },
      { h: '', w: '4rem', f: x => iconBtn('switch-views', 'Switch to View by Service', () => { $$('.overlay').forEach(o => o.remove()); go(link({ view: 'service', sel: `${x.t}:${x.p}` })); }) }, { h: '', w: '4rem', f: x => iconBtn('action', 'Open in SAP Price List', () => window.open(`https://discovery-center.cloud.sap/search/${encodeURIComponent(svc(x.t).name)}`, '_blank', 'noopener')) }], Object.values(g), { empty: 'No charged usage.' }), 'wide');
  }
  function editLabels(o) {
    form({ title: (o.labels || []).length ? 'Edit Labels' : 'Add Labels', size: 'wide', submit: 'Save', steps: [{ title: 'Labels', fields: [C.labelsField('labels', o.labels || [])], after: d => C.wireLabels(d), read: (d, v) => C.readLabels(d, v) }],
      onSubmit: v => { o.labels = v.labels; commit('Labels saved'); } });
  }

  /* ---------- Usage tab ---------- */
  function usageTab(ctx) {
    const mi = monthIdx(ctx.q.month || CUR); const F = filtered(ctx);
    const groups = {}; F.forEach(l => { const k = `${l.t}:${l.p}:${l.metric}`; (groups[k] = groups[k] || []).push(l); });
    const rows = Object.entries(groups).map(([k, ls]) => ({ k, t: ls[0].t, p: ls[0].p, metric: ls[0].metric, unit: ls[0].unit, ls, q: ls.reduce((a, l) => plusArr(a, l.q), zero()), free: ls[0].price === 0 })).sort((a, b) => svc(a.t).name.localeCompare(svc(b.t).name));
    const sel = rows.find(r => r.k === ctx.q.sel) || rows[0];
    const ch = sel ? columnChart({ key: 'usage-' + sel.k, title: `${svc(sel.t).name} - ${sel.p}`, labels: MONTHS.map(m => m.label), series: [{ name: `${sel.metric} (${sel.unit})`, values: sel.q }], estFrom: EST, unit: sel.unit }) : '';
    return filterBar(ctx) + learn('The <b>Usage</b> tab shows actual (raw) usage before it is aggregated for billing, including free services that are never charged.', 'docs') +
      (sel ? `<div class="card"><h3 style="margin-top:0">${esc(svc(sel.t).name)} - ${esc(sel.p)} <span class="muted small">${esc(sel.metric)}</span></h3>${ch}</div>` : '') +
      table([{ h: 'Service', f: r => `<b>${esc(svc(r.t).name)}</b><div class="small muted mono">${esc(r.t)}</div>` }, { h: 'Plan', f: r => `${esc(r.p)}${r.free ? ' <ui5-tag design="Positive" hide-state-icon>Free</ui5-tag>' : ''}` }, { h: 'Metric', f: r => esc(r.metric) },
        { h: `Usage ${MONTHS[mi].label}`, f: r => fmtNum(r.q[mi], r.q[mi] % 1 ? 1 : 0) }, { h: 'Unit', f: r => esc(r.unit) }, { h: 'Subaccounts', f: r => new Set(r.ls.map(l => l.sa.id)).size }],
      rows, { onRow: r => go(link({ sel: r.k })), sel: r => r === sel, empty: 'No usage matches the filters.' });
  }

  /* ---------- Budgets tab ---------- */
  function budgetsTab() {
    const B = budgets(); const act = B.filter(isActive); const exp = B.filter(b => !isActive(b));
    const full = act.length >= 30;
    const fmtAmt = b => `${b.type === 'Cost' ? '€' : ''}${fmtNum(b.amount, b.type === 'Cost' ? 2 : 0)}${b.type === 'Cost' ? '' : ' ' + (budgetLines(b)[0] || { unit: 'units' }).unit}`;
    const menu = b => [{ label: 'View in Billing Tab', icon: 'money-bills', fn: () => go(link({ tab: 'billing', acct: b.scopeSa.length === 1 ? 'sa:' + b.scopeSa[0] : '', svc: b.scopePlans.length === 1 ? b.scopePlans[0].split(':')[0] : '' })) },
      ...(isActive(b) ? [{ label: 'Edit', icon: 'edit', fn: () => budgetForm(b) }] : []), { label: 'Create as New Budget', icon: 'copy', fn: () => budgetForm(null, b), disabled: full }, null, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Budget', `Delete budget <b>${esc(b.name)}</b>?`, () => { S.ga.budgets = B.filter(x => x !== b); commit('Budget deleted'); }, 'Delete', true) }];
    const cols = active => [{ h: 'Name', f: b => `<b>${esc(b.name)}</b>${b.desc ? `<div class="small muted">${esc(b.desc)}</div>` : ''}` }, { h: 'Type', f: b => esc(b.type) }, { h: 'Monthly Budget Amount', f: fmtAmt },
      ...(active ? [{ h: `Spent in ${MONTHS[EST].label} (est.)`, w: '14rem', f: b => { const s = budgetSeries(b)[EST]; const p = b.amount ? s / b.amount * 100 : 0; return `<ui5-progress-indicator value="${Math.min(100, Math.round(p))}" display-value="${fmtNum(p, 0)}%" value-state="${p >= 100 ? 'Negative' : p >= Math.min(...b.thresholds, 101) ? 'Critical' : 'Positive'}"></ui5-progress-indicator>`; } }] : []),
      { h: 'Thresholds', f: b => b.thresholds.map(t => t + '%').join(', ') || '-' }, { h: 'Scope', f: b => `${b.scopeSa.length ? plural(b.scopeSa.length, 'subaccount') : 'All subaccounts'}, ${b.scopePlans.length ? plural(b.scopePlans.length, 'service plan') : 'all service plans'}` },
      { h: 'Time Period', f: b => `${esc(b.start)} to ${esc(b.end || 'no end date')}` }, { h: 'Actions', w: '5rem', f: b => actBtn(menu(b)) }];
    return `<div class="toolbar"><h3 style="margin:0">Active Budgets (${act.length} of 30)</h3><span class="grow"></span>${btn('Create', () => budgetForm(), 'primary', full ? 'disabled tooltip="You have 30 active budgets, the maximum"' : '')}</div>` +
      learn('A <b>budget</b> watches the monthly costs (or charged usage of one service plan) in a scope and alerts global account administrators by e-mail when a threshold is passed. It does <b>not</b> stop services; you have to act yourself. Up to 30 active budgets; a budget without end date never expires.', 'docs') +
      table(cols(true), act, { onRow: b => budgetDetail(b), empty: 'No active budgets. Choose Create.' }) + `<h3>Expired Budgets (${exp.length})</h3>` + table(cols(false), exp, { onRow: b => budgetDetail(b), empty: 'No expired budgets.' });
  }
  function budgetDetail(b) {
    const s = budgetSeries(b);
    infoDlg(b.name, kv([['Type', esc(b.type)], ['Monthly Budget Amount', `${b.type === 'Cost' ? '€' : ''}${fmtNum(b.amount, 2)}`], ['Start Date', esc(b.start)], ['End Date', esc(b.end || 'None')], ['Thresholds', b.thresholds.map(t => t + '%').join(', ') || '-'], ['E-mail Alerts', b.email === false ? 'Off' : 'On'],
      ['Subaccounts', b.scopeSa.length ? b.scopeSa.map(id => esc((SA(id) || { name: id }).name)).join(', ') : 'All'], ['Service Plans', b.scopePlans.length ? b.scopePlans.map(p => esc(p.replace(':', ' - '))).join(', ') : 'All']]) +
      `<h3>History</h3>` + columnChart({ key: 'budget-' + b.id, title: 'Budget history', labels: MONTHS.map(m => m.label), series: [{ name: b.type === 'Cost' ? 'Costs' : 'Charged usage', values: s }], estFrom: EST, money: b.type === 'Cost', refs: [{ name: 'Budget', value: b.amount }, ...b.thresholds.filter(t => t !== 100).map(t => ({ name: `${t}%`, value: b.amount * t / 100 }))] }), 'xl');
  }
  function budgetForm(b, from) {
    const src = b || from; const planOpts = [...new Set(lines().map(l => `${l.t}:${l.p}`))].map(k => ({ v: k, l: k.replace(':', ' - ') }));
    form({ title: b ? 'Edit Budget' : from ? 'Create as New Budget' : 'Create Budget', size: 'xl', submit: b ? 'Save' : 'Create', steps: [{ title: 'Budget', fields: [
      { name: 'name', label: 'Budget Name', req: true, value: src ? (from ? src.name + ' (copy)' : src.name) : '', validate: v => budgets().some(x => x !== b && x.name.toLowerCase() === v.toLowerCase()) ? 'A budget with this name already exists' : '' },
      { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: src ? src.desc : '' },
      { name: 'type', label: 'Budget Type', type: 'radio', req: true, value: src ? src.type : 'Cost', readonlyIf: () => !!from, options: [{ v: 'Cost', l: 'Cost', d: 'An amount in EUR, the currency of the global account.' }, { v: 'Charged Usage', l: 'Charged Usage', d: 'Units of the metric of one service plan, e.g. API calls.' }], hint: from ? 'The type cannot be changed when you create from an existing budget.' : '' },
      { name: 'sc', type: 'html', html: '<h4>Scope</h4><p class="small muted" style="margin-top:0">Leave empty to watch the whole global account.</p>' },
      { name: 'scopeSa', label: 'Subaccounts', type: 'checks', value: src ? src.scopeSa.slice() : [], options: S.subaccounts.map(s => ({ v: s.id, l: s.name })) },
      { name: 'scopePlans', label: 'Service Plans', type: 'checks', value: src ? src.scopePlans.slice() : [], options: planOpts, validate: (v, all) => all.type === 'Charged Usage' && v.length !== 1 ? 'For Charged Usage, select exactly one service plan' : '' },
      { name: 'amount', label: 'Monthly Budget Amount', type: 'number', req: true, value: src ? src.amount : '', validate: v => +v > 0 ? '' : 'Enter an amount greater than 0' },
      { name: 'start', label: 'Start Date', type: 'date', req: true, value: b ? b.start : todayIso(), validate: v => !b && v < todayIso() ? 'Enter a start date from today onward' : '' },
      { name: 'end', label: 'End Date (optional)', type: 'date', value: b ? b.end : '', validate: (v, all) => v && v < all.start ? 'The end date must be after the start date' : '' },
      { name: 'th', type: 'html', html: '<h4>Thresholds</h4><p class="small muted" style="margin-top:0">Up to three, in percent of the monthly amount.</p>' },
      { name: 't1', label: 'Threshold 1 (%)', type: 'number', value: src && src.thresholds[0] != null ? src.thresholds[0] : 80 }, { name: 't2', label: 'Threshold 2 (%)', type: 'number', value: src && src.thresholds[1] != null ? src.thresholds[1] : 100 }, { name: 't3', label: 'Threshold 3 (%)', type: 'number', value: src && src.thresholds[2] != null ? src.thresholds[2] : '' },
      { name: 'email', label: 'Send automatic e-mail alerts to all global account administrators', type: 'switch', value: src ? src.email !== false : true },
      { name: 'prev', label: 'History Preview', type: 'html', html: v => { const tmp = { type: v.type, scopeSa: v.scopeSa || [], scopePlans: v.scopePlans || [], amount: +v.amount || 0 };
        return columnChart({ key: 'budget-preview', noSwitch: true, title: 'History preview', labels: MONTHS.map(m => m.label), series: [{ name: v.type === 'Cost' ? 'Costs' : 'Charged usage', values: budgetSeries(tmp) }], estFrom: EST, money: v.type === 'Cost', height: 180, refs: tmp.amount ? [{ name: 'Budget', value: tmp.amount }] : [] }); } }] }],
      onChange: () => {},
      onSubmit: v => {
        const ths = [v.t1, v.t2, v.t3].filter(x => x !== '' && x != null).map(Number); if (ths.some(t => !(t > 0 && t <= 1000))) return 'Thresholds must be between 1 and 1000 percent.';
        const data = { name: v.name, desc: v.desc, type: v.type, scopeSa: v.scopeSa || [], scopePlans: v.scopePlans || [], amount: +v.amount, start: v.start, end: v.end || '', thresholds: [...new Set(ths)].sort((a, c) => a - c), email: v.email };
        if (b) { Object.assign(b, data); b.fired = {}; commit('Budget saved'); } else { budgets().push({ id: guid(), created: now(), ...data }); commit('Budget created'); }
      } });
  }

  /* ---------- export to Excel (SpreadsheetML) ---------- */
  const xml = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const sheet = (name, rows) => `<Worksheet ss:Name="${xml(name).slice(0, 31)}"><Table>${rows.map(r => `<Row>${r.map(c => typeof c === 'number' ? `<Cell><Data ss:Type="Number">${c}</Data></Cell>` : `<Cell><Data ss:Type="String">${xml(c)}</Data></Cell>`).join('')}</Row>`).join('')}</Table></Worksheet>`;
  const download = (sheets, file) => { const x = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheets.join('')}</Workbook>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x], { type: 'application/vnd.ms-excel' })); a.download = file; a.click(); toast('Export downloaded'); };
  const COST = 10; // index of the cost column
  const billRows = (from, to, level, ls) => { const head = ['Month', level === 'ga' ? 'Global Account' : 'Subaccount', 'Directory Path', 'Service', 'Plan', 'Metric', 'Unit', 'Application', 'Instance', 'Charged Usage', 'Cost (EUR)', 'Estimated'];
    const out = [head]; for (let i = from; i <= to; i++) (ls || lines()).forEach(l => { if (!l.q[i] && !l.cost[i]) return; const row = (app, rg, q, c) => out.push([MONTHS[i].key, level === 'ga' ? S.ga.name : l.sa.name, pathNames(l.sa).map(d => d.name).join(' / '), svc(l.t).name, l.p, l.metric, l.unit, app, rg, q, c, i === EST ? 'Yes' : 'No']);
      const parts = split(l, i); if (parts.length) parts.forEach(x => row(x.app, x.rg, x.q, x.cost)); else row('', '', l.q[i], l.cost[i]); }); return out; };
  // the current tab with its filters; Usage: every month, or the month of the filter
  function exportTab(tab, ctx) {
    if (window.PR) PR.emit('costs-export', { tab, svc: ctx.q.svc || '', acct: ctx.q.acct || '', month: ctx.q.month || '' });
    if (tab === 'budgets') return download([sheet('Budgets', [['Name', 'Type', 'Amount', 'Start', 'End', 'Thresholds'], ...budgets().map(b => [b.name, b.type, b.amount, b.start, b.end || '', b.thresholds.join('; ')])])], `${S.ga.subdomain}-budgets.xls`);
    const mi = ctx.q.month ? monthIdx(ctx.q.month) : -1;
    download([sheet(tab === 'usage' ? 'Usage' : 'Billing', billRows(mi < 0 ? 0 : mi, mi < 0 ? EST : mi, 'sa', filtered(ctx)))], `${S.ga.subdomain}-${tab}.xls`);
  }
  function customExport() {
    form({ title: 'Export Usage and Cost Data', submit: 'Export', fields: [
      { name: 'from', label: 'From', type: 'select', placeholder: false, options: MONTHS.map((m, i) => ({ v: String(i), l: m.long })), value: '0' },
      { name: 'to', label: 'To', type: 'select', placeholder: false, options: MONTHS.map((m, i) => ({ v: String(i), l: m.long + (i === EST ? ' (estimated)' : '') })), value: String(EST) },
      { name: 'data', label: 'Data', type: 'checks', req: true, value: ['billing', 'usage'], options: [{ v: 'billing', l: 'Billing (charged usage and costs)' }, { v: 'usage', l: 'Usage (actual usage, also free services)' }] },
      { name: 'level', label: 'Level', type: 'radio', value: 'sa', options: [{ v: 'sa', l: 'Directories and subaccounts' }, { v: 'ga', l: 'Global account only' }] }],
    onSubmit: v => { if (+v.from > +v.to) return 'From must be before To.'; const sh = []; if (v.data.includes('billing')) sh.push(sheet('Billing', billRows(+v.from, +v.to, v.level).filter((r, i) => i === 0 || r[COST] > 0))); if (v.data.includes('usage')) sh.push(sheet('Usage', billRows(+v.from, +v.to, v.level))); download(sh, `${S.ga.subdomain}-costs-and-usage-${MONTHS[+v.from].key}-to-${MONTHS[+v.to].key}.xls`); } });
  }

  /* ======================= SUBACCOUNT USAGE ANALYTICS ======================= */
  C.SAP.usage = (sa, x, ctx) => {
    const view = ctx.q.view || 'subaccount'; const L = lines().filter(l => l.sa.id === sa.id);
    const per = UI.uaPeriod; const from = 12 - per;
    const views = [{ id: 'subaccount', label: 'Subaccount' }, { id: 'services', label: 'Services' }, ...(sa.cf ? [{ id: 'spaces', label: 'Spaces' }] : [])];
    const periodSel = `<ui5-select style="width:12rem" data-chg="${cb(el => { UI.uaPeriod = +el.value; render(); })}">${[[3, 'Last 3 months'], [6, 'Last 6 months'], [12, 'Last 12 months']].map(([v, l]) => `<ui5-option value="${v}" ${per === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>`;
    const labels = MONTHS.slice(from).map(m => m.label);
    let body;
    if (view === 'subaccount') {
      const svcs = new Set(L.filter(l => sum(l.q.slice(from)) > 0).map(l => l.t));
      body = `<div class="ovgrid"><ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Services" subtitle-text="With usage in the last ${per} months"></ui5-card-header><div class="ovbody"><div class="kpi-v">${svcs.size}</div><ui5-list separators="Inner">${[...svcs].map(t => `<ui5-li icon="product">${esc(svc(t).name)}</ui5-li>`).join('')}</ui5-list></div></ui5-card>
        <ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Business Application Subscriptions" subtitle-text="${plural(sa.subs.length, 'subscription')}"></ui5-card-header><div class="ovbody"><ui5-list separators="Inner">${sa.subs.map(s => `<ui5-li icon="action" additional-text="${esc(s.status)}" description="Plan ${esc(s.plan)}">${esc(svc(s.svc).name)}</ui5-li>`).join('') || '<ui5-li>None</ui5-li>'}</ui5-list></div></ui5-card>
        ${sa.cf ? `<ui5-card class="ovcard"><ui5-card-header slot="header" title-text="Cloud Foundry Org" subtitle-text="${esc(sa.cf.org)}"></ui5-card-header><div class="ovbody">${kv([['Spaces', sa.cf.spaces.length], ['Memory Quota', `${(sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY') || {}).qty || 0} GB`], ['Applications', sum(sa.cf.spaces.map(s => (s.apps || []).length))]])}</div></ui5-card>` : ''}</div>`;
    } else if (view === 'services') {
      const svcs = [...new Set(L.map(l => l.t))]; const groups = {}; L.filter(l => !UI.uaSvc || l.t === UI.uaSvc).forEach(l => { const k = `${l.t}:${l.p}`; (groups[k] = groups[k] || []).push(l); });
      const rows = Object.entries(groups).map(([k, ls]) => ({ k, t: ls[0].t, p: ls[0].p, metric: ls[0].metric, unit: ls[0].unit, q: ls.reduce((a, l) => plusArr(a, l.q), zero()) })).filter(r => sum(r.q.slice(from)) > 0);
      const multi = !!UI.uaSvc; let selK = UI.uaSel.filter(k => rows.some(r => r.k === k)); if (!selK.length && rows[0]) selK = [rows[0].k]; if (!multi) selK = selK.slice(0, 1);
      const sel = rows.filter(r => selK.includes(r.k)); const sameUnit = sel.every(r => r.unit === (sel[0] || {}).unit);
      const chartO = { key: 'ua-svc', title: 'Usage', labels, series: (sameUnit ? sel : sel.slice(0, 1)).map(r => ({ name: `${r.p} (${r.unit})`, values: r.q.slice(from) })), estFrom: per - 1, unit: (sel[0] || {}).unit };
      body = `<div class="toolbar"><ui5-select style="width:18rem" data-chg="${cb(el => { UI.uaSvc = el.value; UI.uaSel = []; render(); })}"><ui5-option value="" ${!UI.uaSvc ? 'selected' : ''}>All Services</ui5-option>${svcs.map(t => `<ui5-option value="${t}" ${UI.uaSvc === t ? 'selected' : ''}>${esc(svc(t).name)}</ui5-option>`).join('')}</ui5-select>
        <ui5-select style="width:14rem" disabled tooltip="Only services with more than one metric can be filtered by metric"><ui5-option>Metric: ${esc((sel[0] || { metric: 'All' }).metric)}</ui5-option></ui5-select>${periodSel}${iconBtn('reset', 'Reset filters', () => { UI.uaSvc = ''; UI.uaSel = []; UI.uaPeriod = 12; render(); })}<span class="grow"></span>
        ${seg(['Column', 'Line'], UI.uaChart === 'column' ? 'Column' : 'Line', t => { UI.uaChart = t.toLowerCase(); render(); })}</div>
        ${multi ? '<p class="small muted">Select several plans of this service to compare them.</p>' : '<p class="small muted">Choose one service in the filter to compare several of its plans.</p>'}
        <div class="card">${sel.length ? (UI.uaChart === 'line' ? lineChart(chartO) : columnChart(chartO)) : '<div class="nodata">No usage</div>'}</div>` +
        table([{ h: '', w: '3rem', f: r => `<ui5-checkbox ${selK.includes(r.k) ? 'checked' : ''} ${!multi && !selK.includes(r.k) ? '' : ''} data-chg="${cb(el => { if (!multi) UI.uaSel = [r.k]; else UI.uaSel = el.checked ? [...new Set([...selK, r.k])] : selK.filter(k => k !== r.k); render(); })}"></ui5-checkbox>` },
          { h: 'Service', f: r => `<b>${esc(svc(r.t).name)}</b>` }, { h: 'Plan', f: r => esc(r.p) }, { h: 'Metric', f: r => esc(r.metric) }, { h: `Usage (last ${per} months)`, f: r => `<span title="${fmtNum(sum(r.q.slice(from)), 2)}">${fmtCompact(sum(r.q.slice(from)))}</span>` }, { h: 'Unit', f: r => esc(r.unit) }], rows, { empty: 'No metered usage greater than zero.' });
    } else {
      const plans = [...new Set(L.filter(l => l.space).map(l => `${l.t}:${l.p}`))]; const cur = UI.uaPlan && plans.includes(UI.uaPlan) ? UI.uaPlan : plans[0];
      const ls = L.filter(l => l.space && `${l.t}:${l.p}` === cur);
      body = `<div class="toolbar"><ui5-select style="width:22rem" data-chg="${cb(el => { UI.uaPlan = el.value; render(); })}">${plans.map(p => `<ui5-option value="${p}" ${p === cur ? 'selected' : ''}>${esc(svc(p.split(':')[0]).name)} - ${esc(p.split(':')[1])}</ui5-option>`).join('')}</ui5-select>${periodSel}</div>` +
        (ls.length ? `<div class="card">${columnChart({ key: 'ua-spaces', title: 'Usage per space', labels, stacked: true, series: ls.map(l => ({ name: `Space ${l.space}`, values: l.q.slice(from) })), estFrom: per - 1, unit: ls[0].unit })}</div>` +
          table([{ h: 'Space', f: l => `<b>${esc(l.space)}</b>` }, { h: 'Service Plan', f: l => `${esc(svc(l.t).name)} - ${esc(l.p)}` }, { h: 'Metric', f: l => esc(l.metric) }, { h: `Usage (last ${per} months)`, f: l => fmtCompact(sum(l.q.slice(from))) }, { h: 'Unit', f: l => esc(l.unit) }], ls) : '<div class="card nodata">No space-level usage.</div>');
    }
    return head(`Subaccount: ${esc(sa.name)} - Usage Analytics`) + learn('Actual usage of the services in this subaccount, updated every 24 hours. It is not billed usage: costs are on the global account\'s Costs and Usage page.', 'docs') +
      tabs(views, view, id => C.saH(sa, 'usage') + '?view=' + id) + body;
  };

  /* ======================= DIRECTORY USAGE ANALYTICS ======================= */
  C.DIRP.usage = (d, x, ctx) => {
    if (!d.manageUsers) return head(`Directory: ${esc(d.name)} - Usage Analytics`) + `<div class="card"><ui5-illustrated-message name="NoData" title-text="Usage Analytics is not available" subtitle-text="This page is available only for directories that have user management enabled."></ui5-illustrated-message><div style="text-align:center">${btn('Edit Directory', () => C.editDirectory(d), 'primary')}</div></div>`;
    const view = ctx.q.view || 'service'; const L = lines().filter(l => l.sa.id !== 'GA' && pathNames(l.sa).includes(d));
    const subsIn = S.subaccounts.filter(s => pathNames(s).includes(d));
    let body;
    if (view === 'service') {
      const svcs = [...new Set(L.map(l => l.t))]; const cur = svcs.includes(UI.daSvc) ? UI.daSvc : svcs[0]; const ls = L.filter(l => l.t === cur);
      const g = {}; ls.forEach(l => { g[l.sa.name] = plusArr(g[l.sa.name] || zero(), l.q); });
      body = `<div class="toolbar"><ui5-select style="width:20rem" data-chg="${cb(el => { UI.daSvc = el.value; render(); })}">${svcs.map(t => `<ui5-option value="${t}" ${t === cur ? 'selected' : ''}>${esc(svc(t).name)}</ui5-option>`).join('')}</ui5-select></div>` +
        (ls.length ? `<div class="card">${columnChart({ key: 'da-svc', title: svc(cur).name, labels: MONTHS.map(m => m.label), stacked: true, series: Object.entries(g).slice(0, 5).map(([n, v]) => ({ name: n, values: v })), estFrom: EST, unit: ls[0].unit })}</div>` + table([{ h: 'Subaccount', f: r => `<b>${esc(r[0])}</b>` }, { h: 'Usage (12 months)', f: r => fmtCompact(sum(r[1])) }, { h: 'Unit', f: () => esc(ls[0].unit) }], Object.entries(g)) : '<div class="card nodata">No usage in this directory.</div>');
    } else {
      body = table([{ h: 'Subaccount', f: s => `<b>${esc(s.name)}</b>` }, { h: 'Services with Usage', f: s => new Set(L.filter(l => l.sa === s).map(l => l.t)).size }, { h: 'Subscriptions', f: s => s.subs.length }, { h: 'Service Instances', f: s => s.insts.length }], subsIn, { empty: 'No subaccounts in this directory.' });
    }
    return head(`Directory: ${esc(d.name)} - Usage Analytics`) + learn('Actual usage of all subaccounts in this directory, by service or by subaccount. Updated every 24 hours.', 'docs') +
      tabs([{ id: 'service', label: 'Service Usage' }, { id: 'account', label: 'Directory/Subaccount Usage' }], view, id => `${base}/dir/${d.id}/usage?view=${id}`) + body;
  };
})();
