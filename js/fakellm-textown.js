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

  /* ---------- days, hours and places ---------- */
  const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)', WEEKDAY = '(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';
  const DATE = `(?:(?:[Nn]ext |[Tt]his )?${WEEKDAY}(?:,? (?:the )?\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}|,? ${MONTH} \\d{1,2})?(?:,? \\d{4})?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}(?: \\d{4})?|${MONTH} \\d{1,2}(?:, \\d{4})?|[Tt]omorrow|[Tt]onight|[Tt]oday)`, DAY = new RegExp(`\\b(${DATE})\\b`);
  const CLOCK = "\\d{1,2}(?::\\d\\d)?(?: ?(?:am|pm|o'clock))?", HOUR = new RegExp(`\\b(?:at|from) (${CLOCK}(?: (?:to|until|till) ${CLOCK})?)(?![\\d.])`, 'i');
  const label = (t, name) => (new RegExp(`^[ \\t]*(?:[-*•][ \\t]+)?\\**${name}:\\**[ \\t]*(.+)$`, 'im').exec(t) || [])[1] || '';
  const onDay = day => (!day ? '' : /^(?:next|this|tomorrow|tonight|today)\b/i.test(day) ? low(day) : `on ${day}`);
  const inPlace = p => (!p ? '' : /^online$/i.test(p) ? 'online' : `${/^\[|^(?:the|our|my|room|building|hall)\b/i.test(p) || !/\d$/.test(p) ? 'in' : 'at'} ${/^(?:The|Our|My)\b/.test(p) ? low(p) : p}`);

  /* ---------- an invitation ---------- */
  const INVITES = /\b(?:invite you(?: all)? to|you(?: are|['’]re)(?: \w+){0,2} invited to|join us (?:for|at)|you are(?: \w+)? welcome (?:to|at))\s+(.+)$/i;
  const EVENT = /^((?:(?:an?|the|our|my|this) )?[^,.!?;:]+?)(?= (?:on|at|in|this|next|tomorrow|today|tonight|from|where|which|that|and|by|before|after|because|when)\b|[,.!?;:]|$)/i;
  const ANSWER = /\b(?:let (\p{L}+) know|(?:tell|write to|call) (\p{L}+)|answer|reply|respond|register|sign up)\b/iu;
  const SORT = [['food', /\b(?:lunch|dinner|breakfast|barbecue|picnic|brunch|pizza|coffee)\b/i], ['party', /\b(?:party|celebration|birthday|wedding|anniversary|festival)\b/i], ['work', /\b(?:workshop|training|meeting|webinar|seminar|course|talk|demo|conference|session|call|kick-?off)\b/i]];
  const NAMED = /^(?!(?:All|Everybody|Everyone|Team|Colleagues|Friends|Sir|Madam)\b)(?:(?:Mr|Mrs|Ms|Dr|Prof)\.? )?\p{Lu}\p{Ll}+/u;
  const readInvitation = t => {
    const x = F.textRead(t, ''), body = x.m ? x.m.body : t, l = body.split(/\n+/).filter(y => !/^[ \t]*(?:[-*•][ \t]+)?\**(?:When|Where)\b[^:\n]*:/i.test(y)).flatMap(y => F.sentencesOf(y));
    const first = l.find(s => INVITES.test(s)), m = first && EVENT.exec(INVITES.exec(first)[1]); if (!m || count(m[1]) > 9) return null;
    const what = m[1].trim(), name = what.replace(/^(?:an?|the|our|my|this)\s+/i, ''), rest = first.slice(first.indexOf(what) + what.length);
    const line = label(t, 'When'), day = (DAY.exec(line || rest) || DAY.exec(body.replace(/\bby [^.\n]+/g, '')) || [])[1] || '', at = line ? bare(line.replace(day, '').replace(/^[\s,]+/, '')) : (HOUR.exec(body) || [])[1] || ''; if (!day) return null;
    const place = bare(label(t, 'Where')) || (/\bonline\b/i.exec(rest) || [])[0] || ((/\b(?:in|at) ((?:the |our |my )?[\p{L}\d][^,.;!?\n]*)/u.exec(rest.replace(DAY, ' ').replace(HOUR, ' ')) || [])[1] || '').trim();
    const ask = l.find(s => s !== first && ANSWER.test(s)) || '', who = ANSWER.exec(ask) || [], until = (new RegExp(`\\b(?:by|until|before) (\\[[^\\]]+\\]|${DATE}\\b)`).exec(ask) || [])[1] || '';
    const also = ((/\b(?:if|whether) you (?:are coming|can come|will come|will attend|can attend|come)( and .+)$/i.exec(bare(ask)) || [])[1] || '').replace(/^ and if\b/, ' and whether'), f = x.m ? F.formKit.frame(x) : { hi: 'Hi everybody,', bye: 'Best regards,\n[Your name]' };
    const d = { a: what, the: `the ${name}`, name: cap(name), day, hour: at, place, until, me: who[1] || who[2] || 'me', also, hi: f.hi || 'Hi everybody,', bye: f.bye, from: f.bye.split('\n').pop(), subject: x.m && x.m.subject, body: x.m && x.m.body, listed: !!line, one: x.m && NAMED.test(x.m.to) };
    d.on = onDay(day); d.at = at ? `${/^(?:from|\[)/.test(at) || !/ (?:to|until|till) /.test(at) ? 'at' : 'from'} ${at}` : ''; d.in = inPlace(place); d.all = words(d.on, d.at, d.in); d.we = /\b(?:we|our|us)\b/i.test(`${first} ${ask}`);
    d.too = also.replace(/^ and /, ', also '); d.sign = (/\b(register|sign up)\b/i.exec(ask) || [''])[0].toLowerCase(); d.spot = /^(?:the|our|my)\b/i.test(place) ? d.in : place;
    // "our summer party is on Friday", but "there is a team lunch on Friday"
    d.own = !/^an?\b/i.test(what); d.is = d.own ? `${cap(what)} is ${d.on}` : `There is ${what} ${d.on}`; d.to = d.own ? d.the : what; d.sort = (SORT.find(([, re]) => re.test(name)) || ['other'])[0]; d.more = l.filter(s => s !== first && s !== ask && !/^(?:many )?thanks?\b|\blook forward\b|\bif you have (?:any )?questions\b/i.test(s)); return d;
  };
  const lines = d => (d.listed ? `- **When:** ${cap(d.day)}${d.hour ? `, ${d.hour}` : ''}${d.place ? `\n- **Where:** ${cap(d.place)}` : ''}` : ''), ifNot = d => (d.listed ? '' : ` ${d.all}`), by = d => (d.until ? ` by ${d.until}` : '');
  const tell = (d, how = '') => (d.sign ? `${d.sign}${by(d)}` : `tell ${d.me}${by(d)}${how ? ` ${how}` : ''}`);
  const come = (d, how = 'whether you can come') => `Please ${tell(d, how)}${d.sign ? d.too : d.also}.`, title = d => `${d.name} ${d.on}`, extra = d => d.more.map(dot).join(' ');
  const writer = d => (/^(?:me|us)$/.test(d.me) ? 'the writer' : d.me), telling = d => (d.sign ? `${cap(d.sign)}${by(d)}` : `Tell ${writer(d)}${by(d)} whether you can come${d.also}`);
  const mail = (d, subject, ...text) => join(d.subject ? `**Subject:** ${subject}` : '', d.hi, text, d.bye);
  const has = d => (/^(?:my|this)\b/i.test(d.a) ? `${cap(d.a)} is` : `We have ${d.a}`);
  const INVITED = {
    two: d => `You are invited to ${d.a} ${d.all}. ${come(d)}`,
    short: d => mail(d, title(d), `You are invited to ${d.a} ${d.all}. Can you come? Please answer${by(d)}.`),
    brief: d => mail(d, title(d), INVITED.tiny(d)),
    tiny: d => `${title(d)}${d.hour ? `, ${d.hour}` : ''}${d.spot ? `, ${d.spot}` : ''}. Can you come? Please answer${by(d)}.`,
    formal: d => mail(Object.assign({}, d, { hi: d.one ? d.hi.replace(/^(?:hi|hello|hey)\b/i, 'Dear') : 'Dear colleagues,', bye: `Kind regards,\n${d.from}` }), `Invitation: ${title(d)}`, `It is a pleasure to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), d.sign ? come(d) : /^(?:me|us)$/.test(d.me) ? `${d.me === 'us' ? 'We' : 'I'} would be grateful if you could let ${d.me} know${by(d)} whether you will attend${d.also}.` : `Please let ${d.me} know${by(d)} whether you will attend${d.also}.`),
    friendly: d => mail(Object.assign({}, d, { hi: d.hi.replace(/^(?:dear|hello)\b/i, 'Hi'), bye: `Cheers,\n${d.from}` }), `${title(d)}: are you in?`, `${has(d)}${d.listed ? ` ${d.on}` : ifNot(d)}, and it would be great to have you there!`, lines(d), extra(d), `Just ${tell(d, 'if you are coming')}${d.sign ? d.too : d.also.replace(/^ and whether/, ' and if')}. I look forward to it!`),
    other: d => mail(d, `You are invited: ${low(d.name)} ${d.on}`, d.own ? `${cap(d.a)} is ${d.listed ? d.on : d.all}, and you are invited.` : `${cap(d.on)} there is ${d.a}${d.listed ? '' : ` ${words(d.at, d.in)}`}, and you are invited.`, lines(d), extra(d), `Will you be there? Please ${tell(d)}${d.too}.`)
  };
  const AWAITS = { food: ['What there is to eat', 'for example the menu or the name of the restaurant'], party: ['What awaits you', 'for example music, food or a surprise'], work: ['What it is about', 'for example three topics'], other: ['What awaits you', 'the most interesting point'] };
  const places = d => [d.more.length ? '' : `- **${AWAITS[d.sort][0]}:** [${AWAITS[d.sort][1]}]`, /^from/.test(d.at) ? '' : `- **How long it takes:** [for example ${d.sort === 'party' ? 'until 10 pm' : 'one hour'}]`, d.sort === 'work' ? '- **What to bring:** [for example your laptop]' : '- **What it costs:** [for example nothing, the company pays]'].filter(Boolean).join('\n');
  const KIDS = { food: 'That means: people who work together sit down at one table and eat together.', party: 'That means: people meet, eat, talk and laugh together.', work: 'That means: people sit together, talk about their work and learn something new.', other: 'That means: people meet and do something together.' };
  const HURRY = { food: 'I have to book the table', party: 'I have to order food and drinks', work: 'I have to book the room', other: 'I have to know how many people come' };
  const JOKE = { food: 'P.S. There is no PowerPoint. Only plates.', party: 'P.S. Dancing is allowed, but nobody has to.', work: 'P.S. All questions are welcome, also the ones that you did not dare to ask last time.', other: 'P.S. Good mood is not required, but it helps.' };
  const invitation = table({
    one: d => `You are invited to ${d.a} ${d.all}${!d.until ? '' : d.sign ? `, and you should ${d.sign} by ${d.until}` : `, and you should tell ${writer(d)} by ${d.until} whether you can come${d.also}`}.`,
    sentences: (d, c) => (c.n === 2 ? INVITED.two(d) : ''),
    words: (d, c) => (c.n < count(c.st.full) ? fitting([INVITED.short(d), INVITED.brief(d), INVITED.two(d), INVITED.tiny(d), `${title(d)}. Can you come?`, title(d)], c.n) : ''),
    'shorter half sum': (d, c) => below(c.st, [/\b(?:even|much|far|half|lot)\b/i.test(c.ins) ? INVITED.brief(d) : INVITED.short(d), INVITED.brief(d), INVITED.tiny(d), `${title(d)}: can you come?`]),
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
    urgent: d => mail(Object.assign({}, d), `Please answer today: ${low(d.name)} ${d.on}`, `I still need your answer for ${d.the}${d.listed ? ` ${d.on}` : ifNot(d)}, because [the reason, for example: ${HURRY[d.sort]}].`, lines(d), `Can you come? Please tell ${d.me} today by [time].`),
    convince: d => join(mail(d, `${title(d)}: [the best reason to come]`, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}. Three good reasons to come:`, `- [What is special, ${AWAITS[d.sort][1]}]\n- [Who comes, for example the whole team and the new colleagues]\n- [${/^from/.test(d.at) ? 'What it costs, for example nothing, because' : 'How long it takes and what it costs, for example one hour, and'} the company pays]`, lines(d), come(d)), 'The facts are missing on purpose: people come when they know what awaits them, who else comes and how long it takes. Only you know that.'),
    bright: d => mail(d, `${title(d)}: come and join us`, `I am happy to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), come(d), 'I look forward to seeing you there!'),
    'for:boss': d => join('Hello [name],', `${has(d)} ${d.all}, and ${/^my\b/i.test(d.a) ? 'I' : 'the whole team'} would be happy if you came.${d.more.length ? ` ${extra(d)}` : ''}`, d.sign ? come(d) : `Please let ${d.me} know${by(d)} whether it fits into your calendar.`, `Best regards,\n${d.from}`),
    'for:customer': d => join('Dear [name],', `${has(d)} ${d.all}, and we would be delighted to welcome you as our guest.${d.more.length ? ` ${extra(d)}` : ''}`, d.sign ? come(d) : `Please let us know${by(d)} whether you can come.`, `Kind regards,\n${d.from}\n[Your company]`),
    'for:child': d => `You are invited! ${d.own ? `${cap(d.a)} is ${d.on}` : `${cap(d.on)} there is ${d.a}`}. ${KIDS[d.sort]}${d.at ? ` It ${/^from/.test(d.at) ? 'is' : 'starts'} ${d.at}${d.in ? `, and it is ${d.in}` : ''}.` : ''} ${dot(bare(come(d, 'if you can come')))}`,
    'for:easy for:expert': () => 'An invitation needs no special knowledge, so everybody understands it as it is. For a new colleague I would add one line, for example: "It is a good chance to get to know the team."',
    'for:new': d => join('Hi [name],', `${cap(d.on)} we have ${d.a}${d.at || d.in ? `: it ${/^from/.test(d.at) || !d.at ? 'is' : 'starts'} ${words(d.at, d.in)}` : ''}. It is a good chance to get to know the team, and you do not have to prepare anything.`, `Do you want to come? Please ${tell(d)}.${d.place && !/online/i.test(d.place) ? ' If you do not know the way, we can go together.' : ''}`, d.bye),
    'for:team chat': d => `${d.one ? d.hi.replace(/^dear\b/i, 'Hi') : 'Hi team,'} ${/^my\b/i.test(d.a) ? `${d.a} is` : `we have ${d.a}`} ${d.all}. Can you come? Please ${tell(d)}${d.too}. Thanks!`,
    points: d => [['What', low(d.name)], ['When', `${d.day}${d.hour ? `, ${d.hour}` : ''}`], ['Where', d.spot], ['Answer', d.until && `by ${d.until}`]].filter(r => r[1]).map(([a, b]) => `- **${a}:** ${b}`).concat(d.more.map(s => `- ${bare(s)}`)).join('\n'),
    table: d => ['| What | Details |', '|---|---|', ...[['Event', d.name], ['When', `${d.day}${d.hour ? `, ${d.hour}` : ''}`], ['Where', cap(d.place)], ['Who is invited', bare(d.hi.replace(/^(?:dear|hi|hello|hey|good \w+)\s*/i, '')) || 'everybody'], ['Answer', d.until && `by ${d.until}${d.sign ? '' : `, to ${writer(d)}`}`]].filter(r => r[1]).map(r => `| ${r[0]} | ${r[1]} |`)].join('\n'),
    steps: d => numbered([`Look into your calendar: are you free ${words(d.on, d.at)}?`, `${telling(d)}.`, `Come to ${d.the} ${d.in || d.on}.`]),
    letter: d => F.formKit.make('Turn this text into a letter', bodyOf(INVITED.formal(Object.assign({}, d, { listed: false })), `Invitation to ${d.a}`)),
    mail: (d, c) => (d.subject && !c.st.form ? `It is an e-mail already, with a subject line, a greeting and your name. You can copy it as it is${/\[/.test(c.st.body) ? ' when the places in brackets are filled' : ''}.` : `**Subject:** Invitation: ${title(d)}\n\n${d.body && !d.listed ? join(d.hi, cap(d.body), d.bye) : INVITED.other(d)}`),
    sms: d => `${title(d)}${d.hour ? `, ${d.hour}` : ''}${d.spot ? `, ${d.spot}` : ''}: can you come? Please answer${by(d)}. ${d.from}`,
    dialog: d => ['**A:** ' + `We have ${d.a} ${d.on}. Are you coming?`, d.at && '**B:** What time does it start?', d.at && `**A:** ${cap(d.at)}${d.in ? `, ${d.in}` : ''}.`, d.until && '**B:** Until when do you need to know?', d.until && `**A:** By ${d.until}.`, '**B:** I will look into my calendar and tell you.'].filter(Boolean).join('\n'),
    poem: d => `**An invitation**\n\n${/day$/i.test(d.day) && count(d.day) < 2 && !/today/i.test(d.day) ? `On ${d.day} there is time to meet,` : 'There is a day, a time to meet,'}\nto leave the desk and take a seat.\nSo mark the day and be there, too:\nit only works with all of you.`,
    tweet: d => join(`${title(d)}${d.hour ? `, ${d.hour}` : ''}${d.spot ? `, ${d.spot}` : ''}. Who is in? #${d.name.split(/\s+/).map(cap).join('').replace(/[^\p{L}\d]/gu, '')}`, 'This is a message for somebody in your own company, so read it once more before you post it for everybody.'),
    question: d => `Would you like to come to ${d.a} ${d.all}? Please ${tell(d)}.`,
    title: (d, c) => (c.n > 1 || /s\b(?: ideas)?\W*$/i.test(c.ins) ? several([`${title(d)}: are you in?`, `Save the date: ${low(d.name)} ${d.on}`, `You are invited: ${low(d.name)} ${d.on}`, `${title(d)}: please answer${by(d)}`, `Join us ${d.on}: ${low(d.name)}`])(c) : title(d)),
    conclusion: d => before(d, 'I look forward to seeing you!'),
    example: d => `An invitation needs no example. What helps people to decide: ${{ food: 'what there is to eat', party: 'what awaits them', work: 'what it is about', other: 'what awaits them' }[d.sort]}, who comes and how long it takes. "More details" gives you empty places for that.`,
    'missing q:gaps': (d, c) => { const open = uniq((c.st.head + c.st.body).match(/\[[^\]\n]{2,60}\]/g) || []), l = [!d.hour && '**When does it start?**', !d.place && '**Where is it?**', !d.until && '**Until when do you need an answer?**', !/^from/.test(d.at) && '**How long does it take?**', d.sort === 'work' ? '**What shall people bring or prepare?**' : '**What does it cost, and who pays?**'].filter(Boolean); return `${open.length ? `These places are still empty:\n\n${list(open)}\n\nPeople` : 'People'} will also ask:\n\n${list(l)}`; },
    'q:back': (d, c) => { const open = uniq((c.st.head + c.st.body).match(/\[(?:time|place|date)\]/g) || []); return `**What works**\n- It says at once what it is about${d.until ? ', and it names a day for the answer' : ''}.\n- ${d.listed ? 'Day and place stand in a list, so nobody has to search for them.' : 'It is short and friendly.'}\n\n**What I would change**\n${numbered([open.length && `**Fill in ${and(open)}.**`, !d.until && '**Name a day for the answer.** Without it many people answer late or never.', !d.more.length && `**Say what awaits the guests:** [${AWAITS[d.sort][1]}].`, `**Say ${/^from/.test(d.at) ? '' : 'how long it takes and '}${d.sort === 'work' ? 'what to bring' : 'who pays'}.** People ask this first.`].filter(Boolean))}\n\nSay "More details", and I put empty places for this into the text.`; },
    'q:who': d => `- **The writer** invites ${/everybody|all|team|colleagues/i.test(d.hi) || !d.one ? 'everybody' : bare(d.hi.replace(/^(?:dear|hi|hello|hey)\s*/i, ''))} to ${d.to} ${d.on}.\n- **${d.one ? 'The reader' : 'Everybody'}** ${d.sign ? `${d.sign === 'register' ? 'registers' : 'signs up'}${by(d)}` : `tells ${writer(d)}${by(d)} whether they can come${d.also.replace(/\byou\b/g, 'they').replace(/\bthey are an? (\p{L}+)/u, 'they are $1s')}`}.`,
    'q:dates q:times': d => `- **${cap(d.day)}${d.hour ? `, ${d.hour}` : ''}:** ${d.the}${d.until ? `\n- **${d.until}:** the last day to answer` : ''}`,
    'key q:key': d => `**${d.is}, and you are invited.**${d.until ? ` The reader should answer by ${d.until}.` : ''}`,
    'q:todo': d => `Yes, two things:\n\n- [ ] ${telling(d)}\n- [ ] Come to ${d.the} ${d.on}, if you can`,
    'explain q:wants': d => `It is an invitation. ${d.own ? `The ${low(d.name)} is ${d.all}` : `There is ${d.a} ${d.all}`}, and ${d.sign ? `everybody who wants to come has to ${d.sign}${by(d)}` : `${writer(d)} wants to know${by(d)} who comes`}.${/\[/.test(d.all + d.until) ? ' The words in brackets are still empty: the writer has to fill them in.' : ''}`,
    improve: d => join(mail(Object.assign({}, d, { subject: true }), `${title(d)}: please answer${by(d)}`, `You are invited to ${d.a}${ifNot(d)}.`, words(extra(d)), [lines(d), places(d)].filter(Boolean).join('\n'), `Can you come? Please ${tell(d)}${d.too}.`), `**What I changed**\n- **Subject line:** ${d.until ? 'the day for the answer stands in it' : 'it asks for an answer'}\n- **Empty places:** people ask first ${d.more.length ? '' : `what awaits them${/^from/.test(d.at) ? ' and ' : ', '}`}${/^from/.test(d.at) ? '' : 'how long it takes and '}${d.sort === 'work' ? 'what to bring' : 'what it costs'}\n- **A clear question:** "Can you come?" is easier to answer than a long sentence`),
    reply: d => join(`${d.from === '[Your name]' ? 'Hello [name],' : `Hi ${W.short(d.from)},`}`, `Thank you for the invitation to ${d.the}. I am happy to come ${d.on}.${d.also ? ' [Your answer to the other question]' : ''}`, 'Best regards,\n[Your name]', `If you cannot come, write: "Thank you for the invitation. Unfortunately, I cannot come ${d.on}, because [reason]. I wish you a nice ${low(d.name).split(/ (?:about|on|for|with|of|in|to|at) /)[0].split(' ').pop()}!"`),
    story: d => `**The empty chair**\n\n${cap(d.on)} ${d.at ? `${d.at} ` : ''}everything was ready${d.in ? ` ${d.in}` : ''}. One after the other they came to ${d.the}, and only one chair stayed empty.\n\n"Did somebody forget us?" one of them asked.\n\nThen the door opened. "Sorry," said the last one, "the lift was slow. But I did not want to miss this."\n\nEverybody laughed, and ${d.the} could begin.\n\nThe people and the ending are made up. The day and the event come from your text.`,
    askfirst: (d, c) => swapped(c.st, INVITES, `Would you like to come to ${d.a}${ifNot(d)}?`),
    asklast: (d, c) => swapped(c.st, ANSWER, `Please answer${by(d)}: can you come?`) || (d.body ? c.st.head + c.st.body.replace(d.body, () => `${d.body} Can you come?`) : ''),
    funny: d => mail(d, `${title(d)}: are you in?`, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), come(d)).concat(`\n\n${JOKE[d.sort]}`)
  });
  // the body of a mail that we wrote, with another subject line
  const bodyOf = (t, subject) => `**Subject:** ${subject}\n\n${t.replace(/^\*\*Subject:\*\*[^\n]*\n+/, '')}`;
  // a sentence behind the text of a mail and in front of its closing
  const before = (d, s) => mail(d, d.subject, `${d.we ? 'We' : 'I'} would like to invite you to ${d.a}${ifNot(d)}.`, lines(d), extra(d), `${come(d)} ${s}`);
  // one sentence of the text in other words, everything else stays
  const swapped = (st, re, s) => { const old = st.body.split(/\n+/).flatMap(l => F.sentencesOf(l)).map(y => y.replace(/^(?:dear|hi|hello|hey)\b[^,\n]{0,40},\s*/i, '')).find(y => re.test(y) && st.body.includes(y)); return old ? st.head + st.body.replace(old, () => s) : ''; };

  /* ---------- which text it is ---------- */
  const KINDS = [
    [st => readInvitation(st.head + st.full) || readInvitation(st.head + st.src), invitation]
  ];
  // the whole answer to a wish, or '' when the general rules know it better.
  // A new wording is written from all facts, so it does not fit to a version that was shortened on purpose or to another form of the text
  F.textOwn = (w, st) => {
    const key = keyOf(w); if (st.form && !/^(?:form|facts)$/.test(w.gives)) return ''; if (st.less && w.gives === 'text') return '';
    for (const [read, rows] of KINDS) {
      if (!rows.has(key)) continue; const d = read(st), a = d && rows.get(key)(d, { st, ins: w.ins || '', n: number(w.ins) }); if (a) return a;
    }
    return '';
  };
  F.textOwnKey = keyOf;
})();
