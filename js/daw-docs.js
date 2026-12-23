/* SAP Document AI workspace: All Documents, upload (manual and with AI), document details (Document Extraction, Change Log, Message Logs),
   editing incl. table tools and the Annotation Panel, confirm/reopen/reject/retry, downloads and exports, Schema Studio, Documents by Schema Version.
   Sources: SAP Help pages All Documents, Upload Documents Manually (with AI), View and Edit Documents Needing Review, Editing Extraction Results for Tables,
   View Aggregated Values, Change Log, Message Logs, Retry Document Extraction, Schema Studio (+ subpages), Delete Documents, Instant Learning,
   Download Document and Extraction Data, Documents by Schema Version; tutorial screenshot app.png. */
(function () {
  const H = DAW.H; const I = DAW.I; const ib = DAW.ib; const U = DAW.ui;
  const fmtD = iso => iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  DAW.fmtD = fmtD;
  const pct = c => Math.round((c || 0) * 100) + '%';
  const band = (c, rng) => { const p = (c || 0) * 100; const r = rng || [50, 80]; return p >= r[1] ? 'high' : p > r[0] ? 'med' : 'low'; };
  DAW.band = band;
  const BCOL = { high: '#36a41d', med: '#e76500', low: '#d20a0a' };

  /* ---------- All Documents ---------- */
  const EDIT_ST = ['All', 'Own Draft', 'Locked by Another User', 'Unsaved Changes by Another User', 'No Changes'];
  const ST_OPTS = [['excl', 'All (Exclude Rejected)'], ['all', 'All'], ...Object.entries(DAW.STATUS).map(([k, v]) => [k, v[0]])];
  const filt = () => U.df || (U.df = { q: '', edit: 'All', name: '', st: 'excl', type: '', schema: '', ver: '', cFrom: '', cTo: '', mFrom: '', mTo: '' });
  const COLS = [['name', 'Document Name', 1], ['created', 'Created', 1], ['changed', 'Changed', 1], ['status', 'Status', 1], ['type', 'Document Type', 0], ['schema', 'Schema', 0], ['ver', 'Schema Version', 0], ['by', 'Created By', 0], ['conf', 'Document Confidence', 0]];
  const colsOn = () => S.dai.wsCols || (S.dai.wsCols = COLS.filter(c => c[2]).map(c => c[0]));
  function applied(list, quick, extra) {
    const f = U.dfApplied || filt(); const q = (f.q || '').toLowerCase();
    return list.filter(d => {
      if (quick && quick !== 'all') { if (quick === 'mine') { if (d.by !== DAW.me()) return false; } else if (d.status !== quick) return false; }
      if (f.st === 'excl' && d.status === 'rejected') return false; if (f.st && !['excl', 'all'].includes(f.st) && d.status !== f.st) return false;
      if (f.edit === 'Own Draft' && !(d.draft && d.draftBy === DAW.me())) return false; if (f.edit === 'No Changes' && d.draft) return false;
      if ((f.edit === 'Locked by Another User' || f.edit === 'Unsaved Changes by Another User') && !(d.draft && d.draftBy !== DAW.me())) return false;
      if (f.name && !d.name.toLowerCase().includes(f.name.toLowerCase())) return false;
      if (f.type && d.type !== f.type) return false; if (f.schema && d.schema !== f.schema) return false; if (f.ver && String(d.ver) !== String(f.ver)) return false;
      const day = iso => iso.slice(0, 10);
      if (f.cFrom && day(d.created) < f.cFrom) return false; if (f.cTo && day(d.created) > f.cTo) return false; if (f.mFrom && day(d.changed) < f.mFrom) return false; if (f.mTo && day(d.changed) > f.mTo) return false;
      // search by document name and extracted values
      if (q && !d.name.toLowerCase().includes(q) && !(d.res && DAW.allCells(d.res).some(c => String(c.x.v).toLowerCase().includes(q)))) return false;
      if (extra && !extra(d)) return false;
      return true;
    }).sort((a, b) => { const so = U.dsort || { by: 'created', desc: true }; const va = a[so.by] ?? ''; const vb = b[so.by] ?? ''; return (va > vb ? 1 : va < vb ? -1 : 0) * (so.desc ? -1 : 1); });
  }
  function cell(d, k, extraCols) {
    const s = DAW.schema(d.schema);
    switch (k) {
      case 'name': return `<b class="daw-dn">${esc(d.name)}</b>${d.draft ? `<div class="daw-draft">${I('edit')} Draft</div>` : ''}`;
      case 'created': return esc(fmtD(d.created)); case 'changed': return esc(fmtD(d.changed));
      case 'status': return DAW.stHtml(d.status) + (d.autoConfirmed ? `<div class="muted small">Auto-confirmed</div>` : '');
      case 'type': return esc(DAW.dtName(d.type)); case 'schema': return esc(s ? s.name : '–'); case 'ver': return esc(String(d.ver)); case 'by': return esc(d.by);
      case 'conf': return d.res ? `<span class="daw-cf ${band(d.conf, (DAW.ver(s, d.ver) || {}).conf ? DAW.ver(s, d.ver).conf.range : null)}">${pct(d.conf)}</span>` : '';
      default: { const ex = (extraCols || []).find(e => e.id === k); const x = ex && d.res && d.res.vals[ex.id]; return esc(x ? x.v : ''); }
    }
  }
  DAW.docTable = (list, opt = {}) => {
    const sel = U.sel.docs || (U.sel.docs = {}); const cols = colsOn().concat((opt.extraCols || []).map(e => e.id));
    const lbl = k => (COLS.find(c => c[0] === k) || [k, ((opt.extraCols || []).find(e => e.id === k) || {}).label || k])[1];
    const sortI = k => { const so = U.dsort || { by: 'created', desc: true }; return so.by === k ? I(so.desc ? 'sort-descending' : 'sort-ascending', 'daw-si') : ''; };
    const selCount = list.filter(d => sel[d.id]).length;
    const quick = U.quick || 'all';
    return `<section class="daw-card daw-docs"><div class="daw-ctb"><h3>${esc(opt.title || 'Documents')} (${list.length})</h3>
      <ui5-segmented-button id="dawQuick" class="daw-quick">${[['all', 'All'], ['reviewNeeded', 'Review Needed'], ['failed', 'Failed'], ['confirmed', 'Confirmed']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${quick === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      ${DAW.can('upload') ? `<ui5-button design="Transparent" id="dawUpload" data-cb="${cb(() => DAW.upload(opt.fixed))}">Upload Document</ui5-button>` : ''}
      <ui5-button design="Transparent" id="dawRetry" ${selCount && list.filter(d => sel[d.id]).every(d => ['failed', 'reviewNeeded'].includes(d.status)) && DAW.can('edit') ? '' : 'disabled'} data-cb="${cb(() => retry(list.filter(d => sel[d.id])))}">Retry Extraction</ui5-button>
      <ui5-button design="Transparent" id="dawDel" ${selCount && DAW.can('del') ? '' : 'disabled'} data-cb="${cb(() => delDocs(list.filter(d => sel[d.id])))}">Delete</ui5-button><span class="daw-sep"></span>
      ${ib('copy', 'Copy', () => copyRows(list.filter(d => sel[d.id]), cols, lbl), `id="dawCopy" ${selCount ? '' : 'disabled'}`)}${ib('action-settings', 'View Settings', () => viewSettings(opt.extraCols), 'id="dawViewSet"')}
      ${ib('excel-attachment', 'Export to Spreadsheet', () => exportXlsx(list, cols, lbl), 'id="dawXlsx"')}<ui5-button design="Transparent" icon="slim-arrow-down" tooltip="Export options" data-cb="${cb(el => showMenu(el, [{ label: 'Export', icon: 'excel-attachment', fn: () => exportXlsx(list, cols, lbl) }, { label: 'Export As…', icon: 'excel-attachment', fn: () => form({ title: 'Export As', size: 'sm', fields: [{ name: 'n', label: 'File Name', req: true, value: 'Documents' }, { name: 'h', label: 'Include filter settings', type: 'checkbox' }], submit: 'Export', onSubmit: v => { exportXlsx(list, cols, lbl, v.n); } }) }]))}"></ui5-button></div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"><ui5-checkbox id="dawAll" ${list.length && list.every(d => sel[d.id]) ? 'checked' : ''}></ui5-checkbox></th>${cols.map(k => `<th data-sort="${k}">${esc(lbl(k))}${sortI(k)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${list.length ? list.map(d => `<tr class="daw-row" data-id="${d.id}"><td class="ck"><ui5-checkbox data-chk="${d.id}" ${sel[d.id] ? 'checked' : ''}></ui5-checkbox></td>${cols.map(k => `<td>${cell(d, k, opt.extraCols)}</td>`).join('')}<td class="chev">${I('slim-arrow-right')}</td></tr>`).join('')
        : `<tr><td colspan="${cols.length + 2}" class="daw-nodata">${illus('NoSearchResults', 'No data found', 'Try adjusting the search or filter criteria.', '', 'Spot')}</td></tr>`}</tbody></table></div></section>`;
  };
  DAW.wireDocTable = (list, base) => {
    const sel = U.sel.docs;
    $$('.daw-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('documents', r.dataset.id)); }));
    $$('ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.chk] = c.checked; render(); }));
    const all = document.getElementById('dawAll'); if (all) all.addEventListener('change', () => { list.forEach(d => { sel[d.id] = all.checked; }); render(); });
    $$('th[data-sort]').forEach(th => th.addEventListener('click', () => { const so = U.dsort || { by: 'created', desc: true }; U.dsort = { by: th.dataset.sort, desc: so.by === th.dataset.sort ? !so.desc : false }; render(); }));
    const qk = document.getElementById('dawQuick'); if (qk) qk.addEventListener('selection-change', e => { U.quick = e.detail.selectedItems[0].dataset.k; render(); });
    // drag and drop files onto the screen
    const main = document.getElementById('dawMain'); if (main && DAW.can('upload')) {
      main.ondragover = e => { e.preventDefault(); main.classList.add('drop'); }; main.ondragleave = () => main.classList.remove('drop');
      main.ondrop = e => { e.preventDefault(); main.classList.remove('drop'); const fs = [...e.dataTransfer.files]; if (fs.length) uploadDlg(fs, base); };
    }
  };
  function filterBar() {
    const f = filt(); const w = DAW.ws(); const sch = f.schema ? DAW.schema(f.schema) : null;
    const variants = S.dai.wsVariants || []; const cur = U.variant || 'Standard';
    const sel = (id, val, opts, dis) => `<ui5-select id="${id}" ${dis ? 'disabled' : ''}>${opts.map(([v, l]) => `<ui5-option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select>`;
    return `<section class="daw-fb ${U.fbColl ? 'coll' : ''}"><div class="daw-var"><a id="dawVariant" data-cb="${cb(el => variantMenu(el))}">${esc(cur)}${U.varDirty ? '*' : ''} ${I('slim-arrow-down')}</a></div>
      ${U.fbColl ? '' : `<div class="daw-fgrid">
        <div class="daw-ff"><ui5-label>&nbsp;</ui5-label><ui5-input id="dawFQ" placeholder="Search" value="${esc(f.q)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div class="daw-ff"><ui5-label show-colon>Editing Status</ui5-label>${sel('dawFEdit', f.edit, EDIT_ST.map(x => [x, x]))}</div>
        <div class="daw-ff"><ui5-label show-colon>Document Name</ui5-label><ui5-input id="dawFName" value="${esc(f.name)}"></ui5-input></div>
        <div class="daw-ff"><ui5-label show-colon>Status</ui5-label>${sel('dawFSt', f.st, ST_OPTS)}</div>
        <div class="daw-ff"><ui5-label show-colon>Document Type</ui5-label>${sel('dawFType', f.type, [['', '']].concat(DAW.DOCTYPES().map(t => [t, DAW.dtName(t)])))}</div>
        <div class="daw-ff"><ui5-label show-colon>Schema</ui5-label><ui5-input id="dawFSchema" value="${esc(sch ? sch.name : '')}" placeholder=""><ui5-icon slot="icon" name="value-help" id="dawFSchemaVh" data-cb="${cb(schemaVh)}"></ui5-icon></ui5-input></div>
        <div class="daw-ff"><ui5-label show-colon>Schema Version</ui5-label>${sel('dawFVer', f.ver, [['', '']].concat((sch && sch.versions ? sch.versions : []).map(v => [v.v, String(v.v)])), !sch)}</div>
        <div class="daw-ff"><ui5-label show-colon>Created At</ui5-label><ui5-daterange-picker id="dawFCreated" value-format="yyyy-MM-dd" display-format="medium" value="${f.cFrom ? esc(f.cFrom + ' - ' + f.cTo) : ''}"></ui5-daterange-picker></div>
        <div class="daw-ff"><ui5-label show-colon>Modified At</ui5-label><ui5-daterange-picker id="dawFMod" value-format="yyyy-MM-dd" display-format="medium" value="${f.mFrom ? esc(f.mFrom + ' - ' + f.mTo) : ''}"></ui5-daterange-picker></div>
        <div class="daw-ff daw-fbtn"><ui5-button design="Emphasized" id="dawGo" data-cb="${cb(goFilter)}">Go</ui5-button><ui5-button design="Transparent" id="dawClear" data-cb="${cb(() => { U.df = null; U.dfApplied = null; U.varDirty = false; render(); })}">Clear</ui5-button></div></div>`}
      <div class="daw-fbc"><ui5-button icon="${U.fbColl ? 'slim-arrow-down' : 'slim-arrow-up'}" tooltip="${U.fbColl ? 'Expand' : 'Collapse'} Header" id="dawFbColl" data-cb="${cb(() => { readFilter(); U.fbColl = !U.fbColl; render(); })}"></ui5-button><ui5-button icon="pushpin-off" tooltip="Pin Header" class="${U.fbPin ? 'on' : ''}" data-cb="${cb(() => { U.fbPin = !U.fbPin; render(); })}"></ui5-button></div></section>`;
    void w; void variants;
  }
  function readFilter() {
    const f = filt(); const g = id => document.getElementById(id); if (!g('dawFQ')) return;
    f.q = g('dawFQ').value; f.name = g('dawFName').value;
    const sn = g('dawFSchema').value.trim(); if (!sn) { f.schema = ''; f.ver = ''; } else { const m = DAW.userSchemas().find(s => s.name === sn); if (m && m.id !== f.schema) { f.schema = m.id; f.ver = ''; } }
    const sv = id => { const s = g(id); return s && s.selectedOption ? s.selectedOption.getAttribute('value') : ''; };
    f.edit = sv('dawFEdit') || 'All'; f.st = sv('dawFSt') || 'excl'; f.type = sv('dawFType'); f.ver = sv('dawFVer');
    const rng = id => { const v = g(id).value || ''; const p = v.split(' - '); return p.length === 2 ? p : ['', '']; };
    [f.cFrom, f.cTo] = rng('dawFCreated'); [f.mFrom, f.mTo] = rng('dawFMod');
  }
  function goFilter() { readFilter(); U.dfApplied = DAW.clone(filt()); U.varDirty = (U.variant || 'Standard') !== 'Standard' || JSON.stringify(filt()) !== JSON.stringify({ q: '', edit: 'All', name: '', st: 'excl', type: '', schema: '', ver: '', cFrom: '', cTo: '', mFrom: '', mTo: '' }); render(); }
  function schemaVh() {
    readFilter(); const list = DAW.userSchemas();
    const { d, close } = dialogShell('Select: Schema', 'wide');
    const draw = q => { d.innerHTML = `<div class="dlg-content"><ui5-input id="dawVhQ" placeholder="Search" value="${esc(q)}" show-clear-icon style="width:100%"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <table class="daw-tbl vh"><thead><tr><th>Schema Name</th><th>Document Type</th><th>Description</th></tr></thead><tbody>${list.filter(s => !q || s.name.toLowerCase().includes(q.toLowerCase())).map(s => `<tr class="daw-vhr" data-id="${s.id}"><td>${esc(s.name)}</td><td>${esc(DAW.dtName(s.doc))}</td><td>${esc(s.desc || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="daw-nodata">No data</td></tr>'}</tbody></table></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" data-cb="${cb(() => { filt().schema = ''; filt().ver = ''; close(); render(); })}">Clear</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
      $$('.daw-vhr', d).forEach(r => r.addEventListener('click', () => { filt().schema = r.dataset.id; filt().ver = ''; close(); render(); }));
      $('#dawVhQ', d).addEventListener('input', e => { const v = e.target.value; draw(v); setTimeout(() => { const i = $('#dawVhQ', d); i.focus(); }, 0); });
    }; draw('');
  }
  function variantMenu(el) {
    const vs = S.dai.wsVariants || [];
    showMenu(el, [{ label: 'Standard', icon: (U.variant || 'Standard') === 'Standard' ? 'accept' : '', fn: () => { U.variant = 'Standard'; U.df = null; U.dfApplied = null; U.varDirty = false; render(); } }]
      .concat(vs.map(v => ({ label: v.name, icon: U.variant === v.name ? 'accept' : '', fn: () => { U.variant = v.name; U.df = DAW.clone(v.f); U.dfApplied = DAW.clone(v.f); U.varDirty = false; render(); } })))
      .concat([null, { label: 'Save As…', icon: 'save', fn: () => { readFilter(); form({ title: 'Save View', size: 'sm', fields: [{ name: 'n', label: 'View', req: true, validate: x => x === 'Standard' || vs.some(v => v.name === x) ? 'A view with this name already exists' : '' }, { name: 'def', label: 'Set as Default', type: 'checkbox' }], submit: 'Save', onSubmit: v => { (S.dai.wsVariants = vs).push({ name: v.n, f: DAW.clone(filt()) }); U.variant = v.n; U.dfApplied = DAW.clone(filt()); U.varDirty = false; commit('View saved'); } }); } },
        { label: 'Manage Views…', icon: 'action-settings', disabled: !vs.length, fn: () => form({ title: 'Manage Views', size: 'sm', fields: [{ name: 'keep', label: 'Views (clear to delete)', type: 'checks', value: vs.map(v => v.name), options: vs.map(v => v.name) }], submit: 'Save', onSubmit: v => { S.dai.wsVariants = vs.filter(x => v.keep.includes(x.name)); if (!v.keep.includes(U.variant)) U.variant = 'Standard'; commit('Views saved'); } }) }]));
  }
  function viewSettings(extra) {
    const all = COLS.concat((extra || []).map(e => [e.id, e.label]));
    form({ title: 'View Settings', size: 'sm', steps: [{ title: 'Columns', fields: [{ name: 'c', label: 'Columns', type: 'checks', value: colsOn(), options: all.map(c => ({ v: c[0], l: c[1] })) }] }, { title: 'Sort', fields: [{ name: 'by', label: 'Sort By', type: 'radio', value: (U.dsort || { by: 'created' }).by, options: all.map(c => ({ v: c[0], l: c[1] })) }, { name: 'desc', label: 'Descending', type: 'switch', value: (U.dsort || { desc: true }).desc }] }],
      submit: 'OK', onSubmit: v => { S.dai.wsCols = v.c.filter(c => COLS.some(x => x[0] === c)); U.dsort = { by: v.by, desc: v.desc }; commit(); } });
  }
  function copyRows(list, cols, lbl) {
    const txt = [cols.map(lbl).join('\t')].concat(list.map(d => cols.map(k => { const t = document.createElement('div'); t.innerHTML = cell(d, k); return t.textContent.trim(); }).join('\t'))).join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(`${list.length} row(s) copied to the clipboard`), () => toast('Copying is not allowed by the browser'));
  }
  // a small .xlsx writer (Office Open XML with inline strings, stored without compression)
  DAW.xlsxFile = async rows => {
    const x = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => typeof v === 'number' ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t>${x(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
    const blob = await DAI.zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name: 'xl/worksheets/sheet1.xml', data: sheet }]);
    return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  DAW.xlsx = async (name, rows) => DAI.download(`${name}.xlsx`, await DAW.xlsxFile(rows));
  function exportXlsx(list, cols, lbl, name = 'Documents') {
    const rows = [cols.map(lbl)].concat(list.map(d => cols.map(k => { const t = document.createElement('div'); t.innerHTML = cell(d, k); return t.textContent.trim(); })));
    DAW.xlsx(name, rows); toast('Export finished');
  }
  function delDocs(list) {
    confirmDlg('Delete', `Delete ${list.length === 1 ? `the document <b>${esc(list[0].name)}</b>` : `${list.length} documents`}? You can't undo this.`, () => {
      const w = DAW.ws(); w.docs = w.docs.filter(d => !list.includes(d)); list.forEach(d => { delete U.sel.docs[d.id]; }); commit(`${list.length} document(s) deleted`); if (CTX.parts[2]) go(H('documents'));
    }, 'Delete', true);
  }
  DAW.delDocs = delDocs;
  function retry(list) {
    if (!list.length) return; if (list.some(d => !['failed', 'reviewNeeded'].includes(d.status))) { toast('Retry is only possible for documents with the status Failed or Review Needed'); return; }
    confirmDlg('Retry Extraction', `Extract ${list.length === 1 ? 'this document' : `these ${list.length} documents`} again? All extracted values are discarded and the document is processed again under the same document ID with the current version of its schema.`, () => {
      list.forEach(d => { const s = DAW.schema(d.schema); if (s && s.versions) d.ver = s.versions[s.versions.length - 1].v; d.fail = false; d.res = null; d.saved = null; d.draft = null; d.status = 'inProgress'; d.t0 = Date.now() - 1300; d.runs = (d.runs || 0) + 1; d.msgs.unshift({ at: now(), type: 'Information', msg: 'Extraction retried.', code: 'RETRY', by: DAW.me() }); });
      commit('Extraction started again');
    });
  }
  DAW.retry = retry;
  DAW.pages.documents = ctx => {
    if (ctx.parts[2]) return detail(ctx);
    if (ctx.q && ctx.q.q && !U.quickFromUrl) { U.quick = ctx.q.q; U.quickFromUrl = ctx.q.q; }
    const list = applied(DAW.visibleDocs(), U.quick || 'all');
    return { title: 'All Documents', html: `<div class="daw-list">${filterBar()}${DAW.docTable(list)}</div>`, after: () => { U.quickFromUrl = null; DAW.wireDocTable(list); const fq = document.getElementById('dawFQ'); if (fq) fq.addEventListener('keydown', e => { if (e.key === 'Enter') goFilter(); }); } };
  };

  /* ---------- upload ---------- */
  DAW.upload = fixed => DAI.pickFile('.pdf,.png,.jpg,.jpeg,.tiff,.tif,.docx,.xlsx,.eml,.txt', fs => fs && fs.length && uploadDlg(fs, fixed), true);
  const ALLOWED = /\.(pdf|png|jpe?g|tiff?|docx|xlsx|eml|txt)$/i;
  const guessType = n => /po[-_ ]?\d|purchase|order/i.test(n) ? 'purchase order' : /payment|remit/i.test(n) ? 'payment advice' : /deliver|dn[-_]/i.test(n) ? 'delivery note' : 'invoice';
  function uploadDlg(files, fixed) {
    const v = { ai: false, type: fixed ? DAW.schema(fixed.schema).doc : '', schema: fixed ? fixed.schema : '', ver: fixed ? String(fixed.ver) : '', files: files.map(f => ({ name: f.name, size: f.size })), input: {} };
    const { d, close } = dialogShell('Upload Documents', 'wide'); d.id = 'dawUpDlg';
    const schemasFor = t => DAW.userSchemas().filter(s => s.doc === t && DAW.activeVers(s).length);
    const draw = () => {
      const sch = v.schema ? DAW.schema(v.schema) : null; const ver = sch ? DAW.ver(sch, v.ver) : null;
      const inputs = ver ? DAW.fields(ver.entities).filter(f => f.proc === 'Input') : [];
      const bad = v.files.filter(f => !ALLOWED.test(f.name) || f.size > 50 * 1024 * 1024);
      const ok = v.files.length && !bad.length && (v.ai || (v.type && v.schema && v.ver)) && inputs.every(f => !f.mand || v.input[f.id]);
      d.innerHTML = `<div class="dlg-content daw-up">
        ${DAW.can('ai') && !fixed ? `<div class="daw-upai"><ui5-switch id="dawUpAi" text-on="YES" text-off="NO" ${v.ai ? 'checked' : ''}></ui5-switch><ui5-label>Use AI to determine document type and generate a schema</ui5-label></div>` : ''}
        ${v.ai ? `<ui5-message-strip hide-close-button>SAP Document AI determines the document type and generates a schema for each document. You can refine the schema afterwards in the Schema Studio.</ui5-message-strip>` : fixed ? `<div class="daw-kv2"><span>Schema:</span> <b>${esc(sch.name)}</b> <span>Version:</span> <b>${esc(v.ver)}</b> <span>Document Type:</span> <b>${esc(DAW.dtName(sch.doc))}</b></div>` : `<div class="daw-up3">
          <div><ui5-label required show-colon>Document Type</ui5-label><ui5-select id="dawUpType"><ui5-option value="" ${!v.type ? 'selected' : ''}></ui5-option>${DAW.DOCTYPES().filter(t => schemasFor(t).length).map(t => `<ui5-option value="${esc(t)}" ${v.type === t ? 'selected' : ''}>${esc(DAW.dtName(t))}</ui5-option>`).join('')}</ui5-select></div>
          <div><ui5-label required show-colon>Schema</ui5-label><ui5-select id="dawUpSchema" ${v.type ? '' : 'disabled'}><ui5-option value=""></ui5-option>${schemasFor(v.type).map(s => `<ui5-option value="${s.id}" ${v.schema === s.id ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('')}</ui5-select></div>
          <div><ui5-label required show-colon>Schema Version</ui5-label><ui5-select id="dawUpVer" ${sch ? '' : 'disabled'}><ui5-option value=""></ui5-option>${sch ? DAW.activeVers(sch).map(x => `<ui5-option value="${x.v}" ${String(x.v) === v.ver ? 'selected' : ''}>${x.v}</ui5-option>`).join('') : ''}</ui5-select></div></div>
          ${DAW.DOCTYPES().every(t => !schemasFor(t).length) ? `<ui5-message-strip design="Critical" hide-close-button>No schema has an active version. Activate a schema version under Schemas first.</ui5-message-strip>` : ''}`}
        ${inputs.length && !v.ai ? `<h4 class="daw-h4">Input Fields</h4><div class="daw-up3">${inputs.map(f => `<div><ui5-label ${f.mand ? 'required' : ''} show-colon>${esc(f.label || f.name)}</ui5-label><ui5-input data-inp-f="${f.id}" value="${esc(v.input[f.id] || '')}" ${f.type === 'number' ? 'type="Number"' : ''}></ui5-input></div>`).join('')}</div>` : ''}
        <h4 class="daw-h4">Documents (${v.files.length}) <ui5-button design="Transparent" icon="add" id="dawUpMore" data-cb="${cb(() => DAI.pickFile('', fs => { (fs || []).forEach(f => v.files.push({ name: f.name, size: f.size })); draw(); }, true))}">Browse</ui5-button></h4>
        <table class="daw-tbl"><thead><tr><th>File Name</th><th>Size</th><th></th></tr></thead><tbody>${v.files.map((f, i) => `<tr><td>${esc(f.name)}${!ALLOWED.test(f.name) ? `<div class="daw-err">File type not supported. Use PDF, PNG, JPEG, TIFF, DOCX, XLSX, EML or TXT.</div>` : f.size > 50 * 1024 * 1024 ? '<div class="daw-err">The file exceeds 50 MB.</div>' : ''}</td><td>${(f.size / 1024).toFixed(0)} KB</td><td class="r">${ib('decline', 'Remove', () => { v.files.splice(i, 1); draw(); })}</td></tr>`).join('')}</tbody></table></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="dawUpGo" ${ok ? '' : 'disabled'} data-cb="${cb(doUpload)}">Upload</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
      const on = (id, fn) => { const el = $('#' + id, d); if (el) el.addEventListener('change', () => { fn(el); draw(); }); };
      on('dawUpAi', el => { v.ai = el.checked; });
      on('dawUpType', el => { v.type = el.selectedOption.getAttribute('value'); const l = schemasFor(v.type); v.schema = l.length === 1 ? l[0].id : ''; v.ver = v.schema ? String(DAW.activeVers(DAW.schema(v.schema)).pop().v) : ''; });
      on('dawUpSchema', el => { v.schema = el.selectedOption.getAttribute('value'); const s = DAW.schema(v.schema); v.ver = s ? String(DAW.activeVers(s).pop().v) : ''; });
      on('dawUpVer', el => { v.ver = el.selectedOption.getAttribute('value'); });
      $$('[data-inp-f]', d).forEach(el => el.addEventListener('input', () => { v.input[el.dataset.inpF] = el.value; const b = $('#dawUpGo', d); const s = DAW.schema(v.schema); const ver2 = s && DAW.ver(s, v.ver); if (b && ver2) b.disabled = !DAW.fields(ver2.entities).filter(f => f.proc === 'Input').every(f => !f.mand || v.input[f.id]); }));
    };
    const doUpload = () => {
      const made = v.files.map(f => {
        if (v.ai) { const t = guessType(f.name); const doc = DAW.newDoc({ name: f.name, type: t, schema: '', ver: 1, size: f.size, ai: true, kind: t }); DAW.aiSchemas(doc, t); return doc; }
        return DAW.newDoc({ name: f.name, type: v.type, schema: v.schema, ver: +v.ver, size: f.size, input: v.input, kind: v.type, fail: /damaged|corrupt/i.test(f.name) });
      });
      close(); commit(`${made.length} document(s) uploaded`);
    };
    draw();
  }
  DAW.uploadDlg = uploadDlg;

  /* ---------- AI-generated schemas ---------- */
  const fallbackName = () => 'entity_' + Math.random().toString(16).slice(2, 10);
  DAW.aiSchemas = (doc, t, n = 2) => {
    const cs = DAW.content().find(s => s.doc === t && !/EXTENDED/.test(s.name)) || null;
    const make = (k) => {
      let ents;
      if (cs) { ents = DAW.clone(cs.entities); DAW.reId(ents); const r = DAI.rng(doc.id + k); DAW.walk(ents, e => { e.ref = ''; }); const prune = list => list.filter(e => e.kind !== 'field' || r() > (k ? 0.45 : 0.25)).map(e => (e.children && (e.children = prune(e.children)), e)); ents = prune(ents); }
      else ents = [{ id: uid('e'), kind: 'group', name: 'documentData', label: 'Document Data', desc: '', proc: 'Auto', ref: '', children: [...new Set(doc.blocks.filter(b => b.lbl && b.li == null).map(b => b.lbl))].slice(0, 10).map(l => ({ id: uid('e'), kind: 'field', name: l.replace(/[^A-Za-z0-9 ]/g, '').replace(/ (\w)/g, (m, c) => c.toUpperCase()).replace(/^\w/, c => c.toLowerCase()), label: l.replace(/:$/, ''), desc: '', type: 'string', proc: 'Auto', ref: '' })) }];
      // sometimes a generated name doesn't meet the naming rules and falls back to entity_<id>
      const fl = DAW.fields(ents); if (k === 1 && fl.length) { const f = DAW.find(ents, fl[fl.length - 1].id); f.name = fallbackName(); f.label = f.name; f.fallback = true; }
      const s = { id: uid('ais'), name: `${(t || 'document').replace(/\s+/g, '_')}_generated_${k + 1}`, doc: t, desc: 'AI-generated schema', ai: true, docId: doc.id, created: now(), by: 'SAP Document AI', versions: [Object.assign(DAW.newVersion(ents), { status: 'ACTIVE' })] };
      return s;
    };
    doc.gen = []; for (let k = 0; k < n; k++) doc.gen.push(make(k));
    doc.schema = doc.gen[0].id; doc.ver = 1; doc.studioType = t;
  };

  /* ---------- document details ---------- */
  const detState = d => { if (!U.det || U.det.id !== d.id) U.det = { id: d.id, tab: 'extraction', view: d.draft ? 'draft' : 'saved', zoom: 0, stack: false, showBoxes: true, coll: {}, agg: null, studio: false, child: null, find: null, logQ: '', logDesc: true }; return U.det; };
  const editing = (d, st) => !!d.draft && st.view === 'draft' && d.draftBy === DAW.me();
  const resOf = (d, st) => editing(d, st) ? d.draft : (st.view === 'draft' && d.draft ? d.draft : d.res);
  function headerFields(d, ver) {
    const ids = (ver && ver.display && ver.display.header) || []; const res = d.res; if (!res) return '';
    return ids.map(id => { const f = DAW.find(ver.entities, id); if (!f) return ''; const x = res.vals[id]; return `<div class="daw-hf"><span>${esc(f.label || f.name)}:</span> <b>${esc(x ? x.v : '')}</b></div>`; }).join('');
  }
  function objHeader(d, st) {
    const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver); const rng = ver ? ver.conf.range : [50, 80];
    const canEdit = DAW.can('edit') && (!DAW.ownOnly() || d.by === DAW.me()) && !DAW.pol().every(p => p === 'DocumentViewer');
    const draftOther = d.draft && d.draftBy !== DAW.me();
    const acts = [];
    if (editing(d, st)) acts.push(`<ui5-button design="Emphasized" id="dawConfirm" data-cb="${cb(() => confirmDoc(d))}">Confirm</ui5-button>`, `<ui5-button id="dawSave" data-cb="${cb(() => saveDraft(d))}">Save</ui5-button>`, `<ui5-button design="Transparent" id="dawDiscard" data-cb="${cb(() => discard(d))}">Discard Draft</ui5-button>`);
    else {
      if (['reviewNeeded'].includes(d.status) && canEdit) acts.push(`<ui5-button design="Emphasized" id="dawEdit" ${draftOther ? 'disabled tooltip="Locked: another user is editing this document"' : ''} data-cb="${cb(() => startEdit(d))}">Edit</ui5-button>`);
      if (['confirmed', 'readyForPosting'].includes(d.status) && canEdit) acts.push(`<ui5-button id="dawReopen" data-cb="${cb(() => reopen(d))}">Reopen for Review</ui5-button>`);
      if (['reviewNeeded', 'failed'].includes(d.status) && canEdit) acts.push(`<ui5-button design="Transparent" id="dawDetRetry" data-cb="${cb(() => retry([d]))}">Retry Extraction</ui5-button>`);
      if (['reviewNeeded', 'readyForPosting'].includes(d.status) && canEdit) acts.push(`<ui5-button design="Transparent" id="dawReject" data-cb="${cb(() => reject(d))}">Reject</ui5-button>`);
      if (DAW.can('del')) acts.push(`<ui5-button design="Transparent" id="dawDetDel" data-cb="${cb(() => delDocs([d]))}">Delete</ui5-button>`);
    }
    acts.push(`<ui5-button design="Transparent" id="dawDl" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Document', icon: 'pdf-attachment', fn: () => DAI.download(d.name.replace(/\.\w+$/, '') + '.pdf', DAI.pdf(d)) }, { label: 'Extraction Data', icon: 'attachment', disabled: !d.learned, fn: () => supportZip(d) }]))}">Download</ui5-button>`);
    acts.push(`<ui5-button design="Transparent" id="dawExp" end-icon="slim-arrow-down" ${d.res ? '' : 'disabled'} data-cb="${cb(el => showMenu(el, ['JSON', 'CSV', 'TXT'].map(f => ({ label: f, fn: () => exportDoc(d, f) }))))}">Export</ui5-button>`);
    acts.push(`<ui5-button design="Transparent" id="dawOther" end-icon="slim-arrow-down" ${d.res ? '' : 'disabled'} data-cb="${cb(el => showMenu(el, [{ label: 'Aggregate', icon: 'sum', disabled: !Object.keys((d.res || {}).tabs || {}).length, fn: () => { st.agg = st.agg || [{ fid: '', fn: 'sum' }]; render(); } }]))}">Other Actions</ui5-button>`);
    if (DAW.can('ai') && d.res) acts.push(`<ui5-button design="${st.studio ? 'Emphasized' : 'Default'}" icon="ai" id="dawStudioBtn" data-cb="${cb(() => { st.studio = !st.studio; render(); })}">Schema Studio</ui5-button>`);
    const cr = d.res ? band(d.conf, rng) : '';
    return `<div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('documents')}">All Documents</a> /</div><h1>${esc(d.name)}</h1></div><div class="daw-oha">${acts.join('')}</div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Document Type:</span> <b>${esc(DAW.dtName(d.type))}</b></div><div><span>Schema:</span> ${s ? (s.ai ? `<b>${esc(s.name)}</b> <ui5-tag design="Set2" color-scheme="6">AI-generated</ui5-tag>` : `<a href="${H('schemas', s.id, 'v', d.ver)}">${esc(s.name)}</a>`) : '–'}</div><div><span>Schema Version:</span> <b>${esc(String(d.ver))}</b></div></div>
        <div class="daw-ohk"><div><span>Uploaded By:</span> <b>${esc(d.by)}</b></div><div><span>Created:</span> <b>${esc(fmtD(d.created))}</b></div><div><span>Changed:</span> <b>${esc(fmtD(d.changed))}</b></div></div>
        <div class="daw-ohk">${headerFields(d, ver)}</div>
        <div class="daw-ohs"><div class="lbl">Status</div><div class="big">${DAW.stHtml(d.status)}</div>${d.rejectReason ? `<div class="muted small">${esc(d.rejectReason)}</div>` : ''}${d.draft ? `<div class="daw-draft">${I('edit')} ${d.draftBy === DAW.me() ? 'Draft' : 'Locked by ' + esc(d.draftBy)}</div>` : ''}</div>
        ${d.res ? `<div class="daw-ohs"><div class="lbl">Document Confidence</div><div class="big daw-cf ${cr}">${pct(d.conf)}</div><div class="muted small">Low ≤ ${rng[0]}% · High ≥ ${rng[1]}%</div></div>` : ''}</div>
      ${d.draft && d.draftBy === DAW.me() ? `<div class="daw-dsw">${seg(['Draft', 'Saved Version'], st.view === 'draft' ? 'Draft' : 'Saved Version', x => { st.view = x === 'Draft' ? 'draft' : 'saved'; render(); })}</div>` : ''}</div>`;
  }
  function startEdit(d) { d.draft = DAW.clone(d.res); d.draftBy = DAW.me(); d.draftAt = now(); detState(d).view = 'draft'; commit(); }
  function discard(d) { confirmDlg('Discard Draft', 'Discard all changes in the draft? The saved version stays as it is.', () => { d.draft = null; d.draftBy = ''; detState(d).view = 'saved'; DAW.ui.editing = false; commit('Draft discarded'); }, 'Discard'); }
  function logDiff(d, a, b) {
    const map = r => { const m = {}; DAW.allCells(r).forEach(c => { m[c.fid + '|' + (c.li ?? '') + '|' + (c.tid || '')] = c; }); return m; };
    const A = map(a); const B = map(b);
    Object.keys(B).forEach(k => { const o = A[k]; const n = B[k]; if (!o) DAW.addLog(d, 'Create', DAW.fieldPath(d, n.fid, n.li), n.x.v, ''); else if (String(o.x.v) !== String(n.x.v)) DAW.addLog(d, n.x.v === '' ? 'Delete' : 'Edit', DAW.fieldPath(d, n.fid, n.li), n.x.v, o.x.v); });
    Object.keys(A).forEach(k => { if (!B[k]) DAW.addLog(d, 'Delete', DAW.fieldPath(d, A[k].fid, A[k].li), '', A[k].x.v); });
  }
  function saveDraft(d, quiet) { const old = d.res; logDiff(d, old, d.draft); d.res = DAW.clone(d.draft); d.saved = DAW.clone(d.res); d.conf = DAW.docConf(d.res); d.changed = now(); if (!quiet) { commit('Draft saved'); } }
  function confirmDoc(d) {
    const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver); const res = d.draft || d.res; const learnOn = DAW.ws().conf.learning;
    const miss = DAW.fields(ver.entities).filter(f => f.mand && !(res.vals[f.id] && res.vals[f.id].v) && !Object.values(res.tabs).flat().some(r => r.cells[f.id] && r.cells[f.id].v));
    form({ title: 'Confirm', size: 'sm', html: `<p style="margin-top:0">Confirm the extraction results of <b>${esc(d.name)}</b>? Always review the results before you confirm them.</p>${miss.length ? `<ui5-message-strip design="Critical" hide-close-button>Mandatory fields without a value: ${miss.map(f => esc(f.label || f.name)).join(', ')}</ui5-message-strip>` : ''}`,
      fields: learnOn ? [{ name: 'il', label: 'Use the confirmed values for instant learning', type: 'checkbox', value: true }] : [], submit: 'Confirm',
      onSubmit: v => {
        if (d.draft) saveDraft(d, true); d.draft = null; d.draftBy = '';
        const flow = DAW.ws().conf.flow; const valExt = ver.out.exts.some(e => e.type === 'Validation');
        d.status = flow && ver.out.exts.length ? 'inProgress' : valExt ? 'readyForPosting' : 'confirmed'; if (d.status === 'inProgress') { d.flowAt = Date.now() + 3000; d.flowVal = valExt; if (DAW.afterExtraction) DAW.afterExtraction(d, ver); }
        d.confirmedBy = DAW.me(); d.changed = now(); DAW.allCells(d.res).forEach(c => { if (c.x.v !== '') c.x.c = 1; }); d.conf = DAW.docConf(d.res);
        if (learnOn && v.il) { const L = DAW.ws().learn[d.schema] || (DAW.ws().learn[d.schema] = {}); DAW.allCells(d.res).forEach(c => { if (!c.x.box) return; const blk = d.blocks.find(b => { const r = DAI.brect(b); return r[0] >= c.x.box[0] - 1 && r[1] >= c.x.box[1] - 1 && r[0] <= c.x.box[0] + c.x.box[2]; }); if (blk && blk.k) L[c.fid + (c.li != null ? '#l' : '')] = blk.k; }); d.learned = (d.learned || 0) + 1; }
        detState(d).view = 'saved'; DAW.ui.editing = false; if (DAW.notify) DAW.notify(d); commit('Extraction results confirmed');
      } });
  }
  function reopen(d) { confirmDlg('Reopen for Review', 'Reopen the document? Its status changes to Review Needed and you can edit the extraction results again.', () => { d.status = 'reviewNeeded'; d.changed = now(); d.msgs.unshift({ at: now(), type: 'Information', msg: 'Document reopened for review.', code: 'REOPENED', by: DAW.me() }); commit('Document reopened'); }, 'Reopen'); }
  DAW.REJECT = ['Duplicate Document', 'Incorrect Recipient', 'Missing Required Information', 'Outdated', 'Out of Scope', 'Poor Document Quality', 'Tampering', 'Wrong Document Type', 'Other'];
  function reject(d) { form({ title: 'Reject Document', size: 'sm', fields: [{ name: 'r', label: 'Rejection Reason', type: 'select', req: true, options: DAW.REJECT }, { name: 'c', label: 'Comment', type: 'textarea', rows: 3 }], submit: 'Reject', danger: true, onSubmit: v => { d.status = 'rejected'; d.rejectReason = v.r + (v.c ? ': ' + v.c : ''); d.draft = null; d.changed = now(); if (DAW.notify) DAW.notify(d); commit('Document rejected'); } }); }
  DAW.resJson = d => { const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver); const res = d.res || { vals: {}, tabs: {} };
    const rec = list => { const o = {}; list.forEach(e => { if (e.kind === 'field') { const x = res.vals[e.id]; o[e.name] = x ? { value: x.v, confidence: Math.round(x.c * 100) / 100 } : null; } else if (e.kind === 'group') o[e.name] = rec(e.children); else o[e.name] = (res.tabs[e.id] || []).map(r => { const row = {}; e.children.filter(c => c.kind === 'field').forEach(f => { const x = r.cells[f.id]; row[f.name] = x ? { value: x.v, confidence: Math.round(x.c * 100) / 100 } : null; }); return row; }); }); return o; };
    return { id: d.id, fileName: d.name, documentType: d.type, status: d.status, schemaName: s ? s.name : '', schemaVersion: String(d.ver), created: d.created, changed: d.changed, confidence: Math.round((d.conf || 0) * 100) / 100, extraction: ver ? rec(ver.entities) : {} }; };
  function exportDoc(d, fmt) {
    const j = DAW.resJson(d); const base = d.name.replace(/\.\w+$/, '');
    if (fmt === 'JSON') { DAI.download(base + '.json', JSON.stringify(j, null, 2), 'application/json'); return; }
    const rows = []; const walk = (o, p) => Object.entries(o).forEach(([k, v]) => { if (Array.isArray(v)) v.forEach((r, i) => walk(r, `${p}${k}[${i + 1}].`)); else if (v && typeof v === 'object' && !('value' in v)) walk(v, p + k + '.'); else rows.push([p + k, v ? v.value : '', v ? v.confidence : '']); });
    walk(j.extraction, '');
    if (fmt === 'CSV') DAI.download(base + '.csv', ['Field,Value,Confidence'].concat(rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(','))).join('\n'), 'text/csv');
    else DAI.download(base + '.txt', rows.map(r => `${r[0]}: ${r[1]}`).join('\n'), 'text/plain');
  }
  async function supportZip(d) {
    const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver); const j = DAW.resJson(d);
    const files = [{ name: 'document/extraction.json', data: JSON.stringify({ v0: j.extraction }, null, 2) }, { name: 'document/' + d.name.replace(/\.\w+$/, '') + '.pdf', data: DAI.pdf(d) }, { name: 'document/ocr.json', data: JSON.stringify({ pages: [{ page: 1, width: 612, height: 792, words: d.blocks.map(b => ({ text: b.t, x: b.x, y: b.y })) }] }, null, 2) }, { name: 'document/schema.json', data: JSON.stringify({ name: s ? s.name : '', documentType: d.type, version: d.ver, entities: ver ? ver.entities : [] }, null, 2) }];
    if (d.learned) files.push({ name: 'ai_document/instant_learning.json', data: JSON.stringify(DAW.ws().learn[d.schema] || {}, null, 2) });
    DAI.download(d.id + '_support.zip', await DAI.zip(files));
  }

  /* ---------- preview ---------- */
  function page(d, st, res, ver) {
    const s = (U.fit || 1) * (1 + st.zoom * 0.2); const rng = ver ? ver.conf.range : [50, 80];
    const boxes = st.showBoxes && res ? DAW.allCells(res).filter(c => c.x.box && c.x.v !== '').map(c => { const f = DAW.find(ver.entities, c.fid) || {}; const b = c.x.box; return `<div class="dai-bb" data-f="${c.fid}" data-li="${c.li ?? ''}" style="left:${b[0] * s}px;top:${b[1] * s}px;width:${b[2] * s}px;height:${b[3] * s}px;border-color:${BCOL[band(c.x.c, f.crange || rng)]}"><span class="dai-bbt">${esc(f.label || f.name || '')}${c.li != null ? ` (Row ${c.li + 1})` : ''}</span></div>`; }).join('') : '';
    return `<div class="dai-page ${editing(d, st) ? 'cross' : ''}" id="dawPage" data-s="${s}" style="width:${612 * s}px;height:${792 * s}px">${DAI.ink(d, s)}${boxes}<div class="dai-draw" id="dawDraw"></div></div>`;
  }

  /* ---------- extraction results ---------- */
  const confHtml = (x, f, rng) => x && x.v !== '' ? `<span class="daw-cf ${band(x.c, f.crange || rng)}" title="${f.crange ? `Field thresholds: low ≤ ${f.crange[0]}%, high ≥ ${f.crange[1]}%` : 'Confidence'}">${pct(x.c)}</span>` : '';
  function valInput(f, x, ctx) {
    const v = x ? x.v : ''; const ro = f.ro ? 'readonly' : '';
    if (f.type === 'date') return `<ui5-date-picker class="daw-vin" ${ctx} value-format="yyyy-MM-dd" value="${esc(v)}" ${ro}></ui5-date-picker>`;
    return `<ui5-input class="daw-vin" ${ctx} value="${esc(v)}" ${f.type === 'number' ? 'type="Number"' : ''} ${ro}></ui5-input>`;
  }
  function results(d, st, res, ver) {
    const ed = editing(d, st); const rng = ver.conf.range;
    // fields as rows. A schema file from elsewhere can also hold fields outside of every group: they come first
    const fieldsHtml = list => { const fl = list.filter(e => e.kind === 'field' && !e.hide); return fl.length ? `<div class="daw-fl">${fl.map(f => { const x = res.vals[f.id]; return `<div class="daw-fr ${U.hl === f.id ? 'hl' : ''}" data-f="${f.id}"><label>${esc(f.label || f.name)}${f.mand ? '<i class="req">*</i>' : ''}</label><div class="v">${ed ? valInput(f, x, `data-f="${f.id}"`) : `<span class="${x && x.v !== '' ? '' : 'muted'}">${esc(x && x.v !== '' ? x.v : '–')}</span>`}</div><div class="c">${confHtml(x, f, rng)}</div></div>`; }).join('')}</div>` : ''; };
    const groupHtml = (g, depth) => {
      const kids = g.children || [];
      const body = `${fieldsHtml(kids)}
        ${kids.filter(e => e.kind === 'group').map(c => groupHtml(c, depth + 1)).join('')}${kids.filter(e => e.kind === 'table').map(t => tableHtml(t, res.tabs[t.id] || [], `tab:${t.id}`)).join('')}`;
      const coll = st.coll[g.id];
      return `<div class="daw-grp d${depth}"><div class="daw-gh2" data-coll="${g.id}">${I(coll ? 'slim-arrow-right' : 'slim-arrow-down')}<span>${esc(g.label || g.name)}</span></div>${coll ? '' : `<div class="daw-gb">${body}</div>`}</div>`;
    };
    const tableHtml = (t, rows, key) => {
      const cols = t.children.filter(c => c.kind === 'field' && !c.hide); const nested = t.children.filter(c => c.kind === 'table');
      const coll = st.coll[t.id]; const shown = rows.slice(0, st['more' + t.id] || 100);
      return `<div class="daw-grp daw-tgrp"><div class="daw-gh2" data-coll="${t.id}">${I(coll ? 'slim-arrow-right' : 'slim-arrow-down')}<span>${esc(t.label || t.name)} (${rows.length})</span></div>${coll ? '' : `
        ${ed ? `<div class="daw-ttb"><ui5-button design="Transparent" end-icon="slim-arrow-down" data-tadd="${t.id}" data-cb="${cb(el => showMenu(el, [{ label: 'Row', fn: () => addRows(d, t, 1) }, { label: 'Multiple Rows', fn: () => form({ title: 'Add Multiple Rows', size: 'sm', fields: [{ name: 'n', label: 'Number of Rows', type: 'number', value: '3', req: true, validate: x => +x >= 1 && +x <= 100 ? '' : 'Enter 1 to 100' }], submit: 'Add', onSubmit: v => addRows(d, t, +v.n) }) }]))}">Add</ui5-button>
          <ui5-button design="Transparent" data-cb="${cb(() => swapCols(d, t))}">Swap Columns</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => clearCol(d, t))}">Clear Column</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => findReplace(d, t))}">Find and Replace</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Delete All Rows', 'Delete all rows of this table? The column headers stay.', () => { (d.draft.tabs[t.id] = []); render(); }, 'Delete', true))}">Delete All Rows</ui5-button></div>` : ''}
        <div class="daw-tw2"><table class="daw-tbl daw-rt"><thead><tr><th>#</th>${cols.map(c => `<th>${esc(c.label || c.name)}</th>`).join('')}${nested.length || ed ? '<th></th>' : ''}</tr></thead><tbody>
        ${shown.map((r, i) => `<tr data-row="${i}" data-t="${t.id}"><td class="muted">${i + 1}</td>${cols.map(c => { const x = r.cells[c.id]; return `<td class="${U.hl === c.id + '#' + i ? 'hl' : ''}" data-f="${c.id}" data-li="${i}">${ed ? valInput(c, x, `data-f="${c.id}" data-li="${i}" data-t="${t.id}"`) : `<div>${esc(x ? x.v : '')}</div>${x && x.v !== '' ? confHtml(x, c, rng) : ''}`}</td>`; }).join('')}
          ${nested.length || ed ? `<td class="r">${nested.map(n => `<ui5-button design="Transparent" data-cb="${cb(() => { st.child = { t: t.id, row: i, n: n.id }; render(); })}">View Child Table</ui5-button>`).join('')}${ed ? ib('overflow', 'More', el => showMenu(el, [{ label: 'Insert Row Above', fn: () => insRow(d, t, i) }, { label: 'Insert Row Below', fn: () => insRow(d, t, i + 1) }, { label: 'Delete Row', fn: () => { d.draft.tabs[t.id].splice(i, 1); render(); } }])) : ''}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${cols.length + 2}" class="daw-nodata">No rows</td></tr>`}</tbody></table></div>
        ${rows.length > shown.length ? `<ui5-button design="Transparent" data-cb="${cb(() => { st['more' + t.id] = (st['more' + t.id] || 100) + 100; render(); })}">Load 100 more rows</ui5-button>` : ''}`}</div>`;
    };
    if (st.child) { const t = DAW.find(ver.entities, st.child.t); const n = DAW.find(ver.entities, st.child.n); const rows = ((res.tabs[t.id] || [])[st.child.row] || { kids: {} }).kids[n.id] || []; return `<div class="daw-crumb2"><a data-cb="${cb(() => { st.child = null; render(); })}">${esc(t.label || t.name)}</a> / Row ${st.child.row + 1} / ${esc(n.label || n.name)}</div>${tableHtml(n, rows, 'child')}`; }
    const top = ver.entities;
    if (!top.length) return `<div class="daw-pad muted">The schema ${esc(DAW.schema(d.schema).name)} has no entities. Only the text of the document was read (OCR).</div><pre class="daw-ocr">${esc(d.blocks.map(b => b.t).join(' '))}</pre>`;
    return fieldsHtml(top) + top.map(e => e.kind === 'group' ? groupHtml(e, 0) : e.kind === 'table' ? tableHtml(e, res.tabs[e.id] || [], '') : '').join('') + aggHtml(d, st, res, ver);
  }
  function aggHtml(d, st, res, ver) {
    if (!st.agg) return '';
    const numCols = []; DAW.walk(ver.entities, (e, p) => { if (e.kind === 'field' && e.type === 'number' && p && p.kind === 'table') numCols.push({ f: e, t: p }); });
    const calc = a => { const c = numCols.find(n => n.f.id === a.fid); if (!c) return ''; const vals = (res.tabs[c.t.id] || []).map(r => parseFloat((r.cells[a.fid] || {}).v)).filter(x => !isNaN(x)); if (!vals.length) return '0'; const r = a.fn === 'max' ? Math.max(...vals) : a.fn === 'avg' ? vals.reduce((x, y) => x + y, 0) / vals.length : vals.reduce((x, y) => x + y, 0); return (Math.round(r * 100) / 100).toLocaleString('en-US'); };
    return `<div class="daw-agg" id="dawAgg"><div class="daw-aggh"><b>Aggregation</b><span class="grow"></span>${ib('add', 'Add', () => { st.agg.push({ fid: '', fn: 'sum' }); render(); })}${ib('reset', 'Reset', () => { st.agg = [{ fid: '', fn: 'sum' }]; render(); })}${ib('decline', 'Close', () => { st.agg = null; render(); })}</div>
      ${st.agg.map((a, i) => `<div class="daw-aggr"><ui5-select data-agg-f="${i}">${['<ui5-option value=""></ui5-option>'].concat(numCols.map(n => `<ui5-option value="${n.f.id}" ${a.fid === n.f.id ? 'selected' : ''}>${esc((n.t.label || n.t.name) + ' › ' + (n.f.label || n.f.name))}</ui5-option>`)).join('')}</ui5-select><ui5-select data-agg-fn="${i}">${[['sum', 'Sum'], ['max', 'Maximum'], ['avg', 'Average']].map(([k, l]) => `<ui5-option value="${k}" ${a.fn === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select><b class="daw-aggv">${calc(a)}</b>${ib('less', 'Remove', () => { st.agg.splice(i, 1); render(); })}</div>`).join('')}</div>`;
  }
  const blankRow = t => ({ id: uid('row'), cells: {}, kids: Object.fromEntries(t.children.filter(c => c.kind === 'table').map(c => [c.id, []])) });
  function addRows(d, t, n) { const rows = d.draft.tabs[t.id] || (d.draft.tabs[t.id] = []); for (let i = 0; i < n; i++) rows.push(blankRow(t)); render(); }
  function insRow(d, t, at) { d.draft.tabs[t.id].splice(at, 0, blankRow(t)); render(); }
  const colOpts = t => t.children.filter(c => c.kind === 'field').map(c => ({ v: c.id, l: c.label || c.name }));
  function swapCols(d, t) {
    const rows = d.draft.tabs[t.id] || [];
    form({ title: 'Swap Columns', size: 'sm', fields: [{ name: 'a', label: 'Column', type: 'select', req: true, options: colOpts(t) }, { name: 'b', label: 'Swap With', type: 'select', req: true, options: colOpts(t) }, { name: 'all', label: 'Rows', type: 'radio', value: 'all', options: [{ v: 'all', l: 'All Rows' }, { v: 'range', l: 'Range of Rows' }] }, { name: 'from', label: 'From Row', type: 'number', value: '1', show: v => v.all === 'range' }, { name: 'to', label: 'To Row', type: 'number', value: String(rows.length), show: v => v.all === 'range' }],
      submit: 'Swap', onSubmit: v => { if (v.a === v.b) return 'Select two different columns'; const lo = v.all === 'all' ? 0 : Math.max(0, +v.from - 1); const hi = v.all === 'all' ? rows.length - 1 : Math.min(rows.length - 1, +v.to - 1); for (let i = lo; i <= hi; i++) { const r = rows[i]; const x = r.cells[v.a]; r.cells[v.a] = r.cells[v.b]; r.cells[v.b] = x; } render(); } });
  }
  function clearCol(d, t) {
    const pre = U.focus && U.focus.t === t.id ? U.focus.f : '';
    form({ title: 'Clear Column', size: 'sm', fields: [{ name: 'c', label: 'Column', type: 'select', req: true, value: pre, options: colOpts(t) }], submit: 'Clear', onSubmit: v => { (d.draft.tabs[t.id] || []).forEach(r => { delete r.cells[v.c]; }); render(); } });
  }
  function findReplace(d, t) {
    form({ title: 'Find and Replace', size: 'sm', fields: [{ name: 'c', label: 'Column', type: 'select', req: true, options: colOpts(t) }, { name: 'f', label: 'Find', req: true }, { name: 'r', label: 'Replace With' }, { name: 'all', label: 'Replace all occurrences', type: 'checkbox', value: true }],
      submit: 'Replace', onSubmit: v => { let n = 0; for (const r of d.draft.tabs[t.id] || []) { const x = r.cells[v.c]; if (x && String(x.v).includes(v.f)) { x.v = v.all ? String(x.v).split(v.f).join(v.r) : String(x.v).replace(v.f, v.r); x.c = 1; n++; if (!v.all) break; } } toast(`${n} value(s) replaced`); render(); } });
  }

  /* ---------- Annotation Panel (draw a box in edit mode) ---------- */
  function annotation(d, o) {
    const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver); const res = d.draft;
    const all = []; DAW.walk(ver.entities, (e, p) => { if (e.kind === 'field' && !e.ro) all.push({ f: e, t: p && p.kind === 'table' ? p : null }); });
    const v = { fid: o.fid || (U.focus ? U.focus.f : '') || '', li: o.li ?? (U.focus && U.focus.li != null ? U.focus.li : null), value: o.value, auto: false, list: o.lines || [] };
    $$('.daw-anc').forEach(x => x.remove()); $$('ui5-popover.daw-ap').forEach(x => x.remove());
    const anc = document.createElement('div'); anc.className = 'daw-anc'; const ar = o.at; anc.style.cssText = `position:fixed;left:${ar[0]}px;top:${ar[1]}px;width:${ar[2]}px;height:${ar[3]}px;pointer-events:none`; document.body.appendChild(anc);
    const pop = document.createElement('ui5-popover'); pop.className = 'daw-ap'; pop.setAttribute('header-text', 'Annotation Panel'); pop.setAttribute('placement', 'End'); pop.setAttribute('prevent-initial-focus', ''); pop.style.width = '22rem';
    document.body.appendChild(pop); pop.opener = anc; requestAnimationFrame(() => { pop.open = true; });
    const close = () => { pop.open = false; }; pop.addEventListener('close', () => setTimeout(() => { pop.remove(); anc.remove(); }, 0));
    const draw = () => {
      const cur = all.find(a => a.f.id === v.fid); const rows = cur && cur.t ? (res.tabs[cur.t.id] || []) : [];
      const typeOk = x => !cur || cur.f.type !== 'number' ? true : !isNaN(parseFloat(String(x).replace(/[^0-9.,-]/g, '').replace(',', '.')));
      pop.innerHTML = `<div class="dlg-content daw-apc">
        <div class="daw-apr"><ui5-label required show-colon>Field</ui5-label><ui5-select id="dawApField"><ui5-option value=""></ui5-option>${all.map(a => `<ui5-option value="${a.f.id}" ${a.f.id === v.fid ? 'selected' : ''}>${esc((a.t ? (a.t.label || a.t.name) + ' › ' : '') + (a.f.label || a.f.name))}</ui5-option>`).join('')}</ui5-select></div>
        ${cur && cur.t ? `<div class="daw-apr"><ui5-label show-colon>Row</ui5-label><ui5-select id="dawApRow">${rows.map((r, i) => `<ui5-option value="${i}" ${v.li === i ? 'selected' : ''}>Row ${i + 1}</ui5-option>`).join('')}<ui5-option value="last" ${v.li == null || v.li >= rows.length ? 'selected' : ''}>Last Row (new)</ui5-option></ui5-select></div>
          <div class="daw-apr row"><ui5-switch id="dawApAuto" ${v.auto ? 'checked' : ''}></ui5-switch><ui5-label>Autopopulate</ui5-label></div>` : ''}
        ${v.auto && cur && cur.t ? `<div class="daw-apl">${v.list.length ? v.list.map((x, i) => `<div class="${typeOk(x) ? '' : 'bad'}"><span>${i + 1}. ${esc(x)}</span>${typeOk(x) ? '' : '<small>Invalid value</small>'}${ib('decline', 'Remove', () => { v.list.splice(i, 1); draw(); })}</div>`).join('') : '<div class="muted">Draw the box around the values of the column in several rows.</div>'}</div>
          ${v.list.some(x => !typeOk(x)) ? `<ui5-button design="Transparent" id="dawApInvalid" data-cb="${cb(() => { v.list = v.list.filter(typeOk); draw(); })}">Remove Invalid Values</ui5-button>` : ''}`
        : `<div class="daw-apr"><ui5-label show-colon>Value</ui5-label><ui5-textarea id="dawApVal" rows="3" value="${esc(v.value)}"></ui5-textarea></div>`}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="dawApApply" ${v.fid ? '' : 'disabled'} data-cb="${cb(apply)}">Apply</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
      $('#dawApField', pop).addEventListener('change', e => { read(); v.fid = e.target.selectedOption.getAttribute('value'); draw(); });
      const rw = $('#dawApRow', pop); if (rw) rw.addEventListener('change', () => read());
      const au = $('#dawApAuto', pop); if (au) au.addEventListener('change', () => { read(); v.auto = au.checked; draw(); });
    };
    const read = () => { const t = $('#dawApVal', pop); if (t) v.value = t.value; const rw = $('#dawApRow', pop); if (rw && rw.selectedOption) { const x = rw.selectedOption.getAttribute('value'); v.li = x === 'last' ? null : +x; } };
    const apply = () => {
      read(); const cur = all.find(a => a.f.id === v.fid); if (!cur) return;
      const put = (cells, key, val, box) => { const old = cells[key]; cells[key] = { v: DAI.norm(val, cur.f.type), c: 1, box: box || (old ? old.box : null) }; };
      if (cur.t) {
        const rows = res.tabs[cur.t.id] || (res.tabs[cur.t.id] = []);
        if (v.auto) { const lines = o.lineBoxes || []; v.list.forEach((x, i) => { if (!rows[i]) rows.push(blankRow(cur.t)); const lb = lines.find(l => l.t === x); put(rows[i].cells, cur.f.id, x, lb ? lb.box : null); }); }
        else { let li = v.li; if (li == null || li >= rows.length) { rows.push(blankRow(cur.t)); li = rows.length - 1; } put(rows[li].cells, cur.f.id, v.value, o.box); U.hl = cur.f.id + '#' + li; }
      } else { put(res.vals, cur.f.id, v.value, o.box); U.hl = cur.f.id; }
      close(); render();
    };
    draw();
  }
  let DRAG = null;
  window.addEventListener('mousemove', e => { if (!DRAG) return; const pg = document.getElementById('dawPage'); if (!pg) return; const r = pg.getBoundingClientRect(); const p = [e.clientX - r.left, e.clientY - r.top]; const a = DRAG.start; const dr = document.getElementById('dawDraw'); Object.assign(dr.style, { left: Math.min(p[0], a[0]) + 'px', top: Math.min(p[1], a[1]) + 'px', width: Math.abs(p[0] - a[0]) + 'px', height: Math.abs(p[1] - a[1]) + 'px' }); });
  window.addEventListener('mouseup', e => {
    if (!DRAG) return; const g = DRAG; DRAG = null; const pg = document.getElementById('dawPage'); if (!pg) return; const r = pg.getBoundingClientRect(); const p = [e.clientX - r.left, e.clientY - r.top]; const a = g.start; const s = g.s; document.getElementById('dawDraw').style.display = 'none';
    const rect = [Math.min(a[0], p[0]) / s, Math.min(a[1], p[1]) / s, Math.abs(p[0] - a[0]) / s, Math.abs(p[1] - a[1]) / s]; if (rect[2] < 3 || rect[3] < 3) return;
    const idx = DAI.blocksIn(g.d, rect); if (!idx.length) { toast('No text in the selected area'); return; }
    const box = DAI.union(idx.map(i => DAI.brect(g.d.blocks[i])));
    // group the selected words by line, for Autopopulate
    const byLine = {}; idx.forEach(i => { const b = g.d.blocks[i]; const k = Math.round(b.y); (byLine[k] = byLine[k] || []).push(i); });
    const lineBoxes = Object.keys(byLine).sort((x, y) => x - y).map(k => ({ t: byLine[k].map(i => g.d.blocks[i].t).join(' '), box: DAI.union(byLine[k].map(i => DAI.brect(g.d.blocks[i]))) }));
    const li = g.d.blocks[idx[0]].li;
    annotation(g.d, { value: idx.map(i => g.d.blocks[i].t).join(' ').replace(/,$/, ''), box, li: li != null ? li : undefined, lines: lineBoxes.map(l => l.t), lineBoxes, at: [r.left + box[0] * s, r.top + box[1] * s, box[2] * s, box[3] * s] });
  });

  /* ---------- Change Log and Message Logs ---------- */
  function changeLog(d, st) {
    const q = st.logQ.toLowerCase(); const list = d.log.filter(l => !q || [l.by, l.type, l.path, l.nv, l.ov].some(x => String(x).toLowerCase().includes(q))).slice().sort((a, b) => (a.at > b.at ? 1 : -1) * (st.logDesc ? -1 : 1));
    const fp = p => { const parts = String(p).split(' > '); const last = parts.pop(); const mid = parts.length > 2 ? [parts[0], '...', parts[parts.length - 1]] : parts; return `<span title="${esc(p)}">${mid.map(esc).join(' > ')}${mid.length ? ' > ' : ''}<b>${esc(last)}</b></span>`; };
    return `<section class="daw-card"><div class="daw-ctb"><h3>Change Log (${list.length})</h3><span class="grow"></span><ui5-input id="dawLogQ" placeholder="Search" value="${esc(st.logQ)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>${ib('action-settings', 'Settings', () => form({ title: 'View Settings', size: 'sm', fields: [{ name: 'o', label: 'Sort Order', type: 'radio', value: st.logDesc ? 'd' : 'a', options: [{ v: 'd', l: 'Most recent first' }, { v: 'a', l: 'Oldest first' }] }], submit: 'OK', onSubmit: v => { st.logDesc = v.o === 'd'; render(); } }))}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th>Created At</th><th>Created By</th><th>Change Type</th><th>Field</th><th>New Value</th><th>Old Value</th></tr></thead><tbody>${list.map(l => `<tr><td>${esc(fmtD(l.at))}</td><td>${esc(l.by)}</td><td>${esc(l.type)}</td><td>${fp(l.path)}</td><td>${esc(l.nv)}</td><td>${esc(l.ov)}</td></tr>`).join('') || '<tr><td colspan="6" class="daw-nodata">No data</td></tr>'}</tbody></table></div></section>`;
  }
  function msgLog(d, st) {
    const cols = st.msgCols || ['Message', 'Type', 'Time']; const all = ['Message', 'Type', 'Time', 'Changed By', 'Changed On', 'code', 'Created By', 'details', 'document_ID', 'errorGuid'];
    const val = (m, c) => ({ Message: m.msg, Type: m.type, Time: fmtD(m.at), 'Changed By': m.by, 'Changed On': fmtD(m.at), code: m.code, 'Created By': m.by, details: m.details || '', document_ID: d.id, errorGuid: m.guid || (m.guid = guid()) })[c];
    return `<section class="daw-card"><div class="daw-ctb"><h3>Message Logs (${d.msgs.length})</h3><span class="grow"></span>${ib('action-settings', 'View Settings', () => form({ title: 'View Settings', size: 'sm', fields: [{ name: 'c', label: 'Columns', type: 'checks', value: cols, options: all }], submit: 'OK', onSubmit: v => { st.msgCols = v.c; render(); } }), 'id="dawMsgSet"')}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.msgs.map(m => `<tr>${cols.map(c => `<td>${c === 'Type' ? `<span class="daw-st ${m.type === 'Error' ? 'err' : m.type === 'Warning' ? 'warn' : 'info'}">${esc(m.type)}</span>` : esc(val(m, c))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="daw-nodata">No errors or warnings</td></tr>`}</tbody></table></div></section>`;
  }

  /* ---------- details page ---------- */
  function detail(ctx) {
    const d = DAW.doc(ctx.parts[2]);
    if (!d || (DAW.ownOnly() && d.by !== DAW.me())) return `<div class="daw-pad">${illus('NoEntries', 'Document not found', 'The document was deleted or you are not allowed to see it.', `<ui5-button data-cb="${cb(() => go(H('documents')))}">All Documents</ui5-button>`)}</div>`;
    const st = detState(d); const s = DAW.schema(d.schema); const ver = DAW.ver(s, d.ver);
    DAW.ui.editing = editing(d, st);
    const tabs = `<ui5-tabcontainer id="dawDetTabs" class="daw-tabs" collapsed fixed>${[['extraction', 'Document Extraction'], ['changelog', 'Change Log'], ['messages', 'Message Logs']].map(([k, l]) => `<ui5-tab text="${l}" data-k="${k}" ${st.tab === k ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>`;
    let body;
    if (st.tab === 'changelog') body = changeLog(d, st);
    else if (st.tab === 'messages') body = msgLog(d, st);
    else if (['open', 'inProgress'].includes(d.status)) body = `<div class="daw-split ${st.stack ? 'stack' : ''}"><div class="daw-prev">${prevBar(d, st)}<div class="daw-pv">${page(d, st, null, ver)}</div></div><div class="daw-res"><div class="daw-busy"><ui5-busy-indicator active size="M"></ui5-busy-indicator><div>${DAW.stText(d.status)}: SAP Document AI is extracting the information…</div></div></div></div>`;
    else if (!d.res) body = `<div class="daw-split ${st.stack ? 'stack' : ''}"><div class="daw-prev">${prevBar(d, st)}<div class="daw-pv">${page(d, st, null, ver)}</div></div><div class="daw-res"><div class="daw-pad">${illus('UnableToLoad', 'Extraction failed', 'The document preview is available, so the upload worked and the failure has other causes. See Message Logs, then use Retry Extraction.', '', 'Spot')}</div></div></div>`;
    else { const res = resOf(d, st); body = `<div class="daw-split ${st.stack ? 'stack' : ''} ${st.studio ? 'studio' : ''}"><div class="daw-prev">${prevBar(d, st)}<div class="daw-pv">${page(d, st, res, ver)}</div></div><div class="daw-res" id="dawRes"><div class="daw-resh"><b>Extraction Results</b><span class="grow"></span>${editing(d, st) ? '<span class="muted small">Draw a box on the document to assign a value</span>' : ''}</div><div class="daw-resb">${results(d, st, res, ver)}</div></div>${st.studio && DAW.studio ? `<div class="daw-studio" id="dawStudio">${DAW.studio(d, st)}</div>` : ''}</div>`; }
    return { title: d.name, html: `<div class="daw-det">${objHeader(d, st)}${tabs}<div class="daw-detb">${body}</div></div>`, after: () => wireDetail(d, st, ver) };
  }
  function prevBar(d, st) {
    return `<div class="daw-ptb"><span class="muted">Page</span><b>1</b><span class="muted">/ 1</span><span class="grow"></span>${ib('zoom-in', 'Zoom In', () => { st.zoom = Math.min(4, st.zoom + 1); render(); })}${ib('zoom-out', 'Zoom Out', () => { st.zoom = Math.max(-2, st.zoom - 1); render(); })}${ib('rotate', st.stack ? 'Show panes side by side' : 'Show panes one above the other', () => { st.stack = !st.stack; render(); }, 'id="dawRotate"')}
      ${ib('action-settings', 'Settings', el => { const pop = document.createElement('ui5-popover'); pop.setAttribute('header-text', 'Settings'); pop.innerHTML = `<div class="dlg-content daw-row"><ui5-switch id="dawShowExt" ${st.showBoxes ? 'checked' : ''}></ui5-switch><ui5-label>Show Extractions</ui5-label></div>`; document.body.appendChild(pop); pop.opener = el; pop.open = true; pop.addEventListener('close', () => pop.remove()); $('#dawShowExt', pop).addEventListener('change', e => { st.showBoxes = e.target.checked; pop.open = false; render(); }); }, 'id="dawPrevSet"')}</div>`;
  }
  function wireDetail(d, st, ver) {
    // at zoom 0 the page is as wide as its pane, whatever the window and the panel beside it leave
    const pv = $('.daw-pv'), fit = pv ? Math.max(0.55, Math.min(1.6, Math.round((pv.offsetWidth - 48) / 6.12) / 100)) : U.fit; if (pv && fit !== (U.fit || 1)) { U.fit = fit; render(); return; }
    const tc = document.getElementById('dawDetTabs'); if (tc) tc.addEventListener('tab-select', e => { st.tab = e.detail.tab.dataset.k; render(); });
    const lq = document.getElementById('dawLogQ'); if (lq) lq.addEventListener('change', () => { st.logQ = lq.value; render(); });
    $$('[data-coll]').forEach(h => h.addEventListener('click', () => { st.coll[h.dataset.coll] = !st.coll[h.dataset.coll]; render(); }));
    $$('[data-agg-f]').forEach(s => s.addEventListener('change', () => { st.agg[+s.dataset.aggF].fid = s.selectedOption.getAttribute('value'); render(); }));
    $$('[data-agg-fn]').forEach(s => s.addEventListener('change', () => { st.agg[+s.dataset.aggFn].fn = s.selectedOption.getAttribute('value'); render(); }));
    // results row ↔ box highlight
    $$('.daw-fr,[data-li][data-f]').forEach(r => { r.addEventListener('mouseenter', () => { const b = document.querySelector(`.dai-bb[data-f="${r.dataset.f}"][data-li="${r.dataset.li || ''}"]`); if (b) b.classList.add('hl'); }); r.addEventListener('mouseleave', () => $$('.dai-bb.hl').forEach(b => b.classList.remove('hl'))); });
    $$('.dai-bb').forEach(b => b.addEventListener('click', () => { const sel = b.dataset.li ? `td[data-f="${b.dataset.f}"][data-li="${b.dataset.li}"]` : `.daw-fr[data-f="${b.dataset.f}"]`; const r = document.querySelector(sel); if (r) { $$('.hl').forEach(x => x.classList.remove('hl')); r.classList.add('hl'); r.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }));
    if (DAW.studioAfter && st.studio) DAW.studioAfter(d, st);
    if (!editing(d, st)) return;
    // value edits go to the draft
    $$('.daw-vin').forEach(el => {
      el.addEventListener('focusin', () => { U.focus = { f: el.dataset.f, li: el.dataset.li != null ? +el.dataset.li : null, t: el.dataset.t || '' }; });
      ['change', 'input'].forEach(ev => el.addEventListener(ev, () => {
        const f = DAW.find(ver.entities, el.dataset.f); let cells;
        if (el.dataset.li != null) { const row = d.draft.tabs[el.dataset.t][+el.dataset.li]; cells = row.cells; } else cells = d.draft.vals;
        const old = cells[el.dataset.f]; if (old && String(old.v) === el.value) return;
        cells[el.dataset.f] = { v: el.value, c: el.value ? 1 : 0, box: el.value && old ? old.box : null }; void f; d.changed = now(); save();
      }));
    });
    const pg = document.getElementById('dawPage'); if (!pg) return;
    pg.addEventListener('mousedown', e => { if (e.button !== 0 || e.target.closest('.dai-bb')) return; e.preventDefault(); const r = pg.getBoundingClientRect(); DRAG = { d: Object.assign(d, {}), s: +pg.dataset.s, start: [e.clientX - r.left, e.clientY - r.top] }; const dr = document.getElementById('dawDraw'); dr.style.cssText = `display:block;left:${DRAG.start[0]}px;top:${DRAG.start[1]}px;width:0;height:0`; });
    $$('.dai-bb').forEach(b => b.addEventListener('dblclick', e => { e.stopPropagation(); const br = b.getBoundingClientRect(); const li = b.dataset.li === '' ? null : +b.dataset.li; const x = li == null ? d.draft.vals[b.dataset.f] : null; annotation(d, { fid: b.dataset.f, li, value: x ? x.v : '', at: [br.left, br.top, br.width, br.height] }); }));
  }

  /* ---------- Documents by Schema Version ---------- */
  DAW.pages.bysv = ctx => {
    const s = DAW.schema(ctx.parts[2]); const v = +ctx.parts[3]; if (!s) return `<div class="daw-pad">${illus('NoEntries', 'Schema not found', '')}</div>`;
    const ver = DAW.ver(s, v); const extra = ((ver && ver.display && ver.display.list) || []).map(id => DAW.find(ver.entities, id)).filter(Boolean).map(f => ({ id: f.id, label: f.label || f.name }));
    const list = applied(DAW.visibleDocs(), U.quick || 'all', d => d.schema === s.id && d.ver === v);
    return { title: `${s.name} · Version ${v}`, html: `<div class="daw-list"><div class="daw-svh"><h1>${esc(s.name)}</h1><span class="muted">Version ${v} · ${esc(DAW.dtName(s.doc))} · ${ver && ver.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span></div>${DAW.docTable(list, { title: 'Documents', fixed: ver && ver.status === 'ACTIVE' ? { schema: s.id, ver: v } : null, extraCols: extra })}</div>`, after: () => DAW.wireDocTable(list, ver && ver.status === 'ACTIVE' ? { schema: s.id, ver: v } : null) };
  };
})();
