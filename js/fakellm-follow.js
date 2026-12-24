/* Prompts that only make sense with the chat before them: "Tell me more", "Explain it in simple words", "Shorter please", "And in French?",
   "More about number 3", "Change Friday to Monday", "How do I set it up?", "It does not work", "Another one", "The same for this text: ...",
   or the text that belongs to the request before ("Paste the text ..."). A real model reads the whole chat each time; the practice model
   looks at the last answer, the question behind it, and what both are about.
   F.followUp(prompt, options) returns '' when the prompt stands for itself; F.reply (js/fakellm-pe.js) asks it before its other rules.
   Queries and code are changed in js/fakellm-follow-code.js. Loads after all other fakellm files. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.textTask || !FakeLLM.TERMS) return;
  const F = FakeLLM;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const low = s => (/^[A-Z][a-z]+(?:\s|$)/.test(s) && !/^(?:SAP|Joule|Python|Java|Git|Docker|Kubernetes|Kyma|Cloud Foundry|Fiori|Streamlit|Express|Flask|Bruno|Postman)\b/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  const words = s => (String(s).match(/\S+/g) || []).length;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const content = m => String((m && m.content) || '').trim();
  const list = l => l.map(x => `- ${x}`).join('\n'); const quoted = l => l.map(x => `- "${x}"`).join('\n');
  const LANG = 'german|french|spanish|hindi|italian|japanese|english|marathi|chinese|portuguese|dutch|polish|arabic|russian|turkish|korean|tamil|telugu|bengali|gujarati';
  // answers that say "I do not know": no use as the answer to a second question
  const WEAK = /^(?:I have no reliable facts|I am not sure what the result|This is beyond the practice model|I have no ready answer|I can only answer half|I do not know your tables|I do not see any|Here is a starting point|I have no list of synonyms)/;
  // answers beside the matter: the one before them is the text to go on with
  const ASIDE = /^(?:\*\*[\w ]+\*\* is more than my rules|I know what \*\*.+?\*\* (?:is|are), but I have no facts|That was my whole list|I know everyday sentences in|That was: \*\*|I see the model, but|I am not sure what you mean|".{1,60}" does not stand in my last answer|I do not see how to put|I see the code, but|I see nothing in the text that I could make|Better in which way\?|All right\. Write to me|Good\. (?:What|Then)|Your (?:first|last) message in this chat|There are no emojis|My last answer (?:is a table|has no))/;
  const ask = (q, opt) => F.reply(q, Object.assign({}, opt, { history: [], follow: true })).text;
  const real = (q, opt) => { const r = q ? ask(q, opt) : ''; return WEAK.test(r) ? '' : r; };

  /* ---------- the same request for something else ---------- */
  // 'Translate "Good morning" into German' + 'And in French?' gives 'Translate "Good morning" into French'
  const THEN = '(?:(?:ok(?:ay)?|and|now|then|also|please|great|thanks|good|again|what about|how about)[\\s,.!]+)*'; const QUOTE = /["“][^"”]+["”]/;
  const NEW_TEXT = new RegExp(`^${THEN}(?:(?:do|try|apply|here is|take)\\s+)?(?:the same(?:\\s+(?:for|with|on|to))?(?:\\s+(?:this|the following|the next|another))?|this(?:\\s+one)?(?:\\s+too)?|another(?:\\s+one)?|the next(?:\\s+one)?|next(?:\\s+one)?|for this)(?:\\s+(?:text|sentence|message|e-?mail|ticket|review|word|one))?\\s*:\\s*([\\s\\S]{2,})$`, 'i');
  // the task and its text, also when only a colon stands between them: "Classify this ticket as Hardware or Software: My laptop does not start"
  const ON_TEXT = /\b(?:classify|categori[sz]e|label|tag|translate|summari[sz]e|sum up|rewrite|rephrase|correct|proofread|shorten|simplify|improve|extract|explain|answer|reply|sentiment|is (?:this|the following)|which (?:category|label|language|team))\b/i;
  const cutOf = old => { const p = F.taskParts(old); if (p.text) return p; const m = /^([^:\n]{8,220}):\s+(\S[\s\S]*)$/.exec(String(old || '').trim()); return m && ON_TEXT.test(m[1]) ? { ins: m[1], text: m[2] } : p; };
  const swap = (old, raw) => {
    const t = String(raw).trim().replace(/[\s?.!]+$/, ''); if (!old) return ''; let m; const parts = cutOf(old);
    if ((m = new RegExp(`^${THEN}(?:(?:the same|say it|give it to me|translate it|show me|write it)\\s+)?(?:(?:in|into|to)\\s+)?(${LANG})(?:\\s+(?:too|please|as well|now|instead|version|next|then))*$`, 'i').exec(t))) { const re = new RegExp(`\\b((?:in|into|to)\\s+)(?:${LANG})\\b`, 'i'); return re.test(old) ? old.replace(re, (a, b) => b + cap(m[1].toLowerCase())) : ''; }
    if ((m = new RegExp(`^${THEN}(?:for\\s+|the same for\\s+|the word\\s+|the sentence\\s+)?["“‘]([^"”’]{1,300})["”’]$`, 'i').exec(t))) return QUOTE.test(old) ? old.replace(QUOTE, `"${m[1]}"`) : parts.text ? `${parts.ins.replace(/[\s:]+$/, '')}: "${m[1]}"` : '';
    if ((m = NEW_TEXT.exec(String(raw).trim()))) {
      const x = m[1].trim().replace(/^["“]([\s\S]*)["”]$/, '$1'); if (QUOTE.test(old) && !/\n/.test(x)) return old.replace(QUOTE, `"${x}"`);
      if (parts.text) return `${parts.ins.replace(/[\s:]+$/, '')}:\n\n${x}`; return /\b(?:about|for|from|of|on|with|summari[sz]e|translate|explain|rewrite|shorten)\s+(?:it|this|that)[\s.!?]*$/i.test(old) ? `${old.replace(/\b(?:it|this|that)[\s.!?]*$/i, 'this text')}:\n\n${x}` : ''; }
    if ((m = new RegExp(`^${THEN}(?:(?:another|one more|a new)(?:\\s+(?:one|joke|poem|text|e-?mail|mail))?\\s+|one\\s+|the same\\s+)?(about|on|for)\\s+(?!(?:example|instance|me|it|this|that|them|number|now|free|what|how)\\b|\\d)(.{2,60}?)(?:\\s+(?:instead|this time|now|please|too|then))*$`, 'i').exec(t)) && /^\s*(?:please\s+|can you\s+|could you\s+)*(?:write|create|give|tell|make|compose|suggest|draft|name|find|show|generate)\b/i.test(old) && !/\n/.test(old)) {
      const re = new RegExp(`\\b(${m[1]}|about|on|for)\\s+(?!me\\b).+$`, 'i'); return re.test(old) ? old.replace(re, (a, w) => `${w} ${m[2]}`) : `${old.replace(/[\s?.!]+$/, '')} ${m[1].toLowerCase()} ${m[2]}`; }
    return '';
  };

  /* ---------- what the chat is about ---------- */
  // prompts that only change the answer before them: the request behind it stays the same
  const SHORT = /^(?:(?:please|ok(?:ay)?|and|now|then)[\s,]+)*(?:(?:make|explain|say|describe|put|summari[sz]e|translate|sort|shorten|rewrite|rephrase)(?:\s+(?:it|this|that|them)\b.{0,60})?|(?:add|change|remove|replace|sign|delete|drop|without|only|use)\b.{1,60}|(?:tell me |give me )?more\b.{0,40}|(?:shorter|longer|simpler|another|one more|again|thanks?|thank you|ok(?:ay)?|yes|no|continue|go on|why|really|are you sure|for example|give me an example|as (?:a|an|bullet)|in (?:one|simple|other|bullet))\b.{0,40})[\s.?!]*$/i;
  // h: the messages up to the last answer, a: the answer to go on with, now: the very last answer, q: the request behind it
  const chatOf = hist => {
    const all = (hist || []).filter(m => m && /^(?:user|assistant)$/.test(m.role) && content(m)); const h = all.slice(0, all.map(m => m.role).lastIndexOf('assistant') + 1); if (!h.length) return null;
    let to = h.length; while (to > 0 && (h[to - 1].role !== 'assistant' || ASIDE.test(content(h[to - 1])) || WEAK.test(content(h[to - 1])))) to--;
    const by = role => h.filter(m => m.role === role).map(content); const asked = by('user'); let q = ''; asked.forEach(s => { q = swap(q, s) || (q && SHORT.test(s) ? q : s); });
    return { h, asked, said: by('assistant'), q, last: asked[asked.length - 1] || '', now: content(h[h.length - 1]), a: to ? content(h[to - 1]) : '', upTo: h.slice(0, to) };
  };
  // the name under which the practice model knows a topic, or ''
  const nameOf = t => { if (!t || words(t) > 6 || /^(?:it|this|that|they|these|those|one)\b/i.test(t)) return ''; if ((F.sideTopic && F.sideTopic(t)) || F.termOf(t) || (F.modelsIn && F.modelsIn(t).length)) return t; const k = F.kb(t); return k ? k[1].replace(/\s*\([^)]*\)\s*$/, '') : ''; };
  const known = t => { const e = t && F.termOf(t); if (e) return e.title; const k = t && words(t) < 7 && F.kb(t); return k ? k[1] : ''; };
  const pairOf = a => { const m = /^##\s+(.{2,50}?) and (.{2,50}?)$/m.exec(a); return m && /^\|/m.test(a) ? [m[1], m[2]] : null; };
  const names = (s, x) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(x)}(?![\\p{L}\\p{N}])`, 'iu').test(s);
  const pairIn = c => { const two = c.said.slice(-6).reverse().map(pairOf).find(Boolean); return two && two.filter(x => names(c.last, x)).length !== 1 && [c.now, c.a].some(a => two.every(x => names(a, x))) ? two : null; };
  // the topic that an answer names: its heading, or the bold word in "That was all I know about **X**"
  const NAMED = /^(?:More about|Here is an example for|That was all I know about|Then take|I know what|I have no (?:second|ready) example for|I am not sure what you mean by .*?My last answer was about|Yes\. This comes from the fixed facts of the practice model about) \*\*(.+?)\*\*|^\*\*([^*\n]{3,50})\*\* in one sentence:/m;
  const titleOf = a => (pairOf(a) ? '' : ((/^##\s+(.+)$/m.exec(a) || NAMED.exec(a) || []).slice(1).find(Boolean) || '').replace(/:.*$/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^pros and cons of\s+/i, ''));
  const QUESTION = /^\s*(?:(?:please|can you|could you|and|ok|so|now)\b[\s,]*)*(?:what|how|why|when|where|which|who|is|are|can|do|does|should|explain|describe|define|tell me|give me an? (?:example|overview|short overview)|compare)\b/i;
  // a request for a text or for code begins something new: the topic before it does not count any more
  const TASK = /^\s*(?:please\s+|can you\s+|could you\s+)*(?:write|draft|create|compose|translate|summari[sz]e|classify|extract|generate|rewrite|proofread|correct)\b(?!.*\b(?:it|this|that)\s*[.?!]*$)/i;
  // what a how-to is about: "deploy a model" leaves a deployment, "create a destination" a destination
  const HOWTO = /^\s*(?:(?:and|ok|so|please)[\s,]+)*how\s+(?:do|can|would|should|could|to)\s+(?:i\s+|we\s+|you\s+)?(.{3,90}?)[?.!]*$/i; const ITS = /\b(?:it|this|that|one|them|these|those)\b/i;
  const thingIn = s => {
    const h = HOWTO.exec(s); const t = h && !ITS.test(h[1]) ? h[1] : ''; if (!t) return ''; if (/^(?:deploy|undeploy)\b/i.test(t)) return /\b(?:apps?|applications?|cap|python|node(?:\.?js)?|cloud foundry)\b/i.test(t) ? 'an app in Cloud Foundry' : /\b(?:skills?|agents?|process(?:es)?|actions?|projects?)\b/i.test(t) ? `a ${/\b(skill|agent|process|action|project)/i.exec(t)[1].toLowerCase()}` : /\bi ?flows?\b|integration flows?/i.test(t) ? 'an integration flow' : 'a deployment';
    const m = /^(?:create|set up|configure|add|make|build|open|use|start|run|install|get|write|enable|activate|switch on|connect|change|edit|update|import|register|subscribe to|call|test|delete|remove|stop)\s+(.+)$/i.exec(t); return m ? m[1].replace(/\s+(?:in|with|on|for|from|to|via|using|of|between|against)\s.*$/i, '').trim() : ''; };
  // the thing in the last question ("What is grounding?"), else the title of the last answer
  const topicOf = c => {
    for (let i = c.h.length - 1; i >= 0 && c.h.length - i < 16; i--) {
      const s = content(c.h[i]); const user = c.h[i].role === 'user'; const side = user && F.sideAsked && F.sideAsked(s); const th = user && !side ? thingIn(s) : ''; const t = user ? (side ? side.t : th || QUESTION.test(s) || words(s) < 4 ? th || F.topicOf(s) : '') : titleOf(s);
      const n = nameOf(String(t || '').replace(/^(?:an?|the|my|our)\s+/i, '').trim()); if (n && !user && i && c.h[i - 1].role === 'user') { const own = String(F.topicOf(content(c.h[i - 1])) || '').replace(/^(?:an?|the|my|our)\s+/i, '').trim(); if (own.length > 2 && own.length < n.length && names(n, own) && nameOf(own)) return own; } if (n) return n; if (user && (TASK.test(s) || th)) return '';
    }
    return '';
  };
  // "create a service key" of "How do I create a service key?"; questions with "it" in between do not count
  const taskOf = c => { for (const s of [...c.asked].reverse().slice(0, 6)) { const m = HOWTO.exec(s); if (m && !ITS.test(m[1])) return m[1].trim(); } return ''; };
  const thingOf = c => { for (const s of [...c.asked].reverse().slice(0, 6)) { const t = thingIn(s); if (t) return t; } return ''; };
  // the subject of the writing task before: "an SAP BTP developer" in "Write a job advertisement for an SAP BTP developer"
  const subjectOf = c => { for (const s of [...c.asked].reverse().slice(0, 8)) { if (SHORT.test(s) || /\b(?:it|this|that|them)\s*[.?!]*$/i.test(s)) continue; if (!TASK.test(s) || cutOf(s).text) return ''; const m = /\b(?:for|about)\s+(?!me\b)((?:an?\s+|the\s+|my\s+|our\s+)?[^,.:;?!\n]{3,60}?)[\s.?!]*$/i.exec(s); return m ? m[1] : ''; } return ''; };
  // the models that the last answers compare
  const modelsOf = c => { const l = []; for (const s of [...c.said].reverse().slice(0, 6)) { if (!s.includes('Numbers from the Model Library')) break; l.unshift(...F.modelsIn(s.split('\n')[0])); } return l.filter((m, i) => l.findIndex(x => x.id === m.id) === i); };
  const OFFER = /\n\n(?:You can go on with|I can say more to these questions):[\s\S]*$/; const STEPS = /^\s*1\.\s/m;
  const itemsOf = a => { const l = [...String(a || '').replace(OFFER, '').matchAll(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/gm)].map(m => m[1].trim()); return l.length > 1 ? l : []; };
  // the entries of the last list, together with the list before it when "Another 3" has gone on counting
  const numbered = a => [...String(a || '').replace(OFFER, '').matchAll(/^\s*(\d+)[.)]\s+(.+)$/gm)].map(m => [+m[1], m[2].trim()]);
  const rowsOf = a => (/^\| No\. \|/m.test(a) ? [...a.matchAll(/^\| \d+ \| ([^|\n]+?)(?: \| ([^|\n]*?))? \|\s*$/gm)].map(m => (m[2] ? `**${m[1]}:** ${m[2]}` : m[1])) : []);
  const listOf = c => { const own = rowsOf(c.a); if (own.length) return own; let l = numbered(c.a); if (!l.length || l[0][0] < 2) return itemsOf(c.a); for (const m of c.upTo.slice(0, -1).reverse()) { if (m.role !== 'assistant') continue; const b = numbered(content(m)); if (b.length && b[b.length - 1][0] === l[0][0] - 1) l = [...b, ...l]; if (l[0][0] === 1) break; } return l.map(x => x[1]); };
  // the words of an answer without headings and signs; entries of a list become sentences
  const plain = s => s.replace(OFFER, '').replace(/^#{1,6}\s.*$/gm, '').replace(/^\*\*[^*\n]+\*\*\s*$/gm, '').replace(/\*\*/g, '').replace(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/gm, (a, x) => (/[.!?:]["')]?$/.test(x) ? x : `${x}.`)).replace(/\n{2,}/g, '\n').trim();

  /* ---------- more about a topic ---------- */
  const ASKS = { how: (T, s) => `How ${s ? 'do' : 'does'} ${T} work?`, when: T => `When should I use ${T}?`, bad: T => `What are the limits of ${T}?`, good: T => `What are the benefits of ${T}?`, ex: T => `Give me an example of ${T}`, cost: (T, s) => `What ${s ? 'do' : 'does'} ${T} cost?` };
  const bodyOf = s => s.split('\n').slice(2).join('\n'); const had = (c, text) => c.said.join('\n').includes(String(text).slice(0, 45));
  // the sides of a topic (js/fakellm-facts.js) that the chat has not shown yet
  const sidesLeft = (t, c) => { const s = F.sideTopic && F.sideTopic(t); return s ? Object.keys(ASKS).filter(k => s.sides.includes(k) && !had(c, bodyOf(F.side(t, k)))) : []; };
  const DANGER = /\b(?:injections?|hallucinations?|jailbreaks?|bias|data leaks?|overfitting|drift|phishing|attacks?|vulnerabilit(?:y|ies)|technical debt|deadlocks?)\b/i;
  // how-tos and comparisons of the topic that have a real answer here
  const nextFor = (t, opt) => { const T = low(t); const rows = (F.VS || []).filter(r => r[0].test(T) || r[1].test(T)).slice(0, 2); const bare = s => s.replace(/^(?:an?|the)\s+/i, ''); return [...(DANGER.test(T) ? [`How can I protect my app against ${T}?`, `How do I avoid ${T}?`].filter(q => real(q, opt)).slice(0, 1) : [`How do I use ${T}?`, `How do I set up ${T}?`].filter(q => real(q, opt))), ...rows.map(r => `${cap(bare(r[2]))} or ${bare(r[3])}?`)].slice(0, 3); };
  const manyOf = t => { const s = F.sideTopic && F.sideTopic(t); return s ? s.many && /s$/.test(t) : /[^s]s$/.test(t) && !/(?:analysis|status|kubernetes|sapui5|\.js|\bjs|address|access|process|business)$/i.test(t); };
  const nameFor = (t, s) => low(s && s.many ? s.title.replace(/\s*\([^)]*\)\s*$/, '') : t);
  const offer = (t, opt, not, c) => { const s = F.sideTopic && F.sideTopic(t); const l = [...(s ? Object.keys(ASKS).filter(k => s.sides.includes(k) && !(c && had(c, bodyOf(F.side(t, k))))).slice(0, 3).map(k => ASKS[k](nameFor(t, s), s.many)) : []), ...nextFor(t, opt)].filter(q => q !== not).slice(0, 4); return l.length ? `I can say more to these questions:\n${quoted(l)}` : 'Ask for the steps ("How do I ...?"), for a comparison ("X or Y?"), or paste a text about it, and I can say more.'; };
  const more = (c, opt) => {
    const two = pairIn(c); if (two) return `About which of the two? Say "${two[0]}" or "${two[1]}", or ask one of these:\n${quoted([...two.map(x => `When should I use ${low(x)}?`), `Give me an example of ${low(two[0])}`])}`;
    const t = topicOf(c); if (!t) return itemsOf(c.a).length ? 'Which one do you mean? Say the number, for example "Tell me more about number 2".' : 'What should I add? Name the part that you want to know more about, and I will go into it.';
    const left = sidesLeft(t, c); if (left.length) { const s = F.sideTopic(t); const steps = nextFor(t, opt).filter(q => /^How do I/.test(q)).slice(0, 1); const l = [...left.slice(1).map(k => ASKS[k](nameFor(t, s), s.many)), ...steps].slice(0, 4); return `${F.side(t, left[0])}${l.length ? `\n\nYou can go on with:\n${quoted(l)}` : ''}`; }
    const e = F.TERMS.find(x => x[0].test(t.toLowerCase())); const k = !e && F.kb(t); const out = []; const first = e ? e[2] : k ? k[2] : ''; if (first && !had(c, first)) out.push(first);
    const points = (k ? k[3] : []).filter(x => !had(c, x)); if (points.length) out.push(list(points)); if (e && e[4] && !had(c, e[4])) out.push(`**Example:** ${e[4]}`);
    return `${out.length ? `More about **${cap(t)}**:\n\n${out.join('\n\n')}` : `That was all I know about **${cap(t)}**.`}\n\n${offer(t, opt, '', c)}`;
  };
  const example = (c, opt) => {
    const t = topicOf(c); const sd = t && F.side ? F.side(t, 'ex') : ''; if (sd && !had(c, bodyOf(sd))) return sd; const e = t && F.TERMS.find(x => x[0].test(t.toLowerCase())); if (e && e[4] && !had(c, e[4])) return `Here is an example for **${e[1]}**:\n\n${e[4]}`;
    return t ? `I have no ${sd || (e && e[4]) ? 'second' : 'ready'} example for **${cap(t)}**. ${offer(t, opt, '', c)}` : 'An example of what? Say it in one sentence, for example "Give me an example of a system message".';
  };
  const jokeIn = a => (F.JOKES || []).find(j => a.includes(j[0]));
  const simple = (c, opt) => {
    const joke = jokeIn(c.a); if (joke) return joke[1]; const t = topicOf(c); const s = t ? F.explain(`explain ${t} in simple words`) : ''; if (s && !c.said.includes(s)) return s;
    const ex = s && F.side ? F.side(t, 'ex') : ''; if (ex && !had(c, bodyOf(ex))) return `Then let us look at a real case.\n\n${bodyOf(ex)}`;
    if (t && s) return `Tell me which word is the difficult one, and I will explain it alone.\n\n${offer(t, opt, '', c)}`; const now = F.simplify(plain(c.a)); return now && now !== c.a ? now : '';
  };

  /* ---------- entries of a list ---------- */
  const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, last: -1 };
  const entry = (c, n) => { const l = listOf(c); const x = l[n === -1 ? l.length - 1 : n - 1]; return x && x.replace(/^\*\*(.+?):?\*\*:?\s*/, (a, b) => `${b}: `).replace(/:\s*$/, ''); }; const nameIn = x => x.split(/:\s/)[0].replace(/[.]$/, '');
  const item = (c, n, opt, step) => {
    const l = listOf(c); if (!l.length) return ''; const x = entry(c, n); if (!x) return `My list has only ${l.length} entries.`; const name = nameIn(x); const no = n === -1 ? l.length : n;
    if (step || (taskOf(c) && STEPS.test(c.a))) return `Step ${no} is:\n\n> ${l[no - 1]}\n\nMore than that I do not have. If your screen looks different, tell me what you see there, and copy the message if there is one.`;
    if (known(name) && words(name) < 6) return F.explain(`explain ${name}`); const ex = words(name) < 6 ? ask(`What is ${name}?`, opt) : ''; if (/^## /.test(ex)) return ex;
    return `That was: **${x.replace(/[.]$/, '')}**.\n\nMore than that I do not have. These questions help to make it concrete:\n${list(['Who does it, and who is it for?', 'What do you need for it, and what does it cost?', 'What is the first small step?'])}\n\nAnswer them in a few words, and I will turn them into a plan, a message or a checklist.`;
  };
  // more entries of the same kind: the request is asked again for ten, and the known ones are left out
  const again = (c, opt, n) => {
    const l = listOf(c); if (!l.length) return ''; const about = /\b(?:for|about|on) (?:it|this|that|them)\s*[.?!]*$/i.test(c.q) && subjectOf(c); const q = (about ? c.q.replace(/(?:it|this|that|them)\s*[.?!]*$/i, about) : c.q).replace(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|some)\b(?=\s+(?:\w+\s+)?(?:ideas?|tips|names?|ways|suggestions?|examples?|questions?|use cases?))/i, '10'); const old = c.said.join('\n');
    const all = itemsOf(ask(/\b10\b/.test(q) ? q : `10 ${q}`, opt)).filter(x => !old.includes(x)).slice(0, n || 5); const from = Math.max(l.length, +((c.a.match(/^\s*(\d+)[.)]\s/gm) || []).pop() || '').replace(/\D/g, '') || 0);
    return all.length ? all.map((x, i) => `${from + i + 1}. ${x}`).join('\n') : 'That was my whole list. A real model would think of more. Tell me what is special about your case, for example the place, the time or the budget, and I can sort what we have.';
  };

  /* ---------- after a comparison ---------- */
  const WHICH = /(?:\*\*When to take which\*\*|It depends on your case:)\n+((?:- \*\*.+\n?){2})/;
  // "Which one is cheaper?" after a table: the row that answers it
  const ROW = [[/cheap|price|cost|expensive/, /cost|price|pay/i, 'costs'], [/fast|quick|speed/, /speed|fast|time|latency|performance/i], [/eas|simpl|learn/, /effort|learn|eas|skill|knowledge|set ?up|needs|language/i, '', 'The one is easier whose language and tools you know already.'], [/safe|secur/, /secur|safe|protect|risk/i]];
  const rowFor = (c, q) => {
    const two = pairIn(c); const r = two && ROW.find(([re]) => re.test(q)); if (!r) return ''; const rows = ([...c.said].reverse().find(a => pairOf(a)) || '').split('\n').filter(l => /^\|/.test(l)).slice(2).map(l => l.split('|').slice(1, -1).map(x => x.trim())); const hit = rows.find(x => r[1].test(x[0]));
    if (hit) return `${hit[0]}:\n\n${list(two.map((x, i) => `**${x}:** ${hit[i + 1]}`))}\n\n${r[3] || 'Which of the two is better for you depends on your case. Tell me what you want to build.'}`; return r[2] ? (two.some(x => F.side && F.side(x, 'cost')) ? both(two, r[2]) : `I have no prices for these two: ${two[0]} and ${two[1]}. Compare what you pay for around them, for example memory, a database and licences, and the time that your team needs to learn it.`) : ''; };
  const choose = c => { const w = WHICH.exec(c.a); if (w) return `It depends on your case:\n\n${w[1].trim()}\n\nTell me what you want to build, and I will name one of the two.`; const l = listOf(c); return l.length && !taskOf(c) && !topicOf(c) && !/^\*\*.+\*\* by |Numbers from the Model Library/.test(c.a) ? `That depends on what matters to you: cost, time, or how many people take part. I would begin with **${nameIn(entry(c, 1))}**, because it needs the least preparation. Tell me your limits, and I will choose again.` : ''; };
  // a mail about a comparison: what the chat found out, and the suggestion if there is one
  const mailOn = (p, c) => {
    const m = /^(?:write|create|draft|compose|make|prepare)\s+(?:me\s+)?(?:an?\s+|the\s+)?(?:short\s+|brief\s+)?(e-?mail|mail|message|update)\b.{0,50}?\b(?:about|on|with|for)\s+(?:it|this|that|the (?:results?|comparison|decision|differences?|choice))$/i.exec(p); const at = c.said.map(x => !!pairOf(x)).lastIndexOf(true); if (!m || at < 0) return ''; const two = pairOf(c.said[at]); const after = c.said.slice(at + 1).filter(x => !WEAK.test(x) && !ASIDE.test(x)); if (after.length > 7 || !after.every(x => two.some(n => names(x, n)))) return '';
    const to = (/\bto\s+(?:my\s+|the\s+|our\s+)?(team|manager|boss|customers?|colleagues?|[A-Z][a-z]+)\b/.exec(p) || [])[1] || 'all'; const w = WHICH.exec(c.said[at]); const flat = s => s.replace(/\*\*/g, '').replace(/^- /, '').trim(); const first = x => flat(x.split('\n')[0]).replace(/[.:]$/, '');
    const take = after.map(x => /^Then take \*\*(.+?)\*\*\. What you say fits this reason: (.+)/.exec(x)).filter(Boolean).pop(); const found = after.filter(x => /^(?:\*\*.+?\*\* (?:is|stays|reads|writes)|Then take \*\*.+?\*\*:|Both read|They cost)/.test(x)).map(x => first(x).replace(/^Then take (.+?): only this one reads (.+)$/, 'Only $1 reads $2')); const cost = (/^\*\*Cost:\*\* (.+)$/m.exec(c.said[at]) || [])[1];
    const points = [...new Set([...found, ...(w && !take ? w[1].trim().split('\n').map(flat) : []), ...(cost && !found.some(x => /cheap/.test(x)) ? [cap(flat(cost))] : [])])].map(x => `- ${x.replace(/[.]$/, '')}`).join('\n');
    return `**Subject:** ${two[0]} or ${two[1]}\n\n${to === 'all' ? 'Hi everybody' : `Dear ${/^(?:manager|boss|customer|colleague)$/.test(to) ? `[${cap(to)}'s name]` : to}`},\n\nI have compared ${two[0]} and ${two[1]}.${points ? ` The result in short:\n\n${points}` : ''}\n\nMy suggestion: ${take ? `${take[1]}. ${cap(take[2])}` : `[${two[0]} or ${two[1]}], because [the reason that matters most for us].`}\n\nIs this fine for you, or shall we talk about it this week?\n\nBest regards,\n[Your name]`;
  };
  // "I know ABAP": the side whose reasons share more words with it
  const stem = w => w.toLowerCase().replace(/ies$/, 'y').replace(/(?:ing|ed|es|s)$/, ''); const keys = s => new Set((String(s).match(/[A-Za-z][\w/.-]{2,}/g) || []).map(stem).filter(w => !/^(?:the|and|for|you|with|that|this|are|have|need|want|our|not|from|its|use|take|when|app|which|build|has|ha|wa)$/.test(w)));
  const pick = (c, raw) => {
    const w = [...c.said].reverse().slice(0, 3).map(a => WHICH.exec(a)).find(Boolean); if (!w || /\?\s*$/.test(raw) || !/^\s*(?:i|we|my|our|it|the|they|there|you|most|only|for|with|in)\b/i.test(raw) || words(raw) > 30) return ''; const two = w[1].trim().split('\n').map(l => /^- \*\*(.+?):?\*\*:?\s*(.+)$/.exec(l)).filter(Boolean); if (two.length < 2) return '';
    const table = [...c.said].reverse().find(a => /^\|/m.test(a)) || ''; const col = i => table.split('\n').filter(l => /^\|/.test(l)).slice(2).map(l => l.split('|')[i + 2] || '').join(' '); const own = keys(raw); const hits = two.map((x, i) => { const why = keys(x[2]), all = keys(`${x[1]} ${col(i)}`); return [...own].reduce((s, k) => s + (why.has(k) ? 2 : all.has(k) ? 1 : 0), 0); });
    if (hits[0] === hits[1]) return hits[0] ? `That fits both.\n\n${list(two.map(x => `**${x[1]}:** ${x[2]}`))}\n\nWhat else is important: the knowledge of the team, the time, the place of the data?` : ''; const i = hits[0] > hits[1] ? 0 : 1; return `Then take **${two[i][1]}**. What you say fits this reason: ${two[i][2]}\n\nThe other side, **${two[1 - i][1]}**, would be right for this: ${two[1 - i][2]}`;
  };
  const kindOf = w => (/disadv|drawback|risk|limit/i.test(w) ? 'bad' : /benefit|advantage/i.test(w) ? 'good' : /cost|price/i.test(w) ? 'cost' : /use case/i.test(w) ? 'when' : /alternative/i.test(w) ? 'alt' : /step/i.test(w) ? 'how' : '');
  const both = (two, w) => { const k = kindOf(w); const l = two.map(x => [x, k && F.side ? F.side(x, k) : '']).filter(r => r[1]); return l.length ? `${l.map(r => `**${cap(r[0])}**\n\n${bodyOf(r[1])}`).join('\n\n')}${l.length < 2 ? `\n\nAbout ${low(two.find(x => x !== l[0][0]))} I have no facts for this.` : ''}` : `I have no facts about the ${w.toLowerCase()} of these two, only the differences in the table above.`; };

  /* ---------- doubt, reasons, trouble ---------- */
  const sure = c => { const t = topicOf(c); const s = F.oneSentence(plain(c.a).split(/(?:, for example)?:\s*\n/)[0]).replace(/[:,;]?$/, x => (/[.!?]$/.test(x) ? x : '')).replace(/([^.!?])$/, '$1.'); return `${t ? `Yes. This comes from the fixed facts of the practice model about **${cap(t)}**: ${s}` : `I would write the same again: ${s}`}\n\nBe careful with this question, though. A real model often changes a correct answer when you doubt it, and it can sound sure when it is wrong. Better ask for the source, or connect your documents through grounding. For SAP topics, check important things in the SAP Help Portal.`; };
  const why = c => { const mood = /^The sentiment is \*\*(\w+)\*\*\.\s+(.+)/.exec(c.a); if (mood) return `Because ${mood[2].charAt(0).toLowerCase()}${mood[2].slice(1)}\n\nThe practice model looks for words that praise or complain. A real model decides from the meaning of the whole text, so it also sees irony, such as "Great, it crashes again". If you want to see its reason, let it write one sentence **before** the label.`; const cl = /mentions (.+?), so I would classify it as \*\*(.+?)\*\*/.exec(c.a); if (cl) return `Because of ${/, /.test(cl[1]) ? 'these words' : 'this word'} in the text: **${cl[1]}**. The practice model compares the words with each label, and **${cl[2]}** fits best.\n\nA real model decides from the meaning of the whole text. Its explanation comes afterwards and need not be the true reason. So if you want to see reasons, let it write them **before** the label, for example: "First give one sentence with the reason, then the label."`; const t = topicOf(c); const g = t && F.side ? F.side(t, 'good') : ''; if (g && !had(c, bodyOf(g))) return `If you ask why people use it:\n\n${bodyOf(g)}\n\nIf you mean one sentence of my answer, copy it into your question.`; const S = plain(c.a).split(/(?<=[.!?])\s+|\n/).map(x => x.trim()).filter(x => words(x) > 4).slice(0, 3); return S.length ? `Which part do you mean? I said:\n\n${list(S)}\n\nCopy the sentence into your question, and I will say what I know about it.` : ''; };
  const TROUBLE = 'The usual reasons in SAP BTP:\n\n1. **A role is missing.** Menus and buttons are hidden then. Check your role collections, then sign out and in again.\n2. **Wrong place:** another subaccount, space or resource group.\n3. **The entitlement is missing,** so the service or its plan does not appear in the list.\n4. **Not ready yet:** the instance or the deployment is still being created.';
  const trouble = (q, c) => (/\berrors?\b|\bexception\b|\bcrash/.test(q) ? `Which one? Copy the exact text of the message, and say in which step it comes. For numbers such as 401, 403, 404 or 500 I know the usual reasons, for example "Why do I get 403?".${taskOf(c) ? `\n\n${TROUBLE}` : ''}` : `Let us find the place. In which step does it stop, and what do you see there? Copy the text of the message if there is one.\n\n${TROUBLE}`);

  /* ---------- changes in a text that the model has written ---------- */
  const END = /\n\s*\n?\s*((?:best|kind|warm|many)? ?(?:regards|wishes|greetings)|sincerely|yours|cheers|thank you|thanks|see you)\b/i;
  // one more entry in the list under a heading such as "**What we offer**"
  const underHead = (a, re, text) => { const L = a.split('\n'); const i = L.findIndex(l => /^(?:\*\*.+\*\*|#{1,6}\s.+)\s*$/.test(l) && re.test(l)); if (i < 0) return ''; let j = i + 1; while (/^\s*(?:[-*•]|\d+[.)])\s/.test(L[j] || '')) j++; if (j === i + 1) return ''; L.splice(j, 0, `- ${cap(text.replace(/^(?:also\s+|an?\s+)/i, '').replace(/[.!]+$/, ''))}`); return L.join('\n'); };
  // a text with headings and lists keeps its parts, and each list only its first entries
  const shortDoc = a => { const size = words(a); for (const keep of [3, 2, 1]) { let n = 0; const t = a.split('\n').filter(l => { if (/^\s*(?:[-*•]|\d+[.)])\s/.test(l)) return ++n <= keep; n = 0; return true; }).join('\n').replace(/\n+Fill in the parts in brackets[\s\S]*$/, '').trim(); if (words(t) < size * 0.85) return t; } return ''; };
  const edit = (p, a) => {
    let m; const done = t => (t === a ? '' : t.trim());
    if ((m = /^(?:change|replace|swap|correct|turn)\s+["'“]?(.{1,40}?)["'”]?\s+(?:to|with|by|for|into)\s+["'“]?(.{1,40}?)["'”]?$/i.exec(p)) || ((m = /^(?:use|write|say|take)\s+["'“]?(.{1,40}?)["'”]?\s+instead of\s+["'“]?(.{1,40}?)["'”]?$/i.exec(p)) && (m = [m[0], m[2], m[1]]))) {
      if (/^(?:it|this|that|language|tone|the (?:tone|language))$/i.test(m[1])) return ''; const from = m[1].replace(/^(?:the (?:word|name|day|date|time|title|subject)|the)\s+/i, ''); const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(from)}(?![\\p{L}\\p{N}])`, 'giu'); return re.test(a) ? done(a.replace(re, m[2])) : `"${from}" does not stand in my last answer. Which word do you mean?`;
    }
    if ((m = /^(?:add|include|mention|write|say)\s+(?:also\s+)?that\s+(.{3,160})$/i.exec(p))) {
      let s = m[1].trim(); const they = /^(?:they|everybody|everyone|all|people|he|she)\s+(?:should|must|need to|have to|needs to|has to|shall)\s+(.+)$/i.exec(s); s = (they ? `Please ${new RegExp(`\\bplease ${they[1].split(' ')[0]}\\b`, 'i').test(a) ? 'also ' : ''}${they[1]}` : cap(s)).replace(/[.!]*$/, '.');
      const own = /^we (?:also )?(?:offer|have|provide|give)\s+(.+)$/i.exec(m[1].trim()); const box = own && underHead(a, /offer|benefit/i, own[1]); if (box) return box;
      const end = END.exec(a); return end ? `${a.slice(0, end.index).trimEnd()} ${s}${a.slice(end.index)}` : `${a.trimEnd()}${/(?:^|\n)\s*(?:[-*•]|\d+[.)])\s[^\n]*$/.test(a.trimEnd()) ? '\n\n' : ' '}${s}`;
    }
    if ((m = /^(?:add|include|write|put)\s+(.{3,100}?)\s+(?:to|under|into|in|as an?)\s+(?:the\s+|our\s+)?(?:list of\s+)?(tasks?|requirements?|profile|skills?|offer|benefits?)$/i.exec(p))) { const w = m[2].toLowerCase(); const box = underHead(a, /^task/.test(w) ? /task|responsib/i : /^(?:offer|benefit)/.test(w) ? /offer|benefit/i : /bring|require|profile|skill|need/i, m[1]); if (box) return box; }
    if ((m = /^(?:(?:remove|delete|drop|leave out|skip)|without|no)\s+(?:the\s+|any\s+)?(subject(?: line)?|greeting|salutation|signature|closing|heading|title|emojis?|last (?:sentence|paragraph|line|point)|first (?:sentence|paragraph|line|point))$/i.exec(p))) {
      const w = m[1].toLowerCase(); const L = a.split('\n'); const at = (re, last) => { const i = last ? L.map(x => re.test(x)).lastIndexOf(true) : L.findIndex(x => re.test(x)); if (i < 0) return ''; L.splice(i, 1); return L.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
      if (/^subject/.test(w)) return done(at(/^\W*subject\b/i)) || 'My last answer has no subject line.'; if (/^(?:greeting|salutation)/.test(w)) return done(at(/^(?:dear|hello|hi|hey|good (?:morning|afternoon|day))\b/i)); if (/^(?:signature|closing)/.test(w)) { const e = END.exec(a); return e ? a.slice(0, e.index).trim() : ''; }
      if (/^(?:heading|title)/.test(w)) return done(at(/^#{1,6}\s/)); if (/^emoji/.test(w)) return done(a.replace(/\p{Extended_Pictographic}\uFE0F?\s?/gu, '')) || 'There are no emojis in it.'; const first = /^first/.test(w);
      if (/paragraph$/.test(w)) { const P = a.split(/\n{2,}/); if (first) P.shift(); else P.pop(); return P.join('\n\n'); } if (/(?:line|point)$/.test(w)) return done(at(/\S/, !first)); const S = a.split(/(?<=[.!?])\s+/); if (first) S.shift(); else S.pop(); return S.join(' ');
    }
    if ((m = /^(?:[Ss]ign (?:it )?(?:with|as)|(?:[Tt]he )?[Ss]ender is|[Mm]y name is|[Pp]ut my name(?: under it)?:?|[Ff]rom|[Tt]he name is)\s+([\p{Lu}][\p{L}.' -]{1,40})$/u.exec(p))) { const name = m[1].trim(); if (/\[(?:your|my)? ?name\]/i.test(a)) return a.replace(/\[(?:your|my)? ?name\]/gi, name); const e = END.exec(a); return e ? `${a.slice(0, e.index + e[0].length).replace(/,?\s*$/, ',')}\n${name}` : ''; }
    return '';
  };

  /* ---------- the last answer in another form ---------- */
  const STYLE = 'shorter|longer|briefer|simpler|easier|friendlier|warmer|nicer|kinder|politer|(?:more|less) (?:formal|polite|friendly|casual|professional|business[- ]like|concise|relaxed|personal|direct|diplomatic|simple|detailed)|formal|polite|friendly|casual|professional|informal|concise|detailed';
  const SAY = '(?:(?:make|write|say|phrase|put|give me|show|turn|list|convert|change|translate)(?: me)?(?: (?:it|this|that|them|the (?:text|answer|e-?mail|message|list)|your answer))?(?: (?:sound|be))? ?)?';
  const asWas = (a, r) => (/^\*\*Subject:\*\*/m.test(a) ? String(r || '').replace(/^Subject:/m, '**Subject:**') : r);
  const form = ({ q, c, sys, opt }) => {
    let m; const a = c.a, text = plain(a); const hist = Object.assign({}, opt, { history: c.upTo }); const task = ins => F.textTask(ins, sys, c.upTo, hist) || '';
    if ((m = new RegExp(`^${SAY}(?:and )?(?:in|into|to) (${LANG})$`).exec(q))) return task(`Translate it into ${cap(m[1])}`);
    if ((m = new RegExp(`^${SAY}(?:in )?(?:(?:a (?:bit|little)|much|even|slightly|an?) )*(${STYLE})(?: (?:version|tone|style|way))?$`).exec(q))) {
      const w = m[1]; const l = listOf(c);
      if (/long|detail/.test(w)) { const src = [...c.asked].reverse().map(x => F.taskParts(x)).find(x => words(x.text) > 24); if (src && /summar|sum up|points?|tl;?dr|gist/i.test(src.ins)) { const all = F.sentencesOf(src.text).length; const n = Math.min(all, F.sentencesOf(text).length + 2); return n >= all ? `This is nearly the whole text already:\n\n${src.text}` : F.sumUp(src.text, { sents: n }); } if (topicOf(c)) return more(c, opt); }
      if (/short|brief|concise/.test(w) && /^\*\*In short:\*\* /.test(a)) return a.split('\n')[0].replace(/^\*\*In short:\*\* /, ''); const poem = /^(\*\*[^*\n]+\*\*)\n\n([^\n]+\n[^\n]+)\n[^\n]+\n[^\n]+$/.exec(a); if (/short|brief/.test(w) && poem) return `${poem[1]}\n\n${poem[2].replace(/[,;:]$/, '.')}`;
      const heads = (a.match(/^(?:\*\*[^*\n]+\*\*|#{1,6}\s.+)\s*$/gm) || []).length; if (/short|brief|concise/.test(w) && ((heads > 2 && l.length > 3) || (l.length > 1 && /(?:^|\s)#\p{L}\S*\s*$/u.test(a)))) { const d = shortDoc(a); if (d) return d; }
      if (/short|brief|concise/.test(w) && l.length > 3 && l.length * 4 >= a.split('\n').filter(x => x.trim()).length * 3) return l.slice(0, 3).map((x, i) => `${i + 1}. ${x.replace(/^(\*\*.+?\*\*:?\s*)?(.+?[.!?])\s.*$/, '$1$2')}`).join('\n');
      const r = asWas(a, task(`Make it ${w.replace(/^(?:easier|simpler|more simple)$/, 'simpler, in simple words').replace(/^(?:briefer|concise|more concise)$/, 'shorter').replace(/^politer$/, 'more polite').replace(/^(?:warmer|nicer|kinder)$/, 'friendlier').replace(/^less formal$/, 'informal').replace(/^(?:more )?detailed$/, 'longer')}`)); if (r && r !== a) return r; if (r && /formal|polite|friend/.test(w)) return `I see nothing in the text that I could make ${/^(?:more|less) /.test(w) ? w : `more ${w}`}. I can make it shorter or longer, or change single words: "Change X to Y".`; if (/short|brief|concise/.test(w)) return F.oneSentence(text); return /simpl|easi/.test(w) ? simple(c, opt) : ''; }
    if (new RegExp(`^${SAY}(?:as|in|into|with|to)? ?(?:an? )?(?:bullet(?:[- ]?points?)?s?(?: list)?|(?:short )?list|key points)$`).test(q)) { const l = listOf(c); return list(l.length > 2 && words(text) < 90 ? l : F.pointsOf(text, 5)); }
    if (new RegExp(`^${SAY}(?:as|in|into|to)? ?(?:an? )?(?:table|markdown table)$`).test(q)) { if (/^\|/m.test(a)) return 'My last answer is a table already.'; const l = listOf(c); const rows = (l.length ? l : F.pointsOf(text, 5)).map(x => { const k = /^\*\*(.+?):?\*\*:?\s*(.*)$/.exec(x) || /^([^:]{3,40}):\s+(.+)$/.exec(x); return k ? [k[1], k[2]] : [String(x), '']; }); const two = rows.some(r => r[1]); return `| No. | ${two ? 'Name | What it is' : 'Entry'} |\n|---|---|${two ? '---|' : ''}\n${rows.map((r, i) => `| ${i + 1} | ${two ? `${r[0]} | ${r[1]}` : r[0]} |`).join('\n')}`; }
    if (new RegExp(`^${SAY}(?:as|in|into|to)? ?(?:an? )?json(?: (?:format|array|object))?$`).test(q)) { const l = listOf(c).map(x => x.replace(/\*\*/g, '')); return `\`\`\`json\n${JSON.stringify(l.length ? l : { answer: text.replace(/\n+/g, ' ') }, null, 2)}\n\`\`\``; }
    if (/^(?:(?:explain|say|describe|put|summari[sz]e|sum up|tell me)(?: (?:it|this|that|your answer|the answer))? ?)?(?:in (?:one|a single|1) (?:short )?sentence|briefly|in short|in a nutshell|tl;?dr|short version|the short version)$/.test(q)) return F.oneSentence(text);
    if (/^(?:how many (?:words|characters|letters|sentences|tokens)|count (?:the |its )?(?:words|characters|letters|sentences|tokens))\b/.test(q) && (words(q) < 5 || /\b(?:it|this|that|your answer|text)\b/.test(q))) return task(`${cap(q)}?`);
    if ((m = /^make (?:it|this|that) (?:(?:a (?:bit|little)|much|even) )?((?:more |less )?[a-z]+)$/.exec(q)) && m[1] === 'better') { const r = F.proof(text); return r.changes.length ? F.polish(text) : 'Better in which way? I can make it **shorter**, **simpler**, **friendlier**, **more polite** or **more formal**, or put it into points or a table. I found no mistakes in it.'; }
    if (m && /er$|^(?:more|less) /.test(m[1])) return `**${cap(m[1])}** is more than my rules can do with a text. I can make it shorter, longer, simpler, friendlier, more polite or more formal, and put it into points, a table or JSON. A real model would simply try it.`;
    return '';
  };

  /* ---------- the rules, one after the other; x: p = the prompt without polite words, q = in lower case, t0 = as written, c = the chat ---------- */
  const LEAD = /^(?:(?:ok(?:ay)?|great|good|nice|perfect|cool|thanks|thank you|hm+|well|no|sorry|now|then|and|but|so|please|can you|could you|would you)\b[\s,.!:-]*)+(?=\S)/i;
  const SIMPLER = /^(?:(?:explain|say|describe|put|tell me)(?: me)? (?:it|this|that)(?: to me)?(?: again)?(?: (?:more simply|simply|simpler|once more|differently|another way|in another way|like i(?:'m| am) (?:five|5|a child)|to a child|for (?:a )?(?:child|beginners?)|(?:in|with) (?:simple|simpler|plain|easy|easier|other) (?:words|terms|english|language)))?|(?:like i(?:'m| am) (?:five|5|a child)|for (?:a )?(?:child|beginners?)))$/;
  const LOST = /^(?:i (?:still |really |also )?(?:don't|do not|didn't|did not|can't|cannot) (?:really |quite )?(?:understand|get|follow)(?: (?:it|this|that|you|a word|the (?:joke|answer|idea)))?(?: (?:yet|at all))?|what do you mean(?: by (?:that|this|it))?|what does (?:that|this|it) mean|huh|explain again|in simple words|in simpler words|in other words|(?:that is |that's |this is )?too (?:complicated|difficult|hard|complex))$/;
  const ASPECT = /^(?:what(?:'s| is| are) |what about |how about |(?:is|are) there )?(?:(?:the|its|their|an?|any|other|some|also|typical) )*(benefits?|advantages?|disadvantages?|drawbacks?|risks?|costs?|prices?|limits?|limitations?|alternatives?|requirements?|prerequisites?|steps|use cases?|pros and cons|purpose|parts|components)$/i;
  // "it" that stands for the topic, not "this text" or "it is raining"
  const PRO = /\b(?:it|they|them|this|that|these|those|one)\b(?!\s+(?:\w+\s+)?(?:text|sentence|code|error|question|word|model|e-?mail|mail|document|file|image|picture|ticket|invoice|app|table|of|more|day|time|way)\b)/i;
  // "value" stands for the setting that the chat is about
  const fill = (s, c) => { if (!/\b(?:value|setting|number|level|size)\b/i.test(s) || !/^(?:which|what|is|and)\b/i.test(s)) return s; const t = topicOf(c); return t && !new RegExp(`\\b${esc(t)}\\b`, 'i').test(s) ? s.replace(/\b(?:value|setting|number|level)\b/i, low(t)).replace(/\bsize\b/i, `${low(t).replace(/ing$/, '')} size`) : s; };
  const given = ({ t0, c, opt }) => {
    // the text, the code or the table that the last answer has asked for
    if (/^(?:Sure\. (?:Paste|Send me) the text|I do not see any code yet|I do not see an error message yet|I don't have .{3,80} so I can't summarize it|I see only your text here)/.test(c.now) && words(t0) > 5 && !/^(?:what|how|why|who|when|where|can|could|please|write|create|give|tell|explain)\b[^\n]*\??$/i.test(t0)) return real(`${c.last.replace(/\s*[.:!?]*$/, ':')}\n\n${t0}`, opt);
    return /^I do not know your tables/.test(c.now) && /^[\w ]*\b\w+\s*\([^)]{3,}\)/.test(t0) && t0.length < 300 ? real(`${c.last.replace(/\s*[.:!?]*$/, '')} for the table ${t0.replace(/^(?:the )?table\s+/i, '')}`, opt) : '';
  };
  const same = ({ t0, c, opt }) => { const n = t0.length < 4000 && swap(c.q, t0); return n ? (F.poemMore && F.poemMore(n, c.said)) || real(n, opt) : ''; };
  // good questions after the steps of a how-to, found by its title
  const AFTER = [
    [/CAP project/i, ['Write a CDS entity for a leave request', 'How do I test a CAP service?', 'How do I deploy a CAP app?']], [/orchestration/i, ['How do I test an orchestration?', 'How do I set up grounding?', 'How do I call a model of SAP AI Core from JavaScript?']], [/deploy(?:ment)?\b.*(?:model|generative)|deployment/i, ['How do I test a deployment?', 'How do I build an orchestration?', 'How do I call a model of SAP AI Core from Python?']],
    [/destination/i, ['How do I test a destination?', 'Which authentication should I choose for a destination?']], [/resource group/i, ['How do I deploy a model?', 'How do I set up grounding?']], [/ground|documents/i, ['How do I improve the answers of grounding?', 'How do I build an orchestration?']], [/service key/i, ['How do I get a token for SAP AI Core?', 'How do I call a model of SAP AI Core from Python?']],
    [/subaccount/i, ['How do I assign an entitlement?', 'How do I add a user to a subaccount?']], [/entitlement/i, ['How do I create a service instance?']], [/instance/i, ['How do I create a service key?']], [/agent/i, ['How do I test an agent?', 'How do I write instructions for an agent?']], [/skill/i, ['How do I test a Joule skill?', 'How do I create a Joule agent?']], [/integration flow/i, ['How do I test an integration flow?']], [/Start with SAP BTP/i, ['What is a subaccount?', 'How do I create a service key?', 'How do I deploy a model?']], [/Cloud Foundry/i, ['How do I test an app in Cloud Foundry?', 'How do I see the logs of my app?']],
  ];
  const RULES = [
    // about the chat itself
    ({ q, c }) => {
      const m = /^what (?:was|were) my (first|last|previous) (?:question|message|prompt|request)s?$|^what did i (?:just )?(?:ask|say|write)(?: you)?(?: (first|before|at the beginning))?$/.exec(q); if (m) { const first = /first|beginning/.test(`${m[1]} ${m[2]}`); return `Your ${first ? 'first' : 'last'} message in this chat was:\n\n> ${(first ? c.asked[0] : c.last).replace(/\n/g, '\n> ')}`; }
      if (/^(?:repeat|say) (?:it|that|this|your (?:last )?answer)(?: (?:again|please|once more))?$|^(?:pardon|come again|what did you say)$/.test(q)) return c.now;
      return /^(?:summari[sz]e|sum up|give me a summary of) (?:our|this|the) (?:whole |complete )?(?:chat|conversation|discussion|talk)$|^what (?:did|have) we (?:talk(?:ed)?|discuss(?:ed)?|speak|spoken|chat(?:ted)?)(?: about)?(?: so far)?$/.test(q) ? `In this chat you asked:\n${list(c.asked.map(s => s.replace(/\s+/g, ' ').slice(0, 140)))}\n\nMy last answer in one sentence: ${F.oneSentence(plain(c.now))}` : ''; },
    // a query or code: "Only the open ones", "In JavaScript please"
    ({ p, c, opt }) => { const at = F.followCode && c.said.slice(-3).reverse().find(a => /```/.test(a) && !/^(?:Line \d+ is|It shows):/.test(a)); return at && (/```/.test(c.now) || /^(?:\*\*In short:\*\*|The practice model translates|My rules cannot translate|This query uses functions|I do not see how to put|I see the code, but|I cannot run code|I do not see a mistake|How to run it|The (?:query|code) |Line \d+ is|My rules wrote it|It (?:is short already|shows:|is a view already)|`\w+` is now|This is a CDS model|The model has `|I see the model, but)/.test(c.now)) ? F.followCode(p, at, c.h.map(content).join('\n'), () => !!real(p, opt)) : ''; },
    same,
    // continue
    ({ q, t0, c, opt }) => {
      if (!/^(?:continue|go on|carry on|keep going|go ahead|and then|next|after (?:that|this|it)|afterwards|what(?:'s| is) next|what (?:do|should|can) (?:i|we) do (?:next|after (?:that|this)|afterwards)|what (?:comes|happens) (?:next|after (?:that|this)|afterwards)|(?:and )?then what|what|the next steps?|what are the next steps)$/.test(q) || (q === 'what' && !/^(?:and )?then\b/i.test(t0))) return ''; const full = c.last ? ask(c.last, opt) : ''; const cut = c.now.replace(/\s*(?:\.\.\.|…)$/, ''); if (full.length > cut.length + 3 && full.startsWith(cut)) return full.slice(cut.length).trimStart();
      if (STEPS.test(c.a) && /^## /.test(c.a)) { const title = titleOf(c.a); const l = ((AFTER.find(([re]) => re.test(title)) || [])[1] || []).filter(x => real(x, opt)); return `That was the last step. Now try whether it works, first with something small. If you get a message that you do not understand, copy it here.${l.length ? `\n\nYou can go on with:\n${quoted(l)}` : ''}`; }
      return taskOf(c) && STEPS.test(c.a) ? 'That was the last step. Now try whether it works, first with something small. If you get a message that you do not understand, copy it here.' : `My last answer was complete.\n\n${more(c, opt)}`; },
    // the last answer with a change, in another form, in simpler words
    x => (/```/.test(x.c.a) || words(x.c.a) < 4 ? '' : edit(x.p, x.c.a) || form(x) || (SIMPLER.test(x.q) || LOST.test(x.q) ? simple(x.c, x.opt) : '')),
    // one more joke or poem
    ({ q, c }) => { if (!/^(?:tell me |give me |write |show me |i want )?(?:another(?: (?:one|joke|poem))?|one more(?: (?:joke|poem))?|again|more|more jokes)$/.test(q)) return ''; if (jokeIn(c.a)) { const j = F.JOKES.find(x => !c.said.some(a => a.includes(x[0]))); return j ? j[0] : 'I know only a handful of jokes, and you have heard them all.'; } return (F.poemMore && F.poemMore(c.q, c.said)) || ''; },
    // entries of a list: "More about number 3", "I like the second one", "More", "Sort them"
    ({ q, c, opt }) => {
      const l = listOf(c); if (!l.length) return ''; let m;
      if ((m = /^(?:(tell me|give me|say|explain|describe|show(?: me)?|expand(?: on)?|elaborate on|what about|what is|what does|what happens in)\s+|(i (?:like|take|want|choose|prefer)|let's take|let us take|take)\s+)?(?:(?:some |a (?:bit|little) )?more (?:about|on|of)\s+|about\s+)?(?:the\s+)?(?:(number|no\.?|point|idea|option|item|nr\.?|step)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)|(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)(?: (?:one|point|idea|option|item|step|name))?)(?: (?:in more detail|please|more|mean))?$/.exec(q))) {
        const n = m[5] ? NTH[m[5]] : +m[4] || F.toN(m[4]); const x = m[2] && entry(c, n); return x ? `Good choice: **${nameIn(x)}**.\n\nI can go on with it: write a slogan, a short description, a message to your team, or a list of what to do first.` : item(c, n, opt, /step/.test(m[3] || '')); }
      if ((m = /^(?:give me |show me |tell me |i need |another |and )?(?:(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a few|some) (?:more|others?)|more|others?|another(?: one)?|one more|more of them|other ideas|more (?:ideas|tips|examples|names|suggestions|options))(?: (?:ideas?|tips|examples?|names?|suggestions?|options?|questions?|ones?))?$/.exec(q.replace(/^((?:give me |show me |tell me |i need )?)(?:another|other) (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\b/, '$1$2 more'))) && l.length > 2 && !topicOf(c)) return again(c, opt, m[1] ? +m[1] || F.toN(m[1]) || 5 : /^(?:another|one more)/.test(q) ? 1 : 5);
      return /^(?:sort|order|arrange)(?: (?:it|them|this|these|those|the list))?(?: (?:alphabetically|by (?:name|alphabet)|from a to z))?$/.test(q) ? [...l].sort((a, b) => a.replace(/\*/g, '').localeCompare(b.replace(/\*/g, ''))).map((x, i) => `${i + 1}. ${x}`).join('\n') : ''; },
    // where to begin
    ({ q, c, opt }) => { if (!/^(?:where|how|with what) (?:do|should|can|would|must|shall) (?:i|we) (?:start|begin)(?: (?:best|first|now|with it))?$|^(?:what|which) (?:is|should be|would be) the first step$|^what (?:do|should) (?:i|we) do first$/.test(q)) return ''; const l = listOf(c); if (STEPS.test(c.a) && !rowsOf(c.a).length && l.length > 1 && taskOf(c)) return `Begin with step 1:\n\n> ${l[0]}\n\nWhen that is done, go on with step 2: ${l[1]}`; const t = topicOf(c); return t ? real(`How do I start with ${low(t)}?`, opt) || real(`How do I use ${low(t)}?`, opt) : ''; },
    // models: "Which one is cheaper?", "We have very long documents"
    ({ t0, q, c }) => {
      const l = F.modelPick ? modelsOf(c) : []; const own = l.length ? F.modelsIn(t0) : []; if (l.length + own.length < 2 || l.length < 1 || words(q) > 14 || /\b(?:write|create|script|query|code|e-?mail|function|program|table|summary)\b/.test(q)) return ''; const x = /^(?:and|what about|how about)\s+(?:for\s+)?(.+?)[?.!]*$/i.exec(t0);
      if (own.length === 1) return x && words(x[1]) < 6 && !F.modelsIn(c.last).length && (F.modelCrit(c.last).length || /^(?:which|what)\b/i.test(c.last)) && !l.some(m => m.id === own[0].id) ? F.modelPick([...l, ...own], c.last) : ''; if (own.length) return '';
      const asks = /^(?:which|what about|how about|is|are|does|do|we|i|our|my|it|the|they|for|because|price|cost|costs|speed)\b/.test(q) || /\b(?:both|they|them|the two)\b/.test(q) || !!x; return asks && !/^(?:what|which) (?:is|are) (?:an?|the)\b/.test(q) && (F.modelCrit(q).length || /^(?:which|what)\b/.test(q)) ? F.modelPick(l, q) : ''; },
    // which one, and the reasons that the person names
    ({ q, c }) => (/^(?:which|is|are|what)\b/.test(q) && words(q) < 9 ? rowFor(c, q) : ''),
    ({ q, c }) => (/^(?:which|what)(?: one)? (?:would|do|should|shall|can) (?:you|i|we) (?:start|begin|go)(?: with)?(?: first)?$|^which one$|^(?:which|what)(?: (?:one|of (?:them|these|those|the two)))?(?: (?:is|are|would be|do|should|would))?(?: (?:you|i|we))? ?(?:the )?(?:best|better|cheapest|cheaper|easiest|easier|fastest|faster|recommend(?:ed)?|suggest|prefer|take|choose|use|most important)(?: (?:one|for me|for us))?$|^(?:what|which)(?: one)? (?:do|would) you (?:recommend|suggest|take|choose|prefer)$|^(?:your )?recommendation$/.test(q) ? choose(c) : ''),
    ({ t0, c }) => pick(c, t0),
    ({ q, c }) => { const m = pairIn(c) && /^(?:which|what)(?: one)?(?: of (?:them|the two|these))?(?: (?:do|does|should|would|can|is|are))?(?: (?:i|we|you|it))?(?: (?:need|take|use|choose|pick|recommend|suggest|better|best|right|good))? ((?:for|if|when|with)\s.{3,80})$/.exec(q); return m ? pick(c, m[1]) || choose(c) : ''; },
    // "And what is the difference?": the last two topics of the chat
    ({ q, c, opt }) => {
      if (!/^(?:what(?:'s| is| are)|explain|show me|tell me) the (?:main |exact )?differences?(?: between (?:them|the two|both|these|these two|those|those two))?(?: exactly)?$|^(?:how|where) (?:do|are) (?:they|these|those|the two) (?:differ|different)$|^what is different$/.test(q)) return ''; if (pairIn(c)) return choose(c);
      const l = []; for (const s of [...c.asked].reverse().slice(0, 8)) { const t = nameOf(String(F.topicOf(s.replace(LEAD, '')) || (words(s) < 6 ? s.replace(LEAD, '').replace(/^(?:what about|how about)\s+/i, '').replace(/[\s?.!]+$/, '') : '')).replace(/^(?:an?|the)\s+/i, '')); if (t && !l.some(x => low(x) === low(t))) l.unshift(t); if (l.length === 2) break; }
      return l.length === 2 ? real(`${l[0]} or ${l[1]}?`, opt) || real(`What is the difference between ${l[0]} and ${l[1]}?`, opt) : ''; },
    // more, an example, doubt, reasons, trouble, yes and no
    ({ q, c, opt }) => (/^(?:(?:tell|give|show) me |i (?:want|need|would like) (?:to know )?|i'd like (?:to know )?)?(?:some |a (?:bit|little) |any )?more(?: (?:details?|information|info|facts|about (?:it|this|that)|on (?:it|this|that)))?$|^(?:elaborate|expand)(?: on (?:it|this|that))?$|^(?:explain (?:it|this|that) )?in (?:more|greater) detail$|^(?:further |more )?details$|^what else(?: (?:should|do) i (?:need to )?know(?: about (?:it|this|that))?)?$|^(?:anything|something) else$|^is that all$/.test(q) ? more(c, opt) : ''),
    ({ q, c, opt }) => (/^(?:(?:give|show|tell)(?: me)? |do you have |make |write |i need )?(?:an? |another |some |one )?(?:(?:concrete|real|practical|simple|short|small|good|second) )?examples?(?: (?:of|for) (?:it|this|that))?$|^(?:for example|such as|like what)$/.test(q) ? example(c, opt) : ''),
    ({ q, c }) => (/^(?:are you (?:really )?(?:sure|certain)(?: about (?:it|this|that))?|is (?:it|that|this) (?:really )?(?:true|right|correct)|really|i (?:don't|do not) (?:believe|think so)(?: (?:it|you|that))?|that(?:'s| is) (?:wrong|not (?:right|true|correct))|(?:what is|what's|where is) (?:your|the) source|source|how do you know(?: (?:that|this))?|who says (?:that|so))$/.test(q) ? (/```/.test(c.now) ? 'My rules wrote it, and I have not run it. Try it with a small example first, and look at the result. A real model cannot run code by itself either, unless it has a tool for it.' : sure(c)) : ''),
    ({ q, c }) => (/^why(?: (?:is|was) (?:that|this|it)(?: so)?| so| not)?$/.test(q) && !/```/.test(c.now) ? why(c) : ''),
    ({ q, c }) => (/^(?:it|this|that) (?:does not|doesn't|did not|didn't|is not|isn't|still does not|still doesn't) (?:work(?:ing)?|help|run)(?: (?:for me|yet|either))?$|^(?:not working|still not working|it (?:fails|failed|crashes))$|^i (?:get|got|have|see) (?:an? |this |some )?(?:errors?(?: message)?|exception|problem)$|^(?:there is|there's) an? (?:error|problem)$|^i (?:can't|cannot|can not|don't|do not) (?:find|see) (?:it|this|that|the (?:button|menu|page|field|option|service|app|plan))(?: anywhere| (?:there|here)| in the (?:list|menu|marketplace|cockpit|table|drop-?down|launchpad))?$|^(?:it|this|that|the (?:button|menu|page|field|option|service|app|plan|entry)) (?:does not|doesn't|is not|isn't) (?:appear|show(?: up)?|shown|visible|there|displayed|listed|available|offered)(?: (?:there|here|yet|anywhere)| in the [a-z -]{3,30})?$/.test(q) ? trouble(q, c) : ''),
    ({ q, t0, c, opt }) => {
      if (/^(?:no|nope|no,? thanks?|no,? thank you|not now|not really|never ?mind|nothing)$/i.test(t0.replace(/[\s.!]+$/, ''))) return 'All right. Write to me when you need something else.'; if (!/^(?:yes|yeah|yep|sure|of course|please do|do it|gladly|y)(?:[\s,]+(?:please|do it|sure|go ahead|i do|i would|that would be (?:great|nice|good)))*$/.test(q)) return '';
      if (/Do you want an example/.test(c.now)) return example(c, opt); const o = /(?:You can go on with|I can say more to these questions):\n- "(.+?)"/.exec(c.now); if (o) return ask(o[1], opt); return /\?\s*$/.test(c.now) ? 'Good. Then tell me a little more in one sentence: for whom is it, and what should come out?' : 'Good. What should I do next? For example "Tell me more", "Give me an example" or "Make it shorter".'; },
    // the same question for something else: "And Claude 4.6 Sonnet?", "And in Python?", "What about a quota?"
    ({ p, t0, c, opt }) => {
      const m = /^(?:and|what about|how about|and what about|and how about|same for|the same for|and for)\s+(?:for\s+)?(.{2,60}?)[?.!]*$/i.exec(t0.replace(/\s+please\b.*$/i, '')); if (!m || ASPECT.test(p)) return ''; const x = m[1].replace(/^(?:the same (?:for|with)\s+)/i, ''); if (QUESTION.test(x) || PRO.test(x)) return ''; if (/^(?:and|what about|how about)\s+for\s/i.test(t0) && /\bfor\s+.{2,60}$/i.test(c.q.replace(/[\s?.!]+$/, '')) && !/\n/.test(c.q)) { const r = real(`${fill(c.q.replace(/[\s?.!]+$/, '').replace(/\bfor\s+.{2,60}$/i, `for ${x}`), c)}?`, opt); if (r) return r; } if (/\b(?:or|vs\.?|versus)\b/i.test(x)) return real(`${x}?`, opt);
      const old = c.q.replace(/[\s?.!]+$/, ''); const PL = /\b(?:python|java ?script|node(?:\.?js)?|java|abap|sql|cds|typescript)\b/i; const task = taskOf(c); let n = '';
      if (F.modelsIn && F.modelsIn(x).length && F.modelsIn(old).length) n = old.replace(/\b(?:gpt|claude|gemini|mistral|nova|sonar|command|titan|sap[- ]rpt|rpt|llama|qwen|o\d)[\w .-]*?\d[\w.-]*(?:\s+(?:mini|nano|pro|flash|lite|haiku|sonnet|opus|large|small|medium|micro|premier|luna))*/i, x);
      else if (/^(?:in|with|for|from|on|via|through|at|without)\s/i.test(x)) n = PL.test(x) && PL.test(old) ? old.replace(PL, (PL.exec(x) || [''])[0]) : task ? `How do I ${task} ${x}` : `${old} ${x}`;
      else if (/^(?:what|who) (?:is|are|was|were)\b/i.test(old) && F.topicOf(old)) n = `What is ${x}`; else if (QUESTION.test(old)) { const t = topicOf(c); if (t && new RegExp(esc(t), 'i').test(old)) n = old.replace(new RegExp(`(?:\\b(?:an?|the)\\s+)?${esc(t)}`, 'i'), x); }
      if (!n && /^(?:and|what about|how about)\s+for\s/i.test(t0) && QUESTION.test(old)) n = `${old} for ${x}`; if (n) n = fill(n, c); if (!n) return ''; const r = ask(`${n}?`, opt); return !WEAK.test(r) || /^I have no reliable/.test(r) ? r : ''; },
    // "Which value should I use for a chatbot?", "Which authentication should I choose?"
    ({ p, c, opt }) => { const n = fill(p, c); if (n !== p) { const r = real(`${n}?`, opt); if (r) return r; } const m = /^(?:which|what) ((?:[\w-]+ ){0,2}[\w-]+) (?:should|do|can|must|would) (?:i|we|you) (?:choose|use|take|select|pick|need|enter|set)$/i.exec(p); if (!m || /^(?:one|of|model|value|else)\b/i.test(m[1])) return ''; const th = thingOf(c) || topicOf(c); return th ? real(`Which ${m[1]} should I choose for ${th}?`, opt) : ''; },
    // how long, where, with what: questions about the steps before
    ({ q, c, opt }) => {
      const task = taskOf(c); const a = [...c.said].reverse().find(s => STEPS.test(s)); if (!task || !a) return ''; let m;
      if (/^how long (?:does|will|would) (?:it|this|that) take$/.test(q)) { const r = real(`How long does it take to ${task}?`, opt); return r && !/^## /.test(r) ? r : 'The steps themselves take a few minutes. What can take longer runs in the background, such as a new instance or a deployment. Its status shows when it is ready.'; }
      if (/^where (?:do|can) (?:i|we) (?:find|see) (?:it|this|that|them)$|^where (?:is|are) (?:it|this|that|they|these)$/.test(q)) { const l = itemsOf(a); const i = l.findIndex(s => /\*\*[^*]+\*\*/.test(s)); return i < 0 ? '' : `In step ${i + 1}: ${l[i]}`; }
      if ((m = /^(?:can|could|how (?:can|do)) (?:i|we|you) (?:also )?(?:do|use|make) (?:it|this|that) (.{3,60})$/.exec(q))) return real(`How do I ${task} ${m[1]}?`, opt);
      return /^why (?:do|should|must|would) (?:i|we) (?:do|need) (?:it|this|that)$/.test(q) ? real(`Why should I ${task}?`, opt) : ''; },
    // "it" stands for the topic: "When should I use it?", "How many can I have?", "Is it better than X?", "What about the costs?"
    ({ p, q, c, opt }) => {
      const of = ASPECT.exec(p.replace(/\s+(?:of|for) (?:both(?: of them)?|the two|them|these(?: two)?|each(?: of them)?)$/i, '')); const two = pairIn(c); if (of && two) return both(two, of[1]); const t = topicOf(c) || thingOf(c).replace(/^(?:an?|the|my|our)\s+/i, ''); if (!t) return '';
      const it = /^(?:how|what|when|where|why|who|which|is|are|can|could|does|do|should|will|must|may)\b/i.test(p) && words(p) < 13 && PRO.test(p) && !/\b(?:rain|snow|weather|o'clock|late|cold|hot|warm outside)\b/i.test(p); if (!of && !it && !/^how many (?:can|do|may) (?:i|we) (?:have|create|use|need)$|^what (?:else )?(?:can|could|should) (?:i|we) (?:use|take)$/.test(q)) return '';
      const T = low(t); const single = /^[^\s]+(?:\s[^\s]+)?$/.test(T) && /[^s]$/.test(T) && !/\b(?:grounding|temperature|masking|filtering|tuning|engineering|caching|streaming|joule|btp|cap|ai core|cloud|kyma|git|python|sql|orchestration|evaluation)\b/i.test(T); const A = single ? `${/^[aeiou]/i.test(T) ? 'an' : 'a'} ${T}` : T; const many = T.replace(/([^s])$/, '$1s'); let n, m;
      if (/^(?:do|does|would|should|must) (?:i|we) (?:really )?(?:need|use|have to have) (?:it|one|this|that|them)$/.test(q)) { const r = real(`${p.replace(PRO, x => (/^one$/i.test(x) ? A : T))}?`, opt); if (r && !/^## /.test(r)) return r; const w = F.side ? bodyOf(F.side(t, 'when')) : ''; if (w) return /^- /.test(w) ? `It makes sense in these cases:\n\n${w}` : w; }
      if (/^what (?:else )?(?:can|could|should) (?:i|we) (?:use|take)$/.test(q)) n = `What can I use instead of ${T}`; else if (of) n = `What are the ${of[1].toLowerCase().replace(/([^s])$/, '$1s')} of ${T}`; else if (/^how many /.test(q)) n = p.replace(/^(how many)/i, `$1 ${many}`);
      else if ((m = /^(?:is|are) (?:it|this|that|they|these|those) (?:really )?(?:better|cheaper|faster|worse|easier|more \w+) than (.+)$/i.exec(p)) || (m = /^(?:what(?:'s| is) the difference (?:to|from|between (?:it|this|that) and)|how is (?:it|this|that) different (?:from|to|than)|how does (?:it|this|that) (?:differ|compare) (?:from|to|with)) (.+)$/i.exec(p))) n = `What is the difference between ${T} and ${m[1]}`;
      else n = p.replace(/\b(set|turn|switch|start|try|look|roll|shut|clean|back|build) (?:it|this|that|them|one) (up|on|off|out|down)\b/i, `$1 $2 ${T}`).replace(PRO, x => (/^one$/i.test(x) ? A : T));
      return n === p ? '' : real(`${n}?`, opt) || (!nameOf(t) ? '' : `I know what **${cap(t)}** ${manyOf(t) ? 'are' : 'is'}, but I have no facts for this question, and I would rather say so than guess.\n\n${offer(t, opt, `${cap(n)}?`, c)}`); },
    // "Write a mail to my manager about the result"
    ({ p, c, sys, opt }) => mailOn(p, c) || (/^(?:write|draft|create|compose)\s.{3,60}\babout the (?:results?|answer|outcome|decision)$/i.test(p) && words(plain(c.a)) > 5 ? F.textTask(p.replace(/the \w+$/i, 'it'), sys, c.upTo, Object.assign({}, opt, { history: c.upTo })) || '' : ''),
    // "Write a slogan for it": the entry that was chosen, the subject of the text, the topic, or the text itself
    ({ p, c, opt }) => {
      const m = /^(?:write|create|make|draft|give me|suggest|find|show me|generate)\s+(.{3,60}?)\s+(?:for|about|of|on|with) (?:it|this|that|them)$/i.exec(p); if (!m || /\b(?:summary|e-?mail|mail|letter|translation|title|headline)\b/i.test(m[1])) return '';
      // a post about a job advertisement or another long text takes that text as its material
      if (/\b(?:post|tweet|message|update|announcement)\b/i.test(m[1]) && TASK.test(c.q) && words(plain(c.a)) > 40 && !/(?:^|\s)#\p{L}\S*\s*$/u.test(c.a)) { const r = real(`${p.replace(/(?:for|about|of|on|with) (?:it|this|that|them)$/i, 'about this text')}:\n\n${c.a}`, opt); if (r) return r; }
      const own = c.said.slice(-4).reverse().map(a => (/^(?:Good choice|That was): \*\*(.+?)\*\*/.exec(a) || [])[1]).find(Boolean); if (!own) { const s = subjectOf(c); const r = s && real(p.replace(/(?:it|this|that|them)$/i, s), opt); if (r) return r; const src = [...c.asked].reverse().map(cutOf).find(y => words(y.text) > 12); const text = src ? src.text : topicOf(c) || /```/.test(c.a) ? '' : plain(c.a); const r2 = words(text) > 12 ? real(`${p.replace(/(?:it|this|that|them)$/i, 'this text')}:\n\n${text}`, opt) : ''; if (r2) return r2; } const kind = own && (/\bnames? for (?:an? |my |our |the )?(.{3,40}?)[?.!]*$/i.exec(c.q) || [])[1]; const x = own ? `${kind ? `the ${kind} ` : ''}${own}` : topicOf(c); return x ? real(p.replace(/(?:it|this|that|them)$/i, x), opt) : ''; },
    // "And CAP or Express?": the question alone, without the word in front
    ({ p, t0, opt }) => (LEAD.test(t0) && words(p) > 2 ? real(/\?\s*$/.test(t0) ? `${p}?` : p, opt) : ''),
  ];

  F.followUp = (raw, opt = {}) => {
    const c = chatOf(opt.history); const sys = String(opt.system || ''); const t0 = String(raw || '').trim(); if (!c || !t0 || opt.follow || opt.grounded || F.scopeOf(sys)) return '';
    const p = t0.replace(LEAD, '').replace(/[\s,]*(?:\b(?:please|thanks|thank you|instead|then|now)\b)?[\s?.!]*$/i, '').replace(/\s+/g, ' '); const x = { t0, p, q: p.toLowerCase(), c, sys, opt };
    const first = given(x); if (first) return first; const also = /^(?:(?:the same )?(?:as|for) )?an? ((?:(?:short|long|funny|friendly|formal) )?(?:(?:linkedin|teams|slack|facebook) )?(?:message|post|tweet|e-?mail|mail|invitation|slogan|poem|headline|title)(?: (?:for|to|on) (?!it\b|this\b|that\b)[\w' ]{2,30})?)$/i.exec(p);
    if (also && LEAD.test(t0) && (TASK.test(c.q) || cutOf(c.q).text) && words(plain(c.a)) > 5) { x.p = `write a ${also[1]} about it`; x.q = x.p.toLowerCase(); x.t0 = `W${x.p.slice(1)}`; for (const rule of RULES) { const r = rule(x); if (r) return r; } return F.textTask(x.t0, sys, c.upTo, Object.assign({}, opt, { history: c.upTo })) || ''; } if (t0.length > 200 || /\n/.test(t0)) return same(x); if (!p) return '';
    for (const rule of RULES) { const r = rule(x); if (r) return r; }
    return '';
  };

  /* ---------- nothing fits: say what the chat was about ---------- */
  const PART = /^\s*(?:and|or|but|so|also|only|just|with|without|in|as|about|more|less|make (?:it|this|that)|add|remove|change|use|that|this|it|these|those|same|the same|again|instead|not|no|yes)\b|\b(?:it|this|that|them|those|these|one|ones)\s*[?.!]*\s*$/i;
  F.followLost = (raw, opt = {}) => {
    const c = chatOf(opt.history); const t0 = String(raw || '').trim(); if (!c || !c.a || opt.follow || opt.grounded || words(t0) > 9 || /\n/.test(t0) || !PART.test(t0) || F.scopeOf(String(opt.system || '')) || words(c.a) < 4) return ''; const t = topicOf(c); const s = F.oneSentence(plain(c.a)).slice(0, 110);
    return `I am not sure what you mean by "${t0.replace(/[?.!]+$/, '')}". My last answer was about ${t ? `**${cap(t)}**` : `this: "${s}${s.length > 109 ? ' …' : ''}"`}.\n\nWhat works here:\n${list(['a change: "shorter", "more formal", "as bullet points", "change X to Y"', t ? `a question about it: "${ASKS.when(nameFor(t, F.sideTopic && F.sideTopic(t)))}"` : 'a question: "Which one do you recommend?"', 'the complete sentence, as if there were no chat before it'])}`;
  };
  const reply = F.reply;
  F.reply = function (prompt, opt = {}) {
    const r = reply.call(F, prompt, opt); if (opt.follow || !(opt.history || []).length || !r || typeof r.text !== 'string' || !WEAK.test(r.text)) return r;
    const lost = F.followLost(prompt, opt); return lost ? Object.assign({}, r, { text: lost, responseTokens: Math.max(1, Math.round(lost.length / 4)) }) : r;
  };
})();
