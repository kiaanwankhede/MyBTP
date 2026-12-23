/* SAP Document AI REST API (Document Information Extraction v1) for the Swagger UI tutorials, and a small web browser.
   - Web Browser (#/web?u=<url>): address bar; a token URL of a service key asks for user name (clientid) and password
     (clientsecret) like a browser's basic-auth prompt and shows the JSON; tenantuiurl + swagger opens the Swagger UI.
   - Token endpoint (AIC.ext): <uaa.url>/oauth/token for Document AI keys only (other keys fall through to aic-api.js).
   - API (AIC.ext): <key url or tenantuiurl>/document-information-extraction/v1/...: capabilities, clients, configuration,
     document/jobs (extraction through DAI.genDoc/DAI.extract, mirrored into the Document AI UI), data (enrichment:
     businessEntity/employee, data jobs, manual data activation), schemas, templates.
   SAP tutorials: cp-aibus-dox-web-oauth-token, cp-aibus-dox-swagger-ui, cp-aibus-dox-activate-instant-learning,
   cp-aibus-dox-data-api-bus, cp-aibus-dox-data-api-emp. */
'use strict';
(function () {
  const TECH = 'document-information-extraction'; const BASE = '/document-information-extraction/v1';
  const J = o => JSON.stringify(o, null, 2);
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const tnow = () => Date.now();
  const st = () => { S.doxApi = S.doxApi || { tokens: {}, inst: {} }; return S.doxApi; };
  const parse = k => { if (!k || !k.json) return null; if (typeof k.json === 'string') { try { return JSON.parse(k.json); } catch (e) { return null; } } return k.json; };
  const keys = () => (S.subaccounts || []).flatMap(sa => (sa.insts || []).filter(i => i.svc === TECH).flatMap(i => (i.keys || []).map(k => { if (!k.json && window.Cockpit) { k.json = Cockpit.keyJson(TECH, sa); save(); } return { sa, inst: i, key: k, j: parse(k) }; }))).filter(x => x.j && x.j.uaa);
  const host = u => { try { return new URL(u).host.toLowerCase(); } catch (e) { return ''; } };
  // keys made before Document AI keys had their own format: move the credentials into a uaa section
  function upgradeKeys() { (S.subaccounts || []).forEach(sa => (sa.insts || []).filter(i => i.svc === TECH).forEach(i => (i.keys || []).forEach(k => { const j = parse(k); if (!j || j.uaa || !window.Cockpit) return;
    const n = Cockpit.keyJson(TECH, sa); if (j.clientid) { n.uaa.clientid = j.clientid; n.uaa.xsappname = j.clientid; } if (j.clientsecret) n.uaa.clientsecret = j.clientsecret; k.json = n; }))); }
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(() => { try { upgradeKeys(); } catch (e) { /* not ready */ } });
  const I = id => { const s = st(); return s.inst[id] || (s.inst[id] = { config: {}, data: [], dataJobs: [], docJobs: [], act: { last: 0, at: 0 } }); };
  // the value of a configuration key that counts for a client: its own setting, then the one of the instance, then the tenant
  const conf = (inst, client, key) => { const c = I(inst).config; return ['client:' + client, 'instance', 'tenant'].map(s => (c[s] || {})[key]).find(v => v != null) || ''; };
  const clientsOf = inst => { if (!S.dai) DAI.ensure(); S.dai.clients[inst.id] = S.dai.clients[inst.id] || [{ id: 'default', name: 'default' }]; return S.dai.clients[inst.id]; };

  /* ---------- tokens ---------- */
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
  const hget = (h, n) => { const k = Object.keys(h || {}).find(x => x.toLowerCase() === n.toLowerCase()); return k ? String(h[k]) : ''; };
  const apiHost = h => keys().some(k => host(k.j.url) === h || host(k.j.tenantuiurl) === h);

  /* ---------- the API ---------- */
  const HF = ['documentNumber', 'taxId', 'taxName', 'purchaseOrderNumber', 'shippingAmount', 'netAmount', 'grossAmount', 'currencyCode', 'receiverContact', 'documentDate', 'taxAmount', 'taxRate', 'receiverName', 'receiverAddress', 'receiverTaxId', 'deliveryDate', 'paymentTerms', 'deliveryNoteNumber', 'senderBankAccount', 'senderAddress', 'senderName', 'dueDate', 'discount', 'barcode'];
  const LF = ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber', 'unitOfMeasure'];
  const CAPS = () => ({ extraction: { headerFields: HF.map(n => ({ name: n, type: /Amount|Rate|discount/.test(n) ? 'number' : /Date/.test(n) ? 'date' : 'string', supportedDocumentTypes: ['invoice', 'paymentAdvice', 'purchaseOrder'].slice(0, /tax|sender|shipping|delivery|due|payment/.test(n) ? 2 : 3) })), lineItemFields: LF.map(n => ({ name: n, type: /Amount|Price|quantity/.test(n) ? 'number' : 'string', supportedDocumentTypes: ['invoice', 'purchaseOrder'] })) },
    documentTypes: ['invoice', 'paymentAdvice', 'purchaseOrder', 'custom'], fileTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/tiff'],
    enrichment: { sender: { type: 'businessEntity', subtypes: ['supplier', 'customer', 'companyCode'] }, employee: { type: 'employee', subtypes: [] } } });
  const ok = (status, body) => ({ status, body });
  const err = (status, message, extra) => ({ status, body: Object.assign({ error: { code: String(status), message } }, extra || {}) });
  const body0 = b => { if (b == null || b === '') return {}; if (typeof b === 'object' && !(b instanceof FormData)) return b; try { return JSON.parse(b); } catch (e) { return null; } };
  const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  const sim = (a, b) => { const A = words(a); const B = words(b); if (!A.length || !B.length) return 0; const hit = A.filter(w => B.includes(w)).length; return (2 * hit) / (A.length + B.length); };
  function activeData(X, type, sub, client) { return X.data.filter(d => d.type === type && (d.subtype || '') === (sub || '') && d.clientId === client && d.active); }
  function enrich(X, job, h) {
    const out = {}; const en = job.options.enrichment || {};
    if (en.sender) { const sub = en.sender.subtype || 'supplier'; const ents = activeData(X, en.sender.type || 'businessEntity', sub, job.clientId);
      const sc = ents.map(e => ({ e, c: Math.min(1, 0.7 * sim(e.rec.name, h.senderName) + 0.15 * sim(e.rec.address1, h.senderAddress) + 0.1 * (e.rec.taxId && h.taxId && e.rec.taxId.replace(/\W/g, '') === String(h.taxId).replace(/\W/g, '') ? 1 : 0) + 0.05 * (e.rec.bankAccount && h.senderBankAccount && e.rec.bankAccount.replace(/\W/g, '') === String(h.senderBankAccount).replace(/\W/g, '') ? 1 : 0)) }))
        .filter(x => x.c > 0.15).sort((a, b) => b.c - a.c).slice(0, +en.sender.top || 5);
      out.sender = sc.map(x => ({ id: x.e.rec.id, confidence: Math.round(x.c * 1000) / 1000, type: 'businessEntity', subtype: sub, system: x.e.rec.system || '', companyCode: x.e.rec.companyCode || '' })); }
    if (en.employee) { const ents = activeData(X, 'employee', '', job.clientId); const who = String(h.receiverContact || '').toLowerCase().trim();
      out.employee = ents.map(e => ({ e, full: [e.rec.firstName, e.rec.lastName].filter(Boolean).join(' ').toLowerCase() })).filter(x => x.full && x.full === who).map(x => ({ id: x.e.rec.id, confidence: 1, type: 'employee' })); }
    return out;
  }
  // a document job also appears in the Document AI UI (same instance and client)
  function mirrorDoc(inst, job) {
    const D = DAI.ensure(); const save0 = [D.inst, D.client, D.sa]; D.inst = inst.id; D.client = job.clientId; const sa = S.subaccounts.find(x => x.insts.includes(inst)); if (sa) D.sa = sa.id;
    try { const type = job.options.documentType === 'paymentAdvice' ? 'paymentAdvice' : job.options.documentType === 'purchaseOrder' ? 'purchaseOrder' : 'invoice';
      const d = DAI.newDoc({ name: job.fileName, type, schema: type === 'paymentAdvice' ? 'sap-pa' : type === 'purchaseOrder' ? 'sap-po' : 'sap-inv', size: job.size || 0 }); d.readyAt = tnow() + 2500; job.doc = d.id; job.store = inst.id + '|' + job.clientId; }
    finally { [D.inst, D.client, D.sa] = save0; }
  }
  function jobView(inst, X, job, q) {
    const store = S.dai && S.dai.data[job.store]; const d = store && store.docs.find(x => x.id === job.doc);
    if (d && d.status === 'PENDING' && tnow() >= d.readyAt) { const D = S.dai; const s0 = [D.inst, D.client]; D.inst = inst.id; D.client = job.clientId; try { d.res = DAI.extract(d); d.status = 'DONE'; } finally { [D.inst, D.client] = s0; } save(); }
    const status = d ? (d.status === 'CONFIRMED' ? 'CONFIRMED' : d.status) : 'FAILED';
    const r = { status, id: job.id, fileName: job.fileName, documentType: job.options.documentType || 'invoice', created: job.created, finished: status === 'PENDING' ? null : new Date(Math.max(Date.parse(job.created) + 3000, d ? d.readyAt : 0)).toISOString(), clientId: job.clientId, languageCodes: ['en'], pageCount: 1, country: 'US', fileType: 'application/pdf' };
    if (status === 'PENDING' || !d || !d.res) return r;
    const want = new Set((job.options.extraction || {}).headerFields || HF); const wantL = new Set((job.options.extraction || {}).lineItemFields || LF);
    const ev = String(q.extractedValues) === 'true'; const nul = String(q.returnNullValues) === 'true';
    const hv = {}; d.res.header.forEach(x => { hv[x.name] = x.value; });
    const fld = (x, i) => ({ name: x.name, category: x.cat || (/sender/.test(x.name) ? 'sender' : /receiver/.test(x.name) ? 'receiver' : /Amount|tax|currency|discount/.test(x.name) ? 'amounts' : 'document'), value: x.value, rawValue: String(x.value), type: x.type, page: 1, confidence: x.conf, coordinates: x.box ? { x: Math.round(x.box[0]) / 612, y: Math.round(x.box[1]) / 792, w: Math.round(x.box[2]) / 612, h: Math.round(x.box[3]) / 792 } : {}, model: 'core', label: x.label || x.name, index: i || 0 });
    if (ev) { r.extraction = { headerFields: d.res.header.filter(x => want.has(x.name) && (nul || x.value !== '')).map(x => fld(x)).map(x => nul || x.value !== '' ? x : x).map(x => x.value === '' ? Object.assign(x, { value: null, rawValue: null, confidence: 0 }) : x),
      lineItems: d.res.lines.map(l => l.filter(x => wantL.has(x.name) && (nul || x.value !== '')).map((x, i) => fld(x, i))) }; }
    else r.extraction = { headerFields: [], lineItems: [] };
    r.enrichment = enrich(X, job, hv);
    return r;
  }
  function api(req, u, tokInst) {
    const inst = (S.subaccounts || []).flatMap(sa => sa.insts || []).find(i => i.id === tokInst); if (!inst) return err(404, 'Service instance not found');
    const X = I(inst.id); const p = u.pathname.slice(BASE.length).replace(/\/+$/, '') || '/'; const q = Object.fromEntries(u.searchParams); const m = req.method;
    const cl = clientsOf(inst); const needClient = c => cl.some(x => x.id === c);
    const out = r => { emit('dox-api', { op: `${m} ${p.replace(/\/[0-9a-f-]{36}$/, '/{id}')}`, status: r.status, via: req.via || 'api', q, body: r._ev || null }); delete r._ev; return r; };
    if (p === '/capabilities' && m === 'GET') return out(ok(200, CAPS()));
    if (p === '/clients') {
      if (m === 'GET') { const lim = Math.max(1, +(q.limit || 10)); const off = +(q.offset || 0); return out(ok(200, { payload: cl.slice(off, off + lim).map(c => ({ clientId: c.id, clientName: c.name })) })); }
      const b = body0(req.body); if (!b) return out(err(400, 'The payload is not valid JSON'));
      if (m === 'POST') { const v = b.value || []; if (!Array.isArray(v) || !v.length) return out(err(400, 'Enter the clients in the format {"value": [{"clientId": "c_00", "clientName": "client 00"}]}'));
        const plan = inst.plan; if ((plan === 'free' || plan === 'trial' || /trial/.test(plan)) && cl.length + v.length > 1 + 0) { /* free tier and trial: one client */ if (cl.length >= 1) return out(err(400, 'Free tier and trial accounts can have only one client. Delete the existing client first.', { technicalLimit: 'maxClients=1' })); }
        for (const c of v) { if (!c.clientId || !/^[\w-]{1,30}$/.test(c.clientId)) return out(err(400, 'clientId is missing or not valid')); if (needClient(c.clientId)) return out(err(400, `Client ${c.clientId} already exists`)); }
        v.forEach(c => cl.push({ id: c.clientId, name: c.clientName || c.clientId })); save(); const r = ok(201, { payload: v.map(c => ({ clientId: c.clientId, clientName: c.clientName || c.clientId, status: 'SUCCESS' })) }); r._ev = { clients: v.map(c => c.clientId) }; return out(r); }
      if (m === 'DELETE') { const v = b.value || []; const ids = v.map(x => typeof x === 'string' ? x : x.clientId); if (!ids.length) return out(err(400, 'Enter the client IDs in the format {"value": ["default"]}'));
        const miss = ids.filter(x => !needClient(x)); if (miss.length) return out(err(404, `Client not found: ${miss.join(', ')}`));
        ids.forEach(id => { const i = cl.findIndex(c => c.id === id); cl.splice(i, 1); X.data = X.data.filter(d => d.clientId !== id); }); save(); const r = ok(200, { deleted: ids, message: 'Clients deleted' }); r._ev = { clients: ids }; return out(r); }
    }
    if (p === '/configuration') {
      const scope = (q.clientId ? 'client:' + q.clientId : 'tenant');
      if (m === 'GET') return out(ok(200, { value: Object.entries(X.config).flatMap(([s, o]) => Object.entries(o).map(([k, v]) => ({ key: k, value: v, scope: s.startsWith('client:') ? 'client' : 'tenant', clientId: s.startsWith('client:') ? s.slice(7) : undefined }))) }));
      const b = body0(req.body); if (!b) return out(err(400, 'The payload is not valid JSON'));
      if (m === 'POST') { const v = b.value; if (!v || typeof v !== 'object' || Array.isArray(v)) return out(err(400, 'Enter {"value": {"<key>": "<value>"}}'));
        const known = ['enableInstantLearning', 'manualDataActivation', 'enableTemplateDetection', 'enableBarcodeDetection'];
        const bad = Object.keys(v).filter(k => !known.includes(k)); if (bad.length) return out(err(400, `Unknown configuration key: ${bad.join(', ')}`));
        if (q.clientId && !needClient(q.clientId)) return out(err(404, `Client ${q.clientId} not found`));
        if (v.enableInstantLearning != null && !['premium_edition', 'free', 'trial', 'embedded_edition'].includes(inst.plan)) return out(err(400, 'Instant learning needs the Premium Edition, free or trial plan'));
        X.config[scope] = Object.assign(X.config[scope] || {}, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)]))); save();
        const r = ok(200, { status: 'SUCCESS', value: X.config[scope], scope: scope === 'tenant' ? 'tenant' : 'client' }); r._ev = { keys: Object.keys(v), value: v }; return out(r); }
      if (m === 'DELETE') { const v = b.value || []; const o = X.config[scope] || {}; const miss = v.filter(k => !(k in o)); if (miss.length) return out(err(404, `Configuration not found: ${miss.join(', ')}`)); v.forEach(k => delete o[k]); save(); const r = ok(200, { status: 'SUCCESS', deleted: v }); r._ev = { keys: v }; return out(r); }
    }
    if (p === '/document/jobs' && m === 'POST') {
      const fd = req.body; const file = fd && fd.get ? fd.get('file') : null; let opt = fd && fd.get ? fd.get('options') : null;
      if (!file) return out(err(400, 'No file was uploaded (form field "file")'));
      try { opt = typeof opt === 'string' ? JSON.parse(opt || '{}') : (opt || {}); } catch (e) { return out(err(400, 'options is not valid JSON')); }
      const c = opt.clientId || 'default'; if (!needClient(c)) return out(err(400, `Client ${c} does not exist. Create it with POST /clients.`));
      const name = (file.name || 'document.pdf').split(/[\\/]/).pop(); if (!/\.(pdf|png|jpe?g|tiff?)$/i.test(name)) return out(err(400, 'Unsupported file type: use PDF, PNG, JPEG or TIFF'));
      const job = { id: guid(), fileName: name, size: file.size || 0, clientId: c, options: opt, created: new Date().toISOString() }; mirrorDoc(inst, job); X.docJobs.unshift(job); save();
      const r = ok(201, { id: job.id, processedTime: job.created, status: 'PENDING' }); r._ev = { id: job.id, file: name, client: c, type: opt.documentType || '', enrich: opt.enrichment || null, fields: ((opt.extraction || {}).headerFields || []).length }; return out(r); }
    if (p === '/document/jobs' && m === 'GET') { const lim = +(q.limit || 50); return out(ok(200, { results: X.docJobs.filter(j => !q.clientId || j.clientId === q.clientId).slice(0, lim).map(j => { const v = jobView(inst, X, j, {}); return { id: j.id, fileName: j.fileName, documentType: v.documentType, status: v.status, created: j.created, finished: v.finished, clientId: j.clientId }; }) })); }
    let mm = /^\/document\/jobs\/([\w-]+)$/.exec(p);
    if (mm) { const job = X.docJobs.find(j => j.id === mm[1]); if (!job) return out(err(404, 'Document not found'));
      if (m === 'GET') { const v = jobView(inst, X, job, q); const r = ok(200, v); r._ev = { id: job.id, status: v.status, extracted: !!(v.extraction && v.extraction.headerFields.length), enrich: v.enrichment || null, file: job.fileName }; return out(r); }
      if (m === 'DELETE') { X.docJobs = X.docJobs.filter(j => j !== job); save(); return out(ok(200, { status: 'SUCCESS' })); } }
    if (p === '/data/jobs' && m === 'POST') {
      const b = body0(req.body); if (!b || !Array.isArray(b.value)) return out(err(400, 'Enter the records in the format {"value": [{"id": "...", ...}]}'));
      const type = q.dataType || q.type || b.type; const c = q.clientId || b.clientId; const sub = type === 'businessEntity' ? (q.subtype || b.subtype || 'supplier') : '';
      if (!['businessEntity', 'employee'].includes(type)) return out(err(400, 'type must be businessEntity or employee'));
      if (!c || !needClient(c)) return out(err(400, `Client ${c || '(empty)'} does not exist`));
      const recs = b.value; if (recs.some(x => !x.id)) return out(err(400, 'Every record needs an id'));
      if (type === 'businessEntity' && recs.some(x => !x.name)) return out(err(400, 'Business entities need a name'));
      if (type === 'employee' && recs.some(x => !x.firstName && !x.lastName)) return out(err(400, 'Employees need firstName and lastName'));
      const job = { id: guid(), status: 'PENDING', type, subtype: sub, clientId: c, ids: recs.map(x => x.id), at: tnow(), processedTime: new Date().toISOString(), refreshedAt: null };
      recs.forEach(rec => { X.data = X.data.filter(d => !(d.type === type && (d.subtype || '') === sub && d.clientId === c && d.rec.id === rec.id)); X.data.push({ type, subtype: sub, clientId: c, rec, active: false, job: job.id }); });
      X.dataJobs.unshift(job); save(); const r = ok(201, { id: job.id, status: 'PENDING', processedTime: job.processedTime }); r._ev = { id: job.id, type, subtype: sub, client: c, ids: job.ids }; return out(r); }
    mm = /^\/data\/jobs\/([\w-]+)$/.exec(p);
    if (mm && m === 'GET') { const job = X.dataJobs.find(j => j.id === mm[1]); if (!job) return out(err(404, 'Data job not found')); tickData(X); const r = ok(200, { id: job.id, status: job.status, processedTime: job.processedTime, refreshedAt: job.refreshedAt }); r._ev = { id: job.id, status: job.status, type: job.type }; return out(r); }
    if (p === '/data/activation') {
      if (m === 'POST') { const man = Object.values(X.config).some(o => o.manualDataActivation === 'true'); if (!man) return out(err(400, 'Manual data activation is not enabled. Create the configuration {"value": {"manualDataActivation": "true"}} first.'));
        const wait = 60000 - (tnow() - X.act.at); if (X.act.at && wait > 0) return out(ok(200, { status: 'NOT_STARTED', message: `Next data activation is possible at ${new Date(X.act.at + 60000).toISOString()}`, nextActivationAt: new Date(X.act.at + 60000).toISOString() }));
        X.act.at = tnow(); X.act.id = guid(); X.data.forEach(d => { d.active = true; }); X.dataJobs.forEach(j => { if (j.status === 'SUCCESS') j.refreshedAt = new Date().toISOString(); }); save();
        const r = ok(201, { id: X.act.id, status: 'SUCCESS', processedTime: new Date().toISOString() }); r._ev = { n: X.data.length }; return out(r); }
      if (m === 'GET') return out(ok(200, { lastActivation: X.act.at ? new Date(X.act.at).toISOString() : null, nextActivationAt: X.act.at ? new Date(X.act.at + 60000).toISOString() : null })); }
    if (p === '/data') {
      const type = q.dataType || q.type; const c = q.clientId; const sub = type === 'businessEntity' ? (q.subtype || 'supplier') : '';
      if (!['businessEntity', 'employee'].includes(type)) return out(err(400, 'type must be businessEntity or employee'));
      if (!c || !needClient(c)) return out(err(400, `Client ${c || '(empty)'} does not exist`));
      const mine = X.data.filter(d => d.type === type && (d.subtype || '') === sub && d.clientId === c);
      if (m === 'GET') { const r = ok(200, { value: mine.map(d => d.rec) }); r._ev = { type, n: mine.length }; return out(r); }
      if (m === 'DELETE') { const b = body0(req.body); const ids = ((b && b.value) || []).map(x => typeof x === 'string' ? x : x.id); if (!ids.length) return out(err(400, 'Enter {"value": [{"id": "..."}]}'));
        const miss = ids.filter(id => !mine.some(d => d.rec.id === id)); if (miss.length) return out(err(404, `Data not found: ${miss.join(', ')}`));
        X.data = X.data.filter(d => !(mine.includes(d) && ids.includes(d.rec.id))); save(); const r = ok(200, { status: 'SUCCESS', deleted: ids }); r._ev = { type, ids }; return out(r); }
    }
    if (p === '/schemas' && m === 'GET') return out(ok(200, { schemas: (DAI.allSchemas ? DAI.allSchemas() : []).slice(0, 50).map(s => ({ id: s.id, name: s.name, documentType: s.type || s.doc || 'invoice', predefined: !!s.sap })) }));
    if (p === '/templates' && m === 'GET') return out(ok(200, { results: [] }));
    return out(err(404, `No operation ${m} ${p}`));
  }
  // data jobs: PENDING for ~3 s; with automatic activation the data refreshes "every 4 hours" (here: 4 minutes)
  function tickData(X) { const man = Object.values(X.config).some(o => o.manualDataActivation === 'true');
    X.dataJobs.forEach(j => { if (j.status === 'PENDING' && tnow() - j.at > 3000) j.status = 'SUCCESS'; if (j.status === 'SUCCESS' && !man && !j.refreshedAt && tnow() - j.at > 240000) { j.refreshedAt = new Date().toISOString(); X.data.forEach(d => { if (d.job === j.id) d.active = true; }); } }); }
  AIC.ext = AIC.ext || [];
  AIC.ext.push((req, u) => {
    const h = u.host.toLowerCase();
    if (/\/oauth\/token\/?$/.test(u.pathname)) return token(req, u);
    if (!apiHost(h)) return null;
    if (!u.pathname.startsWith(BASE)) return { status: 404, body: '<html><body><h1>404 Not Found</h1></body></html>', headers: { 'content-type': 'text/html' } };
    const a = /^Bearer\s+(\S+)/i.exec(hget(req.headers, 'authorization')); const t = a && st().tokens[a[1]];
    if (!a) return { status: 401, body: { error: { code: '401', message: 'Unauthorized: send the header Authorization: Bearer <access_token>' } } };
    if (!t || t.exp < tnow()) return { status: 401, body: { error: { code: '401', message: 'Unauthorized: the token is invalid or expired. Get a new token.' } } };
    Object.values(st().inst).forEach(tickData);
    return api(req, u, t.inst);
  });
  const ext0 = AIC.extHost; AIC.extHost = h => (ext0 && ext0(h)) || apiHost(String(h).toLowerCase()) || keys().some(k => host(k.j.uaa.url) === String(h).toLowerCase());

  /* ---------- sample invoices for the Swagger UI (generated by the Document AI sample generator) ---------- */
  const SAMPLES = ['dox-sample-invoice-1.pdf', 'dox-sample-invoice-2.pdf', 'dox-sample-invoice-3.pdf'];
  const dlSample = n => DAI.download(n, DAI.pdf(DAI.genDoc('invoice', n)), 'application/pdf');

  /* ---------- Swagger UI ---------- */
  const SW = { open: {}, tryOn: {}, vals: {}, res: {}, files: {}, auth: '' };
  const EX_OPT = J({ extraction: { headerFields: ['documentNumber', 'taxId', 'purchaseOrderNumber', 'shippingAmount', 'netAmount', 'senderAddress', 'senderName', 'grossAmount', 'currencyCode', 'receiverContact', 'documentDate', 'taxAmount', 'taxRate', 'receiverName', 'receiverAddress'], lineItemFields: ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber'] }, clientId: 'default', documentType: 'invoice', receivedDate: '2020-02-17', enrichment: { sender: { top: 5, type: 'businessEntity', subtype: 'supplier' }, employee: { type: 'employee' } } });
  const OPS = [
    ['capabilities', 'GET', '/capabilities', 'Get the document types, fields and enrichment data you can process', []],
    ['clients', 'GET', '/clients', 'Get a list of clients', [{ n: 'limit', in: 'query', req: true, ex: '10', d: 'Maximum number of clients' }, { n: 'offset', in: 'query', ex: '', d: 'Number of clients to skip' }, { n: 'clientIdStartsWith', in: 'query', ex: '' }]],
    ['clients', 'POST', '/clients', 'Create clients', [{ n: 'payload', in: 'body', req: true, ex: J({ value: [{ clientId: 'c_00', clientName: 'client 00' }] }) }]],
    ['clients', 'DELETE', '/clients', 'Delete clients', [{ n: 'payload', in: 'body', req: true, ex: J({ value: ['default'] }) }]],
    ['configuration', 'GET', '/configuration', 'Get configurations', [{ n: 'clientId', in: 'query', ex: '' }, { n: 'tenantId', in: 'query', ex: '' }]],
    ['configuration', 'POST', '/configuration', 'Create configuration', [{ n: 'payload', in: 'body', req: true, ex: J({ value: { enableInstantLearning: 'true' } }) }, { n: 'scope', in: 'query', ex: '', d: 'tenant (default) or client' }, { n: 'clientId', in: 'query', ex: '' }, { n: 'tenantId', in: 'query', ex: '' }]],
    ['configuration', 'DELETE', '/configuration', 'Delete configuration', [{ n: 'payload', in: 'body', req: true, ex: J({ value: ['enableInstantLearning'] }) }, { n: 'clientId', in: 'query', ex: '' }]],
    ['document', 'POST', '/document/jobs', 'Upload a document for extraction', [{ n: 'file', in: 'formData', req: true, type: 'file' }, { n: 'options', in: 'formData', req: true, ex: EX_OPT }]],
    ['document', 'GET', '/document/jobs', 'Get all document jobs', [{ n: 'clientId', in: 'query', ex: '' }, { n: 'limit', in: 'query', ex: '' }]],
    ['document', 'GET', '/document/jobs/{id}', 'Get the extraction result of a document', [{ n: 'id', in: 'path', req: true, ex: '' }, { n: 'returnNullValues', in: 'query', en: ['', 'true', 'false'] }, { n: 'extractedValues', in: 'query', en: ['', 'true', 'false'] }, { n: 'clientId', in: 'query', ex: '' }]],
    ['document', 'DELETE', '/document/jobs/{id}', 'Delete a document', [{ n: 'id', in: 'path', req: true, ex: '' }]],
    ['data', 'POST', '/data/jobs', 'Upload enrichment data', [{ n: 'payload', in: 'body', req: true, ex: J({ value: [{ id: 'BE0001', name: 'Bluefin Design Co.', address1: 'Suite 5A-1204 123 Somewhere Street Your City AZ 12345', bankAccount: '12341234', taxId: '94-3021778' }] }) }, { n: 'dataType', in: 'query', req: true, en: ['', 'businessEntity', 'employee'] }, { n: 'clientId', in: 'query', req: true, ex: '' }, { n: 'subtype', in: 'query', en: ['', 'supplier', 'customer', 'companyCode'] }]],
    ['data', 'GET', '/data/jobs/{id}', 'Get the status of an enrichment data job', [{ n: 'id', in: 'path', req: true, ex: '' }]],
    ['data', 'POST', '/data/activation', 'Activate enrichment data (manual data activation)', []],
    ['data', 'GET', '/data/activation', 'Get the last and next data activation', []],
    ['data', 'GET', '/data', 'Get enrichment data', [{ n: 'dataType', in: 'query', req: true, en: ['', 'businessEntity', 'employee'] }, { n: 'clientId', in: 'query', req: true, ex: '' }, { n: 'subtype', in: 'query', en: ['', 'supplier', 'customer', 'companyCode'] }]],
    ['data', 'DELETE', '/data', 'Delete enrichment data', [{ n: 'payload', in: 'body', req: true, ex: J({ value: [{ id: 'BE0001' }] }) }, { n: 'dataType', in: 'query', req: true, en: ['', 'businessEntity', 'employee'] }, { n: 'clientId', in: 'query', req: true, ex: '' }, { n: 'subtype', in: 'query', en: ['', 'supplier', 'customer', 'companyCode'] }]],
    ['schemas', 'GET', '/schemas', 'Get schemas', [{ n: 'clientId', in: 'query', ex: '' }]],
    ['templates', 'GET', '/templates', 'Get templates', [{ n: 'clientId', in: 'query', ex: '' }]],
  ];
  const TAGS = [['capabilities', 'Document types, fields and enrichment you can use'], ['clients', 'Clients separate the data of one tenant'], ['configuration', 'Tenant and client configuration (instant learning, manual data activation)'], ['document', 'Upload documents and get extraction results'], ['data', 'Enrichment data: business entities and employees'], ['schemas', 'Schemas of the tenant'], ['templates', 'Templates of the tenant']];
  const opKey = o => `${o[1]} ${o[2]}`;
  function swagger(origin) {
    const authed = !!SW.auth;
    const op = o => { const k = opKey(o); const open = SW.open[k]; const tr = SW.tryOn[k]; const vals = SW.vals[k] = SW.vals[k] || {}; const res = SW.res[k];
      const pRow = pa => { const v = vals[pa.n] != null ? vals[pa.n] : (pa.ex || ''); const dis = tr ? '' : 'disabled';
        const inp = pa.type === 'file' ? (tr ? `<input type="file" class="sw-file" data-op="${esc(k)}" data-p="${pa.n}" accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff"> <span class="small sw-fname">${esc(SW.files[k] ? SW.files[k].name : '')}</span>` : '<span class="muted small">file</span>')
          : pa.en ? `<select class="sw-in" data-op="${esc(k)}" data-p="${pa.n}" ${dis}>${pa.en.map(x => `<option ${String(v) === x ? 'selected' : ''} value="${x}">${x || '--'}</option>`).join('')}</select>`
          : pa.in === 'body' || pa.n === 'options' ? `<textarea class="sw-in sw-body mono" data-op="${esc(k)}" data-p="${pa.n}" rows="${Math.min(14, String(v).split('\n').length + 1)}" ${tr ? '' : 'readonly'}>${esc(v)}</textarea>`
          : `<input class="sw-in" data-op="${esc(k)}" data-p="${pa.n}" value="${esc(v)}" placeholder="${esc(pa.n)}" ${dis}>`;
        return `<tr><td class="sw-pn"><b>${esc(pa.n)}</b>${pa.req ? '<span class="sw-req"> * required</span>' : ''}<div class="mono small muted">${pa.type === 'file' ? 'file' : pa.in === 'body' ? 'object' : 'string'}<br><i>(${pa.in})</i></div></td><td>${pa.d ? `<div class="small">${esc(pa.d)}</div>` : ''}${inp}</td></tr>`; };
      return `<div class="sw-op sw-${o[1].toLowerCase()} ${open ? 'open' : ''}" data-op="${esc(k)}"><div class="sw-oh" data-cb="${cb(() => { SW.open[k] = !open; render(); })}"><span class="sw-m">${o[1]}</span><span class="sw-path mono">${esc(o[2])}</span><span class="sw-sum">${esc(o[3])}</span><span class="grow"></span><ui5-icon name="${authed ? 'locked' : 'unlocked'}" class="sw-lock"></ui5-icon></div>
        ${open ? `<div class="sw-ob"><div class="sw-bar"><b>Parameters</b><span class="grow"></span>${tr ? `<button class="sw-btn sw-cancel" data-cb="${cb(() => { SW.tryOn[k] = false; render(); })}">Cancel</button>` : `<button class="sw-btn sw-try" data-cb="${cb(() => { SW.tryOn[k] = true; render(); })}">Try it out</button>`}</div>
          ${o[4].length ? `<table class="sw-pt"><tr><th>Name</th><th>Description</th></tr>${o[4].map(pRow).join('')}</table>` : '<div class="small muted sw-np">No parameters</div>'}
          ${o[2] === '/document/jobs' && o[1] === 'POST' ? `<div class="small sw-samples">Sample files: ${SAMPLES.map((n, i) => `<a class="sw-sample" data-n="${n}" data-cb="${cb(() => dlSample(n))}">Sample Invoice ${i + 1}</a>`).join(' · ')}</div>` : ''}
          ${tr ? `<div class="sw-exw"><button class="sw-btn sw-exec" data-cb="${cb(() => execOp(origin, o))}">Execute</button>${res ? `<button class="sw-btn sw-clear" data-cb="${cb(() => { delete SW.res[k]; render(); })}">Clear</button>` : ''}</div>` : ''}
          ${res ? `<div class="sw-res"><b>Responses</b><div class="small">Curl</div><pre class="sw-curl mono">${esc(res.curl)}</pre><div class="small">Request URL</div><pre class="sw-url mono">${esc(res.url)}</pre><div class="small">Server response</div><table class="sw-pt"><tr><th>Code</th><th>Details</th></tr><tr><td class="sw-code">${res.status || ''}</td><td><div class="small">Response body</div><pre class="sw-rb mono">${esc(typeof res.body === 'string' ? res.body : J(res.body))}</pre><div class="small">Response headers</div><pre class="mono small sw-rh">${esc(Object.entries(res.headers || {}).map(([a, b]) => ` ${a}: ${b}`).join('\n'))}</pre></td></tr></table></div>` : ''}
          <div class="sw-resdoc"><b>Responses</b><table class="sw-pt"><tr><th>Code</th><th>Description</th></tr><tr><td>${o[1] === 'POST' && /jobs|clients/.test(o[2]) ? 201 : 200}</td><td>Successful response</td></tr><tr><td>400</td><td>Bad request</td></tr><tr><td>401</td><td>Unauthorized</td></tr>${/\{id\}/.test(o[2]) ? '<tr><td>404</td><td>Not found</td></tr>' : ''}</table></div></div>` : ''}</div>`; };
    return `<div class="sw"><div class="sw-top"><span class="sw-logo">{…} Swagger</span><span class="grow"></span><span class="small">Supported by SMARTBEAR</span></div>
      <div class="sw-info"><h2>Document Information Extraction <span class="sw-ver">1.0.0</span> <span class="sw-ver sw-oas">OAS3</span></h2><div class="mono small">${esc(origin + BASE + '/openapi.json')}</div><p class="small">SAP Document AI API: extract information from business documents with machine learning and generative AI, and enrich it with your own master data.</p></div>
      <div class="sw-sch"><div><div class="small"><b>Servers</b></div><select class="sw-srv"><option>${esc(origin + BASE)}</option></select></div><span class="grow"></span><button class="sw-auth ${authed ? 'on' : ''}" id="swAuthorize" data-cb="${cb(() => authDlg())}">Authorize <ui5-icon name="${authed ? 'locked' : 'unlocked'}"></ui5-icon></button></div>
      ${TAGS.map(([t, d]) => `<div class="sw-tag" data-tag="${t}"><h3>${t} <span class="small muted">${esc(d)}</span></h3>${OPS.filter(o => o[0] === t).map(op).join('')}</div>`).join('')}</div>`;
  }
  function authDlg() {
    form({ title: 'Available authorizations', size: 'sm', fields: [{ name: 'html', type: 'html', html: `<h4>bearerAuth (apiKey)</h4><p class="small">Name: Authorization<br>In: header</p>${SW.auth ? '<p class="small"><b>Authorized</b></p>' : ''}` }, { name: 'val', label: 'Value', placeholder: 'Bearer <access_token>', show: () => !SW.auth }], submit: SW.auth ? 'Logout' : 'Authorize', onSubmit: v => {
      if (SW.auth) { SW.auth = ''; emit('swagger-auth', { act: 'logout' }); render(); return undefined; }
      const x = String(v.val || '').trim(); if (!x) { toast('Enter the value'); return false; } SW.auth = x; emit('swagger-auth', { act: 'authorize', bearer: /^Bearer\s+\S+/.test(x) }); render(); return undefined; } });
  }
  document.addEventListener('input', ev => { const el = ev.target; if (!el || !el.classList || !el.classList.contains('sw-in')) return; (SW.vals[el.dataset.op] = SW.vals[el.dataset.op] || {})[el.dataset.p] = el.value; });
  document.addEventListener('change', ev => { const el = ev.target; if (!el || !el.classList) return; if (el.classList.contains('sw-in')) (SW.vals[el.dataset.op] = SW.vals[el.dataset.op] || {})[el.dataset.p] = el.value;
    if (el.classList.contains('sw-file')) { SW.files[el.dataset.op] = el.files[0] || null; render(); } });
  function execOp(origin, o) {
    const k = opKey(o); const vals = SW.vals[k] || {}; const v = pa => vals[pa.n] != null ? vals[pa.n] : (pa.ex || '');
    for (const pa of o[4]) { if (pa.req && pa.type !== 'file' && !String(v(pa)).trim()) { toast(`Required field is not provided: ${pa.n}`); return; } if (pa.type === 'file' && !SW.files[k]) { toast('Choose a file'); return; } }
    let path = o[2]; const qs = new URLSearchParams(); let body; let ct = 'application/json';
    o[4].forEach(pa => { const x = String(v(pa)); if (pa.in === 'path') path = path.replace(`{${pa.n}}`, encodeURIComponent(x.trim())); else if (pa.in === 'query' && x !== '') qs.set(pa.n, x); else if (pa.in === 'body') body = x; });
    if (o[4].some(pa => pa.in === 'formData')) { const fd = new FormData(); fd.append('file', SW.files[k]); fd.append('options', String(v(o[4].find(pa => pa.n === 'options')))); body = fd; ct = 'multipart/form-data'; }
    const url = origin + BASE + path + (qs.toString() ? '?' + qs : ''); const headers = { accept: 'application/json', 'content-type': ct }; if (SW.auth) headers.authorization = SW.auth;
    const r = AIC.request({ method: o[1], url, headers, body, via: 'swagger' });
    const curl = `curl -X '${o[1]}' \\\n  '${url}' \\\n  -H 'accept: application/json' \\\n  -H 'Authorization: ${SW.auth ? SW.auth.slice(0, 18) + '…' : ''}'` + (body instanceof FormData ? ` \\\n  -H 'Content-Type: multipart/form-data' \\\n  -F 'file=@${SW.files[k].name};type=application/pdf' \\\n  -F 'options=…'` : body ? ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${String(body).replace(/\s+/g, ' ')}'` : '');
    SW.res[k] = { status: r.status || 'Failed to fetch', body: r.status ? r.body : (r.error || 'TypeError: Failed to fetch'), headers: r.headers, url, curl }; render();
  }

  /* ---------- the web browser ---------- */
  const WB = () => { st().web = st().web || { hist: [], creds: {} }; return st().web; };
  const VIEW = {}; // per URL: what was shown last (not saved)
  function load(url) {
    let u; try { u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url); } catch (e) { return { kind: 'err', msg: 'This site can’t be reached', det: 'ERR_INVALID_URL' }; }
    const isTok = /\/oauth\/token\/?$/.test(u.pathname); const shown = (status, b) => typeof b === 'string' ? { kind: 'text', status, body: b } : { kind: 'json', status, body: b };
    // an app in Cloud Foundry: it answers a moment later; CAP has no index page there
    const app = /\.cfapps\./.test(u.host) && BAS.findCfApp(u.host);
    if (app) { BAS.cfRequest(app, 'GET', u.pathname + u.search, null, { accept: 'text/html' }).then(r => { VIEW[url] = shown(r.status, r.body); emit('web-open', { kind: 'app', app: app.name, url: u.href, st: r.status }); if (CTX && CTX.product === 'web' && (CTX.q.u || '') === url) render(); }); return { kind: 'blank' }; }
    // a page that a server of a dev space shows, for example the MCP Inspector
    const dev = /^port(\d+)-workspaces-(.+?)\.eu10\.applicationstudio\.cloud\.sap$/i.exec(u.host); if (dev) return { kind: 'app', key: Object.keys(BAS.RT).find(k => k.toLowerCase() === `${dev[2]}:${dev[1]}`.toLowerCase()) || '' };
    const sw = keys().find(k => host(k.j.tenantuiurl) === u.host.toLowerCase() && u.pathname.replace(/\/?$/, '/') === (k.j.swagger || BASE + '/'));
    if (sw) { emit('web-open', { kind: 'swagger', url: u.href }); return { kind: 'swagger', origin: u.origin }; }
    if (isTok) { const c = WB().creds[u.host]; if (!c) return { kind: 'auth', u };
      const r = AIC.request({ method: 'GET', url: u.href, headers: { authorization: 'Basic ' + btoa(c.u + ':' + c.p) }, via: 'browser' });
      if (r.status === 401) { delete WB().creds[u.host]; return { kind: 'auth', u, again: true }; }
      if (!r.status) return { kind: 'err', msg: 'This site can’t be reached', det: r.error };
      return { kind: 'json', status: r.status, body: r.body }; }
    const r = AIC.request({ method: 'GET', url: u.href, headers: {}, via: 'browser' });
    if (!r.status) return { kind: 'err', msg: 'This site can’t be reached', det: (r.error || '').replace(/^getaddrinfo /, '') || 'DNS_PROBE_FINISHED_NXDOMAIN' };
    return shown(r.status, r.body);
  }
  function signIn(u) {
    form({ title: 'Sign in', size: 'sm', cls: 'wb-signin', fields: [{ name: 'html', type: 'html', html: `<div class="small">${esc(u.origin)}</div><div class="small muted">Your connection to this site is not private</div>` }, { name: 'user', label: 'Username' }, { name: 'pass', label: 'Password', type: 'password' }], submit: 'Sign in', onSubmit: v => {
      WB().creds[u.host] = { u: v.user, p: v.pass }; save(); delete VIEW[u.href]; render(); return undefined; } });
  }
  function page(ctx) {
    const url = ctx.q.u || ''; let v = url ? (VIEW[url] || (VIEW[url] = load(url))) : null;
    const app = v && v.kind === 'app' ? BAS.RT[v.key] : null; if (v && v.kind === 'app' && !(app && app.view)) { delete VIEW[url]; v = { kind: 'err', msg: 'This site can’t be reached', det: 'ERR_CONNECTION_REFUSED: no server runs on this port of the dev space' }; }
    if (v && v.kind === 'auth') { const u = v.u; delete VIEW[url]; setTimeout(() => signIn(u), 50); v = { kind: 'blank' }; }
    const nav = to => { const x = String(to || '').trim(); if (!x) return; const h = WB().hist; if (h[h.length - 1] !== x) h.push(x); if (h.length > 30) h.shift(); delete VIEW[x]; save(); go('#/web?u=' + encodeURIComponent(x)); };
    let body = '';
    if (!v) body = `<div class="wb-new"><h2>New Tab</h2><p class="small muted">Type a URL in the address bar, for example the token URL of a service key with <span class="mono">/oauth/token?grant_type=client_credentials</span>, or the Swagger UI of SAP Document AI (tenantuiurl + swagger).</p>${WB().hist.length ? `<h4>Recent</h4>${WB().hist.slice(-8).reverse().map(h => `<div><a class="mono small" href="#/web?u=${encodeURIComponent(h)}">${esc(h)}</a></div>`).join('')}` : ''}</div>`;
    else if (app) body = app.view();
    else if (v.kind === 'blank') body = '<div class="wb-blank"></div>';
    else if (v.kind === 'err') body = `<div class="wb-err"><ui5-icon name="document"></ui5-icon><h2>${esc(v.msg)}</h2><p class="small">Check the address for a typo.</p><p class="mono small muted">${esc(v.det || '')}</p></div>`;
    else if (v.kind === 'swagger') body = swagger(v.origin);
    else if (v.kind === 'json') { const pretty = WB().pretty !== false; body = `<div class="wb-json"><label class="small"><input type="checkbox" id="wbPretty" ${pretty ? 'checked' : ''} data-chg="${cb(el => { WB().pretty = el.checked; render(); })}"> Pretty-print</label><pre class="mono" id="wbBody">${esc(pretty ? J(v.body) : JSON.stringify(v.body))}</pre></div>`;
      if (v.body && v.body.access_token && !v.emitted) { v.emitted = true; emit('web-token', { url }); } }
    else body = `<pre class="mono" id="wbBody">${esc(v.body)}</pre>`;
    const title = !v ? 'New Tab' : v.kind === 'swagger' ? 'Swagger UI' : app ? 'MCP Inspector' : url.replace(/^https?:\/\//, '').slice(0, 28);
    return { full: true, cls: 'wb-page', title: 'Web Browser', html: `<div class="wb"><div class="wb-tabs"><span class="wb-tab on"><ui5-icon name="${v && v.kind === 'swagger' ? 'source-code' : 'internet-browser'}"></ui5-icon>${esc(title)}</span><span class="wb-plus" data-cb="${cb(() => go('#/web'))}">+</span></div>
      <div class="wb-bar"><ui5-button design="Transparent" icon="nav-back" data-cb="${cb(() => history.back())}"></ui5-button><ui5-button design="Transparent" icon="refresh" id="wbReload" data-cb="${cb(() => { delete VIEW[url]; render(); })}"></ui5-button>
      <input id="wbAddr" class="wb-addr" value="${esc(url)}" placeholder="Search or type a URL" spellcheck="false"><ui5-button design="Transparent" icon="navigation-right-arrow" id="wbGo" data-cb="${cb(() => nav($('#wbAddr').value))}"></ui5-button></div>
      <div class="wb-body">${body}</div></div>`,
      after: () => { const a = $('#wbAddr'); if (a) a.onkeydown = e => { if (e.key === 'Enter') nav(a.value); };
        // a redraw makes new file inputs: give them the chosen file back, so they show its name like a browser does
        document.querySelectorAll('.sw-file').forEach(el => { const f = SW.files[el.dataset.op]; if (!f) return; try { const dt = new DataTransfer(); dt.items.add(f); el.files = dt.files; const n = el.nextElementSibling; if (n && n.classList.contains('sw-fname')) n.textContent = ''; } catch (e) { /* the name stays next to the input */ } }); } };
  }
  Products.web = { title: 'Web Browser', homeHash: '#/web', page };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'Web Browser', s: 'Token URLs, Swagger UI', i: 'internet-browser', h: '#/web' });
  window.DOXAPI = { keys, st, SW, SAMPLES, conf, inst: I };
})();
