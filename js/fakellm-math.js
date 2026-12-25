/* Word problems, as courses on prompting use them for "Let's think step by step": "Roger has 5 tennis balls. He buys 2 more cans of tennis
   balls. Each can has 3 tennis balls. How many tennis balls does he have now?"
   - F.wordProblem(text): { value, unit, text, steps } or null. The steps are short sentences that show the way
   - F.solveWords(text, long): the answer as a text; long = one numbered line per step
   A story is read clause by clause: who has how many, what comes and what goes, groups ("each can has 3"), shares ("half of them"), prices.
   Every number must find its place. When one is left over, or when a verb is unknown, there is no answer: a wrong number that looks sure
   would be worse than none.
   Loads after fakellm-logic.js; fakellm-prog.js calls it. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM;
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cap = s => String(s).replace(/^\s*./, c => c.toUpperCase());

  /* ---------- numbers and units ---------- */
  const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const T1 = Object.keys(ONES).join('|'), T9 = Object.keys(ONES).slice(0, 9).join('|'), T10 = Object.keys(TENS).join('|');
  const NUM = '\\d+(?:\\.\\d+)?';
  // number words become digits, "$3" and "3 euros" become "3 MONEY"
  const digits = t => String(t).replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/\bhalf a dozen\b/gi, '6').replace(/\b(\d+|a|one|two|three|four|five) dozen\b/gi, (x, a) => 12 * (ONES[a.toLowerCase()] || +a || 1)).replace(/\ba couple of\b/gi, '2')
    .replace(new RegExp(`\\b(${T10})[- ](${T9})\\b`, 'gi'), (x, a, b) => TENS[a.toLowerCase()] + ONES[b.toLowerCase()]).replace(new RegExp(`\\b(${T10})\\b`, 'gi'), x => TENS[x.toLowerCase()])
    .replace(new RegExp(`(?<!\\b(?:each|every|which|this|that|the|no|any|another|first|last|only|red|blue|green|new|old) )\\b(${T1})\\b(?! (?:of (?:the|his|her|my|their|our)|another|day|who|that)\\b)`, 'gi'), x => ONES[x.toLowerCase()])
    .replace(/\b(\d+) hundred(?: and (\d+))?\b/gi, (x, a, b) => +a * 100 + (+b || 0)).replace(/\ba hundred\b/gi, '100')
    .replace(new RegExp(`(?:[$€£₹]|\\b(?:Rs\\.?|EUR|USD|INR|GBP))\\s?(${NUM})`, 'g'), '$1 MONEY').replace(new RegExp(`\\b(${NUM})\\s?(?:[€£₹$]|(?:dollars?|euros?|rupees|bucks|EUR|USD|INR|GBP)\\b)`, 'gi'), '$1 MONEY');
  const TINT = 'red|green|blue|yellow|white|black|brown|orange|pink|purple|gr[ae]y|small|large|big|old|new|male|female|adult|young|used|empty|full';
  const colours = t => { const m = new RegExp(`\\b\\d+ (?:${TINT})(?:, \\d+ (?:${TINT}))*,? and \\d+ (?:${TINT}) ([a-z]+)`, 'i').exec(t); return m ? t.replace(m[0], m[0].replace(new RegExp(`(\\d+ (?:${TINT}))(?=,| and)`, 'gi'), `$1 ${m[1]}`)) : t; };
  const currency = t => (/[$€£₹]|\b(?:EUR|USD|INR|GBP|dollars|euros|rupees|bucks|Rs)\b/i.exec(t) || ['$'])[0];
  const show = v => { const r = +(+v).toFixed(4); return !Number.isInteger(r) ? String(+r.toFixed(2)) : Math.abs(r) >= 1e4 ? r.toLocaleString('en-US') : String(r); };
  const pay = (v, cur) => { const n = Number.isInteger(+(+v).toFixed(4)) ? show(v) : (+v).toFixed(2); return /^[$€£₹]$/.test(cur) ? `${cur}${n}` : `${n} ${cur}`; };
  const MINUTES = { second: 1 / 60, minute: 1, hour: 60, day: 1440, week: 10080, month: 43200, year: 525600 }; const TIMES = Object.keys(MINUTES).join('|');
  const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const SHARE = `(half|a third|1 third|a quarter|1 quarter|a fifth|three quarters|${NUM} ?%|${NUM} percent|\\d+/\\d+)`;
  const shareOf = x => { const s = x.toLowerCase(), f = /^(\d+)\/(\d+)$/.exec(s); return f ? f[1] / f[2] : /half/.test(s) ? 0.5 : /third/.test(s) ? 1 / 3 : /three quarters/.test(s) ? 0.75 : /quarter/.test(s) ? 0.25 : /fifth/.test(s) ? 0.2 : parseFloat(s) / 100; };

  /* ---------- verbs: what they do to the number of the one who acts ---------- */
  const VERBS = Object.create(null);
  const verbs = (kind, rows) => rows.split(',').forEach(r => { const f = r.trim().split(/\s+/); f.forEach(x => { VERBS[x] = { base: f[0], kind }; }); });
  verbs('have', 'have has had, be is are was were, own owns owned, keep keeps kept, hold holds held, contain contains contained, carry carries carried, start starts started, begin begins began, remain remains remained, stay stays stayed, store stores stored');
  verbs('cost', 'cost costs, weigh weighs weighed'); verbs('split', 'share shares shared, divide divides divided, split splits, distribute distributes distributed, form forms formed');
  verbs('want', 'want wants wanted, need needs needed, require requires required');
  verbs('gain', 'buy buys bought, get gets got gotten, receive receives received, find finds found, collect collects collected, pick picks picked, add adds added, plant plants planted, install installs installed, earn earns earned, bake bakes baked, make makes made, win wins won, catch catches caught, order orders ordered, grow grows grew grown, build builds built, lay lays laid, gain gains gained, save saves saved, hire hires hired, produce produces produced, draw draws drew drawn, download downloads downloaded, deliver delivers delivered, create creates created, put puts');
  verbs('lose', 'lose loses lost, eat eats ate eaten, use uses used, sell sells sold, spend spends spent, break breaks broke broken, throw throws threw thrown, remove removes removed, pay pays paid, drop drops dropped, drink drinks drank drunk, burn burns burned, delete deletes deleted, pop pops popped, cancel cancels cancelled canceled, close closes closed');
  verbs('give', 'give gives gave given, lend lends lent, donate donates donated, hand hands handed, send sends sent, return returns returned, ship ships shipped');
  verbs('take', 'take takes took taken, borrow borrows borrowed, steal steals stole stolen');
  verbs('come', 'arrive arrives arrived, come comes came, join joins joined, enter enters entered, board boards boarded');
  verbs('go', 'leave leaves left, go goes went gone, fly flies flew flown, die dies died, melt melts melted, escape escapes escaped, walk walks walked, run runs ran, swim swims swam, jump jumps jumped');
  verbs('do', 'read reads, write writes wrote written, score scores scored, watch watches watched, drive drives drove driven, travel travels travelled traveled, visit visits visited, paint paints painted, repair repairs repaired, solve solves solved, answer answers answered, type types typed, cycle cycles cycled, study studies studied, work works worked, sew sews sewed, knit knits knitted');
  const FORMS = Object.keys(VERBS).join('|'); const PAIRS = /^(?:plants|orders|drinks|watches|drops|runs|catches|visits|uses|saves|types|answers|paints|repairs|works|steals|scores)$/i;
  const BE = /^(?:is|are|was|were|be|been|being)$/i;

  /* ---------- things ---------- */
  const single = w => String(w || '').toLowerCase().replace(/^people$/, 'person').replace(/^(grand)?children$/, '$1child').replace(/^(?:men|women)$/, x => (x === 'men' ? 'man' : 'woman')).replace(/^mice$/, 'mouse').replace(/^buses$/, 'bus').replace(/^(shel|lea|loa|hal|wol)ves$/, '$1f').replace(/^knives$/, 'knife').replace(/ies$/, 'y').replace(/(?:(?<=x|ss|sh|ch|ato)es|(?<!s|u)s)$/, '');
  const head = np => single(String(np).trim().split(/\s+/).pop());
  const KINDS = { person: 'man woman boy girl adult child kid friend teacher developer tester engineer colleague student pupil passenger guest visitor employee member player classmate customer worker brother sister cousin neighbor neighbour participant manager consultant trainee grandchild grandson granddaughter son daughter nephew niece parent doctor nurse driver tourist reader user', pet: 'cat dog bird fish rabbit hamster parrot goldfish mouse', animal: 'cat dog bird fish rabbit cow pig horse sheep chicken goat duck hen lion tiger monkey elephant mouse',
    fruit: 'apple orange banana pear mango peach plum lemon grape kiwi strawberry cherry melon', flower: 'rose tulip daisy lily sunflower', vehicle: 'car bike bicycle bus truck van motorcycle scooter', vegetable: 'carrot potato tomato onion cucumber', toy: 'doll car ball puzzle robot teddy', drink: 'juice coffee tea water cola', book: 'novel comic', sibling: 'brother sister', child: 'boy girl son daughter kid', kid: 'boy girl child' };
  const GENERIC = /^(?:piece|item|thing|unit|object|1|one)$/; const isPerson = h => h === 'person' || ` ${KINDS.person} `.includes(` ${h} `);
  const STOP = 'to|from|for|in|on|at|each|every|per|and|with|of|that|which|who|this|today|yesterday|tomorrow|now|left|then|after|before|by|into|onto|as|than|away|apiece|during|while|because|so|if|but|or|out|off|again|together|total|altogether|already|only|remaining|will|can|could|would|should|must|did|do|does|when|where|between|using|over|under|there|they|he|she|it|we|i|you|him|her|them|me|us|the|a|an|equally|evenly|not|more|long|all';
  const NP = new RegExp(`^((?:(?!(?:${STOP}|${FORMS})\\b)[a-z'’-]+(?:\\s+|$|(?=[,.;?!]))){0,4})`, 'i');
  const noun = s => { const first = /^[a-z'’-]+/i.exec(s); if (first && PAIRS.test(first[0])) return first[0]; const m = NP.exec(s); return m ? m[1].trim() : ''; };
  // the amounts of a clause: number, thing, "of …", what stands behind
  const amounts = c => [...c.matchAll(new RegExp(`(?<![\\w./])(${NUM})(\\s?%| percent)?(?![\\w/])`, 'gi'))].map(m => {
    let r = c.slice(m.index + m[0].length).replace(/^\s+/, ''); const more = /^(?:more|other|additional|extra|another|further)\b/i.test(r);
    r = r.replace(/^(?:more|other|additional|extra|another|further|new|whole|full|different|identical)(?:\s+|$)/i, ''); const np = noun(r); const rest = r.slice(np.length).trim(); const of = /^of\s+(?:the |his |her |their |my |our )?/i.exec(rest);
    return { n: +m[1], pct: !!m[2], noun: np, of: of ? noun(rest.slice(of[0].length)) : '', more, i: m.index, end: m.index + m[0].length, rest };
  });
  // does "tennis balls" answer a question for "balls"? "blue balloons" do not answer one for "red balloons"
  const fits = (np, p) => {
    if (!np) return true; if (p.money) return /^MONEY\b/.test(np); if (/^MONEY\b/.test(np)) return false; const a = head(np), b = head(p.target); const any = x => GENERIC.test(head(x)) && !/\s/.test(x.trim()); if (any(np)) return true;
    const kind = KINDS[b] && ` ${KINDS[b]} `.includes(` ${a} `); if (a !== b && !kind && !any(p.target) && !(b === 'person' && isPerson(a)) && !(a === 'person' && isPerson(b))) return false;
    const extra = x => x.toLowerCase().split(/\s+/).slice(0, -1); const x = extra(np), y = extra(p.target); return !x.length || !y.length || y.some(w => x.includes(w));
  };

  /* ---------- text and question ---------- */
  // "on 1 March 2027": a date is no quantity
  const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\b\\.?'; const DAYDATE = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\.? (?:of )?${MON}(?:,? (?:19|20)\\d\\d\\b)?|\\b${MON} \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? (?:19|20)\\d\\d\\b)?|\\b${MON} (?:19|20)\\d\\d\\b|\\b(?:19|20)\\d\\d-\\d\\d-\\d\\d\\b|\\b\\d{1,2}\\.\\d{1,2}\\.(?:19|20)\\d\\d\\b`, 'g');
  // "Room 204", "order 4711", "in 2010": numbers that are names
  const NAMED = /\b(rooms?|orders?|invoices?|tickets?|versions?|gates?|flights?|platforms?|buildings?|apartments?|releases?|route|transactions?|port) (?:number |no\. ?|#)?\d[\d.]*\d\b(?!\s*(?:%|percent|euros?|dollars?|rupees))/gi, YEAR = /\b(in|since|until|before|after|by|from|to) (?:19|20)\d\d\b(?=\s*(?:[.,;:]|$)|\s+(?:and|with|to|it|the|he|she|they|we|in|at|for|on|or|when|but)\b)/gi;
  // "What do 5 tickets cost?" asks the same as "How much do 5 tickets cost?", and "if one costs 2 euros" speaks about one of the things in the question
  const priced = t => {
    const s = t.replace(/\bwhat (do|does|did|would|will) ((?:an?|one|the|\d+|two|three|four|five|six|seven|eight|nine|ten|a dozen) [^?.,]{2,40}?) cost\b/gi, 'how much $1 $2 cost'), m = /\bhow much (?:do|does|would|will|did) (?:\d+|two|three|four|five|six|seven|eight|nine|ten|a dozen) ([a-z][a-z -]*?) cost\b/i.exec(s);
    return m ? s.replace(/\b(?:each|one|each one|one of them|a single one) costs?\b/gi, `one ${single(m[1].split(' ').pop())} costs`).replace(new RegExp(`\\beach ${esc(single(m[1].split(' ').pop()))} costs?\\b`, 'gi'), `one ${single(m[1].split(' ').pop())} costs`) : s;
  };
  const prepare = raw => {
    const text0 = priced(String(raw || '').replace(/\s+/g, ' ').trim()).replace(DAYDATE, 'that day').replace(NAMED, '$1').replace(/\b(in|on|at) (?:the )?(room|floor|gate|platform|building|phase|level|counter) \d{1,3}\b(?! \w*(?:st|nd|rd|th)\b)/gi, (x, a, b, i, all) => (/\b(?:up|down|elevator|lift|climbs?|stairs|gets? on)\b/i.test(all) ? x : `${a} a ${b}`)); const src = /\bhow old\b|\bhow many years\b|\bborn\b/i.test(text0) ? text0 : text0.replace(YEAR, '$1 that year'); if (src.length < 20 || src.length > 900 || /[{}<>|]|```|https?:/.test(src)) return null;
    const S = colours(digits(src)).split(/(?<=[.!?;])\s+/).map(x => x.trim()).filter(Boolean); const qi = S.findIndex(x => /\bhow (?:many|much|old)\b/i.test(x)); if (qi < 0) return null;
    let q = S[qi]; const before = S.slice(0, qi).map(x => x.replace(/\b(?:at|from|until|till|by|since) \d{1,2}(?::\d\d)?(?: ?(?:am|pm|o'clock))?(?=\s+(?:and|with|on|to|in the)\b|[.,;])/gi, '')); if (S.slice(qi + 1).some(x => /\d|\?/.test(x))) return null;
    // "If I have 3 apples and eat one, how many …", "How many are left if I have 10 and eat 3?"
    const lead = /^(?:(?:and|so)\s+)?(?:(?:if|when|suppose|given(?: that)?)\s+)?(\S.*?)[,:]?\s+(?:then\s+)?(how (?:many|much|old)\b.*)$/i.exec(q); if (lead) { if (/\d|\bhalf\b|\bsome\b/.test(lead[1])) before.push(`${lead[1]}.`); q = lead[2]; }
    const tail = /^(how (?:many|much|old)\b.+?),? (?:if|when|after|given that) (\D*\d.*?)[?.]*$/i.exec(q); if (tail) { before.push(`${tail[2]}.`); q = tail[1]; }
    q = q.replace(/[?.!\s]+$/, ''); const text = before.join(' '); if (!/\d/.test(text)) return null;
    const p = { q, S: before, text, cur: currency(src), money: /\bhow much\b/i.test(q) || /\bhow many MONEY\b|\bhow many (?:dollars|euros|rupees)\b/i.test(q), old: /\bhow old\b/i.test(q), target: '', all: amounts(text), inQ: amounts(q), group: Object.create(null) };
    if (p.money && !/MONEY/.test(text)) return null; if (!p.money && !p.old) { p.target = noun(q.replace(/^.*?\bhow many\s+(?:more |other |of (?:the |these |those |them )?)?/i, '').replace(/\s(?:fits?|stands?|sits?|lives?|lies?|happens?|belongs?|exists?|weighs?|lasts?)\b.*$/i, '')); if (!p.target && !/\bhow many (?:more )?(?:are|is|do|does|did|will|can|has|have)\b/i.test(q)) return null; if (!p.target) p.target = (p.all.find(x => x.noun && !/^MONEY/.test(x.noun)) || {}).noun || ''; if (!p.target) return null; }
    p.sum = /\b(?:in total|altogether|in all|total|both|together|combined|overall)\b/i.test(q); return p;
  };
  const result = (p, v, steps, unit) => {
    if (!Number.isFinite(v) || v < 0 || (!p.money && !p.old && !/^(?:km|kilo\w*|kg|met\w+|mile|lit\w+|gram|hour|capacity unit|unit|cup|percent)s?$/i.test(p.target) && !Number.isInteger(+v.toFixed(6)))) return null; const n = show(v); const u = unit || (p.old ? 'years' : p.target);
    return { value: +v.toFixed(6), unit: p.money ? p.cur : u, text: p.money ? pay(v, p.cur) : `${n} ${n === '1' ? u.replace(/\S+$/, x => (/^(?:children|people|mice|men|women|buses|\w+ves)$/i.test(x) ? single(x) : x.replace(/ies$/, 'y').replace(/(?:(?<=x|ss|sh|ch|ato)es|(?<!s)s)$/, ''))) : u}`.trim(), steps };
  };

  /* ---------- kinds of problems that need no story ---------- */
  // "All but 9 run away. How many are left?"
  const allBut = p => { const m = new RegExp(`\\ball but (${NUM})\\b`, 'i').exec(p.text); return m && /\b(?:left|remain\w*|still)\b/i.test(p.q) ? result(p, +m[1], [`"All but ${m[1]}" means that ${m[1]} stay.`]) : undefined; };
  // "Out of 50 test cases 45 passed. How many failed?"
  const outOf = p => {
    const m = new RegExp(`\\bof (?:the |our |all )?(${NUM}) ([\\w ]+?),? (?:only )?(${NUM}) (?:of them )?(?:(?:have|has|were|was|are|is) )?(\\w+)`, 'i').exec(p.text); if (!m || p.money || p.all.length !== 2 || p.inQ.length) return undefined; const same = new RegExp(`\\b${esc(m[4].slice(0, 4))}`, 'i').test(p.q), not = /\bnot\b|n['’]t\b/i.test(p.q); if (same !== not) return null;
    return result(p, m[1] - m[3], [`${show(+m[1])} - ${show(+m[3])} = ${show(m[1] - m[3])}.`], m[2]);
  };
  // "5 pens cost 10 euros. How much do 8 pens cost?"
  const unitPrice = p => {
    if (!p.money || p.all.length !== 2 || p.inQ.length > 1 || /\b(?:each|apiece|per|every)\b/i.test(p.text)) return undefined; const m = new RegExp(`(${NUM}) ([a-z][\\w ]*?) (?:for|cost|costs|are|at) (?:only |about )?(${NUM}) MONEY`, 'i').exec(p.text); if (!m) return undefined; const k = p.inQ.length ? (head(p.inQ[0].noun) === head(m[2]) ? p.inQ[0].n : 0) : new RegExp(`\\b(?:each|every|per|a|one) ${esc(head(m[2]))}`, 'i').test(p.q) ? 1 : 0; if (!k) return undefined;
    const one = m[3] / m[1]; const steps = +m[1] === 1 ? [] : [`One ${/s$/.test(m[2]) ? m[2].replace(/\S+$/, head(m[2])) : m[2]}: ${pay(+m[3], p.cur)} / ${show(+m[1])} = ${pay(one, p.cur)}.`]; if (k !== 1) steps.push(`${show(k)} × ${pay(one, p.cur)} = ${pay(one * k, p.cur)}.`); return result(p, one * k, steps);
  };
  // "When I was 6 my sister was half my age. Now I am 70."
  const ages = p => {
    if (!p.old) return undefined; const m = new RegExp(`\\bwhen (\\w+) (?:was|were) (${NUM}),? (?:my|his|her|their)? ?([\\w ]+?) was (?:(half|twice|double) (?:my|his|her|their|that) age|(${NUM}) years (older|younger)|(${NUM}))\\b`, 'i').exec(p.text);
    if (m) {
      const a = +m[2], b = m[4] ? (/half/i.test(m[4]) ? a / 2 : a * 2) : m[5] ? (/older/i.test(m[6]) ? a + +m[5] : a - +m[5]) : +m[7]; const n = new RegExp(`(?:\\b(?:i am|he is|she is|they are|\\w+ is)|['’]m) (?:now )?(${NUM})\\b`, 'i').exec(p.text.slice(m.index + m[0].length)); if (!n) return null; const d = Math.abs(a - b), up = b >= a;
      return result(p, +n[1] + b - a, [`At the age of ${show(a)}, ${/^(?:sister|brother|mother|father|cousin|friend|dog|cat|son|daughter|wife|husband)/i.test(m[3]) ? 'the ' : ''}${m[3]} was ${show(b)}, that is ${show(d)} years ${up ? 'older' : 'younger'}.`, `The difference stays the same: ${show(+n[1])} ${up ? '+' : '-'} ${show(d)} = ${show(+n[1] + b - a)}.`]);
    }
    const later = new RegExp(`\\bin (${NUM}) years\\b`, 'i').exec(p.q), ago = new RegExp(`\\b(${NUM}) years ago\\b`, 'i').exec(p.q); if ((later || ago) && p.all.length === 1) { const a = p.all[0].n, d = +(later || ago)[1]; return result(p, later ? a + d : a - d, [`${show(a)} ${later ? '+' : '-'} ${show(d)} = ${show(later ? a + d : a - d)}.`]); }
    return undefined;
  };
  // "Ben has twice as many apples as Anna", "Her brother is 4 years older than Lena"
  const nameOf = s => String(s || '').replace(/^(?:the|a|an|my|his|her|their|our|and|but|so|then|if|that)\s+/gi, '').replace(/['’]s$/, '').trim().split(/\s+/).pop().toLowerCase();
  const compared = p => {
    const unit = p.money ? 'MONEY' : p.old ? 'years?' : ''; const TIMESAS = new RegExp(`\\b(half|twice|double|triple|${NUM} times) as (?:many|much|old)\\b(?: (?!as\\b)[a-z]+){0,3}(?: as ((?:the |her |his |my )?[A-Za-z]+))?`, 'i'), THAN = new RegExp(`\\b(${NUM}) (?:MONEY |years? )?(more|fewer|less|older|younger|cheaper)\\b(?:(?: (?!than\\b)[a-z]+){0,3} than ((?:the |her |his |my )?[A-Za-z]+)|(?<=older|younger)(?=\\s*(?:[.,;]|$)))`, 'i');
    if (!TIMESAS.test(p.text) && !THAN.test(p.text)) return undefined; const known = Object.create(null), links = []; const order = []; let subj = ''; let used = 0; const factor = x => (/half/i.test(x) ? 0.5 : /twice|double/i.test(x) ? 2 : /triple/i.test(x) ? 3 : parseFloat(x));
    for (const c of p.S.flatMap(clauses)) {
      const before = c.search(new RegExp(`\\b(?:${FORMS})\\b`, 'i')); const s = before > 0 ? nameOf(c.slice(0, before)) : ''; const back = /^(?:he|she|it|they|i|we)$/.test(s) && subj; subj = s && !back ? s : subj; const a = TIMESAS.exec(c), b = THAN.exec(c); const A = amounts(c);
      if (a) { const key = a[2] ? subj : `${subj}#${links.length}`; links.push({ key, ref: a[2] ? nameOf(a[2]) : order[order.length - 1], f: factor(a[1]), d: 0 }); order.push(key); used += /\d/.test(a[1]) ? 1 : 0; if (A.length > (/\d/.test(a[1]) ? 1 : 0)) return null; }
      else if (b) { if (A.length > 1) return null; links.push({ key: subj, ref: b[3] ? nameOf(b[3]) : order[order.length - 1], f: 1, d: /more|older/i.test(b[2]) ? +b[1] : -b[1] }); order.push(subj); used++; }
      else if (A.length === 1) { if (known[subj] !== undefined || (unit && !new RegExp(`^${unit}`).test(A[0].noun)) || (!unit && !fits(A[0].noun, p) && !isPerson(head(A[0].noun)))) return null; known[subj] = A[0].n; order.push(subj); used++; } else if (A.length) return null;
    }
    if (used !== p.all.length || p.inQ.length) return null; const steps = []; const pro = /^(?:he|she|him|her|it)$/;
    for (let k = 0; k < 4; k++) links.forEach(l => { const ref = pro.test(l.ref || '') ? order[0] : l.ref; const undo = known[l.key] !== undefined; if (undo && known[ref] === undefined) { known[ref] = (known[l.key] - l.d) / l.f; steps.push(l.f === 1 ? `${show(known[l.key])} ${l.d > 0 ? '-' : '+'} ${show(Math.abs(l.d))} = ${show(known[ref])}.` : `${show(known[l.key])} / ${show(l.f)} = ${show(known[ref])}.`); } else if (!undo && known[ref] !== undefined) { known[l.key] = known[ref] * l.f + l.d; steps.push(l.f === 1 ? `${show(known[ref])} ${l.d > 0 ? '+' : '-'} ${show(Math.abs(l.d))} = ${show(known[l.key])}.` : l.f < 1 ? `Half of ${show(known[ref])} is ${show(known[l.key])}.` : `${show(l.f)} × ${show(known[ref])} = ${show(known[l.key])}.`); } });
    const vals = Object.values(known); if (new Set([...Object.keys(known), ...links.map(l => l.key)]).size !== vals.length) return null;
    if (p.sum || /\bthey\b/i.test(p.q)) { const t = vals.reduce((x, y) => x + y, 0); steps.push(`Together: ${vals.map(show).join(' + ')} = ${show(t)}.`); return result(p, t, steps); }
    const who = Object.keys(known).find(k => new RegExp(`\\b${esc(k.replace(/#.*/, ''))}\\b`, 'i').test(p.q)); return who ? result(p, known[who], steps) : null;
  };
  // "Half of the balls are golf balls, and half of the golf balls are blue."
  const parts = p => {
    const l = [...p.text.matchAll(new RegExp(`\\b${SHARE} of (?:the|these|those|his|her|its|their|them)? ?([\\w -]*?)\\b(?:are|is|were|was|have|wear|like|speak|work|come) (?:the |a |an |by |in |from )?([\\w -]+?)(?=[,.;]| and\\b|$)`, 'gi'))]; if (!l.length || p.money || p.old) return undefined;
    const inside = x => l.some(y => x.i >= y.index && x.i < y.index + y[0].length); let base = p.all.filter(x => !inside(x)); if (!base.length && l.length === 1 && /^\d/.test(l[0][2])) base = amounts(l[0][2]); if (base.length !== 1) return null; let n = base[0].n; const ask = p.q.replace(/^.*?how many\s+/i, '').toLowerCase().split(/\s+/).map(single); if (ask.includes('not')) return null; let hit = false; const steps = [`There are ${show(n)} ${base[0].noun || p.target}.`];
    for (const y of l) { const k = shareOf(y[1]); steps.push(`${cap(y[1])} of ${show(n)} is ${show(n * k)}: ${y[3].trim()}.`); n *= k; if (y[3].split(/\s+/).map(single).some(w => w.length > 2 && ask.includes(w))) hit = true; } return hit ? result(p, n, steps, p.target.trim()) : null;
  };
  // "There are 24 students. 14 are girls. How many boys are there?"
  const others = p => {
    if (p.money || p.old || p.all.length < 2 || p.inQ.length) return undefined; const [a, ...b] = p.all; const sub = b.map(x => new RegExp(`^(?:of (?:them|these|those|the \\w+) )?(?:are|were|is|was|have|wear|like|speak|come|work|use) (?:the |a |an |by |in |on |from )?([\\w -]+?)(?=[.,;]| and\\b|$)`, 'i').exec(x.rest)); if (sub.some(m => m && VERBS[m[1].split(/\s+/)[0].toLowerCase()])) return undefined; if (!sub.every(Boolean) || !b.every(x => !x.noun || head(x.noun) === head(a.noun))) return undefined;
    const said = sub.map(m => m[1].toLowerCase().split(/\s+/).map(single)); const ask = p.q.replace(/^.*?how many\s+/i, '').toLowerCase().split(/\s+/).map(single); const not = /\b(?:not|n't|other|others|rest|remaining)\b|n['’]t\b/i.test(p.q); const same = said.findIndex(w => w.some(x => x.length > 2 && ask.includes(x) && x !== head(a.noun))); if ((same >= 0) !== not && !(same < 0 && not)) return null;
    const minus = not && same >= 0 ? [b[same]] : b; const v = minus.reduce((n, x) => n - x.n, a.n); return result(p, v, [`${show(a.n)} - ${minus.map(x => show(x.n)).join(' - ')} = ${show(v)}.`]);
  };
  // "12 pages a day": in 2 weeks, or how many days for 84 pages
  const rate = p => {
    const m = new RegExp(`(${NUM}) ((?:(?!and\\b|in\\b)[\\w-]+ ){1,3})(?:in )?(?:a|per|an|every|each|1) (${TIMES})\\b(?! for \\d|,? from )`, 'i').exec(p.text); if (!m || p.old) return undefined; const T = `${p.text.replace(m[0], ' ')} ${p.q}`; const others = amounts(T); if (others.length > 1) return undefined; const u = m[3].toLowerCase(); const per = +m[1]; const what = m[2].trim();
    const len = new RegExp(`(?:\\b(${NUM})|\\b(?:in|for|during|per|within|takes) (?:a|an|1|the whole)) (${TIMES})s?\\b`, 'i').exec(T);
    if (len && (p.money ? /^MONEY/.test(what) : fits(what, p))) { const l = +(len[1] || 1), w = len[2].toLowerCase(); if (/^(?:month|year)$/.test(u) !== /^(?:month|year)$/.test(w)) return null; if (/\b(?:work|school|business) ?days?\b/i.test(T)) return null; const k = w === u ? l : u === 'month' ? l * 12 : u === 'year' ? l / 12 : l * MINUTES[w] / MINUTES[u]; const steps = []; if (w !== u) steps.push(`${show(l)} ${w}${l === 1 ? '' : 's'} ${l === 1 ? 'is' : 'are'} ${show(k)} ${u}${k === 1 ? '' : 's'}.`); steps.push(`${show(k)} × ${p.money ? pay(per, p.cur) : show(per)} = ${p.money ? pay(k * per, p.cur) : show(k * per)}.`); return result(p, k * per, steps); }
    if (!p.money && head(p.target) === u && others.length === 1 && (!others[0].noun || head(others[0].noun) === head(what))) return result(p, others[0].n / per, [`${show(others[0].n)} / ${show(per)} = ${show(others[0].n / per)}.`]); return undefined;
  };
  // "6 liters for 100 km. How many liters for 350 km?", "45 chairs in 5 rows. How many are in each row?"
  const proportion = p => {
    if (p.money || p.old || p.all.length !== 2) return undefined; const [a, b] = p.all; const link = p.text.slice(a.end, b.i); if (!/^[\w\s-]*\b(?:for|in|per|every|with|on)\s*$/i.test(link) || !a.noun || !b.noun || b.n === 0) return undefined; const Y = head(b.noun); const c = p.inQ.length === 1 ? p.inQ[0] : null; const one = new RegExp(`\\b(?:(?:in|on|for|per|with) (?:each|every|1|one|a|an)|per|a) ([a-z]+)`, 'i').exec(p.q); const w = c ? head(c.noun) : one ? single(one[1]) : ''; if (!w || (p.inQ.length && !c) || !fits(a.noun, p)) return undefined;
    let n = c ? c.n : 1; const steps = []; if (w !== Y) { if (!MINUTES[w] || !MINUTES[Y] || /month|year/.test(w + Y)) return undefined; const k = n * MINUTES[w] / MINUTES[Y]; steps.push(`${show(n)} ${w}${n === 1 ? '' : 's'} ${n === 1 ? 'is' : 'are'} ${show(k)} ${Y}s.`); n = k; }
    const v = a.n / b.n * n; steps.push(n === 1 ? `${show(a.n)} / ${show(b.n)} = ${show(v)}.` : `${show(a.n)} / ${show(b.n)} × ${show(n)} = ${show(v)}.`); return result(p, v, steps);
  };
  // "24 cookies are shared equally among 6 children. How many does each child get?"
  const shared = p => {
    if (!/\b(?:each|every|per|one|a)\b/i.test(p.q) || p.all.length !== 2 || p.inQ.length) return undefined; const how = /\b(?:shares?|shared|divides?|divided|splits?|split|distributes?|distributed|deals?|dealt|gives?|gave|puts?|packs?|packed)\b/i.test(p.text) && /\b(?:equally|evenly|fairly|same (?:number|amount)|equal)\b/i.test(p.text); if (!how) return undefined; if (/\bwith (?:his |her |their |my )?\d/i.test(p.text)) return null;
    const [a, b] = p.all; const one = x => new RegExp(`\\b${esc(single(head(x.noun)).slice(0, 5))}`, 'i').test(p.q.replace(/^.*?\b(?:each|every|per|one|a)\b/i, '')); const by = isPerson(head(b.noun)) || one(b) ? b : isPerson(head(a.noun)) || one(a) ? a : null; if (!by || by.n === 0) return null; const all = by === b ? a : b; return result(p, all.n / by.n, [`${show(all.n)} / ${show(by.n)} = ${show(all.n / by.n)}.`]);
  };

  /* ---------- groups: "Each can has 3 tennis balls", "Pens cost 2 euros each", "10 euros for adults" ---------- */
  const readGroups = p => {
    let rest = p.text; for (const m of p.text.matchAll(new RegExp(`\\b(?:each|every) ([a-z]+) [a-z]+s (${NUM}) ((?:(?!in\\b|and\\b)[\\w-]+ ){1,3}?)(?:in )?(?:a|an|per|each|every|1) (${TIMES})\\b`, 'gi'))) { p.group[single(m[1])] = { n: +m[2], noun: m[3].trim(), per: m[4].toLowerCase() }; rest = rest.replace(m[0], ' '); } const set = (x, n, y, whole) => { p.group[single(x)] = { n: +n, noun: y.trim() }; rest = rest.replace(whole, y => (/^[.,;]/.test(y) ? '. ' : ' ')); }; const counted = x => { const k = single(x); return [...p.all, ...p.inQ].some(a => head(a.noun) === k) || head(p.target) === k || new RegExp(`\\b(?:each|every|per) ${esc(k)}\\b`, 'i').test(`${p.text} ${p.q}`); };
    for (const m of p.text.matchAll(new RegExp(`(?:^|[.,;]\\s+|\\band\\s+|\\bif\\s+)(each|every|1|a|an|the) ([\\w-]+)(?: of [\\w ]+?)? (?:has|have|holds?|contains?|comes? with|includes?|carries|costs?|is sold for|gives?|seats?|weighs?|packs?|has room for|takes|needs) (?:exactly |about |room for )?(${NUM}) ?([\\w ]*?)(?= (?:and|but|each|in|on|inside|so|for)\\b|[.,;]|$)`, 'gi'))) if (/each|every/i.test(m[1]) || counted(m[2])) set(m[2], m[3], m[4], m[0]);
    for (const m of rest.matchAll(new RegExp(`(${NUM}) ((?:(?!and\\b|to\\b)[a-zA-Z-]+ ){1,3})(?:in|on|per|for|into) (?:(?:each|every|1) )?([a-z]+)`, 'g'))) if (/\b(?:each|every|per)\b/i.test(m[0]) && !MINUTES[m[3]] && rest.includes(m[0])) set(m[3], m[1], m[2], m[0]);
    for (const m of rest.matchAll(new RegExp(`\\b([A-Za-z]+s) (?:cost|are|costs|are sold for|sell for|for|at) (${NUM}) (MONEY) (?:each|apiece|a piece|per piece)`, 'g'))) if (!new RegExp(`${NUM} (?:\\w+ )?$`).test(rest.slice(0, rest.indexOf(m[0])))) set(m[1], m[2], m[3], m[0]);
    if (/\b(?:tickets?|entry|admission|entrance)\b/i.test(rest)) for (const m of rest.matchAll(new RegExp(`(${NUM}) (MONEY) for (?:an? )?(adults?|child(?:ren)?|kids?|students?|seniors?)\\b`, 'gi'))) set(m[3], m[1], m[2], m[0]);
    for (const m of rest.matchAll(new RegExp(`\\b(?:in|into|as|forms?|makes?|builds?) ([a-z]+s) (?:of|with) (${NUM})(?= *(?:[.,;]|$| [a-z]+(?:[.,;]|$)))`, 'g'))) set(m[1], m[2], '', m[0]); return rest;
  };
  // the number of wanted things behind an amount: 3 boxes with 12 pencils in each box are 36 pencils
  const expand = (a, p) => { let n = a.n, np = a.noun; const why = []; const seen = new Set(); for (;;) { const k = head(np), g = p.group[k]; if (np && fits(np, p) && !(g && fits(g.noun, p) && a.of)) return { n, why }; if (!np && !why.length) return { n, why }; if (!g || seen.has(k)) return !np ? { n, why } : null; seen.add(k); why.push(`${show(n)} ${np} × ${p.money && /MONEY/.test(g.noun) ? pay(g.n, p.cur) : show(g.n)} = ${p.money && /MONEY/.test(g.noun) ? pay(n * g.n, p.cur) : show(n * g.n)}`); n *= g.n; np = g.noun; if (!np) return { n, why }; } };
  const bundles = (p, rest) => {
    if (p.old) return undefined; const left = amounts(rest);
    // the number stands in the question: "How many eggs are in 5 boxes?"
    const timed = Object.values(p.group).find(g => g.per); if (timed) { const all = [...left, ...p.inQ], t = all.find(a => MINUTES[head(a.noun)]), a = all.find(x => x !== t); if (all.length !== 2 || !t || !a || /month|year/.test(head(t.noun) + timed.per)) return null; const e = expand(a, p); if (!e || !e.why.length) return null; const k = t.n * MINUTES[head(t.noun)] / MINUTES[timed.per]; return result(p, e.n * k, [`${e.why.join('. ')} per ${timed.per}.`, `${show(k)} × ${show(e.n)} = ${show(e.n * k)}.`]); }
    if (p.inQ.length && !left.length && !(p.group[head(p.target)] && !p.money)) { const e = p.inQ.map(a => expand(a, p)); if (e.some(x => !x || !x.why.length)) return null; const v = e.reduce((n, x) => n + x.n, 0); const steps = e.map(x => `${x.why.join('. ')}.`); if (e.length > 1) steps.push(`Together: ${e.map(x => show(x.n)).join(' + ')} = ${show(v)}.`); return result(p, v, steps); }
    // the groups are asked: 48 eggs in boxes of 6
    const g = !p.money && p.group[head(p.target)]; const M = [...left, ...p.inQ]; if (g && M.length === 1 && (!g.noun || !M[0].noun || head(g.noun) === head(M[0].noun) || (isPerson(head(M[0].noun)) && /^(?:seat|place|person|passenger)$/.test(head(g.noun)))) && head(M[0].noun) !== head(p.target)) { const v = M[0].n / g.n; const whole = Number.isInteger(v); if (!whole && !/\b(?:need|needed|required|necessary)\b/i.test(p.q)) return null; return result(p, Math.ceil(v), [`${show(M[0].n)} / ${show(g.n)} = ${show(v)}.`].concat(whole ? [] : [`The rest needs one more, so round up to ${Math.ceil(v)}.`])); }
    // one number and one group: "We split 10 documents. Each document gives 20 chunks."
    if (left.length === 1 && !p.inQ.length && !/\b(?:left|remain\w*|not|more|still)\b/i.test(p.q)) { const e = expand(left[0], p); if (e && e.why.length) return result(p, e.n, [`${e.why.join('. ')}.`]); } return undefined;
  };

  /* ---------- a story: who has how many, what comes, what goes ---------- */
  const SPLIT = new RegExp(`,\\s*(?:(?:and|but|then|so)\\s+)*|\\s+(?:and then|then|but|while)\\s+|\\s+and\\s+(?=(?:(?:then|also|later|still|now|only)\\s+)?(?:\\d|an? (?:\\w+ ){1,2}(?:for|at) \\d|(?:[\\w'’]+\\s+){0,3}?(?:${FORMS})\\b))`, 'i');
  const clauses = s => s.replace(/[.!?;]+$/, '').split(SPLIT).map(x => (x || '').trim()).filter(Boolean);
  const NOW = /\bnow\b|\bafter (?:that|this|they|he|she|it|the)\b|\bin the end\b|\bat the end\b|\bends? up\b|\bthere will be\b/i; const BEFORE = /\b(?:yesterday|last (?:week|month|night|year)|the day before)\b/i; const FIRST = /\b(?:at (?:first|the (?:beginning|start))|in the beginning|originally|initially|to (?:begin|start) with|before)\b/i;
  const verbOf = c => {
    const A = amounts(c); const inNoun = i => A.some(a => { const s = c.indexOf(a.noun, a.end); return a.noun && i >= s && i < s + a.noun.length; }); const l = [...c.matchAll(/[A-Za-z][\w'’-]*/g)].filter(m => VERBS[m[0].toLowerCase()] && !inNoun(m.index)).map(m => Object.assign({ w: m[0].toLowerCase(), i: m.index }, VERBS[m[0].toLowerCase()])); if (!l.length) { const m = /\b([a-z]+s|[a-z]+ed) (?:[\w ]+ )?away\b/i.exec(c); return m && A.length ? { base: m[1].toLowerCase(), kind: 'lose', passive: false, i: m.index, w: m[1], byAmount: A[0].i < m.index, wish: false, chain: [], first: Math.min(m.index, A[0].i) } : null; }
    const first = A[0]; const front = first ? l.filter(v => v.i < first.i) : l; const list = front.length ? front : l; let v = front.length ? list[list.length - 1] : list[0]; const k = l.indexOf(v); let passive = false;
    // "has 5 left", "are left": left is no verb here
    if (v.w === 'left' && l.some(x => x !== v && x.kind === 'have')) v = l.find(x => x.kind === 'have');
    if (!front.length && l[k + 1] && l[k + 1].w !== 'left' && v.kind === 'have') { passive = BE.test(v.w); v = l[k + 1]; } else if (front.length && k > 0 && BE.test(l[k - 1].w) && v.kind !== 'have') passive = true;
    const after = c.slice(v.i + v.w.length); let kind = v.kind; if (/^(?:get|fly|come|jump|walk|run|swim|go)$/.test(v.base) && !passive) { if (/^\s+(?:\w+ )?(?:off|out|away|home)\b/i.test(after) || (v.base === 'fly' && !/^\s+in\b/i.test(after))) kind = 'go'; else if (/^\s+(?:on|in|onto)\b/i.test(after) && !front.length) kind = 'come'; else if (/^(?:walk|run|swim)$/.test(v.base)) kind = 'do'; }
    return { base: v.base, kind, passive, i: v.i, w: v.w, byAmount: !front.length, wish: list.some(x => x.kind === 'want'), chain: list.map(x => x.base), first: l[0].i };
  };
  const story = (p, rest) => {
    if (p.old) return undefined; const H = new Map(); let main = '', who = '', verb = null, goal = null, open = 0; const hold = k => { if (!H.has(k)) H.set(k, { start: null, ev: [], final: null, some: 0 }); main = main || k; return H.get(k); };
    const now = h => (h.start === null && !h.ev.length ? null : (h.start || 0) + h.ev.reduce((n, e) => n + e.n, 0)); const asked = nameOf((/\b(?:do|does|did|will|would|can|has|have) ((?:the |his |her |my )?[A-Za-z]+)\b/i.exec(p.q) || [])[1] || '');
    const keyOf = np => { const x = np.replace(/^(?:(?:and|but|then|so|also|finally|later|afterwards?|next|first|now|today|still|if|when|yesterday|tomorrow|in the (?:morning|afternoon|evening)|on \w+day|at the \w+ \w+|for \w+)\b[\s,]*)+/i, '').replace(/\s+(?:then|also|still|now|later|just|only|already|will|would|has|have|had|did)\b/gi, '').trim(); const l = x.toLowerCase(); if (!l) return ''; if (/^(?:he|she|it|they|both)$/.test(l)) return l === 'they' || l === 'both' ? (H.size > 1 ? '*' : who || main) : who || main; if (/^(?:i|we|you)$/.test(l)) return l === 'we' && H.size > 1 ? '*' : 'i'; if (/^there$/.test(l)) return H.size === 1 ? main : '@'; return nameOf(x); };
    const steps = []; const gone = /\b(?:left|remain\w*|missing)\b/i.test(p.q);
    for (const s of p.lines) {
      const isNow = NOW.test(s), past = BEFORE.test(s) && H.size > 0 && p.today;
      for (const c of clauses(s)) {
        const A = amounts(c); const own = verbOf(c); const v = own || verb; if (!own && A.length && !new RegExp(`^(?:(?:and|then|also|another|about|only|just|on \\w+day|in \\w+|today|now|later|an? (?:\\w+ ){1,2}(?:for|at)|for)\\s*)*$`, 'i').test(c.slice(0, A[0].i))) return null; if (own) { const k = own.byAmount ? '' : keyOf(c.slice(0, own.first)); if (k) who = k; else if (own.byAmount) who = who || main; verb = own; } else if (A.length && !verb) return null;
        const few = /\b(?:some|a few|several|a number of)\b/i.test(c); const share = new RegExp(`\\b${SHARE}(?: of (?:them|it|these|those|this|that|his|her|the|their|my)\\b|(?=[.,;]|$))`, 'i').exec(c);
        if (!A.length && !few && !(share && v)) { const an = v && own && !v.byAmount && new RegExp(`\\b(?:a|an|another) (?:\\w+ )?${esc(head(p.target || '-'))}\\b`, 'i').exec(c); if (an && v.kind !== 'have') A.push({ n: 1, noun: p.target, of: '', more: /another/i.test(an[0]), rest: c.slice(an.index + an[0].length), i: an.index, end: an.index + an[0].length }); else if (own && /^(?:gain|lose|give|take)$/.test(v.kind) && !p.money && new RegExp(`\\b${esc(head(p.target))}`, 'i').test(c.slice(own.i))) { hold(H.has(who) ? who : main || who).some = 1; continue; } else continue; }
        let k = who; const known = H.has(k); const passive = v.passive, base = v.base; let kind = v.kind; const target = () => (known ? k : main || k);
        // money: what is bought costs money, what is sold brings some
        const sign = () => { if (p.money) return v.chain.some(x => /^(?:buy|order|pay|spend|lose|give|donate|cost|lend)$/.test(x)) ? -1 : /^(?:earn|get|receive|find|win|save|make|collect|sell|gain|borrow)$/.test(base) ? 1 : 0; return 0; };
        if (few && !A.length) { if (kind === 'have') { hold(k).unknown = true; } else hold(target()).some = 1; continue; }
        const put = (n, why) => {
          open--; const w = why || ''; const add = (key, x) => { const h = hold(key); h.ev.push({ n: x, base, why: w }); return true; };
          if (v.wish && (!p.money || /^(?:want|need)$/.test(base))) { goal = n; return true; } if (past) { p.trap = n; return true; }
          if (p.money) { if (kind === 'have') { if (main && k !== main && /^(?:rent|bills?|fees?|tax(?:es)?|insurance|costs?|expenses?|price|invoice|ticket|lunch|dinner)$/.test(k)) return add(main, -n); const h = hold(k); if (h.start === null && !h.ev.length) h.start = n; else if (isNow || /\bleft\b/i.test(c)) h.final = n; else h.start += n; return true; } const x = sign(); return x ? add(target(), x * n) : false; }
          if (kind === 'cost') { const h = hold(k); if (h.start !== null) return false; h.start = n; h.why = w; return true; } if (kind === 'have' && v.byAmount && H.size && !p.sum) { p.subs.push({ n, what: c.slice(v.i + v.w.length).trim().toLowerCase() }); return true; } if (kind === 'have') { const h = hold(k); const left = /\bleft\b|\bremain\w*|\bstill\b|\bonly\b/i.test(c); if ((isNow || left) && (h.start !== null || h.ev.length || h.some || h.unknown)) h.final = n; else if (h.start === null) { h.start = n; h.why = w; } else if (h.ev.some(e => e.base !== 'have')) h.final = n; else h.ev.push({ n, base: 'have', why: w }); return true; }
          const to = /\bto (?:the |his |her |my |their |a |an )?([A-Za-z]+)(?: \w+)?\s*$/i.exec(c), io = new RegExp(`\\b${esc(v.w)} (him|her|them|me|us|it|(?:the |his |her |my )?[A-Za-z]+) (?=\\d|half|a |an |another )`, 'i').exec(c), from = /\b(?:from|out of|off) (?:the |his |her |my |their |a |an )?([A-Za-z]+)/i.exec(c); const pro = x => (/^(?:him|her|them|me|us|it)$/i.test(x) ? (H.has('i') && /^(?:me|us)$/i.test(x) ? 'i' : main) : nameOf(x));
          if (/^(?:deliver|arrive|come)$/.test(base) && /\border/i.test(p.text)) return /\b(?:missing|open|outstanding|still|left)\b/i.test(p.q) ? add(main || k, -n) : false;
          if (gone && main && kind === 'gain' && ((/^(?:make|build|bake|create)$/.test(base) && /\b(?:with|from|out of) \d/i.test(c)) || (!known && asked !== k && H.get(main).start !== null && !/\bmore\b/i.test(c) && /^(?:buy|catch|pick|collect|get|order)$/.test(base)))) return add(main, -n); if (kind === 'gain') { if (passive || known || !main) return add(known ? k : main || k, n); if (p.sum || asked === k) return add(k, n); if (main === '@' || /\bmore\b|\banother\b/i.test(c)) return add(main, n); return add(k, n); }
          if (kind === 'lose') return add(known || k === '*' ? k : main || k, -n);
          if (kind === 'give') {
            if (passive) return add(main || k, base === 'return' || !v.byAmount || (to && H.has(pro(to[1]))) ? n : -n); const get = io ? pro(io[1]) : to ? pro(to[1]) : ''; if (known) add(k, -n); else if (!get) return add(k === '*' ? k : main || k, -n);
            if (get && get !== k && (H.has(get) || (!known && get === main))) return add(get, n); if (!known) { return get && main && get !== main ? add(main, -n) : false; } return true; }
          if (kind === 'take') { if (passive) return add(main || k, -n); const src = from ? nameOf(from[1]) : ''; if (src || /\bof (?:them|these|those|the)\b|\baway\b/i.test(c)) { const y = src && H.has(src) ? src : main; if (y && y !== k) add(y, -n); else if (y === k) return add(k, src && src !== k && !H.has(src) ? n : -n); if (known) add(k, n); else if (asked === k) add(k, n); return true; } return known || !main ? add(k, n) : add(main, -n); }
          if (kind === 'come') return add(main || k, n); if (kind === 'go') return add(known && !v.byAmount ? k : main || k, -n); if (kind === 'do') return add(k, n); return false;
        };
        if (share && !A.some(a => !a.pct && a.i > share.index + share[0].length) && kind !== 'have') { const h = H.get(known ? k : main); const x = h && now(h); if (!h || x === null || x === undefined) return null; const f = shareOf(share[1]); const n = x * f; open += A.length; open -= A.length - 1; if (!put(n, `${cap(share[1].replace(/ MONEY/, ''))} of ${show(x)} is ${show(n)}`)) return null; continue; }
        open += A.length;
        for (let i = 0; i < A.length; i++) {
          const a = A[i], b = A[i + 1]; const each = /\b(?:each|apiece|every)\b/i.test(c); const cost = b && /^MONEY\b/.test(b.noun); if (a.pct) return null; let r = null;
          const twin = (x, y, np) => { const e = expand({ n: y.n, noun: np, of: '' }, p); if (!e) return null; const t = x.n * y.n; return { n: x.n * e.n, why: [`${show(x.n)} ${x.noun} × ${p.money ? pay(y.n, p.cur) : show(y.n)} = ${p.money ? pay(t, p.cur) : show(t)}`, ...e.why].join('. ') }; };
          if (b && !p.money && cost) { r = expand(a, p); open--; i++; }                                                    // "5 apples for 2 euros": the price does not matter
          else if (b && p.money && cost && !/^MONEY/.test(a.noun)) { r = each || /\bper\b/i.test(b.rest) ? twin(a, b, b.noun) : { n: b.n, why: [] }; open--; i++; }
          else if (b && /^(?:with|of|containing|holding|that (?:hold|contain|have)|holding)\s+\d/i.test(a.rest)) { r = twin(a, b, b.noun); open--; i++; }                 // "4 boxes with 6 eggs each"
          else if (b && each && (isPerson(head(a.noun)) || KINDS.animal.includes(head(a.noun))) && /^(?!to\b)/.test(a.rest)) { r = twin(a, b, b.noun); open--; i++; }    // "3 friends eat 2 slices each"
          else if (b && /^(?:each )?to (?:each of )?/i.test(a.rest) && each) { r = twin(b, a, a.noun); open--; i++; }                                                    // "3 apples to each of his 4 friends"
          else if (/^each from\b/i.test(a.rest)) { const m = a.rest.slice(9).split(/,| and /).filter(x => x.trim()).length; r = { n: a.n * m, why: `${m} × ${show(a.n)} = ${show(a.n * m)}` }; }
          else if (/\b(?:each|every|a|per) day\b/i.test(a.rest)) {
            const d = new RegExp(`\\bfrom (${WEEK.join('|')}) (?:to|through|until|till) (${WEEK.join('|')})\\b`, 'i').exec(p.text), l = b && /^(?:day|week)$/.test(head(b.noun)) ? b : null, n = d ? WEEK.indexOf(d[2].toLowerCase()) - WEEK.indexOf(d[1].toLowerCase()) + 1 : l ? l.n * (head(l.noun) === 'week' ? 7 : 1) : /\bfor a week\b/i.test(p.text) ? 7 : 0; if (n < 1) return null; if (l) { open--; i++; } const e = expand(a, p); if (!e) return null; r = { n: e.n * n, why: `${show(n)} days × ${show(e.n)} = ${show(e.n * n)}` }; }
          else if (each && !(a.noun && fits(a.noun, p) && H.size && /^(?:each|apiece)?$/.test(a.rest) === false)) return null;
          else { r = expand(a, p); if (!r) { const h = head(a.noun); if ((MINUTES[h] || /^(?:MONEY|km|kg|gram|meter|metre|mile)\b/i.test(a.noun) || (kind === 'have' && p.all.some(x => x !== a && x.noun && fits(x.noun, p)))) && !(p.group[h])) { open--; continue; } return null; } }
          if (!r) return null; if (!put(r.n, Array.isArray(r.why) ? r.why.join('. ') : r.why)) return null;
        }
      }
    }
    if (open || p.inQ.length || !H.size) return null; const qv = verbOf(p.q.replace(/^.*?\bhow (?:many|much)\b\s*(?:more )?/i, '').replace(new RegExp(`^${esc(p.target)}\\s*`, 'i'), '')); const event = qv && !/^(?:have|want)$/.test(qv.kind) && !/\b(?:left|now|not)\b|n['’]t\b/i.test(p.q) ? qv : qv && qv.kind === 'want' && goal === null ? qv : null;
    if (/^(?:we|they)$/.test(asked) && H.has('*')) p.sum = true; const h = H.get(H.has(asked) ? asked : /^(?:he|she|it|they|we|i|you|there|)$/.test(asked) || H.size === 1 ? main : asked); const line = (x, first) => { let t = x.start || 0; if (x.why) steps.push(`${x.why}.`); let begun = x.start !== null || first; for (const e of x.ev) { if (e.why) steps.push(`${e.why}.`); if (begun) steps.push(`${show(t)} ${e.n < 0 ? '-' : '+'} ${show(Math.abs(e.n))} = ${show(t + e.n)}.`); t += e.n; begun = true; } return t; };
    // "How many more does he need?"
    if (goal !== null) { if (!/\bmore\b|\bmissing\b|\bstill\b/i.test(p.q) || !h || now(h) === null) return null; const t = line(h); steps.push(`${show(goal)} - ${show(t)} = ${show(goal - t)}.`); return result(p, goal - t, steps); }
    if (/\bhow (?:many|much) (?:more|fewer|less)\b.*\bthan\b/i.test(p.q)) { const l = [...H.values()].map(now); if (l.length !== 2 || l.includes(null)) return null; const [a, b] = [Math.max(...l), Math.min(...l)]; return result(p, a - b, [`${show(a)} - ${show(b)} = ${show(a - b)}.`]); }
    if (p.sum && H.size > 1) { const l = [...H.entries()].filter(([k]) => k !== '*'); if (l.some(([, x]) => now(x) === null || x.some)) return null; const v = l.map(([, x]) => line(x)); let t = v.reduce((a, b) => a + b, 0); steps.push(`Together: ${v.map(show).join(' + ')} = ${show(t)}.`); const all = H.get('*'); if (all) { all.start = t; t = line(all); } return result(p, t, steps); }
    if (gone && H.size === 2 && /\b(?:context window|limit|quota|budget|maximum|capacity)\b/i.test(p.text)) { const [a, b] = [...H.values()].map(now); return a === null || b === null || b > a ? null : result(p, a - b, [`${show(a)} - ${show(b)} = ${show(a - b)}.`]); }
    if (!h || H.has('*')) return null; if (p.subs.length) { const words = p.q.toLowerCase().split(/\s+/).map(single); const same = x => x.what.split(/\s+/).map(single).some(y => y.length > 2 && !new RegExp(`^(?:${STOP})$`).test(y) && words.includes(y)); if (/\bnot\b|n['’]t\b/i.test(p.q) ? !p.subs.some(same) : p.subs.some(same)) return null; if (/\bnot\b|n['’]t\b/i.test(p.q)) p.subs = p.subs.filter(same); p.subs.forEach(x => h.ev.push({ n: -x.n, base: 'be', why: '' })); }
    if (p.trap !== undefined) return event || h.ev.length ? null : result(p, h.start, [`The ${show(h.start)} are the number of today. What happened before is already in it.`]);
    // the start is asked, or the change between two known numbers
    if (h.final !== null) { if (FIRST.test(p.q) || (h.start === null && h.unknown)) { if (h.start !== null || h.some || !h.ev.length) return null; const d = h.ev.reduce((n, e) => n + e.n, 0); return result(p, h.final - d, [`${show(h.final)} ${d < 0 ? '+' : '-'} ${show(Math.abs(d))} = ${show(h.final - d)}.`]); } if (!event || now(h) === null) return null; const t = line(h), d = Math.abs(h.final - t); steps.push(`Before: ${show(t)}, after: ${show(h.final)}.`, `${show(Math.max(h.final, t))} - ${show(Math.min(h.final, t))} = ${show(d)}.`); return result(p, d, steps); }
    if (h.some || h.unknown || FIRST.test(p.q)) return null; if (h.start === null && !event && h.ev.some(e => e.n < 0) && now(h) <= 0) return null;
    // "How many pages did she read?": all of these events; "How much does he pay?": all that costs money
    if (event) { const same = e => (p.money ? (/^(?:pay|spend|cost|buy|need)$/.test(event.base) ? e.n < 0 : e.n > 0) : e.base === event.base || (event.base === 'collect' && e.n > 0) || event.kind === 'want'); const l = [...H.values()].flatMap(x => x.ev).filter(same); if (!l.length && h && h.why && !h.ev.length && !p.money) return result(p, h.start, [`${h.why}.`]); if (!l.length || (l.length < 2 && !l[0].why)) return null; let t = 0; for (const e of l) { if (e.why) steps.push(`${e.why}.`); const n = Math.abs(e.n); if (t) steps.push(`${show(t)} + ${show(n)} = ${show(t + n)}.`); t += n; } return result(p, t, steps); }
    if (now(h) === null || (!h.ev.length && !h.why) || (gone && h.start !== null && now(h) > h.start && !h.ev.some(e => e.n < 0))) return null; return result(p, line(h), steps);
  };

  // 40 dollars per month, asked for a year
  const TURN = { 'month year': 12, 'quarter year': 4, 'week year': 52, 'day week': 7, 'day year': 365, 'minute hour': 60, 'second minute': 60 };
  const perTime = raw => {
    const all = [...String(raw).matchAll(/,? \b(?:per|a|each|every|in one|in a|for a|for one) (second|minute|hour|day|week|month|quarter|year)\b/gi)].map(m => [m[0], m[1].toLowerCase()]); if (all.length !== 2 || all[0][1] === all[1][1] || !/\bhow (?:much|many)\b[^?]*$/i.test(String(raw).slice(0, String(raw).lastIndexOf(all[1][0])))) return undefined;
    const f = TURN[`${all[0][1]} ${all[1][1]}`], bare = all.reduce((t, [x]) => t.replace(x, ''), String(raw)), one = [...bare.matchAll(/([€$£₹])? ?(\d[\d,]*(?:\.\d+)?) ?([a-zA-Z]+)?/g)]; const r = f && (wordProblem(bare) || (one.length === 1 ? { value: +one[0][2].replace(/,/g, ''), unit: one[0][3] || '', text: one[0][1] ? `${one[0][1]}${one[0][2]}` : `${one[0][2]} ${one[0][3] || ''}`.trim(), steps: [] } : null)); if (!r) return null; const v = r.value * f, unit = s => s.replace(/^[^\d]*[\d.,]+\s*/, '');
    const text = /^[€$£₹]/.test(r.text) ? `${r.text[0]}${show(v)}` : `${show(v)} ${unit(r.text)}`; return { value: +v.toFixed(6), unit: r.unit, text, steps: [...r.steps, `${/^h/.test(all[1][1]) ? 'An' : 'A'} ${all[1][1]} has ${f} ${all[0][1]}s: ${f} × ${show(r.value)} = ${show(v)}.`] };
  };
  // "I buy 3 apples and pay with 10 euros. How much change do I get?"
  const changeOf = raw => {
    const s = String(raw), paid = new RegExp(`\\bpa(?:y|ys|id) with (?:an? )?((?:[€$£₹] ?)?[\\d.,]+)[- ]?(?:euros?|dollars?|pounds?|rupees?|EUR|USD)?(?: (?:note|bill))?`, 'i').exec(s); if (!paid || !/\bhow much (?:change|money)\b[^?]*\b(?:back|get|gets|receive|receives|change|left)\b/i.test(s)) return undefined;
    const buys = /\b(?:buy|buys|bought|take|takes|order|orders)\s+(\d+|two|three|four|five|six|seven|eight|nine|ten|an?|one)\s+([a-z]+)\b/i.exec(s), before = s.split(/(?<=[.!?])\s+/).filter(x => !x.includes(paid[0]) && !/\bhow much\b/i.test(x) && !(buys && x.includes(buys[0]) && !/\bcosts?\b|\bfor\b/i.test(x))).join(' '); const r = buys && before && wordProblem(`${before} How much do ${buys[1]} ${buys[2]} cost?`); if (!r) return null;
    const p = Number(paid[1].replace(/[^\d.]/g, '')), v = p - r.value; if (!(v >= 0)) return null; const text = /^[€$£₹]/.test(r.text) ? `${r.text[0]}${show(v)}` : `${show(v)} ${r.text.replace(/^[\d.,]+\s*/, '')}`; return { value: +v.toFixed(6), unit: r.unit, text, steps: [...r.steps, `${show(p)} - ${show(r.value)} = ${show(v)}.`] };
  };
  F.wordProblem = raw => { const t = perTime(raw); if (t !== undefined) return t; const c = changeOf(raw); return c !== undefined ? c : wordProblem(raw); };
  const wordProblem = raw => {
    const p = prepare(raw); if (!p) return null; let r; for (const rule of [allBut, outOf, ages, compared, parts, others, unitPrice, shared, proportion, rate]) if ((r = rule(p)) !== undefined) return r;
    const rest = readGroups(p); if ((r = bundles(p, rest)) !== undefined) return r; p.lines = rest.split(/(?<=[.!?;])\s+/).map(x => x.trim()).filter(x => /[a-z\d]/i.test(x)); p.today = /\b(?:have|has|am|is|are)\b[^.]*\b(?:today|now|currently)\b/i.test(p.S[0] || ''); p.subs = []; r = story(p, rest); return r === undefined ? null : r;
  };
  F.solveWords = (text, long) => { const r = F.wordProblem(text); if (!r) return ''; return long && r.steps.length ? `${r.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nThe answer is **${r.text}**.` : `**${r.text}.** ${r.steps.join(' ')}`.trim(); };

  // in the form of worked examples: "… 5 + 6 = 11. The answer is 11 tennis balls."
  F.solveLike = (q, answers) => { const odd = F.oddSum(q); if (odd) return odd; const r = F.wordProblem(q); if (!r) return ''; const short = (answers || []).length && answers.every(a => String(a).split(/\s+/).length < 4); return short ? r.text.replace(/^([\d.,]+) .*$/, (x, n) => (answers.every(a => /^\W*[\d.,]+\W*$/.test(a)) ? n : x)) : `${r.steps.join(' ')} The answer is ${r.text}.`; };
  // after the riddles of fakellm-logic.js, before the questions about a text
  const puzzle = F.puzzle; const ONLY = /\b(?:only|just)\b[^.?\n]{0,30}\b(?:number|value|result|final answer)\b|\b(?:number|result|final answer) only\b|\bnothing else\b/i;
  F.puzzle = (raw, ...more) => { const a = puzzle && puzzle(raw, ...more); if (a) return a; const odd = F.oddSum(raw); if (odd) return odd; if (ONLY.test(raw)) { const r = F.wordProblem(raw); return r ? String(r.value) : ''; } return F.solveWords(raw); };

  // the same for answers in JSON: a list of steps next to the equations of fakellm-schema.js, then the result, the unit and the way
  const equation = F.equation; const WAY = { '×': 'Multiply.', '/': 'Divide.', '+': 'Add.', '-': 'Subtract.' };
  F.equation = raw => { const e = equation && equation(raw); if (e) return e; const r = F.wordProblem(raw); return r ? { answer: r.text, value: r.value, steps: r.steps.flatMap(s => s.split(/(?<=\d|[a-z])\. /)).map(s => { const op = / ([×/+-]) /.exec(s); return [op ? WAY[op[1]] : s, op ? s.replace(/\.$/, '') : s]; }) } : e; };
  const fromSchema = F.fromSchema; if (fromSchema) F.fromSchema = (schema, prompt, ...more) => {
    const out = fromSchema(schema, prompt, ...more); const r = out && typeof out === 'object' && !Array.isArray(out) && F.wordProblem(prompt); if (!r) return out;
    for (const [k, v] of Object.entries(out)) { const key = k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase(); const num = typeof v === 'number'; if (/^(?:final |correct )?(?:answer|result|solution|value|number)$/.test(key)) out[k] = num ? r.value : r.text; else if (!num && !Array.isArray(v) && /^(?:reasoning|explanation|thoughts?|thinking|steps|calculation|way|rationale)$/.test(key)) out[k] = r.steps.join(' '); else if (key === 'unit') out[k] = r.unit; }
    return out;
  };

  /* ---------- "The odd numbers in this group add up to an even number: 15, 32, 5, 13, 82, 7, 1." ---------- */
  F.oddSum = text => {
    const re = /\b(odd|even) numbers in (?:this|the) (?:group|list|set)\b.*?\badds? up to an? (odd|even) number\s*:\s*((?:-?\d+\s*(?:,|and)?\s*)+)/i; const s = String(text || '').split('\n').filter(x => re.test(x)).pop(); if (!s) return '';
    const m = re.exec(s), odd = n => Math.abs(n % 2) === 1; const nums = m[3].match(/-?\d+/g).map(Number).filter(n => odd(n) === /odd/i.test(m[1])); const sum = nums.reduce((a, b) => a + b, 0);
    return `Adding all the ${m[1].toLowerCase()} numbers (${nums.join(', ')}) gives ${sum}. ${sum} is ${odd(sum) ? 'odd' : 'even'}, so the answer is ${odd(sum) === /odd/i.test(m[2]) ? 'True' : 'False'}.`;
  };
})();
