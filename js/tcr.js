/* The Context Registry of tabular AI in SAP AI Core: $AI_API_URL/v2/tcr (SAP's Bruno collection writes /v2/admin/tcr).
   dataDestinations (where files are: HDL, S3, GCS, AZURE), tabularArtifacts (one CSV or PARQUET file with its schema, as a virtual
   table) and scenarioConfigurations (which artifacts a prediction may read), each in the resource group of the request header.
   - A PUT is only accepted (202): the object is PROCESSING, a moment later ACTIVE or ERROR with an errorMessage. The result stays as it
     is until somebody sends the PUT again, also when the reason of an error is gone by then.
   - Saved in S.ai.tcr { dd, ta, scm }: the fields of the body, put (time of the last PUT in ms) and res { status, msg, why }.
   - TCR.context(name, resource group) gives tab-ai.js the rows behind a scenario configuration.
   Sources: SAP Help "Generative AI hub" (Data Destination, Tabular Artifact, Scenario Configuration and their Manage pages) and the tutorial
   ai-core-tabular-ai-orchestration with its pictures. What they leave open is listed in GUESSES.md. */
'use strict';
(function () {
  const TCR = window.TCR = {}; const J = o => JSON.stringify(o);
  const emit = (e, d) => { if (window.PR) PR.emit(e, Object.assign({ via: (window.AIC && AIC._via) || 'api' }, d)); };
  const KIND = {
    dataDestinations: { k: 'dd', label: 'Data destination', max: 127, work: 1500 },
    tabularArtifacts: { k: 'ta', label: 'Tabular artifact', max: 80, work: 2500 },
    scenarioConfigurations: { k: 'scm', label: 'Scenario configuration', max: 127, work: 1500 },
  };
  const OF = Object.fromEntries(Object.values(KIND).map(x => [x.k, x]));
  const st = () => { S.ai.tcr = S.ai.tcr || { dd: [], ta: [], scm: [] }; return S.ai.tcr; };
  const find = (k, name, rg) => st()[k].find(o => o.name === name && o.rg === rg);
  const blank = v => v == null || v === '';

  /* ================= data destinations: which storage, with which access ================= */
  // the fields of config, and those a PATCH may change; secrets are not saved, only what is needed to compare them
  const STORE = {
    HDL: { need: ['host'], patch: [], secret: [] },
    S3: { need: ['bucket', 'region', 'access_key_id', 'secret_access_key'], patch: ['access_key_id', 'secret_access_key'], secret: ['secret_access_key'] },
    GCS: { need: ['bucket', 'base64_encoded_private_key_data'], patch: ['base64_encoded_private_key_data'], secret: ['base64_encoded_private_key_data'] },
    AZURE: { need: ['account_name', 'container_uri', 'sas_token'], patch: ['sas_token'], secret: ['sas_token'] },
  };
  const HOST = /^[\w-]+\.files\.hdl\.[a-z0-9-]+\.hanacloud\.ondemand\.com$/i;
  const stored = (type, config) => { const c = Object.assign({}, config); STORE[type].secret.forEach(k => { if (c[k] != null) c[k] = 'fnv:' + RPT.fnv(c[k]); }); return c; };
  // null, or why the storage cannot be opened with these credentials
  function closed(o) {
    const c = o.config || {};
    if (o.type === 'HDL') return HDL.byHost(c.host) ? null : `the endpoint ${c.host} does not answer. The Files REST API endpoint stands on the page of the data lake instance in SAP HANA Cloud Central`;
    if (o.type === 'S3') { const k = (window.BAS && BAS.awsKeys ? BAS.awsKeys() : {})[c.access_key_id];
      if (!k || 'fnv:' + RPT.fnv(k.secret) !== c.secret_access_key) return `access key ${c.access_key_id} was refused for bucket ${c.bucket}`;
      return k.bucket !== c.bucket && !AIC.os.known(c.bucket) ? `bucket ${c.bucket} was not found` : k.region && k.region !== c.region ? `bucket ${c.bucket} is not in region ${c.region}` : null; }
    return `${o.type === 'GCS' ? 'bucket ' + c.bucket : 'container ' + c.container_uri} was not found (this practice system has HDL and S3 storage only)`;
  }

  // a file of a destination: { key, table(options), text() } or { e, why }
  function fileOf(dd, path, what) {
    const c = dd.config || {}; const no = closed(dd); if (no) return { why: 'host', e: `Data destination '${dd.name}': ${no}` };
    if (dd.type === 'HDL') {
      const i = HDL.byHost(c.host); const ban = HDL.refused(i, dd.rg, path); const f = i.files[path];
      if (ban) return { why: 'access', e: `Access denied to file path '${path}' in HDL for ${what}. ${ban.trust ? 'The certificate authority of SAP AI Core (SAP Cloud Root CA) is no trust of the data lake.' : `No authorization of the data lake lets this subject of resource group ${dd.rg} read it (Subject DN: ${ban.dn}).`}` };
      if (!f) return { why: 'path', e: `File path '${path}' does not exist in HDL for ${what}` };
      return { key: [i.id, path, f.src || f.modified].join('|'), table: o => HDL.table(i, path, o), text: () => f.b64 ? null : HDL.text(f) };
    }
    const f = AIC.os.get(c.bucket, path); if (!f) return { why: 'path', e: `File path '${path}' does not exist in bucket ${c.bucket} for ${what}` };
    return { key: [c.bucket, path, f.t].join('|'), table: o => HDL.tableOf(HDL.csv(f.text, o.delim || ','), o.noHead), text: () => f.text };
  }

  /* ================= tabular artifacts: a file as a virtual table ================= */
  // how a value of the file is read for each CDS type: undefined when it does not fit
  const int = v => /^\s*[-+]?\d+\s*$/.test(v) ? parseInt(v, 10) : undefined; const dec = v => { const n = TABM.num(v); return n == null ? undefined : n; };
  const CDS = { 'cds.String': String, 'cds.LargeString': String, 'cds.UUID': String, 'cds.Integer': int, 'cds.Int16': int, 'cds.Int32': int, 'cds.Int64': int, 'cds.Integer64': int, 'cds.UInt8': int, 'cds.Decimal': dec, 'cds.Double': dec,
    'cds.Date': v => /^\d{4}-\d\d-\d\d$/.test(v) ? String(v) : undefined, 'cds.DateTime': String, 'cds.Timestamp': String, 'cds.Time': String, 'cds.Boolean': v => /^(true|false)$/i.test(v) ? /^t/i.test(v) : undefined };
  const isNumber = t => CDS[t] === int || CDS[t] === dec;

  // definitionType AUTO: the types come from the values
  function derive(t) {
    return t.names.map(name => { const v = t.cols[name].filter(x => !blank(x)); const all = f => v.length && v.every(x => f(x) !== undefined);
      if (all(int)) return { name, cdsType: v.every(x => Math.abs(x) < 2147483648) ? 'cds.Integer' : 'cds.Int64' };
      if (all(dec)) { const p = v.map(x => /^[-+]?(\d*)(?:\.(\d+))?$/.exec(String(x)) || [0, '', '']); const scale = Math.max(...p.map(x => (x[2] || '').length)); return scale > 6 ? { name, cdsType: 'cds.Double' } : { name, cdsType: 'cds.Decimal', precision: Math.max(...p.map(x => x[1].length)) + scale, scale }; }
      if (all(CDS['cds.Date'])) return { name, cdsType: 'cds.Date' }; if (all(CDS['cds.Boolean'])) return { name, cdsType: 'cds.Boolean' };
      const long = v.reduce((m, x) => Math.max(m, String(x).length), 1); return { name, cdsType: 'cds.String', length: [50, 255, 1000, 5000].find(n => n >= long) || 5000 }; });
  }
  // the columns that a CSN document describes, or { e }
  function described(doc, name) {
    const all = (doc || {}).definitions || {}; const ent = all[name] || all[`${(doc || {}).namespace}.${name}`]; if (!ent || ent.kind !== 'entity' || !ent.elements) return { e: `the CSN document defines no entity '${name}'` };
    const cols = Object.entries(ent.elements).map(([n, x]) => { const o = { name: n, cdsType: (x || {}).type }; ['length', 'precision', 'scale'].forEach(k => { if ((x || {})[k] != null) o[k] = x[k]; }); return o; });
    const odd = cols.find(c => !CDS[c.cdsType]); return odd ? { e: `column '${odd.name}' has no known CDS type (${odd.cdsType})` } : cols;
  }
  const mem = new Map(); // typed tables: the context of each prediction comes from them
  // the virtual table of an artifact: { name, columns [{name, cdsType, …}], cols {name: [values]}, n, total } or { e, why }
  function build(o) {
    const what = `tabular artifact '${o.name}'`; const dd = find('dd', o.dataDestinationName, o.rg);
    if (!dd) return { why: 'dd', e: `Data destination '${o.dataDestinationName}' was not found in resource group ${o.rg}` };
    if (status('dd', dd) !== 'ACTIVE') return { why: 'dd', e: `Data destination '${dd.name}' is ${status('dd', dd)}, not ACTIVE` };
    const f = fileOf(dd, o.path, what); if (f.e) return f;
    const m = o.csnMetadata; const def = m.definition; const auto = def.definitionType === 'AUTO'; const key = [f.key, o.type, J(m)].join('|'); if (mem.has(key)) return Object.assign({ name: o.name }, mem.get(key));
    const csv = (auto && (def.autoConfig || {}).csvOptions) || {}; const pq = /\.parquet$/i.test(o.path);
    const t = (o.type === 'PARQUET') === pq ? f.table({ delim: csv.delimiter, noHead: csv.columnListInFirstRow === false }) : null;
    if (!t) return { why: 'type', e: `File path '${o.path}' could not be read as ${o.type} for ${what}${o.type === 'PARQUET' && pq ? " (the practice model reads only SAP's payment_transactions.parquet)" : ''}` };
    let doc = def.document;
    if (def.definitionType === 'REFERENCE') { const r = fileOf(dd, def.documentReference.path, `the schema of ${what}`); if (r.e) return r; try { doc = JSON.parse(r.text()); } catch (e) { return { why: 'schema', e: `Schema of ${what}: ${def.documentReference.path} is not valid JSON` }; } }
    const all = auto ? derive(t) : described(doc, m.entityName); const wrong = text => ({ why: 'schema', e: `Schema of ${what}: ${text}` });
    if (all.e) return wrong(all.e);
    // the columns are read by their position, so the document must name all of them in the order of the file
    const k = Array.from({ length: Math.max(all.length, t.names.length) }, (_, j) => j).find(j => (all[j] || {}).name !== t.names[j]);
    if (k !== undefined) return wrong(`column ${k + 1} of the file is ${t.names[k] ? `'${t.names[k]}'` : 'missing'}, the document says ${all[k] ? `'${all[k].name}'` : 'nothing'}. Describe all ${t.names.length} columns in the order of the file; choose the ones to use with selectedColumns`);
    const sel = m.selectedColumns && m.selectedColumns.length ? m.selectedColumns : all.map(c => c.name); const lost = sel.find(n => !all.some(c => c.name === n)); if (lost) return wrong(`selectedColumns names '${lost}', which the entity does not have`);
    const cols = {}; for (const c of all) { const cast = CDS[c.cdsType]; const v = t.cols[c.name]; const to = new Array(t.n);
      for (let r = 0; r < t.n; r++) { const x = v[r]; to[r] = blank(x) ? null : cast === String ? (typeof x === 'number' && c.scale != null ? x.toFixed(c.scale) : String(x)) : cast(x); if (to[r] === undefined) return wrong(`'${x}' in column '${c.name}' (row ${r + 1}) is no ${c.cdsType}`); }
      if (sel.includes(c.name)) cols[c.name] = to; }
    const res = { columns: sel.map(n => all.find(c => c.name === n)), cols, n: t.n, total: t.total || t.n }; if (mem.size > 4) mem.delete(mem.keys().next().value); mem.set(key, res); return Object.assign({ name: o.name }, res);
  }

  /* ================= the work behind a PUT ================= */
  const JUDGE = {
    dd: o => { const no = closed(o); return no ? { why: 'host', e: `Failed to validate credentials: ${no}` } : null; },
    ta: o => { const r = build(o); return r.e ? r : null; },
    scm: o => { for (const a of o.tabularArtifacts) { const t = find('ta', a.name, o.rg); const s = t && status('ta', t); if (s !== 'ACTIVE') return { why: 'ta', e: t ? `Tabular artifact '${a.name}' is ${s}, not ACTIVE` : `Tabular artifact '${a.name}' was not found in resource group ${o.rg}` }; } return null; },
  };
  function settle(k, o) {
    if (o.res || Date.now() - (o.put || 0) < OF[k].work) return;
    if (k === 'scm' && o.tabularArtifacts.some(a => { const t = find('ta', a.name, o.rg); return t && status('ta', t) === 'PROCESSING'; })) return; // waits for its artifacts
    const no = JUDGE[k](o); o.res = no ? { status: 'ERROR', msg: no.e, why: no.why } : { status: 'ACTIVE' }; o.updated = new Date().toISOString(); save();
  }
  function status(k, o) { if (o.gone) return 'DELETING'; settle(k, o); return o.res ? o.res.status : 'PROCESSING'; }
  const purge = () => { const T = st(); T.ta = T.ta.filter(o => !o.gone || Date.now() - o.gone < 2000); };

  /* ================= answers ================= */
  const stamp = t => String(t || '').replace(/(\.\d{3})Z$/, '$1000Z');
  const fail = (code, name, message, seg) => [code, { error: { code: name, message, requestId: guid(), target: '/api/v1/tcr/' + seg.join('/') } }];
  const labelsOf = o => (o.labels || []).map(l => ({ key: l.key, value: l.value }));
  const id = (...p) => HDL.uuid(p.join('|')); const under = s => String(s).replace(/[^A-Za-z0-9]+/g, '_');
  const tenant = () => (S.subaccounts.find(x => x.id === 'sa-ai') || S.subaccounts[0]).tenantId;
  const dates = o => ({ createdAt: stamp(o.created), updatedAt: stamp(o.updated || o.created) });
  const OUT = {
    dd: (o, full, q) => { const s = status('dd', o); const p = full && o.type === 'HDL' ? HDL.subjects(o.rg) : null;
      return Object.assign({ name: o.name, type: o.type, description: o.description || null, adapterType: 'File', status: s }, s === 'ERROR' ? { errorMessage: o.res.msg } : {}, dates(o), { labels: labelsOf(o) }, p ? patterns(p, q) : {}); },
    ta: (o, full) => { const s = status('ta', o); const on = s === 'ACTIVE'; const made = on || s === 'DELETING'; const t = full && on ? build(o) : {};
      return Object.assign({ id: id('ta', o.rg, o.name, o.created), name: o.name, tenantId: tenant(), resourceGroupId: o.rg, dataDestinationName: o.dataDestinationName, virtualTableName: made ? `VT_${under(tenant())}_${under(o.rg)}_${under(o.name)}`.toUpperCase() : null, remoteSourceName: made ? `rs_${under(id('rs', o.rg, o.dataDestinationName))}` : null, path: o.path, type: o.type, status: s },
        s === 'ERROR' ? { errorMessage: o.res.msg } : {}, full ? { csnMetadata: made ? o.csnMetadata : null, metadata: t.columns ? [{ type: 'csn', columns: t.columns }] : null } : {}, dates(o)); },
    scm: o => { const s = status('scm', o); return Object.assign({ name: o.name, description: o.description || null, contextSelectionStrategy: o.contextSelectionStrategy || 'random', tabularArtifacts: o.tabularArtifacts, labels: labelsOf(o), status: s }, s === 'ERROR' ? { errorMessage: o.res.msg } : {}, dates(o)); },
  };
  const patterns = (p, q) => Object.assign({ subjectPatterns: [p.hana, p.aicore] }, q.get('namedSp') === 'true' ? { namedSubjectPatterns: { hanaSubjectPattern: p.hana, aciorePklSubjectPattern: p.aicore } } : {});

  // what is wrong with the body of a PUT, or null
  const text = v => typeof v === 'string' && v.trim() !== '';
  const badLabels = l => l == null ? null : !Array.isArray(l) ? 'labels must be a list of objects with key and value' : l.map((x, i) => !x || !text(x.key) || !/^ext\.ai\.sap\.com\/[\w.-]+$/.test(x.key) || x.key.length > 63 ? `labels[${i}].key must start with ext.ai.sap.com/ and be no longer than 63 characters` : x.value == null || String(x.value).length > 63 ? `labels[${i}].value is required and may have up to 63 characters` : null).find(Boolean) || null;
  const badArtifacts = l => !Array.isArray(l) || !l.length || !l.every(a => a && text(a.name)) ? 'tabularArtifacts must be a list with at least one {"name": …}' : null;
  const badStrategy = s => s != null && !['embedding', 'random'].includes(s) ? 'contextSelectionStrategy must be embedding or random' : null;
  const CHECK = {
    dd: b => { const t = STORE[b.type]; if (!t) return `type must be one of ${Object.keys(STORE).join(', ')}`; if (b.adapterType != null && b.adapterType !== 'File') return 'adapterType must be File';
      if (!b.config || typeof b.config !== 'object') return 'config is required'; const miss = t.need.filter(k => !text(b.config[k])); if (miss.length) return `config.${miss.join(', config.')} ${miss.length > 1 ? 'are' : 'is'} required for type ${b.type}`;
      if (b.type === 'HDL' && !HOST.test(b.config.host.trim())) return 'config.host must be the name of a data lake Files endpoint without https:// and without a path, like <id>.files.hdl.<region>.hanacloud.ondemand.com'; return badLabels(b.labels); },
    ta: b => { if (!text(b.dataDestinationName)) return 'dataDestinationName is required'; if (!['CSV', 'PARQUET'].includes(b.type)) return 'type must be CSV or PARQUET'; if (!text(b.path)) return 'path is required'; if (b.path[0] !== '/') return 'path must start with /';
      const m = b.csnMetadata; const d = m && m.definition; if (!d) return 'csnMetadata.definition is required'; if (!['DOCUMENT', 'REFERENCE', 'AUTO'].includes(d.definitionType)) return 'csnMetadata.definition.definitionType must be DOCUMENT, REFERENCE or AUTO';
      if (d.definitionType !== 'AUTO' && !text(m.entityName)) return 'csnMetadata.entityName is required'; if (m.selectedColumns != null && !(Array.isArray(m.selectedColumns) && m.selectedColumns.every(text))) return 'csnMetadata.selectedColumns must be a list of column names';
      if (d.definitionType === 'REFERENCE' && !text((d.documentReference || {}).path)) return 'csnMetadata.definition.documentReference.path is required'; if (d.definitionType === 'DOCUMENT') { if (!d.document) return 'csnMetadata.definition.document is required'; const r = described(d.document, m.entityName); if (r.e) return `csnMetadata: ${r.e}`; const lost = (m.selectedColumns || []).find(n => !r.some(c => c.name === n)); if (lost) return `csnMetadata.selectedColumns: the entity has no column '${lost}'`; }
      return null; },
    scm: b => badArtifacts(b.tabularArtifacts) || badStrategy(b.contextSelectionStrategy) || badLabels(b.labels),
  };
  const KEEP = { dd: ['type', 'description', 'config', 'labels'], ta: ['dataDestinationName', 'type', 'path', 'csnMetadata'], scm: ['description', 'contextSelectionStrategy', 'tabularArtifacts', 'labels'] };
  const only = (b, keys) => Object.fromEntries(keys.filter(k => b[k] !== undefined).map(k => [k, b[k]]));

  /* ================= the API ================= */
  // seg: the parts of the path behind /tcr; q: the query (URLSearchParams)
  TCR.api = (method, seg, rg, body, q) => {
    q = q || new URLSearchParams(); const b = body && typeof body === 'object' ? body : {}; const K = KIND[seg[0]]; purge();
    const no = (code, name, message) => fail(code, name, message, seg); const invalid = m => no(400, 'BAD_REQUEST', m); const wrongMethod = () => no(405, 'METHOD_NOT_ALLOWED', `${method} is not possible here`);
    if (!K) return no(404, 'RESOURCE_NOT_FOUND', `The registry has dataDestinations, tabularArtifacts and scenarioConfigurations, but no '${seg[0] || ''}'`);
    const { k, label } = K; const name = decodeURIComponent(seg[1] || ''); const sub = seg[2] || ''; const mine = () => st()[k].filter(o => o.rg === rg); const o = find(k, name, rg);
    const missing = () => no(404, 'RESOURCE_NOT_FOUND', `${label} '${name}' was not found in resource group ${rg}`);
    if (!name) { if (method !== 'GET') return wrongMethod(); const all = mine(); const skip = +q.get('$skip') || 0; const top = q.get('$top') == null ? all.length : +q.get('$top');
      if (![skip, top].every(n => Number.isInteger(n) && n >= 0)) return invalid('$top and $skip must be whole numbers'); emit('tcr-list', { kind: k, rg, n: all.length }); return [200, { count: all.length, resources: all.slice(skip, skip + top).map(x => OUT[k](x, false, q)) }]; }
    /* actions */
    if (method === 'POST' && !sub && name === 'search' && k !== 'ta') { const e = badLabels(b.labels) || (!(b.labels || []).length ? 'labels must name at least one label' : null); if (e) return invalid(e);
      const hit = mine().filter(x => b.labels.every(l => (x.labels || []).some(y => y.key === l.key && String(y.value) === String(l.value)))); return [200, { count: hit.length, resources: hit.map(x => { const r = OUT[k](x, false, q); delete r.status; delete r.errorMessage; return r; }) }]; }
    if (method === 'POST' && k === 'dd' && ((name === 'validate' && !sub) || sub === 'validate')) { let t = o; if (sub) { if (!o) return missing(); } else { const e = CHECK.dd(b); if (e) return invalid(e); t = { type: b.type, rg, config: stored(b.type, b.config) }; }
      const e = closed(t); emit('tcr-validate', { rg, name: sub ? name : '', ok: !e }); return [200, e ? { status: 'FAILED', reason: e } : { status: 'OK' }]; }
    if (method === 'POST' && k === 'ta' && name === 'cleanup' && !sub) { const names = Array.isArray(b.names) ? b.names : null; const out = mine().filter(x => status('ta', x) === 'ERROR' && (!names || names.includes(x.name))); st().ta = st().ta.filter(x => !out.includes(x)); save(); emit('tcr-delete', { kind: k, name: 'cleanup', rg }); return [200, { deleted: out.map(x => x.name) }]; }
    if (sub) { if (sub !== 'data' || k !== 'ta') return no(404, 'RESOURCE_NOT_FOUND', `There is no ${sub} for ${label.toLowerCase()}s`); if (method !== 'GET') return wrongMethod(); if (!o) return missing(); if (status('ta', o) !== 'ACTIVE') return no(409, 'CONFLICT', `Tabular artifact '${name}' is ${status('ta', o)}. Only an ACTIVE artifact shows its data.`);
      const t = build(o); if (t.e) return no(500, 'INTERNAL_ERROR', t.e); const names = t.columns.map(c => c.name); emit('tcr-data', { name, rg, cols: names }); return [200, { name, columns: names, data: Array.from({ length: Math.min(10, t.n) }, (_, i) => Object.fromEntries(names.map(c => [c, t.cols[c][i]]))) }]; }
    /* one object */
    if (method === 'GET') { if (!o) return missing(); const r = OUT[k](o, true, q); emit('tcr-get', { kind: k, name, rg, status: r.status, why: (o.res || {}).why || '' }); return [200, r]; }
    if (method === 'DELETE') { if (!o || o.gone) return missing(); const on = (l, x) => ['ACTIVE', 'PROCESSING'].includes(status(l, x)) && x.rg === rg;
      const users = k === 'dd' ? st().ta.filter(x => x.dataDestinationName === name && on('ta', x)) : k === 'ta' ? st().scm.filter(x => x.tabularArtifacts.some(a => a.name === name) && on('scm', x)) : [];
      if (users.length) return no(409, 'CONFLICT', `${label} '${name}' is in use by ${users.map(x => `'${x.name}'`).join(', ')}`);
      if (k === 'ta') { o.gone = Date.now(); setTimeout(() => { purge(); save(); }, 2100); } else st()[k] = st()[k].filter(x => x !== o); save(); emit('tcr-delete', { kind: k, name, rg }); return [k === 'ta' ? 202 : 204, '']; }
    if (method === 'PATCH' && k !== 'ta') { if (!o) return missing(); if (b.name != null || b.type != null) return invalid(`${b.name != null ? 'name' : 'type'} cannot be changed`); const can = k === 'dd' ? ['labels', 'description', 'config'] : KEEP.scm; const odd = Object.keys(b).find(x => !can.includes(x));
      if (odd) return invalid(`${odd} cannot be changed`); if (!Object.keys(b).length) return invalid(`The body needs at least one of ${can.join(', ')}`);
      const e = badLabels(b.labels) || (k === 'scm' ? badStrategy(b.contextSelectionStrategy) || (b.tabularArtifacts !== undefined ? badArtifacts(b.tabularArtifacts) : null) : null); if (e) return invalid(e);
      if (b.config) { const ok = STORE[o.type].patch; const x = Object.keys(b.config).find(c => !ok.includes(c)); if (x || !ok.length) return invalid(ok.length ? `config.${x} cannot be changed, only ${ok.join(' and ')}` : `The config of a destination of type ${o.type} cannot be changed`); }
      Object.assign(o, b, b.config ? { config: Object.assign({}, o.config, stored(o.type, b.config)) } : {}, { updated: new Date().toISOString() }); save(); emit('tcr-patch', { kind: k, name, rg, keys: Object.keys(b) }); return [204, '']; }
    if (method !== 'PUT') return wrongMethod();
    if (!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name) || name.length > K.max) return invalid(`The name of a ${label.toLowerCase()} has up to ${K.max} characters: lower-case letters, digits and hyphens, with a letter or digit at both ends`);
    const again = o && status(k, o) === 'ERROR'; if (o && !again) return no(409, 'CONFLICT', `${label} '${name}' already exists in resource group ${rg} (${status(k, o)})`);
    const e = CHECK[k](b); if (e) return invalid(e);
    const rec = Object.assign({ name, rg, created: again ? o.created : new Date().toISOString(), updated: new Date().toISOString(), put: Date.now() }, only(b, KEEP[k])); if (k === 'dd') { rec.config = stored(b.type, b.config); if (b.type === 'HDL') rec.config.host = b.config.host.trim().toLowerCase(); }
    if (again) st()[k][st()[k].indexOf(o)] = rec; else st()[k].push(rec);
    save(); setTimeout(() => settle(k, rec), K.work + 50);
    emit('tcr-put', Object.assign({ kind: k, name, rg, again }, k === 'dd' ? { type: b.type, host: b.config.host || b.config.bucket || '' } : k === 'ta' ? { path: b.path, def: b.csnMetadata.definition.definitionType, sel: b.csnMetadata.selectedColumns || null } : { artifacts: b.tabularArtifacts.map(a => a.name), strategy: b.contextSelectionStrategy || 'random' }));
    return [202, Object.assign({ name }, k === 'dd' && b.type === 'HDL' ? patterns(HDL.subjects(rg), q) : {}), { location: `/api/v1/tcr/${seg[0]}/${name}` }];
  };

  /* ================= for the orchestration and the practice checks ================= */
  TCR.context = (name, rg) => {
    const o = find('scm', name, rg); if (!o) return { code: 'CONTEXT_REGISTRY_ERROR', e: `Scenario configuration '${name}' was not found in resource group ${rg}` };
    const s = status('scm', o); if (s !== 'ACTIVE') return { code: 'CONTEXT_REGISTRY_ERROR', e: `Scenario configuration '${name}' is ${s}, not ACTIVE` };
    const parts = []; for (const a of o.tabularArtifacts) { const t = find('ta', a.name, rg); const r = t && !t.gone ? build(t) : { e: `Tabular artifact '${a.name}' was not found in resource group ${rg}` }; if (r.e) return { code: 'CONTEXT_SELECTOR_ERROR', e: r.e }; parts.push(r); }
    return { parts };
  };
  TCR.isNumber = isNumber;
  // the objects of a resource group with their state: [{ name, status, why, o }]
  TCR.list = (k, rg) => { purge(); return st()[k].filter(o => o.rg === rg).map(o => ({ name: o.name, status: status(k, o), why: (o.res || {}).why || '', o })); };
  TCR.states = (k, rg) => TCR.list(k, rg).map(x => x.status);
})();
