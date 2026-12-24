/* SAP Build Monitoring, rebuilt from the SAP Build Process Automation help (Monitor Processes, Process and Workflow
   Instances, Automation Jobs, Acquired Events, Manage Notifications in Acquired Events, Automation Overview with Logs,
   Alerts and Data Export, Simultaneous Quota Usage, Business Rules) and the tutorial screenshot t25-46. */
'use strict';
(function () {
  const B = () => S.build;
  const H = p => SB.H('monitoring' + (p ? '/' + p : ''));
  const ME = () => S.me.email;
  const U = SB.ui.mon = SB.ui.mon || { q: '', st: ['Running', 'Erroneous', 'Suspended'], proj: [], env: [], def: [], adapt: {}, kind: 'Processes and Workflows', jf: { range: 'Last 7 Days', st: [], auto: '', proj: '', mach: '' }, test: false, jsel: [], hist: 'Last 7 Days', otab: 'Status', etab: 'Visibility Events', ef: {} };
  const fmt = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '-';
  const day = n => Date.now() - n * 864e5; const hr = n => Date.now() - n * 36e5;
  const gid = () => 'xxxxxxxx-xxxx-11ef-xxxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
  const dl = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  const wrap = (html, cls = '') => ({ full: true, cls: 'ct-page mon-page ' + cls, html });
  const crumbs = (...l) => `<ui5-breadcrumbs class="crumbs">${[{ label: 'Monitoring', href: H() }, ...l].map((c, i, a) => `<ui5-breadcrumbs-item ${c.href && i < a.length - 1 ? `href="${c.href}"` : ''} data-href="${esc(c.href || '')}">${esc(c.label)}</ui5-breadcrumbs-item>`).join('')}</ui5-breadcrumbs>`;
  const lh = (title, n, acts = '') => `<div class="ct-lh"><h2>${esc(title)}${n === null ? '' : ` (${n})`}</h2><span class="grow"></span>${acts}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { render(); toast('Refreshed'); })}"></ui5-button></div>`;
  const ST_KIND = { Running: 'info', Completed: 'ok', Erroneous: 'err', Suspended: 'warn', Canceled: '', Successful: 'ok', Failed: 'err', Ready: 'info', Expired: 'warn', Pending: 'info', Waiting: 'info' };
  const st = s => badge(s, ST_KIND[s]);
  const RANGES = { Today: 1, 'Last 7 Days': 7, 'Last 30 Days': 30 };

  /* ---------- data ---------- */
  const defId = (p, a) => `${p.toLowerCase()}.${a.replace(/\W+/g, '').toLowerCase()}`;
  function inst(o) {
    const id = o.id || gid(); const t = o.started || Date.now();
    return Object.assign({ id, kind: 'Process', subject: o.name, bk: '', parent: '', root: id, project: o.project || 'SalesOrderApproval', version: o.version || '1.0.1', def: o.def || defId(o.project || 'SalesOrderApproval', o.name), by: ME(), completed: null,
      ctx: { startEvent: { orderId: '4500017' + Math.floor(Math.random() * 900 + 100), customer: 'Domestic US Customer 1', netAmount: 12500, currency: 'USD' } },
      logs: [{ t: 'Workflow Started', at: t, by: o.by || ME() }], tasks: [] }, o, { id, root: o.root || id });
  }
  function seed(b) {
    const so = (id, status, h, extra = {}) => { const t = hr(h); const i = inst(Object.assign({ id, name: 'Sales Order Approval', status, env: 'Public', started: t, by: 'alex.admin@example.com', bk: 'SO-' + id.slice(0, 4) }, extra));
      i.logs.push({ t: 'Decision "Approval Threshold" executed', at: t + 2e3 });
      if (status !== 'Erroneous') i.logs.push({ t: 'Task "Sales manager approval" created', at: t + 4e3 });
      i.tasks = [{ id: gid(), subject: `Approve sales order ${i.ctx.startEvent.orderId}`, status: status === 'Completed' ? 'COMPLETED' : 'READY', processor: status === 'Completed' ? 'sales.manager@example.com' : '', users: ['sales.manager@example.com'], groups: ['SalesManagers'], created: t + 4e3 }];
      if (status === 'Completed') { i.logs.push({ t: 'Task "Sales manager approval" completed by sales.manager@example.com', at: t + 36e5 }, { t: 'Workflow Completed', at: t + 36e5 + 3e3 }); i.completed = t + 36e5 + 3e3; }
      if (status === 'Erroneous') { i.logs.push({ t: 'Error in action "Get Sales Order": HTTP 503 Service Unavailable from destination S4HANA_SO', at: t + 3e3, err: true }); i.retries = 2; }
      if (status === 'Suspended') i.logs.push({ t: 'Workflow Suspended by alex.admin@example.com', at: t + 6e5 });
      if (status === 'Canceled') { i.logs.push({ t: 'Workflow Canceled by alex.admin@example.com', at: t + 7e5 }); i.completed = t + 7e5; }
      return i; };
    const l = [so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c01', 'Running', 2), so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c02', 'Erroneous', 5), so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c03', 'Suspended', 26), so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c04', 'Completed', 30), so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c05', 'Completed', 50), so('3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c06', 'Canceled', 70)];
    const sub = inst({ id: '3f1c2a8e-5b77-11ef-9c1e-eeee0a5d1c07', name: 'Notify Customer', def: 'salesorderapproval.notifycustomer', status: 'Running', env: 'Public', started: hr(1.9), parent: l[0].id, root: l[0].id, by: 'alex.admin@example.com' });
    l.splice(1, 0, sub);
    l.push(inst({ id: '7a90d3c4-5b80-11ef-a1b2-eeee0a5d1c08', kind: 'Guided Process', name: 'Onboard Supplier', def: 'supplieronboarding.onboardsupplier', project: 'SupplierOnboarding', version: '1.0.0', status: 'Running', env: 'Public', started: hr(8) }));
    const J = (automation, status, h, extra = {}) => Object.assign({ id: gid(), automation, status, project: 'InvoiceExtraction', version: '1.0.2', env: 'Public', machine: 'VM-RPA-01', login: 'svc_rpa', trigger: 'Scheduled: every hour', updated: hr(h), duration: status === 'Ready' ? 0 : 40 + Math.floor(h * 13 % 90), traces: status === 'Failed', test: false, unattended: true, child: false }, extra);
    const jobs = [J('Process Invoices', 'Running', 0.1, { duration: 0 }), J('Process Invoices', 'Ready', 0.05), J('Process Invoices', 'Successful', 1), J('Process Invoices', 'Successful', 2), J('Process Invoices', 'Failed', 3, { error: 'Element "Invoice number" not found on screen "Post Invoice" after 30 s' }),
      J('Post Invoice', 'Successful', 3.1, { child: true, trigger: '-' }), J('Process Invoices', 'Successful', 4), J('Process Invoices', 'Expired', 26, { error: 'The job was not started before its expiration date' }), J('Process Invoices', 'Canceled', 30),
      J('Process Invoices', 'Successful', 50), J('Process Invoices', 'Successful', 75), J('Fill Orders', 'Successful', 6, { project: 'FillOrdersDemo', version: '0.0.1', machine: 'LAPTOP-7F3KQ2', login: 'learner', trigger: 'Test', test: true, unattended: false }),
      J('Process Invoices', 'Successful', 120), J('Process Invoices', 'Failed', 200, { error: 'Timeout reached' }), J('Process Invoices', 'Successful', 400)];
    const ev = (pid, type, m) => ({ id: gid(), pdef: 'PO', pid, type, at: day(m), env: 'Public', ctx: { PONumber: '19001' + pid.slice(-3) } });
    b.mon = { v: 1, jobs,
      events: [ev('PO11', 'PO Initiated', 3), ev('PO11', 'PO Sent', 2.9), ev('PO12', 'PO Initiated', 2), ev('PO12', 'PO Approved', 1.5), ev('PO13', 'PO Initiated', 0.3)],
      evErrors: [{ msg: '{"processDefinitionId":"PO","eventType":"PO Shipped"}', err: 'Missing mandatory attribute processInstanceId', at: day(1) }],
      bizEvents: [{ at: hr(3), type: 'sap.s4.beh.salesorder.v1.SalesOrder.Created.v1', src: '/default/sap.s4.beh/S4HCLNT100', data: '{"SalesOrder":"4500017123"}' }, { at: hr(20), type: 'sap.s4.beh.salesorder.v1.SalesOrder.Changed.v1', src: '/default/sap.s4.beh/S4HCLNT100', data: '{"SalesOrder":"4500017101"}' }],
      notif: { on: false, thr: 80, to: '' },
      logs: [['Error', 'CALM', 'Deletion of the job schedule in CALM server failed.', 2], ['Warning', 'Agents', 'Agent VM-RPA-01 disconnected (no heartbeat for 5 minutes).', 9], ['Info', 'Triggers', 'Scheduled trigger "Process Invoices" ran.', 1], ['Info', 'Distributions', 'Job distributed to agent VM-RPA-01.', 1], ['Error', 'Jobs', 'Job "Process Invoices" failed on VM-RPA-01.', 3], ['Info', 'Alert Handlers', 'Alert "Agent Disconnected" e-mail sent to alex.admin@example.com.', 9]].map(([sev, cat, msg, h]) => ({ sev, cat, msg, at: hr(h) })),
      alerts: [{ at: hr(9), pkg: 'InvoiceExtraction', auto: 'Process Invoices', sev: 'High', name: 'Agent Disconnected', msg: 'Agent VM-RPA-01 is disconnected.' }],
      rules: [{ id: 'r1', name: 'SalesOrderRules', desc: 'Approval thresholds per sales organization', status: 'Active', ver: '3', by: 'alex.admin@example.com', at: day(12), hist: [['Activated version 3', day(12)], ['Activated version 2', day(40)], ['Created', day(90)]] }, { id: 'r2', name: 'SupplierRiskRules', desc: 'Risk score rules from the Supplier Onboarding live process', status: 'Inactive', ver: '1', by: ME(), at: day(70), hist: [['Imported from the live process package', day(70)]] }],
      quota: { att: 2, unatt: 3, changed: day(45) } };
    b.instances = [...(b.instances || []).filter(i => i.id), ...l, ...(b.instances || []).filter(i => !i.id).map(i => inst(Object.assign({}, i, { project: (b.projects.find(p => (p.artifacts || []).some(a => a.name === i.name)) || {}).name || i.name.replace(/\W+/g, ''), version: '1.0.0' })))];
  }
  function ensure() {
    const b = B(); if (!b.mon || b.mon.v !== 1) { seed(b); save(); }
    if (b.instances.some(i => !i.id)) { b.instances = b.instances.map(i => i.id ? i : inst(Object.assign({}, i, { project: (b.projects.find(p => (p.artifacts || []).some(a => a.name === i.name)) || {}).name || i.name.replace(/\W+/g, ''), version: '1.0.0' }))); save(); }
  }
  const M = () => B().mon;
  SB.monEnsure = ensure;

  /* ---------- tiles ---------- */
  const TILES = { Monitor: [['Process and Workflow Instances', 'process', 'instances'], ['Automation Jobs', 'it-system', 'jobs'], ['Acquired Events', 'inbox', 'events'], ['Automation Overview', 'line-chart', 'overview'], ['Simultaneous Quota Usage', 'measure', 'quota']],
    Manage: [['Processes and Workflows', 'workflow-tasks', 'processes'], ['Business Rules', 'decision', 'rules'], ['Triggers', 'fob-watch', 'triggers'], ['Visibility Scenarios', 'show', 'visibility']] };
  const TITLE = Object.fromEntries(Object.values(TILES).flat().map(([t, , s]) => [s, t]));
  function home() {
    const cnt = { instances: B().instances.filter(i => !['Completed', 'Canceled'].includes(i.status)).length, jobs: M().jobs.filter(j => ['Ready', 'Running'].includes(j.status)).length };
    return wrap(learn('<b>Monitoring</b> collects events from deployed processes, workflows and automation jobs: the state of the agents, the status of jobs and the business activity. You need the <b>ProcessAutomationAdmin</b> role collection.', 'docs') +
      Object.entries(TILES).map(([g, l]) => `<h2 class="ct-gh">${g}</h2><div class="ct-tiles">${l.map(([t, i, s]) => `<a class="ct-tile" href="${H(s)}"><span>${esc(t)}</span>${cnt[s] !== undefined ? `<b class="mon-num">${cnt[s]}</b>` : ''}<ui5-icon name="${i}"></ui5-icon></a>`).join('')}</div>`).join(''));
  }

  /* ---------- Process and Workflow Instances ---------- */
  function mcb(id, label, opts, sel, fn) {
    return `<div><ui5-label show-colon>${esc(label)}</ui5-label><ui5-multi-combobox id="${id}" placeholder="Select one or more" data-mcb="${cb(fn)}">${opts.map(o => `<ui5-mcb-item text="${esc(o)}" ${sel.includes(o) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox></div>`;
  }
  const bindMcb = () => $$('ui5-multi-combobox[data-mcb]').forEach(el => el.addEventListener('selection-change', () => { const fn = CB.get(el.dataset.mcb); if (fn) fn(el, [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text)); }));
  function instances() {
    const all = B().instances; const a = U.adapt; const q = U.q.toLowerCase(); const guided = U.kind !== 'Processes and Workflows';
    const l = all.filter(i => (guided ? i.kind !== 'Process' : i.kind === 'Process') && (!U.st.length || U.st.includes(i.status)) && (!U.proj.length || U.proj.includes(i.project)) && (!U.env.length || U.env.includes(i.env)) && (!U.def.length || U.def.includes(i.def))
      && (!q || [i.id, i.def, i.subject, i.bk, i.by].some(s => String(s).toLowerCase().includes(q))) && (!a.root || !i.parent) && (!a.id || i.id.includes(a.id)) && (!a.by || i.by.includes(a.by))
      && (!a.after || i.started >= Date.parse(a.after)) && (!a.before || i.started <= Date.parse(a.before) + 864e5) && (!a.cafter || (i.completed && i.completed >= Date.parse(a.cafter))) && (!a.cbefore || (i.completed && i.completed <= Date.parse(a.cbefore) + 864e5))).sort((x, y) => y.started - x.started);
    const nAdapt = Object.values(a).filter(Boolean).length;
    return wrap(crumbs({ label: 'Process and Workflow Instances' }) + `<div class="ct-card mon-fb"><div class="ct-lh"><h2>Process and Workflow Instances</h2><span class="grow"></span>${seg(['Processes and Workflows', 'Guided Processes and Variants'], U.kind, k => { U.kind = k; render(); })}</div>
      <div class="mon-fil"><ui5-input id="monQ" placeholder="Search for instances" value="${esc(U.q)}" show-clear-icon data-enter="${cb(el => { U.q = el.value; render(); })}" data-chg="${cb(el => { U.q = el.value; render(); })}" ${guided ? 'disabled' : ''}><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        ${mcb('monSt', 'Status', ['Running', 'Completed', 'Erroneous', 'Suspended', 'Canceled'], U.st, (el, v) => { U.st = v; render(); })}${mcb('monProj', 'Project', [...new Set(all.map(i => i.project))], U.proj, (el, v) => { U.proj = v; render(); })}
        ${mcb('monDef', 'Definition', [...new Set(all.map(i => i.def))], U.def, (el, v) => { U.def = v; render(); })}${mcb('monEnv', 'Environment', B().envs.map(e => e.name), U.env, (el, v) => { U.env = v; render(); })}
        <ui5-button design="Transparent" icon="filter" data-cb="${cb(adaptDlg)}">Adapt Filters${nAdapt ? ` (${nAdapt})` : ''}</ui5-button></div></div>
      <div class="ct-card">${lh('Items', l.length, `<ui5-button design="Transparent" icon="chain-link" tooltip="Copy link with filters" data-cb="${cb(() => { copy(location.href.split('#')[0] + H('instances') + '?status=' + U.st.join(',') + '&project=' + U.proj.join(',') + '&env=' + U.env.join(',')); toast('Link copied'); })}"></ui5-button>`)}` +
      table([{ h: 'Type', w: '4rem', f: i => `<span class="mon-type" title="${esc(i.kind)}">${i.kind === 'Process' ? (i.parent ? '↳' : '»') : 'G'}</span>` }, { h: 'Name', f: i => `<b>${esc(i.subject)}</b><div class="small mono muted">${esc(i.id.slice(0, 8))}…</div>` }, { h: 'Status', f: i => st(i.status) }, { h: 'Environment', f: i => esc(i.env) }, { h: 'Project', f: i => `${esc(i.project)}<div class="small">${esc(i.version)}</div>` }, { h: 'Started By', f: i => esc(i.by) }, { h: 'Started on', f: i => fmt(i.started) }],
        l, { onRow: i => go(H('instances/' + i.id)), empty: illus('NoSearchResults', 'No instances found', 'By default only instances that are not Completed or Canceled are listed. Change the Status filter to see them.', '', 'Spot') }) + '</div>', '') ;
  }
  function adaptDlg() {
    form({ title: 'Adapt Filters', values: Object.assign({ root: false }, U.adapt), fields: [{ name: 'root', label: 'Hierarchical Level: source instances only', type: 'checkbox' }, { name: 'id', label: 'Instance ID' }, { name: 'after', label: 'Started After (YYYY-MM-DD)', validate: dateErr }, { name: 'before', label: 'Started Before (YYYY-MM-DD)', validate: dateErr }, { name: 'by', label: 'Started By' }, { name: 'cafter', label: 'Completed After (YYYY-MM-DD)', validate: dateErr }, { name: 'cbefore', label: 'Completed Before (YYYY-MM-DD)', validate: dateErr }],
      submit: 'Go', onSubmit: v => { U.adapt = Object.fromEntries(Object.entries(v).filter(([k, x]) => x && !k.includes('__'))); render(); } });
  }
  const dateErr = x => !x || /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)) ? '' : 'Enter a date as YYYY-MM-DD';
  function instDetail(id) {
    const i = B().instances.find(x => x.id === id); if (!i) return wrap(crumbs({ label: 'Process and Workflow Instances', href: H('instances') }, { label: 'Not found' }) + illus('NoData', 'Instance not found', '', '', 'Spot'));
    const tab = U.itab || 'Logs'; const can = { Retry: i.status === 'Erroneous', 'Put on Hold': ['Running', 'Erroneous'].includes(i.status), Resume: i.status === 'Suspended', Cancel: !['Completed', 'Canceled'].includes(i.status), Restart: i.status !== 'Running' };
    const act = (n) => { const t = Date.now();
      const done = (msg, fn) => { fn(); i.logs.push({ t: msg, at: t, by: ME() }); commit(msg); };
      if (n === 'Retry' && i.run && SB.pa.retryInst) return done('Failed step retried', () => SB.pa.retryInst(i));
      if (n === 'Retry') done('Failed step retried', () => { i.status = 'Running'; i.logs.push({ t: 'Action "Get Sales Order" succeeded', at: t + 1 }); });
      if (n === 'Put on Hold') done('Workflow Suspended by ' + ME(), () => { i.status = 'Suspended'; });
      if (n === 'Resume') done('Workflow Resumed by ' + ME(), () => { i.status = 'Running'; });
      if (n === 'Cancel') confirmDlg('Cancel Instance', 'Canceling permanently terminates the instance. It can\'t be resumed, retried or restarted afterwards.', () => done('Workflow Canceled by ' + ME(), () => { i.status = 'Canceled'; i.completed = t; }), 'Cancel Instance', true);
      if (n === 'Restart') confirmDlg('Restart Instance', 'The instance starts again from the beginning with the same inputs. Logs and context are kept; all completed steps, including user tasks and approvals, run again.', () => done('Workflow Restarted by ' + ME(), () => { i.status = 'Running'; i.completed = null; i.tasks.forEach(k => { k.status = 'READY'; k.processor = ''; }); }), 'Restart'); };
    const subs = B().instances.filter(x => x.parent === i.id);
    return wrap(crumbs({ label: 'Process and Workflow Instances', href: H('instances') }, { label: i.subject }) +
      `<div class="ct-ehead"><div><h2 style="margin:0">${esc(i.subject)}</h2><div class="ct-emeta"><div><span class="muted">Status:</span>${st(i.status)}</div><div><span class="muted">Instance ID:</span><span class="mono">${esc(i.id)}</span></div><div><span class="muted">Definition:</span><ui5-link data-cb="${cb(() => { const p = B().projects.find(x => x.name === i.project); if (p) SB.open(p); else toast('The project is not in this lobby'); })}">${esc(i.def)}</ui5-link></div>
        <div><span class="muted">Project:</span><span>${esc(i.project)} ${esc(i.version)}</span></div><div><span class="muted">Environment:</span><span>${esc(i.env)}</span></div><div><span class="muted">Root:</span>${i.root === i.id ? '<span>This instance</span>' : `<ui5-link data-cb="${cb(() => go(H('instances/' + i.root)))}">${esc(i.root.slice(0, 8))}…</ui5-link>`}</div>${i.parent ? `<div><span class="muted">Parent:</span><ui5-link data-cb="${cb(() => go(H('instances/' + i.parent)))}">${esc(i.parent.slice(0, 8))}…</ui5-link></div>` : ''}
        <div><span class="muted">Business Key:</span><span>${esc(i.bk || '-')}</span></div><div><span class="muted">Started:</span><span>${fmt(i.started)} by ${esc(i.by)}</span></div>${i.completed ? `<div><span class="muted">Completed:</span><span>${fmt(i.completed)}</span></div>` : ''}</div></div>
        <div class="ct-eacts"><ui5-button id="monActs" design="Emphasized" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, Object.keys(can).map(n => ({ label: n, disabled: !can[n] || (i.kind !== 'Process' && !['Retry', 'Cancel'].includes(n)), fn: () => act(n) }))))}">Actions</ui5-button>
        ${i.kind === 'Process' ? `<ui5-button end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: `Subflow instances (${subs.length})`, fn: () => subDlg(subs) }, { label: `Task instances (${i.tasks.length})`, fn: () => taskDlg(i) }]))}">View Instances</ui5-button>` : ''}</div></div>
      ${tabsCb(['Logs', 'Context'], tab, t => { U.itab = t; render(); }).replace('class="tabs"', 'class="tabs ct-etabs"')}
      <div class="ct-card">${tab === 'Logs' ? lh('Logs', i.logs.length, `<ui5-button design="Transparent" icon="download" data-cb="${cb(() => dl(`instance-${i.id}-logs.json`, JSON.stringify(i.logs.map(x => ({ activity: x.t, timestamp: new Date(x.at).toISOString(), user: x.by || undefined, error: x.err || undefined })), null, 2)))}">Download</ui5-button>`) +
        (i.status === 'Erroneous' && i.retries ? `<ui5-message-strip design="Negative" hide-close-button>Remaining Retries: ${i.retries}. Next Retry Scheduled After: ${fmt(Date.now() + 15 * 6e4)}</ui5-message-strip>` : '') +
        `<ui5-timeline class="mon-tl">${i.logs.slice().reverse().map(x => `<ui5-timeline-item title-text="${esc(x.t)}" subtitle-text="${fmt(x.at)}${x.by ? ' · ' + esc(x.by) : ''}" icon="${x.err ? 'error' : /Completed|succeeded/.test(x.t) ? 'accept' : 'activity-items'}"></ui5-timeline-item>`).join('')}</ui5-timeline>`
        : lh('Context', null, `<ui5-button design="Transparent" icon="copy" data-cb="${cb(() => { copy(JSON.stringify(i.ctx, null, 2)); toast('Context copied'); })}">Copy</ui5-button>`) + `<pre class="mono mon-ctx">${esc(JSON.stringify(i.ctx, null, 2))}</pre>`}</div>`);
  }
  function subDlg(subs) {
    const { d, close } = dialogShell('Subflow Instances', 'wide');
    d.innerHTML = table([{ h: 'Name', f: i => `<b>${esc(i.subject)}</b>` }, { h: 'Status', f: i => st(i.status) }, { h: 'Started on', f: i => fmt(i.started) }], subs, { onRow: i => { close(); go(H('instances/' + i.id)); }, empty: 'This instance has not started subflows.' }) + `<div slot="footer" class="dlg-foot"><ui5-button design="Transparent" data-cb="${cb(close)}">Close</ui5-button></div>`;
  }
  function taskDlg(i) {
    const { d, close } = dialogShell('Task Instances', 'wide');
    d.innerHTML = table([{ h: 'Subject', f: k => `<b>${esc(k.subject)}</b>` }, { h: 'Status', f: k => badge(k.status, k.status === 'COMPLETED' ? 'ok' : 'info') }, { h: 'Processor', f: k => esc(k.processor || '-') }, { h: 'Recipient Users', f: k => esc(k.users.join(', ')) }, { h: 'Recipient Groups', f: k => esc(k.groups.join(', ')) },
      { h: '', w: '5rem', f: k => `<ui5-button design="Transparent" icon="edit" tooltip="Edit" ${k.status === 'COMPLETED' ? 'disabled' : ''} data-cb="${cb(() => { close(); form({ title: 'Edit Task', intro: esc(k.subject), values: { p: k.processor, u: k.users.join(', '), g: k.groups.join(', ') }, fields: [{ name: 'p', label: 'Processor' }, { name: 'u', label: 'Recipient Users (comma-separated)' }, { name: 'g', label: 'Recipient Groups (comma-separated)' }], submit: 'Save', onSubmit: v => { const sp = s => s.split(',').map(x => x.trim()).filter(Boolean); k.processor = v.p.trim(); k.users = sp(v.u); k.groups = sp(v.g); i.logs.push({ t: `Task "${k.subject}" recipients changed`, at: Date.now(), by: ME() }); commit('Task updated'); } }); })}"></ui5-button>` }], i.tasks, { empty: 'No task instances' }) + `<div slot="footer" class="dlg-foot"><ui5-button design="Transparent" data-cb="${cb(close)}">Close</ui5-button></div>`;
  }

  /* ---------- Automation Jobs ---------- */
  function jobs() {
    const f = U.jf; const since = Date.now() - RANGES[f.range] * 864e5; const all = M().jobs;
    const l = all.filter(j => j.updated >= since && (U.test || !j.test) && (!f.st.length || f.st.includes(j.status)) && (!f.auto || j.automation === f.auto) && (!f.proj || j.project === f.proj) && (!f.mach || j.machine === f.mach)).sort((a, b) => b.updated - a.updated);
    const sel = U.jsel.filter(id => l.some(j => j.id === id && j.status === 'Ready'));
    const canRetry = j => ['Failed', 'Expired', 'Canceled'].includes(j.status) && Date.now() - j.updated < 7 * 864e5 && j.unattended && !j.child;
    const sl = (id, label, opts, v, fn) => `<div><ui5-label show-colon>${label}</ui5-label><ui5-select id="${id}" data-chg="${cb(el => fn(el.selectedOption.value))}">${opts.map(o => `<ui5-option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o || 'All')}</ui5-option>`).join('')}</ui5-select></div>`;
    return wrap(crumbs({ label: 'Automation Jobs' }) + `<div class="ct-card mon-fb"><div class="mon-fil">${sl('jbRange', 'Date Range', Object.keys(RANGES), f.range, v => { f.range = v; render(); })}${sl('jbAuto', 'Automation', ['', ...new Set(all.map(j => j.automation))], f.auto, v => { f.auto = v; render(); })}
      ${mcb('jbSt', 'Status', ['Canceled', 'Expired', 'Failed', 'Ready', 'Running', 'Successful'], f.st, (el, v) => { f.st = v; render(); })}${sl('jbProj', 'Project', ['', ...new Set(all.map(j => j.project))], f.proj, v => { f.proj = v; render(); })}${sl('jbMach', 'Machine', ['', ...new Set(all.map(j => j.machine))], f.mach, v => { f.mach = v; render(); })}
      <ui5-checkbox id="jbTest" text="Include Test Jobs" ${U.test ? 'checked' : ''} data-chg="${cb(el => { U.test = el.checked; render(); })}"></ui5-checkbox></div></div>
      <div class="ct-card">${lh('Automation Jobs', l.length, `<ui5-button id="jbCancel" ${sel.length ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Cancel Jobs', `Cancel ${sel.length} job${sel.length > 1 ? 's' : ''} with the status Ready?`, () => { all.filter(j => sel.includes(j.id)).forEach(j => { j.status = 'Canceled'; j.updated = Date.now(); }); U.jsel = []; commit('Jobs canceled'); }, 'Cancel Jobs', true))}">Cancel jobs</ui5-button>`)}` +
      table([{ h: '', w: '3rem', imp: 9, f: j => j.status === 'Ready' ? `<ui5-checkbox class="jbSel" data-id="${j.id}" ${U.jsel.includes(j.id) ? 'checked' : ''} data-chg="${cb(el => { U.jsel = el.checked ? [...U.jsel, j.id] : U.jsel.filter(x => x !== j.id); render(); })}"></ui5-checkbox>` : '' }, { h: '', w: '2.5rem', imp: 9, f: j => j.error ? `<ui5-icon name="message-warning" class="sb-err" title="${esc(j.error)}"></ui5-icon>` : '' },
        { h: 'Automation', min: '8rem', imp: 9, f: j => `<b>${esc(j.automation)}</b>${j.test ? ' <span class="ct-chip">Test</span>' : ''}` }, { h: 'Status', w: '7rem', imp: 8, f: j => st(j.status) }, { h: 'Project & Version', min: '8.5rem', imp: 5, f: j => `${esc(j.project)} ${esc(j.version)}` }, { h: 'Environment', w: '6.5rem', imp: 1, f: j => esc(j.env) }, { h: 'Machine / Alias', min: '7rem', imp: 3, f: j => esc(j.machine) }, { h: 'Login', min: '6rem', imp: 0, f: j => esc(j.login) }, { h: 'Trigger', min: '7rem', imp: 2, f: j => esc(j.trigger) },
        { h: 'Last Updated', w: '6.75rem', imp: 7, f: j => fmt(j.updated) }, { h: 'Duration', w: '5rem', imp: 4, f: j => j.duration ? `${Math.floor(j.duration / 60)}m ${j.duration % 60}s` : '-' }, { h: 'Traces', w: '5.5rem', imp: 6, f: j => j.traces ? `<ui5-link data-cb="${cb(() => tracesDlg(j))}">Available</ui5-link>` : '-' },
        { h: '', pop: 'Action', w: '5rem', imp: 9, f: j => canRetry(j) ? `<ui5-button design="Transparent" data-cb="${cb(() => { all.unshift(Object.assign({}, j, { id: gid(), status: 'Ready', updated: Date.now(), error: '', traces: false })); commit('Job retried: a new job is Ready'); })}">Retry</ui5-button>` : '-' }],
        l, { popin: true, onRow: j => jobDlg(j), empty: illus('NoEntries', 'No automation jobs', 'Only jobs from productive projects are listed. Select Include Test Jobs to see jobs from design-time tests.', '', 'Spot') }) + '</div>');
  }
  function jobDlg(j) {
    const { d, close } = dialogShell(`Job: ${j.automation}`, 'wide');
    const steps = j.status === 'Ready' ? [] : ['Job started on ' + j.machine, 'Open application', 'Read input', ...(j.error ? ['Error: ' + j.error] : ['Process records', 'Job ended'])];
    d.innerHTML = `<div style="padding:.5rem 1rem">${kv([['Status', st(j.status)], ['Project', esc(j.project + ' ' + j.version)], ['Environment', esc(j.env)], ['Machine', esc(j.machine)], ['Login', esc(j.login)], ['Trigger', esc(j.trigger)], ['Job ID', `<span class="mono">${j.id}</span>`]])}
      <h4>Execution</h4><ui5-timeline>${steps.map(s => `<ui5-timeline-item title-text="${esc(s)}" icon="${s.startsWith('Error') ? 'error' : 'accept'}"></ui5-timeline-item>`).join('') || '<p class="muted">The job waits for an agent.</p>'}</ui5-timeline>
      <h4>Variables</h4><pre class="mono mon-ctx">${esc(JSON.stringify({ input: { folder: 'C:\\Invoices\\In' }, output: j.status === 'Successful' ? { posted: 12, skipped: 0 } : null }, null, 2))}</pre></div>
      <div slot="footer" class="dlg-foot"><ui5-button ${j.traces ? '' : 'disabled tooltip="No traces were recorded for this job"'} data-cb="${cb(() => { close(); tracesDlg(j); })}">View Traces</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Close</ui5-button></div>`;
  }
  function tracesDlg(j) {
    const tr = [['Start Application', 'Post Invoice', 'Success'], ['Screen recognized', 'Post Invoice', 'Success'], ['Set element "Supplier"', 'Post Invoice', 'Success'], ['Get element "Invoice number"', 'Post Invoice', 'Failed: element not found after 30 s']];
    const { d, close } = dialogShell('Traces', 'wide');
    d.innerHTML = table([{ h: 'Step', f: t => esc(t[0]) }, { h: 'Screen', f: t => esc(t[1]) }, { h: 'Result', f: t => t[2] === 'Success' ? badge('Success', 'ok') : badge(t[2], 'err') }], tr) +
      `<div slot="footer" class="dlg-foot"><ui5-button icon="download" data-cb="${cb(() => dl(`traces-${j.id}.json`, JSON.stringify(tr.map(t => ({ step: t[0], screen: t[1], result: t[2] })), null, 2)))}">Export Traces</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Close</ui5-button></div>`;
  }

  /* ---------- Acquired Events ---------- */
  function events() {
    const m = M(); const tab = U.etab; const f = U.ef;
    const ev = m.events.filter(e => (!f.pdef || e.pdef.includes(f.pdef)) && (!f.pid || e.pid.includes(f.pid)) && (!f.type || e.type.toLowerCase().includes(f.type.toLowerCase())) && (!f.env || e.env === f.env));
    const inp = (k, ph) => `<ui5-input placeholder="${ph}" value="${esc(f[k] || '')}" data-chg="${cb(el => { f[k] = el.value; render(); })}"></ui5-input>`;
    const body = {
      'Visibility Events': () => `<div class="mon-fil">${inp('pdef', 'Process Definition ID')}${inp('pid', 'Process Instance ID')}${inp('type', 'Event Type')}<ui5-select data-chg="${cb(el => { f.env = el.selectedOption.value; render(); })}"><ui5-option value="">All environments</ui5-option>${B().envs.map(e => `<ui5-option value="${esc(e.name)}" ${f.env === e.name ? 'selected' : ''}>${esc(e.name)}</ui5-option>`).join('')}</ui5-select></div>` +
        lh('Events', ev.length, `<ui5-button design="Transparent" icon="upload" data-cb="${cb(importDlg)}">Import</ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${ev.length ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Delete Events', `Delete the ${ev.length} events that match the filter? (At most 1 million events are deleted at once.)`, () => { m.events = m.events.filter(e => !ev.includes(e)); commit(`${ev.length} events deleted`); }, 'Delete', true))}"></ui5-button>`) +
        table([{ h: 'Process Definition ID', f: e => esc(e.pdef) }, { h: 'Process Instance ID', f: e => esc(e.pid) }, { h: 'Event Type', f: e => `<b>${esc(e.type)}</b>` }, { h: 'Timestamp', f: e => fmt(e.at) }, { h: 'Environment', f: e => esc(e.env) }], ev, { onRow: e => infoDlg('Event', `<pre class="mono mon-ctx">${esc(JSON.stringify({ processDefinitionId: e.pdef, processInstanceId: e.pid, eventType: e.type, timestamp: new Date(e.at).toISOString(), context: e.ctx }, null, 2))}</pre>`), empty: 'No events. Events are acquired only when the subaccount has at least one activated visibility scenario.' }),
      'Visibility Event Errors': () => lh('Errors', m.evErrors.length) + table([{ h: 'Messages', f: e => `<span class="mono small">${esc(e.msg)}</span>` }, { h: 'Errors', f: e => `<span class="sb-err">${esc(e.err)}</span>` }, { h: 'Timestamp', f: e => fmt(e.at) }], m.evErrors, { empty: 'No errors in the last 30 days. The error log is deleted after 30 days.' }),
      'Business Events': () => lh('Business Events', m.bizEvents.length, `<ui5-button design="Transparent" icon="download" tooltip="Download Business Events" data-cb="${cb(() => dl('business-events.csv', 'Timestamp;Event Type;Source;Data Received\n' + m.bizEvents.map(e => [new Date(e.at).toISOString(), e.type, e.src, e.data.replace(/;/g, ',')].join(';')).join('\n'), 'text/csv'))}"></ui5-button>`) +
        table([{ h: 'Timestamp', f: e => fmt(e.at) }, { h: 'Event Type', f: e => `<span class="mono small">${esc(e.type)}</span>` }, { h: 'Source', f: e => `<span class="mono small">${esc(e.src)}</span>` }, { h: 'Data Received', f: e => `<span class="mono small">${esc(e.data)}</span>` }], m.bizEvents, { empty: 'No business events in the last 7 days.' }),
    };
    return wrap(crumbs({ label: 'Acquired Events' }) + learn('Events pushed to the <b>process visibility</b> capability, the errors while consuming them, and SAP business events (for event triggers) from the last 7 days. Events sent to a subaccount without an activated visibility scenario are not acquired.', 'docs') +
      `<div class="ct-lh" style="margin-top:.5rem"><span class="grow"></span><ui5-button icon="bell" data-cb="${cb(notifDlg)}">Manage Notifications</ui5-button></div>` +
      tabsCb(Object.keys(body), tab, t => { U.etab = t; render(); }) + `<div class="ct-card">${body[tab]()}</div>`);
  }
  function importDlg() {
    form({ title: 'Import Events', intro: 'Choose a JSON file with an array of events. Each event needs processDefinitionId, processInstanceId, eventType and timestamp; context is optional. Timestamps are taken from your time zone and converted to UTC.', fields: [{ name: 'file', label: 'File', type: 'file', accept: '.json', req: true }], submit: 'Import',
      onSubmit: v => { let a; try { a = JSON.parse(v.file); } catch (e) { return 'The file is not valid JSON: ' + e.message; } if (!Array.isArray(a)) return 'The file must contain an array of events';
        const bad = a.filter(e => !e.processDefinitionId || !e.processInstanceId || !e.eventType || isNaN(Date.parse(e.timestamp)));
        bad.forEach(e => M().evErrors.unshift({ msg: JSON.stringify(e).slice(0, 200), err: 'Missing or invalid mandatory attribute', at: Date.now() }));
        a.filter(e => !bad.includes(e)).forEach(e => M().events.unshift({ id: gid(), pdef: e.processDefinitionId, pid: e.processInstanceId, type: e.eventType, at: Date.parse(e.timestamp), env: 'Public', ctx: e.context || {} }));
        commit(`${a.length - bad.length} events imported${bad.length ? `, ${bad.length} rejected (see Visibility Event Errors)` : ''}`); } });
  }
  function notifDlg() {
    const n = M().notif;
    form({ title: 'Manage Notifications', intro: 'Get an e-mail when the acquired event count reaches the threshold or exceeds the maximum. Needs an SMTP mail destination, SAP Build Work Zone with a Notifications site, the NotificationAdministrator role collection and the destination <span class="mono">Alert_Notification_Connectivity_ANS</span>.',
      values: { on: n.on, thr: n.thr, to: n.to }, fields: [{ name: 'on', label: 'Enable Notifications', type: 'switch' }, { name: 'thr', label: 'Threshold (% of the maximum event count)', type: 'number', req: true, show: v => v.on, validate: x => +x >= 1 && +x <= 100 ? '' : 'Enter 1 to 100' }, { name: 'to', label: 'Recipients (comma-separated e-mails)', show: v => v.on, validate: x => !x || x.split(',').every(s => /^\S+@\S+\.\S+$/.test(s.trim())) ? '' : 'Enter valid e-mail addresses' }],
      submit: 'Save', onSubmit: v => { Object.assign(n, { on: v.on, thr: +v.thr || n.thr, to: v.to || '' }); const dest = ((Cockpit.SA('sa-build') || {}).dests || []).some(d => d.name === 'Alert_Notification_Connectivity_ANS'); commit(v.on && !dest ? 'Saved. Note: the destination Alert_Notification_Connectivity_ANS does not exist yet in subaccount Build-Dev' : 'Notification settings saved'); } });
  }

  /* ---------- Automation Overview ---------- */
  function overview() {
    const m = M(); const jobsL = m.jobs.filter(j => U.test || !j.test); const ag = B().agents || [];
    const bar = (label, n, max) => `<div class="mon-bar"><div class="mon-bl"><span>${label}</span><span>${n}</span></div><div class="mon-bt"><div style="width:${max ? Math.round(n / max * 100) : 0}%"></div></div></div>`;
    const on = ['Ready', 'Running', 'Pending', 'Waiting'].map(s => [s, jobsL.filter(j => j.status === s).length]); const onT = on.reduce((a, x) => a + x[1], 0);
    const agS = ['Starting', 'Idle', 'Running', 'Busy'].map(s => [s, ag.filter(a => a.status === s).length]); const disc = ag.filter(a => a.status === 'Disconnected').length;
    const days = RANGES[U.hist]; const since = Date.now() - days * 864e5; const done = jobsL.filter(j => j.updated >= since && ['Successful', 'Canceled', 'Failed', 'Expired'].includes(j.status));
    const body = {
      Status: () => `<div class="mon-cards"><div class="mon-c" data-cb="${cb(() => { U.jf.st = ['Ready', 'Running']; go(H('jobs')); })}"><div class="mon-ch"><b>Ongoing Jobs</b><b>${onT}</b></div>${on.map(([s, n]) => bar(s, n, onT)).join('')}</div>
        <div class="mon-c" data-cb="${cb(() => go('#/build/control/agents'))}"><div class="mon-ch"><b>Agents</b><b>${ag.length}</b></div><div class="mon-bl"><span>Connected</span><span>${ag.length - disc}</span></div>${agS.map(([s, n]) => `<div class="mon-bl ind"><span>${s}</span><span>${n}</span></div>`).join('')}<div class="mon-bl"><span>Disconnected</span><span>${disc}</span></div></div></div>`,
      History: () => { const buckets = days === 1 ? 12 : days; const w = (days * 864e5) / buckets; const counts = Array.from({ length: buckets }, (_, k) => done.filter(j => j.updated >= since + k * w && j.updated < since + (k + 1) * w).length); const mx = Math.max(1, ...counts);
        const W = 640, Hh = 160; const bw = W / buckets;
        const lbl = k => { const t = new Date(since + k * w); return days === 1 ? t.toLocaleTimeString('en-US', { hour: 'numeric' }) : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
        return `<div class="ct-lh"><span class="grow"></span>${seg(Object.keys(RANGES), U.hist, h => { U.hist = h; render(); })}</div><div class="mon-cards"><div class="mon-c grow2"><b>Jobs executed ${U.hist === 'Today' ? 'today' : 'in the ' + U.hist.toLowerCase()}</b>
          <svg class="mon-chart" viewBox="0 0 ${W} ${Hh + 24}" role="img" aria-label="Executed jobs per ${days === 1 ? '2 hours' : 'day'}">${[0.5, 1].map(f => `<line x1="0" x2="${W}" y1="${Hh - f * Hh}" y2="${Hh - f * Hh}" stroke="#e5e5e5"/>`).join('')}<line x1="0" x2="${W}" y1="${Hh}" y2="${Hh}" stroke="#8396a8"/>
          ${counts.map((c, k) => `<g><rect x="${k * bw + bw * 0.3}" y="${Hh - c / mx * (Hh - 10)}" width="${Math.max(2, bw * 0.4)}" height="${c / mx * (Hh - 10)}" rx="2" fill="#5b738b"><title>${lbl(k)}: ${c} job${c === 1 ? '' : 's'}</title></rect><rect x="${k * bw}" y="0" width="${bw}" height="${Hh}" fill="transparent"><title>${lbl(k)}: ${c} job${c === 1 ? '' : 's'}</title></rect></g>`).join('')}
          ${counts.map((c, k) => k % Math.ceil(buckets / 6) === 0 ? `<text x="${k * bw + bw / 2}" y="${Hh + 16}" font-size="11" text-anchor="middle" fill="#556b82">${lbl(k)}</text>` : '').join('')}</svg></div>
          <div class="mon-c"><div class="mon-ch"><b>Executed Jobs</b><b>${done.length}</b></div>${['Successful', 'Canceled', 'Failed', 'Expired'].map(s => bar(s, done.filter(j => j.status === s).length, done.length)).join('')}</div></div>`; },
      'Quota Consumption': () => quotaBody(),
    };
    return wrap(crumbs({ label: 'Automation Overview' }) + `<div class="ct-card"><div class="ct-lh"><h2>Automation Overview</h2><span class="grow"></span><ui5-button data-cb="${cb(logsDlg)}">Logs</ui5-button><ui5-button data-cb="${cb(alertsDlg)}">Alerts</ui5-button><ui5-button data-cb="${cb(exportDlg)}">Data Export</ui5-button></div>
      <div class="mon-fil"><ui5-checkbox id="ovTest" text="Include Test Jobs" ${U.test ? 'checked' : ''} data-chg="${cb(el => { U.test = el.checked; render(); })}"></ui5-checkbox><span class="small muted">Status as of ${fmt(Date.now())}</span></div></div>` +
      tabsCb(Object.keys(body), U.otab, t => { U.otab = t; render(); }) + `<div class="ct-card">${body[U.otab]()}</div>`);
  }
  function logsDlg() {
    const L = M().logs; const v = { r: 'Last 7 Days', sev: '', cat: '' };
    const { d, close } = dialogShell('Logs', 'xl');
    const draw = () => { const l = L.filter(x => x.at >= Date.now() - RANGES[v.r] * 864e5 && (!v.sev || x.sev === v.sev) && (!v.cat || x.cat === v.cat));
      const sl = (k, label, opts) => `<div><ui5-label>${label}</ui5-label><ui5-select data-k="${k}">${opts.map(o => `<ui5-option value="${o}" ${v[k] === o ? 'selected' : ''}>${o || 'Select...'}</ui5-option>`).join('')}</ui5-select></div>`;
      d.innerHTML = `<div style="padding:.5rem 1rem"><div class="mon-fil">${sl('r', 'Date Range', Object.keys(RANGES))}${sl('sev', 'Severity', ['', 'Error', 'Warning', 'Info'])}${sl('cat', 'Category', ['', 'Jobs', 'Agents', 'Triggers', 'Distributions', 'CALM', 'Alert Handlers'])}</div>
        <div class="ct-lh"><b>Items (${l.length})</b><span class="grow"></span><ui5-button design="Transparent" id="lgDl">Download</ui5-button></div>${table([{ h: 'Last updated', f: x => fmt(x.at) }, { h: 'Severity', f: x => badge(x.sev, x.sev === 'Error' ? 'err' : x.sev === 'Warning' ? 'warn' : 'info') }, { h: 'Category', f: x => esc(x.cat) }, { h: 'Message', f: x => esc(x.msg) }], l)}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="lgClose">Close</ui5-button></div>`;
      $$('ui5-select[data-k]', d).forEach(s => s.addEventListener('change', () => { v[s.dataset.k] = s.selectedOption.value; draw(); }));
      $('#lgDl', d).addEventListener('click', () => dl('logs.csv', 'Last updated;Severity;Category;Message\n' + l.map(x => [new Date(x.at).toISOString(), x.sev, x.cat, x.msg].join(';')).join('\n'), 'text/csv'));
      $('#lgClose', d).addEventListener('click', close); };
    draw();
  }
  function alertsDlg() {
    const { d, close } = dialogShell('Alert Logs', 'xl');
    d.innerHTML = `<div style="padding:.5rem 1rem">${table([{ h: 'Last Updated', f: x => fmt(x.at) }, { h: 'Package', f: x => esc(x.pkg) }, { h: 'Automation', f: x => esc(x.auto) }, { h: 'Severity', f: x => badge(x.sev, 'err') }, { h: 'Alert Name', f: x => esc(x.name) }, { h: 'Message', f: x => esc(x.msg) }], M().alerts, { empty: illus('NoEntries', 'No alerts', 'Alerts raised by alert handlers show here.', '', 'Spot') })}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" data-cb="${cb(close)}">Close</ui5-button></div>`;
  }
  function exportDlg() {
    const per = { 'Historical Job Data': 1, Distribution: 0.4, 'Business Activity Data': 2.5 };
    const count = v => { const n = Math.round(M().jobs.filter(j => j.updated >= Date.now() - RANGES[v.r] * 864e5).length * per[v.t] * 37); return n; };
    form({ title: 'Data Export', size: 'sm', values: { t: 'Historical Job Data', r: 'Last 30 Days' },
      fields: [{ name: 't', label: 'Type of records', type: 'select', placeholder: false, options: Object.keys(per) }, { name: 'r', label: 'Date range', type: 'select', placeholder: false, options: Object.keys(RANGES) }, { name: 'info', type: 'html', html: v => `<ui5-message-strip hide-close-button>${count(v)} records will be exported. ${v.t === 'Historical Job Data' ? 'Limited to 2 million records, kept 2 years.' : v.t === 'Distribution' ? 'Limited to 10,000 records, kept 30 days.' : 'Limited to 50,000 records, kept 90 days. The file can contain personal data such as logins and machine names.'}</ui5-message-strip>` }],
      submit: 'Download CSV', onSubmit: v => { dl(v.t.toLowerCase().replace(/ /g, '-') + '.csv', 'jobId;automation;status;machine;login;updated\n' + M().jobs.map(j => [j.id, j.automation, j.status, j.machine, j.login, new Date(j.updated).toISOString()].join(';')).join('\n'), 'text/csv'); toast(`${count(v)} records exported`); } });
  }
  function quotaBody() {
    const q = M().quota; const W = 640, Hh = 120; const days = Array.from({ length: 30 }, (_, k) => { const t = day(29 - k); const jobsD = M().jobs.filter(j => j.updated >= t - 864e5 / 2 && j.updated < t + 864e5 / 2); return { t, a: Math.min(q.att, jobsD.filter(j => !j.unattended).length), u: Math.min(q.unatt, jobsD.filter(j => j.unattended).length ? 1 + (k % 3 === 0 ? 1 : 0) : 0) }; });
    const mx = Math.max(q.att, q.unatt); const bw = W / 30;
    return `<div class="mon-cards"><div class="mon-c"><div class="mon-ch"><b>Today</b></div><div class="mon-bl"><span>Attended automations running simultaneously</span><span>${M().jobs.filter(j => !j.unattended && j.status === 'Running').length} / ${q.att}</span></div><div class="mon-bl"><span>Unattended automations running simultaneously</span><span>${M().jobs.filter(j => j.unattended && j.status === 'Running').length} / ${q.unatt}</span></div></div>
      <div class="mon-c"><div class="mon-ch"><b>Quota Management</b></div><div class="mon-bl"><span>Attended automations</span><span>${q.att}</span></div><div class="mon-bl"><span>Unattended automations</span><span>${q.unatt}</span></div><div class="small muted">Last changed ${fmt(q.changed)}. Change it in the BTP cockpit: subaccount → Entitlements → SAP Build Process Automation.</div><ui5-link data-cb="${cb(() => go('#/cockpit'))}">Open the BTP cockpit</ui5-link></div></div>
      <div class="mon-c"><b>Simultaneous usage, last 30 days</b> <span class="small muted">(hover a day)</span><div class="mon-leg"><span><i class="sq a"></i>Attended</span><span><i class="sq u"></i>Unattended</span><span><i class="ln"></i>Quota (unattended)</span></div>
      <svg class="mon-chart" viewBox="0 0 ${W} ${Hh + 22}" role="img" aria-label="Simultaneous jobs per day">${days.map((x, k) => `<g><rect x="${k * bw + 2}" y="${Hh - x.u / mx * Hh}" width="${bw / 2 - 3}" height="${x.u / mx * Hh}" rx="2" fill="#0070f2"/><rect x="${k * bw + bw / 2}" y="${Hh - x.a / mx * Hh}" width="${bw / 2 - 3}" height="${x.a / mx * Hh}" rx="2" fill="#c35500"/><rect x="${k * bw}" y="0" width="${bw}" height="${Hh}" fill="transparent"><title>${new Date(x.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: unattended ${x.u} of ${q.unatt}, attended ${x.a} of ${q.att}</title></rect></g>`).join('')}
      <line x1="0" x2="${W}" y1="${Hh - q.unatt / mx * Hh}" y2="${Hh - q.unatt / mx * Hh}" stroke="#556b82" stroke-dasharray="4 3"/><line x1="0" x2="${W}" y1="${Hh}" y2="${Hh}" stroke="#8396a8"/>${[0, 10, 20, 29].map(k => `<text x="${k === 0 ? 2 : k === 29 ? W - 2 : k * bw + bw / 2}" y="${Hh + 15}" font-size="11" text-anchor="${k === 0 ? 'start' : k === 29 ? 'end' : 'middle'}" fill="#556b82">${new Date(days[k].t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>`).join('')}</svg></div>`;
  }
  const quota = () => wrap(crumbs({ label: 'Simultaneous Quota Usage' }) + learn('How many attended and unattended automation jobs ran at the same time, compared with the quota of your tenant. The quota is set in the entitlements of the SAP Build Process Automation service in your BTP subaccount.', 'docs') + `<div class="ct-card">${quotaBody()}</div>`);

  /* ---------- Manage ---------- */
  function deployed() { return B().projects.flatMap(p => (p.versions || []).filter(v => v.state === 'Deployed').flatMap(v => (p.artifacts || []).filter(a => a.kind === 'Process').map(a => ({ p, v, a, env: B().envs.find(e => e.name === v.env) || B().envs[0] })))); }
  function processes() {
    const l = deployed();
    return wrap(crumbs({ label: 'Processes and Workflows' }) + `<div class="ct-card">${lh('Processes and Workflows', l.length)}` + table([{ h: 'Name', f: x => `<b>${esc(x.a.name)}</b><div class="small mono">${esc(defId(x.p.name, x.a.name))}</div>` }, { h: 'Project', f: x => `${esc(x.p.name)} ${esc(x.v.v)}` }, { h: 'Environment', f: x => esc(x.v.env) },
      { h: 'Running', f: x => B().instances.filter(i => i.def === defId(x.p.name, x.a.name) && i.status === 'Running').length }, { h: 'Erroneous', f: x => { const n = B().instances.filter(i => i.def === defId(x.p.name, x.a.name) && i.status === 'Erroneous').length; return n ? `<span class="sb-err">${n}</span>` : '0'; } },
      { h: '', w: '16rem', f: x => `<ui5-button data-cb="${cb(() => { U.def = [defId(x.p.name, x.a.name)]; U.st = []; go(H('instances')); })}">Show Instances</ui5-button><ui5-button data-cb="${cb(() => SB.ctStart ? SB.ctStart(x.env, x) : toast('Open Control Tower first'))}">Start New Instance</ui5-button>` }], l, { empty: 'No processes deployed. Release and deploy a process project from the lobby.' }) + '</div>');
  }
  function rules() {
    const l = M().rules;
    return wrap(crumbs({ label: 'Business Rules' }) + learn('<b>Manage Rule Projects</b>: business rules projects imported with live process packages. Projects here are Business Rules projects, not lobby projects; they can\'t be moved between the two. Rules are consumed through public REST APIs.', 'docs') +
      `<div class="ct-card">${lh('Projects', l.length, `<ui5-button icon="upload" data-cb="${cb(() => form({ title: 'Import Project', fields: [{ name: 'file', label: 'Zip file from your file system', type: 'file', accept: '.zip,.json', req: true }], submit: 'Import', onSubmit: v => { const n = (v.file__name || 'ImportedRules').replace(/\.\w+$/, ''); if (l.some(r => r.name === n)) return 'A project with this name exists'; l.push({ id: uid('r'), name: n, desc: 'Imported project', status: 'Inactive', ver: '1', by: ME(), at: Date.now(), hist: [['Imported', Date.now()]] }); commit('Project imported'); } }))}">Import</ui5-button>`)}` +
      table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Description', f: r => esc(r.desc) }, { h: 'Status', f: r => badge(r.status, r.status === 'Active' ? 'ok' : '') }, { h: 'Version', f: r => esc(r.ver) }, { h: 'Changed By', f: r => esc(r.by) }, { h: 'Changed On', f: r => fmt(r.at) },
        { h: 'Actions', w: '6rem', f: r => `<ui5-button design="Transparent" icon="overflow" tooltip="Actions" data-cb="${cb(el => showMenu(el, [{ label: 'History', icon: 'history', fn: () => infoDlg('History: ' + r.name, `<ui5-timeline>${r.hist.map(h => `<ui5-timeline-item title-text="${esc(h[0])}" subtitle-text="${fmt(h[1])}"></ui5-timeline-item>`).join('')}</ui5-timeline>`) }, { label: r.status === 'Active' ? 'Deactivate' : 'Activate', fn: () => { r.status = r.status === 'Active' ? 'Inactive' : 'Active'; if (r.status === 'Active') r.ver = String(+r.ver + 1); r.at = Date.now(); r.hist.unshift([r.status === 'Active' ? 'Activated version ' + r.ver : 'Deactivated', r.at]); commit('Project ' + r.status.toLowerCase()); } }, { label: 'Export', icon: 'download', fn: () => dl(r.name + '.json', JSON.stringify({ project: r.name, version: r.ver, description: r.desc }, null, 2)) }, null, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Project', `Delete the rules project <b>${esc(r.name)}</b>?`, () => { M().rules = l.filter(x => x !== r); commit('Project deleted'); }, 'Delete', true) }]))}"></ui5-button>` }], l) + '</div>');
  }
  function triggers() {
    const l = deployed().map(x => ({ ...x, t: x.a.trigger || 'Form', st: ((x.env && x.env.trig) || {})[x.a.id] || 'Active' }));
    return wrap(crumbs({ label: 'Triggers' }) + `<div class="ct-card">${lh('Triggers', l.length)}` + table([{ h: 'Trigger Name', f: x => `<b>${esc(x.a.name)} ${x.t === 'Form' ? 'form' : 'trigger'}</b>` }, { h: 'Type', f: x => esc(x.t) }, { h: 'Project', f: x => `${esc(x.p.name)} ${esc(x.v.v)}` }, { h: 'Environment', f: x => esc(x.v.env) }, { h: 'Status', f: x => badge(x.st, x.st === 'Active' ? 'ok' : '') },
      { h: '', w: '10rem', f: x => `<ui5-button data-cb="${cb(() => { if (!x.env) return; x.env.trig = x.env.trig || {}; x.env.trig[x.a.id] = x.st === 'Active' ? 'Inactive' : 'Active'; commit('Trigger ' + x.env.trig[x.a.id].toLowerCase()); })}">${x.st === 'Active' ? 'Deactivate' : 'Activate'}</ui5-button>` }], l, { empty: 'No triggers. Triggers come with deployed processes and automations.' }) + '</div>');
  }
  const visibility = () => wrap(crumbs({ label: 'Visibility Scenarios' }) + learn('Visibility scenarios track the performance of processes from the events they acquire. You create one in a process project, deploy it, and then follow its instances in the Process Workspace.', 'docs') +
    `<div class="ct-card">${lh('Visibility Scenarios', 0)}${illus('NoEntries', 'No visibility scenarios deployed', 'Add a visibility scenario to a process project, release and deploy it. Its events then show under Acquired Events.', `<ui5-button data-cb="${cb(() => go(H('events')))}">Acquired Events</ui5-button>`, 'Spot')}</div>`);

  const PAGES = { instances: id => id ? instDetail(id) : instances(), jobs, events, overview, quota, processes, rules, triggers, visibility };
  SB.MON_TITLE = TITLE;
  SB.pages.monitoring = ctx => {
    SB.ensure(); if (SB.ctEnsure) SB.ctEnsure(); ensure();
    const [, id, a] = ctx.parts; if (!id) return home();
    if (id === 'instances' && ctx.q && ctx.q.status !== undefined) { U.st = ctx.q.status ? ctx.q.status.split(',') : []; U.proj = ctx.q.project ? ctx.q.project.split(',') : []; U.env = ctx.q.env ? ctx.q.env.split(',') : []; }
    const f = PAGES[id]; if (!f) return wrap(illus('NoData', 'Page not found', '', `<ui5-button data-cb="${cb(() => go(H()))}">Monitoring</ui5-button>`));
    const r = f(a); r.after = bindMcb; return r;
  };
})();
