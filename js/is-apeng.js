/* Integration Suite › Engage: the products of classic API Management in the Developer Hub, with API reference, costs and
   analytics, and the list of applications on Design › APIs (SAP Help "Consume APIs", "Analyze Applications", "View Applications").
   Applications are subscriptions of the hub (is-mcpdh.js); their key and secret are checked by the Verify API Key and
   OAuth v2.0 policies of the proxies (IS.apKeyApps). */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.apim) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a); const A = () => IS.apim();
  const DH = () => { const s = IS.st(); s.dh = s.dh || { products: [], reqs: [], subs: [], tokens: {} }; return s.dh; };
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const pubProds = () => (A().products || []).filter(p => p.published);
  const prodBy = n => (A().products || []).find(p => p.name === n);
  const ptitle = n => { const p = prodBy(n); return p ? (p.title || p.name) : n; };
  IS.dhApiProducts = () => IS.active('apim') ? pubProds() : [];
  // every application: the ones developers create in the Developer Hub, plus applications kept in A().apps
  IS.apApps = () => {
    const out = DH().subs.filter(s => s.apimProd).map(s => ({ id: s.id, name: s.name, title: s.name, dev: s.dev || IS.me(), products: s.apimProds || [s.apimProd], key: s.key, secret: s.secret, status: s.status === 'Active' ? 'Approved' : s.status, created: s.at, desc: s.desc, sub: s }));
    (A().apps || []).forEach(a => out.push({ id: a.id || a.name, name: a.name, title: a.title || a.name, dev: a.dev || IS.me(), products: a.products || [], key: a.key, secret: a.secret, status: a.status || 'Approved', created: a.created, desc: a.desc }));
    return out;
  };
  const callsMonth = app => { const m = new Date().toISOString().slice(0, 7); return (A().calls || []).filter(c => c.app === app && c.t.startsWith(m)).length; };
  const secretCell = (v, id) => { const u = IS.ui; u.showSec = u.showSec || {}; const on = !!u.showSec[id]; return `<span class="mono" id="${id}">${on ? esc(v) : '••••••••••••••••'}</span><ui5-button design="Transparent" icon="${on ? 'hide' : 'show'}" tooltip="${on ? 'Hide' : 'Show'}" data-cb="${cb(() => { u.showSec[id] = !on; render(); })}"></ui5-button><ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(v); emit('dh-cred', { what: 'Application Secret' }); })}"></ui5-button>`; };
  const keyCell = (v, id) => `<span class="mono" id="${id}">${esc(v)}</span><ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(v); emit('dh-cred', { what: 'Application Key' }); })}"></ui5-button>`;

  /* ---------- Design › APIs › Applications (administrator view) ---------- */
  IS.apAppList = () => {
    const apps = IS.apApps();
    return { html: `<div class="is-card">${learn('An <b>application</b> is the unit of API consumption. Application developers create applications in the <b>Developer Hub</b> (Engage) and add API products to them; each application gets an <b>Application Key</b> and <b>Secret</b>. Proxies check the key with the <b>Verify API Key</b> policy, or exchange key and secret for a token with <b>OAuth v2.0</b>.', 'docs')}
      <div class="is-ctb"><h3>Applications (${apps.length})</h3><span class="grow"></span>${B('Open Developer Hub', () => go(H('devhub')), 'Transparent', 'icon="action" id="isAppDh"')}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button></div>
      <table class="is-tbl" id="isAppTbl"><tr><th>Name</th><th>Developer</th><th>Products</th><th>Status</th><th>Calls (This Month)</th><th>Created On</th></tr>${apps.map(a => `<tr class="is-row" data-href="${IS.AP('app', encodeURIComponent(a.id))}"><td><b>${esc(a.title)}</b></td><td>${esc(a.dev)}</td><td>${esc(a.products.map(ptitle).join(', '))}</td><td><span class="is-st ${a.status === 'Approved' ? 'Positive' : 'Information'}">${esc(a.status)}</span></td><td>${IS.metric(callsMonth(a.name))}</td><td>${a.created ? fmtDate(a.created) : '-'}</td></tr>`).join('') || '<tr><td colspan="6" class="is-empty">No applications yet. Application developers create them in the Developer Hub after you publish a product.</td></tr>'}</table></div>` };
  };
  IS.apAppPage = id => {
    const a = IS.apApps().find(x => x.id === id || x.name === id); if (!a) return `<div class="is-pad">${illus('NoData', 'Application not found', 'It may have been deleted in the Developer Hub.', `<ui5-button data-cb="${cb(() => go(IS.AP() + '?tab=apps'))}">Back to Applications</ui5-button>`)}</div>`;
    const fr = (l, v) => `<div class="is-fr"><ui5-label show-colon>${esc(l)}</ui5-label><div class="is-fv">${v}</div></div>`;
    const prods = a.products.map(n => prodBy(n)).filter(Boolean);
    const acts = a.sub ? B('Open in Developer Hub', () => go(H('devhub', 'workspace', a.sub.id)), 'Transparent', 'icon="action"') : '';
    return { title: a.title, html: `<div class="is-page">${IS.objHead([['Applications', IS.AP() + '?tab=apps']], a.title, 'sys-enter', acts, `<span class="is-st Positive">${I('sys-enter-2')}${esc(a.status)}</span> <span class="muted">· created by ${esc(a.dev)}</span>`)}
      <div class="is-card"><div class="is-form" id="isAppOv">${fr('Developer', esc(a.dev))}${fr('Description', esc(a.desc || '-'))}${fr('Application Key', keyCell(a.key, 'isAppKey'))}${fr('Application Secret', secretCell(a.secret, 'isAppSecret'))}${fr('Calls (This Month)', IS.metric(callsMonth(a.name)))}${fr('Created On', a.created ? fmtDate(a.created) : '-')}</div></div>
      <div class="is-card"><h3>Products (${prods.length})</h3><table class="is-tbl"><tr><th>Product</th><th>APIs</th><th>Quota</th></tr>${prods.map(p => `<tr class="is-row" data-href="${IS.AP('product', encodeURIComponent(p.name))}"><td><b>${esc(p.title || p.name)}</b></td><td>${esc((p.apis || []).join(', '))}</td><td>${p.quota && p.quota.limit ? `${esc(p.quota.limit)} requests every ${esc(p.quota.interval || 1)} ${esc(String(p.quota.unit || 'Hour').toLowerCase())}` : 'No quota'}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No products</td></tr>'}</table></div></div>`, after: () => IS.wireRows() };
  };

  /* ---------- Developer Hub: products, API reference, analytics (frame and parts: IS.dv in is-mcpdh.js) ---------- */
  const V = () => IS.dv;
  const mine = () => DH().subs.filter(s => s.apimProd && (V().can('admin') || (s.dev || IS.me()) === IS.me()));
  IS.dhCalls = s => { const m = new Date().toISOString().slice(0, 7); return (A().calls || []).filter(c => c.app === s.name && c.t.startsWith(m)); };
  const resOf = p => (p.res.length ? p.res : [{ id: 'root', title: p.title || p.name, path: '/', methods: ['GET'] }]);
  const ODATA = [['$top', 'Number of entries', '2'], ['$filter', 'Condition, for example UnitPrice gt 20', ''], ['$select', 'Fields, separated by commas', ''], ['$format', 'json or xml', 'json']];
  // the resources of a proxy as operations for the form in "API Reference"
  const opsOf = p => resOf(p).flatMap(r => (r.methods.length ? r.methods : ['GET']).map(m => ({ id: r.id + m, method: m, path: r.path, title: r.title || '', desc: r.desc || '',
    params: [...(r.path.match(/\{([^}]+)\}/g) || []).map(x => ({ name: x.slice(1, -1), in: 'path', req: true, desc: '' })), ...(p.stype === 'ODATA' && m === 'GET' ? ODATA.map(([n, d, ex]) => ({ name: n, in: 'query', desc: d, ex })) : [])], sample: '' })));
  const specOf = p => ({ openapi: '3.0.0', info: { title: p.title || p.name, version: p.version || '1.0.0', description: p.desc || p.short || '' }, servers: [{ url: IS.apiUrl(p) }],
    paths: Object.fromEntries(resOf(p).map(r => [r.path, Object.fromEntries((r.methods.length ? r.methods : ['GET']).map(m => [m.toLowerCase(), { summary: r.title || r.path, responses: { 200: { description: 'OK' } } }]))])) });
  function apiPage(p, tab) {
    const cur = tab === 'reference' ? 'reference' : ''; const base = V().hub('apiref', p.name); const url = IS.apiUrl(p); const prods = pubProds().filter(x => (x.apis || []).includes(p.name)); const apps = mine().filter(s => (s.apimProds || [s.apimProd]).some(n => prods.some(x => x.name === n)));
    const send = (op, path, t) => { const app = apps.find(s => s.id === t.sub) || apps[0]; const u = url + (path === '/' ? '' : path.replace(/^\/\?/, '?')); const r = IS.apiCall({ method: op.method, url: u, headers: Object.assign(app ? { APIKey: app.key } : {}, t.body ? { 'Content-Type': 'application/json' } : {}), body: t.body || '', via: 'developer hub' });
      emit('ap-try', { api: p.name, status: r.status, app: app ? app.name : '' }); return { url: u, status: r.status, reason: r.reason, ms: r.ms, body: r.body, error: r.error }; };
    const save1 = kind => DAI.download(`${p.name}.${kind}`, kind === 'yaml' ? IS.yamlOut(specOf(p)) : JSON.stringify(specOf(p), null, 2), kind === 'yaml' ? 'application/yaml' : 'application/json');
    const body = cur ? `<div class="dv-tb"><h2>API Reference</h2><span class="grow"></span><ui5-label show-colon>Application</ui5-label><ui5-select id="dhTryApp">${apps.map(s => `<ui5-option value="${s.id}" ${((V().U().try || {}).sub || '') === s.id ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('') || '<ui5-option value="">None</ui5-option>'}</ui5-select></div>
        <p class="dv-lead">${apps.length ? 'The calls carry the key of the application in the header APIKey.' : 'Subscribe to a product with this API to get a key. Calls without a key fail where the proxy verifies API keys.'}</p>${V().reference('apim:' + p.name, opsOf(p), { send, colour: V().json })}`
      : `${p.status === 'Deployed' ? '' : V().strip('This API is not deployed at the moment, so calls fail.', 'Critical')}<div class="dv-two"><section><h2>About</h2><p>${esc(p.desc || p.short || 'No description')}</p><h2>API URL</h2><div class="dv-url"><code id="dhApiUrl">${esc(url)}</code>${V().copyBtn(url)}</div><h2>API Specification</h2>
        <ui5-button design="Transparent" icon="download" end-icon="slim-arrow-down" id="dhSpec" data-cb="${cb(el => showMenu(el, [{ label: 'Download JSON', fn: () => save1('json') }, { label: 'Download YAML', fn: () => save1('yaml') }]))}">Download Specification</ui5-button>
        <h2>Products</h2><div class="dv-cards">${prods.map(x => V().cardProd(V().fromApim(x))).join('')}</div></section>${V().side([['Version', esc(p.version || '1.0.0')], ['Service Type', p.stype === 'ODATA' ? 'OData' : esc(p.stype)], p.state ? ['State', esc(p.state)] : null, ['Managed By', 'Classic API Management']])}</div>`;
    return V().page({ cur: '', title: p.title || p.name, icon: 'api', crumbs: prods[0] ? [['Home', V().hub()], [prods[0].title || prods[0].name, V().hub('apiproduct', prods[0].name)]] : [['Home', V().hub()]], sub: p.short || '', tabs: [['', 'Overview', base], ['reference', 'API Reference', base + '/reference']], tab: cur, body });
  }
  V().routes.apiproduct = (ctx, name, tab) => { const pr = IS.dhApiProducts().find(p => p.name === name); return pr ? V().product(V().fromApim(pr), tab) : V().missing('Product not found', 'It may have been unpublished on Design › APIs › Products.'); };
  V().routes.apiref = (ctx, name, tab) => { const p = IS.proxy(name); return p ? apiPage(p, tab) : V().missing('API not found', 'It may have been deleted.'); };

  /* ---------- My Workspace: Costs, Performance Analytics, Error Analytics; Analytics of one application ---------- */
  const RANGES = [['Last 7 Days', 6], ['Last 30 Days', 29], ['Last 90 Days', 89]];
  const monthKeys = n => Array.from({ length: n }, (x, i) => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth() - i, 1)).toISOString().slice(0, 7); });
  function costs() {
    const u = V().U(); const keys = monthKeys(6); const cur = keys.includes(u.costMonth) ? u.costMonth : keys[0]; const label = k => IS.an.mLabel(k + '-01'); const calls = (A().calls || []).filter(c => mine().some(s => s.name === c.app)); const inMonth = (s, k) => calls.filter(c => c.app === s.name && c.t.startsWith(k)).length;
    const rows = mine().map(s => `<tr data-find="${esc(s.name)}"><td><a href="${V().hub('workspace', s.id)}">${esc(s.name)}</a></td><td>${esc((s.apimProds || [s.apimProd]).map(ptitle).join(', '))}</td><td>None</td><td class="num">${fmtNum(inMonth(s, cur))}</td><td class="num">0.00</td></tr>`);
    return `<div class="dv-kp"><div><span>Cost of the last 6 months</span><b>0.00 EUR</b></div><div><span>Cost of the current month</span><b>0.00 EUR</b></div><div><span>Calls in ${label(cur)}</span><b>${fmtNum(calls.filter(c => c.t.startsWith(cur)).length)}</b></div></div>
      <div class="dv-tb"><h2>Costs in ${label(cur)}</h2><span class="grow"></span>${V().pickOne('Month:', label(cur), keys.map(label), o => { u.costMonth = keys.find(k => label(k) === o); render(); }, 'dhCostMonth')}</div>
      ${V().table('dhCosts', ['Application', 'Products', 'Rate Plan', { h: 'Calls', cls: 'num' }, { h: 'Cost (EUR)', cls: 'num' }], rows, 'You have no application of classic API Management.')}
      <p class="dv-lead">A product costs something only when its provider has attached a <b>rate plan</b> (basic charge plus a price per call). The products of this practice landscape have none.</p>`;
  }
  IS.dhReport = (kind, app) => {
    if (kind === 'costs') return costs(); const an = IS.an; const u = V().U(); const r = RANGES.find(x => x[0] === u.range) || RANGES[1]; const tz = an.UI().tz; const keys = an.dayKeys(r[1], 0, tz); const names = app ? [app.name] : mine().map(s => s.name);
    const rows = an.rowsOf(tz).filter(x => names.includes(x.app) && keys.includes(x.day)); const bad = rows.filter(x => x.err4); const lab = keys.map(an.dLabel); const day = x => x.day; const sum = (l, v, id) => `<div><span>${l}</span><b id="${id}">${v}</b></div>`;
    const traffic = an.chart('dh-traffic', 'Traffic Across all APIs', { labels: lab, series: [{ name: 'Calls', values: keys.map(k => rows.filter(x => x.day === k).length) }], wide: true, desc: 'Total number of API calls per day.' }); const slow = an.chart('dh-slow', 'Slowest APIs', { kind: 'cat', items: an.top(rows, x => x.api, 5, rs => an.avg(rs.map(x => x.ms))), unit: 'ms', measure: 'Average response time', desc: 'Average response time.' });
    const errApis = an.chart('dh-errapi', 'Error Prone APIs', { kind: 'cat', items: an.top(bad, x => x.api), measure: 'Errors', desc: 'Number of errors per API.' });
    const charts = app ? traffic + slow + errApis : kind === 'errors' ? an.chart('dh-err', 'Total Errors', { labels: lab, series: [{ name: 'Errors', values: keys.map(k => bad.filter(x => x.day === k).length) }], wide: true, desc: 'Calls that were answered with a status of 400 or higher.' }) + errApis + an.chart('dh-errapp', 'Error Prone Applications', { kind: 'cat', items: an.top(bad, x => x.appN), measure: 'Errors', desc: 'Number of errors per application.' })
      : traffic + slow + an.chart('dh-top', 'Top APIs', { kind: 'cat', items: an.top(rows, x => x.api), desc: 'The APIs with the most calls.' }) + an.chart('dh-topp', 'Top Products', { kind: 'cat', items: an.top(rows, x => x.prodN), desc: 'Calls to the APIs of each product.' }) + an.chart('dh-topa', 'Top Applications', { kind: 'cat', items: an.top(rows, x => x.appN), desc: 'Calls of each application.' });
    setTimeout(an.wireCharts, 0);
    return `<div class="dv-tb"><h2>${app ? 'Analytics' : kind === 'errors' ? 'Error Analytics' : 'Performance Analytics'}</h2><span class="grow"></span>${V().pickOne('Time Range:', r[0], RANGES.map(x => x[0]), o => { u.range = o; render(); }, 'dhRange')}</div>
      <div class="dv-kp">${sum('Total Calls', fmtNum(rows.length), 'dhKCalls')}${sum('Average Response Time', `${fmtNum(Math.round(an.avg(rows.map(x => x.ms))))} ms`, 'dhKTime')}${sum('Errors', fmtNum(bad.length), 'dhKErr')}${sum('Error Rate', `${fmtNum(rows.length ? bad.length / rows.length * 100 : 0, 1)} %`, 'dhKRate')}</div><div class="an-grid">${charts}</div>`;
  };
})();
