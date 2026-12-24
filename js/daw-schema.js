/* SAP Document AI workspace: Schemas (content, user and AI-generated schemas), Enable Content Schema, Create Schema, versions, Entities (groups, tables, fields,
   Entity Details), Display Entities, Processing Settings, Configuration, Automation, Outbound Channels (notifications and extensions), protection, export/import;
   and the Schema Studio on the document details screen.
   Sources: SAP Help pages Schemas, Enable Content Schema, Create Schema, Configure Schema, Configuration Settings, Entities…, Add Groups/Tables/Fields, Edit Settings for
   Entities, Settings for Fields, Display Entities, Processing Settings, Configuration, Automation, Notifications and Extensions, Deactivating and Changing Schemas,
   Add or Remove Protection, Export and Import Schema Versions, Entities by Content Schema, Schema Studio, View and Edit a Schema, Select an Alternative Schema,
   Schema Versioning in Schema Studio, Save an AI-Generated Schema, Technical Constraints. */
(function () {
  const H = DAW.H; const I = DAW.I; const ib = DAW.ib; const U = DAW.ui; const fmtD = iso => DAW.fmtD(iso);
  const NAME_RE = /^[A-Za-z0-9_\-.,&$#~]{3,128}$/;
  const nameErr = (x, own) => !x ? 'Enter a name' : /\s/.test(x) ? 'Schema names must not include whitespaces' : !NAME_RE.test(x) ? 'Use 3 to 128 characters: letters, numbers and _ - . , & $ # ~' : DAW.ws().schemas.some(s => s.name === x && s !== own) ? 'A schema with this name already exists' : '';
  const ENT_RE = /^[A-Za-z][A-Za-z0-9_]*$/;
  const ENT_TYPE = { group: 'Group', table: 'Table', field: 'Field' };
  const verDocs = (s, v) => DAW.ws().docs.filter(d => d.schema === s.id && (v == null || d.ver === v));

  /* ---------- list ---------- */
  function list() {
    const flt = U.schF || 'all'; const q = (U.schQ || '').toLowerCase(); const sel = U.sel.sch || (U.sel.sch = {});
    const rows = (flt === 'content' ? [] : DAW.userSchemas()).concat(flt === 'user' ? [] : DAW.content())
      .filter(s => !q || s.name.toLowerCase().includes(q) || DAW.dtName(s.doc).toLowerCase().includes(q) || (s.desc || '').toLowerCase().includes(q))
      .sort((a, b) => { const so = U.schSort || { by: 'name', desc: false }; if (!U.schSort && !!a.content !== !!b.content) return a.content ? 1 : -1; const va = so.by === 'type' ? (a.content ? 'Content' : 'User') : String(a[so.by] || ''); const vb = so.by === 'type' ? (b.content ? 'Content' : 'User') : String(b[so.by] || ''); return va.localeCompare(vb) * (so.desc ? -1 : 1); });
    const n = rows.filter(s => sel[s.id] && !s.content).length;
    const grp = U.schGroup;
    const rowHtml = s => { const act = s.content ? null : DAW.activeVers(s).map(v => v.v); return `<tr class="daw-row" data-id="${s.id}"><td class="ck">${s.content ? '' : `<ui5-checkbox data-chk="${s.id}" ${sel[s.id] ? 'checked' : ''}></ui5-checkbox>`}</td><td><b class="daw-dn">${esc(s.name)}</b></td><td>${esc(DAW.dtName(s.doc))}</td><td>${s.content ? 'Content' : 'User'}</td><td>${esc(s.desc || '')}</td><td>${s.content ? '' : esc(String(s.versions.length))}</td><td>${s.content ? `<span class="daw-st">Not Enabled</span>` : act.length ? `<span class="daw-st ok">Active (${act.join(', ')})</span>` : '<span class="daw-st">Inactive</span>'}</td><td>${s.content ? 'SAP' : esc(s.by)}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`; };
    let body;
    if (grp) { const groups = {}; rows.forEach(s => { const k = grp === 'doc' ? DAW.dtName(s.doc) : s.content ? 'Content' : 'User'; (groups[k] = groups[k] || []).push(s); }); body = Object.keys(groups).sort().map(k => `<tr class="daw-grow"><td colspan="9">${esc(k)} (${groups[k].length})</td></tr>${groups[k].map(rowHtml).join('')}`).join(''); }
    else body = rows.map(rowHtml).join('');
    return { title: 'Schemas', html: `<div class="daw-list"><section class="daw-card"><div class="daw-ctb"><h3>Schemas (${rows.length})</h3>
      <ui5-segmented-button id="dawSchF">${[['all', 'All'], ['content', 'Content'], ['user', 'User']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${flt === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      <ui5-input id="dawSchQ" placeholder="Search" value="${esc(U.schQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-button design="Transparent" id="dawSchCreate" data-cb="${cb(createSchema)}">Create Schema</ui5-button><ui5-button design="Transparent" id="dawSchImport" data-cb="${cb(importSchema)}">Import</ui5-button>
      <ui5-button design="Transparent" id="dawSchDel" ${n ? '' : 'disabled'} data-cb="${cb(() => delSchemas(rows.filter(s => sel[s.id] && !s.content)))}">Delete</ui5-button><span class="daw-sep"></span>
      ${ib('sort', 'Sort', () => form({ title: 'Sort', size: 'sm', fields: [{ name: 'by', label: 'Sort By', type: 'radio', value: (U.schSort || {}).by || 'name', options: [{ v: 'name', l: 'Schema Name' }, { v: 'doc', l: 'Document Type' }, { v: 'type', l: 'Schema Type' }, { v: 'by', l: 'Created By' }] }, { name: 'd', label: 'Descending', type: 'switch', value: !!(U.schSort || {}).desc }], submit: 'OK', onSubmit: v => { U.schSort = { by: v.by, desc: v.d }; render(); } }))}
      ${ib('group-2', 'Group', () => form({ title: 'Group', size: 'sm', fields: [{ name: 'g', label: 'Group By', type: 'radio', value: U.schGroup || '', options: [{ v: '', l: '(None)' }, { v: 'doc', l: 'Document Type' }, { v: 'type', l: 'Schema Type' }] }], submit: 'OK', onSubmit: v => { U.schGroup = v.g; render(); } }))}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th><th>Schema Name</th><th>Document Type</th><th>Schema Type</th><th>Description</th><th>Versions</th><th>Status</th><th>Created By</th><th></th></tr></thead><tbody>${body || '<tr><td colspan="9" class="daw-nodata">No data</td></tr>'}</tbody></table></div></section></div>`,
      after: () => {
        $$('.daw-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('schemas', r.dataset.id)); }));
        $$('ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.chk] = c.checked; render(); }));
        document.getElementById('dawSchF').addEventListener('selection-change', e => { U.schF = e.detail.selectedItems[0].dataset.k; render(); });
        const qi = document.getElementById('dawSchQ'); qi.addEventListener('change', () => { U.schQ = qi.value; render(); });
      } };
  }
  function createSchema() {
    form({ title: 'Create Schema', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: x => nameErr(x) }, { name: 'doc', label: 'Document Type', type: 'select', req: true, options: DAW.DOCTYPES().map(t => ({ v: t, l: DAW.dtName(t) })) }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, hint: 'Explains the purpose of the schema. It plays no part in processing documents.' }],
      submit: 'Save', onSubmit: v => { const s = { id: uid('sch'), name: v.name, doc: v.doc, desc: v.desc, created: now(), by: DAW.me(), versions: [DAW.newVersion([])] }; DAW.ws().schemas.unshift(s); commit('Schema created'); go(H('schemas', s.id, 'v', 1)); } });
  }
  function delSchemas(list) {
    const used = list.filter(s => verDocs(s).length || s.versions.some(v => v.protected));
    confirmDlg('Delete', `Delete ${list.length === 1 ? `the schema <b>${esc(list[0].name)}</b>` : `${list.length} schemas`} with all versions?${used.length ? ` Documents uploaded with ${used.map(s => esc(s.name)).join(', ')} are deleted too.` : ''}`, () => {
      if (list.some(s => s.versions.some(v => v.protected))) { toast('Protected schema versions cannot be deleted. Remove the protection first.'); return; }
      const w = DAW.ws(); w.schemas = w.schemas.filter(s => !list.includes(s)); w.docs = w.docs.filter(d => !list.some(s => s.id === d.schema)); U.sel.sch = {}; commit(`${list.length} schema(s) deleted`); go(H('schemas'));
    }, 'Delete', true);
  }
  DAW.schemaJson = (s, v) => ({ name: s.name, documentType: s.doc, description: s.desc || '', version: v.v, entities: v.entities, displayEntities: v.display, processingSettings: v.proc, configuration: v.conf, automation: v.auto, exportedAt: now() });
  function importSchema() {
    form({ title: 'Import Schema Version', size: 'sm', fields: [{ name: 'file', label: 'File (.json)', type: 'file', accept: '.json,.JSON', req: true }, { name: 'name', label: 'Schema Name', req: true, hint: 'If a schema with this name exists, the file is added to it as a new version.' }, { name: 'label', label: 'Label' }],
      onChange: (v, n) => { if (n === 'file' && !v.name) { try { v.name = JSON.parse(v.file).name || ''; } catch (e) { /* not JSON */ } } },
      submit: 'Import', onSubmit: v => {
        let j; try { j = JSON.parse(v.file); } catch (e) { return 'The file is not valid JSON.'; }
        // like the real import, the file content isn't validated further
        let s = DAW.ws().schemas.find(x => x.name === v.name);
        const ents = Array.isArray(j.entities) ? j.entities : []; DAW.reId(ents);
        if (!s) { if (nameErr(v.name)) return nameErr(v.name); s = { id: uid('sch'), name: v.name, doc: j.documentType || 'custom', desc: v.label || j.description || '', created: now(), by: DAW.me(), versions: [] }; DAW.ws().schemas.unshift(s); }
        if (s.versions.length >= 20) return 'A schema can have no more than 20 versions.';
        const nv = Object.assign(DAW.newVersion(ents, s.versions.length ? Math.max(...s.versions.map(x => x.v)) + 1 : 1), { proc: Object.assign(DAW.newVersion().proc, j.processingSettings || {}, { finstr: {} }), conf: Object.assign(DAW.newVersion().conf, j.configuration || {}), auto: Object.assign(DAW.newVersion().auto, j.automation || {}, { per: {} }) });
        s.versions.push(nv); commit('Schema version imported'); go(H('schemas', s.id, 'v', nv.v));
      } });
  }

  /* ---------- content schema ---------- */
  function entTable(ents, opt = {}) {
    const rows = []; DAW.walk(ents, (e, p, depth) => rows.push({ e, p, depth }));
    const coll = opt.coll || {}; const hidden = new Set(); rows.forEach(r => { if (r.p && (coll[r.p.id] || hidden.has(r.p.id))) hidden.add(r.e.id); });
    return `<div class="daw-tw"><table class="daw-tbl daw-ent"><thead><tr><th>Name</th><th>Label</th><th>Entity Type</th><th>Data Type</th>${opt.full ? '<th>Processor Type</th>' : ''}<th>Reference Entity</th>${opt.actions ? '<th></th>' : ''}</tr></thead><tbody>
      ${rows.filter(r => !hidden.has(r.e.id)).map(r => `<tr class="daw-er ${opt.sel === r.e.id ? 'on' : ''}" data-e="${r.e.id}" ${opt.drag ? 'draggable="true"' : ''}><td style="padding-left:${0.75 + r.depth * 1.25}rem">${r.e.kind !== 'field' ? `<a class="daw-tg" data-tg="${r.e.id}">${I(coll[r.e.id] ? 'slim-arrow-right' : 'slim-arrow-down')}</a>` : '<span class="daw-tgs"></span>'}${I(r.e.kind === 'group' ? 'folder-blank' : r.e.kind === 'table' ? 'table-view' : 'text', 'daw-eic')}<b>${esc(r.e.name)}</b>${r.e.fallback ? ` ${I('message-warning', 'daw-warn')}` : ''}</td><td>${esc(r.e.label || '')}</td><td>${ENT_TYPE[r.e.kind]}</td><td>${r.e.kind === 'field' ? esc((DAW.DTYPES.find(x => x[0] === r.e.type) || [0, r.e.type])[1]) : 'Not applicable'}</td>${opt.full ? `<td>${r.e.kind === 'group' ? '' : esc(r.e.proc || 'Auto')}</td>` : ''}<td>${esc(r.e.ref || '')}</td>${opt.actions ? `<td class="r">${opt.actions(r.e)}</td>` : ''}</tr>`).join('') || `<tr><td colspan="7" class="daw-nodata">No entities. ${opt.empty || ''}</td></tr>`}</tbody></table></div>`;
  }
  function wireTree(st) { $$('[data-tg]').forEach(a => a.addEventListener('click', e => { e.stopPropagation(); st[a.dataset.tg] = !st[a.dataset.tg]; render(); })); }
  function contentView(cs) {
    U.ccoll = U.ccoll || {};
    return { title: cs.name, html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('schemas')}">Schemas</a> /</div><h1>${esc(cs.name)}</h1></div><div class="daw-oha"><ui5-button design="Emphasized" id="dawEnable" ${DAW.can('schemas') ? '' : 'disabled'} data-cb="${cb(() => enableDlg(cs))}">Enable</ui5-button></div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Document Type:</span> <b>${esc(DAW.dtName(cs.doc))}</b></div><div><span>Schema Type:</span> <b>Content</b></div></div><div class="daw-ohk"><div><span>Description:</span> <b>${esc(cs.desc)}</b></div></div></div></div>
      ${learn('Content schemas are delivered by SAP and end with <b>_STANDARD</b>. You can\'t use or edit them directly: choose <b>Enable</b> to copy one into a new, editable <b>user schema</b>. Each field uses a <b>reference entity</b>, so the pretrained machine learning models extract it.', 'docs')}
      <section class="daw-card"><div class="daw-ctb"><h3>Entities</h3></div>${entTable(cs.entities, { coll: U.ccoll, empty: 'OCR_STANDARD only reads the text of documents.' })}</section></div>`, after: () => wireTree(U.ccoll) };
  }
  function enableDlg(cs) {
    const sug = cs.name.replace(/_STANDARD$/, '').toLowerCase() + '_schema';
    form({ title: 'Enable Content Schema', size: 'sm', intro: `A copy of <b>${esc(cs.name)}</b> becomes a new user schema that you can use and edit. It's best to give it a new name.`, fields: [{ name: 'name', label: 'Schema Name', req: true, value: DAW.ws().schemas.some(s => s.name === sug) ? sug + '_2' : sug, validate: x => nameErr(x) }, { name: 'ver', label: 'Version', type: 'readonly', value: '1' }, { name: 'act', label: 'Activate', type: 'checkbox', hint: 'Use the schema immediately without changing the standard configuration.' }],
      submit: 'Create', onSubmit: v => { const s = DAW.enable(cs, v.name, v.act); commit(`Schema ${s.name} created`); go(H('schemas', s.id)); } });
  }

  /* ---------- user schema: versions ---------- */
  function schemaView(s) {
    return { title: s.name, html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('schemas')}">Schemas</a> /</div><h1>${esc(s.name)}</h1></div><div class="daw-oha">
      <ui5-button design="Emphasized" id="dawNewVer" data-cb="${cb(() => newVersion(s))}">Create Version</ui5-button><ui5-button id="dawSchEditD" data-cb="${cb(() => form({ title: 'Edit Schema', size: 'sm', fields: [{ name: 'desc', label: 'Description', type: 'textarea', rows: 3, value: s.desc }], submit: 'Save', onSubmit: v => { s.desc = v.desc; commit('Schema saved'); } }))}">Edit</ui5-button><ui5-button design="Transparent" id="dawSchDel1" data-cb="${cb(() => delSchemas([s]))}">Delete</ui5-button></div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Document Type:</span> <b>${esc(DAW.dtName(s.doc))}</b></div><div><span>Schema Type:</span> <b>User</b></div>${s.from ? `<div><span>Enabled From:</span> <b>${esc(s.from)}</b></div>` : ''}</div><div class="daw-ohk"><div><span>Created By:</span> <b>${esc(s.by)}</b></div><div><span>Created On:</span> <b>${esc(fmtD(s.created))}</b></div><div><span>Description:</span> <b>${esc(s.desc || '–')}</b></div></div></div></div>
      <section class="daw-card"><div class="daw-ctb"><h3>Versions (${s.versions.length})</h3></div><div class="daw-tw"><table class="daw-tbl"><thead><tr><th>Version</th><th>Status</th><th>Entities</th><th>Documents</th><th>Protected</th><th>Changed</th><th>Changed By</th><th></th></tr></thead><tbody>
      ${s.versions.slice().reverse().map(v => `<tr class="daw-row" data-v="${v.v}"><td><b>${v.v}</b></td><td>${v.status === 'ACTIVE' ? '<span class="daw-st ok">Active</span>' : '<span class="daw-st">Inactive</span>'}</td><td>${DAW.fields(v.entities).length} fields</td><td>${verDocs(s, v.v).length}</td><td>${v.protected ? I('locked') : ''}</td><td>${esc(fmtD(v.changed))}</td><td>${esc(v.by)}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`).join('')}</tbody></table></div></section></div>`,
      after: () => $$('.daw-row').forEach(r => r.addEventListener('click', () => go(H('schemas', s.id, 'v', r.dataset.v)))) };
  }
  function newVersion(s, from) {
    if (s.versions.length >= 20) { toast('A schema can have no more than 20 versions'); return; }
    const src = from || s.versions[s.versions.length - 1]; const nv = DAW.clone(src); const m = DAW.reId(nv.entities);
    const remap = o => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [m[k] || k, x]));
    nv.v = Math.max(...s.versions.map(x => x.v)) + 1; nv.status = 'INACTIVE'; nv.protected = false; nv.created = nv.changed = now(); nv.by = DAW.me(); nv.proc.finstr = remap(nv.proc.finstr); nv.auto.per = remap(nv.auto.per); nv.display = { header: nv.display.header.map(x => m[x] || x), list: nv.display.list.map(x => m[x] || x) };
    s.versions.push(nv); commit(`Version ${nv.v} created`); go(H('schemas', s.id, 'v', nv.v)); return nv;
  }

  /* ---------- version details ---------- */
  const TABS = [['entities', 'Entities'], ['display', 'Display Entities'], ['processing', 'Processing Settings'], ['configuration', 'Configuration'], ['automation', 'Automation'], ['outbound', 'Outbound Channels']];
  function versionView(s, v, tab, ctx) {
    const st = U.vst && U.vst.key === s.id + v.v ? U.vst : (U.vst = { key: s.id + v.v, coll: {}, edit: null, draft: null });
    const lock = v.protected; const active = v.status === 'ACTIVE'; const canProt = DAW.can('protect');
    const acts = [];
    if (st.edit) acts.push(`<ui5-button design="Emphasized" id="dawVSave" data-cb="${cb(() => saveTab(s, v, st))}">Save</ui5-button><ui5-button design="Transparent" id="dawVCancel" data-cb="${cb(() => { st.edit = null; st.draft = null; render(); })}">Cancel</ui5-button>`);
    else {
      if (tab !== 'entities') acts.push(`<ui5-button design="Emphasized" id="dawVEdit" ${lock || (tab === 'processing' && active) ? `disabled tooltip="${lock ? 'The version is protected' : 'Deactivate the version first'}"` : ''} data-cb="${cb(() => { st.edit = tab; st.draft = DAW.clone(v); render(); })}">Edit</ui5-button>`);
      acts.push(active ? `<ui5-button id="dawVDeact" ${lock ? 'disabled' : ''} data-cb="${cb(() => guard(s, v, st, () => { v.status = 'INACTIVE'; v.changed = now(); commit('Version deactivated'); }))}">Deactivate</ui5-button>` : `<ui5-button id="dawVAct" ${lock || !DAW.fields(v.entities).length && s.doc !== 'custom' ? 'disabled' : ''} data-cb="${cb(() => guard(s, v, st, () => activate(s, v)))}">Activate</ui5-button>`);
      acts.push(`<ui5-button design="Transparent" id="dawVExport" data-cb="${cb(() => guard(s, v, st, () => { DAI.download(`${s.name}_v${v.v}.json`, JSON.stringify(DAW.schemaJson(s, v), null, 2), 'application/json'); toast('Schema version exported'); }))}">Export</ui5-button>`);
      acts.push(`<ui5-button design="Transparent" id="dawVCopy" data-cb="${cb(() => guard(s, v, st, () => newVersion(s, v)))}">Create Version</ui5-button>`);
      acts.push(`<ui5-button design="Transparent" id="dawVDel" ${lock || s.versions.length < 2 ? 'disabled' : ''} data-cb="${cb(() => confirmDlg('Delete Version', `Delete version ${v.v}?${verDocs(s, v.v).length ? ` ${verDocs(s, v.v).length} document(s) uploaded with it are deleted too.` : ''}`, () => { s.versions = s.versions.filter(x => x !== v); DAW.ws().docs = DAW.ws().docs.filter(d => !(d.schema === s.id && d.ver === v.v)); commit('Version deleted'); go(H('schemas', s.id)); }, 'Delete', true))}">Delete</ui5-button>`);
    }
    const prot = `<ui5-button design="Transparent" icon="${lock ? 'locked' : 'unlocked'}" id="dawVLock" tooltip="${lock ? 'Remove protection' : 'Add protection'}${canProt ? '' : ' (needs the Admin policy)'}" ${canProt ? '' : 'disabled'} data-cb="${cb(() => { v.protected = !v.protected; commit(v.protected ? 'Protection added' : 'Protection removed'); })}"></ui5-button>`;
    const tabs = `<ui5-tabcontainer id="dawVTabs" class="daw-tabs" collapsed fixed>${TABS.map(([k, l]) => `<ui5-tab text="${l}" data-k="${k}" ${tab === k ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>`;
    const V = st.edit === tab ? st.draft : v; const ed = st.edit === tab;
    let body = '';
    try { body = ({ entities: () => entitiesTab(s, v, st, ctx), display: () => displayTab(s, V, ed), processing: () => processingTab(s, V, ed), configuration: () => configTab(s, V, ed), automation: () => autoTab(s, V, ed), outbound: () => outboundTab(s, V, ed) })[tab](); } catch (e) { console.error(e); body = esc(e.message); }
    return { title: `${s.name} v${v.v}`, html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('schemas')}">Schemas</a> / <a href="${H('schemas', s.id)}">${esc(s.name)}</a> /</div><h1>${esc(s.name)} ${prot}</h1></div><div class="daw-oha">${acts.join('')}</div></div>
      <div class="daw-ohb"><div class="daw-ohk"><div><span>Version:</span> <b>${v.v}</b></div><div><span>Document Type:</span> <b>${esc(DAW.dtName(s.doc))}</b></div></div><div class="daw-ohk"><div><span>Changed:</span> <b>${esc(fmtD(v.changed))}</b></div><div><span>Documents:</span> <a href="${H('bysv', s.id, v.v)}">${verDocs(s, v.v).length}</a></div></div><div class="daw-ohs"><div class="lbl">Status</div><div class="big">${active ? '<span class="daw-st ok">Active</span>' : '<span class="daw-st">Inactive</span>'}</div>${lock ? `<div class="muted small">${I('locked')} Protected</div>` : ''}</div></div></div>
      ${tabs}<div class="daw-tabb">${body}</div></div>`,
      after: () => { const tc = document.getElementById('dawVTabs'); tc.addEventListener('tab-select', e => { const k = e.detail.tab.dataset.k; if (st.typed) render(); guard(s, v, st, () => { if (st.edit) { st.edit = null; st.draft = null; } go(H('schemas', s.id, 'v', v.v, k)); }); }); wireVersion(s, v, st, tab); } };
  }
  function activate(s, v) {
    const bad = DAW.fields(v.entities).filter(f => f.fallback);
    if (bad.length) { toast(`Rename the fields with generated names first: ${bad.map(f => f.name).join(', ')}`); return; }
    v.status = 'ACTIVE'; v.changed = now(); commit(`Version ${v.v} activated`);
  }
  function saveTab(s, v, st) {
    const D = st.draft;
    if (st.edit === 'processing') { const tot = (D.proc.instr || '').length + Object.values(D.proc.finstr).join('').length; if (tot > 50000) { toast('All processing instructions of a schema version together must not exceed 50,000 characters'); return; } if (Object.values(D.proc.finstr).some(x => x.length > 2000)) { toast('A field instruction must not exceed 2,000 characters'); return; } }
    if (st.edit === 'display' && (D.display.header.length > 5 || D.display.list.length > 5)) { toast('Select no more than 5 fields for each area'); return; }
    if (st.edit === 'configuration' && !D.conf.inst && D.conf.retention !== '' && !(+D.conf.retention >= 1 && +D.conf.retention <= 10000)) { toast('Enter a retention time from 1 to 10,000 days, or leave it empty'); return; }
    Object.assign(v, { display: D.display, proc: D.proc, conf: D.conf, auto: D.auto, out: D.out }); v.changed = now(); v.by = DAW.me(); st.edit = null; st.draft = null; commit('Schema version saved');
  }

  /* ---------- Entities tab ---------- */
  function entitiesTab(s, v, st, ctx) {
    const locked = v.protected || v.status === 'ACTIVE';
    const selId = ctx.q && ctx.q.e;
    // label and description can be edited in an active version too
    const acts = e => v.protected ? '' : `${ib('edit', 'Edit Settings', () => openEntity(s, v, st, e.id), `data-es="${e.id}"`)}${locked ? '' : ib('delete', 'Delete', () => delEntity(s, v, e), `data-ed="${e.id}"`)}`;
    const panel = selId ? DAW.find(v.entities, selId) : null;
    return `${locked ? `<ui5-message-strip design="Information" hide-close-button>${v.protected ? 'The version is protected.' : 'The version is active. Deactivate it before you change settings that affect extraction (names, processor types, reference entities, additional settings), or create a new version.'}</ui5-message-strip>` : ''}
      <div class="daw-ents ${panel ? 'withp' : ''}"><section class="daw-card"><div class="daw-ctb"><h3>Entities (${DAW.fields(v.entities).length} fields)</h3><span class="grow"></span>
      <ui5-button design="Transparent" id="dawEntAdd" end-icon="slim-arrow-down" ${locked ? 'disabled' : ''} data-cb="${cb(el => showMenu(el, [{ label: 'Add Group', icon: 'folder-blank', fn: () => guard(s, v, st, () => addEntity(s, v, 'group')) }, { label: 'Add Table', icon: 'table-view', fn: () => guard(s, v, st, () => addEntity(s, v, 'table')) }, { label: 'Add Field', icon: 'text', fn: () => guard(s, v, st, () => addEntity(s, v, 'field')) }]))}">Add</ui5-button>
      ${ib('expand-group', 'Expand All', () => { st.coll = {}; render(); })}${ib('collapse-group', 'Collapse All', () => { DAW.walk(v.entities, e => { if (e.children) st.coll[e.id] = true; }); render(); })}</div>
      ${entTable(v.entities, { coll: st.coll, actions: acts, full: true, sel: selId, drag: !locked, empty: 'Choose Add to add groups, tables and fields.' })}</section>
      ${panel ? `<section class="daw-card daw-epanel" id="dawEPanel">${entityPanel(s, v, st, panel, locked)}</section>` : ''}</div>`;
  }
  /* The details panel: what is typed stays over a redraw (st.typed = {id, vals}), and other actions ask before they throw it away */
  const readPanel = () => {
    const pn = $('#dawEPanel'), o = {}; $$('[data-k]', pn).forEach(el => { o[el.dataset.k] = el.tagName === 'UI5-SELECT' ? (el.selectedOption ? el.selectedOption.getAttribute('value') : '') : el.tagName === 'UI5-SWITCH' ? el.checked : el.value; });
    const own = $('#dawFcr', pn), bar = $('#dawFRange', pn); if (own) o.crange = own.checked ? (bar ? readRange(bar) : [50, 80]) : null; return o;
  };
  const guard = (s, v, st, fn) => {
    const e = st.typed && DAW.find(v.entities, st.typed.id); if (!e) { st.typed = null; fn(); return; }
    form({ title: 'Unsaved Changes', size: 'sm', html: `<p style="margin:0">You have changed the settings of <b>${esc(e.name)}</b>, but you have not saved them yet.</p>`, submit: 'Save', submit2: 'Discard Changes', onSubmit: (x, close, discard) => { if (!discard && !saveEntity(s, v, st, e)) return; st.typed = null; fn(); } });
  };
  const openEntity = (s, v, st, id) => { if (!CTX.q || CTX.q.e !== id) guard(s, v, st, () => go(H('schemas', s.id, 'v', v.v, 'entities') + '?e=' + id)); };
  const containers = (v, kind) => { const r = []; DAW.walk(v.entities, (e, p, depth) => { if (e.kind === kind) r.push({ v: e.id, l: (depth ? '  '.repeat(depth) : '') + (e.label || e.name) + ` (${e.name})` }); }); return r; };
  function addEntity(s, v, kind, keep) {
    const topGroups = v.entities.filter(e => e.kind === 'group').length;
    const fields = [{ name: 'name', label: 'Name', req: true, validate: x => !ENT_RE.test(x) ? 'Start with a letter; use letters, numbers and underscores' : '' }, { name: 'label', label: 'Label' }];
    if (kind === 'group') fields.push({ name: 'par', label: 'Parent Entity', type: 'radio', value: 'none', options: [{ v: 'none', l: 'None (top level)' }, { v: 'group', l: 'Group' }] }, { name: 'pid', label: 'Parent Group', type: 'select', options: containers(v, 'group'), show: x => x.par === 'group', req: true });
    if (kind === 'table') fields.push({ name: 'par', label: 'Select Parent', type: 'radio', value: 'none', options: [{ v: 'none', l: 'None' }, { v: 'group', l: 'Group' }, { v: 'table', l: 'Table' }] }, { name: 'pid', label: 'Parent', type: 'select', options: x => containers(v, x.par), show: x => x.par !== 'none', req: true });
    if (kind === 'field') fields.push({ name: 'par', label: 'Select Parent', type: 'radio', value: keep ? keep.par : 'group', options: [{ v: 'group', l: 'Group' }, { v: 'table', l: 'Table' }] }, { name: 'pid', label: 'Parent', type: 'select', req: true, value: keep ? keep.pid : '', options: x => containers(v, x.par) }, { name: 'type', label: 'Data Type', type: 'select', req: true, placeholder: false, value: 'string', options: DAW.DTYPES.map(([a, b]) => ({ v: a, l: b })) }, { name: 'ref', label: 'Reference Entity', type: 'select', options: x => refOpts(s, x.type) });
    // Add & Next adds the entity and opens a new dialog at once
    form({ title: `Add ${ENT_TYPE[kind]}`, size: 'sm', fields, submit: 'Add', submit2: 'Add & Next',
      onSubmit: (x, close, next) => {
        const par = x.par && x.par !== 'none' ? DAW.find(v.entities, x.pid) : null;
        if (kind === 'group' && !par && topGroups >= 10) return 'A schema can have no more than 10 top-level groups.';
        if (kind === 'group' && par && par.children.filter(c => c.kind === 'group').length >= 1) return 'A parent group can have no more than one child group.';
        if (kind === 'table' && par && par.kind === 'table' && par.children.filter(c => c.kind === 'table').length >= 2) return 'A table can have no more than two nested tables.';
        if (kind === 'field' && !par) return 'Select a parent group or table.';
        const sib = par ? par.children : v.entities; if (sib.some(e => e.name === x.name)) return 'An entity with this name already exists here.';
        if (DAW.fields(v.entities).length >= 500) return 'A schema can have no more than 500 fields.';
        const e = { id: uid('e'), kind, name: x.name, label: x.label || '', desc: '', proc: 'Auto', ref: x.ref || '' };
        if (kind !== 'field') e.children = []; else Object.assign(e, { type: x.type, mand: false, auth: false, ro: false, hide: false, min: 0, max: 1 });
        sib.push(e); v.changed = now(); save();
        if (next) { setTimeout(() => addEntity(s, v, kind, { par: x.par, pid: x.pid }), 50); }
        commit(`${ENT_TYPE[kind]} added`);
      } });
  }
  // reference entities: names that the pretrained models extract for this document type (from the content schema)
  function refOpts(s, type) {
    const cs = DAW.content().find(c => c.doc === s.doc && !/EXTENDED/.test(c.name)); if (!cs || s.doc === 'custom') return [];
    return [...new Map(DAW.fields(cs.entities).filter(f => !type || f.type === type).map(f => [f.name, { v: f.name, l: `${f.name} (${f.label})` }])).values()];
  }
  function delEntity(s, v, e) {
    const docs = verDocs(s, v.v);
    confirmDlg(`Delete ${ENT_TYPE[e.kind]}`, `Delete <b>${esc(e.name)}</b>${e.children && e.children.length ? ' and everything in it' : ''}?${docs.length ? `<br><br><b>Caution:</b> deleting a field is a critical change. The ${docs.length} document(s) whose information was extracted with this version are deleted.` : ''}`, () => {
      const p = DAW.parentOf(v.entities, e.id); const list = p ? p.children : v.entities; list.splice(list.indexOf(e), 1);
      if (docs.length) DAW.ws().docs = DAW.ws().docs.filter(d => !docs.includes(d));
      v.changed = now(); commit(`${ENT_TYPE[e.kind]} deleted`); go(H('schemas', s.id, 'v', v.v, 'entities'));
    }, 'Delete', true);
  }
  function rangeBar(id, r, dis) {
    return `<div class="daw-range" id="${id}"><div class="daw-rbar"><i style="width:${r[0]}%;background:#d20a0a"></i><i style="width:${r[1] - r[0]}%;background:#e76500"></i><i style="width:${100 - r[1]}%;background:#36a41d"></i></div>
      <div class="daw-rin"><span>Low ≤</span><ui5-step-input data-rlo value="${r[0]}" min="0" max="99" ${dis ? 'disabled' : ''}></ui5-step-input><span>%</span><span>High ≥</span><ui5-step-input data-rhi value="${r[1]}" min="1" max="100" ${dis ? 'disabled' : ''}></ui5-step-input><span>%</span></div><div class="daw-rlg"><span class="low">Low</span><span class="med">Medium</span><span class="high">High</span></div></div>`;
  }
  const readRange = el => { const lo = +$('[data-rlo]', el).value; const hi = +$('[data-rhi]', el).value; return [Math.min(lo, hi - 1), Math.max(hi, lo + 1)]; };
  function entityPanel(s, v, st, saved, locked) {
    const typed = st.typed && st.typed.id === saved.id ? st.typed.vals : null; const e = Object.assign({}, saved, typed || {});
    const p = typed && (typed.ptable || typed.pgroup) ? DAW.find(v.entities, typed.ptable || typed.pgroup) : DAW.parentOf(v.entities, e.id); const dis = locked ? 'disabled' : '';
    const sw = (k, l, hint) => `<div class="daw-pf row"><ui5-switch data-k="${k}" text-on="YES" text-off="NO" ${e[k] ? 'checked' : ''} ${dis}></ui5-switch><div><ui5-label>${l}</ui5-label><div class="hint">${hint}</div></div></div>`;
    const inGroup = p && p.kind === 'group';
    return `<div class="daw-ctb"><h3>Entity Details</h3><span class="grow"></span>${ib('decline', 'Close', () => guard(s, v, st, () => go(H('schemas', s.id, 'v', v.v, 'entities'))))}</div><div class="daw-ep">
      <h4>General Settings</h4>
      ${e.kind === 'field' ? `<div class="daw-pf"><ui5-label show-colon>Group</ui5-label><ui5-select data-k="pgroup" ${dis}><ui5-option value=""></ui5-option>${containers(v, 'group').map(o => `<ui5-option value="${o.v}" ${p && p.id === o.v ? 'selected' : ''}>${esc(o.l)}</ui5-option>`).join('')}</ui5-select></div>
        <div class="daw-pf"><ui5-label show-colon>Table</ui5-label><ui5-select data-k="ptable" ${dis}><ui5-option value=""></ui5-option>${containers(v, 'table').map(o => `<ui5-option value="${o.v}" ${p && p.id === o.v ? 'selected' : ''}>${esc(o.l)}</ui5-option>`).join('')}</ui5-select></div>` : ''}
      <div class="daw-pf"><ui5-label show-colon>Label</ui5-label><ui5-input data-k="label" value="${esc(e.label || '')}"></ui5-input></div>
      <div class="daw-pf"><ui5-label required show-colon>Name</ui5-label><ui5-input data-k="name" value="${esc(e.name)}" ${dis}></ui5-input>${e.fallback ? `<div class="daw-err">${I('message-warning')} Generated fallback name: rename the field before you run an extraction.</div>` : ''}${e.name === 'unitOfMeasure' ? '<div class="hint">unitOfMeasure is reserved: only values on the UN/CEFACT unit list are returned.</div>' : ''}</div>
      <div class="daw-pf"><ui5-label show-colon>Description</ui5-label><ui5-textarea data-k="desc" rows="2" growing growing-max-rows="6" value="${esc(e.desc || '')}"></ui5-textarea></div>
      ${e.kind === 'field' ? `<div class="daw-pf"><ui5-label required show-colon>Data Type</ui5-label><ui5-select data-k="type" ${dis}>${DAW.DTYPES.map(([a, b]) => `<ui5-option value="${a}" ${e.type === a ? 'selected' : ''}>${b}</ui5-option>`).join('')}</ui5-select></div>` : ''}
      ${e.kind !== 'group' ? `<h4>Processing Settings</h4>
        <div class="daw-pf"><ui5-label required show-colon>Processor Type</ui5-label><ui5-select data-k="proc" ${dis}>${['Auto', 'Manual', 'Input'].filter(x => x !== 'Input' || (e.kind === 'field' && inGroup)).map(x => `<ui5-option value="${x}" ${(e.proc || 'Auto') === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select><div class="hint">Auto: ${s.doc === 'custom' ? 'generative AI' : 'machine learning with a reference entity, otherwise generative AI'}. Manual: not extracted, filled in on the details screen. Input: not extracted, entered at upload, in an inbound channel or in a workflow.</div></div>
        <div class="daw-pf"><ui5-label show-colon>Reference Entity</ui5-label><ui5-select data-k="ref" ${dis || s.doc === 'custom' ? 'disabled' : ''}><ui5-option value=""></ui5-option>${(e.kind === 'table' ? (() => { const cs = DAW.content().find(c => c.doc === s.doc); const t = []; if (cs) DAW.walk(cs.entities, x => { if (x.kind === 'table') t.push({ v: x.name, l: x.name }); }); return t; })() : refOpts(s, e.type)).map(o => `<ui5-option value="${esc(o.v)}" ${e.ref === o.v ? 'selected' : ''}>${esc(o.l)}</ui5-option>`).join('')}</ui5-select></div>
        ${e.kind === 'field' && e.type === 'string' ? `<div class="daw-pf"><ui5-label show-colon>Regex</ui5-label><ui5-input data-k="regex" value="${esc(e.regex || '')}" placeholder="for example [A-Z]{3}-\\d{6}" ${dis}></ui5-input><div class="hint">RE2 syntax. Values that don't match get confidence 0 and no value.</div></div>` : ''}` : ''}
      ${e.kind === 'field' ? `<h4>Additional Settings</h4>${sw('mand', 'Mandatory', 'Warn when confirming a document without this field.')}${sw('auth', 'Authorization Relevant', 'Only authorized users see this field and its values.')}${sw('ro', 'Read Only', 'Users can\'t change the extracted value.')}${sw('hide', 'Hide in Prediction', 'Not shown in the extraction results in the workspace (the API still returns it).')}
        <div class="daw-pf two"><div><ui5-label show-colon>Minimum Occurrence</ui5-label><ui5-step-input data-k="min" value="${e.min || 0}" min="0" max="100" ${dis}></ui5-step-input></div><div><ui5-label show-colon>Maximum Occurrence</ui5-label><ui5-step-input data-k="max" value="${e.max ?? 1}" min="0" max="100" ${dis}></ui5-step-input></div></div>
        <h4>Confidence Ranges</h4><div class="daw-pf row"><ui5-switch id="dawFcr" ${e.crange ? 'checked' : ''}></ui5-switch><ui5-label>Custom confidence ranges for this field</ui5-label></div>${e.crange ? rangeBar('dawFRange', e.crange) : `<div class="hint">Uses the document confidence range of the version (Configuration tab).</div>`}` : ''}
      </div><div class="daw-epf"><span class="daw-epd">${typed ? 'Not saved yet' : ''}</span><ui5-button design="Emphasized" id="dawEntSave" data-cb="${cb(() => saveEntity(s, v, st, saved))}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { st.typed = null; go(H('schemas', s.id, 'v', v.v, 'entities')); })}">Cancel</ui5-button></div>`;
  }
  // true when the values are fine and stored
  function saveEntity(s, v, st, e) {
    const o = st.typed && st.typed.id === e.id ? st.typed.vals : readPanel(), val = k => o[k];
    const name = val('name'); if (!ENT_RE.test(name)) { toast('Name: start with a letter; use letters, numbers and underscores'); return; }
    const p = DAW.parentOf(v.entities, e.id);
    if (e.kind === 'field') {
      const pg = val('pgroup'); const pt = val('ptable'); const np = pt || pg; if (!np) { toast('A field must belong to a group or a table'); return; }
      if (p && np !== p.id) { const docs = verDocs(s, v.v); (p ? p.children : v.entities).splice((p ? p.children : v.entities).indexOf(e), 1); DAW.find(v.entities, np).children.push(e); if (docs.length) { DAW.ws().docs = DAW.ws().docs.filter(d => !docs.includes(d)); toast(`The field moved. ${docs.length} document(s) of this version were deleted.`); } }
      ['type', 'regex'].forEach(k => { const x = val(k); if (x !== undefined) e[k] = x; }); ['mand', 'auth', 'ro', 'hide'].forEach(k => { const x = val(k); if (x !== undefined) e[k] = x; }); e.min = +val('min') || 0; e.max = val('max') === undefined ? 1 : +val('max');
      if (e.min > e.max) { toast('Minimum occurrence must not be greater than maximum occurrence'); return; }
      e.crange = o.crange;
    }
    if (e.kind !== 'group') { const pr = val('proc'); if (pr) e.proc = pr; const rf = val('ref'); if (rf !== undefined) e.ref = rf; }
    if (e.fallback && name !== e.name) e.fallback = false;
    e.name = name; e.label = val('label'); e.desc = val('desc'); v.changed = now(); st.typed = null; commit('Entity saved'); return true;
  }

  /* ---------- other tabs ---------- */
  function displayTab(s, V, ed) {
    const fl = DAW.fields(V.entities).filter(f => !(f.parent && f.parent.kind === 'table'));
    const col = (k, title, hint) => `<section class="daw-card"><div class="daw-ctb"><h3>${title} (${V.display[k].length}/5)</h3></div><p class="muted small daw-pad0">${hint}</p><div class="daw-chks">${fl.map(f => `<ui5-checkbox data-disp="${k}" value="${f.id}" text="${esc((f.label || f.name) + ' (' + f.name + ')')}" ${V.display[k].includes(f.id) ? 'checked' : ''} ${ed ? '' : 'disabled'}></ui5-checkbox>`).join('') || '<span class="muted">No fields outside tables.</span>'}</div></section>`;
    return `<div class="daw-2col">${col('header', 'Object Header', 'Shown in the header of the document details screen.')}${col('list', 'Document List', 'Shown as columns in the list of documents uploaded with this schema version (Documents by Schema Version), not in All Documents.')}</div>`;
  }
  function processingTab(s, V, ed) {
    const P = V.proc; const auto = DAW.fields(V.entities).filter(f => (f.proc || 'Auto') === 'Auto');
    const tot = (P.instr || '').length + Object.values(P.finstr || {}).join('').length;
    return `<section class="daw-card daw-form"><h4>LLM Selection</h4><div class="daw-pf"><ui5-select id="dawLlm" ${ed ? '' : 'disabled'}>${DAW.LLMS.map(([k, l, a]) => `<ui5-option value="${k}" ${(DAW.LLMS.some(x => x[0] === P.llm) ? P.llm : 'Default') === k ? 'selected' : ''} additional-text="${esc(a)}">${esc(l)}</ui5-option>`).join('')}</ui5-select><div class="hint">Changing the LLM affects the extraction results. Default applies the LLM that currently performs best for most documents.</div></div>
      <h4>Processing Mode</h4><div class="daw-radios">${['Text', 'Image', 'Text and Image'].map(m => `<ui5-radio-button name="dawMode" value="${m}" text="${m}${m === 'Text' ? ' (default)' : ''}" ${P.mode === m ? 'checked' : ''} ${ed ? '' : 'disabled'} data-cb="${cb(() => { if (ed) P.mode = m; })}"></ui5-radio-button>`).join('')}</div>
      <table class="daw-tbl small"><thead><tr><th>Mode</th><th>Efficiency</th><th>Accuracy</th><th>Use Case</th></tr></thead><tbody><tr><td>Text</td><td>High</td><td>High</td><td>Extract standard text</td></tr><tr><td>Image</td><td>Medium</td><td>Low</td><td>Identify visual elements</td></tr><tr><td>Text and Image</td><td>Low</td><td>High</td><td>Process documents with text and visual elements</td></tr></tbody></table>
      <h4>Processing Instructions</h4><div class="daw-pf"><ui5-label show-colon>Schema Level</ui5-label><ui5-textarea id="dawInstr" rows="3" growing placeholder="You are an expert in extracting information from…" value="${esc(P.instr || '')}" ${ed ? '' : 'readonly'}></ui5-textarea></div>
      <h4>Processing Instructions per Field <span class="muted small">(${tot.toLocaleString('en-US')} / 50,000 characters)</span></h4>
      <table class="daw-tbl"><thead><tr><th>Label</th><th>Name</th><th>Processing Instruction</th></tr></thead><tbody>${auto.map(f => `<tr><td>${esc(f.label || '')}</td><td>${esc(f.name)}</td><td><ui5-textarea data-fi="${f.id}" rows="1" growing maxlength="2000" value="${esc((P.finstr || {})[f.id] || '')}" ${ed ? '' : 'readonly'}></ui5-textarea></td></tr>`).join('') || '<tr><td colspan="3" class="daw-nodata">No fields with the processor type Auto</td></tr>'}</tbody></table></section>`;
  }
  function configTab(s, V, ed) {
    const C = V.conf; const w = DAW.ws().conf;
    return `<section class="daw-card daw-form"><h4>Document Retention</h4><div class="daw-pf row"><ui5-switch id="dawInstCfg" ${C.inst ? 'checked' : ''} ${ed ? '' : 'disabled'}></ui5-switch><ui5-label>Instance Configuration</ui5-label></div>
      ${C.inst ? `<div class="hint">Uses Settings › Manage Configuration: retention time ${w.retention ? esc(w.retention) + ' days' : 'empty (documents are never deleted)'}.</div>` : `<div class="daw-pf"><ui5-label show-colon>Document Retention Time (Days)</ui5-label><ui5-input id="dawRet" type="Number" value="${esc(C.retention)}" placeholder="Empty: never deleted" ${ed ? '' : 'readonly'}></ui5-input><div class="hint">1 to 10,000, or empty. Empty or more than 30 days can incur charges.</div></div>`}
      <h4>Document Confidence Range</h4>${rangeBar('dawDocRange', C.range, !ed)}<div class="hint">Shown as the document confidence in the header of the document details screen.</div></section>`;
  }
  function autoTab(s, V, ed) {
    const A = V.auto; const fl = DAW.fields(V.entities);
    return `<section class="daw-card daw-form"><h4>Retention Period</h4><div class="daw-pf"><ui5-label show-colon>Delete documents after (days)</ui5-label>${ed ? `<ui5-input id="dawARet" type="Number" placeholder="Not set" value="${esc(A.retention)}" style="width:12rem"></ui5-input>` : `<b id="dawARet">${A.retention ? esc(A.retention) + ' days' : 'Not set (the retention time under Configuration applies)'}</b>`}</div>
      <h4>Auto-Confirm</h4><div class="daw-pf row"><ui5-switch id="dawAOn" ${A.on ? 'checked' : ''} ${ed ? '' : 'disabled'}></ui5-switch><ui5-label>Confirm documents automatically</ui5-label></div>
      ${A.on ? `<div class="daw-pf"><ui5-label show-colon>Score for Auto-Confirm</ui5-label><ui5-select id="dawAScore" ${ed ? '' : 'disabled'}>${[['High', `High (≥ ${V.conf.range[1]}%)`], ['Medium', `Medium (> ${V.conf.range[0]}%)`], ['custom', 'Custom']].map(([k, l]) => `<ui5-option value="${k}" ${A.score === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>${A.score === 'custom' ? `<ui5-step-input id="dawACustom" value="${A.custom}" min="1" max="100" ${ed ? '' : 'disabled'}></ui5-step-input> %` : ''}<div class="hint">Applies to all fields of the schema.</div></div>
        <h4>Increase Automation</h4><p class="muted small">Stricter scores for critical fields. Documents are confirmed only if every field meets its score.</p><table class="daw-tbl"><thead><tr><th>Field</th><th>Score (%)</th></tr></thead><tbody>${fl.map(f => `<tr><td>${esc(f.label || f.name)} <span class="muted">(${esc(f.name)})</span></td><td><ui5-step-input data-per="${f.id}" value="${A.per[f.id] ?? ''}" min="0" max="100" placeholder="schema score" ${ed ? '' : 'disabled'}></ui5-step-input></td></tr>`).join('')}</tbody></table>` : ''}</section>`;
  }
  const NOTIF_ST = ['Open', 'In Progress', 'Review Needed', 'Ready for Posting', 'Confirmed', 'Obsolete', 'Failed', 'Rejected', 'Deleted'];
  DAW.NOTIF_ST = NOTIF_ST;
  function outboundTab(s, V, ed) {
    const O = V.out; const w = DAW.ws(); const chName = id => (w.channels.find(c => c.id === id) || { name: '(deleted)' }).name; const wfName = id => (w.workflows.find(x => x.id === id) || { name: '(deleted)' }).name;
    return `<ui5-message-strip hide-close-button>The target system for notifications and channel-based extensions is defined in an outbound channel. It must support CSRF tokens. Each selected status is billable.</ui5-message-strip>
      <section class="daw-card"><div class="daw-ctb"><h3>Notifications (${O.notifs.length})</h3><span class="grow"></span><ui5-button design="Transparent" id="dawNAdd" ${ed ? '' : 'disabled'} data-cb="${cb(() => addNotif(O))}">Add</ui5-button></div>
      <table class="daw-tbl"><thead><tr><th>Channel</th><th>Document Statuses</th><th></th></tr></thead><tbody>${O.notifs.map((n, i) => `<tr><td>${esc(chName(n.ch))}</td><td>${n.st.map(esc).join(', ')}</td><td class="r">${ed ? ib('delete', 'Delete', () => { O.notifs.splice(i, 1); render(); }) : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="daw-nodata">No notifications</td></tr>'}</tbody></table></section>
      <section class="daw-card"><div class="daw-ctb"><h3>Extensions (${O.exts.length})</h3><span class="grow"></span><ui5-button design="Transparent" id="dawXAdd" ${ed ? '' : 'disabled'} data-cb="${cb(() => addExt(O))}">Add</ui5-button></div>
      <table class="daw-tbl"><thead><tr><th>Extension Type</th><th>Extension Target</th><th>Channel or Workflow</th><th></th></tr></thead><tbody>${O.exts.map((x, i) => `<tr><td>${esc(x.type)}</td><td>${esc(x.target)}</td><td>${esc(x.target === 'Channel' ? chName(x.ref) : wfName(x.ref))}</td><td class="r">${ed ? ib('delete', 'Delete', () => { O.exts.splice(i, 1); render(); }) : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="daw-nodata">No extensions</td></tr>'}</tbody></table></section>
      <section class="daw-card daw-form"><div class="daw-pf row"><ui5-switch id="dawXRes" ${O.results ? 'checked' : ''} ${ed ? '' : 'disabled'}></ui5-switch><ui5-label>Extraction Results</ui5-label></div><div class="hint">Include the extraction results in the payload of notifications and extensions.</div></section>`;
  }
  function addNotif(O) {
    const chs = DAW.ws().channels.filter(c => c.dir === 'Outbound');
    if (!chs.length) { toast('Create an outbound channel first (Channels › Create Channel)'); return; }
    form({ title: 'Add Notification', size: 'sm', fields: [{ name: 'ch', label: 'Channel', type: 'select', req: true, options: chs.map(c => ({ v: c.id, l: c.name })) }, { name: 'st', label: 'Document Statuses (1 to 8)', type: 'checks', req: true, options: NOTIF_ST }], submit: 'Confirm',
      onSubmit: v => { if (v.st.length > 8) return 'Select between one and eight statuses.'; O.notifs.push({ ch: v.ch, st: v.st }); render(); } });
  }
  function addExt(O) {
    const chs = DAW.ws().channels.filter(c => c.dir === 'Outbound'); const wfs = DAW.ws().workflows.filter(w => w.type === 'Extension');
    form({ title: 'Add Extension Target', size: 'sm', fields: [{ name: 'type', label: 'Extension Type', type: 'select', req: true, placeholder: false, value: 'After Prediction', options: ['After Prediction', 'Validation'] }, { name: 'target', label: 'Extension Target', type: 'radio', value: 'Channel', options: ['Channel', 'Workflow'] }, { name: 'ch', label: 'Select a Channel', type: 'select', req: true, options: chs.map(c => ({ v: c.id, l: c.name })), show: x => x.target === 'Channel' }, { name: 'wf', label: 'Select a Workflow', type: 'select', req: true, options: wfs.map(w => ({ v: w.id, l: w.name })), show: x => x.target === 'Workflow', hint: wfs.length ? '' : 'No extension workflow yet: create one with the workflow type Extension.' }],
      submit: 'Add', onSubmit: v => { O.exts.push({ type: v.type, target: v.target, ref: v.target === 'Channel' ? v.ch : v.wf }); render(); } });
  }
  function wireVersion(s, v, st, tab) {
    // entity rows: open the details panel, collapse, drag and drop within the same parent
    $$('.daw-er').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-button,[data-tg]')) return; if (tab === 'entities' && !v.protected) openEntity(s, v, st, r.dataset.e); }));
    wireTree(st.coll);
    let dragId = null;
    $$('.daw-er[draggable]').forEach(r => { r.addEventListener('dragstart', () => { dragId = r.dataset.e; }); r.addEventListener('dragover', e => e.preventDefault()); r.addEventListener('drop', e => { e.preventDefault(); const a = dragId; const b = r.dataset.e; if (!a || a === b) return; const pa = DAW.parentOf(v.entities, a); const pb = DAW.parentOf(v.entities, b); if ((pa && pa.id) !== (pb && pb.id)) { toast('You can only move entities within their current table or group'); return; } const list = pa ? pa.children : v.entities; const ea = DAW.find(v.entities, a); list.splice(list.indexOf(ea), 1); list.splice(list.indexOf(DAW.find(v.entities, b)), 0, ea); v.changed = now(); commit(); }); });
    const pn = $('#dawEPanel');
    if (pn) ['input', 'change'].forEach(ev => pn.addEventListener(ev, x => {
      const el = x.target.closest('[data-k],#dawFcr,#dawFRange'); if (!el) return; const o = readPanel(), k = el.dataset.k;
      // a field has one parent: the group or the table that was chosen last
      if (ev === 'change' && k === 'ptable' && o.ptable) o.pgroup = ''; if (ev === 'change' && k === 'pgroup' && o.pgroup) o.ptable = '';
      st.typed = { id: CTX.q.e, vals: o }; $('.daw-epd', pn).textContent = 'Not saved yet'; if (ev === 'change' && (el.id === 'dawFcr' || ['pgroup', 'ptable', 'type'].includes(k))) render();
    }));
    if (!st.edit) return; const D = st.draft;
    const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, () => fn(el)); };
    $$('[data-disp]').forEach(c => c.addEventListener('change', () => { const k = c.dataset.disp; const id = c.getAttribute('value'); D.display[k] = D.display[k].filter(x => x !== id); if (c.checked) D.display[k].push(id); if (D.display[k].length > 5) { toast('Select no more than 5 fields'); } }));
    on('dawLlm', 'change', el => { D.proc.llm = el.selectedOption.getAttribute('value'); });
    on('dawInstr', 'input', el => { D.proc.instr = el.value; });
    $$('[data-fi]').forEach(t => t.addEventListener('input', () => { D.proc.finstr[t.dataset.fi] = t.value; if (!t.value) delete D.proc.finstr[t.dataset.fi]; }));
    on('dawInstCfg', 'change', el => { D.conf.inst = el.checked; render(); });
    on('dawRet', 'input', el => { D.conf.retention = el.value; });
    const dr = document.getElementById('dawDocRange'); if (dr) $$('ui5-step-input', dr).forEach(x => x.addEventListener('change', () => { D.conf.range = readRange(dr); render(); }));
    on('dawARet', 'input', el => { D.auto.retention = el.value; });
    on('dawAOn', 'change', el => { D.auto.on = el.checked; render(); });
    on('dawAScore', 'change', el => { D.auto.score = el.selectedOption.getAttribute('value'); render(); });
    on('dawACustom', 'change', el => { D.auto.custom = +el.value; });
    $$('[data-per]').forEach(x => x.addEventListener('change', () => { if (x.value === '' || x.value == null) delete D.auto.per[x.dataset.per]; else D.auto.per[x.dataset.per] = +x.value; }));
    on('dawXRes', 'change', el => { D.out.results = el.checked; });
  }
  DAW.pages.schemas = ctx => {
    const id = ctx.parts[2]; if (!id) return list();
    const s = DAW.schema(id); if (!s) return `<div class="daw-pad">${illus('NoEntries', 'Schema not found', 'It may have been deleted.', `<ui5-button data-cb="${cb(() => go(H('schemas')))}">Schemas</ui5-button>`)}</div>`;
    if (s.content) return contentView(s);
    if (ctx.parts[3] === 'v') { const v = DAW.ver(s, ctx.parts[4]); return versionView(s, v, ctx.parts[5] || 'entities', ctx); }
    return schemaView(s);
  };

  /* ---------- Schema Studio ---------- */
  const sst = st => st.ss || (st.ss = { sel: null, edits: {} });
  DAW.studio = (d, st) => {
    const ss = sst(st); if (!d.gen || !d.gen.length) { const keep = [d.schema, d.ver]; DAW.aiSchemas(d, d.type, 2); if (keep[0]) [d.schema, d.ver] = keep; }
    const cur = DAW.schema(d.schema); const selId = ss.sel || d.schema; const sel = DAW.schema(selId);
    const users = DAW.userSchemas().filter(s => DAW.activeVers(s).length && (s.doc === d.type || s.doc === 'custom'));
    const ents = ss.edits[selId] || DAW.ver(sel, sel.versions[sel.versions.length - 1].v).entities; const edited = !!ss.edits[selId];
    const item = s => `<div class="daw-ssi ${s.id === selId ? 'on' : ''}" data-ss="${s.id}">${I(s.ai ? 'ai' : 'provision')}<span>${esc(s.name)}</span>${s.id === d.schema ? '<ui5-tag design="Information">Current Schema</ui5-tag>' : ''}</div>`;
    const tree = (list, depth) => list.map(e => `<div class="daw-sse d${depth}" data-e="${e.id}">${I(e.kind === 'group' ? 'folder-blank' : e.kind === 'table' ? 'table-view' : 'text')}<span title="${esc(e.name)}">${esc(e.label || e.name)}</span>${e.fallback ? I('message-warning', 'daw-warn') : ''}<span class="grow"></span>${e.kind !== 'field' ? ib('add', 'Add Field', () => studioAdd(d, st, e.id, 'field')) : ''}${ib('edit', 'Rename', () => studioRename(d, st, e.id), `data-ren="${e.id}"`)}${ib('less', 'Remove', () => studioRemove(d, st, e.id))}</div>${e.children ? tree(e.children, depth + 1) : ''}`).join('');
    return `<div class="daw-ssh"><b>${I('ai')} Schema Studio</b><span class="grow"></span>${ib('decline', 'Close', () => { if (Object.keys(ss.edits).length) toast('Changes that weren\'t extracted were discarded'); st.ss = null; st.studio = false; render(); })}</div>
      <div class="daw-ssb"><div class="daw-kv2"><span>Document Type:</span> <b>${esc(DAW.dtName(d.type))}</b> ${d.ai ? `<ui5-button design="Transparent" id="dawChType" data-cb="${cb(() => changeType(d, st))}">Change Document Type</ui5-button>` : ''}</div>
      <h5>Current Schema</h5>${cur ? item(cur) : ''}
      <h5>User Schemas</h5>${users.filter(s => s.id !== d.schema).map(item).join('') || '<div class="muted small">No active user schemas for this document type</div>'}
      <h5>Generated Schemas</h5>${(d.gen || []).filter(s => s.id !== d.schema).map(item).join('') || '<div class="muted small">–</div>'}
      <div class="daw-sst"><div class="daw-ctb"><b>${esc(sel.name)}${edited ? ' *' : ''}</b><span class="grow"></span>${ib('add-folder', 'Add Group', () => studioAdd(d, st, null, 'group'), 'id="dawSsAddG"')}</div>${tree(ents, 0) || '<div class="muted small">No entities</div>'}</div></div>
      <div class="daw-ssf"><ui5-button design="Emphasized" id="dawExtract" data-cb="${cb(() => studioExtract(d, st))}">Extract</ui5-button>${sel.ai ? `<ui5-button id="dawSaveAs" data-cb="${cb(() => saveAs(d, st, sel))}">Save As</ui5-button>` : ''}<ui5-button design="Transparent" id="dawCompare" data-cb="${cb(() => compare(d))}">Compare</ui5-button></div>`;
  };
  DAW.studioAfter = (d, st) => { $$('[data-ss]').forEach(x => x.addEventListener('click', () => { sst(st).sel = x.dataset.ss; render(); })); };
  const studioEnts = (d, st) => { const ss = sst(st); const id = ss.sel || d.schema; if (!ss.edits[id]) { const s = DAW.schema(id); ss.edits[id] = DAW.clone(s.versions[s.versions.length - 1].entities); } return ss.edits[id]; };
  function studioAdd(d, st, parentId, kind) {
    form({ title: kind === 'group' ? 'Add Group' : 'Add Field', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: x => ENT_RE.test(x) ? '' : 'Start with a letter; use letters, numbers and underscores' }, { name: 'label', label: 'Label' }].concat(kind === 'field' ? [{ name: 'type', label: 'Data Type', type: 'select', placeholder: false, value: 'string', options: DAW.DTYPES.map(([a, b]) => ({ v: a, l: b })) }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, hint: 'Generative AI uses the name, label and description to find the value.' }] : []), submit: 'Add',
      onSubmit: v => { const ents = studioEnts(d, st); const e = { id: uid('e'), kind, name: v.name, label: v.label, desc: v.desc || '', proc: 'Auto', ref: '' }; if (kind === 'group') { e.children = []; ents.push(e); } else { e.type = v.type; const p = parentId ? DAW.find(ents, parentId) : ents.find(x => x.kind === 'group'); if (!p) return 'Add a group first.'; p.children.push(e); } render(); } });
  }
  function studioRename(d, st, id) {
    const ents = studioEnts(d, st); const e = DAW.find(ents, id);
    form({ title: 'Edit Entity', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: e.name, validate: x => ENT_RE.test(x) ? '' : 'Start with a letter; use letters, numbers and underscores' }, { name: 'label', label: 'Label', value: e.label, validate: x => x.length > 128 ? 'Labels must not exceed 128 characters' : '' }].concat(e.kind === 'field' ? [{ name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: e.desc }] : []), submit: 'Apply',
      onSubmit: v => { if (e.fallback && v.name !== e.name) e.fallback = false; e.name = v.name; e.label = v.label; if (v.desc !== undefined) e.desc = v.desc; render(); } });
  }
  function studioRemove(d, st, id) { const ents = studioEnts(d, st); const p = DAW.parentOf(ents, id); const list = p ? p.children : ents; list.splice(list.findIndex(e => e.id === id), 1); render(); }
  function studioExtract(d, st) {
    const ss = sst(st); const id = ss.sel || d.schema; const s = DAW.schema(id); const ents = ss.edits[id];
    const bad = DAW.fields(ents || s.versions[s.versions.length - 1].entities).filter(f => f.fallback);
    if (bad.length) { toast(`Rename the fields with generated names first: ${bad.map(f => f.name).join(', ')}`); return; }
    let ver = s.versions[s.versions.length - 1].v;
    if (ents) { const nv = Object.assign(DAW.clone(s.versions[s.versions.length - 1]), { v: ver + 1, entities: ents, status: 'ACTIVE', created: now(), changed: now(), by: s.ai ? 'SAP Document AI' : DAW.me() }); s.versions.push(nv); ver = nv.v; }
    // the new extraction is a separate entry in the document list; the original entry stays
    const nd = DAW.newDoc({ name: d.name, type: d.type, schema: s.id, ver, size: d.size, kind: d.docKind, ai: d.ai });
    nd.gen = d.gen; nd.fileKey = d.fileKey || d.id; d.fileKey = d.fileKey || d.id; nd.studioFrom = d.id;
    st.ss = null; commit(`Extraction started with ${s.name} version ${ver}`); go(H('documents', nd.id)); setTimeout(() => { const s2 = U.det; if (s2) { s2.studio = true; render(); } }, 50);
  }
  function saveAs(d, st, sel) {
    form({ title: 'Save As User Schema', size: 'sm', fields: [{ name: 'name', label: 'Schema Name', req: true, value: sel.name.replace(/_generated_\d+$/, '_schema'), validate: x => nameErr(x) }], submit: 'Save',
      onSubmit: v => { const ss = sst(st); const vers = DAW.clone(sel.versions); if (ss.edits[sel.id]) vers.push(Object.assign(DAW.clone(vers[vers.length - 1]), { v: vers.length + 1, entities: ss.edits[sel.id] })); vers.forEach(x => { x.by = DAW.me(); }); const s = { id: uid('sch'), name: v.name, doc: sel.doc || 'custom', desc: 'Saved from an AI-generated schema', created: now(), by: DAW.me(), versions: vers }; DAW.ws().schemas.unshift(s); delete ss.edits[sel.id]; commit(`Saved as user schema ${s.name}. It's available under Schemas.`); } });
  }
  function changeType(d, st) {
    form({ title: 'Change Document Type', size: 'sm', fields: [{ name: 't', label: 'Document Type', type: 'select', req: true, value: d.type, options: DAW.DOCTYPES().map(t => ({ v: t, l: DAW.dtName(t) })) }], submit: 'Change',
      onSubmit: v => { d.type = v.t; DAW.aiSchemas(d, v.t); d.res = null; d.status = 'inProgress'; d.t0 = Date.now() - 1300; d.runs = (d.runs || 0) + 1; st.ss = null; commit(`Document type changed to ${DAW.dtName(v.t)}; new schemas were generated`); } });
  }
  function compare(d) {
    const key = d.fileKey || d.id; const sibs = DAW.ws().docs.filter(x => (x.fileKey || x.id) === key && x.res).sort((a, b) => a.created > b.created ? 1 : -1);
    const labels = new Map(); sibs.forEach(x => { const s = DAW.schema(x.schema); const v = DAW.ver(s, x.ver); if (v) DAW.fields(v.entities).forEach(f => { if (!labels.has(f.name)) labels.set(f.name, f.label || f.name); }); });
    const valOf = (x, name) => { const s = DAW.schema(x.schema); const v = DAW.ver(s, x.ver); const f = v && DAW.fields(v.entities).find(z => z.name === name); if (!f) return '–'; const c = x.res.vals[f.id] || Object.values(x.res.tabs).flat().map(r => r.cells[f.id]).find(Boolean); return c ? `${esc(c.v)} <span class="daw-cf ${DAW.band(c.c)}">${Math.round(c.c * 100)}%</span>` : ''; };
    infoDlg('Compare Extraction Results', `<div class="daw-tw"><table class="daw-tbl"><thead><tr><th>Field</th>${sibs.map(x => { const s = DAW.schema(x.schema); return `<th>${esc(s ? s.name : '')} v${x.ver}<div class="muted small">${esc(DAW.fmtD(x.created))}</div></th>`; }).join('')}</tr></thead><tbody>${[...labels].map(([n, l]) => `<tr><td>${esc(l)}</td>${sibs.map(x => `<td>${valOf(x, n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, 'xl');
  }
})();
