/* SAP AI Core: the providers' own formats on a foundation-models deployment. /chat/completions is in aic-api.js; here are
   - Gemini on Vertex AI: /models/<model>:generateContent and :streamGenerateContent (text, pictures, sound, video, functions, JSON);
     for its embedding models :predict, :embedContent and :batchEmbedContents
   - AWS Bedrock (executable aws-bedrock: Claude, Amazon Nova, Titan embeddings): /invoke with the body of the model family, /converse with
     one body for every chat model, and both as a stream (/invoke-with-response-stream, /converse-stream)
   - the Responses API of OpenAI: /responses
   A request is turned into the chat format, the practice model answers (AIC.chat), and the answer is turned back.
   Sources: Gemini API reference (GenerateContent), Amazon Bedrock user guide (Claude Messages request and response, adaptive thinking), Bedrock API reference (Converse), Amazon Nova
   user guide, OpenAI API reference (Responses). What SAP AI Core adds to the error texts of Bedrock is a guess. */
'use strict';
(function () {
  if (!window.AIC) return;
  const uid = n => Array.from({ length: n || 24 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 57)]).join('');
  const parse = s => { try { return JSON.parse(s || '{}'); } catch (e) { return {}; } };
  const list = c => (Array.isArray(c) ? c : c == null ? [] : [c]);
  const textOf = c => (typeof c === 'string' ? c : list(c).map(x => (typeof x === 'string' ? x : (x || {}).text || '')).filter(Boolean).join('\n'));
  // plain text stays a string; pictures and files need the list of parts
  const shrink = parts => (parts.every(x => x.type === 'text') ? parts.map(x => x.text).join('\n') : parts);
  const bad = message => [400, { message }];
  const params = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));

  // a forced tool call in the words of the chat format; the providers say any, tool and none
  const must = (type, name) => ({ any: 'required', none: 'none', tool: { type: 'function', function: { name } } })[String(type || '').toLowerCase()];
  const NO_FORCE = 'Thinking may not be enabled when tool_choice forces tool use.';
  // cuts the answer at a stop sequence and returns the sequence that was found
  const stopped = (js, seqs) => { const a = js.choices[0].message; if (!a.content || !list(seqs).length) return null; const r = AIC.stopAt(a.content, seqs); const n = Math.round(a.content.length / 4) - Math.round(r.text.length / 4); a.content = r.text; js.usage.completion_tokens -= n; js.usage.total_tokens -= n; return r.hit; };

  /* ---------- prompt caching on Bedrock ---------- */
  // the parts of a request in the order of the provider (tools, system, chat) with the marks of the cache: Claude's format has cache_control on a part, Converse a cachePoint behind it
  const partText = x => (typeof x === 'string' ? x : typeof x.text === 'string' ? x.text : JSON.stringify(Object.assign({}, x, { cache_control: undefined })));
  const claudeParts = b => [b.tools, b.system, ...b.messages.map(x => x.content)].flatMap(list).filter(Boolean).map(x => ({ text: partText(x), mark: x.cache_control || null }));
  const converseParts = b => [(b.toolConfig || {}).tools, b.system, ...b.messages.map(x => x.content)].flatMap(list).filter(Boolean).reduce((l, x) => { if (!x.cachePoint) l.push({ text: partText(x), mark: null }); else if (l.length) l[l.length - 1].mark = x.cachePoint; return l; }, []);
  // the tokens of a prompt: read from the cache, written to it, and the rest that costs the full price
  function cached(m, rg, parts, total) {
    const c = (!AIC._quiet && AIC.promptCache(m, rg, parts)) || {}; const read = Math.min(c.cached_tokens || 0, total - 1); const write = Math.min(c.cache_creation_tokens || 0, total - 1 - read);
    return { read, write, rest: total - read - write };
  }

  /* ---------- Claude: the Messages format ---------- */
  // the names that Bedrock gives the models, as the field "model" of an answer shows them
  const CLAUDE = { 'claude-4.5-haiku': 'claude-haiku-4-5-20251001', 'claude-4.5-sonnet': 'claude-sonnet-4-5-20250929', 'claude-4.5-opus': 'claude-opus-4-5-20251101', 'claude-4-sonnet': 'claude-sonnet-4-20250514' };
  const claudeName = id => { const n = id.replace(/^anthropic--/, ''); const m = /^claude-(\d+)\.(\d+)-(\w+)$/.exec(n); return CLAUDE[n] || (m ? `claude-${m[3]}-${m[1]}-${m[2]}` : n); };
  // Claude 4.6 and newer decide by themselves how long they think (adaptive); the 4.5 generation gets a budget of tokens
  const adaptive = m => /claude-(4\.[6-9]|[5-9])/.test(m.id);
  // the thinking settings of a request as a reasoning effort: { effort } or { error }
  function thinking(m, b) {
    const t = b.thinking; const e = (b.output_config || {}).effort;
    if (e != null && !['low', 'medium', 'high', 'xhigh', 'max'].includes(e)) return { error: "output_config.effort: Input should be 'low', 'medium', 'high', 'xhigh' or 'max'" };
    if (e != null && !(m.efforts || []).includes(e)) return { error: `output_config.effort: ${e} is not supported by this model` };
    if (!t || t.type === 'disabled') return {};
    if (t.type === 'adaptive') {
      if (!adaptive(m)) return { error: 'adaptive thinking is not supported on this model' };
      if (t.effort != null) return { error: 'thinking.adaptive.effort: Extra inputs are not permitted' };
      return { effort: e || 'high' };
    }
    if (t.type !== 'enabled') return { error: "thinking: Input tag 'type' has to be 'enabled', 'adaptive' or 'disabled'" };
    if (/claude-(4\.[7-9]|[5-9])/.test(m.id)) return { error: '"thinking.type.enabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.' };
    if (!(t.budget_tokens >= 1024)) return { error: t.budget_tokens == null ? 'thinking.enabled.budget_tokens: Field required' : 'thinking.enabled.budget_tokens: Input should be greater than or equal to 1024' };
    if (b.max_tokens != null && b.max_tokens <= t.budget_tokens) return { error: '`max_tokens` must be greater than `thinking.budget_tokens`' };
    return { effort: t.budget_tokens < 4000 ? 'low' : t.budget_tokens < 16000 ? 'medium' : 'high' };
  }
  // messages with text, image, document, tool_use and tool_result blocks in the chat format
  function fromClaude(b) {
    const out = []; if (b.system) out.push({ role: 'system', content: textOf(b.system) });
    b.messages.forEach(x => {
      const c = typeof x.content === 'string' ? [{ type: 'text', text: x.content }] : list(x.content);
      c.filter(y => y.type === 'tool_result').forEach(y => out.push({ role: 'tool', tool_call_id: y.tool_use_id, content: textOf(y.content) }));
      const text = c.filter(y => y.type === 'text'); const use = c.filter(y => y.type === 'tool_use');
      if (use.length) { out.push({ role: 'assistant', content: textOf(text) || null, tool_calls: use.map(y => ({ id: y.id, type: 'function', function: { name: y.name, arguments: JSON.stringify(y.input || {}) } })) }); return; }
      const rest = c.filter(y => /^(text|image|document)$/.test(y.type)).map(y => (y.type === 'document' ? { type: 'file', file: { filename: y.title || 'document.pdf', file_data: `data:${(y.source || {}).media_type || 'application/pdf'};base64,${(y.source || {}).data || ''}` } } : y));
      if (rest.length) out.push({ role: x.role === 'assistant' ? 'assistant' : 'user', content: shrink(rest) });
    });
    return out;
  }
  function claude(m, b, rg) {
    if (!b.anthropic_version) return bad('anthropic_version: Field required');
    if (b.max_tokens == null) return bad('max_tokens: Field required');
    if (b.max_tokens > m.maxOut) return bad(`max_tokens: ${b.max_tokens} > ${m.maxOut}, which is the maximum allowed number of output tokens for ${claudeName(m.id)}`);
    if (!Array.isArray(b.messages)) return bad('messages: Field required'); if (!b.messages.length) return bad('messages: at least one message is required');
    if (b.messages.some(x => x.role === 'system')) return bad('messages: Unexpected role "system". The Messages API accepts a top-level `system` parameter, not "system" as an input message role.');
    const marks = claudeParts(b).filter(x => x.mark).length; if (marks > 4) return bad(`A maximum of 4 blocks with cache_control may be provided. Found ${marks}.`);
    const th = thinking(m, b); if (th.error) return bad(th.error); const pick = b.tool_choice || {}; if (th.effort && /^(any|tool)$/.test(pick.type)) return bad(NO_FORCE);
    const tools = list(b.tools).filter(t => t.name && t.input_schema).map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.input_schema } })); const f = (b.output_config || {}).format;
    const [st, js] = AIC.chat(m.id, params({ messages: fromClaude(b), tools: tools.length ? tools : null, tool_choice: must(pick.type, pick.name), max_tokens: b.max_tokens, temperature: b.temperature, top_p: b.top_p, reasoning_effort: th.effort, response_format: f && f.type === 'json_schema' ? { type: 'json_schema', json_schema: { schema: f.schema } } : null }), rg, 'invoke');
    if (st !== 200) return [st, { message: (js.error || {}).message || 'The request was refused' }];
    const ch = js.choices[0]; const ans = ch.message; const u = js.usage; const last = [...b.messages].reverse().find(x => x.role === 'user'); const hit = stopped(js, b.stop_sequences);
    const content = [].concat(th.effort ? [{ type: 'thinking', thinking: (b.thinking || {}).display === 'omitted' ? '' : FakeLLM.think(textOf(last && last.content), ans.content || '', textOf(b.system)), signature: uid(64) }] : [],
      ans.content ? [{ type: 'text', text: ans.content }] : [], (ans.tool_calls || []).map(t => ({ type: 'tool_use', id: `toolu_bdrk_01${uid(22)}`, name: t.function.name, input: parse(t.function.arguments) })));
    const c = cached(m, rg, claudeParts(b), u.prompt_tokens); const hour = claudeParts(b).some(x => (x.mark || {}).ttl === '1h');
    return [200, { model: claudeName(m.id), id: `msg_bdrk_01${uid(22)}`, type: 'message', role: 'assistant', content, stop_reason: hit ? 'stop_sequence' : ans.tool_calls ? 'tool_use' : ch.finish_reason === 'length' ? 'max_tokens' : 'end_turn', stop_sequence: hit,
      usage: { input_tokens: c.rest, cache_creation_input_tokens: c.write, cache_read_input_tokens: c.read, cache_creation: { ephemeral_5m_input_tokens: hour ? 0 : c.write, ephemeral_1h_input_tokens: hour ? c.write : 0 }, output_tokens: u.completion_tokens } }];
  }

  /* ---------- Converse: one format for every chat model on Bedrock ---------- */
  function fromConverse(b) {
    const out = []; if (list(b.system).length) out.push({ role: 'system', content: textOf(b.system) });
    b.messages.forEach(x => {
      const c = list(x.content);
      c.filter(y => y.toolResult).forEach(y => out.push({ role: 'tool', tool_call_id: y.toolResult.toolUseId, content: list(y.toolResult.content).map(z => (z.json !== undefined ? JSON.stringify(z.json) : z.text || '')).join('\n') }));
      const use = c.filter(y => y.toolUse); const text = c.filter(y => y.text).map(y => ({ type: 'text', text: y.text }));
      if (use.length) { out.push({ role: 'assistant', content: shrink(text) || null, tool_calls: use.map(y => ({ id: y.toolUse.toolUseId, type: 'function', function: { name: y.toolUse.name, arguments: JSON.stringify(y.toolUse.input || {}) } })) }); return; }
      const rest = c.map(y => (y.text ? { type: 'text', text: y.text } : y.image ? { type: 'image_url', image_url: { url: `data:image/${y.image.format || 'png'};base64,${((y.image.source || {}).bytes) || ''}` } }
        : y.document ? { type: 'file', file: { filename: `${y.document.name || 'document'}.${y.document.format || 'pdf'}`, file_data: `data:application/${y.document.format || 'pdf'};base64,${((y.document.source || {}).bytes) || ''}` } } : null)).filter(Boolean);
      if (rest.length) out.push({ role: x.role === 'assistant' ? 'assistant' : 'user', content: shrink(rest) });
    });
    return out;
  }
  function converse(m, b, rg, route) {
    if (!Array.isArray(b.messages) || !b.messages.length) return bad('A conversation must start with a user message. Try again with a conversation that starts with a user message.');
    const wrong = b.messages.findIndex(x => !Array.isArray(x.content)); if (wrong >= 0) return bad(`messages.${wrong}.content: expected a list of content blocks, for example [{"text": "Hello"}]`);
    if (b.system != null && !Array.isArray(b.system)) return bad('system: expected a list of content blocks, for example [{"text": "You are a helpful assistant."}]');
    if (b.messages[0].role !== 'user') return bad('A conversation must start with a user message. Try again with a conversation that starts with a user message.');
    const ic = b.inferenceConfig || {}; const more = b.additionalModelRequestFields || {}; const nova = more.reasoningConfig || b.reasoningConfig;
    if (ic.maxTokens > m.maxOut) return bad(`The maximum tokens you requested exceeds the model limit of ${m.maxOut}. Try again with a maximum tokens value that is lower than ${m.maxOut}.`);
    const th = m.provider === 'Anthropic' ? thinking(m, Object.assign({ max_tokens: ic.maxTokens }, more)) : nova && nova.type === 'enabled' ? { effort: nova.maxReasoningEffort || 'low' } : {}; if (th.error) return bad(th.error);
    const pick = Object.keys((b.toolConfig || {}).toolChoice || {})[0]; if (th.effort && /^(any|tool)$/.test(pick || '')) return bad(NO_FORCE);
    const tools = list((b.toolConfig || {}).tools).map(t => t.toolSpec).filter(Boolean).map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: (t.inputSchema || {}).json || { type: 'object', properties: {} } } }));
    const t0 = performance.now(); const [st, js] = AIC.chat(m.id, params({ messages: fromConverse(b), tools: tools.length ? tools : null, tool_choice: must(pick, pick === 'tool' ? b.toolConfig.toolChoice.tool.name : ''), max_tokens: ic.maxTokens, temperature: ic.temperature, top_p: ic.topP, reasoning_effort: th.effort }), rg, route);
    if (st !== 200) return [st, { message: (js.error || {}).message || 'The request was refused' }];
    const ch = js.choices[0]; const ans = ch.message; const u = js.usage; const last = [...b.messages].reverse().find(x => x.role === 'user'); const hit = stopped(js, ic.stopSequences);
    const content = [].concat(th.effort ? [{ reasoningContent: { reasoningText: Object.assign({ text: FakeLLM.think(textOf(last.content), ans.content || '', textOf(b.system)) }, m.provider === 'Anthropic' ? { signature: uid(64) } : {}) } }] : [],
      ans.content ? [{ text: ans.content }] : [], (ans.tool_calls || []).map(t => ({ toolUse: { toolUseId: `tooluse_${uid(22)}`, name: t.function.name, input: parse(t.function.arguments) } })));
    const c = cached(m, rg, converseParts(b), u.prompt_tokens);
    return [200, { metrics: { latencyMs: Math.round(420 + u.completion_tokens * 9 + (performance.now() - t0)) }, output: { message: { content, role: 'assistant' } }, stopReason: hit ? 'stop_sequence' : ans.tool_calls ? 'tool_use' : ch.finish_reason === 'length' ? 'max_tokens' : 'end_turn',
      usage: { inputTokens: c.rest, outputTokens: u.completion_tokens, totalTokens: u.total_tokens, cacheReadInputTokens: c.read, cacheWriteInputTokens: c.write } }];
  }

  /* ---------- Gemini: generateContent ---------- */
  const field = (o, camel) => { const x = o || {}; return x[camel] !== undefined ? x[camel] : x[camel.replace(/[A-Z]/g, c => '_' + c.toLowerCase())]; }; // both spellings are allowed
  // Gemini writes types in capitals ("STRING"); JSON schema has small letters
  const schemaOf = s => (Array.isArray(s) ? s.map(schemaOf) : s && typeof s === 'object' ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : schemaOf(v)])) : s);
  function gemini(m, b, rg) {
    const no = (message, status) => [400, { error: { code: 400, message, status: status || 'INVALID_ARGUMENT' } }]; const cont = list(b.contents); if (!cont.length) return no('* GenerateContentRequest.contents: contents is not specified');
    const sys = field(b, 'systemInstruction'); const sysT = sys ? (typeof sys === 'string' ? sys : list(sys.parts).map(x => x.text || '').join(' ')) : ''; const msgs = sysT ? [{ role: 'system', content: sysT }] : [];
    let n = 0; const ids = {}; // the calls have no id in this format: an answer names the function
    cont.forEach(x => {
      const p = list(x.parts); const back = p.map(y => field(y, 'functionResponse')).filter(Boolean); const calls = p.map(y => field(y, 'functionCall')).filter(Boolean);
      if (back.length) { back.forEach(r => msgs.push({ role: 'tool', tool_call_id: ids[r.name] || r.name, content: JSON.stringify(r.response) })); return; }
      if (calls.length) { msgs.push({ role: 'assistant', content: null, tool_calls: calls.map(c => ({ id: ids[c.name] = `call_${++n}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args || {}) } })) }); return; }
      const only = p.every(y => y.text != null); msgs.push({ role: x.role === 'model' ? 'assistant' : 'user', content: only ? p.map(y => y.text).join(' ') : p.filter(y => !y.thought) });
    });
    const gc = field(b, 'generationConfig') || {}; const tc = field(gc, 'thinkingConfig') || {}; const level = field(tc, 'thinkingLevel'); const budget = field(tc, 'thinkingBudget');
    const effort = level ? String(level).toLowerCase() : budget === 0 ? (m.efforts || [])[0] : undefined;
    const tools = list(b.tools).flatMap(t => list(field(t, 'functionDeclarations'))).map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: schemaOf(t.parameters || t.parametersJsonSchema) || { type: 'object', properties: {} } } }));
    const fc = field(field(b, 'toolConfig'), 'functionCallingConfig') || {}; const only = list(field(fc, 'allowedFunctionNames')); // mode ANY forces a call
    const sch = schemaOf(field(gc, 'responseSchema') || field(gc, 'responseJsonSchema')); const json = /json/.test(field(gc, 'responseMimeType') || ''); if (sch && !json) return no('response_schema is only supported when response_mime_type is application/json');
    const [st, js] = AIC.chat(m.id, params({ messages: msgs, tools: tools.length ? tools : null, tool_choice: tools.length ? must(only.length === 1 && fc.mode === 'ANY' ? 'tool' : fc.mode, only[0]) : null, temperature: gc.temperature, top_p: field(gc, 'topP'), max_output_tokens: field(gc, 'maxOutputTokens'), reasoning_effort: effort, stop: field(gc, 'stopSequences'),
      response_format: json ? (sch ? { type: 'json_schema', json_schema: { schema: sch } } : { type: 'json_object' }) : null }), rg, 'gemini');
    if (st !== 200) return no((js.error || {}).message || 'The request was refused');
    const ch = js.choices[0]; const ans = ch.message; const u = js.usage; const think = (u.completion_tokens_details || {}).reasoning_tokens || 0; const last = [...msgs].reverse().find(x => x.role === 'user'); const text = ans.content || '';
    const parts = [].concat(think && field(tc, 'includeThoughts') ? [{ text: FakeLLM.think(textOf(last && last.content), text, sysT), thought: true }] : [], (ans.tool_calls || []).map(t => ({ functionCall: { name: t.function.name, args: parse(t.function.arguments) } })), text ? [{ text }] : []);
    return [200, { candidates: [{ content: { role: 'model', parts }, finishReason: ch.finish_reason === 'length' ? 'MAX_TOKENS' : 'STOP', avgLogprobs: -0.21 }],
      usageMetadata: Object.assign({ promptTokenCount: u.prompt_tokens, candidatesTokenCount: u.completion_tokens - think }, think ? { thoughtsTokenCount: think } : {}, { totalTokenCount: u.total_tokens }), modelVersion: m.id }];
  }
  // a stream sends the text in pieces, each one a complete answer object
  function geminiStream(js) {
    const c = js.candidates[0]; const out = []; c.content.parts.forEach(p => (p.text ? pieces(p.text).map(text => Object.assign({}, p, { text })) : [p]).forEach(x => out.push({ candidates: [{ content: { role: 'model', parts: [x] } }], modelVersion: js.modelVersion })));
    if (!out.length) out.push({ candidates: [{ content: { role: 'model', parts: [] } }], modelVersion: js.modelVersion }); const e = out[out.length - 1]; e.candidates[0].finishReason = c.finishReason; e.usageMetadata = js.usageMetadata; return out;
  }

  /* ---------- Gemini: embeddings ---------- */
  function geminiEmbed(m, b, verb) {
    const no = message => [400, { error: { code: 400, message, status: 'INVALID_ARGUMENT' } }]; const max = EMB.dim(m.id);
    const vec = (text, task, dim) => { const v = Array.from(EMB.embed(text, m.id, /QUERY/i.test(task || '') ? 'QUERY' : 'DOCUMENT')); return dim ? AIC.shorter(v, +dim) : v; }; const badDim = d => d != null && !(+d >= 1 && +d <= max);
    if (verb === 'predict') {
      const l = list(b.instances); const dim = field(b.parameters, 'outputDimensionality'); if (!l.length || l.some(x => !x || !x.content)) return no('Each instance needs a text in "content"'); if (badDim(dim)) return no(`outputDimensionality must be between 1 and ${max}`);
      return [200, { predictions: l.map(x => ({ embeddings: { statistics: { truncated: false, token_count: Math.max(1, Math.ceil(x.content.length / 4)) }, values: vec(x.content, field(x, 'taskType'), dim) } })) }];
    }
    const l = verb === 'embedContent' ? [b] : list(b.requests); const text = r => (typeof r.content === 'string' ? r.content : list((r.content || {}).parts).map(x => (typeof x === 'string' ? x : x.text || '')).join(' ')).trim();
    if (!l.length || l.some(r => !text(r))) return no('* EmbedContentRequest.content: contents is not specified'); if (l.some(r => badDim(field(r, 'outputDimensionality')))) return no(`outputDimensionality must be between 1 and ${max}`);
    const out = l.map(r => ({ values: vec(text(r), field(r, 'taskType'), field(r, 'outputDimensionality')) })); return [200, verb === 'embedContent' ? { embedding: out[0] } : { embeddings: out }];
  }

  /* ---------- Titan: embeddings through /invoke ---------- */
  function titan(m, b) {
    const t = b.inputText; if (!t || typeof t !== 'string') return bad('Malformed input request: #: required key [inputText] not found, please reformat your input and try again.');
    let v = Array.from(EMB.embed(t, m.id, 'DOCUMENT')); const dim = b.dimensions || (b.embeddingConfig || {}).outputEmbeddingLength;
    if (dim) { if (![256, 384, 512, 1024].includes(+dim)) return bad(`Malformed input request: #/dimensions: ${dim} is not a valid enum value, please reformat your input and try again.`); v = AIC.shorter(v, +dim); }
    return [200, { embedding: v, inputTextTokenCount: Math.max(1, Math.ceil(t.length / 4)) }];
  }

  /* ---------- Responses API of OpenAI ---------- */
  function responses(m, b, rg) {
    if (b.input == null || b.input === '') return [400, { error: { message: "Missing required parameter: 'input'.", type: 'invalid_request_error', param: 'input', code: 'missing_required_parameter' } }];
    const msgs = b.instructions ? [{ role: 'system', content: b.instructions }] : [];
    list(b.input).forEach(x => {
      if (typeof x === 'string') { msgs.push({ role: 'user', content: x }); return; }
      if (x.type === 'function_call') { msgs.push({ role: 'assistant', content: null, tool_calls: [{ id: x.call_id, type: 'function', function: { name: x.name, arguments: x.arguments || '{}' } }] }); return; }
      if (x.type === 'function_call_output') { msgs.push({ role: 'tool', tool_call_id: x.call_id, content: typeof x.output === 'string' ? x.output : JSON.stringify(x.output) }); return; }
      if (x.type === 'reasoning') return;
      const parts = typeof x.content === 'string' ? x.content : shrink(list(x.content).map(y => (/image/.test(y.type) ? { type: 'image_url', image_url: { url: y.image_url } } : { type: 'text', text: y.text || '' })));
      msgs.push({ role: x.role === 'developer' ? 'system' : x.role || 'user', content: parts });
    });
    const f = (b.text || {}).format; const pick = b.tool_choice; const tools = list(b.tools).filter(t => t.type === 'function').map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.parameters } }));
    const effort = (b.reasoning || {}).effort;
    const [st, js] = AIC.chat(m.id, params({ messages: msgs, tools: tools.length ? tools : null, tool_choice: typeof pick === 'string' ? pick : pick && pick.type === 'function' ? must('tool', pick.name) : null, [ModelParams.reasons(m) ? 'max_completion_tokens' : 'max_tokens']: b.max_output_tokens, temperature: b.temperature, top_p: b.top_p, reasoning_effort: effort,
      response_format: f && f.type === 'json_schema' ? { type: 'json_schema', json_schema: { schema: f.schema } } : f && f.type === 'json_object' ? f : null }), rg, 'responses');
    if (st !== 200) return [st, js];
    const ch = js.choices[0]; const ans = ch.message; const u = js.usage; const think = (u.completion_tokens_details || {}).reasoning_tokens || 0; const text = ans.content || '';
    const output = [].concat(think ? [{ id: `rs_${uid(40)}`, type: 'reasoning', summary: [] }] : [], (ans.tool_calls || []).map(t => ({ id: `fc_${uid(40)}`, type: 'function_call', status: 'completed', call_id: t.id, name: t.function.name, arguments: t.function.arguments })),
      text ? [{ id: `msg_${uid(40)}`, type: 'message', status: 'completed', role: 'assistant', content: [{ type: 'output_text', text, annotations: [] }] }] : []);
    const cut = ch.finish_reason === 'length';
    return [200, { id: `resp_${uid(40)}`, object: 'response', created_at: js.created, status: cut ? 'incomplete' : 'completed', error: null, incomplete_details: cut ? { reason: 'max_output_tokens' } : null, instructions: b.instructions || null, max_output_tokens: b.max_output_tokens || null,
      model: `${m.id}-${m.version}`, output, reasoning: { effort: ModelParams.effort(m, { reasoning_effort: effort }) || null, summary: null }, text: { format: f || { type: 'text' } }, tools: list(b.tools),
      usage: { input_tokens: u.prompt_tokens, input_tokens_details: { cached_tokens: (u.prompt_tokens_details || {}).cached_tokens || 0 }, output_tokens: u.completion_tokens, output_tokens_details: { reasoning_tokens: think }, total_tokens: u.total_tokens } }];
  }

  /* ---------- routes ---------- */
  // the answer as the events of a stream, the way the runtime sends them (data: {…})
  const events = l => l.map(e => `data: ${JSON.stringify(e)}`).join('\n\n') + '\n\n';
  const pieces = t => String(t).match(/\S+\s*/g) || [];
  function claudeStream(js) {
    const out = [{ type: 'message_start', message: Object.assign({}, js, { content: [], stop_reason: null, usage: Object.assign({}, js.usage, { output_tokens: 1 }) }) }];
    js.content.forEach((c, index) => {
      const kind = c.type === 'text' ? { type: 'text', text: '' } : c.type === 'thinking' ? { type: 'thinking', thinking: '', signature: '' } : { type: 'tool_use', id: c.id, name: c.name, input: {} };
      const deltas = c.type === 'text' ? pieces(c.text).map(text => ({ type: 'text_delta', text })) : c.type === 'thinking' ? pieces(c.thinking).map(thinking => ({ type: 'thinking_delta', thinking })).concat({ type: 'signature_delta', signature: c.signature }) : [{ type: 'input_json_delta', partial_json: JSON.stringify(c.input) }];
      out.push({ type: 'content_block_start', index, content_block: kind }, ...deltas.map(delta => ({ type: 'content_block_delta', index, delta })), { type: 'content_block_stop', index });
    });
    return out.concat({ type: 'message_delta', delta: { stop_reason: js.stop_reason, stop_sequence: null }, usage: { output_tokens: js.usage.output_tokens } }, { type: 'message_stop' });
  }
  // each event of the Responses API has a type and a number
  function responseStream(js) {
    const out = []; const ev = (type, o) => out.push(Object.assign({ type, sequence_number: out.length }, o)); const open = Object.assign({}, js, { status: 'in_progress', output: [], usage: null }); ev('response.created', { response: open }); ev('response.in_progress', { response: open });
    js.output.forEach((x, output_index) => {
      ev('response.output_item.added', { output_index, item: Object.assign({}, x, x.type === 'message' ? { status: 'in_progress', content: [] } : {}) }); const at = { item_id: x.id, output_index };
      if (x.type === 'message') { const text = x.content[0].text; ev('response.content_part.added', Object.assign({ content_index: 0, part: { type: 'output_text', text: '', annotations: [] } }, at)); pieces(text).forEach(delta => ev('response.output_text.delta', Object.assign({ content_index: 0, delta }, at))); ev('response.output_text.done', Object.assign({ content_index: 0, text }, at)); ev('response.content_part.done', Object.assign({ content_index: 0, part: x.content[0] }, at)); }
      if (x.type === 'function_call') { ev('response.function_call_arguments.delta', Object.assign({ delta: x.arguments }, at)); ev('response.function_call_arguments.done', Object.assign({ arguments: x.arguments }, at)); }
      ev('response.output_item.done', { output_index, item: x });
    });
    ev(js.status === 'incomplete' ? 'response.incomplete' : 'response.completed', { response: js }); return out;
  }
  function converseStream(js) {
    const out = [{ messageStart: { role: 'assistant' } }];
    js.output.message.content.forEach((c, i) => {
      if (c.toolUse) out.push({ contentBlockStart: { contentBlockIndex: i, start: { toolUse: { toolUseId: c.toolUse.toolUseId, name: c.toolUse.name } } } });
      const deltas = c.toolUse ? [{ toolUse: { input: JSON.stringify(c.toolUse.input) } }] : c.reasoningContent ? pieces(c.reasoningContent.reasoningText.text).map(text => ({ reasoningContent: { text } })) : pieces(c.text).map(text => ({ text }));
      deltas.forEach(delta => out.push({ contentBlockDelta: { delta, contentBlockIndex: i } })); out.push({ contentBlockStop: { contentBlockIndex: i } });
    });
    return out.concat({ messageStop: { stopReason: js.stopReason } }, { metadata: { usage: js.usage, metrics: js.metrics } });
  }
  AIC.infer = AIC.infer || [];
  AIC.infer.push((d, c, method, path, body) => {
    if (c.scenario !== 'foundation-models') return null; const m = model((c.params || {}).modelName || ''); const p = path.replace(/\/$/, '');
    const bedrock = /^\/(invoke|converse)(-with-response-stream|-stream)?$/.exec(p); const gen = /^\/models\/([^/]+):(generateContent|streamGenerateContent|predict|embedContent|batchEmbedContents)$/.exec(p); const resp = p === '/responses'; if (!bedrock && !resp && !gen) return null;
    if (method !== 'POST') return [405, { error: { code: '405', message: 'Use POST for this route' } }];
    if (d.status !== 'RUNNING') return [503, { error: { code: '503', message: `Deployment is ${d.status}, not RUNNING` } }];
    if (gen) {
      if (c.executable !== 'gcp-vertexai') return [400, { error: { code: '400', message: `The deployment serves ${m.id || c.scenario}: ${gen[2]} is a route of Gemini models (use ${AIC.routeOf(c)})` } }];
      const isEmb = /embed/.test(m.id); if (isEmb !== !/enerateContent$/.test(gen[2])) return [400, { error: { code: 400, message: `${m.id} is ${isEmb ? 'an embedding model' : 'a chat model'}: use ${AIC.routeOf(c)}`, status: 'INVALID_ARGUMENT' } }]; if (isEmb) return geminiEmbed(m, body || {}, gen[2]);
      const r = gemini(m, body || {}, d.rg); return r[0] === 200 && gen[2] !== 'generateContent' ? [200, events(geminiStream(r[1])), { 'content-type': 'text/event-stream' }] : r;
    }
    if (resp) {
      if (c.executable !== 'azure-openai' || /embed|realtime/.test(m.id)) return [404, { error: { code: '404', message: `The deployment serves ${m.id}: /responses is a route of OpenAI's chat models` } }];
      const r = responses(m, body || {}, d.rg); return (body || {}).stream && r[0] === 200 ? [200, responseStream(r[1]).map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { 'content-type': 'text/event-stream' }] : r;
    }
    if (c.executable !== 'aws-bedrock') return [404, { error: { code: '404', message: `The deployment serves ${m.id}: ${p} is a route of the models on AWS Bedrock (use ${AIC.routeOf(c)})` } }];
    if (/titan/.test(m.id)) return bedrock[1] === 'invoke' ? titan(m, body || {}) : bad("This action doesn't support the model that you provided. Try again with a supported text or chat model.");
    const own = bedrock[1] === 'invoke' && m.provider === 'Anthropic'; const r = own ? claude(m, body || {}, d.rg) : converse(m, body || {}, d.rg, bedrock[1]);
    if (r[0] !== 200) return r;
    if (!own && bedrock[1] === 'invoke') delete r[1].metrics; // Nova's own format is the one of Converse without the metrics
    return bedrock[2] ? [200, events(own ? claudeStream(r[1]) : converseStream(r[1])), { 'content-type': 'text/event-stream' }] : r;
  });
  // the route to call on a deployment, for hints: { params: { modelName }, executable, scenario } -> '/invoke'
  AIC.routeOf = c => {
    const id = ((c || {}).params || {}).modelName || ''; const x = (c || {}).executable;
    if ((c || {}).scenario === 'orchestration') return '/v2/completion';
    if (x === 'aws-bedrock') return /titan/.test(id) || /^anthropic/.test(id) ? '/invoke' : '/converse';
    if (x === 'gcp-vertexai') return `/models/${id}:${/embed/.test(id) ? 'predict' : 'generateContent'}`;
    if (/embed/.test(id)) return '/embeddings?api-version=2024-10-21'; if (/^sap-rpt-ts/.test(id)) return '/forecast'; if (/^sap-rpt-decisions/.test(id)) return '/systemone'; if (/^sap-rpt/.test(id)) return '/predict';
    return `/chat/completions${x === 'azure-openai' ? '?api-version=2024-10-21' : ''}`;
  };
})();
