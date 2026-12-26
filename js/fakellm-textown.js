/* The practice chat: texts of a special kind.
   An invitation, a complaint, a request, a reply, a guide with steps, a poem, a story and an advertising text need answers of their own
   for many wishes: a poem has no deadline, and an invitation is convincing when it says who comes and how long it takes.
   There is one table per kind, with one entry per wish. A wish without an entry stays with the general rules (js/fakellm-textchat.js).
   What nobody has told us stands in brackets: "[time]", "[order number]". */
(() => {
  const F = FakeLLM, K = F.textKit, W = F.wordingKit, Q = F.textAskKit, { cap, count, low, bare, dot, uniq, and, list } = W;
  // { 'shorter half': d => …, longer: d => … } becomes a map with one row per name
  const table = rows => new Map(Object.entries(rows).flatMap(([names, run]) => names.split(' ').map(n => [n, run])));
  const join = (...parts) => parts.flat().filter(Boolean).join('\n\n'), words = (...parts) => parts.flat().filter(Boolean).join(' ');
  const numbered = l => l.map((s, i) => `${i + 1}. ${s}`).join('\n');

  /* ---------- the name of a wish ---------- */
  const READER = [['child', /\b(?:child(?:ren)?|kids?|year[- ]?olds?)\b/i], ['new', /\b(?:new (?:colleague|employee|team|joiner|starter|hire)\w*|newcomers?|trainees?|interns?|students?|apprentices?)\b/i], ['boss', /\b(?:boss|manager|management|ceo|board|director|supervisor|lead)\b/i], ['customer', /\b(?:customers?|clients?|guests?|visitors|public|website)\b/i], ['easy', /\b(?:beginners?|lay(?:men|people)|non-?experts?|grand\w+)\b/i], ['expert', /\b(?:experts?|specialists?|developers?|engineers?|professionals?)\b/i], ['team', /\b(?:team|colleagues?|co-?workers?|department|everybody)\b/i]];
  const reader = ins => `for:${(READER.find(([, re]) => re.test(ins)) || [''])[0]}`;
  const keyOf = w => {
    const ins = w.ins || ''; let key = w.name;
    if (key === 'wording') { key = W.rowOf(ins); if (key === 'words') key = 'other'; }
    if (key === 'ask') return `q:${(Q.which(ins) || [''])[0]}`;
    if (/^(?:reader|newcomer|team|for)$/.test(key)) return reader(ins);
    if (key === 'tense') return `tense:${((/\b(?:past|present|future)\b/i.exec(ins) || [''])[0]).toLowerCase()}`;
    return key === 'title' && w.gives === 'text' ? 'addtitle' : key;
  };
  const NUMBER = /\b(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i, number = ins => { const m = NUMBER.exec(ins || ''); return m ? F.toN(m[1]) || +m[1] || 0 : 0; };
  const several = l => c => { const n = c.n || (/s\b(?: ideas)?\W*$/i.test(c.ins) ? 3 : 1); return n < 2 ? l[0] : numbered(l.slice(0, n)); };
  // versions of the same text, as the general rules write them, so that "Use version 2" works
  const versions = (l, n) => l.slice(0, Math.max(2, n || 2)).map(([name, t], i) => `**Version ${i + 1}, ${name}:**\n${t}`).join('\n\n');
  // the longest one that has at most n words
  const fitting = (l, n) => [...l].sort((a, b) => count(b) - count(a)).find(t => count(t) <= n) || '';
  // the first one that is clearly shorter than what the person sees now
  const below = (st, l) => l.find(t => count(t) < 0.9 * count(st.body)) || '';
  // the first one that the person has not seen yet
  const fresh = (st, l) => l.find(t => !st.all.some(a => W.same(a, F.bareText(t).body))) || '';
  // a text without mistakes: what would help it more
  const spelled = (st, tips) => (F.proof(st.body).changes.length ? '' : `I found no mistakes in spelling and grammar. These points would help the text more:\n\n${list(tips.slice(0, 3))}`);

  /* ---------- days, hours and places ---------- */
  const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)', WEEKDAY = '(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';
  const DATE = `(?:(?:[Nn]ext |[Tt]his )?${WEEKDAY}(?:,? (?:the )?\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}|,? ${MONTH} \\d{1,2})?(?:,? \\d{4})?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}(?: \\d{4})?|${MONTH} \\d{1,2}(?:, \\d{4})?|[Tt]omorrow|[Tt]onight|[Tt]oday)`, DAY = new RegExp(`\\b(${DATE})\\b`);
  const CLOCK = "\\d{1,2}(?::\\d\\d)?(?: ?(?:am|pm|o'clock))?", HOUR = new RegExp(`\\b(?:at|from) (${CLOCK}(?: (?:to|until|till) ${CLOCK})?)(?![\\d]|\\.\\d)`, 'i');
  const label = (t, name) => (new RegExp(`^[ \\t]*(?:[-*•][ \\t]+)?\\**${name}:\\**[ \\t]*(.+)$`, 'im').exec(t) || [])[1] || '';
  const onDay = day => (!day ? '' : /^(?:next|this|tomorrow|tonight|today)\b/i.test(day) ? low(day) : `on ${day}`);
  const inPlace = p => (!p ? '' : /^online$/i.test(p) ? 'online' : `${/^\[|^(?:the|our|my|room|building|hall)\b/i.test(p) || !/\d$/.test(p) ? 'in' : 'at'} ${/^(?:The|Our|My)\b/.test(p) ? low(p) : p}`);

  /* ---------- an invitation ---------- */
  const INVITES = /\b(?:invite you(?: all)? to|you(?: are|['’]re)(?: \w+){0,2} invited to|join us (?:for|at)|you are(?: \w+)? welcome (?:to|at))\s+(.+)$/i;
  const EVENT = /^((?:(?:an?|the|our|my|this) )?[^,.!?;:]+?)(?= (?:on|at|in|this|next|tomorrow|today|tonight|from|where|which|that|and|by|before|after|because|when)\b|[,.!?;:]|$)/i;
  const ANSWER = /\b(?:let (\p{L}+) know|(?:tell|write to|call) (\p{L}+)|answer|reply|respond|register|sign up)\b/iu;
  const SORT = [['food', /\b(?:lunch|dinner|breakfast|barbecue|picnic|brunch|pizza|coffee)\b/i], ['party', /\b(?:party|celebration|birthday|wedding|anniversary|festival)\b/i], ['work', /\b(?:workshop|training|meeting|webinar|seminar|course|talk|demo|conference|session|call|kick-?off)\b/i]];
  // "We are having a barbecue on Saturday. Can you come?": an invitation without this word
  const COMES = /\b(?:if|whether) you(?:['’]re| are| can(?:not|['’]t)?| could| will| would like to| want to)? (?:com(?:e|ing)|join(?:ing)?|attend(?:ing)?|(?:be )?there|make it)\b|\b(?:can|could|will|would|do) you (?:all )?(?:like to |want to |be able to )?(?:come|join|attend|make it|be there)\b(?! (?:and|to) \w+ (?:it|at|the|this|with)\b)|\b(?:everybody|everyone|you|all)(?:['’]re| is| are)(?: all)? welcome\b|\bhope (?:to see you|you can (?:come|join|make it))\b/i;
  const HOST = "(?:we|I)(?:['’](?:re|m|ll)| are| am| will| would like to| want to)?(?: going to| planning to)?", HOSTS = new RegExp(`^(?:[^,.:;]{0,40},? )?${HOST} (?:have|having|organi[sz]e|organi[sz]ing|host|hosting|hold|holding|plan|planning|give|giving|throw|throwing|meet for|meeting for)\\s+(.+)$`, 'i');
  const PARTY = new RegExp(`^(?:[^,.:;]{0,40},? )?${HOST} celebrat(?:e|ing)\\s+(.+)$`, 'i'), THERE = /^(?:[^,.:;]{0,40},? )?there (?:is|will be)\s+(.+)$/i, TAKES = /^((?:our|the|my) [^,.:;]{3,50}?) (?:is|will be|takes place|will take place|starts|begins) (?=(?:on|at|in|next|this|tomorrow)\b)/i;
  const party = x => (/ with /i.test(x) ? x.replace(/^(.+?)( with .+)$/i, (y, a, b) => party(a) + b) : /\bwedding$/i.test(x) ? x : /\b(?:birthday|anniversary|retirement|graduation)$/i.test(x) ? `${x} party` : /^(?:Christmas|Diwali|New Year|Easter|Eid|Halloween|carnival)\b/i.test(x) ? `a ${x} party` : `the celebration of ${x}`);
  // the event in the words of the text and as a name: "my birthday" and "my birthday party"
  const eventIn = (l, body) => {
    const cut = t => (EVENT.exec(t) || [])[1] || '', direct = l.find(s => INVITES.test(s)); if (direct) { const at = cut(INVITES.exec(direct)[1]).trim(); return at && { first: direct, at, what: at }; } if (!COMES.test(body)) return null;
    for (const s of l) {
      const p = PARTY.exec(s), h = p || HOSTS.exec(s) || THERE.exec(s) || TAKES.exec(s), at = h && cut(h[1]).trim(); if (at && (p || SORT.some(([, re]) => re.test(at)))) return { first: s, at, what: p ? party(at) : low(at) };
    }
    return null;
  };
  const NAMED = /^(?!(?:All|Everybody|Everyone|Team|Colleagues|Friends|Sir|Madam)\b)(?:(?:Mr|Mrs|Ms|Dr|Prof)\.? )?\p{Lu}\p{Ll}+/u;
  const readInvitation = t => {
    const x = F.textRead(t, ''), body = x.m ? x.m.body : t, l = body.split(/\n+/).filter(y => !/^[ \t]*(?:[-*•][ \t]+)?\**(?:When|Where)\b[^:\n]*:/i.test(y)).flatMap(y => F.sentencesOf(y));
    const event = eventIn(l, body); if (!event || count(event.at) > 9) return null;
    const { first, what } = event, name = what.replace(/^(?:an?|the|our|my|this)\s+/i, ''), rest = first.slice(first.indexOf(event.at) + event.at.length);
    const line = label(t, 'When'), day = (DAY.exec(line || rest) || DAY.exec(body.replace(/\bby [^.\n]+/g, '')) || [])[1] || '', at = line ? bare(line.replace(day, '').replace(/^[\s,]+/, '')) : (HOUR.exec(body) || [])[1] || ''; if (!day) return null;
    const place = bare(label(t, 'Where')) || (/\bonline\b/i.exec(rest) || [])[0] || ((/\b(?:in|at) ((?:the |our |my )?[\p{L}\d][^,.;!?\n]*)/u.exec(rest.replace(DAY, ' ').replace(HOUR, ' ')) || [])[1] || '').trim().replace(/\s+(?:on|at|from|by)$/i, '');
    const ask = l.find(s => s !== first && ANSWER.test(s)) || '', who = ANSWER.exec(ask) || [], until = (new RegExp(`\\b(?:by|until|before) (\\[[^\\]]+\\]|${DATE}\\b)`).exec(ask) || [])[1] || '';
    const also = ((/\b(?:if|whether) you (?:are coming|can come|will come|will attend|can attend|come)( and .+)$/i.exec(bare(ask)) || [])[1] || '').replace(/^ and if\b/, ' and whether'), f = x.m ? F.formKit.frame(x) : { hi: 'Hi everybody,', bye: 'Best regards,\n[Your name]' };
    const d = { a: what, the: `the ${name}`, name: cap(name), day, hour: at, place, until, me: who[1] || who[2] || 'me', also, hi: f.hi || 'Hi everybody,', bye: f.bye, from: f.bye.split('\n').pop(), subject: x.m && x.m.subject, body: x.m && x.m.body, framed: !!x.m, listed: !!line, one: x.m && NAMED.test(x.m.to) }, to = bare(d.hi.replace(/^(?:dear|hi|hello|hey|good \w+)\s*/i, ''));
    d.guests = /^team$/i.test(to) ? 'the whole team' : /^(?:dear )?colleagues$/i.test(to) ? 'all colleagues' : /^(?:|all|everyone|folks|guys|there)$/i.test(to) ? 'everybody' : to;
    d.on = onDay(day); d.at = at ? `${/^(?:from|\[)/.test(at) || !/ (?:to|until|till) /.test(at) ? 'at' : 'from'} ${at}` : ''; d.in = inPlace(place); d.all = words(d.on, d.at, d.in); d.we = /\b(?:we|our|us)\b/i.test(`${first} ${ask}`);
    d.too = also.replace(/^ and /, ', also '); d.sign = (/\b(register|sign up)\b/i.exec(ask) || [''])[0].toLowerCase(); d.spot = /^(?:the|our|my)\b/i.test(place) ? d.in : place;
    // "our summer party is on Friday", but "there is a team lunch on Friday"
    d.own = !/^an?\b/i.test(what); d.is = d.own ? `${cap(what)} is ${d.on}` : `There is ${what} ${d.on}`; d.to = d.own ? d.the : what; d.sort = (SORT.find(([, re]) => re.test(name)) || ['other'])[0]; d.more = l.filter(s => s !== first && s !== ask && !(COMES.test(s) && count(s) < 9) && !/^(?:many )?thanks?\b|\blook forward\b|\bif you have (?:any )?questions\b/i.test(s)); return d;
  };
  const lines = d => (d.listed ? `- **When:** ${cap(d.day)}${d.hour ? `, ${d.hour}` : ''}${d.place ? `\n- **Where:** ${cap(d.place)}` : ''}` : ''), ifNot = d => (d.listed ? '' : ` ${d.all}`), by = d => (d.until ? ` by ${d.until}` : '');
  const tell = (d, how = '') => (d.sign ? `${d.sign}${by(d)}` : `tell ${d.me}${by(d)}${how ? ` ${how}` : ''}`);
  const come = (d, how = 'whether you can come') => `Please ${tell(d, how)}${d.sign ? d.too : d.also}.`, title = d => `${d.name} ${d.on}`, extra = d => d.more.map(dot).join(' ');
  const writer = d => (/^(?:me|us)$/.test(d.me) ? 'the writer' : d.me), telling = d => (d.sign ? `${cap(d.sign)}${by(d)}` : `Tell ${writer(d)}${by(d)} whether you can come${d.also}`);
  // greeting and closing stay away when the text of the person has none
  const mail = (d, subject, ...text) => (d.framed ? join(d.subject ? `**Subject:** ${subject}` : '', d.hi, text, d.bye) : join(text)), asMail = d => Object.assign({}, d, { framed: true });
  // the question or the request at the end of a short version
  const ends = d => (d.sign ? ` ${cap(tell(d))}.` : ` Can you come?${d.until ? ` Please answer${by(d)}.` : ''}`);
  const has = d => (d.own ? `${cap(d.a)} is` : `We have ${d.a}`);
  const INVITED = {
    two: d => `You are invited to ${d.a} ${d.all}. ${come(d)}`,
    short: d => mail(d, title(d), `You are invited to ${d.a} ${d.all}.${ends(d)}`),
    brief: d => mail(d, title(d), INVITED.tiny(d)),
    tiny: d => `${title(d)}${d.hour ? `, ${d.hour}` : ''}${d.spot ? `, ${d.spot}` : ''}.${ends(d)}`,
    formal: d => mail(Object.assign({}, d, { hi: d.one ? d.hi.replace(/^(?:hi|hello|hey)\b/i, 'Dear') : 'Dear colleagues,', bye: `Kind regards,\n${d.from}` }), `Invitation: ${title(d)}`, `It is a pleasure to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), d.sign ? come(d) : /^(?:me|us)$/.test(d.me) ? `${d.me === 'us' ? 'We' : 'I'} would be grateful if you could let ${d.me} know${by(d)} whether you will attend${d.also}.` : `Please let ${d.me} know${by(d)} whether you will attend${d.also}.`),
    friendly: d => mail(Object.assign({}, d, { hi: d.hi.replace(/^(?:dear|hello)\b/i, 'Hi'), bye: `Cheers,\n${d.from}` }), `${title(d)}: are you in?`, `${has(d)}${d.listed ? ` ${d.on}` : ifNot(d)}, and it would be great to have you there!`, lines(d), extra(d), `Just ${tell(d, 'if you are coming')}${d.sign ? d.too : d.also.replace(/^ and whether/, ' and if')}. I look forward to it!`),
    other: d => mail(d, `You are invited: ${low(d.name)} ${d.on}`, d.own ? `${cap(d.a)} is ${d.listed ? d.on : d.all}, and you are invited.` : `${cap(d.on)} there is ${d.a}${d.listed ? '' : ` ${words(d.at, d.in)}`}, and you are invited.`, lines(d), extra(d), `Will you be there? Please ${tell(d)}${d.too}.`)
  };
  const AWAITS = { food: ['What there is to eat', 'for example the menu or the name of the restaurant'], party: ['What awaits you', 'for example music, food or a surprise'], work: ['What it is about', 'for example three topics'], other: ['What awaits you', 'the most interesting point'] };
  const places = d => [d.more.length ? '' : `- **${AWAITS[d.sort][0]}:** [${AWAITS[d.sort][1]}]`, /^from/.test(d.at) ? '' : `- **How long it takes:** [for example ${d.sort === 'party' ? 'until 10 pm' : 'one hour'}]`, d.sort === 'work' ? '- **What to bring:** [for example your laptop]' : '- **What it costs:** [for example nothing, the company pays]'].filter(Boolean).join('\n');
  const KIDS = { food: 'That means: people who work together sit down at one table and eat together.', party: 'That means: people meet, eat, talk and laugh together.', work: 'That means: people sit together, talk about their work and learn something new.', other: 'That means: people meet and do something together.' };
  const HURRY = { food: 'I have to book the table', party: 'I have to order food and drinks', work: 'I have to book the room', other: 'I have to know how many people come' };
  // "Webinar about RAG" → #Webinar #RAG, "Team lunch" → #TeamLunch
  const hashed = name => name.split(/ (?:about|on|for|with|of|in|to|at) /i).slice(0, 2).filter(t => count(t) < 4).map(t => `#${t.replace(/^(?:an?|the|our|my) /i, '').split(/\s+/).map(cap).join('').replace(/[^\p{L}\d]/gu, '')}`).join(' ');
  const PUBLIC = /\b(?:webinar|open (?:day|house)|concert|festival|exhibition|fair|conference|show|reading|market|meetup)\b/i;
  const JOKE = { food: 'P.S. There is no PowerPoint. Only plates.', party: 'P.S. Dancing is allowed, but nobody has to.', work: 'P.S. All questions are welcome, also the ones that you did not dare to ask last time.', other: 'P.S. Good mood is not required, but it helps.' };
  const hints = (d, st) => {
    const open = uniq((st.head + st.body).match(/\[(?:time|place|date)\]/g) || []);
    return [open.length && `**Fill in ${and(open)}.**`, !d.until && '**Name a day for the answer.** Without it many people answer late or never.', !d.more.length && `**Say what awaits the guests:** [${AWAITS[d.sort][1]}].`, `**Say ${/^from/.test(d.at) ? '' : 'how long it takes and '}${d.sort === 'work' ? 'what to bring' : 'who pays'}.** People ask this first.`].filter(Boolean);
  };
  const invitation = table({
    one: d => `You are invited to ${d.a} ${d.all}${!d.until ? '' : d.sign ? `, and you should ${d.sign} by ${d.until}` : `, and you should tell ${writer(d)} by ${d.until} whether you can come${d.also}`}.`,
    sentences: (d, c) => (c.n === 2 ? INVITED.two(d) : ''),
    words: (d, c) => (c.n < count(c.st.full) ? fitting([INVITED.short(d), INVITED.brief(d), INVITED.two(d), INVITED.tiny(d), `${title(d)}. Can you come?`, title(d)], c.n) : ''),
    'shorter half sum': (d, c) => below(c.st, [/\b(?:even|much|far|half|lot)\b/i.test(c.ins) ? INVITED.brief(d) : INVITED.short(d), INVITED.brief(d), INVITED.tiny(d), d.sign ? '' : `${title(d)}: can you come?`].filter(Boolean)),
    longer: d => join(mail(d, `Invitation: ${title(d)}`, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}. [One sentence about the reason, for example a finished project or a birthday]`, words(extra(d)), [lines(d), places(d)].filter(Boolean).join('\n'), come(d, `whether you can come${d.sort === 'food' && !d.also ? ' and whether there is something that you do not eat' : ''}`), 'I look forward to seeing you!'), 'The places in brackets are empty on purpose: only you know these facts. Take out what you do not need.'),
    'other another': (d, c) => fresh(c.st, [INVITED.other(d), INVITED.friendly(d), INVITED.short(d), INVITED.formal(d)]),
    versions: (d, c) => versions([['short', INVITED.short(d)], ['more formal', INVITED.formal(d)], ['friendlier', INVITED.friendly(d)], ['in other words', INVITED.other(d)], ['one sentence', INVITED.two(d)]], c.n),
    'tense:past': d => `An invitation speaks about something that is still to come, so the past tense does not fit to it. A look back would be another text: "Thank you all for coming to ${d.the} ${d.on}! [One sentence about how it was]"`,
    'tense:future': d => mail(d, `Invitation: ${title(d)}`, `${d.own ? `${cap(d.a)} will be ${d.listed ? d.on : d.all}` : `There will be ${d.a}${d.listed ? '' : ` ${d.all}`}`}, and I will be happy if you come.`, lines(d), extra(d), come(d)),
    active: (d, c) => swapped(c.st, /\byou are (?:\w+ )?invited to\b/i, `${d.we ? 'We' : 'I'} invite you to ${d.a}${ifNot(d)}.`),
    'formal polite': d => INVITED.formal(d),
    friendly: d => INVITED.friendly(d),
    direct: d => mail(d, title(d), `Please come to ${d.the} ${d.all}. ${cap(tell(d, 'whether you can make it'))}${d.sign ? d.too : d.also}.`),
    calm: () => 'An invitation that only names the event, the day and one question has no strong feelings in it, so the wording can stay.',
    personal: d => mail(d, `Invitation: ${title(d)}`, `[One line that only you can write, for example why you look forward to this ${d.sort === 'food' ? 'meal' : 'day'}]`, `I would like to invite you to ${d.a}${ifNot(d)}, and I would be very happy if you came.`, lines(d), extra(d), come(d)),
    urgent: d => mail(Object.assign({}, d), `Please answer today: ${low(d.name)} ${d.on}`, `I still need your answer for ${d.the}${d.listed ? ` ${d.on}` : ifNot(d)}, because [the reason, for example: ${HURRY[d.sort]}].`, lines(d), `Can you come? Please ${d.sign ? `${d.sign} today` : `tell ${d.me} today by [time]`}.`),
    convince: d => join(mail(d, `${title(d)}: [the best reason to come]`, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}. Three good reasons to come:`, `- [What is special, ${AWAITS[d.sort][1]}]\n- [${d.one ? 'What it brings them, for example an answer to a question that has been open for a while' : 'Who comes, for example the whole team and the new colleagues'}]\n- [${/^from/.test(d.at) ? 'What it costs, for example nothing, because' : 'How long it takes and what it costs, for example one hour, and'} the company pays]`, lines(d), come(d)), `The facts are missing on purpose: people come when they know what awaits them, ${d.one ? 'what it brings them' : 'who else comes'} and how long it takes. Only you know that.`),
    bright: d => mail(d, `${title(d)}: come and join us`, `I am happy to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), come(d), 'I look forward to seeing you there!'),
    'for:boss': d => join('Hello [name],', `${has(d)} ${d.all}, and ${/^my\b/i.test(d.a) ? 'I' : 'the whole team'} would be happy if you came.${d.more.length ? ` ${extra(d)}` : ''}`, d.sign ? come(d) : `Please let ${d.me} know${by(d)} whether it fits into your calendar.`, `Best regards,\n${d.from}`),
    'for:customer': d => join('Dear [name],', `${has(d)} ${d.all}, and we would be delighted to welcome you as our guest.${d.more.length ? ` ${extra(d)}` : ''}`, d.sign ? come(d) : `Please let us know${by(d)} whether you can come.`, `Kind regards,\n${d.from}\n[Your company]`),
    'for:child': d => `You are invited! ${d.own ? `${cap(d.a)} is ${d.on}` : `${cap(d.on)} there is ${d.a}`}. ${KIDS[d.sort]}${d.at ? ` It ${/^from/.test(d.at) ? 'is' : 'starts'} ${d.at}${d.in ? `, and it is ${d.in}` : ''}.` : ''} ${dot(bare(come(d, 'if you can come')))}`,
    'for:easy for:expert': () => 'An invitation needs no special knowledge, so everybody understands it as it is. For a new colleague I would add one line, for example: "It is a good chance to get to know the team."',
    'for:new': d => join('Hi [name],', `${cap(d.on)} we have ${d.a}${d.at || d.in ? `: it ${/^from/.test(d.at) || !d.at ? 'is' : 'starts'} ${words(d.at, d.in)}` : ''}. It is a good chance to get to know the team.`, `Do you want to come? Please ${tell(d)}.${d.place && !/online/i.test(d.place) ? ' If you do not know the way, we can go together.' : ''}`, d.bye),
    'for:team chat': d => `${d.one ? d.hi.replace(/^dear\b/i, 'Hi') : 'Hi team,'} ${low(has(d))} ${d.all}. Can you come? Please ${tell(d)}${d.too}. Thanks!`,
    points: d => [['What', low(d.name)], ['When', `${d.day}${d.hour ? `, ${d.hour}` : ''}`], ['Where', d.spot], ['Answer', d.until && `by ${d.until}`]].filter(r => r[1]).map(([a, b]) => `- **${a}:** ${b}`).concat(d.more.map(s => `- ${bare(s)}`)).join('\n'),
    table: d => ['| What | Details |', '|---|---|', ...[['Event', d.name], ['When', `${d.day}${d.hour ? `, ${d.hour}` : ''}`], ['Where', cap(d.place)], ['Who is invited', d.guests], ['Answer', d.until && `by ${d.until}${d.sign ? '' : `, to ${writer(d)}`}`]].filter(r => r[1]).map(r => `| ${r[0]} | ${r[1]} |`)].join('\n'),
    steps: d => numbered([`Look into your calendar: are you free ${words(d.on, d.at)}?`, `${telling(d)}.`, `${/online/i.test(d.place) ? 'Join' : 'Come to'} ${d.the} ${d.in || d.on}.`]),
    letter: d => F.formKit.make('Turn this text into a letter', bodyOf(INVITED.formal(Object.assign(asMail(d), { listed: false })), `Invitation to ${d.a}`)),
    mail: (d, c) => (d.subject && !c.st.form ? `It is an e-mail already, with a subject line, a greeting and your name. You can copy it as it is${/\[/.test(c.st.body) ? ' when the places in brackets are filled' : ''}.` : `**Subject:** Invitation: ${title(d)}\n\n${d.body && !d.listed ? join(d.hi, cap(d.body), d.bye) : INVITED.other(Object.assign(asMail(d), { subject: '' }))}`),
    sms: d => `${INVITED.tiny(d)} ${d.from}`,
    dialog: d => [`**A:** ${has(d)} ${d.on}. Are you coming?`, d.at && '**B:** What time does it start?', d.at && `**A:** ${cap(d.at)}${d.in ? `, ${d.in}` : ''}.`, d.until && '**B:** Until when do you need to know?', d.until && `**A:** By ${d.until}.`, '**B:** I will look into my calendar and tell you.'].filter(Boolean).join('\n'),
    poem: d => `**An invitation**\n\n${/day$/i.test(d.day) && count(d.day) < 2 && !/today/i.test(d.day) ? `On ${d.day} there is time to meet,` : 'There is a day, a time to meet,'}\nto leave the desk and take a seat.\nSo mark the day and be there, too:\nit only works with all of you.`,
    tweet: d => join(`${title(d)}${d.hour ? `, ${d.hour}` : ''}${d.spot ? `, ${d.spot}` : ''}. ${d.sign ? `${cap(tell(d))}.` : 'Who is in?'} ${hashed(d.name)}`, PUBLIC.test(d.name) ? '' : 'This is a message for somebody in your own company, so read it once more before you post it for everybody.'),
    question: d => `Would you like to come to ${d.a} ${d.all}? Please ${tell(d)}.`,
    title: (d, c) => (c.n > 1 || /s\b(?: ideas)?\W*$/i.test(c.ins) ? several([`${title(d)}: are you in?`, `Save the date: ${low(d.name)} ${d.on}`, `You are invited: ${low(d.name)} ${d.on}`, `${title(d)}: please answer${by(d)}`, `Join us ${d.on}: ${low(d.name)}`])(c) : title(d)),
    conclusion: d => before(d, 'I look forward to seeing you!'),
    example: d => `An invitation needs no example. What helps people to decide: ${{ food: 'what there is to eat', party: 'what awaits them', work: 'what it is about', other: 'what awaits them' }[d.sort]}, who comes and how long it takes. "More details" gives you empty places for that.`,
    'missing q:gaps': (d, c) => { const open = uniq((c.st.head + c.st.body).match(/\[[^\]\n]{2,60}\]/g) || []), l = [!d.hour && '**When does it start?**', !d.place && '**Where is it?**', !d.until && '**Until when do you need an answer?**', !/^from/.test(d.at) && '**How long does it take?**', d.sort === 'work' ? '**What shall people bring or prepare?**' : '**What does it cost, and who pays?**'].filter(Boolean); return `${open.length ? `These places are still empty:\n\n${list(open)}\n\nPeople` : 'People'} will also ask:\n\n${list(l)}`; },
    spell: (d, c) => spelled(c.st, hints(d, c.st)),
    'q:back': (d, c) => { return `**What works**\n- It says at once what it is about${d.until ? ', and it names a day for the answer' : ''}.\n- ${d.listed ? 'Day and place stand in a list, so nobody has to search for them.' : 'It is short and friendly.'}\n\n**What I would change**\n${numbered(hints(d, c.st))}\n\nSay "More details", and I put empty places for this into the text.`; },
    'q:who': d => `- **The writer** invites ${/everybody|all|team|colleagues/i.test(d.hi) || !d.one ? 'everybody' : bare(d.hi.replace(/^(?:dear|hi|hello|hey)\s*/i, ''))} to ${d.to} ${d.on}.\n- **${d.one ? 'The reader' : 'Everybody'}** ${d.sign ? `${d.sign === 'register' ? 'registers' : 'signs up'}${by(d)}` : `tells ${writer(d)}${by(d)} whether they can come${d.also.replace(/\byou\b/g, 'they').replace(/\bthey are an? (\p{L}+)/u, 'they are $1s')}`}.`,
    'q:dates q:times': d => `- **${cap(d.day)}${d.hour ? `, ${d.hour}` : ''}:** ${d.the}${d.until ? `\n- **${d.until}:** the last day to answer` : ''}`,
    'key q:key': d => `**${d.is}, and you are invited.**${d.until ? ` The reader should answer by ${d.until}.` : ''}`,
    'q:todo': d => `Yes, two things:\n\n- [ ] ${telling(d)}\n- [ ] ${/online/i.test(d.place) ? 'Join' : 'Come to'} ${d.the} ${d.on}, if you can`,
    'explain q:wants': d => `It is an invitation. ${d.own ? `The ${low(d.name)} is ${d.all}` : `There is ${d.a} ${d.all}`}, and ${d.sign ? `everybody who wants to come has to ${d.sign}${by(d)}` : `${writer(d)} wants to know${by(d)} who comes`}.${/\[/.test(d.all + d.until) ? ' The words in brackets are still empty: the writer has to fill them in.' : ''}`,
    improve: d => join(mail(Object.assign({}, d, { subject: true }), `${title(d)}: please answer${by(d)}`, `You are invited to ${d.a}${ifNot(d)}.`, words(extra(d)), [lines(d), places(d)].filter(Boolean).join('\n'), `Can you come? Please ${tell(d)}${d.too}.`), `**What I changed**\n${d.framed ? `- **Subject line:** ${d.until ? 'the day for the answer stands in it' : 'it asks for an answer'}\n` : ''}- **Empty places:** people ask first ${d.more.length ? '' : `what awaits them${/^from/.test(d.at) ? ' and ' : ', '}`}${/^from/.test(d.at) ? '' : 'how long it takes and '}${d.sort === 'work' ? 'what to bring' : 'what it costs'}\n- **A clear question:** "Can you come?" is easier to answer than a long sentence`),
    reply: d => join(`${d.from === '[Your name]' ? 'Hello [name],' : `Hi ${W.short(d.from)},`}`, `Thank you for the invitation to ${d.the}. I am happy to come ${d.on}.${d.also ? ' [Your answer to the other question]' : ''}`, 'Best regards,\n[Your name]', `If you cannot come, write: "Thank you for the invitation. Unfortunately, I cannot come ${d.on}, because [reason]. I wish you a nice ${low(d.name).split(/ (?:about|on|for|with|of|in|to|at) /)[0].split(' ').pop()}!"`),
    story: d => `**The empty chair**\n\n${cap(d.on)} ${d.at ? `${d.at} ` : ''}everything was ready${d.in ? ` ${d.in}` : ''}. One after the other they came to ${d.the}, and only one chair stayed empty.\n\n"Did somebody forget us?" one of them asked.\n\nThen the door opened. "Sorry," said the last one, "the lift was slow. But I did not want to miss this."\n\nEverybody laughed, and ${d.the} could begin.\n\nThe people and the ending are made up. The day and the event come from your text.`,
    askfirst: (d, c) => swapped(c.st, INVITES, `Would you like to come to ${d.a}${ifNot(d)}?`),
    asklast: (d, c) => swapped(c.st, ANSWER, d.sign ? `${cap(tell(d))}. Can we count on you?` : `Please answer${by(d)}: can you come?`) || (d.body ? c.st.head + c.st.body.replace(d.body, () => `${d.body} Can you come?`) : ''),
    funny: d => mail(d, `${title(d)}: are you in?`, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), come(d)).concat(`\n\n${JOKE[d.sort]}`)
  });
  // the body of a mail that we wrote, with another subject line
  const bodyOf = (t, subject) => `**Subject:** ${subject}\n\n${t.replace(/^\*\*Subject:\*\*[^\n]*\n+/, '')}`;
  // a sentence behind the text of a mail and in front of its closing
  const before = (d, s) => mail(d, d.subject, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), `${come(d)} ${s}`);
  // one sentence of the text in other words, everything else stays
  const swapped = (st, re, s) => { const old = st.body.split(/\n+/).flatMap(l => F.sentencesOf(l)).map(y => y.replace(/^(?:dear|hi|hello|hey)\b[^,\n]{0,40},\s*/i, '')).find(y => re.test(y) && st.body.includes(y)); return old ? st.head + st.body.replace(old, () => s) : ''; };

  /* ---------- a request ---------- */
  // "Could you please tell me when the report will be finished? We had agreed on it for last week.": first the question or the wish, then the reason
  const ASKING = /^(?:(?:hi|hello|hey|sorry|excuse me)\b[^,.]{0,25}, )?(?:(?:could|can|would|will) you (?:please |kindly |perhaps |maybe )?|please (?:could|can) you |(?:please|kindly) |I (?:would|['’]d) like (?=to (?:know|ask)\b)|I want(?:ed)? (?=to (?:know|ask)\b))/i;
  const ASKWORD = '(?:when|whether|if|where|why|how|who|what|which|until when|by when)', KNOWS = new RegExp(`^(?:(?:please )?(?:tell|let) (?:me|us)(?: know)?|to (?:know|ask)|explain(?: to (?:me|us))?|check|find out)(?: again| quickly| briefly)?,? (${ASKWORD}\\b.+)$`, 'i');
  const OPENQUESTION = /^(?:when|where|why|who|how|what|which|until when|by when|is|are|was|were|has|have|did|does|do)\b.*\?$/i, THANKS = /^(?:many )?thanks?\b|\bthank you\b|\blook(?:ing)? forward\b|\bin advance\b/i;
  const OBJECT = /^\p{Ll}+ (?:(?:me|us|him|her|them|\p{Lu}\p{Ll}+) )?((?:the|your|our|an?|my|this|that|these|those|all|some|more|two|three) (?:[\p{L}\d'’-]+ ){0,4}?[\p{L}\d'’-]+(?: (?:of|from|about) (?:the |your |our |my )?[\p{L}\d'’-]+(?: (?!(?:to|by|before|until|on|at|for|with|today|tomorrow|this|next|again|as|because|so|and|that|which|in|via|when|if)\b)[\p{L}\d'’-]+)?)?)(?= (?:to|by|before|until|on|at|for|from|with|about|today|tomorrow|this|next|again|as|because|so|and|that|which|in|via|when|if)\b|[,.?!]|$)/u;
  const LATE = [[/^(.+?) (?:will be|is|are) (finished|ready|done|delivered|available|published|sent|repaired|complete[d]?|fixed|online|open|approved)\b/i, (m, many) => `${m[1]} ${many ? 'are' : 'is'} not ${m[2].toLowerCase()} yet`], [/^(.+?) will (arrive|come|start|begin|open)\b/i, (m, many) => `${m[1]} ${many ? 'have' : 'has'} not ${{ arrive: 'arrived', come: 'come', start: 'started', begin: 'begun', open: 'opened' }[m[2].toLowerCase()]} yet`]];
  const readRequest = t => {
    const x = F.textRead(t, ''), body = (x.m ? x.m.body : t).replace(/\s*\n+\s*/g, ' ').trim(), S = F.sentencesOf(body), first = cap(S[0] || ''); if (S.length < 2 || S.length > 8 || /```|\n[ \t]*(?:[-*•]|\d+[.)])[ \t]/.test(t)) return null;
    const open = OPENQUESTION.test(first), asks = !open && ASKING.exec(first); if (!open && (!asks || count(first) < 4)) return null;
    const what = bare(asks ? first.slice(asks[0].length) : '').replace(/\s*\bplease\b/i, ''), known = asks && KNOWS.exec(what), clause = known ? known[1] : '', direct = open ? first : known ? F.direct(`Please tell me ${clause}`) || '' : `Can you ${what}?`; if (!direct || (known && direct === first)) return null;
    const p = clause && W.subjectOf(clause.replace(new RegExp(`^${ASKWORD} `, 'i'), '')), who = p && !/^(?:I|you|we|he|she|it|they|there|this|that|somebody|anybody|nobody)$/i.test(p.who) ? p.who : '', object = (!clause && !open && (OBJECT.exec(what) || [])[1]) || '', topic = who || object ? null : F.formKit.topicOf(x);
    const thing = low(who || object || (topic ? topic.the : '')).replace(/^(?:your|my|our) /, 'the '), f = x.m ? F.formKit.frame(x) : { hi: '', bye: '' }, why = S.slice(1).filter(s => !THANKS.test(s) && !/\?$/.test(s)); if (!why.length) return null;
    const d = { framed: !!x.m, hi: f.hi, bye: f.bye, from: x.m && x.m.from, subject: x.m && x.m.subject, ask: first, know: !!(open || known), clause, direct, what: open ? '' : known ? `tell me ${clause}` : what, thing, name: thing.replace(/^(?:the|an?|this|that|these|those|all|some) /, ''), why, more: S.slice(1).filter(s => /\?$/.test(s)) };
    d.raw = who || object; d.many = !!thing && W.personOf(thing) === 'pl'; d.day = new RegExp(`\\b(?:by|until|before) (?:the end of )?(?:${DATE}|noon|this|next)\\b|\\b(?:asap|as soon as possible|today|tomorrow)\\b`, 'i').test(body);
    d.when = /^(?:when|by when|until when|how long)\b/i.test(clause || first); d.helps = d.when ? 'a rough date' : /^(?:send|share|give|show|write|prepare|create|finish|draft)\b/.test(what) ? 'a first version' : ''; d.about = !thing ? headlineOf(d) : d.know ? `Question about ${thing}` : `Request: ${d.name}`; d.who = d.from ? W.short(d.from) : 'the writer';
    const late = LATE.map(([re, say]) => { const m = re.exec(clause.replace(/^(?:when|whether|if|by when|until when) /i, '')); return m && say(m, d.many); }).find(Boolean); d.news = late ? dot(cap(late.replace(/^(?:your|my) /i, 'the '))) : '';
    d.asked = d.clause || (open ? W.asClause && W.asClause(first) : '') || ''; return d;
  };
  const headlineOf = d => cap(bare(F.headline(d.direct, 8)));
  const reasons = d => (d.why.length < 3 && count(d.why.join(' ')) < 32 ? `${cap(d.why.map(s => clauseOf(s)).join(', and '))}.` : d.why.map(s => dot(bare(s))).join(' ')), clauseOf = s => low(bare(s));
  // "We had agreed on it": before the thing has its name nobody knows what "it" is
  const named = d => d.why.map((s, i) => (i || !d.thing || s.toLowerCase().includes(d.name) ? s : s.replace(d.many ? /\bthem\b/ : /\bit\b/, d.thing)));
  const say = (d, ...text) => mail(d, d.subject || d.about, words(...text)), outside = (d, s) => bare(F.mailTold(s, d.from || 'the writer')), mine1 = (d, s) => s.replace(/\bme\b/g, d.who).replace(/\bus\b/g, 'them').replace(/\bmy\b/g, `${d.who}'s`).replace(/\bour\b/g, 'their').replace(/\byour\b/g, 'the').replace(/\bI\b(?= can\b)/g, d.who);
  // the request behind its reason: the thing has its name already, so "it" is enough
  const later = d => {
    const q = /\?$/.test(d.ask) ? d.ask : d.what ? `Could you please ${d.what}?` : d.ask; if (!d.raw || !named(d).some((s, i) => s !== d.why[i])) return q; const it = d.many ? 'them' : 'it', at = q.indexOf(d.raw); if (at < 0) return q;
    if (d.know) return `${q.slice(0, at)}${d.many ? 'they' : 'it'}${q.slice(at + d.raw.length)}`; const m = /^(.*\b\p{Ll}+ )(me|us) $/u.exec(q.slice(0, at)); return `${m ? `${m[1]}${it} to ${m[2]}` : `${q.slice(0, at)}${it}`}${q.slice(at + d.raw.length)}`;
  };
  const thanked = d => (/^(?:many )?thank/i.test(d.bye) ? '' : 'Thank you for your help.');
  const REQUESTED = {
    short: d => say(d, d.ask, d.why[0]),
    brief: d => say(d, d.direct, d.why[0]),
    tiny: d => say(d, d.direct),
    formal: d => say(d, d.what ? `I would be grateful if you could ${d.what}.` : d.ask, reasons(d), 'Thank you for your support.'),
    polite: d => say(d, d.what ? `Would it be possible for you to ${d.what}?` : d.ask, reasons(d), 'I would really appreciate your help.'),
    friendly: d => say(Object.assign({}, d, { hi: d.hi.replace(/^dear\b/i, 'Hi') }), d.framed ? '' : 'Hi!', d.what ? `Can you ${d.what}?` : d.ask, reasons(d), 'Thanks a lot for your help!'),
    direct: d => say(d, d.know ? d.direct : `Please ${d.what}.`, reasons(d), d.day ? '' : 'Please answer by [date].'),
    other: d => say(d, d.know && d.clause ? `I would like to know ${d.clause}.` : d.what ? `I have a request: please ${d.what}.` : d.ask, F.rephrase(d.why.join(' ')), 'I would be happy about a short answer.')
  };
  const deadlined = d => (d.know ? (d.what ? `Could you please tell me by [date] ${d.clause}?` : `${bare(d.direct)}? Please answer by [date].`) : `Could you please ${d.what.replace(/\s+(?:soon|as soon as possible|asap)$/i, '')} by [date]?`);
  const wishes = d => [!d.day && '**Name a day for the answer.** Without a day a request is easily forgotten.', d.why.length < 2 && '**Say what depends on it,** for example a meeting, a customer or the next step in a project.', d.helps && `**Say what helps already,** for example ${d.helps}.`, d.name && `**Say exactly which ${d.name.split(/ (?:of|from|about) /)[0]} you mean,** for example with a number, a date or a link.`, '**Say whom to call** when something is unclear.'].filter(Boolean).slice(0, 3);
  const open1 = d => [!d.day && '**Until when** is the answer needed? The text names no day.', d.why.length < 2 && '**What depends on it?** One example would help: a meeting, a customer, the next step.', d.helps && `**What helps already?** For example ${d.helps}.`, d.name && `**Which ${d.name.split(/ (?:of|from|about) /)[0]}** exactly? A number, a date or a link saves a question back.`, '**Whom can the reader call** when something is unclear?'].filter(Boolean).slice(0, 3);
  const request = table({
    one: d => (d.why.length === 1 || count(d.why[0]) < 16 ? `${bare(d.ask)}, as ${clauseOf(d.why[0])}${/\?$/.test(d.ask) ? '?' : '.'}` : ''),
    words: (d, c) => (c.n < count(c.st.full) ? fitting([say(d, d.ask, d.why.join(' ')), REQUESTED.short(d), REQUESTED.brief(d), `${d.direct} ${d.why[0]}`, d.ask, d.direct, `${d.about}.`, `${cap(d.name)}?`], c.n) : ''),
    'shorter half': (d, c) => below(c.st, [/\b(?:even|much|far|half|lot)\b/i.test(c.ins) ? REQUESTED.brief(d) : REQUESTED.short(d), REQUESTED.brief(d), REQUESTED.tiny(d)]),
    sum: d => `${d.from || 'The writer'} ${d.know ? `wants to know ${d.asked || `the answer to this question: "${d.direct}"`}` : `asks the reader to ${mine1(d, d.what)}`}. The reason: ${d.why.map(s => low(outside(d, s))).join(', and ')}.`,
    longer: d => join(mail(d, d.subject || d.about, `${d.ask} ${d.why.join(' ')}`, '[One or two sentences with the details: who waits for it, and what cannot go on without it]', `${d.day ? '' : d.know ? `It would help me to get an answer by [date]${d.helps ? `, even if it is only ${d.helps}` : ''}. ` : `It would help me a lot if this worked by [date]${d.helps ? `, even if it is only ${d.helps}` : ''}. `}If something is unclear, please call me at [phone number].`, thanked(d)), 'The places in brackets are empty on purpose: only you know these facts. Take out what you do not need.'),
    'other another': (d, c) => fresh(c.st, [REQUESTED.other(d), REQUESTED.brief(d), REQUESTED.formal(d), REQUESTED.friendly(d)]),
    versions: (d, c) => versions([['short', REQUESTED.brief(d)], ['more formal', REQUESTED.formal(d)], ['friendlier', REQUESTED.friendly(d)], ['more direct', REQUESTED.direct(d)], ['in other words', REQUESTED.other(d)]], c.n),
    'tense:past': d => `A request asks for something now, so it has no past tense. What works is a report about it:\n\n> ${d.from || 'Somebody'} asked ${d.asked ? bare(inPast(dot(d.asked.replace(/\b(I|we)\b/g, 'they')))).replace(/\bwas (?=finished|ready|done|delivered|sent|repaired|completed?|fixed)/, 'would be ').replace(/^\p{Lu}/u, y => y.toLowerCase()) : d.what ? `for help: "${dot(d.direct).replace(/\?\.$/, '?')}"` : `"${d.direct}"`}${d.asked ? '.' : ''}`,
    'tense:future': () => 'A request looks into the future already: it asks for something that shall happen, so there is nothing to change.',
    'formal calm': d => REQUESTED.formal(d),
    polite: d => REQUESTED.polite(d),
    friendly: d => REQUESTED.friendly(d),
    direct: d => REQUESTED.direct(d),
    convince: d => join(say(d, d.ask, reasons(d), `Without ${d.know ? 'an answer' : 'it'} [what cannot go on, for example "the customer gets no offer"].`), 'A request convinces when the reader sees what depends on it. The place in brackets is empty on purpose: only you know it.'),
    'for:boss': d => join(`Hello ${d.framed && /^(?:hi|hello|dear) /i.test(d.hi) && !/\b(?:all|team|everybody|colleagues)\b/i.test(d.hi) ? '[name of your boss]' : '[name]'},`, d.news ? words(d.news, d.why) : `I have asked [name] ${d.know ? d.asked || `this: "${d.direct}"` : `to ${d.what}`}. ${d.why.join(' ')}`, d.news ? `I have asked [name] ${d.asked}, and I will tell you as soon as I have an answer.` : 'I will tell you as soon as I have an answer.', `Best regards,\n${d.from || '[Your name]'}`),
    'for:customer': d => join('Dear [name of the customer],', `${d.ask} ${reasons(d)}`, 'Thank you for your help.', `Kind regards,\n${d.from || '[Your name]'}\n[Your company]`),
    'for:child': d => `Somebody ${d.know ? `has a question: "${d.direct}"` : `needs help and asks: "${d.direct}"`} The answer is important for them, because they cannot go on with their work without it.\n\nIt is like asking ${d.know ? 'at home: "When will dinner be ready?" You ask because you are hungry' : 'a friend: "Can you lend me your pencil?" You ask because you want to finish your picture'}, not because you are angry. And a friendly question with "please" gets a friendly answer more often.`,
    'for:easy': d => `${request.get('sum')(d)}`,
    'for:new': d => `${request.get('sum')(d)}\n\nWhat a new colleague needs to know, too:\n\n- **Who can answer it:** [name and team]\n- **Who waits for it:** ${d.from || '[name]'}\n- **What it is needed for:** [one sentence]`,
    'for:team': d => `Hi everybody, ${d.know ? (d.asked ? `does anybody know ${d.asked}?` : low(d.direct)) : `can one of you ${d.what}?`} ${reasons(d)} Thanks!`,
    chat: d => `Hi ${d.framed && /^(?:hi|hello|dear) (.+?),?$/i.test(d.hi) ? d.hi.replace(/^(?:hi|hello|dear) (.+?),?$/i, '$1') : '[name]'}, ${low(d.direct)} ${reasons(d)} Thanks!`,
    sms: d => `Hi, ${low(d.direct)} ${d.why[0]} Thanks${d.from ? `, ${W.short(d.from)}` : ''}`,
    table: d => ['| What | Details |', '|---|---|', `| ${d.know ? 'Question' : 'Request'} | ${d.direct} |`, `| Why | ${d.why.join(' ')} |`, `| Answer | [from whom, and by when] |`].join('\n'),
    steps: d => `The text asks for one thing. What has to happen now:\n\n${numbered(d.know ? [d.asked ? `Find out ${d.asked.replace(/\b(?:I|we)\b/g, 'the writer')}` : `Find the answer to this question: "${d.direct}"`, `Tell ${d.who}, best today`, 'If there is no answer yet, say when there will be one'] : [cap(mine1(d, d.what)), `Tell ${d.who} that it is done`, 'If it is not possible, say so today, and say what is possible instead'])}`,
    mail: (d, c) => (d.subject ? '' : d.framed ? F.formKit.make('As an e-mail', c.st.full, { title: d.about }) : `**Subject:** ${d.about}\n\nHello [name],\n\n${d.ask} ${d.why.join(' ')}\n\nThank you for your help.\n\nBest regards,\n[Your name]`),
    'letter poem': (d, c) => F.formKit.make(c.ins, c.st.full, c.w.name === 'letter' ? { title: d.subject || d.about } : { topic: d.thing }),
    dialog: d => `**A:** ${d.direct}\n\n**B:** Is it urgent?\n\n**A:** Yes. ${named(d)[0]}\n\n${d.why[1] ? `**B:** I see. Is that a problem for you?\n\n**A:** ${d.why[1]}\n\n` : ''}**B:** ${d.know ? 'I will find out today and tell you.' : 'All right, I will take care of it today.'}`,
    tweet: d => `A request to one person does not belong on a public page. What works there is something general, for example:\n\n> Asking once is friendly, asking twice is patience, asking three times is project management. #Work\n\nFor ${d.who === 'the writer' ? 'the person' : 'the reader'} who can answer it, "As a Teams message" fits better.`,
    question: d => (d.know ? `${d.direct}${d.news ? ` And why ${d.many ? 'are they' : 'is it'} ${bare(d.news).replace(/^.*? (?:is|are|has|have) (not .+)$/, '$1').replace(/ yet$/, '')} yet?`.replace(/ is it not arrived| are they not arrived/, ' has it not arrived') : ''}` : d.direct),
    title: (d, c) => several(uniq([d.about, bare(d.direct) + '?', d.thing ? `${cap(d.thing)}: please answer by [date]` : 'Please answer by [date]', 'A short question', 'Your help is needed']))(c),
    conclusion: d => say(d, d.ask, d.why.join(' '), 'I look forward to your answer.'),
    'missing q:gaps': d => `The text leaves these questions open:\n\n${list(open1(d))}`,
    'q:back': d => `**What works**\n\n- **The ${d.know ? 'question' : 'request'} comes first,** so the reader sees at once what to do.\n- **It gives a reason:** ${low(outside(d, d.why[0]))}.\n${/\bplease\b|\bcould you\b/i.test(d.ask) ? '- **It is polite.**\n' : ''}\n**What I would change**\n\n${numbered(wishes(d))}`,
    spell: (d, c) => spelled(c.st, wishes(d)),
    'q:who': d => `- **The reader** has to ${d.know ? `answer: "${d.direct}"` : mine1(d, d.what)}\n- **${cap(d.who)}** waits for ${d.know ? 'the answer' : 'it'}`,
    'key q:key': d => `The most important point is the ${d.know ? 'question' : 'request'}: **${d.direct}** The rest says why it is asked: ${d.why.map(s => low(outside(d, s))).join(', and ')}.`,
    'q:todo': d => `If you got this text: ${d.know ? `find out ${d.asked ? d.asked.replace(/\b(?:I|we)\b/g, 'the writer') : `the answer to "${d.direct}"`}, and tell ${d.who}, best today` : `${mine1(d, d.what)}, and tell ${d.who} when it is done`}.\n\nIf it is your own text: wait for the answer, and ask again after [number] days.`,
    'explain q:wants': d => `It is a request. ${request.get('sum')(d)}`,
    improve: d => {
      const did = [!d.day && '**A day for the answer:** without one a request is easily forgotten', d.why.length === 2 && reasons(d) !== d.why.join(' ') && '**One sentence for the reason** instead of two', d.framed && !d.subject && '**Subject line:** the reader sees at once what it is about'].filter(Boolean);
      return did.length ? join(mail(Object.assign({}, d, { subject: d.subject || true }), d.subject || d.about, `${d.day ? d.ask : deadlined(d)} ${reasons(d)}`, thanked(d)), `**What I changed**\n${list(did)}`) : '';
    },
    reply: d => join(`Hello ${d.from ? W.short(d.from) : '[name]'},`, d.know ? (d.news ? `Thank you for your message. I am sorry that ${low(bare(d.news))}. ${d.many ? 'They' : 'It'} will be ${/arrive|come/.test(d.news) ? 'there' : /started|begun/.test(d.news) ? 'under way' : /opened/.test(d.news) ? 'open' : 'ready'} by [date].` : `Thank you for your question. [Your answer: ${d.asked || bare(d.direct)}]`) : `Thank you for your message. I will ${answered(d.what)} by [date].`, 'Best regards,\n[Your name]'),
    story: d => {
      const why = `${cap(outside(Object.assign({}, d, { from: 'Kim' }), named(d)[0]))}.`, end = 'The name and the ending are made up, the question comes from your text.';
      if (d.when && d.thing) return join(`**Waiting for ${d.thing}**`, `It was the third time this week that Kim looked for ${d.thing}. Nothing. ${why}`, `Kim could have waited a little longer, or complained. Instead the message was short and friendly: "${d.direct}"`, 'The answer came after ten minutes: "Tomorrow at noon. Sorry, I should have told you earlier."', 'Sometimes one question is faster than a week of waiting.', end);
      return join('**One short question**', `Kim had been thinking about it since the morning. ${why}`, `Kim could have guessed, or waited until somebody said something. Instead Kim wrote a short message: "${d.direct}"`, d.know ? 'The answer came after ten minutes, and it was better than every guess.' : 'The answer came after ten minutes: "Of course, I will do it right away."', '"That was easy," said Kim, and went to get a coffee. Sometimes one question is faster than a whole day of thinking.', end);
    },
    askfirst: (d, c) => (/\?$/.test(d.ask) ? `The text begins with a question already: "${d.ask}"` : say(d, d.direct, d.why.join(' '))),
    asklast: d => say(d, named(d).join(' '), later(d))
  });

  /* ---------- a guide with steps ---------- */
  // the answer to "How do I create a subaccount?", or a pasted list of steps. The steps stay as they are: other words for a menu would be wrong
  const STEP = /^[ \t]*(\d+)[.)][ \t]+(.+)$/gm, HOWDO = /\bhow (?:do|can|should|could|would) (?:I|we|you|people|somebody|someone) (.+)$|\bhow to (.+)$|\b(?:steps|guide|instructions) (?:to|for|of) (?:how to )?(.+)$/i;
  const readGuide = (t, st) => {
    const told = !!st && st.kind === 'told', ask = told ? HOWDO.exec(bare(st.ask || '')) : null; if (told ? !ask : F.textRead(t, '').kind !== 'how') return null;
    const src = told ? st.last : t, l = [...src.matchAll(STEP)]; if (l.length < 2 || l.some((m, i) => +m[1] !== i + 1)) return null;
    const end = l[l.length - 1], line = bare(((/([^\n]+)\s*$/.exec(src.slice(0, l[0].index)) || [])[1] || '').replace(/[*#]/g, '')).replace(/:$/, '').trim(), named = told ? null : HOWDO.exec(line);
    const goal = low(bare(((ask || named || []).slice(1).find(Boolean) || (told ? '' : line)).replace(/\b(?:please|step by step|in detail|exactly)\b/gi, '').replace(/\bmy\b/g, 'your').trim())), verb = W.verbs.byForm[goal.split(' ')[0]], is = verb && verb[1] === 'pres';
    const d = { steps: l.map(m => m[2].trim()), more: src.slice(end.index + end[0].length).trim(), goal: is && count(goal) < 14 ? goal : '' }; d.n = d.steps.length; d.how = d.goal ? `How to ${d.goal}` : line || 'The steps'; d.in = `${F.numberWord(d.n)} steps`;
    // "create a subaccount" becomes "I have created a subaccount"
    d.done = d.goal ? `${verb[0][2]}${goal.slice(goal.split(' ')[0].length)}` : ''; d.thing = d.goal ? ((/^\p{Ll}+ ((?:an?|the|your|our) (?:[\p{L}\d-]+ ){0,2}?[\p{L}\d-]+)(?= (?:in|on|with|to|for|from|at|into|of|by)\b|$)/u.exec(d.goal) || [])[1] || '') : ''; return d;
  };
  const naked1 = s => s.replace(/\*\*/g, ''), LATER = /^(?:next|then|first|finally|at last|at the end|after that|now|optional)[:,]?\s+/i, begun = s => s.replace(LATER, '').replace(/^./, y => y.toUpperCase()), shortStep = s => bare(s.replace(/\s*\([^()]*\)/g, '').split(/(?<=[.!?])\s+(?=\p{Lu}|\*\*)/u)[0]);
  const lowStep = s => (/^[^:.]{0,40}›/.test(s) ? s : low(s));
  // the core of a step in a few words
  const tinyStep = (s, n = 12) => {
    let t = begun(naked1(shortStep(s))); if (count(t) <= n) return t; const m = /^([^:]{3,60}): (.+)$/.exec(t), cut = x => { let y = x.split(/[,;] | (?:so that|because|where|which) /)[0]; if (count(y) > n) y = y.split(/ (?:and|then) /)[0]; return count(y) > n ? W.fewWords(y, n, true) || y.split(/ (?:into|with|to|for|from|on|in|at|by) /)[0] : y; };
    if (m && /›/.test(m[1])) return m[1];
    // "Wait: black tea 3 to 5 minutes, green tea …": the first case is an example
    if (m && count(m[1]) === 1) { const x = `${m[1]} (${m[2].split(/[,;] /)[0]})`; return count(x) <= n ? x : m[1]; }
    // "SAP AI Launchpad: choose the connection …" names the place first
    if (m && W.verbs.byForm[(m[2].split(' ')[0] || '').toLowerCase()]) t = `${bare(cut(m[2]))}${/^\p{Lu}/u.test(m[1]) && count(m[1]) < 5 ? ` in ${m[1]}` : ''}`; else t = cut(m && count(m[1]) < 9 ? m[1] : t);
    return bare(t).replace(/^./, y => y.toUpperCase());
  };
  const chain = (d, n) => d.steps.map((s, i) => (i ? lowStep(tinyStep(s, n)) : tinyStep(s, n))).join(' → '), all1 = d => numbered(d.steps), toDo1 = d => (d.goal ? `to ${d.goal}` : 'to do it');
  const flow = d => d.steps.map((s, i) => `**${i === 0 ? 'First' : i === d.n - 1 ? 'At the end' : i % 2 ? 'Then' : 'After that'}:** ${dot(begun(shortStep(s)))}`).join(' ');
  const letterly = (hi, lead, d, end, bye) => join(hi, lead, all1(d), end, bye), lead1 = d => (d.goal ? `this is how you ${d.goal}:` : 'these are the steps:');
  const ends1 = '**What you have at the end:** [what the reader sees when it worked]', before1 = '**What you need before you start:** [the right, the program or the material]';
  const tips1 = d => ['**Say in front what is needed:** the right, the program or the material.', '**Say at the end what the reader sees** when it worked.', '**Name the usual mistake** and how to get out of it.', d.n > 6 && `**Make groups:** ${d.n} steps in a row are many. Two parts with a headline are easier.`].filter(Boolean);
  const guide = table({
    one: d => `${d.goal ? `To ${d.goal}` : 'In short'}: ${chain(d)}.`,
    sentences: (d, c) => { if (c.n < 2 || c.n > 3 || d.n < c.n) return ''; const l = d.steps.map(x => tinyStep(x)), k = Math.ceil(d.n / c.n), parts = Array.from({ length: c.n }, (y, i) => l.slice(i * k, (i + 1) * k)).filter(p => p.length); return parts.map((p, i) => `${i === 0 ? (d.goal ? `To ${d.goal}, begin like this` : 'Begin like this') : i === parts.length - 1 ? 'After that' : 'Then'}: ${p.map(lowStep).join(', then ')}.`).join(' '); },
    words: (d, c) => (c.n < count(c.st.full) ? fitting([numbered(d.steps.map(shortStep)), numbered(d.steps.map(x => tinyStep(x))), numbered(d.steps.map(x => tinyStep(x, 8))), ...[12, 8, 5].flatMap(k => [`${d.goal ? `To ${d.goal}` : 'In short'}: ${chain(d, k)}.`, `${chain(d, k)}.`]), ...[3, 2, 1].map(k => `${d.steps.slice(0, k).map(x => tinyStep(x, 5)).join(' → ')} …`)], c.n) : ''),
    'shorter half sum lean': (d, c) => { const l = [numbered(d.steps.map(shortStep)), numbered(d.steps.map(x => tinyStep(x))), numbered(d.steps.map(x => tinyStep(x, 7))), `${chain(d, 7)}.`]; return below(c.st, /\b(?:even|much|far|half|lot)\b/i.test(c.ins) ? l.slice(2) : l); },
    'other another': (d, c) => (W.same(c.st.body, flow(d)) ? '' : `The same steps as a running text:\n\n${flow(d)}`),
    versions: (d, c) => versions([['short', numbered(d.steps.map(x => tinyStep(x, 8)))], ['as a running text', flow(d)], ['as a checklist', d.steps.map(s => `- [ ] ${shortStep(s)}`).join('\n')], ['as one line', `${chain(d, 8)}.`]], c.n),
    'tense:past': d => `A guide tells somebody what to do now, so it has no past tense.${d.done ? ` When it is done, a short report fits:\n\n> I have ${d.done.replace(/\byour\b/g, 'my')}. [One sentence: what came out, or what was different from the guide.]` : ''}`,
    'tense:future': d => `A guide tells somebody what to do now, so it has no future tense.${d.goal ? ` As a plan it sounds like this:\n\n> Tomorrow I will ${d.goal.replace(/\byour\b/g, 'my')}. It takes ${d.in}.` : ''}`,
    'active direct calm shortsent': () => 'The steps are short and direct already: every one of them says what to do, and none of them is a passive sentence.',
    'formal polite': d => letterly('Dear [name],', d.goal ? `please find below the steps ${toDo1(d)}.` : 'please find the steps below.', d, 'Please do not hesitate to contact me if you have any questions.', 'Kind regards,\n[Your name]'),
    friendly: d => letterly('Hi!', `${d.goal ? `Here is how you ${d.goal}.` : 'Here is how it works.'} It takes only ${d.in}:`, d, 'If you get stuck, just ask me. Good luck!', ''),
    bright: d => join(`Good news: it takes only ${d.in}${d.goal ? ` ${toDo1(d)}` : ''}.`, all1(d), 'That is all, and the first time is the slowest one.'),
    personal: d => letterly('Hi [first name],', d.goal ? `you asked me how to ${d.goal}. This is how I do it:` : 'you asked me how it works. This is how I do it:', d, 'If it does not work, call me: [phone number].', 'Best wishes,\n[Your first name]'),
    convince: d => join('Steps convince nobody, a good reason does. Put it in front:', `> [What the reader gets out of it, for example "Then you can try things without disturbing anybody."] It takes only ${d.in}:`, all1(d)),
    'for:boss': d => `${d.goal ? `It takes ${d.in} ${toDo1(d)}.` : `It takes ${d.in}.`}\n\n- **What has to be done:** ${chain(d)}\n- **Who does it:** [name]\n- **How long it takes:** [for example ten minutes]\n- **What it costs:** [nothing, or the price]`,
    'for:customer': d => letterly('Dear [name of the customer],', lead1(d), d, 'If you have any questions, please write to us.', 'Kind regards,\n[Your company]'),
    'for:easy for:new': (d, c) => { const l = F.textHard(F.textRead(naked1(`${d.how}. ${d.steps.map(dot).join(' ')}`), '')).slice(0, 4); return join(`**${d.how}**`, all1(d), l.length && `**Words that are not easy**\n\n${list(l)}`, /new|colleague/i.test(c.ins) && 'If you get stuck: ask [name].'); },
    'for:team chat': d => join(`Hi everybody, ${lead1(d)}`, all1(d), 'Questions? Just ask me.'),
    sms: d => `Hi, ${d.goal ? `to ${d.goal}` : 'the steps'}: ${chain(d)}. Call me if you get stuck.`,
    points: d => list(d.steps),
    table: d => ['| Step | What to do |', '|---|---|', ...d.steps.map((s, i) => `| ${i + 1} | ${s.replace(/\|/g, '/')} |`)].join('\n'),
    steps: d => `These are steps already:\n\n${all1(d)}`,
    mail: d => `**Subject:** ${d.how}\n\n${letterly('Hello [name],', d.goal ? `here are the steps ${toDo1(d)}:` : 'here are the steps:', d, 'If something does not work, please write to me.', 'Best regards,\n[Your name]')}`,
    letter: (d, c) => { const mark = 'This place is for the list of the steps.', a = F.formKit.make(c.ins, `These are the steps ${toDo1(d)}. ${mark} If you have any questions, please write to me.`, { title: d.how }); return a.includes(mark) ? a.replace(` ${mark} `, () => `\n\n${all1(d)}\n\n`) : ''; },
    dialog: d => { const says = s => dot(begun(shortStep(naked1(s)))), nexts = ['And then?', 'All right. What comes next?', 'Done. And now?', 'What do I do after that?', 'I see. And then?']; return [`**A:** ${d.goal ? `How do I ${d.goal.replace(/\byour\b/g, 'my')}?` : 'How does it work?'}`, ...d.steps.flatMap((s, i) => [`**B:** ${i ? '' : 'It is easy. '}${says(s)}`, i < d.n - 1 ? `**A:** ${nexts[i % nexts.length]}` : '**A:** That was easy. Thank you!'])].join('\n\n'); },
    tweet: d => `${d.how} in ${d.in}: ${chain(d)}. #HowTo${/\b(?:SAP|BTP)\b/.test(d.steps.join(' ') + d.goal) ? ' #SAP' : ''}`,
    question: d => (d.goal ? `How do I ${d.goal.replace(/\byour\b/g, 'my')}?` : ''),
    title: (d, c) => (d.goal ? several([d.how, `${cap(d.goal)} in ${d.in}`, `${cap(d.goal)}: a short guide`, `${cap(d.goal)}, step by step`, `The first time: ${d.how.toLowerCase().startsWith('how') ? low(d.how) : d.how}`])(c) : ''),
    addtitle: d => `**${d.how}**\n\n${all1(d)}`,
    conclusion: d => join(all1(d), `That is all.${d.done ? ` Now you have ${d.done}.` : ''} If something does not work, go back to the last step that worked, and start again from there.`),
    greeting: d => join('Hello [name],', lead1(d), all1(d)),
    example: d => join(all1(d), '**For example:** [the names and values that you use yourself, so that the reader can compare]'),
    'q:back': d => `**What works**\n\n- **The right order:** ${d.in}, one after the other.\n${d.steps.some(s => /\*\*|›/.test(s)) ? '- **Exact names:** the reader finds the same words on the screen.\n' : '- **Short sentences:** every step says what to do.\n'}\n**What I would change**\n\n${numbered(tips1(d))}`,
    spell: (d, c) => spelled(c.st, tips1(d)),
    'q:who': d => `One person does all ${d.in}: the one who wants ${toDo1(d)}. Nobody else is named.`,
    'key q:key': d => { const v = d.goal.split(' ')[0], i = d.steps.findIndex(s => v && new RegExp(`(?:^|[*›\\s])${v}\\b`, 'i').test(s)); return i < 0 ? `No single step: each one builds on the one before. The thing to remember is the order: ${chain(d, 8)}.` : `The most important one is step ${i + 1}: ${dot(d.steps[i])}\n\n${d.n > 2 ? 'The others prepare it or check it.' : ''}`.trim(); },
    'q:todo': d => `These ${d.in}:\n\n${all1(d)}`,
    improve: d => join(`**${d.how}**`, before1, all1(d), ends1, '**What I changed**\n- **A line in front:** the reader sees at once whether something is missing\n- **A line at the end:** the reader knows when it is done\n\nThe places in brackets are empty on purpose: only you know these facts.'),
    story: d => join('**The yellow note**', `Maria wanted ${toDo1(d)}, and nobody was there to ask. So Maria tried it alone, made every mistake once, and wrote the way that worked on a yellow note: "${chain(d)}."`, `Two weeks later a new colleague stood at the desk. "Can you show me how ${toDo1(d).replace(/^to /, 'to ')}?"`, `Maria took the note off the screen and smiled. "Here. It takes ${d.in}. And when you know it by heart, give the note to the next one."`, 'The people are made up, the steps come from my last answer.'),
    sign: (d, c) => join(all1(d), `Best regards,\n${((/\b(?:as|with|from|by|name)\s+(?:the name )?["“]?(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)?)/u.exec(c.ins) || [])[1]) || '[Your name]'}`),
    html: d => `The same steps as HTML:\n\n\`\`\`html\n<h2>${d.how}</h2>\n<ol>\n${d.steps.map(s => `  <li>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')}</li>`).join('\n')}\n</ol>\n\`\`\``,
    markdown: d => `The same steps as Markdown, ready to copy:\n\n\`\`\`markdown\n## ${d.how}\n\n${all1(d)}\n\`\`\``,
    emoji: d => join(all1(d), 'Done! 🎉'),
    less1: (d, c) => { const m = /\b(first|second|third|fourth|fifth|last|1st|2nd|3rd|4th)\b/i.exec(c.ins), i = m ? (/last/i.test(m[1]) ? d.n - 1 : ['first', 'second', 'third', 'fourth', 'fifth'].findIndex((x, k) => m[1].toLowerCase() === x || parseInt(m[1], 10) === k + 1)) : -1; return i < 0 || i >= d.n ? '' : `${numbered(d.steps.filter((x, k) => k !== i))}\n\nCareful: without step ${i + 1} the reader may get stuck. It says: "${bare(naked1(shortStep(d.steps[i])))}".`; },
    long: d => (d.n > 9 ? `**A bit.** It has ${d.in}. Two groups with a headline each are easier to follow, or "Shorter" gives only the core of every step.` : `**No.** ${cap(d.in)} are easy to follow. From about ten steps on, two groups with a headline are better.`),
    askfirst: d => (d.goal ? join(`Do you want ${toDo1(d)}? It takes only ${d.in}:`, all1(d)) : ''),
    asklast: d => join(all1(d), 'Did it work, or where did you get stuck?'),
    funny: d => join(all1(d), `P.S. There is a secret step ${d.n + 1}: look very tired and tell everybody how difficult it was.`)
  });

  /* ---------- a complaint ---------- */
  const BUY = /\b(?:I|[Ww]e) (?:have |had |recently |just |also )*(ordered|bought|purchased|booked|rented|subscribed to|stayed (?:at|in))\s+([^.!?]+)/;
  const SHOP = /\b(?:technician|repair(?:ed)?|installed|ordered|bought|purchased|booked|rented|delivery|delivered|parcel|package|shipment|refund|money back|warranty|subscription|(?:your|the|my|our) (?:order|invoice|shop|store|hotel|website|customer service|hotline|company|restaurant|airline|service|product|booking))\b/i;
  const TROUBLE = /\b(?:broken|damaged|defective|faulty|wrong|incorrect|missing|dirty|rude|unfriendly|scratched|too (?:late|small|big|large|expensive|loud|cold|hot)|leak(?:s|ed|ing)|crash(?:es|ed)|disappoint(?:ed|ing|ment)|unacceptable|complain(?:t|ing)?|nobody|no one|never|not (?:yet )?(?:arrived|work(?:ing)?|delivered|come|received)|(?:do|does|did|has|have|had|is|was|were)(?:n['’]t| (?:still )?not)|charged (?:me|us)|instead of|cancel(?:led|ed)|still waiting|waiting for|should have|cannot|can['’]t|could not|couldn['’]t|always busy|too long|very (?:loud|slow|late|bad))\b/i;
  const NOSHOP = /\b(?:apologi[sz]e|(?:we|I) (?:are|am) (?:very |really |so )?sorry|thank you for your (?:message|order|mail|e-mail|patience))\b/i, OTHERS = /\b(?:our|the|a) (?:supplier|customer|client|vendor)s?\b(?! (?:service|support|care|hotline|centre|center)\b)|\b(?:have|has) (?:never|not) (?:yet )?paid\b|\b(?:overdue|outstanding)\b/i, GROUP = /^(?:all|everybody|everyone|team|colleagues|folks|guys|both)$/i;
  const WANTS = /\b(?:please|(?:could|can|would|will) you|(?:I|we) (?:want|need|expect|demand|would like|ask|request|insist)|(?:I|we)['’]d like|you (?:have to|must|should))\b/i;
  const FEELING = /\b(?:disappointed|angry|annoyed|unhappy|upset|dissatisfied|frustrated|unacceptable|not acceptable|not satisfied|bad service|never again)\b/i;
  const NOUNCUT = /(?:,.*| (?:on|in|at|from|for|with|last|this|yesterday|online(?=\s*$)|and|but|which|that|because|(?:an?|two|three|four|\d+) (?:days?|weeks?|months?|years?) ago)\b.*)$/i;
  const naked = t => t.replace(/^(?:an?|the|my|our|your|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+/i, ''), theOne = t => (/^(?:my|our|your|the)\b/i.test(t) ? low(t) : `the ${t.replace(/^an?\s+/i, '')}`);
  // usual sentences: the pattern, the formal wording, the other wording
  const SAYING = [
    [/\b(?:nobody|no one) (?:answers|answered|picks up)(?: my| our| the)? (?:calls|phone(?: calls)?)\b/i, 'I have tried to reach you by phone several times, but without success', 'I cannot reach anybody by phone'],
    [/\b(?:nobody|no one) (?:has )?(?:answered|answers|replied|replies)(?: to)?(?: my| our| the)? (?:e-?mails?|mails?|messages?|letters?)\b/i, 'my messages have not been answered yet', 'I have not heard from you yet'],
    [/\b(?:nobody|no one) (?:has )?(?:answered|replied)\b/i, 'I have not received an answer yet', 'there is still no answer'],
    [/\bhas still not arrived\b/i, 'has not arrived yet', 'is still on its way'], [/\bhave still not arrived\b/i, 'have not arrived yet', 'are still on their way'], [/\bI am still waiting for\b/i, 'I have not received', 'I do not have'],
    [/\b(still )?(does|do) not work\b/i, (m, still, v) => `${v === 'does' ? 'is' : 'are'} ${still || ''}not working`, (m, still, v) => `${v === 'does' ? 'is' : 'are'} ${still || ''}out of order`], [/\bleaks water\b/i, '', 'loses water'], [/\barrived with\b/i, 'was delivered with', 'came with'],
    [/\b(was|is) dirty\b/i, '$1 not clean', '$1 not clean'], [/\b(was|were|is|are) rude\b/i, '$1 not polite', '$1 unfriendly'], [/\b(was|is) broken\b/i, '$1 out of order', '$1 defective'], [/\bis wrong\b/i, 'is not correct', 'has a mistake in it'],
    [/\bI am (?:very |really |so |quite )?(?:disappointed|unhappy|upset)(?: (?:with|about|by) [^.,;!?]+)?/i, 'I am not satisfied with this', 'I am not happy about this at all'], [/\bcharged (me|us) for\b/i, 'charged $1 for', 'billed $1 for'], [/\bYou promised a delivery on\b/, 'The delivery was promised for', 'You promised to deliver it on'], [/\bstayed at your hotel\b/i, '', 'were guests in your hotel'],
    [/\b(I|we) bought\b/i, '$1 purchased', '$1 got'], [/\b(I|we) ordered\b/i, '', '$1 bought']
  ];
  const said = (s, n) => {
    let t = s; SAYING.forEach(r => { const to = r[n]; if (!to) return; t = t.replace(r[0], (...m) => { const y = typeof to === 'function' ? to(...m) : to.replace(/\$1/g, m[1]); return /^\p{Lu}/u.test(m[0]) && !/^I\b/.test(m[0]) ? cap(y) : y; }); });
    return t;
  };
  const NEEDED = /^(?:so |therefore,? )?(?:I|we) (?:still |now |urgently |really )*(?:need|want|expect|ask for|demand|would like(?: to (?:have|get))?)\s+(?!you\b|to\b|that\b)([^.!?]+)/i, ARRANGED = /\b(?:flight|seat|room|table|appointment|technician|date|trip|connection|train|hotel|car|place|meeting|delivery)s?\b/i;
  const DO = /^(?:so |therefore,? )?(?:please|(?:could|can|would|will) you(?: please| kindly)?)\s+(?!be\b)(\p{Ll}+ .+)$/iu;
  // "Where is my parcel?"
  const DIRECT = /^(where|when|why|how|what)\s+(is|are|was|were|will|can|has|have)\s+((?:my|our|your|the|this)\s+[\p{L}-]+|it|you|they|somebody|anybody)\b([^?]*)\?$/iu;
  // a day that the wish names already
  const SOON = new RegExp(`\\b(?:by|until|before)\\s+(?:${DATE}|noon|next week|the end\\b)|\\b(?:today|tomorrow|the same day|this week|next week)\\b`, 'i');
  // what the writer wants: ask = behind "Please", when = as a question, they = behind the name of the writer
  const WISH = [
    ['cancel', /\bcancel\b/i, (d, s) => { const it = (/\bcancel ((?:my|our|the|this) [^.,;]+?)(?= (?:and|by|as of|from|immediately)\b|[.,;]|$)/i.exec(bare(s)) || [])[1] || d.the; return { ask: `cancel ${it}`, when: `When will you confirm that ${it} is cancelled?`, they: `wants to cancel ${it.replace(/^(?:my|our)\b/i, 'the')}`, other: `Please confirm that ${it} is cancelled` }; }],
    ['money', /\b(?:money back|refund\w*|reimburse\w*|(?:pay|send|transfer)\b[^.]{0,20}\b(?:money|amount)\b[^.]{0,12}\bback)\b/i, d => ({ ask: `refund the ${/^(?:stay|book|rent)/.test(d.verb) ? '' : 'purchase '}price`, when: 'When will I get my money back?', last: 'When will I get it?', they: 'wants the money back', other: 'Please send me my money back' })],
    ['know', /\b(?:tell|let) (?:me|us)(?: know)? (?:when|where|whether|if|why|how|what)\b/i, (d, s) => { const m = /\b(when|where|whether|if|why|how|what)\b(.+)$/i.exec(bare(s)), of = t => t.replace(/\bit\b/, d.the); return { ask: `tell me ${m[1]}${of(m[2])}`, clause: `${m[1]}${of(m[2])}`, when: of(F.direct(s) || s), they: `wants to know ${m[1]}${of(m[2])}`, other: `Can you tell me ${m[1]}${of(m[2])}?` }; }],
    ['know', DIRECT, (d, s) => { const [, w, v, who, rest] = DIRECT.exec(s), it = `${w.toLowerCase()} ${who} ${v.toLowerCase()}${rest}`; return { ask: `tell me ${it}`, clause: it, when: s, they: `wants to know ${it.replace(/\b(?:my|our)\b/, 'the')}`, other: `Can you tell me ${it}?` }; }],
    ['correct', /\b(?:correct(?:ed)?|change) (?:the|this|my|our|your) (?:invoice|bill|order|amount|booking|address|name)\b/i, (d, s) => { const it = /\b(?:the|this|my|our|your) (\w+)/i.exec(s)[1].toLowerCase(); return { when: `When will I get the correct ${it}?`, last: 'When will I get it?', they: `wants a correct ${it}`, other: `Please check the ${it}, and send me the right one` }; }],
    ['new', /\b(?:replac\w+|exchang\w+|send (?:me|us) (?:an?|another|the)|new one)\b/i, (d, s) => { const m = /\bsend (?:me|us) ((?:an?|another|the) [^.,;]+)/i.exec(bare(s)), it = m && !/\bnew one\b/i.test(m[1]) ? m[1] : 'a replacement'; return { ask: `send me ${it}`, when: `When will I get ${it.replace(/^(?:an?|another)\b/i, 'the')}?`, last: `When will I get ${d.plural ? 'them' : 'it'}?`, they: `wants ${it}`, other: `Please replace ${d.plural ? 'them' : 'it'}` }; }],
    ['repair', /\b(?:repair\w*|fix\w*)\b/i, d => ({ ask: `repair ${d.the}`, when: `When will you repair ${d.the}?`, they: `wants ${d.the} to be repaired`, other: `Please have ${d.the} repaired` })],
    ['need', NEEDED, (d, s) => { const x = NEEDED.exec(bare(s))[1], ask = ARRANGED.test(x) ? `arrange ${x} for me` : `send me ${x}`; return { ask, when: `Can you ${ask}?`, last: 'Is that possible?', they: `needs ${x}`, other: `Please make sure that I get ${x}` }; }],
    ['call', /\b(?:call|ring|phone) (?:me|us)\b/i, () => ({ when: 'When will you call me?', they: 'waits for a call', other: 'Please give me a call' })],
    ['do', DO, (d, s) => { const x = bare(DO.exec(s)[1]); return { when: /\?$/.test(s) ? s : `Can you ${x}?`, last: 'Is that possible?', they: `asks ${d.seller} to ${x.replace(/\b(?:me|us)\b/g, 'them').replace(/\b(?:my|our)\b/g, 'their')}`, other: `I would be glad if you could ${x}` }; }],
    ['answer', /^/, () => ({ ask: 'tell me how you will solve this', when: 'How will you solve this?', they: 'waits for a solution', other: 'Please tell me what you will do now' })]
  ];
  const wishOf = (d, s) => {
    const [kind, , make] = WISH.find(([, re]) => re.test(s)), w = Object.assign({ kind }, make(d, s)), m = /^(?:so |therefore,? )?please\s+(.+)$/i.exec(bare(s)) || /^(?:could|can|would|will) you (?:please |kindly )?(.+)$/i.exec(bare(s)) || /^(?:I|we) (?:want|expect|ask|need|would like) you to (.+)$/i.exec(bare(s));
    return Object.assign(w, { text: s, ask: m && kind !== 'money' && kind !== 'know' ? m[1] : w.ask || 'solve this', last: w.last || w.when });
  };
  // "I" becomes "we" when several people write
  const ours = (d, t) => (!d.we ? t : t.replace(/\bI am\b/g, 'we are').replace(/\bI was\b/g, 'we were').replace(/\bI\b/g, 'we').replace(/\bmyself\b/g, 'ourselves').replace(/\bmy\b/g, 'our').replace(/\bme\b/g, 'us').replace(/(^|[.!?:]\s+|\n)(we|our)\b/g, (a, x, w) => x + cap(w)));
  // the same from the outside: "Peter ordered …", "the shop promised …"
  const seenBy = (d, s0) => { const shop = d.seller, s = s0.replace(/\bwe are\b/gi, 'I am').replace(/\bwe were\b/gi, 'I was').replace(/\bwe\b/gi, 'I').replace(/\bour\b/gi, 'my').replace(/\bus\b/g, 'me'), t = F.mailTold(s.replace(/\byou(?: have|['’]ve)\b/gi, `${shop} has`).replace(/\byou are\b/gi, `${shop} is`).replace(/\byou\b/gi, shop).replace(/\byour\b/gi, 'the').replace(/\bmy\b/gi, 'their').replace(/\bme\b/g, 'them'), d.who).replace(/\band (need|want|have|use|pay|live|work|expect|wait|hope|know|like|depend)\b/g, (y, v) => (/^(?:I|We)\b/i.test(s0) ? `and ${F.sForm(v)}` : y)); return cap(t); };
  const readComplaint = t => {
    const x = F.textRead(t, ''), body = x.m ? x.m.body : t, S = F.sentencesOf(body.replace(/\s*\n+\s*/g, ' ')).filter(s => !/^(?:many )?thanks?\b|\blook(?:ing)? forward\b|\bthank you\b/i.test(s)).map((s, i) => (i ? s : cap(s)));
    if (S.length < 2 || S.length > 14 || !/\b(?:I|my|me|we|our|us)\b/i.test(body) || !SHOP.test(body) || !TROUBLE.test(body) || NOSHOP.test(body) || OTHERS.test(body) || (x.m && GROUP.test(x.m.to))) return null;
    // somebody has to be spoken to: "your shop", a greeting, or a wish that only a shop can fulfil
    if (!x.m && !/\byou\b|\byour\b/i.test(body.replace(/\b(?:could|can|would|will|thank) you\b/gi, '')) && !WISH.some(([kind, re]) => /^(?:cancel|money|correct|new|repair)$/.test(kind) && S.some(y => WANTS.test(y) && re.test(y)))) return null;
    const f = x.m ? F.formKit.frame(x) : { hi: '', bye: '' }, buy = S.map(s => BUY.exec(s)).find(Boolean), first = buy && S.find(s => BUY.test(s)), asks = S.filter(s => s !== first && (WANTS.test(s) || /\?$/.test(s))), end = WISH.slice(0, -1).map(([, re]) => asks.find(s => re.test(s))).find(Boolean) || asks[0] || '', extra = asks.filter(s => s !== end && /^(?:please|(?:could|can|would|will) you)\b/i.test(s));
    const bill = (/\b((?:invoice|bill) (?:number |no\.? )?[A-Z]{0,4}-?\d[\d/-]*)/i.exec(body) || [])[1] || '';
    const thing = buy ? buy[2].replace(NOUNCUT, '').trim() : '', topic = thing ? null : F.formKit.topicOf(x), no = F.orderNo(t) || (/\b(?:parcel|package|shipment|booking)\b[^.]{0,20}?\b(\d{4,12})\b/i.exec(t) || [])[1] || '';
    const d = { framed: !!x.m, hi: f.hi, bye: f.bye, from: x.m && x.m.from, name: x.m ? x.m.from : '', subject: x.m && x.m.subject, body, no, thing, verb: buy ? buy[1] : '', we: !/\b(?:I|my|me)\b/.test(body), plural: /[^s]s$/i.test(naked(thing || (topic ? topic.the : ''))) };
    d.booked = /^(?:booked|rented|stayed)/.test(d.verb); d.number = d.booked ? 'booking number' : thing && !/^subscribed/.test(d.verb) || !/\b(?:technician|repair(?:ed)?|installed|subscri\w+)\b/i.test(body) ? 'order number' : 'customer number'; d.extra = extra; d.bill = bill; d.the = thing ? theOne(thing).replace(/^(?:your|my|our)\b/, 'the') : topic ? topic.the.replace(/^(?:my|our|your)\b/i, 'the').replace(/ with order number \d+$/, '') : 'this'; d.who = d.from || 'the customer'; d.short = d.from ? W.short(d.from) : 'the customer';
    d.day = (DAY.exec(first || '') || [])[1] || ''; d.span = /^stayed/.test(d.verb) ? (new RegExp(`\\b(?:from|on|in) (?:${DATE}|\\d{1,2})(?: (?:to|until) ${DATE})?`).exec(first) || [''])[0] : '';
    d.about = bill ? low(bill) : d.span ? `my stay ${d.span}` : /^(?:ordered|bought|purchased)$/.test(d.verb) && d.day ? `my order of ${d.day}` : no ? `order ${no}` : /^booked/.test(d.verb) ? 'my booking' : /^subscribed/.test(d.verb) ? 'my subscription' : d.the; d.their = d.about.replace(/^my\b/, 'the'); d.all = S.filter(s => s !== end && !extra.includes(s));
    d.seller = d.span || /\bhotel\b/i.test(body) ? 'the hotel' : /\b(?:flight|ticket|trip|tour|train|car|holiday|apartment|subscription|contract|membership|course)\b/i.test(`${thing} ${d.the}`) ? 'the company' : 'the shop';
    // "a flight from Hamburg to Rome for 12 June": with a booking the day belongs to the thing
    d.long = d.booked && !d.span ? buy[2].replace(/(?:,.*| (?:with (?:you|your)|(?:in|at|on) your|online|last|yesterday|and|but|which|that|because)\b(?! \d).*)$/i, '') : thing; if (d.booked && d.day && !d.long.includes(d.day) && first.includes(`for ${d.day}`)) d.long = `${d.long} for ${d.day}`;
    d.facts = d.all.filter(s => !(FEELING.test(s) && count(s) < 10)); d.troubles = d.facts.filter(s => (s !== first || /,? but\b/.test(s)) && !(/^(?:I|we|my|our)\b/i.test(s) && !TROUBLE.test(s))); d.order = first && !/,? but\b/.test(first) ? first : '';
    // "Your technician was here on Tuesday. It still does not work.": the first sentence only opens the story
    d.start = d.order || (d.troubles.length > 1 && d.troubles[0] === d.facts[0] && !TROUBLE.test(d.troubles[0]) && TROUBLE.test(d.troubles[1]) ? d.troubles[0] : ''); if (d.start && !d.order) d.troubles = d.troubles.slice(1); if (!d.troubles.length) return null;
    // "One of them", "Only 18" and "It" say nothing without the sentence before them
    d.named = s => { const all = thing.replace(/^the\s+/i, ''), t = s.replace(/^one of them\b/i, `One of the ${all}`).replace(/^(?:it|they)\b/i, cap(d.bill ? `the ${d.bill}` : d.the)); return t !== s ? t : (/^\d/.test(all) ? s.replace(/^((?:only |just )?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|some|none|half|both|many|most))\s+(?=(?:were|was|are|is|arrived|came|did|do|have|has|had)\b)/i, `$1 of the ${all} `) : s).replace(/^((?:\p{Lu}\p{Ll}+,? )?(?:I|we|you|they|nobody|somebody)\b[^,;:]*?\b)(?:it|them)\b/iu, `$1${d.the}`); }; d.simple = F.formKit.flat(x).filter(y => !y.ask && y.of !== end && !extra.includes(y.of) && !(FEELING.test(y.of) && count(y.of) < 10)).map(y => bare(y.s).replace(/^([^,]+), ((?:the|it|they) [^,]+)$/i, '$1, and $2'));
    d.want = wishOf(d, end || ''); d.asked = !!end; d.want.when = ours(d, d.want.when); d.want.last = ours(d, d.want.last); d.want.ask = ours(d, d.want.ask); d.want.other = ours(d, d.want.other); d.want.day = SOON.test(d.want.text); d.raw = t; return d;
  };
  const also = d => d.extra.map(s => ` ${/\?$/.test(s) ? s : dot(bare(s))}`).join('');
  const please = (d, more = d.want.day ? '' : ' by [date]') => `${d.want.clause ? `Please let ${d.we ? 'us' : 'me'} know${more} ${d.want.clause}.` : `Please ${d.want.ask}${more}.`}${also(d)}`, wanted = d => (!d.asked ? please(d, '') : /\?$/.test(d.want.text) ? d.want.text : dot(bare(d.want.text))), sorry = l => { let done = false; return l.map(s => { if (done || BUY.test(s) || !TROUBLE.test(s) || /^(?:You|I|We|Unfortunately)\b|\bshould have\b/.test(s)) return s; done = true; return `Unfortunately, ${low(s)}`; }); };
  // a subject line of the person stays
  const letter = (d, subject, ...text) => mail(d, typeof d.subject === 'string' && d.subject && !/^Urgent:/.test(subject) ? d.subject : subject, ...text), mine = d => (d.we ? d.about.replace(/^my\b/, 'our') : d.about), about = d => `Complaint about ${mine(d)}`;
  const clause = s => low(bare(s)), clauses = l => (l.length < 3 ? l.join(', and ') : `${l.slice(0, -1).join(', ')}, and ${l[l.length - 1]}`), one1 = d => { const [a, ...rest] = d.troubles, end = clause(/\?$/.test(wanted(d)) ? please(d, '').split(/(?<=\.) /)[0] : wanted(d)); return d.start ? `${bare(d.start)}, but ${clause(a)}, so ${end}.` : `${bare(a)}${rest[0] ? (/^You (?:had )?promised\b/.test(rest[0]) ? `, although ${clause(rest[0])}` : /,? but\b/.test(rest[0]) ? `: ${clause(rest[0])}` : `, and ${clause(rest[0])}`) : ''}, so ${end}.`; };
  const first1 = d => d.simple.filter(y => !BUY.test(y) && !d.start.startsWith(y))[0] || d.simple[0], small = d => { const t = d.named(first1(d)), day = d.booked && d.day && !d.span && !t.includes(d.day); return dot(day ? t.replace(d.the, `${d.we ? 'our' : 'my'} ${d.the.replace(/^the /, '')} for ${d.day}`) : t); };
  // W.tense answers with a remark when nothing changes
  const inPast = s => { if (/\b(?:was|were|had|did|has|have)\b/.test(s)) return s.replace(/(?<!\b(?:should|would|could|must|might) )\b(?:has|have)\b/g, 'had'); const t = W.tense(dot(s), 'past'); return !t || /\btense\b|\n/.test(t) ? s : t; };
  const COMPLAINED = {
    two: d => (d.start ? `${bare(d.start)}, but ${clause(d.troubles[0])}. ${wanted(d)}` : `${dot(bare(d.troubles[0]))} ${wanted(d)}`),
    short: d => letter(d, about(d), `${d.start ? `${bare(d.start)}, but ${clause(first1(d))}.` : small(d)} ${wanted(d)}`),
    brief: d => letter(d, about(d), `${small(d)} ${wanted(d)}`),
    formal: d => letter(Object.assign({}, d, { hi: /^dear\b/i.test(d.hi) ? d.hi : 'Dear Sir or Madam,', bye: `${/^dear (?!sir\b)/i.test(d.hi) ? 'Yours sincerely' : 'Yours faithfully'},\n${d.from || '[Your name]'}` }), about(d), sorry(d.facts.map(s => ours(d, said(s, 1)))).join(' '), please(d)),
    friendly: d => letter(Object.assign({}, d, { hi: d.hi.replace(/^dear sir or madam\b/i, 'Hello').replace(/^dear\b/i, 'Hello'), bye: `Best regards,\n${d.from || '[Your name]'}` }), about(d), sorry(d.facts).join(' '), `Could you please ${d.want.ask}?${also(d)} Thank you for your help!`),
    other: d => letter(d, about(d), d.all.map(s => ours(d, said(s, 2))).join(' '), `${dot(d.want.other)}${also(d)}`).replace(/\?\./g, '?'),
    direct: d => letter(d, about(d), `${cap(bare(wanted(d)))}: ${clauses(d.simple.map(clause))}.${also(d)} Please answer by [date].`)
  };
  // the problem from the outside, as one part of a sentence
  const told1 = d => d.troubles.slice(0, 3).map(y => { const t = bare(y).replace(/ with (?:the )?order number \d+/i, '').replace(d.no && d.their.includes(d.no) ? ` ${d.no}` : '\u0000', ''); return d.bill ? t.replace(new RegExp(`^(?:your|the|this) ${d.bill}\\b`, 'i'), 'it') : d.their === d.the ? t : d.named(t); }), seen = d => clauses(told1(d).map(y => low(bare(seenBy(d, y)))));
  // at the beginning of a text nobody knows yet who "they" are
  const opened = (d, t) => (d.from ? t.replace(/^Their\b/, `${cap(d.short)}'s`) : t.replace(/^Their\b/, "A customer's").replace(/^The customer\b/, 'A customer')).replace(/^(The [^.]*?)\btheir\b/, (y, a) => (a.includes(d.short) ? y : `${a}${d.from ? d.short : 'a customer'}'s`));
  // what the shop has to do now
  const duties = d => [`Look up ${d.their !== d.the || d.span ? d.their : d.thing ? `the order (${d.thing})` : `the case: ${d.their}`}`, `${cap(d.want.ask.replace(/\b(send|tell|give|call|pay|for) (?:me|us)\b/i, `$1 ${d.short}`).replace(/\bhow you will\b/, `how ${d.seller} will`).replace(/\b(?:my|our)\b/g, 'their'))}${d.want.kind === 'know' ? '' : ', or say why it is not possible'}`, ...d.extra.map(s => cap(bare(s).replace(/^(?:please|(?:could|can|would|will) you(?: please)?)\s+/i, '').replace(/\b(?:me|us)\b/, d.short))), `Answer ${d.from || 'the customer'}, best today`];
  const summary = d => `${d.from || 'A customer'} complains about ${d.their}: ${seen(d)}. ${cap(d.short)} ${d.want.they}.`;
  const numberless = d => !d.no && !d.bill, openPlaces = d => [numberless(d) && d.facts.includes(d.order) && d.number, 'phone number or e-mail address', !d.want.day && 'a day for the answer'].filter(Boolean);
  // the order sentence with an empty place for its number
  const withNumber = d => s => (s !== d.order || d.no ? dot(bare(s)) : `${bare(s)} (${d.number}: [${d.number}]).`);
  const proof = d => (/\b(?:broken|damaged|defective|faulty|scratch|dirty|leak|does not work|crash)/i.test(d.troubles.join(' ')) ? 'a photo of the damage' : /\b(?:invoice|charged|bill)\b/i.test(d.body) ? 'a copy of the invoice' : `the confirmation of the ${d.booked ? 'booking' : 'order'}`);
  const advice = d => [d.framed && !d.subject && `**Add a subject line**, for example "${about(d)}".`, numberless(d) && `**Add the ${d.number}**, so that nobody has to ask for it.`, !d.asked && '**Say what you want:** the money back, a new one or a repair.', !d.want.day && '**Name a day for the answer.** Without a day many complaints wait.', /^(?:I|We) (?:want|demand)\b/.test(d.want.text) && `**Ask instead of demanding:** "Please ${d.want.ask}" gets the same and stays friendly.`, `**Add proof:** ${proof(d)}.`].filter(Boolean);
  // the same from the side of the shop: "you cancelled my flight" becomes "we cancelled your flight"
  const SIDE = { 'i am': 'you are', 'we are': 'you are', 'i was': 'you were', 'we were': 'you were', 'you are': 'we are', 'you were': 'we were', i: 'you', we: 'you', me: 'you', us: 'you', my: 'your', our: 'your', your: 'our', yours: 'ours' };
  const answered = s => s.replace(/\b(?:I am|we are|I was|we were|you are|you were|I|we|me|us|my|our|yours?|you)\b/gi, (y, at) => SIDE[y.toLowerCase()] || (/(?:^|[,;:] |\b(?:that|and|but|because|yesterday|today|when|as|if|although|than|then) )$/i.test(s.slice(0, at)) ? 'we' : 'us'));
  const can = d => `We will check today whether we can ${answered(d.want.ask)}, and let you know by [time].`;
  const promise = d => ({ money: 'We will refund the price within [number] days.', know: `[Your answer: ${d.want.clause}]`, correct: 'You will get the correct one by [date].', new: `We will ${answered(d.want.ask)} by [date].`, repair: `We will ${answered(d.want.ask)} by [date].`, cancel: `We have done what you asked for: ${answered(d.want.ask).replace(/^cancel (.+)$/i, '$1 is cancelled')} as of [date].`, need: can(d), do: can(d), call: 'We will call you today at [time].' }[d.want.kind] || 'We will look into it today, and tell you by [date] how we will solve it.');
  const complaint = table({
    one: d => one1(d),
    sentences: (d, c) => (c.n === 2 ? COMPLAINED.two(d) : ''),
    words: (d, c) => (c.n < count(c.st.full) ? fitting([COMPLAINED.short(d), COMPLAINED.brief(d), COMPLAINED.two(d), one1(d), `${small(d)} ${wanted(d)}`, `${small(d)} ${d.want.when}`, small(d), `${cap(about(d))}.`], c.n) : ''),
    'shorter half': (d, c) => below(c.st, [/\b(?:even|much|far|half|lot)\b/i.test(c.ins) ? COMPLAINED.brief(d) : COMPLAINED.short(d), COMPLAINED.brief(d), `${small(d)} ${wanted(d)}`]),
    sum: d => summary(d),
    longer: d => join(letter(d, about(d), d.all.map(withNumber(d)).join(' '), `[Two or three sentences with the details: what exactly is wrong, since when, and what you have done so far]`, `I have added ${proof(d)}. ${please(d)}`, 'You can reach me at [phone number or e-mail address].'), 'The places in brackets are empty on purpose: only you know these facts. Take out what you do not need.'),
    'other another': (d, c) => fresh(c.st, [COMPLAINED.other(d), COMPLAINED.friendly(d), COMPLAINED.formal(d), COMPLAINED.short(d)]),
    versions: (d, c) => versions([['short', COMPLAINED.short(d)], ['more formal', COMPLAINED.formal(d)], ['friendlier', COMPLAINED.friendly(d)], ['more direct', COMPLAINED.direct(d)], ['in other words', COMPLAINED.other(d)]], c.n),
    'tense:future': () => 'A complaint speaks about something that has already happened, so the future tense does not fit to it. What can stand in the future is the end: "If I do not hear from you by [date], I will [what you will do then]."',
    active: (d, c) => F.formKit.active(c.st.full, 'you'),
    'formal polite calm': d => COMPLAINED.formal(d),
    friendly: d => COMPLAINED.friendly(d),
    direct: d => COMPLAINED.direct(d),
    bright: d => letter(d, about(d), sorry(d.facts).join(' '), `${please(d)} I am sure that we can solve this quickly, and I would be glad to order from you again.`.replace('to order from you again', d.span ? 'to stay with you again' : 'to order from you again')),
    personal: d => letter(Object.assign({}, d, { hi: 'Dear [name of the person who is responsible for it],' }), about(d), `[One line that only you can write, for example: "I have been your customer since [year], and so far everything went well."]`, d.facts.join(' '), `${please(d)} I would be happy if you took care of it personally.`),
    urgent: d => letter(d, `Urgent: ${low(about(d))}`, d.facts.join(' '), `This is urgent, because [the reason${d.span || d.want.day || d.want.kind === 'money' ? '' : `, for example: ${d.we ? 'we' : 'I'} need ${/correct|bill/.test(d.want.kind + d.bill) || !d.plural ? 'it' : 'them'} on Monday`}]. ${please(d)} You can reach me at [phone number].`),
    convince: d => join(letter(d, about(d), d.facts.map(withNumber(d)).join(' '), `I have added ${proof(d)}. [What you have done so far, with dates, for example: "I called on 5 May and on 7 May."]`, `${please(d)} [What you will do after that day, for example: "Otherwise I will ask a consumer advice centre for help."]`), '**What makes it stronger**\n- Proof: a photo, the order number, the dates of your calls\n- One clear wish with a day\n- What happens after that day\n\nFacts convince more than strong words, and only you know them.'),
    'for:boss': d => join('Hello [name],', ours(d, `There is a problem with ${mine(d)}: ${clauses(told1(d).map(y => clause(y).replace(/\byou\b/gi, d.seller).replace(/\byour\b/gi, 'the')))}.`), `${ours(d, `I ${d.want.they.replace(/^(want|wait|need|ask)s/, '$1').replace(/\bthem\b/, 'me').replace(/\btheir\b/, 'my')}`)}. [What your boss should do or know${d.span ? '' : ', for example: "May I order somewhere else?"'}]`, `Best regards,\n${d.from || '[Your name]'}`),
    'for:customer': d => `A complaint comes from the customer, so it cannot be written for one. If you work for ${d.seller}, say "Write a reply", and I answer ${d.from || 'the customer'}. If you want your customers to know about a problem, tell me what happened in your own words.`,
    'for:child': d => `${opened(d, d.facts.slice(0, 4).map(s => dot(seenBy(d, s))).join(' '))} When you pay for something and it is not right, you may say so, and ${d.seller} has to help you. That is why ${d.short} wrote this letter. ${cap(d.short)} ${d.want.they}.`.replace(/\s+/g, ' '),
    'for:easy for:expert': () => 'A complaint needs no special knowledge: it says what happened and what the writer wants, so everybody understands it as it is.',
    'for:new': d => join('Hi [name],', `Here is a complaint that we have to answer. ${summary(d)}`, 'These are the next steps:', numbered(duties(d).map(y => `${y}.`)), 'If something is not clear, just ask me.', 'Best regards,\n[Your name]'),
    'for:team chat': d => join(`Hi team, a customer${d.from ? `, ${d.from},` : ''} has a problem with ${d.their}: ${seen(d)}. The customer ${d.want.they}. Who can take care of it?`, `This is a message for the team of ${d.seller}. If you are the customer yourself, say "For my boss", and I write it from your side.`),
    letter: d => F.formKit.make('Turn this text into a letter', join(`**Subject:** ${about(d)}`, /^dear\b/i.test(d.hi) ? d.hi : 'Dear Sir or Madam,', cap(d.body), d.bye || 'Yours faithfully,\n[Your name]')),
    mail: d => (d.subject ? '' : join(`**Subject:** ${about(d)}`, d.hi || 'Dear Sir or Madam,', cap(d.body), d.bye || 'Kind regards,\n[Your name]')),
    points: d => [d.start && !d.order && ['Before', clause(d.start)], d.bill || d.span ? ['What it is about', d.their] : d.thing ? [d.booked ? 'Booking' : /^subscribed/.test(d.verb) ? 'Subscription' : 'Order', `${d.long.replace(/^(?:your|the) /i, '')}${d.day && !d.long.includes(d.day) ? `, ${d.day}` : ''}${d.no ? `, number ${d.no}` : ''}`] : ['What it is about', d.no && !/\d/.test(d.the) ? `${d.the}, order number ${d.no}` : d.the], ['Problem', clause(d.named(d.troubles[0]))], ...d.facts.filter(y => y !== d.start && y !== d.troubles[0]).map(y => ['Also', clause(y)]), ['What I want', d.want.they.replace(/^asks the \w+ to /, 'that you ').replace(/^(?:wants|waits for|needs)\s+/, '')]].filter(Boolean).map(([a, b]) => `- **${ours(d, a)}:** ${b}`).join('\n'),
    table: d => ['| What | Details |', '|---|---|', ...[['From', d.from || 'the customer'], ['About', d.bill || d.span ? d.their : d.thing ? `${d.long.replace(/^your\b/i, 'the')}${d.day && !d.long.includes(d.day) ? `, ${d.verb} ${onDay(d.day)}` : ''}` : d.the], [cap(d.number), d.no || (numberless(d) ? 'missing' : '')], ...told1(d).map((y, i) => [i ? '' : 'Problem', cap(bare(seenBy(d, d.named(y))))]), ['What the customer wants', d.want.they.replace(/^asks (the \w+) to /, 'that $1 will ').replace(/^(?:wants|waits for|needs)\s+/, '')]].filter(r => r[1]).map(r => `| ${r[0]} | ${r[1]} |`)].join('\n'),
    steps: d => `**What happened**\n${numbered(d.facts.map((y, i) => (i ? dot(bare(seenBy(d, d.named(y)))) : opened(d, dot(bare(seenBy(d, d.named(y))))))))}\n\n**What has to be done now**\n${numbered(duties(d).map(y => `${y}.`))}`,
    sms: d => words(d.framed && d.hi, low(COMPLAINED.two(d)), d.from).replace(/^(?!hi\b|hello\b|dear\b)./i, y => y.toUpperCase()),
    // a known case (late, damaged, invoice …) has its own answer in js/fakellm-app.js
    reply: d => (F.caseOf(d.raw).k && !d.booked ? '' : join(`Dear ${d.from || '[name of the customer]'},`, `Thank you for your message. I am sorry that ${clauses(d.troubles.slice(0, 3).map(y => answered(clause(d.named(bare(y)))).replace(/^now (it|they) (is|are)\b/, '$1 $2 now'))).replace(/, and (now (it|they) (is|are)\b)?/g, (y, a, who, be) => `, and that ${a ? `${who} ${be} now ` : ''}`).replace(/\s{2,}/g, ' ')}.`, promise(d), 'Kind regards,\n[Your name]', 'The promise in this reply is only a proposal: change it to what you can really do.')),
    funny: () => 'A complaint should stay serious: with a joke in it nobody is sure whether you mean it. "Friendlier" keeps it warm without one.',
    dialog: d => {
      const l = d.troubles.map(y => dot(bare(y))), number = numberless(d) ? ` What is your ${d.number}?` : '', give = number ? `[${d.number}]. ` : '';
      const talk = d.start ? [`**Customer:** Hello. ${dot(bare(d.start))}`, '**Service:** Good morning. What is the problem?', `**Customer:** ${l.join(' ')}`, `**Service:** I am sorry to hear that.${number || ' What can we do for you?'}`, `**Customer:** ${give}${d.want.when}`] : [`**Customer:** Hello. ${l[0]}`, `**Service:** Good morning. I am sorry to hear that.${number || ' Is there anything else that I should know?'}`, `**Customer:** ${give}${[...l.slice(1), d.want.when].join(' ')}`];
      return [...talk, '**Service:** I will check it today and call you by [time].'].join('\n');
    },
    poem: d => `**A small complaint**\n\nI ordered something, it was wrong,\nI called, the music played too long.\nNobody came, nobody wrote,\nand so I send this little note:\n\nI do not want to fight or shout,\nI only want to sort it out.\n${{ money: 'So take it back, and we are through:\nthe money comes to me, from you.', new: 'So take it back, and we are through:\na new one comes to me, from you.', know: 'So name a day, and we are through:\none honest answer comes from you.' }[d.want.kind] || 'So look at it, and we are through:\none honest answer comes from you.'}`,
    tweet: d => join(`${small(d).replace(/,? (?:with )?(?:the |my |our )?(?:order |booking )?number \S*\d\S*(?= )/i, '').replace(/\b(invoice|bill|order|parcel|booking) [A-Z]{0,4}-?\d[\d/-]*/i, '$1')} ${d.want.when} @[name of ${d.seller}], please answer. #${naked(d.bill ? 'invoice' : d.thing || d.the).replace(/\s*\b\S*\d\S*/g, '').split(/\s+/).map(cap).join('').replace(/[^\p{L}\d]/gu, '')} #CustomerService`, `Do not write your ${d.number}, your address or your phone number in public.`),
    question: d => `${d.facts.map(s => dot(bare(s))).join(' ')} ${d.want.when}`,
    title: (d, c) => several([about(d), d.want.when, bare(small(d)), `${cap(d.their)}: a problem and no solution yet`, `${cap(d.their)}: please answer by [date]`])(c),
    conclusion: d => letter(d, d.subject || '', d.framed ? cap(d.body) : d.body, 'I look forward to your answer by [date].'),
    example: d => `A complaint needs no example, it needs proof: ${proof(d)}, the ${d.number} and the dates of your calls or e-mails. "More details" gives you empty places for that.`,
    'missing q:gaps': d => `These facts would help ${d.seller} to solve it quickly:\n\n${list([numberless(d) && `**The ${d.number}${d.span ? ' and the room' : ''}**`, '**How to reach you:** a phone number or an e-mail address', !d.want.day && '**Until when** you expect an answer', d.want.kind === 'money' && '**How to pay back**, for example to the card that you paid with', !d.asked && '**What you want:** the money back, a new one or a repair', `**Proof:** ${proof(d)}`].filter(Boolean))}`,
    'q:back': d => `**What works**\n- It says what happened${d.day || d.span ? ' and when' : ''}, without long explanations.\n${d.asked ? `- It says what you want: "${bare(d.want.text)}".` : '- It stays with the facts.'}\n\n**What I would change**\n${numbered(advice(d))}\n\nSay "Rewrite it with your changes", and I write it.`,
    spell: (d, c) => spelled(c.st, advice(d)),
    'q:who': d => `- **${cap(d.who)}** ${d.order && d.thing ? `${d.verb} ${d.long.replace(/^your\b/i, 'the')}${d.span ? ` ${d.span}` : d.day && !d.long.includes(d.day) ? ` ${onDay(d.day)}` : ''} and ` : ''}${d.want.they}.\n- **${cap(d.seller)}** should ${d.want.ask.replace(/\b(send|tell|give|call|pay|for) (?:me|us)\b/i, '$1 them').replace(/\b(?:my|our)\b/g, 'their').replace(/\bhow you will\b/, 'how it will')}.`,
    'key q:key': d => `**${cap(d.who)} ${d.want.they}**, because ${low(bare(seenBy(d, d.named(first1(d)))))}.`,
    'q:todo': d => `If you work for ${d.seller}:\n\n${duties(d).map(y => `- [ ] ${y}`).join('\n')}\n\nIf you wrote it yourself:\n\n- [ ] Add ${numberless(d) ? `the ${d.number} and ` : ''}${proof(d)}\n- [ ] ${d.want.day ? 'Send it' : 'Name a day for the answer, and send it'}`,
    'explain q:wants': d => `It is a complaint. ${summary(d)}`,
    improve: d => join(letter(Object.assign({}, d, { subject: d.subject || true }), about(d), d.facts.map(withNumber(d)).join(' '), `${please(d)} You can reach me at [phone number or e-mail address].`), `**What I changed**\n${[d.framed && !d.subject && '- **Subject line:** the reader sees at once what it is about', d.asked && /^(?:I|We) (?:want|demand|expect)\b/.test(d.want.text) && `- **A request instead of a demand:** "${bare(d.want.text)}" became "Please ${d.want.ask}"`, d.all.length > d.facts.length && `- **Left out:** "${bare(d.all.find(y => !d.facts.includes(y)))}". Facts convince more than feelings`, `- **Empty places:** ${and(openPlaces(d))}`].filter(Boolean).join('\n')}`),
    story: d => { const n = d.short, N1 = cap(n), own = Object.assign({}, d, { who: n }), first = t => (d.from || /\ba customer\b/i.test(t) ? t : t.replace(/\b[Tt]he customer\b/, y => (y[0] === 'T' ? 'A customer' : 'a customer'))); return first( `**A letter with a small problem**\n\n${d.order && !d.span ? `${dot(cap(seenBy(own, d.order)))} It was nothing special, only something that makes life a little easier.` : d.start ? dot(opened(d, seenBy(own, d.start))) : `It was an ordinary week, and ${n} was looking forward to ${d.the}.`}\n\nThen came the surprise: ${clauses(told1(d).map(y => low(bare(inPast(seenBy(own, d.named(y)))))))}.\n\n${N1} sat down and wrote a letter. It was short and clear. "${wanted(d)}" stood at the end.\n\nIn ${d.seller} somebody read it twice. "Let us solve this one first," they said, and picked up the phone.\n\nThe names and the ending are made up, the problem comes from your text.`).replace(/\bIn the company\b/, 'At the company').replace('The names and the ending are', d.from ? `The people in ${d.seller} and the ending are` : 'The names and the ending are'); },
    askfirst: d => letter(d, d.subject || '', `${d.want.when} ${d.facts.map(s => dot(bare(s))).join(' ')}`),
    asklast: d => (/\?$/.test(d.want.text) && d.body.trim().endsWith(d.want.text) ? `The text has a question at its end already: "${d.want.text}"` : '') || letter(d, d.subject || '', d.want.kind === 'know' ? `${d.facts.map(s => dot(bare(s))).join(' ')} ${d.want.when}` : `${cap(d.body)} ${d.want.last}`)
  });

  /* ---------- which text it is ---------- */
  const KINDS = [
    ['invitation', readInvitation, invitation],
    ['complaint', readComplaint, complaint],
    ['request', readRequest, request],
    ['guide', readGuide, guide]
  ];
  // the whole answer to a wish, or '' when the general rules know it better.
  // A new wording is written from all facts, so it does not fit to a version that was shortened on purpose or to another form of the text
  F.textOwn = (w, st) => {
    const key = keyOf(w); if (st.form && !/^(?:form|facts)$/.test(w.gives)) return ''; if (st.less && w.gives === 'text') return '';
    for (const [kind, read, rows] of KINDS) {
      if (!rows.has(key) || (st.kind === 'told' && kind !== 'guide')) continue; const d = read(st.head + st.full, st) || read(st.head + st.src, st), a = d && rows.get(key)(d, { st, w, ins: w.ins || '', n: number(w.ins) }); if (a) return a;
    }
    return '';
  };
  F.textOwnKey = keyOf;
  // a request without a greeting can be a question to the chat itself, so it is no text for these two
  const knownAs = t => { for (const [kind, read, rows] of KINDS) { const d = read(t); if (d) return kind === 'request' && !d.framed ? null : { kind, d, rows }; } return null; };
  F.textOwnKind = t => (knownAs(t) || { kind: '' }).kind;
  // a pasted text without a task: what it is, and in one sentence what it says
  F.textOwnFirst = t => { const k = knownAs(t), short = k && k.rows.get('one')(k.d, {}); return short ? { kind: k.kind, short } : null; };
})();
