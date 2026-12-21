/* Integration Suite › Engage: API Management products in the Developer Hub and applications with an Application Key and
   Secret (SAP Help "Consume APIs", "Create New Product Subscription for Application", "View Applications").
   An application created here is checked by the Verify API Key and OAuth v2.0 policies of the proxies (IS.apKeyApps). */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.apim) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a); const A = () => IS.apim();
  const DH = () => { const s = IS.st(); s.dh = s.dh || { products: [], reqs: [], subs: [], tokens: {} }; return s.dh; };
  const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const rnd = n => { let o = ''; for (let i = 0; i < n; i++) o += ALNUM[Math.floor(Math.random() * ALNUM.length)]; return o; };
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

  /* ---------- Developer Hub pages for API Management ---------- */
  function createApp(prods, after) {
    const opts = pubProds().map(p => ({ v: p.name, l: p.title || p.name }));
    form({ title: 'Create New Subscription for Application', size: 'md', values: { prods: prods.slice() },
      intro: 'An application bundles the API products you want to use. You get an <b>Application Key</b> and an <b>Application Secret</b> for it right away.',
      fields: [{ name: 'name', label: 'Title', req: true, placeholder: 'Sales dashboard', validate: v => IS.apApps().some(x => x.name === v) ? 'An application with this title exists. Use another title.' : '' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'prods', label: 'Products', type: 'checks', options: opts }, { name: 'cb', label: 'Callback URL', placeholder: 'https://localhost:8080/callback', hint: 'Optional. Needed only for OAuth flows that redirect back to your application.' }],
      submit: 'Save', onSubmit: v => { if (!(v.prods || []).length) return 'Add at least one product.';
        const s = { id: uid('app'), kind: 'Application', prod: null, apimProd: v.prods[0], apimProds: v.prods.slice(), name: v.name, short: '', desc: v.desc, cbUrl: v.cb, dev: IS.me(), status: 'Active', t: Date.now(), at: now(), key: rnd(32), secret: rnd(16) };
        DH().subs.push(s); emit('ap-app', { act: 'create', name: s.name, products: s.apimProds }); commit('Application created. Its key and secret are ready.'); (after || (() => go(H('devhub', 'workspace', s.id))))(s); } });
  }
  function addToApp(pr) {
    const mine = DH().subs.filter(s => s.apimProd && !(s.apimProds || [s.apimProd]).includes(pr.name));
    if (!mine.length) { createApp([pr.name]); return; }
    form({ title: 'Add to Existing Application', size: 'sm', fields: [{ name: 'app', label: 'Application', type: 'select', req: true, options: mine.map(s => ({ v: s.id, l: s.name })) }], submit: 'Add',
      onSubmit: v => { const s = mine.find(x => x.id === v.app); s.apimProds = (s.apimProds || [s.apimProd]).concat(pr.name); emit('ap-app', { act: 'add-product', name: s.name, product: pr.name }); commit(`Product added to ${s.name}`); go(H('devhub', 'workspace', s.id)); } });
  }
  const resOf = p => p.res.length ? p.res : [{ id: 'root', title: p.title || p.name, path: '/', methods: ['GET'] }];
  function productPage(pr) {
    const apis = (pr.apis || []).map(n => IS.proxy(n)).filter(Boolean);
    const sub = `<ui5-button design="Emphasized" id="dhApiSubscribe" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Create New Subscription for Application', icon: 'add', fn: () => createApp([pr.name]) }, { label: 'Add to Existing Application', icon: 'add-product', fn: () => addToApp(pr) }]))}">Subscribe</ui5-button>`;
    return { title: pr.title || pr.name, html: `<div class="is-page dh">${IS.dhNav('Home')}<div class="is-card"><div class="is-ctb"><h2>${esc(pr.title || pr.name)}</h2><ui5-tag design="Information">API Product</ui5-tag><span class="grow"></span>${sub}</div>
      <p>${esc(pr.desc || pr.short || '')}</p>${pr.quota && pr.quota.limit ? `<p class="small"><b>Quota:</b> ${esc(pr.quota.limit)} requests every ${esc(pr.quota.interval || 1)} ${esc(String(pr.quota.unit || 'Hour').toLowerCase())} per application</p>` : ''}
      <h3>APIs (${apis.length})</h3><table class="is-tbl" id="dhApiList"><tr><th>API</th><th>Base URL</th><th>Resources</th><th></th></tr>${apis.map(p => `<tr><td><b>${esc(p.title || p.name)}</b><div class="muted small">${esc(p.short || '')}</div></td><td class="mono small">${esc(IS.apiUrl(p))}</td><td>${resOf(p).map(r => `<span class="is-meth GET">${esc(r.methods[0] || 'GET')}</span> ${esc(r.path)}`).join('<br>')}</td><td class="is-act"><a class="is-lnk" href="${H('devhub', 'apiref', encodeURIComponent(p.name))}" data-api="${esc(p.name)}">API Reference</a></td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No APIs in this product</td></tr>'}</table></div></div>` };
  }
  function apiRef(p) {
    const u = IS.ui; u.dhTry = u.dhTry && u.dhTry.api === p.name ? u.dhTry : { api: p.name, res: null, app: '', q: '', resp: null };
    const t = u.dhTry; const apps = DH().subs.filter(s => s.apimProd && (s.apimProds || [s.apimProd]).some(n => ((prodBy(n) || {}).apis || []).includes(p.name)));
    if (!t.app && apps[0]) t.app = apps[0].id;
    const exec = r => { const app = apps.find(s => s.id === t.app); const qi = $('#dhTryQ'); t.q = qi ? qi.value : t.q; t.res = r.id;
      const url = IS.apiUrl(p) + (r.path === '/' ? '' : r.path) + (t.q ? (t.q.startsWith('?') ? t.q : '?' + t.q) : '');
      const res = IS.apiCall({ method: r.methods[0] || 'GET', url, headers: app ? { APIKey: app.key } : {}, body: '', via: 'developer hub' });
      t.resp = { status: res.status, reason: res.reason, body: typeof res.body === 'string' ? res.body : JSON.stringify(res.body), url, ms: res.ms }; emit('ap-try', { api: p.name, status: res.status, app: app ? app.name : '' }); render(); };
    const pretty = b => { try { return JSON.stringify(JSON.parse(b), null, 2); } catch (e) { return b; } };
    const rows = resOf(p).map(r => `<div class="is-res dh-try ${t.res === r.id ? 'on' : ''}" data-res="${esc(r.path)}"><div class="is-resh"><span class="is-meth ${esc(r.methods[0] || 'GET')}">${esc(r.methods[0] || 'GET')}</span><b>${esc(r.path)}</b><span class="muted small">${esc(r.desc || r.title || '')}</span><span class="grow"></span>${B('Try it out', () => { t.res = r.id; t.resp = null; render(); }, 'Transparent', 'icon="play"')}</div>
      ${t.res === r.id ? `<div class="dh-tryp"><div class="is-quota"><ui5-label show-colon>Query</ui5-label><ui5-input id="dhTryQ" value="${esc(t.q)}" placeholder="$format=json&$top=2" style="width:22rem"></ui5-input>${B('Execute', () => exec(r), 'Emphasized', 'id="dhTryExec"')}</div>
        ${t.resp ? `<p class="small mono">${esc(r.methods[0] || 'GET')} ${esc(t.resp.url)}</p><div class="amt-tcst"><span class="amt-code c${String(t.resp.status)[0]}" id="dhTryStatus">${t.resp.status} ${esc(t.resp.reason || '')}</span><span class="muted small">${t.resp.ms} ms</span></div><pre class="amt-body" id="dhTryBody">${esc(pretty(t.resp.body))}</pre>` : ''}</div>` : ''}</div>`).join('');
    return { title: p.title || p.name, html: `<div class="is-page dh">${IS.dhNav('Home')}<div class="is-card"><div class="is-ctb"><h2>${esc(p.title || p.name)}</h2><ui5-tag>${esc(p.stype === 'ODATA' ? 'OData' : p.stype)}</ui5-tag></div><p class="mono small">${esc(IS.apiUrl(p))}</p><p>${esc(p.short || p.desc || '')}</p>
      <div class="is-quota"><ui5-label show-colon>Application</ui5-label><ui5-select id="dhTryApp">${apps.map(s => `<ui5-option value="${s.id}" ${s.id === t.app ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('') || '<ui5-option value="">No application with this API</ui5-option>'}</ui5-select><span class="muted small">${apps.length ? 'The Try it out calls send the application key in the APIKey header.' : 'Subscribe to a product with this API to get a key. Calls without a key fail where the proxy verifies API keys.'}</span></div>
      <h3>Resources</h3>${rows}</div></div>`, after: () => { const s = $('#dhTryApp'); if (s) s.addEventListener('change', () => { t.app = s.selectedOption.value; }); } };
  }
  function appPage(s) {
    const prods = (s.apimProds || [s.apimProd]).map(n => prodBy(n)).filter(Boolean); const calls = callsMonth(s.name);
    const field = (l, v) => `<div class="amt-cred"><span class="muted">${esc(l)}</span><span class="amt-credv">${v}</span></div>`;
    return { title: s.name, html: `<div class="is-page dh">${IS.dhNav('My Workspace')}<div class="is-card"><div class="is-ctb"><h2>${esc(s.name)}</h2><ui5-tag design="Positive" id="dhAppSt">Approved</ui5-tag><span class="grow"></span>
      ${B('Add Product', () => { const left = pubProds().filter(p => !(s.apimProds || [s.apimProd]).includes(p.name)); if (!left.length) { toast('All published products are already in this application'); return; } form({ title: 'Add Product', size: 'sm', fields: [{ name: 'p', label: 'Product', type: 'select', req: true, options: left.map(p => ({ v: p.name, l: p.title || p.name })) }], submit: 'Add', onSubmit: v => { s.apimProds = (s.apimProds || [s.apimProd]).concat(v.p); emit('ap-app', { act: 'add-product', name: s.name, product: v.p }); commit('Product added'); } }); }, 'Transparent', 'icon="add" id="dhAppAddProd"')}
      ${B('Delete', () => confirmDlg('Delete Application', `Delete ${esc(s.name)}? Calls with its key fail at once.`, () => { DH().subs = DH().subs.filter(x => x !== s); emit('ap-app', { act: 'delete', name: s.name }); commit('Application deleted'); go(H('devhub', 'workspace')); }, 'Delete'), 'Transparent', 'icon="delete"')}</div>
      <p class="muted">${esc(s.desc || 'Application for API Management products')} · created ${fmtDate(s.at)} by ${esc(s.dev || IS.me())}</p>
      <h3>Credentials</h3>${field('Application Key', keyCell(s.key, 'dhAppKey'))}${field('Application Secret', secretCell(s.secret, 'dhAppSecret'))}
      <p class="small muted">Send the key in the header the proxy expects (for the Verify API Key policy template: <code>APIKey</code>). For OAuth v2.0, send key and secret as client_id and client_secret to the token endpoint of the proxy.</p>${s.cbUrl ? `<p class="small">Callback URL: <span class="mono">${esc(s.cbUrl)}</span></p>` : ''}
      <h3>Products (${prods.length})</h3><table class="is-tbl" id="dhAppProds"><tr><th>Product</th><th>APIs</th><th></th></tr>${prods.map(p => `<tr><td><a class="is-lnk" href="${H('devhub', 'apiproduct', encodeURIComponent(p.name))}"><b>${esc(p.title || p.name)}</b></a></td><td>${(p.apis || []).map(n => { const q = IS.proxy(n); return q ? `<a class="is-lnk" href="${H('devhub', 'apiref', encodeURIComponent(n))}">${esc(q.title || n)}</a> <span class="mono small muted">${esc(IS.apiUrl(q))}</span>` : esc(n); }).join('<br>')}</td><td class="is-act">${prods.length > 1 ? `<ui5-button design="Transparent" icon="decline" tooltip="Remove product" data-cb="${cb(() => { s.apimProds = (s.apimProds || [s.apimProd]).filter(n => n !== p.name); s.apimProd = s.apimProds[0]; commit('Product removed'); })}"></ui5-button>` : ''}</td></tr>`).join('')}</table>
      <h3>Analytics</h3><p><b>${IS.metric(calls)}</b> calls this month with this application's key.</p></div></div>` };
  }
  IS.dhApim = ctx => {
    const [, a, b] = ctx.parts;
    if (a === 'apiproduct') { const pr = pubProds().find(p => p.name === decodeURIComponent(b || '')); return pr ? productPage(pr) : `<div class="is-pad">${illus('NoData', 'Product not found', 'It may have been unpublished.', '')}</div>`; }
    if (a === 'apiref') { const p = IS.proxy(decodeURIComponent(b || '')); return p ? apiRef(p) : `<div class="is-pad">${illus('NoData', 'API not found', '', '')}</div>`; }
    const s = DH().subs.find(x => x.id === b); return appPage(s);
  };
  // My Workspace › Applications: a way to create an application without opening a product first
  IS.dhCreateApp = () => createApp([]);
})();
