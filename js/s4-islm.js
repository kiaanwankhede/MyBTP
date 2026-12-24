/* Practice SAP S/4HANA S4D: Intelligent Scenario Lifecycle Management for generative AI.
   #/s4/app/F4469   Intelligent Scenarios: create a side-by-side intelligent scenario (INTS) of type Generative AI with a
                    usage type, add an intelligent scenario model (INTM: provider, model, version), an execution flow
                    template (orchestration JSON, "modules"), a Vector data repository for grounding, prompt templates and
                    a grounding template, grounding documents; publish to a package ($TMP).
   #/s4/app/F4470   Intelligent Scenario Management: trainings of a published INTS, Deploy (bgRFC queue ISLM_, then a
                    configuration and deployment in SAP AI Core through the ISLM_REUSE_CFGV connection), Activate For All.
   S4.islm          runtime used by the ABAP classes (CL_AIC_ISLM_COMPL_API_FACTORY, CL_AIC_ISLM_ORCH_API_FACTORY):
                    calls SAP AI Core with the token of the connection (chat completions, or orchestration v2 with
                    masking, filtering and translation; grounding over the INTS documents).
   From SAP's tutorials abap-islm-simple-genai-scenario, abap-islm-orchestration-service-consumption and
   abap-islm-orchestration-grounding-consumption, and SAP Help (Intelligent Scenario Lifecycle Management). */
'use strict';
(function () {
  const S4 = window.S4; if (!S4) return;
  const { I, emit } = S4;
  const X = () => S4.X();
  const U = S4.islmUI = S4.islmUI || { tab: {}, f: {} };
  const PROV = { 'azure-openai': 'Azure OpenAI', 'aws-bedrock': 'AWS Bedrock', 'gcp-vertexai': 'GCP Vertex AI', 'aicore-mistralai': 'Mistral AI', 'aicore-opensource': 'SAP AI Core open source', 'aicore-ibm': 'IBM' };
  const models = () => (typeof MODELS !== 'undefined' ? MODELS : []).filter(m => !/embed|transcribe|realtime|image|tts/i.test(m.id) && PROV[m.exec]).filter((m, i, a) => a.findIndex(z => z.id === m.id) === i);
  S4.islmModels = models;
  const ints = n => X().ints.find(z => z.name === n);
  S4.ints = ints;
  const authOk = () => S4.hasRole('Z_BR_ANALYTICS_SPECIALIST');
  const shell = (title, body, crumbs = []) => ({ full: true, cls: 's4-page', title: `${title} · S4D`, html: `<div class="s4-app"><div class="s4-sh"><a class="sg-logo" href="#/s4">SAP</a><b>${esc(title)}</b><span class="grow"></span><span class="small">${X().sid} (${X().client}) · ${esc(X().user)}</span></div>
    ${crumbs.length ? `<div class="s4-crumbs">${crumbs.map(([l, h]) => h ? `<a href="${h}">${esc(l)}</a>` : `<b>${esc(l)}</b>`).join(' › ')}</div>` : ''}<div class="s4-appb">${body}</div></div>` });
  const noAuth = t => shell(t, `<div class="s4-empty">${I('locked')}<h3>Not authorized</h3><p>User ${esc(X().user)} has no business role that contains this app. Assign Z_BR_ANALYTICS_SPECIALIST (SU01) after generating it with STC01.</p></div>`);
  const tag = (t, d) => `<ui5-tag design="${d}" hide-state-icon>${esc(t)}</ui5-tag>`;
  const stTag = s => tag(s, s === 'Published' ? 'Positive' : 'Information');
  const H = '#/s4/app/F4469';

  /* ---------- F4469 Intelligent Scenarios ---------- */
  function f4469(ctx) {
    if (!authOk()) return noAuth('Intelligent Scenarios');
    const p = ctx.parts.slice(2); // F4469/[new | i/<name>[/m/<intm>]]
    if (p[0] === 'new') return createInts();
    if (p[0] === 'i' && p[2] === 'm') return intmPage(decodeURIComponent(p[1]), decodeURIComponent(p[3] || ''));
    if (p[0] === 'i') return intsPage(decodeURIComponent(p[1]));
    emit('islm-app', { app: 'F4469' });
    const rows = X().ints.map(s => `<tr data-ints="${esc(s.name)}" data-cb="${cb(() => go(`${H}/i/${encodeURIComponent(s.name)}`))}"><td><a>${esc(s.name)}</a></td><td>${esc(s.desc || '')}</td><td>${esc(s.type)}</td><td>Side-by-Side</td><td>${stTag(s.status)}</td><td>${esc(s.pkg || '')}</td><td>${I('slim-arrow-right')}</td></tr>`).join('');
    return shell('Intelligent Scenarios', `<div class="s4-toolbar"><h3>Intelligent Scenarios (${X().ints.length})</h3><span class="grow"></span><ui5-button id="intsCreate" design="Emphasized" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Create Side-by-Side', fn: () => { U.f = { type: 'Generative AI' }; go(`${H}/new`); } }, { label: 'Create Embedded', fn: () => toast('Embedded scenarios run in the ABAP system (HANA PAL). The tutorials use side-by-side scenarios.') }]))}">Create</ui5-button></div>
      <table class="s4-t" id="intsList"><tr><th>Name</th><th>Description</th><th>Type</th><th>Kind</th><th>Status</th><th>Package</th><th></th></tr>${rows || '<tr><td colspan="7" class="muted">No intelligent scenarios yet.</td></tr>'}</table>`);
  }
  const uin = (k, o = {}) => `<ui5-input id="${o.id || ''}" data-k="${k}" value="${esc(U.f[k] || '')}" placeholder="${esc(o.ph || '')}" ${o.ro ? 'readonly' : ''} data-inp="${cb(el => { U.f[k] = el.value; })}"></ui5-input>`;
  const usel = (k, opts, o = {}) => `<ui5-select id="${o.id || ''}" data-k="${k}" data-chg="${cb(el => { U.f[k] = el.selectedOption.value; if (o.re) render(); })}">${o.blank === false ? '' : '<ui5-option value="">Select</ui5-option>'}${opts.map(z => { const [v, l] = Array.isArray(z) ? z : [z, z]; return `<ui5-option value="${esc(v)}" ${String(U.f[k] || '') === String(v) ? 'selected' : ''}>${esc(l)}</ui5-option>`; }).join('')}</ui5-select>`;
  const ff = (label, ctl, req) => `<div class="s4-ff"><ui5-label ${req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${ctl}</div>`;
  function createInts() {
    const types = ['Classic ML', 'Generative AI'];
    const usages = [...new Set(X().reuse.map(r => r.usage))];
    const saveDraft = andModel => {
      const n = String(U.f.name || '').trim().toUpperCase(); if (!n) return toast('Enter the intelligent scenario name');
      if (!/^[ZY][A-Z0-9_]{2,29}$/.test(n)) return toast('Use the customer namespace: the name starts with Z or Y (letters, digits, _)');
      if (ints(n)) return toast(`Intelligent scenario ${n} already exists`);
      if (U.f.type !== 'Generative AI') return toast('Select the intelligent scenario type Generative AI');
      if (!U.f.usage) return toast(usages.length ? 'Select the usage type' : 'No usage type is maintained: add one in ISLM_REUSE_CFGV first');
      const s = { name: n, desc: U.f.desc || n, type: 'Generative AI', usage: U.f.usage, status: 'Draft', models: [], docs: [], created: Date.now() };
      X().ints.push(s); save(); emit('ints', { op: 'create', name: n, usage: s.usage });
      U.f = {}; go(`${H}/i/${encodeURIComponent(n)}${andModel ? '/m/' : ''}`);
    };
    return shell('Create Intelligent Scenario', `<div class="s4-form">
      ${ff('Intelligent Scenario Type', usel('type', types, { id: 'intsType', re: 1, blank: false }), 1)}
      ${U.f.type === 'Generative AI' ? `${ff('Intelligent Scenario Name', uin('name', { id: 'intsName', ph: 'ZDEMO_INTS' }), 1)}${ff('Description', uin('desc', { id: 'intsDesc' }))}${ff('Usage Type', usel('usage', usages, { id: 'intsUsage' }), 1)}${usages.length ? '' : '<ui5-message-strip design="Critical" hide-close-button>No usage type maintained. Add "Stateless - Customer" with your connection in ISLM_REUSE_CFGV.</ui5-message-strip>'}
        <h4>Models</h4><p class="muted small">An intelligent scenario of type Generative AI holds one intelligent scenario model (INTM) with the large language model.</p>
        <ui5-button id="intsAddModel" icon="add" data-cb="${cb(() => saveDraft(true))}">Add Model</ui5-button>` : '<p class="muted small">Classic ML scenarios train your own models. Select Generative AI for LLM scenarios.</p>'}
      <div class="s4-foot"><ui5-button id="intsSave" design="Emphasized" data-cb="${cb(() => saveDraft(false))}">Save as Draft</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.f = {}; go(H); })}">Cancel</ui5-button></div></div>`, [['Intelligent Scenarios', H], ['New', '']]);
  }
  function publishDlg(s) {
    if (!s.models.length) return toast('Add a model before publishing');
    const m = s.models[0]; if (!m.model) return toast(`Model ${m.name} has no large language model`);
    form({ title: 'Select Package', size: 'sm', fields: [{ name: 'pkg', label: 'Package', value: '$TMP', req: true, hint: 'Intelligent scenario and model are transportable ABAP development objects. $TMP is a local package (no transport).' }, { name: 'tr', label: 'Transport Request', show: v => !/^\$/.test(v.pkg), value: () => S4.nextReq() }], submit: 'Continue',
      onSubmit: v => { const pkg = String(v.pkg).trim().toUpperCase(); if (!/^(\$TMP|[ZY]\w*)$/.test(pkg)) return 'Use $TMP or a package of the customer namespace (Z…, Y…)';
        setTimeout(() => confirmDlg('Publish Intelligent Scenario', `Publish <b>${esc(s.name)}</b> with model <b>${esc(m.name)}</b> to package <b>${esc(pkg)}</b>? Published scenarios are registered in the ISLM framework and can be deployed.`, () => {
          s.status = 'Published'; s.pkg = pkg; s.published = Date.now(); s.ver = (s.ver || 0) + 1; save(); emit('ints', { op: 'publish', name: s.name, pkg, model: m.model, eft: !!m.eft, grounding: !!m.repo, docs: s.docs.length, templates: (m.templates || []).map(t => t.id) }); toast(`${s.name} published`); render(); }, 'Publish'), 50); } });
  }
  function intsPage(n) {
    const s = ints(n); if (!s) return shell('Intelligent Scenario', `<p>Intelligent scenario ${esc(n)} does not exist.</p>`, [['Intelligent Scenarios', H]]);
    const tab = U.tab[n] || 'models';
    const upDoc = () => form({ title: 'Upload Document', size: 'sm', fields: [{ name: 'name', label: 'Document Name', req: true }, { name: 'desc', label: 'Description' }, { name: 'file', label: 'File', type: 'file', accept: '.txt,.md', req: true }], submit: 'Upload',
      onSubmit: v => { const dn = v.name.trim().toUpperCase(); if (s.docs.some(d => d.name === dn)) return `Document ${dn} already exists`; s.docs.push({ name: dn, desc: v.desc || '', file: v.file__name, text: String(v.file || '').slice(0, 20000) }); if (s.status === 'Published') s.status = 'Draft'; save(); emit('ints-doc', { ints: s.name, name: dn, file: v.file__name }); toast('Document uploaded'); render(); } });
    const models = s.models.map(m => `<tr data-intm="${esc(m.name)}" data-cb="${cb(() => go(`${H}/i/${encodeURIComponent(s.name)}/m/${encodeURIComponent(m.name)}`))}"><td><a>${esc(m.name)}</a></td><td>${esc(PROV[(models0(m.model) || {}).exec] || '')}</td><td>${esc(m.model || '')}</td><td>${esc(m.version || '')}</td><td>${m.eft ? 'Orchestration' : 'Completion'}</td><td>${I('slim-arrow-right')}</td></tr>`).join('');
    const docs = s.docs.map(d => `<tr data-doc="${esc(d.name)}"><td><b>${esc(d.name)}</b></td><td>${esc(d.desc)}</td><td>${esc(d.file)}</td><td><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { s.docs = s.docs.filter(z => z !== d); if (s.status === 'Published') s.status = 'Draft'; save(); render(); })}"></ui5-button></td></tr>`).join('');
    const body = tab === 'docs' ? `<div class="s4-toolbar"><span class="grow"></span><ui5-button id="intsUpDoc" icon="upload" data-cb="${cb(upDoc)}">Upload</ui5-button></div><table class="s4-t" id="intsDocs"><tr><th>Document</th><th>Description</th><th>File</th><th></th></tr>${docs || '<tr><td colspan="4" class="muted">No documents. Documents are used for grounding (Vector data repository in the model).</td></tr>'}</table>`
      : tab === 'general' ? `<div class="s4-form">${ff('Intelligent Scenario Type', `<ui5-input readonly value="Generative AI"></ui5-input>`)}${ff('Usage Type', `<ui5-input readonly value="${esc(s.usage)}"></ui5-input>`)}${ff('Description', `<ui5-input readonly value="${esc(s.desc)}"></ui5-input>`)}${ff('Package', `<ui5-input readonly value="${esc(s.pkg || '')}"></ui5-input>`)}</div>`
        : `<div class="s4-toolbar"><span class="grow"></span><ui5-button id="intsAddModel" icon="add" ${s.models.length ? 'disabled' : ''} data-cb="${cb(() => go(`${H}/i/${encodeURIComponent(s.name)}/m/`))}">Add Model</ui5-button></div><table class="s4-t" id="intsModels"><tr><th>Model</th><th>Provider</th><th>Large Language Model</th><th>Version</th><th>Consumption</th><th></th></tr>${models || '<tr><td colspan="6" class="muted">No model yet.</td></tr>'}</table>`;
    return shell('Intelligent Scenario', `<div class="s4-oh"><div><h2 id="intsTitle">${esc(s.name)}</h2><div class="muted">${esc(s.desc || '')}</div></div><span class="grow"></span>${stTag(s.status)}<ui5-button id="intsPublish" design="Emphasized" ${s.status === 'Published' ? 'disabled' : ''} data-cb="${cb(() => publishDlg(s))}">Publish</ui5-button></div>
      <div class="s4-tabs">${[['models', 'Models'], ['docs', `Documents (${s.docs.length})`], ['general', 'General Information']].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" id="intsTab-${k}" data-cb="${cb(() => { U.tab[n] = k; render(); })}">${l}</a>`).join('')}</div>${body}`, [['Intelligent Scenarios', H], [s.name, '']]);
  }
  const models0 = id => models().find(m => m.id === id);
  // a completion in the format of the provider: path and body of the request, and the parts of the answer
  const WIRE = {
    'azure-openai': (id, msgs, p) => ({ path: '/chat/completions?api-version=2024-10-21', body: Object.assign({ messages: msgs }, p, p.max_tokens != null && ModelParams.reasons(model(id)) ? { max_tokens: undefined, max_completion_tokens: p.max_tokens } : {}), read: b => ({ text: b.choices[0].message.content || '', usage: b.usage || {}, finish: b.choices[0].finish_reason }) }),
    'aws-bedrock': (id, msgs, p) => ({ path: '/converse', body: { messages: msgs.filter(m => m.role !== 'system').map(m => ({ role: m.role, content: [{ text: String(m.content) }] })), system: msgs.filter(m => m.role === 'system').map(m => ({ text: String(m.content) })), inferenceConfig: { maxTokens: p.max_tokens, temperature: p.temperature } },
      read: b => ({ text: b.output.message.content.map(c => c.text || '').join(''), usage: { prompt_tokens: b.usage.inputTokens, completion_tokens: b.usage.outputTokens, total_tokens: b.usage.totalTokens }, finish: b.stopReason === 'max_tokens' ? 'length' : 'stop' }) }),
    'gcp-vertexai': (id, msgs, p) => { const sys = msgs.filter(m => m.role === 'system').map(m => ({ text: String(m.content) })); return { path: `/models/${id}:generateContent`, body: Object.assign({ contents: msgs.filter(m => m.role !== 'system').map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content) }] })), generationConfig: { maxOutputTokens: p.max_tokens, temperature: p.temperature } }, sys.length ? { systemInstruction: { parts: sys } } : {}),
      read: b => ({ text: ((b.candidates[0].content || {}).parts || []).filter(x => !x.thought).map(x => x.text || '').join(''), usage: { prompt_tokens: b.usageMetadata.promptTokenCount, completion_tokens: (b.usageMetadata.candidatesTokenCount || 0) + (b.usageMetadata.thoughtsTokenCount || 0), total_tokens: b.usageMetadata.totalTokenCount }, finish: b.candidates[0].finishReason === 'MAX_TOKENS' ? 'length' : 'stop' }) }; },
  };
  function intmPage(sn, mn) {
    const s = ints(sn); if (!s) return shell('Intelligent Scenario Model', '<p>Unknown intelligent scenario</p>');
    let m = s.models.find(z => z.name === mn);
    const key = sn + '/' + (mn || '~new');
    if (U.fk !== key) { U.fk = key; U.f = m ? { name: m.name, desc: m.desc, prov: (models0(m.model) || {}).exec || '', model: m.model, version: m.version, src: (m.tr || {}).src || 'en', tgt: (m.tr || {}).tgt || '' } : { prov: '', model: '' }; }
    const tab = U.tab[key] || 'general';
    const draft = m || { name: '', templates: [], eft: null, repo: null };
    const saveM = () => {
      const nm = String(U.f.name || '').trim().toUpperCase(); if (!nm) return toast('Enter the model name');
      if (!/^[ZY][A-Z0-9_]{2,29}$/.test(nm)) return toast('The model name starts with Z or Y');
      if (!U.f.model) return toast('Select a large language model');
      if (!m) { if (s.models.length) return toast('This intelligent scenario already has a model'); m = { name: nm, templates: [], eft: null, repo: null }; s.models.push(m); }
      const mod = models0(U.f.model);
      Object.assign(m, { name: nm, desc: U.f.desc || '', model: U.f.model, version: U.f.version || (mod ? mod.version : 'latest') });
      if (m.eft && m.eft.modules && m.eft.modules.translation) m.tr = { src: U.f.src || 'en', tgt: U.f.tgt || '' };
      if (s.status === 'Published') s.status = 'Draft'; save();
      emit('intm', { op: 'save', ints: s.name, name: m.name, model: m.model, eft: !!m.eft, repo: m.repo ? m.repo.type : '', templates: m.templates.map(t => ({ id: t.id, kind: t.kind, text: t.text })) });
      toast('Draft saved'); U.fk = null; go(`${H}/i/${encodeURIComponent(s.name)}/m/${encodeURIComponent(m.name)}`);
    };
    const needSaved = () => { if (!m) { toast('Save the model draft first (General tab)'); return true; } return false; };
    const upEft = () => { if (needSaved()) return; form({ title: 'Upload Execution Flow Template', size: 'sm', fields: [{ name: 'file', label: 'JSON file', type: 'file', accept: '.json', req: true }], submit: 'Upload',
      onSubmit: v => { let j; try { j = JSON.parse(v.file); } catch (e) { return 'The file is not valid JSON: ' + e.message; }
        if (j.config && j.config.modules) return 'Remove the outermost layer: the file must start with { "modules" (copied from SAP AI Launchpad it starts with "config")';
        if (!j.modules) return 'The execution flow template must start with { "modules": … }';
        const mk = j.modules.masking; if (mk && mk.providers && !mk.masking_providers) return 'Rename "providers" to "masking_providers" in the masking module';
        const pm = ((j.modules.prompt_templating || {}).model || {}).name; if (pm && m.model && pm !== m.model) return models().some(z => z.id === pm) ? `The template uses model ${pm}, but the intelligent scenario model uses ${m.model}. Select the same model.` : `The template uses model ${pm}, which is no longer offered. Download the file again, or put ${m.model} into it as the model name.`;
        m.eft = j; m.eftFile = v.file__name; if (j.modules.translation) { m.tr = m.tr || { src: 'en', tgt: (((j.modules.translation.output || {}).config || {}).target_language || '').split('-')[0] || 'es' }; U.f.src = m.tr.src; U.f.tgt = m.tr.tgt; }
        if (s.status === 'Published') s.status = 'Draft'; save(); emit('intm', { op: 'eft', ints: s.name, name: m.name, modules: Object.keys(j.modules), file: v.file__name }); toast('Execution flow template uploaded'); render(); } }); };
    const addRepo = () => { if (needSaved()) return; if (!m.eft) return toast('Upload the execution flow template first'); form({ title: 'Add Data Repository', size: 'sm', fields: [{ name: 'type', label: 'Data Repository Type', type: 'select', req: true, options: ['Vector', 'Help.sap.com'] }], submit: 'Add',
      onSubmit: v => { if (v.type !== 'Vector') return 'Grounding over your own documents uses a Vector data repository'; m.repo = { type: 'Vector', count: 1, mode: 'Max Document Count' }; save(); emit('intm', { op: 'repo', ints: s.name, name: m.name, type: 'Vector' }); render(); } }); };
    const cfgRepo = () => form({ title: 'Configure Vector Grounding', size: 'sm', fields: [{ name: 'count', label: 'Search Configuration', value: String(m.repo.count || 1), req: true, validate: v => /^\d+$/.test(v) && +v > 0 ? '' : 'Enter a positive number' }, { name: 'mode', label: 'Search Mode', type: 'select', value: m.repo.mode, options: ['Max Document Count', 'Max Chunk Count'] }], submit: 'Save',
      onSubmit: v => { m.repo.count = +v.count; m.repo.mode = v.mode; save(); emit('intm', { op: 'repo-cfg', ints: s.name, name: m.name, count: m.repo.count, mode: m.repo.mode }); render(); } });
    const addTpl = (kind) => { if (needSaved()) return; if (kind === 'grounding' && !m.repo) return toast('Add a Vector data repository first (Grounding tab)');
      form({ title: kind === 'grounding' ? 'Add Grounding Template' : 'Add Prompt Template', size: 'md', fields: [{ name: 'id', label: 'Template ID', req: true, validate: v => /^[A-Z][A-Z0-9_]*$/i.test(v) ? '' : 'Letters, digits and _' }, { name: 'disp', label: 'Display Template Information', type: 'select', value: 'Yes', options: ['Yes', 'No'] }, { name: 'text', label: kind === 'grounding' ? 'Grounding Query' : 'Prompt', type: 'textarea', rows: 4, req: true, hint: 'Parameters: {ISLM_Name} (case-sensitive, set from ABAP with set_input_parameter or template_parameters). Predefined: {ISLM_GROUNDING_OUTPUT}.' }, { name: 'def', label: 'Default Value' }], submit: 'Add',
        onSubmit: v => { const id = v.id.trim().toUpperCase(); if (m.templates.some(t => t.id === id)) return `Template ${id} already exists`; m.templates.push({ id, kind: kind === 'grounding' ? 'grounding' : 'prompt', disp: v.disp, text: v.text, def: v.def || '' }); if (s.status === 'Published') s.status = 'Draft'; save(); emit('intm', { op: 'template', ints: s.name, name: m.name, id, kind, text: v.text }); render(); } }); };
    const mods = models().filter(z => !U.f.prov || z.exec === U.f.prov);
    const general = `<div class="s4-form">${ff('Intelligent Scenario Model Name', uin('name', { id: 'intmName', ph: 'ZDEMO_INTM', ro: !!m }), 1)}${ff('Description', uin('desc', { id: 'intmDesc' }))}
      ${ff('Provider', usel('prov', [...new Set(models().map(z => z.exec))].map(e => [e, PROV[e]]), { id: 'intmProv', re: 1 }), 1)}${ff('Large Language Model', usel('model', mods.map(z => [z.id, `${z.label} (${z.id})`]), { id: 'intmModel', re: 1 }), 1)}${ff('Model Version', `<ui5-input id="intmVer" readonly value="${esc((models0(U.f.model) || {}).version || '')}"></ui5-input>`)}</div>`;
    const eftMods = m && m.eft ? Object.keys(m.eft.modules) : [];
    const eftTab = m && m.eft ? `<p>File <b>${esc(m.eftFile || '')}</b> <ui5-button design="Transparent" icon="upload" id="intmEftUp" data-cb="${cb(upEft)}">Replace</ui5-button></p><div class="s4-chips" id="intmMods">${[['prompt_templating', 'Templating'], ['masking', 'Data Masking'], ['filtering', 'Input Filtering', z => z.input], ['filtering', 'Output Filtering', z => z.output], ['translation', 'Output Translation', z => z.output], ['translation', 'Input Translation', z => z.input], ['grounding', 'Grounding']].filter(([k, , f]) => eftMods.includes(k) && (!f || f(m.eft.modules[k]))).map(([, l]) => tag(l, 'Positive')).join(' ')}</div>
      ${m.eft.modules.translation && m.eft.modules.translation.output ? `<div class="s4-form">${ff('Source Language', usel('src', [['en', 'English'], ['de', 'German'], ['es', 'Spanish'], ['fr', 'French']], { id: 'intmSrc', blank: false }))}${ff('Target Language', usel('tgt', [['es', 'Spanish'], ['de', 'German'], ['fr', 'French'], ['en', 'English']], { id: 'intmTgt' }))}</div>` : ''}
      <pre class="s4-json">${esc(JSON.stringify(m.eft, null, 2).slice(0, 2500))}${JSON.stringify(m.eft).length > 2500 ? '\n…' : ''}</pre>`
      : `<div class="s4-empty">${I('upload')}<p>No execution flow template. It is needed to use the orchestration service (masking, filtering, translation, grounding).</p><ui5-button id="intmEftUp" design="Emphasized" icon="upload" data-cb="${cb(upEft)}">Upload</ui5-button></div>`;
    const gTab = m && m.repo ? `<table class="s4-t" id="intmRepo"><tr><th>Data Repository</th><th>Search Configuration</th><th>Search Mode</th><th></th></tr><tr><td>${esc(m.repo.type)}</td><td>${m.repo.count}</td><td>${esc(m.repo.mode)}</td><td><ui5-button design="Transparent" icon="edit" id="intmRepoCfg" data-cb="${cb(cfgRepo)}">Configure</ui5-button></td></tr></table>
      <h4>Grounding Templates</h4><ui5-button id="intmAddGTpl" icon="add" data-cb="${cb(() => addTpl('grounding'))}">Add Grounding Template</ui5-button>${tplTable(m, 'grounding')}`
      : `<div class="s4-empty">${I('database')}<p>No data repository. Add one of type Vector to ground the model with the scenario's documents.</p><ui5-button id="intmAddRepo" icon="add" data-cb="${cb(addRepo)}">Add Data Repository</ui5-button></div>`;
    const msTab = `<ui5-button id="intmAddTpl" icon="add" data-cb="${cb(() => addTpl('prompt'))}">Add Prompt Template</ui5-button>${m ? tplTable(m, 'prompt') : ''}`;
    const body = tab === 'eft' ? eftTab : tab === 'grounding' ? gTab : tab === 'settings' ? msTab : general;
    return shell('Intelligent Scenario Model', `<div class="s4-oh"><div><h2>${esc(m ? m.name : 'New Model')}</h2><div class="muted">Intelligent scenario ${esc(s.name)}</div></div><span class="grow"></span><ui5-button id="intmSave" design="Emphasized" data-cb="${cb(saveM)}">Save Draft</ui5-button></div>
      <div class="s4-tabs">${[['general', 'General Information'], ['eft', 'Execution Flow Template'], ['grounding', 'Grounding'], ['settings', 'Model Settings']].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" id="intmTab-${k}" data-cb="${cb(() => { U.tab[key] = k; render(); })}">${l}</a>`).join('')}</div>${body}`, [['Intelligent Scenarios', H], [s.name, `${H}/i/${encodeURIComponent(s.name)}`], [m ? m.name : 'New Model', '']]);
  }
  function tplTable(m, kind) {
    const l = (m.templates || []).filter(t => t.kind === kind);
    return `<table class="s4-t" id="${kind === 'grounding' ? 'intmGTpls' : 'intmTpls'}"><tr><th>Template ID</th><th>Display</th><th>${kind === 'grounding' ? 'Grounding Query' : 'Prompt'}</th><th>Default Value</th><th></th></tr>${l.map(t => `<tr data-tpl="${esc(t.id)}"><td><b>${esc(t.id)}</b></td><td>${esc(t.disp)}</td><td>${esc(t.text)}</td><td>${esc(t.def)}</td><td><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { m.templates = m.templates.filter(z => z !== t); save(); render(); })}"></ui5-button></td></tr>`).join('') || `<tr><td colspan="5" class="muted">No templates</td></tr>`}</table>`;
  }

  /* ---------- F4470 Intelligent Scenario Management ---------- */
  const H2 = '#/s4/app/F4470';
  const depOf = n => X().deps.find(d => d.ints === n);
  S4.depOf = depOf;
  function f4470(ctx) {
    if (!authOk()) return noAuth('Intelligent Scenario Management');
    const p = ctx.parts.slice(2);
    if (p[0]) return islmDetail(decodeURIComponent(p[0]), decodeURIComponent(p[1] || ''));
    emit('islm-app', { app: 'F4470' });
    const list = X().ints.filter(s => s.published);
    const st = s => { const d = depOf(s.name); return !d ? tag('Not Deployed', 'Neutral') : d.status === 'Deployed' ? (d.active ? tag('Deployed · Active', 'Positive') : tag('Deployed', 'Information')) : d.status === 'Failed' ? tag('Failed', 'Negative') : tag(d.status, 'Critical'); };
    return shell('Intelligent Scenario Management', `<div class="s4-toolbar"><h3>Intelligent Scenarios (${list.length})</h3></div><table class="s4-t" id="islmList"><tr><th>Intelligent Scenario</th><th>Type</th><th>Usage Type</th><th>Status</th><th></th></tr>${list.map(s => `<tr data-ints="${esc(s.name)}" data-cb="${cb(() => go(`${H2}/${encodeURIComponent(s.name)}`))}"><td><a>${esc(s.name)}</a><div class="small muted">${esc(s.desc || '')}</div></td><td>Generative AI</td><td>${esc(s.usage)}</td><td>${st(s)}</td><td>${I('slim-arrow-right')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No published intelligent scenarios. Publish one in the Intelligent Scenarios app.</td></tr>'}</table>`);
  }
  function islmDetail(n, mn) {
    const s = ints(n); if (!s) return shell('Intelligent Scenario Management', '<p>Unknown intelligent scenario</p>', [['Intelligent Scenario Management', H2]]);
    const d = depOf(s.name); const m = s.models[0];
    const sync = s.published && Date.now() - s.published < 4000 ? '<ui5-message-strip design="Information" hide-close-button>The intelligent scenario is being synchronized with your SAP AI Core instance. This can take a few minutes.</ui5-message-strip>' : '';
    const deploy = () => { if (!m) return; if (d && ['Pending', 'Deployed'].includes(d.status)) return toast('A deployment exists already');
      form({ title: 'Deploy', size: 'sm', fields: [{ name: 'desc', label: 'Deployment Description', value: `Deployment of ${s.name} (${m.name})`, req: true }, { name: 'i', type: 'html', html: `<p class="small muted">Creates a deployment of ${esc(m.eft ? 'the orchestration pipeline' : m.model)} in SAP AI Core (resource group of usage type ${esc(s.usage)}).</p>` }], submit: 'Deploy',
        onSubmit: v => { X().deps = X().deps.filter(z => z.ints !== s.name); const dep = { id: 'D' + uid().toUpperCase().slice(0, 7), ints: s.name, intm: m.name, desc: v.desc, status: 'Pending', active: '', at: Date.now(), log: [`${S4.nowT()} Deployment requested; bgRFC queue ISLM_${s.name}`] }; X().deps.push(dep); save(); emit('islm-deploy', { ints: s.name, op: 'request' }); setTimeout(() => runDeploy(dep.id), 1500); render(); } }); };
    const activate = () => { if (!d || d.status !== 'Deployed') return toast('Deploy first');
      showMenu(document.getElementById('islmActivate'), [{ label: 'For All', fn: () => confirmDlg('Activate', `Activate the deployment of <b>${esc(s.name)}</b> for all users?`, () => { d.active = 'For All'; d.log.push(`${S4.nowT()} Activated for all users`); save(); emit('islm-deploy', { ints: s.name, op: 'activate', mode: 'For All' }); toast('Deployment activated'); render(); }, 'Activate') }, { label: 'For Me', fn: () => { d.active = 'For Me'; save(); emit('islm-deploy', { ints: s.name, op: 'activate', mode: 'For Me' }); render(); } }]); };
    const undeploy = () => { if (!d) return; confirmDlg('Undeploy', `Stop and delete the deployment of ${esc(s.name)} in SAP AI Core?`, () => { const c = S4.usageConn(s.usage); if (c.ok && d.aiDep && !d.shared) { AIC.request({ method: 'PATCH', url: `${AIC.apiUrl()}/v2/lm/deployments/${d.aiDep}`, headers: { Authorization: 'Bearer ' + c.token, 'AI-Resource-Group': c.rg }, body: JSON.stringify({ targetStatus: 'STOPPED' }), via: 'islm' }); } X().deps = X().deps.filter(z => z !== d); save(); emit('islm-deploy', { ints: s.name, op: 'undeploy' }); render(); }, 'Undeploy', true); };
    const tr = m ? `<tr class="${mn === m.name ? 'on' : ''}" data-intm="${esc(m.name)}" data-cb="${cb(() => go(`${H2}/${encodeURIComponent(s.name)}/${encodeURIComponent(m.name)}`))}"><td>${esc(m.name)}</td><td>${esc(m.model)}</td><td>Version ${s.ver || 1}</td><td>${d ? esc(d.status) + (d.active ? ` · Active (${esc(d.active)})` : '') : 'Not deployed'}</td><td>${I('slim-arrow-right')}</td></tr>` : '';
    const det = mn && m ? `<h3>Training ${esc(m.name)}</h3><div class="s4-toolbar"><ui5-button id="islmDeploy" design="Emphasized" ${d && d.status !== 'Failed' ? 'disabled' : ''} data-cb="${cb(deploy)}">Deploy</ui5-button><ui5-button id="islmActivate" ${!d || d.status !== 'Deployed' ? 'disabled' : ''} end-icon="slim-arrow-down" data-cb="${cb(activate)}">Activate</ui5-button><ui5-button design="Transparent" id="islmUndeploy" ${!d ? 'disabled' : ''} data-cb="${cb(undeploy)}">Undeploy</ui5-button></div>
      ${d ? `<table class="s4-t" id="islmDep"><tr><th>Deployment</th><th>Description</th><th>Status</th><th>Activation</th><th>SAP AI Core Deployment</th></tr><tr><td>${esc(d.id)}</td><td>${esc(d.desc)}</td><td id="islmDepStatus">${esc(d.status)}</td><td>${esc(d.active || 'Not active')}</td><td class="mono">${esc(d.aiDep || '')}</td></tr></table><h4>Log</h4><pre class="s4-log" id="islmLog">${esc(d.log.join('\n'))}</pre>` : '<p class="muted">Not deployed. Select Deploy.</p>'}` : '';
    if (d && d.status === 'Pending' && !d._t) { d._t = 1; setTimeout(() => { d._t = 0; runDeploy(d.id); }, 2500); }
    return shell('Intelligent Scenario Management', `<div class="s4-oh"><div><h2 id="islmTitle">${esc(s.name)}</h2><div class="muted">${esc(s.desc || '')} · usage type ${esc(s.usage)}</div></div></div>${sync}
      <h3>Trainings</h3><table class="s4-t" id="islmTrainings"><tr><th>Model</th><th>Large Language Model</th><th>Version</th><th>Status</th><th></th></tr>${tr}</table>${det}`, [['Intelligent Scenario Management', H2], [s.name, mn ? `${H2}/${encodeURIComponent(s.name)}` : ''], ...(mn ? [[mn, '']] : [])]);
  }
  // the deployment job (bgRFC inbound queue ISLM_<INTS>): needs the queue, the connection, and creates the SAP AI Core deployment
  function runDeploy(id) {
    const d = X().deps.find(z => z.id === id); if (!d || d.status !== 'Pending') return;
    const s = ints(d.ints); const m = s && s.models[0]; const log = t => { if (!d.log.includes(t)) d.log.push(t); };
    if (!S4.bgrfcOk()) { log(`${S4.nowT()} Waiting: ${S4.bgrfcWhy()}`); save(); if (location.hash.startsWith(H2)) render(); return; }
    const c = S4.usageConn(s.usage); const fail = msg => { d.status = 'Failed'; log(`${S4.nowT()} ${msg}`); save(); emit('islm-deploy', { ints: s.name, op: 'failed', err: msg }); if (location.hash.startsWith('#/s4')) render(); };
    if (!c.ok) return fail(`Connection check failed: ${c.err}`);
    const call = (method, path, body) => AIC.request({ method, url: `${AIC.apiUrl()}${path}`, headers: { Authorization: 'Bearer ' + c.token, 'AI-Resource-Group': c.rg, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, via: 'islm' });
    let depId; let shared = false;
    if (m.eft) { // orchestration: the orchestration deployment of the resource group
      const r = call('GET', '/v2/lm/deployments?scenarioId=orchestration&status=RUNNING'); const o = r.status === 200 && (r.body.resources || []).find(z => z.status === 'RUNNING');
      if (!o) return fail(`No RUNNING orchestration deployment in resource group ${c.rg}. The default resource group has one from onboarding; other resource groups need their own.`);
      depId = o.id; shared = true; log(`${S4.nowT()} Using orchestration deployment ${depId} in resource group ${c.rg}`);
    } else {
      const mod = models0(m.model); const cname = `islm-${s.name.toLowerCase()}-${m.name.toLowerCase()}`.slice(0, 60);
      let r = call('POST', '/v2/lm/configurations', { name: cname, executableId: mod ? mod.exec : 'azure-openai', scenarioId: 'foundation-models', parameterBindings: [{ key: 'modelName', value: m.model }, { key: 'modelVersion', value: m.version || 'latest' }] });
      if (r.status !== 201 && r.status !== 200) return fail(`Configuration not created in SAP AI Core: HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
      const cid = r.body.id; log(`${S4.nowT()} Configuration ${cname} (${cid}) created in SAP AI Core`);
      r = call('POST', '/v2/lm/deployments', { configurationId: cid }); if (r.status !== 202 && r.status !== 200 && r.status !== 201) return fail(`Deployment not created in SAP AI Core: HTTP ${r.status}`);
      depId = r.body.id; log(`${S4.nowT()} Deployment ${depId} created in SAP AI Core`);
    }
    d.aiDep = depId; d.shared = shared; d.status = 'Deployed'; d.rg = c.rg; log(`${S4.nowT()} Deployed`); save(); emit('islm-deploy', { ints: s.name, op: 'deployed', aiDep: depId, orchestration: !!m.eft });
    if (location.hash.startsWith('#/s4')) render();
  }

  S4.pages.app = ctx => { const a = (ctx.parts[1] || '').toUpperCase(); return a === 'F4470' ? f4470(ctx) : f4469(ctx); };

  /* ---------- runtime for the ABAP AI SDK ---------- */
  const fail = (cls, text) => { const e = new Error(text); e.abapClass = cls; throw e; };
  S4.islm = {
    // CL_AIC_ISLM_COMPL_API_FACTORY / CL_AIC_ISLM_ORCH_API_FACTORY =>get( )->create_instance( islm_scenario = ... )
    instance(name, kind) {
      const n = String(name || '').toUpperCase(); const s = ints(n); const exc = 'CX_AIC_API_FACTORY';
      if (!s) fail(exc, `Intelligent scenario ${n} does not exist`);
      if (s.status !== 'Published' && !s.published) fail(exc, `Intelligent scenario ${n} is not published`);
      const d = depOf(n); if (!d || d.status !== 'Deployed') fail(exc, `Intelligent scenario ${n} has no deployed model. Deploy it in app Intelligent Scenario Management (F4470).`);
      if (!d.active) fail(exc, `The deployment of intelligent scenario ${n} is not active. Activate it (For All) in app Intelligent Scenario Management.`);
      const m = s.models.find(z => z.name === d.intm) || s.models[0];
      if (kind === 'orch' && !m.eft) fail(exc, `Intelligent scenario ${n} has no execution flow template: use CL_AIC_ISLM_COMPL_API_FACTORY, or upload a template in model ${m.name}`);
      if (kind === 'compl' && m.eft) fail(exc, `Intelligent scenario ${n} uses the orchestration service (execution flow template): use CL_AIC_ISLM_ORCH_API_FACTORY`);
      return { s, m, d };
    },
    conn(inst, exc) { const c = S4.usageConn(inst.s.usage); if (!c.ok) fail(exc, `Connection to SAP AI Core failed: ${c.err}`); return c; },
    complete(inst, msgs, params) {
      const exc = 'CX_AIC_COMPLETION_API'; const c = this.conn(inst, exc);
      const wire = (WIRE[(model(inst.m.model) || {}).exec] || WIRE['azure-openai'])(inst.m.model, msgs, params || {});
      const r = AIC.request({ method: 'POST', url: `${AIC.apiUrl()}/v2/inference/deployments/${inst.d.aiDep}${wire.path}`, headers: { Authorization: 'Bearer ' + c.token, 'AI-Resource-Group': inst.d.rg || c.rg, 'Content-Type': 'application/json' }, body: JSON.stringify(wire.body), via: 'abap' });
      if (r.status !== 200) fail(exc, `SAP AI Core returned HTTP ${r.status}: ${(r.body && r.body.error && (r.body.error.message || r.body.error)) || ''}`);
      const a = wire.read(r.body); emit('abap-ai', { kind: 'completion', ints: inst.s.name, ok: true, text: String(a.text).slice(0, 400) });
      return a;
    },
    orchestrate(inst, o) {
      const exc = 'CX_AIC_ORCHESTRATION_API'; const c = this.conn(inst, exc); const m = inst.m; const s = inst.s;
      const params = Object.assign({}, o.params || {});
      const fill = (t, extra) => String(t).replace(/\{(ISLM_[A-Za-z0-9_]+)\}/g, (all, k) => { const v = Object.assign({}, params, extra || {})[k]; if (v != null) return v; const tp = (m.templates || []).find(z => z.text.includes(all)); return tp && tp.def ? tp.def : ''; });
      const tpl = id => { const t = (m.templates || []).find(z => z.id === String(id).toUpperCase()); if (!t) fail(exc, `Prompt template ${id} does not exist in intelligent scenario model ${m.name}`); return t; };
      // grounding (Vector repository over the scenario's documents)
      let gOut = null;
      if ((o.grounding || []).length) {
        if (!m.repo) fail(exc, `Model ${m.name} has no data repository for grounding`);
        if (!s.docs.length) fail(exc, `Intelligent scenario ${s.name} has no documents for grounding`);
        const q = o.grounding.map(g => fill(tpl(g.id).text, g.params)).join(' ');
        const words = t => (String(t).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 1 && !['the', 'for', 'and', 'on', 'based', 'select', 'right', 'document', 'of', 'type', 'organization'].includes(w));
        const qw = words(q); const score = dc => { const hw = words(dc.name.replace(/_/g, ' ') + ' ' + dc.desc); const tw = words(dc.text.slice(0, 600)); return qw.reduce((n, w) => n + (hw.includes(w) ? 3 : 0) + (tw.includes(w) ? 1 : 0), 0) - hw.length * 0.05; };
        const top = s.docs.map(dc => ({ dc, sc: score(dc) })).sort((a, b) => b.sc - a.sc).slice(0, m.repo.count || 1);
        gOut = JSON.stringify({ grounding_query: q, grounding_result: top.map(({ dc }) => ({ document: dc.name, title: dc.desc, file: dc.file, content: dc.text.trim() })) }, null, 2);
        params.ISLM_GROUNDING_OUTPUT = top.map(({ dc }) => `${dc.desc || dc.name}\n${dc.text.trim()}`).join('\n\n');
        if (!(m.templates || []).some(t => t.kind === 'prompt' && t.text.includes('{ISLM_GROUNDING_OUTPUT}'))) fail(exc, 'Orchestration execution error: the grounding output is not used. Use {ISLM_GROUNDING_OUTPUT} in a prompt template of the model.');
      }
      const msgs = []; const sys = [];
      (o.messages || []).forEach(x => { if (x.tpl) { const t = tpl(x.tpl); (x.role === 'system' ? sys : msgs).push({ role: x.role, content: fill(t.text) }); } else (x.role === 'system' ? sys : msgs).push({ role: x.role, content: x.content }); });
      if (!msgs.some(z => z.role === 'user')) fail(exc, 'The prompt has no user message');
      const mod = JSON.parse(JSON.stringify(m.eft.modules)); mod.prompt_templating = mod.prompt_templating || {};
      mod.prompt_templating.prompt = { template: sys.concat(msgs).map(z => ({ role: z.role, content: [{ type: 'text', text: z.content }] })) };
      mod.prompt_templating.model = mod.prompt_templating.model || { name: m.model, version: m.version || 'latest' };
      if (mod.translation && mod.translation.output && m.tr && m.tr.tgt) mod.translation.output.config = Object.assign({}, mod.translation.output.config, { source_language: m.tr.src || '', target_language: { es: 'es-ES', de: 'de-DE', fr: 'fr-FR', en: 'en-US' }[m.tr.tgt] || m.tr.tgt });
      S4._lastApp = null;
      const r = AIC.request({ method: 'POST', url: `${AIC.apiUrl()}/v2/inference/deployments/${inst.d.aiDep}/v2/completion`, headers: { Authorization: 'Bearer ' + c.token, 'AI-Resource-Group': inst.d.rg || c.rg, 'Content-Type': 'application/json' }, body: JSON.stringify({ config: { modules: mod } }), via: 'abap' });
      if (r.status !== 200) fail(exc, `Orchestration returned HTTP ${r.status}: ${(r.body && r.body.error && r.body.error.message) || ''}`);
      const text = r.body.final_result.choices[0].message.content || '';
      emit('abap-ai', { kind: 'orchestration', ints: s.name, ok: true, grounding: !!gOut, docs: gOut ? JSON.parse(gOut).grounding_result.map(z => z.document) : [], masking: !!mod.masking, translation: !!mod.translation, text: text.slice(0, 400) });
      return { text, grounding: gOut, inter: r.body.intermediate_results };
    },
  };

  /* ---------- the model's answer for SAP's sample prompt (an application for an AI team) ---------- */
  function applicant(prompt, sys) {
    const all = `${sys}\n${prompt}`;
    if (!/(fits? into our team|rate if this person|team of ai enthusia|job application)/i.test(all) || !/(course|customer service|resume)/i.test(all)) return null;
    const masks = [...new Set((all.match(/MASKED_[A-Z_]+/g) || []))];
    const who = masks.includes('MASKED_PERSON') ? 'MASKED_PERSON' : ((prompt.match(/I'?m ([A-Z][a-z]+ [A-Z][a-z]+)/) || [])[1] || 'The applicant');
    const crit = [...all.matchAll(/^[\s\-*#]*([A-Z][^:\n()]{3,60}?)\s*\(Weight:\s*(\d+)\s*%\)/gm)].map(m => ({ n: m[1].trim(), w: +m[2] }));
    if (crit.length) { // grounded: rate by the organization's guideline
      const rate = c => /ethic|critical|communic|collabor|soft/i.test(c.n) ? 2 : 1; const tot = crit.reduce((a, c) => a + rate(c) * c.w, 0) / 100;
      return { en: `## Candidate Summary: ${who}\n\n**Personal Description:**\n${who} is a career changer with basic computer literacy and a customer service background who wants to move into AI. Shows enthusiasm and willingness to learn but lacks a technical foundation in AI/ML.\n\n**Key Strengths:**\n- Strong interpersonal skills from customer service\n- Willingness to learn new technologies\n- Collaborative mindset ("enjoy working with people")\n\n**Key Gaps:**\n- No AI/ML knowledge or experience\n- No programming background\n- Last technical training in 2015\n\n## Ratings Assessment:\n${crit.map(c => `**${c.n}:** ${rate(c)}/5 (Weight: ${c.w}%)`).join('\n')}\n\n**Weighted score: ${tot.toFixed(1)}/5**\n\n**Recommendation:** Not a fit for the team today. A structured learning path (Python, statistics, an ML course) and a re-application in 12 to 18 months are advised.` };
    }
    const maskNote = masks.length ? ` However, the message contains masking placeholders (${masks.join(', ')}) that hide the applicant's identity and key details.` : '';
    const maskNoteEs = masks.length ? ` Sin embargo, el mensaje contiene marcadores de enmascaramiento (${masks.join(', ')}) que ocultan la identidad y los datos clave del solicitante.` : '';
    if (!/translat|spanish|es-ES/i.test(all) && !masks.length) return { en: `Summary\n- ${who}: basic computer skills, completed an online course on basic computer skills (2015).\n- Familiar with Microsoft Office and Google Suite.\n- Experience in customer service and enjoys working with people.\n- Eager to learn, open to new challenges, seeking a new opportunity.\n\nFit for an AI-enthusiast team (short rating)\n- Overall fit: Moderate - 3/5.\n  - Strengths: enthusiasm, customer-facing experience, collaboration skills, willingness to learn.\n  - Gaps: no technical AI/ML skills (no programming, data or machine learning experience), which limits the fit for engineering or research roles.\n\nQuick suggestions to improve fit\n- Learn Python and basic data handling (pandas, NumPy).\n- Take an introductory machine learning course and build a small project.` };
    return { en: `**Applicant summary:**\nThis looks like a job application from someone who wants to join an AI team.${maskNote}\n\n**Personal profile:**\n- Basic computer literacy (online course completed in 2015)\n- Proficient in Microsoft Office and Google Suite\n- Customer service background\n- Strong interpersonal skills\n- Willing to learn\n\n**Team fit rating: 2/5**\n\n**Concerns:**\n- Very limited technical background for an AI role\n- The computer skills training is almost ten years old\n- No programming, mathematics or AI-specific knowledge\n\n**Positives:**\n- Enthusiastic attitude towards AI\n- Customer service experience can help with user-facing AI products\n- States the willingness to learn\n\n**Recommendation:** This candidate would need substantial training before contributing to an AI team. Consider a support or entry-level role with mentoring, not a technical AI development position.`,
      es: `**Resumen del aspirante:**\nParece ser una solicitud de empleo de alguien que quiere unirse a un equipo de IA.${maskNoteEs}\n\n**Perfil personal:**\n- Alfabetización informática básica (curso en línea completado en 2015)\n- Competente en Microsoft Office y Google Suite\n- Experiencia en servicio al cliente\n- Fuertes habilidades interpersonales\n- Demuestra voluntad de aprender\n\n**Evaluación de aptitud para el equipo: 2/5**\n\n**Preocupaciones:**\n- Contexto técnico muy limitado para un rol de IA\n- La capacitación en habilidades informáticas tiene casi una década\n- Sin conocimientos de programación, matemáticas o IA\n\n**Positivos:**\n- Actitud entusiasta hacia la IA\n- La experiencia de servicio al cliente puede ser valiosa para productos de IA orientados al usuario\n- Expresa la disposición a aprender\n\n**Recomendación:** Este candidato necesitaría una capacitación sustancial para contribuir a un equipo de IA. Considere un rol de soporte o de nivel inicial con mentoría, no un puesto técnico de desarrollo de IA.` };
  }
  S4.applicant = applicant;
  if (typeof FakeLLM !== 'undefined') {
    const r0 = FakeLLM.reply;
    FakeLLM.reply = function (prompt, opt = {}) { const a = applicant(String(prompt || ''), String(opt.system || '') + '\n' + (opt.history || []).map(h => h.content).join('\n')); if (a) { S4._lastApp = a; const pt = Math.round(String(prompt).length / 4); return { text: a.en, promptTokens: pt, responseTokens: Math.round(a.en.length / 4) }; } return r0.call(this, prompt, opt); };
    const t0 = FakeLLM.translate;
    FakeLLM.translate = function (t, tgt) { if (S4._lastApp && S4._lastApp.es && t === S4._lastApp.en && /^es/i.test(tgt || '')) return S4._lastApp.es; return t0 ? t0.call(this, t, tgt) : null; };
  }
})();
