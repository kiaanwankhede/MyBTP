/* SAP Business Application Studio: dev space file system and the integrated terminal (bash) with the tools of a
   Full Stack Cloud Application dev space: npm, cds (CAP CLI: init, add, watch, build, deploy, bind, env, compile),
   cf (Cloud Foundry CLI incl. the MultiApps plugin: login, target, apps, services, deploy, logs, service keys),
   mbt (Cloud MTA Build Tool), git and curl. Everything acts on this account's state (cockpit CF orgs, spaces,
   service instances, SAP AI Core, SAP HANA Cloud).
   Sources: SAP Help "SAP Business Application Studio" (Terminal, MTA Tools, Building and Deploying Multitarget
   Applications, Cloud Foundry Tools), capire (CLI cds, Hybrid Testing, Deploy to Cloud Foundry), CF CLI docs. */
'use strict';
(function () {
  const C = window.Cockpit;
  const BAS = window.BAS = window.BAS || {};
  const HOME = '/home/user'; const PROJ = HOME + '/projects';
  BAS.HOME = HOME; BAS.PROJ = PROJ;

  /* ---------- file system ---------- */
  const norm = p => { const st = []; p.split('/').forEach(x => { if (x === '..') st.pop(); else if (x && x !== '.') st.push(x); }); return '/' + st.join('/'); };
  // binary files are kept in sp.fs as BAS.BIN + base64 (images, audio, video the Python apps read)
  BAS.BIN = "\u0001b64:"; BAS.isBin = v => typeof v === "string" && v.startsWith(BAS.BIN);
  BAS.binBytes = v => { const s = atob(v.slice(BAS.BIN.length)); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  BAS.binOf = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return BAS.BIN + btoa(s); };
  const FS = BAS.fs = {
    resolve: (cwd, p) => norm(!p ? cwd : p.startsWith('/') ? p : p.startsWith('~') ? HOME + p.slice(1) : cwd + '/' + p),
    isFile: (sp, p) => Object.prototype.hasOwnProperty.call(sp.fs, p),
    isDir: (sp, p) => p === '/' || !!sp.dirs[p] || Object.keys(sp.fs).some(f => f.startsWith(p + '/')) || Object.keys(sp.dirs).some(d => d.startsWith(p + '/')),
    read: (sp, p) => sp.fs[p],
    write: (sp, p, c) => { sp.fs[p] = c; let d = p.replace(/\/[^/]*$/, ''); while (d && d !== HOME && d.length > 1) { sp.dirs[d] = true; d = d.replace(/\/[^/]*$/, ''); } },
    mkdir: (sp, p) => { let d = p; while (d && d.length > 1) { sp.dirs[d] = true; d = d.replace(/\/[^/]*$/, ''); } },
    rm: (sp, p) => { delete sp.fs[p]; delete sp.dirs[p]; Object.keys(sp.fs).forEach(f => { if (f.startsWith(p + '/')) delete sp.fs[f]; }); Object.keys(sp.dirs).forEach(d => { if (d.startsWith(p + '/')) delete sp.dirs[d]; }); },
    mv: (sp, a, b) => { if (FS.isFile(sp, a)) { FS.write(sp, b, sp.fs[a]); delete sp.fs[a]; return; } Object.keys(sp.fs).forEach(f => { if (f === a || f.startsWith(a + '/')) { FS.write(sp, b + f.slice(a.length), sp.fs[f]); delete sp.fs[f]; } }); Object.keys(sp.dirs).forEach(d => { if (d === a || d.startsWith(a + '/')) { sp.dirs[b + d.slice(a.length)] = true; delete sp.dirs[d]; } }); },
    list: (sp, dir) => { const out = new Map(); const pre = dir === '/' ? '/' : dir + '/';
      Object.keys(sp.fs).forEach(f => { if (f.startsWith(pre)) { const rest = f.slice(pre.length); const n = rest.split('/')[0]; out.set(n, rest.includes('/') ? 'dir' : out.get(n) || 'file'); } });
      Object.keys(sp.dirs).forEach(d => { if (d.startsWith(pre) && d !== dir) { const n = d.slice(pre.length).split('/')[0]; if (n) out.set(n, 'dir'); } });
      return [...out.entries()].sort((a, b) => (a[1] === 'file') - (b[1] === 'file') || a[0].localeCompare(b[0])); },
    projectOf: (sp, p) => { let d = p; while (d && d.startsWith(PROJ + '/')) { if (FS.isFile(sp, d + '/package.json') || FS.isFile(sp, d + '/mta.yaml') || FS.isFile(sp, d + '/pom.xml')) return d; d = d.replace(/\/[^/]*$/, ''); } const m = /^(\/home\/user\/projects\/[^/]+)/.exec(p); return m ? m[1] : null; },
    files: (sp, root) => Object.fromEntries(Object.entries(sp.fs).filter(([k]) => k.startsWith(root + '/'))),
  };
  const pkgOf = (sp, root) => { try { return JSON.parse(sp.fs[root + '/package.json'] || '{}'); } catch (e) { return null; } };
  const setPkg = (sp, root, pkg) => FS.write(sp, root + '/package.json', JSON.stringify(pkg, null, 2) + '\n');
  BAS.pkgOf = pkgOf; BAS.setPkg = setPkg;

  /* ---------- CAP project templates (cds init / cds add) ---------- */
  const camel = n => n.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => c ? c.toUpperCase() : '').replace(/^./, c => c.toUpperCase());
  BAS.capInit = (sp, root, name) => {
    FS.mkdir(sp, root); ['app', 'db', 'srv'].forEach(d => FS.mkdir(sp, root + '/' + d));
    setPkg(sp, root, { name, version: '1.0.0', description: 'A simple CAP project.', repository: '<Add your repository here>', license: 'UNLICENSED', private: true,
      dependencies: { '@sap/cds': '^9', express: '^4' }, devDependencies: { '@cap-js/cds-types': '^0.13.0', '@cap-js/sqlite': '^2', '@sap/cds-dk': '^9' }, scripts: { start: 'cds-serve' } });
    FS.write(sp, root + '/README.md', `# Getting Started\n\nWelcome to your new project.\n\nIt contains these folders and files, following our recommended project layout:\n\nFile or Folder | Purpose\n---------|----------\n\`app/\` | content for UI frontends goes here\n\`db/\` | your domain models and data go here\n\`srv/\` | your service models and code go here\n\`package.json\` | project metadata and configuration\n\`readme.md\` | this getting started guide\n\n\n## Next Steps\n\n- Open a new terminal and run \`cds watch\`\n- (in VS Code simply choose _**Terminal** > Run Task > cds watch_)\n- Start adding content, for example, a [db/schema.cds](db/schema.cds).\n\n\n## Learn More\n\nLearn more at https://cap.cloud.sap/docs/get-started/.\n`);
    FS.write(sp, root + '/.gitignore', 'node_modules/\ngen/\nmta_archives/\n*.mtar\n.cdsrc-private.json\ndefault-*.json\n.env\n');
    FS.write(sp, root + '/.cdsrc.json', '{}\n');
    FS.write(sp, root + '/eslint.config.mjs', "import cds from '@sap/cds/eslint.config.mjs'\nexport default [ ...cds.recommended ]\n");
  };
  const SAMPLE = ns => ({
    'db/schema.cds': `using { Currency, managed, sap } from '@sap/cds/common';\nnamespace sap.capire.bookshop;\n\nentity Books : managed {\n  key ID   : Integer;\n  title    : localized String(111);\n  descr    : localized String(1111);\n  author   : Association to Authors;\n  genre    : Association to Genres;\n  stock    : Integer;\n  price    : Decimal;\n  currency : Currency;\n}\n\nentity Authors : managed {\n  key ID   : Integer;\n  name     : String(111);\n  books    : Association to many Books on books.author = $self;\n}\n\nentity Genres : sap.common.CodeList {\n  key ID   : Integer;\n  parent   : Association to Genres;\n}\n`,
    'srv/cat-service.cds': `using { sap.capire.bookshop as my } from '../db/schema';\nservice CatalogService {\n  @readonly entity Books as projection on my.Books;\n  @readonly entity Authors as projection on my.Authors;\n}\n`,
    'db/data/sap.capire.bookshop-Books.csv': 'ID;title;descr;author_ID;stock;price;currency_code;genre_ID\n201;Wuthering Heights;Wuthering Heights, Emily Brontë\'s only novel, was published in 1847.;101;12;11.11;GBP;11\n207;Jane Eyre;Jane Eyre is a novel by Charlotte Brontë, published in 1847.;107;11;12.34;GBP;11\n251;The Raven;The Raven is a narrative poem by Edgar Allan Poe, first published in 1845.;150;333;13.13;USD;16\n252;Eleonora;Eleonora is a short story by Edgar Allan Poe, first published in 1842.;150;555;14;USD;16\n271;Catweazle;Catweazle is a British fantasy television series.;170;22;150;JPY;13\n',
    'db/data/sap.capire.bookshop-Authors.csv': 'ID;name\n101;Emily Brontë\n107;Charlotte Brontë\n150;Edgar Allen Poe\n170;Richard Carpenter\n',
  });
  const MTA = (sp, root, pkg) => {
    const n = pkg.name; const hana = !!(pkg.cds && pkg.cds.requires && pkg.cds.requires.db) || FS.isFile(sp, root + '/db/undeploy.json'); const xs = FS.isFile(sp, root + '/xs-security.json');
    return `_schema-version: 3.3.0\nID: ${n}\nversion: 1.0.0\ndescription: "${pkg.description || 'A simple CAP project.'}"\nparameters:\n  enable-parallel-deployments: true\nbuild-parameters:\n  before-all:\n    - builder: custom\n      commands:\n        - npm ci\n        - npx cds build --production\nmodules:\n  - name: ${n}-srv\n    type: nodejs\n    path: gen/srv\n    parameters:\n      instances: 1\n      buildpack: nodejs_buildpack\n    build-parameters:\n      builder: npm-ci\n    provides:\n      - name: srv-api # required by consumers of CAP services (e.g. approuter)\n        properties:\n          srv-url: \${default-url}\n    requires:\n${hana ? `      - name: ${n}-db\n` : ''}${xs ? `      - name: ${n}-auth\n` : ''}${hana ? `\n  - name: ${n}-db-deployer\n    type: hdb\n    path: gen/db\n    parameters:\n      buildpack: nodejs_buildpack\n    requires:\n      - name: ${n}-db\n` : ''}\nresources:\n${hana ? `  - name: ${n}-db\n    type: com.sap.xs.hdi-container\n    parameters:\n      service: hana\n      service-plan: hdi-shared\n` : ''}${xs ? `  - name: ${n}-auth\n    type: org.cloudfoundry.managed-service\n    parameters:\n      service: xsuaa\n      service-plan: application\n      path: ./xs-security.json\n      config:\n        xsappname: ${n}-\${org}-\${space}\n        tenant-mode: dedicated\n` : ''}`;
  };
  BAS.capAdd = (sp, root, feat, out) => {
    const pkg = pkgOf(sp, root); if (!pkg) throw new Error('package.json is not valid JSON');
    pkg.cds = pkg.cds || {}; pkg.cds.requires = pkg.cds.requires || {};
    const add = (f, c, quiet) => { if (!FS.isFile(sp, root + '/' + f)) { FS.write(sp, root + '/' + f, c); if (!quiet) out(`created ${f}`); } else if (!quiet) out(`skipping ${f} (exists)`); };
    if (feat === 'hana') { pkg.dependencies['@cap-js/hana'] = '^2'; pkg.cds.requires.db = pkg.cds.requires.db || {}; pkg.cds.requires.db['[production]'] = { kind: 'hana' }; pkg.cds.sql = { native_hana_associations: false }; add('db/undeploy.json', '[\n  "src/gen/**/*.hdbview",\n  "src/gen/**/*.hdbindex",\n  "src/gen/**/*.hdbconstraint",\n  "src/gen/**/*_drafts.hdbtable",\n  "src/gen/**/*.hdbcalculationview"\n]\n'); add('db/src/.hdiconfig', JSON.stringify({ file_suffixes: { hdbtable: { plugin_name: 'com.sap.hana.di.table' }, hdbview: { plugin_name: 'com.sap.hana.di.view' }, hdbindex: { plugin_name: 'com.sap.hana.di.index' }, hdbconstraint: { plugin_name: 'com.sap.hana.di.constraint' } } }, null, 2) + '\n'); out('updated package.json'); }
    else if (feat === 'xsuaa') { pkg.dependencies['@sap/xssec'] = '^4'; pkg.cds.requires.auth = { '[production]': { kind: 'xsuaa' } }; add('xs-security.json', JSON.stringify({ scopes: [], attributes: [], 'role-templates': [] }, null, 2) + '\n'); out('updated package.json'); }
    else if (feat === 'mta') { setPkg(sp, root, pkg); add('mta.yaml', MTA(sp, root, pkg)); return; }
    else if (feat === 'tiny-sample') { add('srv/cat-service.cds', '@odata\nservice CatalogService {\n  entity Books {\n    key ID     : Integer;\n        title  : String;\n        author : String;\n  }\n}\n'); add('db/data/CatalogService.Books.csv', 'ID,title,author\n201,Wuthering Heights,Emily Brontë\n207,Jane Eyre,Charlotte Brontë\n251,The Raven,Edgar Allan Poe\n252,Eleonora,Edgar Allan Poe\n271,Catweazle,Richard Carpenter\n'); }
    else if (feat === 'sample') { Object.entries(SAMPLE()).forEach(([f, c]) => add(f, c)); }
    else if (feat === 'data') { const M = CAP.model(FS.files(sp, root)); Object.values(M.entities).forEach(e => add(`db/data/${e.name.replace(/\.(?=[^.]*$)/, '-')}.csv`, CAP.columns(e).map(f => f.name).join(',') + '\n')); }
    else if (feat === 'http') { const M = CAP.model(FS.files(sp, root)); Object.values(M.services).forEach(s => add(`test/http/${s.short}.http`, `@server=http://localhost:4004\n@username=alice\n@password=\n\n${Object.keys(s.entities).map(e => `### Read ${e}\nGET {{server}}${s.path}/${e}\nAuthorization: Basic {{username}}:{{password}}\n`).join('\n')}${Object.values(s.ops).map(o => o.kind === 'function' ? `\n### Function ${o.name}\nGET {{server}}${s.path}/${o.name}(${o.params.map(p => `${p.name}='...'`).join(',')})\n` : `\n### Action ${o.name}\nPOST {{server}}${s.path}/${o.name}\nContent-Type: application/json\n\n${JSON.stringify(Object.fromEntries(o.params.map(p => [p.name, '...'])), null, 2)}\n`).join('')}`)); }
    else if (feat === 'nodejs') { out('nodejs is the default runtime'); }
    else throw new Error(`Unknown facet: ${feat}. Available: hana, xsuaa, mta, sample, tiny-sample, data, http, nodejs`);
    setPkg(sp, root, pkg);
  };

  /* ---------- Cloud Foundry ---------- */
  const orgs = () => S.subaccounts.filter(sa => sa.cf && sa.cf.org);
  const saOfOrg = o => orgs().find(sa => sa.cf.org === o);
  const domainOf = sa => `cfapps.${sa.region}.hana.ondemand.com`;
  BAS.cfTarget = sp => { const c = sp.cf || {}; const sa = c.org && saOfOrg(c.org); const space = sa && c.space && sa.cf.spaces.find(s => s.name === c.space); return { c, sa, space }; };
  function ensureHdiEntitlement() {
    if (typeof CATALOG !== 'undefined' && !CATALOG.some(c => c.tech === 'hana')) CATALOG.push({ tech: 'hana', name: 'SAP HANA Schemas & HDI Containers', cat: 'Data', icon: 'HS', desc: 'HDI containers and schemas in an SAP HANA Cloud database, for CAP and other apps.', plans: [{ name: 'hdi-shared', kind: 'instance', desc: 'HDI container in a shared SAP HANA Cloud database.' }, { name: 'schema', kind: 'instance', desc: 'Plain schema.' }, { name: 'securestore', kind: 'instance', desc: 'Secure store.' }] });
  }
  ensureHdiEntitlement();

  /* ---------- terminal ---------- */
  // each terminal: { id, cwd, lines: [{t, c}], busy: proc|null, ask: {prompt, secret, fn}|null, hist: [], title }
  const T = BAS.term = {};
  T.table = rows => { const w = rows[0].map((_, i) => Math.max(...rows.map(r => String(r[i] || '').length))); return rows.map(r => r.map((c, i) => i === r.length - 1 ? c : String(c).padEnd(w[i])).join('   ').trimEnd()).join('\n'); };
  T.newTerm = (sp, cwd) => { const t = { id: 't' + uid(), cwd: cwd || PROJ, lines: [], busy: null, ask: null, hist: [], title: 'bash' }; sp.terms = sp.terms || []; sp.terms.push(t); sp.curTerm = t.id; return t; };
  const print = (sp, t, s, c) => { BAS.lastPrint = Date.now(); String(s).split('\n').forEach(l => t.lines.push({ t: l, c: c || '' })); if (t.lines.length > 1500) t.lines.splice(0, t.lines.length - 1500); BAS.refreshTerm && BAS.refreshTerm(sp, t); };
  T.print = print;
  T.prompt = (sp, t) => `${t.venv ? '(' + t.venv.split('/').pop() + ') ' : ''}user: ${t.cwd === PROJ ? 'projects' : t.cwd.startsWith(PROJ + '/') ? t.cwd.slice(PROJ.length + 1).split('/').pop() : t.cwd === HOME ? '~' : t.cwd.split('/').pop() || '/'} $ `;
  const later = (fn, ms) => setTimeout(fn, ms);
  // run a list of output lines with small delays, then call done
  function stream(sp, t, lines, done, gap = 90) {
    let i = 0; t.busy = t.busy || { name: 'job' };
    const step = () => { if (!t.busy) return; if (i >= lines.length) { t.busy = null; save(); if (done) done(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } const l = lines[i++]; if (typeof l === 'function') { try { const r = l(); if (r) print(sp, t, r); } catch (e) { print(sp, t, e.message, 'err'); t.busy = null; save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } } else { let x = Array.isArray(l) ? l[0] : l; if (typeof x === 'string' && x.startsWith('@TS')) x = `[${new Date().toTimeString().slice(0, 8)}]` + x.slice(3); print(sp, t, x, Array.isArray(l) ? l[1] : ''); } later(step, gap); };
    step();
  }
  T.stream = stream;
  const argsOf = s => { const out = []; let cur = '', q = null; for (const ch of s) { if (q) { if (ch === q) q = null; else cur += ch; } else if (ch === '"' || ch === "'") q = ch; else if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } } else cur += ch; } if (cur) out.push(cur); return out; };
  const flag = (a, ...names) => { for (const n of names) { const i = a.indexOf(n); if (i >= 0) return a[i + 1] && !a[i + 1].startsWith('-') ? a[i + 1] : true; } return null; };

  T.run = (sp, t, line) => {
    line = String(line).replace(/\\\r?\n/g, ' ').replace(/(^|\s)\\(?=\s|$)/g, '$1'); // continuation lines and stray backslashes of a pasted multi-line command
    print(sp, t, T.prompt(sp, t) + line, 'cmd'); const raw = line.trim(); if (!raw) return;
    t.hist.push(raw); if (t.hist.length > 100) t.hist.shift();
    // a && b
    if (raw.includes('&&')) { const parts = raw.split('&&').map(x => x.trim()); const next = () => { const p = parts.shift(); if (!p) return; const before = t.lines.length; exec(sp, t, p, ok => { if (ok !== false) next(); }); }; next(); return; }
    exec(sp, t, raw);
  };
  function exec(sp, t, raw, done = () => {}) {
    let redirect = null; const rm = /^(.*?)\s*(>>?)\s*(\S+)$/.exec(raw); if (rm && /^echo\b/.test(rm[1])) { redirect = { append: rm[2] === '>>', file: rm[3] }; raw = rm[1]; }
    if (/\$\{?[A-Za-z_]/.test(raw) && !/^(echo|export)\b/.test(raw)) { const E = Object.assign({ HOME, USER: 'user', PWD: t.cwd }, t.env || {}); raw = raw.split("'").map((x, i) => i % 2 ? x : x.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (m, k) => k in E ? E[k] : m)).join("'"); }
    const a = argsOf(raw); t.cmdEnv = {}; while (a.length > 1 && /^[A-Za-z_]\w*=/.test(a[0])) { const kv = a.shift(); const i = kv.indexOf('='); t.cmdEnv[kv.slice(0, i)] = kv.slice(i + 1); } const cmd = a.shift();
    const out = s => print(sp, t, s); const errOut = s => print(sp, t, s, 'err');
    const fin = (ok = true) => { save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); done(ok); };
    try {
      switch (cmd) {
        case 'clear': t.lines = []; return fin();
        case 'pwd': out(t.cwd); return fin();
        case 'whoami': out('user'); return fin();
        case 'env': case 'printenv': { const E = Object.assign({ HOME, USER: 'user', PWD: t.cwd, SHELL: '/bin/bash', NODE_VERSION: '22.17.0' }, t.env || {}); if (a[0]) out(E[a[0]] || ''); else Object.entries(E).forEach(([k, v]) => out(`${k}=${v}`)); return fin(); }
        case 'cd': { const p = FS.resolve(t.cwd, a[0] || HOME); if (!FS.isDir(sp, p)) { errOut(`bash: cd: ${a[0]}: No such file or directory`); return fin(false); } t.cwd = p; return fin(); }
        case 'ls': case 'll': { const all = a.includes('-a') || a.includes('-la') || a.includes('-al') || cmd === 'll'; const long = a.some(x => /^-\w*l/.test(x)) || cmd === 'll'; const p = FS.resolve(t.cwd, a.find(x => !x.startsWith('-'))); if (FS.isFile(sp, p)) { out(p.split('/').pop()); return fin(); } if (!FS.isDir(sp, p)) { errOut(`ls: cannot access '${a.find(x => !x.startsWith('-'))}': No such file or directory`); return fin(false); }
          const items = FS.list(sp, p).filter(([n]) => all || !n.startsWith('.')); if (long) items.forEach(([n, k]) => out(`${k === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--'} 1 user user ${String(k === 'dir' ? 4096 : (sp.fs[p + '/' + n] || '').length).padStart(6)} ${new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })} ${n}`)); else if (items.length) out(items.map(([n, k]) => k === 'dir' ? n + '/' : n).join('  ')); return fin(); }
        case 'cat': { for (const f of a) { const p = FS.resolve(t.cwd, f); if (!FS.isFile(sp, p)) { errOut(`cat: ${f}: ${FS.isDir(sp, p) ? 'Is a directory' : 'No such file or directory'}`); return fin(false); } out(sp.fs[p].replace(/\n$/, '')); } return fin(); }
        case 'mkdir': { a.filter(x => !x.startsWith('-')).forEach(x => FS.mkdir(sp, FS.resolve(t.cwd, x))); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'touch': { a.forEach(x => { const p = FS.resolve(t.cwd, x); if (!FS.isFile(sp, p)) FS.write(sp, p, ''); }); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'rm': { const rec = a.some(x => /^-\w*r/.test(x)); for (const x of a.filter(x => !x.startsWith('-'))) { const p = FS.resolve(t.cwd, x); if (FS.isDir(sp, p) && !FS.isFile(sp, p) && !rec) { errOut(`rm: cannot remove '${x}': Is a directory`); return fin(false); } if (!FS.isFile(sp, p) && !FS.isDir(sp, p)) { if (!a.some(y => /^-\w*f/.test(y))) { errOut(`rm: cannot remove '${x}': No such file or directory`); return fin(false); } continue; } FS.rm(sp, p); } BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'mv': case 'cp': { const [s1, d1] = a.filter(x => !x.startsWith('-')); const ps = FS.resolve(t.cwd, s1); let pd = FS.resolve(t.cwd, d1); if (!FS.isFile(sp, ps) && !FS.isDir(sp, ps)) { errOut(`${cmd}: cannot stat '${s1}': No such file or directory`); return fin(false); } if (FS.isDir(sp, pd) && !FS.isFile(sp, pd)) pd += '/' + ps.split('/').pop(); if (cmd === 'mv') FS.mv(sp, ps, pd); else if (FS.isFile(sp, ps)) FS.write(sp, pd, sp.fs[ps]); else Object.keys(sp.fs).filter(f => f.startsWith(ps + '/')).forEach(f => FS.write(sp, pd + f.slice(ps.length), sp.fs[f])); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'echo': { const txt = a.join(' ').replace(/\$(\w+)/g, (m, k) => (Object.assign({ HOME, USER: 'user', PWD: t.cwd }, t.env || {}))[k] || ''); if (redirect) { const p = FS.resolve(t.cwd, redirect.file); FS.write(sp, p, (redirect.append ? (sp.fs[p] || '') : '') + txt + '\n'); BAS.refreshTree && BAS.refreshTree(sp); } else out(txt); return fin(); }
        case 'node': if (a[0] === '-v' || a[0] === '--version') { out('v22.17.0'); return fin(); } if (BAS.extCmd && BAS.extCmd.node && a.length) return BAS.extCmd.node(sp, t, a, { out, errOut, fin, raw }); errOut('Run a file with node <file>.js (or npx tsx <file>.ts); run your CAP application with cds watch or npm start.'); return fin(false);
        case 'help': out('Commands in this dev space: ls, cd, pwd, cat, mkdir, touch, rm, mv, cp, echo, clear, git, npm, npx, cds, cds-tsx, cf, mbt, curl, node, npx tsx, python, pip. Ctrl+C stops a running process.'); return fin();
        case 'npm': return npm(sp, t, a, fin);
        case 'npx': if (BAS.npxExt) { const r = BAS.npxExt(sp, t, a, { out, errOut, fin, raw }); if (r !== false) return r; } if (a[0] === 'cds') return cds(sp, t, a.slice(1), fin); if (a[0] === 'mbt') return mbt(sp, t, a.slice(1), fin); if (BAS.extCmd && /^(tsx|ts-node|node)$/.test(a[0]) && BAS.extCmd[a[0]]) return BAS.extCmd[a[0]](sp, t, a.slice(1), { out, errOut, fin, raw }); errOut(`npm error could not determine executable to run`); return fin(false);
        case 'cds': case 'cds-tsx': return cds(sp, t, a, fin);
        case 'cf': return cf(sp, t, a, fin);
        case 'mbt': return mbt(sp, t, a, fin);
        case 'git': return git(sp, t, a, fin);
        case 'curl': return curl(sp, t, a, fin);
        default: if (BAS.extCmd && BAS.extCmd[cmd]) return BAS.extCmd[cmd](sp, t, a, { out, errOut, fin, raw }); errOut(`bash: ${cmd}: command not found`); return fin(false);
      }
    } catch (e) { errOut(e.message); return fin(false); }
  }
  T.exec = exec;

  /* ---------- npm ---------- */
  const NPM_DEPS = { '@cap-js/mcp': 23, '@cap-js/agents': 214, '@sap/cds': 168, express: 66, '@cap-js/sqlite': 12, '@sap/cds-dk': 0, '@cap-js/hana': 9, '@sap/xssec': 7, '@sap-ai-sdk/orchestration': 38, '@sap-ai-sdk/foundation-models': 31, '@sap-ai-sdk/ai-api': 24, dotenv: 1, '@cap-js/cds-types': 3, '@sap-ai-sdk/document-grounding': 22, '@sap-ai-sdk/langchain': 40, tsx: 5, typescript: 0, 'ts-node': 14, '@types/node': 1 };
  const VERS = { '@cap-js/mcp': '1.5.2', '@cap-js/agents': '0.9.8', '@cap-js/attachments': '3.2.0', '@sap/cds': '9.4.1', express: '4.21.2', '@cap-js/sqlite': '2.0.2', '@sap/cds-dk': '9.4.0', '@cap-js/hana': '2.3.1', '@sap/xssec': '4.9.0', '@sap-ai-sdk/orchestration': '2.19.2', '@sap-ai-sdk/foundation-models': '2.19.2', '@sap-ai-sdk/ai-api': '2.19.2', dotenv: '17.2.3', '@cap-js/cds-types': '0.13.0', '@sap-ai-sdk/document-grounding': '2.19.2', '@sap-ai-sdk/langchain': '2.19.2', tsx: '4.20.6', typescript: '5.9.3', 'ts-node': '10.9.2', '@types/node': '22.18.0' };
  BAS.installedOf = (sp, root) => { sp.nm = sp.nm || {}; return sp.nm[root] || {}; };
  function npm(sp, t, a, fin) {
    const out = s => print(sp, t, s); const root = FS.projectOf(sp, t.cwd);
    const sub = a[0];
    if (sub === '-v' || sub === '--version') { out('10.9.2'); return fin(); }
    if ((a.includes('-g') || a.includes('--global')) && BAS.npmGlobal) { const r = BAS.npmGlobal(sp, t, a, { out, err: x => print(sp, t, x, 'err'), fin, stream: (lines, done) => stream(sp, t, lines, done, 900) }); if (r !== false) return r; }
    if (!root || !FS.isFile(sp, root + '/package.json')) { if (sub === 'init') { const r = t.cwd; setPkg(sp, r, { name: r.split('/').pop(), version: '1.0.0', main: 'index.js', scripts: { test: 'echo "Error: no test specified" && exit 1' }, license: 'ISC' }); out(`Wrote to ${r}/package.json`); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
      print(sp, t, `npm error code ENOENT\nnpm error syscall open\nnpm error path ${t.cwd}/package.json\nnpm error errno -2\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '${t.cwd}/package.json'`, 'err'); return fin(false); }
    const pkg = pkgOf(sp, root); if (!pkg) { print(sp, t, 'npm error code EJSONPARSE\nnpm error JSON.parse Invalid package.json', 'err'); return fin(false); }
    if (['install', 'i', 'add', 'ci'].includes(sub)) {
      const names = a.slice(1).filter(x => !x.startsWith('-')); const dev = a.includes('-D') || a.includes('--save-dev');
      if (names.length) { const key = dev ? 'devDependencies' : 'dependencies'; pkg[key] = pkg[key] || {}; names.forEach(n => { const nm = n.replace(/@[\^~]?[\d.]+$/, ''); pkg[key][nm] = '^' + (VERS[nm] || '1.0.0'); }); setPkg(sp, root, pkg); }
      const all = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      const nm = {}; Object.keys(all).forEach(k => { nm[k] = VERS[k] || all[k].replace(/^[\^~]/, ''); }); sp.nm = sp.nm || {}; sp.nm[root] = nm; FS.mkdir(sp, root + '/node_modules');
      const n = Object.keys(all).reduce((s, k) => s + 1 + (NPM_DEPS[k] || 4), 0);
      t.busy = { name: 'npm' };
      return stream(sp, t, [`\nadded ${n} packages, and audited ${n + 1} packages in ${(2 + n / 60).toFixed(0)}s\n\n${Math.round(n / 4)} packages are looking for funding\n  run \`npm fund\` for details\n\nfound 0 vulnerabilities`], () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 900);
    }
    if (sub === 'info' || sub === 'view' || sub === 'show') { const nm = String(a[1] || '').replace(/(.)@[\^~]?[\d.]+$/, '$1'); const r = BAS.npmInfo && BAS.npmInfo(nm, a[2]); if (!r) { print(sp, t, `npm error code E404\nnpm error 404 Not Found - GET https://registry.npmjs.org/${nm} - Not found`, 'err'); return fin(false); } out(r); if (window.PR) PR.emit('npm-info', { pkg: nm, field: a[2] || '' }); return fin(); }
    if (sub === 'ls') { const nm = BAS.installedOf(sp, root); out(`${pkg.name}@${pkg.version} ${root}`); Object.entries(nm).forEach(([k, v], i, arr) => out(`${i === arr.length - 1 ? '└──' : '├──'} ${k}@${v}`)); if (!Object.keys(nm).length) out('└── (empty)'); return fin(); }
    if (sub === 'start' || (sub === 'run' && a[1] === 'start')) { const s = (pkg.scripts || {}).start || ''; out(`\n> ${pkg.name}@${pkg.version} start\n> ${s}\n`); if (/cds-serve|cds serve|cds run/.test(s)) return cds(sp, t, ['serve'], fin); const nm = /^node\s+(\S+)/.exec(s); if (nm && BAS.extCmd && BAS.extCmd.node) return BAS.extCmd.node(sp, t, [nm[1]], { out: x => print(sp, t, x), errOut: x => print(sp, t, x, 'err'), fin, raw: s }); print(sp, t, `npm error Missing script: "start"`, 'err'); return fin(false); }
    if (sub === 'run') { const s = (pkg.scripts || {})[a[1]]; if (!a[1]) { out(`Lifecycle scripts included in ${pkg.name}@${pkg.version}:\n${Object.entries(pkg.scripts || {}).map(([k, v]) => `  ${k}\n    ${v}`).join('\n')}`); return fin(); } if (!s) { print(sp, t, `npm error Missing script: "${a[1]}"`, 'err'); return fin(false); } out(`\n> ${pkg.name}@${pkg.version} ${a[1]}\n> ${s}\n`); return exec(sp, t, s, ok => fin(ok)); }
    if (sub === 'uninstall' || sub === 'remove' || sub === 'rm') { a.slice(1).forEach(n => { if (pkg.dependencies) delete pkg.dependencies[n]; if (pkg.devDependencies) delete pkg.devDependencies[n]; const nm = BAS.installedOf(sp, root); delete nm[n]; }); setPkg(sp, root, pkg); out(`\nremoved ${a.length - 1} package(s), and audited packages in 1s\n\nfound 0 vulnerabilities`); return fin(); }
    print(sp, t, `Unknown command: "${sub}"\n\nTo see a list of supported npm commands, run:\n  npm help`, 'err'); return fin(false);
  }

  /* ---------- cds ---------- */
  function cds(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    const sub = a[0] || 'help'; const root = FS.projectOf(sp, t.cwd);
    if (sub === 'v' || sub === 'version' || sub === '-v' || sub === '--version') { out(`@cap-js/asyncapi: 1.0.3\n@cap-js/cds-types: 0.13.0\n@cap-js/db-service: 2.5.1\n@cap-js/sqlite: 2.0.2\n@sap/cds: 9.4.1\n@sap/cds-compiler: 6.3.4\n@sap/cds-dk (global): 9.4.0\n@sap/cds-mtxs: 3.4.1\nNode.js: v22.17.0\nhome: /home/user/.node_modules_global/lib/node_modules/@sap/cds`); return fin(); }
    if (sub === 'help' || sub === '-h') { out('USAGE\n    cds <command> [<args>]\n\nCOMMANDS\n    i | init        jump-start cds-based projects\n    a | add         add a feature to an existing project (hana, xsuaa, mta, sample, data, http)\n    w | watch       run and restart on file changes\n    s | serve       run your services in local server\n    b | build       prepare for deployment\n    d | deploy      deploy to databases (sqlite, hana)\n        bind        bind to cloud services for hybrid testing\n    e | env         inspect effective configuration\n    c | compile     compile cds models to different outputs\n    v | version     get detailed version information'); return fin(); }
    if (sub === 'init' || sub === 'i') {
      const name = a.slice(1).find((x, i, arr) => !x.startsWith('-') && !/^--(add|java|nodejs)$/.test(arr[i - 1] || '')); const adds = (flag(a, '--add') || '').toString().split(',').filter(x => x && x !== 'true');
      const r = name ? FS.resolve(t.cwd, name) : t.cwd; const pn = r.split('/').pop();
      if (name && FS.isDir(sp, r)) { err(`\n❗️ ERROR: Folder ${name} already exists. Use a different name or delete the folder.`); return fin(false); }
      if (!name && FS.isFile(sp, r + '/package.json')) { err('\n❗️ ERROR: The folder already contains a project (package.json).'); return fin(false); }
      t.busy = { name: 'cds init' };
      return stream(sp, t, [`Creating new CAP project in ./${name || '.'}`, '', () => { BAS.capInit(sp, r, pn); return 'Adding feature \'nodejs\'...'; }, ...adds.map(f => () => { BAS.capAdd(sp, r, f, () => {}); return `Adding feature '${f}'...`; }), '', `Successfully created project – continue with cd ${name || '.'}`, '', 'Find samples on https://github.com/capire/samples', 'Learn about next steps at https://cap.cloud.sap'], () => { BAS.refreshTree && BAS.refreshTree(sp); BAS.onProjects && BAS.onProjects(sp); fin(); }, 120);
    }
    if (!root || !FS.isFile(sp, root + '/package.json')) { err(`[cds] - No project found in ${t.cwd}. Run cds init <name> first, or cd into a project folder.`); return fin(false); }
    if (sub === 'add' || sub === 'a') {
      const feats = a.slice(1).filter(x => !x.startsWith('-')).join(',').split(',').filter(Boolean);
      if (!feats.length) { err('Specify a feature, for example cds add hana'); return fin(false); }
      for (const f of feats) { out(`Adding feature '${f}'...`); try { BAS.capAdd(sp, root, f, s => out('  ' + s)); } catch (e) { err(e.message); return fin(false); } }
      out(`\nSuccessfully added features to your project`); if (feats.includes('hana') || feats.includes('xsuaa')) out('Run npm install to install the new dependencies.');
      BAS.refreshTree && BAS.refreshTree(sp); return fin();
    }
    if (sub === 'watch' || sub === 'w' || sub === 'serve' || sub === 's' || sub === 'run') {
      const profile = flag(a, '--profile', '-p') || (sub === 'run' ? 'production' : 'development'); const port = +(flag(a, '--port') || 4004);
      return BAS.startServer(sp, t, root, profile === true ? 'development' : profile, port, sub.startsWith('w'), fin);
    }
    if (sub === 'build' || sub === 'b') {
      const M = CAP.model(FS.files(sp, root)); if (M.errors.length) { M.errors.forEach(e => err(`[ERROR] ${e.message.replace(root + '/', '')}`)); err('\n[cds] - build failed'); return fin(false); }
      const pkg = pkgOf(sp, root); const hana = !!(pkg.cds && pkg.cds.requires && pkg.cds.requires.db);
      t.busy = { name: 'cds build' };
      const gen = [];
      return stream(sp, t, ['building project with {\n  versions: { cds: \'9.4.1\', compiler: \'6.3.4\', dk: \'9.4.0\' },\n  target: \'gen\',\n  tasks: [\n    ' + (hana ? "{ src: 'db', for: 'hana', options: { model: ['db', 'srv', 'app'] } },\n    " : '') + "{ src: 'srv', for: 'nodejs', options: { model: ['db', 'srv', 'app'] } }\n  ]\n}",
        () => { Object.keys(sp.fs).filter(f => f.startsWith(root + '/gen/')).forEach(f => delete sp.fs[f]);
          Object.entries(FS.files(sp, root)).forEach(([f, c]) => { const rel = f.slice(root.length + 1); if (/^srv\//.test(rel) || /^db\/data\//.test(rel)) { FS.write(sp, `${root}/gen/srv/${rel}`, c); gen.push(`gen/srv/${rel}`); } });
          FS.write(sp, root + '/gen/srv/package.json', JSON.stringify({ name: pkg.name, version: pkg.version, dependencies: pkg.dependencies, engines: { node: '>=20' }, scripts: { start: 'cds-serve' }, cds: pkg.cds }, null, 2)); gen.push('gen/srv/package.json');
          FS.write(sp, root + '/gen/srv/srv/csn.json', JSON.stringify({ definitions: Object.fromEntries(Object.values(M.entities).map(e => [e.name, { kind: 'entity', elements: Object.fromEntries(e.fields.map(f => [f.name, { type: f.type }])) }])) }, null, 1)); gen.push('gen/srv/srv/csn.json');
          if (hana) { Object.values(M.entities).forEach(e => { const tn = e.name.replace(/\./g, '_').toUpperCase(); FS.write(sp, `${root}/gen/db/src/gen/${tn}.hdbtable`, `COLUMN TABLE ${tn} (\n${CAP.columns(e).map(f => `  ${f.name.toUpperCase()} ${BAS.sqlType(f.type)}${f.key ? ' NOT NULL' : ''}`).join(',\n')},\n  PRIMARY KEY(${CAP.keyOf(e).toUpperCase()})\n)`); gen.push(`gen/db/src/gen/${tn}.hdbtable`); });
            FS.write(sp, root + '/gen/db/package.json', JSON.stringify({ name: 'deploy', dependencies: { '@sap/hdi-deploy': '^5' }, scripts: { start: 'node node_modules/@sap/hdi-deploy/deploy.js' } }, null, 2)); gen.push('gen/db/package.json'); }
          return ''; },
        () => `done > wrote output to:\n   ${gen.slice(0, 12).join('\n   ')}${gen.length > 12 ? `\n   ... ${gen.length - 12} more` : ''}\n\nbuild completed in ${300 + gen.length * 7} ms`], () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 200);
    }
    if (sub === 'deploy' || sub === 'd') {
      const to = flag(a, '--to') || 'sqlite';
      if (/^sqlite/.test(to)) { out(`/> successfully deployed to ${to === 'sqlite' ? 'db.sqlite' : to.split(':')[1]}`); return fin(); }
      if (/^hana/.test(to)) return BAS.deployHana(sp, t, root, to.split(':')[1], fin);
      err(`Unknown target ${to}`); return fin(false);
    }
    if (sub === 'bind') return BAS.cdsBind(sp, t, root, a.slice(1), fin);
    if (sub === 'env' || sub === 'e') {
      const pkg = pkgOf(sp, root); const prof = flag(a, '--profile', '-p') || 'development'; const key = a.slice(1).find(x => !x.startsWith('-') && x !== prof) || 'requires';
      const req = { middlewares: true, db: prof === 'production' && pkg.cds && pkg.cds.requires && pkg.cds.requires.db ? { kind: 'hana', impl: '@cap-js/hana' } : { impl: '@cap-js/sqlite', credentials: { url: ':memory:' }, kind: 'sqlite' }, auth: { kind: prof === 'production' && pkg.cds && pkg.cds.requires && pkg.cds.requires.auth ? 'xsuaa' : 'mocked' } };
      const priv = (() => { try { return JSON.parse(sp.fs[root + '/.cdsrc-private.json'] || '{}'); } catch (e) { return {}; } })(); const hy = ((priv.requires || {})['[hybrid]'] || {});
      if (prof === 'hybrid') Object.entries(hy).forEach(([k, v]) => { req[k] = { ...v }; });
      Object.entries((pkg.cds || {}).requires || {}).forEach(([k, v]) => { if (k !== 'db' && k !== 'auth') req[k] = v; });
      out(JSON.stringify(key === 'requires' ? req : (pkg.cds || {})[key] || {}, null, 2)); return fin();
    }
    if (sub === 'compile' || sub === 'c') {
      const M = CAP.model(FS.files(sp, root)); if (M.errors.length) { M.errors.forEach(e => err(`[ERROR] ${e.message.replace(root + '/', '')}`)); return fin(false); }
      const to = flag(a, '--to') || 'json';
      if (to === 'sql') out(Object.values(M.entities).map(e => `CREATE TABLE ${e.name.replace(/\./g, '_')} (\n${CAP.columns(e).map(f => `  ${f.name} ${BAS.sqlType(f.type, true)}${f.key ? ' NOT NULL' : ''}`).join(',\n')},\n  PRIMARY KEY(${CAP.keyOf(e)})\n);`).join('\n\n'));
      else if (to === 'edmx') out(Object.values(M.services).map(s => CAP.metadata(s)).join('\n'));
      else out(JSON.stringify({ definitions: Object.fromEntries([...Object.values(M.entities).map(e => [e.name, { kind: 'entity', elements: Object.fromEntries(e.fields.map(f => [f.name, { type: f.type, key: f.key || undefined }])) }]), ...Object.values(M.services).map(s => [s.name, { kind: 'service', '@path': s.path }])]) }, null, 2));
      return fin();
    }
    err(`Unknown command '${sub}'. Run cds help.`); return fin(false);
  }
  BAS.sqlType = (t, sqlite) => { const b = String(t).replace(/^cds\./, '').replace(/^localized\s+/, ''); const m = /^(\w+)(?:\(([\d,\s]+)\))?/.exec(b) || []; const n = m[2]; return ({ UUID: 'NVARCHAR(36)', String: `NVARCHAR(${n || 5000})`, LargeString: 'NCLOB', Integer: 'INTEGER', Int16: 'SMALLINT', Int32: 'INTEGER', Int64: 'BIGINT', UInt8: 'TINYINT', Decimal: n ? `DECIMAL(${n})` : 'DECIMAL', Double: 'DOUBLE', Boolean: 'BOOLEAN', Date: 'DATE', Time: 'TIME', DateTime: 'SECONDDATE', Timestamp: 'TIMESTAMP', Binary: `VARBINARY(${n || 5000})`, LargeBinary: 'BLOB', Vector: `REAL_VECTOR(${n || ''})` })[m[1]] || (/Association/.test(b) ? 'NVARCHAR(36)' : 'NVARCHAR(5000)'); };

  /* ---------- cf ---------- */
  function cf(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    sp.cf = sp.cf || {}; const c = sp.cf; const sub = a[0] || 'help';
    const needLogin = () => { if (!c.user) { err('Not logged in. Use \'cf login\' or \'cf login --sso\' to log in.\nFAILED'); fin(false); return true; } return false; };
    const needTarget = () => { if (needLogin()) return true; if (!c.org || !c.space) { err('No org and space targeted, use \'cf target -o ORG -s SPACE\' to target an org and space\nFAILED'); fin(false); return true; } return false; };
    if (sub === 'version' || sub === '-v' || sub === '--version') { out('cf version 8.14.1+e0a3b23.2025-06-10'); return fin(); }
    if (sub === 'help' || sub === '-h') { out('Getting started:\n   login, logout, target, api\nApps:\n   apps, app, push, start, stop, restart, logs, env\nServices:\n   marketplace, services, service, create-service, create-service-key, service-key, service-keys\nOrgs and spaces:\n   orgs, spaces\nMultiApps plugin:\n   deploy, undeploy, mtas'); return fin(); }
    if (sub === 'api') { if (a[1]) { c.api = a[1]; out(`Setting API endpoint to ${a[1]}...\nOK\n\nAPI endpoint:   ${a[1]}\nAPI version:    3.199.0\n\nNot logged in. Use 'cf login' or 'cf login --sso' to log in.`); c.user = null; return fin(); } out(`API endpoint:   ${c.api || '(not set)'}\nAPI version:    3.199.0`); return fin(); }
    if (sub === 'login' || sub === 'l') {
      const api = flag(a, '-a') || c.api; if (!api || api === true) { err('No API endpoint set. Use \'cf login -a API_URL\' or \'cf api API_URL\'.\nFAILED'); return fin(false); }
      const known = orgs().filter(sa => sa.cf.api === api); if (!known.length) { err(`Request error: Get "${api}": dial tcp: lookup ${api.replace(/^https?:\/\//, '')}: no such host\nTIP: If you are behind a firewall and require an HTTP proxy, verify the https_proxy environment variable is correctly set. Else, check your network connection.\nFAILED`); return fin(false); }
      c.api = api; out(`API endpoint: ${api}\n`);
      const finish = () => { c.user = S.me.email; out('\nAuthenticating...\nOK\n'); const o = flag(a, '-o'); const s = flag(a, '-s'); const sa = (o && saOfOrg(o)) || (known.length === 1 ? known[0] : null);
        if (o && !sa) { err(`Organization '${o}' not found.\nFAILED`); return fin(false); }
        if (sa) { c.org = sa.cf.org; out(`Targeted org ${c.org}.\n`); const spc = s ? sa.cf.spaces.find(x => x.name === s) : sa.cf.spaces.length === 1 ? sa.cf.spaces[0] : null; if (s && !spc) { err(`Space '${s}' not found.\nFAILED`); return fin(false); } if (spc) { c.space = spc.name; out(`Targeted space ${c.space}.\n`); } }
        else { out('Select an org:\n' + known.map((x, i) => `${i + 1}. ${x.cf.org}`).join('\n')); }
        out(`\nAPI endpoint:   ${api}\nAPI version:    3.199.0\nuser:           ${c.user}\norg:            ${c.org || 'No org targeted, use \'cf target -o ORG\''}\nspace:          ${c.space || 'No space targeted, use \'cf target -s SPACE\''}`); BAS.onCf && BAS.onCf(sp); fin(); };
      if (a.includes('--sso')) { const code = uid().slice(0, 10).toUpperCase(); sp.passcode = code; out(`Temporary Authentication Code ( Get one at ${api.replace('://api.', '://login.')}/passcode )`); t.ask = { prompt: 'Temporary Authentication Code: ', secret: true, fn: v => { if (v.trim() !== code) { err('Credentials were rejected, please try again.\nFAILED'); return fin(false); } finish(); }, link: { label: 'Get a passcode', code } }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; }
      t.ask = { prompt: 'Email: ', fn: email => { if (email.trim().toLowerCase() !== String(S.me.email).toLowerCase()) { t.ask = { prompt: 'Password: ', secret: true, fn: () => { err('Credentials were rejected, please try again.\nFAILED'); fin(false); } }; BAS.refreshTerm(sp, t, true); return; }
        t.ask = { prompt: 'Password: ', secret: true, fn: pw => { if (!pw) { err('Credentials were rejected, please try again.\nFAILED'); return fin(false); } finish(); } }; BAS.refreshTerm(sp, t, true); } };
      BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return;
    }
    if (sub === 'logout') { out('Logging out ' + (c.user || '') + '...\nOK'); c.user = null; c.org = null; c.space = null; BAS.onCf && BAS.onCf(sp); return fin(); }
    if (sub === 'target' || sub === 't') {
      if (needLogin()) return; const o = flag(a, '-o'); const s = flag(a, '-s');
      if (o) { const sa = saOfOrg(o); if (!sa || sa.cf.api !== c.api) { err(`Organization '${o}' not found.\nFAILED`); return fin(false); } c.org = o; c.space = sa.cf.spaces.length === 1 ? sa.cf.spaces[0].name : null; }
      if (s) { const sa = saOfOrg(c.org); if (!sa) { err('No org targeted.\nFAILED'); return fin(false); } if (!sa.cf.spaces.some(x => x.name === s)) { err(`Space '${s}' not found.\nFAILED`); return fin(false); } c.space = s; }
      out(`API endpoint:   ${c.api}\nAPI version:    3.199.0\nuser:           ${c.user}\norg:            ${c.org || 'No org targeted'}\nspace:          ${c.space || 'No space targeted, use \'cf target -s SPACE\''}`); BAS.onCf && BAS.onCf(sp); return fin();
    }
    if (sub === 'orgs') { if (needLogin()) return; out(`Getting orgs as ${c.user}...\n\nname\n${orgs().filter(sa => sa.cf.api === c.api).map(sa => sa.cf.org).join('\n')}`); return fin(); }
    if (sub === 'spaces') { if (needLogin()) return; const sa = saOfOrg(c.org); if (!sa) { err('No org targeted.\nFAILED'); return fin(false); } out(`Getting spaces in org ${c.org} as ${c.user}...\n\nname\n${sa.cf.spaces.map(s => s.name).join('\n')}`); return fin(); }
    const { sa, space } = BAS.cfTarget(sp);
    if (sub === 'apps' || sub === 'a') { if (needTarget()) return; C.cfEnsure && C.cfEnsure(sa); out(`Getting apps in org ${c.org} / space ${c.space} as ${c.user}...\n`); const rows = space.apps.map(ap => { const r = (space.routes || []).filter(x => x.apps.includes(ap.name)).map(x => `${x.host}.${x.domain}`).join(', '); return [ap.name, ap.state === 'Started' ? 'started' : 'stopped', `web:${ap.state === 'Started' ? ap.n : 0}/${ap.n}`, r]; }); out(rows.length ? T.table([['name', 'requested state', 'processes', 'routes'], ...rows]) : 'No apps found.'); return fin(); }
    if (sub === 'services' || sub === 's') { if (needTarget()) return; out(`Getting service instances in org ${c.org} / space ${c.space} as ${c.user}...\n`); const list = sa.insts.filter(i => !i.space || i.space === c.space); out('name   offering   plan   bound apps   last operation\n' + list.map(i => `${i.name}   ${i.svc}   ${i.plan}   ${(i.bindings || []).map(b => b.app).join(', ')}   create succeeded`).join('\n')); return fin(); }
    if (sub === 'marketplace' || sub === 'm') { if (needTarget()) return; out(`Getting all service offerings from marketplace in org ${c.org} / space ${c.space} as ${c.user}...\n\noffering   plans   description\n${sa.ents.map(e => `${e.svc}   ${e.plan}   ${((typeof CATALOG !== 'undefined' && CATALOG.find(x => x.tech === e.svc)) || {}).name || ''}`).join('\n')}`); return fin(); }
    if (sub === 'create-service-key' || sub === 'csk') { if (needTarget()) return; const [inst, key] = a.slice(1); const i = sa.insts.find(x => x.name === inst); if (!i) { err(`Service instance '${inst}' not found\nFAILED`); return fin(false); } if (!key) { err('Incorrect Usage: the required arguments `SERVICE_INSTANCE` and `SERVICE_KEY` were not provided\nFAILED'); return fin(false); } i.keys = i.keys || []; if (i.keys.some(k => k.name === key)) { out(`Service key ${key} already exists`); return fin(); } i.keys.push({ name: key, created: now(), json: C.keyJson(i.svc, sa) }); out(`Creating service key ${key} for service instance ${inst} as ${c.user}...\nOK`); return fin(); }
    if (sub === 'service-key') { if (needTarget()) return; const [inst, key] = a.slice(1); const i = sa.insts.find(x => x.name === inst); const k = i && (i.keys || []).find(x => x.name === key); if (!k) { err(`No service key ${key} found for service instance ${inst}\nFAILED`); return fin(false); } if (!k.json) k.json = C.keyJson(i.svc, sa); out(`Getting key ${key} for service instance ${inst} as ${c.user}...\n\n${JSON.stringify({ credentials: k.json }, null, 2)}`); return fin(); }
    if (sub === 'service-keys') { if (needTarget()) return; const i = sa.insts.find(x => x.name === a[1]); if (!i) { err(`Service instance '${a[1]}' not found\nFAILED`); return fin(false); } out(`Getting keys for service instance ${a[1]} as ${c.user}...\n\nname\n${(i.keys || []).map(k => k.name).join('\n')}`); return fin(); }
    if (sub === 'deploy') { if (needTarget()) return; return BAS.mtaDeploy(sp, t, a.slice(1), fin); }
    if (sub === 'mtas') { if (needTarget()) return; out(`Getting multi-target apps in org ${c.org} / space ${c.space} as ${c.user}...\nOK\nmta id   version\n${(S.bas.mtas || []).filter(m => m.org === c.org && m.space === c.space).map(m => `${m.id}   ${m.version}`).join('\n')}`); return fin(); }
    if (sub === 'logs' || sub === 'env' || sub === 'app' || sub === 'start' || sub === 'stop' || sub === 'restart') {
      if (needTarget()) return; const ap = space.apps.find(x => x.name === a[1]); if (!ap) { err(`App '${a[1]}' not found.\nFAILED`); return fin(false); }
      if (sub === 'logs') { out(`Retrieving logs for app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\n`); (ap.logs || []).slice(-60).forEach(l => out(`   ${l.t} ${l.src} OUT ${l.msg}`)); return fin(); }
      if (sub === 'env') { const d = (S.bas.cfApps || {})[ap.id]; out(`Getting env variables for app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\nSystem-Provided:\nVCAP_SERVICES: ${JSON.stringify(d ? d.vcap || {} : {}, null, 2)}\n\nVCAP_APPLICATION: ${JSON.stringify({ application_name: ap.name, space_name: c.space, organization_name: c.org }, null, 2)}`); return fin(); }
      if (sub === 'app') { const r = (space.routes || []).filter(x => x.apps.includes(ap.name)).map(x => `${x.host}.${x.domain}`).join(', '); out(`Showing health and status for app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\n\nname:              ${ap.name}\nrequested state:   ${ap.state === 'Started' ? 'started' : 'stopped'}\nroutes:            ${r}\nbuildpacks:        ${ap.buildpack}\n\ntype:           web\ninstances:      ${ap.state === 'Started' ? ap.n : 0}/${ap.n}\nmemory usage:   ${ap.mem}M`); return fin(); }
      ap.state = sub === 'stop' ? 'Stopped' : 'Started'; out(`${sub === 'stop' ? 'Stopping' : sub === 'start' ? 'Starting' : 'Restarting'} app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\nOK`); return fin();
    }
    if (BAS.cfMore && BAS.cfMore[sub]) return BAS.cfMore[sub](sp, t, a, { out, err, fin, needLogin, needTarget, c, sa, space });
    err(`'${sub}' is not a registered command. See 'cf help -a'`); return fin(false);
  }

  /* ---------- mbt ---------- */
  function mbt(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    if (a[0] === '-v' || a[0] === '--version' || a[0] === 'version') { out('Cloud MTA Build Tool version 1.2.34'); return fin(); }
    if (a[0] !== 'build') { out('Usage:\n  mbt build [flags]\n\nFlags:\n  -p, --platform string   cf, neo or xsa (default "cf")\n  -t, --target string     the folder for the generated MTAR file'); return fin(); }
    const root = FS.projectOf(sp, t.cwd); if (!root || !FS.isFile(sp, root + '/mta.yaml')) { err(`[${new Date().toTimeString().slice(0, 8)}] ERROR could not build the MTA project: could not get the MTA project: could not read the "${t.cwd}/mta.yaml" file: open ${t.cwd}/mta.yaml: no such file or directory`); return fin(false); }
    const y = sp.fs[root + '/mta.yaml']; const id = (/^ID:\s*(\S+)/m.exec(y) || [])[1]; const ver = (/^version:\s*(\S+)/m.exec(y) || [])[1] || '1.0.0';
    const mods = [...y.matchAll(/^\s*-\s*name:\s*(\S+)\s*\n\s*type:\s*(\S+)/gm)].filter(m => !/^(com\.sap\.xs|org\.cloudfoundry)/.test(m[2])).map(m => m[1]);
    if (!id) { err('ERROR could not build the MTA project: the "ID" property is missing in mta.yaml'); return fin(false); }
    const ts = () => `[${new Date().toTimeString().slice(0, 8)}]`;
    t.busy = { name: 'mbt' };
    stream(sp, t, [`@TS INFO Cloud MTA Build Tool version 1.2.34`, `@TS INFO generating the "Makefile_${uid().slice(0, 8)}.mta" file...`, `@TS INFO done`, `@TS INFO executing the "make -f Makefile.mta p=cf mtar= strict=true mode=" command...`, `@TS INFO validating the MTA project`, `@TS INFO running the "before-all" build...`, `@TS INFO executing the "npm ci" command...`,
      () => { const nm = BAS.installedOf(sp, root); if (!Object.keys(nm).length) throw new Error(`${ts()} ERROR the "before-all" build failed: npm ci needs installed packages. Run npm install first.`); return `added ${Object.keys(nm).length * 20} packages in 3s`; },
      `@TS INFO executing the "npx cds build --production" command...`,
      () => { const M = CAP.model(FS.files(sp, root)); if (M.errors.length) throw new Error(M.errors.map(e => `[ERROR] ${e.message.replace(root + '/', '')}`).join('\n') + `\n${ts()} ERROR the "before-all" build failed`); return 'build completed'; },
      ...mods.flatMap(m => [`@TS INFO building the "${m}" module...`, `@TS INFO finished building the "${m}" module`]),
      `@TS INFO generating the metadata...`, `@TS INFO generating the MTA archive...`,
      () => { FS.write(sp, `${root}/mta_archives/${id}_${ver}.mtar`, `MTA archive (practice)\nID: ${id}\nversion: ${ver}\nmodules: ${mods.join(', ')}\nbuilt: ${now()}\n`); sp.mtar = sp.mtar || {}; sp.mtar[`${root}/mta_archives/${id}_${ver}.mtar`] = { root, id, ver, snapshot: FS.files(sp, root), mta: y }; return `${ts()} INFO the MTA archive generated at: ${root}/mta_archives/${id}_${ver}.mtar`; },
      `@TS INFO cleaning temporary files...`], () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 160);
  }

  /* ---------- git ---------- */
  function git(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err'); const root = FS.projectOf(sp, t.cwd) || t.cwd;
    sp.git = sp.git || {}; const g = sp.git[root];
    if (a[0] === '--version') { out('git version 2.47.1'); return fin(); }
    if (a[0] === 'init') { if (g) { out(`Reinitialized existing Git repository in ${root}/.git/`); return fin(); } sp.git[root] = { branch: 'main', commits: [], base: {}, staged: {} }; FS.mkdir(sp, root + '/.git'); out(`Initialized empty Git repository in ${root}/.git/`); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
    if (a[0] === 'clone') { const pos = a.slice(1).filter(x => !x.startsWith('-')); const url = pos[0]; if (!url) { err('fatal: You must specify a repository to clone.\n\nusage: git clone [<options>] [--] <repo> [<dir>]'); return fin(false); }
      const rem = BAS.remoteOf && BAS.remoteOf(url); const name = pos[1] || url.replace(/\.git$/, '').replace(/\/$/, '').split('/').pop(); const dest = FS.resolve(t.cwd, name);
      if (FS.isDir(sp, dest) && Object.keys(FS.files(sp, dest)).length) { err(`fatal: destination path '${name}' already exists and is not an empty directory.`); return fin(false); }
      out(`Cloning into '${name}'...`);
      if (!rem) { err(/^https?:\/\//.test(url) ? `remote: Repository not found.\nfatal: repository '${url}' not found\n(This practice dev space can clone: ${Object.keys(BAS.REMOTES || {}).map(k => k + '.git').join(', ') || 'none'})` : `fatal: repository '${url}' does not exist`); return fin(false); }
      const files = Object.entries(rem.files); const n = files.length; t.busy = { name: 'git' };
      stream(sp, t, [`remote: Enumerating objects: ${n * 37 + 211}, done.`, `remote: Counting objects: 100% (${n * 12 + 64}/${n * 12 + 64}), done.`, `remote: Compressing objects: 100% (${n * 9 + 40}/${n * 9 + 40}), done.`, `Receiving objects: 100% (${n * 37 + 211}/${n * 37 + 211}), ${(files.reduce((x, [, v]) => x + v.length, 0) / 1024 / 1024 * 7.3).toFixed(2)} MiB | 8.42 MiB/s, done.`, `Resolving deltas: 100% (${n * 5 + 30}/${n * 5 + 30}), done.`,
        () => { FS.mkdir(sp, dest); files.forEach(([f, v]) => FS.write(sp, dest + '/' + f, v)); FS.mkdir(sp, dest + '/.git'); sp.git[dest] = { branch: rem.branch, commits: [{ id: uid() + uid().slice(0, 4), msg: 'Initial commit (cloned)', at: now(), n }], base: Object.fromEntries(files), staged: {}, remote: url }; if (window.PR) PR.emit('git-clone', { url, dest }); return ''; }], () => { BAS.refreshTree && BAS.refreshTree(sp); save(); fin(); }, 120);
      return; }
    if (!g) { err('fatal: not a git repository (or any of the parent directories): .git'); return fin(false); }
    const ch = BAS.gitChanges(sp, root);
    if (a[0] === 'status') { out(`On branch ${g.branch}\n${g.commits.length ? '' : '\nNo commits yet\n'}`); const st = ch.filter(x => g.staged[x.f]); const un = ch.filter(x => !g.staged[x.f]); if (st.length) out('Changes to be committed:\n' + st.map(x => `\t${x.k === 'A' ? 'new file' : x.k === 'D' ? 'deleted' : 'modified'}:   ${x.f}`).join('\n') + '\n'); if (un.length) out('Changes not staged for commit / untracked files:\n' + un.map(x => `\t${x.k === 'A' ? 'new file' : x.k === 'D' ? 'deleted' : 'modified'}:   ${x.f}`).join('\n')); if (!ch.length) out('nothing to commit, working tree clean'); return fin(); }
    if (a[0] === 'add') { const all = a.includes('.') || a.includes('-A') || a.includes('--all'); ch.forEach(x => { if (all || a.slice(1).includes(x.f)) g.staged[x.f] = true; }); return fin(); }
    if (a[0] === 'commit') { const msg = flag(a, '-m'); const st = ch.filter(x => g.staged[x.f] || a.includes('-a')); if (!st.length) { out(`On branch ${g.branch}\nnothing to commit, working tree clean`); return fin(false); } if (!msg || msg === true) { err('Aborting commit due to empty commit message.'); return fin(false); } const id = uid() + uid().slice(0, 4); st.forEach(x => { if (x.k === 'D') delete g.base[x.f]; else g.base[x.f] = sp.fs[root + '/' + x.f]; delete g.staged[x.f]; }); g.commits.unshift({ id, msg, at: now(), n: st.length }); out(`[${g.branch}${g.commits.length === 1 ? ' (root-commit)' : ''} ${id.slice(0, 7)}] ${msg}\n ${st.length} file${st.length === 1 ? '' : 's'} changed`); return fin(); }
    if (a[0] === 'log') { if (!g.commits.length) { err(`fatal: your current branch '${g.branch}' does not have any commits yet`); return fin(false); } out(g.commits.map(c => a.includes('--oneline') ? `${c.id.slice(0, 7)} ${c.msg}` : `commit ${c.id}\nAuthor: ${S.me.name || 'user'} <${S.me.email}>\nDate:   ${new Date(c.at).toString()}\n\n    ${c.msg}\n`).join('\n')); return fin(); }
    if (a[0] === 'branch' && (a[1] === '-M' || a[1] === '-m') && a[2]) { g.branch = a[2]; save(); return fin(); }
    if (a[0] === 'branch') { out(`* ${g.branch}`); return fin(); }
    // your own GitHub repository: git remote add origin https://github.com/<you>/<repo>.git, then git push (MyBTP keeps the pushed files in S.gh)
    if (a[0] === 'remote' && a[1] === 'add') { const url = a[3]; if (!url || a[2] !== 'origin') { err('usage: git remote add origin <url>'); return fin(false); } if (g.remote) { err('error: remote origin already exists.'); return fin(false); } if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(\.git)?$/.test(url)) { err(`fatal: '${url}' does not look like a GitHub repository URL (https://github.com/<owner>/<repo>.git)`); return fin(false); } g.remote = url; g.own = true; save(); return fin(); }
    if (a[0] === 'remote' && (a[1] === 'remove' || a[1] === 'rm') && g.remote) { delete g.remote; delete g.own; save(); return fin(); }
    if (a[0] === 'push' && g.remote && g.own) { if (!g.commits.length) { err(`error: src refspec ${g.branch} does not match any\nerror: failed to push some refs to '${g.remote}'`); return fin(false); }
      const key = BAS.ghKey(g.remote); S.gh = S.gh || {}; const prev = S.gh[key]; const n = Object.keys(g.base).length;
      S.gh[key] = { url: g.remote, owner: key.split('/')[0], repo: key.split('/')[1], branch: g.branch, files: Object.assign({}, g.base), head: g.commits[0].id, msg: g.commits[0].msg, at: now() }; save();
      out(`Enumerating objects: ${n * 3 + 2}, done.\nCounting objects: 100% (${n * 3 + 2}/${n * 3 + 2}), done.\nWriting objects: 100% (${n * 3 + 2}/${n * 3 + 2}), ${(JSON.stringify(g.base).length / 1024).toFixed(2)} KiB | 2.10 MiB/s, done.\nTotal ${n * 3 + 2} (delta 0), reused 0 (delta 0), pack-reused 0\nTo ${g.remote}\n ${prev ? `${prev.head.slice(0, 7)}..${g.commits[0].id.slice(0, 7)}  ${g.branch} -> ${g.branch}` : `* [new branch]      ${g.branch} -> ${g.branch}`}${a.includes('-u') || a.includes('--set-upstream') ? `\nbranch '${g.branch}' set up to track 'origin/${g.branch}'.` : ''}`);
      if (window.PR) PR.emit('git-push', { url: g.remote, key, files: Object.keys(g.base) }); return fin(); }
    if (a[0] === 'remote' && g.remote) { out(a.includes('-v') ? `origin\t${g.remote} (fetch)\norigin\t${g.remote} (push)` : 'origin'); return fin(); }
    if (a[0] === 'pull' && g.remote) { out('Already up to date.'); return fin(); }
    if (a[0] === 'push' && g.remote) { err(`remote: Permission to ${g.remote.replace(/^https:\/\/github.com\//, '').replace(/\.git$/, '')}.git denied.\nfatal: unable to access '${g.remote}': The requested URL returned error: 403`); return fin(false); }
    if (a[0] === 'push' || a[0] === 'pull' || a[0] === 'remote') { err('fatal: no remote repository is configured for this practice dev space. Your commits stay in the dev space.'); return fin(false); }
    err(`git: '${a[0]}' is not a git command. See 'git --help'.`); return fin(false);
  }
  BAS.ghKey = url => String(url || '').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '').toLowerCase();
  BAS.gitChanges = (sp, root) => { const g = sp.git && sp.git[root]; if (!g) return []; const cur = {}; Object.entries(FS.files(sp, root)).forEach(([f, c]) => { const rel = f.slice(root.length + 1); if (/^(node_modules|gen|mta_archives|\.git)\//.test(rel) || /^\.cdsrc-private\.json$|^\.env$/.test(rel)) return; cur[rel] = c; });
    const out = []; Object.keys(cur).forEach(f => { if (!(f in g.base)) out.push({ f, k: 'A' }); else if (g.base[f] !== cur[f]) out.push({ f, k: 'M' }); }); Object.keys(g.base).forEach(f => { if (!(f in cur)) out.push({ f, k: 'D' }); }); return out.sort((x, y) => x.f.localeCompare(y.f)); };

  /* ---------- curl ---------- */
  function curl(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    const url = a.find(x => /^https?:\/\/|^localhost/.test(x)); const method = (flag(a, '-X', '--request') || (a.includes('-d') || a.includes('--data') || a.includes('--data-urlencode') ? 'POST' : 'GET')).toString().toUpperCase();
    const enc = []; a.forEach((x, i) => { if (x === '--data-urlencode') { const v = String(a[i + 1] || ''); const k = v.indexOf('='); enc.push(k > 0 ? v.slice(0, k) + '=' + encodeURIComponent(v.slice(k + 1)) : encodeURIComponent(v)); } });
    const data = enc.length ? enc.join('&') : flag(a, '-d', '--data'); const hdrs = {}; if (enc.length) hdrs['content-type'] = 'application/x-www-form-urlencoded'; a.forEach((x, i) => { if (x === '-H' || x === '--header') { const [k, ...v] = a[i + 1].split(':'); hdrs[k.trim().toLowerCase()] = v.join(':').trim(); } });
    const user = flag(a, '-u', '--user');
    if (!url) { err('curl: no URL specified!'); return fin(false); }
    t.busy = { name: 'curl' };
    BAS.http(sp, method, url, data && data !== true ? data : null, hdrs, user).then(r => { t.busy = null; if (a.includes('-i')) out(`HTTP/1.1 ${r.status}\n${Object.entries(r.headers || {}).map(([k, v]) => `${k}: ${v}`).join('\n')}\n`); out(typeof r.body === 'string' ? r.body : JSON.stringify(r.body)); fin(); }).catch(e => { t.busy = null; err(e.message); fin(false); });
  }
})();
