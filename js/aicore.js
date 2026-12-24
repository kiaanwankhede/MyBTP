/* SAP AI Core has no UI of its own: you call its REST API. This page is a dummy API console that answers from the same
   dummy state the AI Launchpad uses, so creating a deployment here shows up there too. */
'use strict';
(function () {
  const C = { token: null, method: 'GET', path: '/v2/lm/scenarios', rg: 'default', body: '', resp: null, preset: 0 };
  const PRESETS = [
    { l: 'List scenarios', m: 'GET', p: '/v2/lm/scenarios' },
    { l: 'List the models of the generative AI hub', m: 'GET', p: '/v2/lm/scenarios/foundation-models/models' },
    { l: 'List executables of foundation-models', m: 'GET', p: '/v2/lm/scenarios/foundation-models/executables' },
    { l: 'List configurations', m: 'GET', p: '/v2/lm/configurations' },
    { l: 'Create configuration (gpt-5-mini)', m: 'POST', p: '/v2/lm/configurations', b: { name: 'my-gpt-config', executableId: 'azure-openai', scenarioId: 'foundation-models', parameterBindings: [{ key: 'modelName', value: 'gpt-5-mini' }, { key: 'modelVersion', value: 'latest' }], inputArtifactBindings: [] } },
    { l: 'List deployments', m: 'GET', p: '/v2/lm/deployments' },
    { l: 'Create deployment (needs a configurationId)', m: 'POST', p: '/v2/lm/deployments', b: { configurationId: '<paste configuration id>' } },
    { l: 'Get one deployment', m: 'GET', p: '/v2/lm/deployments/<id>' },
    { l: 'Stop a deployment', m: 'PATCH', p: '/v2/lm/deployments/<id>', b: { targetStatus: 'STOPPED' } },
    { l: 'Delete a deployment', m: 'DELETE', p: '/v2/lm/deployments/<id>' },
    { l: 'Chat completion on a foundation-models deployment', m: 'POST', p: '/v2/inference/deployments/<id>/chat/completions?api-version=2024-10-21', b: { messages: [{ role: 'user', content: 'Hello, who are you?' }], max_completion_tokens: 2000 } },
    { l: 'Claude on AWS Bedrock: invoke', m: 'POST', p: '/v2/inference/deployments/<id>/invoke', b: { anthropic_version: 'bedrock-2023-05-31', max_tokens: 1000, system: 'Answer in one sentence.', messages: [{ role: 'user', content: 'What is SAP AI Core?' }] } },
    { l: 'Any model on AWS Bedrock: converse', m: 'POST', p: '/v2/inference/deployments/<id>/converse', b: { system: [{ text: 'Answer in one sentence.' }], messages: [{ role: 'user', content: [{ text: 'What is SAP AI Core?' }] }], inferenceConfig: { maxTokens: 1000 } } },
    { l: 'Gemini: generateContent', m: 'POST', p: '/v2/inference/deployments/<id>/models/gemini-3.5-flash:generateContent', b: { contents: [{ role: 'user', parts: [{ text: 'What is SAP AI Core?' }] }], generationConfig: { maxOutputTokens: 4000 } } },
    { l: 'Orchestration v2 completion', m: 'POST', p: '/v2/inference/deployments/<orchestration id>/v2/completion', b: { config: { modules: { prompt_templating: { prompt: { template: [{ role: 'system', content: 'You are a tour guide.' }, { role: 'user', content: 'Plan {{?days}} days in {{?dest}}' }] }, model: { name: 'anthropic--claude-4.5-haiku', params: { max_tokens: 500 } } } } }, placeholder_values: { days: '3', dest: 'Kyoto' } } },
    { l: 'House price prediction (server-pipeline deployment)', m: 'POST', p: '/v2/inference/deployments/<id>/v2/predict', b: { MedInc: 8.3252, HouseAge: 41, AveRooms: 6.984126984, AveBedrms: 1.023809524, Population: 322, AveOccup: 2.555555556, Latitude: 37.88, Longitude: -122.23 } },
    { l: 'List resource groups', m: 'GET', p: '/v2/admin/resourceGroups' },
    { l: 'Create resource group', m: 'POST', p: '/v2/admin/resourceGroups', b: { resourceGroupId: 'sandbox', labels: [{ key: 'ext.ai.sap.com/document-grounding', value: 'true' }] } },
    { l: 'List prompt templates', m: 'GET', p: '/v2/lm/promptTemplates' },
  ];
  const ai = () => S.ai;
  // data saved with the models of 2025: one deployment of today's small model, once; the old deployments stay
  (window.AFTER_LOAD = window.AFTER_LOAD || []).push(() => {
    const a = ai(); if ((a._models || 0) >= MODELS_STATE) return;
    const has = a.deployments.some(d => { const c = d.rg === 'default' && d.status === 'RUNNING' && a.configs.find(x => x.id === d.config); return c && (c.params || {}).modelName === 'gpt-5-mini'; });
    if (has) a._models = MODELS_STATE; else seedModelDeployment(a, new Date().toISOString());
  });
  function handle(method, path, rg, bodyText) {
    let body = {}; if (bodyText.trim()) { try { body = JSON.parse(bodyText); } catch (e) { return [400, { error: { code: '400', message: 'Request body is not valid JSON' } }]; } }
    if (!C.token) return [401, { error: 'Unauthorized. Get a token first (step 1).' }];
    return window.AIC ? AIC.core(method, path, rg, body) : legacy(method, path, rg, body);
  }
  // AI API v2 paths the console had first; AIC.core (aic-api.js) answers the newer ones and falls back to these
  function legacy(method, path, rg, body) {
    const p = path.split('?')[0]; const seg = p.split('/').filter(Boolean);
    const inRg = l => l.filter(x => x.rg === rg);
    if (!ai().rgs.some(r => r.id === rg) && !p.startsWith('/v2/admin')) return [404, { error: { code: '404', message: `Resource group ${rg} not found` } }];
    const depOut = d => { const c = ai().configs.find(x => x.id === d.config) || {}; return { id: d.id, configurationId: d.config, configurationName: c.name, scenarioId: c.scenario, status: d.status, targetStatus: d.target, deploymentUrl: d.status === 'RUNNING' ? `${ai().connections[0].url}/v2/inference/deployments/${d.id}` : '', createdAt: d.created, modifiedAt: d.changed || d.created, ...(d.err ? { statusDetails: { code: d.err.code || '05010002', message: d.err.msg || String(d.err) } } : {}) }; };
    if (method === 'GET' && p === '/v2/lm/scenarios') return [200, { count: AI_SCENARIOS.length, resources: AI_SCENARIOS.map(s => ({ id: s.id, name: s.name, description: s.desc, labels: [{ key: 'scenarios.ai.sap.com/llm', value: 'true' }] })) }];
    if (method === 'GET' && seg[1] === 'lm' && seg[2] === 'scenarios' && seg[3] && !seg[4]) { const s0 = AI_SCENARIOS.find(x => x.id === seg[3]); return s0 ? [200, { id: s0.id, name: s0.name, description: s0.desc, labels: [{ key: 'scenarios.ai.sap.com/llm', value: 'true' }], createdAt: '2024-05-21T11:43:39Z', modifiedAt: '2026-09-30T08:12:44Z' }] : [404, { error: { code: '404', message: `Scenario ${seg[3]} not found` } }]; }
    if (method === 'GET' && seg[2] === 'scenarios' && seg[4] === 'executables') { const s = AI_SCENARIOS.find(x => x.id === seg[3]); return s ? [200, { count: s.executables.length, resources: s.executables.map(e => ({ id: e.id, name: e.name, parameters: e.params.map(n => ({ name: n, type: 'string' })), deployable: true })) }] : [404, { error: 'Scenario not found' }]; }
    if (p === '/v2/lm/configurations' && method === 'GET') { const l = inRg(ai().configs); return [200, { count: l.length, resources: l.map(c => ({ id: c.id, name: c.name, scenarioId: c.scenario, executableId: c.executable, parameterBindings: Object.entries(c.params).map(([key, value]) => ({ key, value })), inputArtifactBindings: Object.entries(c.artifacts || {}).map(([key, artifactId]) => ({ key, artifactId })), createdAt: c.created })) }]; }
    if (p === '/v2/lm/configurations' && method === 'POST') {
      if (!body.name || !body.scenarioId || !body.executableId) return [400, { error: { message: 'name, scenarioId and executableId are required' } }];
      const params = {}; (body.parameterBindings || []).forEach(b => { params[b.key] = b.value; });
      const arts = {}; (body.inputArtifactBindings || []).forEach(b => { if (b && b.key) arts[b.key] = b.artifactId; }); const c = { id: guid(), name: body.name, rg, scenario: body.scenarioId, executable: body.executableId, version: '0.0.1', params, artifacts: arts, created: now() }; ai().configs.push(c); save(); return [201, { id: c.id, message: 'Configuration created' }];
    }
    if (p === '/v2/lm/deployments' && method === 'GET') { const l = inRg(ai().deployments); return [200, { count: l.length, resources: l.map(depOut) }]; }
    if (p === '/v2/lm/deployments' && method === 'POST') { const c = ai().configs.find(x => x.id === body.configurationId && x.rg === rg); if (!c) return [404, { error: { message: `Configuration ${body.configurationId} not found in resource group ${rg}` } }]; const d = Launchpad.startDeployment(c, 'Standard'); return [202, { id: d.id, deploymentUrl: '', message: 'Deployment scheduled.', status: 'UNKNOWN' }]; }
    if (seg[2] === 'deployments' && seg[3] && seg[1] === 'lm') {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return [404, { error: { message: `Deployment ${seg[3]} not found in resource group ${rg}` } }];
      if (method === 'GET') return [200, depOut(d)];
      // a new configuration for the same deployment ID and URL, for example another model version (SAP Help "Model Lifecycle")
      if (method === 'PATCH' && body.configurationId) { const c = ai().configs.find(x => x.id === body.configurationId && x.rg === rg); if (!c) return [404, { error: { message: `Configuration ${body.configurationId} not found in resource group ${rg}` } }];
        const cur = ai().configs.find(x => x.id === d.config) || {}; if (cur.scenario && (cur.scenario !== c.scenario || cur.executable !== c.executable)) return [400, { error: { message: 'The new configuration must use the same scenario and executable as the deployment' } }];
        if (!['PENDING', 'RUNNING', 'DEAD'].includes(d.status)) return [409, { error: { message: `Deployment is ${d.status} and cannot be updated` } }];
        LP.ml.updateDep(d, c); save(); return [202, { id: d.id, message: 'Deployment modification scheduled', targetStatus: d.target }]; }
      if (method === 'PATCH') { delete d.ollama; d.target = body.targetStatus || 'STOPPED'; d.status = 'STOPPING'; save(); later(1500, () => { d.status = 'STOPPED'; }); return [202, { id: d.id, message: 'Deployment modification scheduled', targetStatus: d.target }]; }
      if (method === 'DELETE') { if (d.status !== 'STOPPED') return [412, { error: { message: 'Stop the deployment before deleting it' } }]; ai().deployments = ai().deployments.filter(x => x !== d); save(); return [202, { id: d.id, message: 'Deletion scheduled' }]; }
    }
    if (seg[1] === 'inference' && seg[2] === 'deployments') {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return [404, { error: { message: 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.' } }];
      if (d.status !== 'RUNNING') return [503, { error: { message: `Deployment is ${d.status}, not RUNNING` } }];
      const c = ai().configs.find(x => x.id === d.config);
      if (p.endsWith('/v2/completion') || p.endsWith('/completion')) {
        if (c.scenario !== 'orchestration') return [404, { error: { message: 'This is not an orchestration deployment' } }];
        const mods = body.config?.modules || {}; const tmpl = mods.prompt_templating?.prompt?.template || []; const vals = body.placeholder_values || {};
        const f = t => String(t).replace(/\{\{\?([\w-]+)\}\}/g, (m, k) => vals[k] ?? m);
        const missing = (JSON.stringify(tmpl).match(/\{\{\?([\w-]+)\}\}/g) || []).map(x => x.slice(3, -2)).filter(k => !(k in vals));
        if (missing.length) return [400, { request_id: uid(), code: 400, message: `Missing values for template variables: ${missing.join(', ')}`, location: 'Prompt Templating' }];
        const sys = tmpl.filter(m => m.role === 'system').map(m => f(m.content)).join('\n'); const user = tmpl.filter(m => m.role === 'user').map(m => f(m.content)).join('\n');
        const mname = mods.prompt_templating?.model?.name || 'gpt-5-mini'; const r = FakeLLM.reply(user, { model: mname, system: sys });
        return [200, { request_id: guid(), intermediate_results: { templating: tmpl.map(m => ({ role: m.role, content: f(m.content) })), llm: { model: mname, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }] } }, final_result: { id: 'chatcmpl-' + uid(), object: 'chat.completion', model: mname, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage: { prompt_tokens: r.promptTokens, completion_tokens: r.responseTokens, total_tokens: r.promptTokens + r.responseTokens } } }];
      }
      // a serving deployment of the house price tutorials (server-pipeline): the routes of its Flask serving code
      const ex = ((window.LP && LP.ml && LP.ml.TPL) || {})[c.executable];
      if (ex && !/^(foundation-models|orchestration)$/.test(c.scenario)) {
        if (/\/v\d+\/greet$/.test(p) && method === 'GET') return [200, 'Model is loaded.'];
        if (/\/v\d+\/predict$/.test(p) && method === 'POST') {
          const K = ['MedInc', 'HouseAge', 'AveRooms', 'AveBedrms', 'Population', 'AveOccup', 'Latitude', 'Longitude']; const miss = K.filter(k => body[k] === undefined);
          if (miss.length) return [500, `<!doctype html><title>500 Internal Server Error</title><h1>Internal Server Error</h1><p>KeyError: '${miss[0]}'</p>`];
          const v = K.map(k => +body[k]); if (v.some(isNaN)) return [500, `ValueError: could not convert string to float`];
          // practice model: a linear fit of the California housing data, nudged by the model artifact the deployment serves
          const W = [0.4367, 0.0094, -0.1073, 0.6451, -0.000004, -0.0038, -0.4213, -0.4345];
          const art = (c.artifacts || {}).housepricemodel || ''; const nudge = 1 + ([...String(art)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 17 - 8) / 100;
          const y = Math.max(0.15, (-36.94 + v.reduce((n, x, i) => n + x * W[i], 0)) * nudge);
          return [200, `[${y.toFixed(8)}]`];
        }
        return [404, `<!doctype html><title>404 Not Found</title><h1>Not Found</h1><p>The requested URL was not found on the server. The serving code has /v2/greet (GET) and /v2/predict (POST).</p>`];
      }
      if (p.endsWith('/chat/completions')) {
        if (c.scenario !== 'foundation-models') return [404, { error: { message: 'Use /v2/completion on an orchestration deployment' } }];
        const msgs = body.messages || []; const user = msgs.filter(m => m.role === 'user').map(m => m.content).join('\n'); const sys = msgs.filter(m => m.role === 'system').map(m => m.content).join('\n');
        const r = FakeLLM.reply(user, { model: c.params.modelName, system: sys });
        return [200, { id: 'chatcmpl-' + uid(), object: 'chat.completion', model: c.params.modelName, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage: { prompt_tokens: r.promptTokens, completion_tokens: r.responseTokens, total_tokens: r.promptTokens + r.responseTokens } }];
      }
    }
    if (p === '/v2/admin/resourceGroups' && method === 'GET') return [200, { count: ai().rgs.length, resources: ai().rgs.map(r => ({ resourceGroupId: r.id, status: r.status, labels: (r.labels || []).map(l => ({ key: l.k, value: l.v })) })) }];
    if (p === '/v2/admin/resourceGroups' && method === 'POST') { if (!body.resourceGroupId) return [400, { error: 'resourceGroupId required' }]; const g = (body.labels || []).some(l => l.key === 'ext.ai.sap.com/document-grounding' && l.value === 'true'); ai().rgs.push({ id: body.resourceGroupId, grounding: g, labels: (body.labels || []).map(l => ({ k: l.key, v: l.value })), status: 'PROVISIONED' }); save(); return [202, { resourceGroupId: body.resourceGroupId, message: 'Resource group creation scheduled' }]; }
    if (p === '/v2/lm/promptTemplates' && method === 'GET') { const l = ai().templates.filter(t => t.rg === rg || t.access === 'Tenant'); return [200, { count: l.length, resources: l.map(t => ({ id: t.id, name: t.name, version: t.version, scenario: t.scenario, spec: { template: t.messages } })) }]; }
    return [404, { error: { message: `No dummy handler for ${method} ${p}. Pick a preset to see what is supported.` } }];
  }
  if (window.AIC) AIC.legacy = legacy;
  function page() {
    const c = S.ai.connections[0];
    const pre = PRESETS[C.preset];
    const curl = `curl -X ${C.method} "${c.url}${C.path}" \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -H "AI-Resource-Group: ${C.rg}"${C.body.trim() ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${C.body.replace(/\s+/g, ' ')}'` : ''}`;
    const py = `# pip install sap-ai-sdk-gen   (reads AICORE_* env vars or ~/.aicore/config.json)\nfrom gen_ai_hub.proxy.native.openai import chat\nresp = chat.completions.create(model_name="gpt-5-mini",\n    messages=[{"role": "user", "content": "Hello"}])\nprint(resp.choices[0].message.content)`;
    return learn('SAP AI Core has <b>no UI of its own</b>: tools such as AI Launchpad, the Python SDK or Postman call its REST API. This console fakes that API from the same dummy data, so a configuration or deployment you create here also shows up in <a href="#/launchpad">AI Launchpad</a> (and the other way round). Placeholders like <span class="mono">&lt;id&gt;</span> must be replaced with real IDs from a list call.') +
      head('AI Core API console') +
      `<div class="card"><h3 style="margin-top:0">1. Get an OAuth token (client credentials)</h3><pre>POST ${esc(c.xsuaa)}/oauth/token?grant_type=client_credentials\nAuthorization: Basic base64(clientid:clientsecret)</pre>
        <p>${btn(C.token ? 'Get a new token' : 'Get token', () => { if (window.PR) PR.emit('aicore-token'); C.token = 'eyJhbGciOiJSUzI1NiJ9.' + btoa(unescape(encodeURIComponent(JSON.stringify({ client_id: c.clientId, exp: Math.round(Date.now() / 1000 + 43200) })))).slice(0, 40) + '.dummy'; render(); }, 'primary')} ${C.token ? `<span class="badge ok">Token valid for 12 hours</span> <span class="mono small">${esc(C.token.slice(0, 48))}…</span>` : ''}</p></div>
      <div class="card"><h3 style="margin-top:0">2. Call the API</h3>
        <div class="field"><label class="l">Preset</label><select data-chg="${cb(el => { C.preset = +el.value; const p = PRESETS[C.preset]; C.method = p.m; C.path = p.p; C.body = p.b ? JSON.stringify(p.b, null, 2) : ''; C.resp = null; render(); })}">${PRESETS.map((p, i) => `<option value="${i}" ${i === C.preset ? 'selected' : ''}>${esc(p.l)}</option>`).join('')}</select></div>
        <div class="row"><select style="width:110px" data-chg="${cb(el => { C.method = el.value; })}">${['GET', 'POST', 'PATCH', 'DELETE'].map(m => `<option ${m === C.method ? 'selected' : ''}>${m}</option>`).join('')}</select><span class="mono small muted">${esc(c.url)}</span><input class="mono" id="apiPath" value="${esc(C.path)}" data-inp="${cb(el => { C.path = el.value; })}"></div>
        <div class="grid2" style="margin-top:10px"><div class="field"><label class="l">Header AI-Resource-Group</label><select data-chg="${cb(el => { C.rg = el.value; })}">${S.ai.rgs.map(r => `<option ${r.id === C.rg ? 'selected' : ''}>${esc(r.id)}</option>`).join('')}</select></div><div class="field"><label class="l">Header Authorization</label><input readonly value="Bearer ${esc(C.token ? C.token.slice(0, 24) + '…' : '(no token yet)')}"></div></div>
        <div class="field"><label class="l">Body (JSON)</label><textarea class="mono" rows="8" style="min-height:140px" data-inp="${cb(el => { C.body = el.value; })}">${esc(C.body)}</textarea></div>
        ${btn('Send', () => { const [st, js] = handle(C.method, C.path, C.rg, C.body); C.resp = { st, js }; render(); if (window.PR) PR.emit('aicore-api', { m: C.method, p: C.path.split('?')[0], rg: C.rg, st, body: C.body.slice(0, 2000) }); }, 'primary')}
        ${C.resp ? `<h3>Response <span class="badge ${C.resp.st < 300 ? 'ok' : 'err'}">${C.resp.st}</span></h3>${typeof C.resp.js === 'string' ? `<pre>${esc(C.resp.js)}</pre>` : json(C.resp.js)}` : ''}</div>
      <div class="grid2"><div class="card"><h3 style="margin-top:0">Same call with curl</h3><pre>${esc(curl)}</pre></div><div class="card"><h3 style="margin-top:0">Python (generative AI hub SDK)</h3><pre>${esc(py)}</pre></div></div>`;
  }
  Products.aicore = { title: 'AI Core API console', homeHash: '#/aicore', page };
})();
