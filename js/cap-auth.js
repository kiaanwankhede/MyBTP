/* Users, roles and tokens of CAP apps in MyBTP.
   - Local servers (cds watch): auth strategy mocked (default), basic or dummy with the predefined mock users and the
     users of cds.requires.auth.users; Basic credentials of a request; with an XSUAA binding in profile hybrid: JWTs.
   - Checks of @requires, @restrict (grant, to, where), @readonly and @insertonly: 401 without a sign-in, 403 without the role.
   - XSUAA: security descriptor from the CDS model (cds compile --to xsuaa), instances with scopes, role templates and
     role collections, service keys, and the /oauth/token endpoint (client credentials and password grant).
   Sources: capire (Authorization, Authentication, CAP Users, Node.js Authentication, Deploy to Cloud Foundry), SAP Help
   SAP Authorization and Trust Management Service (Application Security Descriptor, scopes and role templates). */
'use strict';
(function () {
  const CAP = window.CAP;
  const list = v => v === undefined || v === null ? [] : [].concat(v).map(x => CAP.annoText(x)).filter(Boolean);

  /* ---------- users ---------- */
  class User {
    constructor(u) { const x = typeof u === 'string' ? { id: u } : u || {}; this.id = x.id || 'anonymous'; this.tenant = x.tenant; this.attr = x.attr || {}; this.roles = Array.isArray(x.roles) ? Object.fromEntries(x.roles.map(r => [r, 1])) : Object.assign({}, x.roles); if (x.all) Object.defineProperty(this, '_all', { value: true }); }
    is(role) { if (this._all || role === 'any') return true; if (role === 'authenticated-user' || role === 'identified-user') return this.id !== 'anonymous'; return !!this.roles[role]; }
    has(role) { return this.is(role); }
  }
  User.Anonymous = class extends User { constructor() { super({}); } }; User.Privileged = class extends User { constructor() { super({ id: 'privileged', all: true }); } };
  User.anonymous = new User.Anonymous(); User.privileged = new User.Privileged(); User.default = User.Anonymous;
  CAP.User = User;
  const DEFAULT_USERS = {
    alice: { tenant: 't1', roles: ['admin'] }, bob: { tenant: 't1', roles: ['cds.ExtensionDeveloper'] }, carol: { tenant: 't1', roles: ['admin', 'cds.ExtensionDeveloper', 'cds.UIFlexDeveloper'] },
    dave: { tenant: 't1', roles: ['admin'], features: [] }, erin: { tenant: 't2', roles: ['admin', 'cds.ExtensionDeveloper', 'cds.UIFlexDeveloper'] }, fred: { tenant: 't2', features: ['isbn'] }, me: { tenant: 't1', features: ['*'] },
    yves: { roles: ['internal-user'] }, '*': true };
  CAP.DEFAULT_USERS = DEFAULT_USERS;
  // your users win over the predefined ones; kind basic has only yours
  CAP.mockUsers = auth => Object.assign({}, (auth || {}).kind === 'basic' ? {} : DEFAULT_USERS, (auth || {}).users || {});
  // Basic credentials: Base64, or readable as in .http files: "alice:", "alice:secret", "alice secret"
  CAP.basic = h => {
    const v = (/^Basic\s+(.+)$/i.exec(String(h || '').trim()) || [])[1]; if (!v) return null; let t = v.trim();
    if (!t.includes(':') && /^[A-Za-z0-9+/]+=*$/.test(t)) { try { const d = decodeURIComponent(escape(atob(t))); if (/^[\x20-\x7e\u00a0-\uffff]*:/.test(d)) t = d; } catch (e) { /* not Base64: a plain user name */ } }
    const m = /^([^:\s]*)(?:[:\s]([\s\S]*))?$/.exec(t); return m ? { user: m[1], password: m[2] || '' } : null;
  };
  // who sends this request? { user } or { st: 401 } when the credentials are wrong
  CAP.login = (srv, headers) => {
    const h = String((headers || {}).authorization || ''); const kind = srv.authKind || 'none';
    if (kind === 'none') return { user: User.anonymous }; if (kind === 'dummy') return { user: User.privileged };
    if (kind === 'mocked' || kind === 'basic') {
      const c = CAP.basic(h); if (!c || !c.user) return { user: User.anonymous };
      const all = CAP.mockUsers(((srv.conf || {}).requires || {}).auth); const u = Object.prototype.hasOwnProperty.call(all, c.user) && c.user !== '*' ? all[c.user] : all['*'];
      if (!u || (u.password && String(u.password) !== c.password)) return { st: 401 };
      return { user: new User({ id: c.user, roles: u.roles || [], attr: u.attr || {}, tenant: u.tenant }) };
    }
    const tk = (/^Bearer\s+(\S+)/i.exec(h) || [])[1]; if (!tk) return { user: User.anonymous };
    const t = window.XSUAA && XSUAA.verify(tk, srv.xsuaa); return t ? { user: new User({ id: t.user, roles: t.roles, attr: t.attr }), token: t } : { st: 401 };
  };

  /* ---------- conditions of @restrict.where ---------- */
  // CDS conditions on one row: = == <> != < > <= >= like in, between, is null, and / or / not, brackets, + - * / ||, $user, $user.<attribute>, $now and CAP's portable functions,
  // with "at" (CAP.follow) also paths along associations (employee.manager.email) and exists items[quantity > 5]
  const FUN = { length: v => (v === null ? null : String(v).length), trim: v => (v === null ? null : String(v).trim()), lower: v => (v === null ? null : String(v).toLowerCase()), tolower: v => (v === null ? null : String(v).toLowerCase()), upper: v => (v === null ? null : String(v).toUpperCase()), toupper: v => (v === null ? null : String(v).toUpperCase()), abs: v => (v === null ? null : Math.abs(v)), coalesce: (...l) => l.find(x => x !== null) ?? null };
  const known = f => (...l) => (l.includes(null) || l.includes(undefined) ? null : f(...l)), text = f => known((...l) => f(...l.map(String))), num = f => known(v => f(Number(v)));
  const day = v => new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? `${v}T00:00:00Z` : v), part = f => text(v => { const d = day(v); return isNaN(d) ? null : f(d); }), clock = v => (/^\d\d:\d\d/.test(v) ? `1970-01-01T${v}Z` : v);
  // whole months from a to b: the 31st is no month after the 30th
  const months = (a, b) => { const [x, y] = [day(a), day(b)], n = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth(), rest = d => d.getUTCDate() * 864e5 + d % 864e5; return n > 0 && rest(y) < rest(x) ? n - 1 : n < 0 && rest(y) > rest(x) ? n + 1 : n; };
  Object.assign(FUN, { concat: (...l) => l.map(v => (v === null ? '' : v)).join(''), contains: text((v, w) => v.includes(w)), startswith: text((v, w) => v.startsWith(w)), endswith: text((v, w) => v.endsWith(w)), indexof: text((v, w) => v.indexOf(w)),
    substring: known((v, from, n) => { const s = String(v), i = from < 0 ? Math.max(0, s.length + from) : from; return n === undefined ? s.slice(i) : s.slice(i, i + n); }), matchespattern: text((v, p) => { try { return new RegExp(p, 'u').test(v); } catch (e) { return false; } }),
    ceil: num(Math.ceil), ceiling: num(Math.ceil), floor: num(Math.floor), round: known((v, n = 0) => Math.round(v * 10 ** n) / 10 ** n), date: part(d => d.toISOString().slice(0, 10)), time: part(d => d.toISOString().slice(11, 19)), year: part(d => d.getUTCFullYear()), month: part(d => d.getUTCMonth() + 1), day: part(d => d.getUTCDate()),
    hour: text(v => day(clock(v)).getUTCHours()), minute: text(v => day(clock(v)).getUTCMinutes()), second: text(v => day(clock(v)).getUTCSeconds()), years_between: text((a, b) => Math.trunc(months(a, b) / 12)), months_between: text(months), days_between: text((a, b) => Math.trunc((day(b) - day(a)) / 864e5)), seconds_between: text((a, b) => Math.trunc((day(b) - day(a)) / 1e3)) });
  CAP.matches = (row, where, user, at) => {
    const T = (String(where || '').match(/'(?:[^']|'')*'|<=|>=|<>|!=|==|\|\||[=<>(),[\]+*/-]|\d+(?:\.\d+)?|[\w$.]+/g) || []); let i = 0; const NONE = {};
    const next = w => T[i] && T[i].toLowerCase() === w ? (i++, true) : false;
    // a value, also a calculated one: price * quantity - discount
    const calc = (f, signs, work) => () => { let l = f(); while (signs.includes(T[i])) { const s = T[i++], r = f(); l = l === NONE || r === NONE ? NONE : l === null || r === null ? null : work(s, l, r); } return l; };
    const val0 = () => { const t = T[i++]; if (t === undefined) return null; if (t === '-') { const v = val0(); return v === null || v === NONE ? v : -v; } if (t[0] === "'") return t.slice(1, -1).replace(/''/g, "'"); if (/^\d/.test(t)) return Number(t); if (/^(true|false|null)$/i.test(t)) return JSON.parse(t.toLowerCase());
      if (t === '$user' || t === '$user.id') return user.id; if (t.startsWith('$user.')) { const a = (user.attr || {})[t.slice(6)]; return a === undefined || a === null ? NONE : a; } if (t === '$now') return new Date().toISOString();
      if (T[i] === '(' && FUN[t.toLowerCase()]) { i++; const l = []; while (i < T.length && T[i] !== ')') { l.push(val()); next(','); } next(')'); return FUN[t.toLowerCase()](...l); }
      if (t === '(') { const v = val(); next(')'); return v; }
      const v = row[t] !== undefined ? row[t] : at ? at(t) : null; return v === undefined ? null : v; };
    const val = calc(calc(val0, ['*', '/'], (s, l, r) => (s === '*' ? l * r : l / r)), ['+', '-', '||'], (s, l, r) => (s === '||' ? `${l}${r}` : s === '+' ? Number(l) + Number(r) : l - r));
    const eq = (a, b) => [].concat(b).some(x => String(x) === String(a)) || (a === null && b === null);
    const atom = () => {
      if (next('not')) return !atom();
      // a bracket around a condition, or around a calculated value
      if (T[i] === '(') { let end = i, d = 0; do { d += T[end] === '(' ? 1 : T[end] === ')' ? -1 : 0; end++; } while (end < T.length && d); if (!/^(?:=|==|<>|!=|<|>|<=|>=|\+|-|\*|\/|\|\||like|in|is|between)$/i.test(T[end] || '')) { i++; const r = or(); next(')'); return r; } }
      if (next('exists')) { const l = at ? at.all(T[i]) : []; i++; if (!next('[')) return l.length > 0; const from = i; let end = i, d = 1; for (; end < T.length && d; end++) d += T[end] === '[' ? 1 : T[end] === ']' ? -1 : 0; const [row0, at0] = [row, at]; const yes = l.some(x => { row = x.row; at = x.at; i = from; return or(); }); row = row0; at = at0; i = end; return yes; }
      const l = val(); if (next('is')) { const n = next('not'); next('null'); return n ? l !== null : l === null; }
      const not = next('not'); if (next('between')) { const from = val(); next('and'); const to = val(); if ([l, from, to].includes(NONE)) return true; if ([l, from, to].includes(null)) return false; return not ? l < from || l > to : l >= from && l <= to; }
      if (next('in')) { const s = []; if (next('(')) { while (i < T.length && T[i] !== ')') { s.push(val()); next(','); } next(')'); } else s.push(val()); if (s.includes(NONE)) return true; const r = s.some(x => eq(l, x)); return not ? !r : r; }
      if (next('like')) { const p = String(val()); const r = new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i').test(String(l)); return not ? !r : r; }
      // a function that answers yes or no stands alone: startswith(name, 'A')
      if (T[i] === undefined || /^(?:and|or|\)|])$/i.test(T[i])) return l === true;
      const op = T[i++]; const r = val(); if (l === NONE || r === NONE) return true; // an attribute without a value means: not restricted
      return op === '=' || op === '==' ? (Array.isArray(l) ? eq(r, l) : eq(l, r)) : op === '<>' || op === '!=' ? !eq(l, r) : l === null || r === null ? false : op === '<' ? l < r : op === '>' ? l > r : op === '<=' ? l <= r : op === '>=' ? l >= r : false; };
    const and = () => { let r = atom(); while (next('and')) { const x = atom(); r = r && x; } return r; };
    const or = () => { let r = and(); while (next('or')) { const x = and(); r = r || x; } return r; };
    return T.length ? or() : true;
  };

  /* ---------- checks ---------- */
  const WRITE = ['CREATE', 'UPDATE', 'DELETE', 'UPSERT'];
  const deny = (user, roles, reason) => ({ st: user.id === 'anonymous' ? 401 : 403, roles, reason: reason || `User '${user.id}' is lacking required roles: [${roles}]` });
  // may this user do ev (READ, CREATE, …, or the name of an action) on something with the annotations a? null = yes; { where } = only on these rows
  CAP.check = (a, ev, user) => {
    if (!a) return null; const req = list(a.requires); if (req.length && !req.some(r => user.is(r))) return deny(user, req);
    if (a.restrict === undefined) return null;
    const G = [].concat(a.restrict || []).filter(g => g && typeof g === 'object').map(g => ({ grant: list(g.grant).length ? list(g.grant) : ['*'], to: list(g.to).length ? list(g.to) : ['any'], where: CAP.annoText(g.where) }));
    const mine = G.filter(g => g.grant.some(x => x === '*' || x === ev || (x === 'WRITE' && WRITE.includes(ev)))); const ok = mine.filter(g => g.to.some(r => user.is(r)));
    if (!ok.length) return deny(user, [...new Set(mine.flatMap(g => g.to))].filter(r => r !== 'any'), mine.length ? '' : `No @restrict grant of this definition allows ${ev}`);
    return ok.some(g => !g.where) ? null : { where: ok.map(g => `(${g.where})`).join(' or ') };
  };
  // services without @requires need a signed-in user in production; "any" opens them
  CAP.checkService = (srv, S2, user) => {
    const c = CAP.check({ requires: S2.a.requires, restrict: S2.a.restrict === undefined ? undefined : [].concat(S2.a.restrict).map(g => Object.assign({}, g, { grant: '*' })) }, '*', user); if (c && c.st) return c; const open = list(S2.a.requires).includes('any');
    return !open && !S2.a.requires && ['xsuaa', 'jwt', 'ias'].includes(srv.authKind) && (((srv.conf || {}).requires || {}).auth || {}).restrict_all_services !== false && user.id === 'anonymous' ? { st: 401, roles: ['authenticated-user'], reason: 'login required' } : null;
  };
  const RO = { CREATE: 1, UPDATE: 1, DELETE: 1 };
  CAP.checkEntity = (pe, ev, user, name) => {
    if (RO[ev] && pe.a.readonly !== undefined && pe.a.readonly !== false) return { st: 405, reason: `Entity "${name}" is read-only` };
    if (ev !== 'CREATE' && pe.a.insertonly !== undefined && pe.a.insertonly !== false) return { st: 405, reason: `Entity "${name}" is insert-only` };
    return CAP.check(pe.a, ev, user);
  };
  // the roles a model uses (without the pseudo roles), in the order of appearance, and the user attributes of the conditions
  const PSEUDO = ['any', 'authenticated-user', 'identified-user', 'system-user', 'internal-user'];
  CAP.rolesOf = M => {
    const roles = []; const attrs = {}; const add = r => { if (!PSEUDO.includes(r) && !roles.includes(r)) roles.push(r); };
    const walk = a => { list((a || {}).requires).forEach(add); [].concat((a || {}).restrict || []).forEach(g => { if (!g || typeof g !== 'object') return; const to = list(g.to); to.forEach(add); (CAP.annoText(g.where).match(/\$user\.\w+/g) || []).map(x => x.slice(6)).filter(x => x !== 'id').forEach(x => { attrs[x] = [...new Set([...(attrs[x] || []), ...to])]; }); }); };
    Object.values(M.services).forEach(s => { walk(s.a); Object.values(s.entities).forEach(e => { walk(e.a); Object.values(e.actions).forEach(o => walk(o.a)); }); Object.values(s.ops).forEach(o => walk(o.a)); });
    return { roles, attrs };
  };

  /* ---------- XSUAA ---------- */
  const X = window.XSUAA = {};
  // cds compile srv --to xsuaa
  X.fromModel = M => { const { roles, attrs } = CAP.rolesOf(M); return { scopes: roles.map(r => ({ name: `$XSAPPNAME.${r}`, description: r })), attributes: Object.keys(attrs).map(n => ({ name: n, description: n, valueType: 's', valueRequired: false })),
    'role-templates': roles.map(r => ({ name: r, description: 'generated', 'scope-references': [`$XSAPPNAME.${r}`], 'attribute-references': Object.keys(attrs).filter(n => attrs[n].includes(r)) })) }; };
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 899993; return h + 100000; };
  // the security descriptor of an instance: from cf deploy / create-service -c (inst.xs) or the JSON parameters of the cockpit
  X.descOf = i => { if (i.xs) return i.xs; let p = i.params; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } } return p && typeof p === 'object' && (p.scopes || p['role-templates'] || p.xsappname) ? X.normal(p, i) : null; };
  X.normal = (d, i) => ({ xsappname: d.xsappname || i.name, tenantMode: d['tenant-mode'] || 'dedicated', scopes: (d.scopes || []).map(s => ({ name: String(s.name), desc: s.description || '' })), attributes: (d.attributes || []).map(a => ({ name: a.name, type: a.valueType || 'string' })),
    tmpls: (d['role-templates'] || []).map(t => ({ name: t.name, desc: t.description || '', scopes: t['scope-references'] || [], attrs: (t['attribute-references'] || []).map(a => typeof a === 'string' ? a : a.name) })), authorities: d.authorities || [], rcs: (d['role-collections'] || []).map(r => ({ name: r.name, desc: r.description || '', tmpls: (r['role-template-references'] || []).map(x => String(x).split('.').pop()) })) });
  X.appId = i => { const d = X.descOf(i); return d ? `${d.xsappname}!${i.plan === 'broker' ? 'b' : 't'}${hash(i.id)}` : `${i.name}!t${(i.name.length * 31) % 900 + 100}`; };
  // role templates of an instance for Security › Roles
  X.templates = i => { const d = X.descOf(i); return d ? d.tmpls.map(t => ({ name: t.name, desc: t.desc, scopes: t.scopes, attrs: t.attrs.map(n => ({ name: n, type: 'string' })) })) : null; };
  // create or update: the scopes of the descriptor apply, its role collections are created in the subaccount
  X.apply = (sa, i, desc, vars) => {
    const v = vars || {}; const txt = JSON.stringify(desc).replace(/\$\{org\}/g, v.org || '').replace(/\$\{space\}/g, v.space || ''); const d = JSON.parse(txt);
    const miss = (d['role-templates'] || []).flatMap(t => (t['scope-references'] || []).filter(s => /^\$XSAPPNAME\./.test(s) && !(d.scopes || []).some(x => x.name === s)).map(s => `${s} (role template ${t.name})`));
    if (miss.length) throw new Error(`Error parsing xs-security.json data: Inconsistent xs-security.json: Referenced scope ${miss[0]} is not defined`);
    i.xs = X.normal(d, i); sa.rcs = sa.rcs || [];
    i.xs.rcs.forEach(r => { const ex = sa.rcs.find(x => x.name === r.name); if (ex) { r.tmpls.forEach(t => { if (!ex.roles.includes(t)) ex.roles.push(t); }); } else sa.rcs.push({ name: r.name, desc: r.desc, roles: r.tmpls.slice(), fromApp: i.name }); });
    return i.xs;
  };
  const b64 = n => Array.from({ length: n }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.random() * 64 | 0]).join('');
  X.key = (sa, i) => { const id = X.appId(i); const dom = `authentication.${sa.region}.hana.ondemand.com`; return { apiurl: `https://api.${dom}`, clientid: 'sb-' + id, clientsecret: b64(27) + '=', 'credential-type': 'binding-secret', identityzone: sa.subdomain, identityzoneid: sa.tenantId, sburl: `https://internal-xsuaa.${dom}`, serviceInstanceId: i.id, subaccountid: sa.tenantId, tenantid: sa.tenantId, tenantmode: (i.xs || {}).tenantMode || 'dedicated', uaadomain: dom, url: `https://${sa.subdomain}.${dom}`, verificationkey: `-----BEGIN PUBLIC KEY-----\n${b64(64)}\n-----END PUBLIC KEY-----`, xsappname: id, zoneid: sa.tenantId }; };
  // a person has one user record for each identity provider: the record for this origin key, or without one that of the default identity provider first
  X.originOf = (sa, u) => u.origin || ((sa.trust || []).find(t => t.name === u.idp) || {}).origin || 'sap.default';
  X.userOf = (sa, email, origin) => { const l = (sa.users || []).filter(x => x.email.toLowerCase() === String(email).toLowerCase()); return origin ? l.find(u => X.originOf(sa, u) === origin) : l.find(u => X.originOf(sa, u) === 'sap.default') || l[0]; };
  // the scopes a person has through role collections, and the attribute values of these roles
  X.grants = (sa, i, email, origin) => {
    const u = X.userOf(sa, email, origin); const id = X.appId(i); const out = { scopes: [], attr: {}, rcs: u ? u.rcs.slice() : [] }; if (!u || !window.Cockpit || !Cockpit.saRoleList) return out;
    const names = new Set(u.rcs.flatMap(n => (sa.rcs.find(r => r.name === n) || { roles: [] }).roles));
    Cockpit.saRoleList(sa).filter(r => r.app === id && names.has(r.name)).forEach(r => { (r.t.scopes || []).forEach(s => out.scopes.push(String(s).replace('$XSAPPNAME', id))); Object.entries(r.attrs || {}).forEach(([k, a]) => { if (a && a.vals && a.vals.length) out.attr[k] = [...new Set([...(out.attr[k] || []), ...a.vals])]; }); });
    out.scopes = [...new Set(out.scopes)]; return out;
  };
  const jwt = p => `eyJhbGciOiJSUzI1NiIsImprdSI6Imh0dHBzOi8v${b64(12)}IiwidHlwIjoiSldUIn0.${btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.${b64(43).replace(/[+/]/g, 'x')}`;
  const JSONH = { 'content-type': 'application/json' }; const refuse = (status, error, why) => ({ status, headers: JSONH, body: { error, error_description: why } });
  // the instance and its credentials that belong to a client ID and secret: { sa, i, k }, or null
  const clientOf = (cid, sec) => {
    let hit = null; S.subaccounts.forEach(sa => (sa.insts || []).forEach(i => (i.keys || []).map(k => k.json).concat((i.bindings || []).map(b => b.cred)).forEach(k => { if (k && k.clientid === cid && (k.clientsecret === sec || !k.clientsecret)) hit = hit || { sa, i, k }; })));
    if (!hit) { const apps = Object.values(BAS.store().cfApps).filter(a => a.vcap && a.vcap.xsuaa).map(a => ({ a, c: a.vcap.xsuaa[0].credentials })).find(x => x.c.clientid === cid && x.c.clientsecret === sec); if (apps) { const sa = S.subaccounts.find(x => x.id === apps.a.sa); const i = sa && sa.insts.find(x => x.name === apps.a.vcap.xsuaa[0].name); if (i) hit = { sa, i, k: apps.c }; } }
    return hit;
  };
  const ids = basic => { const [id, sec] = String(basic || '').split(/:(.*)/s); return [id, sec]; };
  // POST /oauth/token: form = the fields of the body, basic = "id:secret" of the Authorization header
  X.token = (form, basic) => {
    const [bid, bsec] = ids(basic); const hit = clientOf(bid || form.client_id || '', basic ? bsec : form.client_secret); const bad = refuse(401, 'unauthorized', 'Bad credentials'); const grant = form.grant_type || '';
    if (!hit) return bad; if (!grant) return refuse(400, 'invalid_request', 'Missing grant type'); if (!['client_credentials', 'password'].includes(grant)) return refuse(400, 'unsupported_grant_type', `Unsupported grant type: ${grant}`);
    if (grant === 'client_credentials') return issue(hit, grant);
    let origin = ''; try { origin = JSON.parse(form.login_hint || '{}').origin || ''; } catch (e) { return refuse(400, 'invalid_request', 'login_hint is not valid JSON'); } // which identity provider knows the person
    const u = X.userOf(hit.sa, form.username || '', origin); return u && form.password ? issue(hit, grant, u) : bad;
  };
  /* POST /oauth/token/alias/<alias> with the SAML assertion a = { issuer, cert, until, user, audience } that the Destination service of another
     subaccount signed. The subaccount of the address must trust this issuer: an active SAML trust configuration with its entity ID and
     its certificate. The person needs a user for that trust configuration, and its role collections decide on the scopes.
     samlUser finds the client, the trust configuration and the user (none for a new person), or answers with the refusal. */
  const samlUser = (a, url, basic) => {
    let u; try { u = new URL(url); } catch (e) { return { status: 0, error: `Invalid URL: ${url}` }; } const C = window.Cockpit; const sa = C.saOfUaa(u.host); if (!sa) return { status: 0, error: `getaddrinfo ENOTFOUND ${u.host}` };
    const al = /^\/oauth\/token\/alias\/([^/]+)\/?$/.exec(u.pathname); if (!al) return refuse(400, 'invalid_request', 'A SAML assertion needs the token address with the alias of the subaccount (/oauth/token/alias/...).');
    if (decodeURIComponent(al[1]) !== C.samlAlias(sa)) return refuse(404, 'not_found', `There is no token service with the alias ${decodeURIComponent(al[1])} at ${u.host}.`);
    const hit = clientOf(...ids(basic)); if (!hit || hit.sa !== sa) return refuse(401, 'unauthorized', 'Bad credentials');
    if (a.audience !== C.samlAlias(sa)) return refuse(401, 'unauthorized', `The assertion is meant for the audience ${a.audience || '(empty)'}, not for this subaccount.`);
    const all = C.trustList(sa).filter(t => t.saml && t.saml.entity === a.issuer); const t = all.find(x => x.status === 'Active') || all[0];
    if (!t) return refuse(401, 'unauthorized', `The issuer ${a.issuer} is not a trusted identity provider of this subaccount.`); if (t.status !== 'Active') return refuse(401, 'unauthorized', `The trust configuration ${t.name} is inactive.`);
    if (t.saml.cert !== a.cert) return refuse(401, 'unauthorized', `The signature of the assertion does not match the certificate in the trust configuration ${t.name}.`);
    if (a.until < Date.now()) return refuse(401, 'unauthorized', `The certificate in the trust configuration ${t.name} expired on ${new Date(a.until).toISOString().slice(0, 10)}.`);
    const who = X.userOf(sa, a.user, t.origin); return who || t.shadow ? { hit, t, who } : refuse(401, 'unauthorized', `${a.user} is not a user of the identity provider ${t.name}, and Create Shadow Users on User Logon is off.`);
  };
  X.saml = (a, url, basic) => {
    const r = samlUser(a, url, basic); if (!r.hit) return r; let who = r.who; if (!who) { who = { email: a.user, mail: a.user, idp: r.t.name, origin: r.t.origin, rcs: [], created: now() }; r.hit.sa.users.push(who); }
    return issue(r.hit, 'urn:ietf:params:oauth:grant-type:saml2-bearer', who);
  };
  // would there be a token, and with which roles? No token is issued and no user is created
  X.samlTest = (a, url, basic) => { const r = samlUser(a, url, basic); return r.hit ? { status: 200, roles: r.who ? X.grants(r.hit.sa, r.hit.i, r.who.email, r.t.origin).scopes.map(s => s.split('.').pop()) : [] } : r; };
  // the same question for a technical user: a client at the token service of an address
  X.clientTest = (url, basic) => {
    let host = ''; try { host = new URL(url).host; } catch (e) { return { status: 0, error: `Invalid URL: ${url}` }; } const sa = window.Cockpit.saOfUaa(host); if (!sa) return { status: 0, error: `getaddrinfo ENOTFOUND ${host}` };
    const hit = clientOf(...ids(basic)); return hit && hit.sa === sa ? { status: 200, roles: ['system-user', 'internal-user'] } : refuse(401, 'unauthorized', 'Bad credentials');
  };
  /* A token for a technical user, from the token service of any address: a client of a service instance asks its own subaccount, and other
     clients ask the server behind the address (subscriptions of the Developer Hub, SAP AI Core, practice systems). via: who asks */
  X.clientToken = (url, basic, via) => {
    const own = X.clientTest(url, basic); if (own.status === 200) return X.token({ grant_type: 'client_credentials' }, basic);
    const r = AIC.request({ method: 'POST', url, headers: { authorization: 'Basic ' + btoa(unescape(encodeURIComponent(basic))), 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials', via: via || 'destination' }); return r.status || !own.status ? r : own;
  };
  // the token of a signed-in person of subaccount `from`, exchanged for a token of another client: only the same subaccount knows the issuer
  X.exchange = (from, email, url, basic) => {
    const sa = window.Cockpit.saOfUaa((() => { try { return new URL(url).host; } catch (e) { return ''; } })()); if (!sa) return { status: 0, error: `getaddrinfo ENOTFOUND ${url}` };
    const hit = clientOf(...ids(basic)); if (!hit || hit.sa !== sa) return refuse(401, 'unauthorized', 'Bad credentials'); if (sa !== from) return refuse(401, 'invalid_token', `The token of the person was issued in the subaccount ${from.name}. The token service of ${sa.name} does not accept this issuer.`);
    const u = X.userOf(sa, email); return u ? issue(hit, 'urn:ietf:params:oauth:grant-type:jwt-bearer', u) : refuse(401, 'invalid_token', `${email} is not a user of the subaccount.`);
  };
  // the access token of a client, and with the user record u for this person
  function issue(hit, grant, u) {
    const { sa, i } = hit; const id = X.appId(i); const who = u ? u.email : ''; const origin = u ? X.originOf(sa, u) : ''; let scopes = ['uaa.resource']; let attr = {}; let rcs = [];
    if (u) { const g = X.grants(sa, i, who, origin); scopes = ['openid', ...g.scopes]; attr = g.attr; rcs = g.rcs; } else ((X.descOf(i) || {}).authorities || []).forEach(a => scopes.push(String(a).replace('$XSAPPNAME', id)));
    const now0 = Math.floor(Date.now() / 1000); const jti = guid().replace(/-/g, '');
    const p = { jti, ext_attr: { enhancer: 'XSUAA', subaccountid: sa.tenantId, zdn: sa.subdomain, serviceinstanceid: i.id } }; if (who) Object.assign(p, { 'xs.system.attributes': { 'xs.saml.groups': [], 'xs.rolecollections': rcs }, given_name: who.split('@')[0], family_name: who.split('@')[1], 'xs.user.attributes': attr });
    Object.assign(p, { sub: who ? guid() : 'sb-' + id, scope: scopes, client_id: 'sb-' + id, cid: 'sb-' + id, azp: 'sb-' + id, grant_type: grant }, who ? { user_id: guid(), origin, user_name: who, email: u.mail || who } : {}, { iat: now0, exp: now0 + 43199, iss: `${hit.k.url}/oauth/token`, zid: sa.tenantId, aud: ['uaa', 'sb-' + id, id] });
    const tok = jwt(p); const st = BAS.store(); Object.keys(st.tokens).forEach(t => { if (st.tokens[t].exp < Date.now()) delete st.tokens[t]; }); const keep = Object.keys(st.tokens); keep.slice(0, Math.max(0, keep.length - 40)).forEach(t => { delete st.tokens[t]; });
    st.tokens[tok] = { app: i.name, sa: sa.id, exp: Date.now() + 43199000, cid: 'sb-' + id, user: who, scopes, attr }; save();
    if (window.PR) PR.emit('xs-token', { inst: i.name, sa: sa.name, grant: grant.split(':').pop(), user: who, origin, scopes: scopes.map(s => s.split('.').pop()) });
    return { status: 200, headers: { 'content-type': 'application/json;charset=UTF-8' }, body: Object.assign({ access_token: tok, token_type: 'bearer' }, who ? { refresh_token: b64(32).replace(/[+/]/g, 'x') + '-r' } : {}, { expires_in: 43199, scope: scopes.join(' '), jti }) };
  }
  // a token of this account that is valid for the bound instance: the scopes without the prefix are the CAP roles
  X.verify = (tok, bound) => {
    const t = BAS.store().tokens[tok]; if (!t || t.exp < Date.now()) return null; if (bound && t.app !== bound) return null; const scopes = t.scopes || []; const user = t.user || '';
    return { user: user || 'system', roles: scopes.map(s => s.replace(/^.*?![tb]\d+\./, '')).filter(s => !/^(openid|uaa\.resource)$/.test(s)).concat(user ? [] : ['system-user', 'internal-user']), attr: t.attr || {}, tech: !user };
  };
})();
