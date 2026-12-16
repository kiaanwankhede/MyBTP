/* ABAP development for the practice system S4D, as on your own computer:
   #/s4/adt     Eclipse with ABAP Development Tools: Project Explorer (project S4D_100_developer_en, $TMP), File › New ›
                ABAP Class wizard (name, description, package, interfaces, transport), source editor with line numbers,
                Save (Ctrl+S), Activate (Ctrl+F3) with the Problems view, Run As › ABAP Application (Console) (F9) with
                the Console view (s4-abap.js runs the class).
   #/s4/vscode  VS Code with ABAP Development Tools for VS Code: Command Palette, Settings (UI) with the ADT MCP Server
                settings (Enabled, Port 2236, Token, Enable Edit File Tool For ABAP Objects, Access Restrictions with the
                allowlists destinations and packages-objectChanges), Reload, MCP: List Servers (Start Server), Output
                "MCP: ADT MCP Servers", notifications, Chat view with Configure Tools and the session target (Local).
   From SAP's tutorials (ISLM consumption tutorials, abap-dev-adt-mcp-server-tools) and SAP Help (ABAP Development Tools:
   Creating ABAP Classes, Running ABAP Applications; ADT for VS Code: Enabling ADT MCP Server). The list of ADT MCP tools
   besides abap_generators-list_generators and abap_creation-create_object is MyBTP's guess (GUESSES.md). */
'use strict';
(function () {
  const S4 = window.S4; if (!S4) return;
  const { I, emit } = S4;
  const X = () => S4.X();
  const PROJ = 'S4D_100_developer_en';
  const cls = () => X().classes;
  const A = () => { const a = X().adt; a.buf = a.buf || {}; a.open = a.open || []; a.console = a.console || []; a.problems = a.problems || []; return a; };

  /* ---------- Eclipse ADT ---------- */
  function newClass() {
    form({ title: 'New ABAP Class', size: 'md', steps: [
      { title: 'ABAP Class', fields: [{ name: 'proj', label: 'Project', value: PROJ }, { name: 'pkg', label: 'Package', value: '$TMP', req: true }, { name: 'name', label: 'Name', req: true, validate: v => !/^[ZY][A-Z0-9_]{1,29}$/i.test(v) ? 'Use the customer namespace: the name starts with Z or Y (up to 30 characters)' : cls()[v.toUpperCase()] ? `Class ${v.toUpperCase()} already exists` : '' }, { name: 'desc', label: 'Description', req: true },
        { name: 'lang', label: 'Original Language', value: 'EN' }, { name: 'sup', label: 'Superclass' }, { name: 'intf', label: 'Interfaces', hint: 'For a console application add if_oo_adt_classrun (you can also type the INTERFACES statement yourself).' }] },
      { title: 'Selection of Transport Request', html: v => /^\$/.test(String(v.pkg).toUpperCase()) ? `<p class="small">Package ${esc(String(v.pkg).toUpperCase())} is a local package: no transport request is needed.</p>` : `<p class="small">Objects of package ${esc(v.pkg)} are recorded in a transport request.</p>`, fields: [] }],
    submit: 'Finish', onSubmit: v => {
      const n = v.name.trim().toUpperCase(); const pkg = v.pkg.trim().toUpperCase(); if (!/^(\$TMP|[ZY]\w*)$/.test(pkg)) return 'Unknown package: use $TMP';
      const src = S4.abap.template(n, v.desc, /if_oo_adt_classrun/i.test(v.intf || ''));
      cls()[n] = { name: n, desc: v.desc, pkg, src, active: null, created: Date.now() }; const a = A(); if (!a.open.includes(n)) a.open.push(n); a.cur = n; delete a.buf[n]; save();
      emit('adt', { op: 'new-class', name: n, pkg }); render(); } });
  }
  const dirty = n => { const a = A(); return a.buf[n] != null && a.buf[n] !== (cls()[n] || {}).src; };
  function saveCls(n) { const c = cls()[n]; const a = A(); if (!c) return; if (a.buf[n] != null) { c.src = a.buf[n]; delete a.buf[n]; } c.inactive = c.src !== c.active; save(); emit('adt', { op: 'save', name: n }); }
  function activate(n) {
    const c = cls()[n]; if (!c) return; saveCls(n); const a = A();
    const errs = S4.abap.check(c.src); a.problems = errs.map(e => ({ cls: n, line: e.line || 1, msg: e.message }));
    if (errs.length) { a.bottom = 'problems'; save(); emit('adt', { op: 'activate', name: n, ok: false, errors: errs.length, first: errs[0].message }); toast(`${n}: ${plural(errs.length, 'syntax error')}. See the Problems view.`); render(); return false; }
    c.active = c.src; c.inactive = false; c.activated = Date.now(); save(); emit('adt', { op: 'activate', name: n, ok: true }); toast(`${n} activated`); render(); return true;
  }
  function runCls(n) {
    const c = cls()[n]; const a = A(); if (!c) return;
    if (dirty(n)) { toast('Save and activate the class first (Ctrl+S, Ctrl+F3)'); return; }
    if (!c.active || c.inactive) { toast(`${n} has an inactive version. Activate it first (Ctrl+F3).`); return; }
    const t0 = Date.now(); const r = S4.abap.run(c.active); const ms = Date.now() - t0;
    a.console = [`${n} [${PROJ}]  ${new Date().toLocaleTimeString()}`].concat(r.out);
    if (r.syntax) a.console.push(...r.syntax.map(e => `Syntax error in line ${e.line}: ${e.message}`));
    if (r.dump) a.console.push('', `ABAP runtime error ${r.dump.kind}${r.dump.cls ? `: exception ${r.dump.cls} was not caught` : ''}`, r.dump.text, '(details: transaction ST22)');
    a.bottom = 'console'; save();
    emit('abap-run', { name: n, ok: r.ok, out: r.out.join('\n').slice(0, 3000), dump: r.dump ? r.dump.cls || r.dump.kind : '', ms });
    render();
  }
  function closeTab(n) { const a = A(); a.open = a.open.filter(x => x !== n); if (a.cur === n) a.cur = a.open[a.open.length - 1] || null; save(); render(); }
  const hl = src => esc(src);
  function adtPage() {
    const a = A(); const list = Object.values(cls()).sort((p, q) => p.name.localeCompare(q.name)); const cur = a.cur && cls()[a.cur] ? cls()[a.cur] : null;
    emit('adt', { op: 'open' });
    const tree = `<div class="adt-tn">${I('folder-blank')} <b>${PROJ}</b> <span class="muted">[S4D, 100, ${esc(X().user)}, EN]</span></div>
      <div class="adt-tn l1">${I('folder-blank')} Favorite Packages</div><div class="adt-tn l2">${I('folder-blank')} $TMP - LOCAL OBJECTS (${esc(X().user)}) <ui5-icon name="add" interactive id="adtNewInPkg" title="New ABAP Class" data-cb="${cb(newClass)}"></ui5-icon></div>
      <div class="adt-tn l3">${I('folder-blank')} Source Code Library</div><div class="adt-tn l4">${I('folder-blank')} Classes (${list.length})</div>
      ${list.map(c => `<a class="adt-tn l5 ${cur === c ? 'on' : ''}" data-cls="${esc(c.name)}" data-cb="${cb(() => { if (!a.open.includes(c.name)) a.open.push(c.name); a.cur = c.name; save(); render(); })}">${I('syntax')} ${c.inactive || !c.active ? '<span class="adt-inact">*</span>' : ''}${esc(c.name.toLowerCase())} <span class="muted">${esc(c.desc || '')}</span></a>`).join('')}`;
    const tabs = a.open.filter(n => cls()[n]).map(n => `<span class="adt-tab ${a.cur === n ? 'on' : ''}" data-tab="${esc(n)}"><a data-cb="${cb(() => { a.cur = n; save(); render(); })}">${I('syntax')} ${dirty(n) ? '*' : ''}[S4D] ${esc(n)}</a><ui5-icon name="decline" interactive data-cb="${cb(() => closeTab(n))}"></ui5-icon></span>`).join('');
    const text = cur ? (a.buf[cur.name] != null ? a.buf[cur.name] : cur.src) : '';
    const lines = text.split('\n').length;
    const editor = cur ? `<div class="adt-edw"><pre class="adt-gut" id="adtGut">${Array.from({ length: lines }, (_, i) => i + 1).join('\n')}</pre><textarea id="adtSrc" class="adt-src" spellcheck="false" wrap="off">${hl(text)}</textarea></div>` : `<div class="adt-empty">${I('syntax')}<p>Create a class with <b>File › New › ABAP Class</b> or open one in the Project Explorer.</p><ui5-button id="adtNew2" icon="add" data-cb="${cb(newClass)}">New ABAP Class</ui5-button></div>`;
    const bt = a.bottom || 'problems';
    const probs = a.problems.length ? `<table class="adt-pt" id="adtProblems"><tr><th>Description</th><th>Resource</th><th>Line</th><th>Type</th></tr>${a.problems.map(p => `<tr><td>${I('error')} ${esc(p.msg)}</td><td>${esc(p.cls)}</td><td>${p.line}</td><td>ABAP Syntax Check Problem</td></tr>`).join('')}</table>` : '<p class="muted small" id="adtProblems">0 errors, 0 warnings</p>';
    const bottom = bt === 'console' ? `<pre class="adt-con" id="adtConsole">${esc(a.console.join('\n'))}</pre>` : probs;
    const menu = [['File', [{ label: 'New › ABAP Class', fn: newClass }, { label: 'Save (Ctrl+S)', fn: () => cur && (saveCls(cur.name), render()) }, { label: 'Close', fn: () => cur && closeTab(cur.name) }]], ['Edit', [{ label: 'Select All', fn: () => { const t = document.getElementById('adtSrc'); if (t) t.select(); } }]], ['Source', [{ label: 'Format (Shift+F1)', fn: () => toast('Pretty Printer: keeps your formatting in this practice system') }]], ['Run', [{ label: 'Run As › 1 ABAP Application (Console)  F9', fn: () => cur && runCls(cur.name) }]], ['Window', [{ label: 'Show View › Console', fn: () => { a.bottom = 'console'; render(); } }, { label: 'Show View › Problems', fn: () => { a.bottom = 'problems'; render(); } }]], ['Help', [{ label: 'ABAP Keyword Documentation (F1)', fn: () => toast('ABAP Keyword Documentation: help.sap.com › ABAP') }]]];
    return { full: true, cls: 's4-page', title: 'Eclipse ABAP Development Tools · S4D', html: `<div class="adt"><div class="adt-top"><span class="adt-title">ABAP - ${cur ? `[S4D] ${esc(cur.name)}` : PROJ} - Eclipse</span></div>
      <div class="adt-menu">${menu.map(([l, items], i) => `<button id="adtMenu${i}" data-cb="${cb(el => showMenu(el, items))}">${l}</button>`).join('')}</div>
      <div class="adt-tb"><button id="adtNew" title="New ABAP Class" data-cb="${cb(newClass)}">${I('add-document')}</button><button id="adtSave" title="Save (Ctrl+S)" ${cur ? '' : 'disabled'} data-cb="${cb(() => { saveCls(cur.name); render(); })}">${I('save')}</button><button id="adtActivate" title="Activate (Ctrl+F3)" ${cur ? '' : 'disabled'} data-cb="${cb(() => activate(cur.name))}">${I('activate')}</button><span class="adt-sep"></span><button id="adtRun" title="Run As › ABAP Application (Console) (F9)" ${cur ? '' : 'disabled'} data-cb="${cb(el => showMenu(el, [{ label: '1 ABAP Application (Console)  F9', fn: () => runCls(cur.name) }, { label: '2 ABAP Unit Test  Ctrl+Shift+F10', disabled: true, fn: () => { } }]))}">${I('media-play')} Run As</button></div>
      <div class="adt-main"><div class="adt-pe"><div class="adt-vh">Project Explorer</div>${tree}</div><div class="adt-ed"><div class="adt-tabs">${tabs}</div>${editor}</div></div>
      <div class="adt-bottom"><div class="adt-btabs"><a class="${bt === 'problems' ? 'on' : ''}" id="adtTabProblems" data-cb="${cb(() => { a.bottom = 'problems'; render(); })}">Problems</a><a class="${bt === 'console' ? 'on' : ''}" id="adtTabConsole" data-cb="${cb(() => { a.bottom = 'console'; render(); })}">Console</a></div><div class="adt-bb">${bottom}</div></div>
      <div class="adt-status"><span>${cur ? (cur.inactive || !cur.active ? 'Inactive' : 'Active') : ''}</span><span>Writable</span><span>Smart Insert</span><span>${esc(X().sid)} · ${esc(X().client)} · ${esc(X().user)}</span></div></div>`,
      after: () => {
        const ta = document.getElementById('adtSrc'); if (!ta || !cur) return; const gut = document.getElementById('adtGut');
        ta.addEventListener('input', () => { a.buf[cur.name] = ta.value; save(); gut.textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); const t = document.querySelector(`.adt-tab[data-tab="${cur.name}"] a`); if (t) t.innerHTML = `${I('syntax')} ${dirty(cur.name) ? '*' : ''}[S4D] ${esc(cur.name)}`; });
        ta.addEventListener('scroll', () => { gut.scrollTop = ta.scrollTop; });
        ta.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
        const kd = e => { if (!location.hash.startsWith('#/s4/adt')) { document.removeEventListener('keydown', kd); return; } if ((e.ctrlKey || e.metaKey) && e.key === 'F3') { e.preventDefault(); activate(cur.name); } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveCls(cur.name); render(); } else if (e.key === 'F9') { e.preventDefault(); runCls(cur.name); } };
        if (S4._adtKd) document.removeEventListener('keydown', S4._adtKd); S4._adtKd = kd; document.addEventListener('keydown', kd);
      } };
  }
  S4.pages.adt = adtPage;
  S4.adt = { newClass, saveCls, activate, runCls };

  /* ---------- VS Code with ADT and the ADT MCP Server ---------- */
  const DEST = 'S4D_100';
  const TOOLS = [['abap_generators-list_generators', 'Lists the generators of the system (RAP services, CDS entities)'], ['abap_creation-create_object', 'Creates a development object (class, interface, package, CDS view, …)'], ['abap_activation-activate_objects', 'Activates development objects'], ['abap_search-search_objects', 'Searches development objects by name and type'], ['abap_read-read_source', 'Reads the source code of an object'], ['abap_transport-create_request', 'Creates a transport request'], ['abap_generators-generate_rap_service', 'Generates a RAP business service from a table']];
  const V = () => { const v = X().vsc; v.set = Object.assign({ enabled: false, port: '2236', token: '', edit: false, restrict: false }, v.set || {}); v.allow = v.allow || { destinations: [], 'packages-objectChanges': [] }; v.ws = v.ws || [DEST]; v.tools = v.tools || Object.fromEntries(TOOLS.map(t => [t[0], true])); v.target = v.target || 'Cloud'; v.out = v.out || []; v.notes = v.notes || []; v.chat = v.chat || []; v.view = v.view || 'welcome'; return v; };
  const UI = { q: 'adt mcp', qp: null, qpQ: '' };
  const log = t => { const v = V(); v.out.push(`${new Date().toISOString().replace('T', ' ').slice(0, 23)} [info] ${t}`); if (v.out.length > 60) v.out.splice(0, v.out.length - 60); };
  function startSrv(why) {
    const v = V(); if (!v.set.enabled) { log('ADT MCP Server is disabled (Adt: Mcp Server: Enabled)'); return false; }
    if (!v.ws.includes(DEST)) { log(`ADT MCP Server not started: no destination in the workspace. Add ${DEST} with "ABAP: Add Destination as Folder to Workspace..."`); return false; }
    if (!v.set.token) { v.set.token = Array.from({ length: 32 }, () => '0123456789abcdef'[Math.random() * 16 | 0]).join(''); log('Token generated for the ADT MCP Server (Adt > Mcp Server: Token)'); }
    v.srv = 'running'; log(`Starting server ADT MCP Server (${why})`); log(`ADT MCP Server listening on http://127.0.0.1:${v.set.port}/mcp`); log(`Discovered ${TOOLS.length} tools`);
    v.notes.unshift(`ADT MCP Server is running on port ${v.set.port}.`); save(); emit('vsc', { op: 'server', state: 'running', port: v.set.port }); return true;
  }
  function reload() { const v = V(); v.reload = false; v.srv = 'stopped'; log('Window reloaded'); startSrv('reload'); save(); emit('vsc', { op: 'reload', enabled: v.set.enabled }); render(); }
  const COMMANDS = () => [
    ['Preferences: Open Settings (UI)', () => { V().view = 'settings'; save(); emit('vsc', { op: 'settings' }); render(); }],
    ['MCP: List Servers', () => { UI.qp = { kind: 'servers' }; render(); }],
    ['ABAP: Add Destination as Folder to Workspace...', () => { UI.qp = { kind: 'dest' }; render(); }],
    ['Developer: Reload Window', reload],
    ['View: Toggle Chat', () => { const v = V(); v.chatOpen = !v.chatOpen; save(); render(); }],
    ['Chat: New Chat', () => { V().chat = []; save(); render(); }],
    ['Output: Show Output Channels...', () => { V().panel = 'output'; save(); render(); }]];
  function quickPick() {
    const v = V(); const q = UI.qp; if (!q) return '';
    let items; let ph;
    if (q.kind === 'cmd') { ph = '>' + UI.qpQ; items = COMMANDS().filter(([l]) => l.toLowerCase().includes(UI.qpQ.replace(/^>/, '').trim().toLowerCase())).map(([l, fn]) => [l, '', () => { UI.qp = null; fn(); }]); }
    else if (q.kind === 'servers') { ph = 'Select an MCP server'; items = [[`ADT MCP Server`, v.srv === 'running' ? 'Running' : 'Stopped', () => { UI.qp = { kind: 'srvAct' }; emit('vsc', { op: 'list-servers', state: v.srv || 'stopped' }); render(); }]]; }
    else if (q.kind === 'srvAct') { ph = 'ADT MCP Server'; items = (v.srv === 'running' ? [['Stop Server', '', () => { v.srv = 'stopped'; log('Server stopped'); save(); emit('vsc', { op: 'server', state: 'stopped' }); UI.qp = null; render(); }], ['Restart Server', '', () => { v.srv = 'stopped'; startSrv('restart'); UI.qp = null; render(); }]] : [['Start Server', '', () => { const ok = startSrv('start'); UI.qp = null; if (!ok) toast('The ADT MCP Server could not start. See Output › MCP: ADT MCP Servers.'); render(); }]]).concat([['Show Output', '', () => { v.panel = 'output'; UI.qp = null; save(); render(); }]]); }
    else if (q.kind === 'dest') { ph = 'Select a destination'; items = [[DEST, `${X().sid}, client ${X().client}, ${X().user}`, () => { if (!v.ws.includes(DEST)) v.ws.push(DEST); UI.qp = null; save(); emit('vsc', { op: 'add-dest', dest: DEST }); render(); }]]; }
    else if (q.kind === 'target') { ph = 'Session target'; items = [['Local', 'Runs the agent in this VS Code window (can reach local MCP servers)', () => { v.target = 'Local'; UI.qp = null; save(); emit('vsc', { op: 'target', target: 'Local' }); render(); }], ['Cloud', 'Runs the agent in the cloud', () => { v.target = 'Cloud'; UI.qp = null; save(); emit('vsc', { op: 'target', target: 'Cloud' }); render(); }]]; }
    else if (q.kind === 'tools') { ph = 'Select tools that are available to chat'; const on = v.srv === 'running';
      return `<div class="vs-qp" id="vsQp"><div class="vs-qph">${ph}</div><div class="vs-qpi"><b>Built-In</b></div>${['editFiles', 'runInTerminal', 'fetch'].map(t => `<div class="vs-qpi l2"><input type="checkbox" checked disabled> ${t}</div>`).join('')}
        <div class="vs-qpi"><b>MCP Server: ADT MCP Server</b> ${on ? '' : '<span class="muted">(not running)</span>'}</div>${on ? TOOLS.map(([t]) => `<label class="vs-qpi l2" data-tool="${t}"><input type="checkbox" ${v.tools[t] ? 'checked' : ''} data-chg="${cb(el => { v.tools[t] = el.checked; save(); })}"> ${t}</label>`).join('') : ''}
        <div class="vs-qpf"><button id="vsToolsOk" data-cb="${cb(() => { UI.qp = null; emit('vsc', { op: 'tools', running: on, all: on && TOOLS.every(([t]) => v.tools[t]), n: TOOLS.filter(([t]) => v.tools[t]).length }); render(); })}">OK</button></div></div>`; }
    return `<div class="vs-qp" id="vsQp">${q.kind === 'cmd' ? `<input id="vsQpIn" value="${esc(ph)}" data-inp="${cb(el => { UI.qpQ = el.value.replace(/^>/, ''); const l = document.getElementById('vsQpList'); if (l) { render(); setTimeout(() => { const i = document.getElementById('vsQpIn'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); } })}" data-enter="${cb(() => { const f = (COMMANDS().filter(([l]) => l.toLowerCase().includes(UI.qpQ.trim().toLowerCase()))[0]); if (f) { UI.qp = null; f[1](); } })}">` : `<div class="vs-qph">${esc(ph)}</div>`}
      <div id="vsQpList">${items.map(([l, d, fn]) => `<a class="vs-qpi" data-qp="${esc(l)}" data-cb="${cb(fn)}">${esc(l)} <span class="muted">${esc(d)}</span></a>`).join('') || '<div class="vs-qpi muted">No matching commands</div>'}</div></div>`;
  }
  function settingsView() {
    const v = V(); const q = UI.q.toLowerCase().trim(); const match = s => !q || q.split(/\s+/).every(w => s.toLowerCase().includes(w));
    const row = (id, title, desc, ctl) => match(`adt mcp server ${title} ${desc}`) ? `<div class="vs-set" data-set="${id}"><div class="vs-st"><span class="muted">Adt › Mcp Server:</span> <b>${esc(title)}</b></div><div class="vs-sd">${esc(desc)}</div>${ctl}</div>` : '';
    const chk = (k, label, after) => `<label class="vs-chk"><input type="checkbox" id="vsSet-${k}" ${v.set[k] ? 'checked' : ''} data-chg="${cb(el => { v.set[k] = el.checked; if (k === 'enabled') { v.reload = true; if (!el.checked) { v.srv = 'stopped'; } } save(); emit('vsc', { op: 'set', key: k, value: el.checked }); if (after) after(); render(); })}"> ${esc(label)}</label>`;
    const allowRow = k => `<tr data-allow="${k}"><td>${esc(k)}</td><td>${esc((v.allow[k] || []).join(', '))}</td><td><ui5-icon name="edit" interactive id="vsAllowEdit-${k.replace(/[^a-z]/gi, '')}" title="Edit Item" data-cb="${cb(() => form({ title: `Edit Item: ${k}`, size: 'sm', fields: [{ name: 'val', label: 'Value', value: (v.allow[k] || []).join(', '), hint: 'Several values separated by commas' }], submit: 'OK', onSubmit: f => { v.allow[k] = String(f.val).split(/[\s,]+/).map(s => s.trim()).filter(Boolean); save(); emit('vsc', { op: 'allow', item: k, values: v.allow[k] }); render(); } }))}"></ui5-icon></td></tr>`;
    const rows = row('enabled', 'Enabled', 'Enable ADT MCP Server. Starts the built-in MCP server when a destination is active in the workspace.', chk('enabled', 'Enable ADT MCP Server.'))
      + row('port', 'Port', 'Port of the ADT MCP Server (0 to 65535). Change it if 2236 is in use on your machine.', `<input class="vs-in" id="vsSet-port" value="${esc(v.set.port)}" data-chg="${cb(el => { const p = +el.value; if (!(p >= 0 && p <= 65535)) { toast('Enter a port between 0 and 65535'); return; } v.set.port = String(p); v.reload = true; save(); emit('vsc', { op: 'set', key: 'port', value: v.set.port }); render(); })}">`)
      + row('token', 'Token', 'Token generated when the server starts; clients send it to access the ADT MCP Server.', `<input class="vs-in mono" id="vsSet-token" readonly value="${esc(v.set.token)}" placeholder="(generated when the server starts)">`)
      + row('edit', 'Enable Edit File Tool For ABAP Objects', 'Enable the Edit file tool for editing ABAP objects using the ADT MCP Server.', chk('edit', 'Enable the Edit file tool for editing ABAP objects using the ADT MCP Server.'))
      + row('restrict', 'Access Restrictions Enabled', 'Only destinations and packages in the allowlist can be changed by ADT MCP tools.', chk('restrict', 'Enable access restrictions (allowlist).'))
      + row('allow', 'Access Restrictions', 'Allowlist of the ADT MCP tools.', `<table class="vs-allow" id="vsAllow"><tr><th>Item</th><th>Value</th><th></th></tr>${allowRow('destinations')}${allowRow('packages-objectChanges')}</table>`);
    return `<div class="vs-settings"><input class="vs-search" id="vsSetSearch" placeholder="Search settings" value="${esc(UI.q)}" data-inp="${cb(el => { UI.q = el.value; })}" data-chg="${cb(el => { UI.q = el.value; emit('vsc', { op: 'search', q: el.value }); render(); })}" data-enter="${cb(el => { UI.q = el.value; emit('vsc', { op: 'search', q: el.value }); render(); })}">
      <div class="vs-tabs"><a class="on">User</a><a>Workspace</a></div><div class="vs-sh">Extensions › ABAP Development</div>${rows || '<p class="muted">No settings found</p>'}</div>`;
  }
  function agent(text) {
    const v = V(); const calls = []; let ans;
    const call = (tool, args, fn) => { if (!v.tools[tool]) { calls.push({ tool, args, err: 'Tool disabled in Configure Tools' }); return null; } try { const r = fn(); calls.push({ tool, args, res: r }); return r; } catch (e) { calls.push({ tool, args, err: e.message }); return null; } };
    const allow = (dest, pkg) => { if (!v.set.restrict) return; if (!(v.allow.destinations || []).includes(dest)) throw new Error(`Access denied: destination ${dest} is not in the allowlist "destinations"`); if (pkg && !(v.allow['packages-objectChanges'] || []).some(p => p.toUpperCase() === pkg.toUpperCase())) throw new Error(`Access denied: package ${pkg} is not in the allowlist "packages-objectChanges"`); };
    if (v.srv !== 'running') ans = 'I can\'t use the ABAP tools: the **ADT MCP Server** is not running. Enable it in the settings (Adt › Mcp Server: Enabled), reload VS Code, or start it with **MCP: List Servers**.';
    else if (v.target !== 'Local') ans = '**Error:** the MCP server "ADT MCP Server" (http://127.0.0.1:' + v.set.port + '/mcp) cannot be reached from this session. The ADT MCP Server runs locally in VS Code: choose **Copilot › Local** in the chat toolbar and try again.';
    else if (/generator/i.test(text)) { const r = call('abap_generators-list_generators', { destination: DEST }, () => { allow(DEST); return ['OData UI Service (RAP, managed, with draft)', 'OData Web API (RAP)', 'Custom Entity (CDS)', 'Business Configuration Maintenance Object', 'Behavior Definition from Database Table']; });
      ans = r ? `The system **${DEST}** offers these generators:\n${r.map(x => `- ${x}`).join('\n')}\n\nAsk me to generate one, for example "generate an OData UI service for table ZTRAVEL".` : `The tool call failed: ${calls[calls.length - 1].err}`; }
    else if (/(create|generate|new)\b.*\bclass\b/i.test(text)) {
      const nm = ((text.match(/\b([ZY][A-Z0-9_]{2,29})\b/i) || [])[1] || 'ZCL_MCP_HELLO').toUpperCase(); const pkg = ((text.match(/package\s+(\$?[A-Z0-9_]+)/i) || [])[1] || '$TMP').toUpperCase();
      const r = call('abap_creation-create_object', { destination: DEST, objectType: 'CLAS/OC', name: nm, package: pkg, description: 'Created with the ADT MCP Server' }, () => { allow(DEST, pkg); if (cls()[nm]) throw new Error(`Object ${nm} already exists`); const src = `CLASS ${nm.toLowerCase()} DEFINITION\n  PUBLIC\n  FINAL\n  CREATE PUBLIC .\n\n  PUBLIC SECTION.\n    INTERFACES if_oo_adt_classrun.\n  PROTECTED SECTION.\n  PRIVATE SECTION.\nENDCLASS.\n\n\n\nCLASS ${nm.toLowerCase()} IMPLEMENTATION.\n  METHOD if_oo_adt_classrun~main.\n    out->write( |Hello from { sy-uname }, created with the ADT MCP Server| ).\n  ENDMETHOD.\nENDCLASS.\n`; cls()[nm] = { name: nm, desc: 'Created with the ADT MCP Server', pkg, src, active: null, created: Date.now(), viaMcp: true }; return { uri: `/sap/bc/adt/oo/classes/${nm.toLowerCase()}` }; });
      const act = r && call('abap_activation-activate_objects', { destination: DEST, objects: [nm] }, () => { const c = cls()[nm]; const e = S4.abap.check(c.src); if (e.length) throw new Error(e[0].message); c.active = c.src; c.inactive = false; return { activated: [nm] }; });
      ans = r ? `Created class **${nm}** in package **${pkg}** on ${DEST}${act ? ' and activated it' : ''}. It implements IF_OO_ADT_CLASSRUN; run it with F9 in ADT.` : `I could not create the class: ${calls[calls.length - 1].err}`;
    }
    else if (/(tool|what can you)/i.test(text)) ans = `The ADT MCP Server gives me these tools:\n${TOOLS.filter(([t]) => v.tools[t]).map(([t, d]) => `- \`${t}\`: ${d}`).join('\n')}`;
    else ans = `I'm connected to **${DEST}** through the ADT MCP Server. Ask me to list the generators, to create a class (for example "create class ZCL_MCP_HELLO in package $TMP") or which tools I have.`;
    save(); emit('vsc', { op: 'chat', text, tools: calls.map(c => c.tool), ok: calls.every(c => !c.err), errs: calls.filter(c => c.err).map(c => c.err), target: v.target, running: v.srv === 'running' });
    return { ans, calls };
  }
  function vscPage() {
    const v = V(); emit('vsc', { op: 'open' });
    const chat = v.chatOpen !== false ? `<div class="vs-chat" id="vsChat"><div class="vs-ch"><b>CHAT</b><span class="grow"></span><button title="New Chat (Ctrl+N)" id="vsNewChat" data-cb="${cb(() => { v.chat = []; save(); render(); })}">${I('add')}</button></div>
      <div class="vs-cm" id="vsChatLog">${v.chat.map(m => `<div class="vs-msg ${m.role}">${m.role === 'user' ? `<b>You</b>` : '<b>GitHub Copilot</b>'}${(m.calls || []).map(c => `<div class="vs-tool ${c.err ? 'err' : ''}" data-call="${esc(c.tool)}">${I(c.err ? 'error' : 'wrench')} Ran <span class="mono">${esc(c.tool)}</span> - ADT MCP Server (MCP Server)${c.err ? `<div class="small">${esc(c.err)}</div>` : ''}</div>`).join('')}<div>${typeof md === 'function' ? md(m.text) : esc(m.text)}</div></div>`).join('') || '<p class="muted small">Ask Copilot. Agent mode uses tools from MCP servers.</p>'}</div>
      <div class="vs-ci"><textarea id="vsChatIn" rows="3" placeholder="Ask Copilot"></textarea><div class="vs-cbar"><button id="vsMode" title="Mode">Agent ▾</button><button id="vsTarget" title="Session target" data-cb="${cb(() => { UI.qp = { kind: 'target' }; render(); })}">${esc(v.target === 'Local' ? 'Local' : 'Copilot')} ▾</button><button id="vsTools" title="Configure Tools..." data-cb="${cb(() => { UI.qp = { kind: 'tools' }; render(); })}">${I('wrench')}</button><span class="grow"></span><button id="vsSend" title="Send" data-cb="${cb(() => { const t = document.getElementById('vsChatIn'); const q = t.value.trim(); if (!q) return; v.chat.push({ role: 'user', text: q }); const r = agent(q); v.chat.push({ role: 'assistant', text: r.ans, calls: r.calls }); save(); render(); })}">${I('paper-plane')}</button></div></div></div>` : '';
    const out = v.panel === 'output' ? `<div class="vs-panel"><div class="vs-ph"><b>OUTPUT</b><span class="grow"></span><select id="vsOutCh"><option>MCP: ADT MCP Servers</option><option>ABAP</option><option>Git</option></select><button title="Close" data-cb="${cb(() => { v.panel = ''; save(); render(); })}">${I('decline')}</button></div><pre id="vsOutput">${esc(v.out.join('\n'))}</pre></div>` : '';
    const main = v.view === 'settings' ? settingsView() : `<div class="vs-welcome"><h2>Visual Studio Code</h2><p>ABAP Development Tools for Visual Studio Code are installed. Destination <b>${DEST}</b> (${X().sid}, client ${X().client}, ${esc(X().user)}) ${v.ws.includes(DEST) ? 'is in the workspace' : 'is not in the workspace'}.</p><p>Open the Command Palette with <b>Ctrl+Shift+P</b>.</p></div>`;
    const html = `<div class="vs" id="vsRoot"><div class="vs-top"><span class="vs-title">${v.view === 'settings' ? 'Settings' : 'Welcome'} - ${v.ws.join(', ') || 'Untitled (Workspace)'} - Visual Studio Code</span><button class="vs-cp" id="vsPalette" data-cb="${cb(() => { UI.qp = { kind: 'cmd' }; UI.qpQ = ''; render(); setTimeout(() => { const i = document.getElementById('vsQpIn'); if (i) i.focus(); }, 30); })}">${I('search')} Command Palette (Ctrl+Shift+P)</button></div>
      <div class="vs-body"><div class="vs-act">${I('documents')}${I('search')}${I('syntax')}${I('settings')}</div><div class="vs-exp"><div class="vs-eh">EXPLORER</div>${v.ws.map(w => `<div class="vs-ws" data-ws="${esc(w)}">${I('slim-arrow-down')} ${esc(w)} <span class="muted small">${esc(X().sid)}</span><ui5-icon name="decline" interactive title="Remove Folder from Workspace" data-cb="${cb(() => { v.ws = v.ws.filter(z => z !== w); v.srv = 'stopped'; log(`Destination ${w} removed from the workspace: server stopped`); save(); render(); })}"></ui5-icon></div><div class="vs-ws l2">${I('folder-blank')} Local Objects ($TMP)</div>`).join('') || '<p class="muted small">No folder. ABAP: Add Destination as Folder to Workspace...</p>'}</div>
        <div class="vs-main">${quickPick()}${main}${out}</div>${chat}</div>
      <div class="vs-status"><span>${I('connected')} ${v.ws.includes(DEST) ? `${DEST}` : 'No destination'}</span><span class="grow"></span>${v.reload ? `<button id="vsReload" class="vs-reload" data-cb="${cb(reload)}">Reload Visual Studio Code</button>` : ''}<span id="vsSrvState">${v.srv === 'running' ? `ADT MCP Server: running (${esc(v.set.port)})` : 'ADT MCP Server: stopped'}</span><button id="vsBell" title="Notifications" data-cb="${cb(el => showMenu(el, (v.notes.length ? v.notes.slice(0, 5) : ['No new notifications']).map(t => ({ label: t, fn: () => { emit('vsc', { op: 'notes', text: t }); } }))))}">${I('bell')}${v.notes.length ? `<sup>${v.notes.length}</sup>` : ''}</button></div></div>`;
    return { full: true, cls: 's4-page', title: 'VS Code · ADT', html, after: () => {
      const kd = e => { if (!location.hash.startsWith('#/s4/vscode')) { document.removeEventListener('keydown', kd); return; } if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'P' || e.key === 'p')) { e.preventDefault(); UI.qp = { kind: 'cmd' }; UI.qpQ = ''; render(); setTimeout(() => { const i = document.getElementById('vsQpIn'); if (i) i.focus(); }, 30); } else if (e.key === 'Escape' && UI.qp) { UI.qp = null; render(); } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i')) { e.preventDefault(); v.chatOpen = true; save(); render(); } };
      if (S4._vsKd) document.removeEventListener('keydown', S4._vsKd); S4._vsKd = kd; document.addEventListener('keydown', kd);
      const ci = document.getElementById('vsChatIn'); if (ci) ci.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); document.getElementById('vsSend').click(); } });
    } };
  }
  S4.pages.vscode = vscPage;
  S4.vsc = { agent, reload, startSrv, TOOLS, DEST };
})();
