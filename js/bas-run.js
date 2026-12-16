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
    if (!k.json) k.json = C.keyJson(i.svc, sa);
    return { i, k };
  }

  /* ---------- cds bind ---------- */
  BAS.cdsBind = (sp, t, root, a, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err');
    let to = null, name = null, prof = 'hybrid';
    a.forEach((x, i) => { if (x === '-2' || x === '--to') to = a[i + 1]; else if (x === '--for' || x === '--profile') prof = a[i + 1]; else if (!x.startsWith('-') && a[i - 1] !== '-2' && a[i - 1] !== '--to' && a[i - 1] !== '--for' && a[i - 1] !== '--profile') name = x; });
    if (!to) { err('Error: specify the service instance with -2 <instance>[:<key>], for example cds bind -2 aicore'); return fin(false); }
    const { c, sa, space } = BAS.cfTarget(sp);
    if (!c.user) { err('[bind] - Error: Not logged in. Use \'cf login\' to log in.'); return fin(false); }
    if (!space) { err('[bind] - Error: No org and space targeted. Use \'cf target -o ORG -s SPACE\'.'); return fin(false); }
    const [inst, keyName] = to.split(':'); const r = keyOfInstance(sa, inst, keyName);
    if (r.err) { err(`[bind] - Error: ${r.err} (org ${c.org}, space ${c.space}).`); return fin(false); }
    const kind = { aicore: 'aicore', xsuaa: 'xsuaa', hana: 'hana', destination: 'destination' }[r.i.svc] || r.i.svc;
    const svcName = name || (kind === 'hana' ? 'db' : kind); const p = priv(sp, root); p.requires = p.requires || {}; p.requires[`[${prof}]`] = p.requires[`[${prof}]`] || {};
    p.requires[`[${prof}]`][svcName] = { binding: { type: 'cf', apiEndpoint: c.api, org: c.org, space: c.space, instance: inst, key: r.k.name, resolved: false }, kind, vcap: { name: svcName } };
    out('[bind] - Retrieving data from Cloud Foundry...');
    setTimeout(() => { FS.write(sp, root + '/.cdsrc-private.json', JSON.stringify(p, null, 2) + '\n'); out(`[bind] - Binding ${svcName} to Cloud Foundry managed service ${inst}:${r.k.name} with kind ${kind}.\n[bind] - Saving bindings to .cdsrc-private.json in profile ${prof}.\n\nTIP: Run with cloud bindings: cds watch --profile ${prof}`); BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 700);
  };

  /* ---------- cds watch / serve ---------- */
  const rtKey = (sp, port) => `${sp.id}:${port}`;
  BAS.servers = sp => Object.entries(RT).filter(([k]) => k.startsWith(sp.id + ':')).map(([, v]) => v);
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
        const p = priv(sp, root); const hy = profile === 'hybrid' ? ((p.requires || {})['[hybrid]'] || {}) : {};
        if (Object.keys(hy).length) {
          out('[cds] - resolving cloud service bindings...');
          const { c, sa } = BAS.cfTarget(sp);
          for (const [name, b] of Object.entries(hy)) {
            if (!c.user) { err('[cds] - Error: Not logged in. Use \'cf login\' to log in. (needed to resolve the cloud bindings of profile hybrid)'); t.busy = null; return fin(false); }
            const bsa = S.subaccounts.find(x => x.cf && x.cf.org === b.binding.org) || sa;
            const r = keyOfInstance(bsa, b.binding.instance, b.binding.key);
            if (r.err) { err(`[cds] - Error: ${r.err}`); t.busy = null; return fin(false); }
            out(`[cds] - bound ${name} to cf managed service ${b.binding.instance}:${b.binding.key}`);
            if (b.kind === 'aicore') srv.ai = r.k.json;
            if (b.kind === 'hana') { const hi = bsa.insts.find(x => x.name === b.binding.instance); if (hi && hi.hana) srv.hana = { inst: hi.hana, schema: hi.schema, name, host: r.k.json.host, user: r.k.json.user }; }
          }
        }
        if (srv.env.AICORE_SERVICE_KEY) { try { const k = JSON.parse(srv.env.AICORE_SERVICE_KEY); if (k.clientid && k.serviceurls) srv.ai = srv.ai || k; } catch (e) { err('[cds] - Warning: AICORE_SERVICE_KEY in .env is not valid JSON. Keep the whole service key on one line.'); } }
        out("[cds] - connect using bindings from: { registry: '~/.cds-services.json' }");
        if (srv.hana) { out(`[cds] - connect to db > hana {\n  host: '${srv.hana.host}',\n  port: '443',\n  user: '${srv.hana.user}',\n  schema: '${srv.hana.schema}',\n  encrypt: true\n}`); }
        else out(`[cds] - connect to db > sqlite { url: ':memory:' }`);
        CAP.start(srv);
        if (srv.hana) { try { CAP.hanaLoad(srv); } catch (e) { err(`[cds] - ${e.message}`); } out(''); }
        else { Object.values(srv.M.entities).forEach(e => { if (srv.D[e.name]._csv) out(`  > init from ${rel(srv.D[e.name]._csv)}`); }); out('/> successfully deployed to in-memory database.\n'); }
        out("[cds] - using auth strategy {\n  kind: 'mocked',\n  impl: 'node_modules/@sap/cds/lib/srv/middlewares/auth/basic-auth'\n}\n");
        out('[cds] - using new OData adapter');
        const xp = BAS.capPlug ? BAS.capPlug(srv, out, err) : {};
        Object.values(srv.M.services).forEach(s => { if (xp[s.name]) { xp[s.name].before.forEach(l => out(l)); out(`[cds] - serving ${s.short} {\n  at: [ ${[s.path].concat(xp[s.name].at).map(x => `'${x}'`).join(', ')} ],\n  decl: '${rel(s.file)}:${xp[s.name].line || 1}'${s.impl ? `,\n  impl: '${s.impl}'` : ''}\n}`); xp[s.name].after.forEach(l => out(l)); } else out(`[cds] - serving ${s.short} { ${s.impl ? `impl: '${s.impl}', ` : ''}path: '${s.path}' }`); });
        (xp._after || []).forEach(l => out(l));
        srv.ready.then(() => {
          out(`\n[cds] - server listening on { url: 'http://localhost:${port}' }\n[cds] - server launched in: ${(800 + Math.random() * 600).toFixed(3)}ms\n[cds] - [ terminate with ^C ]\n`);
          RT[srv.id] = srv; BAS.capPlugListen && BAS.capPlugListen(sp, srv); BAS.notifyPort && BAS.notifyPort(sp, port); BAS.refreshTerm && BAS.refreshTerm(sp, t, true);
        }).catch(e => { err(String(e.message)); delete RT[srv.id]; t.busy = null; fin(false); });
      } catch (e) { err(String(e.message)); delete RT[srv.id]; if (watch) { out('\nWaiting for some file changes...'); RT[srv.id] = Object.assign(srv, { failed: true }); t.busy = { name: 'cds watch', server: srv.id, stop: () => BAS.stopServer(sp, port) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } t.busy = null; fin(false); }
    }, 60);
  };
  BAS.stopServer = (sp, port) => { const k = rtKey(sp, port); const s = RT[k]; if (!s) return; delete RT[k]; BAS.capPlugStop && BAS.capPlugStop(sp, s); const t = (sp.terms || []).find(x => x.id === s.term) || (sp.terms || []).find(x => x.busy && x.busy.server === s.id); if (t) { T.print(sp, t, '^C'); t.busy = null; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); } };
  // file saved: cds watch restarts the server of that project
  BAS.onSave = (sp, path) => {
    BAS.servers(sp).filter(s => s.watch && path.startsWith(s.root + '/') && !/\/(node_modules|gen|mta_archives)\//.test(path)).forEach(s => {
      const t = (sp.terms || []).find(x => x.id === s.term) || (sp.terms || []).find(x => x.busy && x.busy.server === s.id); if (!t) return; delete RT[s.id];
      T.print(sp, t, `\n[cds] - restarting... (${path.replace(s.root + '/', '')} changed)\n`);
      t.busy = null; t.cmdEnv = s.penv || {}; BAS.capPlugStop && BAS.capPlugStop(sp, s); BAS.startServer(sp, t, s.root, s.profile, s.port, true, () => {});
    });
  };

  /* ---------- HTTP ---------- */
  const parseUrl = u => { const m = /^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(u); return m ? { proto: m[1] || 'http', host: m[2], port: m[3] ? +m[3] : (m[1] === 'https' ? 443 : 80), path: m[4] || '/' } : null; };
  BAS.http = async (sp, method, url, body, headers = {}, user) => {
    const u = parseUrl(url); if (!u) throw new Error(`curl: (3) URL using bad/illegal format or missing URL`);
    let data = body; if (typeof data === 'string' && data.trim()) { try { data = JSON.parse(data); } catch (e) { if (!/x-www-form-urlencoded/.test(headers['content-type'] || '') && !/grant_type/.test(data)) throw new Error('400 Bad Request: the body is not valid JSON'); } }
    // other simulated hosts registered in AIC.ext (Integration Suite gateway, Developer Hub, practice backends)
    // a token request with the client id of a key that has its own clientid (XSUAA of an app, SAP AI Core) is not for the AIC.ext hosts (Document AI keys share the XSUAA host)
    const cidU = String(user || '').split(':')[0]; const ownKey = /\/oauth\/token/.test(u.path) && cidU && S.subaccounts.some(sa => (sa.insts || []).some(i => (i.keys || []).some(k => k.json && typeof k.json === 'object' && k.json.clientid === cidU)));
    if (!ownKey && window.AIC && AIC.extHost && AIC.extHost(u.host)) { const h = Object.assign({}, headers); if (user) h.authorization = 'Basic ' + btoa(String(user)); const r = AIC.request({ method, url: /^https?:/.test(url) ? url : 'https://' + url, headers: h, body: typeof body === 'string' && body.trim() ? body : undefined, via: 'curl' }); if (r.status) return { status: r.status, headers: r.headers || {}, body: r.body == null ? '' : r.body }; } // not answered there (e.g. an XSUAA host shared with a Document AI key): the normal routes below
    // SAP AI Core: its token URL and AI_API_URL answer through the same REST layer as the API client and the notebooks
    if (window.AIC && AIC.keys) { const hk = x => { try { return new URL(x).host.toLowerCase(); } catch (e) { return ''; } };
      const ks = AIC.keys(); const cid0 = user ? String(user).split(':')[0] : ((/client_id=([^&\s]+)/.exec(String(body || '')) || [])[1] || ''); const isTok = ks.some(k => hk(k.j.url) === u.host && (!cid0 || decodeURIComponent(cid0) === k.j.clientid)) && /\/oauth\/token/.test(u.path); /* the same XSUAA host also issues tokens for other service keys (app bindings): those go on below */ const isApi = ks.some(k => hk((k.j.serviceurls || {}).AI_API_URL) === u.host);
      if (isTok || isApi) { const h = Object.assign({}, headers); if (user) h.authorization = 'Basic ' + btoa(String(user)); const full = /^https?:/.test(url) ? url : 'https://' + url;
        const r = AIC.request({ method, url: full, headers: h, body: typeof body === 'string' && body.trim() ? (isTok ? body : data) : undefined, via: 'curl' });
        if (!r.status) throw new Error(`curl: (6) Could not resolve host: ${u.host}`);
        return { status: r.status, headers: r.headers || {}, body: r.body == null ? '' : r.body }; } }
    // xsuaa token endpoint
    if (/\.authentication\.(cert\.)?[\w-]+\.hana\.ondemand\.com$/.test(u.host) && /\/oauth\/token/.test(u.path)) {
      const [cid, sec] = String(user || '').split(':'); const keys = []; S.subaccounts.forEach(sa => (sa.insts || []).forEach(i => (i.keys || []).forEach(k => { if (k.json && k.json.clientid) keys.push({ sa, i, k: k.json }); })));
      const hit = keys.find(x => x.k.clientid === cid && (x.k.clientsecret === sec || !x.k.clientsecret));
      if (!hit) return { status: 401, headers: { 'content-type': 'application/json' }, body: { error: 'unauthorized', error_description: 'Bad credentials' } };
      const tok = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.' + btoa(JSON.stringify({ client_id: cid, zid: hit.sa.tenantId, scope: ['uaa.resource', `${hit.i.name}!t.read`], exp: Math.floor(Date.now() / 1000) + 43199 })).replace(/=+$/, '') + '.' + uid() + uid();
      BAS.store().tokens[tok] = { app: hit.i.name, sa: hit.sa.id, exp: Date.now() + 43199000 }; save();
      return { status: 200, headers: { 'content-type': 'application/json' }, body: { access_token: tok, token_type: 'bearer', expires_in: 43199, scope: `uaa.resource ${hit.i.name}!t.read`, jti: uid() } };
    }
    // local servers
    if (u.host === 'localhost' || u.host === '127.0.0.1' || /^port-\d+-/.test(u.host)) {
      const port = u.host.startsWith('port-') ? +u.host.split('-')[1] : u.port === 80 ? 4004 : u.port;
      const s = RT[rtKey(sp, port)]; if (!s || s.failed) throw new Error(`curl: (7) Failed to connect to localhost port ${port} after 0 ms: Couldn't connect to server`);
      const auth = headers.authorization || (user ? 'Basic ' + user : ''); s.user = auth ? (/Basic\s+(\w+)/.exec(auth) || [])[1] || 'alice' : 'anonymous';
      return s.handle ? s.handle(method, u.path, data, headers) : CAP.handle(s, method, u.path, data, headers);
    }
    // deployed apps
    const app = BAS.findCfApp(u.host);
    if (app) return BAS.cfRequest(app, method, u.path, data, headers);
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
      if (csv) { if (same) run(`DELETE FROM "${schema}"."${tn}"`); const rows = CAP.csv(files[csv]); rows.forEach(r => { const vals = cols.map(f => { const v = r[f.name]; if (v === undefined || v === null || v === '') return 'NULL'; if (f.vec) return `TO_REAL_VECTOR('${v}')`; return /INTEGER|DECIMAL|DOUBLE|BIGINT|SMALLINT|TINYINT/.test(BAS.sqlType(f.type)) ? Number(v) : `'${String(v).replace(/'/g, "''")}'`; }); run(`INSERT INTO "${schema}"."${tn}" VALUES (${vals.join(', ')})`); }); log(`Deploying "src/gen/data/${e.name.replace(/\.(?=[^.]*$)/, '-')}.hdbtabledata"... ok (${rows.length} rows)`); }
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
  BAS.findCfApp = host => { const st = BAS.store(); return Object.values(st.cfApps).find(a => a.host === host.split('.')[0]); };
  BAS.mtaDeploy = (sp, t, a, fin) => {
    const out = s => T.print(sp, t, s); const err = s => T.print(sp, t, s, 'err');
    const file = a.find(x => !x.startsWith('-')); if (!file) { err('Error: missing MTA archive argument. Usage: cf deploy MTA_ARCHIVE'); return fin(false); }
    const p = FS.resolve(t.cwd, file); const meta = (sp.mtar || {})[p];
    if (!FS.isFile(sp, p)) { err(`Error: Could not find file ${file}: no such file or directory\nFAILED`); return fin(false); }
    if (!meta) { err(`Error: ${file} is not a valid MTA archive. Build it with mbt build.\nFAILED`); return fin(false); }
    const { c, sa, space } = BAS.cfTarget(sp); C.cfEnsure && C.cfEnsure(sa);
    const y = meta.mta; const mods = yamlBlocks(y, 'modules'); const res = yamlBlocks(y, 'resources');
    const procId = guid(); const dom = `cfapps.${sa.region}.hana.ondemand.com`; const slug = s => s.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const steps = [`Deploying multi-target app archive ${file.replace(/^.*\/(mta_archives\/)/, '$1')} in org ${c.org} / space ${c.space} as ${c.user}...`, '', 'Uploading 1 files...', `  ${p}`, 'OK', `Operation ID: ${procId}`, `Deploying in org "${c.org}" and space "${c.space}"`, 'Detected MTA schema version: "3"', 'No deployed MTA detected - this is initial deployment', `Detected new MTA version: "${meta.ver}"`];
    const created = {};
    const vcapOf = names => { const v = {}; names.forEach(n => { const r = res.find(x => x.name === n); if (!r) return; const inst = created[n]; if (!inst) return; if (!inst.keys || !inst.keys.length) { inst.keys = inst.keys || []; } const cred = inst.svc === 'hana' ? { schema: inst.schema, host: (HC.inst(inst.hana) ? HC.host(HC.inst(inst.hana)) : ''), port: '443' } : C.keyJson(inst.svc, sa); (v[inst.svc] = v[inst.svc] || []).push({ name: inst.name, label: inst.svc, plan: inst.plan, credentials: inst.svc === 'aicore' ? ((inst.keys[0] && inst.keys[0].json) || cred) : cred }); }); return v; };
    res.forEach(r => {
      steps.push(() => {
        if (r.type === 'org.cloudfoundry.existing-service') { const ex = sa.insts.find(x => x.name === (r.serviceName || r.name)); if (!ex) throw new Error(`Error: Service instance "${r.serviceName || r.name}" does not exist in space "${c.space}". The resource ${r.name} is of type org.cloudfoundry.existing-service; create the instance first or change the resource type.\nProcess failed.\nUse "cf deploy -i ${procId} -a abort" to abort the process.`); created[r.name] = ex; return `Service "${ex.name}" is existing; it will be bound`; }
        const svc = r.type === 'com.sap.xs.hdi-container' ? 'hana' : r.service; const plan = r.type === 'com.sap.xs.hdi-container' ? 'hdi-shared' : r.plan;
        if (svc === 'hana') { const h = hanaOf(sa); if (!h || h.state !== 'Running') throw new Error(`Error creating service "${r.name}" from offering "hana" and plan "hdi-shared": Service broker error: There is no running SAP HANA Cloud database in subaccount ${sa.name}. Create or start one in SAP HANA Cloud Central.\nProcess failed.`); }
        else if (!sa.ents.some(e => e.svc === svc && e.plan === plan)) throw new Error(`Error creating service "${r.name}" from offering "${svc}" and plan "${plan}": Service plan ${plan} of offering ${svc} not found. Add the entitlement ${svc} (${plan}) to subaccount ${sa.name}.\nProcess failed.`);
        let inst = sa.insts.find(x => x.name === r.name);
        if (!inst) { inst = { id: guid(), name: r.name, svc, plan, env: 'Cloud Foundry', space: c.space, status: 'Created', created: now(), keys: [], bindings: [] }; if (svc === 'hana') { const h = hanaOf(sa); inst.hana = h.id; inst.schema = guid().replace(/-/g, '').toUpperCase().slice(0, 32); } sa.insts.push(inst); created[r.name] = inst; return `Creating service "${r.name}" from MTA resource "${r.name}"...`; }
        created[r.name] = inst; return `Updating service "${r.name}"...`;
      });
    });
    const appRecs = [];
    mods.forEach(m => {
      const cfName = m.name; const host = slug(`${c.org}-${c.space}-${cfName}`).slice(0, 63);
      steps.push(() => {
        let ap = space.apps.find(x => x.name === cfName); const mem = parseInt(m.memory || (m.type === 'hdb' ? '256' : '256'), 10) || 256;
        if (!ap) { ap = { id: guid(), name: cfName, state: 'Stopped', mem, disk: 1024, n: 1, buildpack: 'nodejs_buildpack', created: ts(), env: {}, logs: [], events: [] }; space.apps.push(ap); }
        appRecs.push({ m, ap, host }); return `Creating application "${cfName}" from MTA module "${m.name}"...`;
      });
      m.requires.filter(n => res.some(r => r.name === n)).forEach(n => steps.push(() => { const inst = created[n]; const ap = space.apps.find(x => x.name === cfName); inst.bindings = inst.bindings || []; if (!inst.bindings.some(b => b.app === cfName)) inst.bindings.push({ app: cfName, name: `${cfName}-${inst.name}`, created: now() }); return `Binding service instance "${inst.name}" to application "${cfName}"...`; }));
      steps.push(`Uploading application "${cfName}"...`, `Started async upload of application "${cfName}"`, `Staging application "${cfName}"...`);
      if (m.type === 'hdb') steps.push(`Executing task "deploy" on application "${cfName}"...`, () => { const db = created[m.requires.find(n => created[n] && created[n].svc === 'hana')]; if (!db) return 'Warning: no HDI container bound'; const lines = []; const M = CAP.model(meta.snapshot); hdiDeploy(sa, HC.inst(db.hana), db.schema, M, meta.snapshot, meta.root, l => lines.push('   ' + l)); return lines.join('\n'); }, () => { const ap = space.apps.find(x => x.name === cfName); ap.state = 'Stopped'; ap.logs.push({ t: ts(), type: 'STDOUT', src: '[APP/TASK/deploy/0]', msg: 'Deployment to container done' }); return `Application "${cfName}" stopped`; });
      else steps.push(() => {
        const ap = space.apps.find(x => x.name === cfName); const used = space.apps.filter(x => x.state === 'Started' && x !== ap).reduce((n, x) => n + x.mem * x.n, 0); const limit = (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY') || { qty: 0 }).qty * 1024;
        if (used + ap.mem > limit) throw new Error(`Error staging application "${cfName}": memory quota exceeded. The org has ${limit} MB, ${used} MB are in use. Add Cloud Foundry Runtime (MEMORY) entitlement in the cockpit.\nProcess failed.`);
        if (!(space.routes || []).some(r => r.host === host)) space.routes.push({ id: guid(), host, domain: dom, path: '', apps: [cfName] });
        ap.state = 'Started'; ap.started = now(); ap.logs.push({ t: ts(), type: 'STDOUT', src: '[APP/PROC/WEB/0]', msg: `[cds] - server listening on { url: 'http://localhost:8080' }` });
        const reqNames = m.requires; const vcap = vcapOf(reqNames);
        BAS.store().cfApps[ap.id] = { id: ap.id, name: cfName, sa: sa.id, org: c.org, space: c.space, host, url: `https://${host}.${dom}`, root: meta.root, files: meta.snapshot, vcap, auth: !!vcap.xsuaa, ai: vcap.aicore ? vcap.aicore[0].credentials : null, hana: vcap.hana ? { inst: created[reqNames.find(n => created[n] && created[n].svc === 'hana')].hana, schema: created[reqNames.find(n => created[n] && created[n].svc === 'hana')].schema } : null, deployed: now() };
        delete RT['cf:' + ap.id];
        return `Starting application "${cfName}"...\nApplication "${cfName}" started and available at "${host}.${dom}"`;
      });
    });
    steps.push(() => { const st = BAS.store(); st.mtas = st.mtas.filter(x => !(x.id === meta.id && x.org === c.org && x.space === c.space)); st.mtas.push({ id: meta.id, version: meta.ver, org: c.org, space: c.space, at: now() }); return `Process finished.\nUse "cf dmol -i ${procId}" to download the logs of the process.`; });
    t.busy = { name: 'cf deploy' };
    T.stream(sp, t, steps, () => { save(); fin(); }, 260);
  };
  // a request to a deployed app: starts its runtime from the archive on first use
  BAS.cfRequest = async (rec, method, path, data, headers) => {
    const sa = S.subaccounts.find(x => x.id === rec.sa); const space = sa && sa.cf.spaces.find(s => s.name === rec.space); const ap = space && space.apps.find(a => a.id === rec.id);
    if (!ap) return { status: 404, headers: { 'content-type': 'text/plain' }, body: `404 Not Found: Requested route ('${rec.host}') does not exist.` };
    if (ap.state !== 'Started') return { status: 404, headers: { 'content-type': 'text/plain' }, body: `404 Not Found: Requested route ('${rec.host}.cfapps.${sa.region}.hana.ondemand.com') has no available endpoints.` };
    let srv = RT['cf:' + rec.id];
    const log = s => { ap.logs.push({ t: ts(), type: 'STDOUT', src: '[APP/PROC/WEB/0]', msg: s }); if (ap.logs.length > 200) ap.logs.shift(); };
    if (!srv) {
      const pkg = (() => { try { return JSON.parse(rec.files[rec.root + '/package.json']); } catch (e) { return {}; } })();
      const installed = Object.fromEntries(Object.keys({ ...(pkg.dependencies || {}) }).map(k => [k, '1']));
      srv = { id: 'cf:' + rec.id, root: rec.root, profile: 'production', files: rec.files, installed, ai: rec.ai, hana: rec.hana ? Object.assign({ name: 'db' }, rec.hana) : null, auth: rec.auth ? 'xsuaa' : null, env: { VCAP_SERVICES: JSON.stringify(rec.vcap || {}) }, logs: [], log };
      try { CAP.start(srv); await srv.ready; } catch (e) { log(e.message); return { status: 502, headers: { 'content-type': 'text/plain' }, body: `502 Bad Gateway: Registered endpoint failed to handle the request.\n${e.message}` }; }
      RT[srv.id] = srv;
    }
    if (rec.auth) { const tk = (/^Bearer\s+(\S+)/i.exec(headers.authorization || '') || [])[1]; const ok = tk && BAS.store().tokens[tk] && BAS.store().tokens[tk].exp > Date.now(); if (!ok) { log(`[cds] - 401 > ${method} ${path} (no valid JWT)`); return { status: 401, headers: { 'content-type': 'text/plain', 'www-authenticate': 'Bearer' }, body: 'Unauthorized' }; } }
    srv.user = rec.auth ? 'client-credentials' : 'anonymous';
    const s2 = Object.assign({}, srv, { auth: null });
    const r = await CAP.handle(Object.assign(srv, { auth: null }), method, path, data, headers); srv.auth = rec.auth ? 'xsuaa' : null; save(); return r;
  };
})();
