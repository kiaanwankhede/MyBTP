/* SAP AI Launchpad: Prompt Editor and Prompt Management.
   Sources: SAP Help "Prompt Experimentation", "Save a Template", "View a Saved Template", "Edit a Saved Template", "Delete a Template",
   "View a Saved Prompt", "Delete Prompts" and "Create a Disclaimer" (Cloud edition, Dec 2026) with their screenshots (Templates list,
   Prompts tab, Information notice, Template Details, Parameters (5), the deleted-model warning); the class screenshots
   launchpad-prompt-scope-refusal, launchpad-prompt-system-user, launchpad-prompt-variables, launchpad-save-template,
   launchpad-save-major-version, launchpad-save-error and launchpad-prompt-management (MyNotes books/sap-ai/images); and the SAP AI Core
   prompt registry, where saving the same name, version and scenario again adds a revision to that template's history. */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui;
  const LIMIT = 5 * 1048576;
  const DEFAULT_MODEL = 'anthropic--claude-4.5-haiku';
  const HAIKU = 'anthropic--claude-4.5-haiku@1';
  const FILES = U.peFiles = U.peFiles || {}; // images and PDFs stay in memory only
  const enc = new TextEncoder(); const byteLen = s => enc.encode(String(s || '')).length;
  const fileBytes = f => Math.ceil((f.size || 0) * 4 / 3);
  const ROLES = ['user', 'assistant', 'system'];
  const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const mLabel = m => `${m.label} (${m.version})`;
  const usable = m => !!m && m.provider !== '?' && m.orch && m.caps.includes('Text Generation');
  let busy = false; let persistT = 0;
  const persist = () => { clearTimeout(persistT); persistT = setTimeout(save, 400); };

  /* ---------- dates as the launchpad shows them: "today 15:53:58", "11 Sept 2026, 05:57:21" ---------- */
  LP.ts = iso => {
    const d = new Date(iso); if (!iso || isNaN(d)) return '';
    const n = new Date(); const y = new Date(n); y.setDate(n.getDate() - 1);
    const t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    if (d.toDateString() === n.toDateString()) return `today ${t}`;
    if (d.toDateString() === y.toDateString()) return `yesterday ${t}`;
    return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  };

  /* ---------- templates: one item per name, version, scenario and access level; every save adds a revision ---------- */
  const REV = ['messages', 'defaults', 'model', 'params', 'stream', 'tools', 'rf', 'tags', 'notes'];
  const headRev = t => t.revs[t.revs.length - 1];
  // the item keeps a copy of its newest revision, so other screens (Chat, Orchestration, the AI API console) can read t.messages
  function mirror(t) { const h = headRev(t); t.id = h.id; t.created = h.created; t.modified = h.created; REV.forEach(k => { t[k] = h[k]; }); return t; }
  const visible = () => { const a = ai(); return (a.templates || []).filter(t => t.revs && (t.rg === a.rg || t.access === 'Tenant')); };
  LP.templates = visible; LP.mirrorTemplate = mirror;
  const prompts = () => (ai().prompts || []).filter(p => p.rg === ai().rg);

  /* ---------- seed data: the class template "tour" in three versions, and templates that show variables, tools, response formats,
     a declarative template from Git and a template whose model was deleted ---------- */
  const TOOL_INV = { type: 'function', function: { name: 'get_inventory_quantity', description: 'Check available quantity for a product ID.', strict: true, parameters: { type: 'object', properties: { product_id: { type: 'integer' } }, required: ['product_id'], additionalProperties: false } } };
  const TOOL_ORDER = { type: 'function', function: { name: 'get_order_status', description: 'Get the delivery status of a customer order.', strict: true, parameters: { type: 'object', properties: { order_id: { type: 'string', description: 'The order number' } }, required: ['order_id'], additionalProperties: false } } };
  const RF_FACILITY = { name: 'facility_output', strict: true, schema: { type: 'object', properties: { urgency: { type: 'string', description: 'The urgency of the request', enum: ['high', 'medium', 'low'] }, sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
    categories: { type: 'object', properties: { emergency_repair_services: { type: 'boolean' }, routine_maintenance_requests: { type: 'boolean' } }, required: ['emergency_repair_services', 'routine_maintenance_requests'], additionalProperties: false } }, required: ['urgency', 'sentiment', 'categories'], additionalProperties: false } };
  const RF_MSG = { name: 'message_analysis', strict: true, schema: { type: 'object', properties: { category: { type: 'string', enum: ['complaint', 'question', 'order', 'feedback'] }, urgency: { type: 'string', enum: ['high', 'medium', 'low'] }, sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] }, summary: { type: 'string' } }, required: ['category', 'urgency', 'sentiment', 'summary'], additionalProperties: false } };
  const J = o => JSON.stringify(o, null, 2);
  const ago = (days, h, m, s) => { const x = new Date(); x.setDate(x.getDate() - days); x.setHours(h, m, s, 0); return x.toISOString(); };
  const S1 = 'You are a tour guide. You answer questions about tourism and travel.';
  const S2 = "You are a tour guidance system, you answer users question around tourism and travel. You don't answer anything else, and refuse saying it is outside your scope";
  const S3 = 'You are a tour guide. You answer questions about tourism and travel, including how safe a destination is and its crime rate. For any other topic, say that it is outside your scope.';
  const PARIS = '- The Eiffel Tower and the Louvre are the best-known sights\n- The city is famous for cafés, bakeries and fine dining\n- Spring and early autumn are the best times to visit\n- The metro reaches almost every part of the city\n- Montmartre and the Seine banks are lovely for walks';
  const V = { get gpt() { return model('gpt-5.4').key; }, get mini() { return model('gpt-5-mini').key; }, get sonnet() { return model('anthropic--claude-4.6-sonnet').key; }, get gemini() { return model('gemini-3.5-flash').key; } };
  function seedTemplates() {
    const r = (days, h, m, s, o) => Object.assign({ id: guid(), created: ago(days, h, m, s), defaults: {}, model: HAIKU, params: {}, stream: true, tools: [], rf: '', tags: [], notes: '' }, o);
    const T = (name, version, scenario, o, revs) => mirror(Object.assign({ tid: uid('t'), name, version, scenario, access: 'Resource Group', rg: 'grounding', managedBy: 'imperative', revs }, o));
    const sys = c => ({ role: 'system', content: c }), user = c => ({ role: 'user', content: c }), asst = c => ({ role: 'assistant', content: c });
    return [
      T('tour', '1.0.0', 'foundation-models', {}, [r(9, 10, 12, 41, { messages: [sys(S1)] }), r(9, 10, 48, 5, { messages: [sys(S2)] })]),
      T('tour', '1.0.2', 'foundation-models', {}, [r(9, 11, 20, 33, { messages: [sys(S3)], notes: 'Wider scope: safety and crime rate questions are travel questions too.' })]),
      T('tour', '2.0.0', 'foundation-models', {}, [r(8, 15, 53, 58, { messages: [sys(S2), user('Plan {{?days}} days in {{?dest}}.')], defaults: { days: '5', dest: 'goa' }, tags: ['class'] })]),
      T('few-shot-paris', '1.0.0', 'foundation-models', {}, [r(7, 9, 5, 12, { messages: [user('Tell me about Paris'), asst(PARIS), user('Tell me about {{?place}}')], defaults: { place: 'India' }, notes: 'One-shot example: the answer copies the shape of the Paris example.' })]),
      T('inventory-agent', '1.0.0', 'foundation-models', {}, [r(3, 14, 2, 47, { model: V.gpt, messages: [sys('You are a warehouse assistant. Use the tools to answer questions about stock and orders.'), user('How many units of product {{?product_id}} are in stock?')], defaults: { product_id: '4711' }, tools: [J(TOOL_INV), J(TOOL_ORDER)], tags: ['tools'] })]),
      T('facility-triage', '1.0.0', 'foundation-models', {}, [r(2, 16, 40, 9, { model: V.mini, messages: [sys('You triage requests from the facility management mailbox. Classify each request.'), user('{{?request}}')], defaults: { request: 'The air conditioning in meeting room 3 is leaking water onto the floor.' }, rf: J(RF_FACILITY), tags: ['response-format'] })]),
      T('message-analyzer', '1.0.0', 'orchestration', { access: 'Tenant', rg: 'default' }, [r(6, 8, 30, 0, { model: V.mini, messages: [sys('You are a customer support assistant. Read the customer message and classify it.'), user('Customer message: {{?customer_message}}')], rf: J(RF_MSG), tags: ['support'] })]),
      T('multi_task', '1.1.1', 'multi-task-processing', { access: 'Tenant', rg: 'default', managedBy: 'declarative' }, [r(20, 13, 27, 52, { model: V.mini, messages: [sys('Perform multiple tasks at once: detect the language and translate to English. Respond in the following format:\nLanguage: <detected_language>\nConverted to English: <translated_text>'), user('Text: {{?input_text}}')], defaults: { input_text: 'Hallo, wie geht es dir?' }, notes: 'Synced from Git: LearningScenarios/multi_task.prompttemplate.ai.sap.yaml' })]),
      T('email-reply', '1.0.0', 'orchestration', {}, [r(15, 10, 1, 18, { model: V.mini, messages: [sys('You write short, polite replies to customer emails. Sign as {{?agent_name}}.'), user('Customer email: {{?email}}')], defaults: { agent_name: 'Asha' } })]),
      T('email-reply', '1.1.0', 'orchestration', {}, [r(12, 17, 44, 2, { model: V.mini, messages: [sys('You write short, polite replies to customer emails in the language of the email. Never promise refunds. Sign as {{?agent_name}}.'), user('Customer email: {{?email}}')], defaults: { agent_name: 'Asha' } })]),
      T('ticket-triage', '2.0.0', 'orchestration', {}, [r(5, 11, 15, 40, { model: V.sonnet, messages: [sys('Sort IT tickets into Hardware, Software, Access or Network. Answer with the category only.'), user('{{?ticket}}')], defaults: { ticket: 'I cannot log in to the VPN since this morning.' } })]),
      T('legacy_summary', '1.0.0', 'foundation-models', {}, [r(30, 9, 12, 0, { model: 'gpt-4-32k@0613', messages: [sys('Summarize the text in three bullet points.'), user('{{?text}}')] })]),
    ];
  }
  function seedPrompts() {
    const at = min => new Date(Date.now() - min * 60000).toISOString();
    // real auto names look like Prompt_7kaPlUiH-Q7lg-DnWx-cANB-0pbbzZMDRp6Q (8-4-4-4-12 letters and digits)
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; const rs = n => Array.from({ length: n }, () => A[Math.floor(Math.random() * A.length)]).join('');
    const rid = () => `Prompt_${[8, 4, 4, 4, 12].map(rs).join('-')}`;
    const ver = (created, modified, model, messages, response, params) => ({ id: guid(), created, modified, model, params: params || {}, messages, response });
    const P = (name, o, versions) => Object.assign({ pid: uid('p'), name, rg: 'grounding', fav: false, collection: '', tags: [], notes: '', versions, created: versions[0].created, modified: versions[versions.length - 1].modified }, o);
    return [
      P(rid(), {}, [ver(at(130), at(129), HAIKU, [{ role: 'user', content: 'Tell me about Paris' }], PARIS)]),
      P(rid(), {}, [ver(at(131), at(130), HAIKU, [{ role: 'system', content: S1 }, { role: 'user', content: 'tell me about indian taxation' }], '## Indian Taxation Overview\n\n- Income tax on earnings above ₹2.5-5 lakhs\n- GST of 5%, 12%, 18% or 28% on most goods and services')]),
      P('paris-one-shot', { fav: true, collection: 'class-demos', tags: ['one-shot', 'travel'], notes: 'Example answer in an assistant message.' }, [
        ver(ago(3, 10, 2, 11), ago(3, 10, 2, 11), V.gpt, [{ role: 'user', content: 'Tell me about Paris' }, { role: 'assistant', content: PARIS }, { role: 'user', content: 'Tell me about Rome' }], '- Rome is known for its history and culture\n- Famous sights draw visitors all year round\n- The local food is a highlight of any visit\n- The cooler months are the best time to visit\n- Trains, buses and taxis make it easy to get around', { max_completion_tokens: 500, temperature: .7 }),
        ver(ago(2, 9, 40, 3), ago(2, 9, 41, 27), V.gpt, [{ role: 'user', content: 'Tell me about Paris' }, { role: 'assistant', content: PARIS }, { role: 'user', content: 'Tell me about India' }], '- India is known for its history and culture\n- Famous sights draw visitors all year round\n- The local food is a highlight of any visit\n- The cooler months are the best time to visit\n- Trains, buses and taxis make it easy to get around', { max_completion_tokens: 500, temperature: .7 })]),
      P('leave-summary', { collection: 'hr', tags: ['summary'] }, [ver(ago(11, 15, 3, 9), ago(11, 15, 9, 40), V.gemini, [{ role: 'system', content: 'Summarize leave requests for the manager.' }, { role: 'user', content: 'Employee: Ravi K. Leave type: sick leave, 10 to 12 December. Reason: viral infection.' }], '# Leave Request Summary\n\n**Employee:** Ravi K.\n\n**Leave Type:** Sick Leave (3 days)')]),
    ];
  }
  function pmEnsure(a) {
    if ((a._pmv || 0) >= 1) return;
    a.templates = (a.templates || []).map(t => t.revs ? t : mirror(Object.assign(t, { tid: t.tid || uid('t'), managedBy: t.managedBy || 'imperative', access: t.access || 'Resource Group',
      revs: [{ id: t.id || guid(), created: t.created || now(), messages: t.messages || [], defaults: t.defaults || {}, model: t.model || HAIKU, params: t.params || {}, stream: true, tools: [], rf: '', tags: [], notes: '' }] })));
    seedTemplates().forEach(x => { if (!a.templates.some(t => t.name === x.name && t.version === x.version && t.scenario === x.scenario)) a.templates.push(x); });
    a.prompts = a.prompts || seedPrompts();
    a._pmv = 1; save();
  }
  LP.hooks.push(pmEnsure);

  /* ---------- the editor: one open template per workspace ---------- */
  const blank = () => ({ tid: null, rev: null, name: 'Untitled_Prompt', version: '', scenario: '', created: '', access: 'Resource Group', model: model(DEFAULT_MODEL).key, missing: false,
    params: {}, stream: true, popen: false, blocks: [{ role: 'user', content: '', files: [] }], vars: {}, tools: [], rf: '', tags: [], notes: '', resp: null, dirty: false });
  function ed() { const a = ai(); a.pe = a.pe || {}; const k = `${a.conn}/${a.rg}`; if (!a.pe[k]) a.pe[k] = blank(); return a.pe[k]; }
  function setEd(v) { const a = ai(); a.pe = a.pe || {}; a.pe[`${a.conn}/${a.rg}`] = v; return v; }
  function fromRev(t, r) {
    const m = r.model ? model(r.model) : null; const ok = usable(m);
    const e = Object.assign(blank(), { tid: t.tid, rev: r.id, name: t.name, version: t.version, scenario: t.scenario, created: r.created, access: t.access,
      model: ok ? m.key : null, missing: !ok, params: Object.assign({}, r.params || {}), stream: r.stream !== false && (!ok || !!m.stream),
      blocks: (r.messages || []).map(x => ({ role: x.role, content: x.content, files: [] })), vars: Object.fromEntries(Object.entries(r.defaults || {}).map(([k, v]) => [k, { cur: '', def: v }])),
      tools: (r.tools || []).slice(), rf: r.rf || '', tags: (r.tags || []).slice(), notes: r.notes || '' });
    if (!e.blocks.length) e.blocks = [{ role: 'user', content: '', files: [] }];
    return e;
  }
  function fromPrompt(p, v) {
    const m = model(v.model); const ok = usable(m);
    return Object.assign(blank(), { name: p.name, model: ok ? m.key : null, missing: !ok, params: Object.assign({}, v.params || {}), stream: ok && !!m.stream,
      blocks: v.messages.map(x => ({ role: x.role, content: x.content, files: [] })), tags: (p.tags || []).slice(), notes: p.notes || '', dirty: true });
  }
  const cur = e => e.model ? model(e.model) : null;
  const names = e => LP.vars(e.blocks.map(b => b.content).join('\n'));
  const varVal = (e, n) => { const x = e.vars[n] || {}; return x.cur || x.def || ''; };
  const fillVars = (e, t) => String(t || '').replace(/\{\{\?([\w.-]+)\}\}/g, (all, n) => varVal(e, n) || all);
  const sizeOf = e => e.blocks.reduce((s, b) => s + byteLen(b.content) + (b.files || []).reduce((n, f) => n + fileBytes(f), 0), 0);
  const pvals = (e, m) => { const o = {}; LP.paramsFor(m, e.params).forEach(p => { o[p.k] = e.params[p.k] != null ? e.params[p.k] : p.def; }); return o; };
  const media = m => !!m && (m.inputs.includes('Image') || m.inputs.includes('PDF'));
  function toolErr(src) {
    let o; try { o = JSON.parse(src); } catch (x) { return 'Enter valid JSON.'; }
    if (!o || typeof o !== 'object' || o.type !== 'function') return 'A tool needs "type": "function". Only functions are supported.';
    if (!o.function || typeof o.function.name !== 'string' || !o.function.name.trim()) return 'A tool needs a function object with a name.';
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(o.function.name)) return 'Use only letters, digits, underscores (_) and hyphens (-) in the function name, up to 64 characters.';
    return '';
  }
  function rfErr(src) {
    if (!String(src || '').trim()) return '';
    let o; try { o = JSON.parse(src); } catch (x) { return 'Enter valid JSON.'; }
    if (!o || typeof o !== 'object' || typeof o.name !== 'string' || !o.name.trim()) return 'A response format needs a name.';
    if (!o.schema || typeof o.schema !== 'object') return 'A response format needs a schema object (JSON Schema).';
    return '';
  }
  const toolName = src => { try { return JSON.parse(src).function.name || ''; } catch (x) { return ''; } };
  const TOOL_NEW = J({ type: 'function', function: { name: 'my_function', description: 'What the function does and when to call it.', parameters: { type: 'object', properties: { city: { type: 'string', description: 'Name of the city' } }, required: ['city'] } } });
  const RF_NEW = J({ name: 'my_output', strict: true, schema: { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'], additionalProperties: false } });

  // redraw keeps the editor's scroll position
  function redraw() { const b = $('#peBody'); U.peKeep = b ? b.scrollTop : 0; save(); render(); }

  /* ---------- Prompt Editor page ---------- */
  LP.pages['prompt-editor'] = () => LP.needRg(() => {
    let e = ed();
    if (U.peNew) { U.peNew = false; e = setEd(blank()); save(); }
    if (U.peLoad) { const x = U.peLoad; U.peLoad = null; const t = (ai().templates || []).find(t => t.tid === x.tid); if (t) { e = setEd(fromRev(t, t.revs.find(r => r.id === x.rev) || headRev(t))); save(); } }
    if (U.peLoadPrompt) { const x = U.peLoadPrompt; U.peLoadPrompt = null; const p = prompts().find(p => p.pid === x.pid); if (p) { e = setEd(fromPrompt(p, p.versions[x.ver] || p.versions[p.versions.length - 1])); save(); } }
    if (U.peModel) { const m = model(U.peModel); U.peModel = null; if (usable(m) && m.key !== e.model) { Object.assign(e, { model: m.key, missing: false, params: {}, stream: !!m.stream, dirty: true }); save(); } }
    const m = cur(e); const od = LP.orchDeployment();
    const html = `${LP.discStrip()}${header(e)}<div class="pe-body" id="peBody">${od ? editor(e, m) : noOrch()}</div><input type="file" id="peFile" hidden multiple>`;
    return { full: true, cls: 'lp-pepage', html, after: () => wire(e) };
  });
  const noOrch = () => `<div class="lp-empty">${illus('tnt/NoFlows', 'No Running Orchestration Deployment', `The prompt editor runs every prompt through the orchestration service. Resource group ${esc(ai().rg)} has no running deployment for the scenario orchestration.`,
    `<ui5-button design="Emphasized" data-cb="${cb(() => LP.createOrch())}">Create Deployment</ui5-button><ui5-button data-cb="${cb(() => go(L('deployments')))}">Go to Deployments</ui5-button>`)}</div>`;
  function header(e) {
    return `<div class="lp-head pe-head">${crumbs([{ label: 'Generative AI', href: L('models') }, { label: 'Prompt Editor' }])}
      <div class="pe-tl"><h1 title="${esc(e.name)}">${esc(e.name)}</h1>
        <div class="pe-attrs"><span><span class="l">Version:</span> ${esc(e.version || '-')}</span><span><span class="l">Scenario:</span> ${esc(e.scenario || '-')}</span><span><span class="l">Created On:</span> ${e.created ? esc(LP.ts(e.created)) : ''}</span></div>
        <div class="acts"><ui5-button icon="add" class="pe-new" data-cb="${cb(() => createNew())}">Create New</ui5-button><ui5-button icon="open-folder" class="pe-sel" data-cb="${cb(() => selectTemplate())}">Select template</ui5-button>
          <ui5-button design="Transparent" icon="overflow" tooltip="More" class="pe-more" data-cb="${cb(el => showMenu(el, [{ label: 'Select template', icon: 'open-folder', fn: () => selectTemplate() }]))}"></ui5-button></div></div></div>`;
  }
  function editor(e, m) {
    return `${learn('Write <b>message blocks</b>: <b>System</b> sets the rules and scope, <b>User</b> is the question, <b>Assistant</b> holds an example answer. <span class="mono">{{?name}}</span> makes a variable. <b>Run</b> sends the template through the orchestration deployment of this resource group; <b>Save</b> stores it in <b>Prompt Management</b> under a scenario, name and version. Responses are not saved.', 'docs')}
      <div class="pe-grid"><section class="lp-card pe-card pe-tpl">${tplHead(e, m)}<div class="pe-cb">${modelSec(e, m)}${blocksSec(e, m)}${varsSec(e)}${toolsSec(e)}${rfSec(e)}${metaSec(e)}</div></section>
        <section class="lp-card pe-card pe-resp"><div class="pe-ch"><h2>Response</h2></div><div class="pe-cb" id="peRespCard">${respHtml(e)}</div></section></div>`;
  }
  const runDis = (e, m) => !m ? 'Select a model first' : !e.blocks.some(b => b.content.trim() || (b.files || []).length) ? 'Enter a message first' : busy ? 'The model is answering' : '';
  function tplHead(e, m) {
    const rd = runDis(e, m);
    return `<div class="pe-ch"><h2>Template</h2><span class="grow"></span>
      <ui5-button design="Emphasized" icon="play" class="pe-run" ${rd ? `disabled tooltip="${esc(rd)}"` : ''} data-cb="${cb(() => run())}">Run</ui5-button>
      <ui5-button icon="save" class="pe-save" data-cb="${cb(() => saveDlg())}">Save</ui5-button><span class="pe-vsep"></span>
      <ui5-button design="Transparent" icon="reset" tooltip="Reset" class="pe-reset" data-cb="${cb(() => resetMsgs())}"></ui5-button></div>`;
  }
  function modelSec(e, m) {
    const ps = m ? LP.paramsFor(m, e.params) : []; const n = ps.length + (m && m.stream ? 1 : 0); const vals = m ? pvals(e, m) : {};
    const params = !e.popen || !m ? '' : `<div class="pe-params cs-grid">${ps.map(p => p.options
      ? `<div class="cs-p"><ui5-label show-colon>${esc(p.l)}</ui5-label><ui5-select data-k="${p.k}" accessible-name="${esc(p.l)}">${p.options.map(o => `<ui5-option value="${o}" ${vals[p.k] === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select></div>`
      : `<div class="cs-p"><ui5-label show-colon title="${esc(p.k)}">${esc(p.l)}</ui5-label><ui5-slider data-k="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${vals[p.k]}" show-tooltip editable-tooltip accessible-name="${esc(p.l)}"></ui5-slider><div class="cs-mm"><span>${LP.fmtP(p, p.min)}</span><span class="cs-cur" data-k="${p.k}">${LP.fmtP(p, vals[p.k])}</span><span>${LP.fmtP(p, p.max)}</span></div></div>`).join('')}
      ${m.stream ? `<div class="cs-p"><ui5-label show-colon>Streaming Response</ui5-label><ui5-switch class="pe-sw" ${e.stream ? 'checked' : ''} accessible-name="Streaming Response"></ui5-switch></div>` : ''}</div>`;
    return `<div class="pe-sh">Model Configuration</div><div class="pe-ind">
        <div class="pe-lbl">Selected Model</div>
        <ui5-input class="pe-model" value="${m ? esc(mLabel(m)) : ''}" title="${m ? esc(m.id) : ''}" ${e.missing ? 'value-state="Critical"' : ''} accessible-name="Selected Model"><ui5-icon slot="icon" name="value-help" interactive class="vh" title="Select Model"></ui5-icon></ui5-input>
        ${e.missing ? '<div class="pe-vsm" role="alert"><ui5-icon name="alert"></ui5-icon>Model previously selected has been deleted. Select a new model.</div>' : ''}
        <ui5-message-strip design="Information" hide-close-button class="pe-filt">Selected model may contain content filters that apply in addition to user settings.</ui5-message-strip>
        <div class="pe-ph"><ui5-button design="Transparent" icon="${e.popen ? 'slim-arrow-down' : 'slim-arrow-right'}" tooltip="${e.popen ? 'Collapse' : 'Expand'}" class="pe-ptog" ${m ? '' : 'disabled'} data-cb="${cb(() => { e.popen = !e.popen; redraw(); })}"></ui5-button>
          <b class="pe-pt" data-cb="${cb(() => { if (m) { e.popen = !e.popen; redraw(); } })}">Parameters (${n})</b><span class="grow"></span>
          <ui5-button design="Transparent" icon="reset" tooltip="Reset to Default Values" class="pe-preset" ${m ? '' : 'disabled'} data-cb="${cb(() => { e.params = {}; e.stream = !!(m && m.stream); e.dirty = true; redraw(); })}"></ui5-button></div>
        ${params}</div>`;
  }
  const sizeHtml = e => { const n = sizeOf(e); return `<span>Message Size</span><ui5-icon name="message-information" title="Size of all message blocks and attached files. The limit is 5.00 MB across all inputs."></ui5-icon><span>:</span> <span class="v ${n > LIMIT ? 'over' : ''}">${LP.bytes(n)}/5.00 MB</span>`; };
  function blocksSec(e, m) {
    return `<div class="pe-sh pe-mbh"><span>Message Blocks (${e.blocks.length})</span><span class="grow"></span><span class="pe-msize" id="peSize">${sizeHtml(e)}</span>
        <ui5-button design="Transparent" icon="add" tooltip="Add Message Block" class="pe-addb" data-cb="${cb(() => { e.blocks.push({ role: 'user', content: '', files: [] }); e.dirty = true; redraw(); })}"></ui5-button></div>
      <div class="pe-blocks">${e.blocks.map((b, i) => blockHtml(b, i, m)).join('')}</div>`;
  }
  function blockHtml(b, i, m) {
    const att = b.role !== 'user' ? 'Images and PDFs can be added to user messages only' : !media(m) ? 'The selected model does not accept images or PDFs' : '';
    const ph = b.role === 'system' ? 'Enter instructions for the model: its role, scope and answer format' : b.role === 'assistant' ? 'Enter an example answer' : 'Enter your prompt message here ...';
    return `<div class="pe-blk" data-i="${i}"><div class="pe-bbar"><ui5-segmented-button class="pe-role" items-fit-content accessible-name="Role of message ${i + 1}">${ROLES.map(r => `<ui5-segmented-button-item data-r="${r}" ${b.role === r ? 'selected' : ''}>${Cap(r)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
        <ui5-button design="Transparent" icon="add-document" class="pe-att" tooltip="${esc(att || 'Add Images or PDFs')}" ${att ? 'disabled' : ''}></ui5-button>
        <ui5-button design="Transparent" icon="copy" tooltip="Copy" class="pe-bcp"></ui5-button>
        <ui5-button design="Transparent" icon="syntax" tooltip="Add Variable" class="pe-addv"></ui5-button>
        ${i > 0 ? '<ui5-button design="Transparent" icon="delete" tooltip="Delete Message Block" class="pe-delb"></ui5-button>' : ''}</div>
      <ui5-textarea class="pe-text" rows="3" growing growing-max-lines="16" placeholder="${esc(ph)}" value="${esc(b.content)}" accessible-name="Message ${i + 1}"></ui5-textarea>
      ${(b.files || []).length ? `<div class="pe-files">${b.files.map(f => `<span class="lp-fchip pend" data-f="${esc(f.id)}">${FILES[f.id] && /^image\//.test(f.type) ? `<img src="${FILES[f.id]}" alt="">` : `<ui5-icon name="${/pdf/.test(f.type) ? 'pdf-attachment' : 'attachment-photo'}"></ui5-icon>`}<span>${esc(f.name)}</span><span class="muted">${LP.bytes(f.size)}</span><ui5-icon name="decline" class="rm" title="Remove"></ui5-icon></span>`).join('')}</div>` : ''}</div>`;
  }
  function varsSec(e) {
    return `<div class="pe-sh" id="peVarsH">Variable Definitions (${names(e).length})</div>
      <div class="pe-hint">Create placeholders in your prompt by surrounding them with two curly brackets and preceding the variable name with a question mark. For example, {{?template-variable_name1}}. Real values can be defined during inference, otherwise the default value will be used.</div>
      <div id="peVars">${varsTable(e)}</div>`;
  }
  function varsTable(e) {
    const ns = names(e);
    if (!ns.length) return '<div class="pe-none">No variables defined yet. Use the variable button of a message block, or type {{?name}}.</div>';
    return `<table class="cs-vars pe-vars"><thead><tr><th>Name</th><th>Current Value</th><th>Default Value</th></tr></thead><tbody>${ns.map(n => `<tr><td>${esc(n)}</td>
      <td><ui5-input data-v="${esc(n)}" data-f="cur" value="${esc((e.vars[n] || {}).cur || '')}" accessible-name="Current value of ${esc(n)}"></ui5-input></td>
      <td><ui5-input data-v="${esc(n)}" data-f="def" value="${esc((e.vars[n] || {}).def || '')}" accessible-name="Default value of ${esc(n)}"></ui5-input></td></tr>`).join('')}</tbody></table>`;
  }
  function toolsSec(e) {
    return `<div class="pe-sh"><span>Tool Calling</span><span class="grow"></span><ui5-button design="Transparent" icon="reset" tooltip="Reset Tool Calling" class="pe-treset" ${e.tools.length ? '' : 'disabled'} data-cb="${cb(() => { e.tools = []; e.dirty = true; redraw(); })}"></ui5-button></div>
      <div class="pe-hint">Use this operation to define tools that the model can call to perform actions or retrieve data during execution. Only functions are supported.</div>
      <div class="pe-tools">${e.tools.map((src, i) => toolHtml(src, i)).join('')}</div>
      <ui5-button icon="add" class="pe-addt" data-cb="${cb(() => { e.tools.push(TOOL_NEW); e.dirty = true; redraw(); })}">Add Tool</ui5-button>`;
  }
  function toolHtml(src, i) {
    const err = toolErr(src);
    return `<div class="pe-tool" data-i="${i}"><div class="pe-tbar"><ui5-icon name="wrench"></ui5-icon><b class="tn">${esc(toolName(src) || `Tool ${i + 1}`)}</b><span class="grow"></span>
        <ui5-button design="Transparent" icon="copy" tooltip="Copy" class="pe-tcp"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete Tool" class="pe-delt"></ui5-button></div>
      <ui5-textarea class="pe-json" rows="8" growing growing-max-lines="30" value="${esc(src)}" ${err ? 'value-state="Negative"' : ''} accessible-name="Tool ${i + 1} (JSON)">${err ? `<div slot="valueStateMessage">${esc(err)}</div>` : ''}</ui5-textarea></div>`;
  }
  function rfSec(e) {
    const err = rfErr(e.rf);
    return `<div class="pe-sh"><span>Response Format</span><span class="grow"></span><ui5-button design="Transparent" icon="reset" tooltip="Reset Response Format" class="pe-rfreset" ${e.rf ? '' : 'disabled'} data-cb="${cb(() => { e.rf = ''; e.dirty = true; redraw(); })}"></ui5-button></div>
      <div class="pe-hint">Define an output schema (JSON Schema) for the model to follow. Response formats must have a name and be entered in JSON format.</div>
      ${e.rf ? `<ui5-textarea class="pe-json pe-rf" rows="10" growing growing-max-lines="30" value="${esc(e.rf)}" ${err ? 'value-state="Negative"' : ''} accessible-name="Response format (JSON)">${err ? `<div slot="valueStateMessage">${esc(err)}</div>` : ''}</ui5-textarea>`
        : `<ui5-button icon="add" class="pe-addrf" data-cb="${cb(() => { e.rf = RF_NEW; e.dirty = true; redraw(); })}">Add Response Format</ui5-button>`}`;
  }
  function metaSec(e) {
    return `<div class="pe-sh">Metadata</div><div class="pe-ind pe-meta">
        <ui5-label show-colon for="peTags">Tags</ui5-label><ui5-multi-input id="peTags" class="pe-tags" placeholder="Enter a tag and press Enter" accessible-name="Tags">${e.tags.map(t => `<ui5-token slot="tokens" text="${esc(t)}"></ui5-token>`).join('')}</ui5-multi-input>
        <ui5-label show-colon for="peNotes">Notes</ui5-label><ui5-textarea id="peNotes" class="pe-notes" rows="3" growing growing-max-lines="8" placeholder="Enter notes" value="${esc(e.notes)}" accessible-name="Notes"></ui5-textarea></div>`;
  }
  function respHtml(e) {
    const r = e.resp;
    const bar = (label, dis) => `<div class="pe-rl"><span>${label}</span><span class="grow"></span><ui5-button design="Transparent" icon="copy" tooltip="Copy" class="pe-rcp" ${dis ? 'disabled' : ''} data-cb="${cb(() => copyResp())}"></ui5-button></div>`;
    if (!r) return `${bar('Text', true)}<div class="pe-rbox empty" id="peResp"><span>Run a query to display result</span></div>`;
    if (r.toolCalls) {
      const l = r.toolCalls.map(c => `<b>${esc(c.function.name)}</b> with the arguments <span class="mono">${esc(c.function.arguments)}</span>`); const many = l.length > 1;
      return `${bar('Tool Calls')}<div class="pe-rbox code" id="peResp"><pre>${esc(J(r.toolCalls))}</pre></div>
        ${learn(`The model did not answer in text. It asks your application to call ${many ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]}. The application runs the ${many ? 'functions and sends their results' : 'function and sends its result'} back to the model, which then writes the answer. The prompt editor stops here.`, 'guess')}`;
    }
    if (r.cut && !r.text) return `${bar('Text', true)}<div class="pe-rbox empty" id="peResp"><span>${LP.cutNote('', r.think)}</span></div>`;
    return `${bar('Text')}<div class="pe-rbox ${r.json ? 'code' : ''}" id="peResp">${r.json ? `<pre>${esc(r.text)}</pre>` : md(r.text)}</div>${r.cut ? `<div class="pe-cut">${LP.cutNote(r.text, r.think)}</div>` : ''}`;
  }
  function copyResp() { const r = ed().resp; if (r) copy(r.toolCalls ? J(r.toolCalls) : r.text); }

  /* ---------- events ---------- */
  // Like the real dynamic page title: when Version / Scenario / Created On no longer fit,
  // "Select template" moves into the overflow menu.
  function fitHead() {
    const head = $('.pe-head'); if (!head) return;
    const fit = () => { if (!head.isConnected) return ro.disconnect(); const a = $('.pe-attrs', head); head.classList.remove('fold'); if (a && a.scrollWidth > a.clientWidth + 1) head.classList.add('fold'); };
    const ro = new ResizeObserver(() => requestAnimationFrame(fit));
    ro.observe(head); const acts = $('.acts', head); if (acts) ro.observe(acts); fit();
  }
  LP.fitHead = fitHead;
  function wire(e) {
    fitHead();
    const body = $('#peBody'); if (body && U.peKeep != null) body.scrollTop = U.peKeep; U.peKeep = null;
    $$('ui5-message-strip.lp-disc').forEach(ms => ms.addEventListener('close', () => { U.discClosed = true; ms.remove(); }));
    const mi = $('.pe-model');
    if (mi) {
      $('.vh', mi).addEventListener('click', () => modelDlg());
      mi.addEventListener('keydown', ev => { if (ev.key === 'F4' || ev.key === 'Enter' || (ev.altKey && ev.key === 'ArrowDown')) { ev.preventDefault(); modelDlg(); } else if (ev.key !== 'Tab') ev.preventDefault(); });
      mi.addEventListener('input', () => { const m = cur(e); mi.value = m ? mLabel(m) : ''; });
    }
    $$('.pe-params ui5-slider[data-k]').forEach(s => {
      s.addEventListener('input', () => { const p = LP.paramsFor(cur(e), e.params).find(x => x.k === s.dataset.k); const t = $(`.pe-params .cs-cur[data-k="${s.dataset.k}"]`); if (p && t) t.textContent = LP.fmtP(p, s.value); });
      s.addEventListener('change', () => { e.params[s.dataset.k] = +s.value; e.dirty = true; persist(); });
    });
    $$('.pe-params ui5-select[data-k]').forEach(s => s.addEventListener('change', () => { e.params[s.dataset.k] = s.selectedOption.value; e.dirty = true; persist(); redraw(); }));
    const sw = $('.pe-sw'); if (sw) sw.addEventListener('change', () => { e.stream = sw.checked; e.dirty = true; persist(); });
    $$('.pe-blk').forEach(el => {
      const i = +el.dataset.i; const b = e.blocks[i]; const ta = $('.pe-text', el);
      $('.pe-role', el).addEventListener('selection-change', ev => { b.role = ev.detail.selectedItems[0].dataset.r; if (b.role !== 'user') (b.files || []).splice(0); e.dirty = true; redraw(); });
      ta.addEventListener('input', () => { b.content = ta.value; e.dirty = true; onText(e); });
      ta.addEventListener('focusin', () => { U.peCaret = i; });
      ta.addEventListener('paste', ev => { const fl = [...(ev.clipboardData && ev.clipboardData.files || [])]; if (fl.length) { ev.preventDefault(); addFiles(e, i, fl); } });
      $('.pe-att', el).addEventListener('click', () => { U.peAttach = i; $('#peFile').click(); });
      $('.pe-bcp', el).addEventListener('click', () => copy(b.content));
      $('.pe-addv', el).addEventListener('click', () => insertVar(e, i, ta));
      const del = $('.pe-delb', el); if (del) del.addEventListener('click', () => { (b.files || []).forEach(f => { delete FILES[f.id]; }); e.blocks.splice(i, 1); e.dirty = true; redraw(); });
      $$('.pe-files .rm', el).forEach(x => x.addEventListener('click', () => { const id = x.closest('[data-f]').dataset.f; b.files = b.files.filter(f => f.id !== id); delete FILES[id]; redraw(); }));
    });
    const fin = $('#peFile'); if (fin) fin.addEventListener('change', () => { addFiles(e, U.peAttach || 0, [...fin.files]); fin.value = ''; });
    wireVars(e);
    $$('.pe-tool').forEach(el => {
      const i = +el.dataset.i; const ta = $('ui5-textarea', el);
      ta.addEventListener('input', () => { e.tools[i] = ta.value; e.dirty = true; persist(); });
      ta.addEventListener('change', () => { const err = toolErr(ta.value); setState(ta, err); $('.tn', el).textContent = toolName(ta.value) || `Tool ${i + 1}`; });
      $('.pe-tcp', el).addEventListener('click', () => copy(e.tools[i]));
      $('.pe-delt', el).addEventListener('click', () => { e.tools.splice(i, 1); e.dirty = true; redraw(); });
    });
    const rf = $('.pe-rf'); if (rf) { rf.addEventListener('input', () => { e.rf = rf.value; e.dirty = true; persist(); }); rf.addEventListener('change', () => setState(rf, rfErr(rf.value))); }
    const tg = $('.pe-tags');
    if (tg) {
      tg.addEventListener('change', () => { const v = tg.value.trim(); if (v && !e.tags.includes(v)) { e.tags.push(v); e.dirty = true; persist(); } tg.value = ''; drawTags(e); });
      tg.addEventListener('token-delete', ev => { const tks = (ev.detail && (ev.detail.tokens || [ev.detail.token])) || []; tks.forEach(tk => { e.tags = e.tags.filter(t => t !== tk.text); }); e.dirty = true; persist(); drawTags(e); });
    }
    const no = $('.pe-notes'); if (no) no.addEventListener('input', () => { e.notes = no.value; e.dirty = true; persist(); });
  }
  function setState(el, err) { el.valueState = err ? 'Negative' : 'None'; $$('[slot="valueStateMessage"]', el).forEach(x => x.remove()); if (err) { const d = document.createElement('div'); d.slot = 'valueStateMessage'; d.textContent = err; el.appendChild(d); } }
  function drawTags(e) { const tg = $('.pe-tags'); if (!tg) return; $$('ui5-token', tg).forEach(t => t.remove()); e.tags.forEach(t => { const k = document.createElement('ui5-token'); k.slot = 'tokens'; k.setAttribute('text', t); tg.appendChild(k); }); }
  function wireVars(e) {
    $$('#peVars ui5-input[data-v]').forEach(inp => inp.addEventListener('input', () => { const n = inp.dataset.v; e.vars[n] = e.vars[n] || { cur: '', def: '' }; e.vars[n][inp.dataset.f] = inp.value; if (inp.dataset.f === 'def') e.dirty = true; persist(); }));
  }
  // while typing: message size, the Run button and the variable table follow without a full redraw
  function onText(e) {
    persist();
    const sz = $('#peSize'); if (sz) sz.innerHTML = sizeHtml(e);
    const run = $('.pe-run'); const rd = runDis(e, cur(e)); if (run) { run.disabled = !!rd; run.tooltip = rd; }
    const box = $('#peVars'); const ns = names(e).join('|');
    if (box && box.dataset.names !== ns) { box.innerHTML = varsTable(e); box.dataset.names = ns; wireVars(e); const h = $('#peVarsH'); if (h) h.textContent = `Variable Definitions (${names(e).length})`; }
  }
  // the variable button puts {{?input_variable_N}} where the cursor was in that block (or at the end)
  function insertVar(e, i, ta) {
    const b = e.blocks[i]; const used = names(e); let k = 1; while (used.includes(`input_variable_${k}`)) k++;
    const tok = `{{?input_variable_${k}}}`; const inner = ta.shadowRoot && ta.shadowRoot.querySelector('textarea');
    const pos = U.peCaret === i && inner && inner.selectionStart != null ? inner.selectionStart : b.content.length;
    b.content = b.content.slice(0, pos) + tok + b.content.slice(pos); ta.value = b.content; e.dirty = true;
    onText(e); setTimeout(() => { if (inner) { inner.focus(); inner.selectionStart = inner.selectionEnd = pos + tok.length; } }, 0);
  }
  function addFiles(e, i, list) {
    const m = cur(e); const b = e.blocks[i]; if (!b || b.role !== 'user') return;
    list.forEach(f => {
      const img = /^image\/(png|jpeg|gif|webp)$/.test(f.type), pdf = f.type === 'application/pdf';
      if ((img && !m.inputs.includes('Image')) || (pdf && !m.inputs.includes('PDF')) || (!img && !pdf)) { toast(`${f.name}: ${m.label} accepts ${[m.inputs.includes('Image') ? 'images (PNG, JPEG, GIF, WebP)' : '', m.inputs.includes('PDF') ? 'PDF files' : ''].filter(Boolean).join(' and ') || 'text only'}`); return; }
      const r = new FileReader();
      r.onload = () => { const id = uid('f'); FILES[id] = r.result; b.files = (b.files || []).concat({ id, name: f.name, type: f.type, size: f.size }); e.dirty = true; redraw(); };
      r.readAsDataURL(f);
    });
  }

  /* ---------- actions: Create New, Select template, Reset, model selection ---------- */
  function createNew() {
    const go2 = () => { setEd(blank()); U.peKeep = 0; save(); render(); };
    if (ed().dirty) confirmDlg('Create New', 'Start a new template? Your unsaved changes are lost.', go2, 'Create New'); else go2();
  }
  function selectTemplate() {
    const open = () => LP.pickTemplate(t => { setEd(fromRev(t, headRev(t))); U.peKeep = 0; save(); render(); });
    if (ed().dirty) confirmDlg('Select Template', 'Open another template? Your unsaved changes are lost.', open, 'Continue'); else open();
  }
  // Reset puts the message blocks back: to the opened template's messages, or to one empty block
  function resetMsgs() {
    const e = ed(); const t = e.tid && (ai().templates || []).find(x => x.tid === e.tid); const r = t && (t.revs.find(x => x.id === e.rev) || headRev(t));
    e.blocks.forEach(b => (b.files || []).forEach(f => { delete FILES[f.id]; }));
    e.blocks = r && r.messages.length ? r.messages.map(x => ({ role: x.role, content: x.content, files: [] })) : [{ role: 'user', content: '', files: [] }];
    redraw(); toast('Message blocks reset');
  }
  function modelDlg() {
    const e = ed(); const od = LP.orchDeployment();
    const { d, close } = dialogShell('Model Selection', 'xl'); d.classList.add('mb-dlg', 'pe-mdlg');
    const st = U.pePick = U.pePick || LP.newModelState({ open: { cap: false, in: true, host: true, prov: false, acc: false, other: true } });
    const extra = `<div class="mb-od"><ui5-label show-colon wrapping-type="None" title="Orchestration Deployment ID">Orchestration Deployment ID</ui5-label><ui5-input readonly value="${esc(od ? od.id : '')}"><ui5-icon slot="icon" name="copy" interactive class="odcp" title="Copy"></ui5-icon></ui5-input></div>`;
    const b = LP.modelBrowser(st, { base: MODELS.filter(x => x.orch && x.caps.includes('Text Generation')), extraFilters: extra, selected: x => x.key === e.model,
      pick: x => { close(); if (x.key !== e.model || e.missing) { Object.assign(e, { model: x.key, missing: false, params: {}, stream: !!x.stream, dirty: true }); const lost = e.blocks.some(bl => (bl.files || []).length) && !media(x); if (lost) e.blocks.forEach(bl => { (bl.files || []).forEach(f => { delete FILES[f.id]; }); bl.files = []; }); if (lost) toast(`${x.label} does not accept images or PDFs. The attached files were removed.`); } redraw(); } });
    d.innerHTML = `<div class="dlg-content">${b.html}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="cl">Cancel</ui5-button></div>`;
    $('.cl', d).addEventListener('click', close); const cp = $('.odcp', d); if (cp) cp.addEventListener('click', () => copy(od ? od.id : ''));
    b.after();
  }

  /* ---------- Run: through the orchestration service; streamed when the model and the switch allow it ---------- */
  function run() {
    const e = ed(); const m = cur(e); if (!m || busy) return;
    const od = LP.orchDeployment();
    const fail = (code, message, location) => LP.apiError({ error: { request_id: guid(), code, message, location } });
    if (!od) return fail(404, `No running deployment for the scenario orchestration in resource group ${ai().rg}.`, 'Orchestration');
    const miss = names(e).filter(n => !varVal(e, n));
    if (miss.length) return fail(400, `Missing value for the template variable${miss.length > 1 ? 's' : ''} ${miss.join(', ')}. Enter a current value or a default value in Variable Definitions.`, 'Templating');
    if (sizeOf(e) > LIMIT) return fail(413, 'The request is larger than 5.00 MB. Remove files or shorten the messages.', 'Request');
    const refused = LP.modelRefused(od, m.id, m.version);
    if (refused) { if (window.PR) PR.emit('pe-run', { rg: ai().rg, model: m.key, code: 400, blocked: true }); return fail(400, `${refused} The orchestration deployment ${od.id} restricts the models (modelFilterList).`, 'Request Body'); }
    const bad = e.tools.map(toolErr).find(Boolean) || rfErr(e.rf);
    if (bad) { toast(`Fix the JSON first: ${bad}`); return; }
    const msgs = e.blocks.filter(b => b.content.trim() || (b.files || []).length).map(b => ({ role: b.role, content: fillVars(e, b.content), files: b.files || [] }));
    let li = -1; msgs.forEach((x, i) => { if (x.role === 'user') li = i; });
    const last = li >= 0 ? msgs[li] : null; const prompt = last ? last.content : '';
    const sys = msgs.filter(x => x.role === 'system').map(x => x.content).join('\n');
    const hist = msgs.filter((x, i) => i !== li && x.role !== 'system').map(x => ({ role: x.role, content: x.content }));
    const tools = e.tools.map(s => JSON.parse(s)); const rf = e.rf.trim() ? JSON.parse(e.rf) : null;
    const strict = FakeLLM.strictErrs(tools, rf, m.key); if (strict) return fail(400, strict, 'LLM Module');
    let r, meta = {}; const calls = tools.length && prompt ? FakeLLM.toolCalls(prompt, tools) : null;
    if (calls) r = { toolCalls: calls };
    else if (rf) r = { text: J(FakeLLM.fromSchema(rf.schema, prompt, sys)), json: true };
    else {
      const x = FakeLLM.reply(prompt, { model: m.key, system: sys, history: hist, fmt: true, files: last ? (last.files || []).map(f => Object.assign({ url: FILES[f.id] }, f)) : [] }); r = { text: x.text }; meta = x;
      const l = ModelParams.limit(m, pvals(e, m), x.text, [sys, ...hist.map(h => h.content), prompt].join('\n')); r.text = l.text; r.think = l.think; if (l.cut) r.cut = true;
    }
    e.resp = Object.assign(r, { at: now(), model: m.key }); save();
    // Practice checks read the run: messages as sent (variables filled), the answer, and what the practice model noticed
    if (window.PR) PR.emit('pe-run', { rg: ai().rg, model: m.key, name: e.name || '', text: JSON.stringify(e.blocks || e.msgs || '').slice(0, 500), sys: sys.slice(0, 1500), user: prompt.slice(0, 900),
      resp: (r.toolCalls ? J(r.toolCalls) : r.text || '').slice(0, 1200), ex: hist.filter(x => x.role === 'assistant').length, rf: !!rf, tools: tools.length, refused: !!meta.refused, inj: meta.inj || '', cut: !!r.cut });
    const card = $('#peRespCard'); if (!card) return;
    busy = true; const btnRun = $('.pe-run'); if (btnRun) btnRun.disabled = true;
    card.innerHTML = respHtml(e); const box = $('#peResp');
    const streamOn = e.stream && m.stream && !r.toolCalls && !r.json;
    const done = () => { busy = false; const c = $('#peRespCard'); if (c) c.innerHTML = respHtml(ed()); const b2 = $('.pe-run'); if (b2) { const rd = runDis(ed(), cur(ed())); b2.disabled = !!rd; } };
    box.innerHTML = '<span class="lp-typing"><i></i><i></i><i></i></span>';
    setTimeout(() => {
      if (!box.isConnected) { busy = false; return; }
      if (!streamOn) { done(); return; }
      const parts = r.text.split(/(\s+)/); let i = 0;
      const tick = () => { if (!box.isConnected) { busy = false; return; } i = Math.min(parts.length, i + 3 + Math.floor(Math.random() * 4)); box.innerHTML = md(parts.slice(0, i).join('')); if (i < parts.length) setTimeout(tick, 40); else done(); };
      tick();
    }, streamOn ? 450 : 1100);
  }
  // the launchpad's error dialog for failed AI API calls (class screenshot launchpad-save-error)
  LP.apiError = function (det) {
    const txt = J(det);
    const { d, close } = dialogShell('Error', 'sm'); d.classList.add('lp-err'); d.setAttribute('state', 'Negative'); d.setAttribute('initial-focus', 'lpErrTxt');
    d.innerHTML = `<div class="dlg-content" id="lpErrTxt" tabindex="-1"><p class="lp-errp">An error occurred while calling the AI API.</p><p class="lp-errp">Try again. If the issue persists, please raise a ticket on component CA-ML-AIC</p>
        <ui5-panel class="lp-errdet" header-text="Error Details" collapsed><pre>${esc(txt)}</pre></ui5-panel></div>
      <div slot="footer" class="dlg-foot"><ui5-button class="cp">Copy Details</ui5-button><ui5-button design="Transparent" class="no">Close</ui5-button></div>`;
    $('.cp', d).addEventListener('click', () => copy(txt)); $('.no', d).addEventListener('click', close);
  };

  /* ---------- Save Template (launchpad-save-template, launchpad-save-major-version; SAP Help "Save a Template") ---------- */
  function saveDlg() {
    const e = ed(); const a = ai();
    if (e.blocks.some(b => (b.files || []).length)) { infoDlg('Save Template', '<p style="margin:0">Templates containing images can\'t be saved. Remove the images and PDFs from the message blocks, then save again.</p>', 'sm'); return; }
    if (!e.blocks.some(b => b.content.trim())) { toast('Enter at least one message before you save the template.'); return; }
    const bad = e.tools.map(toolErr).find(Boolean) || rfErr(e.rf); if (bad) { toast(`Fix the JSON first: ${bad}`); return; }
    if (!e.model) { toast('Select a model before you save the template.'); return; }
    const v = { access: e.access || 'Resource Group', scenario: e.scenario || 'foundation-models', name: e.name || 'Untitled_Prompt', version: e.version || '1.0.0' };
    let errs = {};
    const { d, close } = dialogShell('Save Template', 'sm'); d.classList.add('lp-dlg', 'pe-savedlg', 'lp-cozy'); d.setAttribute('initial-focus', 'peSaveTop');
    const sameAcc = t => t.access === v.access && (v.access === 'Tenant' || t.rg === a.rg);
    const opts = list => [...new Set(list)].sort().map(x => `<ui5-cb-item text="${esc(x)}"></ui5-cb-item>`).join('');
    const combo = (n, label, list) => `<div class="lpf"><ui5-label show-colon required>${label}</ui5-label><ui5-combobox name="${n}" value="${esc(v[n])}" accessible-name="${label}" ${errs[n] ? 'value-state="Negative"' : ''}>${opts(list)}${errs[n] ? `<div slot="valueStateMessage">${esc(errs[n])}</div>` : ''}</ui5-combobox></div>`;
    const draw = () => {
      const all = (a.templates || []).filter(sameAcc);
      const scen = all.map(t => t.scenario).concat(['foundation-models', 'orchestration']);
      const nm = all.filter(t => t.scenario === v.scenario).map(t => t.name);
      const ver = all.filter(t => t.scenario === v.scenario && t.name === v.name).map(t => t.version);
      d.innerHTML = `<div class="dlg-content lp-form" id="peSaveTop" tabindex="-1"><p class="pe-snote">Responses are not saved in templates.</p>
          <div class="lpf"><div class="lp-lrow"><ui5-label show-colon>Access Level</ui5-label><ui5-icon name="message-information" title="Resource Group: only this resource group can use the template. Tenant: every resource group of this SAP AI Core instance can use it. A template with another access level is a separate template."></ui5-icon></div>
            <div class="pe-acc">${['Resource Group', 'Tenant'].map(x => `<ui5-radio-button name="pe-acc" text="${x}" value="${x}" ${v.access === x ? 'checked' : ''}></ui5-radio-button>`).join('')}</div></div>
          ${combo('scenario', 'Scenario Name', scen)}${combo('name', 'Template Name', nm)}${combo('version', 'Version', ver)}
          ${ver.includes(v.version) ? `<div class="pe-revnote"><ui5-icon name="information"></ui5-icon><span>${esc(v.name)} ${esc(v.version)} exists. Saving adds a new revision to it; apps that use this version get the new revision.</span></div>` : ''}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Save</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
      $$('ui5-radio-button', d).forEach(rb => rb.addEventListener('change', () => { if (rb.checked) { read(); v.access = rb.value; draw(); } }));
      $$('ui5-combobox', d).forEach(c => c.addEventListener('change', () => { read(); errs = {}; draw(); }));
      $('.ok', d).addEventListener('click', submit); $('.no', d).addEventListener('click', close);
    };
    const read = () => { $$('ui5-combobox', d).forEach(c => { v[c.getAttribute('name')] = String(c.value || '').trim(); }); };
    const submit = () => {
      read(); errs = {};
      ['scenario', 'name'].forEach(k => { if (!v[k]) errs[k] = 'Enter a value'; else if (!/^[\w.-]{1,120}$/.test(v[k])) errs[k] = 'Use only letters, digits, hyphens (-), underscores (_) and periods (.), without spaces'; });
      if (!v.version) errs.version = 'Enter a value'; else if (!/^\d+\.\d+\.\d+$/.test(v.version)) errs.version = 'Enter a version like 1.0.0 (major.minor.patch)';
      if (Object.keys(errs).length) { draw(); return; }
      const ex = (a.templates || []).find(t => t.revs && t.name === v.name && t.version === v.version && t.scenario === v.scenario && sameAcc(t));
      if (ex && ex.managedBy === 'declarative') { close(); LP.apiError({ error: { request_id: guid(), code: 409, message: `Template ${v.name} ${v.version} in scenario ${v.scenario} is managed declaratively (from Git) and can't be changed through the API. Save it under another name or version.`, location: 'Prompt Registry' } }); return; }
      const keep = names(e);
      const rev = { id: guid(), created: now(), messages: e.blocks.filter(b => b.content.trim()).map(b => ({ role: b.role, content: b.content })), defaults: Object.fromEntries(keep.filter(n => (e.vars[n] || {}).def).map(n => [n, e.vars[n].def])),
        model: e.model, params: Object.assign({}, e.params), stream: e.stream, tools: e.tools.slice(), rf: e.rf, tags: e.tags.slice(), notes: e.notes };
      let t = ex;
      if (t) { t.revs.push(rev); mirror(t); } else { t = mirror({ tid: uid('t'), name: v.name, version: v.version, scenario: v.scenario, access: v.access, rg: a.rg, managedBy: 'imperative', revs: [rev] }); a.templates.push(t); }
      Object.assign(e, { tid: t.tid, rev: rev.id, name: v.name, version: v.version, scenario: v.scenario, access: v.access, created: rev.created, dirty: false });
      close(); U.peKeep = $('#peBody') ? $('#peBody').scrollTop : 0; commit(ex ? `Template ${v.name} ${v.version} saved as a new revision` : `Template ${v.name} ${v.version} saved`);
    };
    draw();
  }

  /* ---------- Select Template (Prompt Editor and Chat) ---------- */
  LP.pickTemplate = function (onPick) {
    const list = visible().slice().sort((x, y) => String(y.created).localeCompare(String(x.created)));
    let q = '';
    const { d, close } = dialogShell('Select Template', 'xl'); d.classList.add('lp-tpl');
    const draw = () => {
      const rows = list.filter(t => !q || t.name.toLowerCase().includes(q));
      $('.cnt', d).textContent = `Templates (${rows.length})`;
      $('.tb', d).innerHTML = rows.map(t => `<tr data-tid="${esc(t.tid)}" tabindex="0"><td><div class="pm-nm">${esc(t.name)}</div><div class="pm-idt">${esc(t.id)}</div></td><td>${esc(t.version)}</td><td>${esc(t.scenario)}</td><td>${esc(t.managedBy)}</td><td>${esc(t.access)}</td><td>${esc(LP.ts(t.created))}</td></tr>`).join('')
        || `<tr><td colspan="6" class="cs-novars">${list.length ? 'No templates match your search.' : 'No templates in this resource group yet. Save one in the Prompt Editor.'}</td></tr>`;
      $$('.tb tr[data-tid]', d).forEach(tr => { const pick = () => { close(); onPick(list.find(t => t.tid === tr.dataset.tid)); }; tr.addEventListener('click', pick); tr.addEventListener('keydown', ev => { if (ev.key === 'Enter') pick(); }); });
    };
    d.innerHTML = `<div class="dlg-content"><div class="lp-tplbar"><b class="cnt"></b><span class="grow"></span><ui5-input class="lp-search" placeholder="Search by name" show-clear-icon accessible-name="Search by name"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <table class="cs-vars lp-tpltab"><thead><tr><th>Name / ID</th><th>Version</th><th>Scenario</th><th>Managed By</th><th>Access Level</th><th>Created On</th></tr></thead><tbody class="tb"></tbody></table></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    $('.no', d).addEventListener('click', close);
    const s = $('ui5-input', d); s.addEventListener('input', () => { q = s.value.toLowerCase(); draw(); });
    draw();
  };

  /* ---------- Prompt Management: Templates and Prompts tabs ---------- */
  LP.pages.prompts = ctx => LP.needRg(() => {
    const k = ctx.parts[1];
    if (k === 't') return tplDetails(ctx.parts[2], ctx.q.rev);
    if (k === 'p') return promptDetails(ctx.parts[2], ctx.q.ver);
    return pmPage(ctx.q.tab === 'prompts' ? 'prompts' : 'templates');
  });
  const TF = () => U.pmT = U.pmT || { scen: '', imp: false, dec: false, acc: 'All', q: '', show: 10, hideF: false };
  const PF = () => U.pmP = U.pmP || { fav: false, when: '', models: [], colls: [], q: '', sel: [], sortBy: 'modified', desc: true, cols: { model: true, collection: true, tags: true, created: true, modified: true }, hideF: false };
  function pmPage(tab) {
    const tl = visible(); const pl = prompts();
    const html = `<div class="lp-head pm-head">${crumbs([{ label: 'Generative AI', href: L('models') }, { label: 'Prompt Management' }])}<div class="lp-tl"><h1>Prompt Management</h1></div>
        <ui5-tabcontainer class="pm-tabs" collapsed fixed><ui5-tab text="Prompts (${pl.length})" data-t="prompts" ${tab === 'prompts' ? 'selected' : ''}></ui5-tab><ui5-tab text="Templates (${tl.length})" data-t="templates" ${tab === 'templates' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer></div>
      <div class="lp-body pm-body">${tab === 'prompts' ? promptsTab(pl) : templatesTab(tl)}</div>`;
    return { full: true, cls: 'lp-page lp-pmpage', html, after: () => {
      $('.pm-tabs').addEventListener('tab-select', ev => go(L('prompts') + (ev.detail.tab.dataset.t === 'prompts' ? '?tab=prompts' : '')));
      if (tab === 'prompts') wirePrompts(); else wireTemplates();
      if (!U.pmNoticeSeen && !ai().pmNoticeOff) notice();
    } };
  }
  const rst = (k, tip, off) => `<ui5-button design="Transparent" icon="reset" class="pm-rst" data-k="${k}" tooltip="${esc(tip || 'Reset')}" ${off ? 'disabled' : ''}></ui5-button>`;
  const ftog = hidden => `<span class="pe-vsep"></span><ui5-toggle-button icon="screen-split-one" class="pm-ftog" tooltip="${hidden ? 'Show Filters' : 'Hide Filters'}" ${hidden ? '' : 'pressed'}></ui5-toggle-button>`;

  // Templates tab (SAP Help "View a Saved Template" screenshot)
  function tFilter(list) {
    const f = TF();
    return list.filter(t => (!f.scen || t.scenario === f.scen) && (!(f.imp || f.dec) || (f.imp && t.managedBy === 'imperative') || (f.dec && t.managedBy === 'declarative'))
      && (f.acc === 'All' || t.access === f.acc) && (!f.q || t.name.toLowerCase().includes(f.q.toLowerCase()))).sort((x, y) => String(y.created).localeCompare(String(x.created)));
  }
  function templatesTab(list) {
    const f = TF(); const scens = [...new Set(list.map(t => t.scenario))].sort(); const rows = tFilter(list);
    return `${learn('A <b>template</b> is a saved prompt: messages, variables with default values, the model and its parameters, tools and a response format. It is identified by <b>scenario</b>, <b>name</b> and <b>version</b>. Saving the same three again adds a <b>revision</b>. <b>imperative</b> templates were saved here or through the API; <b>declarative</b> ones come from a Git repository and can only be changed there. <b>Tenant</b> templates are visible in every resource group.', 'docs')}
      <div class="pm-wrap ${f.hideF ? 'nof' : ''}">
      <div class="lp-card pm-filters"><div class="pm-fh">Filters</div>
        <div class="pm-fg"><div class="pm-fl">Scenario Name:${rst('scen')}</div><ui5-combobox class="pm-scen" placeholder="Select Scenario" value="${esc(f.scen)}" accessible-name="Scenario Name">${scens.map(s => `<ui5-cb-item text="${esc(s)}"></ui5-cb-item>`).join('')}</ui5-combobox></div>
        <div class="pm-fg"><div class="pm-fl">Managed By:${rst('mb')}</div><ui5-checkbox class="pm-imp" text="Imperative" ${f.imp ? 'checked' : ''}></ui5-checkbox><ui5-checkbox class="pm-dec" text="Declarative" ${f.dec ? 'checked' : ''}></ui5-checkbox></div>
        <div class="pm-fg"><div class="pm-fl">Access Level:${rst('acc')}</div>${['All', 'Resource Group', 'Tenant'].map(x => `<ui5-radio-button name="pm-acc" text="${x}" value="${x}" ${f.acc === x ? 'checked' : ''}></ui5-radio-button>`).join('')}</div></div>
      <div class="lp-card pm-tcard"><div class="pm-tbar"><h2 id="pmCount">Templates (${rows.length})</h2><span class="grow"></span>
          <ui5-input class="pm-q" placeholder="Search by name" value="${esc(f.q)}" accessible-name="Search by name"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          <ui5-button design="Emphasized" class="pm-create" data-cb="${cb(() => { U.peNew = true; go(L('prompt-editor')); })}">Create</ui5-button>
          <ui5-button design="Transparent" icon="clear-filter" tooltip="Clear Filters" class="pm-clr" data-cb="${cb(() => { U.pmT = null; TF().hideF = f.hideF; render(); })}"></ui5-button>${ftog(f.hideF)}</div>
        <div id="pmRows">${tRows(rows)}</div></div></div>`;
  }
  function tRows(rows) {
    const f = TF(); const shown = rows.slice(0, f.show);
    return `<table class="pm-tab"><thead><tr><th>Name / ID</th><th>Version</th><th>Scenario</th><th>Managed By</th><th>Access Level</th><th>Created On</th><th class="nav"></th></tr></thead>
      <tbody>${shown.map(t => `<tr data-tid="${esc(t.tid)}" tabindex="0"><td><div class="pm-nm">${esc(t.name)}</div><div class="pm-id"><span title="${esc(t.id)}">${esc(t.id)}</span><ui5-icon name="copy" interactive class="pm-cpy" title="Copy ID"></ui5-icon></div></td>
        <td>${esc(t.version)}</td><td>${esc(t.scenario)}</td><td>${esc(t.managedBy)}</td><td>${esc(t.access)}</td><td>${esc(LP.ts(t.created))}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')
        || `<tr class="none"><td colspan="7">${TF().q || TF().scen || TF().imp || TF().dec || TF().acc !== 'All' ? 'No templates match the filters.' : 'No templates yet. Choose Create to write one in the Prompt Editor.'}</td></tr>`}</tbody></table>
      ${rows.length > shown.length ? `<div class="pm-grow" tabindex="0">[ ${shown.length} / ${rows.length} ]</div>` : ''}`;
  }
  function wireTemplates() {
    const f = TF();
    const rows = () => { const r = tFilter(visible()); $('#pmRows').innerHTML = tRows(r); $('#pmCount').textContent = `Templates (${r.length})`; wireTRows(); };
    const q = $('.pm-q'); if (q) q.addEventListener('input', () => { f.q = q.value; f.show = 10; rows(); });
    const sc = $('.pm-scen'); if (sc) sc.addEventListener('change', () => { f.scen = sc.value; f.show = 10; render(); });
    $('.pm-imp').addEventListener('change', ev => { f.imp = ev.target.checked; render(); });
    $('.pm-dec').addEventListener('change', ev => { f.dec = ev.target.checked; render(); });
    $$('ui5-radio-button[name="pm-acc"]').forEach(rb => rb.addEventListener('change', () => { if (rb.checked) { f.acc = rb.value; render(); } }));
    $$('.pm-rst').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; if (k === 'scen') f.scen = ''; if (k === 'mb') { f.imp = false; f.dec = false; } if (k === 'acc') f.acc = 'All'; render(); }));
    $('.pm-ftog').addEventListener('click', () => { f.hideF = !f.hideF; render(); });
    wireTRows();
  }
  function wireTRows() {
    $$('.pm-tab tbody tr[data-tid]').forEach(tr => { const open = () => go(L('prompts/t/' + tr.dataset.tid)); tr.addEventListener('click', open); tr.addEventListener('keydown', ev => { if (ev.key === 'Enter') open(); }); });
    $$('.pm-cpy').forEach(ic => ic.addEventListener('click', ev => { ev.stopPropagation(); copy(ic.previousElementSibling.title); }));
    const g = $('.pm-grow'); if (g) { const more = () => { TF().show += 10; const r = tFilter(visible()); $('#pmRows').innerHTML = tRows(r); wireTRows(); }; g.addEventListener('click', more); g.addEventListener('keydown', ev => { if (ev.key === 'Enter') more(); }); }
  }

  // Prompts tab (SAP Help "View a Saved Prompt" and "Delete Prompts" screenshots): data saved before templates existed
  function pFilter(list) {
    const f = PF(); const day = 864e5; const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const r = list.filter(p => (!f.fav || p.fav) && (!f.when || (f.when === 'today' ? new Date(p.created) >= t0 : Date.now() - new Date(p.created) <= 7 * day))
      && (!f.models.length || f.models.includes(pModel(p))) && (!f.colls.length || f.colls.includes(p.collection)) && (!f.q || p.name.toLowerCase().includes(f.q.toLowerCase())));
    const key = p => f.sortBy === 'name' ? p.name.toLowerCase() : String(p[f.sortBy]);
    return r.sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0) * (f.desc ? -1 : 1));
  }
  const pModel = p => { const v = p.versions[p.versions.length - 1]; return model(v.model).id || v.model; };
  function promptsTab(list) {
    const f = PF(); const mods = [...new Set(list.map(pModel))].sort(); const colls = [...new Set(list.map(p => p.collection).filter(Boolean))].sort(); const rows = pFilter(list);
    f.sel = f.sel.filter(id => list.some(p => p.pid === id));
    return `<ui5-message-strip design="Information" hide-close-button class="pm-strip">The way that you leverage prompt data is changing. Migrate your data from prompts to templates by <b>29th November, 2026</b>. <ui5-link class="pm-vd">View details</ui5-link></ui5-message-strip>
      ${learn('<b>Prompts</b> are the older way to save work: a prompt kept its messages, model, parameters and the response, in <b>collections</b> with <b>tags</b>. SAP retires prompt data and asks you to download your prompts and rebuild them as <b>templates</b>. Star a prompt to see it under <b>Favorites</b>.', 'docs')}
      <div class="pm-wrap ${f.hideF ? 'nof' : ''}">
      <div class="lp-card pm-filters"><div class="pm-fh">Filters</div>
        <div class="pm-fg"><ui5-segmented-button class="pm-fav" accessible-name="Show"><ui5-segmented-button-item data-v="all" ${f.fav ? '' : 'selected'}>All</ui5-segmented-button-item><ui5-segmented-button-item data-v="fav" ${f.fav ? 'selected' : ''}>Favorites</ui5-segmented-button-item></ui5-segmented-button></div>
        <div class="pm-fg"><div class="pm-fl">Created On:${rst('when', '', !f.when)}</div>${[['today', 'Today'], ['7d', 'Last 7 Days']].map(([v, l]) => `<ui5-radio-button name="pm-when" text="${l}" value="${v}" ${f.when === v ? 'checked' : ''}></ui5-radio-button>`).join('')}</div>
        <div class="pm-fg"><div class="pm-fl">Model:${rst('models', '', !f.models.length)}</div>${mods.map(m => `<ui5-checkbox class="pm-mod" data-v="${esc(m)}" text="${esc(m)}" ${f.models.includes(m) ? 'checked' : ''}></ui5-checkbox>`).join('')}</div>
        <div class="pm-fg"><div class="pm-fl">Collection:${rst('colls', '', !f.colls.length)}</div>${colls.map(c => `<ui5-checkbox class="pm-col" data-v="${esc(c)}" text="${esc(c)}" ${f.colls.includes(c) ? 'checked' : ''}></ui5-checkbox>`).join('')}</div></div>
      <div class="lp-card pm-tcard"><div class="pm-tbar"><h2 id="pmCount">Prompts (${rows.length})</h2><span class="grow"></span>
          <ui5-input class="pm-q" placeholder="Search" value="${esc(f.q)}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          <ui5-button design="Emphasized" class="pm-create" data-cb="${cb(() => { U.peNew = true; go(L('prompt-editor')); })}">Create</ui5-button>
          <ui5-button icon="download" class="pm-dl" ${f.sel.length ? '' : 'disabled'}>Download</ui5-button>
          <ui5-button design="Transparent" icon="delete" tooltip="Delete" class="pm-del" ${f.sel.length ? '' : 'disabled'}></ui5-button>${ftog(f.hideF)}
          <ui5-button design="Transparent" icon="action-settings" tooltip="Settings" class="pm-set"></ui5-button></div>
        <div id="pmRows">${pRows(rows)}</div></div></div>`;
  }
  // model ids break only after the "--" (anthropic--|claude-4.5-haiku), never at every hyphen
  const nwModel = id => String(id).split(/(?<=--)/).map(x => `<span class="nw">${esc(x)}</span>`).join('');
  function pRows(rows) {
    const f = PF(); const c = f.cols; const all = rows.length && rows.every(p => f.sel.includes(p.pid));
    const sortIc = k => f.sortBy === k ? `<ui5-icon name="${f.desc ? 'sort-descending' : 'sort-ascending'}" class="pm-sortic"></ui5-icon>` : '';
    return `<table class="pm-tab pm-ptab"><thead><tr><th class="ck"><ui5-checkbox class="pm-all" ${all ? 'checked' : ''} accessible-name="Select all"></ui5-checkbox></th><th class="srt" data-s="name">Name${sortIc('name')}</th><th class="st"></th>
        ${c.model ? '<th class="c">Model</th>' : ''}${c.collection ? '<th class="c">Collection</th>' : ''}${c.tags ? '<th class="c">Tags</th>' : ''}${c.created ? `<th class="srt c" data-s="created">Created On${sortIc('created')}</th>` : ''}${c.modified ? `<th class="srt c" data-s="modified">Modified On${sortIc('modified')}</th>` : ''}<th class="nav"></th></tr></thead>
      <tbody>${rows.map(p => `<tr data-pid="${esc(p.pid)}" tabindex="0" class="${f.sel.includes(p.pid) ? 'sel' : ''}"><td class="ck"><ui5-checkbox class="pm-ck" ${f.sel.includes(p.pid) ? 'checked' : ''} accessible-name="Select ${esc(p.name)}"></ui5-checkbox></td>
        <td><div class="pm-nm wrap">${esc(p.name)}</div><div class="pm-vers">Versions:&nbsp; ${p.versions.length}</div></td>
        <td class="st"><ui5-icon name="${p.fav ? 'favorite' : 'unfavorite'}" interactive class="pm-star" title="${p.fav ? 'Remove from Favorites' : 'Add to Favorites'}"></ui5-icon></td>
        ${c.model ? `<td class="c">${nwModel(pModel(p))}</td>` : ''}${c.collection ? `<td class="c">${esc(p.collection)}</td>` : ''}${c.tags ? `<td class="c"><a class="pm-tags" tabindex="0" title="Tags">${p.tags.length}<ui5-icon name="tag"></ui5-icon></a></td>` : ''}
        ${c.created ? `<td class="c">${esc(LP.ts(p.created))}</td>` : ''}${c.modified ? `<td class="c">${esc(LP.ts(p.modified))}</td>` : ''}<td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')
        || `<tr class="none"><td colspan="9">${prompts().length ? 'No prompts match the filters.' : 'No prompts in this resource group.'}</td></tr>`}</tbody></table>`;
  }
  function wirePrompts() {
    const f = PF();
    const redrawRows = () => { const r = pFilter(prompts()); $('#pmRows').innerHTML = pRows(r); $('#pmCount').textContent = `Prompts (${r.length})`; wirePRows(); selUpd(); };
    const q = $('.pm-q'); if (q) q.addEventListener('input', () => { f.q = q.value; redrawRows(); });
    $('.pm-vd').addEventListener('click', () => notice(true));
    $('.pm-fav').addEventListener('selection-change', ev => { f.fav = ev.detail.selectedItems[0].dataset.v === 'fav'; render(); });
    $$('ui5-radio-button[name="pm-when"]').forEach(rb => rb.addEventListener('change', () => { if (rb.checked) { f.when = rb.value; render(); } }));
    $$('.pm-mod').forEach(cbx => cbx.addEventListener('change', () => { const v = cbx.dataset.v; f.models = cbx.checked ? f.models.concat(v) : f.models.filter(x => x !== v); render(); }));
    $$('.pm-col').forEach(cbx => cbx.addEventListener('change', () => { const v = cbx.dataset.v; f.colls = cbx.checked ? f.colls.concat(v) : f.colls.filter(x => x !== v); render(); }));
    $$('.pm-rst').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; if (k === 'when') f.when = ''; if (k === 'models') f.models = []; if (k === 'colls') f.colls = []; render(); }));
    $('.pm-ftog').addEventListener('click', () => { f.hideF = !f.hideF; render(); });
    $('.pm-dl').addEventListener('click', () => downloadPrompts(prompts().filter(p => f.sel.includes(p.pid)), 'selected'));
    $('.pm-del').addEventListener('click', () => delPrompts(prompts().filter(p => f.sel.includes(p.pid))));
    $('.pm-set').addEventListener('click', () => viewSettings());
    wirePRows();
  }
  function selUpd() { const f = PF(); $$('.pm-dl, .pm-del').forEach(b => { b.disabled = !f.sel.length; }); }
  function wirePRows() {
    const f = PF();
    const all = $('.pm-all'); if (all) all.addEventListener('change', () => { const ids = pFilter(prompts()).map(p => p.pid); f.sel = all.checked ? [...new Set(f.sel.concat(ids))] : f.sel.filter(id => !ids.includes(id)); $$('.pm-ptab tbody tr[data-pid]').forEach(tr => { tr.classList.toggle('sel', all.checked); $('.pm-ck', tr).checked = all.checked; }); selUpd(); });
    $$('.pm-ptab th.srt').forEach(th => th.addEventListener('click', () => { const k = th.dataset.s; if (f.sortBy === k) f.desc = !f.desc; else { f.sortBy = k; f.desc = k !== 'name'; } const r = pFilter(prompts()); $('#pmRows').innerHTML = pRows(r); wirePRows(); }));
    $$('.pm-ptab tbody tr[data-pid]').forEach(tr => {
      const p = prompts().find(x => x.pid === tr.dataset.pid);
      tr.addEventListener('click', ev => { if (ev.target.closest('.ck, .st, .pm-tags')) return; go(L('prompts/p/' + p.pid)); });
      tr.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target === tr) go(L('prompts/p/' + p.pid)); });
      $('.pm-ck', tr).addEventListener('change', ev => { f.sel = ev.target.checked ? f.sel.concat(p.pid) : f.sel.filter(x => x !== p.pid); tr.classList.toggle('sel', ev.target.checked); const a2 = $('.pm-all'); if (a2) a2.checked = pFilter(prompts()).every(x => f.sel.includes(x.pid)); selUpd(); });
      $('.pm-star', tr).addEventListener('click', ev => { ev.stopPropagation(); p.fav = !p.fav; save(); const ic = ev.currentTarget; ic.name = p.fav ? 'favorite' : 'unfavorite'; ic.title = p.fav ? 'Remove from Favorites' : 'Add to Favorites'; if (f.fav && !p.fav) render(); });
      const tg = $('.pm-tags', tr); if (tg) tg.addEventListener('click', ev => { ev.stopPropagation(); tagsPop(tg, p); });
    });
  }
  // tags of one prompt: shown and changed in a popover
  function tagsPop(opener, p) {
    const draw = pop => {
      pop.innerHTML = `<div class="pm-tagpop"><div class="pm-tagh">Tags (${p.tags.length})</div><ui5-multi-input class="pm-tagin" placeholder="Enter a tag and press Enter" accessible-name="Tags">${p.tags.map(t => `<ui5-token slot="tokens" text="${esc(t)}"></ui5-token>`).join('')}</ui5-multi-input></div>`;
      const mi = $('.pm-tagin', pop);
      mi.addEventListener('change', () => { const v = mi.value.trim(); if (v && !p.tags.includes(v)) { p.tags.push(v); p.modified = now(); save(); } draw(pop); setTimeout(() => { const m2 = $('.pm-tagin', pop); if (m2) m2.focus(); }, 0); });
      mi.addEventListener('token-delete', ev => { ((ev.detail && (ev.detail.tokens || [ev.detail.token])) || []).forEach(tk => { p.tags = p.tags.filter(t => t !== tk.text); }); save(); draw(pop); });
    };
    const pop = LP.pop(opener, '', draw, 'Bottom');
    pop.addEventListener('close', () => { const r = pFilter(prompts()); const box = $('#pmRows'); if (box) { box.innerHTML = pRows(r); wirePRows(); } });
  }
  function viewSettings() {
    const f = PF(); const v = { cols: Object.assign({}, f.cols), sortBy: f.sortBy, desc: f.desc };
    const { d, close } = dialogShell('View Settings', 'sm'); d.classList.add('lp-dlg');
    const COLS = [['model', 'Model'], ['collection', 'Collection'], ['tags', 'Tags'], ['created', 'Created On'], ['modified', 'Modified On']];
    d.innerHTML = `<div class="dlg-content lp-form"><div class="lpf"><ui5-label>Columns</ui5-label><div class="pm-vcols">${COLS.map(([k, l]) => `<ui5-checkbox data-k="${k}" text="${l}" ${v.cols[k] ? 'checked' : ''}></ui5-checkbox>`).join('')}</div></div>
        <div class="lpf"><ui5-label>Sort By</ui5-label><ui5-select class="sb" accessible-name="Sort By">${[['modified', 'Modified On'], ['created', 'Created On'], ['name', 'Name']].map(([k, l]) => `<ui5-option value="${k}" ${v.sortBy === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select></div>
        <div class="lpf"><ui5-label>Sort Order</ui5-label><ui5-segmented-button class="so" accessible-name="Sort Order"><ui5-segmented-button-item data-v="asc" ${v.desc ? '' : 'selected'}>Ascending</ui5-segmented-button-item><ui5-segmented-button-item data-v="desc" ${v.desc ? 'selected' : ''}>Descending</ui5-segmented-button-item></ui5-segmented-button></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">OK</ui5-button><ui5-button design="Transparent" class="rs">Reset</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { $$('ui5-checkbox[data-k]', d).forEach(c => { f.cols[c.dataset.k] = c.checked; }); f.sortBy = $('.sb', d).selectedOption.value; f.desc = $('.so ui5-segmented-button-item[selected]', d) ? $('.so ui5-segmented-button-item[selected]', d).dataset.v === 'desc' : true; close(); render(); });
    $('.rs', d).addEventListener('click', () => { f.cols = { model: true, collection: true, tags: true, created: true, modified: true }; f.sortBy = 'modified'; f.desc = true; close(); render(); });
    $('.no', d).addEventListener('click', close);
  }
  function delPrompts(list) {
    if (!list.length) return;
    confirmDlg(list.length > 1 ? 'Delete Prompts' : 'Delete Prompt', `Delete ${list.length > 1 ? `${list.length} prompts` : `the prompt <b>${esc(list[0].name)}</b>`}? Deleting a prompt deletes all its versions. You can't undo this.`, () => {
      const ids = list.map(p => p.pid); ai().prompts = ai().prompts.filter(p => !ids.includes(p.pid)); PF().sel = PF().sel.filter(x => !ids.includes(x));
      save(); go(L('prompts') + '?tab=prompts'); toast(list.length > 1 ? `${list.length} prompts deleted` : 'Prompt deleted');
    }, 'Delete', true);
  }
  function downloadPrompts(list, kind) {
    const data = list.map(p => ({ name: p.name, collection: p.collection || null, tags: p.tags, notes: p.notes || '', favorite: !!p.fav, created_on: p.created, modified_on: p.modified,
      versions: p.versions.map((v, i) => ({ version: i + 1, created_on: v.created, model: { name: model(v.model).id || v.model, version: model(v.model).version || '' }, parameters: v.params, messages: v.messages, response: v.response })) }));
    const blob = new Blob([J(data)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${kind === 'all' ? 'prompts_all' : 'prompts'}_${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '_')}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    toast(list.length ? `${list.length === 1 ? '1 prompt' : `${list.length} prompts`} downloaded as JSON` : 'No prompts to download');
  }
  // Information notice (SAP Help "View a Saved Prompt"): shown when Prompt Management opens, until "Don't show this again"
  function notice() {
    U.pmNoticeSeen = true; const a = ai();
    const { d, close } = dialogShell('Information notice', 'xl'); d.classList.add('pm-notice', 'lp-cozy'); d.setAttribute('state', 'Information');
    d.setAttribute('initial-focus', 'pmNoticeTxt');
    d.innerHTML = `<div class="dlg-content" id="pmNoticeTxt" tabindex="-1"><p>For an improved and uninterrupted user experience, migrating your data from prompts to templates is strongly recommended. Templates can be leveraged further through tools such as prompt editor and orchestration.</p>
        <p>To migrate, use the <b>Download All</b> button to download your prompts locally by <b>29th November, 2026</b>. You can then use your prompt data to create templates in the prompt editor.</p>${Date.now() > Date.UTC(2026, 10, 30) ? '<p class="muted small">Note from MyBTP: SAP’s date is over. Save your prompts as templates, as all exercises here do it.</p>' : ''}</div>
      <div slot="footer" class="dlg-foot pm-nfoot"><ui5-checkbox class="nomore" text="Don't show this again" ${a.pmNoticeOff ? 'checked' : ''}></ui5-checkbox><span class="grow"></span><ui5-button icon="download" class="dla">Download All</ui5-button><ui5-button class="dis">Dismiss</ui5-button></div>`;
    $('.nomore', d).addEventListener('change', ev => { a.pmNoticeOff = ev.target.checked; save(); });
    $('.dla', d).addEventListener('click', () => downloadPrompts(prompts(), 'all'));
    $('.dis', d).addEventListener('click', close);
  }

  /* ---------- Template Details (launchpad-prompt-management; SAP Help "Delete a Template" screenshot) ---------- */
  const attr = (l, v) => `<span class="pm-attr"><span class="l">${l}:</span> <span class="v">${esc(v)}</span></span>`;
  const roHtml = (x, i) => `<div class="pm-ro" data-i="${i}"><div class="pm-robar"><ui5-segmented-button class="pm-roles" items-fit-content accessible-name="Role">${ROLES.map(r => `<ui5-segmented-button-item disabled ${x.role === r ? 'selected' : ''}>${Cap(r)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      <ui5-button icon="expand" tooltip="Expand" class="pm-exp"></ui5-button><span class="pe-vsep"></span><ui5-button icon="copy" tooltip="Copy" class="pm-rocp"></ui5-button></div><div class="pm-rotext">${esc(x.content)}</div></div>`;
  function notFound(what, back) {
    return { full: true, cls: 'lp-page', html: LP.head([{ label: 'Generative AI', href: L('models') }, { label: 'Prompt Management', href: back }], `${what} not found`) + `<div class="lp-body">${illus('NoSearchResults', `${what} not found`, `It may have been deleted, or it belongs to another resource group.`, `<ui5-button design="Emphasized" data-cb="${cb(() => go(back))}">Go to Prompt Management</ui5-button>`)}</div>` };
  }
  function tplDetails(tid, revId) {
    const t = visible().find(x => x.tid === tid); if (!t) return notFound('Template', L('prompts'));
    const r = t.revs.find(x => x.id === revId) || headRev(t); const revs = U.revAsc ? t.revs.slice() : t.revs.slice().reverse();
    const m = r.model ? model(r.model) : null; const mOk = usable(m); const dec = t.managedBy === 'declarative';
    const vars = Object.entries(r.defaults || {}); const used = LP.vars((r.messages || []).map(x => x.content).join('\n'));
    const ps = mOk ? LP.paramsFor(m, r.params) : []; const vals = mOk ? Object.fromEntries(ps.map(p => [p.k, (r.params || {})[p.k] != null ? r.params[p.k] : p.def])) : {};
    const actions = `<ui5-button design="Emphasized" class="pm-open" data-cb="${cb(() => openInEditor(t, r))}">Open In Prompt Editor</ui5-button><ui5-button icon="ai" class="pm-opt" data-cb="${cb(() => { U.optFrom = t.tid; go(L('optimizations')); })}">Optimize Prompt</ui5-button>`;
    const sub = `<div class="pm-attrs">${attr('Version', t.version)}${attr('Scenario', t.scenario)}${attr('Managed By', t.managedBy)}${attr('Access Level', t.access)}</div>`;
    const det = `<div class="pm-idgrid"><div><div class="pm-l">ID:</div><div class="pm-v"><span class="mono-ish">${esc(r.id)}</span><ui5-button design="Transparent" icon="copy" tooltip="Copy ID" class="pm-idcp" data-cb="${cb(() => copy(r.id))}"></ui5-button></div></div><div><div class="pm-l">Created On:</div><div class="pm-v">${esc(LP.ts(r.created))}</div></div></div>
      ${(r.messages || []).map(roHtml).join('')}
      <div class="pm-dh">Variable Definitions</div>
      <table class="cs-vars pm-vtab"><thead><tr><th>Name</th><th>Default Value</th></tr></thead><tbody>${used.length ? used.map(n => `<tr><td>${esc(n)}</td><td>${esc((r.defaults || {})[n] || '')}</td></tr>`).join('') : '<tr><td colspan="2" class="cs-novars">No variables</td></tr>'}</tbody></table>
      <div class="pm-dh">Model Configuration</div>
      <div class="pm-mc">${mOk ? `<div><span class="pm-l">Selected Model:</span> ${esc(mLabel(m))} <span class="muted">(${esc(m.id)})</span></div><div class="pm-pv">${ps.map(p => `<span><span class="pm-l">${esc(p.l)}:</span> ${p.options ? esc(vals[p.k]) : LP.fmtP(p, vals[p.k])}</span>`).join('')}${m.stream ? `<span><span class="pm-l">Streaming Response:</span> ${r.stream !== false ? 'On' : 'Off'}</span>` : ''}</div>`
        : `<div class="pe-miss"><ui5-icon name="alert"></ui5-icon>The model of this revision (${esc(String(r.model || '').split('@')[0] || 'none')}) has been deleted. Choose a new model when you open it in the Prompt Editor.</div>`}</div>
      ${(r.tools || []).length ? `<div class="pm-dh">Tool Calling (${r.tools.length})</div>${r.tools.map(s => `<pre class="pm-code">${esc(s)}</pre>`).join('')}` : ''}
      ${r.rf ? `<div class="pm-dh">Response Format</div><pre class="pm-code">${esc(r.rf)}</pre>` : ''}
      ${(r.tags || []).length || r.notes ? `<div class="pm-dh">Metadata</div><div class="pm-meta">${(r.tags || []).length ? `<div><span class="pm-l">Tags:</span> ${r.tags.map(x => `<span class="mc-tok">${esc(x)}</span>`).join('')}</div>` : ''}${r.notes ? `<div><span class="pm-l">Notes:</span> ${esc(r.notes)}</div>` : ''}</div>` : ''}`;
    const html = LP.head([{ label: 'Generative AI', href: L('models') }, { label: 'Prompt Management', href: L('prompts') }, { label: 'Template Details' }], esc(t.name), sub, actions)
      + `<div class="lp-body pm-det">${dec ? learn('This template is <b>declarative</b>: it comes from a <span class="mono">*.prompttemplate.ai.sap.yaml</span> file in a Git repository that an SAP AI Core application syncs. Change it in Git. Here you can open it in the Prompt Editor and save a copy under another name or version, but not delete it.', 'docs') : ''}
        <div class="pm-detgrid"><div class="lp-card pm-revs"><div class="pm-ch">Revisions (${t.revs.length})</div>
          <div class="pm-revh"><span>Timestamp</span><ui5-button design="Transparent" icon="${U.revAsc ? 'sort-ascending' : 'sort-descending'}" tooltip="Sort" class="pm-rsort" data-cb="${cb(() => { U.revAsc = !U.revAsc; render(); })}"></ui5-button></div>
          ${revs.map(x => `<a class="pm-rev ${x.id === r.id ? 'sel' : ''}" href="${L(`prompts/t/${t.tid}`)}?rev=${esc(x.id)}"><span>${esc(LP.ts(x.created))}</span><ui5-icon name="slim-arrow-right"></ui5-icon></a>`).join('')}</div>
        <div class="lp-card pm-tdet"><div class="pm-ch"><span>Template Details</span><span class="grow"></span><ui5-button design="Negative" icon="delete" class="pm-delrev" ${dec ? 'disabled tooltip="Only imperative templates can be deleted"' : 'tooltip="Delete Revision"'} data-cb="${cb(() => delRev(t, r))}"></ui5-button></div>
          <div class="pm-dcb">${det}</div></div></div></div>`;
    return { full: true, cls: 'lp-page lp-pmpage', html, after: () => wireRo(r.messages || []) };
  }
  function wireRo(msgs) {
    $$('.pm-ro').forEach(el => {
      const x = msgs[+el.dataset.i]; const tx = $('.pm-rotext', el); const b = $('.pm-exp', el);
      b.addEventListener('click', () => { const open = el.classList.toggle('open'); b.icon = open ? 'collapse' : 'expand'; b.tooltip = open ? 'Collapse' : 'Expand'; });
      $('.pm-rocp', el).addEventListener('click', () => copy(x.content));
      if (tx.scrollHeight <= tx.clientHeight + 2) b.disabled = true;
    });
  }
  function openInEditor(t, r) {
    const go2 = () => { U.peLoad = { tid: t.tid, rev: r.id }; go(L('prompt-editor')); };
    const e = ed(); if (e.dirty && e.tid !== t.tid) confirmDlg('Open In Prompt Editor', `The Prompt Editor has unsaved changes to <b>${esc(e.name)}</b>. Open <b>${esc(t.name)}</b> ${esc(t.version)} anyway? The unsaved changes are lost.`, go2, 'Open'); else go2();
  }
  function delRev(t, r) {
    const only = t.revs.length === 1;
    confirmDlg(only ? 'Delete Template' : 'Delete Revision', only ? `<b>${esc(t.name)}</b> ${esc(t.version)} has only this revision, so deleting it deletes the template. Apps that use this version stop working. You can't undo this.`
      : `Delete the revision of <b>${esc(LP.ts(r.created))}</b> from <b>${esc(t.name)}</b> ${esc(t.version)}? You can't undo this.`, () => {
      t.revs = t.revs.filter(x => x !== r);
      if (!t.revs.length) { ai().templates = ai().templates.filter(x => x !== t); save(); go(L('prompts')); toast(`Template ${t.name} ${t.version} deleted`); }
      else { mirror(t); save(); go(L(`prompts/t/${t.tid}`)); toast('Revision deleted'); }
    }, 'Delete', true);
  }

  /* ---------- Prompt Details (older saved prompts; layout as Template Details) ---------- */
  function promptDetails(pid, verIdx) {
    const p = prompts().find(x => x.pid === pid); if (!p) return notFound('Prompt', L('prompts') + '?tab=prompts');
    const vi = verIdx != null && p.versions[+verIdx] ? +verIdx : p.versions.length - 1; const v = p.versions[vi]; const m = model(v.model);
    const actions = `<ui5-button design="Emphasized" data-cb="${cb(() => { U.peLoadPrompt = { pid: p.pid, ver: vi }; go(L('prompt-editor')); })}">Open In Prompt Editor</ui5-button>
      <ui5-button icon="download" data-cb="${cb(() => downloadPrompts([p], 'selected'))}">Download</ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="pm-pdel" data-cb="${cb(() => delPrompts([p]))}"></ui5-button>`;
    const title = `<span class="pm-ptitle">${esc(p.name)}<ui5-icon name="${p.fav ? 'favorite' : 'unfavorite'}" interactive class="pm-star" title="${p.fav ? 'Remove from Favorites' : 'Add to Favorites'}" data-cb="${cb(() => { p.fav = !p.fav; commit(); })}"></ui5-icon></span>`;
    const sub = `<div class="pm-attrs">${attr('Model', m.id || v.model)}${attr('Collection', p.collection || '-')}${attr('Created On', LP.ts(p.created))}${attr('Modified On', LP.ts(p.modified))}</div>`;
    const vals = Object.entries(v.params || {});
    const det = `<div class="pm-idgrid"><div><div class="pm-l">Version:</div><div class="pm-v">${vi + 1}</div></div><div><div class="pm-l">Created On:</div><div class="pm-v">${esc(LP.ts(v.created))}</div></div></div>
      ${v.messages.map(roHtml).join('')}
      <div class="pm-dh">Model Configuration</div><div class="pm-mc"><div><span class="pm-l">Model:</span> ${esc(usable(m) ? mLabel(m) : String(v.model).split('@')[0])}</div>${vals.length ? `<div class="pm-pv">${vals.map(([k, x]) => `<span><span class="pm-l">${esc(k)}:</span> ${esc(x)}</span>`).join('')}</div>` : ''}</div>
      <div class="pm-dh">Response</div><div class="pe-rbox pm-presp">${md(v.response || '')}</div>
      <div class="pm-dh">Metadata</div><div class="pm-meta"><div><span class="pm-l">Tags:</span> ${p.tags.length ? p.tags.map(x => `<span class="mc-tok">${esc(x)}</span>`).join('') : '-'}</div><div><span class="pm-l">Notes:</span> ${esc(p.notes || '-')}</div></div>`;
    const html = LP.head([{ label: 'Generative AI', href: L('models') }, { label: 'Prompt Management', href: L('prompts') + '?tab=prompts' }, { label: 'Prompt Details' }], title, sub, actions)
      + `<div class="lp-body pm-det"><ui5-message-strip design="Information" hide-close-button class="pm-strip">The way that you leverage prompt data is changing. Migrate your data from prompts to templates by <b>29th November, 2026</b>. To migrate this prompt, open it in the Prompt Editor and save it as a template.</ui5-message-strip>
        <div class="pm-detgrid"><div class="lp-card pm-revs"><div class="pm-ch">Versions (${p.versions.length})</div>
          <div class="pm-revh"><span>Timestamp</span></div>
          ${p.versions.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => `<a class="pm-rev ${i === vi ? 'sel' : ''}" href="${L(`prompts/p/${p.pid}`)}?ver=${i}"><span>${esc(LP.ts(x.created))}</span><ui5-icon name="slim-arrow-right"></ui5-icon></a>`).join('')}</div>
        <div class="lp-card pm-tdet"><div class="pm-ch"><span>Prompt Details</span></div><div class="pm-dcb">${det}</div></div></div></div>`;
    return { full: true, cls: 'lp-page lp-pmpage', html, after: () => wireRo(v.messages) };
  }
})();
