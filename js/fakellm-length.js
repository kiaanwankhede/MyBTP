/* MyBTP – the practice model: how long an answer may be. "Answer in one or two sentences", "max. 3 sentences", "in three bullet points",
   "keep it short": the long answer is cut to what matters most. An article keeps its definition, a comparison one sentence per side, steps
   become one sentence with numbers, a list its names. Programs, e-mails, JSON and poems stay as they are. */
'use strict';
(function () {
  const F = FakeLLM;

  /* ---------- the rule ---------- */
  const NUM = { a: 1, 'a single': 1, one: 1, 'a couple of': 2, two: 2, 'a few': 3, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const num = x => +x || NUM[String(x || '').toLowerCase().replace(/\s+/g, ' ')] || 0;
  const N = '(a single|a couple of|a few|one|two|three|four|five|six|seven|eight|nine|ten|a|\\d{1,2})';
  const UNIT = new RegExp(`(?<![\\w-])${N}(?:\\s*(?:or|to|-|–)\\s*${N})?[\\s-]+(?:(?:very|short|simple|brief|full|clear|complete|concise|plain|crisp|whole|small)(?:\\s*,\\s*|\\s+and\\s+|\\s+))*(sentences?|bullet[- ]?points?|bullets|points|paragraphs?|lines?)\\b`, 'gi');
  const LESS = /(?:at most|at maximum|at the most|no more than|not more than|up to|max(?:imum)?\.?(?: of)?|within|not exceed)\s*$/i, UNDER = /(?:under|less than|fewer than|below)\s*$/i, AFTER = /^\s*,?\s*(?:max(?:imum)?\b|at most|at the most|or (?:less|fewer|shorter)\b)/i;
  const ASKS = /(?:^|[:;,(\n]|[.!?]\s|\b(?:in|with|use|using|write|give|give me|exactly|precisely|only|just|about|around|roughly|as|to|be|is|than|only in|have|has|contain|contains))\s*$/i;
  const SOFT = /\b(?:briefly|in brief|in short|in a nutshell|concisely|(?:keep|make) (?:it|this|that|(?:the|your) (?:answers?|repl(?:y|ies)|responses?|explanation)) (?:very |as )?(?:short|brief|concise)|(?:a )?(?:short|brief|quick|concise) (?:answer|explanation|definition|overview)|be (?:very )?(?:brief|concise|succinct)|short and simple|tl;?dr)\b/i;
  // "What is a line item?", "in a line of code": the word is no length
  const NOLENGTH = /^[\s-]+(?:items?|charts?|breaks?|graphs?|diagrams?|feeds?|numbers?|managers?|heights?|spacing|transformers?|embeddings?|splitters?|tokenizers?|editors?|styles?|types?)\b|^\s+of (?:code|business|credit|defen[cs]e|products?)\b/i;
  // { unit: 's' sentences | 'b' bullet points | 'p' paragraphs, min, max, exact }, or null. A text that somebody gives in quotes sets no rule
  F.lengthOf = ask => {
    const t = String(ask || '').replace(/["“][^"”\n]{12,}["”]/g, x => ' '.repeat(x.length)); let r = null;
    if (/\ba (?:short |brief )?sentence or two\b/i.test(t)) return { unit: 's', min: 1, max: 2 };
    for (const m of t.matchAll(UNIT)) {
      const before = t.slice(Math.max(0, m.index - 40), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 24); const less = LESS.test(before) || AFTER.test(after), under = UNDER.test(before);
      if ((!less && !under && !ASKS.test(before)) || NOLENGTH.test(t.slice(m.index + m[0].length)) || (/^a$/i.test(m[1]) && /\bwhat(?:'s| is)\s*$/i.test(before))) continue; const unit = /^(?:sentence|line)/i.test(m[3]) ? 's' : /^para/i.test(m[3]) ? 'p' : 'b'; if (unit === 'b' && /^points?$/i.test(m[3]) && !/\b(?:in|as|with)\s*$/i.test(before)) continue;
      const a = num(m[1]), b = num(m[2]); if (!a) continue; r = b > a ? { unit, min: a, max: b } : under ? { unit, min: 1, max: Math.max(1, a - 1) } : less || /^a few$/i.test(m[1]) ? { unit, min: 1, max: a, fill: true } : { unit, min: a, max: a, exact: true }; break;
    }
    if (!r && /\b(?:in|as|with|use|using)\s+(?:short\s+|a\s+)?(?:bullet[- ]?points|bullets|bullet(?:ed)? list)\b/i.test(t)) r = { unit: 'b', min: 1, max: 0 };
    return r;
  };
  const softly = t => (SOFT.test(String(t || '').replace(/["“][^"”\n]{12,}["”]/g, ' ')) ? { unit: 's', min: 1, max: 2 } : null);

  /* ---------- the parts of an answer ---------- */
  const clean = x => String(x).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); const dot = x => String(x).trim().replace(/[:;,]$/, '').replace(/([^.!?…"”)])$/, '$1.').replace(/([)"”])$/, (y, c, i, s) => (/[.!?]["”)]$/.test(s) ? c : `${c}.`));
  const PROPER = /^(?:SAP|Joule|English|German|French|Spanish|Hindi|Indian|Python|Java|JavaScript|Node|Spring|Kubernetes|Docker|Git|Linux|Windows|Excel|Word|Oracle|Microsoft|Azure|Google|Amazon|Anthropic|Mistral|Claude|Gemini|Nova|Meta|Llama|Cohere|Cloud Foundry|Cloud Connector|Kyma|Postman|Bruno|Fiori|Apache|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Boolean|Europe|Asia|Africa|India|Germany)\b/;
  const low = x => (/^(?:["“`*]|[A-Z]{2}|I\b|[A-Z]\w*[A-Z]|[A-Z]\.)/.test(x) || PROPER.test(x) ? x : x.replace(/^[A-Z]/, c => c.toLowerCase()));
  const small = x => (/^[A-Z][a-z]+ [a-z]/.test(x) ? low(x) : x); const and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]);
  // [{ kind: 'title' | 'head' | 'text' | 'list' | 'steps' | 'table', rows }]; a line in bold alone is a heading, a paragraph in italics a remark
  const partsOf = text => {
    const out = []; let cur = null;
    String(text).split('\n').forEach(l => {
      if (!l.trim()) { cur = cur && (cur.kind === 'list' || cur.kind === 'steps') ? cur : null; return; }
      const kind = /^#{1,6}\s/.test(l) ? (out.length ? 'head' : 'title') : /^\s*\|/.test(l) ? 'table' : /^\s*\d+[.)]\s/.test(l) ? 'steps' : /^\s*[-*•]\s/.test(l) ? 'list' : /^\s*\*\*[^*]+\*\*:?\s*$/.test(l) ? 'head' : 'text';
      if (kind === 'text' && cur && /^\s{2,}\S/.test(l) && cur.rows.length && cur.kind !== 'text') { cur.rows[cur.rows.length - 1] += ` ${l.trim()}`; return; }
      const row = l.trim().replace(/^#{1,6}\s+/, '').replace(kind === 'steps' ? /^\d+[.)]\s+/ : kind === 'list' ? /^[-*•]\s+/ : /^$/, '');
      if (cur && cur.kind === kind && kind !== 'head' && kind !== 'title') cur.rows.push(row); else out.push(cur = { kind, rows: [row] });
    });
    return out.filter(p => !(p.kind === 'text' && /^\*[^*][\s\S]*[^*]\*$/.test(p.rows.join(' '))));
  };
  const sentences = p => F.sentencesOf(clean(p.rows.join(' '))).map(dot);
  // "**Inner join:** Only rows …" has a name, "Start in minutes" has none
  const nameOf = x => (/^\*\*([^*]{2,60}?):?\*\*/.exec(x) || [])[1];

  /* ---------- one or two sentences from it ---------- */
  const words = x => String(x).split(/\s+/).length;
  const inShort = (x, hard) => { let s = F.sentencesOf(clean(x))[0] || clean(x); if (hard) s = s.replace(/\s*\([^)]*\)/g, '').replace(/,?\s+(?:for example|such as|because|so that|which|although|otherwise)\b.*$/i, ''); return s.replace(/[.;:,]+$/, ''); };
  const stepLine = (lead, rows) => { if (rows.length > 2 && rows.every(x => words(clean(x)) < 4)) return dot(`${/^In short$/.test(lead) ? '' : `${lead}: `}${and(rows.map(clean))}`); const line = hard => `${lead}: ${rows.map((x, i) => `${rows.length > 1 ? `(${i + 1}) ` : ''}${inShort(x, hard)}`).join('; ')}.`; const a = line(false); return words(a) > 60 ? line(true) : a; };
  // "Create a resource group" gives "To create a resource group", "Grounding (RAG): what speaks for it" gives "What speaks for grounding (RAG)"
  const DO = /^(?:create|call|use|write|add|deploy|set up|connect|build|read|find|change|delete|remove|open|install|start|stop|upload|download|check|test|send|get|give|make|run|move|import|export|share|assign|switch|keep|store|search|save|publish|bind|subscribe|extend|choose|protect|reduce|fix|handle|schedule|restart|mask|translate|filter|measure|compare|debug|transport|register|rotate|let|see|show|turn|trigger|activate|enable|configure|develop|copy|clean|cook|bake)\b/i;
  const leadOf = title => { const t = clean(title || ''); const m = /^(.+?): ((?:when|how|what|where|why)\b.*?) (?:it|them)$/i.exec(t); if (m) return `${m[2].replace(/^./, c => c.toUpperCase())} ${low(m[1])}`; if (!t) return 'In short'; return DO.test(t) ? `To ${low(t)}` : t; };
  // the names of a list, or its short items. With room for a second sentence the items of a short list keep what is said about them
  const listLine = (lead, rows, max) => { const names = rows.map(nameOf); const l = clean(lead).replace(/[.:]$/, ''); if (names.every(Boolean) && (rows.length > 3 || max < 2)) return [`${l}: ${and(names.map(small))}.`]; const items = rows.map(x => inShort(x)); return names.some(Boolean) && max > 1 ? [`${l}.`, `${items.map((x, i) => (i ? small(x) : x)).join('; ')}.`] : [`${l}: ${items.map(low).join('; ')}.`]; };
  const cells = r => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map(x => clean(x)); const cell = x => { const m = /^([^:]{3,40}): ([^:]+)$/.exec(x); return low(m ? `${m[1]} (${m[2].replace(/\.$/, '')})` : x); };
  const VERB = /^(?:means|says|stands for|shows|connects|stores|measures|checks|works|works on|travels|protects against|lives in|builds|changes|belongs to|gives an app|contains|returns|filters|keeps|keeps collections|counts|removes|compares|describes|finds a row by|can do|runs)$/i;
  // a comparison: { side: one sentence for each side } or { row: one sentence for each row }
  const compare = rows => {
    const [head, , ...body] = rows.map(cells); const names = head.slice(1), first = body[0]; if (!first || names.length < 1) return { row: rows.slice(2).map(x => dot(cells(x).join(': '))) };
    if (head[0]) return { row: [`${body.map(r => `${r[0]}: ${low(r[1] || '')}`).join('; ')}.`] }; const does = /^(?:[a-z]+s|does not)\b/i; // a table of things, one in each row
    const label = first[0], wide = first.slice(1).every(x => words(x) > 2) && !first.slice(1).some(x => /\?$/.test(x)); const acts = first.slice(1).every(x => does.test(x) && !/^(?:this|its|always|sales|rows|values|texts|systems|programs|products|things|events|parts|files|documents|names|numbers|words|tables|fields|columns|users|roles|costs|minutes|seconds|hours|days|libraries|fixed|others?|yes|less|as)\b/i.test(x)); const side = f => ({ side: names.map((n, i) => dot(f(n, cell(first[i + 1]), i))), row: body.slice(1).map(row) });
    const row = r => { const l = names.map((n, i) => `${low(r[i + 1] || '').replace(/[?.]$/, '')} (${small(n)})`); return dot(`${r[0].replace(/\?$/, '')}: ${l.join(l.some(x => /,|\?| or /.test(x)) ? '; ' : ', ')}`); };
    if (acts && /^(?:does|job|works|what it does)$/i.test(label)) return side((n, x) => `${n} ${x}`); if (wide && /^what (?:it|they) (?:is|are)$/i.test(label)) return side((n, x) => (/^(?:an?|the|one|another|SAP['’]s|your|any|every|several|only|just|part|open)\b/i.test(x) ? `${n} is ${x}` : `${n}: ${x}`));
    if (wide && VERB.test(label) && !/^(?:yes|no)\b/i.test(first[1])) return side((n, x) => `${n} ${label.toLowerCase()} ${x}`); if (wide && /^(?:does|job|what it does|made for|you \w+)$/i.test(label)) return side((n, x) => (/^(?:you|made)/i.test(label) ? `${n}: ${label.toLowerCase()} ${x}` : `${n}: ${x}`));
    if (wide && /^what \w+s$/i.test(label)) return side((n, x, i) => `${i ? 'With' : `${label} with`} ${small(n)}: ${x}`); return { row: body.map(row) };
  };
  // { l: the sentences that answer the question, more: what may follow } of an answer
  const read = (text, max) => { const table = p => { const x = compare(p.rows); if (!x.side) return x.row; return x.side.length > max ? [`${x.side.map(y => y.replace(/\.$/, '')).join('; ')}.`] : x.side.concat(x.row); };
    const ps = partsOf(text); const title = ps.find(p => p.kind === 'title'); const rest = ps.filter(p => p !== title); const cut = rest.findIndex(p => p.kind === 'head'); const top = cut < 0 ? rest : rest.slice(0, cut), low1 = cut < 0 ? [] : rest.slice(cut);
    const cook = low1.findIndex(p => p.kind === 'head' && /^\**(?:steps|preparation|method)\b/i.test(p.rows[0])); const say = p => (p.kind === 'text' ? sentences(p) : p.kind === 'table' ? table(p) : p.kind === 'head' ? [] : p.rows.map(x => dot(clean(x)))); const all = l => l.flatMap(say);
    if (cook >= 0 && low1[cook + 1] && low1[cook + 1].kind === 'steps') return { title, l: [stepLine(clean(top[0] ? top[0].rows[0] : title ? title.rows[0] : 'In short').replace(/[.:]$/, ''), low1[cook + 1].rows)], more: [] };
    const [a, b] = top.length ? top : low1.filter(p => p.kind !== 'head'); if (!a) return { title, l: [], more: [] }; const after = l => all((top.length ? top : low1).slice(l)).concat(top.length ? all(low1) : []); const name = title && title.rows[0];
    if (a.kind === 'steps') return { title, l: [stepLine(leadOf(name), a.rows)], more: after(1), rows: a.rows };
    if (a.kind === 'table') return { title, l: table(a), more: after(1), table: a.rows };
    if (a.kind === 'list') return { title, l: listLine(leadOf(name), a.rows, 1), more: after(1), rows: a.rows };
    const each = top.filter(p => p.kind === 'text' && nameOf(p.rows[0])); const half = top.find(p => /^About \*\*.+\*\* I have no reliable facts/.test(p.rows[0])); if (each.length > 1 || (each.length && half)) return { title, l: each.map(p => { const n = nameOf(p.rows[0]), x = sentences(p)[0].replace(/^[^:]{2,60}:\s+/, ''); return x.toLowerCase().includes(n.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/s$/, '')) || /^(?:it|they)\b/i.test(x) ? x.replace(/^./, c => c.toUpperCase()) : `${n}: ${low(x)}`; }).concat(half ? sentences(half)[0].replace(/,\s+and I would rather.*$/, '.') : []), more: [] };
    let s = sentences(a); const raw = clean(a.rows.join(' ')); if (b && b.kind === 'text' && /:$/.test(raw)) { s = F.sentencesOf(raw).slice(0, -1).map(dot).concat(sentences(b)); return { title, l: s, more: after(2) }; } if (b && (b.kind === 'list' || b.kind === 'steps') && (/:$/.test(raw) || (s.length === 1 && words(raw) < 9 && b.rows.every(nameOf)))) { const lead = F.sentencesOf(raw); const last = lead.pop() || raw; return { title, l: lead.map(dot).concat(b.kind === 'steps' ? stepLine(last.replace(/[.:]$/, ''), b.rows) : listLine(last, b.rows, max - lead.length)), more: after(2), rows: b.rows }; }
    return { title, l: s, more: after(1) };
  };
  // the heading goes, so the long name moves into the first sentence: "SAP Business Technology Platform (SAP BTP) is …"
  const named = (l, title) => { const h = /^(.+?)\s+\(([^)]+)\)\s*$/.exec(clean((title || { rows: [''] }).rows[0])); if (!h || !l.length) return l; const [, a, b] = h; const first = b.split(/[\s-]+/).map(w => w[0]).join('').toUpperCase(); if (/[A-Z]{2}/.test(b) && l[0].startsWith(`${b} `)) return [`${a} (${b})${l[0].slice(b.length)}`, ...l.slice(1)]; if (first === a.toUpperCase() && l[0].startsWith(`${a} `)) return [`${b} (${a})${l[0].slice(a.length)}`, ...l.slice(1)]; return l; };
  const groups = (l, n) => { const out = []; let i = 0; for (let k = 0; k < n; k++) { const size = Math.ceil((l.length - i) / (n - k)); out.push(l.slice(i, i + size)); i += size; } return out.filter(x => x.length); };
  const bold = x => x.replace(/^([^:.*`]{2,40}):\s/, '**$1:** ');
  const FIXED = t => /^\s*[[{<]/.test(t) || /^\s*(?:\*\*)?(?:subject|betreff)\b/im.test(t) || /^(?:dear|hi|hello|good (?:morning|afternoon|evening))\b[^\n]{0,60},\s*$/im.test(t);
  // answers whose list says more than its names
  const SHORTS = [[/^I can work on texts and answer questions, for example:/, 'I can summarize, translate and improve texts, sort them and find data in them, write code in SQL, Python, JavaScript, ABAP and CDS, and explain terms of SAP and AI.']];
  const CODE = /\b(?:code|program|script|snippet|sample|example|syntax|statement|query|command|python|java\s?script|typescript|java|curl|abap|sql|cap|cds|node(?:\.?js)?|langchain|langgraph|streamlit|show me|write)\b/i;
  F.cut = (text, r, q) => {
    let t = String(text || '').trim(); if (!t || !r || FIXED(t)) return text; const own = SHORTS.find(x => x[0].test(t)); if (own && r.unit !== 'b') return own[1];
    const said = r.unit === 's' && r.max === 1 && /^\*\*(Yes|No)\.\*\*\s+The text says: ["“]([^"”]+)["”]\.?$/.exec(t); if (said) return dot(`${said[1]}, ${low(said[2])}`);
    // a program is the answer itself: the notes below it go. Next to a question without a program the words in front of it are enough
    const at = t.indexOf('```'); if (at >= 0) { const end = t.indexOf('```', at + 3), head = t.slice(0, at).trim().replace(/\n\n[^\n]*:$/, ''); if (CODE.test(q || 'code') || (!/[.!?](?:\s|$)/.test(head) && !/^\|/m.test(head))) return end > 0 && !/```/.test(t.slice(end + 3)) ? t.slice(0, end + 3) : text; t = head.replace(/:$/, '.'); }
    const a = read(t, r.max || 9); if (!a.l.length) return text; const flat = !/^\s*(?:#|\||[-*•]\s|\d+[.)]\s)/m.test(t);
    if (r.unit === 'b') {
      if (a.table) { const l = a.table.map(cells); const rows = l.slice(2).map(x => `**${x[0]}:** ${l[0].slice(1).map((n, i) => `${low(n)}: ${low(x[i + 1] || '')}`).join('; ')}.`); return (r.max ? rows.slice(0, r.max) : rows).map(x => `- ${x}`).join('\n'); }
      if (a.rows) return !r.max || a.rows.length <= r.max ? (r.max && /^\s*\d+[.)]\s/m.test(t) ? a.rows.map(x => `- ${x}`).join('\n') : text) : groups(a.rows, r.max).map(g => `- ${g.map((x, i) => (i ? low(x) : x).replace(/\.$/, '')).join('; ')}.`).join('\n');
      const l = named(a.l, a.title).concat(a.more.map(bold)); return (r.max ? l.slice(0, r.max) : l).map(x => `- ${x}`).join('\n');
    }
    if (r.unit === 'p') { const l = named(a.l, a.title); return l.concat(a.more).slice(0, Math.max(l.length, 4)).join(' '); }
    if (flat && F.sentencesOf(clean(t)).length <= r.max) return at < 0 ? text : t;
    let l = named(a.l, a.title); if (r.exact || r.fill || l.length < r.min) l = l.concat(a.more); return l.slice(0, r.max).join(' ');
  };
  // the rule stands in the system message or next to the question. q: the question alone, for "keep it short"
  F.fit = (text, ask, q) => { const r = F.lengthOf(ask) || (q ? softly(q) : null); return r ? F.cut(text, r, q) : text; };
  // "Explain OData in two lines", "What is MCP? Keep it short.", "Write two sentences about SAP BTP": { q: the question alone, r: the rule }
  const RULEWORDS = `(?:(?:at most|no more than|not more than|up to|max(?:imum)?\\.?(?: of)?|exactly|only|just|about|around|under|less than|fewer than|within)\\s+)*${N}(?:\\s*(?:or|to|-|–)\\s*${N})?[\\s-]+(?:(?:very|short|simple|brief|full|clear|complete|concise|plain|crisp|small)(?:\\s*,\\s*|\\s+and\\s+|\\s+))*(?:sentences?|bullet[- ]?points?|bullets|points|paragraphs?|lines?)(?:\\s+(?:or two|or (?:less|fewer)|max(?:imum)?\\.?|at most|only|please|each))*`;
  const TAIL = [
    new RegExp(`(?<=[.?!:]\\s|\\n|^)\\s*(?:please\\s+)?(?:(?:answer|reply|respond|explain(?: it| this)?|use|describe it|say it|write|do it|keep it|give me|limit (?:it|the answer|your answer) to)\\s+)?(?:(?:in|with|as|to|using)\\s+)?${RULEWORDS}[.!]?\\s*$`, 'i'),
    new RegExp(`,?\\s+(?:in|with|using|within|as)\\s+${RULEWORDS}\\s*([?.!]*)\\s*$`, 'i'), /,?\s*\b(?:in|as) (?:short |a )?(?:bullet[- ]?points|bullets|bullet(?:ed)? list)\s*([?.!]*)\s*$/i, /(?<=[.?!]\s)\s*(?:please\s+)?use (?:short )?bullet[- ]?points[.!]?\s*$/i,
    /(?<=[.?!]\s)\s*(?:please\s+)?(?:keep (?:it|this|the answer|your answer) (?:very |as )?(?:short|brief|concise)(?: as possible)?|be (?:brief|concise|short)|(?:a )?(?:short|brief|quick) answer(?:,? please| only)?|short and simple|briefly)[.!]?\s*$/i, /,?\s+(?:in short|in brief|in a nutshell|briefly|concisely|short and simple)\s*([?.!]*)\s*$/i];
  const HEAD = [/^\s*(?:please\s+)?(?:briefly|in short|in brief|in a nutshell|concisely)\s*[,:]?\s+(?=(?:explain|describe|what|who|why|how|define|tell|compare)\b)/i, /^\s*(?:(?:a |just a )?(?:short|brief|quick) (?:answer|question)(?:,? please)?|tl;?dr)\s*[:,-]\s*/i];
  const ABOUT = new RegExp(`^\\s*(?:please\\s+)?(?:(?:can|could) you\\s+)?(?:write|give me|tell me|say|compose|create)\\s+${RULEWORDS}\\s+(?:about|on|that (?:explains?|describes?)|which (?:explains?|describes?)|explaining|describing|to (?:explain|describe))\\s+(.{2,80}?)[.!?]*\\s*$`, 'i');
  const SHORTDEF = /^\s*(?:please\s+)?(?:(?:give me|write|i need)\s+an?\s+|an?\s+)?(?:very\s+)?(?:short|brief|quick|concise)\s+(?:definition|explanation|description|overview|summary)\s+(?:of|for|about)\s+(?!(?:this|that|these|those|it|them|the (?:text|document|file|chat|conversation|meeting|following|above|answer)|my|our|your|what)\b)(.{2,80}?)[.!?]*\s*$/i;
  // the reader changes nothing in one or two sentences: "… of SAP BTP for my manager"
  const READER = /\s+for\s+(?:(?:my|our|the|an?|some)\s+)?(?:managers?|management|boss|team|colleagues?|customers?|clients?|users?|employees|director|cio|cfo|leadership)$/i;
  // stories, mails and the like have their own rules for the length
  const CREATIVE = /^\s*(?:please\s+)?(?:(?:can|could|would) you\s+(?:please\s+)?)?(?:write|tell|give|create|make|compose|invent|draft|think of|sing)\b[^.?!]*\b(?:stor(?:y|ies)|tales?|poems?|haikus?|limericks?|jokes?|riddles?|songs?|lyrics|e-?mails?|mails?|letters?|messages?|speech(?:es)?|slogans?|taglines?|adverts?|ads?|posts?|tweets?|toasts?|invitations?|essays?|blogs?|articles?|reviews?|scripts?)\b/i;
  F.bareAsk = raw => {
    const t = String(raw || '').trim(); if (t.length > 300 || /\n\s*\S[^\n]*\n\s*\S/.test(t) || CREATIVE.test(t)) return null; let m = ABOUT.exec(t); const rule = F.lengthOf(t); if (m && rule && rule.unit === 'p') return null; if (m && rule) return { q: `Explain ${m[m.length - 1]}`, r: rule, again: `Tell me about ${m[m.length - 1]}` }; if ((m = SHORTDEF.exec(t))) return { q: `What is ${m[1].replace(READER, '')}?`, r: { unit: 's', min: 1, max: 2 } };
    let q = t, r = null; for (const re of TAIL) { const x = re.exec(q); if (x && x.index > 5) { r = r || F.lengthOf(x[0].replace(/^\s*,?\s*/, '')) || softly(x[0]); if (!r) continue; q = `${q.slice(0, x.index).trim()}${/[?.!]$/.test(q.slice(0, x.index).trim()) ? '' : x[x.length - 1] && /^[?.!]+$/.test(x[x.length - 1]) ? x[x.length - 1] : ''}`; } }
    for (const re of HEAD) { const x = re.exec(q); if (x) { q = q.slice(x[0].length).replace(/^./, c => c.toUpperCase()); r = r || { unit: 's', min: 1, max: 2 }; } }
    return r && q !== t && q.split(/\s+/).length > 1 && F.isQuestion(q) ? { q, r } : null;
  };
  // "Explain it in three bullet points", "As two bullet points" in a chat: what was said before, in as many points. A mail loses its subject,
  // greeting and signature
  const POINTS = new RegExp(`^\\W*(?:(?:please|now|and|ok|okay)[\\s,]+)*(?:(?:can|could|would) you\\s+(?:please\\s+)?)?(?:(explain|describe|define|tell me about)\\s+|(?:summari[sz]e|sum up|say|repeat|put|write|give(?: me)?|show(?: me)?|rewrite|turn|make|list|shorten|cut|sum)\\s+)?(?:(?:it|this|that|them|these|those|the (?:answer|text|e?-?mail)|everything|your (?:last )?answer)(?:\\s+(?:again|to me|up|all))*\\s+)?(?:(?:as|in|into|with|to|using)\\s+)?${RULEWORDS}[.!?]*\\s*$`, 'i');
  const letter = t => { const l = String(t).split('\n').filter(x => !/^\s*(?:\*\*)?(?:subject|betreff)\b/i.test(x)); const end = l.findIndex(x => /^\s*(?:(?:best|kind|warm|many)\s+)?(?:regards|thanks|wishes|greetings)\b.{0,12}$|^\s*(?:sincerely|yours|cheers)\b.{0,16}$/i.test(x)); return (end > 0 ? l.slice(0, end) : l).filter(x => !/^\s*(?:dear|hi|hello)\b[^\n]{0,50}[,!]\s*$/i.test(x)).join('\n').trim(); };
  F.letterBody = letter;
  F.backAsk = (raw, hist) => {
    const m = POINTS.exec(String(raw || '').trim()), r = m && F.lengthOf(raw); if (!r || r.unit !== 'b' || !r.max) return ''; const last = [...(hist || [])].reverse().find(x => (x.role || x.r) === 'assistant'); const a = last && String(last.content || last.text || ''); if (!a || /```/.test(a)) return '';
    const topic = m[1] && F.chatTopic ? F.chatTopic(hist) : ''; if (topic) { const x = F.reply(`What is ${topic}?`, { history: [] }).text; if (x && !F.weakAnswer(x)) return F.cut(x, r, ''); }
    if (/^\s*(?:\||[-*•]\s|\d+[.)]\s)/m.test(a)) return F.cut(a, r, ''); const l = F.pointsOf(letter(a), r.max); return l.length ? l.map(x => `- ${dot(x)}`).join('\n') : '';
  };
  // is it a question about something, and not a task on a given text?
  F.isQuestion = raw => { const t = String(raw || '').trim(); return t.length < 400 && !CREATIVE.test(t) && !/\n\s*\S[^\n]*\n\s*\S/.test(t) && (/^\W*(?:(?:hi|hello|hey|please|ok|okay|so|and|now)\b[,!.\s]*)*(?:(?:can|could|would|will) you\s+(?:please\s+)?|please\s+)?(?:briefly\s+|shortly\s+|in short[,:]?\s+)?(?:what|who|whom|whose|which|why|how|when|where|is|are|was|were|do|does|did|can|could|will|would|should|must|may|has|have|had|explain|describe|define|introduce yourself|tell me|give me|compare|name|list)\b/i.test(t) || /\?\s*$/.test(t)); };
})();
