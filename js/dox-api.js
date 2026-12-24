/* SAP Document AI REST API (…/document-information-extraction/v1), practice version. Every caller reaches it through AIC.request:
   the Swagger UI, curl and Python in a dev space, the API Client, apps. It works on the same clients, documents, schemas and
   templates as the basic UI (S.dai), so a document uploaded here appears on the screens and the other way round.
   This file: access tokens, the router, capabilities, clients, configuration, documents and enrichment data. The operations for
   schemas and templates are in dox-schemas.js, the Swagger UI is in dox-swagger.js.
   Paths, parameters, formats and status codes follow the API reference of SAP Help; GUESSES.md lists what it leaves open. */
'use strict';
(function () {
  const TECH = 'document-information-extraction'; const BASE = '/document-information-extraction/v1';
  const DAI = window.DAI;
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const tnow = () => Date.now();
  const clone = o => JSON.parse(JSON.stringify(o));
  const hget = (h, n) => { const k = Object.keys(h || {}).find(x => x.toLowerCase() === n.toLowerCase()); return k ? String(h[k]) : ''; };
  const host = u => { try { return new URL(u).host.toLowerCase(); } catch (e) { return ''; } };
  const yes = v => /^true$/i.test(String(v ?? '')); // Python's requests writes True and False
  // a point in time and a duration as the service writes them: 2026-12-23T05:13:52.214000+00:00 and 0:00:03.014000
  const stamp = t => new Date(t).toISOString().replace(/\.(\d{3})Z$/, '.$1000+00:00');
  const span = ms => `${Math.floor(ms / 3600000)}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}000`;
  // goes on at once with a plain value and later with a promise (a file chosen in the browser is read later)
  const chain = (x, fn) => (x && typeof x.then === 'function' ? x.then(fn) : fn(x));

  /* ---------- service keys and what this site keeps per service instance ---------- */
  const st = () => { S.doxApi = S.doxApi || { tokens: {}, inst: {} }; return S.doxApi; };
  const parse = k => { if (!k || !k.json) return null; if (typeof k.json === 'string') { try { return JSON.parse(k.json); } catch (e) { return null; } } return k.json; };
  const keys = () => (S.subaccounts || []).flatMap(sa => (sa.insts || []).filter(i => i.svc === TECH).flatMap(i => (i.keys || []).map(k => { if (!k.json && window.Cockpit) { k.json = Cockpit.keyJson(TECH, sa); save(); } return { sa, inst: i, key: k, j: parse(k) }; }).concat((i.bindings || []).filter(b => b.cred).map(b => ({ sa, inst: i, key: b, j: b.cred }))))).filter(x => x.j && x.j.uaa); // service keys, and apps with their bindings
  // keys made before Document AI keys had their own format: move the credentials into a uaa section
  function upgradeKeys() { (S.subaccounts || []).forEach(sa => (sa.insts || []).filter(i => i.svc === TECH).forEach(i => (i.keys || []).forEach(k => { const j = parse(k); if (!j || j.uaa || !window.Cockpit) return;
    const n = Cockpit.keyJson(TECH, sa); if (j.clientid) { n.uaa.clientid = j.clientid; n.uaa.xsappname = j.clientid; } if (j.clientsecret) n.uaa.clientsecret = j.clientsecret; k.json = n; }))); }
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(() => { try { upgradeKeys(); } catch (e) { /* not ready */ } });
  const instOf = id => (S.subaccounts || []).flatMap(sa => sa.insts || []).find(i => i.id === id);
  const saOf = id => (S.subaccounts || []).find(sa => (sa.insts || []).some(i => i.id === id));
  // config: settings per client and of the instance; data: enrichment records; dataJobs, acts: their uploads and activations
  const I = id => { const s = st(); const x = s.inst[id] || (s.inst[id] = {}); ['config', 'data', 'dataJobs', 'acts'].forEach(k => { x[k] = x[k] || (k === 'config' ? {} : []); }); return x; };

  /* ---------- access tokens: <uaa.url>/oauth/token ---------- */
  function token(req, u) {
    const ks = keys().filter(k => host(k.j.uaa.url) === u.host.toLowerCase()); if (!ks.length) return null;
    const f = Object.assign({}, Object.fromEntries(u.searchParams)); if (typeof req.body === 'string') new URLSearchParams(req.body).forEach((v, k) => { f[k] = v; });
    let cid = f.client_id; let sec = f.client_secret; const b = /^Basic\s+(.+)$/i.exec(hget(req.headers, 'authorization'));
    if (b) { try { const t = atob(b[1]); const i = t.indexOf(':'); cid = decodeURIComponent(t.slice(0, i)); sec = decodeURIComponent(t.slice(i + 1)); } catch (e) { /* bad header */ } }
    const k = ks.find(x => x.j.uaa.clientid === cid); if (!k) return null; // not a Document AI client: aic-api.js answers (AI Core keys share the host)
    if ((f.grant_type || '') !== 'client_credentials') return { status: 400, body: { error: 'unsupported_grant_type', error_description: 'Unsupported grant type: add ?grant_type=client_credentials' } };
    if (k.j.uaa.clientsecret !== sec) return { status: 401, body: { error: 'unauthorized', error_description: 'Bad credentials' } };
    const iat = Math.floor(tnow() / 1000); const t = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.' + btoa(JSON.stringify({ jti: uid(), sub: cid, client_id: cid, zid: k.sa.tenantId || '', iat, exp: iat + 43199, scope: ['dox-xsuaa-std-production!b9505.scope', 'uaa.resource'] })).replace(/=+$/, '') + '.' + uid() + uid() + uid();
    st().tokens[t] = { inst: k.inst.id, sa: k.sa.id, exp: tnow() + 43199e3 }; Object.keys(st().tokens).forEach(x => { if (st().tokens[x].exp < tnow()) delete st().tokens[x]; }); save();
    emit('dox-token', { via: req.via || 'api', sa: k.sa.name, inst: k.inst.name, key: k.key.name });
    return { status: 200, body: { access_token: t, token_type: 'bearer', expires_in: 43199, scope: 'dox-xsuaa-std-production!b9505.scope uaa.resource', jti: uid() } };
  }
  const apiHost = h => keys().some(k => host(k.j.url) === h || host(k.j.tenantuiurl) === h);

  /* ---------- the router. A handler gets c = {req, q (query), p (path parameters), inst, sa, X, ev (data for Practice)} and returns
     ok(status, body); it throws fail(...) to refuse the request ---------- */
  const ok = (status, body, headers) => ({ status, body, headers }); // files are answered as bytes (Uint8Array)
  const bytes = t => Uint8Array.from(t, z => z.charCodeAt(0));
  const fail = (status, message, code, details) => Object.assign(new Error(message), { answer: { status, body: { error: { code: code || String(status), message, details: details || [] } } } });
  const missing = (...names) => fail(400, `Required parameters are missing: ${names.join(', ')}`, 'E93', names.map(n => ({ code: 'E93', message: `${n} is required` })));
  const OPS = [];
  const op = (m, path, fn) => OPS.push({ m, path, parts: path.split('/').slice(1), fn });
  const holes = o => o.parts.filter(z => z[0] === '{').length;
  function match(m, path) {
    const p = path.split('/').slice(1).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    // fixed parts win over parameters: /schemas/capabilities before /schemas/{schemaId}
    const l = OPS.filter(o => o.parts.length === p.length && o.parts.every((z, i) => (z[0] === '{' ? p[i] !== '' : z === p[i]))).sort((a, b) => holes(a) - holes(b)); const o = l.find(x => x.m === m);
    return { o, known: l.length > 0, p: o ? Object.fromEntries(o.parts.map((z, i) => [z, p[i]]).filter(([z]) => z[0] === '{').map(([z, v]) => [z.slice(1, -1), v])) : {} };
  }
  function run(req, u, inst, sa) {
    const path = u.pathname.slice(BASE.length).replace(/\/+$/, '') || '/'; const hit = match(req.method, path); const q = Object.fromEntries(u.searchParams);
    const c = { req, q, p: hit.p, inst, sa, X: I(inst.id), ev: {} };
    const done = r => { if (req.method !== 'GET' && r.status < 300) save(); const e = r.status < 300 ? '' : (r.body.error || r.body).message; emit('dox-api', Object.assign({ op: `${req.method} ${hit.o ? hit.o.path : path}`, status: r.status, via: req.via || 'api', inst: inst.name, q, body: c.ev }, e ? { msg: e, code: (r.body.error || {}).code } : {})); return r; };
    const bad = e => { if (!e.answer) { console.error(e); return done({ status: 500, body: { message: 'Internal server error' } }); } return done(e.answer); };
    if (!hit.o) return bad(hit.known ? fail(405, `The method ${req.method} is not allowed for ${path}`) : fail(404, `${path} is not a path of this API`));
    try { const r = hit.o.fn(c); return r && typeof r.then === 'function' ? r.then(done, bad) : done(r); } catch (e) { return bad(e); }
  }
  // the JSON body of a request; an empty body is an empty object
  function json(c) {
    const b = c.req.body; if (b == null || b === '') return {}; if (typeof b === 'object') { if (b.__multipart || b instanceof FormData) throw fail(400, 'Send the payload as JSON (Content-Type: application/json), not as a form'); return b; }
    let x; try { x = JSON.parse(b); } catch (e) { throw fail(400, `The payload is not valid JSON: ${e.message}`); } if (x === null || typeof x !== 'object') throw fail(400, 'The payload must be a JSON object'); return x;
  }
  const listIn = (c, name = 'value') => { const b = json(c); const l = Array.isArray(b) ? null : b[name]; if (l == null) throw missing(name); if (!Array.isArray(l)) throw fail(400, `"${name}" must be a list`); return l; };
  // a multipart form: from a page (FormData) or from curl, Python and the API Client ({ __multipart: [{ name, value } | { name, file: { name, type, b64 } }] })
  function formOf(c) {
    const b = c.req.body; const form = b && Array.isArray(b.__multipart) ? b.__multipart : null; const ct = hget(c.req.headers, 'content-type');
    if (form && ct && !/^multipart\/form-data/i.test(ct)) throw fail(400, `Send a form (Content-Type: multipart/form-data) and not ${ct.split(';')[0]}`);
    const many = form && ct && !/;\s*boundary=/i.test(ct) ? [] : form; // a Content-Type that was set by hand without the boundary: the server finds no parts
    const raw = n => (many ? (x => (x ? x.file || String(x.value ?? '') : null))(many.find(z => z.name === n)) : b instanceof FormData ? b.get(n) : null);
    return {
      text: n => { const x = raw(n); return typeof x === 'string' ? x : ''; },
      file: n => {
        const x = raw(n); if (!x || typeof x === 'string') return null; const own = x.b64 != null; const bin = () => atob(x.b64);
        return { name: String(x.name || '').split(/[\\/]/).pop(), type: x.type || '', size: own ? Math.floor(x.b64.length * 3 / 4) - (/=*$/.exec(x.b64)[0].length) : x.size, latin: () => (own ? bin() : x.text()), utf8: () => (own ? new TextDecoder().decode(Uint8Array.from(bin(), z => z.charCodeAt(0))) : x.text()), blob: () => (own ? new Blob([Uint8Array.from(bin(), z => z.charCodeAt(0))]) : x) };
      },
    };
  }
  const whole = (c, name, dflt, max) => { const v = c.q[name]; if (v == null || v === '' || v === 'None') return dflt; if (!/^\d+$/.test(v) || (max && +v > max)) throw fail(400, `${name} must be a whole number${max ? ` up to ${max}` : ''}`); return +v; };
  const page = (c, l, dflt = 0) => { const off = whole(c, 'offset', 0); const lim = whole(c, 'limit', dflt); return l.slice(off, lim ? off + lim : undefined); }; // limit 0: all
  const orderBy = (text, l, by) => { if (!text || text === 'None') return l; const [k, dir] = String(text).trim().split(/\s+/); if (!by[k] || (dir && !/^(asc|desc)$/i.test(dir))) throw fail(400, `order: use ${Object.keys(by).join(', ')} with asc or desc, for example "${Object.keys(by)[0]} asc"`); const f = by[k]; return l.slice().sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0) * (/^desc$/i.test(dir || '') ? -1 : 1)); };
  const oneOf = (v, l, name) => { if (!l.includes(v)) throw fail(400, `${name} must be one of: ${l.join(', ')}`); return v; };

  /* ---------- capabilities ---------- */
  // what the standard fields mean, in a few words
  const MEANS = { currencyCode: 'Currency of the amounts as ISO code', grossAmount: 'Final amount including taxes', netAmount: 'Amount before taxes', shippingAmount: 'Costs of the delivery', taxAmount: 'Amount of the taxes', taxId: 'Tax number of the company that sent the document', taxIdNumber: 'Tax number of the buyer', taxName: 'Name of the tax that was applied', taxRate: 'Tax rate in percent',
    barcode: 'Content of a barcode or QR code', invoiceReferenceNumber: 'Number of another invoice that this invoice refers to', purchaseOrderNumber: 'Number of the purchase order that the document refers to', documentDate: 'Date of the document', documentNumber: 'Number of the document', discount: 'Reduction for an early payment', dueDate: 'Day by which the payment is expected', paymentTerms: 'Agreed conditions of the payment', deliveryDate: 'Day of the delivery', deliveryNoteNumber: 'Number of the delivery note', shippingTerms: 'Agreed conditions of the delivery', quantity: 'Quantity of the goods or services',
    description: 'Text that names the goods or services', unitPrice: 'Price of one unit', unitOfMeasure: 'Unit in which the quantity is counted', materialNumber: 'Number of the material', customerMaterialNumber: 'Number of the material at the customer', supplierMaterialNumber: 'Number of the material at the supplier', senderMaterialNumber: 'Number of the material at the sender of the document', globalTradeItemNumber: 'Worldwide number of the trade item (GTIN)', itemNumber: 'Number of the item in the document', deductionAmount: 'Amount that the payer subtracted', discountAmount: 'Discount that the payer took' };
  const PARTS = { Name: 'Name', Address: 'Complete address', City: 'City', CountryCode: 'Country code', District: 'District', ExtraAddressPart: 'Further part of the address, for example a floor or a building', HouseNumber: 'House number', PostalCode: 'Postal code', State: 'State or region', Street: 'Street', Contact: 'Contact person', TaxId: 'Tax number', BankAccount: 'Bank account', Email: 'Email address', Fax: 'Fax number', Phone: 'Phone number', Id: 'Number of the business partner' };
  const WHO = { invoice: { sender: 'supplier', receiver: 'buyer' }, purchaseOrder: { sender: 'buyer', receiver: 'supplier', shipTo: 'ship-to party' }, paymentAdvice: { sender: 'business partner' }, businessCard: {} };
  const means = (n, type) => { if (MEANS[n]) return MEANS[n]; const m = /^(sender|receiver|shipTo)(\w+)$/.exec(n); return m && PARTS[m[2]] ? `${PARTS[m[2]]} of the ${WHO[type][m[1]] || m[1]}` : DAI.cardSay ? DAI.cardSay(n) : ''; };
  // standard fields that the service no longer extracts for purchase orders
  const DEPRECATED = { h: ['quantity'], l: ['materialNumber', 'senderMaterialNumber'] };
  const STD = ['invoice', 'paymentAdvice', 'purchaseOrder', 'businessCard'];
  function catalog(k, old) {
    const out = []; STD.forEach(type => ((DAI.EXT[type] || DAI.CARD || {})[k] || []).forEach(([name, label, t, category]) => { if ((type === 'purchaseOrder' && DEPRECATED[k].includes(name)) !== old) return; let f = out.find(x => x.name === name); if (!f) out.push(f = { name, type: t, category, supportedDocumentTypes: [], textResources: {} }); f.supportedDocumentTypes.push(type); f.textResources[type] = { label, description: means(name, type) }; })); return out;
  }
  const TEXTS = 'doc docm docx dot dotm dotx eml emlx jpeg jpg msg odt oft olm pages pdf png rtf tif tiff txt'.split(' '); const SHEETS = 'csv numbers ods tsv xlam xls xlsb xlsm xlsx xlt xltm xltx xml'.split(' ');
  const premium = plan => ['premium_edition', 'embedded_edition', 'free'].includes(plan);
  const fileTypes = (type, plan) => (!premium(plan) ? ['jpeg', 'jpg', 'pdf', 'png', 'tif', 'tiff'] : TEXTS).concat(type === 'paymentAdvice' ? ['xls', 'xlsx'] : premium(plan) ? SHEETS : []).sort();
  op('GET', '/capabilities', c => ok(200, { extraction: { headerFields: catalog('h', false), lineItemFields: catalog('l', false) }, enrichment: { employee: { dataTypes: ['employee'] }, sender: { dataTypes: ['businessEntity'] }, receiver: { dataTypes: ['businessEntity'] }, product: { dataTypes: ['product'] } }, documentTypes: STD.concat('custom'),
    isExternalModelConsumptionAllowed: true, isContentTranslationEnabled: false, fileTypes: Object.fromEntries(STD.concat('custom').map(t => [t, fileTypes(t, c.inst.plan).map(x => '.' + x)])), deprecatedFields: { headerFields: catalog('h', true), lineItemFields: catalog('l', true) } }));

  /* ---------- clients ---------- */
  const ID_RE = /^[\w.,&$#~-]+$/; const ID_SAY = 'Use only letters, digits and the characters _ - . , & $ # ~';
  const trial = c => /^(free|trial)/.test(c.inst.plan);
  const clients = c => DAI.clientsOf(c.inst.id);
  const clientIn = (c, id, name = 'clientId') => { if (id == null || id === '') throw missing(name); if (!clients(c).some(x => x.id === id)) { c.ev.noClient = id; throw fail(422, `There is no client ${id} in this service instance.`); } return id; };
  const show = (c, id) => { if (S.dai.inst === c.inst.id) S.dai.client = id; };
  op('GET', '/clients', c => { if (!c.q.limit) throw missing('limit'); const l = clients(c).filter(x => x.id.startsWith(c.q.clientIdStartsWith || '')); return ok(200, { id: c.sa.tenantId || '', payload: page(c, l).map(x => ({ clientId: x.id, clientName: x.name })) }); });
  op('POST', '/clients', c => {
    const v = listIn(c); if (!v.length) throw missing('clientId'); if (v.length > 5000) throw fail(413, 'One request can create up to 5000 clients.'); const l = clients(c);
    v.forEach(x => { if (!x || !x.clientId) throw missing('clientId'); if (!ID_RE.test(x.clientId)) throw fail(400, `The clientId "${x.clientId}" is not valid. ${ID_SAY}.`); });
    const fresh = v.filter((x, i) => !l.some(z => z.id === x.clientId) && v.findIndex(z => z.clientId === x.clientId) === i);
    if (trial(c) && l.length + fresh.length > 1) throw fail(400, 'The free plan allows one client. Delete the existing client first.');
    v.forEach(x => { const old = l.find(z => z.id === x.clientId); const name = String(x.clientName || x.clientId); if (old) old.name = name; else l.push({ id: x.clientId, name }); });
    if (S.dai.inst === c.inst.id && !l.some(x => x.id === S.dai.client)) S.dai.client = l[0].id;
    c.ev = { clients: v.map(x => x.clientId), fresh: fresh.length }; return ok(201, { inserted: fresh.length, modified: v.length - fresh.length });
  });
  op('DELETE', '/clients', c => {
    const b = json(c); const all = b.value == null && !Array.isArray(b); const ids = all ? clients(c).map(x => x.id) : listIn(c).map(x => (x && x.clientId) || x); const l = clients(c); const gone = [...new Set(ids)].filter(id => l.some(x => x.id === id));
    // everything that belongs to the client goes with it
    gone.forEach(id => { l.splice(l.findIndex(x => x.id === id), 1); delete S.dai.data[c.inst.id + '|' + id]; delete c.X.config['client:' + id]; c.X.data = c.X.data.filter(d => d.clientId !== id); });
    if (gone.includes(S.dai.client) && l.length) show(c, l[0].id); c.ev = { clients: gone }; return ok(200, { message: `${gone.length} client(s) deleted.` });
  });

  /* ---------- configuration. A setting of the client counts before the one of the instance, which counts before the one of the
     tenant (all service instances of the subaccount) ---------- */
  const BOOL = ['true', 'false']; const ALL = ['client', 'instance', 'tenant'];
  const KEYS = { activateDocumentNotifications: { d: 'false', v: BOOL, s: ALL }, clientSegregation: { d: 'false', v: BOOL, s: ALL.slice(1) }, coordinateFormat: { d: 'default', v: ['default', 'absolute', 'normalized'], s: ALL.slice(1) }, dataFeedbackCollection: { d: 'false', v: BOOL, s: ALL, paid: 1 },
    documentRetentionTimeDays: { d: '7', v: Array.from({ length: 30 }, (x, i) => String(i + 1)), say: 'a number of days from 1 to 30', s: ALL, paid: 1 }, enableInstantLearning: { d: 'false', v: BOOL, s: ALL, prem: 1 }, enrichmentConfidenceThreshold: { d: 'low', v: ['low', 'medium', 'high'], s: ALL },
    manualDataActivation: { d: 'false', v: BOOL, s: ['tenant'] }, performPIICheck: { d: 'true', v: BOOL, s: ['tenant'], paid: 1, needs: 'dataFeedbackCollection' }, removeDotsFromMaterialNumber: { d: 'false', v: BOOL, s: ['tenant'] } };
  function settings(id, scope, client) {
    const X = I(id); if (scope !== 'tenant') { const k = scope === 'client' ? 'client:' + client : 'instance'; return X.config[k] || (X.config[k] = {}); }
    const s = st(); const sa = saOf(id); s.tenant = s.tenant || {}; const k = sa ? sa.id : id; const t = s.tenant[k] || (s.tenant[k] = {});
    if (X.config.tenant) { Object.assign(t, X.config.tenant); delete X.config.tenant; } return t; // kept per instance by earlier versions of this site
  }
  const active = (id, client) => { const out = {}; ['tenant', 'instance'].concat(client ? ['client'] : []).forEach(s => Object.entries(settings(id, s, client)).forEach(([k, v]) => { out[k] = { value: v, scope: s }; })); return out; };
  const conf = (id, client, key) => (active(id, client)[key] || { value: (KEYS[key] || {}).d || '' }).value;
  function scopeIn(c, dflt) {
    const s = oneOf(c.q.scope || dflt, dflt === 'active' ? ['active'].concat(ALL) : ALL, 'scope'); if (c.q.tenantId && c.q.tenantId !== c.sa.tenantId) throw fail(400, 'The tenantId is not the one of your token.');
    if (s === 'client' || (s === 'active' && c.q.clientId)) clientIn(c, c.q.clientId); return s;
  }
  const keyIn = k => { if (!KEYS[k]) throw fail(400, `${k} is not a configuration key. Keys: ${Object.keys(KEYS).join(', ')}`); return KEYS[k]; };
  const shown = (c, s) => (s === 'active' ? active(c.inst.id, c.q.clientId) : Object.fromEntries(Object.entries(settings(c.inst.id, s, c.q.clientId)).map(([k, v]) => [k, { value: v, scope: s }])));
  op('GET', '/configuration', c => { const r = shown(c, scopeIn(c, 'active')); c.ev = { keys: Object.keys(r), results: r, client: c.q.clientId || '' }; return ok(200, { results: r }); });
  op('GET', '/configuration/{key}', c => { keyIn(c.p.key); const r = shown(c, scopeIn(c, 'active')); c.ev = { key: c.p.key }; return ok(200, { results: r[c.p.key] ? { [c.p.key]: r[c.p.key] } : {} }); });
  op('POST', '/configuration', c => {
    const s = scopeIn(c, 'tenant'); const v = json(c).value; if (v == null) throw missing('value'); if (typeof v !== 'object' || Array.isArray(v)) throw fail(400, 'Send the settings as an object: {"value": {"<key>": "<value>"}}');
    const l = Object.entries(v).map(([k, x]) => [k, String(x)]); if (!l.length) throw missing('value');
    l.forEach(([k, x]) => { const K = keyIn(k); if (!K.s.includes(s)) throw fail(400, `${k} cannot be set for the scope ${s}, only for: ${K.s.join(', ')}`); if (!K.v.includes(x)) throw fail(400, `${k}: "${x}" is not allowed. Use ${K.say || K.v.join(', ').replace(/, (\w+)$/, ' or $1')}.`);
      if (K.paid && trial(c)) throw fail(400, `${k} is not available in trial accounts and in the free plan.`); if (K.prem && !premium(c.inst.plan)) throw fail(400, `${k} needs the premium or the embedded edition.`); if (K.needs && x !== K.d && v[K.needs] !== 'true' && conf(c.inst.id, '', K.needs) !== 'true') throw fail(400, `${k} needs ${K.needs} = true.`); });
    const at = settings(c.inst.id, s, c.q.clientId); const mod = l.filter(([k]) => k in at).length; Object.assign(at, Object.fromEntries(l));
    c.ev = { keys: l.map(z => z[0]), value: v, scope: s, client: s === 'client' ? c.q.clientId : '', idle: s !== 'client' && !!c.q.clientId }; return ok(201, { inserted: l.length - mod, modified: mod });
  });
  op('DELETE', '/configuration', c => { const s = scopeIn(c, 'tenant'); const v = json(c).value; if (v != null && !Array.isArray(v)) throw fail(400, 'Send the keys as a list: {"value": ["<key>"]}'); (v || []).forEach(keyIn); const at = settings(c.inst.id, s, c.q.clientId); const l = (v && v.length ? v : Object.keys(at)).filter(k => k in at); l.forEach(k => delete at[k]); c.ev = { keys: l, scope: s, client: c.q.clientId || '' }; return ok(200, { deleted: l.length }); });

  /* ---------- documents ---------- */
  // the ids of SAP's schemas in the API; the basic UI of this site uses short ones
  const SAP_ID = { 'sap-inv': 'cf8cc8a9-1eee-42d9-9a3e-507a61baac23', 'sap-ocr': '09e6c9e4-d7b0-414f-bd85-cfee6fbb2add', 'sap-pa': 'b7fdcfac-7853-42bb-89d2-ede2ba1ce803', 'sap-po': 'fbab052e-6f9b-4a5f-b42f-29a8162eb1bf', 'sap-bc': '7448635f-bc08-4d0e-b00c-634db0b1ac88' };
  const schemaId = s => SAP_ID[s.id] || s.id;
  const schemas = () => DAI.allSchemas().filter(s => s.sap).concat(DAI.schema('sap-bc') || [], DAI.store().schemas);
  const at = (c, client, fn) => DAI.at(c.inst.id, client, fn);
  const stores = c => clients(c).map(x => ({ client: x.id, s: at(c, x.id, s => s) }));
  function find(c, id) {
    const old = (c.X.docJobs || []).find(j => j.id === id); // documents of an earlier version of this site had two ids
    for (const x of stores(c)) { const d = x.s.docs.find(z => z.id === (old ? old.doc : id)); if (d) { Object.assign(c.ev, { id: d.id, file: d.name, sample: d.file || d.name, client: x.client }); return Object.assign({ d }, x); } }
    throw fail(404, `There is no document with the ID ${id} in this service instance.`);
  }
  const finished = d => d.done || (d.status === 'PENDING' ? '' : new Date(Date.parse(d.created) + 4000).toISOString());
  const row = (d, client) => Object.assign({ status: d.status, id: d.id, fileName: d.name, documentType: d.type, created: stamp(d.created) }, finished(d) ? { finished: stamp(finished(d)) } : {}, { clientId: client });
  function language(d) { if (d.loc) return d.loc.slice(0, 2); const t = d.blocks.map(b => b.t).join(' '); return /[\u4e00-\u9fff]/.test(t) ? 'zh' : (t.match(/\b(und|der|die|von|Datum|Rechnung|Lieferant|Bestellung|Kunde|Menge|Betrag|Arbeitsvertrag)\b/gi) || []).length > 2 ? 'de' : 'en'; }
  // one page of 612 x 792 points; the text recognition counts in pixels of 300 dpi
  const PX = 300 / 72; const PAGE = { width: 2550, height: 3300 };
  function result(d, client, o) {
    const res = o.original ? d.res0 || d.res : d.res; const base = Object.assign(row(d, client), { languageCodes: [language(d)], pageCount: 1 }); if (d.status === 'PENDING' || !res) return row(d, client);
    const id = S.dai.inst; const s = DAI.schema(d.schema); const abs = conf(id, client, 'coordinateFormat') === 'absolute'; const dots = d.type === 'purchaseOrder' && conf(id, client, 'removeDotsFromMaterialNumber') === 'true';
    if (!d.free && s) Object.assign(base, { schemaId: schemaId(s), schemaName: s.name, schemaVersion: String(d.ver || 1) }); if (d.tpl) base.templateId = d.tpl;
    const box = b => { const r = b ? [b[0] / 612, b[1] / 792, b[2] / 612, b[3] / 792] : [0, 0, 0, 0]; const m = abs ? [PAGE.width, PAGE.height, PAGE.width, PAGE.height].map((z, i) => Math.round(r[i] * z)) : r; return { x: m[0], y: m[1], w: m[2], h: m[3] }; };
    const field = (x, line) => {
      const none = x.value === '' || x.value == null; if (none && !o.nulls) return null; let v = x.value; if (dots && line && /^(customer|supplier)MaterialNumber$/.test(x.name)) v = String(v).replace(/\./g, '');
      return Object.assign({ name: x.name, category: x.cat || standard(d, x.name, line) }, none ? { value: null, rawValue: null } : { value: x.type === 'number' && v !== '' && !isNaN(v) ? Number(v) : v, rawValue: String(x.raw != null ? x.raw : x.value) },
        { type: x.type === 'number' || x.type === 'date' ? x.type : 'string' }, none ? {} : { page: 1 }, { confidence: none ? null : x.conf, coordinates: box(none ? null : x.box), model: x.m === 'tpl' || x.m === 'fix' ? 'template' : 'ai', label: d.free ? x.name : x.label || x.name });
    };
    const list = (l, line) => l.map(x => field(x, line)).filter(Boolean);
    return Object.assign(base, { width: PAGE.width, height: PAGE.height, country: d.cc || (d.truth && d.truth.h.senderCountryCode) || null, extraction: { headerFields: list(res.header, false), lineItems: res.lines.map(l => list(l, true)).filter(l => l.length) }, bocrVersion: '2.7.1', doxVersion: 'local', fileType: (/\.([a-z0-9]+)$/i.exec(d.name) || ['', 'pdf'])[1].toLowerCase() },
      d.schema === 'sap-ocr' ? {} : { enrichment: enrich(id, client, d, res, o) }, { dataForRetrainingStatus: d.retrain || 'notUsedForTraining' });
  }
  const standard = (d, name, line) => ((((DAI.EXT[d.type] || (d.type === 'businessCard' && DAI.CARD) || {})[line ? 'l' : 'h'] || []).find(e => e[0] === name)) || [])[3] || '';

  function upload(c) {
    const f = formOf(c); const file = f.file('file'); const text = f.text('options'); const lost = [file ? '' : 'file', text ? '' : 'options'].filter(Boolean); if (lost.length) throw missing(...lost);
    let o; try { o = JSON.parse(text); } catch (e) { throw fail(400, `options is not valid JSON: ${e.message}`); } if (!o || typeof o !== 'object' || Array.isArray(o)) throw fail(400, 'options must be a JSON object');
    c.ev = { file: file.name, client: o.clientId || '', type: o.documentType || '', schema: o.schemaName || o.schemaId || '' };
    if (!/^[^.].*\.[a-z0-9]+$/i.test(file.name)) throw fail(400, `The file name "${file.name}" is not valid: it needs a name and an extension.`);
    const client = clientIn(c, o.clientId); const ext = /\.([a-z0-9]+)$/i.exec(file.name)[1].toLowerCase();
    if (file.size > 52428800) throw fail(413, 'The file is larger than 50 MB.');
    const all = [...new Set(['custom', 'paymentAdvice'].flatMap(t => fileTypes(t, c.inst.plan)))].sort(); if (!all.includes(ext)) throw fail(415, `Files of the type .${ext} are not supported. Supported: ${all.map(x => '.' + x).join(', ')}`);
    return at(c, client, () => {
      const how = want(c, o); const may = fileTypes(how.type, c.inst.plan); if (!may.includes(ext)) throw fail(415, `Files of the type .${ext} are not supported for ${how.type}. Supported: ${may.map(x => '.' + x).join(', ')}`);
      if (!file.size) throw fail(422, `The file ${file.name} is empty.`);
      if (trial(c)) { const n = stores(c).flatMap(x => x.s.docs).filter(d => d.opts && tnow() - Date.parse(d.created) < 30 * 864e5).length; if (n >= 50) throw fail(429, 'The free plan allows 50 pages in 30 days. This limit is reached.'); }
      return chain(file.latin(), t => {
        if (ext === 'pdf' && !t.slice(0, 1024).includes('%PDF')) throw fail(422, `The file ${file.name} cannot be read: its content is not a PDF.`);
        const d = at(c, client, () => DAI.newDoc(Object.assign({ name: file.name, sample: DAI.markOf(t) || file.name, size: file.size }, how)));
        Object.assign(d, { opts: o, via: c.req.via || 'api' }, how.free ? { free: 1 } : {}, how.more ? { more: how.more } : {}); save();
        Object.assign(c.ev, { id: d.id, sample: d.file || d.name, type: d.type, schema: how.free ? '' : DAI.at(c.inst.id, client, () => DAI.schema(d.schema)).name, version: d.ver, template: d.tpl, enrich: o.enrichment || null, fields: how.free ? how.count : 0 });
        return ok(201, { id: d.id, status: 'PENDING', processedTime: stamp(d.created) });
      });
    });
  }
  const names = v => (Array.isArray(v) ? v : String(v ?? '').split(',')).map(x => String(x).trim()).filter(Boolean);
  // what the options of an upload ask for: document type, schema and version, template, fields
  function want(c, o) {
    if (o.documentType != null) oneOf(o.documentType, STD.concat('custom'), 'documentType'); if (o.receivedDate != null && o.receivedDate !== '' && !(/^\d{4}-\d{2}-\d{2}$/.test(o.receivedDate) && new Date(o.receivedDate + 'T00:00:00Z').toJSON()?.startsWith(o.receivedDate))) throw fail(400, `receivedDate "${o.receivedDate}" is not a date. Use the format YYYY-MM-DD.`);
    enrichIn(o.enrichment); const ex = Object.assign({ headerFields: o.headerFields, lineItemFields: o.lineItemFields }, o.extraction || {}); const h = names(ex.headerFields); const l = names(ex.lineItemFields); const tpl = o.templateId ? String(o.templateId) : '';
    if (o.schemaId || o.schemaName) {
      const s = schemas().find(x => (o.schemaId ? [x.id, schemaId(x)].includes(String(o.schemaId)) : x.name === o.schemaName)); if (!s) throw fail(422, `There is no schema ${o.schemaId || o.schemaName} in the client ${o.clientId}.`); if (o.schemaId && o.schemaName && s.name !== o.schemaName) throw fail(400, 'schemaId and schemaName name two different schemas.');
      if (h.length || l.length) throw fail(400, 'Send either a schema or lists of fields (headerFields, lineItemFields), not both.'); if (o.documentType && o.documentType !== s.doc) throw fail(400, `The schema ${s.name} is made for the documentType ${s.doc}, not for ${o.documentType}.`);
      const no = o.schemaVersion == null || o.schemaVersion === '' ? '1' : String(o.schemaVersion); const v = s.versions.find(x => String(x.v) === no); if (!v) throw fail(422, `The schema ${s.name} has no version ${no}.`); if (v.status !== 'ACTIVE') { c.ev.inactive = 1; throw fail(400, `Version ${no} of the schema ${s.name} is not active. Activate it first.`); }
      const out = { type: s.doc, schema: s.id, ver: v.v }; if (!tpl) return out; const list = DAI.store().templates.filter(t => t.schema === s.id); const cand = names(o.candidateTemplateIds);
      const known = id => { const t = list.find(x => x.id === id); if (!t) throw fail(422, `There is no template ${id} for the schema ${s.name}.`); return t; }; cand.forEach(known);
      if (tpl === 'detect') return Object.assign(out, { tpl: 'auto', cands: cand.length ? cand : null }); if (known(tpl).status !== 'ACTIVE') throw fail(400, `The template ${tpl} is not active.`); return Object.assign(out, { tpl });
    }
    if (tpl) throw missing('schemaId'); if (!h.length && !l.length) throw missing('schemaId'); const type = o.documentType || 'invoice'; if (type === 'custom') throw missing('schemaId');
    const cat = DAI.EXT[type] || DAI.CARD; const bad = h.filter(n => !cat.h.some(e => e[0] === n)).concat(l.filter(n => !cat.l.some(e => e[0] === n))); if (bad.length) throw fail(400, `These fields are not known for the documentType ${type}: ${bad.join(', ')}`);
    const s = schemas().find(x => x.sap && x.doc === type); const v = s.versions[0]; const more = { h: h.filter(n => !v.header.some(x => x.name === n)), l: l.filter(n => !v.line.some(x => x.name === n)) };
    return { type, schema: s.id, ver: 1, free: 1, count: h.length + l.length, more: more.h.length || more.l.length ? more : null, fields: v.header.filter(x => h.includes(x.name)).concat(v.line.filter(x => l.includes(x.name))).map(x => x.id) };
  }
  op('POST', '/document/jobs', upload);
  op('GET', '/document/jobs', c => { if (c.q.clientId) clientIn(c, c.q.clientId); return ok(200, { results: stores(c).filter(x => !c.q.clientId || x.client === c.q.clientId).flatMap(x => x.s.docs.map(d => row(d, x.client))) }); });
  op('GET', '/document/jobs/{id}', c => {
    const { d, client } = find(c, c.p.id); const o = { original: yes(c.q.extractedValues), nulls: yes(c.q.returnNullValues) }; const r = at(c, client, () => result(d, client, o));
    Object.assign(c.ev, { status: r.status, extracted: !!(r.extraction && r.extraction.headerFields.length), enrich: r.enrichment || null, original: o.original, nulls: o.nulls, saved: !!d.truth1, schema: r.schemaName || '', version: d.ver }); return ok(200, r);
  });
  // the values that a person or another system knows to be right. Fields that are not sent keep their values, line items are replaced as a whole
  op('POST', '/document/jobs/{id}', c => {
    const { d, client } = find(c, c.p.id); const b = json(c); const e = b.extraction || {}; if (!b.extraction && !b.enrichment) throw missing('extraction'); if (d.schema === 'sap-ocr') throw fail(400, 'The schema SAP_OCROnly_schema has no fields, so ground truth cannot be saved for it.', 'ES068');
    if (d.status !== 'DONE') throw fail(400, d.status === 'CONFIRMED' ? 'The document is confirmed. Its values can no longer be changed.' : `The document has the status ${d.status}. Ground truth needs the status DONE.`);
    return at(c, client, () => {
      const res = clone(d.res); const ver = DAI.ver(DAI.schema(d.schema), d.ver); let n = 0; const mark = x => { x.conf = 1; x.ed = 1; n++; };
      const put = (x, z, li) => { const v = truthOf(d, x, z, ver, li != null); const moved = z.coordinates && x.box && Math.abs(z.coordinates.x - x.box[0] / 612) + Math.abs(z.coordinates.y - x.box[1] / 792) > 0.01; if (String(v) === String(x.value) && !moved) return; x.box = moved || (z.coordinates && !x.box && z.coordinates.w > 0) ? [z.coordinates.x * 612, z.coordinates.y * 792, z.coordinates.w * 612, z.coordinates.h * 792] : v === '' ? null : DAI.placeOf(d, x, v, li); delete x.raw; if (x.box && v !== '') { const t = DAI.textAt(d, DAI.blocksIn(d, x.box)); if (t && t !== String(v)) x.raw = t; } x.value = v; mark(x); };
      if (e.headerFields != null) { if (!Array.isArray(e.headerFields)) throw fail(400, 'headerFields must be a list'); e.headerFields.forEach(z => { const x = res.header.find(y => y.name === (z && z.name)); if (!x) throw fail(400, `The header field ${z && z.name} was not requested for this document.`); put(x, z, null); }); }
      if (e.lineItems != null) {
        if (!Array.isArray(e.lineItems) || e.lineItems.some(r => !Array.isArray(r))) throw fail(400, 'lineItems must be a list of rows, and every row a list of fields'); const cols = d.res.lines[0] || ver.line.filter(f => !d.fields || d.fields.includes(f.id)).map(f => ({ fid: f.id, name: f.name, label: f.label, type: f.type, value: '', conf: 0, box: null, cat: f.cat || '' }));
        const lines = e.lineItems.map((r, li) => cols.map(k => { const z = r.find(y => y && y.name === k.name); const x = clone(res.lines[li] ? res.lines[li].find(y => y.name === k.name) : Object.assign({}, k, { value: '', conf: 0, box: null })); put(x, z || { name: k.name, value: null }, li); return x; }));
        e.lineItems.forEach(r => r.forEach(z => { if (!cols.some(k => k.name === (z && z.name))) throw fail(400, `The line item field ${z && z.name} was not requested for this document.`); })); if (lines.length !== res.lines.length) n++; res.lines = lines;
      }
      if (b.enrichment) { Object.entries(b.enrichment).forEach(([k, l]) => { if (Array.isArray(l) && l.length > 1) throw fail(400, `Enrichment: send one match for ${k}, not ${l.length}.`); }); d.match = clone(b.enrichment); }
      DAI.keepFirst(d); d.res = res; d.truth1 = 1; DAI.sampleChanged(d); Object.assign(c.ev, { changed: n }); return ok(201, { status: 'DONE', message: 'The corrected values were saved.' });
    });
  });
  function truthOf(d, x, z, ver, line) {
    const v = z.value; if (v == null || v === '') return ''; const f = (line ? ver.line : ver.header).find(y => y.name === x.name) || {};
    if (x.type === 'number') { if (isNaN(Number(v)) || typeof v === 'boolean') throw fail(400, `${x.name}: "${v}" is not a number. Send 1234.5, without thousands separators and units.`); return String(Number(v)); }
    if (x.type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || !new Date(v + 'T00:00:00Z').toJSON()?.startsWith(v)) throw fail(400, `${x.name}: "${v}" is not a date in the format YYYY-MM-DD.`); return v; }
    if (x.type === 'list of values' && (f.lov || []).length && !f.lov.some(y => y.v === String(v))) throw fail(400, `${x.name}: "${v}" is not in the list of values. Allowed: ${f.lov.map(y => y.v).join(', ')}`); return String(v);
  }
  op('POST', '/document/jobs/{id}/confirm', c => {
    const { d, client } = find(c, c.p.id); const re = yes(c.q.dataForRetraining); if (re && conf(c.inst.id, client, 'dataFeedbackCollection') !== 'true') throw Object.assign(new Error(), { answer: { status: 400, body: { message: 'Documents can be used for retraining only after the configuration key dataFeedbackCollection was set to true.' } } });
    if (d.status === 'PENDING' || d.status === 'FAILED') throw fail(400, `The document has the status ${d.status} and cannot be confirmed.`); if (d.status !== 'CONFIRMED') { c.ev.learned = at(c, client, () => DAI.confirm(d, clone(d.res))); c.ev.learns = at(c, client, () => DAI.learns()); } if (re) d.retrain = 'inProcess'; return ok(200, { status: 'CONFIRMED', message: 'The document was confirmed.' });
  });
  op('DELETE', '/document/jobs', c => { const b = json(c); const ids = b.value == null ? null : listIn(c).map(String); let n = 0; stores(c).forEach(x => { const l = x.s.docs.filter(d => !ids || ids.includes(d.id) || (c.X.docJobs || []).some(j => j.doc === d.id && ids.includes(j.id))); n += l.length; if (l.length) at(c, x.client, () => DAI.dropDocs(l)); }); c.ev = { ids: ids || [], n }; return ok(200, { status: 'DONE', message: `${n} document(s) deleted.`, processedTime: stamp(tnow()) }); });
  op('GET', '/document/jobs/{id}/request', c => { const { d, client } = find(c, c.p.id); return ok(200, d.opts || { clientId: client, documentType: d.type }); });
  op('GET', '/document/jobs/{id}/file', c => { const { d } = find(c, c.p.id); return ok(200, bytes(DAI.pdfText(d)), { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${d.name}"` }); });
  op('GET', '/document/jobs/{id}/template', c => { clientIn(c, c.q.clientId); const { d, s } = find(c, c.p.id); return ok(200, { templateId: s.templates.filter(t => (t.docs || []).some(a => a.id === d.id)).map(t => t.id) }); });
  op('GET', '/document/jobs/{id}/export', c => { clientIn(c, c.q.clientId); const { d, client } = find(c, c.p.id); return ok(200, DAI.zipBytes(at(c, client, () => DAI.exportFiles(d))), { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${d.name.replace(/\.[^.]+$/, '')}_export.zip"` }); });
  // the recognized text: lines of words with their places in pixels
  function words(d) {
    const l = d.blocks.filter(b => b.t).slice().sort((a, b) => a.y - b.y || a.x - b.x); const lines = []; const r = n => Math.round(n * PX);
    l.forEach(b => { const w = DAI.bw(b); const old = lines.find(z => Math.abs(z.y - b.y) < 2 && b.x >= z.end && b.x - z.end < b.fs * 1.5); let x = b.x; const list = b.t.split(/\s+/).filter(Boolean).map(t => { const tw = DAI.bw({ t, fs: b.fs, b: b.b }); const box = [[r(x), r(b.y - b.fs * 0.85)], [r(x + tw), r(b.y + b.fs * 0.3)]]; x += tw + DAI.bw({ t: ' ', fs: b.fs, b: b.b }); return { bbox: box, content: t }; });
      if (old) { old.w.push(...list); old.end = b.x + w; } else lines.push({ y: b.y, end: b.x + w, w: list }); });
    return lines.map(z => ({ word_boxes: z.w, bbox: [[Math.min(...z.w.map(q => q.bbox[0][0])), Math.min(...z.w.map(q => q.bbox[0][1]))], [Math.max(...z.w.map(q => q.bbox[1][0])), Math.max(...z.w.map(q => q.bbox[1][1]))]] }));
  }
  const pageIn = (c, d) => { if (c.p.no !== '1') throw fail(404, `The document ${d.name} has 1 page, there is no page ${c.p.no}.`); if (d.status === 'PENDING') throw fail(404, 'The document is still being processed.'); };
  op('GET', '/document/jobs/{id}/pages/text', c => { const { d } = find(c, c.p.id); pageIn({ p: { no: '1' } }, d); return ok(200, { results: { 1: words(d) } }); });
  op('GET', '/document/jobs/{id}/pages/{no}/text', c => { const { d } = find(c, c.p.id); pageIn(c, d); return ok(200, { value: words(d) }); });
  op('GET', '/document/jobs/{id}/pages/dimensions', c => { const { d } = find(c, c.p.id); pageIn({ p: { no: '1' } }, d); return ok(200, { results: { 1: PAGE } }); });
  op('GET', '/document/jobs/{id}/pages/{no}/dimensions', c => { const { d } = find(c, c.p.id); pageIn(c, d); return ok(200, PAGE); });
  op('GET', '/document/jobs/{id}/pages/{no}', c => { const { d } = find(c, c.p.id); pageIn(c, d); return ok(200, DAI.png(d), { 'content-type': 'image/png' }); });

  /* ---------- the document catalog: filter "status eq done and documentType eq invoice", likeFilter "fileName like \"order\"" ---------- */
  function filterOf(text) {
    const F = { documentType: r => r.d.type, created: r => r.d.created, schemaId: r => (r.d.free ? '' : SAP_ID[r.d.schema] || r.d.schema), status: r => r.d.status, customLabel: r => (r.d.opts || {}).customLabel || '', reviewStatus: r => (r.d.status === 'CONFIRMED' ? 'reviewed' : 'open'), tenantId: r => r.tenant };
    const bad = () => fail(400, `The filter "${text}" is not valid. Write <field> <operator> <value>, joined by and/or. Fields: ${Object.keys(F).join(', ')}. Operators: eq, ne, and for created also gt, ge, lt, le.`);
    const t = String(text).match(/"[^"]*"|\S+/g) || []; const terms = []; let i = 0;
    while (i < t.length) { const [f, o, v] = [t[i], String(t[i + 1] || '').toLowerCase(), t[i + 2]]; if (!F[f] || v == null || !(f === 'created' ? ['eq', 'ne', 'gt', 'ge', 'lt', 'le'] : ['eq', 'ne']).includes(o)) throw bad(); const val = v.replace(/^"|"$/g, ''); if (f === 'created' && isNaN(Date.parse(val))) throw bad(); terms.push({ f, o, v: val }); i += 3; if (i < t.length) { const j = t[i].toLowerCase(); if (!['and', 'or'].includes(j) || i + 1 === t.length) throw bad(); terms.push(j); i++; } }
    const one = (r, z) => { const a = z.f === 'created' ? Date.parse(F.created(r)) : String(F[z.f](r)).toLowerCase(); const b = z.f === 'created' ? Date.parse(z.v) : z.v.toLowerCase(); return { eq: a === b, ne: a !== b, gt: a > b, ge: a >= b, lt: a < b, le: a <= b }[z.o]; };
    // and binds before or
    return r => { let any = false; let all = true; terms.forEach(z => { if (z === 'or') { any = any || all; all = true; } else if (z !== 'and') all = all && one(r, z); }); return any || all; };
  }
  op('POST', '/document/catalog', c => {
    const f = formOf(c); const text = f.text('options'); if (!text) throw missing('options'); let o; try { o = JSON.parse(text); } catch (e) { throw fail(400, `options is not valid JSON: ${e.message}`); } if (o.clientId) clientIn(c, o.clientId);
    ['limit', 'offset'].forEach(k => { if (o[k] != null && !(Number.isInteger(+o[k]) && +o[k] >= 0)) throw fail(400, `${k} must be a whole number`); }); if (+o.limit > 50) throw fail(400, 'limit: the greatest value is 50'); let l = stores(c).filter(x => !o.clientId || x.client === o.clientId).flatMap(x => x.s.docs.map(d => ({ d, client: x.client, tenant: c.sa.tenantId || '' })));
    if (o.filter) l = l.filter(filterOf(o.filter)); if (o.likeFilter) { const m = /^\s*fileName\s+like\s+"?([^"]*)"?\s*$/i.exec(o.likeFilter); if (!m) throw fail(400, 'likeFilter: write fileName like "<text>"'); const t = m[1].replace(/%/g, '').toLowerCase(); l = l.filter(x => x.d.name.toLowerCase().includes(t)); }
    l = orderBy(o.order || 'created desc', l, { created: x => x.d.created, fileName: x => x.d.name.toLowerCase(), documentType: x => x.d.type, status: x => x.d.status }); const off = +(o.offset || 0); c.ev = { n: l.length, options: o }; return ok(200, { results: l.slice(off, off + (+(o.limit ?? 50) || 50)).map(x => row(x.d, x.client)), usedOptions: o, totalDocumentCount: l.length });
  });

  /* ---------- enrichment data: records of the customer's own systems that fit to extracted values ---------- */
  const KIND = { businessEntity: ['supplier', 'customer', 'companyCode'], employee: [], product: [] };
  const REC = { businessEntity: ['name', 'accountNumber', 'address1', 'address2', 'city', 'countryCode', 'postalCode', 'state', 'email', 'phone', 'bankAccount', 'taxId'], employee: ['email', 'firstName', 'middleName', 'lastName'], product: ['description', 'materialNumber', 'unitPrice', 'unitOfMeasure'] };
  function enrichIn(e) {
    if (e == null) return; if (typeof e !== 'object') throw fail(400, 'enrichment must be an object');
    Object.entries(e).forEach(([k, x]) => { oneOf(k, ['sender', 'receiver', 'employee', 'product'], 'The parts of enrichment'); if (!x || !x.type) throw missing(`enrichment.${k}.type`); oneOf(x.type, Object.keys(KIND), `enrichment.${k}.type`); if (x.subtype) oneOf(x.subtype, KIND.businessEntity, `enrichment.${k}.subtype`); if (x.top != null && !(Number.isInteger(+x.top) && +x.top > 0 && +x.top <= 50)) throw fail(400, `enrichment.${k}.top must be a number from 1 to 50.`); });
  }
  const toks = s => String(s || '').toLowerCase().replace(/[^\p{L}\d ]+/gu, ' ').split(/\s+/).filter(Boolean);
  const sim = (a, b) => { const A = toks(a); const B = toks(b); if (!A.length || !B.length) return 0; return (2 * A.filter(w => B.includes(w)).length) / (A.length + B.length); };
  const bare = s => String(s || '').replace(/\W/g, '').toLowerCase(); const same = (a, b) => !!bare(a) && bare(a) === bare(b);
  const LEAST = { low: 0.15, medium: 0.5, high: 0.8 };
  function enrich(id, client, d, res, o) {
    const out = { sender: [], employee: [], product: [] }; if (d.match && !o.original) return Object.assign(out, clone(d.match)); const en = (d.opts || {}).enrichment || {}; const h = {}; res.header.forEach(x => { h[x.name] = x.value; }); const least = LEAST[conf(id, client, 'enrichmentConfidenceThreshold')];
    const recs = e => I(id).data.filter(x => x.active && x.clientId === client && x.type === e.type && (!e.subtype || x.subtype === e.subtype));
    const best = (l, e) => l.filter(x => x.c >= least).sort((a, b) => b.c - a.c).slice(0, +(e.top || 1)).map(({ r, c, by }) => Object.assign({ id: r.rec.id, confidence: Math.round(c * 1e6) / 1e6 }, r.rec.variant != null ? { variant: +r.rec.variant } : {}, { values: Object.fromEntries(REC[r.type].filter(k => r.rec[k] != null && r.rec[k] !== '').map(k => [k, r.rec[k]])), attributes: { method: by } }));
    const partner = (e, p) => best(recs(e).map(r => { const tax = p === 'sender' ? h.taxId : h.receiverTaxId; if (same(r.rec.taxId, tax)) return { r, c: 1, by: 'exactTaxId' }; if (same(r.rec.bankAccount, h[p + 'BankAccount'])) return { r, c: 1, by: 'exactBankAccount' }; return { r, c: 0.7 * sim(r.rec.name, h[p + 'Name']) + 0.3 * sim([r.rec.address1, r.rec.address2, r.rec.postalCode, r.rec.city].filter(Boolean).join(' '), h[p + 'Address']), by: 'similarity' }; }), e);
    ['sender', 'receiver'].forEach(p => { if (en[p]) out[p] = partner(en[p], p); });
    if (en.employee) out.employee = best(recs(en.employee).map(r => ({ r, c: sim([r.rec.firstName, r.rec.middleName, r.rec.lastName].filter(Boolean).join(' '), h.receiverContact) === 1 ? 1 : 0, by: 'similarity' })), en.employee);
    if (en.product) out.product = res.lines.map(l => { const v = n => (l.find(x => x.name === n) || { value: '' }).value; return best(recs(en.product).map(r => (same(r.rec.materialNumber, v('materialNumber')) ? { r, c: 1, by: 'exactMaterialNumber' } : { r, c: sim(r.rec.description, v('description')), by: 'similarity' })), en.product); });
    return out;
  }
  const kindIn = (c, need) => { const t = c.q.type; if (!t) { if (need) throw missing('type'); return ['', '']; } oneOf(t, Object.keys(KIND), 'type'); const s = c.q.subtype || ''; if (s) { if (t !== 'businessEntity') throw fail(400, 'subtype is only for the type businessEntity'); oneOf(s, KIND.businessEntity, 'subtype'); } return [t, s]; };
  const mine = (c, t, s, client) => c.X.data.filter(d => (!t || d.type === t) && (!s || d.subtype === s) && (!client || d.clientId === client));
  const manual = id => conf(id, '', 'manualDataActivation') === 'true';
  const REST = 4 * 60000; const PAUSE = 60000; // SAP refreshes every 4 hours and allows a manual activation once an hour, this site every 4 minutes and once a minute
  const refresh = (X, l) => { l.forEach(d => { d.active = true; }); X.dataJobs.forEach(j => { if (j.status === 'SUCCESS') j.refreshedAt = new Date().toISOString(); }); };
  function tick(id) {
    const X = I(id); X.dataJobs.forEach(j => { if (j.status === 'PENDING' && tnow() - j.at > 3000) { j.status = 'SUCCESS'; j.took = 3000 + (DAI.hash(j.id) % 90); if (j.drop) X.data = X.data.filter(d => !j.drop.includes(d.key)); } });
    X.acts.forEach(a => { if (a.status === 'PENDING' && tnow() - a.at > 2500) { a.status = 'SUCCESS'; a.done = a.at + 2500; refresh(X, X.data.filter(d => (!a.type || d.type === a.type) && (!a.sub || d.subtype === a.sub) && d.at <= a.at)); } });
    if (!manual(id) && X.data.some(d => !d.active && tnow() - (d.at || 0) > REST)) refresh(X, X.data.filter(d => tnow() - (d.at || 0) > REST));
  }
  const jobNew = (c, o) => { const j = Object.assign({ id: guid(), status: 'PENDING', at: tnow(), refreshedAt: null }, o); c.X.dataJobs.unshift(j); return j; };
  op('POST', '/data/jobs', c => {
    const [type, sub0] = kindIn(c, true); const client = clientIn(c, c.q.clientId); const v = listIn(c); if (!v.length) throw missing('value'); const sub = type === 'businessEntity' ? sub0 || 'supplier' : '';
    v.forEach((r, i) => { if (!r || !r.id) throw missing(`value[${i}].id`); if (!ID_RE.test(r.id)) throw fail(400, `The id "${r.id}" is not valid. ${ID_SAY}.`); if (r.variant != null && !/^[1-9]$/.test(String(r.variant))) throw fail(400, `${r.id}: a variant is a number from 1 to 9. Nothing was saved.`);
      const extra = Object.keys(r).filter(k => !REC[type].concat('id', 'system', 'companyCode', 'variant').includes(k)); if (extra.length) throw fail(400, `${r.id}: the type ${type} has no property ${extra.join(', ')}. Properties: ${REC[type].join(', ')}`); });
    const n = c.X.data.length; if (trial(c) && n + v.length > 10) throw fail(400, 'The free plan allows 10 enrichment data records.'); const j = jobNew(c, { type, subtype: sub, clientId: client, ids: v.map(r => r.id) });
    v.forEach(rec => { const old = x => x.type === type && x.subtype === sub && x.clientId === client && x.rec.id === rec.id && String(x.rec.variant ?? '') === String(rec.variant ?? ''); c.X.data = c.X.data.filter(x => !old(x)); c.X.data.push({ key: uid('r'), type, subtype: sub, clientId: client, rec, active: false, job: j.id, at: j.at }); });
    c.ev = { id: j.id, type, subtype: sub, client, ids: j.ids }; return ok(201, { id: j.id, status: 'PENDING' });
  });
  op('GET', '/data/jobs', c => { if (c.q.clientId) clientIn(c, c.q.clientId); if (c.q.status) oneOf(c.q.status.toUpperCase(), ['PENDING', 'SUCCESS', 'FAILED'], 'status'); const l = c.X.dataJobs.filter(j => (!c.q.clientId || j.clientId === c.q.clientId) && (!c.q.status || j.status === c.q.status.toUpperCase())); return ok(200, { value: page(c, orderBy(c.q.order, l, { created: j => j.at, client: j => j.clientId, status: j => j.status })).map(j => ({ id: j.id, status: j.status, clientId: j.clientId, created: stamp(j.at) })) }); });
  op('GET', '/data/jobs/{id}', c => { const j = c.X.dataJobs.find(x => x.id === c.p.id); if (!j) throw fail(404, `There is no data job with the ID ${c.p.id}.`); c.ev = { id: j.id, status: j.status, type: j.type }; return ok(200, { value: { id: j.id, status: j.status, processedTime: j.status === 'PENDING' ? null : span(j.took || 3014), refreshedAt: j.refreshedAt ? stamp(j.refreshedAt) : null } }); });
  const named = (c, l, v) => (v.length ? l.filter(d => v.some(x => { const r = typeof x === 'string' ? { id: x } : x; return d.rec.id === r.id && (!r.system || r.system === (d.rec.system || 'DEFAULT')) && (!r.companyCode || r.companyCode === (d.rec.companyCode || '0000')); })) : l);
  op('DELETE', '/data/jobs', c => { const [t, s] = kindIn(c, false); if (c.q.clientId) clientIn(c, c.q.clientId); const v = json(c).value || []; const l = named(c, mine(c, t, s, c.q.clientId), v); const j = jobNew(c, { type: t, subtype: s, clientId: c.q.clientId || '', ids: l.map(d => d.rec.id), drop: l.map(d => d.key) }); c.ev = { id: j.id, type: t, ids: j.ids }; return ok(201, { id: j.id, status: 'PENDING' }); });
  op('POST', '/data/activation', c => {
    const [type, sub] = kindIn(c, false); if (!manual(c.inst.id)) throw fail(400, 'Data is activated automatically. Set the configuration key manualDataActivation to true first.'); const last = c.X.acts[0]; const wait = last ? PAUSE - (tnow() - last.at) : 0;
    if (wait > 0) { const s = Math.ceil(wait / 1000); throw fail(400, 'The data was activated a short time ago.', 'E144', [{ code: '0', message: `The next activation is possible in ${Math.floor(s / 60)} minutes, ${s % 60} seconds` }]); }
    const a = { id: guid(), status: 'PENDING', at: tnow(), type, sub }; c.X.acts.unshift(a); c.X.acts.splice(20); c.ev = { id: a.id, n: mine(c, type, sub).length }; return ok(201, { id: a.id, status: 'PENDING' });
  });
  op('GET', '/data/activation/{id}', c => { const a = c.X.acts.find(x => x.id === c.p.id); if (!a) throw fail(404, `There is no data activation with the ID ${c.p.id}.`); c.ev = { id: a.id, status: a.status }; return ok(200, { value: { id: a.id, status: a.status, processedTime: a.done ? span(a.done - a.at) : null, created: stamp(a.at), finished: a.done ? stamp(a.done) : null } }); });
  op('GET', '/data', c => {
    const [t, s] = kindIn(c, true); const client = clientIn(c, c.q.clientId); const l = mine(c, t, s, client).filter(d => (!c.q.id || d.rec.id === c.q.id) && (!c.q.system || (d.rec.system || 'DEFAULT') === c.q.system) && (!c.q.companyCode || (d.rec.companyCode || '0000') === c.q.companyCode)); c.ev = { type: t, n: l.length };
    return ok(200, { value: page(c, l).map(d => Object.assign({ type: d.type }, d.subtype ? { subtype: d.subtype } : {}, { clientId: d.clientId, id: d.rec.id }, d.type === 'businessEntity' ? { system: d.rec.system || 'DEFAULT', companyCode: d.rec.companyCode || '0000' } : {}, Object.fromEntries(REC[d.type].map(k => [k, d.rec[k] ?? null])), d.rec.variant != null ? { variant: +d.rec.variant } : {})) });
  });
  op('DELETE', '/data', c => { const [t, s] = kindIn(c, true); const client = clientIn(c, c.q.clientId); const v = listIn(c); const l = named(c, mine(c, t, s, client), v); c.X.data = c.X.data.filter(d => !l.includes(d)); c.ev = { type: t, ids: l.map(d => d.rec.id) }; return ok(200, { deleted: l.length }); });

  /* ---------- the hosts ---------- */
  AIC.ext = AIC.ext || [];
  AIC.ext.push((req, u) => {
    const h = u.host.toLowerCase();
    if (/\/oauth\/token\/?$/.test(u.pathname)) return token(req, u);
    if (!apiHost(h)) return null; if (!S.dai) DAI.ensure();
    if (u.pathname !== BASE && !u.pathname.startsWith(BASE + '/')) return { status: 404, body: '<html><body><h1>404 Not Found</h1></body></html>', headers: { 'content-type': 'text/html' } };
    if (u.pathname === BASE + '/swagger.json' && window.DOXAPI.spec) return { status: 200, body: DOXAPI.spec(u.host) };
    const a = /^Bearer\s+(\S+)/i.exec(hget(req.headers, 'authorization')); const t = a && st().tokens[a[1]]; const no = m => { const o = match(req.method, u.pathname.slice(BASE.length).replace(/\/+$/, '')).o; emit('dox-api', { op: `${req.method} ${o ? o.path : u.pathname}`, status: 401, via: req.via || 'api', q: {}, body: {}, msg: m }); return { status: 401, body: { message: m } }; };
    if (!a) return no('The request has no Authorization header with a bearer token.'); if (!t || t.exp < tnow()) return no('The access token is not valid or has expired. Get a new one.');
    const inst = instOf(t.inst); if (!inst) return no('The service instance of this token was deleted.'); if (DAI.tick()) save(); tick(inst.id); return run(req, u, inst, saOf(inst.id));
  });
  const ext0 = AIC.extHost; AIC.extHost = h => (ext0 && ext0(h)) || apiHost(String(h).toLowerCase()) || keys().some(k => host(k.j.uaa.url) === String(h).toLowerCase());

  window.DOXAPI = { BASE, SAP_ID, PAGE, keys, st, conf, settings, inst: I, op, ok, bytes, fail, missing, json, listIn, formOf, clientIn, oneOf, yes, page, orderBy, stamp, chain, at, find, schemas, schemaId, trial, result, language, OPS };
})();
