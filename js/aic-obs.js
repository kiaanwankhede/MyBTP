/* SAP AI Core: inference observability (/v2/observability) and batch consumption (/v2/llm-batch-service/v1/batches).
   - Observability: an inference request to an orchestration or foundation-model deployment with the header
     ai-inference-observability-persistence-mode (full | metadata) is recorded; the response gets the header ai-inference-id.
     In full mode the request, the response and later feedback go to the S3 object store of ai-object-store-secret-name.
     Labels come from ai-inference-observability-labels (k=v,k2=v2) or POST .../labels; delete requests remove metadata only.
   - Batch consumption: a JSONL file in the object store (ai://<secret>/<path>.jsonl) is processed in the background;
     output.jsonl (and error.jsonl for failed lines) is written to <output uri><batch id>/. The status moves on the clock. */
'use strict';
(function () {
  const AIC = window.AIC; if (!AIC) return;
  const ai = () => S.ai; const J = o => JSON.stringify(o); const nowIso = () => new Date().toISOString();
  const err = (code, message) => [code, { error: { code: String(code), message } }];
  const hget = (h, n) => { const k = Object.keys(h || {}).find(x => x.toLowerCase() === n.toLowerCase()); return k ? String(h[k]) : ''; };
  const OS = () => AIC.os;
  const osType = s => String((s && s.type) || 'S3');

  /* ======================= inference observability ======================= */
  const store = () => { const a = ai(); a.obs = a.obs || { inf: [], del: [] }; return a.obs; };
  const LABEL_RE = /^ext\.ai\.sap\.com\//;
  // have: the labels that the record already has. SAP Help: only new labels can be added, an existing key is rejected
  function labelErr(list, have) {
    for (const l of list) {
      if (!l || typeof l.key !== 'string' || l.value == null) return 'Each label needs a key and a value';
      if (!LABEL_RE.test(l.key)) return `Label key ${l.key} must start with the prefix ext.ai.sap.com/`;
      if (l.key.length > 64 || String(l.value).length > 64) return `Label ${l.key}: keys and values must not exceed 64 characters`;
      if (!/^[A-Za-z0-9./-]+$/.test(l.key) || !/^[A-Za-z0-9./-]*$/.test(String(l.value))) return `Label ${l.key}: only letters, numbers and the characters - . / are permitted`;
    }
    const keys = new Set((have || []).map(x => x.key)); const twice = list.find(l => keys.has(l.key)); if (twice) return `Label ${twice.key} already exists. Only new labels can be added to an inference`; list.forEach(l => keys.add(l.key));
    if (keys.size > 16) return 'An inference can have at most 16 labels';
    return '';
  }
  const parseLabels = h => String(h || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return i < 0 ? { key: x, value: '' } : { key: x.slice(0, i).trim(), value: x.slice(i + 1).trim() }; });
  const isInference = p => /^\/v2\/inference\/deployments\/[^/]+\/(v2\/)?(completion|chat\/completions|embeddings)$/.test(p) || /^\/v2\/inference\/deployments\/[^/]+\/models\/[^/]+:generateContent$/.test(p);

  // before the inference: check the observability headers (nothing is recorded without them)
  function pre(path, headers, rg) {
    const mode = hget(headers, 'ai-inference-observability-persistence-mode').trim().toLowerCase(); if (!mode || !isInference(path)) return null;
    if (!['full', 'metadata'].includes(mode)) return err(400, `Invalid value ${mode} for header ai-inference-observability-persistence-mode: use full or metadata`);
    const sec = hget(headers, 'ai-object-store-secret-name').trim();
    if (mode === 'full') {
      if (!sec) return err(400, 'Persistence mode full needs the header ai-object-store-secret-name: the object store secret where the request, the response and feedback are stored');
      const s = OS().secret(sec, rg); if (!s) return err(400, `Object store secret ${sec} not found in resource group ${rg || 'default'}`);
      if (!/^s3$/i.test(osType(s))) return err(400, `Object store secret ${sec} is of type ${osType(s)}: inference observability supports only S3 object stores`);
    }
    const lb = parseLabels(hget(headers, 'ai-inference-observability-labels')); const le = lb.length ? labelErr(lb, []) : ''; if (le) return err(400, le);
    return null;
  }
  // after the inference: record it and return the ai-inference-id header
  function after(path, headers, rg, reqBody, st, res, xh) {
    const mode = hget(headers, 'ai-inference-observability-persistence-mode').trim().toLowerCase(); if (!mode || !isInference(path)) return [st, res, xh];
    const seg = path.split('/').filter(Boolean); const depId = seg[3]; const d = ai().deployments.find(x => x.id === depId) || {}; const c = ai().configs.find(x => x.id === d.config) || {};
    const orch = /\/completion$/.test(path); const r = res || {};
    const llm = r.final_result || r.orchestration_result || (r.choices ? r : null) || {};
    const tpl = reqBody && ((((reqBody.config || {}).modules || {}).prompt_templating || {}).model || ((reqBody.orchestration_config || {}).module_configurations || {}).llm_module_config);
    const modelName = orch ? ((tpl && (tpl.name || tpl.model_name)) || String(llm.model || '')) : ((c.params || {}).modelName || String(llm.model || r.modelVersion || ''));
    const modelVersion = orch ? ((tpl && (tpl.version || tpl.model_version)) || 'latest') : ((c.params || {}).modelVersion || 'latest');
    const u = llm.usage || {}; const um = r.usageMetadata || {};
    const id = guid(); const sec = hget(headers, 'ai-object-store-secret-name').trim();
    const rec = { id, source: orch ? 'orchestration' : 'llmaccess', rg: rg || 'default', deploymentId: depId, modelName, modelVersion, streaming: !!(reqBody && reqBody.stream), responseHttpCode: st,
      inputTokens: u.prompt_tokens ?? um.promptTokenCount ?? 0, outputTokens: u.completion_tokens ?? um.candidatesTokenCount ?? 0, latency: +(orch ? 1.5 + Math.random() * 8 : 300 + Math.random() * 900).toFixed(orch ? 6 : 3),
      mode, createdAt: nowIso(), secret: mode === 'full' ? sec : '', labels: parseLabels(hget(headers, 'ai-inference-observability-labels')), feedback: [] };
    if (mode === 'full') { rec.request = reqBody; rec.response = res; osWrite(rec, 'request.json', reqBody); osWrite(rec, 'response.json', res); }
    store().inf.push(rec); save();
    if (window.PR) PR.emit('obs-record', { id, mode, source: rec.source, secret: rec.secret, labels: rec.labels.map(l => `${l.key}=${l.value}`), model: modelName, via: AIC._via || 'api' });
    return [st, res, Object.assign({}, xh || {}, { 'ai-inference-id': id })];
  }
  function osWrite(rec, file, data) { const s = rec.secret && OS().secret(rec.secret, rec.rg); if (!s || !s.bucket) return;
    OS().put(s.bucket, [s.path, 'inference-observability', rec.rg, rec.id, file].filter(Boolean).join('/'), J(data, null, 2), { ct: 'application/json' }); }
  // records of other apps, with their payloads in the object store (practice exercises)
  const add = list => { list.forEach(rec => { store().inf.push(rec); if (rec.mode === 'full') { osWrite(rec, 'request.json', rec.request); osWrite(rec, 'response.json', rec.response); } }); store().inf.sort((a, b) => a.createdAt < b.createdAt ? -1 : 1); save(); };
  // delete requests complete a few seconds after they were submitted; then the matching metadata goes
  const DEL_MS = 4000;
  function tick() { const o = store(); let ch = false;
    o.del.filter(x => x.status !== 'COMPLETED' && Date.now() - Date.parse(x.submittedAt) >= DEL_MS).forEach(x => {
      const before = o.inf.length; o.inf = o.inf.filter(i => !(i.rg === x.rg && matches(i, x.filters))); x.deleted = before - o.inf.length;
      x.status = 'COMPLETED'; x.completedAt = new Date(Date.parse(x.submittedAt) + DEL_MS).toISOString(); ch = true; });
    if (ch) save(); }
  function matches(i, f) {
    const sel = f.labelSelectors || []; if (sel.some(s => !(i.labels || []).some(l => l.key === s.key && String(l.value) === String(s.value)))) return false;
    const t = Date.parse(i.createdAt); const from = f.startTime || f.from || f.createdAfter; const to = f.endTime || f.to || f.createdBefore;
    if (from && t < Date.parse(from)) return false; if (to && t > Date.parse(to)) return false; return true;
  }
  const infOut = (i, full) => { const o = { id: i.id }; if (i.labels.length) o.labels = i.labels.map(l => ({ key: l.key, value: l.value }));
    Object.assign(o, { source: i.source, resourceGroup: i.rg, deploymentId: i.deploymentId, modelName: i.modelName, modelVersion: i.modelVersion });
    if (i.streaming) o.streaming = true; Object.assign(o, { responseHttpCode: i.responseHttpCode, inputTokens: i.inputTokens, outputTokens: i.outputTokens, latency: i.latency });
    if (i.mode === 'full') { o.request = i.request; o.response = i.response; }
    o.createdAt = i.createdAt; if (i.secret) o.objectStoreSecretName = i.secret; if (full !== false && i.feedback.length) o.feedback = i.feedback.map(f => ({ content: f.content }));
    return o; };
  const delOut = (x, withId) => Object.assign({ status: x.status, filters: x.filters, submittedAt: x.submittedAt }, x.completedAt ? { completedAt: x.completedAt } : {}, withId ? { id: x.id } : {});

  function obsApi(method, s, rg, body, q) {
    tick(); const o = store(); rg = rg || 'default'; const mine = o.inf.filter(i => i.rg === rg);
    if (s[0] === 'inferences') {
      if (!s[1]) {
        if (method !== 'GET') return err(405, 'Method not allowed');
        let l = mine; const sels = q.getAll('labelSelector').flatMap(x => x.split(',')).filter(Boolean).map(x => { const i = x.indexOf('='); return i < 0 ? { key: x } : { key: x.slice(0, i), value: x.slice(i + 1) }; });
        if (sels.length) l = l.filter(i => sels.every(sl => (i.labels || []).some(lb => lb.key === sl.key && (sl.value === undefined || String(lb.value) === sl.value))));
        const top = +q.get('$top') || 0; const skip = +q.get('$skip') || 0; const page = l.slice().reverse().slice(skip, top ? skip + top : undefined);
        if (window.PR) PR.emit('obs-list', { sel: sels.map(x => `${x.key}=${x.value ?? ''}`), count: l.length, via: AIC._via || 'api' });
        return [200, { count: l.length, resources: page.map(i => infOut(i)) }];
      }
      const i = mine.find(x => x.id === s[1]); if (!i) return err(404, `Inference ${s[1]} not found in resource group ${rg}`);
      if (!s[2]) { if (method === 'GET') return [200, infOut(i, false)]; return err(405, 'Method not allowed'); }
      if (s[2] === 'feedback') {
        if (method === 'GET') return [200, { count: i.feedback.length, resources: i.feedback.map(f => ({ content: f.content })) }];
        if (method === 'POST') {
          if (i.mode !== 'full') return err(400, 'Feedback is supported only for inferences recorded with persistence mode full');
          const list = Array.isArray(body) ? body : [body]; if (!list.length || list.some(f => !f || f.content == null || f.content === '')) return err(400, 'The body is a list of feedback entries: [{"content": ...}]');
          list.forEach(f => i.feedback.push({ content: f.content, t: nowIso() })); osWrite(i, 'feedback.json', i.feedback.map(f => ({ content: f.content, createdAt: f.t }))); save();
          if (window.PR) PR.emit('obs-feedback', { id: i.id, content: J(list.map(f => f.content)).slice(0, 300), via: AIC._via || 'api' });
          return [202, { message: 'feedback stored.' }];
        }
      }
      if (s[2] === 'labels') {
        if (method === 'GET') return [200, { count: i.labels.length, resources: i.labels }];
        if (method === 'POST') {
          const list = Array.isArray(body) ? body : [body]; if (!list.length) return err(400, 'The body is a list of labels: [{"key": "ext.ai.sap.com/...", "value": "..."}]');
          const e = labelErr(list, i.labels); if (e) return err(400, e);
          list.forEach(l => i.labels.push({ key: l.key, value: String(l.value) })); save();
          if (window.PR) PR.emit('obs-label', { id: i.id, labels: list.map(l => `${l.key}=${l.value}`), via: AIC._via || 'api' });
          return [201, { message: 'inference label stored.' }];
        }
      }
      return err(405, 'Method not allowed');
    }
    if (s[0] === 'inferencesDeleteRequests') {
      const mineD = o.del.filter(x => x.rg === rg);
      if (!s[1] && method === 'POST') {
        const f = body || {}; const sel = f.labelSelectors || [];
        if (!Array.isArray(sel)) return err(400, 'labelSelectors must be a list of {"key", "value"}');
        if (!sel.length && !(f.startTime || f.endTime || f.from || f.to || f.createdAfter || f.createdBefore)) return err(400, 'Give at least one filter: labelSelectors or a time range');
        const x = { id: guid(), rg, status: 'IN_PROGRESS', filters: Object.fromEntries(Object.entries(f).filter(([k]) => ['labelSelectors', 'startTime', 'endTime', 'from', 'to', 'createdAfter', 'createdBefore'].includes(k))), submittedAt: nowIso() };
        o.del.push(x); save();
        if (window.PR) PR.emit('obs-delete', { id: x.id, filters: J(x.filters), matching: mine.filter(i => matches(i, x.filters)).length, via: AIC._via || 'api' });
        return [202, { id: x.id }];
      }
      if (!s[1] && method === 'GET') return [200, { count: mineD.length, deletionRequests: mineD.map(x => delOut(x, true)) }];
      const x = mineD.find(y => y.id === s[1]); if (!x) return err(404, `Delete request ${s[1]} not found`);
      if (method === 'GET') return [200, delOut(x, false)];
      return err(405, 'Method not allowed');
    }
    return err(404, `No handler for ${method} /v2/observability/${s.join('/')}`);
  }

  /* ======================= batch consumption ======================= */
  const bstore = () => { const a = ai(); a.batches = a.batches || []; return a.batches; };
  // how long each status lasts (ms); the job is processed when it reaches PREPARING_OUTPUT
  const STEPS = [['PENDING', 2500], ['PREPARING_INPUT', 2500], ['INPUT_PREPARED', 2000], ['IN_PROGRESS', 5000], ['PREPARING_OUTPUT', 2000]];
  const MSG = { PENDING: 'Batch job scheduled', PREPARING_INPUT: 'Validating and preparing the input file', INPUT_PREPARED: 'Input file prepared, submitting to the provider', IN_PROGRESS: 'Processing batch requests', PREPARING_OUTPUT: 'Writing output files', COMPLETED: 'Batch job completed successfully', CANCELLED: 'Batch job cancelled by the user' };
  function btick(b) {
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(b.status)) return;
    if (b.cancelAt) { if (Date.now() >= b.cancelAt) { b.status = 'CANCELLED'; b.target = 'CANCELLED'; b.updated = new Date(b.cancelAt).toISOString(); b.msg = MSG.CANCELLED; save(); } return; }
    let t = Date.parse(b.created); let st = 'COMPLETED';
    for (const [s, ms] of STEPS) { if (Date.now() < t + ms) { st = s; break; } t += ms; if (s === 'PREPARING_INPUT' && !b.checked) { const e = validate(b); b.checked = true; if (e) { b.status = 'FAILED'; b.target = 'COMPLETED'; b.updated = new Date(t).toISOString(); b.msg = e; save(); return; } } }
    if (st !== b.status) { b.status = st; b.updated = new Date(Math.min(Date.now(), t)).toISOString(); b.msg = MSG[st]; if (st === 'COMPLETED' && !b.written) process(b); save(); }
  }
  function inputOf(b) { const r = OS().resolve(b.input, b.rg); if (!r || r.err || !r.bucket) return null; return OS().get(r.bucket, r.prefix); }
  function lines(b) { const f = inputOf(b); return String((f && f.text) || '').replace(/^﻿/, '﻿').split('\n').filter(x => x.trim()); }
  // the input file errors of the tutorial's troubleshooting table
  function validate(b) {
    const f = inputOf(b); if (!f) return `input file not found: ${b.input}`;
    if (/^﻿/.test(f.text)) return 'invalid_json_line: the file starts with a byte-order mark (BOM); save it as UTF-8 without BOM';
    const ls = lines(b); if (!ls.length) return 'empty_file: the input file contains no requests';
    if (ls.length > 100000) return 'too_many_tasks: more than 100,000 requests in the file';
    const ids = new Set(); let model = null;
    for (let n = 0; n < ls.length; n++) {
      let o; try { o = JSON.parse(ls[n]); } catch (e) { return `invalid_json_line: line ${n + 1} is not valid JSON`; }
      if (!o.custom_id || !o.method || !o.url || !o.body || !Array.isArray(o.body.messages)) return `invalid_request: line ${n + 1} needs custom_id, method, url and body with model and messages`;
      if (String(o.method).toUpperCase() !== 'POST') return `invalid_request: line ${n + 1} uses method ${o.method}; only POST is supported`;
      if (o.url !== '/v1/chat/completions') return `url_mismatch: line ${n + 1} has url ${o.url}; use /v1/chat/completions`;
      if (ids.has(o.custom_id)) return `duplicate_custom_id: ${o.custom_id} is used more than once`; ids.add(o.custom_id);
      if (model == null) model = o.body.model; else if (o.body.model !== model) return `model_mismatch: line ${n + 1} uses ${o.body.model}, the first line ${model}`;
    }
    if (!MODELS.some(m => m.id === model && m.exec === 'azure-openai')) return `model_not_found: the model ${model} was not found`;
    if (model !== b.model) return `model_mismatch: the input file uses ${model}, spec.model is ${b.model}`;
    return '';
  }
  /* small readers for SAP's example lines: "return a JSON with keys ..." and a structured-output schema filled from the text */
  const POS = /\b(satisf\w*|recommend\w*|brilliant\w*|great|excellent|love[sd]?|prompt|happy|perfect\w*|amazing|works well)\b/gi;
  const NEG = /\b(disappoint\w*|broken|late|delay\w*|bad|poor\w*|terrible|refund|angry|unhappy|never again|damaged|rude)\b/gi;
  const SYN = { product_quality: /quality|sound|battery|noise|works|material|durab/gi, delivery: /deliver|shipping|arriv|courier/gi, customer_service: /support|service|staff|agent|help desk/gi, pricing: /price|expensive|cheap|cost|value for money/gi, general: /$^/g };
  const bodyOf = q => { const m = /---\s*\n([\s\S]*?)\n\s*---/.exec(q); return (m ? m[1] : q).trim(); };
  function jsonKeys(q) {
    if (!/return (a|only a|the)? ?(valid )?(compact )?json/i.test(q)) return null;
    const keys = []; const re = /"(\w+)"\s*(\(([^)]*)\))?/g; let m; while ((m = re.exec(q))) if (!keys.some(k => k.k === m[1])) keys.push({ k: m[1], opts: m[3] ? (m[3].match(/`([^`]+)`/g) || []).map(x => x.replace(/`/g, '')) : [] });
    if (!keys.length) return null; const t = bodyOf(q); const pos = (t.match(POS) || []).length; const neg = (t.match(NEG) || []).length; const out = {};
    keys.forEach(({ k, opts }) => {
      if (/sentiment/i.test(k)) out[k] = pos > neg ? (opts.find(o => /pos/.test(o)) || 'positive') : neg > pos ? (opts.find(o => /neg/.test(o)) || 'negative') : (opts.find(o => /neu/.test(o)) || 'neutral');
      else if (opts.length) { const sc = opts.map(o => ((t.match(SYN[o] || new RegExp(o.replace(/_/g, '|'), 'gi')) || []).length)); const best = Math.max(...sc); out[k] = best > 0 ? opts[sc.indexOf(best)] : opts[opts.length - 1]; }
      else if (/summary/i.test(k)) { const what = (/(?:purchased|bought|ordered|received) (?:the|a|an|my) ([\w\s-]{3,40}?)(?: and|,|\.)/i.exec(t) || [])[1] || 'product';
        out[k] = pos >= neg ? `The customer is highly satisfied with the ${what}${/deliver/i.test(t) ? ' and the prompt delivery' : ''}, and recommends the purchase.` : `The customer is unhappy with the ${what}.`; }
      else out[k] = '';
    });
    return out;
  }
  function bySchema(schema, q, sys) {
    const base = FakeLLM.fromSchema(schema, q + '\n' + sys) || {}; const props = (schema && schema.properties) || {}; const t = bodyOf(q);
    Object.keys(props).forEach(k => { const words = k.replace(/_/g, ' '); let v = null;
      const lab = new RegExp(`(?:^|[\\s.])(?:${words}|${k.split('_')[0]})\\s*:\\s*([^.\\n]+(?:\\.\\d+[^.\\n]*)?)`, 'i').exec(t); if (lab) v = lab[1].trim();
      if (/price|cost/i.test(k)) v = (/[$€£]\s?\d[\d,]*(\.\d+)?/.exec(t) || [])[0] || v;
      if (/rating/i.test(k)) { const r = /(\d(?:\.\d)?) out of (\d+)/i.exec(t); if (r) v = `${r[1]} out of ${r[2]}`; }
      if (/availab|stock/i.test(k)) v = /out of stock|sold out/i.test(t) ? 'Out of stock' : /in stock|available/i.test(t) ? 'In stock' : v;
      if (/category/i.test(k) && !v) v = /headphone|speaker|laptop|phone|camera|tv\b|monitor|electronic/i.test(t) ? 'Electronics' : /shirt|shoe|dress|jacket/i.test(t) ? 'Apparel' : /chair|table|sofa|desk/i.test(t) ? 'Furniture' : null;
      if (v != null) { const ty = (props[k] || {}).type; base[k] = ty === 'number' ? parseFloat(String(v).replace(/[^\d.]/g, '')) : ty === 'integer' ? parseInt(String(v).replace(/[^\d]/g, ''), 10) : v; } });
    return base;
  }
  // the content filter that Azure OpenAI runs on its own: medium and high severity, and jailbreak attempts
  const filtered = t => { const O = window.LP && LP.orch; if (!O || !O.filter) return ''; const r = O.filter(t, { azSel: O.AZ.map(a => a[0]), az: { hate: 2, self_harm: 2, sexual: 2, violence: 2 }, extra: true, lg: [] }, 'input').blocked; return r ? r.over.join(', ').replace('prompt_shield', 'jailbreak') : ''; };
  // the answers: each line goes through the same fake model as a chat completion
  function process(b) {
    const out = []; const errs = []; const mdl = model(b.model);
    const fail = (o, code, message) => { out.push({ custom_id: o.custom_id, response: { status_code: 400, body: { error: { code, message } } }, error: null }); errs.push({ custom_id: o.custom_id, error: { code, message } }); };
    lines(b).forEach(l => { const o = JSON.parse(l); const msgs = o.body.messages || [];
      const text = m => typeof m.content === 'string' ? m.content : (m.content || []).filter(x => x.type === 'text').map(x => x.text).join(' ');
      const sys = msgs.filter(m => m.role === 'system').map(text).join('\n'); const hist = msgs.filter(m => m.role !== 'system').slice(0, -1).map(m => ({ role: m.role, content: text(m) })); const lastU = [...msgs].reverse().find(m => m.role === 'user') || { content: '' }; const q = text(lastU);
      const no = ModelParams.error(mdl, o.body, true); if (no) { fail(o, AIC.badParam(no).code || 'invalid_request_error', no.message); return; }
      const imgs = Array.isArray(lastU.content) ? lastU.content.filter(x => x.type === 'image_url').map(x => (x.image_url || {}).url || '') : [];
      const bad = imgs.find(u => /<base64|your-public-cdn|^data:image\/\w+;base64,$/i.test(u) || /raw\.githubusercontent\.com/.test(u));
      if (bad) { fail(o, 'invalid_image_url', /^data:/.test(bad) ? 'The base64 image data is not a valid image.' : `The image URL could not be downloaded by the provider: ${bad.slice(0, 120)}`); return; }
      const hit = filtered(q); if (hit) { fail(o, 'content_filter', `The response was filtered due to the prompt triggering Azure OpenAI's content management policy (${hit}). Please modify your prompt and retry.`); return; }
      let content = '';
      const rf = o.body.response_format;
      const asked = jsonKeys(q);
      if (rf && rf.type === 'json_schema' && FakeLLM.fromSchema) content = J(bySchema((rf.json_schema || {}).schema, q, sys));
      else if (asked) content = J(asked);
      else if (imgs.length && FakeLLM.mediaParts && FakeLLM.media) { const mp = FakeLLM.mediaParts(lastU.content); content = (mp.length && FakeLLM.media(mp, q, b.model)) || FakeLLM.reply(q, { model: b.model, system: sys }).text; }
      else content = (AIC.rag && AIC.rag(q, sys, hist)) || FakeLLM.reply(q, { model: b.model, system: sys, history: hist }).text;
      const r = ModelParams.limit(mdl, o.body, content, msgs.map(text).join('\n'));
      const usage = ModelParams.usage(Math.max(1, Math.round(J(msgs).length / 4)), Math.round(r.text.length / 4), r.think);
      out.push({ custom_id: o.custom_id, response: { status_code: 200, body: { id: `chatcmpl-${uid()}${uid()}`, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: `${mdl.id}-${mdl.version}`, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: r.cut ? 'length' : 'stop' }], usage } }, error: null }); });
    // output order is not guaranteed: keep the first, then the rest in a different order
    const shuffled = out.length > 2 ? [out[0]].concat(out.slice(1).reverse()) : out;
    const r = OS().resolve(b.output, b.rg); if (r && !r.err && r.bucket) {
      const base = [r.prefix, b.id].filter(Boolean).join('/');
      OS().put(r.bucket, `${base}/output.jsonl`, shuffled.map(x => J(x)).join('\n') + '\n', { ct: 'application/jsonl' });
      if (errs.length) OS().put(r.bucket, `${base}/error.jsonl`, errs.map(x => J(x)).join('\n') + '\n', { ct: 'application/jsonl' });
    }
    b.written = true; b.counts = { total: out.length, failed: errs.length };
    if (window.PR) PR.emit('batch-done', { id: b.id, rows: out.length, failed: errs.length, input: b.input, output: b.output });
  }
  const bOut = b => ({ id: b.id, type: 'llm-native', provider: b.provider, created_at: b.created, input: { uri: b.input }, output: { uri: b.output }, spec: { model: b.model }, status: stOut(b) });
  const stOut = b => ({ current_status: b.status, target_status: b.target, updated_at: b.updated, message: b.msg });
  function batchApi(method, s, rg, body) {
    if (s[0] !== 'v1' || s[1] !== 'batches') return err(404, `No handler for ${method} /v2/llm-batch-service/${s.join('/')}`);
    rg = rg || 'default'; const all = bstore(); all.forEach(btick); const mine = all.filter(b => b.rg === rg);
    if (!s[2]) {
      if (method === 'GET') return [200, { count: mine.length, resources: mine.map(b => ({ id: b.id, type: 'llm-native', provider: b.provider, created_at: b.created, status: b.status })) }];
      if (method !== 'POST') return err(405, 'Method not allowed');
      const x = body || {};
      if (x.type !== 'llm-native') return err(400, `type must be llm-native (the only batch processing type)${x.type ? `, not ${x.type}` : ''}`);
      const inp = String((x.input || {}).uri || ''); const outp = String((x.output || {}).uri || ''); const sp = x.spec || {};
      if (!/^ai:\/\/[^/]+\/.+\.jsonl$/.test(inp)) return err(400, 'input.uri must be ai://<object store secret>/<path>/<file>.jsonl');
      if (!/^ai:\/\/[^/]+\/.*/.test(outp)) return err(400, 'output.uri must be ai://<object store secret>/<folder>/');
      if (!outp.endsWith('/')) return err(400, 'output.uri must end with /');
      if (/<|>/.test(inp + outp)) return err(400, 'Replace the placeholders <...> in input.uri and output.uri with your object store paths');
      for (const u of [inp, outp]) { const r = OS().resolve(u, rg); if (r && r.err) return err(400, r.err); }
      if (sp.provider !== 'azure-openai') return err(400, `spec.provider must be azure-openai (the only supported provider)${sp.provider ? `, not ${sp.provider}` : ''}`);
      if (!sp.model) return err(400, 'spec.model is required: the model used in the input file');
      const b = { id: guid(), rg, provider: 'azure-openai', model: String(sp.model), input: inp, output: outp, created: nowIso(), status: 'PENDING', target: 'COMPLETED', msg: MSG.PENDING };
      b.updated = b.created; all.push(b); save();
      if (window.PR) PR.emit('batch-create', { id: b.id, input: inp, output: outp, model: b.model, via: AIC._via || 'api' });
      return [201, { id: b.id, created_at: b.created.replace('Z', '+00:00'), status: 'PENDING', message: 'Batch job scheduled' }];
    }
    const b = mine.find(y => y.id === s[2]); if (!b) return err(404, `Batch job ${s[2]} not found in resource group ${rg}`);
    if (s[3] === 'status' && method === 'GET') { if (window.PR) PR.emit('batch-status', { id: b.id, status: b.status }); return [200, stOut(b)]; }
    if (s[3] === 'cancel' && (method === 'PATCH' || method === 'POST')) {
      if (['COMPLETED', 'FAILED', 'CANCELLED', 'CANCELLING'].includes(b.status)) return err(400, `Batch job ${b.id} is ${b.status} and cannot be cancelled`);
      b.cancelAt = Date.now() + 2500; b.status = 'CANCELLING'; b.target = 'CANCELLED'; b.msg = 'Cancelling: in-flight provider requests are terminated'; b.updated = nowIso(); save();
      if (window.PR) PR.emit('batch-cancel', { id: b.id }); return [202, { id: b.id, message: 'Batch job cancellation scheduled' }];
    }
    if (!s[3] && method === 'GET') return [200, bOut(b)];
    if (!s[3] && method === 'DELETE') {
      if (!['COMPLETED', 'FAILED', 'CANCELLED'].includes(b.status)) return err(400, `Only jobs in COMPLETED, FAILED or CANCELLED state can be deleted; ${b.id} is ${b.status}`);
      S.ai.batches = all.filter(y => y !== b); save(); if (window.PR) PR.emit('batch-delete', { id: b.id });
      return [200, { id: b.id, message: 'Batch job deleted' }];
    }
    return err(405, 'Method not allowed');
  }

  AIC.obs = { pre, after, api: obsApi, tick, isInference, add };
  AIC.batch = { api: batchApi, tick: () => bstore().forEach(btick) };
})();
