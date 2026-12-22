/* SAP Integration Suite, API Management runtime and tools: calls to deployed API proxies run their flows and policies
   (IS.apiCall), the API Test Console (Test › APIs) and the API Debug Viewer.
   Back ends: the Northwind OData V2 demo service, ES5 GWSAMPLE_BASIC, the SAP Business Accelerator Hub sandbox, the
   on-premise SAP S/4HANA provider through the Cloud Connector, Cloud Integration endpoints, other API proxies, and an
   echo service for any other host. Calls from BAS, notebooks or the HTTP clients reach the proxies through AIC.ext.
   Sources: SAP Help "SAP API Management in the Cloud Foundry Environment": "Test API Proxies", "Debug an API Proxy",
   "Flow", "Condition Strings", "Policy Types" (one page per policy with its fault codes), "Flow Variables",
   "Handling Faults using FaultRules and DefaultFaultRule", "API Proxy Structure". */
'use strict';
(function () {
  const IS = window.IS; if (!IS || !IS.apim) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const A = () => IS.apim(); const UI = () => { IS.ui.ap = IS.ui.ap || {}; return IS.ui.ap; };
  const J = o => JSON.stringify(o); const tnow = () => Date.now();
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const REASON = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 413: 'Request Entity Too Large', 415: 'Unsupported Media Type', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
  const hget = (h, k) => { const f = Object.keys(h || {}).find(x => x.toLowerCase() === String(k).toLowerCase()); return f === undefined ? undefined : h[f]; };
  const hset = (h, k, v) => { const f = Object.keys(h).find(x => x.toLowerCase() === String(k).toLowerCase()); if (f !== undefined && f !== k) delete h[f]; h[k] = v; };
  const hdel = (h, k) => { Object.keys(h).filter(x => x.toLowerCase() === String(k).toLowerCase()).forEach(x => delete h[x]); };
  const xmlDoc = t => { try { const d = new DOMParser().parseFromString(String(t || ''), 'application/xml'); return d.getElementsByTagName('parsererror').length ? null : d; } catch (e) { return null; } };
  const kid = (el, n) => el ? [...el.children].find(c => c.localName === n) : null;
  const kids = (el, n) => el ? [...el.children].filter(c => !n || c.localName === n) : [];
  const txt = (el, n) => { const c = n ? kid(el, n) : el; return c ? c.textContent.trim() : ''; };
  const isJson = s => { try { JSON.parse(s); return true; } catch (e) { return false; } };
  const xesc = v => String(v === undefined || v === null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ===================================================== back ends ===================================================== */
  // Northwind (public Microsoft sample data, as served by services.odata.org/V2/Northwind/Northwind.svc)
  const NW = {
    Categories: { key: 'CategoryID', type: 'Category', t: { CategoryID: 'Int32' }, rows: [[1, 'Beverages', 'Soft drinks, coffees, teas, beers, and ales'], [2, 'Condiments', 'Sweet and savory sauces, relishes, spreads, and seasonings'], [3, 'Confections', 'Desserts, candies, and sweet breads'], [4, 'Dairy Products', 'Cheeses'], [5, 'Grains/Cereals', 'Breads, crackers, pasta, and cereal'], [6, 'Meat/Poultry', 'Prepared meats'], [7, 'Produce', 'Dried fruit and bean curd'], [8, 'Seafood', 'Seaweed and fish']], cols: ['CategoryID', 'CategoryName', 'Description'] },
    Customers: { key: 'CustomerID', type: 'Customer', t: {}, cols: ['CustomerID', 'CompanyName', 'ContactName', 'ContactTitle', 'City', 'Country', 'Phone'], rows: [['ALFKI', 'Alfreds Futterkiste', 'Maria Anders', 'Sales Representative', 'Berlin', 'Germany', '030-0074321'], ['ANATR', 'Ana Trujillo Emparedados y helados', 'Ana Trujillo', 'Owner', 'México D.F.', 'Mexico', '(5) 555-4729'], ['ANTON', 'Antonio Moreno Taquería', 'Antonio Moreno', 'Owner', 'México D.F.', 'Mexico', '(5) 555-3932'], ['AROUT', 'Around the Horn', 'Thomas Hardy', 'Sales Representative', 'London', 'UK', '(171) 555-7788'], ['BERGS', 'Berglunds snabbköp', 'Christina Berglund', 'Order Administrator', 'Luleå', 'Sweden', '0921-12 34 65'], ['BLAUS', 'Blauer See Delikatessen', 'Hanna Moos', 'Sales Representative', 'Mannheim', 'Germany', '0621-08460'], ['BLONP', 'Blondesddsl père et fils', 'Frédérique Citeaux', 'Marketing Manager', 'Strasbourg', 'France', '88.60.15.31'], ['BOLID', 'Bólido Comidas preparadas', 'Martín Sommer', 'Owner', 'Madrid', 'Spain', '(91) 555 22 82']] },
    Employees: { key: 'EmployeeID', type: 'Employee', t: { EmployeeID: 'Int32' }, cols: ['EmployeeID', 'LastName', 'FirstName', 'Title', 'City', 'Country'], rows: [[1, 'Davolio', 'Nancy', 'Sales Representative', 'Seattle', 'USA'], [2, 'Fuller', 'Andrew', 'Vice President, Sales', 'Tacoma', 'USA'], [3, 'Leverling', 'Janet', 'Sales Representative', 'Kirkland', 'USA'], [4, 'Peacock', 'Margaret', 'Sales Representative', 'Redmond', 'USA'], [5, 'Buchanan', 'Steven', 'Sales Manager', 'London', 'UK'], [6, 'Suyama', 'Michael', 'Sales Representative', 'London', 'UK'], [7, 'King', 'Robert', 'Sales Representative', 'London', 'UK'], [8, 'Callahan', 'Laura', 'Inside Sales Coordinator', 'Seattle', 'USA'], [9, 'Dodsworth', 'Anne', 'Sales Representative', 'London', 'UK']] },
    Orders: { key: 'OrderID', type: 'Order', t: { OrderID: 'Int32', EmployeeID: 'Int32', OrderDate: 'DateTime', Freight: 'Decimal' }, cols: ['OrderID', 'CustomerID', 'EmployeeID', 'OrderDate', 'ShipCity', 'ShipCountry', 'Freight'], rows: [[10265, 'BLONP', 2, '1996-07-25', 'Strasbourg', 'France', '55.2800'], [10278, 'BERGS', 8, '1996-08-12', 'Luleå', 'Sweden', '92.6900'], [10308, 'ANATR', 7, '1996-09-18', 'México D.F.', 'Mexico', '1.6100'], [10355, 'AROUT', 6, '1996-11-15', 'London', 'UK', '41.9500'], [10365, 'ANTON', 3, '1996-11-27', 'México D.F.', 'Mexico', '22.0000'], [10501, 'BLAUS', 9, '1997-04-09', 'Mannheim', 'Germany', '8.8500'], [10643, 'ALFKI', 6, '1997-08-25', 'Berlin', 'Germany', '29.4600'], [10692, 'ALFKI', 4, '1997-10-03', 'Berlin', 'Germany', '61.0200']] },
    Products: { key: 'ProductID', type: 'Product', t: { ProductID: 'Int32', SupplierID: 'Int32', CategoryID: 'Int32', UnitPrice: 'Decimal', UnitsInStock: 'Int16', Discontinued: 'Boolean' }, cols: ['ProductID', 'ProductName', 'SupplierID', 'CategoryID', 'QuantityPerUnit', 'UnitPrice', 'UnitsInStock', 'Discontinued'], rows: [[1, 'Chai', 1, 1, '10 boxes x 20 bags', '18.0000', 39, false], [2, 'Chang', 1, 1, '24 - 12 oz bottles', '19.0000', 17, false], [3, 'Aniseed Syrup', 1, 2, '12 - 550 ml bottles', '10.0000', 13, false], [4, "Chef Anton's Cajun Seasoning", 2, 2, '48 - 6 oz jars', '22.0000', 53, false], [5, "Chef Anton's Gumbo Mix", 2, 2, '36 boxes', '21.3500', 0, true], [6, "Grandma's Boysenberry Spread", 3, 2, '12 - 8 oz jars', '25.0000', 120, false], [7, "Uncle Bob's Organic Dried Pears", 3, 7, '12 - 1 lb pkgs.', '30.0000', 15, false], [8, 'Northwoods Cranberry Sauce', 3, 2, '12 - 12 oz jars', '40.0000', 6, false], [9, 'Mishi Kobe Niku', 4, 6, '18 - 500 g pkgs.', '97.0000', 29, true], [10, 'Ikura', 4, 8, '12 - 200 ml jars', '31.0000', 31, false], [11, 'Queso Cabrales', 5, 4, '1 kg pkg.', '21.0000', 22, false], [18, 'Carnarvon Tigers', 7, 8, '16 kg pkg.', '62.5000', 42, false], [29, 'Thüringer Rostbratwurst', 12, 6, '50 bags x 30 sausgs.', '123.7900', 0, true], [38, 'Côte de Blaye', 18, 1, '12 - 75 cl bottles', '263.5000', 17, false]] },
    Shippers: { key: 'ShipperID', type: 'Shipper', t: { ShipperID: 'Int32' }, cols: ['ShipperID', 'CompanyName', 'Phone'], rows: [[1, 'Speedy Express', '(503) 555-9831'], [2, 'United Package', '(503) 555-3199'], [3, 'Federal Shipping', '(503) 555-9931']] },
    Suppliers: { key: 'SupplierID', type: 'Supplier', t: { SupplierID: 'Int32' }, cols: ['SupplierID', 'CompanyName', 'ContactName', 'City', 'Country'], rows: [[1, 'Exotic Liquids', 'Charlotte Cooper', 'London', 'UK'], [2, 'New Orleans Cajun Delights', 'Shelley Burke', 'New Orleans', 'USA'], [3, "Grandma Kelly's Homestead", 'Regina Murphy', 'Ann Arbor', 'USA'], [4, 'Tokyo Traders', 'Yoshi Nagase', 'Tokyo', 'Japan'], [5, "Cooperativa de Quesos 'Las Cabras'", 'Antonio del Valle Saavedra', 'Oviedo', 'Spain'], [7, 'Pavlova, Ltd.', 'Ian Devling', 'Melbourne', 'Australia'], [12, 'Plutzer Lebensmittelgroßmärkte AG', 'Martin Bein', 'Frankfurt', 'Germany'], [18, 'Aux joyeux ecclésiastiques', 'Guylène Nodier', 'Paris', 'France']] },
  };
  Object.values(NW).forEach(s => { const r = s.rows; s.rows = () => r.map(x => Object.fromEntries(s.cols.map((c, i) => [c, x[i]]))); });
  // ES5 GWSAMPLE_BASIC (the SAP Gateway demo system used in SAP tutorials; needs the user's ES5 credentials)
  const ES5 = {
    BusinessPartnerSet: { key: 'BusinessPartnerID', type: 'BusinessPartner', t: {}, rows: () => [['0100000000', 'SAP', 'do.not.reply@sap.com', '0622734567', 'EUR', '01'], ['0100000001', 'Becker Berlin', 'do.not.reply@sap.com', '3088530', 'EUR', '01'], ['0100000002', 'DelBont Industries', 'do.not.reply@sap.com', '2365-6987', 'EUR', '01'], ['0100000003', 'Talpa', 'do.not.reply@sap.com', '0399-6789', 'EUR', '01']].map(([a, b, c, d, e, f]) => ({ BusinessPartnerID: a, CompanyName: b, EmailAddress: c, PhoneNumber: d, CurrencyCode: e, BusinessPartnerRole: f })) },
    ProductSet: { key: 'ProductID', type: 'Product', t: { Price: 'Decimal' }, rows: () => [['HT-1000', 'Notebook Basic 15', 'Notebooks', '956.00'], ['HT-1001', 'Notebook Basic 17', 'Notebooks', '1249.00'], ['HT-1010', 'Notebook Professional 15', 'Notebooks', '1999.00'], ['HT-1030', 'Flat Basic', 'Flat Screen Monitors', '399.00']].map(([a, b, c, d]) => ({ ProductID: a, Name: b, Category: c, Price: d, CurrencyCode: 'USD', SupplierID: '0100000000' })) },
    SalesOrderSet: { key: 'SalesOrderID', type: 'SalesOrder', t: { GrossAmount: 'Decimal' }, rows: () => [['0500000000', '0100000000', 'SAP', '14385.85'], ['0500000001', '0100000001', 'Becker Berlin', '12759.94'], ['0500000002', '0100000002', 'DelBont Industries', '2263.49']].map(([a, b, c, d]) => ({ SalesOrderID: a, CustomerID: b, CustomerName: c, GrossAmount: d, CurrencyCode: 'EUR', LifecycleStatus: 'N' })) },
  };
  // on-premise S/4HANA and the sandbox read the practice data of the S/4HANA actions
  const S4SVC = { API_BUSINESS_PARTNER: { A_BusinessPartner: ['bp', 'BusinessPartner'], A_BusinessPartnerAddress: ['bp', 'AddressID'] }, API_SALES_ORDER_SRV: { A_SalesOrder: ['so', 'SalesOrder'], A_SalesOrderItem: ['so', 'SalesOrderItem'] }, API_MATERIAL_STOCK_SRV: { A_MatlStkInAcctMod: ['stock', 'Material'] }, API_PRODUCT_SRV: { A_Product: ['', 'Product'], A_ProductDescription: ['', 'Product'], A_ProductPlant: ['', 'Product'] } };
  const s4Sets = svc => Object.fromEntries(Object.entries(S4SVC[svc] || {}).map(([set, [spec, key]]) => [set, { key, type: set.replace(/^A_/, '') + 'Type', t: {}, rows: () => (spec && window.SB && SB.s4Rows ? (SB.s4Rows(spec, set) || []) : []).map(r => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v !== 'object'))) }]));

  /* OData V2 over a set of entity sets: service document, $metadata, collections (JSON or Atom), single entities, query options */
  const lit = (v, t) => t === 'Int32' || t === 'Int16' ? String(v) : t === 'Decimal' ? `${v}M` : t === 'Boolean' ? String(v) : t === 'DateTime' ? `datetime'${v}T00:00:00'` : `'${String(v).replace(/'/g, "''")}'`;
  function oFilter(rows, f) {
    if (!f) return rows; const parts = f.split(/\s+(and|or)\s+/i); const tests = [];
    for (let i = 0; i < parts.length; i += 2) {
      const c = parts[i].trim().replace(/^\((.*)\)$/, '$1'); let m;
      if ((m = /^substringof\('(.*)',\s*(\w+)\)(\s+eq\s+true)?$/i.exec(c))) { const [, v, k] = m; tests.push(r => String(r[k] ?? '').toLowerCase().includes(v.toLowerCase())); continue; }
      if ((m = /^(startswith|endswith)\((\w+),\s*'(.*)'\)(\s+eq\s+true)?$/i.exec(c))) { const [, fn, k, v] = m; tests.push(r => String(r[k] ?? '')[fn.toLowerCase() === 'startswith' ? 'startsWith' : 'endsWith'](v)); continue; }
      if (!(m = /^(\w+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i.exec(c))) throw new Error(`Syntax error at position ${f.indexOf(c) + 1}.`);
      const [, k, op, raw] = m; let v = raw.trim(); const str = /^'.*'$/.test(v); v = str ? v.slice(1, -1).replace(/''/g, "'") : v.replace(/[mMdDlL]$/, '').replace(/^datetime'(.*)'$/, '$1');
      tests.push(r => { const a = r[k]; if (a === undefined) return false; const x = str || isNaN(+a) ? String(a) : +a; const y = str || isNaN(+v) ? String(v) : +v; return { eq: x == y, ne: x != y, gt: x > y, ge: x >= y, lt: x < y, le: x <= y }[op.toLowerCase()]; }); // eslint-disable-line eqeqeq
    }
    return rows.filter(r => { let ok = tests[0](r); for (let i = 1; i < tests.length; i++) ok = /or/i.test(parts[2 * i - 1]) ? ok || tests[i](r) : ok && tests[i](r); return ok; });
  }
  function odata(root, ns, sets, method, sub, q, headers) {
    const err = (st, msg) => ({ status: st, headers: { 'content-type': 'application/xml;charset=utf-8', dataserviceversion: '1.0' }, body: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><error xmlns="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata"><code></code><message xml:lang="en-US">${xesc(msg)}</message></error>` });
    const json = /json/i.test(q.$format || '') || (/application\/json/i.test(hget(headers, 'accept') || '') && !/xml/i.test(q.$format || ''));
    const H2 = ct => ({ 'content-type': ct, dataserviceversion: '1.0', 'cache-control': 'no-cache' });
    const path = (sub || '/').replace(/\/+$/, '') || '/';
    if (path === '/' ) return json ? { status: 200, headers: H2('application/json;charset=utf-8'), body: J({ d: { EntitySets: Object.keys(sets) } }) }
      : { status: 200, headers: H2('application/xml;charset=utf-8'), body: `<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n<service xml:base="${root}/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:app="http://www.w3.org/2007/app" xmlns="http://www.w3.org/2007/app"><workspace><atom:title>Default</atom:title>${Object.keys(sets).map(n => `<collection href="${n}"><atom:title>${n}</atom:title></collection>`).join('')}</workspace></service>` };
    if (path === '/$metadata') return { status: 200, headers: H2('application/xml;charset=utf-8'), body: `<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n<edmx:Edmx Version="1.0" xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx"><edmx:DataServices m:DataServiceVersion="1.0" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata"><Schema Namespace="${ns}" xmlns="http://schemas.microsoft.com/ado/2008/09/edm">\n${Object.entries(sets).map(([n, s]) => { const r0 = s.rows()[0] || { [s.key]: '' }; return `<EntityType Name="${s.type}"><Key><PropertyRef Name="${s.key}"/></Key>${Object.keys(r0).map(k => `<Property Name="${k}" Type="Edm.${s.t[k] || 'String'}" Nullable="${k === s.key ? 'false' : 'true'}"/>`).join('')}</EntityType>`; }).join('\n')}\n<EntityContainer Name="${ns.replace(/Model$/, '')}Entities" m:IsDefaultEntityContainer="true">${Object.entries(sets).map(([n, s]) => `<EntitySet Name="${n}" EntityType="${ns}.${s.type}"/>`).join('')}</EntityContainer></Schema></edmx:DataServices></edmx:Edmx>` };
    const m = /^\/([A-Za-z_]\w*)(?:\((.+?)\))?(\/\$count)?$/.exec(path); if (!m) return err(404, `Resource not found for the segment '${path.split('/')[1]}'.`);
    const [, setName, keyRaw, count] = m; const s = sets[setName]; if (!s) return err(404, `Resource not found for the segment '${setName}'.`);
    if (method !== 'GET' && method !== 'HEAD') return err(method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'MERGE' || method === 'DELETE' ? 403 : 405, `The service ${root.split('/').pop()} is read-only in this demo system: ${method} is not allowed.`);
    let rows = s.rows();
    const meta = r => ({ uri: `${root}/${setName}(${lit(r[s.key], s.t[s.key])})`, type: `${ns}.${s.type}` });
    if (keyRaw) { const kv = keyRaw.replace(/^\w+=/, '').replace(/^'(.*)'$/, '$1').replace(/[mML]$/, ''); const r = rows.find(x => String(x[s.key]) === kv); if (!r) return err(404, `Resource not found for the segment '${setName}'.`); rows = [r]; }
    try { rows = oFilter(rows, q.$filter); } catch (e) { return err(400, e.message); }
    const total = rows.length;
    if (q.$orderby) { const keys = q.$orderby.split(',').map(o => o.trim().split(/\s+/)); const num = k => ['Int32', 'Int16', 'Decimal', 'Double'].includes(s.t[k]); const val = (r, k) => num(k) ? +r[k] : String(r[k] ?? '');
      rows = rows.slice().sort((a, b) => { for (const [k, dir] of keys) { const x = val(a, k); const y = val(b, k); const c = x > y ? 1 : x < y ? -1 : 0; if (c) return c * (/desc/i.test(dir || '') ? -1 : 1); } return 0; }); }
    const skip = +q.$skip || 0; rows = rows.slice(skip, q.$top !== undefined ? skip + (+q.$top || 0) : undefined);
    if (count) return { status: 200, headers: H2('text/plain;charset=utf-8'), body: String(total) };
    const sel = q.$select ? q.$select.split(',').map(x => x.trim()).filter(Boolean) : null; if (sel && sel.some(k => !(k in (s.rows()[0] || {})))) return err(400, `No property '${sel.find(k => !(k in (s.rows()[0] || {})))}' exists in type '${ns}.${s.type}' at position 0.`);
    const pick = r => sel ? Object.fromEntries(sel.map(k => [k, r[k]])) : r;
    const jv = (k, v) => s.t[k] === 'DateTime' ? `/Date(${Date.parse(v + 'T00:00:00Z')})/` : v;
    if (json) { const ent = r => Object.assign({ __metadata: meta(r) }, Object.fromEntries(Object.entries(pick(r)).map(([k, v]) => [k, jv(k, v)])));
      return { status: 200, headers: H2('application/json;charset=utf-8'), body: J({ d: keyRaw ? ent(rows[0]) : Object.assign({ results: rows.map(ent) }, q.$inlinecount === 'allpages' ? { __count: String(total) } : {}) }) }; }
    const upd = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const props = r => Object.entries(pick(r)).map(([k, v]) => `<d:${k}${s.t[k] ? ` m:type="Edm.${s.t[k]}"` : ''}>${xesc(s.t[k] === 'DateTime' ? v + 'T00:00:00' : v)}</d:${k}>`).join('');
    const entry = r => `<entry><id>${meta(r).uri}</id><title type="text"></title><updated>${upd}</updated><author><name /></author><link rel="edit" title="${s.type}" href="${setName}(${xesc(lit(r[s.key], s.t[s.key]))})" /><category term="${ns}.${s.type}" scheme="http://schemas.microsoft.com/ado/2007/08/dataservices/scheme" /><content type="application/xml"><m:properties>${props(r)}</m:properties></content></entry>`;
    const nsx = `xml:base="${root}/" xmlns:d="http://schemas.microsoft.com/ado/2007/08/dataservices" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata" xmlns="http://www.w3.org/2005/Atom"`;
    return { status: 200, headers: H2('application/atom+xml;charset=utf-8'), body: '<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n' + (keyRaw ? entry(rows[0]).replace('<entry>', `<entry ${nsx}>`) : `<feed ${nsx}><title type="text">${setName}</title><id>${root}/${setName}</id><updated>${upd}</updated><link rel="self" title="${setName}" href="${setName}" />${q.$inlinecount === 'allpages' ? `<m:count>${total}</m:count>` : ''}${rows.map(entry).join('')}</feed>`) };
  }
  const basicOf = h => { const m = /^Basic\s+(.+)$/i.exec(hget(h, 'authorization') || ''); if (!m) return null; try { const x = atob(m[1]); const i = x.indexOf(':'); return { user: x.slice(0, i), pwd: x.slice(i + 1) }; } catch (e) { return null; } };
  const qOf = u => Object.fromEntries([...u.searchParams.entries()]);
  /* one call to a back end: { status, headers, body } */
  function backend(method, url, headers, body, prov) {
    let u; try { u = new URL(url); } catch (e) { return { status: 0, error: `Invalid URL ${url}` }; }
    const host = u.hostname.toLowerCase(); const path = decodeURIComponent(u.pathname); const q = qOf(u);
    if (prov && prov.type === 'On Premise') {
      const sa = IS.access().sa; const ccs = (window.C && C.ccList && sa) ? C.ccList(sa) : (sa && sa.connectors) || [];
      const cc = ccs.find(c => (c.loc || '') === (prov.loc || '') && c.status === 'Connected');
      if (!cc) return { status: 503, error: `No Cloud Connector is connected to subaccount ${sa ? sa.name : ''}${prov.loc ? ` with location ID ${prov.loc}` : ''}. Check Connectivity › Cloud Connectors in the cockpit.`, errorcode: 'messaging.adaptors.http.flow.ServiceUnavailable' };
      if (!(cc.maps || []).some(mp => mp.vhost === prov.host)) return { status: 503, error: `The Cloud Connector has no system mapping for the virtual host ${prov.host}:${prov.port}. Add it in the Cloud Connector (Cloud To On-Premise).`, errorcode: 'messaging.adaptors.http.flow.ServiceUnavailable' };
      const sm = /\/sap\/opu\/odata\/sap\/(\w+)(\/.*)?$/.exec(path); if (!sm || !S4SVC[sm[1]]) return { status: 404, headers: { 'content-type': 'text/html' }, body: `<html><head><title>Service cannot be reached</title></head><body><h1>404 Not Found</h1><p>Service ${esc(path)} call was terminated because the corresponding service is not available.</p></body></html>` };
      return odata(`https://${prov.host}:${prov.port}/sap/opu/odata/sap/${sm[1]}`, sm[1], s4Sets(sm[1]), method, sm[2], q, headers);
    }
    if (host === 'services.odata.org') { const m = /^\/V2\/Northwind\/Northwind\.svc(\/.*)?$/i.exec(path); if (!m) return { status: 404, headers: { 'content-type': 'text/html' }, body: '<html><body><h2>404 - File or directory not found.</h2></body></html>' }; return odata('https://services.odata.org/V2/Northwind/Northwind.svc', 'NorthwindModel', NW, method, m[1], q, headers); }
    if (host === 'sapes5.sapdevcenter.com') {
      const bc = basicOf(headers); if (!bc || !bc.user || !bc.pwd) return { status: 401, headers: { 'content-type': 'text/html', 'www-authenticate': 'Basic realm="SAP NetWeaver Application Server [ES5/002]"' }, body: '<html><head><title>Logon Error Message</title></head><body><h2>401 Unauthorized</h2><p>Logon failed: enter the user and password of your ES5 account.</p></body></html>' };
      const m = /^\/sap\/opu\/odata\/iwbep\/GWSAMPLE_BASIC(\/.*)?$/i.exec(path); if (!m) return { status: 404, headers: { 'content-type': 'text/html' }, body: '<html><body><h1>404 Not Found</h1></body></html>' };
      return odata('https://sapes5.sapdevcenter.com/sap/opu/odata/iwbep/GWSAMPLE_BASIC', 'GWSAMPLE_BASIC', ES5, method, m[1], q, headers);
    }
    if (host === 'sandbox.api.sap.com') {
      if (!hget(headers, 'apikey')) return { status: 401, headers: { 'content-type': 'application/json' }, body: J({ fault: { faultstring: 'Failed to resolve API Key variable request.header.apikey', detail: { errorcode: 'steps.oauth.v2.FailedToResolveAPIKey' } } }) };
      const m = /^\/s4hanacloud\/sap\/opu\/odata\/sap\/(\w+)(\/.*)?$/.exec(path); if (!m || !S4SVC[m[1]]) return { status: 404, headers: { 'content-type': 'application/json' }, body: J({ fault: { faultstring: `Unable to identify proxy for host: sandbox and url: ${path}`, detail: { errorcode: 'messaging.adaptors.http.flow.ApplicationNotFound' } } }) };
      return odata(`https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/${m[1]}`, m[1], s4Sets(m[1]), method, m[2], q, headers);
    }
    if (IS.st().tenant && host.startsWith(IS.st().tenant + '.') && /\/(http|cxf)\//.test(path)) { // a Cloud Integration endpoint
      const r = IS.inbound(url, { method, body, headers, auth: basicOf(headers) || /^Bearer /i.test(hget(headers, 'authorization') || '') ? 'ok' : '' }); return { status: r.code, headers: Object.assign({ 'content-type': /^\s*[{[]/.test(r.body || '') ? 'application/json' : /^\s*</.test(r.body || '') ? 'application/xml' : 'text/plain' }, r.headers || {}), body: typeof r.body === 'string' ? r.body : J(r.body) };
    }
    if (isApimHost(host)) { const r = apiCall({ method, url, headers, body, via: 'proxy chaining' }); return { status: r.status, headers: r.headers, body: r.body }; }
    if (window.AIC && AIC.request && AIC.extHost && AIC.extHost(host)) { const r = AIC.request({ method, url, headers, body }); if (r.status) return { status: r.status, headers: r.headers || {}, body: typeof r.body === 'string' ? r.body : J(r.body) }; }
    if (/(^|\.)(invalid|unknown)(\.|$)/.test(host) || !/\./.test(host)) return { status: 503, error: `java.net.UnknownHostException: ${host}`, errorcode: 'messaging.adaptors.http.flow.ServiceUnavailable' };
    // any other host: an echo service, so that headers and payloads set by policies can be seen
    return { status: method === 'POST' ? 201 : 200, headers: { 'content-type': 'application/json', server: 'MyBTP echo back end' }, body: J({ note: `MyBTP has no copy of ${host}: this echo back end returns what API Management sent.`, method, url, args: q, headers, data: body || '' }, null, 2) };
  }

  /* ===================================================== runtime ===================================================== */
  const VH = () => [{ alias: 'default', host: IS.apiHost('default') }, ...((A().vhosts) || [])];
  function isApimHost(h) { h = String(h).toLowerCase().replace(/:443$/, ''); return VH().some(v => String(v.host).toLowerCase() === h); }
  // condition strings (SAP Help "Condition Strings"): operators =, ==, !=, >, <, >=, <=, MatchesPath, Matches, JavaRegex, StartsWith; and, or, !
  function matchPath(p, pat) { const re = '^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$'; return new RegExp(re).test(p); }
  function evalCond(c, get) {
    c = String(c || '').trim(); if (!c) return true;
    const orParts = c.split(/\s+(?:or|OR|\|\|)\s+/); if (orParts.length > 1) return orParts.some(x => evalCond(x, get));
    const andParts = c.split(/\s+(?:and|AND|&&)\s+/); if (andParts.length > 1) return andParts.every(x => evalCond(x, get));
    let neg = false; if (/^(!|not\s)/i.test(c)) { neg = true; c = c.replace(/^(!|not\s)\s*/i, ''); } c = c.replace(/^\((.*)\)$/, '$1').trim();
    const m = /^([\w.\-]+)\s*(MatchesPath|LikePath|~\/|Matches|Like|~|JavaRegex|~~|StartsWith|=\||==|!=|>=|<=|=|>|<)\s*(.+)$/i.exec(c);
    let r;
    if (!m) { const v = get(c); r = v !== undefined && v !== null && v !== '' && v !== 'false' && v !== false; }
    else { const [, l, op, raw] = m; const lv = get(l); const rv = /^".*"$|^'.*'$/.test(raw.trim()) ? raw.trim().slice(1, -1) : (get(raw.trim()) ?? raw.trim()); const L = lv === undefined || lv === null ? '' : String(lv); const R = String(rv);
      const o = op.toLowerCase();
      r = o === 'matchespath' || o === 'likepath' || o === '~/' ? matchPath(L, R) : o === 'matches' || o === 'like' || o === '~' ? new RegExp('^' + R.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(L)
        : o === 'javaregex' || o === '~~' ? new RegExp('^(?:' + R + ')$').test(L) : o === 'startswith' || o === '=|' ? L.startsWith(R) : o === '!=' ? L !== R : o === '>' ? +L > +R : o === '<' ? +L < +R : o === '>=' ? +L >= +R : o === '<=' ? +L <= +R : L === R; }
    return neg ? !r : r;
  }
  IS.evalCond = evalCond;
  const tpl = (s, get) => String(s || '').replace(/\{([\w.\-]+)\}/g, (x, k) => { const v = get(k); return v === undefined || v === null ? '' : String(v); });
  const fault = (status, faultstring, errorcode, extra) => Object.assign({ status, faultstring, errorcode }, extra || {});
  const keyApps = () => { const out = (A().apps || []).map(a => ({ name: a.title || a.name, key: a.key, secret: a.secret, products: a.products || [], dev: a.dev || IS.me(), status: a.status || 'Approved' }));
    const dh = IS.st().dh; if (dh && dh.subs) dh.subs.filter(s => s.apimProd && s.status === 'Active').forEach(s => out.push({ name: s.name, key: s.key, secret: s.secret, products: s.apimProds || [s.apimProd], dev: s.dev || IS.me(), status: 'Approved', sub: s.id })); return out; };
  IS.apKeyApps = keyApps;
  const prodOf = (app, p) => (A().products || []).find(pr => app.products.includes(pr.name) && pr.published !== false && (pr.apis || []).includes(p.name));
  const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const unb64u = s => { try { return decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return null; } };
  const sig = (data, key) => { let h = 2166136261; const s = data + '|' + key; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } let out = ''; for (let i = 0; i < 4; i++) { h = Math.imul(h ^ (h >>> 13), 2246822507); out += (h >>> 0).toString(36); } return b64u(out); };
  const UNITS = { minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6 };
  const body2obj = b => { try { return JSON.parse(b); } catch (e) { return null; } };
  const jpath = (o, p) => { if (!o) return undefined; const segs = String(p).replace(/^\$\.?/, '').split(/\.|\[(\d+)\]/).filter(x => x !== undefined && x !== ''); let v = o; for (const s of segs) { if (v === null || v === undefined) return undefined; v = v[s]; } return v; };
  function depthOf(o) { return o && typeof o === 'object' ? 1 + Math.max(0, ...Object.values(o).map(depthOf)) : 0; }
  function jsonLimits(o, lim) { let err = ''; const walk = (v, d) => { if (err) return; if (Array.isArray(v)) { if (lim.arr && v.length > lim.arr) err = `Exceeded array element count, max ${lim.arr} allowed, found ${v.length}`; v.forEach(x => walk(x, d + 1)); } else if (v && typeof v === 'object') { const ks = Object.keys(v); if (lim.obj && ks.length > lim.obj) err = `Exceeded object entry count, max ${lim.obj} allowed, found ${ks.length}`; ks.forEach(k => { if (lim.name && k.length > lim.name) err = `Exceeded object entry name length, max ${lim.name} allowed, found ${k.length}`; walk(v[k], d + 1); }); } else if (typeof v === 'string' && lim.str && v.length > lim.str) err = `Exceeded string value length, max ${lim.str} allowed, found ${v.length}`; if (lim.depth && d > lim.depth) err = `Exceeded container depth, max ${lim.depth} allowed, found ${d}`; }; walk(o, 0); return err; }

  /* policy handlers: (ctx, el, name, stream) — set ctx.fault to stop the flow; ctx.short to answer without the target */
  const P = {
    VerifyAPIKey(x, el, n) {
      const ref = (kid(el, 'APIKey') || { getAttribute: () => '' }).getAttribute('ref') || 'request.queryparam.apikey'; const key = x.get(ref);
      if (!key) return fault(401, `Failed to resolve API Key variable ${ref}`, 'steps.oauth.v2.FailedToResolveAPIKey');
      const app = keyApps().find(a => a.key === key); if (!app) return fault(401, 'Invalid ApiKey', 'oauth.v2.InvalidApiKey');
      if (app.status !== 'Approved') return fault(401, 'Developer Status is not Active', 'keymanagement.service.DeveloperStatusNotActive');
      const pr = prodOf(app, x.p); if (!pr) return fault(401, 'Invalid ApiKey for given resource', 'oauth.v2.InvalidApiKeyForGivenResource');
      const pre = `verifyapikey.${n}.`; x.set(pre + 'client_id', key); x.set(pre + 'app.name', app.name); x.set(pre + 'apiproduct.name', pr.name); x.set(pre + 'developer.email', app.dev); x.set('developer.email', app.dev); x.set('client_id', key); x.app = app.name;
      if (pr.quota && pr.quota.limit) { x.set(pre + 'apiproduct.developer.quota.limit', String(pr.quota.limit)); x.set(pre + 'apiproduct.developer.quota.interval', String(pr.quota.interval || 1)); x.set(pre + 'apiproduct.developer.quota.timeunit', String(pr.quota.unit || 'Hour').toLowerCase()); }
    },
    Quota(x, el, n) {
      const al = kid(el, 'Allow'); const cnt = +(al && al.getAttribute('countRef') && x.get(al.getAttribute('countRef'))) || +(al && al.getAttribute('count')) || 0;
      const ivEl = kid(el, 'Interval'); const iv = +(ivEl && ivEl.getAttribute('ref') && x.get(ivEl.getAttribute('ref'))) || +txt(el, 'Interval'); const tuEl = kid(el, 'TimeUnit'); const tu = String((tuEl && tuEl.getAttribute('ref') && x.get(tuEl.getAttribute('ref'))) || txt(el, 'TimeUnit')).toLowerCase();
      if (!iv) return fault(500, `Failed to resolve quota interval reference in policy ${n}`, 'policies.ratelimit.FailedToResolveQuotaIntervalReference');
      if (!UNITS[tu]) return fault(500, `Failed to resolve quota time unit reference in policy ${n}`, 'policies.ratelimit.FailedToResolveQuotaIntervalTimeUnitReference');
      const idEl = kid(el, 'Identifier'); const id = (idEl && idEl.getAttribute('ref') && x.get(idEl.getAttribute('ref'))) || '_default';
      const k = `${x.p.name}|${n}|${id}`; const win = UNITS[tu] * iv; const Q = A().quota; let c = Q[k]; const t = tnow(); if (!c || t - c.start >= win) c = Q[k] = { start: t, n: 0 };
      c.n++; const pre = `ratelimit.${n}.`; x.set(pre + 'allowed.count', String(cnt)); x.set(pre + 'used.count', String(c.n)); x.set(pre + 'available.count', String(Math.max(0, cnt - c.n))); x.set(pre + 'expiry.time', String(c.start + win));
      if (c.n > cnt) { x.set(pre + 'failed', 'true'); x.set(pre + 'exceed.count', String(c.n - cnt)); return fault(429, `Rate limit quota violation. Quota limit exceeded. Identifier : ${id}`, 'policies.ratelimit.QuotaViolation'); }
    },
    ResetQuota(x, el) { kids(el, 'Quota').forEach(q => { const qn = q.getAttribute('name'); Object.keys(A().quota).filter(k => k.startsWith(`${x.p.name}|${qn}|`)).forEach(k => delete A().quota[k]); }); },
    SpikeArrest(x, el, n) {
      const rate = txt(el, 'Rate') || '30pm'; const m = /^(\d+)\s*(ps|pm)$/i.exec(rate); if (!m) return fault(500, `Invalid spike arrest rate ${rate} in policy ${n}`, 'policies.ratelimit.InvalidAllowedRate');
      const gap = (m[2].toLowerCase() === 'ps' ? 1000 : 60000) / +m[1]; const idEl = kid(el, 'Identifier'); const id = (idEl && idEl.getAttribute('ref') && x.get(idEl.getAttribute('ref'))) || '_default';
      const k = `${x.p.name}|${n}|${id}`; const t = tnow(); const last = A().spike[k] || 0;
      if (t - last < gap) { x.set(`ratelimit.${n}.failed`, 'true'); return fault(429, `Spike arrest violation. Allowed rate : ${rate}`, 'policies.ratelimit.SpikeArrestViolation'); }
      A().spike[k] = t;
    },
    AccessControl(x, el) {
      const ip = String(x.get('request.header.x-forwarded-for') || x.get('client.ip')).split(',')[0].trim(); const rules = kid(el, 'IPRules'); if (!rules) return;
      const inMask = (a, b, mask) => { const n = s => s.split('.').reduce((v, o) => (v << 8) + (+o || 0), 0) >>> 0; const mk = mask >= 32 ? 0xffffffff : mask <= 0 ? 0 : (0xffffffff << (32 - mask)) >>> 0; return (n(a) & mk) === (n(b) & mk); };
      let action = rules.getAttribute('noRuleMatchAction') || 'Allow';
      for (const r of kids(rules, 'MatchRule')) { if (kids(r, 'SourceAddress').some(s => inMask(ip, s.textContent.trim(), +(s.getAttribute('mask') || 32)))) { action = r.getAttribute('action') || 'Allow'; break; } }
      if (action === 'Deny') return fault(403, `Access Denied for client ip : ${ip}`, 'accesscontrol.IPDeniedAccess');
    },
    BasicAuthentication(x, el, n) {
      const op = txt(el, 'Operation') || 'Encode'; const ign = txt(el, 'IgnoreUnresolvedVariables') === 'true'; const at = kid(el, 'AssignTo'); const target = (at && at.textContent.trim()) || 'request.header.Authorization';
      if (op === 'Encode') { const uRef = kid(el, 'User') && kid(el, 'User').getAttribute('ref'); const pRef = kid(el, 'Password') && kid(el, 'Password').getAttribute('ref'); const user = x.get(uRef); const pwd = x.get(pRef);
        if ((user === undefined || pwd === undefined) && !ign) return fault(500, `Unresolved variable : ${user === undefined ? uRef : pRef}`, 'steps.basicauthentication.UnresolvedVariable');
        x.set(target, 'Basic ' + btoa(unescape(encodeURIComponent(`${user || ''}:${pwd || ''}`)))); return; }
      const src = txt(el, 'Source') || 'request.header.Authorization'; const v = String(x.get(src) || ''); const mm = /^Basic\s+(.+)$/i.exec(v); if (!mm) return fault(401, `Invalid encoded value in ${src} for policy ${n}`, 'steps.basicauthentication.InvalidBasicAuthenticationSource');
      try { const s = atob(mm[1]); const i = s.indexOf(':'); const uRef = kid(el, 'User') && kid(el, 'User').getAttribute('ref'); const pRef = kid(el, 'Password') && kid(el, 'Password').getAttribute('ref'); if (uRef) x.set(uRef, s.slice(0, i)); if (pRef) x.set(pRef, s.slice(i + 1)); } catch (e) { return fault(401, 'Invalid Base64 value', 'steps.basicauthentication.InvalidBasicAuthenticationSource'); }
    },
    KeyValueMapOperations(x, el, n) {
      const mapId = el.getAttribute('mapIdentifier') || ''; const kvm = (A().kvms || []).find(k => k.name === mapId);
      const keyOf = k => kids(k, 'Parameter').map(pp => pp.getAttribute('ref') ? x.get(pp.getAttribute('ref')) : pp.textContent.trim()).join('__');
      kids(el).forEach(op => {
        const k = kid(op, 'Key'); const kk = k ? keyOf(k) : '';
        if (op.localName === 'Get') { if (!kvm) { x.fault = fault(500, `Key Value Map ${mapId} does not exist`, 'steps.keyvaluemapoperations.EntryCannotBeFound'); return; } const e = kvm.entries.find(z => z.k === kk); if (e) x.set(op.getAttribute('assignTo'), e.v); }
        if (op.localName === 'Put' && kvm) { const v = kid(op, 'Value'); const val = v ? (v.getAttribute('ref') ? x.get(v.getAttribute('ref')) : v.textContent.trim()) : ''; const e = kvm.entries.find(z => z.k === kk); if (e) { if (op.getAttribute('override') !== 'false') e.v = val; } else kvm.entries.push({ k: kk, v: val }); }
        if (op.localName === 'Delete' && kvm) kvm.entries = kvm.entries.filter(z => z.k !== kk);
      });
      return x.fault;
    },
    AssignMessage(x, el, n, stream) {
      const at = kid(el, 'AssignTo'); const createNew = at && at.getAttribute('createNew') === 'true'; const atName = at && at.textContent.trim(); const atType = (at && at.getAttribute('type')) || (stream === 'req' && !x.resp ? 'request' : 'response');
      let msg; if (createNew && atName) { msg = x.msgs[atName] = { headers: {}, query: {}, body: '', status: 200, verb: 'GET' }; } else msg = atType === 'request' ? x.req : (x.resp = x.resp || { status: 200, headers: {}, body: '' });
      const val = e => e.getAttribute('ref') ? x.get(e.getAttribute('ref')) : tpl(e.textContent, x.get);
      kids(el, 'Remove').forEach(r => { kids(kid(r, 'Headers'), 'Header').forEach(h => hdel(msg.headers, h.getAttribute('name'))); kids(kid(r, 'QueryParams'), 'QueryParam').forEach(h => { if (msg.query) delete msg.query[h.getAttribute('name')]; }); if (kid(r, 'Payload')) msg.body = ''; });
      ['Add', 'Set'].forEach(tag => kids(el, tag).forEach(s => {
        kids(kid(s, 'Headers'), 'Header').forEach(h => { if (tag === 'Set' || hget(msg.headers, h.getAttribute('name')) === undefined) hset(msg.headers, h.getAttribute('name'), val(h)); });
        kids(kid(s, 'QueryParams'), 'QueryParam').forEach(h => { if (msg.query) msg.query[h.getAttribute('name')] = val(h); });
        const pl = kid(s, 'Payload'); if (pl) { msg.body = tpl(pl.textContent.trim(), x.get); if (pl.getAttribute('contentType')) hset(msg.headers, 'Content-Type', pl.getAttribute('contentType')); }
        if (kid(s, 'StatusCode')) msg.status = +txt(s, 'StatusCode') || msg.status; if (kid(s, 'ReasonPhrase')) msg.reason = txt(s, 'ReasonPhrase'); if (kid(s, 'Verb') && msg.verb !== undefined) msg.verb = txt(s, 'Verb'); if (kid(s, 'Path') && msg === x.req) x.req.pathOverride = txt(s, 'Path');
      }));
      kids(el, 'AssignVariable').forEach(v => { const nm = txt(v, 'Name'); const r = kid(v, 'Ref'); const vv = kid(v, 'Value'); const tp = kid(v, 'Template'); x.set(nm, r ? x.get(r.textContent.trim()) : tp ? tpl(tp.textContent, x.get) : vv ? vv.textContent : ''); });
    },
    RaiseFault(x, el) {
      const fr = kid(el, 'FaultResponse'); const s = kid(fr, 'Set') || fr; const pl = kid(s, 'Payload'); const headers = {}; kids(kid(s, 'Headers'), 'Header').forEach(h => { headers[h.getAttribute('name')] = tpl(h.textContent, x.get); });
      if (pl) headers['Content-Type'] = pl.getAttribute('contentType') || 'text/plain';
      return fault(+txt(s, 'StatusCode') || 500, '', 'RaiseFault', { custom: { status: +txt(s, 'StatusCode') || 500, reason: txt(s, 'ReasonPhrase') || REASON[+txt(s, 'StatusCode')] || 'Server Error', headers, body: pl ? tpl(pl.textContent.trim(), x.get) : '' } });
    },
    ExtractVariables(x, el, n) {
      const pre = (txt(el, 'VariablePrefix') || '') ? txt(el, 'VariablePrefix') + '.' : ''; const src = txt(el, 'Source') || (x.resp ? 'response' : 'request'); const msg = src === 'response' ? (x.resp || {}) : x.req;
      const patt = (val, pat) => { const names = []; const re = new RegExp('^' + pat.replace(/[.+?^$()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\{(\w+)\}/g, (m, k) => { names.push(k); return '([^/]*)'; }) + '$', 'i'); const m = re.exec(String(val ?? '')); if (m) names.forEach((k, i) => x.set(pre + k, decodeURIComponent(m[i + 1]))); };
      kids(el, 'URIPath').forEach(u => kids(u, 'Pattern').forEach(pt => patt(x.req.suffix, pt.textContent.trim())));
      kids(el, 'QueryParam').forEach(q => kids(q, 'Pattern').forEach(pt => patt((x.req.query || {})[q.getAttribute('name')], pt.textContent.trim())));
      kids(el, 'Header').forEach(h => kids(h, 'Pattern').forEach(pt => patt(hget(msg.headers || {}, h.getAttribute('name')), pt.textContent.trim())));
      const jp = kid(el, 'JSONPayload'); if (jp) { const o = body2obj(msg.body); kids(jp, 'Variable').forEach(v => { const r = jpath(o, txt(v, 'JSONPath')); if (r !== undefined) x.set(pre + v.getAttribute('name'), typeof r === 'object' ? J(r) : String(r)); }); }
    },
    JSONToXML(x, el) { const src = txt(el, 'Source') || 'response'; const msg = src === 'request' ? x.req : x.resp; if (!msg) return; const o = body2obj(msg.body); if (!o) return fault(500, 'JSONToXML: Execution failed. reason: Source is not a valid JSON message', 'steps.json2xml.ExecutionFailed'); const root = txt(kid(el, 'Options'), 'ObjectRootElementName') || 'Root'; msg.body = '<?xml version="1.0" encoding="UTF-8"?>' + IS.json2xml(o, root); hset(msg.headers, 'Content-Type', 'application/xml'); },
    XMLToJSON(x, el) { const src = txt(el, 'Source') || 'response'; const msg = src === 'request' ? x.req : x.resp; if (!msg) return; const d = xmlDoc(msg.body); if (!d) return fault(500, 'XMLToJSON: Execution failed. reason: Source is not a valid XML message', 'steps.xml2json.ExecutionFailed'); msg.body = J({ [d.documentElement.localName]: IS.xml2json(d.documentElement) }); hset(msg.headers, 'Content-Type', 'application/json'); },
    JSONThreatProtection(x, el, n) { const src = txt(el, 'Source') || 'request'; const msg = src === 'response' ? x.resp : x.req; if (!msg || !msg.body) return; const o = body2obj(msg.body); if (!o) return fault(500, `JSONThreatProtection[${n}]: Execution failed. reason: Invalid JSON`, 'steps.jsonthreatprotection.ExecutionFailed');
      const e = jsonLimits(o, { arr: +txt(el, 'ArrayElementCount'), depth: +txt(el, 'ContainerDepth'), obj: +txt(el, 'ObjectEntryCount'), name: +txt(el, 'ObjectEntryNameLength'), str: +txt(el, 'StringValueLength') }); if (e) return fault(500, `JSONThreatProtection[${n}]: Execution failed. reason: JSONThreatProtection[${n}]: ${e} at line 1`, 'steps.jsonthreatprotection.ExecutionFailed'); },
    XMLThreatProtection(x, el, n) { const src = txt(el, 'Source') || 'request'; const msg = src === 'response' ? x.resp : x.req; if (!msg || !msg.body) return; const d = xmlDoc(msg.body); if (!d) return fault(500, `XMLThreatProtection[${n}]: Execution failed. reason: Syntax error while parsing XML prologue`, 'steps.xmlthreatprotection.ExecutionFailed');
      const sl = kid(el, 'StructureLimits'); const nd = +txt(sl, 'NodeDepth'); const dep = e => 1 + Math.max(0, ...[...e.children].map(dep)); if (nd && dep(d.documentElement) > nd) return fault(500, `XMLThreatProtection[${n}]: Execution failed. reason: XMLThreatProtection[${n}]: Node depth exceeded ${nd} at line 1`, 'steps.xmlthreatprotection.ExecutionFailed');
      const ce = +txt(sl, 'ChildCount'); if (ce) { let bad = false; const walk = e => { if (e.children.length > ce) bad = true; [...e.children].forEach(walk); }; walk(d.documentElement); if (bad) return fault(500, `XMLThreatProtection[${n}]: Execution failed. reason: XMLThreatProtection[${n}]: Children count exceeded ${ce} at line 1`, 'steps.xmlthreatprotection.ExecutionFailed'); } },
    RegularExpressionProtection(x, el, n) {
      const check = (where, val, pats) => { for (const p of pats) { let re; try { re = new RegExp(p.textContent.trim().replace(/^\(\?i\)/, ''), /\(\?i\)/.test(p.textContent) ? 'i' : ''); } catch (e) { continue; } if (val && re.test(String(val))) return fault(400, `Regular Expression Threat Detected in ${n}: regex: ${p.textContent.trim()} input: ${val}`, 'steps.regexprotection.ThreatDetected', { where }); } return null; };
      for (const q of kids(el, 'QueryParam')) { const f = check('query param', (x.req.query || {})[q.getAttribute('name')], kids(q, 'Pattern')); if (f) return f; }
      for (const h of kids(el, 'Header')) { const f = check('header', hget(x.req.headers, h.getAttribute('name')), kids(h, 'Pattern')); if (f) return f; }
      for (const u of kids(el, 'URIPath')) { const f = check('URI path', x.req.suffix, kids(u, 'Pattern')); if (f) return f; }
      const jp = kid(el, 'JSONPayload'); if (jp) { const o = body2obj(x.req.body); for (const e of kids(jp, 'JSONPath')) { const f = check('JSON payload', jpath(o, txt(e, 'Expression')), kids(e, 'Pattern')); if (f) return f; } }
    },
    OAuthV2(x, el, n) {
      const op = txt(el, 'Operation') || 'VerifyAccessToken'; const T = A().tokens = Array.isArray(A().tokens) ? A().tokens : [];
      if (op === 'GenerateAccessToken') {
        const form = {}; String(x.req.body || '').split('&').forEach(kv => { const [k, ...v] = kv.split('='); if (k) form[decodeURIComponent(k)] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); }); Object.assign(form, x.req.query || {});
        const ba = basicOf(x.req.headers) || {}; const cid = form.client_id || ba.user; const sec = form.client_secret || ba.pwd; const gt = form.grant_type;
        const allowed = kids(kid(el, 'SupportedGrantTypes'), 'GrantType').map(g => g.textContent.trim()); if (!gt) return fault(400, 'Invalid Grant Type', 'oauth.v2.InvalidRequest');
        if (allowed.length && !allowed.includes(gt)) return fault(400, 'Unsupported Grant Type : ' + gt, 'oauth.v2.UnsupportedGrantType');
        const app = keyApps().find(a => a.key === cid); if (!app || app.secret !== sec) return fault(401, 'Invalid client identifier {0}', 'oauth.v2.InvalidClientIdentifier');
        const exp = +txt(el, 'ExpiresIn') || 3600000; const tok = Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 14); T.push({ t: tok, app: app.name, cid, exp: tnow() + exp, products: app.products }); if (T.length > 200) T.splice(0, T.length - 200);
        x.set(`oauthv2accesstoken.${n}.access_token`, tok); x.app = app.name;
        if (kid(el, 'GenerateResponse') && kid(el, 'GenerateResponse').getAttribute('enabled') !== 'false') x.short = { status: 200, headers: { 'Content-Type': 'application/json' }, body: J({ refresh_token_expires_in: '0', api_product_list: `[${app.products.join(', ')}]`, organization_name: IS.st().tenant || 'tenant', 'developer.email': app.dev, token_type: 'BearerToken', issued_at: String(tnow()), client_id: cid, access_token: tok, application_name: app.name, scope: '', expires_in: String(Math.round(exp / 1000)), refresh_count: '0', status: 'approved' }, null, 2) };
        return;
      }
      if (op === 'VerifyAccessToken') {
        const m = /^Bearer\s+(.+)$/i.exec(x.get('request.header.Authorization') || ''); if (!m) return fault(401, 'Invalid access token', 'oauth.v2.InvalidAccessToken');
        const t = T.find(z => z.t === m[1].trim()); if (!t) return fault(401, 'Invalid Access Token', 'keymanagement.service.invalid_access_token');
        if (t.exp < tnow()) return fault(401, 'Access Token expired', 'keymanagement.service.access_token_expired');
        if (!(A().products || []).some(pr => t.products.includes(pr.name) && (pr.apis || []).includes(x.p.name))) return fault(401, 'Invalid API call as no apiproduct match found', 'keymanagement.service.InvalidAPICallAsNoApiProductMatchFound');
        x.set('client_id', t.cid); x.set('apiproduct.name', t.products[0] || ''); x.app = t.app; return;
      }
      return fault(500, `Operation ${op} is not supported in MyBTP`, 'steps.oauth.v2.InvalidOperation');
    },
    GetOAuthV2Info(x, el, n) { const r = kid(el, 'AccessToken'); const t = (A().tokens || []).find(z => z.t === (r && x.get(r.getAttribute('ref')))); if (!t) return fault(401, 'Invalid Access Token', 'keymanagement.service.invalid_access_token'); x.set(`oauthv2accesstoken.${n}.client_id`, t.cid); x.set(`oauthv2accesstoken.${n}.expires_in`, String(Math.max(0, Math.round((t.exp - tnow()) / 1000)))); },
    SetOAuthV2Info(x, el, n) { kids(kid(el, 'Attributes'), 'Attribute').forEach(a => x.set(`oauthv2accesstoken.${n}.${a.getAttribute('name')}`, a.textContent.trim())); },
    ResponseCache(x, el, n, stream) {
      const key = kids(kid(el, 'CacheKey'), 'KeyFragment').map(k => k.getAttribute('ref') ? x.get(k.getAttribute('ref')) : k.textContent.trim()).join('__'); const ck = `${x.p.name}|${n}|${key}`; const C = A().cache;
      if (stream === 'req') { const c = C[ck]; if (c && c.exp > tnow()) { x.cacheState = 'hit'; x.set(`responsecache.${n}.cachehit`, 'true'); x.short = { status: c.status, headers: Object.assign({}, c.headers), body: c.body, cached: true }; } else { x.cacheState = 'miss'; x.set(`responsecache.${n}.cachehit`, 'false'); } return; }
      if (x.resp && x.resp.status < 300 && !x.fromCache) C[ck] = { status: x.resp.status, headers: Object.assign({}, x.resp.headers), body: x.resp.body, exp: tnow() + 1000 * (+txt(kid(el, 'ExpirySettings'), 'TimeoutInSec') || 300) };
    },
    LookupCache(x, el, n) { const key = kids(kid(el, 'CacheKey'), 'KeyFragment').map(k => k.getAttribute('ref') ? x.get(k.getAttribute('ref')) : k.textContent.trim()).join('__'); const c = A().cache[`var|${key}`]; x.set(`lookupcache.${n}.cachehit`, c && c.exp > tnow() ? 'true' : 'false'); if (c && c.exp > tnow()) x.set(txt(el, 'AssignTo'), c.v); },
    PopulateCache(x, el) { const key = kids(kid(el, 'CacheKey'), 'KeyFragment').map(k => k.getAttribute('ref') ? x.get(k.getAttribute('ref')) : k.textContent.trim()).join('__'); A().cache[`var|${key}`] = { v: x.get(txt(el, 'Source')), exp: tnow() + 1000 * (+txt(kid(el, 'ExpirySettings'), 'TimeoutInSec') || 300) }; },
    InvalidateCache(x, el) { const key = kids(kid(el, 'CacheKey'), 'KeyFragment').map(k => k.getAttribute('ref') ? x.get(k.getAttribute('ref')) : k.textContent.trim()).join('__'); Object.keys(A().cache).filter(k => k.endsWith('|' + key) || k === `var|${key}`).forEach(k => delete A().cache[k]); },
    Javascript(x, el, n) {
      const file = txt(el, 'ResourceURL').replace(/^jsc:\/\//, ''); const code = (x.p.scripts || {})[file]; if (code === undefined) return fault(500, `Execution of JavaScript ${n} failed: resource jsc://${file} not found. Create it under Scripts in the policy designer.`, 'steps.javascript.ScriptExecutionFailed');
      const msgObj = m => ({ get headers() { return m.headers; }, get content() { return m.body; }, set content(v) { m.body = String(v); }, get status() { return m.status; }, set status(v) { m.status = +v; } });
      const context = { getVariable: k => x.get(k), setVariable: (k, v) => x.set(k, v), removeVariable: k => x.set(k, undefined), proxyRequest: msgObj(x.req), targetRequest: msgObj(x.req), get targetResponse() { return msgObj(x.resp || (x.resp = { status: 200, headers: {}, body: '' })); }, get proxyResponse() { return msgObj(x.resp || (x.resp = { status: 200, headers: {}, body: '' })); }, flow: x.resp ? 'PROXY_RESP_FLOW' : 'PROXY_REQ_FLOW' };
      const logs = []; try { new Function('context', 'print', 'request', 'response', code)(context, (...a) => logs.push(a.join(' ')), context.proxyRequest, context.proxyResponse); } catch (e) { return fault(500, `Execution of JavaScript ${n} failed with error: Javascript runtime error: "${e.message}"`, 'steps.javascript.ScriptExecutionFailed'); }
      if (logs.length) x.set(`javascript.${n}.print`, logs.join('\n'));
    },
    Script(x, el, n) { const file = txt(el, 'ResourceURL').replace(/^py:\/\//, ''); const code = (x.p.scripts || {})[file]; if (code === undefined) return fault(500, `Execution of Python script ${n} failed: resource py://${file} not found.`, 'steps.script.ScriptExecutionFailed');
      String(code).split('\n').forEach(l => { const m = /flow\.setVariable\(\s*["']([^"']+)["']\s*,\s*["']?([^"')]*)["']?\s*\)/.exec(l); if (m) x.set(m[1], m[2]); }); },
    MessageLogging(x, el) { const sl = kid(el, 'Syslog'); const msg = tpl(txt(sl, 'Message'), x.get); A().logs = A().logs || []; A().logs.unshift({ at: new Date().toISOString(), api: x.p.name, host: txt(sl, 'Host'), msg }); if (A().logs.length > 200) A().logs.length = 200; },
    StatisticsCollector(x, el) { kids(kid(el, 'Statistics'), 'Statistic').forEach(s => { const v = x.get(s.getAttribute('ref')); x.dims[s.getAttribute('name')] = v === undefined || v === '' ? s.textContent.trim() : String(v); }); },
    ServiceCallout(x, el, n) {
      const conn = kid(el, 'HTTPTargetConnection'); const url = tpl(txt(conn, 'URL'), x.get); if (!url) return fault(500, `Execution of ServiceCallout ${n} failed. Reason: URL is not set`, 'steps.servicecallout.ExecutionFailed');
      const rq = kid(el, 'Request'); const rv = rq && rq.getAttribute('variable'); const m = (rv && x.msgs[rv]) || { verb: 'GET', headers: {}, body: '' };
      const r = backend(m.verb || 'GET', url, m.headers || {}, m.body || '', null); const out = txt(el, 'Response') || 'calloutResponse';
      if (!r.status || r.status >= 400) return fault(500, `Execution of ServiceCallout ${n} failed. Reason: ${r.status ? `ResponseCode ${r.status} is treated as error` : r.error}`, 'steps.servicecallout.ExecutionFailed');
      x.msgs[out] = { status: r.status, headers: r.headers, body: r.body }; x.set(out + '.content', r.body); x.set(out + '.status.code', String(r.status));
    },
    AccessEntity(x, el, n) { const id = kid(el, 'EntityIdentifier'); const v = id && x.get(id.getAttribute('ref')); const app = keyApps().find(a => a.key === v); if (app) x.set(`AccessEntity.${n}`, J({ App: { Name: app.name, Status: app.status, Credentials: { ConsumerKey: app.key, ApiProducts: app.products } } })); },
    GenerateJWT(x, el, n) { const secRef = kid(kid(el, 'SecretKey'), 'Value'); const secret = secRef ? x.get(secRef.getAttribute('ref')) : ''; if (secret === undefined || secret === '') return fault(500, `Failed to resolve variable ${secRef ? secRef.getAttribute('ref') : 'SecretKey'}`, 'steps.jwt.FailedToResolveVariable');
      const exp = txt(el, 'ExpiresIn') || '1h'; const em = /^(\d+)([smhd]?)$/.exec(exp) || [0, 3600, 's']; const secs = +em[1] * ({ s: 1, m: 60, h: 3600, d: 86400 }[em[2] || 's']); const iat = Math.floor(tnow() / 1000);
      const head = b64u(J({ alg: txt(el, 'Algorithm') || 'HS256', typ: 'JWT' })); const pay = b64u(J(Object.assign({ sub: txt(el, 'Subject') || undefined, iss: txt(el, 'Issuer') || undefined, aud: txt(el, 'Audience') || undefined, iat, exp: iat + secs, jti: uid() }, Object.fromEntries(kids(kid(el, 'AdditionalClaims'), 'Claim').map(c => [c.getAttribute('name'), c.getAttribute('ref') ? x.get(c.getAttribute('ref')) : c.textContent.trim()])))));
      x.set(txt(el, 'OutputVariable') || 'jwt-variable', `${head}.${pay}.${sig(head + '.' + pay, secret)}`); },
    VerifyJWT(x, el, n) { const src = txt(el, 'Source') || 'request.header.authorization'; const tok = String(x.get(src) || '').replace(/^Bearer\s+/i, ''); const parts = tok.split('.'); if (parts.length !== 3) return fault(401, `Invalid token: policy(${n})`, 'steps.jwt.InvalidToken');
      const secRef = kid(kid(el, 'SecretKey'), 'Value'); const secret = secRef ? x.get(secRef.getAttribute('ref')) : ''; if (sig(parts[0] + '.' + parts[1], secret) !== parts[2]) return fault(401, `Invalid token: policy(${n})`, 'steps.jwt.InvalidToken');
      const pl = JSON.parse(unb64u(parts[1]) || '{}'); if (pl.exp && pl.exp * 1000 < tnow()) return fault(401, `The Token has expired: policy(${n})`, 'steps.jwt.TokenExpired'); Object.entries(pl).forEach(([k, v]) => x.set(`jwt.${n}.claim.${k}`, String(v))); x.set(`jwt.${n}.valid`, 'true'); },
    DecodeJWT(x, el, n) { const tok = String(x.get(txt(el, 'Source') || 'request.header.authorization') || '').replace(/^Bearer\s+/i, ''); const parts = tok.split('.'); const pl = parts.length === 3 && unb64u(parts[1]); if (!pl || !isJson(pl)) return fault(401, `Invalid token: policy(${n})`, 'steps.jwt.FailedToDecode'); Object.entries(JSON.parse(pl)).forEach(([k, v]) => x.set(`jwt.${n}.claim.${k}`, String(v))); x.set(`jwt.${n}.decoded.header.alg`, (JSON.parse(unb64u(parts[0]) || '{}')).alg || ''); },
  };
  IS.apPolicyTypes = Object.keys(P);

  /* one call to an API proxy */
  function apiCall(req) {
    const t0 = performance.now(); const method = String(req.method || 'GET').toUpperCase(); let u; try { u = new URL(req.url); } catch (e) { return { status: 0, error: `Invalid URL ${req.url}` }; }
    const host = u.host.toLowerCase().replace(/:443$/, ''); const path = decodeURIComponent(u.pathname); const vh = VH().find(v => String(v.host).toLowerCase() === host) || { alias: 'default' };
    const out = (status, headers, body, x2) => { const r = { status, reason: (x2 && x2.reason) || REASON[status] || '', headers: Object.assign({}, headers), body: body === undefined ? '' : body, ms: Math.max(8, Math.round(performance.now() - t0 + (x2 && x2.tms ? x2.tms : 0) + 25 + Math.random() * 30)) }; return Object.assign(r, x2 && x2.extra || {}); };
    const fjson = f => J({ fault: { faultstring: f.faultstring, detail: { errorcode: f.errorcode } } });
    const cands = A().proxies.filter(p => p.status === 'Deployed' && (p.vhost || 'default') === vh.alias && (path === p.base || path.startsWith(p.base.replace(/\/$/, '') + '/'))).sort((a, b) => b.base.length - a.base.length);
    const p = cands[0];
    if (!p) return out(404, { 'Content-Type': 'application/json' }, fjson({ faultstring: `Unable to identify proxy for host: ${vh.alias} and url: ${path}`, errorcode: 'messaging.adaptors.http.flow.ApplicationNotFound' }));
    const headers = {}; Object.entries(req.headers || {}).forEach(([k, v]) => { headers[k] = String(v); });
    const query = qOf(u); const suffix = path.slice(p.base.replace(/\/$/, '').length) || '';
    const x = { p, req: { verb: method, headers, query, body: req.body || '', suffix }, resp: null, vars: {}, msgs: {}, dims: {}, app: '', steps: [], cur: null, fault: null, short: null };
    const special = k => {
      let m; const kl = k.toLowerCase();
      if ((m = /^request\.header\.(.+?)(\.values)?$/i.exec(k))) return hget(x.req.headers, m[1]);
      if ((m = /^request\.queryparam\.(.+)$/i.exec(k))) return x.req.query[m[1]];
      if ((m = /^request\.formparam\.(.+)$/i.exec(k))) { const f = {}; String(x.req.body || '').split('&').forEach(kv => { const [a, ...b] = kv.split('='); if (a) f[decodeURIComponent(a)] = decodeURIComponent(b.join('=')); }); return f[m[1]]; }
      if ((m = /^response\.header\.(.+)$/i.exec(k))) return x.resp ? hget(x.resp.headers, m[1]) : undefined;
      if (kl === 'request.verb') return x.req.verb; if (kl === 'request.uri') return p.base + x.req.suffix + (u.search || ''); if (kl === 'request.path') return p.base + x.req.suffix; if (kl === 'request.querystring') return u.search.replace(/^\?/, ''); if (kl === 'request.content') return x.req.body;
      if (kl === 'proxy.pathsuffix') return x.req.suffix; if (kl === 'proxy.basepath') return p.base; if (kl === 'proxy.url') return req.url; if (kl === 'client.ip') return '203.0.113.10'; if (kl === 'system.time') return new Date().toUTCString(); if (kl === 'system.timestamp') return String(tnow());
      if (kl === 'apiproxy.name') return p.name; if (kl === 'apiproxy.revision') return String(p.dep ? p.dep.rev : p.rev); if (kl === 'environment.name') return 'prod'; if (kl === 'virtualhost.name') return vh.alias; if (kl === 'organization.name') return IS.st().tenant || 'tenant';
      if (kl === 'response.status.code') return x.resp ? String(x.resp.status) : undefined; if (kl === 'response.content') return x.resp ? x.resp.body : undefined; if (kl === 'message.content') return (x.resp || x.req).body;
      if (kl === 'target.url') return x.targetUrl; if (kl === 'fault.name') return x.fault ? x.fault.errorcode.split('.').pop() : undefined; if (kl === 'error.message') return x.fault ? x.fault.faultstring : undefined;
      if ((m = /^([\w-]+)\.content$/.exec(k)) && x.msgs[m[1]]) return x.msgs[m[1]].body;
      return Object.prototype.hasOwnProperty.call(x.vars, k) ? x.vars[k] : undefined;
    };
    x.get = k => { if (!k) return undefined; const v = special(String(k).trim()); if (x.cur && v !== undefined) x.cur.read.push([k, String(v).slice(0, 300)]); return v; };
    x.set = (k, v) => { if (!k) return; let m; if ((m = /^request\.header\.(.+)$/i.exec(k))) { if (v === undefined) hdel(x.req.headers, m[1]); else hset(x.req.headers, m[1], String(v)); } else if ((m = /^response\.header\.(.+)$/i.exec(k)) && x.resp) hset(x.resp.headers, m[1], String(v)); else if (/^request\.queryparam\./i.test(k)) x.req.query[k.split('.').slice(2).join('.')] = String(v); else if (k === 'response.content' && x.resp) x.resp.body = String(v); else if (k === 'request.content') x.req.body = String(v); else if (v === undefined) delete x.vars[k]; else x.vars[k] = String(v); if (x.cur) x.cur.set.push([k, v === undefined ? '(removed)' : String(v).slice(0, 300)]); };
    const step = (k, label, o) => { const s = Object.assign({ k, label, read: [], set: [] }, o || {}); x.steps.push(s); return s; };
    const cstep = (label, cond, o) => { const s = step('cond', label, o); const prev = x.cur; x.cur = s; const ok = evalCond(cond, x.get); x.cur = prev; s.ok = ok; return ok; };
    const runList = (list, stream, where) => {
      for (const name of list) {
        const pol = p.pol[name]; if (!pol) continue; const d = xmlDoc(pol.xml); const el = d && d.documentElement;
        if (!el) { step('error', `${name}: the policy XML is not valid`, { err: true }); x.fault = fault(500, `Policy ${name} has an invalid XML payload`, 'steps.InvalidPolicyXML'); return; }
        if (el.getAttribute('enabled') === 'false') { step('policy', name, { type: pol.type, skip: 'disabled', where }); continue; }
        if (pol.cond) { const ok = cstep(`Condition: ${pol.cond}`, pol.cond, { where }); if (!ok) { step('policy', name, { type: pol.type, skip: 'condition false', where }); continue; } }
        const s = step('policy', name, { type: pol.type, where }); x.cur = s; const h = P[el.localName] || P[pol.type];
        let f = null; try { f = h ? h(x, el, name, stream) : null; } catch (e) { f = fault(500, `Execution of ${name} failed: ${e.message}`, 'steps.ExecutionFailed'); }
        x.cur = null; if (!h) s.note = 'Runs as configured (no runtime effect in MyBTP).';
        if (f) { s.err = f.faultstring || 'Raise Fault'; if (el.getAttribute('continueOnError') === 'true') { s.note = 'continueOnError="true": the flow continues.'; x.set(`${name}.failed`, 'true'); continue; } x.fault = f; step('error', f.custom ? `Raise Fault ${name}: ${f.custom.status}` : `${f.errorcode}: ${f.faultstring}`, { err: true }); return; }
        if (x.short) return;
      }
    };
    const condFlow = ep => { const e = p.ep[ep]; const flows = ep === 'proxy' ? [...IS.resFlows(p).map(r => Object.assign({ req: [], resp: [] }, e.cond.find(c => c.name === r.name) || {}, { name: r.name, cond: r.cond })), ...e.cond.filter(c => !IS.resFlows(p).some(r => r.name === c.name))] : e.cond;
      for (const f of flows) { if (cstep(`${ep === 'proxy' ? 'Proxy' : 'Target'} flow ${f.name}: ${f.cond}`, f.cond)) return f; } return null; };
    // request flows
    step('flow', `ProxyEndpoint: default · ${method} ${p.base}${suffix}`, { phase: 'proxy' }); step('state', 'PROXY_REQ_FLOW');
    const pe = p.ep.proxy; const pf = condFlow('proxy');
    runList(pe.pre.req, 'req', 'Proxy PreFlow'); if (!x.fault && !x.short && pf) runList(pf.req || [], 'req', `Proxy flow ${pf.name}`); if (!x.fault && !x.short) runList(pe.post.req, 'req', 'Proxy PostFlow');
    let tms = 0; let target = null;
    if (!x.fault && !x.short) {
      const rule = (p.rules || []).find(r => evalCond(r.cond, x.get)); target = rule ? rule.target : 'default'; step('cond', `Route rule ${rule ? rule.name : 'default'}${rule && rule.cond ? ': ' + rule.cond : ''}`, { ok: true });
      if (target) {
        step('state', 'TARGET_REQ_FLOW'); step('flow', 'TargetEndpoint: default', { phase: 'target' }); const te = p.ep.target; const tf = condFlow('target');
        runList(te.pre.req, 'req', 'Target PreFlow'); if (!x.fault && !x.short && tf) runList(tf.req || [], 'req', `Target flow ${tf.name}`); if (!x.fault && !x.short) runList(te.post.req, 'req', 'Target PostFlow');
        if (!x.fault && !x.short) {
          const t = p.target; let base = ''; let prov = null;
          if (t.kind === 'provider') { prov = A().providers.find(v => v.name === t.provider); if (prov) base = `${prov.ssl === false ? 'http' : 'https'}://${prov.host}:${prov.port}${t.path || ''}`; }
          else if (t.kind === 'proxy') { const tp = IS.proxy(t.proxy); base = tp ? IS.apiUrl(tp) : ''; } else base = t.url || '';
          const sfx = x.req.pathOverride !== undefined ? x.req.pathOverride : x.req.suffix; const qs = Object.entries(x.req.query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`.replace(/%24/g, '$').replace(/%2C/gi, ',')).join('&');
          x.targetUrl = base.replace(/\/$/, '') + sfx + (qs ? '?' + qs : ''); step('state', 'REQ_SENT'); step('target', `${x.req.verb} ${x.targetUrl}`, { phase: 'target' });
          const r = base ? backend(x.req.verb, x.targetUrl, x.req.headers, x.req.body, prov) : { status: 0, error: 'The target endpoint has no URL' };
          tms = 60 + Math.round(Math.random() * 180);
          if (!r.status) { x.fault = fault(503, r.error || 'The Service is temporarily unavailable', r.errorcode || 'messaging.adaptors.http.flow.ServiceUnavailable'); step('error', `Target: ${r.error}`, { err: true }); }
          else if (r.error && r.status >= 500) { x.fault = fault(r.status, r.error, r.errorcode || 'messaging.adaptors.http.flow.ServiceUnavailable'); step('error', `Target: ${r.error}`, { err: true }); }
          else { x.resp = { status: r.status, headers: Object.assign({}, r.headers), body: r.body }; step('state', `RESP_START · ${r.status} ${REASON[r.status] || ''}`); }
        }
      } else step('flow', 'No target endpoint (null route): the proxy answers itself', { phase: 'proxy' });
    }
    const shorted = !!x.short; if (x.short) { x.resp = Object.assign({ headers: {} }, x.short); x.fromCache = !!x.short.cached; step('state', x.short.cached ? 'Response served from the cache: the target is not called' : 'The policy generated the response'); x.short = null; }
    // response flows (skipped after a fault: the DefaultFaultRule answers)
    if (!x.fault) {
      if (!x.resp) x.resp = { status: 200, headers: {}, body: '' };
      if (target && !shorted) { step('state', 'TARGET_RESP_FLOW'); const te = p.ep.target; const tf = (te.cond || []).find(f => evalCond(f.cond, x.get)); runList(te.pre.resp, 'resp', 'Target PreFlow'); if (!x.fault && tf) runList(tf.resp || [], 'resp', `Target flow ${tf.name}`); if (!x.fault) runList(te.post.resp, 'resp', 'Target PostFlow'); }
      if (!x.fault) { step('state', 'PROXY_RESP_FLOW'); runList(pe.pre.resp, 'resp', 'Proxy PreFlow'); if (!x.fault && pf) runList(pf.resp || [], 'resp', `Proxy flow ${pf.name}`); if (!x.fault) runList(pe.post.resp, 'resp', 'Proxy PostFlow'); }
    }
    let res;
    if (x.fault) { step('state', 'ERROR · DefaultFaultRule'); const f = x.fault; res = f.custom ? out(f.custom.status, f.custom.headers, f.custom.body, { reason: f.custom.reason, tms }) : out(f.status, { 'Content-Type': 'application/json' }, fjson(f), { tms }); }
    else res = out(x.resp.status || 200, x.resp.headers, typeof x.resp.body === 'string' ? x.resp.body : J(x.resp.body), { reason: x.resp.reason, tms });
    step('state', `RESP_SENT · ${res.status} ${res.reason}`);
    // analytics and debug
    const errKind = x.fault ? (x.fault.custom ? 'policy' : /^messaging\.adaptors|ServiceUnavailable/.test(x.fault.errorcode) ? 'target' : 'policy') : res.status >= 400 ? 'target' : '';
    A().calls.push({ t: new Date().toISOString(), api: p.name, app: x.app || '', verb: method, path: suffix || '/', st: res.status, ms: res.ms, tms, err: errKind, errName: x.fault ? String(x.fault.errorcode || '').split('.').pop() : '', dims: Object.keys(x.dims).length ? x.dims : undefined, via: req.via || '',
      ua: hget(headers, 'user-agent') || (req.via === 'test console' ? navigator.userAgent : ''), turl: x.targetUrl ? x.targetUrl.split('?')[0] : '', prov: p.target.kind === 'provider' ? p.target.provider : '', cache: x.cacheState || undefined });
    if (A().calls.length > 6000) A().calls.splice(0, A().calls.length - 6000);
    const dbg = A().debug[p.name]; if (dbg && dbg.on && dbg.until > tnow() && dbg.tx.length < 20) dbg.tx.push({ id: uid('tx'), at: new Date().toISOString(), verb: method, uri: p.base + suffix + (u.search || ''), status: res.status, ms: res.ms, steps: x.steps, app: x.app, ph: { proxyEp: 'default', reqHeaders: headers, reqContent: req.body || '', vars: Object.assign({}, x.vars), targetEp: target ? 'default' : '', targetUrl: x.targetUrl || '', respHeaders: res.headers, respContent: String(res.body).slice(0, 20000) } });
    else if (dbg && dbg.on && dbg.until <= tnow()) dbg.on = false;
    save(); emit('ap-call', { api: p.name, status: res.status, path: suffix || '/', verb: method, fault: x.fault ? String(x.fault.errorcode || 'RaiseFault') : '', app: x.app || '', cached: !!x.fromCache, via: req.via || '', policies: x.steps.filter(s => s.k === 'policy' && !s.skip).map(s => s.type) });
    res.steps = x.steps; return res;
  }
  IS.apiCall = apiCall;
  IS.apBackend = backend;

  // calls from BAS, notebooks and the HTTP clients of MyBTP reach the proxies (and the demo back ends) through the AI Core dispatcher hook
  if (window.AIC) {
    AIC.ext = AIC.ext || [];
    const DEMO_HOSTS = ['services.odata.org', 'sapes5.sapdevcenter.com', 'sandbox.api.sap.com'];
    AIC.ext.push((req, uu) => { const h = uu.host.toLowerCase(); if (isApimHost(h) && IS.active('apim')) { const r = apiCall({ method: req.method, url: req.url, headers: req.headers, body: typeof req.body === 'string' ? req.body : req.body ? J(req.body) : '', via: req.via || 'client' }); return { status: r.status, body: r.body, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), ms: r.ms }; }
      if (DEMO_HOSTS.includes(uu.hostname.toLowerCase())) { const r = backend(req.method, req.url, req.headers || {}, typeof req.body === 'string' ? req.body : '', null); return r.status ? { status: r.status, body: r.body, headers: r.headers } : { status: 503, body: r.error }; } return null; });
    const ext0 = AIC.extHost; AIC.extHost = h => (ext0 && ext0(h)) || (IS.active && IS.active('apim') && isApimHost(h)) || DEMO_HOSTS.includes(String(h).toLowerCase().replace(/:\d+$/, ''));
  }

  /* ===================================================== Test › APIs (API Test Console) ===================================================== */
  const prettyXml = s => { let pad = 0; return String(s).replace(/>\s*</g, '>\n<').split('\n').map(l => { if (/^<\/\w/.test(l)) pad = Math.max(0, pad - 1); const o = '  '.repeat(pad) + l; if (/^<\w[^>]*[^/]>$/.test(l) && !/<\/\w[^>]*>$/.test(l) && !/^<\?/.test(l)) pad++; return o; }).join('\n'); };
  const pretty = (b, ct) => { const s = String(b || ''); if (/json/i.test(ct || '') || /^\s*[{[]/.test(s)) { try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { /* not JSON */ } } if (/xml/i.test(ct || '') || /^\s*</.test(s)) return prettyXml(s); return s; };
  const tcUrl = p => (p.cell ? p.url : IS.apiUrl(p)); // APIs of the Integration Cell bring their address along
  const tcOf = p => { const u = UI(); if (!u.tc || u.tc.api !== p.name) { const r0 = p.res[0]; u.tc = { api: p.name, url: tcUrl(p) + (r0 ? r0.path : ''), res: r0 ? r0.id : '', auth: 'None', user: '', pwd: '', method: 'GET', headers: [], params: [], body: '', resp: null, rtab: 'Body' }; } return u.tc; };
  const VERBS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  function sendTc(p) {
    const t = UI().tc; readTc(); let url = t.url.trim(); const ps = t.params.filter(r => r.k); const enc = v => encodeURIComponent(v).replace(/%24/g, '$').replace(/%2C/gi, ',');
    if (ps.length) url += (url.includes('?') ? '&' : '?') + ps.map(r => `${enc(r.k)}=${enc(r.v)}`).join('&');
    const headers = {}; t.headers.filter(r => r.k).forEach(r => { headers[r.k] = r.v; }); if (t.auth === 'Basic' && t.user) headers.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(`${t.user}:${t.pwd}`)));
    const body = ['POST', 'PUT', 'PATCH'].includes(t.method) ? t.body : '';
    let r; let hostOk = true; try { hostOk = isApimHost(new URL(url).host); } catch (e) { r = { status: 0, error: `Invalid URL: ${url}` }; }
    if (!r) r = hostOk ? apiCall({ method: t.method, url, headers, body, via: 'test console' }) : (window.AIC && AIC.request ? AIC.request({ method: t.method, url, headers, body }) : { status: 0, error: 'Unknown host' });
    t.resp = { status: r.status, reason: r.reason || REASON[r.status] || '', ms: r.ms, headers: r.headers || {}, body: typeof r.body === 'string' ? r.body : r.body === undefined ? '' : J(r.body), error: r.error, at: new Date().toISOString() };
    emit('ap-test', { api: p.name, status: r.status, method: t.method, url }); render();
  }
  function readTc() { const t = UI().tc; if (!t) return; const v = id => { const e = $('#' + id); return e ? e.value : undefined; };
    if (v('apTcUrl') !== undefined) t.url = v('apTcUrl'); if (v('apTcUser') !== undefined) t.user = v('apTcUser'); if (v('apTcPwd') !== undefined) t.pwd = v('apTcPwd'); if (v('apTcBody') !== undefined) t.body = v('apTcBody');
    $$('.amt-tch').forEach(e => { const r = t[e.dataset.l][+e.dataset.i]; if (r) r[e.dataset.f] = e.value; }); }
  const kvRows = (t, l, label, addLabel) => `<div class="amt-tcs"><div class="is-ctb"><h4>${label}</h4><span class="grow"></span>${B(addLabel, () => { readTc(); t[l].push({ k: '', v: '' }); render(); }, 'Transparent', `icon="add" id="apTcAdd-${l}"`)}</div>
    ${t[l].length ? `<table class="is-tbl amt-kv"><tr><th>${l === 'headers' ? 'Header' : 'Parameter'}</th><th>Value</th><th></th></tr>${t[l].map((r, i) => `<tr><td><ui5-input class="amt-tch" data-l="${l}" data-i="${i}" data-f="k" value="${esc(r.k)}" placeholder="${l === 'headers' ? 'APIKey' : '$format'}"></ui5-input></td><td><ui5-input class="amt-tch" data-l="${l}" data-i="${i}" data-f="v" value="${esc(r.v)}" placeholder="${l === 'headers' ? 'value' : 'json'}"></ui5-input></td><td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { readTc(); t[l].splice(i, 1); render(); })}"></ui5-button></td></tr>`).join('')}</table>` : `<p class="muted small">No ${l === 'headers' ? 'request headers' : 'URL parameters'}.</p>`}</div>`;
  // the console of Test › APIs and of the Test Environment in the Developer Hub (o.hub)
  IS.apConsole = (all, o = {}) => {
    const q = (UI().tq || '').toLowerCase(); const list = all.filter(p => !q || (p.name + p.title).toLowerCase().includes(q));
    const sel = all.find(p => p.name === IS.ui.apTest || p.id === IS.ui.apTest) || all.find(p => p.status === 'Deployed') || all[0]; if (sel) IS.ui.apTest = sel.name;
    const left = `<div class="is-card amt-tcl"><h3>APIs (${list.length})</h3><ui5-input id="apTcQ" class="is-search" placeholder="Search" value="${esc(UI().tq || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <div class="amt-tcapis">${list.map(p => `<a class="amt-tca ${sel && sel.name === p.name ? 'on' : ''}" data-api="${esc(p.name)}" data-cb="${cb(() => { IS.ui.apTest = p.name; render(); })}"><b>${esc(p.title || p.name)}</b><span class="muted small">${esc(p.base)} · ${p.status === 'Deployed' ? 'Deployed' : 'Not deployed'}</span></a>`).join('') || '<div class="is-empty">No APIs</div>'}</div></div>`;
    if (!sel) return { html: `<div class="amt-tc">${left}<div class="is-card"><div class="is-empty">Create an API proxy on Design › APIs first.</div></div></div>`, after: null };
    const t = tcOf(sel); const res = sel.res.find(r => r.id === t.res); const meths = res ? (sel.stype === 'ODATA' ? ['GET', 'POST', 'PUT', 'DELETE'] : res.methods) : VERBS;
    const r = t.resp; const ct = r ? (hget(r.headers, 'content-type') || '') : '';
    const respTabs = ['Body', 'Body (Raw)', 'Headers', 'Cookies'];
    const cookies = r ? String(hget(r.headers, 'set-cookie') || '').split(/,(?=[^;]+=)/).filter(Boolean) : [];
    const respHtml = !r ? '<p class="muted">Choose Send to call the API. The response appears here.</p>' : r.error && !r.status ? `<ui5-message-strip design="Negative" hide-close-button>${esc(r.error)}</ui5-message-strip>`
      : `<div class="amt-tcst"><span class="amt-code c${String(r.status)[0]}" id="apTcStatus">${r.status} ${esc(r.reason)}</span><span class="muted small">${r.ms} ms · ${String(r.body).length} bytes</span></div>
        <div class="ism-tabs">${respTabs.map(k => `<a class="${t.rtab === k ? 'on' : ''}" id="apTcR-${k.replace(/\W/g, '')}" data-cb="${cb(() => { readTc(); t.rtab = k; render(); })}">${k}</a>`).join('')}</div>
        ${t.rtab === 'Headers' ? `<table class="is-tbl" id="apTcRh"><tr><th>Header</th><th>Value</th></tr>${Object.entries(r.headers).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(v)}</td></tr>`).join('')}</table>`
          : t.rtab === 'Cookies' ? (cookies.length ? `<table class="is-tbl"><tr><th>Cookie</th></tr>${cookies.map(c => `<tr><td class="mono">${esc(c)}</td></tr>`).join('')}</table>` : '<p class="muted small">The response sets no cookies.</p>')
          : t.rtab === 'Body (Raw)' ? `<div class="is-ctb"><span class="grow"></span>${B('Use as Request', () => { readTc(); t.body = r.body; if (!['POST', 'PUT', 'PATCH'].includes(t.method)) t.method = 'POST'; render(); }, 'Transparent', 'id="apTcUse"')}</div><textarea class="is-xml amt-raw" id="apTcRaw" readonly>${esc(r.body)}</textarea>`
          : `<pre class="amt-body" id="apTcBodyOut">${esc(pretty(r.body, ct))}</pre>`}`;
    const html = `<div class="amt-tc">${left}
      <div class="is-card amt-tcr">${o.hub ? '<h3>API Test Console</h3>' : learn(`The console sends real calls through the <b>deployed</b> proxy: the policies run, the call is counted on <b>Monitor › APIs</b>, and with a debug session it appears in the <b>Debug</b> viewer. ${sel.status === 'Deployed' ? '' : '<b>This API is not deployed</b>: calls return "Unable to identify proxy".'}`, 'docs')}
        <div class="amt-tcrow"><ui5-label show-colon>URL</ui5-label><ui5-input id="apTcUrl" value="${esc(t.url)}"></ui5-input></div>
        <div class="amt-tcrow2">${sel.res.length ? `<div><ui5-label show-colon>Resource</ui5-label><ui5-select id="apTcRes">${sel.res.map(x2 => `<ui5-option value="${x2.id}" ${x2.id === t.res ? 'selected' : ''}>${esc(x2.path)}</ui5-option>`).join('')}</ui5-select></div>` : ''}
          <div><ui5-label show-colon>Authentication</ui5-label><ui5-select id="apTcAuth"><ui5-option value="None" ${t.auth === 'None' ? 'selected' : ''}>None</ui5-option><ui5-option value="Basic" ${t.auth === 'Basic' ? 'selected' : ''}>Basic Authentication</ui5-option></ui5-select></div>
          ${t.auth === 'Basic' ? `<div><ui5-label show-colon>User Name</ui5-label><ui5-input id="apTcUser" value="${esc(t.user)}"></ui5-input></div><div><ui5-label show-colon>Password</ui5-label><ui5-input id="apTcPwd" type="Password" value="${esc(t.pwd)}"></ui5-input></div>` : ''}</div>
        <div class="amt-verbs" id="apTcVerbs">${VERBS.map(v => `<ui5-toggle-button class="amt-vb" data-v="${v}" ${t.method === v ? 'pressed' : ''} ${meths.includes(v) ? '' : 'disabled'} data-cb="${cb(() => { readTc(); t.method = v; render(); })}">${v}</ui5-toggle-button>`).join('')}</div>
        ${kvRows(t, 'headers', 'Headers', 'Add Request Headers')}${kvRows(t, 'params', 'URL Params', 'Add URL Params')}
        ${['POST', 'PUT', 'PATCH'].includes(t.method) ? `<div class="amt-tcs"><h4>Request Body</h4><textarea class="is-xml amt-rb" id="apTcBody" spellcheck="false" placeholder='{ "name": "value" }'>${esc(t.body)}</textarea></div>` : ''}
        <div class="is-ctb amt-tcsend">${B('Send', () => sendTc(sel), 'Emphasized', 'id="apTcSend" icon="paper-plane"')}<span class="grow"></span>${sel.cell ? '' : B('Launch API Viewer', () => go(IS.AP('api', encodeURIComponent(sel.name), 'debug')), 'Transparent', 'id="apTcViewer"')}${o.hub ? '' : B('Debug', () => go(IS.AP('api', encodeURIComponent(sel.name), 'debug')), 'Transparent', 'id="apTcDebug" icon="syntax"')}</div>
        <div class="amt-tcs amt-resp"><h4>Response</h4>${respHtml}</div></div></div>`;
    return { html, after: () => {
      const qi = $('#apTcQ'); if (qi) qi.addEventListener('input', () => { clearTimeout(qi._t); qi._t = setTimeout(() => { UI().tq = qi.value; render(); const n = $('#apTcQ'); n && n.focus(); }, 300); });
      const rs = $('#apTcRes'); if (rs) rs.addEventListener('change', () => { readTc(); const x2 = sel.res.find(z => z.id === rs.selectedOption.value); if (x2) { t.res = x2.id; t.url = tcUrl(sel) + x2.path; if (sel.stype !== 'ODATA' && !x2.methods.includes(t.method)) t.method = x2.methods[0] || 'GET'; } render(); });
      const au = $('#apTcAuth'); if (au) au.addEventListener('change', () => { readTc(); t.auth = au.selectedOption.value; render(); });
      const ui = $('#apTcUrl'); if (ui) ui.addEventListener('keydown', e => { if (e.key === 'Enter') sendTc(sel); });
    } };
  };
  IS.pages['test/apis'] = () => { if (!IS.active('apim')) return IS.noApim(); const c = IS.apConsole(A().proxies);
    return { title: 'API Test Console', html: `<div class="is-page">${IS.objHead([], 'API Test Console', 'lab', '', 'Test the runtime behavior of your API proxies')}${c.html}</div>`, after: c.after }; };

  /* ===================================================== Debug viewer ===================================================== */
  const SICON = { flow: 'hint', cond: 'decision', state: 'process', target: 'outgoing-call', error: 'error', exec: 'accept' };
  IS.debugPage = p => {
    const D = A().debug; const s = D[p.name] || null; if (s && s.on && s.until <= tnow()) { s.on = false; save(); }
    const u = UI(); u.dbg = u.dbg && u.dbg.api === p.name ? u.dbg : { api: p.name, tx: null, step: null };
    const txs = s ? s.tx : []; const tx = txs.find(t => t.id === u.dbg.tx) || txs[txs.length - 1] || null;
    const start = () => { D[p.name] = { on: true, start: tnow(), until: tnow() + 600000, tx: [] }; u.dbg.tx = null; u.dbg.step = null; emit('ap-debug', { api: p.name, act: 'start' }); commit('Debug session started: send requests to the API now'); };
    const stop = () => { if (s) s.on = false; emit('ap-debug', { api: p.name, act: 'stop', n: txs.length }); commit('Debug session stopped'); };
    const acts = (s && s.on ? B('Stop Debug', stop, 'Transparent', 'id="apDbgStop" icon="stop"') + B('Refresh', () => render(), 'Transparent', 'id="apDbgRefresh" icon="refresh"') : B('Start Debug', start, 'Emphasized', 'id="apDbgStart" icon="media-play"'))
      + B('Test', () => { IS.ui.apTest = p.name; go(H('test', 'apis')); }, 'Transparent', 'id="apDbgTest" icon="lab"');
    const sub = s && s.on ? `<span class="is-st Positive">${I('media-play')}Debugging</span> <span class="muted">· ${txs.length} of 20 transactions · stops automatically at ${new Date(s.until).toLocaleTimeString()}</span>` : `<span class="muted">${txs.length ? `Session stopped · ${txs.length} transactions captured` : 'No debug session'}</span>`;
    const stepRow = (st, i) => { const ic = st.k === 'policy' ? IS.polIcon(st.type) : SICON[st.k] || 'hint'; const on = u.dbg.step === i;
      return `<a class="amt-ds ${st.k} ${st.err ? 'err' : ''} ${st.skip ? 'skip' : ''} ${st.k === 'cond' ? (st.ok ? 'yes' : 'no') : ''} ${on ? 'on' : ''}" data-i="${i}" data-cb="${cb(() => { u.dbg.step = i; render(); })}">${I(ic)}<span class="amt-dsl">${esc(st.k === 'policy' ? `${st.label} (${IS.polLabel(st.type)})` : st.label)}</span>${st.k === 'cond' ? `<span class="amt-dsr">${st.ok ? 'true' : 'false'}</span>` : st.skip ? `<span class="amt-dsr">skipped: ${esc(st.skip)}</span>` : st.err ? '<span class="amt-dsr">error</span>' : ''}</a>`; };
    const kv = o => { const e = Object.entries(o || {}); return e.length ? `<table class="is-tbl amt-dkv">${e.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(String(v).slice(0, 500))}</td></tr>`).join('')}</table>` : '<p class="muted small">None</p>'; };
    const st = tx && u.dbg.step !== null ? tx.steps[u.dbg.step] : null;
    const details = !tx ? '' : st ? `<h3>${esc(st.k === 'policy' ? st.label : st.label.split(':')[0])}</h3>${st.k === 'policy' ? `<p class="muted small">${esc(IS.polLabel(st.type))}${st.where ? ' · ' + esc(st.where) : ''}${st.skip ? ' · skipped (' + esc(st.skip) + ')' : ''}</p>` : `<p class="small">${esc(st.label)}</p>`}${st.err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(st.err)}</ui5-message-strip>` : ''}${st.note ? `<p class="small muted">${esc(st.note)}</p>` : ''}
      <h4>Variables Read</h4>${kv(Object.fromEntries((st.read || []).map(([k, v]) => [k, v])))}<h4>Variables Read and Assigned</h4>${kv(Object.fromEntries((st.set || []).map(([k, v]) => [k, v])))}`
      : `<h3>Phase Details</h3><h4>Proxy Endpoint</h4><p class="small">${esc(tx.ph.proxyEp)}</p><h4>Request Headers</h4>${kv(tx.ph.reqHeaders)}<h4>Request Content</h4><pre class="amt-body sm">${esc(tx.ph.reqContent || '(empty)')}</pre>
        <h4>Target Endpoint</h4><p class="small mono">${esc(tx.ph.targetEp ? `${tx.ph.targetEp} · ${tx.ph.targetUrl}` : 'none (no target called)')}</p><h4>Response Headers</h4>${kv(tx.ph.respHeaders)}<h4>Response Content</h4><pre class="amt-body sm">${esc(pretty(tx.ph.respContent, hget(tx.ph.respHeaders, 'content-type')).slice(0, 6000) || '(empty)')}</pre>`;
    const html = `<div class="is-page">${IS.objHead([['APIs', IS.AP()], [p.title || p.name, IS.AP('api', encodeURIComponent(p.name))]], 'Debug', 'syntax', acts, sub)}
      <div class="is-card">${learn('While a debug session runs, every call to this API proxy is recorded step by step: flows, conditions, policies with the variables they read and set, the target call and the response. One session records up to <b>20 transactions</b> and stops by itself after <b>10 minutes</b>.', 'docs')}</div>
      <div class="amt-dbg"><div class="is-card amt-dtx"><h3>Transactions (${txs.length})</h3>${txs.length ? txs.slice().reverse().map(t => `<a class="amt-dt ${tx && tx.id === t.id ? 'on' : ''}" data-tx="${t.id}" data-cb="${cb(() => { u.dbg.tx = t.id; u.dbg.step = null; render(); })}"><span class="amt-code c${String(t.status)[0]}">${t.status}</span><span class="amt-dtu"><b>${esc(t.verb)}</b> ${esc(t.uri)}</span><span class="muted small">${new Date(t.at).toLocaleTimeString()} · ${t.ms} ms</span></a>`).join('') : `<p class="muted small">${s && s.on ? 'Waiting for calls. Send requests on Test › APIs or from any client.' : 'Choose Start Debug, then call the API.'}</p>`}</div>
        <div class="is-card amt-dmap"><h3>Transaction Map</h3>${tx ? `<div class="amt-dlegend">${[['hint', 'Flow Information'], ['decision', 'Condition'], ['process', 'State Change'], ['accept', 'Execution'], ['error', 'Error']].map(([ic, l]) => `<span>${I(ic)}${l}</span>`).join('')}</div><div id="apDbgMap">${tx.steps.map(stepRow).join('')}</div><div class="is-ctb">${B('Phase Details', () => { u.dbg.step = null; render(); }, 'Transparent', 'id="apDbgPhase"')}</div>` : '<p class="muted small">Select a transaction.</p>'}</div>
        <div class="is-card amt-ddet" id="apDbgDet">${details || '<p class="muted small">Select a step of the map to see its details.</p>'}</div></div></div>`;
    return { title: 'Debug - ' + p.name, html };
  };
})();
