/* SAP Document AI basic UI: Schema Configuration and Template features.
   Screens follow the SAP tutorials "Create a Schema" and "Create a Template" for the basic UI and SAP Help
   (Create Schema, Edit Schema, Create Copy, Add Data Fields, Setup Types, List of Values, Schema Field Categories,
   Activate/Deactivate, Export/Import, Delete, Schema Versions, Add Template, Add Documents, Edit, Export/Import, Delete Template). */
'use strict';
(function () {
  const DAI = window.DAI; const H = DAI.H; const I = DAI.I; const ib = DAI.ib; const t = DAI.t; const U = DAI.ui;
  const longDay = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const clone = o => JSON.parse(JSON.stringify(o));
  const stc = s => `<span class="dai-sst dai-sst-${String(s).toLowerCase()}">${s}</span>`;
  // names of schemas, templates and fields (SAP Help, Technical Constraints)
  const NAME_RE = /^[\w.,&$#~-]+$/; const NAME_ERR = 'Use only letters, digits and the characters _ - . , & $ # ~ (no spaces)';
  const MAXL = 200; const MAXD = 500; const tooLong = (v, n) => (String(v || '').length > n ? `Use at most ${n} characters (now ${String(v).length})` : '');

  // what is wrong with a data field: the messages for name, label, desc and lov (New Field panel and REST API)
  DAI.fieldErr = (f, list) => {
    const err = {}; if (!f.name) err.name = 'Enter a value'; else if (!NAME_RE.test(f.name)) err.name = NAME_ERR; else if (list.some(x => x.name === f.name && x.id !== f.id)) err.name = 'A field with this name already exists';
    if (tooLong(f.label, MAXL)) err.label = tooLong(f.label, MAXL); if (tooLong(f.desc, MAXD)) err.desc = tooLong(f.desc, MAXD);
    if (f.type === 'list of values') { const l = f.lov.filter(x => x.v); const bad = l.find(x => tooLong(x.l, MAXL) || tooLong(x.d, MAXD)); const twice = l.find((x, i) => l.findIndex(y => y.v === x.v) !== i); if (!l.length) err.lov = 'Add at least one value'; else if (l.length > 100) err.lov = 'A list can have at most 100 values'; else if (twice) err.lov = `The list has the value ${twice.v} twice`; else if (bad) err.lov = `${bad.v}: ${tooLong(bad.l, MAXL) || tooLong(bad.d, MAXD)}`; }
    return err;
  };
  DAI.MAXD = MAXD; DAI.MAXVER = 20;

  /* ---------- JSON export / import ---------- */
  DAI.fieldJson = f => Object.assign({ name: f.name, label: f.label || '', description: f.desc || '', defaultExtractor: f.ext ? { fieldName: f.ext } : {}, setupType: 'static', setupTypeVersion: f.setup === 'default' ? '1.0.0' : '2.0.0', setup: f.setup === 'default' ? {} : { type: f.setup, priority: 1 },
    formattingType: f.type, formatting: f.type === 'list of values' ? { values: (f.lov || []).map(x => ({ name: x.v, label: x.l || '', description: x.d || '' })) } : {}, formattingTypeVersion: '1.0.0' }, f.cat ? { category: f.cat } : {});
  // also reads the files that older versions of this practice site exported
  DAI.fieldFrom = j => { const x = j.setup || {}; const e = j.defaultExtractor || x.defaultExtractor || {}; const l = (j.formatting && j.formatting.values) || j.listOfValues || [];
    return { id: uid('f'), name: String(j.name || ''), label: j.label || '', desc: j.description || '', type: j.formattingType || 'string', setup: x.type || (j.setupType && j.setupType !== 'static' ? j.setupType : j.setupTypeVersion === '1.0.0' ? 'default' : 'auto'), ext: e.fieldName || '', cat: j.category || '', lov: l.map(z => ({ v: z.name || z.v || '', l: z.label || z.l || '', d: z.description || z.d || '' })) }; };
  DAI.schemaJson = (s, v) => {
    if (!s) return {}; const vs = v ? [DAI.ver(s, v)] : s.versions;
    const fj = DAI.fieldJson; const desc = v ? DAI.descOf(s, vs[0]) : s.desc;
    return { id: s.id, name: s.name, description: desc, documentType: s.doc, schemaDescription: desc, ocrEngineType: s.ocr, predefined: !!s.sap, versions: vs.map(x => Object.assign({ version: String(x.v), state: x.status.toLowerCase() }, !v && x.desc != null ? { schemaDescription: x.desc } : {}, { headerFields: x.header.map(fj), lineItemFields: x.line.map(fj), categories: x.cats })) };
  };
  DAI.importSchemaJson = (j, name) => {
    const st = DAI.store(); const fl = l => (l || []).map(DAI.fieldFrom);
    const s = { id: guid(), name: name || j.name, doc: j.documentType || 'custom', desc: j.description || '', ocr: j.ocrEngineType || 'Document', created: now(), versions: (j.versions || [{}]).map((x, i) => Object.assign({ v: i + 1, status: 'INACTIVE', header: fl(x.headerFields), line: fl(x.lineItemFields), cats: x.categories || [], created: now() }, x.schemaDescription != null ? { desc: x.schemaDescription } : {})) };
    st.schemas.push(s); return s;
  };
  // settings of a template's fields with the names of the fields, because their ids change with an import
  const namedFields = tp => { const v = DAI.ver(DAI.schema(tp.schema), tp.ver || 1); return Object.fromEntries(Object.entries(tp.fields || {}).map(([id, c]) => { const h = v && v.header.find(f => f.id === id); const l = v && v.line.find(f => f.id === id); return [id, Object.assign({}, h || l ? { name: (h || l).name } : {}, l ? { line: true } : {}, c)]; })); };
  DAI.templateJson = tp => ({ id: tp.id, name: tp.name, description: tp.desc, documentType: tp.doc, schemaId: tp.schema, schemaVersion: String(tp.ver || 1), status: tp.status.toLowerCase(), created: tp.created, fields: namedFields(tp), layoutAnchors: tp.anchors, associatedDocuments: (tp.docs || []).map(a => ({ id: a.id, fileName: a.name })) });

  /* ======================= Schema Configuration ======================= */
  function sFiltered() {
    const q = (U.q.sch || '').toLowerCase(); const f = U.filt.sch || {}; const so = U.sort.sch;
    let l = DAI.allSchemas().filter(s => (s.name + ' ' + s.desc).toLowerCase().includes(q) && (!(f.type || []).length || f.type.includes(s.doc)) && (!(f.status || []).length || f.status.includes(DAI.latest(s).status)) && (!f.sap || f.sap === 'all' || (f.sap === 'yes') === !!s.sap));
    if (so) l = l.slice().sort((a, b) => (a[so.by] < b[so.by] ? -1 : a[so.by] > b[so.by] ? 1 : 0) * (so.desc ? -1 : 1));
    else l = DAI.store().schemas.slice().reverse().concat(l.filter(s => s.sap)).filter(s => l.includes(s));
    return l;
  }
  function sToolbar(narrow) {
    const sel = Object.keys(U.sel.sch || {}).filter(k => U.sel.sch[k]); const list = DAI.allSchemas().filter(s => sel.includes(s.id));
    return `<div class="dai-tb"><ui5-input id="daiSchQ" class="dai-search" placeholder="${t('Search')}" value="${esc(U.q.sch || '')}" show-clear-icon data-inp="${cb(el => { U.q.sch = el.value; const tb = $('#daiSchRows'); if (tb) { tb.innerHTML = sRows(tb.dataset.narrow === '1', tb.dataset.open); sWire(); } })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-button design="Emphasized" id="daiSchCreate" data-cb="${cb(createSchema)}">${t('Create')}</ui5-button>
      <ui5-button design="Transparent" id="daiSchDel" ${list.length && !list.some(s => s.sap) ? '' : 'disabled'} data-cb="${cb(() => delSchemas(list))}">${t('Delete')}</ui5-button>
      ${narrow ? ib('overflow', 'More', el => showMenu(el, [{ label: 'Sort', icon: 'sort', fn: sSort }, { label: 'Filter', icon: 'filter', fn: sFilter }, { label: 'Import Schema', icon: 'upload', fn: importSchema }])) : `${ib('sort', 'Sort', sSort, 'id="daiSchSort"')}${ib('filter', 'Filter', sFilter, 'id="daiSchFilter"')}${ib('upload', 'Import Schema', importSchema, 'id="daiSchImport"')}`}</div>`;
  }
  function sRows(narrow, openId) {
    const l = sFiltered(); const sel = U.sel.sch || (U.sel.sch = {});
    if (!l.length) return `<tr><td colspan="7" class="dai-nodata">No data</td></tr>`;
    return l.map(s => { const lv = DAI.latest(s);
      if (narrow) return `<tr class="dai-row ${openId === s.id ? 'on' : ''}" data-id="${s.id}"><td class="dai-ck"><ui5-checkbox data-chk="${s.id}" ${sel[s.id] ? 'checked' : ''}></ui5-checkbox></td><td><b class="dai-dn">${esc(s.name)}</b><div class="dai-kv"><span>${t('Document Type')}:</span> ${esc(DAI.typeName(s.doc))}</div><div class="dai-kv"><span>SAP Schema:</span> ${s.sap ? 'YES' : 'NO'}</div><div class="dai-kv"><span>Status:</span> ${stc(lv.status)}</div>${s.versions.length > 1 ? `<div class="dai-kv"><span>Versions:</span> ${s.versions.length} (latest: ${lv.v})</div>` : ''}</td><td class="dai-chev">${I('slim-arrow-right')}</td></tr>`;
      return `<tr class="dai-row ${openId === s.id ? 'on' : ''}" data-id="${s.id}"><td class="dai-ck"><ui5-checkbox data-chk="${s.id}" ${sel[s.id] ? 'checked' : ''}></ui5-checkbox></td><td><b class="dai-dn">${esc(s.name)}</b></td><td>${esc(DAI.typeName(s.doc))}</td><td>${esc(s.desc)}</td><td class="c">${s.sap ? 'YES' : 'NO'}</td><td>${stc(lv.status)}</td><td class="dai-act">${ib('copy', 'Copy', () => copySchema(s), `data-copy="${s.id}"`)}</td><td class="dai-chev">${I('slim-arrow-right')}</td></tr>`; }).join('');
  }
  function sWire() {
    $$('#daiSchRows ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { U.sel.sch[c.dataset.chk] = c.checked; render(); }));
    $$('#daiSchRows .dai-row').forEach(r => r.addEventListener('click', e => { if (e.composedPath().some(n => n.tagName === 'UI5-CHECKBOX' || n.tagName === 'UI5-BUTTON' || (n.classList && n.classList.contains('dai-ck')))) return; go(H('schemas', r.dataset.id)); }));
    const all = $('#daiSchAll'); if (all) all.addEventListener('change', () => { sFiltered().forEach(s => { U.sel.sch[s.id] = all.checked; }); render(); });
  }
  function sList(narrow, openId) {
    const l = sFiltered(); const sel = U.sel.sch || {};
    return `<section class="dai-col dai-list ${narrow ? 'narrow' : ''}"><div class="dai-dh"><h1>${t('Schemas')} (${DAI.allSchemas().length})</h1></div><div class="dai-lbody">
      ${U.sapStripClosed ? '' : `<ui5-message-strip design="Information" class="dai-strip" id="daiSapStrip">You cannot delete SAP schemas.</ui5-message-strip>`}${sToolbar(narrow)}
      <table class="dai-tbl"><thead><tr><th class="dai-ck"><ui5-checkbox id="daiSchAll" ${l.length && l.every(s => sel[s.id]) ? 'checked' : ''}></ui5-checkbox></th><th>${t('Schema Name')}</th>${narrow ? '' : `<th>${t('Document Type')}</th><th>${t('Description')}</th><th class="c">SAP<br>Schema</th><th>${t('Status')}</th><th></th>`}<th></th></tr></thead><tbody id="daiSchRows" data-narrow="${narrow ? 1 : 0}" data-open="${openId || ''}">${sRows(narrow, openId)}</tbody></table></div></section>`;
  }
  function sSort() { const so = U.sort.sch || { by: 'name', desc: false }; form({ title: 'Sort', size: 'sm', fields: [{ name: 'd', label: 'Sort Order', type: 'radio', value: so.desc ? 'd' : 'a', options: [{ v: 'a', l: 'Ascending' }, { v: 'd', l: 'Descending' }] }, { name: 'by', label: 'Sort By', type: 'radio', value: so.by, options: [{ v: 'name', l: 'Schema Name' }, { v: 'doc', l: 'Document Type' }, { v: 'created', l: 'Creation Date' }] }], submit: 'OK', onSubmit: v => { U.sort.sch = { by: v.by, desc: v.d === 'd' }; render(); } }); }
  function sFilter() { const f = U.filt.sch || {}; form({ title: 'Filter', size: 'sm', fields: [{ name: 'type', label: 'Document Type', type: 'checks', value: f.type || [], options: DAI.TYPES.map(([v, l]) => ({ v, l })) }, { name: 'status', label: 'Status', type: 'checks', value: f.status || [], options: ['ACTIVE', 'INACTIVE', 'DRAFT'] }, { name: 'sap', label: 'SAP Schema', type: 'radio', value: f.sap || 'all', options: [{ v: 'all', l: 'All' }, { v: 'yes', l: 'YES' }, { v: 'no', l: 'NO' }] }], submit: 'OK', onSubmit: v => { U.filt.sch = v; render(); } }); }
  const nameOk = (n, self) => !NAME_RE.test(n) ? NAME_ERR : DAI.allSchemas().some(s => s.name === n && s.id !== self) ? 'A schema with this name already exists' : /^SAP_/i.test(n) ? 'Names starting with SAP_ are reserved for SAP schemas' : ''; DAI.schemaNameErr = nameOk;
  function createSchema() {
    form({ title: 'Create New Schema', size: 'sm', cls: 'dai-frm', fields: [{ name: 'name', label: 'Name', req: true, validate: v => nameOk(v) }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, max: MAXD, hint: DAI.premium() ? 'With generative AI extraction the description is part of the prompt for document processing.' : '' },
      { name: 'doc', label: 'Document Type', type: 'select', req: true, value: 'custom', placeholder: false, options: DAI.TYPES.map(([v, l]) => ({ v, l })) },
      { name: 'ocr', label: 'OCR Engine Type', type: 'select', req: true, value: 'Document', placeholder: false, options: [{ v: 'Document', l: 'Document' }, { v: 'Scene Text', l: 'Scene Text' }], show: v => v.doc === 'custom', hint: 'Scene Text extracts text from images (photos); its results appear only in the API, and you can\'t add data fields.' }],
      submit: 'Create', onSubmit: v => { const s = { id: guid(), name: v.name.trim(), desc: v.desc, doc: v.doc, ocr: v.doc === 'custom' ? v.ocr : 'Document', created: now(), versions: [{ v: 1, status: 'INACTIVE', header: [], line: [], cats: [], created: now() }] }; DAI.store().schemas.push(s); go(H('schemas', s.id)); commit('Schema created'); } });
  }
  function copySchema(s, ver) {
    const src = ver || DAI.latest(s);
    form({ title: 'Copy Schema', size: 'sm', cls: 'dai-frm', fields: [{ name: 'name', label: 'Name', req: true, value: s.name + '_copy', validate: v => nameOk(v) }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, max: MAXD, value: s.desc }], submit: 'Copy',
      onSubmit: v => { const re = l => l.map(f => Object.assign(clone(f), { id: uid('f') })); const n = { id: guid(), name: v.name.trim(), desc: v.desc, doc: s.doc, ocr: s.ocr, created: now(), versions: [{ v: 1, status: 'INACTIVE', header: re(src.header), line: re(src.line), cats: clone(src.cats || []), created: now() }] }; DAI.store().schemas.push(n); go(H('schemas', n.id)); commit('Schema copied'); } });
  }
  const tplsOf = DAI.tplsOf = s => DAI.store().templates.filter(tp => tp.schema === s.id);
  function delSchemas(list) {
    if (list.some(s => s.sap)) { toast("You can't delete SAP schemas"); return; }
    const act = list.filter(s => s.versions.some(v => v.status === 'ACTIVE')); const used = list.filter(s => tplsOf(s).length);
    if (used.length) { infoDlg('Delete', `<p>You can't delete ${used.map(s => `<b>${esc(s.name)}</b>`).join(', ')}: templates are based on ${used.length > 1 ? 'them' : 'it'}. Deactivate and delete those templates first.</p>`, 'sm'); return; }
    form({ title: 'Delete', size: 'sm', html: `<p style="margin:0">Delete ${list.length === 1 ? `the schema <b>${esc(list[0].name)}</b>` : `${list.length} schemas`}? Deleting version 1 also deletes all other versions.${act.length ? ` <b>${act.map(s => esc(s.name)).join(', ')}</b> ${act.length > 1 ? 'have' : 'has'} active versions; choose Yes to force the deletion.` : ''}</p>`, submit: 'Yes', danger: true,
      onSubmit: () => { const st = DAI.store(); const ids = new Set(list.map(s => s.id)); st.schemas = st.schemas.filter(s => !ids.has(s.id)); ids.forEach(id => delete U.sel.sch[id]); if (ids.has(CTX.parts[1])) go(H('schemas')); commit(list.length > 1 ? `${list.length} schemas deleted` : 'Schema deleted'); } });
  }
  function importSchema() {
    DAI.pickFile('.json,application/json', f => { if (!f) return; const r = new FileReader(); r.onload = () => {
      let j; try { j = JSON.parse(r.result); } catch (e) { toast('The file is not a valid schema JSON file'); return; } if (!j.name || !j.versions) { toast('The file is not a schema export of SAP Document AI'); return; }
      const done = n => { const s = DAI.importSchemaJson(j, n); go(H('schemas', s.id)); commit(`Schema ${s.name} imported`); };
      const sameId = DAI.allSchemas().find(s => s.id === j.id); const sameName = DAI.allSchemas().find(s => s.name === j.name);
      const nameStep = () => sameName ? form({ title: 'Import Schema', size: 'sm', cls: 'dai-frm', intro: `This client already has a schema named <b>${esc(j.name)}</b>.`, fields: [{ name: 'how', label: 'Action', type: 'radio', value: 'auto', options: [{ v: 'auto', l: 'Rename the schema automatically' }, { v: 'edit', l: 'Edit the schema name' }] }, { name: 'n', label: 'Name', value: j.name + '_1', show: v => v.how === 'edit', validate: (x, v) => v.how === 'edit' ? nameOk(x) : '' }], submit: 'Import',
        onSubmit: v => { let n = v.n; if (v.how === 'auto') { let i = 1; while (DAI.allSchemas().some(s => s.name === j.name + '_' + i)) i++; n = j.name + '_' + i; } done(n); } }) : done(j.name);
      if (sameId) confirmDlg('Import Schema', `A schema with the same ID (<span class="mono">${esc(j.id)}</span>) already exists in this client. Create a new schema from the file?`, nameStep, 'Create New Schema'); else nameStep();
    }; r.readAsText(f); });
  }

  /* ---------- schema details ---------- */
  function sDetail(s, ctx) {
    const v = DAI.ver(s, ctx.q.v || DAI.latest(s).v); const editable = !s.sap && v.status !== 'ACTIVE'; const latestActive = s.versions.filter(x => x.status === 'ACTIVE').pop();
    const cats = S.dai.ui.cats; const tab = U.schTab || 'h'; const full = U.schFull;
    const fields = v.header.length + v.line.length; const noFields = s.doc === 'custom' && s.ocr === 'Scene Text';
    const act = s.sap ? '' : v.status === 'ACTIVE' ? `<ui5-button design="Emphasized" id="daiSchDeact" data-cb="${cb(() => deactivate(s, v))}">Deactivate</ui5-button>` : `<ui5-button design="Emphasized" id="daiSchAct" ${fields ? '' : 'disabled'} tooltip="${fields ? '' : 'Add at least one data field first'}" data-cb="${cb(() => activate(s, v))}">Activate</ui5-button>`;
    const btns = `${act}${s.sap ? '' : `<ui5-button design="Transparent" id="daiSchEdit" ${editable ? '' : 'disabled'} tooltip="${editable ? '' : 'Deactivate the schema before you edit it'}" data-cb="${cb(() => editSchema(s, v))}">${t('Edit')}</ui5-button>`}<ui5-button design="Transparent" id="daiSchCopy" data-cb="${cb(() => copySchema(s, v))}">Copy</ui5-button>${s.sap ? '' : `<ui5-button design="Transparent" id="daiSchDelete" data-cb="${cb(() => v.v === 1 ? delSchemas([s]) : delVersion(s, v))}">${t('Delete')}</ui5-button>`}
      ${ib('overflow', 'More', el => showMenu(el, [{ label: 'Export', icon: 'outbox', fn: () => { DAI.download(s.name + '.json', JSON.stringify(DAI.schemaJson(s), null, 2), 'application/json'); toast('Schema exported'); } }, ...(s.sap ? [] : [{ label: 'Create Version', icon: 'add-document', disabled: !(latestActive && latestActive.v === v.v && v.v === DAI.latest(s).v) || s.versions.length >= DAI.MAXVER, fn: () => createVersion(s, v) }]), { label: 'Go to Version', icon: 'history', disabled: s.versions.length < 2, fn: () => setTimeout(() => showMenu(document.getElementById('daiSchMore') || el, s.versions.map(x => ({ label: `Version ${x.v} (${x.status})`, icon: x.v === v.v ? 'accept' : '', fn: () => go(H('schemas', s.id) + '?v=' + x.v) }))), 30) }]), 'id="daiSchMore"')}
      ${ib(full ? 'exit-full-screen' : 'full-screen', full ? 'Exit Full Screen' : 'Enter Full Screen', () => { U.schFull = !full; render(); })}${ib('decline', 'Close', () => { U.schFull = false; go(H('schemas')); })}`;
    const ftable = (kind, list) => { const fp = CTX.parts[2] === 'field' && CTX.parts[3] === kind ? CTX.parts[4] : '';
      return `<div class="dai-card" id="daiSec-${kind}"><div class="dai-ch"><b>${kind === 'h' ? 'Header Fields' : 'Line Item Fields'}</b><span class="grow"></span><ui5-button design="Emphasized" id="daiAdd-${kind}" ${editable && !noFields ? '' : 'disabled'} tooltip="${noFields ? "You can't add data fields to schemas with OCR engine type Scene Text" : editable ? '' : s.sap ? 'SAP schemas cannot be changed. Copy the schema first.' : 'Deactivate the schema before you add data fields'}" data-cb="${cb(() => go(H('schemas', s.id, 'field', kind, 'new') + '?v=' + v.v))}">Add</ui5-button></div>
      <table class="dai-tbl dai-ft"><tr><th>Field Name</th>${cats ? '<th>Category</th>' : ''}<th>Description</th><th>Data Type</th><th>Default Extractor</th><th class="r">Action</th></tr>${list.map(f => `<tr class="${fp === f.id ? 'on' : ''}"><td><a href="${H('schemas', s.id, 'field', kind, f.id)}?v=${v.v}">${esc(f.name)}</a>${f.label && f.label !== f.name ? `<div class="dai-sub">${esc(f.label)}</div>` : ''}</td>${cats ? `<td>${esc((v.cats.find(c => c.id === f.cat) || {}).name || '')}</td>` : ''}<td>${esc(f.desc)}</td><td>${esc(f.type)}</td><td>${esc(f.ext || '')}</td><td class="r">${editable ? ib('edit', 'Edit', () => go(H('schemas', s.id, 'field', kind, f.id) + '?v=' + v.v)) + ib('delete', 'Delete', () => delField(s, v, kind, f)) : ''}</td></tr>`).join('') || `<tr><td colspan="${cats ? 6 : 5}" class="dai-nodata">No data</td></tr>`}</table></div>`; };
    const ctable = () => `<div class="dai-card" id="daiSec-c"><div class="dai-ch"><b>Category</b><span class="grow"></span><ui5-button design="Emphasized" id="daiAdd-c" ${editable ? '' : 'disabled'} data-cb="${cb(() => go(H('schemas', s.id, 'cat', 'new') + '?v=' + v.v))}">Add</ui5-button></div>
      <table class="dai-tbl dai-ft"><tr><th>Category Name</th><th>Label</th><th>Description</th><th>Fields</th><th class="r">Action</th></tr>${v.cats.map(c => `<tr><td><a href="${H('schemas', s.id, 'cat', c.id)}?v=${v.v}">${esc(c.name)}</a></td><td>${esc(c.label)}</td><td>${esc(c.desc)}</td><td>${[...v.header, ...v.line].filter(f => f.cat === c.id).length}</td><td class="r">${editable ? ib('edit', 'Edit', () => go(H('schemas', s.id, 'cat', c.id) + '?v=' + v.v)) + ib('delete', 'Delete', () => delCat(s, v, c)) : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="dai-nodata">No data</td></tr>'}</table></div>`;
    const tabsH = `<div class="dai-otabs">${[['h', 'Header Fields'], ['l', 'Line Item Fields'], ...(cats ? [['c', 'Categories']] : [])].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" data-cb="${cb(() => { U.schTab = k; render(); setTimeout(() => document.getElementById('daiSec-' + k)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); })}">${l}</a>`).join('')}</div>`;
    return `<section class="dai-col dai-mid dai-sd"><div class="dai-dhh"><div class="dai-dtrow"><h2>${esc(s.name)}</h2><span class="grow"></span><div class="dai-acts b">${btns}</div></div>
      ${U.schHcol ? '' : `<div class="dai-hdr"><div class="dai-hf"><div>${t('Description')}: ${esc(DAI.descOf(s, v))}</div><div>${t('Document Type')}: ${esc(DAI.typeName(s.doc))}</div><div>${t('Creation Date')}: ${longDay(s.created)}</div>${s.doc === 'custom' ? `<div>OCR Engine Type: ${esc(s.ocr)}</div>` : ''}</div><div class="dai-hf"><div>Status:</div><div>${stc(v.status)}</div></div><div class="dai-hf"><div>Version:</div><div>${v.v} of ${DAI.latest(s).v}${s.versions.length > 1 ? ` · <a id="daiGoVer" data-cb="${cb(el => showMenu(el, s.versions.map(x => ({ label: `Version ${x.v} (${x.status})`, icon: x.v === v.v ? 'accept' : '', fn: () => go(H('schemas', s.id) + '?v=' + x.v) }))))}">Go to Version</a>` : ''}</div></div>${tplsOf(s).length ? `<div class="dai-hf"><div>Templates:</div><div>${tplsOf(s).map(tp => `<a href="${H('templates', tp.id)}">${esc(tp.name)}</a>`).join(', ')}</div></div>` : ''}</div>`}
      <div class="dai-hctl">${ib(U.schHcol ? 'slim-arrow-down' : 'slim-arrow-up', U.schHcol ? 'Expand Header' : 'Collapse Header', () => { U.schHcol = !U.schHcol; render(); })}${ib('pushpin-off', 'Pin Header', () => toast('Header pinned'))}</div>${tabsH}</div>
      <div class="dai-obody">${s.sap ? '<ui5-message-strip design="Information" hide-close-button class="dai-strip">SAP schemas are preconfigured and can\'t be changed. To adapt one, choose Copy.</ui5-message-strip>' : ''}${noFields ? '<ui5-message-strip design="Information" hide-close-button class="dai-strip">You can\'t add data fields to schemas created with document type Custom and OCR engine type Scene Text. Scene text results appear in the API only.</ui5-message-strip>' : ''}${ftable('h', v.header)}${ftable('l', v.line)}${cats ? ctable() : ''}</div></section>`;
  }
  function activate(s, v) {
    if (!v.header.length && !v.line.length) return; v.status = 'ACTIVE'; v.at = now(); commit(`Schema ${s.name} version ${v.v} activated`);
  }
  function deactivate(s, v) {
    const tl = tplsOf(s); if (tl.length) { infoDlg('Deactivate', `<p>You can't deactivate this schema: it's the basis for the template${tl.length > 1 ? 's' : ''} ${tl.map(tp => `<a href="${H('templates', tp.id)}">${esc(tp.name)}</a>`).join(', ')}. Otherwise changes would affect their field definitions. Deactivate and delete those templates first.</p>`, 'sm'); return; }
    v.status = 'INACTIVE'; commit(`Schema ${s.name} version ${v.v} deactivated`);
  }
  function editSchema(s, v) {
    form({ title: 'Edit Schema', size: 'sm', cls: 'dai-frm', fields: [{ name: 'name', label: 'Name', req: true, value: s.name, validate: x => nameOk(x, s.id) }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3, max: MAXD, value: s.desc }, { name: 'doc', label: 'Document Type', type: 'readonly', value: DAI.typeName(s.doc) }], submit: 'Save',
      onSubmit: x => { s.name = x.name.trim(); s.desc = x.desc; if (v.status === 'ACTIVE') v.status = 'INACTIVE'; commit('Schema saved'); } });
  }
  // a new version starts as a copy of the version v
  DAI.newVersion = (s, v) => { const n = { v: DAI.latest(s).v + 1, status: 'DRAFT', header: v.header.map(f => Object.assign(clone(f), { id: uid('f') })), line: v.line.map(f => Object.assign(clone(f), { id: uid('f') })), cats: clone(v.cats || []), created: now() }; if (v.desc != null) n.desc = v.desc; s.versions.push(n); return n; };
  DAI.dropVersion = (s, v) => { s.versions = s.versions.filter(x => x !== v); };
  function createVersion(s, v) {
    const n = DAI.newVersion(s, v); go(H('schemas', s.id) + '?v=' + n.v); commit(`Version ${n.v} created with status DRAFT. Add or remove fields, then activate it.`);
  }
  function delVersion(s, v) {
    if (v.status === 'ACTIVE') { infoDlg('Delete', `<p>Deactivate version ${v.v} before you delete it. Only version 1 can be force-deleted, together with all other versions.</p>`, 'sm'); return; }
    confirmDlg('Delete', `Delete version ${v.v} of <b>${esc(s.name)}</b>?`, () => { DAI.dropVersion(s, v); go(H('schemas', s.id)); commit(`Version deleted`); }, 'Yes', true);
  }
  function delField(s, v, kind, f) {
    confirmDlg('Delete', `Delete the field <b>${esc(f.name)}</b>?`, () => { const k = kind === 'h' ? 'header' : 'line'; v[k] = v[k].filter(x => x !== f); v.status = 'DRAFT'; if (CTX.parts[4] === f.id) go(H('schemas', s.id) + '?v=' + v.v); commit('Field deleted'); }, 'Delete', true);
  }
  function delCat(s, v, c) {
    confirmDlg('Delete', `Delete the category <b>${esc(c.name)}</b>? Its fields stay in the schema without a category.`, () => { v.cats = v.cats.filter(x => x !== c); [...v.header, ...v.line].forEach(f => { if (f.cat === c.id) f.cat = ''; }); v.status = 'DRAFT'; commit('Category deleted'); }, 'Delete', true);
  }

  /* ---------- field panel (New Field / field details) ---------- */
  function fieldPanel(s, v, kind, fid) {
    const list = kind === 'h' ? v.header : v.line; const f0 = fid === 'new' ? null : list.find(f => f.id === fid);
    if (fid !== 'new' && !f0) return '';
    const editable = !s.sap && v.status !== 'ACTIVE';
    const key = s.id + v.v + kind + fid; if (!U.fd || U.fd.key !== key) { const prem = DAI.premium(); U.fd = { key, f: f0 ? clone(f0) : { id: uid('f'), name: '', label: '', desc: '', type: 'string', setup: prem || s.doc !== 'custom' ? 'auto' : 'manual', ext: '', cat: '', lov: [] }, err: {} }; }
    const f = U.fd.f; const err = U.fd.err;
    const exts = s.doc === 'custom' ? [] : DAI.extList(s.doc, kind === 'h' ? 'header' : 'line');
    const types = DAI.premium() ? DAI.DTYPES : DAI.DTYPES.filter(x => x !== 'list of values');
    const legacy = list.some(x => x.setup === 'default');
    const setups = legacy ? ['default'] : ['auto', 'manual'];
    const ro = !editable;
    const inp = (n, label, req, val, type = 'input') => `<div class="dai-pf ${err[n] ? 'err' : ''}"><ui5-label ${req ? 'required' : ''} show-colon>${label}</ui5-label>${type === 'textarea' ? `<ui5-textarea id="daiF-${n}" rows="4" growing growing-max-rows="10" value="${esc(val)}" ${ro ? 'readonly' : `maxlength="${MAXD}" show-exceeded-text`} ${err[n] ? 'value-state="Negative"' : ''}></ui5-textarea>` : `<ui5-input id="daiF-${n}" value="${esc(val)}" ${ro ? 'readonly' : ''} ${err[n] ? 'value-state="Negative"' : ''}>${err[n] ? `<div slot="valueStateMessage">${esc(err[n])}</div>` : ''}</ui5-input>`}${err[n] ? `<div class="dai-errt">${esc(err[n])}</div>` : ''}</div>`;
    const sel = (n, label, req, opts, val, ph) => `<div class="dai-pf"><ui5-label ${req ? 'required' : ''} show-colon>${label}</ui5-label><ui5-select id="daiF-${n}" ${ro ? 'readonly' : ''}>${ph ? `<ui5-option value="" ${!val ? 'selected' : ''}>${ph}</ui5-option>` : ''}${opts.map(o => { const [v2, l] = Array.isArray(o) ? o : [o, o]; return `<ui5-option value="${esc(v2)}" ${v2 === val ? 'selected' : ''}>${esc(l)}</ui5-option>`; }).join('')}</ui5-select></div>`;
    const lov = f.type === 'list of values' ? `<div class="dai-lov"><div class="dai-ch"><b>List Values (${f.lov.length})</b><span class="grow"></span>${ro ? '' : `<ui5-button id="daiLovAdd" ${f.lov.length < 100 ? '' : 'disabled tooltip="A list can have at most 100 values"'} data-cb="${cb(() => { readF(); f.lov.push({ v: '', l: '', d: '' }); render(); setTimeout(() => { const n = $$('.dai-lv'); if (n.length) n[n.length - 1].focus(); }, 60); })}">Add</ui5-button>`}</div>${f.lov.map((x, i) => `<div class="dai-lovr"><div class="dai-lov1"><ui5-input placeholder="Name" accessible-name="Name" class="dai-lv" data-i="${i}" value="${esc(x.v)}" ${ro ? 'readonly' : ''}></ui5-input><ui5-input placeholder="Label (optional)" accessible-name="Label" class="dai-ll" data-i="${i}" value="${esc(x.l || '')}" ${ro ? 'readonly' : ''}></ui5-input>${ro ? '' : ib('delete', 'Delete', () => { readF(); f.lov.splice(i, 1); render(); })}</div><ui5-textarea placeholder="Description (optional)" accessible-name="Description" class="dai-ld" data-i="${i}" rows="2" growing growing-max-rows="6" value="${esc(x.d)}" ${ro ? 'readonly' : ''}></ui5-textarea></div>`).join('') || '<p class="small muted">Add the values that the extraction may return, for example invoice, purchaseOrder, deliveryNote.</p>'}${err.lov ? `<div class="dai-errt">${esc(err.lov)}</div>` : ''}</div>` : '';
    return `<section class="dai-col dai-end"><div class="dai-ph"><div><h3>${esc(f.name || 'New Field')}</h3><div class="dai-sub">${kind === 'h' ? 'Header Field' : 'Line Item Field'}</div></div><span class="grow"></span>${ro ? '' : `<ui5-button design="Emphasized" id="daiFSave" data-cb="${cb(() => saveField(s, v, kind, fid))}">${fid === 'new' ? 'Add' : t('Save')}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.fd = null; go(H('schemas', s.id) + '?v=' + v.v); })}">${t('Cancel')}</ui5-button>`}${ib(U.fdFull ? 'exit-full-screen' : 'full-screen', 'Full Screen', () => { U.fdFull = !U.fdFull; render(); })}${ro ? ib('decline', 'Close', () => { U.fd = null; go(H('schemas', s.id) + '?v=' + v.v); }) : ''}</div>
      <div class="dai-pbody"><div class="dai-pcard">${inp('name', 'Name', true, f.name)}${inp('label', 'Label', false, f.label)}${inp('desc', 'Description', false, f.desc, 'textarea')}
        ${S.dai.ui.cats ? sel('cat', 'Category', false, v.cats.map(c => [c.id, c.name]), f.cat, '(No category)') : ''}
        ${sel('type', 'Data Type', true, types, f.type)}${sel('setup', 'Setup Type', true, setups, f.setup)}
        ${f.setup === 'auto' && s.doc !== 'custom' ? sel('ext', 'Default Extractor', false, exts.map(e => [e[0], e[0]]), f.ext, ' ') : ''}
        <div class="dai-hint small">${hintFor(s, f)}</div>${lov}</div></div></section>`;
  }
  function hintFor(s, f) {
    if (f.setup === 'manual') return 'Extraction method: template. Values come from a template whose sample documents show where this field is.';
    if (f.setup === 'default') return 'Setup type default exists only in fields added before October 9, 2023.';
    if (f.ext) return "Extraction method: the solution's machine learning models (default extractor " + esc(f.ext) + ').';
    return DAI.premium() ? 'Extraction method: generative AI. Name, label and description describe what to extract.' : 'Without a default extractor this field needs generative AI, which needs the premium or embedded edition. With the base edition choose a default extractor or setup type manual.';
  }
  function readF() {
    const f = U.fd.f; const g = id => document.getElementById('daiF-' + id); const sv = el => el && el.selectedOption ? el.selectedOption.getAttribute('value') : undefined;
    ['name', 'label', 'desc'].forEach(k => { const el = g(k); if (el) f[k] = el.value; });
    ['type', 'setup', 'ext', 'cat'].forEach(k => { const el = g(k); if (el && sv(el) !== undefined) f[k] = sv(el).trim(); });
    $$('.dai-lv').forEach(el => { f.lov[+el.dataset.i].v = el.value; }); $$('.dai-ll').forEach(el => { f.lov[+el.dataset.i].l = el.value; }); $$('.dai-ld').forEach(el => { f.lov[+el.dataset.i].d = el.value; });
  }
  function fieldAfter(s, kind) {
    const g = id => document.getElementById('daiF-' + id);
    ['type', 'setup', 'cat'].forEach(k => { const el = g(k); if (el) el.addEventListener('change', () => { readF(); if (k === 'setup' && U.fd.f.setup !== 'auto') U.fd.f.ext = ''; render(); }); });
    const e = g('ext'); if (e) e.addEventListener('change', () => { readF(); const x = DAI.extList(s.doc, kind === 'h' ? 'header' : 'line').find(z => z[0] === U.fd.f.ext); if (x) { const f = U.fd.f; if (!f.name) f.name = x[0]; if (!f.label) f.label = x[1]; f.type = x[0] === 'currencyCode' ? 'currency' : /CountryCode$/.test(x[0]) ? 'country/region' : x[0] === 'discount' ? 'discount' : x[2]; } render(); });
  }
  function saveField(s, v, kind, fid) {
    readF(); const f = U.fd.f; const list = kind === 'h' ? v.header : v.line;
    f.name = f.name.trim(); f.lov.forEach(x => { x.v = x.v.trim(); x.l = (x.l || '').trim(); x.d = x.d.trim(); }); const err = U.fd.err = DAI.fieldErr(f, list);
    if (Object.keys(err).length) { render(); setTimeout(() => { const e = $('.dai-end .dai-errt'); if (e) e.scrollIntoView({ block: 'center' }); }, 60); return; }
    f.lov = f.type === 'list of values' ? f.lov.filter(x => x.v) : [];
    if (fid === 'new') list.push(f); else list[list.findIndex(x => x.id === fid)] = f;
    v.status = 'DRAFT'; v.changed = now(); U.fd = null; go(H('schemas', s.id) + '?v=' + v.v); commit(fid === 'new' ? `Field ${f.name} added. The schema status is DRAFT.` : 'Field saved');
  }
  function catPanel(s, v, cid) {
    const c0 = cid === 'new' ? null : v.cats.find(c => c.id === cid); if (cid !== 'new' && !c0) return '';
    const key = 'cat' + s.id + v.v + cid; if (!U.fd || U.fd.key !== key) U.fd = { key, f: c0 ? clone(c0) : { id: uid('c'), name: '', label: '', desc: '' }, err: {} };
    const c = U.fd.f; const ro = s.sap || v.status === 'ACTIVE';
    const fields = [...v.header, ...v.line].filter(f => f.cat === c.id);
    return `<section class="dai-col dai-end"><div class="dai-ph"><div><h3>${esc(c.name || 'New Category')}</h3><div class="dai-sub">Category</div></div><span class="grow"></span>${ro ? ib('decline', 'Close', () => go(H('schemas', s.id) + '?v=' + v.v)) : `<ui5-button design="Emphasized" id="daiCSave" data-cb="${cb(() => {
        const g = id => document.getElementById('daiC-' + id); ['name', 'label', 'desc'].forEach(k => { c[k] = g(k).value; }); c.name = c.name.trim();
        if (!NAME_RE.test(c.name)) { U.fd.err.name = c.name ? NAME_ERR : 'Enter a value'; render(); return; } if (v.cats.some(x => x.name === c.name && x.id !== c.id)) { U.fd.err.name = 'A category with this name already exists'; render(); return; }
        if (cid === 'new') v.cats.push(c); else v.cats[v.cats.findIndex(x => x.id === cid)] = c; v.status = 'DRAFT'; U.fd = null; go(H('schemas', s.id) + '?v=' + v.v); commit('Category saved'); })}">${t('Save')}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.fd = null; go(H('schemas', s.id) + '?v=' + v.v); })}">${t('Cancel')}</ui5-button>`}</div>
      <div class="dai-pbody"><div class="dai-pcard">${[['name', 'Name', true], ['label', 'Label'], ['desc', 'Description']].map(([k, l, r]) => `<div class="dai-pf"><ui5-label ${r ? 'required' : ''} show-colon>${l}</ui5-label><ui5-input id="daiC-${k}" value="${esc(c[k])}" ${ro ? 'readonly' : ''} ${k === 'name' && U.fd.err.name ? 'value-state="Negative"' : ''}></ui5-input>${k === 'name' && U.fd.err.name ? `<div class="dai-errt">${esc(U.fd.err.name)}</div>` : ''}</div>`).join('')}
        ${cid !== 'new' ? `<h4>Fields (${fields.length})</h4><p class="small">${fields.map(f => esc(f.name)).join(', ') || 'Assign fields to this category in their Category dropdown.'}</p>` : ''}</div></div></section>`;
  }
  DAI.pages.schemas = ctx => {
    const [, id, sub, kind, fid] = ctx.parts;
    if (!id) { U.fd = null; return { html: `<div class="dai-fcl">${sList(false)}</div>`, after: () => { sWire(); const st = $('#daiSapStrip'); if (st) st.addEventListener('close', () => { U.sapStripClosed = true; }); } }; }
    const s = DAI.schema(id); if (!s) return { html: `<div class="dai-fcl">${sList(false)}</div>`, after: sWire };
    const v = DAI.ver(s, ctx.q.v || DAI.latest(s).v);
    const panel = sub === 'field' ? fieldPanel(s, v, kind, fid) : sub === 'cat' ? catPanel(s, v, kind) : '';
    if (!panel) U.fd = null;
    const cols = U.fdFull && panel ? panel : U.schFull ? sDetail(s, ctx) + (panel ? `<div class="dai-split">${I('vertical-grip')}</div>` + panel : '') : `${panel ? '' : sList(true, s.id) + `<div class="dai-split">${I('vertical-grip')}</div>`}${sDetail(s, ctx)}${panel ? `<div class="dai-split">${I('vertical-grip')}</div>` + panel : ''}`;
    return { title: s.name, html: `<div class="dai-fcl ${panel ? 'three' : 'two'}">${cols}</div>`, after: () => { sWire(); if (sub === 'field') fieldAfter(s, kind); } };
  };

  /* ======================= Template ======================= */
  const PRE_MS = 3000;
  DAI.associate = (tp, d) => {
    tp.docs = tp.docs || []; const k = d.res ? DAI.knows(d) : null; tp.docs.push(Object.assign({ id: d.id, name: d.name, at: Date.now() + PRE_MS }, k ? { k } : {}));
    // remember where each field sits in this layout (the slot of the text under its box)
    tp.anchors = Object.assign(tp.anchors || {}, k ? k.an : {}); tp.senders = tp.senders || [];
    if (!tp.senders.includes(d.sender)) tp.senders.push(d.sender);
  };
  const pre = a => a.at && Date.now() < a.at ? 'PENDING' : 'DONE';
  function tFiltered() {
    const q = (U.q.tpl || '').toLowerCase(); const f = U.filt.tpl || {}; const so = U.sort.tpl || { by: 'created', desc: true };
    return DAI.store().templates.filter(tp => tp.name.toLowerCase().includes(q) && (!(f.type || []).length || f.type.includes(tp.doc)) && (!(f.status || []).length || f.status.includes(tp.status))).sort((a, b) => (a[so.by] < b[so.by] ? -1 : a[so.by] > b[so.by] ? 1 : 0) * (so.desc ? -1 : 1));
  }
  function tList() {
    const l = tFiltered();
    return `<section class="dai-col dai-list"><div class="dai-dh"><h1>${t('Templates')} ( ${DAI.store().templates.length} )</h1></div><div class="dai-lbody">
      <div class="dai-tb"><ui5-input id="daiTplQ" class="dai-search" placeholder="${t('Search')}" value="${esc(U.q.tpl || '')}" show-clear-icon data-inp="${cb(el => { U.q.tpl = el.value; render(); setTimeout(() => { const i = $('#daiTplQ'); if (i) { i.focus(); } }, 0); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        ${ib('add', 'Create a new template', () => createTemplate(), 'id="daiTplAdd"')}${ib('sort', 'Sort', () => { const so = U.sort.tpl || { by: 'created', desc: true }; form({ title: 'Sort', size: 'sm', fields: [{ name: 'd', label: 'Sort Order', type: 'radio', value: so.desc ? 'd' : 'a', options: [{ v: 'a', l: 'Ascending' }, { v: 'd', l: 'Descending' }] }, { name: 'by', label: 'Sort By', type: 'radio', value: so.by, options: [{ v: 'name', l: 'Template Name' }, { v: 'doc', l: 'Document Type' }, { v: 'created', l: 'Creation Date' }, { v: 'status', l: 'Status' }] }], submit: 'OK', onSubmit: v => { U.sort.tpl = { by: v.by, desc: v.d === 'd' }; render(); } }); }, 'id="daiTplSort"')}
        ${ib('filter', 'Filter', () => { const f = U.filt.tpl || {}; form({ title: 'Filter', size: 'sm', fields: [{ name: 'type', label: 'Document Type', type: 'checks', value: f.type || [], options: DAI.TYPES.map(([v, l]) => ({ v, l })) }, { name: 'status', label: 'Status', type: 'checks', value: f.status || [], options: ['ACTIVE', 'DRAFT'] }], submit: 'OK', onSubmit: v => { U.filt.tpl = v; render(); } }); }, 'id="daiTplFilter"')}${ib('upload', 'Import Template', importTemplate, 'id="daiTplImport"')}</div>
      <table class="dai-tbl"><thead><tr><th>${t('Template Name')}</th><th>${t('Document Type')}</th><th>${t('Creation Date')}</th><th>${t('Status')}</th><th></th></tr></thead><tbody>${l.map(tp => `<tr class="dai-row" data-cb="${cb(() => go(H('templates', tp.id)))}"><td><b class="dai-dn">${esc(tp.name)}</b></td><td>${esc(DAI.typeName(tp.doc))}</td><td>${longDay(tp.created)}</td><td>${stc(tp.status)}</td><td class="dai-chev">${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="5" class="dai-nodata">No data</td></tr>`}</tbody></table></div></section>`;
  }
  const tNameOk = DAI.tplNameErr = (n, self) => !n.trim() ? 'Enter a value' : !NAME_RE.test(n.trim()) ? NAME_ERR : DAI.store().templates.some(x => x.name === n.trim() && x.id !== self) ? 'A template with this name already exists' : '';
  const newTpl = DAI.newTpl = o => Object.assign({ id: guid(), desc: '', ver: 1, status: 'DRAFT', created: now(), docs: [], fields: {}, anchors: {}, senders: [] }, o);
  function createTemplate(pre) {
    const actives = doc => DAI.allSchemas().filter(s => s.doc === doc && s.versions.some(v => v.status === 'ACTIVE'));
    form({ title: 'Create New Template', size: 'sm', cls: 'dai-frm', values: pre || {}, fields: [{ name: 'name', label: 'Name', req: true, validate: x => tNameOk(x) }, { name: 'desc', label: 'Description' },
      { name: 'doc', label: 'Document Type', type: 'select', req: true, value: 'purchaseOrder', placeholder: false, options: DAI.TYPES.map(([v, l]) => ({ v, l })) },
      { name: 'schema', label: 'Schema', type: 'select', req: true, placeholder: false, options: v => { const l = actives(v.doc); return l.length ? l.map(s => ({ v: s.id, l: s.name })) : [{ v: '', l: 'No active schema for this document type' }]; }, hint: `<a id="daiTplAddSchema" data-cb="${cb(() => { $$('.overlay').forEach(o => o.remove()); go(H('schemas')); setTimeout(() => $('#daiSchCreate')?.click(), 200); })}">Add</a> a schema in Schema Configuration` },
      { name: 'ver', label: 'Schema Version', type: 'select', placeholder: 'Choose a Schema Version', options: v => { const s = DAI.schema(v.schema); return s ? s.versions.filter(x => x.status === 'ACTIVE').map(x => ({ v: String(x.v), l: 'Version ' + x.v })) : []; } }],
      onChange: (v, n) => { if (n === 'doc') { const l = actives(v.doc); v.schema = l[0] ? l[0].id : ''; v.ver = ''; } if (n === 'schema') v.ver = ''; },
      submit: 'Create', onSubmit: v => {
        if (!v.schema) return 'Select an active schema for this document type.';
        const s = DAI.schema(v.schema); const ver = DAI.ver(s, v.ver || 1); if (ver.status !== 'ACTIVE') return `Version ${ver.v} of ${s.name} is inactive. Choose an active schema version.`;
        const tp = newTpl({ name: v.name.trim(), desc: v.desc, doc: v.doc, schema: s.id, ver: ver.v });
        DAI.store().templates.unshift(tp); save();
        setTimeout(() => { const { d, close } = dialogShell('Success', 'sm'); d.setAttribute('state', 'Positive'); d.innerHTML = `<div class="dlg-content"><p style="margin:0">Template created. Press OK to view the template details.</p></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="daiTplOk" data-cb="${cb(() => { close(); go(H('templates', tp.id)); })}">OK</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { close(); render(); })}">Close</ui5-button></div>`; }, 50);
      } });
  }
  DAI.createTemplateFromDoc = d => {
    if (!(d.status === 'DONE' || d.status === 'CONFIRMED')) { toast('The document must have the status DONE'); return; }
    form({ title: 'Create Template', size: 'sm', cls: 'dai-frm', fields: [{ name: 'name', label: 'Name', req: true, validate: x => tNameOk(x) }, { name: 'desc', label: 'Description' }], submit: 'Create',
      onSubmit: v => { const tp = newTpl({ name: v.name.trim(), desc: v.desc, doc: d.type, schema: d.schema, ver: d.ver }); DAI.associate(tp, d); tp.docs[0].at = 0; DAI.store().templates.unshift(tp); go(H('templates', tp.id)); commit('Template created'); } });
  };
  // a template changes to another schema: what it knows about fields with the same name stays
  DAI.moveTpl = (tp, s, nv) => { const names = new Set([...nv.header, ...nv.line].map(f => f.name)); Object.keys(tp.anchors).forEach(k => { if (!names.has(k.replace('#l', ''))) delete tp.anchors[k]; }); tp.fields = {}; tp.schema = s.id; tp.ver = nv.v; };
  function editTemplate(tp) {
    form({ title: 'Edit Template', size: 'sm', cls: 'dai-frm', fields: [{ name: 'name', label: 'Name', req: true, value: tp.name, validate: x => tNameOk(x, tp.id) }, { name: 'desc', label: 'Description', value: tp.desc },
      { name: 'schema', label: 'Schema', type: 'select', req: true, value: tp.schema, placeholder: false, options: DAI.allSchemas().filter(s => s.doc === tp.doc && s.versions.some(v => v.status === 'ACTIVE')).map(s => ({ v: s.id, l: s.name })), hint: 'Only schemas of the same document type. Edits of sample documents are kept only for fields that are in both schemas.' }],
      submit: 'Save', onSubmit: v => { tp.name = v.name.trim(); tp.desc = v.desc; if (v.schema !== tp.schema) DAI.moveTpl(tp, DAI.schema(v.schema), DAI.latest(DAI.schema(v.schema))); commit('Template saved'); } });
  }
  // the files of an exported template
  DAI.tplFiles = tp => {
    const files = [{ name: 'template.json', data: JSON.stringify(DAI.templateJson(tp), null, 2) }, { name: 'schema.json', data: JSON.stringify(DAI.schemaJson(DAI.schema(tp.schema)), null, 2) }];
    (tp.docs || []).forEach(a => { const d = DAI.doc(a.id) || a.snap; if (d) { files.push({ name: 'documents/' + d.name.replace(/\.[^.]+$/, '') + '.pdf', data: DAI.pdfText(d) }); files.push({ name: 'documents/' + d.name.replace(/\.[^.]+$/, '') + '.json', data: JSON.stringify(Object.assign({}, d, { snap: undefined })) }); } });
    return files;
  };
  async function exportTemplate(tp) { DAI.download(tp.name + '.zip', await DAI.zip(DAI.tplFiles(tp))); toast('Template exported'); }
  // the template of an exported .zip ({file name: bytes}); a text says what is wrong with the file
  DAI.importTplFiles = z => {
    const dec = new TextDecoder(); if (!z['template.json'] || !z['schema.json']) return 'The .zip has no template.json and schema.json, so it is not a template export';
    const tj = JSON.parse(dec.decode(z['template.json'])); const sj = JSON.parse(dec.decode(z['schema.json']));
    let sch = DAI.allSchemas().find(s => s.name === sj.name && s.doc === sj.documentType);
    if (!sch) { sch = DAI.importSchemaJson(sj); sch.versions.forEach(v => { v.status = 'ACTIVE'; }); }
    let name = tj.name; let i = 1; while (DAI.store().templates.some(x => x.name === name)) name = tj.name + '_' + i++;
    const nv = DAI.ver(sch, sch.versions.some(v => String(v.v) === String(tj.schemaVersion)) ? tj.schemaVersion : 1); const tp = newTpl({ name, desc: tj.description || '', doc: tj.documentType, schema: sch.id, ver: nv.v, anchors: tj.layoutAnchors || {} });
    Object.keys(z).filter(k => /^documents\/.*\.json$/.test(k)).forEach(k => { const d = JSON.parse(dec.decode(z[k])); d.id = guid(); tp.docs.push({ id: d.id, name: d.name, at: 0, snap: d, k: DAI.knows(d) }); if (!tp.senders.includes(d.sender)) tp.senders.push(d.sender); });
    [[nv.header, false], [nv.line, true]].forEach(([l, line]) => l.forEach(f => { const old = Object.values(tj.fields || {}).find(x => x && x.name === f.name && !!x.line === line); if (old) tp.fields[f.id] = { fixed: old.fixed || '', method: old.method }; }));
    DAI.store().templates.unshift(tp); return tp;
  };
  function importTemplate() {
    DAI.pickFile('.zip', async f => {
      if (!f) return; let z; try { z = await DAI.unzip(f); } catch (e) { toast('The file is not a template export of SAP Document AI'); return; }
      const tp = DAI.importTplFiles(z); if (typeof tp === 'string') { toast(tp); return; } go(H('templates', tp.id)); commit(`Template ${tp.name} imported`);
    });
  }
  DAI.tplReady = tp => (tp.docs || []).some(a => pre(a) === 'DONE');
  DAI.dropTpl = tp => { const st = DAI.store(); st.templates = st.templates.filter(x => x !== tp); st.docs.forEach(d => { if (d.tpl === tp.id) d.tpl = ''; }); };
  function tDetail(tp) {
    const sch = DAI.schema(tp.schema); const ver = DAI.ver(sch, tp.ver || 1); const tab = U.tplTab || 'docs'; const draft = tp.status === 'DRAFT';
    const all = ver ? [...ver.header.map(f => [f, 'Header']), ...ver.line.map(f => [f, 'Line Item'])] : [];
    const fe = U.tplEdit && U.tplEdit.id === tp.id ? U.tplEdit : null;
    const anyPending = (tp.docs || []).some(a => pre(a) === 'PENDING'); if (anyPending) setTimeout(() => { if (CTX.parts[1] === tp.id && !document.querySelector('.overlay')) render(); }, 1200);
    const docsTab = `<table class="dai-tbl"><tr><th>Document Name</th><th>Preprocessing Status</th><th class="r">Action</th></tr>${(tp.docs || []).map((a, i) => { const live = DAI.doc(a.id); return `<tr><td>${live ? `<a href="${H('documents', a.id)}">${esc(a.name)}</a>` : esc(a.name) + ' <span class="dai-sub">(deleted from Document)</span>'}</td><td>${stc(pre(a))}</td><td class="r">${ib('broken-link', 'Remove from template', () => { if (!draft) { toast('Deactivate the template before you remove documents'); return; } confirmDlg('Remove Document', `Remove <b>${esc(a.name)}</b> from the template?`, () => { tp.docs.splice(i, 1); DAI.learnTemplate(tp); commit('Document removed from template'); }, 'OK'); }, draft ? '' : 'disabled')}</td></tr>`; }).join('') || '<tr><td colspan="3" class="dai-nodata">No data</td></tr>'}</table>
      <p class="small muted">Add up to 5 documents with the same schema from <a href="${H('documents')}">Document</a>: open a document and choose <b>Add to Template</b>.</p>`;
    const fq = (U.tplFq || '').toLowerCase(); const so = U.tplFs || 'asc';
    const rows = all.filter(([f]) => f.name.toLowerCase().includes(fq)).sort((a, b) => (a[0].name < b[0].name ? -1 : 1) * (so === 'asc' ? 1 : -1));
    const meth = ['Template with AI', 'AI Only', 'Template Only'];
    const fldTab = `<div class="dai-tb">${fe ? `<ui5-label show-colon>Extraction method for all fields</ui5-label><ui5-select id="daiTplAllM"><ui5-option value="">Keep per field</ui5-option>${meth.map(m => `<ui5-option>${m}</ui5-option>`).join('')}</ui5-select><span class="grow"></span><ui5-button design="Emphasized" id="daiTplFSave" data-cb="${cb(() => saveTplFields(tp))}">${t('Save')}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.tplEdit = null; render(); })}">${t('Cancel')}</ui5-button>` : `<ui5-input class="dai-search" placeholder="Filter field names" value="${esc(U.tplFq || '')}" data-inp="${cb(el => { U.tplFq = el.value; render(); setTimeout(() => { const i = document.querySelector('.dai-tplf'); if (i) i.focus(); }, 0); })}" class="dai-tplf"></ui5-input>${ib(so === 'asc' ? 'sort-ascending' : 'sort-descending', 'Sort field names', () => { U.tplFs = so === 'asc' ? 'desc' : 'asc'; render(); })}<span class="grow"></span><ui5-button design="Transparent" id="daiTplFEdit" ${draft ? '' : 'disabled'} tooltip="${draft ? '' : 'Deactivate the template to edit it'}" data-cb="${cb(() => { U.tplEdit = { id: tp.id }; render(); })}">${t('Edit')}</ui5-button>`}</div>
      <table class="dai-tbl"><tr><th>Field Name</th><th>Field Type</th><th>Data Type</th><th>Setup Type</th><th>Fixed Value</th><th>Extraction Method</th><th>Position Known</th></tr>${rows.map(([f, k]) => { const c = tp.fields[f.id] || {}; const anch = tp.anchors[f.name + (k === 'Line Item' ? '#l' : '')];
        return `<tr><td>${esc(f.name)}</td><td>${k}</td><td>${esc(f.type)}</td><td>${esc(f.setup)}</td><td>${fe ? `<ui5-input class="dai-tfx" data-f="${f.id}" value="${esc(c.fixed || '')}"></ui5-input>` : esc(c.fixed || '')}</td><td>${fe ? `<ui5-select class="dai-tme" data-f="${f.id}">${meth.map(m => `<ui5-option ${(c.method || 'Template with AI') === m ? 'selected' : ''}>${m}</ui5-option>`).join('')}</ui5-select>` : esc(c.method || 'Template with AI')}</td><td>${anch ? I('accept') : '<span class="dai-sub">-</span>'}</td></tr>`; }).join('')}</table>`;
    const canAct = DAI.tplReady(tp);
    return `<section class="dai-col dai-mid dai-tdet"><div class="dai-dhh"><div class="dai-bc"><a href="${H('templates')}">${t('Templates')}</a> /</div><div class="dai-dtrow"><h2>${esc(tp.name)}</h2><span class="grow"></span><div class="dai-acts b">
        ${draft ? `<ui5-button design="Emphasized" id="daiTplAct" ${canAct ? '' : 'disabled'} tooltip="${canAct ? '' : 'Add at least one document from Document first'}" data-cb="${cb(() => { DAI.learnTemplate(tp); tp.status = 'ACTIVE'; tp.at = now(); commit('Template activated'); })}">Activate</ui5-button>` : `<ui5-button design="Emphasized" id="daiTplDeact" data-cb="${cb(() => { tp.status = 'DRAFT'; commit('Template deactivated'); })}">Deactivate</ui5-button>`}
        <ui5-button design="Transparent" id="daiTplEdit" ${draft ? '' : 'disabled'} data-cb="${cb(() => editTemplate(tp))}">${t('Edit')}</ui5-button><ui5-button design="Transparent" id="daiTplDel" ${draft ? '' : 'disabled'} tooltip="${draft ? '' : 'Deactivate the template before you delete it'}" data-cb="${cb(() => confirmDlg('Delete', `Delete the template <b>${esc(tp.name)}</b>?`, () => { DAI.dropTpl(tp); go(H('templates')); commit('Template deleted'); }, 'OK', true))}">${t('Delete')}</ui5-button>
        <ui5-button design="Transparent" id="daiTplExport" data-cb="${cb(() => exportTemplate(tp))}">Export</ui5-button>${ib('refresh', 'Refresh', () => render())}</div></div>
      <div class="dai-hdr"><div class="dai-av">${I('dimension')}</div><div class="dai-hf"><div>${t('Document Type')}: ${esc(DAI.typeName(tp.doc))}</div><div>${t('Schema')}: ${sch ? `<a href="${H('schemas', sch.id)}?v=${tp.ver || 1}">${esc(sch.name)}</a>` : '-'}${ver && sch && sch.versions.length > 1 ? ` (version ${ver.v})` : ''}</div></div><div class="dai-hf"><div>${t('Description')}: ${esc(tp.desc)}</div><div>${t('Creation Date')}: ${longDay(tp.created)}</div></div><div class="dai-hf"><div>${t('Status')}:</div><div class="dai-bigst">${stc(tp.status)}</div></div></div>
      <div class="dai-otabs"><a class="${tab === 'docs' ? 'on' : ''}" id="daiTplTabDocs" data-cb="${cb(() => { U.tplTab = 'docs'; render(); })}">Associated Documents (${(tp.docs || []).length})</a><a class="${tab === 'fields' ? 'on' : ''}" id="daiTplTabFields" data-cb="${cb(() => { U.tplTab = 'fields'; render(); })}">Extraction Fields (${all.length})</a>${ib('slim-arrow-down', 'Show', el => showMenu(el, [{ label: 'Header Fields', fn: () => { U.tplTab = 'fields'; U.tplFq = ''; render(); } }, { label: 'Line Item Fields', fn: () => { U.tplTab = 'fields'; render(); } }]))}</div></div>
      <div class="dai-obody"><div class="dai-card">${tab === 'docs' ? docsTab : fldTab}</div></div></section>`;
  }
  function saveTplFields(tp) {
    const all = document.getElementById('daiTplAllM'); const allM = all && all.selectedOption ? all.selectedOption.getAttribute('value') ?? all.selectedOption.textContent : '';
    $$('.dai-tfx').forEach(el => { const c = tp.fields[el.dataset.f] = tp.fields[el.dataset.f] || {}; c.fixed = el.value.trim(); });
    $$('.dai-tme').forEach(el => { const c = tp.fields[el.dataset.f] = tp.fields[el.dataset.f] || {}; c.method = allM || el.selectedOption.textContent.trim(); });
    U.tplEdit = null; commit('Extraction fields saved');
  }
  DAI.pages.templates = ctx => {
    const id = ctx.parts[1]; if (!id) return { html: `<div class="dai-fcl">${tList()}</div>` };
    const tp = DAI.template(id); if (!tp) return { html: `<div class="dai-fcl">${tList()}</div>` };
    return { title: tp.name, html: `<div class="dai-fcl">${tDetail(tp)}</div>` };
  };
})();
