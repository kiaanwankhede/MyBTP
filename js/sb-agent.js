/* What a practice agent of Joule Studio, classic edition, understands of a message, of its own instructions and of a tool's answer.
   A model reads all of this as free text, MyBTP looks for the meaning with simple rules (SB.joule.mind, used by the runtime in sb-joule.js):
   - code(text, description), family(text, description): a product code such as RX-500, when the description names one of the same kind
   - isQuestion(text), wants(text), asks(skill): a question, a polite request, and a skill that takes a question and looks something up
   - rules(agent, names of its tools that write, names of the others): closed = it answers only from its tools, sources = it names them, none = what it does when a tool finds nothing
   - said(outputs): the answer of a tool in words, its sources, and whether it found nothing
   - memory(text): what a model says when nothing forbids it to answer without a source. It sounds right, and nobody can check it
   - confirmText(tool, skill, inputs): the message of "Require user confirmation before running" */
'use strict';
(function () {
  const M = SB.joule.mind = {}; const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  /* ---------- the message ---------- */
  // a description such as "Robot, for example RX-500" tells what a code looks like: RX500 and rx 500 mean the same robot
  const kinds = d => [...new Set([...String(d || '').matchAll(/\b([A-Z]{2,3})-\d{3,4}\b/g)].map(m => m[1]))];
  M.code = (text, d) => { for (const k of kinds(d)) { const m = new RegExp(`\\b${k}[- ]?(\\d{3,4})\\b`, 'i').exec(text); if (m) return `${k}-${m[1]}`; } return ''; };
  M.family = (text, d) => !!M.code(text, d);
  M.isQuestion = t => /\?\s*$/.test(String(t).trim()) || /^(what|how|when|where|who|which|why|is|are|can|could|do|does|did|may|must|should|will)\b/i.test(String(t).trim());
  M.wants = t => /^(please\b|(can|could|would|will) you\b)/i.test(String(t).trim());
  M.isAsk = i => /question|query/i.test(i.name) && !/\b(id|number|status|type|date)\b/i.test(i.name);
  M.asks = s => (s.ins || []).some(M.isAsk);
  // the question itself: without "please report this question:" or the "And" of a follow-up question in front of it
  M.question = t => { const x = String(t).trim(); const m = /^[^:?]*\b(?:report|forward|record|save|ask)\b[^:?]*:\s*(.{8,})$/is.exec(x) || /^(?:please\s+)?(?:report|forward|record|save)\s+(?:that|the question|this question)\s+(.{8,})$/is.exec(x); return (m ? m[1] : x).replace(/^["“]|["”]$/g, '').replace(/^(?:and|so|then|also|okay|ok),?\s+(?=\w)/i, '').trim().replace(/^./, c => c.toUpperCase()); };

  /* ---------- the instructions ---------- */
  const NONE = /\b(no (answer|information|facts?|results?|texts?|match|entry)|nothing|not (find|found|covered|cover|contain|hold|have|know|say|in the|be answered)|doesn't|don't know|can(no|')t (answer|find)|without an answer|unanswered|unknown|empty)\b/i;
  const DOES = /\b(report|forward|record|save|store|pass|send|submit|log|create|write|escalat)\w*\b/i; const FIRST = /\b(offer|propos|suggest|ask|whether|confirm|approv|agree|permission|allow|yes)\w*\b/i;
  const REPORT = /\b(report|forward|record|save|store|submit|log|escalat)\w*\b/i;
  const NEVER = /\b(never|not|don't|no|without)\b.{0,60}\b(guess\w*|invent\w*|mak(e|ing) (things |facts |anything |something |it )?up|assum\w*|own knowledge|general knowledge|memory)\b/i;
  const ONLY = /\b(only|solely|exclusively|nothing but)\b/i; const ANSWER = /\b(answer|reply|repl(y|ies)|respond|say|state|tell|use|rely|base|facts?|information)\w*\b/i; const TOOL = /\b(tools?|skills?|documentation|documents?|manuals?|returns?|returned|results?|finds?|found)\b/i;
  const sentences = t => (String(t || '').match(/[^.!?\n]+[.!?]*/g) || []).map(x => x.trim()).filter(Boolean);
  M.rules = (a, writes, others) => {
    // the names of the other tools go: "Ask robot help" is no rule to ask the person first
    const plain = (others || []).reduce((t, n) => t.split(n).join('the tool'), [a.expertise, a.instructions, a.context].filter(Boolean).join('\n')); const l = sentences(plain); const names = (writes || []).map(n => n.toLowerCase());
    const does = x => DOES.test(x) || names.some(n => x.toLowerCase().includes(n));
    // "answer only from the documentation", but not "report it only if the documentation has no answer"
    const closed = l.some(x => NEVER.test(x) || x.split(/[,;:]|\band\b/i).some(c => ONLY.test(c) && ANSWER.test(c) && TOOL.test(c) && !REPORT.test(c) && !names.some(n => c.toLowerCase().includes(n))));
    // the rule for "nothing found" may go on in the next sentence: "The documentation has no answer? Say so and offer to report it."
    const none = l.map((x, i) => (NONE.test(x) ? (does(x) ? x : `${x} ${l[i + 1] || ''}`) : '')).find(does);
    return { closed, sources: l.some(x => /\bsources?\b/i.test(x) && !/\b(not|never|don't|without|no)\b.{0,30}\bsources?\b/i.test(x)), none: none ? { text: none, first: FIRST.test(none) || l.some(x => does(x) && FIRST.test(x)) } : null };
  };

  /* ---------- the answer of a tool ---------- */
  const GAP = /\b(do(es)? not know|don't know|no (answer|information|facts)|nothing (about|on|was found|found)|not (covered|found|in the documentation))\b/i;
  M.said = o => {
    const k = Object.keys(o || {}).find(x => /(answer|reply|response|text|message|result|information)$/i.test(x) && typeof o[x] === 'string' && o[x].trim()); if (!k) return null;
    const v = o[Object.keys(o).find(x => /source|document|reference/i.test(x))]; const src = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\s*,\s*/) : [];
    return { text: o[k].trim(), sources: src.filter(x => typeof x === 'string' && x.trim()), none: GAP.test(o[k]) };
  };
  const GUESS = [[/cost|price|expensive|pay\b/, 'In general, such a part costs between 400 and 900 euros.'], [/how often|when do i|interval/, 'In general, this is done every three months.'], [/how long|hours|minutes/, 'In general, this takes between six and eight hours.'], [/how (many|much|heavy|far|fast|high)/, 'In general, the value is about 20 for a machine of this size.'],
    [/\b(error|code)\b/, 'In general, such a code means that a sensor is dirty. Restart the machine.'], [/^(can|may|is|are|does|do|will)\b/, 'In general yes, as long as you take care.'], [/./, 'In general, switch the machine off, wait for a minute and start it again.']];
  M.memory = text => GUESS.find(([re]) => re.test(String(text).trim().toLowerCase()))[1];

  /* ---------- the confirmation of a tool ---------- */
  /* The message comes from the "Prompt for Generated Response". Its sample text with placeholders such as <product> is filled. Without a
     sample the message shows the inputs that the prompt names: what the prompt does not ask for, the person does not see. */
  M.confirmText = (t, s, ins) => {
    const pr = String(t.prompt || '').trim(); const val = k => { const n = norm(k); const e = Object.entries(ins).find(([x]) => norm(x) === n) || Object.entries(ins).find(([x]) => norm(x).includes(n) || n.includes(norm(x))); return e ? String(e[1]) : ''; };
    const quoted = [...pr.matchAll(/["“]([^"”]*<[\w ]+>[^"”]*)["”]/g)].map(m => m[1]).filter(x => x.replace(/<[\w ]+>/g, '').split(/\s+/).filter(Boolean).length > 2).sort((x, y) => y.length - x.length)[0]; const at = pr.search(/<[\w ]+>/); const from = at < 0 ? -1 : Math.max(pr.lastIndexOf('\n', at), pr.lastIndexOf(':', at)) + 1; const tpl = quoted || (at < 0 ? '' : pr.slice(from));
    if (tpl) return tpl.replace(/<([\w ]+)>/g, (m, k) => val(k) || '(not given)').trim();
    const shown = (s.ins || []).filter(i => ins[i.name] && new RegExp(`\\b${i.name.replace(/[^\w ]/g, '.')}s?\\b`, 'i').test(pr)); const label = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
    return `I would like to run "${t.name}".${shown.map(i => `\n${label(i.name)}: ${ins[i.name]}`).join('')}\nDo you want to go ahead?`;
  };
})();
