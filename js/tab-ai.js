/* Tabular AI in SAP AI Core (phase 4 batch 5b):
   - SAP HANA Cloud, data lake Files instances (S.hana.hdl): files, trusts, authorizations (subject patterns). HANA Cloud Central
     shows them next to the databases (hana-hcc.js calls HDL.details / HDL.menu / HDL.manage).
   - Context Registry /v2/admin/tcr: dataDestinations, tabularArtifacts, scenarioConfigurations (PUT, GET, DELETE; registered
     asynchronously, the artifact is checked against the data lake: host, subject pattern of the resource group, file path, columns).
   - tabular-orchestration deployments: POST /predict with modelName, scenarioConfigName, contextSelectionConfig (random, heuristic,
     auto, none; numRows) and predictionConfig.targetColumns (topK); the context rows come from the registered CSV file.
   - Prior Labs TabPFN (executable prior-labs): POST /predict with task_config, x_train, y_train, x_test -> { prediction: [...] }.
   Predictions use the in-context stand-in of rpt.js. Sources: SAP tutorials ai-core-tabular-ai-orchestration and
   ai-core-prior-labs-langgraph, SAP's TabularAI Bruno collection; status names, limits and error texts not shown there are guesses. */
'use strict';
(function () {
  const J = o => JSON.stringify(o);
  const err = (code, message) => [code, { error: { code: String(code), message } }];
  const emit = (e, d) => { if (window.PR) PR.emit(e, Object.assign({ via: (window.AIC && AIC._via) || 'api' }, d)); };
  const LAND = 'prod-eu10.hanacloud.ondemand.com';
  const CARS_PATH = '/github-pipeline/used-cars-1m.csv';

  /* ================= data lake Files ================= */
  const HDL = window.HDL = window.HDL || {};
  HDL.ensure = () => {
    if (typeof HC === 'undefined') return [];
    const H0 = HC.ensure(); if (!H0.hdl) H0.hdl = [];
    if (!H0.hdlSeeded) { H0.hdlSeeded = true; const sa = S.subaccounts.find(x => x.id === 'sa-ai');
      if (sa) { const id = '5c1f7a2e-9d3b-4e8a-b6f0-' + '7e2d4c9a1b38';
        H0.hdl.push({ id, kind: 'hdlf', name: 'genai-practice-hdl', desc: 'Data lake Files for Tabular AI practice (used-cars dataset)', sa: sa.id, space: 'dev', type: 'Data Lake, Files', state: 'Running', ver: '2026.28.0', storage: 1024, az: 'eu10-1',
          created: new Date(Date.now() - 6 * 864e5).toISOString(), trusts: [{ alias: 'sap-cloud-root-ca', subject: 'CN=SAP Cloud Root CA, O=SAP SE, L=Walldorf, C=DE', added: new Date(Date.now() - 6 * 864e5).toISOString() }], auths: [],
          files: { [CARS_PATH]: { size: 78949269, src: 'cars', modified: new Date(Date.now() - 6 * 864e5).toISOString() } } });
        if (!sa.insts.some(i => i.id === id)) sa.insts.push({ id, name: 'genai-practice-hdl', svc: 'hana-cloud', plan: 'relational-data-lake', env: 'Other', space: '', status: 'Created', created: H0.hdl[0].created, keys: [], bindings: [] }); } }
    return H0.hdl;
  };
  HDL.inst = id => HDL.ensure().find(i => i.id === id || i.name === id);
  HDL.host = i => `${i.id}.files.hdl.${LAND}`;
  HDL.byHost = h => HDL.ensure().find(i => HDL.host(i) === String(h || '').trim().toLowerCase());
  // the client certificate of a resource group of SAP AI Core (subject format is MyBTP's guess)
  HDL.subjectOf = rg => { const t = ((S.ai && S.ai.connections || [])[0] || {}).tenantId || 'b7c4e2f0-acme-learning'; return `CN=${rg}, OU=${t}, OU=SAP AI Core, O=SAP SE, L=Walldorf, C=DE`; };
  const norm = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).join(', ');
  const glob = (pat, s) => new RegExp('^' + norm(pat).split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i').test(norm(s));
  HDL.allowed = (i, rg) => (i.auths || []).find(a => glob(a.pattern, HDL.subjectOf(rg)) && (a.roles || []).some(r => r === 'user' || r === 'admin'));
  HDL.csvHead = (i, p) => { const f = i.files[p]; if (!f) return null; if (f.src === 'cars') return window.TAB_CARS.cols; return String(f.text || '').split(/\r?\n/)[0].split(',').map(x => x.trim().replace(/^"|"$/g, '')); };
  HDL.rows = (i, p) => { const f = i.files[p]; if (!f) return [];
    if (f.src === 'cars') { const D = window.TAB_CARS; const dc = D.cols.map(c => D.dicts[c] || null); return D.rows.map(r => Object.fromEntries(D.cols.map((c, j) => [c, dc[j] ? dc[j][r[j]] : r[j]]))); }
    const lines = String(f.text || '').split(/\r?\n/).filter(Boolean); const h = lines.shift().split(','); return lines.map(l => { const v = l.split(','); return Object.fromEntries(h.map((c, j) => [c.trim(), (v[j] || '').trim()])); }); };
  const fmtSize = n => n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? (n / 1e3).toFixed(1) + ' KB' : n + ' B';

  // HANA Cloud Central: details, menu and Manage Configuration of a data lake Files instance
  const I = (n, c = '') => `<ui5-icon name="${n}" class="${c}"></ui5-icon>`;
  const kvp = (k, v) => `<div class="hc-kv"><span>${esc(k)}:</span><b>${v}</b></div>`;
  HDL.details = (i, tab, H, stHtml, tabBar) => {
    const tabs = [['overview', 'Overview'], ['files', 'Files'], ['configuration', 'Configuration']]; if (!tabs.some(t => t[0] === tab)) tab = 'overview';
    const files = Object.entries(i.files).sort((a, b) => a[0].localeCompare(b[0])); const used = files.reduce((a, [, f]) => a + (f.size || 0), 0);
    let body;
    if (tab === 'files') body = `<div class="hc-lt"><b>Files (${files.length})</b><span class="grow"></span><ui5-button id="hdlUpload" icon="upload" data-cb="${cb(() => upload(i))}">Upload Files</ui5-button></div>
      <table class="is-tbl hc-tbl" id="hdlFiles"><tr><th>Path</th><th>Size</th><th>Last Modified</th><th></th></tr>${files.map(([p, f]) => `<tr><td class="mono">${I('document-text')} ${esc(p)}</td><td>${fmtSize(f.size || 0)}</td><td class="small">${fmtDate(f.modified)}</td><td class="is-act"><ui5-button design="Transparent" icon="delete" title="Delete" data-cb="${cb(() => confirmDlg('Delete File', `Delete ${esc(p)} from ${esc(i.name)}?`, () => { delete i.files[p]; commit('File deleted'); }))}"></ui5-button></td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No files yet.</td></tr>'}</table>
      ${learn('Data lake Files stores files of any format in a hierarchical file system. Clients use the <b>Files REST API</b> (WebHDFS) with an <b>X.509 client certificate</b>: the certificate must be issued by a CA under <b>Trusts</b> and its subject must match an <b>Authorization</b> pattern.', 'docs')}`;
    else if (tab === 'configuration') body = `<h4>Trusts</h4><table class="is-tbl hc-tbl" id="hdlTrusts"><tr><th>Alias</th><th>CA Certificate Subject</th><th>Added</th></tr>${(i.trusts || []).map(t => `<tr><td><b>${esc(t.alias)}</b></td><td class="mono small">${esc(t.subject)}</td><td class="small">${fmtDate(t.added)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No trusts.</td></tr>'}</table>
      <h4>Authorizations</h4><table class="is-tbl hc-tbl" id="hdlAuths"><tr><th>Pattern</th><th>Roles</th><th>Rank</th></tr>${(i.auths || []).map(a => `<tr><td class="mono small">${esc(a.pattern)}</td><td>${esc((a.roles || []).join(', '))}</td><td>${a.rank || 0}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No authorizations: no client can read or write files.</td></tr>'}</table>
      ${learn('An <b>authorization</b> maps client certificate subjects to roles. The pattern may contain <b>*</b> as a wildcard, for example <span class="mono">CN=*, OU=SAP AI Core, O=SAP SE, L=Walldorf, C=DE</span>. Role <b>user</b> can read and write files; <b>admin</b> can also manage the file system. Change them with <b>Manage Configuration</b>.', 'docs')}`;
    else body = `<div class="hc-tiles"><div class="hc-tile"><b>Storage</b><div class="hc-big">${(used / 1e9).toFixed(2)} <small>GB used of ${i.storage} GB</small></div><div class="hc-bar"><span style="width:${Math.max(1, used / 1e9 / i.storage * 100).toFixed(1)}%"></span></div></div><div class="hc-tile"><b>Files</b><div class="hc-big">${files.length} <small>file(s)</small></div></div><div class="hc-tile"><b>Authorizations</b><div class="hc-big">${(i.auths || []).length} <small>pattern(s)</small></div></div></div>
      <div class="hc-grid3">${kvp('Type', 'SAP HANA Cloud, data lake Files')}${kvp('Instance ID', `${esc(i.id)} <ui5-button design="Transparent" icon="copy" data-cb="${cb(() => copy(i.id))}"></ui5-button>`)}${kvp('Files REST API Endpoint', `<span class="mono" id="hdlHost">${esc(HDL.host(i))}</span> <ui5-button design="Transparent" icon="copy" data-cb="${cb(() => copy(HDL.host(i)))}"></ui5-button>`)}${kvp('Created On', fmtDate(i.created))}${kvp('Availability Zone', esc(i.az))}${kvp('Description', esc(i.desc || '-'))}</div>
      ${learn('SAP AI Core\'s <b>Context Registry</b> reads tabular data from here: a <b>data destination</b> names this host, a <b>tabular artifact</b> names a file path. Reads use the client certificate of the resource group, so its subject must be authorized in <b>Manage Configuration › Authorizations</b>.', 'docs')}`;
    const acts = `<ui5-button design="Emphasized" id="hcManage" data-cb="${cb(() => HDL.manage(i))}">Manage Configuration</ui5-button><ui5-button design="Transparent" icon="copy" data-cb="${cb(() => copy(HDL.host(i)))}">Copy Files REST API Endpoint</ui5-button>`;
    return `<div class="hc-right"><div class="hc-dh"><div><h2>${esc(i.name)}</h2><div class="muted">Data Lake, Files</div></div><span class="grow"></span><div class="hc-acts">${acts}</div><ui5-button design="Transparent" icon="decline" data-cb="${cb(() => go(H('instances')))}"></ui5-button></div>
      <div class="hc-hdr"><div><span class="muted">State</span><div class="hc-state">${stHtml(i)}</div></div><div><span class="muted">Total Estimate</span><div class="hc-est">${(i.storage * 0.0006).toFixed(2)} CU/h</div></div><div>${kvp('Version', esc(i.ver))}${kvp('Storage', i.storage + ' GB')}</div><div>${kvp('Availability Zone', esc(i.az))}${kvp('Files', String(files.length))}</div></div>
      ${tabBar ? tabBar(tabs, tab, k => go(H('instances', i.id, k)), 'hcTabs') : ''}<div class="hc-body">${body}</div></div>`;
  };
  HDL.menu = (el, i, H) => showMenu(el, [{ label: 'Manage Configuration', icon: 'action-settings', fn: () => HDL.manage(i) }, { label: 'Open Files', icon: 'open-folder', fn: () => go(H('instances', i.id, 'files')) }, { label: 'Copy Files REST API Endpoint', icon: 'copy', fn: () => copy(HDL.host(i)) }, { label: 'Copy Instance ID', icon: 'copy', fn: () => copy(i.id) }]);
  function upload(i) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.id = 'hdlFileIn'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', () => { const f = inp.files[0]; inp.remove(); if (!f) return; const rd = new FileReader();
      rd.onload = () => form({ title: 'Upload Files', size: 'sm', intro: `Upload <b>${esc(f.name)}</b> (${fmtSize(f.size)}) to <b>${esc(i.name)}</b>.`, values: { dir: '/' },
        fields: [{ name: 'dir', label: 'Target Directory', req: true, validate: x => !/^\//.test(x) ? 'Start with /' : '' }], submit: 'Upload',
        onSubmit: v => { const p = (v.dir.replace(/\/+$/, '') + '/' + f.name).replace(/\/+/g, '/'); i.files[p] = { size: f.size, text: /\.(csv|txt|json)$/i.test(f.name) ? rd.result : undefined, modified: now() }; emit('hdl-upload', { inst: i.name, path: p }); commit('File uploaded'); } });
      rd.readAsText(f); });
    inp.click();
  }
  HDL.manage = i => {
    const rows = (i.auths || []).map(a => Object.assign({}, a, { roles: (a.roles || []).slice() }));
    const draw = () => `<div class="hdl-mc"><h4>Trusts</h4><p class="muted small">CA certificates whose client certificates may connect.</p>${(i.trusts || []).map(t => `<div class="hc-kv"><span>${esc(t.alias)}:</span><b class="mono small">${esc(t.subject)}</b></div>`).join('')}
      <h4>Authorizations</h4><p class="muted small">Certificate subject patterns and their roles. * matches any text.</p><table class="ap-kv" id="hdlAuthTbl"><tr><th>Pattern</th><th>Roles</th><th></th></tr>${rows.map((a, k) => `<tr><td><input class="mono hdl-pat" data-k="${k}" value="${esc(a.pattern)}" placeholder="CN=*, OU=..., O=SAP SE, C=DE"></td><td><label><input type="checkbox" class="hdl-role" data-k="${k}" data-r="user" ${a.roles.includes('user') ? 'checked' : ''}> user</label> <label><input type="checkbox" class="hdl-role" data-k="${k}" data-r="admin" ${a.roles.includes('admin') ? 'checked' : ''}> admin</label></td><td><a class="ap-x hdl-x" data-k="${k}">✕</a></td></tr>`).join('')}</table>
      <ui5-button id="hdlAddAuth" icon="add" design="Transparent">Add Authorization</ui5-button></div>`;
    const dlg = document.createElement('ui5-dialog'); dlg.headerText = `Manage Configuration: ${i.name}`; dlg.className = 'hdl-dlg';
    const paint = () => { dlg.querySelector('.hdl-body').innerHTML = draw(); wire(); };
    const wire = () => {
      dlg.querySelectorAll('.hdl-pat').forEach(x => x.addEventListener('input', () => { rows[+x.dataset.k].pattern = x.value; }));
      dlg.querySelectorAll('.hdl-role').forEach(x => x.addEventListener('change', () => { const a = rows[+x.dataset.k]; a.roles = a.roles.filter(r => r !== x.dataset.r).concat(x.checked ? [x.dataset.r] : []); }));
      dlg.querySelectorAll('.hdl-x').forEach(x => x.addEventListener('click', () => { rows.splice(+x.dataset.k, 1); paint(); }));
      dlg.querySelector('#hdlAddAuth').addEventListener('click', () => { rows.push({ pattern: '', roles: ['user'], rank: 0 }); paint(); const ps = dlg.querySelectorAll('.hdl-pat'); ps[ps.length - 1] && ps[ps.length - 1].focus(); });
    };
    dlg.innerHTML = `<div class="hdl-body"></div><div class="hdl-err" style="color:var(--sapNegativeColor)"></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="hdlSave">Save</ui5-button><ui5-button design="Transparent" id="hdlCancel">Cancel</ui5-button></div>`;
    document.body.appendChild(dlg); paint();
    dlg.querySelector('#hdlCancel').addEventListener('click', () => dlg.open = false);
    dlg.querySelector('#hdlSave').addEventListener('click', () => {
      const bad = rows.find(a => !norm(a.pattern) || !/^\s*[A-Za-z]+=/.test(a.pattern)); if (bad) { dlg.querySelector('.hdl-err').textContent = 'Each pattern is a certificate subject such as CN=..., OU=..., O=..., C=.... Empty patterns are not allowed.'; return; }
      if (rows.some(a => !a.roles.length)) { dlg.querySelector('.hdl-err').textContent = 'Give each authorization at least one role.'; return; }
      i.auths = rows.map(a => ({ pattern: norm(a.pattern), roles: a.roles, rank: a.rank || 0 })); emit('hdl-auth', { inst: i.name, patterns: i.auths.map(a => a.pattern) });
      dlg.open = false; i.state = 'Updating'; commit('Updating configuration'); setTimeout(() => { i.state = 'Running'; commit(`${i.name} is running`); }, 2500);
    });
    dlg.addEventListener('close', () => dlg.remove()); dlg.open = true;
  };

  /* ================= Context Registry (/v2/admin/tcr) ================= */
  const tcrSt = () => { S.ai.tcr = S.ai.tcr || { dd: [], ta: [], scm: [] }; return S.ai.tcr; };
  const KIND = { dataDestinations: ['dd', 'Data destination'], tabularArtifacts: ['ta', 'Tabular artifact'], scenarioConfigurations: ['scm', 'Scenario configuration'] };
  const NAME_RE = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/;
  // the asynchronous check of a registered object: PENDING for a few seconds, then its result
  function check(kind, o, now) {
    if (!now && Date.now() - new Date(o.created).getTime() < 2000) return { status: 'PENDING' };
    const T = tcrSt();
    if (kind === 'dd') { if (o.type !== 'HDL' || o.adapterType !== 'File') return { status: 'FAILED', code: 400, message: `Unsupported data destination type ${o.type}/${o.adapterType}: use type HDL with adapterType File` };
      return HDL.byHost((o.config || {}).host) ? { status: 'READY' } : { status: 'FAILED', code: 400, message: `Data destination '${o.name}': host '${(o.config || {}).host}' is not reachable. Use the Files REST API endpoint of a data lake Files instance (SAP HANA Cloud Central › instance › Overview).` }; }
    if (kind === 'ta') { const dd = T.dd.find(x => x.name === o.dataDestinationName && x.rg === o.rg); if (!dd) return { status: 'FAILED', code: 404, message: `Data destination '${o.dataDestinationName}' is not registered in resource group ${o.rg}` };
      const i = HDL.byHost((dd.config || {}).host); if (!i) return { status: 'FAILED', code: 400, message: `Data destination '${dd.name}' is not ready` };
      if (!HDL.allowed(i, o.rg)) return { status: 'FAILED', code: 401, message: `Access denied to file path '${o.path}' in HDL for tabular artifact '${o.name}'. The subject pattern for resource group (Subject DN: ${HDL.subjectOf(o.rg)}) may not be registered in HDL.` };
      if (!i.files[o.path]) return { status: 'FAILED', code: 400, message: `File path '${o.path}' does not exist in HDL for tabular artifact '${o.name}'` };
      if (String(o.type).toUpperCase() !== 'CSV') return { status: 'FAILED', code: 400, message: `Tabular artifact type ${o.type} is not supported: use CSV` };
      const csn = o.csnMetadata || {}; const ent = (((csn.definition || {}).document || {}).definitions || {})[csn.entityName];
      if (!ent || ent.kind !== 'entity') return { status: 'FAILED', code: 400, message: `csnMetadata: entity '${csn.entityName}' is not defined in definition.document.definitions` };
      const head = HDL.csvHead(i, o.path); const els = Object.keys(ent.elements || {}); const miss = (csn.selectedColumns || els).filter(c => !head.includes(c));
      if (miss.length) return { status: 'FAILED', code: 400, message: `Columns ${miss.map(J).join(', ')} of tabular artifact '${o.name}' are not in the header of ${o.path}. Header: ${head.join(', ')}` };
      const und = (csn.selectedColumns || []).filter(c => !els.includes(c)); if (und.length) return { status: 'FAILED', code: 400, message: `selectedColumns ${und.map(J).join(', ')} have no element in entity ${csn.entityName}` };
      return { status: 'REGISTERED' }; }
    if (kind === 'scm') { const tas = (o.tabularArtifacts || []).map(a => T.ta.find(x => x.name === a.name && x.rg === o.rg));
      if (!tas.length) return { status: 'FAILED', code: 400, message: 'tabularArtifacts: at least one tabular artifact is required' };
      const k = tas.findIndex(x => !x); if (k >= 0) return { status: 'FAILED', code: 404, message: `Tabular artifact '${o.tabularArtifacts[k].name}' is not registered in resource group ${o.rg}` };
      const bad = tas.map(x => [x, check('ta', x, now)]).find(([, r]) => r.status !== 'REGISTERED'); if (bad) return { status: bad[1].status === 'PENDING' ? 'PENDING' : 'FAILED', code: bad[1].code, message: bad[1].message && `Tabular artifact '${bad[0].name}': ${bad[1].message}` };
      return { status: 'READY' }; }
  }
  const out = (kind, o) => { const r = check(kind, o); const base = { name: o.name, status: r.status, createdAt: o.created };
    if (kind === 'dd') Object.assign(base, { type: o.type, adapterType: o.adapterType, config: o.config });
    if (kind === 'ta') Object.assign(base, { dataDestinationName: o.dataDestinationName, type: o.type, path: o.path, csnMetadata: o.csnMetadata });
    if (kind === 'scm') Object.assign(base, { tabularArtifacts: o.tabularArtifacts });
    return [r, base]; };
  function tcr(method, seg, rg, body) {
    const T = tcrSt(); const k = KIND[seg[0]]; if (!k) return err(404, `Unknown Context Registry resource ${seg[0] || ''}: use dataDestinations, tabularArtifacts or scenarioConfigurations`);
    const [kind, label] = k; const list = T[kind]; const name = decodeURIComponent(seg[1] || '');
    if (kind === 'ta' && name === 'cleanup' && method === 'POST') { const bad = list.filter(x => x.rg === rg && check('ta', x).status === 'FAILED'); T.ta = list.filter(x => !bad.includes(x)); save(); emit('tcr-delete', { kind, name: 'cleanup', rg }); return [200, { deleted: bad.map(x => x.name), message: `${bad.length} failed tabular artifact(s) removed` }]; }
    if (!name) { if (method !== 'GET') return err(405, `Use PUT ${seg[0]}/<name>`); const mine = list.filter(x => x.rg === rg); return [200, { count: mine.length, resources: mine.map(o => out(kind, o)[1]) }]; }
    const o = list.find(x => x.name === name && x.rg === rg);
    if (method === 'GET') { if (!o) return err(404, `${label} '${name}' not found in resource group ${rg}`); const [r, b] = out(kind, o); emit('tcr-get', { kind, name, status: r.status, rg });
      if (r.status === 'FAILED') return [r.code || 400, { error: { code: String(r.code || 400), message: r.message, requestId: guid() } }]; return [200, b]; }
    if (method === 'DELETE') { if (!o) return err(404, `${label} '${name}' not found in resource group ${rg}`); const users = kind === 'dd' ? T.ta.filter(x => x.rg === rg && x.dataDestinationName === name) : kind === 'ta' ? T.scm.filter(x => x.rg === rg && (x.tabularArtifacts || []).some(a => a.name === name)) : [];
      if (users.length) return err(409, `${label} '${name}' is used by ${users.map(x => x.name).join(', ')}: delete those first`);
      T[kind] = list.filter(x => x !== o); save(); emit('tcr-delete', { kind, name, rg }); return [200, { name, message: `${label} deleted` }]; }
    if (method !== 'PUT') return err(405, 'Method not allowed: use PUT, GET or DELETE');
    if (!NAME_RE.test(name)) return err(400, `Invalid name '${name}': 3 to 63 lower-case letters, digits and hyphens`);
    if (o) return err(409, `${label} '${name}' already exists in resource group ${rg}. Delete it first to register it again.`);
    const b = body || {};
    if (kind === 'dd' && (!b.type || !b.config || !b.config.host)) return err(400, 'Body: type, adapterType and config.host are required');
    if (kind === 'ta' && (!b.dataDestinationName || !b.path || !b.csnMetadata)) return err(400, 'Body: dataDestinationName, type, path and csnMetadata are required');
    if (kind === 'scm' && !Array.isArray(b.tabularArtifacts)) return err(400, 'Body: tabularArtifacts (a list of {"name": ...}) is required');
    const rec = Object.assign({ name, rg, created: new Date().toISOString() }, b); list.push(rec); save();
    emit('tcr-put', { kind, name, rg, host: kind === 'dd' ? b.config.host : '', path: b.path || '' });
    return [202, { name }];
  }

  /* ================= tabular-orchestration /predict ================= */
  const MODELS = { 'sap-rpt-1.5-large': 50000, 'sap-rpt-1.5-small': 10000, 'sap-rpt-1-large': 8192, 'sap-rpt-1-small': 2048 };
  const DEF_ROWS = 2048;
  // seeded random sample, so that the same request gives the same context
  const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  function sample(rows, n, seed) { const r = rnd(seed); const a = rows.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }
  function tabPredict(d, c, body) {
    const b = body || {}; const rg = d.rg; const T = tcrSt();
    const model = b.modelName || (c.params || {}).modelName || 'sap-rpt-1.5-large';
    if (!MODELS[model]) return err(400, `Model '${model}' is not supported by tabular-orchestration. Use one of: ${Object.keys(MODELS).join(', ')}`);
    const pc = b.predictionConfig || {}; const tc = pc.targetColumns;
    if (!Array.isArray(tc) || !tc.length) return err(400, 'predictionConfig.targetColumns: at least one target column is required');
    if (!b.columns && !b.rows) return err(400, 'The request has no query table: give columns (an object of lists)');
    const csc = b.contextSelectionConfig || { strategy: 'random' }; const strategy = csc.strategy || 'random';
    if (!['random', 'heuristic', 'auto', 'none'].includes(strategy)) return err(400, `contextSelectionConfig.strategy '${strategy}' is not supported: use random, heuristic, auto or none`);
    const idxCol = csc.indexColumn || pc.indexColumn;
    if (strategy === 'heuristic' && !idxCol) return err(400, 'The heuristic strategy needs an indexColumn (contextSelectionConfig.indexColumn or predictionConfig.indexColumn)');
    const lim = MODELS[model]; const numRows = csc.numRows != null ? Number(csc.numRows) : DEF_ROWS;
    if (!(numRows > 0)) return err(400, 'contextSelectionConfig.numRows must be a positive number');
    if (numRows > lim) return err(400, `contextSelectionConfig.numRows ${numRows} exceeds the context limit of ${model} (${lim} rows)`);
    // the query table
    let q = b.rows; if (!q) { const ks = Object.keys(b.columns); const n = Math.max(0, ...ks.map(k => (b.columns[k] || []).length)); q = Array.from({ length: n }, (_, i) => Object.fromEntries(ks.map(k => [k, (b.columns[k] || [])[i]]))); }
    // context from the registered data
    let ctx = []; let src = null;
    if (strategy !== 'none') {
      if (!b.scenarioConfigName) return err(400, 'scenarioConfigName is required unless contextSelectionConfig.strategy is none');
      const scm = T.scm.find(x => x.name === b.scenarioConfigName && x.rg === rg); if (!scm) return err(404, `Scenario configuration '${b.scenarioConfigName}' is not registered in resource group ${rg}`);
      const r = check('scm', scm, true); if (r.status !== 'READY') return err(r.code || 409, r.status === 'PENDING' ? `Scenario configuration '${scm.name}' is still PENDING. Check its status and retry.` : r.message);
      const ta = T.ta.find(x => x.name === scm.tabularArtifacts[0].name && x.rg === rg); const dd = T.dd.find(x => x.name === ta.dataDestinationName && x.rg === rg); const inst = HDL.byHost(dd.config.host);
      const cols = (ta.csnMetadata.selectedColumns || Object.keys(ta.csnMetadata.definition.document.definitions[ta.csnMetadata.entityName].elements));
      const all = HDL.rows(inst, ta.path).map(r0 => Object.fromEntries(cols.map(k => [k, r0[k]])));
      const qcols = Object.keys(q[0] || {}); const unknown = qcols.filter(k => !cols.includes(k)); if (unknown.length) return err(400, `Columns ${unknown.map(J).join(', ')} of the query are not in tabular artifact '${ta.name}'`);
      if (strategy === 'heuristic' && !cols.includes(idxCol)) return err(400, `indexColumn '${idxCol}' is not a column of tabular artifact '${ta.name}'`);
      const seed = RPT.fnv(J(b.columns || b.rows) + strategy + numRows); const n = Math.min(numRows, all.length);
      const feat = qcols.filter(k => !tc.some(t => t.name === k));
      const score = r0 => q.reduce((m, qr) => Math.max(m, feat.reduce((s, k) => { const a = String(qr[k] ?? ''); const v = String(r0[k] ?? ''); if (!a || a === '[PREDICT]') return s; if (a === v) return s + 1; if (k === 'Model' && (v.startsWith(a) || a.startsWith(v))) return s + 0.8; const x = parseFloat(a), y = parseFloat(v); if (isFinite(x) && isFinite(y) && Math.abs(x - y) <= Math.abs(x) * 0.15) return s + 0.5; return s; }, 0)), 0);
      if (strategy === 'random') ctx = sample(all, n, seed);
      else if (strategy === 'heuristic') { const sc = all.map(r0 => [r0, score(r0)]); const hit = sc.filter(x => x[1] >= 1).sort((a, c2) => c2[1] - a[1]).map(x => x[0]); ctx = hit.slice(0, n); if (ctx.length < n) ctx = ctx.concat(sample(all.filter(r0 => !hit.includes(r0)), n - ctx.length, seed)); }
      else { ctx = all.map(r0 => [r0, score(r0)]).sort((a, c2) => c2[1] - a[1]).slice(0, Math.min(n, 512)).map(x => x[0]); }
      ctx = ctx.map(r0 => Object.fromEntries(qcols.map(k => [k, r0[k]])));
      src = ta.name;
    }
    const rows = ctx.concat(q);
    const rptBody = { prediction_config: { target_columns: tc.map(t => ({ name: t.name, prediction_placeholder: t.predictionPlaceholder ?? '[PREDICT]', task_type: t.taskType, top_k: t.topK })) }, index_column: pc.indexColumn && rows.every(r0 => r0[pc.indexColumn] != null) ? pc.indexColumn : undefined, rows };
    const [st, js] = RPT.predict(rptBody, model, { silent: true });
    emit('tab-predict', { model, strategy, numRows: csc.numRows != null ? numRows : null, ctx: ctx.length, query: (js.metadata || {}).num_query_rows || 0, topK: tc.some(t => t.topK > 1), targets: tc.map(t => t.name), scm: b.scenarioConfigName || '', st, rg });
    if (st !== 200) { const m = (js.error || {}).message || ''; return [400, { error: { code: '400', message: strategy === 'none' && /No context rows/.test(m) ? 'No context rows: with strategy none the query table itself must contain rows with known target values' : m } }]; }
    js.metadata = Object.assign({ context_selection: { strategy, num_context_rows: ctx.length, source: src } }, js.metadata);
    return [200, js];
  }

  /* ================= Prior Labs TabPFN (/predict with x_train, y_train, x_test) ================= */
  function tabpfn(d, c, body) {
    const b = body || {}; const tk = b.task_config || {}; const task = tk.task; const model = (c.params || {}).modelName || 'tabpfn-3.5-plus';
    if (!['regression', 'classification'].includes(task)) return err(422, 'task_config.task must be "regression" or "classification"');
    const xt = b.x_train, xs = b.x_test; if (!xt || typeof xt !== 'object' || !xs || typeof xs !== 'object') return err(422, 'x_train and x_test must be column-oriented objects: {"column": [values]}');
    const cols = Object.keys(xt); const n = (xt[cols[0]] || []).length; const m = (xs[cols[0]] || []).length;
    if (cols.some(k => (xt[k] || []).length !== n)) return err(422, 'All x_train columns must have the same length');
    if (Object.keys(xs).sort().join() !== cols.slice().sort().join()) return err(422, `x_test must have the same columns as x_train: ${cols.join(', ')}`);
    let y = b.y_train; if (y && !Array.isArray(y)) { const ks = Object.keys(y); if (ks.length !== 1) return err(422, 'y_train as an object must hold exactly one label column'); y = y[ks[0]]; }
    if (!Array.isArray(y) || y.length !== n) return err(422, `y_train must have ${n} values (one per x_train row)`);
    if (task === 'regression' && y.some(v => !isFinite(parseFloat(v)))) return err(422, 'Regression needs numeric y_train values');
    if (n < 2) return err(422, 'At least 2 training rows are needed');
    const ot = (tk.predict_params || {}).output_type || (task === 'regression' ? 'mean' : 'preds');
    const okOt = task === 'regression' ? ['mean', 'median', 'mode', 'quantiles', 'full', 'main'] : ['preds', 'probas'];
    if (!okOt.includes(ot)) return err(422, `predict_params.output_type '${ot}' is not valid for ${task}: use ${okOt.join(', ')}`);
    const rows = Array.from({ length: n }, (_, i) => Object.assign(Object.fromEntries(cols.map(k => [k, xt[k][i]])), { __y: y[i] })).concat(Array.from({ length: m }, (_, i) => Object.assign(Object.fromEntries(cols.map(k => [k, xs[k][i]])), { __y: '[PREDICT]' })));
    const classes = task === 'classification' ? [...new Set(y.map(String))].sort() : null;
    const [st, js] = RPT.predict({ prediction_config: { target_columns: [{ name: '__y', task_type: task, top_k: classes ? classes.length : undefined }] }, rows }, 'sap-rpt-1-large', { silent: true, k: 12 });
    if (st !== 200) return [422, { detail: (js.error || {}).message }];
    const preds = js.predictions.map(p => p.__y);
    let prediction;
    if (task === 'regression') prediction = preds.map(p => { const v = p[0].prediction; return ot === 'median' || ot === 'mode' ? Math.round(v * 10) / 10 : v; });
    else if (ot === 'probas') prediction = preds.map(p => classes.map(cl => { const h = p.find(x => x.prediction === cl); return h ? h.confidence : 0; }));
    else prediction = preds.map(p => { const v = p[0].prediction; const raw = y.find(x => String(x) === v); return raw !== undefined ? raw : v; });
    emit('tabpfn-predict', { model, task, train: n, test: m, cols: cols.length, ot, rg: d.rg });
    return [200, { prediction }];
  }

  function route(d, c, method, sub, body) {
    if (method !== 'POST') return err(405, 'Method not allowed: use POST');
    const tab = c.scenario === 'tabular-orchestration' || c.executable === 'tabular-orchestration';
    if (sub === '/predict') return tab ? tabPredict(d, c, body) : tabpfn(d, c, body);
    return err(404, `No route ${sub}: use /predict`);
  }
  const isTab = c => c && (c.scenario === 'tabular-orchestration' || c.executable === 'tabular-orchestration' || (c.executable === 'prior-labs' && /tabpfn/i.test((c.params || {}).modelName || '')));
  // the final answer of an agent whose tool returned TabPFN / RPT predictions (JSON with "predictions"): a short operations report
  function report(done, prompt, sys) {
    let data = null; for (const d of done) { try { const j = JSON.parse(String(d.r || '')); if (j && j.predictions && typeof j.predictions === 'object' && !Array.isArray(j.predictions)) { data = j.predictions; break; } } catch (e) { /* not JSON */ } }
    if (!data) return null;
    const targets = Object.keys(data); const reg = targets.find(t => (data[t] || []).some(x => typeof x[t] === 'number')); const cls = targets.find(t => t !== reg);
    const idOf = x => x.ORD_ID || x.id || x.ID || Object.values(x)[0]; const grp = x => x.SHIP_METHOD || x.CARRIER || x.CATEGORY || '';
    const out = [];
    if (reg) { const by = {}; data[reg].forEach(x => { (by[grp(x)] = by[grp(x)] || []).push(x); }); const days = v => { const r = Math.round(v); return `${r} day${r === 1 ? '' : 's'} delay`; };
      out.push(`**Predicted delivery delay (${reg}) by shipping method**`); Object.keys(by).sort().forEach(g => { out.push(`${g || 'Other'}`); by[g].forEach(x => out.push(`  - ${idOf(x)}: ${days(Number(x[reg]))} (model value ${Number(x[reg]).toFixed(2)})`)); }); out.push('');
      const avg = Object.entries(by).map(([g, l]) => [g, l.reduce((a, x) => a + Number(x[reg]), 0) / l.length]).sort((a, b) => b[1] - a[1]);
      out.push('**Patterns**'); if (avg.length > 1) out.push(`- Longest predicted delay: ${avg[0][0]} (${avg[0][1].toFixed(1)} days); shortest: ${avg[avg.length - 1][0]} (${avg[avg.length - 1][1].toFixed(1)} days).`);
      const late = data[reg].filter(x => Number(x[reg]) >= 0.5).length; out.push(`- ${late} of ${data[reg].length} orders are predicted to arrive at least half a day after the promised date.`); out.push(''); }
    if (cls) { const l = data[cls] || []; const yes = l.filter(x => /^(yes|true|1|late)$/i.test(String(x[cls])));
      out.push(`**On-time / late status (${cls})**`); l.forEach(x => out.push(`  - ${idOf(x)}${grp(x) ? ` (${grp(x)})` : ''}: ${/^(yes|true|1|late)$/i.test(String(x[cls])) ? 'Late' : 'On time'}`));
      out.push(`- ${yes.length} of ${l.length} orders predicted late${yes.length ? `, shipping methods: ${[...new Set(yes.map(grp).filter(Boolean))].join(', ')}` : ''}.`); }
    out.push('', '_All values are the model predictions from the tool, not estimates of mine._');
    return out.join('\n');
  }
  // the result of each registered object of a resource group, without the PENDING delay (for the practice checks)
  const states = (kind, rg) => (tcrSt()[kind] || []).filter(o => o.rg === rg).map(o => check(kind, o, true).status);
  window.TABAI = { report, states,  tcr, route, isTab, tabPredict, tabpfn, MODELS, subjectOf: HDL.subjectOf, CARS_PATH };
})();
