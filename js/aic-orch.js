/* SAP AI Core, orchestration service: what a request can have besides the plain modules (js/aic-api.js calls these functions)
   - a stream (config.stream): the answer as server-sent events, in pieces of chunk_size characters or up to a delimiter
   - config together with config_ref: only the parts that differ from the saved configuration
   - own patterns and other replacements in the masking module, and files in a message
   - the prompt cache of the model providers (cache_control) with its tokens in the usage
   Sources: SAP Help "Streaming", "Data Masking", "Use an Orchestration Config in LLM Orchestration"; SAP Cloud SDK for AI, orchestration
   (Python and JavaScript); Amazon Bedrock user guide "Prompt caching". */
'use strict';
(function () {
  if (!window.AIC) return;
  const J = x => JSON.stringify(x); const list = x => (Array.isArray(x) ? x : x == null ? [] : [x]);

  /* ---------- streaming ---------- */
  // the text in pieces: each one has at least `size` characters and ends after a word, with delimiters at the next one of them
  const pieces = (text, size, ends) => {
    const out = []; let cur = '';
    (String(text || '').match(/\s*\S+\s*|\s+/g) || []).forEach(w => { cur += w; if (cur.length >= size && (!ends.length || ends.some(d => cur.endsWith(d) || cur.trimEnd().endsWith(d)))) { out.push(cur); cur = ''; } });
    return cur ? out.concat(cur) : out;
  };
  const BEFORE = ['grounding', 'templating', 'input_translation', 'input_masking', 'input_filtering']; const AFTER = ['output_filtering', 'output_translation', 'output_unmasking'];
  /* the events of a stream. The first one has the results of the modules before the model and an empty answer; then the thoughts, the tool
     calls and the text in pieces; the last one says why the model stopped and counts the tokens. After pseudonymization the model's own
     pieces keep the placeholders, the unmasked ones stand in output_unmasking and in the final result */
  AIC.orchEvents = (js, stream, params) => {
    const v2 = !!js.final_result; const all = js.final_result || js.orchestration_result; const inter = js.intermediate_results || js.module_results || {}; const c = all.choices[0]; const m = c.message;
    const size = +stream.chunk_size || 100; const ends = list(stream.delimiters); const part = l => Object.fromEntries(l.filter(k => inter[k]).map(k => [k, inter[k]]));
    const event = (modules, answer) => (v2 ? { request_id: js.request_id, intermediate_results: modules, final_result: answer } : { request_id: js.request_id, module_results: modules, orchestration_result: answer });
    const out = [event(part(BEFORE), { id: '', object: '', created: 0, model: '', system_fingerprint: '', choices: [{ index: 0, delta: { role: '', content: '' }, finish_reason: '' }] })]; let role = 'assistant';
    const masked = inter.output_unmasking && ((((inter.llm || {}).choices || [])[0] || {}).message || {}).content; const own = masked ? pieces(masked, size, ends) : null;
    const send = (delta, choice, more, modules, before) => {
      const x = Object.assign({ id: all.id, object: 'chat.completion.chunk', created: all.created, model: all.model, system_fingerprint: all.system_fingerprint, choices: [Object.assign({ index: 0, delta: Object.assign(role ? { role } : {}, delta) }, choice)] }, more);
      const llm = before == null ? x : Object.assign({}, x, { choices: [Object.assign({}, x.choices[0], { delta: Object.assign({}, x.choices[0].delta, { content: before }) })] });
      role = ''; out.push(event(Object.assign({ llm }, modules, inter.output_unmasking ? { output_unmasking: x.choices } : {}), x));
    };
    list(m.reasoning_content).forEach(b => { pieces(b.content, size, []).forEach(content => send({ content: '', reasoning_content: [{ content }] })); if (b.signature) send({ content: '', reasoning_content: [{ content: '', signature: b.signature }] }); });
    list(m.tool_calls).forEach((t, index) => {
      send({ content: '', tool_calls: [{ index, id: t.id, type: 'function', function: { name: t.function.name, arguments: '' } }] });
      (String(t.function.arguments || '').match(/[\s\S]{1,24}/g) || []).forEach(a => send({ content: '', tool_calls: [{ index, function: { arguments: a } }] }));
    });
    pieces(m.content, size, ends).forEach((content, i, all1) => send({ content }, null, null, null, own && (i < all1.length - 1 ? own[i] || '' : own.slice(i).join(''))));
    send({ content: '' }, Object.assign({ finish_reason: c.finish_reason }, c.provider_specific_fields ? { provider_specific_fields: c.provider_specific_fields } : {}), ((params || {}).stream_options || {}).include_usage === false ? {} : { usage: all.usage }, part(AFTER));
    return out.map(e => `data: ${J(e)}\n\n`).join('') + 'data: [DONE]\n\n';
  };
  // the stream settings of a request: { on, options, params, error }
  AIC.streamOf = (body, v) => {
    const c = (v === 1 ? body.orchestration_config : body.config) || {}; const saved = v === 2 && body.config_ref ? AIC.savedConfig(body.config_ref) || {} : null;
    const st = v === 1 ? Object.assign({ enabled: c.stream === true }, c.stream_options) : c.stream || (saved || {}).stream || {}; if (!st.enabled) return { on: false };
    const mods = list(v === 1 ? c.module_configurations : saved ? AIC.withParts(saved.modules || {}, c.modules) : c.modules)[0] || {}; const llm = v === 1 ? { params: (mods.llm_module_config || {}).model_params } : (mods.prompt_templating || {}).model || {}; const out = ((v === 1 ? mods.filtering_module_config : mods.filtering) || {}).output || {};
    const n = st.chunk_size; if (n != null && !(Number.isInteger(n) && n >= 1 && n <= 10000)) return { on: true, error: `chunk_size must be a whole number between 1 and 10000, not ${J(n)}.` };
    if (list(out.filters).some(f => (f.config || {}).protected_material_code) && !((n ?? 100) >= 111 && ((out.stream_options || {}).overlap || 0) >= 111)) return { on: true, error: 'protected_material_code in a stream needs chunk_size and the overlap of the output filter with at least 111 characters each.' };
    return { on: true, options: st, params: llm.params };
  };

  /* ---------- a saved configuration with changes ---------- */
  // the prompt and the model can be exchanged one by one, the other modules as a whole. A saved list of fallbacks gets the change in every set
  AIC.withParts = (saved, parts) => {
    if (!parts) return saved; if (Array.isArray(saved)) return saved.map(x => AIC.withParts(x, parts));
    return Object.assign({}, saved, parts, { prompt_templating: Object.assign({}, saved.prompt_templating, parts.prompt_templating) });
  };

  /* ---------- masking ---------- */
  // the masking provider of a request as js/lp-orch-run.js O.mask wants it, or { error }
  AIC.maskCfg = mp => {
    const cfg = { types: [], method: mp.method || 'anonymization', allow: mp.allowlist || [], custom: [], how: {} };
    for (const e of list(mp.entities)) {
      const r = (e || {}).replacement_strategy; const type = typeof e === 'string' ? e : (e || {}).type;
      if (type && type !== 'custom') { cfg.types.push(type); if (r && (r.value || r.method === 'fabricated_data')) cfg.how[type] = r; continue; }
      if (!(e || {}).regex) return { error: 'An entity of the masking module needs a type, for example "profile-email", or a regex.' };
      if (!r || r.method !== 'constant' || !r.value) return { error: `The custom entity ${e.regex} needs "replacement_strategy": {"method": "constant", "value": "…"}.` };
      try { cfg.custom.push({ re: new RegExp(e.regex.replace(/^\(\?i\)/, ''), /^\(\?i\)/.test(e.regex) ? 'gi' : 'g'), value: r.value }); } catch (x) { return { error: `The regular expression ${e.regex} of a custom entity is not valid.` }; }
    }
    return cfg;
  };

  /* ---------- files in a message ---------- */
  const isText = (mime, name) => /^text\/|json|xml|yaml|csv|markdown/.test(mime) || /\.(txt|md|csv|json|xml|ya?ml|log|html?)$/i.test(name || '');
  const decode = b64 => { try { return new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); } catch (e) { return ''; } };
  // [{ name, type, text }]: text files with their content. Of other files, for example a PDF, the practice model only knows the name and the type
  AIC.filesOf = msgs => msgs.flatMap(m => list(typeof m.content === 'string' ? null : m.content)).filter(p => p && p.type === 'file' && p.file).map(({ file: f }) => {
    const x = /^data:([^;,]*)[^,]*,([\s\S]*)$/.exec(f.file_data || '') || [null, '', f.file_data || '']; const name = f.filename || (/pdf/.test(x[1]) ? 'document.pdf' : 'file');
    return { name, type: x[1] || 'application/octet-stream', text: isText(x[1], name) ? decode(x[2]) : '' };
  });

  /* ---------- the prompt cache of the model providers ----------
     Claude and Amazon Nova keep the beginning of a prompt up to a mark (cache_control) for 5 minutes, or an hour with ttl "1h". Every hit starts
     the time again. A mark covers all that comes before it, in the order tools, system messages, chat. Models of OpenAI keep prompts from 1,024
     tokens on without a mark. Short prompts are not kept: then both numbers of the usage stay 0. */
  const kept = new Map(); let recent = []; const tok = t => Math.round(t.length / 4);
  const shortest = m => { const x = /claude-(\d+(?:\.\d+)?)-(\w+)/.exec(m.id); if (!x) return 1000; const v = +x[1]; return v > 5 || (v === 5 && x[2] !== 'sonnet') ? 512 : x[2] === 'sonnet' || v === 4.8 ? 1024 : 4096; };
  const hash = s => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b + c, 2654435761) ^ (b >>> 13); } return `${s.length}.${a >>> 0}.${b >>> 0}`; };
  // parts: [{ text, mark: cache_control or null }] in the order of the provider. Returns { cached_tokens, cache_creation_tokens }, null when no cache is used
  AIC.promptCache = (m, rg, parts) => {
    const now = Date.now(); const id = `${m.id}|${rg}|`;
    if (/^(Anthropic|Amazon)$/.test(m.provider)) {
      const last = parts.reduce((n, p, i) => (p.mark ? i : n), -1); if (last < 0) return null;
      let text = ''; let read = 0; let whole = 0; const marks = []; kept.forEach((end, k) => { if (end < now) kept.delete(k); });
      parts.slice(0, last + 1).forEach(p => { text += `${p.text}\n`; const n = tok(text); if (n < shortest(m)) return; const key = id + hash(text); if (kept.has(key)) read = n; if (p.mark) { marks.push([key, p.mark.ttl === '1h' ? 3600e3 : 300e3]); whole = n; } });
      marks.forEach(([key, time]) => kept.set(key, now + time)); return { cached_tokens: read, cache_creation_tokens: Math.max(0, whole - read) };
    }
    if (m.provider !== 'OpenAI') return null;
    const text = parts.map(p => p.text).join('\n'); if (tok(text) < 1024) return null; recent = recent.filter(x => x.end > now).slice(-30);
    let same = 0; recent.filter(x => x.id === id).forEach(x => { let i = 0; while (i < text.length && text[i] === x.text[i]) i++; same = Math.max(same, i); }); recent.push({ id, text, end: now + 600e3 });
    const n = Math.floor(same / 4 / 128) * 128; return { cached_tokens: n >= 1024 ? n : 0 };
  };
  // the parts of a request in the chat format: definitions of the tools, system messages, then the chat. fill puts the values into the placeholders
  AIC.cacheParts = (tools, msgs, fill = x => x) => {
    const of = m => (typeof m.content === 'string' || !Array.isArray(m.content) ? [{ text: fill(String(m.content || '')) }] : m.content.map(p => ({ text: p.type === 'text' ? fill(String(p.text || '')) : J(p), mark: p.cache_control || null })));
    return [...list(tools).map(t => ({ text: J(t.function || t), mark: t.cache_control || null })), ...msgs.filter(m => m.role === 'system').flatMap(of), ...msgs.filter(m => m.role !== 'system').flatMap(of)];
  };

  // why a model stopped, in the words of its provider. An answer has it when it is not the word of the harmonized format
  const OWN = { Anthropic: { stop: 'end_turn', tool_calls: 'tool_use', length: 'max_tokens' }, Google: { stop: 'STOP', tool_calls: 'STOP', length: 'MAX_TOKENS' } }; OWN.Amazon = OWN.Anthropic;
  AIC.ownFinish = (m, finish) => { const x = (OWN[m.provider] || {})[finish]; return x ? { finish_reason: x } : null; };
})();
