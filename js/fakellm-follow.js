/* Questions that only make sense with the chat before them: "Tell me more", "Explain it in simple words", "Shorter please", "And in
   German?", "More about number 3", "Change Friday to Monday", "How do I set it up?", "Continue", or the text that belongs to the
   request before ("Paste the text ..."). A real model reads the whole chat each time; the practice model looks at the last answer,
   the last question and what both are about. F.followUp(prompt, options) returns '' when the prompt stands for itself.
   F.reply (js/fakellm-pe.js) asks it before its other rules. Loads after all other fakellm files. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.textTask || !FakeLLM.TERMS) return;
  const F = FakeLLM;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const low = s => (/^[A-Z][a-z]+(?:\s|$)/.test(s) && !/^(?:SAP|Joule|Python|Java|Git|Docker|Kubernetes|Kyma|Cloud Foundry|Fiori|Streamlit|Express|Flask|Bruno|Postman)\b/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  const words = s => (String(s).match(/\S+/g) || []).length;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const content = m => String((m && m.content) || '').trim();
  const WEAK = /^(?:I have no reliable facts|I am not sure what the result|This is beyond the practice model|I have no ready answer|I can only answer half|I do not know your tables|I do not see any|Here is a starting point)/;

  // the last answer, the question before it and the first question
  const chatOf = hist => {
    const h = (hist || []).filter(m => m && /^(?:user|assistant)$/.test(m.role) && content(m)); const ai = h.map(m => m.role).lastIndexOf('assistant'); if (ai < 0) return null;
    const q = h.slice(0, ai).reverse().find(m => m.role === 'user'); return { h, ai, a: content(h[ai]), q: content(q), asked: h.filter(m => m.role === 'user').map(content) };
  };
  // the name under which the practice model knows a topic, or ''
  const nameOf = t => { if (!t || words(t) > 6 || /^(?:it|this|that|they|these|those)\b/i.test(t)) return ''; if ((F.sideTopic && F.sideTopic(t)) || F.termOf(t) || (F.modelsIn && F.modelsIn(t).length)) return t; const k = F.kb(t); return k ? k[1].replace(/\s*\([^)]*\)\s*$/, '') : ''; };
  const known = t => { const e = t && F.termOf(t); if (e) return e.title; const k = t && words(t) < 7 && F.kb(t); return k ? k[1] : ''; };
  const titleOf = a => ((/^##\s+(.+)$/m.exec(a) || /^(?:More about|Here is an example for) \*\*(.+?)\*\*/.exec(a) || [])[1] || '').replace(/:.*$/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^pros and cons of\s+/i, '');
  const QUESTION = /^\s*(?:(?:please|can you|could you|and|ok|so|now)\b[\s,]*)*(?:what|how|why|when|where|which|who|is|are|can|do|does|should|explain|describe|define|tell me|give me an? (?:example|overview|short overview)|compare)\b/i;
  // what the chat is about: the thing in the last question ("What is grounding?"), else the title of the last answer
  const topicOf = c => {
    for (let i = c.ai; i >= 0 && c.ai - i < 6; i--) {
      const s = content(c.h[i]); const side = c.h[i].role === 'user' && F.sideAsked && F.sideAsked(s); const t = c.h[i].role === 'user' ? (side ? side.t : QUESTION.test(s) || words(s) < 4 ? F.topicOf(s) : '') : titleOf(s);
      const n = nameOf(String(t).replace(/^(?:an?|the)\s+/i, '').trim()); if (n) return n;
    }
    return '';
  };
  // the two things of a comparison
  const pairOf = a => { const m = /^##\s+(.{2,50}?) and (.{2,50}?)$/m.exec(a); return m && /^\|/m.test(a) ? [m[1], m[2]] : null; };
  const taskOf = c => ((/^\s*(?:please\s+)?how\s+(?:do|can|would|should|could|to)\s+(?:i|we|you)?\s*(.{3,90}?)[?.!]*$/i.exec(c.q) || [])[1] || '').trim();
  const itemsOf = a => { const l = [...a.matchAll(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/gm)].map(m => m[1].trim()); return l.length > 1 ? l : []; };
  const plain = s => s.replace(/^#{1,6}\s.*$/gm, '').replace(/^\*\*[^*\n]+\*\*\s*$/gm, '').replace(/\*\*/g, '').replace(/^\s*[-*•]\s+/gm, '').replace(/\n{2,}/g, '\n').trim();
  const ask = (q, opt) => F.reply(q, Object.assign({}, opt, { history: [], follow: true })).text;
  // questions about the topic that have a real answer here
  const nextFor = (t, opt, not = '') => {
    const T = low(t); const l = [`How do I use ${T}?`, `How do I set up ${T}?`, `How does ${T} work?`, `What are the benefits of ${T}?`].filter(q => q !== not && !WEAK.test(ask(q, opt)) && !/^## /.test(ask(q, opt).slice(0, 3) === '## ' && /^How does|^What are/.test(q) ? ask(q, opt) : ''));
    const row = (F.VS || []).filter(r => r[0].test(T) || r[1].test(T)).slice(0, 2).map(r => `${cap(r[2].replace(/^(?:an?|the)\s+/i, ''))} or ${r[3].replace(/^(?:an?|the)\s+/i, '')}?`); return [...l.slice(0, 2), ...row].slice(0, 3);
  };
  // the sides of a topic (js/fakellm-facts.js) as questions; what the chat has shown already is left out
  const ASKS = { how: (T, s) => `How ${s ? 'do' : 'does'} ${T} work?`, when: T => `When should I use ${T}?`, bad: T => `What are the limits of ${T}?`, good: T => `What are the benefits of ${T}?`, ex: T => `Give me an example of ${T}`, cost: (T, s) => `What ${s ? 'do' : 'does'} ${T} cost?` };
  const sidesLeft = (t, c) => { const s = F.sideTopic && F.sideTopic(t); if (!s) return []; const said = c.h.map(content).join('\n'); return Object.keys(ASKS).filter(k => s.sides.includes(k) && !said.includes(F.side(t, k).split('\n').slice(2).join('\n').slice(0, 50))); };
  const offer = (t, opt, not) => { const l = nextFor(t, opt, not); return l.length ? `I can say more to these questions:\n${l.map(q => `- "${q}"`).join('\n')}` : 'Ask for the steps ("How do I ...?"), for a comparison ("X or Y?"), or paste a text about it, and I can say more.'; };

  /* ---------- the kinds of second questions ---------- */
  const more = (c, opt) => {
    const two = pairOf(c.a); if (two) return `About which of the two? Say "${two[0]}" or "${two[1]}", or ask one of these:\n${two.map(x => `- "When should I use ${low(x)}?"`).join('\n')}\n- "Give me an example of ${low(two[0])}"`;
    const t = topicOf(c); if (!t) { const l = itemsOf(c.a); return l.length ? `Which one do you mean? Say the number, for example "Tell me more about number 2".` : 'What should I add? Name the part that you want to know more about, and I will go into it.'; }
    const left = sidesLeft(t, c); if (left.length) { const s = F.sideTopic(t); const steps = F.howTo ? nextFor(t, opt).filter(q => /^How do I/.test(q)).slice(0, 1) : []; const l = [...left.slice(1).map(k => ASKS[k](low(t), s.many)), ...steps].slice(0, 4); return `${F.side(t, left[0])}${l.length ? `\n\nYou can go on with:\n${l.map(q => `- "${q}"`).join('\n')}` : ''}`; }
    const e = F.TERMS.find(x => x[0].test(t.toLowerCase())); const k = !e && F.kb(t); const said = c.a.toLowerCase(); const out = [];
    const points = (k ? k[3] : []).filter(x => !said.includes(x.replace(/\*\*/g, '').toLowerCase().slice(0, 40)) && !c.a.includes(x)); if (points.length) out.push(points.map(x => `- ${x}`).join('\n'));
    const first = e ? e[2] : k ? k[2] : ''; if (first && !c.a.includes(first.slice(0, 60))) out.unshift(first); if (e && e[4] && !c.a.includes(e[4].slice(0, 30))) out.push(`**Example:** ${e[4]}`);
    return `${out.length ? `More about **${cap(t)}**:\n\n${out.join('\n\n')}` : `That was what I know about **${cap(t)}** in general.`}\n\n${offer(t, opt)}`;
  };
  const simple = (c, opt) => { const t = topicOf(c); const s = t ? F.explain(`explain ${t} in simple words`) : ''; if (s && !c.a.includes(s.slice(0, 80))) return s; const ex = t && F.side && c.a.includes(s.slice(0, 80)) ? F.side(t, 'ex') : ''; if (ex) return `Then let us look at a real case.\n\n${ex.split('\n').slice(2).join('\n')}`; const now = F.simplify(plain(c.a)); return now && now !== c.a ? now : ''; };
  const example = (c, opt) => {
    const t = topicOf(c); const sd = t && F.side ? F.side(t, 'ex') : ''; if (sd && !c.a.includes(sd.split('\n')[2].slice(0, 40))) return sd; const e = t && F.TERMS.find(x => x[0].test(t.toLowerCase())); if (e && e[4] && !c.a.includes(e[4].slice(0, 30))) return `Here is an example for **${e[1]}**:\n\n${e[4]}`;
    const s = t ? F.explain(`explain ${t} in simple words`).split('\n')[0] : ''; if (s && !c.a.includes(s.slice(0, 60)) && /^(?:Imagine|Think|In a test|Somebody|You do not|A child|The model reads|It is like|It is a knob|Before you show|An agent is a helper|Joule is a helper)/.test(s)) return `A picture from daily life: ${s}`;
    return t ? `I have no ready example for **${cap(t)}**. ${offer(t, opt)}` : 'An example of what? Say it in one sentence, for example "Give me an example of a system message".';
  };
  const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const item = (c, n, opt) => {
    const l = itemsOf(c.a); if (!l.length) return ''; const i = n === -1 ? l.length - 1 : n - 1; if (!l[i]) return `My list has only ${l.length} entries.`; const x = l[i].replace(/^\*\*(.+?):?\*\*:?\s*/, '$1: ').replace(/:\s*$/, ''); const name = x.split(/:\s/)[0].replace(/[.]$/, ''); const k = known(name);
    if (k) return F.explain(`explain ${name}`); const ex = ask(`What is ${name}?`, opt); if (/^## /.test(ex)) return ex;
    return `Number ${i + 1} was: **${x.replace(/[.]$/, '')}**.\n\nMore than that I do not have. These questions help to make it concrete:\n- Who does it, and who is it for?\n- What do you need for it, and what does it cost?\n- What is the first small step?\n\nAnswer them in a few words, and I will turn them into a plan, a message or a checklist.`;
  };
  const again = (c, opt, n) => {
    const l = itemsOf(c.a); if (!l.length) return ''; const q = c.q.replace(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|some)\b(?=\s+(?:\w+\s+)?(?:ideas?|tips|names?|ways|suggestions?|examples?|questions?|use cases?))/i, '10'); const all = itemsOf(ask(/\b10\b/.test(q) ? q : `10 ${q}`, opt)).filter(x => !l.includes(x)).slice(0, n || 5);
    return all.length ? `${all.map((x, i) => `${l.length + i + 1}. ${x}`).join('\n')}` : `That was my whole list. A real model would think of more. Tell me what is special about your case, for example the place, the time or the budget, and I can sort the ${l.length} that we have.`;
  };
  // which of several: criteria first, or the part of a comparison that says when to take which
  const choose = c => { const w = /\*\*When to take which\*\*\n([\s\S]+?)(?:\n\n|$)/.exec(c.a); if (w) return `It depends on your case:\n\n${w[1]}\n\nTell me what you want to build, and I will name one of the two.`; const l = itemsOf(c.a); return l.length ? `That depends on what matters to you: cost, time, or how many people take part. I would begin with **${l[0].replace(/^\*\*(.+?):?\*\*.*$/, '$1').replace(/[.]$/, '')}**, because it needs the least preparation. Tell me your limits, and I will choose again.` : ''; };
  const sure = (c, opt) => { const t = topicOf(c); const s = F.oneSentence(plain(c.a)); return `${t ? `Yes. This comes from the fixed facts of the practice model about **${cap(t)}**: ${s}` : `I would write the same again: ${s}`}\n\nBe careful with this question, though. A real model often changes a correct answer when you doubt it, and it can sound sure when it is wrong. Better ask for the source, or connect your documents through grounding. For SAP topics, check important things in the SAP Help Portal.`; };

  // changes in a text that the model has written
  const edit = (p, a) => {
    let m; if (/^```|\n```/.test(a)) return ''; const done = t => (t === a ? '' : t.trim());
    if ((m = /^(?:change|replace|swap|correct|turn)\s+["'“]?(.{1,40}?)["'”]?\s+(?:to|with|by|for|into)\s+["'“]?(.{1,40}?)["'”]?$/i.exec(p)) || ((m = /^(?:use|write|say|take)\s+["'“]?(.{1,40}?)["'”]?\s+instead of\s+["'“]?(.{1,40}?)["'”]?$/i.exec(p)) && (m = [m[0], m[2], m[1]]))) {
      const from = m[1].replace(/^(?:the (?:word|name|day|date|time)|the)\s+/i, ''); const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(from)}(?![\\p{L}\\p{N}])`, 'giu'); if (/^(?:it|this|that|language|tone|the (?:tone|language))$/i.test(m[1])) return ''; if (!re.test(a)) return `"${from}" does not stand in my last answer. Which word do you mean?`; return done(a.replace(re, m[2]));
    }
    if ((m = /^(?:add|include|mention|write|say)\s+(?:also\s+)?that\s+(.{3,160})$/i.exec(p))) {
      let s = m[1].trim(); const they = /^(?:they|everybody|everyone|all|people|he|she)\s+(?:should|must|need to|have to|needs to|has to|shall)\s+(.+)$/i.exec(s); s = they ? `Please ${new RegExp(`\\bplease ${they[1].split(' ')[0]}\\b`, 'i').test(a) ? 'also ' : ''}${they[1]}` : cap(s); s = s.replace(/[.!]*$/, '.');
      const end = /\n\s*\n?\s*((?:best|kind|warm|many)? ?(?:regards|wishes|greetings)|sincerely|yours|cheers|thank you|thanks|see you)\b/i.exec(a); return end ? `${a.slice(0, end.index).trimEnd()} ${s}${a.slice(end.index)}` : `${a.trimEnd()} ${s}`;
    }
    if ((m = /^(?:(?:remove|delete|drop|leave out|skip)|without|no)\s+(?:the\s+|any\s+)?(subject(?: line)?|greeting|salutation|signature|closing|heading|title|emojis?|last (?:sentence|paragraph|line|point)|first (?:sentence|paragraph|line|point))$/i.exec(p))) {
      const w = m[1].toLowerCase(); const L = a.split('\n'); const at = (re, last) => { const i = last ? L.map(x => re.test(x)).lastIndexOf(true) : L.findIndex(x => re.test(x)); if (i < 0) return ''; L.splice(i, 1); return L.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
      if (/^subject/.test(w)) return done(at(/^\W*subject\b/i)) || 'My last answer has no subject line.'; if (/^(?:greeting|salutation)/.test(w)) return done(at(/^(?:dear|hello|hi|hey|good (?:morning|afternoon|day))\b/i)); if (/^(?:signature|closing)/.test(w)) { const e = a.search(/\n\s*(?:best|kind|warm|many)? ?(?:regards|wishes|greetings|sincerely|cheers)\b/i); return e > 0 ? a.slice(0, e).trim() : ''; }
      if (/^(?:heading|title)/.test(w)) return done(at(/^#{1,6}\s/)); if (/^emoji/.test(w)) return done(a.replace(/\p{Extended_Pictographic}\uFE0F?\s?/gu, '')) || 'There are no emojis in it.'; const first = /^first/.test(w);
      if (/paragraph$/.test(w)) { const P = a.split(/\n{2,}/); if (first) P.shift(); else P.pop(); return P.join('\n\n'); } if (/(?:line|point)$/.test(w)) return done(at(/\S/, !first)); const S = a.split(/(?<=[.!?])\s+/); if (first) S.shift(); else S.pop(); return S.join(' ');
    }
    if ((m = /^(?:[Ss]ign (?:it )?(?:with|as)|(?:[Tt]he )?[Ss]ender is|[Mm]y name is|[Pp]ut my name(?: under it)?:?|[Ff]rom|[Tt]he name is)\s+([\p{Lu}][\p{L}.' -]{1,40})$/u.exec(p))) { const name = m[1].trim(); if (/\[(?:your|my)? ?name\]/i.test(a)) return a.replace(/\[(?:your|my)? ?name\]/gi, name); const e = /\n\s*((?:best|kind|warm|many)? ?(?:regards|wishes|greetings)|sincerely|cheers)\b[,!]?[^\n]*/i.exec(a); return e ? `${a.slice(0, e.index + e[0].length).replace(/,?\s*$/, ',')}\n${name}` : ''; }
    return '';
  };

  const LANGS = 'german|french|spanish|hindi|italian|japanese|english|marathi|chinese|portuguese|dutch|polish|arabic|russian|turkish|korean';
  const STYLE = 'shorter|longer|briefer|simpler|easier|friendlier|warmer|nicer|kinder|politer|(?:more|less) (?:formal|polite|friendly|casual|professional|business[- ]like|concise|relaxed|personal|direct|diplomatic|simple)|formal|polite|friendly|casual|professional|informal|concise';
  const LEAD = /^(?:(?:ok(?:ay)?|great|good|nice|perfect|cool|thanks|thank you|hm+|well|no|sorry|now|then|please|can you|could you|would you)\b[\s,.!:-]*)+(?=\S)/i;

  F.followUp = (raw, opt = {}) => {
    const c = chatOf(opt.history); const sys = String(opt.system || ''); if (!c || opt.follow || opt.grounded || F.scopeOf(sys)) return ''; const t0 = String(raw || '').trim();
    // the text, the code or the table that the last answer has asked for
    if (/^(?:Sure\. (?:Paste|Send me) the text|I do not see any code yet|I do not see an error message yet|I don't have .{3,80} so I can't summarize it|I see only your text here)/.test(c.a) && words(t0) > 5 && !/^(?:what|how|why|who|when|where|can|could|please|write|create|give|tell|explain)\b[^\n]*\??$/i.test(t0)) { const r = ask(`${c.q.replace(/\s*[.:!?]*$/, ':')}\n\n${t0}`, opt); return WEAK.test(r) ? '' : r; }
    if (/^I do not know your tables/.test(c.a) && /^[\w ]*\b\w+\s*\([^)]{3,}\)/.test(t0) && t0.length < 300) { const r = ask(`${c.q.replace(/\s*[.:!?]*$/, '')} for the table ${t0.replace(/^(?:the )?table\s+/i, '')}`, opt); return WEAK.test(r) ? '' : r; }
    if (!t0 || t0.length > 200 || /\n/.test(t0)) return '';
    const p = t0.replace(LEAD, '').replace(/[\s,]*(?:\b(?:please|thanks|thank you|instead|then|now)\b)?[\s?.!]*$/i, '').replace(/\s+/g, ' '); const q = p.toLowerCase(); let m; if (!q) return '';

    // about the chat itself
    if ((m = /^what (?:was|were) my (first|last|previous) (?:question|message|prompt|request)s?$|^what did i (?:just )?(?:ask|say|write)(?: you)?(?: (first|before|at the beginning))?$/.exec(q))) { const first = /first|beginning/.test(`${m[1]} ${m[2]}`); return `Your ${first ? 'first' : 'last'} message in this chat was:\n\n> ${(first ? c.asked[0] : c.asked[c.asked.length - 1]).replace(/\n/g, '\n> ')}`; }
    if (/^(?:summari[sz]e|sum up|give me a summary of) (?:our|this|the) (?:whole |complete )?(?:chat|conversation|discussion|talk)$|^what (?:did|have) we (?:talk(?:ed)?|discuss(?:ed)?|speak|spoken|chat(?:ted)?)(?: about)?(?: so far)?$/.test(q)) return `In this chat you asked:\n${c.asked.map(x => `- ${x.replace(/\s+/g, ' ').slice(0, 140)}`).join('\n')}\n\nMy last answer in one sentence: ${F.oneSentence(plain(c.a))}`;
    if (words(c.a) < 4) return ''; const code = /```/.test(c.a);

    // the last answer again, in another form
    if (/^(?:continue|go on|carry on|keep going|go ahead|and then|next)$/.test(q)) { const full = c.q ? ask(c.q, opt) : ''; const cut = c.a.replace(/\s*(?:\.\.\.|…)$/, ''); if (full.length > cut.length + 3 && full.startsWith(cut)) return full.slice(cut.length).trimStart(); return `My last answer was complete.\n\n${more(c, opt)}`; }
    if (!code) { const e = edit(p, c.a); if (e) return e; }
    if ((m = new RegExp(`^(?:(?:and |now )?(?:say|write|translate|give|put|show)(?: me)?(?: (?:it|this|that|your answer|the answer|the text|the (?:e-?)?mail))? )?(?:and )?(?:in|into|to) (${LANGS})$`).exec(q)) && !code) return F.textTask(`Translate it into ${cap(m[1])}`, sys, opt.history, opt) || '';
    if ((m = new RegExp(`^(?:(?:make|write|say|phrase|put|give me)(?: (?:it|this|that|the (?:text|answer|e-?mail|message)))?(?: (?:sound|be))? ?)?(?:(?:a (?:bit|little)|much|even|slightly|an?) )*(${STYLE})(?: (?:version|tone|style|way))?$`).exec(q)) && !code) { const r = F.textTask(`Make it ${m[1].replace(/^(?:easier|simpler|more simple)$/, 'simpler, in simple words').replace(/^(?:briefer|concise|more concise)$/, 'shorter').replace(/^politer$/, 'more polite').replace(/^(?:warmer|nicer|kinder)$/, 'friendlier').replace(/^less formal$/, 'informal')}`, sys, opt.history, opt); if (r && r !== c.a) return r; if (/short|brief|concise/.test(m[1])) return F.oneSentence(plain(c.a)); if (/simpl|easi/.test(m[1])) return simple(c, opt); return ''; }
    if (/^(?:(?:show|give|put|write|turn|make|list)(?: me)?(?: (?:it|this|that|them|the answer|your answer))? ?)?(?:as|in|into|with)? ?(?:an? )?(?:bullet(?:[- ]?points?)?s?(?: list)?|(?:short )?list|key points)$/.test(q) && !code) { const l = itemsOf(c.a); return l.length > 2 && words(plain(c.a)) < 90 ? l.map(x => `- ${x}`).join('\n') : F.pointsOf(plain(c.a), 5).map(x => `- ${x}`).join('\n'); }
    if (/^(?:(?:show|give|put|write|turn|make)(?: me)?(?: (?:it|this|that|them|the answer|your answer))? ?)?(?:as|in|into)? ?(?:an? )?(?:table|markdown table)$/.test(q) && !code) { const l = itemsOf(c.a); if (/^\|/m.test(c.a)) return 'My last answer is a table already.'; const rows = (l.length ? l : F.pointsOf(plain(c.a), 5)).map(x => { const k = /^\*\*(.+?):?\*\*:?\s*(.*)$/.exec(x) || /^([^:]{3,40}):\s+(.+)$/.exec(x); return k ? [k[1], k[2]] : [String(x), '']; }); const two = rows.some(r => r[1]); return `| No. | ${two ? 'Name | What it is' : 'Entry'} |\n|---|---|${two ? '---|' : ''}\n${rows.map((r, i) => `| ${i + 1} | ${two ? `${r[0]} | ${r[1]}` : r[0]} |`).join('\n')}`; }
    if (/^(?:(?:show|give|put|write|turn|convert)(?: me)?(?: (?:it|this|that|them|the (?:list|answer)|your answer))? ?)?(?:as|in|into|to) (?:an? )?json(?: (?:format|array|object))?$/.test(q) && !code) { const l = itemsOf(c.a).map(x => x.replace(/\*\*/g, '')); return `\`\`\`json\n${JSON.stringify(l.length ? l : { answer: plain(c.a).replace(/\n+/g, ' ') }, null, 2)}\n\`\`\``; }
    if (/^(?:(?:explain|say|describe|put|summari[sz]e|sum up|tell me)(?: (?:it|this|that|your answer|the answer))? ?)?(?:in (?:one|a single|1) (?:short )?sentence|briefly|in short|in a nutshell|tl;?dr|short version|the short version)$/.test(q) && !code) return F.oneSentence(plain(c.a));
    if (!code && (/^(?:explain|say|describe|put|tell me)(?: me)? (?:it|this|that)(?: to me)?(?: again)?(?: (?:more simply|simply|simpler|once more|differently|another way|in another way|like i(?:'m| am) (?:five|5|a child)|to a child|for (?:a )?(?:child|beginners?)|(?:in|with) (?:simple|simpler|plain|easy|easier|other) (?:words|terms|english|language)))?$/.test(q) || /^(?:i (?:don't|do not|didn't|did not|can't|cannot) (?:understand|get|follow)(?: (?:it|this|that|you))?|what do you mean(?: by (?:that|this|it))?|what does (?:that|this|it) mean|huh|explain again|once more|in simple words|in simpler words|in other words|too (?:complicated|difficult|hard|complex)|that is too (?:complicated|difficult|hard|complex))$/.test(q))) return simple(c, opt);

    // entries of a list
    if ((m = /^(?:(?:tell me|give me|say|explain|describe|show(?: me)?|expand(?: on)?|elaborate on|what about|i (?:like|take|want|choose))\s+)?(?:(?:some |a (?:bit|little) )?more (?:about|on|of)\s+|about\s+)?(?:the\s+)?(?:(?:number|no\.?|point|idea|option|item|nr\.?|step)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)|(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)(?: (?:one|point|idea|option|item|step))?)(?: (?:in more detail|please|more))?$/.exec(q))) { const n = m[2] === 'last' ? -1 : +(m[1] || 0) || NTH[m[1] || m[2]]; const r = n && item(c, n, opt); if (r) return r; }
    if ((m = /^(?:give me |show me |tell me |i need |another |and )?(?:(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a few|some) (?:more|others?)|more|others?|another(?: one)?|one more|more of them|other ideas|more (?:ideas|tips|examples|names|suggestions|options))(?: (?:ideas?|tips|examples?|names?|suggestions?|options?|ones?))?$/.exec(q)) && itemsOf(c.a).length > 2 && !topicOf(c)) { const n = /^(?:another|one more)/.test(q) ? 1 : +(m[1] || 0) || NTH[m[1]] || 5; const r = again(c, opt, n); if (r) return r; }
    if (/^(?:sort|order|arrange)(?: (?:it|them|this|these|those|the list))?(?: (?:alphabetically|by (?:name|alphabet)|from a to z))?$/.test(q)) { const l = itemsOf(c.a); if (l.length) return [...l].sort((a, b) => a.replace(/\*/g, '').localeCompare(b.replace(/\*/g, ''))).map((x, i) => `${i + 1}. ${x}`).join('\n'); }
    if (/^(?:which|what)(?: (?:one|of (?:them|these|those|the two)))?(?: (?:is|are|would be|do|should|would))?(?: (?:you|i|we))? ?(?:the )?(?:best|better|cheapest|cheaper|easiest|easier|fastest|faster|recommend(?:ed)?|suggest|prefer|take|choose|use|most important)(?: (?:one|for me|for us))?$|^(?:what|which) (?:do|would) you (?:recommend|suggest|take|choose)$|^(?:your )?recommendation$/.test(q)) { const r = choose(c); if (r) return r; }

    // more, an example, doubt
    if (/^(?:(?:tell|give|show) me |i (?:want|need|would like) (?:to know )?|i'd like (?:to know )?)?(?:some |a (?:bit|little) |any )?more(?: (?:details?|information|info|facts|about (?:it|this|that)|on (?:it|this|that)))?$|^(?:please )?(?:elaborate|expand)(?: on (?:it|this|that))?$|^(?:explain (?:it|this|that) )?in (?:more|greater) detail$|^(?:further |more )?details$|^what else(?: (?:should|do) i (?:need to )?know(?: about (?:it|this|that))?)?$|^(?:anything|something) else$/.test(q)) return more(c, opt);
    if (/^(?:(?:can|could) you )?(?:(?:give|show|tell)(?: me)? |do you have |make |write |i need )?(?:an? |another |some |one )?(?:(?:concrete|real|practical|simple|short|small|good) )?examples?(?: (?:of|for) (?:it|this|that))?$|^(?:for example|such as|like what)$/.test(q)) return example(c, opt);
    if (/^(?:are you (?:really )?(?:sure|certain)(?: about (?:it|this|that))?|is (?:it|that|this) (?:really )?(?:true|right|correct)|really|i (?:don't|do not) (?:believe|think so)(?: (?:it|you|that))?|that(?:'s| is) (?:wrong|not (?:right|true|correct))|(?:what is|what's|where is) (?:your|the) source|source|how do you know(?: (?:that|this))?|who says (?:that|so))$/.test(q) && !code) return sure(c, opt);
    if (/^why(?: (?:is|was) (?:that|this|it)(?: so)?| so| not)?$/.test(q)) { const S = plain(c.a).split(/(?<=[.!?])\s+|\n/).map(x => x.trim()).filter(x => words(x) > 4).slice(0, 3); return `Which part do you mean? In my last answer I said:\n${S.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nAsk about one of them, for example "Why ${/^\S+ (?:is|are|has|have|can|needs?)\b/.test(S[0] || '') ? 'is that so in point 1' : 'point 1'}?"`; }

    // the same question for something else: "And Claude 4.6 Sonnet?", "And in Python?", "What about a quota?"
    if ((m = /^(?:and|what about|how about|and what about|and how about|same for|the same for|and for)\s+(?:for\s+)?(.{2,60}?)[?.!]*$/i.exec(t0.replace(/\s+please\b.*$/i, '')))) {
      const x = m[1].replace(/^(?:the same (?:for|with)\s+)/i, ''); const old = c.q.replace(/[\s?.!]+$/, ''); const LANG = /\b(?:python|java ?script|node(?:\.?js)?|java|abap|sql|cds|typescript)\b/i; let nq = '';
      if (F.modelsIn && F.modelsIn(x).length && F.modelsIn(old).length) nq = old.replace(/\b(?:gpt|claude|gemini|mistral|nova|sonar|command|titan|sap[- ]rpt|rpt|llama|qwen|o\d)[\w .-]*?\d[\w.-]*(?:\s+(?:mini|nano|pro|flash|lite|haiku|sonnet|opus|large|small|medium|micro|premier|luna))*/i, x);
      else if (/^(?:in|with|for|from|on|via|through|at|without)\s/i.test(x)) nq = LANG.test(x) && LANG.test(old) ? old.replace(LANG, (LANG.exec(x) || [''])[0]) : `${old} ${x}`;
      else if (/^(?:what|who) (?:is|are|was|were)\b/i.test(old) && F.topicOf(old)) nq = `What is ${x}`; else { const t = topicOf(c); if (t && new RegExp(esc(t), 'i').test(old)) nq = old.replace(new RegExp(`(?:\\b(?:an?|the)\\s+)?${esc(t)}`, 'i'), x); }
      if (nq) { const r = ask(`${nq}?`, opt); return WEAK.test(r) && !/^I have no reliable/.test(r) ? '' : r; }
    }
    // "it" stands for the topic or for the task of the last question
    const PRO = /\b(?:it|they|them|this|that|these|those)\b(?!\s+(?:\w+\s+)?(?:text|sentence|code|error|question|word|model|e-?mail|mail|document|file|image|picture|ticket|invoice|app|table)\b)/i; const it = PRO.test(p) && /^(?:how|what|when|where|why|who|which|is|are|can|could|does|do|should|will|must|may)\b/i.test(p) && words(p) < 13;
    const of = /^(?:what(?:'s| is| are) )?(?:the )?(benefits?|advantages?|disadvantages?|drawbacks?|risks?|costs?|prices?|limits?|limitations?|alternatives?|requirements?|prerequisites?|steps|use cases?|pros and cons|purpose|parts|components)$/i.exec(p); if (!it && !of) return '';
    const task = taskOf(c); const t = topicOf(c);
    if (task && it) { const how = /^how long does (?:it|this|that) take$/i.test(p) ? `How long does it take to ${task}` : /^(?:what|how much) does (?:it|this|that) cost$/i.test(p) ? `What does it cost to ${task}` : (m = /^(?:can|could|how (?:can|do)) (?:i|we|you) (?:also )?(?:do|use) (?:it|this|that) (.{3,60})$/i.exec(p)) ? `How do I ${task} ${m[1]}` : (m = /^why (?:do|should|must|would) (?:i|we) (?:do|need) (?:it|this|that)$/i.exec(p)) ? `Why should I ${task}` : ''; if (how) { const r = ask(`${how}?`, opt); return WEAK.test(r) ? '' : r; } }
    if (!t) return ''; const T = low(t); let nq;
    if (of) nq = `What are the ${of[1].toLowerCase().replace(/([^s])$/, '$1s').replace(/^pros and cons$/, 'pros and cons')} of ${T}`;
    else if ((m = /^(?:is|are) (?:it|this|that|they|these|those) (?:really )?(?:better|cheaper|faster|worse|easier|more \w+) than (.+)$/i.exec(p)) || (m = /^(?:what(?:'s| is) the difference (?:to|from|between (?:it|this|that) and)|how is (?:it|this|that) different (?:from|to|than)|how does (?:it|this|that) (?:differ|compare) (?:from|to|with)) (.+)$/i.exec(p))) nq = `What is the difference between ${T} and ${m[1]}`;
    else nq = p.replace(/\b(set|turn|switch|start|try|look|roll|shut|clean|back|build) (?:it|this|that|them) (up|on|off|out|down)\b/i, `$1 $2 ${T}`).replace(PRO, T);
    if (nq === p) return ''; const r = ask(`${nq}?`, opt); if (!WEAK.test(r)) return r;
    return `I know what **${cap(t)}** is, but I have no facts for this question, and I would rather say so than guess.\n\n${offer(t, opt, `${cap(nq)}?`)}`;
  };
})();
