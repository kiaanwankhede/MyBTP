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
  // who may ask for a token: the service keys, and the apps with their bindings
  AIC.clients = () => AIC.keys().concat((S.subaccounts || []).flatMap(sa => (sa.insts || []).filter(i => i.svc === 'aicore').flatMap(i => (i.bindings || []).filter(b => b.cred).map(b => ({ sa, inst: i, key: b, j: b.cred })))));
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
  // the sample data of SAP AI Launchpad (repositories, secrets, registries) is added on first use; a service may come before the first visit
  const seeded = () => { if (window.LP && LP.ensure && S.ai) { try { LP.ensure(); } catch (e) { /* launchpad state not ready */ } } };
  AIC.request = (req) => {
    const t0 = performance.now(); const method = String(req.method || 'GET').toUpperCase(); const headers = req.headers || {};
    const done = (status, body, extraH) => ({ status, body, headers: Object.assign({ 'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json', 'x-request-id': uid() + uid() }, extraH || {}), ms: Math.round(performance.now() - t0 + 40 + Math.random() * 120) });
    seeded();
    if (window.LP && LP.gr && LP.gr.flush) LP.gr.flush();
    let u; try { u = new URL(req.url); } catch (e) { return { status: 0, error: `Invalid URL: ${req.url}`, headers: {}, ms: 1 }; }
    const h = u.host.toLowerCase(); const path = u.pathname.replace(/\/+$/, '') || '/';
    // other simulated hosts (Integration Suite gateway, Developer Hub tokens, practice backends); a gateway in front of a deployed app answers with a promise
    const fin = r => { r.ms = r.ms || Math.round(performance.now() - t0 + 40); r.headers = Object.assign({ 'content-type': typeof r.body === 'string' ? 'text/plain; charset=utf-8' : 'application/json' }, r.headers || {}); return r; };
    for (const f of (AIC.ext || [])) { const r = f(Object.assign({}, req, { method, headers }), u); if (r) return typeof r.then === 'function' ? r.then(fin) : fin(r); }
    // token endpoint of a service key
    if (/\/oauth\/token$/.test(path)) {
      const ks = AIC.clients().filter(k => host(k.j.url) === h);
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
    let body = req.body; if (typeof body === 'string' && body.trim() && !/\/lm\/dataset\/files\/|\/(?:promptTemplates|orchestrationConfigs)\/import$/.test(path)) { try { body = JSON.parse(body); } catch (e) { return done(400, { error: { code: '400', message: 'Request body is not valid JSON' } }); } }
    AIC._via = req.via || 'api'; AIC._scoped = /^true$/i.test(hget(headers, 'ai-resource-group-scope')); // the prompt registry (aic-registry.js) asks for it
    const pe = AIC.obs && AIC.obs.pre(path, headers, rg || 'default'); // inference observability headers
    AIC._raw = typeof req.body === 'string' ? req.body : null; // rpt.js needs the text: JSON.parse cannot tell 476100.0 from 476100
    let [st, js, xh] = pe || AIC.core(method, path + (u.search || ''), rg, body || {}); AIC._scoped = false;
    if (!pe && AIC.obs) [st, js, xh] = AIC.obs.after(path, headers, rg || 'default', body, st, js, xh);
    if (window.PR) PR.emit('aicore-api', { m: method, p: path, rg, st, body: (typeof req.body === 'string' ? req.body : J(req.body || '')).slice(0, 2000), via: req.via || 'api' });
    return done(st, js, xh);
  };

  /* ---------- AI API, document grounding, orchestration ---------- */
  const err = (code, message, extra) => [code, Object.assign({ error: { code: String(code), message } }, extra || {})];
  const NEED_RG = p => !p.startsWith('/v2/admin/resourceGroups') && !p.startsWith('/v2/lm/scenarios/foundation-models/models') && !/^\/v2\/admin\/secrets/.test(p);
  // the answer of a model in the chat format of OpenAI. route = the way it was asked: chat, or a provider's own format (aic-direct.js)
  // what a model writes when it calls tools: the names and the arguments count as output tokens
  const callText = calls => (calls && calls.length ? J(calls.map(c => c.function)) : '');
  // response_format: json_schema gives the values of the schema, json_object any JSON object. `from` is the text that the values come from
  AIC.asJson = (rf, text, from, sys) => {
    if (!rf || !/^json_/.test(rf.type || '') || !FakeLLM.fromSchema) return text; if (rf.type === 'json_schema') return J(FakeLLM.fromSchema((rf.json_schema || {}).schema || {}, from, sys));
    const bare = String(text).trim().replace(/^```\w*\n?|\n?```$/g, ''); try { if (typeof JSON.parse(bare) === 'object') return bare; } catch (e) { /* plain text: put it into an object */ } return J({ answer: text });
  };
  // the text up to the first stop sequence: { text, hit }
  AIC.stopAt = (text, stop) => { const l = [].concat(stop || []).map(s => ({ s, i: String(text).indexOf(s) })).filter(x => x.s && x.i >= 0).sort((a, b) => a.i - b.i)[0]; return l ? { text: String(text).slice(0, l.i), hit: l.s } : { text, hit: null }; };
  // stream: true gives the answer in pieces, as server-sent events
  AIC.chunks = (js, options) => {
    const c = js.choices[0]; const base = { id: js.id, object: 'chat.completion.chunk', created: js.created, model: js.model }; const ev = (delta, end) => Object.assign({}, base, { choices: [{ index: 0, delta, finish_reason: end || null }] });
    const l = [ev({ role: 'assistant', content: c.message.content ? '' : null })]; (c.message.tool_calls || []).forEach((t, index) => l.push(ev({ tool_calls: [{ index, id: t.id, type: 'function', function: { name: t.function.name, arguments: '' } }] }), ev({ tool_calls: [{ index, function: { arguments: t.function.arguments } }] })));
    (String(c.message.content || '').match(/\s*\S+|\s+$/g) || []).forEach(content => l.push(ev({ content }))); l.push(ev({}, c.finish_reason)); if ((options || {}).include_usage) l.push(Object.assign({}, base, { choices: [], usage: js.usage }));
    return l.map(x => `data: ${J(x)}\n\n`).join('') + 'data: [DONE]\n\n';
  };
  // a parameter that the model refuses, in the form of OpenAI's error object
  AIC.badParam = no => ({ message: no.message, type: 'invalid_request_error', param: no.param, code: /^Unsupported value/.test(no.message) ? 'unsupported_value' : /^Unsupported parameter/.test(no.message) ? 'unsupported_parameter' : null });
  const ctext = m => typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(x => x.text || '').join(' ') : '';
  // a program may send its question once more behind the results of the tools (the template of an orchestration call does that): this is
  // no new question. The messages up to the last result of a tool, or all
  const upToTools = (msgs, text) => {
    const at = msgs.map(m => m.role).lastIndexOf('tool'); const li = msgs.map(m => m.role).lastIndexOf('user'); if (at < 0 || li < at || msgs.slice(at + 1).some(m => m.role === 'assistant')) return msgs;
    const asked = msgs.slice(0, at).filter(m => m.role === 'user').pop(); return asked && text(asked).trim() === text(msgs[li]).trim() ? msgs.slice(0, at + 1) : msgs;
  };
  AIC.chat = (mname, body, rg, route) => {
    const msgs = upToTools(body.messages || [], ctext); if (!msgs.length) return err(400, "'messages' is a required property");
    const mdl = model(mname); const no = ModelParams.error(mdl, body, true); if (no) return [400, { error: AIC.badParam(no) }];
    const sys = msgs.filter(m => m.role === 'system').map(ctext).join('\n'); const last = msgs[msgs.length - 1]; const userQ = msgs.filter(m => m.role === 'user').map(ctext).pop() || '';
    let message; let finish = 'stop';
    const choice = body.tool_choice; const all = body.tools || []; const named = choice && (choice.function || {}).name; const one = named && all.find(t => (t.function || {}).name === named); // tool_choice: auto, none, required or one function
    if (named && !one) return [400, { error: { message: `Invalid value for 'tool_choice': the function '${named}' is not in 'tools'.`, type: 'invalid_request_error', param: 'tool_choice', code: null } }];
    if (choice === 'required' && !all.length) return [400, { error: { message: "Invalid value for 'tool_choice': 'tool_choice' is only allowed when 'tools' are specified.", type: 'invalid_request_error', param: 'tool_choice', code: null } }];
    const tools = choice === 'none' ? [] : one ? [one] : all; const plan = tools.length ? FakeLLM.agent.turn(msgs.map(m => Object.assign({}, m, { content: ctext(m) })), tools, { parallel: one ? false : body.parallel_tool_calls }) : null; // tools of a data service: planned over several turns
    if (plan && (plan.calls || !(one || choice === 'required') || last.role !== 'user')) { message = Object.assign({ role: 'assistant', content: plan.calls ? null : plan.text }, plan.calls ? { tool_calls: plan.calls } : {}); if (plan.calls) finish = 'tool_calls'; }
    if (!message && tools.length && last.role === 'user' && FakeLLM.toolCalls) { const calls = FakeLLM.toolCalls(userQ, tools); if (calls) { message = { role: 'assistant', content: null, tool_calls: calls }; finish = 'tool_calls'; } }
    if (!message && (one || choice === 'required') && last.role === 'user') { const f = (one || tools[0]).function; message = { role: 'assistant', content: null, tool_calls: [{ id: `call_${uid()}${uid()}`.slice(0, 29), type: 'function', function: { name: f.name, arguments: J(FakeLLM.fromSchema(f.parameters || { type: 'object', properties: {} }, userQ, sys)) } }] }; finish = 'tool_calls'; }
    if (one && finish === 'tool_calls') finish = 'stop'; // a call that the request asked for by name ends with stop
    if (!message && last.role === 'tool') {
      // tool results so far; a tool that was not called yet and fits the question is called next with the results as input (an agent loop)
      const names = {}; msgs.forEach(m => (m.tool_calls || []).forEach(c => { names[c.id] = (c.function || {}).name; }));
      const done = msgs.filter(m => m.role === 'tool').map(m => ({ n: names[m.tool_call_id] || m.name || 'tool', r: ctext(m) }));
      const left = tools.filter(t => !done.some(d => d.n === (t.function || {}).name));
      const next = left.length && FakeLLM.toolCalls ? FakeLLM.toolCalls(done.map(d => d.r).join(' ') + ' ' + userQ, left, { ask: userQ, done: tools.map(t => t.function || {}).filter(f => done.some(d => d.n === f.name)) }) : null;
      if (next) { message = { role: 'assistant', content: null, tool_calls: next }; finish = 'tool_calls'; }
      else message = { role: 'assistant', content: (window.TABAI && TABAI.report && TABAI.report(done, userQ, sys)) || (FakeLLM.toolAnswer && FakeLLM.toolAnswer(userQ, done)) || `Here is what I found for "${userQ.slice(0, 120)}":\n\n${done.map(d => `- ${d.n}: ${d.r.slice(0, 600)}`).join('\n')}` };
    }
    // pictures, sound and video of the last question; a follow-up question is about the ones that came before
    const seenIn = m => (FakeLLM.mediaParts ? FakeLLM.mediaParts(m.content) : []); const asks = msgs.filter(m => m.role === 'user'); const media = asks.length ? (l => (l.length ? l : asks.flatMap(seenIn)))(seenIn(asks[asks.length - 1])) : [];
    const seen = !message && media.length ? FakeLLM.media(media, userQ, mname) : ''; if (seen) message = { role: 'assistant', content: seen };
    if (!message) { const rg0 = AIC.rag(userQ, sys, msgs.slice(0, -1)); if (rg0) message = { role: 'assistant', content: rg0 }; }
    if (!message) message = { role: 'assistant', content: FakeLLM.reply(userQ, { model: mname, system: sys, history: msgs.slice(0, -1).filter(m => m.role !== 'system') }).text };
    if (message.content) message.content = AIC.asJson(body.response_format, message.content, last.role === 'tool' ? message.content : seen ? `${seen}\n${userQ}` : userQ, sys);
    if (message.content && body.stop) message.content = AIC.stopAt(message.content, body.stop).text;
    const asked = msgs.map(ctext).join('\n'); let think = ModelParams.tokens(mdl, body, asked); if (message.content) { const r = ModelParams.limit(mdl, body, message.content, asked); message.content = r.text; think = r.think; if (r.cut) finish = 'length'; }
    const pt = Math.max(1, Math.round((J(msgs).length + (tools.length ? J(tools).length : 0)) / 4)); const ct = Math.max(think ? 0 : 1, Math.round((String(message.content || '').length + callText(message.tool_calls).length) / 4));
    if (window.PR) PR.emit('fm-chat', { rg, model: mname, tools: tools.length, toolCalls: !!message.tool_calls, media: media.map(x => FakeLLM.mediaOf(x)).map(x => (x.known ? x.known.id : x.kind)), q: userQ.slice(0, 200), route: route || 'chat', via: AIC._via || 'api' });
    // OpenAI's models keep the start of long prompts without being asked
    const usage = ModelParams.usage(pt, ct, think); if (mdl && mdl.provider === 'OpenAI') { const c = AIC._quiet ? null : AIC.promptCache(mdl, rg, AIC.cacheParts(tools, msgs)); usage.prompt_tokens_details = { audio_tokens: 0, cached_tokens: c ? Math.min(c.cached_tokens, pt) : 0 }; }
    return [200, { id: 'chatcmpl-' + uid() + uid(), object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: mname, choices: [{ index: 0, message, finish_reason: finish }], usage }];
  };
  // the lists of the AI API: filters, $search, $top and $skip
  const LISTS = /^\/v2\/(?:lm\/(?:scenarios|configurations|deployments|executions|artifacts)|admin\/\w+)$/; const FILTERS = [['scenarioId', 'scenarioId'], ['configurationId', 'configurationId'], ['executableIds', 'executableId'], ['status', 'status']];
  const partOf = (r, method, full) => {
    const [p, qs] = full.split('?'); if (method !== 'GET' || !qs || r[0] !== 200 || !r[1] || !Array.isArray(r[1].resources) || !LISTS.test(p)) return r;
    const q = new URLSearchParams(qs); let l = r[1].resources; const text = (q.get('$search') || '').toLowerCase();
    FILTERS.forEach(([k, field]) => { const want = (q.get(k) || '').split(',').map(x => x.trim()).filter(Boolean); if (want.length && l.some(x => field in x)) l = l.filter(x => want.includes(String(x[field]))); });
    if (text) l = l.filter(x => [x.id, x.name, x.description].some(v => String(v || '').toLowerCase().includes(text)));
    return [r[0], Object.assign({}, r[1], AIC.page(l, q)), ...r.slice(2)];
  };
  AIC.core = (method, full, rg, body) => partOf(core(method, full, rg, body), method, full);
  const core = (method, full, rg, body) => {
    const p = full.split('?')[0]; const q = new URLSearchParams(full.split('?')[1] || ''); const seg = p.split('/').filter(Boolean);
    if (NEED_RG(p) && !rg && !(seg[1] === 'admin')) rg = 'default';
    if (rg && NEED_RG(p) && !ai().rgs.some(r => r.id === rg)) return err(404, `Resource group ${rg} not found`);
    const inRg = l => l.filter(x => x.rg === rg);
    /* inference observability and batch consumption (aic-obs.js) */
    if (seg[1] === 'observability' && AIC.obs) return AIC.obs.api(method, seg.slice(2), rg, body, q);
    if (seg[1] === 'llm-batch-service' && AIC.batch) return AIC.batch.api(method, seg.slice(2), rg, body, q);
    /* Context Registry of tabular AI (tcr.js) */
    if (window.TCR && ((seg[1] === 'admin' && seg[2] === 'tcr') || seg[1] === 'tcr')) return TCR.api(method, seg.slice(seg[1] === 'tcr' ? 2 : 3), rg || 'default', body, q); // SAP's Bruno collection: /v2/admin/tcr, its Python code: /v2/tcr
    /* more endpoints from later files (mlops-p7.js: applications, Docker registry secrets) */
    for (const f of (AIC.coreMore || [])) { const r = f(method, p, seg, rg, body, q); if (r) return r; }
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
      // one entry per model with its versions, as in SAP Help "Supported Models"; costs are GenAI tokens per 1,000 tokens
      const low = l => (l || []).map(x => x.toLowerCase().replace(/ /g, '-')); const ids = [...new Set(MODELS.map(m => m.id))];
      const res = ids.map(id => { const vs = MODELS.filter(m => m.id === id); const m = vs[0];
        return { accessType: m.hosting || 'Remote', allowedScenarios: [...(m.llm ? [{ executableId: m.exec, scenarioId: 'foundation-models' }] : []), ...(m.orch ? [{ executableId: 'orchestration', scenarioId: 'orchestration' }] : [])], description: m.desc || '', displayName: m.label, executableId: m.exec, model: id, provider: m.provider,
          versions: vs.map((x, i) => ({ name: x.version || 'latest', isLatest: i === 0, deprecated: !!x.deprecated, retirementDate: x.retire || '', contextLength: x.ctx || 0, inputTypes: low(x.inputs || ['Text']), capabilities: low(x.caps), orchestrationCapabilities: !x.orch ? [] : x.caps.includes('Embedding') ? ['embedding'] : ['chat'], cost: [{ inputCost: String(x.inCost) }, { outputCost: String(x.outCost) }], streamingSupported: !!x.stream,
            metadata: [...(x.helm != null ? [{ meanWinRate: String(x.helm) }] : []), ...(x.arena != null ? [{ chatBotArenaScore: String(x.arena) }] : []), ...(x.air != null ? [{ airBenchRefusalRate: String(x.air) }] : [])] })) }; });
      return [200, { count: res.length, resources: res }];
    }
    /* document grounding */
    if (seg[2] === 'document-grounding') return grounding(method, seg.slice(3), rg, body, q);
    /* orchestration on an inference URL */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && /\/(v2\/)?completion$/.test(p)) {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return err(404, 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.');
      if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`);
      const c = ai().configs.find(x => x.id === d.config) || {}; if (c.scenario !== 'orchestration') return err(404, 'This is not an orchestration deployment');
      const v = /\/v2\/completion$/.test(p) ? 2 : 1; const st = AIC.streamOf(body || {}, v); if (st.error) { const e = { request_id: guid(), code: 400, message: st.error, location: 'Request Body' }; return [400, v === 1 ? e : { error: e }]; }
      const r = AIC.orchestrate(body, rg, v, d); return st.on && r[0] === 200 ? [200, AIC.orchEvents(r[1], st.options, st.params), Object.assign({}, r[2], { 'content-type': 'text/event-stream' })] : r;
    }
    if (seg[1] === 'inference' && seg[2] === 'deployments' && /\/v2\/embeddings$/.test(p)) {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return err(404, 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.'); if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`);
      const c = ai().configs.find(x => x.id === d.config) || {}; if (c.scenario !== 'orchestration') return err(404, 'This is not an orchestration deployment'); return AIC.embeddings(body, rg);
    }
    /* foundation-model deployments: chat completions (with tool calling) and embeddings */
    /* your own Ollama server (serving template ollama): SAP's nginx routes in front of Ollama */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && window.OLLAMA) { const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); const c = d && ai().configs.find(x => x.id === d.config);
      if (c && (c.executable === 'ollama' || c.scenario === 'ollama')) { if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`); return OLLAMA.route(d, method, '/' + seg.slice(4).join('/'), body); } }
    /* Tabular AI: tabular-orchestration deployments and Prior Labs TabPFN (tab-ai.js) */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && window.TABAI) { const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); const c = d && ai().configs.find(x => x.id === d.config);
      if (TABAI.isTab(c)) { if (d.status !== 'RUNNING') return err(404, `Deployment ${d.id} is ${d.status}, not RUNNING`); return TABAI.route(d, c, method, '/' + seg.slice(4).join('/'), body); } }
    /* SAP RPT (executable aicore-sap): /predict and /predict_parquet (rpt.js) */
    if (seg[1] === 'inference' && seg[2] === 'deployments' && window.RPT) { const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); const c = d && ai().configs.find(x => x.id === d.config);
      if (c && /^sap-rpt/.test((c.params || {}).modelName || '')) { if (d.status !== 'RUNNING') return err(404, `Deployment ${d.id} is ${d.status}, not RUNNING`); return RPT.route(d, c, method, '/' + seg.slice(4).join('/'), body, AIC._raw); } }
    if (seg[1] === 'inference' && seg[2] === 'deployments' && AIC.infer) { const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); const c = d && ai().configs.find(x => x.id === d.config);
      for (const f of AIC.infer) { const r = d && c && f(d, c, method, '/' + seg.slice(4).join('/'), body); if (r) return r; } }
    if (seg[1] === 'inference' && seg[2] === 'deployments' && /\/(chat\/completions|embeddings)$/.test(p)) {
      const d = ai().deployments.find(x => x.id === seg[3] && x.rg === rg); if (!d) return err(404, 'No deployment with this ID in this resource group. Check the AI-Resource-Group header.');
      if (d.status !== 'RUNNING') return err(503, `Deployment is ${d.status}, not RUNNING`);
      const c = ai().configs.find(x => x.id === d.config) || {}; if (c.scenario !== 'foundation-models') return err(404, c.scenario === 'orchestration' ? 'Use /v2/completion on an orchestration deployment' : 'Not a foundation-models deployment');
      const mname = (c.params || {}).modelName || ''; const isEmb = /embed/i.test(mname);
      if (/\/embeddings$/.test(p)) {
        if (!isEmb) return err(400, `The model ${mname} does not support embeddings`);
        const inp = (Array.isArray(body.input) ? body.input : [body.input]).map(t => (t == null ? '' : String(t))); if (!inp.length || inp.some(t => !t)) return err(400, "'input' must be a non-empty string or array of strings");
        const no = badDims(mname, body.dimensions); if (no) return err(400, no); const data = vectors(inp, mname, 'document', body).map((embedding, index) => ({ object: 'embedding', index, embedding })); const tk = tokensOf(inp);
        return [200, { object: 'list', data, model: mname, usage: { prompt_tokens: tk, total_tokens: tk } }];
      }
      if (isEmb) return err(400, `The model ${mname} is an embedding model: use /embeddings`);
      // Claude, Nova and Titan run on AWS Bedrock and keep Bedrock's routes, Gemini keeps the ones of Vertex AI
      if (c.executable === 'aws-bedrock') return err(404, `The deployment serves ${mname} on AWS Bedrock, which has no route ${p.split('/').slice(5).join('/')}. Use /invoke or /converse, or call the model through orchestration.`);
      if (c.executable === 'gcp-vertexai') return err(404, `The deployment serves ${mname} on Google Vertex AI, which has no route ${p.split('/').slice(5).join('/')}. Use /models/${mname}:generateContent, or call the model through orchestration.`);
      const r = AIC.chat(mname, body, rg); return body.stream && r[0] === 200 ? [200, AIC.chunks(r[1], body.stream_options), { 'content-type': 'text/event-stream' }] : r;
    }
    /* git repositories and object store secrets (tenant level) */
    if (p === '/v2/admin/repositories') {
      if (method === 'GET') return [200, { count: ai().gitRepos.length, resources: ai().gitRepos.map(r => ({ name: r.name, url: r.url, status: r.status || 'COMPLETED' })) }];
      if (method === 'POST') { if (!body.name || !body.url) return err(400, 'name, url, username and password are required'); if (ai().gitRepos.some(r => r.name === body.name)) return err(409, `Repository ${body.name} already exists`); ai().gitRepos.push({ name: body.name, url: body.url, user: body.username || '', status: 'COMPLETED', created: nowIso() }); save(); return [200, { id: body.name, message: 'Repository has been on-boarded.' }]; }
    }
    if (seg[1] === 'admin' && seg[2] === 'repositories' && seg[3]) {
      const r = ai().gitRepos.find(x => x.name === seg[3]); if (!r) return err(404, `Repository ${seg[3]} not found`);
      if (method === 'GET') return [200, { name: r.name, url: r.url, status: r.status || 'COMPLETED' }];
      if (method === 'PATCH') { if (!body.username || !body.password) return err(400, 'username and password are required'); r.user = body.username; save(); return [202, { id: r.name, message: 'Repository has been updated.' }]; }
      if (method === 'DELETE') { ai().gitRepos = ai().gitRepos.filter(x => x !== r); save(); return [202, { id: r.name, message: 'Repository has been deleted.' }]; }
    }
    if (seg[1] === 'admin' && seg[2] === 'objectStoreSecrets' && seg[3]) {
      const r0 = rg || 'default'; const x = ai().osSecrets.find(y => y.name === seg[3] && (y.rg || 'default') === r0); if (!x) return err(404, `Object store secret ${seg[3]} not found in resource group ${r0}`);
      if (method === 'GET') return [200, { name: x.name, metadata: { 'serving.kubeflow.org/s3-endpoint': x.endpoint || 's3-eu-central-1.amazonaws.com', 'serving.kubeflow.org/s3-region': x.region || '', 'storage.ai.sap.com/bucket': x.bucket || '', 'storage.ai.sap.com/pathPrefix': x.path || '' } }];
      if (method === 'DELETE') { ai().osSecrets = ai().osSecrets.filter(y => y !== x); save(); return [202, { id: x.name, message: 'Secret has been deleted' }]; }
      if (method === 'PATCH') { Object.assign(x, { bucket: body.bucket ?? x.bucket, region: body.region ?? x.region, endpoint: body.endpoint ?? x.endpoint, path: body.pathPrefix ?? x.path }); save(); return [202, { id: x.name, message: 'Secret has been modified' }]; }
    }
    if (p === '/v2/admin/objectStoreSecrets') {
      if (method === 'GET') { const l = ai().osSecrets.filter(x => !x.rg || x.rg === (rg || 'default')); return [200, { count: l.length, resources: l.map(x => ({ name: x.name, metadata: { 'serving.kubeflow.org/s3-endpoint': x.endpoint || 's3-eu-central-1.amazonaws.com', 'serving.kubeflow.org/s3-region': x.region || '', 'storage.ai.sap.com/bucket': x.bucket || '', 'storage.ai.sap.com/pathPrefix': x.path || '' } })) }]; }
      if (method === 'POST') { if (!body.name || !body.type) return err(400, 'name, type and data are required'); const ph = ['bucket', 'endpoint', 'region', 'pathPrefix'].find(k => /<[^>]*>/.test(String(body[k] || ''))); if (ph) return err(400, `${ph}: replace the placeholder ${body[ph]} with your value`); const r0 = rg || 'default'; if (!ai().rgs.some(g => g.id === r0)) return err(404, `Resource group ${r0} not found`);
        // Azure Blob Storage: the credentials sit in data (SAP's Azure tutorial); placeholders and a malformed container URI are refused
        let az = null; if (/^azure$/i.test(body.type)) { const d = body.data || {}; const miss = ['CONTAINER_URI', 'CLIENT_ID', 'CLIENT_SECRET', 'TENANT_ID'].filter(k => !String(d[k] || '').trim()); if (miss.length) return err(400, `data: missing ${miss.join(', ')}`);
          const tpl = Object.keys(d).find(k => /<[^>]*>|^(sas_token|azure tenant id|subscription id)$/i.test(String(d[k]).trim())); if (tpl) return err(400, `data.${tpl}: replace the placeholder ${d[tpl]} with your value`);
          const m = /^https:\/\/([a-z0-9]{3,24})\.blob\.core\.windows\.net\/([a-z0-9-]{3,63})\/?$/.exec(String(d.CONTAINER_URI).trim()); if (!m) return err(400, 'data.CONTAINER_URI must be https://<storage account>.blob.core.windows.net/<container>');
          az = { account: m[1], container: m[2], region: d.REGION || '' }; }
        if (ai().osSecrets.some(x => x.name === body.name && (x.rg || 'default') === r0)) return err(409, `Secret ${body.name} already exists`); ai().osSecrets.push({ name: body.name, type: az ? 'Azure' : body.type, keys: Object.keys(body.data || {}), bucket: az ? az.container : body.bucket || '', region: az ? az.region : body.region || '', endpoint: az ? `${az.account}.blob.core.windows.net` : body.endpoint || '', path: body.pathPrefix || '', rg: r0, created: nowIso() }); save(); return [200, { id: body.name, message: 'secret has been created' }]; }
    }
    /* object store, dataset files, artifacts, executions (evaluations, prompt optimization, ML), tracking metrics, evaluation metrics */
    if (seg[1] === 'lm' && seg[2] === 'dataset' && seg[3] === 'files') return datasetFiles(method, p, rg, body, q);
    if (seg[1] === 'lm' && seg[2] === 'artifacts') return artifacts(method, seg, rg, body, q);
    if (seg[1] === 'lm' && seg[2] === 'executions') return executions(method, seg, rg, body, q);
    if (seg[1] === 'lm' && seg[2] === 'metrics' && method === 'GET') return trackMetrics(rg, q);
    if (seg[1] === 'lm' && seg[2] === 'evaluationMetrics') return evalMetrics(method, seg, rg, body);
    if (seg[1] === 'lm' && seg[2] === 'configurations' && seg[3] && method === 'DELETE') {
      const c = ai().configs.find(x => x.id === seg[3] && x.rg === rg); if (!c) return err(404, `Configuration ${seg[3]} not found in resource group ${rg}`);
      if (ai().deployments.some(d => d.config === c.id && d.status !== 'STOPPED') || (LP.op ? LP.op.op().jobs : []).some(j => j.configId === c.id && ['PENDING', 'RUNNING'].includes(j.status))) return err(400, `Configuration ${c.id} is used by a running deployment or execution`);
      ai().configs = ai().configs.filter(x => x !== c); save(); if (window.PR) PR.emit('ml-cfg-delete', { id: c.id, name: c.name, scenario: c.scenario, via: AIC._via || 'api' }); return [202, { id: c.id, message: 'Configuration deleted' }];
    }
    /* configurations by id, deployments with their model (details.resources.backendDetails) */
    if (seg[1] === 'lm' && seg[2] === 'configurations' && seg[3] && method === 'GET') {
      const c = ai().configs.find(x => x.id === seg[3] && x.rg === rg); if (!c) return err(404, `Configuration ${seg[3]} not found in resource group ${rg}`);
      return [200, { id: c.id, name: c.name, scenarioId: c.scenario, executableId: c.executable, parameterBindings: Object.entries(c.params || {}).map(([key, value]) => ({ key, value })), inputArtifactBindings: Object.entries(c.artifacts || {}).map(([key, artifactId]) => ({ key, artifactId })), createdAt: c.created }];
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

  /* ---------- object store: the S3 buckets behind the object store secrets (S.ai.objs[bucket][key]) ---------- */
  const OS = AIC.os = {
    all: () => (ai().objs = ai().objs || {}),
    key: k => String(k || '').replace(/\/+/g, '/').replace(/^\//, ''),
    known: b => ai().osSecrets.some(s => s.bucket === b) || !!OS.all()[b],
    put(b, k, text, extra) { const all = OS.all(); all[b] = all[b] || {}; all[b][OS.key(k)] = Object.assign({ text: String(text ?? ''), size: (extra && extra.size) || String(text ?? '').length, t: nowIso() }, extra || {}); save(); },
    get: (b, k) => (OS.all()[b] || {})[OS.key(k)],
    del(b, k) { if (OS.all()[b]) { delete OS.all()[b][OS.key(k)]; save(); } },
    list(b, prefix) { OS.sync(); const px = OS.key(prefix); return Object.entries(OS.all()[b] || {}).filter(([k]) => k.startsWith(px)).sort(([x], [y]) => x < y ? -1 : 1).map(([k, o]) => Object.assign({ key: k }, o)); },
    secret: (name, rg) => ai().osSecrets.find(s => s.name === name && (s.rg || 'default') === (rg || 'default')),
    // ai://<secret>/<path> -> { bucket, prefix, path }
    resolve(url, rg) { const m = /^ai:\/\/([^/]+)\/?(.*)$/.exec(String(url || '')); if (!m) return null; const s = OS.secret(m[1], rg); if (!s) return { err: `Object store secret ${m[1]} not found in resource group ${rg}` }; return { bucket: s.bucket, prefix: OS.key([s.path, m[2]].filter(Boolean).join('/')).replace(/\/$/, ''), path: OS.key(m[2]).replace(/\/$/, ''), secret: m[1] }; },
    // the files of an artifact: path (relative to the artifact URL), type, rows, columns
    files(url, rg) { const r = OS.resolve(url, rg); if (!r || r.err || !r.bucket) return [];
      const objs = OS.list(r.bucket, r.prefix); const exact = objs.find(o => o.key === r.prefix);
      return (exact ? [exact] : objs.filter(o => o.key.startsWith(r.prefix ? r.prefix + '/' : ''))).map(o => Object.assign({ path: exact ? r.path : o.key.slice(r.prefix ? r.prefix.length + 1 : 0) }, OS.info(o.key, o.text))); },
    info(k, text) { const ext = (/\.(\w+)$/.exec(k) || [])[1] || ''; const rows = OS.rows(k, text); const first = rows[0] || {};
      return { type: ext === 'jsonl' ? 'jsonl' : ext === 'json' ? 'json' : ext === 'csv' ? 'csv' : ext, rows: rows.length, cols: Object.keys(first.fields && typeof first.fields === 'object' ? Object.assign({}, first.fields, { answer: first.answer }) : first) }; },
    rows(k, text) { const t = String(text || '');
      if (/\.csv$/i.test(k)) { const r = OS.csv(t); const h = r.shift() || []; return r.filter(x => x.some(v => v !== '')).map(x => Object.fromEntries(h.map((c, i) => [c.trim(), x[i] ?? '']))); }
      if (/\.jsonl$/i.test(k)) return t.split('\n').filter(x => x.trim()).map(x => { try { return JSON.parse(x); } catch (e) { return {}; } });
      if (/\.json$/i.test(k)) { try { const v = JSON.parse(t); return Array.isArray(v) ? v : (v.data || v.rows || []); } catch (e) { return []; } }
      return []; },
    csv(t) { const out = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; continue; }
      if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = ''; } else f += c; }
      if (f !== '' || row.length) { row.push(f); out.push(row); } return out; },
    // results of finished evaluation jobs go to the bucket of the "default" secret: <id>/tmp/results.db and <id>/evaluation_result/results.db
    sync() { if (!(window.LP && LP.op)) return; try { LP.opTick && LP.opTick(); } catch (e) { /* screens not loaded */ }
      LP.op.op().jobs.filter(j => (j.api || j.real) && j.status === 'COMPLETED' && !j._osOut).forEach(j => { const ds = LP.op.artById(j.cfg.ds); const s = OS.secret('default', j.rg) || (ds && ds.os && ds.os.bucket ? { bucket: ds.os.bucket, path: '' } : null); j._osOut = true; if (!s || !s.bucket) return;
        const base = [s.path, j.id].filter(Boolean).join('/');
        if (j.kind === 'evaluation') { ['tmp', 'evaluation_result'].forEach(d => OS.put(s.bucket, `${base}/${d}/results.db`, '', { gen: 'evaldb', job: j.id, size: 49152, ct: 'application/vnd.sqlite3' })); OS.put(s.bucket, `${base}/evaluation_result/aggregate_results.json`, J(OS.aggregate(j)), { ct: 'application/json' }); }
        else OS.put(s.bucket, `${base}/optimization_result.json`, J(OS.optResult(j)), { ct: 'application/json' }); }); },
    runsOf: j => j.runIds.map(id => LP.op.runById(id)).filter(Boolean),
    aggregate: j => OS.runsOf(j).map(r => ({ run: r.name, model: r.model ? LP.op.mTag(r.model) : null, metrics: r.num, aggregates: r.agg || {} })),
    optResult: j => OS.runsOf(j).filter(r => r.opt && r.opt.target).map(r => ({ target_model: LP.op.mTag(r.model), optimized_prompt: `${r.opt.adapted}:${r.opt.adaptedVersion}`, metric: r.opt.metric, score_before: r.opt.before, score_after: r.opt.after })),
    // what results.db says about one answer (JSON, as the orchestration service returned it), about one metric value, and when
    answerJson: (x, key) => J(x.err ? { error: { message: x.err } } : { request_id: x.id, final_result: { id: `chatcmpl-${x.id.replace(/-/g, '')}`, object: 'chat.completion', model: key, choices: [{ index: 0, message: { role: 'assistant', content: x.text }, finish_reason: x.outBlocked ? 'content_filter' : 'stop' }], usage: { prompt_tokens: x.ptok, completion_tokens: x.ctok, total_tokens: x.ptok + x.ctok } } }),
    metricJson: (met, v, why) => J(met && met.method === 'Computed' ? { value: met.kind === 'bool' ? !!v : v } : { rating: v, explanation: why || `Rated ${v} by the judge model.` }),
    times: (j, i, n) => { const a = Date.parse(j.started || j.created), b = Date.parse(j.finished || j.changed || j.created); const at = q => new Date(a + (b - a) * q).toISOString(); return { created_at: at((i + .5) / (n + 1)), updated_at: at((i + 1) / (n + 1)) }; },
    // the tables of results.db (built into SQLite by the notebook's boto3)
    evalDb(jobId) {
      const j = LP.op.jobById(jobId); if (!j) return null; const c = j.cfg; const ds = LP.op.artById(c.ds);
      const f = ds && ds.os ? OS.get(ds.os.bucket, [ds.os.prefix, c.file].filter(Boolean).join('/')) || OS.get(ds.os.bucket, ds.os.prefix) : null;
      const real = LP.ev && OS.runsOf(j).every(r => r.vals) ? OS.runsOf(j).map(r => LP.ev.answers(j, { key: r.model, oc: r.oc }, j.started, r.rev)) : []; if (real.length && real.every(Boolean)) return OS.realDb(j, real);
      let rows = f ? OS.rows(c.file, f.text) : []; const n = Math.max(1, Math.min(+c.samples || rows.length || 5, 25)); rows = rows.length ? rows.slice(0, n) : Array.from({ length: n }, (_, i) => ({ question: `Test question ${i + 1}` }));
      const T = { run: [], configuration: [], submission: [], submission_result: [], evaluation_result: [] }; let sid = 0;
      OS.runsOf(j).forEach((r, ri) => {
        const mname = r.model ? String(r.model).split('@')[0] : 'gpt-5.4'; let tpl = [];
        if (r.tpl) { const [tn, tv] = r.tpl.split(':'); const t = (ai().templates || []).find(x => x.name === tn && (!tv || x.version === tv)); tpl = (t && t.messages) || []; }
        if (r.oc) { const [on, ov] = r.oc.split('@'); const oc = (ai().orchCfgs || []).find(x => x.name === on && x.version === ov); const sp = oc && oc.revs[oc.revs.length - 1].spec; tpl = (((((sp || {}).spec || {}).modules || {}).prompt_templating || {}).prompt || {}).template || []; }
        const config = { modules: { prompt_templating: { model: { name: mname, version: r.model ? String(r.model).split('@')[1] : 'latest' }, prompt: { template: tpl } } } };
        T.run.push({ id: r.id, name: r.name, tags: J(Object.fromEntries(r.tags.map(x => [x.k, x.v]))), config: J(config), created_at: r.created, updated_at: r.changed || r.created });
        T.configuration.push({ id: guid(), run_id: r.id, model: mname, prompt_template: r.tpl || r.oc || '', metrics: c.metrics.join(','), repetitions: +c.reps || 1, created_at: r.created, updated_at: r.created });
        const fill = s => String(typeof s === 'string' ? s : J(s)).replace(/\{\{\s*\?\s*([\w-]+)\s*\}\}/g, (m, k) => row[k] ?? m); let row = {};
        rows.forEach((x, i) => { row = x.fields && typeof x.fields === 'object' ? x.fields : x; const id = ++sid; const tm = OS.times(j, i, rows.length);
          const sys = tpl.filter(m => m.role === 'system').map(m => fill(m.content)).join('\n'); const user = tpl.filter(m => m.role !== 'system').map(m => fill(m.content)).join('\n') || Object.values(row).join('\n');
          const ans = FakeLLM.reply(user, { model: mname, system: sys });
          T.submission.push({ id, run_id: r.id, row_index: i, prompt: user, reference: String(row.reference ?? x.answer ?? row.answer ?? ''), ...tm });
          T.submission_result.push({ id, run_id: r.id, submission_id: id, completion_result: OS.answerJson({ id: guid(), text: ans.text, ptok: ans.promptTokens || 0, ctok: ans.completionTokens || 0 }, mname), latency: (600 + (hid(r.id + i) % 2400)) / 1000, ...tm });
          c.metrics.forEach(nm => { const v = OS.rowValue(r, nm, i, n); T.evaluation_result.push({ id: guid(), run_id: r.id, submission_id: id, metric_name: nm, metric_result: OS.metricJson(LP.op.metByName(nm), v), ...tm }); }); });
      });
      return T;
    },
    // the same tables from the answers that the metrics rated (js/lp-eval.js)
    realDb(j, real) {
      const c = j.cfg; const T = { run: [], configuration: [], submission: [], submission_result: [], evaluation_result: [] }; let sid = 0;
      OS.runsOf(j).forEach((r, ri) => {
        const mname = r.model ? String(r.model).split('@')[0] : ''; const sub = LP.ev.subject(c, { key: r.model, oc: r.oc }, r.rev); const { list } = real[ri]; const why = LP.ev.rateAll(c, list);
        T.run.push({ id: r.id, name: r.name, tags: J(Object.fromEntries(r.tags.map(x => [x.k, x.v]))), config: J(sub.config), created_at: r.created, updated_at: r.changed || r.created });
        T.configuration.push({ id: guid(), run_id: r.id, model: mname || sub.key, prompt_template: r.tpl || r.oc || '', metrics: c.metrics.join(','), repetitions: +c.reps || 1, created_at: r.created, updated_at: r.created });
        list.forEach((x, i) => { const id = ++sid; const tm = OS.times(j, i, list.length);
          T.submission.push({ id, run_id: r.id, row_index: i, prompt: x.prompt, reference: x.ref, ...tm });
          T.submission_result.push({ id, run_id: r.id, submission_id: id, completion_result: OS.answerJson(Object.assign({ id: guid() }, x), mname || sub.key), latency: Math.round(x.s * 1000) / 1000, ...tm });
          why.forEach(({ nm, met, vals }) => { const v = (r.vals[nm] || [])[i]; if (v != null) T.evaluation_result.push({ id: guid(), run_id: r.id, submission_id: id, metric_name: nm, metric_result: OS.metricJson(met, v, vals[i].v === v ? vals[i].why : ''), ...tm }); }); });
      });
      return T;
    },
    // one row's value consistent with the run's aggregates (counts of ratings, true counts, means)
    rowValue(r, nm, i, n) { if (r.vals && r.vals[nm]) return r.vals[nm][i] ?? null; const cat = (r.cat || {})[nm]; if (cat) { const list = cat.flatMap((k, x) => Array(k).fill(x + 1)); return list[i % Math.max(1, list.length)] || 3; }
      const t = (r.num || {})[`${nm}/true_count`]; if (t != null) return i < t ? 1 : 0;
      const mean = (r.num || {})[`${nm}/mean`]; if (mean != null) return +(mean * (0.85 + (hid(r.id + nm + i) % 300) / 1000)).toFixed(4);
      return null; },
  };
  const hid = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* PUT /v2/lm/dataset/files/{secret}/{path}: upload a file into the object store of the secret (AI Core's dataset API) */
  function datasetFiles(method, p, rg, body, q) {
    const rest = decodeURIComponent(p.replace(/^\/v2\/lm\/dataset\/files\/?/, '')); const i = rest.indexOf('/'); const name = i < 0 ? rest : rest.slice(0, i); const path = OS.key(i < 0 ? '' : rest.slice(i + 1));
    const s = OS.secret(name, rg); if (!s) return err(404, `Object store secret ${name} not found in resource group ${rg}`);
    if (!path) return err(400, 'The path of the file is missing: /v2/lm/dataset/files/{secretName}/{path}');
    const key = [s.path, path].filter(Boolean).join('/'); const url = `ai://${name}/${path}`;
    if (method === 'PUT') { const ex = OS.get(s.bucket, key); if (ex && q.get('overwrite') === 'false') return err(409, `File ${url} already exists. Set overwrite=true to replace it.`);
      const text = typeof body === 'string' ? body : J(body); if (!text) return err(400, 'The request body is empty: send the file content');
      if (text.length > 100 * 1024 * 1024) return err(413, 'File too large: at most 100 MB'); OS.put(s.bucket, key, text);
      if (window.PR) PR.emit('os-put', { via: AIC._via, url, rows: OS.info(path, text).rows }); return [201, { message: 'File creation response', url }]; }
    if (method === 'GET') { const o = OS.get(s.bucket, key); if (!o) return err(404, `File ${url} not found`); return [200, o.text]; }
    if (method === 'DELETE') { if (!OS.get(s.bucket, key)) return err(404, `File ${url} not found`); OS.del(s.bucket, key); return [204, '']; }
    return err(405, 'Method not allowed');
  }

  /* artifacts (AI API): datasets, models, result sets and other files in the object store */
  const artOut = a => ({ id: a.id, name: a.name, kind: a.kind, url: a.url, description: a.desc || '', scenarioId: a.scenario, labels: (a.labels || []).map(l => ({ key: l.k, value: l.v })), createdAt: a.created, modifiedAt: a.modified || a.created });
  function artifacts(method, seg, rg, body, q) {
    if (!(window.LP && LP.op)) return err(503, 'The artifact service is not available');
    const o = LP.op.op(); const mine = () => o.artifacts.filter(a => a.rg === rg).concat((ai().artifacts || []).filter(a => a.rg === rg)); // ML Ops artifacts (datasets registered in AI Launchpad, outputs of executions) too
    if (!seg[3] && method === 'GET') { const l = mine().filter(a => (!q.get('scenarioId') || a.scenario === q.get('scenarioId')) && (!q.get('kind') || a.kind === q.get('kind')) && (!q.get('name') || a.name === q.get('name')));
      return [200, { count: l.length, resources: l.map(artOut) }]; }
    if (!seg[3] && method === 'POST') {
      const kinds = ['model', 'dataset', 'resultset', 'other']; if (!body.name || !body.url || !body.scenarioId || !body.kind) return err(400, 'name, kind, url and scenarioId are required');
      if (!kinds.includes(body.kind)) return err(400, `kind must be one of ${kinds.join(', ')}`);
      const r = OS.resolve(body.url, rg); if (!r) return err(400, `url must start with ai://<object store secret name>/, for example ai://default/${body.name}`); if (r.err) return err(400, r.err);
      const a = { id: guid(), name: body.name, desc: body.description || '', kind: body.kind, scenario: body.scenarioId, url: body.url, labels: (body.labels || []).map(l => ({ k: l.key, v: String(l.value) })), created: nowIso(), modified: nowIso(), rg, os: { bucket: r.bucket, prefix: r.prefix }, files: OS.files(body.url, rg), api: true };
      o.artifacts.push(a); save(); return [201, { id: a.id, message: 'Artifact acknowledged', url: a.url }];
    }
    const a = mine().find(x => x.id === seg[3]); if (!a) return err(404, `Artifact ${seg[3]} not found in resource group ${rg}`);
    if (method === 'GET') return [200, artOut(a)];
    if (method === 'DELETE') { o.artifacts = o.artifacts.filter(x => x !== a); ai().artifacts = (ai().artifacts || []).filter(x => x !== a); save(); return [202, { id: a.id, message: 'Artifact deleted' }]; }
    return err(405, 'Method not allowed');
  }

  /* executions: genai-evaluations and genai-optimizations become jobs of AI Launchpad's Optimizations; other scenarios are ML executions */
  const SC_JOB = { 'genai-evaluations': 'evaluation', 'genai-optimizations': 'optimization' };
  const mAt = s => String(s || '').trim().replace(/^openai\//, '').replace(/--(?=[^-]+$)/, '@').replace(/:/, '@').replace(/-(\d{4}-\d{2}-\d{2})$/, '@$1');
  // the parameter variableMapping: a JSON dictionary "<prefix>/<variable>": "data/<column>" (evaluation) or "<variable>": "<column>" (optimization)
  function varMap(p) {
    if (!p || /^none$/i.test(String(p).trim())) return { list: [] }; let o; try { o = typeof p === 'string' ? JSON.parse(p) : p; } catch (e) { return { e: `variableMapping must be JSON: ${e.message}` }; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { e: 'variableMapping must be a JSON object' };
    return { list: Object.entries(o).map(([k, v]) => { const i = k.indexOf('/'); return { pre: i < 0 ? '' : k.slice(0, i), name: k.slice(i + 1), src: String(v) }; }) };
  }
  // a prompt template by the ID of any of its iterations, by scenario/name:version or by name:version. scope: where to look first, "tenant" or "resourcegroup"
  function tplBy(ref, rg, scope) {
    const id = String(ref).trim(); const own = x => x.access !== 'Tenant'; const revId = x => (x.revs || []).some(r => r.id === id);
    const l = (ai().templates || []).filter(x => (!own(x) || !x.rg || x.rg === rg) && (x.id === id || revId(x) || `${x.scenario}/${x.name}:${x.version}` === id || `${x.name}:${x.version}` === id));
    const wantOwn = /^resource[-_ ]?group$/i.test(String(scope || '').trim()); return l.find(x => own(x) === wantOwn) || l[0] || null;
  }
  // a metric by its ID, its name, name:version or its short form (json_schema_match)
  function metBy(ref, rg) {
    const s = String(ref).trim(); const l = LP.op.op().metrics.filter(m => !m.rg || m.rg === rg); const byId = l.find(m => m.id === s || (m.was && m.was === s)); if (byId) return byId;
    const n = l.filter(m => m.name === s || `${m.name}:${m.version}` === s || (LP.ev && LP.ev.slug(m.name) === s)).sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true })); return n.find(m => m.scenario === LP.op.SC_E) || n[0] || null;
  }
  function jobCfg(kind, c, rg) {
    const P = c.params || {}; const art = (c.artifacts || {})[kind === 'evaluation' ? 'datasetFolder' : 'prompt-data'] || Object.values(c.artifacts || {})[0];
    if (kind === 'evaluation') {
      let td = {}; try { td = JSON.parse(P.testDataset || '{}'); } catch (e) { return { e: `testDataset must be JSON like {"path": "testdata/data.csv", "type": "csv"}: ${e.message}` }; }
      const regIds = String(P.orchestrationRegistryIds || '').split(',').map(x => x.trim()).filter(Boolean);
      const ocs = regIds.map(id => { const x = (ai().orchCfgs || []).find(y => y.cid === id || y.revs.some(r => r.id === id)); return x ? `${x.name}@${x.version}` : null; });
      if (ocs.includes(null)) return { e: `Orchestration registry ID ${regIds[ocs.indexOf(null)]} not found` };
      const t = P.promptTemplate ? tplBy(P.promptTemplate, rg, P.promptTemplateScope) : null;
      if (P.promptTemplate && !t) return { e: `Prompt template ${P.promptTemplate} not found in the prompt registry` };
      if (!t && !ocs.length) return { e: 'Set the parameter promptTemplate (with models) or orchestrationRegistryIds' };
      const named = String(P.metrics || '').split(',').map(x => x.trim()).filter(Boolean); const found = named.map(x => metBy(x, rg)); if (found.includes(null)) return { e: `Metric ${named[found.indexOf(null)]} not found: use a name or an ID from GET /v2/lm/evaluationMetrics` };
      const metrics = [...new Set(found.map(m => LP.op.metKey(m)))];
      if (!metrics.length) return { e: 'Set the parameter metrics: a comma-separated list such as "BLEU,Pointwise Correctness"' };
      const models = String(P.models || '').split(',').map(mAt).filter(Boolean);
      if (t && !models.length) return { e: 'Set the parameter models, for example "gpt-5.4:2026-03-05"' };
      const vm = varMap(P.variableMapping); if (vm.e) return vm; if (vm.list.some(m => !m.pre || !/^data\//.test(m.src))) return { e: 'variableMapping needs prefixes, for example {"prompt/question": "data/topic", "all_metrics/reference": "data/answer"}' };
      const rev = t && (t.revs || []).find(r => r.id === String(P.promptTemplate).trim());
      return { cfg: { mode: ocs.length ? 'oc' : 'pm', tpl: t ? t.name : '', tplVersion: t ? t.version : '', ...(t && t.tid ? { tplTid: t.tid } : {}), ...(rev ? { tplRev: rev.id } : {}), models: ocs.length ? [] : models, ocs, ds: art, ftype: td.type || 'csv', file: td.path || '', samples: +P.testRowCount > 0 ? P.testRowCount : '', reps: +P.repetitions || 1, metrics,
        maps: vm.list.map(m => ({ tv: m.pre, tn: m.name, ds: 'data', da: m.src.replace(/^data\//, '') })), tags: [] } };
    }
    const bp = /^(?:([^/]+)\/)?([^:]+):?(.*)$/.exec(String(P.basePrompt || '')); if (!bp) return { e: 'Set the parameter basePrompt: <scenario>/<name>:<version>' };
    const t = (ai().templates || []).find(x => x.name === bp[2] && (!bp[3] || x.version === bp[3])); if (!t) return { e: `Base prompt ${P.basePrompt} not found in the prompt registry` };
    const targets = String(P.targetModels || '').split(',').map(mAt).filter(Boolean); if (!targets.length) return { e: 'Set the parameter targetModels' };
    const maps = String(P.targetPromptMapping || '').split(',').filter(x => x.includes('=')).map(x => { const [k, v] = x.split('='); const [name, version] = v.split(':'); return { target: mAt(k), name: name.trim(), version: (version || '0.0.1').trim() }; });
    // the metric: a system metric by name, or a custom metric by customMetricId (optimizationMetric "custom" or left out)
    const none = v => !v || /^none$/i.test(String(v).trim());
    let metric = String(P.optimizationMetric || '').trim().replace(/^LLMaaJ:Sem_Sim_1(?:0)?$/, 'Semantic Similarity'); let customId = '';
    if (!none(P.customMetricId)) { const cm = LP.op.op().metrics.find(x => x.id === String(P.customMetricId).trim() && (!x.rg || x.rg === rg)); if (!cm) return { e: `Custom metric ${P.customMetricId} not found: create it with POST /v2/lm/evaluationMetrics and use the returned id` };
      if (metric && !/^custom$/i.test(metric) && metric !== cm.name) return { e: `Set optimizationMetric to "custom" (or leave it out) when you set customMetricId` }; metric = cm.name; customId = cm.id; }
    else if (/^custom$/i.test(metric)) return { e: 'optimizationMetric is "custom": set customMetricId to the id of your metric (GET /v2/lm/evaluationMetrics)' };
    const file = String(P.trainDataset || P.dataset || '').trim(); const testFile = none(P.testDataset) ? '' : String(P.testDataset).trim();
    const vm = varMap(P.variableMapping); if (vm.e) return vm; if (vm.list.some(m => m.pre)) return { e: 'variableMapping of an optimization has no prefixes, for example {"user_query": "input_text"}' };
    return { cfg: { tpl: t.name, tplVersion: t.version, origin: mAt(P.baseModel) || null, targets, ds: art, file, testFile, metric: metric || 'JSON_Match', customId, maps, varMaps: vm.list.map(m => ({ tn: m.name, da: m.src })), proto: /^true$/i.test(String(P.prototypeMode || '')), fewshot: /^true$/i.test(String(P.includeFewShotExamples || '')) } };
  }
  const exOut = j => { const c = ai().configs.find(x => x.id === j.configId) || {}; const outs = (j.outIds || []).map(id => LP.op.artById(id)).filter(Boolean);
    return { id: j.id, configurationId: j.configId || '', configurationName: c.name || j.conf, scenarioId: c.scenario || (j.kind === 'evaluation' ? 'genai-evaluations' : 'genai-optimizations'), executableId: c.executable || '', targetStatus: j.target || 'COMPLETED', status: j.status,
      statusMessage: (j.msgs[j.msgs.length - 1] || {}).msg || '', createdAt: j.created, modifiedAt: j.changed, submissionTime: j.submitted, startTime: j.started, completionTime: j.finished, outputArtifacts: outs.map(artOut) }; };
  const mlOut = e => { const c = ai().configs.find(x => x.id === e.config) || {}; return { id: e.id, configurationId: e.config, configurationName: c.name, scenarioId: c.scenario, executableId: c.executable, targetStatus: e.target, status: e.status, createdAt: e.created, modifiedAt: e.changed, submissionTime: e.submitted, startTime: e.started, completionTime: e.finished, outputArtifacts: [] }; };
  // an execution of a genai-evaluations or genai-optimizations configuration: a job of AI Launchpad's Optimizations
  function runCfg(c, rg, via) {
    const kind = SC_JOB[c.scenario]; const r = jobCfg(kind, c, rg); if (r.e) return r;
    const ds = LP.op.artById(r.cfg.ds); if (!ds) return { e: `Input artifact ${r.cfg.ds || '(none)'} not found: bind it with inputArtifactBindings (key ${kind === 'evaluation' ? 'datasetFolder' : 'prompt-data'})` };
    if (ds.os) ds.files = OS.files(ds.url, ds.rg);
    const url = String((c.params || {}).orchestrationDeploymentURL || '').trim();
    const j = LP.opMkJob(kind, r.cfg); j.rg = rg; j.api = true; j.configId = c.id; j.conf = c.name;
    if (url && !ai().deployments.some(d => d.rg === rg && d.status === 'RUNNING' && url.replace(/\/$/, '').endsWith('/' + d.id))) j.err = j.err || `orchestrationDeploymentURL ${url} is not a running orchestration deployment in resource group ${rg}`;
    save(); if (window.PR) PR.emit('eval-exec', { via: via || 'ml', kind, mode: r.cfg.mode || '', rg, metrics: r.cfg.metrics || [r.cfg.metric], custom: !!r.cfg.customId, file: r.cfg.file || '', models: r.cfg.models || r.cfg.targets, maps: (r.cfg.maps || []).map(x => `${x.name}:${x.version}`), id: j.id });
    return { j };
  }
  if (window.LP) LP.opRunCfg = (c, rg) => runCfg(c, rg || c.rg, 'ml');
  function executions(method, seg, rg, body, q) {
    if (!(window.LP && LP.op)) return err(503, 'The execution service is not available');
    OS.sync(); const o = LP.op.op(); const jobs = () => o.jobs.filter(j => j.rg === rg);
    const ml = () => (ai().executions || []).filter(e => e.rg === rg);
    if (!seg[3] && method === 'GET') { const sc = q.get('scenarioId'); const st = q.get('executionStatus') || q.get('status');
      const l = jobs().map(exOut).concat(ml().map(mlOut)).filter(x => (!sc || x.scenarioId === sc) && (!st || x.status === st) && (!q.get('configurationId') || x.configurationId === q.get('configurationId')));
      return [200, { count: l.length, resources: l }]; }
    if (!seg[3] && method === 'POST') {
      const c = ai().configs.find(x => x.id === body.configurationId && x.rg === rg); if (!c) return err(404, `Configuration ${body.configurationId} not found in resource group ${rg}`);
      const kind = SC_JOB[c.scenario];
      if (!kind) { if (!(window.ML && ML.newExec)) return err(400, `Scenario ${c.scenario} has no executions`); const e = ML.newExec(c); return [202, { id: e.id, message: 'Execution scheduled', status: 'UNKNOWN', targetStatus: 'COMPLETED' }]; }
      const r = runCfg(c, rg, AIC._via); if (r.e) return err(400, r.e);
      return [202, { id: r.j.id, message: 'Execution scheduled', status: 'UNKNOWN', targetStatus: 'COMPLETED' }];
    }
    const j = jobs().find(x => x.id === seg[3]); const e = !j && ml().find(x => x.id === seg[3]);
    if (!j && !e) return err(404, `Execution ${seg[3]} not found in resource group ${rg}`);
    if (method === 'GET' && !seg[4]) return [200, j ? exOut(j) : mlOut(e)];
    if (method === 'GET' && seg[4] === 'logs') return [200, { data: { result: ((j || e).logs || []).map(l => ({ timestamp: l.t, msg: l.line || l.msg })) } }];
    if (method === 'PATCH') { if (j && ['PENDING', 'RUNNING'].includes(j.status)) { const t = nowIso(); Object.assign(j, { status: 'STOPPED', target: 'STOPPED', finished: t, changed: t, _doneAt: null, _runAt: null }); j.msgs.push({ t, status: 'STOPPED', sev: 'Warning', msg: 'Execution stopped by user.' }); save(); }
      return [202, { id: seg[3], message: 'Execution modification scheduled', targetStatus: 'STOPPED' }]; }
    if (method === 'DELETE') { if (j) { if (['PENDING', 'RUNNING'].includes(j.status)) return err(400, 'Stop the execution before deleting it'); o.jobs = o.jobs.filter(x => x !== j); o.runs = o.runs.filter(x => x.jobId !== j.id); } else ai().executions = ai().executions.filter(x => x !== e); save(); if (window.PR) PR.emit('ml-exec-delete', { ids: [seg[3]], scenarios: [j ? (j.kind === 'evaluation' ? 'genai-evaluations' : 'genai-optimizations') : ''], via: AIC._via || 'api' }); return [202, { id: seg[3], message: 'Deletion scheduled', targetStatus: 'DELETED' }]; }
    return err(405, 'Method not allowed');
  }

  /* GET /v2/lm/metrics?tagFilters=evaluation.ai.sap.com/child-of=<execution id> (ML tracking: one resource per run) */
  function trackMetrics(rg, q) {
    if (!(window.LP && LP.op)) return [200, { count: 0, resources: [] }]; OS.sync();
    const tf = (q.get('tagFilters') || '').split(/\s+and\s+|,(?=[\w./-]+=)/).map(x => x.split('=')).filter(x => x.length === 2);
    const ex = (q.get('executionIds') || '').split(',').filter(Boolean);
    const runs = LP.op.op().runs.filter(r => r.rg === rg && (!ex.length || ex.includes(r.jobId)) && tf.every(([k, v]) => k === 'evaluation.ai.sap.com/run-name' ? r.name === v : r.tags.some(t => t.k === k && t.v === v)));
    if (!tf.length && !ex.length) return err(400, 'Set tagFilters (for example evaluation.ai.sap.com/child-of=<execution id>) or executionIds');
    const ts = r => r.changed || r.created;
    return [200, { count: runs.length, resources: runs.map(r => ({ executionId: r.jobId,
      metrics: Object.entries(r.num || {}).map(([name, value]) => ({ name, value, timestamp: ts(r), step: 0, labels: [] }))
        .concat(...Object.entries(r.cat || {}).map(([nm, c]) => { const st = i => ((r.cats || {})[nm] || [])[i] ?? String(i + 1); return c.map((k, i) => ({ name: `${nm}/${st(i)}/count`, value: k, timestamp: ts(r), step: 0, labels: [] })).concat([{ name: `${nm}/mode`, value: Math.max(...c), timestamp: ts(r), step: 0, labels: [{ name: 'evaluation.ai.sap.com/mode_category', value: st(c.indexOf(Math.max(...c))) }] }]); }))
        .concat(Object.entries(r.agg || {}).map(([name, value]) => ({ name, value, timestamp: ts(r), step: 0, labels: [] })))
        .concat(r.opt && r.opt.target ? [{ name: `${r.opt.metric}/before`, value: r.opt.before, timestamp: ts(r), step: 0, labels: [] }, { name: `${r.opt.metric}/after`, value: r.opt.after, timestamp: ts(r), step: 1, labels: [] }] : []),
      tags: r.tags.map(t => ({ name: t.k, value: t.v })).concat([{ name: 'evaluation.ai.sap.com/run-name', value: r.name }]), customInfo: [] })) }];
  }

  /* evaluation metrics (system and custom metric evaluators) */
  function evalMetrics(method, seg, rg, body) {
    if (!(window.LP && LP.op)) return err(503, 'The evaluation service is not available');
    const out = m => ({ id: m.id, scenario: m.scenario, name: m.name, version: m.version, evaluationMethod: m.method === 'Computed' ? 'computed' : 'llm-as-a-judge', metricType: m.kind === 'cat' ? 'categorical' : m.kind === 'bool' ? 'boolean' : 'numerical', description: m.desc || '', managedBy: m.system ? 'system' : 'imperative', createdAt: m.created, ...(m.def ? { spec: { promptType: m.def.type || 'free-form', configuration: { modelConfiguration: m.model || {}, promptConfiguration: { evaluationTask: m.def.task, definition: m.def.definition, criteria: m.def.criteria, ratingRubric: (m.def.rubric || []).map(x => ({ rating: x.rating, rule: x.rule })) } } } } : {}) });
    const all = LP.op.op().metrics.filter(m => !m.rg || m.rg === rg);
    if (!seg[3] && method === 'GET') return [200, { count: all.length, resources: all.map(out) }];
    if (!seg[3] && method === 'POST') {
      for (const f of ['scenario', 'name', 'version', 'evaluationMethod']) if (!body[f]) return err(400, `${f} is required`);
      if (String(body.name).length > 120 || /\//.test(body.name)) return err(400, 'name must have 1 to 120 characters and no forward slashes'); if (String(body.version).length > 10) return err(400, 'version must have 1 to 10 characters'); if (String(body.description || '').length > 512) return err(400, 'description must have at most 512 characters');
      if (all.filter(m => !m.system).length >= 50) return err(400, 'The tenant has the maximum of 50 custom metrics (all versions count)');
      if (all.some(m => m.scenario === body.scenario && m.name === body.name && m.version === body.version)) return err(409, `Metric ${body.scenario}/${body.name} version ${body.version} already exists`);
      const pc = ((body.spec || {}).configuration || {}).promptConfiguration || body.promptConfiguration || {}; const props = [].concat(body.includeProperties || pc.includeProperties || []); const rub = pc.ratingRubric || [];
      // numbers or ratings: from the output type, else from the rubric (metricType is deprecated in the current API and optional)
      const kindOf = k => /categ/i.test(k) ? 'cat' : /bool/i.test(k) ? 'bool' : /num/i.test(k) ? 'num' : rub.length && rub.length <= 10 ? 'cat' : 'num';
      const m = { id: guid(), name: body.name, version: body.version, scenario: body.scenario, method: /computed/i.test(body.evaluationMethod) ? 'Computed' : 'LLM-as-a-judge', ref: props.includes('reference'), vars: props.filter(x => x === 'reference'), desc: body.description || '', kind: kindOf(`${(body.spec || {}).outputType || body.metricType || ''}`), exp: false, system: false, managedBy: 'imperative', rg, created: nowIso(),
        def: { task: pc.evaluationTask || '', definition: pc.definition || '', criteria: pc.criteria || '', rubric: rub.map(x => ({ rating: x.rating, rule: x.rule })), steps: pc.evaluationSteps || [], examples: pc.examples || [], props: ['prompt', 'response'].concat(props.filter(x => x !== 'prompt')), type: 'structured', outType: 'numeric' }, model: ((body.spec || {}).configuration || {}).modelConfiguration || null };
      LP.op.op().metrics.push(m); save(); if (window.PR) PR.emit('eval-metric', { via: AIC._via, name: m.name }); return [201, { message: 'Metric created', id: m.id, scenario: m.scenario, name: m.name, version: m.version }];
    }
    const m = all.find(x => x.id === seg[3] || (x.was && x.was === seg[3])); if (!m) return err(404, `Metric ${seg[3]} not found`);
    if (method === 'GET') return [200, out(m)];
    if (method === 'DELETE') { if (m.system) return err(400, 'System metrics cannot be deleted'); LP.op.op().metrics = LP.op.op().metrics.filter(x => x !== m); save(); return [204, '']; }
    return err(405, 'Method not allowed');
  }

  /* ---------- document grounding: pipelines, vector API, retrieval ---------- */
  const gOk = rg => (ai().rgs.find(r => r.id === rg) || {}).grounding;
  const repos = rg => ai().repos.filter(r => r.rg === rg);
  // the documents of a search answer with their chunks
  const docsOut = hits => [...new Set(hits.map(x => x.docId))].map(id => { const l = hits.filter(x => x.docId === id); return { id, metadata: l[0].meta.document, chunks: l.map(x => ({ id: x.id, content: x.text, metadata: x.meta.chunk, searchScores: { denseRetrievalScore: x.sim } })) }; });
  // a collection of the Vector API and its documents (the practice exercises use both functions, too)
  AIC.collection = (rg, body) => { const em = (body.embeddingConfig || {}).modelName || 'text-embedding-3-small'; const colMeta = body.metadata || [];
    const r = { id: guid(), vector: true, title: body.title, name: body.title, embedModel: em, colMeta, vdocs: [], rg, created: nowIso(), status: 'FINISHED', store: 'Vector API', embed: em, docs: [], dst: {}, syncs: [], secret: '', paths: [], metaKV: colMeta.map(m => ({ key: m.key, values: m.value })), lastSync: nowIso() };
    ai().repos.push(r); return r; };
  AIC.addDocs = (r, list, patch) => {
    const mk = d => ({ id: d.id || guid(), metadata: d.metadata || [], chunks: (d.chunks || []).map(c => ({ id: guid(), content: String(c.content || ''), metadata: c.metadata || [] })) });
    const made = list.map(d => { const old = patch && d.id && r.vdocs.find(x => x.id === d.id); if (old) return Object.assign(old, mk(d), { id: old.id }); const n = mk(d); r.vdocs.push(n); return n; });
    r.docs = r.vdocs.map(docName); r.lastSync = nowIso(); return made; };
  function grounding(method, s, rg, body, q) {
    if (!gOk(rg)) return err(400, `Document grounding is not enabled for resource group ${rg}. Create the resource group with the label ext.ai.sap.com/document-grounding: true.`);
    /* pipelines (aic-pipelines.js) */
    if (s[0] === 'pipelines') return AIC.pipelines(method, s.slice(1), rg, body, q);
    /* vector API: collections, documents, search */
    if (s[0] === 'vector') {
      const cols = () => repos(rg).filter(r => r.vector);
      const cOut = r => ({ id: r.id, title: r.title, embeddingConfig: { modelName: r.embedModel }, metadata: r.colMeta || [] });
      if (s[1] === 'search' && method === 'POST') {
        const query = String(body.query || ''); const bad = badSearch(query, body.filters); if (bad) return err(400, bad);
        const found = body.filters.map(f => { const ids = f.collectionIds || []; return { id: f.id, hits: limit(cols().filter(r => ids.includes('*') || ids.includes(r.id)).flatMap(r => chunksOf(r, query, f)).sort((x, y) => y.score - x.score), f) }; });
        searchEvt('vector', rg, query, body.filters, found.flatMap(x => x.hits));
        return [200, { results: found.map(x => ({ filterId: x.id, results: [...new Set(x.hits.map(h => h.repo))].map(r => ({ id: r.id, title: r.title, metadata: r.colMeta || [], documents: docsOut(x.hits.filter(h => h.repo === r)) })) })) }];
      }
      if (s[1] !== 'collections') return err(404, 'Not found');
      if (!s[2] && method === 'GET') return [200, AIC.page(cols(), q, cOut)];
      if (!s[2] && method === 'POST') {
        if (!body.title) return err(400, 'title is required');
        const r = AIC.collection(rg, body); save();
        return [202, '', { location: `/v2/lm/document-grounding/vector/collections/${r.id}/creationStatus` }];
      }
      const gone = ai().goneCols || []; const colUrl = `/v2/lm/document-grounding/vector/collections/${s[2]}`;
      if (s[3] === 'deletionStatus' && gone.includes(s[2])) return [200, { collectionURL: colUrl, status: 'DELETED' }];
      const r = cols().find(x => x.id === s[2]); if (!r) return err(404, `Collection ${s[2]} not found`);
      if (s[3] === 'creationStatus') return [200, { collectionURL: colUrl, status: 'CREATED' }];
      if (s[3] === 'deletionStatus') return err(404, `Collection ${s[2]} is not being deleted`);
      if (!s[3] && method === 'GET') return [200, cOut(r)];
      if (!s[3] && method === 'DELETE') { ai().repos = ai().repos.filter(x => x !== r); ai().goneCols = gone.concat(r.id).slice(-30); save(); return [202, '', { location: `${colUrl}/deletionStatus` }]; }
      if (s[3] === 'documents') {
        if (!s[4] && method === 'GET') return [200, AIC.page(r.vdocs, q, d => ({ id: d.id, metadata: d.metadata }))];
        if (!s[4] && (method === 'POST' || method === 'PATCH')) {
          const ds = body.documents || []; if (!ds.length) return err(400, 'documents is required');
          if (ds.some(d => !(d.chunks || []).length)) return err(400, 'Every document needs at least one chunk');
          const made = AIC.addDocs(r, ds, method === 'PATCH'); save();
          return [method === 'POST' ? 201 : 200, { documents: made.map(d => ({ id: d.id, metadata: d.metadata })) }];
        }
        const d = r.vdocs.find(x => x.id === s[4]); if (!d) return err(404, `Document ${s[4]} not found`);
        if (method === 'GET') return [200, d];
        if (method === 'DELETE') { r.vdocs = r.vdocs.filter(x => x !== d); r.docs = r.vdocs.map(docName); save(); return [204, '']; }
      }
    }
    /* retrieval: data repositories (pipelines and vector collections) and search across them */
    if (s[0] === 'retrieval') {
      const all = repos(rg).filter(r => r.vector || r.pid); const rOut = r => ({ id: r.id, title: r.vector ? r.title : r.name, metadata: r.vector ? (r.colMeta || []) : [{ key: 'pipeline', value: [r.pid] }, { key: 'type', value: [r.store] }], type: 'vector' });
      if (s[1] === 'dataRepositories' && !s[2]) return [200, AIC.page(all, q, rOut)];
      if (s[1] === 'dataRepositories') { const r = all.find(x => x.id === s[2]); return r ? [200, rOut(r)] : err(404, `Data repository ${s[2]} not found`); }
      if (s[1] === 'search' && method === 'POST') {
        const query = String(body.query || ''); const bad = badSearch(query, body.filters); if (bad) return err(400, bad);
        const found = AIC.ground(query, body.filters, rg); searchEvt('retrieval', rg, query, body.filters, found.flatMap(x => x.chunks));
        return [200, { results: found.map(x => ({ filterId: x.id, results: [...new Set(x.chunks.map(c => c.repo))].map(r => ({ dataRepository: Object.assign(r.id === 'help.sap.com' ? { id: r.id, title: r.name, metadata: [], type: 'help.sap.com' } : rOut(r), { documents: docsOut(x.chunks.filter(c => c.repo === r)) }) })) })) }];
      }
    }
    return err(404, `No handler for ${method} /v2/lm/document-grounding/${s.join('/')}`);
  }
  /* Search with filters. A filter uses the names of its API: data_repositories (orchestration), dataRepositories (retrieval) or
     collectionIds (vector), plus conditions on the metadata of the data repository, the document and the chunk. A condition holds
     when one of its values is there. Without the key a document drops out, unless select_mode has ignoreIfKeyAbsent. */
  const pick = (f, ...ks) => { const k = ks.find(x => (f || {})[x] != null); return k ? f[k] : undefined; };
  // one of the values is enough; a document that was stored with matchMode ALL needs all of its values in the condition
  const metaOk = (meta, want) => (want || []).every(w => { const m = (meta || []).find(x => x.key === w.key); if (!m) return [].concat(w.selectMode || w.select_mode || []).includes('ignoreIfKeyAbsent'); const v = [].concat(w.value || []).map(String); return m.matchMode === 'ALL' ? m.value.every(y => v.includes(String(y))) : m.value.some(y => v.includes(String(y))); });
  // the nested form of a filter: { operator: 'and' | 'or', left, right } over { key, value, scope: 'collection' | 'document' | 'chunk' }
  const exprOk = (e, meta) => !e || (e.operator ? (/^or$/i.test(e.operator) ? exprOk(e.left, meta) || exprOk(e.right, meta) : exprOk(e.left, meta) && exprOk(e.right, meta)) : metaOk(meta[e.scope === 'chunk' ? 'chunk' : e.scope === 'document' || !e.scope ? 'document' : 'repository'], [e]));
  const pairs = l => (l || []).map(m => Array.isArray(m) ? { key: m[0], value: [String(m[1])] } : Object.assign({ key: m.key, value: [].concat(m.value != null ? m.value : m.values || []) }, m.matchMode ? { matchMode: m.matchMode } : {}));
  const badSearch = (query, filters) => !query ? 'query is required' : query.length > 2000 ? 'query must have at most 2000 characters' : !Array.isArray(filters) || !filters.length ? 'filters is required' : filters.some(f => { const c = f.searchConfiguration || f.configuration || {}; return c.maxChunkCount != null && c.maxDocumentCount != null; }) ? 'maxChunkCount cannot be used together with maxDocumentCount' : '';
  // what a search found, for the practice checks
  const searchEvt = (api, rg, q, filters, hits) => { if (window.PR) PR.emit('gr-search', { via: AIC._via || 'api', api, rg, q: q.slice(0, 200), f: filters.map(f => ({ r: pick(f, 'dataRepositories', 'collectionIds') || ['*'], m: (pick(f, 'documentMetadata') || []).map(m => ({ k: m.key, v: [].concat(m.value || []).join(', '), t: 'document' })) })), hits: hits.slice(0, 8).map(c => ({ d: c.doc, r: c.repo.id, c: [c.text.slice(0, 120)], m: metaOf(c) })) }); };
  const metaOf = c => c.repo.vector ? Object.fromEntries(c.meta.document.map(m => [m.key, m.value.join(', ')])) : {};
  const repoMeta = r => r.vector ? pairs(r.colMeta) : [{ key: 'pipeline', value: [r.pid] }, { key: 'type', value: [r.store] }].concat(pairs(r.metaKV));
  const docName = d => [].concat((['title', 'url', 'source', 'fileName'].map(k => (d.metadata || []).find(m => m.key === k)).find(Boolean) || { value: [d.id] }).value)[0];
  AIC.docName = docName;
  // chunks of one data repository for a query, best match first
  function chunksOf(r, query, f) {
    if (!O().retrieve || !metaOk(repoMeta(r), pick(f, 'data_repository_metadata', 'dataRepositoryMetadata', 'collectionMetadata'))) return [];
    const dm = pick(f, 'document_metadata', 'documentMetadata'); const cm = pick(f, 'chunk_metadata', 'chunkMetadata'); const docs = r.vector || !(window.LP && LP.grounding) ? [] : LP.grounding.docs(r);
    return O().retrieve(query, [r], false, 1000).map(x => { const d = docs.find(y => y.n === x.doc) || {};
      return { score: x.score, sim: x.sim, id: x.id, doc: x.doc, docId: x.d ? x.d.id : d.id || x.doc, text: x.text, repo: r, meta: { repository: repoMeta(r), document: pairs(x.d ? x.d.metadata : d.meta), chunk: pairs(x.c && x.c.metadata) } }; })
      .filter(x => metaOk(x.meta.document, dm) && metaOk(x.meta.chunk, cm) && exprOk(pick(f, 'filter'), x.meta));
  }
  const DEF_CHUNKS = 10; // SAP Help: max_chunk_count, default 10
  const limit = (l, f) => { const c = pick(f, 'search_config', 'searchConfig', 'searchConfiguration', 'configuration') || {}; const n = +pick(c, 'max_chunk_count', 'maxChunkCount') || 0; const nd = +pick(c, 'max_document_count', 'maxDocumentCount') || 0;
    if (nd) { const ds = [...new Set(l.map(x => x.docId))].slice(0, nd); l = l.filter(x => ds.includes(x.docId)); } return l.slice(0, n || (nd ? 1000 : DEF_CHUNKS)); };
  // the grounding module: the chunks of every filter
  AIC.ground = (query, filters, rg) => (filters && filters.length ? filters : [{}]).map(f => {
    if (pick(f, 'data_repository_type', 'dataRepositoryType') === 'help.sap.com') return { id: f.id, chunks: limit(O().retrieve(query, [], true, 50).map(x => ({ score: x.score, sim: x.sim, id: x.id, doc: x.doc, docId: x.doc, text: x.text, repo: x.repo, meta: { repository: [], document: [{ key: 'webUrl', value: ['https://help.sap.com'] }], chunk: [] } })), f) };
    const ids = pick(f, 'data_repositories', 'dataRepositories') || ['*'];
    return { id: f.id, chunks: limit(repos(rg).filter(r => (r.vector || r.pid || (r.docs || []).length) && (ids.includes('*') || ids.includes(r.id))).flatMap(r => chunksOf(r, query, f)).sort((a, b) => b.score - a.score), f) }; });
  // what the output variable holds: the texts, or with metadata_params a JSON list with the chosen metadata per chunk ("*" = all).
  // A key that several levels have keeps its name for the chunk; the others get the level as a prefix (document_webUrl).
  AIC.groundText = (found, params) => {
    if (!(params || []).length) return found.flatMap(x => x.chunks).map(c => c.text).join('\n');
    const meta = c => { const o = {}; [['', c.meta.chunk], ['document_', c.meta.document], ['data_repository_', c.meta.repository]].forEach(([px, l]) => l.forEach(m => { if (params.includes('*') || params.includes(m.key)) o[m.key in o ? px + m.key : m.key] = m.value; })); return o; };
    return J(found.map(x => x.chunks.map(c => ({ content: c.text, metadata: meta(c) }))));
  };
  // a short record of a grounding call for the practice checks
  AIC.groundEvt = (filters, params, chunks) => ({ f: (filters || []).map(f => ({ r: pick(f, 'data_repositories', 'dataRepositories') || ['*'], d: pick(f, 'document_metadata', 'documentMetadata') || [], c: pick(f, 'chunk_metadata', 'chunkMetadata') || [] })), p: params || [], n: chunks.length,
    c: chunks.slice(0, 8).map(c => ({ d: c.doc, r: c.repo.id, t: c.text.slice(0, 100), m: metaOf(c) })) });
  // the source a model quotes when the prompt asks for sources and the metadata names one
  AIC.groundCite = (c, params, prompt) => { if (!c || !(params || []).length || !/\b(?:sources?|cite|citation|quote|document name|which (?:document|file))\b/i.test(prompt)) return '';
    const l = c.meta.chunk.concat(c.meta.document).filter(m => params.includes('*') || params.includes(m.key)); const m = ['source', 'title', 'fileName', 'url', 'webUrl'].map(k => l.find(y => y.key === k)).find(Boolean) || l[0]; return m ? ` (Source: ${m.value.join(', ')})` : ''; };
  AIC.chunksOf = chunksOf;

  /* ---------- orchestration: v1 (orchestration_config.module_configurations, input_params) and v2 (config.modules, placeholder_values) ---------- */
  function norm(body, v) {
    if (v === 1) {
      const mc = ((body.orchestration_config || {}).module_configurations) || {}; const t = mc.templating_module_config || {}; const l = mc.llm_module_config || {}; const g = mc.grounding_module_config; const mk = mc.masking_module_config; const f = mc.filtering_module_config;
      return { tmpl: t.template || [], defaults: t.defaults || {}, rf: t.response_format, tools: t.tools || [], model: l.model_name, params: l.model_params || {}, drop: l.drop_unsupported_params, version: l.model_version,
        g: g && { filters: (g.config || {}).filters || [], input: (g.config || {}).input_params || [], output: (g.config || {}).output_param, meta: (g.config || {}).metadata_params || [] }, mask: mk, filt: f, vals: body.input_params || {}, hist: body.messages_history || [], tr: { in: (mc.input_translation_module_config || {}).config, out: (mc.output_translation_module_config || {}).config } };
    }
    const m = ((body.config || {}).modules) || {}; const pt = m.prompt_templating || {}; const pr = pt.prompt || {}; const g = m.grounding;
    return { ref: pr.template_ref || null, tmpl: pr.template || [], defaults: pr.defaults || {}, rf: pr.response_format, tools: pr.tools || [], model: (pt.model || {}).name, params: (pt.model || {}).params || {}, drop: (pt.model || {}).drop_unsupported_params, version: (pt.model || {}).version,
      g: g && { filters: (g.config || {}).filters || [], input: ((g.config || {}).placeholders || {}).input || [], output: ((g.config || {}).placeholders || {}).output, meta: (g.config || {}).metadata_params || [] }, mask: m.masking, filt: m.filtering, vals: body.placeholder_values || {}, hist: body.messages_history || [], tr: { in: ((m.translation || {}).input || {}).config, out: ((m.translation || {}).output || {}).config } };
  }
  /* prompts that carry retrieved context (RAG): the context and the question, labelled ("Context: … Question: …", in any order) or in
     tags, in the user message or with the context in the system message */
  AIC.ragParts = (user, sys) => {
    const u = String(user || ''); const s = String(sys || ''); const CT = '(?:context|documents?|excerpts?|passages?|chunks?|sources?)'; const QT = '(?:question|query|request)';
    const tag = (t, n) => new RegExp(`<(${n})>([\\s\\S]*?)</\\1>`, 'i').exec(t); let m = tag(u, CT);
    if (m) { const q = tag(u, QT); return { ctx: m[2], q: q ? q[2] : u.replace(m[0], ' ').replace(new RegExp(`(^|\\n)\\s*(?:user\\s*)?${QT}\\s*:`, 'i'), ' ').trim() }; }
    if ((m = /(?:^|\n)\s*context\s*:\s*([\s\S]*?)\s*(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]+)$/i.exec(u))) return { ctx: m[1], q: m[2] };
    if ((m = /(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]*?)\s*context\s*:\s*([\s\S]*)$/i.exec(u))) return { ctx: m[2], q: m[1] };
    // "Answer the question based only on the following context:", the texts, and "Question: …" below them
    if ((m = /^[^\n]*\b(?:based (?:only |solely )?on|using|use)\b[^\n]{0,60}\bcontext\b[^\n:]{0,30}:[ \t]*\n([\s\S]+?)\n\s*(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]+)$/i.exec(u))) return { ctx: m[1], q: m[2] };
    // "Use the following pieces of context to answer the question at the end. …", an empty line, the texts, and "Question: … Helpful Answer:"
    if ((m = /^\s*(?:use|using|based on|given)\b[^\n]{0,80}\b(?:pieces of (?:\w+ )?context|context|documents|passages|excerpts)\b[^\n]*(?:\n[ \t]*\S[^\n]*)*\n[ \t]*\n([\s\S]{10,}?)\n\s*(?:user\s*)?(?:question|query|request)\s*:\s*([\s\S]+)$/i.exec(u))) return { ctx: m[1], q: m[2] };
    // in the system message: tags, a label in front of the text, or a sentence that ends with "… context:" above it
    if ((m = tag(s, CT)) || (m = /(?:^|\n)[^\n:]{0,30}\b(?:context|excerpts|passages|chunks)\b[^\n:]{0,20}:\s*([\s\S]*)$/i.exec(s)) || (m = /\b(?:context|excerpts|passages|chunks)\b[^\n:]{0,30}:[ \t]*\n([\s\S]*)$/i.exec(s))) return { ctx: m[2] !== undefined ? m[2] : m[1], q: u.replace(new RegExp(`^\\s*(?:user\\s*)?${QT}\\s*:`, 'i'), '').trim() };
    // "Use the following pieces of retrieved context to answer the question. …", an empty line, and then the texts without a label
    if ((m = /^[^\n]*\b(?:use|using|based on|given|with|from)\b[^\n]{0,80}\b(?:context|documents|passages|excerpts|information)\b[^\n]*(?:\n[ \t]*\S[^\n]*)*\n[ \t]*\n([\s\S]{20,})$/i.exec(s))) return { ctx: m[1], q: u.trim() };
    return null;
  };
  const DONT = "I don't know. The documents I was given don't contain information about this."; const honestIn = t => /don.?t know|do not know|cannot answer|can.?t answer|not (?:in|part of) the/i.test(t);
  // a question about a price can only be answered from a text that has one
  const noPrice = (q, ctx) => /\b(?:costs?|prices?|expensive)\b/i.test(q) && !/\b(?:costs?|prices?|EUR|USD|INR|GBP|euros?|dollars?)\b|[€$₹£]/i.test(ctx);
  // hist = the messages before this one: "And when does it close?" is completed first; thanks and greetings need no context
  AIC.rag = (user, sys, hist) => {
    const text = ragText(user, sys, hist); if (!text) return text; const pt = AIC.ragParts(user, sys), u = String(user || ''); const at = pt && pt.ctx ? u.indexOf(pt.ctx) : -1;
    // the instructions stand in the system message or around the texts: "Answer in the following language: Italian"
    const rules = `${sys || ''}\n${at >= 0 ? `${u.slice(0, at)}\n${u.slice(at + pt.ctx.length)}` : u}`; const l = /\b(?:answer|respond|reply)\b[^.\n:]{0,40}?\bin (?:the following language\s*:\s*)?(German|French|Spanish|Hindi|Italian|Japanese)\b/i.exec(rules);
    return FakeLLM.closed(l && FakeLLM.inLang ? FakeLLM.inLang(text, l[1], pt.q) : text, rules);
  };
  const ragText = (user, sys, hist) => {
    if (typeof HSQL_ragAnswer === 'undefined' || !HSQL_ragAnswer) return null;
    const pt = AIC.ragParts(user, sys); if (!pt || !pt.q) return null; const honest = honestIn(`${sys || ''}\n${user || ''}`); if (FakeLLM.smallTalk && FakeLLM.smallTalk(pt.q)) return null;
    if ((hist || []).length && FakeLLM.standalone) pt.q = FakeLLM.standalone(pt.q.trim().split('\n')[0], hist);
    let ctx = pt.ctx.trim(); if (!ctx || noPrice(pt.q, ctx)) return honest ? DONT : ctx ? 'The given context does not contain information about this question, so I cannot answer it.' : null;
    // ' '.join(str(rows)) in SAP's HANA tutorial spaces out every character: join them again
    const tk = ctx.split(/\s+/); if (tk.length > 20 && tk.filter(t => t.length === 1).length > tk.length * .9) ctx = ctx.split(/ {3}/).map(w => w.replace(/ /g, '')).join(' ');
    ctx = ctx.replace(/[\[\]()]/g, ' ').replace(/(^|[\s,])\d+,\s*['"]/g, '$1').replace(/['"]\s*(,|$)/g, ' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    const n = (/(\w+)\s+sentences?/i.exec(sys) || [])[0] || 'two sentences';
    const text = HSQL_ragAnswer(`Answer in ${n}. context: ${ctx} question: ${pt.q.trim().split('\n')[0]}`) || '';
    return (/does not contain information|context is empty/.test(text) && honest ? DONT : text) || null;
  };
  // texts for an embedding model, masked like a prompt; with pseudonymization a name has the same placeholder in all of them
  AIC.maskTexts = (texts, mp) => {
    const cfg = AIC.maskCfg(mp); if (cfg.error) return cfg; const st = { n: {}, map: [] }; const hits = {};
    return { texts: texts.map(t => { const r = O().mask(String(t), cfg, st); Object.entries(r.hits).forEach(([k, n]) => { hits[k] = (hits[k] || 0) + n; }); return r.text; }), hits };
  };
  const content = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : String(c || '');
  // a template or a configuration from the prompt registry: by ID, or by scenario, name and version. scope is tenant
  // (the default) or resource_group; the second one looks only at the templates of the request's resource group.
  const byRef = (list, ref, rg, id) => (list || []).find(t => (ref.id ? id(t, ref.id) : t.name === ref.name && t.scenario === ref.scenario && t.version === ref.version) && ((ref.scope || 'tenant') === 'resource_group' ? t.rg === rg : t.access === 'Tenant' || t.managedBy === 'declarative' || (!ref.scope && ref.id && t.rg === rg)));
  AIC.templateByRef = (ref, rg) => byRef(((typeof S !== 'undefined' && S.ai) || {}).templates, ref || {}, rg, (t, i) => t.id === i || (t.revs || []).some(r => r.id === i));
  const refName = r => r.id ? r.id : `${r.scenario || '-'}/${r.name || '-'}:${r.version || '-'}`;
  /* v2 with fallbacks (SAP Help "Orchestration with Fallbacks"): config.modules can be a list of module sets in order of preference.
     The next set runs when the model of the one before is not supported here (region, model restriction), or after 408, 429 and
     5xx errors; any other error fails the request. The answer lists the skipped sets in intermediate_failures. */
  AIC.orchestrate = (body, rg, v, dep) => {
    seeded(); body = body || {}; let extra;
    if (v === 2 && body.config_ref) {
      const saved = AIC.savedConfig(body.config_ref); if (!saved) return [404, { error: { request_id: guid(), code: 404, message: `Orchestration config ${refName(body.config_ref)} not found.`, location: 'Request Body' } }];
      const parts = (body.config || {}).modules; extra = { ref: refName(body.config_ref), changed: Object.keys(parts || {}) }; body = Object.assign({}, body, { config: { modules: AIC.withParts(saved.modules, parts) } });
    }
    const list = v === 2 && body.config && Array.isArray(body.config.modules) ? body.config.modules : null;
    if (!list) return one(body, rg, v, dep, extra);
    if (!list.length) return [400, { error: { request_id: guid(), code: 400, message: 'config.modules is empty: add at least one set of modules.', location: 'Request Body' } }];
    const failures = []; let last = 400;
    for (const mods of list) {
      const tried = failures.map(f => f.model);
      const [st, js, head] = one(Object.assign({}, body, { config: Object.assign({}, body.config, { modules: mods || {} }) }), rg, v, dep, Object.assign({ fallback: failures.length, tried }, extra));
      if (st === 200) { if (failures.length) js.intermediate_failures = failures.map(f => f.out); return head ? [st, js, head] : [st, js]; }
      const e = js.error || js; last = st;
      failures.push({ model: (((mods || {}).prompt_templating || {}).model || {}).name || '', out: { code: e.code, message: e.message, location: e.location, headers: { 'Content-Type': 'application/json' } }, rid: e.request_id });
      if (!(/ not supported\.$/.test(e.message) || st === 408 || st === 429 || st >= 500)) break;
    }
    return [last, { error: failures.map(f => Object.assign({ request_id: f.rid }, f.out, { message: `${f.out.code} - ${f.out.location}: ${f.out.message}` })) }];
  };
  /* the response objects of SAP Cloud SDK for AI (JavaScript) over an answer of the API: for programs in the terminal and for CAP */
  const thoughtsOf = m => { const l = ((m || {}).reasoning_content || []).map(b => b.content).filter(Boolean); return l.length ? l : undefined; };
  AIC.sdkResponse = data => {
    const fr = data.final_result || data.orchestration_result || {}; const inter = data.intermediate_results || data.module_results; const ch = (i = 0) => (fr.choices || [])[i] || {}; const msg = i => ch(i).message || {};
    return { data, _data: data, rawResponse: { status: 200, statusText: 'OK', headers: { 'content-type': 'application/json', 'x-request-id': data.request_id }, data }, findChoiceByIndex: i => (fr.choices || []).find(c => c.index === i), getFinishReason: i => ch(i).finish_reason, getTokenUsage: () => fr.usage,
      getContent: i => { if (ch(i).finish_reason === 'content_filter') throw new Error('Content generated by the LLM was filtered by the output filter. Please try again with a different prompt or filter configuration.'); return msg(i).content; },
      getAssistantMessage: i => ch(i).message, getAllMessages: i => [...((inter || {}).templating || []), ch(i).message].filter(Boolean), getToolCalls: i => msg(i).tool_calls, getRefusal: i => msg(i).refusal, getReasoningContent: i => thoughtsOf(msg(i)),
      getIntermediateResults: () => inter, getIntermediateFailures: () => data.intermediate_failures, getRequestId: () => data.request_id, getResponse: () => data };
  };
  // the answer in pieces. pause() returns a promise and lies between two pieces, an AbortSignal ends the stream without an error
  AIC.sdkStream = (r, { pause, signal } = {}) => {
    const words = String(r.getContent() || '').split(/(?<=\s)/).filter(Boolean); const thoughts = (r.getReasoningContent && r.getReasoningContent()) || []; const from = r._data.final_result || r._data; let ended = false;
    const chunk = (delta, end) => {
      const c = Object.assign({ id: from.id, object: 'chat.completion.chunk', created: from.created, model: from.model, choices: [{ index: 0, delta, finish_reason: end ? r.getFinishReason() : null }] }, end ? { usage: r.getTokenUsage() } : {}); const data = r._data.final_result ? { request_id: r._data.request_id, final_result: c } : c;
      return Object.assign({ _data: data, findChoiceByIndex: i => c.choices.find(x => x.index === i), getDeltaContent: () => delta.content, getDeltaToolCalls: () => delta.tool_calls, getFinishReason: () => c.choices[0].finish_reason || undefined, getTokenUsage: () => c.usage },
        r._data.final_result ? { getDeltaReasoningContent: () => delta.reasoning_content && delta.reasoning_content.map(b => b.content), getIntermediateResults: () => (end ? r.getIntermediateResults() : undefined), getCitations: () => undefined } : {});
    };
    async function* chunks() {
      const l = [...thoughts.map(content => ({ reasoning_content: [{ content }] })), ...words.map(content => ({ content })), r.getToolCalls() ? { tool_calls: r.getToolCalls().map((t, index) => Object.assign({ index }, t)) } : {}];
      for (let i = 0; i < l.length; i++) { if (pause) await pause(); if (signal && signal.aborted) return; if (i === l.length - 1) ended = true; yield chunk(l[i], i === l.length - 1); }
    }
    const after = f => (...a) => (ended && f ? f(...a) : undefined); // known only at the end of the stream
    return { stream: { async *toContentStream() { for await (const c of chunks()) if (c.getDeltaContent()) yield c.getDeltaContent(); }, [Symbol.asyncIterator]: chunks },
      getFinishReason: after(r.getFinishReason), getTokenUsage: after(r.getTokenUsage), getToolCalls: after(r.getToolCalls), getReasoningContent: after(r.getReasoningContent), getIntermediateResults: after(r.getIntermediateResults) };
  };
  // the answers of the clients of @sap-ai-sdk/foundation-models: AzureOpenAiChatClient and AzureOpenAiEmbeddingClient
  AIC.sdkVectors = data => { const id = guid(); return { _data: data, data, rawResponse: { status: 200, headers: { 'x-request-id': id }, data }, getEmbedding: (i = 0) => (data.data[i] || {}).embedding, getEmbeddings: () => data.data.map(x => x.embedding), getRequestId: () => id }; };
  AIC.sdkChat = data => {
    const ch = (i = 0) => (data.choices || [])[i] || {}; const msg = i => ch(i).message || {};
    const id = guid(); return { data, _data: data, rawResponse: { status: 200, headers: { 'x-request-id': id }, data }, getRequestId: () => id, findChoiceByIndex: i => (data.choices || []).find(c => c.index === i), getContent: i => { if (ch(i).finish_reason === 'content_filter') throw new Error('Content generated by the LLM was filtered by the content filter. Please try again with a different prompt.'); return msg(i).content; },
      getFinishReason: i => ch(i).finish_reason, getTokenUsage: () => data.usage, getToolCalls: i => msg(i).tool_calls, getRefusal: i => msg(i).refusal, getAssistantMessage: i => ch(i).message };
  };
  /* the configuration of the SDK's OrchestrationClient as the API wants it: one module set, a list of them (fallbacks) or a reference to a saved
     configuration. The messages of a request follow the template, with a reference they go into the history */
  const entity = e => (typeof e === 'string' ? { type: e } : e);
  const sdkModules = (c, messages) => {
    const pt = c.promptTemplating || (c.llm ? { model: { name: c.llm.model_name || c.llm.name, params: c.llm.model_params }, prompt: c.templating } : null);
    if (!pt || !pt.model || !pt.model.name) throw new Error("The 'promptTemplating.model.name' property is required, for example { promptTemplating: { model: { name: 'gpt-5-mini' } } }.");
    const prompt = typeof pt.prompt === 'string' ? { template: [{ role: 'user', content: pt.prompt }] } : Array.isArray(pt.prompt) ? { template: pt.prompt } : Object.assign({}, pt.prompt || {}); if (!prompt.template_ref) prompt.template = [...(prompt.template || []), ...messages];
    const mods = { prompt_templating: { prompt, model: Object.assign({ name: pt.model.name, version: pt.model.version || 'latest', params: pt.model.params || {} }, pt.model.drop_unsupported_params != null ? { drop_unsupported_params: pt.model.drop_unsupported_params } : {}) } };
    if (c.masking) mods.masking = { providers: (c.masking.masking_providers || c.masking.providers || []).map(x => Object.assign({}, x, { entities: (x.entities || []).map(entity) })) };
    ['filtering', 'grounding', 'translation'].forEach(k => { if (c[k]) mods[k] = c[k]; }); return mods;
  };
  AIC.sdkBody = (config, request) => {
    const c = typeof config === 'string' ? JSON.parse(config) : config; const q = request || {}; const more = q.messages || [];
    const isRef = !Array.isArray(c) && !c.promptTemplating && !c.llm && (c.id || (c.scenario && c.name && c.version)); const byRef = isRef || [].concat(c).some(x => (((x.promptTemplating || {}).prompt || {}).template_ref));
    const rest = { placeholder_values: Object.assign({}, q.placeholderValues || q.inputParams || {}), messages_history: [...(q.messagesHistory || []), ...(byRef ? more : [])] };
    const o = c.overrideConfig; // the parts that differ from the stored configuration
    if (isRef) return Object.assign({ config_ref: c.id ? { id: c.id } : { scenario: c.scenario, name: c.name, version: c.version } }, o ? { config: Object.assign({ modules: o.modules || {} }, o.stream ? { stream: o.stream } : {}) } : {}, rest);
    return Object.assign({ config: { modules: Array.isArray(c) ? c.map(x => sdkModules(x, more)) : sdkModules(c, more) } }, rest);
  };
  // OrchestrationEmbeddingClient: its request and its answer
  AIC.sdkEmbedBody = (config, request = {}) => {
    const m = ((config || {}).embeddings || {}).model || {}; const mk = config.masking && (config.masking.masking_providers || config.masking.providers);
    return { config: { modules: Object.assign({ embeddings: { model: Object.assign({ name: m.name, version: m.version || 'latest' }, m.params ? { params: m.params } : {}) } }, mk ? { masking: { providers: mk.map(x => Object.assign({}, x, { entities: (x.entities || []).map(entity) })) } } : {}) }, input: { text: request.input, type: request.type || 'text' } };
  };
  AIC.sdkEmbeddings = data => ({ response: { status: 200, headers: {}, data }, getEmbeddings: () => data.final_result.data, getTokenUsage: () => data.final_result.usage, getIntermediateResults: () => data.intermediate_results });

  /* ---------- embeddings: of a deployment (/embeddings) and of the orchestration service (/v2/embeddings) ---------- */
  /* a vector with fewer numbers: a model that is trained for it keeps the meaning in the first numbers. The words of the practice vectors lie all over the
     vector, so here the rest is added to the first n numbers instead of cut off. The length is 1 again */
  AIC.shorter = (v, n) => { if (n >= v.length) return v; const x = new Array(n).fill(0); v.forEach((y, i) => { x[i % n] += y; }); const l = Math.sqrt(x.reduce((s, y) => s + y * y, 0)) || 1; return x.map(y => y / l); };
  const tokensOf = l => l.reduce((n, t) => n + Math.ceil(t.length / 4), 0);
  const vectors = (texts, id, type, { dimensions, encoding_format } = {}) => texts.map(t => {
    let v = Array.from(EMB.embed(t, id, /^query$/i.test(type || '') ? 'QUERY' : 'DOCUMENT')); if (dimensions) v = AIC.shorter(v, +dimensions);
    return encoding_format === 'base64' ? btoa(String.fromCharCode(...new Uint8Array(new Float32Array(v).buffer))) : v;
  });
  const badDims = (id, d) => (d != null && !(+d >= 1 && +d <= EMB.dim(id)) ? `Invalid value for 'dimensions': ${d}. The model ${id} returns up to ${EMB.dim(id)} numbers.` : '');
  AIC.embeddings = (body, rg) => {
    const rid = guid(); const fail = (code, loc, message) => [code, { error: { request_id: rid, code, message, location: loc, intermediate_results: {} } }];
    const mods = (body.config || {}).modules || {}; const mc = (mods.embeddings || {}).model || {}; if (!mc.name) return fail(400, 'Request Body', "'config.modules.embeddings.model.name' is a required property");
    const m = [...MODELS, ...ALL_MODELS].find(x => x.id === mc.name || x.key === mc.name); if (!m || !m.caps.includes('Embedding')) return fail(400, 'Request Body', `Model ${mc.name} not supported.`);
    const inp = [].concat((body.input || {}).text ?? []).map(String); if (!inp.length || inp.some(t => !t)) return fail(400, 'Request Body', "'input.text' must be a non-empty string or a list of them");
    const no = badDims(m.id, (mc.params || {}).dimensions); if (no) return fail(400, 'LLM Module', no);
    const mk = (mods.masking || {}).providers || (mods.masking || {}).masking_providers; const mask = mk && mk.length ? AIC.maskTexts(inp, mk[0]) : null; if (mask && mask.error) return fail(400, 'Request Body', mask.error); const sent = mask ? mask.texts : inp; const n = tokensOf(sent);
    if (window.PR) PR.emit('embed', { rg, model: m.id, n: inp.length, orch: true, masked: !!mask, via: AIC._via || 'api' });
    return [200, Object.assign({ request_id: rid }, mask ? { intermediate_results: { input_masking: { message: 'Embedding input is masked successfully.', data: { masked_input: J(sent), entities_masked: mask.hits } } } } : {},
      { final_result: { object: 'list', data: vectors(sent, m.id, (body.input || {}).type, mc.params || {}).map((embedding, index) => ({ object: 'embedding', index, embedding })), model: m.id, usage: { prompt_tokens: n, total_tokens: n } } })];
  };
  // the content filters as the build functions of the SDK return them. The first argument can be the direction, 'input' or 'output'
  AIC.sdkFilters = (() => {
    const LEVELS = { ALLOW_SAFE: 0, ALLOW_SAFE_LOW: 2, ALLOW_SAFE_LOW_MEDIUM: 4, ALLOW_ALL: 6 }; const arg = (a, b) => (typeof a === 'string' ? b : a) || {}; const on = l => Object.fromEntries([].concat(l).flatMap(x => (typeof x === 'string' ? [x] : Object.keys(x))).map(k => [k, true]));
    return { buildAzureContentSafetyFilter: (a, b) => ({ type: 'azure_content_safety', config: Object.fromEntries(Object.entries(arg(a, b)).map(([k, v]) => [k.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase(), v in LEVELS ? LEVELS[v] : v])) }),
      buildLlamaGuard38BFilter: (a, b) => ({ type: 'llama_guard_3_8b', config: on(arg(a, b)) }),
      buildGraniteGuardian41Filter: (cats, o) => { if (!Array.isArray(cats) || !cats.length) throw new Error('Cannot create a Granite Guardian filter without categories: pass at least one, for example ["harm"].'); return { type: 'granite_guardian_4_1', config: Object.assign({}, o && o.enable_reasoning != null ? { enable_reasoning: !!o.enable_reasoning } : {}, { categories: on(cats) }) }; } };
  })();
  function one(body, rg, v, dep, extra) {
    const o = O(); const n = norm(body, v); const rid = guid(); const inter = {};
    const fail = (code, loc, msg) => [code, v === 1 ? { request_id: rid, code, message: `${loc}: ${msg}`, location: loc, module_results: inter } : { error: { request_id: rid, code, message: msg, location: loc, intermediate_results: inter } }];
    if (n.ref) {
      const t = AIC.templateByRef(n.ref, rg); if (!t) return fail(404, 'Prompt Templating', `Prompt template ${refName(n.ref)} not found${(n.ref.scope || 'tenant') === 'tenant' ? ' for the tenant. A template that was saved for one resource group needs "scope": "resource_group"' : ` in resource group ${rg}`}.`);
      const rv = n.ref.id && (t.revs || []).find(r => r.id === n.ref.id) || t; n.tmpl = (rv.messages || t.messages || []).map(m => ({ role: m.role, content: m.content })); n.defaults = Object.assign({}, rv.defaults || t.defaults || {}, n.defaults);
      const parse = x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } }; const rf = parse(rv.rf); if (!n.rf && rf) n.rf = rf.type ? rf : { type: 'json_schema', json_schema: rf }; if (!n.tools.length && (rv.tools || []).length) n.tools = rv.tools.map(parse).filter(Boolean);
    }
    if (!n.tmpl.length) return fail(400, 'Prompt Templating', 'The template is empty: add at least one message.');
    const mod = [...MODELS, ...ALL_MODELS].find(x => x.id === n.model || x.key === n.model);
    if (!n.model) return fail(400, 'LLM Module', 'The model name is missing.');
    // a model that this region does not offer, or that the deployment's model restriction excludes
    if (!mod) return fail(400, 'Request Body', `Model ${n.model} not supported.`);
    const refused = window.LP && LP.modelRefused && dep ? LP.modelRefused(dep, (mod || {}).id || n.model, n.version || (mod || {}).version) : ''; if (refused) return fail(400, 'Request Body', refused);
    const vals = Object.assign({}, n.defaults, n.vals);
    const mp = n.mask && (n.mask.masking_providers || n.mask.providers || [])[0]; const mcfg = mp ? AIC.maskCfg(mp) : null; if (mcfg && mcfg.error) return fail(400, 'Request Body', mcfg.error);
    const mst = mp ? { n: {}, map: [], method: mcfg.method } : null; const files = AIC.filesOf(n.hist.concat(n.tmpl));
    if (mp && files.length && !/^(anonymization|skip)$/.test(mp.mask_file_input_method || '')) return fail(400, 'Request Body', 'The prompt has a file and masking is on: set mask_file_input_method of the masking provider to "anonymization" or "skip".');
    // grounding
    let chunks = []; let gq = '';
    if (n.g) {
      if (!gOk(rg)) return fail(400, 'Grounding Module', `Document grounding is not enabled for resource group ${rg}.`);
      const asks = n.g.input.map(k => vals[k] ?? '').join(' '); const qtext = mst && (mp.mask_grounding_input || {}).enabled ? o.mask(asks, mcfg, mst).text : asks; gq = qtext;
      if (n.g.input.some(k => vals[k] == null)) return fail(400, 'Grounding Module', `Missing value for grounding input ${n.g.input.find(k => vals[k] == null)}`);
      const found = AIC.ground(qtext, n.g.filters, rg); chunks = found.flatMap(x => x.chunks);
      vals[n.g.output] = AIC.groundText(found, n.g.meta);
      if (!AIC._quiet) AIC.lastGround = { q: qtext, n: chunks.length, docs: [...new Set(chunks.map(c => c.doc))] };
      inter.grounding = { message: 'grounding result', data: { grounding_query: 'grounding call', grounding_result: vals[n.g.output] } };
    }
    const miss = o.vars ? o.vars(J(n.tmpl)).filter(k => vals[k] == null) : [];
    if (miss.length) return fail(400, 'Prompt Templating', `Missing value for the template variable(s): ${miss.join(', ')}`);
    let msgs = n.hist.map(m => ({ role: m.role, content: content(m.content) })).concat(n.tmpl.map(m => ({ role: m.role, content: o.fill(content(m.content), vals) })));
    const omedia = FakeLLM.mediaParts ? [...n.tmpl].reverse().filter(m => m.role === 'user').slice(0, 1).flatMap(m => FakeLLM.mediaParts(m.content)).map(x => x.url ? Object.assign(x, { url: o.fill(x.url, vals) }) : x) : [];
    const rawAll = n.hist.concat(n.tmpl); inter.templating = msgs.map((m, i) => { const { tool_calls, tool_call_id, reasoning_content } = rawAll[i]; return Object.assign({ role: m.role, content: m.content }, reasoning_content && { reasoning_content }, tool_calls && { tool_calls }, tool_call_id && { tool_call_id }); });
    // input translation (SAP Document Translation): to English before the model
    const tin = n.tr && n.tr.in; const tout = n.tr && n.tr.out;
    if (tin && tin.target_language) { const src = tin.source_language || (o.detect ? o.detect(msgs.filter(m => m.role === 'user').map(m => m.content).join(' ')) : 'auto');
      if (/^en/i.test(tin.target_language) && o.toEnglish) msgs = msgs.map(m => ({ role: m.role, content: o.toEnglish(m.content, src) }));
      inter.input_translation = { message: `Input to LLM is translated successfully from ${src} to ${tin.target_language}.`, data: { source_language: src, target_language: tin.target_language } }; }
    // masking
    if (mp) { const hits = {};
      msgs = msgs.map(m => { const r = o.mask(m.content, mcfg, mst); Object.entries(r.hits).forEach(([k, x]) => { hits[k] = (hits[k] || 0) + x; }); return { role: m.role, content: r.text }; });
      inter.input_masking = { message: 'Input to LLM is masked successfully.', data: { masked_template: J(msgs), entities_masked: hits } }; }
    // the content of a text file follows the message, masked when that is wanted
    const read = files.filter(f => f.text); const closed = files.filter(f => !f.text); const asker = [...msgs].reverse().find(x => x.role === 'user');
    if (asker) read.forEach(f => { asker.content += `\n\n${read.length > 1 ? `${f.name}:\n` : ''}${mst && mp.mask_file_input_method === 'anonymization' ? o.mask(f.text, mcfg, mst).text : f.text}`; });
    // input filtering
    const BLOCKED = 'Filtering module blocked content: content violated a configured category.'; const flist = dir => ((n.filt || {})[dir] || {}).filters || [];
    const fi = flist('input').length > 0; const fo = flist('output').length > 0;
    if (fi) { const r = o.screen(msgs, flist('input'), 'input'); if (r.err) return fail(400, 'Request Body', r.err); inter.input_filtering = { message: r.blocked ? BLOCKED : 'Input filter passed successfully.', data: r.data }; if (r.blocked) return fail(400, 'Filtering Module - Input Filter', BLOCKED); }
    // the model
    // a prompt without a user message: the model answers its last message
    let li = -1; msgs.forEach((m, i) => { if (m.role === 'user') li = i; }); if (li < 0 && msgs.length && msgs[msgs.length - 1].role === 'system') li = msgs.length - 1;
    const sys = [...new Set(msgs.filter((m, i) => m.role === 'system' && i !== li).map(m => m.content))].join('\n');
    const prompt = li >= 0 ? msgs[li].content : ''; const talk = upToTools(msgs, m => m.content); const history = msgs.filter((m, i) => i !== li && m.role !== 'system');
    const bad = FakeLLM.strictErrs(n.tools, n.rf && n.rf.json_schema, n.model); if (bad) return fail(400, 'LLM Module', bad);
    const mdl = mod; const refusedP = ModelParams.error(mdl, n.params); if (refusedP && !n.drop) return fail(400, 'LLM Module', refusedP.message); const gave = Object.keys(n.params); if (refusedP) n.params = ModelParams.drop(mdl, n.params); const dropped = gave.filter(k => !(k in n.params));
    let text; let calls = null; const lastRaw = rawAll[talk.length - 1] || {};
    const plan = n.tools.length && prompt ? FakeLLM.agent.turn(talk.map((m, i) => Object.assign({}, rawAll[i], { content: m.content })), n.tools, { parallel: (n.params || {}).parallel_tool_calls }) : null; // tools of a data service: planned over several turns
    if (plan) { calls = plan.calls || null; if (!calls) text = n.rf && n.rf.type === 'json_schema' && FakeLLM.fromSchema ? J(FakeLLM.fromSchema(n.rf.json_schema.schema, plan.text, sys)) : plan.text; }
    else if (lastRaw.role === 'tool') { // an agent loop: the tool results are in; call a tool that is still missing, or answer from the results
      const names = {}; rawAll.forEach(m => (m.tool_calls || []).forEach(c => { names[c.id] = (c.function || {}).name; }));
      const done = rawAll.filter(m => m.role === 'tool').map(m => ({ n: names[m.tool_call_id] || m.name || 'tool', r: content(m.content) }));
      const left = n.tools.filter(t => !done.some(d => d.n === (t.function || {}).name));
      calls = left.length && FakeLLM.toolCalls ? FakeLLM.toolCalls(done.map(d => d.r).join(' ') + ' ' + prompt, left, { ask: prompt, done: n.tools.map(t => t.function || {}).filter(f => done.some(d => d.n === f.name)) }) : null;
      if (!calls) text = (window.TABAI && TABAI.report && TABAI.report(done, prompt, sys)) || (FakeLLM.toolAnswer && FakeLLM.toolAnswer(prompt, done)) || `Here is what I found for "${String(prompt).slice(0, 120)}":\n\n${done.map(d => `- ${d.n}: ${String(d.r).slice(0, 600)}`).join('\n')}`;
    } else calls = n.tools.length && prompt && FakeLLM.toolCalls ? FakeLLM.toolCalls(prompt, n.tools) : null;
    if (!calls && text == null) {
      const iv = FakeLLM.interviewTask ? FakeLLM.interviewTask(prompt, sys) : ''; // interview questions, also from a job description in the retrieved chunks
      if (n.rf && n.rf.type === 'json_schema' && FakeLLM.fromSchema) text = J(FakeLLM.fromSchema(n.rf.json_schema.schema, prompt, sys));
      else if (iv) text = iv;
      else if (n.g && chunks.length && honestIn(J(n.tmpl)) && noPrice(gq, chunks.map(c => c.text).join(' '))) text = DONT;
      else if (n.g && chunks.length && o.vars(J(n.tmpl)).includes(n.g.output)) { const c = chunks[0]; text = `According to the provided context, ${c.text.replace(/^Section [\d.]+(?: [A-Za-z ]+)?:\s*/, '')}${AIC.groundCite(c, n.g.meta, J(n.tmpl))}${chunks.length > 1 ? `\n\nRelated: ${chunks[1].text}${AIC.groundCite(chunks[1], n.g.meta, J(n.tmpl))}` : ''}`; }
      else if (n.g && !chunks.length) text = honestIn(J(n.tmpl)) ? DONT : 'The provided context does not contain information about this request.';
      else if (omedia.length && FakeLLM.media(omedia, prompt, n.model)) text = FakeLLM.media(omedia, prompt, n.model);
      else text = AIC.rag(prompt, sys, history) || FakeLLM.reply(prompt, { model: (mod || {}).key || n.model, system: sys, history, fmt: !!AIC._quiet, files: closed.length ? closed : undefined }).text;
    }
    const asked = msgs.map(m => m.content).join('\n'); let finish = calls ? 'tool_calls' : 'stop'; let think = calls ? ModelParams.tokens(mdl, n.params, asked) : 0;
    if (!calls) { const r = ModelParams.limit(mdl, n.params, text, asked); text = r.text; think = r.think; if (r.cut) finish = 'length'; }
    // reasoning_effort in the request brings the thoughts back; Anthropic and Google sign them, so that nobody can change them on the way
    const thoughts = n.params.reasoning_effort && ModelParams.thinks(mdl, n.params) ? [Object.assign({ content: FakeLLM.think(prompt, text, sys) }, mdl.provider === 'OpenAI' ? {} : { signature: btoa(`${mdl.id}:${uid()}${uid()}${uid()}`).replace(/=+$/, '') })] : null;
    if (calls) calls = calls.map(c => Object.assign({ id: `call_${uid()}${uid()}`.slice(0, 29), type: 'function' }, c));
    // intermediate_results shows the model's own answer, final_result what is left after filtering, unmasking and translation
    const msgOf = (t, th) => Object.assign(th ? { reasoning_content: th } : {}, { role: 'assistant', content: calls ? '' : t }, calls ? { tool_calls: calls } : {});
    const full = text; const own = { index: 0, message: msgOf(text, thoughts), finish_reason: finish }; const raw = v === 2 ? AIC.ownFinish(mdl, finish) : null;
    if (fo && text) { const r = o.screen([{ role: 'assistant', content: text }], flist('output'), 'output'); if (r.err) return fail(400, 'Request Body', r.err); if (r.blocked) { text = ''; finish = 'content_filter'; } inter.output_filtering = { message: r.blocked ? `Choice 0: ${BLOCKED}` : 'Choice 0: Output filter passed successfully.', data: { choices: [Object.assign({ index: 0 }, r.data)] } }; }
    if (mst && mst.method === 'pseudonymization' && text) { text = o.unmask(text, mst); inter.output_unmasking = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: finish }]; }
    if (mst && mst.method === 'pseudonymization' && calls) calls = calls.map(c => Object.assign({}, c, { function: Object.assign({}, c.function, { arguments: o.unmask((c.function || {}).arguments, mst) }) }));
    if (tout && tout.target_language && text && o.translateOut) { const r = o.translateOut(text, tout.target_language); text = r.text; inter.output_translation = { message: r.ok ? `Output of LLM is translated successfully to ${tout.target_language}.` : `Output kept in its language: no ${tout.target_language} translation for this text in the practice tenant.` }; }
    const msg = msgOf(text, finish !== 'content_filter' && thoughts);
    // tokens: the definitions of the tools and the earlier calls count too
    const ptoks = Math.max(1, Math.round((J(msgs).length + (n.tools.length ? J(n.tools).length + rawAll.reduce((s, m) => s + (m.tool_calls ? J(m.tool_calls).length : 0), 0) : 0)) / 4)); const ctoks = Math.max(think ? 0 : 1, Math.round((full || callText(calls)).length / 4));
    const llm = { id: `chatcmpl-${uid()}${uid()}`, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: mod ? mod.id : n.model, system_fingerprint: 'fp_' + uid(), choices: [Object.assign({ index: 0, message: msg, finish_reason: finish }, raw ? { provider_specific_fields: raw } : {})], usage: ModelParams.usage(ptoks, ctoks, think) };
    const cache = AIC._quiet ? null : AIC.promptCache(mdl, rg, AIC.cacheParts(n.tools, rawAll, t => o.fill(t, vals))); if (cache) llm.usage.prompt_tokens_details = Object.fromEntries(Object.entries(cache).map(([k, x]) => [k, Math.min(x, ptoks)]));
    inter.llm = Object.assign({}, llm, { choices: [own] });
    if (window.PR && !AIC._quiet) PR.emit('orch-api', { ...(extra || {}), tpl: n.ref ? refName(n.ref) : '', answer: String(text || '').slice(0, 600), calls: (calls || []).map(c => (c.function || {}).name), via: AIC._via || 'api', vars: Object.keys(n.vals || {}), method: mp ? mp.method : '', translation: !!((body.config && body.config.modules && body.config.modules.translation) || ((body.orchestration_config || {}).module_configurations || {}).input_translation_module_config), v, rg, model: n.model, grounding: !!n.g, gr: n.g ? AIC.groundEvt(n.g.filters, n.g.meta, chunks) : null, masking: !!mp, filtering: !!(fi || fo), text: J(n.tmpl).slice(0, 2000), rf: (n.rf || {}).type || '', effort: n.params.reasoning_effort || '', drop: !!n.drop, filters: flist('input').concat(flist('output')).map(f => f.type), toolPrompt: !!(window.BFCL && BFCL.MARK.test(sys)), json: (() => { try { const v = JSON.parse(String(text || '').trim().replace(/^```\w*\n?|```$/g, '')); return !!v && typeof v === 'object'; } catch (e) { return false; } })(), ok: true });
    const head = dropped.length ? { 'x-orchestration-dropped-model-params': dropped.join(', ') } : undefined;
    return v === 1 ? [200, { request_id: rid, module_results: inter, orchestration_result: llm }, head] : [200, { request_id: rid, intermediate_results: inter, final_result: llm }, head];
  };
})();
