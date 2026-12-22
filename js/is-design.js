/* SAP Integration Suite, Cloud Integration: Discover (prepackaged content, Copy), Design (Integrations and APIs list,
   integration package editor with Header, Overview, Artifacts, Documents, Tags), artifacts (integration flow,
   value mapping, script collection: add, upload, metadata, copy, download, delete, versions, configure, deploy).
   Sources: SAP Help "Packaging Integration Content", "Editing an Integration Package", "Creating an Integration Flow",
   "Working with an Integration Package", "Versioning of Artifacts", "Creating Value Mapping", "Creating a Script Collection";
   tutorial cp-starter-integration-cpi-design-iflow. */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I;
  const TYPES = { IntegrationFlow: ['Integration Flow', 'process'], ValueMapping: ['Value Mapping', 'combine'], ScriptCollection: ['Script Collection', 'syntax'] };
  IS.TYPES = TYPES;
  const pkgs = () => IS.st().pkgs;
  IS.pkg = id => pkgs().find(p => p.id === id || p.tech === id);
  IS.allArts = () => pkgs().flatMap(p => p.arts.map(a => Object.assign(a, { _pkg: p.id })));
  IS.art = id => IS.allArts().find(a => a.id === id || a.aid === id);
  const techOf = n => n.replace(/[^A-Za-z0-9]/g, '');
  const idOf = n => n.trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.-]/g, '');
  const NAME_RE = /^[A-Za-z_][A-Za-z0-9 ._-]*$/;
  IS.nameCheck = n => !n ? 'Enter a name' : !NAME_RE.test(n) ? "The name must begin with an underscore or a letter and can contain letters, numbers, spaces, dots and hyphens." : '';

  /* ---------- seed (one package after Cloud Integration is first opened) ---------- */
  IS.seedDesign = () => {
    const st = IS.st(); if (st.designSeeded) return; st.designSeeded = true;
    const p = newPkg({ name: 'Leave Request Integration', tech: 'LeaveRequestIntegration', desc: 'Integration flows that connect the leave request app with the HR system.', version: '1.0.0', vendor: '' });
    p.overview = 'This package contains the integration flows for the leave request scenario:\n- Send approved leave requests to the HR system\n- Notify the employee by e-mail';
    p.tags = { keywords: 'leave, HR', product: ['SAP SuccessFactors Employee Central'], country: ['Global'], industry: ['Cross-Industry'], lob: ['Human Resources'] };
    const a = newArt(p, { name: 'Send Approved Leave to HR', type: 'IntegrationFlow', desc: 'Receives approved leave requests over HTTPS and posts them to the HR system.' });
    a.model = IS.tplModel ? IS.tplModel('https-cm-http', a.name) : null; a.draft = false; a.versions = [{ v: '1.0.0', at: a.created, by: IS.me(), comment: 'Initial version', model: JSON.parse(JSON.stringify(a.model)) }];
    pkgs().push(p); save();
  };
  function newPkg(o) { const t = now(); return Object.assign({ id: uid('pk'), name: '', tech: '', desc: '', version: '1.0.0', vendor: '', overview: '', mode: 'Editable', created: t, by: IS.me(), changed: t, changedBy: IS.me(), arts: [], docs: [], tags: { keywords: '', product: [], country: [], industry: [], lob: [] } }, o); }
  function newArt(p, o) { const t = now(); const a = Object.assign({ id: uid('ar'), name: '', aid: '', type: 'IntegrationFlow', desc: '', version: '1.0.0', draft: true, versions: [], created: t, by: IS.me(), changed: t, changedBy: IS.me(), rt: null, ext: {}, profile: 'Cloud Integration' }, o); if (!a.aid) a.aid = idOf(a.name); p.arts.push(a); return a; }
  IS.newArt = newArt; IS.newPkg = newPkg;
  const touch = (p, a) => { p.changed = now(); p.changedBy = IS.me(); if (a) { a.changed = now(); a.changedBy = IS.me(); } };
  IS.touch = touch;

  /* ---------- shared bits ---------- */
  const objHead = (crumbs, title, icon, acts, sub = '') => `<div class="is-oh"><div class="is-ohi">${I(icon)}</div><div class="is-oht">${crumbs.length ? `<ui5-breadcrumbs class="is-bc" ${crumbs[crumbs.length - 1][1] ? 'design="NoCurrentPage"' : ''}>${crumbs.map(([l, h]) => `<ui5-breadcrumbs-item ${h ? `href="${h}"` : ''}>${esc(l)}</ui5-breadcrumbs-item>`).join('')}</ui5-breadcrumbs>` : ''}<h1>${esc(title)}</h1>${sub ? `<div class="is-ohs">${sub}</div>` : ''}</div><div class="is-oha">${acts}</div></div>`;
  IS.objHead = objHead;
  const tabBar = (list, cur, fn, id) => `<div class="is-tabs" id="${id}">${list.map(([k, l]) => `<a class="${cur === k ? 'on' : ''}" data-k="${k}" data-cb="${cb(() => fn(k))}">${esc(l)}</a>`).join('')}</div>`;
  IS.tabBar = tabBar;
  const B = (label, fn, design = 'Transparent', extra = '') => `<ui5-button design="${design}" ${extra} data-cb="${cb(fn)}">${label}</ui5-button>`;
  IS.B = B;
  const modeTag = p => `<ui5-tag design="${p.mode === 'Editable' ? 'Information' : 'Set2'}" color-scheme="${p.mode === 'Editable' ? '' : '6'}">${esc(p.mode)}</ui5-tag>`;

  /* ---------- Discover > Integrations ---------- */
  IS.pages['discover/integrations'] = ctx => {
    const tech = ctx.parts[2];
    if (tech) return discoverDetail(IS.DISCOVER.find(d => d.tech === tech), ctx.parts[3] || 'overview');
    const q = (IS.ui.q.disc || '').toLowerCase();
    const rows = IS.DISCOVER.filter(d => !q || (d.name + ' ' + d.desc + ' ' + d.product).toLowerCase().includes(q));
    return { title: 'Discover (Integrations)', html: `<div class="is-page">${objHead([], 'Discover (Integrations)', 'explorer', '')}
      <div class="is-card">${learn('Discover shows <b>prepackaged integration content</b> from SAP Business Accelerator Hub. Open a package to see its integration flows, then choose <b>Copy</b> to get a copy in Design, where you configure and deploy it. SAP standard packages are <b>Configure-only</b>: you can set their externalized parameters but not change the flows.', 'docs')}
        <div class="is-ctb"><ui5-input id="isDiscQ" class="is-search" placeholder="Search" value="${esc(IS.ui.q.disc || '')}" show-clear-icon data-q="disc"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div class="is-dl">${rows.map(d => `<a class="is-di" href="${H('discover', 'integrations', d.tech)}" data-tech="${d.tech}"><div class="is-dii">${I('product')}</div><div class="is-dit"><b>${esc(d.name)}</b><span>${esc(d.desc)}</span></div><div class="is-dim"><span>${esc(d.vendor)}</span><span>Version ${esc(d.version)}</span><span>${esc(d.product)}</span></div>${I('slim-arrow-right')}</a>`).join('') || `<div class="is-empty">No packages match "${esc(IS.ui.q.disc)}".</div>`}</div></div></div>`, after: wireQ };
  };
  function wireQ() { $$('ui5-input[data-q]').forEach(el => el.addEventListener('input', () => { IS.ui.q[el.dataset.q] = el.value; clearTimeout(el._t); el._t = setTimeout(() => { render(); const n = $(`ui5-input[data-q="${el.dataset.q}"]`); if (n) { n.focus(); } }, 350); })); }
  IS.wireQ = wireQ;
  function discoverDetail(d, tab) {
    if (!d) return `<div class="is-pad">${illus('NoData', 'Package not found', '')}</div>`;
    const go2 = k => go(H('discover', 'integrations', d.tech, k));
    const body = tab === 'artifacts' ? `<table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Version</th></tr>${d.arts.map(a => `<tr><td><b>${esc(a.name)}</b></td><td>${TYPES[a.type][0]}</td><td>1.0.${d.version.split('.').pop()}</td></tr>`).join('')}</table>`
      : tab === 'documents' ? `<table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Description</th></tr><tr><td><a href="https://help.sap.com/docs/integration-suite" target="_blank">Configuration Guide</a></td><td>URL</td><td>How to configure and deploy the integration flows of this package</td></tr></table>`
      : tab === 'tags' ? kv([['Product', esc(d.product)], ['Industry', esc(d.industry)], ['Line of Business', esc(d.lob)], ['Country/Region', 'Global'], ['Keywords', esc(d.name.split(' ').slice(0, 3).join(', '))]])
      : `<div class="is-ov"><p>${esc(d.desc)}</p><h4>Prerequisites</h4><p>You have activated the Cloud Integration capability and have the role collection PI_Integration_Developer or PI_Administrator.</p><h4>What you get</h4><ul>${d.arts.map(a => `<li>${esc(a.name)}</li>`).join('')}</ul></div>`;
    return { title: d.name, html: `<div class="is-page">${objHead([['Discover (Integrations)', H('discover', 'integrations')]], d.name, 'product', IS.canDesign() ? `<ui5-button design="Emphasized" id="isCopyPkg" data-cb="${cb(() => copyFromDiscover(d))}">Copy</ui5-button>` : '', `${kv([['Vendor', esc(d.vendor)], ['Version', esc(d.version)], ['Mode', d.configOnly ? 'Configure-only' : 'Editable']])}`)}
      ${tabBar([['overview', 'Overview'], ['artifacts', `Artifacts (${d.arts.length})`], ['documents', 'Documents (1)'], ['tags', 'Tags']], tab, go2, 'isDiscTabs')}<div class="is-card">${body}</div></div>` };
  }
  function copyFromDiscover(d) {
    const doCopy = suffix => {
      const p = newPkg({ name: d.name + (suffix || ''), tech: d.tech + (suffix ? techOf(suffix) : ''), desc: d.desc, version: d.version, vendor: d.vendor, mode: d.configOnly ? 'Configure-only' : 'Editable', from: d.tech, overview: d.desc });
      p.tags = { keywords: '', product: [d.product], country: ['Global'], industry: [d.industry], lob: [d.lob] };
      d.arts.forEach(x => { const a = newArt(p, { name: x.name, type: x.type, desc: '', version: '1.0.' + d.version.split('.').pop() }); a.aid = idOf(x.name) + (suffix ? techOf(suffix) : ''); a.model = IS.tplModel(x.tpl, x.name); a.draft = false; a.versions = [{ v: a.version, at: now(), by: 'SAP', comment: 'Shipped by SAP', model: JSON.parse(JSON.stringify(a.model)) }]; });
      pkgs().push(p); IS.recent('Package', p.name, H('design', 'integrations', p.id)); commit(`Package "${p.name}" copied to Design`); go(H('design', 'integrations', p.id));
    };
    if (pkgs().some(p => p.tech === d.tech)) form({ title: 'Copy Package', size: 'sm', html: `<p>A package with the technical name <b>${esc(d.tech)}</b> already exists in your workspace. Copy it with a suffix?</p>`, fields: [{ name: 's', label: 'Suffix', value: ' Copy', req: true }], submit: 'Copy', onSubmit: v => { if (pkgs().some(p => p.tech === d.tech + techOf(v.s))) return 'This suffix is already used. Enter another one.'; doCopy(v.s); } });
    else doCopy('');
  }

  /* ---------- Design > Integrations and APIs ---------- */
  IS.pages['design/integrations'] = ctx => {
    IS.seedDesign();
    const id = ctx.parts[2];
    if (id === 'new') return pkgEditor(null, 'header');
    if (id) { const p = IS.pkg(id); if (!p) return `<div class="is-pad">${illus('NoData', 'Package not found', 'It may have been deleted.', `<ui5-button data-cb="${cb(() => go(H('design', 'integrations')))}">Back to Integrations and APIs</ui5-button>`)}</div>`; if (ctx.parts[3] === 'art' && ctx.parts[4]) return IS.artPage(p, ctx.parts[4], ctx); return pkgEditor(p, ctx.parts[3] || (IS.ui.pkgTab && IS.ui.pkgTab[p.id]) || 'header'); }
    const q = (IS.ui.q.pk || '').toLowerCase(); const sort = IS.ui.sort.pk || 'changed';
    const rows = pkgs().filter(p => !q || (p.name + ' ' + p.desc + ' ' + p.tech).toLowerCase().includes(q)).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b.changed.localeCompare(a.changed));
    const dev = IS.canDesign();
    return { title: 'Integrations and APIs', html: `<div class="is-page">${objHead([], 'Integrations and APIs', 'edit', '')}
      ${IS.needs(['ci'], ['PI_Integration_Developer', 'PI_Administrator'])}<div class="is-card">${learn('An <b>integration package</b> groups integration flows and other artifacts. Every integration flow belongs to a package. Choose <b>Create</b> for an empty package, or copy one from Discover.', 'docs')}
        <div class="is-ctb"><h3>Packages (${rows.length})</h3><span class="grow"></span><ui5-input id="isPkQ" class="is-search" placeholder="Search" value="${esc(IS.ui.q.pk || '')}" show-clear-icon data-q="pk"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          ${dev ? B('Create', () => go(H('design', 'integrations', 'new')), 'Transparent', 'id="isPkCreate"') + B('Import', importPkg, 'Transparent', 'id="isPkImport"') : ''}
          <ui5-button design="Transparent" icon="sort" tooltip="Sort" id="isPkSort" data-cb="${cb(el => showMenu(el, [{ label: 'Sort by Last Changed', icon: sort === 'changed' ? 'accept' : '', fn: () => { IS.ui.sort.pk = 'changed'; render(); } }, { label: 'Sort by Name', icon: sort === 'name' ? 'accept' : '', fn: () => { IS.ui.sort.pk = 'name'; render(); } }]))}"></ui5-button></div>
        <table class="is-tbl is-pkt"><tr><th>Name</th><th>Version</th><th>Mode</th><th>Created By</th><th>Last Changed</th><th></th></tr>
        ${rows.map(p => `<tr class="is-row" data-href="${H('design', 'integrations', p.id)}" data-pk="${p.tech}"><td><b>${esc(p.name)}</b><div class="muted small">${esc(p.desc)}</div></td><td>${esc(p.version)}</td><td>${modeTag(p)}</td><td>${esc(p.by)}</td><td>${fmtDate(p.changed)}</td><td>${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="6" class="is-empty">${pkgs().length ? 'No packages match the search.' : 'No packages yet. Choose Create, or copy one from Discover.'}</td></tr>`}</table></div></div>`,
      after: () => { wireQ(); wireRows(); } };
  };
  function wireRows() { $$('tr.is-row[data-href]').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-button,ui5-checkbox,a,ui5-input')) return; go(r.dataset.href); })); }
  IS.wireRows = wireRows;
  function importPkg() {
    form({ title: 'Import Integration Package', size: 'sm', intro: 'Select a package file that you exported from a tenant. In this dummy, export files are JSON files (a real tenant downloads a .zip archive).',
      fields: [{ name: 'f', label: 'File', type: 'file', accept: '.json,.zip', req: true }], submit: 'Import',
      onSubmit: v => { let o; try { o = JSON.parse(v.f); } catch (e) { return 'The file is not a valid integration package export.'; } if (!o || o.kind !== 'IntegrationPackage' || !o.pkg) return 'The file is not a valid integration package export.';
        if (pkgs().some(p => p.tech === o.pkg.tech)) return `A package with the technical name ${o.pkg.tech} already exists. Delete it first or import into another tenant.`;
        const p = Object.assign(newPkg({}), JSON.parse(JSON.stringify(o.pkg)), { id: uid('pk'), created: now(), by: IS.me(), changed: now() }); p.arts.forEach(a => { a.id = uid('ar'); a.rt = null; }); pkgs().push(p); commit(`Package "${p.name}" imported`); } });
  }

  /* ---------- package editor ---------- */
  function pkgEditor(p, tab) {
    const isNew = !p; const dev = IS.canDesign();
    const edit = isNew || (IS.ui.pkgEdit === (p && p.id));
    const w = isNew ? (IS.ui.newPkg = IS.ui.newPkg || newPkg({ name: '' })) : edit ? (IS.ui.pkgW = IS.ui.pkgW && IS.ui.pkgW.id === p.id ? IS.ui.pkgW : JSON.parse(JSON.stringify(p))) : p;
    const setTab = k => { if (isNew) { IS.ui.newTab = k; render(); return; } IS.ui.pkgTab = IS.ui.pkgTab || {}; IS.ui.pkgTab[p.id] = k; go(H('design', 'integrations', p.id, k)); };
    if (isNew) tab = IS.ui.newTab || 'header';
    const ro = !edit || w.mode !== 'Editable' && tab !== 'header';
    let body = '';
    if (tab === 'header') body = `<div class="is-form" id="isPkHeader">
      ${fld('Name', 'name', w.name, edit, true)}${fld('Technical Name', 'tech', w.tech, isNew, true, 'The technical name is filled from the name. You can only set it when you create the package.')}
      <div class="is-fr"><ui5-label required show-colon>Short Description</ui5-label>${edit ? `<ui5-textarea data-pf="desc" rows="5" value="${esc(w.desc)}"></ui5-textarea>` : `<span>${esc(w.desc)}</span>`}</div>
      ${fld('Version', 'version', w.version, edit, false)}${fld('Vendor', 'vendor', w.vendor, edit, false)}
      ${!isNew ? `<div class="is-fr"><ui5-label show-colon>Mode</ui5-label><span>${modeTag(w)}</span></div><div class="is-fr"><ui5-label show-colon>Created By</ui5-label><span>${esc(w.by)} · ${fmtDate(w.created)}</span></div><div class="is-fr"><ui5-label show-colon>Last Changed</ui5-label><span>${esc(w.changedBy)} · ${fmtDate(w.changed)}</span></div>` : ''}</div>`;
    else if (tab === 'overview') body = `<div class="is-ov" id="isPkOverview">${edit ? `<ui5-textarea data-pf="overview" rows="10" value="${esc(w.overview)}" placeholder="Describe the package in more detail. Lines starting with - become bullet points; links (https://…) are clickable."></ui5-textarea>` : w.overview ? fmtOverview(w.overview) : '<p class="muted">No overview yet. Choose Edit to add one.</p>'}</div>`;
    else if (tab === 'artifacts') body = artifactsTab(isNew ? null : p, edit);
    else if (tab === 'documents') body = docsTab(w, edit);
    else if (tab === 'tags') body = tagsTab(w, edit);
    const acts = isNew ? B('Save', () => savePkg(null), 'Emphasized', 'id="isPkSave"') + B('Cancel', () => { IS.ui.newPkg = null; IS.ui.newTab = null; go(H('design', 'integrations')); }, 'Transparent', 'id="isPkCancel"')
      : edit ? B('Save', () => savePkg(p), 'Emphasized', 'id="isPkSave"') + B('Cancel', () => { IS.ui.pkgEdit = null; IS.ui.pkgW = null; render(); }, 'Transparent', 'id="isPkCancel"') + B('Delete Package', () => deletePkg(p), 'Transparent', 'id="isPkDelete"')
      : (dev ? B('Edit', () => { IS.ui.pkgEdit = p.id; IS.ui.pkgW = null; render(); }, 'Emphasized', 'id="isPkEdit"') : '') + `<ui5-button design="Transparent" icon="overflow" id="isPkMore" data-cb="${cb(el => showMenu(el, [{ label: 'Export', icon: 'download', fn: () => exportPkg(p) }, { label: 'Save as version', icon: 'save', disabled: !dev, fn: () => pkgVersion(p) }, { label: 'Delete', icon: 'delete', disabled: !dev, fn: () => deletePkg(p) }]))}"></ui5-button>`;
    if (!isNew) IS.recent('Package', p.name, H('design', 'integrations', p.id));
    return { title: isNew ? 'New Package' : p.name, html: `<div class="is-page">${objHead([['Integrations and APIs', H('design', 'integrations')], ...(isNew ? [['New Package', null]] : [])], isNew ? (w.name || 'New Package') : p.name, 'product', acts, isNew ? '' : esc(p.desc))}
      ${tabBar([['header', 'Header'], ['overview', 'Overview'], ['artifacts', `Artifacts${isNew ? '' : ` (${p.arts.length})`}`], ['documents', `Documents${isNew ? '' : ` (${w.docs.length})`}`], ['tags', 'Tags']], tab, k => { readPkg(w); setTab(k); }, 'isPkTabs')}
      <div class="is-card">${body}</div></div>`,
      after: () => { wireRows(); wireQ(); const nm = $('[data-pf="name"]'); if (nm && isNew) nm.addEventListener('input', () => { const h1 = $('.is-oht h1'); if (h1) h1.textContent = nm.value || 'New Package'; const t = $('[data-pf="tech"]'); if (t && !t._manual) t.value = techOf(nm.value); }); const t = $('[data-pf="tech"]'); if (t) t.addEventListener('input', () => { t._manual = true; }); } };
  }
  IS.pkgEditor = pkgEditor;
  const fld = (label, k, val, editable, req, hint) => `<div class="is-fr"><ui5-label ${req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${editable ? `<ui5-input data-pf="${k}" value="${esc(val)}"></ui5-input>` : `<span>${esc(val || '')}</span>`}${hint && editable ? `<ui5-icon name="hint" class="is-hint" title="${esc(hint)}"></ui5-icon>` : ''}</div>`;
  const fmtOverview = t => t.split('\n').map(l => l.startsWith('- ') ? `<li>${linkify(esc(l.slice(2)))}</li>` : `<p>${linkify(esc(l))}</p>`).join('').replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`);
  const linkify = s => s.replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank">${u}</a>`);
  function readPkg(w) { $$('[data-pf]').forEach(el => { w[el.dataset.pf] = el.value; }); $$('[data-tag]').forEach(el => { const k = el.dataset.tag; w.tags[k] = el.tagName === 'UI5-MULTI-COMBOBOX' ? [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.getAttribute('text')) : el.value; }); }
  function savePkg(p) {
    const w = p ? IS.ui.pkgW || JSON.parse(JSON.stringify(p)) : IS.ui.newPkg; readPkg(w);
    if (!w.name.trim()) return toast('Enter a name for the package');
    if (!w.tech.trim()) w.tech = techOf(w.name);
    if (!/^[A-Za-z0-9_.]+$/.test(w.tech)) return toast('The technical name can contain only letters, numbers, dots and underscores');
    if (!w.desc.trim()) return toast('Enter a short description');
    const tagErr = IS.pkgTagCheck ? IS.pkgTagCheck(w) : ''; if (tagErr) return toast(tagErr);
    if (!p) { if (pkgs().some(x => x.tech === w.tech)) return toast('A package with this technical name already exists'); pkgs().push(w); IS.ui.newPkg = null; IS.ui.newTab = null; commit('Package saved'); go(H('design', 'integrations', w.id, 'artifacts')); return; }
    Object.assign(p, { name: w.name, desc: w.desc, version: w.version, vendor: w.vendor, overview: w.overview, docs: w.docs, tags: w.tags }); touch(p);
    IS.ui.pkgEdit = null; IS.ui.pkgW = null; commit('Package saved');
  }
  function deletePkg(p) {
    const dep = p.arts.filter(a => a.rt);
    form({ title: 'Delete Package', size: 'sm', html: `<p>Do you want to delete the package <b>${esc(p.name)}</b> with ${plural(p.arts.length, 'artifact')}? You can't recover the package and its content after you delete it.</p>${dep.length ? `<ui5-message-strip design="Critical" hide-close-button>${plural(dep.length, 'artifact')} of this package ${dep.length === 1 ? 'is' : 'are'} deployed. Deleting the package doesn't undeploy them; undeploy them in Monitor › Manage Integration Content.</ui5-message-strip>` : ''}`,
      fields: [{ name: 'ok', label: 'I understand that the package and its content are deleted permanently.', type: 'checkbox' }], submit: 'Delete', danger: true,
      onSubmit: v => { if (!v.ok) return 'Confirm that you want to delete the package permanently.'; IS.st().pkgs = pkgs().filter(x => x !== p); IS.st().recent = IS.st().recent.filter(r => !r.href.includes(p.id)); IS.ui.pkgEdit = null; commit('Package deleted'); go(H('design', 'integrations')); } });
  }
  function exportPkg(p) {
    const data = JSON.stringify({ kind: 'IntegrationPackage', exported: now(), pkg: Object.assign({}, p, { arts: p.arts.map(a => Object.assign({}, a, { rt: null, _pkg: undefined })) }) }, null, 2);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = p.tech + '.json'; a.click(); toast('Package exported');
  }
  function pkgVersion(p) {
    form({ title: 'Save as Version', size: 'sm', intro: 'Saves a version of every artifact in the package that has a draft.', fields: [{ name: 'v', label: 'Version', value: bump(p.version), req: true, validate: x => /^\d+\.\d+\.\d+$/.test(x) ? '' : 'Use the format major.minor.micro, for example 1.0.1' }, { name: 'c', label: 'Comment', type: 'textarea', rows: 2 }], submit: 'OK',
      onSubmit: v => { p.version = v.v; p.arts.filter(a => a.draft || !a.versions.length).forEach(a => { a.version = v.v; a.versions.push({ v: v.v, at: now(), by: IS.me(), comment: v.c, model: JSON.parse(JSON.stringify(a.model || a.data || null)) }); a.draft = false; }); touch(p); commit(`Package version ${v.v} saved`); } });
  }
  const bump = v => { const x = String(v || '1.0.0').split('.').map(n => +n || 0); while (x.length < 3) x.push(0); x[2]++; return x.join('.'); };
  IS.bump = bump;

  /* ---------- Artifacts tab ---------- */
  function artifactsTab(p, edit) {
    if (!p) return `<div class="is-empty">Save the package first. Then add integration flows and other artifacts on this tab.</div>`;
    const dev = IS.canDesign(); const q = (IS.ui.q.art || '').toLowerCase(); const grp = IS.ui.artGroup;
    const rows = p.arts.filter(a => !q || (a.name + ' ' + a.desc).toLowerCase().includes(q));
    const canAdd = edit && p.mode === 'Editable';
    const row = a => { const href = H('design', 'integrations', p.id, 'art', a.id); return `<tr class="is-row" data-href="${href}" data-art="${esc(a.aid)}"><td><div class="is-an">${I(TYPES[a.type][1])}<div><b>${esc(a.name)}</b><div class="muted small">${esc(a.desc || '')}</div></div></div></td><td>${TYPES[a.type][0]}</td><td><a class="is-ver" data-cb="${cb(() => versionHistory(p, a))}">${a.draft ? 'Draft' : esc(a.version)}</a></td><td>${esc(a.changedBy)}</td><td>${fmtDate(a.changed)}</td><td>${a.rt ? `<ui5-tag design="${a.rt.status === 'Started' ? 'Positive' : a.rt.status === 'Error' ? 'Negative' : 'Information'}">${esc(a.rt.status)}</ui5-tag>` : '<span class="muted">Not deployed</span>'}</td>
      <td class="is-ra"><ui5-button design="Transparent" icon="overflow" class="is-artmore" tooltip="Actions" data-cb="${cb(el => artMenu(el, p, a, edit))}"></ui5-button></td></tr>`; };
    const body = grp ? Object.keys(TYPES).filter(t => rows.some(a => a.type === t)).map(t => `<tr class="is-grp"><td colspan="7">${TYPES[t][0]} (${rows.filter(a => a.type === t).length})</td></tr>${rows.filter(a => a.type === t).map(row).join('')}`).join('') : rows.map(row).join('');
    return `${p.mode !== 'Editable' ? `<ui5-message-strip hide-close-button design="Information">This package is <b>${esc(p.mode)}</b>. You can configure and deploy its integration flows, but not change them.</ui5-message-strip>` : !edit && dev ? '<ui5-message-strip hide-close-button>Choose <b>Edit</b> to add or delete artifacts.</ui5-message-strip>' : ''}
      <div class="is-ctb"><h3>Artifacts (${rows.length})</h3><span class="grow"></span><ui5-input class="is-search" placeholder="Search" value="${esc(IS.ui.q.art || '')}" show-clear-icon data-q="art" id="isArtQ"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <ui5-button design="Transparent" ${canAdd ? '' : 'disabled'} id="isArtAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, addMenu(p)))}">Add</ui5-button>
        <ui5-toggle-button design="Transparent" icon="group-2" tooltip="Group by type" id="isArtGroup" ${grp ? 'pressed' : ''} data-cb="${cb(() => { IS.ui.artGroup = !grp; render(); })}"></ui5-toggle-button></div>
      <table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Version</th><th>Modified By</th><th>Modified On</th><th>Runtime Status</th><th></th></tr>${body || `<tr><td colspan="7" class="is-empty">${p.arts.length ? 'No artifacts match the search.' : 'No artifacts yet. Choose Edit, then Add.'}</td></tr>`}</table>`;
  }
  // the entries of Add in SAP's order; the wizards of MCP servers and APIs add theirs with IS.addMore
  const ADD_ORDER = ['MCP Server', 'Value Mapping', 'API', 'Integration Flow', 'Script Collection'];
  const addMenu = p => [{ label: 'Value Mapping', icon: 'combine', fn: () => addSimple(p, 'ValueMapping') }, { label: 'Integration Flow', icon: 'process', fn: () => addIflow(p) }, { label: 'Script Collection', icon: 'syntax', fn: () => addSimple(p, 'ScriptCollection') }].concat((IS.addMore || []).map(f => f(p))).sort((x, y) => ADD_ORDER.indexOf(x.label) - ADD_ORDER.indexOf(y.label));
  const isGw = a => a.type === 'API' || a.type === 'MCPServer'; // artifacts of the Integration Cell (is-mcp*.js)
  const nameCheckOf = a => (a.type === 'MCPServer' ? IS.mcp.mcpNameErr : IS.nameCheck);
  function artMenu(el, p, a, edit) {
    const dev = IS.canDesign(); const editable = p.mode === 'Editable';
    const items = [];
    if (a.type === 'IntegrationFlow' || isGw(a)) items.push({ label: 'Configure', icon: 'action-settings', disabled: !dev, fn: () => IS.configure(p, a) });
    items.push({ label: 'Deploy', icon: 'paper-plane', disabled: !dev, fn: () => IS.deploy(p, a) });
    items.push({ label: 'Download', icon: 'download', fn: () => downloadArt(a) });
    items.push({ label: 'View metadata', icon: 'hint', fn: () => metadata(p, a) });
    items.push({ label: 'Copy', icon: 'copy', disabled: !dev, fn: () => copyArt(p, a) });
    items.push({ label: 'Delete', icon: 'delete', disabled: !(dev && edit && editable), fn: () => deleteArt(p, a) });
    showMenu(el, items);
  }
  function addIflow(p) {
    form({ title: 'Add Integration Flow', size: 'wide', cls: 'is-addif',
      fields: [{ name: 'how', type: 'radio', value: 'create', options: [{ v: 'create', l: 'Create' }, { v: 'upload', l: 'Upload' }] },
        { name: 'file', label: 'File', type: 'file', accept: '.json,.zip', req: true, show: v => v.how === 'upload', hint: 'An integration flow you downloaded before (JSON in this dummy; a real tenant uses .zip archives).' },
        { name: 'name', label: 'Name', req: true, validate: IS.nameCheck },
        { name: 'aid', label: 'ID', req: true, hint: 'Unique across the tenant. Filled from the name; spaces become underscores.', validate: x => /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(x) ? (IS.allArts().some(a => a.aid === x) ? 'An artifact with this ID already exists in the tenant' : '') : 'The ID can contain letters, numbers, underscores, dots and hyphens' },
        { name: 'profile', label: 'Runtime Profile', type: 'select', placeholder: false, value: IS.defaultProfile ? IS.defaultProfile() : 'Cloud Integration', options: IS.runtimeProfiles ? IS.runtimeProfiles() : ['Cloud Integration', 'Edge Integration Cell'], show: v => v.how === 'create', hint: 'The target runtime. It decides which adapters and steps the editor offers. Tenant administrators enable profiles and set the default in Settings › Integrations.' },
        { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'snd', label: 'Sender', placeholder: 'SAP S/4HANA, SAP SuccessFactors, …', show: v => v.how === 'create', hint: 'Sender systems. Separate several with commas.' },
        { name: 'rcv', label: 'Receiver', placeholder: 'SAP S/4HANA, Salesforce, …', show: v => v.how === 'create', hint: 'Receiver systems. Separate several with commas.' },
        { name: 'open', type: 'html', html: '' }],
      live: (v, k) => k === 'name' && !v._aidManual ? { aid: idOf(v.name) } : (k === 'aid' ? (v._aidManual = true, {}) : {}),
      onChange: (v, k) => { if (k === 'file' && v.file) { try { const o = JSON.parse(v.file); if (o.art) { v.name = v.name || o.art.name; v.aid = v.aid || idOf(o.art.name); } } catch (e) { /* checked on submit */ } } },
      submit: 'Add and Open in Editor',
      onSubmit: v => {
        let model = IS.tplModel('empty', v.name);
        if (v.how === 'upload') { let o; try { o = JSON.parse(v.file); } catch (e) { return 'The file is not a valid integration flow.'; } if (!o.art || !o.art.model) return 'The file is not a valid integration flow.'; model = o.art.model; }
        const a = newArt(p, { name: v.name, aid: v.aid, desc: v.desc, profile: v.profile || 'Cloud Integration', senders: (v.snd || '').split(',').map(x => x.trim()).filter(Boolean), receivers: (v.rcv || '').split(',').map(x => x.trim()).filter(Boolean) });
        a.model = model; touch(p, a); commit('Integration flow added'); go(H('design', 'integrations', p.id, 'art', a.id));
      } });
  }
  function addSimple(p, type) {
    form({ title: 'Add ' + TYPES[type][0], size: '', fields: [{ name: 'name', label: 'Name', req: true, validate: IS.nameCheck }, { name: 'aid', label: 'ID', req: true, validate: x => IS.allArts().some(a => a.aid === x) ? 'An artifact with this ID already exists in the tenant' : '' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 }],
      live: (v, k) => k === 'name' ? { aid: idOf(v.name) } : {}, submit: 'Add and Open in Editor',
      onSubmit: v => { const a = newArt(p, { name: v.name, aid: v.aid, desc: v.desc, type }); a.data = type === 'ValueMapping' ? { pairs: [] } : { scripts: [] }; touch(p, a); commit(TYPES[type][0] + ' added'); go(H('design', 'integrations', p.id, 'art', a.id)); } });
  }
  function metadata(p, a) {
    const edit = IS.canDesign() && p.mode === 'Editable';
    form({ title: TYPES[a.type][0] + ' Details', size: '', fields: [{ name: 'name', label: 'Name', value: a.name, req: true, validate: nameCheckOf(a) }, { name: 'aid', label: 'ID', type: 'readonly', value: a.aid }, { name: 'ver', label: 'Version', type: 'readonly', value: a.draft ? `Draft (based on ${a.version})` : a.version }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3, value: a.desc },
      ...(a.type === 'IntegrationFlow' ? [{ name: 'snd', label: 'Sender', value: (a.senders || []).join(', ') }, { name: 'rcv', label: 'Receiver', value: (a.receivers || []).join(', ') }, { name: 'prof', label: 'Runtime Profile', type: 'readonly', value: IS.profOf ? IS.profOf(a) : a.profile || 'Cloud Integration' }] : []),
      { name: 'cr', label: 'Created', type: 'readonly', value: `${a.by} · ${fmtDate(a.created)}` }, { name: 'ch', label: 'Modified', type: 'readonly', value: `${a.changedBy} · ${fmtDate(a.changed)}` }],
      submit: edit ? 'Save' : 'Close', onSubmit: v => { if (!edit) return; a.name = v.name; a.desc = v.desc; if (a.type === 'IntegrationFlow') { a.senders = v.snd.split(',').map(x => x.trim()).filter(Boolean); a.receivers = v.rcv.split(',').map(x => x.trim()).filter(Boolean); } touch(p, a); commit('Metadata saved'); } });
  }
  function copyArt(p, a) {
    form({ title: 'Copy ' + TYPES[a.type][0], size: '', fields: [{ name: 'name', label: 'Name', value: a.name + '_copy', req: true, validate: nameCheckOf(a) }, { name: 'aid', label: 'ID', value: a.aid + '_copy', req: true, validate: x => IS.allArts().some(z => z.aid === x) ? 'An artifact with this ID already exists in the tenant' : '' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: a.desc },
      { name: 'pkg', label: 'Target Package', type: 'select', placeholder: false, value: pkgs().find(x => x === p && x.mode === 'Editable') ? p.id : (pkgs().find(x => x.mode === 'Editable') || {}).id, options: pkgs().filter(x => x.mode === 'Editable').map(x => ({ v: x.id, l: x.name })), hint: 'Only editable packages can receive copies.' }],
      live: (v, k) => k === 'name' ? { aid: idOf(v.name) } : {}, submit: 'Copy',
      onSubmit: v => { const t = IS.pkg(v.pkg); if (!t) return 'Select a target package. Create an editable package first if there is none.'; const c = newArt(t, { name: v.name, aid: v.aid, desc: v.desc, type: a.type, senders: a.senders, receivers: a.receivers, profile: a.profile }); c.model = JSON.parse(JSON.stringify(a.model || null)); c.data = JSON.parse(JSON.stringify(a.data || null)); touch(t, c); commit(`Copied to ${t.name}`); } });
  }
  function deleteArt(p, a) {
    if (isGw(a)) { IS.mcp.deleteArt(p, a); return; }
    confirmDlg('Delete', `Do you want to delete the ${TYPES[a.type][0].toLowerCase()} <b>${esc(a.name)}</b>?${a.rt ? ' It stays deployed until you undeploy it in Monitor › Manage Integration Content.' : ''}`, () => { p.arts = p.arts.filter(x => x !== a); IS.st().recent = IS.st().recent.filter(r => !r.href.endsWith(a.id)); touch(p); commit('Artifact deleted'); }, 'Delete', true);
  }
  function downloadArt(a) {
    const go2 = mode => { const data = JSON.stringify({ kind: 'Artifact', mode, art: { name: a.name, aid: a.aid, type: a.type, desc: a.desc, model: mode === 'merged' && a.model ? IS.mergeExt(a) : a.model, data: a.data } }, null, 2); const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); l.download = a.aid + '.json'; l.click(); toast('Download started'); };
    if (a.type === 'IntegrationFlow' && Object.keys(a.ext || {}).length) form({ title: 'Download', size: 'sm', fields: [{ name: 'm', type: 'radio', value: 'default', options: [{ v: 'default', l: 'Default Values Only', d: 'Downloads the integration flow with default values only.' }, { v: 'merged', l: 'Merged Configured and Default Values', d: 'Configured values replace the defaults and become the new defaults.' }] }], submit: 'Download', onSubmit: v => go2(v.m) });
    else go2('default');
  }
  function versionHistory(p, a) {
    const dev = IS.canDesign() && p.mode === 'Editable';
    const rows = a.versions.slice().reverse();
    const { close } = dialogShell('Version History', 'wide');
    const d = $$('ui5-dialog').pop();
    d.innerHTML = `<div class="dlg-content"><table class="is-tbl"><tr><th>Version</th><th>Comment</th><th>Created By</th><th>Created On</th><th></th></tr>${a.draft ? `<tr><td><b>Draft</b></td><td class="muted">Unsaved changes on top of ${esc(a.version)}</td><td>${esc(a.changedBy)}</td><td>${fmtDate(a.changed)}</td><td></td></tr>` : ''}${rows.map((v, i) => `<tr><td><b>${esc(v.v)}</b>${!a.draft && i === 0 ? ' <ui5-tag design="Positive">Latest</ui5-tag>' : ''}</td><td>${esc(v.comment || '')}</td><td>${esc(v.by)}</td><td>${fmtDate(v.at)}</td><td>${dev && (a.draft || i > 0) ? `<ui5-button design="Transparent" class="is-revert" data-v="${esc(v.v)}">Revert</ui5-button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No versions saved yet. Use Save as version in the editor.</td></tr>'}</table></div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="isVhClose">Close</ui5-button></div>`;
    $('#isVhClose', d).addEventListener('click', close);
    $$('.is-revert', d).forEach(b => b.addEventListener('click', () => { const v = a.versions.find(x => x.v === b.dataset.v); close(); confirmDlg('Revert', `Make version ${esc(v.v)} the latest version? ${a.draft ? 'Your draft is discarded.' : ''}`, () => { if (a.model !== undefined && v.model) a.model = JSON.parse(JSON.stringify(v.model)); if (a.data !== undefined && v.model) a.data = JSON.parse(JSON.stringify(v.model)); a.version = v.v; a.draft = false; if (IS.ui.artEdit === a.id) { IS.ui.artEdit = null; IS.ui.artW = null; } touch(p, a); commit(`Reverted to version ${v.v}`); }, 'Revert'); }));
  }
  IS.versionHistory = versionHistory;

  /* ---------- Documents and Tags ---------- */
  function docsTab(w, edit) {
    return `<div class="is-ctb"><h3>Documents (${w.docs.length})</h3><span class="grow"></span>${edit ? `<ui5-button design="Transparent" id="isDocAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'File', icon: 'document', fn: () => addDoc(w, 'file') }, { label: 'URL', icon: 'chain-link', fn: () => addDoc(w, 'url') }]))}">Add</ui5-button>` : ''}</div>
      <table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Description</th><th>Added</th>${edit ? '<th></th>' : ''}</tr>${w.docs.map((d, i) => `<tr><td>${d.type === 'URL' ? `<a href="${esc(d.url)}" target="_blank">${esc(d.name)}</a>` : `<a data-cb="${cb(() => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([d.content || ''])); l.download = d.name; l.click(); })}">${esc(d.name)}</a>`}</td><td>${esc(d.type)}</td><td>${esc(d.desc || '')}</td><td>${fmtDate(d.at)}</td>${edit ? `<td><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { w.docs.splice(i, 1); render(); })}"></ui5-button></td>` : ''}</tr>`).join('') || `<tr><td colspan="5" class="is-empty">No documents. ${edit ? 'Choose Add to upload a file or add a URL.' : ''}</td></tr>`}</table>`;
  }
  function addDoc(w, kind) {
    form({ title: kind === 'url' ? 'Add URL' : 'Upload File', size: '', fields: kind === 'url' ? [{ name: 'name', label: 'Name', req: true }, { name: 'url', label: 'URL', req: true, validate: x => /^https?:\/\//.test(x) ? '' : 'Enter a URL that starts with http:// or https://' }, { name: 'desc', label: 'Description' }] : [{ name: 'f', label: 'File', type: 'file', req: true }, { name: 'desc', label: 'Description' }],
      submit: 'Add', onSubmit: v => { w.docs.push(kind === 'url' ? { name: v.name, type: 'URL', url: v.url, desc: v.desc, at: now() } : { name: v.f__name, type: (v.f__name.split('.').pop() || 'File').toUpperCase(), content: String(v.f).slice(0, 20000), desc: v.desc, at: now() }); render(); } });
  }
  function tagsTab(w, edit) {
    const mc = (k, label, opts) => `<div class="is-fr"><ui5-label show-colon>${label}</ui5-label>${edit ? `<ui5-multi-combobox data-tag="${k}" placeholder="Select">${opts.map(o => `<ui5-mcb-item text="${esc(o)}" ${(w.tags[k] || []).includes(o) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>` : `<span>${esc((w.tags[k] || []).join(', ') || '-')}</span>`}</div>`;
    const products = [...new Set(['SAP S/4HANA', 'SAP S/4HANA Cloud', 'SAP SuccessFactors Employee Central', 'SAP Ariba', 'SAP Concur', 'SAP Commerce Cloud', 'SAP Field Service Management', 'SAP Integration Suite', ...(w.tags.product || [])])];
    return `<div class="is-form" id="isPkTags"><div class="is-fr"><ui5-label show-colon>Keywords</ui5-label>${edit ? `<ui5-input data-tag="keywords" value="${esc(w.tags.keywords || '')}" placeholder="Comma-separated keywords"></ui5-input>` : `<span>${esc(w.tags.keywords || '-')}</span>`}</div>
      ${mc('product', 'Product', products)}${mc('country', 'Country/Region', IS.TAGS.country)}${mc('industry', 'Industry', IS.TAGS.industry)}${mc('lob', 'Line of Business', IS.TAGS.lob)}${IS.customTagFields ? IS.customTagFields(w, edit) : ''}</div>`;
  }

  /* ---------- value mapping and script collection editors ---------- */
  IS.artPage = (p, id, ctx) => {
    const a = p.arts.find(x => x.id === id); if (!a) return `<div class="is-pad">${illus('NoData', 'Artifact not found', 'It may have been deleted.')}</div>`;
    IS.recent(TYPES[a.type][0], a.name, H('design', 'integrations', p.id, 'art', a.id));
    if (a.type === 'IntegrationFlow') return IS.iflowPage(p, a, ctx);
    if (IS.artPages && IS.artPages[a.type]) return IS.artPages[a.type](p, a, ctx);
    if (a.type === 'ValueMapping') return vmPage(p, a);
    return scPage(p, a);
  };
  const artActs = (p, a, extraView) => { const dev = IS.canDesign(); const editing = IS.ui.artEdit === a.id; const editable = p.mode === 'Editable';
    return editing ? B('Save', () => saveArt(p, a, false), 'Emphasized', 'id="isArtSave"') + B('Save as version', () => saveArt(p, a, true), 'Transparent', 'id="isArtSaveV"') + B('Cancel', () => { IS.ui.artEdit = null; IS.ui.artW = null; render(); }, 'Transparent', 'id="isArtCancel"')
      : (dev && editable ? B('Edit', () => { IS.ui.artEdit = a.id; IS.ui.artW = JSON.parse(JSON.stringify(a.data)); render(); }, 'Emphasized', 'id="isArtEdit"') : '') + (dev ? B('Deploy', () => IS.deploy(p, a), 'Transparent', 'id="isArtDeploy"') : '') + (extraView || ''); };
  function saveArt(p, a, asVersion) {
    const fin = (v, c) => { a.data = IS.ui.artW; IS.ui.artEdit = null; IS.ui.artW = null; if (v) { a.version = v; a.versions.push({ v, at: now(), by: IS.me(), comment: c, model: JSON.parse(JSON.stringify(a.data)) }); a.draft = false; } else a.draft = true; touch(p, a); commit(v ? `Version ${v} saved` : 'Saved'); };
    if (asVersion) form({ title: 'Save as Version', size: 'sm', fields: [{ name: 'v', label: 'Version', value: bump(a.version), req: true, validate: x => /^\d+\.\d+\.\d+$/.test(x) ? (a.versions.some(z => z.v === x) ? 'This version already exists' : '') : 'Use the format major.minor.micro' }, { name: 'c', label: 'Comment', type: 'textarea', rows: 2 }], submit: 'OK', onSubmit: v => fin(v.v, v.c) });
    else fin(null);
  }
  IS.verLink = (p, a) => `<a class="is-ver" id="isVerLink" data-cb="${cb(() => versionHistory(p, a))}">${a.draft ? 'Draft' : 'Version ' + esc(a.version)}</a>${a.rt ? ` · <ui5-tag design="${a.rt.status === 'Started' ? 'Positive' : a.rt.status === 'Error' ? 'Negative' : 'Information'}" id="isRtTag">${esc(a.rt.status === 'Started' ? 'Deployed' : a.rt.status)}</ui5-tag>` : ''}`;
  function vmPage(p, a) {
    const editing = IS.ui.artEdit === a.id; const d = editing ? IS.ui.artW : a.data; const sel = IS.ui.vmSel = d.pairs[IS.ui.vmSel] ? IS.ui.vmSel : 0; const pr = d.pairs[sel];
    const html = `<div class="is-page">${objHead([['Integrations and APIs', H('design', 'integrations')], [p.name, H('design', 'integrations', p.id, 'artifacts')]], a.name, 'combine', artActs(p, a), IS.verLink(p, a))}
      <div class="is-card is-vm">${learn('A <b>value mapping</b> maps values between two representations of the same object, for example country codes in system A and system B. Each group is an <b>agency/identifier</b> pair for both sides. Integration flows read it with the value mapping function in a message mapping.', 'docs')}
        <div class="is-vml"><div class="is-ctb"><h3>Value Mapping Groups (${d.pairs.length})</h3><span class="grow"></span>${editing ? `<ui5-button design="Transparent" icon="add" id="isVmAddPair" tooltip="Add" data-cb="${cb(() => form({ title: 'Add Agency and Identifier', size: 'wide', fields: [{ name: 'sa', label: 'Source Agency', req: true }, { name: 'si', label: 'Source Identifier', req: true }, { name: 'ta', label: 'Target Agency', req: true }, { name: 'ti', label: 'Target Identifier', req: true }], submit: 'Add', onSubmit: v => { if (d.pairs.some(x => x.sa === v.sa && x.si === v.si && x.ta === v.ta && x.ti === v.ti)) return 'This agency/identifier pair already exists.'; d.pairs.push({ sa: v.sa, si: v.si, ta: v.ta, ti: v.ti, vals: [] }); IS.ui.vmSel = d.pairs.length - 1; render(); } }))}"></ui5-button>` : ''}</div>
          ${d.pairs.map((x, i) => `<a class="is-vmp ${i === sel ? 'on' : ''}" data-cb="${cb(() => { IS.ui.vmSel = i; render(); })}"><b>${esc(x.sa)}:${esc(x.si)}</b><span>${esc(x.ta)}:${esc(x.ti)}</span>${editing ? `<ui5-icon name="delete" class="is-vmdel" data-cb="${cb(() => { d.pairs.splice(i, 1); render(); })}"></ui5-icon>` : ''}</a>`).join('') || '<div class="is-empty">No groups yet.</div>'}</div>
        <div class="is-vmr">${pr ? `<div class="is-ctb"><h3>Values (${pr.vals.length})</h3><span class="grow"></span>${editing ? `<ui5-button design="Transparent" id="isVmAddVal" data-cb="${cb(() => { pr.vals.push({ s: '', t: '' }); render(); })}">Add</ui5-button>` : ''}</div>
          <table class="is-tbl"><tr><th>${esc(pr.sa)}:${esc(pr.si)}</th><th>${esc(pr.ta)}:${esc(pr.ti)}</th>${editing ? '<th></th>' : ''}</tr>${pr.vals.map((v, i) => editing ? `<tr><td><ui5-input value="${esc(v.s)}" class="is-vmv" data-i="${i}" data-k="s"></ui5-input></td><td><ui5-input value="${esc(v.t)}" class="is-vmv" data-i="${i}" data-k="t"></ui5-input></td><td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { pr.vals.splice(i, 1); render(); })}"></ui5-button></td></tr>` : `<tr><td>${esc(v.s)}</td><td>${esc(v.t)}</td></tr>`).join('') || `<tr><td colspan="3" class="is-empty">No values. ${editing ? 'Choose Add.' : ''}</td></tr>`}</table>` : '<div class="is-empty">Add an agency/identifier group to maintain values.</div>'}</div></div></div>`;
    return { title: a.name, html, after: () => $$('.is-vmv').forEach(el => el.addEventListener('input', () => { pr.vals[+el.dataset.i][el.dataset.k] = el.value; })) };
  }
  const GROOVY = 'import com.sap.gateway.ip.core.customdev.util.Message;\nimport java.util.HashMap;\n\ndef Message processData(Message message) {\n    // Body\n    def body = message.getBody(java.lang.String);\n    // Headers\n    def headers = message.getHeaders();\n    // Properties\n    def properties = message.getProperties();\n    message.setProperty("processed", "true");\n    return message;\n}\n';
  const JSCODE = 'importClass(com.sap.gateway.ip.core.customdev.util.Message);\nimportClass(java.util.HashMap);\n\nfunction processData(message) {\n    var body = message.getBody(java.lang.String);\n    message.setProperty("processed", "true");\n    return message;\n}\n';
  IS.SCRIPT_TPL = { groovy: GROOVY, js: JSCODE };
  function scPage(p, a) {
    const editing = IS.ui.artEdit === a.id; const d = editing ? IS.ui.artW : a.data; const sel = IS.ui.scSel = d.scripts[IS.ui.scSel] ? IS.ui.scSel : 0; const s = d.scripts[sel];
    const html = `<div class="is-page">${objHead([['Integrations and APIs', H('design', 'integrations')], [p.name, H('design', 'integrations', p.id, 'artifacts')]], a.name, 'syntax', artActs(p, a), IS.verLink(p, a))}
      <div class="is-card is-vm">${learn('A <b>script collection</b> holds Groovy and JavaScript files that several integration flows can reuse. In a Script step, choose the script from <b>Global Resources</b> to reference it.', 'docs')}
        <div class="is-vml"><div class="is-ctb"><h3>Scripts (${d.scripts.length})</h3><span class="grow"></span>${editing ? `<ui5-button design="Transparent" id="isScAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Groovy Script', fn: () => addScript(d, 'groovy') }, { label: 'JavaScript', fn: () => addScript(d, 'js') }, { label: 'Upload', icon: 'upload', fn: () => uploadScript(d) }]))}">Add</ui5-button>` : ''}</div>
          ${d.scripts.map((x, i) => `<a class="is-vmp ${i === sel ? 'on' : ''}" data-cb="${cb(() => { IS.ui.scSel = i; render(); })}"><b>${esc(x.name)}</b><span>${x.name.endsWith('.js') ? 'JavaScript' : 'Groovy'}</span>${editing ? `<ui5-icon name="delete" class="is-vmdel" data-cb="${cb(() => { d.scripts.splice(i, 1); render(); })}"></ui5-icon>` : ''}</a>`).join('') || '<div class="is-empty">No scripts yet.</div>'}</div>
        <div class="is-vmr">${s ? `<h3>${esc(s.name)}</h3><ui5-textarea id="isScCode" class="mono is-code" rows="18" ${editing ? '' : 'readonly'} value="${esc(s.code)}"></ui5-textarea>` : '<div class="is-empty">Add a script to edit it.</div>'}</div></div></div>`;
    return { title: a.name, html, after: () => { const t = $('#isScCode'); if (t && s) t.addEventListener('input', () => { s.code = t.value; }); } };
  }
  function addScript(d, kind) { form({ title: kind === 'js' ? 'Create JavaScript' : 'Create Groovy Script', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true, value: kind === 'js' ? 'script1.js' : 'script1.groovy', validate: x => !new RegExp(kind === 'js' ? '\\.js$' : '\\.(groovy|gsh)$').test(x) ? `The name must end with ${kind === 'js' ? '.js' : '.groovy or .gsh'}` : d.scripts.some(s => s.name === x) ? 'A script with this name already exists' : '' }], submit: 'Create', onSubmit: v => { d.scripts.push({ name: v.n, code: IS.SCRIPT_TPL[kind] }); IS.ui.scSel = d.scripts.length - 1; render(); } }); }
  function uploadScript(d) { form({ title: 'Upload Script', size: 'sm', fields: [{ name: 'f', label: 'File', type: 'file', accept: '.groovy,.gsh,.js', req: true }], submit: 'Upload', onSubmit: v => { if (!/\.(groovy|gsh|js)$/.test(v.f__name)) return 'Only .groovy, .gsh and .js files are supported.'; if (d.scripts.some(s => s.name === v.f__name)) return 'A script with this name already exists.'; d.scripts.push({ name: v.f__name, code: v.f }); IS.ui.scSel = d.scripts.length - 1; render(); } }); }
})();
