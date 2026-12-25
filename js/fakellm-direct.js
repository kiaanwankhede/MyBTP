/* Indirect questions: "Can you tell me what SAP AI Core is?", "I want to know if it is safe", "I don't understand how
   embeddings work", "Tell me which packages I need". All rules of the practice model know the direct question ("What is
   SAP AI Core?", "Is it safe?"), so the indirect one becomes the direct one before any rule is asked, also in the older
   messages of the chat. A prompt with a task in its system message stays as it is: there the text belongs to somebody else.
   Loads last, so its reply is the outermost one. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM;

  /* ---------- what stands in front of the question ---------- */
  const QUICK = '(?: please| again| quickly| briefly| in short| in a few words| exactly| maybe)*';
  const LEAD = new RegExp(`^(?:(?:hi|hello|hey|ok|okay|so|and|but|well|sorry|thanks|thank you|great|please|now|also|one (?:more |last )?(?:question|thing)|(?:(?:a )?(?:quick|another|next|last) |my )?question(?: is)?)[\\s,:.!-]+)*(?:${[
    `(?:can|could|would|will) you (?:please |kindly |maybe |perhaps |also |just |quickly |briefly )*(?:(?:tell|remind|show) me|explain(?: to)? me|let me know|explain)${QUICK}`,
    `(?:please |kindly |just |now |also |then )*(?:(?:tell|remind) me|explain(?: to)? me|let me know)${QUICK}`, '(?:please )?explain(?= why\\b)',
    '(?:please )?(?:can you |could you )?help me(?: to)? understand',
    'do you (?:happen to |also |maybe |perhaps )?(?:know|have (?:any |an )?idea)(?: maybe)?', 'any idea',
    "i(?: just| also| only| really)?(?: want| need|'d like| would like|'d love| would love) to (?:know|understand|find out|learn|ask(?: you)?|see|be sure)",
    "i(?:'m| am| was)(?: just| still| also)? (?:wondering|curious|not sure|unsure|trying to (?:find out|understand)|interested to know|asking myself)", 'i(?: just| often)? wonder',
    "i(?: still| really| just)? (?:do not|don't|dont|cannot|can't|did not|didn't)(?: really| quite| fully| yet| even)? (?:know|understand|get|see)(?: yet)?",
  ].join('|')})[\\s,:]+(?=(?:what|why|how|where|when|which|who|whose|if|whether)\\b)`, 'i');
  // "Check if it is correct" asks, "Check if the list is empty" is a wish for the program
  const CHECK = /^(?:please |can you |could you )*(?:check|verify|see|test|look)(?: for me)?[\s,:]+(?=(?:if|whether) (?:(?:it|this|that|everything|all of it|(?:the|this|that|my|your) (?:code|program|script|function|answer|result|query)) (?:is|are|works?|runs?|looks?) .{0,20}(?:correct|right|ok(?:ay)?|fine|wrong|safe|secure|valid|good|complete|well)\b|there (?:is|are) .{0,20}(?:mistakes?|errors?|bugs?|problems?|issues?)\b).{0,30}$)/i;
  // sentences about the person, not questions
  const FEELING = /^(?:what (?:to do|i (?:should|can) do)|why i\b(?! (?:need|get|have to|should|must|cannot|can't))|how i feel|who i am|if i can (?:go on|cope))(?: any ?more| now| next)?[.!?\s]*$/i;

  /* ---------- the words of the question ---------- */
  const BASE = 'cost work do mean need take have end start stop begin read speak support offer use run look come go get give make help happen exist differ hallucinate want know say show return print call contain hold belong depend last change fail crash answer cache store save write send learn create find see delete connect pay install update add remove protect set choose test train measure compare count calculate ask sort filter build handle repeat forget remember fit matter apply cover include require allow think feel live drink eat grow sleep fly weigh win lose open close lead follow keep bring carry produce generate translate summarize classify predict search charge expire reset limit stream embed split mask hide block check validate load import export deploy scale restart host serve listen respond reply react behave compile execute trigger schedule publish subscribe consume provide deliver arrive ship order buy sell cook boil freeze melt burn shine rain snow move rotate turn become stay stand sit teach play sing travel drive cross reach talk communicate integrate extend replace migrate convert transform map bind log sign trust recommend suggest prefer like wait throw raise stand differ render point refer'.split(' ');
  const third = b => (b === 'have' ? 'has' : /(?:s|x|z|ch|sh|o)$/.test(b) ? `${b}es` : /[^aeiou]y$/.test(b) ? `${b.slice(0, -1)}ies` : `${b}s`);
  const BACK = Object.assign(Object.create(null), Object.fromEntries(BASE.map(b => [third(b), b]))), PLAIN = new Set(BASE);
  const AUX = /^(?:is|are|was|were|am|can|could|will|would|shall|should|must|may|might|do|does|did|isn't|aren't|wasn't|weren't|can't|couldn't|won't|wouldn't|shouldn't|don't|doesn't|didn't)$/i;
  const PERSON = /^(?:it|he|she|that|this|i|we|you|they|there|these|those|one|everybody|everyone|someone|somebody|anybody|anyone|people|something|everything|nothing|all)$/i, DET = /^(?:an?|the|my|your|our|his|her|their|its|this|that|these|those|all|each|every|some|any|no|two|three|both)$/i;
  const INSIDE = /^(?:an?|the|of|for|in|on|with|and|or|to|my|your|our|his|her|their|its|this|that|these|those|all|many|more|most|some|any|no|each|every|different|two|three|from|by|at|as|between|new|own|per|without|than|not|be|been|being)$/i;
  const ADVERB = /^(?:really|actually|exactly|usually|normally|always|often|still|also|even|just|only|already|currently|then|ever|never|both|internally|typically|automatically|sometimes|probably|finally|now)$/i;
  const DONE = /^(?:been|become|got|gone|done|made|taken|written|seen|\w+ed)$/i;
  const bare = w => w.replace(/^["'`(]+|["'`),;]+$/g, '');

  // where is the verb of "a call of a model costs"? Gives its place and the way to ask with it
  const verbOf = l => {
    const at = i => bare(l[i] || ''), is = i => { const t = at(i); if (AUX.test(t) || /^(?:has|have|had)$/i.test(t) && DONE.test(at(ADVERB.test(at(i + 1)) ? i + 2 : i + 1))) return { i, aux: true }; const low = t.toLowerCase(); return BACK[low] ? { i, base: BACK[low], ask: 'does' } : null; };
    if (PERSON.test(at(0))) {
      let i = 1; while (ADVERB.test(at(i))) i++; const v = is(i), many = /^(?:i|we|you|they|these|those|people)$/i.test(at(0)); if (v) return v; if (PLAIN.has(at(i).toLowerCase()) && many) return { i, base: at(i), ask: 'do' }; if (!DET.test(at(0))) return null;
    }
    // a clause inside of the subject has a verb of its own: "a user who is not logged in can …"
    let inner = false;
    for (let i = 1; i < l.length; i++) {
      if (/^(?:who|that|which|whose)$/i.test(at(i))) { inner = true; continue; } if (INSIDE.test(at(i - 1)) && !AUX.test(at(i))) continue;
      const v = is(i); if (v && !inner) return v; if (v) inner = false;
    }
    for (let i = 1; i < l.length; i++) if (PLAIN.has(at(i).toLowerCase()) && !INSIDE.test(at(i - 1)) && (/[^s]s$/i.test(at(i - 1)) || /^and$/i.test(at(i - 2)))) return { i, base: at(i), ask: 'do' };
    // "why cats purr", "how yeast rises": two words, the second must be the verb
    if (l.length === 2 && /^[a-z]{3,}$/i.test(at(1))) return /[^s]s$/i.test(at(0)) ? { i: 1, base: at(1), ask: 'do' } : /[^s]s$/.test(at(1)) ? { i: 1, base: at(1).slice(0, -1), ask: 'does' } : null;
    return null;
  };
  const LAST = /\b(?:for|about|of|like|with|to|from|in|on|at|by)$/i;
  // the subject behind "which packages", "how many days"
  const begins = (w, i) => PERSON.test(bare(w)) || DET.test(bare(w)) || /^`/.test(w) || (i > 0 && /^[A-Z]/.test(w));

  const invert = (head, l) => {
    const v = verbOf(l); if (!v) return ''; const s = l.slice(0, v.i).filter((w, i) => !(v.i > 1 && i === v.i - 1 && ADVERB.test(bare(w)))).join(' '), rest = l.slice(v.i + 1).join(' ');
    // "what the function does": the verb itself is "do"
    if (v.aux && /^(?:does|do)$/i.test(l[v.i]) && !rest) return `${head} ${l[v.i]} ${s} do`;
    return [head, v.aux ? l[v.i] : v.ask, s, v.aux ? '' : v.base.toLowerCase(), rest].filter(Boolean).join(' ');
  };

  const one = t0 => {
    const t = t0.trim().replace(/\b(it|that|there|this|he|she|what|where|how|who|which)['’]s\b/gi, '$1 is').replace(/\b(they|we|you)['’]re\b/gi, '$1 are').replace(/\bI['’]m\b/g, 'I am').replace(/\bcannot\b/gi, "can't").replace(/\s+/g, ' ').replace(/,? or not$/i, '');
    let m = /^(?:if|whether)(?: or not)? (.+)$/i.exec(t); if (m) return invert('', m[1].split(' '));
    // "how to deploy a model", "which model to use"
    if ((m = /^(how|where) to (?!is\b|the\b)(.+)$/i.exec(t))) return `${m[1]} do I ${m[2]}`; if ((m = /^((?:what|when|who|which)(?: [\w-]+){0,3}?) to (?!is\b|the\b)(.+)$/i.exec(t))) return `${m[1]} should I ${m[2]}`;
    const l = t.split(' '); let n = 1; if (/^how$/i.test(l[0]) && /^(?:much|many|long|often|old|big|large|small|fast|slow|far|good|well|safe|secure|expensive|cheap|high|low|deep|hard|difficult|easy|exactly|strong|heavy|tall|late|soon|reliable|accurate|important|useful)$/i.test(l[1] || '')) n = 2;
    if (/^(?:exactly|else)$/i.test(l[n] || '')) n++;
    const next = bare(l[n] || ''), verb = AUX.test(next) || !!BACK[next.toLowerCase()] || /^(?:has|have|had)$/i.test(next); if (!l[n]) return '';
    // "what happens when it stops", "who can create a deployment", "what is SAP BTP": the question is direct already
    if (verb || /^who$/i.test(l[0]) && !begins(l[1], 1)) return t;
    // "what SAP AI Core is": a name behind "what" is the subject
    if (/^what$/i.test(l[0]) && /^[A-Z]/.test(next)) return invert(l[0], l.slice(1));
    // "which packages I need", "how many days February has", "what kind of files it reads"
    if (/^(?:which|whose|what)$/i.test(l[0]) || /^(?:much|many)$/i.test(l[1] || '')) {
      let k = n; while (k < l.length && !begins(l[k], k - n + (/^(?:which|whose)$/i.test(l[0]) || n > 1 ? 1 : 0)) && !AUX.test(bare(l[k])) && !(k > n && BACK[bare(l[k]).toLowerCase()])) k++;
      if (k > n && k < l.length) {
        if (AUX.test(bare(l[k])) || BACK[bare(l[k]).toLowerCase()]) {
          // "what temperature is", "what embeddings are used for", but "what temperature is best"
          if (/^what$/i.test(l[0]) && (k === l.length - 1 || LAST.test(t))) return invert(l[0], l.slice(1)); return t;
        }
        const x = invert(l.slice(0, k).join(' '), l.slice(k)); if (x) return x;
      }
    }
    return invert(l.slice(0, n).join(' '), l.slice(n));
  };

  /* ---------- rare ways to ask a usual question ---------- */
  // is it one of the words that the practice model can explain? "I don't get embeddings", but not "I don't get an answer"
  const known = x => !/^(?:the|this|that|these|those|my|your|our|it|its|any|some|no)\b/i.test(x) && x.split(' ').length < 6 && !!(F.termOf(x.replace(/^an? /i, '')) || F.kb(x));
  const what = x => `What ${/(?:[^s]s|\band\b.*)$/i.test(x) && !/^(?:an?|sap)\b|(?:ss|us|is|ics|aas|as)$|^[A-Z0-9]+S$/i.test(x) ? 'are' : 'is'} ${x}?`, X = '(.+?)';
  const RARE = [
    [`what exactly (?:is|are) ${X}`, x => what(x), true], [`(?:what|how) (?:is|are) ${X} (?:actually|exactly|really|basically|in general)`, (x, s) => s.replace(/ (?:actually|exactly|really|basically|in general)$/i, '?'), true], [`what'?s ${X}`, x => what(x)], [`(?:what is|what's) meant by ${X}|what do you mean by ${X}`, x => what(x)],
    [`(?:i need|give me|i want|i would like|i'd like|i am looking for|i'm looking for|can i (?:get|have)|do you have) (?:some |more |any |a bit of |the )?(?:information|infos?|details|facts) (?:about|on) ${X}`, x => what(x)], [`i(?:'ve| have) (?:never|not) heard (?:of|about) ${X}`, x => what(x)], [`(?:sorry,? )?i (?:still )?(?:do not|don't|dont|cannot|can't)(?: really| fully| quite)? (?:understand|get|know) ${X}`, x => what(x)], [`help me(?: to)? understand ${X}`, x => what(x)], [`what (?:does|do) (sap .+?) mean`, x => what(x)],
    [`what problems? (?:does|do) ${X} solve`, x => `Why do I need ${x}?`], [`what do i need ${X} for`, x => `Why do I need ${x}?`], [`what is the (?:purpose|point) of ${X}`, x => `Why do I need ${x}?`], [`why would i need ${X}`, x => `Why do I need ${x}?`], [`what (?:does|do) ${X} do for (?:me|us)`, x => `Why do I need ${x}?`],
    [`(?:what is|what's|give me|tell me|do you have|show me) (?:an?|some) (?:typical |good |common |real )?(?:use cases?) (?:for|of) ${X}`, x => `What are typical use cases of ${x}?`],
    [`(?:what is|what's|what would be) the (?:best|right|cheapest|fastest|strongest) (?:ai |language |embedding )?(?:model|llm) for ${X}`, (x, s) => `Which model is ${/cheapest|fastest|strongest/i.exec(s) || 'best'} for ${x}?`, true], [`(?:can you |could you |please )*(?:recommend|suggest)(?: me)? (?:an? |the best |the right |some )?(?:ai |language |embedding )?(?:models?|llms?) for ${X}`, x => `Which model is best for ${x}?`, true],
    [`(?:(?:can|could) you )?(?:please )?(?:tell|give|show) me (?:some|a few|the main|the|typical) (?:(?:advantages|benefits|pros|disadvantages|drawbacks|cons|limits|risks|features|alternatives|use cases)) (?:of|for|to) ${X}`, (x, s) => `What are the ${/advantages|benefits|pros|disadvantages|drawbacks|cons|limits|risks|features|alternatives|use cases/i.exec(s)[0]} of ${x}?`],
    [`how (?:does|can|do|would) (?:one|someone|somebody|people|a developer) ${X}`, (x, s) => (F.termOf(s) ? '' : `How do I ${x}?`), true], [`what (?:do|must|should) i (?:have to |need to )?do (?:in order )?to ${X}`, x => `How do I ${x}?`, true],
  ].map(([re, f, any]) => [new RegExp(`^(?:so |and |ok |but )*(?:${re})$`, 'i'), f, any]);
  const usual = s0 => { const s = s0.trim().replace(/[‘’]/g, "'").replace(/[\s?.!]+$/, ''); if (s.length > 120 || /[`"\n]/.test(s)) return ''; for (const [re, f, any] of RARE) { const m = re.exec(s), x = m && (m[1] || m[2] || '').trim(); if (x && (any ? !/^(?:it|this|that|they)\b/i.test(x) : known(x))) return f(x, s); } return ''; };

  // "My colleague talked about Kyma. What is it?"
  const STORY = /^(?:i|we|my [\w ]+?|our [\w ]+?|somebody|someone|people|everybody|they|there is|there are)\b[^.!?]* (?:about|of|called|named|uses?|used|mentioned|with|have|has|is|on) ([^.!?,]{2,40})[.!]\s+((?:what|how|why|where|when|do|can|is)\b[^.!?]*\b(?:it|that|this)\b[^.!?]*)[?.!]*$/i;
  const told = line => { const m = STORY.exec(line.trim()); return m && known(m[1].trim()) && m[2].split(' ').length < 9 ? `${m[2][0].toUpperCase()}${m[2].slice(1).replace(/\b(?:it|that|this)\b/i, m[1].trim())}?` : ''; };

  // one line without a second sentence -> the direct question, or ''
  const direct = line => { const q = asked(line) || told(line); return usual(q || line) || q; };
  // other words for a question that the rules do not know: "How is a model deployed?" -> "How do I deploy a model?"
  const VERBED = { made: 'make', built: 'build', sent: 'send', written: 'write', read: 'read', found: 'find', set: 'set', chosen: 'choose', taught: 'teach', shown: 'show', bound: 'bind', kept: 'keep', given: 'give', hidden: 'hide', begun: 'begin' };
  const others = q => {
    const m = /^how (?:is|are|can|could|should|must) (.+?) (?:be )?((?:\w+ed)|made|built|sent|written|read|found|set|chosen|taught|shown|bound|kept|given|hidden)\b(.*?)[?.!\s]*$/i.exec(q.trim()); if (!m) return []; const w = m[2].toLowerCase(), b = VERBED[w] || [w.slice(0, -2), w.slice(0, -1), w.slice(0, -3)].find(x => PLAIN.has(x)) || w.slice(0, -2); return [`How do I ${b} ${m[1]}${m[3]}?`];
  };
  const asked = line => {
    const s = line.trim().replace(/[‘’]/g, "'"); if (s.length > 260 || /[.?!]\s+\S/.test(s.replace(/\b(?:e\.g|i\.e|vs|etc)\./gi, 'x').replace(/^(?:hi|hello|hey|thanks|thank you|ok|okay|great|sorry)\b[^.!?]{0,20}[.!]\s+/i, ''))) return '';
    const m = LEAD.exec(s) || CHECK.exec(s); if (!m) return ''; const rest = s.slice(m[0].length).replace(/(?:[\s,]+(?:please|thanks|thank you))?[\s?.!:]*$/i, ''); if (!rest || FEELING.test(rest) || /:\s*\S.{20}/.test(rest)) return '';
    // two questions in one: "what it is and how it works"
    const parts = rest.split(/,? and (?=(?:what|why|how|where|when|which|who|if|whether)\b)/i).map(one); if (parts.some(x => !x)) return ''; const q = parts.map((x, i) => (i ? x.replace(/^[A-Z](?=[a-z]+ )/, c => c.toLowerCase()) : x)).join(' and ');
    return `${q[0].toUpperCase()}${q.slice(1)}?`;
  };
  F.direct = raw => {
    const s = String(raw || ''), at = s.search(/\n|```/); if (at < 0) return direct(s);
    // a question above a program or a text
    const q = at > 0 ? direct(s.slice(0, at)) : ''; return q ? `${q}${s.slice(at)}` : '';
  };

  /* ---------- in front of all rules ---------- */
  const ROLE = /^\s*(?:you are|you're|act as|be) (?:an? )?(?:[\w-]+ ){0,5}(?:assistant|expert|helper|chatbot|bot|consultant|developer|teacher|tutor|coach|colleague)\b[^.\n]{0,60}[.!]?\s*$/i;
  // questions about the chat itself need the words of the person
  const SELF = /\b(?:did i|i (?:asked|said|wrote|told)|my (?:first|last|previous|earlier|question|message)|(?:first|last|previous|earlier) (?:question|message)|(?:this|our|the) (?:chat|conversation)|so far)\b/i;
  // the older messages of the person in the same form, so that "And Cloud Foundry?" finds its question
  const textOf = m => (m && typeof m.content === 'string' ? m.content : '');
  const turned = l => {
    if (!Array.isArray(l)) return l;
    // a choice from a list ("The first one") stands for its question
    const n = l.map((m, i) => { const d = m && m.role === 'user' && typeof m.content === 'string' ? (i && F.pickedFrom(textOf(l[i - 1]), m.content)) || F.direct(m.content) : ''; return d ? Object.assign({}, m, { content: d }) : m; });
    return F.withoutRemarks(n);
  };
  const reply = F.reply;
  F.reply = function (prompt, opt = {}) {
    const raw = String(prompt || ''), sys = String((opt && opt.system) || '');
    if (!opt || opt.grounded || (sys.trim() && !ROLE.test(sys))) return reply.call(this, prompt, opt);
    // a small remark in the middle of a chat holds no task, but a request can stand behind it (js/fakellm-remarks.js)
    const chat = (opt.history || []).length > 0 && !(opt.files || []).length, o = SELF.test(raw) ? opt : Object.assign({}, opt, { history: turned(opt.history), older: turned(opt.older) }), small = late => { const text = chat ? F.remark(raw, o, late) : ''; return text ? { text, promptTokens: Math.max(8, Math.round((raw.length + sys.length) / 4)), responseTokens: Math.max(1, Math.round(text.length / 4)) } : null; };
    const pick = chat ? F.pickedFrom(textOf(opt.history[opt.history.length - 1]), raw) : ''; const remark = pick ? null : small(false); if (remark) return remark; const rest = pick || (chat ? F.afterRemark(raw) : '');
    const q = F.direct(rest || raw) || rest;
    let r = reply.call(this, q || prompt, o);
    if (r && raw.length < 160 && F.weakAnswer(r.text)) for (const x of others(q || raw)) { const y = reply.call(this, x, o); if (y && y.text && !F.weakAnswer(y.text)) { r = y; break; } }
    const own = r && F.weakAnswer(r.text) ? small(true) : null; if (own) r = own;
    // a message about a pasted program that no rule understands: say so, and name what works (js/fakellm-code-values.js)
    else { const stuck = r && chat ? F.programStuck(rest || raw, o.history, r.text) : ''; if (stuck) r = Object.assign({}, r, { text: stuck, responseTokens: Math.max(1, Math.round(stuck.length / 4)) }); }
    // the screen counts the words that the person has typed
    if (q && r && r.promptTokens) r.promptTokens = Math.max(8, r.promptTokens + Math.round((raw.length - q.length) / 4));
    return r;
  };
})();
