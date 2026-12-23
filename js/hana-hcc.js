/* SAP HANA Cloud Central: All Instances (filters, list, instance details with Overview, Connections, Configuration and
   Version tabs), Create Instance wizard, Manage Configuration (memory, compute, storage, additional features such as the
   NLP service, connections), start / stop / delete, Copy SQL Endpoint, Open › SAP HANA Database Explorer.
   Sources: SAP Help "SAP HANA Cloud Central" and "SAP HANA Database Additional Features", the HANA Cloud Central
   screenshot in the MyNotes RAG chapter (rag-hana-sql-endpoint.png), the AI Development Guide (NLP service). */
'use strict';
(function () {
  const HC = window.HC = window.HC || {};
  const H = (...p) => '#/hana-cloud' + (p.length ? '/' + p.join('/') : '');
  const I = (n, c = '') => `<ui5-icon name="${n}" class="${c}"></ui5-icon>`;
  const B = (label, fn, design = 'Transparent', extra = '') => `<ui5-button design="${design}" ${extra} data-cb="${cb(fn)}">${label}</ui5-button>`;
  HC.H = H;
  const LANDSCAPE = 'hna0.prod-eu10.hanacloud.ondemand.com';
  const VER = '2026.28.17 (QRC 3/2026)';

  /* ---------- seed ---------- */
  const DOCS = [
    ['Graph workspaces', 'A graph workspace defines a graph on top of relational data. It names a vertex table, an edge table, and the key, source and target columns. Graph algorithms and openCypher queries run against a graph workspace.'],
    ['Graph workspaces', 'Create a graph workspace with CREATE GRAPH WORKSPACE. The edge table must have a source column and a target column that refer to the key column of the vertex table.'],
    ['Vertices and edges', 'Vertices are the nodes of a graph and are stored as rows of the vertex table. Edges connect two vertices and are stored in the edge table; each edge has a direction from its source vertex to its target vertex.'],
    ['Shortest path', 'To calculate a shortest path between two vertices, use the SHORTEST_PATH function in a GRAPH procedure. It returns the path with the lowest number of hops, or the lowest total weight when you pass an edge weight expression.'],
    ['Shortest path', 'The SHORTEST_PATHS_ONE_TO_ALL algorithm computes the shortest paths from one start vertex to every other vertex of the graph. Use it to find all reachable vertices and their distance from the start vertex.'],
    ['Shortest path', 'Weighted shortest path: pass a lambda expression that returns the weight of each edge, for example the distance in kilometers. Negative weights are not allowed.'],
    ['Traversal', 'Breadth-first search (BFS) visits the vertices of a graph level by level, starting from a start vertex. Use TRAVERSE BFS in GraphScript with hooks that run on each visited vertex or edge.'],
    ['Traversal', 'Depth-first search (DFS) follows one branch of the graph as far as possible before it backtracks. DFS is useful to detect cycles and to compute a topological order.'],
    ['Neighborhood', 'The NEIGHBORS function returns the vertices that are reachable from a start vertex within a minimum and maximum number of hops. Direction can be outgoing, incoming or any.'],
    ['Connected components', 'Strongly connected components group vertices that can all reach each other. Weakly connected components ignore edge direction. Both help to find clusters in a network.'],
    ['GraphScript', 'GraphScript is the imperative language for graph algorithms in SAP HANA. A GRAPH procedure is written in GraphScript and is called like any other procedure with CALL.'],
    ['openCypher', 'openCypher queries use the OPENCYPHER_TABLE function. A MATCH clause describes a pattern of vertices and edges; RETURN lists the result columns.'],
    ['Graph and spatial', 'You can combine graph and spatial processing: store the location of each vertex as ST_POINT and use the distance between points as the edge weight for routing.'],
    ['Graph visualization', 'SAP HANA Database Explorer can visualize a graph workspace. Open the workspace from the catalog and choose the graph viewer to explore vertices and edges interactively.'],
    ['Performance', 'Graph algorithms run in memory. Keep vertex and edge tables as column tables and define key columns as NOT NULL with a unique constraint so that the graph engine can build its index.'],
    ['Page rank', 'Page rank measures the importance of each vertex based on the number and quality of incoming edges. Run it as a built-in algorithm and order the result by rank.'],
  ];
  HC.DOCS = DOCS;
  function seedDb(inst) {
    const db = HSQL.newDb('DBADMIN');
    const sql = `CREATE COLUMN TABLE GRAPH_DOCU (ID1 BIGINT, ID2 BIGINT PRIMARY KEY, L1 NVARCHAR(3), FILENAME NVARCHAR(100), HEADER1 NVARCHAR(5000), TEXT NCLOB, VECTOR_STR REAL_VECTOR(1536) COMMENT 'Embedding of TEXT, created with text-embedding-3-small')`;
    HSQL.run(db, inst, sql);
    const t = db.schemas.DBADMIN.tables.GRAPH_DOCU;
    DOCS.forEach(([h, txt], i) => t.rows.push([Math.floor(i / 3) + 1, i + 1, 'EN', 'graph-reference.html', h, txt, { $v: 'R', e: { t: txt, m: 'text-embedding-3-small', ty: 'DOCUMENT' }, d: 1536 }]));
    t.comment = 'Chunks of the SAP HANA Cloud graph reference with precomputed embeddings (practice data)';
    return db;
  }
  HC.ensure = () => {
    if (!S.hana) S.hana = { v: 1, insts: [], dbs: {}, dbx: { added: [], tabs: [], cur: null, lib: [], n: 1 } };
    const H0 = S.hana;
    if (!H0.seeded) {
      H0.seeded = true;
      const sa = S.subaccounts.find(x => x.id === 'sa-ai');
      if (sa) {
        const id = 'b7e3c2a1-4f5d-4e6a-9c8b-' + '0a1b2c3d4e5f';
        H0.insts.push({ id, name: 'hana-genai', desc: 'Vector store for generative AI hub experiments', sa: sa.id, space: 'dev', type: 'SAP HANA Database', state: 'Running', ver: VER, mem: 32, vcpu: 2, storage: 120, az: 'eu10-1', replicas: 0, allow: 'all', ips: '', cc: false, nlp: false, script: false, docstore: false, backup: true, admin: 'DBADMIN', pwd: 'Welcome1!', created: new Date(Date.now() - 9 * 864e5).toISOString(), freeTier: false, autostop: false });
        H0.dbs[id] = seedDb(H0.insts[0]);
        if (!sa.insts.some(i => i.svc === 'hana-cloud')) sa.insts.push({ id, name: 'hana-genai', svc: 'hana-cloud', plan: 'hana', env: 'Cloud Foundry', space: 'dev', status: 'Created', created: H0.insts[0].created, keys: [], bindings: [] });
      }
    }
    return H0;
  };
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(HC.ensure); window.AFTER_LOAD.push(() => window.HDL && HDL.ensure());
  const st = () => HC.ensure();
  HC.inst = id => st().insts.find(i => i.id === id || i.name === id);
  HC.db = inst => { const s = st(); if (!s.dbs[inst.id]) s.dbs[inst.id] = HSQL.newDb(inst.admin || 'DBADMIN'); return s.dbs[inst.id]; };
  HC.host = i => `${i.id}.${LANDSCAPE}`;
  HC.endpoint = i => `${HC.host(i)}:443`;
  const saName = id => (S.subaccounts.find(s => s.id === id) || {}).name || id;
  const stTxt = i => ({ Running: ['Positive', 'sys-enter-2'], Stopped: ['None', 'stop'], Creating: ['Information', 'pending'], Starting: ['Information', 'pending'], Stopping: ['Information', 'pending'], Updating: ['Information', 'pending'], Deleting: ['Critical', 'pending'] }[i.state] || ['None', 'question-mark']);
  const stHtml = i => { const [c, ic] = stTxt(i); return `<span class="hc-st ${c}">${I(ic)}${esc(i.state)}</span>`; };
  // instance operations take a few seconds, like the real service
  function transition(i, mid, end, ms, msg) { i.state = mid; commit(msg); setTimeout(() => { const x = HC.inst(i.id); if (x && x.state === mid) { x.state = end; commit(`${x.name} is ${end.toLowerCase()}`); } }, ms); }
  HC.transition = transition;

  /* ---------- page ---------- */
  const U = () => { IS0.hc = IS0.hc || { q: '', state: '', type: '', tab: 'overview', sel: null }; return IS0.hc; };
  const IS0 = {};
  function page(ctx) {
    const s = st(); const u = U(); const [view, id, tab] = ctx.parts;
    if (view === 'create') return createPage();
    if (view === 'data-lake-files') return HDL.app(ctx.parts.slice(1));
    if (tab === 'manage' && HDL.inst(id)) return HDL.managePage(HDL.inst(id), ctx.parts[3]);
    const q = u.q.toLowerCase();
    const all = s.insts.concat(window.HDL ? HDL.ensure() : []);
    const list = all.filter(i => (!q || (i.name + i.id).toLowerCase().includes(q)) && (!u.state || i.state === u.state) && (!u.type || i.type === u.type));
    const sel = id ? (HC.inst(id) || (window.HDL && HDL.inst(id))) : null; if (sel) u.tab = tab || u.tab || 'overview';
    const left = `<div class="hc-left ${sel ? '' : 'wide'}"><div class="hc-lh"><h2>All Instances ${I('slim-arrow-down')}</h2><span class="grow"></span>${B('Create Instance', () => go(H('create')), 'Emphasized', 'id="hcCreate"')}</div>
      <div class="hc-filters"><div><ui5-label>Search:</ui5-label><ui5-input id="hcQ" placeholder="Instance ID or name" value="${esc(u.q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div><ui5-label>State:</ui5-label><ui5-select id="hcState">${['', 'Running', 'Stopped', 'Creating'].map(x => `<ui5-option value="${x}" ${u.state === x ? 'selected' : ''}>${x || ' '}</ui5-option>`).join('')}</ui5-select></div>
        <div><ui5-label>Type:</ui5-label><ui5-select id="hcType">${['', 'SAP HANA Database', 'Data Lake'].map(x => `<ui5-option value="${x}" ${u.type === x ? 'selected' : ''}>${x || ' '}</ui5-option>`).join('')}</ui5-select></div></div>
      <div class="hc-card"><div class="hc-lt"><b>Instances (${list.length})</b><span class="grow"></span></div>
      <table class="is-tbl hc-tbl" id="hcTbl"><tr><th>State</th><th>Name</th><th>Type</th><th>Subaccount</th><th>Version</th><th></th></tr>${list.map(i => `<tr class="is-row ${sel === i ? 'on' : ''}" data-href="${H('instances', i.id)}"><td>${stHtml(i)}</td><td><b>${esc(i.name)}</b><div class="muted small">${esc(i.desc || '')}</div></td><td>${esc(i.type)}${i.kind === 'hdlf' ? '<div class="muted small">Data Lake Relational Engine Component Disabled</div>' : ''}</td><td>${esc(saName(i.sa))}</td><td class="small">${esc(i.ver || 'No version')}</td><td class="is-act"><ui5-button design="Transparent" icon="overflow" data-cb="${cb(el => i.kind === 'hdlf' ? HDL.menu(el, i) : instMenu(el, i))}"></ui5-button></td></tr>`).join('') || `<tr><td colspan="6" class="is-empty">${s.insts.length ? 'No instances match the filters.' : 'No instances yet. Choose Create Instance.'}</td></tr>`}</table></div></div>`;
    const right = sel ? (sel.kind === 'hdlf' ? HDL.details(sel, u.tab, stHtml) : details(sel, u.tab)) : '';
    return { full: true, cls: 'hc-page', title: sel ? sel.name : 'All Instances', html: `<div class="hc-crumb"><a href="${H('instances')}">Instances</a>${sel ? ` / <b>${esc(sel.name)}</b>` : ''}<span class="grow"></span><span class="muted small">Last refreshed at ${new Date().toLocaleTimeString()}</span></div>
      <div class="hc-wrap">${left}${right}</div>`, after: () => {
        IS.wireRows ? IS.wireRows() : $$('tr.is-row[data-href]').forEach(r => r.addEventListener('click', () => go(r.dataset.href)));
        const qi = $('#hcQ'); qi && qi.addEventListener('input', () => { u.q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { render(); $('#hcQ')?.focus(); }, 350); });
        $('#hcState')?.addEventListener('change', e => { u.state = e.target.selectedOption.getAttribute('value'); render(); });
        $('#hcType')?.addEventListener('change', e => { u.type = e.target.selectedOption.getAttribute('value'); render(); });
      } };
  }
  function instMenu(el, i) {
    showMenu(el, [{ label: 'Open in SAP HANA Database Explorer', icon: 'database', fn: () => HC.openDbx(i) }, { label: 'Manage Configuration', icon: 'action-settings', fn: () => manage(i) }, { label: 'Copy SQL Endpoint', icon: 'copy', fn: () => copy(HC.endpoint(i)) }, { label: 'Copy Instance ID', icon: 'copy', fn: () => copy(i.id) },
      i.state === 'Running' ? { label: 'Stop', icon: 'stop', fn: () => confirmDlg('Stop Instance', `Stop ${esc(i.name)}? Applications and SQL consoles lose their connection. A stopped instance costs only storage.`, () => transition(i, 'Stopping', 'Stopped', 3000, 'Stopping instance')) } : i.state === 'Stopped' ? { label: 'Start', icon: 'media-play', fn: () => transition(i, 'Starting', 'Running', 4000, 'Starting instance') } : null,
      { label: 'Delete', icon: 'delete', fn: () => delInst(i) }].filter(Boolean));
  }
  function delInst(i) {
    form({ title: 'Delete Instance', size: 'sm', danger: true, intro: `Deleting <b>${esc(i.name)}</b> removes the database and all its data. This cannot be undone. Type the instance name to confirm.`, fields: [{ name: 'n', label: 'Instance Name', req: true }], submit: 'Delete',
      onSubmit: v => { if (v.n !== i.name) return 'The name does not match.'; const s = st(); s.insts = s.insts.filter(x => x !== i); delete s.dbs[i.id]; s.dbx.added = s.dbx.added.filter(a => a.inst !== i.id); const sa = S.subaccounts.find(x => x.id === i.sa); if (sa) sa.insts = sa.insts.filter(x => x.id !== i.id); commit('Instance deleted'); go(H('instances')); } });
  }
  function details(i, tab) {
    const tabs = [['overview', 'Overview'], ['connections', 'Connections'], ['configuration', 'Configuration'], ['version', 'Version']];
    const kvp = (k, v) => `<div class="hc-kv"><span>${esc(k)}:</span><b>${v}</b></div>`;
    let body;
    if (tab === 'connections') body = `<div class="hc-grid2"><div><h4>Connections</h4>${kvp('Allowed Connections', { all: 'Allow all IP addresses', btp: 'Allow only SAP BTP IP addresses', ips: 'Allow specific IP addresses: ' + esc(i.ips), none: 'Allow no connections' }[i.allow])}${kvp('Instance-Specific DNS and Certificates', 'Disabled')}</div>
      <div><h4>Cloud Connector</h4>${kvp('Cloud Connector', i.cc ? 'Enabled' : 'Disabled')}<p class="muted small">Allows the instance to connect to on-premise SAP HANA, SAP IQ and ABAP systems through Cloud Connectors of its own subaccount.</p></div></div>
      <h4>Instance</h4><div class="hc-grid3">${kvp('Instance ID', `${esc(i.id)} <ui5-button design="Transparent" icon="copy" data-cb="${cb(() => copy(i.id))}"></ui5-button>`)}${kvp('Landscape', esc(LANDSCAPE))}${kvp('Port', '443')}
      ${kvp('SQL Endpoint', `<span id="hcSqlEp">${esc(HC.endpoint(i))}</span> <ui5-button design="Transparent" icon="copy" data-cb="${cb(() => copy(HC.endpoint(i)))}"></ui5-button>`)}${kvp('API Endpoint', `https://api.gateway.orchestration.prod-eu10.hanacloud.ondemand.com/`)}</div>
      ${learn('Clients (Python hdbcli, CAP, JDBC) connect to the <b>SQL Endpoint</b> on port 443 with TLS. The <b>Allowed Connections</b> setting is a firewall: with "Allow only SAP BTP IP addresses" a laptop outside SAP BTP cannot connect.', 'docs')}`;
    else if (tab === 'configuration') body = `<div class="hc-grid3">${kvp('Memory', i.mem + ' GB')}${kvp('Compute', i.vcpu + ' vCPUs')}${kvp('Storage', i.storage + ' GB')}${kvp('Availability Zone', esc(i.az))}${kvp('Replicas', String(i.replicas))}${kvp('Backup', i.backup ? 'Enabled (daily, 15 days retention)' : 'Disabled')}</div>
      <h4>Additional Features</h4><div class="hc-grid3">${kvp('Natural Language Processing (NLP)', i.nlp ? 'Enabled' : 'Disabled')}${kvp('Script Server', i.script ? 'Enabled' : 'Disabled')}${kvp('JSON Document Store', i.docstore ? 'Enabled' : 'Disabled')}</div>
      ${learn('The <b>NLP</b> additional feature gives the database its own embedding models (SAP_NEB, SAP_GXY) and the cross-encoder SAP_CER. Without it, VECTOR_EMBEDDING works only with models of SAP AI Core through a remote source. Change it with <b>Manage Configuration</b>.', 'docs')}`;
    else if (tab === 'version') body = `${kvp('Version', esc(i.ver))}${kvp('Release Track', 'Quarterly Release Cycle (QRC)')}${kvp('Status', '<span class="hc-uptodate">Up-to-date</span>')}<p class="muted small">SAP applies patches of the current release automatically. Upgrades to a new QRC are offered here and can be scheduled in a maintenance window.</p>`;
    else body = `<div class="hc-tiles"><div class="hc-tile"><b>Memory</b><div class="hc-big">${(i.state === 'Running' ? i.mem * .31 : 0).toFixed(1)} <small>GB used of ${i.mem} GB</small></div><div class="hc-bar"><span style="width:${i.state === 'Running' ? 31 : 0}%"></span></div></div>
      <div class="hc-tile"><b>Compute</b><div class="hc-big">${i.state === 'Running' ? 4 : 0}% <small>CPU of ${i.vcpu} vCPUs</small></div><div class="hc-bar"><span style="width:${i.state === 'Running' ? 4 : 0}%"></span></div></div>
      <div class="hc-tile"><b>Storage</b><div class="hc-big">${(i.storage * .07).toFixed(1)} <small>GB used of ${i.storage} GB</small></div><div class="hc-bar"><span style="width:7%"></span></div></div>
      <div class="hc-tile"><b>Database Objects</b><div class="hc-big">${Object.values(HC.db(i).schemas).reduce((a, sc) => a + Object.keys(sc.tables).length, 0)} <small>tables in ${Object.keys(HC.db(i).schemas).length} schema(s)</small></div></div></div>
      <div class="hc-grid3">${kvp('Type', esc(i.type))}${kvp('Subaccount', esc(saName(i.sa)))}${kvp('Runtime Environment', 'Cloud Foundry (space ' + esc(i.space || 'dev') + ')')}${kvp('Created On', fmtDate(i.created))}${kvp('Database User', esc(i.admin))}${kvp('Description', esc(i.desc || '-'))}</div>
      ${learn('An <b>SAP HANA Cloud instance</b> is one database. Open it in <b>SAP HANA Database Explorer</b> (Open › SAP HANA Database Explorer) to browse its catalog and run SQL, for example to create tables with <b>REAL_VECTOR</b> columns and run similarity searches.', 'docs')}`;
    const acts = B('Manage Configuration', () => manage(i), 'Emphasized', 'id="hcManage"') + `<ui5-button design="Transparent" id="hcOpen" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'SAP HANA Database Explorer', icon: 'database', fn: () => HC.openDbx(i) }, { label: 'SQL Console', icon: 'syntax', fn: () => HC.openDbx(i, true) }]))}">Open</ui5-button>` + B('Copy SQL Endpoint', () => copy(HC.endpoint(i)), 'Transparent', 'id="hcCopyEp"') + `<ui5-button design="Transparent" icon="overflow" data-cb="${cb(el => instMenu(el, i))}"></ui5-button>`;
    return `<div class="hc-right"><div class="hc-dh"><div><h2>${esc(i.name)}</h2><div class="muted">${esc(i.type)}</div></div><span class="grow"></span><div class="hc-acts">${acts}</div><ui5-button design="Transparent" icon="decline" data-cb="${cb(() => go(H('instances')))}"></ui5-button></div>
      <div class="hc-hdr"><div><span class="muted">State</span><div class="hc-state">${stHtml(i)}</div></div><div><span class="muted">Total Estimate</span><div class="hc-est">${i.freeTier ? 'Free tier' : (i.mem * 0.84 + i.storage * 0.004).toFixed(2) + ' CU/h'}</div></div>
        <div>${kvp('Version', `${esc(i.ver.split(' ')[0])} <span class="hc-uptodate">Up-to-date</span>`)}${kvp('Database User', esc(i.admin))}${kvp('Alerts', i.state === 'Stopped' ? '1' : '0')}</div><div>${kvp('Availability Zone', esc(i.az))}${kvp('Backup', i.backup ? 'Enabled' : 'Disabled')}${kvp('Nodes', '1 node')}</div></div>
      ${IS.tabBar ? IS.tabBar(tabs, tab, k => { U().tab = k; go(H('instances', i.id, k)); }, 'hcTabs') : ''}<div class="hc-body">${body}</div></div>`;
  }

  /* ---------- create / manage ---------- */
  const MEMS = [16, 32, 48, 64, 96, 128, 256];
  const cfgFields = (v, isNew) => [
    { name: 'mem', label: 'Memory', type: 'select', placeholder: false, options: MEMS.map(m => ({ v: m, l: `${m} GB (${Math.max(1, m / 16)} vCPUs, ${m * 4 > 120 ? m * 4 : 120} GB storage)` })), hint: 'Memory decides compute and minimum storage. One vCPU for every 16 GB.' },
    { name: 'nlp', label: 'Natural Language Processing (NLP)', type: 'switch', hint: 'Embedding models SAP_NEB and SAP_GXY for VECTOR_EMBEDDING, and the SAP_CER cross-encoder. Needs at least 32 GB memory (guess, see GUESSES.md).' },
    { name: 'script', label: 'Script Server', type: 'switch', hint: 'Runs the Predictive Analysis Library (PAL) and Automated Predictive Library (APL).' },
    { name: 'docstore', label: 'JSON Document Store', type: 'switch', hint: 'Collections of JSON documents next to tables.' },
    { name: 'allow', label: 'Allowed Connections', type: 'radio', options: [{ v: 'btp', l: 'Allow only SAP BTP IP addresses' }, { v: 'all', l: 'Allow all IP addresses' }, { v: 'ips', l: 'Allow specific IP addresses and IP ranges (in addition to SAP BTP)' }] },
    { name: 'ips', label: 'IP Addresses', placeholder: '203.0.113.0/24, 198.51.100.7', show: x => x.allow === 'ips', req: true },
    { name: 'cc', label: 'Enable Cloud Connector', type: 'switch', hint: 'Connect to on-premise systems through the Cloud Connectors of this subaccount.' },
  ];
  function manage(i) {
    form({ title: `Manage Configuration: ${i.name}`, size: 'md', values: { mem: i.mem, nlp: i.nlp, script: i.script, docstore: i.docstore, allow: i.allow, ips: i.ips, cc: i.cc, desc: i.desc },
      fields: [{ name: 'desc', label: 'Description' }, ...cfgFields()], submit: 'Save',
      onSubmit: v => { const mem = Number(v.mem); if (v.nlp && mem < 32) return 'The NLP service needs at least 32 GB memory.'; if (i.state !== 'Running' && i.state !== 'Stopped') return `The instance is ${i.state.toLowerCase()}. Wait until the operation has finished.`;
        Object.assign(i, { mem, vcpu: Math.max(1, mem / 16), storage: Math.max(i.storage, mem * 4 > 120 ? mem * 4 : 120), nlp: !!v.nlp, script: !!v.script, docstore: !!v.docstore, allow: v.allow, ips: v.ips, cc: !!v.cc, desc: v.desc });
        if (i.state === 'Running') transition(i, 'Updating', 'Running', 4000, 'Updating configuration'); else commit('Configuration saved'); } });
  }
  function createPage() {
    const sas = S.subaccounts.filter(sa => sa.subs.some(s => s.svc === 'hana-cloud' && s.status === 'Subscribed'));
    const lake = v => v.type.includes('Data Lake'); const db = v => !lake(v); const when = (f, on) => Object.assign({}, f, { show: v => on(v) && (!f.show || f.show(v)) });
    form({ title: 'Create Instance', size: 'lg', values: Object.assign({ type: 'SAP HANA Cloud, SAP HANA Database', mem: 32, allow: 'btp', sa: sas[0] ? sas[0].id : '', admin: 'DBADMIN' }, HDL.NEW.values),
      steps: [
        { title: 'Type', fields: [{ name: 'type', label: 'Type', type: 'radio', options: [{ v: 'SAP HANA Cloud, SAP HANA Database', l: 'SAP HANA Cloud, SAP HANA Database', d: 'In-memory database with relational, vector, graph, spatial and JSON engines.' }, { v: 'SAP HANA Cloud, Data Lake', l: 'SAP HANA Cloud, Data Lake', d: 'Storage for large volumes of data in files, at low cost.' }] }].concat(HDL.NEW.type.map(f => when(f, lake))) },
        { title: 'General', fields: [{ name: 'sa', label: 'Subaccount', type: 'select', req: true, options: sas.map(s => ({ v: s.id, l: s.name })) }, { name: 'name', label: 'Instance Name', req: true, validate: (x) => !/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(x) ? 'Start with a letter; use letters, digits, - and _ (max 48).' : st().insts.some(i => i.name === x) || HDL.inst(x) ? 'An instance with this name already exists.' : '' }, { name: 'desc', label: 'Description' },
          { name: 'admin', label: 'Administrator User Name', type: 'readonly', value: 'DBADMIN', show: db }, { name: 'pwd', show: db, label: 'Administrator Password', type: 'password', req: true, validate: x => x.length < 8 || !/[A-Z]/.test(x) || !/[a-z]/.test(x) || !/\d/.test(x) ? 'At least 8 characters with an uppercase letter, a lowercase letter and a digit.' : '' }, { name: 'pwd2', show: db, label: 'Confirm Administrator Password', type: 'password', req: true, validate: (x, v) => x !== v.pwd ? 'The passwords do not match.' : '' }] },
        { title: 'SAP HANA Database', skip: lake, fields: cfgFields() },
        { title: 'Data Lake Files', skip: db, fields: HDL.NEW.files },
        { title: 'Review', review: true }],
      submit: 'Create Instance',
      onSubmit: v => {
        if (lake(v)) return HDL.create(v);
        const sa = S.subaccounts.find(x => x.id === v.sa); if (!sa.ents.some(e => e.svc === 'hana-cloud' && e.plan === 'hana')) return `Subaccount ${sa.name} has no entitlement for SAP HANA Cloud plan hana. Add it in the cockpit (Entitlements).`;
        const mem = Number(v.mem); if (v.nlp && mem < 32) return 'The NLP service needs at least 32 GB memory.';
        const id = guid(); const i = { id, name: v.name, desc: v.desc, sa: sa.id, space: (sa.cf && sa.cf.spaces[0] || {}).name || 'dev', type: 'SAP HANA Database', state: 'Creating', ver: VER, mem, vcpu: Math.max(1, mem / 16), storage: Math.max(120, mem * 4), az: sa.region + '-1', replicas: 0, allow: v.allow, ips: v.ips, cc: !!v.cc, nlp: !!v.nlp, script: !!v.script, docstore: !!v.docstore, backup: true, admin: 'DBADMIN', pwd: v.pwd, created: now() };
        st().insts.push(i); st().dbs[id] = HSQL.newDb('DBADMIN'); sa.insts.push({ id, name: v.name, svc: 'hana-cloud', plan: 'hana', env: 'Cloud Foundry', space: i.space, status: 'Creation in Progress', created: now(), keys: [], bindings: [] });
        commit('Creating instance. This takes a few minutes in the real service.');
        setTimeout(() => { const x = HC.inst(id); if (x && x.state === 'Creating') { x.state = 'Running'; const ci = sa.insts.find(c => c.id === id); if (ci) ci.status = 'Created'; commit(`${x.name} is running`); } }, 6000);
        go(H('instances', id));
      } });
    setTimeout(() => { if (location.hash === H('create')) history.replaceState(null, '', H('instances')); }, 0);
    return page({ parts: ['instances'] });
  }
  HC.openDbx = (i, console) => { const d = st().dbx; if (!d.added.some(a => a.inst === i.id)) d.added.push({ inst: i.id, name: i.name, user: '', pwd: '', saved: false }); d.cur = i.id; if (console) d.newConsole = true; save(); go('#/hana-dbx'); };

  function shellItems() { return [{ icon: 'sys-help', text: 'Help', fn: () => window.open('https://help.sap.com/docs/hana-cloud', '_blank') }]; }
  Products['hana-cloud'] = { title: 'SAP HANA Cloud Central', shell: 'hcc', homeHash: H('instances'), page: ctx => { if (!ctx.parts[0]) { setTimeout(() => go(H('instances')), 0); return { html: '' }; } return page(ctx); }, shellItems,
    nav: () => [{ label: 'Instances', icon: 'it-instance', href: H('instances') }, { label: 'Data Lake Files', icon: 'folder-blank', href: H('data-lake-files') }, { label: 'SAP HANA Database Explorer', icon: 'database', href: '#/hana-dbx' }] };
  // the cockpit's "Go to Application" for the tools subscription opens HANA Cloud Central
  const cat = (typeof CATALOG !== 'undefined') && CATALOG.find(c => c.tech === 'hana-cloud'); if (cat) cat.app = H('instances');
})();
