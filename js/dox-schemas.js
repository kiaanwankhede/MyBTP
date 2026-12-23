/* SAP Document AI REST API, practice version: the Schema API and the Template API (the other operations are in dox-api.js).
   They work on the schemas and templates of the basic UI and keep its rules (js/dai-schema.js): an active version cannot be
   changed, SAP's schemas cannot be changed or deleted, a schema that a template uses stays as it is. */
'use strict';
(function () {
  const X = window.DOXAPI; const DAI = window.DAI; const { op, ok, fail, missing, json, listIn, formOf, clientIn, oneOf, yes, page, orderBy, stamp, chain, at, trial, schemas, schemaId } = X;
  const TYPES = ['invoice', 'paymentAdvice', 'purchaseOrder', 'businessCard', 'custom']; const premium = c => ['premium_edition', 'embedded_edition', 'free'].includes(c.inst.plan);
  const inClient = (c, fn, id = c.q.clientId) => { clientIn(c, id); c.ev.client = id; return at(c, id, fn); };
  const text = (v, name) => { const t = String(v ?? ''); if (t.length > DAI.MAXD) throw fail(400, `${name}: use at most ${DAI.MAXD} characters (now ${t.length}).`); return t; };

  /* ======================= schemas ======================= */
  const changed = (s, v) => v.changed || v.at || v.created || s.created;
  const head = (s, v) => ({ id: schemaId(s), name: s.name, schemaDescription: DAI.descOf(s, v), documentType: s.doc, documentTypeDescription: s.docDesc || '', predefined: !!s.sap, state: v.status.toLowerCase(), created: stamp(v.created || s.created), updated: stamp(changed(s, v)) });
  const details = (s, v) => Object.assign(head(s, v), { version: String(v.v), headerFields: v.header.map(DAI.fieldJson), lineItemFields: v.line.map(DAI.fieldJson) });
  const named = (c, s, v) => Object.assign(c.ev, { id: schemaId(s), name: s.name }, v ? { version: v.v } : {});
  function schemaIn(c) { const s = schemas().find(x => [x.id, schemaId(x)].includes(c.p.schemaId)); if (!s) throw fail(404, `There is no schema with the ID ${c.p.schemaId} in the client ${c.q.clientId}.`); named(c, s); return s; }
  function versionIn(c) { const s = schemaIn(c); const v = s.versions.find(x => String(x.v) === c.p.version); if (!v) throw fail(404, `The schema ${s.name} has no version ${c.p.version}.`); named(c, s, v); return { s, v }; }
  const own = (s, what) => { if (s.sap) throw fail(400, `${s.name} is a schema of SAP and cannot be ${what}.`); };
  const quiet = (s, v) => { own(s, 'changed'); if (v.status === 'ACTIVE') throw fail(400, `Version ${v.v} of the schema ${s.name} is active. Deactivate it first.`); };
  const nameIn = (n, self) => { const t = String(n ?? '').trim(); const e = DAI.schemaNameErr(t, self); if (e) throw fail(400, `name "${t}": ${e}`); return t; };

  op('GET', '/schemas', c => inClient(c, () => {
    if (c.q.documentType) oneOf(c.q.documentType, TYPES, 'documentType'); const pre = c.q.predefined; if (pre) oneOf(pre.toLowerCase(), ['true', 'false'], 'predefined');
    const l = orderBy(c.q.order, schemas().filter(s => (!c.q.documentType || s.doc === c.q.documentType) && (!pre || yes(pre) === !!s.sap)), { name: s => s.name.toLowerCase(), created: s => s.created, updated: s => changed(s, DAI.latest(s)), documentType: s => s.doc, state: s => DAI.latest(s).status });
    c.ev.n = l.length; return ok(200, { schemas: page(c, l).map(s => head(s, DAI.latest(s))) });
  }));
  op('POST', '/schemas', c => {
    const b = json(c); const lost = ['clientId', 'name', 'documentType'].filter(k => b[k] == null || b[k] === ''); if (lost.length) throw missing(...lost); oneOf(b.documentType, TYPES, 'documentType');
    return inClient(c, () => {
      room(); const s = { id: guid(), name: nameIn(b.name), desc: text(b.schemaDescription, 'schemaDescription'), doc: b.documentType, docDesc: text(b.documentTypeDescription, 'documentTypeDescription'), ocr: 'Document', created: now(), versions: [{ v: 1, status: 'INACTIVE', header: [], line: [], cats: [], created: now() }] };
      DAI.store().schemas.push(s); named(c, s); c.ev.type = s.doc; return ok(201, { id: s.id, created: stamp(s.created) });
    }, b.clientId);
  });
  const room = () => { if (DAI.store().schemas.length >= 1000) throw fail(400, 'A client can have up to 1000 schemas.'); };
  // checks and removes schemas with all their versions
  function drop(list) { list.forEach(s => { own(s, 'deleted'); const n = DAI.tplsOf(s).length; if (n) throw fail(400, `${s.name} cannot be deleted: ${n === 1 ? 'a template uses' : `${n} templates use`} it. Delete ${n === 1 ? 'that template' : 'those templates'} first.`); }); const st = DAI.store(); st.schemas = st.schemas.filter(s => !list.includes(s)); }
  op('DELETE', '/schemas', c => inClient(c, () => { const ids = listIn(c).map(String); if (!ids.length) throw missing('value'); const l = schemas().filter(s => ids.includes(s.id) || ids.includes(schemaId(s))); drop(l); Object.assign(c.ev, { ids: l.map(s => s.id), names: l.map(s => s.name) }); return ok(200, { message: `${l.length} schema(s) deleted.` }); }));

  op('GET', '/schemas/capabilities', () => ok(200, { documentTypes: TYPES, state: ['active', 'inactive', 'draft'], setupTypes: [{ name: 'static', properties: ['type', 'priority', 'filter', 'properties'] }],
    formatting: [{ name: 'string', properties: [{ name: 'length', values: ['number'] }] }, { name: 'number', properties: [{ name: 'length', values: ['number'] }, { name: 'precision', values: ['number'] }, { name: 'thousandSeparator', values: ['.', ',', ' '] }, { name: 'decimalSeparator', values: ['.', ',', ' '] }] }, { name: 'date', properties: [{ name: 'dateformat', values: ['string'] }] }]
      .concat(DAI.DTYPES.filter(t => !['string', 'number', 'date'].includes(t)).map(t => ({ name: t, properties: t === 'list of values' ? [{ name: 'values', values: ['list'] }] : [] }))) }));

  op('POST', '/schemas/import', c => {
    clientIn(c, c.q.clientId); const f = formOf(c).file('file'); if (!f) throw missing('file'); c.ev.file = f.name; if (!/\.json$/i.test(f.name)) throw fail(415, `The file ${f.name || 'without a name'} is not a .json file.`);
    return chain(f.utf8(), t => inClient(c, () => {
      let j; try { j = JSON.parse(t); } catch (e) { throw fail(400, `The file ${f.name} is not valid JSON: ${e.message}`); } if (!j || !Array.isArray(j.versions) || !j.versions.length || !TYPES.includes(j.documentType)) throw fail(400, `The file ${f.name} is not an exported schema.`);
      room(); const name = nameIn(c.q.name || f.name.replace(/\.json$/i, '')); j.versions.forEach(v => { fieldsIn(c, v.headerFields, j.documentType, false); fieldsIn(c, v.lineItemFields, j.documentType, true); });
      const s = DAI.importSchemaJson(j, name); named(c, s); Object.assign(c.ev, { type: s.doc, versions: s.versions.length }); return ok(201, { id: s.id, created: stamp(s.created) });
    }));
  });
  op('PUT', '/schemas/{schemaId}', c => inClient(c, () => {
    const s = schemaIn(c); own(s, 'changed'); const b = json(c); const on = s.versions.find(v => v.status === 'ACTIVE'); if (on) throw fail(400, `Version ${on.v} of the schema ${s.name} is active. Deactivate it first.`); if (!['name', 'schemaDescription', 'documentTypeDescription'].some(k => b[k] != null)) throw missing('name');
    const name = b.name != null ? nameIn(b.name, s.id) : s.name; const desc = b.schemaDescription != null ? text(b.schemaDescription, 'schemaDescription') : s.desc; const docDesc = b.documentTypeDescription != null ? text(b.documentTypeDescription, 'documentTypeDescription') : s.docDesc;
    Object.assign(s, { name, desc, docDesc }); DAI.latest(s).changed = now(); named(c, s); return ok(201, { message: 'The schema was changed.' });
  }));
  op('GET', '/schemas/{schemaId}', c => inClient(c, () => { const s = schemaIn(c); return ok(200, details(s, DAI.latest(s))); }));
  // a new version starts with the fields of the latest active version
  op('POST', '/schemas/{schemaId}', c => inClient(c, () => {
    const s = schemaIn(c); own(s, 'changed'); const from = s.versions.filter(v => v.status === 'ACTIVE').pop(); if (!from) throw fail(400, `The schema ${s.name} has no active version. A new version starts from the latest active one.`); if (s.versions.length >= DAI.MAXVER) throw fail(400, `A schema can have up to ${DAI.MAXVER} versions.`);
    const v = DAI.newVersion(s, from); named(c, s, v); return ok(201, { id: s.id, version: String(v.v), created: stamp(v.created) });
  }));
  op('GET', '/schemas/{schemaId}/versions', c => inClient(c, () => { const s = schemaIn(c); return ok(200, { schemas: s.versions.map(v => Object.assign(head(s, v), { version: String(v.v) })) }); }));
  op('DELETE', '/schemas/{schemaId}/versions', c => inClient(c, () => {
    const s = schemaIn(c); own(s, 'deleted'); const l = json(c).version; if (l != null && !Array.isArray(l)) throw fail(400, 'Send the versions as a list: {"version": ["2"]}'); if (!l || !l.length) { drop([s]); return ok(201, { message: `The schema ${s.name} was deleted with all versions.` }); }
    const vs = l.map(n => { const v = s.versions.find(x => String(x.v) === String(n)); if (!v) throw fail(404, `The schema ${s.name} has no version ${n}.`); if (v.v === 1) throw fail(400, 'Version 1 cannot be deleted on its own. Delete the schema instead.'); if (v.status === 'ACTIVE') throw fail(400, `Version ${n} of the schema ${s.name} is active. Deactivate it first.`); return v; });
    vs.forEach(v => DAI.dropVersion(s, v)); c.ev.versions = l.map(Number); return ok(201, { message: `${vs.length} version(s) deleted.` });
  }));
  op('GET', '/schemas/{schemaId}/versions/{version}', c => inClient(c, () => { const { s, v } = versionIn(c); return ok(200, details(s, v)); }));
  op('PUT', '/schemas/{schemaId}/versions/{version}', c => inClient(c, () => { const { s, v } = versionIn(c); quiet(s, v); const b = json(c); if (b.schemaDescription == null) throw missing('schemaDescription'); v.desc = text(b.schemaDescription, 'schemaDescription'); v.changed = now(); return ok(201, { message: 'The schema version was changed.' }); }));

  // the fields of a request in the format of the basic UI, or a refusal that names the field
  function fieldsIn(c, list, doc, line) {
    if (list == null) return []; const kind = line ? 'lineItemFields' : 'headerFields'; if (!Array.isArray(list)) throw fail(400, `${kind} must be a list`); const out = [];
    list.forEach((j, i) => {
      if (!j || typeof j !== 'object') throw fail(400, `${kind}[${i}] must be an object`); const f = DAI.fieldFrom(j); f.name = f.name.trim(); const no = m => fail(400, `${kind}: ${f.name || `field ${i + 1}`}: ${m}`);
      const e = Object.values(DAI.fieldErr(f, out))[0]; if (e) throw no(e); if (!DAI.DTYPES.includes(f.type)) throw no(`formattingType "${f.type}" is not known. Use ${DAI.DTYPES.join(', ')}.`); if (!['auto', 'manual', 'default'].includes(f.setup)) throw no(`setup.type must be auto or manual, not "${f.setup}".`);
      if (f.ext && !DAI.extList(doc, line ? 'line' : 'header').some(x => x[0] === f.ext)) throw no(doc === 'custom' ? 'a custom document type has no default extractors.' : `there is no default extractor ${f.ext} for ${doc}.`); if (f.setup === 'auto' && !f.ext && !premium(c)) throw no('setup type auto without a default extractor needs the premium edition.');
      if (f.type === 'list of values' && !premium(c)) throw no('a list of values needs the premium edition.'); out.push(f);
    });
    return out;
  }
  // fields that the version has already are replaced, the others are added
  op('POST', '/schemas/{schemaId}/versions/{version}/fields', c => inClient(c, () => {
    const { s, v } = versionIn(c); quiet(s, v); const b = json(c); if (b.headerFields == null && b.lineItemFields == null) throw missing('headerFields', 'lineItemFields');
    const h = fieldsIn(c, b.headerFields, s.doc, false); const l = fieldsIn(c, b.lineItemFields, s.doc, true); if (!h.length && !l.length) throw missing('headerFields', 'lineItemFields');
    const put = (at0, list) => list.forEach(f => { const i = at0.findIndex(x => x.name === f.name); if (i < 0) at0.push(f); else at0[i] = Object.assign(f, { id: at0[i].id, cat: f.cat || at0[i].cat }); }); const count = (a, b2) => new Set(a.concat(b2).map(f => f.name)).size; if (count(v.header, h) + count(v.line, l) > 500) throw fail(400, 'A schema version can have up to 500 fields.');
    put(v.header, h); put(v.line, l); v.status = 'DRAFT'; v.changed = now(); Object.assign(c.ev, { header: h.map(f => f.name), line: l.map(f => f.name), described: h.concat(l).filter(f => f.desc).length }); return ok(201, { message: `${h.length + l.length} field(s) saved.` });
  }));
  op('POST', '/schemas/{schemaId}/versions/{version}/activate', c => inClient(c, () => { const { s, v } = versionIn(c); if (!v.header.length && !v.line.length) throw fail(400, `Version ${v.v} of the schema ${s.name} has no fields. Add fields first.`); if (v.status !== 'ACTIVE') Object.assign(v, { status: 'ACTIVE', at: now(), changed: now() }); return ok(201, { message: 'The schema version is active.' }); }));
  op('POST', '/schemas/{schemaId}/versions/{version}/deactivate', c => inClient(c, () => {
    const { s, v } = versionIn(c); own(s, 'deactivated'); const l = DAI.tplsOf(s); if (l.length) throw fail(400, `${s.name} cannot be deactivated: the template ${l[0].name} uses it.`); if (v.status === 'ACTIVE') Object.assign(v, { status: 'INACTIVE', changed: now() }); return ok(201, { message: 'The schema version is inactive.' });
  }));
  op('GET', '/schemas/{schemaId}/versions/{version}/export', c => inClient(c, () => { const { s, v } = versionIn(c); return ok(200, Object.assign(DAI.schemaJson(s, v.v), { id: schemaId(s) }), { 'content-type': 'application/json', 'content-disposition': `attachment; filename="${s.name}.json"` }); }));

  /* ======================= templates ======================= */
  const HOW = { template: 'Template with AI', templateOnly: 'Template Only', schema: 'AI Only' }; const howOf = m => Object.keys(HOW).find(k => HOW[k] === m) || 'template';
  const sampleOf = a => DAI.doc(a.id) || a.snap; const state = t => (!t.docs.length ? 'NO_SAMPLES' : Object.keys(t.anchors || {}).length ? 'READY' : 'NO_ANNOTATIONS');
  function show(t, client, o) {
    const v = DAI.ver(DAI.schema(t.schema), t.ver || 1); const brief = l => l.map(f => ({ name: f.name, label: f.label || f.name, type: f.type })); const first = t.docs.map(sampleOf).find(Boolean);
    return Object.assign({ id: t.id, schemaId: schemaId(DAI.schema(t.schema)), schemaVersion: String(t.ver || 1), name: t.name, description: t.desc || '', language: first ? X.language(first) : null, documentType: t.doc, clientId: client, status: state(t), isActive: t.status === 'ACTIVE', creationDate: stamp(t.created), lastUpdatedDate: stamp(t.changed || t.at || t.created) }, o.name ? { schemaName: DAI.schema(t.schema).name } : {},
      { documentAssociations: t.docs.map(a => ({ id: a.id })), extraction: Object.assign({}, o.header ? { headerFields: brief(v.header) } : {}, o.line ? { lineItemFields: brief(v.line) } : {}) });
  }
  const templateIn = c => { const t = DAI.template(c.p.template_id); if (!t) throw fail(404, `There is no template with the ID ${c.p.template_id} in the client ${c.q.clientId}.`); Object.assign(c.ev, { id: t.id, name: t.name, schema: DAI.schema(t.schema).name }); return t; };
  const idle = t => { if (t.status === 'ACTIVE') throw fail(400, `The template ${t.name} is active. Deactivate it first.`); };
  const tplName = (n, self) => { const e = DAI.tplNameErr(String(n ?? ''), self); if (e) throw fail(400, `name "${n}": ${e}`); return String(n).trim(); };

  op('POST', '/templates', c => {
    const b = json(c); if (!b.clientId) throw missing('clientId');
    return inClient(c, () => {
      const st = DAI.store(); const old = b.id ? DAI.template(String(b.id)) : null; const lost = old ? [] : ['name', 'schemaId'].filter(k => !b[k]); if (lost.length) throw missing(...lost); if (old) idle(old); if (b.id && !/^[\w.,&$#~-]+$/.test(b.id)) throw fail(400, `The id "${b.id}" is not valid. Use only letters, digits and the characters _ - . , & $ # ~.`);
      const s = b.schemaId ? schemas().find(x => [x.id, schemaId(x)].includes(String(b.schemaId))) : DAI.schema(old.schema); if (!s) throw fail(422, `There is no schema ${b.schemaId} in the client ${b.clientId}.`); const no = b.schemaVersion == null || b.schemaVersion === '' ? (old && old.schema === s.id ? String(old.ver) : '1') : String(b.schemaVersion);
      const v = s.versions.find(x => String(x.v) === no); if (!v) throw fail(422, `The schema ${s.name} has no version ${no}.`); if (v.status !== 'ACTIVE') throw fail(400, `Version ${no} of the schema ${s.name} is not active. Activate it first.`); const name = b.name != null || !old ? tplName(b.name, old && old.id) : old.name; let t = old;
      if (old) { if (old.schema !== s.id && s.doc !== old.doc) throw fail(400, `The template is made for the documentType ${old.doc}, the schema ${s.name} is made for ${s.doc}.`); if (old.schema !== s.id || old.ver !== v.v) DAI.moveTpl(old, s, v); Object.assign(old, { name, desc: b.description != null ? text(b.description, 'description') : old.desc, changed: now() }); } else {
        if (trial(c) && st.templates.length >= 3) throw fail(400, 'The free plan allows 3 templates.'); if (DAI.tplsOf(s).length >= 1000) throw fail(400, 'A schema can have up to 1000 templates.');
        t = DAI.newTpl(Object.assign({ name, desc: text(b.description, 'description'), doc: s.doc, schema: s.id, ver: v.v }, b.id ? { id: String(b.id) } : {})); st.templates.unshift(t);
      }
      Object.assign(c.ev, { id: t.id, name: t.name, schema: s.name, version: v.v, fresh: !old }); return ok(201, { id: t.id });
    }, b.clientId);
  });
  op('GET', '/templates', c => inClient(c, () => {
    const l = orderBy(c.q.order, DAI.store().templates.filter(t => !c.q.schemaId || [t.schema, schemaId(DAI.schema(t.schema))].includes(c.q.schemaId)), { name: t => t.name.toLowerCase(), creationDate: t => t.created, lastUpdatedDate: t => t.changed || t.at || t.created, documentType: t => t.doc });
    c.ev.n = l.length; return ok(200, { results: page(c, l).map(t => show(t, c.q.clientId, { header: yes(c.q.includeHeader), line: yes(c.q.includeLineItems) })) });
  }));
  op('GET', '/templates/{template_id}', c => inClient(c, () => ok(200, show(templateIn(c), c.q.clientId, { header: 1, line: 1, name: 1 }))));
  op('DELETE', '/templates/{template_id}', c => inClient(c, () => { const t = templateIn(c); idle(t); DAI.dropTpl(t); return ok(200, { message: 'The template was deleted.' }); }));
  op('POST', '/templates/{template_id}/activate', c => inClient(c, () => {
    const t = templateIn(c); if (t.status !== 'ACTIVE') { if (!t.docs.length) throw fail(400, `The template ${t.name} has no sample document. Associate a document first.`); if (!DAI.tplReady(t)) throw fail(400, `The sample documents of the template ${t.name} are still being prepared. Try again in a moment.`); DAI.learnTemplate(t); Object.assign(t, { status: 'ACTIVE', at: now(), changed: now() }); }
    return ok(200, { message: 'The template is active.' });
  }));
  op('POST', '/templates/{template_id}/deactivate', c => inClient(c, () => { const t = templateIn(c); if (t.status === 'ACTIVE') Object.assign(t, { status: 'DRAFT', changed: now() }); return ok(200, { message: 'The template is inactive.' }); }));
  const docIn = c => { const d = DAI.doc(c.p.document_id); if (!d) throw fail(404, `There is no document with the ID ${c.p.document_id} in the client ${c.q.clientId}.`); return d; };
  op('POST', '/templates/{template_id}/documents/{document_id}', c => inClient(c, () => {
    const t = templateIn(c); idle(t); const d = docIn(c); c.ev.doc = d.id; c.ev.file = d.name; if (t.docs.some(a => a.id === d.id)) return ok(200, { message: 'The document belongs to the template already.' }); if (t.docs.length >= 5) throw fail(400, 'A template can have up to 5 sample documents.');
    if (d.schema !== t.schema) throw fail(400, `The document ${d.name} was read with the schema ${(DAI.schema(d.schema) || { name: '?' }).name}, the template uses ${DAI.schema(t.schema).name}.`); if (c.q.validateDocumentStatus == null || yes(c.q.validateDocumentStatus) ? !['DONE', 'CONFIRMED'].includes(d.status) : d.status === 'FAILED') throw fail(400, `The document ${d.name} has the status ${d.status}. It needs the status DONE or CONFIRMED.`);
    DAI.associate(t, d); t.changed = now(); return ok(200, { message: 'The document is now a sample of the template.' });
  }));
  op('DELETE', '/templates/{template_id}/documents/{document_id}', c => inClient(c, () => { const t = templateIn(c); idle(t); const i = t.docs.findIndex(a => a.id === c.p.document_id); if (i < 0) throw fail(404, `The document ${c.p.document_id} is not a sample of the template ${t.name}.`); t.docs.splice(i, 1); DAI.learnTemplate(t); t.changed = now(); c.ev.doc = c.p.document_id; return ok(200, { message: 'The document is no longer a sample of the template.' }); }));

  // fixed values and the extraction method of single fields
  op('POST', '/templates/{template_id}/metadata', c => inClient(c, () => {
    const t = templateIn(c); idle(t); const l = listIn(c, 'metadata'); if (!l.length) throw missing('metadata'); const v = DAI.ver(DAI.schema(t.schema), t.ver || 1); const set = l.map((m, i) => {
      if (!m || !m.name) throw missing(`metadata[${i}].name`); const line = yes(m.isLineItemField); const f = (line ? v.line : v.header).find(x => x.name === m.name); if (!f) throw fail(400, `The schema of the template has no ${line ? 'line item' : 'header'} field ${m.name}.`); if (m.extraction != null) oneOf(m.extraction, Object.keys(HOW), `${m.name}: extraction`); return [f, m];
    });
    set.forEach(([f, m]) => { const x = t.fields[f.id] = t.fields[f.id] || {}; x.fixed = m.value == null ? '' : String(m.value); if (m.extraction != null) x.method = HOW[m.extraction]; }); t.changed = now(); c.ev.fields = l.map(m => m.name); return ok(201, { id: guid() });
  }));
  op('GET', '/templates/{template_id}/metadata', c => inClient(c, () => { const t = templateIn(c); const v = DAI.ver(DAI.schema(t.schema), t.ver || 1); const of = (l, line) => l.filter(f => t.fields[f.id] && (t.fields[f.id].fixed || t.fields[f.id].method)).map(f => ({ name: f.name, value: t.fields[f.id].fixed || null, extraction: howOf(t.fields[f.id].method), isLineItemField: String(line) })); return ok(200, { metadata: of(v.header, false).concat(of(v.line, true)) }); }));
  op('GET', '/templates/{template_id}/export', c => inClient(c, () => { const t = templateIn(c); return ok(200, DAI.zipBytes(DAI.tplFiles(t)), { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${t.name}.zip"` }); }));
  op('POST', '/templates/import', c => {
    clientIn(c, c.q.clientId); const f = formOf(c).file('file'); if (!f) throw missing('file'); c.ev.file = f.name; if (!/\.zip$/i.test(f.name)) throw fail(415, `The file ${f.name || 'without a name'} is not a .zip file.`);
    return DAI.unzip(f.blob()).catch(() => { throw fail(400, `The file ${f.name} is not an exported template.`); }).then(z => inClient(c, () => { const t = DAI.importTplFiles(z); if (typeof t === 'string') throw fail(400, t); Object.assign(c.ev, { id: t.id, name: t.name }); return ok(201, { id: t.id }); }));
  });
})();
