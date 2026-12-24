/* SAP Document AI workspace (premium_edition / embedded_edition): shell, authorization policies, data, extraction engine, Overview, settings.
   Sources: SAP Help "Using the SAP Document AI Workspace" (deliverable 22004631, pages Authorization Policies, User Menu, Overview, All Documents,
   Schemas, Channels, Workflows, Transports, Reference Data, Settings, Manage Configuration), tutorial cp-aibus-doc-ai-workspace (app.png). */
(function () {
  const DAW = window.DAW = { ui: { sel: {}, q: {}, filt: {}, sort: {} }, pages: {} };
  const H = (...p) => DAI.H('workspace', ...p);
  DAW.H = H;
  const I = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`;
  DAW.I = I;
  DAW.ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;

  /* ---------- authorization policies (assigned in SAP Cloud Identity Services) ---------- */
  const POLICIES = [
    ['Admin', 'View, create, edit, and delete channels, configurations, retrieval metadata, metadata profiles, reference data, user schemas, transport requests, and workflows. View, upload, edit, and delete documents. Use AI to determine document type and generate a schema, Schema Studio.', 'Metered'],
    ['ChannelAdmin', 'View, create, edit, and delete channels.', 'Unmetered'],
    ['DiscoveryAdmin', 'Use AI to determine document type and generate a schema, Schema Studio; only your own user schemas and documents. Grants DocumentAdmin and SchemaAdmin.', 'Metered'],
    ['DocumentAdmin', 'View, upload, edit, and delete documents.', 'Metered'],
    ['DocumentEditor', 'View, upload, and edit documents.', 'Unmetered'],
    ['DocumentUser', 'View, upload, and edit your own documents.', 'Unmetered'],
    ['DocumentViewer', 'View your own documents.', 'Unmetered'],
    ['FileAdmin', 'Browse documents across connected channels (Joule Admin Center only).', 'Unmetered'],
    ['MetadataProfileAdmin', 'Metadata profiles and reference data.', 'Unmetered'],
    ['ReferenceDataAdmin', 'View, create, edit, and delete reference data.', 'Unmetered'],
    ['SchemaAdmin', 'View, create, edit, and delete user schemas.', 'Metered'],
    ['ToolsUser', 'Use agents and the Tools Service OData V4 API.', 'Unmetered'],
    ['TransportAdmin', 'View, create, edit, and delete transport requests; limited access to your own channels, documents, user schemas, and workflows.', 'Metered'],
    ['WorkflowAdmin', 'View, create, edit, and delete workflows.', 'Metered'],
    ['WorkflowUser', 'View and execute workflows.', 'Unmetered']];
  DAW.POLICIES = POLICIES;
  const CAN = {
    docs: ['Admin', 'DiscoveryAdmin', 'DocumentAdmin', 'DocumentEditor', 'DocumentUser', 'DocumentViewer', 'TransportAdmin'],
    upload: ['Admin', 'DiscoveryAdmin', 'DocumentAdmin', 'DocumentEditor', 'DocumentUser'],
    edit: ['Admin', 'DiscoveryAdmin', 'DocumentAdmin', 'DocumentEditor', 'DocumentUser', 'TransportAdmin'],
    del: ['Admin', 'DocumentAdmin', 'DiscoveryAdmin', 'TransportAdmin'],
    ai: ['Admin', 'DiscoveryAdmin'],
    schemas: ['Admin', 'SchemaAdmin', 'DiscoveryAdmin', 'TransportAdmin'],
    config: ['Admin'],
    channels: ['Admin', 'ChannelAdmin', 'TransportAdmin'],
    workflows: ['Admin', 'WorkflowAdmin', 'WorkflowUser', 'TransportAdmin'],
    wfEdit: ['Admin', 'WorkflowAdmin', 'TransportAdmin'],
    transports: ['Admin', 'TransportAdmin'],
    refdata: ['Admin', 'ReferenceDataAdmin', 'MetadataProfileAdmin'],
    protect: ['Admin'],
  };
  DAW.pol = () => { const p = (S.dai.wsPol || ['Admin']).slice(); if (p.includes('DiscoveryAdmin')) p.push('DocumentAdmin', 'SchemaAdmin'); return p; };
  DAW.can = k => DAW.pol().some(p => (CAN[k] || []).includes(p));
  // these policies only see what the user created (limited read)
  DAW.ownOnly = () => { const p = DAW.pol(); return !p.some(x => ['Admin', 'DocumentAdmin', 'DocumentEditor'].includes(x)); };
  DAW.me = () => S.me.email;

  /* ---------- content schemas, document types and entities ---------- */
  const DT_FULL = { s: 'string', n: 'number', d: 'date', c: 'currency', y: 'country/region' };
  DAW.DTYPES = [['string', 'String'], ['number', 'Number'], ['date', 'Date'], ['currency', 'Currency'], ['country/region', 'Country/Region']];
  DAW.content = () => {
    if (DAW._content) return DAW._content;
    const C = window.DAW_CONTENT || {};
    const conv = (arr, path) => arr.map(x => x.length === 3 ? { id: 'c-' + path + x[0], kind: 'field', name: x[0], label: x[1], type: DT_FULL[x[2]] || 'string', proc: 'Auto', ref: x[0], desc: '' }
      : { id: 'c-' + path + x[0], kind: x[2] === 't' ? 'table' : 'group', name: x[0], label: x[1], desc: '', proc: 'Auto', ref: x[2] === 't' ? x[0] : '', children: conv(x[3], path + x[0] + '.') });
    const list = Object.keys(C).map(k => ({ id: 'cs-' + k, name: k, doc: C[k][0], desc: `Content schema for document type ${C[k][0]}`, content: true, entities: conv(C[k][1], k + '.') }));
    list.push({ id: 'cs-OCR_STANDARD', name: 'OCR_STANDARD', doc: 'custom', desc: 'OCR only: returns the text of the document, no entities', content: true, entities: [] });
    list.sort((a, b) => a.name.localeCompare(b.name));
    return (DAW._content = list);
  };
  DAW.DOCTYPES = () => [...new Set(DAW.content().map(s => s.doc).filter(d => d !== 'custom'))].sort().concat(['custom']);
  DAW.dtName = t => t === 'custom' ? 'Custom' : String(t).replace(/(^|\s)\S/g, m => m.toUpperCase()).replace(/ Of /g, ' of ').replace('Eu ', 'EU ').replace(/\bId\b/, 'ID');
  // which generator draws the sample document for a document type
  DAW.genType = t => ({ invoice: 'invoice', 'purchase order': 'purchaseOrder', 'payment advice': 'paymentAdvice' })[t] || 'custom';
  DAW.walk = (ents, fn, parent = null, depth = 0) => (ents || []).forEach(e => { fn(e, parent, depth); if (e.children) DAW.walk(e.children, fn, e, depth + 1); });
  DAW.find = (ents, id) => { let r = null; DAW.walk(ents, e => { if (e.id === id) r = e; }); return r; };
  DAW.parentOf = (ents, id) => { let r = null; DAW.walk(ents, (e, p) => { if (e.id === id) r = p; }); return r; };
  DAW.fields = ents => { const r = []; DAW.walk(ents, (e, p) => { if (e.kind === 'field') r.push(Object.assign({ parent: p }, e)); }); return r; };
  DAW.path = (ents, id) => { const out = []; const rec = (list, trail) => list.some(e => { const t = trail.concat(e); if (e.id === id) { out.push(...t); return true; } return e.children ? rec(e.children, t) : false; }); rec(ents || [], []); return out; };
  DAW.clone = o => JSON.parse(JSON.stringify(o));
  DAW.reId = ents => { const m = {}; DAW.walk(ents, e => { const n = uid('e'); m[e.id] = n; e.id = n; }); return m; };

  /* ---------- per instance and client data ---------- */
  const LLMS = [['Default', 'Default (best overall performance)', ''], ['gemini-3.5-flash', 'Gemini 3.5 Flash', 'Available until 2027-11-30'], ['gpt-5.4', 'GPT-5.4', 'Available until 2027-09-02'], ['anthropic--claude-4.6-sonnet', 'Claude 4.6 Sonnet', 'Available until 2027-08-31'], ['gpt-5', 'GPT-5', 'Available until 2027-02-09'], ['gemini-2.5-flash', 'Gemini 2.5 Flash', 'Available until 2027-03-31'], ['gpt-4.1', 'GPT-4.1', 'Available until 2027-04-14']]
    .filter(([, , until]) => !until || until.slice(-10) >= DAY_TODAY); // a schema with a retired model falls back to Default
  DAW.LLMS = LLMS;
  DAW.newVersion = (ents, v = 1) => ({ v, status: 'INACTIVE', created: now(), changed: now(), by: DAW.me(), entities: ents || [], display: { header: [], list: [] }, proc: { llm: 'Default', mode: 'Text', instr: '', finstr: {} }, conf: { inst: true, retention: '', range: [50, 80] }, auto: { retention: '', on: false, score: 'High', custom: 80, per: {} }, out: { notifs: [], exts: [], results: false }, protected: false });
  DAW.enable = (cs, name, activate) => {
    const ents = DAW.clone(cs.entities); DAW.reId(ents);
    const v = DAW.newVersion(ents); if (activate) v.status = 'ACTIVE';
    const s = { id: uid('sch'), name, doc: cs.doc, desc: cs.desc.replace('Content schema', 'Schema'), created: now(), by: DAW.me(), from: cs.name, versions: [v] };
    DAW.ws().schemas.unshift(s); return s;
  };
  DAW.ws = () => {
    const st = DAI.store();
    if (!st.ws) { st.ws = { v: 1, schemas: [], docs: [], channels: [], workflows: [], execs: [], refdata: [], transports: [], learn: {}, conf: { retention: '', flow: false, learning: false, feedback: false, env: 'Best-performing' }, seq: 1 }; const ci = DAI.access().inst; if (!(ci && ci.blank)) seed(st.ws); else st.ws.blank = true; }
    return st.ws;
  };
  DAW.schema = id => DAW.ws().schemas.find(s => s.id === id) || DAW.content().find(s => s.id === id) || DAW.ws().docs.map(d => d.gen || []).flat().find(s => s.id === id);
  DAW.ver = (s, v) => s && s.versions ? (s.versions.find(x => x.v === +v) || s.versions[s.versions.length - 1]) : null;
  DAW.activeVers = s => (s.versions || []).filter(v => v.status === 'ACTIVE');
  DAW.doc = id => DAW.ws().docs.find(d => d.id === id);
  DAW.visibleDocs = () => { const w = DAW.ws(); return DAW.ownOnly() ? w.docs.filter(d => d.by === DAW.me()) : w.docs; };
  DAW.userSchemas = () => { const w = DAW.ws(); return DAW.pol().includes('DiscoveryAdmin') && !DAW.pol().includes('Admin') ? w.schemas.filter(s => s.by === DAW.me()) : w.schemas; };

  /* ---------- statuses ---------- */
  DAW.STATUS = { open: ['Open', 'None'], inProgress: ['In Progress', 'Information'], reviewNeeded: ['Review Needed', 'Critical'], readyForPosting: ['Ready for Posting', 'Information'], confirmed: ['Confirmed', 'Positive'], failed: ['Failed', 'Negative'], rejected: ['Rejected', 'Negative'], obsolete: ['Obsolete', 'None'] };
  DAW.stText = k => (DAW.STATUS[k] || [k])[0];
  DAW.stHtml = k => { const s = DAW.STATUS[k] || [k, 'None']; const c = { Critical: 'warn', Positive: 'ok', Negative: 'err', Information: 'info', None: '' }[s[1]]; return `<span class="daw-st ${c}">${esc(s[0])}</span>`; };

  /* ---------- extraction engine ---------- */
  // generative AI: the same practice model as in the basic UI; the instruction of the field is part of its prompt
  function aiHit(doc, f, li, instr) {
    const g = DAI.gen.field(doc, { name: f.name, label: f.label, desc: [f.desc, instr].filter(Boolean).join('. '), type: f.type }, li, '');
    return g && g.value !== '' ? { v: g.value, c: g.conf, box: g.idx.length ? DAI.union(g.idx.map(i => DAI.brect(doc.blocks[i]))) : null } : null;
  }
  const KIND_WORDS = { invoice: ['invoice', 'rechnung'], 'purchase order': ['purchase order', 'order'], 'payment advice': ['payment advice', 'remittance'], 'delivery note': ['delivery note', 'delivery'] };
  // a field whose prompt asks for "true"/"false" classifies the document (see "Configure a Schema for Classifying Documents by Type")
  function classify(doc, instr) {
    const low = String(instr).toLowerCase(); const kind = Object.keys(KIND_WORDS).find(k => low.includes(k)); if (!kind) return null;
    const title = (doc.blocks.find(b => b.k === 'title') || {}).t || '';
    const yes = KIND_WORDS[kind].some(w => (title + ' ' + doc.docKind).toLowerCase().includes(w));
    return { v: yes ? 'true' : 'false', c: 0.9 + Math.random() * 0.08, box: null };
  }
  const slotIdx = (doc, ref, li) => li != null ? ((doc.lmap[li] || {})[ref] || []) : (doc.fmap[ref] || []);
  DAW.extractField = (doc, f, li, ver, r) => {
    if (f.proc === 'Manual') return null;
    if (f.proc === 'Input') { const v = (doc.input || {})[f.id]; return v ? { v, c: 1, box: null } : null; }
    const instr = (ver.proc.finstr || {})[f.id] || '';
    if (/\btrue\b/i.test(instr) && /\bfalse\b/i.test(instr)) return classify(doc, instr);
    const learn = (DAW.ws().learn[doc.schema] || {})[f.id + (li != null ? '#l' : '')];
    if (learn) { const idx = doc.blocks.map((b, i) => i).filter(i => doc.blocks[i].k === learn && (li != null ? doc.blocks[i].li === li : doc.blocks[i].li == null)); if (idx.length) return { v: idx.map(i => doc.blocks[i].t).join(' '), c: 0.94 + r() * 0.05, box: DAI.union(idx.map(i => DAI.brect(doc.blocks[i]))) }; }
    let res = null;
    if (f.ref && !instr && doc.type !== 'custom') {
      const tv = li != null ? (doc.truth.l[li] || {})[f.ref] : doc.truth.h[f.ref];
      if (tv && doc.sure) { const idx = slotIdx(doc, f.ref, li); const b = idx.length === 1 ? doc.blocks[idx[0]] : null; res = { v: b && b.ocr ? b.ocr : String(tv), c: DAI.gen.sure(doc, f, li, idx), box: idx.length ? DAI.union(idx.map(i => DAI.brect(doc.blocks[i]))) : null }; }
      else if (tv && r() > 0.05) { const idx = slotIdx(doc, f.ref, li); const x = r(); res = { v: String(tv), c: x < 0.75 ? 0.8 + r() * 0.19 : x < 0.92 ? 0.52 + r() * 0.27 : 0.25 + r() * 0.24, box: idx.length ? DAI.union(idx.map(i => DAI.brect(doc.blocks[i]))) : null }; }
    }
    if (!res) res = aiHit(doc, f, li, instr);
    if (!res) return null;
    res.v = DAI.norm(res.v, f.type === 'country/region' ? 'country/region' : f.type);
    if (instr && /upper ?case/i.test(instr)) res.v = String(res.v).toUpperCase();
    if (f.regex) { try { if (!new RegExp('^(?:' + f.regex + ')$').test(res.v)) return { v: '', c: 0, box: null }; res.c = Math.min(0.99, res.c + 0.1); } catch (e) { /* invalid regex is ignored */ } }
    return res;
  };
  DAW.extract = doc => {
    const s = DAW.schema(doc.schema); const ver = DAW.ver(s, doc.ver); const r = DAI.rng(doc.id + '|' + (doc.runs || 0));
    const vals = {}; const tabs = {};
    if (!ver) return { vals, tabs };
    const tableRows = (t, liCount) => { const rows = []; for (let li = 0; li < liCount; li++) { const cells = {}; t.children.filter(c => c.kind === 'field').forEach(f => { const x = DAW.extractField(doc, f, li, ver, r); if (x) cells[f.id] = x; }); const kids = {}; t.children.filter(c => c.kind === 'table').forEach(ct => { kids[ct.id] = []; }); if (Object.keys(cells).length) rows.push({ id: uid('row'), cells, kids }); } return rows; };
    const rec = (list, inTable) => list.forEach(e => {
      if (e.kind === 'field' && !inTable) { const x = DAW.extractField(doc, e, null, ver, r); if (x) vals[e.id] = x; }
      else if (e.kind === 'table' && !inTable) tabs[e.id] = tableRows(e, doc.truth.l.length);
      else if (e.kind === 'group') rec(e.children, inTable);
    });
    rec(ver.entities, false);
    return { vals, tabs };
  };
  DAW.docConf = res => { const c = []; Object.values(res.vals).forEach(x => { if (x.v !== '') c.push(x.c); }); Object.values(res.tabs).forEach(rows => rows.forEach(rw => Object.values(rw.cells).forEach(x => { if (x.v !== '') c.push(x.c); }))); return c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0; };
  DAW.allCells = res => { const out = []; Object.entries(res.vals).forEach(([fid, x]) => out.push({ fid, x, li: null })); Object.entries(res.tabs).forEach(([tid, rows]) => rows.forEach((rw, i) => Object.entries(rw.cells).forEach(([fid, x]) => out.push({ fid, x, li: i, tid })))); return out; };

  /* ---------- documents ---------- */
  DAW.newDoc = o => {
    const w = DAW.ws(); const g = o.page || DAI.genDoc(DAW.genType(o.type), o.name); // o.page: a page that was drawn already, such as the text of a mail
    const d = Object.assign({ id: guid(), name: o.name, type: o.type, schema: o.schema, ver: o.ver, by: o.by || DAW.me(), created: now(), changed: now(), status: 'open', t0: Date.now() + (o.wait || 0), fail: !!o.fail, input: o.input || {}, channel: o.channel || '', exec: o.exec || '', ai: !!o.ai, log: [], msgs: [], runs: 0, size: o.size || 0, file: o.file || '' }, g);
    d.docKind = o.kind || o.type; w.docs.unshift(d); return d;
  };
  const addLog = (d, type, path, nv, ov, by) => d.log.unshift({ at: now(), by: by || DAW.me(), type, path, nv: nv == null ? '' : String(nv), ov: ov == null ? '' : String(ov) });
  DAW.addLog = addLog;
  DAW.fieldPath = (d, fid, row) => { const s = DAW.schema(d.schema); const v = DAW.ver(s, d.ver); const p = DAW.path(v ? v.entities : [], fid); return p.map((e, i) => (e.label || e.name) + (e.kind === 'table' && row != null && i < p.length - 1 ? ` [#${row + 1}]` : '')).join(' > '); };
  function finishExtraction(d) {
    const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver);
    if (d.fail || !ver) { d.status = 'failed'; d.msgs.unshift({ at: now(), type: 'Error', msg: d.fail ? 'The document could not be processed. The file appears to be damaged or password protected.' : 'The schema version of the document no longer exists.', code: d.fail ? 'DOCUMENT_PROCESSING_FAILED' : 'SCHEMA_NOT_FOUND', by: 'system' }); return; }
    d.res = DAW.extract(d); d.conf = DAW.docConf(d.res); d.saved = DAW.clone(d.res); d.changed = now();
    DAW.allCells(d.res).forEach(c => addLog(d, 'Create', DAW.fieldPath(d, c.fid, c.li), c.x.v, '', 'system'));
    // mandatory fields without a value and regex mismatches give warnings in the message log
    DAW.fields(ver.entities).forEach(f => { if (f.mand && !(d.res.vals[f.id] && d.res.vals[f.id].v)) d.msgs.unshift({ at: now(), type: 'Warning', msg: `Mandatory field ${f.label || f.name} has no value.`, code: 'MANDATORY_FIELD_MISSING', by: 'system' }); });
    d.status = 'reviewNeeded';
    const a = ver.auto || {};
    if (a.on) {
      const thr = f => (a.per && a.per[f.id] != null ? a.per[f.id] : a.score === 'custom' ? a.custom : a.score === 'Medium' ? ver.conf.range[0] : ver.conf.range[1]) / 100;
      const all = DAW.fields(ver.entities).every(f => { const x = d.res.vals[f.id]; if (x) return x.c >= thr(f); const inTab = Object.values(d.res.tabs).flat().map(r => r.cells[f.id]).filter(Boolean); return inTab.every(c => c.c >= thr(f)); });
      if (all) { d.status = ver.out.exts.some(e => e.type === 'Validation') ? 'readyForPosting' : 'confirmed'; d.autoConfirmed = true; }
    }
    if (DAW.afterExtraction) DAW.afterExtraction(d, ver);
  }
  DAW.finishExtraction = finishExtraction;
  DAW.tick = () => {
    if (!S.dai) return false; let ch = false;
    // the oldest document first
    Object.values(S.dai.data).forEach(st => (st.ws ? st.ws.docs : []).slice().reverse().forEach(d => {
      const age = Date.now() - (d.t0 || 0);
      if (d.status === 'open' && age > 1200) { d.status = 'inProgress'; ch = true; if (DAW.notify) DAW.notify(d); }
      else if (d.status === 'inProgress' && d.flowAt) { if (!d.extWait && Date.now() > d.flowAt) { d.status = d.flowVal ? 'readyForPosting' : 'confirmed'; delete d.flowAt; delete d.flowVal; d.changed = now(); ch = true; if (DAW.notify) DAW.notify(d); } }
      else if (d.status === 'inProgress' && !d.extWait && age > (d.slow ? 9000 : 4200)) { finishExtraction(d); ch = true; if (DAW.notify) DAW.notify(d); }
    }));
    if (DAW.tickMore && DAW.tickMore()) ch = true;
    return ch;
  };
  setInterval(() => { if (!S || !S.dai) return; if (DAW.tick()) { save(); if (CTX && CTX.product === 'document-ai' && CTX.parts[0] === 'workspace' && !document.querySelector('.overlay') && !DAW.ui.editing && !document.querySelector('ui5-popover[open]')) render(); } }, 1000);

  /* ---------- seed data ---------- */
  function seed(w) {
    {
      const C = DAW.content(); const cs = n => C.find(s => s.name === n);
      const inv = DAW.enable(cs('INVOICE_STANDARD'), 'invoice_schema', true); inv.desc = 'Supplier invoices for accounts payable';
      const iv = inv.versions[0]; const fid = n => (DAW.fields(iv.entities).find(f => f.name === n) || {}).id;
      iv.display = { header: [fid('documentNumber'), fid('grossAmount'), fid('currencyCode'), fid('senderName')].filter(Boolean), list: [fid('documentNumber'), fid('senderName'), fid('grossAmount')].filter(Boolean) };
      const po = DAW.enable(cs('PURCHASE_ORDER_STANDARD'), 'purchase_order_schema', true); po.desc = 'Customer purchase orders';
      const clsEnt = [{ id: uid('e'), kind: 'group', name: 'classifier', label: 'Classifier', desc: '', proc: 'Auto', ref: '', children: [{ id: uid('e'), kind: 'field', name: 'isInvoice', label: 'Is Invoice', desc: 'true if the document is an invoice', type: 'string', proc: 'Auto', ref: '' }] }];
      const cl = { id: uid('sch'), name: 'invoiceClassifier', doc: 'custom', desc: 'Finds out whether a file is an invoice', created: now(), by: DAW.me(), versions: [DAW.newVersion(clsEnt)] };
      cl.versions[0].status = 'ACTIVE'; cl.versions[0].proc.finstr[clsEnt[0].children[0].id] = 'As an accounting expert, determine whether the input document can be classified as an invoice. If the document is an invoice, return the value "true"; otherwise, return "false". Note that an invoice typically includes sender and receiver addresses, a document date, a total amount, and a list of products or services.';
      w.schemas.push(cl);
      const mk = (name, s, status, daysAgo, by) => { const d = DAW.newDoc({ name, type: s.doc, schema: s.id, ver: 1, by }); d.created = d.changed = new Date(Date.now() - daysAgo * 864e5).toISOString(); d.t0 = 0; finishExtraction(d); if (status === 'confirmed') { d.status = 'confirmed'; d.confirmedBy = by || DAW.me(); } if (status === 'failed') { d.fail = true; d.res = null; d.status = 'failed'; d.msgs = [{ at: d.created, type: 'Error', msg: 'The document could not be processed. The file appears to be damaged or password protected.', code: 'DOCUMENT_PROCESSING_FAILED', by: 'system' }]; } return d; };
      mk('invoice-1.pdf', inv, 'reviewNeeded', 2); mk('invoice-2.pdf', inv, 'confirmed', 5); mk('invoice-3.pdf', inv, 'reviewNeeded', 1, 'anna.meyer@example.com'); mk('scan-0042.pdf', inv, 'failed', 1); mk('po-4711.pdf', po, 'reviewNeeded', 3);
      if (DAW.seedMore) DAW.seedMore(w, { inv, po, cl });
    }
  }

  /* ---------- shell ---------- */
  function topbar() {
    const D = S.dai; const cl = DAI.clients().find(x => x.id === D.client) || { id: 'default', name: 'Default' };
    return `<header class="daw-top"><ui5-button design="Transparent" icon="menu2" id="dawMenu" tooltip="${DAW.ui.railOpen ? 'Collapse' : 'Expand'} navigation" data-cb="${cb(() => { DAW.ui.railOpen = !DAW.ui.railOpen; render(); })}"></ui5-button>
      <a href="${H('home')}" class="daw-brand"><img src="img/logo.svg" alt="" class="daw-logo"><span class="daw-title">Document AI</span></a>
      <ui5-tag design="Critical" hide-state-icon class="dai-dummy" title="Nothing here is real. Data lives only in this browser.">DUMMY · for learning</ui5-tag><span class="grow"></span>
      <span class="daw-client" id="dawClient" title="Client and instance">${esc(cl.name)} (${esc(cl.id)}) · ${esc(DAI.access().inst ? DAI.access().inst.name : '')}</span>
      <a class="daw-user" id="dawUser" data-cb="${cb(el => userMenu(el))}"><span class="daw-av">${esc(S.me.email.slice(0, 2).toUpperCase())}</span><span>${esc(S.me.name || S.me.email)}</span>${I('slim-arrow-down')}</a>
      ${DAW.ib('sys-help', 'Help', el => DAW.help(el), 'id="dawHelp"')}${DAW.ib('headset', 'Built-In Support', () => DAI.support(), 'id="dawSupport"')}
      ${DAW.ib('lightbulb', 'Show or hide the blue learning notes', () => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); })}
      ${DAW.ib('grid', 'Products', el => openSwitcher(el))}</header>`;
  }
  const NAV = [['home', 'home', 'Overview', null], ['documents', 'documents', 'All Documents', 'docs'], ['schemas', 'provision', 'Schemas', 'schemas'], ['channels', 'bbyd-dashboard', 'Channels', 'channels'], ['workflows', 'journey-change', 'Workflows', 'workflows'], ['transports', 'shipping-status', 'Transports', 'transports'], ['refdata', 'database', 'Reference Data', 'refdata']];
  DAW.NAV = NAV;
  function rail(view, ctx) {
    const open = DAW.ui.railOpen;
    const it = (k, icon, label, perm) => { const dis = perm && !DAW.can(perm); return `<a class="daw-ri ${view === k ? 'on' : ''} ${dis ? 'dis' : ''}" id="dawNav-${k}" ${dis ? `title="${esc(label)}: your authorization policies don't include this feature"` : `href="${H(k)}" title="${esc(label)}"`}>${I(icon)}${open ? `<span>${esc(label)}</span>` : ''}</a>`; };
    // Documents by Schema Version: one icon per schema that has been used to upload documents
    const used = [...new Set(DAW.visibleDocs().map(d => d.schema))].map(id => DAW.schema(id)).filter(s => s && !s.content && !s.ai);
    const sv = used.map(s => `<a class="daw-ri ${view === 'bysv' && ctx.parts[2] === s.id ? 'on' : ''}" data-sv="${s.id}" title="${esc(s.name)}" data-cb="${cb(el => svMenu(el, s))}">${I('document-text')}${open ? `<span>${esc(s.name)}</span>` : ''}</a>`).join('');
    return `<nav class="daw-rail ${open ? 'open' : ''}">${NAV.map(n => it(...n)).join('')}${sv ? `<hr>${sv}` : ''}<span class="grow"></span>
      <a class="daw-ri" id="dawSettings" title="Settings" data-cb="${cb(el => settingsMenu(el))}">${I('action-settings')}${open ? '<span>Settings</span>' : ''}${I('slim-arrow-right', 'daw-more')}</a></nav>`;
  }
  function svMenu(el, s) {
    const vers = [...new Set(DAW.visibleDocs().filter(d => d.schema === s.id).map(d => d.ver))].sort((a, b) => a - b);
    showMenu(el, vers.map(v => ({ label: `${s.name} · Version ${v}`, fn: () => go(H('bysv', s.id, v)) })));
  }
  function settingsMenu(el) {
    showMenu(el, [{ label: 'Manage Configuration', icon: 'action-settings', disabled: !DAW.can('config'), fn: manageConfig }, { label: 'Change Instance', icon: 'switch-views', fn: changeInstance }, { label: 'Change Client', icon: 'customer', fn: () => DAI.changeClient() }]);
  }
  function changeInstance() {
    const c = DAI.access(); const list = DAI.insts(c.sa).filter(i => ['premium_edition', 'embedded_edition'].includes(i.plan));
    form({ title: 'Change Instance', size: 'sm', intro: 'Enter the name or the ID of the service instance whose workspace you want to use. Settings made under Manage Configuration apply only to the current instance.', fields: [{ name: 'i', label: 'Instance Name or ID', req: true, value: (list.find(i => i.id === S.dai.inst) || {}).name || '', hint: 'Instances with the plan premium_edition or embedded_edition: ' + list.map(i => `<b>${esc(i.name)}</b>`).join(', ') }], submit: 'Change',
      onSubmit: v => { const i = list.find(x => x.name === v.i.trim() || x.id === v.i.trim()); if (!i) return 'No instance of SAP Document AI with the plan premium_edition or embedded_edition has this name or ID in this subaccount.'; S.dai.inst = i.id; S.dai.client = 'default'; DAW.ui = { sel: {}, q: {}, filt: {}, sort: {} }; commit(`Instance changed to ${i.name}`); go(H('home')); } });
  }
  function manageConfig() {
    const c = DAW.ws().conf;
    form({ title: 'Manage Configuration', size: 'wide', cls: 'daw-cfg', intro: 'These settings apply to all features of the workspace in the current instance.',
      steps: [{ title: 'Document', fields: [
        { name: 'retention', label: 'Document Retention Time (Days)', type: 'number', value: c.retention, placeholder: 'Empty: documents are never deleted', hint: 'Enter a number from 1 to 10,000, or leave the field empty. Leaving it empty or entering a number greater than 30 can incur charges.', validate: x => x === '' || (+x >= 1 && +x <= 10000 && Number.isInteger(+x)) ? '' : 'Enter a whole number from 1 to 10,000' },
        { name: 'flow', label: 'Confirmation Flow', type: 'switch', value: c.flow, hint: 'Active: a corrected document returns to In Progress and the callback is triggered again. Inactive: confirming routes it to Ready for Posting (validation extension) or Confirmed.' },
        { name: 'learning', label: 'Instant Learning', type: 'switch', value: c.learning, hint: 'Confirmed extraction results improve extraction with generative AI. Not for documents with sensitive personal data.' },
        { name: 'feedback', label: 'Data Feedback Collection', type: 'switch', value: c.feedback, hint: 'SAP may use data from your confirmed documents to retrain its machine learning models.' },
        { name: 'env', label: 'Processing Environment', type: 'select', placeholder: false, value: c.env, options: ['Best-performing', 'SAP-hosted'], hint: 'Changing this setting also changes the LLM used for extraction.' }] }],
      submit: 'Save', onSubmit: v => { Object.assign(c, { retention: v.retention, flow: v.flow, learning: v.learning, feedback: v.feedback, env: v.env }); commit('Configuration saved'); } });
  }
  DAW.manageConfig = manageConfig;
  function userMenu(el) {
    const pop = document.createElement('ui5-popover'); pop.className = 'daw-um'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('horizontal-align', 'End');
    pop.innerHTML = `<div class="daw-umh"><span class="daw-av big">${esc(S.me.email.slice(0, 2).toUpperCase())}</span><div><b>${esc(S.me.name || 'Learner')}</b><div class="muted small">${esc(S.me.email)}</div></div></div>
      <ui5-list separators="None"><ui5-li icon="palette" data-a="theme">Theme</ui5-li><ui5-li icon="globe" data-a="lang">Language</ui5-li><ui5-li icon="key-user-settings" data-a="pol">Authorization Policies (learning)</ui5-li><ui5-li icon="log" data-a="out">Log Off</ui5-li></ui5-list>`;
    document.body.appendChild(pop); pop.opener = el; pop.open = true; pop.addEventListener('close', () => pop.remove());
    pop.querySelector('ui5-list').addEventListener('item-click', e => { const a = e.detail.item.dataset.a; pop.open = false; setTimeout(() => ({ theme: themeDlg, lang: () => DAI.languages ? DAI.languages() : null, pol: DAW.policyDlg, out: logOff })[a](), 0); });
  }
  function themeDlg() {
    form({ title: 'Theme', size: 'sm', fields: [{ name: 't', type: 'radio', value: S.dai.wsTheme || 'sap_horizon', options: [{ v: 'sap_horizon', l: 'SAP Morning Horizon (Light)' }, { v: 'sap_horizon_dark', l: 'SAP Evening Horizon (Dark)' }] }], submit: 'Save', onSubmit: v => { S.dai.wsTheme = v.t; commit('Theme changed'); } });
  }
  function logOff() { confirmDlg('Log Off', 'Do you want to log off from the SAP Document AI workspace?', () => { go('#/cockpit'); toast('You have been logged off'); }, 'Log Off'); }
  DAW.policyDlg = () => {
    form({ title: 'Your Authorization Policies', size: 'wide', intro: 'In the real workspace an administrator assigns these policies to your user in the administration console of SAP Cloud Identity Services (Applications & Resources › SAP Document AI › Authorization Policies). Here you can pick them yourself to see what each one allows.',
      fields: [{ name: 'p', type: 'checks', value: S.dai.wsPol || ['Admin'], options: POLICIES.map(p => ({ v: p[0], l: `${p[0]} (${p[2]})`, d: p[1] })) }], submit: 'Apply',
      onSubmit: v => { S.dai.wsPol = v.p; commit(v.p.length ? 'Authorization policies changed' : 'All policies removed'); } });
  };
  const HELPS = [['Overview', 'overview'], ['All Documents', 'all-documents'], ['Upload Documents Manually', 'upload-documents-manually'], ['Schema Studio', 'schema-studio'], ['Schemas', 'schemas'], ['Channels', 'channels'], ['Workflows', 'workflows'], ['Transports', 'transports'], ['Reference Data', 'reference-data'], ['Authorization Policies', 'authorization-policies']];
  DAW.help = el => showMenu(el, HELPS.map(([l, s]) => ({ label: l, icon: 'sys-help', fn: () => window.open('https://help.sap.com/docs/document-ai/sap-document-ai/' + s, '_blank') })));

  /* ---------- Overview ---------- */
  const tile = (id, title, sub, body, href, cls = '') => `<a class="daw-tile ${cls}" id="${id}" ${href ? `href="${href}"` : ''}><div class="daw-tt">${esc(title)}</div><div class="daw-ts">${esc(sub || '')}</div><div class="daw-tb">${body}</div></a>`;
  const ring = (pct, color) => `<svg viewBox="0 0 36 36" class="daw-ring"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#e5e5e5" stroke-width="3.6"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="${color}" stroke-width="3.6" stroke-dasharray="${pct} ${100 - pct}" stroke-dashoffset="25"/><text x="18" y="20.5" text-anchor="middle">${pct}%</text></svg>`;
  DAW.pages.home = () => {
    const w = DAW.ws(); const docs = DAW.visibleDocs(); const n = st => docs.filter(d => d.status === st).length; const tot = docs.length || 1;
    const myDocs = docs.filter(d => d.by === DAW.me());
    const kpi = (v, unit, icon) => `<div class="daw-kpi">${icon ? I(icon) : ''}<span>${v}</span>${unit ? `<small>${unit}</small>` : ''}</div>`;
    const admin = DAW.can('schemas') || DAW.can('channels') || DAW.can('workflows') || DAW.can('transports') || DAW.can('refdata');
    const processed = docs.filter(d => ['reviewNeeded', 'readyForPosting', 'confirmed', 'rejected', 'failed'].includes(d.status)).length; const opn = docs.filter(d => ['open', 'inProgress'].includes(d.status)).length;
    const html = `<div class="daw-ov">${learn(`This is the <b>workspace</b> of SAP Document AI. It comes with the plans <b>premium_edition</b> and <b>embedded_edition</b>. What you can do depends on your <b>authorization policies</b> from SAP Cloud Identity Services: yours are <b>${esc(DAW.pol().filter((x, i, a) => a.indexOf(x) === i).join(', ') || 'none')}</b> (<a data-cb="${cb(DAW.policyDlg)}" id="dawPolLink">change for learning</a>). The basic UI is still there: <a href="${DAI.H('documents')}" id="dawToBasic">switch back to the basic UI</a>.`, 'docs')}
      <h2 class="daw-gh">My Document Extractions</h2><div class="daw-tiles">
        ${tile('dawTAll', 'All Documents', 'Uploaded to this client', kpi(docs.length, 'Documents', 'documents'), H('documents'))}
        ${tile('dawTReview', 'Review Needed', 'Check and confirm', kpi(n('reviewNeeded'), 'Documents', 'pending'), H('documents') + '?q=reviewNeeded')}
        ${tile('dawTPct', 'Document Status', 'Confirmed / Review Needed', `<div class="daw-rings">${ring(Math.round(n('confirmed') / tot * 100), '#36a41d')}${ring(Math.round(n('reviewNeeded') / tot * 100), '#e76500')}</div>`, H('documents'))}
        ${DAW.can('upload') ? tile('dawTUpload', 'Upload New Documents', 'Manual upload', kpi('', '', 'upload-to-cloud'), null, 'act') : ''}
        ${tile('dawTMine', 'My Documents', 'Uploaded by me', kpi(myDocs.length, 'Documents', 'person-placeholder'), H('documents') + '?q=mine')}
      </div>
      ${admin ? `<h2 class="daw-gh">My Admin Settings</h2><div class="daw-tiles">
        ${DAW.can('schemas') ? tile('dawTSchemas', 'My Schemas', 'User schemas', kpi(DAW.userSchemas().length, 'Schemas', 'provision'), H('schemas')) : ''}
        ${DAW.can('channels') ? tile('dawTChannels', 'My Channels', 'Inbound and outbound', kpi(w.channels.length, 'Channels', 'bbyd-dashboard'), H('channels')) : ''}
        ${tile('dawTProc', 'Processing', 'Processed / Open', `<div class="daw-two"><div><b>${processed}</b><small>Processed</small></div><div><b>${opn}</b><small>Open</small></div></div>`, H('documents'))}
        ${DAW.can('workflows') ? tile('dawTWf', 'My Workflows', 'Basic and extension', kpi(w.workflows.length, 'Workflows', 'journey-change'), H('workflows')) : ''}
        ${DAW.can('refdata') ? tile('dawTRef', 'Reference Data', 'Data entities', kpi(w.refdata.length, 'Entities', 'database'), H('refdata')) : ''}
        ${DAW.can('transports') ? tile('dawTTr', 'Transports', 'Export and import', kpi(w.transports.length, 'Requests', 'shipping-status'), H('transports')) : ''}
      </div>` : ''}</div>`;
    return { html, after: () => { const u = document.getElementById('dawTUpload'); if (u) u.addEventListener('click', () => DAW.upload && DAW.upload()); } };
  };

  /* ---------- page ---------- */
  DAW.page = (ctx, c) => {
    if (!['premium_edition', 'embedded_edition'].includes(c.inst.plan)) {
      return { full: true, cls: 'dai-pg', html: `<div class="daw-app">${topbar()}<div class="daw-deny">${illus('UnableToLoad', 'Workspace not available', `The SAP Document AI workspace needs a service instance with the plan premium_edition or embedded_edition. The current instance ${esc(c.inst.name)} has the plan ${esc(c.inst.plan)}.`, `<ui5-button design="Emphasized" data-cb="${cb(() => go(DAI.H('documents')))}">Open the basic UI</ui5-button>`)}</div></div>` };
    }
    DAW.ws(); DAW.tick();
    if (!(S.dai.wsPol || ['Admin']).length) return { full: true, cls: 'dai-pg', html: `<div class="daw-app">${topbar()}<div class="daw-deny">${illus('UnableToLoad', 'Permission Denied', 'You have no authorization policy for SAP Document AI. Ask your administrator to assign one in SAP Cloud Identity Services.', `<ui5-button design="Emphasized" data-cb="${cb(DAW.policyDlg)}">Assign policies (learning)</ui5-button>`)}</div></div>` };
    const view = ctx.parts[1] || 'home';
    const nav = NAV.find(n => n[0] === view); const perm = nav && nav[3];
    let inner;
    if (perm && !DAW.can(perm)) inner = { html: `<div class="daw-pad">${illus('NoEntries', 'Not authorized', `Your authorization policies don't include ${esc(nav[2])}. See Settings › your user › Authorization Policies.`)}</div>` };
    else { const fn = DAW.pages[view] || DAW.pages.home; try { inner = fn(ctx); } catch (e) { console.error(e); inner = `<ui5-message-strip design="Negative" hide-close-button>This screen failed to draw: ${esc(e.message)}</ui5-message-strip>`; } }
    if (typeof inner === 'string') inner = { html: inner };
    const dark = S.dai.wsTheme === 'sap_horizon_dark';
    return { full: true, cls: 'dai-pg', title: (inner.title || 'Document AI') + ' - SAP Document AI', html: `<div class="daw-app ${dark ? 'dark' : ''}">${topbar()}<div class="daw-body">${rail(view, ctx)}<main class="daw-main" id="dawMain">${inner.html}</main></div></div>`, after: () => { if (inner.after) inner.after(); const v = DAW.ui.dropTarget; if (v) v(); } };
  };
})();
