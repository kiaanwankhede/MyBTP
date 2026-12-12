/* SAP Build Work Zone, standard edition (dummy): Site Manager. Rebuilt from SAP Help
   "SAP Build Work Zone, standard edition" (About the Site Manager, Create a Site, Site Settings, Subaccount Settings,
   Configure Apps, Assign Content to a Role, Design a Space and Page, Content Providers, Content Packages).
   Routes: #/workzone/sites · site-settings/<id>[/roles] · content[?tab=explorer] · content/<itemId> · channels · imports · settings[/<tab>]
   The site runtime is in wz-site.js (#/workzone/site/<id>). */
'use strict';
(function () {
  const WZ = window.WZ = { ui: { q: '', type: 'All', sort: 'name', edit: {}, ctab: {} } };
  const base = '#/workzone'; const H = p => `${base}/${p}`; WZ.H = H;
  const W = () => S.wz; WZ.W = W;
  const ico = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`;
  const TYPES = ['App', 'Catalog', 'Group', 'Role', 'Space', 'Page', 'Card', 'Shell Plugin'];
  WZ.TICON = { App: 'add-product', Catalog: 'course-book', Group: 'group-2', Role: 'role', Space: 'header', Page: 'document', Card: 'card', 'Shell Plugin': 'puzzle' };
  WZ.TCOL = { App: '#c0399f', Catalog: '#1a9898', Group: '#0f828f', Role: '#e76500', Space: '#7858ff', Page: '#256f3a', Card: '#0070f2', 'Shell Plugin': '#475e75' };
  const SYSTEMS = ['No System', 'ES5', 'S4HANA_MOCK', 'SuccessFactors'];
  const TECH = { 'URL': [['url', 'URL', true]], 'SAPUI5': [['comp', 'SAPUI5 Component ID', true], ['ui5url', 'App URL']], 'SAP GUI for HTML': [['tx', 'Transaction', true]], 'Web Dynpro ABAP': [['wda', 'Web Dynpro ABAP Application ID', true], ['wdc', 'Configuration ID']], 'WebClient UI': [['wc', 'WebClient Application ID', true]], 'Native iOS and Android': [['ios', 'iOS URL'], ['android', 'Android URL']] };
  const DEF_SET = { viewMode: 'Spaces and Pages - New Experience', tileSize: 'Responsive', ui5Latest: 'No', sourceSys: 'No', search: 'Yes', showHide: 'Yes', notif: 'Yes', allApps: 'No', finderWhere: 'User Actions Menu', editWhere: 'User Actions Menu', settingsWhere: 'User Actions Menu', menu: 'Top', langSel: 'Yes', langs: ['English', 'German'], fallback: 'English', mySpace: 'Yes', personal: 'Yes', themeSel: 'Yes', homeDisplay: 'Yes', support: 'No', stats: 'No', newShell: 'Yes', label: '', alt: '', themes: ['SAP Morning Horizon', 'SAP Evening Horizon', 'SAP High Contrast Black', 'SAP High Contrast White'], theme: 'SAP Morning Horizon' };
  WZ.DEF_SET = DEF_SET;

  /* ---------- data upgrade: content items get descriptions, spaces and pages exist, sites get settings ---------- */
  function ensure() {
    const w = W(); const normSites = () => w.sites.forEach(s => { if (!s.settings || !s.roles) { s.settings = Object.assign({}, DEF_SET, s.settings || {}); s.roles = s.roles || w.content.filter(c => c.type === 'Role').map(c => c.id); s.channels = s.channels || []; s.createdBy = s.createdBy || S.me.email; s.modified = s.modified || s.created; } });
    if (w.v === 2) { normSites(); return w; }
    w.content.forEach(c => {
      if (c.type === 'App') Object.assign(c, { desc: c.desc || c.sub || '', system: c.system || 'No System', tech: c.tech || (c.url ? 'URL' : 'SAPUI5'), openNew: false, params: c.params || [], addIntent: true, info: c.info || '', icon: (c.icon && /^[a-z-]+$/.test(c.icon)) ? c.icon : ({ c1: 'general-leave-request', c2: 'badge', c3: 'inbox' }[c.id] || 'product'), keywords: c.keywords || '', tile: c.tile || 'Static', semObj: c.semObj || 'App', action: c.action || 'display', comp: c.comp || '' });
      if (c.type === 'Role') { c.spaces = c.spaces || []; c.desc = c.desc || (c.everyone ? 'Content assigned to this role is visible to all users' : ''); c.rid = c.rid || (c.everyone ? 'sap_subaccount_everyone' : slug(c.title)); }
      if (!c.created) c.created = Date.now();
    });
    if (!w.content.some(c => c.type === 'Page')) {
      w.content.push({ id: 'pg1', type: 'Page', title: 'Overview', provider: 'Content Manager', desc: 'My daily work', sections: [{ id: 'sec1', title: 'Quick Access', show: true, cols: [{ items: w.content.filter(c => c.type === 'App').map(a => ({ k: 'app', id: a.id, size: 'Standard' })) }] }, { id: 'sec2', title: 'Insights', show: true, cols: [{ items: [{ k: 'card', id: 'cd1' }, { k: 'card', id: 'cd2' }] }] }] },
        { id: 'sp1', type: 'Space', title: 'Internal Sales', provider: 'Content Manager', desc: '', sort: 1, pages: ['pg1'] },
        { id: 'cd1', type: 'Card', title: 'Leave Overview', provider: 'Content Package: HR Cards', desc: 'Leave balance by type', cardType: 'Analytical', data: [['Annual', 18], ['Sick', 4], ['Special', 3]] },
        { id: 'cd2', type: 'Card', title: 'My Tasks', provider: 'Content Package: HR Cards', desc: 'Open approvals', cardType: 'List', data: [['Approve leave: Maria Anders', 'Due today'], ['Approve badge: Thomas Hardy', 'Due tomorrow'], ['Review expense report', 'Due Friday']] });
      const ev = w.content.find(c => c.type === 'Role' && c.everyone); if (ev) ev.spaces = ['sp1'];
    }
    w.sites.forEach(s => { s.settings = Object.assign({}, DEF_SET, s.settings || {}); s.roles = s.roles || w.content.filter(c => c.type === 'Role').map(c => c.id); s.channels = s.channels || []; s.createdBy = s.createdBy || S.me.email; s.modified = s.modified || s.created; });
    if (w.sites[0] && !w.sites.some(s => s.isDefault)) w.sites[0].isDefault = true;
    w.providers.forEach(p => { p.type = p.type || 'Content Provider'; p.items = p.items || (p.title === 'HTML5 Apps' ? [{ type: 'App', title: 'Manage Products', sub: 'Fiori elements list report', icon: 'product' }, { type: 'App', title: 'Bookshop Admin', sub: 'CAP sample', icon: 'course-book' }, { type: 'Role', title: 'Bookshop Manager' }] : [{ type: 'App', title: 'My Inbox', sub: 'Approvals', icon: 'inbox' }, { type: 'App', title: 'Process Workspace', sub: 'Start and monitor processes', icon: 'process' }, { type: 'Role', title: 'Process Participant' }]); });
    w.imports = w.imports || []; w.errlog = w.errlog || [{ t: Date.now() - 36e5, code: 404, msg: 'GET /sap/bc/ui5_ui5/ui2/ushell/shells/abap/FioriLaunchpad.html - destination S4HANA_MOCK not reachable', user: 'anonymous' }];
    w.cfg = w.cfg || { notifId: 'Email', creds: null, alias: [], headers: [], neo: false, ips: false };
    w.v = 2; save(); return w;
  }
  WZ.ensure = ensure;
  WZ.item = id => W().content.find(c => c.id === id);
  WZ.visibleApps = s => { const roles = W().content.filter(c => c.type === 'Role' && s.roles.includes(c.id)); return new Set(roles.flatMap(r => r.apps || [])); };

  /* ---------- Site Directory ---------- */
  function sites() {
    const u = WZ.ui; const q = u.q.toLowerCase();
    const list = W().sites.filter(s => !q || s.name.toLowerCase().includes(q)).sort((a, b) => u.sort === 'name' ? a.name.localeCompare(b.name) : (b.modified || 0) - (a.modified || 0));
    return `<div class="wz-head"><h1>Site Directory</h1><span class="grow"></span>${searchBox(u.q, v => { u.q = v; render(); }, 'Search')}
      <ui5-select class="wz-sort" data-chg="${cb(el => { u.sort = el.selectedOption.value; render(); })}"><ui5-option value="name" ${u.sort === 'name' ? 'selected' : ''}>Sort by: Name</ui5-option><ui5-option value="mod" ${u.sort === 'mod' ? 'selected' : ''}>Sort by: Last Modified</ui5-option></ui5-select>
      <ui5-button icon="upload" data-cb="${cb(importSite)}">Import Site</ui5-button><ui5-button design="Emphasized" id="wzCreateSite" data-cb="${cb(createSite)}">Create Site</ui5-button></div>
      ${learn('A <b>site</b> is what users open: a launchpad home with spaces, pages and app tiles. The <b>Site Directory</b> lists your sites; the default site opens at the subaccount’s Work Zone URL. Choose the gear on a tile for <b>Site Settings</b> (display, theme, languages) and <b>Role Assignments</b>.', 'help')}
      <div class="wz-sites">${list.map(s => `<div class="wz-site" data-site="${esc(s.id)}"><div class="wz-simg"><span>${esc(s.name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase())}</span>${s.isDefault ? '<ui5-tag design="Information" class="wz-def">Default</ui5-tag>' : ''}</div>
        <div class="wz-sbody"><b>${esc(s.name)}</b><span class="muted small">${esc(s.desc || 'No description')}</span><span class="small">Alias: ${esc(s.alias || '-')}</span><span class="small muted">Modified ${new Date(s.modified || s.created).toLocaleDateString()}</span></div>
        <div class="wz-sact"><ui5-button design="Transparent" icon="action" tooltip="Go to site" class="wzGo" data-cb="${cb(() => go(H('site/' + s.id)))}"></ui5-button><ui5-button design="Transparent" icon="settings" tooltip="Site Settings" class="wzSet" data-cb="${cb(() => go(H('site-settings/' + s.id)))}"></ui5-button>
        <ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Manage Site Alias', icon: 'chain-link', fn: () => aliasDlg(s) }, { label: 'Set as Default', icon: 'home', disabled: s.isDefault, fn: () => { W().sites.forEach(x => { x.isDefault = x === s; }); commit(`${s.name} is now the default site`); } }, { label: 'Export', icon: 'download', fn: () => exportSite(s) }, null, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Site', `Delete the site "${s.name}"? Its content items stay in the Content Manager.`, () => { W().sites.splice(W().sites.indexOf(s), 1); if (s.isDefault && W().sites[0]) W().sites[0].isDefault = true; commit('Site deleted'); }, 'Delete', true) }]))}"></ui5-button></div></div>`).join('')}
        <div class="wz-site wz-new" data-cb="${cb(createSite)}">${ico('add')}<b>Create Site</b></div></div>`;
  }
  function createSite() {
    form({ title: 'Create Site', size: 'sm', fields: [{ name: 'name', label: 'Site Name', req: true, value: 'My Site' }], submit: 'Create', onSubmit: v => {
      if (W().sites.some(s => s.name === v.name)) return 'A site with this name already exists';
      const s = { id: uid('site'), name: v.name, alias: '', desc: '', created: now(), modified: now(), createdBy: S.me.email, theme: 'Light', joule: false, settings: Object.assign({}, DEF_SET), roles: W().content.filter(c => c.type === 'Role' && c.everyone).map(c => c.id), channels: [] };
      W().sites.push(s); if (W().sites.length === 1) s.isDefault = true; save(); WZ.ui.edit[s.id] = true; go(H('site-settings/' + s.id)); toast('Site created. Configure its settings, then assign roles.');
    } });
  }
  function aliasDlg(s) { form({ title: 'Manage Site Alias', size: 'sm', fields: [{ name: 'a', label: 'Site Alias', value: s.alias, hint: 'Lowercase letters, numbers and hyphens. The site URL becomes …/site/<alias>.' }], onSubmit: v => { if (v.a && !/^[a-z0-9-]+$/.test(v.a)) return 'Use lowercase letters, numbers and hyphens only'; if (v.a && W().sites.some(x => x !== s && x.alias === v.a)) return 'This alias is already used'; s.alias = v.a; commit('Site alias saved'); } }); }
  function exportSite(s) { const blob = new Blob([JSON.stringify({ site: s, content: W().content }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${slug(s.name)}-site.json`; a.click(); toast('Site exported'); }
  function importSite() {
    form({ title: 'Import Site', size: 'sm', fields: [{ name: 'f', label: 'Site file (.zip or exported .json)', type: 'file', req: true }], submit: 'Import', onSubmit: v => {
      const name = String(v.f || 'Imported site').replace(/\.(zip|json)$/i, '').replace(/[-_]/g, ' ');
      const s = { id: uid('site'), name: name.replace(/\bsite\b/i, '').trim() || 'Imported site', alias: '', desc: 'Imported site', created: now(), modified: now(), createdBy: S.me.email, theme: 'Light', settings: Object.assign({}, DEF_SET), roles: [], channels: [] };
      W().sites.push(s); W().imports.unshift({ id: uid('im'), what: `Site: ${s.name}`, file: String(v.f), status: 'In Progress', t: now() });
      later(2000, () => { W().imports[0].status = 'Completed'; }); commit('Import started. Track it in the Import Monitor.');
    } });
  }

  /* ---------- Site Settings and Role Assignments ---------- */
  function siteSettings(id, ctx) {
    const s = W().sites.find(x => x.id === id); if (!s) return illus('NoData', 'Site not found', '', '', 'Scene');
    const tab = ctx.parts[2] || 'settings'; const ed = !!WZ.ui.edit[s.id]; const st = s.settings;
    const draft = WZ.ui.draft && WZ.ui.draft.id === s.id ? WZ.ui.draft : (WZ.ui.draft = { id: s.id, s: JSON.parse(JSON.stringify(st)), name: s.name, desc: s.desc, roles: s.roles.slice() });
    const d = ed ? draft.s : st;
    const side = `<div class="wz-studio-side"><a class="${tab === 'settings' ? 'on' : ''}" title="Site Settings" href="${H('site-settings/' + s.id)}">${ico('settings')}</a><a class="${tab === 'roles' ? 'on' : ''}" title="Role Assignments" id="wzRolesTab" href="${H('site-settings/' + s.id + '/roles')}">${ico('role')}</a></div>`;
    const bar = `<div class="wz-ebar">${ed ? `<ui5-button design="Emphasized" id="wzSave" data-cb="${cb(() => { if (!draft.name.trim()) { toast('Enter a site name'); return; } Object.assign(s.settings, draft.s); s.name = draft.name; s.desc = draft.desc; s.roles = draft.roles.slice(); s.modified = now(); delete WZ.ui.edit[s.id]; WZ.ui.draft = null; commit('Site settings saved'); })}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { delete WZ.ui.edit[s.id]; WZ.ui.draft = null; render(); })}">Cancel</ui5-button>`
      : `<ui5-button design="Emphasized" id="wzEdit" data-cb="${cb(() => { WZ.ui.edit[s.id] = true; WZ.ui.draft = null; render(); })}">Edit</ui5-button>`}<ui5-button icon="action" data-cb="${cb(() => go(H('site/' + s.id)))}">Go to site</ui5-button></div>`;
    if (tab === 'roles') {
      const roles = W().content.filter(c => c.type === 'Role'); const assigned = ed ? draft.roles : s.roles; const rt = WZ.ui.rtab || 'Roles';
      const rows = (rt === 'Roles' ? roles.filter(r => ed || assigned.includes(r.id)) : []).map(r => `<tr><td>${ed ? `<ui5-switch ${assigned.includes(r.id) ? 'checked' : ''} data-role="${esc(r.title)}" data-chg="${cb(el => { const i = draft.roles.indexOf(r.id); if (el.checked && i < 0) draft.roles.push(r.id); if (!el.checked && i >= 0) draft.roles.splice(i, 1); })}"></ui5-switch>` : ''}</td><td>${esc(r.title)}</td><td>${esc(r.desc || '')}</td><td class="mono small">${esc(r.rid || r.id)}</td><td>${esc(r.provider)}</td></tr>`).join('');
      const ch = W().providers.map(p => `<tr><td>${ed ? `<ui5-switch ${(s.channels || []).includes(p.id) ? 'checked' : ''} data-chg="${cb(el => { s.channels = (s.channels || []).filter(x => x !== p.id); if (el.checked) s.channels.push(p.id); save(); })}"></ui5-switch>` : ''}</td><td>${esc(p.title)}</td><td>${esc(p.desc)}</td><td>${(s.channels || []).includes(p.id) ? 'All roles of the channel are assigned' : 'Not assigned'}</td></tr>`).join('');
      return { full: true, html: `<div class="wz-studio">${side}<div class="wz-smain"><div class="wz-shead"><div><h1>Role Assignments</h1><p>Content of the site is derived from the roles that are assigned to it. You can assign single roles or all roles of a content channel to the site.</p></div>${bar}</div>
        <div class="wz-tabs">${['Roles', 'Content Channels'].map(t => `<a class="${rt === t ? 'on' : ''}" data-cb="${cb(() => { WZ.ui.rtab = t; render(); })}">${t}</a>`).join('')}</div>
        <div class="wz-card">${rt === 'Roles' ? `<h3>Assigned Roles (${assigned.length})</h3><table class="wz-tbl"><tr><th>${ed ? 'Assigned' : ''}</th><th>Title</th><th>Description</th><th>ID</th><th>Provider</th></tr>${rows || '<tr><td colspan="5" class="muted">No roles assigned. Choose Edit to assign roles.</td></tr>'}</table>` : `<h3>Content Channels (${W().providers.length})</h3><table class="wz-tbl"><tr><th>${ed ? 'Assigned' : ''}</th><th>Title</th><th>Description</th><th>Status</th></tr>${ch}</table>`}</div></div></div>` };
    }
    const sel = (k, opts, lbl) => ed ? `<ui5-select data-k="${k}" data-chg="${cb(el => { draft.s[k] = el.selectedOption.value; if (k === 'viewMode') render(); })}">${opts.map(o => `<ui5-option value="${esc(o)}" ${d[k] === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>` : `<span>${esc(d[k])}</span>`;
    const yn = k => sel(k, ['Yes', 'No']);
    const row = (l, v, hint) => `<div class="wz-srow"><label>${esc(l)}:</label><div>${v}${hint ? `<div class="small muted">${hint}</div>` : ''}</div></div>`;
    const sec = (t, rows) => `<div class="wz-card" id="wzs-${slug(t)}"><h3>${esc(t)}</h3>${rows}</div>`;
    const txt = (val, set) => ed ? `<ui5-input value="${esc(val)}" data-inp="${cb(el => set(el.value))}"></ui5-input>` : `<span>${esc(val || '-')}</span>`;
    const url = `https://acme-build-dev.launchpad.cfapps.eu10.hana.ondemand.com/site${s.alias ? '/' + s.alias : '?siteId=' + s.id}`;
    const ALL_THEMES = ['SAP Morning Horizon', 'SAP Evening Horizon', 'SAP High Contrast Black', 'SAP High Contrast White', 'SAP Quartz Light', 'SAP Quartz Dark'];
    const html = `<div class="wz-studio">${side}<div class="wz-smain"><div class="wz-shead"><div><h1>${esc(s.name)}</h1><p>Site Settings</p></div>${bar}</div>
      <div class="wz-tabs">${['Properties', 'Display', 'User Capabilities', 'Theme', 'Services'].map(t => `<a data-cb="${cb(() => { const el = $('#wzs-' + slug(t === 'Properties' ? 'General' : t === 'Theme' ? 'Themes' : t)); if (el) el.scrollIntoView({ behavior: 'smooth' }); })}">${t}</a>`).join('')}</div>
      ${sec('General', row('Name', txt(ed ? draft.name : s.name, v => { draft.name = v; })) + row('Description', txt(ed ? draft.desc : s.desc, v => { draft.desc = v; })) + row('ID', `<span class="mono small">${esc(s.id)}</span>`) + row('URL', `<a href="${H('site/' + s.id)}" class="small">${esc(url)}</a>`) + row('Site Alias', `<span>${esc(s.alias || 'Not configured')}</span>`, 'Edit the alias from the site tile in the Site Directory.') + row('Created', `<span>${new Date(s.created).toLocaleString()}</span>`) + row('Created By', `<span>${esc(s.createdBy)}</span>`) + row('Last Modified', `<span>${new Date(s.modified || s.created).toLocaleString()}</span>`))}
      ${sec('Branding', row('Apply new shell bar', yn('newShell')) + row('Custom Label', txt(d.label, v => { draft.s.label = v; }), 'Shown next to the logo; leave blank for the default.') + row('Custom Logo', ed ? `<ui5-button icon="upload" data-cb="${cb(() => { draft.s.logo = 'custom-logo.png'; toast('Logo selected: custom-logo.png'); })}">Upload</ui5-button>` : `<span>${esc(d.logo || 'Default logo')}</span>`) + row('Alternative Text', txt(d.alt, v => { draft.s.alt = v; })))}
      ${sec('Display', row('View Mode', sel('viewMode', ['Groups', 'Spaces and Pages', 'Spaces and Pages - New Experience']), d.viewMode === 'Groups' ? 'Only groups and their apps are shown.' : d.viewMode === 'Spaces and Pages' ? 'Spaces and pages from content providers; apps in groups appear in a Home Page space.' : 'Spaces and pages from providers, packages and the Content Manager; pages can hold cards and tiles. Groups are hidden; their apps are in the App Finder.') + row('Show Source System Name on Tiles', yn('sourceSys')) + row('Tile Size', sel('tileSize', ['Responsive', 'Small'])) + row('Preview SAPUI5 Latest Version', yn('ui5Latest')) + row('Search in Shell Header', yn('search')) + row('Show/Hide Groups/Sections', yn('showHide')) + row('Show/Hide Notifications', yn('notif')) + row('All My Apps', yn('allApps')) + row('App Finder', sel('finderWhere', ['User Actions Menu', 'Shell Header'])) + row('Edit Home Page', sel('editWhere', ['User Actions Menu', 'Shell Header'])) + row('Settings', sel('settingsWhere', ['User Actions Menu', 'Shell Header'])) + row('Menu Options', sel('menu', ['Top', 'Side', 'Minimized'])))}
      ${sec('User Capabilities', row('Language Selection', yn('langSel')) + row('Available Languages', ed ? `<ui5-multi-combobox data-chg="${cb(el => { draft.s.langs = [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text); })}">${['English', 'German', 'French', 'Spanish', 'Japanese', 'Hindi'].map(l => `<ui5-mcb-item text="${l}" ${d.langs.includes(l) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>` : `<span>${esc(d.langs.join(', '))}</span>`) + row('Fallback Language', sel('fallback', d.langs.length ? d.langs : ['English'])) + row('My Space', yn('mySpace')) + row('Personalization', yn('personal'), 'App Finder and editing the home page from the User Actions menu.') + row('Theme Selection', yn('themeSel')) + row('Home Page Display', yn('homeDisplay')))}
      ${sec('Themes', row('Available Themes', ed ? `<ui5-multi-combobox data-chg="${cb(el => { draft.s.themes = [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text); })}">${ALL_THEMES.map(t => `<ui5-mcb-item text="${t}" ${d.themes.includes(t) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>` : `<span>${esc(d.themes.join(', '))}</span>`) + row('Default Theme', sel('theme', d.themes.length ? d.themes : ALL_THEMES)))}
      ${sec('Services', row('Built-In Support', yn('support')) + row('Statistical Data Collection', yn('stats')) + row('Joule', `<span>${s.joule ? 'Enabled for this site' : 'Not enabled'}</span>`, 'Joule appears in the site header when the Joule service is subscribed and integrated in the subaccount.'))}
      </div></div>`;
    return { full: true, html };
  }

  /* ---------- Content Manager ---------- */
  function content(ctx) {
    const tab = ctx.q.tab || 'my'; const u = WZ.ui; const q = u.q.toLowerCase();
    const head = `<div class="wz-head"><h1>Content Manager</h1></div><div class="wz-tabs big"><a class="${tab === 'my' ? 'on' : ''}" href="${H('content')}">My Content</a><a class="${tab === 'explorer' ? 'on' : ''}" id="wzExplorer" href="${H('content')}?tab=explorer">Content Explorer</a></div>`;
    if (tab === 'explorer') {
      const pid = ctx.q.p; const p = pid && W().providers.find(x => x.id === pid);
      if (p) {
        u.pick = u.pick || {};
        return head + `<div class="wz-card"><div class="wz-crumb"><a href="${H('content')}?tab=explorer">Content Explorer</a> / ${esc(p.title)}</div><div class="wz-tbar"><h3>Content Items (${p.items.length})</h3><span class="grow"></span><ui5-button design="Emphasized" id="wzAddToMy" data-cb="${cb(() => { const pick = p.items.filter((x, i) => u.pick[p.id + i]); if (!pick.length) { toast('Select content items first'); return; } pick.forEach(x => { if (!W().content.some(c => c.title === x.title && c.provider === p.title)) W().content.push(Object.assign({ id: uid('c'), provider: p.title, created: now(), desc: x.sub || '' }, x.type === 'App' ? { type: 'App', title: x.title, sub: x.sub, icon: x.icon, tech: 'SAPUI5', system: 'No System', params: [], semObj: slug(x.title).replace(/-/g, ''), action: 'display', tile: 'Static' } : { type: 'Role', title: x.title, apps: [], spaces: [], rid: slug(x.title) })); }); u.pick = {}; commit(`${pick.length} item${pick.length > 1 ? 's' : ''} added to My Content`); })}">Add to My Content</ui5-button></div>
          <table class="wz-tbl"><tr><th></th><th>Title</th><th>Type</th><th>Description</th><th>In My Content</th></tr>${p.items.map((x, i) => { const inMy = W().content.some(c => c.title === x.title && c.provider === p.title); return `<tr><td><ui5-checkbox ${inMy ? 'disabled checked' : u.pick[p.id + i] ? 'checked' : ''} data-pick="${i}" data-chg="${cb(el => { u.pick[p.id + i] = el.checked; })}"></ui5-checkbox></td><td>${esc(x.title)}</td><td>${esc(x.type)}</td><td>${esc(x.sub || '')}</td><td>${inMy ? ico('accept') : ''}</td></tr>`; }).join('')}</table></div>`;
      }
      return head + learn('The <b>Content Explorer</b> shows the content providers and content packages of the subaccount (from the Channel Manager). Open one, select apps and roles, and choose <b>Add to My Content</b>; they can then be assigned to roles and sites.', 'help') + `<div class="wz-prov">${W().providers.map(p => `<div class="wz-pt" data-prov="${esc(p.id)}" data-cb="${cb(() => go(`${H('content')}?tab=explorer&p=${p.id}`))}">${ico(p.type === 'Content Package' ? 'product' : 'it-system')}<b>${esc(p.title)}</b><span class="small muted">${esc(p.type)} · ${p.items.length} items</span></div>`).join('')}</div>`;
    }
    const list = W().content.filter(c => (u.type === 'All' || c.type === u.type) && (!q || c.title.toLowerCase().includes(q)));
    return head + learn('<b>My Content</b> holds the subaccount’s content items: <b>apps</b>, <b>catalogs</b> (which apps a role may use), <b>groups</b> (how tiles are grouped), <b>roles</b> (who sees what), <b>spaces</b> and <b>pages</b> (the new site layout), <b>cards</b>. Items from remote providers are read-only; items you create here are editable.', 'help') +
      `<div class="wz-card"><div class="wz-tbar"><h3>My Content (${list.length})</h3><span class="grow"></span>${searchBox(u.q, v => { u.q = v; render(); }, 'Search')}
      <ui5-select data-chg="${cb(el => { u.type = el.selectedOption.value; render(); })}">${['All', ...TYPES].map(t => `<ui5-option value="${t}" ${u.type === t ? 'selected' : ''}>${t === 'All' ? 'All types' : t}</ui5-option>`).join('')}</ui5-select>
      <ui5-button design="Emphasized" id="wzCreate" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, ['App', 'Catalog', 'Group', 'Role', 'Space', 'Page', 'Shell Plugin'].map(t => ({ label: t, icon: WZ.TICON[t], fn: () => createItem(t) }))))}">Create</ui5-button></div>
      <table class="wz-tbl"><tr><th>Title</th><th>Type</th><th>Description</th><th>ID</th><th>Content Provider</th><th></th></tr>${list.map(c => `<tr class="wz-row" data-item="${esc(c.title)}" data-cb="${cb((el, e) => { if (e.target.closest('ui5-button')) return; go(H('content/' + c.id)); })}"><td><span class="wz-ti" style="background:${WZ.TCOL[c.type]}">${ico(WZ.TICON[c.type])}</span>${esc(c.title)}</td><td>${esc(c.type)}</td><td>${esc(c.desc || c.sub || '')}</td><td class="mono small">${esc(c.id)}</td><td>${esc(c.provider)}</td><td><ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { const cp = JSON.parse(JSON.stringify(c)); cp.id = uid('c'); cp.title = c.title + ' (copy)'; cp.provider = 'Content Manager'; W().content.push(cp); commit('Copied'); })}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${local(c) ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Delete', `Delete "${c.title}"? It is removed from every role, catalog, group and page.`, () => delItem(c), 'Delete', true))}"></ui5-button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No items</td></tr>'}</table></div>`;
  }
  const local = c => c.provider === 'Content Manager';
  function delItem(c) { const w = W(); w.content.splice(w.content.indexOf(c), 1); w.content.forEach(x => { ['apps', 'spaces', 'pages'].forEach(k => { if (x[k]) x[k] = x[k].filter(i => i !== c.id); }); (x.sections || []).forEach(sc => sc.cols.forEach(col => { col.items = col.items.filter(i => i.id !== c.id); })); }); commit('Deleted'); }
  function createItem(t) {
    const c = { id: uid('c'), type: t, title: '', provider: 'Content Manager', desc: '', created: now() };
    if (t === 'App') Object.assign(c, { system: 'No System', tech: 'URL', url: '', params: [], addIntent: true, openNew: false, semObj: '', action: '', sub: '', info: '', icon: 'product', keywords: '', tile: 'Static' });
    if (['Catalog', 'Group'].includes(t)) c.apps = [];
    if (t === 'Role') Object.assign(c, { apps: [], spaces: [], rid: '' });
    if (t === 'Space') Object.assign(c, { pages: [], sort: 1 });
    if (t === 'Page') c.sections = [{ id: uid('s'), title: '', show: true, cols: [{ items: [] }] }];
    if (t === 'Shell Plugin') Object.assign(c, { comp: '', url: '' });
    WZ.ui.newItem = c; WZ.ui.edit[c.id] = true; go(H('content/' + c.id));
  }

  /* ---------- content editors ---------- */
  function editor(id) {
    let c = WZ.item(id); const isNew = !c && WZ.ui.newItem && WZ.ui.newItem.id === id; if (isNew) c = WZ.ui.newItem;
    if (!c) return illus('NoData', 'Content item not found', '', '', 'Scene');
    const ed = !!WZ.ui.edit[c.id] && local(c);
    const dr = WZ.ui.cdraft && WZ.ui.cdraft.id === c.id ? WZ.ui.cdraft : (WZ.ui.cdraft = JSON.parse(JSON.stringify(c)));
    const x = ed ? dr : c; const tabs = { App: ['PROPERTIES', 'NAVIGATION', 'VISUALIZATION', 'TRANSLATION'], Catalog: ['ASSIGNMENTS', 'TRANSLATION'], Group: ['ASSIGNMENTS', 'TRANSLATION'], Role: ['ASSIGNMENTS'], Space: ['PAGES', 'TRANSLATION'], Page: ['DESIGN', 'TRANSLATION'], Card: ['PROPERTIES'], 'Shell Plugin': ['PROPERTIES'] }[c.type];
    const tab = tabs.includes(WZ.ui.ctab[c.id]) ? WZ.ui.ctab[c.id] : tabs[0];
    const saveIt = () => {
      if (!dr.title.trim()) { toast('Enter a title'); return; }
      if (c.type === 'App') { const miss = (TECH[dr.tech] || []).filter(f => f[2] && !String(dr[f[0]] || '').trim()); if (miss.length) { toast(`Enter ${miss[0][1]}`); return; } if (!dr.semObj || !dr.action) { WZ.ui.ctab[c.id] = 'NAVIGATION'; render(); toast('Enter the semantic object and action on the Navigation tab'); return; } }
      if (isNew) W().content.push(dr); else Object.assign(c, dr);
      delete WZ.ui.edit[c.id]; WZ.ui.cdraft = null; WZ.ui.newItem = null; commit(`${c.type} saved`);
    };
    const head = `<div class="wz-crumb"><a href="${H('content')}">Content Manager</a> / ${esc(x.title || 'New ' + c.type)}</div>
      <div class="wz-ehead"><span class="wz-big" style="background:${WZ.TCOL[c.type]}">${ico(WZ.TICON[c.type])}</span><div><div class="wz-etype" style="color:${WZ.TCOL[c.type]}">${c.type.toUpperCase()}</div><h2>${esc(x.title || '')}</h2></div><span class="grow"></span>
      ${!local(c) ? `<ui5-tag>Read-only: from ${esc(c.provider)}</ui5-tag>` : ed ? `<ui5-button design="Emphasized" id="wzISave" data-cb="${cb(saveIt)}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { delete WZ.ui.edit[c.id]; WZ.ui.cdraft = null; if (isNew) { WZ.ui.newItem = null; go(H('content')); } else render(); })}">Cancel</ui5-button>` : `<ui5-button design="Emphasized" id="wzIEdit" data-cb="${cb(() => { WZ.ui.edit[c.id] = true; WZ.ui.cdraft = null; render(); })}">Edit</ui5-button>`}</div>
      <div class="wz-tabs">${tabs.map(t => `<a class="${t === tab ? 'on' : ''}" data-ct="${t}" data-cb="${cb(() => { WZ.ui.ctab[c.id] = t; render(); })}">${t}</a>`).join('')}</div>`;
    const inp = (k, label, req, ph) => `<div class="wz-f"><ui5-label ${req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${ed ? `<ui5-input id="wzF-${k}" value="${esc(x[k] || '')}" placeholder="${esc(ph || '')}" data-inp="${cb(el => { dr[k] = el.value; })}"></ui5-input>` : `<div class="wz-v">${esc(x[k] || '-')}</div>`}</div>`;
    const selF = (k, label, opts, req, rr) => `<div class="wz-f"><ui5-label ${req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${ed ? `<ui5-select id="wzF-${k}" data-chg="${cb(el => { dr[k] = el.selectedOption.value; if (rr) render(); })}">${opts.map(o => `<ui5-option value="${esc(o)}" ${x[k] === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>` : `<div class="wz-v">${esc(x[k] || '-')}</div>`}</div>`;
    let body = '';
    if (c.type === 'App' && tab === 'PROPERTIES') {
      body = `<div class="wz-2col"><div><h3>General</h3>${inp('title', 'Title', true)}${inp('desc', 'Description')}<div class="wz-f"><ui5-label show-colon>ID</ui5-label><div class="wz-v mono">${esc(c.id)}</div></div>
        <div class="wz-f"><ui5-label show-colon>Open App</ui5-label><div>${['In a new tab', 'In place'].map((o, i) => `<ui5-radio-button name="wzopen" text="${o}" ${!!x.openNew === !i ? 'checked' : ''} ${ed ? '' : 'disabled'} data-chg="${cb(() => { dr.openNew = !i; })}"></ui5-radio-button>`).join('')}</div></div></div>
        <div><h3>Configuration</h3>${selF('system', 'System', SYSTEMS, true)}${selF('tech', 'App UI Technology', Object.keys(TECH), false, true)}${(TECH[x.tech] || []).map(([k, l, r]) => inp(k, l, r)).join('')}
        <div class="wz-f"><ui5-label show-colon>Parameters</ui5-label><table class="wz-tbl wz-params"><tr><th>Name</th><th>Value</th><th></th></tr>${(x.params || []).map((pp, i) => `<tr><td>${ed ? `<ui5-input value="${esc(pp.n)}" data-inp="${cb(el => { dr.params[i].n = el.value; })}"></ui5-input>` : esc(pp.n)}</td><td>${ed ? `<ui5-input value="${esc(pp.v)}" data-inp="${cb(el => { dr.params[i].v = el.value; })}"></ui5-input>` : esc(pp.v)}</td><td>${ed ? `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { dr.params.splice(i, 1); render(); })}"></ui5-button>` : ''}</td></tr>`).join('')}</table>${ed ? `<ui5-button design="Transparent" icon="add" data-cb="${cb(() => { dr.params.push({ n: '', v: '' }); render(); })}">Add parameter</ui5-button>` : ''}</div>
        <ui5-checkbox text="Add intent and default SAP parameters to URL" ${x.addIntent ? 'checked' : ''} ${ed ? '' : 'disabled'} data-chg="${cb(el => { dr.addIntent = el.checked; })}"></ui5-checkbox></div></div>`;
    } else if (c.type === 'App' && tab === 'NAVIGATION') {
      body = `<div class="wz-2col"><div><h3>Intent</h3>${inp('semObj', 'Semantic Object', true, 'for example LeaveRequest')}${inp('action', 'Action', true, 'for example manage')}<div class="small muted">Apps are opened by their intent: #${esc(x.semObj || 'SemanticObject')}-${esc(x.action || 'action')}. Other apps navigate to this app with the same intent.</div></div>
        <div><h3>Navigation Parameters</h3>${selF('navMode', 'Parameter Mode', ['Pass all parameters', 'Pass only listed parameters'])}<div class="wz-f"><ui5-label show-colon>Target URL</ui5-label><div class="wz-v mono small">${esc((x.url || '') + (x.addIntent ? `#${x.semObj}-${x.action}` : ''))}</div></div></div></div>`;
    } else if (c.type === 'App' && tab === 'VISUALIZATION') {
      body = `<div class="wz-2col"><div><h3>Tile</h3>${inp('title', 'Title', true)}${inp('sub', 'Subtitle')}${inp('info', 'Information')}
        <div class="wz-f"><ui5-label show-colon>Icon</ui5-label>${ed ? `<ui5-input id="wzF-icon" value="${esc(x.icon)}" data-chg="${cb(el => { dr.icon = el.value; render(); })}"><ui5-icon slot="icon" name="${esc(x.icon)}"></ui5-icon></ui5-input><div class="small muted">An SAP icon name, for example inbox, product, employee.</div>` : `<div class="wz-v">${ico(x.icon)} ${esc(x.icon)}</div>`}</div>
        ${inp('keywords', 'Keywords')}${selF('tile', 'Tile Type', ['Static', 'Dynamic'], false, true)}${x.tile === 'Dynamic' ? inp('dynUrl', 'Service URL for dynamic data', false, '/sap/opu/odata/.../$count') + selF('refresh', 'Refresh Interval', ['0 (no refresh)', '30 seconds', '1 minute', '5 minutes']) : ''}</div>
        <div><h3>Preview</h3>${WZ.tile(x, { preview: true })}</div></div>`;
    } else if (tab === 'TRANSLATION') {
      body = `<h3>Translation</h3><p class="small">Download the item's texts as a .properties file, translate it, and upload one file per language.</p><table class="wz-tbl"><tr><th>Language</th><th>Status</th><th></th></tr>${['English (default)', 'German', 'French'].map((l, i) => `<tr><td>${l}</td><td>${i === 0 || (c.tr || []).includes(l) ? 'Available' : 'Missing'}</td><td>${i ? `<ui5-button design="Transparent" icon="upload" data-cb="${cb(() => { c.tr = c.tr || []; if (!c.tr.includes(l)) c.tr.push(l); commit(`${l} translation uploaded`); })}">Upload</ui5-button>` : `<ui5-button design="Transparent" icon="download" data-cb="${cb(() => toast('i18n.properties downloaded'))}">Download</ui5-button>`}</td></tr>`).join('')}</table>`;
    } else if (['Catalog', 'Group', 'Role'].includes(c.type)) {
      const sub = c.type === 'Role' ? (WZ.ui.rsub || 'Apps') : 'Apps'; const key = sub === 'Apps' ? 'apps' : 'spaces';
      const items = W().content.filter(i => i.type === (sub === 'Apps' ? 'App' : 'Space'));
      body = `<div class="wz-2col"><div><h3>General</h3>${inp('title', 'Title', true)}${inp('desc', 'Description')}${c.type === 'Role' ? inp('rid', 'ID', true, 'appears as a role collection in the cockpit') : ''}</div><div></div></div>
        ${c.type === 'Role' ? `<div class="wz-tabs">${['Apps', 'Spaces'].map(t => `<a class="${sub === t ? 'on' : ''}" data-cb="${cb(() => { WZ.ui.rsub = t; render(); })}">${t}</a>`).join('')}</div>` : ''}
        <h3>Assignments</h3><table class="wz-tbl"><tr><th>Assignment Status</th><th>Title</th><th>Description</th><th>Provider</th></tr>${items.map(i => { const on = (x[key] || []).includes(i.id); return `<tr><td>${ed ? `<ui5-switch ${on ? 'checked' : ''} data-assign="${esc(i.title)}" data-chg="${cb(el => { dr[key] = (dr[key] || []).filter(z => z !== i.id); if (el.checked) dr[key].push(i.id); })}"></ui5-switch>` : on ? '<ui5-tag design="Positive">Assigned</ui5-tag>' : '<span class="muted">Not assigned</span>'}</td><td>${esc(i.title)}</td><td>${esc(i.desc || i.sub || '')}</td><td>${esc(i.provider)}</td></tr>`; }).join('')}</table>
        ${c.type === 'Role' ? learn('After saving, the role appears in the SAP BTP cockpit as a <b>role collection</b> (Security › Role Collections). Assign users there, and assign the role to a site in its Role Assignments.', 'help') : ''}`;
    } else if (c.type === 'Space') {
      const pages = W().content.filter(i => i.type === 'Page');
      body = `<div class="wz-2col"><div>${inp('title', 'Title', true)}${inp('desc', 'Description')}</div><div><div class="wz-f"><ui5-label show-colon>Sort Priority</ui5-label>${ed ? `<ui5-step-input value="${x.sort || 1}" value-precision="5" min="0" step="1" data-chg="${cb(el => { dr.sort = Number(el.value); })}"></ui5-step-input>` : `<div class="wz-v">${Number(x.sort || 1).toFixed(5)}</div>`}</div><div class="small">ID: ${esc(c.id)}<br>Channel: Local</div></div></div>
        <h3>Pages</h3><table class="wz-tbl"><tr><th>Assignment Status</th><th>Title</th><th>Description</th></tr>${pages.map(pg => { const on = (x.pages || []).includes(pg.id); return `<tr><td>${ed ? `<ui5-switch ${on ? 'checked' : ''} data-assign="${esc(pg.title)}" data-chg="${cb(el => { dr.pages = (dr.pages || []).filter(z => z !== pg.id); if (el.checked) dr.pages.push(pg.id); })}"></ui5-switch>` : on ? '<ui5-tag design="Positive">Assigned</ui5-tag>' : '<span class="muted">Not assigned</span>'}</td><td>${esc(pg.title)}</td><td>${esc(pg.desc || '')}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">No pages. Create one in the Content Manager.</td></tr>'}</table>`;
    } else if (c.type === 'Page') body = pageDesigner(c, ed, dr);
    else if (c.type === 'Card') body = `<div class="wz-2col"><div>${inp('title', 'Title')}${inp('desc', 'Description')}<div class="wz-f"><ui5-label show-colon>Card Type</ui5-label><div class="wz-v">${esc(c.cardType)}</div></div></div><div><h3>Preview</h3>${WZ.card(c)}</div></div>`;
    else body = `<div class="wz-2col"><div>${inp('title', 'Title', true)}${inp('desc', 'Description')}</div><div>${inp('comp', 'SAPUI5 Component ID', true, 'com.example.plugin')}${inp('url', 'URL')}<div class="small muted">A shell plugin runs in every site of the subaccount, for example to add a header button.</div></div></div>`;
    return { full: true, html: `<div class="wz-editor">${head}<div class="wz-card">${body}</div></div>` };
  }
  /* page editor: sections with columns of tiles and cards */
  function pageDesigner(c, ed, dr) {
    const x = ed ? dr : c;
    const secs = x.sections.map((sc, si) => `<div class="wz-sec">${ed ? `<div class="wz-sechead"><ui5-input placeholder="Section header (optional)" value="${esc(sc.title)}" data-inp="${cb(el => { dr.sections[si].title = el.value; })}"></ui5-input><ui5-checkbox text="Show header" ${sc.show ? 'checked' : ''} data-chg="${cb(el => { dr.sections[si].show = el.checked; })}"></ui5-checkbox><span class="grow"></span><ui5-button design="Transparent" icon="add-coursebook" tooltip="Add column" ${sc.cols.length >= 4 ? 'disabled' : ''} data-cb="${cb(() => { dr.sections[si].cols.push({ items: [] }); render(); })}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Remove section" data-cb="${cb(() => { dr.sections.splice(si, 1); render(); })}"></ui5-button></div>` : sc.show && sc.title ? `<h3>${esc(sc.title)}</h3>` : ''}
      <div class="wz-cols">${sc.cols.map((col, ci) => `<div class="wz-col">${col.items.map((it, ii) => { const item = WZ.item(it.id); if (!item) return ''; const tile = it.k === 'card' ? WZ.card(item) : WZ.tile(item, { size: it.size }); return `<div class="wz-witem">${tile}${ed ? `<ui5-button class="wz-wmenu" design="Transparent" icon="overflow" data-cb="${cb(el => showMenu(el, [{ label: 'Move Left', icon: 'navigation-left-arrow', disabled: !ii, fn: () => { const a = dr.sections[si].cols[ci].items; [a[ii - 1], a[ii]] = [a[ii], a[ii - 1]]; render(); } }, { label: 'Move Right', icon: 'navigation-right-arrow', disabled: ii === col.items.length - 1, fn: () => { const a = dr.sections[si].cols[ci].items; [a[ii + 1], a[ii]] = [a[ii], a[ii + 1]]; render(); } }, ...(it.k === 'app' ? ['Standard', 'Standard Wide', 'Flat', 'Flat Wide', 'Link'].map(sz => ({ label: `Tile size: ${sz}`, icon: (it.size || 'Standard') === sz ? 'accept' : '', fn: () => { dr.sections[si].cols[ci].items[ii].size = sz; render(); } })) : []), null, { label: 'Delete', icon: 'delete', fn: () => { dr.sections[si].cols[ci].items.splice(ii, 1); render(); } }]))}"></ui5-button>` : ''}</div>`; }).join('')}
        ${ed ? `<div class="wz-addw" data-cb="${cb(() => widgetFinder(dr, si, ci))}">${ico('add')} Add Widget</div>` : ''}</div>`).join('')}</div></div>`).join('');
    return `<div class="wz-2col"><div><div class="wz-f"><ui5-label required show-colon>Title</ui5-label>${ed ? `<ui5-input id="wzF-title" value="${esc(x.title)}" data-inp="${cb(el => { dr.title = el.value; })}"></ui5-input>` : `<div class="wz-v">${esc(x.title)}</div>`}</div></div><div></div></div>
      <div class="wz-design">${secs || '<p class="muted">No sections yet.</p>'}${ed ? `<ui5-button icon="add" id="wzAddSec" data-cb="${cb(() => { dr.sections.push({ id: uid('s'), title: '', show: true, cols: [{ items: [] }] }); render(); })}">Add Section</ui5-button>` : ''}</div>`;
  }
  function widgetFinder(dr, si, ci) {
    const { d, close } = dialogShell('Add Widget', 'xl'); let t = 'Tiles'; let q = ''; let cat = '';
    const draw = () => {
      const apps = W().content.filter(c => c.type === 'App' && (!cat || (WZ.item(cat).apps || []).includes(c.id)) && (!q || c.title.toLowerCase().includes(q.toLowerCase())));
      const cards = W().content.filter(c => c.type === 'Card' && (!q || c.title.toLowerCase().includes(q.toLowerCase())));
      d.innerHTML = `<div class="wz-finder"><div class="wz-tabs">${['Tiles', 'Cards'].map(x => `<a class="${t === x ? 'on' : ''}" data-cb="${cb(() => { t = x; draw(); })}">${x}</a>`).join('')}</div><div class="wz-tbar"><ui5-input placeholder="Search" value="${esc(q)}" data-chg="${cb(el => { q = el.value; draw(); })}"></ui5-input>${t === 'Tiles' ? `<ui5-select data-chg="${cb(el => { cat = el.selectedOption.value; draw(); })}"><ui5-option value="">All catalogs</ui5-option>${W().content.filter(c => c.type === 'Catalog').map(c => `<ui5-option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${esc(c.title)}</ui5-option>`).join('')}</ui5-select>` : ''}</div>
        <div class="wz-fgrid">${(t === 'Tiles' ? apps : cards).map(c => `<div class="wz-fitem">${t === 'Tiles' ? WZ.tile(c) : WZ.card(c)}<ui5-button design="Emphasized" data-w="${esc(c.title)}" data-cb="${cb(() => { dr.sections[si].cols[ci].items.push({ k: t === 'Tiles' ? 'app' : 'card', id: c.id, size: 'Standard' }); if (t === 'Cards') { close(); render(); } else { toast(`${c.title} added`); } })}">Add</ui5-button></div>`).join('') || '<p class="muted">Nothing found</p>'}</div></div><ui5-button slot="footer" design="Emphasized" data-cb="${cb(() => { close(); render(); })}">Close</ui5-button>`;
    };
    draw();
  }
  /* tiles and cards (shared with the runtime) */
  WZ.tile = (a, o = {}) => {
    const sz = (o.size || 'Standard').toLowerCase().replace(' ', '-');
    if (sz === 'link') return `<a class="wz-tlink" data-app="${esc(a.id)}">${esc(a.title)}</a>`;
    const cnt = a.tile === 'Dynamic' ? (a.count ?? 3) : null;
    return `<div class="wz-tile ${sz}" data-app="${esc(a.id)}" title="${esc(a.title)}"><div class="wz-tt"><b>${esc(a.title)}</b><span>${esc(a.sub || '')}</span></div>${sz.startsWith('flat') ? '' : `<div class="wz-tf">${cnt !== null ? `<span class="wz-cnt">${cnt}</span>` : ico(a.icon || 'product')}<span class="wz-info">${esc(a.info || '')}</span></div>`}${o.src && a.system && a.system !== 'No System' ? `<span class="wz-src">${esc(a.system)}</span>` : ''}</div>`;
  };
  WZ.card = c => {
    const body = c.cardType === 'Analytical' ? (() => { const tot = c.data.reduce((s, r) => s + r[1], 0) || 1; let acc = 0; const cols = ['#0070f2', '#e76500', '#1e8c45', '#7858ff']; return `<div class="wz-donut" style="background:conic-gradient(${c.data.map((r, i) => { const s = acc; acc += r[1] / tot * 360; return `${cols[i % 4]} ${s}deg ${acc}deg`; }).join(',')})"><i></i></div><div class="wz-leg">${c.data.map((r, i) => `<span><i style="background:${cols[i % 4]}"></i>${esc(r[0])} ${r[1]}</span>`).join('')}</div>`; })()
      : `<div class="wz-clist">${c.data.map(r => `<div><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>`;
    return `<div class="wz-ucard" data-card="${esc(c.id)}"><div class="wz-ch"><b>${esc(c.title)}</b><span>${esc(c.desc || '')}</span></div>${body}</div>`;
  };

  /* ---------- Channel Manager, Import Monitor, Settings ---------- */
  function channels() {
    const sa = Cockpit.SA('sa-build'); const dests = (sa && sa.dests || []).map(d => d.name);
    return `<div class="wz-head"><h1>Channel Manager</h1><span class="grow"></span><ui5-button design="Emphasized" id="wzNewCh" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Content Provider', icon: 'it-system', fn: () => newProvider(dests) }, { label: 'Content Package', icon: 'product', fn: newPackage }]))}">New</ui5-button></div>
      ${learn('The <b>Channel Manager</b> lists where content comes from: <b>content providers</b> (the HTML5 apps of the subaccount, SAP Build Process Automation, remote systems such as SAP S/4HANA through design-time and runtime destinations) and <b>content packages</b> (ZIP files with cards, roles, spaces and pages). Their items appear in the Content Explorer.', 'help')}
      <div class="wz-card"><table class="wz-tbl"><tr><th>Title</th><th>Type</th><th>Description</th><th>Status</th><th>Last Updated</th><th>Actions</th></tr>${W().providers.map(p => `<tr><td><b>${esc(p.title)}</b><div class="small muted mono">${esc(p.pid || p.id)}</div></td><td>${esc(p.type)}</td><td>${esc(p.desc)}</td><td><ui5-tag design="${p.status === 'Created' ? 'Positive' : p.status === 'Error' ? 'Negative' : 'Information'}">${esc(p.status)}</ui5-tag></td><td>${fmtDate(p.updated)}</td><td><ui5-button design="Transparent" icon="refresh" tooltip="Update content" data-cb="${cb(() => { p.status = 'Updating'; p.updated = now(); later(1500, () => { p.status = 'Created'; }); commit('Updating content'); })}"></ui5-button><ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => form({ title: 'Edit Content Provider', size: 'sm', fields: [{ name: 'title', label: 'Title', req: true, value: p.title }, { name: 'desc', label: 'Description', value: p.desc }], onSubmit: v => { p.title = v.title; p.desc = v.desc; commit('Saved'); } }))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Remove" data-cb="${cb(() => confirmDlg('Remove Content Channel', `Remove ${p.title}? Its content items are removed from the subaccount.`, () => { W().providers.splice(W().providers.indexOf(p), 1); W().content = W().content.filter(c => c.provider !== p.title); commit('Removed'); }, 'Remove', true))}"></ui5-button></td></tr>`).join('')}</table></div>`;
  }
  function newProvider(dests) {
    form({ title: 'New Content Provider', size: 'wide', fields: [{ name: 'title', label: 'Title', req: true }, { name: 'desc', label: 'Description' }, { name: 'pid', label: 'ID', req: true, hint: 'Unique ID; cannot be changed later.' },
      { name: 'dt', label: 'Design-Time Destination', type: 'select', req: true, options: dests }, { name: 'rt', label: 'Runtime Destination', type: 'select', req: true, value: 'Same as design-time', options: ['Same as design-time', ...dests], placeholder: false }, { name: 'rto', label: 'Runtime Destination for OData', type: 'select', value: 'Same as runtime destination', options: ['Same as runtime destination', ...dests], placeholder: false },
      { name: 'mode', label: 'Content Addition Mode', type: 'radio', value: 'manual', options: [{ v: 'manual', l: 'Manually add content items' }, { v: 'auto', l: 'Automatically add all content items' }] }],
    submit: 'Save', onSubmit: v => {
      if (!/^[A-Za-z0-9_]+$/.test(v.pid)) return 'The ID can contain letters, numbers and underscores';
      const p = { id: uid('p'), pid: v.pid, title: v.title, desc: v.desc || `Content from ${v.dt}`, type: 'Content Provider', status: 'Creating', dest: v.dt, updated: now(), items: [{ type: 'App', title: `${v.title}: Manage Sales Orders`, sub: 'Fiori app', icon: 'sales-order' }, { type: 'App', title: `${v.title}: Customer 360° View`, sub: 'Fiori app', icon: 'customer' }, { type: 'Role', title: `${v.title}: Sales Representative` }] };
      W().providers.push(p); W().imports.unshift({ id: uid('im'), what: `Content provider: ${v.title}`, file: v.dt, status: 'In Progress', t: now() });
      later(2500, () => { p.status = 'Created'; W().imports[0].status = 'Completed'; if (v.mode === 'auto') p.items.forEach(x => W().content.push(Object.assign({ id: uid('c'), provider: p.title, created: now(), desc: x.sub || '' }, x.type === 'App' ? { type: 'App', title: x.title, sub: x.sub, icon: x.icon, tech: 'SAPUI5', system: v.dt, params: [], semObj: slug(x.title).replace(/-/g, ''), action: 'display', tile: 'Static' } : { type: 'Role', title: x.title, apps: [], spaces: [] }))); });
      commit('Content provider created. Its content is being loaded.');
    } });
  }
  function newPackage() {
    form({ title: 'New Content Package', size: 'sm', fields: [{ name: 'src', label: 'Source', type: 'radio', value: 'zip', options: [{ v: 'zip', l: 'Upload a ZIP file' }, { v: 'url', l: 'From a URL (for example GitHub)' }] }, { name: 'f', label: 'ZIP file', type: 'file', show: v => v.src === 'zip', req: true }, { name: 'u', label: 'URL', show: v => v.src === 'url', value: 'https://github.com/SAP-samples/workzone-cards/releases/download/v1/package.zip' }],
      submit: 'Upload', onSubmit: v => {
        const name = String(v.f || v.u || 'package.zip').split('/').pop().replace(/\.zip$/i, '');
        const p = { id: uid('p'), title: name, desc: 'Content package with cards and a role', type: 'Content Package', status: 'Creating', dest: '-', updated: now(), items: [{ type: 'Role', title: `${name} Viewer` }] };
        W().providers.push(p); W().imports.unshift({ id: uid('im'), what: `Content package: ${name}`, file: String(v.f || v.u), status: 'In Progress', t: now() });
        later(2500, () => { p.status = 'Created'; W().imports[0].status = 'Completed'; W().content.push({ id: uid('cd'), type: 'Card', title: `${name}: Sales Pipeline`, provider: `Content Package: ${name}`, desc: 'Opportunities by stage', cardType: 'Analytical', data: [['Lead', 12], ['Qualified', 7], ['Won', 4]] }); });
        commit('Content package uploaded');
      } });
  }
  function imports() {
    return `<div class="wz-head"><h1>Import Monitor</h1></div>${learn('Imports of sites, content providers and content packages run in the background. The Import Monitor shows their status.', 'help')}<div class="wz-card"><table class="wz-tbl"><tr><th>Imported Item</th><th>Source</th><th>Status</th><th>Started</th></tr>${W().imports.map(i => `<tr><td>${esc(i.what)}</td><td class="small">${esc(i.file)}</td><td><ui5-tag design="${i.status === 'Completed' ? 'Positive' : i.status === 'Failed' ? 'Negative' : 'Information'}">${esc(i.status)}</ui5-tag></td><td>${new Date(i.t).toLocaleString()}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No imports yet</td></tr>'}</table></div>`;
  }
  function settings(ctx) {
    const T = ['Error Log', 'Notifications', 'Alias Mapping', 'Security Headers', 'Neo Site Conversion', 'Identity Provisioning']; const t = T.find(x => slug(x) === ctx.parts[1]) || T[0]; const c = W().cfg;
    let body = '';
    if (t === 'Error Log') body = `<p class="small">Approuter errors of the last 24 hours.</p><table class="wz-tbl"><tr><th>Time</th><th>Code</th><th>Message</th><th>User</th></tr>${W().errlog.map(e => `<tr><td>${new Date(e.t).toLocaleString()}</td><td>${e.code}</td><td class="small">${esc(e.msg)}</td><td>${esc(e.user)}</td></tr>`).join('')}</table>`;
    if (t === 'Notifications') body = `<div class="wz-f"><ui5-label show-colon>Authentication Identifier</ui5-label><ui5-select data-chg="${cb(el => { c.notifId = el.selectedOption.value; save(); })}">${['Email', 'User ID'].map(o => `<ui5-option ${c.notifId === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select></div><ui5-button design="Emphasized" id="wzGenCred" data-cb="${cb(() => { c.creds = { host: 'https://notifications.cfapps.eu10.hana.ondemand.com', id: 'sb-' + guid(), secret: guid().replace(/-/g, '') }; commit('Credentials generated'); })}">Generate Credentials</ui5-button>${c.creds ? `<div class="wz-card"><div class="small">Use these in a destination (OAuth2ClientCredentials) for apps that publish notifications.</div><div class="mono small">Host: ${esc(c.creds.host)}<br>Client ID: ${esc(c.creds.id)}<br>Client Secret: ${esc(c.creds.secret)}</div></div>` : ''}`;
    if (t === 'Alias Mapping') body = `<p class="small">Map back-end system aliases of manually integrated apps to runtime destinations.</p><table class="wz-tbl"><tr><th>System Alias</th><th>Runtime Destination</th><th></th></tr>${c.alias.map((a, i) => `<tr><td>${esc(a.a)}</td><td>${esc(a.d)}</td><td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { c.alias.splice(i, 1); commit(); })}"></ui5-button></td></tr>`).join('')}</table><ui5-button icon="add" data-cb="${cb(() => form({ title: 'Add Alias Mapping', size: 'sm', fields: [{ name: 'a', label: 'System Alias', req: true }, { name: 'd', label: 'Runtime Destination', type: 'select', req: true, options: (Cockpit.SA('sa-build').dests || []).map(x => x.name) }], onSubmit: v => { c.alias.push({ a: v.a, d: v.d }); commit('Mapping added'); } }))}">Add</ui5-button>`;
    if (t === 'Security Headers') body = `<p class="small">HTTP security headers restrict what the browser and server allow while your site runs.</p><table class="wz-tbl"><tr><th>Header</th><th>Value</th><th></th></tr>${c.headers.map((a, i) => `<tr><td class="mono">${esc(a.h)}</td><td class="mono small">${esc(a.v)}</td><td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { c.headers.splice(i, 1); commit(); })}"></ui5-button></td></tr>`).join('')}</table><ui5-button icon="add" data-cb="${cb(() => form({ title: 'Add Security Header', size: 'sm', fields: [{ name: 'h', label: 'Header', type: 'select', req: true, options: ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy'] }, { name: 'v', label: 'Value', req: true, value: "frame-ancestors 'self'" }], onSubmit: v => { c.headers.push({ h: v.h, v: v.v }); commit('Header added'); } }))}">Add</ui5-button>`;
    if (t === 'Neo Site Conversion') body = `<p class="small">Convert sites exported from the Neo environment when you import them into Cloud Foundry.</p><ui5-switch ${c.neo ? 'checked' : ''} data-chg="${cb(el => { c.neo = el.checked; save(); toast(el.checked ? 'Neo site conversion is on' : 'Neo site conversion is off'); })}"></ui5-switch> Convert imported Neo sites`;
    if (t === 'Identity Provisioning') body = `<p class="small">Connect the subaccount with SAP Cloud Identity Services - Identity Provisioning, so users and their roles from remote content providers are provisioned.</p><ui5-switch ${c.ips ? 'checked' : ''} data-chg="${cb(el => { c.ips = el.checked; save(); toast(el.checked ? 'Identity Provisioning connected' : 'Identity Provisioning disconnected'); })}"></ui5-switch> Enable Identity Provisioning`;
    return `<div class="wz-head"><h1>Settings</h1></div><div class="wz-tabs big">${T.map(x => `<a class="${x === t ? 'on' : ''}" href="${H('settings/' + slug(x))}">${x}</a>`).join('')}</div><div class="wz-card">${body}</div>`;
  }

  /* ---------- product ---------- */
  function nav(ctx) {
    if (ctx.parts[0] === 'site') return null;
    return [{ label: 'Site Directory', icon: 'world', href: H('sites') }, { label: 'Content Manager', icon: 'tree', href: H('content') }, { label: 'Channel Manager', icon: 'connected', href: H('channels') }, { label: 'Import Monitor', icon: 'download-from-cloud', href: H('imports') }, { label: 'Settings', icon: 'settings', href: H('settings') }];
  }
  function page(ctx) {
    const [p = 'sites', id] = ctx.parts;
    const P = Products.workzone; P.shell = p === 'site' ? 'wzs' : 'classic';
    const sa = Cockpit.SA('sa-build');
    if (!sa || !Cockpit.hasRc(sa, ['Launchpad_Admin'])) { P.shell = 'classic'; return `<ui5-message-strip design="Negative" hide-close-button>You need the Launchpad_Admin role collection to open the Site Manager.</ui5-message-strip>` + learn(`Assign it in the <a href="#/cockpit/sa/sa-build/rcs">cockpit › Security › Role Collections</a>.`); }
    ensure();
    if (p === 'site') return WZ.sitePage(id, ctx);
    if (p === 'site-settings') return siteSettings(id, ctx);
    if (p === 'content') return id ? editor(id) : content(ctx);
    if (p === 'channels') return channels();
    if (p === 'imports') return imports();
    if (p === 'settings') return settings(ctx);
    return sites();
  }
  Products.workzone = { title: 'SAP Build Work Zone, standard edition', shell: 'classic', homeHash: '#/workzone', sub: ctx => ctx.parts[0] === 'site' ? '' : 'Site Manager', nav, page, joule: ctx => ctx && ctx.parts[0] === 'site' && (W().sites.find(x => x.id === ctx.parts[1]) || {}).joule ? 'site' : null };
})();
