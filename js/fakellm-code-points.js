/* What a person says after a review of a program: "The first one", "Fix number 2", "Fix all of them", "Explain the second
   point", "Which one is the most important?", "Do I have to fix all of this?". The points come from js/fakellm-code-review.js
   and js/fakellm-code-expert.js. Here they are repaired one by one: with the wish that belongs to the point ("Add a
   timeout"), or with the one step of "Improve it" after which the point is gone. What needs a decision of the person is not
   changed, and the answer says so. */
(() => {
  const F = FakeLLM, X = F.programKit, V = F.reviewKit, R = F.programReview;
  const { esc, fence } = X, { tick, and } = F.codeKit;
  const textOf = m => String((m && m.content) || '');
  const isPy = p => p.lang === 'python';

  /* ---------- the points of the last review ---------- */
  // "**No time limit.** …" => "No time limit", "**It starts by itself** (line 4). …" => "It starts by itself"
  const nameOf = t => (/^\*\*(.+?)\*\*/.exec(t) || ['', ''])[1].replace(/ \([^()]*\)\.?$/, '').replace(/[.:]$/, '');
  const REVIEW = /\*\*(?:What I would change|(?:Not yet|For a first version, yes|Yes)\. \w+ things? would make it better)|^This can go wrong:|What could still come:|\*\*What only you can decide\*\*/m;
  const LINE = /^(?:\d+\.|-) (\*\*[^*\n]+\*\*.*)$/;
  const NOTHING = /^(?:.*\n+)?(?:\w+\. )?I found nothing that (?:has to be changed|I could change)/;
  // answers of this file, and the improved program: they speak about the points of the review above them
  const OURS = /^\*\*Point \d|^Points? \d+(?:[\d, and]* are| needs a decision| is done)|^The first one: the list begins|^Of what is left, number \d|^Not everything at once|^No, the program works without these changes|^I cannot do that alone|^All points of the list are done|^The list has only \d|^Here is (?:an improved version|the program, tidied up)|^The review above names no point/m;
  // numbered = the message names a number, so it means a numbered list and not the dashes below an improved program
  const listed = (hist, numbered) => {
    const said = (hist || []).filter(m => m && m.role === 'assistant').map(textOf); const done = [];
    for (let i = said.length - 1; i >= 0; i--) {
      const from = said[i].search(REVIEW), points = from < 0 ? [] : said[i].slice(from).split('\n').map(t => (LINE.exec(t) || [])[1]).filter(Boolean).map(t => ({ t, name: nameOf(t) }));
      if (points.length && !(numbered && i && !/^\d+\. \*\*/m.test(said[i].slice(from)))) return { points, done, text: said[i], last: i === said.length - 1 };
      if (NOTHING.test(said[i])) return { points: [], done, text: said[i], last: i === said.length - 1 };
      const m = /^Points? ([\d, and]+) (?:is|are) done\b/m.exec(said[i]); if (m) done.push(...m[1].match(/\d+/g).map(n => n - 1)); if (!OURS.test(said[i])) return null;
    }
    return null;
  };
  // the program as it stands now, pasted or written by the chat
  const programOf = hist => {
    const own = X.last(hist), made = !own && F.sdk && F.sdk.program ? F.sdk.program(hist) : null, p = own || made; if (!p) return null;
    p.rd = p.rd || X.read(p.code, p.lang); return p.rd ? p : null;
  };
  const pointIn = (p, name) => { try { return R.points(p).find(x => nameOf(x.t) === name) || null; } catch (e) { return null; } };

  /* ---------- one point is repaired ---------- */
  // steps that no wish and no part of "Improve it" knows
  const OWN = [
    // LIMIT = 5000 at the top, and the name in the line
    [/^A number without a name$/, (p, x) => {
      const m = /`([A-Z_]+) = ([\d.]+)`/.exec(x.t), L = p.code.split('\n'); if (!m || !x.r || new RegExp(`\\b${m[1]}\\b`).test(p.code)) return null;
      const value = new RegExp(`(?<![\\w.])${esc(m[2])}(?![\\w.])`), i = L.findIndex((t, j) => j >= x.r.a - 1 && j < x.r.b && value.test(t)); if (i < 0) return null;
      L[i] = L[i].replace(value, m[1]); const first = p.rd.rows.find(r => !r.deep && !r.imports && !r.note && !/^["'`]/.test(r.t)); if (!first) return null;
      const def = /^(?:@|(?:async )?def |class |(?:export )?(?:async )?function )/.test(first.t); L.splice(first.a - 1, 0, isPy(p) ? `${m[1]} = ${m[2]}` : `const ${m[1]} = ${m[2]};`, ...(def ? (isPy(p) ? ['', ''] : ['']) : []));
      return { code: L.join('\n'), did: [`${tick(m[1])} stands at the top now. When the value changes, you change one line.`] };
    }],
    // sum = 0 => total = 0
    [/^`\w+` is a name of Python itself$/, (p, x) => {
      const [, now] = /^\*\*`(\w+)`/.exec(x.t), name = (/for example `(\w+)`/.exec(x.t) || [])[1]; if (!name || new RegExp(`\\b${name}\\b`).test(p.code)) return null;
      return { code: p.code.replace(new RegExp(`(?<![\\w."'])${now}(?!\\w|["'(]|\\s*=[^=\\n]*\\))`, 'g'), name), did: [`The variable is called ${tick(name)} now, so ${tick(`${now}()`)} works everywhere again.`] };
    }],
    // print(total) at the end of a function => return total, and the call prints it
    [/^`\w+` prints its result$/, (p, x) => {
      const [, fn] = /^\*\*`(\w+)`/.exec(x.t), f = X.insideOf(fn, p), last = f && f.body[f.body.length - 1], m = last && /^print\(([^,]*)\)$/.exec(last.t); if (!m || f.body.filter(r => /\bprint\(/.test(r.t)).length > 1 || last.deep !== f.body[0].deep) return null;
      const L = p.code.split('\n'); L[last.a - 1] = L[last.a - 1].replace(/print\((.*)\)\s*$/, 'return $1'); const calls = p.rd.rows.filter(r => !f.body.includes(r) && new RegExp(`^${fn}\\(.*\\)$`).test(r.t)); if (calls.some(r => r.a !== r.b)) return null;
      calls.forEach(r => { L[r.a - 1] = L[r.a - 1].replace(/^(\s*)(.*)$/, '$1print($2)'); }); return { code: L.join('\n'), did: [`${tick(fn)} gives its result back now, so other functions and a test can use it.${calls.length ? ' The output stands at the place of the call.' : ''}`] };
    }],
  ];
  const same = (a, b) => a.trim() === b.trim();
  // => { code, did } or null; text = the finished answer when it comes from a wish
  const repaired = (p, x) => {
    const name = nameOf(x.t), own = OWN.find(([re]) => re.test(name)); let g = null;
    if (own) { try { g = own[1](p, x); } catch (e) { g = null; } if (g && !same(g.code, p.code)) return g; }
    // the wish for tests writes a second file and changes nothing
    if (x.say && x.say !== 'Write a test for it') {
      const text = F.programChange(x.say, p), y = V.grab(text); if (y && !same(y.code, p.code)) return { code: y.code, did: y.notes, text };
    }
    for (const n of new Set(V.ALL)) {
      let s = null; try { s = V.STEPS[n](p); } catch (e) { s = null; } if (!s || same(s.code, p.code)) continue;
      const q = V.make(p, s.code); if (q.rd && !pointIn(q, name)) return { code: s.code, did: s.did };
    }
    return null;
  };

  /* ---------- why it is a point at all ---------- */
  const WHY = [
    [/^Errors are not caught/, 'An error from outside is nothing special: the network breaks, a server restarts, a quota is used up. Without `try` nothing below this line happens any more.'],
    [/^No time limit/, 'It happens more often than one thinks: the server takes the connection and then says nothing. The program does not stop with an error, it stands still, and nobody notices.'],
    [/^Nobody looks at the status/, 'Only a missing connection counts as an error here. An answer with 404 or 500 is an ordinary answer for the package, so its text is read as if it were the data.'],
    [/^An unknown entry gives an empty/, 'The status 200 says "everything is fine", so the program of the caller goes on with nothing and stops somewhere else. 404 tells it at once what is wrong.'],
    [/^An unknown (?:entry|ID)/, '404 says to the caller "look at your number". 500 says to you "something is broken here", and then you search for a mistake that does not exist.'],
    [/^The (?:input|body) is taken as it comes/, 'The error then names a line of your program and not the field that is wrong. So the caller cannot repair it.'],
    [/^A number without a name/, 'When the value changes one day, you have to search for it, and the same number can mean something else in another line.'],
    [/^It starts by itself/, 'A test has to import the file, and with it everything runs at once: the calls, the output, the changes in a database.'],
    [/^All steps stand one below the other/, 'Today it works for one value. For a second one you would copy the lines, and from then on repair each mistake twice.'],
    [/^A secret in the code/, 'Whoever gets the file has the secret, too: colleagues, a backup, and with Git everybody who ever copies the project. Deleting the line later is not enough, because Git keeps the old version. A secret that was in Git has to be replaced.'],
    [/^A hole in the query/, 'Somebody types a piece of SQL instead of a name, and the database runs it, for example to read all rows.'],
    [/^No check of the server/, 'Without this check the program also talks to a stranger who only pretends to be the server, and sends the password there.'],
    [/^Debug mode/, 'The debug mode is made for your own computer: it shows the code and the values to everybody who causes an error.'],
    [/^An old model/, 'After that day every call ends with an error. Another model answers a little differently, so try your prompts with it before that day and not after it.'],
    [/^Short names/, 'A program is read much more often than it is written, also by yourself in half a year.'],
    [/^A loop by hand|can do it already|too many$/, 'Fewer lines mean fewer places for a mistake, and whoever reads it knows the function already.'],
    [/^Errors disappear/, 'The program goes on with a missing or wrong value, and you look for the reason in the wrong place.'],
    [/^The (?:file|connection) stays open/, 'After an error in the middle nobody closes it. On Windows a file that is still open cannot be deleted or renamed, and a database has only a limited number of connections.'],
    [/^JSON by luck/, 'It works ten times, and the eleventh answer begins with "Here is the JSON:". Then the program stops.'],
    [/^The prompt has no way out/, 'A model prefers any answer to no answer. When the prompt allows "I do not know", you get it.'],
    [/^One (?:query|call)/, 'Each round trip costs time: 200 entries with 50 milliseconds each already need 10 seconds.'],
    [/prints its result$/, 'What stands on the screen is lost for the program: nobody can add it up, save it or compare it in a test.'],
    [/is a name of Python itself$/, 'The error comes later and sounds strange: `TypeError: \'int\' object is not callable`.'],
    [/^No encoding/, 'Without it, Windows may read and write the file with another table of characters than Linux and Mac. Then ü and ₹ become strange signs.'],
    [/^Nobody uses/, 'Whoever reads the file looks for the place where it is needed, and finds none.'],
    [/^There is no test yet/, 'Without a test you only see the mistake that you happen to look at.'],
    [/^Nothing says what goes in/, 'With type hints the editor finds a text where a number is needed, before the program runs.'],
    [/comes? from nowhere$/, 'The program stops at this name. Perhaps the line stands in another file, or in an earlier cell of a notebook, and only did not come along.'],
    [/^An empty (?:list|text)|stops it$/, 'This is no exotic case: a filter finds nothing, a file has only its header, a new customer has no orders yet.'],
    [/^Everybody may call it/, 'The address is enough. Whoever finds it, a search engine included, uses your quota, and you pay for it.'],
    [/^The data lives only in the memory/, 'Every restart and every new version of the app begins with an empty list. With two instances each one has its own data.'],
  ];
  const whyOf = name => (WHY.find(([re]) => re.test(name)) || ['', ''])[1];

  /* ---------- the lines that change ---------- */
  // the changed places as [from, old lines, new lines], or null when too much is different
  const places = (a, b) => {
    const A = a.split('\n'), B = b.split('\n'), T = [...Array(A.length + 1)].map(() => new Array(B.length + 1).fill(0));
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) T[i][j] = A[i] === B[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const out = []; let i = 0, j = 0, now = null;
    while (i < A.length || j < B.length) {
      if (i < A.length && j < B.length && A[i] === B[j]) { now = null; i++; j++; continue; }
      if (!now) out.push(now = [i + 1, [], []]);
      if (j >= B.length || (i < A.length && T[i + 1][j] >= T[i][j + 1])) now[1].push(A[i++]); else now[2].push(B[j++]);
    }
    const real = out.map(([n, x, y]) => [n, x.filter(t => t.trim()), y.filter(t => t.trim())]).filter(([, x, y]) => x.length || y.length);
    return real.length && real.length < 3 && real.reduce((n, [, x, y]) => n + x.length + y.length, 0) < 15 ? real : null;
  };
  const shown = (p, g) => {
    const l = places(p.code, g.code); if (!l) return ''; const block = t => fence(p.tag, t.join('\n'));
    return l.map(([n, x, y]) => (!x.length ? `**${n > 1 ? `New below line ${n - 1}` : 'New at the top'}**\n\n${block(y)}` : !y.length ? `**This goes** (line ${n})\n\n${block(x)}` : `**Now** (line ${n})\n\n${block(x)}\n\n**Better**\n\n${block(y)}`)).join('\n\n');
  };

  /* ---------- which points does the message mean? ---------- */
  const POLITE = "(?:(?:please|ok|okay|yes|and|so|then|now|well|but|also|just|good|great|can you|could you|would you|will you|i want you to|i would like you to|you can|you may|you should|let us|let's|i want to|i would like to|help me to|help me) )*";
  const DO = '(?:fix|repair|correct|solve|resolve|change|do|apply|implement|improve|add|handle|remove|take care of|start with|begin with|go on with|continue with|work on|deal with|address)';
  const POINT = '(?:points?|problems?|issues?|items?|things?|numbers?|no|nr|steps?|suggestions?|ideas?|mistakes?|errors?|risks?|findings?|changes?|improvements?|recommendations?|tips?|ones?)';
  const WORDS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const N = `(?:${Object.keys(WORDS).join('|')}|last|[1-9])`;
  const norm = raw => String(raw || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[?!.;:"`*#()]+/g, ' ').replace(/,/g, ' , ').replace(/\s+/g, ' ').trim();
  const number = (w, n) => (w === 'last' ? n : WORDS[w] || +w);
  // "the first one", "2", "number 1 and 3", "the first two points", "1 to 3" => [0, 2] (n = how many points there are)
  const picks = (text, n) => {
    const t = text.replace(/(?: (?:please|for me|too|first|now|then|as well|only))+$/, '').trim(); let m; const from = (a, b) => [...Array(Math.max(0, b - a + 1))].map((x, i) => a - 1 + i);
    if ((m = new RegExp(`^(?:the )?(first|last) (${N})(?: ${POINT})?$`).exec(t)) && !/^(?:first|last|one|1)$/.test(m[2])) return m[1] === 'first' ? from(1, number(m[2], n)) : from(n - number(m[2], n) + 1, n);
    if ((m = new RegExp(`^(?:the |${POINT} )*([1-9]) ?(?:-|–|to|until) ?([1-9])$`).exec(t))) return from(+m[1], +m[2]);
    const all = t.split(/ ?(?:,|&|\band\b|\bplus\b) ?/).filter(Boolean).map(x => (new RegExp(`^(?:also |the |${POINT} )*(${N})(?: ${POINT})?$`).exec(x) || [])[1]); return all.length && all.every(Boolean) ? [...new Set(all.map(w => number(w, n) - 1))] : null;
  };
  const THEM = '(?:it|this|that|them|these|those|all|everything|both)', EVERY = '(?:all|both|each|every|every one|every single one)';
  const ALL = new RegExp(`^(?:${THEM}(?: all)?|${EVERY}(?: of)? (?:it|this|that|these|them|those)|(?:${EVERY}|these|those|the|your)(?: of)?(?: (?:the|these|those|your))?(?: (?:two|three|four|five|\\d|other))? ${POINT}(?: (?:you (?:found|mentioned|listed|named|see)|above|(?:from|in|on) the list))?|all of (?:it|them|this|that|these|those)(?: ${POINT})?)(?: (?:please|for me|now|at once|too))*$`);
  const REST = new RegExp(`^(?:the )?(?:rest|others?(?: ones?| ${POINT})?|remaining(?: ones?| ${POINT})?)(?: of (?:it|them|the list|the points))?(?: (?:please|too|as well|now))*$`);
  const YES = /^(?:(?:ok|okay|yes|sure|please|and|so|then|now|sounds good|good|great|perfect) )*(?:yes|sure|gladly|do (?:it|that|this|so)|please do(?: (?:it|that|so))?|go ahead|go for it|make it so|make (?:the|these|those|all) changes|apply (?:it|them|that)|that would be (?:great|nice|good)|i would like that|why not)(?: please| for me)*$/;
  const FIX = new RegExp(`^${POLITE}(?:(?:how (?:do|can|could|would|should) (?:i|you|we) )?${DO}) (.+)$`);
  const EXPLAIN = new RegExp(`^${POLITE}(explain|describe|elaborate on|expand on|clarify|tell me (?:more )?about|tell me more on|say more about|more (?:about|on)|details (?:about|on|of)|what (?:is|about|does|do you mean (?:by|with)|is meant by|is wrong with|is the problem with|is so bad about)|why (?:is|does|do|should i (?:fix|change|care about|repair)|do i need)|how (?:bad|important|serious|urgent) is|is|i (?:do not|don't|dont) (?:understand|get)|show me(?: an example (?:of|for))?|give me an example (?:of|for)) (.+?)(?: (?:mean|means|(?:really )?(?:a problem|the problem|important|bad|that bad|so bad|wrong|necessary|needed|serious|dangerous|urgent)|matter|in (?:more )?detail|again|for me|please|in simple words))*$`);
  const FIRST = new RegExp(`^${POLITE}(?:(?:which|what)(?: one| ${POINT}| of (?:them|these|those))?(?: (?:is|are|would be|should be))? (?:the )?(?:most important|worst|biggest|most urgent|most serious|main|most dangerous)(?: one| ${POINT})?|(?:what|which(?: one| ${POINT})?) (?:should|do|would|must|can|shall) (?:i|you|we) (?:${DO}|look at)(?: first)?|which (?:one|${POINT}) (?:comes )?first|where (?:do|should|would) (?:i|you|we) (?:start|begin)|what (?:is|comes) first)$`);
  const NEEDED = new RegExp(`^${POLITE}(?:(?:do|must|should) i (?:really )?(?:have to |need to |need )?(?:${DO} )?(?:${THEM}|${EVERY} (?:of )?(?:it|this|that|these|them|those)|(?:all|these|those) ${POINT})(?: now)?|(?:is|are) (?:${THEM}|they|${EVERY} (?:of )?(?:this|that|these|them|those)|(?:these|those|the) ${POINT}) (?:all )?(?:really )?(?:important|necessary|needed|bad|serious|urgent|that bad|so bad|a problem|problems)|how (?:important|bad|serious|urgent) (?:is|are) (?:${THEM}|they|(?:these|those|the) ${POINT}))$`);
  const TELLS = /^(?:how (?:bad|important|serious|urgent) is|is)$/;
  // => { kind, at } or null; at = positions in the list
  const meant = (raw, l) => {
    const q = norm(raw), n = l.points.length; let m; if (q.length > 110) return null;
    if (FIRST.test(q)) return { kind: 'first' }; if (NEEDED.test(q)) return { kind: 'needed' };
    if (YES.test(q)) return /\bSay "[^\n]*(?:and I (?:change|show|write)|for everything)/.test(l.text) && l.last && !/\?[^\n]*$/.test(l.text.trim()) || !/^(?:yes|sure)(?: please)?$/.test(q) ? { kind: 'all' } : null;
    const f = FIX.exec(q); if (f) { if (ALL.test(f[1])) return { kind: 'all' }; if (REST.test(f[1])) return { kind: 'rest' }; const at = picks(f[1], n || 1); return at && { kind: 'fix', at }; }
    if (new RegExp(`^(?:and |now |then |what about )*${REST.source.slice(1)}`).test(q)) return { kind: 'rest' };
    const e = EXPLAIN.exec(q); if (e) { const at = picks(e[2], n); return at && at.length === 1 ? { kind: 'explain', at, tell: TELLS.test(e[1]) || / (?:important|necessary|needed|serious|urgent|that bad)$/.test(q) } : null; }
    const at = picks(q.replace(new RegExp(`^${POLITE}`), ''), n); return at ? { kind: 'fix', at } : null;
  };

  /* ---------- the answers ---------- */
  const SERIOUS = 57;
  const closing = (l, done, q) => {
    const all = [...new Set(done)].sort((a, b) => a - b), open = l.points.map((x, i) => [x, i]).filter(([x, i]) => !all.includes(i) && pointIn(q, x.name)); const said = `${all.length > 1 ? 'Points' : 'Point'} ${and(all.map(i => String(i + 1)))} ${all.length > 1 ? 'are' : 'is'} done.`;
    return open.length ? `${said} Still open:\n\n${open.map(([x, i]) => `- Point ${i + 1}: ${x.name.charAt(0).toLowerCase()}${x.name.slice(1)}`).join('\n')}` : `${said} That was the whole list.`;
  };
  const decide = (x, i) => `Point ${i + 1} needs a decision of yours, so I do not change it by myself.\n\n${x.t}${whyOf(x.name) ? `\n\n${whyOf(x.name)}` : ''}`;
  const none = () => 'The review above names no point that has to be changed. "Improve it" shows what could still be nicer, and "Write a test for it" keeps the program working.';
  const fixed = (l, at, p, hist) => {
    const out = at.find(i => !l.points[i]); if (out !== undefined) return `The list has only ${l.points.length} point${l.points.length > 1 ? 's' : ''}.`;
    let q = p, text = ''; const did = [], done = [], left = [], gone = [];
    for (const i of at) {
      const x = pointIn(q, l.points[i].name); if (!x) { gone.push(i); continue; }
      // the chat wrote the program itself: its own writer knows more than the rules for pasted programs
      if (at.length === 1 && p.written && x.say && F.sdkNext) { const t = F.sdkNext(x.say, hist), b = /^(?:.|\n)*?```\w*\n([\s\S]*?)\n```/.exec(t || ''); if (b && !same(b[1], p.code)) return `${t}\n\n${closing(l, [...l.done, i], V.make(p, b[1]))}`; }
      if (x.say === 'Write a test for it') { if (at.length === 1) return (p.written && F.sdkNext && F.sdkNext(x.say, hist)) || F.programChange(x.say, q) || decide(l.points[i], i); left.push(i); continue; }
      const g = repaired(q, x); if (!g) { left.push(i); continue; } const next = V.make(q, g.code); if (!next.rd) { left.push(i); continue; }
      q = next; done.push(i); did.push(...g.did); text = g.text || '';
    }
    if (!done.length) return gone.length === at.length ? `${gone.length > 1 ? `Points ${and(gone.map(i => String(i + 1)))} are` : `Point ${gone[0] + 1} is`} done already: the program above has the change.` : decide(l.points[left[0]], left[0]);
    const notes = [...new Set(did.map(d => (/\b(?:try|catch)\b/.test(q.code) ? d.replace(/, so add error handling as well\./, '.') : d).trim()).filter(Boolean))], head = `Here is the program with ${done.length > 1 ? 'points' : 'point'} ${and(done.map(i => String(i + 1)))} repaired:\n\n${fence(p.tag, q.code)}`;
    const more = left.length ? `\n\n${decide(l.points[left[0]], left[0])}` : '';
    return `${done.length === 1 && text ? text : `${head}${notes.length ? `\n\n${notes.length > 1 ? notes.map(d => `- ${d}`).join('\n') : notes[0]}` : ''}`}${more}\n\n${closing(l, [...l.done, ...done, ...gone], q)}`;
  };
  const everything = (l, p, hist) => {
    const text = R.improve(p); if (text) return text; const open = l.points.map((x, i) => [x, i]).filter(([x]) => pointIn(p, x.name)); if (!open.length) return 'All points of the list are done already.';
    const at = open.filter(([x]) => { const y = pointIn(p, x.name); return y.say === 'Write a test for it' || repaired(p, y); }).map(([, i]) => i); if (at.length) return fixed(l, at, p, hist);
    return `I cannot do that alone, because ${open.length > 1 ? 'each of these points needs' : 'this point needs'} a decision of yours:\n\n${open.map(([x]) => `- ${x.t}`).join('\n')}`;
  };
  const explained = (l, i, p, tell) => {
    const x = l.points[i]; if (!x) return `The list has only ${l.points.length} point${l.points.length > 1 ? 's' : ''}.`; const now = pointIn(p, x.name), t = (now || x).t, why = whyOf(x.name);
    const lead = tell && now ? (now.w >= SERIOUS ? 'Yes, as soon as other people use the program or it runs without you.\n\n' : 'It can wait. The program works without it, and the change makes it easier to read or to go on with.\n\n') : '';
    const g = now && now.say !== 'Write a test for it' ? repaired(p, now) : null, look = g ? shown(p, g) : '';
    return `${lead}**Point ${i + 1}: ${t.replace(/^\*\*/, '')}${why ? `\n\n${why}` : ''}${look ? `\n\n${look}` : ''}${g ? `\n\nSay "Fix number ${i + 1}", and I change it in the program.` : !now ? '\n\nThe program above has the change already.' : ''}`;
  };
  const needed = (l, p) => {
    const w = l.points.map((x, i) => [i, (pointIn(p, x.name) || { w: 0 }).w]).filter(([, y]) => y), big = w.filter(([, y]) => y >= SERIOUS).map(([i]) => i + 1), small = w.filter(([, y]) => y < SERIOUS).map(([i]) => i + 1);
    const say = (list, one, more) => (list.length > 1 ? `Points ${and(list.map(String))} ${more}` : `Point ${list[0]} ${one}`);
    if (!big.length) return 'No, the program works without these changes. They make it easier to read and to go on with, and that pays off as soon as you or somebody else comes back to it.';
    const lead = `${say(big, 'matters', 'matter')} as soon as other people use the program or it runs without you: there it can stop, hang or give a wrong result. For a first try on your own computer it works as it is.`;
    return `Not everything at once.\n\n- ${lead}${small.length ? `\n- ${say(small, 'makes', 'make')} it easier to read and to change. For a small script of your own you can leave ${small.length > 1 ? 'them' : 'it'}.` : ''}\n\nSay "Fix ${big.length > 1 ? `number ${big[0]} and ${big[1]}` : `number ${big[0]}`}", or "Fix all of them".`;
  };
  const first = (l, p) => {
    const i = l.points.findIndex((x, j) => !l.done.includes(j) && pointIn(p, x.name)); if (i < 0) return 'All points of the list are done already.'; const x = l.points[i], why = whyOf(x.name);
    return `${i ? `Of what is left, number ${i + 1}` : 'The first one'}: the list begins with what matters most.\n\n${pointIn(p, x.name).t}${why ? `\n\n${why}` : ''}\n\nSay "Fix number ${i + 1}", and I change it.`;
  };

  const NUMBERED = /\b(?:number|no\.?|nr\.?|point) ?\d|\b\d\b/i;
  // the entrance: '' when the last answer was no review, or when the message means something else
  const answer = (raw, hist) => {
    if (!hist || !hist.length || String(raw || '').length > 160 || /```|\n/.test(String(raw).trim())) return ''; const l = listed(hist, NUMBERED.test(raw)); if (!l) return ''; const m = meant(raw, l); if (!m) return ''; const p = programOf(hist); if (!p) return ''; if (!l.points.length) return /^(?:all|rest)$/.test(m.kind) ? R.improve(p) || none() : none();
    if (m.kind === 'all' || m.kind === 'rest') return everything(l, p, hist); if (m.kind === 'first') return first(l, p); if (m.kind === 'needed') return needed(l, p); return m.kind === 'explain' ? explained(l, m.at[0], p, m.tell) : fixed(l, m.at, p, hist);
  };
  // is this a message about the points of a review? Then the chat still speaks about its program
  F.aboutPoint = (raw, hist) => { const l = listed(hist, NUMBERED.test(raw)); return !!(l && meant(raw, l)); };
  const next = F.programNext; F.programNext = (raw, hist) => answer(raw, hist) || next(raw, hist);
})();
