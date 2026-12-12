/* SAP AI Launchpad (dummy): workspaces, generative AI hub, AI Core administration, ML operations. Also the fake LLM used everywhere. */
'use strict';

/* ---------- a fake LLM: canned, keyword-based answers so screens feel alive ---------- */
const FakeLLM = {
  reply(prompt, opt = {}) {
    const p = String(prompt || '').toLowerCase(); const m = opt.model ? model(opt.model).label : 'the model';
    let out;
    if (opt.system && /outside (your|its) scope|only answer|tour guide/i.test(opt.system) && !/(travel|tour|trip|visit|days in|kyoto|paris|city)/.test(p)) out = 'Sorry, that is outside my scope. I can only help with travel and tourism questions.';
    else if (/^(hi|hello|hey)\b/.test(p)) out = 'Hello! How can I help you today?';
    else if (/translate/.test(p)) out = 'Hier ist die Übersetzung: „' + String(prompt).replace(/.*translate[^:]*:?\s*/i, '').slice(0, 120) + '“ (dummy German).';
    else if (/(days in|itinerary|plan .* trip|visit)/.test(p)) out = 'Day 1: Old town walk and a local food market.\nDay 2: Museums in the morning, river cruise at sunset.\nDay 3: Day trip to the hills, back for dinner.\n(Dummy itinerary.)';
    else if (/(summar|tl;dr)/.test(p)) out = 'Summary: the text describes a process with three steps, names one owner and asks for a decision by Friday. (Dummy summary.)';
    else if (/(leave|vacation|holiday) (balance|days)/.test(p)) out = 'Your leave balance is 12 days. (Dummy data.)';
    else if (/(ambulance|policy|claim|insurance)/.test(p)) out = 'According to the retrieved context, road ambulance costs are covered up to 1,000 per hospitalisation. (From the grounding documents.)';
    else if (/(company|our (sales|revenue|customers)|my orders)/.test(p) && !opt.grounded) out = 'I don’t have access to your company’s data. Connect a data source through grounding, or ask a Joule agent that has the right tools.';
    else if (/(code|python|function|sql)/.test(p)) out = 'Here is a sketch:\n\n```python\ndef main():\n    print("hello from a dummy model")\n```';
    else if (/(json)/.test(p)) out = '{\n  "status": "ok",\n  "items": [1, 2, 3]\n}';
    else if (/(who are you|what model)/.test(p)) out = `I am ${m}, served through the generative AI hub in SAP AI Core (in this dummy, a canned reply).`;
    else out = `This is a dummy answer from ${m}. In the real tool, the prompt "${String(prompt).slice(0, 80)}${String(prompt).length > 80 ? '…' : ''}" would be sent to the model through the orchestration service.`;
    const pt = Math.max(8, Math.round((String(prompt).length + String(opt.system || '').length) / 4)); const rt = Math.max(5, Math.round(out.length / 4));
    return { text: out, promptTokens: pt, responseTokens: rt };
  }
};

(function () {
  const base = '#/launchpad';
  const LP = { mlView: 'Catalog', hideDep: true, prov: 'All', cap: 'All', chat: [], chatModel: 'gpt-4o-mini', chatParams: { max_tokens: 1000, temperature: 0.7, context: 10 },
    pe: null, orch: null, orchMod: 'Prompt Template', orchTest: null, connSel: null };
  const ai = () => S.ai;
  const conn = () => ai().connections.find(c => c.id === ai().conn);
  const rgObj = () => ai().rgs.find(r => r.id === ai().rg);
  const inRg = list => list.filter(x => x.rg === ai().rg);
  const orchDeployment = () => inRg(ai().deployments).find(d => { const c = ai().configs.find(c => c.id === d.config); return c && c.scenario === 'orchestration' && d.status === 'RUNNING'; });
  const vars = text => [...new Set((String(text).match(/\{\{\?([\w-]+)\}\}/g) || []).map(s => s.slice(3, -2)))];
  const fill = (text, vals) => String(text).replace(/\{\{\?([\w-]+)\}\}/g, (m, k) => vals[k] ?? m);
  const L = p => `${base}/${p}`;
  const needRg = html => !ai().conn ? `<div class="banner warn">Select a connection first in <a href="${L('workspaces')}">Workspaces</a>.</div>` : !ai().rg ? `<div class="banner warn">Select a resource group in <a href="${L('workspaces')}">Workspaces</a>. Until you do, the Generative AI Hub and ML Operations apps stay greyed out.</div>` : html();

  function nav() {
    const c = !!ai().conn; const r = !!ai().rg; const g = r && rgObj()?.grounding;
    const dis = r ? null : 'Select a resource group in Workspaces first';
    const item = (label, p, extra) => Object.assign({ label, href: dis ? undefined : L(p), disabled: dis || undefined }, extra || {});
    return [{ label: 'Workspaces', icon: '🗂', href: L('workspaces') },
      ...(c ? [
        { label: 'Generative AI Hub', icon: '⚗', children: [item('Model Library', 'models'), Object.assign(item('Grounding Management', 'grounding'), r && !g ? { href: undefined, disabled: 'Document Grounding is not enabled for this Resource Group' } : {}), item('Chat', 'chat'), item('Prompt Editor', 'prompt-editor'), item('Orchestration', 'orchestration'), item('Prompt Management', 'prompts'), item('Optimizations', 'optimizations'), item('Administration', 'admin')] },
        { label: 'SAP AI Core Administration', icon: '⚙', children: [{ label: 'Git Repositories', href: L('git') }, { label: 'Applications', href: L('apps') }, { label: 'Docker Registry Secrets', href: L('docker') }, { label: 'Resource Groups', href: L('rgs') }, { label: 'Object Store Secrets', href: L('os') }, { label: 'Generic Secrets', href: L('generic') }] },
        { label: 'ML Operations', icon: '⏱', children: [item('Overview', 'ml'), item('Scenarios', 'scenarios'), item('Configurations', 'configs'), item('Executions', 'executions'), item('Deployments', 'deployments'), item('Schedules', 'schedules'), item('Datasets', 'datasets'), item('Models', 'aimodels'), item('Result Sets', 'results'), item('Other Artifacts', 'artifacts')] }] : [])];
  }
  function page(ctx) {
    const [p = 'workspaces', id] = ctx.parts;
    const f = { workspaces, models, grounding, chat, 'prompt-editor': promptEditor, orchestration, prompts, optimizations, admin, git, apps, docker, rgs, os, generic, ml, scenarios, configs, executions, deployments, schedules, datasets, aimodels, results, artifacts }[p];
    const cr = crumbs([{ label: { workspaces: 'Workspaces', git: 'SAP AI Core Administration', apps: 'SAP AI Core Administration', docker: 'SAP AI Core Administration', rgs: 'SAP AI Core Administration', os: 'SAP AI Core Administration', generic: 'SAP AI Core Administration', ml: 'ML Operations', scenarios: 'ML Operations', configs: 'ML Operations', executions: 'ML Operations', deployments: 'ML Operations', schedules: 'ML Operations', datasets: 'ML Operations', aimodels: 'ML Operations', results: 'ML Operations', artifacts: 'ML Operations' }[p] || 'Generative AI Hub', href: L('workspaces') }, { label: p }]);
    if (!f) return '<div class="banner warn">Unknown page</div>';
    const r = f(id, ctx); return typeof r === 'object' ? r : cr + r;
  }

  /* ---------------- Workspaces ---------------- */
  function workspaces() {
    const c = conn();
    const cards = ai().connections.map(x => `<div class="tile ${x.id === ai().conn ? 'sel' : ''}" data-cb="${cb(() => { ai().conn = x.id; ai().rg = null; commit(); })}"><h3>🔌 ${esc(x.name)}</h3><div class="meta">AI API URL: <span class="mono">${esc(x.url)}</span><br>Type: ${esc(x.type)}</div><span class="dots" style="position:absolute;top:10px;right:10px" data-menu="1" data-cb="${cb(el => showMenu(el, [{ label: 'Delete', fn: () => { ai().connections = ai().connections.filter(z => z !== x); if (ai().conn === x.id) { ai().conn = null; ai().rg = null; } commit('Connection deleted'); } }]))}">⋯</span></div>`).join('');
    return learn('An <b>AI API connection</b> links the launchpad to one <b>SAP AI Core</b> instance, using its service key. Then pick a <b>resource group</b>: deployments, prompts and grounding live inside one group. Until you pick both, only Workspaces is in the menu.') +
      head('Workspaces') + `<div class="toolbar"><h2 style="margin:0">AI API Connections (${ai().connections.length})</h2><span class="grow"></span>${btn('Add', addConnection, 'primary')}</div><div class="cards">${cards || '<div class="muted">No connections. Add one with the service key of your AI Core instance.</div>'}</div>` +
      (c ? `<h2>Connection: ${esc(c.name)}</h2><div class="subline">Tenant ID: <span class="mono">${esc(c.tenantId)}</span></div><h3>Resource Groups (${ai().rgs.length})</h3><div class="cards">${ai().rgs.map(r => `<div class="tile ${r.id === ai().rg ? 'sel' : ''}" data-cb="${cb(() => { ai().rg = r.id; commit(`Resource group ${r.id} selected`); })}"><h3>📦 ${esc(r.id)}</h3><div class="meta">Document Grounding: ${r.grounding ? badge('Enabled', 'ok') : badge('Not Enabled')}<br>Status: ${esc(r.status)}</div></div>`).join('')}</div>` : '');
  }
  function addConnection() {
    const sa = Cockpit.SA(ai().sa || 'sa-ai'); const inst = sa?.insts.find(i => i.svc === 'aicore'); const key = inst?.keys[0];
    form({ title: 'Create AI API Connection', size: 'wide', intro: 'Upload the service key of your SAP AI Core instance (BTP cockpit → Instances and Subscriptions → aicore → Service Keys → Download), or type the values.', fields: [
      { name: 'name', label: 'Connection Name', req: true, value: 'aicore-conn-2' },
      { name: 'key', label: 'Service Key (JSON file)', type: 'file', accept: '.json,.txt', fileLabel: v => v.key__name },
      { name: 'usedummy', label: key ? `Or use the dummy key "${key.name}" from subaccount ${sa.name}` : 'No dummy key found (create an aicore instance and key in the cockpit)', type: 'checkbox' },
      { name: 'type', label: 'Connection Type', type: 'radio', value: 'Secret', options: ['Secret', 'Certificate'] },
      { name: 'url', label: 'AI API URL', req: true }, { name: 'xsuaa', label: 'XSUAA URL', req: true }, { name: 'cid', label: 'Client ID', req: true }, { name: 'csec', label: 'Client Secret', type: 'password', req: true, show: v => v.type === 'Secret' },
      { name: 'cert', label: 'Certificate', type: 'textarea', show: v => v.type === 'Certificate' }, { name: 'pkey', label: 'Private Key', type: 'textarea', show: v => v.type === 'Certificate' }],
    onChange: (v, n) => {
      let k = null;
      if (n === 'key' && v.key) { try { k = JSON.parse(v.key); } catch (e) { toast('That file is not JSON'); } }
      if (n === 'usedummy' && v.usedummy && key) { key.json = key.json || Cockpit.keyJson('aicore', sa); k = key.json; }
      if (k) { v.url = k.serviceurls?.AI_API_URL || ''; v.xsuaa = k.url || ''; v.cid = k.clientid || ''; v.csec = k.clientsecret || ''; }
    }, submit: 'Create',
    onSubmit: v => { ai().connections.push({ id: uid('c'), name: v.name, url: v.url, xsuaa: v.xsuaa, clientId: v.cid, type: v.type, tenantId: guid() }); commit('Connection created. Click its card to select it.'); } });
  }

  /* ---------------- Model Library ---------------- */
  function models() {
    return needRg(() => {
      const provs = ['All', ...new Set(MODELS.map(m => m.provider))]; const caps = ['All', ...new Set(MODELS.flatMap(m => m.caps))];
      const list = MODELS.filter(m => (!LP.hideDep || !m.deprecated) && (LP.prov === 'All' || m.provider === LP.prov) && (LP.cap === 'All' || m.caps.includes(LP.cap)));
      let body;
      if (LP.mlView === 'Catalog') body = `<div class="cards">${list.map(m => `<div class="tile" data-cb="${cb(() => modelDetail(m))}"><div class="row"><div class="icon-box">${esc(m.provider[0])}</div><div><h3 style="margin:0">${esc(m.label)}</h3><div class="small muted">${esc(m.provider)}</div></div></div><p class="meta">${m.caps.map(c => `<span class="pill">${esc(c)}</span>`).join('')}</p><div class="small muted">Context: ${esc(m.ctx)} ${m.deprecated ? badge('Deprecated', 'warn') : ''}</div></div>`).join('')}</div>`;
      else if (LP.mlView === 'Leaderboard') body = table([{ h: '#', f: (m, i) => i + 1 }, { h: 'Model', f: m => `<a data-cb="${cb(() => modelDetail(m))}">${esc(m.label)}</a>` }, { h: 'Provider', f: m => esc(m.provider) }, { h: 'Benchmark score', f: m => m.bench.toFixed(3) }, { h: 'Refusal rate', f: m => (0.85 + (m.bench % 0.1)).toFixed(3) }, { h: 'Relative cost', f: m => '€'.repeat(m.cost) }, { h: 'Context', f: m => esc(m.ctx) }], list.slice().sort((a, b) => b.bench - a.bench));
      else body = `<div class="card" style="position:relative;height:420px"><div class="small muted">Benchmark score (up) vs relative cost (right). Made-up numbers.</div>${list.map(m => `<div title="${esc(m.label)}" data-cb="${cb(() => modelDetail(m))}" style="position:absolute;left:${8 + m.cost * 17}%;bottom:${(m.bench - .55) * 230 + 20}px;cursor:pointer;font-size:11.5px;white-space:nowrap"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--accent)"></span> ${esc(m.label)}</div>`).join('')}</div>`;
      return learn('The <b>model library</b> lists every model the generative AI hub offers: OpenAI, Anthropic, Google, Amazon, Mistral, SAP’s own and more. New ones arrive and old ones retire often. Click a card for the model name to use in a configuration.') +
        head(`Model Library`) + `<div class="toolbar">${seg(['Catalog', 'Leaderboard', 'Chart'], LP.mlView, t => { LP.mlView = t; render(); })}<span class="grow"></span>${seg(['All', 'Hide Deprecated'], LP.hideDep ? 'Hide Deprecated' : 'All', t => { LP.hideDep = t !== 'All'; render(); })}</div>
        <div class="toolbar"><label class="small muted">Model Provider</label><select style="width:170px" data-chg="${cb(el => { LP.prov = el.value; render(); })}">${provs.map(p => `<option ${p === LP.prov ? 'selected' : ''}>${p}</option>`).join('')}</select><label class="small muted">Capability</label><select style="width:180px" data-chg="${cb(el => { LP.cap = el.value; render(); })}">${caps.map(p => `<option ${p === LP.cap ? 'selected' : ''}>${p}</option>`).join('')}</select><span class="muted small">Models (${list.length})</span></div>` + body;
    });
  }
  function modelDetail(m) {
    const ov = infoDlg(m.label, `${kv([['Provider', esc(m.provider)], ['Model name', `<span class="mono">${esc(m.id)}</span>`], ['Executable', `<span class="mono">${esc(m.exec)}</span>`], ['Scenario', 'foundation-models'], ['Context window', esc(m.ctx)], ['Capabilities', m.caps.join(', ')], ['Versions', 'latest'], ['Status', m.deprecated ? 'Deprecated (retirement date announced)' : 'Available']])}
      <p class="small muted">Use the model name and executable when you create a configuration in ML Operations, or pick the model in Chat, the Prompt Editor or an orchestration configuration.</p>
      <p>${btn('Use in Chat', () => { LP.chatModel = m.id; $$('.overlay').forEach(o => o.remove()); go(L('chat')); }, 'primary sm')} ${btn('Deploy (create configuration + deployment)', () => { $$('.overlay').forEach(o => o.remove()); quickDeploy(m); }, 'sm')}</p>`, 'wide');
  }
  function quickDeploy(m) {
    const c = { id: guid(), name: `${m.id}-config`, rg: ai().rg, scenario: 'foundation-models', executable: m.exec, version: '0.0.1', params: { modelName: m.id, modelVersion: 'latest' }, created: now() };
    ai().configs.push(c); startDeployment(c, 'Standard'); go(L('deployments'));
  }

  /* ---------------- Chat ---------------- */
  function chat() {
    return needRg(() => {
      const od = orchDeployment();
      const m = model(LP.chatModel);
      return { full: true, html: `<div class="editor"><div class="editor-head"><span class="title">Chat</span><span class="muted small">Model:</span><b>${esc(m.label)}</b><button class="btn sm" title="Configure Chat Settings" data-cb="${cb(chatSettings)}">⚙</button><span class="grow" style="flex:1"></span>${btn('New Chat', () => { LP.chat = []; render(); }, 'sm')}</div>
        ${od ? '' : '<div class="banner err" style="margin:8px">No running orchestration deployment in this resource group. Chat needs one (ML Operations → Deployments).</div>'}
        <div style="padding:0 16px">${learn('Chat sends each message through the <b>orchestration</b> deployment of the selected resource group to the chosen model. It knows nothing about your company: there is no grounding here.')}</div>
        <div class="chat" style="flex:1;min-height:0"><div class="msgs" id="chatMsgs">${LP.chat.map(x => `<div class="msg ${x.r === 'user' ? 'u' : 'a'}">${esc(x.t)}${x.tok ? `<div class="small muted" style="margin-top:4px">Prompt tokens ${x.tok[0]} · Response tokens ${x.tok[1]}</div>` : ''}</div>`).join('') || '<div class="msg sys">Ask anything. Answers are canned in this dummy.</div>'}</div>
        <div class="inp"><input id="chatIn" placeholder="Type a message" data-enter="${cb(send)}" ${od ? '' : 'disabled'}>${btn('Send', send, 'primary', od ? '' : 'disabled')}</div></div>
        <div class="small muted" style="text-align:center;padding:4px">AI-generated content may be wrong. Disclaimer: ${esc(ai().disclaimer)}</div></div>`,
      after: () => { const el = $('#chatMsgs'); if (el) el.scrollTop = el.scrollHeight; $('#chatIn')?.focus(); } };
    });
    function send() { const i = $('#chatIn'); if (!i.value.trim()) return; const q = i.value; LP.chat.push({ r: 'user', t: q }); const r = FakeLLM.reply(q, { model: LP.chatModel }); LP.chat.push({ r: 'assistant', t: r.text, tok: [r.promptTokens, r.responseTokens] }); render(); }
  }
  function chatSettings() {
    form({ title: 'Configure Chat Settings', size: 'wide', steps: [
      { title: 'Model Selection', fields: [{ name: 'model', label: 'Model', type: 'select', req: true, placeholder: false, value: LP.chatModel, options: MODELS.filter(m => m.caps.includes('Chat') && !m.deprecated).map(m => ({ v: m.id, l: `${m.label} (${m.provider})` })) }] },
      { title: 'Chat Context', fields: [{ name: 'context', label: 'Number of previous messages sent with each prompt', type: 'number', value: LP.chatParams.context }] },
      { title: 'Parameters', fields: [{ name: 'max_tokens', label: 'max_tokens', type: 'number', value: LP.chatParams.max_tokens }, { name: 'temperature', label: 'temperature (0 to 2)', type: 'number', value: LP.chatParams.temperature }, { name: 'fp', label: 'frequency_penalty', type: 'number', value: 0 }, { name: 'pp', label: 'presence_penalty', type: 'number', value: 0 }] }],
    submit: 'Save', onSubmit: v => { LP.chatModel = v.model; LP.chatParams = { max_tokens: +v.max_tokens, temperature: +v.temperature, context: +v.context }; render(); } });
  }

  /* ---------------- Prompt Editor ---------------- */
  function newPE(t) { return t ? { name: t.name, version: t.version, scenario: t.scenario, created: t.created, model: 'gpt-4o-mini', params: { max_tokens: 1000, temperature: 0.7 }, blocks: t.messages.map(m => ({ role: m.role, content: m.content })), vals: {}, resp: null }
    : { name: 'Untitled_Prompt', version: '-', scenario: '-', created: '', model: 'gpt-4o-mini', params: { max_tokens: 1000, temperature: 0.7 }, blocks: [{ role: 'user', content: '' }], vals: {}, resp: null }; }
  function promptEditor() {
    return needRg(() => {
      const pe = LP.pe = LP.pe || newPE();
      const allVars = vars(pe.blocks.map(b => b.content).join(' '));
      const size = pe.blocks.reduce((n, b) => n + b.content.length, 0);
      const block = (b, i) => `<div class="card" style="padding:8px 10px;margin-bottom:8px"><div class="row">${seg(['User', 'Assistant', 'System'], b.role[0].toUpperCase() + b.role.slice(1), t => { b.role = t.toLowerCase(); render(); })}<span class="right"></span><a title="Add variable" data-cb="${cb(() => { b.content += ' {{?variable}}'; render(); })}">{·}</a> <a title="Delete" data-cb="${cb(() => { pe.blocks.splice(i, 1); render(); })}">🗑</a></div>
        <textarea style="margin-top:6px" data-inp="${cb(el => { b.content = el.value; })}" data-chg="${cb(() => render())}" placeholder="${b.role === 'system' ? 'You are a helpful assistant…' : 'Type your message. Use {{?name}} for variables.'}">${esc(b.content)}</textarea></div>`;
      return { full: true, html: `<div class="editor"><div class="editor-head"><span class="small muted">Generative AI / Prompt Editor</span></div>
        <div class="editor-head"><span class="title" style="font-size:20px">${esc(pe.name)}</span><span class="small muted">Version: ${esc(pe.version)}</span><span class="small muted">Scenario: ${esc(pe.scenario)}</span><span class="small muted">Created On: ${pe.created ? fmtDate(pe.created) : ''}</span><span style="flex:1"></span>
          ${btn('+ Create New', () => { LP.pe = newPE(); render(); })}${btn('📂 Select template', selectTemplate)}${btn('Save', savePrompt, 'primary')}</div>
        <div class="editor-body"><div style="flex:1;overflow:auto;padding:14px 18px;min-width:0">
          ${learn('Write <b>message blocks</b> (System sets the rules, User is the question, Assistant can hold an example answer). <span class="mono">{{?name}}</span> makes a variable. <b>Run</b> sends it to the model; <b>Save</b> stores it as a reusable template in Prompt Management.')}
          <div class="grid2"><div class="field"><label class="l">Model</label><select data-chg="${cb(el => { pe.model = el.value; })}">${MODELS.filter(m => m.caps.includes('Chat') && !m.deprecated).map(m => `<option value="${m.id}" ${m.id === pe.model ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></div>
          <div class="field"><label class="l">Parameters</label><div class="row"><span class="small muted">max_tokens</span><input type="number" value="${pe.params.max_tokens}" style="width:90px" data-chg="${cb(el => { pe.params.max_tokens = +el.value; })}"><span class="small muted">temperature</span><input type="number" step="0.1" value="${pe.params.temperature}" style="width:80px" data-chg="${cb(el => { pe.params.temperature = +el.value; })}"></div></div></div>
          <div class="row"><h3>Message Blocks (${pe.blocks.length})</h3><span class="right small muted">Message Size: ${size} B/5.00 MB</span><a data-cb="${cb(() => { pe.blocks.push({ role: 'user', content: '' }); render(); })}" style="font-size:18px">＋</a></div>
          ${pe.blocks.map(block).join('')}
          <h3>Variable Definitions (${allVars.length})</h3>${allVars.map(k => `<div class="field"><label class="l">${esc(k)}</label><input value="${esc(pe.vals[k] || '')}" data-inp="${cb(el => { pe.vals[k] = el.value; })}"></div>`).join('') || '<div class="small muted">No variables. Type {{?name}} in a block.</div>'}
          <p>${btn('▶ Run', () => { const sys = pe.blocks.filter(b => b.role === 'system').map(b => fill(b.content, pe.vals)).join('\n'); const user = pe.blocks.filter(b => b.role === 'user').map(b => fill(b.content, pe.vals)).join('\n'); pe.resp = FakeLLM.reply(user, { model: pe.model, system: sys }); render(); }, 'primary')}</p>
        </div><div style="width:42%;border-left:1px solid var(--line);background:#fff;overflow:auto;padding:14px 18px"><h3 style="margin-top:0">Response</h3>${pe.resp ? `<div style="white-space:pre-wrap">${esc(pe.resp.text)}</div><p class="small muted">Prompt Tokens ${pe.resp.promptTokens} · Response Tokens ${pe.resp.responseTokens}</p>` : '<p class="muted">Run the prompt to see the response here.</p>'}</div></div></div>` };
    });
  }
  function selectTemplate() {
    const list = inRg(ai().templates).concat(ai().templates.filter(t => t.access === 'Tenant' && t.rg !== ai().rg));
    infoDlg('Select Template', table([{ h: 'Name', f: t => `<b>${esc(t.name)}</b>` }, { h: 'Version', f: t => esc(t.version) }, { h: 'Scenario', f: t => esc(t.scenario) }, { h: 'Access Level', f: t => esc(t.access) }], list, { empty: 'No templates in this resource group', onRow: t => { LP.pe = newPE(t); $$('.overlay').forEach(o => o.remove()); go(L('prompt-editor')); render(); } }), 'wide');
  }
  function savePrompt() {
    const pe = LP.pe;
    form({ title: 'Save Template', intro: 'Responses are not saved in templates.', fields: [
      { name: 'access', label: 'Access Level', type: 'radio', value: 'Resource Group', options: [{ v: 'Resource Group', l: 'Resource Group', d: 'Only this resource group sees it' }, { v: 'Tenant', l: 'Tenant', d: 'All resource groups see it' }] },
      { name: 'scenario', label: 'Scenario Name', req: true, value: pe.scenario !== '-' ? pe.scenario : 'foundation-models' }, { name: 'name', label: 'Template Name', req: true, value: pe.name },
      { name: 'version', label: 'Version', req: true, value: pe.version !== '-' ? pe.version : '1.0.0', validate: v => !/^\d+\.\d+\.\d+$/.test(v) ? 'Use major.minor.patch, e.g. 1.0.0' : '' }], submit: 'Save',
    onSubmit: v => {
      const ex = ai().templates.find(t => t.name === v.name && t.scenario === v.scenario && t.rg === ai().rg);
      if (ex && ex.version === v.version && JSON.stringify(ex.messages) !== JSON.stringify(pe.blocks)) return `Version ${v.version} of "${v.name}" already exists with different content. Save with a new version, e.g. ${v.version.replace(/^(\d+)/, (m, a) => +a + 1)}.`;
      const t = { id: guid(), name: v.name, version: v.version, scenario: v.scenario, access: v.access, rg: ai().rg, managedBy: 'imperative', created: now(), messages: pe.blocks.map(b => ({ role: b.role, content: b.content })) };
      if (ex) Object.assign(ex, t, { id: ex.id }); else ai().templates.push(t);
      Object.assign(pe, { name: v.name, version: v.version, scenario: v.scenario, created: t.created }); commit('Template saved');
    } });
  }

  /* ---------------- Prompt Management ---------------- */
  function prompts(id) {
    return needRg(() => {
      const list = ai().templates.filter(t => t.rg === ai().rg || t.access === 'Tenant');
      if (id) { const t = list.find(x => x.id === id); if (!t) return 'Not found';
        return head(`Template Details: ${esc(t.name)}`, btn('Open In Prompt Editor', () => { LP.pe = newPE(t); go(L('prompt-editor')); }, 'primary') + btn('Optimize Prompt', () => go(L('optimizations'))) + btn('Delete', () => { ai().templates = ai().templates.filter(x => x !== t); commit('Deleted'); go(L('prompts')); }, 'danger')) +
          `<div class="card">${kv([['Version', esc(t.version)], ['Scenario', esc(t.scenario)], ['Managed By', esc(t.managedBy)], ['Access Level', esc(t.access)], ['Revisions', '1'], ['Template ID', `<span class="mono">${esc(t.id)}</span>`], ['Created On', fmtDate(t.created)]])}</div><h2>Messages</h2>` + t.messages.map(m => `<div class="card"><b>${esc(m.role)}</b><div style="white-space:pre-wrap;margin-top:4px">${esc(m.content)}</div></div>`).join(''); }
      return learn('Prompt templates saved from the Prompt Editor (or created by code through the prompt registry API). Apps reference a template by name, scenario and version instead of hard-coding the prompt.') +
        head('Prompt Management') + table([{ h: 'Name', f: t => `<b>${esc(t.name)}</b>` }, { h: 'Version', f: t => esc(t.version) }, { h: 'Scenario', f: t => esc(t.scenario) }, { h: 'Access Level', f: t => esc(t.access) }, { h: 'Managed By', f: t => esc(t.managedBy) }, { h: 'Created On', f: t => fmtDate(t.created) }], list, { onRow: t => go(L('prompts/' + t.id)), empty: 'No templates. Save one from the Prompt Editor.' });
    });
  }

  /* ---------------- Orchestration ---------------- */
  const MODS = ['Grounding', 'Prompt Template', 'Data Masking', 'Input Filtering', 'Model Configuration', 'Output Filtering', 'Translation'];
  function newOrch() { return { id: null, name: 'Untitled_Configuration', version: '0.0.1', advanced: false, on: { 'Prompt Template': true, 'Model Configuration': true }, tmpl: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: '{{?question}}' }], model: 'anthropic--claude-4.5-haiku', params: { max_tokens: 1000, temperature: 0.3 },
    ground: { input: 'grounding_input_variable_1', output: 'grounding_output_variable', repos: [], max: 5 }, mask: { method: 'Anonymization', ents: ['Email', 'Phone', 'Person'] }, inF: { provider: 'Azure Content Safety', hate: 'ALLOW_SAFE_LOW', self: 'ALLOW_SAFE_LOW', sexual: 'ALLOW_SAFE_LOW', violence: 'ALLOW_SAFE_LOW', shield: true }, outF: { provider: 'Azure Content Safety', hate: 'ALLOW_SAFE_LOW', self: 'ALLOW_SAFE_LOW', sexual: 'ALLOW_SAFE_LOW', violence: 'ALLOW_SAFE_LOW' }, tr: { src: 'Auto-detect', tgt: 'English', out: 'German' }, vals: {}, result: null }; }
  function orchestration(id) {
    return needRg(() => {
      if (id) { const o = LP.orch = (id === 'new' ? (LP.orch && !LP.orch.id ? LP.orch : newOrch()) : (LP.orch && LP.orch.id === id ? LP.orch : JSON.parse(JSON.stringify(ai().orch.find(x => x.id === id) || newOrch())))); return orchEditor(o); }
      return learn('The <b>orchestration service</b> is one endpoint that runs modules in a fixed order: grounding → templating → data masking → input filtering → model → output filtering → translation. You build a configuration here, test it, save it, and call it from code by its name.') +
        head('Orchestration', btn('Create', () => { LP.orch = newOrch(); go(L('orchestration/new')); }, 'primary')) +
        table([{ h: 'Name', f: o => `<b>${esc(o.name)}</b>` }, { h: 'Version', f: o => esc(o.version) }, { h: 'Modules', f: o => Object.keys(o.on).filter(k => o.on[k]).join(', ') }, { h: 'Model', f: o => esc(model(o.model).label) }, { h: 'Created On', f: o => fmtDate(o.created) }], inRg(ai().orch), { onRow: o => go(L('orchestration/' + o.id)), empty: 'No saved orchestration configurations.' });
    });
  }
  function orchEditor(o) {
    const g = rgObj().grounding; const cur = LP.orchMod;
    const visible = MODS.filter(m => o.advanced || ['Prompt Template', 'Model Configuration'].includes(m));
    const mandatory = m => ['Prompt Template', 'Model Configuration'].includes(m);
    const tmplVars = vars(o.tmpl.map(b => b.content).join(' ')).filter(v => !(o.on.Grounding && v === o.ground.output));
    const thr = (obj, k) => `<select data-chg="${cb(el => { obj[k] = el.value; })}">${['ALLOW_SAFE', 'ALLOW_SAFE_LOW', 'ALLOW_SAFE_LOW_MEDIUM', 'ALLOW_ALL'].map(x => `<option ${obj[k] === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
    const cfgHtml = {
      'Grounding': () => g ? `<div class="field"><label class="l">Input Variables (1)</label><input value="${esc(o.ground.input)}" data-inp="${cb(el => { o.ground.input = el.value; })}"></div><div class="field"><label class="l">Output Variable</label><input value="${esc(o.ground.output)}" data-inp="${cb(el => { o.ground.output = el.value; })}"><div class="hint">Use {{?${esc(o.ground.output)}}} in the prompt template to insert the retrieved chunks.</div></div>
        <div class="field"><label class="l">Data Repositories (${o.ground.repos.length})</label>${inRg(ai().repos).map(r => `<label class="check"><input type="checkbox" ${o.ground.repos.includes(r.id) ? 'checked' : ''} data-chg="${cb(el => { o.ground.repos = el.checked ? [...o.ground.repos, r.id] : o.ground.repos.filter(x => x !== r.id); })}"> ${esc(r.name)} (${esc(r.store)})</label>`).join('') || '<div class="small muted">No repositories in this resource group</div>'}<div class="hint">When none is selected, all repositories are used.</div></div><div class="field"><label class="l">Max chunk count</label><input type="number" value="${o.ground.max}" data-chg="${cb(el => { o.ground.max = +el.value; })}"></div>` : '<div class="banner warn">Document Grounding is not enabled for this Resource Group.</div>',
      'Prompt Template': () => `<div class="row">${btn('Select template', () => { const list = ai().templates.filter(t => t.rg === ai().rg || t.access === 'Tenant'); infoDlg('Select Template', table([{ h: 'Name', f: t => esc(t.name) }, { h: 'Version', f: t => esc(t.version) }], list, { onRow: t => { o.tmpl = t.messages.map(m => ({ ...m })); $$('.overlay').forEach(x => x.remove()); render(); } })); }, 'sm')}${btn('+ Message', () => { o.tmpl.push({ role: 'user', content: '' }); render(); }, 'sm')}</div>` +
        o.tmpl.map((b, i) => `<div class="card" style="padding:8px;margin-top:8px"><div class="row">${seg(['System', 'User', 'Assistant'], b.role[0].toUpperCase() + b.role.slice(1), t => { b.role = t.toLowerCase(); render(); })}<a class="right" data-cb="${cb(() => { o.tmpl.splice(i, 1); render(); })}">🗑</a></div><textarea style="margin-top:6px" data-inp="${cb(el => { b.content = el.value; })}" data-chg="${cb(() => render())}">${esc(b.content)}</textarea></div>`).join(''),
      'Data Masking': () => `<div class="field"><label class="l">Provider</label><select><option>SAP Data Privacy Integration</option></select></div><div class="field"><label class="l">Method</label><select data-chg="${cb(el => { o.mask.method = el.value; })}">${['Anonymization', 'Pseudonymization'].map(x => `<option ${o.mask.method === x ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="hint">Pseudonymization puts the real values back into the response; anonymization does not.</div></div><label class="l small muted">Entities to mask</label>` + ['Email', 'Phone', 'Person', 'Organization', 'Address', 'Username/Password', 'SAP IDs (internal)', 'IBAN', 'Credit card'].map(e => `<label class="check"><input type="checkbox" ${o.mask.ents.includes(e) ? 'checked' : ''} data-chg="${cb(el => { o.mask.ents = el.checked ? [...o.mask.ents, e] : o.mask.ents.filter(x => x !== e); })}"> ${e}</label>`).join(''),
      'Input Filtering': () => `<div class="field"><label class="l">Provider</label><select data-chg="${cb(el => { o.inF.provider = el.value; })}"><option>Azure Content Safety</option><option ${o.inF.provider === 'Llama Guard 3' ? 'selected' : ''}>Llama Guard 3</option></select></div><div class="grid2"><div class="field"><label class="l">Hate</label>${thr(o.inF, 'hate')}</div><div class="field"><label class="l">Self-Harm</label>${thr(o.inF, 'self')}</div><div class="field"><label class="l">Sexual</label>${thr(o.inF, 'sexual')}</div><div class="field"><label class="l">Violence</label>${thr(o.inF, 'violence')}</div></div><label class="check"><input type="checkbox" ${o.inF.shield ? 'checked' : ''} data-chg="${cb(el => { o.inF.shield = el.checked; })}"> Prompt Shield (detect jailbreak attempts)</label>`,
      'Model Configuration': () => `<div class="field"><label class="l">Model</label><select data-chg="${cb(el => { o.model = el.value; render(); })}">${MODELS.filter(m => m.caps.includes('Chat') && !m.deprecated).map(m => `<option value="${m.id}" ${m.id === o.model ? 'selected' : ''}>${esc(m.label)} (${esc(m.provider)})</option>`).join('')}</select><div class="hint">The model may have its own content filters.</div></div><div class="grid2"><div class="field"><label class="l">max_tokens</label><input type="number" value="${o.params.max_tokens}" data-chg="${cb(el => { o.params.max_tokens = +el.value; })}"></div><div class="field"><label class="l">temperature</label><input type="number" step="0.1" value="${o.params.temperature}" data-chg="${cb(el => { o.params.temperature = +el.value; })}"></div></div>`,
      'Output Filtering': () => `<div class="field"><label class="l">Provider</label><select><option>Azure Content Safety</option><option>Llama Guard 3</option></select></div><div class="grid2"><div class="field"><label class="l">Hate</label>${thr(o.outF, 'hate')}</div><div class="field"><label class="l">Self-Harm</label>${thr(o.outF, 'self')}</div><div class="field"><label class="l">Sexual</label>${thr(o.outF, 'sexual')}</div><div class="field"><label class="l">Violence</label>${thr(o.outF, 'violence')}</div></div>`,
      'Translation': () => `<div class="grid2"><div class="field"><label class="l">Input: source language</label><select>${['Auto-detect', 'German', 'French', 'Hindi', 'Japanese'].map(x => `<option>${x}</option>`).join('')}</select></div><div class="field"><label class="l">Input: target language</label><select><option>English</option></select></div><div class="field"><label class="l">Output: target language</label><select data-chg="${cb(el => { o.tr.out = el.value; })}">${['German', 'French', 'Hindi', 'Japanese', 'Spanish'].map(x => `<option ${o.tr.out === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div><div class="hint">Uses SAP Document Translation.</div>`,
    };
    const res = o.result;
    return { full: true, html: `<div class="editor"><div class="editor-head"><span class="small muted"><a href="${L('orchestration')}">Orchestration</a> / Orchestration Details</span><span class="title">${esc(o.name)} ${esc(o.version)}</span><span style="flex:1"></span>
        <span class="row small"><label class="switch"><input type="checkbox" ${o.advanced ? 'checked' : ''} data-chg="${cb(el => { o.advanced = el.checked; render(); })}"><span></span></label> Advanced</span>${btn('Save', () => saveOrch(o), 'primary')}</div>
      <div class="editor-body"><div class="palette"><div class="small muted" style="margin-bottom:6px">Modules</div>${visible.map(m => `<div class="pi" style="${cur === m ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}" data-cb="${cb(() => { LP.orchMod = m; render(); })}"><label class="switch" title="${mandatory(m) ? 'Mandatory' : 'Activate'}"><input type="checkbox" ${o.on[m] ? 'checked' : ''} ${mandatory(m) || (m === 'Grounding' && !g) ? 'disabled' : ''} data-chg="${cb(el => { o.on[m] = el.checked; render(); })}"><span></span></label>${esc(m)}</div>`).join('')}
        ${o.advanced ? '' : '<p class="small muted">Switch on Advanced to see grounding, masking, filtering and translation.</p>'}</div>
        <div style="flex:1;overflow:auto;padding:14px 18px;min-width:0"><h2 style="margin-top:0">${esc(cur)}</h2><h3 class="muted small">Module Configuration</h3>${(cfgHtml[cur] || (() => ''))()}</div>
        <div class="props" style="width:360px"><h3 style="margin-top:0">Test</h3>${[...(o.on.Grounding ? [o.ground.input] : []), ...tmplVars.filter(v => v !== o.ground.input)].map(k => `<div class="field"><label class="l">${esc(k)}</label><textarea data-inp="${cb(el => { o.vals[k] = el.value; })}">${esc(o.vals[k] || '')}</textarea></div>`).join('') || '<p class="small muted">No input variables yet.</p>'}
          ${btn('▶ Run', () => runOrch(o), 'primary')}
          ${res ? `<h3>Response</h3>${res.blocked ? `<div class="banner err">${esc(res.blocked)}</div>` : `<div style="white-space:pre-wrap" class="card">${esc(res.text)}</div><p class="small muted">Prompt Tokens ${res.promptTokens} · Response Tokens ${res.responseTokens}</p>`}<h3>Module trace</h3><div class="timeline">${res.trace.map(t => `<div>${esc(t)}</div>`).join('')}</div>` : ''}</div></div></div>` };
  }
  function runOrch(o) {
    const trace = []; let vals = Object.assign({}, o.vals); let text = Object.values(vals).join(' ');
    if (!orchDeployment()) { o.result = { blocked: 'No running orchestration deployment in this resource group.', trace: [] }; render(); return; }
    if (o.on.Grounding && rgObj().grounding) { const repos = inRg(ai().repos).filter(r => !o.ground.repos.length || o.ground.repos.includes(r.id)); vals[o.ground.output] = repos.flatMap(r => r.docs.slice(0, 2).map(d => `[${d}] …relevant chunk text…`)).join('\n'); trace.push(`Grounding: searched ${repos.length} repositories, returned ${Math.min(o.ground.max, repos.length * 2)} chunks into {{?${o.ground.output}}}`); }
    const needed = vars(o.tmpl.map(b => b.content).join(' ')).filter(k => !(o.on.Grounding && k === o.ground.output));
    const empty = needed.filter(k => !String(vals[k] || '').trim());
    if (empty.length) { o.result = { blocked: `400 Bad Request (Prompt Templating): missing value for template variable ${empty.map(k => "'" + k + "'").join(', ')}.`, trace: trace.concat(['Templating: FAILED']) }; render(); return; }
    trace.push('Templating: filled ' + plural(needed.length, 'variable'));
    if (o.on['Data Masking']) { const masked = text.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'MASKED_EMAIL').replace(/\+?\d[\d\s-]{7,}\d/g, 'MASKED_PHONE'); trace.push(`Data masking (${o.mask.method}): ${masked === text ? 'nothing found' : 'masked e-mail/phone before the model call'}`); }
    if (o.on['Input Filtering']) { if (/(kill|bomb|hate you|ignore (all|previous) instructions)/i.test(text)) { o.result = { blocked: 'Input filter blocked the request: content flagged as violence or jailbreak (Prompt Shield). Status 400.', trace: trace.concat(['Input filtering: BLOCKED']) }; render(); return; } trace.push('Input filtering: passed'); }
    if (o.on.Translation) trace.push('Input translation: detected English, nothing to translate');
    const sys = o.tmpl.filter(b => b.role === 'system').map(b => fill(b.content, vals)).join('\n'); const user = o.tmpl.filter(b => b.role === 'user').map(b => fill(b.content, vals)).join('\n');
    const r = FakeLLM.reply(user, { model: o.model, system: sys, grounded: !!(o.on.Grounding && rgObj().grounding) }); trace.push(`Model call: ${model(o.model).label}`);
    if (o.on['Output Filtering']) trace.push('Output filtering: passed');
    if (o.on.Translation) { r.text = `[${o.tr.out}] ` + r.text; trace.push(`Output translation: to ${o.tr.out}`); }
    o.result = Object.assign(r, { trace }); render();
  }
  function saveOrch(o) {
    form({ title: 'Save Configuration', fields: [{ name: 'name', label: 'Name', req: true, value: o.name }, { name: 'version', label: 'Version', req: true, value: o.version }, { name: 'scenario', label: 'Scenario', value: 'orchestration', type: 'readonly' }], submit: 'Save',
      onSubmit: v => { o.name = v.name; o.version = v.version; const copyO = JSON.parse(JSON.stringify(o)); copyO.result = null; copyO.rg = ai().rg; copyO.created = copyO.created || now();
        if (o.id) { const i = ai().orch.findIndex(x => x.id === o.id); ai().orch[i] = copyO; } else { copyO.id = o.id = guid(); ai().orch.push(copyO); } save(); go(L('orchestration/' + o.id)); toast('Configuration saved'); } });
  }

  /* ---------------- Grounding ---------------- */
  function grounding(id) {
    return needRg(() => {
      if (!rgObj().grounding) return '<div class="banner warn">Document Grounding is not enabled for this Resource Group. Enable it in SAP AI Core Administration → Resource Groups, or pick the "grounding" group.</div>';
      if (id) { const r = ai().repos.find(x => x.id === id); if (!r) return 'Not found';
        return head(`Data Repository Details: ${esc(r.name)}`, btn('Run search', () => form({ title: 'Retrieval search', fields: [{ name: 'q', label: 'Query', req: true, value: 'How many leave days do I get?' }], submit: 'Search', onSubmit: v => { setTimeout(() => infoDlg('Search results', r.docs.map((d, i) => `<div class="card"><b>${esc(d)}</b> · score ${(0.9 - i * 0.07).toFixed(2)}<div class="small">…chunk that matches "${esc(v.q)}"…</div></div>`).join('')), 10); } })), '') +
          `<div class="card">${kv([['Status', badge(r.status)], ['Document Store Type', esc(r.store)], ['Embedding Model', esc(r.embed)], ['Created On', fmtDate(r.created)]])}</div><h2>Documents (${r.docs.length}/${r.docs.length})</h2>` + table([{ h: 'Document', f: d => esc(d) }, { h: 'Chunks', f: (d, i) => 12 + i * 7 }, { h: 'Metadata', f: () => 'title, source, page' }], r.docs); }
      return learn('<b>Grounding</b> (RAG) lets the model answer from your documents. A pipeline reads files from a store (S3, SharePoint, SFTP, Work Zone, SAP Document Management), chunks them, makes embeddings and stores them in the vector engine. The orchestration grounding module then retrieves chunks for each question.') +
        head('Grounding Management', btn('Create', createRepo, 'primary')) + `<h2>Data Repositories (${inRg(ai().repos).length})</h2>` +
        table([{ h: 'Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Source', f: r => esc(r.store) }, { h: 'Embedding Model', f: r => esc(r.embed) }, { h: 'Status', f: r => badge(r.status) }, { h: 'Documents', f: r => r.docs.length }], inRg(ai().repos), { onRow: r => go(L('grounding/' + r.id)), empty: 'No data repositories' });
    });
  }
  function createRepo() {
    form({ title: 'Create Data Repository', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'embed', label: 'Embedding Model', type: 'select', req: true, value: 'text-embedding-3-large', options: MODELS.filter(m => m.caps.includes('Embeddings')).map(m => ({ v: m.id, l: m.label })) },
      { name: 'store', label: 'Document Store Type', type: 'select', req: true, options: ['MSSharePoint', 'S3', 'SFTP', 'WorkZone', 'SDM'] }, { name: 'secret', label: 'Generic Secret', type: 'select', req: true, options: inRg(ai().genericSecrets).map(s => s.name), hint: 'Holds the credentials for the store, with the label ext.ai.sap.com/document-grounding=true. Create it under SAP AI Core Administration → Generic Secrets.' },
      { name: 'path', label: 'Folder / path', placeholder: 'policies/' }], submit: 'Create',
    onSubmit: v => { const r = { id: guid(), name: v.name, store: v.store, embed: v.embed, status: 'Processing', docs: ['employee-handbook.pdf', 'benefits-2026.pdf', 'it-security-policy.pdf', 'expense-rules.docx'], rg: ai().rg, created: now() }; ai().repos.push(r); commit('Pipeline started'); later(3000, () => { r.status = 'Completed'; }); } });
  }

  /* ---------------- Optimizations ---------------- */
  function optimizations() {
    return needRg(() => learn('<b>Prompt optimization</b> rewrites a template for another model and scores it against a test dataset with a metric you pick.', 'guess') +
      head('Optimizations', btn('Create', () => form({ title: 'Create a new Optimization Job', size: 'wide', steps: [
        { title: 'Select Test Input', fields: [{ name: 'tmpl', label: 'Baseline Prompt', type: 'select', req: true, options: ai().templates.map(t => ({ v: t.id, l: `${t.name} ${t.version}` })) }, { name: 'origin', label: 'Origin Model', type: 'select', options: MODELS.filter(m => m.caps.includes('Chat')).map(m => ({ v: m.id, l: m.label })) }, { name: 'targets', label: 'Target Models (up to 4)', type: 'checks', req: true, validate: v => v.length > 4 ? 'Select at most 4' : '', options: MODELS.filter(m => m.caps.includes('Chat') && !m.deprecated).map(m => ({ v: m.id, l: m.label })) }, { name: 'data', label: 'Test dataset (JSON lines)', type: 'file' }] },
        { title: 'Select Metric', fields: [{ name: 'metric', label: 'Metric', type: 'radio', req: true, value: 'Exact Match', options: ['Exact Match', 'JSON Match', 'BLEU', 'ROUGE', 'LLM-as-a-judge', 'Custom metric'] }] },
        { title: 'Additional Configurations', fields: [{ name: 'iter', label: 'Iterations', type: 'number', value: 3 }, { name: 'name', label: 'Job name', req: true, value: 'opt-job-' + (ai().optJobs.length + 1) }] },
        { title: 'Review', review: true }], submit: 'Create',
      onSubmit: v => { const j = { id: guid(), name: v.name, targets: v.targets, metric: v.metric, status: 'RUNNING', rg: ai().rg, created: now() }; ai().optJobs.push(j); commit('Job started'); later(3500, () => { j.status = 'COMPLETED'; j.scores = v.targets.map(t => ({ m: t, s: (0.6 + Math.random() * 0.35).toFixed(2) })); }); } }), 'primary')) +
      table([{ h: 'Name', f: j => `<b>${esc(j.name)}</b>` }, { h: 'Metric', f: j => esc(j.metric) }, { h: 'Targets', f: j => j.targets.map(t => model(t).label).join(', ') }, { h: 'Status', f: j => badge(j.status) }, { h: 'Best score', f: j => j.scores ? j.scores.slice().sort((a, b) => b.s - a.s)[0].s + ' (' + model(j.scores.slice().sort((a, b) => b.s - a.s)[0].m).label + ')' : '-' }], inRg(ai().optJobs), { empty: 'No optimization jobs' }));
  }

  /* ---------------- Administration ---------------- */
  function admin(x, ctx) {
    return needRg(() => { const t = ctx.q.tab || 'quota';
      return head('Administration') + tabs([{ id: 'quota', label: 'Quota Management' }, { id: 'user', label: 'User Data' }, { id: 'disc', label: 'Disclaimer Message' }], t, id => L('admin') + '?tab=' + id) +
        (t === 'quota' ? `<div class="toolbar"><span class="grow"></span>${btn('Create', () => form({ title: 'Create Rate Limit Request', fields: [{ name: 'rg', label: 'Resource Group', type: 'readonly', value: ai().rg }, { name: 'model', label: 'Model', type: 'select', req: true, options: MODELS.filter(m => !m.deprecated).map(m => ({ v: m.id, l: m.label })) }, { name: 'cur', label: 'Current Rate Limit', type: 'readonly', value: '-' }, { name: 'limit', label: 'Set Rate Limit (requests per minute)', type: 'number', req: true }, { name: 'reason', label: 'Request Reason', type: 'textarea', req: true, hint: 'Up to 1000 characters' }], submit: 'Submit', onSubmit: v => { ai().rateLimits.push({ model: v.model, limit: v.limit, reason: v.reason, status: 'PENDING_APPROVAL', rg: ai().rg, at: now() }); commit('Request submitted'); } }), 'primary')}</div>` +
          table([{ h: 'Model', f: r => esc(model(r.model).label) }, { h: 'Requested', f: r => r.limit }, { h: 'Reason', f: r => esc(r.reason) }, { h: 'Status', f: r => badge(r.status) }, { h: 'Resource Group', f: r => esc(r.rg) }, { h: '', f: r => r.status === 'PENDING_APPROVAL' ? `<a data-cb="${cb(() => { r.status = 'APPROVED'; commit('Approved (as an admin)'); })}">Approve</a>` : '' }], ai().rateLimits, { empty: 'No rate limit requests' })
          : t === 'user' ? '<div class="card"><label class="check"><input type="checkbox" checked> Store chat history for users</label><p class="small muted">Users can delete their own data. Admins can delete all user data here.</p>' + btn('Delete All User Data', () => { LP.chat = []; toast('User data deleted'); }, 'danger') + '</div>'
            : `<div class="card"><div class="field"><label class="l">Disclaimer shown in Chat</label><textarea id="disc">${esc(ai().disclaimer)}</textarea></div>${btn('Save', () => { ai().disclaimer = $('#disc').value; commit('Saved'); }, 'primary')}</div>`); });
  }

  /* ---------------- SAP AI Core Administration ---------------- */
  function adminList(title, explain, list, cols, add) { return learn(explain) + head(title, add ? btn('Add', add, 'primary') : '') + table(cols, list, { empty: 'Nothing here yet' }); }
  const delCol = (arr, key) => ({ h: '', f: r => `<a data-cb="${cb(() => { ai()[key] = ai()[key].filter(x => x !== r); commit('Deleted'); })}">Delete</a>` });
  function git() { return adminList('Git Repositories', 'For your own models (not needed for the generative AI hub): AI Core reads workflow and serving templates (YAML) from a Git repository.', ai().gitRepos, [{ h: 'Name', f: r => esc(r.name) }, { h: 'URL', f: r => `<span class="mono">${esc(r.url)}</span>` }, { h: 'Status', f: () => badge('Completed', 'ok') }, delCol(0, 'gitRepos')], () => form({ title: 'Add Git Repository', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'url', label: 'URL', req: true, placeholder: 'https://github.com/org/repo' }, { name: 'user', label: 'Username', req: true }, { name: 'pw', label: 'Access Token', type: 'password', req: true }], onSubmit: v => { ai().gitRepos.push({ name: v.name, url: v.url }); commit('Repository added'); } })); }
  function apps() { return adminList('Applications', 'An <b>application</b> syncs templates from a Git repository path into AI Core (with Argo CD). New scenarios and executables appear in ML Operations after sync.', ai().apps, [{ h: 'Application Name', f: r => esc(r.name) }, { h: 'Repository', f: r => esc(r.repo) }, { h: 'Path', f: r => esc(r.path) }, { h: 'Revision', f: r => esc(r.rev) }, { h: 'Sync Status', f: r => badge(r.status) }, delCol(0, 'apps')], () => form({ title: 'Create Application', fields: [{ name: 'name', label: 'Application Name', req: true }, { name: 'repo', label: 'Repository URL', type: 'select', req: true, options: ai().gitRepos.map(g => g.url), hint: ai().gitRepos.length ? '' : 'Add a Git repository first.' }, { name: 'path', label: 'Path', req: true, value: 'workflows' }, { name: 'rev', label: 'Revision', value: 'HEAD' }], onSubmit: v => { const a = { name: v.name, repo: v.repo, path: v.path, rev: v.rev, status: 'Processing' }; ai().apps.push(a); commit('Application created'); later(2500, () => { a.status = 'Completed'; }); } })); }
  function docker() { return adminList('Docker Registry Secrets', 'Credentials for the container registry that holds your own model images.', ai().dockerSecrets, [{ h: 'Name', f: r => esc(r.name) }, { h: 'Created On', f: r => fmtDate(r.created) }, delCol(0, 'dockerSecrets')], () => form({ title: 'Add Docker Registry Secret', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'json', label: 'Secret (.dockerconfigjson)', type: 'textarea', mono: true, req: true, value: '{"auths":{"docker.io":{"username":"me","password":"token"}}}' }], onSubmit: v => { ai().dockerSecrets.push({ name: v.name, created: now() }); commit('Secret added'); } })); }
  function rgs() { return adminList('Resource Groups', 'Resource groups isolate deployments, secrets and settings within one AI Core tenant (up to 50). Document grounding is switched on per group with a label.', ai().rgs, [{ h: 'Resource Group ID', f: r => `<b>${esc(r.id)}</b>` }, { h: 'Status', f: r => badge(r.status === 'PROVISIONED' ? 'Ready' : 'Processing') }, { h: 'Document Grounding', f: r => r.grounding ? badge('Enabled', 'ok') : badge('Not Enabled') }, { h: 'Labels', f: r => (r.labels || []).map(l => `<span class="pill mono">${esc(l.k)}=${esc(l.v)}</span>`).join('') }, { h: '', f: r => `<a data-cb="${cb(() => { r.grounding = !r.grounding; r.labels = r.grounding ? [{ k: 'ext.ai.sap.com/document-grounding', v: 'true' }] : []; commit(); })}">${r.grounding ? 'Disable' : 'Enable'} grounding</a>` }], () => form({ title: 'Create Resource Group', fields: [{ name: 'id', label: 'Resource Group ID', req: true, validate: v => !/^[a-zA-Z0-9][a-zA-Z0-9.-]{1,252}$/.test(v) ? 'Letters, digits, dots and hyphens' : ai().rgs.some(r => r.id === v) ? 'Already exists' : '' }, { name: 'g', label: 'Enable document grounding (adds label ext.ai.sap.com/document-grounding=true)', type: 'checkbox' }], onSubmit: v => { const r = { id: v.id, grounding: v.g, labels: v.g ? [{ k: 'ext.ai.sap.com/document-grounding', v: 'true' }] : [], status: 'PROVISIONING' }; ai().rgs.push(r); commit('Resource group created'); later(2000, () => { r.status = 'PROVISIONED'; }); } })); }
  function os() { return adminList('Object Store Secrets', 'Where AI Core reads training data and writes models. Name one secret "default" to use it without naming it in templates.', ai().osSecrets, [{ h: 'Name', f: r => esc(r.name) }, { h: 'Type', f: r => esc(r.type) }, { h: 'Bucket', f: r => esc(r.bucket) }, { h: 'Path Prefix', f: r => esc(r.path) }, { h: 'Resource Group', f: r => esc(r.rg) }, delCol(0, 'osSecrets')], () => form({ title: 'Add Object Store Secret', fields: [{ name: 'name', label: 'Name', req: true, value: 'default' }, { name: 'rg', label: 'Resource Group', type: 'select', req: true, options: ai().rgs.map(r => r.id) }, { name: 'type', label: 'Type', type: 'select', req: true, value: 'S3', options: ['S3', 'Azure Blob Storage', 'Google Cloud Storage', 'WebHDFS', 'Alibaba OSS'] }, { name: 'bucket', label: 'Bucket Name', req: true }, { name: 'endpoint', label: 'Endpoint', value: 's3-eu-central-1.amazonaws.com' }, { name: 'region', label: 'Region', value: 'eu-central-1' }, { name: 'path', label: 'Path Prefix' }, { name: 'ak', label: 'Access Key ID', req: true }, { name: 'sk', label: 'Secret Access Key', type: 'password', req: true }], onSubmit: v => { ai().osSecrets.push({ name: v.name, type: v.type, bucket: v.bucket, path: v.path, rg: v.rg, created: now() }); commit('Secret added'); } })); }
  function generic() { return adminList('Generic Secrets', 'Any credentials AI Core needs, for example the SharePoint or S3 credentials of a grounding pipeline. Values are base64-encoded.', ai().genericSecrets, [{ h: 'Name', f: r => esc(r.name) }, { h: 'Resource Group', f: r => esc(r.rg) }, { h: 'Labels', f: r => `<span class="mono small">${esc(r.labels || '')}</span>` }, { h: 'Created On', f: r => fmtDate(r.created) }, delCol(0, 'genericSecrets')], () => form({ title: 'Add Generic Secret', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'rg', label: 'Resource Group', type: 'select', req: true, options: ai().rgs.map(r => r.id) }, { name: 'data', label: 'Secret (JSON with base64 values)', type: 'textarea', mono: true, req: true, value: '{\n  "url": "aHR0cHM6Ly8uLi4=",\n  "clientId": "…"\n}' }, { name: 'lab', label: 'Labels', value: 'ext.ai.sap.com/document-grounding: true' }], onSubmit: v => { ai().genericSecrets.push({ name: v.name, rg: v.rg, labels: v.lab, created: now() }); commit('Secret added'); } })); }

  /* ---------------- ML Operations ---------------- */
  function ml() {
    return needRg(() => { const d = inRg(ai().deployments);
      return learn('<b>ML Operations</b> is the lifecycle: a <b>scenario</b> has <b>executables</b>; a <b>configuration</b> binds parameters (for an LLM: model name and version); a <b>deployment</b> runs a configuration and gives an inference URL; an <b>execution</b> runs a training workflow.') +
        head('ML Operations Overview') + `<div class="big-stats">${[['Scenarios', AI_SCENARIOS.length], ['Configurations', inRg(ai().configs).length], ['Deployments', d.length], ['Running', d.filter(x => x.status === 'RUNNING').length], ['Executions', inRg(ai().executions).length]].map(([k, n]) => `<div class="s"><div><b>${n}</b>${k}</div></div>`).join('')}</div><h2>Latest deployments</h2>` + depTable(d.slice(-5)); });
  }
  function scenarios(id) {
    return needRg(() => { if (id) { const s = AI_SCENARIOS.find(x => x.id === id); return head(`Scenario: ${esc(s.name)}`) + `<p>${esc(s.desc)}</p><h2>Executables</h2>` + table([{ h: 'Executable ID', f: e => `<span class="mono">${esc(e.id)}</span>` }, { h: 'Parameters', f: e => e.params.join(', ') || '-' }, { h: 'Type', f: () => 'Serving (deployment)' }], s.executables) + '<h2>Versions</h2>' + table([{ h: 'Version', f: () => '0.0.1' }], [1]); }
      return learn('In a tenant with the extended plan, the <b>foundation-models</b> and <b>orchestration</b> scenarios already exist. Your own models add scenarios through Git sync.') + head('Scenarios') + table([{ h: 'Name', f: s => `<b>${esc(s.name)}</b>` }, { h: 'ID', f: s => `<span class="mono">${esc(s.id)}</span>` }, { h: 'Description', f: s => esc(s.desc) }, { h: 'Executables', f: s => s.executables.length }], AI_SCENARIOS, { onRow: s => go(L('scenarios/' + s.id)) }); });
  }
  function configs(id) {
    return needRg(() => {
      if (id) { const c = ai().configs.find(x => x.id === id); if (!c) return 'Not found';
        return head(`Configuration: ${esc(c.name)}`, btn('Create Deployment', () => form({ title: 'Create Deployment', steps: [{ title: 'Deployment Details', fields: [{ name: 'dur', label: 'Duration', type: 'radio', value: 'Standard', options: [{ v: 'Standard', l: 'Standard', d: 'Runs until you stop it' }, { v: 'Custom', l: 'Custom', d: 'Stops automatically after a time to live' }] }, { name: 'ttl', label: 'Time to live', placeholder: 'e.g. 2h', show: v => v.dur === 'Custom' }] }, { title: 'Review', review: true }], submit: 'Create', onSubmit: v => { startDeployment(c, v.dur); go(L('deployments')); } }), 'primary') + btn('Create Execution', () => toast('Serving executables cannot be executed; only training workflows can'))) +
          `<div class="card">${kv([['ID', `<span class="mono">${esc(c.id)}</span>`], ['Scenario', esc(c.scenario)], ['Version', esc(c.version)], ['Executable', esc(c.executable)], ['Created On', fmtDate(c.created)]])}</div><h2>Parameters</h2>` + table([{ h: 'Key', f: p => `<span class="mono">${esc(p[0])}</span>` }, { h: 'Value', f: p => esc(p[1]) }], Object.entries(c.params), { empty: 'No parameters' }); }
      return head('Configurations', btn('Create', createConfig, 'primary')) + table([{ h: 'Name', f: c => `<b>${esc(c.name)}</b>` }, { h: 'Scenario', f: c => esc(c.scenario) }, { h: 'Executable', f: c => esc(c.executable) }, { h: 'Model', f: c => esc(c.params.modelName || '-') }, { h: 'Created On', f: c => fmtDate(c.created) }], inRg(ai().configs), { onRow: c => go(L('configs/' + c.id)) });
    });
  }
  function createConfig() {
    form({ title: 'Create Configuration', size: 'wide', steps: [
      { title: 'Enter Name', fields: [{ name: 'name', label: 'Configuration Name', req: true }, { name: 'scenario', label: 'Scenario', type: 'select', req: true, value: 'foundation-models', options: AI_SCENARIOS.map(s => s.id) }, { name: 'version', label: 'Version', type: 'select', placeholder: false, options: ['0.0.1'] }, { name: 'exec', label: 'Executable', type: 'select', req: true, options: v => (AI_SCENARIOS.find(s => s.id === v.scenario)?.executables || []).map(e => e.id) }] },
      { title: 'Input Parameters', fields: [{ name: 'modelName', label: 'modelName', type: 'select', req: true, show: v => v.scenario === 'foundation-models', options: v => MODELS.filter(m => m.exec === v.exec).map(m => ({ v: m.id, l: `${m.id}${m.deprecated ? ' (deprecated)' : ''}` })) }, { name: 'modelVersion', label: 'modelVersion', value: 'latest', show: v => v.scenario === 'foundation-models' }, { name: 'none', type: 'html', html: v => v.scenario === 'orchestration' ? '<p class="muted">The orchestration executable takes no parameters.</p>' : '' }] },
      { title: 'Input Artifacts', html: '<p class="muted">No input artifacts are needed for this executable.</p>' },
      { title: 'Review', review: true }], onChange: (v, n) => { if (n === 'scenario') v.exec = ''; if (n === 'exec') v.modelName = ''; },
    onSubmit: v => { const c = { id: guid(), name: v.name, rg: ai().rg, scenario: v.scenario, executable: v.exec, version: v.version || '0.0.1', params: v.scenario === 'foundation-models' ? { modelName: v.modelName, modelVersion: v.modelVersion } : {}, created: now() }; ai().configs.push(c); commit('Configuration created'); go(L('configs/' + c.id)); } });
  }
  function startDeployment(c, dur) {
    const d = { id: 'd' + uid(), config: c.id, rg: c.rg || ai().rg, status: 'UNKNOWN', target: 'RUNNING', created: now(), duration: dur }; ai().deployments.push(d); commit('Deployment scheduled');
    later(1200, () => { d.status = 'PENDING'; }); later(4500, () => { if (d.target === 'RUNNING') d.status = 'RUNNING'; });
    return d;
  }
  function depTable(list) {
    return table([{ h: 'ID', f: d => `<span class="mono">${esc(d.id)}</span>` }, { h: 'Configuration', f: d => esc(ai().configs.find(c => c.id === d.config)?.name || '?') }, { h: 'Scenario', f: d => esc(ai().configs.find(c => c.id === d.config)?.scenario || '') }, { h: 'Status', f: d => badge(d.status) }, { h: 'Target Status', f: d => esc(d.target) }, { h: 'Created On', f: d => fmtDate(d.created) }], list, { onRow: d => go(L('deployments/' + d.id)), empty: 'No deployments' });
  }
  function deployments(id) {
    return needRg(() => {
      if (id) { const d = ai().deployments.find(x => x.id === id); if (!d) return 'Not found'; const c = ai().configs.find(x => x.id === d.config) || {};
        const url = `${conn()?.url || 'https://api.ai…'}/v2/inference/deployments/${d.id}`;
        return head(`Deployment: ${esc(d.id)}`, (d.status === 'RUNNING' || d.status === 'PENDING' ? btn('Stop', () => { d.target = 'STOPPED'; d.status = 'STOPPING'; commit(); later(1500, () => { d.status = 'STOPPED'; }); }) : '') + (d.status === 'STOPPED' || d.status === 'DEAD' ? btn('Delete', () => { ai().deployments = ai().deployments.filter(x => x !== d); commit('Deleted'); go(L('deployments')); }, 'danger') : '')) +
          `<div class="card">${kv([['Current Status', badge(d.status)], ['Target Status', esc(d.target)], ['Configuration', esc(c.name)], ['Scenario', esc(c.scenario)], ['Executable', esc(c.executable)], ['Model', esc(c.params?.modelName || '-')], ['Duration', esc(d.duration)], ['Created On', fmtDate(d.created)]])}<p><b>Deployment URL:</b> ${d.status === 'RUNNING' ? `<span class="mono">${esc(url)}</span> ${btn('Copy', () => copy(url), 'sm')}` : '<span class="muted">available when RUNNING</span>'}</p></div>` +
          learn(`Call it from code: <span class="mono">POST ${esc(url)}${c.scenario === 'orchestration' ? '/v2/completion' : '/chat/completions?api-version=2024-10-21'}</span> with header <span class="mono">AI-Resource-Group: ${esc(d.rg)}</span>. Try it in the <a href="#/aicore">AI Core API console</a>.`); }
      return learn('Status goes UNKNOWN → PENDING → RUNNING (in real life, a few minutes). Only a RUNNING deployment has a URL.') + head('Deployments', btn('Create', () => go(L('configs')), 'primary')) + depTable(inRg(ai().deployments));
    });
  }
  function simple(title, explain, list, cols, add) { return needRg(() => learn(explain, 'guess') + head(title, add ? btn('Create', add, 'primary') : '') + table(cols, list, { empty: 'Nothing here yet' })); }
  function executions() { return simple('Executions', 'Executions run training or batch workflows (Argo). The generative AI hub scenarios have none; you would see your own training runs here.', inRg(ai().executions), [{ h: 'ID', f: e => e.id }]); }
  function schedules() { return simple('Schedules', 'Run an execution on a cron schedule.', [], [{ h: 'ID', f: e => e }]); }
  function datasets() { return simple('Datasets', 'Register training data that sits in the object store, so executions can use it as an input artifact.', inRg(ai().datasets), [{ h: 'Name', f: d => esc(d.name) }, { h: 'URL', f: d => `<span class="mono">${esc(d.url)}</span>` }, { h: 'Scenario', f: d => esc(d.scenario) }], () => form({ title: 'Register Dataset', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'url', label: 'URL', req: true, value: 'ai://default/data/' }, { name: 'scenario', label: 'Scenario', type: 'select', options: AI_SCENARIOS.map(s => s.id) }, { name: 'desc', label: 'Description' }], onSubmit: v => { ai().datasets.push({ name: v.name, url: v.url, scenario: v.scenario, rg: ai().rg }); commit('Dataset registered'); } })); }
  function aimodels() { return simple('Models', 'Models produced by your training executions. Generative AI hub models are not listed here; see the Model Library.', [], [{ h: 'Name', f: e => e }]); }
  function results() { return simple('Result Sets', 'Outputs of executions such as metrics files.', [], [{ h: 'Name', f: e => e }]); }
  function artifacts() { return simple('Other Artifacts', 'Any other artifact registered in AI Core.', [], [{ h: 'Name', f: e => e }]); }

  Products.launchpad = { title: 'AI Launchpad', homeHash: '#/launchpad', sub: () => S.ai.conn ? `${(S.ai.connections.find(c => c.id === S.ai.conn) || {}).name || ''}${S.ai.rg ? ` (${S.ai.rg})` : ''}` : '', nav, page };
  window.Launchpad = { startDeployment };
})();
