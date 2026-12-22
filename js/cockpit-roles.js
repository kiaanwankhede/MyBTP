/* BTP Cockpit: subaccount Security > Roles.
   From SAP Help (Building Roles and Role Collections for Applications, Roles and Role Collections, Create Roles for
   Applications Using Existing Role Templates, Delete Roles, Attributes, Specify Attributes in a (New) Role, Add Roles to
   Role Collections on the Application Level) and a real screenshot of Subaccount: trial - Roles (MyNotes
   sap-btp/images/sa-security-roles.png): table Application Name, Application Description, Role Template, Role Name
   (link), Role Description, Add Role (Create Role, only for role templates with attributes), Actions (Add to role
   collection, Delete; greyed out for default roles), Search. Create Role wizard: name and description, attributes
   (Static / Identity Provider / Unrestricted), role collections, review. Role detail column (guessed layout). */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.roUI = C.roUI || { q: '', full: false };
  const H = (sa, p = '') => C.saH(sa, 'roles' + (p ? '/' + p : ''));
  const key = r => encodeURIComponent(r.app + '|' + r.name);
  const ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const T = (name, desc, scopes, attrs) => ({ name, desc, scopes: scopes || [], attrs: attrs || [] });

  /* Applications with their role templates (xs-security.json). Role names of default roles stay as in PLATFORM_ROLES,
     because role collections refer to roles by name. Scope names are guessed. */
  const PLATFORM_APPS = [
    { name: 'applicationdevelopment', id: 'applicationdevelopment!b1', desc: '', tmpls: [
      T('RegistryAdmin', 'Enables administrator to administer projects.', ['registry.admin']), T('RegistryDelegate', 'Enables delegate to collaborate on projects.', ['registry.delegate']),
      T('RegistryDeveloper', 'Enables developer to work on projects.', ['registry.developer']), T('RegistryEndUser', 'Enables end user to access end-user functionality.', ['registry.enduser']),
      T('RegistryExpert', 'Enables end users to access advanced end-user functionality.', ['registry.expert'])] },
    { name: 'auditlog-management', id: 'auditlog-management!b1', desc: '', tmpls: [T('Auditlog_Auditor', 'Read access to audit logs', ['auditlog.read'])], role: { Auditlog_Auditor: 'Auditlog_Auditor' } },
    { name: 'cdr-services', id: 'cdr-services!b1', desc: '', tmpls: [T('Central_Disaster_Recovery_Administrator', 'Central Disaster Recovery Administrator', ['cdr.admin'])], role: { Central_Disaster_Recovery_Administrator: 'Central Disaster Recovery Administrator' } },
    { name: 'cis-local', id: 'cis-local!b2', desc: 'Management of your environments and subscriptions to multitenant applications.', tmpls: [
      T('Application_Subscriptions_Viewer', "Read-only access to an application's subscriptions.", ['subscription.read']),
      T('Subaccount_Admin', 'Role for subaccount members with read-write authorizations for core commercialization operations, such as viewing subaccount entitlements, and creating and deleting environment instances.', ['subaccount.read', 'subaccount.update', 'environment-instance.create', 'environment-instance.delete', 'job.read']),
      T('Subaccount_Viewer', 'Role for subaccount members with read-only authorizations for core commercialization operations, such as viewing subaccount entitlements, details of environment instances, and job results.', ['subaccount.read', 'job.read'])],
      role: { Application_Subscriptions_Viewer: 'Application Subscriptions Viewer', Subaccount_Admin: 'Subaccount Admin', Subaccount_Viewer: 'Subaccount Viewer' } },
    { name: 'connectivity', id: 'connectivity!b17', desc: '', tmpls: [T('Cloud_Connector_Administrator', 'Operate the data transmission tunnels used by the Cloud Connector.', ['readSCCTunnels', 'manageSCCTunnels', 'configureSCCSubaccount']), T('Cloud_Connector_Auditor', 'Read-only access to the Cloud Connectors connected to the subaccount.', ['readSCCTunnels'])],
      role: { Cloud_Connector_Administrator: 'Cloud Connector Administrator', Cloud_Connector_Auditor: 'Cloud Connector Auditor' } },
    { name: 'destination-xsappname', id: 'destination-xsappname!b62', desc: '', tmpls: [T('Destination_Administrator', 'Manage destinations, destination certificates and destination trust.', ['readDestinations', 'manageDestinations', 'readCertificates', 'manageCertificates']), T('Destination_Viewer', 'Read destinations and destination certificates (without secrets).', ['readDestinations', 'readCertificates'])],
      role: { Destination_Administrator: 'Destination Administrator', Destination_Viewer: 'Destination Viewer' } },
    { name: 'service-manager', id: 'service-manager!b1', desc: '', tmpls: [T('Subaccount_Service_Administrator', 'Manage service instances, bindings and platforms in the subaccount.', ['service-broker.read', 'service-instance.create', 'service-instance.delete', 'service-binding.create'])], role: { Subaccount_Service_Administrator: 'Subaccount Service Administrator' } },
    { name: 'xsuaa', id: 'xsuaa!t1', desc: '', tmpls: [T('xsuaa_admin', 'Manage users, role collections and trust configurations of the subaccount.', ['xs_authorization.read', 'xs_authorization.write', 'xs_user.read', 'xs_user.write', 'xs_idp.read', 'xs_idp.write']), T('xsuaa_auditor', 'Read users, role collections and trust configurations of the subaccount.', ['xs_authorization.read', 'xs_user.read', 'xs_idp.read'])],
      role: { xsuaa_admin: 'User and Role Administrator', xsuaa_auditor: 'User and Role Auditor' } }];
  /* The leave request app (deployed in the LeaveApp subaccounts) defines role templates with attributes. */
  const LEAVE_APP = { name: 'leave-request', id: 'leave-request!t4711', desc: 'Leave request app (xs-security.json of the MTA)', tmpls: [
    T('Employee', 'Create and view own leave requests', ['$XSAPPNAME.Create', '$XSAPPNAME.Display']),
    T('Manager', 'Approve leave requests of the team, restricted by cost center and country', ['$XSAPPNAME.Display', '$XSAPPNAME.Approve'], [{ name: 'CostCenter', type: 'string' }, { name: 'Country', type: 'string' }]),
    T('HRAdmin', 'Administer leave types and balances', ['$XSAPPNAME.Display', '$XSAPPNAME.Admin'])] };

  function apps(sa) {
    const list = PLATFORM_APPS.map(a => ({ ...a }));
    if (/^sa-leave/.test(sa.id)) list.push(LEAVE_APP);
    sa.subs.filter(s => s.status === 'Subscribed').forEach(s => { const sv = svc(s.svc); if ((sv.roleCollections || []).length) list.push({ name: s.svc, id: `${s.svc}!t${(s.svc.length * 37) % 900 + 100}`, desc: sv.name, sub: true, tmpls: sv.roleCollections.map(r => T(r.name.replace(/_RC$/, ''), r.desc, [`$XSAPPNAME.${r.name.replace(/_RC$/, '')}`])) }); });
    sa.insts.forEach(i => { if (i.svc === 'xsuaa') list.push(XSUAA.templates(i) ? { name: XSUAA.descOf(i).xsappname, id: XSUAA.appId(i), desc: `Service instance ${i.name} (plan ${i.plan || 'application'})`, tmpls: XSUAA.templates(i) } : { name: i.name, id: XSUAA.appId(i), desc: `Service instance ${i.name} (plan ${i.plan || 'application'})`, tmpls: [T('Viewer', `Role template of your app ${i.name}`, ['$XSAPPNAME.Display'])], role: { Viewer: `${i.name}_Viewer` } }); });
    return list.sort((x, y) => x.name.localeCompare(y.name));
  }
  function custom(sa) {
    if (sa.customRoles === undefined) sa.customRoles = sa.id === 'sa-leave-dev' ? [{ name: 'Manager_DE_1000', desc: 'Managers of cost center 1000 in Germany', app: LEAVE_APP.id, tmpl: 'Manager', attrs: { CostCenter: { src: 'Static', vals: ['1000'] }, Country: { src: 'Static', vals: ['DE'] } }, created: Date.now() - 6 * 864e5 }] : [];
    return sa.customRoles;
  }
  /* All roles of the subaccount: default roles for templates without attributes, plus roles created by administrators. */
  function roles(sa) {
    const out = [];
    apps(sa).forEach(a => a.tmpls.forEach(t => {
      if (!t.attrs.length) out.push({ name: (a.role && a.role[t.name]) || t.name, desc: t.desc, app: a.id, appName: a.name, appDesc: a.desc, tmpl: t.name, t, builtIn: true, attrs: {} });
      custom(sa).filter(r => r.app === a.id && r.tmpl === t.name).forEach(r => out.push({ ...r, appName: a.name, appDesc: a.desc, t, builtIn: false, ref: r }));
    }));
    return out;
  }
  C.saRoleList = roles;
  const rcsWith = (sa, r) => sa.rcs.filter(rc => rc.roles.includes(r.name));

  /* ---------- actions ---------- */
  function addToRc(sa, r) {
    const avail = sa.rcs.filter(rc => !rc.roles.includes(r.name));
    if (!avail.length) return infoDlg('Add Role to Role Collections', '<p>The role is already part of all role collections of this subaccount.</p>', 'sm');
    form({ title: `Add Role "${r.name}" to Role Collections`, size: 'wide', fields: [{ name: 'rcs', label: 'Role Collections', type: 'checks', options: avail.map(rc => ({ v: rc.name, l: rc.name, d: rc.desc || '' })) }], submit: 'Add',
      onSubmit: v => { if (!v.rcs.length) return 'Select at least one role collection'; v.rcs.forEach(n => sa.rcs.find(rc => rc.name === n).roles.push(r.name)); commit(`Role added to ${v.rcs.length} role collection${v.rcs.length > 1 ? 's' : ''}`); } });
  }
  function delRole(sa, r) {
    confirmDlg('Delete Role', `Delete the role <b>${esc(r.name)}</b>?${rcsWith(sa, r).length ? ` It is also removed from ${rcsWith(sa, r).length} role collection(s): ${rcsWith(sa, r).map(rc => esc(rc.name)).join(', ')}.` : ''}`, () => {
      sa.customRoles = custom(sa).filter(x => x !== r.ref); sa.rcs.forEach(rc => { rc.roles = rc.roles.filter(n => n !== r.name); });
      if (location.hash.includes('/roles/')) go(H(sa)); commit('Role deleted');
    }, 'Delete', true);
  }
  const attrFields = (t, cur = {}) => t.attrs.flatMap(a => [
    { name: `src_${a.name}`, label: `${a.name}: Source`, type: 'select', placeholder: false, options: ['Static', 'Identity Provider', 'Unrestricted'], value: (cur[a.name] || {}).src || 'Static' },
    { name: `val_${a.name}`, label: `${a.name}: Value(s)`, value: ((cur[a.name] || {}).vals || []).join(', '), validate: (x, v) => v[`src_${a.name}`] !== 'Unrestricted' && !String(x || '').trim() ? `Enter a value for ${a.name} or choose Unrestricted` : '', hint: 'Static: one or more values, separated by commas (for example 1000, 2000). Identity Provider: the attribute name as your identity provider sends it (for example cost_center). Unrestricted: leave empty.' }]);
  const readAttrs = (t, v) => { const o = {}; t.attrs.forEach(a => { const src = v[`src_${a.name}`]; o[a.name] = { src, vals: src === 'Unrestricted' ? [] : String(v[`val_${a.name}`] || '').split(',').map(s => s.trim()).filter(Boolean) }; }); return o; };
  const attrErr = (t, v) => { for (const a of t.attrs) { const x = readAttrs(t, v)[a.name]; if (x.src !== 'Unrestricted' && !x.vals.length) return `Enter a value for ${a.name} or choose Unrestricted`; } return ''; };
  function createRole(sa, app, t) {
    const names = new Set(roles(sa).map(r => r.name));
    form({ title: 'Create Role', size: 'wide', steps: [
      { title: 'Configure Role Name', fields: [{ name: 'tmpl', label: 'Role Template', type: 'readonly', value: `${t.name} (${app.name})` }, { name: 'name', label: 'Role Name', req: true, validate: x => names.has(x) ? 'A role with this name already exists in the subaccount' : !/^[\w .-]+$/.test(x) ? 'Use letters, digits, spaces, dots, hyphens and underscores' : '' }, { name: 'desc', label: 'Description' }] },
      { title: 'Configure Attributes', fields: attrFields(t) },
      { title: 'Select Role Collections', fields: [{ name: 'rcs', label: 'Role Collections', type: 'checks', options: sa.rcs.map(rc => ({ v: rc.name, l: rc.name, d: rc.desc || '' })) }] },
      { title: 'Review', review: true }], submit: 'Finish',
      onSubmit: v => {
        const e = attrErr(t, v); if (e) return e;
        custom(sa).push({ name: v.name, desc: v.desc, app: app.id, tmpl: t.name, attrs: readAttrs(t, v), created: Date.now() });
        (v.rcs || []).forEach(n => sa.rcs.find(rc => rc.name === n).roles.push(v.name));
        commit(`Role ${v.name} created`);
      } });
  }
  function editAttrs(sa, r) {
    form({ title: `Edit Attributes: ${r.name}`, size: 'wide', fields: [{ name: 'desc', label: 'Description', value: r.desc || '' }, ...attrFields(r.t, r.attrs)], submit: 'Save',
      onSubmit: v => { const e = attrErr(r.t, v); if (e) return e; r.ref.desc = v.desc; r.ref.attrs = readAttrs(r.t, v); commit('Role saved'); } });
  }

  /* ---------- page ---------- */
  function listCol(sa, list, sel) {
    const q = U.q.toLowerCase();
    const rows = list.filter(r => !q || [r.appName, r.appDesc, r.tmpl, r.name, r.desc].join(' ').toLowerCase().includes(q));
    const all = apps(sa);
    // templates with attributes have a Create Role button in the Add Role column, even before a role exists
    const lines = [];
    all.forEach(a => a.tmpls.forEach(t => {
      const rs = rows.filter(r => r.app === a.id && r.tmpl === t.name);
      if (t.attrs.length && (!q || [a.name, t.name, t.desc].join(' ').toLowerCase().includes(q) || rs.length)) { if (!rs.length) lines.push({ a, t, r: null }); rs.forEach((r, i) => lines.push({ a, t, r, first: i === 0 })); }
      else rs.forEach(r => lines.push({ a, t, r, first: true }));
    }));
    let prev = null;
    const body = lines.map(l => {
      const newApp = l.a !== prev; prev = l.a;
      const r = l.r;
      const addBtn = l.t.attrs.length && (l.first || !r) ? `<ui5-button design="Transparent" class="ro-create" data-cb="${cb(() => createRole(sa, l.a, l.t))}">Create Role</ui5-button>` : '';
      const acts = r ? `${ib('add', 'Add to role collection', () => addToRc(sa, r), 'class="ro-add"')}${ib('delete', r.builtIn ? 'Default roles cannot be deleted' : 'Delete', () => delRole(sa, r), `class="ro-del" ${r.builtIn ? 'disabled' : ''}`)}` : '';
      return `<tr class="${newApp ? 'ro-app' : ''} ${r && sel === r ? 'on' : ''}"><td>${newApp ? esc(l.a.name) : ''}</td>${sel ? '' : `<td class="small">${newApp ? esc(l.a.desc) : ''}</td>`}<td>${esc(l.t.name)}</td><td>${r ? `<a class="ro-link" href="${H(sa, key(r))}">${esc(r.name)}</a>` : '<span class="muted small">No roles yet</span>'}</td>${sel ? '' : `<td class="small">${r ? esc(r.desc || '') : esc(l.t.desc)}</td><td>${addBtn}</td><td class="ro-acts">${acts}</td>`}</tr>`;
    }).join('');
    return `<div class="mk-card ro-card"><div class="is-sh"><span class="grow"></span><ui5-input id="roSearch" placeholder="Search" value="${esc(U.q)}" show-clear-icon data-chg="${cb(el => { U.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      <table class="is-tbl ro-tbl"><tr><th>Application Name</th>${sel ? '' : '<th>Application Description</th>'}<th>Role Template</th><th>Role Name</th>${sel ? '' : '<th>Role Description</th><th>Add Role</th><th>Actions</th>'}</tr>${body || `<tr><td colspan="7" class="cc-none">No roles match "${esc(U.q)}".</td></tr>`}</table></div>`;
  }
  function detailCol(sa, r) {
    const kv = (l, v) => `<div class="ds-kv"><span>${l}:</span><div>${v}</div></div>`;
    const rcs = rcsWith(sa, r);
    const attrs = r.t.attrs.length ? `<table class="is-tbl"><tr><th>Attribute Name</th><th>Source</th><th>Value</th></tr>${r.t.attrs.map(a => { const x = r.attrs[a.name] || { src: 'Unrestricted', vals: [] }; return `<tr><td>${esc(a.name)}</td><td>${esc(x.src)}</td><td>${x.vals.length ? x.vals.map(v => `<ui5-tag hide-state-icon design="Set2" color-scheme="6">${esc(v)}</ui5-tag>`).join(' ') : '<span class="muted">-</span>'}</td></tr>`; }).join('')}</table>` : '<p class="small muted">The role template has no attributes. The role grants its scopes for all data.</p>';
    const acts = `${r.builtIn ? '' : `<ui5-button design="Emphasized" id="roEdit" data-cb="${cb(() => editAttrs(sa, r))}">Edit</ui5-button>`}<ui5-button id="roAddRc" data-cb="${cb(() => addToRc(sa, r))}">Add to Role Collection</ui5-button><ui5-button id="roDelete" ${r.builtIn ? 'disabled tooltip="Default roles cannot be deleted"' : ''} data-cb="${cb(() => delRole(sa, r))}">Delete</ui5-button>
`;
    const tools = `${ib(U.full ? 'exit-full-screen' : 'full-screen', U.full ? 'Exit Full Screen' : 'Enter Full Screen', () => { U.full = !U.full; render(); })}${ib('decline', 'Close', () => { U.full = false; go(H(sa)); })}`;
    return `<div class="mk-mh ds-mh ro-mh"><div class="ds-mhrow"><h2>Role: ${esc(r.name)}</h2><span class="grow"></span>${tools}</div><div class="ro-tb">${acts}</div></div><div class="mk-mb ro-det">
      <div class="ds-card"><h4>Overview</h4><div class="ds-cols" style="margin-top:.75rem"><div>${kv('Role Name', esc(r.name))}${kv('Description', esc(r.desc || '') || '<i class="muted">(empty)</i>')}${kv('Type', r.builtIn ? 'Default Instance (created automatically from the role template)' : `Created by an administrator${r.created ? ` on ${fmtDate(r.created)}` : ''}`)}</div><div>${kv('Role Template', esc(r.tmpl))}${kv('Role Template Description', esc(r.t.desc))}${kv('Application Identifier', `<span class="mono">${esc(r.app)}</span>`)}</div></div></div>
      <div class="ds-card"><h4>Attributes (${r.t.attrs.length})</h4>${attrs}</div>
      <div class="ds-card"><h4>Scopes (${r.t.scopes.length})</h4><table class="is-tbl"><tr><th>Scope Name</th><th>Application Identifier</th></tr>${r.t.scopes.map(s => `<tr><td class="mono small">${esc(s.replace('$XSAPPNAME', r.app))}</td><td class="mono small">${esc(r.app)}</td></tr>`).join('')}</table></div>
      <div class="ds-card"><h4>Role Collections (${rcs.length})</h4>${rcs.length ? `<table class="is-tbl"><tr><th>Name</th><th>Description</th></tr>${rcs.map(rc => `<tr><td><a href="${C.saH(sa, 'rc/' + encodeURIComponent(rc.name))}">${esc(rc.name)}</a></td><td class="small">${esc(rc.desc || '')}</td></tr>`).join('')}</table>` : '<p class="small muted">The role is not part of any role collection yet. Users get it only through a role collection.</p>'}</div></div>`;
  }

  C.SAP.roles = (sa, extra) => {
    const list = roles(sa);
    const sel = extra ? list.find(r => key(r) === encodeURIComponent(decodeURIComponent(extra))) : null;
    const top = head(`Subaccount: ${esc(sa.name)} - Roles`) + learn('A <b>role</b> is an instance of a <b>role template</b> from an application\'s security descriptor (xs-security.json) and bundles its <b>scopes</b>. Templates without attributes get a <b>default role</b> automatically. For templates with <b>attributes</b> (for example cost center or country) you create roles yourself with <b>Create Role</b>. Users get roles only through <b>role collections</b>.', 'docs');
    if (extra && !sel) return top + `<ui5-message-strip design="Negative" hide-close-button>This role no longer exists.</ui5-message-strip>`;
    if (!sel) return top + listCol(sa, list, null);
    const html = `<div class="mk-fcl is-fcl ds-fcl ${U.full ? 'full' : ''}">${U.full ? '' : `<div class="is-begin ro-begin">${top}${listCol(sa, list, sel)}</div>`}<div class="mk-mid">${detailCol(sa, sel)}</div></div>`;
    return { cls: 'mk-pg mk-fclpg', full: true, html };
  };
})();
