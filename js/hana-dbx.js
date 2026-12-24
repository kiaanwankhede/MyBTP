/* SAP HANA Database Explorer: database browser (instances, catalog folders, object list with schema filter), add /
   remove instances, credentials, SQL console (Run, Run Statement, Prepare Statement with parameters, Explain Plan,
   import / download, statement history, Messages and Result tabs with the real message format), table definition
   (Columns, Indexes, Properties, Runtime Information, Generate SELECT / CREATE), Open Data with filter, remote source
   and vector index details, statement library (system and user statements).
   Sources: SAP Help "SAP HANA Database Explorer" (Add Instances, Open Catalog Objects, Execute SQL Statements, Execute
   Parameterized Statements, SQL Console Preferences, Use the Statement Library), Vector Engine Guide examples. */
'use strict';
(function () {
  const HC = window.HC; const I = (n, c = '') => `<ui5-icon name="${n}" class="${c}"></ui5-icon>`;
  const B = (label, fn, design = 'Transparent', extra = '') => `<ui5-button design="${design}" ${extra} data-cb="${cb(fn)}">${label}</ui5-button>`;
  const D = () => HC.ensure().dbx;
  const U = {}; // per page-load UI state (open tree nodes, selection)
  U.open = U.open || {}; U.folder = U.folder || null;
  const FOLDERS = ['Column Views', 'Functions', 'Indexes', 'Job Scheduler', 'Libraries', 'Procedures', 'PSEs', 'Public Synonyms', 'Remote Sources', 'Remote Subscriptions', 'Schemas', 'Sequences', 'Synonyms', 'Table Types', 'Tables', 'Tasks', 'Views'];
  const instOf = a => HC.inst(a.inst);
  const conn = a => { const i = instOf(a); if (!i) return { err: 'The instance no longer exists. Remove it from the database explorer.' }; if (i.state !== 'Running') return { err: `Instance ${i.name} is ${i.state.toLowerCase()}. Start it in SAP HANA Cloud Central.` }; if (i.allow === 'none') return { err: 'Connections to this instance are not allowed (Allowed Connections: none).' }; if (!a.user || a.user !== i.admin || a.pwd !== i.pwd) return { cred: true, i }; return { i, db: HC.db(i) }; };
  const fmtT = ms => `${Math.floor(ms)} ms ${Math.floor((ms % 1) * 1000)} µs`;

  /* ---------- credentials / add instance ---------- */
  function credDlg(a, then) {
    const i = instOf(a);
    form({ title: 'Database Credentials', size: 'sm', intro: `Enter the credentials of a database user of <b>${esc(i.name)}</b>.`, values: { user: a.user || i.admin, save: true },
      fields: [{ name: 'user', label: 'User', req: true }, { name: 'pwd', label: 'Password', type: 'password', req: true }, { name: 'save', label: 'Save password (SAP HANA secure store)', type: 'checkbox' },
        { name: 'hint', type: 'html', html: learn(i.name === 'hana-genai' ? 'The practice instance <b>hana-genai</b> was created for you with user <b>DBADMIN</b> and password <b>Welcome1!</b>. For instances you create, use the administrator password you chose.' : 'Use DBADMIN and the administrator password you set when you created the instance.', 'guess') }],
      submit: 'OK', onSubmit: v => { if (v.user.toUpperCase() !== i.admin || v.pwd !== i.pwd) return `Authentication failed for user ${v.user.toUpperCase()}: [10]: authentication failed`; a.user = v.user.toUpperCase(); a.pwd = v.pwd; a.saved = !!v.save; commit('Connected'); then && then(); } });
  }
  function addInstDlg() {
    const insts = HC.ensure().insts;
    form({ title: 'Add Instance', size: 'md', values: { type: 'hcc', port: '443' },
      fields: [{ name: 'type', label: 'Instance Type', type: 'select', placeholder: false, options: [{ v: 'hcc', l: 'SAP HANA Cloud Central instance' }, { v: 'host', l: 'SAP HANA Cloud, SAP HANA Database' }, { v: 'hdi', l: 'HDI Container' }, { v: 'dl', l: 'SAP HANA Cloud, Data Lake Relational Engine' }] },
        { name: 'inst', label: 'Instance', type: 'select', req: true, show: v => v.type === 'hcc', options: insts.map(i => ({ v: i.id, l: `${i.name} (${i.state})` })) },
        { name: 'host', label: 'Host', req: true, show: v => v.type === 'host', placeholder: '<instance id>.hna0.prod-eu10.hanacloud.ondemand.com' }, { name: 'port', label: 'Port', show: v => v.type === 'host' },
        { name: 'user', label: 'User', req: true, show: v => v.type !== 'hdi' && v.type !== 'dl' }, { name: 'pwd', label: 'Password', type: 'password', req: true, show: v => v.type !== 'hdi' && v.type !== 'dl' },
        { name: 'name', label: 'Display Name (optional)', show: v => v.type !== 'hdi' && v.type !== 'dl' }, { name: 'adv', label: 'Advanced Options', placeholder: 'locale=en-US;isolationLevel=READ COMMITTED', show: v => v.type === 'host' },
        { name: 'info', type: 'html', show: v => v.type === 'hdi' || v.type === 'dl', html: '<ui5-message-strip design="Information" hide-close-button>No HDI containers or data lake instances exist in this account yet. HDI containers appear after you deploy a CAP project with SAP HANA Cloud (SAP Business Application Studio).</ui5-message-strip>' }],
      submit: 'OK', onSubmit: v => {
        if (v.type === 'hdi' || v.type === 'dl') return 'Nothing to add.';
        let i = v.type === 'hcc' ? HC.inst(v.inst) : insts.find(x => v.host.trim().toLowerCase().startsWith(HC.host(x)));
        if (!i) return `Host ${v.host} is not reachable. Copy the SQL endpoint from SAP HANA Cloud Central (Copy SQL Endpoint), without :443.`;
        if (v.port && v.port !== '443') return 'SAP HANA Cloud accepts SQL connections on port 443 only.';
        if (v.user.toUpperCase() !== i.admin || v.pwd !== i.pwd) return `Authentication failed: [10]: authentication failed for user ${v.user.toUpperCase()}`;
        const name = v.name || i.name; if (D().added.some(a => a.name === name)) return `An instance with the display name ${name} exists. Each instance needs a unique display name.`;
        D().added.push({ inst: i.id, name, user: v.user.toUpperCase(), pwd: v.pwd, saved: true }); commit('Instance added');
      } });
  }

  /* ---------- tabs ---------- */
  const tabs = () => D().tabs;
  const curTab = () => tabs().find(t => t.id === D().curTab) || tabs()[0];
  function openTab(t) { const ex = tabs().find(x => x.key && x.key === t.key); if (ex) { D().curTab = ex.id; render(); return ex; } t.id = 't' + (D().n++); tabs().push(t); D().curTab = t.id; save(); render(); return t; }
  HC.newConsole = (a, sql) => openTab({ kind: 'sql', inst: a.inst, aname: a.name, title: `SQL Console ${D().n}`, sql: sql || '', res: [], rtab: 0, hist: [] });
  const closeTab = t => { const l = tabs(); l.splice(l.indexOf(t), 1); if (D().curTab === t.id) D().curTab = (l[l.length - 1] || {}).id; save(); render(); };

  /* ---------- browser ---------- */
  function objects(a, folder) {
    const c = conn(a); if (!c.db) return { err: c.err || 'Enter credentials to browse the catalog.' };
    const db = c.db; const sf = U.schema || 'ALL';
    const inS = s => sf === 'ALL' || s === sf;
    switch (folder) {
      case 'Tables': return { rows: Object.entries(db.schemas).filter(([s]) => inS(s)).flatMap(([s, sc]) => Object.values(sc.tables).map(t => ({ name: t.name, schema: s, icon: 'table-view', open: () => openTab({ kind: 'table', key: `tbl:${a.inst}:${s}.${t.name}`, inst: a.inst, aname: a.name, schema: s, table: t.name, title: t.name, sub: 'columns' }) }))) };
      case 'Schemas': return { rows: Object.keys(db.schemas).map(s => ({ name: s, schema: '', icon: 'folder-blank', open: () => { U.schema = s; U.folder = 'Tables'; render(); } })) };
      case 'Views': return { rows: Object.entries(db.schemas).filter(([s]) => inS(s)).flatMap(([s, sc]) => Object.values(sc.views || {}).map(v => ({ name: v.name, schema: s, icon: 'show', open: () => openTab({ kind: 'view', key: `view:${a.inst}:${s}.${v.name}`, inst: a.inst, aname: a.name, schema: s, name: v.name, title: v.name }) }))) };
      case 'Indexes': return { rows: [...Object.entries(db.schemas).filter(([s]) => inS(s)).flatMap(([s, sc]) => Object.values(sc.tables).flatMap(t => (t.ix || []).map(x => ({ name: x.name, schema: s, icon: 'chain-link', sub: `${x.unique ? 'unique index' : 'index'} on ${t.name} (${x.cols.join(', ')})`, open: () => openTab({ kind: 'table', key: `tbl:${a.inst}:${s}.${t.name}`, inst: a.inst, aname: a.name, schema: s, table: t.name, title: t.name, sub: 'indexes' }) })))), ...db.idx.filter(x => inS(x.schema)).map(x => ({ name: x.name, schema: x.schema, icon: 'chain-link', sub: `HNSW vector index on ${x.table}.${x.col}`, open: () => openTab({ kind: 'idx', key: `idx:${a.inst}:${x.name}`, inst: a.inst, aname: a.name, name: x.name, title: x.name }) }))] };
      case 'Remote Sources': return { rows: Object.keys(db.rs).map(n => ({ name: n, schema: '', icon: 'connected', sub: db.rs[n].adapter, open: () => openTab({ kind: 'rs', key: `rs:${a.inst}:${n}`, inst: a.inst, aname: a.name, name: n, title: n }) })) };
      case 'PSEs': return { rows: Object.keys(db.pse).map(n => ({ name: n, schema: '', icon: 'locked', sub: db.pse[n].own ? 'own certificate set' : 'no own certificate', open: () => infoDlg('PSE ' + n, kv([['Name', esc(n)], ['Own Certificate', db.pse[n].own ? 'Set' : 'Not set'], ['Created', fmtDate(db.pse[n].created)], ['Used by', esc(Object.entries(db.rs).filter(([, r]) => r.pse === n).map(([k]) => k).join(', ') || '-')]])) })) };
      default: return { rows: [] };
    }
  }
  function browser() {
    const list = D().added; const f = (U.filter || '').toLowerCase();
    const tree = list.filter(a => !f || a.name.toLowerCase().includes(f)).map(a => {
      const i = instOf(a); const open = U.open[a.name]; const c = i ? conn(a) : { err: 'deleted' };
      return `<div class="dbx-node ${U.sel === a.name && !U.folder ? 'on' : ''}"><span class="dbx-tw" data-cb="${cb(() => { U.open[a.name] = !open; U.sel = a.name; if (!open && c.cred) credDlg(a, render); else render(); })}">${I(open ? 'navigation-down-arrow' : 'navigation-right-arrow')}</span>${I('database')}<span class="dbx-nl" data-cb="${cb(() => { U.sel = a.name; U.folder = null; render(); })}">${esc(a.name)}${a.user ? ` <span class="muted">(${esc(a.user)})</span>` : ''}</span>${i && i.state !== 'Running' ? `<span class="hc-st None small">${esc(i.state)}</span>` : ''}<span class="grow"></span><ui5-button design="Transparent" icon="overflow" class="dbx-im" data-cb="${cb(el => instMenu(el, a))}"></ui5-button></div>
        ${open ? (c.db ? `<div class="dbx-sub"><div class="dbx-node lvl2">${I('navigation-down-arrow')}${I('folder-full')}<span>Catalog</span></div>${FOLDERS.map(fo => `<div class="dbx-node lvl3 ${U.sel === a.name && U.folder === fo ? 'on' : ''}" data-cb="${cb(() => { U.sel = a.name; U.folder = fo; render(); })}">${I('folder-blank')}<span>${fo}</span></div>`).join('')}</div>` : `<div class="dbx-sub muted small dbx-pad">${esc(c.err || 'Not connected.')}${c.cred ? ` <a class="is-lnk" data-cb="${cb(() => credDlg(a, render))}">Enter credentials</a>` : ''}</div>`) : ''}`;
    }).join('') || `<div class="dbx-pad muted small">No instances. Choose ${I('add')} to add one, or open an instance from SAP HANA Cloud Central.</div>`;
    let lower = '';
    const a = list.find(x => x.name === U.sel);
    if (a && U.folder) {
      const o = objects(a, U.folder); const db = conn(a).db;
      const q = (U.oq || '').toLowerCase(); const rows = (o.rows || []).filter(r => !q || r.name.toLowerCase().includes(q));
      lower = `<div class="dbx-lower"><div class="dbx-lh"><b>${esc((['Tables', 'Indexes', 'Views'].includes(U.folder) && U.schema && U.schema !== 'ALL') ? U.schema : U.folder)}</b><span class="muted small">${esc(U.folder)} (${rows.length})</span></div>
        <div class="dbx-ltb"><ui5-input id="dbxOq" placeholder="Search ${esc(U.folder)}" value="${esc(U.oq || '')}" show-clear-icon></ui5-input></div>
        <div class="dbx-objs" id="dbxObjs">${o.err ? `<div class="dbx-pad muted small">${esc(o.err)}</div>` : rows.map((r, k) => `<div class="dbx-obj" data-k="${k}" title="Double-click to open">${I(r.icon)}<div><b>${esc(r.name)}</b>${r.schema || r.sub ? `<div class="muted small">${esc(r.schema)}${r.sub ? (r.schema ? ' · ' : '') + esc(r.sub) : ''}</div>` : ''}</div></div>`).join('') || `<div class="dbx-pad muted small">No ${esc(U.folder.toLowerCase())} found${(U.schema || 'ALL') !== 'ALL' ? ' in schema ' + esc(U.schema) : ''}.</div>`}</div>
        ${['Tables', 'Indexes', 'Views'].includes(U.folder) && db ? `<div class="dbx-schema"><ui5-label>Schema:</ui5-label><ui5-select id="dbxSchema"><ui5-option value="ALL" ${(U.schema || 'ALL') === 'ALL' ? 'selected' : ''}>All</ui5-option>${Object.keys(db.schemas).map(s => `<ui5-option value="${esc(s)}" ${U.schema === s ? 'selected' : ''}>${esc(s)}</ui5-option>`).join('')}</ui5-select></div>` : ''}</div>`;
      U._rows = rows;
    }
    return `<div class="dbx-left"><div class="dbx-bt">${`<ui5-button design="Transparent" icon="add" tooltip="Add an instance to the Database Explorer" id="dbxAdd" data-cb="${cb(addInstDlg)}"></ui5-button>`}<ui5-input id="dbxFilter" placeholder="Search instances" value="${esc(U.filter || '')}" show-clear-icon></ui5-input><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(render)}"></ui5-button></div>
      <div class="dbx-tree" id="dbxTree">${tree}</div>${lower}</div>`;
  }
  function instMenu(el, a) {
    const i = instOf(a);
    showMenu(el, [{ label: 'Open SQL Console', icon: 'syntax', fn: () => { const c = conn(a); if (c.cred) credDlg(a, () => HC.newConsole(a)); else if (c.err) infoDlg('Open SQL Console', `<ui5-message-strip design="Negative" hide-close-button>${esc(c.err)}</ui5-message-strip>`); else HC.newConsole(a); } },
      { label: 'Show Overview', icon: 'overview-chart', fn: () => i && go(HC.H('instances', i.id)) },
      { label: 'Properties', icon: 'hint', fn: () => i && infoDlg('Properties', kv([['Display Name', esc(a.name)], ['Instance Type', 'SAP HANA Cloud, SAP HANA Database'], ['Host', esc(HC.host(i))], ['Port', '443'], ['User', esc(a.user || '-')], ['Password Saved', a.saved ? 'Yes' : 'No'], ['Encryption', 'TLS (validate certificate)']])) },
      { label: 'Add Database with Different User', icon: 'add-employee', fn: () => { if (!i) return; const n = `${i.name} (${D().added.filter(x => x.inst === i.id).length + 1})`; const b = { inst: i.id, name: n, user: '', pwd: '' }; D().added.push(b); credDlg(b, render); } },
      { label: 'Disconnect', icon: 'disconnected', fn: () => { if (!a.saved) { a.user = a.user; a.pwd = ''; } U.open[a.name] = false; commit('Disconnected'); } },
      { label: 'Remove', icon: 'delete', fn: () => confirmDlg('Remove Instance', `Remove ${esc(a.name)} from the database explorer? The database itself is not changed.`, () => { D().added.splice(D().added.indexOf(a), 1); D().tabs = D().tabs.filter(t => t.aname !== a.name); commit('Instance removed'); }, 'Remove') }]);
  }

  /* ---------- SQL console ---------- */
  const EXAMPLES = [
    ['Vectors: create a table, insert and search', `CREATE TABLE VECTORTAB (ID INT, V REAL_VECTOR(3));\nINSERT INTO VECTORTAB VALUES (1, TO_REAL_VECTOR('[2,3,5]'));\nINSERT INTO VECTORTAB VALUES (2, TO_REAL_VECTOR('[7,11,13]'));\nSELECT ID, TO_NVARCHAR(V) AS V,\n       COSINE_SIMILARITY(V, TO_REAL_VECTOR('[1,1,2]')) AS COS,\n       L2DISTANCE(V, TO_REAL_VECTOR('[1,1,2]')) AS L2\nFROM VECTORTAB\nORDER BY COS DESC;`],
    ['Semantic search on GRAPH_DOCU (AI Core embeddings)', `-- needs the remote source GENAIHUB: run the example \"Remote source to the generative AI hub\" first\nSELECT TOP 4 ID2, HEADER1, TEXT,\n  COSINE_SIMILARITY(VECTOR_STR, VECTOR_EMBEDDING('How do I calculate a shortest path?', 'QUERY', 'text-embedding-3-small', GENAIHUB)) AS SIMILARITY\nFROM GRAPH_DOCU\nORDER BY SIMILARITY DESC;`],
    ['Remote source to the generative AI hub', () => {
      // fill in the real values of this account when an X.509 service key of SAP AI Core and an orchestration deployment exist
      let key = null; (S.subaccounts || []).forEach(sa => (sa.insts || []).forEach(i => { if (i.svc === 'aicore') (i.keys || []).forEach(k => { if (k.json && k.json.certurl && !key) key = k.json; }); }));
      const deps = (S.ai && S.ai.deployments || []).filter(d => d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && c.scenario === 'orchestration')); const dep = deps.find(d => d.rg === 'default') || deps[0] || null; const rg = dep ? dep.rg || 'default' : 'default';
      const note = key ? '-- values filled from your SAP AI Core X.509 service key' + (dep ? ' and your running orchestration deployment' : '') : '-- 1. In the cockpit, create a service key for the SAP AI Core instance with the parameters\n--    {"xsuaa": {"credential-type": "x509", "x509": {"key-length": 2048, "validity": 365, "validity-type": "DAYS"}}}\n--    then insert this example again: the values are filled in for you.';
      return `${note}${dep ? '' : '\n-- Deploy the orchestration scenario in SAP AI Launchpad (ML Operations) first: deploymentId is its ID.'}\nCREATE PSE AICORE_PSE;\nALTER PSE AICORE_PSE SET OWN CERTIFICATE '${key ? key.key + key.certificate : '<private key and certificate from the SAP AI Core service key (X.509)>'}';\nCREATE REMOTE SOURCE GENAIHUB ADAPTER "sapgenaihub" CONFIGURATION\n 'aiApiUrl=${key ? key.serviceurls.AI_API_URL : 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com'};\n  authUrl=${key ? key.certurl : 'https://<subdomain>.authentication.cert.eu10.hana.ondemand.com'};\n  resourceGroup=${rg};\n  deploymentId=${dep ? dep.id : '<orchestration deployment ID>'};\n  clientId=${key ? key.clientid : '<clientid from the service key>'}'\nWITH CREDENTIAL TYPE 'X509' PSE AICORE_PSE;\nCALL GET_REMOTE_SOURCE_AI_MODELS('GENAIHUB', ?);`;
    }],
    ['Embeddings with the NLP service', `SELECT * FROM NLP_VECTOR_EMBEDDING_MODELS;\nCREATE TABLE TAB (ID INT PRIMARY KEY, TEXT NCLOB);\nINSERT INTO TAB VALUES (1, 'Hello world!');\nINSERT INTO TAB VALUES (2, 'This text will be embedded by the CREATE_VECTOR_EMBEDDINGS procedure.');\nALTER TABLE TAB ADD (EMB REAL_VECTOR COMMENT 'Embedding vectors of the TEXT column, generated by SAP_NEB.20240715.');\nCALL CREATE_VECTOR_EMBEDDINGS(\n SCHEMA_NAME => CURRENT_SCHEMA,\n TABLE_NAME => 'TAB',\n TEXT_COLUMN_NAME => 'TEXT',\n EMBEDDING_COLUMN_NAME => 'EMB',\n TEXT_TYPE => 'DOCUMENT',\n MODEL_AND_VERSION => 'SAP_NEB.20240715'\n);\nSELECT ID, TEXT, CARDINALITY(EMB) AS DIM FROM TAB;`],
    ['HNSW vector index', `CREATE HNSW VECTOR INDEX GRAPH_DOCU_IDX ON GRAPH_DOCU (VECTOR_STR)\n  SIMILARITY FUNCTION COSINE_SIMILARITY\n  BUILD CONFIGURATION '{"M": 64, "efConstruction": 128}'\n  SEARCH CONFIGURATION '{"efSearch": 200}'\n  ONLINE;\nSELECT * FROM VECTOR_INDEXES;`],
    ['Text completion in SQL (AI_TEXT_COMPLETION)', `SELECT AI_TEXT_COMPLETION(\n  'Answer in two sentences using only this context: ' ||\n  (SELECT STRING_AGG(TEXT, ' ') FROM (SELECT TOP 2 TEXT FROM GRAPH_DOCU WHERE HEADER1 = 'Shortest path')) ||\n  ' Question: How do I calculate a shortest path?',\n  'gpt-5-mini', NULL, 'GENAIHUB') AS ANSWER\nFROM DUMMY;`],
  ];
  const paramCount = sql => { try { const k = HSQL.lex(sql); if (k[0] && k[0].v === 'CALL') return 0; return k.filter(t => t.t === 'op' && t.v === '?').length; } catch (e) { return 0; } };
  function execute(t, mode) {
    const a = D().added.find(x => x.name === t.aname); if (!a) { toast('The instance of this console was removed'); return; }
    const c = conn(a); if (c.cred) { credDlg(a, () => execute(t, mode)); return; } if (c.err) { t.res = [{ type: 'err', sql: '', text: c.err, ms: 0 }]; t.rtab = 0; render(); return; }
    const ta = $('#dbxEd'); if (ta) t.sql = ta.value;
    let sql = t.sql; if (ta && ta.selectionEnd > ta.selectionStart) sql = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    else if (mode === 'stmt' && ta) { const parts = HSQL.split(ta.value); const pos = ta.selectionStart; const p = parts.find(x => pos >= x.off && pos <= x.off + x.sql.length + 1) || parts[parts.length - 1]; sql = p ? p.sql : ''; }
    else if (mode === 'line' && ta) { const pos = ta.selectionStart; const st = ta.value.lastIndexOf('\n', pos - 1) + 1; const en = ta.value.indexOf('\n', pos); sql = ta.value.slice(st, en < 0 ? undefined : en); }
    if (!sql.trim()) { toast('Nothing to run'); return; }
    const n = HSQL.split(sql).reduce((s, p) => s + paramCount(p.sql), 0);
    const go2 = params => {
      const db = c.db; db.cur = t.schema || db.cur;
      const res = HSQL.run(db, c.i, sql, { params, stopOnError: !(D().prefs || {}).continueOnError });
      t.schema = db.cur; t.res = res; const nrs = res.filter(r => r.type === 'rs').length; t.rtab = nrs && !res.some(r => r.type === 'err') ? nrs : 0;
      res.forEach(r => { t.hist.unshift({ sql: r.sql, at: now(), ok: r.type !== 'err' }); }); t.hist.length = Math.min(t.hist.length, 50);
      // what ran, for the practice exercises: long vectors shortened, the first rows of a result only
      const lit = q => q.replace(/\[[-\d.,eE+\s]{60,}\]/g, '[…]').replace(/\s+/g, ' ').slice(0, 400); const cell = v => HSQL.isVec(v) ? `vector(${HSQL.vArr(v).length})` : typeof v === 'number' ? v : v == null ? null : String(v).slice(0, 80);
      if (window.PR) PR.emit('hana-sql', { inst: c.i.name, user: c.i.admin, schema: db.cur, st: res.slice(0, 8).map(r => ({ sql: lit(r.sql || ''), ok: r.type !== 'err', err: r.type === 'err' ? String(r.text).slice(0, 200) : '', cols: r.type === 'rs' ? r.cols : [], n: r.type === 'rs' ? r.rows.length : 0, rows: r.type === 'rs' ? r.rows.slice(0, 3).map(row => row.slice(0, 5).map(cell)) : [] })) });
      commit(res.some(r => r.type === 'err') ? 'Statement failed' : `${res.length} statement(s) executed`);
    };
    if (n || mode === 'prepare') {
      form({ title: 'Prepare Statement', size: 'sm', intro: n ? `The statement has ${n} parameter marker(s) (?). Enter the values.` : 'The statement has no parameters.', fields: Array.from({ length: n }, (_, k) => ({ name: 'p' + k, label: `Parameter ${k + 1}`, placeholder: "e.g. 2 or [1,2,3]" })), submit: 'Run',
        onSubmit: v => { go2(Array.from({ length: n }, (_, k) => { const x = v['p' + k]; return x !== '' && !isNaN(x) ? Number(x) : x; })); } });
      return;
    }
    go2([]);
  }
  const cellHtml = (v, ri, ci) => { if (v === null || v === undefined) return '<span class="dbx-null">?</span>'; if (HSQL.isVec(v)) { const a = HSQL.vArr(v); return `<a class="dbx-vec" data-r="${ri}" data-c="${ci}" title="REAL_VECTOR(${a.length}): click to see all values">[${a.slice(0, 6).map(x => +x.toFixed(6)).join(',')}${a.length > 6 ? ',…' : ''}]</a>`; } const s = String(v); return s.length > 160 ? `<span title="${esc(s.slice(0, 2000))}">${esc(s.slice(0, 160))}…</span>` : esc(s); };
  function gridHtml(r, id) {
    const rows = r.rows.slice(0, 1000);
    return `<div class="dbx-grid" id="${id}"><table class="dbx-tbl"><tr><th class="rn"></th>${r.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map((row, ri) => `<tr><td class="rn">${ri + 1}</td>${row.map((v, ci) => `<td>${cellHtml(v, ri, ci)}</td>`).join('')}</tr>`).join('')}</table>${rows.length ? '' : '<div class="dbx-pad muted small">No rows.</div>'}</div>`;
  }
  const csv = r => [r.cols.join(','), ...r.rows.map(row => row.map(v => { const s = HSQL.show(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(','))].join('\n');
  const dl = (name, text) => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([text])); l.download = name; l.click(); toast('Download started'); };
  function messages(t) {
    if (!t.res.length) return '<div class="dbx-pad muted small">Run a statement (F8) to see its messages here.</div>';
    const total = t.res.reduce((s, r) => s + (r.ms || 0), 0);
    return `<pre class="dbx-msgs" id="dbxMsgs">${t.res.map(r => r.type === 'err' ? `<span class="dbx-err">${r.sql ? `Could not execute '${esc(r.sql.length > 300 ? r.sql.slice(0, 300) + '…' : r.sql)}' in ${fmtT(r.ms)} .\n` : ''}SAP DBTech JDBC: ${esc(r.text)}</span>` : `Statement '${esc(r.sql.length > 300 ? r.sql.slice(0, 300) + '…' : r.sql)}' \nsuccessfully executed in ${fmtT(r.ms)}  (server processing time: ${fmtT(r.ms * .7)})${r.type === 'rs' ? `\nFetched ${Math.min(r.rows.length, 1000)} row(s) in 0 ms ${Math.floor(Math.random() * 900)} µs (server processing time: 0 ms 0 µs)${r.rows.length > 1000 ? '\nResult set limited to 1000 rows (SQL Console Preferences › Maximum number of rows to display).' : ''}` : r.rows !== null && r.rows !== undefined ? ` - Rows Affected: ${r.rows}` : ''}${(r.notes || []).filter(Boolean).map(n => `\n${esc(n)}`).join('')}`).join('\n\n')}${t.res.length > 1 ? `\n\nDuration of ${t.res.length} statements: ${Math.round(total)} ms` : ''}</pre>`;
  }
  function consoleView(t) {
    const a = D().added.find(x => x.name === t.aname); const i = a && instOf(a);
    const rs = t.res.filter(r => r.type === 'rs');
    const rtabs = [...rs.map((r, k) => [k + 1, `Result ${k + 1}`]), [0, 'Messages'], ['h', 'History']];
    const cur = t.rtab === 'h' ? 'h' : (t.rtab || 0) > rs.length ? 0 : (t.rtab || 0);
    let lower;
    if (cur === 'h') lower = `<div class="dbx-hist" id="dbxHist">${t.hist.map((h, k) => `<div class="dbx-hi" data-k="${k}" title="Double-click to load into the editor">${I(h.ok ? 'sys-enter-2' : 'error', h.ok ? 'ok' : 'err')}<code>${esc(h.sql.slice(0, 200))}</code><span class="muted small">${new Date(h.at).toLocaleTimeString()}</span></div>`).join('') || '<div class="dbx-pad muted small">No statements yet. Closing the SQL console erases its history.</div>'}</div>`;
    else if (cur === 0) lower = messages(t);
    else { const r = rs[cur - 1]; lower = `<div class="dbx-rtb"><span class="muted small">Rows (${r.rows.length})</span><span class="grow"></span><ui5-button design="Transparent" icon="download" tooltip="Download as CSV" data-cb="${cb(() => dl('result.csv', csv(r)))}"></ui5-button></div>${gridHtml(r, 'dbxGrid')}`; }
    const lines = (t.sql.match(/\n/g) || []).length + 1;
    const runMenu = el => showMenu(el, [{ label: 'Run (F8)', icon: 'media-play', fn: () => execute(t) }, { label: 'Run Statement (Ctrl+F8)', icon: 'media-play', fn: () => execute(t, 'stmt') }, { label: 'Run Line', icon: 'media-play', fn: () => execute(t, 'line') }, { label: 'Prepare Statement', icon: 'question-mark', fn: () => execute(t, 'prepare') }]);
    return `<div class="dbx-con"><div class="dbx-ctb">
        <ui5-button design="Transparent" icon="media-play" tooltip="Run (F8)" id="dbxRun" class="dbx-runb" data-cb="${cb(() => execute(t))}"></ui5-button><ui5-button design="Transparent" icon="slim-arrow-down" tooltip="Run options" id="dbxRunMore" data-cb="${cb(runMenu)}"></ui5-button>
        <ui5-button design="Transparent" icon="process" tooltip="Analyze: Explain Plan" id="dbxExplain" data-cb="${cb(() => { const ta = $('#dbxEd'); t.sql = ta.value; const p = HSQL.split(ta.value)[0]; if (!p) return; const c = conn(a); if (!c.db) return; const r = HSQL.run(c.db, c.i, 'EXPLAIN PLAN FOR ' + p.sql); t.res = r; t.rtab = r[0].type === 'rs' ? 1 : 0; render(); })}"></ui5-button>
        <span class="dbx-sep"></span>
        <ui5-button design="Transparent" icon="upload" tooltip="Import SQL file" data-cb="${cb(() => form({ title: 'Import File', size: 'sm', fields: [{ name: 'f', label: 'SQL File', type: 'file', accept: '.sql,.txt', req: true }], submit: 'Import', onSubmit: v => { t.sql = v.f; render(); } }))}"></ui5-button>
        <ui5-button design="Transparent" icon="download" tooltip="Download SQL" data-cb="${cb(() => { t.sql = $('#dbxEd').value; dl(t.title.replace(/\s+/g, '_') + '.sql', t.sql); })}"></ui5-button>
        <ui5-button design="Transparent" icon="add-favorite" tooltip="Save to Statement Library" id="dbxSaveLib" data-cb="${cb(() => { t.sql = $('#dbxEd').value; form({ title: 'Save to Statement Library', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true }, { name: 'd', label: 'Description' }], submit: 'Save', onSubmit: v => { if (D().lib.some(x => x.n === v.n)) return 'A statement with this name exists.'; D().lib.push({ n: v.n, d: v.d, sql: t.sql, at: now() }); commit('Saved to the statement library'); } }); })}"></ui5-button>
        <ui5-button design="Transparent" icon="learning-assistant" tooltip="Insert an example from SAP Help" id="dbxEx" data-cb="${cb(el => showMenu(el, EXAMPLES.map(([l, s]) => ({ label: l, icon: 'syntax', fn: () => { const ta = $('#dbxEd'); t.sql = (ta.value.trim() ? ta.value.replace(/\s*$/, '\n\n') : '') + (typeof s === 'function' ? s() : s); render(); } }))))}"></ui5-button>
        <span class="grow"></span><span class="dbx-ci">Current schema: <b>${esc(t.schema || (a && conn(a).db ? conn(a).db.cur : 'DBADMIN'))}</b><span class="dbx-sp"></span>Connected to: <b>${esc(t.aname)}</b>${i ? ` (${esc((a && a.user) || i.admin)})` : ' (removed)'}</span></div>
      <div class="dbx-edw"><div class="dbx-gut" id="dbxGut">${Array.from({ length: Math.max(lines, 30) }, (_, k) => k + 1).join('<br>')}</div><textarea id="dbxEd" class="dbx-ed" spellcheck="false" placeholder="Enter SQL statements. Separate statements with ; and run them with F8.">${esc(t.sql)}</textarea></div>
      <div class="dbx-res"><div class="dbx-rtabs" id="dbxRtabs">${rtabs.map(([k, l]) => `<a class="${String(cur) === String(k) ? 'on' : ''}" data-k="${k}" data-cb="${cb(() => { t.sql = $('#dbxEd').value; t.rtab = k; render(); })}">${l === 'Messages' && t.res.some(r => r.type === 'err') ? I('error', 'err') : ''}${esc(l)}</a>`).join('')}</div><div class="dbx-rbody">${lower}</div></div></div>`;
  }
  function wireConsole(t) {
    const ta = $('#dbxEd'); if (!ta) return; const gut = $('#dbxGut');
    ta.addEventListener('input', () => { t.sql = ta.value; const n = (ta.value.match(/\n/g) || []).length + 1; if (gut.childElementCount < n) gut.innerHTML = Array.from({ length: Math.max(n, 30) }, (_, k) => k + 1).join('<br>'); clearTimeout(ta._t); ta._t = setTimeout(save, 800); });
    ta.addEventListener('scroll', () => { gut.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', e => { if (e.key === 'F8') { e.preventDefault(); execute(t, e.ctrlKey ? 'stmt' : undefined); } if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); execute(t); } if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); } });
    $$('#dbxHist .dbx-hi').forEach(el => el.addEventListener('dblclick', () => { t.sql = t.hist[+el.dataset.k].sql; t.rtab = 0; render(); }));
    const rs = t.res.filter(r => r.type === 'rs');
    $$('#dbxGrid .dbx-vec').forEach(el => el.addEventListener('click', () => { const r = rs[(t.rtab || 1) - 1]; const v = r.rows[+el.dataset.r][+el.dataset.c]; infoDlg(`${r.cols[+el.dataset.c]} (dimension ${HSQL.vDim(v)})`, `<pre class="dbx-vfull">${esc(HSQL.vText(v))}</pre>`, 'wide'); }));
  }

  /* ---------- table / object views ---------- */
  function tableView(t) {
    const a = D().added.find(x => x.name === t.aname); const c = a ? conn(a) : { err: 'removed' }; if (!c.db) return `<div class="dbx-pad">${esc(c.err || 'Enter credentials.')}</div>`;
    const tb = (c.db.schemas[t.schema] || { tables: {} }).tables[t.table]; if (!tb) return `<div class="dbx-pad">${illus('NoData', 'Table not found', `${t.schema}.${t.table} was dropped or renamed.`)}</div>`;
    const sub = t.sub || 'columns'; let body;
    if (sub === 'columns') body = `<table class="dbx-tbl dbx-def" id="dbxCols"><tr><th>Name</th><th>SQL Data Type</th><th>Length / Dimension</th><th>Scale</th><th>Key</th><th>Not Null</th><th>Default</th><th>Generated</th><th>Comment</th></tr>${tb.cols.map(col => `<tr><td><b>${esc(col.name)}</b>${col.hidden ? ' <span class="muted small">(hidden)</span>' : ''}</td><td>${esc(col.type)}</td><td>${col.len ?? (/VECTOR$/.test(col.type) ? 'any' : '')}</td><td>${col.scale ?? ''}</td><td>${col.pk ? I('key') : ''}</td><td>${col.nn || col.pk ? I('accept') : ''}</td><td>${col.def !== undefined ? esc(HSQL.show(col.def)) : ''}</td><td class="small">${col.ident ? 'ALWAYS AS IDENTITY' : col.genSql ? 'ALWAYS AS ' + esc(col.genSql) : ''}</td><td class="small">${esc(col.comment || '')}</td></tr>`).join('')}</table>`;
    else if (sub === 'indexes') { const ix = c.db.idx.filter(x => x.schema === t.schema && x.table === tb.name); body = `<table class="dbx-tbl dbx-def" id="dbxIdx"><tr><th>Name</th><th>Type</th><th>Columns</th><th>Similarity Function</th><th>Build Configuration</th><th>Search Configuration</th></tr>${tb.cols.some(x => x.pk) ? `<tr><td>_SYS_TREE_CS_#${tb.oid}_#0_#P0</td><td>CPBTREE (primary key)</td><td>${tb.cols.filter(x => x.pk).map(x => esc(x.name)).join(', ')}</td><td></td><td></td><td></td></tr>` : ''}${(tb.ix || []).map(x => `<tr><td><b>${esc(x.name)}</b></td><td>CPBTREE${x.unique ? ' (unique)' : ''}</td><td>${esc(x.cols.join(', '))}</td><td></td><td></td><td></td></tr>`).join('')}${ix.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>HNSW VECTOR</td><td>${esc(x.col)}</td><td>${esc(x.sim)}</td><td><code>${esc(x.build)}</code></td><td><code>${esc(x.search)}</code></td></tr>`).join('')}</table>${ix.length || (tb.ix || []).length || tb.cols.some(x => x.pk) ? '' : '<div class="dbx-pad muted small">No indexes.</div>'}`; }
    else if (sub === 'props') body = kv([['Schema', esc(t.schema)], ['Name', esc(tb.name)], ['Type', tb.kind === 'COLUMN' ? 'Column table' : 'Row table'], ['Object ID', String(tb.oid)], ['Created', fmtDate(tb.created)], ['Comment', esc(tb.comment || '-')]]);
    else body = kv([['Number of Records', String(tb.rows.length)], ['Memory Size in Total', (() => { const b = tb.rows.reduce((s, r) => s + r.reduce((x, v) => x + (HSQL.isVec(v) ? HSQL.vDim(v) * 4 : String(v ?? '').length), 0), 0); return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1024).toFixed(1) + ' KB'; })()], ['Loaded', 'FULL'], ['Partitions', '1'], ['Vector Columns', tb.cols.filter(x => /VECTOR$/.test(x.type)).map(x => `${esc(x.name)} (${x.type}${x.len ? '(' + x.len + ')' : ''})`).join(', ') || '-']]);
    const q = `"${t.schema}"."${tb.name}"`;
    const create = `CREATE ${tb.kind} TABLE ${q} (\n${tb.cols.map(col => `  "${col.name}" ${HSQL.typeName(col)}${col.ident ? ' GENERATED ALWAYS AS IDENTITY' : col.genSql ? ' GENERATED ALWAYS AS ' + col.genSql : ''}${col.nn && !col.pk ? ' NOT NULL' : ''}${col.comment ? ` COMMENT '${col.comment.replace(/'/g, "''")}'` : ''}`).join(',\n')}${tb.cols.some(x => x.pk) ? `,\n  PRIMARY KEY (${tb.cols.filter(x => x.pk).map(x => `"${x.name}"`).join(', ')})` : ''}\n)${tb.comment ? ` COMMENT '${tb.comment.replace(/'/g, "''")}'` : ''};`;
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('table-view')}<div><h3>${esc(tb.name)}</h3><div class="muted small">Schema: ${esc(t.schema)} · ${tb.kind === 'COLUMN' ? 'Column Store' : 'Row Store'} · ${tb.rows.length} records</div></div><span class="grow"></span>
      ${B('Open Data', () => openTab({ kind: 'data', key: `data:${t.inst}:${t.schema}.${tb.name}`, inst: t.inst, aname: t.aname, schema: t.schema, table: tb.name, title: tb.name + ' (data)', filter: '' }), 'Emphasized', 'id="dbxOpenData"')}
      ${B('Generate SELECT Statement', () => HC.newConsole(a, `SELECT ${tb.cols.filter(x => !x.hidden).map(x => /VECTOR$/.test(x.type) ? `TO_NVARCHAR("${x.name}") AS "${x.name}"` : `"${x.name}"`).join(',\n       ')}\nFROM ${q};`), 'Transparent', 'id="dbxGenSel"')}
      ${B('Generate CREATE Statement', () => HC.newConsole(a, create), 'Transparent', 'id="dbxGenCreate"')}</div>
      <div class="dbx-stabs">${[['columns', 'Columns'], ['indexes', 'Indexes'], ['props', 'Properties'], ['runtime', 'Runtime Information']].map(([k, l]) => `<a class="${sub === k ? 'on' : ''}" data-cb="${cb(() => { t.sub = k; render(); })}">${l}</a>`).join('')}</div><div class="dbx-ob">${body}</div></div>`;
  }
  function dataView(t) {
    const a = D().added.find(x => x.name === t.aname); const c = a ? conn(a) : { err: 'removed' }; if (!c.db) return `<div class="dbx-pad">${esc(c.err || 'Enter credentials.')}</div>`;
    const sql = `SELECT TOP 1000 * FROM "${t.schema}"."${t.table}"${t.filter ? ' WHERE ' + t.filter : ''}`;
    const r = HSQL.run(c.db, c.i, sql)[0]; U.dataRes = r;
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('table-view')}<div><h3>${esc(t.table)}</h3><div class="muted small">${esc(t.schema)} · first 1000 rows</div></div><span class="grow"></span><ui5-input id="dbxFlt" placeholder="Filter (SQL condition), e.g. ID2 > 5" value="${esc(t.filter || '')}" style="width:20rem"></ui5-input>${B('Apply', () => { t.filter = $('#dbxFlt').value; render(); }, 'Transparent', 'id="dbxFltGo"')}<ui5-button design="Transparent" icon="refresh" data-cb="${cb(render)}"></ui5-button>${r.type === 'rs' ? `<ui5-button design="Transparent" icon="download" tooltip="Download as CSV" data-cb="${cb(() => dl(t.table + '.csv', csv(r)))}"></ui5-button>` : ''}</div>
      ${r.type === 'err' ? `<pre class="dbx-msgs"><span class="dbx-err">SAP DBTech JDBC: ${esc(r.text)}</span></pre>` : `<div class="dbx-rtb"><span class="muted small">Rows (${r.rows.length})</span></div>${gridHtml(r, 'dbxDGrid')}`}</div>`;
  }
  function viewView(t) {
    const a = D().added.find(x => x.name === t.aname); const c = a ? conn(a) : { err: 'removed' }; if (!c.db) return `<div class="dbx-pad">${esc(c.err || 'Enter credentials.')}</div>`;
    const v = ((c.db.schemas[t.schema] || {}).views || {})[t.name]; if (!v) return `<div class="dbx-pad">${illus('NoData', 'View not found', `${t.schema}.${t.name} was dropped.`)}</div>`; const q = `"${t.schema}"."${v.name}"`;
    const r = HSQL.run(c.db, c.i, `SELECT TOP 1 * FROM ${q}`)[0]; const cols = r.type === 'rs' ? r.cols : [];
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('show')}<div><h3>${esc(v.name)}</h3><div class="muted small">Schema: ${esc(t.schema)} · SQL view · created ${fmtDate(v.created)}</div></div><span class="grow"></span>
      ${B('Open Data', () => openTab({ kind: 'data', key: `data:${t.inst}:${t.schema}.${v.name}`, inst: t.inst, aname: t.aname, schema: t.schema, table: v.name, title: v.name + ' (data)', filter: '' }), 'Emphasized', 'id="dbxOpenData"')}
      ${B('Generate SELECT Statement', () => HC.newConsole(a, `SELECT ${cols.map(x => `"${x}"`).join(',\n       ') || '*'}\nFROM ${q};`), 'Transparent', 'id="dbxGenSel"')}
      ${B('Generate CREATE Statement', () => HC.newConsole(a, `CREATE VIEW ${q}${v.cols ? ` (${v.cols.map(x => `"${x}"`).join(', ')})` : ''} AS\n${v.sql};`), 'Transparent', 'id="dbxGenCreate"')}</div>
      <div class="dbx-ob">${r.type === 'err' ? `<ui5-message-strip design="Negative" hide-close-button>${esc(r.text)}</ui5-message-strip>` : `<table class="dbx-tbl dbx-def" id="dbxCols"><tr><th>Position</th><th>Column</th></tr>${cols.map((x, i) => `<tr><td>${i + 1}</td><td><b>${esc(x)}</b></td></tr>`).join('')}</table>`}<h4>Definition</h4><pre class="dbx-msgs" id="dbxViewSql">${esc(v.sql)}</pre></div></div>`;
  }
  function rsView(t) {
    const a = D().added.find(x => x.name === t.aname); const c = a ? conn(a) : {}; const r = c.db && c.db.rs[t.name]; if (!r) return '<div class="dbx-pad">Remote source not found.</div>';
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('connected')}<div><h3>${esc(t.name)}</h3><div class="muted small">Adapter ${esc(r.adapter)}</div></div><span class="grow"></span>${B('Test Connection', () => { try { const res = HSQL.run(c.db, c.i, `CALL GET_REMOTE_SOURCE_AI_MODELS('${t.name}', ?)`)[0]; infoDlg('Test Connection', res.type === 'err' ? `<ui5-message-strip design="Negative" hide-close-button>${esc(res.text)}</ui5-message-strip>` : `<ui5-message-strip design="Positive" hide-close-button>Connection to SAP AI Core successful. ${res.rows.length} models available.</ui5-message-strip>`); } catch (e) { toast(e.message); } }, 'Emphasized', 'id="dbxRsTest"')}</div>
      <div class="dbx-ob">${kv([['Adapter', esc(r.adapter)], ['Credential Type', esc(r.ctype || '-')], ['PSE', esc(r.pse || '-')], ['Created', fmtDate(r.created)]])}<h4>Configuration</h4><pre class="dbx-msgs">${esc(r.cfg.split(';').map(s => s.trim()).filter(Boolean).join(';\n'))}</pre></div></div>`;
  }
  function idxView(t) {
    const a = D().added.find(x => x.name === t.aname); const c = a ? conn(a) : {}; const x = c.db && c.db.idx.find(z => z.name === t.name); if (!x) return '<div class="dbx-pad">Index not found.</div>';
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('chain-link')}<div><h3>${esc(x.name)}</h3><div class="muted small">HNSW vector index on ${esc(x.schema)}.${esc(x.table)} (${esc(x.col)})</div></div></div><div class="dbx-ob">${kv([['Similarity Function', esc(x.sim)], ['Build Configuration', `<code>${esc(x.build)}</code>`], ['Search Configuration', `<code>${esc(x.search)}</code>`], ['Created Online', x.online ? 'Yes' : 'No (exclusive table lock)'], ['Created', fmtDate(x.created)]])}
      ${learn('The index is used automatically by top-k queries that order by the same similarity function on this column. HNSW is approximate: it is fast but does not guarantee the exact best matches. Use the hint WITH HINT(NO_VECTOR_INDEX) for an exact search.', 'docs')}</div></div>`;
  }
  const SYSLIB = [['General System Information', 'Database name, version and usage', 'SELECT * FROM M_DATABASE;'], ['Schemas', 'All schemas and their owners', 'SELECT * FROM SCHEMAS;'], ['Table Sizes', 'Record count and size of each table', 'SELECT SCHEMA_NAME, TABLE_NAME, RECORD_COUNT, TABLE_SIZE FROM M_TABLES ORDER BY TABLE_SIZE DESC;'], ['Vector Columns', 'Columns of type REAL_VECTOR or HALF_VECTOR', "SELECT SCHEMA_NAME, TABLE_NAME, COLUMN_NAME, DATA_TYPE_NAME, LENGTH AS DIMENSION FROM TABLE_COLUMNS WHERE DATA_TYPE_NAME IN ('REAL_VECTOR', 'HALF_VECTOR');"], ['Vector Indexes', 'HNSW indexes with their configuration', 'SELECT * FROM VECTOR_INDEXES;'], ['NLP Embedding Models', 'Embedding models of the NLP service', 'SELECT * FROM NLP_VECTOR_EMBEDDING_MODELS;'], ['Remote Sources', 'Remote sources and adapters', 'SELECT REMOTE_SOURCE_NAME, ADAPTER_NAME, CONNECTION_INFO FROM REMOTE_SOURCES;']];
  function libView() {
    const a = D().added[0];
    const row = (n, d, sql, type, del) => `<tr><td><b>${esc(n)}</b><div class="muted small">${esc(d || '')}</div></td><td>${type}</td><td><code class="small">${esc(sql.slice(0, 90))}${sql.length > 90 ? '…' : ''}</code></td><td class="is-act nw">${B('Open in SQL Console', () => { if (!a) { toast('Add an instance first'); return; } HC.newConsole(D().added.find(x => x.name === U.sel) || a, sql); })}${del ? `<ui5-button design="Transparent" icon="delete" data-cb="${cb(del)}"></ui5-button>` : ''}</td></tr>`;
    return `<div class="dbx-obj-v"><div class="dbx-oh">${I('course-book')}<div><h3>Statement Library</h3><div class="muted small">SAP-provided (SYSTEM) and your own (USER) statements</div></div></div><div class="dbx-ob"><table class="dbx-tbl dbx-def" id="dbxLib"><tr><th>Name</th><th>Type</th><th>Statement</th><th></th></tr>${SYSLIB.map(([n, d, s]) => row(n, d, s, 'SYSTEM')).join('')}${D().lib.map((x, k) => row(x.n, x.d, x.sql, 'USER', () => { D().lib.splice(k, 1); commit('Statement deleted'); })).join('')}</table></div></div>`;
  }

  /* ---------- page ---------- */
  function page() {
    const d = D();
    if (d.newConsole) { d.newConsole = false; const a = d.added.find(x => x.inst === d.cur); if (a) setTimeout(() => { const c = conn(a); if (c.cred) credDlg(a, () => HC.newConsole(a)); else HC.newConsole(a); }, 0); }
    if (d.cur && !U.sel) { const a = d.added.find(x => x.inst === d.cur); if (a) { U.sel = a.name; U.open[a.name] = true; } }
    const t = curTab();
    const main = !t ? `<div class="dbx-empty">${illus('NoData', 'SAP HANA Database Explorer', 'Choose an instance on the left and open a SQL console (… › Open SQL Console), or double-click a table to see its definition.', d.added.length ? `<ui5-button design="Emphasized" id="dbxFirstCon" data-cb="${cb(() => { const a = d.added.find(x => x.name === U.sel) || d.added[0]; const c = conn(a); if (c.cred) credDlg(a, () => HC.newConsole(a)); else HC.newConsole(a); })}">Open SQL Console</ui5-button>` : `<ui5-button design="Emphasized" data-cb="${cb(addInstDlg)}">Add Instance</ui5-button>`)}${learn('The <b>database explorer</b> browses the catalog of SAP HANA Cloud databases and runs SQL. Vector work happens here: create a table with a <b>REAL_VECTOR</b> column, fill it with <b>VECTOR_EMBEDDING</b> (NLP service or SAP AI Core through a remote source), and find similar rows with <b>ORDER BY COSINE_SIMILARITY(...) DESC</b>. The lightbulb button in a SQL console inserts examples from SAP Help.', 'docs')}</div>`
      : t.kind === 'sql' ? consoleView(t) : t.kind === 'table' ? tableView(t) : t.kind === 'data' ? dataView(t) : t.kind === 'view' ? viewView(t) : t.kind === 'rs' ? rsView(t) : t.kind === 'idx' ? idxView(t) : libView();
    const tabBar = `<div class="dbx-tabs" id="dbxTabs">${d.tabs.map(x => `<div class="dbx-tab ${t === x ? 'on' : ''}" data-cb="${cb(() => { const ta = $('#dbxEd'); const c = curTab(); if (ta && c && c.kind === 'sql') c.sql = ta.value; d.curTab = x.id; render(); })}">${I(x.kind === 'sql' ? 'syntax' : x.kind === 'lib' ? 'course-book' : x.kind === 'rs' ? 'connected' : 'table-view')}<span>${esc(x.title)}${x.kind === 'sql' ? ` <span class="muted">- ${esc(x.aname)}</span>` : ''}</span><ui5-icon name="decline" class="x" data-cb="${cb(() => closeTab(x))}"></ui5-icon></div>`).join('')}</div>`;
    return { full: true, cls: 'dbx-page', title: 'SAP HANA Database Explorer', html: `<div class="dbx"><div class="dbx-rail"><ui5-button design="Transparent" icon="database" tooltip="Database Explorer" class="on"></ui5-button><ui5-button design="Transparent" icon="course-book" tooltip="Statement Library" id="dbxLibBtn" data-cb="${cb(() => openTab({ kind: 'lib', key: 'lib', title: 'Statement Library' }))}"></ui5-button><ui5-button design="Transparent" icon="it-instance" tooltip="SAP HANA Cloud Central" data-cb="${cb(() => go(HC.H('instances')))}"></ui5-button></div>
      ${browser()}<div class="dbx-main">${tabBar}<div class="dbx-mc">${main}</div></div></div>`,
      after: () => {
        const fi = $('#dbxFilter'); fi && fi.addEventListener('input', () => { U.filter = fi.value; clearTimeout(fi._t); fi._t = setTimeout(() => { render(); $('#dbxFilter')?.focus(); }, 300); });
        const oq = $('#dbxOq'); oq && oq.addEventListener('input', () => { U.oq = oq.value; clearTimeout(oq._t); oq._t = setTimeout(() => { render(); $('#dbxOq')?.focus(); }, 300); });
        $('#dbxSchema')?.addEventListener('change', e => { U.schema = e.target.selectedOption.getAttribute('value'); render(); });
        $$('#dbxObjs .dbx-obj').forEach(el => { el.addEventListener('dblclick', () => U._rows[+el.dataset.k].open()); el.addEventListener('click', () => { $$('#dbxObjs .dbx-obj').forEach(x => x.classList.remove('on')); el.classList.add('on'); }); });
        if (t && t.kind === 'sql') wireConsole(t);
        if (t && t.kind === 'data' && U.dataRes && U.dataRes.rows) $$('#dbxDGrid .dbx-vec').forEach(el => el.addEventListener('click', () => { const r = U.dataRes; const v = r.rows[+el.dataset.r][+el.dataset.c]; infoDlg(`${r.cols[+el.dataset.c]} (dimension ${HSQL.vDim(v)})`, `<pre class="dbx-vfull">${esc(HSQL.vText(v))}</pre>`); }));
        $('#dbxFlt')?.addEventListener('keydown', e => { if (e.key === 'Enter') { t.filter = e.target.value; render(); } });
      } };
  }
  Products['hana-dbx'] = { title: 'SAP HANA Database Explorer', shell: 'dbx', homeHash: '#/hana-dbx', page, shellItems: () => [{ icon: 'sys-help', text: 'Help', fn: () => window.open('https://help.sap.com/docs/hana-cloud/sap-hana-database-explorer/getting-started-with-sap-hana-database-explorer', '_blank') }] };
})();
