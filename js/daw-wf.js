/* SAP Document AI workspace: Workflows (Basic and Extension), the workflow canvas with Start/End, "+" buttons, Condition branches and the For-Each loop,
   node settings, workflow parameters, copy and paste, activation checks, Execute, Executions with timeline and cancel; extension points After Prediction
   and Validation. Sources: SAP Help pages Workflows, Basic Workflows, Extension Workflows, Create Workflow, Define Workflow, the node pages, Copy and Paste
   Workflow Nodes, Configure Workflow Parameters, Workflow Example (canvas screenshots), Add File and Start Workflow Manually, Executions, Editing and Deleting
   Workflows, Technical Constraints (20 nodes, one For-Each, 100 iterations). */
(function () {
  const H = DAW.H; const I = DAW.I; const ib = DAW.ib; const U = DAW.ui; const fmtD = iso => DAW.fmtD(iso); const X = DAW.wfx;
  const NAME_RE = /^[A-Za-z][A-Za-z0-9_-]*$/; const ID_RE = /^[A-Za-z][A-Za-z0-9_]*$/;
  const KINDS = {
    extraction: ['Extraction', 'process', 'g', 'extraction'], condition: ['Condition', 'split', 'p', 'condition'], emailSplit: ['Email Split', 'process', 'g', 'emailSplit'],
    forEach: ['For-Each', 'refresh', 'b', 'forEach'], pdfSplit: ['Pagewise PDF Split', 'pdf-attachment', 'g', 'pagewiseSplitter'], externalCall: ['External Call', 'chain-link', 'o', 'externalCallNode'],
    extractionResult: ['Extraction Result', 'document-text', 'g', 'extractionResult'], docStatus: ['Document Status', 'status-in-process', 'o', 'documentStatus'], deleteDoc: ['Delete Document', 'delete', 'r', 'deleteDocument'],
  };
  const ORDER = ['extraction', 'condition', 'emailSplit', 'forEach', 'pdfSplit', 'externalCall', 'extractionResult', 'docStatus', 'deleteDoc'];
  const MAX_NODES = 20;
  const wfs = () => DAW.ws().workflows;
  const wfById = id => wfs().find(w => w.id === id);
  const allNodes = (list, out = [], inLoop = false) => { list.forEach(n => { out.push(Object.assign(n, { _loop: inLoop })); if (n.body) allNodes(n.body, out, true); if (n.branches) { n.branches.forEach(b => allNodes(b.nodes, out, inLoop)); allNodes(n.dflt || [], out, inLoop); } }); return out; };
  const findNode = (wf, id) => allNodes(wf.nodes).find(n => n.id === id);
  const listAt = (wf, path) => { if (path === 'root') return wf.nodes; const [id, k] = path.split('.'); const n = findNode(wf, id); return k === 'body' ? n.body : k === 'd' ? n.dflt : n.branches[+k.slice(1)].nodes; };
  const parentList = (wf, id) => { let r = null; const rec = list => { if (list.some(n => n.id === id)) { r = list; return; } list.forEach(n => { if (n.body) rec(n.body); if (n.branches) { n.branches.forEach(b => rec(b.nodes)); rec(n.dflt || []); } }); }; rec(wf.nodes); return r; };
  const inLoopPath = (wf, path) => { if (path === 'root') return false; const id = path.split('.')[0]; const n = findNode(wf, id); return n.kind === 'forEach' || n._loop; };
  const newIdent = (wf, kind) => { const used = new Set(allNodes(wf.nodes).map(n => n.ident)); let i = 1; while (used.has(KINDS[kind][3] + '_' + i)) i++; return KINDS[kind][3] + '_' + i; };
  const mkNode = (wf, kind) => { const n = { id: uid('nd'), kind, ident: newIdent(wf, kind), label: '', cfg: {} }; if (kind === 'condition') { n.branches = [{ id: uid('br'), label: 'True', expr: '', nodes: [] }]; n.dflt = []; } if (kind === 'forEach') n.body = []; if (kind === 'emailSplit') Object.assign(n.cfg, { level: 1, bodies: true }); if (kind === 'externalCall') Object.assign(n.cfg, { method: 'GET', codes: '2xx' }); if (kind === 'extractionResult') Object.assign(n.cfg, { wait: 'reviewNeeded', max: 1, unit: 'hours', failBad: true }); return n; };
  const reIds = n => { n.id = uid('nd'); (n.body || []).forEach(reIds); (n.branches || []).forEach(b => { b.id = uid('br'); }); return n; };

  /* ---------- seed (part 2) ---------- */
  DAW.seed2(w => {
    const cl = w.schemas.find(s => s.name === 'invoiceClassifier'); const inv = w.schemas.find(s => s.name === 'invoice_schema'); if (!cl || !inv) return;
    const wf = { id: uid('wf'), name: 'invoicesFromEmail', label: 'Invoices from Email', desc: 'Splits incoming emails, finds the invoices among the attachments and extracts them (the example from SAP Help)', type: 'Basic', status: 'Active', by: DAW.me(), created: now(), changed: now(), params: [], clip: null,
      nodes: [{ id: uid('nd'), kind: 'emailSplit', ident: 'email', label: '', cfg: { level: 1, bodies: true } },
        { id: uid('nd'), kind: 'forEach', ident: 'forEach_1', label: 'Loop for Email Attachments', cfg: { iter: 'email.getFileIds()' }, body: [
          { id: uid('nd'), kind: 'extraction', ident: 'invoiceClassifier', label: 'Invoice Classifier', cfg: { sv: cl.id + '|1', fileExpr: 'item' } },
          { id: uid('nd'), kind: 'condition', ident: 'invoiceFilter', label: 'Invoice Filter', cfg: {}, branches: [{ id: uid('br'), label: 'True', expr: 'invoiceClassifier.fetchValue("isInvoice") == "true"', nodes: [
            { id: uid('nd'), kind: 'extraction', ident: 'invoiceExtraction', label: 'Invoice Extraction', cfg: { sv: inv.id + '|1', fileExpr: 'item' } }] }], dflt: [] }] }] };
    const ext = { id: uid('wf'), name: 'supplierCheck', label: 'Supplier Check', desc: 'After prediction: asks the ERP system whether the supplier exists and rejects invoices from unknown suppliers', type: 'Extension', status: 'Inactive', by: DAW.me(), created: now(), changed: now(), params: [], clip: null,
      nodes: [{ id: uid('nd'), kind: 'extractionResult', ident: 'result', label: 'Extraction Result', cfg: {} , docExpr: '' },
        { id: uid('nd'), kind: 'externalCall', ident: 'erpLookup', label: 'Look Up Supplier', cfg: { ch: (w.channels.find(c => c.name === 'erp_notifications') || {}).id || '', suffix: '/suppliers?name=${SAP.StringUtils.encodeUrl(result.fetchValue("senderName"))}', method: 'GET', codes: '200,404' } },
        { id: uid('nd'), kind: 'condition', ident: 'known', label: 'Known Supplier?', cfg: {}, branches: [{ id: uid('br'), label: 'Unknown', expr: 'erpLookup.getStatusCode() == 404', nodes: [
          { id: uid('nd'), kind: 'docStatus', ident: 'reject', label: 'Reject Invoice', cfg: { docExpr: 'start.getDocumentId()', status: 'rejected', reason: 'Incorrect Recipient', comment: 'Supplier ${result.fetchValue("senderName")} is not known in the ERP system.' } }] }], dflt: [] }] };
    ext.nodes[0].cfg.docExpr = 'start.getDocumentId()'; delete ext.nodes[0].docExpr;
    w.workflows.push(wf, ext);
  });

  /* ---------- list ---------- */
  function list() {
    const q = (U.wfQ || '').toLowerCase(); const ty = U.wfType || 'all'; const sel = U.sel.wf || (U.sel.wf = {}); const can = DAW.can('wfEdit');
    const rows = wfs().filter(w => (ty === 'all' || w.type === ty) && (!q || [w.name, w.label, w.desc].some(x => (x || '').toLowerCase().includes(q))))
      .sort((a, b) => { const so = U.wfSort || { by: 'changed', desc: true }; return String(a[so.by] || '').localeCompare(String(b[so.by] || '')) * (so.desc ? -1 : 1); });
    const picked = rows.filter(w => sel[w.id]);
    return { title: 'Workflows', html: `<div class="daw-list"><section class="daw-card"><div class="daw-ctb"><h3>Workflows (${rows.length})</h3>
      <ui5-segmented-button id="dawWfType">${[['all', 'All'], ['Basic', 'Basic'], ['Extension', 'Extension']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${ty === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      <ui5-input id="dawWfQ" placeholder="Search" value="${esc(U.wfQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      ${can ? `<ui5-button design="Transparent" id="dawWfCreate" data-cb="${cb(createWf)}">Create</ui5-button>` : ''}
      <ui5-button design="Transparent" id="dawWfDel" ${can && picked.length ? '' : 'disabled'} data-cb="${cb(() => delWfs(picked))}">Delete</ui5-button><span class="daw-sep"></span>
      ${ib('sort', 'Sort', () => form({ title: 'Sort', size: 'sm', fields: [{ name: 'by', label: 'Sort By', type: 'radio', value: (U.wfSort || {}).by || 'changed', options: [{ v: 'name', l: 'Workflow Name' }, { v: 'type', l: 'Workflow Type' }, { v: 'status', l: 'Status' }, { v: 'changed', l: 'Changed On' }] }, { name: 'd', label: 'Descending', type: 'switch', value: U.wfSort ? !!U.wfSort.desc : true }], submit: 'OK', onSubmit: v => { U.wfSort = { by: v.by, desc: v.d }; render(); } }))}
      ${ib('email', 'Share via Email', () => DAW.share('Workflows', location.href))}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th><th>Workflow Name</th><th>Label</th><th>Workflow Type</th><th>Status</th><th>Nodes</th><th>Executions</th><th>Changed On</th><th>Created By</th><th></th></tr></thead><tbody>
      ${rows.map(w => `<tr class="daw-row" data-id="${w.id}"><td class="ck"><ui5-checkbox data-chk="${w.id}" ${sel[w.id] ? 'checked' : ''}></ui5-checkbox></td><td><b class="daw-dn">${esc(w.name)}</b></td><td>${esc(w.label || '')}</td><td>${w.type}</td><td>${w.status === 'Active' ? '<span class="daw-st ok">Active</span>' : '<span class="daw-st">Inactive</span>'}</td><td>${X.count(w.nodes)}</td><td>${DAW.ws().execs.filter(e => e.wf === w.id).length}</td><td>${esc(fmtD(w.changed))}</td><td>${esc(w.by)}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="10" class="daw-nodata">${illus('NoEntries', 'No workflows yet', can ? 'Create a workflow and add nodes to it.' : '')}</td></tr>`}
      </tbody></table></div></section></div>`,
      after: () => {
        $$('.daw-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('workflows', r.dataset.id)); }));
        $$('ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.chk] = c.checked; render(); }));
        document.getElementById('dawWfType').addEventListener('selection-change', e => { U.wfType = e.detail.selectedItems[0].dataset.k; render(); });
        const qi = document.getElementById('dawWfQ'); qi.addEventListener('change', () => { U.wfQ = qi.value; render(); });
      } };
  }
  function createWf() {
    form({ title: 'Create Workflow', size: 'sm', fields: [
      { name: 'name', label: 'Name', req: true, validate: x => /\s/.test(x) ? 'Workflow names cannot include whitespaces' : !NAME_RE.test(x) ? 'Start with a letter; use letters, numbers, _ and -' : wfs().some(w => w.name === x) ? 'A workflow with this name already exists' : '' },
      { name: 'label', label: 'Label', hint: 'Shown as the heading of the workflow details screen.' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
      { name: 'type', label: 'Workflow Type', type: 'select', placeholder: false, value: 'Basic', options: [{ v: 'Basic', l: 'Basic' }, { v: 'Extension', l: 'Extension' }], hint: 'Basic: started by a user, an inbound channel or the API. Extension: started by SAP Document AI at the extension points After Prediction and Validation of a schema version.' }],
      submit: 'Create', onSubmit: v => { const w = { id: uid('wf'), name: v.name, label: v.label, desc: v.desc, type: v.type, status: 'Inactive', by: DAW.me(), created: now(), changed: now(), params: [], nodes: [], clip: null }; wfs().unshift(w); commit('Workflow created'); go(H('workflows', w.id)); } });
  }
  function delWfs(list) {
    const used = DAW.ws().channels.filter(c => c.target === 'Workflow' && c.targets.some(t => list.some(w => w.id === t)));
    confirmDlg('Delete', `Delete ${list.length === 1 ? `the workflow <b>${esc(list[0].name)}</b>` : `${list.length} workflows`}? Documents processed with ${list.length === 1 ? 'it' : 'them'} stay, but the execution information can no longer be shown.${used.length ? ` The inbound channels ${used.map(c => esc(c.name)).join(', ')} use ${list.length === 1 ? 'it' : 'them'} as target.` : ''}`, () => {
      const ids = list.map(w => w.id); const W = DAW.ws(); W.workflows = W.workflows.filter(w => !ids.includes(w.id)); W.execs = W.execs.filter(e => !ids.includes(e.wf));
      W.schemas.forEach(s => s.versions.forEach(v => { v.out.exts = v.out.exts.filter(x => !(x.target === 'Workflow' && ids.includes(x.ref))); }));
      U.sel.wf = {}; commit(list.length === 1 ? 'Workflow deleted' : 'Workflows deleted'); go(H('workflows'));
    }, 'Delete', true);
  }

  /* ---------- canvas ---------- */
  const pill = (n, wf, ro) => { const k = KINDS[n.kind]; const sel = U.wfSel === n.id; const err = (U.wfErr || []).includes(n.id); return `<div class="wfc-node ${sel ? 'sel' : ''} ${err ? 'err' : ''}" data-n="${n.id}" title="${esc(n.ident)}"><span class="wfc-ic k-${k[2]}">${I(k[1])}</span><span class="wfc-t">${esc(n.label || k[0])}</span></div>`; };
  const startPill = (sub, id) => `<div class="wfc-node se ${!sub && U.wfSel === 'start' ? 'sel' : ''}" ${sub ? '' : 'data-n="start"'} ${id ? `id="${id}"` : ''}><span class="wfc-ic k-s">${I('home')}</span><span class="wfc-t">Start</span></div>`;
  const endPill = sub => `<div class="wfc-node se ${sub ? 'sub' : ''}"><span class="wfc-ic ${sub ? 'k-b' : 'k-s'}">${I('flag')}</span><span class="wfc-t">End</span></div>`;
  const ln = '<i class="wfc-ln"></i>';
  const plus = (path, i, ro) => ro ? ln : `${ln}<ui5-button class="wfc-plus" icon="add" design="Default" tooltip="Add Node" data-path="${path}" data-i="${i}"></ui5-button>${ln}`;
  function nodeHtml(n, wf, ro) {
    if (n.kind === 'condition') return `<div class="wfc-cond">${pill(n, wf, ro)}<div class="wfc-brs">${n.branches.map((b, bi) => `<div class="wfc-br"><span class="wfc-tag">${esc(b.label || 'Branch ' + (bi + 1))}</span>${seq(b.nodes, n.id + '.b' + bi, wf, ro)}</div>`).join('')}<div class="wfc-br"><span class="wfc-tag">default</span>${seq(n.dflt, n.id + '.d', wf, ro)}</div></div></div>`;
    if (n.kind === 'forEach') return `<div class="wfc-loop"><div class="wfc-lh">${pill(n, wf, ro)}</div><div class="wfc-row">${startPill(true)}${seq(n.body, n.id + '.body', wf, ro)}${endPill(true)}</div></div>`;
    return pill(n, wf, ro);
  }
  const seq = (list, path, wf, ro) => list.map((n, i) => plus(path, i, ro) + nodeHtml(n, wf, ro)).join('') + plus(path, list.length, ro);
  function addMenu(el, wf) {
    const path = el.dataset.path; const i = +el.dataset.i; const loop = inLoopPath(wf, path); const hasLoop = allNodes(wf.nodes).some(n => n.kind === 'forEach');
    const insert = n => leave(wf, () => { if (X.count(wf.nodes) + X.count([n]) > MAX_NODES) { toast(`A workflow can have no more than ${MAX_NODES} nodes`); return; } listAt(wf, path).splice(i, 0, n); wf.changed = now(); U.wfSel = n.id; U.wfPanel = null; commit(); });
    const items = ORDER.map(k => ({ label: KINDS[k][0], icon: KINDS[k][1], disabled: (k === 'forEach' && (loop || hasLoop)) || (k === 'deleteDoc' && wf.type === 'Extension'), fn: () => insert(mkNode(wf, k)) }));
    items.push(null, { label: 'Paste', icon: 'paste', disabled: !wf.clip, fn: () => { const n = reIds(JSON.parse(JSON.stringify(wf.clip))); if (n.kind === 'forEach' && (loop || hasLoop)) { toast('A workflow can include only one For-Each node. Delete the current one first.'); return; } if (allNodes(wf.nodes).some(x => x.ident === n.ident)) n.ident = newIdent(wf, n.kind); insert(n); } });
    showMenu(el, items);
  }

  /* ---------- node settings panel ---------- */
  const svOpts = () => { const o = []; DAW.ws().schemas.forEach(s => s.versions.forEach(v => o.push({ v: s.id + '|' + v.v, l: `${s.name} (version ${v.v})${v.status === 'ACTIVE' ? '' : ' – inactive'}` }))); return o; };
  const sel = (k, opts, val, ro, extra = '') => `<ui5-select data-k="${k}" ${ro ? 'disabled' : ''} ${extra}>${opts.map(o => typeof o === 'string' ? { v: o, l: o } : o).map(o => `<ui5-option value="${esc(o.v)}" ${String(o.v) === String(val ?? '') ? 'selected' : ''}>${esc(o.l)}</ui5-option>`).join('')}</ui5-select>`;
  const inp = (k, val, ro, ph = '') => `<ui5-input data-k="${k}" value="${esc(val ?? '')}" ${ro ? 'readonly' : ''} placeholder="${esc(ph)}"></ui5-input>`;
  const area = (k, val, ro, rows = 2, ph = '') => `<ui5-textarea data-k="${k}" rows="${rows}" growing value="${esc(val ?? '')}" ${ro ? 'readonly' : ''} placeholder="${esc(ph)}" class="mono"></ui5-textarea>`;
  const sw = (k, on, ro) => `<ui5-switch data-k="${k}" ${on ? 'checked' : ''} ${ro ? 'disabled' : ''}></ui5-switch>`;
  const fld = (label, html, opt = {}) => `<div class="daw-pf ${opt.row ? 'row' : ''}"><ui5-label ${opt.req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${html}${opt.hint ? `<div class="hint">${opt.hint}</div>` : ''}${opt.err ? `<div class="daw-err">${esc(opt.err)}</div>` : ''}</div>`;
  function panelState(wf, n) {
    if (!U.wfPanel || U.wfPanel.id !== n.id) U.wfPanel = { id: n.id, d: JSON.parse(JSON.stringify({ ident: n.ident, label: n.label, cfg: n.cfg, branches: n.branches || null })), errs: {} };
    return U.wfPanel;
  }
  function readPanel(P) {
    $$('#wfPanel [data-k]').forEach(el => {
      const k = el.dataset.k; const tag = el.tagName; let v;
      if (tag === 'UI5-SWITCH' || tag === 'UI5-CHECKBOX') v = !!el.checked; else if (tag === 'UI5-SELECT') v = el.selectedOption ? el.selectedOption.getAttribute('value') : ''; else v = el.value;
      const p = k.split('.'); let o = P.d; for (let i = 0; i < p.length - 1; i++) { const key = /^\d+$/.test(p[i]) ? +p[i] : p[i]; if (o[key] == null) o[key] = {}; o = o[key]; } o[p[p.length - 1]] = v;
    });
  }
  const touch = P => { readPanel(P); P.typed = true; };
  const exprErr = (src, req) => { if (!String(src || '').trim()) return req ? 'Enter an expression' : ''; return X.check(src); };
  const tmplErr = src => { const m = String(src || '').match(/\$\{((?:[^{}"']|"[^"]*"|'[^']*')*)\}/g) || []; for (const x of m) { const e = X.check(x.slice(2, -1)); if (e) return e; } return ''; };
  function validateNode(wf, n, d) {
    const e = {}; const others = allNodes(wf.nodes).filter(x => x.id !== n.id).map(x => x.ident);
    if (!d.ident) e.ident = 'Enter an identifier'; else if (!ID_RE.test(d.ident)) e.ident = 'Use letters, numbers and underscores; start with a letter'; else if (X.RESERVED.includes(d.ident)) e.ident = `${d.ident} is a reserved keyword`; else if (others.includes(d.ident)) e.ident = 'Another node has this identifier';
    const c = d.cfg || {};
    if (n.kind === 'extraction') { if (!c.sv) e.sv = 'Select a schema version'; else { const [sid, vv] = c.sv.split('|'); const s = DAW.schema(sid); const v = s && DAW.ver(s, vv); if (!v) e.sv = 'The schema version no longer exists'; else DAW.fields(v.entities).filter(f => f.proc === 'Input' && f.mand).forEach(f => { const x = (c.inputs || {})[f.id]; if (!x || !String(x.v || '').trim()) e['inp_' + f.id] = 'Enter a value for this mandatory field'; }); } Object.entries(c.inputs || {}).forEach(([fid, x]) => { if (x.expr && x.v) { const m = X.check(x.v); if (m) e['inp_' + fid] = m; } }); }
    if (['extraction', 'emailSplit', 'pdfSplit'].includes(n.kind)) { const m = exprErr(c.fileExpr, false); if (m) e.fileExpr = m; }
    if (n.kind === 'forEach') { const m = exprErr(c.iter, true); if (m) e.iter = m; }
    if (n.kind === 'condition') (d.branches || []).forEach((b, i) => { const m = exprErr(b.expr, true); if (m) e['br' + i] = m; });
    if (n.kind === 'externalCall') { if (!c.ch) e.ch = 'Select a channel'; if (/[<>\\^`|]/.test(String(c.suffix || '').replace(/\$\{[^}]*\}/g, '')) || /(^|[^$])\{/.test(c.suffix || '')) e.suffix = 'Characters not permitted: < > \\ ^ ` | and { } not preceded by $'; else { const m = tmplErr(c.suffix); if (m) e.suffix = m; } if (c.method === 'POST' && c.payload) { const m = tmplErr(c.payload); if (m) e.payload = m; else { try { JSON.parse(String(c.payload).replace(/\$\{((?:[^{}"']|"[^"]*"|'[^']*')*)\}/g, '0')); } catch (x) { e.payload = 'Invalid JSON: ' + x.message; } } } if (c.codes && !/^\s*[1-5][0-9x]{2}(\s*,\s*[1-5][0-9x]{2})*\s*$/i.test(c.codes)) e.codes = 'Use codes like 200 or patterns like 2xx, separated by commas'; }
    if (['extractionResult', 'docStatus', 'deleteDoc'].includes(n.kind)) { const m = exprErr(c.docExpr, true); if (m) e.docExpr = m; }
    if (n.kind === 'extractionResult' && c.wait === 'confirmed') { const mins = (+c.max || 0) * ({ minutes: 1, hours: 60, days: 1440 }[c.unit || 'hours']); if (!(mins > 0)) e.max = 'Enter a positive number'; else if (mins > 8640) e.max = 'The maximum is 8,640 minutes (6 days)'; }
    if (n.kind === 'docStatus') { if (!c.status) e.status = 'Select a status'; if (c.status === 'rejected' && !c.reason) e.reason = 'Select a rejection reason'; const m = tmplErr(c.comment); if (m) e.comment = m; }
    if (n.kind === 'deleteDoc' && wf.type === 'Extension') e.ident = e.ident || 'Delete Document nodes can\'t be used in extension workflows';
    return e;
  }
  function nodePanel(wf, n, ro) {
    const P = panelState(wf, n); const d = P.d; const c = d.cfg; const E = P.errs; const k = KINDS[n.kind];
    let body = fld('Identifier', inp('ident', d.ident, ro), { req: true, err: E.ident, hint: 'Used in expressions of later nodes, for example ' + esc(d.ident || 'node') + (n.kind === 'extraction' ? '.fetchValue("field")' : n.kind === 'emailSplit' || n.kind === 'pdfSplit' ? '.getFileIds()' : n.kind === 'externalCall' ? '.getStatusCode()' : '') }) + fld('Label', inp('label', d.label, ro));
    const fileX = () => fld('File ID Expression', inp('cfg.fileExpr', c.fileExpr, ro, n._loop ? 'item' : 'Default: the file that started the workflow'), { err: E.fileExpr, hint: n._loop ? 'Inside the For-Each loop, item is the file of the current iteration.' : '' });
    if (n.kind === 'extraction') {
      const [sid, vv] = String(c.sv || '').split('|'); const s = DAW.schema(sid); const v = s && DAW.ver(s, vv); const inF = v ? DAW.fields(v.entities).filter(f => f.proc === 'Input') : [];
      body += fld('Schema Version', sel('cfg.sv', [{ v: '', l: '' }].concat(svOpts()), c.sv, ro, 'data-re="1"'), { req: true, err: E.sv, hint: v && v.status !== 'ACTIVE' ? 'This version is inactive. Activate it before you activate or run the workflow.' : '' });
      body += `<h4>Schema Input Fields</h4>${inF.length ? inF.map(f => { const x = (c.inputs || {})[f.id] || {}; return `<div class="daw-pf"><ui5-label ${f.mand ? 'required' : ''} show-colon>${esc(f.label || f.name)}</ui5-label><div class="wfp-inrow">${inp('cfg.inputs.' + f.id + '.v', x.v, ro)}<ui5-checkbox data-k="cfg.inputs.${f.id}.expr" text="Expression" ${x.expr ? 'checked' : ''} ${ro ? 'disabled' : ''}></ui5-checkbox></div>${E['inp_' + f.id] ? `<div class="daw-err">${esc(E['inp_' + f.id])}</div>` : ''}</div>`; }).join('') : '<div class="muted small">No data</div>'}` + fileX();
    }
    if (n.kind === 'condition') {
      body += `<h4>Branches</h4>${(d.branches || []).map((b, i) => `<div class="wfp-br"><div class="wfp-brh"><b>${esc(b.label || 'Branch ' + (i + 1))}</b><span class="grow"></span>${ro ? '' : ib('navigation-up-arrow', 'Move Up', () => moveBr(i, -1), i ? '' : 'disabled') + ib('navigation-down-arrow', 'Move Down', () => moveBr(i, 1), i < d.branches.length - 1 ? '' : 'disabled') + ib('delete', 'Delete Branch', () => { touch(P); if (d.branches[i].nodes.length) { confirmDlg('Delete Branch', `The branch ${esc(d.branches[i].label || '')} has ${d.branches[i].nodes.length} node(s). Delete it with its nodes?`, () => { d.branches.splice(i, 1); render(); }, 'Delete', true); return; } d.branches.splice(i, 1); render(); })}</div>
        ${fld('Label', inp(`branches.${i}.label`, b.label, ro))}${fld('Condition Expression', area(`branches.${i}.expr`, b.expr, ro, 2, 'invoiceClassifier.fetchValue("isInvoice") == "true"'), { req: true, err: E['br' + i] })}</div>`).join('')}
        <div class="wfp-br dflt"><b>default</b><div class="muted small">Taken when no condition is true. It can't be edited or deleted.</div></div>${ro ? '' : `<ui5-button design="Transparent" icon="add" id="wfAddBr" data-cb="${cb(() => { touch(P); d.branches.push({ id: uid('br'), label: '', expr: '', nodes: [] }); render(); })}">Add Branch</ui5-button>`}`;
    }
    if (n.kind === 'emailSplit') body += fileX() + fld('Nesting Level', `<ui5-step-input data-k="cfg.level" min="1" max="5" value="${+c.level || 1}" ${ro ? 'readonly' : ''}></ui5-step-input>`, { hint: 'Level 1: the email and its attachments. Level 2: also an email attached to it, with its attachments.' }) + fld('Attachment Extensions to Include', inp('cfg.exts', c.exts, ro, 'PDF, DOCX, PPTX'), { hint: 'Empty: all attachments are processed.' }) + fld('Include Email Bodies', sw('cfg.bodies', c.bodies !== false, ro), { row: true });
    if (n.kind === 'forEach') body += fld('Iterator Expression', area('cfg.iter', c.iter, ro, 2, 'email.getFileIds()'), { req: true, err: E.iter, hint: 'An expression that returns a list of file IDs. No more than 100 iterations.' });
    if (n.kind === 'pdfSplit') body += fileX();
    if (n.kind === 'externalCall') {
      const chs = DAW.ws().channels.filter(x => x.dir === 'Outbound');
      body += fld('Channel ID', sel('cfg.ch', [{ v: '', l: '' }].concat(chs.map(x => ({ v: x.id, l: `${x.name}${x.status === 'Active' ? '' : ' – inactive'}` }))), c.ch, ro), { req: true, err: E.ch, hint: chs.length ? 'The channel gives the base URL, authentication and connection settings.' : 'Create an outbound channel first (Channels).' })
        + fld('URL Suffix', inp('cfg.suffix', c.suffix, ro, '/api/users/123 or /search?query=${extraction_1.fetchValue("searchTerm")}'), { err: E.suffix })
        + fld('HTTP Method', sel('cfg.method', ['GET', 'POST'], c.method || 'GET', ro, 'data-re="1"'), { req: true })
        + fld('Success Status Codes', inp('cfg.codes', c.codes, ro, '2xx'), { err: E.codes, hint: 'For example 200,201 or 2xx,3xx. Default: 2xx.' })
        + (c.method === 'POST' ? fld('Payload Data', area('cfg.payload', c.payload, ro, 5, '{ "documentId": "${extraction_1.getDocumentId()}" }'), { err: E.payload, hint: 'JSON. Use SAP.StringUtils.escapeJson(…) for text from documents.' }) : '')
        + '<div class="hint">Timeout: 30 seconds.</div>';
    }
    if (n.kind === 'extractionResult') {
      body += fld('Document ID Expression', inp('cfg.docExpr', c.docExpr, ro, wf.type === 'Extension' ? 'start.getDocumentId()' : 'extraction_1.getDocumentId()'), { req: true, err: E.docExpr });
      if (wf.type === 'Extension') body += '<div class="hint">Wait for Status, Max Wait Time and Fail on Rejected/Obsolete Status aren\'t available in extension workflows.</div>';
      else body += fld('Wait for Status', sel('cfg.wait', [{ v: 'reviewNeeded', l: 'Review Needed' }, { v: 'confirmed', l: 'Confirmed' }], c.wait || 'reviewNeeded', ro, 'data-re="1"'), { req: true })
        + (c.wait === 'confirmed' ? fld('Max Wait Time', `<div class="wfp-inrow">${inp('cfg.max', c.max ?? 1, ro)}${sel('cfg.unit', [{ v: 'minutes', l: 'Minutes' }, { v: 'hours', l: 'Hours' }, { v: 'days', l: 'Days' }], c.unit || 'hours', ro)}</div>`, { err: E.max, hint: 'Default 1 hour, at most 8,640 minutes (6 days).' }) : '')
        + fld('Fail on Rejected/Obsolete Status', sw('cfg.failBad', c.failBad !== false, ro), { row: true });
    }
    if (n.kind === 'docStatus') body += fld('Document ID', inp('cfg.docExpr', c.docExpr, ro, 'extraction_1.getDocumentId()'), { req: true, err: E.docExpr })
      + fld('Target Document Status', sel('cfg.status', [{ v: '', l: '' }, { v: 'confirmed', l: 'Confirmed' }, { v: 'rejected', l: 'Rejected' }, { v: 'reviewNeeded', l: 'Review Needed' }], c.status, ro, 'data-re="1"'), { req: true, err: E.status })
      + (c.status === 'rejected' ? fld('Rejection Reason', sel('cfg.reason', [''].concat(DAW.REJECT), c.reason, ro, 'data-re="1"'), { req: true, err: E.reason }) + (c.reason ? fld('Rejection Comment', inp('cfg.comment', c.comment, ro, 'Document ${extraction_1.fetchValue("documentNumber")} rejected due to quality issues.'), { err: E.comment }) : '') : '');
    if (n.kind === 'deleteDoc') body += fld('Document ID', inp('cfg.docExpr', c.docExpr, ro, 'extraction_1 or extraction_1.getDocumentId()'), { req: true, err: E.docExpr }) + fld('Delete Associated File', sw('cfg.delFile', !!c.delFile, ro), { row: true, hint: 'Caution: other documents linked to the same file are deleted too.' });
    const errN = Object.keys(E).length;
    return `<aside class="wfp" id="wfPanel"><div class="wfp-h"><span class="wfc-ic k-${k[2]}">${I(k[1])}</span><b>${esc(k[0])}</b><span class="grow"></span>${ro ? '' : ib('overflow', 'More', el => showMenu(el, [{ label: 'Copy', icon: 'copy', fn: () => { wf.clip = JSON.parse(JSON.stringify(n)); delete wf.clip._loop; commit('Node copied to the clipboard of this workflow'); } }, { label: 'Delete', icon: 'delete', fn: () => delNode(wf, n) }]), 'id="wfNodeMore"')}${ib('decline', 'Close', () => leave(wf, () => { U.wfSel = null; U.wfPanel = null; render(); }))}</div>
      ${errN ? `<ui5-message-strip design="Negative" hide-close-button>Correct ${errN} entr${errN === 1 ? 'y' : 'ies'}.</ui5-message-strip>` : ''}<div class="wfp-b">${body}</div>
      ${ro ? '' : `<div class="wfp-f"><span class="daw-epd">${P.typed ? 'Not applied yet' : ''}</span><ui5-button design="Emphasized" id="wfApply" data-cb="${cb(() => applyNode(wf, n))}">Apply</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.wfPanel = null; U.wfSel = null; render(); })}">Cancel</ui5-button></div>`}</aside>`;
    function moveBr(i, dir) { touch(P); const b = d.branches.splice(i, 1)[0]; d.branches.splice(i + dir, 0, b); render(); }
  }
  /* What is typed in the panel stays over a redraw, and other clicks ask before they throw it away */
  function leave(wf, fn) {
    const P = U.wfPanel, Q = U.wfParams, n = P && P.typed ? findNode(wf, P.id) : null, start = !!Q && Q.id === wf.id && Q.typed;
    if (!n && !start) { fn(); return; }
    form({ title: 'Unsaved Changes', size: 'sm', html: `<p style="margin:0">You have changed ${n ? `the settings of <b>${esc(n.label || KINDS[n.kind][0])}</b>` : 'the <b>workflow parameters</b>'}, but you have not applied them yet.</p>`, submit: 'Apply', submit2: 'Discard Changes',
      onSubmit: (x, close, discard) => { if (!discard && !(n ? applyNode(wf, n) : applyParams(wf))) return; U.wfPanel = null; U.wfParams = null; fn(); } });
  }
  // true when the settings are fine and stored
  function applyNode(wf, n) {
    const P = U.wfPanel; readPanel(P); const d = P.d;
    if (d.cfg && d.cfg.inputs) Object.values(d.cfg.inputs).forEach(x => { x.expr = !!x.expr; });
    P.errs = validateNode(wf, n, d); if (Object.keys(P.errs).length) { render(); return; }
    n.ident = d.ident; n.label = d.label; n.cfg = d.cfg; if (n.kind === 'emailSplit') n.cfg.level = +n.cfg.level || 1;
    if (n.branches) { const old = n.branches; n.branches = d.branches.map(b => Object.assign(old.find(o => o.id === b.id) || { nodes: [] }, { id: b.id, label: b.label, expr: b.expr })); }
    wf.changed = now(); U.wfErr = (U.wfErr || []).filter(x => x !== n.id); U.wfPanel = null; commit('Node saved'); return true;
  }
  function delNode(wf, n) {
    const go2 = () => { const l = parentList(wf, n.id); l.splice(l.indexOf(n), 1); wf.changed = now(); U.wfSel = null; U.wfPanel = null; commit('Node deleted'); };
    const inner = (n.body || []).length + (n.branches || []).reduce((a, b) => a + b.nodes.length, 0) + (n.dflt || []).length;
    if (inner) confirmDlg('Delete Node', `Delete <b>${esc(n.label || KINDS[n.kind][0])}</b> and the ${inner} node(s) inside it?`, go2, 'Delete', true); else go2();
  }
  function readParams(P) { $$('[data-pn]').forEach(el => { P.list[+el.dataset.pn].name = el.value; }); $$('[data-pt]').forEach(el => { P.list[+el.dataset.pt].type = el.selectedOption.getAttribute('value'); }); $$('[data-pm]').forEach(el => { P.list[+el.dataset.pm].mand = el.checked; }); $$('[data-psel]').forEach(el => { P.sel[+el.dataset.psel] = el.checked; }); P.err = ''; }
  function applyParams(wf) {
    const P = U.wfParams; readParams(P); const names = P.list.map(p => p.name.trim()); const bad = names.find(nm => !ID_RE.test(nm));
    if (bad !== undefined) { P.err = `Parameter names start with a letter and use letters, numbers and underscores${bad ? ': ' + bad : ''}`; render(); return; }
    if (new Set(names).size !== names.length) { P.err = 'Parameter names must be unique'; render(); return; }
    wf.params = P.list.map(p => ({ name: p.name.trim(), type: p.type, mand: !!p.mand })); wf.changed = now(); U.wfParams = null; U.wfSel = null; commit('Workflow parameters saved'); return true;
  }
  function startPanel(wf, ro) {
    const P = U.wfParams && U.wfParams.id === wf.id ? U.wfParams : (U.wfParams = { id: wf.id, list: JSON.parse(JSON.stringify(wf.params || [])), sel: {}, err: '' });
    return `<aside class="wfp" id="wfPanel"><div class="wfp-h"><span class="wfc-ic k-s">${I('home')}</span><b>Start</b><span class="grow"></span>${ib('decline', 'Close', () => leave(wf, () => { U.wfSel = null; U.wfParams = null; render(); }))}</div><div class="wfp-b">
      ${wf.type === 'Extension' ? `<h4>Built-In Global Parameters</h4><table class="daw-tbl small"><tbody><tr><td class="mono">start.getDocumentId()</td><td>ID of the document being processed</td></tr><tr><td class="mono">start.getExtensionPhase()</td><td>afterPrediction or validation</td></tr></tbody></table>` : ''}
      <div class="daw-ctb" style="padding-left:0"><h3>Workflow Parameters (${P.list.length})</h3><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" id="wfPAdd" data-cb="${cb(() => { readParams(P); P.typed = true; P.list.push({ name: '', type: 'String', mand: false }); render(); })}">Add</ui5-button><ui5-button design="Transparent" id="wfPDel" data-cb="${cb(() => { readParams(P); P.typed = true; P.list = P.list.filter((x, i) => !P.sel[i]); P.sel = {}; render(); })}">Delete</ui5-button>`}</div>
      ${P.err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(P.err)}</ui5-message-strip>` : ''}
      <table class="daw-tbl small"><thead><tr><th class="ck"></th><th>Name</th><th>Type</th><th>Mandatory</th></tr></thead><tbody>${P.list.map((p, i) => `<tr><td class="ck">${ro ? '' : `<ui5-checkbox data-psel="${i}" ${P.sel[i] ? 'checked' : ''}></ui5-checkbox>`}</td><td><ui5-input data-pn="${i}" value="${esc(p.name)}" ${ro ? 'readonly' : ''}></ui5-input></td><td><ui5-select data-pt="${i}" ${ro ? 'disabled' : ''}>${['String', 'Number', 'Boolean'].map(t => `<ui5-option value="${t}" ${p.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></td><td><ui5-switch data-pm="${i}" ${p.mand ? 'checked' : ''} ${ro ? 'disabled' : ''}></ui5-switch></td></tr>`).join('') || '<tr><td colspan="4" class="daw-nodata">No parameters</td></tr>'}</tbody></table>
      <div class="hint" style="margin-top:.5rem">Use a parameter in expressions with start.getInputParameter('name').</div></div>
      ${ro ? '' : `<div class="wfp-f"><span class="daw-epd">${P.typed ? 'Not applied yet' : ''}</span><ui5-button design="Emphasized" id="wfPApply" data-cb="${cb(() => applyParams(wf))}">Apply</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.wfParams = null; U.wfSel = null; render(); })}">Cancel</ui5-button></div>`}</aside>`;
  }

  /* ---------- activation and execution ---------- */
  function activationErrors(wf) {
    const out = []; if (!wf.nodes.length) out.push(['', 'The workflow has no nodes. Add at least one node.']);
    if (X.count(wf.nodes) > MAX_NODES) out.push(['', `The workflow has more than ${MAX_NODES} nodes.`]);
    allNodes(wf.nodes).forEach(n => { const e = validateNode(wf, n, { ident: n.ident, label: n.label, cfg: n.cfg, branches: n.branches }); Object.values(e).forEach(m => out.push([n.id, `${n.label || KINDS[n.kind][0]} (${n.ident}): ${m}`]));
      if (n.kind === 'extraction' && n.cfg.sv) { const [sid, vv] = n.cfg.sv.split('|'); const s = DAW.schema(sid); const v = s && DAW.ver(s, vv); if (v && v.status !== 'ACTIVE') out.push([n.id, `${n.label || 'Extraction'} (${n.ident}): the schema version ${s.name} (version ${v.v}) is inactive. Activate it first.`]); } });
    return out;
  }
  function activate(wf) {
    const errs = activationErrors(wf); U.wfErr = errs.map(e => e[0]).filter(Boolean);
    if (errs.length) { infoDlg('Workflow Can\'t Be Activated', `<p style="margin-top:0">Correct the following and try again:</p><ul>${errs.map(e => `<li>${esc(e[1])}</li>`).join('')}</ul>`); render(); return; }
    wf.status = 'Active'; wf.changed = now(); U.wfSel = null; U.wfPanel = null; commit('Workflow activated');
  }
  function execute(wf) {
    let file = null;
    const fields = [{ name: '_file', type: 'html', label: 'File', html: () => `<div class="wfx-file"><ui5-button icon="browse-folder" id="wfxBrowse" data-cb="${cb(() => DAI.pickFile('.pdf,.png,.jpg,.jpeg,.tiff,.tif,.eml,.docx,.xlsx,.txt', f => { if (f) { file = f; const el = document.getElementById('wfxName'); if (el) el.textContent = f.name; } }))}">Browse…</ui5-button><span id="wfxName" class="muted">${file ? esc(file.name) : 'No file selected'}</span></div>` }]
      .concat((wf.params || []).length ? [{ name: '_h', type: 'html', html: '<h4 class="daw-h4">Execution Parameters</h4>' }] : [])
      .concat((wf.params || []).map(p => p.type === 'Boolean' ? { name: 'p_' + p.name, label: p.name, type: 'switch' } : { name: 'p_' + p.name, label: p.name, type: p.type === 'Number' ? 'number' : 'text', req: p.mand }));
    form({ title: 'Execute Workflow', size: 'sm', intro: `Upload a file and start <b>${esc(wf.name)}</b>.`, fields, submit: 'Submit',
      onSubmit: v => {
        if (!file) return 'Select a file';
        const params = {}; (wf.params || []).forEach(p => { params[p.name] = v['p_' + p.name]; });
        const ex = X.run(wf, { file: file.name, params, by: DAW.me() }); void ex; U.wfTab = 'executions'; commit('Workflow execution started');
      } });
  }
  DAW.runWorkflow = (wf, o) => { if (wf.status !== 'Active') return null; return X.run(wf, o); };

  /* ---------- details ---------- */
  function details(wf, ctx) {
    const ro = wf.status === 'Active' || !DAW.can('wfEdit'); const can = DAW.can('wfEdit'); const tab = U.wfTab || 'definition';
    const acts = [];
    if (can) acts.push(wf.status === 'Active' ? `<ui5-button id="wfDeact" data-cb="${cb(() => { wf.status = 'Inactive'; wf.changed = now(); U.wfTab = 'definition'; commit('Workflow deactivated'); })}">Deactivate</ui5-button>` : `<ui5-button design="Emphasized" id="wfAct" data-cb="${cb(() => leave(wf, () => activate(wf)))}">Activate</ui5-button>`);
    if (wf.status === 'Active' && wf.type === 'Basic' && DAW.can('workflows')) acts.push(`<ui5-button design="Emphasized" id="wfExec" data-cb="${cb(() => execute(wf))}">Execute</ui5-button>`);
    if (can) acts.push(`<ui5-button design="Transparent" id="wfEdit" ${wf.status === 'Active' ? 'disabled tooltip="Deactivate the workflow to edit it"' : ''} data-cb="${cb(() => form({ title: 'Edit Workflow', size: 'sm', fields: [{ name: 'label', label: 'Label', value: wf.label }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3, value: wf.desc }], submit: 'Save', onSubmit: v => { wf.label = v.label; wf.desc = v.desc; wf.changed = now(); commit('Workflow saved'); } }))}">Edit</ui5-button>`,
      `<ui5-button design="Transparent" id="wfDel1" data-cb="${cb(() => delWfs([wf]))}">Delete</ui5-button>`);
    acts.push(ib('email', 'Share via Email', () => DAW.share('workflow ' + wf.name, location.href)));
    const used = wf.type === 'Extension' ? DAW.ws().schemas.flatMap(s => s.versions.flatMap(v => v.out.exts.filter(x => x.target === 'Workflow' && x.ref === wf.id).map(x => `${s.name} v${v.v} (${x.type})`))) : DAW.ws().channels.filter(c => c.target === 'Workflow' && c.targets.includes(wf.id)).map(c => c.name);
    const head = `<div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('workflows')}">Workflows</a> /</div><h1>${esc(wf.label || wf.name)}</h1>${wf.desc ? `<div class="muted">${esc(wf.desc)}</div>` : ''}</div><div class="daw-oha">${acts.join('')}</div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Workflow Name:</span> <b>${esc(wf.name)}</b></div><div><span>Workflow Type:</span> <b>${wf.type}</b></div></div><div class="daw-ohk"><div><span>Nodes:</span> <b>${X.count(wf.nodes)} of ${MAX_NODES}</b></div><div><span>${wf.type === 'Extension' ? 'Assigned To' : 'Inbound Channels'}:</span> <b>${esc(used.join(', ') || '–')}</b></div></div><div class="daw-ohk"><div><span>Changed On:</span> <b>${esc(fmtD(wf.changed))}</b></div><div><span>Created By:</span> <b>${esc(wf.by)}</b></div></div><div class="daw-ohs"><div class="lbl">Status</div><div class="big">${wf.status === 'Active' ? '<span class="daw-st ok">Active</span>' : '<span class="daw-st">Inactive</span>'}</div></div></div></div>
      <ui5-tabcontainer id="wfTabs" class="daw-tabs" collapsed fixed><ui5-tab text="Definition" data-k="definition" ${tab === 'definition' ? 'selected' : ''}></ui5-tab><ui5-tab text="Executions" data-k="executions" ${tab === 'executions' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer>`;
    let body;
    if (tab === 'executions') body = execList(wf);
    else {
      const selN = U.wfSel && U.wfSel !== 'start' ? findNode(wf, U.wfSel) : null; const panel = U.wfSel === 'start' ? startPanel(wf, ro) : selN ? nodePanel(wf, selN, ro) : '';
      const z = U.wfZoom || 1;
      body = `${wf.status === 'Active' ? `<ui5-message-strip hide-close-button class="wfc-msg">The workflow is active. Deactivate it to change nodes or parameters.</ui5-message-strip>` : ''}
        <div class="wfc-wrap ${panel ? 'with-p' : ''}"><div class="wfc-box"><div class="wfc-tools">${ib('zoom-in', 'Zoom In', () => { U.wfZoom = Math.min(1.6, z + 0.1); render(); })}${ib('zoom-out', 'Zoom Out', () => { U.wfZoom = Math.max(0.5, z - 0.1); render(); })}${ib('full-screen', 'Fit', () => { const cv = document.getElementById('wfCanvas'), row = $('.wfc-in>.wfc-row', cv); U.wfZoom = Math.max(0.5, Math.min(1, Math.floor((cv.clientWidth - 48) / row.scrollWidth * 20) / 20)); U.wfLeft = 0; render(); })}</div>
          <div class="wfc" id="wfCanvas"><div class="wfc-in" style="transform:scale(${z})"><div class="wfc-row">${startPill(false, 'wfStart')}${seq(wf.nodes, 'root', wf, ro)}${endPill(false)}</div></div></div></div>${panel}</div>`;
    }
    return { title: wf.name, html: `<div class="daw-obj">${head}${body}</div>`,
      after: () => {
        document.getElementById('wfTabs').addEventListener('tab-select', e => { const k = e.detail.tab.dataset.k; if ((U.wfPanel || {}).typed || (U.wfParams || {}).typed) render(); leave(wf, () => { U.wfTab = k; render(); }); });
        // the canvas stays where it was, and a node that has just been added or chosen is in view
        const cv = document.getElementById('wfCanvas');
        if (cv) { if (U.wfAt !== wf.id) { U.wfAt = wf.id; U.wfLeft = 0; } cv.scrollLeft = U.wfLeft || 0; const nd = $('.wfc-node.sel', cv); if (nd) { const a = nd.getBoundingClientRect(), b = cv.getBoundingClientRect(); if (a.right > b.right - 40) cv.scrollLeft += a.right - b.right + 80; else if (a.left < b.left + 40) cv.scrollLeft -= b.left - a.left + 80; } U.wfLeft = cv.scrollLeft; cv.addEventListener('scroll', () => { U.wfLeft = cv.scrollLeft; }); }
        $$('.wfc-plus').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); addMenu(b, wf); }));
        $$('.wfc-node[data-n]').forEach(nd => nd.addEventListener('click', e => { e.stopPropagation(); if (U.wfSel !== nd.dataset.n) leave(wf, () => { U.wfSel = nd.dataset.n; U.wfPanel = null; U.wfParams = null; render(); }); }));
        const pn = document.getElementById('wfPanel'), touched = e => { const start = e.target.closest('[data-pn],[data-pt],[data-pm]'), P = start ? U.wfParams : e.target.closest('[data-k]') && U.wfPanel; if (!P || ro) return; if (start) { readParams(P); P.typed = true; } else touch(P); const s = pn.querySelector('.daw-epd'); if (s) s.textContent = 'Not applied yet'; };
        if (pn) ['input', 'change'].forEach(ev => pn.addEventListener(ev, touched));
        $$('#wfPanel [data-re]').forEach(el => el.addEventListener('change', () => { if (U.wfPanel) { readPanel(U.wfPanel); render(); } }));
        wireExecList(wf);
      } };
  }

  /* ---------- executions ---------- */
  const EX_ST = { Scheduled: '', Running: 'info', Completed: 'ok', Failed: 'err', Canceled: 'warn' };
  const exSt = s => `<span class="daw-st ${EX_ST[s] || ''}">${s}</span>`;
  const dur = e => { if (!e.started) return '–'; const ms = Date.parse(e.ended || now()) - Date.parse(e.started); return ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s'; };
  function execList(wf) {
    if (wf.status !== 'Active') return `<div class="daw-pad">${illus('NoEntries', 'Executions aren\'t available', 'The workflow is inactive. Executions can be shown for active workflows only.')}</div>`;
    const q = (U.exQ || '').toLowerCase(); const sel = U.sel.ex || (U.sel.ex = {});
    const rows = DAW.ws().execs.filter(e => e.wf === wf.id && (!q || [e.id, e.status, e.fileName, e.by].some(x => String(x || '').toLowerCase().includes(q))));
    const running = rows.filter(e => ['Scheduled', 'Running'].includes(e.status)); const picked = running.filter(e => sel[e.id]);
    return `<section class="daw-card" style="margin-top:1rem"><div class="daw-ctb"><h3>Executions (${rows.length})</h3><span class="grow"></span><ui5-input id="wfExQ" placeholder="Search" value="${esc(U.exQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-button design="Transparent" id="wfExCancel" ${picked.length ? '' : 'disabled'} data-cb="${cb(() => cancel(picked))}">Cancel</ui5-button><ui5-button design="Transparent" id="wfExCancelAll" ${running.length ? '' : 'disabled'} data-cb="${cb(() => cancel(running))}">Cancel All</ui5-button>${ib('refresh', 'Refresh', () => render())}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th><th>Execution ID</th><th>Status</th><th>Scheduled On</th><th>Started On</th><th>Ended On</th><th>Duration</th><th>File</th><th>Started By</th><th></th></tr></thead><tbody>
      ${rows.map(e => `<tr class="daw-row wfx-row" data-id="${e.id}"><td class="ck">${['Scheduled', 'Running'].includes(e.status) ? `<ui5-checkbox data-exchk="${e.id}" ${sel[e.id] ? 'checked' : ''}></ui5-checkbox>` : ''}</td><td class="mono">${esc(e.id.slice(0, 8))}</td><td>${exSt(e.status)}</td><td>${esc(fmtD(e.scheduled))}</td><td>${esc(fmtD(e.started))}</td><td>${esc(fmtD(e.ended))}</td><td>${dur(e)}</td><td>${esc(e.fileName || (e.docId ? (DAW.doc(e.docId) || {}).name || '' : ''))}</td><td>${esc(e.channel ? ((DAW.ws().channels.find(c => c.id === e.channel) || {}).name || 'channel') : e.by)}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="10" class="daw-nodata">${wf.type === 'Basic' ? 'No executions yet. Choose Execute, or send an email to an inbound channel with this workflow as target.' : 'No executions yet. The workflow runs when a document of an assigned schema version reaches the extension point.'}</td></tr>`}</tbody></table></div></section>`;
  }
  function cancel(list) { if (!list.length) return; confirmDlg('Cancel Executions', `Cancel ${list.length === 1 ? 'the execution' : `${list.length} executions`}? Nodes that have already run are not undone.`, () => { list.forEach(e => { e.cancel = true; e.canceledBy = DAW.me(); if (e.status === 'Scheduled' && !X.live[e.id]) { e.status = 'Canceled'; e.ended = now(); } }); U.sel.ex = {}; commit('Cancellation requested'); }, 'Cancel Executions'); }
  function wireExecList(wf) {
    $$('.wfx-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('workflows', wf.id, 'executions', r.dataset.id)); }));
    $$('ui5-checkbox[data-exchk]').forEach(c => c.addEventListener('change', () => { U.sel.ex[c.dataset.exchk] = c.checked; render(); }));
    const q = document.getElementById('wfExQ'); if (q) q.addEventListener('change', () => { U.exQ = q.value; render(); });
  }
  const kvs = o => Object.entries(o || {}).map(([k, v]) => `<div><span>${esc(k)}:</span> <b>${esc(String(v))}</b></div>`).join('');
  function stepHtml(s, depth = 0) {
    const k = KINDS[s.kind] || ['Node', 'question-mark', 's'];
    const docs = (s.docs || []).map(id => { const d = DAW.doc(id); return d ? `<a href="${H('documents', d.id)}">${esc(d.name)}</a> ${DAW.stHtml(d.status)}` : '<span class="muted">(document deleted)</span>'; }).join('<br>');
    return `<li class="wft-i ${s.status.toLowerCase()}"><span class="wft-dot k-${k[2]}">${I(k[1])}</span><div class="wft-c"><div class="wft-h"><b>${esc(s.label || k[0])}</b> <span class="muted mono">${esc(s.ident)}</span> ${exSt(s.status)} <span class="muted small">${esc(fmtD(s.at))}</span></div>
      <div class="wft-kv">${kvs(s.in)}${kvs(s.out)}${docs ? `<div><span>Document:</span> ${docs}</div>` : ''}</div>${s.error ? `<ui5-message-strip design="Negative" hide-close-button>${esc(s.error)}</ui5-message-strip>` : ''}
      ${s.sub && s.sub.length ? `<ul class="wft">${s.sub.map(x => stepHtml(x, depth + 1)).join('')}</ul>` : ''}
      ${s.iters ? s.iters.map((it, i) => `<details class="wft-it" ${s.iters.length <= 3 ? 'open' : ''}><summary>Iteration ${i + 1}: ${esc(it.name)}</summary><ul class="wft">${it.steps.map(x => stepHtml(x, depth + 1)).join('') || '<li class="muted small">No nodes ran</li>'}</ul></details>`).join('') : ''}</div></li>`;
  }
  function execDetails(wf, ex) {
    const running = ['Scheduled', 'Running'].includes(ex.status);
    const params = Object.entries(ex.params || {}); const ch = ex.channel && DAW.ws().channels.find(c => c.id === ex.channel);
    return { title: 'Execution ' + ex.id.slice(0, 8), html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('workflows')}">Workflows</a> / <a href="${H('workflows', wf.id)}" id="wfBackExecs">${esc(wf.name)}</a> /</div><h1>Execution ${esc(ex.id.slice(0, 8))}</h1></div><div class="daw-oha">${running ? `<ui5-button id="wfExCancel1" data-cb="${cb(() => cancel([ex]))}">Cancel</ui5-button>` : ''}${ib('refresh', 'Refresh', () => render())}</div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Execution ID:</span> <b class="mono">${esc(ex.id)}</b></div><div><span>Workflow:</span> <b>${esc(wf.name)}</b> (${wf.type}${ex.phase ? ', ' + ex.phase : ''})</div><div><span>File:</span> <b>${esc(ex.fileName || '–')}</b></div></div>
      <div class="daw-ohk"><div><span>Scheduled On:</span> <b>${esc(fmtD(ex.scheduled))}</b></div><div><span>Started On:</span> <b>${esc(fmtD(ex.started))}</b></div><div><span>Ended On:</span> <b>${esc(fmtD(ex.ended))}</b></div></div>
      <div class="daw-ohk"><div><span>Started By:</span> <b>${esc(ch ? 'Inbound channel ' + ch.name : ex.by)}</b></div><div><span>Duration:</span> <b>${dur(ex)}</b></div>${ex.docId ? `<div><span>Document:</span> <a href="${H('documents', ex.docId)}">${esc((DAW.doc(ex.docId) || {}).name || ex.docId)}</a></div>` : ''}</div>
      <div class="daw-ohs"><div class="lbl">Status</div><div class="big">${exSt(ex.status)}</div></div></div></div>
      ${ex.error ? `<ui5-message-strip design="${ex.status === 'Canceled' ? 'Critical' : 'Negative'}" hide-close-button class="wfc-msg">${esc(ex.error)}</ui5-message-strip>` : ''}
      <section class="daw-card" style="margin-top:1rem"><div class="daw-ctb"><h3>Timeline</h3></div><ul class="wft top">
        <li class="wft-i completed"><span class="wft-dot k-s">${I('home')}</span><div class="wft-c"><div class="wft-h"><b>Start</b> <span class="muted small">${esc(fmtD(ex.started || ex.scheduled))}</span></div><div class="wft-kv">${params.map(([k, v]) => `<div><span>${esc(k)}:</span> <b>${esc(String(v))}</b></div>`).join('')}${ex.file ? `<div><span>File ID:</span> <b class="mono">${esc(ex.file)}</b></div>` : ''}</div></div></li>
        ${ex.steps.map(s => stepHtml(s)).join('')}
        ${!running ? `<li class="wft-i ${ex.status.toLowerCase()}"><span class="wft-dot k-s">${I('flag')}</span><div class="wft-c"><div class="wft-h"><b>End</b> ${exSt(ex.status)} <span class="muted small">${esc(fmtD(ex.ended))}</span></div></div></li>` : `<li class="wft-i running"><ui5-busy-indicator active size="S"></ui5-busy-indicator> <span class="muted">Running…</span></li>`}
      </ul></section></div>`,
      after: () => { const b = document.getElementById('wfBackExecs'); if (b) b.addEventListener('click', () => { U.wfTab = 'executions'; }); } };
  }

  /* ---------- extension points ---------- */
  const extRun = (d, ver, type, phase, done) => {
    const exts = (ver.out.exts || []).filter(x => x.type === type && x.target === 'Workflow'); let n = 0;
    exts.forEach(x => { const wf = wfById(x.ref); if (!wf) return; if (wf.status !== 'Active') { d.msgs.unshift({ at: now(), type: 'Warning', msg: `The extension workflow ${wf.name} is inactive and was skipped.`, code: 'EXTENSION_SKIPPED', by: 'SAP Document AI' }); return; } n++; X.run(wf, { docId: d.id, phase, by: 'SAP Document AI', done: ex => done(ex, wf) }); });
    return n;
  };
  const prevAfter = DAW.afterExtraction;
  DAW.afterExtraction = (d, v) => {
    if (prevAfter) prevAfter(d, v);
    const before = d.status; d.status = 'inProgress';
    let left = extRun(d, v, 'After Prediction', 'afterPrediction', (ex, wf) => {
      const x = DAW.doc(d.id); if (!x) return; left--; x.extWait = Math.max(0, (x.extWait || 1) - 1); if (!x.extWait) { delete x.extWait; delete x.flowAt; delete x.flowVal; }
      if (ex.status !== 'Completed') { x.status = 'failed'; x.msgs.unshift({ at: now(), type: 'Error', msg: `The extension workflow ${wf.name} failed: ${ex.error}`, code: 'EXTENSION_FAILED', by: 'SAP Document AI' }); }
      else if (left <= 0 && x.status === 'inProgress') x.status = before;
      x.changed = now(); if (DAW.notify) DAW.notify(x); save(); DAW.ui.wfDirty = true;
    });
    if (!left) d.status = before; else d.extWait = left;
  };
  const prevNotify = DAW.notify;
  DAW.notify = d => {
    if (prevNotify) prevNotify(d);
    if (d.status !== 'readyForPosting') { d.valRun = false; return; }
    if (d.valRun) return; d.valRun = true;
    const s = DAW.schema(d.schema); const v = s && DAW.ver(s, d.ver); if (!v) return;
    let left = extRun(d, v, 'Validation', 'validation', (ex, wf) => {
      const x = DAW.doc(d.id); if (!x) return; left--;
      if (ex.status !== 'Completed') { x.status = 'failed'; x.msgs.unshift({ at: now(), type: 'Error', msg: `The validation workflow ${wf.name} failed: ${ex.error}`, code: 'EXTENSION_FAILED', by: 'SAP Document AI' }); }
      else if (left <= 0 && x.status === 'readyForPosting') x.status = 'confirmed';
      x.changed = now(); if (DAW.notify) DAW.notify(x); save(); DAW.ui.wfDirty = true;
    });
    (v.out.exts || []).filter(x => x.type === 'Validation' && x.target === 'Channel').forEach(x => { const c = DAW.channelSend && DAW.channelSend(x.ref, 'Extension: Validation', d, 'reviewNeeded', (r, c2) => { const x2 = DAW.doc(d.id); if (!x2 || !x2.valAt) return; const to = DAW.targetStatus(c2, r); if (to) { delete x2.valAt; x2.status = to; x2.changed = now(); if (DAW.notify) DAW.notify(x2); } else if (!(r.code >= 200 && r.code < 300)) delete x2.valAt; }); if (c && c.status === 'Active') { left++; d.valAt = Date.now() + (c.mode === 'Synchronous' ? 1500 : 4000); } });
  };
  const prevTick = DAW.tickMore;
  DAW.tickMore = () => {
    let ch = prevTick ? prevTick() : false;
    DAW.ws().docs.forEach(d => { if (d.valAt && Date.now() > d.valAt) { delete d.valAt; if (d.status === 'readyForPosting') { d.status = 'confirmed'; d.changed = now(); d.msgs.unshift({ at: now(), type: 'Information', msg: 'The target system validated the document and set the status to Confirmed.', code: 'VALIDATION_DONE', by: 'target system' }); if (DAW.notify) DAW.notify(d); } ch = true; } });
    if (DAW.ui.wfDirty) { DAW.ui.wfDirty = false; const p = CTX && CTX.parts || []; if (!(p[1] === 'workflows' && (U.wfPanel || U.wfParams))) ch = true; }
    if (!DAW._recovered) { DAW._recovered = true; if (X.recover()) ch = true; }
    return ch;
  };

  DAW.pages.workflows = ctx => {
    const id = ctx.parts[2]; if (!id) return list();
    const wf = wfById(id); if (!wf) return `<div class="daw-pad">${illus('NoEntries', 'Workflow not found', 'It may have been deleted.')}</div>`;
    if (ctx.parts[3] === 'executions' && ctx.parts[4]) { const ex = DAW.ws().execs.find(e => e.id === ctx.parts[4]); if (!ex || wf.status !== 'Active') return `<div class="daw-pad">${illus('NoEntries', 'Execution not available', wf.status !== 'Active' ? 'The workflow is inactive. Executions can be shown for active workflows only.' : 'It may have been deleted.')}</div>`; return execDetails(wf, ex); }
    if (U.wfFor !== wf.id) { U.wfFor = wf.id; U.wfSel = null; U.wfPanel = null; U.wfParams = null; U.wfErr = []; if (!ctx.parts[3]) U.wfTab = U.wfTab === 'executions' && U.wfKeepTab ? 'executions' : 'definition'; }
    return details(wf, ctx);
  };
})();
