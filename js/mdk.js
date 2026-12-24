/* Mobile development kit with agentic AI in Business Application Studio (your "VS Code" in MyBTP), after SAP's
   tutorials cp-mobile-dev-kit-mcp-setup / -app / -enhance:
   - Extensions marketplace: SAP Mobile Development Kit Editor and Cline.
   - npm install -g @sap/mdk-mcp-server (the command mdk-mcp), cf login --sso.
   - Cline side view: "How will you use Cline?", API Configuration with the SAP AI Core provider (client id and
     secret, base URL, auth URL, resource group, orchestration mode, model from the RUNNING deployments), chat with
     tool approval, Manage MCP Servers (Settings › Configure MCP Servers = cline_mcp_settings.json, status dot,
     tools), Manage Cline Rules & Workflows (.clinerules/<name> in the workspace).
   - MDK: Open Mobile App Editor: SAP Mobile Services apps of the targeted Cloud Foundry space, Create App (name,
     ID, XSUAA, sample OData ESPM), destinations, Add App to Project (.service.metadata).
   - The agent: MDK MCP tools mdk-create, mdk-gen, mdk-manage (validate, deploy, QR code), mdk-docs. Answers are
     scripted for SAP's prompts; other prompts get a short MDK answer. Deployments go to S.mdk.apps[].versions, which
     the MDK client in #/mdk-client runs (mdk-client.js). Labels of Cline's SAP AI Core provider follow Cline's
     settings view (GUESSES: exact wording of the error texts). */
'use strict';
(function () {
  if (!window.BAS || !window.MDKG) return;
  const FS = BAS.fs; const HOME = '/home/user'; const WS = HOME + '/projects';
  const I = (n, c) => `<ui5-icon name="${n}"${c ? ` class="${c}"` : ''}></ui5-icon>`;
  const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const MD = () => { S.mdk = S.mdk || {}; S.mdk.apps = S.mdk.apps || []; S.mdk.device = S.mdk.device || {}; return S.mdk; };
  window.MDK = { MD };
  const EXT_MDK = 'SAP Mobile Development Kit Editor', EXT_CLINE = 'Cline';
  const hasExt = (sp, n) => (sp.ext || []).includes(n);
  const MCP_PKG = '@sap/mdk-mcp-server', MCP_VER = '0.9.4';
  const MCP_FILE = HOME + '/.cline/data/settings/cline_mcp_settings.json';
  const SCHEMAS = ['26.6', '26.3', '25.9', '25.6', '24.11', '24.7'];
  const TOOLS = [['mdk-create', 'Creates MDK projects or entity metadata using templates (CRUD, List Detail, Base).'], ['mdk-gen', 'Generates MDK artifacts including pages, actions, i18n files, and rule references.'],
    ['mdk-manage', 'Comprehensive MDK project management tool that handles build, deploy, validate, migrate, show QR code, and mobile app editor operations.'], ['mdk-docs', 'Unified tool for accessing MDK documentation including search, component schemas, property details, and examples.']];

  /* ---------- marketplace ---------- */
  if (BAS.MARKET) BAS.MARKET.push(
    { n: EXT_MDK, pub: 'SAP', d: 'Mobile development kit: MDK metadata editors, the Mobile App Editor (create or pick SAP Mobile Services apps, add them to a project) and deploy commands.', icon: 'iphone', dl: '45K' },
    { n: EXT_CLINE, pub: 'Cline Bot Inc.', d: 'Autonomous coding agent right in your IDE: creates and edits files, runs commands and uses MCP servers, with your permission every step of the way.', icon: 'ai', dl: '2.9M' });

  /* ---------- npm -g and the mdk-mcp command ---------- */
  const G = sp => (sp.npmG = sp.npmG || {});
  BAS.npmGlobal = (sp, t, a, io) => {
    const sub = a[0]; const names = a.slice(1).filter(x => !x.startsWith('-'));
    if (sub === 'ls' || sub === 'list') { io.out(`/usr/local/lib\n${Object.entries(G(sp)).map(([k, v]) => `├── ${k}@${v}`).join('\n')}${Object.keys(G(sp)).length ? '\n' : ''}└── npm@10.9.2`); return io.fin(); }
    if (sub === 'uninstall' || sub === 'rm') { names.forEach(n => delete G(sp)[n]); save(); io.out(`\nremoved ${names.length} package in 1s`); return io.fin(); }
    if (!['install', 'i', 'add'].includes(sub)) return false;
    if (!names.length) { io.err('npm error code EUSAGE\nnpm error Usage: npm install -g <package>'); return io.fin(false); }
    const out = [];
    for (const n0 of names) {
      let n = n0.replace(/(.)@[\^~]?[\d.]+$/, '$1');
      if (n === MCP_PKG + '@.') { if (!FS.isFile(sp, t.cwd + '/package.json') || !/mdk-mcp-server/.test(sp.fs[t.cwd + '/package.json'])) { io.err(`npm error code ENOENT\nnpm error path ${t.cwd}/package.json`); return io.fin(false); } n = MCP_PKG; }
      if (!/^(@[a-z0-9-]+\/)?[a-z0-9._-]+$/.test(n)) { io.err(`npm error code EINVALIDPACKAGENAME\nnpm error Invalid package name "${n0}"`); return io.fin(false); }
      const known = n === MCP_PKG ? MCP_VER : { '@sap/cds-dk': '9.4.0', '@sap/generator-fiori': '1.19.5', yo: '5.1.0', '@modelcontextprotocol/inspector': '0.17.2' }[n];
      if (!known) { io.err(`npm error code E404\nnpm error 404 Not Found - GET https://registry.npmjs.org/${n.replace('/', '%2f')} - Not found`); return io.fin(false); }
      G(sp)[n] = known; out.push(n === MCP_PKG ? 214 : 120);
      emit('npm-g', { pkg: n, ver: known });
    }
    save(); const k = out.reduce((s, x) => s + x, 0);
    return io.stream([`\nadded ${k} packages in ${Math.round(k / 25)}s\n\n${Math.round(k / 5)} packages are looking for funding\n  run \`npm fund\` for details`], () => io.fin());
  };
  BAS.extCmd = BAS.extCmd || {};
  BAS.extCmd['mdk-mcp'] = (sp, t, a, io) => {
    if (!G(sp)[MCP_PKG]) { io.errOut('bash: mdk-mcp: command not found'); return io.fin(false); }
    if (a.includes('--version') || a.includes('-v')) { io.out(MCP_VER); return io.fin(); }
    if (a.includes('--help') || a.includes('-h')) { io.out(`Usage: mdk-mcp [options]\n\nMCP server for SAP mobile development kit (stdio)\n\nOptions:\n  --schema-version <version>  MDK schema version: ${SCHEMAS.join(', ')} (default: 26.6)\n  -v, --version               output the version number\n  -h, --help                  display help for command`); return io.fin(); }
    const sv = a[a.indexOf('--schema-version') + 1]; if (a.includes('--schema-version') && !SCHEMAS.includes(sv)) { io.errOut(`error: unsupported schema version "${sv}". Supported: ${SCHEMAS.join(', ')}`); return io.fin(false); }
    io.out(`MDK MCP server ${MCP_VER} running on stdio (schema ${sv || '26.6'}).\nAn MCP client such as Cline starts this server by itself: register it in the client's MCP settings instead of running it here.`); return io.fin();
  };
  const onCf0 = BAS.onCf; BAS.onCf = sp => { if (onCf0) onCf0(sp); const c = sp.cf || {}; emit('cf-login', { user: c.user || '', org: c.org || '', space: c.space || '' }); };

  /* ---------- Cline state ---------- */
  const CL = sp => (sp.cline = sp.cline || { mode: '', prov: { p: 'cline' }, msgs: [], view: 'chat', auto: false, mcpOff: {} });
  const workspaceFolders = sp => FS.list(sp, WS).filter(([n, k]) => k === 'dir' && !n.startsWith('.')).map(([n]) => WS + '/' + n);
  const keyFrom = pv => AIC.keys().find(k => k.j.clientid === String(pv.cid || '').trim() && k.j.clientsecret === String(pv.csec || '').trim());
  const norm = u => String(u || '').trim().replace(/\/+$/, '').replace(/\/v2$/, '').replace(/\/oauth\/token$/, '');
  function provCheck(pv) {
    if (pv.p !== 'sap') return { err: pv.p === 'cline' ? 'Sign in to Cline or bring your own API key.' : `${PROVIDERS.find(x => x[0] === pv.p)[1]} cannot be reached from this practice dev space. Use the SAP AI Core provider.` };
    if (!pv.cid || !pv.csec || !pv.base || !pv.auth) return { err: 'Enter AI Core Client Id, Client Secret, Base URL and Auth URL.' };
    const k = keyFrom(pv); if (!k) return { err: '401 Unauthorized: Bad credentials (AI Core Client Id or Client Secret).' };
    if (norm(pv.auth) !== norm(k.j.url)) return { err: `Failed to get token from ${pv.auth}: 401 invalid_client. The Auth URL is the url of the service key (uaa).` };
    if (norm(pv.base) !== norm(k.j.serviceurls.AI_API_URL)) return { err: `Failed to fetch deployments from ${pv.base}: getaddrinfo ENOTFOUND. The Base URL is serviceurls.AI_API_URL of the service key.` };
    const rg = String(pv.rg || 'default').trim(); if (!(S.ai.rgs || []).some(g => g.id === rg)) return { err: `Resource group ${rg} not found.` };
    return { k, rg };
  }
  const cfgOf = id => (S.ai.configs || []).find(c => c.id === id);
  function modelsFor(pv) {
    const c0 = provCheck(pv); if (c0.err) return { err: c0.err, list: [] };
    const run = (S.ai.deployments || []).filter(d => (d.rg || 'default') === c0.rg && d.status === 'RUNNING').map(d => cfgOf(d.config)).filter(Boolean);
    if (pv.orch) { if (!run.some(c => c.scenario === 'orchestration')) return { err: `No RUNNING orchestration deployment in resource group ${c0.rg}.`, list: [] };
      return { list: ['anthropic--claude-4.6-sonnet', 'anthropic--claude-4.8-opus', 'anthropic--claude-4.5-sonnet', 'gpt-5.5', 'gpt-5.4', 'gemini-3.5-flash', 'mistralai--mistral-medium'] }; }
    const fm = run.filter(c => c.scenario === 'foundation-models').map(c => (c.params || {}).modelName).filter(n => n && !/embedding/.test(n));
    return { list: [...new Set(fm)], deployed: true };
  }
  const PROVIDERS = [['cline', 'Cline'], ['anthropic', 'Anthropic'], ['claude-code', 'Claude Code'], ['openrouter', 'OpenRouter'], ['bedrock', 'Amazon Bedrock'], ['vertex', 'GCP Vertex AI'], ['openai', 'OpenAI Compatible'], ['gemini', 'Google Gemini'], ['ollama', 'Ollama'], ['litellm', 'LiteLLM'], ['sap', 'SAP AI Core']];

  /* ---------- MCP settings file ---------- */
  function mcpServers(sp) {
    const txt = sp.fs[MCP_FILE]; if (txt == null) return { list: [] };
    let j; try { j = JSON.parse(txt); } catch (e) { return { list: [], err: `Invalid MCP settings format: ${e.message}` }; }
    const ms = (j && j.mcpServers) || {}; const off = CL(sp).mcpOff;
    return { list: Object.entries(ms).map(([name, c]) => { let err = '';
      const cmd = c && c.command; const args = (c && c.args) || [];
      if (c.type && !['stdio', 'sse', 'streamableHttp'].includes(c.type)) err = `Invalid transport type "${c.type}"`;
      else if (!cmd && !c.url) err = 'Missing command';
      else if (cmd === 'mdk-mcp' && !G(sp)[MCP_PKG]) err = 'spawn mdk-mcp ENOENT (is @sap/mdk-mcp-server installed globally?)';
      else if (cmd && cmd !== 'mdk-mcp' && !(cmd === 'npx' && args.includes(MCP_PKG))) err = `spawn ${cmd} ENOENT`;
      else if (args.includes('--schema-version') && !SCHEMAS.includes(args[args.indexOf('--schema-version') + 1])) err = `MCP error -32000: Connection closed (unsupported schema version ${args[args.indexOf('--schema-version') + 1]})`;
      const mdk = cmd === 'mdk-mcp' || args.includes(MCP_PKG);
      return { name, c, err, mdk, on: !off[name] && !(c && c.disabled), schema: args.includes('--schema-version') ? args[args.indexOf('--schema-version') + 1] : '26.6' }; }) };
  }
  const mdkServer = sp => mcpServers(sp).list.find(s => s.mdk && !s.err && s.on);
  function openMcpFile(sp) { if (sp.fs[MCP_FILE] == null) FS.write(sp, MCP_FILE, '{\n  "mcpServers": {\n    \n  }\n}\n'); BAS.openFile(sp, MCP_FILE); emit('cline-mcp-file', {}); }

  /* ---------- rules ---------- */
  const RULES = WS + '/.clinerules';
  const rules = sp => FS.isDir(sp, RULES) ? FS.list(sp, RULES).filter(([, k]) => k === 'file').map(([n]) => n) : [];

  /* ---------- Cline view ---------- */
  BAS.actMore = (BAS.actMore || []).concat([{ k: 'cline', icon: 'ai', t: 'Cline', show: sp => hasExt(sp, EXT_CLINE) }]);
  BAS.sideMore = BAS.sideMore || {};
  const head = (sp, title) => `<div class="bx-sh"><span>${title}</span><span class="grow"></span>${[['add', 'New Task', () => { CL(sp).msgs = []; CL(sp).view = 'chat'; CL(sp).task = null; save(); render(); }], ['it-host', 'MCP Servers', () => { CL(sp).view = 'mcp'; save(); render(); }], ['history', 'History', () => toast('No earlier tasks in this dev space.')], ['action-settings', 'Settings', () => { CL(sp).view = 'settings'; save(); render(); }]]
    .map(([ic, tt, fn]) => `<ui5-button design="Transparent" icon="${ic}" tooltip="${tt}" class="cl-h-${ic}" data-cb="${cb(fn)}"></ui5-button>`).join('')}</div>`;
  BAS.sideMore.cline = sp => {
    const c = CL(sp);
    if (!c.mode) return `<div class="bx-sh"><span>CLINE</span></div><div class="cl-wel"><div class="cl-bot">${I('ai')}</div><h3>How will you use Cline?</h3>
      <label class="cl-opt"><input type="radio" name="clMode" value="cline" checked> <b>Sign up with Cline</b><span>Use Cline's own account and free models</span></label>
      <label class="cl-opt"><input type="radio" name="clMode" value="byok"> <b>Bring my own API key</b><span>Use your own provider, for example SAP AI Core</span></label>
      <ui5-button design="Emphasized" id="clCont" data-cb="${cb(() => { const v = (document.querySelector('input[name=clMode]:checked') || {}).value; if (v !== 'byok') { infoDlg('Sign up with Cline', '<p>Signing up opens app.cline.bot, which this practice dev space cannot reach. Choose <b>Bring my own API key</b>.</p>', 'sm'); return; } c.mode = 'byok'; c.view = 'settings'; save(); render(); })}">Continue</ui5-button></div>`;
    if (c.view === 'settings') return head(sp, 'CLINE') + settingsView(sp);
    if (c.view === 'mcp') return head(sp, 'CLINE') + mcpView(sp);
    return head(sp, 'CLINE') + chatView(sp);
  };
  function settingsView(sp) {
    const c = CL(sp); const pv = c.prov; const ml = pv.p === 'sap' ? modelsFor(pv) : { list: [] };
    const fld = (id, label, val, type) => `<label class="cl-f"><span>${label}</span><input id="${id}" type="${type || 'text'}" value="${esc(val || '')}" autocomplete="off"></label>`;
    return `<div class="cl-set"><h4>API Configuration</h4>
      <label class="cl-f"><span>API Provider</span><select id="clProv">${PROVIDERS.map(([k, l]) => `<option value="${k}" ${pv.p === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${pv.p === 'sap' ? `${fld('clCid', 'AI Core Client Id', pv.cid)}${fld('clCsec', 'AI Core Client Secret', pv.csec, 'password')}${fld('clBase', 'AI Core Base URL', pv.base)}${fld('clAuth', 'AI Core Auth URL', pv.auth)}${fld('clRg', 'AI Core Resource Group', pv.rg || 'default')}
        <label class="cl-chk"><input type="checkbox" id="clOrch" ${pv.orch ? 'checked' : ''}> Orchestration Mode</label>
        <p class="cl-hint">The values come from the service key of your SAP AI Core instance: clientid, clientsecret, serviceurls.AI_API_URL and url. Without Orchestration Mode Cline uses the models deployed in the resource group (scenario foundation-models, status RUNNING).</p>
        <ui5-button id="clFetch" data-cb="${cb(() => { readSet(sp); save(); render(); })}">Refresh models</ui5-button>
        ${ml.err ? `<div class="cl-err">${esc(ml.err)}</div>` : `<label class="cl-f"><span>Model</span><select id="clModel">${ml.list.map(n => `<option ${pv.model === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${ml.list.length ? '' : '<div class="cl-err">No deployed model found. Deploy one in AI Launchpad (foundation-models) first.</div>'}`}`
        : pv.p === 'cline' ? '<p class="cl-hint">The Cline provider needs a Cline account (app.cline.bot).</p>' : fld('clKey', 'API Key', pv.key, 'password')}
      <ui5-button design="Emphasized" id="clDone" data-cb="${cb(() => { readSet(sp); const r = pv.p === 'sap' ? modelsFor(pv) : { err: provCheck(pv).err }; if (pv.p === 'sap' && !r.err && (!pv.model || !r.list.includes(pv.model))) pv.model = r.list[0] || ''; c.view = 'chat'; save(); if (!r.err && pv.model) emit('cline-provider', { p: pv.p, model: pv.model, orch: !!pv.orch, rg: pv.rg || 'default' }); render(); })}">Done</ui5-button></div>`;
  }
  function readSet(sp) {
    const pv = CL(sp).prov; const v = id => { const e = document.getElementById(id); return e ? e.value : undefined; };
    const p = v('clProv'); if (p) pv.p = p;
    [['clCid', 'cid'], ['clCsec', 'csec'], ['clBase', 'base'], ['clAuth', 'auth'], ['clRg', 'rg'], ['clKey', 'key'], ['clModel', 'model']].forEach(([id, k]) => { const x = v(id); if (x !== undefined) pv[k] = x.trim(); });
    const o = document.getElementById('clOrch'); if (o) pv.orch = o.checked;
  }
  document.addEventListener('change', e => { if (e.target && e.target.id === 'clProv') { const sp = curSp(); if (sp) { readSet(sp); save(); render(); } } });
  const curSp = () => { const m = /^#\/bas\/([^/?]+)/.exec(location.hash); return m && S.build && (S.build.devSpaces || []).find(x => x.id === decodeURIComponent(m[1])); };

  function mcpView(sp) {
    const c = CL(sp); const tab = c.mcpTab || 'installed'; const r = mcpServers(sp);
    const tabs = [['marketplace', 'Marketplace'], ['remote', 'Remote Servers'], ['installed', 'Installed']];
    const body = tab === 'marketplace' ? '<p class="cl-hint">The MCP marketplace (cline.bot) cannot be reached from this practice dev space. Install servers yourself and register them under Installed › Configure MCP Servers.</p>'
      : tab === 'remote' ? '<p class="cl-hint">Remote servers connect over SSE or streamable HTTP with a URL. The MDK MCP server is a local (stdio) server: use Installed.</p>'
      : `${r.err ? `<div class="cl-err">${esc(r.err)}</div>` : ''}${r.list.map(s => `<div class="cl-srv"><div class="cl-srvh"><span class="cl-dot ${s.err ? 'red' : s.on ? 'green' : 'grey'}"></span><b>${esc(s.name)}</b><span class="grow"></span>
          <label class="cl-sw" title="Enable or disable"><input type="checkbox" class="clSrvOn" data-n="${esc(s.name)}" ${s.on ? 'checked' : ''}><span></span></label></div>
          ${s.err ? `<div class="cl-err">${esc(s.err)}</div><ui5-button design="Transparent" icon="refresh" data-cb="${cb(() => { emit('cline-mcp', { name: s.name, ok: !mdkServer(sp) ? false : true }); render(); })}">Retry Connection</ui5-button>` : s.on ? `<div class="cl-tools">${(s.mdk ? TOOLS : []).map(([n, d]) => `<div><b>${n}</b><span>${esc(d)}</span></div>`).join('') || '<span class="small muted">No tools</span>'}</div><div class="small muted">Schema version ${esc(s.schema)}</div>` : ''}</div>`).join('') || '<p class="cl-hint">No MCP servers installed yet.</p>'}
        <ui5-button design="Emphasized" id="clCfgMcp" data-cb="${cb(() => openMcpFile(sp))}">Configure MCP Servers</ui5-button>`;
    if (tab === 'installed') r.list.forEach(s => { if (s.mdk && !s.err && s.on && !c._mcpSeen) { c._mcpSeen = true; emit('cline-mcp', { name: s.name, ok: true, schema: s.schema }); } });
    return `<div class="cl-mcp"><div class="cl-mcph"><b>MCP Servers</b><span class="grow"></span><ui5-button design="Transparent" data-cb="${cb(() => { c.view = 'chat'; save(); render(); })}">Done</ui5-button></div>
      <div class="cl-tabs">${tabs.map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" data-cb="${cb(() => { c.mcpTab = k; save(); render(); })}">${l}</a>`).join('')}</div>${body}</div>`;
  }
  document.addEventListener('change', e => { if (e.target && e.target.classList && e.target.classList.contains('clSrvOn')) { const sp = curSp(); if (!sp) return; CL(sp).mcpOff[e.target.dataset.n] = !e.target.checked; CL(sp)._mcpSeen = false; save(); render(); } });

  function mcpPop(sp, anchor) {
    const r = mcpServers(sp).list;
    const { d, close } = dialogShell('MCP Servers', 'sm'); d.classList.add('cl-dlg');
    d.innerHTML = `<div class="dlg-content">${r.length ? r.map(s => `<div class="cl-srvh"><span class="cl-dot ${s.err ? 'red' : s.on ? 'green' : 'grey'}"></span>${esc(s.name)}</div>`).join('') : '<p class="small">No MCP servers configured.</p>'}</div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="clMcpSet">Settings</ui5-button><ui5-button design="Transparent" id="clMcpX">Close</ui5-button></div>`;
    d.querySelector('#clMcpSet').addEventListener('click', () => { close(); CL(sp).view = 'mcp'; CL(sp).mcpTab = 'installed'; save(); render(); });
    d.querySelector('#clMcpX').addEventListener('click', close);
  }
  function rulesPop(sp) {
    const { d, close } = dialogShell('Cline Rules & Workflows', 'sm'); d.classList.add('cl-dlg');
    const draw = () => { const rs = rules(sp); d.innerHTML = `<div class="dlg-content"><div class="cl-tabs"><a class="on">Rules</a><a>Workflows</a></div><h5>Global Rules</h5><p class="small muted">No global rules.</p><h5>Workspace Rules</h5>
      ${rs.map(n => `<div class="cl-rule"><span>${esc(n)}</span><span class="grow"></span><a data-n="${esc(n)}" class="clRuleOpen">${I('edit')}</a></div>`).join('')}
      <div class="cl-newr"><input id="clRuleName" placeholder="New rule file..." autocomplete="off"><ui5-button design="Transparent" icon="add" id="clRuleAdd" tooltip="Create"></ui5-button></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="clRuleX">Close</ui5-button></div>`;
      d.querySelector('#clRuleX').addEventListener('click', close);
      d.querySelectorAll('.clRuleOpen').forEach(a => a.addEventListener('click', () => { close(); BAS.openFile(sp, RULES + '/' + a.dataset.n); }));
      d.querySelector('#clRuleAdd').addEventListener('click', () => { const n = d.querySelector('#clRuleName').value.trim(); if (!n) return; if (!/^[\w.-]+$/.test(n)) { toast('Use letters, digits, dots and dashes'); return; }
        const f = RULES + '/' + (/\.\w+$/.test(n) ? n : n + '.md'); if (!FS.isFile(sp, f)) FS.write(sp, f, ''); save(); emit('cline-rule', { name: f.split('/').pop() }); close(); BAS.refreshTree && BAS.refreshTree(sp); BAS.openFile(sp, f); }); };
    draw();
  }

  /* ---------- chat ---------- */
  function chatView(sp) {
    const c = CL(sp); const pv = c.prov; const ready = !provCheck(pv).err && pv.model;
    const msgs = c.msgs.map((m, i) => msgHtml(sp, m, i)).join(''); if (msgs) stay();
    return `<div class="cl-chat"><div class="cl-msgs" id="clMsgs">${msgs || `<div class="cl-empty"><div class="cl-bot">${I('ai')}</div><h3>What can I do for you?</h3><p class="small muted">Cline can create and edit files, run commands and use MCP servers, asking you before each step.</p></div>`}</div>
      <div class="cl-in"><textarea id="clIn" rows="3" placeholder="Type your task here..."></textarea>
        <div class="cl-bar"><a class="cl-lnk" id="clMcpBtn" title="Manage MCP Servers" data-cb="${cb(() => mcpPop(sp))}">${I('it-host')}</a><a class="cl-lnk" id="clRulesBtn" title="Manage Cline Rules & Workflows" data-cb="${cb(() => rulesPop(sp))}">${I('document-text')}</a>
          <label class="cl-auto" title="Auto-approve MCP tools"><input type="checkbox" id="clAuto" ${c.auto ? 'checked' : ''}> Auto-approve</label><span class="grow"></span>
          <a class="cl-model" data-cb="${cb(() => { c.view = 'settings'; save(); render(); })}">${ready ? `sap-ai-core:${esc(pv.model)}` : 'No model'}</a><ui5-button design="Emphasized" icon="paper-plane" id="clSend" tooltip="Send" data-cb="${cb(() => send(sp))}"></ui5-button></div></div></div>`;
  }
  document.addEventListener('keydown', e => { if (e.target && e.target.id === 'clIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const sp = curSp(); if (sp) send(sp); } });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'clAuto') { const sp = curSp(); if (sp) { CL(sp).auto = e.target.checked; save(); } } });
  const md = s => esc(s).replace(/```(\w*)\n([\s\S]*?)```/g, (x, l, code) => `<pre class="cl-code">${code}</pre>`).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  function msgHtml(sp, m, i) {
    if (m.r === 'user') return `<div class="cl-m cl-u">${esc(m.text)}</div>`;
    if (m.r === 'think') return `<div class="cl-m cl-th">${I('lightbulb')} <i>${esc(m.text)}</i></div>`;
    if (m.r === 'err') return `<div class="cl-m cl-e">${I('error')} <b>API Request Failed</b><div>${esc(m.text)}</div></div>`;
    if (m.r === 'tool') return `<div class="cl-m cl-tool"><div>${I('it-host')} Cline wants to use a tool on the <code>${esc(m.server)}</code> MCP server:</div><div class="cl-tn"><b>${esc(m.tool)}</b></div><pre class="cl-code">${esc(JSON.stringify(m.args, null, 2))}</pre>
      ${m.st === 'ask' ? `<div class="cl-ap"><ui5-button design="Emphasized" class="clApprove" data-cb="${cb(() => approve(sp, i, true))}">Approve</ui5-button><ui5-button class="clReject" data-cb="${cb(() => approve(sp, i, false))}">Reject</ui5-button></div>` : m.st === 'rej' ? '<div class="small muted">Rejected</div>' : ''}
      ${m.out ? `<details class="cl-out" ${m.open ? 'open' : ''}><summary>Response</summary><pre class="cl-code">${esc(m.out)}</pre></details>` : ''}${m.qr ? `<div class="cl-qr">${m.qr}</div>` : ''}</div>`;
    if (m.r === 'done') return `<div class="cl-m cl-done"><div class="cl-dh">${I('accept')} Task Completed</div>${MDK.link(md(m.text))}</div>`;
    return `<div class="cl-m cl-a">${md(m.text)}</div>`;
  }
  // every redraw of the page builds the chat anew: stay at the last message, or where the person has scrolled to
  let clPos = null;
  document.addEventListener('scroll', e => { const el = e.target; if (el && el.id === 'clMsgs') clPos = el.scrollHeight - el.scrollTop - el.clientHeight < 8 ? null : el.scrollTop; }, true);
  const stay = () => { clearTimeout(stay.t); stay.t = setTimeout(() => { const el = document.getElementById('clMsgs'); if (el) el.scrollTop = clPos === null ? el.scrollHeight : clPos; }, 0); };
  const push = (sp, m) => { CL(sp).msgs.push(m); clPos = null; save(); render(); };
  function send(sp) {
    const el = document.getElementById('clIn'); const text = el ? el.value.trim() : ''; if (!text) return;
    const c = CL(sp); if (c.task && c.msgs.some(m => m.r === 'tool' && m.st === 'ask')) { toast('Approve or reject the pending tool first'); return; }
    push(sp, { r: 'user', text });
    const pc = provCheck(c.prov); if (pc.err || !c.prov.model) { push(sp, { r: 'err', text: pc.err || 'Select a model in the API Configuration.' }); return; }
    // the request goes to SAP AI Core: a real token call and the model chosen in the settings
    const k = pc.k; AIC.request({ method: 'POST', url: k.j.url + '/oauth/token?grant_type=client_credentials', headers: { authorization: 'Basic ' + btoa(k.j.clientid + ':' + k.j.clientsecret) }, via: 'cline' });
    emit('cline-chat', { model: c.prov.model, orch: !!c.prov.orch, text: text.slice(0, 300) });
    plan(sp, text);
  }

  /* ---------- the agent ---------- */
  const projOf = sp => { // folder with .service.metadata (newest), for generation
    const fs = workspaceFolders(sp).filter(f => FS.isFile(sp, f + '/.service.metadata'));
    return fs.sort((a, b) => ((sp.fsT || {})[b] || 0) - ((sp.fsT || {})[a] || 0))[0] || fs[0] || null; };
  const mdkRoot = sp => { const r = workspaceFolders(sp).filter(f => FS.isFile(sp, f + '/Application.app')); return r[r.length - 1] || null; };
  const svcMeta = (sp, f) => { try { return JSON.parse(sp.fs[f + '/.service.metadata']).mobile; } catch (e) { return null; } };
  const entsFrom = text => { const t = text.toLowerCase(); const out = [];
    if (/customer/.test(t)) out.push('Customers'); if (/product/.test(t)) out.push('Products'); if (/sales ?order|order header|orders?\b/.test(t)) out.push('SalesOrderHeaders'); if (/items?\b/.test(t)) out.push('SalesOrderItems');
    return out.length ? out : Object.keys(MDKG.ENT); };
  const INTENTS = [
    ['explain', t => /explain/i.test(t) && /actionResults/.test(t)], ['media', t => /upload|media|file size|2 ?mb/i.test(t) && /(suggest|how|limit|documentation)/i.test(t)], ['offline', t => /how does .*offline|offline app work/i.test(t)],
    ['caption', t => /caption/i.test(t) && /(total|count|number)/i.test(t)], ['enhance', t => /bottom ?bar|bottom navigation/i.test(t)],
    ['create', t => /(generate|create|build)\b.*\b(mdk|project|app)/i.test(t)], ['deploy', t => /deploy|qr/i.test(t)], ['validate', t => /validate/i.test(t)],
  ];
  function plan(sp, text) {
    const c = CL(sp); const it = (INTENTS.find(([, f]) => f(text)) || ['other'])[0];
    const srv = mdkServer(sp); const needsSrv = ['create', 'deploy', 'validate', 'enhance', 'caption', 'media'].includes(it);
    c.task = { it, text, steps: [], i: 0 };
    setTimeout(() => {
      push(sp, { r: 'think', text: it === 'other' ? 'Answering from what I know about MDK.' : needsSrv ? `The MDK MCP server${srv ? '' : ' (not connected)'} has the right tool for this.` : 'Looking at the code in the context of an MDK project.' });
      if (needsSrv && !srv) { push(sp, { r: 'done', text: 'I could not reach the MDK MCP server: it is not configured, not connected or switched off. Register it in **Manage MCP Servers › Settings › Configure MCP Servers** (command `mdk-mcp`, installed with `npm install -g @sap/mdk-mcp-server`) and check that it shows a green dot.' }); c.task = null; save(); render(); return; }
      c.task.steps = steps(sp, it, text); next(sp);
    }, 500);
  }
  function next(sp) {
    const c = CL(sp); const t = c.task; if (!t) return;
    const st = t.steps[t.i]; if (!st) { c.task = null; save(); render(); return; }
    if (st.tool) { const m = { r: 'tool', server: (mdkServer(sp) || {}).name || 'mdk-mcp', tool: st.tool, args: st.args, st: c.auto ? 'ok' : 'ask' }; push(sp, m); if (c.auto) approve(sp, c.msgs.length - 1, true); return; }
    push(sp, { r: st.done ? 'done' : 'text', text: typeof st.text === 'function' ? st.text() : st.text }); t.i++; setTimeout(() => next(sp), 250);
  }
  function approve(sp, idx, yes) {
    const c = CL(sp); const t = c.task; const m = c.msgs[idx]; if (!t || !m) return;
    if (!yes) { m.st = 'rej'; push(sp, { r: 'done', text: 'You rejected the tool call, so nothing was changed. Tell me what to do differently.' }); c.task = null; save(); render(); return; }
    m.st = 'ok'; const st = t.steps[t.i]; let r;
    try { r = st.run(); } catch (e) { r = { out: 'Error: ' + e.message, fail: true }; }
    m.out = r.out; m.qr = r.qr; m.open = !!r.fail; emit('cline-tool', { tool: st.tool, op: st.args.operation || st.args.templateType || '', ok: !r.fail, intent: t.it });
    BAS.refreshTree && BAS.refreshTree(sp);
    if (r.fail) { push(sp, { r: 'done', text: r.why || 'The tool reported an error (see the response above). Fix it and ask me again.' }); c.task = null; save(); render(); return; }
    t.i++; save(); render(); setTimeout(() => next(sp), 300);
  }

  /* tools */
  const filesUnder = (sp, root) => Object.keys(sp.fs).filter(f => f.startsWith(root + '/') && !/\/(\.build|node_modules|\.git)\//.test(f) && !/\/\.service\.metadata$/.test(f));
  function validate(sp, root) {
    const errs = []; filesUnder(sp, root).forEach(f => { if (/\.(page|action|app|service|global|json)$/.test(f)) { try { JSON.parse(sp.fs[f]); } catch (e) { errs.push(`${f.slice(root.length + 1)}: ${e.message}`); } } });
    const P0 = root.split('/').pop();
    filesUnder(sp, root).forEach(f => { const s = String(sp.fs[f]); (s.match(new RegExp(`/${P0}/[\\w/.-]+\\.(page|action|js|service|global|less|properties)`, 'g')) || []).forEach(ref => { if (!FS.isFile(sp, root + ref.slice(P0.length + 1))) errs.push(`${f.slice(root.length + 1)}: reference ${ref} not found`); }); });
    return [...new Set(errs)];
  }
  const qrSvg = seed => { let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const n = 25; let r = '';
    const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#000"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#000"/>`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue; h = (h * 1103515245 + 12345) >>> 0; if (h & 0x10000) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="#000"/>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 29 29" width="180" height="180" shape-rendering="crispEdges"><rect x="-2" y="-2" width="29" height="29" fill="#fff"/>${fin(0, 0)}${fin(n - 7, 0)}${fin(0, n - 7)}${r}</svg>`; };
  function deploy(sp, root, qr) {
    const errs = validate(sp, root); if (errs.length) return { out: `Validation failed (${errs.length}):\n${errs.join('\n')}`, fail: true, why: 'The project has errors, so I did not deploy it. Fix them (or ask me to) and deploy again.' };
    const meta = svcMeta(sp, root) || (() => { try { return JSON.parse(sp.fs[root + '/.project.json']).MobileService; } catch (e) { return null; } })();
    const appId = meta && (meta.appId || meta.AppId); const app = MD().apps.find(a => a.appId === appId);
    if (!app) return { out: `Error: SAP Mobile Services app ${appId || '(none)'} not found. Create it with MDK: Open Mobile App Editor.`, fail: true };
    const cf = sp.cf || {}; if (!cf.user) return { out: 'Error: Not logged in to Cloud Foundry. Run cf login -a <API endpoint> --sso in the terminal.', fail: true, why: 'Deploying needs your Cloud Foundry login. Log in with `cf login --sso` and ask me again.' };
    if (cf.org !== app.org || cf.space !== app.space) return { out: `Error: the app ${app.appId} is in ${app.org} / ${app.space}, but the CLI targets ${cf.org || '-'} / ${cf.space || '-'}.`, fail: true };
    const files = {}; filesUnder(sp, root).forEach(f => { files[f.slice(root.length + 1)] = sp.fs[f]; });
    const n = app.versions.length + 1; app.versions.push({ n, at: now(), files, proj: root.split('/').pop() });
    const svg = qrSvg(app.appId + ':' + app.id); if (qr) FS.write(sp, root + '/.build/qrcode.svg', svg);
    emit('mdk-deploy', { appId: app.appId, ver: n, qr: !!qr, layout: /BottomNavigation/.test(files['Pages/Main.page'] || '') ? 'bottom' : 'list', caption: /ListCaption\.js/.test(files['Pages/SalesOrderHeaders/SalesOrderHeaders_List.page'] || '') });
    save();
    return { out: `Validating project... OK\nBundling ${Object.keys(files).length} metadata files... bundle.js (${Math.round(JSON.stringify(files).length / 1024)} KB)\nDeploying to SAP Mobile Services app ${app.appId} (${app.org} / ${app.space})... OK\nRevision ${n} deployed.${qr ? '\nOnboarding QR code saved to .build/qrcode.svg' : ''}`, qr: qr ? svg : '' };
  }
  function steps(sp, it, text) {
    const root = mdkRoot(sp); const P0 = root && root.split('/').pop();
    const needRoot = () => ({ text: 'I could not find an MDK project in your workspace (a folder with Application.app). Generate one first.', done: true });
    if (it === 'create') {
      const f = projOf(sp); const offline = !/online/i.test(text) || /offline/i.test(text); const ents = entsFrom(text);
      if (!f) return [{ tool: 'mdk-manage', args: { operation: 'mobile-app-editor', folderRootPath: WS }, run: () => ({ out: 'Error: no .service.metadata file found in the workspace. Open the Mobile App Editor (MDK: Open Mobile App Editor), create or select an SAP Mobile Services app and choose "Add App to Project".', fail: true, why: 'The project needs the SAP Mobile Services app and its OData metadata first: run **MDK: Open Mobile App Editor** from the Command Palette, create the app with the ESPM sample and add it to your folder. Then ask me again.' }) }];
      const meta = svcMeta(sp, f) || {}; const P1 = f.split('/').pop();
      return [{ tool: 'mdk-create', args: { folderRootPath: f, templateType: 'crud', offline, oDataEntitySets: ents, schemaVersion: (mdkServer(sp) || {}).schema || '26.6' },
        run: () => { if (FS.isFile(sp, f + '/Application.app')) return { out: `Error: ${f} already contains an MDK project (Application.app).`, fail: true };
          const files = MDKG.create(P1, { appId: meta.appId, dest: meta.dest, org: meta.org, space: meta.space }, ents, offline); Object.entries(files).forEach(([p, x]) => FS.write(sp, f + '/' + p, x));
          sp.ui.open[f] = true; save(); emit('mdk-create', { folder: P1, offline, ents, n: Object.keys(files).length });
          return { out: `Created ${Object.keys(files).length} files in ${f}:\n${Object.keys(files).filter(x => /\.(page|app)$/.test(x)).join('\n')}\n...` }; } },
        { text: `I generated the ${offline ? 'offline' : 'online'} MDK project **${P1}** with the CRUD template for ${ents.map(e => MDKG.ENT[e].title).join(', ')}. ${offline ? 'The app initializes an offline store at launch (InitializeOffline.action), so creates, updates and deletes are saved locally and uploaded with Sync Changes.' : ''} Next: ask me to deploy it and show the onboarding QR code.`, done: true }];
    }
    if (it === 'deploy' || it === 'validate') {
      if (!root) return [needRoot()];
      if (it === 'validate') return [{ tool: 'mdk-manage', args: { operation: 'validate', folderRootPath: root }, run: () => { const e = validate(sp, root); return e.length ? { out: e.join('\n'), fail: true } : { out: 'Validation succeeded: no errors found.' }; } }, { text: 'The project is valid.', done: true }];
      const qr = /qr/i.test(text);
      return [{ tool: 'mdk-manage', args: { operation: 'deploy', folderRootPath: root, showQrCode: qr }, run: () => deploy(sp, root, qr) },
        { text: () => qr ? 'Deployed. Scan the QR code above with the **SAP Mobile Services Client** (in MyBTP: the MDK client, link below) to onboard. It is also in `.build/qrcode.svg`.\n\nOpen the client: <MDKCLIENT>' : 'Deployed to SAP Mobile Services. On the device use **Check for Updates** in the user menu to get the new revision.', done: true }];
    }
    if (it === 'enhance') {
      if (!root) return [needRoot()];
      const ents = MDKG.ENT; const have = Object.keys(ents).filter(e => FS.isFile(sp, `${root}/Pages/${e}/${e}_List.page`));
      return [{ tool: 'mdk-docs', args: { operation: 'component', component: 'BottomNavigation' }, run: () => ({ out: 'BottomNavigation (Control.Type.BottomNavigation): a page-level control with Items; each item has Caption, Image (sap-icon:// or a resource) and PageToOpen. Only one per page; it must be the only control of the page.' }) },
        { tool: 'mdk-gen', args: { operation: 'page', folderRootPath: root, pages: ['Pages/Main.page', 'Pages/SalesOrderHeaders/SalesOrderHeaders_List.page'], styles: true },
          run: () => { FS.write(sp, root + '/Pages/Main.page', MDKG.bottomNav(P0, have));
            const um = root + '/Actions/Application/UserMenuPopover.action'; try { const j = JSON.parse(sp.fs[um]); j.PopoverItems = j.PopoverItems.filter(x => !/Sync/i.test(x.Title)); FS.write(sp, um, JSON.stringify(j, null, '\t')); } catch (e) { /* hand-edited */ }
            if (have.includes('SalesOrderHeaders')) { FS.write(sp, root + '/Pages/SalesOrderHeaders/SalesOrderHeaders_List.page', MDKG.soList(P0, FS.isFile(sp, root + '/Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js'))); FS.write(sp, root + '/Rules/SalesOrderHeaders/StatusStyle.js', MDKG.statusRule());
              const less = root + '/Styles/Styles.less'; if (!/StatusNew/.test(sp.fs[less] || '')) FS.write(sp, less, (sp.fs[less] || '') + MDKG.statusLess); }
            emit('mdk-gen', { what: 'enhance' }); return { out: 'Updated Pages/Main.page (BottomNavigation with icons, no section header, no caption)\nUpdated Actions/Application/UserMenuPopover.action (Sync Changes removed)\nRegenerated Pages/SalesOrderHeaders/SalesOrderHeaders_List.page (order ID, customer name, price with currency, styled status, DT date)\nCreated Rules/SalesOrderHeaders/StatusStyle.js\nUpdated Styles/Styles.less' }; } },
        { tool: 'mdk-manage', args: { operation: 'validate', folderRootPath: root }, run: () => { const e = validate(sp, root); return e.length ? { out: e.join('\n'), fail: true } : { out: 'Validation succeeded: no errors found.' }; } },
        { tool: 'mdk-manage', args: { operation: 'deploy', folderRootPath: root }, run: () => deploy(sp, root, false) },
        { text: 'Done: the main page is now a bottom navigation with an icon per entity set (no section header, page caption or Sync option), and the sales order list shows the order ID, the customer name, the price with its currency, a colored status (style classes StatusNew, StatusInProcess, StatusCompleted, StatusCancelled) and the creation date with the DT formatter. The project is validated and deployed: use **Check for Updates** on the device.', done: true }];
    }
    if (it === 'caption') {
      if (!root) return [needRoot()];
      const lp = root + '/Pages/SalesOrderHeaders/SalesOrderHeaders_List.page';
      return [{ tool: 'mdk-docs', args: { operation: 'search', query: 'clientAPI count entity set' }, run: () => ({ out: 'IClientAPI.count(serviceName, entitySet, queryOptions): Promise<number> — counts the entities of an entity set (offline: in the offline store).' }) },
        { tool: 'mdk-gen', args: { operation: 'rule', folderRootPath: root, rule: 'Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js', bindTo: 'Pages/SalesOrderHeaders/SalesOrderHeaders_List.page#Caption' },
          run: () => { if (!FS.isFile(sp, lp)) return { out: `Error: ${lp} not found`, fail: true };
            FS.write(sp, root + '/Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js', MDKG.captionRule(P0));
            const j = JSON.parse(sp.fs[lp]); j.Caption = `/${P0}/Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js`; FS.write(sp, lp, JSON.stringify(j, null, '\t')); emit('mdk-gen', { what: 'caption' });
            return { out: 'Created Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js\nUpdated Caption of Pages/SalesOrderHeaders/SalesOrderHeaders_List.page' }; } },
        { tool: 'mdk-manage', args: { operation: 'validate', folderRootPath: root }, run: () => { const e = validate(sp, root); return e.length ? { out: e.join('\n'), fail: true } : { out: 'Validation succeeded: no errors found.' }; } },
        { tool: 'mdk-manage', args: { operation: 'deploy', folderRootPath: root }, run: () => deploy(sp, root, false) },
        { text: 'The caption is now bound to the rule `SalesOrderHeaders_ListCaption.js`: it calls `clientAPI.count()` on the SalesOrderHeaders entity set and returns `Sales Orders (<count>)`. Open the page with the text editor to see the binding. Deployed: check for updates on the device.', done: true }];
    }
    if (it === 'media') {
      const readme = (root || WS) + '/README-attachment-size.md';
      return [{ tool: 'mdk-docs', args: { operation: 'search', query: 'FormCell Attachment file size limit upload media' }, run: () => ({ out: 'Control.Type.FormCell.Attachment: AttachmentActionType (AddPhoto, TakePhoto, SelectFile), AllowedFileTypes, OnValueChange. The value is a list of attachment entries with content and contentType; check their size in a rule.\nAction.Type.ODataService.UploadMedia / CreateMedia upload media entities.' }) },
        { text: () => { FS.write(sp, readme, `# Limit the size of uploaded media files (MDK)\n\n1. Add a FormCell Attachment control to the create page (AttachmentActionType: AddPhoto, TakePhoto, SelectFile; AllowedFileTypes as needed).\n2. Bind OnValueChange to a rule that reads the attachments with clientAPI.getValue(), checks the length of each content (2 MB = 2 * 1024 * 1024 bytes) and removes too large entries with a message.\n3. Run the same check again in the rule behind Save, before the UploadMedia / CreateMedia action, so nothing larger than 2 MB reaches the backend.\n\nExample rule (Rules/Attachments/CheckAttachmentSize.js):\n\n\`\`\`js\nexport default function CheckAttachmentSize(clientAPI) {\n  const MAX = 2 * 1024 * 1024;\n  const items = clientAPI.getValue() || [];\n  const big = items.filter(a => a.content && a.content.length > MAX);\n  if (big.length) {\n    clientAPI.setValue(items.filter(a => !big.includes(a)));\n    return clientAPI.executeAction({ Name: '/<App>/Actions/Attachments/TooLargeMessage.action' });\n  }\n}\n\`\`\`\n`); BAS.refreshTree && BAS.refreshTree(sp);
          return 'Use a **FormCell Attachment** control for the upload and check the size yourself: bind its `OnValueChange` to a rule that reads `clientAPI.getValue()`, compares each attachment content with 2 MB (2 × 1024 × 1024 bytes) and drops what is too large with a message; repeat the check before the upload action (UploadMedia / CreateMedia). I wrote the details and an example rule to `README-attachment-size.md`. I did not change your project, as your rules ask.'; }, done: true }];
    }
    if (it === 'explain') return [{ text: 'This line reads the result of the action that ran with `ActionResult` name **AppUpdate** (the ApplicationUpdate action, see Actions/Application/AppUpdate.action):\n\n- `clientAPI` is the client API object MDK passes to every rule.\n- `actionResults` holds the results of earlier actions, by the `_Name` of their ActionResult.\n- `.AppUpdate.data` is the data the update action returned: a text such as "Current version is already up to date: 1.0.0" or the new version.\n\nThe rule AppUpdateSuccess.js uses it to decide which message to show after Check for Updates.', done: true }];
    if (it === 'offline') return [{ text: 'An offline MDK app keeps an **offline store** (an encrypted local database) on the device. At first launch InitializeOffline downloads the data of the defining requests. Reads come from the store, so the app works without a network. Creates, updates and deletes go into the **request queue** of the store. **Sync Changes** first uploads the queue to the backend (through SAP Mobile Services), then downloads the changes, so the device and the backend have the same data. Conflicts and failed requests end up in the error archive.', done: true }];
    return [{ text: 'I can help with your MDK project through the MDK MCP server: create projects (mdk-create), generate pages, actions and rules (mdk-gen), validate, deploy and show the onboarding QR code (mdk-manage), and look up the documentation (mdk-docs). What would you like to do?', done: true }];
  }
  // a link to the MDK client inside the last answer
  const msgHtml0 = msgHtml;

  /* ---------- Mobile App Editor ---------- */
  BAS.cmdMore = (cmd0 => sp => [...(cmd0 ? cmd0(sp) : []), ...(hasExt(sp, EXT_MDK) ? [['MDK: Open Mobile App Editor', () => BAS.openTab(sp, { k: 'mdkme', title: 'Mobile App Editor', icon: 'iphone' }, 'mdkme')], ['MDK: Show QR Code for Onboarding', () => { const r = mdkRoot(sp); if (!r || !FS.isFile(sp, r + '/.build/qrcode.svg')) { toast('Deploy the project first (ask Cline, or MDK: Deploy)'); return; } BAS.openFile(sp, r + '/.build/qrcode.svg'); }]] : [])])(BAS.cmdMore);
  BAS.tabView = BAS.tabView || {};
  const appState = a => Date.now() - Date.parse(a.created) > 6000 ? 'Started' : 'Creating';
  BAS.tabView.mdkme = (sp, tb) => {
    const cf = sp.cf || {}; const apps = MD().apps.filter(a => a.org === cf.org && a.space === cf.space);
    if (!cf.user || !cf.org || !cf.space) return `<div class="me-root"><h2>${I('iphone')} Mobile App Editor</h2><div class="cl-err">You are not logged in to Cloud Foundry. Run <code>cf login -a &lt;API endpoint&gt; --sso</code> in the terminal and target an org and space, then reopen the editor.</div></div>`;
    const sel = apps.find(a => a.id === tb.sel);
    if (tb.step === 'new') return `<div class="me-root"><h2>${I('iphone')} Create New Mobile Services App</h2><p class="small muted">Org ${esc(cf.org)} · Space ${esc(cf.space)}</p><h4>Basic Information</h4>
      <label class="cl-f"><span>Application Name *</span><input id="meName" value="${esc(tb.v ? tb.v.name : '')}"></label><label class="cl-f"><span>Application ID *</span><input id="meId" value="${esc(tb.v ? tb.v.id : '')}" placeholder="com.example.app"></label>
      <label class="cl-f"><span>Security Settings</span><select id="meSec">${['XSUAA', 'OAuth 2.0', 'SAML', 'Basic'].map(x => `<option>${x}</option>`).join('')}</select></label>
      <label class="cl-chk"><input type="checkbox" id="meEspm"> Add Mobile Sample OData ESPM</label>${tb.err ? `<div class="cl-err">${esc(tb.err)}</div>` : ''}
      <div class="me-b"><ui5-button design="Emphasized" id="meCreate" data-cb="${cb(() => { const v = { name: $('#meName').value.trim(), id: $('#meId').value.trim(), sec: $('#meSec').value, espm: $('#meEspm').checked }; tb.v = v;
        tb.err = !v.name ? 'Enter an application name.' : !/^[a-zA-Z][\w-]*(\.[a-zA-Z][\w-]*)+$/.test(v.id) ? 'The application ID must look like a package name, for example myapp.mdk.demo.' : MD().apps.some(a => a.appId === v.id && a.org === cf.org) ? `An app with the ID ${v.id} exists already.` : '';
        if (tb.err) { save(); render(); return; }
        const app = { id: uid(), name: v.name, appId: v.id, sec: v.sec, espm: v.espm, org: cf.org, space: cf.space, created: now(), dests: v.espm ? ['com.sap.edm.sampleservice.v4', 'com.sap.edm.sampleservice.v2'] : [], versions: [], data: v.espm ? MDKG.sample() : {} };
        MD().apps.push(app); tb.step = ''; tb.sel = app.id; tb.v = null; emit('mdk-app', { op: 'create', appId: app.appId, name: app.name, sec: app.sec, espm: app.espm }); save(); render(); setTimeout(render, 6500); })}">Create App</ui5-button><ui5-button data-cb="${cb(() => { tb.step = ''; save(); render(); })}">Cancel</ui5-button></div></div>`;
    const folders = workspaceFolders(sp);
    return `<div class="me-root"><h2>${I('iphone')} Mobile App Editor</h2><p class="small muted">SAP Mobile Services apps in org ${esc(cf.org)} · space ${esc(cf.space)}</p>
      <div class="me-b"><ui5-button design="Emphasized" icon="add" id="meNew" data-cb="${cb(() => { tb.step = 'new'; tb.err = ''; save(); render(); })}">Create New</ui5-button></div>
      <table class="me-t"><tr><th></th><th>Application Name</th><th>Application ID</th><th>Security</th><th>State</th></tr>${apps.map(a => `<tr class="${sel === a ? 'on' : ''}" data-cb="${cb(() => { tb.sel = a.id; save(); render(); })}"><td><input type="radio" ${sel === a ? 'checked' : ''}></td><td>${esc(a.name)}</td><td>${esc(a.appId)}</td><td>${esc(a.sec)}</td><td>${appState(a) === 'Started' ? `<span class="me-ok">${I('status-positive')} Started</span>` : `<span class="me-run">${I('synchronize')} Creating...</span>`}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No apps in this space yet.</td></tr>'}</table>
      ${sel ? appState(sel) !== 'Started' ? '<p class="small">Creating the mobile application may take a few minutes. <a data-cb="' + cb(() => render()) + '">Refresh</a></p>'
        : `<h4>Destinations of ${esc(sel.name)}</h4>${sel.dests.map((d, i) => `<label class="me-d"><input type="radio" name="meDest" value="${esc(d)}" ${(tb.dest || sel.dests[0]) === d ? 'checked' : ''}> ${esc(d)}</label>`).join('') || '<p class="small muted">No destinations. (Recreate the app with the sample OData ESPM.)</p>'}
        <label class="cl-f"><span>Project folder</span><select id="meFolder">${folders.map(f => `<option value="${esc(f)}" ${tb.folder === f ? 'selected' : ''}>${esc(f.replace(HOME, '~'))}</option>`).join('')}</select></label>
        <div class="me-b"><ui5-button design="Emphasized" id="meAdd" ${sel.dests.length && folders.length ? '' : 'disabled'} data-cb="${cb(() => { const d = (document.querySelector('input[name=meDest]:checked') || {}).value; const f = $('#meFolder').value; if (!d || !f) return;
          FS.write(sp, f + '/.service.metadata', JSON.stringify({ mobile: { appId: sel.appId, appName: sel.name, securityType: sel.sec, dest: d, org: sel.org, space: sel.space, region: 'eu10' }, odata: { destination: d, version: d.endsWith('v4') ? '4.0' : '2.0', entitySets: Object.keys(MDKG.ENT), metadata: MDKG.metadataXml() } }, null, 2));
          sp.fsT = sp.fsT || {}; sp.fsT[f] = Date.now(); emit('mdk-app', { op: 'add', appId: sel.appId, dest: d, folder: f.split('/').pop() }); BAS.refreshTree && BAS.refreshTree(sp); toast(`.service.metadata added to ${f.split('/').pop()}`); save(); render(); })}">Add App to Project</ui5-button></div>
        ${folders.length ? '' : '<p class="small cl-err">Create a folder for your project first (for example mkdir ~/projects/mdk-demo).</p>'}` : ''}</div>`;
  };
  document.addEventListener('change', e => { if (e.target && e.target.name === 'meDest') { const sp = curSp(); if (!sp) return; const tb = sp.ui.tabs.find(x => x.k === 'mdkme'); if (tb) { tb.dest = e.target.value; save(); } } if (e.target && e.target.id === 'meFolder') { const sp = curSp(); const tb = sp && sp.ui.tabs.find(x => x.k === 'mdkme'); if (tb) { tb.folder = e.target.value; save(); } } });
  // the last answer after a deploy with QR code links to the MDK client
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.cl-mdkc'); if (a) { e.preventDefault(); window.open('#/mdk-client', '_self'); } });
  const mdKeep = md;
  MDK.link = s => String(s).replace('&lt;MDKCLIENT&gt;', '<a class="cl-mdkc" href="#/mdk-client">MDK client (phone)</a>');
  MDK.root = mdkRoot; MDK.validate = validate; MDK.deploy = deploy; MDK.CL = CL; MDK.mcpServers = mcpServers;
  void msgHtml0; void mdKeep;
})();
