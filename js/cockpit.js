/* BTP Cockpit: global account, directories, subaccounts, entitlements, services, security, connectivity. */
'use strict';
window.Cockpit = window.Cockpit || { GA: {}, DIRP: {}, SAP: {} };
(function () {
  const CK = { search: '', region: 'All', view: 'tiles', tab: 'all', mkSearch: '', mkType: 'All', mkCat: 'All', mkEnv: 'All', edit: null, selUser: null, entityAssign: null, svcSearch: '', commercial: false };
  const SA = id => S.subaccounts.find(s => s.id === id);
  const DIR = id => S.directories.find(d => d.id === id);
  const base = '#/cockpit';
  const saH = (sa, p = 'overview') => `${base}/sa/${sa.id}/${p}`;
  const entKind = e => e.kind || planOf(e.svc, e.plan).kind;
  const entKey = e => `${e.svc}:${e.plan}:${entKind(e)}`;
  const gaQuota = k => S.ga.quota[k];
  const assignedTotal = k => S.subaccounts.reduce((n, s) => n + s.ents.filter(e => entKey(e) === k).reduce((m, e) => m + (e.qty || 0), 0), 0);
  const qtyLabel = q => q == null ? '1 shared unit' : q;
  const remaining = k => gaQuota(k) == null ? 'Unlimited' : gaQuota(k) - assignedTotal(k);
  const meIn = sa => sa.users.find(u => u.email === S.me.email);
  const hasRc = (sa, names) => { const u = meIn(sa); return !!u && u.rcs.some(r => names.includes(r)); };
  const isEntitled = (sa, tech, plan, kind) => sa.ents.some(e => e.svc === tech && e.plan === plan && entKind(e) === kind);
  const parentName = id => id ? DIR(id).name : S.ga.name + ' (global account)';

  /* ---------------- navigation (order and names as in the real cockpit side navigation) ---------------- */
  function nav(ctx) {
    const [lvl, id] = ctx.parts;
    const top = [{ label: 'Home', icon: 'home', href: `${base}/ga/home`, match: '#/cockpit/ga/home' }, { label: 'Favorites & Recent', icon: 'unfavorite', href: `${base}/ga/favorites` }];
    if (lvl === 'sa' && SA(id)) {
      const sa = SA(id); const h = p => saH(sa, p);
      const items = [...top, { sect: 'Subaccount' }, { label: 'Overview', icon: 'org-chart', href: h('overview') },
        { label: 'Services', icon: 'cart', children: [{ label: 'Service Marketplace', href: h('marketplace') }, { label: 'Instances and Subscriptions', href: h('instances') }] }];
      if (sa.cf) items.push({ label: 'Cloud Foundry', icon: 'cloud', children: [{ label: 'Spaces', href: h('spaces') }, { label: 'Space Quotas', href: h('spacequotas') }, { label: 'Org Members', href: h('orgmembers') }] });
      items.push({ label: 'HTML5 Applications', icon: 'source-code', href: h('html5') },
        { label: 'Connectivity', icon: 'connected', children: [{ label: 'Destinations', href: h('destinations') }, { label: 'Destination Certificates', href: h('destcerts') }, { label: 'Destination Trust', href: h('desttrust') }, { label: 'Cloud Connectors', href: h('connectors') }] },
        { label: 'Security', icon: 'shield', children: [{ label: 'Users', href: h('users') }, { label: 'Role Collections', href: h('rcs') }, { label: 'Roles', href: h('roles') }, { label: 'Trust Configuration', href: h('trust') }, { label: 'Encryption', href: h('encryption') }, { label: 'Settings', href: h('settings') }] },
        { label: 'Entitlements', icon: 'request', href: h('entitlements') }, { label: 'Usage Analytics', icon: 'line-chart', href: h('usage') }, ...legalNav());
      return items;
    }
    if (lvl === 'dir' && DIR(id)) {
      const d = DIR(id); const h = p => `${base}/dir/${d.id}/${p}`;
      return [...top, { sect: 'Directory' }, { label: 'Overview', icon: 'detail-view', href: h('overview') }, { label: 'Users', icon: 'employee-lookup', href: h('users') },
        ...(d.manageUsers ? [{ label: 'Role Collections', icon: 'group', href: h('rcs') }] : []),
        ...(d.manageEnt ? [{ label: 'Entitlements', icon: 'request', children: [{ label: 'Entity Assignments', href: h('entity-assignments') }, { label: 'Service Assignments', href: h('service-assignments') }] }] : []),
        { label: 'Usage Analytics', icon: 'line-chart', href: h('usage') }, ...legalNav()];
    }
    const h = p => `${base}/ga/${p}`;
    return [...top, { sect: 'Global Account' }, { label: 'Account Explorer', icon: 'org-chart', href: h('explorer') }, { label: 'Resource Providers', icon: 'it-host', href: h('providers') }, { label: 'Boosters', icon: 'paper-plane', href: h('boosters') },
      { label: 'System Landscape', icon: 'it-system', children: [{ label: 'Systems', href: h('systems') }, { label: 'Formations', href: h('formations') }, { label: 'Consent Requests', href: h('consent') }] },
      { label: 'Entitlements', icon: 'request', children: [{ label: 'Entity Assignments', href: h('entity-assignments') }, { label: 'Service Assignments', href: h('service-assignments') }] },
      { label: 'Security', icon: 'shield', children: [{ label: 'Users', href: h('users') }, { label: 'Role Collections', href: h('rcs') }, { label: 'Trust Configuration', href: h('trust') }] },
      { label: S.ga.commercial.includes('CPEA') ? 'Costs and Usage' : 'Usage', icon: 'line-chart', href: h('usage') },
      ...legalNav()];
  }
  function legalNav() {
    const h = p => `${base}/ga/legal/${p}`;
    return [{ label: 'Legal Information', icon: 'compare', fixed: true, children: [{ label: 'Configure Privacy Link', href: h('privacy-link') }, { label: 'Privacy', href: h('privacy') }, { label: 'Terms of Use', href: h('terms') }, { label: 'Legal Disclosure', href: h('disclosure') }, { label: 'Copyright and Trademarks', href: h('copyright') }, { label: 'Cookie Preferences', href: h('cookies') }] }];
  }
  /* context bar: <globe> global account ▾ / <folder> directory ▾ / <subaccount> subaccount ▾ (SAP Help, Navigate in the Cockpit).
     Each switcher lists the entities of that level; picking one keeps you on the same page type. */
  const SA_ICON = 'it-host'; const DIR_ICON = 'folder-blank';
  function crumb(sa, dir) {
    const sub = (CTX && CTX.parts && CTX.parts[2]) || 'overview';
    const list = [{ icon: 'world', label: S.ga.name, href: `${base}/ga/explorer`, switchTip: 'Switch Global Account',
      switcher: () => ({ title: 'Global Accounts', items: [{ label: S.ga.name, sub: `Subdomain: ${S.ga.subdomain}`, icon: 'world', current: true, href: `${base}/ga/explorer` }], footer: [{ label: 'Switch Global Account', fn: () => window.Cockpit.switchGa && window.Cockpit.switchGa() }] }) }];
    const path = []; let d = sa ? (sa.dir && DIR(sa.dir)) : dir; while (d) { path.unshift(d); d = d.parent ? DIR(d.parent) : null; }
    path.forEach(x => list.push({ icon: DIR_ICON, label: x.name, href: `${base}/dir/${x.id}/overview`, switchTip: 'Switch Directory',
      switcher: () => ({ title: 'Directories', items: S.directories.filter(o => o.parent === x.parent).map(o => ({ label: o.name, sub: o.manageEnt ? 'Directory (Managed)' : 'Directory', icon: DIR_ICON, current: o === x, href: `${base}/dir/${o.id}/${!sa && ['overview', 'users', 'usage', 'rcs'].includes(sub) ? sub : 'overview'}` })) }) }));
    if (sa) list.push({ icon: SA_ICON, label: sa.name, href: saH(sa), switchTip: 'Switch Subaccount',
      switcher: () => ({ title: 'Subaccounts', items: S.subaccounts.map(o => ({ label: o.name, sub: region(o.region).label, icon: SA_ICON, current: o === sa, href: saH(o, ['overview', 'marketplace', 'instances', 'spaces', 'html5', 'destinations', 'destcerts', 'desttrust', 'connectors', 'users', 'rcs', 'roles', 'trust', 'encryption', 'settings', 'entitlements', 'usage'].includes(sub) ? sub : 'overview') })) }) });
    return ctxBar(list);
  }
  /* favorites (the star in each page header) and recently visited entities, kept with the home screen data */
  const favList = () => { window.Cockpit.ensure && window.Cockpit.ensure(); return S.ga.home.favs; };
  const isFavE = (kind, id) => favList().some(f => f.kind === kind && f.id === id);
  function toggleFavE(kind, id) { const on = isFavE(kind, id); S.ga.home.favs = on ? favList().filter(f => !(f.kind === kind && f.id === id)) : [...favList(), { kind, id }]; commit(on ? 'Removed from Favorites' : 'Added to Favorites'); }
  function entOf(ctx) { const [lvl = 'ga', id] = ctx.parts; return lvl === 'sa' && SA(id) ? { kind: 'sa', id } : lvl === 'dir' && DIR(id) ? { kind: 'dir', id } : { kind: 'ga', id: S.ga.id }; }
  function noteVisit(kind, id) {
    if (!S.ga.recent) S.ga.recent = [];
    const l = S.ga.recent; if (l[0] && l[0].kind === kind && l[0].id === id) { l[0].at = now(); return; }
    const i = l.findIndex(r => r.kind === kind && r.id === id); if (i >= 0) l.splice(i, 1);
    l.unshift({ kind, id, at: now() }); if (l.length > 12) l.length = 12;
  }

  /* ---------------- page dispatcher ---------------- */
  function page(ctx) {
    const [lvl = 'ga', id, sub, extra] = ctx.parts;
    if (lvl === 'ga' || !lvl) return gaPage(id || 'home', ctx);
    if (lvl === 'dir') { const d = DIR(id); if (!d) return missing(); noteVisit('dir', d.id); return dirPage(d, sub || 'overview', extra, ctx); }
    if (lvl === 'sa') { const sa = SA(id); if (!sa) return missing(); noteVisit('sa', sa.id); return saPage(sa, sub || 'overview', extra, ctx); }
    return missing();
  }
  const missing = () => `<div class="banner warn">That account no longer exists in this dummy. <a href="${base}/ga/explorer">Back to the Account Explorer</a></div>`;

  /* ================= GLOBAL ACCOUNT ================= */
  function gaPage(p, ctx) {
    const c = crumb();
    if (window.Cockpit.GA[p]) { const r = window.Cockpit.GA[p](ctx); return r && typeof r === 'object' ? Object.assign({}, r, { html: c + r.html }) : c + r; }
    const fn = { explorer, providers, boosters, systems, formations, consent, 'entity-assignments': entityAssignments, 'service-assignments': serviceAssignments, users: () => usersPage(S.ga, 'Global Account', S.ga.name), rcs: () => rcsPage(S.ga, 'Global Account', S.ga.name, 'ga'), trust: gaTrust, usage: gaUsage, rc: () => rcDetail(S.ga, ctx.parts[2], 'ga') }[p];
    return c + (fn ? fn(ctx) : missing());
  }

  function explorer() {
    const dirs = S.directories; const subs = S.subaccounts;
    const match = s => (!CK.search || s.name.toLowerCase().includes(CK.search.toLowerCase())) && (CK.region === 'All' || s.region === CK.region);
    const saTile = s => `<div class="tile" data-cb="${cb(() => go(saH(s)))}">
        <div class="row"><h3 style="margin:0">◎ ${esc(s.name)}</h3><span class="dots right" data-menu="1" data-cb="${cb(el => showMenu(el, saMenu(s)))}">⋯</span></div>
        <div class="kv" style="margin-top:8px"><span>Provider:</span><span>${esc(region(s.region).provider)}</span><span>Region:</span><span>${esc(region(s.region).label)}</span><span>Environment:</span><span>Multi-Environment</span>${s.dir ? `<span>Directory:</span><span>${esc(DIR(s.dir).name)}</span>` : ''}${s.labels.length ? `<span>Labels:</span><span>${s.labels.map(l => `<span class="pill">${esc(l)}</span>`).join('')}</span>` : ''}</div></div>`;
    const rows = []; const walk = (parent, depth) => { dirs.filter(d => d.parent === parent).forEach(d => { rows.push({ kind: 'Directory', o: d, depth }); walk(d.id, depth + 1); subs.filter(s => s.dir === d.id && match(s)).forEach(s => rows.push({ kind: 'Subaccount', o: s, depth: depth + 1 })); }); };
    walk(null, 0); subs.filter(s => !s.dir && match(s)).forEach(s => rows.push({ kind: 'Subaccount', o: s, depth: 0 }));
    const tree = table([
      { h: 'Name', f: r => `<span style="padding-left:${r.depth * 22}px">${r.kind === 'Directory' ? '📁' : '◎'} <a href="${r.kind === 'Directory' ? `${base}/dir/${r.o.id}/overview` : saH(r.o)}">${esc(r.o.name)}</a></span>` },
      { h: 'Type', f: r => r.kind === 'Directory' ? `Directory${r.o.manageEnt ? ' (Managed)' : ''}` : 'Subaccount' },
      { h: 'Region', f: r => r.kind === 'Subaccount' ? esc(region(r.o.region).label) : '' },
      { h: 'Environment', f: r => r.kind === 'Subaccount' ? 'Multi-Environment' : '' },
      { h: 'Labels', f: r => (r.o.labels || []).map(l => `<span class="pill">${esc(l)}</span>`).join('') },
      { h: '', w: '40px', f: r => r.kind === 'Subaccount' ? `<span class="dots" data-menu="1" data-cb="${cb(el => showMenu(el, saMenu(r.o)))}">⋯</span>` : '' }], rows);
    return learn('<b class="k">Account model:</b> a <b>global account</b> holds <b>directories</b> (optional folders, up to 7 levels) and <b>subaccounts</b>. A subaccount sits in one <b>region</b> and is where you subscribe to apps and create service instances. Click a subaccount to enter it.') +
      head(`Global Account: ${esc(S.ga.name)} - Account Explorer`, menuBtn('Create', [{ label: 'Subaccount', fn: () => createSubaccount() }, { label: 'Directory', fn: createDirectory }], 'primary') + btn('Switch Global Account', () => toast('There is only one global account in this dummy'), 'ghost'),
        `All: ${plural(dirs.length, 'directory').replace('directorys', 'directories')}, ${plural(subs.length, 'subaccount')} | Subdomain: <span class="mono">${esc(S.ga.subdomain)}</span> | Commercial model: ${esc(S.ga.commercial)} | <a data-cb="${cb(auditLog)}">Open in Audit Log Viewer ↗</a>`) +
      `<div class="toolbar">${searchBox(CK.search, v => { CK.search = v; render(); })}
        <label class="small muted">Regions:</label><select style="width:220px" data-chg="${cb(el => { CK.region = el.value; render(); })}"><option>All</option>${REGIONS.map(r => `<option value="${r.code}" ${CK.region === r.code ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select>
        <span class="grow"></span>${seg(['Tree', 'Tiles'], CK.view === 'tiles' ? 'Tiles' : 'Tree', t => { CK.view = t.toLowerCase(); render(); })}</div>
       <div class="tabs"><a class="${CK.view !== 'tiles' ? 'on' : ''}" data-cb="${cb(() => { CK.view = 'tree'; render(); })}">Directories and Subaccounts (${dirs.length + subs.length})</a><a class="${CK.view === 'tiles' ? 'on' : ''}" data-cb="${cb(() => { CK.view = 'tiles'; render(); })}">Subaccounts (${subs.length})</a></div>
       ${CK.view === 'tiles' ? `<div class="cards">${subs.filter(match).map(saTile).join('') || '<div class="muted">No subaccounts match.</div>'}</div>` : tree}
       <p class="small muted" style="text-align:center;margin-top:24px">Learn how global accounts and subaccounts relate to each other and find recommendations for setting up your account model.</p>`;
  }
  function saMenu(s) {
    return [{ label: 'Go to Subaccount', fn: () => go(saH(s)) }, { label: 'Edit', fn: () => editSubaccount(s) }, { label: 'Create as New Subaccount', fn: () => createSubaccount(s) }, { label: 'Move', fn: () => moveSubaccount(s) }, null,
      { label: 'Delete', fn: () => deleteSubaccount(s) }];
  }
  function auditLog() {
    infoDlg('SAP Audit Log Viewer (dummy)', table([{ h: 'Time', f: r => r.t }, { h: 'User', f: r => r.u }, { h: 'Action', f: r => r.a }], [
      { t: fmtDate(new Date().toISOString()), u: S.me.email, a: 'Opened the account explorer' },
      { t: fmtDate('2026-10-03T14:40:41Z'), u: S.me.email, a: 'Subaccount LeaveApp-Dev created' },
      { t: fmtDate('2026-10-03T14:52:10Z'), u: 'alex.admin@example.com', a: 'Role collection Subaccount Administrator assigned to learner@example.com' }]) + '<p class="small muted">Every admin action (creating subaccounts, adding users, assigning quota) is recorded here.</p>', 'wide');
  }
  function createSubaccount(copyFrom) {
    form({
      title: copyFrom ? 'Create as New Subaccount' : 'Create Subaccount', size: 'wide',
      intro: copyFrom ? `Copies settings from <b>${esc(copyFrom.name)}</b>. Service instances and data are not copied.` : 'A subaccount lives in exactly one region. You cannot change the region later.',
      fields: [
        ...(copyFrom ? [{ name: 'src', label: 'Source Subaccount', type: 'readonly', value: copyFrom.name }] : []),
        { name: 'name', label: 'Display Name', req: true, placeholder: 'e.g. LeaveApp-Prod' },
        { name: 'desc', label: 'Description', type: 'textarea' },
        { name: 'region', label: 'Region', type: 'select', req: true, options: REGIONS.map(r => ({ v: r.code, l: r.label })), value: copyFrom ? copyFrom.region : '' },
        { name: 'subdomain', label: 'Subdomain', req: true, hint: 'Lowercase letters, digits and hyphens. Becomes part of the app URLs and cannot be changed.', validate: v => !/^[a-z0-9][a-z0-9-]{2,62}$/.test(v) ? 'Use 3-63 lowercase letters, digits or hyphens' : S.subaccounts.some(s => s.subdomain === v) ? 'This subdomain is already taken' : '' },
        { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: [{ v: '', l: S.ga.name + ' (global account)' }, ...S.directories.map(d => ({ v: d.id, l: d.name + ' (directory)' }))], value: copyFrom ? (copyFrom.dir || '') : '' },
        ...(copyFrom ? [{ name: 'copyEnts', label: 'Copy service plan assignments', type: 'switch', value: true }] : []),
        { name: 'adv', type: 'html', label: 'Advanced', html: '' },
        { name: 'prod', label: 'Used for production', type: 'checkbox', hint: 'Only a flag for SAP support and operations; it changes nothing technically.' },
        { name: 'beta', label: 'Enable beta features', type: 'checkbox', hint: 'Lets you use beta services. Never in production. Cannot be undone.' },
        { name: 'labels', label: 'Labels', placeholder: 'key:value, key:value', hint: 'Free labels to group and filter subaccounts.' }],
      live: (v, n) => n === 'name' ? { subdomain: (slug(S.ga.subdomain.replace(/-ga$/, '')) + '-' + slug(v.name)).slice(0, 50) + '-' + Math.random().toString(36).slice(2, 6) } : null,
      onSubmit: v => {
        const sa = { id: 'sa-' + uid(), name: v.name, desc: v.desc, subdomain: v.subdomain, region: v.region, dir: v.parent || null, usedForProd: v.prod, beta: v.beta, labels: v.labels ? v.labels.split(',').map(x => x.trim()).filter(Boolean) : [], created: now(),
          ents: copyFrom && v.copyEnts ? JSON.parse(JSON.stringify(copyFrom.ents)) : [], insts: [], subs: [], dests: [], cf: null, kyma: null,
          rcs: PLATFORM_RCS.map(r => ({ ...r, roles: r.roles.slice(), builtIn: true })), trust: [{ name: 'Default identity provider', origin: 'sap.default', protocol: 'OpenID Connect', status: 'Active', logon: true, shadow: true }],
          tokenValidity: { access: 43200, refresh: 604800 }, trustedDomains: [], connectors: [], tenantId: guid(), saId: guid(),
          users: [{ email: S.me.email, idp: 'Default identity provider', origin: 'sap.default', rcs: ['Subaccount Administrator'] }] };
        S.subaccounts.push(sa); commit(`Subaccount ${sa.name} created. You are its Subaccount Administrator.`);
      }
    });
  }
  function editSubaccount(s) {
    form({ title: `Edit Subaccount ${s.name}`, fields: [
      { name: 'name', label: 'Display Name', req: true, value: s.name }, { name: 'desc', label: 'Description', type: 'textarea', value: s.desc },
      { name: 'r', label: 'Region', type: 'readonly', value: region(s.region).label }, { name: 'sd', label: 'Subdomain', type: 'readonly', value: s.subdomain },
      { name: 'prod', label: 'Used for production', type: 'checkbox', value: s.usedForProd }, { name: 'beta', label: 'Enable beta features', type: 'checkbox', value: s.beta },
      { name: 'labels', label: 'Labels', value: s.labels.join(', ') }], submit: 'Save',
    onSubmit: v => { if (s.beta && !v.beta) return 'Beta features cannot be switched off again once enabled.'; Object.assign(s, { name: v.name, desc: v.desc, usedForProd: v.prod, beta: v.beta, labels: v.labels.split(',').map(x => x.trim()).filter(Boolean) }); commit('Saved'); } });
  }
  function moveSubaccount(s) {
    form({ title: `Move ${s.name}`, fields: [{ name: 'parent', label: 'Move to', type: 'select', placeholder: false, value: s.dir || '', options: [{ v: '', l: S.ga.name + ' (global account)' }, ...S.directories.map(d => ({ v: d.id, l: d.name }))] }], submit: 'Move',
      onSubmit: v => { s.dir = v.parent || null; commit('Subaccount moved'); } });
  }
  function deleteSubaccount(s) {
    form({ title: 'Delete Subaccount', html: `<div class="banner warn">Deleting removes all its service instances, subscriptions and data. In a real account you must delete subscriptions and instances first.</div>`, fields: [{ name: 'c', label: `Type ${s.name} to confirm`, req: true, validate: v => v !== s.name ? 'Name does not match' : '' }], submit: 'Delete',
      onSubmit: () => { S.subaccounts = S.subaccounts.filter(x => x !== s); commit('Subaccount deleted'); go(`${base}/ga/explorer`); } });
  }
  function createDirectory() {
    form({ title: 'Create Directory', intro: 'The cockpit supports multi-level directories (up to 7 levels).', fields: [
      { name: 'name', label: 'Display Name', req: true }, { name: 'desc', label: 'Description', type: 'textarea' },
      { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: [{ v: '', l: S.ga.name + ' (global account)' }, ...S.directories.map(d => ({ v: d.id, l: d.name }))] },
      { name: 'h', type: 'html', label: 'Advanced', html: '' },
      { name: 'ent', label: 'Manage Entitlements', type: 'checkbox', hint: 'Quota is allocated to the directory from the global account quota and is then available to its subaccounts. Only one directory in a path can manage entitlements.' },
      { name: 'auth', label: 'Manage Authorizations', type: 'checkbox', hint: 'Directory administrators can then manage users of this directory.' },
      { name: 'labels', label: 'Labels', placeholder: 'key:value' }],
    onSubmit: v => { S.directories.push({ id: 'dir-' + uid(), name: v.name, desc: v.desc, parent: v.parent || null, manageEnt: v.ent, manageAuth: v.auth, labels: v.labels ? v.labels.split(',').map(x => x.trim()) : [], created: now(), ents: [], users: [{ email: S.me.email, idp: 'Default identity provider', rcs: ['Directory Administrator'] }] }); commit('Directory created'); } });
  }

  function providers() {
    const list = S.ga.resourceProviders;
    return learn('Resource providers let SAP create resources (for example a PostgreSQL database) in <b>your own</b> hyperscaler account. You give the cloud credentials here.') +
      head('Resource Providers', btn('New Provider', newProvider, 'primary')) +
      table([{ h: 'Display Name', f: r => esc(r.name) }, { h: 'Provider', f: r => esc(r.provider) }, { h: 'Technical Name', f: r => esc(r.tech) }, { h: 'Description', f: r => esc(r.desc) }, { h: '', f: r => `<a data-cb="${cb(() => { S.ga.resourceProviders = list.filter(x => x !== r); commit('Deleted'); })}">Delete</a>` }], list, { empty: 'No resource providers yet. Click New Provider.' });
  }
  function newProvider() {
    form({ title: 'New Resource Provider', fields: [
      { name: 'provider', label: 'Provider', type: 'select', req: true, options: ['AWS', 'AZURE', 'GCP'] }, { name: 'name', label: 'Display Name', req: true }, { name: 'tech', label: 'Technical Name', req: true }, { name: 'desc', label: 'Description' },
      { name: 'k1', label: 'Access Key ID', show: v => v.provider === 'AWS' }, { name: 'k2', label: 'Secret Access Key', type: 'password', show: v => v.provider === 'AWS' }, { name: 'k3', label: 'VPC ID', show: v => v.provider === 'AWS' },
      { name: 'a1', label: 'Client (Application) ID', show: v => v.provider === 'AZURE' }, { name: 'a2', label: 'Client Secret', type: 'password', show: v => v.provider === 'AZURE' }, { name: 'a3', label: 'Tenant ID', show: v => v.provider === 'AZURE' }, { name: 'a4', label: 'Subscription ID', show: v => v.provider === 'AZURE' },
      { name: 'g1', label: 'Service Account Key (JSON)', type: 'textarea', show: v => v.provider === 'GCP' }],
    onSubmit: v => { S.ga.resourceProviders.push({ name: v.name, provider: v.provider, tech: v.tech, desc: v.desc }); commit('Resource provider created'); } });
  }

  function boosters() {
    const cats = [...new Set(BOOSTERS.map(b => b.cat))];
    return learn('A <b>booster</b> is a guided wizard that does several setup steps for you (entitlements, instances, subscriptions, role collections). Try <b>Set Up Generative AI Hub in SAP AI Core</b>: it really changes this dummy account.') +
      head('Boosters') + cats.map(c => `<h2>${esc(c)}</h2><div class="cards">${BOOSTERS.filter(b => b.cat === c).map(b => `<div class="tile"><div class="row"><div class="icon-box">🚀</div><h3 style="margin:0">${esc(b.name)}</h3></div><p class="meta">${esc(b.desc)}</p>${btn('Start', () => runBooster(b), 'primary sm')}</div>`).join('')}</div>`).join('');
  }
  function runBooster(b) {
    form({ title: b.name, size: 'wide', steps: [
      { title: 'Check Prerequisites', html: `<div class="banner ok">✓ You are a global account administrator.<br>✓ The needed entitlements are available in the global account.</div><p class="small muted">${esc(b.desc)}</p>` },
      { title: 'Configure Subaccount', fields: [{ name: 'sa', label: 'Subaccount', type: 'select', req: true, options: S.subaccounts.map(s => ({ v: s.id, l: `${s.name} (${region(s.region).label})` })) },
        { name: 'space', label: 'Cloud Foundry Space', type: 'select', options: v => (SA(v.sa)?.cf?.spaces || []).map(s => s.name), hint: 'Only needed for services bound to Cloud Foundry apps.' }] },
      { title: 'Review', review: true }], submit: 'Finish',
    onSubmit: v => {
      const sa = SA(v.sa); const steps = [];
      const ent = (t, p, q = 1) => { if (!isEntitled(sa, t, p, planOf(t, p).kind)) { sa.ents.push({ svc: t, plan: p, qty: q }); steps.push(`Entitlement ${svc(t).name} (${p}) added`); } };
      if (/Generative AI Hub/.test(b.name)) {
        ent('aicore', 'extended'); ent('ai-launchpad', 'standard');
        if (!sa.insts.some(i => i.svc === 'aicore')) { sa.insts.push({ id: guid(), name: 'aicore', svc: 'aicore', plan: 'extended', env: 'Other', space: '', status: 'Created', created: now(), keys: [{ name: 'aicore-key', created: now(), json: keyJson('aicore', sa) }], bindings: [] }); steps.push('Instance aicore (extended) created with key aicore-key'); }
        if (!sa.subs.some(x => x.svc === 'ai-launchpad')) { sa.subs.push({ svc: 'ai-launchpad', plan: 'standard', status: 'Subscribed', created: now() }); addAppRcs(sa, 'ai-launchpad'); steps.push('Subscribed to SAP AI Launchpad'); }
        const u = meIn(sa); ['ailaunchpad_genai_administrator', 'ailaunchpad_aicore_admin_editor', 'ailaunchpad_connections_editor'].forEach(r => { if (!u.rcs.includes(r)) u.rcs.push(r); }); steps.push('Role collections assigned to you');
      } else if (/Business Application Studio/.test(b.name)) {
        ent('sapappstudio', 'standard-edition'); if (!sa.subs.some(x => x.svc === 'sapappstudio')) { sa.subs.push({ svc: 'sapappstudio', plan: 'standard-edition', status: 'Subscribed', created: now() }); addAppRcs(sa, 'sapappstudio'); }
        const u = meIn(sa); if (!u.rcs.includes('Business_Application_Studio_Developer')) u.rcs.push('Business_Application_Studio_Developer'); steps.push('Subscribed and Business_Application_Studio_Developer assigned');
      } else if (/Process Automation/.test(b.name)) {
        ent('process-automation', 'build-default'); if (!sa.subs.some(x => x.svc === 'process-automation')) { sa.subs.push({ svc: 'process-automation', plan: 'build-default', status: 'Subscribed', created: now() }); addAppRcs(sa, 'process-automation'); }
        const u = meIn(sa); ['ProcessAutomationAdmin', 'ProcessAutomationDeveloper'].forEach(r => { if (!u.rcs.includes(r)) u.rcs.push(r); }); steps.push('Subscribed and role collections assigned');
      } else steps.push('This booster is shown for its steps only; the dummy did not change anything.');
      save(); setTimeout(() => { infoDlg('Booster finished', `<div class="banner ok">Success</div><ul>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul><p><a href="${saH(sa)}">Go to subaccount ${esc(sa.name)}</a></p>`); render(); }, 50);
    } });
  }

  function systems() {
    const list = S.ga.systems;
    return learn('<b>System Landscape</b> lists SAP systems (S/4HANA, SuccessFactors, SAP Build…) registered with this global account. Systems are grouped into <b>formations</b>, which is how Joule and SAP Build Work Zone are wired to them.') +
      head('Systems', btn('Add System', addSystem, 'primary')) + `<div class="subline">${list.length} systems</div>` +
      table([{ h: 'System', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Type', f: r => esc(r.type) }, { h: 'System ID', f: r => `<span class="mono">${esc(r.id)}</span>` }, { h: 'URL', f: r => `<span class="mono small">${esc(r.url)}</span>` }, { h: 'Formations', f: r => r.formations.map(f => `<span class="pill">${esc(f)}</span>`).join('') }], list);
  }
  function addSystem() {
    form({ title: 'Add System', fields: [{ name: 'name', label: 'System Name', req: true }, { name: 'type', label: 'Type', type: 'select', req: true, options: SYSTEM_TYPES }, { name: 'url', label: 'Base URL', placeholder: 'https://' }], submit: 'Add',
      onSubmit: v => { S.ga.systems.push({ name: v.name, type: v.type, id: 'SYS-' + uid().slice(0, 5).toUpperCase(), url: v.url, formations: [] }); save(); setTimeout(() => { infoDlg('Get Token', `<p>Copy this token and paste it in the admin screen of <b>${esc(v.name)}</b> to finish registration.</p><pre>${'eyJhbGciOi' + uid() + uid() + '.dummy'}</pre><p class="small muted">Token type: System Integration. Valid for 7 days.</p>`); render(); }, 20); } });
  }
  function formations() {
    return learn('A <b>formation</b> groups systems and one subaccount for an integration scenario, for example <i>Integration with Joule</i>.') +
      head('Formations', btn('Create Formation', createFormation, 'primary')) +
      table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Formation Type', f: r => esc(r.type) }, { h: 'Subaccount', f: r => esc(SA(r.sa)?.name || '-') }, { h: 'Systems', f: r => r.systems.map(x => `<span class="pill">${esc(x)}</span>`).join('') }], S.ga.formations);
  }
  function createFormation() {
    form({ title: 'Create Formation', steps: [
      { title: 'Basic Information', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'type', label: 'Formation Type', type: 'select', req: true, options: ['Integration with Joule', 'Side-by-Side Extensibility with Kyma', 'Integration with SAP Build Work Zone', 'Eventing Between SAP Cloud Systems', 'Default'] }, { name: 'sa', label: 'Subaccount', type: 'select', req: true, options: S.subaccounts.map(s => ({ v: s.id, l: s.name })) },
        { name: 'kw', type: 'html', html: v => v.type === 'Side-by-Side Extensibility with Kyma' && v.sa && !SA(v.sa).kyma ? '<div class="banner warn">The subaccount is missing a required Kyma environment instance. You must create it later.</div>' : '' }] },
      { title: 'Include Systems', fields: [{ name: 'systems', label: 'Systems', type: 'checks', options: S.ga.systems.map(s => ({ v: s.name, l: s.name, d: s.type })) }] },
      { title: 'Review', review: true }], submit: 'Create',
    onSubmit: v => { S.ga.formations.push({ name: v.name, type: v.type, sa: v.sa, systems: v.systems }); v.systems.forEach(n => { const s = S.ga.systems.find(x => x.name === n); s.formations.push(v.name); }); commit('Formation created'); } });
  }
  function consent() {
    return head('Consent Requests', btn('Request Consent', () => form({ title: 'Request Consent', fields: [{ name: 'for', label: 'Request Consent For System', type: 'select', options: S.ga.systems.map(s => s.name), req: true }, { name: 'by', label: 'Request Consent By', type: 'radio', value: 'url', options: [{ v: 'url', l: 'System URL' }, { v: 'id', l: 'System ID and Namespace' }] }, { name: 'target', label: 'Value', req: true }], intro: 'Requests must be approved or rejected by the owner of the other system.', submit: 'Request', onSubmit: v => { S.ga.consent.push({ sys: v.for, target: v.target, status: 'Pending', at: now() }); commit('Consent requested'); } }), 'primary')) +
      table([{ h: 'System', f: r => esc(r.sys) }, { h: 'Target', f: r => esc(r.target) }, { h: 'Status', f: r => badge(r.status, 'warn') }, { h: 'Requested On', f: r => fmtDate(r.at) }], S.ga.consent, { empty: 'No consent requests' });
  }

  /* ---------------- entitlements ---------------- */
  function entityAssignments() {
    const targets = [...S.subaccounts.map(s => ({ v: 'sa:' + s.id, l: s.name + ' (subaccount)' })), ...S.directories.filter(d => d.manageEnt).map(d => ({ v: 'dir:' + d.id, l: d.name + ' (directory)' }))];
    if (!CK.entityAssign) CK.entityAssign = targets[0].v;
    const [k, id] = CK.entityAssign.split(':'); const obj = k === 'sa' ? SA(id) : DIR(id);
    return learn('<b>Entitlements</b> = which services and plans an account may use; <b>quota</b> = how many units. The global account buys them, then you assign them here to subaccounts (or to directories that manage entitlements). Without an entitlement, a service does not show as creatable in the subaccount.') +
      head('Entity Assignments') + `<div class="toolbar"><label class="small muted">Select Entities:</label><select style="max-width:340px" data-chg="${cb(el => { CK.entityAssign = el.value; CK.edit = null; render(); })}">${targets.map(t => `<option value="${t.v}" ${t.v === CK.entityAssign ? 'selected' : ''}>${esc(t.l)}</option>`).join('')}</select></div>` +
      (obj ? entEditor(obj, 'ga-' + CK.entityAssign) : '');
  }
  function entEditor(obj, key) {
    const editing = CK.edit && CK.edit.key === key; const ents = editing ? CK.edit.ents : obj.ents;
    const rows = ents.map(e => ({ e, s: svc(e.svc), p: planOf(e.svc, e.plan, entKind(e)) })).sort((a, b) => a.s.name.localeCompare(b.s.name));
    const qtyCell = r => {
      const unl = gaQuota(entKey(r.e)) == null && r.e.qty == null;
      if (!editing || unl) return unl ? '<span class="muted">1 shared unit</span>' : esc(r.e.qty);
      return `<span class="row"><button class="btn sm" data-cb="${cb(() => { r.e.qty = Math.max(0, (r.e.qty || 0) - 1); render(); })}">−</button><b style="min-width:22px;text-align:center">${r.e.qty || 0}</b><button class="btn sm" data-cb="${cb(() => { r.e.qty = (r.e.qty || 0) + 1; render(); })}">+</button></span>`;
    };
    return `<div class="toolbar"><h2 style="margin:0">${editing ? 'Editing: ' : ''}${esc(obj.name)} — ${rows.length} entitlements</h2><span class="grow"></span>
      ${editing ? btn('Add Service Plans', () => addServicePlans(CK.edit.ents), 'primary') + btn('Save', () => { obj.ents = CK.edit.ents; CK.edit = null; commit('Entitlements saved'); }, 'primary') + btn('Cancel', () => { CK.edit = null; render(); })
        : btn(obj.ents.length ? 'Edit' : 'Configure Entitlements', () => { CK.edit = { key, ents: JSON.parse(JSON.stringify(obj.ents)) }; render(); }, 'primary')}</div>` +
      table([{ h: 'Service', f: r => `<b>${esc(r.s.name)}</b>` }, { h: 'Service Technical Name', f: r => `<span class="mono">${esc(r.s.tech)}</span>` }, { h: 'Plan', f: r => esc(planLabel(r.p)) },
        { h: 'Assignment', f: qtyCell }, { h: 'Remaining Global Quota', f: r => esc(remaining(entKey(r.e))) },
        ...(editing ? [{ h: 'Actions', f: r => `<a title="Remove" data-cb="${cb(() => { CK.edit.ents.splice(CK.edit.ents.indexOf(r.e), 1); render(); })}">✕</a>` }] : [])], rows, { empty: editing ? 'Click Add Service Plans to entitle services.' : 'No entitlements yet. Click Configure Entitlements.' });
  }
  function addServicePlans(ents) {
    let sel = CATALOG[0].tech; let q = ''; const picked = new Set();
    const ov = document.createElement('div'); ov.className = 'overlay'; document.body.appendChild(ov);
    const draw = () => {
      const list = CATALOG.filter(c => !q || (c.name + c.tech).toLowerCase().includes(q.toLowerCase()));
      const s = svc(sel);
      ov.innerHTML = `<div class="dialog xl"><header>Add Service Plans<button class="x" data-cb="${cb(() => ov.remove())}">✕</button></header>
        <div class="content" style="display:grid;grid-template-columns:320px 1fr;gap:16px;min-height:420px">
          <div><input placeholder="Search services" value="${esc(q)}" data-inp="${cb(el => { q = el.value; const pos = el.selectionStart; draw(); const n = $('.dialog input', ov); n.focus(); n.setSelectionRange(pos, pos); })}">
            <div style="max-height:420px;overflow:auto;margin-top:8px">${list.map(c => `<div class="tile ${c.tech === sel ? 'sel' : ''}" style="padding:8px 10px;margin-bottom:6px" data-cb="${cb(() => { sel = c.tech; draw(); })}"><b>${esc(c.name)}</b><div class="small muted mono">${esc(c.tech)}</div></div>`).join('')}</div></div>
          <div><h3 style="margin-top:0">${esc(s.name)}</h3><p class="small muted">${esc(s.desc)}</p><h3>Available Plans</h3>
            ${s.plans.map(p => { const k = `${s.tech}:${p.name}:${p.kind}`; const already = ents.some(e => entKey(e) === k);
              return `<label class="check" style="border:1px solid var(--line);border-radius:6px;padding:8px;${already ? 'opacity:.55' : ''}"><input type="checkbox" ${picked.has(k) || already ? 'checked' : ''} ${already ? 'disabled' : ''} data-chg="${cb(el => { el.checked ? picked.add(k) : picked.delete(k); draw(); })}"><span><b>${esc(planLabel(p))}</b> ${p.free ? badge('Free Tier', 'ok') : ''} ${already ? '<span class="small muted">(already assigned)</span>' : ''}<br><span class="small muted">${esc(p.desc || '')} · Remaining global quota: ${esc(remaining(k))}</span></span></label>`; }).join('')}
          </div></div>
        <footer>${btn(`Add ${picked.size} Service Plan${picked.size === 1 ? '' : 's'}`, () => { picked.forEach(k => { const [t, p, kind] = k.split(':'); ents.push({ svc: t, plan: p, kind, qty: gaQuota(k) == null ? null : 1 }); }); ov.remove(); render(); }, 'primary', picked.size ? '' : 'disabled')}${btn('Cancel', () => ov.remove())}</footer></div>`;
    };
    draw();
  }
  function serviceAssignments() {
    const rows = []; CATALOG.forEach(c => c.plans.forEach(p => rows.push({ c, p, k: `${c.tech}:${p.name}:${p.kind}` })));
    const f = rows.filter(r => !CK.svcSearch || (r.c.name + r.c.tech).toLowerCase().includes(CK.svcSearch.toLowerCase()));
    return learn('<b>Service Assignments</b> shows what the global account has bought (its quota) and how much is already handed out to subaccounts.') +
      head('Service Assignments') + `<div class="toolbar">${searchBox(CK.svcSearch, v => { CK.svcSearch = v; render(); }, 'Search services, e.g. trans')}<span class="grow"></span><label class="small muted">Entitlement Source:</label><select style="width:180px"><option>All</option><option>CPEA</option></select><span class="row small"><label class="switch"><input type="checkbox" ${CK.commercial ? 'checked' : ''} data-chg="${cb(el => { CK.commercial = el.checked; render(); })}"><span></span></label> Show commercial info</span></div>` +
      table([{ h: 'Service', f: r => `<b>${esc(r.c.name)}</b>` }, { h: 'Technical Name', f: r => `<span class="mono">${esc(r.c.tech)}</span>` }, { h: 'Plan', f: r => esc(planLabel(r.p)) },
        { h: 'Global Quota', f: r => gaQuota(r.k) == null ? 'Unlimited' : gaQuota(r.k) }, { h: 'Assigned', f: r => assignedTotal(r.k) || '-' }, { h: 'Remaining', f: r => esc(remaining(r.k)) },
        ...(CK.commercial ? [{ h: 'Metric', f: r => r.p.kind === 'subscription' ? 'Users' : r.c.tech === 'cloudfoundry' ? 'GB memory' : 'Instances / capacity units' }] : [])], f);
  }

  /* ---------------- users and role collections (shared by GA, directory and subaccount) ---------------- */
  function usersPage(owner, kind, name, idpList) {
    const sel = owner.users.find(u => u.email === CK.selUser) || owner.users[0];
    const allRcs = owner.rcs ? owner.rcs.map(r => r.name) : ['Directory Administrator', 'Directory Viewer'];
    return learn('Users are not created here; they come from an <b>identity provider</b> (the default SAP ID service or your own IAS tenant). Here you only register the user and give them <b>role collections</b>, which carry the actual permissions.') +
      head(`${kind}: ${esc(name)} - Users`, btn('Create', () => form({ title: 'Create User', fields: [{ name: 'email', label: 'User Name', req: true, placeholder: 'name@example.com' }, { name: 'idp', label: 'Identity Provider', type: 'select', placeholder: false, options: (idpList || owner.trust || [{ name: 'Default identity provider' }]).map(t => t.name) }, { name: 'mail', label: 'E-Mail', placeholder: 'Same as user name if empty' }],
        onSubmit: v => { if (owner.users.some(u => u.email === v.email)) return 'This user already exists'; owner.users.push({ email: v.email, idp: v.idp, rcs: [] }); CK.selUser = v.email; commit('User created'); } }), 'primary')) +
      `<div class="split"><div>${table([{ h: 'User Name', f: u => `<b>${esc(u.email)}</b>${u.email === S.me.email ? ' <span class="badge info">you</span>' : ''}<div class="small muted">${esc(u.idp)}</div>` }], owner.users, { onRow: u => { CK.selUser = u.email; render(); }, sel: u => u === sel })}</div>
       <div>${sel ? `<div class="card"><div class="row"><h2 style="margin:0">${esc(sel.email)}</h2><span class="right"></span>${sel.email !== S.me.email ? btn('Delete', () => { owner.users = owner.users.filter(x => x !== sel); commit('User deleted'); }, 'danger sm') : ''}</div>
          ${kv([['Identity Provider', esc(sel.idp)], ['E-Mail', esc(sel.email)], ['Origin', esc(sel.origin || 'sap.default')]])}
          <div class="toolbar" style="margin-top:14px"><h3 style="margin:0">Role Collections</h3><span class="grow"></span>${btn('Assign Role Collection', () => form({ title: 'Assign Role Collection', fields: [{ name: 'rcs', label: 'Role Collections', type: 'checks', options: allRcs.filter(r => !sel.rcs.includes(r)).map(r => ({ v: r, l: r })) }], submit: 'Assign Role Collection', onSubmit: v => { sel.rcs.push(...v.rcs); commit('Role collections assigned. In a real system the user may need to log out and in again.'); } }), 'sm')}</div>
          ${table([{ h: 'Role Collection', f: r => esc(r) }, { h: '', w: '40px', f: r => `<a title="Remove" data-cb="${cb(() => { sel.rcs = sel.rcs.filter(x => x !== r); commit('Removed'); })}">✕</a>` }], sel.rcs, { empty: 'No role collections. This user can log in but do nothing.' })}</div>` : ''}</div></div>`;
  }
  function rcsPage(owner, kind, name, scope) {
    const hrefBase = scope === 'ga' ? `${base}/ga/rc/` : `${base}/sa/${owner.id}/rc/`;
    return learn('A <b>role collection</b> bundles <b>roles</b> (each role comes from a role template that an application defines). You assign role collections, never single roles, to users or to identity-provider groups.') +
      head(`${kind}: ${esc(name)} - Role Collections`, btn('Create', () => form({ title: 'Create Role Collection', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description' }], onSubmit: v => { if (owner.rcs.some(r => r.name === v.name)) return 'Name already used'; owner.rcs.push({ name: v.name, desc: v.desc, roles: [] }); commit('Role collection created'); go(hrefBase + encodeURIComponent(v.name)); } }), 'primary')) +
      table([{ h: 'Role Collection', f: r => `<a href="${hrefBase}${encodeURIComponent(r.name)}">${esc(r.name)}</a>${r.builtIn ? ' <span title="Provided by SAP">⚠</span>' : ''}` }, { h: 'Description', f: r => esc(r.desc) }, { h: 'Roles', f: r => r.roles.length }, { h: 'Users', f: r => owner.users.filter(u => u.rcs.includes(r.name)).length }], owner.rcs);
  }
  function rolesFor(owner, scope) {
    if (scope === 'ga') return [{ name: 'Global Account Admin', app: 'cis-central!b14', tmpl: 'Global_Account_Admin' }, { name: 'Global Account Viewer', app: 'cis-central!b14', tmpl: 'Global_Account_Viewer' }, { name: 'System Landscape Administrator', app: 'cmp!b17875', tmpl: 'GlobalAccount_System_Landscape_Administrator' }, { name: 'System Landscape Viewer', app: 'cmp!b17875', tmpl: 'GlobalAccount_System_Landscape_Viewer' }, { name: 'User and Role Administrator', app: 'xsuaa!t1', tmpl: 'xsuaa_admin' }, { name: 'User and Role Auditor', app: 'xsuaa!t1', tmpl: 'xsuaa_auditor' }, { name: 'Auditlog_Auditor', app: 'auditlog-management!b1', tmpl: 'Auditlog_Auditor' }, { name: 'Usage Data Viewer', app: 'uas!b1', tmpl: 'UsageDataViewer' }, { name: 'Cost Viewer', app: 'uas!b1', tmpl: 'CostViewer' }];
    const app = []; owner.subs.filter(s => s.status === 'Subscribed').forEach(s => (svc(s.svc).roleCollections || []).forEach(r => app.push({ name: r.name.replace(/_RC$/, ''), app: `${s.svc}!t${(s.svc.length * 37) % 900 + 100}`, tmpl: r.name.replace(/_RC$/, ''), desc: r.desc })));
    return PLATFORM_ROLES.concat(app);
  }
  function rcDetail(owner, rcName, scope) {
    const rc = owner.rcs.find(r => r.name === rcName); if (!rc) return missing();
    const roles = rolesFor(owner, scope);
    return head(`Role Collection: ${esc(rc.name)}`, (rc.builtIn ? '' : btn('Delete', () => { owner.rcs = owner.rcs.filter(r => r !== rc); commit('Deleted'); history.back(); }, 'danger'))) +
      `<div class="subline">${esc(rc.desc || '')}</div>` +
      `<div class="card"><div class="toolbar"><h3 style="margin:0">Roles (${rc.roles.length})</h3><span class="grow"></span>${btn('Add Role', () => form({ title: 'Select Role', size: 'wide', fields: [{ name: 'roles', label: 'Roles', type: 'checks', options: roles.filter(r => !rc.roles.includes(r.name)).map(r => ({ v: r.name, l: r.name, d: `Role template: ${r.tmpl} · Application identifier: ${r.app}` })) }], submit: 'Add', onSubmit: v => { rc.roles.push(...v.roles); commit('Roles added'); } }), 'sm')}</div>
        ${table([{ h: 'Role Name', f: r => esc(r) }, { h: 'Role Template', f: r => esc((roles.find(x => x.name === r) || {}).tmpl || r) }, { h: 'Application Identifier', f: r => `<span class="mono">${esc((roles.find(x => x.name === r) || {}).app || '-')}</span>` }, { h: '', f: r => `<a data-cb="${cb(() => { rc.roles = rc.roles.filter(x => x !== r); commit('Removed'); })}">✕</a>` }], rc.roles)}</div>
       <div class="card"><h3 style="margin-top:0">Users</h3>${table([{ h: 'User', f: u => esc(u.email) }, { h: 'Identity Provider', f: u => esc(u.idp) }], owner.users.filter(u => u.rcs.includes(rc.name)), { empty: 'No users. Assign from Security → Users.' })}</div>
       <div class="card"><h3 style="margin-top:0">User Groups</h3><p class="small muted">Map an identity-provider group (for example an IAS group) to this role collection under Trust Configuration → Role Collection Mappings, so everyone in the group gets it.</p></div>`;
  }
  function gaTrust() {
    return learn('<b>Platform users</b> (people who administer BTP in the cockpit) log in through the identity provider configured here. Application users are configured per subaccount.') +
      head('Global Account: Trust Configuration', btn('Establish Trust', () => form({ title: 'Configure Tenant', steps: [
        { title: 'Choose Tenant', fields: [{ name: 't', label: 'Tenant', type: 'radio', req: true, options: [{ v: 'acme.accounts.example.com', l: 'acme.accounts.example.com', d: 'Productive · Europe (Frankfurt)' }] }] },
        { title: 'Configure Main Information', fields: [{ name: 'name', label: 'Name', req: true, value: 'Custom IAS for platform users' }, { name: 'purpose', label: 'Purpose', type: 'readonly', value: 'Identity provider for platform users' }, { name: 'origin', label: 'Origin Key', type: 'readonly', value: 'acme-platform' }, { name: 'desc', label: 'Description' }, { name: 'admin', label: 'Initial Global Account Administrator', req: true, value: S.me.email }] },
        { title: 'Review', review: true }], submit: 'Finish', onSubmit: v => { S.ga.trust.push({ name: v.name, origin: 'acme-platform', protocol: 'OpenID Connect', status: 'Active', purpose: 'Platform users' }); commit('Trust established'); } }), 'primary')) +
      table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Origin Key', f: r => `<span class="mono">${esc(r.origin)}</span>` }, { h: 'Protocol', f: r => esc(r.protocol) }, { h: 'Purpose', f: r => esc(r.purpose) }, { h: 'Status', f: r => badge(r.status, 'ok') }], S.ga.trust);
  }
  function gaUsage(ctx) {
    const t = ctx.q.tab || 'usage';
    const rows = [{ s: 'SAP AI Core', p: 'extended', m: 'Capacity Units', q: 1840, n: 1 }, { s: 'Destination', p: 'lite', m: 'API calls', q: 51, n: 2 }, { s: 'SAP HANA Cloud', p: 'hana', m: 'GB-hours', q: 56640, n: 1 }, { s: 'SAP Build Process Automation', p: 'build-default', m: 'Active users', q: 4, n: 1 }, { s: 'Cloud Foundry Runtime', p: 'MEMORY', m: 'GB-hours', q: 2160, n: 2 }];
    return head('Usage') + tabs([{ id: 'usage', label: 'Usage' }, { id: 'budgets', label: 'Budgets' }], t, id => `${base}/ga/usage?tab=${id}`) +
      (t === 'usage' ? `<div class="subline">Previous month · figures are made up</div>` + table([{ h: 'Service Plan', f: r => `<b>${esc(r.s)}</b> - ${esc(r.p)}` }, { h: 'Metric', f: r => esc(r.m) }, { h: 'Usage', f: r => r.q.toLocaleString() }, { h: 'Subaccounts', f: r => r.n }], rows)
        : head('', btn('Create Budget', createBudget, 'primary')) + table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Type', f: r => esc(r.type) }, { h: 'Monthly Amount', f: r => `${r.amount} ${r.currency}` }, { h: 'Thresholds', f: r => r.thresholds.map(x => x + '%').join(', ') }, { h: 'Period', f: r => `${r.start} to ${r.end}` }], S.ga.budgets));
  }
  function createBudget() {
    form({ title: 'Create Budget', size: 'wide', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description' }, { name: 'type', label: 'Budget Type', type: 'radio', value: 'Cost', options: [{ v: 'Cost', l: 'Cost', d: 'Costs in your currency' }, { v: 'Charged Usage', l: 'Charged Usage', d: 'Units of a service metric' }] },
      { name: 'start', label: 'Start Month', type: 'month', req: true, value: '2027-01' }, { name: 'end', label: 'End Month', type: 'month', req: true, value: '2027-12' }, { name: 'amount', label: 'Monthly Budget Amount (EUR)', type: 'number', req: true },
      { name: 'th', label: 'Thresholds (percent)', type: 'checks', value: ['80', '90', '100'], options: ['50', '80', '90', '100'] }, { name: 'alert', label: 'Send alerts to global account admins automatically', type: 'switch', value: true },
      { name: 'scope', label: 'Scope: subaccounts', type: 'checks', options: S.subaccounts.map(s => ({ v: s.id, l: s.name })) }],
    onSubmit: v => { S.ga.budgets.push({ name: v.name, type: v.type, amount: +v.amount, currency: 'EUR', thresholds: v.th.map(Number), start: v.start, end: v.end }); commit('Budget created'); } });
  }

  /* ================= DIRECTORY ================= */
  const withC = (c, r) => r && typeof r === 'object' ? Object.assign({}, r, { html: c + r.html }) : c + r;
  function dirPage(d, p, extra, ctx) {
    const subs = S.subaccounts.filter(s => s.dir === d.id);
    const c = crumb(null, d);
    if (window.Cockpit.DIRP[p]) return withC(c, window.Cockpit.DIRP[p](d, extra, ctx));
    if (p === 'entitlements') return c + (d.manageEnt ? entEditor(d, 'dir-' + d.id) : `<div class="banner info">This directory does not manage entitlements. Subaccounts in it get quota straight from the global account.</div>${btn('Enable Entitlement Management', () => confirmDlg('Entitlements Enablement', 'Quota is allocated to the directory from the global account quota and is then available to its subaccounts. Only one directory in a path can be set to manage entitlements.', () => { d.manageEnt = true; commit('Enabled'); }, 'Enable'), 'primary')}`);
    if (p === 'users') return c + usersPage(d, 'Directory', d.name, [{ name: 'Default identity provider' }]);
    if (p === 'usage') return c + head(`Directory: ${esc(d.name)} - Usage`) + '<div class="empty card">No usage in the selected period.</div>';
    return c + head(`Directory${d.manageEnt ? ' (Managed)' : ''}: ${esc(d.name)} - Overview`, btn('Edit', () => form({ title: 'Edit Directory', fields: [{ name: 'name', label: 'Display Name', value: d.name, req: true }, { name: 'desc', label: 'Description', value: d.desc }], submit: 'Save', onSubmit: v => { d.name = v.name; d.desc = v.desc; commit('Saved'); } })) + btn('Delete', () => { if (subs.length) { toast('Move or delete its subaccounts first'); return; } confirmDlg('Delete Directory', `Delete ${esc(d.name)}?`, () => { S.directories = S.directories.filter(x => x !== d); commit('Deleted'); go(`${base}/ga/explorer`); }, 'Delete', true); }, 'danger')) +
      `<div class="big-stats"><div class="s"><div class="icon-box">📁</div><div><b>${S.directories.filter(x => x.parent === d.id).length}</b>Directories</div></div><div class="s"><div class="icon-box">◎</div><div><b>${subs.length}</b>Subaccounts</div></div><div class="s"><div class="icon-box">✎</div><div><b>${d.ents.length}</b>Entitlements</div></div></div>` +
      `<div class="card">${kv([['Description', esc(d.desc || '-')], ['Parent', esc(parentName(d.parent))], ['Directory Features', d.manageEnt ? 'Manage entitlements' + (d.manageAuth ? ', manage authorizations' : '') : 'None'], ['Labels', d.labels.map(l => `<span class="pill">${esc(l)}</span>`).join('') || '-'], ['Created On', fmtDate(d.created)]])}</div>
       <h2>Subaccounts</h2><div class="cards">${subs.map(s => `<div class="tile" data-cb="${cb(() => go(saH(s)))}"><h3>◎ ${esc(s.name)}</h3><div class="meta">${esc(region(s.region).label)}</div></div>`).join('') || '<div class="muted">None</div>'}</div>`;
  }

  /* ================= SUBACCOUNT ================= */
  function saPage(sa, p, extra, ctx) {
    const c = crumb(sa);
    if (window.Cockpit.SAP[p]) return withC(c, window.Cockpit.SAP[p](sa, extra, ctx));
    const map = { overview: saOverview, marketplace: extra ? svcDetail : marketplace, instances: extra ? instDetail : instances, spaces: spaces, space: spaceDetail, spacequotas: spaceQuotas, orgmembers: orgMembers, html5, destinations, connectors,
      users: s => usersPage(s, 'Subaccount', s.name), rcs: s => rcsPage(s, 'Subaccount', s.name, 'sa'), rc: (s, e) => rcDetail(s, e, 'sa'), roles: saRoles, trust: saTrust, settings: saSettings, entitlements: s => learn('Assign quota from the global account to this subaccount. Then the service shows up as creatable in the Service Marketplace.') + head(`Subaccount: ${esc(s.name)} - Entitlements`) + entEditor(s, 'sa-' + s.id), usage: saUsage, noaccess };
    const fn = map[p]; return c + (fn ? fn(sa, extra, ctx) : missing());
  }
  function saOverview(sa, x, ctx) {
    const t = ctx.q.tab || 'general'; const r = region(sa.region);
    const gen = `<div class="card"><div class="big-stats"><div class="s"><div class="icon-box">✎</div><div><b>${sa.ents.length}</b><a href="${saH(sa, 'entitlements')}">Entitlements</a></div></div><div class="s"><div class="icon-box">◈</div><div><b>${sa.insts.length + sa.subs.length}</b><a href="${saH(sa, 'instances')}">Instances and Subscriptions</a></div></div></div>
      ${kv([['Subdomain', `<span class="mono">${esc(sa.subdomain)}</span>`], ['Provider', esc(r.provider)], ['Used for Production', sa.usedForProd ? 'Yes' : 'No'], ['Tenant ID', `<span class="mono">${esc(sa.tenantId)}</span>`], ['Region', esc(r.label)], ['Beta Features', sa.beta ? 'Enabled' : 'Disabled'], ['Subaccount ID', `<span class="mono">${esc(sa.saId)}</span>`], ['Environment', 'Multi-Environment'], ['Parent', esc(parentName(sa.dir))], ['Created On', fmtDate(sa.created)], ['Description', esc(sa.desc || '-')], ['Labels', sa.labels.map(l => `<span class="pill">${esc(l)}</span>`).join('') || '-']])}
      <p><a data-cb="${cb(auditLog)}">Open in Audit Log Viewer ↗</a></p></div>`;
    const cf = `<div class="card"><h2 style="margin-top:0">Cloud Foundry Environment</h2>${sa.cf ? `${kv([['API Endpoint', `<span class="mono">${esc(sa.cf.api)}</span>`], ['Org Name', esc(sa.cf.org)], ['Org ID', `<span class="mono">${esc(sa.cf.orgId)}</span>`], ['Org Memory Limit', `${(sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY')?.qty || 0) * 1024} MB`]])}
        <div class="toolbar" style="margin-top:12px"><h3 style="margin:0">Spaces (${sa.cf.spaces.length})</h3><span class="grow"></span>${btn('Create Space', () => createSpace(sa), 'sm')}${btn('Disable Cloud Foundry', () => confirmDlg('Disable Cloud Foundry', 'This deletes the org, all spaces and apps.', () => { sa.cf = null; commit('Cloud Foundry disabled'); }, 'Disable', true), 'danger sm')}</div>
        <div class="cards">${sa.cf.spaces.map(s => `<div class="tile" data-cb="${cb(() => go(saH(sa, 'space/' + encodeURIComponent(s.name))))}"><h3>${esc(s.name)}</h3><div class="meta">${plural(s.apps.length, 'application')} · ${plural(sa.insts.filter(i => i.space === s.name).length, 'service instance')}</div></div>`).join('') || '<div class="muted small">No spaces defined. Create one to deploy apps.</div>'}</div>`
      : `<p>You are currently not using Cloud Foundry capabilities.</p>${btn('Enable Cloud Foundry', () => enableCf(sa), 'primary')}`}</div>
      <div class="card"><h2 style="margin-top:0">Kyma Environment</h2>${sa.kyma ? kv([['Instance', esc(sa.kyma.name)], ['Plan', esc(sa.kyma.plan)], ['Status', badge(sa.kyma.status)], ['Console URL', '<span class="mono">https://console.kyma.example.com</span>']]) : `<p>You are currently not using Kyma capabilities.</p>${btn('Enable Kyma', () => enableKyma(sa))}`}</div>`;
    return learn('This is the <b>subaccount</b> home. The tabs below match the real cockpit: General facts, the runtime environments (Cloud Foundry, Kyma) and the entitlements.') +
      head(`Subaccount: ${esc(sa.name)} - Overview`, btn('Edit', () => editSubaccount(sa)) + menuBtn('⋯', saMenu(sa))) +
      tabs([{ id: 'general', label: 'General' }, { id: 'env', label: 'Cloud Foundry Environment' }, { id: 'ents', label: 'Entitlements' }], t, id => `${saH(sa)}?tab=${id}`) +
      (t === 'general' ? gen + cf : t === 'env' ? cf : entEditor(sa, 'sa-' + sa.id));
  }
  function enableCf(sa) {
    form({ title: 'Enable Cloud Foundry', fields: [{ name: 'plan', label: 'Plan', type: 'select', placeholder: false, options: ['standard'] }, { name: 'land', label: 'Landscape', type: 'select', placeholder: false, options: [`cf-${sa.region}`, `cf-${sa.region}-001`, `cf-${sa.region}-004`] }, { name: 'inst', label: 'Instance Name', value: sa.subdomain + '-cf', req: true }, { name: 'org', label: 'Org Name', value: `${slug(S.ga.name)}_${slug(sa.name)}`, req: true }],
      submit: 'Create', onSubmit: v => { sa.cf = { org: v.org, orgId: guid(), api: `https://api.${v.land.replace('cf-', 'cf.')}.hana.ondemand.com`.replace(/cf\.(\w+)\./, 'cf.$1-001.'), memory: 0, spaces: [], creating: true }; if (!sa.ents.some(e => e.svc === 'cloudfoundry')) sa.ents.push({ svc: 'cloudfoundry', plan: 'standard', kind: 'environment', qty: 1 }); commit('Cloud Foundry org is being created. Without MEMORY quota you cannot run apps yet.'); } });
  }
  function enableKyma(sa) {
    form({ title: 'Enable Kyma', fields: [{ name: 'plan', label: 'Plan', type: 'select', req: true, options: ['aws', 'azure', 'gcp'] }, { name: 'name', label: 'Instance Name', req: true, value: sa.subdomain + '-kyma' }, { name: 'cluster', label: 'Cluster Name', value: sa.subdomain }, { name: 'admins', label: 'Administrators', value: S.me.email }],
      onSubmit: v => { sa.kyma = { name: v.name, plan: v.plan, status: 'Processing' }; commit('Kyma is being provisioned (real: about 20-30 minutes)'); later(3000, () => { sa.kyma.status = 'Created'; }); } });
  }
  function createSpace(sa) {
    form({ title: 'Create Space', fields: [{ name: 'name', label: 'Space Name', req: true, value: 'dev' }, { name: 'mgr', label: 'Space Manager (assign yourself)', type: 'checkbox', value: true }, { name: 'dev', label: 'Space Developer (assign yourself)', type: 'checkbox', value: true }],
      onSubmit: v => { if (sa.cf.spaces.some(s => s.name === v.name)) return 'Space already exists'; sa.cf.spaces.push({ name: v.name, apps: [], members: [{ email: S.me.email, roles: [v.mgr && 'Space Manager', v.dev && 'Space Developer'].filter(Boolean) }] }); commit('Space created'); } });
  }

  function marketplace(sa) {
    const cfOff = !sa.cf;
    const typeOf = c => c.env ? 'Environment' : c.plans.some(p => p.kind === 'subscription') && !c.plans.some(p => p.kind === 'instance') ? 'Application' : c.plans.some(p => p.kind === 'subscription') ? 'Service, Application' : 'Service';
    const cats = ['All', ...new Set(CATALOG.map(c => c.cat))];
    const list = CATALOG.filter(c => (!CK.mkSearch || (c.name + c.tech + c.desc).toLowerCase().includes(CK.mkSearch.toLowerCase())) && (CK.mkType === 'All' || typeOf(c).includes(CK.mkType)) && (CK.mkCat === 'All' || c.cat === CK.mkCat));
    return learn('The <b>Service Marketplace</b> lists every service the platform offers in this region. A service you are not <b>entitled</b> to still shows here, but you cannot create it until you add the entitlement.') +
      head(`Subaccount: ${esc(sa.name)} - Service Marketplace`) + `<div class="subline">${list.length} services</div>` +
      `<div class="toolbar">${searchBox(CK.mkSearch, v => { CK.mkSearch = v; render(); })}
        <label class="small muted">Type</label><select style="width:150px" data-chg="${cb(el => { CK.mkType = el.value; render(); })}">${['All', 'Service', 'Application', 'Environment'].map(t => `<option ${CK.mkType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <label class="small muted">Solution</label><select style="width:160px" data-chg="${cb(el => { CK.mkCat = el.value; render(); })}">${cats.map(t => `<option ${CK.mkCat === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` +
      (cfOff ? '<div class="banner info">Some services that need Cloud Foundry can only be created as "Other" environment instances because Cloud Foundry is not enabled in this subaccount.</div>' : '') +
      `<div class="cards">${list.map(c => { const ent = sa.ents.some(e => e.svc === c.tech); return `<div class="tile" data-cb="${cb(() => go(saH(sa, 'marketplace/' + c.tech)))}"><div class="row"><div class="icon-box">${esc(c.icon)}</div><div><h3 style="margin:0">${esc(c.name)}</h3><div class="small muted">${typeOf(c)}</div></div></div><p class="meta">${esc(c.desc)}</p>${ent ? badge('Entitled', 'ok') : badge('Not entitled')} ${c.plans.some(p => p.free) ? badge('Free Tier', 'info') : ''}</div>`; }).join('')}</div>`;
  }
  function svcDetail(sa, tech) {
    const c = svc(tech);
    return head(`${esc(c.name)}`, btn('Create', () => createInstance(sa, tech), 'primary')) + `<div class="subline">Technical name: <span class="mono">${esc(c.tech)}</span> · Category: ${esc(c.cat)}</div>` +
      learn(`<b>Instance</b> plans give you credentials (a service key) to call the service from code. <b>Subscription</b> plans (marked "Application") give you a ready web app with a URL. ${c.app ? 'After subscribing, open it from Instances and Subscriptions → Go to Application.' : ''}`) +
      `<div class="card"><p>${esc(c.desc)}</p><h3>Service Plans</h3>` + table([{ h: 'Plan', f: p => `<b>${esc(p.name)}</b>` }, { h: 'Type', f: p => p.kind === 'subscription' ? 'Subscription (Application)' : p.kind === 'environment' ? 'Environment' : 'Instance' }, { h: 'Description', f: p => esc(p.desc || '') + (p.free ? ' ' + badge('Free Tier', 'info') : '') }, { h: 'Available in this subaccount', f: p => isEntitled(sa, tech, p.name, p.kind) ? badge('Yes', 'ok') : `${badge('No')} <a href="${saH(sa, 'entitlements')}" class="small">Add entitlement</a>` }], c.plans) + '</div>' +
      `<div class="card"><h3 style="margin-top:0">Documentation</h3><p class="small muted">In the real cockpit this tab links to SAP Help, the Discovery Center and API references.</p></div>`;
  }
  function createInstance(sa, tech) {
    if (window.Cockpit.newInstance) return window.Cockpit.newInstance(sa, tech);
    const plansFor = v => svc(v.svc).plans.map(p => ({ v: p.name + '|' + p.kind, l: planLabel(p) + (isEntitled(sa, v.svc, p.name, p.kind) ? '' : ' — not entitled'), disabled: !isEntitled(sa, v.svc, p.name, p.kind) }));
    const kindOf = v => (v.plan || '').split('|')[1];
    form({ title: 'New Instance or Subscription', size: 'wide', values: { svc: tech || '' }, steps: [
      { title: 'Basic Info', fields: [
        { name: 'svc', label: 'Service', type: 'select', req: true, options: CATALOG.map(c => ({ v: c.tech, l: c.name })) },
        { name: 'plan', label: 'Plan', type: 'select', req: true, options: plansFor, hint: 'Plans you are not entitled to are greyed out. Add them under Entitlements.' },
        { name: 'renv', label: 'Runtime Environment', type: 'select', req: true, placeholder: false, show: v => kindOf(v) === 'instance', options: v => [...(sa.cf ? ['Cloud Foundry'] : []), ...(sa.kyma ? ['Kyma'] : []), 'Other'], value: sa.cf ? 'Cloud Foundry' : 'Other' },
        { name: 'space', label: 'Space', type: 'select', req: true, show: v => kindOf(v) === 'instance' && v.renv === 'Cloud Foundry', options: () => (sa.cf?.spaces || []).map(s => s.name) },
        { name: 'name', label: 'Instance Name', req: true, show: v => kindOf(v) === 'instance', validate: v => /\s/.test(v) ? 'No spaces allowed' : sa.insts.some(i => i.name === v) ? 'Name already used' : '' },
        { name: 'ew', type: 'html', html: v => kindOf(v) === 'subscription' && sa.subs.some(s => s.svc === v.svc) ? '<div class="banner warn">This subaccount is already subscribed to this application. One subscription per subaccount.</div>' : kindOf(v) === 'subscription' ? '<p class="small muted">Subscriptions only need a service and a plan.</p>' : kindOf(v) === 'environment' ? '<div class="banner info">Environments are enabled from the subaccount Overview (Enable Cloud Foundry / Enable Kyma).</div>' : '' }] },
      { title: 'Parameters', skip: v => kindOf(v) !== 'instance', fields: [{ name: 'params', label: 'Configure instance parameters (JSON, optional)', type: 'textarea', mono: true, rows: 7, placeholder: '{\n  "xsappname": "myapp"\n}', validate: v => { if (!v.trim()) return ''; try { JSON.parse(v); return ''; } catch (e) { return 'Not valid JSON'; } } }] },
      { title: 'Review', skip: v => kindOf(v) !== 'instance', review: true }],
    onChange: (v, n) => { if (n === 'svc') v.plan = ''; },
    submit: 'Create',
    onSubmit: v => {
      const [plan, kind] = v.plan.split('|');
      if (kind === 'environment') { return 'Use Enable Cloud Foundry or Enable Kyma on the Overview page.'; }
      if (kind === 'subscription') {
        if (sa.subs.some(s => s.svc === v.svc)) return 'Already subscribed';
        const sub = { svc: v.svc, plan, status: 'Processing', created: now() }; sa.subs.push(sub); addAppRcs(sa, v.svc);
        commit('Subscription is processing…'); go(saH(sa, 'instances') + '?tab=subs');
        later(2500, () => { sub.status = 'Subscribed'; toast(`${svc(v.svc).name} subscribed`); });
      } else {
        const inst = { id: guid(), name: v.name, svc: v.svc, plan, env: v.renv, space: v.renv === 'Cloud Foundry' ? v.space : '', status: 'Creating', created: now(), keys: [], bindings: [], params: v.params };
        sa.insts.push(inst); commit('Creating instance…'); go(saH(sa, 'instances') + '?tab=insts');
        later(2000, () => { inst.status = 'Created'; });
      }
    } });
  }
  function addAppRcs(sa, tech) { (svc(tech).roleCollections || []).forEach(r => { if (!sa.rcs.some(x => x.name === r.name)) sa.rcs.push({ name: r.name, desc: r.desc, roles: [r.name.replace(/_RC$/, '')], fromApp: tech }); }); }
  function instances(sa, x, ctx) {
    const t = ctx.q.tab || 'subs';
    const envs = [...(sa.cf ? [{ name: sa.cf.org, type: 'Cloud Foundry', plan: 'standard', status: 'Created' }] : []), ...(sa.kyma ? [{ name: sa.kyma.name, type: 'Kyma', plan: sa.kyma.plan, status: sa.kyma.status }] : [])];
    const subsT = table([{ h: 'Application', f: s => `<b>${esc(svc(s.svc).name)}</b>` }, { h: 'Plan', f: s => esc(s.plan) }, { h: 'Status', f: s => badge(s.status) }, { h: 'Changed On', f: s => fmtDate(s.created) },
      { h: 'Actions', f: s => `${s.status === 'Subscribed' ? `<a data-cb="${cb(() => openApp(sa, s))}">Go to Application ↗</a>` : ''} <span class="dots" data-menu="1" data-cb="${cb(el => showMenu(el, [{ label: 'Go to Application', fn: () => openApp(sa, s) }, { label: 'Delete (unsubscribe)', fn: () => confirmDlg('Delete Subscription', `Unsubscribe from ${esc(svc(s.svc).name)}? Its data is deleted.`, () => { sa.subs = sa.subs.filter(z => z !== s); commit('Unsubscribed'); }, 'Delete', true) }]))}">⋯</span>` }], sa.subs, { empty: 'No subscriptions. Create one from the Service Marketplace or with Create.' });
    const instT = table([{ h: 'Instance', f: i => `<a href="${saH(sa, 'instances/' + i.id)}"><b>${esc(i.name)}</b></a>` }, { h: 'Service', f: i => esc(svc(i.svc).name) }, { h: 'Plan', f: i => esc(i.plan) }, { h: 'Runtime Environment', f: i => esc(i.env) }, { h: 'Scope', f: i => esc(i.space || '-') }, { h: 'Credentials', f: i => i.keys.length ? `${i.keys.length} key${i.keys.length > 1 ? 's' : ''}` : '-' }, { h: 'Status', f: i => badge(i.status) },
      { h: '', f: i => `<span class="dots" data-menu="1" data-cb="${cb(el => showMenu(el, [{ label: 'Create Service Key', fn: () => createKey(sa, i) }, { label: 'View', fn: () => go(saH(sa, 'instances/' + i.id)) }, { label: 'Delete', fn: () => confirmDlg('Delete Instance', `Delete ${esc(i.name)}? Delete its keys and bindings first in a real account.`, () => { sa.insts = sa.insts.filter(z => z !== i); commit('Deleted'); }, 'Delete', true) }]))}">⋯</span>` }], sa.insts, { empty: 'No instances.' });
    return learn('<b>Subscriptions</b> are apps you open in the browser. <b>Instances</b> are services you call from code; they need a <b>service key</b> (or a binding to an app) to get credentials.') +
      head(`Subaccount: ${esc(sa.name)} - Instances and Subscriptions`, btn('Create', () => createInstance(sa), 'primary')) +
      tabs([{ id: 'subs', label: `Subscriptions (${sa.subs.length})` }, { id: 'insts', label: `Instances (${sa.insts.length})` }, { id: 'envs', label: `Environments (${envs.length})` }], t, id => `${saH(sa, 'instances')}?tab=${id}`) +
      (t === 'subs' ? subsT : t === 'insts' ? instT : table([{ h: 'Name', f: e => esc(e.name) }, { h: 'Environment', f: e => e.type }, { h: 'Plan', f: e => esc(e.plan) }, { h: 'Status', f: e => badge(e.status) }], envs, { empty: 'No environments. Enable Cloud Foundry or Kyma on the Overview page.' }));
  }
  function openApp(sa, s) {
    if (window.Cockpit.goApp) return window.Cockpit.goApp(sa, s);
    const c = svc(s.svc);
    if (c.roleNeeded && !hasRc(sa, c.roleNeeded)) { go(saH(sa, 'noaccess/' + s.svc)); return; }
    if (c.app) { if (s.svc === 'ai-launchpad') S.ai.sa = sa.id; go(c.app); } else infoDlg(c.name, `<p>The real ${esc(c.name)} would open in a new tab at</p><pre>https://${esc(sa.subdomain)}.${esc(s.svc)}.cfapps.${esc(sa.region)}.hana.ondemand.com</pre><p class="small muted">This dummy has no screens for it.</p>`);
  }
  function noaccess(sa, tech) {
    const c = svc(tech);
    return `<div class="card" style="max-width:720px;margin:40px auto;text-align:center"><div style="font-size:40px">🔒</div><h2>${esc(c.name)}</h2><p>To run this application, you need at least the Viewer role. Please contact your administrator.</p></div>` +
      learn(`<b>Why:</b> subscribing does not give anyone access. An admin must assign one of these role collections to you: ${(c.roleNeeded || []).map(r => `<b>${esc(r)}</b>`).join(', ')}.<br><b>Fix it:</b> <a href="${saH(sa, 'users')}">Security → Users</a> → select yourself → Assign Role Collection. Then come back to Instances and Subscriptions → Go to Application. (In a real system, log out and in again.)`);
  }
  function keyJson(tech, sa) {
    const id = 'sb-' + uid() + '!b' + (Math.random() * 9000 | 0); const secret = uid() + uid() + '$' + uid();
    const xs = `https://${sa.subdomain}.authentication.${sa.region}.hana.ondemand.com`;
    if (tech === 'aicore') return { clientid: id + '|aicore!b540', clientsecret: secret, url: xs, identityzone: sa.subdomain, identityzoneid: sa.tenantId, appname: id + '|aicore!b540', serviceurls: { AI_API_URL: S.ai.connections[0].url } };
    if (tech === 'objectstore') return { access_key_id: 'AKIA' + uid().toUpperCase(), secret_access_key: secret, bucket: 'hcp-' + uid(), host: 's3-eu-central-1.amazonaws.com', region: 'eu-central-1', uri: 's3://…', username: 'hcp-s3-' + uid() };
    if (tech === 'hana-cloud') return { host: guid() + '.hana.prod-' + sa.region + '.hanacloud.ondemand.com', port: '443', user: 'DBADMIN_' + uid().toUpperCase(), password: secret, schema: 'USR_' + uid().toUpperCase(), certificate: '-----BEGIN CERTIFICATE-----…' };
    return { clientid: id, clientsecret: secret, url: xs, uri: `https://${tech}.cfapps.${sa.region}.hana.ondemand.com`, xsappname: id, identityzone: sa.subdomain, tenantid: sa.tenantId };
  }
  function createKey(sa, inst) {
    form({ title: 'New Service Key', fields: [{ name: 'name', label: 'Service Key Name', req: true, value: inst.name + '-key', validate: v => inst.keys.some(k => k.name === v) ? 'Name already used' : '' }, { name: 'params', label: 'Configure parameters (JSON, optional)', type: 'textarea', mono: true }], submit: 'Create',
      onSubmit: v => { inst.keys.push({ name: v.name, created: now(), json: keyJson(inst.svc, sa) }); commit('Service key created'); } });
  }
  function instDetail(sa, id) {
    const i = sa.insts.find(x => x.id === id); if (!i) return missing();
    i.keys.forEach(k => { if (!k.json) k.json = keyJson(i.svc, sa); });
    const apps = (sa.cf?.spaces.find(s => s.name === i.space)?.apps) || [];
    return head(`Instance: ${esc(i.name)}`, btn('Create Service Key', () => createKey(sa, i), 'primary')) +
      `<div class="card">${kv([['Service', esc(svc(i.svc).name)], ['Technical Name', `<span class="mono">${esc(i.svc)}</span>`], ['Plan', esc(i.plan)], ['Runtime Environment', esc(i.env)], ['Scope', esc(i.space || '-')], ['Instance ID', `<span class="mono">${esc(i.id)}</span>`], ['Status', badge(i.status)], ['Created On', fmtDate(i.created)]])}</div>` +
      (i.env === 'Cloud Foundry' ? `<div class="card"><div class="toolbar"><h3 style="margin:0">Bound Applications (${i.bindings.length})</h3><span class="grow"></span>${btn('Create', () => form({ title: 'Bind Application', fields: [{ name: 'app', label: 'Application', type: 'select', req: true, options: apps.map(a => a.name), hint: apps.length ? '' : 'No apps in this space yet. Deploy one from the space page.' }], submit: 'Create', onSubmit: v => { i.bindings.push({ app: v.app, created: now() }); commit('Bound. The app now reads the credentials from VCAP_SERVICES.'); } }), 'sm')}</div>${table([{ h: 'Application', f: b => esc(b.app) }, { h: 'Created On', f: b => fmtDate(b.created) }], i.bindings, { empty: 'No bound applications' })}</div>` : '') +
      `<div class="card"><h3 style="margin-top:0">Service Keys (${i.keys.length})</h3>${table([{ h: 'Name', f: k => `<b>${esc(k.name)}</b>` }, { h: 'Created On', f: k => fmtDate(k.created) }, { h: '', f: k => `<a data-cb="${cb(() => { const ov = infoDlg('Credentials: ' + k.name, `<p class="small muted">These are the values an app or tool (for example the AI Launchpad connection) needs. Dummy values.</p>${json(k.json)}<p>${btn('Copy JSON', () => copy(JSON.stringify(k.json, null, 2)), 'sm')} ${btn('Download', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(k.json, null, 2)])); a.download = k.name + '.json'; a.click(); }, 'sm')}</p>`, 'wide'); })}">View</a> · <a data-cb="${cb(() => { i.keys = i.keys.filter(z => z !== k); commit('Key deleted'); })}">Delete</a>` }], i.keys, { empty: 'No service keys' })}</div>` +
      learn(i.svc === 'aicore' ? 'Download this key and upload it in <a href="#/launchpad/workspaces">AI Launchpad → Workspaces → Add</a> to create the AI API connection. The <span class="mono">serviceurls.AI_API_URL</span> is the base URL for every AI Core API call.' : 'The key holds a client ID and secret. Code exchanges them at <span class="mono">url + /oauth/token</span> for an access token.');
  }
  function spaces(sa) {
    if (!sa.cf) return `<div class="banner info">Cloud Foundry is not enabled.</div>`;
    return head(`Org: ${esc(sa.cf.org)} - Spaces`, btn('Create Space', () => createSpace(sa), 'primary')) +
      `<div class="cards">${sa.cf.spaces.map(s => `<div class="tile" data-cb="${cb(() => go(saH(sa, 'space/' + encodeURIComponent(s.name))))}"><h3>${esc(s.name)}</h3><div class="meta">${plural(s.apps.length, 'application')}<br>${plural(sa.insts.filter(i => i.space === s.name).length, 'service instance')}</div></div>`).join('') || '<div class="muted">No spaces</div>'}</div>`;
  }
  function spaceDetail(sa, name, ctx) {
    const sp = sa.cf?.spaces.find(s => s.name === name); if (!sp) return missing();
    const t = ctx.q.tab || 'apps'; const mem = (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY')?.qty || 0); const used = sp.apps.length;
    const body = t === 'apps' ? `<div class="subline">Memory used: ${used} GB of ${mem} GB</div>` + table([{ h: 'Name', f: a => `<b>${esc(a.name)}</b>` }, { h: 'State', f: a => badge(a.state) }, { h: 'Instances', f: a => '1/1' }, { h: 'Memory per Instance', f: () => '1 GB' }, { h: 'Disk per Instance', f: () => '512 MB' }, { h: 'Route', f: a => `<span class="mono small">${esc(a.route)}</span>` },
      { h: '', f: a => `<a data-cb="${cb(() => { a.state = a.state === 'Started' ? 'Stopped' : 'Started'; commit(); })}">${a.state === 'Started' ? 'Stop' : 'Start'}</a> · <a data-cb="${cb(() => { sp.apps = sp.apps.filter(z => z !== a); commit('Deleted'); })}">Delete</a>` }], sp.apps, { empty: 'No applications. Click Deploy Application.' })
      : t === 'svcs' ? table([{ h: 'Instance', f: i => `<a href="${saH(sa, 'instances/' + i.id)}">${esc(i.name)}</a>` }, { h: 'Service', f: i => esc(svc(i.svc).name) }, { h: 'Plan', f: i => esc(i.plan) }, { h: 'Bound Apps', f: i => i.bindings.length }], sa.insts.filter(i => i.space === sp.name), { empty: 'No instances in this space' })
        : table([{ h: 'User', f: m => esc(m.email) }, { h: 'Roles', f: m => m.roles.join(', ') }], sp.members || [], { empty: 'No members' });
    return head(`Space: ${esc(sp.name)}`, btn('Deploy Application', () => form({ title: 'Deploy Application', fields: [{ name: 'file', label: 'File Location (zip, war, jar or ear)', type: 'file', req: true, accept: '.zip,.war,.jar,.ear,.mtar', fileLabel: v => v.file__name }, { name: 'mode', label: 'Deploy with', type: 'radio', value: 'manifest', options: [{ v: 'manifest', l: 'Manifest' }, { v: 'custom', l: 'Custom Settings' }] }, { name: 'manifest', label: 'Manifest Location', type: 'file', show: v => v.mode === 'manifest', accept: '.yml,.yaml' }, { name: 'appname', label: 'Application Name', show: v => v.mode === 'custom' }, { name: 'start', label: 'Start application after deploy', type: 'checkbox', value: true }], submit: 'Deploy',
      onSubmit: v => { if (used + 1 > mem) return `Not enough memory quota (${mem} GB). Add Cloud Foundry Runtime MEMORY under Entitlements.`; const n = v.appname || (v.file__name || 'app').replace(/\.\w+$/, ''); sp.apps.push({ name: n, state: v.start ? 'Started' : 'Stopped', route: `${sa.subdomain}-${sp.name}-${slug(n)}.cfapps.${sa.region}.hana.ondemand.com` }); commit('Application deployed'); } }), 'primary')) +
      tabs([{ id: 'apps', label: 'Applications' }, { id: 'svcs', label: 'Service Instances' }, { id: 'members', label: 'Space Members' }], t, id => `${saH(sa, 'space/' + encodeURIComponent(sp.name))}?tab=${id}`) + body +
      learn('Pick any small .zip from your computer: the dummy only reads its name. In real life you would push with <span class="mono">cf push</span> or deploy an MTA archive (.mtar).', 'guess');
  }
  function spaceQuotas(sa) { return head('Space Quotas', btn('Create', () => toast('Space quota plans are not simulated'), '')) + '<div class="empty card">No space quota plans. Without one, a space can use the whole org memory.</div>'; }
  function orgMembers(sa) { return head('Org Members', btn('Add Members', () => toast('Not simulated'))) + table([{ h: 'User', f: u => esc(u) }, { h: 'Org Roles', f: () => 'Org Manager' }], [S.me.email]); }
  function html5() { return learn('Lists UI5/Fiori apps deployed to the HTML5 Application Repository of this subaccount. You open them from here or add them to a Work Zone site.') + head('HTML5 Applications') + table([{ h: 'Application', f: a => a }, { h: 'Version', f: () => '1.0.0' }], [], { empty: 'No HTML5 applications deployed' }); }
  function connectors() { return learn('Cloud Connectors are installed on-premise and connect <b>to</b> the subaccount; they are not created here. Once connected, they show here with their Location ID.') + head('Cloud Connectors') + '<div class="empty card">No Cloud Connectors are connected to this subaccount.</div>'; }

  function destinations(sa) {
    return learn('A <b>destination</b> stores a target URL and how to authenticate. SAP Build, Joule Studio and apps call systems by destination name. Extra properties such as <span class="mono">sap.processautomation.enabled=true</span> make it visible to SAP Build.') +
      head(`Subaccount: ${esc(sa.name)} - Destinations`, menuBtn('Create Destination', [{ label: 'From Scratch', fn: () => editDest(sa) }, { label: 'From File', fn: () => importDest(sa) }, { label: 'From Service Instance', fn: () => toast('Pick a service instance: not simulated') }], 'primary')) +
      table([{ h: 'Name', f: d => `<b>${esc(d.name)}</b>` }, { h: 'Type', f: d => esc(d.type) }, { h: 'URL', f: d => `<span class="mono small">${esc(d.url)}</span>` }, { h: 'Proxy Type', f: d => esc(d.proxy) }, { h: 'Authentication', f: d => esc(d.auth) },
        { h: 'Actions', f: d => `<a data-cb="${cb(() => checkConn(sa, d))}">Check Connection</a> · <a data-cb="${cb(() => editDest(sa, d))}">Edit</a> · <a data-cb="${cb(() => { const blob = new Blob([JSON.stringify(d, null, 2)]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = d.name; a.click(); })}">Export</a> · <a data-cb="${cb(() => { sa.dests = sa.dests.filter(x => x !== d); commit('Deleted'); })}">Delete</a>` }], sa.dests, { empty: 'No destinations' });
  }
  function checkConn(sa, d) {
    const ok = d.proxy !== 'OnPremise' || sa.connectors.length;
    infoDlg('Check Connection', ok ? `<div class="banner ok">Connection to "${esc(d.name)}" established. Response returned: "200: OK"</div>` : `<div class="banner err">Failed to reach "${esc(d.name)}". No Cloud Connector with this Location ID is connected to the subaccount.</div>`);
  }
  function editDest(sa, d) {
    const AUTH = ['NoAuthentication', 'BasicAuthentication', 'OAuth2ClientCredentials', 'OAuth2SAMLBearerAssertion', 'OAuth2UserTokenExchange', 'OAuth2JWTBearer', 'OAuth2Password', 'PrincipalPropagation', 'ClientCertificateAuthentication', 'SAMLAssertion'];
    form({ title: d ? `Edit ${d.name}` : 'Create New Destination', size: 'wide', values: d ? { name: d.name, type: d.type, desc: d.desc, url: d.url, proxy: d.proxy, auth: d.auth, props: (d.props || []).map(p => `${p.k}=${p.v}`).join('\n') } : { type: 'HTTP', proxy: 'Internet', auth: 'NoAuthentication' },
      fields: [{ name: 'name', label: 'Name', req: true, readonlyIf: () => !!d }, { name: 'type', label: 'Type', type: 'select', placeholder: false, options: ['HTTP', 'RFC', 'LDAP', 'MAIL', 'TCP'] }, { name: 'desc', label: 'Description' },
        { name: 'url', label: 'URL', req: true, show: v => v.type === 'HTTP' }, { name: 'proxy', label: 'Proxy Type', type: 'select', placeholder: false, show: v => v.type === 'HTTP', options: ['Internet', 'OnPremise', 'PrivateLink'] },
        { name: 'loc', label: 'Location ID', show: v => v.proxy === 'OnPremise', hint: 'Must match the Location ID of the Cloud Connector.' },
        { name: 'auth', label: 'Authentication', type: 'select', placeholder: false, show: v => v.type === 'HTTP', options: AUTH },
        { name: 'user', label: 'User', show: v => ['BasicAuthentication', 'OAuth2Password'].includes(v.auth) }, { name: 'pw', label: 'Password', type: 'password', show: v => ['BasicAuthentication', 'OAuth2Password'].includes(v.auth) },
        { name: 'cid', label: 'Client ID', show: v => v.auth.startsWith('OAuth2') }, { name: 'csec', label: 'Client Secret', type: 'password', show: v => v.auth.startsWith('OAuth2') },
        { name: 'tsut', label: 'Token Service URL Type', type: 'radio', value: 'Dedicated', show: v => v.auth.startsWith('OAuth2'), options: ['Dedicated', 'Common'] }, { name: 'tsu', label: 'Token Service URL', show: v => v.auth.startsWith('OAuth2') },
        { name: 'jdk', label: 'Use default JDK truststore', type: 'checkbox', value: true },
        { name: 'props', label: 'Additional Properties (one key=value per line)', type: 'textarea', mono: true, placeholder: 'sap.processautomation.enabled=true\nsap.applicationdevelopment.actions.enabled=true\nHTML5.DynamicDestination=true' }],
      submit: d ? 'Save' : 'Create',
      onSubmit: v => { const o = { name: v.name, type: v.type, desc: v.desc, url: v.url, proxy: v.proxy, auth: v.auth, props: v.props.split('\n').filter(l => l.includes('=')).map(l => ({ k: l.split('=')[0].trim(), v: l.split('=').slice(1).join('=').trim() })) };
        if (d) Object.assign(d, o); else { if (sa.dests.some(x => x.name === v.name)) return 'A destination with this name exists'; sa.dests.push(o); } commit(d ? 'Saved' : 'Destination created'); } });
  }
  function importDest(sa) {
    form({ title: 'Import Destination', fields: [{ name: 'file', label: 'Destination file (JSON or properties)', type: 'file', req: true, fileLabel: v => v.file__name }], submit: 'Import', onSubmit: v => { let o; try { o = JSON.parse(v.file); } catch (e) { o = { name: (v.file__name || 'imported').replace(/\.\w+$/, ''), type: 'HTTP', url: 'https://example.com', proxy: 'Internet', auth: 'NoAuthentication', props: [] }; } sa.dests.push(o); commit('Imported'); } });
  }
  function saRoles(sa) {
    return learn('Roles come from <b>role templates</b> that each application defines. Platform roles (cis-local, xsuaa…) are always there; subscribing to an app adds its roles.') +
      head(`Subaccount: ${esc(sa.name)} - Roles`) + table([{ h: 'Role Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Application Identifier', f: r => `<span class="mono">${esc(r.app)}</span>` }, { h: 'Role Template', f: r => esc(r.tmpl) }, { h: 'Description', f: r => esc(r.desc || '') }], rolesFor(sa, 'sa'));
  }
  function saTrust(sa) {
    return learn('<b>Application users</b> of this subaccount log in through these identity providers. The SAP default IdP is always there. Connect your own <b>SAP Cloud Identity Services (IAS)</b> tenant with Establish Trust, then map IAS groups to role collections.') +
      head(`Subaccount: ${esc(sa.name)} - Trust Configuration`, btn('Establish Trust', () => form({ title: 'Configure Tenant', steps: [
        { title: 'Choose Tenant', fields: [{ name: 't', label: 'Tenant', type: 'radio', req: true, options: [{ v: 'acme.accounts.example.com', l: 'acme.accounts.example.com', d: 'Type: Productive · Data center: Europe (Frankfurt)' }] }] },
        { title: 'Configure Main Information', fields: [{ name: 'name', label: 'Name', req: true, value: 'CIS_Trust' }, { name: 'desc', label: 'Description' }, { name: 'origin', label: 'Origin Key', type: 'readonly', value: 'acme-ias' }] },
        { title: 'Configure Identity Provider and Parameters', fields: [{ name: 'logon', label: 'Available for User Logon', type: 'checkbox', value: true }, { name: 'shadow', label: 'Create Shadow Users on User Logon', type: 'checkbox', value: true }, { name: 'link', label: 'Link Text for User Logon', value: 'Company login' }] },
        { title: 'Review', review: true }], submit: 'Finish',
      onSubmit: v => { sa.trust.push({ name: v.name, origin: 'acme-ias', protocol: 'OpenID Connect', status: 'Active', logon: v.logon, shadow: v.shadow, link: v.link, maps: [] }); commit('Trust established. A logon page will now offer both identity providers.'); } }), 'primary') + btn('Add SAML Trust', () => form({ title: 'New SAML Trust Configuration', fields: [{ name: 'meta', label: 'Metadata File', type: 'file', accept: '.xml' }, { name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description' }], onSubmit: v => { sa.trust.push({ name: v.name, origin: slug(v.name), protocol: 'SAML 2.0', status: 'Active', logon: true, shadow: true, maps: [] }); commit('SAML trust added'); } })) + btn('Download SAML Metadata', () => toast('Downloaded dummy saml-metadata.xml'))) +
      table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Status', f: r => badge(r.status, 'ok') }, { h: 'Origin Key', f: r => `<span class="mono">${esc(r.origin)}</span>` }, { h: 'Protocol', f: r => esc(r.protocol) }, { h: 'Available for User Logon', f: r => r.logon ? '✓' : '' }, { h: 'Create Shadow Users', f: r => r.shadow ? '✓' : '' }], sa.trust, { onRow: r => trustDetail(sa, r) });
  }
  function trustDetail(sa, r) {
    r.maps = r.maps || [];
    form({ title: `Trust: ${r.name}`, size: 'wide', html: `<h3>Role Collection Mappings</h3><p class="small muted">Everyone whose token carries the attribute value gets the role collection.</p>` + (r.maps.length ? table([{ h: 'Role Collection', f: m => esc(m.rc) }, { h: 'Attribute', f: m => esc(m.attr) }, { h: 'Value', f: m => esc(m.val) }], r.maps) : '<p class="muted small">No mappings yet.</p>'),
      fields: [{ name: 'logon', label: 'Available for User Logon', type: 'checkbox', value: r.logon }, { name: 'shadow', label: 'Create Shadow Users on User Logon', type: 'checkbox', value: r.shadow }, { name: 'link', label: 'Link Text for User Logon', value: r.link || '' },
        { name: 'rc', label: 'Add mapping: Role Collection', type: 'select', options: sa.rcs.map(x => x.name) }, { name: 'attr', label: 'Attribute', type: 'select', placeholder: false, options: ['Groups', 'email', 'user_uuid'] }, { name: 'val', label: 'Value', placeholder: 'e.g. cTMS_Operator' }],
      submit: 'Save', onSubmit: v => { Object.assign(r, { logon: v.logon, shadow: v.shadow, link: v.link }); if (v.rc && v.val) r.maps.push({ rc: v.rc, attr: v.attr, val: v.val }); commit('Saved'); } });
  }
  function saSettings(sa, x, ctx) {
    const t = ctx.q.tab || 'token';
    return head(`Subaccount: ${esc(sa.name)} - Settings`) + tabs([{ id: 'domains', label: 'Trusted Domains' }, { id: 'token', label: 'Token Validity' }, { id: 'keys', label: 'Signing Keys' }], t, id => `${saH(sa, 'settings')}?tab=${id}`) +
      (t === 'token' ? `<div class="card" style="max-width:560px">${kv([['Current Access Token Validity', sa.tokenValidity.access + ' seconds'], ['Current Refresh Token Validity', sa.tokenValidity.refresh + ' seconds']])}<p>${btn('Set Token Validity', () => form({ title: 'Set Token Validity', fields: [{ name: 'a', label: 'Access Token Validity (seconds)', type: 'number', value: sa.tokenValidity.access }, { name: 'r', label: 'Refresh Token Validity (seconds)', type: 'number', value: sa.tokenValidity.refresh }], submit: 'Save', onSubmit: v => { sa.tokenValidity = { access: +v.a, refresh: +v.r }; commit('Saved'); } }), 'primary')}</p></div>`
        : t === 'domains' ? `${btn('Add', () => form({ title: 'Add Trusted Domain', fields: [{ name: 'd', label: 'Domain', req: true, placeholder: 'myapp.example.com' }], onSubmit: v => { sa.trustedDomains.push(v.d); commit('Added'); } }))}` + table([{ h: 'Domain', f: d => esc(d) }], sa.trustedDomains, { empty: 'No custom trusted domains' })
          : table([{ h: 'Key ID', f: () => 'default-jwt-key-' + sa.tenantId.slice(0, 8) }, { h: 'Active', f: () => '✓' }, { h: 'Created On', f: () => fmtDate(sa.created) }], [1]));
  }
  function saUsage(sa) {
    const rows = sa.ents.map(e => ({ s: svc(e.svc).name, p: e.plan, u: Math.round(Math.random() * 100) }));
    return head(`Subaccount: ${esc(sa.name)} - Usage Analytics`) + '<div class="subline">Made-up numbers, redrawn each visit.</div>' + table([{ h: 'Service', f: r => esc(r.s) }, { h: 'Plan', f: r => esc(r.p) }, { h: 'Usage (current month)', f: r => r.u + ' units' }], rows);
  }

  Products.cockpit = { title: 'BTP Cockpit', homeHash: '#/cockpit/ga/home', nav, page, joule: 'cockpit',
    favorite: ctx => { if (ctx.parts[0] === 'ga' && ['favorites', 'legal'].includes(ctx.parts[1])) return null; const e = entOf(ctx); return { on: isFavE(e.kind, e.id), toggle: () => toggleFavE(e.kind, e.id) }; },
    shellItems: () => [
      { icon: 'marketing-campaign', text: "What's New", fn: el => window.Cockpit.whatsNew && window.Cockpit.whatsNew(el) },
      { icon: 'feedback', text: 'Give Feedback', fn: () => window.Cockpit.feedback && window.Cockpit.feedback() },
      { icon: 'sys-help', text: 'Help', fn: el => window.Cockpit.help && window.Cockpit.help(el) }] };
  Object.assign(window.Cockpit, { auditLog, enableCf, enableKyma, createSpace, SA, DIR, isFavE, toggleFavE, SA_ICON, DIR_ICON, keyJson, addAppRcs, hasRc, crumb, saH, base, CK, meIn, isEntitled, entKind, entKey, gaQuota, assignedTotal, remaining, parentName,
    createSubaccount, editSubaccount, moveSubaccount, deleteSubaccount, createDirectory, runBooster, entEditor, addServicePlans, usersPage, rcsPage, rcDetail });
})();
