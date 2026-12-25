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
  // behind the last import; a class or function has two empty lines around it
  const atTop = (c, text, p) => {
    const r = X.read(c, p.lang), last = r && r.rows.filter(x => x.imports).pop(), L = c.split('\n'), at = last ? last.b : 0, gap = /^(?:class|def) /.test(text) ? ['', ''] : ['']; let i = at; while (L[i] !== undefined && !L[i].trim()) i++;
    L.splice(at, i - at, ...(last ? gap : []), text, ...gap); return L.join('\n');
  };
  const constant = (c, name, t, p) => {
    const js = jsCode(p); return atTop(c, `${js ? 'const ' : ''}${name} = ${block(t, js, p)}${js && /;\s*$/m.test(p.code) ? ';' : ''}`, p);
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

  const asFirst = (t, p) => {
    const js = jsCode(p), q = quoteIn(p.code) === '"' && !js ? '"' : js ? (/'/.test(p.code) || !/"/.test(p.code) ? "'" : '"') : "'";
    for (const client of CLIENTS) {
      let word = wordFor(t, p), r = client(p, word.word, js, q); if (!r) continue; if (wide(r.c, p)) { word = wordFor(t, p, true); r = client(p, word.word, js, q) || r; }
      let c = word.at(r.c); if (r.system && !/\bimport\b.*\bSystemMessage\b/.test(c)) c = js ? c : addPy(c, 'from langchain_core.messages import SystemMessage'); return { c, r };
    }
    return null;
  };
  // a program that translates gets the language as a value: `"language": "Italian"`
  const asValue = (t, p) => { const m = new RegExp(`^Answer in (${LANG})\\.$`, 'i').exec(t); return m && /\{\{?\??(?:\w+_)?lang(?:uage)?\}/i.test(p.code) ? change(`change the language to ${m[1]}`, p).replace(/^That stands there already, in line (\d+): (.+)$/, `The program gets the language as a value, and it is ${cap(m[1])} already, in line $1.`) : ''; };
  const withSystem = (w, p) => {
    const value = w.text && !w.exact && asValue(w.text, p); if (value) return value;
    const bare = w.bare, t = w.text || (bare === 'role' ? SOMEONE : DEFAULT), old = systemOf(p);
    if (old) {
      if (old.from < 0) return `The system message comes from ${tick(old.name)}, in line ${old.line}. Put the sentence where this text is made: ${tick(t)}`;
      const place = `in line ${old.line}: ${tick(old.text.trim().replace(/\s+/g, ' ').slice(0, 160))}`; if (bare && (bare === 'message' || sentences(old.text).some(s => kindOf(s) === 0 && !/^you are a (?:helpful |friendly )?(?:ai )?assistant\.?$/i.test(s)))) return `The program has ${bare === 'role' ? 'a role' : 'a system message'} already, ${place}\n\nSay what should stand there, for example "Change the system message to: Answer in German."`;
      // a text with a gap for the documents must keep it, otherwise the program stops
      const gaps = [...old.text.matchAll(/\{\{?\??(\w+)\}?\}/g)].map(m => m[1]), needs = gaps.find(g => /context|documents?|docs|sources/.test(g)); const j = w.exact && !bare && !needs ? { text: t, out: [] } : joined(old.text, t); if (j.text.replace(/\s+/g, ' ').trim() === old.text.replace(/\s+/g, ' ').trim()) return `The system message says that already, ${place}`;
      return reply(NEW, p, rewritten(p, old, j.text), [w.exact && needs && `The old sentence stays behind the new one, because it brings ${tick(`{${needs}}`)} to the model. The program needs that.`, w.exact && !needs && gaps.length && `The program still hands over ${gaps.map(tick).join(' and ')}, but no text uses ${gaps.length > 1 ? 'them' : 'it'} any more.`, j.out.length && `The new text takes the place of "${j.out.join(' ').replace(/\.$/, '')}".`, about(t, bare)]);
    }
    const f = asFirst(t, p); if (f) {
      const { c, r } = f; const says = r.plain ? 'This prompt is one text without roles, so the sentence stands at its beginning.' : r.agent ? 'An agent gets its rules when it is made. They count for each step, also for the choice of a tool.' : r.chat ? `It is the first entry of ${tick(r.chat)}, so it counts for the whole conversation.` : r.list ? 'It goes in front of the messages with each call, so it does not have to stand in the list itself.' : `The system message goes to the model before the question${r.n > 1 ? `, in ${r.n === 2 ? 'both' : `all ${r.n}`} calls` : ''}. The model follows it more than the question.`;
      return reply(r.plain ? 'Here is the program with this rule in the prompt' : HEAD, p, c, [says, about(t, bare)]);
    }
    return N.brain(p) === 'elsewhere' ? outside(t, p) : F.wishMisfit('change the system message to "x"', p);
  };

  /* ---------- "Return the answer as JSON" ---------- */
  const SENDS = '(?:answer|reply|respond|return|output|give|send|produce|write|print|speak)';
  const JSONWISH = [rx(`(?:return|give|get|output|print|show|want|have|send|need|receive|make|turn|convert)(?: me| back)?(?: the| its| all| my)? (?:answers?|results?|repl(?:y|ies)|responses?|output)${OF}(?: back)? (?:to be )?(?:as|in|into|with) (?:valid |a |only )*json\\b.*`), rx('(?:use|turn on|switch on|activate|enable|add|set)(?: the| a)? (?:json[ -]?mode|json (?:output|answers?|format|schema)|structured (?:output|answers?|responses?)s?)(?: .*)?'),
    rx(`(?:make|let|have|get|force|tell|ask|instruct|can|could)\\s+${WHO}\\s+(?:that it should |to )?(?:only |always )?${SENDS}\\b.*\\bjson\\b.*`), rx(`${WHO}\\s+(?:should|must|shall|has to|needs to)\\s+(?:only |always )?${SENDS}\\b.*\\bjson\\b.*`), rx(`${TEXT}\\s+(?:should|must|has to|have to) be (?:in |valid |as |a )*json\\b.*`), rx('(?:get|want|need|receive|return)(?: only| valid| back| a)* json\\b.*')];
  const ASJSON = rx('(?:as|in|with)(?: valid| a)? json(?: format| object| output)?(?: please)?');
  const KEYS = [[/\bsummar/i, ['summary', 'topic']], [/\btranslat/i, ['translation', 'language']], [/\bclassif|\bcategor/i, ['category', 'reason']], [/\bsentiment|\breviews?\b/i, ['sentiment', 'reason']]];
  const keysOf = (q, p) => {
    const m = /\bjson\b(?: object| format)?,? (?:with|and|containing|that has|having)(?: only)?(?: the)?(?: (?:fields?|keys?|properties|entries|attributes))?:? (.+)$/i.exec(q);
    const l = m ? m[1].split(/\s*,\s*(?:and )?|\s+and\s+/).map(x => x.replace(/^(?:an?|the) |["'`.]/gi, '').trim().replace(/\s+/g, '_').toLowerCase()).filter(x => /^[a-z]\w{0,30}$/.test(x)) : [];
    return l.length ? l.slice(0, 8) : (KEYS.find(([r]) => r.test(p.code)) || [0, ['answer', 'topic']])[1];
  };
  const typeOf = n => (/^(?:is|has|was)_|^(?:open|urgent|done|active|paid|answered)$/.test(n) ? 'bool' : /price|amount|total|sum\b|cost|rate|score|confidence|temperature/.test(n) ? 'float' : /count|number|quantity|days|hours|(?:^|_)age$|year|stars/.test(n) ? 'int' : /^(?:keywords|tags|topics|items|sources|names|steps|points|examples|cities)$/.test(n) ? 'list[str]' : 'str');
  const NAMES = { str: 'string', float: 'number', int: 'integer', bool: 'boolean', 'list[str]': 'array' };
  const schemaOf = (keys, js, q) => {
    const k = n => (js ? n : `${q}${n}${q}`), v = t => (t === 'list[str]' ? `{ ${k('type')}: ${q}array${q}, ${k('items')}: { ${k('type')}: ${q}string${q} } }` : `{ ${k('type')}: ${q}${NAMES[t]}${q} }`), s = js ? '  ' : '    ', fix = x => (js ? x : x.replace(/\{ /g, '{').replace(/ \}/g, '}'));
    return `{\n${s}${k('type')}: ${q}object${q},\n${s}${k('properties')}: {\n${keys.map(n => `${s}${s}${k(n)}: ${fix(v(typeOf(n)))},`).join('\n')}\n${s}},\n${s}${k('required')}: [${keys.map(n => q + n + q).join(', ')}],\n${s}${k('additionalProperties')}: ${js ? 'false' : 'False'},\n}`;
  };
  // the text of the answer in the code of each client
  const SAID = '(?:\\.choices\\[0\\]\\.message\\.content|\\.content\\[0\\]\\.text|\\.output_text|\\.getContent\\(\\))';
  const LIVES = p => /["']assistant["']|\bAIMessage\b/.test(p.code) || /\bstream\s*[=:]\s*[tT]rue|\.a?stream\(|write_stream/.test(p.code);
  // `return X`, `answer = X`, `print(X)`, `res.json({ answer: X })`: X is the text of the answer and becomes JSON
  const parsed = (c, p) => {
    const js = jsCode(p), load = js ? 'JSON.parse' : 'json.loads', rd1 = X.read(c, p.lang); if (!rd1) return null; const E = G.edit(c), end = new RegExp(`${SAID}(?:\\.strip\\(\\)|\\.trim\\(\\))?$`); let n = 0, fn = '', name = '';
    rd1.rows.forEach((r, i) => {
      if (!new RegExp(SAID).test(r.t) || /\.(?:append|push)\(/.test(r.t)) return; const t = E.raw(r); let m = /^(\s*(?:return\s+|(?:const |let |var )?\w+\s*=\s*))([\s\S]+?)(;?)$/.exec(t), out = '';
      if (m && end.test(m[2]) && !/^[{[]/.test(m[2])) { out = `${m[1]}${load}(${m[2]})${m[3]}`; if (/^\s*return/.test(m[1])) { let j = i; while (j >= 0 && !(/^(?:async )?def |function |=>/.test(rd1.rows[j].t) && rd1.rows[j].deep < r.deep)) j--; fn = j >= 0 ? (/(?:def|function) (\w+)/.exec(rd1.rows[j].t) || [])[1] || '' : ''; } else name = /(\w+)\s*=\s*$/.exec(m[1])[1]; }
      else if ((m = /^(\s*(?:return\s+)?(?:(?:jsonify|res\.(?:json|send)|res\.status\(\d+\)\.json)\())\{\s*["']?\w+["']?\s*:\s*([\s\S]+?)\s*,?\s*\}(\);?)$/.exec(t)) && end.test(m[2])) out = `${m[1]}${load}(${m[2]})${m[3]}`;
      else if ((m = /^(\s*return\s+)\{\s*["']\w+["']\s*:\s*([\s\S]+?)\s*,?\s*\}(;?)$/.exec(t)) && end.test(m[2])) out = `${m[1]}${load}(${m[2]})${m[3]}`;
      else if ((m = /^(\s*(?:print|console\.log)\()([\s\S]*)(\);?)$/.exec(t))) { const l = pieces(m[2]); if (l.some(x => end.test(x))) out = `${m[1]}${l.map(x => (end.test(x) ? `${load}(${x})` : x)).join(', ')}${m[3]}`; }
      if (out) { E.put(r, out); n++; }
    });
    return n ? { c: E.done(), fn, name } : null;
  };
  const LEADJ = 'Here is the program with an answer as JSON';
  // a program without a model: what it prints becomes JSON
  const PANDAS = /\bpd\.(?:read_\w+|DataFrame|merge|concat)\(|\.(?:groupby|merge|pivot_table|sort_values|reset_index|agg|drop_duplicates|collect)\(|=\s*\w+\[\w+\[/;
  const asTable = (a, p) => {
    if (/^\w+\[\[/.test(a) || /\.(?:head|tail|reset_index|sort_values|nlargest|nsmallest)\([^()]*\)$/.test(a)) { const v = /^\w+/.exec(a)[0], t = asTable(v, p); return t || (/^\w+\[\[/.test(a) ? 'frame' : ''); }
    if (/\.(?:describe|value_counts)\(\)$/.test(a)) return 'series'; if (!/^\w+$/.test(a)) return '';
    const r = [...p.rd.rows].reverse().find(x => new RegExp(`^${esc(a)}\\s*=`).test(x.t)); return r && PANDAS.test(r.t) ? (/\.groupby\(/.test(r.t) && !/reset_index|as_index\s*=\s*False|\.agg\(/.test(r.t) ? 'series' : 'frame') : '';
  };
  const bareJson = p => {
    const js = jsCode(p), k = X.kindOf(p), write = /\bjson\.dumps\(|\.to_json\(|JSON\.stringify\(/;
    if (k === 'web') { const l = p.rd.rows.find(r => (js ? /\bres\.(?:status\(\d+\)\.)?json\(|c\.json\(|Response\.json\(/ : /\bjsonify\(/).test(r.t)); return l ? `The service answers with JSON already, in line ${l.a}: ${tick(l.t.replace(/\s+/g, ' ').slice(0, 100))}` : /\bFastAPI\b/.test(p.code) ? 'The service answers with JSON already: FastAPI makes JSON out of each dictionary, list or pydantic object that a route returns.' : ''; }
    if (write.test(p.code)) return `The program writes JSON already, in line ${(p.rd.rows.find(r => write.test(r.t)) || { a: 1 }).a}.`; if (['mcp', 'test', 'page', 'ml', 'agent'].includes(k)) return '';
    const E = G.edit(p.code), rows = p.rd.rows, pandas = /\bpandas\b/.test(p.code); let n = 0, table = false, plain = false, one = false; const run = !js && F.pyRun ? F.pyRun(p.code, {}) : null, printed = run && !run.unknown && !run.error ? run.out.split('\n') : [];
    // one value alone gets a name: {"average": 2.0}
    const dump = (a, i) => { const single = printed[i] && !/^[[{(]/.test(printed[i]) && !/^[[{]/.test(a); const key = (/^(\w+)\(/.exec(a) || /^(\w+)$/.exec(a) || [0, 'result'])[1]; one = one || single; plain = true; const v = single ? (js ? `{ ${key}: ${a} }` : `{"${/^(?:sum|len|max|min|round|sorted|str|int|float)$/.test(key) ? 'result' : key}": ${a}}`) : a; return js ? `JSON.stringify(${v}, null, 2)` : `json.dumps(${v}${single ? '' : ', indent=2'})`; };
    let at = 0; rows.forEach((r, i) => {
      const m = (js ? /^(\s*console\.log\()([\s\S]*)(\);?)$/ : /^(\s*print\()([\s\S]*)(\))$/).exec(E.raw(r)); if (!m) return; const l = pieces(m[2]).filter(x => !/^(?:sep|end|file|flush)\s*=/.test(x)), a = l[l.length - 1]; if (!a) return;
      if (!r.deep) { const t = js ? '' : asTable(a, p); if (t) { table = table || t; E.put(r, `${m[1]}${[...l.slice(0, -1), `${a}.to_json(${t === 'frame' ? 'orient="records", ' : ''}indent=2)`].join(', ')}${m[3]}`); n++; } else if (l.length === 1 && !pandas && !/^[fr]?["'`]/.test(a) && (!js || /^[\w.]+(?:\(.*\))?$/.test(a))) { E.put(r, `${m[1]}${dump(a, at)}${m[3]}`); n++; } at++; return; }
      // a loop that only prints: the whole list becomes JSON
      const h = rows[i - 1]; if (js || pandas || !h || h.deep || (rows[i + 1] && rows[i + 1].deep)) return; const f = /^for (\w+)(?:,\s*(\w+))? in ([\s\S]+):$/.exec(h.t.trim()); if (!f || /^range\(|^enumerate\(/.test(f[3])) return; let list = '';
      const items = /^(\w+)\.items\(\)$/.exec(f[3]), own = l.map(x => new RegExp(`^${f[1]}(?:\\["(\\w+)"\\]|\\['(\\w+)'\\]|\\.(\\w+))$`).exec(x)); const pad = E.pad(h);
      if (f[2]) list = items && l.length === 2 && l[0] === f[1] && l[1] === f[2] ? items[1] : ''; else if (l.length === 1 && a === f[1]) list = /fetchall\(\)$/.test(f[3]) ? `[list(${f[1]}) for ${f[1]} in ${f[3]}]` : f[3]; else if (l.length === 1 && new RegExp(`\\b${f[1]}\\b`).test(a) && !/^f?["']/.test(a)) list = `[${a} for ${f[1]} in ${f[3]}]`; else if (l.length > 1 && own.every(Boolean)) list = `[{${own.map((x, c) => `"${x[1] || x[2] || x[3]}": ${l[c]}`).join(', ')}} for ${f[1]} in ${f[3]}]`;
      if (!list) return; plain = true; E.cut(h); E.put(r, `${pad}print(json.dumps(${list}, indent=2))`); n++;
    });
    if (!n) return ''; const c = E.done(); return reply('Here is the program that prints its result as JSON', p, plain && !js ? addPy(c, 'import json') : c, [table === 'series' ? 'The names of the groups become the keys.' : table ? 'With `orient="records"` each row of the table becomes one object with the names of the columns.' : one ? 'A single value gets a name, so another program knows what it is.' : `${tick(js ? 'JSON.stringify' : 'json.dumps')} writes lists, ${js ? 'objects' : 'dictionaries'}, numbers and texts. ${js ? 'Functions and `undefined` are left out.' : 'Other objects, for example a date, must be made a text first.'}`]);
  };
  const KEEPS = '`Answer` describes the JSON; change the fields there. `with_structured_output` hands this form to the model and checks what comes back.';
  // LangChain: the model gets a class as the form of its answer
  const structured = (p, keys) => {
    if (jsCode(p) || LIVES(p) || /\.bind_tools\(|_with_tools\b/.test(p.code)) return ''; const cls = `class Answer(BaseModel):\n${keys.map(k => `    ${k}: ${typeOf(k)}`).join('\n')}`; let c = p.code, dict = '', object = '';
    if (AGENT.test(c)) { const a = AGENT.exec(c)[1]; const t = G.addArg(c, a, 'response_format=Answer', false).replace(/(\w+)\["messages"\]\[-1\]\.content/g, '$1["structured_response"].model_dump_json()'); return t && t !== c ? reply(LEADJ, p, atTop(addPy(t, 'from pydantic import BaseModel'), cls, p), ['`Answer` describes the JSON; change the fields there. When the agent has finished its work, the model fills this form, and it stands in `result["structured_response"]`.']) : ''; }
    const names = models(p); if (!names.length) return ''; const all = names.map(esc).join('|'), form = '.with_structured_output(Answer)';
    const chain = new RegExp(`(\\|\\s*)(${all})\\b(?!\\.)`).exec(c);
    if (chain) {
      c = c.replace(chain[0], `${chain[1]}${chain[2]}${form}`).replace(/\s*\|\s*StrOutputParser\(\)/, '').replace(/^from langchain_core\.output_parsers import StrOutputParser\n/m, ''); const who = (/^(\w+)\s*=\s*(?:\(|\w+\s*\|)/m.exec(c) || [])[1]; if (!who) return '';
      const call = new RegExp(`(?<![\\w.])${esc(who)}\\.invoke\\(`, 'g'); for (const m of [...c.matchAll(call)].reverse()) { const j = close(c, m.index + m[0].length - 1), tail = c.slice(j + 1), was = /^\.content\b/.test(tail) ? 8 : 0; const back = /return\s+$/.test(c.slice(0, m.index)); if (back) dict = '1'; c = `${c.slice(0, j + 1)}${back ? '.model_dump()' : '.model_dump_json()'}${tail.slice(was)}`; }
    } else {
      const call = new RegExp(`(?<![\\w.])(${all})\\.(a?invoke)\\(`, 'g'); const l = [...c.matchAll(call)]; if (!l.length) return '';
      for (const m of l.reverse()) {
        const j = close(c, m.index + m[0].length - 1), head = c.slice(0, m.index), tail = c.slice(j + 1), back = /return\s+(?:await\s+)?$/.test(head), own = /(?:^|\n)[ \t]*(\w+)\s*=\s*(?:await\s+)?$/.exec(head); let rest = tail;
        if (/^\.content\b/.test(tail)) { rest = `${back ? '.model_dump()' : '.model_dump_json()'}${tail.slice(8)}`; if (back) dict = '1'; }
        else if (own) rest = tail.replace(new RegExp(`return \\{\\s*["']\\w+["']\\s*:\\s*${own[1]}\\.content\\s*\\}`, 'g'), () => { object = own[1]; return `return ${own[1]}`; }).replace(new RegExp(`return ${own[1]}\\.content\\b`, 'g'), () => { dict = '1'; return `return ${own[1]}.model_dump()`; }).replace(new RegExp(`(?<![\\w.])${own[1]}\\.content\\b`, 'g'), `${own[1]}.model_dump_json()`);
        c = `${head}${m[1]}${form}.${m[2]}(${c.slice(m.index + m[0].length, j + 1)}${rest}`;
      }
    }
    if (c === p.code) return '';
    if (wide(c, p) && !chain) { const w = names.find(n => c.includes(`${n}${form}`)); if (w && !w.includes('.')) { const line = `structured_llm = ${w}${form}`, made = new RegExp(`^${esc(w)}\\s*=[^\\n]*$`, 'm').exec(c); c = c.split(`${w}${form}`).join('structured_llm'); const at = made ? c.replace(made[0], `${made[0]}\n${line}`) : ''; if (made && at !== c) c = at; else return reply(LEADJ, p, atTop(addPy(c, 'from pydantic import BaseModel'), `${cls}\n\n\n${line}`, p), [KEEPS]); } }
    const fn = dict && M.ownFns(p).find(n => new RegExp(`def ${esc(n)}\\([^)]*\\)[^:]*:(?:(?!\\n\\S)[\\s\\S])*?(?:model_dump\\(\\))`).test(c));
    return reply(LEADJ, p, atTop(addPy(c, 'from pydantic import BaseModel'), cls, p), [KEEPS, object ? `The service sends ${tick(object)} as JSON by itself.` : fn ? `${tick(fn)} returns a dictionary now: ${tick(`${fn}(…)["${keys[0]}"]`)} is the text.` : '']);
  };
  const asJson = (q0, p) => {
    const js = jsCode(p), keys = keysOf(q0, p), list = keys.map(k => `"${k}"`), names = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0], word = keys.length > 1 ? 'keys' : 'key'; const b = N.brain(p);
    if (b === 'elsewhere' && !models(p).length && !/\.(?:completions|messages|responses)\.create\(|\.chatCompletion\(/.test(p.code)) return outside(`Answer only with a JSON object with the ${word} ${names}.`, p); const talks = systemOf(p) || models(p).length || AGENT.test(p.code) || /\.(?:completions|messages|responses)\.create\(|\.chatCompletion\(|\bgenerate_?[cC]ontent\(|orchestration_v2/.test(p.code);
    if (b === 'test' || b === 'mcp' || (!talks && b !== 'text')) return /\b(?:mode|structured|schema)\b/i.test(q0) || new RegExp(`\\b(?:${MODEL})\\b`, 'i').test(q0) ? (['', 'ml'].includes(b) ? `${N.none(p)}, so there is no answer that could be JSON. ${N.offer(p)}` : '') : bareJson(p);
    if (/\bresponse_format\b|with_structured_output|withStructuredOutput|\bjson\.loads\(|\bJSON\.parse\(/.test(p.code)) { const l = p.rd.rows.find(r => /\bresponse_format\b|with_structured_output|withStructuredOutput|\bjson\.loads\(|\bJSON\.parse\(/.test(r.t)); return `The program asks for JSON already, in line ${l ? l.a : 1}.`; }
    const s = structured(p, keys); if (s) return s; const live = LIVES(p); const q = js ? "'" : '"';
    const end = (c, n1, more) => { const r = live ? null : parsed(c, p); let x = r ? r.c : c; if (!js && (r || live)) x = r ? addPy(x, 'import json') : x; const how = js ? 'JSON.parse' : 'json.loads';
      return reply(LEADJ, p, x, [n1, r && r.fn ? `${tick(r.fn)} returns ${js ? 'an object' : 'a dictionary'} now: ${tick(js ? `(await ${r.fn}(…)).${keys[0]}` : `${r.fn}(…)["${keys[0]}"]`)} is the text.` : live ? `The answer is still a text here${/["']assistant["']/.test(p.code) ? ', because the model gets it back in the next round' : ', because it comes in pieces'}. When it is complete, ${tick(`${how}(answer)`)} makes ${js ? 'an object' : 'a dictionary'} out of it.` : r ? '' : `${tick(`${how}(…)`)} makes ${js ? 'an object' : 'a dictionary'} out of the text of the answer.`, more]); };
    // SAP's orchestration service takes a schema, so no sentence is needed
    if (js && /\btemplate\s*:\s*\[/.test(p.code) && /\bOrchestrationClient\b/.test(p.code)) { const m = /\bprompt\s*:\s*\{/.exec(p.code); if (m) { const i = m.index + m[0].length - 1, j = close(p.code, i), pad = /^[ \t]*/.exec(p.code.slice(p.code.lastIndexOf('\n', i) + 1))[0]; const inside = p.code.slice(i + 1, j), deeper = x => (/^[ \t]*\n/.test(inside) ? x : x.replace(/\n(?=[^\n])/g, '\n  ')); const c = `${p.code.slice(0, i + 1)}\n${pieces(inside).map(x => `${pad}  ${deeper(x)},`).join('\n')}\n${pad}  response_format: {\n${pad}    type: 'json_schema',\n${pad}    json_schema: { name: 'answer', strict: true, schema },\n${pad}  },\n${pad}${p.code.slice(j)}`; return end(atTop(c, `const schema = ${schemaOf(keys, true, q)};`, p), '`schema` describes the JSON; change the fields there. With `strict` the model keeps to it.'); } }
    if (!js && /orchestration_v2/.test(p.code) && /\bTemplate\(/.test(p.code)) { let c = G.addArg(p.code, 'Template', 'response_format=ResponseFormatJsonSchema(\n    json_schema=JSONResponseSchema(name="answer", schema=schema, strict=True)\n)', false); if (c) { const at = c.indexOf('response_format=ResponseFormatJsonSchema('), i = close(c, c.lastIndexOf('Template(', at) + 8), a = c.lastIndexOf('Template(', at) + 9; c = `${c.slice(0, a)}\n${pieces(c.slice(a, i)).map(x => x.split('\n').map(l => `    ${l}`).join('\n')).join(',\n')},\n${c.slice(i)}`; c = M.importInto(c, 'gen_ai_hub.orchestration_v2', ['JSONResponseSchema', 'ResponseFormatJsonSchema']); return end(atTop(c, `schema = ${schemaOf(keys, false, '"')}`, p), '`schema` describes the JSON; change the fields there. With `strict` the model keeps to it.'); } }
    const open = !isClaude(p.code) && /\.chat\.completions\.create\(/.test(p.code), t = open ? `Answer with a JSON object with the ${word} ${names}.` : `Answer only with a JSON object with the ${word} ${names}, without any other text.`;
    const old = systemOf(p); let c = old ? (old.from < 0 ? '' : rewritten(p, old, joined(old.text, t).text)) : (asFirst(t, p) || {}).c; if (!c) return '';
    if (open) { const l = [...c.matchAll(/(?<![\w.])([\w.]+\.chat\.completions\.create)\(/g)].reverse(); l.forEach(m => { const x = G.addArg(c.slice(m.index), m[1], js ? "response_format: { type: 'json_object' }" : /\*\*\w+\s*$/.test(c.slice(m.index + m[0].length, close(c, m.index + m[0].length - 1))) ? '' : 'response_format={"type": "json_object"}', js); if (x && !/, \)/.test(x.slice(0, 200))) c = c.slice(0, m.index) + x; }); }
    return end(c, open ? 'With `response_format` the answer is always valid JSON. This works only when the word JSON stands in the messages, so the system message names it together with the keys.' : `The keys stand in the system message; change them there. This is only a request: when the model writes other words around the JSON, ${tick(js ? 'JSON.parse' : 'json.loads')} stops with an error.`, isClaude(p.code) ? 'Safer with Claude: describe the JSON as a tool with an `input_schema`, then the answer has this form.' : '');
  };

  // the entries of the JSON that the model of a program gives back: from the class, the schema or the sentence for the model
  F.answerKeys = p => {
    const c = p.code; if (!/\bresponse_format\b|with_structured_output|withStructuredOutput|\bjson\.loads\(|\bJSON\.parse\(/.test(c)) return []; const cls = (/with_structured_output\((\w+)|response_format\s*=\s*([A-Z]\w+)\b(?!\()/.exec(c) || []).slice(1).find(Boolean);
    const body = cls && new RegExp(`^class ${esc(cls)}\\([^)]*\\):\\n((?:[ \\t]+.*\\n?)+)`, 'm').exec(c); if (body) return [...body[1].matchAll(/^[ \t]+(\w+)\s*:/gm)].map(m => m[1]);
    const need = /["']?required["']?\s*:\s*\[([^\]]*)\]/.exec(c); if (need) return [...need[1].matchAll(/["'](\w+)["']/g)].map(m => m[1]);
    const said = /\bkeys? ((?:\\?["']\w+\\?["'](?:, and |, | and )?)+)/.exec(textsIn(c.replace(/`/g, '"')) || ''); return said ? [...said[1].matchAll(/["'](\w+)\\?["']/g)].map(m => m[1]) : [];
  };
  const READS = rx('(?:how (?:do|can|could|should|would) (?:i|we|you)|how to)\\s+(?:now )?(?:read|use|get|access|take|handle|work with|print|show|extract|reach|parse)\\s+(?:only |just |out |at )*(?:the |its |my |a |each |one |single )*(\\w+)(?:\\s+(?:now|then|out|separately|alone|again|of it|from it|(?:from|of|in|out of|with) (?:the |this |my )?(?:json|answer|result|response|object|dictionary|python|javascript|code|program)))*');
  const readsJson = (q, p) => {
    const m = READS.exec(q), keys = m ? F.answerKeys(p) : []; if (!keys.length) return ''; const w = m[1].toLowerCase(), all = /^(?:answers?|results?|json|fields?|keys?|values?|data|texts?|responses?|objects?|dictionary|repl(?:y|ies)|entries|entry)$/.test(w); if (!all && !keys.includes(w)) return '';
    const js = jsCode(p), l = keys.includes(w) && w !== 'answer' ? [w] : keys, k = X.kindOf(p), show = v => (js ? `console.log(${v});` : `print(${v})`);
    if (k === 'web') return `Whoever calls the service gets the entries by their names. In JavaScript:\n\n${fence('js', `const data = await response.json();\n${l.map(x => `console.log(data.${x});`).join('\n')}`)}\n\nIn Python:\n\n${fence('python', `data = response.json()\n${l.map(x => `print(data["${x}"])`).join('\n')}`)}`;
    if (LIVES(p)) return `The answer is still a text. When it is complete, make ${js ? 'an object' : 'a dictionary'} out of it:\n\n${fence(p.tag, js ? `const data = JSON.parse(answer);\n${l.map(x => show(`data.${x}`)).join('\n')}` : `import json\n\ndata = json.loads(answer)\n${l.map(x => show(`data["${x}"]`)).join('\n')}`)}`;
    const fn = M.ownFns(p).find(n => { const f = X.insideOf(n, p); return f && f.body.some(r => /\bjson\.loads\(|\bJSON\.parse\(|\.model_dump\(|with_structured_output|structured_llm/.test(r.t)); }), wait = fn && new RegExp(`async (?:def|function) ${fn}\\b|${fn}\\s*=\\s*async\\b`).test(p.code);
    const has = fn && new RegExp(`(?<!def |function |[\\w.])${fn}\\((?:[^()]|\\([^()]*\\))*\\)`).exec(p.rd.rows.filter(r => !r.deep).map(r => r.t).join('\n')), call = has ? has[0] : fn ? X.callOf(fn, p) : ''; const get = wait ? (js ? `await ${call}` : `asyncio.run(${call})`) : call;
    if (fn && js) return `${tick(fn)} gives back an object, and each entry has its name:\n\n${fence(p.tag, `const { ${l.join(', ')} } = ${get};\n${l.map(show).join('\n')}`)}\n\nOr only one of them: ${tick(wait ? `(${get}).${l[0]}` : `${get}.${l[0]}`)}`;
    if (fn) return `${tick(fn)} gives back a dictionary, and each entry has its name:\n\n${fence('python', `result = ${get}\n${l.map(x => show(`result["${x}"]`)).join('\n')}`)}\n\n${tick(`result.get("${l[0]}", "")`)} gives an empty text instead of an error when the entry is missing.`;
    return `Each entry has its name:\n\n${fence(p.tag, l.map(x => show(js ? `answer.${x}` : `answer["${x}"]`)).join('\n'))}`;
  };

  /* ---------- "Remove the system message" ---------- */
  const REMOVE = [rx(`(?:remove|delete|drop|cut|take out|take away|leave out|throw out|get rid of|skip|undo)\\s+(?:the |its |my |this |that |again )*${PART}(?: again| completely)?`), rx(`(?:i |we )?(?:don't|do not) (?:want|need|use) (?:a |the |any )?${PART}(?: any ?more)?`), rx(`(?:make it |do it )?without (?:a |the |any )?${PART}`)];
  const OPENS = { '{': '}', '(': ')', '[': ']' };
  // from the bracket that opens before `at` to the one that closes, with the comma behind it
  const entryAt = (c, at) => { let i = at; while (i >= 0 && !OPENS[c[i]]) i--; if (i < 0) return null; const j = close(c, i); if (j < 0) return null; const before = /(?:new )?SystemMessage$/.exec(c.slice(0, i)); return [before ? i - before[0].length : i, j + 1]; };
  const cutOut = (c, a, b) => {
    const comma = /^\s*,/.exec(c.slice(b)); let i = a, j = b + (comma ? comma[0].length : 0); const line = c.lastIndexOf('\n', a - 1) + 1, rest = /^[ \t]*(?:\n|$)/.exec(c.slice(j));
    if (!c.slice(line, a).trim() && rest) { i = line; j += rest[0].length; } else if (comma) j += /^[ \t]*/.exec(c.slice(j))[0].length; else i -= (/,\s*$/.exec(c.slice(0, a)) || [''])[0].length;
    return `${c.slice(0, i)}${c.slice(j)}`;
  };
  const without = p => {
    const old = systemOf(p); if (!old) return N.brain(p) === 'text' ? 'The program has no system message: it sends only the question to the model.' : F.wishMisfit('change the system message to "x"', p); const c = p.code, js = jsCode(p); let at = null;
    PLACES.some((re, k) => { const m = [...c.matchAll(re)].filter(x => !/^(?:None|null|undefined|true|false|str|string)$/i.test(x[1])).pop(); if (!m) return false; at = k < 3 ? entryAt(c, k === 0 ? m.index : m.index + m[0].length - m[1].length - 1) : [m.index + (/^\b(?:create)/i.test(m[0]) ? m[0].lastIndexOf('prompt') : 0), m.index + m[0].length]; return true; });
    if (!at) return ''; if (old.call) return `The text stands in the call of ${tick(old.call)}, in line ${old.line}. It is easiest to put another one there: say "Change the system message to: Answer in German."`; let t = c;
    // the constant with the text goes as well when nothing else needs it
    const name = old.name && old.from >= 0 && (c.match(new RegExp(`(?<![\\w.])${esc(old.name)}\\b`, 'g')) || []).length === 2 ? old.name : ''; const first = name ? c.lastIndexOf('\n', old.from) + 1 : -1;
    const gone = x => { let j = old.from + old.value.length; j += /^;?[ \t]*\n?\n?/.exec(x.slice(j))[0].length; return `${x.slice(0, first)}${x.slice(j)}`; };
    if (name && first > at[0]) t = cutOut(gone(t), at[0], at[1]); else { t = cutOut(t, at[0], at[1]); if (name) t = gone(t); }
    t = t.replace(/([=:([,]\s*)\[\s*\n\s*\]/g, '$1[]'); if (!/\bSystemMessage\(/.test(t)) t = t.replace(/^from [\w.]+ import SystemMessage\n/m, '').replace(/(\bimport\b[^\n]*(?:\([^)]*)?)\bSystemMessage,\s*/, '$1').replace(/,\s*SystemMessage\b(?=[^\n]*(?:\n|\)))/, '');
    return reply('Here is the program without a system message', p, js ? t : t.replace(/^\n+/, ''), ['The model then answers as it was trained: in the language of the question, and mostly with more words.', name && `${tick(name)} is gone too, because nothing uses it any more.`]);
  };

  /* ---------- "Make it more creative", "Always the same answer" ---------- */
  const ITS = `(?:(?:make|let|have) (?:${WHO}|${TEXTS})(?: be| sound| become)? |(?:${WHO}|${TEXTS}) (?:should|must) (?:be|become) |be |i (?:want|need|would like) )?(?:a bit |much |a little |far |even )?`;
  const LIVELY = rx(`${ITS}(?:more (?:creative|random|varied|surprising|imaginative|original|diverse|inventive)|less (?:predictable|deterministic|repetitive|boring))(?: answers?)?`), STEADY = [rx(`${ITS}(?:less (?:creative|random|varied|imaginative)|(?:more )?(?:deterministic|predictable|stable|consistent|reproducible|repeatable))(?: answers?)?`),
    rx(`(?:(?:${TEXTS}|${WHO}) .*|i (?:always )?(?:want|need|would like|expect) .*|always .*|give me .*|make .*)?\\b(?:always )?the same (?:answers?|results?|output|reply)(?: (?:each|every) time| always| for the same question)?`), rx(`${TEXTS} (?:are|is|look|change|differ|vary)(?: always)?(?: different| another one)? (?:every|each) time`)];
  const heat = (q, p) => {
    const up = LIVELY.test(q), down = !up && !/^(?:why|does|do|is|are|can|will|what|how)\b/i.test(q) && STEADY.some(r => r.test(q)); if (!up && !down) return ''; if (N.brain(p) !== 'text') return up || N.brain(p) === 'elsewhere' ? F.wishMisfit(`set the temperature to ${up ? '0.9' : '0'}`, p) : ''; const t = change(`set the temperature to ${up ? '0.9' : '0'}`, p); if (!t) return '';
    const known = /says how freely the model|more varied and surprising/.test(t); return !/^`temperature` is now/.test(t) || (up ? /more varied and surprising/ : /same question nearly always/).test(t) ? t : `${t}\n\n${up ? (known ? 'So the answers bring more ideas, and also more mistakes.' : 'A high temperature lets the model choose rarer words more often: more ideas, and also more mistakes.') : `${known ? 'So' : 'With `0` the model nearly always takes the most likely word, so'} the same question gives nearly the same answer. A guarantee it is not.`}`;
  };

  /* ---------- "Change the question to …" when no question stands in the program ---------- */
  const SAMPLE = /How many leave days do I have\?|The printer does not work\./g;
  const noQuestion = (q0, p) => {
    const w = P.wantedText(q0, p), kind = w && w.kind.trim().toLowerCase(); if (!w || !/^(?:(?:user |first )?(?:question|prompt|message|request))$/.test(kind) || P.textAt(kind, p)) return ''; const b = N.brain(p), k = X.kindOf(p), js = jsCode(p), c = p.code, lineOf = re => (p.rd.rows.find(r => re.test(r.t)) || {}).a;
    if (b === 'vector') return `This program makes vectors and asks no question. ${N.offer(p)}`; if (['', 'ml', 'mcp', 'test'].includes(b)) return `${N.none(p)}, so there is no ${kind.split(' ').pop()} in it. ${N.offer(p)}`;
    if (k === 'web') { const t = X.call(p).replace(SAMPLE, JSON.stringify(w.to).slice(1, -1).replace(/'/g, "'\\''")); return `The ${kind} comes with each request, it does not stand in the program. ${t}`; }
    const field = lineOf(/\bst\.(?:chat_input|text_input|text_area)\(/), asks = lineOf(/\binput\(|\.question\(|\bprompt\(/); if (field) return `The ${kind} comes from the input field of the page, in line ${field}: type ${tick(w.to)} there.`;
    if (asks) return `The program asks for the ${kind} while it runs, in line ${asks}. Type ${tick(w.to)} there.`;
    // a text with a gap: the whole text is new, and the value for the gap is not needed any more
    const g = new RegExp(`(?:["']?role["']?\\s*:\\s*["']user["']\\s*,\\s*["']?content["']?\\s*:\\s*|\\bUserMessage\\(\\s*(?:content\\s*=\\s*)?)(${STR})`).exec(c), names = g ? [...g[1].matchAll(/\{\{\??(\w+)\}\}/g)].map(m => m[1]) : [];
    const v = /(?:\{\s*placeholderValues\s*:\s*\{([^{}]*)\}\s*,?\s*\}|\bplaceholder_values\s*=\s*\{([^{}]*)\}\s*,?\s*)/.exec(c), values = v ? pieces(v[1] || v[2] || '') : [];
    if (names.length && v && values.length && values.every(x => new RegExp(`:\\s*(?:${STR}|-?[\\d.]+)$`).test(x.trim()))) {
      const at = g.index + g[0].length - g[1].length; const parts = [[at, at + g[1].length, quoted(w.to, js, p)], [v.index, v.index + v[0].length, '']].sort((x, y) => y[0] - x[0]); const t = parts.reduce((s, [i, j, x]) => s.slice(0, i) + x + s.slice(j), c);
      return reply(`Here is the program with the new ${kind}`, p, t, [`The old one had a gap for ${names.map(tick).join(' and ')}. The new one has none, so the value is gone too.`]);
    }
    // a prompt around a text of the program: "Classify this ticket …: {ticket}"
    const inside = new RegExp(`(?:f|\\$)?(["'\`])(?:(?!\\1)[^\\\\\\n]|\\\\.)*\\{\\{?\\??(\\w+)\\}\\}?(?:(?!\\1)[^\\\\\\n]|\\\\.)*\\1`).exec(c), n = inside && inside[2];
    const fn = X.mainFn(p); if (n && !/^(?:question|query|prompt|text|message|q)$/.test(n) && P.textAt(n.replace(/_/g, ' '), p)) return `The prompt of this program is made around ${tick(n)}, in line ${lineAt(c, inside.index)}: ${tick(inside[0].replace(/\s+/g, ' ').slice(0, 120))}. Say "Change the ${n.replace(/_/g, ' ')} to …", then it gets another text.`;
    // the question is made from the data of the program: ask(book.title)
    const made = p.rd.rows.map(r => [r, /(?<!def |function |[\w.])((?:llm\.(?:a?invoke|stream)|(?:client|chain|agent)\.\w+|ask)\()\s*([A-Za-z_][\w.[\]"']*)\s*\)/.exec(r.t)]).find(x => x[1] && !/^(?:question|query|prompt|text|message|messages|q)$/.test(x[1][2]));
    if (made && !(fn && new RegExp(`(?:def|function) ${fn}\\b`).test(c))) return `The question comes from the data, in line ${made[0].a}: ${tick(made[1][0])}. With ${tick(`${made[1][1]}${quoted(w.to, js, p)})`)} there, the model gets the same question each time.`;
    if (!fn || p.rd.rows.some(r => !r.deep && new RegExp(`(?<!def |function |[\\w.])${fn}\\(`).test(r.t))) return ''; const call = X.callOf(fn, p).replace(/(["'])(?:(?!\1)[^\\\n]|\\.)*\1/, () => quoted(w.to, js, p)); if (!call.includes(w.to)) return ''; const wait = new RegExp(`async (?:def|function) ${fn}\\b|${fn}\\s*=\\s*async\\b`).test(c);
    const line = js ? `console.log(${wait ? 'await ' : ''}${call});` : wait ? `print(asyncio.run(${call}))` : `print(${call})`, t = `${c.trimEnd()}\n${js ? '' : '\n'}\n${line}`;
    return reply(`Here is the program with this ${kind}`, p, wait && !js ? addPy(t, 'import asyncio') : t, [`The program had only the function ${tick(fn)}. The ${kind} stands where the function is called, in the last line.`]);
  };

  F.programChange = (q0, p) => {
    if (!p.rd || p.rd.lang === 'java') return change(q0, p) || (p.rd ? noQuestion(q0, p) : ''); const q = String(q0).replace(/[\s.?!]+$/, '').replace(LEAD, '').replace(HERE, '');
    if (/\b(?:json|structured)\b/i.test(q) && q.length < 160 && !FILE.test(q) && (JSONWISH.some(r => r.test(q)) || (ASJSON.test(q) && (N.brain(p) === 'text' || p.at >= p.all.length - 2)))) { const t = asJson(q, p); if (t) return t; }
    const asks = String(q0).replace(/[\s.?!]+$/, '').replace(/^(?:and|so|but|then) /i, ''), t = readsJson(asks, p) || (REMOVE.some(r => r.test(q)) && without(p)) || heat(q, p); if (t) return t;
    const w = wish(q0); return (w && withSystem(w, p)) || noQuestion(q0, p) || change(q0, p);
  };
  F.promptWish = wish;

  // behind an answer about the system message the next message can be its text alone: "You are an HR assistant", "In German please"
  const TOLD = /^(?:Here is the program with(?:out)? (?:a|the new) system message|Here is the program with this rule|The program has (?:a role|a system message|no system message)|The system message (?:says|comes))/;
  const alone = raw => {
    const q = String(raw).trim().replace(/^(?:and|but|now|then|also|please)\s+/i, '').replace(/[\s.!]+$/, ''); if (!q || q.length > 200 || /[?\n]/.test(raw)) return null; let m = /^you(?:'re| are) (.+)$/i.exec(q);
    if (m) return isPerson(m[1]) ? { text: role(m[1]) } : null; m = rx(`(?:only |always )?in (${LANG})(?: only)?(?: please)?`).exec(q); if (m) return { text: `Answer in ${cap(m[1].toLowerCase())}.` };
    const t = /^(?:answer|reply|respond|speak|be|never|always|do not|don't|only)\b/i.test(q) && rule(q.replace(/ please$/i, '')); return t ? { text: t } : null;
  };
  const next = F.programNext;
  F.programNext = (raw, hist) => {
    const said = (hist || []).filter(m => m && m.role === 'assistant').pop(), w = said && TOLD.test(String(said.content || said.text || '')) ? alone(raw) : null; const p = w && X.last(hist); if (!p) return next(raw, hist);
    if (p.rd === undefined) p.rd = X.read(p.code, p.lang); return (p.rd && p.rd.lang !== 'java' && withSystem(w, p)) || next(raw, hist);
  };

  // the two ways to get short answers
  if (F.VS) F.VS.unshift([/^(?:the |a )?(?:system (?:message|prompt)|(?:sentence|rule) (?:about the length|in the system message))$/, /^(?:the |a )?(?:small |low )?`?max[_ ]?(?:completion[_ ]|output[_ ])?tokens`?$/, 'A sentence in the system message', '`max_tokens`', ['What it does|the model plans a short answer|the answer stops when the number is reached', 'The end|a whole sentence|often in the middle of a word; `finish_reason` is then "length"', 'How exact|roughly: "at most two sentences" can become three|exact, counted in tokens', 'Good for|the length that people like to read|a lid on the costs'], 'the answers are too long for the reader', 'you want to be sure that no answer gets very expensive', 'Take both: the sentence for the length, and `max_tokens` well above it, so that it is reached only when something goes wrong.']);
})();
