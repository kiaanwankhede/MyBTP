/* SAP Business Application Studio: running CAP servers (cds watch / serve), hybrid bindings (cds bind), HTTP calls
   (preview, .http files, curl), HDI deployment (cds deploy --to hana) and MTA deployment to Cloud Foundry (cf deploy),
   which creates the apps, routes and service instances in the cockpit and runs the deployed app from its archive.
   Sources: capire (cds watch output, Hybrid Testing with cds bind, Deploy to Cloud Foundry), SAP Help BAS (MTA Tools,
   "A service is listening to port 4004" notification), MultiApps CF CLI plugin output. */
'use strict';
(function () {
  const C = window.Cockpit;
  const BAS = window.BAS; const FS = BAS.fs; const T = BAS.term;
  const RT = BAS.RT = {}; // running servers, in memory only: key `${sp.id}:${port}` or `cf:${appId}`
  BAS.store = () => { S.bas = S.bas || { v: 1, cfApps: {}, mtas: [], tokens: {} }; S.bas.cfApps = S.bas.cfApps || {}; S.bas.mtas = S.bas.mtas || []; S.bas.tokens = S.bas.tokens || {}; return S.bas; };
  const priv = (sp, root) => { try { return JSON.parse(sp.fs[root + '/.cdsrc-private.json'] || '{}'); } catch (e) { return {}; } };
  const envFile = (sp, root) => { const o = {}; String(sp.fs[root + '/.env'] || '').split('\n').forEach(l => { const m = /^\s*([\w.]+)\s*=\s*(.*)\s*$/.exec(l); if (m) o[m[1]] = m[2].replace(/^'([\s\S]*)'$/, '$1').replace(/^"([\s\S]*)"$/, '$1'); }); return o; };
  const ts = () => new Date().toISOString();

  /* ---------- AI Core credentials of a binding ---------- */
  function keyOfInstance(sa, name, keyName) {
    const i = sa && sa.insts.find(x => x.name === name); if (!i) return { err: `Service instance ${name} not found in the targeted space` };
    i.keys = i.keys || []; let k = keyName ? i.keys.find(x => x.name === keyName) : i.keys[0];
    if (!k) { k = { name: `${name}-key`, created: now() }; i.keys.push(k); }
    if (!k.json) k.json = C.keyJson(i.svc, sa, i);
    return { i, k };
  }

  /* ---------- cds bind ---------- */
  // the credentials behind the bindings of a project: { aicore: {…} } or { err }
  BAS.resolveBindings = (sp, root, profile) => {
    const { c, sa } = BAS.cfTarget(sp); const list = Object.entries((priv(sp, root).requires || {})[`[${profile}]`] || {}).filter(([, b]) => b && b.binding); const r = {}; if (list.length && !c.user) return { err: "Not logged in. Use 'cf login' to log in." };
    for (const [name, b] of list) { const k = keyOfInstance(S.subaccounts.find(x => x.cf && x.cf.org === b.binding.org) || sa, b.binding.instance, b.binding.key); if (k.err) return { err: k.err }; r[name] = k.k.json; }
    return r;
  };
  BAS.cdsBind = (sp, t, root, a, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err');
    let to = null, name = null, prof = 'hybrid';
    a.forEach((x, i) => { if (x === '-2' || x === '--to') to = a[i + 1]; else if (x === '--for' || x === '--profile') prof = a[i + 1]; else if (!x.startsWith('-') && a[i - 1] !== '-2' && a[i - 1] !== '--to' && a[i - 1] !== '--for' && a[i - 1] !== '--profile') name = x; });
    if (!to) { err('Error: specify the service instance with -2 <instance>[:<key>], for example cds bind -2 aicore'); return fin(false); }
    const { c, sa, space } = BAS.cfTarget(sp);
    if (!c.user) { err('[bind] - Error: Not logged in. Use \'cf login\' to log in.'); return fin(false); }
    if (!space) { err('[bind] - Error: No org and space targeted. Use \'cf target -o ORG -s SPACE\'.'); return fin(false); }
    const p = priv(sp, root); p.requires = p.requires || {}; const P = p.requires[`[${prof}]`] = p.requires[`[${prof}]`] || {}; const list = to.split(',').filter(Boolean); const said = [];
    for (const one of list) {
      const [inst, keyName] = one.split(':'); const r = keyOfInstance(sa, inst, keyName);
      if (r.err) { err(`[bind] - Error: ${r.err} (org ${c.org}, space ${c.space}).`); return fin(false); }
      const kind = { destination: 'destinations' }[r.i.svc] || r.i.svc; const svcName = (list.length === 1 && name) || ({ hana: 'db', xsuaa: 'auth' }[kind] || kind);
      P[svcName] = { binding: { type: 'cf', apiEndpoint: c.api, org: c.org, space: c.space, instance: inst, key: r.k.name, resolved: false }, kind, vcap: { name: svcName } }; said.push(`[bind] - Binding ${svcName} to Cloud Foundry managed service ${inst}:${r.k.name} with kind ${kind}.`);
    }
    out('[bind] - Retrieving data from Cloud Foundry...');
    setTimeout(() => { FS.write(sp, root + '/.cdsrc-private.json', JSON.stringify(p, null, 2) + '\n'); out(`${said.join('\n')}\n[bind] - Saving bindings to .cdsrc-private.json in profile ${prof}.\n\nTIP: Run with cloud bindings: cds watch --profile ${prof}`); BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 700);
  };

  /* ---------- cds watch / serve ---------- */
  const rtKey = (sp, port) => `${sp.id}:${port}`;
  BAS.servers = sp => Object.entries(RT).filter(([k]) => k.startsWith(sp.id + ':')).map(([, v]) => v);
  // the server that cds.test starts: development profile, in-memory database, nothing of it counts as a request of yours
  BAS.testServer = async (sp, root, log, env) => {
    const files = FS.files(sp, root); const installed = BAS.installedOf(sp, root); const M = CAP.model(files); if (M.errors.length) throw new Error(M.errors.map(e => `[ERROR] ${e.message.replace(root + '/', '')}`).join('\n'));
    if (!Object.keys(M.services).length) throw new Error(`No service definitions found in ${root}. Pass the project folder to cds.test(), for example cds.test(__dirname + '/..').`);
    const srv = { id: `test:${sp.id}:${root}`, sp: sp.id, root, port: 0, profile: 'development', quiet: true, files: Object.assign({}, files), installed, user: 'anonymous', env: Object.assign(envFile(sp, root), env || {}), logs: [], log };
    srv.conf = CAP.conf(files, root, srv.profile, srv.env); srv.authKind = (srv.conf.requires.auth || {}).kind || 'mocked'; if (srv.env.AICORE_SERVICE_KEY) { try { const k = JSON.parse(srv.env.AICORE_SERVICE_KEY); if (k.clientid && k.serviceurls) srv.ai = k; } catch (e) { /* reported by the call that needs it */ } }
    CAP.start(srv); await srv.ready; return srv;
  };
  BAS.startServer = (sp, t, root, profile, port, watch, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err');
    if (RT[rtKey(sp, port)]) { err(`[cds] - Error: listen EADDRINUSE: address already in use :::${port}\n(Stop the other process with Ctrl+C in its terminal, or use --port)`); return fin(false); }
    const installed = BAS.installedOf(sp, root);
    if (!installed['@sap/cds']) { err(`[cds] - Error: Cannot find module '@sap/cds'\n\nThe project's dependencies are not installed. Run npm install in ${root.replace(BAS.PROJ + '/', '')}.`); return fin(false); }
    const rel = f => f.replace(root + '/', '');
    const srv = { id: rtKey(sp, port), sp: sp.id, root, port, profile, watch, term: t.id, files: sp.fs, installed, user: 'anonymous', env: Object.assign(envFile(sp, root), t.env || {}, t.cmdEnv || {}), penv: Object.assign({}, t.cmdEnv || {}), logs: [], log: s => { srv.logs.push(s); T.print(sp, t, s); } };
    t.busy = { name: watch ? 'cds watch' : 'cds serve', server: srv.id, stop: () => BAS.stopServer(sp, port) };
    const lines = [];
    if (watch) lines.push(`cds serve all --with-mocks --in-memory?${profile !== 'development' ? ` --profile ${profile}` : ''}`, 'live reload enabled for browsers', '', '        ___________________________', '');
    T.stream(sp, t, [...lines], () => {
      t.busy = { name: watch ? 'cds watch' : 'cds serve', server: srv.id, stop: () => BAS.stopServer(sp, port) };
      try {
        const M = CAP.model(FS.files(sp, root));
        if (M.errors.length) { M.errors.forEach(e => err(`[ERROR] ${rel(e.message)}`)); if (watch) { out('\nWaiting for some file changes...'); RT[srv.id] = Object.assign(srv, { failed: true }); t.busy = { name: 'cds watch', server: srv.id, stop: () => BAS.stopServer(sp, port) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } t.busy = null; return fin(false); }
        const xf = BAS.capPlugFiles ? BAS.capPlugFiles(srv, M) : []; out(`[cds] - loaded model from ${M.files.length + 1 + xf.length} file(s):\n\n${M.files.map(f => '  ' + rel(f)).concat(xf.map(f => '  ' + f)).join('\n')}\n  node_modules/@sap/cds/common.cds\n`);
        // bindings
        srv.conf = CAP.conf(sp.fs, root, profile, srv.env); srv.authKind = (srv.conf.requires.auth || {}).kind || (profile === 'production' ? 'none' : 'mocked');
        const p = priv(sp, root); const hy = profile === 'hybrid' ? ((p.requires || {})['[hybrid]'] || {}) : {};
        if (Object.keys(hy).length) {
          out('[cds] - resolving cloud service bindings...');
          const { c, sa } = BAS.cfTarget(sp);
          for (const [name, b] of Object.entries(hy).filter(([, x]) => x && x.binding)) {
            if (!c.user) { err('[cds] - Error: Not logged in. Use \'cf login\' to log in. (needed to resolve the cloud bindings of profile hybrid)'); t.busy = null; return fin(false); }
            const bsa = S.subaccounts.find(x => x.cf && x.cf.org === b.binding.org) || sa;
            const r = keyOfInstance(bsa, b.binding.instance, b.binding.key);
            if (r.err) { err(`[cds] - Error: ${r.err}`); t.busy = null; return fin(false); }
            out(`[cds] - bound ${name} to cf managed service ${b.binding.instance}:${b.binding.key}`);
            if (b.kind === 'aicore') srv.ai = r.k.json; if (/^destinations?$/.test(b.kind)) srv.dest = { sa: bsa, name: b.binding.instance };
            if (b.kind === 'xsuaa' && name === 'auth') { srv.authKind = 'xsuaa'; srv.xsuaa = b.binding.instance; }
            if (b.kind === 'hana') { const hi = bsa.insts.find(x => x.name === b.binding.instance); if (hi && hi.hana) srv.hana = { inst: hi.hana, schema: hi.schema, name, host: r.k.json.host, user: r.k.json.user }; }
          }
        }
        if (srv.env.AICORE_SERVICE_KEY) { try { const k = JSON.parse(srv.env.AICORE_SERVICE_KEY); if (k.clientid && k.serviceurls) srv.ai = srv.ai || k; } catch (e) { err('[cds] - Warning: AICORE_SERVICE_KEY in .env is not valid JSON. Keep the whole service key on one line.'); } }
        out("[cds] - connect using bindings from: { registry: '~/.cds-services.json' }");
        if (srv.hana) { out(`[cds] - connect to db > hana {\n  host: '${srv.hana.host}',\n  port: '443',\n  user: '${srv.hana.user}',\n  schema: '${srv.hana.schema}',\n  encrypt: true\n}`); }
        else out(`[cds] - connect to db > sqlite { url: ':memory:' }`);
        CAP.start(srv);
        if (srv.hana) { try { CAP.hanaLoad(srv); } catch (e) { err(`[cds] - ${e.message}`); } out(''); }
        else { Object.values(srv.M.entities).concat(Object.values(srv.M.extEnts).filter(e => srv.D[e.name])).forEach(e => { if (srv.D[e.name]._csv) out(`  > init from ${rel(srv.D[e.name]._csv)}`); }); out('/> successfully deployed to in-memory database.\n'); }
        out(`[cds] - using auth strategy {\n  kind: '${srv.authKind === 'none' ? 'mocked' : srv.authKind}',\n  impl: 'node_modules/@sap/cds/lib/srv/middlewares/auth/${{ xsuaa: 'jwt-auth', jwt: 'jwt-auth', ias: 'ias-auth', dummy: 'dummy-auth' }[srv.authKind] || 'basic-auth'}'\n}\n`);
        if (srv.authKind === 'xsuaa' && !installed['@sap/xssec']) { err("[cds] - Error: Cannot find '@sap/xssec'. Make sure to install it with 'npm add @sap/xssec'"); t.busy = null; return fin(false); }
        out('[cds] - using new OData adapter');
        const xp = BAS.capPlug ? BAS.capPlug(srv, out, err) : {};
        Object.values(srv.M.services).forEach(s => { if (xp[s.name]) { xp[s.name].before.forEach(l => out(l)); out(`[cds] - serving ${s.short} {\n  at: [ ${[s.path].concat(xp[s.name].at).map(x => `'${x}'`).join(', ')} ],\n  decl: '${rel(s.file)}:${xp[s.name].line || 1}'${s.impl ? `,\n  impl: '${s.impl}'` : ''}\n}`); xp[s.name].after.forEach(l => out(l)); } else out(`[cds] - serving ${s.short} { ${s.impl ? `impl: '${s.impl}', ` : ''}path: '${s.path}' }`); });
        if (srv.custom) out(`[cds] - custom server code: ${srv.custom}`);
        srv.mocks.forEach(s => out(`[cds] - mocking ${s.short} { ${s.impl ? `impl: '${s.impl}', ` : ''}path: '${s.path}' }`));
        (xp._after || []).forEach(l => out(l));
        srv.ready.then(() => {
          out(`\n[cds] - server listening on { url: 'http://localhost:${port}' }\n[cds] - server launched in: ${(800 + Math.random() * 600).toFixed(3)}ms\n[cds] - [ terminate with ^C ]\n`);
          RT[srv.id] = srv; BAS.capPlugListen && BAS.capPlugListen(sp, srv); BAS.notifyPort && BAS.notifyPort(sp, port); BAS.refreshTerm && BAS.refreshTerm(sp, t, true);
        }).catch(e => { err(String(e.message)); delete RT[srv.id]; t.busy = null; fin(false); });
      } catch (e) { err(String(e.message)); delete RT[srv.id]; if (watch) { out('\nWaiting for some file changes...'); RT[srv.id] = Object.assign(srv, { failed: true }); t.busy = { name: 'cds watch', server: srv.id, stop: () => BAS.stopServer(sp, port) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } t.busy = null; fin(false); }
    }, 60);
  };
  BAS.stopServer = (sp, port) => { const k = rtKey(sp, port); const s = RT[k]; if (!s) return; delete RT[k]; BAS.capPlugStop && BAS.capPlugStop(sp, s); const t = (sp.terms || []).find(x => x.id === s.term) || (sp.terms || []).find(x => x.busy && x.busy.server === s.id); if (t) { T.print(sp, t, '^C'); t.busy = null; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); } };
  // file saved: cds watch restarts the server of that project. It looks at the extension: a .yaml or .http file changes nothing
  BAS.watched = path => /\.(?:cds|csn|csv|ts|mjs|cjs|js|json|properties|edmx|xml|env)$|\/srv\/.*\.md$/i.test(path) && !/\/(node_modules|gen|mta_archives)\/|\/package-lock\.json$/.test(path);
  BAS.onSave = (sp, path) => {
    BAS.servers(sp).filter(s => s.watch && path.startsWith(s.root + '/') && BAS.watched(path)).forEach(s => {
      const t = (sp.terms || []).find(x => x.id === s.term) || (sp.terms || []).find(x => x.busy && x.busy.server === s.id); if (!t) return; delete RT[s.id];
      T.print(sp, t, `\n[cds] - restarting... (${path.replace(s.root + '/', '')} changed)\n`);
      t.busy = null; t.cmdEnv = s.penv || {}; BAS.capPlugStop && BAS.capPlugStop(sp, s); BAS.startServer(sp, t, s.root, s.profile, s.port, true, () => {});
    });
  };

  /* ---------- HTTP ---------- */
  const parseUrl = u => { const m = /^(?:(https?):\/\/)?(?:([^/@]*)@)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(u); return m ? { proto: m[1] || 'http', cred: m[2], host: m[3], port: m[4] ? +m[4] : (m[1] === 'https' ? 443 : 80), path: m[5] || '/' } : null; };
  BAS.http = async (sp, method, url, body, headers = {}, user) => {
    const u = parseUrl(url); if (!u) throw new Error(`curl: (3) URL using bad/illegal format or missing URL`);
    // HEAD: CAP apps and SAP S/4HANA know it, the other practice hosts get it as GET
    const verb = method; if (method === 'HEAD' && !(window.S4API && u.host === S4API.HOST)) method = 'GET';
    if (u.cred !== undefined && !user) user = decodeURIComponent(u.cred); if (u.cred !== undefined) url = url.replace(u.cred + '@', ''); // http://alice:@localhost:4004/…
    const form = body && body.__multipart ? body : undefined; // a form with files (curl -F): only the simulated APIs read it
    let data = form ? undefined : body; if (typeof data === 'string' && data.trim()) { try { data = JSON.parse(data); } catch (e) { if (!/x-www-form-urlencoded/.test(headers['content-type'] || '') && !/grant_type/.test(data)) throw new Error('400 Bad Request: the body is not valid JSON'); } }
    // other simulated hosts registered in AIC.ext (Integration Suite gateway, Developer Hub, practice backends)
    // a token request with the client id of a key that has its own clientid (XSUAA of an app, SAP AI Core) is not for the AIC.ext hosts (Document AI keys share the XSUAA host)
    const formT = typeof body === 'string' && /(^|&)grant_type=|(^|&)client_id=/.test(body) ? Object.fromEntries(body.split('&').map(x => { const k = x.indexOf('='); const d = t => { try { return decodeURIComponent(t.replace(/\+/g, ' ')); } catch (e) { return t; } }; return k < 0 ? [x, ''] : [d(x.slice(0, k)), d(x.slice(k + 1))]; })) : {};
    const cidU = String(user || '').split(':')[0] || formT.client_id || ''; const ownKey = /\/oauth\/token/.test(u.path) && cidU && S.subaccounts.some(sa => (sa.insts || []).some(i => (i.keys || []).some(k => k.json && typeof k.json === 'object' && k.json.clientid === cidU)));
    if (!ownKey && window.AIC && AIC.extHost && AIC.extHost(u.host)) { const h = Object.assign({}, headers); if (user) h.authorization = 'Basic ' + btoa(String(user)); const r = await AIC.request({ method, url: /^https?:/.test(url) ? url : 'https://' + url, headers: h, body: form || (typeof body === 'string' && body.trim() ? body : undefined), via: 'curl' }); if (r.status) return { status: r.status, headers: r.headers || {}, body: r.body == null ? '' : r.body }; } // not answered there (e.g. an XSUAA host shared with a Document AI key): the normal routes below
    // SAP AI Core: its token URL and AI_API_URL answer through the same REST layer as the API client and the notebooks
    if (window.AIC && AIC.keys) { const hk = x => { try { return new URL(x).host.toLowerCase(); } catch (e) { return ''; } };
      const ks = AIC.keys(); const cid0 = user ? String(user).split(':')[0] : ((/client_id=([^&\s]+)/.exec(String(body || '')) || [])[1] || ''); const isTok = ks.some(k => hk(k.j.url) === u.host && (!cid0 || decodeURIComponent(cid0) === k.j.clientid)) && /\/oauth\/token/.test(u.path); /* the same XSUAA host also issues tokens for other service keys (app bindings): those go on below */ const isApi = ks.some(k => hk((k.j.serviceurls || {}).AI_API_URL) === u.host);
      if (isTok || isApi) { const h = Object.assign({}, headers); if (user) h.authorization = 'Basic ' + btoa(String(user)); const full = /^https?:/.test(url) ? url : 'https://' + url;
        const r = AIC.request({ method, url: full, headers: h, body: form || (typeof body === 'string' && body.trim() ? (isTok ? body : data) : undefined), via: 'curl' });
        if (!r.status) throw new Error(`curl: (6) Could not resolve host: ${u.host}`);
        return { status: r.status, headers: r.headers || {}, body: r.body == null ? '' : r.body }; } }
    // the SAML metadata of a subaccount
    const meta = method === 'GET' && window.Cockpit && Cockpit.samlAt && Cockpit.samlAt(u.host, u.path.split('?')[0]); if (meta) return meta;
    // xsuaa token endpoint
    if (/\.authentication\.(cert\.)?[\w-]+\.hana\.ondemand\.com$/.test(u.host) && /\/oauth\/token/.test(u.path)) {
      const qs = u.path.split('?')[1]; const form = Object.assign(qs ? Object.fromEntries(new URLSearchParams(qs)) : {}, data && typeof data === 'object' ? data : formT); return XSUAA.token(form, user || (/^Basic\s+/i.test(headers.authorization || '') ? (b => b ? `${b.user}:${b.password}` : '')(CAP.basic(headers.authorization)) : ''));
    }
    // local servers
    if (u.host === 'localhost' || u.host === '127.0.0.1' || /^port-\d+-/.test(u.host)) {
      const port = u.host.startsWith('port-') ? +u.host.split('-')[1] : u.port === 80 ? 4004 : u.port;
      const s = RT[rtKey(sp, port)]; if (!s || s.failed) throw new Error(`curl: (7) Failed to connect to localhost port ${port} after 0 ms: Couldn't connect to server`);
      if (user && !headers.authorization) headers = Object.assign({}, headers, { authorization: 'Basic ' + user }); const bc = CAP.basic(headers.authorization); s.user = bc ? bc.user : headers.authorization ? 'alice' : 'anonymous';
      return s.handle ? s.handle(method, u.path, data, headers) : CAP.handle(s, verb, u.path, data, headers);
    }
    // deployed apps
    const app = !/\.apps\.internal$/i.test(u.host) && BAS.findCfApp(u.host, u.path); /* internal routes are for apps in Cloud Foundry only */ if (app) return BAS.cfRequest(app, verb, u.path, data, headers, u.host);
    const none = BAS.cfNoApp(u.host, u.path); if (none) return none;
    throw new Error(`curl: (6) Could not resolve host: ${u.host}`);
  };

  /* ---------- HANA (HDI) ---------- */
  function hanaOf(sa) { const hs = (typeof HC !== 'undefined') ? HC.ensure().insts.filter(i => i.sa === sa.id && i.type === 'SAP HANA Database') : []; return hs.find(i => i.state === 'Running') || hs[0] || null; }
  function hdiDeploy(sa, inst, schema, M, files, root, log) {
    const db = HC.db(inst); const run = sql => { const r = HSQL.run(db, inst, sql); const e = r.find(x => x.type === 'err'); if (e) throw new Error(`Error: com.sap.hana.di.table: ${e.text} [8250009]`); return r; };
    if (!db.schemas[schema]) run(`CREATE SCHEMA "${schema}"`);
    Object.values(M.entities).forEach(e => {
      const tn = e.name.replace(/\./g, '_').toUpperCase(); const cols = CAP.columns(e);
      const ex = db.schemas[schema].tables[tn]; const same = ex && ex.cols.length === cols.length && cols.every((f, k) => ex.cols[k] && ex.cols[k].name === f.name.toUpperCase());
      if (same) log(`Deploying "src/gen/${tn}.hdbtable"... unchanged (data kept)`);
      else {
        if (ex) run(`DROP TABLE "${schema}"."${tn}"`);
        run(`CREATE COLUMN TABLE "${schema}"."${tn}" (${cols.map(f => `"${f.name.toUpperCase()}" ${BAS.sqlType(f.type)}`).join(', ')}, PRIMARY KEY ("${CAP.keyOf(e).toUpperCase()}"))`);
        log(`Deploying "src/gen/${tn}.hdbtable"... ok`);
      }
      const csv = Object.keys(files).find(f => f.startsWith(root + '/') && /\/db\/data\//.test(f) && f.endsWith('/' + e.name.replace(/\.(?=[^.]*$)/, '-') + '.csv'));
      if (csv) { if (same) run(`DELETE FROM "${schema}"."${tn}"`); const rows = CAP.csv(files[csv]); rows.forEach(r => { const vals = cols.map(f => { const v = r[f.name] === undefined ? CAP.dflt(f) : r[f.name]; if (v === undefined || v === null || v === '') return 'NULL'; if (f.vec) return `TO_REAL_VECTOR('${v}')`; return /INTEGER|DECIMAL|DOUBLE|BIGINT|SMALLINT|TINYINT/.test(BAS.sqlType(f.type)) ? Number(v) : `'${String(v).replace(/'/g, "''")}'`; }); run(`INSERT INTO "${schema}"."${tn}" VALUES (${vals.join(', ')})`); }); log(`Deploying "src/gen/data/${e.name.replace(/\.(?=[^.]*$)/, '-')}.hdbtabledata"... ok (${rows.length} rows)`); }
    });
  }
  BAS.deployHana = (sp, t, root, instName, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err');
    const { c, sa, space } = BAS.cfTarget(sp); if (!c.user || !space) { err('[cds] - Error: cds deploy --to hana uses the Cloud Foundry CLI. Log in and target a space first (cf login).'); return fin(false); }
    const pkg = BAS.pkgOf(sp, root); const M = CAP.model(FS.files(sp, root)); if (M.errors.length) { M.errors.forEach(e => err(`[ERROR] ${e.message}`)); return fin(false); }
    const hana = hanaOf(sa); if (!hana || hana.state !== 'Running') { err(`[cds] - Error: Creating service instance failed: There is no running SAP HANA Cloud database instance in subaccount ${sa.name} (org ${c.org}). Create or start one in SAP HANA Cloud Central.`); return fin(false); }
    const name = instName || `${pkg.name}-db`;
    let i = sa.insts.find(x => x.name === name);
    t.busy = { name: 'cds deploy' };
    T.stream(sp, t, ['[cds] - building project with { target: \'gen\', tasks: [ { src: \'db\', for: \'hana\' } ] }', 'done > wrote output to: gen/db', `[cds] - using container ${name}`,
      () => { if (!i) { i = { id: guid(), name, svc: 'hana', plan: 'hdi-shared', env: 'Cloud Foundry', space: c.space, status: 'Created', created: now(), keys: [], bindings: [], schema: guid().replace(/-/g, '').toUpperCase().slice(0, 32), hana: hana.id }; sa.insts.push(i); return `[cds] - creating service instance ${name} (hana:hdi-shared)... done`; } return `[cds] - service instance ${name} exists`; },
      () => { if (!i.keys.length) i.keys.push({ name: `${name}-key`, created: now(), json: { host: HC.host(hana), port: '443', schema: i.schema, user: i.schema + '_RT', password: uid() + uid(), hdi_user: i.schema + '_DT', certificate: '-----BEGIN CERTIFICATE-----…' } }); return `[cds] - creating service key ${name}-key... done`; },
      () => 'Deploying to the container "' + i.schema + '"...',
      () => { const lines = []; hdiDeploy(sa, hana, i.schema, M, sp.fs, root, l => lines.push(l)); return lines.join('\n'); },
      () => { const p = priv(sp, root); p.requires = p.requires || {}; p.requires['[hybrid]'] = p.requires['[hybrid]'] || {}; p.requires['[hybrid]'].db = { binding: { type: 'cf', apiEndpoint: c.api, org: c.org, space: c.space, instance: name, key: `${name}-key`, resolved: false }, kind: 'hana', vcap: { name: 'db' } }; FS.write(sp, root + '/.cdsrc-private.json', JSON.stringify(p, null, 2) + '\n'); return `Deployment to container ${i.schema} done [Deployment ID: none].\n[cds] - Saving bindings to .cdsrc-private.json in profile hybrid.\n\nTIP: The tables are in SAP HANA Cloud instance ${hana.name}, schema ${i.schema}. See them in SAP HANA Database Explorer.`; }],
      () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 220);
  };

  /* ---------- MTA deploy (cf deploy) ---------- */
  const yamlBlocks = (y, section) => { const s = y.indexOf('\n' + section + ':'); if (s < 0) return []; const rest = y.slice(s + section.length + 2); const end = rest.search(/\n[A-Za-z_-]+:/); const body = end < 0 ? rest : rest.slice(0, end); return body.split(/\n\s{2}-\s+name:\s*/).slice(1).map(b => { const name = b.split('\n')[0].trim(); const g = k => (new RegExp(`\\n\\s*${k}:\\s*([^\\n]+)`).exec(b) || [])[1]; const req = [...b.matchAll(/requires:[ \t]*\n((?:[ \t]+-[ \t]*name:[ \t]*\S+[^\n]*(?:\n|$))+)/g)].flatMap(m => [...m[1].matchAll(/name:\s*(\S+)/g)].map(x => x[1])); return { name, type: g('type'), path: g('path'), service: g('service'), plan: g('service-plan'), serviceName: g('service-name'), memory: g('memory'), requires: req }; }); };
  BAS.memMB = s => { const x = /^\s*(\d+(?:\.\d+)?)\s*([MG])B?\s*$/i.exec(String(s || '').replace(/['"]/g, '')); return x ? Math.round(x[1] * (/g/i.test(x[2]) ? 1024 : 1)) : 0; }; // '512M', '1G' in MB
  // the app behind an address: the routes of the spaces decide, not the name of the app. The longest path wins. With several apps on one route
  // the requests (they come with a path) take turns between the running ones, as the router of Cloud Foundry does it
  const TURN = {};
  const routeFor = (host, path) => {
    const [h, ...d] = String(host || '').toLowerCase().split('.'); const dom = d.join('.'); const p = String(path || '').split('?')[0]; let hit = null;
    S.subaccounts.forEach(sa => ((sa.cf || {}).spaces || []).forEach(sp => (sp.routes || []).forEach(r => {
      const rp = r.path || ''; if (r.host !== h || (dom && r.domain !== dom) || (rp && p && p !== rp && !p.startsWith(rp + '/'))) return;
      if (!hit || (p ? rp.length > (hit.r.path || '').length : rp.length < (hit.r.path || '').length)) hit = { r, sp };
    })));
    return hit;
  };
  BAS.findCfApp = (host, path) => {
    const hit = routeFor(host, path); const st = BAS.store();
    const apps = hit ? hit.r.apps.map(n => hit.sp.apps.find(a => a.name === n)).filter(a => a && st.cfApps[a.id]) : []; if (!apps.length) return undefined;
    const on = apps.filter(a => a.state === 'Started' && !a.crash && a.n !== 0); const n = path && on.length > 1 ? (TURN[hit.r.id] = (TURN[hit.r.id] || 0) + 1) - 1 : 0;
    return st.cfApps[(on.length ? on[n % on.length] : apps[0]).id];
  };
  // the address that is kept for an app is one of its routes, also after somebody unmapped or deleted the first one
  BAS.cfRouteSync = sp => sp.apps.forEach(a => { const rec = BAS.store().cfApps[a.id]; const mine = rec ? (sp.routes || []).filter(r => r.apps.includes(a.name)) : []; if (!mine.length || mine.some(r => r.host === rec.host)) return; const r = mine[0]; rec.host = r.host; rec.url = `https://${r.host}.${r.domain}${r.path || ''}`; });
  // the router knows every address of its domain: without a route 404, with an app that MyBTP cannot run (uploaded in the cockpit) 502
  const CF_HOST = /^[\w-]+\.(cert\.)?cfapps\.[\w-]+\.hana\.ondemand\.com$/i; const plain = (status, why, body) => ({ status, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-cf-routererror': why }, body });
  BAS.cfNoApp = (host, path) => { if (!CF_HOST.test(host)) return null; const hit = routeFor(host, path); const up = hit && hit.sp.apps.some(a => hit.r.apps.includes(a.name) && a.state === 'Started');
    return up ? plain(502, 'endpoint_failure', '502 Bad Gateway: Registered endpoint failed to handle the request.') : plain(404, 'unknown_route', `404 Not Found: Requested route ('${host}') does not exist.`); };
  // the security descriptor of an xsuaa resource: the file of parameters.path merged with parameters.config (config wins)
  function xsDescriptor(meta, name) {
    let Y = null; try { Y = IS.yaml(meta.mta); } catch (e) { throw new Error(`Error: Error parsing the deployment descriptor mta.yaml: ${e.message}`); }
    const pr = (((Y || {}).resources || []).find(x => x && x.name === name) || {}).parameters || {}; let d = {};
    if (pr.path) { const f = (meta.root + '/' + String(pr.path).replace(/^\.\//, '')); if (meta.snapshot[f] === undefined) throw new Error(`Error: The file ${pr.path} of resource "${name}" is not in the archive`); try { d = JSON.parse(meta.snapshot[f]); } catch (e) { throw new Error(`Error: The file ${pr.path} of resource "${name}" is not valid JSON: ${e.message}`); } }
    return Object.assign({}, d, pr.config || {});
  }
  BAS.mtaDeploy = (sp, t, a, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err'); const ops = sp.mtaOps = sp.mtaOps || {}; const val = n => (a.includes(n) ? a[a.indexOf(n) + 1] || '' : ''); let id = guid();
    // cf deploy -i <operation ID> -a abort | retry: what to do with a deployment that failed
    if (a.includes('-i')) {
      id = val('-i'); const act = val('-a'); if (!ops[id]) { err(`Error: there is no failed operation with the ID ${id}\nFAILED`); return fin(false); } if (!['abort', 'retry'].includes(act)) { err('Error: say what to do with the operation: -a abort or -a retry\nFAILED'); return fin(false); }
      out(`Executing action "${act}" on operation ${id}...\nOK`); a = [ops[id]]; delete ops[id]; if (act === 'abort') { save(); return fin(); }
    }
    const file = a.find(x => !x.startsWith('-')); if (!file) { err('Error: missing MTA archive argument. Usage: cf deploy MTA_ARCHIVE'); return fin(false); }
    const p = FS.resolve(t.cwd, file); const meta = (sp.mtar || {})[p];
    if (!FS.isFile(sp, p)) { err(`Error: Could not find file ${file}: no such file or directory\nFAILED`); return fin(false); }
    if (!meta) { err(`Error: ${file} is not a valid MTA archive. Build it with mbt build.\nFAILED`); return fin(false); }
    const { c, sa, space } = BAS.cfTarget(sp); t.busy = { name: 'cf deploy' };
    // cf dmol gets the log of the last deployments
    const log = []; sp.mtaLogs = Object.fromEntries(Object.entries(sp.mtaLogs || {}).slice(-3)); const keep = state => { sp.mtaLogs[id] = { mta: meta.id, type: 'DEPLOY', state, at: now(), space: c.space, org: c.org, log }; save(); };
    const logged = BAS.mtaSteps({ meta, file, path: p, c, sa, space, id }).map(s => () => { try { const r = typeof s === 'function' ? s() : s; if (r) log.push([now(), r]); return r || (s === '' ? ' ' : r); } catch (e) { log.push([now(), e.message]); throw e; } });
    T.stream(sp, t, logged, () => { keep('FINISHED'); fin(); }, 260, () => { ops[id] = p; keep('ERROR'); fin(false); });
  };
  // the steps of a deployment: texts, or functions that do something and return their output (or throw). With idle (blue-green) the
  // version that is live keeps running when the new one crashes
  BAS.mtaSteps = ({ meta, file, path: p, c, sa, space, id, idle }) => {
    C.cfEnsure && C.cfEnsure(sa); const old = BAS.store().mtas.find(x => x.id === meta.id && x.org === c.org && x.space === c.space);
    const y = meta.mta; const mods = yamlBlocks(y, 'modules'); const res = yamlBlocks(y, 'resources');
    const procId = id || guid(); const dom = `cfapps.${sa.region}.hana.ondemand.com`; const slug = s => s.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const steps = [`Deploying multi-target app archive ${file.replace(/^.*\/(mta_archives\/)/, '$1')} in org ${c.org} / space ${c.space} as ${c.user}...`, '', 'Uploading 1 files...', `  ${p}`, 'OK', `Operation ID: ${procId}`, `Deploying in org "${c.org}" and space "${c.space}"`, 'Detected MTA schema version: "3"', old ? `Detected deployed MTA version: "${old.version}"` : 'No deployed MTA detected - this is initial deployment', `Detected new MTA version: "${meta.ver}"`];
    const created = {};
    const vcapOf = names => { const v = {}; names.forEach(n => { const r = res.find(x => x.name === n); if (!r) return; const inst = created[n]; if (!inst) return; if (!inst.keys || !inst.keys.length) { inst.keys = inst.keys || []; } const cred = inst.svc === 'hana' ? { schema: inst.schema, host: (HC.inst(inst.hana) ? HC.host(HC.inst(inst.hana)) : ''), port: '443' } : C.keyJson(inst.svc, sa, inst); (v[inst.svc] = v[inst.svc] || []).push({ name: inst.name, label: inst.svc, plan: inst.plan, credentials: inst.svc === 'aicore' ? ((inst.keys[0] && inst.keys[0].json) || cred) : cred }); }); return v; };
    res.forEach(r => {
      steps.push(() => {
        if (r.type === 'org.cloudfoundry.existing-service') { const ex = sa.insts.find(x => x.name === (r.serviceName || r.name)); if (!ex) throw new Error(`Error: Service instance "${r.serviceName || r.name}" does not exist in space "${c.space}". The resource ${r.name} is of type org.cloudfoundry.existing-service; create the instance first or change the resource type.\nProcess failed.\nUse "cf deploy -i ${procId} -a abort" to abort the process.`); created[r.name] = ex; return `Service "${ex.name}" is existing; it will be bound`; }
        const svc = r.type === 'com.sap.xs.hdi-container' ? 'hana' : r.service; const plan = r.type === 'com.sap.xs.hdi-container' ? 'hdi-shared' : r.plan;
        if (svc === 'hana') { const h = hanaOf(sa); if (!h || h.state !== 'Running') throw new Error(`Error creating service "${r.name}" from offering "hana" and plan "hdi-shared": Service broker error: There is no running SAP HANA Cloud database in subaccount ${sa.name}. Create or start one in SAP HANA Cloud Central.\nProcess failed.`); }
        else if (!sa.ents.some(e => e.svc === svc && e.plan === plan)) throw new Error(`Error creating service "${r.name}" from offering "${svc}" and plan "${plan}": Service plan ${plan} of offering ${svc} not found. Add the entitlement ${svc} (${plan}) to subaccount ${sa.name}.\nProcess failed.`);
        let inst = sa.insts.find(x => x.name === r.name); const isNew = !inst; const desc = svc === 'xsuaa' ? xsDescriptor(meta, r.name) : null;
        const secure = i => { if (desc) { try { XSUAA.apply(sa, i, desc, { org: c.org, space: c.space }); } catch (e) { if (isNew) sa.insts = sa.insts.filter(x => x !== i); throw new Error(`Error ${isNew ? 'creating' : 'updating'} service "${r.name}" from offering "xsuaa" and plan "${plan}": Service broker error: Service broker xsuaa failed with: org.springframework.cloud.servicebroker.exception.ServiceBrokerException: ${e.message}\nProcess failed.`); } } };
        if (!inst) { inst = { id: guid(), name: r.name, svc, plan, env: 'Cloud Foundry', space: c.space, status: 'Created', created: now(), keys: [], bindings: [] }; if (svc === 'hana') { const h = hanaOf(sa); inst.hana = h.id; inst.schema = guid().replace(/-/g, '').toUpperCase().slice(0, 32); } sa.insts.push(inst); secure(inst); created[r.name] = inst; return `Creating service "${r.name}" from MTA resource "${r.name}"...`; }
        secure(inst); created[r.name] = inst; return `Updating service "${r.name}"...`;
      });
    });
    mods.forEach(m => {
      const cfName = m.name; const host = slug(`${c.org}-${c.space}-${cfName}`).slice(0, 63);
      steps.push(() => {
        let ap = space.apps.find(x => x.name === cfName); const mem = BAS.memMB(m.memory) || 256; if (ap && m.memory) ap.mem = mem;
        if (!ap) { ap = { id: guid(), name: cfName, state: 'Stopped', mem, disk: 1024, n: 1, buildpack: 'nodejs_buildpack', created: ts(), env: {}, logs: [], events: [] }; space.apps.push(ap); C.cfEv(space, 'audit.app.create', cfName, 'app', ap, `instances: 1, memory: ${mem}, state: STOPPED`); }
        return `${BAS.store().cfApps[ap.id] ? 'Updating' : 'Creating'} application "${cfName}" from MTA module "${m.name}"...`;
      });
      m.requires.filter(n => res.some(r => r.name === n)).forEach(n => steps.push(() => { const inst = created[n]; const ap = space.apps.find(x => x.name === cfName); inst.bindings = inst.bindings || []; if (!inst.bindings.some(b => b.app === cfName)) inst.bindings.push({ app: cfName, name: `${cfName}-${inst.name}`, created: now() }); return `Binding service instance "${inst.name}" to application "${cfName}"...`; }));
      steps.push(`Uploading application "${cfName}"...`, `Started async upload of application "${cfName}"`, `Staging application "${cfName}"...`);
      if (m.type === 'hdb') steps.push(`Executing task "deploy" on application "${cfName}"...`, () => { const db = created[m.requires.find(n => created[n] && created[n].svc === 'hana')]; if (!db) return 'Warning: no HDI container bound'; const lines = []; const M = CAP.model(meta.snapshot); hdiDeploy(sa, HC.inst(db.hana), db.schema, M, meta.snapshot, meta.root, l => lines.push('   ' + l)); return lines.join('\n'); }, () => { const ap = space.apps.find(x => x.name === cfName); ap.state = 'Stopped'; ap.logs.push({ t: ts(), type: 'STDOUT', src: '[APP/TASK/deploy/0]', msg: 'Deployment to container done' }); return `Application "${cfName}" stopped`; });
      else steps.push(() => {
        const ap = space.apps.find(x => x.name === cfName); const used = space.apps.filter(x => x.state === 'Started' && x !== ap).reduce((n, x) => n + x.mem * x.n, 0); const limit = (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY') || { qty: 0 }).qty * 1024;
        if (used + ap.mem * (ap.n || 1) > limit) throw new Error(`Error staging application "${cfName}": memory quota exceeded. The org has ${limit} MB, ${used} MB are in use. Add Cloud Foundry Runtime (MEMORY) entitlement in the cockpit.\nProcess failed.`);
        const rt = (space.routes || []).find(r => r.host === host && !r.path); if (!rt) { space.routes.push({ id: guid(), host, domain: dom, path: '', apps: [cfName] }); C.cfEv(space, 'audit.route.create', `${host}.${dom}`, 'route'); } else if (!rt.apps.includes(cfName)) rt.apps.push(cfName);
        const all = BAS.store().cfApps; const live = idle && ap.state === 'Started' && !ap.crash ? all[ap.id] : null; ap.state = 'Started'; ap.started = now();
        const reqNames = m.requires; const vcap = vcapOf(reqNames);
        all[ap.id] = { id: ap.id, name: cfName, sa: sa.id, org: c.org, space: c.space, host, url: `https://${host}.${dom}`, root: meta.root, files: meta.snapshot, vcap, auth: !!vcap.xsuaa, commit: meta.commit || '', ai: vcap.aicore ? vcap.aicore[0].credentials : null, hana: vcap.hana ? { inst: created[reqNames.find(n => created[n] && created[n].svc === 'hana')].hana, schema: created[reqNames.find(n => created[n] && created[n].svc === 'hana')].schema } : null, deployed: now() };
        C.cfEv(space, 'audit.app.start', cfName, 'app', ap); BAS.cfBoot(ap);
        if (ap.crash) {
          if (live) { all[ap.id] = live; BAS.cfBoot(ap); }
          throw new Error(`Starting application "${cfName}"...\nError starting application "${cfName}": it crashed right after its start. The reason is in its log: cf logs ${cfName} --recent${live ? '\nThe version that was live before keeps running.' : ''}\nProcess failed.\nUse "cf deploy -i ${procId} -a abort" to abort the process.\nUse "cf deploy -i ${procId} -a retry" to retry the process.`);
        }
        return `Starting application "${cfName}"...\nApplication "${cfName}" started and available at "${host}.${dom}"`;
      });
    });
    steps.push(() => { const st = BAS.store(); st.mtas = st.mtas.filter(x => !(x.id === meta.id && x.org === c.org && x.space === c.space)); st.mtas.push({ id: meta.id, version: meta.ver, org: c.org, space: c.space, at: now(), apps: mods.map(m => m.name), services: res.filter(r => r.type !== 'org.cloudfoundry.existing-service').map(r => r.name) }); return `Process finished.\nUse "cf dmol -i ${procId}" to download the logs of the process.`; });
    return steps;
  };
  // what the router answers for an app without a running instance: a stopped app has no route any more, a crashed one has no endpoint
  BAS.cfOff = (rec, sa, ap, host) => {
    const at = `Requested route ('${host || `${rec.host}.cfapps.${sa.region}.hana.ondemand.com`}')`; const no = plain;
    return ap.state !== 'Started' || ap.n === 0 ? no(404, 'unknown_route', `404 Not Found: ${at} does not exist.`) : ap.crash ? no(503, 'no_endpoints', `503 Service Unavailable: ${at} has no available endpoints.`) : null;
  };
  // starts a deployed CAP app from its archive, with the files that the build ships (srv.built). A missing module, an error in a handler file or in init()
  // ends the process: the app has crashed until it is started or deployed again. The part up to srv.ready runs at once, so a deployment sees the crash
  // what a running app reads in VCAP_APPLICATION
  BAS.cfVcapApp = (rec, ap) => { const sa = S.subaccounts.find(x => x.id === rec.sa); const sp = sa && sa.cf.spaces.find(s => s.name === rec.space); return sp ? C.cfVcap(sa, sp, ap).application : {}; };
  BAS.cfBoot = async ap => {
    const rec = BAS.store().cfApps[ap.id]; const id = 'cf:' + ap.id; delete RT[id]; delete ap.crash; if (!rec) return;
    const log = (msg, type = 'STDOUT') => { String(msg).split('\n').forEach(l => ap.logs.push({ t: ts(), type, src: '[APP/PROC/WEB/0]', msg: l })); if (ap.logs.length > 200) ap.logs.splice(0, ap.logs.length - 200); };
    const pkg = (() => { try { return JSON.parse(rec.files[rec.root + '/package.json']); } catch (e) { return {}; } })();
    const installed = Object.fromEntries(Object.keys({ ...(pkg.dependencies || {}) }).map(k => [k, '1'])); const xs = rec.auth && rec.vcap.xsuaa ? rec.vcap.xsuaa[0].name : '';
    const srv = { id, root: rec.root, built: true, profile: 'production', files: rec.files, installed, ai: rec.ai, hana: rec.hana ? Object.assign({ name: 'db' }, rec.hana) : null, dest: (rec.vcap || {}).destination ? { sa: S.subaccounts.find(x => x.id === rec.sa), name: rec.vcap.destination[0].name } : null, app: rec.name, authKind: rec.auth ? 'xsuaa' : 'none', xsuaa: xs, env: Object.assign({}, ap.env, { VCAP_SERVICES: JSON.stringify(rec.vcap || {}), VCAP_APPLICATION: JSON.stringify(BAS.cfVcapApp(rec, ap)) }), logs: [], log };
    const crash = (e, known) => { if (RT[id] === srv) delete RT[id]; ap.crash = String(e.message || e); if (!known) ap.crash.split('\n').forEach(l => log(l, 'STDERR')); log('Exit status 1'); };
    if (rec.hana) log(`[cds] - connect to db > hana { schema: '${rec.hana.schema}' }`); log(`[cds] - using auth strategy { kind: '${rec.auth ? 'xsuaa' : 'mocked'}' }`);
    try { CAP.start(srv); } catch (e) { return crash(e); }
    RT[id] = srv; Object.values(srv.M.services).forEach(s => log(`[cds] - serving ${s.short} { ${s.impl ? `impl: '${s.impl}', ` : ''}path: '${s.path}' }`));
    try { await srv.ready; log("[cds] - server listening on { url: 'http://localhost:8080' }"); } catch (e) { crash(e, true); }
  };
  // a request to a deployed app: after a reload of the page its runtime starts again on the first request
  BAS.cfRequest = async (rec, method, path, data, headers, host) => {
    const sa = S.subaccounts.find(x => x.id === rec.sa); const space = sa && sa.cf.spaces.find(s => s.name === rec.space); const ap = space && space.apps.find(a => a.id === rec.id);
    if (!ap) return { status: 404, headers: { 'content-type': 'text/plain' }, body: `404 Not Found: Requested route ('${host || rec.host}') does not exist.` };
    const off = BAS.cfOff(rec, sa, ap, host); if (off) return off; const id = 'cf:' + rec.id;
    if (!RT[id]) await BAS.cfBoot(ap); else await RT[id].ready.catch(() => {});
    if (ap.crash) { save(); return BAS.cfOff(rec, sa, ap, host); }
    const r = await CAP.handle(RT[id], method, path, data, headers); save(); return r;
  };
})();
