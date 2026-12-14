/* The SAP AI Core REST API as one HTTP layer, for every client in MyBTP: the API client (Bruno-style), the Python notebooks,
   the AI Core API console. AIC.request({ method, url, headers, body }) answers like the real service:
   - the token URL of an AI Core service key (<url>/oauth/token, client credentials) issues bearer tokens for 12 hours;
   - AI_API_URL needs a valid bearer token, and most paths the AI-Resource-Group header;
   - other hosts fail like an unknown host does.
   Endpoints follow the SAP AI Core API reference (AI API v2: scenarios, executables, configurations, deployments, resource
   groups, secrets, prompt templates; document grounding: pipelines, vector collections and documents, vector search,
   retrieval; orchestration completion v1 /completion and v2 /v2/completion on an orchestration deployment). They read and
   write the same state as SAP AI Launchpad (S.ai), so whatever a script creates shows up there. */
'use strict';
(function () {
  const AIC = window.AIC = {};
  const ai = () => S.ai;
  const O = () => (window.LP && LP.orch) || {};
  const J = o => JSON.stringify(o);
  const nowIso = () => new Date().toISOString();

  /* ---------- service keys and tokens ---------- */
  const parseKey = k => { if (!k) return null; if (typeof k.json === 'string') { try { return JSON.parse(k.json); } catch (e) { return null; } } return k.json || null; };
  AIC.keys = () => (S.subaccounts || []).flatMap(sa => (sa.insts || []).filter(i => i.svc === 'aicore').flatMap(i => (i.keys || []).map(k => ({ sa, inst: i, key: k, j: parseKey(k) })))).filter(x => x.j && x.j.clientid);
  AIC.apiUrl = () => ((ai().connections || [])[0] || {}).url || 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com';
  const host = u => { try { return new URL(u).host.toLowerCase(); } catch (e) { return ''; } };
  const toks = () => { ai().tokens = (ai().tokens || []).filter(t => t.exp > Date.now()); return ai().tokens; };
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '');
  function issue(k) {
    const iat = Math.floor(Date.now() / 1000);
    const t = `eyJhbGciOiJSUzI1NiIsImprdSI6Imh0dHBzOi8v${b64(k.j.identityzone || 'tenant').slice(0, 10)}In0.${b64(J({ jti: uid(), sub: k.j.clientid, client_id: k.j.clientid, cid: k.j.clientid, zid: k.j.identityzoneid || '', iat, exp: iat + 43199, iss: `${k.j.url}/oauth/token`, scope: ['uaa.resource', `${k.j.appname || ''}.aicore`] }))}.${b64(uid() + uid()).slice(0, 43)}`;
    toks().push({ t, cid: k.j.clientid, exp: Date.now() + 43199e3 }); if (ai().tokens.length > 30) ai().tokens.splice(0, ai().tokens.length - 30); save();
    return { access_token: t, token_type: 'bearer', expires_in: 43199, scope: `uaa.resource ${k.j.appname || ''}.aicore`, jti: uid() };
  }
  AIC.tokenFor = k => issue(k).access_token; // for SDK simulations that read the key themselves
  AIC.validToken = t => toks().some(x => x.t === t);
  const form = s => Object.fromEntries(String(s || '').split('&').filter(Boolean).map(p => p.split('=').map(x => decodeURIComponent(x.replace(/\+/g, ' ')))));
  const hget = (h, n) => { const k = Object.keys(h || {}).find(x => x.toLowerCase() === n.toLowerCase()); return k ? String(h[k]) : ''; };

  /* ---------- the one entry point ---------- */
  AIC.request = (req) => {
    const t0 = performance.now(); const method = String(req.method || 'GET').toUpperCase(); const headers = req.headers || {};
    const done = (status, body, extraH) => ({ status, body, headers: Object.assign({ 'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json', 'x-request-id': uid() + uid() }, extraH || {}), ms: Math.round(performance.now() - t0 + 40 + Math.random() * 120) });
    if (window.LP && LP.gr && LP.gr.flush) LP.gr.flush();
    let u; try { u = new URL(req.url); } catch (e) { return { status: 0, error: `Invalid URL: ${req.url}`, headers: {}, ms: 1 }; }
    const h = u.host.toLowerCase(); const path = u.pathname.replace(/\/+$/, '') || '/';
    // token endpoint of a service key
    if (/\/oauth\/token$/.test(path)) {
      const ks = AIC.keys().filter(k => host(k.j.url) === h);
      if (!ks.length) return { status: 0, error: `getaddrinfo ENOTFOUND ${u.host}`, headers: {}, ms: 30 };
      if (method !== 'POST' && method !== 'GET') return done(405, { error: 'method_not_allowed' });
      const f = Object.assign({}, Object.fromEntries(u.searchParams), typeof req.body === 'string' ? form(req.body) : (req.body || {}));
      let cid = f.client_id; let sec = f.client_secret; const basic = hget(headers, 'authorization').match(/^Basic\s+(.+)$/i);
      if (basic) { try { const [a, b] = atob(basic[1]).split(':'); cid = decodeURIComponent(a); sec = decodeURIComponent(b.split(':').length > 1 ? b : b); } catch (e) { /* bad header */ } }
      if ((f.grant_type || '') !== 'client_credentials') return done(400, { error: 'unsupported_grant_type', error_description: 'Unsupported grant type: use grant_type=client_credentials' });
      const k = ks.find(x => x.j.clientid === cid);
      if (!k || k.j.clientsecret !== sec) return done(401, { error: 'unauthorized', error_description: 'Bad credentials' });
      if (window.PR) PR.emit('aicore-token', { via: req.via || 'api' });
      return done(200, issue(k));
    }
    if (h !== host(AIC.apiUrl())) return { status: 0, error: `getaddrinfo ENOTFOUND ${u.host}`, headers: {}, ms: 30 };
    if (path === '/api/v1/healthz' || path === '/healthz') return done(200, { message: 'OK' });
    const auth = hget(headers, 'authorization').match(/^Bearer\s+(\S+)/i);
    if (!auth) return done(401, { error: { code: '401', message: 'Unauthorized: the Authorization header with a bearer token is missing' } });
    if (!AIC.validToken(auth[1])) return done(401, { error: { code: '401', message: 'Unauthorized: the token is invalid or expired. Get a new token.' } });
    const rg = hget(headers, 'ai-resource-group');
    let body = req.body; if (typeof body === 'string' && body.trim()) { try { body = JSON.parse(body); } catch (e) { return done(400, { error: { code: '400', message: 'Request body is not valid JSON' } }); } }
    AIC._via = req.via || 'api';
    const [st, js, xh] = AIC.core(method, path + (u.search || ''), rg, body || {});
    if (window.PR) PR.emit('aicore-api', { m: method, p: path, rg, st, body: (typeof req.body === 'string' ? req.body : J(req.body || '')).slice(0, 2000), via: req.via || 'api' });
    return done(st, js, xh);
  };

  /* ---------- AI API, document grounding, orchestration ---------- */
  const err = (code, message, extra) => [code, Object.assign({ error: { code: String(code), message } }, extra || {})];
  const NEED_RG = p => !p.startsWith('/v2/admin/resourceGroups') && !p.startsWith('/v2/lm/scenarios/foundation-models/models') && !/^\/v2\/admin\/secrets/.test(p);
  AIC.core = (method, full, rg, body) => {
    const p = full.split('?')[0]; const q = new URLSearchParams(full.split('?')[1] || ''); const seg = p.split('/').filter(Boolean);
    if (NEED_RG(p) && !rg && !(seg[1] === 'admin')) rg = 'default';
    if (rg && NEED_RG(p) && !ai().rgs.some(r => r.id === rg)) return err(404, `Resource group ${rg} not found`);
    const inRg = l => l.filter(x => x.rg === rg);
    /* resource groups */
    if (p === '/v2/admin/resourceGroups' || seg[2] === 'resourceGroups') {
      const rgOut = r => ({ resourceGroupId: r.id, tenantId: (ai().connections[0] || {}).tenantId || '', zoneId: 'acme-learning', createdAt: r.created || '2026-11-02T08:15:00Z', labels: (r.labels || []).map(l => ({ key: l.k, value: l.v })), status: r.status || 'PROVISIONED', statusMessage: '' });
      if (!seg[3]) {
        if (method === 'GET') return [200, { count: ai().rgs.length, resources: ai().rgs.map(rgOut) }];
        if (method === 'POST') {
          const id = String(body.resourceGroupId || '');
          if (!/^[a-z0-9]([a-z0-9-]{1,251}[a-z0-9])?$/.test(id)) return err(400, 'resourceGroupId must be 3 to 253 lower-case letters, digits or hyphens, starting and ending with a letter or digit');
          if (ai().rgs.some(r => r.id === id)) return err(409, `Resource group ${id} already exists`);
          const labels = (body.labels || []).map(l => ({ k: l.key, v: String(l.value) })); const g = labels.some(l => l.k === 'ext.ai.sap.com/document-grounding' && l.v === 'true');
          const r = { id, grounding: g, labels, status: 'PROVISIONING', created: nowIso() }; ai().rgs.push(r); save(); later(2500, () => { r.status = 'PROVISIONED'; });
          return [202, { resourceGroupId: id, tenantId: rgOut(r).tenantId, zoneId: 'acme-learning', message: 'resource group creation scheduled' }];
        }
      } else {
        const r = ai().rgs.find(x => x.id === seg[3]); if (!r) return err(404, `Resource group ${seg[3]} not found`);
        if (method === 'GET') return [200, rgOut(r)];
        if (method === 'PATCH') { r.labels = (body.labels || []).map(l => ({ k: l.key, v: String(l.value) })); r.grounding = r.labels.some(l => l.k === 'ext.ai.sap.com/document-grounding' && l.v === 'true'); save(); return [202, { resourceGroupId: r.id, message: 'resource group modification scheduled' }]; }
        if (method === 'DELETE') { if (r.id === 'default') return err(400, 'The default resource group cannot be deleted'); r.status = 'DEPROVISIONING'; save(); later(2500, () => { ai().rgs = ai().rgs.filter(x => x !== r); }); return [202, { resourceGroupId: r.id, message: 'resource group deletion scheduled' }]; }
      }
    }
    /* generic secrets: tenant-wide without the header, else in the resource group */
    if (seg[1] === 'admin' && seg[2] === 'secrets') {
      const list = () => ai().genericSecrets.filter(s => rg ? s.rg === rg && s.scope !== 'tenant' : s.scope === 'tenant');
      if (!seg[3] && method === 'GET') return [200, { count: list().length, resources: list().map(s => ({ name: s.name, createdAt: s.created })) }];
      if (!seg[3] && method === 'POST') {
        const name = String(body.name || ''); if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name)) return err(400, 'name must be lower-case letters, digits and hyphens');
        if (list().some(s => s.name === name)) return err(409, `Secret ${name} already exists`);
        const data = body.data || {}; for (const [k, v] of Object.entries(data)) { try { atob(String(v)); } catch (e) { return err(400, `Value of ${k} must be base64 encoded`); } }
        const labels = (body.labels || []).map(l => `${l.key}: ${l.value}`).join(', '); const g = (body.labels || []).some(l => l.key === 'ext.ai.sap.com/document-grounding' && String(l.value) === 'true');
        let typ = ''; try { typ = atob(String(data.type || '')); } catch (e) { /* none */ }
        ai().genericSecrets.push({ name, rg: rg || '', scope: rg ? 'rg' : 'tenant', created: nowIso(), keys: Object.keys(data), grounding: g, repoType: /sharepoint|http/i.test(typ) || data.url ? 'MSSharePoint' : /s3/i.test(typ) || data.bucket ? 'S3' : /sftp/i.test(typ) ? 'SFTP' : '', labels });
        save(); return [200, { message: 'secret has been created', name }];
      }
      const s = list().find(x => x.name === seg[3]); if (!s) return err(404, `Secret ${seg[3]} not found`);
      if (method === 'PATCH') { s.keys = Object.keys(body.data || {}); s.modified = nowIso(); save(); return [200, { message: 'secret has been updated', name: s.name }]; }
      if (method === 'DELETE') { ai().genericSecrets = ai().genericSecrets.filter(x => x !== s); save(); return [200, { message: 'secret has been deleted', name: s.name }]; }
    }
    /* models of the generative AI hub */
    if (p === '/v2/lm/scenarios/foundation-models/models' && method === 'GET') {
      return [200, { count: MODELS.length, resources: MODELS.map(m => ({ model: m.id, executableId: m.exec, description: m.desc || '', displayName: m.label, provider: m.provider, accessType: 'Remote', versions: [{ name: m.version || 'latest', isLatest: true, deprecated: !!m.deprecated, contextLength: m.ctx || 0, inputTypes: m.inputs || ['Text'], capabilities: m.caps || [] }] })) }];
    }
    /* prompt templates (Prompt Registry, imperative API) */
    if (seg[2] === 'promptTemplates') {
      const vis = () => (ai().templates || []).filter(t => t.revs && (t.rg === rg || t.access === 'Tenant'));
      const out = t => ({ id: t.id, name: t.name, version: t.version, scenario: t.scenario, creationTimestamp: t.created, managedBy: t.managedBy || 'imperative', isVersionHead: true, resourceGroupId: t.rg, spec: { template: t.messages, defaults: t.defaults || {}, additionalFields: {} } });
      if (!seg[3] && method === 'GET') { const l = vis().filter(t => (!q.get('name') || t.name === q.get('name')) && (!q.get('scenario') || t.scenario === q.get('scenario')) && (!q.get('version') || t.version === q.get('version'))); return [200, { count: l.length, resources: l.map(out) }]; }
      if (!seg[3] && method === 'POST') {
        const { name, version, scenario, spec } = body; if (!name || !version || !scenario || !spec || !Array.isArray(spec.template)) return err(400, 'name, version, scenario and spec.template are required');
        let t = (ai().templates || []).find(x => x.name === name && x.version === version && x.scenario === scenario && x.rg === rg);
        const rev = { id: guid(), created: nowIso(), messages: spec.template, defaults: spec.defaults || {}, model: (spec.additionalFields || {}).model || 'gpt-4o-mini@2024-07-18', params: {}, stream: false, tools: [], rf: spec.response_format ? J(spec.response_format) : '', tags: [], notes: 'Created with the prompt registry API' };
        if (t) t.revs.push(rev); else { t = { tid: uid('t'), name, version, scenario, access: 'Resource Group', rg, managedBy: 'imperative', revs: [rev] }; ai().templates.push(t); }
        LP.mirrorTemplate(t); save(); return [200, { message: 'Prompt updated successfully.', id: t.id, scenario, name, version }];
      }
      const t = vis().find(x => x.id === seg[3] || (x.revs || []).some(r => r.id === seg[3])); if (!t) return err(404, `Prompt template ${seg[3]} not found`);
      if (seg[4] === 'substitution' && method === 'POST') {
        const vals = Object.assign({}, t.defaults || {}, body.inputParams || {}); const miss = O().vars ? O().vars(J(t.messages)).filter(k => vals[k] == null) : [];
        if (miss.length) return err(400, `Missing input parameters: ${miss.join(', ')}`);
        return [200, { parsedPrompt: t.messages.map(m => ({ role: m.role, content: O().fill(m.content, vals) })), resource: out(t) }];
      }
      if (method === 'GET') return [200, out(t)];
      if (method === 'DELETE') { ai().templates = ai().templates.filter(x => x !== t); save(); return [200, { message: 'Prompt deleted successfully.' }]; }
    }
    /* document grounding */
    if (seg[2] === 'document-grounding') return grounding(method, seg.slice(3), rg, body, q);
    /* orchestration on an inference URL */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && /\/(v2\/)?completion$/.test(p)) {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return err(404, 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.');
      if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`);
      const c = ai().configs.find(x => x.id === d.config) || {}; if (c.scenario !== 'orchestration') return err(404, 'This is not an orchestration deployment');
      return AIC.orchestrate(body, rg, /\/v2\/completion$/.test(p) ? 2 : 1);
    }
    /* foundation-model deployments: chat completions (with tool calling) and embeddings */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && /\/(chat\/completions|embeddings)$/.test(p)) {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return err(404, 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.');
      if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`);
      const c = ai().configs.find(x => x.id === d.config) || {}; if (c.scenario !== 'foundation-models') return err(404, c.scenario === 'orchestration' ? 'Use /v2/completion on an orchestration deployment' : 'Not a foundation-models deployment');
      const mname = (c.params || {}).modelName || ''; const isEmb = /embed/i.test(mname);
      if (/\/embeddings$/.test(p)) {
        if (!isEmb) return err(400, `The model ${mname} does not support embeddings`);
        const inp = Array.isArray(body.input) ? body.input : [body.input]; if (!inp.length || inp.some(x => x == null || x === '')) return err(400, "'input' must be a non-empty string or array of strings");
        const data = inp.map((t, i) => ({ object: 'embedding', index: i, embedding: Array.from(EMB.embed(String(t), mname, 'DOCUMENT')) }));
        const tk = inp.reduce((n, t) => n + Math.ceil(String(t).length / 4), 0);
        return [200, { object: 'list', data, model: mname, usage: { prompt_tokens: tk, total_tokens: tk } }];
      }
      if (isEmb) return err(400, `The model ${mname} is an embedding model: use /embeddings`);
      const msgs = body.messages || []; if (!msgs.length) return err(400, "'messages' is a required property");
      const ctext = m => typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(x => x.text || '').join(' ') : '';
      const sys = msgs.filter(m => m.role === 'system').map(ctext).join('\n'); const last = msgs[msgs.length - 1]; const userQ = msgs.filter(m => m.role === 'user').map(ctext).pop() || '';
      let message; let finish = 'stop';
      const tools = body.tools || [];
      if (tools.length && last.role === 'user' && FakeLLM.toolCalls) { const calls = FakeLLM.toolCalls(userQ, tools); if (calls) { message = { role: 'assistant', content: null, tool_calls: calls }; finish = 'tool_calls'; } }
      if (!message && last.role === 'tool') {
        // tool results so far; a tool that was not called yet and fits the question is called next with the results as input (an agent loop)
        const names = {}; msgs.forEach(m => (m.tool_calls || []).forEach(c => { names[c.id] = (c.function || {}).name; }));
        const done = msgs.filter(m => m.role === 'tool').map(m => ({ n: names[m.tool_call_id] || m.name || 'tool', r: ctext(m) }));
        const left = tools.filter(t => !done.some(d => d.n === (t.function || {}).name));
        const next = left.length && FakeLLM.toolCalls ? FakeLLM.toolCalls(done.map(d => d.r).join(' ') + ' ' + userQ, left) : null;
        if (next) { message = { role: 'assistant', content: null, tool_calls: next }; finish = 'tool_calls'; }
        else message = { role: 'assistant', content: `Here is what I found for "${userQ.slice(0, 120)}":\n\n${done.map(d => `- ${d.n}: ${d.r.slice(0, 600)}`).join('\n')}` };
      }
      if (!message) { const rg0 = AIC.rag(userQ, sys); if (rg0) message = { role: 'assistant', content: rg0 }; }
      if (!message) message = { role: 'assistant', content: FakeLLM.reply(userQ, { model: mname, system: sys, history: msgs.slice(0, -1).filter(m => m.role !== 'system') }).text };
      const pt = Math.max(1, Math.round(J(msgs).length / 4)); const ct = Math.max(1, Math.round(String(message.content || '').length / 4));
      if (window.PR) PR.emit('fm-chat', { rg, model: mname, tools: tools.length, toolCalls: !!message.tool_calls });
      return [200, { id: 'chatcmpl-' + uid() + uid(), object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: mname, choices: [{ index: 0, message, finish_reason: finish }], usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct } }];
    }
    /* git repositories and object store secrets (tenant level) */
    if (p === '/v2/admin/repositories') {
      if (method === 'GET') return [200, { count: ai().gitRepos.length, resources: ai().gitRepos.map(r => ({ name: r.name, url: r.url, status: r.status || 'COMPLETED' })) }];
      if (method === 'POST') { if (!body.name || !body.url) return err(400, 'name, url, username and password are required'); if (ai().gitRepos.some(r => r.name === body.name)) return err(409, `Repository ${body.name} already exists`); ai().gitRepos.push({ name: body.name, url: body.url, user: body.username || '', status: 'COMPLETED', created: nowIso() }); save(); return [200, { id: body.name, message: 'Repository has been on-boarded.' }]; }
    }
    if (p === '/v2/admin/objectStoreSecrets') {
      if (method === 'GET') { const l = ai().osSecrets.filter(x => !x.rg || x.rg === (rg || 'default')); return [200, { count: l.length, resources: l.map(x => ({ name: x.name, metadata: { 'serving.kubeflow.org/s3-endpoint': x.endpoint || 's3-eu-central-1.amazonaws.com', 'serving.kubeflow.org/s3-region': x.region || '', 'storage.ai.sap.com/bucket': x.bucket || '', 'storage.ai.sap.com/pathPrefix': x.path || '' } })) }]; }
      if (method === 'POST') { if (!body.name || !body.type) return err(400, 'name, type and data are required'); const r0 = rg || 'default'; if (ai().osSecrets.some(x => x.name === body.name && (x.rg || 'default') === r0)) return err(409, `Secret ${body.name} already exists`); ai().osSecrets.push({ name: body.name, type: body.type, bucket: body.bucket || '', region: body.region || '', endpoint: body.endpoint || '', path: body.pathPrefix || '', rg: r0, created: nowIso() }); save(); return [200, { id: body.name, message: 'secret has been created' }]; }
    }
    /* configurations by id, deployments with their model (details.resources.backendDetails) */
    if (seg[1] === 'lm' && seg[2] === 'configurations' && seg[3] && method === 'GET') {
      const c = ai().configs.find(x => x.id === seg[3] && x.rg === rg); if (!c) return err(404, `Configuration ${seg[3]} not found in resource group ${rg}`);
      return [200, { id: c.id, name: c.name, scenarioId: c.scenario, executableId: c.executable, parameterBindings: Object.entries(c.params || {}).map(([key, value]) => ({ key, value })), inputArtifactBindings: [], createdAt: c.created }];
    }
    if (seg[1] === 'lm' && seg[2] === 'deployments') {
      if (window.LP && LP.ml && LP.ml.tick) { try { LP.ml.tick(); } catch (e) { /* screens not loaded */ } } else if (window.ML && ML.tick) { try { ML.tick(); } catch (e) { /* none */ } }
      const r = AIC.legacy ? AIC.legacy(method, full, rg || 'default', body) : err(404, 'no handler');
      const det = o => { const d = ai().deployments.find(x => x.id === o.id); const c = d && ai().configs.find(x => x.id === d.config); if (c && c.params && c.params.modelName) o.details = { resources: { backendDetails: { model: { name: c.params.modelName, version: c.params.modelVersion || 'latest' } } }, scaling: { backendDetails: {} } }; if (d) { o.executableId = c && c.executable; o.modifiedAt = d.changed || d.created; o.startTime = d.started || null; } return o; };
      if (r[0] === 200 && method === 'GET' && r[1]) { if (Array.isArray(r[1].resources)) r[1].resources = r[1].resources.map(det); else if (r[1].id) det(r[1]); }
      return r;
    }
    // the rest: AI API v2 of the console (scenarios, configurations, deployments, chat completions, serving)
    return AIC.legacy ? AIC.legacy(method, full, rg || 'default', body) : err(404, `No handler for ${method} ${p}`);
  };

  /* ---------- document grounding: pipelines, vector API, retrieval ---------- */
  const gOk = rg => (ai().rgs.find(r => r.id === rg) || {}).grounding;
  const repos = rg => ai().repos.filter(r => r.rg === rg);
  const vchunks = r => (r.vdocs || []).flatMap(d => d.chunks.map(c => ({ d, c })));
  function grounding(method, s, rg, body, q) {
    if (!gOk(rg)) return err(400, `Document grounding is not enabled for resource group ${rg}. Create the resource group with the label ext.ai.sap.com/document-grounding: true.`);
    /* pipelines */
    if (s[0] === 'pipelines') {
      const pl = () => repos(rg).filter(r => r.pid && !r.vector);
      const out = r => ({ id: r.pid, type: r.store, configuration: { destination: r.secret, ...(r.store === 'MSSharePoint' ? { sharePoint: { site: { name: r.site || '', includePaths: r.paths || [] } } } : {}) }, metadata: { destination: '' } });
      if (!s[1] && method === 'GET') return [200, { count: pl().length, resources: pl().map(out) }];
      if (!s[1] && method === 'POST') {
        const type = body.type; const dest = (body.configuration || {}).destination;
        if (!(LP.gr || { TYPES: [] }).TYPES.includes(type)) return err(400, `type must be one of ${(LP.gr || { TYPES: [] }).TYPES.join(', ')}`);
        const sec = ai().genericSecrets.find(x => x.name === dest && x.rg === rg); if (!sec) return err(400, `Generic secret ${dest} not found in resource group ${rg}`);
        if (!sec.grounding) return err(400, `Generic secret ${dest} has no label ext.ai.sap.com/document-grounding: true`);
        const pid = guid(); const sp = ((body.configuration || {}).sharePoint || {}).site || {};
        const r = { id: guid(), pid, name: `pipeline-${pid}-collection`, store: type, secret: dest, embed: LP.gr.EMBED, meta: false, site: sp.name || '', paths: sp.includePaths || [], metaKV: [], status: 'NEW', docs: [], dst: {}, syncs: [], rg, created: nowIso(), lastSync: null };
        ai().repos.push(r); save(); LP.gr.runSync(r, LP.gr.SETS[type].slice(), true);
        return [201, { pipelineId: pid }];
      }
      const r = pl().find(x => x.pid === s[1]); if (!r) return err(404, `Pipeline ${s[1]} not found`);
      if (s[2] === 'status') return [200, { lastStarted: (r.syncs.at(-1) || {}).start || r.created, status: r.status === 'NEW' ? 'NEW' : r.status }];
      if (s[2] === 'executions') return [200, { count: r.syncs.length, resources: r.syncs.map(x => ({ id: x.id, status: x.status, createdAt: x.start, modifiedAt: x.end })) }];
      if (method === 'GET') return [200, out(r)];
      if (method === 'DELETE') { ai().repos = ai().repos.filter(x => x !== r); save(); return [204, '']; }
    }
    /* vector API: collections, documents, search */
    if (s[0] === 'vector') {
      const cols = () => repos(rg).filter(r => r.vector);
      const cOut = r => ({ id: r.id, title: r.title, embeddingConfig: { modelName: r.embedModel }, metadata: r.colMeta || [] });
      if (s[1] === 'search' && method === 'POST') {
        const query = String(body.query || ''); if (!query) return err(400, 'query is required');
        return [200, { results: (body.filters || []).map(f => {
          const ids = f.collectionIds || []; const use = cols().filter(r => ids.includes('*') || ids.includes(r.id));
          const max = (f.configuration || {}).maxChunkCount || 5;
          return { filterId: f.id, results: use.map(r => { const hits = scored(query, vchunks(r).filter(x => metaOk(x.d.metadata, f.documentMetadata) && metaOk(x.c.metadata, f.chunkMetadata))).slice(0, max);
            const docs = [...new Set(hits.map(x => x.d))].map(d => ({ id: d.id, metadata: d.metadata, chunks: hits.filter(x => x.d === d).map(x => ({ id: x.c.id, content: x.c.content, metadata: x.c.metadata })) }));
            return { id: r.id, title: r.title, metadata: r.colMeta || [], documents: docs }; }).filter(x => x.documents.length) };
        }) }];
      }
      if (s[1] !== 'collections') return err(404, 'Not found');
      if (!s[2] && method === 'GET') return [200, { count: cols().length, resources: cols().map(cOut) }];
      if (!s[2] && method === 'POST') {
        if (!body.title) return err(400, 'title is required'); const em = (body.embeddingConfig || {}).modelName || 'text-embedding-3-small';
        const r = { id: guid(), vector: true, title: body.title, name: body.title, embedModel: em, colMeta: body.metadata || [], vdocs: [], rg, created: nowIso(), status: 'FINISHED', store: 'Vector API', embed: em, docs: [], dst: {}, syncs: [], secret: '', paths: [], metaKV: (body.metadata || []).map(m => ({ key: m.key, values: m.value })), lastSync: nowIso() };
        ai().repos.push(r); save();
        return [202, '', { location: `/v2/lm/document-grounding/vector/collections/${r.id}/creationStatus` }];
      }
      const r = cols().find(x => x.id === s[2]); if (!r) return err(404, `Collection ${s[2]} not found`);
      if (s[3] === 'creationStatus') return [200, { status: 'CREATED', id: r.id }];
      if (s[3] === 'deletionStatus') return [200, { status: 'DELETED', id: r.id }];
      if (!s[3] && method === 'GET') return [200, cOut(r)];
      if (!s[3] && method === 'DELETE') { ai().repos = ai().repos.filter(x => x !== r); save(); return [202, '', { location: `/v2/lm/document-grounding/vector/collections/${r.id}/deletionStatus` }]; }
      if (s[3] === 'documents') {
        const mkDoc = d => ({ id: d.id || guid(), metadata: d.metadata || [], chunks: (d.chunks || []).map(c => ({ id: guid(), content: String(c.content || ''), metadata: c.metadata || [] })) });
        if (!s[4] && method === 'GET') return [200, { count: r.vdocs.length, resources: r.vdocs.map(d => ({ id: d.id, metadata: d.metadata })) }];
        if (!s[4] && (method === 'POST' || method === 'PATCH')) {
          const ds = body.documents || []; if (!ds.length) return err(400, 'documents is required');
          if (ds.some(d => !(d.chunks || []).length)) return err(400, 'Every document needs at least one chunk');
          const made = ds.map(d => { const old = d.id && r.vdocs.find(x => x.id === d.id); if (old && method === 'PATCH') { Object.assign(old, mkDoc(d), { id: old.id }); return old; } const n = mkDoc(d); r.vdocs.push(n); return n; });
          r.docs = r.vdocs.map(d => ((d.metadata || []).find(m => m.key === 'url' || m.key === 'title') || { value: [d.id] }).value[0]); r.lastSync = nowIso(); save();
          return [method === 'POST' ? 201 : 200, { documents: made.map(d => ({ id: d.id })) }];
        }
        const d = r.vdocs.find(x => x.id === s[4]); if (!d) return err(404, `Document ${s[4]} not found`);
        if (method === 'GET') return [200, d];
        if (method === 'DELETE') { r.vdocs = r.vdocs.filter(x => x !== d); save(); return [204, '']; }
      }
    }
    /* retrieval: data repositories (pipelines and vector collections) and search across them */
    if (s[0] === 'retrieval') {
      const all = repos(rg).filter(r => r.vector || r.pid); const rOut = r => ({ id: r.id, title: r.vector ? r.title : r.name, metadata: r.vector ? (r.colMeta || []) : [{ key: 'pipeline', value: [r.pid] }, { key: 'type', value: [r.store] }], type: 'vector' });
      if (s[1] === 'dataRepositories' && !s[2]) return [200, { count: all.length, resources: all.map(rOut) }];
      if (s[1] === 'dataRepositories') { const r = all.find(x => x.id === s[2]); return r ? [200, rOut(r)] : err(404, `Data repository ${s[2]} not found`); }
      if (s[1] === 'search' && method === 'POST') {
        const query = String(body.query || ''); if (!query) return err(400, 'query is required');
        return [200, { results: (body.filters || []).map(f => { const ids = f.dataRepositories || ['*']; const use = all.filter(r => ids.includes('*') || ids.includes(r.id)); const max = (f.searchConfiguration || {}).maxChunkCount || 5;
          return { filterId: f.id, results: use.map(r => { const hits = chunksOf(r, query).slice(0, max); return { dataRepository: Object.assign(rOut(r), { documents: [...new Set(hits.map(x => x.doc))].map(doc => ({ id: doc, metadata: [{ key: 'title', value: [doc] }], chunks: hits.filter(x => x.doc === doc).map(x => ({ id: x.id, content: x.text, metadata: [] })) })) }) }; }).filter(x => x.dataRepository.documents.length) }; }) }];
      }
    }
    return err(404, `No handler for ${method} /v2/lm/document-grounding/${s.join('/')}`);
  }
  const words = t => String(t || '').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length > 2);
  const stem = w => w.replace(/(ies|es|s)$/, '');
  function scored(query, list) { const qw = words(query).map(stem); return list.map(x => Object.assign({ score: qw.reduce((n, w) => n + (words(x.c.content).map(stem).includes(w) ? 1 : 0), 0) }, x)).filter(x => x.score > 0).sort((a, b) => b.score - a.score); }
  const metaOk = (meta, want) => (want || []).every(w => { const m = (meta || []).find(x => x.key === w.key); if (!m) return (w.selectMode || []).includes('ignoreIfKeyAbsent'); return (w.value || []).some(v => (m.value || []).includes(v)); });
  // chunks of one data repository for a query: pipeline repositories use the Launchpad practice documents, collections their own chunks
  function chunksOf(r, query) {
    if (r.vector) return scored(query, vchunks(r)).map(x => ({ score: x.score, id: x.c.id, doc: ((x.d.metadata || []).find(m => m.key === 'url' || m.key === 'title') || { value: [x.d.id] }).value[0], text: x.c.content, repo: r }));
    return (O().retrieve ? O().retrieve(query, [r], false, 50) : []).map(x => ({ score: x.score, id: x.id, doc: x.doc, text: x.text, repo: r }));
  }
  AIC.chunksOf = chunksOf;

  /* ---------- orchestration: v1 (orchestration_config.module_configurations, input_params) and v2 (config.modules, placeholder_values) ---------- */
  function norm(body, v) {
    if (v === 1) {
      const mc = ((body.orchestration_config || {}).module_configurations) || {}; const t = mc.templating_module_config || {}; const l = mc.llm_module_config || {}; const g = mc.grounding_module_config; const mk = mc.masking_module_config; const f = mc.filtering_module_config;
      return { tmpl: t.template || [], defaults: t.defaults || {}, rf: t.response_format, tools: t.tools || [], model: l.model_name, params: l.model_params || {}, version: l.model_version,
        g: g && { filters: (g.config || {}).filters || [], input: (g.config || {}).input_params || [], output: (g.config || {}).output_param }, mask: mk, filt: f, vals: body.input_params || {}, hist: body.messages_history || [], tr: { in: (mc.input_translation_module_config || {}).config, out: (mc.output_translation_module_config || {}).config } };
    }
    const m = ((body.config || {}).modules) || {}; const pt = m.prompt_templating || {}; const pr = pt.prompt || {}; const g = m.grounding;
    return { tmpl: pr.template || [], defaults: pr.defaults || {}, rf: pr.response_format, tools: pr.tools || [], model: (pt.model || {}).name, params: (pt.model || {}).params || {}, version: (pt.model || {}).version,
      g: g && { filters: (g.config || {}).filters || [], input: ((g.config || {}).placeholders || {}).input || [], output: ((g.config || {}).placeholders || {}).output }, mask: m.masking, filt: m.filtering, vals: body.placeholder_values || {}, hist: body.messages_history || [], tr: { in: ((m.translation || {}).input || {}).config, out: ((m.translation || {}).output || {}).config } };
  }
  // prompts that carry retrieved context (RAG): answer from that context, as bas-cap.js does
  AIC.rag = (user, sys) => {
    if (typeof HSQL_ragAnswer === 'undefined' || !HSQL_ragAnswer) return null;
    const cq = /(?:^|\n)\s*context\s*:\s*([\s\S]*?)\s*(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]+)$/i.exec(user) || ((m => m ? [m[0], m[2], m[1]] : null)(/(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]*?)\s*context\s*:\s*([\s\S]+)$/i.exec(user)));
    if (!cq) return null;
    let ctx = cq[1].trim();
    // ' '.join(str(rows)) in SAP's HANA tutorial spaces out every character: join them again
    const tk = ctx.split(/\s+/); if (tk.length > 20 && tk.filter(t => t.length === 1).length > tk.length * .9) ctx = ctx.split(/ {3}/).map(w => w.replace(/ /g, '')).join(' ');
    ctx = ctx.replace(/[\[\]()]/g, ' ').replace(/(^|[\s,])\d+,\s*['"]/g, '$1').replace(/['"]\s*(,|$)/g, ' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    const n = (/(\w+)\s+sentences?/i.exec(sys) || [])[0] || 'two sentences';
    let text = HSQL_ragAnswer(`Answer in ${n}. context: ${ctx} question: ${cq[2].trim().split('\n')[0]}`) || '';
    if (/does not contain information|context is empty/.test(text) && /don.?t know|do not know|cannot answer/i.test(sys)) text = "I don't know. The documents I was given don't contain information about this.";
    return text || null;
  };
  const content = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : String(c || '');
  AIC.orchestrate = (body, rg, v) => {
    const o = O(); const n = norm(body, v); const rid = guid(); const inter = {};
    const fail = (code, loc, msg) => [code, v === 1 ? { request_id: rid, code, message: `${loc}: ${msg}`, location: loc, module_results: inter } : { error: { request_id: rid, code, message: msg, location: loc, intermediate_results: inter } }];
    if (!n.tmpl.length) return fail(400, 'Prompt Templating', 'The template is empty: add at least one message.');
    const mod = MODELS.find(x => x.id === n.model || x.key === n.model || (x.key || '').startsWith(n.model + '@'));
    if (!n.model) return fail(400, 'LLM Module', 'The model name is missing.');
    if (!mod && !/^gpt-35-turbo|^gpt-4/.test(n.model)) return fail(400, 'LLM Module', `Model ${n.model} is not available in the generative AI hub.`);
    const vals = Object.assign({}, n.defaults, n.vals);
    // grounding
    let chunks = [];
    if (n.g) {
      if (!gOk(rg)) return fail(400, 'Grounding Module', `Document grounding is not enabled for resource group ${rg}.`);
      const qtext = n.g.input.map(k => vals[k] ?? '').join(' ');
      if (n.g.input.some(k => vals[k] == null)) return fail(400, 'Grounding Module', `Missing value for grounding input ${n.g.input.find(k => vals[k] == null)}`);
      n.g.filters.forEach(f => { const ids = f.data_repositories || f.dataRepositories || ['*']; const all = repos(rg).filter(r => r.vector || r.pid || (r.docs || []).length); const use = all.filter(r => ids.includes('*') || ids.includes(r.id));
        const max = (f.search_config || f.searchConfig || {}).max_chunk_count || (f.search_config || {}).maxChunkCount || 5; chunks = chunks.concat(use.flatMap(r => chunksOf(r, qtext)).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, max)); });
      vals[n.g.output] = chunks.map(c => c.text).join('\n');
      inter.grounding = { message: 'grounding result', data: { grounding_query: 'grounding call', grounding_result: vals[n.g.output] } };
    }
    const miss = o.vars ? o.vars(J(n.tmpl)).filter(k => vals[k] == null) : [];
    if (miss.length) return fail(400, 'Prompt Templating', `Missing value for the template variable(s): ${miss.join(', ')}`);
    let msgs = n.hist.map(m => ({ role: m.role, content: content(m.content) })).concat(n.tmpl.map(m => ({ role: m.role, content: o.fill(content(m.content), vals) })));
    inter.templating = msgs.map(m => ({ role: m.role, content: m.content }));
    // input translation (SAP Document Translation): to English before the model
    const tin = n.tr && n.tr.in; const tout = n.tr && n.tr.out;
    if (tin && tin.target_language) { const src = tin.source_language || (o.detect ? o.detect(msgs.filter(m => m.role === 'user').map(m => m.content).join(' ')) : 'auto');
      if (/^en/i.test(tin.target_language) && o.toEnglish) msgs = msgs.map(m => ({ role: m.role, content: o.toEnglish(m.content, src) }));
      inter.input_translation = { message: `Input to LLM is translated successfully from ${src} to ${tin.target_language}.`, data: { source_language: src, target_language: tin.target_language } }; }
    // masking
    let mst = null;
    const mp = n.mask && (n.mask.masking_providers || n.mask.providers || [])[0];
    if (mp) { const cfg = { types: (mp.entities || []).map(e => e.type), method: mp.method || 'anonymization', allow: (mp.allowlist || []) }; mst = { n: {}, map: [] }; const hits = {};
      msgs = msgs.map(m => { const r = o.mask(m.content, cfg, mst); Object.entries(r.hits).forEach(([k, x]) => { hits[k] = (hits[k] || 0) + x; }); return { role: m.role, content: r.text }; });
      inter.input_masking = { message: 'Input to LLM is masked successfully.', data: { masked_template: J(msgs), entities_masked: hits } }; mst.method = cfg.method; }
    // input filtering
    const fcfg = dir => { const fl = ((n.filt || {})[dir] || {}).filters || []; const az = fl.find(x => x.type === 'azure_content_safety'); const lg = fl.find(x => x.type === 'llama_guard_3_8b');
      return fl.length ? { azSel: az ? Object.keys(az.config || {}).filter(k => ['hate', 'self_harm', 'sexual', 'violence'].includes(k)) : [], az: az ? az.config || {} : {}, extra: !!(az && (az.config || {}).prompt_shield), lg: lg ? Object.keys(lg.config || {}).filter(k => (lg.config || {})[k]) : [] } : null; };
    const fi = fcfg('input');
    if (fi) { const r = o.filter(msgs.map(m => m.content).join('\n'), fi, 'input'); if (r.blocked) { inter.input_filtering = { message: 'Prompt filtered due to safety violations. Please modify the prompt and try again.', data: { [r.blocked.by]: r.blocked.cats } }; return fail(400, 'Filtering Module - Input Filter', 'Prompt filtered due to safety violations. Please modify the prompt and try again.'); }
      inter.input_filtering = { message: 'Input filter passed successfully.', data: { azure_content_safety: r.az } }; }
    // the model
    const sys = msgs.filter(m => m.role === 'system').map(m => m.content).join('\n'); let li = -1; msgs.forEach((m, i) => { if (m.role === 'user') li = i; });
    const prompt = li >= 0 ? msgs[li].content : ''; const history = msgs.filter((m, i) => i !== li && m.role !== 'system');
    let text; const calls = n.tools.length && prompt && FakeLLM.toolCalls ? FakeLLM.toolCalls(prompt, n.tools) : null;
    if (!calls) {
      if (n.rf && n.rf.type === 'json_schema' && FakeLLM.fromSchema) text = J(FakeLLM.fromSchema(n.rf.json_schema.schema, prompt + '\n' + sys));
      else if (n.g && chunks.length && o.vars(J(n.tmpl)).includes(n.g.output)) { const c = chunks[0]; text = `According to the provided context, ${c.text.replace(/^Section [\d.]+(?: [A-Za-z ]+)?:\s*/, '')}${chunks.length > 1 ? `\n\nRelated: ${chunks[1].text}` : ''}`; }
      else if (n.g && !chunks.length) text = 'The provided context does not contain information about this request.';
      else text = AIC.rag(prompt, sys) || FakeLLM.reply(prompt, { model: (mod || {}).key || n.model, system: sys, history }).text;
    }
    const cap = n.params.max_tokens ?? n.params.max_completion_tokens; let finish = calls ? 'tool_calls' : 'stop';
    if (text && cap != null && cap < Math.round(text.length / 4)) { text = text.slice(0, Math.max(4, cap * 4)); finish = 'length'; }
    const fo = fcfg('output');
    if (fo && text) { const r = o.filter(text, fo, 'output'); if (r.blocked) { text = ''; finish = 'content_filter'; inter.output_filtering = { message: 'Content filtered due to safety violations.', data: { choices: [{ index: 0, [r.blocked.by]: r.blocked.cats }] } }; } else inter.output_filtering = { message: 'Output filter passed successfully.', data: { choices: [{ index: 0, azure_content_safety: r.az }] } }; }
    if (mst && mst.method === 'pseudonymization' && text) text = o.unmask(text, mst);
    if (tout && tout.target_language && text && o.translateOut) { const r = o.translateOut(text, tout.target_language); text = r.text; inter.output_translation = { message: r.ok ? `Output of LLM is translated successfully to ${tout.target_language}.` : `Output kept in its language: no ${tout.target_language} translation for this text in the practice tenant.` }; }
    const msg = calls ? { role: 'assistant', content: '', tool_calls: calls.map(c => Object.assign({ id: `call_${uid()}${uid()}`.slice(0, 29), type: 'function' }, c)) } : { role: 'assistant', content: text };
    const ptoks = Math.max(1, Math.round(J(msgs).length / 4)); const ctoks = Math.max(1, Math.round((text || '').length / 4));
    const llm = { id: `chatcmpl-${uid()}${uid()}`, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: mod ? mod.id : n.model, system_fingerprint: 'fp_' + uid(), choices: [{ index: 0, message: msg, finish_reason: finish }], usage: { completion_tokens: ctoks, prompt_tokens: ptoks, total_tokens: ptoks + ctoks } };
    inter.llm = llm;
    if (window.PR) PR.emit('orch-api', { via: AIC._via || 'api', vars: Object.keys(n.vals || {}), method: mp ? mp.method : '', translation: !!((body.config && body.config.modules && body.config.modules.translation) || ((body.orchestration_config || {}).module_configurations || {}).input_translation_module_config), v, rg, model: n.model, grounding: !!n.g, masking: !!mp, filtering: !!(fi || fo), text: J(n.tmpl).slice(0, 2000), ok: true });
    return v === 1 ? [200, { request_id: rid, module_results: inter, orchestration_result: llm }] : [200, { request_id: rid, intermediate_results: inter, final_result: llm }];
  };
})();
