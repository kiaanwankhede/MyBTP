/* BTP Cockpit Security pages shared by the global account, directories and subaccounts: Users, Role Collections
   (with role collection details in edit mode), and the global account Trust Configuration for platform users.
   From SAP Help: Add Members to Your Global Account / Subaccount, Working with Role Collections, Role Collections and
   Roles in Global Accounts, Directories, and Subaccounts, Establish Trust and Federation of Custom Identity Providers
   for Platform Users. */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const UI = { sel: {}, q: '', rq: '', rcq: '', edit: null };
  const mailOk = m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m || '');
  const iconBtn = (icon, tip, fn) => `<ui5-button icon="${icon}" design="Transparent" tooltip="${esc(tip)}" data-cb="${cb(fn)}"></ui5-button>`;

  /* ---------- what each level offers ---------- */
  const GA_ROLES = [
    { name: 'Global Account Admin', app: 'cis-central!b14', tmpl: 'Global_Account_Admin', desc: 'Manage the global account, directories, subaccounts and entitlements' },
    { name: 'Global Account Viewer', app: 'cis-central!b14', tmpl: 'Global_Account_Viewer', desc: 'Read the global account' },
    { name: 'System Landscape Administrator', app: 'cmp!b17875', tmpl: 'GlobalAccount_System_Landscape_Administrator', desc: 'Manage systems, formations and consent requests' },
    { name: 'System Landscape Viewer', app: 'cmp!b17875', tmpl: 'GlobalAccount_System_Landscape_Viewer', desc: 'Read systems and formations' },
    { name: 'User and Role Administrator', app: 'xsuaa!t1', tmpl: 'xsuaa_admin', desc: 'Manage platform users and role collections' },
    { name: 'User and Role Auditor', app: 'xsuaa!t1', tmpl: 'xsuaa_auditor', desc: 'Read platform users and role collections' },
    { name: 'Auditlog_Auditor', app: 'auditlog-management!b1', tmpl: 'Auditlog_Auditor', desc: 'Read the global account audit log' },
    { name: 'Usage Data Viewer', app: 'uas!b10418', tmpl: 'UAS_Viewer', desc: 'Read usage data' },
    { name: 'Cost Viewer', app: 'uas!b10418', tmpl: 'UAS_Cost_Viewer', desc: 'Read costs and budgets' }];
  const DIR_RCS = [
    { name: 'Directory Administrator', desc: 'Manage the directory, its subaccounts and their entitlements', builtIn: true, roles: ['Directory Admin', 'User and Role Administrator'] },
    { name: 'Directory Viewer', desc: 'Read the directory', builtIn: true, roles: ['Directory Viewer', 'User and Role Auditor'] },
    { name: 'Directory Usage Reporting Viewer', desc: 'Read usage and costs of the directory', builtIn: true, roles: ['Directory Usage Reporting Viewer'] }];
  const DIR_ROLES = [{ name: 'Directory Admin', app: 'cis-central!b14', tmpl: 'Directory_Admin', desc: 'Manage the directory' }, { name: 'Directory Viewer', app: 'cis-central!b14', tmpl: 'Directory_Viewer', desc: 'Read the directory' },
    { name: 'Directory Usage Reporting Viewer', app: 'uas!b10418', tmpl: 'Directory_Usage_Reporting_Viewer', desc: 'Read usage' }, GA_ROLES[4], GA_ROLES[5]];
  const rcsOf = (owner, lvl) => { if (lvl === 'dir') { if (!owner.rcs) owner.rcs = DIR_RCS.map(r => ({ ...r, roles: r.roles.slice() })); } return owner.rcs; };
  function rolesOf(owner, lvl) {
    if (lvl === 'ga') return GA_ROLES;
    if (lvl === 'dir') return DIR_ROLES;
    if (C.saRoleList) return C.saRoleList(owner);
    const app = [];
    owner.subs.filter(s => s.status === 'Subscribed').forEach(s => (svc(s.svc).roleCollections || []).forEach(r => app.push({ name: r.name.replace(/_RC$/, ''), app: `${s.svc}!t${(s.svc.length * 37) % 900 + 100}`, tmpl: r.name.replace(/_RC$/, ''), desc: r.desc })));
    owner.insts.forEach(i => { if (i.svc === 'xsuaa') app.push({ name: `${i.name}_Viewer`, app: `${i.name}!t${(i.name.length * 31) % 900 + 100}`, tmpl: 'Viewer', desc: `Role template of your app ${i.name}` }); });
    return PLATFORM_ROLES.concat(app);
  }
  const idpsOf = (owner, lvl) => lvl === 'dir' ? S.ga.trust.filter(t => t.status === 'Active') : (owner.trust || []).filter(t => t.status === 'Active');
  const where = (lvl, owner) => lvl === 'ga' ? { k: 'Global Account', n: S.ga.name, rc: n => `${base}/ga/rc/${encodeURIComponent(n)}`, rcs: `${base}/ga/rcs`, users: `${base}/ga/users` }
    : lvl === 'dir' ? { k: 'Directory', n: owner.name, rc: n => `${base}/dir/${owner.id}/rc/${encodeURIComponent(n)}`, rcs: `${base}/dir/${owner.id}/rcs`, users: `${base}/dir/${owner.id}/users` }
      : { k: 'Subaccount', n: owner.name, rc: n => C.saH(owner, 'rc/' + encodeURIComponent(n)), rcs: C.saH(owner, 'rcs'), users: C.saH(owner, 'users') };

  /* ======================= USERS ======================= */
  function usersPage(owner, lvl) {
    const W = where(lvl, owner); const key = lvl + (owner.id || 'ga');
    const q = UI.q.toLowerCase();
    const list = owner.users.filter(u => !q || (u.email + ' ' + u.idp + ' ' + u.rcs.join(' ')).toLowerCase().includes(q));
    const sel = owner.users.find(u => UI.sel[key] === u.email + '|' + u.origin) || owner.users.find(u => u.email === UI.sel[key]); // one person can be a user of several identity providers
    const listHtml = table([{ h: 'User Name', f: u => `<b>${esc(u.email)}</b>${u.email === S.me.email ? ' <ui5-tag design="Information" hide-state-icon>You</ui5-tag>' : ''}` }, { h: 'E-Mail', f: u => esc(u.mail || u.email) }, { h: 'Identity Provider', f: u => esc(u.idp) }, ...(sel ? [] : [{ h: 'Role Collections', f: u => u.rcs.length }])],
      list, { onRow: u => { UI.sel[key] = u.email + '|' + u.origin; render(); }, sel: u => u === sel, empty: 'No users match your search.' });
    const detail = sel ? userDetail(owner, lvl, sel, key) : '';
    const intro = lvl === 'ga' ? 'Global account <b>members</b> are platform users who can work in the cockpit. They come from an identity provider (the default SAP ID service, or your own SAP Cloud Identity Services tenant configured under Trust Configuration). You add them here and give them <b>role collections</b> such as Global Account Administrator.'
      : lvl === 'dir' ? 'Only directories that <b>manage users</b> have their own users. Directory administrators can manage the directory and its subaccounts.'
        : 'Users are not created here; they come from an <b>identity provider</b>. Here you register the user for this subaccount and give them <b>role collections</b>, which carry the actual permissions. Changes apply at the user\'s next logon.';
    return head(`${W.k}: ${esc(W.n)} - Users`, btn('Create', () => createUser(owner, lvl, key), 'primary') + btn('Export', () => exportUsers(owner, W), '', 'icon="excel-attachment"')) + learn(intro, 'docs') +
      `<div class="toolbar">${searchBox(UI.q, v => { UI.q = v; render(); }, 'Search by user name, identity provider or role collection')}<span class="grow"></span><span class="small muted">${plural(list.length, 'user')}</span></div>` +
      (sel ? `<div class="split split-wide"><div>${listHtml}</div><div>${detail}</div></div>` : listHtml);
  }
  function userDetail(owner, lvl, u, key) {
    const W = where(lvl, owner); const rcs = rcsOf(owner, lvl);
    const rq = UI.rq.toLowerCase(); const mine = u.rcs.filter(r => !rq || r.toLowerCase().includes(rq));
    return `<div class="card">
      <div class="row" style="align-items:center"><ui5-avatar initials="${esc(u.email.slice(0, 2).toUpperCase())}" size="S" color-scheme="Accent6"></ui5-avatar><h2 style="margin:0 0 0 .5rem;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(u.email)}</h2>
        ${iconBtn('delete', 'Delete User', () => deleteUser(owner, u, key))}${iconBtn('decline', 'Close', () => { delete UI.sel[key]; render(); })}</div>
      ${kv([['User Name', esc(u.email)], ['E-Mail', esc(u.mail || u.email)], ['Identity Provider', esc(u.idp)], ['Origin', `<span class="mono">${esc(u.origin || 'sap.default')}</span>`], ['Created On', fmtDate(u.created || S.ga.created)]])}
      <div class="toolbar" style="margin-top:1rem"><h3 style="margin:0">Role Collections (${u.rcs.length})</h3><span class="grow"></span>
        ${searchBox(UI.rq, v => { UI.rq = v; render(); }, 'Search')}${btn('Assign Role Collection', () => assignRcs(owner, lvl, [u]), '')}</div>
      ${table([{ h: 'Role Collection', f: r => `<a href="${W.rc(r)}">${esc(r)}</a>` }, { h: 'Description', f: r => esc((rcs.find(x => x.name === r) || {}).desc || '') },
        { h: '', w: '3rem', f: r => iconBtn('delete', 'Unassign Role Collection', () => { u.rcs = u.rcs.filter(x => x !== r); commit(`${r} unassigned`); }) }], mine, { empty: 'No role collections. This user can log on but has no authorizations.' })}
      <h3>Authorizations</h3><p class="small muted" style="margin-top:0">Roles this user gets through the role collections above.</p>
      <div>${[...new Set(u.rcs.flatMap(r => (rcs.find(x => x.name === r) || { roles: [] }).roles))].map(r => `<ui5-tag design="Set2" color-scheme="6" hide-state-icon>${esc(r)}</ui5-tag>`).join(' ') || '<span class="muted small">None</span>'}</div></div>`;
  }
  function createUser(owner, lvl, key) {
    const idps = idpsOf(owner, lvl);
    form({ title: 'Create User', submit: 'Create', fields: [
      { name: 'email', label: 'User Name', req: true, placeholder: 'name@example.com', hint: 'For the default identity provider (SAP ID service) the user name is the e-mail address.', validate: (v, all) => (all.idp === 'Default identity provider' && !mailOk(v)) ? 'Enter the e-mail address' : owner.users.some(u => u.email.toLowerCase() === v.toLowerCase() && u.idp === all.idp) ? 'This user already exists for this identity provider' : '' },
      { name: 'idp', label: 'Identity Provider', type: 'select', placeholder: false, options: idps.map(t => t.name), value: idps[0] ? idps[0].name : 'Default identity provider' },
      { name: 'mail', label: 'E-Mail', placeholder: 'Same as the user name if empty', validate: v => !v || mailOk(v) ? '' : 'Enter a valid e-mail address' },
      ...(lvl === 'ga' ? [{ name: 'rc', label: 'Role Collection', type: 'select', placeholder: false, options: ['(none)', ...rcsOf(owner, lvl).map(r => r.name)], value: 'Global Account Viewer', hint: 'You can assign more later.' }] : [])],
    onSubmit: v => { const idp = idps.find(t => t.name === v.idp) || { origin: 'sap.default' }; owner.users.push({ email: v.email, mail: v.mail || v.email, idp: v.idp, origin: idp.origin, rcs: v.rc && v.rc !== '(none)' ? [v.rc] : [], created: now() }); UI.sel[key] = v.email + '|' + idp.origin; commit('User created'); } });
  }
  function deleteUser(owner, u, key) {
    const admins = owner.users.filter(x => x.rcs.some(r => /Administrator$/.test(r) && /Global Account|Subaccount|Directory/.test(r)));
    if (admins.length === 1 && admins[0] === u) return infoDlg('Delete User', '<ui5-message-strip design="Critical" hide-close-button>This is the last administrator. Assign the administrator role collection to someone else first, or nobody can manage this account anymore.</ui5-message-strip>');
    confirmDlg('Delete User', `Delete <b>${esc(u.email)}</b>? The user loses all role collections here.${u.email === S.me.email ? ' <b>This is you.</b> You would lose access.' : ''}`, () => { owner.users = owner.users.filter(x => x !== u); delete UI.sel[key]; commit('User deleted'); }, 'Delete', true);
  }
  function assignRcs(owner, lvl, users) {
    const rcs = rcsOf(owner, lvl).filter(r => users.some(u => !u.rcs.includes(r.name)));
    let q = ''; const picked = new Set();
    const { d, close } = dialogShell('Assign Role Collection', 'wide');
    const draw = () => {
      const list = rcs.filter(r => !q || (r.name + r.desc).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<div class="dlg-content"><ui5-input class="search" style="width:100%" placeholder="Search" value="${esc(q)}" id="arq"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="tablewrap" style="margin-top:.5rem"><ui5-table id="art"><ui5-table-selection-multi slot="features" selected="${[...picked].map(esc).join(' ')}"></ui5-table-selection-multi>
        <ui5-table-header-row slot="headerRow"><ui5-table-header-cell>Role Collection</ui5-table-header-cell><ui5-table-header-cell>Description</ui5-table-header-cell></ui5-table-header-row>
        ${list.map(r => `<ui5-table-row row-key="${esc(r.name.replace(/ /g, ' '))}"><ui5-table-cell><b>${esc(r.name)}</b></ui5-table-cell><ui5-table-cell>${esc(r.desc || '')}</ui5-table-cell></ui5-table-row>`).join('')}
        <div slot="noData" class="nodata">No role collections left to assign</div></ui5-table></div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="arok" ${picked.size ? '' : 'disabled'}>Assign Role Collection${picked.size > 1 ? 's' : ''}</ui5-button>${btn('Cancel', close, 'ghost')}</div>`;
      const inp = $('#arq', d); inp.addEventListener('input', () => { q = inp.value; draw(); const n = $('#arq', d); n.focus(); });
      $('ui5-table-selection-multi', d).addEventListener('change', e => { picked.clear(); String(e.target.selected || '').split(' ').filter(Boolean).forEach(x => picked.add(x.replace(/ /g, ' '))); $('#arok', d).disabled = !picked.size; });
      $('#arok', d).addEventListener('click', () => { users.forEach(u => picked.forEach(r => { if (!u.rcs.includes(r)) u.rcs.push(r); })); close(); commit(`${plural(picked.size, 'role collection')} assigned`); });
    };
    draw();
  }
  function exportUsers(owner, W) {
    const rows = [['User Name', 'E-Mail', 'Identity Provider', 'Origin', 'Role Collections'], ...owner.users.map(u => [u.email, u.mail || u.email, u.idp, u.origin || 'sap.default', u.rcs.join('; ')])];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${slug(W.n)}-users.csv`; a.click(); toast('Users exported');
  }

  /* ======================= ROLE COLLECTIONS ======================= */
  function rcsPage(owner, lvl) {
    const W = where(lvl, owner); const rcs = rcsOf(owner, lvl);
    const q = UI.rcq.toLowerCase(); const list = rcs.filter(r => !q || (r.name + ' ' + (r.desc || '')).toLowerCase().includes(q));
    return head(`${W.k}: ${esc(W.n)} - Role Collections`, btn('Create', () => createRc(owner, lvl), 'primary')) +
      learn('A <b>role collection</b> bundles <b>roles</b>; each role comes from a <b>role template</b> an application defines. You assign role collections (never single roles) to users or to user groups of an identity provider. Role collections provided by SAP are read-only.', 'docs') +
      `<div class="toolbar">${searchBox(UI.rcq, v => { UI.rcq = v; render(); }, 'Search')}<span class="grow"></span><span class="small muted">${plural(list.length, 'role collection')}</span></div>` +
      table([{ h: 'Name', f: r => `<a href="${W.rc(r.name)}">${esc(r.name)}</a>` }, { h: 'Description', f: r => esc(r.desc || '') }, { h: 'Roles', w: '6rem', f: r => r.roles.length }, { h: 'Users', w: '6rem', f: r => owner.users.filter(u => u.rcs.includes(r.name)).length },
        { h: 'Provided By', w: '9rem', f: r => r.builtIn ? 'SAP' : 'You' }, { h: '', w: '3rem', f: r => r.builtIn ? '' : iconBtn('delete', 'Delete', () => deleteRc(owner, lvl, r)) }], list, { onRow: r => go(W.rc(r.name)) });
  }
  function createRc(owner, lvl) {
    const W = where(lvl, owner); const rcs = rcsOf(owner, lvl);
    form({ title: 'Create Role Collection', submit: 'Create', fields: [
      { name: 'name', label: 'Name', req: true, hint: 'Letters, digits, spaces, _ - and .', validate: v => !/^[\w .-]+$/.test(v) ? 'Use only letters, digits, spaces, _ - and .' : rcs.some(r => r.name.toLowerCase() === v.toLowerCase()) ? 'A role collection with this name already exists' : '' },
      { name: 'desc', label: 'Description', type: 'textarea', rows: 2 }],
    onSubmit: v => { rcs.push({ name: v.name, desc: v.desc, roles: [], groups: [] }); UI.edit = v.name; commit('Role collection created'); go(W.rc(v.name)); } });
  }
  function deleteRc(owner, lvl, r) {
    const n = owner.users.filter(u => u.rcs.includes(r.name)).length;
    confirmDlg('Delete Role Collection', `Delete role collection <b>${esc(r.name)}</b>?${n ? ` It is assigned to ${plural(n, 'user')}; they lose its authorizations.` : ''}`, () => { owner.rcs = rcsOf(owner, lvl).filter(x => x !== r); owner.users.forEach(u => { u.rcs = u.rcs.filter(x => x !== r.name); }); commit('Role collection deleted'); go(where(lvl, owner).rcs); }, 'Delete', true);
  }
  function rcDetail(owner, lvl, name) {
    const W = where(lvl, owner); const rcs = rcsOf(owner, lvl); const rc = rcs.find(r => r.name === name);
    if (!rc) return `<ui5-message-strip design="Critical" hide-close-button>Role collection ${esc(name)} does not exist. <a href="${W.rcs}">Back to Role Collections</a></ui5-message-strip>`;
    rc.groups = rc.groups || [];
    const editing = UI.edit === rc.name && !rc.builtIn;
    if (editing && (!UI.draft || UI.draft.name !== rc.name)) UI.draft = { name: rc.name, desc: rc.desc || '', roles: rc.roles.slice(), users: owner.users.filter(u => u.rcs.includes(rc.name)).map(u => ({ email: u.email, idp: u.idp })), groups: rc.groups.map(g => ({ ...g })) };
    const D = editing ? UI.draft : { desc: rc.desc, roles: rc.roles, users: owner.users.filter(u => u.rcs.includes(rc.name)).map(u => ({ email: u.email, idp: u.idp })), groups: rc.groups };
    const roles = rolesOf(owner, lvl); const idps = idpsOf(owner, lvl).map(t => t.name);
    const rm = (arr, x) => iconBtn('delete', 'Remove', () => { arr.splice(arr.indexOf(x), 1); render(); });
    const acts = rc.builtIn ? '' : editing ? btn('Save', () => saveRc(owner, lvl, rc), 'primary') + btn('Cancel', () => { UI.edit = null; UI.draft = null; render(); }, 'ghost') : btn('Edit', () => { UI.edit = rc.name; UI.draft = null; render(); }, 'primary') + btn('Delete', () => deleteRc(owner, lvl, rc), 'danger');
    const userRow = editing ? `<div class="lrow" style="margin-top:.5rem"><ui5-input id="nuId" placeholder="User name / e-mail" style="flex:1"></ui5-input><ui5-select id="nuIdp" style="width:16rem">${idps.map(i => `<ui5-option>${esc(i)}</ui5-option>`).join('')}</ui5-select>${btn('Add', () => {
      const id = ($('#nuId').value || '').trim(); const idp = $('#nuIdp').selectedOption.textContent.trim();
      if (!id) { $('#nuId').setAttribute('value-state', 'Negative'); return; } if (D.users.some(x => x.email.toLowerCase() === id.toLowerCase() && x.idp === idp)) { toast('Already in the list'); return; }
      D.users.push({ email: id, idp }); render(); })}</div>` : '';
    const groupRow = editing ? `<div class="lrow" style="margin-top:.5rem"><ui5-input id="ngId" placeholder="Group name in the identity provider" style="flex:1"></ui5-input><ui5-select id="ngIdp" style="width:16rem">${idps.map(i => `<ui5-option>${esc(i)}</ui5-option>`).join('')}</ui5-select>${btn('Add', () => {
      const g = ($('#ngId').value || '').trim(); const idp = $('#ngIdp').selectedOption.textContent.trim(); if (!g) { $('#ngId').setAttribute('value-state', 'Negative'); return; } D.groups.push({ group: g, idp }); render(); })}</div>` : '';
    return crumbs([{ label: 'Role Collections', href: W.rcs }, { label: rc.name }]) + head(esc(rc.name), acts, `${W.k}: ${esc(W.n)}${rc.builtIn ? ' · Provided by SAP' : ''}`) +
      (rc.builtIn ? '<ui5-message-strip design="Information" hide-close-button style="margin-bottom:1rem">This role collection is provided by SAP. You cannot change its roles, but you can assign it to users on the Users page or below via user groups in your own role collections.</ui5-message-strip>' : '') +
      `<div class="card"><h3>General Information</h3>${editing ? `<div class="field"><ui5-label show-colon>Description</ui5-label><ui5-textarea id="rcDesc" rows="2" value="${esc(D.desc || '')}"></ui5-textarea></div>` : kv([['Name', esc(rc.name)], ['Description', esc(rc.desc || '-')]])}</div>
      <div class="card"><div class="toolbar"><h3 style="margin:0">Roles (${D.roles.length})</h3><span class="grow"></span>${editing ? btn('Add Role', () => addRoles(owner, lvl, D), '') : ''}</div>
        ${table([{ h: 'Role Name', f: r => esc(r) }, { h: 'Role Template', f: r => esc((roles.find(x => x.name === r) || {}).tmpl || r) }, { h: 'Application Identifier', f: r => `<span class="mono small">${esc((roles.find(x => x.name === r) || {}).app || '-')}</span>` }, { h: 'Description', f: r => esc((roles.find(x => x.name === r) || {}).desc || '') },
          ...(editing ? [{ h: '', w: '3rem', f: r => rm(D.roles, r) }] : [])], D.roles, { empty: editing ? 'Choose Add Role.' : 'No roles. Choose Edit to add roles.' })}</div>
      <div class="card"><h3>Users (${D.users.length})</h3>${table([{ h: 'User Name', f: u => esc(u.email) }, { h: 'Identity Provider', f: u => esc(u.idp) }, ...(editing ? [{ h: '', w: '3rem', f: u => rm(D.users, u) }] : [])], D.users, { empty: 'No users have this role collection.' })}${userRow}</div>
      <div class="card"><h3>User Groups (${D.groups.length})</h3><p class="small muted" style="margin-top:0">Everyone in a mapped group of the identity provider gets this role collection at logon.</p>${table([{ h: 'Group', f: g => esc(g.group) }, { h: 'Identity Provider', f: g => esc(g.idp) }, ...(editing ? [{ h: '', w: '3rem', f: g => rm(D.groups, g) }] : [])], D.groups, { empty: 'No user groups are mapped.' })}${groupRow}</div>`;
  }
  function addRoles(owner, lvl, D) {
    const roles = rolesOf(owner, lvl).filter(r => !D.roles.includes(r.name));
    const apps = [...new Set(roles.map(r => r.app))];
    form({ title: 'Select Roles', size: 'wide', submit: 'Add', fields: [
      { name: 'app', label: 'Application Identifier', type: 'select', placeholder: false, options: [{ v: '', l: 'All' }, ...apps.map(a => ({ v: a, l: a }))], value: '' },
      { name: 'r', label: 'Roles', type: 'checks', req: true, options: v => roles.filter(r => !v.app || r.app === v.app).map(r => ({ v: r.name, l: r.name, d: `${r.tmpl} · ${r.app}${r.desc ? ' · ' + r.desc : ''}` })) }],
    onSubmit: v => { D.roles.push(...v.r); setTimeout(render, 0); } });
  }
  function saveRc(owner, lvl, rc) {
    const D = UI.draft; const dEl = $('#rcDesc'); if (dEl) D.desc = dEl.value;
    rc.desc = D.desc; rc.roles = D.roles.slice(); rc.groups = D.groups.slice();
    owner.users.forEach(u => { const inList = D.users.some(x => x.email.toLowerCase() === u.email.toLowerCase() && x.idp === u.idp); if (!inList) u.rcs = u.rcs.filter(r => r !== rc.name); });
    D.users.forEach(x => { let u = owner.users.find(y => y.email.toLowerCase() === x.email.toLowerCase() && y.idp === x.idp); if (!u) { u = { email: x.email, idp: x.idp, origin: (idpsOf(owner, lvl).find(t => t.name === x.idp) || {}).origin || 'sap.default', rcs: [], created: now() }; owner.users.push(u); } if (!u.rcs.includes(rc.name)) u.rcs.push(rc.name); });
    UI.edit = null; UI.draft = null; commit('Role collection saved');
  }

  /* ======================= GLOBAL ACCOUNT TRUST (platform users) ======================= */
  function gaTrust() {
    const T = S.ga.trust; T.forEach(t => { if (t.logon === undefined) t.logon = true; });
    const tenants = S.ga.systems ? S.ga.systems.filter(s => s.type === 'SAP Cloud Identity Services') : [];
    return head(`Global Account: ${esc(S.ga.name)} - Trust Configuration`, btn('Establish Trust', () => establish(tenants), 'primary')) +
      learn('<b>Platform users</b> are the people who administer SAP BTP in the cockpit, the btp CLI and APIs. By default they log on with the SAP ID service. To use your own users, establish trust with your <b>SAP Cloud Identity Services</b> tenant. Business users of your apps are set up per subaccount instead.', 'docs') +
      table([{ h: 'Name', f: t => `<b>${esc(t.name)}</b>` }, { h: 'Origin Key', f: t => `<span class="mono">${esc(t.origin)}</span>` }, { h: 'Protocol', f: t => esc(t.protocol) }, { h: 'Tenant', f: t => esc(t.tenant || 'accounts.sap.com') },
        { h: 'Available for User Logon', f: t => t.logon ? 'Yes' : 'No' }, { h: 'Status', f: t => badge(t.status, t.status === 'Active' ? 'ok' : '') },
        { h: 'Actions', w: '7rem', f: t => iconBtn('edit', 'Edit', () => editTrust(t)) + (t.origin === 'sap.default' ? '' : iconBtn('delete', 'Delete', () => confirmDlg('Delete Trust Configuration', `Delete <b>${esc(t.name)}</b>? Platform users of this identity provider can no longer log on.`, () => { S.ga.trust = T.filter(x => x !== t); commit('Trust configuration deleted'); }, 'Delete', true))) }], T);
  }
  function establish(tenants) {
    form({ title: 'Establish Trust', size: 'wide', submit: 'Finish', steps: [
      { title: 'Choose Tenant', fields: [{ name: 'tenant', label: 'Tenant', type: 'radio', req: true, options: tenants.map(s => ({ v: (s.url || s.name).replace(/^https:\/\//, ''), l: (s.url || s.name).replace(/^https:\/\//, ''), d: `${s.name} · ${s.discovery}` })),
        hint: tenants.length ? 'SAP Cloud Identity Services tenants associated with your customer ID.' : 'No SAP Cloud Identity Services tenant is available. Subscribe to Cloud Identity Services (plan default) in a subaccount to get one.' }] },
      { title: 'Configure Main Information', fields: [{ name: 'name', label: 'Name', req: true, value: 'Custom identity provider for platform users' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'origin', label: 'Origin Key', type: 'readonly', value: v => `${slug(S.ga.subdomain)}-platform` }, { name: 'logon', label: 'Available for user logon', type: 'switch', value: true, hint: 'Shows this identity provider on the logon page of the cockpit.' }] },
      { title: 'Review', review: true }],
    onSubmit: v => { if (S.ga.trust.some(t => t.tenant === v.tenant)) return 'Trust with this tenant already exists.'; S.ga.trust.push({ name: v.name, desc: v.desc, origin: `${slug(S.ga.subdomain)}-platform`, protocol: 'OpenID Connect', status: 'Active', purpose: 'Platform users', tenant: v.tenant, logon: v.logon }); commit('Trust established'); } });
  }
  function editTrust(t) {
    form({ title: 'Edit Trust Configuration', submit: 'Save', fields: [{ name: 'name', label: 'Name', req: true, value: t.name, readonlyIf: () => t.origin === 'sap.default' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: t.desc || '' },
      { name: 'active', label: 'Status: active', type: 'switch', value: t.status === 'Active' }, { name: 'logon', label: 'Available for user logon', type: 'switch', value: t.logon !== false }],
    onSubmit: v => { const others = S.ga.trust.filter(x => x !== t && x.status === 'Active' && x.logon !== false); if ((!v.active || !v.logon) && !others.length) return 'At least one identity provider must stay active and available for logon, or nobody can log on.'; Object.assign(t, { name: v.name, desc: v.desc, status: v.active ? 'Active' : 'Inactive', logon: v.logon }); commit('Trust configuration saved'); } });
  }

  /* ---------- register the pages at each level ---------- */
  Object.assign(C.GA, { users: () => usersPage(S.ga, 'ga'), rcs: () => rcsPage(S.ga, 'ga'), rc: ctx => rcDetail(S.ga, 'ga', ctx.parts[2]), trust: gaTrust });
  Object.assign(C.DIRP, { users: d => usersPage(d, 'dir'), rcs: d => rcsPage(d, 'dir'), rc: (d, x) => rcDetail(d, 'dir', x) });
  Object.assign(C.SAP, { users: sa => usersPage(sa, 'sa'), rcs: sa => rcsPage(sa, 'sa'), rc: (sa, x) => rcDetail(sa, 'sa', x) });
  Object.assign(C, { usersPage2: usersPage, rcsPage2: rcsPage, assignRcs, rolesOf, idpsOf });
})();
