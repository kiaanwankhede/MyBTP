/* SAP Cloud Identity Services administration console (#/ias) for the tenant in System Landscape, and a private-window
   logon page (#/logon?sa=<subaccount id>&app=ai-launchpad) for MyNotes "SAP BTP" lab 10.
   Console: Users & Authorizations › User Management (list, Add User with login name, user type, account activation by
   e-mail or initial password, activation, details, delete), Applications & Resources › Applications (one application
   "SAP BTP subaccount <name>" per subaccount that trusts the tenant). Logon page: default identity provider form and a
   link per custom trust that is available for user logon; a tenant user signs in, BTP creates the shadow user when the
   trust allows it, and the app opens only with a role collection that has one of its roles.
   From SAP Help (Cloud Identity Services: Create a New User, User Management, Applications; SAP BTP: Shadow Users,
   Available for User Logon, Create Shadow Users on User Logon). */
'use strict';
(function () {
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const I = n => `<ui5-icon name="${n}"></ui5-icon>`;
  const tenantsAll = () => ((S && S.ga && S.ga.systems) || []).filter(s => s.type === 'SAP Cloud Identity Services').map(s => (s.url || s.name).replace(/^https:\/\//, ''));
  const T = host => { S.ias = S.ias || {}; S.ias[host] = S.ias[host] || { users: [{ id: 'P000001', first: 'Learner', last: 'Admin', email: S.me.email, login: 'learner', type: 'Employee', status: 'Active', pw: null, admin: true, created: new Date().toISOString() }] }; return S.ias[host]; };
  const apps = host => (S.subaccounts || []).filter(sa => (sa.trust || []).some(t => t.tenant === host && t.status === 'Active')).map(sa => ({ sa, name: `SAP BTP subaccount ${sa.name}`, t: sa.trust.find(t => t.tenant === host) }));
  const mailOk = m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m || '');
  const pwOk = p => p && p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d|[^\w]/.test(p);
  const UI = { sel: null, q: '' };

  function addUser(host) {
    const D = T(host);
    form({ title: 'Add User', size: 'sm', fields: [
      { name: 'first', label: 'First Name' }, { name: 'last', label: 'Last Name', req: true },
      { name: 'email', label: 'E-Mail', req: true, validate: v => !mailOk(v) ? 'Enter a valid e-mail address' : D.users.some(u => u.email.toLowerCase() === v.toLowerCase()) ? 'A user with this e-mail already exists' : '' },
      { name: 'login', label: 'Login Name', hint: 'Optional. Users can log on with it instead of the e-mail.', validate: v => v && D.users.some(u => (u.login || '').toLowerCase() === v.toLowerCase()) ? 'This login name is taken' : '' },
      { name: 'type', label: 'User Type', type: 'select', placeholder: false, options: ['Employee', 'Customer', 'Partner', 'Public', 'External'], value: 'Employee' },
      { name: 'act', label: 'Account Activation', type: 'radio', options: [{ v: 'mail', l: 'Send activation e-mail' }, { v: 'pw', l: 'Set initial password' }], value: 'mail' },
      { name: 'pw', label: 'Initial Password', type: 'password', hint: 'At least 8 characters with upper and lower case letters and a digit or symbol. Used only with "Set initial password".', validate: (v, all) => all.act === 'pw' && !pwOk(v) ? 'The password does not meet the password policy' : '' }],
    submit: 'Save', onSubmit: v => {
      const u = { id: 'P' + String(100000 + D.users.length + 1).padStart(6, '0'), first: v.first, last: v.last, email: v.email.trim(), login: v.login || '', type: v.type, status: v.act === 'pw' ? 'Active' : 'Inactive', pw: v.act === 'pw' ? v.pw : null, mustChange: v.act === 'pw', created: new Date().toISOString() };
      D.users.push(u); UI.sel = u.id; save(); emit('ias', { op: 'add-user', tenant: host, email: u.email, status: u.status }); commit(v.act === 'pw' ? 'User created and active' : `User created. An activation e-mail was sent to ${u.email}.`); } });
  }
  function activate(host, u) {
    form({ title: `Activation e-mail for ${u.email}`, size: 'sm', fields: [{ name: 'i', type: 'html', html: `<p class="small">Welcome to ${esc(host)}. Click the link to activate your account and set your password.</p>` }, { name: 'pw', label: 'New Password', type: 'password', req: true, validate: v => !pwOk(v) ? 'At least 8 characters with upper and lower case letters and a digit or symbol' : '' }, { name: 'pw2', label: 'Confirm Password', type: 'password', req: true, validate: (v, all) => v !== all.pw ? 'The passwords do not match' : '' }],
      submit: 'Continue', onSubmit: v => { u.pw = v.pw; u.status = 'Active'; u.mustChange = false; save(); emit('ias', { op: 'activate', tenant: host, email: u.email }); commit('Account activated'); } });
  }
  function consolePage(ctx) {
    // the tenants of Joule Studio (ias-joule.js) can be opened as soon as Joule Studio was used
    const own = tenantsAll(); const js = S.js && IAS.JOULE ? [IAS.JOULE.dev, IAS.JOULE.prod] : []; const list = [...new Set([...own, ...js])]; const host = ctx.parts[0] || list[0]; const joule = !!IAS.isJoule && IAS.isJoule(host);
    if (!host) return { title: 'SAP Cloud Identity Services', html: `<div class="ias-empty">${I('locked')}<h2>No tenant</h2><p>Your global account has no SAP Cloud Identity Services tenant in System Landscape.</p></div>` };
    const D = IAS.T(host); const page = ctx.parts[1] || 'users'; const third = ctx.parts[2] || '';
    const nav = [['users', 'User Management', 'group', 'Users & Authorizations'], ...(joule ? [['groups', 'Groups', 'collaborate', '']] : []), ['apps', 'Applications', 'product', 'Applications & Resources'], ...(joule ? [['agents', 'Agents', 'da', '']] : [])];
    let body = '';
    if (page === 'apps' && third) body = IAS.pages.app(host, third);
    else if (joule && (page === 'agents' || page === 'groups')) body = IAS.pages[page](host, third);
    else if (page === 'apps') { const l = apps(host);
      body = `<div class="ias-lh ias-hd"><h2>Applications</h2><span class="grow"></span><ui5-button design="Transparent" icon="add" id="iasNewApp" data-cb="${cb(() => IAS.newApp(host))}">Create</ui5-button></div><table class="ias-t" id="iasApps"><tr><th>Name</th><th>Type</th><th>Protocol</th></tr>${l.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>SAP BTP solution</td><td>OpenID Connect</td></tr>`).concat((D.apps || []).map(a => `<tr><td><a href="#/ias/${encodeURIComponent(host)}/apps/${a.id}"><b>${esc(a.name)}</b></a></td><td>${esc(a.type)}</td><td>OpenID Connect</td></tr>`)).join('') || '<tr><td colspan="3" class="muted">No applications. A trust configuration in a BTP subaccount adds one here.</td></tr>'}</table>`; }
    else { const q = UI.q.toLowerCase(); const us = D.users.filter(u => !q || (u.first + ' ' + u.last + ' ' + u.email + ' ' + u.login).toLowerCase().includes(q)); const sel = D.users.find(u => u.id === UI.sel);
      body = `<div class="ias-split"><div class="ias-list"><div class="ias-lh"><b>Users (${D.users.length})</b><span class="grow"></span><ui5-button id="iasAdd" design="Transparent" icon="add" data-cb="${cb(() => addUser(host))}">Add</ui5-button></div>
        <input class="ias-q" placeholder="Search" value="${esc(UI.q)}" data-chg="${cb(el => { UI.q = el.value; render(); })}">
        ${us.map(u => `<div class="ias-u ${sel === u ? 'on' : ''}" data-u="${esc(u.email)}" data-cb="${cb(() => { UI.sel = u.id; render(); })}"><b>${esc((u.first + ' ' + u.last).trim())}</b><div class="small muted">${esc(u.email)} · ${esc(u.status)}</div></div>`).join('')}</div>
        <div class="ias-det">${sel ? `<h2>${esc((sel.first + ' ' + sel.last).trim())}</h2><div class="small muted">${esc(sel.id)}</div>
          <table class="ias-kv"><tr><th>E-Mail</th><td>${esc(sel.email)}</td></tr><tr><th>Login Name</th><td>${esc(sel.login || '')}</td></tr><tr><th>User Type</th><td>${esc(sel.type)}</td></tr><tr><th>Status</th><td id="iasStatus">${esc(sel.status)}</td></tr><tr><th>Password Status</th><td>${sel.pw ? (sel.mustChange ? 'Initial (change on first logon)' : 'Enabled') : 'Not set'}</td></tr></table>
          <div class="ias-act">${sel.status === 'Inactive' ? `<ui5-button id="iasActivate" data-cb="${cb(() => activate(host, sel))}">Open Activation E-Mail</ui5-button>` : ''}${sel.admin ? '' : `<ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Delete User', `Delete ${esc(sel.email)}?`, () => { D.users = D.users.filter(x => x !== sel); UI.sel = null; save(); emit('ias', { op: 'delete-user', tenant: host, email: sel.email }); commit('User deleted'); }, 'Delete', true))}">Delete</ui5-button>`}</div>` : '<p class="muted">Select a user.</p>'}</div></div>`; }
    emit('ias', { op: 'open', tenant: host, page });
    return { full: true, cls: 'ias-page', title: 'SAP Cloud Identity Services', html: `<div class="ias"><div class="ias-top">${I('shield')} <b>SAP Cloud Identity Services</b> <span class="muted">Administration</span><span class="grow"></span>${list.length > 1 ? `<ui5-select id="iasHost" accessible-name="Tenant" data-chg="${cb(el => go(`#/ias/${encodeURIComponent(el.selectedOption.value)}/${page}`))}">${list.map(h => `<ui5-option value="${esc(h)}" ${h === host ? 'selected' : ''}>${esc(h)}</ui5-option>`).join('')}</ui5-select>` : `<span class="small">${esc(host)}</span>`}</div>
      <div class="ias-main"><div class="ias-nav">${nav.map(([k, l, ic, grp]) => `${grp ? `<div class="ias-ng small muted">${esc(grp)}</div>` : ''}<a class="ias-n ${page === k ? 'on' : ''}" href="#/ias/${encodeURIComponent(host)}/${k}">${I(ic)} ${esc(l)}</a>`).join('')}</div><div class="ias-body">${body}</div></div></div>` };
  }

  /* ---------- logon in a private window ---------- */
  const APPS = { 'ai-launchpad': { t: 'SAP AI Launchpad', roles: /^ailaunchpad_/, go: '#/launchpad' } };
  const L = { step: 'default', idp: null, err: '' };
  function logonPage(ctx) {
    const sa = (S.subaccounts || []).find(s => s.id === ctx.q.sa || s.saId === ctx.q.sa || s.name === ctx.q.sa); const app = APPS[ctx.q.app || 'ai-launchpad'];
    if (!sa || !app) return { title: 'Logon', html: '<p>Unknown application.</p>' };
    const trusts = (window.Cockpit && Cockpit.trustList ? Cockpit.trustList(sa) : sa.trust || []).filter(t => t.status === 'Active');
    const custom = trusts.filter(t => t.origin !== 'sap.default' && t.logon);
    const frame = inner => ({ full: true, cls: 'lg-page', title: 'Private window', html: `<div class="lg-root"><div class="lg-bar">${I('hide')} Private window · <span class="mono small">https://${esc(sa.subdomain)}.${esc(sa.region === 'eu10' ? 'ai-launchpad.cfapps.eu10.hana.ondemand.com' : 'ai-launchpad.cfapps.' + sa.region + '.hana.ondemand.com')}</span><span class="grow"></span><a href="#/" data-cb="${cb(() => { L.step = 'default'; L.err = ''; L.idp = null; })}">Close window</a></div><div class="lg-body">${inner}</div></div>` });
    if (L.step === 'ok' && L.user) {
      const u = L.user; const rcs = (sa.rcs || []).filter(r => u.rcs.includes(r.name)); const roles = [...new Set(rcs.flatMap(r => r.roles))].filter(r => app.roles.test(r));
      if (!roles.length) return frame(`<div class="lg-card"><h2>${I('locked')} Not authorized</h2><p id="lgDenied">You are signed in as ${esc(u.email)} (${esc(u.idp)}), but you have no role for ${esc(app.t)}. Ask your administrator for a role collection with at least one ${esc(app.t)} role, then log on again.</p></div>`);
      return frame(`<div class="lg-card"><h2>${I('message-success')} ${esc(app.t)}</h2><p id="lgOk">Signed in as <b>${esc(u.email)}</b> through <b>${esc(u.idp)}</b> (origin ${esc(u.origin)}).</p><p>Your roles here: ${roles.map(r => `<span class="mono">${esc(r)}</span>`).join(', ')}.</p><ui5-button design="Emphasized" data-cb="${cb(() => go(app.go))}">Open ${esc(app.t)}</ui5-button></div>`);
    }
    if (L.step === 'idp' && L.idp) {
      const tr = custom.find(t => t.origin === L.idp); if (!tr) { L.step = 'default'; return logonPage(ctx); }
      return frame(`<div class="lg-card"><div class="small muted">${esc(tr.tenant)}</div><h2>Sign In</h2><div class="ht-form" id="lgForm"><label>E-Mail or Login Name<input data-f="u"></label><label>Password<input data-f="p" type="password"></label><div class="ht-err" id="lgErr">${esc(L.err)}</div>
        <ui5-button design="Emphasized" id="lgGo" data-cb="${cb(() => {
          const un = $('#lgForm [data-f=u]').value.trim().toLowerCase(); const pw = $('#lgForm [data-f=p]').value; const D = T(tr.tenant);
          const u0 = D.users.find(x => x.email.toLowerCase() === un || (x.login && x.login.toLowerCase() === un));
          if (!u0 || u0.status !== 'Active' || !u0.pw || u0.pw !== pw) { L.err = u0 && u0.status !== 'Active' ? 'Your account is not active. Use the link in your activation e-mail first.' : 'Sorry, we could not authenticate you. Try again.'; emit('ias', { op: 'logon-fail', tenant: tr.tenant }); return render(); }
          let su = sa.users.find(x => x.email.toLowerCase() === u0.email.toLowerCase() && x.origin === tr.origin); let created = false;
          if (!su) { if (!tr.shadow) { L.err = `Logon failed: user ${u0.email} does not exist in this subaccount and "Create Shadow Users on User Logon" is off for ${tr.name}.`; return render(); } su = { email: u0.email, mail: u0.email, idp: tr.name, origin: tr.origin, rcs: [], created: now(), shadow: true }; sa.users.push(su); created = true; }
          su.lastLogon = now(); L.user = su; L.step = 'ok'; L.err = ''; save(); emit('logon', { sa: sa.name, app: ctx.q.app || 'ai-launchpad', email: su.email, origin: tr.origin, shadowCreated: created, granted: (sa.rcs || []).filter(r => su.rcs.includes(r.name)).some(r => r.roles.some(x => app.roles.test(x))) }); render(); })}">Continue</ui5-button></div></div>`);
    }
    return frame(`<div class="lg-card"><h2>Sign in to ${esc(app.t)}</h2><div class="small muted">Default identity provider (SAP ID service)</div><div class="ht-form"><label>E-Mail<input></label><label>Password<input type="password"></label><ui5-button design="Emphasized" data-cb="${cb(() => toast('Use your own SAP ID account in a normal window; this private window is for the tenant users.'))}">Continue</ui5-button></div>
      ${custom.length ? `<div class="lg-alt"><div class="small muted">Sign in with an alternative identity provider:</div>${custom.map(t => `<a class="lg-idp" data-o="${esc(t.origin)}" data-cb="${cb(() => { L.step = 'idp'; L.idp = t.origin; L.err = ''; render(); })}">${esc(t.link || t.name)}</a>`).join('')}</div>` : '<p class="small muted" id="lgNoAlt">No other identity provider is available for user logon in this subaccount.</p>'}</div>`);
  }
  Products.ias = { title: 'SAP Cloud Identity Services', homeHash: '#/ias', page: consolePage };
  Products.logon = { title: 'Logon', homeHash: '#/logon', page: ctx => { if (ctx.q.reset) { L.step = 'default'; L.user = null; L.idp = null; L.err = ''; const q = Object.assign({}, ctx.q); delete q.reset; history.replaceState(null, '', '#/logon?' + new URLSearchParams(q)); } return logonPage(ctx); } };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'Cloud Identity Services', s: 'Users of your identity tenant', i: 'shield', h: '#/ias' });
  window.IAS = { T, tenants: tenantsAll };
})();
