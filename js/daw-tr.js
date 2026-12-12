/* SAP Document AI workspace: Transports (export to and import from SAP Cloud Transport Management nodes, History, Manage Import) and Reference Data
   (data entities with data attributes and data records, Create, Import from CSV).
   Sources: SAP Help pages Transports, Supported Objects, Transport Routes, Integrating SAP Document AI With SAP Cloud Transport Management, Set Up Transport
   Destinations, Set Up Transport Nodes and Transport Routes, Using Transports, Export Objects, Import Objects, Common Error and Status Messages for Transports,
   Reference Data, Create Reference Data, Import Reference Data, Manage Metadata Profiles. */
(function () {
  const H = DAW.H; const I = DAW.I; const ib = DAW.ib; const U = DAW.ui; const fmtD = iso => DAW.fmtD(iso);

  /* ---------- SAP Cloud Transport Management (shared by all instances of the subaccount) ---------- */
  function tms() {
    const c = DAI.access(); const sa = c.sa; if (!sa) return null;
    if (!S.dai.tms) {
      // a second premium instance for production, so that there is somewhere to import to
      let prod = sa.insts.find(i => i.name === 'doc-ai-prod');
      if (!prod) { const e = sa.ents.find(x => x.svc === c.inst.svc && x.plan === 'premium_edition'); if (e && (e.qty || 0) < 2) e.qty = 2; prod = { id: guid(), name: 'doc-ai-prod', svc: c.inst.svc, plan: 'premium_edition', env: 'Other', space: '', status: 'Created', created: now(), keys: [{ name: 'doc-ai-prod-key', created: now() }], bindings: [], blank: true }; sa.insts.push(prod); }
      const dev = sa.insts.find(i => i.name === 'doc-ai') || c.inst;
      S.dai.tms = { nodes: [{ name: 'doc-ai-export', desc: 'Development node for SAP Document AI', inst: dev.name, upload: true }, { name: 'doc-ai-prod-import', desc: 'Production node for SAP Document AI', inst: prod.name, upload: true }], routes: [{ name: 'doc-ai-dev-to-prod', from: 'doc-ai-export', to: 'doc-ai-prod-import' }], reqs: [], seq: 1000 };
      const L = sa.dests = sa.dests || [];
      [dev, prod].forEach(i => { if (!L.some(d => d.name === i.name)) L.push({ name: i.name, type: 'HTTP', url: `https://${i.name}.doc-ai.cfapps.eu10.hana.ondemand.com/document-ai/v1/TransportService/ctm`, proxy: 'Internet', auth: 'OAuth2ClientCredentials', f: { clientId: 'sb-' + i.name, tokenServiceURL: 'https://ai-dev.authentication.eu10.hana.ondemand.com/oauth/token', tokenServiceURLType: 'Dedicated' }, desc: 'SAP Cloud Transport Management: SAP Document AI instance ' + i.name, props: [] }); });
      save();
    }
    return S.dai.tms;
  }
  DAW.tms = tms;
  const TYPES = [['channels', 'Channels'], ['datasets', 'Datasets'], ['documents', 'Documents'], ['schemas', 'Schemas'], ['workflows', 'Workflows']];
  const datasets = () => { const m = {}; DAW.ws().docs.filter(d => d.schema && !d.ai).forEach(d => { const s = DAW.schema(d.schema); if (!s || s.content) return; const k = d.schema + '|' + d.ver; (m[k] = m[k] || { id: 'ds-' + k, name: `${s.name}_v${d.ver}_dataset`, schema: s.name, ver: d.ver, docs: [] }).docs.push(d.id); }); return Object.values(m); };
  const objects = t => { const w = DAW.ws(); return t === 'channels' ? w.channels.map(c => ({ id: c.id, name: c.name, info: `${c.dir} · ${c.type}`, changed: c.changed })) : t === 'datasets' ? datasets().map(d => ({ id: d.id, name: d.name, info: `${d.docs.length} document(s) · ${d.schema} version ${d.ver}`, changed: '' })) : t === 'documents' ? DAW.visibleDocs().map(d => ({ id: d.id, name: d.name, info: `${DAW.stText(d.status)} · ${(DAW.schema(d.schema) || {}).name || ''}`, changed: d.changed })) : t === 'schemas' ? DAW.userSchemas().map(s => ({ id: s.id, name: s.name, info: `${DAW.dtName(s.doc)} · ${s.versions.length} version(s)`, changed: s.versions[s.versions.length - 1].changed || s.created })) : w.workflows.map(x => ({ id: x.id, name: x.name, info: `${x.type} · ${x.status}`, changed: x.changed })); };

  function main() {
    const T = tms(); const view = U.trView || 'objects'; const t = U.trType || 'schemas'; const sel = U.sel.tr || (U.sel.tr = {});
    const inst = DAI.access().inst;
    if (view === 'history') return history(T);
    const q = (U.trQ || '').toLowerCase(); const rows = objects(t).filter(o => !q || (o.name + ' ' + o.info).toLowerCase().includes(q));
    const picked = Object.entries(sel).filter(([, v]) => v).map(([k]) => k);
    return { title: 'Transports', html: `<div class="daw-list">${learn(`SAP Document AI is integrated with SAP Cloud Transport Management: the instance <b>${esc(inst.name)}</b> exports to the node <b>doc-ai-export</b>, and the route <b>doc-ai-dev-to-prod</b> forwards to <b>doc-ai-prod-import</b>, which is bound to the instance <b>doc-ai-prod</b>. To import there, use Settings › Change Instance › doc-ai-prod, then Transports › Manage Import.`, 'docs')}
      <section class="daw-card"><div class="daw-ctb"><h3>Objects (${rows.length})</h3>
      <ui5-segmented-button id="trType">${TYPES.map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${t === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      <ui5-input id="trQ" placeholder="Search" value="${esc(U.trQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-button design="Emphasized" id="trExport" ${picked.length ? '' : 'disabled'} data-cb="${cb(() => exportWiz(picked))}">Export${picked.length ? ` (${picked.length})` : ''}</ui5-button>
      <ui5-button design="Transparent" id="trHistory" data-cb="${cb(() => { U.trView = 'history'; render(); })}">History</ui5-button><ui5-button design="Transparent" id="trImport" data-cb="${cb(manageImport)}">Manage Import</ui5-button></div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"><ui5-checkbox id="trAll" ${rows.length && rows.every(o => sel[t + ':' + o.id]) ? 'checked' : ''}></ui5-checkbox></th><th>Name</th><th>Details</th><th>Changed On</th></tr></thead><tbody>
      ${rows.map(o => `<tr><td class="ck"><ui5-checkbox data-trk="${t}:${o.id}" ${sel[t + ':' + o.id] ? 'checked' : ''}></ui5-checkbox></td><td><b>${esc(o.name)}</b></td><td>${esc(o.info)}</td><td>${esc(fmtD(o.changed))}</td></tr>`).join('') || `<tr><td colspan="4" class="daw-nodata">${t === 'schemas' ? 'No user schemas. Content schemas can\'t be transported.' : 'No objects'}</td></tr>`}</tbody></table></div></section></div>`,
      after: () => {
        document.getElementById('trType').addEventListener('selection-change', e => { U.trType = e.detail.selectedItems[0].dataset.k; render(); });
        $$('ui5-checkbox[data-trk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.trk] = c.checked; render(); }));
        const all = document.getElementById('trAll'); all.addEventListener('change', () => { rows.forEach(o => { sel[t + ':' + o.id] = all.checked; }); render(); });
        const qi = document.getElementById('trQ'); qi.addEventListener('change', () => { U.trQ = qi.value; render(); });
      } };
  }
  const label = k => { const [t, id] = k.split(':'); const o = objects(t).find(x => x.id === id); return { t, id, name: o ? o.name : id, type: TYPES.find(x => x[0] === t)[1].replace(/s$/, '') }; };
  function exportWiz(keys) {
    const T = tms(); const inst = DAI.access().inst; const items = keys.map(label);
    const hasDocs = items.some(i => i.t === 'documents'); const hasSch = items.some(i => i.t === 'schemas');
    form({ title: 'Export', size: 'wide', steps: [
      { title: 'Selected Objects', html: `<table class="daw-tbl small"><thead><tr><th>Object</th><th>Type</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.type}</td></tr>`).join('')}</tbody></table>${items.some(i => i.t === 'workflows') ? '<div class="hint" style="margin-top:.5rem">Workflows are exported with their dependencies (schemas and channels).</div>' : ''}${items.some(i => i.t === 'channels') ? '<div class="hint">Channels are exported with their SAP BTP destinations, including credentials. Client certificates are not transported.</div>' : ''}` },
      { title: 'Other Details', fields: [{ name: 'desc', label: 'Description', placeholder: 'Transport request description' }, { name: 'node', label: 'Source Node', type: 'select', req: true, value: T.nodes.find(n => n.inst === inst.name) ? T.nodes.find(n => n.inst === inst.name).name : '', options: T.nodes.map(n => ({ v: n.name, l: `${n.name} (bound instance: ${n.inst})` })) },
        { name: 'chk', type: 'html', html: v => { const n = T.nodes.find(x => x.name === v.node); const r = T.routes.find(x => x.from === v.node); return n ? `<div class="daw-kvg"><div><span>Current Instance:</span> <b>${esc(inst.name)}</b></div><div><span>Bound Instance of Source Node:</span> <b>${esc(n.inst)}</b> ${n.inst === inst.name ? I('accept', 'daw-ok') : `<span class="daw-err">does not match</span>`}</div><div><span>Target Node:</span> <b>${esc(r ? r.to : '–')}</b></div></div>` : ''; } }] },
      { title: 'Object Options', fields: [{ name: 'il', label: 'Export instant learning data with the documents', type: 'radio', value: 'No', options: ['Yes', 'No'], show: () => hasDocs }, { name: 'oc', label: 'Export outbound channel configurations with the schemas', type: 'radio', value: 'No', options: ['Yes', 'No'], show: () => hasSch }, { name: 'none', type: 'html', html: () => hasDocs || hasSch ? '' : '<div class="muted">No options for the selected objects.</div>' }] },
      { title: 'Review', review: true }], submit: 'Export',
      onSubmit: v => {
        const n = T.nodes.find(x => x.name === v.node); if (n.inst !== inst.name) return `The bound instance of the node ${n.name} is ${n.inst}, not ${inst.name}. Select the node of the current instance.`;
        const r = T.routes.find(x => x.from === v.node);
        const pack = { channels: [], schemas: [], workflows: [], docs: [], datasets: [], learn: v.il === 'Yes', outCh: v.oc === 'Yes' }; const w = DAW.ws(); const sa = DAI.access().sa;
        const addSchema = id => { const s = w.schemas.find(x => x.id === id); if (s && !pack.schemas.some(x => x.id === id)) pack.schemas.push(JSON.parse(JSON.stringify(s))); };
        const addCh = id => { const c = w.channels.find(x => x.id === id); if (c && !pack.channels.some(x => x.id === id)) { const cc = JSON.parse(JSON.stringify(c)); cc.hist = []; cc.destObj = JSON.parse(JSON.stringify((sa.dests || []).find(d => d.name === c.dest) || null)); pack.channels.push(cc); if (c.dir === 'Inbound' && c.target === 'Schema Version') c.targets.forEach(k => addSchema(k.split('|')[0])); } };
        items.forEach(i => {
          if (i.t === 'schemas') addSchema(i.id);
          if (i.t === 'channels') addCh(i.id);
          if (i.t === 'workflows') { const wf = w.workflows.find(x => x.id === i.id); if (wf) { pack.workflows.push(JSON.parse(JSON.stringify(wf))); const walk = l => l.forEach(nd => { if (nd.cfg && nd.cfg.sv) addSchema(nd.cfg.sv.split('|')[0]); if (nd.cfg && nd.cfg.ch) addCh(nd.cfg.ch); (nd.body || []).length && walk(nd.body); (nd.branches || []).forEach(b => walk(b.nodes)); walk(nd.dflt || []); }); walk(wf.nodes); } }
          if (i.t === 'documents') { const d = DAW.doc(i.id); if (d) { pack.docs.push(JSON.parse(JSON.stringify(d))); addSchema(d.schema); } }
          if (i.t === 'datasets') { const ds = datasets().find(x => x.id === i.id); if (ds) { pack.datasets.push({ name: ds.name, docs: ds.docs.map(id => JSON.parse(JSON.stringify(DAW.doc(id)))) }); addSchema(ds.docs.length ? DAW.doc(ds.docs[0]).schema : ''); } }
        });
        if (pack.learn) pack.learnData = JSON.parse(JSON.stringify(w.learn || {}));
        const req = { id: String(++T.seq), kind: 'Export', desc: v.desc || '', node: v.node, target: r ? r.to : '', from: inst.name, status: 'In Progress', by: DAW.me(), at: now(), objs: items.map(i => ({ name: i.name, type: i.type })), pack, comments: [], t0: Date.now() };
        T.reqs.unshift(req); U.sel.tr = {}; U.trView = 'history'; commit('Transport request submitted');
      } });
  }
  function manageImport() {
    const T = tms(); const inst = DAI.access().inst;
    const nodeFor = T.nodes.find(n => n.inst === inst.name && T.routes.some(r => r.to === n.name)) || T.nodes.find(n => T.routes.some(r => r.to === n.name));
    let node = nodeFor ? nodeFor.name : ''; let pick = '';
    const queue = () => T.reqs.filter(r => r.kind === 'Export' && r.target === node && r.status === 'Completed' && !r.imported);
    const { d, close } = dialogShell('Manage Import', 'wide');
    const draw = () => {
      const n = T.nodes.find(x => x.name === node); const q = queue();
      d.innerHTML = `<div class="dlg-content"><div class="daw-pf"><ui5-label show-colon required>Target Node</ui5-label><ui5-select id="trNode">${T.nodes.filter(x => T.routes.some(r => r.to === x.name)).map(x => `<ui5-option value="${x.name}" ${x.name === node ? 'selected' : ''}>${esc(x.name)} (bound instance: ${esc(x.inst)})</ui5-option>`).join('')}</ui5-select></div>
        ${n && n.inst !== inst.name ? `<ui5-message-strip design="Critical" hide-close-button>You can only import transport requests from nodes bound to the current instance. The node ${esc(n.name)} is bound to ${esc(n.inst)}; the current instance is ${esc(inst.name)}. Change the instance under Settings › Change Instance.</ui5-message-strip>` : ''}
        <h4 class="daw-h4">Transport Requests (${q.length})</h4><table class="daw-tbl small"><thead><tr><th></th><th>ID</th><th>Description</th><th>Objects</th><th>Exported By</th><th>Exported On</th></tr></thead><tbody>
        ${q.map(r => `<tr><td><ui5-radio-button name="trq" data-cb="${cb(() => { pick = r.id; draw(); })}" ${pick === r.id ? 'checked' : ''}></ui5-radio-button></td><td>${r.id}</td><td>${esc(r.desc || '–')}</td><td>${r.objs.map(o => esc(o.name)).join(', ')}</td><td>${esc(r.by)}</td><td>${esc(fmtD(r.at))}</td></tr>`).join('') || '<tr><td colspan="6" class="daw-nodata">No transport requests to import</td></tr>'}</tbody></table>
        <div class="hint">You can import one transport request at a time.</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="trImportGo" ${pick && n && n.inst === inst.name ? '' : 'disabled'} data-cb="${cb(() => { const r = T.reqs.find(x => x.id === pick); close(); confirmImport(r, n); })}">Import</ui5-button><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
      const s = $('#trNode', d); if (s) s.addEventListener('change', () => { node = s.selectedOption.getAttribute('value'); pick = ''; draw(); });
    };
    draw();
  }
  function confirmImport(r, n) {
    form({ title: 'Import', size: 'sm', html: `<p style="margin-top:0">Import the transport request <b>${r.id}</b>${r.desc ? ` (${esc(r.desc)})` : ''} into the instance <b>${esc(DAI.access().inst.name)}</b>?</p><ul>${r.objs.map(o => `<li>${esc(o.type)}: ${esc(o.name)}</li>`).join('')}</ul>`, fields: [], submit: 'Import',
      onSubmit: () => { const T = tms(); const req = { id: String(++T.seq), kind: 'Import', desc: r.desc, node: n.name, target: '', from: r.from, into: DAI.access().inst.name, src: r.id, status: 'In Progress', by: DAW.me(), at: now(), objs: r.objs, comments: [], t0: Date.now() }; T.reqs.unshift(req); r.imported = req.id; U.trView = 'history'; commit('Transport request submitted'); } });
  }
  function doImport(req) {
    const T = tms(); const src = T.reqs.find(x => x.id === req.src); const p = src && src.pack; if (!p) { req.status = 'Failed'; req.comments.push('Error importing the transport request. Please try again later.'); return; }
    const c = DAI.access(); if (c.inst.name !== req.into) { req.status = 'Failed'; req.comments.push('Import job is triggered from the wrong SAP Document AI instance. Please trigger it from the instance that you are importing the objects to.'); return; }
    const w = DAW.ws(); const map = {}; const uniq = (list, name) => { if (!list.some(x => x.name === name)) return name; let i = 1; while (list.some(x => x.name === `${name}_${i}`)) i++; return `${name}_${i}`; };
    const stamp = o => { o.by = DAW.me(); o.created = o.changed = now(); };
    p.schemas.forEach(s0 => { const s = JSON.parse(JSON.stringify(s0)); map[s.id] = s.id = uid('sch'); s.name = uniq(w.schemas, s.name); stamp(s); s.versions.forEach(v => { if (!p.outCh) { v.out.notifs = []; v.out.exts = v.out.exts.filter(x => x.target === 'Workflow'); } }); w.schemas.push(s); req.comments.push(`Schema ${s0.name} imported${s.name !== s0.name ? ` as ${s.name}` : ''}.`); });
    p.channels.forEach(c0 => { const ch = JSON.parse(JSON.stringify(c0)); map[ch.id] = ch.id = uid('ch'); ch.name = uniq(w.channels, ch.name); stamp(ch); if (ch.dir === 'Inbound' && ch.tfa) ch.status = 'Inactive'; if (ch.targets) ch.targets = ch.targets.map(k => { const [a, b] = k.split('|'); return (map[a] || a) + (b ? '|' + b : ''); }); const dd = ch.destObj; delete ch.destObj; if (dd && !(c.sa.dests || []).some(d => d.name === dd.name)) (c.sa.dests = c.sa.dests || []).push(dd); w.channels.push(ch); req.comments.push(`Channel ${c0.name} imported${ch.name !== c0.name ? ` as ${ch.name}` : ''}${c0.dir === 'Inbound' && c0.tfa ? '; it uses 2FA and was deactivated: activate it manually' : ''}.`); });
    w.schemas.forEach(s => s.versions.forEach(v => { v.out.notifs.forEach(nn => { if (map[nn.ch]) nn.ch = map[nn.ch]; }); v.out.exts.forEach(x => { if (map[x.ref]) x.ref = map[x.ref]; }); }));
    p.workflows.forEach(w0 => { const wf = JSON.parse(JSON.stringify(w0)); map[wf.id] = wf.id = uid('wf'); wf.name = uniq(w.workflows, wf.name); stamp(wf); const walk = l => l.forEach(nd => { if (nd.cfg && nd.cfg.sv) { const [a, b] = nd.cfg.sv.split('|'); nd.cfg.sv = (map[a] || a) + '|' + b; } if (nd.cfg && nd.cfg.ch && map[nd.cfg.ch]) nd.cfg.ch = map[nd.cfg.ch]; walk(nd.body || []); (nd.branches || []).forEach(b => walk(b.nodes)); walk(nd.dflt || []); }); walk(wf.nodes); w.workflows.push(wf); req.comments.push(`Workflow ${w0.name} imported.`); });
    const addDoc = d0 => { const d = JSON.parse(JSON.stringify(d0)); d.id = guid(); d.schema = map[d.schema] || d.schema; d.created = d.changed = now(); w.docs.unshift(d); };
    p.docs.forEach(addDoc); p.datasets.forEach(ds => ds.docs.forEach(addDoc));
    if (p.learnData) Object.entries(p.learnData).forEach(([k, v]) => { w.learn[map[k] || k] = Object.assign(w.learn[map[k] || k] || {}, v); });
    if (p.docs.length || p.datasets.length) req.comments.push(`${p.docs.length + p.datasets.reduce((a, b) => a + b.docs.length, 0)} document(s) imported.`);
    req.status = 'Completed';
  }
  // transport jobs finish after a few seconds
  const prevTick = DAW.tickMore;
  DAW.tickMore = () => {
    let ch = prevTick ? prevTick() : false; const T = S.dai && S.dai.tms; if (!T) return ch;
    T.reqs.forEach(r => { if (r.status === 'In Progress' && Date.now() - r.t0 > 3500) { if (r.kind === 'Export') { r.status = 'Completed'; r.comments.push(`Transport request uploaded to the node ${r.node}${r.target ? ` and added to the import queue of ${r.target}` : ''}.`); } else if (DAI.access().inst.name === r.into) doImport(r); else return; ch = true; } });
    return ch;
  };
  function history(T) {
    const inst = DAI.access().inst; const id = U.trReq; const r = id && T.reqs.find(x => x.id === id);
    const rows = T.reqs.filter(x => x.kind === 'Export' ? x.from === inst.name : x.into === inst.name);
    const st = s => s === 'Completed' ? '<span class="daw-st ok">Completed</span>' : s === 'Failed' ? '<span class="daw-st err">Failed</span>' : '<span class="daw-st info">In Progress</span>';
    return { title: 'Transports – History', html: `<div class="daw-list"><div class="daw-svh"><a id="trBack" data-cb="${cb(() => { U.trView = 'objects'; U.trReq = null; render(); })}">${I('navigation-left-arrow')} Transports</a><h1>History</h1></div>
      <section class="daw-card"><div class="daw-ctb"><h3>Transport Requests (${rows.length})</h3><span class="grow"></span>${ib('refresh', 'Refresh', () => render())}</div><div class="daw-tw"><table class="daw-tbl"><thead><tr><th>ID</th><th>Type</th><th>Description</th><th>Node</th><th>Objects</th><th>Status</th><th>Created By</th><th>Created On</th></tr></thead><tbody>
      ${rows.map(x => `<tr class="daw-row ${x.id === id ? 'sel' : ''}" data-id="${x.id}"><td>${x.id}</td><td>${x.kind}</td><td>${esc(x.desc || '–')}</td><td>${esc(x.node)}</td><td>${x.objs.length}</td><td>${st(x.status)}</td><td>${esc(x.by)}</td><td>${esc(fmtD(x.at))}</td></tr>`).join('') || '<tr><td colspan="8" class="daw-nodata">No transport requests</td></tr>'}</tbody></table></div></section>
      ${r ? `<section class="daw-card" id="trDet"><div class="daw-ctb"><h3>Transport Request ${r.id}</h3></div><div class="daw-form"><div class="daw-kvg"><div><span>Type:</span> <b>${r.kind}</b></div><div><span>Status:</span> ${st(r.status)}</div><div><span>Node:</span> <b>${esc(r.node)}</b></div>${r.target ? `<div><span>Target Node:</span> <b>${esc(r.target)}</b></div>` : ''}<div><span>Instance:</span> <b>${esc(r.kind === 'Export' ? r.from : r.into)}</b></div></div>
        <h4>Objects</h4><table class="daw-tbl small"><thead><tr><th>Name</th><th>Type</th></tr></thead><tbody>${r.objs.map(o => `<tr><td>${esc(o.name)}</td><td>${esc(o.type)}</td></tr>`).join('')}</tbody></table>
        <h4>Comments</h4>${r.comments.length ? `<ul>${r.comments.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '<div class="muted">No comments yet</div>'}</div></section>` : ''}</div>`,
      after: () => $$('.daw-row').forEach(tr => tr.addEventListener('click', () => { U.trReq = tr.dataset.id; render(); })) };
  }
  DAW.pages.transports = () => main();

  /* ---------- Reference Data ---------- */
  const ENT_NAME = x => !x ? 'Enter a name' : !/^[A-Za-z0-9]/.test(x) ? 'Names must start with a letter or number' : /^sap_/i.test(x) ? 'Names can\'t start with sap_' : DAW.ws().refdata.some(e => e.name === x) ? 'A data entity with this name already exists' : '';
  const ATTR_RE = /^[A-Za-z0-9_]+$/;
  const DTYPES = ['String', 'Number', 'Date', 'Boolean'];
  DAW.seed2(w => {
    w.refdata.push({ id: uid('rd'), name: 'Suppliers', desc: 'Supplier master data from the ERP system', by: DAW.me(), created: now(), changed: now(),
      attrs: [{ name: 'supplier_id', type: 'String', desc: 'Supplier number in the ERP system', primary: true, auth: false }, { name: 'supplier_name', type: 'String', desc: '', primary: false, auth: false }, { name: 'company_code', type: 'String', desc: 'Company code that buys from the supplier', primary: false, auth: true }, { name: 'country', type: 'String', desc: '', primary: false, auth: false }],
      recs: [['100012', 'Bluefin Design Co.', '1010', 'US'], ['100047', 'Northwind Traders', '1010', 'US'], ['200311', 'Contoso Supplies', '1710', 'DE'], ['200455', 'Fabrikam Ltd.', '1710', 'GB']].map(r => ({ id: uid('r'), v: { supplier_id: r[0], supplier_name: r[1], company_code: r[2], country: r[3] } })) });
  });
  function rdList() {
    const q = (U.rdQ || '').toLowerCase(); const sel = U.sel.rd || (U.sel.rd = {}); const rows = DAW.ws().refdata.filter(e => !q || (e.name + ' ' + (e.desc || '')).toLowerCase().includes(q)); const picked = rows.filter(e => sel[e.id]);
    return { title: 'Reference Data', html: `<div class="daw-list">${learn('Data entities define master data sources whose data attributes become metadata keys in metadata profiles. For now, reference data is used only in metadata profiles.', 'docs')}<section class="daw-card"><div class="daw-ctb"><h3>Data Entities (${rows.length})</h3><span class="grow"></span>
      <ui5-input id="rdQ" placeholder="Search" value="${esc(U.rdQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-button design="Transparent" id="rdCreate" data-cb="${cb(createEnt)}">Create</ui5-button><ui5-button design="Transparent" id="rdImport" data-cb="${cb(importCsv)}">Import</ui5-button>
      <ui5-button design="Transparent" id="rdDel" ${picked.length ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Delete', `Delete ${picked.length === 1 ? `the data entity <b>${esc(picked[0].name)}</b>` : `${picked.length} data entities`} with all data attributes and data records?`, () => { const ids = picked.map(e => e.id); DAW.ws().refdata = DAW.ws().refdata.filter(e => !ids.includes(e.id)); U.sel.rd = {}; commit('Deleted'); }, 'Delete', true))}">Delete</ui5-button></div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th><th>Name</th><th>Description</th><th>Data Attributes</th><th>Data Records</th><th>Changed On</th><th>Created By</th><th></th></tr></thead><tbody>
      ${rows.map(e => `<tr class="daw-row" data-id="${e.id}"><td class="ck"><ui5-checkbox data-chk="${e.id}" ${sel[e.id] ? 'checked' : ''}></ui5-checkbox></td><td><b class="daw-dn">${esc(e.name)}</b></td><td>${esc(e.desc || '')}</td><td>${e.attrs.length}</td><td>${e.recs.length}</td><td>${esc(fmtD(e.changed))}</td><td>${esc(e.by)}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="8" class="daw-nodata">${illus('NoEntries', 'No data entities', 'Create one, or import a CSV file.')}</td></tr>`}</tbody></table></div></section></div>`,
      after: () => {
        $$('.daw-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('refdata', r.dataset.id)); }));
        $$('ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.chk] = c.checked; render(); }));
        const qi = document.getElementById('rdQ'); qi.addEventListener('change', () => { U.rdQ = qi.value; render(); });
      } };
  }
  function createEnt() {
    form({ title: 'Create Data Entity', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: ENT_NAME, hint: 'Can include spaces; must start with a letter or number; can\'t start with sap_.' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 }], submit: 'Create',
      onSubmit: v => { const e = { id: uid('rd'), name: v.name.trim(), desc: v.desc, by: DAW.me(), created: now(), changed: now(), attrs: [], recs: [] }; DAW.ws().refdata.unshift(e); commit('Data entity created'); go(H('refdata', e.id)); } });
  }
  const parseCsv = txt => { const rows = []; let row = []; let cur = ''; let q = false; for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',' || c === ';') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x !== '')) rows.push(row); row = []; } else cur += c; } row.push(cur); if (row.some(x => x !== '')) rows.push(row); return rows; };
  function importCsv() {
    let parsed = null;
    form({ title: 'Import Data Entity', size: 'wide', steps: [
      { title: 'General', fields: [{ name: 'name', label: 'Name', req: true, validate: ENT_NAME }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, hint: 'Explains the nature and purpose of the data entity. It plays no part in the enrichment process.' },
        { name: 'tpl', type: 'html', html: () => `<ui5-button design="Transparent" icon="download" id="rdTpl" data-cb="${cb(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['supplier_id,supplier_name,country\n100012,Bluefin Design Co.,US\n'], { type: 'text/csv' })); a.download = 'reference_data_template.csv'; a.click(); })}">Download Template</ui5-button>` },
        { name: 'csv', label: 'CSV File', type: 'file', accept: '.csv,text/csv', req: true, validate: x => { const r = parseCsv(String(x || '')); if (r.length < 1) return 'The file is empty'; const bad = r[0].find(h => !ATTR_RE.test(h.trim())); if (bad !== undefined) return `The column header "${bad}" is not a valid attribute name (letters, numbers and underscores; no spaces)`; parsed = r; return ''; } }] },
      { title: 'Data Attributes', html: () => parsed ? `<table class="daw-tbl small"><thead><tr><th>Name</th><th>Data Type</th><th>Primary Key</th></tr></thead><tbody>${parsed[0].map((h, i) => `<tr><td>${esc(h.trim())}</td><td><ui5-select data-at="${i}">${DTYPES.map(t => `<ui5-option value="${t}" ${guessType(parsed, i) === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></td><td><ui5-checkbox data-pk="${i}" ${i === 0 ? 'checked' : ''}></ui5-checkbox></td></tr>`).join('')}</tbody></table>` : '',
        read: (d, v) => { v.types = $$('[data-at]', d).map(s => s.selectedOption.getAttribute('value')); v.pks = $$('[data-pk]', d).map(c => c.checked); } },
      { title: 'Data Records', html: () => parsed ? `<div class="muted small" style="margin-bottom:.5rem">${parsed.length - 1} data record(s)</div><div class="daw-tw" style="max-height:22rem"><table class="daw-tbl small"><thead><tr>${parsed[0].map(h => `<th>${esc(h.trim())}</th>`).join('')}</tr></thead><tbody>${parsed.slice(1, 201).map(r => `<tr>${parsed[0].map((h, i) => `<td>${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '' }],
      submit: 'Create', onSubmit: v => {
        const heads = parsed[0].map(h => h.trim());
        const e = { id: uid('rd'), name: v.name.trim(), desc: v.desc, by: DAW.me(), created: now(), changed: now(), attrs: heads.map((h, i) => ({ name: h, type: (v.types || [])[i] || 'String', desc: '', primary: !!(v.pks || [])[i], auth: false })), recs: parsed.slice(1).map(r => ({ id: uid('r'), v: Object.fromEntries(heads.map((h, i) => [h, r[i] || ''])) })) };
        DAW.ws().refdata.unshift(e); commit(`Data entity ${e.name} created with ${e.recs.length} data record(s)`); go(H('refdata', e.id));
      } });
  }
  const guessType = (rows, i) => { const vals = rows.slice(1).map(r => (r[i] || '').trim()).filter(Boolean); if (!vals.length) return 'String'; if (vals.every(x => /^-?\d+(\.\d+)?$/.test(x)) && i !== 0) return 'Number'; if (vals.every(x => /^\d{4}-\d{2}-\d{2}$/.test(x))) return 'Date'; if (vals.every(x => /^(true|false)$/i.test(x))) return 'Boolean'; return 'String'; };
  function attrPanel(e, a) {
    const isNew = !a;
    form({ title: isNew ? 'Create Data Attribute' : 'Edit Data Attribute', size: 'sm', fields: [
      { name: 'name', label: 'Name', req: true, value: a ? a.name : '', readonlyIf: () => !isNew && e.recs.length > 0, validate: x => !ATTR_RE.test(x) ? 'Use letters, numbers and underscores (no spaces or special characters), for example supplier_name' : e.attrs.some(y => y.name === x && y !== a) ? 'This data attribute already exists' : '' },
      { name: 'type', label: 'Data Type', type: 'select', req: true, placeholder: false, value: a ? a.type : 'String', options: DTYPES }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: a ? a.desc : '' },
      { name: 'primary', label: 'Primary Key', type: 'checkbox', value: a ? a.primary : !e.attrs.length }, { name: 'auth', label: 'Authorization Relevant', type: 'checkbox', value: a ? a.auth : false, hint: 'Values of this attribute can restrict which users see documents (restriction policies).' }],
      submit: 'Save', onSubmit: v => { if (isNew) e.attrs.push({ name: v.name, type: v.type, desc: v.desc, primary: v.primary, auth: v.auth }); else { if (a.name !== v.name) e.recs.forEach(r => { r.v[v.name] = r.v[a.name]; delete r.v[a.name]; }); Object.assign(a, { name: v.name, type: v.type, desc: v.desc, primary: v.primary, auth: v.auth }); } e.changed = now(); commit('Data attribute saved'); } });
  }
  const recErr = (e, x) => { for (const a of e.attrs) { const v = String(x['a_' + a.name] ?? '').trim(); if (a.primary && !v) return `Enter a value for the primary key ${a.name}`; if (v && a.type === 'Number' && isNaN(+v)) return `${a.name} must be a number`; if (v && a.type === 'Date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${a.name} must be a date (YYYY-MM-DD)`; if (v && a.type === 'Boolean' && !/^(true|false)$/i.test(v)) return `${a.name} must be true or false`; } return ''; };
  function recPanel(e, r) {
    if (!e.attrs.length) { infoDlg('Create Data Record', 'Add data attributes first (Data Attributes tab).'); return; }
    const fields = e.attrs.map(a => ({ name: 'a_' + a.name, label: a.name + (a.primary ? ' (primary key)' : ''), req: a.primary, type: a.type === 'Number' ? 'number' : a.type === 'Date' ? 'date' : 'text', value: r ? r.v[a.name] : '' }));
    let again = false;
    const f = form({ title: r ? 'Edit Data Record' : 'Create Data Record', size: 'sm', fields, submit: 'Save', onSubmit: x => {
      const m = recErr(e, x); if (m) return m;
      const pk = e.attrs.filter(a => a.primary).map(a => String(x['a_' + a.name]).trim()).join('|'); if (pk && e.recs.some(o => o !== r && e.attrs.filter(a => a.primary).map(a => String(o.v[a.name])).join('|') === pk)) return 'A data record with this primary key already exists';
      const v = Object.fromEntries(e.attrs.map(a => [a.name, String(x['a_' + a.name] ?? '').trim()])); if (r) r.v = v; else e.recs.push({ id: uid('r'), v }); e.changed = now(); commit('Data record saved');
      if (again) setTimeout(() => recPanel(e, null), 50);
    } });
    if (!r) { const foot = $('.dlg-foot', f.el); if (foot) { const b = document.createElement('ui5-button'); b.textContent = 'Save & New'; b.id = 'rdSaveNew'; b.addEventListener('click', () => { again = true; $('.dlg-foot ui5-button[design="Emphasized"]', f.el).click(); }); foot.insertBefore(b, foot.children[1]); } }
  }
  function rdDetails(e) {
    const tab = U.rdTab || 'attrs'; const sel = U.sel.rda || (U.sel.rda = {}); const q = (U.rdRq || '').toLowerCase();
    const recs = e.recs.filter(r => !q || Object.values(r.v).join(' ').toLowerCase().includes(q));
    const body = tab === 'attrs' ? `<section class="daw-card"><div class="daw-ctb"><h3>Data Attributes (${e.attrs.length})</h3><span class="grow"></span><ui5-button design="Transparent" id="rdAttrAdd" data-cb="${cb(() => attrPanel(e, null))}">Create</ui5-button><ui5-button design="Transparent" id="rdAttrDel" ${e.attrs.some(a => sel['a:' + a.name]) ? '' : 'disabled'} data-cb="${cb(() => { const n = e.attrs.filter(a => sel['a:' + a.name]); confirmDlg('Delete', `Delete ${n.length} data attribute(s)? Their values are removed from all data records.`, () => { e.attrs = e.attrs.filter(a => !n.includes(a)); e.recs.forEach(r => n.forEach(a => delete r.v[a.name])); U.sel.rda = {}; e.changed = now(); commit('Deleted'); }, 'Delete', true); })}">Delete</ui5-button></div>
      <table class="daw-tbl"><thead><tr><th class="ck"></th><th>Name</th><th>Data Type</th><th>Primary Key</th><th>Authorization Relevant</th><th>Description</th><th></th></tr></thead><tbody>${e.attrs.map(a => `<tr><td class="ck"><ui5-checkbox data-rsel="a:${esc(a.name)}" ${sel['a:' + a.name] ? 'checked' : ''}></ui5-checkbox></td><td><b>${esc(a.name)}</b></td><td>${a.type}</td><td>${a.primary ? I('accept') : ''}</td><td>${a.auth ? I('accept') : ''}</td><td>${esc(a.desc || '')}</td><td class="r">${ib('edit', 'Edit', () => attrPanel(e, a))}</td></tr>`).join('') || '<tr><td colspan="7" class="daw-nodata">No data attributes. Choose Create.</td></tr>'}</tbody></table></section>`
      : `<section class="daw-card"><div class="daw-ctb"><h3>Data Records (${recs.length})</h3><span class="grow"></span><ui5-input id="rdRq" placeholder="Search" value="${esc(U.rdRq || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Transparent" id="rdRecAdd" data-cb="${cb(() => recPanel(e, null))}">Create</ui5-button><ui5-button design="Transparent" id="rdRecDel" ${e.recs.some(r => sel['r:' + r.id]) ? '' : 'disabled'} data-cb="${cb(() => { const n = e.recs.filter(r => sel['r:' + r.id]); confirmDlg('Delete', `Delete ${n.length} data record(s)?`, () => { e.recs = e.recs.filter(r => !n.includes(r)); U.sel.rda = {}; e.changed = now(); commit('Deleted'); }, 'Delete', true); })}">Delete</ui5-button>${ib('excel-attachment', 'Export as CSV', () => { const a = document.createElement('a'); const csv = [e.attrs.map(x => x.name).join(',')].concat(e.recs.map(r => e.attrs.map(x => /[",;\n]/.test(r.v[x.name] || '') ? '"' + String(r.v[x.name]).replace(/"/g, '""') + '"' : (r.v[x.name] || '')).join(','))).join('\n'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = e.name.replace(/\s+/g, '_') + '.csv'; a.click(); })}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th>${e.attrs.map(a => `<th>${esc(a.name)}${a.primary ? ' ' + I('key', 'daw-si') : ''}</th>`).join('')}<th></th></tr></thead><tbody>${recs.map(r => `<tr><td class="ck"><ui5-checkbox data-rsel="r:${r.id}" ${sel['r:' + r.id] ? 'checked' : ''}></ui5-checkbox></td>${e.attrs.map(a => `<td>${esc(r.v[a.name] || '')}</td>`).join('')}<td class="r">${ib('edit', 'Edit', () => recPanel(e, r))}</td></tr>`).join('') || `<tr><td colspan="${e.attrs.length + 2}" class="daw-nodata">No data records</td></tr>`}</tbody></table></div></section>`;
    return { title: e.name, html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('refdata')}">Reference Data</a> /</div><h1>${esc(e.name)}</h1></div><div class="daw-oha"><ui5-button design="Transparent" id="rdEdit" data-cb="${cb(() => form({ title: 'Edit Data Entity', size: 'sm', fields: [{ name: 'desc', label: 'Description', type: 'textarea', rows: 3, value: e.desc }], submit: 'Save', onSubmit: v => { e.desc = v.desc; e.changed = now(); commit('Saved'); } }))}">Edit</ui5-button><ui5-button design="Transparent" id="rdDel1" data-cb="${cb(() => confirmDlg('Delete', `Delete the data entity <b>${esc(e.name)}</b>?`, () => { DAW.ws().refdata = DAW.ws().refdata.filter(x => x !== e); commit('Deleted'); go(H('refdata')); }, 'Delete', true))}">Delete</ui5-button></div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Description:</span> <b>${esc(e.desc || '–')}</b></div><div><span>Created By:</span> <b>${esc(e.by)}</b></div></div><div class="daw-ohk"><div><span>Created On:</span> <b>${esc(fmtD(e.created))}</b></div><div><span>Changed On:</span> <b>${esc(fmtD(e.changed))}</b></div></div></div></div>
      <ui5-tabcontainer id="rdTabs" class="daw-tabs" collapsed fixed><ui5-tab text="Data Attributes (${e.attrs.length})" data-k="attrs" ${tab === 'attrs' ? 'selected' : ''}></ui5-tab><ui5-tab text="Data Records (${e.recs.length})" data-k="recs" ${tab === 'recs' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer>${body}</div>`,
      after: () => {
        document.getElementById('rdTabs').addEventListener('tab-select', ev => { U.rdTab = ev.detail.tab.dataset.k; render(); });
        $$('ui5-checkbox[data-rsel]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.rsel] = c.checked; render(); }));
        const qi = document.getElementById('rdRq'); if (qi) qi.addEventListener('change', () => { U.rdRq = qi.value; render(); });
      } };
  }
  DAW.pages.refdata = ctx => { const id = ctx.parts[2]; if (!id) return rdList(); const e = DAW.ws().refdata.find(x => x.id === id); return e ? rdDetails(e) : `<div class="daw-pad">${illus('NoEntries', 'Data entity not found', '')}</div>`; };
})();
