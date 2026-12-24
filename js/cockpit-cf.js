/* BTP Cockpit: Cloud Foundry org administration - Spaces, the space level (Applications, Service Marketplace,
   Service Instances, Routes, Space Members, Space Events), the application level (Overview with instances,
   Service Bindings, Routes, Environment Variables, Logs, Events), Space Quotas and Org Members.
   From SAP Help "Org Administration Using the Cockpit" (Spaces, Space Members, Space Quotas, Org Members, Space Events),
   "Application Operations in the Cloud Foundry Environment" (Deploy, Start/Stop/Restart, Restage, Instances,
   Environment Variables, Logs, Events, Routes) and "About Roles in the Cloud Foundry Environment". */
'use strict';
(function () {
  const C = window.Cockpit;
  const ORG_ROLES = ['Org Manager', 'Org Billing Manager', 'Org Auditor'];
  const SPACE_ROLES = ['Space Manager', 'Space Developer', 'Space Auditor', 'Space Supporter'];
  const UQ = C.cfUI = C.cfUI || { q: '', sort: 1, qq: '', mq: '', eq: '', aq: '', evMore: 0 };
  const ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const mb = n => n < 0 || n == null ? 'Unlimited' : n >= 1024 && n % 1024 === 0 ? `${n} MB (${n / 1024}GB)` : `${n} MB`;
  const lim = n => n < 0 || n == null ? 'Unlimited' : String(n);
  const SH = (sa, sp, p = '') => C.saH(sa, 'space/' + encodeURIComponent(sp.name) + (p ? '/' + p : ''));
  const AH = (sa, sp, a, p = '') => SH(sa, sp, 'app/' + encodeURIComponent(a.name) + (p ? '/' + p : ''));
  const domain = sa => `cfapps.${sa.region}.hana.ondemand.com`;
  const ts = () => Date.now();

  /* ---------- data upgrade ---------- */
  function ensure(sa) {
    const cf = sa.cf; if (!cf || cf.v === 2) return cf;
    cf.quotas = cf.quotas || [{ name: 'small-dev', mem: 1024, routes: 10, svcs: 10, perInst: 512, appInst: 10, paid: false }]; cf.members = cf.members || [{ email: S.me.email, origin: 'sap.ids', roles: ['Org Manager'] }];
    cf.spaces.forEach(sp => {
      sp.id = sp.id || guid(); sp.quota = sp.quota || null; sp.created = sp.created || sa.created;
      sp.members = (sp.members && sp.members.length ? sp.members : [{ email: S.me.email, roles: ['Space Manager', 'Space Developer'] }]).map(m => Object.assign({ origin: 'sap.ids' }, m));
      sp.routes = sp.routes || []; sp.events = sp.events || [{ t: sp.created, type: 'audit.space.create', actor: S.me.email, target: sp.name, ttype: 'space' }];
      sp.apps.forEach(a => normApp(sa, sp, a));
    });
    cf.v = 2; save(); return cf;
  }
  function normApp(sa, sp, a) {
    a.id = a.id || guid(); a.mem = a.mem || 1024; a.disk = a.disk || 512; a.n = a.n || 1; a.buildpack = a.buildpack || 'nodejs_buildpack'; a.created = a.created || ts(); a.env = a.env || {}; a.logs = a.logs || []; a.events = a.events || [];
    if (a.route !== undefined) { const host = a.route.split('.')[0]; if (!sp.routes.some(r => r.host === host)) sp.routes.push({ id: guid(), host, domain: domain(sa), path: '', apps: [a.name] }); delete a.route; }
    if (!a.logs.length) log(a, 'STG', 0, 'Downloading buildpack ' + a.buildpack), log(a, 'APP/PROC/WEB', 0, a.state === 'Started' ? 'Server listening on port 8080' : 'Exit status 0');
  }
  function log(a, src, n, msg, type = 'STDOUT') { a.logs.push({ t: ts(), type, src: `[${src}/${n}]`, msg }); if (a.logs.length > 200) a.logs.shift(); }
  // an event of a space, and of the app it is about; d: what changed (cf events shows it)
  function ev(sp, type, target, ttype, a, d) { const e = Object.assign({ t: ts(), type, actor: S.me.email, target, ttype }, d ? { d } : {}); sp.events = sp.events || []; sp.events.unshift(e); if (a) { a.events = a.events || []; a.events.unshift(e); } }
  // after a change of routes: the address that MyBTP keeps for a running app has to be one of its routes
  const synced = (sp, t) => { if (window.BAS && BAS.cfRouteSync) BAS.cfRouteSync(sp); commit(t); };
  // maps a route to an app, or takes it away
  const mapRoute = (sp, r, n, on) => { r.apps = r.apps.filter(x => x !== n).concat(on ? [n] : []); ev(sp, on ? 'audit.app.map-route' : 'audit.app.unmap-route', n, 'app', sp.apps.find(a => a.name === n), `${r.host}.${r.domain}${r.path || ''}`); synced(sp, on ? 'Route mapped' : 'Route unmapped'); };
  const forget = a => { if (!window.BAS || !BAS.store) return; delete BAS.store().cfApps[a.id]; delete BAS.RT['cf:' + a.id]; };
  const orgQuota = sa => ({ mem: (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY')?.qty || 0) * 1024, routes: 20, svcs: 500, perInst: 16384, appInst: -1 });
  const spaceMemUsed = sp => sp.apps.filter(a => a.state === 'Started').reduce((n, a) => n + a.mem * a.n, 0);
  const orgMemUsed = sa => sa.cf.spaces.reduce((n, sp) => n + spaceMemUsed(sp), 0);
  const quotaOf = (sa, sp) => sp.quota && sa.cf.quotas.find(q => q.name === sp.quota);
  const memLimit = (sa, sp) => { const q = quotaOf(sa, sp); const o = orgQuota(sa).mem; return q && q.mem >= 0 ? Math.min(q.mem, o) : o; };
  const findSpace = (sa, name) => sa.cf && sa.cf.spaces.find(s => s.name === name);
  const noCf = sa => `${head(`Subaccount: ${esc(sa.name)}`)}${illus('NoData', 'Cloud Foundry is not enabled', 'Enable Cloud Foundry in this subaccount to create an org, spaces and space quotas.', `<ui5-button design="Emphasized" data-cb="${cb(() => C.enableCf(sa))}">Enable Cloud Foundry</ui5-button>`)}`;
  const bar = (used, max) => { const pct = max > 0 ? Math.min(100, used / max * 100) : used ? 100 : 0; return `<div class="cf-bar ${pct >= 90 ? 'hi' : ''}"><i style="width:${pct}%"></i></div>`; };

  /* ---------- side navigation at space and application level ---------- */
  C.spaceNav = (sa, ctx, top) => {
    if (ctx.parts[2] !== 'space' || !findSpace(sa, ctx.parts[3])) return null;
    const sp = findSpace(sa, ctx.parts[3]); const appN = ctx.parts[4] === 'app' && ctx.parts[5]; const a = appN && sp.apps.find(x => x.name === appN);
    if (a) { const h = p => AH(sa, sp, a, p); return [...top, { label: `Back to Space: ${sp.name}`, icon: 'nav-back', href: SH(sa, sp, 'apps'), match: '#/none' }, { sect: 'Application' }, { label: 'Overview', icon: 'detail-view', href: h('overview') }, { label: 'Service Bindings', icon: 'chain-link', href: h('bindings') }, { label: 'Routes', icon: 'map-2', href: h('routes') }, { label: 'Environment Variables', icon: 'activity-items', href: h('env') }, { label: 'Logs', icon: 'log', href: h('logs') }, { label: 'Events', icon: 'history', href: h('events') }]; }
    const h = p => SH(sa, sp, p);
    return [...top, { label: `Back to Subaccount: ${sa.name}`, icon: 'nav-back', href: C.saH(sa, 'spaces'), match: '#/none' }, { sect: 'Space' }, { label: 'Applications', icon: 'product', href: h('apps') }, { label: 'Service Marketplace', icon: 'cart', href: h('marketplace') }, { label: 'Service Instances', icon: 'add-product', href: h('instances') }, { label: 'Routes', icon: 'map-2', href: h('routes') }, { label: 'Space Members', icon: 'group', href: h('members') }, { label: 'Space Events', icon: 'history', href: h('events') }];
  };

  /* ---------- Spaces ---------- */
  function spaceDlg(sa, sp) {
    form({ title: sp ? 'Edit Space' : 'Create Space', size: 'sm', fields: [{ name: 'name', label: 'Space Name', req: true, value: sp ? sp.name : 'dev', validate: v => !/^[A-Za-z0-9._-]+$/.test(v) ? 'Use letters, numbers, ".", "-" and "_"' : sa.cf.spaces.some(s => s !== sp && s.name === v) ? 'A space with this name already exists in the org' : '' },
      ...(sp ? [] : [{ name: 'roles', label: 'Assign Roles to Yourself', type: 'checks', value: ['Space Manager', 'Space Developer'], options: SPACE_ROLES }])], submit: sp ? 'Save' : 'Create',
    onSubmit: v => { if (sp) { ev(sp, 'audit.space.update', v.name, 'space'); sp.name = v.name; commit('Space saved'); return; }
      const n = { id: guid(), name: v.name, apps: [], members: [{ email: S.me.email, origin: 'sap.ids', roles: v.roles || [] }], quota: null, routes: [], events: [], created: ts() }; ev(n, 'audit.space.create', v.name, 'space'); sa.cf.spaces.push(n); commit('Space created'); } });
  }
  C.createSpace = sa => { ensure(sa); spaceDlg(sa); };
  C.SAP.spaces = sa => {
    if (!sa.cf) return noCf(sa); ensure(sa);
    const q = UQ.q.toLowerCase(); const list = sa.cf.spaces.filter(s => !q || s.name.toLowerCase().includes(q)).sort((a, b) => UQ.sort * a.name.localeCompare(b.name)); const oq = orgQuota(sa);
    return head(`Subaccount: ${esc(sa.name)} - Spaces`, `<ui5-button design="Emphasized" id="cfCreateSpace" data-cb="${cb(() => spaceDlg(sa))}">Create Space</ui5-button>`, `Org: ${esc(sa.cf.org)}`)
      + `<div class="cf-th"><h3>Spaces (${list.length} of ${sa.cf.spaces.length})</h3><span class="grow"></span><ui5-input placeholder="Search" value="${esc(UQ.q)}" show-clear-icon data-chg="${cb(el => { UQ.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>${ib('sort', UQ.sort > 0 ? 'Sort descending' : 'Sort ascending', () => { UQ.sort = -UQ.sort; render(); })}</div>
      <div class="cf-cards">${list.map(sp => { const qq = quotaOf(sa, sp); const st = sp.apps.filter(a => a.state === 'Started').length; const used = spaceMemUsed(sp); const lm = memLimit(sa, sp); const si = sa.insts.filter(i => i.space === sp.name).length; const sl = qq ? qq.svcs : oq.svcs;
        return `<div class="cf-card" data-space="${esc(sp.name)}"><div class="cf-ch"><div><a class="cf-name" href="${SH(sa, sp, 'apps')}">${esc(sp.name)}</a><div class="small">${st} Started <span class="cf-sep">|</span> ${sp.apps.length - st} Stopped Applications</div></div><span class="grow"></span>${ib('edit', 'Edit', () => spaceDlg(sa, sp))}${ib('delete', 'Delete', () => confirmDlg('Delete Space', `Delete the space "${esc(sp.name)}"? All applications, service instances and routes in it are deleted too.`, () => { sp.apps.forEach(forget); sa.cf.spaces = sa.cf.spaces.filter(x => x !== sp); sa.insts = sa.insts.filter(i => i.space !== sp.name); commit('Space deleted'); }, 'Delete', true))}</div>
          <div class="cf-cb"><b>${qq ? `Space Quota: ${esc(qq.name)}` : 'Org Quota'}</b><div class="cf-row"><span>Space Memory <ui5-icon name="hint" class="cf-hint" title="Memory used by all started application instances in the space, out of the space quota (or org quota) limit."></ui5-icon></span><span>${used} MB of ${lm} MB</span></div>${bar(used, lm)}<div class="cf-row"><span>Service Instances <ui5-icon name="hint" class="cf-hint" title="Service instances created in the space, out of the quota limit."></ui5-icon></span><span>${si} of ${lim(sl)}</span></div>${bar(si, sl)}</div></div>`; }).join('') || `<div class="mk-empty">${illus('NoData', 'No spaces', "Choose 'Create Space' to add one.")}</div>`}</div>`;
  };

  /* ---------- Space level ---------- */
  function deployDlg(sa, sp) {
    const dom = domain(sa);
    form({ title: 'Deploy Application', size: 'wide', fields: [
      { name: 'file', label: 'File Location', type: 'file', req: true, accept: '.zip,.war,.jar,.ear', hint: 'The archive with your application (.zip, .war, .jar or .ear).' },
      { name: 'mode', label: 'Deployment Settings', type: 'radio', value: 'manifest', options: [{ v: 'manifest', l: 'Use Manifest' }, { v: 'custom', l: 'Custom Settings' }] },
      { name: 'manifest', label: 'Manifest Location', type: 'file', show: v => v.mode === 'manifest', accept: '.yml,.yaml', hint: 'manifest.yml with name, memory, instances, routes and services.' },
      { name: 'name', label: 'Application Name', req: true, show: v => v.mode === 'custom', value: v => String(v.file__name || '').replace(/\.\w+$/, ''), validate: v => sp.apps.some(a => a.name === v) ? 'An application with this name already exists in the space' : '' },
      { name: 'mem', label: 'Memory per Instance (MB)', type: 'number', value: 1024, show: v => v.mode === 'custom' },
      { name: 'disk', label: 'Disk per Instance (MB)', type: 'number', value: 512, show: v => v.mode === 'custom' },
      { name: 'n', label: 'Instances', type: 'number', value: 1, show: v => v.mode === 'custom' },
      { name: 'route', label: 'Create Route', type: 'switch', value: true, show: v => v.mode === 'custom' },
      { name: 'host', label: 'Host', show: v => v.mode === 'custom' && v.route, value: v => slug(v.name || '') },
      { name: 'dom', label: 'Domain', type: 'select', placeholder: false, show: v => v.mode === 'custom' && v.route, options: [dom] },
      { name: 'prev', type: 'html', show: v => v.mode === 'custom' && v.route, html: v => `<p class="small">Route preview: <span class="mono">https://${esc(v.host || '')}.${esc(v.dom || dom)}</span></p>` },
      { name: 'start', label: 'Start application after deployment', type: 'checkbox', value: true }], submit: 'Deploy',
    onChange: (v, n) => { if (n === 'file' && v.file__name) { const b = String(v.file__name).replace(/\.\w+$/, ''); if (!v.name) v.name = b; if (!v.host) v.host = slug(b); } },
    onSubmit: v => {
      const name = v.mode === 'custom' ? v.name : String(v.file__name || 'app').replace(/\.\w+$/, ''); if (sp.apps.some(a => a.name === name)) return `An application named ${name} already exists in this space`;
      const mem = +v.mem || 1024, n = +v.n || 1; const need = v.start ? mem * n : 0; const free = memLimit(sa, sp) - spaceMemUsed(sp);
      if (need > free) return `Not enough memory quota: the application needs ${need} MB, ${Math.max(0, free)} MB are free. Add Cloud Foundry Runtime MEMORY under Entitlements, or assign a larger space quota.`;
      const a = { id: guid(), name, state: v.start ? 'Started' : 'Stopped', mem, disk: +v.disk || 512, n, buildpack: /\.jar|\.war/.test(v.file__name || '') ? 'sap_java_buildpack' : 'nodejs_buildpack', created: ts(), env: {}, logs: [], events: [] };
      sp.apps.push(a); log(a, 'API', 0, `Created app with guid ${a.id}`); log(a, 'STG', 0, `Downloading ${a.buildpack}...`); log(a, 'STG', 0, 'Uploading droplet... Done');
      if (v.mode === 'manifest' || v.route) { const host = v.mode === 'custom' ? (v.host || slug(name)) : `${slug(name)}-${sa.subdomain}`; sp.routes.push({ id: guid(), host, domain: dom, path: '', apps: [name] }); ev(sp, 'audit.route.create', `${host}.${dom}`, 'route'); }
      ev(sp, 'audit.app.create', name, 'app', a); if (v.start) { a.started = now(); ev(sp, 'audit.app.start', name, 'app', a); log(a, 'APP/PROC/WEB', 0, 'Server listening on port 8080'); }
      commit('Application deployed');
    } });
  }
  // an app that runs in MyBTP starts from its files and may crash; for the other apps only the log says that they listen
  const boot = async (a, line) => { if (window.BAS && BAS.cfBoot && BAS.store().cfApps[a.id]) { BAS.cfRebind(a); await BAS.cfBoot(a); } else log(a, 'APP/PROC/WEB', 0, line); };
  const up = a => (a.state === 'Started' && !a.crash ? a.n : 0); const crashed = a => a.state === 'Started' && !!a.crash;
  function startStop(sa, sp, a, on) {
    if (on) { const free = memLimit(sa, sp) - spaceMemUsed(sp); if (a.mem * a.n > free) { infoDlg('Not Enough Memory', `<p>Starting ${esc(a.name)} needs ${a.mem * a.n} MB; only ${Math.max(0, free)} MB of the ${sp.quota ? 'space' : 'org'} quota are free.</p>`, 'sm'); return; } }
    a.state = on ? 'Started' : 'Stopped'; if (on) a.started = now(); ev(sp, on ? 'audit.app.start' : 'audit.app.stop', a.name, 'app', a);
    if (!on) { delete a.crash; if (window.BAS && BAS.RT) delete BAS.RT['cf:' + a.id]; log(a, 'APP/PROC/WEB', 0, 'Exit status 143 (stopped by user)'); commit(`${a.name} stopped`); return; }
    boot(a, 'Server listening on port 8080').then(() => commit(a.crash ? `${a.name} crashed right after its start. Look at its logs.` : `${a.name} started`));
  }
  function apps(sa, sp) {
    const q = UQ.aq.toLowerCase(); const list = sp.apps.filter(a => !q || a.name.toLowerCase().includes(q)); const routesOf = a => sp.routes.filter(r => r.apps.includes(a.name));
    return head(`Space: ${esc(sp.name)} - Applications`, `<ui5-button design="Emphasized" id="cfDeploy" data-cb="${cb(() => deployDlg(sa, sp))}">Deploy Application</ui5-button>`, `Memory: ${spaceMemUsed(sp)} MB of ${memLimit(sa, sp)} MB used`)
      + `<div class="mk-card"><div class="is-sh"><b>Applications (${list.length})</b><span class="grow"></span><ui5-switch id="cfAutoRefresh" text-on="" text-off="" ${UQ.auto ? 'checked' : ''} tooltip="Auto-Refresh" data-chg="${cb(el => { UQ.auto = el.checked; clearInterval(UQ.autoT); if (UQ.auto) UQ.autoT = setInterval(() => { if (!/\/space\/[^/]+\/apps/.test(location.hash)) { clearInterval(UQ.autoT); UQ.auto = false; return; } if (!document.querySelector('.overlay')) render(); }, 15000); })}"></ui5-switch><span class="small">Auto-Refresh</span><ui5-input placeholder="Search" value="${esc(UQ.aq)}" show-clear-icon data-chg="${cb(el => { UQ.aq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      <table class="is-tbl"><tr><th>Name</th><th>Requested State</th><th>Instances</th><th>Memory per Instance</th><th>Disk per Instance</th><th>Application Routes</th><th>Actions</th></tr>${list.map(a => `<tr data-app="${esc(a.name)}"><td><a href="${AH(sa, sp, a, 'overview')}"><b>${esc(a.name)}</b></a></td><td><ui5-tag design="${a.state === 'Started' ? 'Positive' : 'Neutral'}">${a.state}</ui5-tag></td><td>${up(a)}/${a.n}${crashed(a) ? ' <ui5-tag design="Negative">Crashed</ui5-tag>' : ''}</td><td>${a.mem} MB</td><td>${a.disk} MB</td><td class="small">${routesOf(a).map(r => `<a href="https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}" target="_blank" rel="noopener">${esc(r.host)}.${esc(r.domain)}${esc(r.path)}</a>`).join('<br>') || '-'}</td>
        <td class="is-act">${a.state === 'Started' ? ib('stop', 'Stop', () => startStop(sa, sp, a, false)) : ib('media-play', 'Start', () => startStop(sa, sp, a, true))}${ib('delete', 'Delete', () => confirmDlg('Delete Application', `Delete ${esc(a.name)}? Its bindings are removed; routes stay in the space.`, () => { forget(a); sp.apps = sp.apps.filter(x => x !== a); sa.insts.forEach(i => { i.bindings = i.bindings.filter(b => b.app !== a.name); }); sp.routes.forEach(r => { r.apps = r.apps.filter(x => x !== a.name); }); ev(sp, 'audit.app.delete-request', a.name, 'app'); commit('Application deleted'); }, 'Delete', true))}</td></tr>`).join('') || `<tr><td colspan="7" class="is-empty">No applications. Choose 'Deploy Application', or deploy with cf push or an MTA archive.</td></tr>`}</table></div>`;
  }
  function spaceInstances(sa, sp) {
    const list = sa.insts.filter(i => i.space === sp.name);
    return head(`Space: ${esc(sp.name)} - Service Instances`, `<ui5-button design="Emphasized" data-cb="${cb(() => C.newInstance(sa))}">Create</ui5-button>`)
      + `<div class="mk-card"><table class="is-tbl"><tr><th>Name</th><th>Service</th><th>Plan</th><th>Bound Applications</th><th>Service Keys</th><th>Status</th><th></th></tr>${list.map(i => `<tr><td><a href="${C.saH(sa, 'instances/' + i.id)}"><b>${esc(i.name)}</b></a></td><td>${esc(svc(i.svc).name)}</td><td>${esc(i.plan)}</td><td>${i.bindings.map(b => esc(b.app)).join(', ') || '-'}</td><td>${i.keys.length}</td><td><ui5-tag design="${i.status === 'Created' ? 'Positive' : 'Information'}">${i.status === 'Created' ? 'Created' : esc(i.status)}</ui5-tag></td><td class="is-act">${ib('navigation-right-arrow', 'Open', () => go(C.saH(sa, 'instances/' + i.id)))}</td></tr>`).join('') || `<tr><td colspan="7" class="is-empty">No service instances in this space.</td></tr>`}</table></div>`;
  }
  function routeDlg(sa, sp, mapTo) {
    form({ title: 'Create Route', size: 'sm', fields: [{ name: 'dom', label: 'Domain', type: 'select', placeholder: false, options: [domain(sa)] }, { name: 'host', label: 'Host Name', req: true, validate: v => v.length > 63 ? 'Up to 63 characters' : !/^[a-z0-9-]+$/.test(v) ? 'Use lowercase letters, numbers and hyphens' : '' }, { name: 'path', label: 'Path (Optional)', placeholder: '/api', validate: v => v && !v.startsWith('/') ? 'A path starts with /' : '' }, { name: 'prev', type: 'html', html: v => `<p class="small">URL: <span class="mono">https://${esc(v.host || '<host name>')}.${esc(v.dom)}${esc(v.path || '')}</span></p>` }], submit: 'Save',
      onSubmit: v => { if (C.cfRouteAt(v.host, v.dom, v.path)) return 'This route already exists. Routes are globally unique.'; const r = { id: guid(), host: v.host, domain: v.dom, path: v.path || '', apps: mapTo ? [mapTo.name] : [] }; sp.routes.push(r); ev(sp, 'audit.route.create', `${v.host}.${v.dom}`, 'route'); synced(sp, 'Route created'); } });
  }
  function mapDlg(sa, sp, r) {
    form({ title: 'Map Route', size: 'sm', fields: [{ name: 'app', label: 'Application', type: 'select', req: true, options: sp.apps.filter(a => !r.apps.includes(a.name)).map(a => a.name), hint: 'Only applications in the same space can be mapped.' }], submit: 'Map', onSubmit: v => { mapRoute(sp, r, v.app, true); } });
  }
  function routes(sa, sp) {
    return head(`Space: ${esc(sp.name)} - Routes`, `<ui5-button design="Emphasized" id="cfNewRoute" data-cb="${cb(() => routeDlg(sa, sp))}">Create Route</ui5-button>`, `${sp.routes.length} of ${lim(quotaOf(sa, sp)?.routes ?? orgQuota(sa).routes)} routes`)
      + `<div class="mk-card"><table class="is-tbl"><tr><th>Route</th><th>Domain</th><th>Host</th><th>Path</th><th>Mapped Applications</th><th>Actions</th></tr>${sp.routes.map(r => `<tr><td class="mono small"><a href="https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}" target="_blank" rel="noopener">https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}</a></td><td>${esc(r.domain)}</td><td>${esc(r.host)}</td><td>${esc(r.path || '-')}</td><td>${r.apps.map(n => `${esc(n)} ${ib('decline', 'Unmap', () => { mapRoute(sp, r, n, false); })}`).join(' ') || '-'}</td><td class="is-act">${ib('chain-link', 'Map Route', () => mapDlg(sa, sp, r))}${ib('delete', 'Delete', () => confirmDlg('Delete Route', `Delete https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}?`, () => { sp.routes = sp.routes.filter(x => x !== r); ev(sp, 'audit.route.delete-request', `${r.host}.${r.domain}`, 'route'); synced(sp, 'Route deleted'); }, 'Delete', true))}</td></tr>`).join('') || `<tr><td colspan="6" class="is-empty">No routes.</td></tr>`}</table></div>`;
  }
  function membersTable(list, roles, onEdit, onDel) {
    return `<table class="is-tbl cf-mem"><tr><th>E-Mail</th><th>Origin</th>${roles.map(r => `<th class="c">${r}</th>`).join('')}<th>Actions</th></tr>${list.map((m, n) => `<tr data-member="${esc(m.email)}"><td>${esc(m.email)}</td><td>${esc(m.origin || 'sap.ids')}</td>${roles.map(r => `<td class="c">${m.roles.includes(r) ? '<ui5-icon name="accept" class="mk-ok"></ui5-icon>' : ''}</td>`).join('')}<td class="is-act">${ib('edit', 'Edit', () => onEdit(m))}${ib('delete', 'Delete', () => onDel(m, n))}</td></tr>`).join('')}</table>`;
  }
  const splitMails = s => String(s || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  const origins = sa => ['sap.ids', ...((sa.trusts || []).map(t => t.origin).filter(Boolean))];
  function addMembersDlg(sa, title, roles, list, onAdd) {
    form({ title, size: 'sm', fields: [{ name: 'mails', label: 'E-Mails', type: 'textarea', req: true, hint: 'Separate members with commas, spaces, semicolons or line breaks.', validate: v => { const bad = splitMails(v).find(m => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)); return bad ? `Not a valid e-mail address: ${bad}` : ''; } }, ...(origins(sa).length > 1 ? [{ name: 'origin', label: 'Origin', type: 'select', placeholder: false, options: origins(sa) }] : []), { name: 'roles', label: 'Roles', type: 'checks', req: true, value: [roles[roles.length > 3 ? 1 : 0]], options: roles }], submit: 'Add',
      onSubmit: v => { if (!(v.roles || []).length) return 'Select at least one role'; splitMails(v.mails).forEach(e => { const m = list.find(x => x.email === e); if (m) m.roles = [...new Set([...m.roles, ...v.roles])]; else list.push({ email: e, origin: v.origin || 'sap.ids', roles: [...v.roles] }); }); onAdd(); commit('Members added'); } });
  }
  function editRolesDlg(m, roles) { form({ title: `Edit Member: ${m.email}`, size: 'sm', fields: [{ name: 'roles', label: 'Roles', type: 'checks', value: [...m.roles], options: roles }], submit: 'Save', onSubmit: v => { if (!(v.roles || []).length) return 'Select at least one role, or delete the member'; m.roles = v.roles; commit('Roles saved'); } }); }
  function spaceMembers(sa, sp) {
    return head(`Space: ${esc(sp.name)} - Space Members`, `<ui5-button design="Emphasized" id="cfAddSpaceMembers" data-cb="${cb(() => addMembersDlg(sa, 'Add Space Members', SPACE_ROLES, sp.members, () => { sp.members.forEach(m => { if (!sa.cf.members.some(x => x.email === m.email)) sa.cf.members.push({ email: m.email, origin: m.origin, roles: [] }); }); ev(sp, 'audit.user.space_developer_add', sp.name, 'space'); }))}">Add Members</ui5-button>`)
      + learn('Space roles: <b>Space Manager</b> manages members and features of the space, <b>Space Developer</b> deploys apps and creates service instances, <b>Space Auditor</b> has read-only access, <b>Space Supporter</b> troubleshoots apps without access to their data. New members who are not in the org yet get the Org User role.', 'docs')
      + `<div class="mk-card">${membersTable(sp.members, SPACE_ROLES, m => editRolesDlg(m, SPACE_ROLES), (m, n) => confirmDlg('Delete Space Member', `Remove ${esc(m.email)} from the space? The user keeps the org membership.`, () => { sp.members.splice(n, 1); commit('Member removed'); }, 'Delete', true))}</div>`;
  }
  function spaceEvents(sa, sp) {
    const q = UQ.eq.toLowerCase(); const list = sp.events.filter(e => !q || (e.actor + ' ' + e.target).toLowerCase().includes(q)); const shown = list.slice(0, 50 + UQ.evMore * 200);
    return head(`Space: ${esc(sp.name)} - Space Events`) + `<div class="mk-card"><div class="is-sh"><b>Events (${list.length})</b><span class="grow"></span><ui5-input placeholder="Search by actor or target" value="${esc(UQ.eq)}" show-clear-icon data-chg="${cb(el => { UQ.eq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>${evTable(shown)}${shown.length < list.length ? `<p style="text-align:center"><ui5-button data-cb="${cb(() => { UQ.evMore++; render(); })}">Load More</ui5-button></p>` : ''}</div>`;
  }
  const evTable = list => `<table class="is-tbl"><tr><th>Time</th><th>Event</th><th>Actor</th><th>Target</th><th>Target Type</th><th>Description</th></tr>${list.map(e => `<tr><td>${new Date(e.t).toLocaleString()}</td><td class="mono small nw">${esc(e.type)}</td><td>${esc(e.actor)}</td><td>${esc(e.target)}</td><td>${esc(e.ttype)}</td><td class="small">${esc(e.d || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="is-empty">No events.</td></tr>'}</table>`;

  /* ---------- Application level ---------- */
  function appPage(sa, sp, a, sub) {
    const bound = sa.insts.filter(i => i.bindings.some(b => b.app === a.name)); const rts = sp.routes.filter(r => r.apps.includes(a.name)); const on = a.state === 'Started'; const run = up(a) > 0;
    const hd = (t, acts = '') => head(`Application: ${esc(a.name)} - ${t}`, acts, `<ui5-tag design="${run ? 'Positive' : on ? 'Negative' : 'Neutral'}">${run ? 'Started' : on ? 'Crashed' : 'Stopped'}</ui5-tag> Space: ${esc(sp.name)}`);
    if (sub === 'bindings') return hd('Service Bindings', `<ui5-button design="Emphasized" id="cfBind" data-cb="${cb(() => form({ title: 'Bind Service', size: 'sm', fields: [{ name: 'inst', label: 'Service Instance', type: 'select', req: true, options: sa.insts.filter(i => i.space === sp.name && !i.bindings.some(b => b.app === a.name)).map(i => ({ v: i.id, l: `${i.name} (${svc(i.svc).name})` })), hint: 'Service instances in the same space.' }, { name: 'params', label: 'Binding parameters (JSON, optional)', type: 'textarea', mono: true, rows: 3 }], submit: 'Bind', onSubmit: v => { const i = sa.insts.find(x => x.id === v.inst); i.bindings.push({ app: a.name, name: `${a.name}-${i.name}`, created: now() }); ev(sp, 'audit.service_binding.create', a.name, 'app', a); log(a, 'API', 0, `Bound service instance ${i.name}; restage the app to use it`); commit(`Bound to ${i.name}. Restage the application so it reads the credentials.`); } }))}">Bind Service</ui5-button>`)
      + `<div class="mk-card"><table class="is-tbl"><tr><th>Service Instance</th><th>Service</th><th>Plan</th><th>Bound On</th><th>Actions</th></tr>${bound.map(i => { const b = i.bindings.find(x => x.app === a.name); return `<tr><td><a href="${C.saH(sa, 'instances/' + i.id)}">${esc(i.name)}</a></td><td>${esc(svc(i.svc).name)}</td><td>${esc(i.plan)}</td><td>${fmtDate(b.created)}</td><td class="is-act">${ib('disconnected', 'Unbind', () => confirmDlg('Unbind Service', `Unbind ${esc(i.name)} from ${esc(a.name)}?`, () => { i.bindings = i.bindings.filter(x => x !== b); ev(sp, 'audit.service_binding.delete', a.name, 'app', a); commit('Unbound'); }, 'Unbind', true))}</td></tr>`; }).join('') || `<tr><td colspan="5" class="is-empty">No service bindings.</td></tr>`}</table></div>`;
    if (sub === 'routes') return hd('Routes', `<ui5-button design="Emphasized" data-cb="${cb(() => routeDlg(sa, sp, a))}">New Route</ui5-button><ui5-button data-cb="${cb(() => form({ title: 'Map Route', size: 'sm', fields: [{ name: 'r', label: 'Route', type: 'select', req: true, options: sp.routes.filter(r => !r.apps.includes(a.name)).map(r => ({ v: r.id, l: `${r.host}.${r.domain}${r.path}` })) }], submit: 'Map', onSubmit: v => { mapRoute(sp, sp.routes.find(r => r.id === v.r), a.name, true); } }))}">Map Route</ui5-button>`)
      + `<div class="mk-card"><table class="is-tbl"><tr><th>Route</th><th>Actions</th></tr>${rts.map(r => `<tr><td class="mono small"><a href="https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}" target="_blank" rel="noopener">https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}</a></td><td class="is-act">${ib('decline', 'Unmap', () => { mapRoute(sp, r, a.name, false); })}</td></tr>`).join('') || `<tr><td colspan="2" class="is-empty">No routes. The application can't be reached from outside.</td></tr>`}</table></div>`;
    if (sub === 'env') {
      const vcap = C.cfVcap(sa, sp, a);
      return hd('Environment Variables', `<ui5-button design="Emphasized" id="cfAddEnv" data-cb="${cb(() => form({ title: 'Add Variable', size: 'sm', fields: [{ name: 'k', label: 'Key', req: true, validate: v => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(v) ? 'Letters, numbers and _; not starting with a number' : '' }, { name: 'v', label: 'Value', req: true }], submit: 'Save', onSubmit: v => { a.env[v.k] = v.v; ev(sp, 'audit.app.update', a.name, 'app', a); commit('Variable saved. Restart the application to apply it.'); } }))}">Add Variable</ui5-button>`)
        + `<div class="mk-card"><h4 style="margin-top:0">User-Provided Variables</h4><table class="is-tbl"><tr><th>Key</th><th>Value</th><th>Actions</th></tr>${Object.entries(a.env).map(([k, v]) => `<tr><td class="mono">${esc(k)}</td><td class="mono small">${esc(v)}</td><td class="is-act">${ib('edit', 'Edit', () => form({ title: `Edit ${k}`, size: 'sm', fields: [{ name: 'v', label: 'Value', req: true, value: v }], submit: 'Save', onSubmit: x => { a.env[k] = x.v; commit('Saved'); } }))}${ib('delete', 'Delete', () => { delete a.env[k]; commit('Variable deleted'); })}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No user-provided variables.</td></tr>'}</table></div>
        <div class="mk-card" style="margin-top:1rem"><h4 style="margin-top:0">System-Provided Variables</h4><p class="small"><b>VCAP_SERVICES</b></p><pre class="is-json">${esc(JSON.stringify(vcap.services, null, 2))}</pre><p class="small"><b>VCAP_APPLICATION</b></p><pre class="is-json">${esc(JSON.stringify(vcap.application, null, 2))}</pre></div>
        <div class="mk-card" style="margin-top:1rem"><h4 style="margin-top:0">Environment Variable Groups</h4><div class="mk-kv"><span>Running</span><b class="mono small">{}</b><span>Staging</span><b class="mono small">{}</b></div></div>`;
    }
    if (sub === 'logs') return hd('Logs', `<ui5-button data-cb="${cb(() => { a.logs = []; commit('Logs cleared'); })}">Clear</ui5-button>`) + `<div class="mk-card"><table class="is-tbl"><tr><th>Time</th><th>Log Type</th><th>Source</th><th>Message</th></tr>${[...a.logs].reverse().map(l => `<tr><td>${new Date(l.t).toLocaleString()}</td><td>${l.type}</td><td class="mono small">${esc(l.src)}</td><td class="small">${esc(l.msg.slice(0, 80))}${l.msg.length > 80 ? ` <a data-cb="${cb(() => infoDlg('Log Message', `<pre class="is-json">${esc(l.msg)}</pre>`, 'sm'))}">More Details</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No logs.</td></tr>'}</table></div>`;
    if (sub === 'events') return hd('Events') + `<div class="mk-card">${evTable(a.events)}</div>`;
    // overview (layout of the Dec 2025 redesign: details, memory, mapped routes, instances configuration, app instances, recent logs and events)
    const ins = Array.from({ length: a.n }, (_, n) => ({ n, st: run ? 'Running' : on ? 'Crashed' : 'Down', cpu: run ? (0.3 + ((n * 7 + a.name.length) % 9) / 10).toFixed(1) + '%' : '-', mem: run ? `${Math.round(a.mem * (0.18 + n * 0.03))} MB of ${a.mem} MB` : '-', disk: run ? `${Math.round(a.disk * 0.4)} MB of ${a.disk} MB` : '-', since: on ? new Date(Date.parse(a.started || a.created) || Date.now()).toLocaleString() : '-' }));
    const act = (lbl, fn, design = '') => `<ui5-button ${design ? `design="${design}"` : ''} data-cb="${cb(fn)}">${lbl}</ui5-button>`;
    const lastUpd = [...a.events].sort((x, y) => String(y.t).localeCompare(String(x.t)))[0]; const used = on ? a.mem * a.n : 0; const spFree = Math.max(0, memLimit(sa, sp) - spaceMemUsed(sp));
    const asI = sa.insts.find(i => i.space === sp.name && i.svc === 'autoscaler' && i.bindings.some(b => b.app === a.name));
    const logSvc = sa.insts.find(i => ['application-logs', 'cloud-logging'].includes(i.svc) && i.bindings.some(b => b.app === a.name));
    const recent = [...a.logs.map(l => ({ t: l.t, k: 'Log', what: `${l.src}: ${l.msg}` })), ...a.events.map(e => ({ t: e.t, k: 'Event', what: `${e.type} by ${e.actor}` }))].sort((x, y) => String(y.t).localeCompare(String(x.t))).slice(0, 8);
    const autoscalerDlg = () => { a.asPolicy = a.asPolicy || { instance_min_count: 1, instance_max_count: 4, scaling_rules: [{ metric_type: 'memoryutil', threshold: 80, operator: '>=', adjustment: '+1' }, { metric_type: 'memoryutil', threshold: 30, operator: '<', adjustment: '-1' }] };
      form({ title: `Application Autoscaler: ${a.name}`, size: '', fields: [{ name: 'min', label: 'Minimum Instances', type: 'number', req: true, value: a.asPolicy.instance_min_count }, { name: 'max', label: 'Maximum Instances', type: 'number', req: true, value: a.asPolicy.instance_max_count }, { name: 'pol', label: 'Scaling Policy (JSON)', type: 'textarea', mono: true, rows: 10, value: JSON.stringify(a.asPolicy, null, 2), hint: 'Dynamic scaling rules on memoryutil, memoryused, cpu, cpuutil, throughput or responsetime. Schedules can be added under "schedules".' }], submit: 'Save Policy',
        onSubmit: v => { let p; try { p = JSON.parse(v.pol); } catch (e) { return 'The policy is not valid JSON: ' + e.message; } p.instance_min_count = +v.min; p.instance_max_count = +v.max; if (p.instance_min_count < 1 || p.instance_max_count < p.instance_min_count) return 'Maximum must be at least the minimum, and the minimum at least 1'; a.asPolicy = p; if (a.n < p.instance_min_count) a.n = p.instance_min_count; if (a.n > p.instance_max_count) a.n = p.instance_max_count; ev(sp, 'audit.app.update', a.name, 'app', a); commit('Scaling policy saved'); } }); };
    const sec = (title, body, acts = '') => `<div class="mk-card cf-sec"><div class="is-sh"><h4>${title}</h4><span class="grow"></span>${acts}</div>${body}</div>`;
    return hd('Overview', on ? act('Stop', () => startStop(sa, sp, a, false)) + act('Restart', () => { a.started = now(); ev(sp, 'audit.app.restart', a.name, 'app', a); boot(a, 'Restarting... Server listening on port 8080').then(() => commit(a.crash ? `${a.name} crashed right after its start. Look at its logs.` : `${a.name} restarted`)); }) : act('Start', () => { a.started = now(); startStop(sa, sp, a, true); }, 'Emphasized'))
      + `<div class="cf-ov">`
      + sec('Application Details', `<div class="mk-kv"><span>Name</span><b>${esc(a.name)}</b><span>Requested State</span><b>${a.state}</b><span>Lifecycle</span><b>buildpack</b><span>Buildpack</span><b class="mono small">${esc(a.buildpack)}</b><span>Stack</span><b class="mono small">cflinuxfs4</b><span>Last Updated</span><b>${fmtDate(lastUpd ? lastUpd.t : a.created || now())}</b><span>SSH</span><b>${a.ssh ? 'Enabled' : 'Disabled'}</b><span>Service Bindings</span><b><a href="${AH(sa, sp, a, 'bindings')}">${bound.length}</a></b></div>`)
      + sec('Memory', `<div class="cf-row"><span>Current application memory usage</span><span>${used} MB</span></div>${bar(used, memLimit(sa, sp))}<div class="cf-row"><span>Available space memory</span><span>${spFree} MB of ${memLimit(sa, sp)} MB</span></div><p class="small muted">Memory per instance: ${a.mem} MB, disk per instance: ${a.disk} MB.</p>`)
      + `</div>`
      + sec('Mapped Routes', `<table class="is-tbl"><tr><th>Route</th><th class="is-act">Actions</th></tr>${rts.map(r => `<tr><td class="mono small"><a href="https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}" target="_blank" rel="noopener">https://${esc(r.host)}.${esc(r.domain)}${esc(r.path)}</a></td><td class="is-act">${ib('decline', 'Unmap Route', () => { mapRoute(sp, r, a.name, false); })}</td></tr>`).join('') || `<tr><td colspan="2" class="is-empty">No routes. The application can't be reached from outside.</td></tr>`}</table>`,
        act('Map Route', () => { const free = sp.routes.filter(r => !r.apps.includes(a.name)); form({ title: 'Map Route', size: 'sm', fields: [{ name: 'r', label: 'Route', type: 'select', req: true, options: [...free.map(r => ({ v: r.id, l: `${r.host}.${r.domain}${r.path}` })), { v: '__new', l: 'New Route…' }] }], submit: 'Map', onSubmit: v => { if (v.r === '__new') { setTimeout(() => routeDlg(sa, sp, a), 50); return; } mapRoute(sp, sp.routes.find(r => r.id === v.r), a.name, true); } }); }))
      + sec('Instances Configuration', asI ? `<p class="small">Bound to Application Autoscaler instance <b>${esc(asI.name)}</b>. Instances: min ${(a.asPolicy || {}).instance_min_count || 1}, max ${(a.asPolicy || {}).instance_max_count || 4}.</p><a id="cfAsDash" data-cb="${cb(autoscalerDlg)}">Open Application Autoscaler Dashboard</a>`
        : `<p class="small">Scale the application automatically by binding it to an Application Autoscaler service instance in this space.</p>`,
        asI ? '' : act('Bind Application Autoscaler', () => { const as = sa.insts.find(i => i.space === sp.name && i.svc === 'autoscaler'); if (!as) { infoDlg('Bind Application Autoscaler', `<p>There is no Application Autoscaler instance in space ${esc(sp.name)}. Create one from the space's Service Marketplace (service Application Autoscaler, plan standard), then bind it here.</p>`, 'sm'); return; } as.bindings.push({ app: a.name, name: `${a.name}-autoscaler`, created: now() }); ev(sp, 'audit.service_binding.create', a.name, 'app', a); commit('Application Autoscaler bound'); }))
      + sec(`App Instances (${a.n})`, `<table class="is-tbl"><tr><th>#</th><th>Status</th><th>CPU Entitlement</th><th>Memory</th><th>Disk</th><th>Running Since</th></tr>${ins.map(x => `<tr><td>${x.n}</td><td><ui5-tag design="${run ? 'Positive' : on ? 'Negative' : 'Neutral'}">${x.st}</ui5-tag></td><td>${x.cpu}</td><td>${x.mem}</td><td>${x.disk}</td><td>${x.since}</td></tr>`).join('')}</table>`,
        `<ui5-button id="cfAddInst" data-cb="${cb(() => { if (on && a.mem > spFree) { infoDlg('Not Enough Memory', `<p>Another instance needs ${a.mem} MB; the quota has ${spFree} MB free.</p>`, 'sm'); return; } a.n++; ev(sp, 'audit.app.update', a.name, 'app', a); commit('Instance added'); })}">Add Instance</ui5-button><ui5-button ${a.n < 2 ? 'disabled' : ''} data-cb="${cb(() => { a.n--; ev(sp, 'audit.app.update', a.name, 'app', a); commit('Instance removed'); })}">Remove Instance</ui5-button>`
        + act('Change Configuration', () => form({ title: 'Change Configuration', size: 'sm', fields: [{ name: 'mem', label: 'Memory per Instance (MB)', type: 'number', req: true, value: a.mem }, { name: 'disk', label: 'Disk per Instance (MB)', type: 'number', req: true, value: a.disk }], submit: 'Save', onSubmit: v => { const nm = +v.mem; if (on && (nm - a.mem) * a.n > spFree) return 'Not enough memory quota for this size'; a.mem = nm; a.disk = +v.disk; ev(sp, 'audit.app.update', a.name, 'app', a); commit('Configuration changed; the application restarts with the new size'); } })))
      + sec('Recent Application Logs and Events', `<table class="is-tbl"><tr><th>Time</th><th>Type</th><th>Details</th></tr>${recent.map(r => `<tr><td>${new Date(r.t).toLocaleString()}</td><td>${r.k}</td><td class="small">${esc(r.what.slice(0, 120))}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No logs or events yet.</td></tr>'}</table>`,
        `<a href="${AH(sa, sp, a, 'logs')}">All Logs</a> <a href="${AH(sa, sp, a, 'events')}">All Events</a>${logSvc ? ` <a data-cb="${cb(() => go(C.saH(sa, 'instances/' + logSvc.id)))}">Open ${logSvc.svc === 'cloud-logging' ? 'SAP Cloud Logging' : 'SAP Application Logging'} Dashboard</a>` : ''}`);
  }

  C.SAP.space = (sa, name, ctx) => {
    if (!sa.cf) return noCf(sa); ensure(sa); const sp = findSpace(sa, name); if (!sp) return `<ui5-message-strip design="Negative" hide-close-button>The space "${esc(name)}" doesn't exist.</ui5-message-strip>`;
    const sub = ctx.parts[4] || 'apps';
    if (sub === 'app') { const a = sp.apps.find(x => x.name === ctx.parts[5]); if (!a) return `<ui5-message-strip design="Negative" hide-close-button>The application doesn't exist.</ui5-message-strip>`; return appPage(sa, sp, a, ctx.parts[6] || 'overview'); }
    if (sub === 'marketplace') { const prev = C.CK.mkEnv; C.CK.mkEnv = 'Cloud Foundry'; const r = C.SAP.marketplace(sa); C.CK.mkEnv = prev; r.html = r.html.replace(/Subaccount: [^<]*- Service Marketplace/, `Space: ${esc(sp.name)} - Service Marketplace`); return r; }
    return ({ apps, instances: spaceInstances, routes, members: spaceMembers, events: spaceEvents }[sub] || apps)(sa, sp);
  };

  /* ---------- Space Quotas ---------- */
  function quotaDlg(sa, q) {
    const oq = orgQuota(sa); const num = (n, l, key, hint) => ({ name: key, label: l, type: 'number', req: true, value: q ? q[key] : { mem: 2048, routes: 3, svcs: 12, perInst: 2048, appInst: 2 }[key], hint, validate: v => String(v).trim() === '' || isNaN(+v) || +v < -1 ? 'Enter a number (-1 for Unlimited)' : '' });
    form({ title: q ? 'Edit Space Quota' : 'Create Space Quota', size: '', fields: [
      { name: 'i', type: 'html', html: () => '<ui5-message-strip design="Information" hide-close-button>You are allowed to add a value above the org quota, but the org quota is the consumable limit you can reach. To assign the "Unlimited" value, use -1.</ui5-message-strip>' },
      { name: 'name', label: 'Name', req: true, value: q ? q.name : '', validate: v => sa.cf.quotas.some(x => x !== q && x.name === v) ? 'A space quota with this name already exists' : '' },
      num(0, 'Space Memory (MB)', 'mem', `Org Quota: ${mb(oq.mem)}`), num(0, 'Routes', 'routes', `Org Quota: ${lim(oq.routes)}`), num(0, 'Service Instances', 'svcs', `Org Quota: ${lim(oq.svcs)}`), num(0, 'Memory per Instance (MB)', 'perInst', `Org Quota: ${mb(oq.perInst)}`), num(0, 'App Instances', 'appInst', `Org Quota: ${lim(oq.appInst)}`),
      { name: 'paid', label: 'Allow Paid Services', type: 'switch', value: q ? q.paid : false }], submit: q ? 'Save' : 'Create',
    onSubmit: v => { const d = { name: v.name, mem: +v.mem, routes: +v.routes, svcs: +v.svcs, perInst: +v.perInst, appInst: +v.appInst, paid: !!v.paid }; if (q) { sa.cf.spaces.forEach(s => { if (s.quota === q.name) s.quota = d.name; }); Object.assign(q, d); commit('Space quota saved'); } else { sa.cf.quotas.push(d); commit('Space quota created'); } } });
  }
  C.SAP.spacequotas = (sa, x, ctx) => {
    if (!sa.cf) return noCf(sa); ensure(sa); const t = ctx.q.tab === 'assign' ? 'assign' : 'quotas'; const q = UQ.qq.toLowerCase();
    const tabsH = tabs([{ id: 'quotas', label: 'Space Quotas' }, { id: 'assign', label: 'Quota Assignments' }], t, k => `${C.saH(sa, 'spacequotas')}?tab=${k}`);
    const searchH = `<ui5-input placeholder="Search" value="${esc(UQ.qq)}" show-clear-icon data-chg="${cb(el => { UQ.qq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>`;
    let body;
    if (t === 'quotas') { const list = sa.cf.quotas.filter(x => !q || x.name.toLowerCase().includes(q));
      body = `<div class="cf-th"><h3>Space Quotas (${list.length})</h3><span class="grow"></span>${searchH}</div><div class="cf-cards">${list.map(x => { const n = sa.cf.spaces.filter(s => s.quota === x.name).length; return `<div class="cf-card" data-quota="${esc(x.name)}"><div class="cf-ch"><div><b class="cf-name">${esc(x.name)}</b><div class="small">Assigned to ${n} space${n === 1 ? '' : 's'}</div></div><span class="grow"></span>${ib('edit', 'Edit', () => quotaDlg(sa, x))}${ib('delete', 'Delete', () => n ? infoDlg('Delete Space Quota', `<p>The space quota "${esc(x.name)}" is assigned to ${n} space${n === 1 ? '' : 's'}. Assign another quota to ${n === 1 ? 'it' : 'them'} on the Quota Assignments tab first.</p>`, 'sm') : confirmDlg('Delete Space Quota', `Delete the space quota "${esc(x.name)}"?`, () => { sa.cf.quotas = sa.cf.quotas.filter(z => z !== x); commit('Space quota deleted'); }, 'Delete', true))}</div>
        <div class="cf-qgrid"><span>Space Memory:</span><span>Paid Services:</span><b>${x.mem < 0 ? 'Unlimited' : x.mem + 'MB'}</b><b>${x.paid ? 'Allowed' : 'Not Allowed'}</b><span>Routes:</span><span>App Instances:</span><b>${lim(x.routes)}</b><b>${lim(x.appInst)}</b><span>Service Instances:</span><span>Memory per Instance:</span><b>${lim(x.svcs)}</b><b>${x.perInst < 0 ? 'Unlimited' : x.perInst + 'MB'}</b></div></div>`; }).join('') || `<div class="mk-empty">${illus('NoData', 'No space quotas', "Without a space quota, a space can use the whole org quota. Choose 'Create Space Quota' to limit a space.")}</div>`}</div>`; }
    else { const list = sa.cf.spaces.filter(s => !q || s.name.toLowerCase().includes(q));
      body = `<div class="mk-card"><div class="cf-th" style="margin:0 0 .5rem"><h3>Quota Assignments (${list.length})</h3><span class="grow"></span>${searchH}</div><table class="is-tbl"><tr><th>Space</th><th>Space Quota</th><th class="is-act">Actions</th></tr>${list.map(s => `<tr data-space="${esc(s.name)}"><td>${esc(s.name)}</td><td>${esc(s.quota || 'Org Quota')}</td><td class="is-act">${ib('edit', 'Edit', () => form({ title: `Assign Quota: ${s.name}`, size: 'sm', fields: [{ name: 'q', label: 'Quota', type: 'select', placeholder: false, value: s.quota || '', options: [{ v: '', l: 'Org Quota' }, ...sa.cf.quotas.map(z => ({ v: z.name, l: z.name }))], hint: 'Org Quota: the space uses the consumption limits of the org.' }], submit: 'Save', onSubmit: v => { s.quota = v.q || null; ev(s, 'audit.space.update', s.name, 'space'); commit('Quota assigned'); } }))}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No spaces.</td></tr>'}</table></div>`; }
    return head(`Subaccount: ${esc(sa.name)} - Space Quotas`, `<ui5-button design="Emphasized" id="cfCreateQuota" data-cb="${cb(() => quotaDlg(sa))}">Create Space Quota</ui5-button>`, `Org: ${esc(sa.cf.org)}`) + tabsH + body;
  };

  /* ---------- Org Members ---------- */
  C.SAP.orgmembers = sa => {
    if (!sa.cf) return noCf(sa); ensure(sa); const q = UQ.mq.toLowerCase(); const list = sa.cf.members.filter(m => !q || m.email.toLowerCase().includes(q));
    return head(`Subaccount: ${esc(sa.name)} - Org Members`, `<ui5-button design="Emphasized" id="cfAddOrgMembers" data-cb="${cb(() => addMembersDlg(sa, 'Add Org Members', ORG_ROLES, sa.cf.members, () => {}))}">Add Members</ui5-button>`, `Org: ${esc(sa.cf.org)}`)
      + learn('Org roles: <b>Org Manager</b> administers the org (spaces, members, quotas), <b>Org Billing Manager</b> sees billing and usage, <b>Org Auditor</b> has read-only access. Every member is also an Org User. To let members work with applications, also add them to a space.', 'docs')
      + `<div class="mk-card"><div class="cf-msh"><b>Members (${list.length})</b><span class="grow"></span><ui5-input placeholder="Search" value="${esc(UQ.mq)}" show-clear-icon data-chg="${cb(el => { UQ.mq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      ${membersTable(list, ORG_ROLES, m => editRolesDlg(m, ORG_ROLES), m => confirmDlg('Delete Org Member', `Remove ${esc(m.email)} from the org? This also removes the user from all spaces of the org.`, () => { sa.cf.members = sa.cf.members.filter(x => x !== m); sa.cf.spaces.forEach(s => { s.members = s.members.filter(x => x.email !== m.email); }); commit('Member removed from the org and its spaces'); }, 'Delete', true))}</div>`;
  };
  C.cfEnsure = ensure; C.cfEv = ev; C.cfDomain = domain;
  // the variables that Cloud Foundry sets for an app: VCAP_SERVICES lists the bindings of today, a running app has the ones of its last start
  // The credentials of a binding are made once and work like the ones of a service key
  const credOf = (sa, i, b, a) => {
    if (!b.cred) { const run = window.BAS && ((BAS.store().cfApps[a.id] || {}).vcap || {})[i.svc]; const old = i.svc !== 'hana' && (run || []).find(x => x.name === i.name); b.cred = old ? old.credentials : C.keyJson(i.svc, sa, i); }
    return b.cred;
  };
  C.cfVcap = (sa, sp, a) => {
    const TAGS = { xsuaa: ['xsuaa'], hana: ['hana', 'database', 'relational'], destination: ['destination', 'conn', 'connsvc'], aicore: ['aicore'] }; const services = {};
    sa.insts.forEach(i => (i.bindings || []).filter(b => b.app === a.name).forEach(b => { b.id = b.id || guid(); (services[i.svc] = services[i.svc] || []).push({ label: i.svc, provider: null, plan: i.plan, name: i.name, tags: [...new Set((TAGS[i.svc] || []).concat(i.tags || []))], instance_guid: i.id, instance_name: i.name, binding_guid: b.id, binding_name: null, credentials: credOf(sa, i, b, a), syslog_drain_url: null, volume_mounts: [] }); }));
    const uris = (sp.routes || []).filter(r => r.apps.includes(a.name)).map(r => `${r.host}.${r.domain}${r.path || ''}`); const version = a.ver || a.id;
    return { services, application: { application_id: a.id, application_name: a.name, application_uris: uris, application_version: version, cf_api: sa.cf.api, limits: { disk: a.disk || 1024, fds: 16384, mem: a.mem }, name: a.name, organization_id: sa.cf.orgId, organization_name: sa.cf.org, space_id: sp.id, space_name: sp.name, uris, users: null, version } };
  };
  // the route with this address, in any org: { sa, sp, r } or undefined
  C.cfRouteAt = (host, dom, path) => { for (const sa of S.subaccounts) for (const sp of (sa.cf || {}).spaces || []) { const r = (sp.routes || []).find(x => x.host === host && x.domain === dom && (x.path || '') === (path || '')); if (r) return { sa, sp, r }; } };
  // what a space may use: memory in MB (its quota, else the org's), the limit for one instance, instances of an app and routes; -1 = no limit
  C.cfLimits = (sa, sp) => { const q = quotaOf(sa, sp), o = orgQuota(sa); return { by: q ? `space quota ${q.name}` : 'org', mem: memLimit(sa, sp), perInst: q && q.perInst >= 0 ? q.perInst : o.perInst, appInst: q ? q.appInst : o.appInst, routes: q && q.routes >= 0 ? Math.min(q.routes, o.routes) : o.routes }; };
})();
