/* The values of a pasted program: "Try it with [4, 5]", "With 100 numbers?", "How many numbers are in the list?", "What is
   the average?", "Add 7 to the list", "Change 3 to 5", "Where does the data come from?", "Can I use my own numbers?". A Python
   program runs in the small Python (js/fakellm-code-run.js); for JavaScript the answer shows the line to change.
   F.programStuck(raw, hist) is the last resort: when no rule knows what to do with a message about the program, it says so
   and names what works, instead of a general help text. */
(() => {
  const F = FakeLLM, K = F.programKit, O = F.programOut;
  const { esc, lines, paramsOf, mainFn, filesOf, sample, fence } = K, { tick, pieces, and, cap } = F.codeKit;
  const re = (...l) => new RegExp(`^(?:${l.join('|')})$`, 'i');

  /* ---------- lists and other values that are written in the program ---------- */
  // numbers = [1, 2, 3], total([1, 2, 3]), for x in [1, 2, 3]. Not numbers[0], and not df[["a", "b"]]
  const LIST = /((?:^|\n)[^\S\n]*(?:(?:const|let|var) )?(\w+)(?:\s*:[^=\n]+)?\s*=\s*|\b(?:in|of)\s+|\w\(\s*)\[([^[\]{}()]*)\]/g;
  const NUMBER = /^-?\d+(?:\.\d+)?$/, TEXT = /^(?:"[^"]*"|'[^']*')$/;
  const listsOf = p => [...p.code.matchAll(LIST)].filter(m => m[3].trim()).map(m => {
    const at = m.index + m[1].length, items = pieces(m[3]);
    return {
      at, items, name: m[2] || '', text: p.code.slice(at, m.index + m[0].length), line: p.code.slice(0, at).split('\n').length,
      numbers: items.every(x => NUMBER.test(x)), texts: items.every(x => TEXT.test(x)),
    };
  }).filter(l => (l.numbers || l.texts) && p.rd.rows.some(r => !r.note && r.a <= l.line && r.b >= l.line));
  // the list that the message means: the only one, or the only one with numbers, with texts or with this name
  const listOf = (p, q = '') => {
    const all = listsOf(p), named = all.filter(l => l.name && new RegExp(`\\b${esc(l.name)}\\b`, 'i').test(q)); if (named.length === 1) return named[0];
    if (all.length < 2) return all[0] || null;
    const kind = /\b(?:numbers?|average|mean|sum|total|biggest|largest|smallest|highest|lowest)\b/i.test(q) ? 'numbers' : /\b(?:names?|words?|texts?)\b/i.test(q) ? 'texts' : ''; const fit = kind ? all.filter(l => l[kind]) : [];
    return fit.length === 1 ? fit[0] : null;
  };
  const withList = (p, l, v) => p.code.slice(0, l.at) + v + p.code.slice(l.at + l.text.length);
  const short = t => tick(t.length > 80 ? `${t.replace(/\s+/g, ' ').slice(0, 77)}...` : t.replace(/\s+/g, ' '));
  const lineAt = (code, n) => (code.split('\n')[n - 1] || '').trim();
  const isPy = p => p.lang === 'python';

  /* ---------- values that a message names ---------- */
  const LITERAL = `"[^"]*"|'[^']*'|\\[[^\\]]*\\]|-?\\d+(?:\\.\\d+)?|True|False|None|true|false|null`;
  const COUNTS = {
    two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, fifty: 50, hundred: 100, 'a hundred': 100, 'one hundred': 100, thousand: 1000, 'a thousand': 1000, 'one thousand': 1000,
  };
  const MANY = new RegExp(`^(?:a list (?:of|with) )?(\\d{1,4}|${Object.keys(COUNTS).join('|')}) (?:numbers|entries|values|items|elements)$`);
  const SOME = [
    [/^(?:an? )?(?:longer|bigger|larger) list$|^more (?:numbers|entries|values)$/, 'list(range(1, 21))'], [/^(?:an? )?empty (?:list|array|input)$|^no (?:numbers|values|entries|input|data)$/, '[]'],
    [/^(?:some )?(?:floats?|decimals?|decimal numbers|floating[- ]point numbers)$/, '[1.5, 2.25, 4.0]'], [/^(?:some )?negative (?:numbers|values)$/, '[-5, 3, -2]'], [/^(?:some )?(?:words|strings|texts|names)$/, '["Asha", "Ben", "Mei"]'],
  ];
  const OTHER = /^(?:some |the )?(?:other|different|new|random) (?:numbers|values|entries|data|input|list|examples?)$|^another (?:list|example|input|value)$/;
  // other values of the same kind as the ones in the program
  const others = p => {
    const l = listsOf(p)[0], pick = rows => rows.find(x => !p.code.includes(x)) || rows[0], from = l ? null : sourceOf(p);
    if (from && from.kind === 'call' && !from.r.t.includes(',')) return new RegExp(`${esc(from.fn)}\\(\\s*["']`).test(from.r.t) ? pick(['"Otto"', '"Mei"', '"level"']) : pick(['7', '12', '30']);
    return pick(l && l.texts ? ['["Lara", "Tom"]', '["Ola", "Kim"]'] : ['[4, 8, 15]', '[7, 2, 9]', '[12, 5, 30]']);
  };
  // the text behind "Try it with …" as a value in Python: "10, 20 and 30" -> [10, 20, 30]
  const valuesOf = (text, p) => {
    const x = text.replace(/[?!.]+$/, '').replace(/^(?:the |these )?(?:numbers?|values?|entries|items|list) (?=[-\d[])/i, '').trim(), l = x.toLowerCase();
    if (new RegExp(`^(?:${LITERAL})$`).test(x)) return x;
    if (/^-?\d+(?:\.\d+)?(?:(?:\s*,\s*(?:and )?|\s+and\s+|\s+)-?\d+(?:\.\d+)?)+$/i.test(x)) return `[${x.match(/-?\d+(?:\.\d+)?/g).join(', ')}]`;
    const many = MANY.exec(l), n = many && (Number(many[1]) || COUNTS[many[1]]);
    if (n) return n <= 10 ? `[${Array.from({ length: n }, (_, i) => i + 1).join(', ')}]` : `list(range(1, ${n + 1}))`;
    const some = SOME.find(([r]) => r.test(l)); return some ? some[1] : OTHER.test(l) ? others(p) : '';
  };

  /* ---------- the same program with other values ---------- */
  const tryPython = (p, v, q) => {
    const now = O.play(p); if (!O.known(now)) return '';
    const isList = /^(?:\[|list\()/.test(v), fn = mainFn(p), need = fn ? paramsOf(fn, p).filter(x => !x.value) : [], l = listOf(p, q);
    const i = isList ? need.findIndex(x => /^\[/.test(O.guess(fn, x, p))) : -1, base = i >= 0 ? O.argsFor(fn, p) : null; if (base) return O.result(p, fn, base.args.map((x, j) => (j === i ? v : x)), true);
    const exchange = x => O.ran(p, withList(p, l, x), `With ${tick(l.name ? `${l.name} = ${x}` : x)}`, now, false);
    if (isList && l) return exchange(v); const t = O.whatIf(`what happens with ${v}`, p); if (t) return t;
    // one number for a program that has a list of numbers
    return l && !need.length && (l.numbers ? NUMBER : TEXT).test(v) ? exchange(`[${v}]`) : '';
  };
  const tryTyped = (q, t, p) => {
    const asks = isPy(p) && !/^\[/.test(t) ? (p.code.match(/\binput\(/g) || []).length : 0, given = asks ? t.split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(x => bare(x.trim())) : []; if (!asks || given.length !== asks) return '';
    const r = O.run(p.code, { inputs: given, echo: true }); if (!O.known(r) || r.ask !== undefined) return ''; const lead = `With ${and(given.map(tick))}`; return r.error ? `${lead} line ${r.line} stops with ${tick(r.error)}.` : r.out ? `${lead} it prints:\n\n${O.printed(r.out)}` : `${lead} it prints nothing.`;
  };
  const NORUN = 'I do not run JavaScript in this chat, so the terminal shows the result.';
  const tryJs = (p, v0, q) => {
    const v = v0.replace(/^list\(range\(1, (\d+)\)\)$/, (m, n) => `Array.from({ length: ${n - 1} }, (_, i) => i + 1)`), isList = /^(?:\[|Array)/.test(v), l = listOf(p, q), fn = mainFn(p);
    const changed = (code, n) => `Change line ${n}, then start it again with \`node main.js\`:\n\n${fence(p.tag, lineAt(code, n))}\n\n${NORUN}`;
    const need = fn ? paramsOf(fn, p).filter(x => !x.value) : []; if (isList && l && (v !== '[]' ? l.numbers === /^\[-?\d|^Array/.test(v) : true)) return changed(withList(p, l, v), l.line);
    if (l && !need.length && (l.numbers ? NUMBER : TEXT).test(v)) return changed(withList(p, l, `[${v}]`), l.line);
    const call = fn && [...p.code.matchAll(new RegExp(`(?<![\\w.])(?<!function )${esc(fn)}\\((${LITERAL})\\)`, 'g'))]; if (call && call.length === 1) return changed(p.code.replace(call[0][0], () => `${fn}(${v})`), p.code.slice(0, call[0].index).split('\n').length);
    return need.length === 1 ? `Call the function with it, for example at the end of the file, and start it with \`node main.js\`:\n\n${fence(p.tag, `console.log(${fn}(${v}));`)}\n\n${NORUN}` : '';
  };
  const AGAIN = new RegExp(`^(?:(?:and|but|now|ok|okay|please|let me|let us|let's|what about|how about)[\\s,]+)*(?:${[
    '(?:try|run|call|test|start|use|take|repeat|execute|do)(?: (?:it|this|that|the (?:program|function|code)))?(?: (?:again|now|once more))?(?: (?:with|for|on))?', 'with|for|and',
    '(?:what (?:happens )?)?if (?:it|the (?:list|input)) (?:has|had|contains|holds|gets|is)', "what(?: is|'s| would be| will be) the (?:result|output|outcome|answer|value)(?: (?:for|with|of)| if i (?:use|take|enter))",
  ].join('|')})\\s+(.+)$`, 'i');
  const EMPTY = /^(?:and |what about |how about )?(an empty (?:list|array|input)|no (?:numbers|values|entries|input|data))$/i;
  // "Try it with level": a word without quotation marks, for a function that takes a text
  const word = (q, t, p) => {
    if (!/^(?:try|run|call|test|start|use) (?:it|this|the (?:function|program))\b/i.test(q) || !/^[A-Za-z]+(?: [A-Za-z]+){0,2}$/.test(t) || F.kb(t)) return ''; const fn = mainFn(p), need = fn ? paramsOf(fn, p).filter(x => !x.value) : [];
    return need.length === 1 && /^["']/.test(O.guess(fn, need[0], p)) ? `"${t}"` : '';
  };
  const again = (q, p) => {
    const m = EMPTY.exec(q) || AGAIN.exec(q), typed = m ? tryTyped(q, m[1], p) : ''; if (typed) return typed; const v = m && (valuesOf(m[1], p) || word(q, m[1], p)); if (!v) return '';
    const from = /\blist\b/i.test(m[1]) && !listsOf(p).length ? sourceOf(p) : null; if (from && from.kind === 'call') return `There is no list in this program. ${dataAnswer(p)}`;
    const t = isPy(p) ? tryPython(p, v, q) : tryJs(p, v, q); if (t || /^what|^for\b/i.test(q)) return t;
    return misfit(v, m[1], p);
  };
  // the value has no place in the program: say where its values come from
  const misfit = (v, said, p) => {
    const from = sourceOf(p), text = TEXT.test(v), l = from && from.kind === 'list' ? from.l : null; if (!from) return `I see no place in the program where ${tick(v)} fits.`;
    if (l) return `The list in line ${l.line} holds ${l.numbers ? 'numbers' : 'texts'}, so ${tick(v)} does not fit.`;
    if (from.kind === 'question') return text ? F.programChange(`Change the question to ${v}`, p) : `The program sends a question to a model, and ${tick(v)} is none. Say for example: "Change the question to "How many leave days do I have?"".`;
    if (from.kind === 'typed') { const n = from.asks.length; return `The program asks for ${n > 1 ? `${n} values, so I need all of them` : 'one value'}, for example "Try it with ${['Mei', '42', 'Berlin', 'yes', '7'].slice(0, n).join(' and ')}".`; }
    return from.kind === 'file' ? `The program takes its values from ${tick(from.files[0])}, so there is no list in it that could be exchanged.\n\n${fileText(p, from)}` : '';
  };
  const EXAMPLE = re('(?:(?:give|show)(?: me)? )?(?:an?|another|one more)(?: other| different| small| simple)? example(?: (?:call|of (?:it|this|a call)|how to (?:use|call) it))?');
  const example = (q, p) => {
    if (!EXAMPLE.test(q)) return ''; const fn = mainFn(p), l = listOf(p); if (!isPy(p)) return l || fn ? tryJs(p, l && l.texts ? '["Asha", "Ben", "Mei"]' : others(p), q) : '';
    const now = O.play(p); if (!O.known(now)) return ''; const a = fn && O.argsFor(fn, p); if (!a || a.error) return l && l.numbers ? tryPython(p, others(p), q) : '';
    const r = O.result(p, fn, a.args.map(x => (/^\[[-\d., ]+\]$/.test(x) ? others(p) : x)), true); return r ? `An example call: ${r}` : '';
  };

  /* ---------- questions about the list ---------- */
  const THELIST = '(?:it|there|the (?:list|array|input|numbers|values|entries|names|words)|this list)';
  const COUNT = re(`how (?:many|long)(?! (?:code )?lines? )(?: \\w+)? (?:are there|are in ${THELIST}|does ${THELIST} (?:have|hold|contain)|(?:has|have) ${THELIST}|is ${THELIST})(?: in ${THELIST})?`, `how many \\w+ (?:are|does it have) in ${THELIST}`);
  const WHATIN = re(`what (?:is|are|stands) in ${THELIST}`, 'what are the (?:numbers|values|entries|names|words)', `(?:which|what) (?:numbers|values|entries|names|words|items) are in ${THELIST}`, 'where (?:is|are) (?:the )?(?:list|array|numbers|values|entries|names|words)(?: defined| written)?');
  const HOLDS = [new RegExp(`^(?:is|are) (?:there )?(?:an? |the )?(?:number |value |name |word )?(${LITERAL}|[A-Z]\\w+) (?:in|part of) ${THELIST}$`), new RegExp(`^(?:does|do|has) ${THELIST} (?:contain|have|include|hold)?\\s*(?:an? |the )?(?:number |value |name |word )?(${LITERAL}|[A-Z]\\w+)$`)];
  const SORTED = re('(?:is|are) (?:the |these |its |this )?(?:list|numbers|values|entries|names|words|array|it) (?:already )?(?:sorted|in order|ordered)');
  const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  const bare = x => x.replace(/^["']|["']$/g, '');
  const ASKSLIST = [COUNT, WHATIN, ...HOLDS, SORTED];
  // a question about the list, but the program has none
  const noList = p => {
    if (listsOf(p).length) return ''; const from = sourceOf(p); if (!from || !['file', 'typed', 'args'].includes(from.kind)) return /(?<![\w)\]"'])\[/.test(p.code) ? '' : 'There is no list in this program.';
    if (from.kind === 'file') return `No list stands in the program itself. Its values come from ${tick(from.files[0])}, and I do not see that file.${columns(p) ? ` ${tick(`len(${F.moreKit.columnsOf(p).v})`)} gives the number of rows, and ${tick(`print(${F.moreKit.columnsOf(p).v}.head())`)} shows the first five.` : ''}`;
    return from.kind === 'typed' ? 'No list stands in the program itself: the values are typed in while it runs.' : `No list stands in the program itself: ${tick(from.fn)} gets its values from whoever calls it.`;
  };
  const listAnswer = (q, p) => {
    const l = listOf(p, q); if (!l) return ASKSLIST.some(r => r.test(q)) ? noList(p) : ''; const n = l.items.length, where = `in line ${l.line}`;
    if (COUNT.test(q)) return `${n === 1 ? 'One entry' : `${n} entries`}: ${short(l.text)} ${where}. The program can count them itself with ${tick(isPy(p) ? `len(${l.name || '...'})` : `${l.name || 'list'}.length`)}.`;
    if (WHATIN.test(q) && !(l.name && new RegExp(`\\b${esc(l.name)}\\b`, 'i').test(q))) return `${l.name ? `${tick(l.name)} holds` : 'The list is'} ${short(l.text)}, ${where}.`;
    if (SORTED.test(q)) {
      const v = l.items.map(x => (l.numbers ? Number(x) : bare(x))), i = v.findIndex((x, j) => j && v[j - 1] > x); if (i < 0) return `Yes, ${short(l.text)} goes ${l.numbers ? 'from small to large' : 'from A to Z'}.`;
      return `No: ${tick(l.items[i - 1])} stands before ${tick(l.items[i])}. ${isPy(p) ? `${tick(`sorted(${l.name || 'numbers'})`)} gives a sorted copy.` : `${tick(`[...${l.name || 'list'}].sort(${l.numbers ? '(a, b) => a - b' : ''})`)} gives a sorted copy.`}`;
    }
    const m = HOLDS.map(r => r.exec(q)).find(Boolean); if (!m) return ''; const i = l.items.findIndex(x => bare(x) === bare(m[1]));
    return i < 0 ? `No, ${short(l.text)} holds no ${tick(bare(m[1]))}.` : `Yes, it is the ${i === n - 1 && n > 1 ? 'last' : ORDINAL[i] || `${i + 1}th`} entry of ${short(l.text)}. Its index is ${i}, because counting starts at 0.`;
  };

  // "What is the average?": of the only list with numbers. When the program prints this number, its output is the answer
  const sum = l => l.reduce((a, b) => a + b, 0), sorted = l => [...l].sort((a, b) => a - b), round = n => String(Math.round(n * 1e6) / 1e6);
  const CALC = [
    ['sum|total', 'sum', sum], ['average|mean', 'average', l => sum(l) / l.length], ['biggest|largest|highest|greatest|maximum|max', 'largest number', l => Math.max(...l)], ['smallest|lowest|least|minimum|min', 'smallest number', l => Math.min(...l)],
    ['median', 'median', l => { const s = sorted(l), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }], ['first', 'first entry', l => l[0]], ['last', 'last entry', l => l[l.length - 1]],
  ];
  const CALCQ = new RegExp(`^(?:and )?(?:(?:what|which)(?: one)?(?: is|'s| are)|tell me|calculate|how (?:big|high|large) is) (?:the |its )(${CALC.map(x => x[0]).join('|')})(?: (?:number|value|one|entry|item|element))?(?: (?:in|of) (?:it|them|the (?:list|numbers|values)|these numbers|\\w+))?$`, 'i');
  const calc = (q, p) => {
    const m = CALCQ.exec(q); if (!m) return ''; const l = listOf(p, `${q} numbers`), row = CALC.find(x => new RegExp(`^(?:${x[0]})$`, 'i').test(m[1])), end = /entry$/.test(row[1]); const add = `Show the ${row[1]}, too`, can = !end && /^Here is the program/.test(F.programChange(add, p) || '');
    // the numbers stand in a file, and the program can be changed so that it shows the answer
    if (!l) return can && filesOf(p).length ? `The program does not show it, and the numbers stand in ${tick(filesOf(p)[0])}. Say "${add}", then I put it into the program.` : ''; if (!l.numbers && !end) return '';
    if (end) { const i = row[1] === 'first entry' ? 0 : l.items.length - 1; return `The ${row[1]} is ${tick(l.items[i])}${l.name ? `, in the program ${tick(`${l.name}[${i ? (isPy(p) ? '-1' : `${l.name}.length - 1`) : 0}]`)}` : ''}.`; }
    const v = round(row[2](l.items.map(Number))), now = isPy(p) ? O.play(p) : null, seen = now && O.known(now) && !now.error && (now.out.match(/-?\d+(?:\.\d+)?/g) || []).map(x => round(Number(x)));
    if (seen && seen.includes(v)) return `It prints:\n\n${O.printed(now.out)}`; const says = `The ${row[1]} of ${short(l.text)} is ${v}.`; return !seen ? says : `${says} The program does not show it.${can ? ` Say "${add}", then I put it into the program.` : ''}`;
  };

  /* ---------- where the values come from, and how to use other ones ---------- */
  const columns = p => { const c = F.moreKit && isPy(p) ? F.moreKit.columnsOf(p) : null; return c ? { cols: c.cols, number: c.number } : null; };
  const ASKSMODEL = re('(?:what|which) (?:question|prompt|text)s? (?:does|do) (?:it|this|the (?:program|code)) (?:ask|send|use)(?: (?:to )?the model)?', 'what does (?:it|this|the (?:program|code)) (?:ask|send)(?: to)?(?: the model)?', 'what is the (?:question|prompt)(?: (?:for|to) the model)?'), TYPED = re('what (?:do|must|should) (?:i|we) (?:have to |need to )?(?:type|enter|put in|write)(?: in)?');
  // two rows of a made-up table with these columns
  const rowsOf = t => {
    try { return JSON.parse(O.rowsFor('row', t.cols.map(c => (c === t.number ? `float(row["${c}"])` : `row["${c}"]`)).join('\n')) || '[]').slice(0, 2); } catch (e) { return []; }
  };
  const sourceOf = p => {
    const l = listOf(p), files = filesOf(p), code = p.rd.rows.filter(r => !r.note); if (l) return { kind: 'list', l }; if (files.length) return { kind: 'file', files };
    const asks = code.filter(r => /\binput\(|\bprompt\(|\.question\(/.test(r.t)); if (asks.length) return { kind: 'typed', asks };
    const model = ['llm', 'rag', 'agent'].includes(K.kindOf(p)) && F.partsKit ? F.partsKit.textAt('question', p) : null; if (model) return { kind: 'question', text: model.old, line: p.code.slice(0, p.code.indexOf(model.old)).split('\n').length };
    const own = mainFn(p), call = own && code.find(r => new RegExp(`(?<![\\w.])(?<!def |function )${esc(own)}\\((?:${LITERAL})(?:,\\s*(?:${LITERAL}))*\\)`).test(r.t)); if (call) return { kind: 'call', r: call, fn: own };
    const data = code.find(r => !r.deep && /^(?:(?:const|let|var) )?\w+(?:\s*:[^=]+)?\s*=\s*(?:\[\s*[{(]|\{\s*["'\w])/.test(r.t)); if (data) return { kind: 'data', r: data, name: K.target(data) };
    const web = code.find(r => /\b(?:requests\.(?:get|post)|httpx\.(?:get|post)|fetch|axios\.(?:get|post)|urlopen)\(/.test(r.t)); if (web) return { kind: 'web', r: web, url: (/["'`](https?:\/\/[^"'`]+)["'`]/.exec(p.code) || [])[1] || '' };
    const fn = K.onlyFunctions(p) ? mainFn(p) : '', need = fn ? paramsOf(fn, p) : []; return need.length ? { kind: 'args', fn, need } : null;
  };
  const fileText = (p, from) => {
    const f = from.files[0], at = p.rd.rows.find(r => r.t.includes(f)), t = columns(p), rows = t && t.cols.length ? rowsOf(t) : [];
    const made = rows.length ? [t.cols.join(','), ...rows.map(r => t.cols.map(c => r[c]).join(','))].join('\n') : isPy(p) && F.sampleFile ? String(F.sampleFile(f, p) || '').trim() : ''; const cols = t && t.cols.length ? t.cols : [];
    return `It reads ${from.files.length > 1 ? `the files ${and(from.files.map(tick))}` : `the file ${tick(f)}`}${at ? ` (${lines(at.a, at.b)})` : ''}. ${cols.length ? `Your own file needs the ${cols.length > 1 ? 'columns' : 'column'} ${and(cols.map(tick))}` : 'Your own file must have the same form'}${made ? `, for example:\n\n${fence('text', made)}` : '.'}\n\nWith another name for the file, change ${at ? lines(at.a, at.b) : 'the name in the program'}.`;
  };
  const dataAnswer = p => {
    const from = sourceOf(p); if (!from) return ''; const asks = isPy(p) && /^Here is the program/.test(F.programChange('Ask the user for the input', p) || '') ? ' Or say "Ask the user for the input", then the program asks for them.' : '';
    if (from.kind === 'file') return fileText(p, from);
    if (from.kind === 'list') { const { l } = from, asked = F.partsKit && F.partsKit.textAt('question', p); return `The ${l.numbers ? 'numbers' : 'texts'} stand in the program itself, in line ${l.line}:\n\n${fence(p.tag, lineAt(p.code, l.line))}\n\nTo use your own, put them between the brackets, for example ${tick(l.numbers ? '[10, 20, 30]' : / /.test(String(l.items[0])) ? '["My first text", "My second text"]' : '["Asha", "Ben"]')}.${asks}${asked ? ` The question for the model stands in line ${asked.r.a}.` : ''}`; }
    if (from.kind === 'question') return `The question for the model stands in line ${from.line}: ${short(from.text)}. To ask something else, put your own question there, or say "Change the question to "How many leave days do I have?"".`;
    if (from.kind === 'call') { const a = new RegExp(`${esc(from.fn)}\\(([^()]*)\\)`).exec(from.r.t)[1], many = pieces(a).length > 1; return `The ${many ? 'values stand' : 'value stands'} in the program itself, in ${lines(from.r.a, from.r.b)}:\n\n${fence(p.tag, from.r.t)}\n\nTo use your own, put ${many ? 'them' : 'it'} in the place of ${tick(a)}.`; }
    if (from.kind === 'typed') return `Somebody types ${from.asks.length > 1 ? 'the values' : 'the value'} in while the program runs:\n\n${from.asks.map(r => `- ${cap(lines(r.a, r.b))}: ${tick(r.head)}`).join('\n')}`;
    if (from.kind === 'data') return `The data stand in the program itself: ${tick(from.name)} in ${lines(from.r.a, from.r.b)}. To use your own, change the values there and keep the form, because the rest of the program relies on the names of the fields.`;
    if (from.kind === 'web') return `It gets them from the internet in ${lines(from.r.a, from.r.b)}${from.url ? `, from ${tick(from.url)}` : ''}:\n\n${fence(p.tag, from.r.t)}`;
    const call = isPy(p) ? O.argsFor(from.fn, p) : null, s = call && !call.error ? O.result(p, from.fn, call.args) : ''; return `${tick(from.fn)} gets ${from.need.length > 1 ? 'its values' : 'its value'} from whoever calls it: ${and(from.need.map(x => `${tick(x.n)}${x.type ? ` (${tick(x.type)})` : ''}${x.value ? `, otherwise ${tick(x.value)}` : ''}`))}.${s ? ` For example, ${s}` : ''}`;
  };
  const DATA = '(?:data|input|inputs|input data|numbers?|values?|list|entries|information|files?)', OWN = '(?:my own|other|different|new|another|my|own|some other)';
  const NEEDS = re(
    `what (?:is|are) the (?:input|inputs|input data|input values?|data)(?: (?:of|for) (?:it|this|the (?:program|function|code)))?`, `(?:what|which) ${DATA} (?:does|do) (?:it|this|the (?:program|function|code)) (?:need|use|take|get|expect|want|read|work with)`,
    `where (?:does|do) (?:it get )?(?:the |its )?${DATA}(?: come)?(?: from)?`, `where do (?:the |its )?${DATA} come from`, `where are the ${DATA}(?: from)?`,
    `(?:how|where) (?:do|can|could|would|must) (?:i|we) (?:use|enter|put(?: in)?|insert|give it|try it with|run it with|test it with|change|set|replace|load|type in|add) (?:the |in )?(?:${OWN} )?${DATA}`, `(?:can|could|may) (?:i|we) (?:use|enter|put in|insert|give it|try it with|run it with|load|take) ${OWN} ${DATA}`,
    `(?:what|which line) (?:do|must|should) (?:i|we) (?:have to |need to )?change (?:to use|for|if i want to use) ${OWN} ${DATA}`, `(?:i want to use|use|with|and with|run it with|try it with) (?:my own|my|own) ${DATA}`,
  );

  // "What does the file look like?", "Which columns does it need?"
  const FILE = re('(?:what|how) (?:does|should|must|do|has|have) (?:the |my |a )?(?:\\w+ )?(?:file|csv|json|table)(?: file)?(?: to)? look(?: like)?', '(?:what|which) (?:is|stands|must be|should be|has to be) in the (?:\\w+ )?file', '(?:what|which) columns (?:does|do|must|should) (?:it|the (?:file|program|table)) (?:need|have|use|expect)', '(?:show|give)(?: me)? (?:an example (?:of|for) )?(?:the|a sample|an example) (?:\\w+ )?file');
  const fileAnswer = p => { const files = filesOf(p); if (files.length) return fileText(p, { files }); const l = listOf(p); return l ? `The program reads no file: the ${l.numbers ? 'numbers' : 'texts'} stand in line ${l.line}, ${short(l.text)}.` : ''; };

  /* ---------- the type of the result, and whether the program changes its input ---------- */
  const TYPES = { int: 'a whole number', float: 'a number with a decimal point', str: 'a text', bool: '`True` or `False`', list: 'a list', dict: 'a dictionary', tuple: 'a tuple', set: 'a set' };
  const TYPE = re('(?:what|which)(?: data)? type (?:is|has|does) (?:it|this|the (?:result|output|return value|function|answer))(?: (?:return|give back|have|give))?', 'what(?: is|\'s) the (?:return |data |result )?type(?: of (?:it|the (?:result|output|return value|function)))?', 'what(?: data)? type does (?:it|the function|\\w+) (?:return|give back|give)');
  const typeAnswer = p => {
    const fn = mainFn(p); if (!isPy(p) || !fn) return ''; const a = O.argsFor(fn, p); if (!a || a.error) return ''; const call = tick(`${fn}(${a.args.join(', ')})`); if (a.value === 'None') return `${tick(fn)} gives nothing back (${tick('None')}), it only ${a.out ? 'prints something' : 'does its work'}.`;
    return TYPES[a.type] ? `${tick(fn)} returns ${TYPES[a.type]} (${tick(a.type)}). For example, ${call} returns ${O.show(a.value)}.` : '';
  };
  const CHANGES = re(`(?:does|will|can) (?:it|this|the (?:program|function|code|loop)|\\w+) (?:change|modify|mutate|alter|overwrite|touch|affect|destroy) (?:the |my |its )?(?:original )?(?:${DATA}|array|items|table)`, `(?:is|are) (?:the |my )?(?:original )?(?:${DATA}|array|table) (?:changed|modified|overwritten)`, `(?:does|do) (?:the |my )?(?:original )?(?:${DATA}|array) (?:stay|remain) the same`);
  const WRITES = 'append|extend|insert|pop|remove|sort|reverse|clear|push|shift|unshift|splice|fill|update|setdefault|popitem|discard|add';
  const changesAnswer = (q, p) => {
    const same = /\b(?:stay|remain) the same$/i.test(q), yes = same ? 'No' : 'Yes', no = same ? 'Yes' : 'No', files = filesOf(p); const code = p.rd.rows.filter(r => !r.note);
    if (files.length && !listOf(p)) { const w = code.find(r => files.some(f => r.t.includes(f)) && /["'][wax]\+?["']|\.to_(?:csv|excel|json)\(|write/.test(r.t)); return w ? `${yes}, ${lines(w.a, w.b)} writes into the file: ${tick(w.head)}` : `${no}. It only reads ${and(files.slice(0, 3).map(tick))}; the file stays as it is.`; }
    const l = listOf(p), fn = mainFn(p), names = [l && l.name, ...(fn ? paramsOf(fn, p).map(x => x.n) : [])].filter(Boolean); if (!names.length) return ''; const n = `(?:${names.map(esc).join('|')})`;
    const w = code.find(r => new RegExp(`(?<![\\w.])${n}(?:\\.(?:${WRITES})\\(|\\[[^\\]]*\\]\\s*(?:[-+*/%]?=)(?!=))|^del ${n}\\[`).test(r.t));
    return w ? `${yes}, ${lines(w.a, w.b)} changes it: ${tick(w.head)}. To keep the old one, work with a copy, for example ${tick(isPy(p) ? `list(${names[0]})` : `[...${names[0]}]`)}.` : `${no}. The program only reads the entries, so ${tick(names[0])} is the same afterwards.`;
  };

  /* ---------- changes of the values ---------- */
  const { reply } = F.changeKit;
  const printsNow = code => { const r = O.play(O.programOf(code)); if (!O.known(r)) return ''; return r.error ? `But then line ${r.line} stops with ${tick(r.error)}.` : r.out && !r.made ? `It prints:\n\n${O.printed(r.out)}` : ''; };
  const changed = (what, p, code, note = '') => reply(`Here is the program with ${what}`, p, code, [], [isPy(p) ? printsNow(code) : '', note].filter(Boolean).join('\n\n'));
  const ONE = `"[^"]*"|'[^']*'|-?\\d+(?:\\.\\d+)?|True|False|None|true|false|null`, KIND = '(?: (?:number|value|text|word|name|limit))?', INLINE = '(?: in line (\\d+))?';
  const SWAPS = [
    [new RegExp(`^(?:change|replace|swap|turn|set|make)(?: the)?${KIND} (${ONE}) (?:to|with|by|into|for|an?)(?: the)?${KIND} (${ONE})${INLINE}$`, 'i'), m => [m[1], m[2], m[3]]],
    [new RegExp(`^(?:use|take|write|put)(?: the)?${KIND} (${ONE}) (?:instead of|and not|rather than)(?: the)?${KIND} (${ONE})${INLINE}$`, 'i'), m => [m[2], m[1], m[3]]],
  ];
  const swap = (q, p) => {
    const m = SWAPS.map(([r, f]) => { const x = r.exec(q); return x && f(x); }).find(Boolean); if (!m) return ''; const [old, now, line] = m, l = listOf(p);
    // a text can be written with the other quotation marks in the program
    const form = t => (TEXT.test(t) ? `(["'])${esc(bare(t))}\\1` : `(?<![\\w.])${esc(t)}(?![\\w.])`), L = p.code.split('\n'), hits = [];
    L.forEach((t, i) => { if (p.rd.rows.some(r => !r.note && r.a <= i + 1 && r.b >= i + 1) && (!line || Number(line) === i + 1)) for (const x of t.replace(/\s(?:#|\/\/ ).*$/, '').matchAll(new RegExp(form(old), 'g'))) hits.push([i, x.index, x[0]]); });
    if (!hits.length) return `${tick(old)} does not stand in ${line ? `line ${line} of ` : ''}the program.`;
    const inList = l ? hits.filter(([i, at]) => { const from = L.slice(0, i).join('\n').length + (i ? 1 : 0) + at; return from >= l.at && from < l.at + l.text.length; }) : [];
    const use = hits.length === 1 ? hits : inList.length === 1 ? inList : []; if (!use.length) return `${tick(old)} stands in ${and([...new Set(hits.map(h => `line ${h[0] + 1}`))])}. Which one do you mean? For example: "Change ${old} to ${now} in line ${hits[0][0] + 1}".`;
    const [i, at, x] = use[0], quote = TEXT.test(now) && /^["']/.test(x) ? `${x[0]}${bare(now)}${x[0]}` : now; L[i] = L[i].slice(0, at) + quote + L[i].slice(at + x.length); return changed(`${tick(quote)} instead of ${tick(x)}`, p, L.join('\n'));
  };
  const WHAT = '(?:list|numbers?|values?|input|data|entries|array|names?|words?|texts?|items)';
  const SETLIST = new RegExp(`^(?:change|replace|set|swap|turn|make) (?:the|its|this|my) (?:whole |old )?${WHAT}(?: of \\w+)? (?:to|with|by|into|for|=)(?: the| these)?(?: (?:list|numbers|values))? (.+)$`, 'i');
  const NEWLIST = re(`(?:change|replace|exchange) (?:the|its) ${WHAT}`);
  const TOLIST = `(?: (?:to|into|in|at the end of) (?:it|the (?:list|numbers|values|array|names|words|end)|the end of the list))`;
  const ADD = [new RegExp(`^(?:add|append|insert|put|include) (?:the |an? )?(?:number |value |name |word |entry )?((?:${ONE})(?:(?:, | and |, and )(?:${ONE}))*)${TOLIST}?$`, 'i'), new RegExp(`^(?:add|append|insert|put|include) (?:the name |the word )?([A-Z]\\w+)${TOLIST}$`)];
  const MORE = new RegExp(`^(?:add|append|insert|include) (?:another|one more|an? (?:new|second|third|fourth|fifth|sixth|further)?) ?(number|value|name|word|entry|item)${TOLIST}?$`, 'i');
  const CUT = new RegExp(`^(?:remove|delete|drop|take out|leave out) (?:the )?(?:number |value |name |entry |word )?(${ONE}|[A-Z]\\w+|${ORDINAL.join('|')}|last)(?: (?:number|value|name|entry|word|one|item))?(?: (?:from|of|out of|in) (?:it|the (?:list|numbers|values|array|names|words)))?$`, 'i');
  // parts of a program that are no entry of a list: "Remove the comments", "Delete the function"
  const PARTOF = /^(?:comments?|docstrings?|types?|hints?|functions?|class|classes|loops?|prints?|imports?|checks?|tests?|logs?|logging|spaces?|lines?|errors?|quotes?|brackets?|variables?|lists?|array|duplicates?|streaming|masking|filters?|history|memory|tools?|retry|retries|limit|timeout|temperature|system|question|answer|model|key)$/i;
  const change = (q, p) => {
    const l = listOf(p, q); let m;
    if (!l) {
      const from = !listsOf(p).length && [SETLIST, NEWLIST, MORE, ...ADD, CUT].some(r => r.test(q)) && new RegExp(`\\b${WHAT}\\b`, 'i').test(q) ? sourceOf(p) : null;
      return from && from.kind === 'file' ? `The values stand in the file ${tick(from.files[0])} and not in the program, so change them there. A new value is a new line at the end of the file.` : '';
    }
    const quote = (l.text.match(/["']/) || ['"'])[0], own = x => (l.texts ? `${quote}${bare(x)}${quote}` : x), put = items => `[${items.join(', ')}]`;
    if ((m = SETLIST.exec(q))) { const v = valuesOf(m[1], p); if (!/^\[/.test(v)) return ''; return changed(`${tick(v)}`, p, withList(p, l, v)); }
    if (NEWLIST.test(q) && l.numbers) return changed('other numbers', p, withList(p, l, others(p)), 'Tell me the numbers that you want, for example "Change the numbers to 10, 20 and 30".');
    const more = MORE.exec(q); if (more && (l.numbers ? /name|word/i : /number/i).test(more[1])) return '';
    if ((m = ADD.map(r => r.exec(q)).find(Boolean)) || more) {
      const v = m ? pieces(m[1].replace(/,? and /g, ', ')).map(own) : [l.numbers ? '10' : own(['Mei', 'Lara', 'Tom', 'Ola'].find(x => !l.items.some(y => bare(y) === x)) || 'Kim')]; if (l.numbers && !v.every(x => NUMBER.test(x))) return '';
      return changed(`${and(v.map(tick))} in the list`, p, withList(p, l, put([...l.items, ...v])), l.name ? `While the program runs, ${tick(isPy(p) ? `${l.name}.append(${v[0]})` : `${l.name}.push(${v[0]})`)} does the same.` : '');
    }
    if (!(m = CUT.exec(q)) || PARTOF.test(m[1])) return ''; const nth = ORDINAL.indexOf(m[1].toLowerCase()), i = /^last$/i.test(m[1]) ? l.items.length - 1 : nth >= 0 ? nth : l.items.findIndex(x => bare(x) === bare(m[1]));
    return i < 0 || !l.items[i] ? `${tick(bare(m[1]))} is not in the list ${short(l.text)}.` : changed(`the list without ${tick(l.items[i])}`, p, withList(p, l, put(l.items.filter((x, j) => j !== i))));
  };

  // "Print the list, too", "Print s in each round": one more output for a variable of the program
  const PRINT = /^(?:also )?(?:print|show|log|display|output)(?: me)? (?:also )?(?:the )?(?:(?:value|content)s? of |variable )?(?:the )?([A-Za-z_]\w*)(?: (?:too|as well|also|first|at the (?:end|beginning)))?(?: (in (?:each|every) (?:round|loop|step|pass)|(?:each|every) (?:time|round)|inside (?:of )?the loop|in the loop))?$/i;
  const printed = (q, p) => {
    const m = PRINT.exec(q); if (!m) return ''; const l = listOf(p, q), rows = p.rd.rows.filter(r => !r.note), sets = n => rows.filter(r => K.target(r) === n || new RegExp(`^${esc(n)}\\s*[-+*/]?=(?!=)`).test(r.t));
    const known = n => sets(n).length > 0, n = [m[1], l && l.name && new RegExp(`^${WHAT}$`, 'i').test(m[1]) ? l.name : ''].find(x => x && known(x));
    // a name that the program does not have
    if (!n) { const all = [...new Set(rows.flatMap(r => [K.target(r), ...((/^for\s*\(?\s*(?:const |let |var )?([\w, ]+?) (?:in|of)\b/.exec(r.t) || ['', ''])[1].split(/\s*,\s*/))]).filter(x => x && /^[A-Za-z_]\w*$/.test(x)))]; return (m[2] || /\b(?:value|variable)\b/i.test(q)) && /^[a-z_]\w*$/i.test(m[1]) && all.length ? `There is no variable ${tick(m[1])} in the program. It has ${and(all.slice(0, 6).map(tick))}.` : ''; }
    const L = p.code.split('\n'), pad = r => /^\s*/.exec(L[r.a - 1])[0], out = (space, x) => `${space}${isPy(p) ? `print(${x})` : `console.log(${x})${/;\s*$/m.test(p.code) ? ';' : ''}`}`, put = (r, t) => { L.splice(r.b, 0, t); return L.join('\n'); };
    if (m[2]) {
      const loop = rows.filter(r => /^(?:for|while)\b/.test(r.t)).find(r => rows.some(x => x.a > r.a && x.deep > r.deep && sets(n).includes(x)) || new RegExp(`^for\\s*\\(?(?:const |let )?${esc(n)}\\b`).test(r.t)); if (!loop) return rows.some(r => /^(?:for|while)\b/.test(r.t)) ? '' : 'The program has no loop, so nothing happens in rounds.';
      const from = rows.indexOf(loop); let to = from; while (rows[to + 1] && rows[to + 1].deep > loop.deep) to++; const body = rows.slice(from + 1, to + 1).filter(r => !/^\}/.test(r.t)); if (!body.length) return '';
      const first = pad(body[0]), last = [...body].reverse().find(r => pad(r) === first || r.deep > body[0].deep), q0 = isPy(p) ? '"' : "'"; return changed(`one more line in the loop, so ${tick(n)} is shown in each round`, p, put(last, out(first, `${q0}${n}:${q0}, ${n}`)));
    }
    const at = sets(n), top = at.filter(r => !r.deep).pop(); if (!top) { const r = at[at.length - 1]; return changed(`one more line that shows ${tick(n)}`, p, put(r, out(pad(r), n))); } const early = /\b(?:first|beginning)$/i.test(q) || rows.filter(r => !r.deep).pop() === top;
    return changed(`one more line that shows ${tick(n)}`, p, early ? put(top, out('', n)) : `${p.code.replace(/\s+$/, '')}\n${out('', n)}`);
  };

  // "Show the average instead of the sum": a function that adds up its list, or sum(...) in the output
  const INSTEAD = /^(?:show|print|calculate|compute|return|give(?: me)?|use|take|display|make it)\b.*\b(?:average|mean)\b.*\b(?:instead|rather|not the (?:sum|total))\b/i;
  const average = (q, p) => {
    if (!INSTEAD.test(q) || /\bgroupby\(/.test(p.code)) return ''; const fn = mainFn(p), f = fn && K.insideOf(fn, p); if (!f) return ''; const code = f.body.map(r => r.t), list = (paramsOf(fn, p)[0] || {}).n;
    const adds = isPy(p) ? new RegExp(`^for \\w+ in ${esc(list || '')}:$`) : new RegExp(`^for \\((?:const|let) \\w+ of ${esc(list || '')}\\)`), back = f.body.find(r => /^return\b/.test(r.t)), of = back && (/^return\s+(\w+|sum\(\w+\));?$/.exec(back.t) || [])[1];
    if (!list || !of || code.filter(t => /^return\b/.test(t)).length > 1 || /\bif\b/.test(code.join('\n')) || !(code.some(t => adds.test(t)) || new RegExp(`^sum\\(${esc(list)}\\)$`).test(of)) || !/\+=|^return sum\(/m.test(code.join('\n'))) return '';
    const L = p.code.split('\n'), size = isPy(p) ? `len(${list})` : `${list}.length`; L[back.a - 1] = L[back.a - 1].replace(/return\s+[^;]+/, () => (isPy(p) ? `return ${of} / ${size} if ${list} else 0` : `return ${size} ? ${of} / ${size} : 0`));
    const name = /av(?:era)?g|mean/i.test(fn) || p.rd.C.fns.includes('average') ? fn : 'average', c = L.join('\n').replace(new RegExp(`(?<![\\w.])${esc(fn)}(?=\\()`, 'g'), name);
    return changed('the average instead of the sum', p, c, `For an empty list it gives 0 instead of an error.${name === fn ? '' : ` The function is now called ${tick(name)}, because its name should say what it does.`}`);
  };

  /* ---------- all of them, asked before the other rules for programs (js/fakellm-code-next.js) ---------- */
  const BEST = re('(?:and )?which(?: one)? is (?:the )?(?:best|better|faster|nicest)(?: one)?');
  F.programValues = (q0, p) => {
    // a small letter at the beginning: names such as "Mei" are told from other words by their capital letter
    const q = String(q0 || '').replace(/\s+/g, ' ').replace(/[?!.\s]+$/, '').trim().replace(/^[A-Z](?=[a-z]+\b)/, c => c.toLowerCase()); if (!q || q.length > 120 || !p.rd || !/^(?:python|javascript)$/.test(p.lang)) return '';
    if (BEST.test(q)) return 'There is only one program in this chat, so I have nothing to compare it with. "Improve it" shows a better version, and "Review it" lists what I would change.';
    // "How?" right behind the program
    if (/^how(?: so| exactly)?$/i.test(q)) return p.all && p.all.slice(p.from + 1).every(m => m.role !== 'user') ? F.programNext('How does it work?', p.all) : '';
    if (NEEDS.test(q)) { const t = dataAnswer(p); if (t) return t; } const only = ASKSMODEL.test(q) ? 'question' : TYPED.test(q) ? 'typed' : ''; if (only && (sourceOf(p) || {}).kind === only) return dataAnswer(p); if (FILE.test(q)) { const t = fileAnswer(p); if (t) return t; } if (TYPE.test(q)) return typeAnswer(p); if (CHANGES.test(q)) return changesAnswer(q, p);
    return again(q, p) || example(q, p) || listAnswer(q, p) || calc(q, p) || swap(q, p) || change(q, p) || average(q, p) || printed(q, p);
  };

  /* ---------- the last resort ---------- */
  // words that can be about every program
  const ABOUT = new Set(`a an the and or but for of with about to on from into in by as at that which who when if is are was were be been has have does do did done not no my our your some any each every all one two three me i you we us it its this these those them they there here then than so
    what why how where can could would should will must may might please now again once more less only just also too very really still already same other another different instead without inside outside before after first last next second third new old own
    program code script function functions method class loop loops line lines variable variables value values number numbers list lists array data input inputs output outputs result results file files column columns row rows table name names word words text texts string strings type types error errors message messages comment comments
    many much often any biggest largest highest smallest lowest maximum minimum max min average mean sum total median count length size sort sorted order ordered append insert remove delete replace exchange
    test tests case cases example examples part parts thing things way ways step steps version versions print prints show shows run runs work works use uses used using change changes add adds make makes makes write writes read reads call calls called return returns start starts stop stops end ends need needs take takes give gives get gets put set sets
    try tried check checks explain say says mean means happen happens look looks like long short shorter big small easy hard fast slow good bad better best right wrong safe clean simple empty negative zero true false want know understand possible necessary correct entries entry item items python javascript java node terminal`.split(/\s+/));
  const codeWords = p => new Set((p.code.match(/[A-Za-z]+/g) || []).flatMap(w => [w, ...w.split(/(?=[A-Z])/)]).map(w => w.toLowerCase()));
  // a message about the program: all of its words fit every program or stand in this one, or it points at the program and has one word more
  const aboutIt = (q, p) => {
    const words = (q.replace(/"[^"]*"|'[^']*'|\[[^\]]*\]/g, ' ').toLowerCase().match(/[a-z]+/g) || []), own = codeWords(p), strange = words.filter(w => !ABOUT.has(w) && !own.has(w) && !own.has(w.replace(/s$/, '')));
    // a wish with one word that nobody knows: "Double the numbers"
    if (strange.length === 1 && words.length > 2 && words.length < 7 && !/^(?:who|what|where|when|which|why|how|is|are|does|do|can|did|was|were|tell|explain|define|hi|hello|thanks?)\b/i.test(q) && !/\s[A-Z]/.test(q)) return true;
    return !strange.length || (strange.length < 3 && /\b(?:it|this|that|line \d+|the (?:program|code|function|script|list|loop))\b|^(?:add|append|insert|remove|delete|drop|replace|change|rename|print|call|run|try|test)\b/i.test(q));
  };
  const LOST = /^(?:I see the code, but "|"[^"\n]+" does not stand in my last answer|An example of what\?|That was my whole list\.|I am not sure what |I see the code from before, but this is more)/;
  const works = p => {
    const say = p.rd.rows.filter(r => r.say && !r.imports && !r.note), r = say.find(x => x.deep) || say[0], l = listOf(p), out = [r && `"What does line ${r.a} do?"`, l && l.numbers && '"Try it with [10, 20, 30]"', isPy(p) ? '"What does it print?"' : '"How do I run it?"', '"Add error handling"', '"Write a test for it"', '"Improve it"'];
    return out.filter(Boolean).slice(0, 5);
  };
  F.programStuck = (raw, hist, answer) => {
    const q = String(raw || '').trim().replace(/\s+/g, ' '); if (!q || q.length > 140 || /```/.test(raw)) return ''; const p = K.last(hist || []); if (!p || !/^(?:python|javascript)$/.test(p.lang)) return '';
    if (!F.weakAnswer(answer) && !LOST.test(answer)) return ''; if (p.rd === undefined) p.rd = K.read(p.code, p.lang); if (!p.rd || F.ownSubject(q, p) || !aboutIt(q, p)) return '';
    return `I see the program, but I do not know what to do with "${q.replace(/[.!?]+$/, '')}". Name a part of the program or the result that you want. These work, for example:\n\n${works(p).map(x => `- ${x}`).join('\n')}`;
  };
})();
