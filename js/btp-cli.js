/* SAP BTP command line interface (btp) in the Business Application Studio terminal, for the MyNotes "SAP BTP" labs.
   Acts on this account's cockpit model: global account, directories, subaccounts, entitlements, subscriptions,
   roles, role collections, users and trust configurations. Command syntax from SAP's btp CLI command reference
   (btp login --sso, target, list/get accounts/..., list/get/create/delete security/role-collection, add security/role,
   assign/unassign security/role-collection --to-user --of-idp, get/list security/user, list security/available-idp,
   create/list/get/delete security/trust). Output layout follows the CLI's table format. */
'use strict';
(function () {
  if (typeof BAS === 'undefined') return;
  const VER = '2.90.0';
  const C = () => window.Cockpit || {};
  const st = sp => { sp.btp = sp.btp || { user: null, target: null }; return sp.btp; };
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const pad = (rows) => { const w = rows[0].map((_, i) => Math.max(...rows.map(r => String(r[i] == null ? '' : r[i]).length))); return rows.map(r => r.map((c, i) => String(c == null ? '' : c).padEnd(w[i] + 3)).join('').trimEnd()).join('\n'); };
  const flag = (a, ...names) => { const i = a.findIndex(x => names.includes(x)); if (i < 0) return undefined; const v = a[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
  const saOf = id => (S.subaccounts || []).find(s => s.saId === id || s.id === id || s.subdomain === id);
  const trustList = sa => (C().trustList ? C().trustList(sa) : (sa.trust || []));
  const roleList = sa => (C().saRoleList ? C().saRoleList(sa) : []);
  const tenants = () => (S.ga.systems || []).filter(s => s.type === 'SAP Cloud Identity Services').map(s => (s.url || s.name).replace(/^https:\/\//, ''));
  const HELP = `Usage: btp [OPTIONS] ACTION [GROUP/OBJECT] [PARAMS]

Each command consists of an action and a group/object combination, followed by parameters:
  login, logout, target, list, get, create, delete, add, remove, assign, unassign, subscribe, unsubscribe

Groups/objects used in the MyBTP labs:
  accounts/global-account   accounts/subaccount   accounts/directory   accounts/entitlement
  accounts/subscription     services/offering     security/role         security/role-collection
  security/user             security/available-idp                       security/trust

Try 'btp help list' or 'btp --help security/trust'.`;

  function cmd(sp, t, a, io) {
    const { out, errOut, fin } = io; const B = st(sp);
    const fail = m => { errOut(`${m}\n\nERROR`); return fin(false); };
    const ok = () => { out('\nOK'); return fin(); };
    a = a.filter(x => x !== '--format' || true);
    const fmtJson = a.includes('--format') && a[a.indexOf('--format') + 1] === 'json'; if (fmtJson) a = a.filter((x, i) => !(x === '--format' || a[i - 1] === '--format'));
    const action = a[0]; const obj = a[1] || ''; const rest = a.slice(2);
    if (!action) { out(`SAP BTP command line interface (client v${VER})\n\n${HELP}`); return fin(); }
    if (action === '--version' || action === '-v' || action === 'version') { out(`SAP BTP command line interface (client v${VER})\nCopyright © 2026 SAP SE or an SAP affiliate company.`); return fin(); }
    if (action === 'help' || action === '--help' || action === '-h') { out(HELP); return fin(); }
    if (action === 'login') {
      const done = () => { B.user = S.me.email; B.target = { kind: 'ga' }; emit('btp', { op: 'login', sso: a.includes('--sso') });
        out(`\nAuthentication successful\n\nCurrent target:\n  ${S.ga.name} (global account, subdomain: ${S.ga.subdomain || 'acme-learning'})\n\nWe stored your configuration file at: /home/user/.config/btp/config.json\n\nTips:\n    Commands are executed in the target, unless specified otherwise using a parameter. To change the target, use 'btp target'.\n    To provide feedback about the btp CLI, use 'btp feedback' to open our survey.\n\nOK`); fin(); };
      out(`SAP BTP command line interface (client v${VER})\n\nCLI server URL [https://cli.btp.cloud.sap]>`);
      if (a.includes('--sso')) { out(`Opening browser for authentication at: https://cli.btp.cloud.sap/login/v${VER}/browser/${uid().slice(0, 8)}\nAuthenticated in the browser as ${S.me.email}.`); return done(); }
      t.ask = { prompt: 'User: ', fn: u => { if (u.trim().toLowerCase() !== String(S.me.email).toLowerCase()) { errOut('Authentication failed: user unknown in the default identity provider.\n\nERROR'); return fin(false); }
        t.ask = { prompt: 'Password: ', secret: true, fn: p => { if (!p) { errOut('Authentication failed.\n\nERROR'); return fin(false); } done(); } }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); } };
      BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return;
    }
    if (action === 'logout') { B.user = null; B.target = null; out('Logged out.\n\nOK'); return fin(); }
    if (!B.user) return fail('You are not logged in. Use \'btp login\' or \'btp login --sso\' to log in.');
    const curSa = () => { const id = flag(rest, '--subaccount', '-sa') || flag(a, '--subaccount', '-sa'); if (id && id !== true) return saOf(id); return B.target && B.target.kind === 'sa' ? saOf(B.target.id) : null; };
    const needSa = () => { const sa = curSa(); if (!sa) { fail('Subaccount not found or not targeted. Use --subaccount <ID> or btp target --subaccount <ID>.'); return null; } return sa; };
    if (action === 'target') {
      const id = flag(a, '--subaccount', '-sa'); const dir = flag(a, '--directory', '-dir');
      if (id) { const sa = saOf(id); if (!sa) return fail(`Subaccount '${id}' not found in global account ${S.ga.name}.`); B.target = { kind: 'sa', id: sa.saId }; emit('btp', { op: 'target', sa: sa.name });
        out(`Targeting subaccount '${sa.saId}'.\n\nCurrent target:\n  ${S.ga.name} (global account, subdomain: ${S.ga.subdomain || 'acme-learning'})\n  └─ ${sa.name} (subaccount, ID: ${sa.saId})`); return ok(); }
      if (dir) { const d = (S.directories || []).find(x => x.id === dir || x.name === dir); if (!d) return fail(`Directory '${dir}' not found.`); B.target = { kind: 'dir', id: d.id }; out(`Targeting directory '${d.name}'.`); return ok(); }
      B.target = { kind: 'ga' }; out(`Current target:\n  ${S.ga.name} (global account, subdomain: ${S.ga.subdomain || 'acme-learning'})`); return ok();
    }
    const key = `${action} ${obj}`;
    const saRow = sa => [sa.saId, sa.name, sa.subdomain, sa.region, 'false', sa.dir || S.ga.id || '', sa.dir ? 'directory' : 'global account', 'OK', 'Subaccount created.'];
    switch (key) {
      case 'list accounts/subaccount': { const l = S.subaccounts || []; emit('btp', { op: 'list-sa' }); if (fmtJson) out(JSON.stringify({ value: l.map(s => ({ guid: s.saId, displayName: s.name, subdomain: s.subdomain, region: s.region, state: 'OK' })) }, null, 2));
        else out(`Showing subaccounts for global account ${S.ga.name}:\n\n` + pad([['subaccount id:', 'display name:', 'subdomain:', 'region:', 'beta-enabled:', 'parent id:', 'parent type:', 'state:', 'state message:'], ...l.map(saRow)])); return ok(); }
      case 'get accounts/subaccount': { const sa = saOf(rest[0]) || curSa(); if (!sa) return fail(`Subaccount '${rest[0] || ''}' not found.`); out(pad([['subaccount id:', sa.saId], ['display name:', sa.name], ['subdomain:', sa.subdomain], ['region:', sa.region], ['tenant id:', sa.tenantId], ['state:', 'OK'], ['used for production:', sa.usedForProd ? 'true' : 'false']])); return ok(); }
      case 'get accounts/global-account': {
        out(`Showing details for global account ${S.ga.name}...\n\n` + pad([['global account id:', S.ga.id || 'ga-acme'], ['display name:', S.ga.name], ['subdomain:', S.ga.subdomain || 'acme-learning'], ['contract status:', 'ACTIVE'], ['commercial model:', S.ga.model || 'Consumption-based']]));
        if (a.includes('--show-hierarchy')) { const lines = [`\nAccount Hierarchy:\n\ntype:              display name:          id:`, `global account     ${S.ga.name}`];
          (S.directories || []).forEach(d => { lines.push(`├─ directory       ${d.name.padEnd(22)} ${d.id}`); (S.subaccounts || []).filter(s => s.dir === d.id).forEach(s => lines.push(`│  └─ subaccount   ${s.name.padEnd(22)} ${s.saId}`)); });
          (S.subaccounts || []).filter(s => !s.dir).forEach(s => lines.push(`├─ subaccount      ${s.name.padEnd(22)} ${s.saId}`)); out(lines.join('\n')); emit('btp', { op: 'hierarchy' }); }
        return ok(); }
      case 'list accounts/entitlement': { const sa = curSa(); const ents = sa ? sa.ents : (S.ga.ents || []); out(`Showing entitlements for ${sa ? 'subaccount ' + sa.saId : 'global account ' + S.ga.name}:\n\n` + pad([['service name:', 'service plan:', 'quota:'], ...ents.map(e => [e.svc, e.plan, e.qty == null ? 'unlimited' : e.qty])])); return ok(); }
      case 'list accounts/subscription': { const sa = needSa(); if (!sa) return; out(`Getting all subscriptions in subaccount ${sa.saId}...\n\n` + pad([['application:', 'plan:', 'state:'], ...(sa.subs || []).map(s => [s.svc, s.plan || 'default', s.status === 'Subscribed' ? 'SUBSCRIBED' : 'NOT_SUBSCRIBED'])])); return ok(); }
      case 'list services/offering': { const sa = needSa(); if (!sa) return; const offs = [...new Set(sa.ents.map(e => e.svc))]; out(pad([['name:', 'description:'], ...offs.map(s => [s, ((typeof CATALOG !== 'undefined' && CATALOG.find(x => x.tech === s)) || {}).name || ''])])); return ok(); }
      case 'list security/role': { const sa = needSa(); if (!sa) return; emit('btp', { op: 'list-role', sa: sa.name }); out(`Showing roles for subaccount ${sa.saId}:\n\n` + pad([['role name:', 'role template name:', 'application id:', 'description:'], ...roleList(sa).map(r => [r.name, r.tmpl, r.app, r.desc || ''])])); return ok(); }
      case 'list security/role-collection': { const sa = needSa(); if (!sa) return; out(`Showing role collections for subaccount ${sa.saId}:\n\n` + pad([['name:', 'description:', 'read-only:'], ...(sa.rcs || []).map(r => [r.name, r.desc || '', r.ro ? 'true' : 'false'])])); return ok(); }
      case 'get security/role-collection': { const sa = needSa(); if (!sa) return; const rc = (sa.rcs || []).find(r => r.name === rest[0]); if (!rc) return fail(`Role collection '${rest[0]}' not found.`);
        out(pad([['name:', rc.name], ['description:', rc.desc || ''], ['read-only:', rc.ro ? 'true' : 'false']]) + '\n\nroles:\n' + pad([['role name:', 'role template name:', 'application id:'], ...rc.roles.map(n => { const r = roleList(sa).find(x => x.name === n) || {}; return [n, r.tmpl || '', r.app || '']; })])); return ok(); }
      case 'create security/role-collection': { const sa = needSa(); if (!sa) return; const n = rest[0]; if (!n || n.startsWith('--')) return fail('Missing parameter: NAME.'); sa.rcs = sa.rcs || [];
        if (sa.rcs.some(r => r.name === n)) return fail(`Role collection '${n}' already exists.`); const d = flag(rest, '--description'); sa.rcs.push({ name: n, desc: d === true ? '' : (d || ''), roles: [], groups: [] }); save(); emit('btp', { op: 'create-rc', sa: sa.name, rc: n });
        out(`Creating role collection '${n}' in subaccount ${sa.saId}...`); return ok(); }
      case 'delete security/role-collection': { const sa = needSa(); if (!sa) return; const rc = (sa.rcs || []).find(r => r.name === rest[0]); if (!rc) return fail(`Role collection '${rest[0]}' not found.`); if (!a.includes('--confirm')) return fail('Deleting a role collection cannot be undone. Add --confirm.');
        sa.rcs = sa.rcs.filter(r => r !== rc); sa.users.forEach(u => { u.rcs = u.rcs.filter(r => r !== rc.name); }); save(); out(`Deleting role collection '${rc.name}'...`); return ok(); }
      case 'add security/role': case 'remove security/role': { const sa = needSa(); if (!sa) return; const n = rest[0]; const rcn = flag(rest, '--to-role-collection', '--from-role-collection'); const app = flag(rest, '--of-app'); const tmpl = flag(rest, '--of-role-template');
        const rc = (sa.rcs || []).find(r => r.name === rcn); if (!rc) return fail(`Role collection '${rcn}' not found.`);
        if (action === 'remove') { rc.roles = rc.roles.filter(r => r !== n); save(); out(`Removing role '${n}' from role collection '${rcn}'...`); return ok(); }
        if (!app || !tmpl || app === true || tmpl === true) return fail('Missing parameters: --of-app and --of-role-template are required. Get both from btp list security/role.');
        const r = roleList(sa).find(x => x.name === n && x.app === app && x.tmpl === tmpl); if (!r) return fail(`Role '${n}' with role template '${tmpl}' of application '${app}' not found in subaccount ${sa.saId}.`);
        if (!rc.roles.includes(n)) rc.roles.push(n); save(); emit('btp', { op: 'add-role', sa: sa.name, rc: rcn, role: n, app });
        out(`Adding role '${n}' to role collection '${rcn}'...`); return ok(); }
      case 'assign security/role-collection': case 'unassign security/role-collection': { const sa = needSa(); if (!sa) return; const rcn = rest[0]; const user = flag(rest, '--to-user', '--from-user'); const idpO = flag(rest, '--of-idp');
        const rc = (sa.rcs || []).find(r => r.name === rcn); if (!rc) return fail(`Role collection '${rcn}' not found.`); if (!user || user === true) return fail('Missing parameter --to-user.');
        const origin = idpO && idpO !== true ? idpO : 'sap.default'; const tr = trustList(sa).find(x => x.origin === origin); if (!tr) return fail(`Identity provider with origin '${origin}' not found in subaccount ${sa.saId}. Use btp list security/trust.`);
        let u = sa.users.find(x => x.email.toLowerCase() === user.toLowerCase() && (x.origin || 'sap.default') === origin);
        if (action === 'unassign') { if (u) u.rcs = u.rcs.filter(r => r !== rcn); save(); out(`Unassigning role collection '${rcn}' from user '${user}'...`); return ok(); }
        const created = !u; if (!u) { if (flag(rest, '--create-user-if-missing') === 'false') return fail(`User '${user}' not found for identity provider '${origin}'.`); u = { email: user, mail: user, idp: tr.name, origin, rcs: [], created: now(), shadow: true }; sa.users.push(u); }
        if (!u.rcs.includes(rcn)) u.rcs.push(rcn); save(); emit('btp', { op: 'assign-rc', sa: sa.name, rc: rcn, user, origin, created });
        out(`Assigning role collection '${rcn}' to user '${user}'${origin !== 'sap.default' ? ` of identity provider '${origin}'` : ''}...${created ? `\nUser '${user}' did not exist in subaccount ${sa.saId} and was created.` : ''}`); return ok(); }
      case 'get security/user': case 'list security/user': { const sa = needSa(); if (!sa) return; const idpO = flag(rest, '--of-idp'); const origin = idpO && idpO !== true ? idpO : 'sap.default';
        if (action === 'list') { out(pad([['user name:', 'origin:'], ...sa.users.map(u => [u.email, u.origin || 'sap.default'])])); return ok(); }
        const u = sa.users.find(x => x.email.toLowerCase() === String(rest[0] || '').toLowerCase() && (x.origin || 'sap.default') === origin); if (!u) return fail(`User '${rest[0]}' not found for identity provider '${origin}'.`);
        emit('btp', { op: 'get-user', sa: sa.name, user: u.email, origin });
        out(pad([['user name:', u.email], ['e-mail:', u.mail || u.email], ['origin:', origin], ['user id:', u.uid || (u.uid = guid())], ['verified:', 'false']]) + `\n\nrole collections:\n${u.rcs.map(r => '  ' + r).join('\n') || '  (none)'}`); save(); return ok(); }
      case 'list security/available-idp': { const sa = curSa(); emit('btp', { op: 'available-idp' }); out(pad([['tenant:', 'type:', 'region:'], ...tenants().map(h => [h, 'SAP Cloud Identity Services', sa ? sa.region : 'eu10'])])); return ok(); }
      case 'list security/trust': { const sa = needSa(); if (!sa) return; out(pad([['origin:', 'name:', 'status:', 'protocol:', 'available for user logon:', 'create shadow users:'], ...trustList(sa).map(x => [x.origin, x.name, x.status.toLowerCase(), x.protocol, String(!!x.logon), String(!!x.shadow)])])); return ok(); }
      case 'get security/trust': { const sa = needSa(); if (!sa) return; const x = trustList(sa).find(y => y.origin === rest[0]); if (!x) return fail(`Trust configuration with origin '${rest[0]}' not found.`); out(pad([['origin:', x.origin], ['name:', x.name], ['description:', x.desc || ''], ['identity provider:', x.tenant || 'SAP ID service'], ['status:', x.status.toLowerCase()], ['protocol:', x.protocol], ['link text:', x.link || ''], ['available for user logon:', String(!!x.logon)], ['create shadow users:', String(!!x.shadow)]])); return ok(); }
      case 'create security/trust': { const sa = needSa(); if (!sa) return; const idp = flag(rest, '--idp'); if (!idp || idp === true) return fail('Missing parameter --idp. Use btp list security/available-idp.');
        if (!tenants().includes(idp)) return fail(`Identity provider '${idp}' is not available. btp list security/available-idp shows the SAP Cloud Identity Services tenants of your customer ID.`);
        const list = trustList(sa); if (list.some(x => x.tenant === idp)) return fail(`A trust configuration to ${idp} already exists in subaccount ${sa.saId}.`);
        const used = new Set(list.map(x => x.origin)); const origin = used.has('sap.custom') ? `${sa.subdomain.replace(/[^a-z0-9-]/gi, '')}-ias` : 'sap.custom';
        const nm = flag(rest, '--name'); const d = flag(rest, '--description'); const lt = flag(rest, '--link-text'); const logon = flag(rest, '--available-for-user-logon'); const shadow = flag(rest, '--auto-create-shadow-users');
        const tr = { name: nm && nm !== true ? nm : idp, desc: d && d !== true ? d : '', origin, protocol: 'OpenID Connect', status: 'Active', logon: logon !== 'false', shadow: shadow !== 'false', cli: false, link: lt && lt !== true ? lt : '', tenant: idp, domain: idp, created: Date.now() };
        sa.trust.push(tr); save(); emit('btp', { op: 'create-trust', sa: sa.name, idp, origin, name: tr.name });
        out(`Creating trust configuration to identity provider '${idp}' in subaccount ${sa.saId}...\n\n` + pad([['origin:', origin], ['name:', tr.name], ['status:', 'active'], ['protocol:', 'OpenID Connect']])); return ok(); }
      case 'delete security/trust': { const sa = needSa(); if (!sa) return; const x = trustList(sa).find(y => y.origin === rest[0]); if (!x) return fail(`Trust configuration with origin '${rest[0]}' not found.`); if (x.origin === 'sap.default') return fail('The default identity provider cannot be deleted.');
        sa.trust = sa.trust.filter(y => y !== x); sa.users = sa.users.filter(u => (u.origin || 'sap.default') !== x.origin); save(); emit('btp', { op: 'delete-trust', sa: sa.name, origin: x.origin }); out(`Deleting trust configuration '${x.origin}'. Users of this identity provider were removed from subaccount ${sa.saId}.`); return ok(); }
      default: return fail(`Unknown command '${key.trim()}'. Use 'btp help' to see the available commands.`);
    }
  }
  BAS.extCmd = BAS.extCmd || {};
  BAS.extCmd.btp = cmd;
})();
