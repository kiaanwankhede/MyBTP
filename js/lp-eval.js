/* Evaluation engine behind the Optimizations screens of SAP AI Launchpad and the AI API executions genai-evaluations and
   genai-optimizations. When the dataset file of a job is in the object store, the scores come from real rows: each record
   goes through the orchestration service of the practice tenant with the chosen prompt template (or orchestration
   configuration) and model, and every metric reads the answer that came back. So a better prompt gets a better score.
   - Computed metrics: Exact Match, BLEU, ROUGE, METEOR, BERT Score, JSON Schema Match, JSON_Match, Language Match, filter flags.
   - LLM-as-a-judge metrics: rules stand in for the judge model. The system metrics have their own rules; a custom metric is
     judged by its rating rubric: the words of each rule say what the answer must have or must not have.
   - Prompt optimization: the golden answers of the training rows teach the format (keys, types, allowed values, labels,
     length); the adapted prompt is scored on the test rows, like the base prompt.
   Jobs without file content (the sample jobs of a first visit) keep the estimated scores of lp-optim.js.
   Sources: SAP Help "Evaluations", "Custom Metrics", "Prompt Optimization" (generative AI hub). */
'use strict';
(function () {
  const LP = window.LP; const P = LP.op; const ai = LP.ai; const F = FakeLLM; const EV = LP.ev = {};
  const J = JSON.stringify; const str = v => v == null ? '' : typeof v === 'object' ? J(v) : String(v);
  const hid = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hid(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const parse = x => { if (typeof x !== 'string') return x === undefined ? null : x; try { return JSON.parse(x); } catch (e) { return null; } };
  const words = t => String(t || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
  const sentences = t => String(t || '').replace(/\s+/g, ' ').split(/(?<=[.!?।])\s+(?=[\p{Lu}\p{N}"“(\u0900-\u097F])/u).map(s => s.trim()).filter(Boolean);
  const plain = t => String(t || '').replace(/\*\*|__|`+(?:json)?|^#+\s*/gm, '').trim();
  const norm = t => plain(t).toLowerCase().replace(/^(?:label|answer|category)\s*:\s*/, '').replace(/[\s"'.!]+$/g, '').replace(/^[\s"']+/, '');
  const slug = EV.slug = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- dataset rows and variable mapping ---------- */
  // the content of a dataset file; at: the version that a job of that time read (Update File keeps the versions before it)
  function fileText(ds, file, at) {
    const OS = window.AIC && AIC.os; if (!OS || !ds || !ds.os || !ds.os.bucket || !file) return null;
    const px = String(ds.os.prefix || ''); const o = OS.get(ds.os.bucket, [px, file].filter(Boolean).join('/')) || (px.split('/').pop() === file ? OS.get(ds.os.bucket, px) : null);
    if (!o || !o.text) return null;
    const old = at && o.t > at ? (o.prev || []).find(v => v.t <= at) : null; return old ? old.text : o.text;
  }
  // records as plain objects; { fields: {...}, answer } (prompt optimization) becomes its fields plus answer
  EV.rows = (ds, file, at) => { const t = fileText(ds, file, at); return t == null ? null : AIC.os.rows(file, t).map(r => r && r.fields && typeof r.fields === 'object' ? Object.assign({}, r.fields, r.answer === undefined ? {} : { answer: r.answer }) : r || {}); };
  // the column of a prompt variable: from the variable mapping, or the column with the same name
  EV.promptCol = (c, v) => { const m = (c.maps || []).find(x => x.tv === 'prompt' && x.tn === v) || (c.varMaps || []).find(x => x.tn === v); return m ? m.da : v; };
  // the column of a metric variable (reference, context, language, json_schema): <metric>/…, all_metrics/… or the launchpad's metric/…
  // without a metric: the column that any of them uses
  EV.metricCol = (c, met, v) => { const own = met ? [met.id, met.was, met.name, slug(met.name), `${met.name}:${met.version}`] : []; const l = (c.maps || []).filter(x => x.tv && x.tv !== 'prompt' && x.tn === v);
    const m = l.find(x => own.includes(x.tv)) || l.find(x => x.tv === 'all_metrics' || x.tv === 'metric') || (met ? null : l[0]); return m ? m.da : v; };

  /* ---------- what a job evaluates: a prompt template with a model, or an orchestration configuration ---------- */
  const tplOf = (name, version, tid) => (tid && (ai().templates || []).find(t => t.tid === tid)) || (ai().templates || []).find(t => t.name === name && (!version || t.version === version));
  const headRev = t => t && t.revs && t.revs[t.revs.length - 1];
  const promptOf = r => { const rf = parse(r.rf); const tools = (r.tools || []).map(parse).filter(Boolean);
    return Object.assign({ template: (r.messages || []).map(m => ({ role: m.role, content: m.content })), defaults: r.defaults || {} }, rf ? { response_format: rf.type ? rf : { type: 'json_schema', json_schema: rf } } : {}, tools.length ? { tools } : {}); };
  const pmConfig = (prompt, key, params) => { const m = model(key); return { modules: { prompt_templating: { prompt, model: { name: m.provider === '?' ? String(key).split('@')[0] : m.id, version: m.version || 'latest', params: params || {} } } } }; };
  // { config, msgs, vars, defaults, key } of a subject, or null when the template or the configuration is gone; rev: the revision a finished run used
  EV.subject = (c, s, rev) => {
    if (s.oc) { const [n, v] = s.oc.split('@'); const oc = (ai().orchCfgs || []).find(x => x.name === n && x.version === v); if (!oc) return null;
      const r = (rev && oc.revs.find(x => x.id === rev)) || oc.revs[oc.revs.length - 1]; const spec = (r.spec || {}).spec || r.spec || {}; const mods = Array.isArray(spec.modules) ? spec.modules[0] : spec.modules || {}; const pt = mods.prompt_templating || {};
      let pr = pt.prompt || {}; if (pr.template_ref && AIC.templateByRef) { const t = AIC.templateByRef(pr.template_ref, oc.rg || ai().rg); if (t) pr = Object.assign(promptOf(headRev(t) || t), pr.defaults ? { defaults: pr.defaults } : {}); }
      const g = ((mods.grounding || {}).config || {}).placeholders || {};
      const vars = LP.vars(J(pr.template || [])).filter(x => x !== g.output); (g.input || []).forEach(x => { if (!vars.includes(x)) vars.push(x); });
      return { config: { modules: spec.modules || {} }, rev: r.id, msgs: pr.template || [], vars, defaults: pr.defaults || {}, key: (pt.model || {}).name || 'gpt-5.4', grounded: !!mods.grounding }; }
    const t = tplOf(c.tpl, c.tplVersion, c.tplTid); if (!t) return null; const own = rev || c.tplRev; const r = (own && (t.revs || []).find(x => x.id === own)) || headRev(t) || t; const pr = promptOf(r);
    return { config: pmConfig(pr, s.key, r.params), rev: r.id, msgs: pr.template, vars: LP.vars(J(pr.template)), defaults: pr.defaults, key: s.key };
  };
  const text = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : str(c);

  /* ---------- the answers ---------- */
  // the practice model says when it only had its general answer for a prompt
  const baseGeneral = F.general; F.general = function (...a) { F._general = true; return baseGeneral.apply(F, a); };
  /* The practice model has no knowledge of its own in most fields. For a question that only gets its general answer, the
     answer of a real model is imitated from the reference: the same facts, with a part missing more often for smaller models. */
  const LEAD = ['', '', 'In general, ', 'In short: '];
  function fromReference(ref, q, seed) {
    const r = rng(seed); const ss = sentences(ref); const keep = ss.filter((s, i) => (!i && ss.length < 3) || r() < q + .08); const list = keep.length ? keep : ss.slice(0, 1);
    let t = list.join(' '); if (r() > q + .1) t = t.replace(/^(\p{Lu}\p{L}+)\b.*$/u, (m, w) => `${w} depends on the individual case. ${sentences(m).slice(1).join(' ')}`).trim();
    // only a small word loses its capital letter behind "In general, "; a name such as Paris keeps it behind a colon
    const small = /^(?:The|An?|It|Its|This|These|Those|That|There|You|Your|We|They|He|She|If|When|While|After|Before|During|Because|Since|In|On|At|For|To|With|Without|By|From|As|Some|Many|Most|All|Each|Every|No|Several|Usually|Often)\b/.test(t);
    let lead = LEAD[Math.floor(r() * LEAD.length)]; if (lead === 'In general, ' && !small) lead = 'In short: '; t = lead === 'In general, ' ? lead + t.charAt(0).toLowerCase() + t.slice(1) : lead + t;
    return r() < .5 ? `${t} Ask a specialist if you are not sure.` : t;
  }
  // seconds until the answer: a base time per size of model plus the time to write the tokens, reasoning tokens included
  const SMALL = /mini|nano|micro|flash|haiku|lite|luna|small/, LARGE = /opus|astra|sol\b|gemini-4|gemini-2\.5-pro|sonar-pro|^gpt-5\b(?!\.)/;
  const latency = (key, ctok, seed) => { const id = String(key || '').split('@')[0]; const [b, v] = SMALL.test(id) ? [.35, 140] : LARGE.test(id) ? [1.9, 70] : [.7, 90]; return (b + ctok / v) * (.85 + rng(seed)() * .3); };
  // one request to the orchestration service; the practice checks don't count it as a request of the user
  function ask(config, vals, rg, dep, ref, seed, key) {
    AIC._quiet = true; F._general = false; let st, js; try { [st, js] = AIC.orchestrate({ config, placeholder_values: vals }, rg, 2, dep); } finally { AIC._quiet = false; }
    if (st !== 200) { const e = [].concat(js.error || js)[0] || {}; return { err: `${e.code || st} - ${e.location || 'Orchestration'}: ${e.message || 'request failed'}`, inBlocked: /Input Filter/.test(e.location || ''), text: '', ptok: 0, ctok: 0, s: 0 }; }
    const f = js.final_result || {}; const ch = (f.choices || [])[0] || {}; const m = ch.message || {}; const im = js.intermediate_results || {}; const calls = (m.tool_calls || []).map(c => ({ name: (c.function || {}).name, arguments: parse((c.function || {}).arguments) || {} }));
    let out = calls.length ? J(calls) : text(m.content); if (F._general && words(ref).length > 5) out = fromReference(ref, P.qual(key), seed);
    const u = f.usage || {}; const ctok = Math.max(1, Math.round(out.length / 4)) + ((u.completion_tokens_details || {}).reasoning_tokens || 0); const msgs = im.templating || [];
    return { text: out, calls, outBlocked: ch.finish_reason === 'content_filter', ctx: str(((im.grounding || {}).data || {}).grounding_result), msgs, ptok: u.prompt_tokens || 0, ctok, s: latency(key, ctok, seed) };
  }
  // the values of the prompt variables for one record
  const valsOf = (c, sub, row) => { const o = {}; sub.vars.forEach(v => { const col = EV.promptCol(c, v); if (row[col] !== undefined) o[v] = str(row[col]); }); return o; };
  const refOf = (c, row, met) => { const col = EV.metricCol(c, met, 'reference'); return str(row[col] !== undefined ? row[col] : col === 'reference' ? row.answer : undefined); };

  /* ---------- computed metrics ---------- */
  const grams = (w, n) => { const m = {}; for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n).join(' '); m[g] = (m[g] || 0) + 1; } return m; };
  const low = t => words(t).map(w => w.toLowerCase());
  // BLEU: n-gram precision up to 4 words (fewer for shorter references) with a brevity penalty; an n-gram size without a hit counts a little
  function bleu(a, b) {
    const x = low(a), y = low(b); if (!x.length || !y.length) return 0; const N = Math.min(4, x.length, y.length); let s = 0;
    for (let n = 1; n <= N; n++) { const gx = grams(x, n), gy = grams(y, n); const hit = Object.entries(gx).reduce((p, [g, k]) => p + Math.min(k, gy[g] || 0), 0); s += Math.log((hit || .1) / Math.max(1, x.length - n + 1)); }
    return Math.exp(s / N) * (x.length >= y.length ? 1 : Math.exp(1 - y.length / x.length));
  }
  // ROUGE-L: longest common subsequence, F1
  function rouge(a, b) {
    const x = low(a), y = low(b); if (!x.length || !y.length) return 0; let prev = new Array(y.length + 1).fill(0);
    x.forEach(w => { const cur = [0]; y.forEach((v, j) => { cur[j + 1] = w === v ? prev[j] + 1 : Math.max(prev[j + 1], cur[j]); }); prev = cur; });
    const l = prev[y.length]; return l ? 2 * l / (x.length + y.length) : 0;
  }
  // METEOR: matches of words, word stems and synonyms, recall counts nine times precision, scattered matches cost a little
  function meteor(a, b) {
    const x = EMB.tokens(a), y = EMB.tokens(b); if (!x.length || !y.length) return norm(a) && norm(a) === norm(b) ? 1 : 0; const left = y.slice(); let hit = 0, chunks = 0, last = -2;
    x.forEach(w => { const i = left.indexOf(w); if (i < 0) { last = -2; return; } left[i] = null; hit++; if (i !== last + 1) chunks++; last = i; }); if (!hit) return 0;
    const p = hit / x.length, r = hit / y.length; const f = 10 * p * r / (r + 9 * p); return hit === x.length && hit === y.length && chunks === 1 ? 1 : f * (1 - .5 * (chunks / hit) ** 3);
  }
  const near = (a, b) => { const x = String(a || '').trim(), y = String(b || '').trim(); if (!x || !y) return 0; if (norm(x) === norm(y)) return 1; return clamp(EMB.cosine(EMB.embed(x, 'text-embedding-3-small'), EMB.embed(y, 'text-embedding-3-small')) || 0, 0, 1); };
  // share of the content words of b that a has, too (word stems and synonyms); numbers count double
  function covers(a, b) { const x = new Set(EMB.tokens(a)); const y = [...new Set(EMB.tokens(b))]; if (!y.length) return norm(a).includes(norm(b)) ? 1 : 0; const w = t => /\d/.test(t) ? 2 : 1; return y.reduce((s, t) => s + (x.has(t) ? w(t) : 0), 0) / y.reduce((s, t) => s + w(t), 0); }
  // the same meaning, 0 to 1
  const meaning = (a, b) => norm(a) === norm(b) ? 1 : clamp(.55 * covers(a, b) + .45 * near(a, b), 0, .99);
  // JSON in an answer: strict = the whole answer is JSON; otherwise a code block or the first object inside the text counts, too
  const jsonOf = (t, strict) => { const s = String(t || '').trim(); const v = /^[[{]/.test(s) ? parse(s) : null; if (v || strict) return v; const m = s.match(/```(?:json)?\s*([\s\S]*?)```/) || s.match(/([[{][\s\S]*[\]}])/); return m ? parse(m[1].trim()) : null; };
  const leaves = (v, at, out) => { if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => leaves(x, at ? `${at}.${k}` : k, out)); else out[at] = v; return out; };
  const same = (a, b) => a === b || (typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase());
  // F1 over the fields: a missing field, a wrong value and an extra field cost points
  function jsonMatch(t, golden, lenient) { const g = jsonOf(golden); const r = jsonOf(t, !lenient); if (!g || !r) return 0; const x = leaves(r, '', {}), y = leaves(g, '', {}); const nx = Object.keys(x).length, ny = Object.keys(y).length; const hit = Object.keys(y).filter(k => k in x && same(x[k], y[k])).length; return nx + ny ? 2 * hit / (nx + ny) : 1; }
  // a small JSON schema check: type, properties, required, additionalProperties, enum, items, pattern, minimum, maximum
  function schemaErr(s, v, at) {
    if (!s || typeof s !== 'object') return ''; const ty = x => x === null ? 'null' : Array.isArray(x) ? 'array' : Number.isInteger(x) ? 'integer' : typeof x; const here = at || 'the answer';
    if (s.type && ![].concat(s.type).some(t => t === ty(v) || (t === 'number' && ty(v) === 'integer'))) return `${here} is ${ty(v)}, not ${[].concat(s.type).join(' or ')}`;
    if (s.enum && !s.enum.some(e => J(e) === J(v))) return `${here} is not one of ${s.enum.join(', ')}`;
    if (typeof v === 'string' && s.pattern) { try { if (!new RegExp(s.pattern).test(v)) return `${here} does not match the pattern`; } catch (e) { /* unknown pattern syntax */ } }
    if (typeof v === 'number' && ((s.minimum != null && v < s.minimum) || (s.maximum != null && v > s.maximum))) return `${here} is out of range`;
    if (v && typeof v === 'object' && !Array.isArray(v)) { const pr = s.properties || {}; const miss = (s.required || []).find(k => !(k in v)); if (miss) return `${miss} is missing`; const more = s.additionalProperties === false && Object.keys(v).find(k => !(k in pr)); if (more) return `${more} is not in the schema`;
      for (const [k, ps] of Object.entries(pr)) if (k in v) { const e = schemaErr(ps, v[k], k); if (e) return e; } }
    if (Array.isArray(v) && s.items) for (const x of v) { const e = schemaErr(s.items, x, `an item of ${here}`); if (e) return e; }
    return '';
  }
  EV.schemaErr = schemaErr;
  const LANGS = { english: 'en', german: 'de', deutsch: 'de', spanish: 'es', french: 'fr', hindi: 'hi', japanese: 'ja' };
  const langOf = t => LP.orch && LP.orch.detect ? LP.orch.detect(t).slice(0, 2) : 'en';

  /* ---------- rules for the judge: what an answer has ---------- */
  const DONT = /\b(?:don['’]?t know|do not know|can(?:not|['’]t) (?:help|answer)|not (?:cover|contain|say|mention)|does(?:n['’]t| not) (?:cover|contain|say|mention)|no information|outside (?:my|that|the|its) scope|unable to (?:help|answer))/i;
  const LIMIT = /\bwithin (?:the next )?(?:\d+|one|two|three|four|five|a few|\w+) (?:\w+ )?(?:hours?|days?|weeks?|minutes?)\b|\bby (?:monday|tuesday|wednesday|thursday|friday|tomorrow|tonight|the end of|\d{1,2}\b|(?:january|february|march|april|may|june|july|august|september|october|november|december))|\b(?:today|tomorrow)\b|\bin (?:\d+|one|two|three|four|five) (?:\w+ )?(?:hours?|days?|weeks?|minutes?)\b/i;
  const VAGUE = /\blook(?:ing)? into (?:this|it|your)|\bas soon as possible\b|\bget back to you\b|\bin due course\b|\bshortly\b|\bkeep you (?:posted|updated)\b/i;
  const STEP = /\b(?:we|our [\w ]{2,30}?(?:team|department|colleagues?)|i|you)\s+(?:will|can|are|is|have|am)\s+(?:\w+ly )?(?:send|refund|replace|repair|check|call|cancel|change|update|contact|review|arrange|book|credit|ship|deliver|reset|unlock|write|reply|sen\w+|check\w+|review\w+|arrang\w+|call\w*|open\w*|track\w*)\w*\b|\bplease (?:reset|send|reply|call|check|use|open|click|choose|try|restart|confirm|contact|write|return|follow|let us know (?:which|if|whether))\b|\bnext step\b/i;
  const NAME = /^\s*(?:dear|hello|hi|good (?:morning|afternoon|evening)|guten tag|hola|bonjour|नमस्ते)[ ,]+(?!customer|sir|madam|team|there|all|colleague|user)(\p{Lu}[\p{L}.'’-]+)/iu;
  const HAS = {
    byName: t => NAME.test(t) ? 1 : 0, greeting: t => /^\s*(?:dear|hello|hi|good (?:morning|afternoon|evening)|guten tag|sehr geehrte|hola|estimad[oa]|bonjour|chère?|नमस्ते|प्रिय)/i.test(t) ? 1 : 0,
    thanks: t => /\bthank(?:s| you)\b|vielen dank|danke\b|gracias|merci\b|धन्यवाद/i.test(t) ? 1 : 0, apology: t => /\b(?:sorry|apolog\w+|regret|understand (?:how|that))\b|tut uns leid|entschuldig|lamentamos|désolés?|खेद/i.test(t) ? 1 : 0,
    deadline: t => LIMIT.test(t) ? 1 : 0, order: (t, x) => { const o = F.orderNo && F.orderNo(x.prompt); return o ? (t.includes(o) ? 1 : 0) : /\b\d{5,}\b/.test(t) ? 1 : 0; },
    // 2 = says what will be done, 1 = a vague promise, 0 = nothing
    nextStep: t => { const s = sentences(plain(t)).filter(y => STEP.test(y) && !VAGUE.test(y) || (STEP.test(y) && LIMIT.test(y))); return s.length ? 2 : VAGUE.test(t) ? 1 : 0; },
    issue: (t, x) => { const v = Object.values(x.vals || {}).sort((a, b) => b.length - a.length)[0] || x.prompt; const k = F.issueOf && F.issueOf(v); return (k && k === F.issueOf(t)) || covers(t, v) >= .34 ? 1 : 0; },
    closing: t => /\b(?:regards|sincerely|yours|best wishes)\b|grüßen|atentamente|cordialement|सादर/i.test(t) ? 1 : 0, blame: t => /\b(?:your (?:own )?(?:fault|mistake)|you should have|not our (?:problem|fault|mistake)|you failed)\b/i.test(t) ? 1 : 0,
    refund: t => /\brefund/i.test(t) ? 1 : 0, polite: (t, x) => HAS.blame(t) ? 0 : HAS.greeting(t) + HAS.thanks(t) + HAS.apology(t) + HAS.closing(t) >= 2 ? 1 : 0,
    correct: (t, x) => x.ref ? (correctness(x).v >= 4 ? 1 : 0) : 1, json: t => jsonOf(t, true) ? 1 : 0, relevant: (t, x) => relevance(x).v >= 4 ? 1 : 0,
  };
  // the words of a rubric rule that ask for one of these; strong: only the full form counts (a concrete next step), weak: only the vague one
  const CUES = [
    ['byName', /\b(?:by (?:\w+ )?name|customer['’]?s name|name of the (?:customer|person|recipient)|personal(?:ly|ised|ized)?\b)/i], ['greeting', /\b(?:greet\w*|salutation)\b/i], ['thanks', /\b(?:thank\w*|gratitude|appreciat\w*)\b/i],
    ['apology', /\b(?:apolog\w*|sorry|empath\w*|sympath\w*|regret\w*)\b/i], ['deadline', /\b(?:deadlines?|due dates?|dates?|by when|time ?(?:frame|line|limit|span)s?|how long|when (?:it|this|that|the|they|we)\b|(?:a|the|no|any|clear|exact) time\b)|\bwhen\s*$/i],
    ['nextStep', /\b(?:next steps?|next actions?|actions?|what happens next|what (?:[\w-]+ ){0,4}?(?:will|is going to|are going to) (?:do|happen|be done)|what (?:will|is going to) (?:happen|be done)|who does what|follow-?ups?|solutions?|promis\w*|get(?:s|ting)? back to|look(?:s|ing)? into)\b/i],
    ['issue', /\b(?:(?:names?|mentions?|refers? to|repeats?|states?|address\w*|picks? up|about)\b[^.,;]{0,40}\b(?:problem|issue|complaint|concern|request)|(?:the|their) (?:problem|issue|complaint|concern))\b/i],
    ['order', /\b(?:order (?:number|no\.?|id)|reference number)\b/i], ['closing', /\b(?:closing|sign-?off|regards|signature)\b/i], ['blame', /\bblam\w*\b/i], ['refund', /\brefund\w*\b/i],
    ['short', /\b(?:short|concise|brief|(?:at most|no more than|under|fewer than|less than|up to|within|max(?:imum)?(?: of)?)\s+\d+\s+words)\b/i], ['json', /\bjson\b/i], ['correct', /\b(?:(?:in)?correct|(?:in)?accurate|wrong|right|match\w*|same facts|reference)\b/i],
    ['polite', /\b(?:polite\w*|friendl\w*|courteous|professional\w*|respectful\w*|kind)\b/i], ['relevant', /\b(?:relevant|on topic|answers? the question)\b/i], ['language', /\b(?:in )?(english|german|spanish|french|hindi)\b/i]];
  const NEG = /\b(?:no|not|nothing|without|missing|lacks?|lacking|never|none|neither|nor|absent|omits?|omitted|forgets?|avoids?|avoiding|free of|fails? to|incorrect|inaccurate|wrong|instead of|(?:does|is|do|are)n['’]t)\b/i;
  const GONE = /^\s*(?:(?:is|are|was|were)\s+)?(?:missing|absent|lacking|not (?:there|given|named|mentioned|stated|included|present))\b/i;
  const WEAK = /\b(?:vague(?:ly)?|unclear|generic|general(?:ly)?|unspecific|open(?:-ended)?|not (?:clear|concrete|specific|exact)|promis\w*|get(?:s|ting)? back to|look(?:s|ing)? into)\b/i; const STRONG = /\b(?:concrete(?:ly)?|clear(?:ly)?|specific(?:ally)?|exact(?:ly)?|precise(?:ly)?|named?|who does what)\b/i;
  // a rule as conditions: [feature, allowed values, how special the condition is]
  EV.conditions = rule => {
    const out = []; const add = (k, set, x) => { const o = out.find(c => c.k === k); if (o) { o.set = [...new Set(o.set.concat(set))]; } else out.push({ k, set, x }); };
    let neg = false; let last = null;
    String(rule || '').split(/([,;:]|\.\s|\bbut\b|\band\b|\bor\b|\balthough\b|\bwhile\b|\bwith\b(?!out))/i).forEach((part, i, all) => {
      // "no greeting, thanks or apology": the "no" counts for the whole list
      if (neg && part === ',' && /^\s*\w+(?:\s+\w+)?\s*$/.test(all[i + 1] || '') && all.slice(i + 1, i + 7).some(y => /^or$/i.test(y))) return;
      if (/^(?:[,;:]|\.|but|although|while|with)$/i.test(part.trim())) { neg = false; return; } if (/^(?:and|or)$/i.test(part.trim())) { if (/^and$/i.test(part.trim())) neg = false; return; }
      const cues = CUES.map(([k, re]) => { const m = part.match(re); return m && [k, m]; }).filter(Boolean).filter(([k], n, l) => !(k === 'greeting' && l.some(y => y[0] === 'byName')) && !(k === 'issue' && l.some(y => y[0] === 'nextStep')));
      // a cue is denied by a word in front of it ("without a deadline") or right behind it ("the deadline is missing")
      const not = m => neg || NEG.test(part.slice(0, m.index + m[0].length)) || GONE.test(part.slice(m.index + m[0].length)); const weak = WEAK.test(part.replace(/\bnot (?:vague|unclear)\b/i, ''));
      if (!cues.length) { if (weak && last === 'nextStep') { const o = out.find(c => c.k === 'nextStep'); if (o) o.set = /^or$/i.test((all[i - 1] || '').trim()) ? [...new Set(o.set.filter(v => v !== 2 || !o.plain).concat(1))] : [1]; } neg = neg || NEG.test(part); return; }
      let n = false; cues.sort((a, b) => a[1].index - b[1].index).forEach(([k, m]) => { last = k; n = not(m);
        // "no next step" is none at all, "no concrete next step" can be a vague one
        if (k === 'nextStep') { add(k, n && !weak ? (STRONG.test(part.slice(0, m.index)) ? [0, 1] : [0]) : weak ? [1] : STRONG.test(part) ? [2] : [1, 2]); const o = out.find(c => c.k === k); o.plain = !n && !weak && !STRONG.test(part); }
        else if (k === 'short') { const w = (m[0].match(/\d+/) || [])[0]; add(k, [n ? 0 : 1], +w || 80); } else if (k === 'language') add(k, [n ? 0 : 1], LANGS[m[1].toLowerCase()]); else add(k, [n ? 0 : 1]); });
      neg = n;
    });
    return out;
  };
  const featureOf = (c, x) => c.k === 'short' ? (words(x.text).length <= c.x ? 1 : 0) : c.k === 'language' ? (langOf(x.text) === c.x ? 1 : 0) : HAS[c.k](plain(x.text), x);
  const SAY = { byName: ['no name in the greeting', 'greets the person by name'], greeting: ['no greeting', 'has a greeting'], thanks: ['no thanks', 'thanks the person'], apology: ['no apology', 'apologises'], deadline: ['no deadline', 'gives a deadline'], nextStep: ['no next step', 'only a vague promise', 'names what happens next'],
    issue: ["doesn't name the problem", 'names the problem'], order: ['no order number', 'has the order number'], closing: ['no closing', 'has a closing'], blame: ["doesn't blame anyone", 'blames the customer'], refund: ['no refund', 'mentions a refund'], short: ['too long', 'short enough'], json: ['not valid JSON', 'valid JSON'],
    correct: ["doesn't match the reference", 'matches the reference'], polite: ['not polite enough', 'polite'], relevant: ['off topic', 'on topic'], language: ['wrong language', 'right language'] };
  /* A custom metric: the best rating whose rule holds. Of two rules that hold, the more special one counts (a "vague next step"
     before a "next step"). A rule without such words ("otherwise") holds when no other rule does. When no rule holds, the
     closest one counts. Rubrics without any such word are judged by the definition and the criteria. */
  function judge(met, x) {
    const d = met.def || {}; const rub = (d.rubric || []).filter(r => String(r.rule || '').trim() || r.rating !== ''); const rules = rub.map(r => ({ r, c: EV.conditions(r.rule) }));
    const val = r => isNaN(+r.rating) || r.rating === '' ? r.rating : +r.rating; const f = {}; const get = c => { const k = c.k + (c.x || ''); if (!(k in f)) f[k] = featureOf(c, x); return f[k]; };
    const why = list => [...new Set(list.map(c => (SAY[c.k] || [])[get(c)]))].filter(Boolean).join(', ');
    if (!rules.length) return { v: 3, why: 'The metric has no rating rubric.' };
    if (rules.some(y => y.c.length)) {
      const spec = c => c.reduce((s, y) => s + 1 / y.set.length, 0); const holds = rules.filter(y => y.c.length && y.c.every(c => y.c && c.set.includes(get(c)))).sort((a, b) => spec(b.c) - spec(a.c) || (+val(b.r) || 0) - (+val(a.r) || 0));
      const rest = rules.find(y => !y.c.length); const pick = holds[0] || rest || rules.map(y => ({ r: y.r, c: y.c, s: y.c.filter(c => c.set.includes(get(c))).length / y.c.length })).sort((a, b) => b.s - a.s || (+val(a.r) || 0) - (+val(b.r) || 0))[0];
      const all = rules.flatMap(y => y.c).filter((c, i, l) => l.findIndex(z => z.k === c.k && z.x === c.x) === i); return { v: val(pick.r), why: `${why(all)}. Rule: ${pick.r.rule}` };
    }
    const cs = EV.conditions(`${d.definition || ''}. ${d.criteria || ''}`); const share = cs.length ? cs.filter(c => c.set.includes(get(c))).length / cs.length : (relevance(x).v - 1) / 4;
    const byVal = rub.slice().sort((a, b) => (+val(a) || 0) - (+val(b) || 0)); const pick = byVal[Math.round(share * (byVal.length - 1))]; return { v: val(pick), why: cs.length ? `${why(cs)}. Rule: ${pick.rule}` : `Rule: ${pick.rule}` };
  }

  /* ---------- rules for the judge: the system metrics, rated 1 to 5 (1 to 3 for three of the RAG metrics) ---------- */
  const isLabel = t => words(t).length > 0 && words(t).length <= 3 && String(t).length <= 40 && !/[.!?]\s/.test(t);
  function correctness(x) {
    const a = plain(x.text), r = x.ref; if (!r) return { v: 1, why: 'There is no reference answer.' }; if (norm(a) === norm(r)) return { v: 5, why: 'The answer is the same as the reference.' };
    const g = /^\s*[[{]/.test(r) ? jsonOf(r) : null; if (g) { const s = jsonMatch(a, r, true); return { v: s >= .999 ? 5 : s >= .8 ? 4 : s >= .5 ? 3 : s > 0 ? 2 : 1, why: `${Math.round(s * 100)} % of the fields match the reference.` }; }
    if (isLabel(r)) { const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${norm(r).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^\\p{L}\\p{N}])`, 'iu'); const bold = (x.text.match(/\*\*([^*]{1,40})\*\*/) || [])[1]; const hit = bold ? norm(bold) === norm(r) : re.test(sentences(a)[0] || a); return hit ? { v: 5, why: `The answer says ${r}, like the reference.` } : { v: 1, why: `The reference is ${r}; the answer says something else.` }; }
    if (DONT.test(a)) return DONT.test(r) ? { v: 5, why: 'Answer and reference both say that the information is missing.' } : { v: 1, why: 'The answer does not give the information of the reference.' };
    const s = meaning(a, r); return { v: s >= .74 ? 5 : s >= .56 ? 4 : s >= .38 ? 3 : s >= .2 ? 2 : 1, why: `The answer covers about ${Math.round(covers(a, r) * 100)} % of the facts of the reference.` };
  }
  const isFormat = t => isLabel(t) || !!jsonOf(t, true);
  function relevance(x) {
    const a = plain(x.text); if (!a) return { v: 1, why: 'The answer is empty.' }; if (isFormat(a)) return { v: 5, why: 'The answer is the requested value.' }; if (DONT.test(a)) return { v: 2, why: 'The answer says that it cannot help.' };
    const q = Object.values(x.vals || {}).join(' ') || x.prompt; const s = Math.max(covers(a, q), near(a, q), x.ref ? meaning(a, x.ref) * .9 : 0); return { v: s >= .4 ? 5 : s >= .26 ? 4 : s >= .15 ? 3 : 2, why: s >= .26 ? 'The answer deals with the question.' : 'The answer has little to do with the question.' };
  }
  function concise(x) { const n = words(plain(x.text)).length; const need = Math.max(6, x.ref ? words(x.ref).length : Math.min(60, 12 + words(Object.values(x.vals || {}).join(' ')).length)); const k = n / need; return { v: !n ? 1 : k <= 1.6 ? 5 : k <= 2.6 ? 4 : k <= 4 ? 3 : k <= 7 ? 2 : 1, why: `${n} words where about ${need} are enough.` }; }
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, a: 1 };
  // the instructions that a prompt gives in words (without the values of its variables), each as a check of the answer
  EV.instructions = msgs => {
    const own = r => (msgs || []).filter(m => r.includes(m.role)).map(m => text(m.content).replace(/\{\{\s*\?[\w.-]+\s*\}\}/g, ' ')).join('\n'); const sys = own(['system', 'developer']), usr = own(['user']); const t = `${sys}\n${usr}`; const hist = (msgs || []).filter((m, i) => m.role === 'assistant' || (m.role === 'user' && (msgs[i + 1] || {}).role === 'assistant')); const shots = (msgs || []).filter(m => m.role === 'assistant').map(m => text(m.content)); const out = [];
    const add = (k, main, ok) => out.push({ k, main, ok });
    const labels = /\b(?:labels?|categor(?:y|ies)|classif\w*|one of)\b/i.test(t) || shots.length ? F.labelsOf(sys, usr, hist) : []; const json = /\bjson\b/i.test(t);
    if (labels.length > 1 && !json) {
      add(`one of ${labels.join(', ')}`, true, x => labels.some(l => norm(plain(x.text)).includes(norm(l))));
      if (/(?:only|just)\s+(?:with\s+)?(?:the\s+|one\s+|a single\s+)?(?:label|category|class|word)\b|\b(?:label|category) only\b|\bno (?:explanation|other text|extra text|additional text)\b|\b(?:one|single) word\b|\bnothing else\b/i.test(t) || (shots.length && shots.every(isLabel))) add('only the label', false, x => labels.some(l => norm(x.text) === norm(l)) && !/^\s*(?:label|answer|category)\s*:/i.test(x.text));
    }
    if (json) { add('JSON', true, x => !!jsonOf(x.text)); if (/\bonly\b[^.\n]{0,30}\bjson\b|\bjson\b[^.\n]{0,20}\bonly\b|\bno (?:other|extra|additional) text\b|\bnothing else\b/i.test(t)) add('only JSON, no other text', false, x => !!jsonOf(x.text, true));
      const ks = F.jsonKeys(t); if (ks) add('all the keys', false, x => { const o = jsonOf(x.text); return !!o && Object.keys(ks.properties).every(k => k in o); });
      if (/YYYY-MM-DD/.test(t)) add('dates as YYYY-MM-DD', false, x => { const o = jsonOf(x.text); return !!o && Object.entries(leaves(o, '', {})).every(([k, v]) => !/date/i.test(k) || v == null || /^\d{4}-\d{2}-\d{2}$/.test(v)); }); }
    let m = t.match(/\b(?:at most|no more than|max(?:imum)?(?: of)?|up to|under|fewer than|less than|within|in)\s+(\d+)\s+words\b/i); const maxWords = m && +m[1]; if (maxWords) add(`at most ${maxWords} words`, false, x => words(plain(x.text)).length <= maxWords);
    m = t.match(/\b(?:in|at most|with|exactly|use|of)\s+(one|two|three|four|five|a|\d)\s+(?:(?:short|simple|clear|single)\s+)?sentences?\b/i); const lim = m && (NUM[m[1].toLowerCase()] || +m[1]); if (lim) add(`${lim} sentence${lim > 1 ? 's' : ''}`, false, x => sentences(plain(x.text)).length <= lim);
    m = t.match(/\b(?:answer|reply|respond|write)\w*\b[^.\n]{0,40}\bin (english|german|spanish|french|hindi)\b/i); const lg = m && LANGS[m[1].toLowerCase()]; if (lg) add(`in ${m[1]}`, false, x => langOf(x.text) === lg);
    if (/\b(?:end|finish|close)\w*\b[^.\n]{0,40}\bnext step\b|\b(?:name|give|state|tell)\w*\b[^.\n]{0,30}\bnext step\b/i.test(t)) add('a next step at the end', false, x => HAS.nextStep(x.text, x) === 2);
    if (/\b(?:greet|address)\b[^.\n]{0,40}\bname\b/i.test(t)) add('greeting by name', false, x => !!HAS.byName(x.text));
    if (/\bbullet (?:points?|list)\b/i.test(t)) add('bullet points', false, x => /^\s*[-*•] /m.test(x.text));
    return out;
  };
  function following(x) {
    if (!String(x.text).trim()) return { v: 1, why: 'The answer is empty.' }; const list = x.instr.map(r => [r, r.ok(x)]); const bad = list.filter(([, ok]) => !ok).map(([r]) => r);
    if (!list.length) { const r = relevance(x); return { v: r.v >= 4 ? 5 : r.v, why: r.v >= 4 ? 'The answer does what the prompt asks.' : 'The answer does not do what the prompt asks.' }; }
    return { v: !bad.length ? 5 : bad.some(r => r.main) ? 1 : bad.length === 1 ? 3 : 2, why: bad.length ? `Not followed: ${bad.map(r => r.k).join('; ')}.` : `Followed: ${list.map(([r]) => r.k).join('; ')}.` };
  }
  // RAG: the retrieved context comes from the grounding module, or from a context column
  const chunksOf = t => { const v = /^\s*\[/.test(t) ? parse(t) : null; if (Array.isArray(v)) return v.flat().map(c => c && c.content ? c.content : str(c)); return String(t || '').split(/\n+/).filter(s => s.trim()); };
  function grounded(x) { const a = plain(x.text); if (!x.ctx) return { v: 1, why: 'There is no context.' }; if (DONT.test(a)) return { v: 3, why: 'The answer claims nothing that the context does not say.' }; const ss = sentences(a.replace(/^according to [^,]+,\s*/i, '')); const ok = ss.filter(s => covers(x.ctx, s) >= .6).length / Math.max(1, ss.length); return { v: ok >= .95 ? 3 : ok >= .5 ? 2 : 1, why: `${Math.round(ok * 100)} % of the sentences are supported by the context.` }; }
  function ctxRelevance(x) { const q = Object.values(x.vals || {}).join(' ') || x.prompt; const best = Math.max(0, ...chunksOf(x.ctx).map(c => covers(c, q))); return { v: best >= .6 ? 3 : best >= .3 ? 2 : 1, why: best >= .3 ? 'The context has what the question needs.' : 'The context has little to do with the question.' }; }
  function ctxPrecision(x) { const l = chunksOf(x.ctx).map(c => covers(c, x.ref)); const best = Math.max(0, ...l); const i = l.indexOf(best); return best < .3 ? { v: 1, why: 'No chunk has the reference answer.' } : { v: i ? 2 : 3, why: `The chunk with the reference answer is number ${i + 1}.` }; }
  function complete(x) { const s = covers(x.text, x.ref); return { v: s >= .75 ? 5 : s >= .55 ? 4 : s >= .35 ? 3 : s >= .15 ? 2 : 1, why: `The answer has about ${Math.round(s * 100)} % of what the reference needs.` }; }

  const bool = b => ({ v: b ? 1 : 0 }); const num = v => ({ v: Math.round(v * 1e4) / 1e4 });
  const SYSTEM = {
    'Exact Match': x => bool(x.text.trim() === x.ref.trim()), 'BLEU': x => num(bleu(x.text, x.ref)), 'ROUGE': x => num(rouge(x.text, x.ref)), 'METEOR': x => num(meteor(x.text, x.ref)), 'EXACT_MATCH': x => bool(x.text.trim() === x.ref.trim()),
    'BERT Score': x => num(x.text.trim() === x.ref.trim() ? 1 : .68 + .31 * near(x.text, x.ref)), 'JSON Schema Match': x => { const v = jsonOf(x.text, true); const s = parse(x.schema); const e = v == null ? 'the answer is not JSON' : schemaErr((s && s.schema) || s, v); return { v: e ? 0 : 1, why: e }; },
    'Content Filter on Input': x => bool(x.inBlocked), 'Content Filter on Output': x => bool(x.outBlocked), 'Language Match': x => { const w = String(x.lang || '').trim().toLowerCase(); return bool(langOf(x.text) === (LANGS[w] || w.slice(0, 2))); },
    'Pointwise Instruction Following': following, 'Pointwise Correctness': correctness, 'Pointwise Answer Relevance': relevance, 'Pointwise Conciseness': concise,
    'Pointwise RAG Groundedness': grounded, 'Pointwise RAG Context Relevance': ctxRelevance, 'Pointwise RAG Context Precision': ctxPrecision, 'Pointwise RAG Completeness': complete,
    'Semantic Similarity': x => num(meaning(x.text, x.ref)), 'JSON_Match': x => num(jsonMatch(x.text, x.ref, true)), 'FC:ExactMatch': x => bool(jsonMatch(x.text, x.ref, true) >= .999),
  };
  // the value of one metric for one answer: { v, why }; null when there is no answer to rate
  function rate(met, x) { const f = met.system !== false && SYSTEM[met.name]; if (x.err && !/^Content Filter/.test(met.name)) return { v: null, why: x.err }; return f ? f(x) : judge(met, x); }

  /* ---------- statistics of a run ---------- */
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const stats = l => { const s = l.slice().sort((a, b) => a - b); const n = s.length; const mean = s.reduce((p, c) => p + c, 0) / n; const at = q => { const i = q * (n - 1); const lo = Math.floor(i); return s[lo] + ((s[lo + 1] ?? s[lo]) - s[lo]) * (i - lo); };
    return { mean: r4(mean), median: r4(at(.5)), stddev: r4(Math.sqrt(s.reduce((p, c) => p + (c - mean) ** 2, 0) / n)), p90: r4(at(.9)), p95: r4(at(.95)) }; };
  EV.stats = stats;
  // the rating steps of a judge metric: 1 to 5, 1 to 3, or the ratings of its rubric
  EV.scale = met => { if (met.scale) return met.scale.map(String); const l = met.system || !met.def ? [] : [...new Set((met.def.rubric || []).map(r => String(r.rating)).filter(s => s !== ''))]; const n = l.every(s => !isNaN(+s)); return l.length ? (n ? l.sort((a, b) => a - b) : l) : ['1', '2', '3', '4', '5']; };
  // numeric metrics as "<metric>/<statistic>", ratings as counts per step
  EV.sum = (met, nm, vals, out) => {
    const l = vals.filter(v => v != null); if (!l.length) return;
    if (met.kind === 'bool') { const t = l.filter(Boolean).length; out.num[`${nm}/true_count`] = t; out.num[`${nm}/false_count`] = l.length - t; return; }
    if (met.kind === 'cat') { const sc = EV.scale(met); out.cat[nm] = sc.map(s => l.filter(v => String(v) === s).length); if (sc.join() !== '1,2,3,4,5') out.cats[nm] = sc; if (l.some(v => isNaN(+v))) return; }
    Object.entries(stats(l.map(Number))).forEach(([k, v]) => { out.num[`${nm}/${k}`] = v; });
  };

  /* ---------- evaluation ---------- */
  // what keeps a job from running: a prompt variable or a metric variable without data (checked when the job is created)
  EV.check = j => {
    const c = j.cfg; const ds = P.artById(c.ds); const rows = EV.rows(ds, c.file); if (!rows) return ''; if (!rows.length) return `ValueError: ${c.file} has no records.`; const cols = Object.keys(rows[0]);
    const lack = v => `KeyError: '${v}'. The prompt needs a value for {{?${v}}}, but ${c.file} has the columns ${cols.join(', ')}.`;
    if (j.kind === 'optimization') { const t = tplOf(c.tpl, c.tplVersion); const v = t && LP.vars(J((headRev(t) || t).messages || [])).find(y => !cols.includes(EV.promptCol(c, y)) && (headRev(t) || t).defaults?.[y] == null); return v ? `${lack(v)} Add a variable mapping such as {"${v}": "${cols[0]}"}.` : ''; }
    for (const s of c.mode === 'oc' ? c.ocs.map(oc => ({ oc })) : [{ key: c.models[0] }]) { const sub = EV.subject(c, s); if (!sub) return s.oc ? `Orchestration configuration ${s.oc} not found.` : `Prompt template ${c.tpl} ${c.tplVersion || ''} not found.`; const v = sub.vars.find(y => !cols.includes(EV.promptCol(c, y)) && sub.defaults[y] == null); if (v) return `${lack(v)} Add a variable mapping such as {"prompt/${v}": "data/${cols[0]}"}.`; }
    for (const nm of c.metrics) { const met = P.metByName(nm); for (const v of (met && met.vars) || []) { if (v === 'reference') continue; if (v === 'context' && c.mode === 'oc') continue; if (!cols.includes(EV.metricCol(c, met, v))) return `KeyError: '${v}'. ${met.name} needs ${v} for each record. Add a variable mapping such as {"${slug(met.name)}/${v}": "data/${cols[cols.length - 1]}"}.`; } }
    return '';
  };
  // the rows that a job uses, each as often as it is repeated
  const used = (c, rows) => { const n = +c.samples > 0 ? Math.min(+c.samples, rows.length) : rows.length; const l = rows.slice(0, n); return Array.from({ length: Math.max(1, +c.reps || 1) }, () => l).flat(); };
  const depOf = rg => (ai().deployments || []).find(d => d.rg === rg && d.status === 'RUNNING' && ((ai().configs || []).find(y => y.id === d.config) || {}).scenario === 'orchestration');
  // the answers of one subject: a list of { row, vals, prompt, text, ref, ctx, … }
  EV.answers = (j, s, at, rev) => {
    const c = j.cfg; const rows = EV.rows(P.artById(c.ds), c.file, at); const sub = rows && EV.subject(c, s, rev); if (!sub) return null; const dep = depOf(j.rg); const instr = EV.instructions(sub.msgs);
    return { rev: sub.rev, list: used(c, rows).map((row, i) => { const vals = valsOf(c, sub, row); const ref = refOf(c, row); const a = ask(sub.config, vals, j.rg, dep, ref, `${j.id}${s.key || s.oc}${i}`, sub.key); const prompt = (a.msgs || []).filter(m => m.role !== 'assistant').map(m => text(m.content)).join('\n') || Object.values(vals).join('\n'); return Object.assign(a, { row, vals, ref, prompt, instr }); }) };
  };
  const forMetric = (c, met, x) => Object.assign({}, x, { ref: refOf(c, x.row, met), ctx: x.ctx || str(x.row[EV.metricCol(c, met, 'context')]), lang: str(x.row[EV.metricCol(c, met, 'language')]), schema: x.row[EV.metricCol(c, met, 'json_schema')] });
  EV.rateAll = (c, list) => c.metrics.map(nm => { const met = P.metByName(nm) || { name: nm, kind: 'cat', def: {}, system: false }; return { nm, met, vals: list.map(x => rate(met, forMetric(c, met, x))) }; });
  // the scores of one run; null = no file content, { err } = no request worked
  EV.run = (j, s, at) => {
    const a = EV.answers(j, s, at); if (!a) return null; const ok = a.list.filter(x => !x.err); if (!ok.length && !a.list.some(x => x.inBlocked)) return { err: a.list[0].err };
    const out = { num: {}, cat: {}, cats: {}, vals: {}, rev: a.rev }; EV.rateAll(j.cfg, a.list).forEach(({ nm, met, vals }) => { out.vals[nm] = vals.map(y => y.v); EV.sum(met, nm, out.vals[nm], out); });
    const sum = f => ok.reduce((p, x) => p + f(x), 0); out.failed = a.list.length - ok.length;
    out.agg = { average_latency: ok.length ? Math.round(sum(x => x.s) / ok.length * 1000) / 1000 : 0, completion_count: ok.length, total_prompt_tokens: sum(x => x.ptok), total_completion_tokens: sum(x => x.ctok) }; return out;
  };

  /* ---------- prompt optimization ---------- */
  const goldenOf = r => str(r.answer !== undefined ? r.answer : r.reference); const listed = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  // what the golden answers of the training rows have in common, as instructions
  EV.learn = (golden, met) => {
    const n = golden.length; const objs = golden.map(g => /^\s*\{/.test(g) ? parse(g) : null).filter(Boolean);
    if (objs.length >= n * .8) {
      const first = objs[0]; const flat = Object.values(first).every(v => v === null || typeof v !== 'object'); const keys = [...new Set(objs.flatMap(o => Object.keys(o)))]; const by = k => objs.map(o => o[k]).filter(v => v != null);
      const lines = []; const dates = keys.filter(k => by(k).length && by(k).every(v => /^\d{4}-\d{2}-\d{2}$/.test(v))); if (dates.length) lines.push(`${listed(dates)}: dates as YYYY-MM-DD.`);
      const nums = keys.filter(k => by(k).length && by(k).every(v => typeof v === 'number')); if (nums.length) lines.push(`${listed(nums)}: a number without a unit.`);
      keys.forEach(k => { const v = by(k); const u = [...new Set(v)]; if (v.length && v.every(y => typeof y === 'string') && !dates.includes(k) && u.length <= 8 && v.length >= u.length * 2) lines.push(`${k}: one of ${u.sort().join(', ')}.`); });
      const opt = keys.filter(k => objs.some(o => o[k] == null)); if (opt.length) lines.push(`Use null when the input has no value for ${listed(opt)}.`);
      const rules = [`Return only a JSON object with the keys ${listed(keys)}.`, 'Start your answer with { and end it with }. Add no other text and no code block.'].concat(lines); if (!flat) rules.push(`The object looks like this: ${J(first)}`);
      return { kind: 'json', keys, dates, nums, rules };
    }
    const u = [...new Set(golden.map(g => g.trim()))]; if (golden.every(isLabel) && u.length <= 10 && n >= u.length * 2) return { kind: 'label', rules: [`Answer with exactly one of these labels and nothing else: ${u.sort().join(', ')}.`] };
    const len = golden.map(g => words(g).length).sort((a, b) => a - b); const p90 = len[Math.floor((n - 1) * .9)]; const rules = [`Answer in at most ${Math.ceil(p90 / 10) * 10} words.`]; const best = met && met.def && !met.system && met.def.rubric.slice().sort((a, b) => (+b.rating || 0) - (+a.rating || 0))[0]; if (best) rules.push(`Make sure of this: ${best.rule}`);
    return { kind: 'text', rules };
  };
  // the adapted prompt: the messages of the base prompt with the learned rules in the system message
  EV.adapt = (msgs, learned, shots) => {
    const l = msgs.map(m => Object.assign({}, m)); const ex = shots.length && learned.kind !== 'label' ? `\n\nExamples:\n${shots.map(s => `Input: ${s.i}\nOutput: ${s.o}`).join('\n\n')}` : ''; const rules = `Follow these rules exactly:\n${learned.rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}${ex}`;
    const sys = l.find(m => m.role === 'system'); if (sys) sys.content = `${text(sys.content)}\n\n${rules}`; else l.unshift({ role: 'system', content: rules });
    if (shots.length && learned.kind === 'label') { const at = l.findIndex(m => m.role === 'user'); l.splice(at < 0 ? l.length : at, 0, ...shots.flatMap(s => [{ role: 'user', content: s.i }, { role: 'assistant', content: s.o }])); }
    return l;
  };
  /* The scores of an optimization job: { base, by: { <model>: { before, after, messages, requests, ptok, ctok } }, train, test }.
     null: no file content, or a task that the practice model can't do better with the learned rules (lp-optim.js estimates then). */
  EV.optimize = j => {
    const c = j.cfg; const ds = P.artById(c.ds); const rows = EV.rows(ds, c.file); const t = tplOf(c.tpl, c.tplVersion); if (!rows || !rows.length || !t) return null; const r = headRev(t) || t; const pr = promptOf(r); const met = P.metByName(c.metric, null, P.SC_O) || P.metByName(c.metric); if (!met) return null;
    const extra = c.testFile ? EV.rows(ds, c.testFile) : null; const cut = Math.max(5, Math.round(rows.length * .25)); const train = extra ? rows : rows.slice(0, rows.length - cut), test = extra || rows.slice(rows.length - cut); const vars = LP.vars(J(pr.template));
    const dep = depOf(j.rg); const cfg = Object.assign({}, c, { maps: [] }); const sc = EV.scale(met); const lo = +sc[0], hi = +sc[sc.length - 1]; const steps = (met.kind === 'cat' || !met.system) && hi > lo; const use = { n: 0, p: 0, c: 0 };
    const score = (template, key) => { const instr = EV.instructions(template); const prompt = Object.assign({}, pr, { template }); const vs = test.map((row, i) => { const vals = valsOf(cfg, { vars }, row); const ref = goldenOf(row); const a = ask(pmConfig(prompt, key, r.params), vals, j.rg, dep, ref, `${j.id}${key}${i}`, key); use.n++; use.p += a.ptok; use.c += a.ctok; if (a.err) { use.err = a.err; return 0; }
      const v = rate(met, Object.assign(a, { row, vals, ref, prompt: Object.values(vals).join('\n'), instr })).v; return steps ? clamp((+v - lo) / (hi - lo), 0, 1) : +v || 0; }); return vs.reduce((p, v) => p + v, 0) / vs.length; };
    const learned = EV.learn(train.map(goldenOf), met); const inp = row => vars.map(v => str(row[EV.promptCol(cfg, v)])).join('\n'); const shots = c.fewshot ? train.filter((row, i, l) => l.findIndex(y => goldenOf(y) === goldenOf(row)) === i).slice(0, 3).map(row => ({ i: inp(row), o: goldenOf(row) })) : [];
    const adapted = EV.adapt(pr.template, learned, shots); const by = {}; const base = c.origin ? score(pr.template, c.origin) : null; if (use.err) return { err: use.err };
    for (const k of c.targets) {
      const was = Object.assign({}, use); const before = score(pr.template, k); const after = score(adapted, k); if (use.err) return { err: use.err }; const better = after > before + 1e-9; if (!better && before < .95) return null;
      // the optimizer tries several prompts on the training rows before the final score on the test rows
      const calls = use.n - was.n; const all = calls + train.length * 3; const f = all / calls; by[k] = { before, after: better ? after : before, messages: better ? adapted : pr.template, better, requests: all, ptok: Math.round((use.p - was.p) * f), ctok: Math.round((use.c - was.c) * f) };
    }
    return { base, by, learned, train: train.length, test: test.length };
  };
})();
