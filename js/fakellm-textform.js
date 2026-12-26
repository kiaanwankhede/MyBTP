/* The practice model and another form of a text: "Turn this text into an e-mail", "Write a letter with this text", "Write a tweet
   for it", "Make a dialog out of it", "Write it for my boss", "Write a speech with this text", "Add an example". The facts come from
   the text and nothing is made up: what only the person knows (names, places, an example of their own) stands in brackets.
   Loads after fakellm-textask.js, before fakellm-textchat.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.wordingKit || !FakeLLM.textAskKit) return;
  const F = FakeLLM, K = F.textKit, W = F.wordingKit;
  const { cap, count, bare, dot, tidy, uniq, and, list, low, words, finite, plainly, fewWords, short } = W;

  /* ---------- the facts in simple sentences ---------- */
  const PRONOUN = /^(?:i|we|you|he|she|it|they|this|that|these|those|there|here|who|what|everybody|everyone|nobody|somebody|someone|one)$/i;
  // "I apologize for the inconvenience", "We will keep you informed": polite, but no fact
  const POLITE = /^(?:i|we)(?:['’]ll)? (?:am |are |really |sincerely |will |would like to )?(?:apologi[sz]e|sorry|thank|keep you (?:informed|posted|updated)|hope|look(?:ing)? forward)\b|^(?:sorry|thanks?|thank you|many thanks)\b/i;
  const TROUBLE = /\b(?:down|broken|not (?:working|available|arrived|worked)|does not work|unavailable|offline|closed|delay\w*|late|later|cancel\w*|outage|out of order|fail\w*|error|crash\w*|problem|missing|wrong|blocked|damaged)\b/i;
  const definite = np => np.trim().replace(/^(?:an?|some|any)\s+/i, 'the ').replace(/^(?!(?:the|my|our|your|his|her|their|its|this|that|these|those|all|every|each)\b)(?=\p{Ll})/u, 'the ');
  // the thing in front of ", which …": the whole subject, or the last group of words with an article or a name
  const before = head => (finite(words(head)) ? (/\b((?:the|an?|our|my|your|this|that|his|her|their|its|all|every|each|some)\s+(?:[\p{L}\d-]+\s+){0,3}[\p{L}\d-]+)$/u.exec(head) || /((?:\p{Lu}[\p{L}\d-]*\s+)*\p{Lu}[\p{L}\d-]*)$/u.exec(head) || [])[1] || '' : head);
  // "The new policy, which was discussed with the works council, will start on 1 March": the side remark becomes a sentence of its own
  const apart = s => {
    const m = /^(.{3,170}?),\s+(?:which|who)\s+([^,;]{4,130})(?:,\s+(?!(?:and|but|so|or)\s)(.+))?$/i.exec(bare(s)), thing = m && before(m[1]);
    return thing && (m[3] || finite(words(m[1]))) ? [`${m[1]}${m[3] ? ` ${m[3]}` : ''}`, `${cap(definite(thing))} ${m[2]}`] : [bare(s)];
  };
  // "The server is down, and nobody can work": two sentences, when both sides have a subject and a verb; "and will keep you informed" has no subject
  const NOSUBJECT = /^(?:(?:also|then|therefore|now|still|already|never|not|only|even|just|always|often|usually)\s+)*(?:will|would|can|could|may|might|must|shall|should|is|are|was|were|has|have|had|do|does|did|cannot|can['’]t|won['’]t)\b/i;
  const clauses = s => {
    for (const m of s.matchAll(/[,;]?\s+(?:and|but|so)\s+/g)) {
      const a = s.slice(0, m.index), b = s.slice(m.index + m[0].length), f = finite(words(b)); if (/^that\b/.test(b) || NOSUBJECT.test(b) || !f || !finite(words(a)) || W.verbs.byForm[words(b)[0].l]) continue; return [a, ...clauses(b)];
    }
    return [s];
  };
  // "Because many people work from home, the company …": the fact and its reason
  const reason = s => {
    // "Since last week I cannot log in" is a time
    let m = /^(?:because|since(?! (?:last|yesterday|then|this|today|early|late|the (?:beginning|start|last|end|middle)|\d|\p{Lu}\p{Ll}+(?:day|uary|ber|ch|il|ne|ly|st)|May)\b)|as)\s+([^,]{4,170}),\s+(.+)$/iu.exec(s); if (m && finite(words(m[1]))) return [m[2], bare(m[1])];
    m = /^(.{8,}?),?\s+because\s+([^,;]+)$/i.exec(s); return m && finite(words(m[2])) ? [m[1], bare(m[2])] : [s, ''];
  };
  const flat = x => {
    if (x.flat) return x.flat; const out = [];
    x.facts.filter(s => !/^\[[^\]]*\]\W*$/.test(s)).forEach(s0 => {
      const eg = /^for (?:example|instance),?\s+(.{6,})$/i.exec(bare(s0)); if (eg && out.length && !out[out.length - 1].ask) { out[out.length - 1].eg = bare(eg[1]); return; }
      const want = x.wants.includes(s0); if (/\?$/.test(s0.trim())) { out.push({ s: s0.trim(), of: s0, ask: true, want: true }); return; }
      const [main, why] = reason(bare(plainly(F.tight(s0, 0)))); let first = true;
      clauses(main).forEach(c => apart(c).forEach((y, i) => { out.push({ s: dot(cap(y)), of: s0, side: i > 0, want, polite: POLITE.test(y), why: first ? why : '' }); first = false; }));
    });
    return (x.flat = out);
  };
  const facts = x => flat(x).filter(f => !f.ask && !f.polite);
  const news = x => { const l = facts(x), n = l.filter(f => !f.want); return n.length ? n : l; };
  const full = f => { const s = f.why ? dot(`${bare(f.s)} because ${low(f.why)}`) : f.s; return f.eg ? (finite(words(f.eg)) ? `${s} For example, ${low(f.eg)}.` : `${bare(s)}, for example ${low(f.eg)}.`) : s; };

  /* ---------- what the text is about ---------- */
  const GENERAL = /^(?:(?:the|our|my|your|this|all|every|each|most|many|some|new|a|an)\s+)*(?:company|teams?|employees?|managers?|customers?|people|colleagues?|staff|departments?|users?|texts?|mails?|e-mails?|number|rest|result|reason|idea|goal|day|time|week|month|year|one|two|hours?|help|thing|\w+thing|\w+body)$/i;
  const NOUNEND = '(?=\\s+(?:for|of|in|on|at|to|with|by|from|that|which|because|and|or|so|before|after|until|since)\\b|$)';
  const headOf = np => bare(np).replace(/\s+(?:of|in|on|at|for|with|from|to|about|that|which)\s.*$/i, '').split(/\s+/).pop().toLowerCase();
  const topicOf = x => {
    if (x.topic !== undefined) return x.topic; if (x.about) return (x.topic = { the: x.about, name: x.about.replace(/^(?:the|an?)\s+/i, ''), head: headOf(x.about) });
    const cand = [], all = x.text.toLowerCase();
    facts(x).forEach((f, i) => {
      const p = W.subjectOf(bare(f.s)); if (!p) return; if (!PRONOUN.test(p.who) && !GENERAL.test(p.who) && !K.isPerson(p.who) && count(p.who) < 8 && !/^\d/.test(p.who)) cand.push(p.who);
      const o = i < 2 && new RegExp(`(?:^|\\s)((?:an?|the|our|my|your|two|three|\\d+)\\s+(?:[\\p{L}\\d-]+\\s+){0,3}?[\\p{L}\\d-]+)${NOUNEND}`, 'iu').exec(p.rest); if (o && !GENERAL.test(o[1])) cand.push(definite(o[1].replace(/^(?:two|three|\d+)\s+/i, 'the ')));
    });
    const times = np => all.split(new RegExp(`\\b${headOf(np).replace(/[^\p{L}\d-]/gu, '')}`)).length; const best = cand.reduce((a, b) => (a && times(a) >= times(b) ? a : b), '');
    if (!best) return (x.topic = null); const the = low(best); return (x.topic = { the, name: the.replace(/^(?:the|an?|our|my|your|this)\s+/i, ''), head: headOf(best) });
  };
  // "The new policy allows … The new policy will start …": the second time "it" is enough, but not more than twice in a row
  const linked = (l, x) => {
    const t = topicOf(x); if (!t) return l; const start = new RegExp(`^${t.the.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'i'), it = W.personOf(t.the) === 'pl' ? 'They' : 'It'; let row = 0;
    return l.map((s, i) => { if (!i || row > 1 || !start.test(s) || !l[i - 1].toLowerCase().includes(t.name.toLowerCase())) { row = 0; return s; } row++; return s.replace(start, it); });
  };
  // "The new policy will start on 1 March" becomes "New policy starts on 1 March"
  const present = s => s.replace(/^(.+?)\s(will|shall) (\p{Ll}+)\b/u, (a, who, w, v) => (v === 'be' ? `${who} is` : W.verbs.VERB[v] ? `${who} ${W.personOf(who) === 3 ? W.verbs.third(v) : v}` : a));
  const headline = (s, n = 8) => {
    const t = fewWords(present(bare(F.tight(s, 1))), n).replace(/^(?:the|an?|our|my)\s+/i, '');
    return cap(t.replace(/^((?!(?:you|we|i|they|he|she|it|who|what|that|this|there)\s)(?:\S+\s+){1,6}?)(?:is|are|was|were|has been|have been)\s+(?=\p{L}+(?:ed|en|pt|ut|ght|ld)\b)/u, '$1'));
  };
  const own = x => { const t = topicOf(x), l = news(x); return t ? l.filter(f => low(f.s).toLowerCase().startsWith(t.the.toLowerCase())) : []; };
  // what a complaint is about: "Order of 3 May: two office chairs"
  const caseLine = x => {
    const m = /\b(?:I|[Ww]e) (?:have |had )?(?:ordered|bought|purchased)\s+((?:(?!\b(?:on|from|in|at|and|but|for|with|last|yesterday|because|which|that)\b)[^,.;!?\n])+)/u.exec(x.text); if (!m) return ''; const no = F.orderNo(x.text), day = /\bon (\d{1,2}(?:st|nd|rd|th)? \p{Lu}\p{Ll}+|\p{Lu}\p{Ll}+ \d{1,2})\b/u.exec(x.text);
    return `Order${no ? ` ${no}` : ''}${day ? ` of ${day[1]}` : ''}: ${m[1].trim().replace(/^(?:an?|the|my|our|your)\s+/i, '')}`;
  };
  // (a text from the chat brings its title or the topic that it explains)
  const subjectLine = x => { if (x.m && x.m.subject) return x.m.subject; if (x.title) return x.title; if (x.about) return `${cap(x.about)} in short`; const c = caseLine(x); if (c) return c; const l = own(x).filter(f => !f.side), f = l.find(y => K.spans.when(y.s).length) || l[0] || news(x)[0]; return f ? headline(f.s) : cap(bare(F.headline(x.text, 8))); };
  // a text in whole sentences: no list and no notes
  const whole = s => /\?\s*$/.test(s) || /^(?:(?:i|we|you|he|she|it|they|this|that|there)\s+\S+|please\b)/i.test(s) || !!finite(words(bare(plainly(F.tight(s, 0))))) || /^\p{Lu}\p{Ll}+ (?:the|your|a|me|us)\b/u.test(s);
  const running = x => !/^\s*(?:[-*•]|\d+[.)])\s+\S/m.test(x.text) && x.facts.filter(whole).length >= x.facts.length * 0.7;
  const paragraphs = x => {
    const given = x.text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean); if (!x.m && given.length > 1) return given.map(p => plainly(p)).join('\n\n');
    const l = x.facts.map(s => dot(plainly(s))); if (l.length < 4) return l.join(' '); const out = []; for (let i = 0; i < l.length;) { const n = l.length - i === 3 ? 3 : 2; out.push(l.slice(i, i + n).join(' ')); i += n; } return out.join('\n\n');
  };
  // greeting and end of a mail as they stand in the text
  const frame = x => {
    const at = x.text.indexOf(x.m.body), head = at < 0 ? '' : x.text.slice(0, at), tail = at < 0 ? '' : x.text.slice(at + x.m.body.length).trim();
    const hi = (/(?:^|\n)\s*((?:dear|hi|hello|hey|good (?:morning|afternoon|evening))\b[^\n,!:]{0,40})/i.exec(head) || [])[1]; const bye = tail.split(/\s*[,!\n]+\s*/).filter(Boolean);
    return { hi: hi ? `${bare(hi)},` : '', bye: bye.length ? `${bye[0]},\n${bye.slice(1).join('\n') || '[Your name]'}` : 'Best regards,\n[Your name]' };
  };
  const one = x => x.m && /^\p{Lu}\p{Ll}/u.test(x.m.to || '') && !/^(?:team|all|everybody|everyone|colleagues?|sir|madam|customers?|ladies)\b/i.test(x.m.to) ? x.m.to : '';
  const complaint = x => !x.m && /\bI\b/.test(x.text) && (/\b(?:order\w*|refund|money back|invoice|delivery|bought|your (?:shop|website|company|hotel|service|support))\b/i.test(x.text));

  const order1 = (s, x) => {
    const t = cap(bare(s).replace(/^(?:so|and|also|then|therefore)[,\s]+/i, '').replace(/,?\s*\b(?:please|kindly)\b,?\s*/i, (y, i) => (i ? ' ' : '')).trim().replace(/^(?:could|can|would|will) (?:you|somebody|someone|anybody)\s+/i, '').replace(/^you (?:must|have to|need to|should)\s+/i, ''));
    return dot(x.m && x.m.from ? t.replace(/\bme\b/g, short(x.m.from)).replace(/\bus\b/g, 'them').replace(/\bmy\b/g, `${short(x.m.from)}'s`) : t);
  };
  // the end is known: "It opens again on Wednesday"
  const known = x => K.spans.when(x.text).length > 0 && !x.wants.length;

  /* ---------- mail, letter, message ---------- */
  const TOWHOM = [[/^my (?:team|colleagues?)|^(?:the|our) (?:whole )?team|^colleagues?/i, 'Dear team,'], [/^(?:my |the |our )?(?:boss|manager|management|supervisor)/i, 'Hello [name],'], [/^(?:the |our |my |all )*(?:customers?|clients?)/i, 'Dear customers,'], [/^(?:all|everybody|everyone|the whole company|(?:the |our |all )*(?:employees|staff))/i, 'Dear all,']];
  const hello = (x, to) => { if (to) { const r = TOWHOM.find(([re]) => re.test(to)); return r ? r[1] : `Dear ${cap(to)},`; } return complaint(x) ? 'Dear Sir or Madam,' : 'Dear all,'; };
  const mail = (x, to) => {
    const subject = `**Subject:** ${subjectLine(x)}`; if (x.m && !to) { const f = frame(x); return `${subject}\n\n${f.hi || 'Hello [name],'}\n\n${cap(x.m.body)}\n\n${f.bye}`; }
    if (!running(x)) return ''; const asks = x.wants.length || complaint(x);
    return `${subject}\n\n${hello(x, to)}\n\n${paragraphs(x)}\n\n${complaint(x) ? 'I look forward to your answer.' : asks ? 'Thank you for your support.' : 'If you have any questions, please let me know.'}\n\nBest regards,\n[Your name]`;
  };
  const letter = (x, to) => {
    if (!running(x)) return ''; const name = one(x) || (to && /^\p{Lu}\p{Ll}/u.test(to) ? to : ''), from = (x.m && x.m.from) || '[Your name]', given = !name && x.m ? frame(x).hi : '';
    // a letter to the own team needs no address
    const team = /\b(?:team|all|everybody|everyone|colleagues)\b/i.test(given); const place = '[Street and number]\n[Postal code and city]';
    return `${from}\n${place}\n\n${team ? 'To the whole team' : `${name || '[Name of the reader]'}\n${place}`}\n\n[City], [date]\n\n**${subjectLine(x)}**\n\n${given ? given.replace(/^(?:hi|hello|hey|good \w+)\s*,?$/i, 'Dear Sir or Madam,').replace(/^(?:hi|hello|hey|good \w+)\b/i, 'Dear') : `Dear ${name || 'Sir or Madam'},`}\n\n${x.m ? cap(x.m.body) : paragraphs(x)}\n\n${name ? 'Yours sincerely,' : given ? 'Kind regards,' : 'Yours faithfully,'}\n${from}`;
  };
  // the sentences of a message, without the polite frame of a mail
  const said = x => x.facts.map(s => cap(bare(plainly(F.tight(s, 1)))) + (/\?$/.test(s) ? '?' : '.')).filter(s => !/^\[/.test(s));
  const chat = (x, to) => {
    const l = said(x), who = one(x) ? `Hi ${short(one(x))}` : x.m ? 'Hi team' : to && /team|colleagues/i.test(to) ? 'Hi team' : 'Hi everybody'; if (!l.length) return '';
    if (x.m || count(l.join(' ')) < 46) return `${who}, ${low(l[0])}${l.length > 1 ? ` ${l.slice(1).join(' ')}` : ''}${x.m && x.wants.length ? ' Thanks!' : ''}`;
    if (!running(x)) return ''; return `${who}, a short update:\n\n${list(facts(x).filter(f => !f.side || facts(x).length < 5).slice(0, 6).map(full))}\n\nQuestions? Just write here.`;
  };
  // at most 160 characters: the main point and what the reader shall do
  const sms = x => {
    const l = said(x), who = one(x) ? `Hi ${/^(?:Mr|Mrs|Ms|Dr|Prof)\b/.test(one(x)) ? one(x) : short(one(x))}, ` : ''; const first = (l.find(s => !/\?$/.test(s)) || l[0] || ''), ask = l.find(s => s !== first && (/\?$/.test(s) || /\bplease\b/i.test(s))) || ''; if (!first) return '';
    const fits = t => `${who}${who ? low(t.trim()) : t.trim()}`.length < 161; let some = [first, ask].filter(Boolean); if (fits(some.join(' '))) for (const s of l.slice(l.indexOf(first) + 1)) { if (some.includes(s)) continue; const more = l.filter(y => some.includes(y) || y === s); if (!fits(more.join(' '))) break; some = more; }
    for (const t of [l.join(' '), some.join(' '), `${first} ${ask}`, `${dot(fewWords(first, 14))} ${ask}`, dot(fewWords(first, 18)), dot(fewWords(first, 12))]) { const m = `${who}${who ? low(t.trim()) : t.trim()}`; if (m.length < 161) return m; } return `${who}${fewWords(first, 10)}.`;
  };

  /* ---------- for the public ---------- */
  const THEMES = [[/\bwork(?:ing)? (?:from home|hours)|\bhome office\b/i, 'FlexibleWork'], [/\b(?:generative AI|artificial intelligence|language models?|AI)\b/, 'AI'], [/\bSAP\b/, 'SAP'], [/\b(?:canteen|lunch|restaurant)\b/i, 'Lunch'], [/\b(?:training|course|workshop|learning)\b/i, 'Learning'], [/\b(?:accidents?|safety)\b/i, 'Safety'], [/\b(?:servers?|printers?|laptops?|software|IT)\b/, 'IT'], [/\b(?:travel|trip|hotel|flight)\b/i, 'Travel'], [/\b(?:invoices?|payments?|budget)\b/i, 'Finance'], [/\b(?:party|celebrat\w+|team event)\b/i, 'TeamEvent'], [/\b(?:open positions?|hiring|applicants?)\b/i, 'Jobs'], [/\bcustomers?\b/i, 'CustomerService']];
  const tags = (x, n = 3) => { const t = topicOf(x); const name = t ? t.name.replace(/\s+(?:of|in|on|at|for|with|from|to|about)\s.*$/i, '').split(/[\s-]+/).slice(/^\p{Lu}/u.test(t.name) ? -5 : -3).map(cap).join('').replace(/[^\p{L}\d]/gu, '') : ''; return uniq([name, ...THEMES.filter(([re]) => re.test(x.text)).map(r => r[1])].filter(Boolean)).slice(0, n).map(w => `#${w}`).join(' '); };
  const INSIDE = 'This is a message for somebody in your own company, so read it once more before you post it for everybody.';
  const tweet = x => {
    const l = news(x).filter(f => !f.side), t = tags(x, 2), names = linked(l.map(f => f.s), x); let out = ''; for (const [i, y] of l.entries()) { const f = { s: names[i], why: y.why }; const s = full(f).length + out.length < 225 ? full(f) : f.s; if (out && `${out} ${s}`.length > 235) break; out = out ? `${out} ${s}` : s.length > 235 ? dot(fewWords(s, 30)) : s; }
    return out ? `${complaint(x) ? '@[name of the shop] ' : ''}${out}${t ? `\n\n${t}` : ''}${x.m ? `\n\n${INSIDE}` : ''}` : '';
  };
  const post = x => {
    if (/\([fmdwx](?:\/[fmdwx])+\)/.test(x.text) || !running(x)) return F.post(x.text, 'LinkedIn'); const l = news(x); if (!l.length) return ''; const [first, ...rest] = l, points = rest.map(f => bare(full(f))).slice(0, 4);
    return `**${subjectLine(x)}**\n\n${full(first)}${points.length > 1 ? `\n\n${list(points)}` : points.length ? ` ${points[0]}.` : ''}${x.m || complaint(x) ? '' : '\n\nHow is it in your company? Write it in the comments.'}\n\n${tags(x)}${x.m ? `\n\n${INSIDE}` : ''}`;
  };
  const article = x => { const l = facts(x); if (!l.length || !running(x)) return ''; const [first, ...rest] = linked(l.map(full), x); const out = []; for (let i = 0; i < rest.length; i += 3) out.push(rest.slice(i, i + 3).join(' ')); return `## ${subjectLine(x)}\n\n**${first}**${out.length ? `\n\n${out.join('\n\n')}` : ''}\n\nQuestions? Please contact [name, e-mail address].`; };
  const unfit = (x, what) => (complaint(x) ? `${what}, and your text is a complaint of a customer. A mail or a letter fits better: say "Turn it into an e-mail" or "Write a letter with this text".` : '');
  const press = x => { const no = unfit(x, 'A press release tells the public something about a company'); if (no) return no; const l = news(x).map(full); if (!l.length || !running(x)) return ''; const t = linked(l, x).join(' ').replace(/\bour (?=\p{L})/gi, 'the ').replace(/\b[Ww]e\b/g, '[Your company]'); return `**${subjectLine(x)}**\n\n[City], [date] – ${t}\n\n"[One sentence of your management: why this is important]", says [name, role].\n\n**About [your company]**\n[Two sentences: what you do, for whom, how many people work there]\n\n**Contact for the press**\n[Name], [phone], [e-mail address]`; };
  const flyer = x => { const no = unfit(x, 'A flyer invites people or informs many of them'); if (no) return no; const l = news(x).map(f => cap(bare(fewWords(bare(f.s), 10)))); return l.length ? `**${subjectLine(x).toUpperCase()}**\n\n${list(uniq(l).slice(0, 4))}\n\n[Picture]\n\n**Questions?** [Name, phone, e-mail address]` : ''; };
  const speech = x => {
    const l = facts(x), t = topicOf(x); if (!l.length || !running(x)) return ''; const main = own(x).find(f => K.spans.when(f.s).length && !f.side) || l[0];
    return `Good morning everybody,\n\n${t ? `today I would like to talk to you about ${t.the.replace(/^my /, 'the ')}` : 'today I have some news for you'}.\n\n${linked(l.map(full), x).join(' ')}\n\n${l.length > 2 ? `What should you remember? ${bare(main.s)}.\n\n` : ''}Thank you for listening. What questions do you have?`.replace(/\ntoday/, '\nToday');
  };

  /* ---------- report, dialog, questions, headlines ---------- */
  // "I am still waiting" stands as "The customer is still waiting" in a report
  const byCustomer = s => { const t = F.mailTold(s, 'the customer'); let seen = false; return t.replace(/\bthe customer(['’]s)?/gi, (a, own) => { if (own && seen) return 'their'; seen = true; return a; }); };
  const report = x => {
    const l = facts(x); if (!l.length) return ''; if (complaint(x) && F.mailTold) { const r = l.map(f => dot(cap(byCustomer(bare(full(f)))))); return `# ${subjectLine(x)}\n\n**In short:** ${r[0]}\n\n**Details**\n${list(r.slice(1))}\n\n**Still open**\n- The order number: ${F.orderNo(x.text) || '[number]'}\n- Who takes care of it, and until when?`; }
    const asks = x.wants.map(s => order1(s, x)), open = F.textGaps(x).slice(0, 3); return `# ${subjectLine(x)}\n\n**In short:** ${full(news(x)[0])}\n\n**Details**\n${list(news(x).slice(1).map(full)) || '- [more facts]'}${asks.length ? `\n\n**What has to be done**\n${list(asks)}` : ''}${open.length ? `\n\n**Still open**\n${list(open)}` : ''}`;
  };
  const nextAsk = (f, used) => {
    const s = f.s, who = bare((W.split(s) || {}).who || ''), q = [[/\b(?:must|have to|has to|need to|needs to|(?:is|are) asked to|should)\b/i, 'Does anybody have to do something?'], [/\b(?:costs?|price|pay)\b/i, 'And what does it cost?'], [/\bopens? again\b/i, 'And when does it open again?'], [/\b(?:start|begin|open)s?\b/i, 'And when does it start?'], [/\b(?:allows?|lets?|can|may)\b/, 'And what does that mean for us?'], [/\b(?:was|were|has been|have been) (?:discussed|agreed|decided|talked)\b/i, 'Did anybody talk about it before?'], [who && F.people(who).length ? /./ : /^$/, used.has('person') ? `And ${who}?` : `What does ${who} do?`], [/^(?:the|our|my|your) /i.test(who) && count(who) < 6 && !used.has(who) ? /./ : /^$/, `And ${low(who).replace(/^my /, 'your ')}?`], [PRONOUN.test(who) ? /\b(?:until|by|on|at|from|between) (?:\d|\p{Lu}|the end|next)/u : /^$/, 'And when is that?']].filter(([re, t]) => re.test(s) && !used.has(t)).map(r => r[1])[0] || ['What else do you know?', 'Is there more?', 'Anything else?'].find(t => !used.has(t)) || 'And then?';
    used.add(q).add(who); if (who && F.people(who).length) used.add('person'); return q;
  };
  // a customer and somebody from the service
  const complain = x => {
    const l = said(x), end = l.find(s => /\b(?:money back|refund|replace\w*|want|expect|cancel)\b/i.test(s)), rest = l.filter(s => s !== end), no = F.orderNo(x.text);
    return [`**Customer:** Hello. ${rest[0] || l[0]}`, '**Service:** I am sorry to hear that. What is your order number?', `**Customer:** ${no || '[order number]'}.${rest.length > 1 ? ` ${rest.slice(1).join(' ')}` : ''}`, '**Service:** I understand that this is annoying. What can we do for you?', `**Customer:** ${end || 'Please solve it as soon as possible.'}`, '**Service:** I will check it today and tell you by [time] what we can do.'].join('\n');
  };
  const dialog = x => {
    if (complaint(x)) return complain(x); const old = one(x) && x.m.from && x.wants.length ? W.dialog(x) : ''; if (old) return old; const l = facts(x); if (!l.length) return ''; const used = new Set();
    const out = [`**A:** Have you heard? ${l[0].s}`]; used.add(bare((W.split(l[0].s) || {}).who || '')); if (l[0].why) out.push('**B:** Oh, why?', `**A:** Because ${low(l[0].why)}.`); l.slice(1, 6).forEach(f => out.push(`**B:** ${nextAsk(f, used)}`, `**A:** ${full(f)}`));
    if (TROUBLE.test(l[0].s)) { if (!K.spans.when(x.text).length) out.push('**B:** Oh no. How long will it take?', `**A:** I do not know yet.${flat(x).some(f => /\bkeep you (?:informed|posted|updated)\b/i.test(f.s)) ? ' But they will keep us informed.' : ''}`); return `${out.join('\n')}\n**B:** OK. Thanks for telling me!`; }
    return `${out.join('\n')}\n**B:** Good to know. Thanks for telling me!`;
  };
  // the same facts without side remarks and openings, for the rules that write questions
  const cleaned = x => facts(x).map(full).join(' ');
  const messy = x => !x.m || !x.m.from ? x.facts.some(s => { const l = clauses(bare(s)); return /,\s+(?:which|who)\s/i.test(s) || reason(bare(plainly(F.tight(s, 0))))[1] || dot(cap(F.tight(s, 0))) !== dot(cap(s)) || l.length > 2; }) : false;
  // a mail with a request or with trouble: what a reader really wants to know
  const mailAsks = x => {
    const from = x.m.from ? short(x.m.from) : 'the writer', to = one(x) ? short(one(x)) : '', out = []; const put = (q, a) => { if (a && !out.some(y => y.q === q)) out.push({ q, a: dot(cap(bare(a))) }); };
    const say = s => W.forThem(s, from, to || 'the reader'), l = facts(x).filter(f => !f.want), top = l.find(f => TROUBLE.test(f.s)) || l[0]; if (top) put(TROUBLE.test(top.s) ? 'What is the problem?' : 'What is the news?', say(top.s));
    if (top && top.why) put('Why?', `Because ${low(say(top.why))}`); const asks = x.wants.map(s => W.forThem(s, from, to)); if (asks.length) put(`What shall ${to || 'the reader'} do?`, and(asks));
    const day = K.spans.when(x.wants.join(' ')).map(y => y.v)[0]; if (day) put(/^(?:by|until|before)\b/i.test(day) ? 'Until when?' : `When shall ${to || 'the reader'} do it?`, day);
    l.filter(f => f !== top).forEach(f => { const m = /^(?:i|we) need (?:it|this|that|them) (for|because|to) (.+)$/i.exec(bare(f.s)); if (m) put('What is it needed for?', `${m[1]} ${m[2]}`); else put(out.some(y => /^What else/.test(y.q)) ? 'Is there more?' : 'What else is important?', say(f.s)); });
    const later = flat(x).find(f => /\bkeep you (?:informed|posted|updated)\b/i.test(f.s) || /\bkeep you (?:informed|posted|updated)\b/i.test(f.why || '')); if (later) put('Will there be more news?', `Yes, ${from} will keep ${to ? short(to) : 'everybody'} informed`); if (!asks.length && TROUBLE.test(x.text) && !K.spans.when(x.text).length) put('How long will it take?', 'The mail does not say it');
    if (x.m.from) put('Who wrote the mail?', x.m.from); return out;
  };
  const shown = (kind, x, l) => {
    const m = /\b(two|three|four|five|six|seven|eight|ten|\d+) (?:\p{L}+ ){0,2}?(?:questions?|faqs?)\b/iu.exec(x.ins), n = m ? F.toN(m[1]) || +m[1] : 0, use = n ? l.slice(0, n) : l; const less = n > use.length ? `\n\nThe mail is short and answers only these ${use.length} questions. I do not make up more.` : '';
    if (kind === 'faq') return use.map(y => `**${y.q}**\n${y.a}`).join('\n\n') + less; const none = /\bwithout (?:the |any )?answers?\b|\bonly (?:the )?questions\b|\bno answers\b/i.test(x.ins);
    return `${use.map((y, i) => `${i + 1}. ${y.q}`).join('\n')}${none ? '' : `\n\n**Answers**\n${use.map((y, i) => `${i + 1}. ${y.a}`).join('\n')}`}${less}`;
  };
  const asked = (kind, x) => {
    if (x.notes) return F.textDo[kind](x); if (/^(?:invite|how|notes|rules|law)$/.test(x.kind)) return ''; if (x.m && running(x) && (x.wants.length || TROUBLE.test(x.text))) { const l = mailAsks(x); if (l.length > 1) return shown(kind, x, l); }
    if (!messy(x)) return ''; const y = F.textRead(cleaned(x), x.ins); return y.facts.length ? F.textDo[kind](y) : '';
  };
  const EXPLAINS = x => x.explains || /^(?:tech|about)$/.test(x.kind) || /^(?:SAP|\p{Lu}[\p{L}\d]*(?: \p{Lu}[\p{L}\d]*)*) (?:is|are|helps?|makes?|lets?|connects?|offers?|provides?)\b/u.test(x.facts[0] || '');
  const titles = (x, n) => {
    const t = topicOf(x), l = uniq([...own(x), ...news(x)].filter(f => !f.want && !f.side && !PRONOUN.test(f.s.split(' ')[0])).map(f => headline(f.s)).filter(h => count(h) > 1 && count(h) < 11)); const name = t && cap(t.name.split(/\s+(?:of|in|on|at|for|with)\s/)[0]);
    if (name && x.explains) return uniq([`${name} in two minutes`, ...(x.title ? [`${name}: what you should know`, `What ${t.the} means for your team`] : [`${name}: what it is and when you need it`, `What ${t.the} does for you`]), `${name}: the most important facts`, `${name} in simple words`, ...l]).filter(s => !x.title || s.toLowerCase() !== x.title.toLowerCase()).slice(0, n).map((s, i) => (n === 1 ? s : `${i + 1}. ${s}`)).join('\n');
    const more = name ? (EXPLAINS(x) ? [`${name}: what it is and when you need it`, `${name} in two minutes`, `What ${name} does for you`] : TROUBLE.test(x.text) ? [`${name}: what you should know now`, `What happens with ${t.the.split(/\s+(?:of|in|on|at|for|with)\s/)[0]}`] : [`${name}: what you should know`, `News about ${t.the.split(/\s+(?:of|in|on|at|for|with)\s/)[0]}`, `${name}: the most important facts`]) : [];
    const out = uniq(l.slice(0, Math.max(1, n - 1)).concat(more, l)).slice(0, n); return out.length ? out.map((s, i) => (n === 1 ? s : `${i + 1}. ${s}`)).join('\n') : '';
  };

  /* ---------- for one reader ---------- */
  const forBoss = x => {
    const l = facts(x).filter(f => !f.want).map(full), to = one(x), asks = x.m ? x.wants.map(s => W.forThem(s, 'me', x.m.to).replace(/\bme\b/g, 'me')) : []; if (!l.length && !asks.length) return '';
    const done = asks.length ? `I have asked ${to ? short(to) : 'my colleagues'} to ${and(asks)}.` : ''; const body = l.length > 3 ? `here is a short overview:\n\n${list(l.map(bare))}` : linked(l, x).join(' ');
    return `Hello [name],\n\n${cap(body)}${done ? `${l.length > 3 ? '\n\n' : ' '}${done}` : ''}\n\n${TROUBLE.test(x.text) && !known(x) ? 'I will tell you as soon as I know more.' : 'Please tell me if you need more details.'}\n\nBest regards,\n[Your name]`;
  };
  // sentences that only the colleagues need
  const INTERNAL = /\b(?:works council|(?:all |every |each |the |our )?managers? (?:is|are|must|have to|has to|should)|employees?|internal\w*|our (?:boss|budget|team|department)|colleagues?|staff|the team|customer meeting)\b/i;
  const forCustomers = x => {
    const all = facts(x).filter(f => !f.want), l = all.filter(f => !INTERNAL.test(f.s)), gone = all.filter(f => INTERNAL.test(f.s)).concat(flat(x).filter(f => f.want)); const say = (l.length ? l : all).map(f => (f.why && INTERNAL.test(f.why) ? f.s : full(f)));
    const body = F.formal(linked(say, x).join(' '), true).replace(/^Dear [^\n]*\n+/, '').replace(/\n+(?:Thank you[^\n]*\n+)?Kind regards[\s\S]*$/, '').replace(/\s*Thank you(?: for your cooperation)?\.\s*$/, '').trim();
    return `Dear customers,\n\n${body}\n\n${TROUBLE.test(x.text) ? 'We apologize for the inconvenience and thank you for your understanding.' : 'If you have any questions, please write to us.'}\n\nKind regards,\n[Your company]${gone.length && l.length ? `\n\nI left out what only your colleagues need: ${and(gone.slice(0, 3).map(f => `"${bare(f.s)}"`))}.` : ''}`;
  };
  const forChild = x => (complaint(x) && F.mailTold ? `Imagine you order a toy, and something goes wrong with it. You are angry, and you want somebody to help you.\n\nThe same happened here: ${facts(x).map((f, i) => { const s = dot(byCustomer(bare(full(f)))); return i ? cap(s) : low(s); }).join(' ')}` : '') || job(`Explain this text to a child:\n\n${x.text}`) || F.simplify(x.text);
  const forExperts = x => { const g = F.textGaps(x).slice(0, 3); return `${x.m ? x.m.body : x.text}\n\nExperts can read the text as it is.${g.length ? ` They will ask for more:\n\n${list(g)}` : ''}`; };
  const READER = [[/^(?:boss|manager|management|ceo|board|director|supervisor|lead)$/, forBoss], [/^(?:customers?|clients?|guests?|visitors|public|website)$/, forCustomers], [/^(?:kids?|child(?:ren)?|beginners?|laymen|laypeople|grandma|grandmother|(?:a )?(?:\w+|\d+)[- ]years?[- ]olds?|school ?(?:kids|children)|non-?experts?)$/, forChild], [/^(?:experts?|specialists?|developers?|engineers?|professionals?)$/, forExperts]];
  const PEOPLE = '(boss|manager|management|ceo|board|director|supervisor|customers?|clients?|guests?|visitors|public|website|kids?|child(?:ren)?|beginners?|laymen|laypeople|grandma|grandmother|(?:\\w+|\\d+)[- ]years?[- ]olds?|school ?(?:kids|children)|non-?experts?|experts?|specialists?|developers?|engineers?|professionals?)';

  /* ---------- story, poem, steps ---------- */
  // "Tom, the printer is broken again" as something that happened: past tense, third person
  const THATDAY = [[/\btoday\b|\bthis day\b/gi, 'that day'], [/\btomorrow\b/gi, 'the next day'], [/\byesterday\b/gi, 'the day before'], [/\btonight\b/gi, 'that evening'], [/\b(?:right )?now\b/gi, 'at that moment'], [/\bnext (week|month|year)\b/gi, 'the $1 after'], [/\blast (week|month|year)\b/gi, 'the $1 before']];
  const into = (s, to) => { const t = W.tense(s, to); return /^(?:I could not|The text stands)/.test(t) ? '' : t.split('\n\n')[0]; };
  // what had happened before the story begins stands in the past perfect
  const past = s => THATDAY.reduce((t, [re, w]) => t.replace(re, w), into(s, /\b(?:was|were)\b/.test(s) ? 'pluperfect' : 'past') || s);
  const story = x => {
    const l = facts(x).filter(f => !f.want || !x.m); if (!l.length) return ''; const end0 = '\n\nHow did it end? That is up to you: the facts come from your text, and it does not say what happened next.';
    // a text that explains a thing: two made-up people talk about it
    if (!x.m && x.explains && topicOf(x) && !/^\p{Lu}/u.test(topicOf(x).the)) { const n = topicOf(x), r = linked(l.map(full), x); return `**Maria and ${n.the}**\n\nIt was a rainy Monday, and the queue at the coffee machine was long. "Everybody talks about ${n.the}," Ben said. "What is behind it?"\n\nMaria took a cup. "${r[0]}"\n\nBen thought about it. "Is that all?"\n\n"${r.slice(1).join(' ') || 'More or less.'}"\n\nThe coffee was cold when they had finished, but Ben had a plan. "Let us talk about it in the team," Ben said.\n\nMaria and Ben are made up. The facts come from your text.`; }
    if (!x.m && EXPLAINS(x)) { const n = topicOf(x), r = linked(l.map(full), x); return `**${n ? `Maria and ${n.the}` : 'A question at the coffee machine'}**\n\nMaria did the same work by hand every morning. One day Ben from the next office came by. "Do you know ${n ? n.the : 'this'}?" Ben asked. "${r[0]}"\n\nMaria was curious. "Is there more?"\n\n"${r.slice(1).join(' ') || 'Try it, and you will see.'}"\n\nMaria looked at the pile of paper on the desk and smiled. "Show me," Maria said.\n\nMaria and Ben are made up. The facts come from your text.`; }
    // somebody tells what happened to them
    if (!x.m && /\bI\b/.test(x.text)) { const n = caseLine(x).split(': ')[1]; return `**${n ? cap(n) : 'An ordinary day'}**\n\nIt began like any other day: ${l.map(f => past(full(f))).join(' ')}${end0}`; } const from = x.m && x.m.from ? short(x.m.from) : '', to = one(x) ? short(one(x)) : ''; const t = topicOf(x);
    const tell = s => { let y = past(s); if (from) y = y.replace(/\b(?:I|we|We)\b/g, from).replace(/\bmy\b/gi, `${from}'s`).replace(/\bour\b/gi, one(x) ? `${from}'s` : 'the').replace(/\b(?:me|us)\b/g, from); else y = y.replace(/\bI\b/g, 'the narrator').replace(/\b[Ww]e\b/g, 'they').replace(/\b(?:my|our)\b/gi, 'their').replace(/\b(?:me|us)\b/g, 'them'); return dot(cap(bare(y))); };
    const asks = x.m ? x.wants.map(s => THATDAY.reduce((y, [re, w]) => y.replace(re, w), W.forThem(s, from, to))) : []; const [first, ...rest] = linked(l.map(f => (f.why ? `${bare(tell(f.s))} because ${low(bare(tell(f.why)))}.` : tell(f.s))), x);
    return `**${t ? cap(t.name) : 'An ordinary day'}**\n\nIt was an ordinary working day, and nobody expected anything special. Then ${from && one(x) && TROUBLE.test(first) ? `${from} noticed it` : from ? `a mail from ${from} arrived` : 'the news came'}: ${low(first)}${rest.length ? ` ${rest.join(' ')}` : ''}${asks.length ? ` So ${from || 'somebody'} asked ${to || 'the others'} to ${and(asks)}.` : ''}${end0}`;
  };
  const poem = (x, to, ins) => { const t = topicOf(x), v = t && F.verse ? F.verse(`Write a poem about ${t.the}`) : ''; if (v) return v; return `${F.poem(t ? t.the : 'the day', x.text.length + String(ins).length)}`; };
  const MONTHS = 'january february march april may june july august september october november december'.split(' ');
  // when a sentence happens: a number for the order in time, or null
  const order = s => {
    const m = /\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (January|February|March|April|May|June|July|August|September|October|November|December)\b/i.exec(s) || (y => y && [y[0], y[2], y[1]])(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/i.exec(s)); if (m) return 100 + MONTHS.indexOf(m[2].toLowerCase()) * 40 + +m[1];
    const e = /\b(?:end of|in|until|by|before) (January|February|March|April|May|June|July|August|September|October|November|December)\b/i.exec(s); if (e) return 100 + MONTHS.indexOf(e[1].toLowerCase()) * 40 + (/end of/i.test(e[0]) ? 30 : 15); return /\b(?:was|were|has been|have been|had)\b/.test(s) || /\b(?:yesterday|last (?:week|month|year))\b/i.test(s) ? 1 : /\btoday|now\b/i.test(s) ? 50 : null;
  };
  const stepsOf = x => {
    const numbered = l => l.map((s, i) => `${i + 1}. ${s}`).join('\n'); if (x.explains && x.kind !== 'how') return `The text explains something, and nothing in it happens one after the other, so steps do not fit. As a list it looks like this:\n\n${list(facts(x).slice(0, 6).map(full))}`;
    if (x.kind === 'how') return numbered(x.facts.map(s => dot(cap(bare(s).replace(/^(?:first|then|next|finally|after that|now)[,\s]+/i, ''))))); const old = W.steps(x); if (old) return old;
    const asks = x.wants.map(s => order1(s, x)); if (asks.length > 1) return `What has to be done, step by step:\n\n${numbered(asks)}`; const l = facts(x);
    if (x.m && asks.length) { const why = l.filter(f => !f.want).map(f => bare(W.forThem(f.s, x.m.from, one(x)))).slice(0, 2); return `The mail asks for one step only:\n\n1. ${asks[0]}${why.length ? `\n\nThe reason: ${low(and(why))}.` : ''}`; }
    if (!l.length || (x.m && l.length < 2)) return l.length ? `The mail only informs and asks for nothing, so there are no steps in it. It says: ${low(l[0].s)}` : ''; if (l.length < 2) return asks.length ? `The text asks for one step only:\n\n1. ${asks[0]}` : '';
    const dated = l.map((f, i) => ({ f, i, at: order(f.s) })); const known = dated.filter(y => y.at !== null); const sorted = known.length > 1 && known.length >= l.length - 2 ? known.sort((a, b) => a.at - b.at || a.i - b.i) : dated;
    return `The text gives no instructions, so I took what happens${sorted === dated ? '' : ', in the order of time'}:\n\n${numbered(sorted.map(y => full(y.f)))}`;
  };

  /* ---------- active voice when the text does not say who does it ---------- */
  const STATE = /^(?:broken|closed|interested|finished|done|gone|located|based|called|supposed|used|married|tired|excited|pleased|concerned|involved|situated|related|prepared|limited|known|born|lost|stuck|delighted|satisfied|worried|surprised|crowded|detailed|dedicated|advanced|set|out|down|cut)$/i;
  const BY = /\bby\s+(?!(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|tonight|noon|midnight|next|the (?:end|beginning|start|middle)|\d|\p{L}+ing\b))/iu;
  // "The canteen is closed" tells a state, "The canteen will be closed" tells what somebody does
  const passive = s => { const m = /\b(am|is|are|was|were|be|been|being)\s+(?:(?:not|also|already|only|just|always|often|never|\p{L}+ly)\s+)*(\p{L}+)\b/iu.exec(s); return !!m && !!W.verbs.byPart[m[2].toLowerCase()] && !(STATE.test(m[2]) && !/^be/i.test(m[1])) && !/ing$/.test(m[2]); };
  const TEAM = /^(?:the|our|my|your)\s+(?:\p{L}+\s+)?(?:company|team|department|management|manager|office|group|school|bank|hotel|city|government|board|council|boss|customer|supplier)$/iu;
  const doer = x => { for (const f of facts(x)) { const parts = !passive(f.s) && W.split(f.s), who = parts ? bare(parts.who || '') : ''; if (who && (TEAM.test(who) || (/^\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)?$/u.test(who) && F.people(who).length))) return TEAM.test(who) ? low(who) : who; } return 'we'; };
  // "The report was written and sent to the customer": the thing stands behind the first verb and as "it" behind the second one
  const turned = (s0, who) => {
    // "The room is booked already" is the result of something: "We have booked the room already"
    let s = /\balready\b/i.test(s0) ? s0.replace(/\bis (?=(?:already )?\p{Ll}+\b)/u, 'has been ').replace(/\bare (?=(?:already )?\p{Ll}+\b)/u, 'have been ') : s0;
    // a verb that the rules for active sentences do not know goes through them as "check"
    const m = /\b(?:is|are|was|were|be|been|being)\s+(?:(?:not|also|already|only|just|always|often|never|\p{L}+ly)\s+)*(\p{L}+)\b/iu.exec(s), v = m && W.verbs.byPart[m[1].toLowerCase()], known = !v || !!F.verbTable.stem(m[1].toLowerCase()); if (!known) s = s.replace(m[0], m[0].replace(/\p{L}+$/u, 'checked'));
    const many = who === 'we' || W.personOf(who) === 'pl', put = many ? 'the colleagues' : 'the colleague', given = `${bare(s)} by ${put}.`; let a = F.active(given); if (a === given) return '';
    if (!known) a = a.replace(/\bcheck(s|ed|ing)?\b/, (y, e) => (e === 's' ? W.verbs.third(v[0]) : e === 'ing' ? W.ing(v[0]) : e === 'ed' ? v[/\b(?:has|have|had) check/.test(a) ? 2 : 1] : v[0])); const obj = W.personOf((W.split(s) || {}).who || '') === 'pl' ? 'them' : 'it';
    const start = bare(s).split(' ')[0]; if (low(start) !== start) a = a.replace(new RegExp(`( )${start}(?= )`), `$1${low(start)}`);
    return a.replace(/^The colleagues?\b/, cap(who)).replace(/\band (\p{Ll}+)(?= (?:to|by|on|in|at|for|from|with|into|yesterday|today|tomorrow|back)\b|[.!]?$)/u, (y, v) => { const f = W.verbs.byPart[v]; return f ? `and ${/\b(?:is|are) /.test(s) ? (many ? f[0] : W.verbs.third(f[0])) : v} ${obj}` : y; });
  };
  const activeText = (t, by) => {
    const x = F.textRead(t, ''), l = flat(x), open = l.filter(f => !f.ask && (passive(f.s) || passive(f.why))); if (!open.length) return `Every sentence is in the active voice already, so nothing changes:\n\n> ${t.trim().replace(/\n/g, '\n> ')}`; const who = by || doer(x); let out = t, some = false;
    const turn = s => { const a = passive(s) && !BY.test(s) ? turned(dot(cap(s)), who) : ''; if (a) some = true; return a || s; };
    uniq(open.map(f => f.of)).forEach(of => {
      const parts = l.filter(f => f.of === of).map(f => full({ s: turn(f.s), why: f.why ? bare(turn(f.why)) : '' }));
      const old = [of, bare(of), low(of), low(bare(of))].find(y => out.includes(y)); if (!old) return; const now = linked(parts, x).join(' ');
      out = out.replace(old, () => (old === of || old === low(of) ? (k => (/,\s*$/.test(out.slice(0, out.indexOf(old))) ? low(k) : k))(now) : bare(now)));
    });
    return some && out !== t ? `${out}\n\nThe text does not name who did this, so I ${who === 'we' ? 'wrote **we**. Put the right person or team in its place.' : `took **${who}**. Put somebody else in its place if that is wrong.`}` : '';
  };
  F.activeText = activeText;

  /* ---------- something more ---------- */
  const SAMPLES = [[/\bremote work\b|\bhome office\b/i, 'somebody who needs an hour to the office works at home on Tuesday and Thursday and saves four hours on the road each week'], [/\bworking hours\b|\bwork(?:s|ing)? from home\b/i, 'somebody who takes a child to school in the morning starts at 10 am and works until 6 pm'], [/\bcanteen\b|\blunch\b/i, 'somebody who usually eats there on Tuesday brings a sandwich on that day'], [/\binvoices?\b/i, 'an invoice of 500 euros that arrives on Monday is checked, approved and paid by Friday'], [/\bprinter\b/i, 'somebody who has to print a contract uses the printer on floor 3'], [/\bleave\b|\bvacation\b|\bholiday\b/i, 'somebody who wants to be away for a week in May sends the request in April'], [/\bpasswords?\b/i, '"Blue-River-7-Lamp" is long and easy to remember'], [/\btraining\b|\bworkshop\b|\bcourse\b/i, 'somebody from sales learns how to write a good prompt for a customer mail'], [/\bworkflows?\b|\bapproval\b|\bautomat\w+/i, 'an invoice above 1,000 euros goes to the manager, and a smaller one is paid at once'], [/\bcustomers?\b/i, 'a customer who calls on Monday gets an answer on Tuesday'], [/\btravel\b|\btrip\b/i, 'somebody who visits a customer in Pune sends the receipts on the next day']];
  const example = x => {
    if (x.kind === 'notes' || !running(x)) return 'Notes are short on purpose, so an example does not fit to them. Make a text out of them first, for example with "Turn these notes into an e-mail".';
    if (x.m && (x.wants.length || TROUBLE.test(x.text)) && x.facts.length < 5) { const g = F.textGaps(x).slice(0, 2); return `A short mail like this one needs no example: it says what happened${x.wants.length ? ' and what has to be done' : ''}. An example helps in a text that explains something.${g.length ? ` These facts would help the reader more:\n\n${list(g)}` : ''}`; }
    const again = /\bfor (?:example|instance)\b/i.test(x.text), r = SAMPLES.find(([re, s0]) => re.test(x.text) && !x.text.includes(s0)), body = x.m ? x.m.body : x.text.trim(); const s = `${again ? 'Another example:' : 'For example,'} ${r ? r[1] : '[one case that your readers know: a name, a place or a number]'}.`; const t = x.m ? x.text.replace(x.m.body, () => `${body} ${s}`) : `${body}${/\n\s*\n/.test(body) ? '\n\n' : ' '}${s}`; return `${t}\n\n${r ? 'The example is mine and not from your text. Change it if it is different for you.' : 'I know no example for this, so please fill in one of your own.'}`;
  };
  const greeted = x => (x.m && frame(x).hi ? `The text has a greeting already: "${frame(x).hi}"` : `Hello [name],\n\n${x.text.trim()}`);
  const titled = x => `**${subjectLine(x)}**\n\n${x.text.trim()}`;
  const urgent = x => {
    if (x.m) { const f = frame(x); return `**Subject:** Urgent: ${low(subjectLine(x))}\n\n${f.hi || 'Hello [name],'}\n\n${cap(x.m.body)}\n\nThis is urgent. Please answer by [time], or call me: [phone number].\n\n${f.bye}`; }
    if (x.explains) return 'The text explains something, so nothing in it is urgent. "Urgent" fits to a request, for example "Please approve the invoice by Friday".';
    return `**Urgent:** ${x.text.trim()}\n\nPlease answer by [day and time].`;
  };
  const personal = x => {
    if (complaint(x)) return `Dear [name of the person who takes care of it],\n\n${x.text.trim()}\n\nThank you for looking after it.\n\nKind regards,\n[Your name]\n\nA complaint works better when it stays factual, so only the beginning and the end are more personal now.`;
    // an explanation gets personal by the own experience, and only the person has it
    if (x.explains) { const t = topicOf(x), it = t ? t.the : 'it', l = facts(x).map(full); return `When I first heard of ${it}, I thought: [your first thought].\n\n${linked(l, x).join(' ')}\n\n[What you think of it today, or what happened to you with it.]\n\nOnly you can fill in the brackets: your own experience makes a text personal.`; }
    const f = x.m ? frame(x) : null, name = one(x) ? short(one(x)) : '[first name]', body = F.friendly(x.m ? x.m.body : x.text).replace(/^(?:hi|hello|hey)\b[^\n,!]{0,30}[,!]\s*/i, '').trim();
    return `Hi ${name},\n\n[One line that only you can write, for example: "How was your holiday?"]\n\n${cap(body)}\n\n${f && !/\[Your name\]/.test(f.bye) ? `Best wishes,\n${f.bye.split('\n').slice(1).join('\n')}` : 'Best wishes,\n[Your first name]'}`;
  };
  const deadline = x => { const w = K.spans.when(x.text).map(y => y.v).find(v => /^(?:by|until|before)\b/i.test(v)); if (w) return `The text has a deadline already: **${w}**.`; const s = 'Please answer by [date and time].'; return x.m ? x.text.replace(x.m.body, () => `${x.m.body} ${s}`) : `${x.text.trim()} ${s}`; };
  const action = x => { const s = '**What you can do now:** [one step, for example "Register until 12 May" with a link].'; return x.m ? x.text.replace(x.m.body, () => `${x.m.body}\n\n${s}`) : `${x.text.trim()}\n\n${s}`; };
  // a mail without a name at its end, or a text that only informs
  const reply = x => {
    const write = `Write a reply to this mail:\n\n${x.text}`; if (x.m && x.m.from) return job(write); if (complaint(x)) return F.serviceReply(`Write a reply to this customer:\n\n${x.text}`, ''); const l = news(x), t = topicOf(x); if (!l.length) return ''; if (!x.m && EXPLAINS(x)) return `There is no mail here that I could answer: the text explains ${t ? t.the : 'something'}. Paste the mail that you got, or say "Write an e-mail with this text".`; if (x.notes) return `Hello [name],\n\nThank you for the notes. ${/^(?:the |our )/i.test(l[0].s) ? '' : 'I have read them. '}[What you want to say, for example: "I will be there on Monday."]\n\nBest regards,\n[Your name]`;
    const main = low(bare(l[0].s)).replace(/\bour\b/g, 'your').replace(/\bmy\b/g, 'your').replace(/\bwe\b/g, 'you').replace(/\bI\b/g, 'you'); const todo = facts(x).find(f => /\b(?:managers?|everybody|all|employees|you)\b.*\b(?:are asked to|must|have to|should|need to)\b/i.test(f.s)); const task = todo && (/\b(?:are asked to|must|have to|should|need to)\s+(.+)$/i.exec(bare(todo.s)) || [])[1];
    return `Hello [name],\n\nThank you for letting us know that ${main}.${TROUBLE.test(l[0].s) && !known(x) ? ' Please tell us as soon as there is news.' : ''}${task ? ` I will ${task.replace(/\btheir\b/g, 'my').replace(/\bteams\b/g, 'team')}.` : ''}\n\nBest regards,\n[Your name]`;
  };

  /* ---------- which wish is it? ---------- */
  const { wish, IT } = W;
  const MAKE = '(?:turn|convert|change|transform|rewrite|write|make|create|draft|put|bring|format|reformat|phrase|formulate|reformulate|compose|prepare|generate|use|rework|give me|show me|send|post|i need|i want|build|adapt|summarize|say)';
  const LOOK = '(?:(?:short|long|formal|official|nice|friendly|good|small|little|brief|simple|professional|polite|catchy|funny|new|proper|complete|business|internal|quick|whole|real|few|two|three|four|five|six|seven|ten|\\d+)\\s+)*';
  const TOWHO = '(?: (?:to|for) ((?:my|our|the|all|every)(?: \\w+){1,2}|everybody|everyone|\\p{Lu}[\\p{L}.]+(?: \\p{Lu}\\p{L}+)?))?'.replace(/\\p\{Lu\}/g, '[A-Z]').replace(/\\p\{L\}/g, '[A-Za-z]').replace(/\[\\p\{L\}\.\]/g, '[A-Za-z.]');
  // all the ways to name the new form: "turn it into a letter", "write a letter with this text", "as a letter", "make it a letter"
  // ("Summarize this mail" and "Rewrite this letter" name the text itself, so behind "this" stands "a", "as" or "into")
  const form = n => wish(`(?:now |then )?(?:${MAKE}(?: up)? (?:it|them)(?: up)? ${LOOK}${n}|${MAKE}(?: up)? ${IT}(?: up)?(?: (?:in|into|in the form of|as|like|to|in the style of|for)(?: an?| the| some)?| an?| the| some) ${LOOK}${n}|${MAKE}(?: me)?(?: an?| the| some)? ?${LOOK}${n}${TOWHO} (?:with|from|about|for|on|of|out of|based on|using|that uses|that contains|that summarizes|to share|to announce) ${IT}(?: as (?:the )?(?:content|basis|input))?|(?:make|create|build) ${LOOK}${n} (?:out )?of ${IT}|(?:and |now |then )?(?:as|into|in the form of|like)(?: an?| the| some)? ${LOOK}${n}|(?:can|could) (?:you|i) (?:have|get|make|write) ${IT} as (?:an? )?${LOOK}${n})${TOWHO}`);
  const FORMS = [
    ['mail', form('(?:e-?mails?|mails?|email messages?)'), mail],
    ['letter', form('letters?'), letter],
    ['sms', form('(?:sms|text messages?|whats ?app(?: messages?)?|short messages?)'), sms],
    ['chat', form('(?:(?:microsoft |ms )?teams(?: messages?| posts?| chat)?|slack(?: messages?| posts?)?|chat messages?|instant messages?|message (?:for|in|on) (?:teams|slack)|channel messages?)'), chat],
    ['tweet', form('(?:tweets?|x posts?|posts? (?:for|on) (?:x|twitter)|twitter posts?)'), tweet],
    ['post', form('(?:linked ?in(?: posts?)?|posts? (?:for|on) linked ?in|social media posts?|posts? for social media|facebook posts?|instagram posts?|posts? (?:for|on) (?:facebook|instagram))'), post],
    ['article', form('(?:(?:newsletter|intranet|magazine|news) (?:articles?|posts?|texts?|entry)|news(?:letter)?|articles? for (?:the |our )?(?:newsletter|intranet|magazine))'), article],
    ['press', form('press releases?'), press],
    ['flyer', form('(?:flyers?|posters?|leaflets?|notices? for the (?:door|wall|board))'), flyer],
    ['speech', form('(?:speech(?:es)?|talks?|spoken texts?)'), speech],
    ['report', form('(?:reports?|status reports?|protocols?)'), report],
    ['dialog', form('(?:dialog(?:ue)?s?|conversations?|role ?plays?|chats? between two people|talk between two people)'), dialog],
    ['questions', form('(?:questions?(?: and answers?)?|q ?(?:&|and) ?as?)'), x => asked('ask', x)],
    ['faq', form('(?:faqs?|frequently asked questions)'), x => asked('faq', x)],
    ['poem', form('(?:poems?|rhymes?|verses?|songs?)'), poem],
    ['story', form('(?:stor(?:y|ies)|tales?|narratives?)'), story], ['story', wish(`(?:tell|retell|narrate) ${IT} (?:as|like|in the form of)(?: an?)? ${LOOK}(?:story|tale)`), story],
    ['steps', form('(?:lists? of steps|steps|step[- ]by[- ]step (?:guides?|instructions?|lists?)|instructions?|numbered steps)'), stepsOf],
    ['reply', wish(`(?:write|draft|give me|create|suggest|send)(?: me)?(?: an?| the)? ?${LOOK}(?:reply|answer|response) (?:to|for) ${IT}|(?:reply|answer|respond) to ${IT}|(?:and )?what (?:should|shall|can|could|do|would) (?:i|you) (?:answer|reply|respond|write back|say to this)(?: to ${IT})?|how (?:should|shall|can|could|do|would) (?:i|you) (?:answer|reply|respond)(?: to)?(?: ${IT})?|help me (?:to )?(?:answer|reply(?: to)?|respond(?: to)?|with (?:an? |the )?(?:answer|reply) to) ${IT}`), reply],
    ['titles', wish(`(?:write|give|find|suggest|create|make|show|propose|i need|invent)(?: me| us)?(?: an?| the| some)? ?${LOOK}(?:headlines?|titles?|headings?|subject lines?)(?: ideas)?(?: (?:for|to|about|from) ${IT})?`), (x, to, ins) => { if (/\bsubject\b/i.test(ins)) return ''; const n = F.toN((/\b(two|three|four|five|six|seven|ten|\d+)\b/i.exec(ins) || [])[1]) || (/s\b(?: ideas)?(?: (?:for|to|about|from) .*)?\W*$/i.test((/\b(?:headline|title|heading)s?\b/i.exec(ins) || [''])[0]) ? 3 : 0); return n > 1 && running(x) ? titles(x, Math.min(n, 10)) : ''; }],
    ['example', wish(`(?:add|insert|include|give)(?: me)? (?:an? |some |one )?(?:good |short |concrete |suitable |more )*examples?(?: (?:to|in|into|for) ${IT})?|(?:make|explain) ${IT} (?:clear(?:er)? |better )?with an example`), example],
    ['greeting', wish(`(?:add|insert|write|include) (?:an? |the )?(?:nice |friendly |polite |formal )*(?:greeting|salutation|opening line)(?: (?:to|in|at the beginning of) ${IT})?`), greeted],
    ['title', wish(`(?:add|insert|put|include) (?:an? |the )?(?:nice |short |good |catchy )*(?:title|headline|heading|subject line|subject)(?: (?:to|in|above|over|on top of) ${IT})?`), titled],
    ['urgent', wish(`(?:make|write|rewrite|say|mark) ${IT} (?:sound |look )?(?:more |as )?(?:urgent(?:ly)?|important)|(?:more|very) urgent`), urgent],
    ['personal', wish(`(?:make|write|rewrite|say) ${IT} (?:sound |look )?(?:more |in a more )?personal(?:ly)?(?: way)?|more personal`), personal],
    ['deadline', wish(`(?:add|insert|set|include) (?:an? |the )?(?:clear )?(?:deadline|due date|time limit)(?: (?:to|in|for) ${IT})?`), deadline],
    ['action', wish(`(?:add|insert|include|end with) (?:an? |the )?(?:clear |strong )?call[- ]to[- ]action(?: (?:to|in|at the end of) ${IT})?`), action],
    ['reader', wish(`(?:(?:write|rewrite|say|make|put|phrase|adapt|change|prepare|adjust|explain|summarize) ${IT}(?: (?:suitable|ready|fit|understandable|easy))? |so that |now )?(?:for|to) (?:my |our |the |a |an |your |new |his |her )*${PEOPLE}`), (x, to, ins, m) => { const r = m && READER.find(([re]) => re.test(m[m.length - 1].toLowerCase())); return r ? r[1](x) : ''; }]
  ];
  const which = ins => { const u = String(ins || '').trim().replace(/[\s:?]+$/, ''); if (!u || u.length > 140) return null; for (const [name, re, fn] of FORMS) { const m = re.exec(u); if (m) return { name, fn, m, to: name === 'reader' ? '' : bare([...m].slice(1).filter(Boolean).pop() || '').replace(/^(?:it|this|them)$/i, '') }; } return null; };
  // a text in another form: '' when the text does not fit to it. A chat also knows { title, topic, explains }: the title of its text, or the thing that it explains
  const make = (ins, t, known0 = {}) => { const r = which(ins); if (!r || !t || W.CODEY.test(t) || F.isLeaveForm(t, ins) || count(t) < 4) return ''; let x = F.textRead(t, ins); if (!x.m && /^\s*(?:[-*•]|\d+[.)])\s+\S/m.test(t) && x.kind !== 'how' && /^(?:letter|article|press|speech|dialog|questions|faq|story|reply|reader)$/.test(r.name)) { const p = F.prose(t); if (p) { x = F.textRead(p, ins); x.notes = true; } } if (!x.facts.length) x.facts = F.sentencesOf(t); Object.assign(x, { title: known0.title || '', about: known0.topic || '', explains: !!known0.explains }); return r.fn(x, r.name === 'mail' || r.name === 'letter' || r.name === 'chat' ? r.to : '', ins, r.m) || ''; };
  F.formWish = ins => !!which(ins);
  F.textForm = raw => { for (const [ins, t] of W.halves(raw)) { const a = make(ins, t); if (a) return a; } return ''; };
  F.formKit = { which, make, active: activeText, flat, facts, topicOf, subjectLine, headline, titles, mail, tags, frame, running, story, dialog };

  const job = F.textJob, isJob = F.isTextJob;
  F.textJob = (raw, sys = '') => (/\bjson\b/i.test(String(sys || '')) ? '' : F.textForm(raw)) || job(raw, sys);
  F.isTextJob = raw => isJob(raw) || W.halves(raw).some(([ins]) => !!which(ins));
})();
