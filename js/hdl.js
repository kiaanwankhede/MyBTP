/* SAP HANA Cloud, data lake: the Files component (S.hana.hdl), shown in SAP HANA Cloud Central next to the databases.
   - an instance holds files, roles (privileges), trusts (certificate authorities), authorizations (subject patterns with a rank),
     access policies, the snapshot retention time and single sign-on. hana-hcc.js shows HDL.details, HDL.menu, HDL.managePage (Manage
     Configuration), HDL.app (the Data Lake Files app) and HDL.create.
   - a client shows a certificate: its authority must be a trust, its subject (RFC 2253) must match the pattern of an authorization
     and the role must hold the privilege. SAP AI Core reads with two certificates for each resource group (HDL.subjects).
   Sources: SAP Help on data lake Files (authorizations, supported patterns, roles, trusts, access policies, single sign-on) and on SAP
   HANA Cloud Central, pictures of SAP's tutorials on tabular AI orchestration and on hdlfscli. Guesses are listed in GUESSES.md. */
'use strict';
(function () {
  const HDL = window.HDL = window.HDL || {};
  const LAND = 'prod-eu10.hanacloud.ondemand.com'; const DAY = 864e5;
  const CARS_PATH = HDL.CARS_PATH = '/github-pipeline/used-cars-1m.csv';
  const I = (n, c = '') => `<ui5-icon name="${n}" class="${c}"></ui5-icon>`;
  const B = (label, fn, design = 'Transparent', extra = '') => `<ui5-button design="${design}" ${extra} data-cb="${cb(fn)}">${label}</ui5-button>`;
  const emit = (e, d) => { if (window.PR) PR.emit(e, d); };
  const H = (...p) => '#/hana-cloud/' + p.map(encodeURIComponent).join('/');
  const copyOf = o => JSON.parse(JSON.stringify(o));

  /* ================= instances ================= */
  const PRIV = HDL.PRIV = ['browse', 'open', 'create', 'append', 'rename', 'delete', 'restore', 'impersonate', 'authorize'];
  const BASE = { user: PRIV.slice(0, 6), admin: PRIV.slice() };
  const roles = () => Object.keys(BASE).map(name => ({ name, privileges: BASE[name].slice() }));
  const SSO_CN = 'CN=hdlfs-admin';
  const home = () => S.subaccounts.find(x => x.id === 'sa-ai') || S.subaccounts[0];
  const ssoAuth = () => ({ pattern: SSO_CN, roles: ['admin'], rank: 1, trustBindings: [] });
  const ssoPolicy = i => ({ name: `sso-hana-cloud-central-${i.id.slice(0, 8)}`, type: 'allow', auto: true, privileges: PRIV.slice(0, 7), subjects: [`jwt:iss:https://${(S.subaccounts.find(x => x.id === i.sa) || home()).subdomain}.authentication.eu10.hana.ondemand.com:claim:origin:sap.default`], resources: ['*'], constraints: [], created: now() });
  const blank = o => Object.assign({ kind: 'hdlf', v2: true, desc: '', type: 'Data Lake', state: 'Running', az: 'eu10-1', trusts: [{ alias: 'sap-cloud-root-ca', subject: 'CN=SAP Cloud Root CA,O=SAP SE,L=Walldorf,C=DE', groups: [], added: o.created }], roles: roles(), auths: [], policies: [], retention: 15, sso: false, allow: 'all', ips: '', files: {}, old: [] }, o);
  // instances saved by older versions had glob patterns for another subject of the resource groups: whoever was authorized stays so
  function upgrade(i) {
    const tidy = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).join(', ');
    const tenant = ((S.ai && S.ai.connections || [])[0] || {}).tenantId || 'b7c4e2f0-acme-learning';
    const fits0 = (p, rg) => new RegExp('^' + tidy(p).split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i').test(`CN=${rg}, OU=${tenant}, OU=SAP AI Core, O=SAP SE, L=Walldorf, C=DE`);
    const old = i.auths || []; const rgs = [...new Set(((S.ai || {}).rgs || []).map(r => r.id).concat('default'))];
    const b = blank({ id: i.id, created: i.created }); Object.keys(b).forEach(k => { if (i[k] === undefined) i[k] = b[k]; });
    i.v2 = true; delete i.ver; delete i.storage; i.type = b.type; i.trusts = b.trusts; i.sso = true; i.policies = [Object.assign(ssoPolicy(i), { created: i.created })]; i.auths = [ssoAuth()];
    old.forEach(a => { const hit = rgs.filter(rg => fits0(a.pattern, rg)); const ps = hit.length ? hit.flatMap(rg => Object.values(HDL.subjects(rg))) : [a.pattern]; ps.forEach(p => { if (!i.auths.some(x => x.pattern === p)) i.auths.push({ pattern: p, roles: (a.roles || ['user']).slice(), rank: a.rank || 1, trustBindings: [] }); }); });
  }
  HDL.ensure = () => {
    if (typeof HC === 'undefined') return [];
    const H0 = HC.ensure(); if (!H0.hdl) H0.hdl = [];
    if (!H0.hdlSeeded) { H0.hdlSeeded = true; const sa = S.subaccounts.find(x => x.id === 'sa-ai');
      if (sa) { const created = new Date(Date.now() - 6 * DAY).toISOString(); const i = blank({ id: '5c1f7a2e-9d3b-4e8a-b6f0-' + '7e2d4c9a1b38', name: 'genai-practice-hdl', desc: 'Data lake Files for tabular AI practice', sa: sa.id, created, sso: true, files: { [CARS_PATH]: { size: 78949269, src: 'cars', modified: created } } });
        i.policies.push(Object.assign(ssoPolicy(i), { created: i.created })); i.auths.push(ssoAuth()); H0.hdl.push(i); toCockpit(i); } }
    H0.hdl.filter(i => !i.v2).forEach(upgrade);
    return H0.hdl;
  };
  const toCockpit = i => { const sa = S.subaccounts.find(x => x.id === i.sa); if (sa && !sa.insts.some(x => x.id === i.id)) sa.insts.push({ id: i.id, name: i.name, svc: 'hana-cloud', plan: 'relational-data-lake', env: 'Other', space: '', status: 'Created', created: i.created, keys: [], bindings: [] }); };
  HDL.inst = id => HDL.ensure().find(i => i.id === id || i.name === id);
  HDL.host = i => `${i.id}.files.hdl.${LAND}`;
  HDL.byHost = h => HDL.ensure().find(i => HDL.host(i) === String(h || '').trim().toLowerCase());

  /* ================= who may do what ================= */
  // the certificates SAP AI Core reads with: one of its SAP HANA (virtual tables), one of the service itself; each resource group has its own
  const mix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  const hex = (seed, n) => { let s = ''; for (let k = 0; s.length < n; k++) s += mix(RPT.fnv(`${seed}#${k}`)).toString(16).padStart(8, '0'); return s.slice(0, n); };
  const uuid = HDL.uuid = seed => hex(seed, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  HDL.subjects = rg => { const t = home().tenantId; const tail = 'OU=Prod,OU=SAP Cloud Platform Clients,O=SAP SE,C=DE';
    return { hana: `CN=HANA_${uuid(`hana|${t}|${rg}`)},L=hana-cloud-eu10,OU=${uuid('hana-cloud')},${tail}`, aicore: `CN=${hex(`aicore|${t}|${rg}`, 40)},L=ai-core-eu10,OU=${t},${tail}` }; };
  // a pattern is an exact string or a regular expression for the whole subject; JavaScript has no atomic groups, a plain group matches the same
  const rxOf = p => { try { return new RegExp('^(?:' + String(p).replace(/\(\?>/g, '(?:') + ')$'); } catch (e) { return null; } };
  const fits = (p, dn) => p === dn || !!(rxOf(p) && rxOf(p).test(dn));
  const inTrust = (i, alias) => { const t = i.trusts.find(x => x.alias === alias); return t ? [t.alias].concat(t.groups || []) : []; };
  // the first match in the order of the ranks decides
  HDL.authOf = (i, dn, trust) => i.auths.slice().sort((a, b) => a.rank - b.rank).find(a => fits(a.pattern, dn) && (!a.trustBindings.length || inTrust(i, trust).some(g => a.trustBindings.includes(g))));
  /* the privileges of a client for a path: those of its roles, changed by the access policies that name it. who: {dn, trust, jwt}.
     Allow policies replace the privileges (the longest path wins, then a certificate, a user, a role); deny policies always take away. */
  function privs(i, who, path) {
    const a = HDL.authOf(i, who.dn, who.trust); if (!a) return null;
    const set = new Set(a.roles.flatMap(r => (i.roles.find(x => x.name === r) || { privileges: [] }).privileges)); const cn = (/(?:^|,)CN=((?:\\.|[^,\\])*)/.exec(who.dn) || [])[1] || '';
    const sub = s => s === `x509:${who.dn}` && !who.jwt ? 3 : s === 'user:*' || s === `user:${cn}` || s === 'user:%USER%' ? (s === 'user:*' ? 0.5 : 2) : a.roles.some(r => s === `role:${r}`) || s === 'role:%ROLE%' || s === 'role:*' ? 1 : /^jwt:/.test(s) && who.jwt ? 3 : 0;
    const res = r => { if (r === '*') return 1; const p = r.replace(/^path:/, '').replace('%USER%', cn); return path === p || path.startsWith(p.replace(/\/$/, '') + '/') ? 1 + p.length : 0; };
    const cons = c => { const v = c.context === 'x509:subject' ? (who.jwt ? null : who.dn) : c.context === 'x509:trustBinding' ? (inTrust(i, who.trust).includes(String((c.literal || {}).value)) ? String((c.literal || {}).value) : '') : null; if (v == null) return false; const w = String((c.literal || {}).value); return c.op === 'equals' ? v === w : c.op === 'notEquals' ? v !== w : c.op === 'match' ? fits(w, v) : c.op === 'notEmpty' ? !!v : false; };
    const act = i.policies.map(p => ({ p, s: Math.max(0, ...p.subjects.map(sub)), r: Math.max(0, ...p.resources.map(res)) })).filter(x => x.s && x.r && (x.p.constraints || []).every(cons));
    const allow = act.filter(x => x.p.type !== 'deny').sort((x, y) => y.r - x.r || y.s - x.s);
    if (allow.length) { const keep = [...set].filter(x => x === 'impersonate' || x === 'authorize'); set.clear(); keep.forEach(x => set.add(x)); allow.filter(x => x.r === allow[0].r && x.s === allow[0].s).forEach(x => x.p.privileges.forEach(v => set.add(v))); }
    act.filter(x => x.p.type === 'deny').forEach(x => (x.p.privileges.length ? x.p.privileges : PRIV).forEach(v => set.delete(v)));
    return set;
  }
  HDL.privs = privs;
  // why SAP AI Core cannot read a path for a resource group: null, or the subject that is refused
  HDL.refused = (i, rg, path) => { const ca = i.trusts.find(t => /^CN=SAP Cloud Root CA,/.test(t.subject)); if (!ca) return { trust: true, dn: HDL.subjects(rg).hana }; const dn = Object.values(HDL.subjects(rg)).find(d => { const p = privs(i, { dn: d, trust: ca.alias }, path || '/'); return !p || !p.has('open') || !p.has('browse'); }); return dn ? { dn } : null; };
  HDL.allowed = (i, rg) => !HDL.refused(i, rg, '/');

  /* ================= certificates (X.509, PEM) ================= */
  const OID = { '2.5.4.3': 'CN', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.6': 'C', '2.5.4.9': 'STREET', '0.9.2342.19200300.100.1.25': 'DC', '0.9.2342.19200300.100.1.1': 'UID' };
  HDL.cert = pem => {
    const m = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/.exec(String(pem || '')); if (!m) return null;
    try {
      const b = Uint8Array.from(atob(m[1].replace(/\s+/g, '')), c => c.charCodeAt(0));
      const node = at => { let len = b[at + 1], h = 2; if (len & 128) { const n = len & 127; len = 0; for (let k = 0; k < n; k++) len = len * 256 + b[at + 2 + k]; h += n; } return { tag: b[at], from: at, start: at + h, end: at + h + len }; };
      const kids = n => { const l = []; for (let at = n.start; at < n.end;) { const k = node(at); l.push(k); at = k.end; } return l; };
      const oid = n => { const o = [Math.floor(b[n.start] / 40), b[n.start] % 40]; let v = 0; for (let k = n.start + 1; k < n.end; k++) { v = v * 128 + (b[k] & 127); if (!(b[k] & 128)) { o.push(v); v = 0; } } return o.join('.'); };
      const txt = n => new TextDecoder(n.tag === 30 ? 'utf-16be' : 'utf-8').decode(b.slice(n.start, n.end));
      const name = n => kids(n).map(s => { const [id, v] = kids(kids(s)[0]); const o = oid(id); return OID[o] ? [OID[o], txt(v)] : [o, '#' + [...b.slice(v.from, v.end)].map(x => x.toString(16).padStart(2, '0')).join(''), true]; });
      const dn = l => l.slice().reverse().map(([k, v, raw]) => `${k}=${raw ? v : v.replace(/([,+"\\<>;])/g, '\\$1').replace(/^([ #])/, '\\$1')}`).join(',');
      const f = kids(kids(node(0))[0]); const o = f[0].tag === 160 ? 1 : 0; const issuer = name(f[o + 2]), subject = name(f[o + 4]); if (!subject.length) return null;
      return { subject: dn(subject), issuer: dn(issuer), attrs: subject.map(([k, v]) => [k, v]), until: txt(kids(f[o + 3])[1]) };
    } catch (e) { return null; }
  };
  // own certificates to practise with (their private keys were thrown away): an authority and a client it signed
  const pem = b64 => `-----BEGIN CERTIFICATE-----\n${b64.match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
  HDL.SAMPLE = {
    ca: pem('MIICHDCCAcKgAwIBAgIUKL5SCydzRol2ndoi37rYs5y+d4owCgYIKoZIzj0EAwIwbDELMAkGA1UEBhMCREUxETAPBgNVBAcMCFdhbGxkb3JmMRYwFAYDVQQKDA1BY21lIExlYXJuaW5nMRIwEAYDVQQLDAlEYXRhIFRlYW0xHjAcBgNVBAMMFUFjbWUgTGVhcm5pbmcgRGF0YSBDQTAeFw0yNjEyMjMwNzE1NDJaFw00NjEyMTgwNzE1NDJaMGwxCzAJBgNVBAYTAkRFMREwDwYDVQQHDAhXYWxsZG9yZjEWMBQGA1UECgwNQWNtZSBMZWFybmluZzESMBAGA1UECwwJRGF0YSBUZWFtMR4wHAYDVQQDDBVBY21lIExlYXJuaW5nIERhdGEgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASxuvb0kGWhXt8YOEbr+MkPzK8XPGDTbO65XBF6zWwOSehgDV+3I0BLOPtUpSEv93iVaLYKfpcwxC5OkPZG36Mpo0IwQDAPBgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjAdBgNVHQ4EFgQUU1fFiEkWvbMhXWsFaaKHwCpySAcwCgYIKoZIzj0EAwIDSAAwRQIgXw85vWTeUHbE5EgvJiHI58mg4LAAgPhD8T9gJFD9gB4CIQDHGYQr8PkYLrPqERHrrmStsyNRO65mGWH/TmZcmBGxhA=='),
    client: pem('MIIByjCCAXECFD6SrTLmfZ86yGVNzX7VS/tTFUcBMAoGCCqGSM49BAMCMGwxCzAJBgNVBAYTAkRFMREwDwYDVQQHDAhXYWxsZG9yZjEWMBQGA1UECgwNQWNtZSBMZWFybmluZzESMBAGA1UECwwJRGF0YSBUZWFtMR4wHAYDVQQDDBVBY21lIExlYXJuaW5nIERhdGEgQ0EwHhcNMjYxMjIzMDcxNTQyWhcNNDYxMjE4MDcxNTQyWjBkMQswCQYDVQQGEwJERTERMA8GA1UEBwwIV2FsbGRvcmYxFjAUBgNVBAoMDUFjbWUgTGVhcm5pbmcxEjAQBgNVBAsMCURhdGEgVGVhbTEWMBQGA1UEAwwNZGF0YS1lbmdpbmVlcjBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABOL4X6uKmDBnf7ZHBNuwHfUw93Z54ZltQTk6hq0MVjUx1894BSjl2RvhdQAVzpB1/NDG9oBv7DhGQSglmZiaDKIwCgYIKoZIzj0EAwIDRwAwRAIgecNGMF6A3ZCBV+9F0qPDUk//Ewz3XKO6M8CSBz7saToCIDKEjLC7oXjyvORq/rHGXBuyOD88fNeLqhuxd0CyUcOH'),
  };

  /* ================= files ================= */
  HDL.clean = p => '/' + String(p || '').split('/').map(x => x.trim()).filter(x => x && x !== '.' && x !== '..').join('/');
  const OWN = 1048576; // greatest own file: everything is kept in the storage of the browser
  const fmtSize = HDL.size = n => n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? (n / 1e3).toFixed(1) + ' KB' : n + ' B';
  // the big practice files are not stored: src names the data they are made of
  /* the used cars of SAP's tutorial: 2,500 of the million rows are in js/tab-cars.js. So that a strategy has something to choose from,
     made-up offers of the same models (another year, price, mileage, mostly another city) fill the table up to 60,000 rows; the three
     cars that the tutorial asks for are in it a dozen times, all offered in Hyderabad. */
  let carTable = null; const OFFERS = 24;
  function cars() {
    if (carTable) return carTable; const D = TAB_CARS; const n = D.rows.length; const at = Object.fromEntries(D.cols.map((c, j) => [c, j])); const R = TABM.rng(400); const all = D.locs.reduce((s, l) => s + l[1], 0);
    const base = D.rows.map(r => D.cols.map((c, j) => D.dicts[c] ? D.dicts[c][r[j]] : r[j])); const city = () => { let w = R() * all; for (const [c, k] of D.locs) if ((w -= k) < 0) return c; return D.locs[0][0]; };
    const asked = [['Hyundai', 'EonERA PLUS', 330399, 2016], ['Maruti', 'Wagon R 1.0LXI', 350199, 2011], ['Maruti', 'Alto K10LXI', 229199, 2011]];
    const offer = (r, idx, exact) => { const o = r.slice(); o[at.idx] = idx; const dy = exact ? 0 : Math.floor(R() * 5) - 2; const y = Math.min(2021, Math.max(2005, r[at['Model Year']] + dy)); const age = Math.max(1, 2021 - y);
      if (!exact) { o[at['Model Year']] = y; o[at.Price] = Math.round(r[at.Price] * (1 + 0.06 * (y - r[at['Model Year']])) * (0.9 + 0.2 * R()) / 100) * 100 - 1; if (R() > 0.25) o[at.Location] = city(); }
      o[at['Driven (Kms)']] = Math.round(age * (4000 + 9000 * R())); o[at.Ownership] = 1 + Math.floor(R() * R() * 3); o[at['EMI (monthly)']] = Math.round(o[at.Price] / 44.95); return o; };
    const rows = [D.cols]; for (let s = 0; s < n; s++) for (let v = 0; v < OFFERS; v++) {
      const idx = 400 * s + (v ? s ? 16 * v : v + 1 : 1); const k = s % 208 === 0 && v && v < 4 ? asked[s ? v - 1 : v % 3] : null; // the first rows of the file, then every 208th block
      if (!v) rows.push(base[s]); else if (k && (s || v < 3)) rows.push(offer(D.cols.map(c => ({ 'Car Brand': k[0], Model: k[1], Price: k[2], 'Model Year': k[3], Location: 'Hyderabad', Fuel: 'Petrol', Gear: 'Manual' })[c]), idx, true)); else rows.push(offer(base[(s * 7 + v * 1013) % n], idx)); }
    return (carTable = rows);
  }
  HDL.text = f => f.src === 'cars' ? cars().map(r => r.join(',')).join('\n') + '\n' : f.src ? GLD.csv(f.src.slice(3)) : f.text;
  function csv(text, delim) {
    const rows = []; let row = [], v = '', q = false; const end = () => { row.push(v); v = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; };
    for (let k = 0; k < text.length; k++) { const c = text[k]; if (q) { if (c === '"') { if (text[k + 1] === '"') { v += c; k++; } else q = false; } else v += c; } else if (c === '"' && v === '') q = true; else if (c === delim) { row.push(v); v = ''; } else if (c === '\n') end(); else if (c !== '\r') v += c; }
    if (v !== '' || row.length) end(); return rows;
  }
  HDL.csv = csv;
  /* the table in a file: {names, cols {name: [values]}, n, total}; total is what the file claims to hold (the used cars are a part of it).
     Kept in memory, because the context of a prediction is chosen from it again and again. */
  const mem = new Map();
  // rows of a file, as lists (the first one may hold the column names) or as objects -> its table
  HDL.tableOf = (rows, noHead) => {
    if (!rows || !rows.length) return null;
    if (!Array.isArray(rows[0])) { const names = Object.keys(rows[0]); return { names, n: rows.length, cols: Object.fromEntries(names.map(k => [k, rows.map(r => r[k])])) }; }
    const names = noHead ? rows[0].map((_, k) => `C${k + 1}`) : rows[0].map(x => String(x).trim()); const body = noHead ? rows : rows.slice(1); return { names, n: body.length, cols: Object.fromEntries(names.map((k, j) => [k, body.map(r => r[j] === undefined ? '' : r[j])])) };
  };
  HDL.table = (i, path, o = {}) => {
    const f = i.files[path]; if (!f) return null; const key = [i.id, path, f.src || f.modified, o.delim, o.noHead].join('|'); if (mem.has(key)) return mem.get(key);
    const kind = /^gl:/.test(f.src || '') ? f.src.slice(3) : '';
    const t = kind ? { names: GLD.COLS.slice(), cols: GLD.table(kind), n: GLD.size(kind) } : HDL.tableOf(f.src === 'cars' ? cars() : f.b64 ? (/\.parquet$/i.test(path) ? PARQUET.rowsOf(f.b64) : null) : f.text != null ? csv(f.text, o.delim || ',') : null, o.noHead);
    if (!t) return null;
    t.total = f.src === 'cars' ? TAB_CARS.total : t.n; if (mem.size > 6) mem.delete(mem.keys().next().value); mem.set(key, t); return t;
  };
  // an old version of a file stays for the retention time; the browser has little room, so only the newest ones are kept
  function retire(i, path) { const f = i.files[path]; if (!f) return; i.old.unshift({ path, f, gone: now() }); let sum = 0; i.old = i.old.filter((o, k) => k < 20 && (sum += o.f.src ? 200 : o.f.size) < OWN && Date.parse(o.gone) > Date.now() - i.retention * DAY); delete i.files[path]; }
  HDL.put = (i, path, f) => { retire(i, path); i.files[path] = Object.assign({ modified: now() }, f); emit('hdl-upload', { inst: i.name, path, size: f.size, src: f.src || '' }); };
  // recognises the big practice file, everything else must be small enough
  function pack(name, bytes) {
    const text = /\.(parquet|xlsx|pdf|zip|png|jpe?g|gz|orc|avro)$/i.test(name) ? null : new TextDecoder().decode(bytes);
    if (text != null && bytes.length > 3e6) { const plain = text.replace(/\r\n/g, '\n'); if (plain.startsWith(GLD.COLS.join(',')) && plain === GLD.csv('history')) return { size: bytes.length, src: 'gl:history' }; }
    if (bytes.length > OWN) return { e: `This practice data lake keeps own files up to 1 MB (this one has ${fmtSize(bytes.length)}).` };
    if (text != null) return { size: bytes.length, text }; let s = ''; for (let k = 0; k < bytes.length; k += 32768) s += String.fromCharCode.apply(null, bytes.subarray(k, k + 32768)); return { size: bytes.length, b64: btoa(s) };
  }

  /* ================= SAP HANA Cloud Central: instance page, menu, single sign-on ================= */
  const kvp = (k, v) => `<div class="hc-kv"><span>${esc(k)}:</span><b>${v}</b></div>`;
  const cp = (text, tip) => B('', () => copy(text), 'Transparent', `icon="copy" tooltip="${tip}"`);
  const used = i => Object.values(i.files).reduce((a, f) => a + (f.size || 0), 0);
  // a change of the configuration takes a moment; states left over from a closed page end with the next look
  function update(i, msg, then) { i.state = 'Updating'; i.busy = Date.now() + 2500; commit(msg); setTimeout(() => settle(i, then), 2500); }
  function settle(i, then) { if (i.state !== 'Updating' && i.state !== 'Creating') return; i.state = 'Running'; delete i.busy; if (then) then(); commit(`${i.name} is running`); }
  const wake = i => { if (i.busy && i.busy < Date.now() - 1000) { i.state = 'Running'; delete i.busy; save(); } };
  const ready = i => i.state === 'Running' || (toast(`${i.name} is ${i.state.toLowerCase()}. Wait until the operation has finished.`), false);
  HDL.sso = (i, on) => { if (!ready(i)) return;
    confirmDlg(`${on ? 'Enable' : 'Disable'} Single Sign-On for Data Lake Files`, on ? `Users of SAP HANA Cloud Central can then open the files of <b>${esc(i.name)}</b> without a certificate. An access policy for tokens issued by SAP and an authorization for <span class="mono">${SSO_CN}</span> with the role admin are created. Keep both, single sign-on needs them.` : `<b>${esc(i.name)}</b> can then be opened only with a certificate. The access policy and the authorization of single sign-on are removed.`,
      () => { i.sso = on; i.auths = i.auths.filter(a => a.pattern !== SSO_CN); i.policies = i.policies.filter(p => !p.auto); if (on) { i.auths.push(ssoAuth()); i.policies.push(ssoPolicy(i)); } else if (conn(i) && conn(i).jwt) delete links()[i.id]; emit('hdl-sso', { inst: i.name, on }); update(i, `${on ? 'Enabling' : 'Disabling'} single sign-on`); }, on ? 'Enable' : 'Disable'); };
  HDL.config = i => ({ data: { fileContainer: { retentionDays: i.retention, authorizations: i.auths.map(a => Object.assign({ pattern: a.pattern, rank: a.rank, roles: a.roles }, a.trustBindings.length ? { trustBindings: a.trustBindings } : {})), roles: copyOf(i.roles), trusts: i.trusts.map(t => Object.assign({ alias: t.alias, certData: t.pem || `-----BEGIN CERTIFICATE-----\n(${t.subject})\n-----END CERTIFICATE-----` }, (t.groups || []).length ? { aggregateTo: t.groups } : {})) } } });
  function copyConfig(i) {
    const text = JSON.stringify(HDL.config(i), null, 2); const { d, close } = dialogShell('Copy Configuration', 'wide');
    d.innerHTML = `<div class="dlg-content"><p class="muted small">With this JSON the command line tools create an instance with the same configuration, or change the configuration of an existing one.</p><pre class="hdl-json" id="hdlJson" tabindex="0">${esc(text)}</pre></div><div slot="footer" class="dlg-foot">${B('Copy', () => { copy(text); close(); }, 'Emphasized')}${B('Download', () => { DAI.download(`${i.name}.json`, text, 'application/json'); close(); })}${B('Close', close)}</div>`;
  }
  function del(i) {
    form({ title: 'Delete Instance', size: 'sm', danger: true, intro: `Deleting <b>${esc(i.name)}</b> removes the data lake with all its files. This cannot be undone.${i.files[CARS_PATH] ? ' The tabular AI tutorial reads its used cars from this instance.' : ''} Type the instance name to confirm.`, fields: [{ name: 'n', label: 'Instance Name', req: true }], submit: 'Delete',
      onSubmit: v => { if (v.n !== i.name) return 'The name does not match.'; const H0 = HC.ensure(); H0.hdl = H0.hdl.filter(x => x !== i); delete links()[i.id]; const sa = S.subaccounts.find(x => x.id === i.sa); if (sa) sa.insts = sa.insts.filter(x => x.id !== i.id); commit('Instance deleted'); go(H('instances')); } });
  }
  HDL.menu = (el, i) => showMenu(el, [{ label: 'Manage Configuration', icon: 'action-settings', fn: () => ready(i) && go(H('instances', i.id, 'manage')) }, { label: `${i.sso ? 'Disable' : 'Enable'} Single Sign-On for Data Lake Files`, icon: 'permission', fn: () => HDL.sso(i, !i.sso) }, null,
    { label: 'Open Data Lake Files', icon: 'open-folder', fn: () => go(H('data-lake-files', i.id)) }, null, { label: 'Copy Instance ID', icon: 'copy', fn: () => copy(i.id) }, { label: 'Copy Configuration', icon: 'copy', fn: () => copyConfig(i) }, { label: 'Copy Files REST API Endpoint', icon: 'copy', fn: () => copy(HDL.host(i)) }, null, { label: 'Delete', icon: 'delete', fn: () => ready(i) && del(i) }]);
  HDL.details = (i, tab, stHtml) => {
    wake(i); if (tab === 'files') { setTimeout(() => go(H('data-lake-files', i.id)), 0); tab = 'overview'; }
    const tabs = [['overview', 'Overview'], ['configuration', 'Configuration']]; if (!tabs.some(t => t[0] === tab)) tab = 'overview'; const n = Object.keys(i.files).length; let body;
    if (tab === 'configuration') body = `<h4>Authorizations (${i.auths.length})</h4><table class="is-tbl hc-tbl" id="hdlAuths"><tr><th>Rank</th><th>Pattern</th><th>Roles</th><th>Trust Bindings</th></tr>${i.auths.slice().sort((a, b) => a.rank - b.rank).map(a => `<tr><td>${a.rank}</td><td class="mono small hdl-dn">${esc(a.pattern)}</td><td>${esc(a.roles.join(', '))}</td><td>${esc(a.trustBindings.join(', '))}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No authorizations: no client can read or write files.</td></tr>'}</table>
      <h4>Trusts (${i.trusts.length})</h4><table class="is-tbl hc-tbl" id="hdlTrusts"><tr><th>Alias</th><th>Subject of the Certificate Authority</th><th>Trust Groups</th></tr>${i.trusts.map(t => `<tr><td><b>${esc(t.alias)}</b></td><td class="mono small hdl-dn">${esc(t.subject)}</td><td>${esc((t.groups || []).join(', '))}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No trusts.</td></tr>'}</table>
      <h4>Roles (${i.roles.length})</h4><table class="is-tbl hc-tbl"><tr><th>Name</th><th>Privileges</th></tr>${i.roles.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.privileges.join(', '))}</td></tr>`).join('')}</table>
      ${learn('An <b>authorization</b> gives roles to every client whose certificate subject matches its <b>pattern</b> (an exact subject or a regular expression). A lower <b>rank</b> is looked at first, and the first match counts. <b>Manage Configuration</b> changes all of this.', 'docs')}`;
    else body = `<div class="hc-tiles"><div class="hc-tile"><b>Storage</b><div class="hc-big">${(used(i) / 1e9).toFixed(2)} <small>GB used</small></div></div><div class="hc-tile"><b>Files</b><div class="hc-big">${n} <small>${n === 1 ? 'file' : 'files'}</small></div></div><div class="hc-tile"><b>Authorizations</b><div class="hc-big">${i.auths.length} <small>${i.auths.length === 1 ? 'pattern' : 'patterns'}</small></div></div></div>
      <div class="hc-grid3">${kvp('Type', 'Data Lake<br><span class="muted">Data Lake Relational Engine Component Disabled</span>')}${kvp('Instance ID', `${esc(i.id)} ${cp(i.id, 'Copy Instance ID')}`)}${kvp('Files REST API Endpoint', `<span class="mono" id="hdlHost">${esc(HDL.host(i))}</span> ${cp(HDL.host(i), 'Copy Files REST API Endpoint')}`)}${kvp('Runtime Environment', 'Other Environments')}${kvp('Single Sign-On Enabled', i.sso ? 'Yes' : 'No')}${kvp('Encryption Key', 'SAP-Managed')}${kvp('Created On', fmtDate(i.created))}${kvp('Snapshot Retention Time', `${i.retention} days`)}${kvp('Description', esc(i.desc || '-'))}</div>
      ${learn('SAP AI Core\'s <b>Context Registry</b> reads tabular data from here: a <b>data destination</b> names this endpoint, a <b>tabular artifact</b> names the path of a file. SAP AI Core signs in with two client certificates for each resource group. Their subjects must be authorized in <b>Manage Configuration › Data Lake Files › Authorizations</b>.', 'docs')}`;
    return `<div class="hc-right"><div class="hc-dh"><div><h2>${esc(i.name)}</h2><div class="muted">Data Lake, Data Lake Relational Engine Component Disabled</div></div><span class="grow"></span><div class="hc-acts">${B('Manage Configuration', () => ready(i) && go(H('instances', i.id, 'manage')), 'Emphasized', 'id="hcManage"')}${B('Open Data Lake Files', () => go(H('data-lake-files', i.id)), 'Transparent', 'id="hdlOpen"')}${B('', el => HDL.menu(el, i), 'Transparent', 'icon="overflow" tooltip="More" id="hdlMore"')}</div>${B('', () => go(H('instances')), 'Transparent', 'icon="decline" tooltip="Close"')}</div>
      <div class="hc-hdr"><div><span class="muted">State</span><div class="hc-state">${stHtml(i)}</div></div><div><span class="muted">Total Estimate</span><div class="hc-est">0 CU / month</div></div><div>${kvp('Version', 'No version')}${kvp('Alerts', '0')}</div><div>${kvp('Availability Zone', esc(i.az))}${kvp('Files', String(n))}</div></div>
      ${IS.tabBar(tabs, tab, k => go(H('instances', i.id, k)), 'hcTabs')}<div class="hc-body">${body}</div></div>`;
  };

  /* ================= Manage Configuration ================= */
  let M = null; // the changes of the open page: {id, c (configuration), sec}
  const draftOf = i => ({ desc: i.desc || '', allow: i.allow || 'all', ips: i.ips || '', roles: copyOf(i.roles), trusts: copyOf(i.trusts), auths: copyOf(i.auths), retention: i.retention });
  window.addEventListener('hashchange', () => { if (M && !location.hash.startsWith(H('instances', M.id, 'manage'))) M = null; });
  const mcb = (l, k, n, vals, all, ph) => `<ui5-multi-combobox class="hdl-mcb" data-l="${l}" data-k="${k}" data-n="${n}" placeholder="${ph || ''}" accessible-name="${k === 'roles' ? 'Roles' : k === 'privileges' ? 'Privileges' : 'Trust Bindings'}">${[...new Set(all.concat(vals))].map(x => `<ui5-mcb-item text="${esc(x)}" ${vals.includes(x) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>`;
  const groupsOf = c => [...new Set(c.trusts.flatMap(t => t.groups || []))];
  const link = (label, fn, extra = '', cls = '') => `<a class="hdl-a ${cls}" role="button" tabindex="0" ${extra} data-cb="${cb(fn)}">${label}</a>`;
  const SECS = [['general', 'General'], ['connections', 'Connections'], ['relational', 'Data Lake Relational Engine'], ['files', 'Data Lake Files']];
  HDL.managePage = (i, sec) => {
    if (!M || M.id !== i.id) M = { id: i.id, c: draftOf(i), sec: sec || 'general', jump: !!sec }; const c = M.c; const attr = (t, k) => (t.attrs || t.subject.split(',').map(x => x.split('='))).filter(a => a[0] === k).map(a => a[1]).join(', ');
    const head = (label, n, fn, id) => `<div class="hdl-lh"><b>${label} (${n})</b><span class="grow"></span>${B('Add', fn, 'Transparent', `id="${id}"`)}</div>`; const again = () => render();
    const secs = {
      general: `<div class="hdl-card"><h3>Basics</h3><div class="hdl-two"><div>${kvp('Runtime Environment', 'Other Environments')}${kvp('Instance Name', esc(i.name))}</div><div><ui5-label for="hdlDesc" show-colon>Description</ui5-label><ui5-input id="hdlDesc" value="${esc(c.desc)}" maxlength="255"></ui5-input><div class="fcount" id="hdlDescN">${255 - c.desc.length} characters remaining</div></div></div></div>`,
      connections: `<div class="hdl-card"><h3>Allowed Connections</h3><div class="radios">${[['btp', 'Allow only SAP BTP IP addresses'], ['all', 'Allow all IP addresses'], ['ips', 'Allow specific IP addresses and IP ranges (in addition to SAP BTP)']].map(([k, l]) => `<div class="radio"><ui5-radio-button name="hdlAllow" value="${k}" text="${l}" ${c.allow === k ? 'checked' : ''}></ui5-radio-button></div>`).join('')}</div>${c.allow === 'ips' ? `<ui5-label for="hdlIps" required show-colon>IP Addresses</ui5-label><ui5-input id="hdlIps" value="${esc(c.ips)}" placeholder="203.0.113.0/24, 198.51.100.7"></ui5-input>` : ''}</div>`,
      relational: `<div class="hdl-card"><h3>Component</h3>${kvp('Data Lake Relational Engine', 'Disabled')}<p class="muted small">The relational engine is a disk-based SQL database for very large tables. This instance has only the Files component, and SAP AI Core needs no more than that.</p></div>`,
      files: `<div class="hdl-card">${head('Roles', c.roles.length, () => { c.roles.push({ name: '', privileges: ['browse', 'open'] }); again(); }, 'hdlAddRole')}<table class="hdl-tbl" id="hdlRoleTbl"><tr><th>Name</th><th>Privileges</th><th></th></tr>${c.roles.map((r, n) => { const std = BASE[r.name] && n < 2; return `<tr><td>${std ? `<b>${r.name}</b>` : `<ui5-input class="hdl-in" data-l="roles" data-k="name" data-n="${n}" value="${esc(r.name)}" placeholder="Name" accessible-name="Name of the role"></ui5-input>`}</td><td>${mcb('roles', 'privileges', n, r.privileges, PRIV)}</td><td class="hdl-x">${std ? link('Restore Default', () => { r.privileges = BASE[r.name].slice(); again(); }) : B('', () => { c.roles.splice(n, 1); again(); }, 'Transparent', 'icon="sys-cancel" tooltip="Remove"')}</td></tr>`; }).join('')}</table></div>
        <div class="hdl-card">${head('Trusts', c.trusts.length, () => trustDlg(c, -1, again), 'hdlAddTrust')}<table class="hdl-tbl" id="hdlTrustTbl"><tr><th>Alias</th><th>Certificate Authority</th><th>Attributes</th><th></th></tr>${c.trusts.map((t, n) => `<tr><td><b>${esc(t.alias)}</b>${(t.groups || []).length ? `<div class="muted small">${esc(t.groups.join(', '))}</div>` : ''}</td><td>${link('View Full String', () => infoDlg('Certificate Authority', t.pem ? `<pre class="hdl-json">${esc(t.pem)}</pre>` : `<p>${esc(t.subject)}</p><p class="muted small">Practice entry for the authority that signs the client certificates of SAP BTP services. A real instance holds its certificate in PEM format here.</p>`))}</td><td class="small">${[['Country Name (C)', 'C'], ['State or Province Name (ST)', 'ST'], ['Locality Name (L)', 'L'], ['Organization Name (O)', 'O'], ['Common Name (CN)', 'CN']].filter(([, k]) => attr(t, k)).map(([l, k]) => `<div><span class="muted">${l}:</span> ${esc(attr(t, k))}</div>`).join('')}</td><td class="hdl-x">${B('', () => trustDlg(c, n, again), 'Transparent', 'icon="edit" tooltip="Edit"')}${B('', () => { c.trusts.splice(n, 1); again(); }, 'Transparent', 'icon="sys-cancel" tooltip="Remove"')}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No trusts</td></tr>'}</table></div>
        <div class="hdl-card">${head('Authorizations', c.auths.length, () => { c.auths.push({ pattern: '', roles: [], rank: 1, trustBindings: [] }); again(); setTimeout(() => { const l = $$('.hdl-pat'); if (l.length) { l[l.length - 1].scrollIntoView({ block: 'center' }); l[l.length - 1].focus(); } }, 60); }, 'hdlAddAuth')}<table class="hdl-tbl" id="hdlAuthTbl"><tr><th>Rank</th><th>Roles</th><th>Trust Bindings</th><th>Pattern</th><th></th></tr>${c.auths.map((a, n) => `<tr><td><span class="hdl-rk">${B('', () => { a.rank = Math.max(1, a.rank - 1); again(); }, 'Transparent', 'icon="less" tooltip="Lower the rank"')}<input class="hdl-rank" data-n="${n}" value="${a.rank}" inputmode="numeric" aria-label="Rank">${B('', () => { a.rank++; again(); }, 'Transparent', 'icon="add" tooltip="Raise the rank"')}</span></td><td>${mcb('auths', 'roles', n, a.roles, c.roles.map(r => r.name).filter(Boolean))}</td><td>${mcb('auths', 'trustBindings', n, a.trustBindings, c.trusts.map(t => t.alias).concat(groupsOf(c)))}</td><td><ui5-input class="hdl-pat" data-n="${n}" value="${esc(a.pattern)}" placeholder="CN=…,OU=…,O=…,C=…" title="${esc(a.pattern)}" accessible-name="Pattern"></ui5-input></td><td class="hdl-x">${link('Generate Pattern', () => patternDlg(a, again), '', 'hdl-gen')}${B('', () => { c.auths.splice(n, 1); again(); }, 'Transparent', 'icon="sys-cancel" tooltip="Remove" class="hdl-del"')}</td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No authorizations</td></tr>'}</table></div>
        <div class="hdl-card"><h3>Snapshots</h3><ui5-label for="hdlRet" show-colon>Snapshot Retention Time</ui5-label><p class="small hdl-p">Deleted and overwritten files can be restored to any point in time within this time frame. The default is 15 days; a longer time keeps more old data and costs more.</p><span class="hdl-ret"><ui5-input id="hdlRet" type="Number" value="${c.retention}"></ui5-input> days</span></div>`,
    };
    return { full: true, cls: 'hc-page', title: `Manage Configuration: ${i.name}`, html: `<div class="hc-crumb"><a href="${H('instances')}">Instances</a> / <a href="${H('instances', i.id)}">${esc(i.name)}</a> / <b>Manage Configuration</b></div>
      <div class="hdl-mc" id="hdlMc"><div class="hdl-mh"><h1>${esc(i.name)}</h1><div class="muted small">Data Lake, Data Lake Relational Engine Component Disabled</div><div class="hdl-est"><span>Total Estimate</span><div><b>0</b> CU / month</div></div></div>
      ${IS.tabBar(SECS, M.sec, k => { M.sec = k; const el = $(`#hdlS-${k}`); if (el) $('#hdlMc').scrollTo({ top: el.offsetTop - 44, behavior: 'smooth' }); $$('#hdlTabs a').forEach(a => a.classList.toggle('on', a.dataset.k === k)); }, 'hdlTabs')}
      <div class="hdl-secs">${SECS.map(([k, l]) => `<section id="hdlS-${k}"><h2>${l}</h2>${secs[k]}</section>`).join('')}</div></div>
      <div class="hdl-foot"><span class="hdl-err" id="hdlErr" role="alert"></span><span class="grow"></span>${B('Review and Save', () => review(i), 'Emphasized', 'id="hdlReview"')}${B('Cancel', () => { M = null; go(H('instances', i.id)); }, 'Transparent', 'id="hdlCancel"')}</div>`, after: () => wireManage(i) };
  };
  function wireManage(i) {
    const c = M.c; const box = $('#hdlMc'); if (!box) return;
    if (M.jump) { M.jump = false; const el = $(`#hdlS-${M.sec}`); if (el) box.scrollTop = el.offsetTop - 44; } else box.scrollTop = M.top || 0;
    box.addEventListener('scroll', () => { M && (M.top = box.scrollTop); });
    const on = (sel, fn, ev = 'input') => $$(sel).forEach(el => el.addEventListener(ev, () => { fn(el); $('#hdlErr').textContent = ''; }));
    on('#hdlDesc', el => { c.desc = el.value; $('#hdlDescN').textContent = `${255 - c.desc.length} characters remaining`; }); on('#hdlIps', el => { c.ips = el.value; }); on('#hdlRet', el => { c.retention = el.value; });
    on('ui5-radio-button[name="hdlAllow"]', el => { if (el.checked) { c.allow = el.getAttribute('value'); render(); } }, 'change');
    on('.hdl-in', el => { c[el.dataset.l][+el.dataset.n][el.dataset.k] = el.value; }); on('.hdl-in', () => setTimeout(render, 200), 'change'); // a new role name must appear in the lists of the authorizations
    on('.hdl-pat', el => { c.auths[+el.dataset.n].pattern = el.value; el.title = el.value; }); on('.hdl-rank', el => { c.auths[+el.dataset.n].rank = el.value; });
    on('.hdl-mcb', el => { c[el.dataset.l][+el.dataset.n][el.dataset.k] = [...el.querySelectorAll('ui5-mcb-item')].filter(x => x.selected).map(x => x.text); }, 'selection-change');
  }
  const certField = (name, label) => [{ name: 'file', label: 'Certificate Upload', type: 'file', accept: '.crt,.pem,.cer,.txt' }, { name, label, type: 'textarea', rows: 6, mono: true, req: true, placeholder: '-----BEGIN CERTIFICATE-----' }];
  const badCert = 'This is not an X.509 certificate in PEM format. Paste the text with the BEGIN CERTIFICATE and END CERTIFICATE lines.';
  const useSample = (label, f, key, field) => link(label, () => { const x = f(); Object.assign(x.values, { [field]: HDL.SAMPLE[key], file: '' }, 'pattern' in x.values ? { pattern: HDL.cert(HDL.SAMPLE[key]).subject } : {}); x.redraw(); }, 'id="hdlSample"');
  function trustDlg(c, n, done) {
    const t = n < 0 ? null : c.trusts[n]; let f = null; const others = groupsOf({ trusts: c.trusts.filter(x => x !== t) }).concat((t && t.groups) || []);
    f = form({ title: t ? 'Edit Trust' : 'Add Trust', size: 'wide', submit: 'Apply', values: { alias: t ? t.alias : '', cert: t ? t.pem || '' : '', groups: t ? (t.groups || []).slice() : [], group: '' }, intro: `The certificate of an authority whose clients may connect. No own certificate at hand? ${useSample('Use the practice authority', () => f, 'ca', 'cert')} (Acme Learning Data CA).`,
      fields: [{ name: 'alias', label: 'Alias', req: true, validate: x => !/^[\w.-]+$/.test(x) ? 'Use letters, digits, dots, hyphens and underscores.' : c.trusts.some(y => y !== t && y.alias === x) ? 'Another trust has this alias.' : '' }].concat(t && !t.pem ? [{ name: 'info', label: 'Certificate Authority', type: 'readonly', value: t.subject }] : certField('cert', 'Certificate'), [{ name: 'groups', label: 'Aggregate To', type: 'checks', show: () => others.length > 0, options: [...new Set(others)].map(g => ({ v: g, l: g })) }, { name: 'group', label: 'Add to a new Trust Group', placeholder: 'Name of the group' }]),
      onChange: (v, k) => { if (k === 'file') v.cert = v.file; },
      onSubmit: v => { const x = t && !t.pem ? null : HDL.cert(v.cert); if (!x && !(t && !t.pem)) return badCert; const groups = [...new Set((v.groups || []).concat(v.group.trim() || []))]; const o = Object.assign({}, t || { added: now() }, { alias: v.alias, groups }, x ? { subject: x.subject, attrs: x.attrs, pem: v.cert.trim() + '\n' } : {}); if (t) { c.trusts[n] = o; c.auths.forEach(a => { a.trustBindings = a.trustBindings.map(b => b === t.alias ? o.alias : b); }); } else c.trusts.push(o); done(); } });
  }
  function patternDlg(a, done) {
    let f = null; const parsed = v => { const x = HDL.cert(v.cert); return x ? `<div class="hc-kv"><span>Parsed Certificate:</span><b>${x.attrs.map(([k, y]) => `${esc(k)}: ${esc(y)}`).join('<br>')}</b></div>` : '<p class="muted small">Upload or paste a certificate to see its subject here.</p>'; };
    f = form({ title: 'Generate Pattern', size: 'wide', submit: 'Apply', values: { cert: '', pattern: '' }, intro: `The pattern is made of the subject of a client certificate. You can change it afterwards. ${useSample('Use the practice client', () => f, 'client', 'cert')} (data-engineer).`,
      fields: certField('cert', 'Certificate').concat([{ name: 'show', type: 'html', html: parsed }, { name: 'pattern', label: 'Generated Pattern', placeholder: 'Generated from the certificate' }]),
      onChange: (v, k) => { if (k === 'file') { v.cert = v.file; v.pattern = (HDL.cert(v.cert) || {}).subject || ''; } }, live: (v, k) => { const x = HDL.cert(v.cert); return k !== 'pattern' && x && !v.pattern ? { pattern: x.subject } : {}; },
      onSubmit: v => { const x = HDL.cert(v.cert); if (!x) return badCert; a.pattern = v.pattern.trim() || x.subject; done(); } });
  }
  // what is wrong with the configuration, or ''
  function faults(c) {
    const names = c.roles.map(r => r.name.trim()); const n = c.auths.findIndex(a => !a.pattern.trim());
    if (c.allow === 'ips' && !c.ips.trim()) return 'Connections: enter at least one IP address.';
    if (names.some(x => !x)) return 'Roles: every role needs a name.'; if (new Set(names).size < names.length) return 'Roles: two roles have the same name.'; const e = c.roles.find(r => !r.privileges.length); if (e) return `Roles: give ${e.name} at least one privilege.`;
    if (n >= 0) return `Authorizations: row ${n + 1} has no pattern.`; const b = c.auths.findIndex(a => !rxOf(a.pattern)); if (b >= 0) return `Authorizations: the pattern of row ${b + 1} is not a valid regular expression.`;
    const r = c.auths.findIndex(a => !a.roles.filter(x => names.includes(x)).length); if (r >= 0) return `Authorizations: select a role in row ${r + 1}.`; if (c.auths.some(a => !/^\d+$/.test(String(a.rank)) || +a.rank < 1)) return 'Authorizations: a rank is a whole number from 1.';
    const d = +c.retention; return Number.isInteger(d) && d >= 15 && d <= 215 ? '' : 'Snapshots: the retention time is between 15 and 215 days.';
  }
  function review(i) {
    const c = M.c; const bad = faults(c); if (bad) { $('#hdlErr').textContent = bad; return; } const was = draftOf(i);
    c.retention = +c.retention; c.auths.forEach(a => { a.pattern = a.pattern.trim(); a.rank = +a.rank; a.trustBindings = a.trustBindings.filter(b => c.trusts.some(t => t.alias === b) || groupsOf(c).includes(b)); }); c.roles.forEach(r => { r.name = r.name.trim(); });
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const allow = x => ({ btp: 'SAP BTP IP addresses', all: 'All IP addresses', ips: `SAP BTP and ${x.ips}` })[x.allow];
    const rows = [['General', 'Description', was.desc, c.desc], ['Connections', 'Allowed Connections', allow(was), allow(c)], ...[['Roles', 'roles'], ['Trusts', 'trusts'], ['Authorizations', 'auths']].filter(([, k]) => !same(was[k], c[k])).map(([l, k]) => ['Data Lake Files', l, String(was[k].length), `${c[k].length} (Updated)`]), ['Data Lake Files', 'Snapshot Retention Time', `${was.retention} days`, `${c.retention} days`]].filter(r => r[2] !== r[3]);
    const { d, close } = dialogShell('Save Changes', 'wide');
    d.innerHTML = `<div class="dlg-content">${rows.length ? `<table class="is-tbl" id="hdlDiff"><tr><th>Option</th><th>Current</th><th>New</th></tr>${rows.map(r => `<tr><td><span class="muted small">${r[0]}</span><br>${r[1]}</td><td>${esc(r[2] || '-')}</td><td><b>${esc(r[3] || '-')}</b></td></tr>`).join('')}</table>` : '<p>Nothing was changed.</p>'}</div><div slot="footer" class="dlg-foot">${rows.length ? B('Save Changes', () => { close(); Object.assign(i, copyOf(c)); M = null; emit('hdl-auth', { inst: i.name, patterns: i.auths.map(a => a.pattern) }); go(H('instances', i.id)); update(i, 'Updating the configuration'); }, 'Emphasized', 'id="hdlSave"') : ''}${B('Cancel', close, 'Transparent', 'id="hdlNo"')}</div>`;
  }

  /* ================= the Data Lake Files app ================= */
  // how this browser is signed in to an instance: {jwt, dn} or {dn, trust}
  const links = () => { const H0 = HC.ensure(); return (H0.hdlConn = H0.hdlConn || {}); };
  const conn = i => links()[i.id];
  const can = (i, p, path) => { const w = conn(i); const s = w && (!w.jwt || i.sso) ? privs(i, w, path) : null; return !!(s && s.has(p)); };
  const DENIED = 'Unauthorized. Please verify the certificate and the authorizations of the instance.';
  const ui = {}; const U = i => ui[i.id] = ui[i.id] || { sel: '', tab: 'meta', ups: [], asked: false, q: '' };
  function connect(i) {
    U(i).asked = true; let f = null; const byCert = v => v.by === 'x509';
    f = form({ title: 'Select Authentication Method', submit: 'Connect', values: { by: i.sso ? 'sso' : 'x509', cert: '' }, intro: `Choose how to open the files of <b>${esc(i.name)}</b>.`,
      fields: [{ name: 'by', label: 'Authentication Method', type: 'radio', options: [...(i.sso ? [{ v: 'sso', l: 'Single Sign-On', d: 'With the user you are signed in with.' }] : []), { v: 'x509', l: 'X.509 Certificate', d: i.sso ? 'With a client certificate that an authorization of the instance names.' : 'Single sign-on is not enabled for this instance.' }] },
        { name: 'hint', type: 'html', show: byCert, html: () => `<p class="muted small">SAP's dialog also asks for the private key of the certificate. This practice does not: never paste a real key here. ${useSample('Use the practice client', () => f, 'client', 'cert')} (data-engineer, signed by Acme Learning Data CA).</p>` }].concat(certField('cert', 'Client Certificate').map(x => Object.assign({}, x, { show: byCert }))),
      onChange: (v, k) => { if (k === 'file') v.cert = v.file; },
      onSubmit: v => {
        let w = { jwt: true, dn: SSO_CN };
        if (byCert(v)) { const x = HDL.cert(v.cert); if (!x) return badCert; const t = i.trusts.find(y => y.subject.replace(/, /g, ',') === x.issuer); if (!t) return `The certificate was signed by ${x.issuer}. This authority is not in the trusts of the instance.`; w = { dn: x.subject, trust: t.alias }; }
        const p = privs(i, w, '/'); if (!p) return DENIED; if (!p.has('browse')) return 'The roles of this client have no privilege to browse files.';
        links()[i.id] = w; emit('hdl-connect', { inst: i.name, by: v.by }); commit('Connected'); } });
  }
  HDL.app = parts => {
    const [id, view, ...rest] = parts; const i = id && HDL.inst(id); if (!i) return appList(); wake(i);
    const u = U(i); const w = conn(i); const tab = view === 'policies' ? 'policies' : 'explorer'; const dir = HDL.clean(rest.join('/')); const open = w && can(i, 'browse', dir);
    const body = !w ? illus('Connection', 'Not Connected', 'Sign in to the file container to see its files.', B('Connect', () => connect(i), 'Emphasized', 'id="hdlConnect"')) : !open ? illus('UnableToLoad', 'Access Denied', DENIED, B('Connect', () => connect(i), 'Emphasized', 'id="hdlConnect"')) : tab === 'policies' ? policies(i) : explorer(i, u, dir);
    return { full: true, cls: 'hc-page', title: `${i.name}: Data Lake Files`, html: `<div class="hc-crumb"><a href="${H('data-lake-files')}">Data Lake Files</a> / <b>${esc(i.name)}</b></div>
      <div class="hdl-app"><div class="hc-dh"><div><h2>${esc(i.name)}</h2><div class="muted small">${esc(HDL.host(i))}</div>${w ? `<div class="small" id="hdlWho">${w.jwt ? 'Single Sign-On' : `X.509 certificate <span class="mono hdl-dn">${esc(w.dn)}</span>`}</div>` : ''}</div><span class="grow"></span>${B('', el => showMenu(el, [w ? { label: w.jwt ? 'Change Authentication Method' : 'Replace Certificate', icon: 'key', fn: () => connect(i) } : { label: 'Connect', icon: 'key', fn: () => connect(i) }, w ? { label: w.jwt ? 'Sign Out' : 'Remove Certificate', icon: 'log', fn: () => { delete links()[i.id]; commit('Signed out'); } } : null, { label: 'Manage Configuration', icon: 'action-settings', fn: () => ready(i) && go(H('instances', i.id, 'manage')) }, { label: `${i.sso ? 'Disable' : 'Enable'} Single Sign-On for Data Lake Files`, icon: 'permission', fn: () => HDL.sso(i, !i.sso) }, { label: 'Copy Files REST API Endpoint', icon: 'copy', fn: () => copy(HDL.host(i)) }].filter(Boolean)), 'Transparent', 'icon="overflow" tooltip="Actions" id="hdlAct"')}</div>
      ${IS.tabBar([['explorer', 'File Explorer'], ['policies', 'Policy List']], tab, k => go(H('data-lake-files', i.id, k)), 'hdlAppTabs')}<div class="hc-body">${body}</div></div>`, after: () => { if (!w && !u.asked && !document.querySelector('.overlay')) connect(i); if (w && open && tab === 'explorer') wireExplorer(i, dir); } };
  };
  function appList() {
    const l = HDL.ensure(); l.forEach(wake);
    return { full: true, cls: 'hc-page', title: 'Data Lake Files', html: `<div class="hc-crumb"><b>Data Lake Files</b></div><div class="hc-wrap"><div class="hc-left wide"><div class="hc-lh"><h2>Data Lake Files</h2></div><div class="hc-card"><div class="hc-lt"><b>Instances (${l.length})</b></div>
      <table class="is-tbl hc-tbl" id="hdlApps"><tr><th>Name</th><th>State</th><th>Single Sign-On Enabled</th><th>Runtime Environment</th><th></th></tr>${l.map(i => `<tr class="is-row" data-href="${H('data-lake-files', i.id)}"><td><b>${esc(i.name)}</b><div class="muted small">${esc(i.desc || '')}</div></td><td>${esc(i.state)}</td><td>${i.sso ? 'Yes' : 'No'}</td><td>Other Environments</td><td class="is-act">${B('', el => HDL.menu(el, i), 'Transparent', 'icon="overflow" tooltip="Actions"')}</td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No data lake instances yet.</td></tr>'}</table></div></div></div>`, after: () => IS.wireRows() };
  }
  /* ---------- File Explorer ---------- */
  const inDir = (dir, p) => p.startsWith(dir === '/' ? '/' : dir + '/');
  function explorer(i, u, dir) {
    const all = Object.keys(i.files).filter(p => inDir(dir, p) && can(i, 'browse', p)); const at = dir === '/' ? 1 : dir.length + 1; const dirs = {}; const files = [];
    all.forEach(p => { const r = p.slice(at); const k = r.indexOf('/'); if (k < 0) files.push(p); else { const d = dirs[r.slice(0, k)] = dirs[r.slice(0, k)] || { n: 0, size: 0, t: '' }; const f = i.files[p]; d.n++; d.size += f.size; if (f.modified > d.t) d.t = f.modified; } });
    const seg = dir.split('/').filter(Boolean); const sel = u.sel && i.files[u.sel] && inDir(dir, u.sel) ? u.sel : ''; const hrefOf = l => H('data-lake-files', i.id, 'explorer', ...l);
    const crumbs = [`<a href="${hrefOf([])}">${esc(i.name)}</a>`].concat(seg.map((s, k) => k === seg.length - 1 ? `<b>${esc(s)}</b>` : `<a href="${hrefOf(seg.slice(0, k + 1))}">${esc(s)}</a>`)).join(' / ');
    return `${u.ups.length ? `<div class="hc-card" id="hdlUps"><div class="hc-lt"><b>Upload Progress (${u.ups.length})</b><span class="grow"></span>${B('Clear All', () => { u.ups = u.ups.filter(x => !x.st); render(); }, 'Transparent', 'id="hdlClear"')}</div><table class="is-tbl hc-tbl"><tr><th>File Name</th><th>Size</th><th>Status</th><th>Actions</th></tr>${u.ups.map(x => `<tr data-up="${x.id}"><td>${esc(x.name)}</td><td>${fmtSize(x.size)}</td><td>${upState(x)}</td><td>${x.st ? B('', () => { u.ups = u.ups.filter(y => y !== x); render(); }, 'Transparent', 'icon="decline" tooltip="Clear"') : B('', () => { x.st = 'Canceled'; render(); }, 'Transparent', 'icon="sys-cancel" tooltip="Cancel Upload"')}</td></tr>`).join('')}</table></div>` : ''}
      <div class="hdl-fx ${sel ? 'two' : ''}"><div class="hc-card" id="hdlDrop"><div class="hc-lt"><span class="hdl-path">${crumbs}</span><span class="grow"></span>${B('Restore Snapshot', () => restore(i, dir), 'Transparent', 'id="hdlRestore"')}${B('Upload', () => uploadDlg(i, dir), 'Emphasized', 'icon="upload" id="hdlUpload"')}</div>
      <table class="is-tbl hc-tbl" id="hdlFiles"><tr><th>Name</th><th>Size</th><th>Last Modified</th></tr>${Object.keys(dirs).sort().map(d => `<tr class="is-row" data-href="${hrefOf(seg.concat(d))}" data-dir="${esc(d)}"><td>${I('folder-blank')} ${esc(d)}</td><td>${fmtSize(dirs[d].size)}</td><td class="small">${fmtDate(dirs[d].t)}</td></tr>`).join('')}${files.sort().map(p => `<tr class="is-row ${p === sel ? 'on' : ''}" tabindex="0" data-file="${esc(p)}" data-cb="${cb(() => { u.sel = p; u.tab = 'meta'; render(); })}"><td>${I('document-text')} ${esc(p.slice(at))}</td><td>${fmtSize(i.files[p].size)}</td><td class="small">${fmtDate(i.files[p].modified)}</td></tr>`).join('') || (Object.keys(dirs).length ? '' : '<tr><td colspan="3" class="is-empty">This folder is empty. Upload a file or drop it here.</td></tr>')}</table></div>${sel ? meta(i, u, sel) : ''}</div>`;
  }
  const upState = x => x.st ? `<span class="hdl-us ${x.st}">${I(x.st === 'Completed' ? 'sys-enter-2' : x.st === 'Failed' ? 'error' : 'hint')} ${x.st}</span>${x.why ? `<div class="small hdl-why">${esc(x.why)}</div>` : ''}` : `<div class="hc-bar"><span style="width:${x.pct}%"></span></div><span class="small">${x.pct} %</span>`;
  function meta(i, u, p) {
    const f = i.files[p]; const name = p.split('/').pop(); const rd = can(i, 'open', p);
    const body = u.tab === 'content' ? (!rd ? `<p>${DENIED}</p>` : content(i, p)) : `<div class="hdl-kv">${[['Path', `<span class="mono">${esc(p)}</span>`], ['Type', 'FILE'], ['Size', `${fmtSize(f.size)} (${fmtNum(f.size)} bytes)`], ['Modification Time', fmtDate(f.modified)], ['Owner', 'hdlfs-admin'], ['Group', 'default'], ['Permission', '644'], ['Block Size', '134,217,728 bytes'], ['Replication', '1']].map(([k, v]) => kvp(k, v)).join('')}</div>`;
    return `<div class="hc-card hdl-meta" id="hdlMeta"><div class="hc-lt"><b class="hdl-fn">${esc(name)}</b><span class="grow"></span>${B('', () => rd ? (DAI.download(name, f.b64 ? new Blob([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))]) : HDL.text(f), 'text/plain'), emit('hdl-download', { inst: i.name, path: p })) : toast(DENIED), 'Transparent', 'icon="download" tooltip="Download" id="hdlDown"')}${B('', () => can(i, 'delete', p) ? confirmDlg('Delete File', `Delete <b>${esc(p)}</b>? It can be restored for ${i.retention} days.`, () => { retire(i, p); u.sel = ''; emit('hdl-delete', { inst: i.name, path: p }); commit('File deleted'); }, 'Delete', true) : toast(DENIED), 'Transparent', 'icon="delete" tooltip="Delete" id="hdlDel"')}${B('', () => { u.sel = ''; render(); }, 'Transparent', 'icon="decline" tooltip="Close"')}</div>
      ${IS.tabBar([['meta', 'Metadata'], ['content', 'File Content']], u.tab, k => { u.tab = k; if (k === 'content') emit('hdl-content', { inst: i.name, path: p }); render(); }, 'hdlMetaTabs')}<div class="hdl-mb">${body}</div></div>`;
  }
  const LINES = 100;
  function content(i, p) {
    const f = i.files[p]; if (f.b64) return '<p class="muted">This is a binary file. Download it to look at its content.</p>'; const text = HDL.text(f) || ''; let at = 0, n = 0; while (n < LINES && at >= 0 && at < text.length) { const k = text.indexOf('\n', at); if (k < 0) { at = text.length; n++; break; } at = k + 1; n++; }
    return `${at < text.length ? `<p class="muted small">The first ${LINES} lines of the file.</p>` : ''}<pre class="hdl-pre" id="hdlText" tabindex="0">${esc(text.slice(0, at))}</pre>`;
  }
  function wireExplorer(i, dir) {
    IS.wireRows(); const box = $('#hdlDrop'); if (!box) return;
    ['dragover', 'dragenter'].forEach(e => box.addEventListener(e, x => { x.preventDefault(); box.classList.add('drop'); })); box.addEventListener('dragleave', () => box.classList.remove('drop'));
    box.addEventListener('drop', x => { x.preventDefault(); box.classList.remove('drop'); [...x.dataTransfer.files].forEach(f => upload(i, dir, f)); });
  }
  function uploadDlg(i, dir) {
    let file = null; const { d, close } = dialogShell('Upload File', ''); const say = t => { $('#hdlUpErr', d).textContent = t; };
    d.innerHTML = `<div class="dlg-content"><p class="muted small">Target folder: <b class="mono">${esc(dir)}</b></p><div class="field"><ui5-label for="hdlRel" show-colon>Relative Path</ui5-label><ui5-input id="hdlRel" placeholder="Empty for the target folder"></ui5-input><div class="hint">Folders in this path are created, for example finance/2026.</div></div><div class="field"><ui5-label required show-colon>File</ui5-label><ui5-file-uploader id="hdlFile" placeholder="No file chosen"><ui5-button icon="open-folder">Browse…</ui5-button></ui5-file-uploader><div class="hint">Up to 1 GB for each file in SAP HANA Cloud Central. This practice keeps own files up to 1 MB and the big practice files.</div></div><div class="hdl-err" id="hdlUpErr" role="alert"></div></div>
      <div slot="footer" class="dlg-foot">${B('Upload', () => { if (!file) return say('Choose a file.'); const to = HDL.clean(dir + '/' + $('#hdlRel', d).value); close(); upload(i, to, file); if (to !== dir) go(H('data-lake-files', i.id, 'explorer', ...to.split('/').filter(Boolean))); }, 'Emphasized', 'id="hdlUpGo"')}${B('Cancel', close)}</div>`;
    $('#hdlFile', d).addEventListener('change', e => { file = (e.detail && e.detail.files && e.detail.files[0]) || (e.target.files && e.target.files[0]) || null; say(''); });
  }
  async function upload(i, dir, file) {
    const u = U(i); const path = HDL.clean(dir + '/' + file.name); const x = { id: uid('up'), name: file.name, size: file.size, pct: 0, st: '' }; u.ups.unshift(x); render();
    const end = (st, why) => { x.st = st; x.why = why || ''; render(); }; const old = i.files[path];
    if (!can(i, 'create', path) || (old && !can(i, 'delete', path))) return end('Failed', DENIED); if (file.size > 1073741824) return end('Failed', 'The size limit is 1 GB for each file.');
    const bytes = new Uint8Array(await file.arrayBuffer()); const steps = Math.min(16, 5 + Math.floor(file.size / 6e5));
    for (let k = 1; k <= steps && !x.st; k++) { await new Promise(r => setTimeout(r, 130)); x.pct = Math.round(100 * k / steps); const el = $(`[data-up="${x.id}"] td:nth-child(3)`); if (el && !x.st) el.innerHTML = upState(x); }
    if (x.st) return; const f = pack(file.name, bytes); if (f.e) return end('Failed', f.e); HDL.put(i, path, f); save(); end('Completed');
  }
  // brings a path back to its state at a point in time: later files go away, overwritten and deleted ones come back
  function restore(i, dir) {
    const local = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 19);
    form({ title: 'Restore Snapshot', submit: 'Restore', values: { path: dir }, intro: `Deleted and overwritten files are kept for ${i.retention} days. Files that are newer than the point in time are removed.`,
      fields: [{ name: 'path', label: 'File or Folder', req: true }, { name: 't', type: 'html', html: `<ui5-label for="hdlWhen" required show-colon>Point in Time</ui5-label><input class="native" id="hdlWhen" name="t" type="datetime-local" step="1" value="${local(Date.now() - 6e5)}">` }],
      onSubmit: v => {
        const p = HDL.clean(v.path); if (!can(i, 'restore', p)) return DENIED; const t = Date.parse(v.t); if (!t) return 'Enter a point in time.'; if (t < Date.now() - i.retention * DAY) return `Choose a time within the last ${i.retention} days.`;
        const mine = q => q === p || inDir(p, q); const back = {}; i.old.filter(o => mine(o.path) && Date.parse(o.f.modified) <= t && Date.parse(o.gone) > t).forEach(o => { back[o.path] = o; });
        const late = Object.keys(i.files).filter(q => mine(q) && (Date.parse(i.files[q].modified) > t || back[q])); if (!late.length && !Object.keys(back).length) return 'Nothing changed since then.';
        late.forEach(q => retire(i, q)); Object.values(back).forEach(o => { i.files[o.path] = o.f; i.old = i.old.filter(y => y !== o); }); emit('hdl-restore', { inst: i.name, path: p, back: Object.keys(back).length, removed: late.length }); commit('Snapshot restored'); } });
  }
  /* ---------- Policy List ---------- */
  function policies(i) {
    return `<div class="hc-card"><div class="hc-lt"><b>Policies (${i.policies.length})</b><span class="grow"></span>${B('Create Policy', () => policyDlg(i, null), 'Transparent', 'id="hdlNewPol"')}</div><table class="is-tbl hc-tbl" id="hdlPols"><tr><th>Name</th><th>Type</th><th>Subjects</th><th>Resources</th><th>Privileges</th></tr>${i.policies.map(p => `<tr class="is-row" tabindex="0" data-cb="${cb(() => policyView(i, p))}"><td><b>${esc(p.name)}</b></td><td>${p.type}</td><td class="mono small hdl-dn">${p.subjects.map(esc).join('<br>')}</td><td class="mono small">${p.resources.map(esc).join('<br>')}</td><td class="small">${esc(p.privileges.join(', ') || (p.type === 'deny' ? 'all' : 'none'))}</td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No access policies. The roles alone decide.</td></tr>'}</table></div>
      ${learn('An <b>access policy</b> changes the privileges of a role for some files or some users. An <b>allow</b> policy replaces the privileges, a <b>deny</b> policy takes privileges away.', 'docs')}`;
  }
  const mayPolicy = i => (can(i, 'authorize', '/') && can(i, 'impersonate', '/')) || (toast('Access policies need the privileges authorize and impersonate.'), false);
  function policyView(i, p) {
    const { d, close } = dialogShell(p.name, 'wide'); const list = l => l.map(x => `<span class="mono hdl-dn">${esc(x)}</span>`).join('<br>') || '-';
    d.innerHTML = `<div class="dlg-content">${kvp('Type', p.type)}${kvp('Created At', fmtDate(p.created))}${kvp('Privileges', esc(p.privileges.join(', ') || (p.type === 'deny' ? 'all' : 'none')))}${kvp('Subjects', list(p.subjects))}${kvp('Resources', list(p.resources))}${kvp('Constraints', (p.constraints || []).length ? `<pre class="hdl-json">${esc(JSON.stringify(p.constraints, null, 2))}</pre>` : '-')}${p.auto ? '<p class="muted small">Created when single sign-on was enabled. Without it single sign-on stops working.</p>' : ''}</div><div slot="footer" class="dlg-foot">${B('Edit', () => { if (mayPolicy(i)) { close(); policyDlg(i, p); } }, 'Emphasized', 'icon="edit" id="hdlPolEdit"')}${B('Delete', () => { if (mayPolicy(i)) { close(); confirmDlg('Delete Policy', `Delete the policy <b>${esc(p.name)}</b>?`, () => { i.policies = i.policies.filter(x => x !== p); commit('Policy deleted'); }, 'Delete', true); } })}${B('Close', close)}</div>`;
  }
  function policyDlg(i, p) {
    if (!p && !mayPolicy(i)) return; const lines = s => String(s || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    form({ title: p ? 'Edit Policy' : 'Create Policy', size: 'wide', submit: 'Save', values: p ? { name: p.name, type: p.type, privileges: p.privileges.slice(), subjects: p.subjects.join('\n'), resources: p.resources.join('\n'), constraints: (p.constraints || []).length ? JSON.stringify(p.constraints, null, 2) : '' } : { type: 'allow', resources: 'path:/' },
      fields: [{ name: 'name', label: 'Name', req: true, hint: p ? 'With another name a new policy is created, this one stays.' : '', validate: x => !/^[\w.-]+$/.test(x) ? 'Use letters, digits, dots, hyphens and underscores.' : !p && i.policies.some(y => y.name === x) ? 'A policy with this name exists.' : '' }, { name: 'type', label: 'Type', type: 'radio', inline: true, options: [{ v: 'allow', l: 'allow' }, { v: 'deny', l: 'deny' }] },
        { name: 'privileges', label: 'Privileges', type: 'checks', options: PRIV.slice(0, 7).map(x => ({ v: x, l: x })) }, { name: 'subjects', label: 'Subjects', type: 'textarea', rows: 3, mono: true, req: true, hint: 'One in each line: user:&lt;common name&gt;, role:&lt;role&gt;, x509:&lt;subject&gt; or jwt:iss:&lt;issuer&gt;:claim:&lt;claim&gt;:&lt;value&gt;.', validate: x => lines(x).length > 16 ? 'A policy has at most 16 subjects.' : lines(x).some(y => !/^(user|role|x509|jwt):\S/.test(y)) ? 'Start each subject with user:, role:, x509: or jwt:.' : '' },
        { name: 'resources', label: 'Resources', type: 'textarea', rows: 2, mono: true, req: true, hint: 'One in each line: path:/folder/ or * for everything.', validate: x => lines(x).length > 12 ? 'A policy has at most 12 resources.' : lines(x).some(y => y !== '*' && !/^path:\//.test(y)) ? 'Start each resource with path:/ or use *.' : '' },
        { name: 'constraints', label: 'Constraints (JSON)', type: 'textarea', rows: 2, mono: true, hint: 'Optional list of {"context", "op", "literal"}, for example a pattern for x509:subject.', validate: x => { if (!x) return ''; try { const l = JSON.parse(x); return !Array.isArray(l) || l.some(c => !c || !c.context || !c.op) ? 'Enter a list of constraints, each with context, op and literal.' : l.length > 8 ? 'A policy has at most 8 constraints.' : ''; } catch (e) { return 'This is not valid JSON.'; } } }],
      onSubmit: v => { if (v.type === 'allow' && !(v.privileges || []).length) return 'An allow policy without privileges takes every privilege away. Select at least one, or use the type deny.'; const o = { name: v.name, type: v.type, privileges: (v.privileges || []).slice(), subjects: lines(v.subjects), resources: lines(v.resources), constraints: v.constraints ? JSON.parse(v.constraints) : [], created: now() }; if (p && p.name === v.name) Object.assign(p, o, { created: p.created }); else i.policies.push(o); emit('hdl-policy', { inst: i.name, name: v.name, type: v.type }); commit('Policy saved'); } });
  }

  /* ================= create a data lake (the fields for the Create Instance wizard of hana-hcc.js) ================= */
  const parse = t => { try { return ((JSON.parse(t).data || {}).fileContainer) || null; } catch (e) { return null; } };
  HDL.NEW = {
    values: { how: 'files', retention: '15', sso: true },
    type: [{ name: 'how', label: 'Method', type: 'radio', options: [{ v: 'files', l: 'Preset: Data Lake Files', d: 'Only the Files component, a store for files of any kind.' }, { v: 'json', l: 'Use JSON configuration', d: 'With the text of "Copy Configuration" of another instance.' }], hint: 'The presets Basic, Minimum and Maximum also create the relational engine, which this practice account has no use for.' },
      { name: 'json', label: 'JSON Configuration', type: 'textarea', rows: 8, mono: true, req: true, noReview: true, show: v => v.how === 'json', validate: x => parse(x) ? '' : 'Enter a configuration with data.fileContainer.' }],
    files: [{ name: 'retention', label: 'Snapshot Retention Time (days)', type: 'number', show: v => v.how === 'files', validate: x => +x >= 15 && +x <= 215 ? '' : 'Between 15 and 215 days.' }, { name: 'sso', label: 'Enable Single Sign-On for Data Lake Files', type: 'switch', hint: 'Opens the files in SAP HANA Cloud Central without a certificate.' }],
  };
  HDL.create = v => {
    const j = v.how === 'json' ? parse(v.json) : {}; const l = x => [].concat(x || []);
    const i = blank({ id: guid(), name: v.name, desc: v.desc || '', sa: v.sa, created: now(), state: 'Creating', busy: Date.now() + 5000, sso: !!v.sso, retention: v.how === 'json' ? Math.min(215, Math.max(15, +j.retentionDays || 15)) : +v.retention, az: `${(S.subaccounts.find(s => s.id === v.sa) || {}).region || 'eu10'}-1` });
    l(j.roles).forEach(r => { const o = { name: String(r.name), privileges: l(r.privileges).filter(p => PRIV.includes(p)) }; const k = i.roles.findIndex(x => x.name === o.name); if (k >= 0) i.roles[k] = o; else i.roles.push(o); });
    l(j.trusts).forEach(t => { const x = HDL.cert(t.certData); if (x && !i.trusts.some(y => y.alias === t.alias)) i.trusts.push({ alias: t.alias, subject: x.subject, attrs: x.attrs, pem: t.certData, groups: l(t.aggregateTo), added: now() }); });
    i.auths = l(j.authorizations).filter(a => a.pattern && a.pattern !== SSO_CN).map(a => ({ pattern: a.pattern, rank: +a.rank || 1, roles: l(a.roles), trustBindings: l(a.trustBindings) })); if (i.sso) { i.auths.push(ssoAuth()); i.policies.push(ssoPolicy(i)); }
    HDL.ensure().push(i); toCockpit(i); emit('hdl-create', { inst: i.name }); commit('Creating the instance. This takes a few minutes in the real service.'); setTimeout(() => settle(i), 5000); go(H('instances', i.id));
  };
})();
