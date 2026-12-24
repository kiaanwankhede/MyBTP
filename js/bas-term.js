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
    rm: (sp, p) => { delete sp.fs[p]; delete sp.dirs[p]; Object.keys(sp.git || {}).forEach(r => { if (r === p || r.startsWith(p + '/') || p === r + '/.git') delete sp.git[r]; }); Object.keys(sp.fs).forEach(f => { if (f.startsWith(p + '/')) delete sp.fs[f]; }); Object.keys(sp.dirs).forEach(d => { if (d.startsWith(p + '/')) delete sp.dirs[d]; }); },
    mv: (sp, a, b) => { if (FS.isFile(sp, a)) { FS.write(sp, b, sp.fs[a]); delete sp.fs[a]; return; } Object.keys(sp.git || {}).forEach(r => { if (r === a || r.startsWith(a + '/')) { sp.git[b + r.slice(a.length)] = sp.git[r]; delete sp.git[r]; } }); Object.keys(sp.fs).forEach(f => { if (f === a || f.startsWith(a + '/')) { FS.write(sp, b + f.slice(a.length), sp.fs[f]); delete sp.fs[f]; } }); Object.keys(sp.dirs).forEach(d => { if (d === a || d.startsWith(a + '/')) { sp.dirs[b + d.slice(a.length)] = true; delete sp.dirs[d]; } }); },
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
    const n = pkg.name; const rcs = XSUAA.fromModel(CAP.model(FS.files(sp, root)))['role-templates'].filter(x => !x['attribute-references'].length); const hana = !!(pkg.cds && pkg.cds.requires && pkg.cds.requires.db) || FS.isFile(sp, root + '/db/undeploy.json'); const xs = FS.isFile(sp, root + '/xs-security.json'); const dest = !!(pkg.cds && pkg.cds.requires && pkg.cds.requires.destinations);
    return `_schema-version: 3.3.0\nID: ${n}\nversion: 1.0.0\ndescription: "${pkg.description || 'A simple CAP project.'}"\nparameters:\n  enable-parallel-deployments: true\nbuild-parameters:\n  before-all:\n    - builder: custom\n      commands:\n        - npm ci\n        - npx cds build --production\nmodules:\n  - name: ${n}-srv\n    type: nodejs\n    path: gen/srv\n    parameters:\n      instances: 1\n      buildpack: nodejs_buildpack\n    build-parameters:\n      builder: npm-ci\n    provides:\n      - name: srv-api # required by consumers of CAP services (e.g. approuter)\n        properties:\n          srv-url: \${default-url}\n    requires:\n${hana ? `      - name: ${n}-db\n` : ''}${xs ? `      - name: ${n}-auth\n` : ''}${dest ? `      - name: ${n}-destination\n` : ''}${hana ? `\n  - name: ${n}-db-deployer\n    type: hdb\n    path: gen/db\n    parameters:\n      buildpack: nodejs_buildpack\n    requires:\n      - name: ${n}-db\n` : ''}\nresources:\n${hana ? `  - name: ${n}-db\n    type: com.sap.xs.hdi-container\n    parameters:\n      service: hana\n      service-plan: hdi-shared\n` : ''}${xs ? `  - name: ${n}-auth\n    type: org.cloudfoundry.managed-service\n    parameters:\n      service: xsuaa\n      service-plan: application\n      path: ./xs-security.json\n      config:\n        xsappname: ${n}-\${org}-\${space}\n        tenant-mode: dedicated\n${rcs.length ? `        role-collections:\n${rcs.map(x => `          - name: '${x.name} (${n} \${org}-\${space})'\n            description: 'generated'\n            role-template-references:\n              - '$XSAPPNAME.${x.name}'\n`).join('')}` : ''}` : ''}${dest ? `  - name: ${n}-destination\n    type: org.cloudfoundry.managed-service\n    parameters:\n      service: destination\n      service-plan: lite\n` : ''}`;
  };
  // cds add hana / xsuaa / destination with an existing mta.yaml: written again if you have not changed it, otherwise the missing resource is inserted
  function mtaSync(sp, root, pkg, before, feat, out) {
    const f = root + '/mta.yaml'; if (before === null) return; const next = MTA(sp, root, pkg); const n = pkg.name; const res = `${n}-${{ hana: 'db', xsuaa: 'auth' }[feat] || feat}`; if (sp.fs[f] === next) return;
    if (sp.fs[f] === before) FS.write(sp, f, next);
    else if (new RegExp(`\\n  - name: ${res}\\n`).test(sp.fs[f])) return;
    else { const block = (new RegExp(`\\n  - name: ${res}\\n[\\s\\S]*?(?=\\n  - name: |$)`).exec(next.slice(next.indexOf('\nresources:'))) || [''])[0].replace(/\s*$/, ''); let y = sp.fs[f].replace(/\s*$/, '\n'); y = y.replace(/(\n  - name: [\w.-]+-srv[\s\S]*?\n    requires:\n)/, `$1      - name: ${res}\n`); FS.write(sp, f, y.replace(/\s*$/, '') + block + '\n'); }
    out('updated mta.yaml');
  }
  BAS.capAdd = (sp, root, feat, out) => {
    const pkg = pkgOf(sp, root); if (!pkg) throw new Error('package.json is not valid JSON');
    pkg.cds = pkg.cds || {}; pkg.cds.requires = pkg.cds.requires || {}; const mta0 = FS.isFile(sp, root + '/mta.yaml') ? MTA(sp, root, pkgOf(sp, root)) : null;
    const add = (f, c, quiet) => { if (!FS.isFile(sp, root + '/' + f)) { FS.write(sp, root + '/' + f, c); if (!quiet) out(`created ${f}`); } else if (!quiet) out(`skipping ${f} (exists)`); };
    if (feat === 'hana') { pkg.dependencies['@cap-js/hana'] = '^2'; pkg.cds.requires.db = pkg.cds.requires.db || {}; pkg.cds.requires.db['[production]'] = { kind: 'hana' }; pkg.cds.sql = { native_hana_associations: false }; add('db/undeploy.json', '[\n  "src/gen/**/*.hdbview",\n  "src/gen/**/*.hdbindex",\n  "src/gen/**/*.hdbconstraint",\n  "src/gen/**/*_drafts.hdbtable",\n  "src/gen/**/*.hdbcalculationview"\n]\n'); add('db/src/.hdiconfig', JSON.stringify({ file_suffixes: { hdbtable: { plugin_name: 'com.sap.hana.di.table' }, hdbview: { plugin_name: 'com.sap.hana.di.view' }, hdbindex: { plugin_name: 'com.sap.hana.di.index' }, hdbconstraint: { plugin_name: 'com.sap.hana.di.constraint' } } }, null, 2) + '\n'); out('updated package.json'); setPkg(sp, root, pkg); mtaSync(sp, root, pkg, mta0, feat, out); }
    else if (feat === 'xsuaa') { pkg.dependencies['@sap/xssec'] = '^4'; const au = pkg.cds.requires.auth; pkg.cds.requires.auth = Object.assign({}, typeof au === 'string' ? { kind: au } : au, { '[production]': { kind: 'xsuaa' } }); add('xs-security.json', JSON.stringify(XSUAA.fromModel(CAP.model(FS.files(sp, root))), null, 2) + '\n'); out('updated package.json'); setPkg(sp, root, pkg); mtaSync(sp, root, pkg, mta0, feat, out); }
    // the runtime reads destinations of the subaccount through a bound instance of the Destination service
    else if (feat === 'destination') { pkg.cds.requires.destinations = true; out('updated package.json'); setPkg(sp, root, pkg); mtaSync(sp, root, pkg, mta0, feat, out); }
    else if (feat === 'mta') { setPkg(sp, root, pkg); add('mta.yaml', MTA(sp, root, pkg)); return; }
    else if (feat === 'tiny-sample') { add('srv/cat-service.cds', '@odata\nservice CatalogService {\n  entity Books {\n    key ID     : Integer;\n        title  : String;\n        author : String;\n  }\n}\n'); add('db/data/CatalogService.Books.csv', 'ID,title,author\n201,Wuthering Heights,Emily Brontë\n207,Jane Eyre,Charlotte Brontë\n251,The Raven,Edgar Allan Poe\n252,Eleonora,Edgar Allan Poe\n271,Catweazle,Richard Carpenter\n'); }
    else if (feat === 'sample') { Object.entries(SAMPLE()).forEach(([f, c]) => add(f, c)); }
    else if (feat === 'data') { const M = CAP.model(FS.files(sp, root)); Object.values(M.entities).forEach(e => add(`db/data/${e.name.replace(/\.(?=[^.]*$)/, '-')}.csv`, CAP.columns(e).map(f => f.name).join(',') + '\n')); }
    else if (feat === 'http') { const M = CAP.model(FS.files(sp, root)); Object.values(M.services).forEach(s => add(`test/http/${s.short}.http`, `@server=http://localhost:4004\n@username=alice\n@password=\n\n${Object.keys(s.entities).map(e => `### Read ${e}\nGET {{server}}${s.path}/${e}\nAuthorization: Basic {{username}}:{{password}}\n`).join('\n')}${Object.values(s.ops).map(o => o.kind === 'function' ? `\n### Function ${o.name}\nGET {{server}}${s.path}/${o.name}(${o.params.map(p => `${p.name}='...'`).join(',')})\n` : `\n### Action ${o.name}\nPOST {{server}}${s.path}/${o.name}\nContent-Type: application/json\n\n${JSON.stringify(Object.fromEntries(o.params.map(p => [p.name, '...'])), null, 2)}\n`).join('')}`)); }
    else if (feat === 'nodejs') { out('nodejs is the default runtime'); }
    else throw new Error(`Unknown facet: ${feat}. Available: hana, xsuaa, destination, mta, sample, tiny-sample, data, http, nodejs`);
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
  // after a carriage return the terminal writes over the start of the line
  const shown = l => (l.includes('\r') ? l.split('\r').reduce((a, b) => b + a.slice(b.length)) : l);
  // the exit code that belongs to an error message; without one of these a command that fails ends with 1
  const CODES = [[/^curl: \((\d+)\)/m], [/^(ls|grep|sort|bash: test|sed: can't read|jq: error: Could not open)\b/, 2], [/^jq: 1 compile error/m, 3], [/^jq: (parse )?error/, 5], [/: command not found$/, 127], [/^bash: (?!cd:).*: No such file or directory$/, 127], [/: Permission denied$/, 126]];
  const fails = T.fails = (t, s) => { for (const [rx, code] of CODES) { const m = rx.exec(s); if (m) { t.last = code || +m[1]; return; } } };
  // part: the text ends without a line end (process.stdout.write, echo -n), so the next output goes on in the same line. t.part holds that line
  const print = (sp, t, s, c, part) => {
    if (c === 'err') fails(t, s); if (t.cap && c === 'err' && t.cap.quiet) return; let x = String(s); if (part && x.endsWith('\n')) { x = x.slice(0, -1); part = false; }
    if (t.cap && c !== 'err' && c !== 'cmd') { const l = t.cap.lines; if (t.cap.part && l.length) l[l.length - 1] += x; else l.push(x); t.cap.part = !!part; return; }
    BAS.lastPrint = Date.now(); const l = x.split('\n'); const last = t.lines[t.lines.length - 1];
    if (t.part != null && last && last.c === (c || '')) { l[0] = t.part + l[0]; t.lines.pop(); }
    l.forEach(y => t.lines.push({ t: shown(y), c: c || '' })); t.part = part ? l[l.length - 1] : null; if (t.lines.length > 1500) t.lines.splice(0, t.lines.length - 1500); BAS.refreshTerm && BAS.refreshTerm(sp, t);
  };
  T.print = print;
  T.prompt = (sp, t) => `${t.venv ? '(' + t.venv.split('/').pop() + ') ' : ''}user: ${t.cwd === PROJ ? 'projects' : t.cwd.startsWith(PROJ + '/') ? t.cwd.slice(PROJ.length + 1).split('/').pop() : t.cwd === HOME ? '~' : t.cwd.split('/').pop() || '/'} $ `;
  const later = (fn, ms) => setTimeout(fn, ms);
  // run a list of output lines with small delays, then call done; a step that throws ends the list, fail tells the caller
  function stream(sp, t, lines, done, gap = 90, fail) {
    let i = 0; t.busy = t.busy || { name: 'job' }; if (sp.ci) gap = Math.min(gap, 45); // builds of the CI/CD service
    const step = () => { if (!t.busy) return; if (i >= lines.length) { t.busy = null; save(); if (done) done(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } const l = lines[i++]; if (typeof l === 'function') { try { const r = l(); if (r) print(sp, t, r); } catch (e) { print(sp, t, e.message, 'err'); t.busy = null; if (fail) return fail(e); t.cap = null; save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; } } else { let x = Array.isArray(l) ? l[0] : l; if (typeof x === 'string' && x.startsWith('@TS')) x = `[${new Date().toTimeString().slice(0, 8)}]` + x.slice(3); print(sp, t, x, Array.isArray(l) ? l[1] : ''); } later(step, gap); };
    step();
  }
  T.stream = stream;
  // the names that a command of this terminal sees; $? is the exit code of the last command
  T.names = (t, vars) => Object.assign({ HOME, USER: 'user', PWD: t.cwd, '?': String(t.last || 0) }, t.set && t.set.u ? { '-u': 1 } : {}, t.env || {}, t.vars || {}, vars || {});
  // the words of a command line: quotes, backslashes and $NAME, ${NAME}, ${NAME:-other}, ${#NAME} (not between single quotes). Without quotes a
  // value is split at its spaces, except in NAME=value; "$@" gives one word for each argument of a script. Unknown names stay as they are (OData options such as $filter), with strict they are empty.
  const argsOf = T.args = (s, E, strict) => {
    const out = []; let cur = ''; let has = false; let q = null; const push = () => { if (has) out.push(cur); cur = ''; has = false; };
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]; const nx = s[i + 1];
      if (ch === '\\' && q !== "'" && nx !== undefined && (q ? /["\\$`]/ : /[^\w\s]/).test(nx)) { cur += nx; has = true; i++; continue; }
      const v = ch === '$' && E && q !== "'" ? /^\$(?:\{(#?)([A-Za-z_]\w*|\d+|[@*#?])(?::?-([^{}]*))?\}|([A-Za-z_]\w*|[\d@*#?]))/.exec(s.slice(i)) : null;
      if (v) { const k = v[2] || v[4]; i += v[0].length - 1; const known = k in E; if (!known && E['-u'] && v[3] === undefined) throw new Error(`bash: ${k}: unbound variable`); if (!known && v[3] === undefined && !v[1]) { if (!strict && !(/^\d$/.test(k) && '#' in E)) { cur += v[0]; has = true; } continue; }
        if (k === '@' && q && known && !v[1]) { const l = Array.from({ length: +E['#'] }, (_, n) => String(E[n + 1])); if (!l.length && !cur) has = false; l.forEach((y, n) => { if (n) push(); cur += y; has = true; }); continue; }
        const y0 = known ? String(E[k]) : v[3] === undefined ? '' : argsOf(`"${v[3]}"`, E, true).join(' '); const x = v[1] ? String(y0.length) : y0 || v[3] === undefined ? y0 : argsOf(`"${v[3]}"`, E, true).join(' ');
        if (q || /^[A-Za-z_]\w*=/.test(cur)) { cur += x; has = true; continue; } if (/^\s/.test(x)) push(); x.split(/\s+/).filter(Boolean).forEach((y, n) => { if (n) push(); cur += y; has = true; }); if (/\s$/.test(x)) push(); continue; }
      if (q) { if (ch === q) q = null; else cur += ch; continue; } if (ch === '"' || ch === "'") { q = ch; has = true; continue; } if (/\s/.test(ch)) { push(); continue; } cur += ch; has = true;
    }
    push(); return out; };
  const flag = (a, ...names) => { for (const n of names) { const i = a.indexOf(n); if (i >= 0) return a[i + 1] && !a[i + 1].startsWith('-') ? a[i + 1] : true; } return null; };

  T.run = (sp, t, line) => {
    line = String(line).replace(/\\\r?\n/g, ' ').replace(/(^|\s)\\(?=\s|$)/g, '$1'); // continuation lines and stray backslashes of a pasted multi-line command
    print(sp, t, T.prompt(sp, t) + line, 'cmd'); const raw = line.trim(); if (!raw) return;
    t.hist.push(raw); if (t.hist.length > 100) t.hist.shift();
    t.cap = null; T.sh(sp, t, raw);
  };
  const escapes = T.escapes = s => s.replace(/\\([nrt\\])/g, (m, c) => ({ n: '\n', r: '\r', t: '\t', '\\': '\\' })[c]);
  // runs one command; with o.cap its output goes to done(ok, text) instead of the screen (pipes, files and $( ), see bas-sh.js);
  // t.cap.open: the output has no newline at its end (echo -n, printf)
  function exec(sp, t, raw, done = () => {}, o = {}) {
    const E = T.names(t, o.vars); const a = argsOf(raw, E, /^echo\b/.test(raw));
    if (/\$\{?[A-Za-z_]/.test(raw)) raw = raw.split("'").map((x, i) => i % 2 ? x : x.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (m, k) => k in E ? E[k] : m)).join("'");
    // NAME=value: alone it sets a shell variable, in front of a command it counts for that command
    if (a.length && a.every(x => /^[A-Za-z_]\w*=/.test(x))) { a.forEach(x => { const i = x.indexOf('='); const k = x.slice(0, i); if (t.env && k in t.env) t.env[k] = x.slice(i + 1); else (t.vars = t.vars || {})[k] = x.slice(i + 1); }); save(); return done(true, ''); }
    t.cmdEnv = {}; while (a.length > 1 && /^[A-Za-z_]\w*=/.test(a[0])) { const kv = a.shift(); const i = kv.indexOf('='); t.cmdEnv[kv.slice(0, i)] = kv.slice(i + 1); } const cmd = a.shift();
    if (cmd === 'export') a.forEach((x, i) => { if (t.vars && x in t.vars) { a[i] = `${x}=${t.vars[x]}`; delete t.vars[x]; } });
    const prev = t.cap; if (o.cap) t.cap = { lines: [], quiet: o.quiet };
    const out = s => print(sp, t, s); const errOut = s => { if (o.quiet) fails(t, s); else print(sp, t, s, 'err'); }; out.part = s => print(sp, t, s, '', true); errOut.part = s => { if (o.quiet) fails(t, s); else print(sp, t, s, 'err', true); };
    const fin = (ok = true) => { let txt = ''; t.part = null; if (o.cap) { txt = t.cap && t.cap.lines.length ? t.cap.lines.join('\n') + (t.cap.open || t.cap.part ? '' : '\n') : ''; t.cap = prev; } save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); done(ok, txt); };
    try {
      switch (cmd) {
        case 'clear': t.lines = []; return fin();
        case 'pwd': out(t.cwd); return fin();
        case 'whoami': out('user'); return fin();
        case 'true': return fin();
        case 'false': return fin(false);
        case 'sleep': { const n = parseFloat(a[0]); if (isNaN(n)) { errOut(`sleep: ${a[0] === undefined ? 'missing operand' : `invalid time interval '${a[0]}'`}`); return fin(false); } const id = setTimeout(() => { t.busy = null; fin(); }, n * 1000 * (/m$/.test(a[0]) ? 60 : 1)); t.busy = { name: 'sleep', stop: () => { clearTimeout(id); t.busy = null; out('^C'); fin(false); } }; return; }
        case 'env': case 'printenv': { const E = Object.assign({ HOME, USER: 'user', PWD: t.cwd, SHELL: '/bin/bash', NODE_VERSION: '22.17.0' }, t.env || {}); if (a[0]) out(E[a[0]] || ''); else Object.entries(E).forEach(([k, v]) => out(`${k}=${v}`)); return fin(); }
        case 'cd': { const p = FS.resolve(t.cwd, a[0] || HOME); if (!FS.isDir(sp, p)) { errOut(`bash: cd: ${a[0]}: No such file or directory`); return fin(false); } t.cwd = p; return fin(); }
        case 'ls': case 'll': { const all = a.includes('-a') || a.includes('-la') || a.includes('-al') || cmd === 'll'; const long = a.some(x => /^-\w*l/.test(x)) || cmd === 'll'; const p = FS.resolve(t.cwd, a.find(x => !x.startsWith('-'))); const row = (n, k, f) => out(`${k === 'dir' ? 'drwxr-xr-x' : (sp.exe || {})[f] ? '-rwxr-xr-x' : '-rw-r--r--'} 1 user user ${String(k === 'dir' ? 4096 : BAS.isBin(sp.fs[f]) ? BAS.binBytes(sp.fs[f]).length : new Blob([sp.fs[f] || '']).size).padStart(6)} ${new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })} ${n}`);
          if (FS.isFile(sp, p)) { const n = a.find(x => !x.startsWith('-')); if (long) row(n, 'file', p); else out(n); return fin(); } if (!FS.isDir(sp, p)) { errOut(`ls: cannot access '${a.find(x => !x.startsWith('-'))}': No such file or directory`); return fin(false); }
          const items = FS.list(sp, p).filter(([n]) => all || !n.startsWith('.')); if (long) items.forEach(([n, k]) => row(n, k, p + '/' + n)); else if (items.length) out(t.cap ? items.map(x => x[0]).join('\n') : items.map(([n, k]) => k === 'dir' ? n + '/' : n).join('  ')); return fin(); } // one name per line in a pipe
        case 'cat': { for (const f of a) { const p = FS.resolve(t.cwd, f); if (!FS.isFile(sp, p)) { errOut(`cat: ${f}: ${FS.isDir(sp, p) ? 'Is a directory' : 'No such file or directory'}`); return fin(false); } out(sp.fs[p].replace(/\n$/, '')); } return fin(); }
        case 'mkdir': { a.filter(x => !x.startsWith('-')).forEach(x => FS.mkdir(sp, FS.resolve(t.cwd, x))); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'touch': { a.forEach(x => { const p = FS.resolve(t.cwd, x); if (!FS.isFile(sp, p)) FS.write(sp, p, ''); }); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'rm': { const rec = a.some(x => /^-\w*r/.test(x)); for (const x of a.filter(x => !x.startsWith('-'))) { const p = FS.resolve(t.cwd, x); if (FS.isDir(sp, p) && !FS.isFile(sp, p) && !rec) { errOut(`rm: cannot remove '${x}': Is a directory`); return fin(false); } if (!FS.isFile(sp, p) && !FS.isDir(sp, p)) { if (!a.some(y => /^-\w*f/.test(y))) { errOut(`rm: cannot remove '${x}': No such file or directory`); return fin(false); } continue; } FS.rm(sp, p); } BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'mv': case 'cp': { const [s1, d1] = a.filter(x => !x.startsWith('-')); const ps = FS.resolve(t.cwd, s1); let pd = FS.resolve(t.cwd, d1); if (!FS.isFile(sp, ps) && !FS.isDir(sp, ps)) { errOut(`${cmd}: cannot stat '${s1}': No such file or directory`); return fin(false); } if (FS.isDir(sp, pd) && !FS.isFile(sp, pd)) pd += '/' + ps.split('/').pop(); if (cmd === 'mv') FS.mv(sp, ps, pd); else if (FS.isFile(sp, ps)) FS.write(sp, pd, sp.fs[ps]); else Object.keys(sp.fs).filter(f => f.startsWith(ps + '/')).forEach(f => FS.write(sp, pd + f.slice(ps.length), sp.fs[f])); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
        case 'echo': { let e = false; while (/^-[neE]+$/.test(a[0] || '')) { const f = a.shift(); e = f.includes('e') || e; if (t.cap && f.includes('n')) t.cap.open = true; } const txt = a.join(' '); out(e ? escapes(txt) : txt); return fin(); }
        case 'node': if (a[0] === '-v' || a[0] === '--version') { out('v22.17.0'); return fin(); } if (BAS.extCmd && BAS.extCmd.node && a.length) return BAS.extCmd.node(sp, t, a, { out, errOut, fin, raw }); errOut('Run a file with node <file>.js (or npx tsx <file>.ts); run your CAP application with cds watch or npm start.'); return fin(false);
        case 'help': out('Commands in this dev space: ls, cd, pwd, cat, mkdir, touch, rm, mv, cp, echo, clear, git, npm, npx, cds, cds-tsx, cf, mbt, curl, node, npx tsx, python, pip. Text tools: jq, grep, head, tail, wc, sort, uniq, cut, tr, sed, base64, tee, seq, date. Also if, for, test, sleep and script files (bash file). && || ; | > >> $( ) and NAME=value work as in bash. Ctrl+C stops a running process.'); return fin();
        case 'npm': return npm(sp, t, a, fin);
        case 'npx': if (BAS.npxExt) { const r = BAS.npxExt(sp, t, a, { out, errOut, fin, raw }); if (r !== false) return r; } if (a[0] === 'cds') return cds(sp, t, a.slice(1), fin); if (a[0] === 'mbt') return mbt(sp, t, a.slice(1), fin); if (BAS.extCmd && /^(tsx|ts-node|node)$/.test(a[0]) && BAS.extCmd[a[0]]) return BAS.extCmd[a[0]](sp, t, a.slice(1), { out, errOut, fin, raw }); errOut(`npm error could not determine executable to run`); return fin(false);
        case 'cds': case 'cds-tsx': return cds(sp, t, a, fin);
        case 'cf': return cf(sp, t, a, fin);
        case 'mbt': return mbt(sp, t, a, fin);
        case 'git': return BAS.git(sp, t, a, fin); // bas-git.js
        case 'curl': return curl(sp, t, a, fin);
        default: if (BAS.extCmd && BAS.extCmd[cmd]) return BAS.extCmd[cmd](sp, t, a, { out, errOut, fin, raw }); if (cmd && cmd.includes('/')) return T.file(sp, t, cmd, a, { out, errOut, fin, raw }); errOut(`bash: ${cmd}: command not found`); return fin(false);
      }
    } catch (e) { errOut(e.message); return fin(false); }
  }
  T.exec = exec;
  // closes a terminal: the bin button, the menu and the command exit
  T.close = (sp, t) => { if (t.busy && t.busy.stop) t.busy.stop(); sp.terms.splice(sp.terms.indexOf(t), 1); if (sp.curTerm === t.id || !sp.terms.some(x => x.id === sp.curTerm)) sp.curTerm = (sp.terms[0] || {}).id; save(); render(); };

  /* ---------- npm ---------- */
  const NPM_DEPS = { '@cap-js/cds-test': 1, jest: 263, mocha: 76, vitest: 48, eslint: 86, '@cap-js/mcp': 23, '@cap-js/agents': 214, '@sap/cds': 168, express: 66, '@cap-js/sqlite': 12, '@sap/cds-dk': 0, '@cap-js/hana': 9, '@sap/xssec': 7, '@sap-ai-sdk/orchestration': 38, '@sap-ai-sdk/foundation-models': 31, '@sap-ai-sdk/ai-api': 24, dotenv: 1, '@cap-js/cds-types': 3, '@sap-ai-sdk/document-grounding': 22, '@sap-ai-sdk/prompt-registry': 22, '@sap-ai-sdk/langchain': 40, '@modelcontextprotocol/sdk': 90, tsx: 5, typescript: 0, 'ts-node': 14, '@types/node': 1 };
  const pkgCount = names => names.reduce((s, k) => s + 1 + (NPM_DEPS[k] || 4), 0); const npmSecs = n => (2 + n / 60).toFixed(0);
  const VERS = { '@cap-js/cds-test': '1.0.2', jest: '30.2.0', mocha: '11.7.4', vitest: '4.0.8', eslint: '9.39.1', '@cap-js/mcp': '1.5.2', '@cap-js/agents': '0.9.8', '@cap-js/attachments': '3.2.0', '@sap/cds': '9.4.1', express: '4.21.2', '@cap-js/sqlite': '2.0.2', '@sap/cds-dk': '9.4.0', '@cap-js/hana': '2.3.1', '@sap/xssec': '4.9.0', '@sap-ai-sdk/orchestration': '2.19.2', '@sap-ai-sdk/foundation-models': '2.19.2', '@sap-ai-sdk/ai-api': '2.19.2', dotenv: '17.2.3', '@cap-js/cds-types': '0.13.0', '@sap-ai-sdk/document-grounding': '2.19.2', '@sap-ai-sdk/prompt-registry': '2.19.2', '@sap-ai-sdk/langchain': '2.19.2', '@modelcontextprotocol/sdk': '1.32.3', tsx: '4.20.6', typescript: '5.9.3', 'ts-node': '10.9.2', '@types/node': '22.18.0' };
  // package-lock.json, shortened to the direct dependencies; npm ci (mbt build, CI/CD) compares it with package.json
  BAS.lockOf = (pkg, nm) => JSON.stringify({ name: pkg.name, version: pkg.version, lockfileVersion: 3, requires: true, packages: Object.assign({ '': { name: pkg.name, version: pkg.version, dependencies: pkg.dependencies || {}, devDependencies: pkg.devDependencies || {} } }, Object.fromEntries(Object.entries(nm).map(([k, v]) => [`node_modules/${k}`, { version: v, resolved: `https://registry.npmjs.org/${k}/-/${k.split('/').pop()}-${v}.tgz` }]))) }, null, 2) + '\n';
  BAS.lockError = (pkgText, lockText) => {
    if (lockText === undefined) return "npm error code EUSAGE\nnpm error\nnpm error The `npm ci` command can only install with an existing package-lock.json or\nnpm error npm-shrinkwrap.json with lockfileVersion >= 1. Run an install with npm@5 or\nnpm error later to generate a package-lock.json file, then try again.";
    let p, l; try { p = JSON.parse(pkgText); l = (JSON.parse(lockText).packages || {})[''] || {}; } catch (e) { return `npm error code EJSONPARSE\nnpm error JSON.parse ${e.message}`; }
    const miss = ['dependencies', 'devDependencies'].flatMap(k => Object.entries(p[k] || {}).filter(([n, v]) => (l[k] || {})[n] !== v).map(([n, v]) => `npm error Missing: ${n}@${v} from lock file`));
    return miss.length ? `npm error code EUSAGE\nnpm error\nnpm error \`npm ci\` can only install packages when your package.json and package-lock.json are in sync. Please update your lock file with \`npm install\` before continuing.\nnpm error\n${miss.join('\n')}` : ''; };
  BAS.installedOf = (sp, root) => { sp.nm = sp.nm || {}; return sp.nm[root] || {}; };
  // node_modules from package-lock.json
  BAS.npmCi = (sp, root) => { const l = JSON.parse(sp.fs[root + '/package-lock.json']).packages || {}; sp.nm = sp.nm || {}; sp.nm[root] = Object.fromEntries(Object.entries(l).filter(([k]) => /^node_modules\//.test(k)).map(([k, v]) => [k.slice(13), v.version])); FS.mkdir(sp, root + '/node_modules'); };
  function npm(sp, t, a, fin) {
    const out = s => print(sp, t, s); const root = FS.projectOf(sp, t.cwd);
    const sub = a[0];
    if (sub === '-v' || sub === '--version') { out('10.9.2'); return fin(); }
    if ((a.includes('-g') || a.includes('--global')) && BAS.npmGlobal) { const r = BAS.npmGlobal(sp, t, a, { out, err: x => print(sp, t, x, 'err'), fin, stream: (lines, done) => stream(sp, t, lines, done, 900) }); if (r !== false) return r; }
    if (!root || !FS.isFile(sp, root + '/package.json')) { if (sub === 'init') { const r = t.cwd; setPkg(sp, r, { name: r.split('/').pop(), version: '1.0.0', main: 'index.js', scripts: { test: 'echo "Error: no test specified" && exit 1' }, license: 'ISC' }); out(`Wrote to ${r}/package.json`); BAS.refreshTree && BAS.refreshTree(sp); return fin(); }
      print(sp, t, `npm error code ENOENT\nnpm error syscall open\nnpm error path ${t.cwd}/package.json\nnpm error errno -2\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '${t.cwd}/package.json'`, 'err'); return fin(false); }
    const pkg = pkgOf(sp, root); if (!pkg) { print(sp, t, 'npm error code EJSONPARSE\nnpm error JSON.parse Invalid package.json', 'err'); return fin(false); }
    // npm pkg get scripts.test, npm pkg set scripts.test="cds test"
    if (sub === 'pkg') {
      const path = k => k.match(/[^.[\]]+/g) || []; const get = k => path(k).reduce((o, x) => o === undefined || o === null ? undefined : o[x], pkg);
      if (a[1] === 'get') { out(JSON.stringify(a.length === 3 ? get(a[2]) || {} : a.length > 3 ? Object.fromEntries(a.slice(2).map(k => [k, get(k)])) : pkg, null, 2)); return fin(); }
      if (a[1] === 'set' && a.length > 2) { const js = a.includes('--json'); for (const x of a.slice(2).filter(y => y !== '--json')) { const i = x.indexOf('='); if (i < 1) { print(sp, t, 'npm error npm pkg set expects a key=value pair of args.', 'err'); return fin(false); } const p = path(x.slice(0, i)); let v = x.slice(i + 1); if (js) { try { v = JSON.parse(v); } catch (e) { print(sp, t, `npm error ${e.message}`, 'err'); return fin(false); } } p.slice(0, -1).reduce((o, k) => (o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {}), pkg)[p[p.length - 1]] = v; } setPkg(sp, root, pkg); if (BAS.onSave) BAS.onSave(sp, root + '/package.json'); return fin(); }
      if (a[1] === 'delete' && a[2]) { a.slice(2).forEach(k => { const p = path(k); const o = p.slice(0, -1).reduce((q, x) => q && q[x], pkg); if (o) delete o[p[p.length - 1]]; }); setPkg(sp, root, pkg); return fin(); }
      print(sp, t, 'Manages your package.json\n\nUsage:\nnpm pkg set <key>=<value> [<key>=<value> ...]\nnpm pkg get [<key> [<key> ...]]\nnpm pkg delete <key> [<key> ...]', 'err'); return fin(false);
    }
    if (sub === 'test' || sub === 't' || sub === 'tst') return npm(sp, t, ['run', 'test', ...a.slice(1)], fin);
    if (sub === 'ci') { const bad = BAS.lockError(sp.fs[root + '/package.json'], sp.fs[root + '/package-lock.json']); if (bad) { print(sp, t, bad, 'err'); return fin(false); } }
    if (['install', 'i', 'add', 'ci'].includes(sub)) {
      const names = a.slice(1).filter(x => !x.startsWith('-')); const dev = a.includes('-D') || a.includes('--save-dev');
      if (names.length) { const key = dev ? 'devDependencies' : 'dependencies'; pkg[key] = pkg[key] || {}; names.forEach(n => { const nm = n.replace(/@[\^~]?[\d.]+$/, ''); pkg[key][nm] = '^' + (VERS[nm] || '1.0.0'); }); setPkg(sp, root, pkg); }
      const all = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      const nm = {}; Object.keys(all).forEach(k => { nm[k] = VERS[k] || all[k].replace(/^[\^~]/, ''); }); sp.nm = sp.nm || {}; sp.nm[root] = nm; FS.mkdir(sp, root + '/node_modules'); if (sub !== 'ci') FS.write(sp, root + '/package-lock.json', BAS.lockOf(pkg, nm));
      const n = pkgCount(Object.keys(all));
      t.busy = { name: 'npm' };
      return stream(sp, t, [`\nadded ${n} packages, and audited ${n + 1} packages in ${npmSecs(n)}s\n\n${Math.round(n / 4)} packages are looking for funding\n  run \`npm fund\` for details\n\nfound 0 vulnerabilities`], () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 900);
    }
    if (sub === 'info' || sub === 'view' || sub === 'show') { const nm = String(a[1] || '').replace(/(.)@[\^~]?[\d.]+$/, '$1'); const r = BAS.npmInfo && BAS.npmInfo(nm, a[2]); if (!r) { print(sp, t, `npm error code E404\nnpm error 404 Not Found - GET https://registry.npmjs.org/${nm} - Not found`, 'err'); return fin(false); } out(r); if (window.PR) PR.emit('npm-info', { pkg: nm, field: a[2] || '' }); return fin(); }
    if (sub === 'ls') { const nm = BAS.installedOf(sp, root); out(`${pkg.name}@${pkg.version} ${root}`); Object.entries(nm).forEach(([k, v], i, arr) => out(`${i === arr.length - 1 ? '└──' : '├──'} ${k}@${v}`)); if (!Object.keys(nm).length) out('└── (empty)'); return fin(); }
    if (sub === 'start' || (sub === 'run' && a[1] === 'start')) { const s = (pkg.scripts || {}).start || ''; out(`\n> ${pkg.name}@${pkg.version} start\n> ${s}\n`); if (/cds-serve|cds serve|cds run/.test(s)) return cds(sp, t, ['serve'], fin); const nm = /^node\s+(\S+)/.exec(s); if (nm && BAS.extCmd && BAS.extCmd.node) return BAS.extCmd.node(sp, t, [nm[1]], { out: x => print(sp, t, x), errOut: x => print(sp, t, x, 'err'), fin, raw: s }); print(sp, t, `npm error Missing script: "start"`, 'err'); return fin(false); }
    if (sub === 'run') { const s = (pkg.scripts || {})[a[1]]; if (!a[1]) { out(`Lifecycle scripts included in ${pkg.name}@${pkg.version}:\n${Object.entries(pkg.scripts || {}).map(([k, v]) => `  ${k}\n    ${v}`).join('\n')}`); return fin(); } if (!s) { print(sp, t, `npm error Missing script: "${a[1]}"`, 'err'); return fin(false); } const more = a.slice(2).filter(x => x !== '--').map(x => /^[\w./:@=-]+$/.test(x) ? x : `'${x}'`).join(' '); const line = more ? `${s} ${more}` : s; out(`\n> ${pkg.name}@${pkg.version} ${a[1]}\n> ${line}\n`); t.inNpm = (t.inNpm || 0) + 1; return T.sh(sp, t, line, ok => { t.inNpm--; fin(ok); }); } // node_modules/.bin is on the path in there
    if (sub === 'uninstall' || sub === 'remove' || sub === 'rm') { a.slice(1).forEach(n => { if (pkg.dependencies) delete pkg.dependencies[n]; if (pkg.devDependencies) delete pkg.devDependencies[n]; const nm = BAS.installedOf(sp, root); delete nm[n]; }); setPkg(sp, root, pkg); out(`\nremoved ${a.length - 1} package(s), and audited packages in 1s\n\nfound 0 vulnerabilities`); return fin(); }
    print(sp, t, `Unknown command: "${sub}"\n\nTo see a list of supported npm commands, run:\n  npm help`, 'err'); return fin(false);
  }

  /* ---------- cds ---------- */
  function cds(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    const sub = a[0] || 'help'; const root = FS.projectOf(sp, t.cwd);
    if (sub === 'v' || sub === 'version' || sub === '-v' || sub === '--version') { out(`@cap-js/asyncapi: 1.0.3\n@cap-js/cds-types: 0.13.0\n@cap-js/db-service: 2.5.1\n@cap-js/sqlite: 2.0.2\n@sap/cds: 9.4.1\n@sap/cds-compiler: 6.3.4\n@sap/cds-dk (global): 9.4.0\n@sap/cds-mtxs: 3.4.1\nNode.js: v22.17.0\nhome: /home/user/.node_modules_global/lib/node_modules/@sap/cds`); return fin(); }
    if (sub === 'help' || sub === '-h') { out('USAGE\n    cds <command> [<args>]\n\nCOMMANDS\n    i | init        jump-start cds-based projects\n    a | add         add a feature to an existing project (hana, xsuaa, destination, mta, sample, data, http)\n        import      make a service definition from the EDMX file of another system\n    w | watch       run and restart on file changes\n    s | serve       run your services in local server\n    b | build       prepare for deployment\n    d | deploy      deploy to databases (sqlite, hana)\n        bind        bind to cloud services for hybrid testing\n    t | test        run the unit tests (needs @cap-js/cds-test)\n    l | lint        check the code with ESLint\n    e | env         inspect effective configuration\n    c | compile     compile cds models to different outputs (--to json, sql, edmx, xsuaa, mcp)\n        up          build and deploy to Cloud Foundry\n    v | version     get detailed version information'); return fin(); }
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
      feats.sort((x, y) => (x === 'mta') - (y === 'mta')); // mta.yaml needs to know the other features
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
    if (sub === 'import') return BAS.cdsImport(sp, t, root, a.slice(1), { out, err, fin });
    if (sub === 'bind') return BAS.cdsBind(sp, t, root, a.slice(1), fin);
    if (sub === 'test' || sub === 't') return BAS.cdsTest(sp, t, a.slice(1), { out, errOut: err, fin });
    if (sub === 'lint' || sub === 'l') return BAS.lintCmd(sp, t, a.slice(1), { out, errOut: err, fin });
    // cds up: build the archive into gen/mta.tar and deploy it
    if (sub === 'up') { const { c, space } = BAS.cfTarget(sp); if (!c.user || !space) { err("Not logged in or no space targeted. Use 'cf login' first."); return fin(false); } if (!FS.isFile(sp, root + '/mta.yaml')) { err('[cds] - No mta.yaml found. Run cds add mta first.'); return fin(false); }
      return mbt(sp, t, ['build', '-t', 'gen', '--mtar', 'mta.tar'], ok => ok === false ? fin(false) : BAS.mtaDeploy(sp, t, [root + '/gen/mta.tar', '-f'], fin)); }
    if (sub === 'env' || sub === 'e') {
      const pf = flag(a, '--profile', '-p', '--for'); const prof = pf && pf !== true ? pf : a.includes('--production') ? 'production' : 'development'; const pos = a.slice(1).filter(x => !x.startsWith('-') && x !== pf);
      if (pos[0] === '?' || a.includes('--help')) { out('SYNOPSIS\n\n    cds env [<command>] [<options>]\n\n    Shows the settings that apply to the project in this folder.\n\nCOMMANDS\n\n    ls [<key>]     lists settings in properties format\n    get [<key>]    prints settings in JSON-like format\n    ?              shows this help\n\nOPTIONS\n\n    -p | --profile <name>     the profile to look at, for example hybrid\n    -r | --resolve-bindings   also reads the credentials of bound services\n\nEXAMPLES\n\n    cds env ls requires.db\n    cds env requires.auth --profile production'); return fin(); }
      const ls = !pos.length || ['ls', 'list'].includes(pos[0]); if (['ls', 'list', 'get'].includes(pos[0])) pos.shift();
      const cf0 = CAP.conf(sp.fs, root, prof, t.env); const req = Object.assign({ middlewares: true }, cf0.requires); if (!req.db && prof !== 'production') req.db = { impl: '@cap-js/sqlite', credentials: { url: ':memory:' }, pool: { evictionRunIntervalMillis: 0, min: 1, max: 1 }, data: ['db/data', 'db/csv', 'test/data'], kind: 'sqlite' };
      req.auth = Object.assign({ kind: prof === 'production' ? 'jwt' : 'mocked' }, req.auth); if (['mocked', 'basic'].includes(req.auth.kind)) req.auth.users = CAP.mockUsers(req.auth);
      if (BAS.installedOf(sp, root)['@cap-js/agents']) req.llm = Object.assign({ kind: prof === 'development' ? 'auto' : 'aicore' }, prof === 'development' ? {} : { model: 'anthropic--claude-4.6-sonnet', resourceGroup: 'default' }, req.llm);
      if (a.includes('--resolve-bindings') || a.includes('-r')) { const x = BAS.resolveBindings(sp, root, prof); if (x.err) { err(`[cds] - Error: ${x.err}`); return fin(false); } Object.entries(x).forEach(([k, v]) => { req[k] = Object.assign({}, req[k], { credentials: v }); }); }
      const all = Object.assign({}, cf0, { requires: req }); const v = (pos[0] || '').split('.').filter(Boolean).reduce((o, k) => o === undefined || o === null ? undefined : o[k], all);
      if (ls) { const walk = (o, p) => { if (o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length) Object.keys(o).sort().forEach(k => walk(o[k], p.concat(k))); else if (o !== undefined) out(`${p.join('.')} = ${typeof o === 'string' ? `'${o}'` : BAS.inspect(o)}`); }; walk(v, pos[0] ? [pos[0]] : []); } else out(typeof v === 'string' ? v : BAS.inspect(v, { depth: null })); return fin();
    }
    if (sub === 'compile' || sub === 'c') {
      const M = CAP.model(FS.files(sp, root)); if (M.errors.length) { M.errors.forEach(e => err(`[ERROR] ${e.message.replace(root + '/', '')}`)); return fin(false); }
      const to = flag(a, '--to') || 'json';
      if (to === 'sql') out(Object.values(M.entities).map(e => `CREATE TABLE ${e.name.replace(/\./g, '_')} (\n${CAP.columns(e).map(f => `  ${f.name} ${BAS.sqlType(f.type, true)}${f.key ? ' NOT NULL' : ''}`).join(',\n')},\n  PRIMARY KEY(${CAP.keyOf(e)})\n);`).join('\n\n'));
      else if (to === 'edmx') out(Object.values(M.services).map(s => CAP.metadata(s)).join('\n'));
      else if (to === 'xsuaa') out(JSON.stringify(XSUAA.fromModel(M), null, 2));
      else if (CAP.compileTo && CAP.compileTo[to]) out(CAP.compileTo[to](M, sp, root));
      else if (!['json', 'csn'].includes(to)) { err(`Unknown target: ${to}. Use json, sql, edmx, xsuaa or mcp.`); return fin(false); }
      else out(JSON.stringify({ definitions: Object.fromEntries([...Object.values(M.entities).map(e => [e.name, { kind: 'entity', elements: Object.fromEntries(e.fields.map(f => [f.name, { type: f.type, key: f.key || undefined }])) }]), ...Object.values(M.services).map(s => [s.name, { kind: 'service', '@path': s.path }])]) }, null, 2));
      return fin();
    }
    err(`Unknown command '${sub}'. Run cds help.`); return fin(false);
  }
  BAS.sqlType = (t, sqlite) => { const b = String(t).replace(/^cds\./, '').replace(/^localized\s+/, ''); const m = /^(\w+)(?:\(([\d,\s]+)\))?/.exec(b) || []; const n = m[2]; return ({ UUID: 'NVARCHAR(36)', String: `NVARCHAR(${n || 5000})`, LargeString: 'NCLOB', Integer: 'INTEGER', Int16: 'SMALLINT', Int32: 'INTEGER', Int64: 'BIGINT', UInt8: 'TINYINT', Decimal: n ? `DECIMAL(${n})` : 'DECIMAL', Double: 'DOUBLE', Boolean: 'BOOLEAN', Date: 'DATE', Time: 'TIME', DateTime: 'SECONDDATE', Timestamp: 'TIMESTAMP', Binary: `VARBINARY(${n || 5000})`, LargeBinary: 'BLOB', Vector: `REAL_VECTOR(${n || ''})` })[m[1]] || (/Association/.test(b) ? 'NVARCHAR(36)' : 'NVARCHAR(5000)'); };

  /* ---------- cf ---------- */
  function cf(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    sp.cf = sp.cf || {}; const c = sp.cf; const sub = BAS.cfAlias(a[0] || 'help');
    const needLogin = () => { if (!c.user) { err('Not logged in. Use \'cf login\' or \'cf login --sso\' to log in.\nFAILED'); fin(false); return true; } return false; };
    const needTarget = () => { if (needLogin()) return true; if (!c.org || !c.space) { err('No org and space targeted, use \'cf target -o ORG -s SPACE\' to target an org and space\nFAILED'); fin(false); return true; } return false; };
    if (sub === 'version' || sub === '-v' || sub === '--version') { out('cf version 8.14.1+e0a3b23.2025-06-10'); return fin(); }
    if (sub === 'help' || sub === 'h' || sub === '-h' || sub === '--help') { out(BAS.cfHelp(a[1])); return fin(); }
    if (a.slice(1).some(x => x === '--help' || x === '-h') && BAS.cfUsage(sub)) { out(BAS.cfUsage(sub)); return fin(); }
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
      // cf login -u <email> -p <password>, or --sso-passcode with the code of the login page
      const u0 = flag(a, '-u'); const p0 = flag(a, '-p'); const no = () => { err('Authenticating...\nCredentials were rejected, please try again.\nFAILED'); return fin(false); };
      if (a.includes('--sso-passcode')) { if (!sp.passcode || flag(a, '--sso-passcode') !== sp.passcode) return no(); return finish(); }
      if (u0 && u0 !== true) { const okU = u0.toLowerCase() === String(S.me.email).toLowerCase(); if (p0 && p0 !== true) return okU ? finish() : no(); t.ask = { prompt: 'Password: ', secret: true, fn: pw => { if (!pw || !okU) return no(); return finish(); } }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return; }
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
    if (sub === 'apps' || sub === 'a') { if (needTarget()) return; C.cfEnsure && C.cfEnsure(sa); out(`Getting apps in org ${c.org} / space ${c.space} as ${c.user}...\n`); const rows = space.apps.map(ap => { const r = BAS.cfKit.routesOf(space, ap); return [ap.name, ap.state === 'Started' ? 'started' : 'stopped', `web:${ap.state === 'Started' && !ap.crash ? ap.n : 0}/${ap.n}`, r]; }); out(rows.length ? T.table([['name', 'requested state', 'processes', 'routes'], ...rows]) : 'No apps found.'); return fin(); }
    if (sub === 'services' || sub === 's') { if (needTarget()) return; out(`Getting service instances in org ${c.org} / space ${c.space} as ${c.user}...\n`); const list = sa.insts.filter(i => !i.space || i.space === c.space); out(list.length ? T.table([['name', 'offering', 'plan', 'bound apps', 'last operation'], ...list.map(i => [i.name, BAS.offerOf(i.svc), i.plan, (i.bindings || []).map(b => b.app).join(', '), `${(i.last || {}).op || 'create'} succeeded`])]) : 'No service instances found.'); return fin(); }
    if (sub === 'marketplace' || sub === 'm') {
      if (needTarget()) return; const svcs = [...new Set(sa.ents.map(e => e.svc))].map(k => ({ k, n: BAS.offerOf(k), d: (CATALOG.find(x => x.tech === k) || {}).name || '', plans: sa.ents.filter(e => e.svc === k).map(e => e.plan) })); const one = flag(a, '-e');
      if (one) { out(`Getting service plan information for service offering ${one} in org ${c.org} / space ${c.space} as ${c.user}...\n`); const s = svcs.find(x => x.n === one); if (!s) { err(`Service offering '${one}' not found.\nFAILED`); return fin(false); } out(T.table([['plan', 'description', 'free or paid'], ...s.plans.map(p => [p, s.d, /^(free|trial)/.test(p) ? 'free' : 'paid'])])); return fin(); }
      out(`Getting all service offerings from marketplace in org ${c.org} / space ${c.space} as ${c.user}...\n\n${T.table([['offering', 'plans', 'description'], ...svcs.map(s => [s.n, s.plans.join(', '), s.d])])}\n\nTIP: Use 'cf marketplace -e SERVICE_OFFERING' to view descriptions of individual plans of a given service offering.`); return fin(); }
    if (sub === 'create-service-key' || sub === 'csk') { if (needTarget()) return; const [inst, key] = a.slice(1); const i = sa.insts.find(x => x.name === inst); if (!i) { err(`Service instance '${inst}' not found\nFAILED`); return fin(false); } if (!key) { err('Incorrect Usage: the required arguments `SERVICE_INSTANCE` and `SERVICE_KEY` were not provided\nFAILED'); return fin(false); } i.keys = i.keys || []; if (i.keys.some(k => k.name === key)) { out(`Service key ${key} already exists`); return fin(); } i.keys.push({ name: key, created: now(), json: C.keyJson(i.svc, sa, i) }); out(`Creating service key ${key} for service instance ${inst} as ${c.user}...\nOK`); return fin(); }
    if (sub === 'service-key') { if (needTarget()) return; const [inst, key] = a.slice(1); const i = sa.insts.find(x => x.name === inst); const k = i && (i.keys || []).find(x => x.name === key); if (!k) { err(`No service key ${key} found for service instance ${inst}\nFAILED`); return fin(false); } if (!k.json) k.json = C.keyJson(i.svc, sa, i); out(`Getting key ${key} for service instance ${inst} as ${c.user}...\n\n${JSON.stringify({ credentials: k.json }, null, 2)}`); return fin(); }
    if (sub === 'service-keys') { if (needTarget()) return; const i = sa.insts.find(x => x.name === a[1]); if (!i) { err(`Service instance '${a[1]}' not found\nFAILED`); return fin(false); } out(`Getting keys for service instance ${a[1]} as ${c.user}...\n\n${(i.keys || []).length ? `name\n${i.keys.map(k => k.name).join('\n')}` : `No service keys for service instance ${a[1]}`}`); return fin(); }
    if (sub === 'deploy') { if (needTarget()) return; return BAS.mtaDeploy(sp, t, a.slice(1), fin); }
    if (sub === 'mtas') { if (needTarget()) return; out(`Getting multi-target apps in org ${c.org} / space ${c.space} as ${c.user}...\nOK`); const l = (S.bas.mtas || []).filter(m => m.org === c.org && m.space === c.space); out(l.length ? T.table([['mta id', 'version'], ...l.map(m => [m.id, m.version])]) : 'No multi-target apps found'); return fin(); }
    if (sub === 'logs' || sub === 'env') {
      if (needTarget()) return; const app = a.slice(1).find(x => !x.startsWith('-')); const ap = space.apps.find(x => x.name === app); if (!ap) { err(`App '${app}' not found.\nFAILED`); return fin(false); }
      if (sub === 'logs') { out(`Retrieving logs for app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\n`); (ap.logs || []).slice(-60).forEach(l => print(sp, t, `   ${l.t} ${l.src} ${l.type === 'STDERR' ? 'ERR' : 'OUT'} ${l.msg}`, l.type === 'STDERR' ? 'err' : '')); return fin(); }
      if (sub === 'env') { const v = window.Cockpit.cfVcap(sa, space, ap); /* what is bound now, also when the app has not started again since */ out(`Getting env variables for app ${ap.name} in org ${c.org} / space ${c.space} as ${c.user}...\n\nSystem-Provided:\nVCAP_SERVICES: ${JSON.stringify(v.services, null, 2)}\n\n\nVCAP_APPLICATION: ${JSON.stringify(v.application, null, 2)}\n\n${Object.keys(ap.env || {}).length ? `User-Provided:\n${Object.entries(ap.env).map(([k, v]) => `${k}: ${v}`).join('\n')}` : 'No user-provided env variables have been set'}\n\nNo running env variables have been set\n\nNo staging env variables have been set`); return fin(); }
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
    const ts = () => `[${new Date().toTimeString().slice(0, 8)}]`; const tdir = flag(a, '-t', '--target'); const mn = flag(a, '--mtar'); const file = `${root}/${tdir && tdir !== true ? String(tdir).replace(/^\.\/|\/$/g, '') : 'mta_archives'}/${mn && mn !== true ? (/\.\w+$/.test(mn) ? mn : mn + '.mtar') : `${id}_${ver}.mtar`}`;
    t.busy = { name: 'mbt' };
    stream(sp, t, [`@TS INFO Cloud MTA Build Tool version 1.2.34`, `@TS INFO generating the "Makefile_${uid().slice(0, 8)}.mta" file...`, `@TS INFO done`, `@TS INFO executing the "make -f Makefile.mta p=cf mtar= strict=true mode=" command...`, `@TS INFO validating the MTA project`, `@TS INFO running the "before-all" build...`, `@TS INFO executing the "npm ci" command...`,
      () => { const bad = BAS.lockError(sp.fs[root + '/package.json'], sp.fs[root + '/package-lock.json']); if (bad) throw new Error(`${bad}\nnpm error\n${ts()} ERROR could not build the MTA project: the "before-all" build failed: could not execute the "npm ci" command: exit status 1`); BAS.npmCi(sp, root); const n = pkgCount(Object.keys(BAS.installedOf(sp, root))); return `added ${n} packages in ${npmSecs(n)}s`; },
      `@TS INFO executing the "npx cds build --production" command...`,
      () => { const M = CAP.model(FS.files(sp, root)); if (M.errors.length) throw new Error(M.errors.map(e => `[ERROR] ${e.message.replace(root + '/', '')}`).join('\n') + `\n${ts()} ERROR the "before-all" build failed`); return 'build completed'; },
      ...mods.flatMap(m => [`@TS INFO building the "${m}" module...`, `@TS INFO finished building the "${m}" module`]),
      `@TS INFO generating the metadata...`, `@TS INFO generating the MTA archive...`,
      () => { FS.write(sp, file, `MTA archive (practice)\nID: ${id}\nversion: ${ver}\nmodules: ${mods.join(', ')}\nbuilt: ${now()}\n`); sp.mtar = sp.mtar || {}; sp.mtar[file] = { root, id, ver, snapshot: FS.files(sp, root), mta: y }; return `${ts()} INFO the MTA archive generated at: ${file}`; },
      `@TS INFO cleaning temporary files...`], () => { BAS.refreshTree && BAS.refreshTree(sp); fin(); }, 160, () => fin(false));
  }

  /* ---------- curl ---------- */
  const HTTP = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 302: 'Found', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable' };
  // -F name=text, name=@file (upload), name=<file (its text); after a semicolon type=… and filename=…. curl knows these file types itself
  const MIME = { gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', txt: 'text/plain', htm: 'text/html', html: 'text/html', pdf: 'application/pdf', xml: 'application/xml' };
  function formPart(sp, t, v, plain) {
    const e = v.indexOf('='); if (e < 1) return { err: "curl: option -F: is badly used here\ncurl: try 'curl --help' or 'curl --manual' for more information" };
    const name = v.slice(0, e); const x = v.slice(e + 1); if (plain) return { name, value: x }; if (!/^[@<]/.test(x)) return { name, value: x.replace(/;type=[\w.+-]+\/[\w.+-]+$/, '') };
    const [f, ...more] = x.slice(1).split(';'); const opt = Object.fromEntries(more.map(z => { const i = z.indexOf('='); return [z.slice(0, i).trim(), z.slice(i + 1).trim().replace(/^"|"$/g, '')]; }));
    const p = FS.resolve(t.cwd, f.replace(/^"|"$/g, '')); if (!FS.isFile(sp, p)) return { err: 'curl: (26) Failed to open/read local data from file/application' }; const s = sp.fs[p];
    if (x[0] === '<') return { name, value: BAS.isBin(s) ? '' : s }; const file = opt.filename || p.split('/').pop();
    return { name, file: { name: file, type: opt.type || MIME[(/\.(\w+)$/.exec(p) || ['', ''])[1].toLowerCase()] || 'application/octet-stream', b64: (BAS.isBin(s) ? s : BAS.binOf(new TextEncoder().encode(s))).slice(BAS.BIN.length) } };
  }
  function curl(sp, t, a, fin) {
    const out = s => print(sp, t, s); const err = s => print(sp, t, s, 'err');
    const VAL = { X: 'request', d: 'data', F: 'form', H: 'header', u: 'user', o: 'output', w: 'write-out', A: 'user-agent', m: 'max-time' }; const LONG = ['request', 'data', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'form', 'form-string', 'header', 'user', 'output', 'write-out', 'user-agent', 'max-time', 'url'];
    const o = { header: [], data: [], form: [], on: '' }; const pos = [];
    for (let i = 0; i < a.length; i++) {
      const x = a[i]; let k = ''; let v; const sm = /^-([A-Za-z])([\s\S]*)$/.exec(x);
      if (x.startsWith('--')) { const e = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(x); k = e ? e[1] : ''; if (LONG.includes(k)) v = e[2] !== undefined ? e[2] : a[++i]; else o.on += { verbose: 'v', include: 'i', fail: 'f', head: 'I', silent: 's', 'show-error': 'S', 'remote-name': 'O', 'remote-header-name': 'J' }[k] || ''; }
      else if (sm) { const fl = (sm[1] + sm[2]).split(''); const at = fl.findIndex(c => VAL[c]); o.on += fl.slice(0, at < 0 ? fl.length : at).join(''); if (at >= 0) { k = VAL[fl[at]]; const rest = fl.slice(at + 1).join(''); v = rest || a[++i]; } }
      else pos.push(x);
      if (v === undefined) continue; if (k === 'header') o.header.push(v); else if (k === 'url') pos.push(v); else if (/^form/.test(k)) { const x = formPart(sp, t, v, k === 'form-string'); if (x.err) { err(x.err); return fin(false); } o.form.push(x); } else if (k === 'data-urlencode') { const e = v.indexOf('='); o.data.push(e > 0 ? v.slice(0, e) + '=' + encodeURIComponent(v.slice(e + 1)) : encodeURIComponent(v)); }
      else if (/^data/.test(k)) { if (v[0] === '@' && k !== 'data-raw') { const p = FS.resolve(t.cwd, v.slice(1)); if (!FS.isFile(sp, p)) { err(`curl: option -d: error encountered when reading a file\ncurl: (26) Failed to open/read local data from file/application`); return fin(false); } v = k === 'data-binary' ? sp.fs[p] : sp.fs[p].replace(/\r?\n/g, ''); } o.data.push(v); }
      else o[k] = v;
    }
    const url = pos.find(x => /^https?:\/\/|^localhost|^127\.0\.0\.1/.test(x)) || pos[0]; if (o.form.length && o.data.length) { err('Warning: You can only select one HTTP request method! You asked for both POST \nWarning: (-d, --data) and multipart formpost (-F, --form).'); return fin(false); } const body = o.form.length ? { __multipart: o.form } : o.data.length ? o.data.join('&') : null; const method = String(o.request || (o.on.includes('I') ? 'HEAD' : body !== null ? 'POST' : 'GET')).toUpperCase();
    const hdrs = {}; o.header.forEach(h => { const k = h.indexOf(':'); if (k > 0) hdrs[h.slice(0, k).trim().toLowerCase()] = h.slice(k + 1).trim(); }); if (o.form.length) hdrs['content-type'] = `${hdrs['content-type'] || 'multipart/form-data'}; boundary=------------------------${guid().replace(/-/g, '').slice(0, 22)}`; else if (body !== null && !hdrs['content-type'] && !/^\s*[{[]/.test(body)) hdrs['content-type'] = 'application/x-www-form-urlencoded';
    if (!url) { err("curl: (2) no URL specified\ncurl: try 'curl --help' or 'curl --manual' for more information"); return fin(false); }
    t.busy = { name: 'curl' }; const u = /^(?:https?:\/\/)?(?:[^/@]*@)?([^/]+)(\/.*)?$/.exec(url) || ['', url, '/'];
    BAS.http(sp, method, url, body, hdrs, o.user || null).then(r => { t.busy = null; const st = `HTTP/1.1 ${r.status}${HTTP[r.status] ? ' ' + HTTP[r.status] : ''}`; const rh = Object.entries(r.headers || {}).map(([k, v]) => `${k}: ${v}`);
      if (o.on.includes('v')) print(sp, t, [`* Connected to ${u[1]}`, `> ${method} ${u[2] || '/'} HTTP/1.1`, `> Host: ${u[1]}`, ...(o.user ? [`> Authorization: Basic ${btoa(unescape(encodeURIComponent(o.user)))}`] : []), '> User-Agent: curl/8.14.1', '> Accept: */*', ...Object.entries(hdrs).map(([k, v]) => `> ${k}: ${v}`), '>', `< ${st}`, ...rh.map(x => '< ' + x), '<'].join('\n'), 'err');
      if (o.on.includes('f') && r.status >= 400) { err(`curl: (22) The requested URL returned error: ${r.status}`); return fin(false); }
      if (/[iI]/.test(o.on)) out(`${st}\n${rh.join('\n')}\n`); const page = r.body === 'index' ? 'Welcome to @sap/cds Server' : r.body && r.body.__agentPreview ? `${r.body.__agentPreview} · Agent Preview` : ''; const bin = r.body instanceof Uint8Array; const txt = method === 'HEAD' || bin ? '' : page ? `<!DOCTYPE html>\n<html>\n  <head><title>${page}</title></head>\n  <body><h1>${page}</h1><p>Open this address in a browser (Preview) to see the page.</p></body>\n</html>` : typeof r.body === 'string' ? r.body : JSON.stringify(r.body);
      if (!o.output && o.on.includes('O')) o.output = (o.on.includes('J') && (/filename="([^"]+)"/.exec((r.headers || {})['content-disposition'] || '') || [])[1]) || u[2]?.split('?')[0].split('/').pop() || 'curl_response';
      if (bin && !o.output && method !== 'HEAD') { err('Warning: Binary output can mess up your terminal. Use "--output -" to tell curl to output\nWarning: it to your terminal anyway, or consider "--output <FILE>" to save to a file.'); return fin(false); }
      if (o.output) { if (o.output !== '/dev/null') { FS.write(sp, FS.resolve(t.cwd, o.output), bin ? BAS.binOf(r.body) : txt); BAS.refreshTree && BAS.refreshTree(sp); } } else if (method !== 'HEAD') out(txt);
      if (o['write-out']) out(o['write-out'].replace(/%\{(http_code|response_code)\}/g, r.status).replace(/\\n/g, '\n').replace(/\n$/, '')); return fin(); }).catch(e => { t.busy = null; const code = /curl: \((\d+)\)/.exec(e.message); if (code) t.last = +code[1]; if (!o.on.includes('s') || o.on.includes('S')) err(e.message); if (o['write-out']) out(o['write-out'].replace(/%\{(http_code|response_code)\}/g, '000').replace(/\\n/g, '\n').replace(/\n$/, '')); fin(false); });
  }
})();
