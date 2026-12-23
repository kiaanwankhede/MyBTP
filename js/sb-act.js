/* SAP Build Connectors: Actions (Choose an API Source, action editor with Input / Output / Test, release, publish,
   settings), Events (Choose an Event Source, event editor) and Automation SDK. Rebuilt from the SAP Build help
   (Use Actions 033-063, Use Events 065-067) and the tutorial screenshots t22-*, t23-13..27, nw-*. */
'use strict';
(function () {
  const B = () => S.build;
  const H = p => SB.H(p);
  const ME = () => S.me.email;
  const U = SB.ui.act = SB.ui.act || { q: '', sel: {}, tab: {}, itab: 'Input', panel: null, conn: 'Destination', variant: {}, prev: 'Response', aq: '', ev: {} };
  const fmt = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-';
  const day = n => Date.now() - n * 864e5;
  const sa = () => Cockpit.SA('sa-build');
  const dl = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  const MCLS = { GET: 'g', POST: 'p', PATCH: 'u', PUT: 'u', DELETE: 'd' };
  const meth = m => `<span class="ac-m ${MCLS[m] || ''}">${m}</span>`;

  /* ---------- API catalog: entity sets with fields; operations are generated like the real $metadata import ---------- */
  const F = (k, t = 'string', l) => ({ key: k, type: t, label: l || k });
  const SPECS = {
    bp: { title: 'API_BUSINESS_PARTNER', key: 'BusinessPartner', sets: {
      A_BusinessPartner: { key: 'BusinessPartner', desc: 'business partner general data', names: { list: 'Retrieves business partner general data.', key: 'Retrieves business partner data by using business partner number.' }, descs: { list: 'Retrieves general data fields of all the business partner records available in the system.', key: 'Retrieves the general data fields of the business partner record by using business partner number.' }, fields: [F('BusinessPartner'), F('FirstName'), F('LastName'), F('BusinessPartnerFullName'), F('BusinessPartnerCategory'), F('CreationDate', 'date')],
        nav: ['to_BusinessPartnerAddress', 'to_BusinessPartnerBank', 'to_BuPaIdentification', 'to_BusinessPartnerRole', 'to_BusinessPartnerTax', 'to_Supplier', 'to_BusinessPartnerContact'] },
      A_BusinessPartnerAddress: { key: 'AddressID', desc: 'business partner addresses', fields: [F('BusinessPartner'), F('AddressID'), F('StreetName'), F('PostalCode'), F('CityName'), F('Country')] },
      A_BusinessPartnerBank: { key: 'BankIdentification', desc: 'business partner bank details', fields: [F('BusinessPartner'), F('BankIdentification'), F('BankCountryKey'), F('BankName'), F('IBAN')] } } },
    so: { title: 'API_SALES_ORDER_SRV', sets: { A_SalesOrder: { key: 'SalesOrder', desc: 'sales order header data', fields: [F('SalesOrder'), F('SalesOrderType'), F('SoldToParty'), F('TotalNetAmount', 'number'), F('TransactionCurrency'), F('OverallSDProcessStatus')], nav: ['to_Item', 'to_Partner'] },
      A_SalesOrderItem: { key: 'SalesOrderItem', desc: 'sales order items', fields: [F('SalesOrder'), F('SalesOrderItem'), F('Material'), F('RequestedQuantity', 'number'), F('NetAmount', 'number')] } } },
    nw: { title: 'Northwind', v4: true, sets: { Customers: { key: 'CustomerID', desc: 'Customers', fields: [F('CustomerID'), F('CompanyName'), F('ContactName'), F('City'), F('Country')], nav: ['Orders'] },
      Orders: { key: 'OrderID', keyType: 'integer', desc: 'Orders', fields: [F('OrderID', 'integer'), F('CustomerID'), F('OrderDate', 'date-time'), F('ShipCity'), F('Freight', 'number')] },
      Products: { key: 'ProductID', keyType: 'integer', desc: 'Products', fields: [F('ProductID', 'integer'), F('ProductName'), F('UnitPrice', 'number'), F('UnitsInStock', 'integer'), F('Discontinued', 'boolean')] } } },
    badge: { title: 'BadgeService', cap: true, sets: { Badges: { key: 'ID', desc: 'Badges', fields: [F('ID'), F('status'), F('badgeId', 'string'), F('lastname'), F('firstname'), F('communityId'), F('businesspartnerId'), F('processInstanceId')] } },
      extra: [{ method: 'POST', path: '/createBadge', name: 'Invoke action createBadge', group: 'Badges' }] },
  };
  const sample = { BusinessPartner: '1003764', FirstName: 'John', LastName: 'Doe', BusinessPartnerFullName: 'John Doe', BusinessPartnerCategory: '1', CreationDate: '2024-03-14', AddressID: '28238', StreetName: 'Main Street 1', PostalCode: '10115', CityName: 'Berlin', Country: 'DE', BankIdentification: '0001', BankCountryKey: 'DE', BankName: 'Example Bank', IBAN: 'DE02100100100006820101',
    SalesOrder: '4500017123', SalesOrderType: 'OR', SoldToParty: '17100001', TotalNetAmount: 12500, TransactionCurrency: 'USD', OverallSDProcessStatus: 'A', SalesOrderItem: '10', Material: 'TG11', RequestedQuantity: 5, NetAmount: 2500,
    CustomerID: 'ALFKI', CompanyName: 'Alfreds Futterkiste', ContactName: 'Maria Anders', City: 'Berlin', OrderID: 10643, OrderDate: '1997-08-25T00:00:00Z', ShipCity: 'Berlin', Freight: 29.46, ProductID: 1, ProductName: 'Chai', UnitPrice: 18, UnitsInStock: 39, Discontinued: false,
    ID: '6f1c2b0e-1d1a-4c4e-9d2b-3c1e2f6a7b80', status: 'NEW', badgeId: 'B-1003764', lastname: 'Doe', firstname: 'John', communityId: 'C123', businesspartnerId: '1003764', processInstanceId: '' };
  // the tutorial's mock business partner service (destination S4HANA_MOCK and other destinations that are not practice systems):
  // a few employees, so that $filter, $orderby, $top and reads by key give real answers. Like SAP's mock: John Doe 1003764,
  // Jane Roe 1003765 and three more Johns.
  const MOCK = { bp: { A_BusinessPartner: [['1003764', 'John', 'Doe', '2024-03-14'], ['1003765', 'Jane', 'Roe', '2024-03-14'], ['1003766', 'John', 'Smith', '2024-05-02'], ['1003767', 'John', 'Lara', '2024-06-17'],
    ['1003768', 'John', 'Price', '2024-09-30'], ['1003769', 'Maria', 'Garcia', '2025-01-08'], ['1003770', 'Peter', 'Miller', '2025-02-21']]
    .map(([BusinessPartner, FirstName, LastName, CreationDate]) => ({ BusinessPartner, FirstName, LastName, BusinessPartnerFullName: `${FirstName} ${LastName}`, BusinessPartnerCategory: '1', CreationDate })) } };
  /* OData $filter: comparisons (eq, ne, gt, ge, lt, le) joined with and, or and not, in parentheses where needed. Returns a test for
     one row and throws "Invalid filter expression ..." for anything else. Strings compare without case, numbers as numbers. */
  function odataFilter(src) {
    const s = String(src || '').trim(); const toks = []; const re = /\s*(?:(\()|(\))|'((?:[^']|'')*)'|datetime'([^']*)'|(-?\d+(?:\.\d+)?)(?![\w.])|([A-Za-z_][\w/]*))/y;
    while (re.lastIndex < s.length) {
      const at = re.lastIndex; const m = re.exec(s); if (!m) throw new Error(`Invalid filter expression at "${s.slice(at).trim().slice(0, 40)}"`);
      if (m[1]) toks.push({ t: '(' }); else if (m[2]) toks.push({ t: ')' }); else if (m[3] !== undefined) toks.push({ t: 'lit', v: m[3].replace(/''/g, "'") });
      else if (m[4] !== undefined) toks.push({ t: 'lit', v: m[4] }); else if (m[5] !== undefined) toks.push({ t: 'lit', v: +m[5] });
      else { const l = m[6].toLowerCase(); toks.push(['and', 'or', 'not'].includes(l) ? { t: l } : ['eq', 'ne', 'gt', 'ge', 'lt', 'le'].includes(l) ? { t: 'op', v: l } : l === 'true' || l === 'false' ? { t: 'lit', v: l === 'true' } : l === 'null' ? { t: 'lit', v: null } : { t: 'id', v: m[6] }); }
    }
    let p = 0; const peek = () => toks[p];
    const need = (t, what) => { const k = toks[p]; if (!k || k.t !== t) throw new Error(`Invalid filter expression: ${what} expected`); p++; return k; };
    const cmp = (x, op, v) => { if (x === undefined) return false; let a, b; if (typeof v === 'number') { a = +x; b = v; } else if (v === null) { a = x == null ? '' : String(x); b = ''; } else { a = String(x).toLowerCase(); b = String(v).toLowerCase(); }
      return { eq: a === b, ne: a !== b, gt: a > b, ge: a >= b, lt: a < b, le: a <= b }[op]; };
    function factor() { const k = peek(); if (k && k.t === 'not') { p++; const f = factor(); return r => !f(r); } if (k && k.t === '(') { p++; const e = expr(); need(')', 'a closing parenthesis'); return e; }
      const id = need('id', 'a property name').v; const op = need('op', 'an operator (eq, ne, gt, ge, lt or le)').v; const v = need('lit', 'a value').v; return r => cmp(r[id], op, v); }
    function term() { let f = factor(); while (peek() && peek().t === 'and') { p++; const g = factor(), h = f; f = r => h(r) && g(r); } return f; }
    function expr() { let f = term(); while (peek() && peek().t === 'or') { p++; const g = term(), h = f; f = r => h(r) || g(r); } return f; }
    if (!toks.length) return () => true; const fn = expr(); if (p < toks.length) throw new Error('Invalid filter expression: "and" or "or" expected between two conditions'); return fn;
  }
  SB.odataFilter = odataFilter;
  // the badge requests of the badge service: two from other learners at first, like the shared service of the tutorial
  SB.badges = () => { const b = S.build; if (!b.badges) b.badges = [
    { createdAt: '2025-09-08T09:33:18.444Z', createdBy: 'anonymous', modifiedAt: '2025-09-08T09:33:18.444Z', modifiedBy: 'anonymous', ID: '123e4567-e89b-12d3-a456-426614174000', badgeId: 34, firstname: 'Jane', lastname: 'Smith', businesspartnerId: 'BP002', communityId: 'C002', processInstanceId: 'P002', status: 'Submitted' },
    { createdAt: '2025-10-21T14:02:51.120Z', createdBy: 'anonymous', modifiedAt: '2025-10-21T14:02:51.120Z', modifiedBy: 'anonymous', ID: 'a4f56af3-0648-4332-9b11-e6a6b83e94fd', badgeId: 987431, firstname: 'John', lastname: 'Doe', businesspartnerId: '1003764', communityId: 'john.doe@bestrunsap.com', processInstanceId: '', status: 'NEW' }]; return b.badges; };
  SB.badgeNo = () => { const used = new Set(SB.badges().map(x => +x.badgeId)); let n; do { n = 10000 + Math.floor(Math.random() * 990000); } while (used.has(n)); return n; };
  SB.uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  function opsOf(specId) {
    const sp = SPECS[specId]; if (!sp) return []; const out = [];
    Object.entries(sp.sets).forEach(([set, e]) => {
      const k = `${e.key}`; const byKey = sp.v4 ? `/${set}(${['integer', 'guid'].includes(e.keyType) ? `{${k}}` : `'{${k}}'`})` : `/${set}('{${k}}')`;
      // SAP API summaries where the API has them (API_BUSINESS_PARTNER), else the names that SAP Build gives OData operations
      const nm = e.names || {}; const ds = e.descs || {};
      out.push({ method: 'GET', path: `/${set}`, name: nm.list || `Get entities from ${set}`, desc: ds.list || `Retrieves ${e.desc}.`, group: set, set, list: true });
      out.push({ method: 'GET', path: byKey, name: nm.key || `Get entity from ${set} by key`, desc: ds.key || `Retrieves ${e.desc} by using ${k}.`, group: set, set, keyP: k });
      // a navigation returns the entities of the related set (to_BusinessPartnerAddress: A_BusinessPartnerAddress), when the API defines it
      (e.nav || []).forEach(n => { const tset = Object.keys(sp.sets).find(x => x !== set && (x === n || x.endsWith(n.replace(/^to_/, '')))); out.push({ method: 'GET', path: `${byKey}/${n}`, name: `Get entities from related ${n}`, desc: `Get entities from related ${n}`, group: set, set, tset, keyP: k, list: true }); });
      out.push({ method: 'POST', path: `/${set}`, name: `Add new entity to ${set}`, desc: `Creates ${e.desc}.`, group: set, set, body: true });
      out.push({ method: 'PATCH', path: byKey, name: `Update entity in ${set}`, desc: `Updates ${e.desc}.`, group: set, set, keyP: k, body: true });
      out.push({ method: 'DELETE', path: byKey, name: `Delete entity from ${set}`, desc: `Deletes ${e.desc}.`, group: set, set, keyP: k });
    });
    (sp.extra || []).forEach(x => out.push(Object.assign({ set: 'Badges', body: true, desc: x.name }, x)));
    return out.concat(sp.ops || []);
  }
  /* The specification of an OData V4 service from its $metadata: the entity sets with their fields, and the actions and functions with
     their parameters and results. Fields of structured types and collections have children. */
  const EDM = { Byte: 'integer', SByte: 'integer', Int16: 'integer', Int32: 'integer', Int64: 'integer', Decimal: 'number', Double: 'number', Single: 'number', Boolean: 'boolean', Date: 'date', DateTimeOffset: 'date-time' };
  function specOfEdmx(xml, title) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('The answer is not valid XML.');
    const all = n => [...doc.getElementsByTagNameNS('*', n)]; const at = (e, n) => e.getAttribute(n) || ''; const kids = (e, n) => [...e.children].filter(c => c.localName === n); const last = t => t.split('.').pop(); const ns = at(all('Schema')[0] || doc.documentElement, 'Namespace');
    const types = Object.fromEntries([...all('EntityType'), ...all('ComplexType')].map(e => [at(e, 'Name'), e]));
    const field = (name, t, max, depth = 0) => { const m = /^Collection\((.+)\)$/.exec(t); const b = m ? m[1] : t; const own = !/^Edm\./.test(b) && types[last(b)]; const f = F(name, m ? 'array' : own ? 'object' : EDM[last(b)] || 'string'); if (m || own) f.children = own && depth < 4 ? fieldsOf(own, depth + 1) : []; if (+max) f.max = max; return f; };
    const fieldsOf = (e, depth) => kids(e, 'Property').map(p => field(at(p, 'Name'), at(p, 'Type'), at(p, 'MaxLength'), depth));
    const sp = { title, cap: true, v4: true, sets: {}, ops: [] };
    all('EntitySet').forEach(s => { const e = types[last(at(s, 'EntityType'))]; if (!e) return; const key = at(e.getElementsByTagNameNS('*', 'PropertyRef')[0] || e, 'Name'); const kt = at(kids(e, 'Property').find(p => at(p, 'Name') === key) || e, 'Type');
      sp.sets[at(s, 'Name')] = { key, keyType: kt === 'Edm.Guid' ? 'guid' : EDM[last(kt)] || 'string', desc: at(s, 'Name'), fields: fieldsOf(e), nav: kids(e, 'NavigationProperty').map(p => at(p, 'Name')) }; });
    [...all('Action'), ...all('Function')].forEach(o => {
      const name = at(o, 'Name'); const isF = o.localName === 'Function'; const bound = at(o, 'IsBound') === 'true'; let ps = kids(o, 'Parameter'); const on = bound && ps.shift(); const set = on && Object.keys(sp.sets).find(k => k === last(at(on, 'Type'))); if (bound && !set) return;
      const e = set && sp.sets[set]; const quote = (p, v) => (/^Edm\.(String|Date)/.test(at(p, 'Type')) ? `'${v}'` : v); const base = bound ? `/${set}(${e.keyType === 'string' ? `'{${e.key}}'` : `{${e.key}}`})/${ns}.${name}` : `/${name}`; const ret = kids(o, 'ReturnType')[0]; const out = ret ? field('value', at(ret, 'Type')) : null;
      sp.ops.push({ method: isF ? 'GET' : 'POST', path: base + (isF ? `(${ps.map(p => `${at(p, 'Name')}=${quote(p, `{${at(p, 'Name')}}`)}`).join(',')})` : ''), name: `Invoke ${isF ? 'function' : 'action'} ${name}`, desc: `Invoke ${isF ? 'function' : 'action'} ${name}`, group: set || 'Service Operations', set: set || '', keyP: e ? e.key : '',
        body: !isF, bodyF: isF ? [] : ps.map(p => field(at(p, 'Name'), at(p, 'Type'), at(p, 'MaxLength'))), outF: !out ? [] : out.type === 'object' ? out.children : [out], code: ret ? '200' : '204' });
    });
    if (!Object.keys(sp.sets).length && !sp.ops.length) throw new Error('The service has no entity sets and no actions.'); return sp;
  }
  const keepSpec = (id, sp) => { SPECS[id] = sp; (B().specs = B().specs || {})[id] = sp; return id; };
  const loadSpecs = () => Object.entries(B().specs || {}).forEach(([id, sp]) => { if (!SPECS[id]) SPECS[id] = sp; }); // after a reload of the page
  const specForUrl = u => (SB.s4Spec && SB.s4Spec(u)) || (/BUSINESS_PARTNER/i.test(u) ? 'bp' : /SALES_ORDER/i.test(u) ? 'so' : /northwind/i.test(u) ? 'nw' : /badge/i.test(u) ? 'badge' : null);
  function mkAction(op, specId) {
    const sp = SPECS[specId]; const set = sp && op.set && sp.sets[op.set];
    const params = []; (op.path.match(/\{(\w+)\}/g) || []).forEach(m => { const k = m.slice(1, -1); params.push({ key: k, in: 'path', type: set && set.keyType === 'integer' ? 'integer' : 'string', label: k, req: true, static: false, value: '', tags: [] }); });
    if (op.method === 'GET' && op.list) (sp && (sp.v4 || sp.cap) ? ['$top', '$skip', '$filter', '$select', '$orderby', '$search', '$count'] : ['$top', '$skip', '$filter', '$orderby', '$select', '$inlinecount']).forEach(k => params.push({ key: k, in: 'query', type: k === '$top' || k === '$skip' ? 'integer' : k === '$count' ? 'boolean' : 'string', label: k, req: false, static: false, value: '', tags: k === '$top' ? ['$top'] : k === '$skip' ? ['$skip'] : k === '$search' ? ['$search'] : [] }));
    const fset = (sp && op.tset && sp.sets[op.tset]) || set; const flds = fset ? fset.fields.map(f => Object.assign({}, f)) : [];
    const copy = l => JSON.parse(JSON.stringify(l)); const code = op.code || (op.method === 'POST' ? '201' : op.method === 'DELETE' ? '204' : '200');
    const body = op.bodyF ? copy(op.bodyF) : op.body ? (op.path === '/createBadge' ? ['status', 'lastname', 'firstname', 'communityId', 'businesspartnerId', 'processInstanceId'].map(k => F(k)) : flds.map(f => Object.assign({}, f))) : [];
    const wrapD = !(sp && (sp.v4 || sp.cap));
    const outBody = op.outF ? copy(op.outF) : op.method === 'DELETE' ? [] : op.list ? [{ key: wrapD ? 'd' : 'value', type: wrapD ? 'object' : 'array', label: wrapD ? 'd' : 'value', children: wrapD ? [{ key: 'results', type: 'array', label: 'results', children: flds }] : flds }] : wrapD ? [{ key: 'd', type: 'object', label: 'd', children: flds }] : flds;
    return { id: uid('ac'), method: op.method, path: op.path, name: op.name, desc: op.desc || '', set: op.set, spec: specId, input: { params, body }, outputs: { [code]: { header: [], body: outBody } }, out: code, variants: [] };
  }

  /* ---------- data ---------- */
  function ensure() {
    const b = B(); b.actions = b.actions || []; b.events = b.events || []; loadSpecs();
    const s = sa();
    if (s && !s.dests.some(d => d.name === 'tutorial_Badge_Service')) s.dests.push({ name: 'tutorial_Badge_Service', type: 'HTTP', url: 'https://badges.cfapps.eu10.hana.ondemand.com/service/BadgeRequests', proxy: 'Internet', auth: 'NoAuthentication', desc: 'CAP badge service (tutorial)', props: [{ k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }, { k: 'sap.processautomation.enabled', v: 'true' }, { k: 'sap.build.usage', v: 'CAP' }] });
    if (s && !s.dests.some(d => d.name === 'S4H_RFC')) s.dests.push({ name: 'S4H_RFC', type: 'RFC', url: '', proxy: 'OnPremise', auth: 'BasicAuthentication', desc: 'S/4HANA on-premise RFC (through Cloud Connector)', props: [{ k: 'jco.client.ashost', v: 's4h.internal' }, { k: 'jco.client.client', v: '100' }, { k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }] });
    let ch = false;
    b.actions.forEach(x => { if (x.acts) return; ch = true;
      const specId = specForUrl(((s && s.dests.find(d => d.name === x.dest)) || {}).url || x.dest || '') || 'bp'; const all = opsOf(specId);
      x.acts = (x.ops || []).map(o => { const [m, ...p] = o.split(' '); const path = p.join(' '); return mkAction(all.find(y => y.method === m && y.path === path) || { method: m, path, name: `${m} ${path}` }, specId); });
      Object.assign(x, { source: x.source || 'OData Destinations', spec: specId, desc: x.desc || '', created: x.created || day(20), by: x.by || ME(), updated: x.updated || day(2), versions: x.versions || (x.version ? [{ v: x.version, notes: 'Release', at: day(5) }] : []), members: x.members || [{ email: ME(), auth: 'Administrator' }], status: x.status === 'Draft' ? 'Editable' : x.status || 'Editable', settings: { csrf: false, csrfEp: '', resPath: '' }, tags: [] }); });
    if (!b.actV) { b.actV = 1; ch = true;
      if (!b.actions.some(x => x.name === 'tutorial_API_BUSINESS_PARTNER')) { const all = opsOf('bp'); b.actions.push({ id: 'ap-bp', name: 'tutorial_API_BUSINESS_PARTNER', desc: 'This is to give a Joule skill access to information about business partners.', source: 'OData Destinations', dest: 'S4HANA_MOCK', spec: 'bp', status: 'Published', created: day(30), by: ME(), updated: day(28), lob: 'Cross Line of Business', product: 'SAP S/4HANA Cloud',
        versions: [{ v: '1.0.0', notes: 'First release', at: day(28) }], members: [{ email: ME(), auth: 'Administrator' }], settings: { csrf: false, csrfEp: '', resPath: '' }, tags: ['tutorial'],
        acts: [all.find(o => o.path === "/A_BusinessPartner('{BusinessPartner}')"), all.find(o => o.path === '/A_BusinessPartner')].map(o => mkAction(o, 'bp')) });
        b.actions.at(-1).acts[0].name = 'Retrieves business partner data by using business partner number.'; b.actions.at(-1).acts[0].desc = 'Retrieves the general data fields of the business partner record by using business partner number.'; b.actions.at(-1).acts[1].name = 'Retrieves business partner general data.'; }
      if (!b.events.length) b.events.push({ id: 'ev-so', name: 'SalesOrderEvents', desc: 'Sales order events from SAP S/4HANA Cloud', source: 'SAP Business Accelerator Hub', status: 'Published', created: day(25), by: ME(), updated: day(25), versions: [{ v: '1.0.0', notes: 'First release', at: day(25) }], members: [{ email: ME(), auth: 'Administrator' }], evs: EVCAT['Sales Order Events'].map(e => Object.assign({}, e)) });
    }
    b.actions.forEach(x => { x.ops = x.acts.map(a => `${a.method} ${a.path}`); });
    if (ch) save();
  }

  /* ---------- list pages (Actions and Events share the lobby-like layout) ---------- */
  function listPage(kind) {
    const isA = kind === 'actions'; const all = isA ? B().actions : B().events; const q = U.q.toLowerCase();
    const l = all.filter(x => !q || x.name.toLowerCase().includes(q) || (x.desc || '').toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated);
    const vers = x => x.versions.length ? `<ui5-link>${x.versions.length} Available</ui5-link><div class="small muted"><i>Latest: ${esc(x.versions.at(-1).v)}</i></div>` : '';
    return { full: true, cls: 'ct-page ac-page', html: learn(isA ? 'An <b>action project</b> wraps API operations as <b>actions</b> that processes, automations and Joule skills can call. Create one from a live API (CAP, RAP, OData destination, Unified Customer Landscape, Integration Suite, BAPIs/RFCs) or an API specification (SAP Business Accelerator Hub, upload, build from scratch), test the actions, then <b>release</b> and <b>publish to the library</b>.' : 'An <b>event project</b> holds back-end events (CloudEvents / AsyncAPI) from SAP systems. Publish it so that processes can start with an event trigger.', 'docs') +
      `<div class="ct-card"><div class="ct-lh"><ui5-button design="Transparent" class="sb-var" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: isA ? 'All Actions' : 'All Events', icon: 'accept', fn: () => {} }]))}">${isA ? 'All Actions' : 'All Events'}</ui5-button><ui5-input id="acQ" class="ct-search" placeholder="Search by Project name and description" value="${esc(U.q)}" show-clear-icon data-enter="${cb(el => { U.q = el.value; render(); })}" data-chg="${cb(el => { U.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><span class="grow"></span><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button></div>
      <div class="ct-lh"><h2>Items (${l.length})</h2><span class="grow"></span><ui5-button id="acCreate" design="Emphasized" data-cb="${cb(() => isA ? sourceDlg() : eventSourceDlg())}">Create</ui5-button><ui5-button design="Transparent" icon="sort" tooltip="Sort" data-cb="${cb(() => { all.reverse(); render(); })}"></ui5-button></div>` +
      table([{ h: '', w: '3.5rem', f: () => `<span class="sb-pic ${isA ? 'act' : 'evt'}"><ui5-icon name="${isA ? 'action' : 'activate'}"></ui5-icon></span>` }, { h: 'Name', f: x => `<ui5-link data-cb="${cb(() => go(H(kind + '/' + x.id)))}">${esc(x.name)}</ui5-link><div class="small">${esc(x.desc || '')}</div>` }, { h: 'Status', f: x => badge(x.status, x.status === 'Published' ? 'ok' : x.status === 'Released' ? 'info' : '') }, { h: 'Versions', f: vers }, { h: 'Members', f: x => x.members.length > 1 ? `${x.members.length} members` : 'Me' },
        { h: 'Options', w: '5rem', f: x => `<ui5-button design="Transparent" icon="overflow" tooltip="Options" data-cb="${cb(el => showMenu(el, [{ label: 'Open', fn: () => go(H(kind + '/' + x.id)) }, { label: 'Save As New Project', icon: 'save', disabled: !x.versions.length || !isA, fn: () => saveAsNew(x) }, { label: 'Export', icon: 'download', disabled: !x.versions.length, fn: () => dl(`${x.name}_${x.versions.at(-1).v}.mtar`, JSON.stringify({ format: 'mybtp-build-project', type: isA ? 'Actions' : 'Events', project: x }, null, 2)) }, null, { label: 'Delete', icon: 'delete', fn: () => delProj(x, kind) }]))}"></ui5-button>` }],
        l, { onRow: x => go(H(kind + '/' + x.id)), empty: illus('NoEntries', isA ? 'No action projects yet' : 'No event projects yet', 'Choose Create to start.', '', 'Spot') }) + '</div>' };
  }
  function delProj(x, kind) {
    const used = kind === 'actions' && B().projects.some(p => (p.artifacts || []).some(a => (a.steps || []).some(s => JSON.stringify(s.cfg || {}).includes(x.name))));
    if (used) { infoDlg('Delete Project', `<p>${esc(x.name)} is used by a process. Remove the action from the process first.</p>`); return; }
    confirmDlg('Delete Project', `Delete <b>${esc(x.name)}</b> with all its versions?`, () => { const k = kind === 'actions' ? 'actions' : 'events'; B()[k] = B()[k].filter(y => y !== x); commit('Project deleted'); go(H(kind)); }, 'Delete', true);
  }

  /* ---------- Choose an API Source wizard ---------- */
  const LIVE = [['SAP Cloud Application Programming Model', 'Destination pointing to SAP Cloud Application Programming Model service.', 'CAP'], ['ABAP RESTful Application Programming Model', 'Destination pointing to ABAP Restful Application Programming Model service.', 'RAP'], ['OData Destinations', 'Create a destination in the SAP BTP subaccount to consume OData APIs', 'OData'],
    ['Unified Customer Landscape', 'Explore APIs to fetch data from multiple SAP Systems that are registered with SAP BTP.', 'UCL'], ['Integration Suite', 'Connect and integrate your applications, data, and processes seamlessly.', 'IS'], ["BAPIs and/or RFCs", 'Explore BAPIs and/or RFCs to integrate with SAP systems.', 'RFC']];
  const SPEC = [['SAP Business Accelerator Hub', 'Use standard API specifications from SAP Business Accelerator Hub.', 'HUB'], ['Upload API Specification', 'Upload an EDMX, XML or OpenAPI JSON file (up to 5 MB).', 'UP'], ['Build from Scratch', 'Create an empty project and add custom actions.', 'NEW']];
  const UCL = [{ name: 'ACME S/4HANA Cloud (S4H-100)', type: 'SAP S/4HANA Cloud', apis: [['Business Partner (A2X)', 'bp'], ['Sales Order (A2X)', 'so']] }, { name: 'ACME SuccessFactors (SFSF-PRD)', type: 'SAP SuccessFactors', apis: [] }];
  const HUB = { 'SAP S/4HANA Cloud Public Edition': [['Business Partner (A2X)', 'API_BUSINESS_PARTNER', 'bp'], ['Sales Order (A2X)', 'API_SALES_ORDER_SRV', 'so']], 'SAP S/4HANA': [['Business Partner', 'API_BUSINESS_PARTNER', 'bp'], ['Sales Order', 'API_SALES_ORDER_SRV', 'so']] };
  const IFLOWS = [{ name: 'Replicate Business Partner', pkg: 'ACME Master Data', path: '/http/bp/replicate' }, { name: 'Order to Cash Notification', pkg: 'ACME Sales', path: '/http/o2c/notify' }];
  const RFCS = ['BAPI_BUPA_CENTRAL_GETDETAIL', 'BAPI_BUPA_SEARCH_2', 'BAPI_SALESORDER_GETLIST', 'BAPI_SALESORDER_CREATEFROMDAT2', 'RFC_READ_TABLE'];
  function sourceDlg() {
    const v = { src: null, step: 0, pick: null, q: '', file: null, prod: Object.keys(HUB)[0], cap: 'Integration Flow', name: '', desc: '', err: '' };
    const { d, close } = dialogShell('', 'xl'); d.classList.add('sb-cp', 'ac-src'); d.removeAttribute('header-text');
    const dests = usage => ((sa() && sa().dests) || []).filter(x => (x.props || []).some(p => p.k === 'sap.applicationdevelopment.actions.enabled' && p.v === 'true') && (usage === 'RFC' ? x.type === 'RFC' : x.type === 'HTTP' && (!['CAP', 'RAP'].includes(usage) || (x.props || []).some(p => p.k === 'sap.build.usage' && p.v === usage))));
    const card = (t, dsc, k) => `<div class="ac-card ${v.src === k ? 'on' : ''}" data-k="${k}"><b>${esc(t)}</b><span>${esc(dsc)}</span></div>`;
    const pickList = items => items.map(([id, t, dsc]) => `<div class="ac-card sm ${v.pick === id ? 'on' : ''}" data-p="${esc(id)}"><b>${esc(t)}</b><span>${esc(dsc || 'No description available')}</span></div>`).join('') || '<div class="sb-none">Nothing found</div>';
    const draw = () => {
      let body = '', title = 'Choose an API Source', next = false;
      if (v.step === 0) { body = `<details open class="ac-grp"><summary>Live API (${LIVE.length})</summary><div class="ac-cards">${LIVE.map(x => card(...x)).join('')}</div></details><details open class="ac-grp"><summary>API Specification (${SPEC.length})</summary><div class="ac-cards">${SPEC.map(x => card(...x)).join('')}</div></details>`; }
      else if (v.step === 1) {
        const s = v.src; const q = v.q.toLowerCase();
        if (['CAP', 'RAP', 'OData', 'RFC'].includes(s)) { const l = dests(s).filter(x => !q || x.name.toLowerCase().includes(q)); title = s === 'RFC' ? 'Browse RFC Destinations' : s === 'OData' ? 'Browse OData Destinations' : `Browse ${s} Destinations`;
          body = `<ui5-breadcrumbs><ui5-breadcrumbs-item data-back="1">API Sources</ui5-breadcrumbs-item><ui5-breadcrumbs-item>${esc(title.replace('Browse ', ''))}</ui5-breadcrumbs-item></ui5-breadcrumbs><ui5-input id="srcQ" class="ac-q" placeholder="Search" value="${esc(v.q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><div class="ac-cards">${pickList(l.map(x => [x.name, x.name, x.desc]))}</div>
            <p class="small muted">Only destinations of subaccount ${esc(sa().name)} with the property <span class="mono">sap.applicationdevelopment.actions.enabled = true</span>${['CAP', 'RAP'].includes(s) ? ` and <span class="mono">sap.build.usage = ${s}</span>` : ''}${s === 'RFC' ? ' and type RFC' : ''} are listed. <ui5-link data-cb="${cb(() => { close(); go('#/cockpit/sa/sa-build/destinations'); })}">Manage destinations in the BTP cockpit</ui5-link></p>`;
          if (s === 'RFC' && v.pick) body += `<h4>Function modules</h4>${RFCS.map(r => `<ui5-checkbox class="ac-rfc" text="${r}" ${(v.rfcs || []).includes(r) ? 'checked' : ''}></ui5-checkbox>`).join('<br>')}`;
          next = !!v.pick && (s !== 'RFC' || (v.rfcs || []).length); }
        if (s === 'UCL') { title = 'Unified Customer Landscape'; body = `<p>Systems registered in the global account and included in a formation of type <b>Integration with SAP Build</b>.</p><div class="ac-cards">${pickList(UCL.map(x => [x.name, x.name, x.type]))}</div>${v.pick ? `<h4>API bundles</h4>${(UCL.find(x => x.name === v.pick).apis.map(([t, id]) => `<ui5-radio-button name="uclApi" value="${id}" text="${esc(t)}" ${v.api === id ? 'checked' : ''}></ui5-radio-button>`).join('<br>')) || '<p class="muted">This system exposes no API bundles to SAP Build.</p>'}` : ''}`; next = !!v.api; }
        if (s === 'IS') { title = 'Integration Suite'; body = `<ui5-segmented-button id="isCap">${['Integration Flow', 'API Composition'].map(c => `<ui5-segmented-button-item ${v.cap === c ? 'selected' : ''}>${c}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button>` + (v.cap === 'Integration Flow' ? `<p class="small muted">Integration flows with an HTTPS sender adapter, read through the design-time destination of your Integration Suite tenant.</p><div class="ac-cards">${pickList(IFLOWS.map(x => [x.name, x.name, x.pkg + ' · ' + x.path]))}</div>` : `<div class="sb-none">No API Composition destination found. Create a destination with authentication OAuth2JWTBearer to the API Composition instance first.</div>`); next = !!v.pick; }
        if (s === 'HUB') { title = 'SAP Business Accelerator Hub'; body = `<ui5-label>Product</ui5-label><ui5-select id="hubProd">${Object.keys(HUB).map(p => `<ui5-option ${p === v.prod ? 'selected' : ''}>${p}</ui5-option>`).join('')}</ui5-select><div class="ac-cards" style="margin-top:.75rem">${pickList(HUB[v.prod].map(([t, api, id]) => [id, t, api]))}</div><p class="small muted">Customer extensions of the APIs are not included in Business Accelerator Hub specifications.</p>`; next = !!v.pick; }
        if (s === 'UP') { title = 'Upload API Specification'; body = `<div class="ac-drop"><ui5-icon name="upload-to-cloud"></ui5-icon><p>Drop an EDMX, XML or JSON (OpenAPI 2.x or 3.x) file here, or</p><ui5-file-uploader id="upF" accept=".edmx,.xml,.json" hide-input><ui5-button>Browse Files</ui5-button></ui5-file-uploader>${v.file ? `<p><b>${esc(v.file.name)}</b> · ${v.file.ops.length} operations found</p>` : ''}${v.err ? `<p class="sb-err">${esc(v.err)}</p>` : ''}</div>`; next = !!v.file; }
      } else { title = 'Give your project a name'; body = `<div class="ac-name"><ui5-label required show-colon>Project Name</ui5-label><ui5-input id="apName" value="${esc(v.name)}" ${v.err ? 'value-state="Negative"' : ''}>${v.err ? `<div slot="valueStateMessage">${esc(v.err)}</div>` : ''}</ui5-input><ui5-label show-colon>Description</ui5-label><ui5-textarea id="apDesc" rows="3" value="${esc(v.desc)}"></ui5-textarea>${v.fail ? `<ui5-message-strip id="srcFail" design="Negative" hide-close-button>${v.fail}</ui5-message-strip>` : ''}${v.busy ? '<div class="small" id="srcBusy"><ui5-busy-indicator active size="S"></ui5-busy-indicator> Reading the service…</div>' : ''}</div>`; }
      d.innerHTML = `<div class="sb-cphead ac-hd">${v.step === 2 ? '<div class="small muted">Create an Action project</div>' : ''}<h2>${esc(title)}</h2></div><div class="sb-cpbody">${body}</div>
        <div slot="footer" class="dlg-foot sb-cpfoot">${v.step ? '<ui5-button design="Transparent" id="srcBack">Back</ui5-button>' : ''}${v.step === 2 ? `<ui5-button design="Emphasized" id="srcCreate" ${v.busy ? 'disabled' : ''}>Create</ui5-button>` : v.step === 1 ? `<ui5-button design="Emphasized" id="srcNext" ${next ? '' : 'disabled'}>Next</ui5-button>` : ''}<ui5-button design="Transparent" id="srcCancel">Cancel</ui5-button></div>`;
      $$('.ac-card[data-k]', d).forEach(c => c.addEventListener('click', () => { v.src = c.dataset.k; v.pick = null; v.q = ''; v.step = v.src === 'NEW' ? 2 : 1; draw(); }));
      $$('.ac-card[data-p]', d).forEach(c => c.addEventListener('click', () => { v.pick = c.dataset.p; v.api = null; draw(); }));
      $$('[data-back]', d).forEach(c => c.addEventListener('click', () => { v.step = 0; draw(); }));
      $$('.ac-rfc', d).forEach(c => c.addEventListener('change', () => { v.rfcs = $$('.ac-rfc', d).filter(x => x.checked).map(x => x.text); draw(); }));
      $$('ui5-radio-button[name="uclApi"]', d).forEach(c => c.addEventListener('change', () => { v.api = c.value; draw(); }));
      const sq = $('#srcQ', d); if (sq) sq.addEventListener('input', () => { v.q = sq.value; draw(); $('#srcQ', d).focus(); });
      const hp = $('#hubProd', d); if (hp) hp.addEventListener('change', () => { v.prod = hp.selectedOption.textContent; v.pick = null; draw(); });
      const ic = $('#isCap', d); if (ic) ic.addEventListener('selection-change', e => { v.cap = e.detail.selectedItems[0].textContent; v.pick = null; draw(); });
      const uf = $('#upF', d); if (uf) uf.addEventListener('change', e => { const f = (e.detail && e.detail.files && e.detail.files[0]) || (uf.files && uf.files[0]); if (!f) return; if (f.size > 5 * 1024 * 1024) { v.err = 'The file is larger than 5 MB.'; draw(); return; }
        const r = new FileReader(); r.onload = () => { try { v.file = { name: f.name, ops: parseSpec(r.result, f.name) }; v.err = v.file.ops.length ? '' : 'No operations found in the file.'; if (!v.file.ops.length) v.file = null; } catch (err) { v.file = null; v.err = err.message; } draw(); }; r.readAsText(f); });
      const bk = $('#srcBack', d); if (bk) bk.addEventListener('click', () => { v.step = v.step === 2 && v.src !== 'NEW' ? 1 : 0; v.err = ''; v.fail = ''; draw(); });
      const nx = $('#srcNext', d); if (nx) nx.addEventListener('click', () => { v.step = 2; v.name = v.name || defaultName(v); draw(); });
      $('#srcCancel', d).addEventListener('click', close);
      const cr = $('#srcCreate', d); if (cr) cr.addEventListener('click', () => { v.name = $('#apName', d).value.trim(); v.desc = $('#apDesc', d).value; v.err = SB.nameErr(v.name) || (B().actions.some(x => x.name === v.name) ? 'A project with this name already exists' : ''); if (v.err) { draw(); return; }
        const dst = ['CAP', 'RAP', 'OData'].includes(v.src) && sa().dests.find(x => x.name === v.pick); if (!dst || specForUrl(dst.url) || !onCF(dst)) { create(v); close(); return; }
        v.busy = true; v.fail = ''; draw(); readService(dst).then(r => { v.busy = false; if (!d.isConnected) return; if (r.err) { v.fail = r.err; draw(); return; } create(v, r.spec); close(); }); });
    };
    draw();
  }
  /* ---------- a service on Cloud Foundry behind a destination ---------- */
  const REASON = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable' };
  const onCF = d => { try { return !!DST.app(d) || /^acme-learning[\w-]*\.cfapps\./.test(new URL(d.url).host); } catch (e) { return false; } };
  // reads $metadata as the person who is signed in: { spec } or { err } as html
  const readService = dst => Promise.resolve(DST.send(sa(), dst, ME(), 'GET', '/$metadata', undefined, { accept: 'application/xml' })).then(r => {
    const no = why => ({ err: `<b>The service could not be read.</b> ${why}` }); const url = `<span class="mono">${esc(r.url || dst.url)}</span>`;
    if (!r.status) return no(esc(r.error || '')); if (r.status !== 200) return no(`${url} answered ${r.status} ${REASON[r.status] || ''}.${r.status === 404 ? ' The destination needs the address of the OData service, not only that of the app.' : ''}`);
    try { const sp = specOfEdmx(String(r.body || ''), dst.name); sp.live = true; return { spec: keepSpec('cf_' + uid('s'), sp) }; } catch (e) { return no(`${url}: ${esc(e.message)}`); }
  });
  const defaultName = v => v.src === 'HUB' ? (HUB[v.prod].find(x => x[2] === v.pick) || [])[1] || 'API_PROJECT' : v.src === 'UCL' ? 'API_' + (v.api || '').toUpperCase() : v.src === 'UP' ? v.file.name.replace(/\.\w+$/, '').replace(/[^A-Za-z0-9_-]/g, '_') : v.src === 'IS' ? v.pick.replace(/\W+/g, '_') : v.src === 'RFC' ? 'BAPI_Actions' : 'API_' + (v.pick || '').replace(/\W+/g, '_');
  function parseSpec(text, name) {
    if (/\.json$/i.test(name)) { const j = JSON.parse(text); if (!j.paths) throw new Error('The JSON file is not an OpenAPI 2.x or 3.x specification (no "paths").');
      return Object.entries(j.paths).flatMap(([p, o]) => Object.entries(o).filter(([m]) => ['get', 'post', 'put', 'patch', 'delete'].includes(m)).map(([m, x]) => ({ method: m.toUpperCase(), path: p, name: x.summary || `${m.toUpperCase()} ${p}`, desc: x.description || x.summary || '', group: (x.tags || ['Default'])[0], body: ['post', 'put', 'patch'].includes(m), list: m === 'get' && !/\{/.test(p) }))); }
    if (/<edmx:Edmx[^>]*Version="4/.test(text)) { const id = keepSpec('up_' + uid('s'), specOfEdmx(text, name)); return opsOf(id).map(o => Object.assign(o, { spec: id })); }
    const sets = [...text.matchAll(/<EntitySet\s+Name="(\w+)"\s+EntityType="[\w.]*\.(\w+)"/g)]; if (!sets.length) throw new Error('No EntitySet found. Upload a valid EDMX ($metadata) file.');
    const sp = { title: name, sets: {} }; sets.forEach(([, set, type]) => { const et = (text.match(new RegExp(`<EntityType\\s+Name="${type}"[\\s\\S]*?</EntityType>`)) || [''])[0]; const key = ((et.match(/<PropertyRef\s+Name="(\w+)"/) || [])[1]) || 'ID';
      sp.sets[set] = { key, desc: set, fields: [...et.matchAll(/<Property\s+Name="(\w+)"\s+Type="Edm\.(\w+)"/g)].map(([, k, t]) => F(k, /Int|Decimal|Double/.test(t) ? 'number' : t === 'Boolean' ? 'boolean' : /Date/.test(t) ? 'date' : 'string')) }; });
    const id = keepSpec('up_' + uid('s'), sp); return opsOf(id).map(o => Object.assign(o, { spec: id }));
  }
  function create(v, live) {
    let spec = null, avail = [];
    if (['CAP', 'RAP', 'OData'].includes(v.src)) { const dst = sa().dests.find(x => x.name === v.pick); spec = live || specForUrl(dst.url); if (!spec) { infoDlg('Could not read the service', `<p>Reading <span class="mono">${esc(dst.url)}/$metadata</span> through destination <b>${esc(dst.name)}</b> did not return an OData service document. Check the URL of the destination in the BTP cockpit.</p>`); return; } avail = opsOf(spec); }
    if (v.src === 'UCL') { spec = v.api; avail = opsOf(spec); }
    if (v.src === 'HUB') { spec = v.pick; avail = opsOf(spec); }
    if (v.src === 'UP') { avail = v.file.ops; spec = avail[0].spec || null; }
    if (v.src === 'IS') { const f = IFLOWS.find(x => x.name === v.pick); avail = [{ method: 'POST', path: f.path, name: `Call ${f.name}`, desc: `Integration flow ${f.name} (${f.pkg})`, group: 'Integration Flows', body: true }]; }
    if (v.src === 'RFC') avail = v.rfcs.map(r => ({ method: 'POST', path: '/' + r, name: r, desc: 'Remote-enabled function module ' + r, group: 'BAPIs and RFCs', body: true }));
    const label = { CAP: 'SAP Cloud Application Programming Model', RAP: 'ABAP RESTful Application Programming Model', OData: 'OData Destinations', UCL: 'Unified Customer Landscape', IS: 'Integration Suite', RFC: 'BAPIs and/or RFCs', HUB: 'SAP Business Accelerator Hub', UP: 'Upload API Specification', NEW: 'Build from Scratch' }[v.src];
    const x = { id: uid('ap'), name: v.name, desc: v.desc, source: label, dest: ['CAP', 'RAP', 'OData', 'RFC'].includes(v.src) ? v.pick : '', spec, avail, status: 'Editable', created: Date.now(), by: ME(), updated: Date.now(), versions: [], members: [{ email: ME(), auth: 'Administrator' }], settings: { csrf: false, csrfEp: '', resPath: '' }, tags: [], acts: [] };
    B().actions.unshift(x); commit('Action project created'); go(H('actions/' + x.id)); if (avail.length) setTimeout(() => addActionsDlg(x), 300);
  }
  const availOf = x => x.avail || (x.spec ? opsOf(x.spec) : []);

  /* ---------- Add Actions (select up to 20) ---------- */
  function addActionsDlg(x) {
    const all = availOf(x).filter(o => !x.acts.some(a => a.method === o.method && a.path === o.path)); const v = { m: all.some(o => o.method === 'GET') ? ['GET'] : [], q: '', sel: [], open: {} };
    const { d, close } = dialogShell(`Add Actions to ${x.name}`, 'xl');
    const draw = () => {
      const l = all.filter(o => (!v.m.length || v.m.includes(o.method)) && (!v.q || (o.path + o.name).toLowerCase().includes(v.q.toLowerCase())));
      const groups = [...new Set(l.map(o => o.group || 'Actions'))];
      d.innerHTML = `<div class="ac-addf"><ui5-multi-combobox id="aaM" placeholder="Method">${['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].map(m => `<ui5-mcb-item text="${m}" ${v.m.includes(m) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox><ui5-input id="aaQ" placeholder="Search" value="${esc(v.q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <ui5-message-strip hide-close-button>You can select upto 20 Actions</ui5-message-strip><div class="small" style="margin:.5rem 0">Selected: ${v.sel.length} / 20</div>
        <div class="ac-addl">${groups.map((g, gi) => { const gl = l.filter(o => (o.group || 'Actions') === g); const open = v.open[g] !== undefined ? v.open[g] : gi === 0;
          return `<div class="ac-gh" data-g="${esc(g)}"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon><b>${esc(g)} (${gl.length})</b></div>${open ? gl.map(o => { const k = o.method + ' ' + o.path; return `<div class="ac-ar"><ui5-checkbox data-k="${esc(k)}" ${v.sel.includes(k) ? 'checked' : ''} ${!v.sel.includes(k) && v.sel.length >= 20 ? 'disabled' : ''}></ui5-checkbox>${meth(o.method)}<div><div class="mono">${esc(o.path)}</div><div class="small muted">${esc(o.desc || o.name)}</div></div></div>`; }).join('') : ''}`; }).join('') || '<div class="sb-none">No actions match. All actions of the specification may already be in the project.</div>'}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="aaAdd" ${v.sel.length ? '' : 'disabled'}>Add</ui5-button><ui5-button design="Transparent" id="aaCancel">Cancel</ui5-button></div>`;
      $('#aaM', d).addEventListener('selection-change', e => { v.m = e.detail.items.map(i => i.text); draw(); });
      $('#aaQ', d).addEventListener('change', e => { v.q = e.target.value; draw(); });
      $$('.ac-gh', d).forEach(g => g.addEventListener('click', () => { const k = g.dataset.g; const gi = groups.indexOf(k); v.open[k] = !(v.open[k] !== undefined ? v.open[k] : gi === 0); draw(); }));
      $$('.ac-ar ui5-checkbox', d).forEach(c => c.addEventListener('change', () => { v.sel = c.checked ? [...v.sel, c.dataset.k] : v.sel.filter(k => k !== c.dataset.k); draw(); }));
      $('#aaAdd', d).addEventListener('click', () => { v.sel.forEach(k => { const o = all.find(y => y.method + ' ' + y.path === k); x.acts.push(mkAction(o, o.spec || x.spec)); }); x.updated = Date.now(); U.sel[x.id] = x.acts.at(-1).id; close(); commit(`${v.sel.length} action${v.sel.length > 1 ? 's' : ''} added`); });
      $('#aaCancel', d).addEventListener('click', close);
    };
    draw();
  }
  function customDlg(x) {
    form({ title: 'Add Custom Action', size: 'sm', values: { m: 'GET' }, fields: [{ name: 'm', label: 'API Operation', type: 'select', placeholder: false, options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }, { name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description', type: 'textarea' }, { name: 'ep', label: 'Endpoint', req: true, placeholder: '/Customers/{id}', validate: s => /^\/[\w\-./{}()'$=,]*$/.test(s) ? (x.acts.some(a => a.path === s && a.method === $('ui5-select[name="m"]').value) ? 'This operation exists' : '') : 'Enter a path that starts with /, for example /Customers/{id}' }],
      submit: 'Add', onSubmit: v => { const a = mkAction({ method: v.m, path: v.ep, name: v.name, desc: v.desc, body: ['POST', 'PUT', 'PATCH'].includes(v.m) }, null); a.outputs = { 200: { header: [], body: [] } }; a.out = '200'; x.acts.push(a); U.sel[x.id] = a.id; x.updated = Date.now(); commit('Custom action added'); } });
  }

  /* ---------- the action editor ---------- */
  const flat = (l, depth = 0, path = '') => l.flatMap(f => [{ f, depth, path: path + f.key }, ...(f.children && !f.collapsed ? flat(f.children, depth + 1, path + f.key + '.') : [])]);
  function editor(id) {
    const x = B().actions.find(a => a.id === id); if (!x) return { full: true, cls: 'ct-page', html: illus('NoData', 'Project not found', '', `<ui5-button data-cb="${cb(() => go(H('actions')))}">Actions</ui5-button>`) };
    const ro = (U.ver && U.ver[x.id] && U.ver[x.id] !== 'Editable'); const tab = U.tab[x.id] || 'Actions';
    const verSel = `<ui5-select id="acVer" class="ac-ver" data-chg="${cb(el => { (U.ver = U.ver || {})[x.id] = el.selectedOption.value; render(); })}"><ui5-option value="Editable" ${!ro ? 'selected' : ''}>Editable · main</ui5-option>${x.versions.map(v => `<ui5-option value="${v.v}" ${ro && U.ver[x.id] === v.v ? 'selected' : ''}>${x.status === 'Published' && v === x.versions.at(-1) ? 'Published' : 'Released'} · ${v.v}</ui5-option>`).join('')}</ui5-select>`;
    const head = `<div class="ac-bar"><b>${esc(x.name)}</b>${verSel}<span class="grow"></span>${x.versions.length && !ro && x.status !== 'Editable' ? '' : ''}
      <ui5-button id="acRelease" ${ro ? 'disabled' : ''} design="${x.status === 'Editable' ? 'Emphasized' : 'Default'}" data-cb="${cb(() => releaseDlg(x))}">Release</ui5-button>${x.versions.length ? `<ui5-button id="acPublish" design="${x.status === 'Released' ? 'Emphasized' : 'Default'}" ${x.status === 'Published' && x.pubV === x.versions.at(-1).v ? 'disabled' : ''} data-cb="${cb(() => publishDlg(x))}">Publish</ui5-button>` : ''}
      <ui5-button design="Transparent" icon="action-settings" tooltip="Settings" id="acSettings" data-cb="${cb(() => settingsDlg(x))}"></ui5-button></div>`;
    const tabs = tabsCb(['Overview', 'Actions'], tab, t => { U.tab[x.id] = t; render(); }).replace('class="tabs"', 'class="tabs ac-tabs"');
    if (tab === 'Overview') return { full: true, cls: 'ac-ed', html: head + tabs + `<div class="ac-ov"><div class="ct-card"><h3>${esc(x.name)}</h3><p>${esc(x.desc || 'No description')}</p>
      ${kv([['Last Updated', `${fmt(x.updated)} by ${esc(x.by)}`], ['Created', `${fmt(x.created)} by ${esc(x.by)}`], ['Source', esc(x.source)], ['Destination', esc(x.dest || '-')], ['Status', esc(x.status)], ['Latest Version', esc(x.versions.length ? x.versions.at(-1).v : '-')]])}</div>
      <div class="ct-card"><h3>Members</h3>${table([{ h: 'User', f: m => esc(m.email) }, { h: 'Authorization', f: m => esc(m.auth) }], x.members)}<ui5-button icon="add-employee" data-cb="${cb(() => form({ title: 'Add Member', size: 'sm', values: { auth: 'Developer' }, fields: [{ name: 'email', label: 'User (e-mail)', req: true, validate: s => /^\S+@\S+\.\S+$/.test(s) ? (x.members.some(m => m.email === s) ? 'Already a member' : '') : 'Enter an e-mail address' }, { name: 'auth', label: 'Authorization', type: 'select', placeholder: false, options: ['Viewer', 'Developer', 'Administrator'] }], submit: 'Add', onSubmit: v => { x.members.push({ email: v.email, auth: v.auth }); commit('Member added'); } }))}">Add Member</ui5-button></div>
      <div class="ct-card"><h3>Metadata</h3>${kv([['Tags', esc((x.tags || []).join(', ') || '-')], ['Lines of Business', esc(x.lob || '-')], ['Product', esc(x.product || '-')]])}<ui5-button icon="edit" ${ro ? 'disabled' : ''} data-cb="${cb(() => form({ title: 'Edit Metadata', values: { tags: (x.tags || []).join(', '), desc: x.desc }, fields: [{ name: 'desc', label: 'Description', type: 'textarea' }, { name: 'tags', label: 'Tags (comma-separated)' }], submit: 'Save', onSubmit: v => { x.desc = v.desc; x.tags = v.tags.split(',').map(s => s.trim()).filter(Boolean); x.updated = Date.now(); commit('Saved'); } }))}">Edit</ui5-button></div></div>` };
    const q = (U.aq || '').toLowerCase(); const list = x.acts.filter(a => !q || (a.name + a.path).toLowerCase().includes(q));
    const a = x.acts.find(y => y.id === U.sel[x.id]) || x.acts[0];
    const left = `<div class="ac-left"><div class="ct-lh"><h3>Actions (${x.acts.length})</h3><span class="grow"></span><ui5-button id="acAdd" design="Transparent" end-icon="slim-arrow-down" ${ro ? 'disabled' : ''} data-cb="${cb(el => showMenu(el, [{ label: 'Available Action', fn: () => addActionsDlg(x), disabled: !availOf(x).length }, { label: 'Custom Action', fn: () => customDlg(x) }]))}">Add</ui5-button>
      <ui5-button design="Transparent" icon="overflow" tooltip="More Options" data-cb="${cb(el => showMenu(el, [{ label: 'Update API Specification', icon: 'upload', disabled: ro, fn: () => updSpec(x) }, { label: 'Download API Specification', icon: 'download', fn: () => dl(x.name + '-openapi.json', JSON.stringify(openapi(x), null, 2)) }]))}"></ui5-button></div>
      <div class="ac-ls"><ui5-input id="acQ2" placeholder="Search" value="${esc(U.aq || '')}" data-chg="${cb(el => { U.aq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Transparent" icon="sort" tooltip="Sort" data-cb="${cb(() => { x.acts.sort((p, r) => p.name.localeCompare(r.name)); commit(); })}"></ui5-button></div>
      ${list.map(y => `<div class="ac-li ${a && y.id === a.id ? 'on' : ''}" data-cb="${cb(() => { U.sel[x.id] = y.id; U.panel = null; render(); })}">${meth(y.method)}<span>${esc(y.name)}</span></div>`).join('') || `<div class="sb-none">${x.acts.length ? 'No match' : 'No actions yet. Choose Add.'}</div>`}</div>`;
    return { full: true, cls: 'ac-ed', html: head + tabs + `<div class="ac-split">${left}<div class="ac-right">${a ? actionPane(x, a, ro) : illus('NoEntries', 'No actions', 'Add actions from the specification or create a custom action.', '', 'Spot')}</div>${a && U.panel ? sidePanel(x, a, ro) : ''}</div>`, after: () => wireTest(x, a) };
  }
  function actionPane(x, a, ro) {
    const it = U.itab;
    const body = it === 'Input' ? inputTab(x, a, ro) : it === 'Output' ? outputTab(x, a, ro) : testTab(x, a);
    return `<div class="ac-ah"><h3 id="acName">${esc(a.name)}</h3><span class="grow"></span><ui5-button design="Transparent" icon="edit" tooltip="Rename" ${ro ? 'disabled' : ''} data-cb="${cb(() => form({ title: 'Edit Action', size: 'sm', values: { name: a.name, desc: a.desc }, fields: [{ name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: 'Save', onSubmit: v => { a.name = v.name; a.desc = v.desc; commit('Action saved'); } }))}"></ui5-button>
      <ui5-button design="Transparent" icon="copy" tooltip="Copy Action" ${ro ? 'disabled' : ''} data-cb="${cb(() => { const c = JSON.parse(JSON.stringify(a)); c.id = uid('ac'); c.name = a.name + ' (Copy)'; x.acts.splice(x.acts.indexOf(a) + 1, 0, c); U.sel[x.id] = c.id; commit('Action copied'); })}"></ui5-button>
      <ui5-button design="Transparent" icon="delete" tooltip="Delete" ${ro ? 'disabled' : ''} data-cb="${cb(() => confirmDlg('Delete Action', `Delete the action <b>${esc(a.name)}</b>?`, () => { x.acts = x.acts.filter(y => y !== a); commit('Action deleted'); }, 'Delete', true))}"></ui5-button></div>
      <div class="small">${esc(a.desc || '')}${!a.desc && !ro ? '<i class="muted">Add Description</i>' : ''}</div>
      <div class="ac-ep">${meth(a.method)}<ui5-input id="acPath" value="${esc(a.path)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => { if (!/^\//.test(el.value)) { toast('The endpoint must start with /'); render(); return; } a.path = el.value; const ks = (a.path.match(/\{(\w+)\}/g) || []).map(m => m.slice(1, -1)); ks.forEach(k => { if (!a.input.params.some(p => p.key === k && p.in === 'path')) a.input.params.unshift({ key: k, in: 'path', type: 'string', label: k, req: true, static: false, value: '', tags: [] }); }); a.input.params = a.input.params.filter(p => p.in !== 'path' || ks.includes(p.key)); commit('Endpoint saved'); })}"></ui5-input></div>
      ${tabsCb(['Input', 'Output', 'Test'], it, t => { U.itab = t; U.panel = null; render(); })}${body}`;
  }
  const chkCell = (sel, key) => `<ui5-checkbox class="ac-sel" ${sel.includes(key) ? 'checked' : ''} data-chg="${cb(el => { const i = sel.indexOf(key); if (el.checked && i < 0) sel.push(key); if (!el.checked && i >= 0) sel.splice(i, 1); render(); })}"></ui5-checkbox>`;
  function inputTab(x, a, ro) {
    U.psel = U.psel || []; U.bsel = U.bsel || [];
    const prm = a.input.params;
    return `<div class="ac-sec"><div class="ct-lh"><h4>Parameter</h4><span class="grow"></span><ui5-button design="Transparent" id="prmAdd" ${ro ? 'disabled' : ''} data-cb="${cb(() => addParamDlg(x, a))}">Add</ui5-button><ui5-button design="Transparent" ${ro || !U.psel.length ? 'disabled' : ''} data-cb="${cb(() => { a.input.params = prm.filter(p => !U.psel.includes(p.key) || p.in === 'path'); U.psel = []; commit('Removed (path parameters stay)'); })}">Remove</ui5-button></div>` +
      table([{ h: '', w: '3.25rem', f: p => chkCell(U.psel, p.key) }, { h: 'Key', f: p => `<b>${esc(p.key)}</b>${p.req ? '<span class="sb-err">*</span>' : ''}` }, { h: 'Parameter', f: p => esc(p.in) }, { h: 'Type', f: p => esc(p.type) }, { h: 'Label', f: p => esc(p.label) }, { h: 'Static', f: p => p.static ? 'Yes' : 'No' }, { h: 'Value', f: p => p.key === '$filter' && p.value ? `<i title="${esc(p.value)}">Conditions Applied</i>` : esc(p.value || '') }, { h: 'API Format', f: p => esc(p.fmt || '') }, { h: 'Tags', f: p => esc((p.tags || []).join(', ')) }, { h: '', w: '2rem', f: () => '<ui5-icon name="slim-arrow-right"></ui5-icon>' }],
        prm, { onRow: p => { U.panel = { kind: 'param', key: p.key }; render(); }, empty: 'No Data' }) + '</div>' +
      (['POST', 'PUT', 'PATCH'].includes(a.method) ? `<div class="ac-sec"><div class="ct-lh"><h4>Body</h4><span class="grow"></span><ui5-button design="Transparent" ${ro ? 'disabled' : ''} end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Field', fn: () => fieldDlg(a.input.body) }, { label: 'Fields from Sample JSON', fn: () => sampleDlg(a.input.body) }]))}">Add</ui5-button><ui5-button design="Transparent" ${ro || !U.bsel.length ? 'disabled' : ''} id="bodyRemove" data-cb="${cb(() => { const rm = l => l.filter(f => !U.bsel.includes(f.key)).map(f => f.children ? Object.assign(f, { children: rm(f.children) }) : f); a.input.body = rm(a.input.body); U.bsel = []; commit('Removed'); })}">Remove</ui5-button></div>` +
        bodyTable(a.input.body, U.bsel, f => { U.panel = { kind: 'in', key: f.key }; render(); }, true) + '</div>' : '');
  }
  function bodyTable(l, sel, onRow, input) {
    const rows = flat(l);
    return table([{ h: '', w: '3.25rem', f: r => chkCell(sel, r.f.key) }, { h: 'Key', f: r => `<span style="padding-left:${r.depth * 1.25}rem">${r.f.children ? `<ui5-icon class="ac-tw" name="${r.f.collapsed ? 'slim-arrow-right' : 'slim-arrow-down'}" data-cb="${cb(() => { r.f.collapsed = !r.f.collapsed; render(); })}"></ui5-icon>` : ''}<b>${esc(r.f.key)}</b>${r.f.req ? '<span class="sb-err">*</span>' : ''}</span>` }, { h: 'Type', f: r => esc(r.f.type) }, { h: 'Label', f: r => esc(r.f.label) },
      ...(input ? [{ h: 'Static', f: r => r.f.static ? 'Yes' : 'No' }, { h: 'Value', f: r => esc(r.f.value || '') }] : []), { h: 'API Format', f: r => esc(r.f.fmt || '') }, { h: 'Tags', f: r => esc((r.f.tags || []).join(', ')) }, { h: '', w: '2rem', f: r => r.f.children && r.f.type === 'object' ? `<ui5-icon name="collapse-group" title="Flatten Object" data-cb="${cb(() => { const host = findParent(l, r.f); const i = host.indexOf(r.f); host.splice(i, 1, ...r.f.children.map(c => Object.assign({}, c, { key: c.key, label: r.f.key + '_' + c.label }))); commit(`${r.f.key} flattened`); })}"></ui5-icon>` : '<ui5-icon name="slim-arrow-right"></ui5-icon>' }],
      rows, { onRow: r => onRow(r.f), empty: 'No Data' });
  }
  const findParent = (l, f) => l.includes(f) ? l : l.map(x => x.children ? findParent(x.children, f) : null).find(Boolean);
  const findField = (l, k) => { for (const f of l) { if (f.key === k) return f; if (f.children) { const r = findField(f.children, k); if (r) return r; } } return null; };
  function outputTab(x, a, ro) {
    const o = a.outputs[a.out] || { header: [], body: [] }; U.osel = U.osel || [];
    return `<div class="ac-sec"><ui5-label show-colon>Choose Output</ui5-label><div class="ac-row"><ui5-select id="outSel" data-chg="${cb(el => { a.out = el.selectedOption.value; render(); })}">${Object.keys(a.outputs).map(k => `<ui5-option value="${k}" ${k === a.out ? 'selected' : ''}>${k}</ui5-option>`).join('')}</ui5-select></div>
      <ui5-link ${ro ? 'disabled' : ''} data-cb="${cb(() => form({ title: 'Edit List', size: 'sm', intro: 'Add or remove HTTP response status codes for this action.', values: { codes: Object.keys(a.outputs).join(', ') }, fields: [{ name: 'codes', label: 'Status codes (comma-separated, or default)', req: true, validate: s => s.split(',').every(c => /^(\d{3}|default)$/.test(c.trim())) ? '' : 'Use three-digit codes or default' }], submit: 'Save', onSubmit: v => { const cs = [...new Set(v.codes.split(',').map(c => c.trim()))]; const n = {}; cs.forEach(c => { n[c] = a.outputs[c] || { header: [], body: [] }; }); a.outputs = n; if (!n[a.out]) a.out = cs[0]; commit('Output list saved'); } }))}">Edit List</ui5-link></div>
      <div class="ac-sec"><div class="ct-lh"><h4>Header</h4><span class="grow"></span><ui5-button design="Transparent" ${ro ? 'disabled' : ''} data-cb="${cb(() => fieldDlg(o.header))}">Add</ui5-button></div>${table([{ h: 'Key', f: f => `<b>${esc(f.key)}</b>` }, { h: 'Type', f: f => esc(f.type) }, { h: 'Label', f: f => esc(f.label) }, { h: 'API Format', f: f => esc(f.fmt || '') }, { h: 'Tags', f: f => esc((f.tags || []).join(', ')) }], o.header, { empty: 'No Data' })}</div>
      <div class="ac-sec"><div class="ct-lh"><h4>Body</h4><span class="grow"></span><ui5-button design="Transparent" ${ro ? 'disabled' : ''} end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Field', fn: () => fieldDlg(o.body) }, { label: 'Fields from Sample JSON', fn: () => sampleDlg(o.body) }]))}">Add</ui5-button><ui5-button design="Transparent" ${ro || !U.osel.length ? 'disabled' : ''} data-cb="${cb(() => { const rm = l => l.filter(f => !U.osel.includes(f.key)).map(f => f.children ? Object.assign(f, { children: rm(f.children) }) : f); o.body = rm(o.body); U.osel = []; commit('Removed'); })}">Remove</ui5-button></div>` +
      bodyTable(o.body, U.osel, f => { U.panel = { kind: 'out', key: f.key }; render(); }, false) + '</div>';
  }
  function sidePanel(x, a, ro) {
    const P = U.panel; const f = P.kind === 'param' ? a.input.params.find(p => p.key === P.key) : findField(P.kind === 'in' ? a.input.body : (a.outputs[a.out] || { body: [] }).body, P.key); if (!f) return '';
    const isIn = P.kind !== 'out'; const types = ['string', 'number', 'integer', 'boolean', 'date', 'date-time', 'object', 'array'];
    const set = (k, val) => { f[k] = val; a.changed = true; x.updated = Date.now(); save(); };
    return `<aside class="ac-side"><div class="ct-lh"><h3>${esc(f.key)}</h3><span class="grow"></span><ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { U.panel = null; render(); })}"></ui5-button></div>
      <ui5-label>Key:</ui5-label><ui5-input value="${esc(f.key)}" readonly></ui5-input>
      <ui5-label>Mandatory:</ui5-label><ui5-switch id="spReq" ${f.req ? 'checked' : ''} ${ro || f.in === 'path' ? 'disabled' : ''} text-on="YES" text-off="NO" data-chg="${cb(el => set('req', el.checked))}"></ui5-switch>
      <ui5-label>Type:</ui5-label><ui5-select id="spType" ${ro ? 'disabled' : ''} data-chg="${cb(el => { set('type', el.selectedOption.value); render(); })}">${types.map(t => `<ui5-option value="${t}" ${t === f.type ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select>
      ${f.origType && f.origType !== f.type || f.type !== (f.t0 = f.t0 || f.type) ? '<ui5-message-strip design="Critical" hide-close-button>Avoid changing types to prevent potential problems.</ui5-message-strip>' : ''}
      <ui5-label>Label:</ui5-label><ui5-input id="spLabel" value="${esc(f.label)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => { set('label', el.value); render(); })}"></ui5-input>
      <ui5-label>Description:</ui5-label><ui5-textarea placeholder="Enter Description" value="${esc(f.desc || '')}" ${ro ? 'readonly' : ''} data-chg="${cb(el => set('desc', el.value))}"></ui5-textarea>
      ${isIn ? `<ui5-label>Static:</ui5-label><ui5-switch ${f.static ? 'checked' : ''} ${ro ? 'disabled' : ''} text-on="YES" text-off="NO" data-chg="${cb(el => { set('static', el.checked); render(); })}"></ui5-switch>
      ${P.kind === 'param' && f.key === '$filter' ? `<ui5-label>Value:</ui5-label><ui5-input id="spFilter" readonly value="${f.value ? 'Conditions Applied' : ''}" placeholder="Choose to open the Condition Editor" ${ro ? '' : `data-cb="${cb(() => filterDlg(x, a, f))}"`}><ui5-icon slot="icon" name="value-help"></ui5-icon></ui5-input>${f.value ? `<div class="mono small ac-fx">${esc(f.value)}</div>` : ''}`
        : `<ui5-label>${f.static ? 'Value' : 'Default Value (for tests)'}:</ui5-label><ui5-input id="spVal" value="${esc(f.value || '')}" ${ro ? 'readonly' : ''} placeholder="\${OtherParam} refers to another parameter" data-chg="${cb(el => { set('value', el.value); render(); })}"></ui5-input>`}
      <ui5-label>Max Length:</ui5-label><ui5-input type="Number" value="${esc(f.max || '')}" ${ro ? 'readonly' : ''} data-chg="${cb(el => set('max', el.value))}"></ui5-input>
      ${f.type === 'string' && f.in !== 'header' ? `<ui5-checkbox text="Handle Special Characters" ${f.esc ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => set('esc', el.checked))}"></ui5-checkbox>` : ''}` : ''}
      ${/date/.test(f.type) ? `<ui5-label>API Format:</ui5-label><ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => { set('fmt', el.selectedOption.value); render(); })}">${['', 'yyyy-MM-dd', 'yyyyMMdd', 'dd.MM.yyyy', "yyyy-MM-dd'T'HH:mm:ss", '/Date(ms)/'].map(o => `<ui5-option value="${o}" ${o === (f.fmt || '') ? 'selected' : ''}>${o || 'Default'}</ui5-option>`).join('')}</ui5-select>` : ''}
      <ui5-label>Tags:</ui5-label><ui5-multi-combobox ${ro ? 'disabled' : ''} id="spTags">${(isIn ? ['$search', '$top', '$skip', '$at', '$from', '$to'] : ['array']).map(t => `<ui5-mcb-item text="${t}" ${(f.tags || []).includes(t) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>
      </aside>`;
  }
  /* $filter › Value: SAP Build's "Apply Filters". Condition Editor: groups of conditions (Column, Condition, Criteria). A condition
     after the first one, an inner group and a further group join what comes before with And or Or. Text Expression: the $filter
     text itself. Criteria can name another input field of the action as ${Key}, such as a custom field FirstName. */
  const CONDS = [['eq', 'equal to'], ['ne', 'not equal to'], ['gt', 'greater than'], ['ge', 'greater than or equal to'], ['lt', 'less than'], ['le', 'less than or equal to']];
  function filterDlg(x, a, f) {
    const sp = SPECS[a.spec]; const set = sp && a.set && sp.sets[a.set]; const v2 = !(sp && (sp.v4 || sp.cap));
    const leaf = []; const walkF = l => (l || []).forEach(y => { if (y.children) walkF(y.children); else if (!leaf.some(z => z.key === y.key)) leaf.push(y); });
    walkF(set ? set.fields : (a.outputs[a.out] || {}).body);
    const typeOf = c => (leaf.find(y => y.key === c) || {}).type || 'string';
    const refs = a.input.params.filter(q => !q.key.startsWith('$')).map(q => '${' + q.key + '}');
    const cond = () => ({ c: '', o: 'eq', v: '' }); const grp = () => ({ join: 'and', items: [cond()] });
    const st = f.cond ? JSON.parse(JSON.stringify(f.cond)) : { mode: f.value ? 'Text Expression' : 'Condition Editor', groups: [grp()] };
    if (st.text === undefined) st.text = f.value || '';
    const lit = (c, v) => { const t = typeOf(c); if (/^\$\{\w+\}$/.test(v) && /^(number|integer|boolean)$/.test(t)) return v; if (/^(number|integer)$/.test(t) && /^-?\d+(\.\d+)?$/.test(v)) return v;
      if (t === 'boolean' && /^(true|false)$/i.test(v)) return v.toLowerCase(); if (/date/.test(t) && v2) return `datetime'${v}'`; return `'${String(v).replace(/'/g, "''")}'`; };
    const join = parts => parts.filter(([e]) => e).map(([e, j], k) => (k ? ` ${j} ` : '') + e).join('');
    const exG = g => { const e = join(g.items.map(i => [i.items ? exG(i) : i.c && String(i.v).trim() !== '' ? `${i.c} ${i.o} ${lit(i.c, String(i.v).trim())}` : '', i.join || 'and'])); return e ? `(${e})` : ''; };
    const exAll = () => join(st.groups.map(g => [exG(g), g.join || 'and']));
    const at = path => path.split('.').reduce((o, k) => o[k], st);
    const prune = g => { g.items = g.items.filter(i => !i.items || (prune(i), i.items.length)); };
    const { d, close } = dialogShell('Apply Filters', 'wide'); let err = '';
    const joinSel = (p, j) => `<ui5-select class="afJoin" data-p="${p}" accessible-name="And or Or"><ui5-option value="and" ${j !== 'or' ? 'selected' : ''}>And</ui5-option><ui5-option value="or" ${j === 'or' ? 'selected' : ''}>Or</ui5-option></ui5-select>`;
    const rows = (g, path, depth, label, first) => g.items.map((it, k) => {
      const ip = `${path}.items.${k}`;
      if (it.items) return rows(it, ip, depth + 1, 'Inner Group', k === 0) + `<tr class="af-links"><td></td><td colspan="4" style="padding-left:${depth + 1}rem"><ui5-link class="afAddC" data-p="${ip}">Add Condition</ui5-link></td></tr>`;
      const type = k === 0 ? `${first ? '' : joinSel(path, g.join)}<b>${label}</b>` : joinSel(ip, it.join);
      return `<tr><td class="af-type" style="padding-left:${depth}rem">${type}</td>
        <td><ui5-select class="afCol" data-p="${ip}" accessible-name="Column"><ui5-option value="" ${it.c ? '' : 'selected'}>Select</ui5-option>${leaf.map(y => `<ui5-option value="${esc(y.key)}" ${y.key === it.c ? 'selected' : ''}>${esc(y.key)}</ui5-option>`).join('')}</ui5-select></td>
        <td><ui5-select class="afCond" data-p="${ip}" accessible-name="Condition">${CONDS.map(([o, l]) => `<ui5-option value="${o}" ${o === it.o ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select></td>
        <td><ui5-combobox class="afCrit" data-p="${ip}" value="${esc(it.v)}" placeholder="Value or \${Field}" accessible-name="Criteria">${refs.map(r => `<ui5-cb-item text="${esc(r)}"></ui5-cb-item>`).join('')}</ui5-combobox></td>
        <td><ui5-button design="Transparent" icon="delete" class="afDel" data-p="${ip}" tooltip="Delete"></ui5-button></td></tr>`;
    }).join('');
    const draw = () => {
      const tm = st.mode === 'Text Expression';
      d.innerHTML = `<div class="dlg-content af"><div class="af-top"><span class="grow"></span>${seg(['Condition Editor', 'Text Expression'], st.mode, m => { if (m === st.mode) return; if (m === 'Text Expression') st.text = exAll() || st.text; st.mode = m; err = ''; draw(); })}<span class="grow"></span>${tm ? '' : '<ui5-button id="afAddG" design="Transparent">Add Group</ui5-button>'}</div>
        ${tm ? `<ui5-textarea id="afText" class="mono" rows="4" growing value="${esc(st.text)}" placeholder="FirstName eq '\${FirstName}' and LastName ne 'Doe'"></ui5-textarea><div class="hint">OData $filter syntax: eq, ne, gt, ge, lt, le joined with and, or, not and parentheses. Text values in single quotes; \${Field} is replaced by the value of that input field.</div>`
          : `<table class="af-t"><thead><tr><th>Type</th><th>Column</th><th>Condition</th><th>Criteria</th><th></th></tr></thead><tbody>${st.groups.map((g, gi) => rows(g, `groups.${gi}`, 0, 'Group', gi === 0) + `<tr class="af-links"><td></td><td colspan="4"><ui5-link class="afAddC" data-p="groups.${gi}">Add Condition</ui5-link></td></tr><tr class="af-links"><td colspan="5"><ui5-link class="afAddIG" data-p="groups.${gi}">Add Inner Group</ui5-link></td></tr>`).join('')}</tbody></table>
          <div class="small af-prev">$filter: <span class="mono" id="afPrev">${esc(exAll()) || '<i>no condition yet</i>'}</span></div>`}
        ${err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err)}</ui5-message-strip>` : ''}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="afOk">OK</ui5-button><ui5-button design="Transparent" id="afX">Cancel</ui5-button></div>`;
      const prev = () => { const e = $('#afPrev', d); if (e) e.innerHTML = esc(exAll()) || '<i>no condition yet</i>'; };
      $$('.afCol', d).forEach(el => el.addEventListener('change', () => { at(el.dataset.p).c = el.selectedOption.value; prev(); }));
      $$('.afCond', d).forEach(el => el.addEventListener('change', () => { at(el.dataset.p).o = el.selectedOption.value; prev(); }));
      $$('.afJoin', d).forEach(el => el.addEventListener('change', () => { at(el.dataset.p).join = el.selectedOption.value; prev(); }));
      $$('.afCrit', d).forEach(el => ['input', 'change'].forEach(t => el.addEventListener(t, () => { at(el.dataset.p).v = el.value; prev(); })));
      $$('.afDel', d).forEach(el => el.addEventListener('click', () => { const sg = el.dataset.p.split('.'); const k = +sg.pop(); sg.pop(); at(sg.join('.')).items.splice(k, 1); st.groups.forEach(prune); st.groups = st.groups.filter(g => g.items.length); if (!st.groups.length) st.groups.push(grp()); draw(); }));
      $$('.afAddC', d).forEach(el => el.addEventListener('click', () => { at(el.dataset.p).items.push(cond()); draw(); }));
      $$('.afAddIG', d).forEach(el => el.addEventListener('click', () => { at(el.dataset.p).items.push(grp()); draw(); }));
      const ag = $('#afAddG', d); if (ag) ag.addEventListener('click', () => { st.groups.push(grp()); draw(); });
      const ta = $('#afText', d); if (ta) ta.addEventListener('input', () => { st.text = ta.value; });
      $('#afX', d).addEventListener('click', close);
      $('#afOk', d).addEventListener('click', () => {
        if (ta) st.text = ta.value;
        const bad = []; const chk = g => g.items.forEach(i => { if (i.items) chk(i); else if (!!i.c !== (String(i.v).trim() !== '')) bad.push(i); }); if (!st.mode.startsWith('Text')) st.groups.forEach(chk);
        if (bad.length) { err = 'Complete each condition: select a column and enter a criteria (or delete the condition).'; draw(); return; }
        const ex = st.mode === 'Text Expression' ? st.text.trim() : exAll();
        try { odataFilter(ex.replace(/\$\{\w+\}/g, '0')); } catch (e) { err = e.message; draw(); return; }
        f.value = ex; if (ex) f.cond = JSON.parse(JSON.stringify(st)); else delete f.cond; a.changed = true; x.updated = Date.now(); close(); commit(ex ? 'Conditions applied: ' + ex : 'Filter removed');
      });
    };
    draw();
  }
  /* Input › Parameter › Add: SAP Build's "Add New Field". Available Fields: parameters of the API operation that the action no longer
     has. New Field: a field of your own. A custom field is not sent to the API; other values use it as ${Key} (for example in $filter). */
  function addParamDlg(x, a) {
    const o = availOf(x).find(y => y.method === a.method && y.path === a.path);
    const avail = o ? mkAction(o, o.spec || x.spec).input.params.filter(p => !a.input.params.some(q => q.key === p.key)) : [];
    const { d, close } = dialogShell('Add New Field', 'sm');
    const v = { tab: 'Available Fields', sel: [], key: '', req: false, in: 'custom', type: 'string', label: '', static: false, value: '', desc: '', max: '' }; let err = {};
    const read = () => $$('[name]', d).forEach(el => { const n = el.getAttribute('name'); v[n] = el.tagName === 'UI5-SWITCH' ? !!el.checked : el.tagName === 'UI5-SELECT' ? el.selectedOption.value : el.value; });
    const fld = (n, label, html, req) => `<div class="field"><ui5-label ${req ? 'required' : ''} show-colon>${label}</ui5-label>${html}</div>`;
    const inp = (n, ph, type) => `<ui5-input name="${n}" ${type ? `type="${type}"` : ''} value="${esc(v[n])}" placeholder="${esc(ph || '')}" ${err[n] ? 'value-state="Negative"' : ''}>${err[n] ? `<div slot="valueStateMessage">${esc(err[n])}</div>` : ''}</ui5-input>`;
    const sel = (n, opts) => `<ui5-select name="${n}">${opts.map(t => `<ui5-option value="${t}" ${t === v[n] ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select>`;
    const sw = n => `<ui5-switch name="${n}" ${v[n] ? 'checked' : ''} text-on="YES" text-off="NO"></ui5-switch>`;
    const draw = () => {
      d.innerHTML = tabsCb(['Available Fields', 'New Field'], v.tab, t => { if (v.tab === 'New Field') read(); v.tab = t; err = {}; draw(); }) + `<div class="dlg-content anf">${v.tab === 'Available Fields'
        ? (avail.length ? avail.map(p => `<div class="ac-ar"><ui5-checkbox class="anfAv" data-k="${esc(p.key)}" ${v.sel.includes(p.key) ? 'checked' : ''}></ui5-checkbox><div><div class="mono">${esc(p.key)}</div><div class="small muted">${esc(p.in)} · ${esc(p.type)}</div></div></div>`).join('')
          : '<div class="sb-none">No Data: every field of the API operation is in the action. Choose <b>New Field</b> to add a field of your own.</div>')
        : fld('key', 'Key', inp('key'), true) + fld('req', 'Mandatory', sw('req')) + fld('in', 'Parameter', sel('in', ['custom', 'query', 'header', 'path'])) + fld('type', 'Type', sel('type', ['string', 'number', 'integer', 'boolean', 'date', 'date-time']), true)
          + fld('label', 'Label', inp('label')) + fld('static', 'Static', sw('static')) + fld('value', 'Value', inp('value', 'Enter Value'))
          + fld('desc', 'Description', `<ui5-textarea name="desc" rows="3" placeholder="Enter Description" value="${esc(v.desc)}"></ui5-textarea>`) + fld('max', 'Max Length', inp('max', 'e.g.: 20', 'Number'))
          + '<div class="hint">A <b>custom</b> field is not sent to the API. Other values of the action can use it as ${Key}, for example the Criteria of $filter.</div>'}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="anfAdd">Add</ui5-button><ui5-button design="Transparent" id="anfX">Cancel</ui5-button></div>`;
      $$('.anfAv', d).forEach(c => c.addEventListener('change', () => { v.sel = c.checked ? [...v.sel, c.dataset.k] : v.sel.filter(k => k !== c.dataset.k); }));
      $('#anfX', d).addEventListener('click', close);
      $('#anfAdd', d).addEventListener('click', () => {
        if (v.tab === 'Available Fields') { if (!v.sel.length) { toast('Select at least one field, or choose New Field'); return; } a.input.params.push(...avail.filter(p => v.sel.includes(p.key))); close(); commit(`${v.sel.length} field${v.sel.length > 1 ? 's' : ''} added`); return; }
        read(); err = {}; const k = v.key.trim();
        if (!k) err.key = 'Enter a value'; else if (a.input.params.some(p => p.key === k)) err.key = 'This key exists'; else if (v.in === 'path' && !a.path.includes(`{${k}}`)) err.key = `Add {${k}} to the endpoint first`;
        if (Object.keys(err).length) { draw(); return; }
        a.input.params.push({ key: k, in: v.in, type: v.type, label: v.label.trim() || k, desc: v.desc, max: v.max, static: v.static, value: v.value, req: v.in === 'path' || v.req, tags: [] }); close(); commit(`Field ${k} added`);
      });
    };
    draw();
  }
  function fieldDlg(list) {
    form({ title: 'Add Field', size: 'sm', values: { type: 'string' }, fields: [{ name: 'key', label: 'Key', req: true, validate: k => list.some(f => f.key === k) ? 'This key exists' : '' }, { name: 'type', label: 'Type', type: 'select', placeholder: false, options: ['string', 'number', 'integer', 'boolean', 'date', 'date-time', 'object', 'array'] }, { name: 'label', label: 'Label' }], submit: 'Add', onSubmit: v => { list.push({ key: v.key, type: v.type, label: v.label || v.key, ...(['object', 'array'].includes(v.type) ? { children: [] } : {}) }); commit('Field added'); } });
  }
  const fromJson = o => Object.entries(o).filter(([k]) => !k.startsWith('@')).map(([k, v]) => Array.isArray(v) ? { key: k, type: 'array', label: k, children: v[0] && typeof v[0] === 'object' ? fromJson(v[0]) : [] } : v && typeof v === 'object' ? { key: k, type: 'object', label: k, children: fromJson(v) } : { key: k, type: typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string', label: k });
  function sampleDlg(list) {
    form({ title: 'Fields from Sample JSON', fields: [{ name: 'j', label: 'Sample JSON', type: 'textarea', req: true, placeholder: '{"firstName":"John","address":{"city":"Berlin"}}' }], submit: 'Add',
      onSubmit: v => { let o; try { o = JSON.parse(v.j); } catch (e) { return 'Not valid JSON: ' + e.message; } if (typeof o !== 'object' || Array.isArray(o)) return 'Enter a JSON object'; const n = fromJson(o).filter(f => !list.some(x => x.key === f.key)); list.push(...n); commit(`${n.length} field${n.length === 1 ? '' : 's'} added`); } });
  }
  function updSpec(x) {
    form({ title: 'Update API Specification', intro: 'Upload a new or changed version of the specification (EDMX, XML, or OpenAPI 2.x/3.x JSON). Actions already in the project are kept; new operations can be added.', fields: [{ name: 'file', label: 'File', type: 'file', accept: '.edmx,.xml,.json', req: true }], submit: 'Update',
      onSubmit: v => { try { const ops = parseSpec(v.file, v.file__name); if (!ops.length) return 'No operations found'; if ((SPECS[x.spec] || {}).live && SPECS[ops[0].spec]) SPECS[ops[0].spec].live = true; x.avail = ops; x.spec = ops[0].spec || x.spec; x.updated = Date.now(); commit(`Specification updated: ${ops.length} operations available`); } catch (e) { return e.message; } } });
  }
  const openapi = x => ({ openapi: '3.0.1', info: { title: x.name, version: x.versions.length ? x.versions.at(-1).v : '0.0.1', description: x.desc }, paths: Object.fromEntries([...new Set(x.acts.map(a => a.path))].map(p => [p, Object.fromEntries(x.acts.filter(a => a.path === p).map(a => [a.method.toLowerCase(), { summary: a.name, description: a.desc, parameters: a.input.params.map(q => ({ name: q.key, in: q.in, required: !!q.req, schema: { type: q.type } })) }]))])) });

  /* ---------- Test ---------- */
  function testTab(x, a) {
    const dests = ((sa() && sa().dests) || []).filter(d => (d.props || []).some(p => p.k === 'sap.applicationdevelopment.actions.enabled' && p.v === 'true') && d.type === 'HTTP');
    const T = (U.test = U.test || {})[a.id] = U.test[a.id] || { vals: {}, body: {}, dest: x.dest || (dests[0] || {}).name || '', url: '', auth: 'None', res: null, variant: null };
    const vs = a.variants; const prm = a.input.params.filter(p => !p.static);
    return `<div class="ac-sec"><h4>Connectivity</h4><div class="ct-card ac-conn">${seg(['Destination', 'Manual'], U.conn, c => { U.conn = c; render(); })}
      ${U.conn === 'Destination' ? `<div class="ac-row"><ui5-label required show-colon>Destination</ui5-label><ui5-icon name="hint" title="Destinations of ${esc(sa().name)} with sap.applicationdevelopment.actions.enabled and sap.processautomation.enabled = true. Values of sap-language and sap-client in the destination win over the action."></ui5-icon></div><ui5-select id="tDest">${dests.map(d => `<ui5-option value="${esc(d.name)}" ${d.name === T.dest ? 'selected' : ''}>${esc(d.name)}</ui5-option>`).join('')}</ui5-select>`
        : `<ui5-label required>Service URL</ui5-label><ui5-input id="tUrl" placeholder="https://host/path" value="${esc(T.url)}"></ui5-input><ui5-label>Authentication Type</ui5-label><ui5-select id="tAuth">${['None', 'Basic Authentication'].map(o => `<ui5-option ${o === T.auth ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select>${T.auth !== 'None' ? '<ui5-input id="tUser" placeholder="User"></ui5-input><ui5-input id="tPw" type="Password" placeholder="Password"></ui5-input>' : ''}`}</div></div>
      <div class="ac-sec"><h4>Test Input Values</h4><div class="ct-card"><div class="ct-lh"><ui5-button design="Transparent" end-icon="slim-arrow-down" id="tVar" data-cb="${cb(el => showMenu(el, [...vs.map(v => ({ label: (v.fav ? '★ ' : '') + v.name + (v.def ? ' (default)' : ''), fn: () => { T.vals = Object.assign({}, v.vals); T.body = Object.assign({}, v.body); T.variant = v.name; render(); } })), null, { label: 'Save As', icon: 'save', fn: () => saveVariant(a, T) }, { label: 'Save', disabled: !T.variant, fn: () => { const v = vs.find(y => y.name === T.variant); readTest(T); v.vals = Object.assign({}, T.vals); v.body = Object.assign({}, T.body); commit('Test variant saved'); } }, { label: 'Manage', icon: 'action-settings', disabled: !vs.length, fn: () => manageVariants(a) }]))}">${esc(T.variant || 'Blank Test')}*</ui5-button><span class="grow"></span>
        <ui5-button design="Transparent" id="tRun" ${T.busy ? 'disabled' : ''}>Test</ui5-button><ui5-button design="Transparent" id="tClear">Clear</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { readTest(T); infoDlg('Test Input as JSON', `<pre class="mono mon-ctx">${esc(JSON.stringify(Object.assign({}, T.vals, Object.keys(T.body).length ? { body: T.body } : {}), null, 2))}</pre>`); })}">Convert to JSON</ui5-button></div>
        ${table([{ h: 'Label', f: p => `${esc(p.label)}${p.req ? '<span class="sb-err">*</span>' : ''}` }, { h: 'Value', f: p => `<ui5-input class="tIn" data-k="${esc(p.key)}" value="${esc(T.vals[p.key] !== undefined ? T.vals[p.key] : p.value || '')}" placeholder="${esc(p.type)}"></ui5-input>` }], prm, { empty: 'No input parameters' })}
        ${['POST', 'PUT', 'PATCH'].includes(a.method) ? `<h4>Body</h4>${table([{ h: 'Label', f: f => esc(f.label) }, { h: 'Value', f: f => `<ui5-input class="tBody" data-k="${esc(f.key)}" value="${esc(T.body[f.key] !== undefined ? T.body[f.key] : f.value || '')}" placeholder="${esc(f.type)}"></ui5-input>` }], a.input.body.filter(f => !f.children && !f.static), { empty: 'No body fields' })}` : ''}</div></div>
      <div class="ac-sec"><div class="ct-lh"><h4>Test Preview</h4><span class="grow"></span><ui5-button design="Transparent" data-cb="${cb(() => { T.res = null; render(); })}">Clear</ui5-button></div><div class="ct-card">${T.res ? `<div class="ct-lh">${seg(['Request', 'Response'], U.prev, p => { U.prev = p; render(); })}<span class="grow"></span><b class="${T.res.code < 300 ? 'ac-ok' : 'sb-err'}">${T.res.code}: ${esc(T.res.text)}</b></div>
        ${T.res.warn ? `<ui5-message-strip design="Critical" hide-close-button>${esc(T.res.warn)}</ui5-message-strip>` : ''}<pre class="mono ac-code" id="tOut">${esc(U.prev === 'Request' ? T.res.req : T.res.body)}</pre>${T.res.code < 300 && T.res.json ? `<ui5-button icon="generate-shortcut" data-cb="${cb(() => { const o = a.outputs[a.out] || (a.outputs[a.out] = { header: [], body: [] }); o.body = fromJson(T.res.json); commit('Output generated from the response'); })}">Generate Output</ui5-button>` : ''}` : T.busy ? '<div class="small"><ui5-busy-indicator active size="S"></ui5-busy-indicator> Waiting for the answer…</div>' : '<div class="muted small">Enter the test values and choose Test. The API response is limited to 1 MB.</div>'}</div></div>`;
  }
  function readTest(T) { $$('.tIn').forEach(i => { T.vals[i.dataset.k] = i.value; }); $$('.tBody').forEach(i => { T.body[i.dataset.k] = i.value; }); const d = $('#tDest'); if (d) T.dest = d.value; const u = $('#tUrl'); if (u) T.url = u.value; }
  function wireTest(x, a) {
    if (!a || U.itab !== 'Test') return; const T = U.test[a.id];
    const au = $('#tAuth'); if (au) au.addEventListener('change', () => { readTest(T); T.auth = au.selectedOption.textContent; render(); });
    const run = $('#tRun'); if (run) run.addEventListener('click', () => {
      readTest(T); const at = location.hash;
      const fin = r => { T.busy = false; T.res = r; U.prev = 'Response'; if (window.PR) PR.emit('action-test', Object.assign({ proj: x.id, name: x.name, spec: x.spec, set: a.set || '', method: a.method, path: a.path, code: T.res.code, dest: T.dest || '' }, r.auth !== undefined ? { live: true, auth: r.auth, res: String(r.body).slice(0, 300) } : {})); if (location.hash === at) render(); };
      const r = runTest(x, a, T); if (r && r.then) { T.busy = true; T.res = null; render(); r.then(fin); } else fin(r); });
    const cl = $('#tClear'); if (cl) cl.addEventListener('click', () => { T.vals = {}; T.body = {}; T.variant = null; render(); });
  }
  function runTest(x, a, T) {
    const base = U.conn === 'Destination' ? ((sa().dests.find(d => d.name === T.dest) || {}).url || '') : T.url;
    if (U.conn === 'Manual' && !/^https?:\/\/\S+/.test(T.url)) return { code: 0, text: 'Error', req: '', body: 'Enter a valid service URL.' };
    if (!base) return { code: 0, text: 'Error', req: '', body: 'Select a destination.' };
    const vals = {}; a.input.params.forEach(p => { let v = p.static ? p.value : T.vals[p.key] !== undefined ? T.vals[p.key] : p.value; v = String(v || '').replace(/\$\{(\w+)\}/g, (m, k) => T.vals[k] || ''); vals[p.key] = v; });
    const miss = a.input.params.filter(p => p.req && !vals[p.key]); if (miss.length) return { code: 400, text: 'Bad Request', req: '', body: `Failed to validate request payload against input schema defined in action metadata: required parameter ${miss.map(p => p.key).join(', ')} missing` };
    const badT = a.input.params.find(p => vals[p.key] && ['integer', 'number'].includes(p.type) && isNaN(+vals[p.key])); if (badT) return { code: 400, text: 'Bad Request', req: '', body: `Failed to validate request payload against input schema defined in action metadata: ${badT.key} must be a ${badT.type}` };
    let path = a.path.replace(/\{(\w+)\}/g, (m, k) => encodeURIComponent(a.input.params.find(p => p.key === k && p.esc) ? vals[k].replace(/'/g, "''") : vals[k]));
    const qs = a.input.params.filter(p => p.in === 'query' && vals[p.key]).map(p => `${p.key}=${encodeURIComponent(vals[p.key])}`).join('&');
    const url = base.replace(/\/$/, '') + (x.settings.resPath ? '/' + x.settings.resPath.replace(/^\/|\/$/g, '') : '') + path + (qs ? '?' + qs : '');
    const hdrs = a.input.params.filter(p => p.in === 'header' && vals[p.key]).map(p => `${p.key}: ${vals[p.key]}`);
    if (x.settings.csrf && a.method !== 'GET') hdrs.push('x-csrf-token: <fetched from ' + (x.settings.csrfEp || a.path) + '>');
    const body = Object.fromEntries(Object.entries(T.body).filter(([, v]) => v !== ''));
    const req = `${a.method} ${url}\n${hdrs.join('\n')}${['POST', 'PUT', 'PATCH'].includes(a.method) ? '\n\n' + JSON.stringify(body, null, 2) : ''}`;
    const sp = SPECS[a.spec]; const set = sp && a.set && sp.sets[a.set];
    if ((sp || SPECS[x.spec] || {}).live) return callService(x, a, T, (x.settings.resPath ? '/' + x.settings.resPath.replace(/^\/|\/$/g, '') : '') + path + (qs ? '?' + qs : ''), Object.fromEntries(a.input.params.filter(p => p.in === 'header' && vals[p.key]).map(p => [p.key.toLowerCase(), vals[p.key]])), url);
    // the practice S/4HANA and SuccessFactors systems answer from their own data (js/sb-s4.js)
    if (SB.s4Run) { const r = SB.s4Run(x, a, set, vals, body, T); if (r) return Object.assign({ req, warn: '' }, r, { body: r.body !== undefined ? r.body : JSON.stringify(r.json, null, 2) }); }
    // the tutorial's mock business partner service: reads by key and lists with $filter, $orderby, $skip, $top and $inlinecount; the
    // records carry the fields of the action's output (the fields you removed there are not returned)
    const mock = set && (MOCK[a.spec] || {})[a.set];
    if (mock && a.method === 'GET' && !/\/to_\w+$/.test(a.path)) {
      const keep = new Set(); const walkO = l => (l || []).forEach(f => { if (f.children) walkO(f.children); else keep.add(f.key); }); walkO((a.outputs[a.out] || {}).body);
      const cut = r => keep.size && [...keep].some(k => k in r) ? Object.fromEntries(Object.entries(r).filter(([k]) => keep.has(k))) : Object.assign({}, r);
      const ok = j => ({ code: 200, text: 'OK', req, body: JSON.stringify(j, null, 2), json: j, warn: '' });
      const bad = (code, text, msg) => ({ code, text, req, body: JSON.stringify({ error: { code: String(code), message: { lang: 'en', value: msg } } }, null, 2), warn: '' });
      const kp = a.input.params.find(p => p.in === 'path');
      if (kp) { const r = mock.find(y => String(y[set.key]) === String(vals[kp.key])); return r ? ok({ d: cut(r) }) : bad(404, 'Not Found', `Resource not found for segment '${a.set}'`); }
      let rows; try { rows = mock.filter(odataFilter(vals.$filter)); } catch (e) { return bad(400, 'Bad Request', e.message); }
      const n = rows.length;
      if (vals.$orderby) { const [k, dir] = String(vals.$orderby).trim().split(/\s+/); rows = rows.slice().sort((p, q) => (p[k] > q[k] ? 1 : p[k] < q[k] ? -1 : 0) * (/desc/i.test(dir || '') ? -1 : 1)); }
      const skip = +vals.$skip || 0; rows = rows.slice(skip, vals.$top ? skip + +vals.$top : undefined);
      return ok({ d: Object.assign(vals.$inlinecount === 'allpages' ? { __count: String(n) } : {}, { results: rows.map(cut) }) });
    }
    // the tutorial's badge service keeps its badge requests (S.build.badges, shown in the Badge Requests app #/badges):
    // createBadge adds one with a new badge number, the Badges reads list them, PATCH changes one and DELETE removes it
    if (a.spec === 'badge' && set && set === sp.sets.Badges) {
      const st = SB.badges(); const kp = a.input.params.find(p => p.in === 'path'); const id = kp ? vals[kp.key] : '';
      const ok = (code, j) => ({ code, text: code === 201 ? 'Created' : 'OK', req, body: JSON.stringify(j, null, 2), json: j, warn: '' });
      const nf = () => ({ code: 404, text: 'Not Found', req, body: JSON.stringify({ error: { code: '404', message: `No entity found for key ${id} in Badges` } }, null, 2), warn: '' });
      const now = new Date().toISOString(); const FL = ['status', 'lastname', 'firstname', 'communityId', 'businesspartnerId', 'processInstanceId'];
      if (a.path === '/createBadge') {
        const r = { createdAt: now, createdBy: 'anonymous', modifiedAt: now, modifiedBy: 'anonymous', ID: SB.uuid(), badgeId: SB.badgeNo() };
        FL.forEach(k => { r[k] = body[k] !== undefined ? String(body[k]) : ''; }); if (!r.status) r.status = 'NEW';
        st.push(r); save(); return ok(201, Object.assign({ '@odata.context': '$metadata#BadgeService.return_BadgeService_Badges' }, r));
      }
      if (a.method === 'GET' && !id) {
        let rows; try { rows = st.filter(odataFilter(vals.$filter)); } catch (e) { return { code: 400, text: 'Bad Request', req, body: JSON.stringify({ error: { code: '400', message: e.message } }, null, 2), warn: '' }; }
        const n = rows.length; if (vals.$orderby) { const [k, dir] = String(vals.$orderby).trim().split(/\s+/); rows = rows.slice().sort((p, q) => (p[k] > q[k] ? 1 : p[k] < q[k] ? -1 : 0) * (/desc/i.test(dir || '') ? -1 : 1)); }
        const skip = +vals.$skip || 0; rows = rows.slice(skip, vals.$top ? skip + +vals.$top : undefined);
        if (vals.$select) { const ks = String(vals.$select).split(',').map(x => x.trim()); rows = rows.map(r => Object.fromEntries(Object.entries(r).filter(([k]) => ks.includes(k) || k === 'ID'))); }
        return ok(200, Object.assign({ '@odata.context': '$metadata#Badges' }, vals.$count === 'true' ? { '@odata.count': n } : {}, { value: rows }));
      }
      const r = st.find(y => y.ID === id); if (!r) return nf();
      if (a.method === 'DELETE') { st.splice(st.indexOf(r), 1); save(); return { code: 204, text: 'No Content', req, body: '' }; }
      if (a.method === 'PATCH' || a.method === 'PUT') { FL.concat('badgeId').forEach(k => { if (body[k] !== undefined) r[k] = k === 'badgeId' ? +body[k] : String(body[k]); }); r.modifiedAt = now; save(); }
      return ok(200, Object.assign({ '@odata.context': '$metadata#Badges/$entity' }, r));
    }
    if (!set) { if (a.method === 'DELETE') return { code: 204, text: 'No Content', req, body: '' }; const j = { status: 'ok', received: body, path }; return { code: a.method === 'POST' ? 201 : 200, text: a.method === 'POST' ? 'Created' : 'OK', req, body: JSON.stringify(j, null, 2), json: j }; }
    const rec = o => Object.fromEntries(set.fields.map(f => [f.key, o[f.key] !== undefined && o[f.key] !== '' ? (['number', 'integer'].includes(f.type) ? +o[f.key] : o[f.key]) : sample[f.key] !== undefined ? sample[f.key] : '']));
    const keyV = vals[set.key] || vals[a.input.params.find(p => p.in === 'path') ? a.input.params.find(p => p.in === 'path').key : ''];
    if (keyV && /^(GET|PATCH|DELETE)$/.test(a.method) && /^(0|404|missing)$/i.test(keyV)) return { code: 404, text: 'Not Found', req, body: JSON.stringify({ error: { code: '404', message: { lang: 'en', value: `Resource not found for segment '${a.set}'` } } }, null, 2) };
    if (a.method === 'DELETE') return { code: 204, text: 'No Content', req, body: '' };
    let data; const v4 = sp.v4 || sp.cap;
    if (a.method === 'GET' && /\/to_|\/Orders$|\/to_Item$/.test(a.path)) { const n = Math.min(+vals.$top || 2, 5); data = Array.from({ length: n }, (_, i) => ({ BusinessPartner: keyV, info: `${a.path.split('/').pop()} ${i + 1}` })); data = v4 ? { value: data } : { d: { results: data } }; }
    else if (a.method === 'GET' && !keyV) { const n = Math.min(+vals.$top || 3, 10); const rows = Array.from({ length: n }, (_, i) => { const r = rec({}); const k = set.key; r[k] = typeof r[k] === 'number' ? r[k] + i + (+vals.$skip || 0) : String(r[k]).replace(/\d+$/, m => String(+m + i + (+vals.$skip || 0))); return r; }); data = v4 ? { ...(vals.$count === 'true' ? { '@odata.count': 91 } : {}), value: rows } : { d: { results: rows } }; }
    else { const r = rec(Object.assign({}, body, keyV ? { [set.key]: keyV } : {})); data = v4 ? r : { d: r }; }
    const out = (a.outputs[a.out] || { body: [] }).body; const top = Object.keys(data); const miss2 = out.filter(f => f.req && !top.includes(f.key));
    const code = a.method === 'POST' ? 201 : 200;
    return { code, text: code === 201 ? 'Created' : 'OK', req, body: JSON.stringify(data, null, 2), json: data, warn: miss2.length ? `Failed to validate received response against output schema defined in action metadata: # required key [${miss2[0].key}] not found` : '' };
  }
  // an action of a service on Cloud Foundry sends a real request, with the token that its destination gives the signed-in person. A promise of the test result
  function callService(x, a, T, path, headers, url) {
    const dst = T.sim || U.conn === 'Destination' ? sa().dests.find(d => d.name === (T.sim ? T.destName || x.dest : T.dest)) : { name: 'Manual', url: T.url, auth: 'NoAuthentication', props: [], f: {} };
    const typed = (f, v) => (['number', 'integer'].includes(f.type) && v !== '' && !isNaN(+v) ? +v : f.type === 'boolean' ? /^true$/i.test(v) : v); const sends = ['POST', 'PUT', 'PATCH'].includes(a.method); const body = {};
    a.input.body.forEach(f => { const v = f.static ? f.value : T.body[f.key]; if (v !== undefined && v !== '') body[f.key] = typed(f, v); });
    const base = String((dst || {}).url || '').replace(/\/$/, ''); const req = `${a.method} ${base ? base + path : url}\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\n')}${sends ? '\n\n' + JSON.stringify(body, null, 2) : ''}`;
    const answer = (code, json, text) => ({ code, text: REASON[code] || '', req, body: json ? JSON.stringify(json, null, 2) : text || '', json: json || undefined, warn: '', auth: (dst || {}).auth || '' });
    if (!dst) return Promise.resolve(answer(500, { error: { code: '500', message: `The destination ${T.destName || T.dest || x.dest} does not exist in the subaccount ${sa().name}.` } }));
    return Promise.resolve(DST.send(sa(), dst, ME(), a.method, path, sends ? body : undefined, headers)).then(r => {
      if (!r.status) return answer(500, { error: { code: '500', message: r.error } }); const json = r.body && typeof r.body === 'object' ? r.body : null; const out = (a.outputs[a.out] || { body: [] }).body; const miss = json && r.status < 300 && out.find(f => f.req && !(f.key in json));
      return Object.assign(answer(r.status, json, String(r.body || '')), miss ? { warn: `The answer does not fit the output of the action: the mandatory field ${miss.key} is missing.` } : {}); });
  }
  function saveVariant(a, T) { readTest(T); form({ title: 'Save Test Variant', size: 'sm', fields: [{ name: 'n', label: 'Test variant name', req: true, validate: s => a.variants.some(v => v.name === s) ? 'This name exists' : '' }], submit: 'Save', onSubmit: v => { a.variants.push({ name: v.n, vals: Object.assign({}, T.vals), body: Object.assign({}, T.body), def: !a.variants.length, fav: false }); T.variant = v.n; commit('Test variant saved'); } }); }
  function manageVariants(a) {
    const { d, close } = dialogShell('Manage Test Variants', 'wide');
    const draw = () => { d.innerHTML = table([{ h: 'Name', f: v => esc(v.name) }, { h: 'Default', f: v => `<ui5-radio-button name="vdef" data-n="${esc(v.name)}" ${v.def ? 'checked' : ''}></ui5-radio-button>` }, { h: 'Favorite', f: v => `<ui5-checkbox class="vfav" data-n="${esc(v.name)}" ${v.fav ? 'checked' : ''}></ui5-checkbox>` }, { h: '', w: '3rem', f: v => `<ui5-button design="Transparent" icon="delete" class="vdel" data-n="${esc(v.name)}"></ui5-button>` }], a.variants) + '<div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="vOk">Close</ui5-button></div>';
      $$('ui5-radio-button[name="vdef"]', d).forEach(r => r.addEventListener('change', () => { a.variants.forEach(v => { v.def = v.name === r.dataset.n; }); save(); }));
      $$('.vfav', d).forEach(c => c.addEventListener('change', () => { a.variants.find(v => v.name === c.dataset.n).fav = c.checked; save(); }));
      $$('.vdel', d).forEach(b => b.addEventListener('click', () => { a.variants = a.variants.filter(v => v.name !== b.dataset.n); save(); draw(); }));
      $('#vOk', d).addEventListener('click', () => { close(); render(); }); };
    draw();
  }

  /* ---------- release, publish, settings ---------- */
  const nextV = x => !x.versions.length ? '1.0.0' : x.versions.at(-1).v.replace(/\d+$/, n => +n + 1);
  function releaseDlg(x, ev) {
    if (!x.acts && !x.evs) return; if ((x.acts || x.evs).length === 0) { infoDlg('Release Project', '<p>Add at least one ' + (x.acts ? 'action' : 'event') + ' before you release the project.</p>'); return; }
    form({ title: 'Release Project', size: 'sm', values: { v: nextV(x), notes: '' }, fields: [{ name: 'v', label: 'Release Version', req: true, readonlyIf: () => !x.versions.length, validate: s => /^\d+\.\d+\.\d+$/.test(s) ? (x.versions.some(y => y.v === s) ? 'This version exists' : x.versions.length && cmp(s, x.versions.at(-1).v) <= 0 ? 'Enter a version higher than ' + x.versions.at(-1).v : '') : 'Use the format 1.0.0' }, { name: 'notes', label: 'Release Notes', type: 'textarea', placeholder: 'A brief summary of the main changes in this version' }],
      submit: 'Release', onSubmit: v => { x.versions.push({ v: v.v, notes: v.notes, at: Date.now(), snap: JSON.stringify(x.acts || x.evs) }); x.status = 'Released'; x.updated = Date.now(); commit(`Version ${v.v} released`); } });
  }
  const cmp = (a, b) => { const p = a.split('.').map(Number), q = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] - q[i]; return 0; };
  // Versions › Save As New Project: an editable copy of the latest released version
  function saveAsNew(x) {
    const v = x.versions.at(-1);
    form({ title: 'Save As New Project', size: 'sm', intro: `Creates an editable action project from version <b>${esc(v.v)}</b> of ${esc(x.name)}.`, values: { name: x.name + '_copy', desc: x.desc || '' },
      fields: [{ name: 'name', label: 'Project Name', req: true, validate: n => !/^[A-Za-z][\w-]*$/.test(n) ? 'Start with a letter; use letters, digits, - and _' : B().actions.some(y => y.name === n) ? 'A project with this name exists' : '' }, { name: 'desc', label: 'Description', type: 'textarea' }],
      submit: 'Save As New', onSubmit: n => { const c = JSON.parse(JSON.stringify(x)); Object.assign(c, { id: uid('ap'), name: n.name, desc: n.desc, status: 'Editable', versions: [], pubV: '', created: Date.now(), updated: Date.now(), by: ME(), source: `${x.name} ${v.v}`, members: [{ email: ME(), auth: 'Administrator' }] }); c.acts.forEach(a => { a.id = uid('ac'); }); B().actions.unshift(c); commit(`Project ${c.name} created`); } });
  }
  function publishDlg(x) {
    form({ title: 'Publish to Library', size: 'sm', intro: `Publish version <b>${esc(x.versions.at(-1).v)}</b> so that other users can add it to processes and Joule skills. You need the Developer or Administrator authorization.`, values: { lob: x.lob || '', prod: x.product || '' },
      fields: [{ name: 'lob', label: 'Line of Business', type: 'select', req: true, options: ['Asset Management', 'Commerce', 'Cross Line of Business', 'Finance', 'Human Resources', 'Manufacturing', 'R&D / Engineering', 'Sales', 'Service', 'Sourcing and Procurement', 'Supply Chain'] }, { name: 'prod', label: 'Product', type: 'select', req: true, options: ['SAP S/4HANA', 'SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Ariba', 'SAP Concur', 'SAP Business Technology Platform', 'Non-SAP'] }],
      submit: 'Publish', onSubmit: v => { x.lob = v.lob; x.product = v.prod; x.status = 'Published'; x.pubV = x.versions.at(-1).v; x.updated = Date.now(); commit('The project has been published'); } });
  }
  function settingsDlg(x) {
    const s = x.settings;
    form({ title: 'Project Settings', values: { csrf: s.csrf, ep: s.csrfEp, rp: s.resPath }, fields: [{ name: 'h1', type: 'html', html: '<h4 style="margin:.25rem 0">CSRF</h4>' }, { name: 'csrf', label: 'Enable CSRF token', type: 'switch' }, { name: 'ep', label: 'Token Fetch End-Point', show: v => v.csrf, placeholder: '/admin.apps.restrict', validate: e => !e || /^\//.test(e) ? '' : 'Start with /', hint: 'A token endpoint on an action wins over this one. Without both, the API path of the action is used.' },
      { name: 'h2', type: 'html', html: '<h4 style="margin:.75rem 0 .25rem">Resource Path</h4>' }, { name: 'rp', label: 'Resource Path or URL Prefix', placeholder: '/sap/opu/odata/sap/API_BUSINESS_PARTNER', hint: 'The URL is {Destination URL} + {Resource Path} + {API Endpoint}, so several projects can share one destination.' }],
      submit: 'Save', onSubmit: v => { Object.assign(s, { csrf: v.csrf, csrfEp: v.ep || '', resPath: v.rp || '' }); commit('Settings saved'); } });
  }

  /* ---------- Events ---------- */
  const EV = (type, desc, attrs) => ({ type, desc, attrs: attrs.map(([k, t, d]) => ({ key: k, type: t, desc: d })) });
  const EVCAT = {
    'Sales Order Events': [EV('sap.s4.beh.salesorder.v1.SalesOrder.Created.v1', 'Sales order created', [['SalesOrder', 'string', 'Sales order number'], ['SalesOrderType', 'string', 'Sales document type'], ['SalesOrganization', 'string', 'Sales organization'], ['SoldToParty', 'string', 'Customer']]), EV('sap.s4.beh.salesorder.v1.SalesOrder.Changed.v1', 'Sales order changed', [['SalesOrder', 'string', 'Sales order number']]), EV('sap.s4.beh.salesorder.v1.SalesOrder.Deleted.v1', 'Sales order deleted', [['SalesOrder', 'string', 'Sales order number']])],
    'Business Partner Events': [EV('sap.s4.beh.businesspartner.v1.BusinessPartner.Created.v1', 'Business partner created', [['BusinessPartner', 'string', 'Business partner number']]), EV('sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1', 'Business partner changed', [['BusinessPartner', 'string', 'Business partner number']])],
    'Purchase Requisition Events': [EV('sap.s4.beh.purchaserequisition.v1.PurchaseRequisition.Created.v1', 'Purchase requisition created', [['PurchaseRequisition', 'string', 'Purchase requisition number']]), EV('sap.s4.beh.purchaserequisition.v1.PurchaseRequisition.Released.v1', 'Purchase requisition released', [['PurchaseRequisition', 'string', 'Purchase requisition number']])],
  };
  function eventSourceDlg() {
    const v = { src: null, pick: null, file: null, err: '', step: 0, name: '', desc: '' };
    const { d, close } = dialogShell('', 'xl'); d.classList.add('sb-cp', 'ac-src'); d.removeAttribute('header-text');
    const SRC = [['SAP Business Accelerator Hub', 'Standard events published on SAP Business Accelerator Hub.', 'HUB'], ['Upload Event Specification', 'AsyncAPI 2.0.0 JSON with CloudEvents 1.0 payloads.', 'UP'], ['Unified Customer Landscape', 'Events of SAP systems registered with SAP BTP.', 'UCL']];
    const draw = () => {
      let title = 'Choose an Event Source', body = '', next = false;
      if (v.step === 0) body = `<div class="ac-cards">${SRC.map(([t, s, k]) => `<div class="ac-card" data-k="${k}"><b>${t}</b><span>${s}</span></div>`).join('')}</div>`;
      else if (v.step === 1) {
        if (v.src === 'HUB' || v.src === 'UCL') { title = v.src === 'HUB' ? 'SAP Business Accelerator Hub' : 'Unified Customer Landscape'; body = (v.src === 'UCL' ? '<p>System <b>ACME S/4HANA Cloud (S4H-100)</b>. Select the API bundles:</p>' : '') + `<div class="ac-cards">${Object.keys(EVCAT).map(k => `<div class="ac-card sm ${v.pick === k ? 'on' : ''}" data-p="${k}"><b>${k}</b><span>${EVCAT[k].length} events · SAP S/4HANA Cloud</span></div>`).join('')}</div>`; next = !!v.pick; }
        if (v.src === 'UP') { title = 'Upload Event Specification'; body = `<div class="ac-drop"><ui5-icon name="upload-to-cloud"></ui5-icon><p>Drop an AsyncAPI JSON file here, or</p><ui5-file-uploader id="evF" accept=".json" hide-input><ui5-button>Browse Files</ui5-button></ui5-file-uploader>${v.file ? `<p><b>${esc(v.file.name)}</b> · ${v.file.evs.length} events</p>` : ''}${v.err ? `<p class="sb-err">${esc(v.err)}</p>` : ''}<p class="small muted">Tip: describe the payload with CloudEvents, then convert it with the CloudEvents to AsyncAPI converter.</p></div>`; next = !!v.file; }
      } else { title = 'Create an Event project'; body = `<div class="ac-name"><ui5-label required show-colon>Project Name</ui5-label><ui5-input id="evName" value="${esc(v.name)}" ${v.err ? 'value-state="Negative"' : ''}>${v.err ? `<div slot="valueStateMessage">${esc(v.err)}</div>` : ''}</ui5-input><ui5-label show-colon>Description</ui5-label><ui5-textarea id="evDesc" rows="3" value="${esc(v.desc)}"></ui5-textarea></div>`; }
      d.innerHTML = `<div class="sb-cphead ac-hd"><h2>${esc(title)}</h2></div><div class="sb-cpbody">${body}</div><div slot="footer" class="dlg-foot sb-cpfoot">${v.step ? '<ui5-button design="Transparent" id="evBack">Back</ui5-button>' : ''}${v.step === 1 ? `<ui5-button design="Emphasized" id="evNext" ${next ? '' : 'disabled'}>Add</ui5-button>` : v.step === 2 ? '<ui5-button design="Emphasized" id="evCreate">Create</ui5-button>' : ''}<ui5-button design="Transparent" id="evCancel">Cancel</ui5-button></div>`;
      $$('.ac-card[data-k]', d).forEach(c => c.addEventListener('click', () => { v.src = c.dataset.k; v.step = 1; draw(); }));
      $$('.ac-card[data-p]', d).forEach(c => c.addEventListener('click', () => { v.pick = c.dataset.p; draw(); }));
      const f = $('#evF', d); if (f) f.addEventListener('change', e => { const file = (e.detail && e.detail.files && e.detail.files[0]) || (f.files && f.files[0]); if (!file) return; const r = new FileReader(); r.onload = () => { try { const j = JSON.parse(r.result); if (!j.asyncapi || !j.channels) throw new Error('Not an AsyncAPI file: "asyncapi" and "channels" are needed.');
        const evs = Object.entries(j.channels).map(([ch, c]) => { const m = (c.subscribe || c.publish || {}).message || {}; const props = ((m.payload || {}).properties || {}); const data = (props.data && props.data.properties) || props; return EV(ch, m.summary || m.name || ch, Object.entries(data).map(([k, p]) => [k, p.type || 'string', p.description || ''])); });
        v.file = { name: file.name, evs }; v.err = evs.length ? '' : 'No channels found'; } catch (err) { v.file = null; v.err = err.message; } draw(); }; r.readAsText(file); });
      const bk = $('#evBack', d); if (bk) bk.addEventListener('click', () => { v.step--; v.err = ''; draw(); });
      const nx = $('#evNext', d); if (nx) nx.addEventListener('click', () => { v.step = 2; v.name = v.name || (v.pick || (v.file && v.file.name.replace(/\.\w+$/, '')) || 'Events').replace(/\W+/g, ''); draw(); });
      $('#evCancel', d).addEventListener('click', close);
      const cr = $('#evCreate', d); if (cr) cr.addEventListener('click', () => { v.name = $('#evName', d).value.trim(); v.desc = $('#evDesc', d).value; v.err = SB.nameErr(v.name) || (B().events.some(x => x.name === v.name) ? 'A project with this name already exists' : ''); if (v.err) { draw(); return; }
        const x = { id: uid('ev'), name: v.name, desc: v.desc, source: SRC.find(s => s[2] === v.src)[0], status: 'Editable', created: Date.now(), by: ME(), updated: Date.now(), versions: [], members: [{ email: ME(), auth: 'Administrator' }], evs: (v.file ? v.file.evs : EVCAT[v.pick]).map(e => JSON.parse(JSON.stringify(e))) };
        B().events.unshift(x); close(); commit('Event project created'); go(H('events/' + x.id)); });
    };
    draw();
  }
  function eventEditor(id) {
    const x = B().events.find(e => e.id === id); if (!x) return { full: true, cls: 'ct-page', html: illus('NoData', 'Project not found', '', '') };
    const e = x.evs.find(y => y.type === U.ev[x.id]) || x.evs[0];
    return { full: true, cls: 'ac-ed', html: `<div class="ac-bar"><b>${esc(x.name)}</b><span class="ct-chip">${esc(x.status)}${x.versions.length ? ' · ' + esc(x.versions.at(-1).v) : ''}</span><span class="grow"></span><ui5-button design="${x.status === 'Editable' ? 'Emphasized' : 'Default'}" id="evRelease" data-cb="${cb(() => releaseDlg(x))}">Release</ui5-button>${x.versions.length ? `<ui5-button id="evPublish" ${x.status === 'Published' && x.pubV === x.versions.at(-1).v ? 'disabled' : ''} data-cb="${cb(() => publishDlg(x))}">Publish</ui5-button>` : ''}</div>
      <div class="ac-split"><div class="ac-left"><div class="ct-lh"><h3>Events (${x.evs.length})</h3><span class="grow"></span><ui5-button design="Transparent" icon="delete" tooltip="Remove event" ${x.evs.length > 1 ? '' : 'disabled'} data-cb="${cb(() => { x.evs = x.evs.filter(y => y !== e); commit('Event removed'); })}"></ui5-button></div>${x.evs.map(y => `<div class="ac-li ${y === e ? 'on' : ''}" data-cb="${cb(() => { U.ev[x.id] = y.type; render(); })}"><span class="ac-m e">EVENT</span><span>${esc(y.desc)}</span></div>`).join('')}</div>
      <div class="ac-right"><h3>${esc(e.desc)}</h3><div class="ac-ep"><span class="ac-m e">TYPE</span><ui5-input value="${esc(e.type)}" readonly></ui5-input></div><p class="small muted">Source ${esc(x.source)} · CloudEvents 1.0 envelope (id, source, type, specversion, time) with this payload in <span class="mono">data</span>.</p>
        <h4>Payload</h4>${table([{ h: 'Key', f: a => `<b>${esc(a.key)}</b>` }, { h: 'Type', f: a => esc(a.type) }, { h: 'Description', f: a => esc(a.desc) }], e.attrs)}
        <h4>Sample event</h4><pre class="mono ac-code">${esc(JSON.stringify({ specversion: '1.0', id: 'a823e884-5edc-4194-a81a-f3a3632417ee', source: '/default/sap.s4.beh/S4HCLNT100', type: e.type, datacontenttype: 'application/json', time: new Date().toISOString(), data: Object.fromEntries(e.attrs.map(a => [a.key, sample[a.key] || '0001'])) }, null, 2))}</pre></div></div>` };
  }

  /* ---------- Automation SDK ---------- */
  const CORE = { name: 'Core SDK', version: '1.42.12', builtin: true, at: day(10), activities: ['Log Message', 'Wait', 'Call Web Service', 'Call Web Service with Destination', 'API Access Token', 'Activate Screen', 'Execute Command', 'Start Web Page', 'Get Local Agent Variable', 'Get Local Agent Credential'] };
  function sdkPage() {
    const l = [CORE, ...(B().sdks || [])];
    const store = id => (SB.STORE || []).find(p => p.id === id);
    return { full: true, cls: 'ct-page', html: learn('<b>SDK packages</b> bring the activities, classes, modules and data types you drag into automations (for example Excel, Outlook, Word, PDF, SAP GUI, SAPUI5). Core SDK is always there; add others from the Store and use them as dependencies of automation projects. Their content is only available in English.', 'docs') +
      `<div class="ct-card"><div class="ct-lh"><h2>Automation SDK (${l.length})</h2><span class="grow"></span><ui5-button design="Emphasized" icon="retail-store" data-cb="${cb(() => { SB.ui.store.f = { catalog: ['Automation SDK'] }; go('#/build/store'); })}">Add SDK from Store</ui5-button></div>` +
      table([{ h: 'Name', f: s => `<b>${esc(s.name)}</b>` }, { h: 'Version', f: s => { const p = s.storeId && store(s.storeId); return esc(s.version) + (p && p.version !== s.version ? ` <ui5-link data-cb="${cb(() => { s.version = p.version; commit(`${s.name} updated to ${p.version}`); })}">Update to ${esc(p.version)}</ui5-link>` : ''); } }, { h: 'Activities', f: s => s.activities.length }, { h: 'Added', f: s => s.builtin ? 'Built in' : fmt(s.at) },
        { h: 'Actions', w: '12rem', f: s => `<ui5-button design="Transparent" data-cb="${cb(() => infoDlg(s.name + ' ' + s.version, `<p>Activities you can use in the automation editor:</p><ul>${s.activities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`))}">Activities</ui5-button>${s.builtin ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Remove" data-cb="${cb(() => confirmDlg('Remove SDK', `Remove ${esc(s.name)} from the tenant? Automations that use it keep their dependency version.`, () => { B().sdks = B().sdks.filter(y => y !== s); commit('SDK removed'); }, 'Remove', true))}"></ui5-button>`}` }], l) + '</div>' };
  }

  SB.ACT_SPECS = SPECS;
  /* used by Joule skills to call an action at runtime, through the action's own test logic. An action of a service on Cloud Foundry gives a promise */
  SB.actSim = (x, a, vals, destName) => { const c = U.conn; U.conn = 'Manual'; loadSpecs(); try { return runTest(x, a, { sim: true, destName, vals: Object.assign({}, vals), body: Object.fromEntries(Object.entries(vals || {}).filter(([k]) => !a.input.params.some(p => p.key === k))), url: 'https://' + String(x.dest || 'service').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.example.com' }); } finally { U.conn = c; } };
  /* prepared practice content: an action project of a live service, as the wizard and the editor make it, already released and published.
     acts: [{ method, path, name, desc }], xml: the $metadata of the service */
  SB.actFrom = ({ name, desc, dest, xml, acts, lob, product }) => {
    SB.actEnsure(); const sp = specOfEdmx(xml, dest); sp.live = true; const spec = keepSpec('cf_' + uid('s'), sp), avail = opsOf(spec), at = Date.now();
    const list = acts.map(a => Object.assign(mkAction(avail.find(o => o.method === a.method && o.path === a.path), spec), { name: a.name, desc: a.desc }));
    const x = { id: uid('ap'), name, desc, source: 'SAP Cloud Application Programming Model', dest, spec, avail, status: 'Published', created: at, by: ME(), updated: at, versions: [{ v: '1.0.0', notes: '', at, snap: JSON.stringify(list) }], pubV: '1.0.0', lob, product, members: [{ email: ME(), auth: 'Administrator' }], settings: { csrf: false, csrfEp: '', resPath: '' }, tags: [], acts: list };
    B().actions.unshift(x); return x;
  };
  SB.actMk = mkAction; SB.ACT_HUB = HUB; SB.ACT_UCL = UCL; SB.actOps = opsOf; SB.actEnsure = () => { SB.ensure(); ensure(); };
  SB.pages.actions = ctx => { SB.ensure(); ensure(); const id = ctx.parts[1]; return id ? editor(id) : listPage('actions'); };
  SB.pages.action = ctx => { go(H('actions/' + (ctx.parts[1] || ''))); return { full: true, html: '' }; };
  SB.pages.events = ctx => { SB.ensure(); ensure(); const id = ctx.parts[1]; return id ? eventEditor(id) : listPage('events'); };
  SB.pages.sdk = () => { SB.ensure(); return sdkPage(); };
})();
