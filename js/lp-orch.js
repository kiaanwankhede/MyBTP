/* SAP AI Launchpad: Orchestration (list of configurations, Orchestration Details editor with Form and JSON modes, test run).
   Sources: see lp-orch-run.js. Layout and texts follow the class screenshots orch-new-configuration, orch-advanced-modules,
   orch-model-parameters, orch-data-masking, orch-masked-output, orch-content-filtering, orch-input-filter-blocked, orch-save-dialog,
   orch-json-view, orch-json-in-prompt, orch-response-format, orchestration-grounding-module and orchestration-grounding-answer,
   and the SAP Help screenshots of the module forms (Input/Output Translation, Data Masking, Input/Output Filtering, Grounding). */
'use strict';
(function () {
  const LP = window.LP; const O = LP.orch; const L = LP.L; const ai = LP.ai; const U = LP.ui; const J = O.J;
  const HAIKU = 'anthropic--claude-4.5-haiku@1';
  const LIMIT = 5 * 1048576;
  const FILES = U.oeFiles = U.oeFiles || {};
  const enc = new TextEncoder(); const byteLen = s => enc.encode(String(s || '')).length;
  const usable = m => !!m && m.provider !== '?' && m.orch && m.caps.includes('Text Generation');
  const mLabel = m => `${m.label} (${m.version})`;
  const ROLES = ['user', 'assistant', 'system']; const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const OPT = ['grounding', 'tools', 'rf', 'tin', 'mask', 'fin', 'fout', 'tout'];
  const TOOLS_NEW = [{ type: 'function', function: { name: 'get_order_status', description: 'Get the delivery status of a customer order.', strict: true, parameters: { type: 'object', properties: { order_id: { type: 'string', description: 'The order number' } }, required: ['order_id'], additionalProperties: false } } }];
  const RF_NEW = { type: 'json_schema', json_schema: { name: 'translation_response', strict: true, schema: { type: 'object', properties: { language: { type: 'string' }, translation: { type: 'string' } }, required: ['language', 'translation'], additionalProperties: false } } };
  const PDESC = { max_tokens: 'The maximum number of tokens that the model can generate in the response.', max_output_tokens: 'The maximum number of tokens that the model can generate in the response.', max_completion_tokens: 'The maximum number of tokens for the answer, including reasoning tokens.',
    temperature: 'Controls randomness. Lower values give focused, repeatable answers; higher values give more varied answers.', top_p: 'Nucleus sampling: the model only considers the tokens that make up the top P probability mass.',
    frequency_penalty: 'Positive values make the model less likely to repeat the same words.', presence_penalty: 'Positive values make the model more likely to talk about new topics.', reasoning_effort: 'How much the model reasons before it answers.' };
  let busy = false; let persistT = 0;
  const persist = () => { clearTimeout(persistT); persistT = setTimeout(save, 400); };

  /* ---------- the draft: one per workspace ---------- */
  const filt = () => ({ tab: 'az', azSel: [], az: { hate: 2, self_harm: 2, sexual: 2, violence: 2 }, extra: false, lg: [] });
  const blank = () => ({ ref: null, rev: null, name: 'Untitled_Configuration', version: '0.0.1', scenario: '', modified: '', dirty: false, adv: false, mode: 'form',
    on: Object.fromEntries(OPT.map(k => [k, false])), blocks: [{ role: 'user', content: '', files: [] }], defaults: {}, model: HAIKU, params: {}, poff: [], pextra: {}, pjson: false,
    g: { inputs: ['grounding_input_variable_1'], output: 'grounding_output_variable', repos: [], help: false }, tools: J(TOOLS_NEW), rf: J(RF_NEW),
    tin: { src: '', tgt: 'en-US' }, tout: { src: '', tgt: 'en-US' }, mask: { method: 'anonymization', types: [], grounding: false, allow: [] }, fin: filt(), fout: filt(),
    t: { vals: {}, hist: [{ role: 'system', content: '' }], resp: null, err: null, trace: null, nodes: '' } });
  function ed() { const a = ai(); a.oe = a.oe || {}; const k = `${a.conn}/${a.rg}`; if (!a.oe[k]) a.oe[k] = blank(); return a.oe[k]; }
  function setEd(v) { const a = ai(); a.oe = a.oe || {}; a.oe[`${a.conn}/${a.rg}`] = v; return v; }
  const cfgs = () => (ai().orchCfgs = ai().orchCfgs || []);
  const head = c => c.revs[c.revs.length - 1];
  const cur = e => model(e.model);
  const active = e => O.MODS.filter(m => m.mand || e.on[m.k]).map(m => m.k);
  const tplText = e => e.blocks.map(b => b.content).join('\n');
  const tplVars = e => O.vars(tplText(e));
  // the test run asks for: grounding input variables, then template variables (the grounding output is filled by grounding)
  const inputs = e => { const g = e.on.grounding ? e.g.inputs.slice() : []; return [...new Set(g.concat(tplVars(e).filter(n => !(e.on.grounding && n === e.g.output))))]; };
  const valOf = (e, n) => { const v = e.t.vals[n]; return v != null ? v : (e.defaults[n] || ''); };
  const sizeOf = e => e.blocks.reduce((s, b) => s + byteLen(b.content) + (b.files || []).reduce((n, f) => n + Math.ceil(f.size * 4 / 3), 0), 0);
  const hasContent = e => e.blocks.some(b => b.content.trim() || (b.files || []).length);
  const parse = s => { try { return { v: JSON.parse(s) }; } catch (x) { return { err: x.message }; } };
  const mustP = (m, p) => m.provider === 'Anthropic' && p.k === 'max_tokens';
  const pOn = e => Object.fromEntries(Object.entries(e.params).filter(([k]) => !e.poff.includes(k))); // the parameters that are ticked
  const pEff = (e, m) => { const o = {}; LP.paramsFor(m, pOn(e)).forEach(p => { if (mustP(m, p) || !e.poff.includes(p.k)) o[p.k] = e.params[p.k] != null ? e.params[p.k] : p.def; }); return Object.assign(o, e.pextra || {}); };
  const forcedOut = m => /^(DeepSeek|Aleph Alpha)$/.test(m.provider);
  const repoById = id => LP.inRg(ai().repos).find(r => r.id === id);

  /* ---------- configuration JSON (orchestration V2: spec.modules) ---------- */
  function filtersOf(f, dir) {
    const list = [];
    if (f.azSel.length) { const c = {}; f.azSel.forEach(k => { c[k] = f.az[k]; }); if (f.extra) c[dir === 'input' ? 'prompt_shield' : 'protected_material_code'] = true; list.push({ type: 'azure_content_safety', config: c }); }
    if (f.lg.length) list.push({ type: 'llama_guard_3_8b', config: Object.fromEntries(f.lg.map(k => [k, true])) });
    return list;
  }
  function toSpec(e, forFile) {
    const m = cur(e); const vars = tplVars(e);
    const prompt = { template: e.blocks.map(b => ({ role: b.role, content: (b.files || []).length ? [{ type: 'text', text: b.content }].concat(b.files.map(f => ({ type: 'image_url', image_url: { url: forFile === 'short' ? `data:${f.type};base64,…` : (FILES[f.id] || '') } }))) : b.content })),
      defaults: Object.fromEntries(vars.filter(n => e.defaults[n]).map(n => [n, e.defaults[n]])) };
    if (e.on.tools) { const t = parse(e.tools); prompt.tools = t.v || []; }
    if (e.on.rf) { const r = parse(e.rf); if (r.v) prompt.response_format = r.v; }
    const mods = { prompt_templating: { prompt, model: { name: m.id, params: pEff(e, m), version: m.version } } };
    if (e.on.grounding) {
      const lim = e.g.lim || {}; const sc = l => l && l.n > 0 ? { search_config: l.k === 'docs' ? { max_document_count: +l.n } : { max_chunk_count: +l.n } } : {};
      // a search limit belongs to a filter, so repositories with their own limit get a filter each
      const fl = e.g.repos.some(id => lim[id]) ? e.g.repos.map((id, i) => Object.assign({ id: 'filter' + (i + 1), data_repositories: [id], data_repository_type: 'vector' }, sc(lim[id])))
        : [{ id: 'filter1', data_repositories: e.g.repos.length ? e.g.repos.slice() : ['*'], data_repository_type: 'vector' }];
      if (e.g.help) fl.push({ id: 'filter' + (fl.length + 1), data_repositories: ['*'], data_repository_type: 'help.sap.com' });
      mods.grounding = { type: 'document_grounding_service', config: { filters: fl, placeholders: { input: e.g.inputs.slice(), output: e.g.output } } };
    }
    if (e.on.mask) mods.masking = { providers: [{ type: 'sap_data_privacy_integration', method: e.mask.method, entities: e.mask.types.map(t => ({ type: t })), mask_grounding_input: { enabled: !!e.mask.grounding }, allowlist: e.mask.allow.slice() }] };
    if (e.on.fin || e.on.fout) { mods.filtering = {}; if (e.on.fin) mods.filtering.input = { filters: filtersOf(e.fin, 'input') }; if (e.on.fout) mods.filtering.output = { filters: filtersOf(e.fout, 'output') }; }
    const tr = x => ({ type: 'sap_document_translation', config: Object.assign(x.src ? { source_language: x.src } : {}, { target_language: x.tgt }) });
    if (e.on.tin || e.on.tout) { mods.translation = {}; if (e.on.tin) mods.translation.input = tr(e.tin); if (e.on.tout) mods.translation.output = tr(e.tout); }
    return { spec: { modules: mods } };
  }
  // older (V1) files: module_configurations with llm_module_config, templating_module_config, filtering_module_config, ...
  function fromV1(mc) {
    const az = c => Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [{ Hate: 'hate', SelfHarm: 'self_harm', Sexual: 'sexual', Violence: 'violence' }[k] || k, typeof v === 'string' && /^\d$/.test(v) ? +v : v]));
    const fl = d => d && { filters: (d.filters || []).map(f => ({ type: f.type, config: f.type === 'azure_content_safety' ? az(f.config) : f.config })) };
    const t = mc.templating_module_config || {}; const l = mc.llm_module_config || {};
    const mods = { prompt_templating: { prompt: { template: t.template || [], defaults: t.defaults || {}, tools: t.tools, response_format: t.response_format }, model: { name: l.model_name, params: l.model_params || {}, version: l.model_version } } };
    if (mc.filtering_module_config) mods.filtering = { input: fl(mc.filtering_module_config.input), output: fl(mc.filtering_module_config.output) };
    if (mc.masking_module_config) mods.masking = { providers: mc.masking_module_config.masking_providers || [] };
    if (mc.grounding_module_config) { const g = mc.grounding_module_config; mods.grounding = { type: g.type, config: { filters: (g.config || {}).filters || [], placeholders: { input: (g.config || {}).input_params || [], output: (g.config || {}).output_param } } }; }
    if (mc.input_translation_module_config || mc.output_translation_module_config) mods.translation = { input: mc.input_translation_module_config, output: mc.output_translation_module_config };
    return mods;
  }
  // returns { d: fields for the draft, ignored: [param names], images: bool }; throws Error with a message for the user
  function fromSpec(obj) {
    let mods = obj && ((obj.spec && obj.spec.modules) || obj.modules || (obj.config && obj.config.modules));
    const v1 = obj && (obj.module_configurations || (obj.orchestration_config && obj.orchestration_config.module_configurations));
    if (!mods && v1) mods = fromV1(v1);
    if (!mods || !mods.prompt_templating) throw new Error('The JSON must contain spec.modules.prompt_templating, or module_configurations in the older format.');
    const pt = mods.prompt_templating; const pr = pt.prompt || {}; const md = pt.model || {};
    const m = MODELS.find(x => x.id === md.name && String(x.version) === String(md.version)) || model(md.name || '');
    if (!usable(m)) throw new Error(`The model ${md.name || '(none)'} is not available for orchestration.`);
    let images = false;
    const blocks = (Array.isArray(pr.template) ? pr.template : []).map(x => {
      let content = x.content; const files = [];
      if (Array.isArray(content)) { content.filter(p => p.type === 'image_url' || p.type === 'file').forEach(() => { images = true; }); content = content.filter(p => p.type === 'text').map(p => p.text).join('\n'); }
      return { role: ROLES.includes(x.role) ? x.role : 'user', content: String(content || ''), files };
    });
    // the service calls the token limit max_completion_tokens for every model, the form uses the name of the provider
    const got = Object.fromEntries(Object.entries(md.params || {}).map(([k, v]) => [LP.capName(m, k), v])); const ps = LP.paramsFor(m, got); const known = ps.map(p => p.k); const params = {}; const ignored = [];
    Object.entries(got).forEach(([k, v]) => { const p = ps.find(x => x.k === k); if (!p) { if ((k === 'n' && Number.isInteger(+v)) || (k === 'reasoning_effort' && ModelParams.reasons(m))) return; ignored.push(k); return; } if (p.options ? !p.options.includes(v) : (typeof v !== 'number' || v < p.min || v > p.max)) { ignored.push(k); return; } params[k] = v; });
    const d = { model: m.key, params, poff: known.filter(k => !(k in params) && !(m.provider === 'Anthropic' && k === 'max_tokens')), pextra: Object.assign(got.n != null && Number.isInteger(+got.n) ? { n: +got.n } : {}, got.reasoning_effort && !known.includes('reasoning_effort') && ModelParams.reasons(m) ? { reasoning_effort: got.reasoning_effort } : {}),
      blocks: blocks.length ? blocks : [{ role: 'user', content: '', files: [] }], defaults: Object.assign({}, pr.defaults || {}), on: Object.fromEntries(OPT.map(k => [k, false])) };
    if (Array.isArray(pr.tools) && pr.tools.length) { d.on.tools = true; d.tools = J(pr.tools); }
    if (pr.response_format) { d.on.rf = true; d.rf = J(pr.response_format); }
    const g = mods.grounding;
    if (g) { const c = g.config || {}; const fl = c.filters || []; const ph = c.placeholders || {};
      d.on.grounding = true; d.g = { inputs: (ph.input && ph.input.length ? ph.input : ['grounding_input_variable_1']).slice(), output: ph.output || 'grounding_output_variable',
        repos: [].concat(...fl.filter(f => f.data_repository_type !== 'help.sap.com').map(f => f.data_repositories || [])).filter(x => x !== '*'), help: fl.some(f => f.data_repository_type === 'help.sap.com'), lim: {} };
      fl.forEach(f => { const q = f.search_config || {}; const n = q.max_chunk_count || q.max_document_count; if (n && f.data_repository_type !== 'help.sap.com') (f.data_repositories || []).filter(x => x !== '*').forEach(id => { d.g.lim[id] = { k: q.max_document_count ? 'docs' : 'chunks', n: +n }; }); }); }
    const mk = mods.masking && (mods.masking.providers || mods.masking.masking_providers || [])[0];
    if (mk) { d.on.mask = true; d.mask = { method: mk.method === 'pseudonymization' ? 'pseudonymization' : 'anonymization', types: (mk.entities || []).map(x => x.type).filter(t => O.MASK.some(y => y.k === t)), grounding: !!(mk.mask_grounding_input && mk.mask_grounding_input.enabled), allow: (mk.allowlist || []).slice() }; }
    const fdir = (x, dir) => { const f = filt(); (x && x.filters || []).forEach(y => { const c = y.config || {};
      if (y.type === 'azure_content_safety') { O.AZ.forEach(([k]) => { if (c[k] != null) { f.azSel.push(k); f.az[k] = [0, 2, 4, 6].includes(+c[k]) ? +c[k] : 2; } }); f.extra = !!c[dir === 'input' ? 'prompt_shield' : 'protected_material_code']; }
      if (y.type === 'llama_guard_3_8b') f.lg = O.LG.map(l => l[0]).filter(k => c[k] === true); }); return f; };
    if (mods.filtering && mods.filtering.input) { d.on.fin = true; d.fin = fdir(mods.filtering.input, 'input'); }
    if (mods.filtering && mods.filtering.output) { d.on.fout = true; d.fout = fdir(mods.filtering.output, 'output'); }
    const trd = x => ({ src: (x.config && x.config.source_language) || '', tgt: (x.config && x.config.target_language) || 'en-US' });
    if (mods.translation && mods.translation.input) { d.on.tin = true; d.tin = trd(mods.translation.input); }
    if (mods.translation && mods.translation.output) { d.on.tout = true; d.tout = trd(mods.translation.output); }
    return { d, ignored, images };
  }
  function draftFrom(c, r) {
    const x = fromSpec(r.spec).d;
    return Object.assign(blank(), x, { ref: c.cid, rev: r.id, name: c.name, version: c.version, scenario: c.scenario, modified: r.created, dirty: false, adv: ['grounding', 'tin', 'mask', 'fin', 'fout', 'tout'].some(k => x.on[k]) });
  }

  /* ---------- seed configurations (class demos and tutorials) ---------- */
  function seed(a) {
    if ((a._ocv || 0) >= 1) return;
    a.orchCfgs = a.orchCfgs || [];
    const at = (d, h, m) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x.toISOString(); };
    const mk = o => toSpec(Object.assign(blank(), o));
    const user = c => ({ role: 'user', content: c, files: [] }), sys = c => ({ role: 'system', content: c, files: [] });
    const on = (...ks) => Object.fromEntries(OPT.map(k => [k, ks.includes(k)]));
    const C = (name, scenario, version, revs) => ({ cid: uid('oc'), name, scenario, version, revs: revs.map(([created, spec]) => ({ id: guid(), created, spec })) });
    const TRIP_S = 'You are an expert travel planner. You create realistic, well-structured travel itineraries.';
    const TRIP_U = 'Create a detailed {{?days}}-day travel itinerary for {{?dest}}.\n\nFor each day include:\n- Morning activities\n- Afternoon activities\n- Evening activities\n- Recommended food options\n- Transportation suggestions\n- Estimated daily budget\n\nConclude with a summary of estimated total trip expenses and useful travel tips.\n\nUse current and reliable information. Avoid unrealistic schedules and prioritize a smooth, enjoyable travel experience.';
    const trip = p => mk({ blocks: [sys(TRIP_S), user(TRIP_U)], defaults: { days: '5', dest: 'goa' }, params: p });
    const az = (lvl, extra) => Object.assign(filt(), { azSel: O.AZ.map(x => x[0]), az: { hate: lvl, self_harm: lvl, sexual: lvl, violence: lvl }, extra: !!extra });
    const LEAVE = 'Employee: John Doe (ID: EMP-10245)\nLeave Type: Sick Leave\nDuration: 10 December 2026 – 12 December 2026 (3 days)\nReason: Viral infection diagnosed on 08 December 2026\nMedical Provider: Dr. Mehta at City Hospital\nContact: john.doe@example.com / +91 98765 43210';
    const SUPPORT = 'Sehr geehrte Damen und Herren, ich habe am 5. Mai eine Bestellung aufgegeben, aber meine Bestellung ist noch nicht angekommen. Können Sie mir bitte sagen, wann sie geliefert wird? Vielen Dank im Voraus. Mit freundlichen Grüßen, Anna Schmidt, anna.schmidt@example.com';
    a.orchCfgs.push(
      C('trip_planner', 'Tutorial', '0.0.1', [[at(2, 10, 14), trip({ temperature: 1 })]]),
      C('trip_planner', 'Tutorial', '0.0.2', [[at(1, 11, 2), trip({ temperature: 0.54 })], [at(0, 9, 41), trip({ temperature: 0.51, max_tokens: 64000 })]]),
      C('translation_demo', 'foundation-models', '0.0.1', [[at(1, 15, 20), mk({ blocks: [sys('You are a language translator.'), user("Whats 'Apple' in German?")], on: on('rf', 'fin'), fin: az(6) })]]),
      C('customer_issue_orch_configuration', 'orchestration', '0.0.1', [[at(4, 13, 5), mk({ model: model('gpt-5.4').key, params: { temperature: 0.2, max_completion_tokens: 800 },
        blocks: [sys('You are a customer service assistant. Analyze the customer message. Return the urgency, the sentiment, the category and a suggested_solution as JSON.'), user('Customer message: {{?customer_message}}')],
        defaults: { customer_message: 'Hi, my name is John Smith. My order 4711 arrived broken and I want a refund. Call me at +1 555 123 4567 or write to john.smith@example.com. I paid with card 4111 1111 1111 1111.' },
        on: on('mask', 'fin', 'fout'), mask: { method: 'pseudonymization', types: ['profile-credit-card-number', 'profile-email', 'profile-person', 'profile-phone'], grounding: false, allow: [] }, fin: az(0, true), fout: az(0) })]]),
      C('hr_policy_assistant', 'orchestration', '0.0.1', [[at(3, 16, 48), mk({ blocks: [sys('Always answer the question based on the retrieved content from the grounding source and if you are not sure based on grounded facts then tell the user you cannot answer it with certainty'), user('user query: {{?grounding_input_variable_1}}\nretrieved context: {{?grounding_output_variable}}')],
        defaults: { grounding_input_variable_1: 'How many sick days do I get?' }, on: on('grounding'), g: { inputs: ['grounding_input_variable_1'], output: 'grounding_output_variable', repos: (a.repos.find(r => (r.tag || r.name) === 'hr-policies') || {}).id ? [a.repos.find(r => (r.tag || r.name) === 'hr-policies').id] : [], help: false } })]]),
      C('sentiment_translation', 'Tutorial', '0.0.1', [[at(1, 17, 30), mk({ model: model('mistralai--mistral-medium').key, blocks: [sys('You are a customer support assistant. Analyze the sentiment of the support request and justify it in one sentence.'), user('Support request: {{?support_text}}')],
        defaults: { support_text: SUPPORT }, on: on('tin', 'mask', 'fin', 'tout'), tin: { src: '', tgt: 'en-US' }, tout: { src: 'en-US', tgt: 'de-DE' }, mask: { method: 'anonymization', types: ['profile-email', 'profile-person', 'profile-phone'], grounding: false, allow: [] },
        fin: Object.assign(filt(), { tab: 'lg', lg: ['hate', 'privacy', 'self_harm', 'sexual_content', 'violent_crimes'] }) })]]),
      C('leave_request_masking', 'foundation-models', '0.0.1', [[at(0, 8, 12), mk({ blocks: [user('Summarize the following leave request:\n\n{{?leave_request}}')], defaults: { leave_request: LEAVE }, on: on('mask'),
        mask: { method: 'anonymization', types: O.MASK.map(x => x.k).filter(k => k !== 'profile-email'), grounding: false, allow: [] } })]]));
    // a second repository in the grounding resource group, so the repository selection has a choice
    if (!a.repos.some(r => (r.tag || r.name) === 'it-helpdesk')) a.repos.push({ id: guid(), name: 'it-helpdesk', store: 'Microsoft SharePoint', embed: 'text-embedding-3-large', status: 'Completed', docs: ['vpn-setup.docx', 'password-reset.pdf', 'printer-faq.pdf'], rg: 'grounding', created: at(20, 9, 0) });
    a._ocv = 1; save();
  }
  LP.hooks.push(seed);
  // Grounding Management, Run Search: Use In Orchestration opens a new workflow with grounding on and the searched repositories
  LP.orchFromGrounding = (query, repoIds) => {
    const goNew = () => { const d = blank(); d.adv = true; d.on.grounding = true; d.g.repos = repoIds.slice();
      d.blocks = [{ role: 'system', content: 'Always answer the question based on the retrieved content from the grounding source. If you are not sure based on the grounded facts, tell the user that you cannot answer it with certainty.', files: [] },
        { role: 'user', content: 'user query: {{?grounding_input_variable_1}}\nretrieved context: {{?grounding_output_variable}}', files: [] }];
      d.t.vals = { grounding_input_variable_1: query || '' }; d.dirty = true; setEd(d); save(); go(L('orchestration/details')); toast('Grounding module set to the searched data repositories'); };
    if (ed().dirty) confirmDlg('Leave Page', 'Your entries will be lost when you leave this page.', goNew, 'Leave Page'); else goNew();
  };

  /* ---------- pages ---------- */
  LP.pages.orchestration = ctx => LP.needRg(() => ctx.parts[1] === 'details' ? details() : listPage());
  const CR = [{ label: 'Generative AI', href: L('models') }];

  /* list of configurations (SAP Help "View Orchestration Configs"; card layout guessed from the launchpad's tile pattern) */
  const LF = () => U.ocL = U.ocL || { q: '', sort: 'name', desc: false };
  function listPage() {
    const f = LF(); const q = f.q.toLowerCase();
    const key = c => f.sort === 'name' ? c.name.toLowerCase() + ' ' + c.version : f.sort === 'scenario' ? c.scenario.toLowerCase() : f.sort === 'version' ? c.version : head(c).created;
    const rows = cfgs().filter(c => !q || c.name.toLowerCase().includes(q) || c.scenario.toLowerCase().includes(q)).sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0) * (f.desc ? -1 : 1));
    const SORTL = { name: 'Orchestration Name', scenario: 'Scenario', version: 'Version', modified: 'Last Modified' };
    const card = c => { const r = head(c); return `<div class="lp-tile oc-card" tabindex="0" data-cb="${cb(() => openCfg(c, r))}">
        <div class="t" title="${esc(c.name)}">${esc(c.name)}</div><div class="oc-id" title="${esc(r.id)}">${esc(r.id)}</div>
        <div class="oc-kv"><span class="l">Version:</span> ${esc(c.version)}</div>
        <div class="oc-kv"><span class="l">Scenario:</span> <span class="oe-tok">${esc(c.scenario)}</span></div>
        <div class="oc-kv"><span class="l">Last Modified:</span> ${esc(new Date(r.created).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}</div>
        <div class="tacts"><ui5-button design="Transparent" icon="slim-arrow-right" tooltip="Open"></ui5-button></div></div>`; };
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Orchestrations' }))}<div class="lp-tl"><h1>Orchestration</h1></div></div>
      <div class="lp-body oc-body">${learn('The <b>orchestration service</b> runs one pipeline per request: grounding, templating, input translation, data masking, input filtering, the model, output filtering, unmasking and output translation. Build a workflow here, test it, and save it as an <b>orchestration configuration</b>. Configurations are stored at <b>tenant level</b> under a name, a scenario and a version; every save adds a revision. Apps call a saved configuration by reference instead of sending the whole JSON.', 'docs')}
        <div class="lp-card oc-list"><div class="pm-tbar"><h2 id="ocCount">Orchestration Configurations (${rows.length})</h2><span class="grow"></span>
          <ui5-input class="lp-search oc-q" placeholder="Search" value="${esc(f.q)}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          <ui5-button design="Emphasized" class="oc-create" data-cb="${cb(() => createNew())}">Create</ui5-button>
          <ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(el => { el.disabled = true; setTimeout(() => { render(); toast('Orchestration configurations refreshed'); }, 500); })}"></ui5-button></div>
          <div class="oc-sortbar"><span class="muted">Sort By:</span> <span class="oe-tok link" tabindex="0" data-cb="${cb(() => sortDlg())}">${SORTL[f.sort]}<ui5-icon name="${f.desc ? 'sort-descending' : 'sort-ascending'}"></ui5-icon></span></div>
          <div class="lp-tiles oc-tiles">${rows.map(card).join('') || `<div class="oc-empty">${illus(q ? 'NoSearchResults' : 'NoEntries', q ? 'No configurations match your search' : 'No orchestration configurations yet', q ? 'Try another name or scenario.' : 'Choose Create to build an orchestration workflow, then save it.', q ? '' : `<ui5-button design="Emphasized" data-cb="${cb(() => createNew())}">Create</ui5-button>`)}</div>`}</div></div></div>`;
    return { full: true, cls: 'lp-page', html, after: () => { const i = $('.oc-q'); if (i) { let t; i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { f.q = i.value; render(); const j = $('.oc-q'); if (j) { j.focus(); } }, 300); }); } } };
  }
  function sortDlg() {
    const f = LF(); const v = { sort: f.sort, desc: f.desc };
    const { d, close } = dialogShell('Sort', 'sm'); d.classList.add('lp-dlg');
    d.innerHTML = `<div class="dlg-content lp-form"><div class="lpf"><ui5-label>Sort Order</ui5-label><div class="oc-rad">${[['false', 'Ascending'], ['true', 'Descending']].map(([k, l]) => `<ui5-radio-button name="oc-so" text="${l}" value="${k}" ${String(v.desc) === k ? 'checked' : ''}></ui5-radio-button>`).join('')}</div></div>
        <div class="lpf"><ui5-label>Sort By</ui5-label><div class="oc-rad">${[['name', 'Orchestration Name'], ['scenario', 'Scenario'], ['version', 'Version'], ['modified', 'Last Modified']].map(([k, l]) => `<ui5-radio-button name="oc-sb" text="${l}" value="${k}" ${v.sort === k ? 'checked' : ''}></ui5-radio-button>`).join('')}</div></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">OK</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { const so = $$('ui5-radio-button[name="oc-so"]', d).find(x => x.checked); const sb = $$('ui5-radio-button[name="oc-sb"]', d).find(x => x.checked); f.desc = so ? so.value === 'true' : f.desc; f.sort = sb ? sb.value : f.sort; close(); render(); });
    $('.no', d).addEventListener('click', close);
  }
  function leaveCheck(then, title) { if (ed().dirty) confirmDlg(title || 'Leave Page', 'Your entries will be lost when you leave this page.', then, title === 'Create' ? 'Create' : 'Leave Page'); else then(); }
  function createNew() { leaveCheck(() => { setEd(blank()); save(); go(L('orchestration/details')); }, 'Create'); }
  function openCfg(c, r) { const e = ed(); if (e.ref === c.cid && e.rev === r.id && !e.dirty) { go(L('orchestration/details')); return; } leaveCheck(() => { setEd(draftFrom(c, r)); save(); go(L('orchestration/details')); }, 'Open'); }

  /* ---------- Orchestration Details ---------- */
  function details() {
    const e = ed(); if (U.oeModel) { const m = model(U.oeModel); U.oeModel = null; if (usable(m) && m.key !== e.model) { Object.assign(e, { model: m.key, params: {}, poff: [], pextra: {}, dirty: true }); save(); } }
    const html = `${header(e)}<div class="oe-body" style="--oe-w:${U.oeW || 400}px">${e.mode === 'json' ? jsonCard(e) : formCard(e)}<div class="oe-split" title="Resize" tabindex="0"><ui5-icon name="vertical-grip"></ui5-icon></div>${testCard(e)}</div><input type="file" id="oeUpl" accept=".json,application/json" hidden><input type="file" id="oeImg" accept="image/png,image/jpeg,image/gif,image/webp,application/pdf" hidden multiple>`;
    return { full: true, cls: 'lp-page lp-oepage', html, after: () => wire(e) };
  }
  function header(e) {
    const c = e.ref && cfgs().find(x => x.cid === e.ref);
    const saveDis = !hasContent(e) ? 'Enter a message in the prompt template first' : '';
    return `<div class="lp-head oe-head">${crumbs(CR.concat({ label: 'Orchestration', href: L('orchestration') }, { label: 'Orchestration Details' }))}
      <div class="oe-tl"><ui5-button design="Transparent" icon="slim-arrow-left" tooltip="Back" class="oe-back" data-cb="${cb(() => leaveCheck(() => { if (ed().dirty) setEd(c ? draftFrom(c, c.revs.find(r => r.id === e.rev) || head(c)) : blank()); save(); go(L('orchestration')); }))}"></ui5-button>
        <h1 title="${esc(e.name)}">${esc(e.name)}</h1>
        <div class="oe-attrs"><span><span class="l">Version:</span> ${esc(e.version)}</span>${e.scenario ? `<span><span class="l">Scenario:</span> <span class="oe-tok">${esc(e.scenario)}</span></span>` : ''}
          <span><span class="l">Last Modified:</span> <span id="oeMod">${e.dirty || !e.modified ? 'Current Draft' : esc(LP.ts(e.modified))}</span></span></div>
        <ui5-button design="Transparent" icon="history" tooltip="Revisions" class="oe-hist" data-cb="${cb(el => revPop(el))}"></ui5-button><span class="grow"></span>
        <div class="acts"><ui5-split-button icon="save" class="oe-save" ${saveDis ? `disabled tooltip="${esc(saveDis)}"` : ''}>Save</ui5-split-button>
          <ui5-button design="Transparent" icon="overflow" tooltip="More" class="oe-more" data-cb="${cb(el => showMenu(el, [{ label: 'Upload', icon: 'upload', fn: () => $('#oeUpl').click() }, { label: 'Download', icon: 'download', fn: () => download() }, { label: 'Delete', icon: 'delete', disabled: !e.ref, fn: () => delCfg() }]))}"></ui5-button>
          <span class="pe-vsep"></span>
          <ui5-segmented-button class="oe-mode" accessible-name="Editor mode"><ui5-segmented-button-item data-m="form" ${e.mode === 'form' ? 'selected' : ''}>Form</ui5-segmented-button-item><ui5-segmented-button-item data-m="json" ${e.mode === 'json' ? 'selected' : ''}>JSON</ui5-segmented-button-item></ui5-segmented-button></div></div></div>`;
  }

  /* left card: module list and module configuration */
  function formCard(e) {
    return `<section class="lp-card oe-left"><div class="oe-mods"><div class="oe-ch"><h2>Modules</h2><span class="grow"></span><span class="oe-advl">Advanced:</span><ui5-switch class="oe-adv" design="Textual" text-on="ON" text-off="OFF" ${e.adv ? 'checked' : ''} accessible-name="Advanced"></ui5-switch></div>
        <div class="oe-ml" id="oeML">${modList(e)}</div></div>
      <div class="oe-cfg"><div class="oe-ch"><h2>Module Configuration</h2></div><div class="oe-cfgb" id="oeCfg">${active(e).map(k => secHtml(e, k)).join('')}</div></div></section>`;
  }
  function modItem(e, m, sw) {
    const g = m.k === 'grounding' && !LP.rgObj().grounding;
    return `<div class="oe-mi ${sw ? 'sw' : ''}" data-k="${m.k}" tabindex="0">${sw ? `<ui5-switch class="oe-msw" design="Textual" text-on="ON" text-off="OFF" data-k="${m.k}" ${m.mand || e.on[m.k] ? 'checked' : ''} ${m.mand || g || (m.k === 'fout' && forcedOut(cur(e))) ? 'disabled' : ''} ${g ? 'tooltip="Document Grounding is not enabled for this Resource Group" title="Document Grounding is not enabled for this Resource Group"' : ''} accessible-name="${esc(m.l)}"></ui5-switch>` : ''}
      <ui5-icon name="${m.icon}"></ui5-icon><span class="oe-ml-l">${esc(m.l)}${m.k === 'template' ? '<span class="oe-req">*</span>' : ''}</span></div>`;
  }
  function modList(e) {
    if (!e.adv) return O.MODS.filter(m => m.mand || e.on[m.k]).map(m => modItem(e, m, false)).join('');
    const on = O.MODS.filter(m => m.mand || e.on[m.k]), off = O.MODS.filter(m => !(m.mand || e.on[m.k]));
    return `<div class="oe-mg">Activated</div>${on.map(m => modItem(e, m, true)).join('')}${off.length ? `<div class="oe-mg">Disabled</div>${off.map(m => modItem(e, m, true)).join('')}` : ''}`;
  }
  const secHead = (k, extra) => { const m = O.mod(k); return `<div class="oe-sh"><ui5-icon name="${m.icon}"></ui5-icon><span>${esc(m.l)}</span><span class="grow"></span>${extra || ''}</div><div class="oe-desc">${esc(m.d)}</div>`; };
  const sub = (title, acts, id) => `<div class="oe-sub" ${id ? `id="${id}"` : ''}><span class="t">${title}</span><span class="grow"></span>${[].concat(acts || []).map(a => `<span class="oe-acts">${a}</span>`).join('')}</div>`; // acts: one group of actions, or an array of groups (a group never breaks into two lines)
  const ib = (icon, tip, cls, dis) => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" class="${cls}" ${dis ? 'disabled' : ''}></ui5-button>`;
  function secHtml(e, k) {
    const body = { grounding: secGrounding, model: secModel, template: secTemplate, tools: secTools, rf: secRf, tin: x => secTrans(x, 'tin'), mask: secMask, fin: x => secFilter(x, 'fin'), fout: x => secFilter(x, 'fout'), tout: x => secTrans(x, 'tout') }[k](e);
    return `<section class="oe-sec" id="oe-sec-${k}" data-k="${k}">${body}</section>`;
  }
  function secModel(e) {
    const m = cur(e); const ps = LP.paramsFor(m, pOn(e)); const eff = pEff(e, m);
    const prm = e.pjson ? `<div class="oe-hint">Supported parameters can be added to the model configuration in JSON format For more information, see the documentation from the model provider</div>${codeEd('oeParams', J(eff), 'Model parameters (JSON)')}<div class="oe-jerr" id="oeParamsErr"></div>`
      : `<div class="oe-hint">Hover over each parameter for more details</div><div class="oe-params">${ps.map(p => { const off = !mustP(m, p) && e.poff.includes(p.k); const v = e.params[p.k] != null ? e.params[p.k] : p.def;
        return `<div class="oe-p" title="${esc(PDESC[p.k] || p.l)}"><ui5-checkbox class="oe-pck" data-k="${p.k}" text="${esc(p.l)}:" ${off ? '' : 'checked'} ${mustP(m, p) ? 'disabled' : ''}></ui5-checkbox>
          ${p.options ? `<ui5-select class="oe-psel" data-k="${p.k}" ${off ? 'disabled' : ''} accessible-name="${esc(p.l)}">${p.options.map(o => `<ui5-option value="${o}" ${v === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select>`
            : `<ui5-slider class="oe-psl" data-k="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" show-tooltip editable-tooltip ${off ? 'disabled' : ''} accessible-name="${esc(p.l)}"></ui5-slider><div class="oe-mm"><span>${LP.fmtP(p, p.min)}</span><span>${LP.fmtP(p, p.max)}</span></div>`}</div>`; }).join('')}</div>
        ${Object.keys(e.pextra || {}).length ? `<div class="oe-hint">Also sent: ${Object.entries(e.pextra).map(([k, v]) => `<span class="mono">${esc(k)}: ${esc(v)}</span>`).join(', ')} (set in JSON mode)</div>` : ''}`;
    return `${secHead('model')}<ui5-label show-colon required class="oe-lbl">Selected Model</ui5-label>
      <ui5-input class="oe-model" value="${esc(mLabel(m))}" title="${esc(m.id)}" accessible-name="Selected Model"><ui5-icon slot="icon" name="value-help" interactive class="vh" title="Select Model"></ui5-icon></ui5-input>
      <ui5-message-strip design="Information" hide-close-button class="oe-strip">Selected model may contain content filters that apply in addition to user settings.</ui5-message-strip>
      ${sub(`Parameters (${Object.keys(eff).length})`, `<ui5-segmented-button class="oe-pmode" accessible-name="Parameter view"><ui5-segmented-button-item icon="customize" tooltip="Form" data-v="form" ${e.pjson ? '' : 'selected'}></ui5-segmented-button-item><ui5-segmented-button-item icon="syntax" tooltip="JSON" data-v="json" ${e.pjson ? 'selected' : ''}></ui5-segmented-button-item></ui5-segmented-button>
        <ui5-button icon="reset" tooltip="Reset to Default Values" class="oe-preset"></ui5-button>`)}${prm}`;
  }
  const sizeHtml = e => { const n = sizeOf(e); return `<span>Message Size</span><ui5-icon name="message-information" title="Size of all messages and attached files. The limit is 5.00 MB across all inputs."></ui5-icon><span>:</span> <span class="v ${n > LIMIT ? 'over' : ''}">${LP.bytes(n)}/5.00 MB</span>`; };
  function secTemplate(e) {
    const m = cur(e); const media = m.inputs.includes('Image') || m.inputs.includes('PDF');
    const blk = (b, i) => { const att = b.role !== 'user' ? 'Images and PDFs can be added to user messages only' : !media ? 'The selected model does not accept images or PDFs' : '';
      return `<div class="oe-blk" data-i="${i}"><div class="oe-bbar"><ui5-segmented-button class="oe-role" accessible-name="Role of message ${i + 1}">${ROLES.map(r => `<ui5-segmented-button-item data-r="${r}" ${b.role === r ? 'selected' : ''}>${Cap(r)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
          ${ib('add-document', att || 'Add Images or PDFs', 'oe-att', !!att)}${ib('copy', 'Copy', 'oe-bcp')}<span class="oe-wide">${ib('syntax', 'Add Variable', 'oe-addv')}${ib('delete', 'Delete', 'oe-delb', e.blocks.length < 2)}</span>
          <span class="oe-narrow">${ib('overflow', 'More', 'oe-bmore')}</span></div>
        <ui5-textarea class="oe-text" rows="3" growing growing-max-lines="14" placeholder="Enter your message here" value="${esc(b.content)}" accessible-name="Message ${i + 1}"></ui5-textarea>
        ${(b.files || []).length ? `<div class="pe-files">${b.files.map(f => `<span class="lp-fchip pend" data-f="${esc(f.id)}">${FILES[f.id] && /^image\//.test(f.type) ? `<img src="${FILES[f.id]}" alt="">` : '<ui5-icon name="pdf-attachment"></ui5-icon>'}<span>${esc(f.name)}</span><span class="muted">${LP.bytes(f.size)}</span><ui5-icon name="decline" class="rm" title="Remove"></ui5-icon></span>`).join('')}</div>` : ''}</div>`; };
    return `${secHead('template')}${sub(`Messages (${e.blocks.length})`, `<span class="pe-msize oe-msize" id="oeSize">${sizeHtml(e)}</span>${ib('attachment-html', 'Select Template', 'oe-seltpl')}${ib('add', 'Add Message', 'oe-addb')}`)}
      <div class="oe-blocks">${e.blocks.map(blk).join('')}</div>
      ${sub(`Variable Definitions (${tplVars(e).length})`, '', 'oeVarsH')}
      <div class="oe-hint">Create placeholders in your prompt by surrounding them with two curly brackets and preceding the variable name with a question mark. For example, {{?template-variable_name1}}. Real values can be defined during inference, otherwise the default value will be used.</div>
      <div id="oeVars">${varsTable(e)}</div>`;
  }
  function varsTable(e) {
    const ns = tplVars(e); const bad = ns.filter(O.badName);
    return `<table class="cs-vars oe-vtab"><thead><tr><th>Name</th><th>Default Value</th></tr></thead><tbody>${ns.length ? ns.map(n => `<tr><td>${esc(n)}</td><td>${e.on.grounding && n === e.g.output ? '<span class="muted">Filled by Grounding Management</span>' : `<ui5-input data-v="${esc(n)}" value="${esc(e.defaults[n] || '')}" accessible-name="Default value of ${esc(n)}"></ui5-input>`}</td></tr>`).join('') : '<tr><td colspan="2" class="cs-novars">No variables defined yet.</td></tr>'}</tbody></table>
      ${bad.length ? `<div class="oe-err"><ui5-icon name="error"></ui5-icon>Invalid variable name${bad.length > 1 ? 's' : ''}: ${bad.map(esc).join(', ')}. Start with a letter, end with a letter or a number, and use only underscores (_) or hyphens (-), never two in a row.</div>` : ''}`;
  }
  function secGrounding(e) {
    const opts = [...new Set(tplVars(e).filter(n => n !== e.g.output).concat(e.g.inputs, ['grounding_input_variable_1']))];
    const repos = e.g.repos.map(repoById).filter(Boolean); const outBad = O.badName(e.g.output);
    return `${secHead('grounding')}${sub(`Input Variables (${e.g.inputs.length})`, ib('add', 'Add Input Variable', 'oe-gadd'))}
      <div class="oe-hint">Input variables sent to grounding service for data retrieval. These variables can be used in the template definition.</div>
      <div class="oe-gins">${e.g.inputs.map((n, i) => `<div class="oe-gin" data-i="${i}"><ui5-select class="oe-gsel" accessible-name="Input variable ${i + 1}">${opts.map(o => `<ui5-option value="${esc(o)}" ${o === n ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>${e.g.inputs.length > 1 ? ib('decline', 'Remove', 'oe-gdel') : ''}</div>`).join('')}</div>
      ${sub('Output Variable')}<div class="oe-hint">Variable containing information retrieved from grounding service to be consumed in template definition.</div>
      <ui5-input class="oe-gout" value="${esc(e.g.output)}" ${outBad ? 'value-state="Negative"' : ''} accessible-name="Output Variable">${outBad ? '<div slot="valueStateMessage">Start with a letter, end with a letter or a number, and use only underscores (_) or hyphens (-), never two in a row.</div>' : ''}</ui5-input>
      ${tplVars(e).includes(e.g.output) ? '' : `<div class="oe-warn"><ui5-icon name="alert"></ui5-icon>Use {{?${esc(e.g.output)}}} in a message of the prompt template, or the retrieved content never reaches the model.</div>`}
      ${sub(`Data Repositories (${repos.length})`, `<span class="oe-swl">SAP Help Repository:</span><ui5-switch class="oe-ghelp" ${e.g.help ? 'checked' : ''} accessible-name="SAP Help Repository"></ui5-switch>${ib('add', 'Add Data Repository', 'oe-radd')}`)}
      <div class="oe-hint">Select the data repositories that you want the grounding module to include for data retrieval. If you don't select any, all available data repositories will be included.</div>
      <div class="oe-cq"><table class="cs-vars oe-vtab oe-rtab"><thead><tr><th>Name</th><th>Default Value</th><th class="x"></th></tr></thead><tbody>${repos.length ? repos.map(r => { const l = (e.g.lim || {})[r.id] || { k: 'chunks', n: '' }; return `<tr><td>${esc(r.name)}<div class="muted mono-ish" title="Data repository ID">${esc(r.id)}</div></td><td><div class="oe-rlim" data-id="${esc(r.id)}"><ui5-segmented-button class="oe-rlk" accessible-name="Search limit type"><ui5-segmented-button-item data-k="docs" ${l.k === 'docs' ? 'selected' : ''}>Max Document</ui5-segmented-button-item><ui5-segmented-button-item data-k="chunks" ${l.k !== 'docs' ? 'selected' : ''}>Max Chunks</ui5-segmented-button-item></ui5-segmented-button><span>:</span><ui5-input class="oe-rln" type="Number" value="${esc(l.n)}" placeholder="No limit" accessible-name="Search limit"></ui5-input></div></td><td class="x">${ib('decline', 'Remove', 'oe-rdel').replace('class="oe-rdel"', `class="oe-rdel" data-id="${esc(r.id)}"`)}</td></tr>`; }).join('') : '<tr><td colspan="3" class="cs-novars">No repository defined yet.</td></tr>'}</tbody></table></div>`;
  }
  function secTools(e) {
    const p = parse(e.tools); const err = p.err ? `Invalid JSON: ${p.err}` : !Array.isArray(p.v) ? 'Enter an array of tools.' : p.v.map(t => !t || t.type !== 'function' ? 'Each tool needs "type": "function". Only functions are supported.' : !t.function || !/^[a-zA-Z0-9_-]{1,64}$/.test(t.function.name || '') ? 'Each tool needs a function with a name of up to 64 letters, digits, _ or -.' : '').find(Boolean) || '';
    return `${secHead('tools', ib('reset', 'Reset Tool Calling', 'oe-treset'))}${sub(`Tools (${Array.isArray(p.v) ? p.v.length : 0})`)}${codeEd('oeTools', e.tools, 'Tool definitions (JSON)')}<div class="oe-jerr" id="oeToolsErr">${err ? jerr(err) : ''}</div>
      ${learn('When the model decides that a tool is needed, the response holds <b>tool_calls</b> (function name and arguments) instead of text. Your application runs the function and sends the result back in a follow-up request.', 'docs')}`;
  }
  function secRf(e) {
    const p = parse(e.rf); const v = p.v; const err = p.err ? `Invalid JSON: ${p.err}` : !v || !['json_schema', 'json_object', 'text'].includes(v.type) ? 'Use "type": "json_schema", "json_object" or "text".' : v.type === 'json_schema' && (!v.json_schema || !v.json_schema.name || !v.json_schema.schema) ? 'A json_schema needs a name and a schema.' : '';
    return `${secHead('rf', ib('reset', 'Reset Response Format', 'oe-rfreset'))}${codeEd('oeRf', e.rf, 'Response format (JSON)')}<div class="oe-jerr" id="oeRfErr">${err ? jerr(err) : ''}</div>`;
  }
  function secTrans(e, k) {
    const x = e[k];
    return `${secHead(k)}<div class="oe-tr"><ui5-label show-colon>Source Language</ui5-label><ui5-input class="oe-lang" data-k="${k}" data-f="src" readonly value="${esc(O.langName(x.src))}" accessible-name="Source Language"><ui5-icon slot="icon" name="edit" interactive title="Select Source Language"></ui5-icon></ui5-input>
      <ui5-label show-colon required>Target Language</ui5-label><ui5-input class="oe-lang" data-k="${k}" data-f="tgt" readonly value="${esc(O.langName(x.tgt))}" accessible-name="Target Language"><ui5-icon slot="icon" name="edit" interactive title="Select Target Language"></ui5-icon></ui5-input></div>`;
  }
  function secMask(e) {
    const x = e.mask; const all = x.types.length === O.MASK.length;
    return `${secHead('mask')}<div class="oe-row"><ui5-label show-colon>Mode</ui5-label><ui5-segmented-button class="oe-mmode" accessible-name="Mode"><ui5-segmented-button-item data-v="anonymization" ${x.method === 'anonymization' ? 'selected' : ''}>Anonymize</ui5-segmented-button-item><ui5-segmented-button-item data-v="pseudonymization" ${x.method === 'pseudonymization' ? 'selected' : ''}>Pseudonymize</ui5-segmented-button-item></ui5-segmented-button></div>
      ${sub(`Masked Data Types (${x.types.length})`, [`<span class="oe-swl">Apply to Grounding Input<ui5-icon name="message-information" title="Also mask the input variables that are sent to the grounding service."></ui5-icon>:</span><ui5-switch class="oe-mgr" ${x.grounding ? 'checked' : ''} accessible-name="Apply to Grounding Input"></ui5-switch>`,
        `<span class="pe-vsep"></span><span class="oe-swl">Select All:</span><ui5-checkbox class="oe-mall" ${all ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox>${ib('reset', 'Reset', 'oe-mreset', !x.types.length)}`])}
      <div class="oe-hint">Hover over a data type for more information.</div>
      <div class="oe-mgrid">${O.MASK.map(t => `<ui5-checkbox class="oe-mck ${x.types.includes(t.k) ? 'on' : ''}" data-k="${t.k}" text="${esc(t.l)}" title="${esc(t.d)} (${t.k})" ${x.types.includes(t.k) ? 'checked' : ''}></ui5-checkbox>`).join('')}</div>
      ${sub(`Allow List (${x.allow.length})`, '')}
      <div class="oe-allow"><ui5-input class="oe-alin" placeholder="Enter any strings that you do not want to be masked here" accessible-name="Allow list entry"></ui5-input>${ib('add', 'Add', 'oe-aladd')}</div>
      ${x.allow.length ? `<div class="oe-toks">${x.allow.map((a, i) => `<span class="oe-tok">${esc(a)}<ui5-icon name="decline" interactive class="oe-alrm" data-i="${i}" title="Remove"></ui5-icon></span>`).join('')}</div>` : ''}
      ${learn(`<b>Anonymize</b> replaces each value with a placeholder such as <span class="mono">MASKED_PERSON</span> and cannot be undone. <b>Pseudonymize</b> numbers them (<span class="mono">MASKED_PERSON_1</span>) and puts the real values back into the response. Masking runs after input translation and before input filtering. Detection here uses simple patterns; the real service uses SAP Data Privacy Integration.`, 'guess')}`;
  }
  function secFilter(e, k) {
    const f = e[k]; const out = k === 'fout'; const forced = out && forcedOut(cur(e));
    const tabs = `<ui5-tabcontainer class="oe-ftabs" data-k="${k}" collapsed fixed><ui5-tab text="Azure Content Safety (${f.azSel.length}/4)" data-t="az" ${f.tab === 'az' ? 'selected' : ''}></ui5-tab><ui5-tab text="Llama Guard 3 (${f.lg.length}/14)" data-t="lg" ${f.tab === 'lg' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer>`;
    const azAll = f.azSel.length === 4, lgAll = f.lg.length === 14;
    const az = `${sub(out ? 'Configure Completion Filters' : 'Azure Content Safety Configuration', `<span class="oe-swl">Select All:</span><ui5-checkbox class="oe-fall" data-k="${k}" data-t="az" ${azAll ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox><span class="pe-vsep"></span>${ib('reset', 'Reset', 'oe-freset')}`)}
      <div class="oe-hint">Apply content filters and adjust severity thresholds across categories.</div>
      <div class="oe-cq"><table class="oe-ftab"><thead><tr><th class="ck"></th><th>Harm Categories</th><th>Allowed Severity Threshold</th><th></th></tr></thead><tbody>${O.AZ.map(([c, l]) => { const sel = f.azSel.includes(c);
        return `<tr title="${esc(O.AZ_DESC[c])}"><td class="ck"><ui5-checkbox class="oe-fck" data-c="${c}" ${sel ? 'checked' : ''} ${forced ? 'disabled' : ''} accessible-name="${esc(l)}"></ui5-checkbox></td><td class="b">${esc(l)}</td>
          <td><ui5-slider class="oe-fsl" data-c="${c}" min="0" max="6" step="2" value="${f.az[c]}" ${sel ? '' : 'disabled'} accessible-name="${esc(l)} threshold"></ui5-slider></td><td class="oe-flbl" data-c="${c}" title="${esc(O.AZ_LABEL[f.az[c]])}">${esc(O.AZ_LABEL[f.az[c]])}</td></tr>`; }).join('')}</tbody></table></div>
      ${sub('Other Configurations')}<div class="oe-row"><ui5-label show-colon>${out ? 'Protected Material Code' : 'Prompt Shield'}</ui5-label><ui5-switch class="oe-fx" ${f.extra ? 'checked' : ''} ${f.azSel.length ? '' : 'disabled tooltip="Select at least one harm category first"'} accessible-name="${out ? 'Protected Material Code' : 'Prompt Shield'}"></ui5-switch></div>
      <div class="oe-hint">${out ? 'Detect protected code content from known GitHub repositories. The scan includes software libraries, source code, algorithms, and other proprietary programming content.' : 'Enable to detect and mitigate prompt injection attacks.'}</div>`;
    const lg = `${sub('Llama Guard 3 Configuration', `<span class="oe-swl">Select All:</span><ui5-checkbox class="oe-fall" data-k="${k}" data-t="lg" ${lgAll ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox><span class="pe-vsep"></span>${ib('reset', 'Reset', 'oe-freset')}`)}
      <div class="oe-hint">Apply content filters. Hover over a data type for more information.</div>
      <div class="oe-lgl">${O.LG.map(([c, l, , d]) => `<ui5-checkbox class="oe-lck" data-c="${c}" text="${esc(l)}" title="${esc(d)}" ${f.lg.includes(c) ? 'checked' : ''} ${forced ? 'disabled' : ''}></ui5-checkbox>`).join('')}</div>`;
    return `${secHead(k)}<ui5-message-strip design="Information" hide-close-button class="oe-strip">Selected model may contain content filters that apply in addition to user settings.</ui5-message-strip>
      ${forced ? `<ui5-message-strip design="Critical" hide-close-button class="oe-strip">Output filtering is mandatory for ${esc(cur(e).label)}. All content categories stay selected.</ui5-message-strip>` : ''}
      ${tabs}<div class="oe-fbody" data-k="${k}">${f.tab === 'lg' ? lg : az}</div>`;
  }
  const jerr = t => `<ui5-message-strip design="Negative" hide-close-button>${esc(t)}</ui5-message-strip>`;

  /* ---------- JSON editor: highlighted text under a transparent textarea, line numbers, wrapping ---------- */
  function hl(src) {
    const lines = String(src).split('\n');
    const tok = s => esc(s).replace(/(&quot;(?:[^&\\]|\\.|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g, (all, str, colon, kw, num) => str ? `<span class="${colon ? 'k' : 's'}">${str}</span>${colon || ''}` : kw ? `<span class="b">${kw}</span>` : `<span class="n">${num}</span>`);
    return lines.map((l, i) => `<div class="ln" data-n="${i + 1}">${tok(l) || '&#8203;'}</div>`).join('');
  }
  function codeEd(id, text, label) { return `<div class="oe-code" id="${id}"><pre class="hl" aria-hidden="true">${hl(text)}</pre><textarea spellcheck="false" autocomplete="off" aria-label="${esc(label)}">${esc(text)}</textarea></div>`; }
  function wireCode(id, onText) { const box = document.getElementById(id); if (!box) return; const ta = $('textarea', box); const pre = $('pre', box);
    ta.addEventListener('input', () => { pre.innerHTML = hl(ta.value); onText(ta.value); });
    ta.addEventListener('keydown', ev => { if (ev.key === 'Tab') { ev.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } }); }

  function jsonCard(e) {
    return `<section class="lp-card oe-left oe-jsonl"><div class="oe-ch"><h2>Module Configuration</h2></div><div class="oe-cfgb">
      <div class="oe-sh"><ui5-icon name="syntax"></ui5-icon><span>JSON Editor</span><span class="grow"></span><ui5-button class="oe-jcopy">Copy</ui5-button></div>
      ${codeEd('oeJson', J(toSpec(e, 'short')), 'Orchestration configuration (JSON)')}<div class="oe-jerr" id="oeJsonErr"></div>
      ${(e.blocks.some(b => (b.files || []).length)) ? '<div class="oe-hint">Images are shown shortened here. Edits to this JSON keep the images of the form.</div>' : ''}</div></section>`;
  }

  /* ---------- right card: Orchestration Test Run ---------- */
  function testCard(e) {
    const od = LP.orchDeployment();
    const tabs = (e.adv ? [['vars', 'Input Variables'], ['hist', `Message History (${e.t.hist.length})`], ['resp', 'Response'], ['trace', 'Trace']] : [['vars', 'Input Variables'], ['resp', 'Response']]);
    return `<section class="lp-card oe-test"><div class="oe-th"><h2>Orchestration Test Run</h2><span class="grow"></span><ui5-button design="Emphasized" icon="media-play" class="oe-run" id="oeRun" ${runDis(e) ? `disabled tooltip="${esc(runDis(e))}"` : ''}>Run</ui5-button></div>
      <div class="oe-pipe ${e.t.nodes}" id="oePipe">${active(e).map((k, i) => `${i ? '<span class="ln"></span>' : ''}<span class="nd" title="${esc(O.mod(k).l)}"><ui5-icon name="${O.mod(k).icon}"></ui5-icon></span>`).join('')}</div>
      <ui5-tabcontainer class="oe-ttabs" collapsed fixed>${tabs.map(([k, l]) => `<ui5-tab text="${esc(l)}" data-s="${k}" ${k === (tabs.some(t => t[0] === U.oeShow) ? U.oeShow : 'vars') ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>
      <div class="oe-tb" id="oeTB">${od ? '' : `<ui5-message-strip design="Critical" hide-close-button class="oe-strip">No running orchestration deployment in resource group ${esc(ai().rg)}. <ui5-link class="oe-mkdep">Create Deployment</ui5-link></ui5-message-strip>`}
        <div class="oe-ts" data-s="vars">${sub('Input Variables', ib('reset', 'Reset Input Variables', 'oe-vreset'))}<div id="oeIn">${inHtml(e)}</div></div>
        ${e.adv ? `<div class="oe-ts" data-s="hist">${sub(`Message History (${e.t.hist.length})`, ib('add', 'Add Message', 'oe-hadd') + ib('reset', 'Reset Message History', 'oe-hreset'))}${e.t.hist.map((h, i) => `<div class="oe-hm" data-i="${i}"><div class="oe-bbar"><ui5-segmented-button class="oe-hrole" accessible-name="Role">${ROLES.map(r => `<ui5-segmented-button-item data-r="${r}" ${h.role === r ? 'selected' : ''}>${Cap(r)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>${ib('delete', 'Delete', 'oe-hdel', e.t.hist.length < 2)}</div>
          <ui5-textarea class="oe-htext" rows="1" growing growing-max-lines="8" placeholder="Enter your prompt message here..." value="${esc(h.content)}" accessible-name="History message ${i + 1}"></ui5-textarea></div>`).join('')}</div>` : ''}
        <div class="oe-ts" data-s="resp">${sub('Response', ib('copy', 'Copy', 'oe-rcopy', !e.t.resp))}<div id="oeResp">${respHtml(e)}</div></div>
        ${e.adv ? `<div class="oe-ts" data-s="trace">${sub('Trace', ib('copy', 'Copy', 'oe-tcopy', !e.t.trace))}<div id="oeTrace">${e.t.trace ? `<div class="oe-rbox code"><pre>${esc(J(e.t.trace))}</pre></div>` : '<div class="pe-rbox empty"><span>Run a query to display result</span></div>'}</div></div>` : ''}</div></section>`;
  }
  function inHtml(e) {
    const ns = inputs(e);
    if (!ns.length) return '<div class="oe-none">No variables defined yet.</div>';
    return ns.map(n => { const req = !e.defaults[n]; return `<div class="oe-iv"><ui5-label show-colon ${req ? 'required' : ''} wrapping-type="Normal">${esc(n)}</ui5-label><ui5-textarea class="oe-ival" data-v="${esc(n)}" rows="1" growing growing-max-lines="8" value="${esc(valOf(e, n))}" accessible-name="${esc(n)}"></ui5-textarea></div>`; }).join('');
  }
  function runDis(e) {
    if (busy) return 'The orchestration service is running';
    if (!hasContent(e)) return 'Enter a message in the prompt template first';
    const miss = inputs(e).filter(n => !String(valOf(e, n)).trim());
    if (miss.length) return `Enter a value for ${miss.join(', ')}`;
    return '';
  }
  function respHtml(e) {
    const r = e.t.resp, er = e.t.err;
    if (er) return `<div class="oe-errill">${illus('ErrorScreen', 'Error Occurred', `${er.code} - ${er.loc}: ${er.msg}`, '', 'Spot')}</div>`;
    if (!r) return '<div class="pe-rbox empty"><span>Run a query to display result</span></div>';
    const one = (c, i) => `${r.choices.length > 1 ? `<div class="oe-choice">Choice ${i + 1}</div>` : ''}${c.tool ? `<pre>${esc(J(c.tool))}</pre>` : c.json ? `<pre>${esc(c.text)}</pre>` : md(c.text)}`;
    // no text at all: the box says why, otherwise a line below the answer does
    const note = r.filtered ? 'The output filter removed the answer. The Trace shows the category, and finish_reason is content_filter.' : r.cut ? LP.cutNote(r.choices[0].text, r.think) : ''; const none = r.choices.every(c => !c.tool && !c.text);
    return `${none && note ? `<div class="pe-rbox empty"><span>${note}</span></div>` : `<div class="oe-rbox ${r.choices.every(c => c.tool || c.json) ? 'code' : ''}">${r.choices.map(one).join('')}</div>${note ? `<div class="pe-cut">${note}</div>` : ''}`}
      <div class="oe-tokn"><span>Prompt Tokens:&nbsp; ${r.pt}</span><span>Response Tokens:&nbsp; ${r.rt}${r.think ? ` (${r.think} for reasoning)` : ''}</span></div>`;
  }

  /* ---------- events ---------- */
  function soft(e) {
    e.dirty = true; persist();
    const mod = $('#oeMod'); if (mod) mod.textContent = 'Current Draft';
    const sz = $('#oeSize'); if (sz) sz.innerHTML = sizeHtml(e);
    const sv = $('.oe-save'); if (sv) { const dis = !hasContent(e); sv.disabled = dis; sv.tooltip = dis ? 'Enter a message in the prompt template first' : ''; }
    const names = tplVars(e).join('|') + '#' + inputs(e).join('|');
    const box = $('#oeVars');
    if (box && box.dataset.names !== names) { box.innerHTML = varsTable(e); box.dataset.names = names; const h = $('#oeVarsH .t'); if (h) h.textContent = `Variable Definitions (${tplVars(e).length})`; wireVars(e); }
    const inb = $('#oeIn'); if (inb && inb.dataset.names !== names) { inb.innerHTML = inHtml(e); inb.dataset.names = names; wireIn(e); }
    runState(e);
  }
  function runState(e) { const b = $('#oeRun'); if (b) { const d = runDis(e); b.disabled = !!d; b.tooltip = d; } }
  function wireVars(e) { $$('#oeVars ui5-input[data-v]').forEach(i => i.addEventListener('input', () => { e.defaults[i.dataset.v] = i.value; e.dirty = true; persist(); const inb = $('#oeIn'); if (inb) { $$('.oe-ival', inb).forEach(t => { if (t.dataset.v === i.dataset.v && e.t.vals[t.dataset.v] == null) t.value = i.value; }); } runState(e); })); }
  function wireIn(e) { $$('#oeIn .oe-ival').forEach(t => t.addEventListener('input', () => { e.t.vals[t.dataset.v] = t.value; persist(); runState(e); })); }
  const redraw = () => { const c = $('#oeCfg'); U.oeKeep = c ? c.scrollTop : 0; const tb = $('#oeTB'); U.oeKeepT = tb ? tb.scrollTop : 0; save(); render(); };
  const change = (e, fn) => { fn(); e.dirty = true; redraw(); };

  function wire(e) {
    const c = $('#oeCfg'); if (c && U.oeKeep != null) c.scrollTop = U.oeKeep; U.oeKeep = null;
    const tb = $('#oeTB'); if (tb && U.oeKeepT != null) tb.scrollTop = U.oeKeepT; U.oeKeepT = null;
    if (U.oeGoto) { const s = $(`#oe-sec-${U.oeGoto}`); U.oeGoto = null; if (s && c) c.scrollTop = s.offsetTop - c.offsetTop; }
    // header
    const sv = $('.oe-save'); if (sv) { sv.addEventListener('click', () => saveDlg(false)); sv.addEventListener('arrow-click', () => showMenu(sv, [{ label: 'Save New Version', icon: 'save', disabled: !e.ref, fn: () => saveDlg(true) }])); }
    $('.oe-mode').addEventListener('selection-change', ev => { const m = ev.detail.selectedItems[0].dataset.m; if (m === 'form' && $('#oeJsonErr') && $('#oeJsonErr').innerHTML) toast('The JSON has errors. The form shows the last valid configuration.'); e.mode = m; redraw(); });
    $('#oeUpl').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) upload(f); });
    $('#oeImg').addEventListener('change', ev => { addFiles(e, U.oeAttach || 0, [...ev.target.files]); ev.target.value = ''; });
    // splitter
    const sp = $('.oe-split'); if (sp) sp.addEventListener('pointerdown', ev => { ev.preventDefault(); const body = $('.oe-body'); const r = body.getBoundingClientRect(); sp.setPointerCapture(ev.pointerId);
      const mv = x => { const w = Math.max(300, Math.min(r.width * 0.6, r.right - x.clientX - 8)); U.oeW = Math.round(w); body.style.setProperty('--oe-w', U.oeW + 'px'); };
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', () => sp.removeEventListener('pointermove', mv), { once: true }); });
    if (sp) sp.addEventListener('keydown', ev => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { U.oeW = Math.max(300, (U.oeW || 400) + (ev.key === 'ArrowLeft' ? 24 : -24)); $('.oe-body').style.setProperty('--oe-w', U.oeW + 'px'); } });
    wireTest(e);
    if (e.mode === 'json') { wireJson(e); return; }
    // modules list
    const adv = $('.oe-adv'); adv.addEventListener('change', () => { e.adv = adv.checked; redraw(); });
    $$('.oe-mi').forEach(it => { it.addEventListener('click', ev => { if (ev.target.closest('ui5-switch')) return; const s = $(`#oe-sec-${it.dataset.k}`); const cb2 = $('#oeCfg'); if (s && cb2) cb2.scrollTo({ top: s.offsetTop - cb2.offsetTop, behavior: 'smooth' }); });
      it.addEventListener('keydown', ev => { if (ev.key === 'Enter') it.click(); }); });
    $$('.oe-msw').forEach(sw => sw.addEventListener('change', () => { const k = sw.dataset.k; e.on[k] = sw.checked; if (sw.checked) U.oeGoto = k; e.dirty = true; e.t.nodes = ''; redraw(); }));
    wireModel(e); wireTemplate(e); wireVars(e);
    if (e.on.grounding) wireGrounding(e);
    if (e.on.tools) wireCode('oeTools', v => { e.tools = v; e.dirty = true; persist(); });
    if (e.on.rf) wireCode('oeRf', v => { e.rf = v; e.dirty = true; persist(); });
    const tr = $('.oe-treset'); if (tr) tr.addEventListener('click', () => change(e, () => { e.tools = J(TOOLS_NEW); }));
    const rr = $('.oe-rfreset'); if (rr) rr.addEventListener('click', () => change(e, () => { e.rf = J(RF_NEW); }));
    // validation messages for tools and response format refresh when the editor loses focus
    $$('#oeTools textarea, #oeRf textarea').forEach(t => t.addEventListener('change', () => redraw()));
    $$('.oe-lang').forEach(i => i.addEventListener('click', () => langDlg(e, i.dataset.k, i.dataset.f)));
    if (e.on.mask) wireMask(e);
    ['fin', 'fout'].forEach(k => { if (e.on[k]) wireFilter(e, k); });
  }
  function wireModel(e) {
    const mi = $('.oe-model'); if (mi) { $('.vh', mi).addEventListener('click', () => modelDlg(e)); mi.addEventListener('keydown', ev => { if (ev.key === 'F4' || ev.key === 'Enter') { ev.preventDefault(); modelDlg(e); } else if (ev.key !== 'Tab') ev.preventDefault(); }); }
    const m = cur(e);
    $$('.oe-pck').forEach(ck => ck.addEventListener('change', () => change(e, () => { const k = ck.dataset.k; e.poff = ck.checked ? e.poff.filter(x => x !== k) : e.poff.concat(k); })));
    $$('.oe-psl').forEach(s => s.addEventListener('change', () => { e.params[s.dataset.k] = +s.value; e.dirty = true; persist(); const h = $('#oeMod'); if (h) h.textContent = 'Current Draft'; }));
    $$('.oe-psel').forEach(s => s.addEventListener('change', () => change(e, () => { e.params[s.dataset.k] = s.selectedOption.value; })));
    const pm = $('.oe-pmode'); if (pm) pm.addEventListener('selection-change', ev => { e.pjson = ev.detail.selectedItems[0].dataset.v === 'json'; redraw(); });
    const pr = $('.oe-preset'); if (pr) pr.addEventListener('click', () => change(e, () => { e.params = {}; e.poff = []; e.pextra = {}; }));
    wireCode('oeParams', v => {
      const p = parse(v); const box = $('#oeParamsErr');
      if (p.err || !p.v || typeof p.v !== 'object' || Array.isArray(p.v)) { box.innerHTML = jerr(p.err ? `Invalid JSON: ${p.err}` : 'Enter the parameters as one JSON object.'); return; }
      const got = Object.fromEntries(Object.entries(p.v).map(([k, x]) => [LP.capName(m, k), x])); const ps = LP.paramsFor(m, got); const bad = [];
      const params = {}; const extra = {};
      Object.entries(got).forEach(([k, x]) => { const d = ps.find(q => q.k === k); if (d && (d.options ? d.options.includes(x) : typeof x === 'number' && x >= d.min && x <= d.max)) params[k] = x; else if (k === 'n' && Number.isInteger(x) && x >= 1 && x <= 4) extra.n = x; else if (k === 'reasoning_effort' && !d && ModelParams.reasons(m) && ['none', 'minimal', 'low', 'medium', 'high'].includes(x)) extra[k] = x; else bad.push(k); });
      if (ps.some(d => mustP(m, d) && !(d.k in params))) bad.push('max_tokens (required)');
      box.innerHTML = bad.length ? jerr(`Not valid for ${m.label}, ignored: ${bad.join(', ')}`) : '';
      e.params = params; e.poff = ps.map(d => d.k).filter(k => !(k in params) && !(m.provider === 'Anthropic' && k === 'max_tokens')); e.pextra = extra; e.dirty = true; persist();
    });
  }
  function wireTemplate(e) {
    const st = $('.oe-seltpl'); if (st) st.addEventListener('click', () => LP.pickTemplate(t => change(e, () => {
      e.blocks = (t.messages || []).map(x => ({ role: x.role, content: x.content, files: [] })); if (!e.blocks.length) e.blocks = [{ role: 'user', content: '', files: [] }];
      Object.assign(e.defaults, t.defaults || {});
      if ((t.tools || []).length) { e.on.tools = true; e.tools = J(t.tools.map(s => JSON.parse(s))); }
      if (t.rf) { const r = JSON.parse(t.rf); e.on.rf = true; e.rf = J(r.type ? r : { type: 'json_schema', json_schema: r }); }
      toast(`Template ${t.name} ${t.version} loaded`);
    })));
    const ab = $('.oe-addb'); if (ab) ab.addEventListener('click', () => change(e, () => { e.blocks.push({ role: 'user', content: '', files: [] }); }));
    $$('.oe-blk').forEach(el => {
      const i = +el.dataset.i; const b = e.blocks[i]; const ta = $('.oe-text', el);
      $('.oe-role', el).addEventListener('selection-change', ev => change(e, () => { b.role = ev.detail.selectedItems[0].dataset.r; if (b.role !== 'user') { (b.files || []).forEach(f => { delete FILES[f.id]; }); b.files = []; } }));
      ta.addEventListener('input', () => { b.content = ta.value; soft(e); });
      ta.addEventListener('focusin', () => { U.oeCaret = i; });
      ta.addEventListener('paste', ev => { const fl = [...(ev.clipboardData && ev.clipboardData.files || [])]; if (fl.length) { ev.preventDefault(); addFiles(e, i, fl); } });
      $('.oe-att', el).addEventListener('click', () => { U.oeAttach = i; $('#oeImg').click(); });
      $('.oe-bcp', el).addEventListener('click', () => copy(b.content));
      const addVar = () => { const used = tplVars(e); let n = 1; while (used.includes(`input_variable_${n}`)) n++; const tok = `{{?input_variable_${n}}}`; const inner = ta.shadowRoot && ta.shadowRoot.querySelector('textarea');
        const pos = U.oeCaret === i && inner && inner.selectionStart != null ? inner.selectionStart : b.content.length; b.content = b.content.slice(0, pos) + tok + b.content.slice(pos); ta.value = b.content; soft(e); };
      const del = () => change(e, () => { (b.files || []).forEach(f => { delete FILES[f.id]; }); e.blocks.splice(i, 1); });
      $('.oe-addv', el).addEventListener('click', addVar);
      $('.oe-delb', el).addEventListener('click', del);
      $('.oe-bmore', el).addEventListener('click', ev => showMenu(ev.currentTarget, [{ label: 'Add Variable', icon: 'syntax', fn: addVar }, { label: 'Delete', icon: 'delete', disabled: e.blocks.length < 2, fn: del }]));
      $$('.pe-files .rm', el).forEach(x => x.addEventListener('click', () => change(e, () => { const id = x.closest('[data-f]').dataset.f; b.files = b.files.filter(f => f.id !== id); delete FILES[id]; })));
    });
  }
  function addFiles(e, i, list) {
    const m = cur(e); const b = e.blocks[i]; if (!b || b.role !== 'user') return;
    list.forEach(f => {
      const img = /^image\/(png|jpeg|gif|webp)$/.test(f.type), pdf = f.type === 'application/pdf';
      if ((img && !m.inputs.includes('Image')) || (pdf && !m.inputs.includes('PDF')) || (!img && !pdf)) { toast(`${f.name}: ${m.label} accepts ${[m.inputs.includes('Image') ? 'images (PNG, JPEG, GIF, WebP)' : '', m.inputs.includes('PDF') ? 'PDF files' : ''].filter(Boolean).join(' and ') || 'text only'}`); return; }
      if (sizeOf(e) + f.size * 4 / 3 > LIMIT) { toast(`${f.name} does not fit: messages are limited to 5.00 MB across all inputs.`); return; }
      const r = new FileReader(); r.onload = () => { const id = uid('f'); FILES[id] = r.result; b.files = (b.files || []).concat({ id, name: f.name, type: f.type, size: f.size }); e.dirty = true; redraw(); }; r.readAsDataURL(f);
    });
  }
  function wireGrounding(e) {
    const add = $('.oe-gadd'); if (add) add.addEventListener('click', () => change(e, () => { let n = 1; while (e.g.inputs.includes(`grounding_input_variable_${n}`)) n++; e.g.inputs.push(`grounding_input_variable_${n}`); }));
    $$('.oe-gin').forEach(r => { const i = +r.dataset.i; const s = $('.oe-gsel', r); s.addEventListener('change', () => { const v = s.selectedOption.value; if (e.g.inputs.some((x, j) => x === v && j !== i)) { toast('Variables must have unique names.'); redraw(); return; } change(e, () => { e.g.inputs[i] = v; }); });
      const d = $('.oe-gdel', r); if (d) d.addEventListener('click', () => change(e, () => { e.g.inputs.splice(i, 1); })); });
    const out = $('.oe-gout'); if (out) out.addEventListener('change', () => change(e, () => { e.g.output = out.value.trim() || 'grounding_output_variable'; }));
    const hs = $('.oe-ghelp'); if (hs) hs.addEventListener('change', () => change(e, () => { e.g.help = hs.checked; }));
    const ra = $('.oe-radd'); if (ra) ra.addEventListener('click', () => repoDlg(e));
    $$('.oe-rdel').forEach(b => b.addEventListener('click', () => change(e, () => { e.g.repos = e.g.repos.filter(x => x !== b.dataset.id); if (e.g.lim) e.g.lim[b.dataset.id] = undefined; })));
    $$('.oe-rlim').forEach(w => { const id = w.dataset.id; const cur = () => { e.g.lim = e.g.lim || {}; return e.g.lim[id] || (e.g.lim[id] = { k: 'chunks', n: 0 }); };
      $('.oe-rlk', w).addEventListener('selection-change', ev => { cur().k = ev.detail.selectedItems[0].dataset.k; e.dirty = true; persist(); });
      $('.oe-rln', w).addEventListener('change', ev => { const n = Math.max(0, Math.floor(+ev.target.value || 0)); cur().n = n; if (!n) e.g.lim[id] = undefined; e.dirty = true; persist(); }); });
  }
  function wireMask(e) {
    const x = e.mask;
    $('.oe-mmode').addEventListener('selection-change', ev => change(e, () => { x.method = ev.detail.selectedItems[0].dataset.v; }));
    $('.oe-mgr').addEventListener('change', ev => change(e, () => { x.grounding = ev.target.checked; }));
    $('.oe-mall').addEventListener('change', ev => change(e, () => { x.types = ev.target.checked ? O.MASK.map(t => t.k) : []; }));
    $('.oe-mreset').addEventListener('click', () => change(e, () => { x.types = []; x.grounding = false; }));
    $$('.oe-mck').forEach(c => c.addEventListener('change', () => change(e, () => { x.types = c.checked ? x.types.concat(c.dataset.k) : x.types.filter(k => k !== c.dataset.k); })));
    const inp = $('.oe-alin'); const addA = () => { const v = inp.value.trim(); if (!v) return; if (x.allow.includes(v)) { toast('This string is already in the allow list.'); return; } change(e, () => { x.allow.push(v); }); };
    $('.oe-aladd').addEventListener('click', addA); inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') addA(); });
    $$('.oe-alrm').forEach(r => r.addEventListener('click', () => change(e, () => { x.allow.splice(+r.dataset.i, 1); })));
  }
  function wireFilter(e, k) {
    const f = e[k]; const sec = $(`#oe-sec-${k}`); if (!sec) return; const forced = k === 'fout' && forcedOut(cur(e));
    const keep = () => { if (forced && !f.azSel.length && !f.lg.length) { f.azSel = O.AZ.map(a => a[0]); toast('Output filtering is mandatory for this model: Azure Content Safety was selected again.'); } };
    $('.oe-ftabs', sec).addEventListener('tab-select', ev => { f.tab = ev.detail.tab.dataset.t; redraw(); });
    $$('.oe-fck', sec).forEach(c => c.addEventListener('change', () => change(e, () => { f.azSel = c.checked ? f.azSel.concat(c.dataset.c) : f.azSel.filter(x => x !== c.dataset.c); if (!f.azSel.length) f.extra = false; })));
    $$('.oe-fsl', sec).forEach(s => { s.addEventListener('input', () => { const l = $(`.oe-flbl[data-c="${s.dataset.c}"]`, sec); if (l) l.textContent = O.AZ_LABEL[+s.value]; }); s.addEventListener('change', () => { f.az[s.dataset.c] = +s.value; e.dirty = true; persist(); }); });
    $$('.oe-lck', sec).forEach(c => c.addEventListener('change', () => change(e, () => { f.lg = c.checked ? f.lg.concat(c.dataset.c) : f.lg.filter(x => x !== c.dataset.c); })));
    $$('.oe-fall', sec).forEach(c => c.addEventListener('change', () => change(e, () => { if (c.dataset.t === 'az') { f.azSel = c.checked ? O.AZ.map(a => a[0]) : []; if (!c.checked) f.extra = false; } else f.lg = c.checked ? O.LG.map(l => l[0]) : []; keep(); })));
    $$('.oe-freset', sec).forEach(b => b.addEventListener('click', () => change(e, () => { if (f.tab === 'az') { f.azSel = forced ? O.AZ.map(a => a[0]) : []; f.az = filt().az; f.extra = false; } else f.lg = forced ? O.LG.map(l => l[0]) : []; })));
    const fx = $('.oe-fx', sec); if (fx) fx.addEventListener('change', () => { f.extra = fx.checked; e.dirty = true; persist(); });
  }
  function wireJson(e) {
    $('.oe-jcopy').addEventListener('click', () => copy(J(toSpec(e, 'short'))));
    wireCode('oeJson', v => {
      const box = $('#oeJsonErr'); const p = parse(v);
      if (p.err) { box.innerHTML = jerr(`Invalid JSON: ${p.err}`); return; }
      try {
        const r = fromSpec(p.v); const files = e.blocks.map(b => b.files || []);
        Object.assign(e, r.d); e.blocks.forEach((b, i) => { if (files[i] && files[i].length && b.role === 'user') b.files = files[i]; });
        box.innerHTML = r.ignored.length ? jerr(`Not valid for ${cur(e).label}, ignored: ${r.ignored.join(', ')}`) : '';
        e.dirty = true; persist(); const inb = $('#oeIn'); if (inb) { inb.innerHTML = inHtml(e); wireIn(e); } runState(e);
        const pipe = $('#oePipe'); if (pipe) pipe.innerHTML = active(e).map((k, i) => `${i ? '<span class="ln"></span>' : ''}<span class="nd" title="${esc(O.mod(k).l)}"><ui5-icon name="${O.mod(k).icon}"></ui5-icon></span>`).join('');
      } catch (x) { box.innerHTML = jerr(x.message); }
    });
  }
  function wireTest(e) {
    $('#oeRun').addEventListener('click', () => run());
    const mk = $('.oe-mkdep'); if (mk) mk.addEventListener('click', () => { LP.createOrch(); setTimeout(() => render(), 50); });
    wireIn(e);
    const vr = $('.oe-vreset'); if (vr) vr.addEventListener('click', () => { e.t.vals = {}; const inb = $('#oeIn'); inb.innerHTML = inHtml(e); wireIn(e); runState(e); save(); });
    const ha = $('.oe-hadd'); if (ha) ha.addEventListener('click', () => { const last = e.t.hist[e.t.hist.length - 1]; e.t.hist.push({ role: last && last.role === 'user' ? 'assistant' : 'user', content: '' }); redraw(); });
    const hr = $('.oe-hreset'); if (hr) hr.addEventListener('click', () => { e.t.hist = [{ role: 'system', content: '' }]; redraw(); });
    $$('.oe-hm').forEach(el => { const i = +el.dataset.i; const h = e.t.hist[i];
      $('.oe-hrole', el).addEventListener('selection-change', ev => { h.role = ev.detail.selectedItems[0].dataset.r; save(); });
      $('.oe-htext', el).addEventListener('input', ev => { h.content = ev.target.value; persist(); });
      $('.oe-hdel', el).addEventListener('click', () => { e.t.hist.splice(i, 1); redraw(); }); });
    const rc = $('.oe-rcopy'); if (rc) rc.addEventListener('click', () => { const r = e.t.resp; if (r) copy(r.choices.map(c => c.tool ? J(c.tool) : c.text).join('\n\n')); });
    const tc = $('.oe-tcopy'); if (tc) tc.addEventListener('click', () => { if (e.t.trace) copy(J(e.t.trace)); });
    // tabs scroll to their section; scrolling selects the tab of the section on top
    const tabs = $('.oe-ttabs'); const tb = $('#oeTB'); if (!tabs || !tb) return;
    let lock = 0;
    tabs.addEventListener('tab-select', ev => { const s = $(`.oe-ts[data-s="${ev.detail.tab.dataset.s}"]`, tb); if (s) { lock = Date.now(); tb.scrollTo({ top: s.offsetTop - tb.offsetTop, behavior: 'smooth' }); } });
    tb.addEventListener('scroll', () => { if (Date.now() - lock < 700) return; const secs = $$('.oe-ts', tb); let k = secs[0] && secs[0].dataset.s;
      secs.forEach(s => { if (s.offsetTop - tb.offsetTop <= tb.scrollTop + 24) k = s.dataset.s; }); if (tb.scrollTop + tb.clientHeight >= tb.scrollHeight - 4) k = secs[secs.length - 1].dataset.s;
      const tt = $$('ui5-tab', tabs); if (!tt.some(t => t.dataset.s === k && t.selected)) { tt.forEach(t => { t.selected = false; }); const n2 = tt.find(t => t.dataset.s === k); if (n2) n2.selected = true; } });
    if (U.oeShow) { const s = $(`.oe-ts[data-s="${U.oeShow}"]`, tb); U.oeShow = null; if (s) { lock = Date.now(); tb.scrollTop = s.offsetTop - tb.offsetTop; } }
  }

  /* ---------- dialogs ---------- */
  function modelDlg(e) {
    const od = LP.orchDeployment();
    const { d, close } = dialogShell('Model Selection', 'xl'); d.classList.add('mb-dlg', 'pe-mdlg');
    const st = U.oePick = U.oePick || LP.newModelState({ open: { cap: false, in: true, host: true, prov: false, acc: false, other: true } });
    const extra = `<div class="mb-od"><ui5-label show-colon wrapping-type="None" title="Orchestration Deployment ID">Orchestration Deployment ID</ui5-label><ui5-input readonly value="${esc(od ? od.id : '')}"><ui5-icon slot="icon" name="copy" interactive class="odcp" title="Copy"></ui5-icon></ui5-input></div>`;
    const b = LP.modelBrowser(st, { base: MODELS.filter(x => usable(x)), extraFilters: extra, selected: x => x.key === e.model,
      pick: x => { close(); if (x.key !== e.model) change(e, () => { e.model = x.key; e.params = {}; e.poff = []; e.pextra = {}; if (forcedOut(x)) { e.on.fout = true; if (!e.fout.azSel.length && !e.fout.lg.length) e.fout.azSel = O.AZ.map(a => a[0]); }
        if (e.blocks.some(bl => (bl.files || []).length) && !x.inputs.includes('Image')) toast(`${x.label} does not accept images. Remove the images, or the run fails.`); }); } });
    d.innerHTML = `<div class="dlg-content">${b.html}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="cl">Cancel</ui5-button></div>`;
    $('.cl', d).addEventListener('click', close); const cp = $('.odcp', d); if (cp) cp.addEventListener('click', () => copy(od ? od.id : ''));
    b.after();
  }
  function langDlg(e, k, fld) {
    const x = e[k]; let q = '';
    const { d, close } = dialogShell(fld === 'src' ? 'Select Source Language' : 'Select Target Language', 'sm'); d.classList.add('lp-dlg', 'oe-ldlg');
    const list = (fld === 'src' ? [['', 'Auto-Detect']] : []).concat(O.LANGS);
    const draw = () => { $('.ll', d).innerHTML = list.filter(([c, n]) => !q || n.toLowerCase().includes(q) || c.toLowerCase().includes(q)).map(([c, n]) => `<ui5-li data-c="${c}" description="${esc(c)}" ${x[fld] === c ? 'selected' : ''}>${esc(n)}</ui5-li>`).join(''); };
    d.innerHTML = `<div class="dlg-content"><ui5-input class="lq" placeholder="Search" show-clear-icon accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-list class="ll" selection-mode="Single"></ui5-list></div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    draw(); $('.lq', d).addEventListener('input', ev => { q = ev.target.value.toLowerCase(); draw(); });
    $('.ll', d).addEventListener('selection-change', ev => { const it = ev.detail.selectedItems[0]; if (!it) return; close(); change(e, () => { x[fld] = it.dataset.c; }); });
    $('.no', d).addEventListener('click', close);
  }
  function repoDlg(e) {
    const all = LP.inRg(ai().repos); const sel = new Set(e.g.repos); let q = '';
    const { d, close } = dialogShell('Data Repository Selection', 'md'); d.classList.add('lp-dlg', 'oe-rdlg');
    const draw = () => { const rows = all.filter(r => !q || r.name.toLowerCase().includes(q));
      $('.cnt', d).textContent = `Data Repositories (${sel.size}/${all.length})`;
      $('.rl', d).innerHTML = rows.map(r => `<div class="oe-rcard ${sel.has(r.id) ? 'sel' : ''}" data-id="${esc(r.id)}"><ui5-checkbox ${sel.has(r.id) ? 'checked' : ''} accessible-name="${esc(r.name)}"></ui5-checkbox><div><div class="n">${esc(r.name)}</div><div class="i">${esc(r.id)}</div><div class="i">${esc(r.store)} · ${r.docs.length} documents · ${esc(({ FINISHED: 'Completed', FINISHEDWITHERRORS: 'Completed with errors', INPROGRESS: 'In Progress', NEW: 'New' })[r.status] || r.status)}</div></div></div>`).join('') || `<div class="oe-none">${all.length ? 'No repositories match your search.' : 'No data repositories in this resource group. Create a pipeline in Grounding Management first.'}</div>`;
      $$('.oe-rcard', d).forEach(c => c.addEventListener('click', () => { const id = c.dataset.id; if (sel.has(id)) sel.delete(id); else sel.add(id); draw(); })); };
    d.innerHTML = `<div class="dlg-content"><div class="lp-tplbar"><b class="cnt"></b><span class="grow"></span><ui5-input class="lp-search rq" placeholder="Search" show-clear-icon accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div class="rl"></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Select</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    draw(); $('.rq', d).addEventListener('input', ev => { q = ev.target.value.toLowerCase(); draw(); });
    $('.ok', d).addEventListener('click', () => { close(); change(e, () => { e.g.repos = [...sel]; }); }); $('.no', d).addEventListener('click', close);
  }
  const nextPatch = v => { const p = v.split('.').map(Number); p[2]++; return p.join('.'); };
  const cmpV = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  function saveDlg(newVersion) {
    const e = ed();
    if (!hasContent(e)) return;
    const bad = tplVars(e).filter(O.badName); if (bad.length) { toast(`Fix the variable name first: ${bad[0]}`); return; }
    if (e.on.tools && (parse(e.tools).err || !Array.isArray(parse(e.tools).v))) { toast('Fix the JSON of Tool Calling first.'); return; }
    if (e.on.rf && parse(e.rf).err) { toast('Fix the JSON of Response Format first.'); return; }
    if (e.blocks.some(b => (b.files || []).length)) { infoDlg('Save Orchestration Configuration', '<p style="margin:0">Configurations that contain images can\'t be saved. Remove the images from the prompt template, or download the workflow as JSON.</p>', 'sm'); return; }
    const c0 = e.ref && cfgs().find(c => c.cid === e.ref);
    const fam = (n, s) => cfgs().filter(c => c.name === n && c.scenario === s);
    const v = { name: e.name === 'Untitled_Configuration' && !c0 ? '' : e.name, scenario: e.scenario || '', auto: true, ver: '' };
    let errs = {};
    const { d, close } = dialogShell(newVersion ? 'Save New Version' : 'Save Orchestration Configuration', 'sm'); d.classList.add('lp-dlg', 'pe-savedlg', 'lp-cozy', 'oe-savedlg'); d.setAttribute('initial-focus', 'oeSaveTop');
    const draw = () => {
      const scen = [...new Set(cfgs().map(c => c.scenario).concat(['orchestration', 'foundation-models', 'genai-evaluations', 'genai-optimizations']))].sort();
      const hi = c0 ? fam(c0.name, c0.scenario).map(c => c.version).sort(cmpV).pop() : '0.0.1';
      d.innerHTML = `<div class="dlg-content lp-form" id="oeSaveTop" tabindex="-1"><p class="pe-snote">Configuration is stored at tenant level.</p>
        ${newVersion ? `<div class="lpf"><ui5-label>Version</ui5-label><div class="oc-rad"><ui5-radio-button name="oe-ver" value="auto" text="Automatic Versioning (${esc(nextPatch(hi))})" ${v.auto ? 'checked' : ''}></ui5-radio-button><ui5-radio-button name="oe-ver" value="own" text="Enter a Version (SemVer)" ${v.auto ? '' : 'checked'}></ui5-radio-button></div>
          ${v.auto ? '' : `<ui5-input name="ver" value="${esc(v.ver)}" placeholder="For example, 1.0.0" ${errs.ver ? 'value-state="Negative"' : ''} accessible-name="Version">${errs.ver ? `<div slot="valueStateMessage">${esc(errs.ver)}</div>` : ''}</ui5-input>`}</div>
          <p class="oe-svnote">${esc(c0.name)} · ${esc(c0.scenario)} · highest version ${esc(hi)}</p>`
        : `<div class="lpf"><ui5-label show-colon required>Orchestration Configuration Name</ui5-label><ui5-input name="name" value="${esc(v.name)}" ${errs.name ? 'value-state="Negative"' : ''} accessible-name="Orchestration Configuration Name">${errs.name ? `<div slot="valueStateMessage">${esc(errs.name)}</div>` : ''}</ui5-input></div>
          <div class="lpf"><ui5-label show-colon required>Scenario Name</ui5-label><ui5-combobox name="scenario" value="${esc(v.scenario)}" ${errs.scenario ? 'value-state="Negative"' : ''} accessible-name="Scenario Name">${scen.map(s => `<ui5-cb-item text="${esc(s)}"></ui5-cb-item>`).join('')}${errs.scenario ? `<div slot="valueStateMessage">${esc(errs.scenario)}</div>` : ''}</ui5-combobox></div>`}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Save</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
      $$('ui5-radio-button[name="oe-ver"]', d).forEach(r => r.addEventListener('change', () => { if (r.checked) { read(); v.auto = r.value === 'auto'; draw(); } }));
      $('.ok', d).addEventListener('click', submit); $('.no', d).addEventListener('click', close);
    };
    const read = () => { $$('ui5-input[name], ui5-combobox[name]', d).forEach(x => { v[x.getAttribute('name')] = String(x.value || '').trim(); }); };
    const submit = () => {
      read(); errs = {}; const spec = toSpec(e); const rev = { id: guid(), created: now(), spec }; let c; let msg;
      if (newVersion) {
        const hi = fam(c0.name, c0.scenario).map(x => x.version).sort(cmpV).pop(); const ver = v.auto ? nextPatch(hi) : v.ver;
        if (!/^\d+\.\d+\.\d+$/.test(ver)) errs.ver = 'Enter a version in SemVer format, such as 1.0.0'; else if (fam(c0.name, c0.scenario).some(x => x.version === ver)) errs.ver = `Version ${ver} already exists`;
        if (Object.keys(errs).length) { draw(); return; }
        c = { cid: uid('oc'), name: c0.name, scenario: c0.scenario, version: ver, revs: [rev] }; cfgs().push(c); msg = `Version ${ver} of ${c.name} saved`;
      } else {
        ['name', 'scenario'].forEach(k => { if (!v[k]) errs[k] = 'Enter a value'; else if (!/^[A-Za-z0-9][\w.-]{0,127}$/.test(v[k])) errs[k] = 'Use letters, digits, hyphens (-), underscores (_) and periods (.), without spaces'; });
        if (Object.keys(errs).length) { draw(); return; }
        const same = c0 && c0.name === v.name && c0.scenario === v.scenario;
        if (same) { c = c0; c.revs.push(rev); msg = `${c.name} ${c.version} saved as a new revision`; }
        else { const f = fam(v.name, v.scenario); const ver = f.length ? nextPatch(f.map(x => x.version).sort(cmpV).pop()) : '0.0.1';
          c = { cid: uid('oc'), name: v.name, scenario: v.scenario, version: ver, revs: [rev] }; cfgs().push(c); msg = f.length ? `Saved as version ${ver} of ${v.name}` : `Orchestration configuration ${v.name} saved`; }
      }
      Object.assign(e, { ref: c.cid, rev: rev.id, name: c.name, version: c.version, scenario: c.scenario, modified: rev.created, dirty: false });
      close(); const cb2 = $('#oeCfg'); U.oeKeep = cb2 ? cb2.scrollTop : 0; commit(msg);
    };
    draw();
  }
  function revPop(opener) {
    const e = ed(); const c = e.ref && cfgs().find(x => x.cid === e.ref);
    const rows = c ? c.revs.slice().reverse() : [];
    LP.pop(opener, `<div class="oe-revs"><div class="h">Revisions${c ? ` (${c.revs.length})` : ''}</div>${e.dirty || !c ? '<div class="oe-rv cur"><span>Current Draft</span><span class="muted">not saved</span></div>' : ''}
      ${rows.map(r => `<div class="oe-rv ${r.id === e.rev && !e.dirty ? 'sel' : ''}" data-id="${esc(r.id)}" tabindex="0"><span>${esc(LP.ts(r.created))}</span><span class="muted mono-ish">${esc(r.id.slice(0, 8))}</span></div>`).join('')}
      ${c ? '' : '<div class="oe-none">Save the configuration to create revisions. Every save of the same name, scenario and version adds one.</div>'}</div>`, p => {
      $$('.oe-rv[data-id]', p).forEach(el => el.addEventListener('click', () => { p.open = false; const r = c.revs.find(x => x.id === el.dataset.id); if (r.id === e.rev && !e.dirty) return;
        leaveCheck(() => { const keep = { adv: e.adv, mode: e.mode, t: e.t }; setEd(Object.assign(draftFrom(c, r), keep)); save(); render(); toast(`Revision of ${LP.ts(r.created)} opened`); }, 'Open'); }));
    });
  }
  function delCfg() {
    const e = ed(); const c = cfgs().find(x => x.cid === e.ref); if (!c) return;
    const fam = cfgs().filter(x => x.name === c.name && x.scenario === c.scenario); const r = c.revs.find(x => x.id === e.rev) || head(c);
    const what = c.revs.length > 1 ? 'rev' : fam.length > 1 ? 'ver' : 'cfg';
    const t = { rev: ['Delete Revision', `Delete the current revision (${esc(LP.ts(r.created))}) of <b>${esc(c.name)}</b> ${esc(c.version)}? The other revisions stay.`], ver: ['Delete Version', `<b>${esc(c.name)}</b> ${esc(c.version)} has a single revision, so version ${esc(c.version)} is deleted. The other versions stay.`],
      cfg: ['Delete Configuration', `<b>${esc(c.name)}</b> has a single version with a single revision, so the configuration is deleted.`] }[what];
    confirmDlg(t[0], `${t[1]} You can't undo this.`, () => {
      if (what === 'rev') { c.revs = c.revs.filter(x => x !== r); const h = head(c); setEd(Object.assign(draftFrom(c, h), { adv: e.adv, mode: e.mode, t: e.t })); commit('Revision deleted'); return; }
      ai().orchCfgs = cfgs().filter(x => x !== c); setEd(blank()); save(); go(L('orchestration')); toast(what === 'ver' ? `Version ${c.version} deleted` : `${c.name} deleted`);
    }, 'Delete', true);
  }
  function download() {
    const e = ed(); const blob = new Blob([J(toSpec(e))], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${e.name || 'orchestration'}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    toast(`${a.download} downloaded`);
  }
  function upload(file) {
    const e = ed();
    if (file.size > 200 * 1024) { LP.apiError({ error: { request_id: guid(), code: 400, message: `${file.name} is larger than 200 KB. The size of the file cannot exceed 200 KB.`, location: 'Upload' } }); return; }
    const r = new FileReader();
    r.onload = () => {
      const p = parse(r.result); if (p.err) { LP.apiError({ error: { request_id: guid(), code: 400, message: `${file.name} is not valid JSON: ${p.err}`, location: 'Upload' } }); return; }
      let x; try { x = fromSpec(p.v); } catch (er) { LP.apiError({ error: { request_id: guid(), code: 400, message: er.message, location: 'Upload' } }); return; }
      if (x.images) { infoDlg('Upload', '<p style="margin:0">Orchestration workflows containing images can be downloaded in JSON format, but cannot be uploaded.</p>', 'sm'); return; }
      Object.keys(FILES).forEach(k => { if (e.blocks.some(b => (b.files || []).some(f => f.id === k))) delete FILES[k]; });
      Object.assign(e, x.d, { dirty: true }); if (OPT.some(k => x.d.on[k])) e.adv = true; e.t.nodes = ''; e.t.resp = null; e.t.err = null; e.t.trace = null;
      redraw(); toast(x.ignored.length ? `Uploaded. Parameters not valid for ${cur(e).label} were ignored: ${x.ignored.join(', ')}` : `${file.name} uploaded`);
    };
    r.readAsText(file);
  }

  /* ---------- Run ---------- */
  const rnd = n => Array.from({ length: n }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');
  const toks = s => Math.max(1, Math.round(String(s || '').length / 4));
  function grounded(query, chunks) {
    if (!chunks.length) return "I couldn't find information about this in the retrieved content, so I cannot answer it with certainty. Try other words, or check that the right data repositories are selected.";
    const c = chunks[0]; const lead = c.text.replace(/^Section [\d.]+(?: [A-Za-z ]+)?:\s*/, '').split(/(?<=\.)\s/)[0]; const more = [...new Set(chunks.slice(1).map(x => x.doc))].filter(d => d !== c.doc);
    return `Based on the retrieved content from **${c.doc}**, ${lead.charAt(0).toLowerCase() + lead.slice(1)}\n\nThis is stated in the document as:\n\n> "${c.text}"\n\n${more.length ? `Related content was also found in ${more.map(d => `**${d}**`).join(', ')}.\n\n` : ''}If you need more details, read the complete document or contact the document owner.`;
  }
  const vary = (t, i) => i ? t.replace(/^Hello!/, 'Hi there!').replace(/\bHere is\b/, "Here's").replace(/\bBased on\b/, 'According to').replace(/\*\*Day 1:\*\* [^\n]+/, '**Day 1:** Arrival, check-in and an easy walk through the old town') : t;
  function run() {
    const e = ed(); if (busy || runDis(e)) return;
    const m = cur(e); const od = LP.orchDeployment(); const rid = guid(); const inter = {}; const created = Math.floor(Date.now() / 1000);
    e.t.resp = null; e.t.err = null; e.t.trace = null;
    const evt = ok => { if (window.PR) PR.emit('orch-run', { ok, rg: ai().rg, model: e.model, on: Object.assign({}, e.on), roles: e.blocks.filter(b => b.content.trim()).map(b => b.role), text: tplText(e).slice(0, 4000), vars: Object.keys(e.defaults || {}), mask: e.mask, fin: e.fin, fout: e.fout, tin: e.tin, tout: e.tout, repos: e.g.repos.length, name: e.name, code: ok ? 200 : (e.t.err || {}).code, loc: (e.t.err || {}).loc || '',
      resp: ok ? String(e.t.resp.choices[0].text || '').slice(0, 900) : '', calls: ok ? (e.t.resp.choices[0].tool || []).map(c => ({ n: c.function.name, a: String(c.function.arguments).slice(0, 300) })) : [], tools: e.on.tools ? [].concat(parse(e.tools).v || []).map(t => ((t || {}).function || {}).name).filter(Boolean) : [],
      rf: e.on.rf ? String(e.rf).slice(0, 1500) : '', user: String(([].concat(inter.templating || []).filter(x => x.role === 'user').pop() || {}).content || '').slice(0, 900), masked: ((inter.input_masking || {}).data || {}).masked_template ? String(inter.input_masking.data.masked_template).slice(0, 1500) : '', src: ((inter.input_translation || {}).data || {}).source_language || '', sev: Object.values((inter.input_filtering || {}).data || {})[0] || null }); };
    const fail = (code, loc, msg) => { e.t.err = { code, loc, msg }; setTimeout(() => evt(false), 0); e.t.trace = { request_id: rid, code, message: `${code} - ${loc}: ${msg}`, location: loc, intermediate_results: inter }; e.t.nodes = 'error'; return show(e); };
    if (!od) return fail(404, 'Orchestration', `No running deployment for the scenario orchestration in resource group ${ai().rg}.`);
    if (sizeOf(e) > LIMIT) return fail(413, 'Templating', 'The request is larger than 5.00 MB across all inputs.');
    const refused = LP.modelRefused(od, m.id, m.version); if (refused) return fail(400, 'Request Body', refused);
    const vals = {}; inputs(e).forEach(n => { vals[n] = String(valOf(e, n)); });
    let mst = e.on.mask ? { n: {}, map: [] } : null; let chunks = [];
    if (e.on.grounding) {
      if (!LP.rgObj().grounding) return fail(400, 'Grounding Module', `Document grounding is not enabled for resource group ${ai().rg}.`);
      let q = e.g.inputs.map(n => vals[n]).join(' ');
      if (mst && e.mask.grounding) q = O.mask(q, e.mask, mst).text;
      const repos = e.g.repos.length ? e.g.repos.map(repoById).filter(Boolean) : LP.inRg(ai().repos);
      const lim = e.g.lim || {};
      chunks = repos.some(r => lim[r.id]) ? [].concat(...repos.map(r => { const l = lim[r.id]; const cs = O.retrieve(q, [r], false, 1000);
        if (!l) return cs.slice(0, 5); if (l.k === 'docs') { const ds = [...new Set(cs.map(c => c.doc))].slice(0, l.n); return cs.filter(c => ds.includes(c.doc)); } return cs.slice(0, l.n); }), e.g.help ? O.retrieve(q, [], true, 5) : [])
        : O.retrieve(q, repos, e.g.help, 5);
      vals[e.g.output] = chunks.map(c => c.text).join('\n');
      inter.grounding = { message: 'grounding result', data: { grounding_query: 'grounding call', grounding_result: vals[e.g.output] } };
    }
    const tmsgs = e.blocks.filter(b => b.content.trim() || (b.files || []).length).map(b => ({ role: b.role, content: O.fill(b.content, vals), files: b.files || [] }));
    const hist = e.adv ? e.t.hist.filter(h => h.content.trim()).map(h => ({ role: h.role, content: h.content, files: [] })) : [];
    let msgs = hist.concat(tmsgs);
    inter.templating = msgs.map(x => ({ role: x.role, content: x.files.length ? [{ type: 'text', text: x.content }].concat(x.files.map(f => ({ type: 'image_url', image_url: { url: `data:${f.type};base64,…` } }))) : x.content }));
    if (msgs.some(x => x.files.length) && !m.inputs.includes('Image')) return fail(400, 'LLM Module', `The model ${m.id} does not support image or PDF input.`);
    if (e.on.tin) { const src = e.tin.src || O.detect(msgs.filter(x => x.role === 'user').map(x => x.content).join(' '));
      msgs = msgs.map(x => Object.assign({}, x, { content: e.tin.tgt.startsWith('en') ? O.toEnglish(x.content, src) : x.content }));
      inter.input_translation = { message: `Input to LLM is translated successfully from ${src} to ${e.tin.tgt}.`, data: { source_language: src, target_language: e.tin.tgt, translated_template: msgs.map(x => ({ role: x.role, content: x.content })) } }; }
    if (mst) { const hits = {}; msgs = msgs.map(x => { const r = O.mask(x.content, e.mask, mst); Object.entries(r.hits).forEach(([k, n]) => { hits[k] = (hits[k] || 0) + n; }); return Object.assign({}, x, { content: r.text }); });
      inter.input_masking = { message: 'Input to LLM is masked successfully.', data: { masked_template: JSON.stringify(msgs.map(x => ({ role: x.role, content: x.content }))), entities_masked: hits } }; }
    const BLOCKED = 'Filtering module blocked content: content violated a configured category.';
    if (e.on.fin) { const f = O.screen(msgs, filtersOf(e.fin, 'input'), 'input'); inter.input_filtering = { message: f.blocked ? BLOCKED : 'Input filter passed successfully.', data: f.data }; if (f.blocked) return fail(400, 'Filtering Module - Input Filter', BLOCKED); }
    // the model
    const sys = msgs.filter(x => x.role === 'system').map(x => x.content).join('\n'); let li = -1; msgs.forEach((x, i) => { if (x.role === 'user') li = i; });
    const prompt = li >= 0 ? msgs[li].content : ''; const history = msgs.filter((x, i) => i !== li && x.role !== 'system').map(x => ({ role: x.role, content: x.content }));
    const eff = pEff(e, m); const n = Math.max(1, Math.min(4, +eff.n || 1));
    const tools = e.on.tools ? (parse(e.tools).v || []) : []; const rf = e.on.rf ? parse(e.rf).v : null;
    const bad = FakeLLM.strictErrs([].concat(tools), rf && rf.json_schema, m.key); if (bad) return fail(400, 'LLM Module', bad);
    const choices = []; let cut = false; let think = 0;
    for (let i = 0; i < n; i++) {
      const calls = tools.length && prompt ? FakeLLM.toolCalls(prompt, tools) : null;
      if (calls) { calls.forEach(c => { c.id = m.provider === 'Anthropic' ? `toolu_bdrk_${rnd(24)}` : `call_${rnd(24)}`; }); choices.push({ tool: calls, finish: 'tool_calls' }); continue; }
      let text; let json = false;
      if (rf && rf.type === 'json_schema' && rf.json_schema) { text = J(FakeLLM.fromSchema(rf.json_schema.schema, prompt, sys)); json = true; }
      else if (rf && rf.type === 'json_object') { text = J(FakeLLM.fromSchema(FakeLLM.jsonWords(sys + ' ' + prompt) || FakeLLM.jsonExample(sys) || { type: 'object', properties: { answer: { type: 'string' } } }, prompt)); json = true; }
      else if (e.on.grounding && O.vars(tplText(e)).includes(e.g.output)) text = (FakeLLM.interviewTask && FakeLLM.interviewTask(prompt, sys)) || grounded(prompt, chunks);
      else text = FakeLLM.reply(prompt, { model: m.key, system: sys, history, grounded: e.on.grounding }).text;
      text = vary(text, i);
      const l = ModelParams.limit(m, eff, text, sys + prompt); if (json && l.text) l.text = text; else if (l.cut) cut = true; think += l.think;
      choices.push({ text: l.text, json: json && !!l.text, finish: cut ? 'length' : 'stop' });
    }
    const pt = toks(msgs.map(x => x.content).join('\n')) + 8; const rt = choices.reduce((s, c) => s + (c.tool ? toks(J(c.tool)) : c.text ? toks(c.text) : 0), 0);
    const msgOf = c => c.tool ? { role: 'assistant', content: '', tool_calls: c.tool } : { role: 'assistant', content: c.text };
    const llm = { id: `chatcmpl-${rnd(29)}`, object: 'chat.completion', created, model: `${m.id}`, system_fingerprint: '', choices: choices.map((c, i) => ({ index: i, message: msgOf(c), finish_reason: c.finish })), usage: ModelParams.usage(pt, rt, think) };
    inter.llm = llm;
    // the output filter answers with status 200: a blocked choice loses its text and ends with content_filter
    if (e.on.fout) { const res = choices.map(c => (c.tool ? { data: {} } : O.screen([{ role: 'assistant', content: c.text }], filtersOf(e.fout, 'output'), 'output')));
      inter.output_filtering = { message: res.map((r, i) => `Choice ${i}: ${r.blocked ? BLOCKED : 'Output filter passed successfully.'}`).join(' '), data: { choices: res.map((r, i) => Object.assign({ index: i }, r.data)) } };
      res.forEach((r, i) => { if (r.blocked) Object.assign(choices[i], { text: '', json: false, finish: 'content_filter' }); }); }
    if (mst && e.mask.method === 'pseudonymization') { choices.forEach(c => { if (!c.tool) c.text = O.unmask(c.text, mst); else c.tool = c.tool.map(t => Object.assign({}, t, { function: Object.assign({}, t.function, { arguments: O.unmask(t.function.arguments, mst) }) })); }); inter.output_unmasking = choices.map((c, i) => ({ index: i, message: msgOf(c), finish_reason: c.finish })); }
    if (e.on.tout) { let ok = true; choices.forEach(c => { if (c.tool) return; const r = O.translateOut(c.text, e.tout.tgt); if (!r.ok) ok = false; c.text = r.text; });
      inter.output_translation = { message: ok ? `Output of LLM is translated successfully to ${e.tout.tgt}.` : `Output kept in its language: this practice tenant has no ${O.langName(e.tout.tgt)} translation for this text.`, data: { source_language: e.tout.src || 'en-US', target_language: e.tout.tgt } }; }
    const final = { id: llm.id, object: 'chat.completion', created, model: llm.model, system_fingerprint: '', choices: choices.map((c, i) => ({ index: i, message: msgOf(c), finish_reason: c.finish })), usage: llm.usage };
    e.t.trace = { request_id: rid, intermediate_results: inter, final_result: final };
    e.t.resp = { choices: choices.map(c => ({ text: c.text, tool: c.tool, json: c.json })), pt, rt: rt + think, think, cut, filtered: choices.some(c => c.finish === 'content_filter') }; e.t.nodes = 'done';
    show(e); evt(true);
  }
  // the pipeline icons light up one after the other, then the response appears
  function show(e) {
    save(); busy = true; runState(e);
    const nodes = $$('#oePipe .nd'); const pipe = $('#oePipe'); if (pipe) pipe.className = 'oe-pipe run';
    const err = e.t.nodes === 'error'; let i = 0;
    const step = () => {
      if (!pipe || !pipe.isConnected) { busy = false; return; }
      if (i < nodes.length && !err) { nodes[i].classList.add('on'); i++; setTimeout(step, 160); return; }
      busy = false; U.oeShow = 'resp'; redraw();
    };
    setTimeout(step, err ? 400 : 120);
  }
})();
