/* SAP Build Work Zone, standard edition (dummy): Site Manager (Site Directory, Content Manager, Channel Manager, Settings) and a site runtime. */
'use strict';
(function () {
  const base = '#/workzone';
  const W = () => S.wz;
  const UI = { cmTab: 'my', q: '' };
  const H = p => `${base}/${p}`;
  function nav(ctx) {
    if (ctx.parts[0] === 'site') return null;
    return [{ sect: 'Site Manager' }, { label: 'Site Directory', icon: '🗂', href: H('sites') }, { label: 'Content Manager', icon: '🧩', href: H('content') }, { label: 'Channel Manager', icon: '📡', href: H('channels') }, { label: 'Settings', icon: '⚙', href: H('settings') }];
  }
  function page(ctx) {
    const [p = 'sites', id] = ctx.parts;
    const sa = Cockpit.SA('sa-build');
    if (!sa || !Cockpit.hasRc(sa, ['Launchpad_Admin'])) return `<div class="banner err">You need the Launchpad_Admin role collection to open the Site Manager.</div>` + learn(`Assign it in the <a href="#/cockpit/sa/sa-build/users">BTP cockpit → Build-Dev → Users</a>.`);
    if (p === 'site') return siteRuntime(id, ctx);
    const f = { sites, 'site-settings': siteSettings, content, channels, settings }[p];
    return f ? f(id, ctx) : 'Unknown page';
  }
  function sites() {
    return learn('<b>SAP Build Work Zone, standard edition</b> builds launchpad <b>sites</b>: a home page with tiles for apps, grouped and filtered by <b>roles</b>. The Site Manager has four tools: Site Directory, Content Manager, Channel Manager and Settings. Joule is switched on per site.') +
      head('Site Directory', btn('+ Create Site', () => form({ title: 'Create Site', fields: [{ name: 'name', label: 'Site Name', req: true }], submit: 'Create', onSubmit: v => { const s = { id: uid('site'), name: v.name, alias: slug(v.name), desc: '', created: now(), theme: 'Light', joule: false, spaces: false }; W().sites.push(s); commit('Site created'); go(H('site-settings/' + s.id)); } }), 'primary')) +
      `<div class="cards">${W().sites.map(s => `<div class="tile"><div class="row"><div class="icon-box">🌐</div><div><h3 style="margin:0">${esc(s.name)}</h3><div class="small muted">Alias: ${esc(s.alias)} · ${fmtDate(s.created)}</div></div><span class="dots right" data-menu="1" data-cb="${cb(el => showMenu(el, [{ label: 'Go to site', fn: () => go(H('site/' + s.id)) }, { label: 'Settings', fn: () => go(H('site-settings/' + s.id)) }, { label: 'Delete', fn: () => confirmDlg('Delete Site', `Delete ${esc(s.name)}?`, () => { W().sites = W().sites.filter(x => x !== s); commit('Deleted'); }, 'Delete', true) }]))}">⋯</span></div>
        <p class="meta">${esc(s.desc || 'No description')}</p><div class="row">${btn('Go to site ↗', () => go(H('site/' + s.id)), 'primary sm')}${btn('Settings', () => go(H('site-settings/' + s.id)), 'sm')}${s.joule ? badge('Joule on', 'ok') : ''}</div></div>`).join('')}</div>`;
  }
  function siteSettings(id) {
    const s = W().sites.find(x => x.id === id); if (!s) return 'Not found';
    const joule = Cockpit.SA('sa-build').subs.some(x => x.svc === 'joule' && x.status === 'Subscribed');
    return crumbs([{ label: 'Site Directory', href: H('sites') }, { label: s.name }]) + head(`Site Settings: ${esc(s.name)}`, btn('Edit', () => form({ title: 'Edit Site Settings', fields: [{ name: 'name', label: 'Site Name', req: true, value: s.name }, { name: 'alias', label: 'Alias', value: s.alias }, { name: 'desc', label: 'Description', value: s.desc }, { name: 'theme', label: 'Theme', type: 'select', placeholder: false, value: s.theme, options: ['Light', 'Dark', 'High contrast'] }, { name: 'spaces', label: 'Display: Spaces and Pages - New Experience', type: 'checkbox', value: s.spaces, hint: 'Off: the classic home page with groups. On: spaces and pages.' }, { name: 'joule', label: 'Enable Joule', type: 'checkbox', value: s.joule, hint: joule ? 'Joule is subscribed in this subaccount.' : 'Subscribe to Joule in the BTP cockpit first.' }], submit: 'Save', onSubmit: v => { Object.assign(s, { name: v.name, alias: v.alias, desc: v.desc, theme: v.theme, spaces: v.spaces, joule: v.joule && joule }); commit('Saved'); } }), 'primary') + btn('Go to site ↗', () => go(H('site/' + s.id)))) +
      `<div class="card">${kv([['Site Name', esc(s.name)], ['Alias', esc(s.alias)], ['URL', `<span class="mono small">https://acme-build-dev.launchpad.cfapps.eu10.hana.ondemand.com/site/${esc(s.alias)}</span>`], ['Theme', esc(s.theme)], ['Display', s.spaces ? 'Spaces and Pages - New Experience' : 'Groups (classic)'], ['Joule', s.joule ? 'Enabled' : 'Disabled'], ['Created On', fmtDate(s.created)]])}</div>`;
  }
  function content(id, ctx) {
    const t = ctx.q.tab || 'my'; const list = W().content.filter(c => !UI.q || c.title.toLowerCase().includes(UI.q.toLowerCase()));
    const editor = (type, c) => {
      const apps = W().content.filter(x => x.type === 'App').map(x => ({ v: x.id, l: x.title }));
      const fields = type === 'App' ? [{ name: 'title', label: 'Title', req: true }, { name: 'sub', label: 'Subtitle' }, { name: 'desc', label: 'Description' }, { name: 'icon', label: 'Icon (emoji in this dummy)', value: '📄' }, { name: 'open', label: 'Open App', type: 'select', placeholder: false, options: ['In place', 'In a new tab'] }, { name: 'tech', label: 'App UI Technology', type: 'select', placeholder: false, value: 'URL', options: ['URL', 'SAPUI5', 'GUI for HTML', 'Web Dynpro ABAP'] }, { name: 'url', label: 'URL', req: true, show: v => v.tech === 'URL' }, { name: 'sys', label: 'System', type: 'select', show: v => v.tech !== 'URL', options: ['S4H-DEV', 'SF-TEST'] }, { name: 'semObj', label: 'Navigation: Semantic Object', req: true }, { name: 'action', label: 'Navigation: Action', req: true, value: 'display' }]
        : [{ name: 'title', label: 'Title', req: true }, { name: 'desc', label: 'Description' }, { name: 'apps', label: type === 'Role' ? 'Assignments: apps this role can see' : 'Assignments: apps', type: 'checks', options: apps }];
      form({ title: `${c ? 'Edit' : 'New'} ${type}`, size: 'wide', values: c ? Object.assign({}, c) : {}, fields, submit: 'Save', onSubmit: v => { const o = Object.assign(c || { id: uid('c'), type, provider: 'Content Manager' }, v); if (!c) W().content.push(o); commit('Saved'); } });
    };
    return learn('<b>Content</b>: <b>apps</b> (with a URL or a UI5 app and a semantic object + action for navigation), grouped into <b>catalogs</b> (what a role may use) and <b>groups</b> (how tiles are shown). A <b>role</b> decides who sees which apps; assign apps to the role <b>Everyone</b> to show them to all users. The roles appear in the BTP cockpit as role collections you assign to users.') +
      head('Content Manager', menuBtn('+ New', ['App', 'Catalog', 'Group', 'Role'].map(x => ({ label: x, fn: () => editor(x) })), 'primary')) +
      tabs([{ id: 'my', label: 'My Content' }, { id: 'explorer', label: 'Content Explorer' }], t, x => H('content') + '?tab=' + x) +
      (t === 'my' ? `<div class="toolbar">${searchBox(UI.q, v => { UI.q = v; render(); })}</div>` + table([{ h: 'Title', f: c => `${c.icon ? c.icon + ' ' : ''}<b>${esc(c.title)}</b>` }, { h: 'Type', f: c => esc(c.type) }, { h: 'Description', f: c => esc(c.sub || c.desc || '') }, { h: 'Content Provider', f: c => esc(c.provider) }, { h: 'Assignments', f: c => c.apps ? c.apps.map(a => esc((W().content.find(x => x.id === a) || {}).title || '')).join(', ') : '-' }, { h: '', f: c => `<a data-cb="${cb(() => editor(c.type, c))}">Edit</a> · <a data-cb="${cb(() => { W().content = W().content.filter(x => x !== c); commit('Deleted'); })}">Delete</a>` }], list)
        : `<div class="cards">${W().providers.map(p => `<div class="tile" data-cb="${cb(() => infoDlg(p.title, `<p>${esc(p.desc)}</p><p class="small muted">Select items and choose "Add to My Content". The dummy adds a sample app.</p>${btn('Add to My Content', () => { W().content.push({ id: uid('c'), type: 'App', title: p.title + ' app', sub: 'From ' + p.title, provider: p.title, icon: '📦' }); $$('.overlay').forEach(o => o.remove()); commit('Added to My Content'); }, 'primary')}`))}"><h3>${esc(p.title)}</h3><div class="meta">${esc(p.desc)}</div></div>`).join('')}</div>`);
  }
  function channels() {
    return learn('The <b>Channel Manager</b> lists content providers: SAP Build Process Automation, HTML5 apps from your subaccount, or remote systems such as S/4HANA (through destinations). Their apps and roles then appear in the Content Explorer.') +
      head('Channel Manager', btn('+ New', () => form({ title: 'New Content Provider', fields: [{ name: 'title', label: 'Title', req: true }, { name: 'id', label: 'ID', req: true }, { name: 'desc', label: 'Description' }, { name: 'dt', label: 'Design-Time Destination', type: 'select', req: true, options: (Cockpit.SA('sa-build').dests || []).map(d => d.name) }, { name: 'rt', label: 'Runtime Destination', type: 'select', options: ['Same as design-time', ...(Cockpit.SA('sa-build').dests || []).map(d => d.name)] }, { name: 'mode', label: 'Content Addition Mode', type: 'radio', value: 'Manual', options: [{ v: 'Manual', l: 'Manually add content', d: 'Pick items in the Content Explorer' }, { v: 'Auto', l: 'Automatically add all content' }] }], onSubmit: v => { const p = { id: v.id, title: v.title, desc: v.desc, status: 'Creating', dest: v.dt, updated: now() }; W().providers.push(p); commit('Content provider is being created'); later(2500, () => { p.status = 'Created'; }); } }), 'primary')) +
      table([{ h: 'Title', f: p => `<b>${esc(p.title)}</b>` }, { h: 'Description', f: p => esc(p.desc) }, { h: 'Status', f: p => badge(p.status) }, { h: 'Destination', f: p => esc(p.dest) }, { h: 'Last Updated', f: p => fmtDate(p.updated) }, { h: '', f: p => `<a data-cb="${cb(() => { p.updated = now(); commit('Refreshed'); })}">⟳ Refresh</a>` }], W().providers);
  }
  function settings() { return head('Settings') + `<div class="card"><h3 style="margin-top:0">Identity Provisioning</h3><p class="small muted">Sync users and their role assignments from SAP Cloud Identity Services, so roles from remote content providers reach users.</p></div><div class="card"><h3 style="margin-top:0">Alias</h3><p class="small muted">Default site and URL aliases.</p></div>`; }

  function siteRuntime(id, ctx) {
    const s = W().sites.find(x => x.id === id); if (!s) return 'Not found';
    const everyone = W().content.find(c => c.type === 'Role' && c.everyone); const visible = new Set(W().content.filter(c => c.type === 'Role').flatMap(c => c.apps || []));
    const groups = W().content.filter(c => c.type === 'Group'); const g = ctx.q.g || (groups[0] && groups[0].id);
    const app = ctx.q.app && W().content.find(c => c.id === ctx.q.app);
    const tiles = list => `<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">${list.map(a => `<div class="tile" style="min-height:140px" data-cb="${cb(() => go(`${H('site/' + s.id)}?g=${g}&app=${a.id}`))}"><b>${esc(a.title)}</b><div class="small muted">${esc(a.sub || '')}</div><div style="font-size:30px;margin-top:18px">${a.icon || '📄'}</div></div>`).join('') || '<p class="muted">No apps in this group are visible to you.</p>'}</div>`;
    const dark = s.theme === 'Dark';
    const appsIn = grp => (grp.apps || []).map(i => W().content.find(c => c.id === i)).filter(a => a && visible.has(a.id));
    return `<div style="${dark ? 'background:#1d2630;color:#e9eef3;' : ''}min-height:100%;margin:-16px -24px;padding:16px 24px">
      <div class="row" style="margin-bottom:10px"><a href="${H('sites')}">← Site Manager</a><span class="muted small">You are viewing the site as an end user.</span></div>
      <h1>${esc(s.name)}</h1>
      ${app ? `<div class="card" style="margin-top:14px"><div class="row"><h2 style="margin:0">${esc(app.title)}</h2><a class="right" href="${H('site/' + s.id)}?g=${g}">Close app</a></div><p class="muted">The app "${esc(app.title)}" would open here (${esc(app.url || `#${app.semObj}-${app.action}`)}). Dummy.</p></div>`
        : `<div class="tabs">${groups.map(x => `<a class="${x.id === g ? 'on' : ''}" href="${H('site/' + s.id)}?g=${x.id}">${esc(x.title)}</a>`).join('')}</div>${tiles(groups.find(x => x.id === g) ? appsIn(groups.find(x => x.id === g)) : [])}`}
      ${!everyone ? '<div class="banner warn">No Everyone role found.</div>' : ''}</div>` + (s.joule ? '' : '') ;
  }
  Products.workzone = { title: 'Work Zone', homeHash: '#/workzone', sub: ctx => ctx.parts[0] === 'site' ? 'site' : 'Site Manager', nav, page, joule: ctx => ctx && ctx.parts[0] === 'site' && (W().sites.find(x => x.id === ctx.parts[1]) || {}).joule ? 'site' : null };
})();
