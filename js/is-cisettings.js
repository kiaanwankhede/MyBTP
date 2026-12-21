/* SAP Integration Suite, Cloud Integration: Settings › Integrations.
   Tabs Runtime Profiles (enable profiles, set the default, capabilities per profile), System (connect SAP Process
   Orchestration systems through the Cloud Connector; saving creates the destinations PO_<name>_DIR and PO_<name>_ESR in the
   subaccount; Test Connection), Custom Tags (tag name, Mandatory, Permitted Values; shown on the Tags tab of every editable
   package and checked when a package is saved), Malware Scanner (scans uploaded design time files) and Design Guidelines
   (activate guidelines; Export and Import of their status). Every tab: Edit, then Save or Cancel; changes need the tenant
   administrator role (PI_Administrator).
   Sources: SAP Help "Integration Settings", "Runtime Profiles", "Set Default Runtime Profile", "Configure Runtime Profile for
   an Integration Flow", "Importing Content from SAP Process Orchestration System", "Configuring Connectivity to an SAP
   Process Orchestration System", "Creating Custom Tags", "Malware Scanner", "Design Guidelines". */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const emit = (act, o = {}) => { if (window.PR) PR.emit('is-settings', Object.assign({ act }, o)); };
  const CI_VER = '6.79.11', EDGE_VER = '8.33.4';
  const PO_SPS = Array.from({ length: 27 }, (_, i) => i + 5); // SAP Process Orchestration 7.5 SP05 … SP31
  const poName = sp => `SAP Process Orchestration 7.5 SP${String(sp).padStart(2, '0')}`;
  const S = () => { const st = IS.st(); const c = st.ciset = st.ciset || {}; c.prof = c.prof || { def: 'Cloud Integration', on: {} }; c.systems = c.systems || []; c.tags = c.tags || []; c.dg = c.dg || {}; return c; };
  const U = () => (IS.ui.cis = IS.ui.cis || { tab: 'profiles', edit: null, w: null, selSys: null });
  const isAdmin = () => IS.ciRole() === 'admin';

  /* ---------- runtime profiles ---------- */
  const PROFILES = () => [
    { name: 'Cloud Integration', desc: 'Cloud-based integration runtime of Cloud Integration', ver: CI_VER, fixed: true },
    { name: 'Edge Integration Cell', desc: 'Customer-managed runtime of SAP Integration Suite in your own Kubernetes cluster', ver: EDGE_VER },
    ...PO_SPS.map(sp => ({ name: poName(sp), desc: 'On-premise integration runtime of SAP Process Integration', ver: `7.50 SP${String(sp).padStart(2, '0')}`, po: sp })),
  ];
  const profOn = (c, p) => p.fixed || (c.prof.on[p.name] !== undefined ? c.prof.on[p.name] : p.name === 'Edge Integration Cell');
  IS.defaultProfile = () => { const c = S(); const p = PROFILES().find(x => x.name === c.prof.def); return p && profOn(c, p) ? p.name : 'Cloud Integration'; };
  // enabled profiles, the default first; cur: the profile an integration flow uses now (listed even when disabled)
  IS.runtimeProfiles = cur => { const c = S(); const def = IS.defaultProfile(); const on = PROFILES().filter(p => profOn(c, p)).map(p => p.name); const list = [def, ...on.filter(n => n !== def)]; if (cur && !list.includes(cur)) list.push(cur); return list; };
  IS.profileEnabled = name => { const p = PROFILES().find(x => x.name === name); return !p || profOn(S(), p); };
  IS.profOf = a => (a.model && a.model.cfg && a.model.cfg.profile) || a.profile || 'Cloud Integration';
  // adapters and steps a profile supports; null = all (Cloud Integration, Edge Integration Cell)
  IS.profileCaps = name => { const p = PROFILES().find(x => x.name === name); return p && p.po ? { adapters: PO_ADAPTERS, steps: PO_STEPS } : null; };
  // capabilities a profile supports (adapters and flow steps); SAP Process Orchestration supports the classic subset
  const PO_ADAPTERS = ['SOAP 1.x', 'SOAP SAP RM', 'IDoc', 'HTTP', 'HTTPS', 'Mail', 'SFTP', 'JMS', 'RFC', 'JDBC', 'XI', 'ProcessDirect'];
  const PO_STEPS = ['contentModifier', 'router', 'messageMapping', 'operationMapping', 'xsltMapping', 'requestReply', 'send', 'multicastSeq', 'multicastPar', 'generalSplitter', 'iterSplitter', 'filter', 'xmlValidator', 'jsonToXml', 'xmlToJson', 'encoder', 'decoder', 'processCall'];
  const verOf = (s, i) => `1.${(s.length * 7 + i) % 12 + 1}.${(s.length * 3) % 9}`;
  function capsDlg(p) {
    const ads = Object.keys(IS.ADAPTERS || {}).filter(a => !p.po || PO_ADAPTERS.includes(a));
    const steps = Object.entries(IS.STEPS || {}).filter(([k, s]) => (s.shape === 'task' || s.shape === 'gw') && (!p.po || PO_STEPS.includes(k)));
    emit('caps', { profile: p.name });
    infoDlg(p.name, `<p class="muted small">Capabilities that the ${esc(p.name)} runtime profile supports. When an integration flow uses this profile, the editor offers only these adapters and steps, and the checks report unsupported ones.</p>
      <div class="cis-caps" id="cisCaps"><div><h4>Adapters (${ads.length})</h4><table class="is-tbl"><tr><th>Adapter</th><th>Version</th></tr>${ads.map((a, i) => `<tr><td>${esc(a)}</td><td>${verOf(a, i)}</td></tr>`).join('')}</table></div>
      <div><h4>Integration Flow Steps (${steps.length})</h4><table class="is-tbl"><tr><th>Step</th><th>Version</th></tr>${steps.map(([k, s], i) => `<tr><td>${esc(s.l)}</td><td>${verOf(k, i)}</td></tr>`).join('')}</table></div></div>`);
  }
  function profilesTab(edit) {
    const c = S(); const w = edit ? U().w : null; const def = edit ? w.def : IS.defaultProfile();
    const on = p => edit ? (p.fixed || !!w.on[p.name]) : profOn(c, p);
    return `<table class="is-tbl" id="cisProfTbl"><tr><th>Default</th><th>Name</th><th>Description</th><th>Enabled</th><th>Current Version</th></tr>${PROFILES().map(p => `<tr data-prof="${esc(p.name)}">
      <td><ui5-radio-button name="cisDef" class="cis-def" value="${esc(p.name)}" ${def === p.name ? 'checked' : ''} ${edit && on(p) ? '' : 'disabled'} accessible-name="Default"></ui5-radio-button></td>
      <td><a class="cis-pname" data-p="${esc(p.name)}">${esc(p.name)}</a></td><td>${esc(p.desc)}</td>
      <td><ui5-switch class="cis-on" data-p="${esc(p.name)}" ${on(p) ? 'checked' : ''} ${edit && !p.fixed ? '' : 'disabled'} accessible-name="Enabled"></ui5-switch></td><td>${esc(p.ver)}</td></tr>`).join('')}</table>`;
  }

  /* ---------- SAP Process Orchestration systems ---------- */
  const PO_VERSIONS = ['SAP Process Orchestration 7.5', 'SAP Process Orchestration 7.4', 'SAP Process Integration 7.31'];
  const hostOf = u => { try { return new URL(u).hostname; } catch (e) { return ''; } };
  function sysForm(s0) {
    const isNew = !s0; const s = s0 || {};
    form({ title: isNew ? 'Add System' : 'Edit System', size: 'wide', values: { name: s.name || '', ver: s.ver || PO_VERSIONS[0], desc: s.desc || '', dAddr: s.dAddr || '', dUser: s.dUser || '', dPw: '', dPw2: '', dLoc: s.dLoc || '', same: s.same !== false, eAddr: s.eAddr || '', eUser: s.eUser || '', ePw: '', ePw2: '', eLoc: s.eLoc || '' },
      fields: [{ name: 'name', label: 'System Name', req: true, readonlyIf: () => !isNew, hint: 'Integration developers see this name wherever they fetch content from a PO system.', validate: v => !/^[A-Za-z0-9_-]+$/.test(v) ? 'Use letters, numbers, underscores and hyphens' : isNew && S().systems.some(x => x.name.toLowerCase() === v.toLowerCase()) ? 'A system with this name exists' : '' },
        { name: 'ver', label: 'Version', type: 'select', placeholder: false, options: PO_VERSIONS }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'h1', type: 'html', html: '<h4 class="cis-fh">Integration Directory</h4>' },
        { name: 'dAddr', label: 'Address', req: true, placeholder: 'https://po75-virtual:443', hint: 'The URL of the virtual host from the Cloud Connector. If the test fails, avoid underscores in the address.', validate: v => /^https?:\/\/[^\s/]+/.test(v) ? '' : 'Enter a URL, for example https://po75-virtual:443' },
        { name: 'dUser', label: 'User ID', req: true, hint: 'Technical user with SAP_XI_API_DISPLAY_J2EE, SAP_XI_API_DEVELOP_J2EE and SAP_XI_MONITOR_J2EE.' },
        { name: 'dPw', label: 'Password', type: 'password', req: isNew }, { name: 'dPw2', label: 'Confirm Password', type: 'password', req: isNew, validate: (v, all) => all && v !== all.dPw ? 'The passwords do not match' : '' }, { name: 'dLoc', label: 'Location ID' },
        { name: 'same', label: 'Same as Integration Directory', type: 'checkbox', hint: 'Deselect this when you use a central Enterprise Services Repository.' },
        { name: 'h2', type: 'html', html: '<h4 class="cis-fh">ES Repository</h4>', show: v => !v.same },
        { name: 'eAddr', label: 'Address', req: true, show: v => !v.same, validate: v => /^https?:\/\/[^\s/]+/.test(v) ? '' : 'Enter a URL' }, { name: 'eUser', label: 'User ID', req: true, show: v => !v.same },
        { name: 'ePw', label: 'Password', type: 'password', req: isNew, show: v => !v.same }, { name: 'ePw2', label: 'Confirm Password', type: 'password', req: isNew, show: v => !v.same }, { name: 'eLoc', label: 'Location ID', show: v => !v.same }],
      submit: 'Save', onSubmit: v => {
        if (v.dPw !== v.dPw2) return 'The passwords of the Integration Directory do not match.';
        if (!v.same && v.ePw !== v.ePw2) return 'The passwords of the ES Repository do not match.';
        const o = Object.assign(s0 || { id: uid('po'), created: now() }, { name: v.name, ver: v.ver, desc: v.desc, dAddr: v.dAddr.trim(), dUser: v.dUser, dLoc: v.dLoc.trim(), same: !!v.same, eAddr: v.same ? '' : v.eAddr.trim(), eUser: v.same ? '' : v.eUser, eLoc: v.same ? '' : v.eLoc.trim(), changed: now(), test: null });
        if (v.dPw) o.dPw = v.dPw; if (!v.same && v.ePw) o.ePw = v.ePw;
        if (isNew) S().systems.push(o);
        dests(o); U().selSys = o.id; emit('po-system', { act: isNew ? 'add' : 'edit', name: o.name, same: o.same });
        commit(isNew ? `System ${o.name} added. Destinations created in the subaccount.` : `System ${o.name} saved`); return undefined;
      } });
  }
  // the System setting creates the destinations for you (SAP Help: no need to create them in the subaccount yourself)
  function dests(o) {
    const sa = (IS.access() || {}).sa; if (!sa) return; sa.dests = sa.dests || [];
    const put = (name, url, user, pw, loc, extra) => { const d = { name, type: 'HTTP', desc: `SAP Process Orchestration system ${o.name} (created by Cloud Integration)`, url, proxy: 'OnPremise', loc, auth: 'BasicAuthentication', f: { User: user, Password: pw || '' }, props: [{ k: 'systemname', v: o.name }, ...extra], src: 'Cloud Integration › Settings › System' };
      const i = sa.dests.findIndex(x => x.name === name); if (i >= 0) { if (!pw) d.f.Password = (sa.dests[i].f || {}).Password || ''; sa.dests[i] = d; } else sa.dests.push(d); };
    const esr = `PO_${o.name}_ESR`;
    put(`PO_${o.name}_DIR`, o.dAddr, o.dUser, o.dPw, o.dLoc, o.same ? [] : [{ k: 'esrdestination', v: esr }]);
    if (!o.same) put(esr, o.eAddr, o.eUser, o.ePw, o.eLoc, []); else sa.dests = sa.dests.filter(x => x.name !== esr);
  }
  function testConn(o) {
    const sa = (IS.access() || {}).sa; const C = window.Cockpit || {};
    const one = (label, addr, loc) => { const host = hostOf(addr); const cc = (C.ccList ? C.ccList(sa) : (sa && sa.connectors) || []).filter(c => (c.loc || '') === (loc || '') && c.status !== 'Disconnected');
      if (!cc.length) return [false, `${label}: no Cloud Connector${loc ? ` with location ID ${loc}` : ''} is connected to subaccount ${sa ? sa.name : ''}.`];
      const mp = cc.flatMap(c => c.maps || []).find(m => (m.vhost || '').toLowerCase() === host.toLowerCase());
      if (!mp) return [false, `${label}: the host ${host} is not exposed in the Cloud Connector. Add a system mapping (back-end type SAP Process Integration) and allow the paths /CommunicationChannelInService, /rep/read/ext and the other API endpoints with Path And All Sub-Paths.`];
      if (mp.reachable === false) return [false, `${label}: the back end is not reachable from the Cloud Connector.`];
      return [true, `${label}: connection successful.`]; };
    const res = [one('Integration Directory', o.dAddr, o.dLoc), ...(o.same ? [] : [one('ES Repository', o.eAddr, o.eLoc)])];
    const ok = res.every(r => r[0]); o.test = { ok, at: now() }; save(); emit('po-test', { name: o.name, ok });
    infoDlg('Test Connection', `<div class="ds-chk ${ok ? 'ok' : 'err'}" id="cisTestRes"><ui5-icon name="${ok ? 'sys-enter-2' : 'error'}"></ui5-icon><span>${ok ? `Connection to ${esc(o.name)} established.` : 'Connection failed.'}</span></div><ul class="small">${res.map(r => `<li>${esc(r[1])}</li>`).join('')}</ul>`);
    render();
  }
  function systemTab() {
    const list = S().systems; const sel = list.find(x => x.id === U().selSys) || null; const adm = isAdmin();
    const bar = `<div class="is-ctb"><h3>Systems (${list.length})</h3><span class="grow"></span>${B('Add', () => sysForm(null), 'Transparent', `id="cisSysAdd" ${adm ? '' : 'disabled'}`)}${B('Edit', () => sysForm(sel), 'Transparent', `id="cisSysEdit" ${adm && sel ? '' : 'disabled'}`)}${B('Delete', () => confirmDlg('Delete System', `Delete the system <b>${esc(sel.name)}</b>? Its destinations stay in the subaccount.`, () => { S().systems = list.filter(x => x !== sel); U().selSys = null; commit('System deleted'); }, 'Delete', true), 'Transparent', `id="cisSysDel" ${adm && sel ? '' : 'disabled'}`)}${B('Test Connection', () => testConn(sel), 'Transparent', `id="cisSysTest" ${sel ? '' : 'disabled'}`)}</div>`;
    return `${learn('Connect an SAP Process Orchestration system to reuse its content: message mappings, function libraries and message types (integration flow › References › Add › ES Repository). The systems are on premise, so the connection goes through the Cloud Connector. Saving a system creates the destinations PO_&lt;name&gt;_DIR (and PO_&lt;name&gt;_ESR for a central ES Repository) in this subaccount.', 'docs')}${bar}
      ${list.length ? `<table class="is-tbl" id="cisSysTbl"><tr><th></th><th>System Name</th><th>Version</th><th>Integration Directory</th><th>ES Repository</th><th>Location ID</th><th>Connection</th></tr>${list.map(s => `<tr class="is-row ${sel === s ? 'on' : ''}" data-sys="${s.id}"><td><ui5-radio-button name="cisSysSel" ${sel === s ? 'checked' : ''} accessible-name="Select"></ui5-radio-button></td><td><b>${esc(s.name)}</b>${s.desc ? `<div class="muted small">${esc(s.desc)}</div>` : ''}</td><td>${esc(s.ver)}</td><td class="mono small">${esc(s.dAddr)}</td><td class="small">${s.same ? 'Same as Integration Directory' : `<span class="mono">${esc(s.eAddr)}</span>`}</td><td>${esc(s.dLoc || '-')}</td><td>${s.test ? `<ui5-tag design="${s.test.ok ? 'Positive' : 'Negative'}">${s.test.ok ? 'Successful' : 'Failed'}</ui5-tag>` : '<span class="muted">Not tested</span>'}</td></tr>`).join('')}</table>`
      : `<div class="is-empty">${illus('NoData', 'No systems', 'Choose Add to connect an SAP Process Orchestration system.')}</div>`}`;
  }

  /* ---------- custom tags ---------- */
  const parseVals = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean);
  function tagsTab(edit) {
    const list = edit ? U().w : S().tags;
    const head = `<tr>${edit ? '<th class="cb"></th>' : ''}<th>Tag Name</th><th>Mandatory</th><th>Permitted Values</th></tr>`;
    const rows = list.map((t, i) => edit ? `<tr><td class="cb"><ui5-checkbox class="cis-tsel" data-i="${i}"></ui5-checkbox></td><td>${t.saved ? `<b>${esc(t.name)}</b>` : `<ui5-input class="cis-tn" data-i="${i}" value="${esc(t.name)}" placeholder="Tag name"></ui5-input>`}</td><td><ui5-checkbox class="cis-tm" data-i="${i}" ${t.mandatory ? 'checked' : ''}></ui5-checkbox></td><td><ui5-input class="cis-tv" data-i="${i}" value="${esc((t.values || []).join(', '))}" placeholder="Comma-separated, for example HR, Finance, Sales. Empty: free text"></ui5-input></td></tr>`
      : `<tr><td><b>${esc(t.name)}</b></td><td>${t.mandatory ? 'Yes' : 'No'}</td><td>${t.values && t.values.length ? esc(t.values.join(', ')) : '<span class="muted">Any value</span>'}</td></tr>`).join('');
    return `${learn('Custom tags are attributes, such as Department or Line of Business, that integration developers maintain on the <b>Tags</b> tab of their editable packages. A mandatory tag must have a value before a package can be saved. You cannot rename a tag after saving it.', 'docs')}
      ${edit ? `<div class="is-ctb"><span class="grow"></span>${B('Add', () => { readTags(); U().w.push({ name: '', mandatory: true, values: [] }); render(); }, 'Transparent', 'id="cisTagAdd"')}${B('Delete', () => { readTags(); const del = $$('.cis-tsel').filter(x => x.checked).map(x => +x.dataset.i); U().w = U().w.filter((_, i) => !del.includes(i)); render(); }, 'Transparent', 'id="cisTagDel"')}</div>` : ''}
      ${list.length || edit ? `<table class="is-tbl" id="cisTagTbl">${head}${rows}</table>` : `<div class="is-empty">${illus('NoData', 'No custom tags', 'Choose Edit, then Add to create a custom tag.')}</div>`}`;
  }
  function readTags() { const w = U().w; $$('.cis-tn').forEach(el => { w[+el.dataset.i].name = el.value.trim(); }); $$('.cis-tm').forEach(el => { w[+el.dataset.i].mandatory = el.checked; }); $$('.cis-tv').forEach(el => { w[+el.dataset.i].values = parseVals(el.value); }); }
  // package editor hooks (is-design.js): fields on the Tags tab, and the check when the package is saved
  IS.customTagFields = (w, edit) => { const tags = S().tags; if (!tags.length) return ''; return `<h4 class="cis-th">Custom Tags</h4>${tags.map(t => { const k = 'ct:' + t.name; const v = w.tags[k] || ''; return `<div class="is-fr"><ui5-label show-colon ${t.mandatory ? 'required' : ''}>${esc(t.name)}</ui5-label>${edit ? (t.values && t.values.length ? `<ui5-combobox data-tag="${esc(k)}" value="${esc(v)}" placeholder="Select a value">${t.values.map(x => `<ui5-cb-item text="${esc(x)}"></ui5-cb-item>`).join('')}</ui5-combobox>` : `<ui5-input data-tag="${esc(k)}" value="${esc(v)}" placeholder="Enter a value"></ui5-input>`) : `<span>${esc(v || '-')}</span>`}</div>`; }).join('')}`; };
  IS.pkgTagCheck = w => { for (const t of S().tags) { const v = String(w.tags['ct:' + t.name] || '').trim(); if (t.mandatory && !v) return `Enter a value for the mandatory tag ${t.name} on the Tags tab.`; if (v && t.values && t.values.length && !t.values.includes(v)) return `${v} is not a permitted value for the tag ${t.name}. Choose one of: ${t.values.join(', ')}.`; } return ''; };

  /* ---------- malware scanner ---------- */
  function malwareTab(edit) {
    const on = edit ? U().w : !!S().malware;
    return `${learn('When the scanner is on, files that users upload to the tenant are scanned for malware first; large files take a little longer to upload. Try it: switch it on, then upload a text file that contains the standard EICAR antivirus test string as a package document. The upload is blocked.', 'docs')}
      <div class="is-form" id="cisMw"><div class="is-fr"><ui5-label show-colon>Malware Scan</ui5-label><div class="cis-mwv"><ui5-switch id="cisMwSw" ${on ? 'checked' : ''} ${edit ? '' : 'disabled'} accessible-name="Malware Scan"></ui5-switch><span>${on ? 'Enabled' : 'Disabled'}</span></div></div></div>
      <h4 class="cis-th">Files that are scanned</h4><ul class="cis-ul"><li>Documents that you upload to a package</li><li>Integration artifacts (integration flows, value mappings, script collections, API-based integration flows) and their resources</li><li>Integration packages</li><li>Keystore files: X.509 certificates, key pairs and keystores</li><li>Binary parameters created for the Partner Directory with the OData API</li></ul>
      <p class="muted small">Not scanned: JDBC drivers. Known hosts files and PGP public and secret keyrings are checked for their format when you upload them.</p>`;
  }
  const EICAR = 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE';
  const NOT_SCANNED = /JDBC Driver|PGP|Known Hosts|Import API|Policy Template|OpenAPI|Certificate to User|Simulation/i;
  // every upload dialog of Cloud Integration goes through form(): check its file fields before the dialog's own submit
  const form0 = window.form;
  window.form = function (cfg) {
    if (cfg && typeof cfg.onSubmit === 'function' && location.hash.startsWith('#/integration-suite')) {
      const fields = (cfg.steps || [{ fields: cfg.fields }]).flatMap(s => s.fields || []).filter(f => f.type === 'file');
      if (fields.length && !NOT_SCANNED.test(cfg.title || '')) {
        const fn = cfg.onSubmit;
        cfg = Object.assign({}, cfg, { onSubmit: (v, ...r) => {
          if (S().malware && IS.active('ci')) for (const f of fields) { const c = v[f.name]; if (c && String(c).includes(EICAR)) { emit('malware', { file: v[f.name + '__name'] || f.name, blocked: true }); return `Malware detected in ${v[f.name + '__name'] || 'the file'}. The upload was blocked by the malware scanner (Settings › Integrations › Malware Scanner).`; } }
          return fn(v, ...r); } });
      }
    }
    return form0(cfg);
  };

  /* ---------- design guidelines ---------- */
  const DGL = () => IS.DG || [];
  IS.dgActive = id => S().dg[id] !== false;
  function dgTab(edit) {
    const w = edit ? U().w : null; const act = g => edit ? w[g.id] !== false : IS.dgActive(g.id);
    const cats = [...new Set(DGL().map(g => g.cat))]; const n = DGL().filter(act).length;
    return `${learn('Each design guideline is a rule that integration developers can check their integration flows against (integration flow editor › Design Guidelines › Execute Guidelines). Activate the ones that fit your organization; the severity tells how strongly a guideline should be followed. Use Export and Import to give all your tenants the same settings. Besides the tenant administrator, an integration lead with the role WorkspaceDesignGuidelinesConfigure (in a custom role collection) can do this.', 'docs')}
      <div class="is-ctb"><h3>Design Guidelines (${n} of ${DGL().length} active)</h3><span class="grow"></span>${edit ? '' : B('Export', exportDg, 'Transparent', 'id="cisDgExport"') + B('Import', importDg, 'Transparent', `id="cisDgImport" ${isAdmin() ? '' : 'disabled'}`)}</div>
      <table class="is-tbl" id="cisDgTbl"><tr><th>Guideline</th><th>Severity</th><th>Activate</th></tr>${cats.map(c => `<tr class="cis-cat"><td colspan="3">${esc(c)}</td></tr>${DGL().filter(g => g.cat === c).map(g => `<tr data-dg="${g.id}"><td>${esc(g.name)}<div class="muted small">${esc(g.tip)}</div></td><td><ui5-tag design="${g.sev === 'High' ? 'Negative' : g.sev === 'Medium' ? 'Critical' : 'Information'}">${g.sev}</ui5-tag></td><td><ui5-switch class="cis-dg" data-id="${g.id}" ${act(g) ? 'checked' : ''} ${edit ? '' : 'disabled'} accessible-name="Activate"></ui5-switch></td></tr>`).join('')}`).join('')}</table>`;
  }
  function exportDg() {
    const data = JSON.stringify({ kind: 'DesignGuidelines', tenant: IS.st().tenant, exported: now(), guidelines: DGL().map(g => ({ id: g.id, name: g.name, active: IS.dgActive(g.id) })) }, null, 2);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'DesignGuidelines.json'; a.click(); emit('dg-export'); toast('Design guidelines exported');
  }
  function importDg() {
    form({ title: 'Import Design Guidelines', size: 'sm', intro: 'Select a file that you exported from another tenant. The status (active or not) of each design guideline is taken over.', fields: [{ name: 'f', label: 'File', type: 'file', accept: '.json', req: true }], submit: 'Import',
      onSubmit: v => { let o; try { o = JSON.parse(v.f); } catch (e) { return 'The file is not a design guidelines export.'; } if (!o || o.kind !== 'DesignGuidelines' || !Array.isArray(o.guidelines)) return 'The file is not a design guidelines export.';
        let n = 0; o.guidelines.forEach(g => { if (DGL().some(x => x.id === g.id)) { S().dg[g.id] = !!g.active; n++; } }); emit('dg-import', { n }); commit(`Status of ${n} design guidelines imported`); return undefined; } });
  }

  /* ---------- page ---------- */
  const TABS = [['profiles', 'Runtime Profiles'], ['system', 'System'], ['tags', 'Custom Tags'], ['malware', 'Malware Scanner'], ['dg', 'Design Guidelines']];
  const editable = t => ['profiles', 'tags', 'malware', 'dg'].includes(t);
  function startEdit(t) {
    const c = S(); const u = U(); u.edit = t;
    u.w = t === 'profiles' ? { def: IS.defaultProfile(), on: Object.fromEntries(PROFILES().map(p => [p.name, profOn(c, p)])) } : t === 'tags' ? c.tags.map(x => Object.assign({}, x, { values: (x.values || []).slice(), saved: true })) : t === 'malware' ? !!c.malware : Object.fromEntries(DGL().map(g => [g.id, IS.dgActive(g.id)]));
    emit('edit', { tab: t }); render();
  }
  function saveEdit() {
    const c = S(); const u = U(); const t = u.edit;
    if (t === 'profiles') { $$('.cis-on').forEach(s => { u.w.on[s.dataset.p] = s.checked; }); const r = $$('.cis-def').find(x => x.checked); if (r) u.w.def = r.value;
      const defOk = PROFILES().some(p => p.name === u.w.def && (p.fixed || u.w.on[p.name]));
      c.prof = { def: defOk ? u.w.def : 'Cloud Integration', on: Object.fromEntries(Object.entries(u.w.on).filter(([k]) => k !== 'Cloud Integration')) };
      emit('profiles', { def: c.prof.def, on: Object.keys(c.prof.on).filter(k => c.prof.on[k]) }); if (!defOk) toast('The default runtime profile was disabled: Cloud Integration is the default now'); }
    if (t === 'tags') { readTags(); const w = u.w; const names = w.map(x => x.name.toLowerCase());
      if (w.some(x => !x.name)) return toast('Enter a name for every tag');
      if (w.some(x => !/^[A-Za-z][A-Za-z0-9 _-]*$/.test(x.name))) return toast('A tag name starts with a letter and can contain letters, numbers, spaces, underscores and hyphens');
      if (names.some((x, i) => names.indexOf(x) !== i)) return toast('Tag names must be unique');
      c.tags = w.map(x => ({ name: x.name, mandatory: !!x.mandatory, values: x.values || [] })); emit('tags', { tags: c.tags.map(x => x.name) }); }
    if (t === 'malware') { const sw = $('#cisMwSw'); c.malware = !!(sw && sw.checked); emit('malware-setting', { on: c.malware }); }
    if (t === 'dg') { $$('.cis-dg').forEach(s => { c.dg[s.dataset.id] = s.checked; }); emit('dg', { active: DGL().filter(g => c.dg[g.id] !== false).map(g => g.id) }); }
    u.edit = null; u.w = null; commit('Settings saved');
  }
  IS.pages['settings/integrations'] = () => {
    if (!IS.active('ci')) return `<div class="is-pad">${illus('NoData', 'Cloud Integration is not active', 'These settings belong to Cloud Integration. Add the capability Build Integration Scenarios first (Home › Add Capabilities).')}</div>`;
    const u = U(); const t = TABS.some(x => x[0] === u.tab) ? u.tab : 'profiles'; const edit = u.edit === t; const adm = isAdmin();
    const acts = !editable(t) ? '' : edit ? B('Save', saveEdit, 'Emphasized', 'id="cisSave"') + B('Cancel', () => { u.edit = null; u.w = null; render(); }, 'Transparent', 'id="cisCancel"') : B('Edit', () => startEdit(t), 'Emphasized', `id="cisEdit" ${adm ? '' : 'disabled'}`);
    const body = t === 'profiles' ? profilesTab(edit) : t === 'system' ? systemTab() : t === 'tags' ? tagsTab(edit) : t === 'malware' ? malwareTab(edit) : dgTab(edit);
    const html = `<div class="is-page cis">${IS.objHead([['Settings', null], ['Integrations', null]], 'Integrations', 'settings', '', 'Settings of Cloud Integration for this tenant')}
      ${IS.tabBar(TABS, t, k => { if (u.edit) { toast('Save or cancel your changes first'); return; } u.tab = k; emit('tab', { tab: k }); render(); }, 'cisTabs')}
      <div class="is-card"><div class="is-ctb cis-acts"><h3>${esc(TABS.find(x => x[0] === t)[1])}</h3><span class="grow"></span>${acts}</div>${adm || !editable(t) ? '' : '<ui5-message-strip design="Information" hide-close-button id="cisNoAdmin">Only a tenant administrator (role collection PI_Administrator) can change these settings.</ui5-message-strip>'}${body}</div></div>`;
    return { title: 'Integrations', html, after: () => {
      $$('.cis-pname').forEach(a => a.addEventListener('click', () => capsDlg(PROFILES().find(p => p.name === a.dataset.p))));
      $$('#cisSysTbl tr[data-sys]').forEach(r => r.addEventListener('click', () => { u.selSys = r.dataset.sys; render(); }));
      if (edit && t === 'profiles') $$('.cis-on').forEach(s => s.addEventListener('change', () => { u.w.on[s.dataset.p] = s.checked; const r = $$('.cis-def').find(x => x.checked); if (r) u.w.def = r.value; if (!s.checked && u.w.def === s.dataset.p) u.w.def = 'Cloud Integration'; render(); }));
      if (edit && t === 'profiles') $$('.cis-def').forEach(r => r.addEventListener('change', () => { if (r.checked) u.w.def = r.value; }));
      if (edit && t === 'malware') { const sw = $('#cisMwSw'); if (sw) sw.addEventListener('change', () => { u.w = sw.checked; render(); }); }
      emit('open', { tab: t });
    } };
  };
})();
