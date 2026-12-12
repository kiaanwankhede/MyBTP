/* SAP Build Apps (dummy): Variables, Integrations (data resources), App Settings (Navigation, Authentication, Theme),
   Preview and Publish (release versions, Build Service), Generate Pages.
   Sources: SAP Help "Data Variables", "Translation Variables", "On-Device Data Storage", "Visual Cloud Functions",
   "BTP Destinations", "Additional Configuration", "SAP Build Library", "OData Integration", "Universal REST API Integration",
   "Google Firebase", "Navigation", "Theme", "Toolbar". */
'use strict';
(function () {
  const BA = window.BA; const U = BA.U; const ico = BA.ico; const H = BA.H;

  /* ---------- Northwind sample service (public OData demo data) ---------- */
  const T = 'Text'; const N = 'Number';
  const NW = {
    Categories: { f: [['CategoryID', N, 1], ['CategoryName', T], ['Description', T]], r: [[1, 'Beverages', 'Soft drinks, coffees, teas, beers, and ales'], [2, 'Condiments', 'Sweet and savory sauces, relishes, spreads, and seasonings'], [3, 'Confections', 'Desserts, candies, and sweet breads'], [4, 'Dairy Products', 'Cheeses']] },
    CustomerDemographics: { f: [['CustomerTypeID', T, 1], ['CustomerDesc', T]], r: [] },
    Customers: { f: [['CustomerID', T, 1], ['CompanyName', T], ['ContactName', T], ['ContactTitle', T], ['City', T], ['Country', T], ['Phone', T]], r: [['ALFKI', 'Alfreds Futterkiste', 'Maria Anders', 'Sales Representative', 'Berlin', 'Germany', '030-0074321'], ['ANATR', 'Ana Trujillo Emparedados y helados', 'Ana Trujillo', 'Owner', 'México D.F.', 'Mexico', '(5) 555-4729'], ['ANTON', 'Antonio Moreno Taquería', 'Antonio Moreno', 'Owner', 'México D.F.', 'Mexico', '(5) 555-3932'], ['AROUT', 'Around the Horn', 'Thomas Hardy', 'Sales Representative', 'London', 'UK', '(171) 555-7788'], ['BERGS', 'Berglunds snabbköp', 'Christina Berglund', 'Order Administrator', 'Luleå', 'Sweden', '0921-12 34 65']] },
    Employees: { f: [['EmployeeID', N, 1], ['LastName', T], ['FirstName', T], ['Title', T], ['City', T], ['Country', T], ['HireDate', T]], r: [[1, 'Davolio', 'Nancy', 'Sales Representative', 'Seattle', 'USA', '1992-05-01'], [2, 'Fuller', 'Andrew', 'Vice President, Sales', 'Tacoma', 'USA', '1992-08-14'], [3, 'Leverling', 'Janet', 'Sales Representative', 'Kirkland', 'USA', '1992-04-01']] },
    Order_Details: { f: [['OrderID', N, 1], ['ProductID', N], ['UnitPrice', N], ['Quantity', N], ['Discount', N]], r: [[10248, 11, 14, 12, 0], [10248, 42, 9.8, 10, 0], [10249, 14, 18.6, 9, 0]] },
    Orders: { f: [['OrderID', N, 1], ['CustomerID', T], ['EmployeeID', N], ['OrderDate', T], ['ShipCity', T], ['ShipCountry', T], ['Freight', N]], r: [[10248, 'VINET', 5, '1996-07-04', 'Reims', 'France', 32.38], [10249, 'TOMSP', 6, '1996-07-05', 'Münster', 'Germany', 11.61], [10250, 'HANAR', 4, '1996-07-08', 'Rio de Janeiro', 'Brazil', 65.83]] },
    Products: { f: [['ProductID', N, 1], ['ProductName', T], ['SupplierID', N], ['CategoryID', N], ['QuantityPerUnit', T], ['UnitPrice', N], ['UnitsInStock', N], ['UnitsOnOrder', N], ['ReorderLevel', N], ['Discontinued', 'True/false']], r: [[1, 'Chai', 1, 1, '10 boxes x 20 bags', 18, 39, 0, 10, false], [2, 'Chang', 1, 1, '24 - 12 oz bottles', 19, 17, 40, 25, false], [3, 'Aniseed Syrup', 1, 2, '12 - 550 ml bottles', 10, 13, 70, 25, false], [4, "Chef Anton's Cajun Seasoning", 2, 2, '48 - 6 oz jars', 22, 53, 0, 0, false], [5, "Chef Anton's Gumbo Mix", 2, 2, '36 boxes', 21.35, 0, 0, 0, true], [6, "Grandma's Boysenberry Spread", 3, 2, '12 - 8 oz jars', 25, 120, 0, 25, false], [7, "Uncle Bob's Organic Dried Pears", 3, 7, '12 - 1 lb pkgs.', 30, 15, 0, 10, false], [8, 'Northwoods Cranberry Sauce', 3, 2, '12 - 12 oz jars', 40, 6, 0, 0, false]], exp: ['Category', 'Order_Details', 'Supplier'] },
    Regions: { f: [['RegionID', N, 1], ['RegionDescription', T]], r: [[1, 'Eastern'], [2, 'Western'], [3, 'Northern'], [4, 'Southern']] },
    Shippers: { f: [['ShipperID', N, 1], ['CompanyName', T], ['Phone', T]], r: [[1, 'Speedy Express', '(503) 555-9831'], [2, 'United Package', '(503) 555-3199'], [3, 'Federal Shipping', '(503) 555-9931']] },
    Suppliers: { f: [['SupplierID', N, 1], ['CompanyName', T], ['ContactName', T], ['City', T], ['Country', T]], r: [[1, 'Exotic Liquids', 'Charlotte Cooper', 'London', 'UK'], [2, 'New Orleans Cajun Delights', 'Shelley Burke', 'New Orleans', 'USA'], [3, "Grandma Kelly's Homestead", 'Regina Murphy', 'Ann Arbor', 'USA']] }
  };
  const nwEntities = () => Object.entries(NW).map(([name, e]) => ({ name, enabled: false, fields: e.f.map(([n, t, k]) => ({ name: n, type: t, key: !!k })), expand: {}, exp: e.exp || [] }));
  const nwRecords = name => { const e = NW[name]; return e ? e.r.map(row => Object.fromEntries(e.f.map(([n], i) => [n, row[i]]))) : []; };
  /* generic sample records from a schema */
  const sample = fields => Array.from({ length: 3 }, (x, i) => Object.fromEntries(fields.map(f => [f.name, f.key ? i + 1 : f.type === 'Number' ? (i + 1) * 10 : f.type === 'True/false' ? i % 2 === 0 : `${f.name} ${i + 1}`])));

  BA.resList = p => { const out = []; p.app.data.forEach(r => { if (r.entities) r.entities.filter(e => e.enabled).forEach(e => out.push({ name: `${r.name}_${e.name}`, r, e, fields: e.fields })); else out.push({ name: r.id, r, fields: r.fields || [] }); }); return out; };
  BA.resNames = p => BA.resList(p).map(x => x.name);
  BA.resInfo = (p, name) => BA.resList(p).find(x => x.name === name);
  BA.keyOf = (p, name) => { const i = BA.resInfo(p, name); const f = i && (i.fields.find(x => x.key) || i.fields[0]); return f ? f.name : 'id'; };
  BA.records = (p, name) => {
    const st = p.app.store = p.app.store || {}; if (!name) return [];
    if (!st[name]) { const i = BA.resInfo(p, name); st[name] = !i ? [] : i.e && i.r.dest === 'northwind' ? nwRecords(i.e.name) : i.r.kind === 'device' ? [] : sample(i.fields); }
    return st[name];
  };

  /* one-time fixes: Northwind can be used from SAP Build Apps; the seeded Leave App gets bindings */
  BA.ensureData = p => {
    const sa = window.Cockpit && Cockpit.SA('sa-build');
    (sa && sa.dests || []).filter(d => d.name === 'northwind').forEach(d => { d.props = d.props || []; if (!d.props.some(x => x.k === 'BuildApps.Enabled')) { d.props.push({ k: 'BuildApps.Enabled', v: 'true' }, { k: 'BuildApps.ApiType', v: 'odata' }); save(); } });
    const a = p.app; if (a.fixed) return; a.fixed = 1;
    if (p.id === 'p-app') {
      const pg = a.pages[0]; const all = BA.flat(pg.comps);
      if (!pg.vars.length) pg.vars.push({ name: 'fromDate', type: 'Text', init: '' }, { name: 'toDate', type: 'Text', init: '' });
      all.filter(c => c.type === 'Input field').forEach((c, i) => { c.props.Value = { t: 'pageVar', v: i ? 'toDate' : 'fromDate' }; });
      const res = a.data[0]; if (res) { res.id = 'LeaveRequest'; res.name = 'LeaveRequest'; res.kind = 'rest'; res.url = 'https://leave-api.example.com/requests'; res.methods = { list: true, retrieve: true, create: true, update: true, delete: true }; }
      Object.values(pg.logic).forEach(g => g.nodes.forEach(n => { if (n.fn === 'Create record') { n.p.res = 'LeaveRequest'; n.p.record = { t: 'formula', v: '{"fromDate": pageVars.fromDate, "toDate": pageVars.toDate, "status": "Requested"}' }; } if (n.fn === 'Toast') n.p.msg = { t: 'formula', v: '"Leave requested from " + pageVars.fromDate + " to " + pageVars.toDate' }; }));
    }
    save();
  };

  /* ---------- Variables ---------- */
  const KINDS = [['app', 'App variables', 'globe', 'Exist everywhere in the app, for example the signed-in user.'], ['page', 'Page variables', 'document', 'Exist while the page is open, for example the text in a search field.'], ['data', 'Data variables', 'database', 'Page variables whose schema comes from a data resource; they include default logic that loads the data.'], ['param', 'Page parameters', 'chain-link', 'Values given to the page by Open page, for example the ID of the record to show.'], ['tr', 'Translation variables', 'translate', 'Texts in several languages; the app picks the user’s language.']];
  const VTYPES = ['Text', 'Number', 'True/false', 'Object', 'List'];
  BA.varsSection = p => {
    const u = U(p); const a = p.app; const k = u.varKind || 'app'; const pg = BA.page(p, u.page === 'global' ? a.pages[0].id : u.page) || a.pages[0];
    const list = k === 'app' ? a.appVars : k === 'page' ? pg.vars : k === 'data' ? pg.dvars : k === 'param' ? pg.params : a.tvars;
    const sel = list.find(v => v.name === u.varSel) || null;
    const addBtn = k === 'data' ? `<ui5-button design="Emphasized" icon="add" id="baAddVar" data-cb="${cb(el => { const r = BA.resNames(p); if (!r.length) { form({ title: 'No data resources yet', size: 'sm', html: '<p>A data variable needs a data resource. Add one under <b>Integrations</b> first (for example the Northwind OData service through a BTP destination).</p>', submit: 'Go to Integrations', onSubmit: () => { go(H(p, 'data')); } }); return; } showMenu(el, r.map(n => ({ label: n, icon: 'database', fn: () => addDv(p, pg, n) }))); })}">Add data variable</ui5-button>`
      : `<ui5-button design="Emphasized" icon="add" id="baAddVar" data-cb="${cb(() => addVar(p, pg, k))}">${{ app: 'Add app variable', page: 'Add page variable', param: 'Add parameter', tr: 'Add translation variable' }[k]}</ui5-button>`;
    const pageSel = ['page', 'data', 'param'].includes(k) ? `<div class="ba-box ba-pagesel" data-cb="${cb(el => showMenu(el, a.pages.map(x => ({ label: x.name, icon: x.id === pg.id ? 'accept' : 'document', fn: () => { u.page = x.id; u.varSel = null; render(); } }))))}"><span>${esc(pg.name)}</span><ui5-icon name="slim-arrow-down"></ui5-icon></div>` : '';
    const rows = list.length ? list.map(v => `<div class="ba-vrow ${sel === v ? 'on' : ''}" data-vn="${esc(v.name)}" data-cb="${cb(() => { u.varSel = v.name; render(); })}">${ico(KINDS.find(x => x[0] === k)[2])}<b>${esc(v.name)}</b><span class="muted">${esc(k === 'data' ? v.kind : k === 'tr' ? v.en : k === 'param' ? (v.req ? 'Required' : 'Optional') : v.type)}</span></div>`).join('') : `<div class="ba-libempty">${esc(KINDS.find(x => x[0] === k)[3])}<br><br>Nothing here yet.</div>`;
    return `<div class="ba-vars"><div class="ba-vkinds">${KINDS.map(([kk, l, i]) => `<a class="${k === kk ? 'on' : ''}" id="baVK-${kk}" data-cb="${cb(() => { u.varKind = kk; u.varSel = null; render(); })}">${ico(i)}${l}</a>`).join('')}</div>
      <div class="ba-vlist"><div class="ba-vhead"><h3>${KINDS.find(x => x[0] === k)[1]}</h3>${pageSel}<span class="grow"></span>${addBtn}</div>${learn(KINDS.find(x => x[0] === k)[3], 'help')}${k === 'tr' ? trTable(p) : rows}</div>
      <div class="ba-props ba-vprops">${sel && k !== 'tr' ? varProps(p, pg, k, sel, list) : `<div class="ba-ph"><b>${k === 'tr' ? 'Translations' : 'No variable selected'}</b><span>${k === 'tr' ? 'Edit the texts in the table' : 'Select a variable to see its properties'}</span></div>`}</div></div>`;
  };
  function uniq(list, base) { let i = 1; let n = base; while (list.some(v => v.name === n)) n = base + (++i); return n; }
  function addVar(p, pg, k) {
    const a = p.app; const u = U(p);
    BA.M(p, () => {
      if (k === 'app') { const v = { name: uniq(a.appVars, 'appVariable'), type: 'Text', init: '' }; a.appVars.push(v); u.varSel = v.name; }
      if (k === 'page') { const v = { name: uniq(pg.vars, 'pageVariable'), type: 'Text', init: '' }; pg.vars.push(v); u.varSel = v.name; }
      if (k === 'param') { const v = { name: uniq(pg.params, 'parameter'), req: false, desc: '', init: '' }; pg.params.push(v); u.varSel = v.name; }
      if (k === 'tr') { a.tvars.push({ name: uniq(a.tvars, 'translation'), en: '', de: '', fr: '' }); }
    });
  }
  function addDv(p, pg, res) {
    BA.M(p, () => {
      const name = uniq(pg.dvars, res.replace(/^.*_/, '').replace(/s$/, '') + 's').replace(/ss$/, 's');
      pg.dvars.push({ name, res, kind: 'Collection of data records', id: '' });
      pg.logic['dv:' + name] = dvLogic(p, res, name, 'Collection of data records');
      U(p).varSel = name;
    });
  }
  /* default data variable logic: Page mounted → Get record collection → Set data variable → Delay 5 s → (again) */
  function dvLogic(p, res, name, kind) {
    if (kind === 'New data record') return { nodes: [{ id: 'n0', fn: 'Page mounted', x: 40, y: 50, p: {} }, { id: 'n1', fn: 'Set data variable', x: 320, y: 50, p: { name, value: { t: 'formula', v: '{}' } } }], links: [{ f: 'n0', o: 0, t: 'n1' }] };
    const single = kind === 'Single data record';
    return { nodes: [{ id: 'n0', fn: 'Page mounted', x: 40, y: 50, p: {} }, { id: 'n1', fn: single ? 'Get record' : 'Get record collection', x: 320, y: 50, p: Object.assign({ res }, single ? { id: { t: 'param', v: 'id' } } : {}) }, { id: 'n2', fn: 'Set data variable', x: 600, y: 30, p: { name, value: { t: 'output', n: 'n1', v: single ? '' : 'records' } } }, { id: 'n3', fn: 'Delay', x: 880, y: 30, p: { sec: 5 } }],
      links: [{ f: 'n0', o: 0, t: 'n1' }, { f: 'n1', o: 0, t: 'n2' }, { f: 'n2', o: 0, t: 'n3' }, { f: 'n3', o: 0, t: 'n1' }] };
  }
  BA.dvLogic = dvLogic;
  function varProps(p, pg, k, v, list) {
    const u = U(p); const ren = el => { const nn = el.value.trim(); if (!nn || list.some(x => x !== v && x.name === nn)) { el.value = v.name; toast('Names must be unique'); return; } BA.M(p, () => { if (k === 'data') { pg.logic['dv:' + nn] = pg.logic['dv:' + v.name]; delete pg.logic['dv:' + v.name]; } v.name = nn; u.varSel = nn; }); };
    const card = (l, i) => `<div class="ba-card"><div class="ba-pl">${l}</div>${i}</div>`;
    let body = card(k === 'data' ? 'Data variable name' : k === 'param' ? 'Parameter name' : 'Variable name', `<input class="ba-pin" id="baVarName" value="${esc(v.name)}" data-chg="${cb(ren)}">`);
    if (k === 'app' || k === 'page') body += card('Variable value type', `<select class="ba-psel" id="baVarType" data-chg="${cb(el => BA.M(p, () => { v.type = el.value; v.init = ''; }))}">${VTYPES.map(t => `<option ${v.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`) + card('Initial value', v.type === 'True/false' ? `<select class="ba-psel" data-chg="${cb(el => BA.M(p, () => { v.init = el.value; }))}"><option ${v.init === 'true' ? 'selected' : ''}>true</option><option ${v.init === 'true' ? '' : 'selected'}>false</option></select>` : `<input class="ba-pin" id="baVarInit" placeholder="${v.type === 'List' ? '[]' : v.type === 'Object' ? '{}' : ''}" value="${esc(v.init)}" data-chg="${cb(el => BA.M(p, () => { v.init = el.value; }))}">`);
    if (k === 'param') body += card('Required', `<label class="ba-sw"><input type="checkbox" ${v.req ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { v.req = el.checked; }))}"><i></i></label>`) + card('Short description', `<input class="ba-pin" value="${esc(v.desc)}" data-chg="${cb(el => BA.M(p, () => { v.desc = el.value; }))}">`) + card('Preview value', `<input class="ba-pin" value="${esc(v.init || '')}" data-chg="${cb(el => BA.M(p, () => { v.init = el.value; }))}"><div class="small muted">Used in the editor when no page passes the parameter.</div>`);
    if (k === 'data') {
      body += card('Data resource', `<div class="ba-ro">${esc(v.res)}</div>`) + card('Data variable type', `<select class="ba-psel" id="baDvType" data-chg="${cb(el => BA.M(p, () => { v.kind = el.value; pg.logic['dv:' + v.name] = dvLogic(p, v.res, v.name, v.kind); }))}">${['Collection of data records', 'Single data record', 'New data record'].map(t => `<option ${v.kind === t ? 'selected' : ''}>${t}</option>`).join('')}</select><div class="small muted">Don’t change the type after you start using the variable.</div>`) +
        (v.kind === 'Single data record' ? card('ID (required)', `<div class="ba-prow"><a class="ba-bind" data-cb="${cb(() => BA.bindDlg(p, pg, { title: `${v.name}: ID`, type: 'text', get: () => v.id, set: x => { v.id = x; } }))}"><ui5-icon name="${BA.bindIcon(v.id)}"></ui5-icon></a><div class="ba-bval"><span>${esc(v.id && typeof v.id === 'object' ? BA.blabel(v.id) : v.id || 'Not set')}</span>${v.id && typeof v.id === 'object' ? `<code>${esc(BA.bf(v.id))}</code>` : ''}</div></div>`) : '') +
        `<div class="ba-card"><ui5-button icon="process" id="baDvLogic" data-cb="${cb(() => { u.logic = true; u.logicKey = 'dv:' + v.name; u.page = pg.id; u.sel = null; u.node = null; go(H(p)); })}">Show default logic</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Reset data variable logic', 'Replace the logic of this data variable with the default logic?', () => BA.M(p, () => { pg.logic['dv:' + v.name] = dvLogic(p, v.res, v.name, v.kind); })))}">Reset data variable logic</ui5-button></div>`;
    }
    body += `<div class="ba-card ba-tools"><ui5-button design="Transparent" icon="delete" id="baDelVar" tooltip="Remove" data-cb="${cb(() => BA.M(p, () => { list.splice(list.indexOf(v), 1); if (k === 'data') delete pg.logic['dv:' + v.name]; u.varSel = null; }))}"></ui5-button></div>`;
    return `<div class="ba-ph"><b>${esc(v.name)}</b><span>${esc(KINDS.find(x => x[0] === k)[1].replace(/s$/, ''))}</span></div><div class="ba-pscroll">${body}</div>`;
  }
  function trTable(p) {
    const a = p.app; const L = [['en', 'English (default)'], ['de', 'German'], ['fr', 'French']];
    if (!a.tvars.length) return '<div class="ba-libempty">No translation variables yet. Add one, then bind a text to it with the Translation binding type.</div>';
    return `<table class="ba-tbl ba-trt"><tr><th>Name</th>${L.map(x => `<th>${x[1]}</th>`).join('')}<th></th></tr>${a.tvars.map(t => `<tr><td><input class="ba-pin" value="${esc(t.name)}" data-chg="${cb(el => BA.M(p, () => { t.name = el.value.trim() || t.name; }))}"></td>${L.map(([l]) => `<td><input class="ba-pin" value="${esc(t[l] || '')}" data-chg="${cb(el => BA.M(p, () => { t[l] = el.value; }, false))}"></td>`).join('')}<td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => BA.M(p, () => { a.tvars.splice(a.tvars.indexOf(t), 1); }))}"></ui5-button></td></tr>`).join('')}</table>`;
  }

  /* ---------- Integrations ---------- */
  const KIND = { btp: 'BTP destination', odata: 'OData integration', rest: 'REST API integration', device: 'On-device storage', vcf: 'Visual cloud functions', firebase: 'Google Firebase', library: 'SAP Build Library' };
  const KICON = { btp: 'connected', odata: 'chain-link', rest: 'internet-browser', device: 'iphone', vcf: 'cloud', firebase: 'database', library: 'course-book' };
  BA.dataSection = (p, ctx) => {
    const [, , sub, rid, tab] = ctx.parts;
    if (sub === 'add') return { html: addPage(p) };
    if (sub === 'res') { const r = p.app.data.find(x => x.id === rid); if (r) return { html: resPage(p, r, tab) }; }
    const a = p.app;
    return { html: `<div class="ba-int"><div class="ba-inthead"><h1>Integrations</h1><span class="grow"></span><ui5-button design="Emphasized" icon="add" id="baAddInt" data-cb="${cb(() => go(H(p, 'data/add')))}">Add integration</ui5-button></div>
      ${learn('Integrations are the app’s data resources. Each one has a schema (fields) and operations (list, get, create, update, delete). Pages use them through <b>data variables</b> and the <b>Data</b> flow functions. With SAP BTP authentication, BTP destinations reach SAP systems without extra configuration.', 'help')}
      ${a.data.length ? `<div class="ba-intlist">${a.data.map(r => `<div class="ba-intcard" data-rid="${esc(r.id)}" data-cb="${cb(() => go(H(p, `data/res/${r.id}`)))}">${ico(KICON[r.kind] || 'database')}<div><b>${esc(r.name)}</b><span>${esc(KIND[r.kind])}${r.entities ? ` · ${r.entities.filter(e => e.enabled).length} of ${r.entities.length} data entities enabled` : ` · ${(r.fields || []).length} fields`}</span></div><ui5-icon name="slim-arrow-right"></ui5-icon></div>`).join('')}</div>`
        : `<div class="ba-intempty">${illus('NoData', 'No integrations yet', 'Add a BTP destination, an OData or REST API, on-device storage or visual cloud functions.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(H(p, 'data/add')))}">Add integration</ui5-button>`, 'Scene')}</div>`}</div>` };
  };
  function addPage(p) {
    const sa = window.Cockpit && Cockpit.SA('sa-build');
    const dests = (sa && sa.dests || []).filter(d => (d.props || []).some(x => x.k === 'BuildApps.Enabled' && x.v === 'true'));
    const ui = U(p); const t = ui.addT || 'btp';
    const tiles = [['btp', 'BTP destinations', 'SAP systems through destinations of your subaccount'], ['library', 'SAP Build Library', 'Processes and actions published in SAP Build'], ['odata', 'OData integration', 'Any OData service by URL'], ['rest', 'REST API integration', 'Any REST API, configured by hand'], ['device', 'On-device storage', 'Data kept on the user’s device'], ['vcf', 'Visual cloud functions', 'A simple hosted backend made in SAP Build Apps'], ['firebase', 'Google Firebase', 'Firestore collections']];
    let body = '';
    if (t === 'btp') body = dests.length ? `<table class="ba-tbl"><tr><th>Destination</th><th>API type</th><th>URL</th><th></th></tr>${dests.map(d => { const api = ((d.props || []).find(x => x.k === 'BuildApps.ApiType') || {}).v || 'rest'; const used = p.app.data.some(r => r.dest === d.name); return `<tr><td><b>${esc(d.name)}</b><div class="small muted">${esc(d.desc || '')}</div></td><td>${esc(api.toUpperCase())}</td><td class="mono small">${esc(d.url)}</td><td>${used ? '<ui5-tag design="Positive">Added</ui5-tag>' : `<ui5-button design="Emphasized" data-dest="${esc(d.name)}" data-cb="${cb(() => addDest(p, d, api))}">Add integration</ui5-button>`}</td></tr>`; }).join('')}</table>`
      : '<div class="ba-note">No destination of the subaccount is enabled for SAP Build Apps. In the cockpit, add the properties <code>BuildApps.Enabled = true</code> and <code>BuildApps.ApiType = odata</code> (or <code>rest</code>) to a destination.</div>';
    else if (t === 'library') { const acts = (S.build.actions || []).filter(x => x.status === 'Published' || x.status === 'Released'); const procs = (S.build.projects || []).filter(x => x.type === 'Process' && (x.versions || []).some(v => /Deployed/.test(v.state))); body = `<h4>Actions</h4>${acts.length ? acts.map(x => `<div class="ba-intcard">${ico('connected')}<div><b>${esc(x.name)}</b><span>${esc(x.desc || '')} · ${(x.ops || []).length} actions</span></div><ui5-button data-cb="${cb(() => addLib(p, x.name, 'action', x.ops || []))}">Add</ui5-button></div>`).join('') : '<div class="ba-note">No published action projects. Publish one in SAP Build › Connectors › Actions.</div>'}<h4>Processes</h4>${procs.length ? procs.map(x => `<div class="ba-intcard">${ico('process')}<div><b>${esc(x.name)}</b><span>Deployed process with an API trigger</span></div><ui5-button data-cb="${cb(() => addLib(p, x.name, 'process', ['Start process instance']))}">Add</ui5-button></div>`).join('') : '<div class="ba-note">No deployed processes with an API trigger. Deploy one in SAP Build Process Automation.</div>'}`; }
    else body = `<div class="ba-note">${{ odata: 'Enter the service URL; SAP Build Apps reads $metadata and lists the entity sets.', rest: 'Give the resource an ID, the base URL and the schema; then set the relative path for each method (List, Retrieve, Create, Update, Delete).', device: 'Records are stored on the device (in the browser’s local storage for web apps). Good for drafts and offline data.', vcf: 'Visual cloud functions create a simple database and REST API for your app. The backend needs to be enabled and deployed once.', firebase: 'Connect a Firestore collection with your Firebase project ID and API key.' }[t]}</div><ui5-button design="Emphasized" id="baCreateRes" data-cb="${cb(() => createRes(p, t))}">Create data entity</ui5-button>`;
    return `<div class="ba-int"><div class="ba-crumb"><a href="${H(p, 'data')}">${ico('slim-arrow-left')}Integrations</a> / Add integration</div><h1>Add integration</h1>
      <div class="ba-addgrid"><div class="ba-addtiles">${tiles.map(([k, l, d]) => `<a class="${t === k ? 'on' : ''}" id="baIT-${k}" data-cb="${cb(() => { ui.addT = k; render(); })}">${ico(KICON[k])}<b>${l}</b><span>${d}</span></a>`).join('')}</div><div class="ba-addbody">${body}</div></div></div>`;
  }
  function addDest(p, d, api) {
    BA.M(p, () => { const id = d.name.charAt(0).toUpperCase() + d.name.slice(1); p.app.data.push({ id, kind: 'btp', name: id, dest: d.name, apiType: api, url: d.url, entities: api === 'odata' ? (d.name === 'northwind' ? nwEntities() : [{ name: 'Items', enabled: false, fields: [{ name: 'ID', type: 'Text', key: true }, { name: 'Name', type: 'Text' }], expand: {}, exp: [] }]) : null, fields: api === 'odata' ? null : [{ name: 'id', type: 'Text', key: true }], cfg: { csrf: api === 'odata', params: [], headers: [] } }); }, false);
    go(H(p, `data/res/${d.name.charAt(0).toUpperCase() + d.name.slice(1)}`));
  }
  function addLib(p, name, kind, ops) { BA.M(p, () => { p.app.data.push({ id: name, kind: 'library', name, lib: kind, ops, fields: [{ name: 'id', type: 'Text', key: true }, { name: 'result', type: 'Text' }], cfg: { params: [], headers: [] } }); }, false); toast(`${name} added`); go(H(p, 'data')); }
  function createRes(p, kind) {
    form({ title: `Create ${KIND[kind]}`, size: 'sm', fields: [{ name: 'id', label: 'Resource ID', req: true, value: { device: 'ToDoList', vcf: 'Tasks', rest: 'Countries', odata: 'MyService', firebase: 'Notes' }[kind] }, { name: 'url', label: kind === 'odata' ? 'Service URL' : 'Base URL', show: () => ['rest', 'odata'].includes(kind), req: ['rest', 'odata'].includes(kind), value: kind === 'rest' ? 'https://restcountries.com/v3.1' : 'https://services.odata.org/V4/Northwind/Northwind.svc' }, { name: 'proj', label: 'Firebase project ID', show: () => kind === 'firebase', req: kind === 'firebase' }],
      submit: 'Create', onSubmit: v => {
        if (p.app.data.some(r => r.id === v.id)) return 'A data resource with this ID already exists';
        const nw = kind === 'odata' && /northwind/i.test(v.url || '');
        BA.M(p, () => p.app.data.push({ id: v.id, kind, name: v.id, desc: '', url: v.url || '', project: v.proj || '', dest: nw ? 'northwind' : '', entities: kind === 'odata' ? (nw ? nwEntities() : [{ name: 'Items', enabled: false, fields: [{ name: 'ID', type: 'Text', key: true }, { name: 'Name', type: 'Text' }], expand: {}, exp: [] }]) : null, fields: kind === 'odata' ? null : [{ name: 'id', type: 'Text', key: true }], methods: { list: true, retrieve: true, create: true, update: true, delete: true }, deployed: kind !== 'vcf', cfg: { csrf: false, params: [], headers: [] } }), false);
        go(H(p, `data/res/${v.id}`));
      } });
  }
  function resPage(p, r, tab) {
    const u = U(p); const hasE = !!r.entities; const t = tab || (hasE ? 'entities' : 'schema');
    const tabs = hasE ? [['config', 'Configuration'], ['entities', 'Data entities']] : [['schema', 'Resource schema'], ...(r.kind === 'rest' || r.kind === 'firebase' ? [['methods', 'Methods']] : []), ['config', 'Configuration'], ['test', 'Test']];
    let body = '';
    if (t === 'entities') body = entitiesTab(p, r);
    else if (t === 'config') body = configTab(p, r);
    else if (t === 'methods') body = `<div class="ba-panel">${['list', 'retrieve', 'create', 'update', 'delete'].map(m => `<div class="ba-meth"><label class="ba-sw"><input type="checkbox" ${(r.methods || {})[m] ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { r.methods = r.methods || {}; r.methods[m] = el.checked; }, false))}"><i></i></label><b>${{ list: 'List (GET)', retrieve: 'Retrieve (GET one)', create: 'Create (POST)', update: 'Update (PATCH)', delete: 'Delete (DELETE)' }[m]}</b><input class="ba-pin" placeholder="Relative path" value="${esc((r.paths || {})[m] || (m === 'list' || m === 'create' ? '/' : '/{id}'))}" data-chg="${cb(el => BA.M(p, () => { r.paths = r.paths || {}; r.paths[m] = el.value; }, false))}"></div>`).join('')}</div>`;
    else if (t === 'test') body = `<div class="ba-panel"><p>Run a List request against the resource. In MyBTP the response is sample data.</p><ui5-button design="Emphasized" id="baRunTest" data-cb="${cb(() => { u.test = JSON.stringify(BA.records(p, r.id).slice(0, 5), null, 2); render(); })}">Run test</ui5-button>${u.test ? `<h4>Response (200 OK)</h4><pre class="ba-pre">${esc(u.test)}</pre><ui5-button data-cb="${cb(() => toast('Schema set from the response'))}">Set schema from response</ui5-button>` : ''}</div>`;
    else body = schemaTab(p, r);
    const vcf = r.kind === 'vcf' ? `<div class="ba-note">${r.deployed ? `${ico('status-positive')} Backend deployed. The API is available to the app.` : `The backend is not deployed yet. <ui5-button design="Emphasized" id="baVcfDeploy" data-cb="${cb(() => { BA.M(p, () => { r.deployed = true; }); toast('Backend deployed'); })}">Deploy backend</ui5-button>`}</div>` : '';
    return `<div class="ba-int"><div class="ba-crumb"><a href="${H(p, 'data')}">${ico('slim-arrow-left')}Data</a> / ${esc(r.name)}<span class="grow"></span><a href="${H(p, 'data')}">Exit ${ico('log')}</a></div><h1>${esc(r.name)}</h1><div class="small muted">${esc(KIND[r.kind])}${r.dest ? ` · destination ${esc(r.dest)}` : ''}${r.url ? ` · ${esc(r.url)}` : ''}</div>${vcf}
      <div class="ba-rtabs">${tabs.map(([k, l], i) => `${i ? '<span class="sep">|</span>' : ''}<a class="${t === k ? 'on' : ''}" id="baRT-${k}" href="${H(p, `data/res/${r.id}/${k}`)}">${l}</a>`).join('')}<span class="grow"></span><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => confirmDlg('Remove integration', `Remove ${r.name}? Data variables that use it stop working.`, () => { BA.M(p, () => { p.app.data.splice(p.app.data.indexOf(r), 1); }, false); go(H(p, 'data')); }, 'Remove', true))}">Remove integration</ui5-button></div>${body}</div>`;
  }
  function entitiesTab(p, r) {
    const u = U(p); const q = (u.eq || '').toLowerCase(); const e = r.entities.find(x => x.name === u.ent) || r.entities.find(x => x.enabled) || r.entities[0];
    const shown = u.allf ? e.fields.filter(f => !f.key) : e.fields.filter(f => !f.key).slice(0, 2); const more = e.fields.filter(f => !f.key).length - 2;
    return `<div class="ba-ents"><div class="ba-elist"><div class="ba-ehead"><b>Data entities</b></div><div class="ba-fsearch">${ico('search')}<input placeholder="Search" value="${esc(u.eq || '')}" data-chg="${cb(el => { u.eq = el.value; render(); })}"></div>
      ${r.entities.filter(x => !q || x.name.toLowerCase().includes(q)).map(x => `<a class="${x === e ? 'on' : ''}" data-ent="${esc(x.name)}" data-cb="${cb(() => { u.ent = x.name; u.allf = false; render(); })}">${ico('database')}<span>${esc(x.name)}</span>${x.enabled ? '<em>Enabled</em>' : ''}</a>`).join('')}</div>
      <div class="ba-edet"><div class="ba-ebtns"><ui5-button icon="table-view" id="baBrowseReal" data-cb="${cb(() => browse(p, r, e, true))}">Browse Real Data</ui5-button><ui5-button icon="cloud" data-cb="${cb(() => browse(p, r, e, false))}">Browse Sample Data</ui5-button><ui5-button design="Emphasized" icon="ai" id="baGenPages" ${e.enabled ? '' : 'disabled'} data-cb="${cb(() => BA.genPagesDlg(p, `${r.name}_${e.name}`))}">Generate Pages</ui5-button><span class="grow"></span>
        <ui5-button id="baEnableEnt" design="${e.enabled ? 'Default' : 'Emphasized'}" data-cb="${cb(() => { BA.M(p, () => { e.enabled = !e.enabled; u.ent = e.name; }); toast(e.enabled ? `${e.name} enabled: it is now a data resource (${r.name}_${e.name})` : `${e.name} disabled`); })}">${e.enabled ? 'Disable Data Entity' : 'Enable Data Entity'}</ui5-button></div>
        ${e.enabled ? '' : '<div class="ba-note">Enable the data entity to use it in data variables and data flow functions.</div>'}
        ${shown.map(f => `<div class="ba-fld"><b>${esc(f.name)}</b><span>${esc(f.type)} ${f.type === 'Number' ? '¹²₃' : f.type === 'True/false' ? '⊶' : 'ᴬʙᴄ'}</span></div>`).join('')}
        ${more > 0 ? `<a class="ba-more" data-cb="${cb(() => { u.allf = !u.allf; render(); })}">${u.allf ? 'SHOW FEWER FIELDS ▴' : `SHOW ${more} MORE FIELDS ▾`}</a>` : ''}
        ${e.exp.length ? `<h4>Expand</h4>${e.exp.map(x => `<label class="ba-swl"><span class="ba-sw"><input type="checkbox" ${e.expand[x] ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { e.expand[x] = el.checked; }, false))}"><i></i></span>${esc(x)}</label>`).join('')}` : ''}
        <h4>Capabilities</h4><div class="ba-caps"><div><b>List records</b><span>Conditions · Pagination · Ordering · Select</span></div><div><b>Get record</b><span>by ${esc((e.fields.find(f => f.key) || {}).name || 'key')}</span></div><div><b>Create record</b></div><div><b>Update record</b></div><div><b>Delete record</b></div></div></div></div>`;
  }
  function browse(p, r, e, real) {
    const name = `${r.name}_${e.name}`; const recs = real ? (r.dest === 'northwind' ? nwRecords(e.name) : BA.records(p, name)) : sample(e.fields);
    const cols = e.fields.slice(0, 7);
    const { d, close } = dialogShell(`${real ? 'Browse real data' : 'Browse sample data'}: ${e.name}`, 'xl');
    d.innerHTML = `<div class="ba-dlg">${real ? '' : '<p class="small muted">Sample data is generated from the schema and can be used while the real system is not reachable.</p>'}<table class="ba-tbl"><tr>${cols.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr>${recs.map(x => `<tr>${cols.map(c => `<td>${esc(String(x[c.name] ?? ''))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">No records</td></tr>`}</table></div><ui5-button slot="footer" design="Emphasized" data-cb="${cb(close)}">Close</ui5-button>`;
  }
  function configTab(p, r) {
    const u = U(p); const c = r.cfg = r.cfg || { csrf: false, params: [], headers: [] }; const ed = u.hdr;
    const right = ed ? `<div class="ba-hform"><div class="ba-hrow"><div><label>Key</label><input class="ba-pin" id="baHKey" value="${esc(ed.key)}"></div><span class="grow"></span><ui5-button design="Emphasized" id="baHSave" data-cb="${cb(() => { const k = $('#baHKey').value.trim(); if (!k) { toast('Enter a key'); return; } const o = { key: k, type: $('#baHType').value, def: $('#baHDef').value, req: $('#baHReq').checked, desc: $('#baHDesc').value }; BA.M(p, () => { const l = c[ed.kind]; if (ed.i !== undefined) l[ed.i] = o; else l.push(o); u.hdr = null; }); })}">${ed.i !== undefined ? 'Save' : ed.kind === 'headers' ? 'Create header' : 'Create parameter'}</ui5-button><a data-cb="${cb(() => { u.hdr = null; render(); })}">Cancel</a></div>
      <div class="ba-hrow"><div><label>Type</label><select class="ba-psel" id="baHType">${['Text', 'Number', 'True/false'].map(x => `<option ${ed.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Default value</label><input class="ba-pin" id="baHDef" value="${esc(ed.def || '')}"></div></div>
      <div><label>Required</label><label class="ba-sw"><input type="checkbox" id="baHReq" ${ed.req ? 'checked' : ''}><i></i></label></div><div><label>Description</label><textarea class="ba-code" id="baHDesc" rows="4">${esc(ed.desc || '')}</textarea></div></div>`
      : `<div class="ba-note">Select <b>New header</b> or <b>New parameter</b> to add one. Headers and query parameters are sent with every request to this resource.</div>`;
    const lst = kind => (c[kind] || []).map((h, i) => `<a class="ba-cfgi" data-cb="${cb(() => { u.hdr = Object.assign({ kind, i }, h); render(); })}">${esc(h.key)}<span class="muted">${esc(h.type)}${h.req ? ' · required' : ''}</span></a>`).join('');
    return `<div class="ba-cfg"><div class="ba-cfgl"><h4>${ico('home')} General settings</h4>${r.dest ? `<div class="ba-cfgi">Destination<span class="muted">${esc(r.dest)}</span></div>` : ''}<label class="ba-cfgi">CSRF Token<span class="ba-sw"><input type="checkbox" ${c.csrf ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { c.csrf = el.checked; }, false))}"><i></i></span></label>
      <h4>${ico('chain-link')} Additional query parameters</h4>${lst('params')}<a class="ba-cfgi ba-new" id="baNewParam" data-cb="${cb(() => { u.hdr = { kind: 'params', key: 'param1', type: 'Text' }; render(); })}">New parameter ${ico('add')}</a>
      <h4>${ico('shield')} Additional headers</h4>${lst('headers')}<a class="ba-cfgi ba-new" id="baNewHeader" data-cb="${cb(() => { u.hdr = { kind: 'headers', key: 'header1', type: 'Text' }; render(); })}">New header ${ico('add')}</a></div><div class="ba-cfgr">${right}</div></div>`;
  }
  function schemaTab(p, r) {
    const u = U(p); const f = (r.fields || []).find(x => x.name === u.fsel);
    return `<div class="ba-schema"><div class="ba-sl"><div class="ba-card"><div class="ba-pl">Resource ID</div><input class="ba-pin" value="${esc(r.id)}" disabled></div><div class="ba-card"><div class="ba-pl">Short description</div><input class="ba-pin" value="${esc(r.desc || '')}" data-chg="${cb(el => BA.M(p, () => { r.desc = el.value; }, false))}"></div>
      <div class="ba-card"><div class="ba-pl">Resource Schema</div><a class="ba-addnew" id="baAddField" data-cb="${cb(() => BA.M(p, () => { let i = 1; while (r.fields.some(x => x.name === 'field' + i)) i++; r.fields.push({ name: 'field' + i, type: 'Text' }); u.fsel = 'field' + i; }))}">${ico('add')} ADD NEW</a>
      ${r.fields.map(x => `<a class="ba-fld ${x === f ? 'on' : ''}" data-cb="${cb(() => { u.fsel = x.name; render(); })}">${x.key ? ico('locked') : ''}<b>${esc(x.name)}</b><span>${esc(x.type)}</span></a>`).join('')}</div></div>
      <div class="ba-props ba-sr"><div class="ba-ph"><b>Properties</b></div>${f ? `<div class="ba-pscroll"><div class="ba-card"><div class="ba-pl">Field name</div><input class="ba-pin" id="baFieldName" value="${esc(f.name)}" ${f.key ? 'disabled' : ''} data-chg="${cb(el => BA.M(p, () => { f.name = el.value.trim() || f.name; u.fsel = f.name; }))}"></div><div class="ba-card"><div class="ba-pl">Field type</div><select class="ba-psel" data-chg="${cb(el => BA.M(p, () => { f.type = el.value; }))}">${['Text', 'Number', 'True/false', 'Object', 'List', 'Date'].map(x => `<option ${f.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="ba-card"><label class="ba-chk"><input type="checkbox" ${f.req ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { f.req = el.checked; }, false))}"><span>Required field</span></label></div><div class="ba-card"><div class="ba-pl">Field key</div><input class="ba-pin" value="${esc(f.fkey || f.name)}" data-chg="${cb(el => BA.M(p, () => { f.fkey = el.value; }, false))}"><div class="small muted">The key in the API response, if it differs from the field name.</div></div>${f.key ? '' : `<div class="ba-card ba-tools"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => BA.M(p, () => { r.fields.splice(r.fields.indexOf(f), 1); u.fsel = null; }))}"></ui5-button></div>`}</div>` : '<div class="ba-card small muted">Select a field.</div>'}<div class="ba-card"><ui5-button design="Emphasized" data-cb="${cb(() => { saveApp2(p); })}">SAVE DATA RESOURCE</ui5-button></div></div></div>`;
  }
  const saveApp2 = p => { BA.dirty[p.id] = true; save(); toast('Data resource saved'); render(); };

  /* ---------- Generate pages (from a data entity, or "using AI") ---------- */
  BA.genPagesDlg = (p, res) => {
    const names = BA.resNames(p);
    if (!names.length) { form({ title: 'Generate pages', size: 'sm', html: '<p>Generating pages needs an enabled data entity. Add an integration (for example the Northwind OData service) and enable an entity first.</p>', submit: 'Go to Integrations', onSubmit: () => { go(H(p, 'data')); } }); return; }
    form({ title: res ? 'Generate Pages' : 'Generate pages using AI', size: 'wide', fields: [
      { name: 'prompt', label: 'Describe the pages (optional)', type: 'textarea', rows: 2, show: () => !res, placeholder: 'For example: a product catalog where sales people can look up and add products' },
      { name: 'res', label: 'Data entity', type: 'select', req: true, value: res || names[0], options: names, placeholder: false },
      { name: 'kinds', label: 'Pages', type: 'checks', value: ['list', 'details', 'create'], options: [{ v: 'list', l: 'List page' }, { v: 'details', l: 'Details page' }, { v: 'create', l: 'Create page' }] }], submit: 'Generate', onSubmit: v => {
      if (!v.kinds.length) return 'Choose at least one page';
      BA.M(p, () => genPages(p, v.res, v.kinds), false); toast(`Generated ${v.kinds.length} page${v.kinds.length > 1 ? 's' : ''} for ${v.res}`); U(p).page = p.app.pages[p.app.pages.length - v.kinds.length].id; U(p).sel = null; go(H(p));
    } });
  };
  function genPages(p, res, kinds) {
    const info = BA.resInfo(p, res); const ent = res.replace(/^.*_/, ''); const key = BA.keyOf(p, res);
    const tf = info.fields.filter(f => !f.key && f.type === 'Text'); const t1 = (tf[0] || info.fields[0]).name; const t2 = (tf[1] || info.fields[1] || info.fields[0]).name;
    const sing = ent.replace(/ies$/, 'y').replace(/s$/, '');
    let det = null;
    if (kinds.includes('details')) {
      const pg = BA.newPage(p, `${sing} details`); pg.params.push({ name: 'id', req: true, desc: `${key} of the ${sing}`, init: String((BA.records(p, res)[0] || {})[key] ?? '') });
      pg.dvars.push({ name: sing, res, kind: 'Single data record', id: { t: 'param', v: 'id' } }); pg.logic['dv:' + sing] = dvLogic(p, res, sing, 'Single data record');
      const box = BA.mk('Container', 'Container 1'); box.kids.push(BA.mk('Title', 'Title 1', { Content: { t: 'formula', v: `data.${sing}.${t1}` } }));
      info.fields.slice(0, 8).forEach((f, i) => box.kids.push(BA.mk('Text', `Text ${i + 1}`, { Content: { t: 'formula', v: `"${f.name}: " + data.${sing}.${f.name}` } })));
      const back = BA.mk('Button', 'Button 1', { Label: 'Back' }); back.style.cls = 'Secondary button'; box.kids.push(back); pg.comps = [box];
      pg.logic[back.id] = { nodes: [{ id: 'n0', fn: 'Component tap', x: 40, y: 50, p: {} }, { id: 'n1', fn: 'Navigate back', x: 320, y: 50, p: {} }], links: [{ f: 'n0', o: 0, t: 'n1' }] };
      det = pg;
    }
    let crt = null;
    if (kinds.includes('create')) {
      const pg = BA.newPage(p, `New ${sing}`); const dv = 'New' + sing;
      pg.dvars.push({ name: dv, res, kind: 'New data record', id: '' }); pg.logic['dv:' + dv] = dvLogic(p, res, dv, 'New data record');
      const box = BA.mk('Container', 'Container 1'); box.kids.push(BA.mk('Title', 'Title 1', { Content: `New ${sing}` }));
      info.fields.filter(f => !f.key).slice(0, 5).forEach((f, i) => box.kids.push(BA.mk('Input field', `Input field ${i + 1}`, { Label: f.name, Placeholder: f.type, Value: { t: 'formula', v: `data.${dv}.${f.name}` } })));
      const b = BA.mk('Button', 'Button 1', { Label: 'Create' }); box.kids.push(b); pg.comps = [box];
      pg.logic[b.id] = { nodes: [{ id: 'n0', fn: 'Component tap', x: 40, y: 50, p: {} }, { id: 'n1', fn: 'Create record', x: 320, y: 50, p: { res, record: { t: 'formula', v: `data.${dv}` } } }, { id: 'n2', fn: 'Toast', x: 600, y: 20, p: { msg: `${sing} created` } }, { id: 'n3', fn: 'Navigate back', x: 880, y: 20, p: {} }, { id: 'n4', fn: 'Alert', x: 600, y: 110, p: { title: 'Could not create the record', text: { t: 'formula', v: 'outputs["n1"].error.message' } } }],
        links: [{ f: 'n0', o: 0, t: 'n1' }, { f: 'n1', o: 0, t: 'n2' }, { f: 'n2', o: 0, t: 'n3' }, { f: 'n1', o: 1, t: 'n4' }] };
      crt = pg;
    }
    if (kinds.includes('list')) {
      const pg = BA.newPage(p, `${ent} list`); pg.dvars.push({ name: ent, res, kind: 'Collection of data records', id: '' }); pg.logic['dv:' + ent] = dvLogic(p, res, ent, 'Collection of data records');
      const box = BA.mk('Container', 'Container 1'); box.kids.push(BA.mk('Title', 'Title 1', { Content: ent }));
      const li = BA.mk('List item', 'List item 1', { Title: { t: 'repeat', v: t1 }, Desc: { t: 'repeat', v: t2 }, Icon: 'product' }); li.repeat = { t: 'dataVar', v: ent }; box.kids.push(li);
      if (det) li.layout = {}, pg.logic[li.id] = { nodes: [{ id: 'n0', fn: 'Component tap', x: 40, y: 50, p: {} }, { id: 'n1', fn: 'Open page', x: 320, y: 50, p: { page: det.id, params: { id: { t: 'repeat', v: key } } } }], links: [{ f: 'n0', o: 0, t: 'n1' }] };
      if (crt) { const b = BA.mk('Button', 'Button 1', { Label: `Add ${sing}` }); box.kids.push(b); pg.logic[b.id] = { nodes: [{ id: 'n0', fn: 'Component tap', x: 40, y: 50, p: {} }, { id: 'n1', fn: 'Open page', x: 320, y: 50, p: { page: crt.id } }], links: [{ f: 'n0', o: 0, t: 'n1' }] }; }
      pg.comps = [box];
      // the list page goes first among the generated pages
      p.app.pages.splice(p.app.pages.indexOf(pg), 1); p.app.pages.splice(p.app.pages.length - (det ? 1 : 0) - (crt ? 1 : 0), 0, pg);
    }
  }

  /* ---------- App Settings: Navigation ---------- */
  BA.navSection = p => {
    const u = U(p); const nav = p.app.nav; const t = u.navT || 'builtin';
    nav.custom = nav.custom || [];
    const list = t === 'builtin' ? nav.items : (nav.custom[u.navL || 0] || { items: [] }).items;
    const sel = list[u.navSel];
    const table = `<div class="ba-navtbl"><div class="ba-nth"><span>Icon</span><span>Tab name</span><span>Page</span></div>${list.map((it, i) => `<div class="ba-ntr ${i === u.navSel ? 'on' : ''}" data-cb="${cb(() => { u.navSel = i; render(); })}"><span><ui5-icon name="${esc(it.icon)}"></ui5-icon></span><span>${esc(it.tab)}</span><span>${esc((BA.page(p, it.page) || {}).name || '')}</span></div>`).join('') || '<div class="ba-ntr muted"><span></span><span>No items. A single page app does not need navigation tabs.</span></div>'}
      <div class="ba-ntadd"><a id="baNavAdd" data-cb="${cb(() => BA.M(p, () => { const pg = p.app.pages.find(x => !list.some(it => it.page === x.id)) || p.app.pages[0]; list.push({ icon: 'home', tab: pg.name, page: pg.id }); u.navSel = list.length - 1; }))}">${ico('add')} Add item</a></div></div>`;
    const props = sel ? `<div class="ba-navprops"><div class="ba-pl c">Properties</div><div class="ba-pl">Icon</div><div class="ba-icsel" data-cb="${cb(() => BA.iconDlg(v => BA.M(p, () => { sel.icon = v; })))}"><ui5-icon name="${esc(sel.icon)}"></ui5-icon><span>${esc(sel.icon)}</span><ui5-icon name="slim-arrow-down"></ui5-icon></div>
      <div class="ba-pl">Tab name</div><input class="ba-pin" id="baNavTab" value="${esc(sel.tab)}" data-chg="${cb(el => BA.M(p, () => { sel.tab = el.value; }))}"><div class="ba-pl">Page</div><select class="ba-psel" data-chg="${cb(el => BA.M(p, () => { sel.page = el.value; }))}">${p.app.pages.map(x => `<option value="${x.id}" ${sel.page === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <ui5-button design="Negative" id="baNavRemove" data-cb="${cb(() => BA.M(p, () => { list.splice(u.navSel, 1); u.navSel = null; }))}">REMOVE ITEM</ui5-button></div>` : '<div class="ba-navprops"><div class="ba-pl c">Properties</div><p class="small muted">Select an item.</p></div>';
    const custom = t === 'custom' ? `<div class="ba-navlists">${nav.custom.map((l, i) => `<a class="${(u.navL || 0) === i ? 'on' : ''}" data-cb="${cb(() => { u.navL = i; u.navSel = null; render(); })}">${esc(l.name)}</a>`).join('')}<a id="baNavNewList" data-cb="${cb(() => form({ title: 'Create new list', size: 'sm', fields: [{ name: 'n', label: 'List name', req: true, value: 'My Custom Navigation' }], onSubmit: v => BA.M(p, () => { nav.custom.push({ name: v.n, items: [] }); u.navL = nav.custom.length - 1; }) }))}">${ico('add')} Create new list</a></div>` : '';
    return `<div class="ba-set"><h1>Navigation</h1><div class="ba-rtabs big"><a class="${t === 'builtin' ? 'on' : ''}" data-cb="${cb(() => { u.navT = 'builtin'; u.navSel = null; render(); })}">Built-in navigation</a><a class="${t === 'custom' ? 'on' : ''}" id="baNavCustom" data-cb="${cb(() => { u.navT = 'custom'; u.navSel = null; render(); })}">Custom navigation</a></div>
      <div class="ba-navwrap"><div class="ba-navl">${t === 'builtin' ? `<div class="ba-navopts"><label class="ba-swl"><span class="ba-sw"><input type="checkbox" ${nav.show !== false ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { nav.show = el.checked; }))}"><i></i></span>Show navigation header</label><label class="ba-swl"><span class="ba-sw"><input type="checkbox" id="baNavTabs" ${nav.mode === 'builtin' ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { nav.mode = el.checked ? 'builtin' : 'none'; }))}"><i></i></span>Use tab bar navigation (needs two or more items)</label></div>` : ''}
      ${t === 'custom' ? custom + (nav.custom.length ? `<div class="small muted" style="margin:.5rem 0">${esc(nav.custom[u.navL || 0].name)}</div>` + table : '<p class="small muted">Custom navigation lists are used by your own navigation components (for example a side menu); create one to start.</p>') : `<div class="small muted" style="margin:.5rem 0">Tab bar items</div>${table}`}</div>${(t === 'builtin' || nav.custom.length) ? props : ''}</div>
      ${learn('Built-in navigation gives the app a native tab bar: each item opens a page. The navigation header shows the page name and a back arrow after Open page. Custom navigation lists hold the same kind of items for navigation components you design yourself.', 'help')}</div>`;
  };
  /* ---------- Authentication ---------- */
  BA.authSection = p => {
    const a = p.app; const O = [['none', 'No authentication', 'Anyone who has the link can use the app. Data from BTP destinations is not available.'], ['btp', 'SAP BTP authentication', 'Users sign in with the subaccount’s identity provider. Required for BTP destinations; mobile apps also need SAP Mobile Services. An initial login page is added automatically.'], ['direct', 'Direct third-party authentication', 'Legacy: the app talks to a third-party login (for example an OAuth provider) with its own flow functions.']];
    return `<div class="ba-set"><h1>Authentication</h1><div class="ba-auth">${O.map(([k, l, d]) => `<label class="ba-authc ${a.auth === k ? 'on' : ''}" id="baAuth-${k}"><input type="radio" name="baauth" ${a.auth === k ? 'checked' : ''} data-chg="${cb(() => { if (k === 'btp' && a.auth !== 'btp') confirmDlg('Enable SAP BTP authentication', 'SAP BTP authentication will be enabled. An initial view with the login logic is added to the app; users must sign in.', () => BA.M(p, () => { a.auth = k; }), 'Enable'); else if (a.auth === 'btp' && k !== 'btp') confirmDlg('Disable SAP BTP authentication', 'To remove SAP BTP authentication completely, also delete the authentication page and the "Authenticate with SAP BTP" and "Dismiss initial view" flow functions. BTP destinations will stop working.', () => BA.M(p, () => { a.auth = k; }), 'Disable', true); else BA.M(p, () => { a.auth = k; }); })}"><div><b>${l}</b>${k === 'btp' ? ' <ui5-tag design="Positive">Default</ui5-tag>' : ''}<p>${d}</p></div></label>`).join('')}</div>
      ${a.auth === 'btp' ? `<div class="ba-note">${ico('status-positive')} SAP BTP authentication is enabled. Users of the deployed web app sign in with ${esc((window.Cockpit && Cockpit.SA('sa-build') && Cockpit.SA('sa-build').idp) || 'the default identity provider')}.</div>` : ''}${learn('New apps have SAP BTP authentication on. It is what lets the app call BTP destinations with the signed-in user, without keys in the app.', 'help')}</div>`;
  };
  /* ---------- Theme ---------- */
  BA.THEME_DEF = { primaryColor: '#0070f2', secondaryColor: '#475e75', accentColor: '#7858ff', positiveColor: '#256f3a', negativeColor: '#aa0808', criticalColor: '#e76500', backgroundColor: '#f5f6f7', navBarColor: '#ffffff', textColor: '#1d2d3e', fontFamily: '72', fontSize: '14', borderRadius: '8', paddingPageHor: '16', paddingPageVer: '16' };
  const PAL = [['Primary', 'primaryColor'], ['Button lite', '#e5f0fa'], ['Information', '#e1f4ff'], ['Button accept', '#f5fae5'], ['Button reject', '#ffeaf4'], ['Button success', '#30914c'], ['Button critical', '#e76500'], ['Button negative', '#d20a0a'], ['Button emphasized', '#0070f2'], ['App background', 'backgroundColor']];
  const ROWS = ['Icon', 'Text', 'Title', 'Slider', 'Field text', 'Text white', 'Button text', 'List border', 'Content busy', 'Field border', 'Field shadow'];
  const lum = h => { const c = String(h).replace('#', ''); if (c.length < 6) return 1; const [r, g, b] = [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  BA.themeSection = p => {
    const u = U(p); const th = p.app.theme; const t = u.themeT || 'COLORS'; th.palettes = th.palettes || {};
    let body = '';
    if (t === 'COLORS') {
      const col = ([n, d]) => th.palettes[n] || (d.startsWith('#') ? d : th.vars[d]);
      body = `<div class="ba-thpal"><div class="ba-thl"><div class="small">How to add colors</div><b>CONTENT PALETTES</b><div class="small muted" style="margin-top:.5rem">SAP Morning Horizon palettes</div>${ROWS.map(r => `<div class="ba-thr"><i style="background:${['Icon', 'Text', 'Title', 'Field text'].includes(r) ? '#1d2d3e' : r === 'Content busy' ? '#0070f2' : '#d9d9d9'}"></i>${r}</div>`).join('')}</div>
        <div class="ba-thcols">${PAL.map(pc => { const bg = col(pc); const dark = lum(bg) < 0.5; return `<div class="ba-thc" style="background:${esc(bg)}"><label style="color:${dark ? '#fff' : '#1d2d3e'}" title="Change the palette background">${esc(pc[0])}<input type="color" value="${esc(bg)}" data-pal="${esc(pc[0])}" data-chg="${cb(el => BA.M(p, () => { if (!pc[1].startsWith('#')) th.vars[pc[1]] = el.value; else th.palettes[pc[0]] = el.value; }))}"></label>${ROWS.map(r => `<i style="background:${r === 'Text white' || r === 'Button text' ? (dark ? '#fff' : '#0070f2') : r === 'Content busy' ? (dark ? '#fff' : '#0070f2') : /border|shadow|Slider/.test(r) ? (dark ? 'rgba(255,255,255,.5)' : '#8396a8') : (dark ? '#fff' : '#1d2d3e')}"></i>`).join('')}</div>`; }).join('')}</div></div>`;
    } else if (t === 'THEME VARIABLES') {
      body = `<div class="ba-panel"><table class="ba-tbl"><tr><th>Variable</th><th>Value</th><th>Preview</th></tr>${Object.entries(th.vars).map(([k, v]) => `<tr><td class="mono">$${esc(k)}</td><td>${/Color$/.test(k) ? `<input type="color" value="${esc(v)}" data-tv="${esc(k)}" data-chg="${cb(el => BA.M(p, () => { th.vars[k] = el.value; }))}"> <span class="mono small">${esc(v)}</span>` : `<input class="ba-pin" value="${esc(v)}" data-tv="${esc(k)}" data-chg="${cb(el => BA.M(p, () => { th.vars[k] = el.value; }))}">`}</td><td>${/Color$/.test(k) ? `<i class="ba-sw2" style="background:${esc(v)}"></i>` : ''}</td></tr>`).join('')}</table>
        <ui5-button icon="add" id="baAddTv" data-cb="${cb(() => form({ title: 'Add theme variable', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true, value: 'myColor' }, { name: 'v', label: 'Value', req: true, value: '#0070f2' }], onSubmit: v => { if (th.vars[v.n] !== undefined) return 'This variable exists'; BA.M(p, () => { th.vars[v.n] = v.v; }); } }))}">ADD THEME VARIABLE</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Reset theme', 'Reset all theme variables to the defaults?', () => BA.M(p, () => { th.vars = Object.assign({}, BA.THEME_DEF); th.palettes = {}; })))}">Reset to defaults</ui5-button></div>`;
    } else if (t === 'LEGACY THEME VARIABLES') {
      body = `<div class="ba-panel"><p class="small muted">Older components use these variables. New apps use the theme variables and palettes.</p><table class="ba-tbl"><tr><th>Legacy variable</th><th>Resolves to</th></tr>${[['$primaryButtonBackgroundColor', 'primaryColor'], ['$secondaryButtonBackgroundColor', 'secondaryColor'], ['$pageBackgroundColor', 'backgroundColor'], ['$navigationBarBackgroundColor', 'navBarColor'], ['$defaultTextColor', 'textColor']].map(([l, k]) => `<tr><td class="mono">${l}</td><td class="mono">$${k} · ${esc(th.vars[k])}</td></tr>`).join('')}</table></div>`;
    } else {
      const F = [['72', [['Light (300)', 'Normal', 300], ['Normal (400)', 'Normal', 400], ['Normal (400)', 'Italic', 400], ['Bold (700)', 'Normal', 700], ['Bold (700)', 'Italic', 700], ['Black (900)', 'Normal', 900]]], ['Archivo Narrow', [['Normal (400)', 'Normal', 400], ['Bold (700)', 'Normal', 700]]], ['Roboto', [['Normal (400)', 'Normal', 400], ['Bold (700)', 'Normal', 700]]]];
      th.fonts = th.fonts || []; th.fontOn = th.fontOn || {};
      body = `<div class="ba-panel"><div class="ba-fbtns"><ui5-button id="baFontFile" data-cb="${cb(() => form({ title: 'Add font file', size: 'sm', fields: [{ name: 'f', label: 'Font file (.ttf, .otf, .woff)', type: 'file' }, { name: 'n', label: 'Font family name', req: true }], onSubmit: v => BA.M(p, () => th.fonts.push({ name: v.n, src: 'file' })) }))}">ADD FONT FILE</ui5-button><ui5-button data-cb="${cb(() => form({ title: 'Add font from URL', size: 'sm', fields: [{ name: 'u', label: 'Font URL', req: true, value: 'https://fonts.googleapis.com/css2?family=Inter' }, { name: 'n', label: 'Font family name', req: true, value: 'Inter' }], onSubmit: v => BA.M(p, () => th.fonts.push({ name: v.n, src: v.u })) }))}">ADD FONT FROM URL</ui5-button></div>
        ${th.fonts.length ? `<table class="ba-tbl">${th.fonts.map(f => `<tr><td><b>${esc(f.name)}</b></td><td class="small muted">${esc(f.src)}</td><td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => BA.M(p, () => th.fonts.splice(th.fonts.indexOf(f), 1)))}"></ui5-button></td></tr>`).join('')}</table>` : '<p>You have not added custom fonts yet</p>'}
        <p>Default fonts</p>${F.map(([fam, rows]) => `<div class="ba-font"><div class="ba-fname">${fam}</div>${rows.map(([w, s, n]) => { const k = `${fam}|${w}|${s}`; return `<div class="ba-frow"><span>${w}</span><span>${s}</span><span style="font-family:'${fam}',sans-serif;font-weight:${n};font-style:${s === 'Italic' ? 'italic' : 'normal'}">The quick brown fox jumps over the lazy dog</span><input type="checkbox" ${th.fontOn[k] ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { th.fontOn[k] = el.checked; }, false))}"></div>`; }).join('')}</div>`).join('')}</div>`;
    }
    return `<div class="ba-set ba-theme"><h1>Theme</h1><div class="ba-thwrap"><div class="ba-thnav">${['COLORS', 'THEME VARIABLES', 'LEGACY THEME VARIABLES', 'FONTS'].map(x => `<a class="${t === x ? 'on' : ''}" id="baTh-${slug(x)}" data-cb="${cb(() => { u.themeT = x; render(); })}">${x}</a>`).join('')}</div><div class="ba-thbody">${body}</div></div></div>`;
  };

  /* ---------- Preview dialog ---------- */
  BA.previewDlg = p => {
    const { d, close } = dialogShell('Preview', 'wide');
    d.innerHTML = `<div class="ba-dlg ba-pv"><div><h3>${ico('internet-browser')} Open web preview</h3><p>Runs the app in this browser. Logic, variables and data work with sample records.</p><ui5-button design="Emphasized" id="baOpenWeb" data-cb="${cb(() => { close(); go(H(p, 'preview')); })}">Open web preview</ui5-button></div>
      <div><h3>${ico('iphone')} Open preview app</h3><p>Install the <b>SAP Build Apps preview</b> app from the App Store or Google Play, open it, and scan this code to load your app on the phone.</p><div class="ba-qr">${Array.from({ length: 81 }, (x, i) => `<i style="background:${(i * 7 + (i % 9) * 3) % 5 < 2 || [0, 1, 2, 9, 11, 18, 19, 20, 6, 7, 8, 15, 17, 24, 25, 26, 54, 55, 56, 63, 65, 72, 73, 74].includes(i) ? '#1d2d3e' : '#fff'}"></i>`).join('')}</div><p class="small muted">In MyBTP the code is a picture only.</p></div></div><ui5-button slot="footer" data-cb="${cb(close)}">Close</ui5-button>`;
  };
  /* ---------- Publish: release versions and the Build Service ---------- */
  BA.releaseDlg = p => {
    const rel = p.app.releases; const last = rel[0] ? rel[0].v : '0.0.0'; const [ma, mi] = last.split('.').map(Number);
    form({ title: 'Create a Release Version', size: 'sm', fields: [{ name: 'v', label: 'Version', req: true, value: rel.length ? `${ma}.${mi + 1}.0` : '1.0.0', hint: 'Use semantic versioning: major.minor.patch' }, { name: 'd', label: 'Description', type: 'textarea', req: true, value: rel.length ? '' : 'First release' }], submit: 'Create', onSubmit: v => {
      if (!/^\d+\.\d+\.\d+$/.test(v.v)) return 'Version must look like 1.0.0'; if (rel.some(r => r.v === v.v)) return 'This version exists';
      BA.M(p, () => { rel.unshift({ v: v.v, d: v.d, t: Date.now(), by: S.me.email, json: JSON.stringify(Object.assign({}, p.app, { history: [], releases: [], builds: [] })) }); }); toast(`Release version ${v.v} created`);
    } });
  };
  BA.buildSection = p => {
    const a = p.app; const u = U(p);
    const plat = [['web', 'Web App', 'internet-browser', 'Builds an MPK file you can deploy to SAP BTP (Cloud Foundry) or download.'], ['android', 'Android', 'iphone', 'Builds an AAB for Google Play or an APK for direct install. Needs a signing key.'], ['ios', 'iOS', 'iphone', 'Builds an IPA for the App Store or TestFlight. Needs an Apple certificate and provisioning profile.']];
    const st = b => b.status === 'Successful' ? 'Positive' : b.status === 'Failed' ? 'Negative' : 'Information';
    return `<div class="ba-set"><div class="ba-crumb"><a href="${H(p)}">${ico('slim-arrow-left')}App Editor</a> / Build Service</div><h1>Build and Deploy</h1>
      ${a.releases.length ? '' : `<div class="ba-note">Builds are made from a release version. ${`<ui5-button design="Emphasized" id="baNewRel" data-cb="${cb(() => BA.releaseDlg(p))}">Create a Release Version</ui5-button>`}</div>`}
      <div class="ba-plats">${plat.map(([k, l, i, d]) => `<div class="ba-plat">${ico(i)}<b>${l}</b><p class="small">${d}</p><ui5-button design="Emphasized" id="baBuild-${k}" ${a.releases.length ? '' : 'disabled'} data-cb="${cb(() => buildDlg(p, k, l))}">Build</ui5-button></div>`).join('')}</div>
      <h3>Build history</h3><table class="ba-tbl" id="baBuilds"><tr><th>Version</th><th>Platform</th><th>Type</th><th>Status</th><th>Created</th><th></th></tr>${a.builds.map(b => `<tr><td>${esc(b.v)}</td><td>${esc(b.plat)}</td><td>${esc(b.type)}</td><td><ui5-tag design="${st(b)}">${esc(b.status)}</ui5-tag>${b.url ? `<div class="small"><a href="${H(p, 'preview')}">${esc(b.url)}</a></div>` : ''}</td><td>${new Date(b.t).toLocaleString()}</td><td>${b.status === 'Successful' ? `<ui5-button design="Transparent" icon="download" data-cb="${cb(() => toast(`${b.file} would download here (not in MyBTP)`))}">Download</ui5-button>${b.plat === 'Web App' && !b.url ? `<ui5-button design="Emphasized" class="baDeploy" data-cb="${cb(() => deployDlg(p, b))}">Deploy to SAP BTP</ui5-button>` : ''}` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No builds yet</td></tr>'}</table>
      <h3>Release versions</h3><table class="ba-tbl"><tr><th>Version</th><th>Description</th><th>Created</th><th>By</th></tr>${a.releases.map(r => `<tr><td>${esc(r.v)}</td><td>${esc(r.d)}</td><td>${new Date(r.t).toLocaleString()}</td><td>${esc(r.by)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No release versions</td></tr>'}</table>
      ${learn('Publishing has two steps: <b>Create a Release Version</b> freezes the app with a version number, then the <b>Build Service</b> packages a version for the web (MPK, deployed to Cloud Foundry in your subaccount) or for app stores (Android AAB/APK, iOS IPA).', 'help')}</div>`;
  };
  function buildDlg(p, k, l) {
    const a = p.app;
    form({ title: `Build: ${l}`, size: 'sm', fields: [{ name: 'v', label: 'Release version', type: 'select', req: true, value: a.releases[0].v, options: a.releases.map(r => r.v), placeholder: false },
      { name: 'type', label: 'Build type', type: 'select', placeholder: false, value: k === 'web' ? 'MPK' : k === 'android' ? 'AAB' : 'IPA', options: k === 'web' ? ['MPK'] : k === 'android' ? ['AAB', 'APK'] : ['IPA'] },
      { name: 'app', label: 'App display name', value: p.name, show: () => k !== 'web' }, { name: 'bid', label: k === 'ios' ? 'Bundle ID' : 'Package name', value: 'com.example.' + slug(p.name).replace(/-/g, ''), show: () => k !== 'web' },
      { name: 'key', label: k === 'ios' ? 'Certificate and provisioning profile' : 'Signing key (keystore)', type: 'select', value: 'Generate a new key', options: ['Generate a new key', 'Upload my own'], show: () => k !== 'web', placeholder: false }], submit: 'Build', onSubmit: v => {
      const b = { id: uid('b'), v: v.v, plat: l, type: v.type, status: 'Queued', t: Date.now(), file: `${slug(p.name)}-${v.v}.${v.type.toLowerCase()}` };
      BA.M(p, () => { a.builds.unshift(b); });
      later(1500, () => { b.status = 'Building'; }); later(4500, () => { b.status = 'Successful'; });
      toast('Build queued. It takes a few seconds here (minutes in the real service).');
    } });
  }
  function deployDlg(p, b) {
    const subs = ((S.ga && S.ga.subaccounts) || []).filter(s => s.cf);
    form({ title: 'Deploy to SAP BTP', size: 'sm', fields: [{ name: 'sa', label: 'Subaccount and Cloud Foundry space', type: 'select', req: true, placeholder: false, value: 'Current subaccount (this SAP Build tenant)', options: ['Current subaccount (this SAP Build tenant)', ...subs.map(s => `${s.name} / ${(s.cf.spaces || [])[0] && (s.cf.spaces[0].name || s.cf.spaces[0]) || 'dev'}`)] }], submit: 'Deploy', onSubmit: () => {
      BA.M(p, () => { b.status = 'Deploying'; }); later(2500, () => { b.status = 'Successful'; b.url = `https://${slug(p.name)}.cfapps.eu10.hana.ondemand.com`; });
    } });
  }
})();
