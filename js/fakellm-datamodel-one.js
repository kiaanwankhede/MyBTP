/* Everyday questions about one thing, said in the words of the query writer (js/fakellm-datamodel-ask.js):
   "When is The Night Train due?" asks for a date, "Who teaches Biology?" for the teacher, "What did Omar Haddad borrow last?"
   for the latest loan and "How much does room 101 cost?" for a price.
   F.dm.plainer(model, question) gives { q, fields, plus, conds, by, limit, subject, notes }, or null when the question needs no help. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.dm || !FakeLLM.dm.kit) return;
  const F = FakeLLM;
  const { words, one, upper, people, nameOf } = F.dm, { datesOf, kids, kidFor, reach, statusOf, codedAs, day, PERSONS, VERB } = F.dm.kit;
  const single = x => one(words(x.e)), col = (x, f) => `{${x.e}.${upper(f.n)}}`, entity = (model, e) => model.find(x => x.e === e), field = (x, n) => x && x.f.find(f => f.n === n);
  const esc = v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), quoted = v => `'${v.replace(/'/g, "''")}'`, show = (x, names) => names.map(n => field(x, n)).filter(Boolean).map(f => ({ x, f }));
  const now = f => `CURRENT_${/^Timestamp/.test(f.t || '') ? 'TIMESTAMP' : 'DATE'}`;
  // a person: one or two words with a capital letter. The last names are those of the sample data
  const ONE = "[A-Z][\\w'’-]+(?: [A-Z][\\w'’-]+)?", PERSON = /^[A-Z][a-z]+ (?:Nair|Weber|Brandt|Haddad|Tanaka)$/, BIG = "[A-Z][\\w'&-]*(?: (?:(?:of|the|for|in|from|to|a|with) )*[A-Z\\d][\\w'&-]*)*";
  const PRICES = ['price', 'pricePerNight', 'pricePerMonth', 'unitPrice', 'cost', 'rentPerMonth', 'premium'], priceOf = x => PRICES.map(n => field(x, n)).find(Boolean);
  // the rows above or below the average of one number: a word names the field, otherwise it is the salary or the price
  const beyond = (x, up, word, size) => {
    if (!x) return null; const w = String(word || '').toLowerCase(), nums = x.f.filter(f => /^(?:Decimal|Integer|Double|Int\d+)/.test(f.t || '')); const f = w ? nums.find(y => words(y.n) === w) || nums.find(y => ` ${words(y.n)} `.includes(` ${w} `)) || (/^(?:price|cost)$/.test(w) ? priceOf(x) : null) : size ? ['squareMeters', 'seats', 'copies', 'credits', 'days'].map(n => field(x, n)).find(Boolean) : field(x, 'salary') || priceOf(x);
    return f ? { ...say(words(x.e)), subject: { x, many: true }, conds: [{ x, sql: `${col(x, f)} ${up ? '>' : '<'} (SELECT AVG(${upper(f.n)}) FROM ${upper(x.e)})` }], by: `${col(x, f)}${up ? ' DESC' : ''}`, notes: ['The inner query computes the average once, and every row is compared with it. `WHERE` alone cannot hold `AVG`.'] } : null; };
  const say = q => ({ q, fields: [], conds: [], notes: [] }), DO = '(?:does|do|did|is|are|was|were|will|has|have)';

  /* ---------- what the question names ---------- */
  // how well an entity fits: its own word, a name of its sample data, and the same for the entities that it points to
  const clues = (model, q) => {
    const low = ` ${q.toLowerCase().replace(/[?.!,"“”]/g, ' ').replace(/'s\b/g, ' ')} `, dict = F.dm.dictionary(model), P = people(model), person = /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(q.replace(/^\w+ /, ' '));
    const says = v => low.includes(` ${String(v).toLowerCase()} `) || low.includes(` ${String(v).toLowerCase()}s `), code = codedAs(model, q);
    const byWord = x => dict.some(([w, y]) => y.x === x && !y.f && !y.role && says(w)) || x.f.some(f => f.n === 'type' && f.list && f.list.some(says));
    const byName = x => (F.dm.samples[x.e] || []).some(says) || x.f.some(f => F.dm.known(x, f).some(says)) || !!(code && code.x === x), here = x => byWord(x) || byName(x) || (x === P && person);
    const linked = x => [...reach(model, x)].filter(([e, way]) => way.length && here(entity(model, e))).reduce((n, [, way]) => n + (way.length > 1 ? 1 : 2), 0);
    return { dict, P, person, byWord, byName, here, score: x => (byWord(x) ? 4 : 0) + (byName(x) ? 3 : 0) + (x === P && person ? 1 : 0) + linked(x) };
  };
  const best = (model, c, test) => model.filter(test).map(x => ({ x, s: c.score(x) })).filter(o => o.s > 0).sort((a, b) => b.s - a.s).map(o => o.x)[0];
  const nounOf = (c, w) => { const h = c.dict.find(([d, y]) => d === String(w).toLowerCase() && !y.f && !y.role); return h && h[1].x; };
  // the date that fits best (with `any` also another field): the first pattern that finds one wins
  const pick = (model, c, patterns, only, any) => {
    for (const re of patterns) { const l = model.filter(x => !only || only.test(x.e)).flatMap(x => x.f.filter(f => !f.kids && (any || day(f)) && re.test(f.n)).map(f => ({ x, f, s: c.score(x) }))).filter(o => o.s > 0).sort((a, b) => b.s - a.s); if (l.length) return l[0]; }
    return null;
  };
  // names of the sample data and texts in quotation marks step aside: no verb is looked for in "Move to the cloud"
  const hide = (model, s) => {
    const kept = [], keep = z => { kept.push(z); return `§${kept.length - 1}§`; }; s = s.replace(/["“][^"”]+["”]/g, keep);
    model.flatMap(x => [...(F.dm.samples[x.e] || []), ...x.f.flatMap(f => F.dm.known(x, f).map(String))]).filter(v => v.length > 2).sort((a, b) => b.length - a.length).forEach(v => { s = s.replace(new RegExp(`(?<![\\w§])${esc(v)}(?![\\w§])`, / /.test(v) ? 'i' : ''), keep); });
    return { s, back: t => t.replace(/§(\d+)§/g, (z, i) => kept[+i]) };
  };
  // a name that the sample data does not know: "the book "Clean Code"", so that nobody takes it for a person
  const label = (model, c, x, rest, passive) => {
    const thing = [x, ...x.f.filter(f => f.to).map(f => entity(model, f.to))].find(y => y && y !== c.P && /^(?:name|title)$/.test(nameOf(y) || '')), nouns = c.dict.filter(([, y]) => !y.f && !y.role).map(([w]) => w).join('|'); let n = 0;
    return rest.replace(new RegExp(BIG, 'g'), (v, at) => { n += 1; const before = rest.slice(0, at); return !thing || PERSON.test(v) || codedAs(model, v) || (!passive && n === 1) || /["“§]$/.test(before) || new RegExp(`\\b(?:${nouns}) $`, 'i').test(before) ? v : `${single(thing)} "${v}"`; });
  };
  const named = (x, v) => ({ x, sql: `${col(x, field(x, nameOf(x)))} ${/ /.test(v) ? '=' : 'LIKE'} ${/ /.test(v) ? quoted(v) : `'${v}%'`}` });

  /* ---------- when: [what is said, the names of the date in the order of their weight, the entity] ---------- */
  const WHEN = [
    [/\bdue(?: back)?\b|\b(?:has|have|must|needs?) (?:to )?(?:be )?(?:return(?:ed)?|giv(?:e|en) back|bring back|brought back|pay|paid|finish(?:ed)?)\b|\b(?:return|returns|bring back|brings back|give back|gives back)\b/i, [/^(?:due|deadline)/, /^end/]],
    [/\b(?:returned|given back|brought back|come back|came back)\b/i, [/^returned/, /^end/]],
    [/\bback\b/i, [/^(?:end|departure|due)/]],
    [/\b(?:borrow(?:ed)?|lent|lend|rent(?:ed)?|get|got|receive[d]?|given|assigned)\b/i, [/^(?:lent|given|start|received)/]],
    [/\b(?:join(?:s|ed)?|hired?|employed|start(?:ed)? (?:here|with us))\b/i, [/^(?:joined|hired|started)/]],
    [/\bborn\b/i, [/^dateOfBirth/]], [/\benroll?(?:s|ed)?\b/i, [/^enrolled/]], [/\basked\b/i, [/^asked/]], [/\bvalid\b/i, [/^validFrom/, /^start/]], [/\bhappen(?:s|ed)?\b/i, [/^happened/, /^(?:start|date)/]],
    [/\b(?:takes? place|took place|held)\b/i, [/^(?:start|date|arrival|departs)/]], [/\b(?:go|goes|going|went|travel(?:s|l?ed|l?ing)?)\b(?: to\b)?/i, [/^(?:start|depart)/]],
    [/\b(?:arrives?|arrived|arrivals?|check(?:s|ed)? in|lands?|landed|come|comes|came)\b/i, [/^arriv/, /^(?:start|moved|delivery|received)/]],
    [/(?<!\b(?:the|an?|on|of|his|her|their) |'s )\bleaves?\b(?! (?:of|requests?)\b)|\b(?:left|check(?:s|ed)? out|departs?|departed|departures?|takes? off|took off|fl(?:y|ies|ew)|move[sd]? out)\b/i, [/^depart/, /^end/]],
    [/\b(?:starts?|started|begins?|began)\b/i, [/^(?:start|arrival|departs|validFrom)/]],
    [/\b(?:ends?|ended|finish(?:es|ed)?|expires?|expired|runs? out|over|stops?)\b/i, [/^(?:end|validTo|openUntil)/, /^(?:departure|arrives|close|due)/]],
    [/\bcloses?\b/i, [/^close/, /^(?:end|openUntil|due)/]], [/\bopen(?:s|ed)?\b/i, [/^opened/]],
    [/\b(?:bought|buy|purchased?)\b/i, [/^bought/, /^ordered/]], [/\b(?:ordered|placed?)\b|\borders?\b(?! (?:#|no\b|number\b)? ?\d)/i, [/^ordered/]], [/\bdeliver(?:y|ed|s)?\b/i, [/^(?:delivery|delivered|received)/]],
    [/\b(?:paid|pays?)\b/i, [/^paid/, /^(?:date|bookedAt)$/], /^(?:Payments|Payouts|Transactions|Invoices)$/], [/\binstall(?:ed)?\b/i, [/^installed/]], [/\bbuilt\b/i, [/^built/]],
    [/\b(?:repair(?:ed|s)?|serviced|maintained|fixed)\b/i, [/^(?:date|startedOn|doneOn)$/], /^Repairs$/],
    [/\b(?:talk(?:ed)?|call(?:ed)?|met|meet|spoken?|speak|contact(?:ed)?|written|write)(?: (?:to|with))?\b/i, [/^date$/], /^Activities$/],
    [/\bpublish(?:ed)?\b/i, [/^published/]], [/\bmove[sd]?\b(?: in\b)?/i, [/^moved/, /^start/]], [/\bmeasured\b/i, [/^measured/]], [/\bappl(?:y|ied)\b/i, [/^applied/]], [/\binterview(?:ed)?\b/i, [/^(?:startsAt|date)$/], /^Interviews$/],
    [/\b(?:here|treated|sees?|seen|visit(?:ed)?)\b/i, [/^(?:startsAt|arrival|date)$/], /^(?:Appointments|Bookings|Activities)$/], [/\bbook(?:ed)?\b/i, [/^booked/, /^(?:arrival|startsAt)/]],
  ];
  // verbs without a date in the model: CAP fills createdAt, a plain table needs the column first
  const LOGGED = [[/\b(?:created|opened|open|raised|reported|submitted|submit|requested|request|applied|apply|registered|register|sent|written|added|made)\b/i, 'CREATED_AT'], [/\b(?:closed|solved|approved|rejected|cancelled|changed)\b/i, '']];
  const LAST = /\b(?:for the )?last(?: time)?\b|\bmost recently\b|\brecently\b/i, PERIOD = /\blast (?:nights?|days?|weeks?|months?|quarters?|years?|weekend|\d|(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
  // every place where a verb of the list stands, the last one first
  const verbsIn = (list, s) => list.flatMap(([re, ...more], row) => [...s.matchAll(new RegExp(re.source, 'gi'))].map(h => ({ said: h[0], at: h.index, end: h.index + h[0].length, row, more }))).sort((a, b) => b.end - a.end || a.row - b.row);
  const without = (s, v) => {
    const front = s.slice(0, v.at), tail = s.slice(v.end), noun = /^(?:deliver|arrival|departure|start|end|return|order)/i.test(v.said) && /\bthe $/i.test(front) && /^ (?:date |time |day )?(?:of|for|from) /i.exec(tail);
    // "return the book back", "bring the Golf back": the second half of the verb goes too
    return (noun ? front.replace(/\bthe $/i, '') + tail.slice(noun[0].length) : `${front}, ${tail}`).replace(/\b(?:have|has|had|be|been|back|we|us|again)\b/gi, ' ').replace(/ {2,}/g, ' ').replace(/ (?=,)|^[\s,]+|[\s,]+$/g, '').replace(/(?:^|, ?)(?:the|our) (?:company|firm|team|club|gym|library|school|bank)$/i, '');
  };
  const when = (model, c, m) => {
    const passive = /^(?:is|are|was|were|has|have)$/i.test(m[1]), h = hide(model, m[2]), last = LAST.test(h.s) && !PERIOD.test(h.s); let rest = h.s; if (last) rest = rest.replace(LAST, ' ').replace(/ {2,}/g, ' ').trim();
    if (/^(?:did|was|were|has|have)$/i.test(m[1])) rest = rest.replace(/(?<!to )\b(?:return|bring back|give back)\b/i, 'returned'); const found = verbsIn(WHEN, rest);
    // "the next flight to Dublin": the planner knows what comes next
    if (/\b(?:next|upcoming)\b/i.test(rest)) return found.length ? say(h.back(without(rest, found[0]))) : null;
    for (const v of found) {
      const o = pick(model, c, ...v.more); if (!o) continue; const C = col(o.x, o.f);
      return { q: h.back(label(model, c, o.x, without(rest, v), passive)) || words(o.x.e), fields: [o], subject: { x: o.x, many: true }, by: `${C} DESC`, limit: last ? 1 : 0, notes: [], conds: [...(last ? [{ x: o.x, sql: `${C} <= ${now(o.f)}` }] : []), ...(o.x.e === 'Movements' && /arriv|c[oa]me|deliver|receiv/i.test(v.said) ? [{ x: o.x, sql: "{Movements.TYPE} = 'in'" }] : [])] };
    }
    // "When is First aid?": the sessions hold the date
    const y = passive && model.find(x => x !== c.P && c.byName(x) && !datesOf(x).length), k = y && kids(model, y).find(x => datesOf(x).some(f => /^(?:start|date|arrival|departs)/.test(f.n))); if (k && !found.length) return { ...say(m[2]), subject: { x: k, many: true }, by: `${col(k, datesOf(k)[0])} DESC` };
    const v = verbsIn(LOGGED, rest).filter(z => !/^ (?:#|no\b|number\b)? ?\d|^ of\b/.test(rest.slice(z.end)))[0]; if (!v) return null;
    const x = best(model, c, z => (z.log || c.byWord(z)) && !(z === c.P && !c.byWord(z))); if (!x) return null; const n = LOGGED[v.row][1] || `${v.said.toUpperCase()}_ON`;
    return { ...say(h.back(without(rest, v))), fields: [{ x, f: { n: F.camel(n.toLowerCase().replace(/_/g, ' ')), t: /_AT$/.test(n) ? 'Timestamp' : 'Date' } }], subject: { x, many: true }, add: { x, names: [n] } };
  };

  /* ---------- who: the role behind the verb ---------- */
  const WHO = [
    [/^who (?:teaches|is teaching|gives|holds|leads|runs)\b/i, /^(?:teacher|trainer|instructor|speaker)$/], [/^(?:who|which doctor) (?:treats|is treating|treated|examines|examined|sees)\b/i, /^doctor$/],
    [/^who (?:interviews|interviewed|is interviewing)\b/i, /^interviewer$/], [/^who (?:sent|sends|issued|wrote|delivers|delivered|supplies|supplied|sells)(?: us| to us)?\b/i, /^supplier$/],
    [/^who (?:opened|created|raised|reported|submitted|requested|filed|sent|wrote|made)\b/i, /^(?:requester|employee|author|customer)$/], [/^who (?:works? on|is working on|handles|is handling|solves|solved|is solving|looks after|takes care of|is responsible for)\b/i, /^(?:agent|assignee|owner)$/],
    [/^who (?:approves|approved|has to approve|must approve|decides(?: on| about)?|decided(?: on| about)?|rejected|signed)\b/i, /^approver$/],
  ];
  // the field that names somebody or something: an association (agent, supplier) or a text (trainer, interviewer)
  const linkOf = (model, c, re, only) => model.filter(x => !only || only(x)).flatMap(x => x.f.filter(f => (f.to || /^String/.test(f.t || '')) && !f.kids && !f.list && re.test(f.n)).map(f => ({ x, f, s: c.score(x) }))).filter(o => o.s > 0).sort((a, b) => b.s - a.s)[0] || null;
  const linkIs = (model, o, v) => { const y = o.f.to && entity(model, o.f.to), k = o.f.to ? `{${y.e}~${o.f.n}.${upper(nameOf(y))}}` : col(o.x, o.f); return { x: y || o.x, sql: `${k} ${/ /.test(v) ? `= ${quoted(v)}` : `LIKE '${v}%'`}` }; };
  const roleOf = (model, c, re, rest) => {
    const o = linkOf(model, c, re); if (!o) return null; const y = o.f.to && entity(model, o.f.to), n = y && field(y, nameOf(y)); if (o.f.to && !n) return null;
    const only = new RegExp(`\\b(?:${single(o.x)}|${words(o.x.e).split(' ').pop().replace(/s$/, '')}|#) ?\\d+\\b`, 'i').test(rest) || (c.byName(o.x) && !/ of [A-Z]/.test(rest)), h = hide(model, rest.trim());
    return { ...say(h.back(label(model, c, o.x, h.s, true))), fields: [y ? { x: y, role: { x: o.x, f: o.f }, f: n } : { x: o.x, f: o.f }], subject: { x: !y || only ? o.x : y, many: true } };
  };

  /* ---------- leave ---------- */
  const AWAY = '(?:away|absent|sick|ill|off(?: work)?|out of (?:the )?office|on (?:(?:sick|annual|parental) )?(?:leave|vacation|holidays?))', leaves = model => model.find(x => x.e === 'LeaveRequests' && field(x, 'startDate'));

  /* ---------- what somebody did with it ---------- */
  // as the planner says it: "requests approved by Priya Nair"
  const DID = [[/^approve/, 'approved'], [/^reject/, 'rejected'], [/^(?:solve|fix)/, 'solved'], [/^handle/, 'handled'], [/^./, 'created']], done = v => DID.find(([re]) => re.test(v.toLowerCase()))[1];
  const ACT = 'approved?|reject(?:ed)?|solved?|fix(?:ed)?|handled?|open(?:ed)?|report(?:ed)?|created?|submit(?:ted)?|request(?:ed)?|write|wrote|written|send|sent|make|made';
  // yes or no by the status: "Did Priya Nair cancel?", "Has table 2 paid?"
  const STATES = [[/^cancel/, 'cancelled'], [/^deliver/, 'delivered'], [/^ship/, 'shipped'], [/^pa(?:y|id)/, 'paid'], [/^check(?:ed)? in/, 'checkedIn'], [/^check(?:ed)? out/, 'checkedOut'], [/^finish/, 'done']];
  const settled = (model, c, m) => {
    const we = /^(?:we|they|you|i)$/i.test(m[1]), v = STATES.find(([re]) => re.test(m[2].toLowerCase()))[1], other = m[3] && nounOf(c, m[3].replace(/ \d.*$/, '').split(' ')[0]); if (/\bbeen$/.test(m[1])) return null;
    const x = best(model, c, y => statusOf(y) && statusOf(y).list.includes(v)), pays = entity(model, 'Payments'), rent = /\brent\b/i.test(m[3] || '');
    if ((!x || rent) && v === 'paid' && pays) return say(`payments${we ? '' : ` of ${m[1]}`}${m[3] && !rent ? `, ${m[3]}` : ''} ${rent ? (/\bfor (.+)$/i.exec(m[3]) || ['', 'this month'])[1].replace(/^(?=[A-Z])/, 'in ') : ''}`.trim());
    if (!x || (other && other !== x && !reach(model, x).has(other.e))) return null;
    return { ...say(`${words(x.e)}${we ? '' : ` of ${m[1]}`}${m[3] ? `, ${m[3]}` : ''}`), conds: [{ x, sql: `${col(x, statusOf(x))} = '${v}'` }], subject: { x, many: true } };
  };
  // "Who drove the Golf last?": the newest rental, with the name of the person
  const firstOf = (model, c, verb, what, order) => {
    const k = c.P && kidFor(model, c.P, verb.toLowerCase(), true); if (!k) return null; const f = k.f.find(z => z.to === c.P.e), d = datesOf(k)[0];
    return { ...say(`the ${/first/i.test(order) ? 'oldest' : 'newest'} ${single(k)}${what ? ` of ${what}` : ''}`), fields: [{ x: c.P, role: { x: k, f }, f: field(c.P, nameOf(c.P)) }, ...(d ? [{ x: k, f: d }] : [])], subject: { x: k } };
  };
  const before = (model, c, what) => { const y = model.find(x => datesOf(x).some(f => /^returned/.test(f.n))) || entity(model, 'Rentals'); if (!y) return null; const f = datesOf(y).find(z => /^(?:lent|given|start)/.test(z.n)); return { ...say(`${words(y.e)} of ${label(model, c, y, what, true)}`), subject: { x: y, many: true }, by: `${col(y, f)} DESC`, notes: ['The newest row comes first, the row below it is the one before.'] }; };
  const texts = ['comment', 'text', 'notes', 'note', 'reply'];

  /* ---------- the rules: the first one that answers wins ---------- */
  const RULES = [
    // leave: from when to when, and yes or no for a day
    [new RegExp(`^when (?:is|was|are|were|will) (.+?) (?:be )?(?:next )?${AWAY}(?: next)?$`, 'i'), (model, c, m) => { const x = leaves(model); return x && { ...say(`leave requests of ${m[1]}`), fields: show(x, ['type', 'startDate', 'endDate', 'status']), by: '{LeaveRequests.START_DATE} DESC' }; }],
    [new RegExp(`^(?:is|are|was|will) (${ONE}) (?:be )?(?:(?:still|currently|also) )?(${AWAY})(?: (.+))?$`), (model, c, m) => c.P && leaves(model) && { ...say(`who is ${m[2]}${m[3] ? ` ${m[3]}` : ''}`), conds: [named(c.P, m[1])] }],
    [/^(?:is|are) (.+?) (?:(?:still|already|currently) )?(?:here|staying(?: (?:here|with us))?|in (?:the |our )?(?:house|hotel))(?: (?:today|now|right now))?$/i, (model, c, m) => { const x = entity(model, 'Bookings'); return field(x, 'departure') ? { ...say(`bookings of ${m[1]}`), subject: { x, many: true }, conds: [{ x, sql: '{Bookings.ARRIVAL} <= CURRENT_DATE' }, { x, sql: '{Bookings.DEPARTURE} > CURRENT_DATE' }, ...(statusOf(x) ? [{ x, sql: `${col(x, statusOf(x))} <> 'cancelled'` }] : [])] } : null; }],
    [/^how (?:long|many days) (?:is|are|will|was|were) (.+?) (?:be )?(?:away|on (?:leave|vacation|holiday)|absent|sick)$/i, (model, c, m) => { const x = leaves(model); return x && { ...say(`leave requests of ${m[1]}`), fields: show(x, ['days', 'startDate', 'endDate']), by: '{LeaveRequests.START_DATE} DESC' }; }],

    // when
    [/^(?:since )?when (is|are|was|were|does|do|did|will|has|have|must|should|can) (.+)$/i, when],
    [/^(?:until|till) when (is|are|does|do|was|were|has|have|will) (.+?)(?: (?:valid|open|running|booked|rented|away|here|run|stay|last))?$/i, (model, c, m) => when(model, c, ['', m[1], `${m[2]} end`])],
    // "departure of XY 101", "opening date of the account"
    [/^(?:(?:what|which|when) (?:is|was) )?(?:the )?(departure|arrival|start|opening|closing|purchase|hire|hiring|return|installation|delivery|order|birth|joining|expiry|publication|repair|payment)(?: (?:date|time|day|year))?(?: of| for) (.+)$/i, (model, c, m, q) => {
      const w = m[1].toLowerCase(), low = q.toLowerCase(), verb = { departure: 'depart', arrival: 'arrive', opening: 'opened', closing: 'close', purchase: 'bought', hire: 'hired', hiring: 'hired', return: 'returned', installation: 'installed', delivery: 'delivered', order: 'ordered', birth: 'born', joining: 'joined', expiry: 'expire', publication: 'published', repair: 'repaired', payment: 'paid', start: 'start' }[w];
      return c.dict.some(([d]) => d === w || low.includes(`${w} ${d}`) || (d.startsWith(`${w} `) && low.includes(d))) ? null : when(model, c, ['', 'does', `${m[2]} ${verb}`]); }],
    // "Which project ends first?"
    [/^(?:which|what) ([a-z]+(?: [a-z]+)?) ([a-z]+(?: (?:in|out|off))?) (first|last|next|earliest|latest)$/i, (model, c, m) => {
      const x = nounOf(c, m[1]), v = x && verbsIn(WHEN, m[2])[0], f = v && v.more[0].map(re => datesOf(x).find(z => re.test(z.n))).find(Boolean); if (!f) return null; const C = col(x, f), up = !/last|latest/i.test(m[3]);
      return { ...say(words(x.e)), subject: { x }, by: `${C} ${up ? 'ASC' : 'DESC'}`, limit: 1, conds: [{ x, sql: /next/i.test(m[3]) ? `${C} >= ${now(f)}` : `${C} IS NOT NULL` }] }; }],

    // who
    [/^who (?:sent|paid|transferred|gave) (?:any |some |the )?(?:money )?to (.+)$/i, (model, c, m) => { const x = entity(model, 'Transactions'); return field(x, 'partner') ? { ...say(`transactions of ${m[1]}`), fields: show(x, ['partner', 'amount', 'purpose']), conds: [{ x, sql: '{Transactions.AMOUNT} > 0' }], subject: { x, many: true } } : null; }],
    [/^(?:who|which doctor) .+$/i, (model, c, m, q) => {
      for (const [re, role] of WHO) { const h = re.exec(q), rest = h && q.slice(h[0].length).trim(); if (!h) continue; if (!rest || /^(?:the )?(?:most|least|fewest|more|less|which|what|how)\b/i.test(rest) || / (?:last|first|before)$/i.test(rest)) return null; const r = roleOf(model, c, role, rest); if (r) return r; } return null; }],
    [/^(?:from (?:whom|who|which supplier)|who) do we (?:buy|get|order|purchase) (.+?)(?: from)?$/i, (model, c, m) => roleOf(model, c, /^supplier$/, m[1])],
    [/^who (?:ordered|bought|requested) .+$/i, (model, c) => (c.P && c.P.e === 'Suppliers' ? { lost: 'who ordered' } : null)],
    // "the agent of ticket 3", "the destination of flight XY 101", "the doctor of Priya Nair", "the trainer of Yoga"
    [/^(?:(?:who|what|which(?: [a-z]+)?) (?:is|are|was|were) )?(?:the |our )?([a-z]+(?: [a-z]+)?) (?:of|for|on|in|at) (.+)$/i, (model, c, m) => {
      const n = F.camel(m[1].toLowerCase()), own = model.flatMap(x => x.f.filter(f => f.n === n && f.to).map(f => ({ x, f })))[0], person = own && own.f.to === (c.P || {}).e; if (!own) return null; const two = own.x.f.filter(f => f.to === own.f.to).length > 1;
      return own.x.e === own.f.to || (two && person && new RegExp(`^["“]?${ONE}["”]?$`).test(m[2])) || !(two || !person) ? null : roleOf(model, c, new RegExp(`^${n}$`), m[2]); }],
    [/^who (?:is|was) (?:the )?([a-z]+) (?:of|for|on|in|at) (.+)$/i, (model, c, m) => { const re = new RegExp(`^${m[1].toLowerCase()}$`); return model.some(x => x.f.some(f => re.test(f.n) && /^String/.test(f.t || '') && !f.list)) ? roleOf(model, c, re, m[2]) : null; }],
    // "the email of the manager of Omar Haddad": the manager is another employee
    [/^(?:(?:what|who) (?:is|are|was) )?(?:the )?([a-z-]+(?: [a-z]+)?) of (?:the )?([a-z]+) of (.+)$/i, (model, c, m) => {
      const o = linkOf(model, c, new RegExp(`^${m[2].toLowerCase()}$`), x => x.f.some(f => f.to)), y = o && o.f.to && entity(model, o.f.to), d = y && c.dict.find(([w, z]) => w === m[1].toLowerCase() && z.f), f = d && field(y, d[1].f.n); if (!f || !(o.x === y || o.x.f.filter(z => z.to === y.e).length > 1)) return null;
      return { ...say(m[3]), fields: [{ x: y, role: { x: o.x, f: o.f }, f }], subject: { x: o.x, many: true } }; }],
    // "the specialty of Omar Haddad": only doctors have one
    [new RegExp(`^(?:(?:[Ww]hat|[Ww]hich) (?:is|are) )?(?:[Tt]he )?([a-z]+(?: [a-z]+)?) of (?:Dr\\.? |Doctor )?(${ONE})$`), (model, c, m) => { const l = c.dict.filter(([w, z]) => w === m[1] && z.f && !z.role).map(([, z]) => z.x), x = l.find(z => PERSONS(z) && z !== c.P); return x && !l.includes(c.P) ? say(`${m[1]} of the ${single(x)} ${m[2]}`) : null; }],
    [/^who (?:manages|leads|heads|runs|is in charge of) (?:the )?(.+)$/i, (model, c, m) => c.P && field(c.P, 'manager') && say(`who is the manager of the ${m[1]}`)],
    [/^(who|is|are|will|does|do) (?:(.+?) )?(?:is |are )?(?:coming|comes?|going|goes|go) to (?:the )?(.+)$/i, (model, c, m) => (model.some(x => statusOf(x) && statusOf(x).list.includes('registered')) ? say(/^who/i.test(m[1]) ? `who is registered for ${m[3]}` : `is ${m[2] || ''} registered for ${m[3]}`) : null)],
    [new RegExp(`^who (?:had|used|drove|rented|borrowed|lived in|owned|read) (.+?) before(?: ${ONE})?$|^(?:who (?:is|was|are|were) )?(?:the )?(?:previous|former|last) (?:owner|user|driver|tenant|reader|borrower|holder)s? of (.+)$`), (model, c, m) => before(model, c, m[1] || m[2])],
    // who came first, who was the last one
    [/^who (?:joined|came|was hired)(?: us)? (last|first)$/i, (model, c, m) => (c.P && datesOf(c.P).some(f => /^(?:joined|hired|started)/.test(f.n)) ? say(`the ${/last/i.test(m[1]) ? 'newest' : 'oldest'} ${single(c.P)}`) : null)],
    [/^who has (?:worked|been) here (?:the )?longest$/i, (model, c) => { const f = c.P && datesOf(c.P).find(z => /^(?:joined|hired|started)/.test(z.n)); return f && { ...say(`the oldest ${single(c.P)}`), notes: [`The oldest \`${upper(f.n)}\` stands first.`] }; }],
    [/^who ([a-z]+) (first|last)(?: (?:for|to|on|in))? (.+)$/i, (model, c, m) => firstOf(model, c, m[1], m[3], m[2])],
    [/^who ([a-z]+)(?: (?:for|to|on|in))?(?: (.+?))? (first|last|most recently)$/i, (model, c, m) => firstOf(model, c, m[1], m[2], m[3])],
    [/^who (?:was the )?(first|last)(?: (?:one|person))?(?: (?:to|who|that))? ([a-z]+)(?: (?:for|to|on|in))? (.+)$/i, (model, c, m) => firstOf(model, c, m[2], m[3], m[1])],

    // what somebody did, and yes or no
    [new RegExp(`^(?:which|what|show(?: me)?|list)(?: the| all)* ([a-z]+(?: [a-z]+)?) (?:did|does|do|has|have|that|which) (${ONE}) (${ACT})$`), (model, c, m) => c.P && say(`${m[1]} ${done(m[3])} by ${m[2]}`)],
    [new RegExp(`^(?:which|what) ([a-z]+(?: [a-z]+)?) (?:does|do|did) (${ONE}) (?:teach|give|hold|lead|run|train|offer)$`), (model, c, m) => { const x = nounOf(c, m[1]), f = x && x.f.find(z => /^(?:teacher|trainer|instructor|speaker)$/.test(z.n)); return f && { ...say(m[1]), conds: [linkIs(model, { x, f }, m[2])], subject: { x, many: true } }; }],
    [new RegExp(`^(?:is|are|was) (${ONE}) (?:the|an?) ([a-z]+(?: [a-z]+)?) (?:of|for|on|in|at) (.+)$`), (model, c, m) => { const o = linkOf(model, c, new RegExp(`^${F.camel(m[2].toLowerCase())}$`)); return o && { ...say(m[3]), conds: [linkIs(model, o, m[1])], subject: { x: o.x, many: true } }; }],
    [new RegExp(`^(?:does|do|did) (${ONE}) report to (${ONE})$`), (model, c, m) => { const f = c.P && field(c.P, 'manager'); return f && f.to === c.P.e ? { ...say(words(c.P.e)), conds: [named(c.P, m[1]), linkIs(model, { x: c.P, f }, m[2])], subject: { x: c.P, many: true } } : null; }],
    [new RegExp(`^(?:did|has|does) (${ONE}) (?:already )?(${ACT}) (?:the )?(.+)$`), (model, c, m) => { const x = best(model, c, y => c.byWord(y) && y !== c.P); return c.P && x ? { ...say(`${m[3]} ${done(m[2])} by ${m[1]}`), subject: { x, many: true } } : null; }],
    [/^(?:did|has|have) (.+?) (?:(?:already|ever|yet) )?(cancel(?:l?ed)?|deliver(?:ed)?|ship(?:ped)?|pay|paid|check(?:ed)? (?:in|out)|finish(?:ed)?)(?: (?:(?:the|his|her|their|an?|our) )?(.+?))?(?: (?:yet|already))?$/i, settled],
    [/^(?:is|are|was|were) (.+?) (?:(?:already|still|now|currently) )?([a-z]+(?: [a-z]+)?)(?: (?:already|yet|now))?$/i, (model, c, m) => { const v = F.camel(m[2].toLowerCase()), x = model.filter(y => c.byName(y) && statusOf(y) && statusOf(y).list.includes(v)); return x.length === 1 && x[0] !== c.P ? { ...say(m[1]), conds: [{ x: x[0], sql: `${col(x[0], statusOf(x[0]))} = '${v}'` }], subject: { x: x[0], many: true } } : null; }],
    [/^(?:what|which [a-z]+) (?:did|has|have|was|were) (.+?) ([a-z]+) last$/i, (model, c, m) => { const k = c.P && (kidFor(model, c.P, m[2].toLowerCase(), true) || (/^(?:pay|paid|spen[dt]|transfer|receive)/i.test(m[2]) && entity(model, 'Transactions'))); return k ? say(`latest ${single(k)} of ${m[1]}`) : null; }],
    [/^(?:what|which courses?) (?:does|is|did) (.+?) (?:study|studying|learn|learning|taking|take|attend|attending)$/i, (model, c, m) => entity(model, 'Enrollments') && say(`courses of the student ${m[1]}`)],
    [/^what (?:does|is|did|are|do) (.+?) (?:work|working|worked) on$/i, (model, c, m) => { const x = model.find(y => /^(?:Tasks|Tickets)$/.test(y.e)); return x && say(`${words(x.e)} assigned to ${m[1]}`); }],
    [new RegExp(`^what (?:did|does|is|was|has) (${ONE}) (?:do|doing|done)(?: (.+))?$`), (model, c, m) => (entity(model, 'TimeEntries') ? say(`time entries of ${m[1]}${m[2] ? ` ${m[2]}` : ''}`) : c.P ? { lost: 'do' } : null)],
    [/^what (?:did|does|do|has|have) (?:the )?(.+?) (?:write|wrote|written|say|said|think|comment|reply)(?: (?:about|on|to|for))?(?: (.+))?$/i, (model, c, m) => {
      const x = model.find(y => /^(?:Comments|Feedback|Interviews|Answers)$/.test(y.e)), l = x && show(x, ['interviewer', 'name', ...texts]), who = c.P && x && x.f.find(f => f.to === c.P.e), by = who && new RegExp(`^${ONE}$`).test(m[1]) && PERSON.test(m[1]); if (!l || !l.length) return null;
      return { ...say(`${words(x.e)}${m[2] ? ` of ${m[2]}` : ''}`), fields: l, conds: by ? [linkIs(model, { x, f: who }, m[1])] : [], subject: { x, many: true } }; }],
    [/^what did (?:the )?(table .+?) (?:order|eat|have|drink)(?: (.+))?$/i, (model, c, m) => entity(model, 'OrderItems') && say(`order items of ${m[1]}${m[2] ? ` ${m[2]}` : ''}`)],
    [/^what (?:was|were|has been|have been|did we|have we|do we) (moved?|repaired?|fix(?:ed)?|lent|lend|rented|measured?|returned|published|paid|claimed)(?: (?:(?:on|for|at|in|from) )?(.+))?$/i, (model, c, m) => {
      const v = m[1].toLowerCase().replace(/^fix(?:ed)?$/, 'repaired'), re = VERB[v] && new RegExp(`\\b(?:${VERB[v]})`), k = re && model.find(x => re.test(single(x)) && datesOf(x).length); if (!k) return null; const last = /^last$/i.test(m[2] || '');
      return { ...say(last ? `latest ${single(k)}` : `${words(k.e)}${m[2] ? ` ${/^(?:yesterday|today|last|this|in|on)\b/i.test(m[2]) ? '' : 'of '}${m[2]}` : ''}`), subject: { x: k, many: !last } }; }],
    [/^what (?:is|was|does|did|do) (?:in|on|inside) (?:the |our )?(.+)$|^what does (?:the |our )?(.+?) (?:contain|include|consist of)$/i, (model, c, m) => { const v = m[1] || m[2], x = model.find(y => y.f.some(f => f.kids && /Items$/.test(f.kids)) && (c.byWord(y) || c.byName(y))); return x && /\d/.test(v) ? say(`${words(x.f.find(f => f.kids).kids).split(' ').pop()} of ${v}`) : null; }],
    [/^what (?:is|was|are|were) (.+?) about$/i, (model, c, m) => { const o = pick(model, c, [/^description$/, /^text$/, /^(?:reason|purpose|notes?)$/], null, true), h = hide(model, m[1]); return o && (c.byWord(o.x) || c.byName(o.x)) ? { ...say(h.back(label(model, c, o.x, h.s, true))), fields: [o], subject: { x: o.x, many: true } } : null; }],
    [/^(?:which|what) seats (?:are|were) (?:(?:already|still) )?(?:taken|booked|occupied|reserved)(?: (?:on|in|for|at) (.+))?$/i, (model, c, m) => { const x = model.find(y => field(y, 'seat')), st = x && statusOf(x); return x && { ...say(m[1] || words(x.e)), fields: show(x, ['seat']), subject: { x, many: true }, conds: st && st.list.includes('cancelled') ? [{ x, sql: `${col(x, st)} <> 'cancelled'` }] : [] }; }],
    [/^(?:which|what) ([a-z]+(?: [a-z]+)?) (?:must|should|does|do|has|have|needs?) (.+?) (?:(?:have|need|has) to )?(?:return|bring back|give back)(?: (.+))?$/i, (model, c, m) => { const x = c.P && model.find(y => datesOf(y).some(f => /^due/.test(f.n)) && y.f.some(f => f.to === c.P.e)), f = x && x.f.find(z => z.to && nounOf(c, m[1]) === entity(model, z.to)), y = f && entity(model, f.to); return y && field(y, nameOf(y)) ? { ...say(`${words(x.e)} of ${m[2]} that are due${m[3] ? ` ${m[3]}` : ''}`), fields: [{ x: y, f: field(y, nameOf(y)) }, ...datesOf(x).filter(z => /^due/.test(z.n)).map(z => ({ x, f: z }))], subject: { x, many: true } } : null; }],
    [/^(?:which|what) ([a-z]+(?: [a-z]+)?) (?:is|are|was|were) the (most expensive|cheapest|newest|latest|oldest|youngest|longest|shortest|biggest|largest|smallest|heaviest|lightest|tallest)$/i, (model, c, m) => nounOf(c, m[1]) && say(`the ${m[2]} ${m[1]}`)],

    // how long
    [/^how long (?:has|have|is|was) (.+?) (?:been )?(?:with us|here|a (?:member|customer)|employed|working (?:here|for us)|in the company)$/i, (model, c, m) => { const o = pick(model, c, [/^(?:joined|hired|started|opened)/]); return o && { ...say(m[1]), fields: [o], subject: { x: o.x, many: true }, plus: [{ x: o.x, sql: `DAYS_BETWEEN(${col(o.x, o.f)}, CURRENT_DATE) AS DAYS` }] }; }],
    [/^how long (?:has|have|is|was) (.+?) (?:been )?open$/i, (model, c, m) => { const x = model.find(y => c.byWord(y) && y.log); return x && !datesOf(x).some(f => /^(?:created|opened)/.test(f.n)) ? { ...say(m[1]), subject: { x, many: true }, add: { x, names: ['CREATED_AT'] }, only: true, plus: [{ x, sql: `DAYS_BETWEEN({${x.e}.CREATED_AT}, CURRENT_DATE) AS DAYS_OPEN` }] } : null; }],
    [/^how (?:many days|long|much time) (?:is|are|do we have|have we)? ?(?:left|remain(?:s|ing)?)(?: (?:for|until|till|on|in))?(?: the end of)? (?:the )?(.+)$/i, (model, c, m) => { const o = pick(model, c, [/^(?:end|due|deadline|openUntil|close)/]); return o && !/\bleave\b|\bvacation\b/i.test(m[1]) ? { ...say(m[1]), fields: [o], subject: { x: o.x, many: true }, plus: [{ x: o.x, sql: `DAYS_BETWEEN(CURRENT_DATE, ${col(o.x, o.f)}) AS DAYS_LEFT` }], notes: ['A number below 0 means: the date has passed.'] } : null; }],
    [/^(?:how many days|how long|how much) (?:is|are|has|have) (.+?) (?:been )?(?:overdue|late|past due|delayed)$/i, (model, c, m) => { const o = pick(model, c, [/^(?:due|deadline)/]); return o && { ...say(m[1]), fields: [o], subject: { x: o.x, many: true }, plus: [{ x: o.x, sql: `DAYS_BETWEEN(${col(o.x, o.f)}, CURRENT_DATE) AS DAYS_OVERDUE` }], notes: ['A number below 0 means: there is still time.'] }; }],
    [/^how long (?:must|should|does|do|did|has|have) (.+?) (?:to )?take (?:the |his |her |their )?(.+)$/i, (model, c, m) => { const x = entity(model, 'Prescriptions'); return x && field(x, 'days') ? { ...say(`${m[1]}, ${m[2]}`), fields: show(x, ['days', 'dosage']), subject: { x, many: true } } : null; }],
    [/^how long (?:does|do|is|are|was|were|will) (.+?)(?: (?:take|last|be|run|go on))?$/i, (model, c, m) => { const o = pick(model, c, [/^(?:days|months|minutes|duration)$/], null, true), h = hide(model, m[1]); return o && !o.f.list && (c.byName(o.x) || c.byWord(o.x)) ? { ...say(h.back(label(model, c, o.x, h.s, true))), fields: [o, ...(o.x.e === 'LeaveRequests' ? show(o.x, ['startDate', 'endDate']) : [])], subject: { x: o.x, many: true } } : null; }],
    // how old: a person has a birthday, a machine was installed, a ticket was opened
    [/^how old (?:is|are|was) (.+)$/i, (model, c, m) => {
      if (field(c.P, 'dateOfBirth') && c.person && !model.some(x => x !== c.P && c.byWord(x))) return say(`age of ${m[1]}`); const o = pick(model, c, [/^(?:bought|installed|built)/, /^year$/, /^(?:opened|created|published|invoiceDate|ordered)/], null, true); if (!o || (!c.byWord(o.x) && !c.byName(o.x))) return null; const C = col(o.x, o.f);
      return { ...say(m[1]), fields: [o], subject: { x: o.x, many: true }, plus: [{ x: o.x, sql: !day(o.f) ? `YEAR(CURRENT_DATE) - ${C} AS YEARS` : /^(?:bought|installed)/.test(o.f.n) ? `ROUND(DAYS_BETWEEN(${C}, CURRENT_DATE) / 365, 1) AS YEARS` : `DAYS_BETWEEN(${C}, CURRENT_DATE) AS DAYS` }] }; }],

    // money
    [/^how much (rent|premium|salary|deposit) (?:does|do|did|must|has) (.+?) (?:have to )?(?:pay|paid|get|earn|receive)$/i, (model, c, m) => { const o = model.flatMap(x => x.f.filter(f => new RegExp(`^${m[1]}`, 'i').test(f.n)).map(f => ({ x, f })))[0]; return o ? say(`${words(o.f.n)} of ${m[2]}`) : null; }],
    [/^(?:how much|what) (?:does|do|did|must|has) (.+?) (?:have to )?(?:pay|cost) (?:a|per|each|every) month$/i, (model, c, m) => { const o = pick(model, c, [/PerMonth$/, /^premium$/], null, true); return o && { ...say(m[1]), fields: [o], subject: { x: o.x, many: true } }; }],
    [new RegExp(`^(?:what|how much) ${DO} (.+?) (?:earn|earns|make|get paid)$`, 'i'), (model, c, m) => field(c.P, 'salary') && say(`salary of ${m[1]}`)],
    [new RegExp(`^(?:how much|what) ${DO} (.+?) cost$|^how much (?:is|are|was|were) (.+)$`, 'i'), (model, c, m) => {
      const v = (m[1] || m[2]).replace(/^(?:the|an?) /, ''); if (/\b(?:per|each|every|all|total|altogether|worth|left|rent)\b/i.test(v)) return null; const spent = entity(model, 'Expenses'), kind = spent && field(spent, 'type').list.find(z => new RegExp(`^${z}s?\\b`, 'i').test(v)); if (kind) return say(`total amount of the ${v.replace(new RegExp(`^${kind}\\b`, 'i'), `${kind}s`)}`);
      const x = best(model, c, y => priceOf(y) && (c.byName(y) || c.byWord(y))); if (!x) return null; const n = words(priceOf(x).n), many = c.dict.some(([w, y]) => y.x === x && y.many && !y.f && !y.role && new RegExp(`^${w}\\b`, 'i').test(v)); if (many && / (?:of|for|in|from) /.test(v)) return say(`total ${n} of the ${v}`);
      return many || (!c.byName(x) && !/\d/.test(v)) || model.some(y => /Items$/.test(y.e) && y.f.some(f => f.to === x.e) && c.byWord(x) && !/^(?:Products|Books|Dishes)$/.test(x.e)) ? null : say(`${/^(?:cost|premium)$/.test(n) ? n : 'price'} of ${v}`); }],
    [/^(?:(?:what (?:is|was)|show(?: me)?|give me|calculate) )?the (?:total|sum) of (.+)$/i, (model, c, m) => (/^(?:the |all |our )*[a-z]+s\b/.test(m[1]) ? null : say(`total amount of ${m[1]}`))],
    [/^how much (?:money )?(?:do|does) (?:we|i) (?:still )?(?:owe|have to pay)(?: to)? (.+)$/i, (model, c, m) => entity(model, 'Invoices') && say(`total amount of the unpaid invoices of ${m[1]}`)],
    [/^(?:how much|what) (?:did|does|has|have|do) (.+?) (?:spent|spend) (?:on|for) (?:the )?(.+)$/i, (model, c, m) => say(/^(?:we|they|you)$/i.test(m[1]) ? `total of ${m[2]}` : `total amount of the ${m[2]} of ${m[1]}`)],
    [/^(?:how much|what)(?: money)? (?:did|does|has|have|do) (.+?) (?:spent|spend)(?: (.+))?$/i, (model, c, m) => { const x = entity(model, 'Transactions'); return x && !/^(?:we|they|you)$/i.test(m[1]) ? { ...say(`total amount of the transactions of ${m[1]}${m[2] ? ` ${m[2]}` : ''}`), conds: [{ x, sql: '{Transactions.AMOUNT} < 0' }] } : null; }],
    [/^how many hours (?:did|do|does|have|has) (.+?) (?:spent|spend|worked?|need(?:ed)?)(?: (?:on|for|in) (?:the )?(.+))?$/i, (model, c, m) => (m[2] && /^(?:we|they|you)$/i.test(m[1]) ? say(`total hours of ${m[2]}`) : null)],
    [/^how (?:many|much) (.+?) (?:did|have|do) we (?:order(?:ed)?|buy|bought|purchased?|receive[d]?|get)(?: (.+))?$/i, (model, c, m) => { const x = model.find(y => field(y, 'material') && field(y, 'quantity')); return x && c.byName(x) ? say(`total quantity of ${m[1]}${m[2] ? ` ${m[2]}` : ''}`) : null; }],
    // "Who earns more than the average?", "products above the average price", "Who earns more than their manager?"
    [/^(?:show(?: me)? |list |find )?(who|(?:which |what |all |the )?([a-z]+(?: [a-z]+)?)) (?:(?:that|which|who) )?(?:(?:earns?|makes?|costs?|pays?) (more|less)|(?:(?:are|is) )?(?:(more|less) expensive|(cheaper|bigger|larger|smaller))) than (?:(?:the|an?) )?average(?: ([a-z]+(?: [a-z]+)?))?$/i, (model, c, m) => beyond(/^who$/i.test(m[1]) ? c.P : nounOf(c, m[2] || ''), /more|bigger|larger/i.test(m[3] || m[4] || m[5]), m[6], /bigger|larger|smaller/i.test(m[5] || ''))],
    [/^(?:show(?: me)? |list |find )?(?:which |what |all |the )?([a-z]+) (?:(?:that|which) )?(?:(?:are|is|lie|have|has|with) )?(?:(?:an? )?([a-z]+(?: [a-z]+)?) )?(?:(above|over|higher than|greater than|more than)|below|under|lower than|less than) (?:(?:the|an?) )?average(?: ([a-z]+(?: [a-z]+)?))?$/i, (model, c, m) => { const two = m[2] && nounOf(c, `${m[1]} ${m[2]}`); return beyond(two || nounOf(c, m[1]), !!m[3], m[4] || (two ? '' : m[2])); }],
    [/^(?:show(?: me)? |list |find )?(?:who|(?:which |all |the )?employees)(?: (?:that|who))? earns? (more|less) than (?:their|his or her|his|her|the) (?:own )?(?:manager|boss)$/i, (model, c, m) => {
      const x = model.find(y => field(y, 'salary') && y.f.some(f => f.n === 'manager' && f.to === y.e)); return x ? { ...say(words(x.e)), subject: { x, many: true }, conds: [{ x, sql: `{${x.e}.SALARY} ${/more/i.test(m[1]) ? '>' : '<'} (SELECT M.SALARY FROM ${upper(x.e)} AS M WHERE M.ID = {${x.e}.MANAGER_ID})` }], by: `{${x.e}.SALARY} DESC`, notes: ['The inner query reads the salary of the manager for each row. Without a manager it finds nothing, and the row is left out.'] } : null; }],
    // "Who earns more than Priya Nair?", "Which products are cheaper than the Desk lamp?"
    [/^(?:show(?: me)? |list )?(who|(?:which |all |the )?([a-z]+(?: [a-z]+)?)) (?:(?:that|which|who) )?(?:(?:earns?|makes?|costs?|pays?) (more|less)|(?:is|are) (?:(more|less) expensive|(cheaper|bigger|larger|smaller|older|younger|newer))) than (?:the )?(.+)$/i, (model, c, m) => {
      const x = /^who$/i.test(m[1]) ? c.P : nounOf(c, m[2] || ''), v = m[6]; if (!x || !/^["“]?[A-Z]/.test(v) || !/^(?:name|title)$/.test(nameOf(x) || '')) return null; const w = (m[3] || m[4] || m[5]).toLowerCase(), old = /older|younger|newer/.test(w), size = /bigger|larger|smaller/.test(w), f = old ? datesOf(x)[0] : size ? ['squareMeters', 'seats', 'copies', 'credits', 'days'].map(n => field(x, n)).find(Boolean) : field(x, 'salary') || priceOf(x); if (!f) return null;
      const up = /more|bigger|larger|younger|newer/.test(w), name = v.replace(/["“”]/g, ''); return { ...say(words(x.e)), subject: { x, many: true }, conds: [{ x, sql: `${col(x, f)} ${up ? '>' : '<'} (SELECT ${upper(f.n)} FROM ${upper(x.e)} WHERE ${upper(nameOf(x))} = ${quoted(name)})` }], by: `${col(x, f)}${up ? ' DESC' : ''}`, notes: [`The inner query reads the ${words(f.n)} of ${name}. It must give one row, otherwise the comparison fails.`] }; }],

    // how big, where, why, how good
    [/^how (?:big|large) (?:is|are|was) (.+)$/i, (model, c, m) => (model.some(x => field(x, 'squareMeters')) ? say(`square meters of ${m[1]}`) : null)],
    [new RegExp(`^where ${DO} (.+?) live$`, 'i'), (model, c, m) => (field(c.P, 'city') ? say(`city of ${m[1]}`) : entity(model, 'Apartments') && model.some(x => field(x, 'address')) ? say(`address of the apartment of ${m[1]}`) : { lost: 'live' })],
    [new RegExp(`^where ${DO} (.+?) (?:take place|taking place|held|happen)$`, 'i'), (model, c, m) => (model.some(x => field(x, 'location')) ? say(`location of ${m[1]}`) : null)],
    [new RegExp(`^(?:from )?where ${DO} (.+?) (?:start|leave|depart|take off|come)(?: from)?$`, 'i'), (model, c, m) => (model.some(x => (field(x, 'origin') || {}).to) ? roleOf(model, c, /^origin$/, m[1]) : null)],
    [new RegExp(`^where ${DO} (.+?) (?:going|go|goes|went|travel(?:l?ing|s|led)?|fl(?:y|ies|ying|ew)|heading|arrive|land)(?: to)?$`, 'i'), (model, c, m) => { const o = model.flatMap(x => x.f.filter(f => f.n === 'destination').map(f => ({ x, f })))[0]; return !o ? null : o.f.to ? roleOf(model, c, /^destination$/, m[1]) : say(`destination of ${m[1]}`); }],
    [/^where (?:is|are) (.+?) (?:stored|saved|kept)$/i, (model, c, m) => { const x = model.find(y => field(y, 'sourceUrl') && c.byName(y)); return x ? { ...say(m[1]), fields: show(x, ['sourceUrl']), subject: { x, many: true } } : null; }],
    [new RegExp(`^why ${DO} (.+?) (?:away|absent|on leave|sick|not here|travel(?:l?ing|s|led)?|go(?:ing|es)?)(?: to (.+))?$`, 'i'), (model, c, m) => { const o = pick(model, c, [/^(?:reason|purpose)$/], null, true); return o && { ...say(`${m[1]}${m[2] ? `, ${m[2]}` : ''}`), fields: [o], subject: { x: o.x, many: true }, by: datesOf(o.x)[0] ? `${col(o.x, datesOf(o.x)[0])} DESC` : '' }; }],
    [/^how (?:was|were|is) (.+?) rated$/i, (model, c, m) => (model.some(x => field(x, 'rating')) ? say(`rating of ${m[1]}`) : null)],
    [/^(?:(?:what|how high|how hot) (?:is|was) )?(?:the )?(?:(?:current|latest|last) )?(temperature|vibration|pressure) (?:of|in|at) (.+)$/i, (model, c, m) => { const x = entity(model, 'Sensors'); return x && entity(model, 'Readings') && field(x, 'type').list.includes(m[1].toLowerCase()) ? { ...say(`latest reading of ${m[2]}`), conds: [{ x, sql: `{Sensors.TYPE} = '${m[1].toLowerCase()}'` }] } : null; }],
  ];

  // small changes that fit into every question: another word for the same thing
  const lists = (model, v) => model.some(x => statusOf(x) && statusOf(x).list.includes(v));
  const WORDS = [
    [/\b(?:boss|supervisor|superior|line manager)\b/gi, 'manager', model => model.some(x => field(x, 'manager'))],
    [/\b(?:(?:(?:that|which|who) )?(?:is|are) )?(?:(?:still|currently) )?(?:waiting for|pending|awaiting) (?:an? |the |his |her |their )?approval\b/gi, 'submitted', model => lists(model, 'submitted')],
    [/\b(?:without|with no|have no|has no) (?:a )?receipts?\b/gi, 'without a receipt url', model => model.some(x => field(x, 'receiptUrl'))],
    [/^(?:how high|how large) (?:is|are|was|were) (?=the )/i, 'what is ', () => true],
    [/^what (?:has|have|needs?) to be (?:done|finished)\b|^what must (?:be done|we do|i do)\b|^what do (?:we|i) have to do\b/i, 'which tasks are due', model => !!field(entity(model, 'Tasks'), 'dueDate')],
    [/^how many ([a-z]+) (?:are|is) (?:still )?(?:left|remaining|to do)\b/i, 'how many open $1 are', (model, q) => { const x = nounOf(clues(model, q), (/^how many ([a-z]+)/i.exec(q) || [])[1]); return !!x && !!statusOf(x); }],
    [/\b(?:finished|completed)\b/gi, 'done', model => lists(model, 'done')],
    [/\b(?:(?:who|which) )?(?:has|have|needs?|must) (?:to )?be paid\b/gi, 'which invoices are due', model => !!field(entity(model, 'Invoices'), 'dueDate')],
    [/^how many (?:free |available )?(?:seats|places) (?:are (?:still )?(?:free|available|left|open)|(?:do we have |are there )?(?:left|free)) (?=(?:on|in|for|at) )/i, 'how many seats are left ', model => model.some(x => field(x, 'seats'))],
    [/^how full (?:is|are) (?=(?:the )?(?:(?:flight|session|lesson|event|training|class|course) )?["“]?(?:[A-Z]|\d))/, 'how many seats are left on ', model => model.some(x => field(x, 'seats'))],
    [/^how many (?:people|employees|colleagues) (?:answered|took part in|responded to|replied to) /i, 'how many responses of ', model => !!entity(model, 'Responses')],
    [/^(is|are) (.+?) (?:(?:still|currently) )?assigned$/i, '$1 $2 in use', model => !!entity(model, 'Assignments')],
    [/\b(?:the )?bill (?:of|for)\b/gi, 'the total amount of', model => !!entity(model, 'OrderItems')],
    [/^how far (did|does|has) (.+?) (?:drive|driven|go|gone)\b/i, 'how many km $1 $2 drive', model => model.some(x => field(x, 'endKm'))],
    [/^what does (?:dr\.? )?(.+?) speciali[sz]e in$/i, 'specialty of $1', model => model.some(x => field(x, 'specialty'))],
    [/\b(?:a |the |one )?tickets? (?:for|on|to) (?=.* costs?\b)/gi, 'flight ', model => !!entity(model, 'Flights')],
  ];
  F.dm.plainer = (model, question) => {
    let q = String(question).trim().replace(/[\s.?!]+$/, '').replace(/\s+/g, ' ').replace(/^(?:(?:and|so|but|ok|okay|well)[ ,]+)+/i, '').replace(/^(?:From|Who|What|Which|When|Since|Until|Where|Why|How|Is|Are|Was|Were|Will|Has|Have|Does|Do|Did|Show|List|The|For|In|On|At)\b/, w => w.toLowerCase());
    const q0 = q; WORDS.forEach(([re, to, fits]) => { if (new RegExp(re.source, 'i').test(q) && fits(model, q)) q = q.replace(re, to); }); const c = clues(model, q), nouns = many => c.dict.filter(([, y]) => !y.f && !y.role && !!y.many === many).map(([w]) => w).join('|');
    // "the last comment on ticket 1" is the latest one, "last week" stays
    q = q.replace(new RegExp(`\\b(?:the )?last (?=(?:${nouns(false)})\\b)`, 'gi'), 'the latest ').replace(new RegExp(`\\b(the latest (?:${nouns(false)})) on\\b`, 'i'), '$1 of');
    // "the status of the application": the list of that entity, also when it is called stage
    const st = new RegExp(`\\b(?:the )?(?:status|state) of (?:the |an? )?(${nouns(false)})\\b`, 'i').exec(q), own = st && nounOf(c, st[1]), f = own && statusOf(own), tail = st ? q.slice(st.index + st[0].length) : '';
    if (f && !/ (?:of|for) |\d|["“]| [A-Z]/.test(tail)) return say(words(own.e)); if (f && (f.n !== 'status' || model.filter(x => statusOf(x) && statusOf(x).n === 'status').length > 1)) return { ...say(`${st[1]}${tail}`), fields: [{ x: own, f }], subject: { x: own, many: true } };
    for (const [re, make] of RULES) { const m = re.exec(q), r = m && make(model, c, m, q); if (r) return r; }
    return q !== q0 ? say(q) : null;
  };
})();
