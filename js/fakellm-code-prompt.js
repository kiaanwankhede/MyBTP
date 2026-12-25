/* The practice model: how the model of a program shall answer. "Make it answer in German", "Give the model a role",
   "The answers are too long" and "Add a system message" put a system message into the program that a person has
   pasted, for the usual clients (OpenAI, Claude, LangChain, agents, SAP's SDKs). "Change the question to …" says
   where the question comes from when it does not stand in the program. Asked before the rules that change a program. */
(() => {
  const F = FakeLLM, X = F.programKit, G = F.changeKit, M = F.moreKit, P = F.partsKit, N = F.nofitKit;
  const { tick, cap, close, pieces } = F.codeKit, { esc, fence } = X, { addPy, reply } = G;
  const change = F.programChange;

  /* ---------- reading the wish ---------- */
  const LANG = '(?:german|english|french|spanish|hindi|italian|japanese|portuguese|dutch|polish|marathi|tamil|telugu|gujarati|bengali|kannada|malayalam|punjabi|urdu|chinese|korean|russian|turkish|arabic|swedish|danish|norwegian|finnish|czech|greek|hungarian|romanian|ukrainian|vietnamese|thai|latin)';
  const MODEL = '(?:ai |language |chat )?(?:model|llm|ai|assistant|bot|chatbot|agent)';
  const WHO = `(?:it|the ${MODEL}|(?:my|this|our) ${MODEL}|(?:the|this|my) (?:program|script|code|app|chat|service)|(?:gpt|claude|gemini|mistral)[\\w.-]*)`;
  const OF = `(?: (?:of|from) (?:the|my|this) ${MODEL})?`;
  const TEXTS = `(?:(?:the|its|all|my) )?(?:answers|replies|responses|(?:answer|reply|response|output) (?:of|from) (?:the|my|this) ${MODEL})${OF}`;
  const TEXT = `(?:(?:the|its|all|my|each|every) )?(?:answers?|replies|reply|responses?|output)${OF}`;
  const PART = '(?:system[ _-]?(?:message|prompt|instruction|text|role|rule)s?|persona|personality|role|instructions?(?: (?:for|to) the (?:model|llm|assistant|bot|agent))?)';
  const LEAD = /^(?:(?:please|now|also|then|so|and|but|can (?:you|i|we)|could (?:you|i|we)|would you|i(?: want|'d like| would like) to|let me|how (?:do|can|could|would|should) (?:i|we|you)|is it possible to|where (?:do|can|should|must) i|what (?:do i have|must i|do i need|should i) (?:to )?change (?:so that|to)) )+/i;
  const HERE = /\s+(?:in|for|to|into) (?:it|this|that|(?:the|this|my) (?:program|code|script|function|app|example))$/i;
  const rx = s => new RegExp(`^${s}$`, 'i');

  // how an answer shall sound: [words, sentence for the system message, true = also for "Make it …" alone]
  const MUCH = '(?:much |a bit |a little |even |very |really )?';
  const TONE = [
    ['shorter|short|briefer|brief|more concise|concise|less wordy|less verbose|less long|not (?:so|too|that) long', 'Answer in at most two sentences.'],
    ['longer|more detailed|detailed|more thorough|more complete|less short', 'Answer in detail and give an example.'],
    ['simpler|simple|easier|easier to understand|easy to understand|less technical|less complicated|more understandable|clearer', 'Explain things in simple words, without technical terms.'],
    ['more polite|politer|polite|friendlier|more friendly|friendly|nicer|kinder|kind|warmer|more helpful|less rude', 'Be polite and friendly.', true],
    ['more formal|formal|less casual', 'Answer in a formal tone.', true],
    ['more professional|professional|more serious|serious', 'Answer in a professional tone.'],
    ['less formal|informal|more casual|casual|more relaxed|more personal|more human|less stiff', 'Answer in a relaxed, personal tone.', true],
    ['funnier|funny|more fun|more humou?rous', 'Answer with a little humour.', true],
    ['more precise|precise|more exact|more accurate|more reliable|more honest|less vague|more specific', 'Answer precisely. When you do not know something, say so.'],
  ].map(([w, t, alone]) => ({ re: rx(`${MUCH}(?:${w})`), t, alone }));
  const TOO = [['long|wordy|verbose|detailed', 0], ['short|brief', 1], ['technical|complicated|complex|difficult|hard to understand', 2], ['rude|unfriendly|impolite|cold', 3], ['casual|informal|funny', 4], ['formal|stiff|boring', 6], ['vague|general|imprecise', 8]].map(([w, i]) => [rx(w), TONE[i].t]);
  const toneOf = (w, alone) => (TONE.find(x => x.re.test(w.trim()) && (!alone || x.alone)) || {}).t || '';

  const PERSON = '(?:assistant|expert|teacher|tutor|coach|consultant|helper|pirate|poet|lawyer|doctor|nurse|translator|trainer|chef|cook|advis[eo]r|recruiter|reviewer|critic|engineer|developer|programmer|architect|scientist|robot|child|grandmother|comedian|journalist|editor|clerk|sales(?:man|person)|seller|manager|professor|specialist|analyst|guide|buddy|friend|mentor|colleague|king|queen|knight|butler|wizard|librarian|person|human|(?:support|service|call centre|help ?desk) agent|chatbot|bot)';
  const isPerson = t => rx(`(?:(?:a|an|the|my|our|your) )?(?:[\\w&/-]+ ){0,5}?${PERSON}s?(?: (?:for|of|at|in|who|that|with|from|on|named|called) .+)?`).test(t);
  const full = t => { const s = cap(t.trim()); return /[.!?…"]$/.test(s) ? s : `${s}.`; };
  // what is said about the model is said to it in the system message: "when it is not sure" → "when you are not sure"
  const toYou = t => [[/\b(?:it|the (?:model|assistant|bot|chatbot|agent)) (?:is|was)\b|\bit's\b/gi, 'you are'], [/\b(?:it|the (?:model|assistant|bot|chatbot|agent)) (?:does not|doesn't)\b/gi, 'you do not'], [/\b(?:it|the (?:model|assistant|bot|chatbot|agent)) (?:cannot|can't|can not)\b/gi, 'you cannot'], [/\b(?:it|the (?:model|assistant|bot|chatbot|agent)) has\b/gi, 'you have'],
    [/\b(?:it|the (?:model|assistant|bot|chatbot|agent)) (know|see|find|need|want|think|understand|get|make|give|answer)s\b/gi, 'you $1'], [/\bitself\b/gi, 'yourself'], [/\bits\b/gi, 'your']].reduce((s, [a, b]) => s.replace(a, b), t);
  const role = t0 => {
    const t = toYou(t0.trim()).replace(/[.!]+$/, ''); if (!isPerson(t)) return /^(?:our|my|the|a|an)\s/i.test(t) && t.split(' ').length < 9 ? `You are ${/^(?:a|an)\s/i.test(t) ? t : `an assistant for ${t}`}.` : '';
    return `You are ${/^(?:a|an|the|my|our|your)\s/i.test(t) ? t : `${/^(?:[aeio]|sap\b|hr\b|it\b|ai\b|abap)/i.test(t) ? 'an' : 'a'} ${t}`}.`;
  };
  const DEFAULT = 'You are a helpful assistant. Answer briefly and in simple words.', SOMEONE = 'You are an expert for SAP BTP. Explain things in simple words.';

  // words that speak of a file, a place or the person's own data belong to other wishes
  const FILE = /\b(?:files?|csv|excel|\w+\.(?:txt|csv|json|md|py|js)|e-?mail|teams|slack|database|sap hana|screen|console|log|terminal|pdfs?)\b/i;
  const OWN = /\b(?:my|our) (?:own )?(?:documents?|data|table|website|orders|notes|handbook|tickets|products|customers|policies)\b/i;
  const HOWTO = new RegExp([
    '\\bin (?:a |an |the |at most |no more than |only |about |exactly |full |very |more |bullet |numbered )*(?:\\d+|one|two|three|four|five|a few|few|simple|short|easy|plain|formal|informal|friendly|polite|clear|your|its|rhymes?|verse|poems?|json|markdown|html|bullets?|points|key ?words|lists?|tables?|capitals?|capital letters|emojis?|slang|detail|full|steps|\\w+ (?:words?|sentences?|style|tone|language|way|voice|points|steps))\\b',
    '\\bwith (?:at most|no more than|only|just|exactly|one|two|three|a|an|yes|your|its|the|examples?|sources?|emojis?|humou?r|bullet|\\d+|short|simple)\\b', '\\blike \\w+', '\\bas (?:a|an|if|though|short|brief|json|simple|bullet)\\b',
    '\\b(?:short(?:er|ly)?|brief(?:ly)?|longer|polite(?:ly)?|friendly|formal(?:ly)?|informal(?:ly)?|precise(?:ly)?|exact(?:ly)?|concise(?:ly)?|simpl(?:y|e|er)|detailed|carefully|honestly|rudely|clearly|kindly|slowly|sarcastically|politely)\\b', '\\bonly\\b', '\\byes or no\\b', '\\bquestions? (?:about|on|from|regarding)\\b', '\\babout\\b', "\\bi (?:do not|don't|dont) know\\b", '\\b(?:hello|sorry|please|thank you)\\b', '\\bstep by step\\b',
  ].join('|'), 'i');
  const SAY = /^(?:answer|reply|respond|speak|talk|say|explain|write|sound|communicate|describe)$/, ACT = /^(?:act|behave|pose|work|serve|pretend|function|play)$/;
  const BARELY = /^(?:(?:only|just) (?:the |a |one )?(?:answer|number|name|category|label|word|result|text|translation|code|sql|query)(?: itself)?$|yes or no|one (?:word|sentence)|at most|a short|short)\b/i;
  // other verbs with the words that must follow: "use emojis" is about the answer, "use orders.csv" is not
  const OTHERS = {
    use: /^(?:only |no |more |fewer |some |very )*(?:emojis?|simple|short|easy|plain|formal|informal|friendly|polite|bullets?|markdown|technical|jargon|foreign|slang|examples?|humou?r|the (?:informal|formal|polite)|first names?|(?:\w+ ){0,2}(?:words?|language|tone|terms|sentences))\b/i,
    give: /^(?:me |us |the user |only |just |always )*(?:short|brief|long|longer|shorter|detailed|precise|honest|an? (?:short|brief|long|detailed|example|reason|source|hint)|examples?|reasons?|its|the (?:source|reason|answer)|sources?|one (?:word|sentence)|yes or no|advice|legal|medical|answers? (?:in|with|as|only|about))\b/i,
    return: BARELY, output: BARELY,
    keep: /^(?:the |its |your |all )*(?:answers?|replies|responses?|sentences) .+/i, start: /\bwith\b/i, begin: /\bwith\b/i, end: /\bwith\b/i, finish: /\bwith\b/i, close: /\bwith\b/i,
    call: /^(?:me|us|the user|people|customers)\b/i, address: /^(?:me|us|the user|people|customers)\b/i, greet: /^(?:me|us|the user|people|customers|everybody)\b/i, think: /\b(?:step by step|first|before)\b/i, stay: /^(?:friendly|polite|calm|on (?:the )?topic|neutral|formal|short|in \w+)\b/i, stick: /^(?:to|with)\b/i,
    ask: /^(?:back|for details|questions? when|(?:a )?questions? back|when|if)\b/i, make: /^(?:things up|up |jokes|no mistakes)/i, add: /^(?:emojis?|sources?|(?:an?|the) (?:example|joke|greeting|disclaimer|source|warning|hint|smiley|short summary))\b/i, include: /^(?:emojis?|sources?|(?:an?|the) (?:example|joke|greeting|disclaimer|source|warning|hint|smiley|short summary))\b/i,
    name: /^(?:its|the) sources?\b/i, tell: /^(?:jokes?|a joke|the truth|(?:me|us|the user|people)? ?(?:when|if|that))\b/i, translate: /^(?:the answer|its answer|everything|all answers)\b/i, summari: /^(?:the answer|its answer|everything)\b/i,
  };
  const ANY = /^(?:mention|discuss|invent|lie|swear|apologi[sz]e|hallucinate|guess|rhyme|refuse|reveal|promise|cite|quote|recommend|offer|introduce|avoid|joke|flatter|repeat|be)$/;

  // "answer in German" → "Answer in German.", "never mention prices" → "Never mention prices.", '' when it says nothing about the answers
  const rule = c0 => {
    let c = String(c0).trim().replace(/^(?:that )?(?:it|you|the \w+) (?:should|must|shall|has to|needs to) /i, '').replace(/^(?:please|kindly|also|just|simply) /i, ''), how = '';
    const h = /^(always|never|not|only|no longer|do not|don't)\s+(?:to )?/i.exec(c); if (h) { how = h[1].toLowerCase(); c = c.slice(h[0].length); }
    const no = /^(?:not|no longer|do not|don't)$/.test(how); if (/^(?:always|only)$/.test(how)) c = c.replace(/^be able to /i, '');
    let m = /^([a-z]+)\s*(.*)$/i.exec(c); if (!m) return ''; const verb = m[1].toLowerCase(), rest = m[2].trim(); const says = SAY.test(verb);
    const said = t => { const s = t.trim(); return full(no ? `do not ${s}` : how ? `${how} ${s}` : s); };
    if (/\bjson\b/i.test(c)) return '';
    // the language
    m = new RegExp(`^(?:(?:me|us|the user|to me|everything|all questions|every question|questions|the questions?|translate(?:d)?|back) )*(only |always )?(?:back )?(?:in |into |to )?(${LANG})(?: language)?( only| instead)?(?:( (?:and|even|when|if|no matter|but|unless) .+))?$`, 'i').exec(rest);
    if (m && (says || /^(?:be|use|translate|give|return|output|communicate|chat|stay)$/.test(verb))) {
      const only = /only/i.test(`${m[1] || ''}${m[3] || ''}`) || how === 'only'; const l = cap(m[2].toLowerCase()); if (/^hindi$/i.test(l) && verb === 'use' && !/language/i.test(rest)) return `Answer in ${l}.`;
      return full(`${no ? 'do not answer' : how === 'never' ? 'never answer' : how === 'always' || /always/i.test(m[1] || '') ? 'always answer' : 'answer'}${only && !no ? ' only' : ''} in ${l}${toYou(m[4] || '')}`);
    }
    if (FILE.test(rest) || OWN.test(rest)) return '';
    if (verb === 'be') {
      if (/^(?:in|as|with|like) /i.test(rest)) return HOWTO.test(rest) ? said(`answer ${toYou(rest)}`) : ''; const tone = !how && toneOf(rest); if (tone) return tone;
      if (/^(?:a|an|the|my|our) /i.test(rest)) return isPerson(rest) ? (no || how === 'never' ? said(`act as ${rest}`) : role(rest)) : '';
      return /^(?:(?:very|more|less|always|really|a bit|a little|too|so|completely|100 ?%) )*(?:polite|friendly|formal|informal|short|brief|concise|precise|honest|funny|helpful|careful|kind|nice|strict|critical|neutral|objective|patient|positive|serious|professional|rude|sarcastic|enthusiastic|encouraging|empathetic|calm|factual|detailed|specific|clear|simple|long|technical|personal|ironic)\b(?:(?:, | and |, and )(?:\w+ ?){1,4})*$/i.test(rest) ? said(`be ${rest}`) : '';
    }
    if (ACT.test(verb)) { m = /^(?:as if (?:it|you) (?:were|was|is|are) |as |like |to be |the role of )(.+)$/i.exec(rest); return m ? (no || how === 'never' ? said(`act like ${m[1]}`) : role(m[1]) || said(`${verb} like ${m[1]}`)) : ''; }
    // "I do not know" is what the model shall say, word by word
    m = says && /^(?:with |that )?["'`]?i (?:do not|don't|dont) know["'`]?(.*)$/i.exec(rest); if (m) return full(`say "I do not know"${toYou(m[1]) || ' when you are not sure'}`);
    m = /^(?:not )?(?:make (?:things|answers|facts|something|stuff) up|make up (?:things|answers|facts|stuff)|invent\b.*|hallucinate|guess|lie)$/i.exec(c); if (m && (no || how === 'never')) return 'Do not make things up. When you do not know something, say so.';
    m = /^(?:only |just )?(?:to )?(?:questions?|something|anything) (?:about|on|regarding|concerning|that (?:have|has) to do with) (.+)$/i.exec(rest); if (says && m && (how === 'only' || /^(?:only|just)\b/i.test(rest))) return `Answer only questions about ${m[1].replace(/ only$/, '')}. When a question is about something else, say politely that you cannot help.`;
    m = says && /^(?:only |just )?(?:with |in )?(?:only |just )?(yes or no|(?:one|a single) word|(?:the|a) (?:number|name|result|category|label|date|answer))( only)?$/i.exec(rest); if (m && !no) return full(`answer only with ${m[1].toLowerCase()}`);
    if (verb === 'say' && /^(?:when|if|that|so)\b/i.test(rest)) return said(toYou(`say so ${rest.replace(/^so\s+/i, '')}`));
    if (says && /^(?:things |it |everything )?(?:like|as) (?:you would )?(?:to |for )?(?:a|an|my) (?:\w+ )?(?:child|kid|five[- ]year[- ]old|beginner|grandmother)$/i.test(rest) && verb === 'explain' && !how) return `Explain things so that ${/\b((?:a|an|my) (?:\w+ )?(?:child|kid|five[- ]year[- ]old|beginner|grandmother))$/i.exec(rest)[1]} understands them.`;
    if (says) return HOWTO.test(rest) || no || (how === 'never' && rest) ? said(toYou(/^(?:me|us) /i.test(rest) ? `${verb} ${rest.replace(/^(?:me|us) /i, '')}` : `${verb} ${rest}`)) : '';
    if (ANY.test(verb)) return rest || /^(?:rhyme|lie|swear|joke|hallucinate|guess|apologi[sz]e)$/.test(verb) ? said(toYou(`${verb} ${rest}`)) : '';
    m = /^(?:me|us) (?:as )?(.+)$/i.exec(rest); if (m && /^(?:call|address)$/.test(verb)) return said(`${verb} the user ${verb === 'address' ? 'as ' : ''}${m[1]}`);
    const o = OTHERS[/^summari[sz]e$/.test(verb) ? 'summari' : verb]; return o && o.test(rest) ? said(toYou(`${verb} ${rest.replace(/^(?:me|us) (?!when|if|that|by|with)/i, '')}`)) : '';
  };
  // "answers in German" → "answer in German": the verb after "so that it …"
  const plainVerb = v => (/^(?:is|are)$/i.test(v) ? 'be' : /^has$/i.test(v) ? 'have' : /^(?:does|goes)$/i.test(v) ? v.slice(0, -2) : /(?:ss|sh|ch|x|z)es$/i.test(v) ? v.slice(0, -2) : /[^aeiou]ies$/i.test(v) ? `${v.slice(0, -3)}y` : /s$/i.test(v) && !/ss$/i.test(v) ? v.slice(0, -1) : v);
  const ING = { making: 'make', using: 'use', giving: 'give', writing: 'write', lying: 'lie', guessing: 'guess', hallucinating: 'hallucinate', apologizing: 'apologize', apologising: 'apologise', refusing: 'refuse', promising: 'promise', quoting: 'quote', citing: 'cite', being: 'be', swearing: 'swear' };
  const fromIng = v => ING[v.toLowerCase()] || v.replace(/ing$/i, '');

  // the words behind "a system message …"
  const content = s => {
    const t = s.trim(); if (!t) return { bare: true }; let m = /(["'`])(.+)\1$/.exec(t); if (m && !/\bword\b/.test(t)) return { text: m[2], exact: true };
    if ((m = /^[:=]\s*(.+)$/.exec(t))) return { text: full(m[1]), exact: true };
    if ((m = new RegExp(`^(?:(?:that|which) (?:makes|lets|tells|asks|instructs|says)|so (?:that)?|to (?:make|let|tell|ask)|which makes|where)\\s+(?:to |that )?${WHO}\\s+(?:that it )?(?:should |must |shall |to |has to )?(.+)$`, 'i').exec(t))) { const w = m[1].split(' '); const r = rule(m[1]) || rule([plainVerb(w[0]), ...w.slice(1)].join(' ')); return r ? { text: r } : null; }
    if ((m = /^(?:(?:that|which) (?:says?|tells|reads|states|is)|saying|telling|with the (?:text|content|words?|rule|instruction)s?|like|such as)\s*:?\s*(?:to )?(.+)$/i.exec(t))) { const r = rule(m[1]); return /^how (?:to|it)\b/i.test(m[1]) ? { bare: true } : { text: r || full(m[1]), exact: !r }; }
    if ((m = /^to\s+(.+)$/i.exec(t))) { const r = rule(m[1]); return r ? { text: r } : null; }
    if ((m = /^(?:for|of|as|like)\s+(.+)$/i.exec(t))) { const r = role(m[1]); return r ? { text: r } : null; }
    return null;
  };

  // { text } = this sentence, { bare: 'message' | 'role' } = a system message without a word about its content, null = another wish
  const wish = q0 => {
    let q = String(q0).replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim(); if (!/["'`]\s*[.?!]*$/.test(q)) q = q.replace(/[\s.?!]+$/, ''); q = q.replace(/^why (?:don't|do not) you /i, '');
    const told = /^(?:the|its|all|my|those|these)\b/i.test(q); if (!told) q = q.replace(LEAD, ''); q = q.replace(HERE, '').replace(/ (?:please|now|then|instead)$/i, ''); let m; const text = t => (t ? { text: t } : null);
    if (F.sendWish(q0)) return null;
    // "Add a system message …", "Give the model a role", "The model needs a system message"
    m = rx(`(?:(?:add|use|give|set|include|write|put|insert|create|define|need|have|with|get|assign|pass|send|try)(?: ${WHO})?|${WHO} needs)(?: (?:a|an|the|another|one|some|its|my|own))*(?: (?!system\\b|user\\b)\\w+)? (${PART})((?: | ?[:=]).*)?`).exec(q);
    if (m) { const c = content(m[2] || ''); if (!c) return null; if (!c.bare) return c; return { bare: /^(?:role|persona)/i.test(m[1]) ? 'role' : 'message' }; }
    m = rx(`(?:change|set|replace|put|update|turn|make)\\s+(?:the |its |my |this )?${PART}\\s*(?:to|into|by|with|be|:|=)\\s*:?\\s*(.+)`).exec(q); if (m) { const c = /^(["'`])(.+)\1$/.exec(m[1]); return { text: c ? c[2] : full(m[1]), exact: true }; }
    m = rx(`(?:give|call|name)\\s+${WHO}\\s*(a name)?(?:the name |by the name )?\\s*(["'\`]?\\w[\\w -]{0,24}["'\`]?)?`).exec(q); if (m && (m[1] || (m[2] && (/^(?:call|name)\b/i.test(q) || /the name /i.test(q))) && !/\b(?:again|twice|function|every|once|with|in|from)\b/i.test(m[2] || ''))) return { text: `Your name is ${(m[2] || 'Ada').replace(/["'`]/g, '')}. Introduce yourself with this name.` };
    // how the model answers
    m = rx(`(?:make|let|have|get|force|tell|ask|instruct|teach|allow|cause|train|can|could|configure|change|adapt|adjust)\\s+${WHO}\\s+(?:so )?(?:that (?:it|the model) (?:should |must |shall )?)?(?:also )?(?:to )?(.+)`).exec(q);
    if (m) { const alone = /^\w+\s+(?:it|(?:the|this|my) (?:program|script|code|app|service|chat))\s/i.test(q); const w = m[1].split(' '); const t = (/^make\b/i.test(q) && toneOf(m[1], alone)) || (/^make\b/i.test(q) && /^(?:a|an|my|our) /i.test(m[1]) && isPerson(m[1]) && !/^(?:a|an) (?:\w+ )?(?:chat ?bot|bot|agent|assistant)$/i.test(m[1]) && role(m[1])) || rule(m[1]) || rule([plainVerb(w[0]), ...w.slice(1)].join(' ')); return text(t); }
    m = rx(`${WHO}\\s+(?:should|must|shall|has to|needs to|ought to|is supposed to|may|can|could)(?: also)?(n't| not)?\\s+(.+)`).exec(q); if (m) return text(rule(`${m[1] ? 'not ' : ''}${m[2]}`));
    m = rx(`${TEXT}\\s+(?:should|must|shall|have to|has to|need to|needs to)(?: also| always)? be\\s+(.+)`).exec(q); if (m) return text(toneOf(m[1]) || rule(`be ${m[1]}`));
    m = rx(`${TEXT}\\s+(?:is|are|look|looks|sound|sounds|seem|get)\\s+(?:always |often |much |far |way |a bit |a little )*too (.+)`).exec(q); if (m) { const t = TOO.find(([r]) => r.test(m[1])); return t ? { text: t[1] } : null; }
    if (rx(`${WHO}\\s+(?:talks|writes|says|answers|chats)\\s+(?:far |way )?too (?:much|long)`).test(q)) return { text: TONE[0].t };
    m = rx(`make\\s+${TEXTS}\\s+(.+)`).exec(q); if (m) return text(toneOf(m[1]) || (/^(?:in|as|with|like) /i.test(m[1]) && rule(`answer ${m[1]}`)));
    m = rx(`(?:i (?:want|need|would like|'d like|prefer)|get|receive|have)\\s+(?:only |always )?(?:the |its |all |my )?((?:[\\w-]+ ){0,2}?)(?:answers?|replies|responses?)${OF}(?:\\s+(?:to be\\s+)?(.+))?`).exec(q);
    if (m) { const a = m[1].trim(), b = (m[2] || '').trim(); const t = (a && toneOf(a)) || (a && rx(LANG).test(a) && rule(`answer in ${a}`)) || (b && (toneOf(b) || rule(`answer ${b}`))); return text(t); }
    m = rx(`(?:turn|change|transform|convert)\\s+${WHO}\\s+(?:in)?to\\s+(.+)`).exec(q); if (m) return isPerson(m[1]) && !/^(?:a|an) (?:\w+ )?(?:chat ?bot|bot|agent)$/i.test(m[1]) ? text(role(m[1])) : null;
    m = rx(`(?:add|give it|use|include|insert)\\s+(?:a|an|the|another|one more)\\s+(?:rule|instruction|sentence|hint)\\s*(?:(?:that|:|to|saying|which says)\\s*)+(.+)`).exec(q); if (m) return text(rule(m[1]) || (/["'`]/.test(m[1]) ? full(m[1].replace(/^["'`]|["'`]$/g, '')) : ''));
    m = rx(`(?:do not|don't|never)\\s+let\\s+${WHO}\\s+(.+)`).exec(q); if (m) return text(rule(`not ${m[1]}`));
    m = rx(`(?:stop|prevent|keep|forbid)\\s+${WHO}\\s+(?:from\\s+|to\\s+)?(\\w+)(.*)`).exec(q); if (m) return text(rule(`not ${/ing$/i.test(m[1]) ? fromIng(m[1]) : m[1]}${m[2]}`));
    return null;
  };

  /* ---------- the system message that a program has already ---------- */
  const STR = '"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\'', TRIPLE = '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'', LONG = `(?:${STR})(?:\\s*\\+\\s*(?:${STR}))*|\\(\\s*(?:(?:${STR})\\s*)+\\)`;
  const VALUE = `(${TRIPLE}|f?(?:${STR})|\`[^\`]*\`|[A-Za-z_][\\w.]*(?![\\w(\\[.]))`;
  const PLACES = [`["']?role["']?\\s*:\\s*["'](?:system|developer)["']\\s*,\\s*["']?content["']?\\s*:\\s*`, '\\bSystemMessage\\(\\s*(?:content\\s*=\\s*)?', `[(\\[]\\s*["'](?:system|developer)["']\\s*,\\s*`,
    `(?<![\\w.])["']?(?:system|system_prompt|systemPrompt|system_instruction|systemInstruction|instructions)["']?\\s*[=:]\\s*`, '\\bcreate_?(?:react_?)?agent\\((?:[^()]|\\([^()]*\\))*?\\bprompt\\s*[=:]\\s*'].map(s => new RegExp(s + VALUE, 'gi'));
  const jsCode = p => p.lang !== 'python', lineAt = (c, i) => c.slice(0, i).split('\n').length;
  const textsIn = v => [...v.matchAll(new RegExp(STR, 'g'))].map(m => m[0].slice(1, -1).replace(/\\(["'])/g, '$1')).join('');
  const valueOf = v => (/^("""|''')/.test(v) ? v.slice(3, -3) : /^\(|\+/.test(v) ? textsIn(v) : v.replace(/^f/, '').slice(1, -1).replace(/\\(["'])/g, '$1'));
  // where the text of a name stands: `SYSTEM = "…"`, or in the call of the class or function that gets it
  const defined = (name, p, at) => {
    const c = p.code, n = name.replace(/^(?:self|this)\./, ''); const m = new RegExp(`^[ \\t]*(?:(?:export )?(?:const|let|var) )?${esc(n)}\\s*=\\s*(${TRIPLE}|${LONG})`, 'm').exec(c);
    if (m) return { from: m.index + m[0].length - m[1].length, value: m[1], name: n };
    const before = c.slice(0, at), fn = [...before.matchAll(/^[ \t]*(?:async )?(?:def|function) (\w+)\(([^)]*)\)/gm)].pop(); if (!fn) return null;
    const ps = pieces(fn[2]).map(x => x.trim().split(/[\s:=]/)[0]).filter(x => !/^(?:self|cls)$/.test(x)), i = ps.indexOf(n); if (i < 0) return null;
    const cls = fn[1] === '__init__' ? ([...before.matchAll(/^class (\w+)/gm)].pop() || [])[1] : fn[1];
    for (const call of c.matchAll(new RegExp(`(?<!def |function |class )(?<![\\w.])${esc(cls)}\\(`, 'g'))) { const a = call.index + call[0].length - 1, b = close(c, a), l = pieces(c.slice(a + 1, b)), x = l.find(y => new RegExp(`^${esc(n)}\\s*=`).test(y)) || l[i]; const lit = x && new RegExp(`(${STR})$`).exec(x); if (lit) return { from: c.indexOf(x, a) + x.length - lit[1].length, value: lit[1], call: cls }; }
    return null;
  };
  const systemOf = p => {
    const c = p.code; for (const re of PLACES) {
      const m = [...c.matchAll(re)].filter(x => !/^(?:None|null|undefined|true|false|str|string)$/i.test(x[1])).pop(); if (!m) continue; const from = m.index + m[0].length - m[1].length;
      if (/^(?:f?["'`])/.test(m[1])) return { from, value: m[1], text: valueOf(m[1]), line: lineAt(c, from) };
      const d = defined(m[1], p, m.index); return d ? { ...d, text: valueOf(d.value), line: lineAt(c, d.from) } : { from: -1, name: m[1], line: lineAt(c, from) };
    }
    return null;
  };
  // two sentences about the same thing do not stand beside each other: the new one counts
  const KINDS = [/^you are\b/i, /^your name is\b/i, new RegExp(`\\b(?:answers?|reply|respond|speak|write|talk)\\b.*\\b(?:${LANG}|language of the question)\\b`, 'i'), /\b(?:at most|briefly|brief|short|concise|in detail|(?:one|two|three|\d+) sentences?|(?:one|two|three|\d+) words?)\b/i, /\b(?:polite|friendly|formal|professional|relaxed|humour)\b/i];
  const kindOf = s => KINDS.findIndex(k => k.test(s)), sentences = t => (t.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)|[.!?]+/g) || []).map(x => x.trim()).filter(Boolean);
  const joined = (old, text) => {
    if (/\{\{?\??\w+\}?\}|\$\{/.test(old)) return { text: `${text} ${old}`, out: [] }; const kinds = sentences(text).map(kindOf).filter(k => k >= 0);
    const l = sentences(old), keep = l.filter(s => !kinds.includes(kindOf(s))), out = l.filter(s => !keep.includes(s)); const rest = keep.map(full).join(' ');
    return { text: (/^you are\b/i.test(text) ? [text, rest] : [rest, text]).filter(Boolean).join(' '), out };
  };

  /* ---------- writing the text ---------- */
  const quoted = (t, js, p) => {
    const mine = js ? (/"/.test(p.code) && !/'/.test(p.code) ? '"' : "'") : /'/.test(p.code) && !/"/.test(p.code) ? "'" : '"', other = mine === '"' ? "'" : '"';
    return !t.includes(mine) ? mine + t + mine : !t.includes(other) ? other + t + other : mine + t.split(mine).join(`\\${mine}`) + mine;
  };
  // a long text in lines of its own, broken after a sentence where that is possible
  const rowsOf = (t, width = 76) => {
    const out = ['']; sentences(t).forEach((s, k) => { if (k) out.push(''); s.split(' ').forEach(w => { const i = out.length - 1; if (out[i] && `${out[i]} ${w}`.length > width) out.push(w); else out[i] = out[i] ? `${out[i]} ${w}` : w; }); });
    const l = []; out.forEach(x => { const i = l.length - 1; if (l[i] && `${l[i]} ${x}`.length <= width) l[i] = `${l[i]} ${x}`; else l.push(x); }); return l.map((x, i) => (i < l.length - 1 ? `${x} ` : x));
  };
  const LIMIT = 64;
  const block = (t, js, p, pad = '') => { const l = rowsOf(t); return l.length < 2 ? quoted(t, js, p) : js ? l.map((x, i) => (i ? `${pad}  + ` : '') + quoted(x, js, p)).join('\n') : `(\n${l.map(x => `${pad}    ${quoted(x, js, p)}`).join('\n')}\n${pad})`; };
  const constant = (c, name, t, p) => {
    const js = jsCode(p), line = `${js ? 'const ' : ''}${name} = ${block(t, js, p)}${js && /;\s*$/m.test(p.code) ? ';' : ''}`, r = X.read(c, p.lang); const last = r && r.rows.filter(x => x.imports).pop(), L = c.split('\n'), at = last ? last.b : 0;
    L.splice(at, 0, ...(last ? ['', line] : [line]), ...(L[at] && L[at].trim() ? [''] : [])); return L.join('\n');
  };
  // the text as it stands in the code: a long one gets a name of its own at the top
  const wordFor = (t, p, apart) => { if (t.length <= LIMIT && !apart) return { word: quoted(t, jsCode(p), p), at: c => c }; const name = ['SYSTEM', 'SYSTEM_MESSAGE', 'SYSTEM_TEXT'].find(n => !new RegExp(`\\b${n}\\b`).test(p.code)) || 'SYSTEM_RULES'; return { word: name, at: c => constant(c, name, t, p) }; };
  // true when the change has made a line that is too long to read
  const wide = (c, p) => { const was = new Set(p.code.split('\n')); return c.split('\n').some(l => l.length > 92 && !was.has(l)); };
  const rewritten = (p, old, t) => {
    const c = p.code, end = old.from + old.value.length, js = jsCode(p), set = v => c.slice(0, old.from) + v + c.slice(end), pad = /^[ \t]*/.exec(c.slice(c.lastIndexOf('\n', old.from) + 1))[0];
    if (/^("""|''')/.test(old.value)) return set(`${old.value.slice(0, 3)}${t}${old.value.slice(-3)}`); if (/^`/.test(old.value)) return set(`\`${t}\``);
    const f = /^f/.test(old.value) ? 'f' : ''; if (f || (t.length <= LIMIT && !wide(set(quoted(t, js, p)), p))) return set(f + quoted(t, js, p)); if (/\{\{?\??\w+\}?\}/.test(t)) return set(block(t, js, p, pad)); if (old.name && !old.call) return set(block(t, js, p, pad)); const w = wordFor(t, p, true); return w.at(set(w.word));
  };

  /* ---------- a system message for a program that has none ---------- */
  // puts an entry in front of a list, each entry on a line of its own
  const inFront = (c, i, entry, js) => {
    const j = close(c, i); if (j < 0) return ''; const inside = c.slice(i + 1, j), pad = /^[ \t]*/.exec(c.slice(c.lastIndexOf('\n', i) + 1))[0], own = /^[ \t]*\n([ \t]*)/.exec(inside);
    if (own) return `${c.slice(0, i + 1)}\n${own[1]}${entry},${inside.replace(/^[ \t]*/, '')}${c.slice(j)}`;
    return `${c.slice(0, i + 1)}\n${[entry, ...pieces(inside)].map(x => `${pad}${js ? '  ' : '    '}${x},`).join('\n')}\n${pad}${c.slice(j)}`;
  };
  const each = (c, re, fn) => { let out = c, n = 0; [...c.matchAll(re)].reverse().forEach(m => { const t = fn(out, m); if (t && t !== out) { out = t; n++; } }); return n ? { c: out, n } : null; };
  const entry = (word, js, q) => (js ? `{ role: ${q}system${q}, content: ${word} }` : `{${q}role${q}: ${q}system${q}, ${q}content${q}: ${word}}`);
  const quoteIn = c => ((c.match(/"/g) || []).length >= (c.match(/'/g) || []).length ? '"' : "'");
  const isClaude = c => /\banthropic\b/i.test(c) && /\.messages\.(?:create|stream)\(/.test(c);
  const MADE = /^[ \t]*(?:(?:export )?(?:const|let|var) )?((?:self\.|this\.)?\w+)\s*=\s*(?:await )?(?:new )?(?:Chat(?!Prompt)\w+|Azure(?:AI)?Chat\w+|init_llm|init_chat_model|initChatModel|OrchestrationClient(?=\([\s\S]*langchain))\(/gm;
  const models = p => {
    const c = p.code, l = [...c.matchAll(MADE)].map(m => m[1]), n = N.lost(p); if (/^(?:llm\w*|model)$/.test(n)) l.push(n);
    for (const m of c.matchAll(/^[ \t]*(?:(?:const|let) )?(\w+)\s*=\s*([\w.]+)\.(?:bind_?[tT]ools|bind|with_config|with_retry|with_fallbacks|withRetry)\(/gm)) if (l.includes(m[2])) l.push(m[1]); return [...new Set(l)];
  };
  const AGENT = /\b(create_react_agent|create_agent|createReactAgent|createAgent)\(/;
  const CLIENTS = [
    // an agent gets its rules when it is made
    (p, w, js) => { const m = AGENT.exec(p.code); if (!m || /\b(?:prompt|system_prompt|systemPrompt)\s*[=:]/.test(p.code.slice(m.index, close(p.code, m.index + m[0].length - 1)))) return null; const name = { create_react_agent: 'prompt', create_agent: 'system_prompt', createReactAgent: 'prompt', createAgent: 'systemPrompt' }[m[1]]; const c = G.addArg(p.code, m[1], js ? `${name}: ${w}` : `${name}=${w}`, js); return c && { c, n: 1, agent: true }; },
    // a prompt template with roles
    (p, w, js, q) => each(p.code, /\bfrom_?[mM]essages\(\s*\[/g, (c, m) => inFront(c, m.index + m[0].length - 1, js ? `[${q}system${q}, ${w}]` : `(${q}system${q}, ${w})`, js)),
    (p, w, js, q) => each(p.code, /\bChatPromptTemplate\.from_?[tT]emplate\(/g, (c, m) => { const i = m.index + m[0].length - 1, j = close(c, i), a = c.slice(i + 1, j).trim().replace(/,$/, ''), o = js ? ['[', ']'] : ['(', ')'], pad = /^[ \t]*/.exec(c.slice(c.lastIndexOf('\n', i) + 1))[0], s = js ? '  ' : '    '; return `${c.slice(0, m.index)}ChatPromptTemplate.${js ? 'fromMessages' : 'from_messages'}([\n${pad}${s}${o[0]}${q}system${q}, ${w}${o[1]},\n${pad}${s}${o[0]}${q}user${q}, ${a}${o[1]},\n${pad}])${c.slice(j + 1)}`; }),
    // a list of messages with roles
    (p, w, js, q) => (isClaude(p.code) ? null : each(p.code, /(?<![\w$.])["']?(?:messages|template|input|history|conversation)["']?\s*[:=]\s*\[(?=\s*\{\s*["']?role["']?\s*:\s*["']user["'])/g, (c, m) => inFront(c, m.index + m[0].length - 1, entry(w, js, q), js))),
    // a list that starts empty and gets the messages one by one
    (p, w, js, q) => { if (isClaude(p.code)) return null; const m = /(?<![\w$.])((?:self\.|this\.)?(?:messages|history|conversation|chat_history|chatHistory))\s*=\s*\[\s*\]/.exec(p.code); if (!m) return null; const n = esc(m[1]); const role = new RegExp(`${n}\\.(?:append|push)\\(\\s*\\{\\s*["']?role`).test(p.code), human = new RegExp(`${n}\\.(?:append|push)\\(\\s*(?:new )?HumanMessage\\(`).test(p.code); if (!role && !human) return null; const at = m.index + m[0].length - 1, i = p.code.lastIndexOf('[', at); return { c: `${p.code.slice(0, i)}[${role ? entry(w, js, q) : js ? `new SystemMessage(${w})` : `SystemMessage(content=${w})`}]${p.code.slice(at + 1)}`, n: 1, chat: m[1], system: human }; },
    // Claude takes it as a setting of the call
    (p, w, js) => (isClaude(p.code) ? each(p.code, /(?<![\w.])([\w.]+\.messages\.(?:create|stream))\(/g, (c, m) => { const t = G.addArg(c.slice(m.index), m[1], js ? `system: ${w}` : `system=${w}`, js); return t && c.slice(0, m.index) + t; }) : null),
    // SAP's orchestration service in Python
    (p, w, js) => { if (js) return null; const r = each(p.code, /\b(?:template|messages|history)\s*=\s*\[(?=\s*UserMessage\()/g, (c, m) => inFront(c, m.index + m[0].length - 1, `SystemMessage(${/orchestration_v2/.test(p.code) ? 'content=' : ''}${w})`, false)); if (!r) return null; const m = /^from ([\w.]+) import (?:\([^)]*\bUserMessage\b|.*\bUserMessage\b)/m.exec(p.code); return { ...r, c: m ? M.importInto(r.c, m[1], ['SystemMessage']) : r.c }; },
    // a model of LangChain gets a list with two messages instead of the bare text
    (p, w, js, q) => {
      const names = models(p); if (!names.length) return null; let list = false, system = false; const o = js ? ['[', ']'] : ['(', ')'];
      const r = each(p.code, new RegExp(`(?<![\\w.$])(?:${names.map(esc).join('|')})\\.(?:a?invoke|a?stream)\\(`, 'g'), (c, m) => {
        const i = m.index + m[0].length - 1, j = close(c, i), args = pieces(c.slice(i + 1, j)); if (!args.length) return ''; const a = args[0], first = `${o[0]}${q}system${q}, ${w}${o[1]}`; let l;
        if (/^\[/.test(a)) { const e = /^\[\s*[([]\s*["'](?:user|human)/.test(a) ? first : /^\[\s*\{\s*["']?role/.test(a) ? entry(w, js, q) : /^\[\s*(?:new )?HumanMessage\(/.test(a) ? (system = true, js ? `new SystemMessage(${w})` : `SystemMessage(content=${w})`) : ''; if (!e) return ''; l = [e, ...pieces(a.slice(1, -1))]; }
        else if (/(?:^|\.)(?:messages|history|msgs|conversation|chat_history|chatHistory)$|\[["'](?:messages|history)["']\]$/.test(a)) { list = true; l = [first, `${js ? '...' : '*'}${a}`]; }
        else l = [first, `${o[0]}${q}user${q}, ${a}${o[1]}`];
        const pad = /^[ \t]*/.exec(c.slice(c.lastIndexOf('\n', i) + 1))[0], s = js ? '  ' : '    ', rest = args.slice(1).map(x => `, ${x}`).join(''), short = `${c.slice(0, i + 1)}[${l.join(', ')}]${rest}${c.slice(j)}`; const from = c.lastIndexOf('\n', i) + 1, end = short.indexOf('\n', i); const line = short.slice(from, end < 0 ? undefined : end);
        return line.length <= (js ? 100 : 88) && !/\n/.test(a) ? short : `${c.slice(0, i + 1)}[\n${l.map(x => `${pad}${s}${x},`).join('\n')}\n${pad}]${rest}${c.slice(j)}`;
      });
      return r && { ...r, list, system };
    },
    (p, w, js) => each(p.code, /(?<![\w.])([\w.]+\.responses\.(?:create|stream))\(/g, (c, m) => { const t = G.addArg(c.slice(m.index), m[1], js ? `instructions: ${w}` : `instructions=${w}`, js); return t && c.slice(0, m.index) + t; }),
    (p, w, js, q) => (/\bconfig\s*[=:]/.test(p.code) ? null : each(p.code, /(?<![\w.])([\w.]+\.(?:generate_content|generateContent)(?:_stream|Stream)?)\(/g, (c, m) => { const t = G.addArg(c.slice(m.index), m[1], js ? `config: { systemInstruction: ${w} }` : `config={${q}system_instruction${q}: ${w}}`, js); return t && c.slice(0, m.index) + t; })),
    // an older prompt template is one text without roles: the sentence stands at its beginning
    (p, w, js) => { const m = new RegExp(`\\bPromptTemplate(?:\\.from_?[tT]emplate)?\\((?:[^()]*?\\btemplate\\s*[=:]\\s*)?\\s*(${TRIPLE}|${STR}|\`[^\`]*\`)`).exec(p.code); if (!m || /^SYSTEM/.test(w)) return null; const at = m.index + m[0].length - m[1].length, k = /^("""|''')/.test(m[1]) ? 3 : 1; return { c: `${p.code.slice(0, at + k)}${w.slice(1, -1)}${k === 3 || m[1][0] === '`' ? '\n\n' : '\\n\\n'}${p.code.slice(at + k)}`, n: 1, plain: true }; },
  ];

  // what the person should know about this sentence
  const about = (t, bare) => (bare === 'role' ? 'Put your own role into it: who the model is, for whom it works and how it speaks.' : bare ? 'Write into it what the model is, how it should answer and what it must not do.'
    : new RegExp(`\\bin ${LANG}\\b`, 'i').test(t) ? 'So the answer comes in this language, also when the question is written in another one.' : /at most|one sentence/i.test(t) ? 'This is better than a small `max_tokens`: that setting only cuts the answer off in the middle.' : /^Answer only questions about/.test(t) ? 'This is a request to the model and no lock. Try it with questions that want to get around it.'
      : /make things up/i.test(t) ? 'It makes invented facts rarer, but it does not end them. Safe is only an answer from a text that you give to the model.' : '');
  const HEAD = 'Here is the program with a system message', NEW = 'Here is the program with the new system message';

  const outside = (t, p) => {
    const js = jsCode(p), n = N.lost(p), q = js ? "'" : '"', plain = { code: js ? "'" : '"' }, long = t.length > 44, s = long ? 'SYSTEM' : quoted(t, js, plain), first = long ? `${js ? 'const ' : ''}SYSTEM = ${block(t, js, plain)}${js ? ';' : ''}\n${js ? '' : '\n'}` : ''; if (/\bTemplateValue\b|\btemplate_values\b/.test(p.code)) return `The template with the text for the model is not in the code that you pasted. The system message belongs into it, for example:\n\n${fence('python', `${first}template = Template(messages=[\n    SystemMessage(${s}),\n    UserMessage("Summarize this text: {{?text}}"),\n])`)}`;
    if (n === 'client' && !js) return `The program uses \`client\`, but the call that sends the question is not in the code that you pasted. The system message is the first entry of its list \`messages\`:\n\n${fence('python', `${first}messages=[\n    {"role": "system", "content": ${s}},\n    {"role": "user", "content": question},\n]`)}`;
    const fn = n === 'ask' ? 'ask' : ''; const lead = fn ? 'The model is called in the function `ask`, and this function is not in the code that you pasted. The system message belongs there, for example:' : `The program uses ${n ? tick(n) : 'a model'}, but the line that calls it is not in the code that you pasted. The system message belongs there, for example:`;
    if (js) return `${lead}\n\n${fence(p.tag, `${first}const client = new OrchestrationClient({\n  promptTemplating: {\n    model: { name: 'gpt-5.4' },\n    prompt: { template: [\n      { role: ${q}system${q}, content: ${s} },\n      { role: 'user', content: '{{?question}}' },\n    ] },\n  },\n});\n\nasync function ask(question) {\n  const response = await client.chatCompletion({ placeholderValues: { question } });\n  return response.getContent();\n}`)}`;
    const stream = /write_stream\(\s*ask|for \w+ in ask\(/.test(p.code); return `${lead}\n\n${fence('python', `from gen_ai_hub.proxy.langchain import init_llm\n\nllm = init_llm("gpt-5.4")\n${long ? first.trimEnd() + '\n' : ''}\n\ndef ask(question):\n    messages = [("system", ${s}), ("user", question)]\n${stream ? '    for piece in llm.stream(messages):\n        yield piece.content' : '    return llm.invoke(messages).content'}`)}`;
  };

  // a program that translates gets the language as a value: `"language": "Italian"`
  const asValue = (t, p) => { const m = new RegExp(`^Answer in (${LANG})\\.$`, 'i').exec(t); return m && /\{\{?\??(?:\w+_)?lang(?:uage)?\}/i.test(p.code) ? change(`change the language to ${m[1]}`, p).replace(/^That stands there already, in line (\d+): (.+)$/, `The program gets the language as a value, and it is ${cap(m[1])} already, in line $1.`) : ''; };
  const withSystem = (w, p) => {
    const value = w.text && asValue(w.text, p); if (value) return value;
    const bare = w.bare, t = w.text || (bare === 'role' ? SOMEONE : DEFAULT), old = systemOf(p);
    if (old) {
      if (old.from < 0) return `The system message comes from ${tick(old.name)}, in line ${old.line}. Put the sentence where this text is made: ${tick(t)}`;
      const place = `in line ${old.line}: ${tick(old.text.trim().replace(/\s+/g, ' ').slice(0, 160))}`; if (bare && (bare === 'message' || sentences(old.text).some(s => kindOf(s) === 0 && !/^you are a (?:helpful |friendly )?(?:ai )?assistant\.?$/i.test(s)))) return `The program has ${bare === 'role' ? 'a role' : 'a system message'} already, ${place}\n\nSay what should stand there, for example "Change the system message to: Answer in German."`;
      const j = w.exact && !bare ? { text: t, out: [] } : joined(old.text, t); if (j.text.replace(/\s+/g, ' ').trim() === old.text.replace(/\s+/g, ' ').trim()) return `The system message says that already, ${place}`;
      return reply(NEW, p, rewritten(p, old, j.text), [j.out.length && `The new text takes the place of "${j.out.join(' ').replace(/\.$/, '')}".`, about(t, bare)]);
    }
    const js = jsCode(p), q = quoteIn(p.code) === '"' && !js ? '"' : js ? (/'/.test(p.code) || !/"/.test(p.code) ? "'" : '"') : "'";
    for (const client of CLIENTS) {
      let word = wordFor(t, p), r = client(p, word.word, js, q); if (!r) continue; if (wide(r.c, p)) { word = wordFor(t, p, true); r = client(p, word.word, js, q) || r; } let c = word.at(r.c); if (r.system && !/\bimport\b.*\bSystemMessage\b/.test(c)) c = js ? c : addPy(c, 'from langchain_core.messages import SystemMessage');
      const says = r.plain ? 'This prompt is one text without roles, so the sentence stands at its beginning.' : r.agent ? 'An agent gets its rules when it is made. They count for each step, also for the choice of a tool.' : r.chat ? `It is the first entry of ${tick(r.chat)}, so it counts for the whole conversation.` : r.list ? 'It goes in front of the messages with each call, so it does not have to stand in the list itself.' : `The system message goes to the model before the question${r.n > 1 ? `, in ${r.n === 2 ? 'both' : `all ${r.n}`} calls` : ''}. The model follows it more than the question.`;
      return reply(r.plain ? 'Here is the program with this rule in the prompt' : HEAD, p, c, [says, about(t, bare)]);
    }
    return N.brain(p) === 'elsewhere' ? outside(t, p) : F.wishMisfit('change the system message to "x"', p);
  };

  F.programChange = (q0, p) => {
    if (!p.rd || p.rd.lang === 'java') return change(q0, p); const w = wish(q0); return (w && withSystem(w, p)) || change(q0, p);
  };
  F.promptWish = wish;
})();
