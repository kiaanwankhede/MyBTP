/* SAP Build Process Automation: Document Template artifacts and the Document Information Extraction SDK.
   From SAP's tutorial "Create an Automation to Extract Data from Invoices" (spa-dox-create-automation): Create › Document Template
   opens "Add a Document Template" (Start, Enter Details, Document Type, Choose Schema, Create New Schema, Define Information,
   Summary); the schema and the template are created in Document Information Extraction (SAP Document AI) and annotated in its
   template editor. Activity names and parameters of the SDK follow SAP's module reference "Document Information Extraction
   Activities" (extractData = Extract Data (Template), with templateArtifact and documentPath, output extractedData).
   MyBTP keeps the schema, template and sample document in the SAP Document AI data of subaccount AI-Dev (instance doc-ai,
   client default), so "Open Template Editor" opens the real MyBTP Document AI screens. */
'use strict';
(function () {
  if (!window.SB || !SB.pa) return;
  const PA = SB.pa; const B = () => S.build;
  const KIND = 'Document Template';
  const TECH = 'document-information-extraction';
  const SDK = { name: 'Document Information Extraction SDK', version: '1.19.2', alias: 'irpa_dox' };
  const ACTS = {
    'Extract Data (Template)': { p: ['template', 'documentPath'], req: ['template', 'documentPath'], out: 'extractedData' },
    'Extract Data (Template Detection)': { p: ['schemaUid', 'isDetectMode', 'template', 'documentPath'], req: ['schemaUid', 'documentPath'], out: 'extractedData' },
    'Extract Data (Without Template)': { p: ['documentType', 'documentPath'], req: ['documentType', 'documentPath'], out: 'extractedData' },
    'Extract Data (Generative AI)': { p: ['documentType', 'schemaUid', 'documentPath'], req: ['documentType', 'schemaUid', 'documentPath'], out: 'extractedData' },
    'Open Document (Online OCR)': { p: ['documentPath'], req: ['documentPath'], out: '' },
    'Get Enrichment Data': { p: ['entityType', 'id'], req: ['entityType'], out: 'enrichmentData' },
  };
  Object.entries(ACTS).forEach(([n, x]) => { PA.AU_PARAMS[n] = x.p; PA.AU_REQ[n] = x.req; PA.AU_OUT[n] = x.out; PA.AU_SDK_OF[n] = SDK.name; });
  PA.KIND[KIND] = { i: 'document-text', c: 'yellow', copy: false, deact: true, ph: 'e.g. Invoice template', id: 'e.g. invoiceTemplate', d: 'e.g. Extracts number, amount and sender' };
  PA.CREATE_EXTRA = (PA.CREATE_EXTRA || []).concat([KIND]);

  /* ---------- the SAP Document AI side: AI-Dev, instance doc-ai, client default ---------- */
  const home = () => { const sa = S.subaccounts.find(x => x.id === 'sa-ai'); const inst = sa && (sa.insts || []).find(i => i.svc === TECH); return sa && inst ? { sa: sa.id, inst: inst.id, client: 'default' } : null; };
  const withDai = (dx, fn) => { DAI.ensure(); const D = S.dai; const old = { sa: D.sa, inst: D.inst, client: D.client }; Object.assign(D, { sa: dx.sa, inst: dx.inst, client: dx.client }); try { return fn(DAI.store()); } finally { Object.assign(D, old); } };
  const parts = a => { const dx = a.dox; if (!dx) return {}; return withDai(dx, st => ({ tp: st.templates.find(t => t.id === dx.tpl), sch: DAI.schema(dx.schema), doc: st.docs.find(d => d.id === dx.doc) })); };
  const fieldsOf = sch => (sch ? DAI.latest(sch).header : []);
  // where each field sits on the annotated document (the layout slot of the text under its box)
  const anchorsOf = doc => { const an = {}; ((doc && doc.res && doc.res.header) || []).forEach(x => { if (!x.box || x.value === '') return; const idx = DAI.blocksIn(doc, x.box); const k = idx.length && doc.blocks[idx[0]].k; if (k) an[x.name] = k; }); return an; };
  PA.doxState = a => { const { tp, sch, doc } = parts(a); const f = fieldsOf(sch); const an = anchorsOf(doc); return { tp, sch, doc, fields: f, done: f.filter(x => an[x.name]).length, anchors: an }; };
  const ensureSdk = p => {
    p.deps = p.deps || { sdk: [], other: [] }; if (!p.deps.sdk.some(d => d.name === SDK.name)) p.deps.sdk.push({ name: SDK.name, version: SDK.version, alias: SDK.alias, desc: 'Activities for SAP Document AI (Document Information Extraction)' });
    const l = B().sdks = B().sdks || []; if (!l.some(s => s.name === SDK.name)) l.push({ storeId: 'sdk-dox', name: SDK.name, version: SDK.version, at: Date.now(), activities: Object.keys(ACTS) });
  };

  /* ---------- Add a Document Template (from Create on the overview, or from an Extract Data step) ---------- */
  const DTYPES = [['invoice', 'Invoice'], ['purchaseOrder', 'Purchase Order'], ['paymentAdvice', 'Payment Advice'], ['custom', 'Custom']];
  const FTYPES = ['string', 'number', 'date', 'currency', 'discount'];
  PA.doxWizard = (p, step, done) => {
    const mine = p.artifacts.filter(x => x.kind === KIND);
    const v0 = { mode: 'new', hf: [], doc: 'invoice', sch: 'new' };
    const hfHtml = v => `<p class="muted small" style="margin-top:0">Add the header fields to extract. Names start with a letter and use letters, digits and underscores.</p>
      <table class="dx-hf"><thead><tr><th>Name</th><th>Type</th><th></th></tr></thead><tbody>${v.hf.map((f, i) => `<tr><td><ui5-input class="dxN" data-i="${i}" value="${esc(f.name)}" placeholder="e.g. documentNumber"></ui5-input></td><td><ui5-select class="dxT" data-i="${i}">${FTYPES.map(t => `<ui5-option value="${t}" ${f.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></td><td><ui5-button design="Transparent" icon="delete" class="dxDel" data-i="${i}" tooltip="Delete"></ui5-button></td></tr>`).join('') || '<tr><td colspan="3" class="muted small">No fields yet. Choose Add.</td></tr>'}</tbody></table>
      <ui5-button icon="add" id="dxAdd">Add</ui5-button><div class="errmsg" id="dxErr"></div>`;
    const readHf = (d, v) => { $$('.dxN', d).forEach(el => { v.hf[+el.dataset.i].name = el.value.trim(); }); $$('.dxT', d).forEach(el => { v.hf[+el.dataset.i].type = el.selectedOption ? el.selectedOption.value : 'string'; }); };
    const dx = home();
    const schemas = v => dx ? withDai(dx, () => DAI.allSchemas().filter(s => s.doc === v.doc && s.versions.some(x => x.status === 'ACTIVE'))) : [];
    form({ title: 'Add a Document Template', size: 'wide', submit: 'Add', values: v0,
      steps: [
        { title: 'Start', fields: [{ name: 'mode', label: 'How do you want to add the template?', type: 'radio', options: [{ v: 'new', l: 'Create a New Template', d: 'Upload a sample document, choose the document type and the schema, then annotate it in the template editor.' }, ...(step ? [{ v: 'project', l: 'Choose a template from the current project', d: mine.length ? `${mine.length} document template(s) in ${p.name}` : 'This project has no document templates yet.' }] : [])] }] },
        { title: 'Enter Details', skip: v => v.mode !== 'new', fields: [{ name: 'name', label: 'Name', req: true, placeholder: 'e.g. ABCSchema', validate: x => p.artifacts.some(a => a.kind === KIND && a.name.toLowerCase() === x.trim().toLowerCase()) ? 'A document template with this name already exists' : '' },
          { name: 'file', label: 'Document', type: 'file', req: true, accept: '.pdf,.png,.jpg,.jpeg,.tiff', hint: 'A sample of the documents the automation will read (PDF or image, up to 50 pages). Use the invoice you downloaded, for example sample-invoice-abc.pdf.' }] },
        { title: 'Document Type', skip: v => v.mode !== 'new', fields: [{ name: 'doc', label: 'Document Type', type: 'radio', req: true, options: DTYPES.map(([x, l]) => ({ v: x, l })) }] },
        { title: 'Choose Schema', skip: v => v.mode !== 'new', fields: [{ name: 'sch', label: 'Schema', type: 'radio', req: true, options: v => [{ v: 'new', l: 'New', d: 'Create a schema with the fields you need' }, ...schemas(v).map(s => ({ v: s.id, l: s.name, d: `${DAI.latest(s).header.length} header fields${s.sap ? ' · SAP schema' : ''}` }))] }] },
        { title: 'Create New Schema', skip: v => v.mode !== 'new' || v.sch !== 'new', fields: [{ name: 'schName', label: 'Schema Name', req: true, placeholder: 'e.g. ABCSchema', validate: x => !/^[A-Za-z][A-Za-z0-9_]*$/.test(x.trim()) ? 'Start with a letter; use only letters, digits and underscores' : dx && withDai(dx, () => DAI.allSchemas().some(s => s.name === x.trim())) ? 'A schema with this name already exists' : '' }] },
        { title: 'Define Information', skip: v => v.mode !== 'new' || v.sch !== 'new', noFocus: true, html: hfHtml, read: readHf,
          after: (d, v, redraw) => {
            const add = $('#dxAdd', d); if (add) add.addEventListener('click', () => { readHf(d, v); v.hf.push({ name: '', type: 'string' }); redraw(); });
            $$('.dxDel', d).forEach(b => b.addEventListener('click', () => { readHf(d, v); v.hf.splice(+b.dataset.i, 1); redraw(); }));
            // Next Step checks the field list
            const nx = $$('ui5-button', d).find(b => /Next Step/.test(b.textContent)); if (nx) nx.addEventListener('click', e => { readHf(d, v); const bad = !v.hf.length ? 'Add at least one header field' : v.hf.find(f => !/^[A-Za-z][A-Za-z0-9_]*$/.test(f.name)) ? 'Every field needs a valid name' : new Set(v.hf.map(f => f.name)).size !== v.hf.length ? 'Field names must be unique' : ''; if (bad) { e.stopImmediatePropagation(); const er = $('#dxErr', d); if (er) er.textContent = bad; } }, true);
          } },
        { title: 'Select Template', skip: v => v.mode !== 'project', fields: [{ name: 'pick', label: 'Document Template', type: 'radio', req: true, options: mine.map(x => ({ v: x.id, l: x.name, d: x.desc || '' })) }] },
        { title: 'Summary', noFocus: true, html: v => { const sc = v.sch === 'new' ? null : schemas(v).find(s => s.id === v.sch); const kv = (k, x) => `<div><span>${esc(k)}:</span> <b>${x}</b></div>`;
          return v.mode === 'project' ? `<div class="kvgrid" style="grid-template-columns:1fr">${kv('Template', esc((mine.find(x => x.id === v.pick) || {}).name || '-'))}</div>`
            : `<p class="muted small" style="margin-top:0">SAP Build creates the schema and the template in Document Information Extraction and uploads the document. Check the details, then choose Add.</p><div class="kvgrid" style="grid-template-columns:1fr">${kv('Template Name', esc(v.name))}${kv('Document', esc(v.file__name || '-'))}${kv('Document Type', esc((DTYPES.find(x => x[0] === v.doc) || [0, v.doc])[1]))}${kv('Schema', esc(sc ? sc.name : v.schName + ' (new)'))}${v.sch === 'new' ? kv('Header Fields', v.hf.map(f => `${esc(f.name)} (${esc(f.type)})`).join(', ')) : ''}</div>`; } }],
      onSubmit: v => {
        if (v.mode === 'project') { const t = mine.find(x => x.id === v.pick); if (!t) return 'Choose a template'; if (step) step.params.template = t.name; save(); if (done) done(t); render(); toast(`Document template ${t.name} added to the step`); return; }
        if (!dx) return 'SAP Document AI is not available in this tenant.';
        const fname = v.file__name || 'document.pdf';
        const made = withDai(dx, st => {
          let sch = v.sch === 'new' ? null : DAI.schema(v.sch);
          if (!sch) { sch = { id: guid(), name: v.schName.trim(), desc: `Created in SAP Build Process Automation for ${v.name.trim()}`, doc: v.doc, ocr: 'Document', created: now(), versions: [{ v: 1, status: 'ACTIVE', header: v.hf.map(f => ({ id: uid('f'), name: f.name, label: '', desc: '', type: f.type, setup: 'manual', ext: '', lov: [] })), line: [], cats: [], created: now() }] }; st.schemas.push(sch); }
          const ver = DAI.latest(sch).v;
          const tp = { id: guid(), name: v.name.trim(), desc: 'Document template of SAP Build Process Automation', doc: v.doc, schema: sch.id, ver, status: 'DRAFT', created: now(), docs: [], fields: {}, anchors: {}, senders: [] };
          st.templates.unshift(tp);
          const d = DAI.newDoc({ name: fname, type: v.doc, schema: sch.id, ver, tpl: tp.id, size: String(v.file || '').length });
          tp.docs.push({ id: d.id, name: d.name, at: Date.now() });
          return { sch, tp, d };
        });
        ensureSdk(p);
        const a = PA.newArt(p, KIND, v.name.trim(), PA.identOf(v.name), `Template for ${DTYPES.find(x => x[0] === v.doc)[1]} documents`, { dox: Object.assign({ tpl: made.tp.id, schema: made.sch.id, doc: made.d.id, type: v.doc, file: fname }, dx) });
        p.artifacts.push(a); PA.touch(p); if (step) step.params.template = a.name;
        if (window.PR) PR.emit('dox-tpl', { project: p.name, name: a.name, schema: made.sch.name, fields: fieldsOf(made.sch).map(f => f.name), file: fname });
        save(); if (done) done(a); else PA.openArt(p, a);
        toast(`${SDK.name} added as a dependency. Schema ${made.sch.name} and template ${a.name} created; the document is uploading.`);
      } });
  };

  /* ---------- the Document Template editor in the project ---------- */
  PA.editors[KIND] = (p, a, ro) => {
    const st = PA.doxState(a); const { tp, sch, doc } = st;
    const status = !doc ? 'Document missing' : doc.status === 'PENDING' ? 'Uploading' : st.done === st.fields.length && st.fields.length ? 'Annotated' : 'Not annotated';
    const open = () => { Object.assign(S.dai, { sa: a.dox.sa, inst: a.dox.inst, client: a.dox.client }); save(); go(DAI.H('documents', doc.id)); };
    const rows = st.fields.map(f => { const x = ((doc && doc.res && doc.res.header) || []).find(y => y.name === f.name) || {}; return `<tr><td class="mono">${esc(f.name)}</td><td>${esc(f.type)}</td><td>${esc(x.value ?? '')}</td><td>${st.anchors[f.name] ? '<ui5-icon name="sys-enter-2" class="ok"></ui5-icon> Annotated' : '<span class="muted">Not annotated</span>'}</td></tr>`; }).join('');
    const body = `<div class="pa-card pa-pad fi-card dx-card">${PA.kicon(KIND, 'xl')}<div style="flex:1"><h3>${esc(a.name)}</h3>
      <div class="pa-form2"><ui5-label show-colon>Document Type</ui5-label><span>${esc((DTYPES.find(x => x[0] === (a.dox || {}).type) || [0, '-'])[1])}</span><ui5-label show-colon>Schema</ui5-label><span class="mono">${esc(sch ? sch.name : '-')}</span>
        <ui5-label show-colon>Document</ui5-label><span>${esc((a.dox || {}).file || '-')}</span><ui5-label show-colon>Status</ui5-label><span id="dxStatus">${esc(status)}${tp ? ` · template ${esc(tp.status)}` : ''}</span><ui5-label show-colon>Identifier</ui5-label><span class="mono">${esc(a.ident)}</span></div>
      <table class="dx-hf"><thead><tr><th>Field</th><th>Type</th><th>Value on the sample</th><th>Template</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="muted">No fields</td></tr>'}</tbody></table>
      <div class="pe-row"><ui5-button id="dxOpen" design="Emphasized" icon="edit" ${doc && doc.status !== 'PENDING' ? '' : 'disabled'} data-cb="${cb(open)}">Open Template Editor</ui5-button><ui5-button id="dxRefresh" icon="refresh" data-cb="${cb(() => { DAI.tick(); save(); render(); toast(status === 'Annotated' ? 'The template is annotated and ready' : 'Refreshed'); })}">Refresh</ui5-button></div>
      <div class="pe-hint">The template editor is SAP Document AI. There choose <b>Edit</b>, select each value in the document (for example 174221), assign it to its field and <b>Apply</b>, then <b>Save</b>. Come back and choose <b>Refresh</b>: every field should show <b>Annotated</b>. The activity <b>Extract Data (Template)</b> then reads the same places from any document with this layout.</div></div></div>`;
    return PA.frame(p, a.id, `<div class="pe-tool"><span class="grow"></span></div><div class="fi-main">${body}</div>`, { cls: 'fi' });
  };
  PA.check[KIND] = (p, a) => { const s = PA.doxState(a); return s.fields.length && s.done < s.fields.length ? [{ where: a.name, msg: `${s.fields.length - s.done} field(s) not annotated in the template editor` }] : []; };

  /* ---------- the Extract Data (Template) step: side panel and what a run does ---------- */
  PA.auSide = PA.auSide || {};
  PA.auSide['Extract Data (Template)'] = (p, a, cur, ro) => {
    const t = p.artifacts.find(x => x.kind === KIND && (x.name === cur.params.template || x.id === cur.params.template));
    return `<div class="pe-ref">${PA.kicon(KIND, 'md')}<div><b>${esc(t ? t.name : 'No document template')}</b><div class="small muted">${t ? 'Document Template' : 'Add the template the step reads with'}</div></div><span class="grow"></span>${ro ? '' : `<ui5-button id="dxAddTpl" data-cb="${cb(() => { cur._a = a; PA.doxWizard(p, cur, () => { delete cur._a; PA.dirty(p, a); render(); }); })}">${t ? 'Change' : 'Add Document Template'}</ui5-button>`}</div>
      <div class="pe-hint">documentPath: the full path of the PDF on the agent machine, usually an input parameter such as <span class="mono">FilePath</span>. The output <span class="mono">extractedData</span> holds one property per schema field, for example <span class="mono">extractedData.documentNumber</span>.</div>`;
  };
  const base = path => String(path || '').split(/[\\/]/).pop();
  PA.AU_RUN['Extract Data (Template)'] = (p, st, vals) => {
    const t = p.artifacts.find(x => x.kind === KIND && (x.name === vals.template || x.id === vals.template)); if (!t) return { err: `Document template "${vals.template}" not found in the project` };
    const path = String(vals.documentPath || ''); const file = base(path);
    if (!/\.(pdf|png|jpe?g|tiff?)$/i.test(file)) return { err: `File not found or not a document: ${path}` };
    const s = PA.doxState(t); if (!s.fields.length) return { err: 'The template has no schema fields' };
    if (s.done < s.fields.length) return { err: `The document template ${t.name} is not annotated. Open the template editor, annotate every field and save.` };
    // the agent uploads the file; Document AI reads the annotated places of this layout
    const g = DAI.genDoc(t.dox.type, file); const val = {}; s.fields.forEach(f => { const idx = g.blocks.map((b, i) => i).filter(i => g.blocks[i].k === s.anchors[f.name] && g.blocks[i].li == null); val[f.name] = idx.length ? DAI.norm(idx.map(i => g.blocks[i].t).join(' ').replace(/,$/, ''), f.type) : ''; if (f.type === 'number' && val[f.name] !== '' && !isNaN(+val[f.name])) val[f.name] = +val[f.name]; });
    return { value: val, log: [`Document ${file} uploaded to Document Information Extraction`, `Extraction with template ${t.name} done`] };
  };
  PA.AU_RUN['Open Document (Online OCR)'] = (p, st, vals) => /\.(pdf|png|jpe?g|tiff?)$/i.test(base(vals.documentPath)) ? { value: undefined, log: [`OCR of ${base(vals.documentPath)} done`] } : { err: `File not found: ${vals.documentPath}` };
})();
