/* What somebody said about themselves in a conversation. A program with a chat history is mostly tried out like this: "My name is Anna and I
   live in Berlin." … "Where do I live?" A model has no memory of its own, so the answer can only come from the messages that are sent along.
   - F.toldBy(messages): the statements of the person, each as { kind, what, value, text } with text in the second person ("You live in Berlin.")
   - F.recall(question, messages): the answer to a question about the person or about what was said before, '' for any other question
   - F.noted(text): the reply to a statement about oneself ("I like vanilla ice cream."), to a name and to a mood, '' for anything else
   Loads after fakellm-standalone.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM; const cap = s => String(s).replace(/^\s*./, c => c.toUpperCase()); const and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '');
  const textOf = m => (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(x => x.text || '').join(' ') : String(m.text || '')); const isUser = m => /^(?:user|human)$/i.test(m.role || '');

  /* ---------- "I" becomes "you" ---------- */
  const TURN = { i: 'you', me: 'you', my: 'your', mine: 'yours', myself: 'yourself', we: 'you', us: 'you', our: 'your', ours: 'yours', ourselves: 'yourselves', you: 'me', your: 'my' };
  const toYou = s => String(s).replace(/\b(?:i['’]m|im|i am)\b/gi, 'I are').replace(/\bi was\b/gi, 'I were').replace(/\bi['’]ve\b/gi, 'I have').replace(/\bi['’]d\b/gi, 'I would').replace(/\bi['’]ll\b/gi, 'I will').replace(/\b(?:i|me|my|mine|myself|we|us|our|ours|ourselves|you|your)\b/gi, w => TURN[w.toLowerCase()]);

  /* ---------- statements ---------- */
  // what follows "I am" and is no name
  const NONAME = new RegExp(`^(?:${['a|an|the|not|no|so|very|too|really|quite|just|now|still|also|already|always|never|only|here|there|in|on|at|from|of|for|with|by|to|out|up|off|back|home|about|between|under|over|and|or|but|if|one|sure|sorry|ready|new|old|young|tall|small|big|good|great|fine|well|ok|okay|happy|sad|tired|sick|ill|busy|free|bored|lost|stuck|confused|curious|interested|excited|hungry|thirsty|angry|afraid|scared|worried|glad|pleased|proud|done|finished|able|unable|aware|allowed|married|single|alone|late|early|right|wrong|german|french|spanish|indian|italian|english|american|british|chinese|japanese|dutch|austrian|swiss|polish|turkish|russian|european|asian|african|canadian|australian|brazilian|mexican|irish|scottish|swedish|danish|norwegian|finnish|greek|portuguese|korean|sap|abap|java|python|ceo|cto|cfo|head|lead|director|manager|developer|engineer|consultant|admin|administrator|student|teacher|user|customer|employee|supplier|partner', '\\w+ing|\\w+ed|\\d.*'].join('|')})$`, 'i');
  const JOBS = 'developer|engineer|consultant|teacher|manager|student|nurse|doctor|architect|analyst|designer|administrator|admin|scientist|writer|lawyer|driver|artist|cook|chef|accountant|buyer|clerk|assistant|intern|trainee|freelancer|founder|owner|specialist|expert|trainer|professor|researcher|programmer|tester|lead|head|director|musician|farmer|pilot|journalist|electrician|mechanic|carpenter|baker|gardener|pensioner|recruiter|controller|planner|salesperson|technician|librarian|translator|photographer|policeman|firefighter|dentist|pharmacist|psychologist|coach|working student';
  const HELLO = /^(?:(?:hi|hello|hey|good (?:morning|evening|afternoon|day)|greetings)(?: there| everyone| all| again| assistant)?|well|so|ok(?:ay)?|oh|by the way|btw|also|and|but|actually|fyi|note(?: that)?|remember(?: that)?|please remember(?: that)?|please note(?: that)?)\b[\s,!.:;-]*/i;
  // a name at the start of a text: "Priya from Pune" gives Priya. Small words such as "von" belong to it
  const nameAt = (t, free) => { const m = /^([\p{L}][\p{L}\d'’.-]*(?:\s+(?:(?:van|von|de|der|da|el|al|bin|di)\s+)?\p{Lu}[\p{L}'’.-]*){0,3})/u.exec(t); if (!m) return ''; const n = m[1].replace(/[.'’-]+$/, ''), w = n.split(/\s+/)[0]; if (free) return cap(n); return /^\p{Lu}/u.test(w) && !NONAME.test(w) ? n : ''; };
  const factsIn = (clause, greeted) => {
    const c = clause.trim().replace(/[.!\s]+$/, ''); const out = []; let m; const put = (kind, what, value, text) => out.push({ kind, what: String(what || '').toLowerCase().trim(), value: String(value).trim(), text: `${cap(text || toYou(c))}.` });
    const rest = re => { const x = re.exec(c); return x ? c.slice(x[0].length) : null; };
    let r = rest(/^(?:my (?:full |first |real |last )?name(?: is|['’]?s)|(?:please |you can |just )*call me|(?:i am|i['’]?m) called|people call me)\s+/i); let n = r !== null ? nameAt(r, true) : '';
    if (r === null && (r = rest(/^(?:i am|i['’]?m|this is|it['’]?s)\s+/i)) !== null) { n = nameAt(r); if (!n && greeted && /^[a-z]{2,20}$/.test(r) && !NONAME.test(r)) n = cap(r); }
    if (n) { put('name', 'name', n, `your name is ${n}`); const from = /^\s*,?\s+(?:and\s+)?(?:from|in|at)\s+(\p{Lu}[^,.;]*)/u.exec(c.slice(c.toLowerCase().indexOf(n.toLowerCase()) + n.length)); if (from) put('from', 'home', from[1], `you are from ${from[1]}`); return out; }
    if ((m = /^(?:i|we) (?:currently |now |still |both )?(?:live|am living|are living|stay|reside|moved) (?:in|to|near|at) (.+)$/i.exec(c)) || (m = /^(?:i am|i['’]?m) (?:based|located|staying|living) (?:in|at|near) (.+)$/i.exec(c))) put('live', 'home', m[1]);
    else if ((m = /^(?:i am|i['’]?m|i come|we come|we are) (?:originally )?from (.+)$/i.exec(c))) put('from', 'home', m[1]);
    else if ((m = /^(?:i am|i['’]?m|i (?:just )?turned) (\d{1,3})(?: years? old| years? of age)?$/i.exec(c))) put('age', 'age', m[1], `you are ${m[1]} years old`);
    else if ((m = /^i (?:currently |now )?(?:work|am working) (as .+)$/i.exec(c)) || (m = /^i (?:currently |now )?(?:work|am working) ((?:at|for|in|with) .+)$/i.exec(c))) put('job', 'job work profession occupation role', m[1]);
    else if ((m = new RegExp(`^(?:i am|i['’]?m) ((?:an?|the)\\s+(?:[\\w-]+\\s+){0,4}(?:${JOBS})\\b.*)$`, 'i').exec(c)) || (m = /^my (?:job|profession|occupation|role)(?: title)? is (.+)$/i.exec(c))) put('job', 'job work profession occupation role', m[1]);
    else if ((m = /^my fav(?:ou?rite)? (.+?) (?:is|are) (.+)$/i.exec(c))) put('fav', m[1], m[2], `your favourite ${m[1]} ${/\bare\b/i.test(c) ? 'are' : 'is'} ${toYou(m[2])}`);
    else if ((m = /^i (?:(?:really|also|just|absolutely|do|always|still) )*(like|love|enjoy|prefer|hate|dislike|don['’]t like|do not like) (.+)$/i.exec(c))) put('like', m[1].toLowerCase(), m[2]);
    else if ((m = /^my (.+?)['’]s? name is (.+)$/i.exec(c))) put('own', `${m[1]} name`, m[2], `your ${m[1]}'s name is ${m[2]}`);
    else if ((m = /^(?:my|our) (.+?) (?:is|are) (?:called|named) (.+)$/i.exec(c)) || (m = /^(?:i|we) (?:have|own) an? (.+?) (?:called|named) (.+)$/i.exec(c))) put('own', `${m[1]} name`, m[2], `your ${m[1]} is called ${m[2]}`);
    else if ((m = /^(?:my|our) (.+?) (?:is|are|was|were|has|have|had|starts?|ends?|costs?|begins?|lives?|works?|takes place|got) (.+)$/i.exec(c))) put('own', m[1], m[2]);
    else if (/^(?:i|we)\s+(?!(?:need|want|would|wish|have to|cannot|can['’]?t|can|could|should|must|get|got|see|think|hope|guess|tried|am trying)\b)[a-z]+\s+\S/i.test(c)) put('say', '', c);
    return out;
  };
  const CLAUSE = /(?:,\s*(?:and\s+|but\s+)?|\s+(?:and|but)\s+|;\s*)(?=(?:i|i['’]?m|my|we|our)\s)/i;
  F.toldBy = messages => (messages || []).filter(isUser).map(textOf).filter(t => t.length < 500 && !/```|^\s*["“]|:\s*["“\n]/.test(t)).flatMap(t => t.split(/(?<=[.!?])\s+|\n+/).filter(s => !/\?\s*$/.test(s)).flatMap(s => { let x = s.trim(), greeted = false; for (let i = 0; i < 3 && HELLO.test(x); i++) { greeted = greeted || /^(?:hi|hello|hey|good|greetings)/i.test(x); x = x.replace(HELLO, ''); } return x.split(CLAUSE).flatMap(c => factsIn(c, greeted)); }));

  /* ---------- questions about them ---------- */
  const SMALL = new Set('what which who whom whose where when how many much old long often is are was were do does did have has had i me my mine we our the a an of in on at to for from with by and or you your tell know remember again called name please it that this there about be been get got'.split(' '));
  const stem = w => w.toLowerCase().replace(/['’]s?$/, '').replace(/(?:ies)$/, 'y').replace(/(?:ing|ed|es|s|e)$/, '').slice(0, 7); const stems = s => (String(s).toLowerCase().match(/[\p{L}\d][\p{L}\d'’-]*/gu) || []).filter(w => !SMALL.has(w)).map(stem);
  const holds = (need, text) => { const h = stems(text); return need.length && need.every(w => h.includes(w)); };
  const PERSONAL = /^(?:(?:full|first|last|phone|telephone|mobile|house|home|postal|e-?mail|date of|place of|marital|shoe|passport|favou?rite)\s+)*(?:name|age|birthday|birth|number|address|e-?mail|job|profession|occupation|employer|hobby|hobbies|dog|cat|pets?|wife|husband|partner|sons?|daughters?|children|kids|sister|brother|mother|father|parents|friend|boss|size|height|weight|status|nationality|hometown|colou?r|food|dish|movie|film|book|song|music|animal|sport|team|city|country|season|drink|ice cream)(?:['’]s (?:name|age|birthday))?$/i;
  const NONE = "A model keeps no memory of its own: it only knows the messages that are sent along with a request.";
  F.recall = (question, messages) => {
    const raw = String(question || '').trim(); if (!raw || raw.length > 160 || /\n/.test(raw)) return ''; let q = raw.replace(/[?!.\s]+$/, ''); for (let i = 0; i < 3 && HELLO.test(q); i++) q = q.replace(HELLO, '');
    q = q.replace(/\s+(?:again|please|now|right now|by the way)$/i, '').replace(/^(?:(?:can|could|would) you (?:please )?|please |do you (?:still )?(?:know|remember) |tell me |remind me |i forgot[,:]? |say )+/i, '').replace(/\bwhats\b/gi, "what's").trim(); const l = q.toLowerCase(); const hist = messages || []; let m;
    // what was said just before
    const lastBot = hist.filter(x => !isUser(x) && !/^(?:system|developer|tool)$/i.test(x.role || '')).map(textOf).filter(t => t.trim()).pop();
    if (lastBot && /^what (?:did|have) you (?:just |last )?(?:say|said|answer(?:ed)?|write|written)(?: (?:to me|before|just now|last))?$|^what was (?:your|the) (?:last |previous )?(?:answer|reply|response|message)$/.test(l)) return lastBot.length < 240 && !/\n/.test(lastBot) ? `I said: "${lastBot.trim()}"` : `My last answer was:\n\n${lastBot.trim().split('\n').slice(0, 12).map(x => `> ${x}`).join('\n')}`;
    if (!/\b(?:i|me|my|mine|our|we)\b/.test(l)) return ''; const facts = F.toldBy(hist); const last = f => facts.filter(f).pop(); const bold = v => `**${v}**`; const past = hist.some(isUser);
    if (/^what (?:do|did) you (?:already )?(?:know|remember|learn) about me$|^what (?:have|did) i (?:told|tell) you(?: so far)?(?: about (?:me|myself))?$|^(?:summari[sz]e )?(?:everything )?(?:what )?you know about me$|^who am i$/.test(l)) {
      const seen = [...new Map(facts.map(f => [`${f.kind}${f.what}${f.kind === 'like' || f.kind === 'say' ? f.value : ''}`, f])).values()]; if (!seen.length) return `${past ? 'You have not told me anything about yourself in this conversation yet.' : 'Nothing yet: this is the first message that reached me.'} ${NONE}`;
      return seen.length === 1 ? (seen[0].kind === 'name' ? `Your name is ${bold(seen[0].value)}.` : seen[0].text) : `This is what you told me in this conversation:\n\n${seen.map(f => `- ${f.text}`).join('\n')}`; }
    if (/^(?:what(?:['’]?s| is| was)?\s+)?my (?:full |first |last )?name$|^what did i say my name (?:is|was)$|^what am i called$/.test(l)) { const f = last(x => x.kind === 'name'); return f ? `Your name is ${bold(f.value)}.` : ''; }
    if (!past) { const p = /^(?:what|when|where|who)(?:['’]?s| is| are| was)? (?:the name of )?my (.+)$/.exec(l); return p && PERSONAL.test(p[1]) && !/^(?:e-?mail|status|address|number|job|size)$/i.test(p[1]) ? `I don't know your ${p[1].replace(/^favorite/, 'favourite')}. If you told me earlier, that message was not part of the context history sent with this request.` : ''; }
    if (/^(?:why|how (?:do|can|could|should|would|must|did)|(?:what|which|where|when|who|how many) (?:[\w-]+ ){0,3}(?:should|can|could|must|may|would)|should|can|could|may|must|will|would)\b/.test(l)) return '';
    const say = f => (f ? f.text : ''); let f;
    if (/^(?:where|in (?:which|what) (?:city|country|town)|(?:which|what) (?:city|country|town)) do i live(?: in)?$|^what is my (?:home ?town|address|home)$/.test(l)) return (f = last(x => x.kind === 'live') || last(x => x.kind === 'from')) ? f.text.replace(f.value, bold(f.value)) : '';
    if (/^(?:where|(?:which|what) (?:city|country|town)) (?:am i|do i come) from$|^what is my (?:nationality|home country)$/.test(l)) return (f = last(x => x.kind === 'from') || last(x => x.kind === 'live')) ? f.text.replace(f.value, bold(f.value)) : '';
    if (/^how old am i$|^what(?: is|['’]?s) my age$/.test(l)) return (f = last(x => x.kind === 'age')) ? `You are ${bold(f.value)} years old.` : '';
    if (/^what(?: is|['’]?s) my (?:job|profession|occupation|role)(?: title)?$|^what do i do(?: for (?:a living|work))?$|^(?:where|who|for whom) do i work(?: for| at)?$|^what do i work as$/.test(l)) return say(last(x => x.kind === 'job'));
    if ((m = /^what (?:kind of (?:things|food|music) )?do i (like|love|enjoy|hate|dislike|prefer)(?: (?:most|best|to do))?$/.exec(l)) || /^what are my hobbies$/.test(l)) { const no = m && /hate|dislike/.test(m[1]); const L = facts.filter(x => x.kind === 'like' && /hate|dislike|n['’]t|not/.test(x.what) === !!no); return L.length ? `You ${no ? 'do not like' : m ? m[1] : 'like'} ${and(L.map(x => toYou(x.value)))}.` : ''; }
    if ((m = /^(?:do|did) i (?:really )?(like|love|enjoy|hate|prefer) (.+)$/.exec(l))) { f = facts.filter(x => x.kind === 'like' && holds(stems(m[2]), x.value)).pop(); if (!f) return ''; const no = /hate|dislike|n['’]t|not/.test(f.what), asksNo = m[1] === 'hate'; return `${no === asksNo ? 'Yes' : 'No'}. You said that you ${f.what} ${toYou(f.value)}.`; }
    if ((m = /^(?:(?:what|which|who)(?:['’]?s| is| are)? )?my fav(?:ou?rite)? (.+)$/.exec(l))) { const need = stems(m[1]); f = last(x => x.kind === 'fav' && holds(need, x.what)); if (f) return f.text.replace(toYou(f.value), bold(toYou(f.value))); f = facts.filter(x => x.kind === 'like' && !/hate|dislike|n['’]t|not/.test(x.what) && holds(need, x.value)).pop(); return f ? `You said that you ${f.what} ${bold(toYou(f.value))}.` : `You have not told me your favourite ${m[1]} yet. ${NONE}`; }
    if ((m = /^(?:what|when|where|who|which|how (?:old|much|many|long))(?:['’]?s| is| are| was| were| does| do)? (?:the name of )?(?:my|our) (.+?)(?: (?:called|named|cost|start|begin|end|live|work))?$/.exec(l))) {
      const named = /\bname\b|\bcalled\b/.test(l); const need = stems(m[1].replace(/['’]s name$/, '')); f = last(x => x.kind === 'own' && holds(need, x.what) && (!named || /\bname$/.test(x.what))) || last(x => x.kind === 'own' && holds(need, x.what)); if (f) return /\bname$/.test(f.what) ? f.text.replace(f.value, bold(f.value)) : f.text;
      if ((f = last(x => x.kind === 'say' && holds(need, x.value)))) return f.text; if (PERSONAL.test(m[1])) return `You have not told me ${toYou(`my ${m[1]}`)} yet. ${NONE}`; return ''; }
    // "Which languages do I speak?", "When was I born?", "How many children do I have?"
    if (/^(?:what|which|when|where|who|how (?:many|much|long|often|old|tall)|do|am|was|have)\b/.test(l)) { const need = stems(l); if (!need.length) return ''; const best = facts.filter(x => x.kind !== 'name').map(x => [stems(x.text).filter((w, i, a) => a.indexOf(w) === i && need.includes(w)).length, x]).sort((a, b) => b[0] - a[0])[0]; if (best && best[0] && best[0] >= need.length / 2) return best[1].text; }
    return '';
  };

  /* ---------- the reply to a statement ---------- */
  const MOODS = [[/^(?:happy|glad|great|excited|good|fine|well|proud|doing (?:well|great|fine|good)|in a good mood|over the moon)$/, 'That is good to hear! What can I do for you?'],
    [/^(?:tired|exhausted|stressed(?: out)?|overworked|sleepy|worn out)$/, 'That sounds like a long day. Take a short break first, it helps more than another coffee. After that: is there something that I can take off your list?'],
    [/^bored$/, 'Then let us do something about it. I can tell you a joke, start a story with you, or ask you a quiz question about SAP BTP. What would you like?'],
    [/^(?:sad|unhappy|down|lonely|depressed|heartbroken|not (?:ok|okay|well|good|fine|happy))$/, 'I am sorry to hear that. If you like, tell me what happened. I am only a practice model, though: when it weighs on you, please talk to somebody you trust, or to a doctor.'],
    [/^(?:angry|annoyed|frustrated|upset|disappointed|mad)$/, 'I understand. Tell me what went wrong, then we look for the next step together.'], [/^(?:sick|ill|not feeling well|feeling (?:sick|ill|unwell))$/, 'I am sorry to hear that. Get well soon! For questions about your health please ask a doctor.'],
    [/^(?:lost|confused|stuck|overwhelmed)$/, 'Then let us sort it out together. Tell me what you want to reach, what you did last and what happened. An error message helps, too.'], [/^(?:hungry|starving)$/, 'What do you have at home? Tell me two or three ingredients, and I suggest something. Or ask me for a recipe, for example for pancakes.'],
    [/^(?:nervous|worried|afraid|scared|anxious)$/, 'That is easy to understand. What is it about? Often it helps to write down the next small step, and I can help you with it.']];
  F.noted = text => {
    const raw = String(text || '').trim(); if (!raw || raw.length > 200 || /[?\n]|```/.test(raw)) return ''; let x = raw, hi = false; for (let i = 0; i < 3 && HELLO.test(x); i++) { hi = hi || /^(?:hi|hello|hey|good|greetings)/i.test(x); x = x.replace(HELLO, ''); }
    const mood = /^(?:i am|i['’]?m|i feel|i am feeling|i['’]m feeling|feeling)\s+(?:(?:so|very|really|quite|a bit|a little|just|pretty|totally|extremely)\s+)*(.+?)(?:\s+(?:today|right now|now|at the moment|this morning|this evening|tonight))?[.!\s]*$/i.exec(x); const f = mood && MOODS.find(([re]) => re.test(mood[1].toLowerCase())); if (f) return f[1];
    const facts = F.toldBy([{ role: 'user', content: raw }]); if (!facts.length) return ''; const name = facts.find(y => y.kind === 'name'); if (name) return `${hi ? 'Hello' : 'Nice to meet you,'} ${name.value.split(/\s+/)[0]}! How can I help you today?`;
    const ok = facts.filter(y => /^(?:live|from|age|job|like|fav)$/.test(y.kind) || (y.kind === 'own' && PERSONAL.test(y.what.replace(/ name$/, '')))); if (ok.length !== facts.length || x.split(/(?<=[.!])\s+/).length > facts.length) return '';
    return `Thank you for telling me: ${and(ok.map(y => y.text.replace(/\.$/, '').replace(/^Y/, 'y')))}. I know it as long as this message is sent along with your next ones.`;
  };
})();
