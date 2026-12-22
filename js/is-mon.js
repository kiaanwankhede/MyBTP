/* SAP Integration Suite, Cloud Integration: Monitor › Integrations and APIs.
   Overview with tile sections, Message Status Overview, Monitor Message Processing (filters, messages,
   details with Status / Properties / Logs / Attachments / Artifact Details, run steps and trace),
   Manage Integration Content (deployed artifacts, endpoints, log configuration, restart, undeploy),
   and an HTTP client (learning tool that stands in for Postman) to call deployed endpoints.
   The Runtime select switches between Cloud Integration (integration flows) and the Integration Cell (API artifacts, MCP servers).
   Sources: SAP Help "Monitor", "Monitor Message Status Overview", "Monitor Message Processing", "Message Status",
   "Message Processing Log", "Monitor APIs and MCP Servers", "Manage Integration Content", "Setting Log Levels", "Runtime Status", "Endpoint Visualization". */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I;
  const R = () => IS.rtStore();
  const UI = () => IS.ui;
  const B = (...a) => IS.B(...a);
  const STATUSES = ['Completed', 'Processing', 'Retry', 'Escalated', 'Failed', 'Cancelled', 'Discarded', 'Abandoned'];
  IS.MSG_STATUSES = STATUSES;
  const TIMES = [['min', 'Past Minute', 60e3], ['hour', 'Past Hour', 3600e3], ['day', 'Past 24 Hours', 864e5], ['week', 'Past Week', 6048e5], ['month', 'Past Month', 2592e6]];
  const timeL = k => (TIMES.find(t => t[0] === k) || TIMES[1])[1];
  const stColor = s => ({ Completed: 'Positive', Failed: 'Negative', Retry: 'Critical', Escalated: 'Critical', Processing: 'Information' }[s] || 'None');
  const stTxt = s => `<span class="is-st ${stColor(s)}">${esc(s)}</span>`;
  const ms = n => n >= 1000 ? `${Math.floor(n / 1000)} sec ${n % 1000} ms` : `${n} ms`;
  IS.fmtMs = ms;
  const M = (...p) => H('monitor', 'integrations', ...p);

  /* ---------- runtimes ---------- */
  const FLOW = 'Cloud Integration'; const CELL = 'Integration Cell'; const rts = () => [FLOW, ...(IS.mcp && IS.mcp.icStatus() === 'Active' ? [CELL] : [])];
  const cell = () => UI().mrt === CELL && rts().length > 1; const onCell = a => a.type === 'API' || a.type === 'MCPServer';
  // links set the runtime once: ?rt=cell, or the artifact they point to
  const useRt = (q, a) => { if (UI().mrtKey === location.hash) return; UI().mrtKey = location.hash; if (q.rt || a) UI().mrt = q.rt === 'cell' || (a && onCell(a)) ? CELL : FLOW; };
  const rtSel = () => `<div class="is-rt"><ui5-label show-colon>Runtime</ui5-label><ui5-select id="isRuntime">${rts().map(r => `<ui5-option ${(r === CELL) === cell() ? 'selected' : ''}>${r}</ui5-option>`).join('')}</ui5-select></div>`;
  const wireRt = () => $('#isRuntime')?.addEventListener('change', e => { UI().mrt = e.target.selectedOption.textContent.trim(); UI().mpSel = null; UI().ciSel = null; render(); });
  // the calls of API artifacts and MCP servers (the log of the gateway in is-mcp.js) as messages; equal calls of a load test are one message
  const cellMsgs = () => (IS.st().mcpLog || []).slice().reverse().map(e => {
    const a = IS.art(e.art); const n = e.n || 1; const dur = Math.round(e.ms / n); const t0 = e.t - dur; const own = Math.max(1, Math.round((e.ms - e.tms) / n)); const run = e.run || []; const fail = e.err === 'policy' ? run.length - 1 : -1; const at = i => Math.round(own * (i + 1) / (run.length + 2));
    const steps = run.map((s, i) => ({ step: s, type: 'Policy or Step', ms: at(i), error: i === fail, id: 'r' + i }));
    if (e.tv) steps.push({ step: `Call of ${e.tv}`, type: e.tt || 'Target', ms: at(run.length), error: e.err === 'target', id: 'tg', info: `Response time of the target: ${ms(Math.round(e.tms / n))}` });
    steps.push({ step: 'Response to the caller', type: 'Response', ms: dur, error: !!e.err && !steps.some(s => s.error), id: 'rs', info: `Status ${e.st}` });
    const trace = e.tr ? steps.map((s, i) => ({ step: s.step, id: s.id, before: { body: e.tr[i === steps.length - 1 ? 1 : 0], h: { 'content-type': 'application/json' }, p: {} } })) : [];
    return { id: e.id, corr: e.corr || e.id, pred: e.corr || '', art: a ? a.aid : e.name, artId: e.art, artName: e.name, pkg: a ? (IS.pkg(a._pkg) || {}).name || '' : '', type: e.kind === 'MCP' ? 'MCP' : 'API', status: e.err ? 'Failed' : 'Completed', start: new Date(t0).toISOString(), end: new Date(e.t).toISOString(), dur, level: e.lv || 'Info',
      sender: e.agent || 'Unidentified', receiver: e.tv || '', mtype: e.kind === 'MCP' && e.tool ? `${e.m} ${e.tool}` : e.m, appId: '', custom: '', err: e.err ? `${e.st}: ${e.msg || 'The call failed.'}` : '', steps, trace, chp: n > 1 ? [['Equal calls in this minute', String(n)]] : [], persist: [], att: [] };
  });
  const msgsAll = () => (cell() ? cellMsgs() : R().msgs);

  /* ---------- nav ---------- */
  IS.navMore = IS.navMore || [];
  IS.navMore.push(items => { if (IS.active('ci')) items.push({ label: 'Monitor', icon: 'vertical-bar-chart', children: [{ label: 'Integrations and APIs', href: M() }] }); });

  /* ---------- tiles ---------- */
  const defTiles = () => [{ id: 't1', title: 'All Artifacts', time: 'hour', status: 'All', type: 'All' }, { id: 't2', title: 'All Artifacts', time: 'hour', status: 'Failed', type: 'All' }, { id: 't3', title: 'All Artifacts', time: 'hour', status: 'Retry', type: 'All' }, { id: 't4', title: 'All Artifacts', time: 'hour', status: 'Completed', type: 'All' }];
  const tiles = () => { const s = R(); if (!s.monTiles) s.monTiles = defTiles(); return s.monTiles; };
  const ciTiles = () => { const s = R(); if (!s.ciTiles) s.ciTiles = [{ id: 'c1', status: 'All', type: 'All' }, { id: 'c2', status: 'Started', type: 'All' }, { id: 'c3', status: 'Error', type: 'All' }]; return s.ciTiles; };
  const msgsIn = f => { const lim = Date.now() - ((TIMES.find(t => t[0] === f.time) || TIMES[1])[2]); const inT = m => f.time === 'custom' && f.from ? (t => t >= +f.from && t < +f.to)(Date.parse(m.start)) : Date.parse(m.end || m.start) >= lim; return msgsAll().filter(m => inT(m) && (f.status === 'All' || !f.status || m.status === f.status) && (!f.type || f.type === 'All' || m.type === f.type) && (!f.art || !f.art.length || f.art.includes(m.art)) && (!f.pkg || f.pkg === 'All' || m.pkg === f.pkg) && (!f.level || f.level === 'All' || m.level === f.level)); };
  const deployed = () => IS.allArts().filter(a => a.rt && onCell(a) === cell());
  const ciCount = t => deployed().filter(a => (t.status === 'All' || (t.status === 'Error' ? a.rt.status === 'Error' : a.rt.status === t.status)) && (t.type === 'All' || a.type === t.type)).length;
  function tileEdit(t, list, kind) {
    form({ title: kind === 'msg' ? 'Edit Tile' : 'Edit Tile', size: 'sm', fields: kind === 'msg' ? [{ name: 'title', label: 'Title', value: t.title, req: true }, { name: 'time', label: 'Time', type: 'select', placeholder: false, value: t.time, options: TIMES.map(x => ({ v: x[0], l: x[1] })) }, { name: 'status', label: 'Status', type: 'select', placeholder: false, value: t.status, options: ['All', ...STATUSES] }, { name: 'type', label: 'Type', type: 'select', placeholder: false, value: t.type, options: ['All', 'Integration Flow', 'API', 'OData API', 'SOAP API', 'REST API'] }]
      : [{ name: 'status', label: 'Status', type: 'select', placeholder: false, value: t.status, options: ['All', 'Started', 'Starting', 'Error', 'Stopping'] }, { name: 'type', label: 'Type', type: 'select', placeholder: false, value: t.type, options: ['All', ...(cell() ? ['API', 'MCPServer'] : ['IntegrationFlow', 'ValueMapping', 'ScriptCollection'])].map(v => ({ v, l: v === 'All' ? 'All' : IS.TYPES[v][0] })) }],
      submit: 'OK', onSubmit: v => { Object.assign(t, v); if (!list.includes(t)) list.push(t); commit('Tile saved'); } });
  }
  const tileMenu = (el, t, list, kind) => showMenu(el, [{ label: 'Edit', icon: 'edit', fn: () => tileEdit(t, list, kind) }, { label: 'Delete', icon: 'delete', fn: () => { list.splice(list.indexOf(t), 1); commit('Tile deleted'); } }]);

  /* ---------- overview ---------- */
  function overview() {
    useRt(qs()); const ic = cell(); const tl = tiles(); const ct = ciTiles();
    const T = (id, title, sub, num, foot, href, cls = '', menu = '') => `<a class="is-mtile ${cls}" ${href ? `href="${href}"` : ''} id="${id}">${menu}<div class="h"><b>${esc(title)}</b><span>${esc(sub)}</span></div><div class="n">${num === null ? '' : `<span>${num}</span>`}</div><div class="f">${foot}</div></a>`;
    const msgTile = t => { const n = msgsIn(t).length; return T('isMt-' + t.id, t.title, timeL(t.time), n, `${t.status === 'All' ? 'Messages' : esc(t.status)}`, M('messages') + `?t=${t.id}`, t.status === 'Failed' && n ? 'err' : '', `<ui5-button design="Transparent" icon="overflow" class="is-tmenu" data-cb="${cb(el => tileMenu(el, t, tl, 'msg'))}"></ui5-button>`); };
    const sec = (h, inner) => `<section class="is-msec"><h3>${esc(h)}</h3><div class="is-mtiles">${inner}</div></section>`;
    const icoTile = (id, title, icon, href, sub = '') => `<a class="is-mtile ico" href="${href}" id="${id}"><div class="h"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><div class="n">${I(icon)}</div></a>`;
    const html = `<div class="is-page"><div class="is-mhead"><ui5-breadcrumbs class="is-bc"><ui5-breadcrumbs-item>Overview</ui5-breadcrumbs-item></ui5-breadcrumbs>${rtSel()}</div>
      <div class="is-mbody">${learn(ic ? 'The Integration Cell runs your API artifacts and MCP servers. Every call makes a message with its status, the policies that ran and the error text of a failed call. Set the log level of an artifact to <b>Trace</b> on <b>Manage Integration Content</b> to see the request and the response too. Charts of the same calls are on <b>Analyze</b>.' : 'The monitor shows what runs on your Cloud Integration tenant: processed messages, deployed artifacts, security material, stores and locks. Deploy an integration flow and send it a message (for example with the HTTP client on <b>Manage Integration Content</b>) to see message processing logs appear here.', 'docs')}
      ${sec('Monitoring Status Overview', T('isMtStatus', 'Message Status Overview', '', null, '', M('overview')))}
      ${sec('Monitor Message Processing', tl.map(msgTile).join('') + `<a class="is-mtile add" id="isMtAdd" data-cb="${cb(() => tileEdit({ id: uid('t'), title: 'All Artifacts', time: 'hour', status: 'All', type: 'All' }, tl, 'msg'))}">${I('add')}</a>`)}
      ${sec('Manage Integration Content', ct.map(t => T('isCt-' + t.id, t.status === 'All' ? 'All' : t.status, t.type === 'All' ? 'All Artifacts' : IS.TYPES[t.type][0], ciCount(t), 'Artifacts', M('content') + `?s=${t.status}`, t.status === 'Error' && ciCount(t) ? 'err' : '', `<ui5-button design="Transparent" icon="overflow" class="is-tmenu" data-cb="${cb(el => tileMenu(el, t, ct, 'ci'))}"></ui5-button>`)).join('') + `<a class="is-mtile add" data-cb="${cb(() => tileEdit({ id: uid('c'), status: 'All', type: 'All' }, ct, 'ci'))}">${I('add')}</a>`)}
      ${sec('Manage Security', [['isMsSec', 'Security Material', 'shield', 'security', `${R().sec.length} Artifacts`], ['isMsKey', 'Keystore', 'key', 'keystore', `${IS.keys().length} Entries`], ['isMsPgp', 'PGP Keys', 'locked', 'pgp', ''], ['isMsAcc', 'Access Policies', 'visits', 'access', ''], ['isMsJdbc', 'JDBC Material', 'database', 'jdbc', ''], ['isMsRoles', 'User Roles', 'role', 'roles', ''], ['isMsConn', 'Connectivity Tests', 'connected', 'connectivity', '']].filter(x => !ic || ['isMsSec', 'isMsKey', 'isMsRoles'].includes(x[0])).map(([id, t, ic, p, sub]) => icoTile(id, t, ic, M(p), sub)).join(''))}
      ${ic ? '' : sec('Manage Stores', [['isSsDs', 'Data Stores', 'database', 'datastores', `${Object.keys(R().ds).length} Data Stores`], ['isSsVar', 'Variables', 'number-sign', 'variables', `${Object.keys(R().vars).length} Variables`], ['isSsMq', 'Message Queues', 'list', 'queues', IS.mqOn() ? `${Object.keys(R().queues).length} Queues` : ''], ['isSsNr', 'Number Ranges', 'number-sign', 'numberranges', `${R().nr.length} Number Ranges`]].map(([id, t, ic, p, sub]) => icoTile(id, t, ic, M(p), sub)).join(''))}
      ${ic ? '' : sec('Access Logs', icoTile('isAlSys', 'System Log Files', 'document-text', M('logs')))}
      ${sec('Manage Locks', (ic ? '' : icoTile('isLkMsg', 'Message Locks', 'locked', M('msglocks'), `${R().locks.length} Locks`)) + icoTile('isLkArt', 'Designtime Artifact Locks', 'locked', M('artlocks'), `${IS.artLocks().length} Locks`))}</div></div>`;
    return { title: 'Monitor', cls: 'is-monp', html, after: wireRt };
  }
  IS.artLocks = () => { const u = IS.ui; const out = []; if (u.ifEdit) { const a = IS.art(u.ifEdit); if (a) out.push({ art: a, by: IS.me(), at: u.ifEditAt || now(), kind: IS.TYPES[a.type][0] }); } if (u.pkgEdit) { const p = IS.pkg(u.pkgEdit); if (p) out.push({ art: { name: p.name, aid: p.tech }, by: IS.me(), at: now(), kind: 'Package' }); } if (u.artEdit) { const a = IS.art(u.artEdit); if (a) out.push({ art: a, by: IS.me(), at: now(), kind: IS.TYPES[a.type][0] }); } return out; };

  /* ---------- message status overview ---------- */
  function statusOverview() {
    useRt(qs());
    const f = UI().mso = UI().mso || { by: 'Artifacts', time: 'hour', cols: ['Completed', 'Failed', 'Retry', 'Escalated', 'Processing'], q: '' };
    const list = msgsIn({ time: f.time, status: 'All' });
    const keyOf = m => f.by === 'Sender' ? m.sender || '(none)' : f.by === 'Receiver' ? m.receiver || '(none)' : f.by === 'Application Message Type' ? m.mtype || '(none)' : m.artName;
    const groups = {}; list.forEach(m => { const k = keyOf(m); (groups[k] = groups[k] || []).push(m); });
    const rows = Object.entries(groups).filter(([k]) => !f.q || k.toLowerCase().includes(f.q.toLowerCase())).sort((a, b) => b[1].length - a[1].length);
    const cnt = (arr, s) => arr.filter(m => m.status === s).length;
    const link = (k, s, n) => n ? `<a href="${M('messages')}?st=${encodeURIComponent(s)}&time=${f.time}${f.by === 'Artifacts' || f.by === 'Integration Flows' ? `&art=${encodeURIComponent((list.find(m => m.artName === k) || {}).art || '')}` : ''}">${n}</a>` : '0';
    const html = `<div class="is-page"><div class="is-mhead"><ui5-breadcrumbs class="is-bc"><ui5-breadcrumbs-item href="${M()}">Overview</ui5-breadcrumbs-item><ui5-breadcrumbs-item>Message Status Overview</ui5-breadcrumbs-item></ui5-breadcrumbs><h1>Message Status Overview</h1>${rtSel()}</div>
      <div class="is-fbar"><div><ui5-label show-colon>Overview By</ui5-label><ui5-select id="isMsoBy">${['Artifacts', 'Integration Flows', 'OData APIs', 'SOAP APIs', 'REST APIs', 'Application Message Type', 'Sender', 'Receiver'].map(o => `<ui5-option ${o === f.by ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select></div>
        <div><ui5-label show-colon>Time</ui5-label><ui5-select id="isMsoTime">${TIMES.map(t => `<ui5-option value="${t[0]}" ${t[0] === f.time ? 'selected' : ''}>${t[1]}</ui5-option>`).join('')}</ui5-select></div>
        <div><ui5-label show-colon>Status</ui5-label><ui5-multi-combobox id="isMsoCols">${STATUSES.map(s => `<ui5-mcb-item text="${s}" ${f.cols.includes(s) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox></div></div>
      <div class="is-card"><div class="is-ctb"><h3>${esc(f.by)} (${rows.length})</h3><span class="grow"></span><ui5-input id="isMsoQ" class="is-search" placeholder="Search" value="${esc(f.q)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <table class="is-tbl" id="isMsoTbl"><tr><th>${f.by === 'Artifacts' || f.by === 'Integration Flows' ? 'Name' : esc(f.by)}</th>${f.by.includes('Artifact') || f.by.includes('Integration') ? '<th>Version</th>' : ''}<th class="num">Total</th>${f.cols.map(s => `<th class="num">${s}</th>`).join('')}</tr>
        <tr class="sum"><td><b>All ${esc(f.by)}</b></td>${f.by.includes('Artifact') || f.by.includes('Integration') ? '<td></td>' : ''}<td class="num"><b>${list.length}</b></td>${f.cols.map(s => `<td class="num">${cnt(list, s)}</td>`).join('')}</tr>
        ${rows.map(([k, arr]) => { const a = IS.art(arr[0].art); return `<tr><td>${esc(k)}</td>${f.by.includes('Artifact') || f.by.includes('Integration') ? `<td>${a && a.rt ? esc(a.rt.ver) : ''}</td>` : ''}<td class="num">${arr.length}</td>${f.cols.map(s => `<td class="num">${link(k, s, cnt(arr, s))}</td>`).join('')}</tr>`; }).join('')}</table>
        ${!list.length ? `<div class="is-empty">No messages in the selected time frame.</div>` : ''}</div></div>`;
    return { title: 'Message Status Overview', cls: 'is-monp', html, after: () => {
      wireRt();
      $('#isMsoBy')?.addEventListener('change', e => { f.by = e.target.selectedOption.textContent.trim(); render(); });
      $('#isMsoTime')?.addEventListener('change', e => { f.time = e.target.selectedOption.value; render(); });
      $('#isMsoCols')?.addEventListener('selection-change', e => { f.cols = STATUSES.filter(s => e.detail.items.some(i => i.text === s)); render(); });
      $('#isMsoQ')?.addEventListener('input', e => { f.q = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { render(); $('#isMsoQ')?.focus(); }, 350); }); } };
  }

  /* ---------- monitor message processing ---------- */
  function qs() { const q = (location.hash.split('?')[1] || ''); return Object.fromEntries(q.split('&').filter(Boolean).map(p => p.split('=').map(decodeURIComponent))); }
  function messages(ctx) {
    const q = qs(); const key = location.hash; useRt(q, q.art && IS.art(q.art)); const all = msgsAll();
    if (UI().mpfKey !== key) { // filters from the tile or link the user came from
      const t = tiles().find(z => z.id === q.t); UI().mpfKey = key;
      UI().mpf = { time: q.time || (t && t.time) || 'hour', status: q.st || (t && t.status) || 'All', type: (t && t.type) || 'All', pkg: 'All', art: q.art ? [q.art] : [], level: 'All', id: q.id || '' };
      if (q.time === 'custom' && q.from && q.to) { UI().mpf.from = +q.from; UI().mpf.to = +q.to; } else if (q.time === 'custom') UI().mpf.time = 'day'; // custom range: from Inspect (Show Messages)
      UI().mpa = Object.assign({}, UI().mpf); UI().mpSel = q.m || null; UI().mpPage = 1;
    }
    const f = UI().mpf; const A = UI().mpa; const showBar = UI().mpBar !== false;
    let list = msgsIn2(A); if (A.id) list = all.filter(m => [m.id, m.corr, m.appId].includes(A.id.trim()));
    const per = 50; const pages = Math.max(1, Math.ceil(list.length / per)); const pg = Math.min(UI().mpPage || 1, pages); const shown = list.slice((pg - 1) * per, pg * per);
    const sel = UI().mpSel && all.find(m => m.id === UI().mpSel);
    const arts = [...new Set(all.map(m => m.art))].map(id => ({ id, name: (all.find(m => m.art === id) || {}).artName }));
    const pkgsL = [...new Set(all.map(m => m.pkg).filter(Boolean))];
    const lim = Date.now() - (TIMES.find(t => t[0] === A.time) || TIMES[1])[2];
    const bar = `<div class="is-fbar" id="isMpBar"><div class="w2"><ui5-input id="isMpId" placeholder="Message, Correlation or Application Message ID" value="${esc(f.id)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      <div><ui5-label required show-colon>Time</ui5-label><ui5-select id="isMpTime">${TIMES.map(t => `<ui5-option value="${t[0]}" ${t[0] === f.time ? 'selected' : ''}>${t[1]}</ui5-option>`).join('')}${f.time === 'custom' && f.from ? `<ui5-option value="custom" selected>${esc(IS.rangeText ? IS.rangeText(f.from, f.to) : 'Custom')}</ui5-option>` : ''}</ui5-select></div>
      <div><ui5-label required show-colon>Status</ui5-label><ui5-select id="isMpStatus">${['All', ...STATUSES].map(s => `<ui5-option ${s === f.status ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select></div>
      <div><ui5-label required show-colon>Type</ui5-label><ui5-select id="isMpType">${['All', 'Integration Flow', 'API', 'MCP', 'OData API', 'SOAP API', 'REST API'].map(s => `<ui5-option ${s === f.type ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select></div>
      <div><ui5-label required show-colon>Package</ui5-label><ui5-select id="isMpPkg"><ui5-option ${f.pkg === 'All' ? 'selected' : ''}>All</ui5-option>${pkgsL.map(s => `<ui5-option ${s === f.pkg ? 'selected' : ''}>${esc(s)}</ui5-option>`).join('')}</ui5-select></div>
      <div><ui5-label required show-colon>Artifacts</ui5-label><ui5-multi-combobox id="isMpArt" placeholder="All">${arts.map(a => `<ui5-mcb-item text="${esc(a.name)}" data-id="${esc(a.id)}" ${f.art.includes(a.id) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox></div>
      <div><ui5-label show-colon>Log Level</ui5-label><ui5-select id="isMpLevel">${['All', 'None', 'Info', 'Error', 'Debug', 'Trace'].map(s => `<ui5-option ${s === f.level ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select></div></div>`;
    const tbl = `<div class="is-card is-mplist"><div class="is-ctb"><h3>Messages (${list.length})</h3><span class="grow"></span>${pages > 1 ? `<ui5-button design="Transparent" icon="close-command-field" ${pg === 1 ? 'disabled' : ''} data-cb="${cb(() => { UI().mpPage = 1; render(); })}"></ui5-button><ui5-button design="Transparent" icon="navigation-left-arrow" ${pg === 1 ? 'disabled' : ''} data-cb="${cb(() => { UI().mpPage = pg - 1; render(); })}"></ui5-button><span class="is-pgr">${pg} / ${pages}</span><ui5-button design="Transparent" icon="navigation-right-arrow" ${pg === pages ? 'disabled' : ''} data-cb="${cb(() => { UI().mpPage = pg + 1; render(); })}"></ui5-button><ui5-button design="Transparent" icon="open-command-field" ${pg === pages ? 'disabled' : ''} data-cb="${cb(() => { UI().mpPage = pages; render(); })}"></ui5-button>` : ''}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" id="isMpRefresh" data-cb="${cb(() => render())}"></ui5-button><ui5-button design="Transparent" icon="action-settings" tooltip="Table Settings" id="isMpCols" data-cb="${cb(colsDlg)}"></ui5-button></div>
      ${A.id ? '' : `<div class="is-range">${A.time === 'custom' && A.from ? `${fmtDate(new Date(+A.from).toISOString())} - ${fmtDate(new Date(+A.to).toISOString())}` : `${fmtDate(new Date(lim).toISOString())} - ${fmtDate(now())}`}</div>`}
      ${list.length ? `<table class="is-tbl" id="isMpTbl"><tr><th>Artifact Name</th><th>Status</th>${sel ? '' : cols().map(c => `<th>${c}</th>`).join('')}<th></th></tr>
      ${shown.map(m => `<tr class="is-row ${sel && sel.id === m.id ? 'on' : ''}" data-mid="${m.id}"><td><b>${esc(m.artName)}</b>${sel ? `<div class="muted small">${fmtDate(m.end)}</div>` : ''}</td><td>${stTxt(m.status)}${sel ? `<div class="muted small">${ms(m.dur)}</div>` : ''}</td>${sel ? '' : cols().map(c => `<td>${colVal(m, c)}</td>`).join('')}<td class="chev">${I('slim-arrow-right')}</td></tr>`).join('')}</table>`
        : `<div class="is-empty">${illus('NoData', 'No messages', A.id ? 'No message has this ID.' : 'No messages were processed in the selected time frame. ' + (cell() ? 'Call a deployed API or MCP server.' : 'Deploy an integration flow and send it a message.'))}</div>`}</div>`;
    const html = `<div class="is-page"><div class="is-mhead"><ui5-breadcrumbs class="is-bc"><ui5-breadcrumbs-item href="${M()}">Overview</ui5-breadcrumbs-item><ui5-breadcrumbs-item>Monitor Message Processing</ui5-breadcrumbs-item></ui5-breadcrumbs>
      <div class="is-mha"><a href="${M('overview')}" class="is-lnk">Message Status Overview</a>${B(showBar ? 'Hide Filter Bar' : 'Show Filter Bar', () => { UI().mpBar = !showBar; render(); }, 'Transparent', 'id="isMpBarT"')}${B('Filters', filtersDlg, 'Transparent', 'id="isMpFilters"')}${B('Go', () => { readBar(); UI().mpa = Object.assign({}, f); UI().mpPage = 1; UI().mpSel = null; render(); }, 'Emphasized', 'id="isMpGo"')}</div>
      <h1>Monitor Message Processing</h1>${rtSel()}</div>
      ${showBar ? bar : ''}<div class="is-md ${sel ? 'split' : ''}">${tbl}${sel ? detail(sel) : ''}</div></div>`;
    function readBar() { const g = id => $(id); if (!g('#isMpTime')) return; f.time = g('#isMpTime').selectedOption.value; f.status = g('#isMpStatus').selectedOption.textContent.trim(); f.type = g('#isMpType').selectedOption.textContent.trim(); f.pkg = g('#isMpPkg').selectedOption.textContent.trim(); f.level = g('#isMpLevel').selectedOption.textContent.trim(); f.art = [...g('#isMpArt').querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.dataset.id); f.id = g('#isMpId').value.trim(); }
    return { title: 'Monitor Message Processing', cls: 'is-monp', html, after: () => {
      wireRt(); $$('#isMpTbl tr[data-mid]').forEach(r => r.addEventListener('click', () => { UI().mpSel = r.dataset.mid; UI().mpTab = 'status'; render(); }));
      $('#isMpId')?.addEventListener('keydown', e => { if (e.key === 'Enter') $('#isMpGo').click(); });
      wireDetail(sel); } };
  }
  const ALL_COLS = ['Last Updated at', 'Processing Time', 'Artifact Type', 'Log Level', 'Sender', 'Receiver', 'Application Message Type', 'Application Message ID', 'Correlation ID', 'Custom Status', 'Message ID', 'Predecessor ID'];
  const cols = () => UI().mpCols || ['Last Updated at', 'Artifact Type', 'Processing Time', 'Log Level'];
  const colVal = (m, c) => ({ 'Last Updated at': fmtDate(m.end), 'Processing Time': ms(m.dur), 'Artifact Type': esc(m.type), 'Log Level': esc(m.level), Sender: esc(m.sender), Receiver: esc(m.receiver), 'Application Message Type': esc(m.mtype), 'Application Message ID': esc(m.appId), 'Correlation ID': esc(m.corr), 'Custom Status': esc(m.custom), 'Message ID': esc(m.id), 'Predecessor ID': esc(m.pred) }[c] || '');
  function colsDlg() { form({ title: 'Table Settings', size: 'sm', fields: [{ name: 'c', label: 'Columns', type: 'checks', value: cols(), options: ALL_COLS }], submit: 'OK', onSubmit: v => { UI().mpCols = ALL_COLS.filter(c => v.c.includes(c)); render(); } }); }
  function filtersDlg() {
    const f = UI().mpf; form({ title: 'Filters', size: 'sm', intro: 'Additional filter criteria. Fields you fill here are added to the filter bar values.', fields: [{ name: 'sender', label: 'Sender', value: f.sender || '' }, { name: 'receiver', label: 'Receiver', value: f.receiver || '' }, { name: 'mtype', label: 'Application Message Type', value: f.mtype || '' }, { name: 'custom', label: 'Custom Status', value: f.custom || '' }, { name: 'chp', label: 'Custom Header Property (name=value)', value: f.chp || '' }],
      submit: 'Go', onSubmit: v => { Object.assign(f, v); UI().mpa = Object.assign({}, f); render(); } });
  }
  const _msgsIn = msgsIn;
  // extra criteria from the Filters dialog
  const msgsIn2 = f => _msgsIn(f).filter(m => (!f.sender || m.sender.toLowerCase().includes(f.sender.toLowerCase())) && (!f.receiver || m.receiver.toLowerCase().includes(f.receiver.toLowerCase())) && (!f.mtype || m.mtype === f.mtype) && (!f.custom || m.custom === f.custom) && (!f.chp || (m.chp || []).some(([k, v]) => `${k}=${v}` === f.chp)));
  IS.msgsIn = msgsIn2;

  function detail(m) {
    const tab = UI().mpTab || 'status'; const a = IS.art(m.artId) || IS.art(m.art);
    let body = '';
    if (tab === 'status') body = `<ui5-message-strip design="${m.status === 'Completed' ? 'Positive' : m.status === 'Failed' ? 'Negative' : m.status === 'Escalated' || m.status === 'Retry' ? 'Critical' : 'Information'}" hide-close-button>${m.status === 'Completed' ? 'Message processing completed successfully.' : m.status === 'Failed' ? 'Message processing failed.' : m.status === 'Escalated' ? 'During message processing an error occurred; no retry was triggered (escalation end event).' : `Message status: ${esc(m.status)}`}</ui5-message-strip>
      ${m.err ? `<div class="is-err"><b>Last Error Details</b><pre id="isMpErr">${esc(m.err)}</pre>${B('Copy', () => copy(m.err), 'Transparent')}</div>` : ''}<p>Processing Time: <b>${ms(m.dur)}</b></p>`;
    else if (tab === 'props') body = kv([['Message ID', esc(m.id)], ['Correlation ID', esc(m.corr)], ...(m.appId ? [['Application Message ID', esc(m.appId)]] : []), ...(m.pred ? [['Predecessor ID', `<a href="${M('messages')}?id=${encodeURIComponent(m.pred)}">${esc(m.pred)}</a>`]] : []), ...(m.sender ? [['Sender', esc(m.sender)]] : []), ...(m.receiver ? [['Receiver', esc(m.receiver)]] : []), ...(m.mtype ? [['Application Message Type', esc(m.mtype)]] : []), ...(m.custom && m.custom !== m.status ? [['Custom Status', esc(m.custom)]] : []), ['Retention Period (Completed)', '30 days'], ['Retention Period (Uncompleted)', '90 days']])
      + ((m.chp || []).length ? `<h4>Custom Header Properties</h4><table class="is-tbl"><tr><th>Name</th><th>Value</th></tr>${m.chp.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : '');
    else if (tab === 'logs') body = `<table class="is-tbl" id="isMpRuns"><tr><th>Run</th><th>Log Level</th><th>Start</th><th>Stop</th><th></th></tr><tr class="is-row" id="isMpRun1"><td>Run 1</td><td>${esc(m.level)}</td><td>${fmtDate(m.start)}</td><td>${fmtDate(m.end)}</td><td class="chev">${I('slim-arrow-right')}</td></tr></table>
      <p class="muted small">Open the run to see its steps${m.level === 'Trace' ? ' and the message content at each step (trace)' : '. Set the log level to Trace in Manage Integration Content to also see the message content'}.</p>`;
    else if (tab === 'att') body = (m.persist || []).length || (m.att || []).length ? `<table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Size</th><th></th></tr>${[...(m.att || []), ...(m.persist || []).map(p => ({ name: p.step, type: 'Persisted message', body: p.body }))].map((p, i) => `<tr><td>${esc(p.name)}</td><td>${esc(p.type)}</td><td>${String(p.body || '').length} B</td><td><a class="is-lnk is-attv" data-i="${i}">View</a></td></tr>`).join('')}</table>` : '<div class="is-empty">No attachments. A Persist step stores the message here; scripts can add attachments with messageLog.addAttachmentAsString().</div>';
    else body = a ? kv([['Name', esc(a.name)], ['ID', esc(a.aid)], ['Type', esc(m.type)], ['Package', esc(m.pkg)], ['Deployed Version', a.rt ? esc(a.rt.ver) : 'Not deployed'], ['Deployed On', a.rt ? fmtDate(a.rt.at) : ''], ['Deployed By', a.rt ? esc(a.rt.by) : '']]) + `<p>${a.rt ? `<a class="is-lnk" href="${M('content')}?a=${a.id}">Navigate to Manage Integration Content</a> · ` : ''}<a class="is-lnk" href="${H('design', 'integrations', a._pkg, 'art', a.id)}">Navigate to Artifact Editor</a></p>` : '<div class="is-empty">The artifact no longer exists.</div>';
    return `<div class="is-card is-mpdet" id="isMpDet"><div class="is-dh"><div><h2>${esc(m.artName)}</h2><div class="muted">${stTxt(m.status)} · ${fmtDate(m.end)}</div></div><span class="grow"></span><ui5-button design="Transparent" icon="${UI().mpFull ? 'exit-full-screen' : 'full-screen'}" tooltip="Full Screen" data-cb="${cb(() => { UI().mpFull = !UI().mpFull; render(); })}"></ui5-button><ui5-button design="Transparent" icon="decline" tooltip="Close" id="isMpClose" data-cb="${cb(() => { UI().mpSel = null; render(); })}"></ui5-button></div>
      ${IS.tabBar([['status', 'Status'], ['props', 'Properties'], ['logs', 'Logs'], ['att', 'Attachments'], ['art', 'Artifact Details']], tab, k => { UI().mpTab = k; render(); }, 'isMpTabs')}<div class="is-dbody">${body}</div></div>`;
  }
  function wireDetail(m) {
    if (!m) return; if (UI().mpFull) $('.is-md')?.classList.add('full');
    $('#isMpRun1')?.addEventListener('click', () => runSteps(m));
    $$('.is-attv').forEach(x => x.addEventListener('click', () => { const all = [...(m.att || []), ...(m.persist || []).map(p => ({ name: p.step, body: p.body }))]; const p = all[+x.dataset.i]; infoDlg(p.name, `<pre class="is-pre">${esc(p.body)}</pre>`, 'wide'); }));
  }
  function runSteps(m) {
    const { d, close } = dialogShell(`Message Processing Run: ${m.artName}`, 'xl');
    const traced = m.level === 'Trace' && m.trace.length;
    const draw = i => { const t = traced && m.trace.find(z => z.step === (m.steps[i] || {}).step && z.id === m.steps[i].id);
      d.innerHTML = `<div class="is-runs"><div class="is-runl"><table class="is-tbl" id="isRunSteps"><tr><th>Step</th><th>Type</th><th class="num">Time</th></tr>${m.steps.map((s, k) => `<tr class="is-row ${k === i ? 'on' : ''} ${s.error ? 'err' : ''}" data-k="${k}"><td>${s.error ? I('error', 'is-erri') : ''}${esc(s.step)}</td><td>${esc(s.type)}</td><td class="num">${s.ms} ms</td></tr>`).join('')}</table></div>
        <div class="is-runr">${i === null ? `<p class="muted">Select a step to see its details.</p>` : `<h4>${esc(m.steps[i].step)}</h4>${kv([['Step Type', esc(m.steps[i].type)], ['Start', fmtDate(new Date(Date.parse(m.start) + m.steps[i].ms).toISOString())], ...(m.steps[i].info ? [['Details', esc(m.steps[i].info)]] : [])])}
          ${t ? `<h4>Message Content (before the step)</h4>${IS.tabBar([['h', 'Header'], ['p', 'Properties'], ['b', 'Payload']], UI().trTab || 'b', k => { UI().trTab = k; draw(i); }, 'isTrTabs')}${(UI().trTab || 'b') === 'b' ? `<pre class="is-pre" id="isTrBody">${esc(t.before.body || '')}</pre>` : `<table class="is-tbl"><tr><th>Name</th><th>Value</th></tr>${Object.entries((UI().trTab === 'h' ? t.before.h : t.before.p) || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`}` : m.level === 'Trace' ? '' : '<p class="muted small">Message content is only recorded with log level Trace.</p>'}`}</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="isRunClose">Close</ui5-button></div>`;
      $('#isRunClose', d).addEventListener('click', close); $$('#isRunSteps tr[data-k]', d).forEach(r => r.addEventListener('click', () => draw(+r.dataset.k))); $$('#isTrTabs a', d).forEach(x => x.addEventListener('click', () => { UI().trTab = x.dataset.k; draw(i); })); };
    draw(m.steps.length ? 0 : null);
  }

  /* ---------- manage integration content ---------- */
  function content() {
    const q = qs(); useRt(q, q.a && IS.art(q.a)); if (UI().ciKey !== location.hash) { UI().ciKey = location.hash; UI().ciStatus = q.s || 'All'; if (q.a) UI().ciSel = q.a; }
    const fq = (UI().ciQ || '').toLowerCase(); const fs = UI().ciStatus || 'All';
    const list = deployed().filter(a => (fs === 'All' || a.rt.status === fs) && (!fq || (a.name + ' ' + a.aid).toLowerCase().includes(fq)));
    const sel = list.find(a => a.id === UI().ciSel) || list[0];
    const det = sel ? ciDetail(sel) : `<div class="is-card is-mpdet">${illus('NoData', 'No deployed artifacts', `Deploy an ${cell() ? 'API or an MCP server' : 'integration flow'} from Design › Integrations and APIs.`)}</div>`;
    const html = `<div class="is-page"><div class="is-mhead"><ui5-breadcrumbs class="is-bc"><ui5-breadcrumbs-item href="${M()}">Overview</ui5-breadcrumbs-item><ui5-breadcrumbs-item>Manage Integration Content</ui5-breadcrumbs-item></ui5-breadcrumbs><h1>Manage Integration Content</h1>${rtSel()}</div>
      <div class="is-md split"><div class="is-card is-mplist"><div class="is-ctb"><h3>Artifacts (${list.length})</h3><span class="grow"></span><ui5-input id="isCiQ" class="is-search" placeholder="Name or ID" value="${esc(UI().ciQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Transparent" icon="action-settings" tooltip="Table Settings" data-cb="${cb(() => form({ title: 'Table Settings', size: 'sm', fields: [{ name: 's', label: 'Status', type: 'select', placeholder: false, value: fs, options: ['All', 'Started', 'Starting', 'Error', 'Stopping'] }], submit: 'OK', onSubmit: v => { UI().ciStatus = v.s; render(); } }))}"></ui5-button></div>
        <table class="is-tbl" id="isCiTbl"><tr><th>Name</th><th>Status</th></tr>${list.map(a => `<tr class="is-row ${sel && sel.id === a.id ? 'on' : ''}" data-aid="${a.id}"><td><b>${esc(a.name)}</b><div class="muted small">${IS.TYPES[a.type][0]}</div></td><td>${rtStatus(a)}</td></tr>`).join('')}</table></div>${det}</div></div>`;
    return { title: 'Manage Integration Content', cls: 'is-monp', html, after: () => {
      wireRt(); $$('#isCiTbl tr[data-aid]').forEach(r => r.addEventListener('click', () => { UI().ciSel = r.dataset.aid; render(); }));
      $('#isCiQ')?.addEventListener('input', e => { UI().ciQ = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { render(); $('#isCiQ')?.focus(); }, 350); });
      $('#isCiLevel')?.addEventListener('change', e => { const v = e.target.selectedOption.textContent.trim(); setLevel(sel, v); }); } };
  }
  const rtStatus = a => `<span class="is-st ${a.rt.status === 'Started' ? 'Positive' : a.rt.status === 'Error' ? 'Negative' : 'Information'}">${a.rt.status === 'Started' ? I('sys-enter-2') : a.rt.status === 'Error' ? I('error') : I('pending')} ${esc(a.rt.status)}</span>`;
  function setLevel(a, v) {
    if (v === 'Trace') { a.rt.logBefore = a.rt.log && a.rt.log !== 'Trace' ? a.rt.log : 'Info'; a.rt.traceUntil = new Date(Date.now() + 600000).toISOString(); } else a.rt.traceUntil = null;
    a.rt.log = v; if (window.PR) PR.emit('is-loglevel', { name: a.name, type: a.type, level: v }); commit(v === 'Trace' ? 'Log level set to Trace for 10 minutes' : `Log level set to ${v}`);
  }
  function ciDetail(a) {
    const r = a.rt; const p = IS.pkg(a._pkg) || {}; const isIf = a.type === 'IntegrationFlow'; const ic = onCell(a);
    const eps = isIf ? endpoints(a) : ic && a.data.source !== 'reusable' ? [{ ad: 'HTTP', url: IS.mcp.urlOf(a, true) }] : [];
    const acts = B('Restart', () => { r.status = 'Starting'; commit('Restart triggered'); setTimeout(() => { if (a.rt) { a.rt.status = 'Started'; save(); render(); } }, 2500); }, 'Transparent', 'id="isCiRestart"')
      + B('Undeploy', () => confirmDlg('Confirmation', `Do you want to undeploy the artifact <b>${esc(a.name)}</b>?${R().msgs.some(m => m.art === a.aid && m.status === 'Processing') ? ' Messages that are still processing are completed first (up to 1 minute).' : ''}`, () => { a.rt = null; UI().ciSel = null; commit('Undeployment triggered'); }, 'Yes', true), 'Transparent', 'id="isCiUndeploy"')
      + B('Download', () => { const blob = new Blob([JSON.stringify({ kind: 'DeployedArtifact', art: { name: a.name, aid: a.aid, type: a.type, version: r.ver, model: r.snap } }, null, 2)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = a.aid + '.json'; l.click(); toast('Download started'); }, 'Transparent', 'id="isCiDownload"')
      + `<ui5-button design="Transparent" icon="overflow" id="isCiMore" data-cb="${cb(el => showMenu(el, [{ label: 'Navigate to Artifact Editor', icon: 'edit', fn: () => go(H('design', 'integrations', a._pkg, 'art', a.id)) }, { label: 'Monitor Message Processing', icon: 'line-chart', fn: () => go(M('messages') + '?art=' + encodeURIComponent(a.aid) + '&time=day' + (ic ? '&rt=cell' : '')) }]))}"></ui5-button>`;
    const trLeft = r.traceUntil ? Math.max(0, Math.round((Date.parse(r.traceUntil) - Date.now()) / 60000)) : 0;
    return `<div class="is-card is-mpdet" id="isCiDet"><div class="is-dh"><div><h2>${esc(a.name)}</h2><div class="muted">${IS.TYPES[a.type][0]}</div></div><span class="grow"></span>${acts}</div>
      ${kv([['Deployed On', fmtDate(r.at)], ['Deployed By', esc(r.by)], ['Version', esc(r.ver)], ['ID', esc(a.aid)], ['Package', esc(p.name || '')], ...(p.mode === 'Configure-only' ? [['Mode', 'Configure-only']] : [])])}
      ${isIf || ic ? `<h4>Endpoints</h4>${eps.length ? `<table class="is-tbl" id="isCiEps"><tr><th>Adapter</th><th>URL</th><th></th></tr>${eps.map(e => `<tr><td>${esc(e.ad)}</td><td class="mono">${esc(e.url)}</td><td class="nw"><ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => copy(e.url))}"></ui5-button>${e.http ? `<ui5-button design="Transparent" icon="paper-plane" tooltip="Send a test message (HTTP client)" class="isCiSend" data-cb="${cb(() => IS.httpClient(e.url))}"></ui5-button>` : ''}</td></tr>`).join('')}</table>` : `<p class="muted">${ic ? 'A reusable API has no endpoint: other APIs call it.' : 'This artifact exposes no endpoints (for example, it starts with a timer or polls a server).'}</p>`}` : ''}
      <h4>Status Details</h4>${r.status === 'Started' ? `<ui5-message-strip design="Positive" hide-close-button>The ${ic ? IS.TYPES[a.type][0].replace('Server', 'server') : IS.TYPES[a.type][0].toLowerCase()} is deployed successfully.</ui5-message-strip>` : r.status === 'Error' ? `<ui5-message-strip design="Negative" hide-close-button>${esc(r.err || 'The artifact could not be started.')}</ui5-message-strip>` : `<ui5-message-strip design="Information" hide-close-button>The artifact is ${esc(r.status.toLowerCase())}.</ui5-message-strip>`}
      ${isIf ? `<p class="muted small">Polling information: ${Object.values(r.snap.nodes).some(n => n.t === 'timer') ? `Timer start event; last run ${r.lastTimer ? fmtDate(r.lastTimer) : 'not yet'}` : 'Not applicable'}</p>` : ''}${isIf || ic ? `
      <h4>Log Configuration</h4><div class="is-fr2"><ui5-label show-colon>Log Level</ui5-label><ui5-select id="isCiLevel">${(ic ? ['None', 'Info', 'Error', 'Debug', 'Trace'] : ['None', 'Info', 'Debug', 'Trace']).map(l => `<ui5-option ${l === (r.log || 'Info') ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>${r.log === 'Trace' ? `<span class="muted small">Trace is active for about ${trLeft} more minute${trLeft === 1 ? '' : 's'}; then the log level returns to ${esc(r.logBefore || 'Info')}.</span>` : ''}</div>
      <p class="muted small">${ic ? 'The level also decides what Analyze can show. None: nothing is recorded. Info: every call (default). Error: only failed calls. Debug: every call with its steps. Trace: also the request and the response, for 10 minutes.' : 'None: only the status. Info: status and errors (default). Debug: steps of the processing run. Trace: steps and the message content at each step, for 10 minutes.'}</p>` : ''}</div>`;
  }
  function endpoints(a) {
    const m = a.rt.snap; const out = [];
    m.chans.filter(c => m.parts.some(p => p.id === c.from && p.kind === 's')).forEach(c => {
      const pre = { HTTPS: '/http', 'SOAP 1.x': '/cxf', 'SAP RM': '/cxf', IDoc: '/cxf', XI: '/cxf', AS2: '/as2/as2' }[c.adapter];
      if (pre) out.push({ ad: c.adapter, url: `https://${IS.st().tenant}.it-cpi018-rt.cfapps.${(IS.access().sa || {}).region || 'eu10'}-003.hana.ondemand.com${pre}${String(c.cfg.addr || '').replace(/\{\{([^}]+)\}\}/g, (x, k) => (a.ext || {})[k] || (m.ext[k] || {}).def || x)}`, http: true });
      if (c.adapter === 'ProcessDirect') out.push({ ad: 'ProcessDirect', url: c.cfg.addr || '' });
    });
    return out;
  }
  IS.endpoints = endpoints;

  /* ---------- HTTP client (learning tool in place of Postman or curl) ---------- */
  IS.httpClient = url => {
    const st = UI().hc = UI().hc || { method: 'POST', url: url || '', auth: 'ok', ctype: 'application/json', body: '{\n  "employee": "E1001",\n  "from": "2026-12-20",\n  "to": "2026-12-24",\n  "status": "Approved"\n}', hdrs: '', csrf: '' };
    if (url) st.url = url;
    const { d, close } = dialogShell('HTTP Client', 'xl');
    const draw = res => {
      d.innerHTML = `<div class="is-hc">${learn('A learning tool: in a real project you call the endpoint with Postman, curl or the sending application. Authentication uses the client ID and secret of a service key of SAP Process Integration Runtime (plan <b>integration-flow</b>, role ESBMessaging.send).', 'docs')}
        <div class="is-hcrow"><ui5-select id="isHcM">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(x => `<ui5-option ${x === st.method ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select><ui5-input id="isHcUrl" value="${esc(st.url)}" placeholder="https://<tenant>.it-cpi018-rt.cfapps.eu10-003.hana.ondemand.com/http/..."></ui5-input><ui5-button design="Emphasized" id="isHcSend">Send</ui5-button></div>
        <div class="is-hcgrid"><div><ui5-label show-colon>Authorization</ui5-label><ui5-select id="isHcAuth"><ui5-option value="ok" ${st.auth === 'ok' ? 'selected' : ''}>OAuth 2.0 client credentials (service key)</ui5-option><ui5-option value="none" ${st.auth === 'none' ? 'selected' : ''}>No Auth</ui5-option></ui5-select></div>
          <div><ui5-label show-colon>Content-Type</ui5-label><ui5-select id="isHcCt">${['application/json', 'application/xml', 'text/plain', 'text/csv'].map(x => `<ui5-option ${x === st.ctype ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></div>
          <div><ui5-label show-colon>X-CSRF-Token</ui5-label><div class="is-hcrow"><ui5-input id="isHcCsrf" value="${esc(st.csrf)}" placeholder="Fetch a token with GET first"></ui5-input><ui5-button design="Transparent" id="isHcFetch">Fetch</ui5-button></div></div></div>
        <ui5-label show-colon>Headers (one per line, Name: value)</ui5-label><ui5-textarea id="isHcH" rows="2" value="${esc(st.hdrs)}" placeholder="SAP_ApplicationID: LR-1001"></ui5-textarea>
        <ui5-label show-colon>Body</ui5-label><ui5-textarea id="isHcB" rows="7" value="${esc(st.body)}" class="mono"></ui5-textarea>
        ${res ? `<div class="is-hcres" id="isHcRes"><div class="is-ctb"><b>Response</b><span class="is-code c${String(res.code)[0]}">${res.code} ${({ 200: 'OK', 201: 'Created', 202: 'Accepted', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 413: 'Payload Too Large', 500: 'Internal Server Error', 503: 'Service Unavailable' })[res.code] || ''}</span><span class="grow"></span>${res.msg ? `<a class="is-lnk" id="isHcMpl" href="${M('messages')}?id=${encodeURIComponent(res.msg.id)}">Open message processing log</a>` : ''}</div>${res.note ? `<ui5-message-strip design="Information" hide-close-button>${esc(res.note)}</ui5-message-strip>` : ''}${res.headers && Object.keys(res.headers).length ? `<div class="muted small">${Object.entries(res.headers).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ')}</div>` : ''}<pre class="is-pre">${esc(res.body)}</pre></div>` : ''}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="isHcClose">Close</ui5-button></div>`;
      const read = () => { st.method = $('#isHcM', d).selectedOption.textContent.trim(); st.url = $('#isHcUrl', d).value.trim(); st.auth = $('#isHcAuth', d).selectedOption.value; st.ctype = $('#isHcCt', d).selectedOption.textContent.trim(); st.csrf = $('#isHcCsrf', d).value.trim(); st.hdrs = $('#isHcH', d).value; st.body = $('#isHcB', d).value; };
      $('#isHcClose', d).addEventListener('click', close); $('#isHcMpl', d)?.addEventListener('click', () => close());
      $('#isHcFetch', d).addEventListener('click', () => { read(); if (st.auth !== 'ok') { draw({ code: 401, body: 'Unauthorized' }); return; } st.csrf = IS.csrfFetch(); draw({ code: 200, body: '', headers: { 'X-CSRF-Token': st.csrf }, note: 'Token fetched. It is sent with the next request.' }); });
      $('#isHcSend', d).addEventListener('click', () => { read(); const headers = { 'Content-Type': st.ctype }; st.hdrs.split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) headers[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
        const res = IS.inbound(st.url, { method: st.method, body: ['GET', 'DELETE'].includes(st.method) ? '' : st.body, headers, auth: st.auth, csrf: st.csrf }); save(); draw(res); });
    };
    draw(null);
  };

  /* ---------- register ---------- */
  IS.pages['monitor/integrations'] = ctx => {
    if (!IS.active('ci')) { go(H('home')); return ''; }
    const sub = ctx.parts[2] || '';
    const fn = { '': overview, overview: statusOverview, messages, content }[sub] || (IS.monPages || {})[sub];
    return fn ? fn(ctx) : overview(ctx);
  };
  IS.monPages = IS.monPages || {};
  IS.monHead = (title, extra = '') => `<div class="is-mhead"><ui5-breadcrumbs class="is-bc"><ui5-breadcrumbs-item href="${M()}">Overview</ui5-breadcrumbs-item><ui5-breadcrumbs-item>${esc(title)}</ui5-breadcrumbs-item></ui5-breadcrumbs><h1>${esc(title)}</h1>${extra}</div>`;
  IS.M = M; IS.qs = qs; IS.stTxt = stTxt;
})();
