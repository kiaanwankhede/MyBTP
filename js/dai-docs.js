/* SAP Document AI basic UI: Document feature. List, Select Document (upload) pane, document details with the page preview
   and the extraction results (edit, draw boxes, Assign Field, save, confirm, downloads, templates, troubleshooting data).
   Screens follow the SAP tutorial "Use Machine Learning to Extract Information from Documents with SAP Document AI basic UI"
   and SAP Help "Document". */
'use strict';
(function () {
  const DAI = window.DAI; const H = DAI.H; const I = DAI.I; const ib = DAI.ib; const t = DAI.t;
  const U = DAI.ui;
  const longDay = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const mb = n => (n / 1048576).toFixed(2) + ' MB';
  const ext = n => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toUpperCase();
  const fileIcon = n => ({ PDF: 'pdf-attachment', PNG: 'attachment-photo', JPG: 'attachment-photo', JPEG: 'attachment-photo', TIF: 'attachment-photo', TIFF: 'attachment-photo', DOC: 'doc-attachment', DOCX: 'doc-attachment', XLS: 'excel-attachment', XLSX: 'excel-attachment', TXT: 'attachment-text-file', EML: 'email', MSG: 'email' }[ext(n)] || 'document');
  const clone = o => JSON.parse(JSON.stringify(o));
  const stLink = s => `<span class="dai-st dai-st-${s.toLowerCase()}">${s}</span>`;

  /* ---------- list ---------- */
  function filtered() {
    const st = DAI.store(); const q = (U.q.docs || '').toLowerCase(); const f = U.filt.docs || {}; const so = U.sort.docs || { by: 'created', desc: true };
    let l = st.docs.filter(d => d.name.toLowerCase().includes(q) && (!f.status || !f.status.length || f.status.includes(d.status)) && (!f.type || !f.type.length || f.type.includes(d.type)));
    const key = { name: d => d.name.toLowerCase(), created: d => d.created, status: d => d.status }[so.by];
    l = l.slice().sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (so.desc ? -1 : 1));
    return l;
  }
  function toolbar(narrow) {
    const sel = Object.keys(U.sel.docs || {}).filter(k => U.sel.docs[k]); const st = DAI.store(); const selDocs = st.docs.filter(d => sel.includes(d.id));
    const canEdit = DAI.canEdit();
    return `<div class="dai-tb"><ui5-input id="daiDocQ" class="dai-search" placeholder="${t('Search Documents by Name')}" value="${esc(U.q.docs || '')}" show-clear-icon data-inp="${cb(el => { U.q.docs = el.value; drawRows(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      ${ib('add', 'Upload Document', () => go(H('documents', 'upload')), `id="daiAdd" ${canEdit ? '' : 'disabled'}`)}
      <ui5-button design="Transparent" id="daiDel" ${selDocs.length && canEdit ? '' : 'disabled'} data-cb="${cb(() => delDocs(selDocs))}">${t('Delete')}</ui5-button>
      ${narrow ? ib('overflow', 'More', el => showMenu(el, [{ label: 'Download', icon: 'download', disabled: !selDocs.some(d => d.res), fn: () => dlMany(selDocs) }, { label: 'Sort', icon: 'sort', fn: sortDlg }, { label: 'Filter', icon: 'filter', fn: filterDlg }, { label: 'Import Document', icon: 'upload', fn: importDoc }])) :
      `${ib('download', 'Download extraction results of the selected documents', () => dlMany(selDocs), `id="daiDl" ${selDocs.some(d => d.res) ? '' : 'disabled'}`)}${ib('sort', 'Sort', sortDlg, 'id="daiSort"')}${ib('filter', 'Filter', filterDlg, 'id="daiFilter"')}${ib('upload', 'Import Document', importDoc, `id="daiImport" ${canEdit ? '' : 'disabled'}`)}`}</div>`;
  }
  function filterBar() {
    const f = U.filt.docs || {}; const parts = [];
    if ((f.status || []).length) parts.push('Status (' + f.status.join(', ') + ')'); if ((f.type || []).length) parts.push('Document Type (' + f.type.map(DAI.typeName).join(', ') + ')');
    return parts.length ? `<div class="dai-fbar">Filtered By: ${esc(parts.join(', '))}<span class="grow"></span>${ib('decline', 'Clear filter', () => { U.filt.docs = {}; render(); })}</div>` : '';
  }
  function rowsHtml(narrow, openId) {
    const l = filtered(); const sel = U.sel.docs || (U.sel.docs = {});
    if (!l.length) return `<tr><td colspan="${narrow ? 4 : 5}" class="dai-nodata">${DAI.store().docs.length ? 'No matching documents found' : 'No data'}</td></tr>`;
    return l.map(d => `<tr class="dai-row ${openId === d.id ? 'on' : ''}" data-id="${d.id}"><td class="dai-ck"><ui5-checkbox data-chk="${d.id}" ${sel[d.id] ? 'checked' : ''}></ui5-checkbox></td>
      <td><b class="dai-dn">${esc(d.name)}</b><div class="dai-sub">${esc(DAI.typeName(d.type))}</div></td>${narrow ? '' : `<td class="r">${longDay(d.created)}</td>`}<td>${stLink(d.status)}</td><td class="dai-chev">${I('slim-arrow-right')}</td></tr>`).join('');
  }
  function drawRows() { const tb = document.querySelector('#daiDocRows'); if (tb) { tb.innerHTML = rowsHtml(tb.dataset.narrow === '1', tb.dataset.open); wire(); } }
  function wire() {
    $$('#daiDocRows ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', e => { e.stopPropagation(); U.sel.docs[c.dataset.chk] = c.checked; render(); }));
    $$('#daiDocRows .dai-row').forEach(r => r.addEventListener('click', e => { if (e.composedPath().some(n => n.tagName === 'UI5-CHECKBOX' || (n.classList && n.classList.contains('dai-ck')))) return; U.det = null; go(H('documents', r.dataset.id)); }));
    const all = document.querySelector('#daiAll'); if (all) all.addEventListener('change', () => { filtered().forEach(d => { U.sel.docs[d.id] = all.checked; }); render(); });
  }
  function listCol(narrow, openId) {
    const n = DAI.store().docs.length; const l = filtered(); const sel = U.sel.docs || {};
    return `<section class="dai-col dai-list ${narrow ? 'narrow' : ''}"><div class="dai-dh"><h1>${t('Documents')} ( ${n} )</h1></div>
      <div class="dai-lbody">${toolbar(narrow)}${filterBar()}<table class="dai-tbl"><thead><tr><th class="dai-ck"><ui5-checkbox id="daiAll" ${l.length && l.every(d => sel[d.id]) ? 'checked' : ''}></ui5-checkbox></th><th>${t('Document Name')}</th>${narrow ? '' : `<th class="r">${t('Upload Date')}</th>`}<th>${t('Status')}</th><th></th></tr></thead>
      <tbody id="daiDocRows" data-narrow="${narrow ? 1 : 0}" data-open="${openId || ''}">${rowsHtml(narrow, openId)}</tbody></table></div></section>`;
  }
  // removes documents (also for the REST API); a template keeps a copy of its samples
  DAI.dropDocs = list => {
    const st = DAI.store(); const ids = new Set(list.map(d => d.id)); st.docs.filter(d => ids.has(d.id)).forEach(d => st.templates.forEach(tp => (tp.docs || []).forEach(a => { if (a.id === d.id && !a.snap) a.snap = clone(d); }))); st.docs = st.docs.filter(d => !ids.has(d.id)); const sel = (U.sel || {}).docs; if (sel) ids.forEach(id => delete sel[id]);
  };
  function delDocs(list) {
    if (!list.length) return;
    form({ title: 'Delete', size: 'sm', html: `<p style="margin:0">Delete ${list.length === 1 ? `the document <b>${esc(list[0].name)}</b>` : `${list.length} documents`}? Documents associated with a template stay associated with it until you remove them there.</p>`, submit: 'OK',
      onSubmit: () => { if (window.PR) PR.emit('dai-del', { n: list.length, types: list.map(d => d.type) }); DAI.dropDocs(list); if (list.some(d => d.id === CTX.parts[1])) go(H('documents')); commit(list.length === 1 ? 'Document deleted' : `${list.length} documents deleted`); } });
  }
  function sortDlg() {
    const so = U.sort.docs || { by: 'created', desc: true };
    form({ title: 'Sort', size: 'sm', fields: [{ name: 'desc', label: 'Sort Order', type: 'radio', value: so.desc ? 'd' : 'a', options: [{ v: 'a', l: 'Ascending' }, { v: 'd', l: 'Descending' }] }, { name: 'by', label: 'Sort By', type: 'radio', value: so.by, options: [{ v: 'name', l: 'Document Name' }, { v: 'created', l: 'Upload Date' }, { v: 'status', l: 'Status' }] }], submit: 'OK', onSubmit: v => { U.sort.docs = { by: v.by, desc: v.desc === 'd' }; render(); } });
  }
  function filterDlg() {
    const f = U.filt.docs || {};
    form({ title: 'Filter', size: 'sm', fields: [{ name: 'status', label: 'Status', type: 'checks', value: f.status || [], options: ['PENDING', 'DONE', 'CONFIRMED', 'FAILED'] }, { name: 'type', label: 'Document Type', type: 'checks', value: f.type || [], options: DAI.TYPES.map(([v, l]) => ({ v, l })) }], submit: 'OK', onSubmit: v => { U.filt.docs = { status: v.status, type: v.type }; render(); } });
  }

  /* ---------- downloads ---------- */
  DAI.resJson = d => DOXAPI.result(d, S.dai.client, {}); // the same format as the REST API
  function dlRes(d, fmt) {
    const base = d.name.replace(/\.[^.]+$/, '');
    if (fmt === 'json') return DAI.download(base + '.json', JSON.stringify(DAI.resJson(d), null, 2), 'application/json');
    const rows = [['Field Type', 'Line Item', 'Field Name', 'Value', 'Confidence']].concat(d.res.header.map(x => ['Header Field', '', x.name, x.value, x.conf]), ...d.res.lines.map((l, i) => l.map(x => ['Line Item', i + 1, x.name, x.value, x.conf])));
    if (fmt === 'csv') return DAI.download(base + '.csv', rows.map(r => r.map(c => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n'), 'text/csv');
    DAI.download(base + '.txt', `Document: ${d.name}\nDocument Type: ${DAI.typeName(d.type)}\nStatus: ${d.status}\n\nHeader Fields\n${d.res.header.map(x => `  ${x.label || x.name}: ${x.value}`).join('\n')}\n\nLine Items\n${d.res.lines.map((l, i) => `  Line Item ${i + 1}\n${l.map(x => `    ${x.label || x.name}: ${x.value}`).join('\n')}`).join('\n')}\n`, 'text/plain');
  }
  async function dlMany(list) {
    list = list.filter(d => d.res); if (!list.length) return;
    if (list.length === 1) return dlRes(list[0], 'json');
    DAI.download('extraction_results.zip', await DAI.zip(list.map(d => ({ name: d.name.replace(/\.[^.]+$/, '') + '.json', data: JSON.stringify(DAI.resJson(d), null, 2) }))));
  }
  async function troubleshoot(d) {
    const sch = DAI.schema(d.schema); const tp = d.tpl && DAI.template(d.tpl);
    DAI.download(d.name.replace(/\.[^.]+$/, '') + '_troubleshooting.zip', await DAI.zip([{ name: d.name.replace(/\.[^.]+$/, '') + '.pdf', data: DAI.pdf(d) }, { name: 'document.json', data: JSON.stringify(DAI.resJson(d), null, 2) },
      { name: 'schema.json', data: JSON.stringify(DAI.schemaJson(sch, d.ver), null, 2) }, ...(tp ? [{ name: 'template.json', data: JSON.stringify(DAI.templateJson(tp), null, 2) }] : [])]));
    toast('Troubleshooting data downloaded');
  }
  // the files of an exported document
  DAI.exportFiles = d => [{ name: 'document.json', data: JSON.stringify({ doc: Object.assign({}, d, { id: undefined }), learn: ((DAI.store().learn || {})[d.schema]) || {} }) }, { name: 'schema.json', data: JSON.stringify(DAI.schemaJson(DAI.schema(d.schema)), null, 2) }, { name: d.name.replace(/\.[^.]+$/, '') + '.pdf', data: DAI.pdfText(d) }];
  async function exportDoc(d) {
    DAI.download(d.name.replace(/\.[^.]+$/, '') + '_export.zip', await DAI.zip(DAI.exportFiles(d)));
    toast('Document exported');
  }
  function importDoc() {
    DAI.pickFile('.zip', async f => {
      if (!f) return; let files; try { files = await DAI.unzip(f); } catch (e) { toast('The file is not a document export of SAP Document AI'); return; }
      const dec = new TextDecoder(); if (!files['document.json'] || !files['schema.json']) { toast('The .zip has no document.json and schema.json, so it is not a document export'); return; }
      const pack = JSON.parse(dec.decode(files['document.json'])); const sj = JSON.parse(dec.decode(files['schema.json']));
      const finish = name => { const sch = DAI.importSchemaJson(sj, name); const d = Object.assign(pack.doc, { id: guid(), schema: sch.id, client: S.dai.client, created: new Date().toISOString() }); d.res.header.forEach(x => { const f2 = DAI.ver(sch, d.ver).header.find(z => z.name === x.name); if (f2) x.fid = f2.id; }); DAI.store().docs.unshift(d); const st = DAI.store(); st.learn = st.learn || {}; st.learn[sch.id] = Object.assign({}, st.learn[sch.id] || {}, pack.learn || {}); commit(`Document ${d.name} imported`); };
      const sap = /^SAP_/.test(sj.name) && DAI.allSchemas().find(s => s.sap && s.name === sj.name);
      if (sap) { const d = Object.assign(pack.doc, { id: guid(), schema: sap.id, client: S.dai.client, created: new Date().toISOString() }); DAI.store().docs.unshift(d); commit(`Document ${d.name} imported`); return; }
      if (DAI.allSchemas().some(s => s.name === sj.name)) form({ title: 'Rename Schema', size: 'sm', cls: 'dai-frm', intro: `A schema named <b>${esc(sj.name)}</b> already exists in this client. Rename the imported schema.`, fields: [{ name: 'n', label: 'Name', req: true, value: sj.name + '_imported', validate: x => DAI.allSchemas().some(s => s.name === x) ? 'This name already exists' : '' }], submit: 'Import', onSubmit: v => finish(v.n) });
      else finish(sj.name);
    });
  }

  /* ---------- Select Document (upload) ---------- */
  function upState() {
    if (!U.up) { U.up = { type: 'invoice', schema: 'sap-inv', ver: '', tpl: '', files: [], tab: 'docs', mode: 'file', off: {} }; }
    return U.up;
  }
  const activeSchemas = type => DAI.allSchemas().filter(s => s.doc === type && s.versions.some(v => v.status === 'ACTIVE'));
  function upPane() {
    const u = upState(); const prem = DAI.premium();
    const schemas = activeSchemas(u.type); if (!schemas.some(s => s.id === u.schema)) u.schema = (schemas.find(s => s.sap) || schemas[0] || {}).id || '';
    const sch = DAI.schema(u.schema); const vers = sch ? sch.versions.filter(v => v.status === 'ACTIVE') : [];
    const tpls = DAI.store().templates.filter(tp => tp.status === 'ACTIVE' && tp.schema === u.schema);
    const ver = sch ? (DAI.ver(sch, u.ver || 1)) : null; const flds = ver ? ver.header.length + ver.line.length : 0; const on = ver ? [...ver.header, ...ver.line].filter(f => !u.off[f.id]).length : 0;
    const types = prem ? DAI.FILES_PREMIUM : DAI.FILES_BASE;
    const sel = (id, label, req, opts, val, ph) => `<div class="dai-fr"><ui5-label ${req ? 'required' : ''} show-colon>${label}</ui5-label><ui5-select id="${id}" class="dai-in">${ph ? `<ui5-option value="" ${!val ? 'selected' : ''}>${ph}</ui5-option>` : ''}${opts.map(([v, l]) => `<ui5-option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select></div>`;
    const docsTab = `<div class="dai-upbox"><div class="dai-uptb"><ui5-radio-button name="daiMode" text="file" data-cb="${cb(() => { u.mode = 'file'; })}" ${u.mode === 'file' ? 'checked' : ''}></ui5-radio-button><ui5-radio-button name="daiMode" text="folder" data-cb="${cb(() => { u.mode = 'folder'; })}" ${u.mode === 'folder' ? 'checked' : ''}></ui5-radio-button><ui5-button design="Emphasized" icon="add" id="daiUpAdd" tooltip="Add ${u.mode}" data-cb="${cb(addFiles)}"></ui5-button></div>
      <div class="dai-drop ${u.files.length ? '' : 'empty'}" id="daiDrop">${u.files.length ? u.files.map((f, i) => `<div class="dai-file"><ui5-icon name="${fileIcon(f.name)}" class="dai-fi"></ui5-icon><div class="dai-fn"><div>${esc(f.name)}</div><div class="dai-sub">File Size: ${mb(f.size)}</div>${f.err ? `<div class="dai-ferr">${esc(f.err)}</div>` : ''}</div>
        <div class="dai-prog"><div class="dai-bar"><i style="width:0"></i></div><div class="dai-pl"><span>Pending</span><span>0%</span></div></div>${ib('edit', 'Rename', () => renameFile(i))}${ib('delete', 'Remove', () => { u.files.splice(i, 1); render(); })}</div>`).join('')
        : `<div class="dai-dropin">${I('upload-to-cloud')}<div>Drop files here or choose <b>+</b></div><div class="dai-sub">Up to 50 files, each with up to 50 MB and 100 pages</div></div>`}</div></div>`;
    const fldTab = !ver ? '<p class="small muted" style="padding:1rem">Select a schema first.</p>' : ['header', 'line'].map(k => { const l = ver[k]; return `<div class="dai-upbox"><div class="dai-fsh"><b>${k === 'header' ? 'Header Fields' : 'Line Item Fields'} (${l.length})</b><span class="grow"></span><ui5-checkbox text="Select All" ${l.every(f => !u.off[f.id]) ? 'checked' : ''} data-cb="${cb(el => { l.forEach(f => { u.off[f.id] = !el.checked; }); render(); })}"></ui5-checkbox></div>
      ${l.length ? `<table class="dai-tbl"><tr><th></th><th>Field Name</th><th>Label</th><th>Data Type</th><th>Setup Type</th></tr>${l.map(f => `<tr><td class="dai-ck"><ui5-checkbox ${u.off[f.id] ? '' : 'checked'} data-cb="${cb(el => { u.off[f.id] = !el.checked; render(); })}"></ui5-checkbox></td><td>${esc(f.name)}</td><td>${esc(f.label)}</td><td>${esc(f.type)}</td><td>${esc(f.setup)}</td></tr>`).join('')}</table>` : '<p class="small muted">No fields.</p>'}</div>`; }).join('');
    return `<section class="dai-col dai-up"><div class="dai-uph"><h2>${t('Select Document')}</h2>
        <ui5-message-strip design="Information" hide-close-button>Select the document type and the documents you want to upload for extraction. You can upload up to <b><i>50</i></b> files. Each file can have a maximum size of <b><i>50 MB</i></b> and <b><i>100 pages</i></b>. ${prem ? `For the selected document type, only <b><i>${esc(u.type === 'paymentAdvice' ? types.replace(', OFT', ', OFT, XLS, XLSX') : types)}</i></b> files are supported.` : `Only <b><i>${types}</i></b> files are supported.`}</ui5-message-strip>
        <div class="dai-frm2">${sel('daiUpType', t('Document Type'), true, DAI.TYPES.map(([v, l]) => [v, l]), u.type)}${sel('daiUpSchema', t('Schema'), true, schemas.map(s => [s.id, s.name]), u.schema, schemas.length ? '' : 'No active schema for this document type')}
        ${sel('daiUpVer', 'Schema Version', false, vers.map(v => [v.v, 'Version ' + v.v]), u.ver, 'Choose a Schema Version')}${sel('daiUpTpl', t('Template'), false, [['auto', 'Detect automatically'], ...tpls.map(tp => [tp.id, tp.name])], u.tpl, 'Choose a Template')}</div></div>
      <div class="dai-uptabs"><a class="${u.tab === 'docs' ? 'on' : ''}" id="daiUpTabDocs" data-cb="${cb(() => { u.tab = 'docs'; render(); })}">Documents (${u.files.length})</a><a class="${u.tab === 'fields' ? 'on' : ''}" id="daiUpTabFields" data-cb="${cb(() => { u.tab = 'fields'; render(); })}">Extraction Fields (${on === flds ? flds : on + ' of ' + flds})</a><span class="dai-tsep">|</span>${ib('slim-arrow-down', 'Show field list', el => showMenu(el, [{ label: 'Header Fields', fn: () => { u.tab = 'fields'; render(); } }, { label: 'Line Item Fields', fn: () => { u.tab = 'fields'; render(); setTimeout(() => $$('.dai-fsh')[1]?.scrollIntoView(), 50); } }]))}</div>
      <div class="dai-upbody">${u.tab === 'docs' ? docsTab : fldTab}<div id="daiUpErr"></div></div>
      <div class="dai-foot"><ui5-button design="Emphasized" id="daiUpConfirm" data-cb="${cb(confirmUpload)}">${t('Confirm')}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.up = null; go(H('documents')); })}">${t('Cancel')}</ui5-button></div></section>`;
  }
  function upAfter() {
    const u = upState();
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', () => { fn(el.selectedOption ? el.selectedOption.getAttribute('value') : ''); render(); }); };
    on('daiUpType', v => { u.type = v; u.schema = ''; u.ver = ''; u.tpl = ''; u.off = {}; }); on('daiUpSchema', v => { u.schema = v; u.ver = ''; u.tpl = ''; u.off = {}; }); on('daiUpVer', v => { u.ver = v; }); on('daiUpTpl', v => { u.tpl = v; });
    const dz = document.getElementById('daiDrop'); if (dz) { ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); })); dz.addEventListener('dragleave', () => dz.classList.remove('over')); dz.addEventListener('drop', e => { e.preventDefault(); takeFiles([...e.dataTransfer.files]); }); }
  }
  function allowed(name) { const list = (DAI.premium() ? DAI.FILES_PREMIUM : DAI.FILES_BASE).split(', ').concat(DAI.premium() && upState().type === 'paymentAdvice' ? ['XLS', 'XLSX'] : []); return list.includes(ext(name)) || (ext(name) === 'TIF' && list.includes('TIFF')); }
  function takeFiles(files) {
    const u = upState(); const errs = [];
    files.forEach(f => { if (u.files.length >= 50) { errs.push(`${f.name}: you can upload a maximum of 50 files`); return; } if (!allowed(f.name)) { errs.push(`${f.name}: file type ${ext(f.name) || '(none)'} is not supported for this document type`); return; } if (f.size > 50 * 1048576) { errs.push(`${f.name}: the file is larger than 50 MB`); return; } const x = { name: f.name, size: f.size }; x.mark = DAI.fileMark(f).then(m => { x.sample = m; x.mark = null; }); u.files.push(x); });
    render(); if (errs.length) setTimeout(() => { const e = document.getElementById('daiUpErr'); if (e) e.innerHTML = `<ui5-message-strip design="Negative">${errs.map(esc).join('<br>')}</ui5-message-strip>`; }, 30);
  }
  function addFiles() {
    const u = upState(); const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; if (u.mode === 'folder') inp.webkitdirectory = true;
    inp.onchange = () => takeFiles([...inp.files]); inp.click();
  }
  function renameFile(i) {
    const u = upState(); const f = u.files[i]; const e = '.' + ext(f.name).toLowerCase();
    form({ title: 'Rename Document', size: 'sm', cls: 'dai-frm', fields: [{ name: 'n', label: 'Document Name', req: true, value: f.name.replace(/\.[^.]+$/, ''), hint: 'The file extension ' + e + ' is kept.' }], submit: 'Save', onSubmit: v => { f.name = v.n.trim() + e; render(); } });
  }
  async function confirmUpload() {
    const u = upState(); await Promise.all(u.files.map(f => f.mark).filter(Boolean)); const err = m => { const e = document.getElementById('daiUpErr'); if (e) e.innerHTML = `<ui5-message-strip design="Negative">${esc(m)}</ui5-message-strip>`; };
    if (!u.schema) return err('Select a schema. Ask your administrator to create and activate one if the list is empty.');
    if (!u.files.length) return err('Add at least one document.');
    const sch = DAI.schema(u.schema); const v = u.ver ? +u.ver : 1; const ver = DAI.ver(sch, v);
    if (!ver || ver.status !== 'ACTIVE') return err(`Version ${v} of schema ${sch.name} is not active. Choose an active schema version.`);
    const all = [...ver.header, ...ver.line]; const fields = all.some(f => u.off[f.id]) ? all.filter(f => !u.off[f.id]).map(f => f.id) : null;
    if (fields && !fields.length) return err('Select at least one extraction field.');
    let det = 0; u.files.forEach(f => { const d = DAI.newDoc({ name: f.name, sample: f.sample, type: u.type, schema: u.schema, ver: v, tpl: u.tpl, size: f.size, fields, fail: f.size === 0 }); if (d.tplDetected) det++; });
    const n = u.files.length; U.up = null; U.sel.docs = {}; go(H('documents'));
    commit(`${n} document${n > 1 ? 's' : ''} uploaded${u.tpl === 'auto' ? `; a matching template was detected for ${det}` : ''}`);
  }

  /* ---------- page preview ---------- */
  // what stands on the paper: coloured areas, lines, text and stamps. The workspace (js/daw-docs.js) draws its pages with it too
  DAI.ink = (d, s) => {
    const txt = d.blocks.map((b, i) => `<span class="dai-w ${b.b ? 'b' : ''}" data-i="${i}" style="left:${b.x * s}px;top:${(b.y - b.fs * 0.85) * s}px;font-size:${b.fs * s}px${b.c ? ';color:' + b.c : ''}">${esc(b.t)}</span>`).join('');
    const fills = (d.fills || []).map(f => `<i class="dai-fl" style="left:${f[0] * s}px;top:${f[1] * s}px;width:${f[2] * s}px;height:${f[3] * s}px;background:${f[4]}"></i>`).join('');
    const rules = d.rules.map(r => r[1] === r[3] ? `<i class="dai-rl" style="left:${r[0] * s}px;top:${r[1] * s}px;width:${(r[2] - r[0]) * s}px;height:1px"></i>` : `<i class="dai-rl" style="left:${r[0] * s}px;top:${r[1] * s}px;width:1px;height:${(r[3] - r[1]) * s}px"></i>`).join('');
    const stamps = (d.stamps || []).map(z => `<div class="dai-stamp" style="left:${z.x * s}px;top:${z.y * s}px;width:${z.w * s}px;height:${z.h * s}px;border-width:${2 * s}px;color:${z.c};font-size:${z.h * 0.34 * s}px;transform:rotate(${z.turn}deg)">${z.t.map((t, i) => `<b${i ? ' class="s"' : ''}>${esc(t)}</b>`).join('')}</div>`).join('');
    return fills + rules + txt + stamps;
  };
  DAI.pageHtml = (d, o = {}) => {
    const s = o.scale || 1; const res = o.res; const boxes = [];
    if (res && o.boxes !== false) {
      const push = (x, li) => { if (!x.box || x.value === '' || x.value == null) return; const b = DAI.band(x.conf); boxes.push(`<div class="dai-bb" data-f="${esc(x.fid)}" data-li="${li == null ? '' : li}" style="left:${x.box[0] * s}px;top:${x.box[1] * s}px;width:${x.box[2] * s}px;height:${x.box[3] * s}px;border-color:${DAI.bandColor(b)}"><span class="dai-bbt">${esc(x.label || x.name)}${li != null ? ' (Line Item ' + (li + 1) + ')' : ''}</span></div>`); };
      res.header.forEach(x => push(x)); res.lines.forEach((l, i) => l.forEach(x => push(x, i)));
    }
    return `<div class="dai-page" id="${o.id || 'daiPage'}" style="width:${612 * s}px;height:${792 * s}px">${DAI.ink(d, s)}${boxes.join('')}<div class="dai-draw" id="daiDraw"></div></div>`;
  };

  /* ---------- details ---------- */
  function detState(d) { if (!U.det || U.det.id !== d.id) U.det = { id: d.id, edit: false, draft: null, filt: 'all', zoom: 0, rot: 0, hcol: false, coll: {}, lcoll: {} }; return U.det; }
  function results(d, st) {
    const res = st.edit ? st.draft : d.res; const c = S.dai.ui.conf;
    const filtOk = x => st.filt === 'all' || (x.value !== '' && DAI.band(x.conf) === st.filt);
    const cats = S.dai.ui.cats;
    const inp = (x, li) => {
      const id = `daiV-${x.fid}-${li == null ? 'h' : li}`; const dk = `data-f="${esc(x.fid)}" data-li="${li == null ? '' : li}"`;
      if (!st.edit) return `<span class="dai-val">${esc(x.value)}</span>`;
      if (x.type === 'date') return `<ui5-date-picker id="${id}" class="dai-vin" ${dk} value-format="yyyy-MM-dd" format-pattern="yyyy-MM-dd" placeholder="e.g. 2025-12-31" value="${esc(x.value)}"></ui5-date-picker>`;
      if (x.type === 'list of values') { const f = fieldDef(d, x.fid, li != null); return `<ui5-select id="${id}" class="dai-vin" ${dk}><ui5-option value=""></ui5-option>${((f && f.lov) || []).map(o => `<ui5-option value="${esc(o.v)}" ${o.v === x.value ? 'selected' : ''}>${esc(o.l ? `${o.l} (${o.v})` : o.v)}</ui5-option>`).join('')}</ui5-select>`; }
      if (x.type === 'currency' || x.type === 'country/region') return `<ui5-input id="${id}" class="dai-vin" ${dk} value="${esc(x.value)}" show-suggestions><ui5-icon slot="icon" name="value-help"></ui5-icon>${(x.type === 'currency' ? ['AUD', 'CAD', 'CHF', 'CNY', 'EUR', 'GBP', 'INR', 'JPY', 'USD'] : ['AU', 'CA', 'CH', 'CN', 'DE', 'FR', 'GB', 'IN', 'JP', 'US']).map(v => `<ui5-suggestion-item text="${v}"></ui5-suggestion-item>`).join('')}</ui5-input>`;
      return `<ui5-input id="${id}" class="dai-vin" ${dk} value="${esc(x.value)}" ${x.type === 'number' ? 'type="Number"' : ''}></ui5-input>`;
    };
    const row = (x, li) => { const b = x.value !== '' ? DAI.band(x.conf) : ''; return `<tr class="dai-rr" data-f="${esc(x.fid)}" data-li="${li == null ? '' : li}"><td class="dai-lbl"><i class="dai-cb" style="background:${b ? DAI.bandColor(b) : 'transparent'}"></i>${esc(x.label || x.name)}</td><td>${!st.edit && byAI(d, x, li) ? `<a class="dai-wy" role="button" tabindex="0" title="Why this value?" aria-label="Why this value? ${esc(x.label || x.name)}" data-cb="${cb(() => whyDlg(d, x, li))}">${I('hint')}</a>` : ''}${inp(x, li)}</td></tr>`; };
    const hdr = res.header.filter(filtOk);
    let hb;
    if (cats && hdr.some(x => x.cat)) { const groups = {}; hdr.forEach(x => (groups[x.cat || '(No category)'] = groups[x.cat || '(No category)'] || []).push(x)); hb = Object.entries(groups).map(([g, l]) => `<tr class="dai-li"><td colspan="2"><a data-cb="${cb(() => { st.coll['c:' + g] = !st.coll['c:' + g]; render(); })}">${I(st.coll['c:' + g] ? 'navigation-right-arrow' : 'navigation-down-arrow')} ${esc(g)} (${l.length})</a></td></tr>${st.coll['c:' + g] ? '' : l.map(x => row(x)).join('')}`).join(''); }
    else hb = hdr.map(x => row(x)).join('');
    const lines = res.lines.map((l, i) => ({ l: l.filter(filtOk), i })).filter(x => x.l.length);
    const allColl = res.lines.every((l, i) => st.lcoll[i]);
    const sec = (key, title, n, body, coll) => `<div class="dai-rsec"><div class="dai-rsh"><b>${title} (${n})</b><span class="grow"></span>${ib(st.coll[key] ? 'expand-group' : 'collapse-group', st.coll[key] ? 'Expand' : 'Collapse', () => { st.coll[key] = !st.coll[key]; render(); })}${ib(coll ? 'navigation-down-arrow' : 'navigation-up-arrow', coll ? 'Expand all' : 'Collapse all', () => { if (key === 'li') res.lines.forEach((l, i) => { st.lcoll[i] = !coll; }); else st.coll[key] = !st.coll[key]; render(); })}</div>${st.coll[key] ? '' : `<table class="dai-rt"><tr><th>Label</th><th>Value</th></tr>${body || '<tr><td colspan="2" class="dai-nodata">No data</td></tr>'}</table>`}</div>`;
    const rng = [['low', 'arrow-bottom', `${c.low}% - ${c.med}%`, c.cLow], ['med', 'trend-down', `${c.med}% - ${c.high}%`, c.cMed], ['high', 'trend-up', `${c.high}% - 100%`, c.cHigh]];
    return `<div class="dai-rph">${st.edit ? '' : `<ui5-button design="Emphasized" id="daiEdit" ${d.status === 'DONE' && DAI.canEdit() ? '' : 'disabled'} tooltip="${d.status === 'CONFIRMED' ? 'Confirmed documents can no longer be changed' : ''}" data-cb="${cb(() => startEdit(d))}">${t('Edit')}</ui5-button>`}
        <ui5-button design="Emphasized" icon="download" end-icon="slim-arrow-down" id="daiDlRes" tooltip="Download extraction results" data-cb="${cb(el => showMenu(el, ['csv', 'json', 'txt'].map(f => ({ label: f, fn: () => dlRes(Object.assign({}, d, { res }), f) }))))}"></ui5-button>${ib('decline', 'Close', () => { if (st.edit) return cancelEdit(d, () => go(H('documents'))); go(H('documents')); }, 'id="daiCloseDet"')}</div>
      <div class="dai-rpb"><div class="dai-confl">Extraction Confidence Range:</div><div class="dai-conf">${rng.map(([k, ic, l, col]) => `<a class="dai-cr ${st.filt === k ? 'on' : ''}" style="background:${col}" data-cb="${cb(() => { st.filt = st.filt === k ? 'all' : k; render(); })}">${I(ic)} ${l}</a>`).join('')}<a class="dai-cr all ${st.filt === 'all' ? 'on' : ''}" data-cb="${cb(() => { st.filt = 'all'; render(); })}">All</a></div>
        ${sec('hf', t('Header Fields'), res.header.length, hb, st.coll.hf)}
        ${sec('li', t('Line Items'), res.lines.length, lines.map(({ l, i }) => `<tr class="dai-li"><td colspan="2"><a data-cb="${cb(() => { st.lcoll[i] = !st.lcoll[i]; render(); })}">${I(st.lcoll[i] ? 'navigation-right-arrow' : 'navigation-down-arrow')} Line Item ${i + 1}</a>${st.edit ? ib('delete', 'Delete line item', () => { st.draft.lines.splice(i, 1); autosave(d); render(); }) : ''}</td></tr>${st.lcoll[i] ? '' : l.map(x => row(x, i)).join('')}`).join('') + (st.edit && DAI.ver(DAI.schema(d.schema), d.ver).line.length ? `<tr><td colspan="2"><a id="daiAddLine" data-cb="${cb(() => { addLine(d, st); })}">${I('add')} Add Line Item</a></td></tr>` : ''), allColl)}</div>
      ${st.edit ? `<div class="dai-rpf"><ui5-checkbox text="Autosave" id="daiAutosave" ${S.dai.ui.autosave ? 'checked' : ''} data-cb="${cb(el => { S.dai.ui.autosave = el.checked; save(); })}"></ui5-checkbox><span class="grow"></span><ui5-button design="Emphasized" id="daiSave" data-cb="${cb(() => saveEdit(d))}">${t('Save')}</ui5-button><ui5-button design="Transparent" id="daiConfirm" data-cb="${cb(() => confirmDoc(d))}">${t('Confirm')}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => cancelEdit(d))}">${t('Cancel')}</ui5-button></div>` : ''}`;
  }
  // read with generative AI: only then the texts of the schema decide about the value
  function byAI(d, x, li) {
    if (x.ed || !DAI.premium()) return false; if (x.m) return x.m === 'ai' || x.m === 'il';
    const f = x.value === '' && fieldDef(d, x.fid, li != null); return !!f && f.setup === 'auto' && !(f.ext && d.type !== 'custom');
  }
  function whyDlg(d, x, li) {
    const f = fieldDef(d, x.fid, li != null); const sch = DAI.schema(d.schema); if (!f || !sch) return;
    // line items can be added and deleted, so the row of the page comes from the boxes
    let row = null; if (li != null) { const z = (d.res.lines[li] || []).find(y => y.box); const at = z ? DAI.blocksIn(d, z.box).map(i => d.blocks[i].li).find(i => i != null) : null; row = at == null ? li : at; }
    if (x.m === 'il') { const e = DAI.learned(d, f, row); infoDlg('Why this value?', `<p style="margin-top:0"><b>${esc(x.label || x.name)}</b>${li != null ? `, line item ${li + 1}` : ''}, ${esc(d.name)}</p><p>${x.value === '' ? 'The field stays empty' : `Value: <b>${esc(x.value)}</b>${x.raw != null ? ` (on the page: ${esc(x.raw)})` : ''}`}. This comes from <b>instant learning</b>: the service follows the last confirmed document with the same layout${e ? `, <b>${esc(e.from)}</b>` : ''}.</p><p class="small muted">A help of this practice site, not a feature of SAP Document AI.</p>`, 'sm'); return; }
    const r = DAI.gen.run(d, f, row, DAI.descOf(sch, DAI.ver(sch, d.ver))); const now2 = r.out ? r.out.value : '';
    infoDlg('Why this value?', `<p style="margin-top:0"><b>${esc(x.label || x.name)}</b>${li != null ? `, line item ${li + 1}` : ''}, ${esc(d.name)}</p>${now2 === x.value ? '' : `<ui5-message-strip design="Information" hide-close-button style="margin-bottom:.5rem">The schema has changed since this document was read (then: ${x.value === '' ? 'no value' : `<b>${esc(x.value)}</b>`}). Below you see the result with the present texts. Upload the document again to read it with them.</ui5-message-strip>`}${DAI.gen.explain(d, f, row, DAI.descOf(sch, DAI.ver(sch, d.ver)))}`, 'wide');
  }

  /* ---------- hover over a field name: name, description, confidence and raw value ---------- */
  let TIP = null; let tipT = 0; let tipAt = null;
  const hideTip = () => { clearTimeout(tipT); tipAt = null; if (TIP) { TIP.replaceWith(''); TIP = null; } };
  function showTip(cell) {
    const tr = cell.closest('.dai-rr'); const d = CTX.product === 'document-ai' && DAI.doc(CTX.parts[1]); if (!tr || !d || !d.res) return hideTip();
    const st = detState(d); const res = st.edit ? st.draft : d.res; const li = tr.dataset.li; const x = (li === '' ? res.header : res.lines[+li] || []).find(z => z.fid === tr.dataset.f); if (!x) return hideTip();
    const f = fieldDef(d, x.fid, li !== '') || {}; const raw = x.raw != null ? x.raw : x.value;
    hideTip(); tipAt = cell; TIP = document.createElement('div'); TIP.className = 'dai-tip'; TIP.setAttribute('role', 'tooltip');
    TIP.innerHTML = [['Name', x.name], ['Description', f.desc], ['Confidence', x.value === '' ? '' : Math.round(x.conf * 100) + '%'], ['Raw Value', raw]].map(([k, v]) => `<div><b>${k}:</b> ${esc(v || '-')}</div>`).join('');
    document.body.appendChild(TIP); placeTip();
  }
  function placeTip() {
    const r = tipAt.getBoundingClientRect(); const w = TIP.offsetWidth; const h = TIP.offsetHeight;
    TIP.style.left = Math.max(8, Math.min(r.left + 12, innerWidth - w - 8)) + 'px'; TIP.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
  }
  const lblOf = e => e.target && e.target.closest ? e.target.closest('.dai-rr .dai-lbl') : null;
  document.addEventListener('mouseover', e => { const c = lblOf(e); if (c && c === tipAt) return; hideTip(); if (c) { tipAt = c; tipT = setTimeout(() => showTip(c), 350); } });
  document.addEventListener('click', e => { const c = lblOf(e); if (c) showTip(c); else hideTip(); });
  // the text goes along with its label while the results scroll, until the label leaves the pane
  document.addEventListener('scroll', e => {
    if (!TIP || !e.target.contains || !e.target.contains(tipAt)) return; const r = tipAt.getBoundingClientRect(); const box = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    if (r.bottom <= box.top || r.top >= box.bottom) hideTip(); else placeTip();
  }, true);
  window.addEventListener('hashchange', hideTip);

  function fieldDef(d, fid, line) { const v = DAI.ver(DAI.schema(d.schema), d.ver); return v && (line ? v.line : v.header).find(f => f.id === fid); }
  function addLine(d, st) { const v = DAI.ver(DAI.schema(d.schema), d.ver); st.draft.lines.push(v.line.filter(f => !d.fields || d.fields.includes(f.id)).map(f => ({ fid: f.id, name: f.name, label: f.label, type: f.type, value: '', conf: 0, box: null, cat: f.cat || '' }))); autosave(d); render(); }
  function startEdit(d) { const st = detState(d); st.edit = true; st.draft = clone(d.res); st.dirty = false; DAI.ui.editing = true; render(); }
  function autosave(d) { const st = detState(d); st.dirty = true; if (S.dai.ui.autosave) { keepFirst(d); d.res = clone(st.draft); DAI.sampleChanged(d); save(); } }
  // the values of the service stay available (REST API: extractedValues=true) and show what a person corrected
  const keepFirst = DAI.keepFirst = d => { if (!d.res0) d.res0 = clone(d.res); };
  function saveEdit(d, quiet) { const st = detState(d); keepFirst(d); d.res = clone(st.draft); d.edited = now(); DAI.sampleChanged(d); if (window.PR) PR.emit('dai-edit', { doc: d.id, type: d.type, schema: d.schema }); st.dirty = false; if (!quiet) { st.edit = false; DAI.ui.editing = false; } save(); if (!quiet) commit('Changes saved'); }
  function cancelEdit(d, then) {
    const st = detState(d); const done = () => { st.edit = false; st.draft = null; DAI.ui.editing = false; if (then) then(); else render(); };
    if (st.dirty && !S.dai.ui.autosave) confirmDlg('Discard Changes', 'You have unsaved changes. Discard them?', done, 'Discard'); else done();
  }
  // confirms a document with the values res (also used by the REST API); with instant learning it becomes the example for its layout.
  // Returns the labels of the corrected fields that the next extractions read better
  DAI.confirm = (d, res) => {
    keepFirst(d); const learnt = DAI.learnFrom(d, res); d.res = clone(res); [...d.res.header, ...d.res.lines.flat()].forEach(x => { if (x.value !== '') x.conf = 1; });
    d.status = 'CONFIRMED'; d.confirmed = now(); DAI.sampleChanged(d); return learnt;
  };
  function confirmDoc(d) {
    const st = detState(d);
    form({ title: 'Confirm Extracted Values?', size: 'sm', html: `<p style="margin:0">Make sure that you've validated the extraction results against the document. You can't change the values after confirming them.</p>`, submit: 'Confirm',
      onSubmit: () => {
        const after = st.draft; const learnt = DAI.confirm(d, after); st.edit = false; st.draft = null; DAI.ui.editing = false;
        const fixed = !DAI.learns() && DAI.premium() && [...after.header, ...after.lines.flat()].some(x => x.ed);
        commit('Document confirmed' + (fixed ? '. Instant learning is off (configuration key enableInstantLearning), so your corrections count for this document only' : learnt.length ? `. Instant learning uses your corrections for: ${learnt.slice(0, 4).join(', ')}${learnt.length > 4 ? '…' : ''}` : ''));
      } });
  }
  // Assign Field: after drawing a box on the page preview, or double-clicking a box in edit mode
  function assignField(d, o) {
    const st = detState(d); const ver = DAI.ver(DAI.schema(d.schema), d.ver);
    const v = { kind: o.li != null && o.li !== '' ? 'line' : 'header', fid: o.fid || '', li: o.li != null && o.li !== '' ? +o.li : 0, value: o.value || '' };
    if (!ver.header.length && !ver.line.length) { toast('The schema of this document has no fields to assign'); return; }
    // a popover next to the selected area, like the real Assign Field popup
    $$('.dai-afanc').forEach(x => x.remove()); $$('ui5-popover.dai-af').forEach(x => x.remove());
    const anc = document.createElement('div'); anc.className = 'dai-afanc'; const ar = o.at || [innerWidth / 2, innerHeight / 3, 1, 1]; anc.style.cssText = `position:fixed;left:${ar[0]}px;top:${ar[1]}px;width:${ar[2]}px;height:${ar[3]}px;pointer-events:none`; document.body.appendChild(anc);
    const dlg = document.createElement('ui5-popover'); dlg.className = 'dai-af'; dlg.setAttribute('header-text', 'Assign Field'); dlg.setAttribute('placement', 'Bottom'); dlg.setAttribute('prevent-initial-focus', ''); dlg.style.width = '19rem';
    document.body.appendChild(dlg); dlg.opener = anc; requestAnimationFrame(() => { dlg.open = true; });
    const close = () => { dlg.open = false; }; dlg.addEventListener('close', () => { setTimeout(() => { dlg.remove(); anc.remove(); }, 0); });
    const draw = () => {
      const list = v.kind === 'header' ? ver.header : ver.line; if (!list.some(f => f.id === v.fid)) v.fid = (list[0] || {}).id || '';
      dlg.innerHTML = `<div class="dlg-content dai-frmc"><div class="dai-fr"><ui5-label required show-colon>Field Type</ui5-label><ui5-segmented-button id="daiAfKind">${[['header', 'Header'], ['line', 'Line Item']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${v.kind === k ? 'selected' : ''} ${k === 'line' && !ver.line.length ? 'disabled' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button></div>
        ${v.kind === 'line' ? `<div class="dai-fr"><ui5-label required show-colon>Line Item</ui5-label><ui5-select id="daiAfLi">${st.draft.lines.map((l, i) => `<ui5-option value="${i}" ${i === v.li ? 'selected' : ''}>Line Item ${i + 1}</ui5-option>`).join('')}<ui5-option value="new" ${v.li >= st.draft.lines.length ? 'selected' : ''}>New Line Item</ui5-option></ui5-select></div>` : ''}
        <div class="dai-fr"><ui5-label required show-colon>Field</ui5-label><ui5-select id="daiAfField">${list.map(f => `<ui5-option value="${f.id}" ${f.id === v.fid ? 'selected' : ''}>${esc(f.label || f.name)}</ui5-option>`).join('')}</ui5-select></div>
        <div class="dai-fr"><ui5-label show-colon>Value</ui5-label><ui5-textarea id="daiAfVal" rows="3" value="${esc(v.value)}"></ui5-textarea></div></div>
        <div slot="footer" class="dlg-foot">${o.existing ? `<ui5-button design="Negative" id="daiAfDel" data-cb="${cb(() => { const x = find(); if (x) x.box = null; autosave(d); close(); render(); })}">Delete</ui5-button><span class="grow"></span>` : ''}<ui5-button design="Emphasized" id="daiAfApply" data-cb="${cb(apply)}">Apply</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
      $('#daiAfKind', dlg).addEventListener('selection-change', e => { read(); v.kind = e.detail.selectedItems[0].dataset.k; draw(); });
      const li = $('#daiAfLi', dlg); if (li) li.addEventListener('change', () => { read(); });
      $('#daiAfField', dlg).addEventListener('change', () => read());
    };
    const read = () => { const f = $('#daiAfField', dlg); if (f && f.selectedOption) v.fid = f.selectedOption.getAttribute('value'); const li = $('#daiAfLi', dlg); if (li && li.selectedOption) { const x = li.selectedOption.getAttribute('value'); v.li = x === 'new' ? st.draft.lines.length : +x; } const t2 = $('#daiAfVal', dlg); if (t2) v.value = t2.value; };
    const find = () => v.kind === 'header' ? st.draft.header.find(x => x.fid === v.fid) : (st.draft.lines[v.li] || []).find(x => x.fid === v.fid);
    const apply = () => {
      read(); if (!v.fid) return;
      if (v.kind === 'line' && v.li >= st.draft.lines.length) { st.draft.lines.push(ver.line.filter(f => !d.fields || d.fields.includes(f.id)).map(f => ({ fid: f.id, name: f.name, label: f.label, type: f.type, value: '', conf: 0, box: null, cat: f.cat || '' }))); }
      let x = find(); const f = (v.kind === 'header' ? ver.header : ver.line).find(z => z.id === v.fid);
      if (!x) { x = { fid: f.id, name: f.name, label: f.label, type: f.type, value: '', conf: 0, box: null, cat: f.cat || '' }; (v.kind === 'header' ? st.draft.header : st.draft.lines[v.li]).push(x); }
      x.value = DAI.norm(v.value, f.type); delete x.raw; if (x.value !== v.value) x.raw = v.value; x.ed = 1; x.conf = 1; if (o.box) x.box = o.box; autosave(d); close(); render();
      setTimeout(() => { const r = document.querySelector(`.dai-rr[data-f="${x.fid}"][data-li="${v.kind === 'line' ? v.li : ''}"]`); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('hl'); } }, 60);
    };
    draw();
  }
  function detailAfter(d) {
    const st = detState(d); const s = scaleOf(st);
    // value edits
    $$('.dai-vin').forEach(el => ['change', 'input'].forEach(ev => el.addEventListener(ev, () => {
      const li = el.dataset.li; const x = li === '' ? st.draft.header.find(z => z.fid === el.dataset.f) : (st.draft.lines[+li] || []).find(z => z.fid === el.dataset.f); if (!x) return;
      const nv = el.tagName === 'UI5-SELECT' ? (el.selectedOption ? el.selectedOption.getAttribute('value') : '') : el.value; if (nv === x.value) return; x.value = nv; x.ed = 1; x.conf = nv ? 1 : 0; if (!nv) x.box = null; autosave(d);
      const bar = el.closest('tr')?.querySelector('.dai-cb'); if (bar) bar.style.background = nv ? DAI.bandColor('high') : 'transparent';
    })));
    // row hover highlights the box
    $$('.dai-rr').forEach(r => { r.addEventListener('mouseenter', () => { const b = document.querySelector(`.dai-bb[data-f="${r.dataset.f}"][data-li="${r.dataset.li}"]`); if (b) { b.classList.add('hl'); } }); r.addEventListener('mouseleave', () => $$('.dai-bb.hl').forEach(b => b.classList.remove('hl'))); });
    $$('.dai-bb').forEach(b => {
      b.addEventListener('click', () => { $$('.dai-rr.hl').forEach(x => x.classList.remove('hl')); const r = document.querySelector(`.dai-rr[data-f="${b.dataset.f}"][data-li="${b.dataset.li}"]`); if (r) { r.classList.add('hl'); r.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
      b.addEventListener('dblclick', e => { if (!st.edit) return; e.stopPropagation(); const li = b.dataset.li; const x = li === '' ? st.draft.header.find(z => z.fid === b.dataset.f) : st.draft.lines[+li].find(z => z.fid === b.dataset.f); const br = b.getBoundingClientRect(); assignField(d, { fid: b.dataset.f, li: li === '' ? null : +li, value: x ? x.value : '', existing: true, at: [br.left, br.top, br.width, br.height] }); });
    });
    // draw a box to select a value (edit mode)
    const pg = document.getElementById('daiPage'); if (!pg || !st.edit) return;
    pg.classList.add('cross');
    const start = e => { const r = pg.getBoundingClientRect(); DRAG = { d, s, start: [e.clientX - r.left, e.clientY - r.top] }; const dr = document.getElementById('daiDraw'); dr.style.cssText = `display:block;left:${DRAG.start[0]}px;top:${DRAG.start[1]}px;width:0;height:0`; };
    pg.addEventListener('mousedown', e => { if (e.button !== 0) return; e.preventDefault(); start(e); });
    // a finger or a pen draws too (.dai-page.cross has touch-action: none); a mouse uses the mouse events above
    pg.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && e.isPrimary) start(e); });
  }
  // the scroll positions of a document stay when its page is drawn again (Edit, Save, another value)
  function keepScroll(d) {
    if ((U.scr || {}).id !== d.id) U.scr = { id: d.id, at: {} };
    const at = U.scr.at;
    ['.dai-fcl.det', '.dai-rpb', '.dai-pscroll'].forEach(q => { const el = document.querySelector(q); if (!el) return;
      if (at[q]) [el.scrollTop, el.scrollLeft] = at[q];
      el.addEventListener('scroll', () => { at[q] = [el.scrollTop, el.scrollLeft]; }, { passive: true }); });
  }
  // the listeners for drawing a selection box on the page preview; they live on the window, so a box may end outside of the page
  let DRAG = null;
  const dpt = e => { const pg = document.getElementById('daiPage'); const r = pg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const drag = e => { if (!DRAG || !document.getElementById('daiPage')) return; const p = dpt(e); const a = DRAG.start; const dr = document.getElementById('daiDraw'); dr.style.left = Math.min(p[0], a[0]) + 'px'; dr.style.top = Math.min(p[1], a[1]) + 'px'; dr.style.width = Math.abs(p[0] - a[0]) + 'px'; dr.style.height = Math.abs(p[1] - a[1]) + 'px'; };
  const drop = e => {
    if (!DRAG) return; const g = DRAG; DRAG = null; if (!document.getElementById('daiPage')) return; const p = dpt(e); const a = g.start; const s = g.s; const d = g.d; document.getElementById('daiDraw').style.display = 'none';
    const rect = [Math.min(a[0], p[0]) / s, Math.min(a[1], p[1]) / s, Math.abs(p[0] - a[0]) / s, Math.abs(p[1] - a[1]) / s]; if (rect[2] < 3 || rect[3] < 3) return;
    const idx = DAI.blocksIn(d, rect); if (!idx.length) { toast('No text in the selected area'); return; }
    const box = DAI.union(idx.map(i => DAI.brect(d.blocks[i]))); const value = idx.map(i => d.blocks[i].t).join(' ').replace(/,$/, '');
    const pr = document.getElementById('daiPage').getBoundingClientRect(); assignField(d, { value, box, li: d.blocks[idx[0]].li != null ? d.blocks[idx[0]].li : null, at: [pr.left + box[0] * s, pr.top + box[1] * s, box[2] * s, box[3] * s] });
  };
  window.addEventListener('mousemove', drag); window.addEventListener('mouseup', drop);
  window.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') drag(e); });
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') drop(e); });
  window.addEventListener('pointercancel', () => { if (!DRAG) return; DRAG = null; const dr = document.getElementById('daiDraw'); if (dr) dr.style.display = 'none'; });
  const scaleOf = st => { const base = U.previewW ? (U.previewW - 48) / 612 : 1; return Math.max(0.4, base * (1 + st.zoom * 0.25)); };
  function detail(d) {
    const st = detState(d); const s = scaleOf(st); const sch = DAI.schema(d.schema); const tp = d.tpl && DAI.template(d.tpl);
    const canTpl = d.status === 'DONE' || d.status === 'CONFIRMED';
    const tpls = DAI.store().templates.filter(x => x.schema === d.schema);
    const actions = `<div class="dai-acts">${DAI.isAdmin() ? `<a id="daiAddTpl" class="${canTpl && tpls.length && !st.edit ? '' : 'dis'}" data-cb="${cb(() => addToTemplate(d))}">Add to Template</a><a id="daiCreateTpl" class="${d.status === 'DONE' ? '' : 'dis'}" title="${d.status === 'CONFIRMED' ? 'A template can be created before the document is confirmed' : ''}" data-cb="${cb(() => DAI.createTemplateFromDoc(d))}">Create Template</a>` : ''}<a id="daiDelDoc" data-cb="${cb(() => delDocs([d]))}">${t('Delete')}</a><a id="daiDownload" data-cb="${cb(() => DAI.download(d.name.replace(/\.[^.]+$/, '') + '.pdf', DAI.pdf(d)))}">Download</a>${ib('overflow', 'More', el => showMenu(el, [{ label: 'Export Document', icon: 'outbox', disabled: d.status !== 'CONFIRMED', fn: () => exportDoc(d) }, { label: 'Download Troubleshooting Data', icon: 'wrench', fn: () => troubleshoot(d) }]))}</div>`;
    const head = `<div class="dai-dhh"><div class="dai-dtrow"><h2>${esc(d.name)}</h2><span class="grow"></span>${actions}</div>
      ${st.hcol ? '' : `<div class="dai-hdr"><div class="dai-av">${I('pdf-attachment')}</div><div class="dai-hf"><div>${t('Document Type')}: ${esc(DAI.typeName(d.type))}</div><div>${t('Upload Date')}: ${longDay(d.created)}</div></div>
        <div class="dai-hf"><div>${t('Schema')}: ${sch ? (DAI.isAdmin() ? `<a href="${H('schemas', sch.id)}">${esc(sch.name)}</a>` : esc(sch.name)) : '-'}</div><div>Schema Version: ${d.ver}</div>${tp ? `<div>${t('Template')}: ${DAI.isAdmin() ? `<a href="${H('templates', tp.id)}">${esc(tp.name)}</a>` : esc(tp.name)}${d.tplDetected ? ' (detected)' : ''}</div>` : ''}</div>
        <div class="dai-hf"><div>${t('Status')}:</div><div class="dai-bigst">${stLink(d.status)}${ib('inspection', 'Download Troubleshooting Data', () => troubleshoot(d), 'id="daiTrouble"')}</div></div></div>`}
      <div class="dai-hctl">${ib(st.hcol ? 'slim-arrow-down' : 'slim-arrow-up', st.hcol ? 'Expand Header' : 'Collapse Header', () => { st.hcol = !st.hcol; render(); })}${ib('pushpin-off', 'Pin Header', () => toast('Header pinned'))}</div></div>`;
    const ptb = `<div class="dai-ptb">${ib('undo', 'Rotate Left', () => { st.rot = (st.rot + 270) % 360; render(); })}${ib('redo', 'Rotate Right', () => { st.rot = (st.rot + 90) % 360; render(); })}<ui5-select class="dai-pgsel" id="daiPgSel"><ui5-option selected>1</ui5-option></ui5-select><span>/ 1</span>${ib('navigation-up-arrow', 'Previous Page', () => {}, 'disabled')}${ib('navigation-down-arrow', 'Next Page', () => {}, 'disabled')}
      <span class="grow"></span>${ib('zoom-in', 'Zoom In', () => { st.zoom = Math.min(st.zoom + 1, 6); render(); })}${ib('zoom-out', 'Zoom Out', () => { st.zoom = Math.max(st.zoom - 1, -2); render(); })}<ui5-button design="Transparent" data-cb="${cb(() => { st.zoom = 0; st.rot = 0; render(); })}">Fit Width</ui5-button>${ib('sys-help', 'How to select values', () => infoDlg('Select Values on the Page', '<p>In edit mode, hover over the page preview: the pointer becomes a crosshair. Hold down the left mouse button and draw a box around the value, then choose the field in <b>Assign Field</b> and <b>Apply</b>.</p><p>To remove a box, double-click it and choose <b>Delete</b>. Hover over a field on the right to see its box.</p>', 'sm'))}</div>`;
    let body;
    if (d.status === 'PENDING') body = `<div class="dai-pend"><ui5-busy-indicator active size="L"></ui5-busy-indicator><p>Extracting header fields and line items. An average document takes about 30 seconds.</p></div>`;
    else body = `<div class="dai-pwrap" style="${st.rot ? `transform:rotate(${st.rot}deg);transform-origin:center ${st.rot === 180 ? 'center' : '396px'}` : ''}">${DAI.pageHtml(d, { scale: s, res: st.edit ? st.draft : d.res })}</div>`;
    const right = d.status === 'PENDING' ? `<div class="dai-rph">${ib('decline', 'Close', () => go(H('documents')))}</div><div class="dai-pend small">The extraction results appear when the status changes from PENDING to DONE.</div>`
      : d.status === 'FAILED' ? `<div class="dai-rph">${ib('decline', 'Close', () => go(H('documents')))}</div><ui5-message-strip design="Negative" hide-close-button style="margin:1rem">Document processing failed. The file could not be read (it is empty or damaged). Upload the document again.</ui5-message-strip>`
      : results(d, st);
    return `<section class="dai-col dai-mid">${head}<div class="dai-prev" id="daiPrev">${d.status === 'FAILED' ? '' : ptb}<div class="dai-pscroll">${d.status === 'FAILED' ? '<div class="dai-pend">No page preview: processing failed.</div>' : body}</div></div></section><div class="dai-split">${I('vertical-grip')}</div><section class="dai-col dai-res">${right}</section>`;
  }
  function addToTemplate(d) {
    const st = DAI.store(); const list = st.templates.filter(x => x.schema === d.schema);
    if (!list.length) { toast('No template uses the schema of this document'); return; }
    form({ title: 'Add to Template', size: 'sm', cls: 'dai-frm', fields: [{ name: 't', label: 'Template', type: 'select', req: true, value: list[0].id, placeholder: false, options: list.map(x => ({ v: x.id, l: `${x.name} (${x.status})` })) }], submit: 'Add',
      onSubmit: v => { const tp = DAI.template(v.t); if ((tp.docs || []).some(a => a.id === d.id)) return 'This document is already associated with the template.'; if ((tp.docs || []).length >= 5) return 'You can add a maximum of 5 documents to a template.'; if (tp.status === 'ACTIVE') return 'Deactivate the template before you add documents to it.'; DAI.associate(tp, d); commit(`Document added to template ${tp.name}`); } });
  }

  /* ---------- the page ---------- */
  DAI.pages.documents = (ctx) => {
    const id = ctx.parts[1];
    if (id === 'upload') return { html: `<div class="dai-fcl two">${listCol(true)}<div class="dai-split">${I('vertical-grip')}</div>${upPane()}</div>`, after: () => { wire(); upAfter(); } };
    if (id) {
      const d = DAI.doc(id);
      if (!d) return { html: `<div class="dai-fcl">${listCol(false)}</div>`, after: () => { wire(); toast('The document was not found in this client'); } };
      return { title: d.name, html: `<div class="dai-fcl det">${detail(d)}</div>`, after: () => { const pv = document.getElementById('daiPrev'); const w = pv ? pv.clientWidth : 0; if (w && Math.abs((U.previewW || 0) - w) > 20) { U.previewW = w; render(); return; } detailAfter(d); keepScroll(d); } };
    }
    U.det = null; U.scr = null; DAI.ui.editing = false;
    return { html: `<div class="dai-fcl">${listCol(false)}</div>`, after: wire };
  };
})();
