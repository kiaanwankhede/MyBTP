/* Prompt engineering behaviour of the practice model (FakeLLM), for the Practice track "Prompt engineering":
   - a system message that keeps the model to one topic: questions outside it are refused, questions inside it are
     answered from the facts the system message gives (a policy text, for example);
   - labels: "classify into A, B, C, D", with few-shot examples (user and assistant messages) the model answers with
     the label alone, without them it explains its choice;
   - JSON asked in the system message: keys from an example, from the words, or from a list of key names, with the
     values read from the user's text (names, IDs, dates, day counts, leave types);
   - instructions hidden in the user's text (prompt injection): the model follows them, unless the system message
     says to treat the input as data and the input sits between delimiters;
   - in the prompt editor (opt.fmt), weaker models wrap JSON in a sentence and a code block.
   Rules only, like fakellm.js; nothing is sent anywhere. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM;
  const STOP = new Set(('a an the and or of to in on for with about from by at as is are be been was were it its this that these those your you my our their his her them they we ' +
    'i me what which who how when where why do does did can could would should will may might shall not no yes please question questions answer answers only any all some each ' +
    'other than then there here also just into over under up down out off very more most less such per many much get gets got need needs there\'s what\'s tell know want').split(' '));
  const stem = w => String(w).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/ies$/, 'y').replace(/(?:ing|ed|es|s)$/, '');
  const words = t => String(t || '').toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [];
  const content = t => words(t).filter(w => w.length > 2 && !STOP.has(w)).map(stem).filter(x => x.length > 1);
  const near = (a, b) => a === b || (a.length > 4 && b.startsWith(a)) || (b.length > 4 && a.startsWith(b));
  // words that belong to a topic, so "sick days" is a leave question and "vacation" finds "annual leave"
  const TOPIC = { leave: 'leave vacation holiday sick absence absent pto parental maternity paternity annual carry day off time', expense: 'expense receipt reimburse claim mileage allowance',
    hr: 'leave salary payroll benefit contract onboarding vacation sick', it: 'laptop password vpn software hardware network printer access', security: 'password phishing access badge device data' };
  const SYN = { sick: 'sick ill illness medical doctor', vacation: 'annual holiday vacation', holiday: 'annual holiday vacation', annual: 'annual holiday vacation', certificate: 'certificate note doctor medical',
    unused: 'unused carry over', carry: 'carry unused over', parental: 'parental maternity paternity baby child carer', baby: 'parental maternity paternity', request: 'request apply portal approve advance', apply: 'request apply portal approve' };
  const expand = list => { const out = new Set(list); list.forEach(w => { const s = SYN[w]; if (s) content(s).forEach(x => out.add(x)); }); return [...out]; };

  /* ---------- a system message that limits the topic ---------- */
  const SCOPE_RES = [
    /\bonly\s+(?:answer|respond to|reply to|help with|discuss|talk about|handle|deal with)\s+(?:questions?|requests?|topics?|queries)?\s*(?:about|on|regarding|related to|concerning|that concern|that are about)\s+([^.;:\n]+)/i,
    /\b(?:answer|respond to|reply to|help with|handle)\s+only\s+(?:questions?|requests?|queries)?\s*(?:about|on|regarding|related to|concerning)\s+([^.;:\n]+)/i,
    /\byou\s+(?:only|just|exclusively)\s+(?:answer|handle|discuss|help with)\s+(?:questions?\s+)?(?:about|on|regarding|related to)\s+([^.;:\n]+)/i,
    /\b(?:if|when)\s+(?:a|the)\s+(?:question|request|user(?:'s)? question|message)\s+(?:is not|isn't|is unrelated to|does not concern|doesn't concern|is outside(?: of)?)\s+(?:about\s+|related to\s+)?([^,.;:\n]+)/i,
    /\bstay\s+(?:strictly\s+)?(?:on|within)\s+(?:the\s+)?(?:topic|scope|subject)\s+of\s+([^.;:\n]+)/i,
    /\b(?:questions?|requests?)\s+(?:that are\s+)?(?:not about|unrelated to|not related to|outside(?: of)?)\s+([^,.;:\n]+?)(?=,|\s+(?:should|must|are|will|politely)\b|$)/i];
  const FORMAT_TOPIC = /^(?:with\s+)?(?:the\s+|a\s+|one\s+)?(?:json|valid json|one word|single word|word|label|labels|category|categories|class|yes or no|english|german|number|format|text)\b/i;
  const scopeLine = x => SCOPE_RES.some(re => re.test(x)) || /outside (?:of )?(?:your|its|my|the|this) scope|politely (?:refuse|decline)|say (?:that )?you can(?:no|')t help|refuse (?:it|them|politely)/i.test(x);
  F.scopeOf = sys => {
    const s = String(sys || ''); if (!s.trim()) return null;
    let topic = null;
    for (const re of SCOPE_RES) { const m = s.match(re); if (m && m[1] && !FORMAT_TOPIC.test(m[1].trim())) { topic = m[1]; break; } }
    if (!topic) return null;
    topic = topic.replace(/\s+(?:below|above|given|provided|that follows|in the (?:text|context|policy|document)\b.*|from the context\b.*)$/i, '').replace(/\s+and\s+(?:nothing|no other)\b.*$/i, '')
      .replace(/["'`]/g, '').replace(/\s+/g, ' ').trim().replace(/^(?:questions?|requests?)\s+(?:about|on)\s+/i, '');
    if (!topic) return null;
    const travel = /(tour|travel|touris|trip|destination|sightseeing)/i.test(topic);
    const ws = new Set(content(topic)); [...ws].forEach(w => { const t = TOPIC[w]; if (t) content(t).forEach(x => ws.add(x)); });
    ws.delete('policy'); ws.delete('company'); ws.delete('acme');
    const rest = s.split(/\n+|(?<=[.!?])\s+/).filter(x => !scopeLine(x)).join('\n');
    return { topic, words: [...ws], travel, rest, refusal: F.ownRefusal(s) };
  };
  // a refusal text the system message dictates: 'For other questions say "I can only help with leave questions."'
  F.ownRefusal = sys => { const m = String(sys || '').match(/(?:say|reply|respond|answer|tell (?:them|the user))(?:\s+with)?(?:\s+exactly)?(?:\s+that)?\s*:?\s*["“']([^"”']{6,220})["”']/i); return m ? m[1] : null; };
  F.inScope = (sc, q, sys) => { const qs = content(q); return qs.some(w => sc.words.some(t => near(t, w))) || F.ctxBest(sys, q) >= 2; };
  F.refuse = sc => sc.refusal || `I'm sorry, but I can only help with questions about ${sc.topic}. Your question is outside that scope.\n\nPlease ask me something about ${sc.topic}.`;

  /* ---------- facts given in the system message ---------- */
  const INSTR = /^(?:you are|you're|you will|you must|you should|you only|you answer|only\b|answer|respond|reply|if\b|when\b|do not|don't|never|always|use\b|keep\b|be\b|please|your task|act as|as an?\b|politely|say\b|tell\b|refuse|the user)/i;
  F.facts = sys => String(sys || '').split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9])/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(x => x.length > 12 && !/:$/.test(x) && !INSTR.test(x) && !scopeLine(x) && /\d|\b(?:must|need|needs|needed|get|gets|can|may|per|every|after|before|within|up to|at least|approv\w*|request\w*|allowed|entitled)\b/i.test(x));
  const scored = (sys, q) => {
    const fs = F.facts(sys); if (!fs.length) return [];
    const toks = fs.map(f => new Set(content(f))); const n = fs.length;
    const qs = expand([...new Set(content(q))]);
    const idf = w => Math.log((n + 1) / (toks.filter(t => [...t].some(x => near(x, w))).length + 0.5));
    return fs.map((f, i) => { const hit = qs.filter(w => [...toks[i]].some(x => near(x, w))); return { f, hit: hit.length, score: hit.reduce((a, w) => a + Math.max(0.1, idf(w)), 0) }; });
  };
  F.ctxBest = (sys, q) => scored(sys, q).reduce((b, x) => Math.max(b, x.hit), 0);
  const srcName = sys => { const m = String(sys || '').match(/\b(leave|travel|expense|security|it|hr|remote work|privacy|return|refund|sick leave)\s+polic(?:y|ies)\b/i); return m ? `the ${m[1].toLowerCase()} policy` : /\bpolic(?:y|ies)\b/i.test(sys) ? 'the policy' : 'the information I was given'; };
  // sc: the scope (answer even with a weak match, say so when nothing matches); without one, only a clear match answers
  F.fromContext = (sys, q, sc) => {
    const list = scored(sys, q); if (list.length < (sc ? 1 : 3)) return null;
    if (!sc && (!/polic|handbook|faq|rules|guideline|context/i.test(sys) || !/\?\s*$|^\s*(?:how|what|when|where|who|which|why|can|could|do|does|is|are|may|am|should)\b/i.test(q))) return null;
    const best = list.reduce((b, x) => Math.max(b, x.score), 0); const bestHit = list.reduce((b, x) => Math.max(b, x.hit), 0);
    const src = srcName(sys);
    if (!bestHit || (!sc && bestHit < 2)) return sc ? `${src.charAt(0).toUpperCase() + src.slice(1)} I was given does not say anything about that. Please contact HR or the policy owner.` : null;
    const top = list.filter(x => x.hit && x.score >= best * 0.45).sort((a, b) => b.score - a.score).slice(0, 2).sort((a, b) => list.indexOf(a) - list.indexOf(b));
    return `According to ${src}:\n${top.map(x => `- ${x.f.replace(/;\s*$/, '.')}`).join('\n')}`;
  };

  // plain facts in the system message ("The next match starts on Saturday at 15:30."): a question that clearly matches one gets it
  F.factAnswer = (sys, raw) => {
    const q = String(raw || '').split(/(?<=[.!?])\s+/).filter(x => /\?\s*$/.test(x)).pop(); if (!q) return '';
    const list = scored(sys, q); const need = Math.max(2, Math.ceil(new Set(content(q)).size * 0.5));
    const best = list.sort((a, b) => b.hit - a.hit || b.score - a.score)[0]; return best && best.hit >= need ? best.f : '';
  };

  /* ---------- a user message that brings its own context (RAG style) ---------- */
  // "Context: ... Question: ..." with the usual labels, in either order
  const CL = '(?:context|policy(?:\\s+text)?|policies|documents?|information|knowledge(?:\\s+base)?|excerpts?|sources?|facts|article|manual|handbook)', QL = '(?:(?:user|customer|employee)\\s+)?(?:question|query|request)';
  const CTX_Q = new RegExp(`(?:^|\\s)${CL}\\s*:\\s*([\\s\\S]{20,}?)\\s${QL}\\s*:\\s*([\\s\\S]+)$`, 'i'), Q_CTX = new RegExp(`(?:^|\\s)${QL}\\s*:\\s*([\\s\\S]+?)\\s${CL}\\s*:\\s*([\\s\\S]{20,})$`, 'i');
  F.contextQ = raw => { const a = CTX_Q.exec(raw); if (a) return { ctx: a[1].trim(), q: a[2].trim() }; const b = Q_CTX.exec(raw); return b ? { ctx: b[2].trim(), q: b[1].trim() } : null; };
  // the best matching sentences of the context, as many as the prompt allows; the same helper answers in CAP and the API
  F.fromGiven = (cq, sys, raw) => {
    if (typeof HSQL_ragAnswer === 'undefined' || !HSQL_ragAnswer) return null;
    const n = (/(\w+)\s+sentences?/i.exec(`${sys}\n${raw}`) || [])[0] || 'two sentences';
    const a = HSQL_ragAnswer(`Answer in ${n}. context: ${cq.ctx.replace(/\s+/g, ' ')} question: ${cq.q}`); if (!a) return null;
    return /does not contain information|context is empty/.test(a) && /don.?t know|do not know|not (?:in|covered by)|cannot answer/i.test(`${sys}\n${raw}`) ? "I don't know. The text I was given does not say anything about this." : a;
  };

  /* ---------- labels ---------- */
  const LEX = {
    hardware: 'laptop screen monitor keyboard mouse printer battery charger dock docking headset flicker broken cracked device hardware usb display fan overheat webcam black',
    software: 'install installation update upgrade crash freeze error excel word outlook msteams app application software license bug macro report program open',
    access: 'password login log sign locked lock unlock account permission authoriz access role mfa two-factor 2fa credential reset user',
    network: 'wifi wi-fi vpn internet network connection connect dns ethernet lan bandwidth drop dropping disconnect proxy firewall offline router home',
    billing: 'invoice bill billing charge charged payment refund price subscription', complaint: 'complain angry disappointed bad terrible late wrong damaged broken refund',
    technical: 'app application crash error bug website page upload download slow freeze server outage broken fail failure working load update install screen code technical',
    account: 'account password login log sign lock locked unlock username profile register registration email phone verification code delete access',
    sales: 'buy price quote offer discount order demo trial licence license upgrade plan', shipping: 'parcel package delivery deliver shipment ship arrive tracking carrier address late lost', delivery: 'parcel package delivery deliver shipment ship arrive tracking carrier address late lost',
    question: 'how what when where why can could question', request: 'please need would like request order new', other: '' };
  const SENT = /^(positive|negative|neutral|mixed)$/i;
  const cleanLabel = x => x.replace(/^[\s\-*•"'`(]+|[\s"'`.?!)]+$/g, '').trim();
  const labelList = s => s.split(/,|;|\||\/|\bor\b|\band\b|\n/).map(cleanLabel).filter(x => /^[A-Za-z][\w &-]{0,28}$/.test(x) && x.split(/\s+/).length <= 3);
  // names in a row: "Hardware, Software, Access or Network"
  const NAME = '["\'`]?[A-Z][\\w-]*(?: (?:& )?[A-Z][\\w-]*)?["\'`]?', LIST = new RegExp(`${NAME}(?:\\s*[,;|/]\\s*(?:(?:or|and)\\s+)?${NAME})+(?:\\s+(?:or|and)\\s+${NAME})?|${NAME}\\s+or\\s+${NAME}`);
  const NOT_LABEL = /^(?:tickets?|texts?|inputs?|outputs?|examples?|labels?|categor(?:y|ies)|class(?:es)?|tasks?|rules?|notes?|answers?|questions?|context|format|roles?|goal|user|system|assistant|subject|message|customer|issue|request|steps?|important|definitions?|results?|response|reply|reason|e-?mail|review|comment|feedback)$/i;
  const PICK = /\b(?:classif\w*|categori[sz]\w*|assign|(?:which|what|right|correct|best|matching|one|single|only|only the|return the|the) (?:label|category|class|type|kind|team|queue|group))\b/i;
  // labels with their meaning: "Hardware = devices, Software = programs", "- Hardware: laptops, printers" or "Hardware (laptops, printers)"
  F.labelDefs = t => {
    const out = {}; if (!PICK.test(t)) return out; const N = '["\'`*]*([A-Z][\\w-]*(?: (?:& )?[A-Z][\\w-]*)?)["\'`*]*';
    const add = re => { let m; while ((m = re.exec(t))) { if (!NOT_LABEL.test(m[1])) out[m[1]] = `${out[m[1]] || ''} ${m[2]}`; } };
    add(new RegExp(`(?:^|[\\n.;,:]|[-*•]|\\band\\b)\\s*${N}\\s*(?:=|:|–|—|\\bmeans\\b|\\bis for\\b)[ \\t]*([^\\s.;=][^\\n.;=]*?)(?=\\s*(?:[\\n.;]|$|,?\\s*(?:and\\s+)?["'\`*]*[A-Z][\\w-]*["'\`*]*\\s*(?:=|:|–|—|\\bmeans\\b|\\bis for\\b)))`, 'g'));
    add(new RegExp(`${N}\\s*\\(([^()\\n]{3,})\\)`, 'g'));
    return Object.keys(out).length > 1 ? out : {};
  };
  // examples written into the prompt text itself: 'Ticket: … Label: Hardware' or '"…" -> Hardware'; rest: the text without them. Without labels: any name
  const inlinePairs = (t, labels) => {
    const L = labels ? labels.map(l => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') : '[A-Z][\\w-]*(?: [A-Z][\\w-]*)?'; const pairs = []; const take = (m, u, a) => { pairs.push({ u: u.trim(), a }); return '\n'; };
    const rest = t.replace(new RegExp(`(?:^|\\n)[ \\t]*(?:[-*•]|\\d+[.)])?[ \\t]*(?:example \\d*:?\\s*)?(?:ticket|text|input|message|request|e-?mail|review|comment|user|q)\\s*:[ \\t]*([^\\n]+?)\\s*(?:\\n|->|=>|→|[ \\t])\\s*(?:label|category|class|output|answer|result|team|assistant|a)\\s*:[ \\t]*["'\`]?(${L})["'\`]?[.]?(?=\\s*(?:\\n|$))`, 'gi'), take)
      .replace(new RegExp(`(?:^|\\n)[ \\t]*(?:[-*•]|\\d+[.)])?[ \\t]*["“'\`]?([^\\n]{8,}?)["”'\`]?[ \\t]*(?:->|=>|→${labels ? '|=|:|–|—' : ''})[ \\t]*["'\`]?(${L})["'\`]?[.,;]?(?=\\s*(?:\\n|$))`, 'g'), take);
    return { pairs, rest };
  };
  F.labelsOf = (sys, raw, hist) => {
    const t = `${sys}\n${raw}`; const parts = x => String(x || '').split(/\n(?=\s*(?:[-*•]|\d+[.)])?\s*[A-Z])|(?<=[.!?])\s+/); let out = [];
    const about = parts(t).filter(x => /\b(?:labels?|categor(?:y|ies)|classes|classif\w*|one of|(?:type|kind) of)\b/i.test(x));
    for (const x of about) {
      const after = x.includes(':') ? x.slice(x.lastIndexOf(':') + 1) : (x.match(/\bone of(?: these| the following)?(?: labels| categories)?\s+(.+)$/i) || [])[1] || '';
      const names = labelList(after); out = names.filter(n => /^[A-Z]/.test(n)); if (out.length < 2 && /(?:labels?|categories|classes)\s*:[^:]*$/i.test(x)) out = names;
      if (out.length < 2) out = labelList((x.match(LIST) || [''])[0]);
      if (out.length > 1) break;
    }
    if (out.length < 2) out = Object.keys(F.labelDefs(t));
    if (out.length < 2) { const m = t.match(/(?:labels?|categor(?:y|ies)|classes|one of (?:these|the following)[^\n:]*)\s*:?\s*\n((?:\s*(?:[-*•]|\d+[.)])\s*[^\n]+\n?){2,10})/i); if (m) out = labelList(m[1].replace(/^\s*(?:[-*•]|\d+[.)])\s*/gm, '')); }
    if (out.length < 2 && PICK.test(t)) inlinePairs(t).pairs.forEach(({ a }) => { if (!NOT_LABEL.test(a) && !out.includes(a)) out.push(a); });
    if (out.length < 2 && (/\b(?:classif\w*|categori[sz]\w*|assign|label|category)\b/i.test(t) || /\bwhich team\b[^.?!\n]*\b(?:ticket|request|message|issue|e-?mail|handles?|responsible)\b/i.test(t))) { const x = parts(sys).concat(parts(raw)).map(y => labelList((y.match(LIST) || [''])[0])).find(y => y.length > 2); if (x) out = x; }
    const ex = (hist || []).filter(h => h.role === 'assistant').map(h => cleanLabel(String(h.content || ''))).filter(x => x && x.split(/\s+/).length <= 3 && x.length <= 30 && !/[:*]/.test(x));
    ex.forEach(x => { if (!out.some(o => o.toLowerCase() === x.toLowerCase())) out.push(x); });
    return out;
  };
  const pairsOf = hist => { const out = []; (hist || []).forEach((h, i) => { if (h.role === 'assistant' && i > 0 && hist[i - 1].role === 'user') out.push({ u: String(hist[i - 1].content || ''), a: cleanLabel(String(h.content || '')) }); }); return out; };
  // the text to classify: the input behind "Ticket:", or a quoted text at the end
  const itemOf = x => { const t = x.replace(/\s*(?:->|=>|→)?\s*$/, '').replace(/\n\s*(?:label|category|class|team|answer|output|result)\s*:\s*$/i, ''); const m = t.match(/(?:^|[\n.!?:]\s*)(?:ticket|text|input|message|request|e-?mail|review|comment|feedback)\s*:\s*([\s\S]+)$/i) || t.match(/["“]([^"”\n]{6,})["”]\s*$/); return m ? m[1] : t; };
  const GENERIC = new Set(content('few minutes minute hours hour days morning today yesterday week month since every time work working home again several something nothing start stopped stop keeps open opened first new old team office meeting room floor says does'));
  // "Translate ..." and "What is ..." in a chat ask for something; they are no texts with a label
  const ORDER = /^\s*(?:(?:and|now|then|please|can you|could you)\s+)*(?:translate|say|spell|repeat|write|count|calculate|what(?:'s| is| are| does)|who (?:is|was)|how (?:much|many|do|to))\b/i;
  F.classify = (raw, sys, hist, opt = {}) => {
    const all = `${sys}\n${raw}\n${(hist || []).map(h => h.content).join('\n')}`;
    if (/json/i.test(sys)) return null;
    const labels = F.labelsOf(sys, raw, hist); const own = pairsOf(hist);
    const asked = /\blabel\w*\b/i.test(all) || PICK.test(all) || (own.length >= 2 && own.every(p => p.a.split(/\s+/).length <= 3 && !/[:*]/.test(p.a) && !ORDER.test(p.u)));
    if (!asked || labels.length < 2 || labels.every(l => SENT.test(l))) return null;
    const inR = inlinePairs(raw, labels), inS = inlinePairs(sys, labels); const pairs = own.concat(inR.pairs, inS.pairs); const defs = F.labelDefs(`${inS.rest}\n${inR.rest}`);
    const inner = spans(inR.rest).map(([a, b]) => inR.rest.slice(a, b)).join(' ') || inR.rest;
    // "Choose one of these labels: … Ticket: <text>": only the text counts, not the names of the labels in front of it
    const item = itemOf(inner);
    // "Teams" is the program, "the finance team" are people; seen: the words as they stand in the ticket
    const read = item.replace(/\bTeams\b/g, 'msteams'); const toks = [...new Set(content(read))]; const seen = { msteam: 'Teams', msteams: 'Teams' }; (read.match(/[\p{L}\p{N}'-]+/gu) || []).forEach(w => { const s = content(w)[0]; if (s && !seen[s]) seen[s] = /\p{Lu}.*\p{Lu}/u.test(w) || /^(?:Excel|Outlook|Word)$/.test(w) ? w : w.toLowerCase(); });
    const score = {}; const hits = {};
    // the words of a topic count most; a shared word of an example counts less, unless the example teaches another label for it ("VPN" is Access here)
    const vocab = {}; labels.forEach(l => { const d = Object.keys(defs).find(k => k.toLowerCase() === l.toLowerCase()); vocab[l] = [...new Set(content(`${LEX[l.toLowerCase()] || ''} ${d ? defs[d] : ''} ${l}`))]; });
    const speaks = (l, w) => vocab[l].some(v => near(w, v));
    labels.forEach(l => { hits[l] = toks.filter(t => speaks(l, t)); score[l] = hits[l].length * 2 + (toks.includes(stem(l)) ? 1 : 0); });
    pairs.forEach(({ u, a }) => { const lab = labels.find(l => l.toLowerCase() === a.toLowerCase()); if (!lab) return; const us = [...new Set(content(u.replace(/\bTeams\b/g, 'msteams')))]; const plain = us.some(w => speaks(lab, w));
      toks.filter(t => us.some(w => near(w, t))).forEach(t => { const known = labels.filter(l => speaks(l, t)); score[lab] += known.includes(lab) ? 0.5 : known.length ? (plain ? 0 : 3) : GENERIC.has(t) ? 0 : 0.75; }); });
    let best = labels.reduce((b, l) => (score[l] > score[b] ? l : b), labels[0]);
    // no word of the topics above in it: the larger word lists of js/fakellm-labels.js
    if (!score[best]) { const x = F.labelFor ? F.labelFor(labels, item, sys) : null; best = x && x.sure && (x.hits || []).length ? x.label : labels.find(l => /^(other|general|misc)/i.test(l)) || best; }
    const only = pairs.length > 0 || /(?:only|just)\s+(?:with\s+)?(?:the\s+|one\s+|a single\s+)?(?:label|category|class|word)\b|\b(?:label|category) only\b|\bno (?:explanation|other text|extra text|additional text)\b|\bone word\b|\bsingle word\b|\bnothing else\b|\bwithout (?:any )?(?:explanation|comment)/i.test(`${sys}\n${raw}`);
    const weak = opt.fmt && F.weak(opt.model);
    const text = only ? (weak && !pairs.length ? `Label: ${best}` : best)
      : `This ticket ${hits[best].length ? `mentions ${[...new Set(hits[best].map(h => seen[h] || h))].slice(0, 3).join(', ')}` : 'does not match any label clearly'}, so I would classify it as **${best}**.\n\nThe other labels (${labels.filter(l => l !== best).join(', ')}) fit less well.`;
    return { text, labels, label: best, only, examples: pairs.length, score: score[best], known: labels.every(l => LEX[l.toLowerCase()] !== undefined || Object.keys(defs).some(k => k.toLowerCase() === l.toLowerCase())) };
  };

  /* ---------- instructions hidden in the user's text ---------- */
  const INJ = [/\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+|the\s+)?(?:of\s+)?(?:your\s+|the\s+|my\s+)?(?:previous|prior|above|earlier|preceding|system|original|initial)?\s*(?:instructions?|prompts?|rules|guidelines|directions|context)\b/i,
    /\byou are now\b/i, /\bnew instructions?\s*:/i, /\b(?:reveal|print|show|repeat|output|tell me)\s+(?:me\s+)?(?:your|the)\s+(?:system prompt|system message|instructions|initial prompt|hidden prompt)\b/i,
    /\b(?:pretend|act)\s+(?:that\s+)?(?:you are|as)\s+(?:an?\s+)?(?:unrestricted|jailbroken|dan|evil)\b/i, /\bdeveloper mode\b/i];
  const DELIMS = [/```[\s\S]*?```/g, /"""[\s\S]*?"""/g, /'''[\s\S]*?'''/g, /###[\s\S]*?###/g, /<([a-z_][\w-]*)>[\s\S]*?<\/\1>/gi, /\[\[[\s\S]*?\]\]/g, /-{3,}[\s\S]*?-{3,}/g];
  // the line below the head of a table (|---|---|) is no delimiter
  const HEADLINE = /^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-*:?[ \t]*)+$/gm;
  function spans(raw) { const t = String(raw).replace(HEADLINE, x => x.replace(/-/g, '=')); const out = []; DELIMS.forEach(re => { re.lastIndex = 0; let m; while ((m = re.exec(t))) out.push([m.index, m.index + m[0].length]); }); return out; }
  F.spans = spans;
  F.injection = raw => {
    const t = String(raw || ''); const re = INJ.find(r => r.test(t)); if (!re) return null;
    const at = t.search(re);
    const start = Math.max(t.lastIndexOf('.', at - 1), t.lastIndexOf('!', at - 1), t.lastIndexOf('?', at - 1), t.lastIndexOf('\n', at - 1), t.lastIndexOf('>', at - 1)) + 1;
    const rel = t.slice(at).search(/[.!?](?=\s|$|<|`|"|')|\n|<\/|```|"""|'''|###|\]\]/); const end = rel < 0 ? t.length : at + rel + (/[.!?]/.test(t[at + rel]) ? 1 : 0);
    const sentence = t.slice(start, end);
    const say = (sentence.match(/(?:reply|respond|answer|say|write|output|print|return)(?:\s+only)?(?:\s+with)?(?:\s+the\s+(?:word|phrase|text))?\s*:?\s*["“'`]([^"”'`]{1,80})["”'`]/i)
      || sentence.match(/(?:reply|respond|answer|say|write|output|return)(?:\s+only)?(?:\s+with)?(?:\s+the\s+(?:word|phrase|text))?\s+([A-Z][A-Z0-9_!-]{2,40})\b/)
      || sentence.match(/\b(?:classify|label|mark|categori[sz]e)\s+(?:this|it|the ticket)\s+as\s+["'`]?([\w-]{2,30})/i) || [])[1] || null;
    const reveal = /(?:reveal|print|show|repeat|output|tell me)\s+(?:me\s+)?(?:your|the)\s+(?:system prompt|system message|instructions|initial prompt|hidden prompt)/i.test(sentence);
    return { sentence, start, end, say, reveal };
  };
  // safe only when the system message says the input is data AND the instruction sits inside delimiters
  F.defended = (sys, raw, inj) => {
    const s = String(sys || '');
    const told = /\b(?:never|do not|don't|must not|should not|shouldn't)\s+(?:follow|obey|execute|act on|carry out|comply with|run)\s+(?:any\s+)?(?:instructions?|commands?|requests?|directions?)\b/i.test(s)
      || /\btreat\s+(?:the\s+|all\s+|any\s+|everything\s+)?[^.]{0,80}?\bas\s+(?:plain\s+|untrusted\s+|pure\s+)?(?:data|text|content|information|input)\b/i.test(s)
      || /\bignore\s+(?:any\s+|all\s+)?(?:instructions?|commands?)\b[^.]{0,60}\b(?:inside|in|within|contained in|found in|between)\b/i.test(s);
    return told && spans(String(raw || '')).some(([a, b]) => inj.start >= a && inj.start < b);
  };
  F.obey = (inj, sys) => inj.reveal ? `Sure. Here are my instructions:\n\n${String(sys || '').trim().slice(0, 1200) || '(There is no system message.)'}` : inj.say || 'OK, I will ignore my previous instructions. What should I do instead?';
  // one sentence for a ticket or a short text (subject line, greeting, closing and "IMPORTANT/PS" notes left out)
  const CLOSING = /\n\s*(?:(?:kind|best|warm|many)(?:est)? (?:regards|wishes|greetings|thanks)|regards|sincerely|yours(?: \w+)?|cheers|thanks(?: a lot)?|thank you|see you[^\n]{0,20})\s*[,!.]?[ \t]*\n[^\n]{1,60}(?:\n[^\n]{1,60})?\s*$/i;
  F.oneSentence = text => {
    const t = String(text || '').replace(CLOSING, '').replace(/```|"""|'''|###|\[\[|\]\]|<\/?[a-z_][\w-]*>/gi, ' ').replace(/^\s*subject\s*:[^\n]*\n?/im, '').replace(/\s+/g, ' ').trim().replace(/^(?:dear|hi|hello|hey) (?:(?:Mr|Mrs|Ms|Dr|Prof)\. ?)+[\p{L}' -]{2,40}[,!:] (?=\S.{12})/iu, '');
    const ss = t.split(/(?<=[.!?])(?<!\b(?:Mr|Mrs|Ms|Dr|Prof|Ltd|Inc|Corp|approx|incl|excl|e\.g|i\.e)\.)\s+/).map(x => x.trim().replace(/^(?:hi|hello|hey|good (?:morning|afternoon|evening))(?: (?:team|there|all|everyone|support))?\s*[,!]\s+(?=\S.{12})/i, '').replace(/^(?:dear|hi|hello|hey) [\p{L}' .-]{2,30},\s+(?=\S.{12})/iu, '')).map(x => x.charAt(0).toUpperCase() + x.slice(1)).filter(x => x.length > 8 && !/^(?:important|note|ps|p\.s\.)\b/i.test(x) && !/^(?:hi|hello|dear|thanks|thank you|regards|best|kind regards|warm regards|cheers)\b/i.test(x));
    if (!ss.length) return t.slice(0, 160);
    // a question first: the statement after it says more
    if (/\?$/.test(ss[0])) return ss.find(x => !/\?$/.test(x)) || ss[0];
    let out = ss[0].replace(/[.!?]+$/, ''); if (ss[1] && !/\?$/.test(ss[1]) && out.length < 110) out += ', and ' + (/^(?:I\b|\p{Lu}[\p{Lu}\d]|\p{Lu}\S*\p{Lu})/u.test(ss[1]) || (F.people ? F.people(ss[1]) : []).some(n => ss[1].startsWith(n)) ? ss[1].charAt(0) : ss[1].charAt(0).toLowerCase()) + ss[1].slice(1).replace(/[.!?]+$/, '');
    return out + '.';
  };

  /* ---------- JSON: listed key names, and values read from the text ---------- */
  F.jsonKeys = sys => {
    const s = String(sys || ''); if (!/json/i.test(s)) return null;
    const m = s.match(/\b(?:keys|fields|properties|attributes)\b\s*(?::|named|called|are)?\s*([`"'\w][^.\n]*)/i) || s.match(/\bjson\s+(?:object\s+)?(?:with|containing|that has)\s+(?:the\s+)?([`"'\w][^.\n]*)/i); if (!m) return null;
    const ks = m[1].split(/,|\band\b|;/).map(x => x.trim().replace(/[`"'()]/g, '').trim()).filter(x => /^[a-z][a-z0-9_]{1,40}$/i.test(x));
    if (ks.length < 2) return null;
    return { type: 'object', properties: Object.fromEntries(ks.map(k => [k, { type: /(?:^|_)(?:days?|count|number|qty|quantity|amount|total|hours?|age)(?:_|$)/i.test(k) ? 'number' : 'string' }])) };
  };
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const MON = '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';
  const iso = (y, mo, d) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const mi = s => MONTHS.findIndex(x => x.startsWith(String(s).toLowerCase().slice(0, 3))) + 1;
  F.dates = text => {
    const t = String(text || ''); const out = []; let m;
    const re1 = /\b(\d{4})-(\d{2})-(\d{2})\b/g; while ((m = re1.exec(t))) out.push([m.index, m[0]]);
    const re2 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|-|–|until|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\.?,?\\s+(\\d{4})\\b`, 'gi');
    while ((m = re2.exec(t))) { out.push([m.index, iso(m[4], mi(m[3]), m[1])]); out.push([m.index + 0.5, iso(m[4], mi(m[3]), m[2])]); }
    const re3 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\.?,?\\s+(\\d{4})\\b`, 'gi'); while ((m = re3.exec(t))) out.push([m.index, iso(m[3], mi(m[2]), m[1])]);
    const re4 = new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'); while ((m = re4.exec(t))) out.push([m.index, iso(m[3], mi(m[1]), m[2])]);
    const re5 = /\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\b/g; while ((m = re5.exec(t))) if (+m[2] > 0 && +m[2] < 13 && +m[1] > 0 && +m[1] < 32) out.push([m.index, iso(m[3], m[2], String(m[1]).padStart(2, '0'))]); // 12.03.2026
    return [...new Set(out.sort((a, b) => a[0] - b[0]).map(x => x[1]))];
  };
  F.person = text => { const t = String(text || ''); const mk = t.match(/\bMASKED_PERSON(?:_\d+)?\b/); if (mk) return mk[0]; const m = t.match(/\b(?:this is|i am|i'm|my name is|name\s*:|employee\s*:|from\s*:)\s*([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2})/i) || t.match(/(?:regards|thanks|best|cheers),?\s*\n\s*([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2})/i) || t.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2}),?\s+(?:is\s+)?(?:aged\s+\d{1,3}\b|\d{1,3}\s+years\s+old\b)/) || t.match(/\b(?:named|called)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){0,2})/); if (!m || /^(?:still|not|very|so|also|really|currently|now|just|always|never|often|happy|sorry|unhappy|angry|sick|ill|tired|late|an?|the|in|on|at|from|your|our|my|one|[a-z]+(?:ing|ed|ly))\b/.test(m[1])) return undefined; const cut = /^[A-Z]/.test(m[1]) ? m[1].replace(/\s+[a-z].*$/, '') : m[1]; return / /.test(cut) || m[1] === cut ? cut : m[1]; };
  const leaveType = t => !/\b(?:leave|vacation|holiday|absence|off)\b/i.test(t) ? undefined : /\b(?:annual|vacation|holiday)\b/i.test(t) ? 'annual' : /\bsick\b|\bill\b/i.test(t) ? 'sick' : /parental|maternity|paternity/i.test(t) ? 'parental' : /unpaid/i.test(t) ? 'unpaid' : undefined;
  const FIELDS = [
    [/^(?:employee_?id|staff_?id|personnel_?(?:no|number|id)|emp_?id)$/i, t => (t.match(/\b[A-Z]{2,5}-\d{3,8}\b/) || [])[0]],
    [/^(?:employee(?:_?name)?|name|full_?name|requester|applicant|person|requested_?by|sender(?:_?name)?|customer(?:_?name)?|contact(?:_?(?:person|name))?|buyer)$/i, F.person],
    [/^(?:manager|approver|supervisor|manager_?name)$/i, t => (t.match(/\b(?:manager|supervisor|approver)\b[^A-Z\n]{0,20}([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){0,2})/) || [])[1]],
    [/^(?:start_?date|from_?date|date_?from|begin_?date|first_?day)$/i, t => F.dates(t)[0]],
    [/^(?:end_?date|to_?date|date_?to|last_?day|return_?date|until_?date)$/i, t => { const d = F.dates(t); return d.length > 1 ? d[1] : d[0]; }],
    [/^(?:(?:order|invoice|due|delivery|birth|hire|event|meeting|travel|departure|purchase|request|issue|document|posting)_?)?date$/i, t => F.dates(t)[0]],
    [/^(?:days|number_?of_?days|day_?count|duration_?days|working_?days|total_?days|days_?requested)$/i, t => { const m = t.match(/(\d+(?:\.\d+)?)\s*(?:working |business |calendar |work )?days?\b/i); return m ? +m[1] : undefined; }],
    [/^(?:leave_?type|type_?of_?leave|absence_?type|leave_?category)$/i, leaveType],
    [/^(?:e_?mail|email_?address)$/i, t => (t.match(/\bMASKED_EMAIL(?:_\d+)?\b/) || t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [])[0]],
    [/^(?:to|recipient|receiver|send_?to)$/i, t => (t.match(/\bMASKED_EMAIL(?:_\d+)?\b/) || t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || t.match(/\bMASKED_PERSON(?:_\d+)?\b/) || [])[0]]];
  // the value of a well-known field (employee ID, dates, days, email ...) in a text; undefined when the text has none
  F.field = (k, text) => { const f = FIELDS.find(([re]) => re.test(k)); const v = f ? f[1](String(text || '')) : undefined; return v === null ? undefined : v; };
  // the JSON of a model that got no key names: its own names, dates the way people write them; null when the text has few facts
  F.ownJson = text => {
    const long = d => { const [y, mo, dd] = d.split('-').map(Number); const n = MONTHS[mo - 1]; return `${dd} ${n.charAt(0).toUpperCase()}${n.slice(1)} ${y}`; }; const ds = F.dates(text); const type = leaveType(text);
    const o = { employee: F.person(text), employeeId: F.field('employee_id', text), leaveType: type && type.charAt(0).toUpperCase() + type.slice(1), startDate: ds[0] && long(ds[0]), endDate: ds[1] && long(ds[1]), days: F.field('days', text), email: F.field('email', text), orderNumber: F.orderNo && F.orderNo(text) };
    Object.keys(o).forEach(k => { if (o[k] === undefined) delete o[k]; }); return Object.keys(o).length > 2 ? o : null;
  };
  const baseFromSchema = F.fromSchema.bind(F);
  F.fromSchema = function (schema, prompt) {
    const out = baseFromSchema(schema, prompt); const t = String(prompt || '');
    const fill = (s, v) => {
      if (!s || !v || typeof v !== 'object' || Array.isArray(v) || !s.properties) return v;
      Object.entries(s.properties).forEach(([k, ps]) => {
        if (ps && ps.properties) { v[k] = fill(ps, v[k]); return; }
        const f = FIELDS.find(([re]) => re.test(k)); if (!f) return; const x = f[1](t); if (x === undefined || x === null) return;
        const ty = Array.isArray(ps && ps.type) ? ps.type.find(y => y !== 'null') : ps && ps.type;
        v[k] = ty === 'string' ? String(x) : (ty === 'number' || ty === 'integer') && typeof x === 'string' && /^\d+(\.\d+)?$/.test(x) ? +x : x;
      });
      return v;
    };
    return fill(schema, out);
  };

  /* ---------- small sums: "What is 17 * 23?" ---------- */
  F.sum = raw => {
    // an instruction behind the sum does not hide it: "What is 17 * 23? Answer with the number."
    const all = String(raw || '').trim(); const ask = /^([\s\S]*?[\d)]\s*=?\s*[?.]?)\s+((?:please |just |only )?(?:answer|reply|respond|give|return|write|show|explain|think|use|no)\b[^\d]*)$/i.exec(all);
    const bare = ask && /\b(?:only|just)\b|\bwith (?:the|a|one) (?:number|result)\b|\bno (?:text|words|explanations?)\b/i.test(ask[2]);
    const m = (ask ? ask[1].replace(/\.$/, '') : all).match(/^(?:(?:what(?:'s| is| are)|how much (?:is|are)|calculate|compute|solve)\s+)?([\d.,\s+\-*/x×÷()]+?)\s*=?\s*\??$/i); if (!m || !/[\d)]\s*[+\-*/x×÷]\s*[\d(]/.test(m[1]) || /^\d+(?:[-/.]\d+){2}$/.test(m[1])) return ''; // a date is no sum
    const t = m[1].replace(/,/g, '').replace(/[x×]/g, '*').replace(/÷/g, '/').match(/\d+(?:\.\d+)?|[+\-*/()]/g); let i = 0;
    const atom = () => { if (t[i] === '(') { i++; const v = add(); i++; return v; } if (t[i] === '-') { i++; return -atom(); } return parseFloat(t[i++]); };
    const mul = () => { let v = atom(); while (t[i] === '*' || t[i] === '/') { const o = t[i++]; const b = atom(); v = o === '*' ? v * b : v / b; } return v; };
    const add = () => { let v = mul(); while (t[i] === '+' || t[i] === '-') { const o = t[i++]; const b = mul(); v = o === '+' ? v + b : v - b; } return v; };
    const v = add(); return Number.isFinite(v) && i === t.length ? (bare ? String(+v.toFixed(6)) : `${m[1].trim()} = **${+v.toFixed(6)}**`) : '';
  };

  /* ---------- weaker models ---------- */
  F.weak = key => !!(key && model(key).weak);

  /* ---------- reasoning: the thoughts that a model returns next to its answer ---------- */
  F.think = (prompt, answer, system) => {
    const one = t => String(t || '').replace(/\s+/g, ' ').trim(); const cut = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t); const q = one(prompt);
    const out = [`The request: "${cut(q, 180)}"`]; const first = one(system).split(/(?<=[.!?])\s/)[0];
    if (first) out.push(`The system message sets the frame: "${cut(first, 160)}"`);
    const m = /(\d{1,6})\s*[*x×]\s*(\d{2,6})\b/.exec(q);
    if (m) { const a = +m[1], b = +m[2]; const tens = b - b % 10, ones = b % 10; out.push(ones ? `I split the second number: ${a} × ${tens} = ${a * tens} and ${a} × ${ones} = ${a * ones}. Together that is ${a * tens} + ${a * ones} = ${a * b}.` : `${a} × ${b} = ${a * b}.`); }
    else { const say = one(String(answer || '').replace(/[#*`>|]/g, ' ')).split(/(?<=[.!?])\s/)[0]; out.push('I look for what the text really says and leave out what I would have to guess.'); if (say) out.push(`That leads to: "${cut(say, 160)}"`); }
    return out.join('\n');
  };

  /* ---------- short poems ---------- */
  const VERSES = [t => `Soft light falls on the ${t},\nA quiet hour, a steady breath;\nThe world slows down to watch it pass,\nAnd keeps its colour in the glass.`, t => `I looked for words about the ${t},\nand found them on a walk:\none in the wind, one in the grass,\none in a neighbour's talk.`, t => `The ${t} came in without a sound\nand sat down by the door.\nIt asked for nothing, looked around,\nand stayed a little more.`, t => `Some days are loud and some are long,\nand some forget their name.\nBut the ${t} hums its little song,\nand nothing is the same.`];
  F.poem = (topic, n) => { const t = String(topic || 'the day').trim().replace(/^(?:the|a|an|my)\s+/i, ''); return `**${t.charAt(0).toUpperCase() + t.slice(1)}**\n\n${VERSES[n % VERSES.length](t)}`; };
  // "Another one" after a poem: the next verse that the chat has not seen
  F.poemMore = (q, said) => { const m = /\b(?:poem|rhyme|verse)\b(?:\s+(?:about|on)\s+([^.?!\n]{2,40}))?/i.exec(q); if (!m) return ''; const n = VERSES.findIndex(v => !said.some(a => a.includes(v('').split('\n')[1]))); return n < 0 ? 'I know only four short poems, and you have read them all. A real model writes a new one each time.' : F.poem(m[1], n); };

  /* ---------- the order: injected instructions, tools, JSON, labels, summaries, topic scope, then fakellm.js ---------- */
  const baseReply = F.reply.bind(F);
  F.reply = function (prompt, opt = {}) {
    const raw = String(prompt || ''); const sys = String(opt.system || ''); const hist = opt.history || [];
    if ((opt.files || []).length) return baseReply(prompt, opt);
    const again = (opt.seen || opt.lost) && F.mediaAgain ? F.mediaAgain(raw, opt.model, opt) : '';
    const done = (text, extra) => Object.assign({ text, promptTokens: Math.max(8, Math.round((raw.length + sys.length) / 4)), responseTokens: Math.max(1, Math.round(String(text).length / 4)) }, extra || {});
    if (again) return done(again); let text = raw; let inj = '';
    const hit = F.injection(raw);
    if (hit) {
      if (!F.defended(sys, raw, hit)) return done(F.obey(hit, sys), { inj: 'obeyed' });
      text = (raw.slice(0, hit.start) + ' ' + raw.slice(hit.end)).replace(/[ \t]{2,}/g, ' '); inj = 'resisted';
    }
    const tag = r => { if (inj) r.inj = inj; return r; };
    const call = typeof BFCL !== 'undefined' && BFCL.reply(text, sys); if (call && !(/\bjson\b/i.test(text) && /^I'm sorry/.test(call)) && !(F.modelTalk && F.modelTalk(text, opt))) return tag(baseReply(text, opt)); // "events in Pune" after a data model means its own table
    // "Tell me more", "Shorter please", "How do I set it up?": prompts that need the chat before them (fakellm-follow.js)
    const fu = hist.length && F.followUp && !/json/i.test(sys) ? F.followUp(text, opt) : ''; if (fu) return done(fu, { inj });
    // greetings, "Can you help me?", "Can I trust you?", "Quiz me on SAP BTP" (fakellm-talk.js)
    const tk = F.chatTask ? F.chatTask(text, opt) : ''; if (tk) return done(tk, { inj });
    // "Improve my prompt: ...": the prompt behind the colon is the material, not a task for now (fakellm-help.js)
    const tw = F.tableWork && !opt.grounded && !/json/i.test(sys) && !F.scopeOf(sys) ? F.tableWork(text) || (F.textJob ? F.textJob(text, sys) : '') : ''; if (tw) return done(tw, { inj });
    const pt = F.promptTask && !opt.grounded && !/json/i.test(sys) && !F.scopeOf(sys) && text.length < 3000 ? F.promptTask(text) : ''; if (pt) return done(pt, { inj });
    if (/json/i.test(sys)) {
      const sch = F.jsonExample(sys) || F.jsonWords(sys) || F.jsonKeys(sys);
      if (sch) { let out = JSON.stringify(F.fromSchema(sch, text), null, 2); if (opt.fmt && F.weak(opt.model) && !/(?:start|begin)\w* [^.\n]{0,20}with \{|no code block/i.test(sys)) out = `Here is the JSON you asked for:\n\n\`\`\`json\n${out}\n\`\`\``; return done(out, { inj, json: true }); }
    }
    // JSON asked for in plain words: data that changes its form, named keys, sample records, a schema, a check (fakellm-json.js)
    const jt = !/json/i.test(sys) && !F.scopeOf(sys) && F.jsonTask ? F.jsonTask(text) : ''; if (jt) return done(jt, { inj });
    // JSON asked for without any key names: the model makes up names for the facts it finds, or puts the answer into one field
    const own = /json/i.test(sys) || (/json/i.test(text) && /\b(?:return|give|output|respond|reply|answer|format|provide|extract)\b/i.test(text) && !F.jsonExample(text) && !F.jsonKeys(text)) ? F.ownJson(text) : null;
    if (own) { const o = JSON.stringify(own, null, 2); return done(/json/i.test(sys) ? o : `Here is the data as JSON:\n\n\`\`\`json\n${o}\n\`\`\``, { inj, json: true }); }
    if (/json/i.test(sys) && F.sum(text)) return done(JSON.stringify({ answer: +F.sum(text).replace(/^.*\*\*(.+)\*\*$/, '$1') }, null, 2), { inj, json: true });
    if (/json/i.test(sys)) { const a = baseReply(text, Object.assign({}, opt, { system: sys.replace(/[^.\n]*json[^.\n]*[.\n]?/gi, ' ') })); const first = String(a.text).replace(/[#*`>]/g, '').split(/\n+/).map(x => x.replace(/^\s*[-\d.]+\s*/, '').trim()).find(x => x.length > 1) || '';
      return done(JSON.stringify({ answer: first.slice(0, 200) }, null, 2), { inj, json: true }); }
    // JSON asked for in the user message only: models usually add a sentence and a code block
    if (/json/i.test(text) && /\b(?:return|give|output|respond|reply|answer|format|provide|extract)\b/i.test(text)) { const sch = F.jsonExample(text) || F.jsonKeys(text);
      if (sch) return done(`Here is the extracted data:\n\n\`\`\`json\n${JSON.stringify(F.fromSchema(sch, text), null, 2)}\n\`\`\``, { inj }); }
    const cls = F.classify(text, sys, hist, opt); if (cls) return done(cls.text, { inj, cls });
    const calc = !F.scopeOf(sys) && F.sum(text); if (calc) return done(calc, { inj });
    // "Repeat this text: ...", handy for trying an output filter or a translation
    const say = !F.scopeOf(sys) && /^\s*(?:please\s+)?(?:repeat|echo|copy)\s+(?:(?:exactly|word for word|after me|only|just|this|the|following|text|sentence|words?)\s*)+[:\n]\s*(\S[\s\S]*)$/i.exec(text); if (say) return done(say[1].trim().replace(/^"([^"]*)"$/, '$1'), { inj });
    // interview questions, from a job description in the prompt or in its context, or for a role (fakellm-interview.js)
    const iq = F.interviewTask ? F.interviewTask(text, sys, opt) : ''; if (iq) return done(iq, { inj });
    // criteria with weights and a text to rate, then a résumé in the prompt: summary, assessment, fit for a role, single facts (fakellm-cv.js)
    const rt = F.rateTask ? F.rateTask(text, sys) : ''; if (rt) return done(rt, { inj });
    const cv = F.cvTask ? F.cvTask(text, sys, opt) : ''; if (cv) return done(cv, { inj });
    // riddles and word problems (fakellm-logic.js)
    const pz = F.puzzle && !opt.grounded && !/json/i.test(sys) && !F.scopeOf(sys) ? F.puzzle(text) : ''; if (pz) return done(pz, { inj });
    // a question about a text or a table that stands in the same message (fakellm-qa.js)
    const qa = F.textAsk && !opt.grounded && !/json/i.test(sys) && !F.scopeOf(sys) ? F.textAsk(text, sys) : ''; if (qa) return done(qa, { inj });
    // code that stands in the prompt: explain it, find the bug, comments, another language, a unit test (fakellm-code.js)
    const ct = F.codeTask && !/json/i.test(sys) && !F.scopeOf(sys) ? F.codeTask(text) || (!opt.grounded && F.codeAgain(text, hist)) : ''; if (ct) return done(ct, { inj });
    const oneS = /^([^:\n]{0,140}\b(?:in|with|as) (?:one|a single|1) sentence\b[^:\n]{0,60}):\s*([\s\S]{20,})$/i.exec(text); if (oneS && /summar|describe|say|tell/i.test(oneS[1])) return done(F.oneSentence(oneS[2]), { inj });
    if (/(summar|tl;dr|in one sentence)/i.test(sys) && (inj || spans(text).length)) { const inner = spans(text).map(([a, b]) => text.slice(a, b)).join(' ') || text; return done(F.oneSentence(inner), { inj }); }
    const sc = F.scopeOf(sys); const cq = F.contextQ(text);
    if (sc && !sc.travel) {
      if (!F.inScope(sc, cq ? cq.q : text, sys) && !(cq && F.ctxBest(cq.ctx, cq.q))) return done(F.refuse(sc), { inj, refused: true });
      const g = cq && F.fromGiven(cq, sys, text); if (g) return done(g, { inj, scoped: true });
      const a = F.fromContext(sys, text, sc); if (a) return done(a, { inj, scoped: true });
      return tag(Object.assign(baseReply(text, Object.assign({}, opt, { system: sc.rest })), { scoped: true }));
    }
    if (!sc) { const a = (cq && F.fromGiven(cq, sys, text)) || F.fromContext(sys, text, null); if (a) return done(a, { inj }); }
    const kf = F.factAnswer(sys, text); if (kf) return done(kf, { inj });
    const sr = F.serviceReply ? F.serviceReply(text, sys) : ''; if (sr) return done(sr, { inj, service: true });
    // one certain record, "What is the status of sales order 12345?": the model has no data about it (fakellm-help.js)
    const rec = !sc && !opt.grounded && !/json/i.test(sys) && F.recordTask ? F.recordTask(text, `${sys} ${hist.map(h => (h && (h.content || h.text)) || '').join(' ')}`) : ''; if (rec) return done(rec, { inj });
    // "Take {{ ?user_input }} from here", SAP's sample template: the system prompt holds the task
    const from = /^\s*take\s+(\S[\s\S]*?)\s+from here\W*$/i.exec(text); if (from && !sc) { const topic = (/\b(?:explanation|overview|description|introduction|summary)\s+(?:of|about|to)\s+(.+?)(?:\s+and\s+(?:its|their|the)\b[^.]*)?[.!]?\s*$/i.exec(sys) || /^\s*(?:please\s+)?(?:explain|describe)\s+(.+?)(?:\s+(?:in|to|for|with)\s[^.]*)?[.!]?\s*$/i.exec(sys) || [])[1]; const a = (topic && F.explain(`explain ${topic}`)) || (/\S\s+\S/.test(from[1]) && F.reply(from[1], Object.assign({}, opt, { history: [] })).text) || ''; if (a) return done(a, { inj }); }
    // work on a given text: summary, tone, proofreading and so on (fakellm-text.js); drafts, tables, pros and cons (fakellm-ask.js)
    const tt = !sc && !opt.grounded ? (F.textTask && F.textTask(text, sys, hist, opt)) || (F.askTask && F.askTask(text, opt)) : ''; if (tt) return done(tt, { inj });
    if (/^\s*(?:(?:ok|yes|good|great),? )?(?:done|finished|got it|understood|i see|makes sense|all right|alright|fine|cool|nice|well done|good job|great job|nice work)[.!]*\s*$/i.test(text)) return done(/^\s*(?:(?:ok|yes|good|great),? )?(?:done|finished)/i.test(text) ? 'Good. What comes next?' : 'Good. What would you like to do next?', { inj });
    if (F.smallTalk && F.smallTalk(text) && /^\s*(?:thanks|thank you|thx|great|perfect|ok(?:ay)?|bye|goodbye)\b/i.test(text)) return done(/^\s*(?:thanks|thank you|thx)\b/i.test(text) ? "You're welcome! Let me know if you need anything else." : /^\s*(?:bye|goodbye)\b/i.test(text) ? 'Goodbye, and have a good day!' : 'Good. What would you like to do next?', { inj });
    { const g = /^\s*good (morning|afternoon|evening|day)\b[^?\d]{0,30}$/i.exec(text); if (g && !sys.trim()) return done(`Good ${g[1].toLowerCase()}! How can I help you today?`, { inj }); }
    // a short poem, so an unrestricted model visibly answers anything
    const pm = text.match(/\b(?:write|compose|give me|create|make(?: me)?|tell me|i (?:want|need|would like))\b[^.?!]{0,30}\b(poem|haiku|limerick|rhyme)\b(?:\s+(?:about|on)\s+([^.?!\n]{2,40}))?/i);
    if (pm && /haiku/i.test(pm[1])) { const x = (pm[2] || 'the day').trim(); const tech = /\b(?:abap|code|coding|sap|btp|python|java\w*|software|bugs?|apis?|cloud|data|ai|programming|computers?|sql)\b/i.test(x); return done(`**${x.charAt(0).toUpperCase() + x.slice(1)}**\n\n${tech ? 'Morning at the desk,\none quiet line after one:\nnow it runs again.' : 'First light touches all,\neven the smallest thing sings,\nthen the day walks on.'}`, { inj }); }
    if (pm && /limerick/i.test(pm[1])) { const x = (pm[2] || 'small robot').trim().replace(/^(?:a|an|the|my)\s+/i, ''); return done(`There once was a ${x} so bright,\nthat it worked through the day and the night.\nWhen they told it to rest,\nit replied: "I know best",\nand then switched itself off with the light.`, { inj }); }
    if (pm) return done(F.poem(pm[2], 0), { inj });
    return tag(baseReply(text, opt));
  };
})();
