/* BTP Cockpit: subaccount HTML5 Applications.
   From SAP Help (HTML5 Application Repository: Deploying, Consuming, Redeploying and Undeploying Content, Service Plans,
   Managed Application Router, Accessing Business Service UI) and the SAP Community note that this page shows the
   content of the subaccount's HTML5 Application Repository. One table of deployed apps with versions, the business
   solution (sap.cloud.service) they belong to, details with manifest.json / xs-app.json, open through the managed
   application router, delete a version. */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.h5UI = C.h5UI || { q: '', bs: 'All', all: false };
  const ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const H = (sa, p = '') => C.saH(sa, 'html5' + (p ? '/' + p : ''));
  const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString();

  // the kinds of app content the runtime view can show
  const KINDS = {
    products: { title: 'Products', cols: ['Product', 'Category', 'Price', 'Stock'], rows: [['Notebook Basic 15', 'Laptops', '956.00 EUR', 'In Stock'], ['Ergo Screen E-I', 'Monitors', '230.00 EUR', 'In Stock'], ['Smart Pad', 'Tablets', '549.00 EUR', 'Low'], ['Wireless Mouse', 'Accessories', '24.99 EUR', 'In Stock'], ['Laser Printer Pro', 'Printers', '389.00 EUR', 'Out of Stock']] },
    books: { title: 'Books', cols: ['Title', 'Author', 'Genre', 'Stock'], rows: [['Wuthering Heights', 'Emily Brontë', 'Drama', '12'], ['Jane Eyre', 'Charlotte Brontë', 'Drama', '11'], ['The Raven', 'Edgar Allan Poe', 'Mystery', '333'], ['Eleonora', 'Edgar Allan Poe', 'Romance', '555'], ['Catweazle', 'Richard Carpenter', 'Fantasy', '22']] },
    leave: { title: 'Leave Requests', cols: ['Request', 'Employee', 'Type', 'From', 'Days', 'Status'], rows: [['LR-1001', 'Anna Weber', 'Vacation', '2026-12-21', '5', 'Approved'], ['LR-1002', 'Ravi Kumar', 'Sick Leave', '2026-12-08', '2', 'Approved'], ['LR-1003', 'Mia Rossi', 'Vacation', '2027-01-04', '3', 'Pending'], ['LR-1004', 'Tom Becker', 'Training', '2027-01-12', '1', 'Rejected']] },
    incidents: { title: 'Incidents', cols: ['Title', 'Customer', 'Urgency', 'Status'], rows: [['Inverter not functional', 'Sunny Sunshine', 'High', 'New'], ['No current on a sunny day', 'Daniel Watts', 'High', 'In Process'], ['Strange noise when switching off', 'Stormy Weathers', 'Medium', 'New'], ['Solar panel broken', 'Sunny Sunshine', 'Low', 'Resolved']] },
  };
  const mkApp = (o) => ({ id: guid(), visibility: 'Private', space: 'dev', changed: daysAgo(3), files: null, ...o });
  function seed(sa) {
    if (sa.id === 'sa-build') return [
      mkApp({ appId: 'ns.manageproducts', title: 'Manage Products', version: '1.0.0', bs: 'acme.products', kind: 'products', inst: 'products-html5-app-host', changed: daysAgo(40) }),
      mkApp({ appId: 'ns.manageproducts', title: 'Manage Products', version: '1.0.1', bs: 'acme.products', kind: 'products', inst: 'products-html5-app-host', changed: daysAgo(6) }),
      mkApp({ appId: 'sap.capire.bookshop.admin', title: 'Bookshop Admin', version: '1.0.0', bs: 'bookshop', kind: 'books', inst: 'bookshop-html5-app-host', changed: daysAgo(12) }),
      mkApp({ appId: 'sap.capire.bookshop.browse', title: 'Browse Books', version: '1.0.0', bs: 'bookshop', kind: 'books', inst: 'bookshop-html5-app-host', changed: daysAgo(12), visibility: 'Public' })];
    if (sa.id === 'sa-leave-dev' || sa.id === 'sa-leave-test') return [
      mkApp({ appId: 'com.acme.leaverequest', title: 'Leave Requests', version: sa.id === 'sa-leave-dev' ? '1.2.0' : '1.1.0', bs: 'leaveapp', kind: 'leave', inst: 'leaveapp-html5-app-host', changed: daysAgo(sa.id === 'sa-leave-dev' ? 2 : 9) }),
      mkApp({ appId: 'com.acme.leaveapprove', title: 'Approve Leave Requests', version: '1.0.0', bs: 'leaveapp', kind: 'leave', inst: 'leaveapp-html5-app-host', changed: daysAgo(9) })];
    return [];
  }
  function ensure(sa) { if (!sa.h5) sa.h5 = seed(sa); return sa.h5; }
  C.h5Ensure = ensure;
  const name = a => a.appId.replace(/\./g, '');
  const runUrl = (sa, a, ver = true) => `https://${sa.subdomain}.launchpad.cfapps.${sa.region}.hana.ondemand.com/${a.bs.replace(/\./g, '')}.${name(a)}${ver ? '-' + a.version : ''}/index.html`;
  const latest = list => { const m = new Map(); list.forEach(a => { const k = a.appId; const cur = m.get(k); if (!cur || cmpVer(a.version, cur.version) > 0) m.set(k, a); }); return [...m.values()]; };
  const cmpVer = (x, y) => { const a = x.split('.').map(Number), b = y.split('.').map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; };
  const files = a => a.files || [['index.html', 1.1], ['manifest.json', 3.4], ['xs-app.json', 0.4], ['Component.js', 0.9], ['view/Main.view.xml', 2.2], ['controller/Main.controller.js', 1.8], ['i18n/i18n.properties', 0.7], ['Component-preload.js', 48.6]];
  const manifest = a => ({ _version: '1.59.0', 'sap.app': { id: a.appId, type: 'application', title: '{{appTitle}}', applicationVersion: { version: a.version }, dataSources: { mainService: { uri: `/odata/v4/${a.kind}/`, type: 'OData', settings: { odataVersion: '4.0' } } }, crossNavigation: { inbounds: { [`${a.kind}-display`]: { semanticObject: a.kind, action: 'display', title: '{{appTitle}}', signature: { parameters: {}, additionalParameters: 'allowed' } } } } }, 'sap.cloud': { public: a.visibility === 'Public', service: a.bs }, 'sap.ui5': { dependencies: { minUI5Version: '1.120.0', libs: { 'sap.m': {}, 'sap.fe.templates': {} } } } });
  const xsApp = () => ({ welcomeFile: '/index.html', authenticationMethod: 'route', routes: [{ source: '^/odata/(.*)$', target: '/odata/$1', destination: 'srv-api', authenticationType: 'xsuaa', csrfProtection: false }, { source: '^(.*)$', target: '$1', service: 'html5-apps-repo-rt', authenticationType: 'xsuaa' }] });

  function details(sa, a) {
    const tot = files(a).reduce((n, f) => n + f[1], 0);
    const d = infoDlg(`${a.title} (${a.version})`, `<ui5-tabcontainer class="h5-tabs" fixed><ui5-tab text="Overview" selected><div class="mk-kv" style="margin-top:.75rem"><span>Application Name</span><b class="mono">${esc(name(a))}</b><span>Application ID (sap.app/id)</span><b class="mono">${esc(a.appId)}</b><span>Version</span><b>${esc(a.version)}</b><span>Business Solution (sap.cloud/service)</span><b class="mono">${esc(a.bs)}</b><span>Visibility</span><b>${a.visibility}</b><span>Deployed with Instance</span><b class="mono">${esc(a.inst)} (html5-apps-repo, app-host)</b><span>Space</span><b>${esc(a.space)}</b><span>Last Changed</span><b>${fmtDate(a.changed)}</b><span>Size</span><b>${tot.toFixed(1)} KB of 100 MB per app-host instance</b><span>URL</span><b class="mono small">${esc(runUrl(sa, a))}</b></div>
      <p class="small muted">Without the version in the URL (${esc(name(a))} only), the managed application router serves the newest version.</p></ui5-tab>
      <ui5-tab text="Files"><table class="is-tbl" style="margin-top:.5rem"><tr><th>Path</th><th>Size</th></tr>${files(a).map(f => `<tr><td class="mono small">${esc(f[0])}</td><td>${f[1]} KB</td></tr>`).join('')}</table></ui5-tab>
      <ui5-tab text="manifest.json"><pre class="is-json">${esc(JSON.stringify(manifest(a), null, 2))}</pre></ui5-tab>
      <ui5-tab text="xs-app.json"><pre class="is-json">${esc(JSON.stringify(xsApp(), null, 2))}</pre></ui5-tab></ui5-tabcontainer>`, 'wide');
    return d;
  }
  function del(sa, a) {
    const same = sa.h5.filter(x => x.inst === a.inst);
    confirmDlg('Delete HTML5 Application', `<p>Delete version <b>${esc(a.version)}</b> of <b>${esc(a.title)}</b> from the HTML5 Application Repository?</p><p class="small">Apps and launchpad tiles that open this version stop working. ${same.length === 1 ? `This is the last content of the app-host instance <span class="mono">${esc(a.inst)}</span>; to remove the instance too, delete it under Instances and Subscriptions (or run <span class="mono">cf undeploy &lt;mta-id&gt; --delete-services --delete-service-keys</span>).` : ''}</p>`, () => { sa.h5 = sa.h5.filter(x => x !== a); commit('HTML5 application version deleted'); }, 'Delete', true);
  }

  function runView(sa, a) {
    const k = KINDS[a.kind] || KINDS.products; const q = (U.rq || '').toLowerCase(); const rows = k.rows.filter(r => !q || r.join(' ').toLowerCase().includes(q));
    const st = v => ({ 'In Stock': 'Positive', Approved: 'Positive', Resolved: 'Positive', Low: 'Critical', Pending: 'Critical', 'In Process': 'Information', New: 'Information', 'Out of Stock': 'Negative', Rejected: 'Negative', High: 'Negative', Medium: 'Critical' })[v];
    return head(`${esc(a.title)}`, `<ui5-button data-cb="${cb(() => go(H(sa)))}">Back to HTML5 Applications</ui5-button>`, `Opened through the managed application router`)
      + `<div class="h5-win"><div class="h5-url"><ui5-icon name="locked"></ui5-icon><span class="mono">${esc(runUrl(sa, a))}</span></div>
      <div class="h5-shell"><b>${esc(a.title)}</b><span class="grow"></span><span class="small">${esc(S.me.email)}</span></div>
      <div class="h5-body"><div class="h5-fbar"><ui5-input placeholder="Search" value="${esc(U.rq || '')}" show-clear-icon data-chg="${cb(el => { U.rq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Emphasized" data-cb="${cb(() => { U.rq = U.rq || ''; render(); })}">Go</ui5-button></div>
      <div class="mk-card"><div class="is-sh"><b>${k.title} (${rows.length})</b></div><table class="is-tbl"><tr>${k.cols.map(c => `<th>${c}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((v, i) => `<td>${st(v) && i > 0 ? `<ui5-tag design="${st(v)}" hide-state-icon>${esc(v)}</ui5-tag>` : i === 0 ? `<b>${esc(v)}</b>` : esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${k.cols.length}" class="is-empty">No data found.</td></tr>`}</table></div></div></div>`
      + learn(`The URL has the form https://&lt;subdomain&gt;.launchpad.cfapps.&lt;region&gt;.hana.ondemand.com/&lt;business solution&gt;.&lt;app name&gt;-&lt;version&gt;/index.html. The managed application router reads the static files from the HTML5 Application Repository and calls the back end through the destinations in xs-app.json.`, 'docs');
  }

  C.SAP.html5 = (sa, extra, ctx) => {
    const list0 = ensure(sa);
    if (extra) { const id = extra, mode = ctx.parts[4]; const a = list0.find(x => x.id === id); if (!a) return `<ui5-message-strip design="Negative" hide-close-button>This HTML5 application version no longer exists.</ui5-message-strip>`; if (mode === 'run') return runView(sa, a); }
    const bss = [...new Set(list0.map(a => a.bs))].sort();
    const q = U.q.toLowerCase();
    let list = (U.all ? list0 : latest(list0)).filter(a => (U.bs === 'All' || a.bs === U.bs) && (!q || (a.title + ' ' + a.appId + ' ' + a.bs).toLowerCase().includes(q)));
    list = list.sort((x, y) => x.bs.localeCompare(y.bs) || x.title.localeCompare(y.title) || cmpVer(y.version, x.version));
    const vers = a => list0.filter(x => x.appId === a.appId).length;
    return head(`Subaccount: ${esc(sa.name)} - HTML5 Applications`, '', `HTML5 Application Repository content of this subaccount`)
      + learn('HTML5 applications (UI5 / Fiori static files) are deployed to the <b>HTML5 Application Repository</b> with an <b>html5-apps-repo</b> instance of plan <b>app-host</b>, usually as part of an MTA (cf deploy). Apps that share a <b>business solution</b> (sap.cloud/service in manifest.json) are served together by the managed application router and appear in SAP Build Work Zone as content of the HTML5 Apps provider.', 'docs')
      + `<div class="mk-card"><div class="is-sh"><b>HTML5 Applications (${list.length})</b><span class="grow"></span>
        <ui5-select id="h5Bs" data-chg="${cb(el => { U.bs = el.selectedOption.value; render(); })}">${['All', ...bss].map(b => `<ui5-option value="${esc(b)}" ${U.bs === b ? 'selected' : ''}>${b === 'All' ? 'All Business Solutions' : esc(b)}</ui5-option>`).join('')}</ui5-select>
        <ui5-switch id="h5All" ${U.all ? 'checked' : ''} data-chg="${cb(el => { U.all = el.checked; render(); })}"></ui5-switch><span class="small">Show All Versions</span>
        <ui5-input placeholder="Search" value="${esc(U.q)}" show-clear-icon data-chg="${cb(el => { U.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>${ib('refresh', 'Refresh', () => { commit('Refreshed'); })}</div>
      <table class="is-tbl"><tr><th>Application Name</th><th>Version</th><th>Business Solution</th><th>Visibility</th><th>Last Changed</th><th class="is-act">Actions</th></tr>${list.map(a => `<tr data-h5="${esc(a.appId)}" data-ver="${esc(a.version)}"><td><a href="${H(sa, a.id + '/run')}"><b>${esc(a.title)}</b></a><div class="small mono muted">${esc(name(a))}</div></td><td>${esc(a.version)}${!U.all && vers(a) > 1 ? ` <a class="small" data-cb="${cb(() => { U.all = true; U.q = a.appId; render(); })}">(${vers(a)} versions)</a>` : ''}</td><td class="mono small">${esc(a.bs)}</td><td>${a.visibility}</td><td>${fmtDate(a.changed)}</td>
        <td class="is-act">${ib('detail-view', 'Show Details', () => details(sa, a))}${ib('action', 'Open', () => go(H(sa, a.id + '/run')))}${ib('delete', 'Delete', () => del(sa, a))}</td></tr>`).join('') || `<tr><td colspan="6" class="is-empty">${list0.length ? 'No HTML5 applications match the filter.' : 'No HTML5 applications are deployed in this subaccount. Deploy an MTA with an html5-apps-repo app-host instance (for example from SAP Business Application Studio) and they show up here.'}</td></tr>`}</table></div>`;
  };
})();
