/* More changes of a pasted program, for wishes that js/fakellm-code-change.js leaves open: a function that gets its
   value from the person, a result that the caller saves, a check of a table or of its rows, a table in SAP HANA, a web
   service around a function, and streaming for functions, classes and services. */
(() => {
  const F = FakeLLM, X = F.programKit, V = F.changeKit, O = F.programOut; const { close, pieces, and, cap, tick } = F.codeKit;
  const { esc, uniq, kindOf, routesOf, paramsOf, filesOf, insideOf, mainFn, tableOf, target } = X; const { edit, inStyle, addPy, addJs, addArg, shift, top, isDef, asFunction, block, reply } = V;
  const py = p => p.lang === 'python'; const java = p => p.rd.lang === 'java'; const LITERAL = /^(?:-?\d|["'[{]|True\b|False\b)/; const serves = p => ['web', 'mcp', 'page', 'test'].includes(kindOf(p));
  const ownFns = p => p.rd.C.fns.filter(n => !/^_|^main$|^test/.test(n)); const has = (t, n) => new RegExp(`(?<![\\w.])${esc(n)}(?!\\w)`).test(t);
  // the statements at the top that call the function: [{ r: the statement, x: the line with the call }]
  const callsOf = (fn, p) => top(p).filter(r => !isDef(r)).map(r => ({ r, x: [r, ...block(r, p).rows].find(x => new RegExp(`(?<![\\w.])${esc(fn)}\\(`).test(x.t)) })).filter(c => c.x);
  const atEnd = (c, t) => `${c.replace(/\s+$/, '')}\n\n${/^(?:def|class|@|async def)\b/m.test(c) ? '\n' : ''}${t}`;

  /* ---------- the value comes from the person ---------- */
  const label = n => (n.length < 3 ? n : cap(n.replace(/_/g, ' ')));
  const fromFile = n => `with open("${n}.json", encoding="utf-8") as f:\n    ${n} = json.load(f)`;
  // how a value is asked for, made of an example of it: 7 gives int(input("n: ")), a list of rows comes from a file
  const HALF = /^(?:[abxy]|\w*(?:price|amount|value|sum|rate|width|height|length|weight|temperature|celsius|fahrenheit|km|miles|euros?|dollars?|discount|tax))$/i;
  const reads = (n, v, whole) => {
    if (/^-?\d+$/.test(v) && !(whole === false && HALF.test(n))) return { t: `${n} = int(input("${label(n)}: "))`, num: 'int' }; if (/^-?\d*\.?\d+$/.test(v)) return { t: `${n} = float(input("${label(n)}: "))`, num: 'float' }; if (/^["']/.test(v)) return { t: `${n} = input("${label(n)}: ")` };
    const l = /^\[([\s\S]*)\]$/.exec(v); if (/^\{/.test(v) || (l && /^\s*[[{(]/.test(l[1]))) return { t: fromFile(n), file: n }; if (!l || !l[1].trim()) return null;
    if (/^\s*["']/.test(l[1])) return { t: `${n} = [x.strip() for x in input("${label(n)}, with commas in between: ").split(",")]`, list: 'texts' }; const kind = /\./.test(l[1]) ? 'float' : 'int';
    return { t: `${n} = [${kind}(x) for x in input("${label(n)}, with spaces in between: ").split()]`, num: kind, list: 'numbers' };
  };
  const askNotes = l => { const num = l.find(x => x.num), file = l.find(x => x.file), list = l.find(x => x.list); return [num && `\`input\` always gives a text. \`${num.num}(…)\` makes a number of it, and stops with a \`ValueError\` when somebody types a letter.`, list && `\`split\` cuts the line into its parts, so one line is enough for all ${list.list}.`, file && `Nobody types ${tick(file.file)} at a prompt, it has too many values. So it comes from the file ${tick(`${file.file}.json`)}.`]; };
  const asked = (p, E, l) => reply(`Here is the program that ${l.every(x => x.file) ? 'reads its values from a file' : 'asks the person'}`, p, l.some(x => x.file) ? addPy(E.done(), 'import json') : E.done(), askNotes(l));
  // JavaScript: the values in the only call at the top come from the person
  const askJs = p => {
    if (serves(p) || /\brequire\(|\bdocument\.|\bwindow\.|\bcds\b|sap\.ui|readline|process\.argv/.test(p.code)) return '';
    const fn = mainFn(p), uses = fn ? callsOf(fn, p) : [];
    if (uses.length !== 1 || uses[0].r !== uses[0].x) return '';
    const E = edit(p.code), { r } = uses[0], raw = E.raw(r), i = raw.search(new RegExp(`(?<![\\w.])${esc(fn)}\\(`)) + fn.length;
    const args = pieces(raw.slice(i + 1, close(raw, i))).map(x => x.trim()), ps = paramsOf(fn, p).slice(0, args.length);
    if (!args.length || args.length !== ps.length || args.length > 3 || !args.every(x => /^(?:-?\d[\d.]*|"[^"]*"|'[^']*')$/.test(x))) return '';
    const number = args.some(x => /^-?\d/.test(x)), read = (x, k) => (/^-?\d/.test(x) ? `const ${ps[k].n} = Number(await rl.question('${label(ps[k].n)}: '));` : `const ${ps[k].n} = await rl.question('${label(ps[k].n)}: ');`);
    if (ps.some(x => new RegExp(`\\b(?:const|let|var) ${esc(x.n)}\\b`).test(p.code))) return '';
    const lines = ['const rl = createInterface({ input: process.stdin, output: process.stdout });', ...args.map(read), 'rl.close();'];
    E.put(r, `${inStyle(p, lines.join('\n'))}\n${raw.slice(0, i + 1)}${ps.map(x => x.n).join(', ')}${raw.slice(close(raw, i))}`);
    return reply('Here is the program that asks the person', p, addJs(E.done(), 'createInterface', 'node:readline/promises'), [
      '`rl.question` waits until the person has pressed Enter. `rl.close()` is important: without it the program does not end.',
      number && '`Number(…)` makes a number of the text. When somebody types letters, it gives `NaN`, and `Number.isNaN(value)` finds that.']);
  };
  // the values in the query of an HTTP call: params={"status": "open"}
  const askParams = p => {
    const r = top(p).find(x => /\brequests\.get\(/.test(x.t) && /\bparams\s*=\s*\{/.test(x.t)); if (!r) return '';
    const E = edit(p.code), raw = E.raw(r), i = raw.indexOf('{', raw.search(/\bparams\s*=/)), inside = raw.slice(i + 1, close(raw, i));
    const l = pieces(inside).map(x => /^\s*["'](\w+)["']\s*:\s*(["'][^"']*["']|-?\d[\d.]*)\s*$/.exec(x)); if (!l.length || l.length > 3 || l.some(x => !x || new RegExp(`(?<![\\w."'])${esc(x[1])}(?![\\w"'])`).test(p.code))) return '';
    E.put(r, `${l.map(x => `${E.pad(r)}${x[1]} = input("${label(x[1])}: ")`).join('\n')}\n${raw.slice(0, i + 1)}${l.map(x => `"${x[1]}": ${x[1]}`).join(', ')}${raw.slice(close(raw, i))}`);
    return reply('Here is the program that asks the person', p, E.done(), [`The address stays as it is. What a person wants to change is the search: ${and(l.map(x => tick(x[1])))}.`]);
  };
  const withAsk = p => {
    if (!py(p)) return askJs(p); if (serves(p) || p.rd.C.cls.length || /\binput\(|sys\.argv|argparse/.test(p.code)) return ''; const fn = mainFn(p), E = edit(p.code); if (!fn) return askAtTop(p, E); const head = insideOf(fn, p); if (!head || /^async /.test(head.head.t)) return '';
    const ps = paramsOf(fn, p).filter(x => !x.value); if (!ps.length || ps.length > 3) return ''; const a = O.argsFor(fn, p); if (a && (a.error || /function|generator|coroutine/.test(a.type || ''))) return ''; const uses = callsOf(fn, p); if (uses.length > 1) return '';
    if (/client|session|conn|cursor|callback|func|\bfn\b/.test(ps.map(x => x.n).join(' '))) return ''; const l = ps.map((x, i) => reads(x.n, a && a.args ? a.args[i] : X.sample(x.n, x.type, false), /even|odd|prime|gcd|lcm|fib|fact|range|digit/i.test(fn) || /^int/.test(x.type))); if (l.some(x => !x)) return ''; const sorted = /binary/i.test(fn) && l.find(x => x.list); if (sorted) sorted.t = sorted.t.replace(/= \[([\s\S]*)\]$/, '= sorted($1)');
    if (!uses.length) { const call = `${fn}(${ps.map(x => x.n).join(', ')})`; const c = atEnd(E.done(), `${l.map(x => x.t).join('\n')}\n${a && a.value === 'None' ? call : `print(${call})`}`); return reply(`Here is the program that ${l.every(x => x.file) ? 'reads its values from a file' : 'asks the person'}`, p, l.some(x => x.file) ? addPy(c, 'import json') : c, askNotes(l)); }
    // the values in the call that stands there are replaced by the names
    const { r, x } = uses[0]; let raw = E.raw(x); const i = raw.search(new RegExp(`(?<![\\w.])${esc(fn)}\\(`)) + fn.length, args = pieces(raw.slice(i + 1, close(raw, i))).map(y => y.trim()); const out = [], loop = /^for (\w+) in /.exec(r.t);
    for (let k = 0; k < ps.length; k++) {
      const n = ps[k].n, at = args.findIndex((y, j) => (j === k && !/^\w+\s*=(?!=)/.test(y)) || new RegExp(`^${esc(n)}\\s*=(?!=)`).test(y)); if (at < 0) return ''; const v = args[at].replace(/^\w+\s*=(?!=)\s*/, '');
      if (LITERAL.test(v)) { const y = reads(n, v); if (!y) return ''; out.push(y); args[at] = n; continue; } const d = top(p).find(y => target(y) === v && LITERAL.test(y.t.replace(/^\w+\s*(?::[^=]+)?=\s*/, '')));
      if (d) { const y = reads(v, d.t.replace(/^\w+\s*(?::[^=]+)?=\s*/, '')); if (!y) return ''; E.put(block(d, p), y.t); out.push({ ...y, t: '' }); continue; } if (loop && loop[1] === v && block(r, p).rows.length === 1) { out.push(l[k]); args[at] = n; continue; } return '';
    }
    raw = `${raw.slice(0, i + 1)}${args.join(', ')}${raw.slice(close(raw, i))}`; const lines = out.map(y => y.t).filter(Boolean).join('\n'); if (loop && r !== x) { E.put(block(r, p), `${lines}\n${shift(raw.split('\n').map(y => y.trim()).join('\n'), '')}`); } else { if (lines) E.above(r, shift(lines, E.pad(x === r ? r : x))); E.put(x, raw); } return asked(p, E, out);
  };
  // without a function: the end of the only range, or the only value that stands in the program
  const askAtTop = (p, E) => {
    const calls = ['llm', 'rag'].includes(kindOf(p)); if (!calls && !['other', 'algo', 'sort'].includes(kindOf(p))) return ''; const ranges = [...p.code.matchAll(/\brange\(\s*(?:(\d+)\s*,\s*)?(\d+)\s*\)/g)]; const l = top(p).filter(r => !isDef(r) && /^\w+\s*=\s*(?:-?\d|["']|\[\s*[^\]\s])/.test(r.t) && !/\bfor\b/.test(r.t));
    if (calls && !(l.length === 1 && /^\w+\s*=\s*["']/.test(l[0].t) && !/model|system|role|url|key|path|name/i.test(target(l[0])))) return ''; if (l.length === 1) { const n = target(l[0]), v = l[0].t.replace(/^\w+\s*=\s*/, ''); const y = reads(n, v); if (!y) return ''; E.put(block(l[0], p), y.t); return asked(p, E, [y]); } if (l.length || ranges.length !== 1) return '';
    const [all, from] = ranges[0], r = top(p).find(x => p.code.split('\n').slice(x.a - 1, block(x, p).b).join('\n').includes(all)); if (!r) return ''; const n = has(p.code, 'n') ? 'limit' : 'n', x = p.rd.rows.find(y => y.t.includes(all)); if (!x) return ''; const ask = `${n} = int(input("${from ? 'Up to which number? ' : 'How many? '}"))`; const text = E.raw(x).replace(all, () => (from ? `range(${from}, ${n} + 1)` : `range(${n})`));
    if (x === r) E.put(r, `${ask}\n${text}`); else { E.above(r, ask); E.put(x, text); } return reply('Here is the program that asks the person', p, E.done(), ['`input` always gives a text. `int(…)` makes a number of it, and stops with a `ValueError` when somebody types a letter.', from && `\`range\` stops before its end, so \`${n} + 1\` is needed for the last number.`]);
  };

  /* ---------- the caller saves the result ---------- */
  const withCallerSave = (q0, p) => {
    const fn = mainFn(p); if (!py(p) || !fn || serves(p) || p.rd.C.cls.length || callsOf(fn, p).length) return ''; const a = O.argsFor(fn, p); if (!a || a.error || !a.args || a.value === undefined || a.value === 'None' || /function|generator|coroutine/.test(a.type || '')) return '';
    const given = /[\w-]+\.\w{2,4}\b/.exec(q0), json = given ? /json$/.test(given[0]) : /json/i.test(q0) || /^[[{]/.test(a.value); const file = given ? given[0] : `result.${json ? 'json' : 'txt'}`; const ps = paramsOf(fn, p).filter(x => !x.value); const long = a.args.some(x => x.length > 40);
    if (/binary/i.test(fn)) a.args = a.args.map(x => (/^\[[-\d., ]+\]$/.test(x) ? `[${pieces(x.slice(1, -1)).map(Number).sort((y, z) => y - z).join(', ')}]` : x)); const wide = (n, v) => (n.length + v.length < 80 || !/^\[/.test(v) ? `${n} = ${v}` : `${n} = [\n${pieces(v.slice(1, -1)).map(x => `    ${x.trim()},`).join('\n')}\n]`); const lines = long ? `${ps.map((x, i) => wide(x.n, a.args[i])).join('\n')}\n` : ''; const c = atEnd(p.code, `${lines}result = ${fn}(${long ? ps.map(x => x.n).join(', ') : a.args.join(', ')})\n\nwith open("${file}", "w", encoding="utf-8") as f:\n    ${json ? 'json.dump(result, f, ensure_ascii=False, indent=2)' : 'print(result, file=f)'}`);
    return reply(`Here is the program with a call that saves its result in ${tick(file)}`, p, json ? addPy(c, 'import json') : c, [`${tick(fn)} only gives its result back, so the place for saving is behind the call.`, `The value${a.args.length > 1 ? 's' : ''} in the call ${a.args.length > 1 ? 'are examples' : 'is an example'}: put in your own.`, `The function itself stays as it is. That is good, because another program may need the result without a file.`]);
  };

  /* ---------- a check of what comes in ---------- */
  const SET = l => `{${l.map(x => `"${x}"`).join(', ')}}`;
  // the columns of a table that the program takes from its file. Columns that it makes itself do not count
  const columnsOf = p => {
    // a chain over several lines counts as one line
    const c = p.code.replace(/\n\s*(?=\.\w)/g, ''), m = /^\s*(\w+)\s*=\s*(?:pd|pandas)\.read_(?:csv|excel|json|parquet)\(/m.exec(c); if (!m) return null; const v = m[1], out = [], made = [...c.matchAll(new RegExp(`\\b${v}\\[\\s*["']([^"']+)["']\\s*\\]\\s*=(?!=)`, 'g'))].map(x => x[1]);
    [...c.matchAll(new RegExp(`\\b${v}\\[\\s*["']([^"']+)["']\\s*\\]`, 'g'))].forEach(x => out.push(x[1])); [...c.matchAll(new RegExp(`\\b${v}\\[\\s*\\[([^\\]]+)\\]\\s*\\]`, 'g'))].forEach(x => out.push(...[...x[1].matchAll(/["']([^"']+)["']/g)].map(y => y[1])));
    [...c.matchAll(new RegExp(`\\b${v}\\b[^\\n]*\\.groupby\\(([^)]*)\\)(?:\\[\\s*["']([^"']+)["']\\s*\\])?(?:\\.agg\\(([\\s\\S]*?)\\)(?=\\s*(?:\\.|\\n|$)))?`, 'g'))].forEach(x => { out.push(...[...x[1].matchAll(/["']([^"']+)["']/g)].map(y => y[1])); if (x[2]) out.push(x[2]); out.push(...[...String(x[3] || '').matchAll(/=\s*\(\s*["']([^"']+)["']/g)].map(y => y[1])); });
    const first = made.filter(n => !new RegExp(`\\b${v}\\[\\s*["']${esc(n)}["']\\s*\\]\\s*=[^\\n]*\\b${v}\\[\\s*["']${esc(n)}["']`).test(c)); const number = [...c.matchAll(/\)\[\s*["']([^"']+)["']\s*\]\.(?:sum|mean|median)\(|\(\s*["']([^"']+)["']\s*,\s*["'](?:sum|mean|median)["']/g)].map(x => x[1] || x[2]).find(n => !first.includes(n)); return { v, number, cols: uniq(out).filter(n => !first.includes(n)) };
  };
  const withTableCheck = p => {
    if (!py(p)) return ''; const E = edit(p.code), file = filesOf(p)[0] || 'the file', stop = (r, m) => (r.deep && p.rd.C.fns.length ? `raise ValueError(${m})` : `raise SystemExit(${m})`); const say = `f"These columns are missing in ${file}: {', '.join(sorted(missing))}"`; const t = columnsOf(p);
    if (t && t.cols.length) { const r = p.rd.rows.find(x => new RegExp(`^${t.v}\\s*=\\s*(?:pd|pandas)\\.read_`).test(x.t)); if (!r) return ''; E.below(r, shift(`missing = ${SET(t.cols)} - set(${t.v}.columns)\nif missing:\n    ${stop(r, say)}`, E.pad(r))); return reply('Here is the program with a check of the table', p, E.done(), ['The program says at once which columns are missing. Without the check pandas stops later with a `KeyError`, somewhere in the middle.', t.number && `A text in a column of numbers is the next trap: ${tick(`pd.to_numeric(${t.v}["${t.number}"], errors="coerce")`)} turns it into an empty value.`]); }
    // csv.DictReader gives one dictionary for each row
    const loop = p.rd.rows.find(x => /^for \w+ in (?:csv\.)?DictReader\(/.test(x.t)) || null, named = p.rd.rows.find(x => /^\w+\s*=\s*(?:csv\.)?DictReader\(/.test(x.t)); if (!loop && !named) return ''; const name = named ? target(named) : 'reader', row = loop ? /^for (\w+)/.exec(loop.t)[1] : (new RegExp(`\\bfor (\\w+) in ${name}\\b`).exec(p.code) || [])[1]; if (!row) return '';
    const keys = uniq([...p.code.matchAll(new RegExp(`\\b${row}\\[["']([^"']+)["']\\]`, 'g'))].map(m => m[1])); if (!keys.length) return ''; const check = pad => shift(`missing = ${SET(keys)} - set(${name}.fieldnames or [])\nif missing:\n    ${stop(loop || named, say)}`, pad);
    if (named) E.below(named, check(E.pad(named))); else { const raw = E.raw(loop), m = /((?:csv\.)?DictReader\()/.exec(raw), i = m.index + m[0].length - 1, j = close(raw, i), pad = E.pad(loop); E.put(loop, `${pad}reader = ${raw.slice(m.index, j + 1)}\n${check(pad)}\n${raw.slice(0, m.index)}reader${raw.slice(j + 1)}`); }
    return reply('Here is the program with a check of the file', p, E.done(), ['`fieldnames` holds the names from the first line of the file. So the program says at once what is missing, and not after half of the rows.', /\b(?:float|int)\(/.test(p.code) && 'An amount such as `1.250,00` still stops it, because `float` knows only the point.']);
  };
  // a function that works on rows, or on one number
  const withRowCheck = p => {
    if (!py(p) || serves(p)) return ''; const E = edit(p.code); let n = 0, has2 = null;
    ownFns(p).slice(0, 4).forEach(fn => {
      const f = insideOf(fn, p); if (!f || !f.body.length) return; const body = f.body.map(r => r.t).join('\n'); const old = f.body.findIndex(r => /^if .+:$/.test(r.t) && f.body[f.body.indexOf(r) + 1] && /^raise /.test(f.body[f.body.indexOf(r) + 1].t)); if (old >= 0) { has2 = has2 || { r: f.body[old], fn }; return; }
      paramsOf(fn, p).forEach(x => {
        const v = (new RegExp(`\\bfor (\\w+) in ${esc(x.n)}\\b(?!\\.)`).exec(body) || [])[1], pad = E.pad(f.body[0]); const keys = v ? uniq([...body.matchAll(new RegExp(`\\b${v}\\[["']([^"']+)["']\\]`, 'g'))].map(m => m[1])) : [];
        if (keys.length) { E.above(f.body[0], shift(inStyle(p, keys.length > 1 ? `for ${v} in ${x.n}:\n    missing = ${SET(keys)} - ${v}.keys()\n    if missing:\n        raise ValueError(f"{', '.join(sorted(missing))} is missing in {${v}}")` : `for ${v} in ${x.n}:\n    if "${keys[0]}" not in ${v}:\n        raise ValueError(f"${keys[0]} is missing in {${v}}")`), pad)); n = 1; return; }
        if (!v && new RegExp(`(?<![\\w.])${esc(x.n)}\\s*(?:>=|<=|<|>|[-+*/%])\\s*\\d`).test(body) && !/["']/.test(x.value || '')) { E.above(f.body[0], shift(inStyle(p, `if not isinstance(${x.n}, (int, float)):\n    raise TypeError("${x.n} must be a number")`), pad)); n = 2; }
      });
    });
    if (n) return reply('Here is the program with a check of the input', p, E.done(), [n === 1 ? 'The message shows the whole entry, so you find it at once. Without the check a `KeyError` names only the missing word.' : 'Without the check a text such as `"80"` stops the function with a message about `>=` that nobody understands.', 'The caller decides what happens then: `try: … except ValueError as error: …`'.replace('ValueError', n === 1 ? 'ValueError' : 'TypeError')]);
    return has2 ? `${tick(has2.fn)} checks its input already, in line ${has2.r.a}: ${tick(has2.r.head)}.` : '';
  };
  // a question that goes to a model: an empty one costs tokens and brings nothing
  const withTextCheck = p => {
    if (!['llm', 'rag', 'agent'].includes(kindOf(p)) || serves(p) || p.rd.C.cls.length) return '';
    const js = !py(p), E = edit(p.code); let n = '';
    ownFns(p).slice(0, 3).forEach(fn => {
      const f = insideOf(fn, p); if (!f || !f.body.length) return;
      const body = f.body.map(r => r.t).join('\n'), x = paramsOf(fn, p).find(y => !y.value && /^(?:question|query|prompt|text|message|ticket|topic|content|review|email|letter|q|user_input|userInput)$/i.test(y.n));
      if (!x || new RegExp(`\\b(?:not|len\\(|!)\\s*${esc(x.n)}\\b|\\b${esc(x.n)}\\.(?:strip|trim)\\(`).test(body)) return;
      const lines = js ? `if (!${x.n}?.trim()) throw new Error('${x.n} must not be empty');\nif (${x.n}.length > 20000) throw new Error('${x.n} is too long');` : `if not ${x.n}.strip():\n    raise ValueError("${x.n} must not be empty")\nif len(${x.n}) > 20_000:\n    raise ValueError("${x.n} is too long")`;
      const doc = p.rd.rows.find(r => r.note && r.a > f.head.a && r.b < f.body[0].a), t = shift(inStyle(p, lines), E.pad(f.body[0]));
      if (doc) E.below(doc, t); else E.above(f.body[0], t); n = n || x.n;
    });
    return n && reply('Here is the program with a check of the input', p, E.done(), [
      `An empty ${tick(n)} costs a call and brings nothing. A very long one costs much: 20,000 characters are about 5,000 tokens.`,
      `The caller decides what happens then: ${tick(js ? 'try { … } catch (error) { … }' : 'try: … except ValueError as error: …')}`]);
  };
  // a web service with pydantic: the rule stands beside the type of the field
  const withFieldCheck = p => {
    if (!py(p) || kindOf(p) !== 'web' || !/\bBaseModel\b/.test(p.code)) return '';
    const E = edit(p.code), notes = []; let n = 0;
    p.rd.rows.forEach(r => {
      const m = r.field && /^(\w+)\s*:\s*(str|int|float)$/.exec(r.t); if (!m) return;
      const rule = m[2] === 'str' ? `min_length=1, max_length=${/text|question|prompt|content|message|description/.test(m[1]) ? 4000 : 200}` : /amount|price|quantity|count|size|stock|total|number|days|k$/.test(m[1]) ? 'gt=0' : '';
      if (!rule) return; E.put(r, `${E.raw(r)} = Field(${rule})`); n++; notes.push(m[2]);
    });
    if (!n) return '';
    let c = E.done(); c = /^from pydantic import [^\n(]*$/m.test(c) ? (/^from pydantic import[^\n]*\bField\b/m.test(c) ? c : c.replace(/^(from pydantic import [^\n]*)$/m, '$1, Field')) : addPy(c, 'from pydantic import Field');
    return reply('Here is the service with checks of its input', p, c, [
      'The rules stand beside the types, so no route needs an `if`. For wrong data FastAPI answers with **422** by itself and names the field.',
      notes.includes('str') && '`min_length=1` refuses an empty text, `max_length` a very long one.', notes.some(x => x !== 'str') && '`gt=0` means greater than 0. `ge=0` would also allow the 0.']);
  };
  const withInputCheck = p => (/\b(?:int|float)\(\s*input\(/.test(p.code) ? F.programChange('Add error handling', p) : withTableCheck(p) || withRowCheck(p));

  /* ---------- a table goes to SAP HANA ---------- */
  const HANA = 'connection = dataframe.ConnectionContext(\n    address=os.environ["HANA_HOST"],\n    port=443,\n    user=os.environ["HANA_USER"],\n    password=os.environ["HANA_PASSWORD"],\n)';
  const withHanaTable = p => {
    const c = p.code; if (!py(p) || kindOf(p) !== 'table' || /ConnectionContext\(|dbapi\.connect\(/.test(c)) return ''; const t = columnsOf(p), g = tableOf(p), r = g && p.rd.rows.find(x => /\.groupby\(/.test(x.t) && !/^print\(/.test(x.t)); const inPrint = g && !r && top(p).find(x => /^print\([\s\S]*\.groupby\(/.test(x.t)); if (!t && !r) return '';
    const E = edit(c); let v = r ? target(r) : t.v, series = Boolean(r) && g.how !== 'agg' && Boolean(g.col) && !/as_index\s*=\s*False|reset_index/.test(r.t); if (r && (r.deep || !v)) return '';
    if (inPrint) { const raw = E.raw(inPrint), i = raw.indexOf('('), j = close(raw, i); v = 'result'; if (has(c, v)) return ''; E.put(inPrint, `${v} = ${raw.slice(i + 1, j)}\nprint(${v})`); series = Boolean(g.col) && g.how !== 'agg'; }
    const file = (filesOf(p)[0] || 'data').replace(/^.*\/|\.\w+$/g, ''); const name = (g ? `${g.col || file}_BY_${g.by.join('_')}` : file).replace(/\W+/g, '_').toUpperCase(); // a month such as 2026-12 is an object of pandas that SAP HANA does not know
    const month = (/\[["'](\w+)["']\]\s*=[^\n]*\.to_period\(/.exec(c) || [])[1], asText = month && !series && g && g.by.includes(month); const done = atEnd(E.done(), `${asText ? `${v}["${month}"] = ${v}["${month}"].astype(str)\n` : ''}${HANA}\ndataframe.create_dataframe_from_pandas(\n    connection, ${v}${series ? '.reset_index()' : ''}, "${name}", force=True\n)`);
    return reply(`Here is the program that also saves the table in SAP HANA, as ${tick(name)}`, p, addPy(addPy(done, 'import os'), 'from hana_ml import dataframe'), ['It needs one more package: `pip install hana-ml`.', '`force=True` replaces the table when it exists already. `append=True` adds the rows to it.', series && '`reset_index()` makes a normal column of the names of the groups.', asText && `SAP HANA has no type for the months of pandas, so ${tick(month)} becomes a text such as \`2026-12\`.`, 'The address and the user come from environment variables, so no password stands in the program.']);
  };

  /* ---------- a web service around a function ---------- */
  const typeOf = (v, said) => (/^(?:int|float|str|bool|list|dict)\b/.test(said || '') ? said : /^-?\d+$/.test(v) ? 'int' : /^-?\d*\.\d+$/.test(v) ? 'float' : /^(?:True|False)$/.test(v) ? 'bool' : /^\[\s*\{/.test(v) ? 'list[dict]' : /^\[\s*["']/.test(v) ? 'list[str]' : /^\[/.test(v) ? 'list[float]' : /^\{/.test(v) ? 'dict' : 'str');
  const slug = n => n.replace(/_/g, '-'), camel = n => n.replace(/(?:^|_)(\w)/g, (x, a) => a.toUpperCase());
  const withService = (q0, p) => {
    if (serves(p) || java(p) || /\bdocument\.|\bwindow\.|addEventListener|sap\.ui\.define|\bcds\b/.test(p.code)) return ''; const bodyOf = n => (insideOf(n, p) || { body: [] }).body.map(r => r.t).join('\n'); const all = ownFns(p).filter(n => { const f = insideOf(n, p); return f && !f.head.deep && (!py(p) || !/^async /.test(f.head.t)) && !/^(?:async )?def |^return (?:async )?(?:function|\([^)]*\) =>)/m.test(bodyOf(n)); }); const names = all.filter(n => !all.some(m => m !== n && new RegExp(`(?<![\\w.])${esc(n)}\\(`).test(bodyOf(m)))).slice(0, 3); if (ownFns(p).length && !names.length) return '';
    if (!py(p)) {
      if (!names.length) return ''; const E = edit(p.code); top(p).filter(r => !isDef(r) && names.some(n => new RegExp(`(?<![\\w.])${esc(n)}\\(`).test(p.code.split('\n').slice(r.a - 1, block(r, p).b).join('\n')))).forEach(r => E.cut(block(r, p)));
      const routes = names.map(n => { const f = insideOf(n, p), ps = paramsOf(n, p).map(x => x.n), wait = /^(?:export )?(?:const \w+ = )?async\b/.test(f.head.t); return `app.post('/${slug(n.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase())}', ${wait ? 'async ' : ''}(req, res) => {\n  res.json({ result: ${wait ? 'await ' : ''}${n}(${ps.map(x => `req.body.${x}`).join(', ')}) });\n});`; }).join('\n\n');
      const rest = E.done(); return reply('Here is the program as a web service', p, addJs(`${rest}\n\n${inStyle(p, `const app = express();\napp.use(express.json());\n\n${routes}\n\napp.listen(process.env.PORT || 3000);`)}`, 'express', 'express', true), ['It needs one package: `npm install express`. Start it with `node main.js`.', `${tick('express.json()')} reads the JSON of the request, so the values stand in ${tick('req.body')}.`]);
    }
    const flask = /\bflask\b/i.test(q0); const f = names.length ? null : asFunction(p); if (!names.length && !f) return ''; const E = edit(p.code); let base, list;
    if (f) { base = `${f.head ? `${f.head}\n\n\n` : ''}${f.code}`; list = [{ n: f.name, ps: f.params.map(x => ({ n: x.n, t: typeOf(x.v, ''), fixed: x.n === 'path' ? x.v : '' })), text: true, raises: false, table: kindOf(p) === 'table' && (tableOf(p) ? (tableOf(p).how === 'agg' ? '.to_dict(orient="records")' : '.to_dict()') : '') }]; } else {
      // calls at the end of the file would run when the service starts
      const cut = top(p).filter(r => !isDef(r) && (/^if __name__/.test(r.t) || names.some(n => new RegExp(`(?<![\\w.])${esc(n)}\\(`).test(block(r, p).text)))); const gone = cut.map(target).filter(Boolean); top(p).filter(r => !isDef(r) && !cut.includes(r) && gone.some(g => has(block(r, p).text, g))).forEach(r => cut.push(r)); cut.forEach(r => E.cut(block(r, p))); base = E.done();
      list = names.map(n => { const a = O.argsFor(n, p), ps = paramsOf(n, p); let k = -1; return { n, ps: ps.map(x => { if (!x.value) k++; return { n: x.n, value: x.value, t: !x.type && !(a && a.args) && new RegExp(`\\bnp\\.[\\w.]+\\([^)]*\\b${esc(x.n)}\\b`).test(bodyOf(n)) ? 'list[float]' : typeOf(x.value || (a && a.args && a.args[k]) || X.sample(x.n, x.type, false), x.type) }; }), raises: /\braise (?:ValueError|TypeError)/.test(insideOf(n, p).body.map(r => r.t).join('\n')), none: a && a.value === 'None' }; });
    }
    list.forEach(x => { x.free = x.ps.filter(y => !y.fixed); }); const many = x => (x.text && x.free.length > 0) || x.free.some(y => /list|dict/.test(y.t) || /^(?:text|prompt|question|message|content|query)$/.test(y.n)); const writes = x => /save|create|train|delete|update|insert|write|send|store/i.test(x.n); const call = (x, from) => `${x.n}(${x.ps.map(y => y.fixed || from(y)).join(', ')})${x.table || ''}`; const parts = [];
    const guard = (x, line, err) => (x.raises ? `    try:\n        ${line}\n    except (TypeError, ValueError) as error:\n        ${err}` : `    ${line}`);
    list.forEach(x => {
      if (flask) { parts.push(`@app.post("/${slug(x.n)}")\ndef ${x.n}_route():\n    data = request.get_json()\n${guard(x, `return jsonify({"result": ${call(x, y => (y.value ? `data.get("${y.n}", ${y.value})` : `data["${y.n}"]`))}})`, 'return jsonify({"error": str(error)}), 400')}`); return; }
      if (many(x)) { const cls = `${camel(x.n)}Input`; parts.push(`class ${cls}(BaseModel):\n${x.free.map(y => `    ${y.n}: ${y.t}${y.value ? ` = ${y.value}` : ''}`).join('\n')}`, `@app.post("/${slug(x.n)}")\ndef ${x.n}_route(body: ${cls}):\n${guard(x, `return {"result": ${call(x, y => `body.${y.n}`)}}`, 'raise HTTPException(400, str(error))')}`); } else parts.push(`@app.${writes(x) ? 'post' : 'get'}("/${slug(x.n)}")\ndef ${x.n}_route(${x.free.map(y => `${y.n}: ${y.t}${y.value ? ` = ${y.value}` : ''}`).join(', ')}):\n${guard(x, `return {"result": ${call(x, y => y.n)}}`, 'raise HTTPException(400, str(error))')}`);
    });
    const code = `${base}\n\n\n${flask ? 'app = Flask(__name__)' : 'app = FastAPI()'}\n\n\n${parts.join('\n\n\n')}`; const add = flask ? ['from flask import Flask, jsonify, request'] : [`from fastapi import FastAPI${list.some(x => x.raises) ? ', HTTPException' : ''}`, list.some(many) && 'from pydantic import BaseModel'].filter(Boolean);
    const first = list[0]; return reply('Here is the program as a web service', p, add.reduce(addPy, code), [flask ? 'It needs the package `flask`: `pip install flask`. Start it with `flask --app main run`.' : 'It needs two packages: `pip install fastapi uvicorn`. Start it with `uvicorn main:app --reload`, and try it at http://127.0.0.1:8000/docs.', `${and(list.map(x => tick(`${flask || many(x) || writes(x) ? 'POST' : 'GET'} /${slug(x.n)}`)))} ${list.length > 1 ? 'answer' : 'answers'} with the result as JSON${!flask && !many(first) && !writes(first) && first.free.some(y => !y.value) ? `, for example \`/${slug(first.n)}?${first.free.filter(y => !y.value).map(y => `${y.n}=${/int|float/.test(y.t) ? 7 : 'Asha'}`).join('&')}\`` : ''}.`, first.table && 'A table cannot go out as it is: `to_dict` makes a dictionary of it.', first.raises && 'A wrong value gives the status 400 with the text of the error.', 'Everybody who knows the address can call it. Before others use it, say "Add a login".']);
  };

  /* ---------- streaming inside of functions, classes and services ---------- */
  // one call of a model: how it streams, and what one piece holds
  const CALL = /^(?:(\w+)\s*=\s*|return\s+(?:\{[^{}]*?:\s*|jsonify\(\{[^{}]*?:\s*)?|print\()?(await )?([\w.]+)\.(ainvoke|invoke|create|run|arun)\(/;
  const pyCall = (r, p) => {
    const L = E0(p), pad0 = L.pad(r), full = L.raw(r).split('\n').map(l => (l.startsWith(pad0) ? l.slice(pad0.length) : l)).join('\n'); const m = CALL.exec(full); if (!m) return null; const obj = m[3], fn = m[4]; const kind = fn === 'create' ? (/completions$/.test(obj) ? 'openai' : /messages$/.test(obj) ? 'claude' : '') : /run$/.test(fn) ? (/service|orchestrat/i.test(obj) ? (/template_values/.test(r.t) ? 'sap1' : 'sap2') : '') : /llm|model|chain|chat/i.test(obj) ? 'lc' : ''; if (!kind || /agent|graph|retriever/i.test(obj)) return null;
    const i = m[0].length - 1, j = close(full, i); if (j < 0) return null; const args = full.slice(i + 1, j), rest = full.slice(j + 1); const wait = Boolean(m[2]); const w = wait ? 'async ' : ''; const add = x => (!args.trim() ? x : /\n\s*$/.test(args) ? `${args.replace(/,?\s*$/, '')},\n    ${x},\n` : `${args.replace(/,\s*$/, '')}, ${x}`);
    const body = give => (kind === 'lc' ? `${w}for piece in ${obj}.${wait ? 'a' : ''}stream(${args}):\n    ${give(/StrOutputParser/.test(p.code) ? 'piece' : 'piece.content')}` : kind === 'openai' ? `${w}for chunk in ${wait ? 'await ' : ''}${obj}.create(${add('stream=True')}):\n    if chunk.choices and chunk.choices[0].delta.content:\n        ${give('chunk.choices[0].delta.content').replace(/\n/g, '\n        ')}` : kind === 'claude' ? `${w}with ${obj}.stream(${args}) as stream:\n    ${w}for piece in stream.text_stream:\n        ${give('piece').replace(/\n/g, '\n        ')}` : `for chunk in ${obj}.stream(${args}):\n    ${give(kind === 'sap1' ? 'chunk.orchestration_result.choices[0].delta.content or ""' : 'chunk.final_result.choices[0].delta.content or ""')}`);
    return { v: m[1] || '', back: /^return/.test(r.t), rest, body, wait, kind, obj };
  };
  const TEXTOF = '(?:\\.choices\\[0\\]\\.message\\.content|\\.content(?:\\[0\\]\\.text)?|\\.(?:final_result|orchestration_result|module_results\\.llm)\\.choices\\[0\\]\\.message\\.content)?';
  const streamFunction = p => {
    if (!py(p) || kindOf(p) === 'test') return ''; const C = p.rd.C; let hit = null; p.rd.rows.forEach((r, i) => { if (!r.deep || r.note || r.field) return; const c = pyCall(r, p); if (c) hit = hit ? 'many' : { r, i, c }; }); if (!hit || hit === 'many') return ''; const { r, i, c } = hit;
    let h = i - 1; while (h >= 0 && !(p.rd.rows[h].deep < r.deep && /^(?:async )?def /.test(p.rd.rows[h].t))) { if (p.rd.rows[h].deep < r.deep && /^(?:for|while|try|with|if)\b/.test(p.rd.rows[h].t)) return ''; h--; } if (h < 0) return ''; const head = p.rd.rows[h], fn = /def (\w+)/.exec(head.t)[1]; const later = []; for (let k = i + 1; p.rd.rows[k] && p.rd.rows[k].deep > head.deep; k++) later.push(p.rd.rows[k]);
    if (later.some(x => x.deep !== r.deep)) return ''; const got = c.v && later.find(x => new RegExp(`^\\w+\\s*=\\s*${esc(c.v)}${TEXTOF}$`).test(x.t)), text = got ? target(got) : c.v, last = later[later.length - 1], ends = c.back || (last && /^return\b/.test(last.t)); if (!ends) return ''; const others = c.back ? [] : later.filter(x => x !== got && x !== last); if (others.some(x => /^return\b/.test(x.t))) return '';
    const route = routesOf(p).find(x => x.fn === fn), E = edit(p.code), pad = E.pad(r); if (!route && !c.back && !new RegExp(`^return ${esc(got ? text : c.v)}${TEXTOF}$`).test(last.t)) return ''; if (!route && c.back && !new RegExp(`^${TEXTOF}$`).test(c.rest)) return '';
    if (route) {
      if (others.length) return ''; const flask = /\bFlask\(/.test(p.code); const gen = `${c.wait ? 'async ' : ''}def pieces():\n${shift(c.body(x => `yield ${x}`), '    ')}\n\n${flask ? 'return Response(pieces(), mimetype="text/plain")' : 'return StreamingResponse(pieces(), media_type="text/plain")'}`; E.put(r, shift(gen, pad)); later.forEach(x => E.cut(x)); let code = E.done(); if (flask && !/\bjsonify\(/.test(code)) code = code.replace(/^(from flask import [^\n]*?)(?:, jsonify\b|\bjsonify, )/m, '$1');
      return reply('Here is the service with the answer in pieces (streaming)', p, addPy(inStyle(p, code), flask ? 'from flask import Response' : 'from fastapi.responses import StreamingResponse'), ['`pieces()` hands over each part as soon as the model has written it, and the service sends it on at once.', `The answer is plain text now and no JSON any more, so a page that calls it must read the pieces: ${tick('for await (const part of response.body.pipeThrough(new TextDecoderStream()))')}.`, `Try it with ${tick(`curl -N -X POST …${route.path}`)}: \`-N\` shows the pieces as they come.`]);
    }
    // a function gives the pieces with yield. What needs the whole text afterwards gets it, too
    const keep = others.length || (C.cls.length && later.some(x => /self\./.test(x.t))) ? text || 'answer' : ''; const body = c.body(x => (keep ? `${c.kind[0] === 's' ? `piece = ${x}\n    ${keep} += piece` : `${keep} += ${x}`}\n${c.kind === 'lc' || c.kind[0] === 's' ? '    ' : ''}yield ${c.kind[0] === 's' ? 'piece' : x}` : `yield ${x}`)); E.put(r, shift(`${keep ? `${keep} = ""\n` : ''}${body}`, pad)); if (got) E.cut(got); if (!c.back) E.cut(last);
    // the last piece of SAP's orchestration service also holds the number of tokens
    let lost = false; if (c.v) others.forEach(x => { let t = E.raw(x).replace(new RegExp(`\\b${esc(c.v)}(?:\\.(?:final_result|orchestration_result|module_results\\.llm))?(?:\\.choices\\[0\\]\\.message\\.content|\\.content(?:\\[0\\]\\.text)?)`, 'g'), keep); if (c.kind === 'sap2') t = t.replace(new RegExp(`\\b${esc(c.v)}\\.final_result\\.usage`, 'g'), 'chunk.final_result.usage'); if (new RegExp(`(?<![\\w.])${esc(c.v)}\\b(?!\\s*=)`).test(t) && c.v !== keep) lost = true; if (t !== E.raw(x)) E.put(x, t); }); if (lost) return '';
    const loop = (call, before, padding) => `${padding}${before ? `print(${before}, end=" ")\n${padding}` : ''}for piece in ${call}:\n${padding}    print(piece, end="", flush=True)\n${padding}print()`; const re = new RegExp(`(?<!def )(?<!\\w)(?:[\\w]+\\.)?${esc(fn)}\\(`); let bad = false;
    p.rd.rows.forEach((x, k) => { if (k >= h && k <= i + later.length) return; const m = re.exec(x.t); if (!m) return; const raw = E.raw(x), at = raw.search(re), j = close(raw, raw.indexOf('(', at)), call = raw.slice(at, j + 1), padding = E.pad(x); const one = /^print\(\s*(?:(f?["'][^"']*["'])\s*,\s*)?/.exec(raw.trim()); if (one && raw.trim().endsWith(`${call})`)) { E.put(x, loop(call, one[1], padding)); return; } const v = target(x); const show = v && p.rd.rows.slice(k + 1).filter(y => has(y.t, v)); if (v && show.length === 1 && new RegExp(`^print\\(${esc(v)}\\)$`).test(show[0].t) && !c.wait) { E.put(x, loop(call, '', padding)); E.cut(show[0]); return; } if (c.wait) { bad = true; return; } E.put(x, `${raw.slice(0, at)}"".join(${call})${raw.slice(j + 1)}`); }); if (bad) return '';
    return reply('Here is the program with the answer in pieces (streaming)', p, inStyle(p, E.done()), [`${tick(fn)} hands over each piece with \`yield\`, as soon as the model has written it. So the one who calls it decides what to do: print it, send it to a page, or join all pieces with \`"".join(…)\`.`, keep && `${tick(keep)} collects the pieces, because the program needs the whole text afterwards.`]);
  };
  const streamRag = p => {
    if (!py(p) || !/create_retrieval_chain/.test(p.code)) return ''; const r = top(p).find(x => /^\w+\s*=\s*\w+\.invoke\(\s*\{/.test(x.t)); if (!r) return ''; const v = target(r), raw = E0(p).raw(r); const pr = top(p).find(x => new RegExp(`^print\\(${v}\\[["']answer["']\\]\\)$`).test(x.t)); if (!pr) return ''; const E = edit(p.code); const docs = p.rd.rows.filter(x => new RegExp(`\\b${v}\\[["']context["']\\]`).test(x.t));
    const call = raw.replace(/^\s*\w+\s*=\s*/, '').replace('.invoke(', '.stream('); E.put(r, `${docs.length ? 'context = []\n' : ''}for piece in ${call}:\n${docs.length ? '    context += piece.get("context", [])\n' : ''}    print(piece.get("answer", ""), end="", flush=True)\nprint()`); E.cut(pr); docs.forEach(x => E.put(x, E.raw(x).replace(new RegExp(`\\b${v}\\[["']context["']\\]`, 'g'), 'context')));
    return reply('Here is the program with the answer in pieces (streaming)', p, inStyle(p, E.done()), ['Each piece is a dictionary with only one part of the result: first the texts that were found (`context`), then the answer, word by word.', 'The first words appear at once, although the whole answer takes just as long.']);
  };
  const E0 = p => edit(p.code);
  // JavaScript: SAP's orchestration client, functions and routes of Express
  const jsCall = (t, raw, p) => {
    const START = /^(?:(const|let)\s+(\{\s*choices\s*\}|\w+)\s*=\s*|return\s+)?\(?await\s+([\w.]+)\.(chatCompletion|create|invoke|run)\(/; const m = START.exec(t), full = raw.trim(), n = START.exec(full); if (!m || !n) return null; const j = close(full, n[0].length - 1); if (j < 0) return null; const obj = m[3], call = full.slice(n[0].lastIndexOf(obj), j + 1); const kind = m[4] === 'chatCompletion' || (m[4] === 'run' && /AzureOpenAiChatClient/.test(p.code)) ? 'sap' : m[4] === 'invoke' && /llm|model|chain|chat/i.test(obj) ? 'lc' : m[4] === 'create' && /completions$/.test(obj) ? 'openai' : ''; if (!kind) return null;
    const open = kind === 'openai' ? `const stream = await ${addArg(call, `${obj.split('.').pop()}.create`, 'stream: true', true)};` : `const ${kind === 'sap' ? 'response' : 'stream'} = await ${call.replace(/\.(?:chatCompletion|invoke|run)\(/, '.stream(')};`; const from = kind === 'sap' ? 'response.stream.toContentStream()' : 'stream', piece = kind === 'openai' ? "chunk.choices[0]?.delta?.content ?? ''" : kind === 'lc' && !/StringOutputParser/.test(p.code) ? 'piece.content' : 'piece'; return { v: m[2] || '', open, loop: give => `for await (const ${kind === 'openai' ? 'chunk' : 'piece'} of ${from}) ${give(piece)}` };
  };
  const streamJs = p => {
    if (py(p) || java(p) || kindOf(p) === 'test' || /\bcds\b/.test(p.code)) return ''; const E = edit(p.code), l = p.rd.rows, hits = l.map((r, i) => ({ r, i, c: jsCall(r.t, E.raw(r), p) })).filter(x => x.c); if (hits.length !== 1) return ''; const { r, i, c } = hits[0], pad = E.pad(r), v = c.v.replace(/[{}\s]/g, ''); const next = l.slice(i + 1).filter(x => v && has(x.t, v)); if (next.length !== 1) return ''; const n = next[0];
    const out = /^console\.log\(([\s\S]*)\);?$/.exec(n.t); if (out && n.deep === r.deep) { const lead = /^(["'`][^"'`]*["'`])\s*,/.exec(out[1]); E.put(r, `${pad}${c.open}`); E.put(n, shift(`${lead ? `process.stdout.write(${lead[1].replace(/(["'`])$/, ' $1')});\n` : ''}${c.loop(x => `process.stdout.write(${x});`)}`, pad)); return reply('Here is the program with the answer in pieces (streaming)', p, inStyle(p, E.done()), ['The first words appear at once, although the whole answer takes just as long. `process.stdout.write` adds no line break after each piece.', /toContentStream/.test(p.code + E.done()) && '`toContentStream()` gives only the text. The service collects at least 100 characters before it sends a piece, `chunk_size` changes this.']); }
    if (/^(?:return )?res\.(?:json|send)\(/.test(n.t) && routesOf(p).length) { E.put(r, `${pad}${c.open}`); E.put(n, shift(`res.type('text/plain');\n${c.loop(x => `res.write(${x});`)}\nres.end();`, pad)); const err = l.find(x => x.a > n.a && /^(?:return )?res\.status\(5\d\d\)/.test(x.t) && x.deep <= n.deep); if (err) E.above(err, `${E.pad(err)}if (res.headersSent) return res.end();`); return reply('Here is the service with the answer in pieces (streaming)', p, inStyle(p, E.done()), ['`res.write` sends each piece at once, `res.end` closes the answer.', err && 'When the model breaks off in the middle, the status 200 has gone out already. So the program can only end the answer then: that is what `res.headersSent` checks.', `The answer is plain text now and no JSON any more, so the page must read the pieces: ${tick('for await (const part of response.body.pipeThrough(new TextDecoderStream()))')}.`]); }
    // a function becomes a generator: the caller gets the pieces
    const back = /^return\b/.test(n.t); let h = i - 1; while (h >= 0 && l[h].deep >= r.deep) h--; const f = h >= 0 && /^(export )?(?:default )?async function (\w+)/.exec(l[h].t); if (!back || !f) return ''; const re = new RegExp(`console\\.log\\(\\s*await ${esc(f[2])}\\(`); const use = l.find((x, k) => (k < h || k > i) && re.test(x.t)); E.put(l[h], E.raw(l[h]).replace('async function ', 'async function* ')); E.put(r, `${pad}${c.open}`); E.put(n, shift(c.loop(x => `yield ${x};`), pad));
    if (use) { const raw = E.raw(use), a = raw.indexOf('await ') + 6, b = close(raw, raw.indexOf('(', a)); E.put(use, `${E.pad(use)}for await (const piece of ${raw.slice(a, b + 1)}) process.stdout.write(piece);`); } else if (l.some((x, k) => (k < h || k > i + 1) && has(x.t, f[2]))) return ''; return reply('Here is the program with the answer in pieces (streaming)', p, inStyle(p, E.done()), [`\`async function*\` makes a generator: ${tick(f[2])} hands over each piece with \`yield\`, and the caller reads them with \`for await\`.`]);
  };
  const withStreams = p => streamRag(p) || streamFunction(p) || streamJs(p);

  /* ---------- a chat out of a function that asks a model ---------- */
  // the call of the model inside of a function: { fn, head, r: the statement, c: its parts, v: the value that the person types }
  const askOf = p => {
    const rows = p.rd.rows, l = rows.map((r, i) => ({ r, i, c: r.deep && !r.note && !r.field ? pyCall(r, p) : null })).filter(x => x.c); if (l.length !== 1) return null;
    const { r, i, c } = l[0]; let h = i; while (h >= 0 && !(rows[h].deep < r.deep && /^def /.test(rows[h].t))) h--;
    if (h < 0) return null; const fn = /def (\w+)/.exec(rows[h].t)[1], v = paramsOf(fn, p).find(x => !x.value); return v && { fn, head: rows[h], r, c, v: v.n };
  };
  // the last part of the program becomes a loop: the text comes from the person, the rest stays
  const loopAround = (fn, v, p, E, say) => {
    const uses = callsOf(fn, p); if (uses.length > 1 || (uses[0] && uses[0].r !== uses[0].x)) return '';
    const js = !py(p), stop = js ? '' : `if not ${v}:\n    break`; let body = say ? (js ? `console.log('${say}', await ${fn}(${v}));` : `print("${say}", ${fn}(${v}))`) : js ? `console.log(await ${fn}(${v}));` : `print(${fn}(${v}))`;
    if (uses.length) {
      const { r } = uses[0], raw = E.raw(r), i = raw.search(new RegExp(`(?<![\\w.])${esc(fn)}\\(`)) + fn.length, args = pieces(raw.slice(i + 1, close(raw, i))).map(x => x.trim());
      if (!/^["'`]/.test(args[0] || '')) return ''; const after = top(p).filter(x => x.a > r.a && !isDef(x)); args[0] = v;
      const own = `${raw.slice(0, i + 1)}${args.join(', ')}${raw.slice(close(raw, i))}`, rest = after.map(x => p.code.split('\n').slice(x.a - 1, block(x, p).b).join('\n'));
      if (!say || !/^(?:print|console\.log)\(/.test(own.trim())) body = [own, ...rest].join('\n'); else body = [own.replace(/^(\s*(?:print|console\.log)\()/, js ? `$1'${say}', ` : `$1"${say}", `), ...rest].join('\n');
      after.forEach(x => E.cut(block(x, p))); E.cut(r);
    }
    const label1 = say ? 'You' : label(v);
    if (js) return `const rl = createInterface({ input: process.stdin, output: process.stdout });\nwhile (true) {\n  const ${v} = await rl.question('${label1}: ');\n  if (!${v}) break;\n${shift(inStyle(p, body), '  ')}\n}\nrl.close();`;
    return `while True:\n    ${v} = input("${label1}: ")\n${shift(stop, '    ')}\n${shift(body, '    ')}`;
  };
  const END = 'An empty line ends the program.';
  const withMemory = p => {
    if (serves(p) || p.rd.C.cls.length || /\binput\(|\breadline\b/.test(p.code)) return ''; if (!py(p)) return memoryJs(p);
    const x = askOf(p); if (!x || x.c.wait) return ''; const { c, r, v, fn } = x, E = edit(p.code), pad = E.pad(r), full = E.raw(r), f = insideOf(fn, p);
    const free = c.kind === 'openai' || c.kind === 'claude' ? new RegExp(`["']content["']\\s*:\\s*${esc(v)}\\s*\\}`).test(full) && /\bmessages\s*=\s*\[/.test(full) : c.kind === 'lc' ? new RegExp(`invoke\\(\\s*${esc(v)}\\s*\\)`).test(full) : c.kind === 'sap2' && new RegExp(`["'](\\w+)["']\\s*:\\s*${esc(v)}\\s*\\}`).test(full) && /UserMessage\(\s*(?:content\s*=\s*)?["']\{\{\s*\?\w+\s*\}\}["']/.test(p.code);
    if (!free) {
      const t = loopAround(fn, v, p, E, ''); if (!t) return '';
      return reply('Here is the program that does one text after the other', p, atEnd(E.done(), t), [END, `Each ${tick(v)} is a task of its own, so the model does not need the ones before. A conversation needs them: ask for "a chat in Python that calls a model", then you see the difference.`]);
    }
    const last = f.body[f.body.length - 1], got = f.body.find(y => c.v && new RegExp(`^\\w+\\s*=\\s*${esc(c.v)}${TEXTOF}$`).test(y.t)), said = got ? target(got) : 'answer'; if (!/^return\b/.test(last.t) || f.body.some(y => /^return\b/.test(y.t) && y !== last)) return '';
    let start = 'messages = []', keep, code;
    if (c.kind === 'lc') {
      // LangChain takes the whole answer object back into the list
      const name = c.v || 'answer', what = c.v ? '' : c.rest || ''; E.put(r, `${pad}messages.append(("user", ${v}))\n${pad}${name} = ${/\binvoke\(/.test(full) ? full.trim().replace(/^(?:\w+\s*=\s*|return\s+)/, '').replace(new RegExp(`invoke\\(\\s*${esc(v)}\\s*\\)[\\s\\S]*$`), 'invoke(messages)') : ''}\n${pad}messages.append(${name})${c.back ? `\n${pad}return ${name}${what}` : ''}`); keep = 'messages';
    } else if (c.kind === 'sap2') {
      start = 'history = []'; keep = 'history'; const called = addArg(full, `${c.obj}.run`, 'history=history', false); if (!called) return ''; E.put(r, called);
      const line = `history.extend([UserMessage(content=${v}), AssistantMessage(content=${said})])`; if (got) E.above(last, `${E.pad(last)}${line}`); else if (c.v) E.put(last, `${E.pad(last)}answer = ${last.t.replace(/^return\s+/, '')}\n${E.pad(last)}${line}\n${E.pad(last)}return answer`); else return '';
    } else {
      const at = full.search(/\bmessages\s*=\s*\[/), i = full.indexOf('[', at), j = close(full, i), rule = pieces(full.slice(i + 1, j)).map(y => y.trim().replace(/\s*\n\s*/g, ' ')).filter(y => y && !new RegExp(`:\\s*${esc(v)}\\s*\\}`).test(y));
      if (rule.some(y => has(y, v))) return ''; if (rule.length) start = `messages = [${rule.join(', ')}]`; keep = 'messages'; const call = `${full.slice(0, at)}messages=messages${full.slice(j + 1)}`, line = `messages.append({"role": "assistant", "content": ${said}})`;
      const reads = c.kind === 'claude' ? '.content[0].text' : '.choices[0].message.content'; if (c.back) { const o = call.indexOf('('); E.put(r, `${pad}messages.append({"role": "user", "content": ${v}})\n${pad}response = ${call.trim().replace(/^return\s+/, '').slice(0, close(call.trim().replace(/^return\s+/, ''), call.trim().replace(/^return\s+/, '').indexOf('(')) + 1)}\n${pad}answer = response${reads}\n${pad}${line}\n${pad}return answer`); if (o < 0) return ''; } else {
        E.put(r, `${pad}messages.append({"role": "user", "content": ${v}})\n${call}`); if (got) E.above(last, `${E.pad(last)}${line}`); else E.put(last, `${E.pad(last)}answer = ${last.t.replace(/^return\s+/, '')}\n${E.pad(last)}${line}\n${E.pad(last)}return answer`); }
    }
    E.above(x.head, `${start}\n${E.L[x.head.a - 2] === '' && E.L[x.head.a - 3] === '' ? '\n\n' : '\n'}`.replace(/\n$/, '')); const t = loopAround(fn, v, p, E, 'Bot:'); if (!t) return ''; code = atEnd(E.done(), t); if (c.kind === 'sap2') code = importInto(code, 'gen_ai_hub.orchestration_v2', ['AssistantMessage', 'UserMessage']);
    return reply('Here is the program as a chat', p, code, [`The list ${tick(keep)} holds the whole conversation, and each call sends all of it. That is how the model remembers what was said: it keeps nothing itself.`, END, 'A long chat costs more with each question. Cut old messages off when the list gets too long.']);
  };
  // names for an import that may stand in brackets over several lines
  const importInto = (c, mod, names) => {
    const m = new RegExp(`^from ${esc(mod)} import \\(([^)]*)\\)`, 'm').exec(c); if (!m) return addPy(c, `from ${mod} import ${names.join(', ')}`);
    const all = uniq([...m[1].split(',').map(x => x.trim()).filter(Boolean), ...names]).sort(); const L = ['']; all.forEach(x => { const k = L.length - 1; if (L[k] && `${L[k]} ${x},`.length > 76) L.push(`${x},`); else L[k] = L[k] ? `${L[k]} ${x},` : `${x},`; });
    return c.replace(m[0], `from ${mod} import (\n${L.map(x => `    ${x}`).join('\n')}\n)`);
  };
  const memoryJs = p => {
    if (/\brequire\(|\bcds\b/.test(p.code)) return ''; const E = edit(p.code), l = p.rd.rows, i = l.findIndex(r => r.deep && /\bawait [\w.]+\.chatCompletion\(/.test(r.t)); if (i < 0 || l.filter(r => /\.chatCompletion\(/.test(r.t)).length > 1) return '';
    let h = i; while (h >= 0 && l[h].deep >= l[i].deep) h--; const f = h >= 0 && /^(?:export )?async function (\w+)\((\w+)\)/.exec(l[h].t), m = f && /(\w+)\s*=\s*await/.exec(l[i].t); if (!f || !m) return '';
    const v = f[2], raw = E.raw(l[i]); if (!new RegExp(`placeholderValues\\s*:\\s*\\{[^{}]*\\b${esc(v)}\\b`).test(raw)) return ''; const free = /content\s*:\s*["'`]\{\{\s*\?\w+\s*\}\}["'`]/.test(p.code);
    if (free) { const t = addArg(raw, `${/await ([\w.]+)\.chatCompletion/.exec(raw)[1]}.chatCompletion`, 'messagesHistory', true); if (!t) return ''; E.put(l[i], `${t}\n${E.pad(l[i])}messagesHistory = ${m[1]}.getAllMessages();`); E.above(l[h], 'let messagesHistory = [];\n'); }
    const t = loopAround(f[1], v, p, E, free ? 'Bot:' : ''); if (!t) return ''; const code = addJs(inStyle(p, atEnd(E.done(), t).replace(/\n{3,}/g, '\n\n')), 'createInterface', 'node:readline/promises');
    return free ? reply('Here is the program as a chat', p, code, ['`getAllMessages()` gives the whole conversation, and the next call hands it over as `messagesHistory`. That is how the model remembers what was said: it keeps nothing itself.', 'An empty line ends the program. `rl.close()` is needed, otherwise it never stops.', 'A long chat costs more with each question.'])
      : reply('Here is the program that does one text after the other', p, code, [`Each ${tick(v)} is a task of its own, so the model does not need the ones before.`, 'An empty line ends the program. `rl.close()` is needed, otherwise it never stops.']);
  };
  // a script without a function: the text of the task is asked for again and again
  const chatAtTop = p => {
    if (!py(p) || !['llm', 'rag'].includes(kindOf(p)) || ownFns(p).length || /\binput\(/.test(p.code)) return ''; const l = top(p).filter(r => /^\w+\s*=\s*["'][^"']*["']$/.test(r.t) && !/model|system|role|url|key|path|name/i.test(target(r))); if (l.length !== 1) return '';
    const v = target(l[0]), after = top(p).filter(r => r.a > l[0].a); if (!after.some(r => has(block(r, p).text, v))) return ''; const L = p.code.split('\n'), setup = after.filter(r => /^\w+\s*=\s*(?:ChatOpenAI|init_llm|OpenAI|ChatPromptTemplate|create_\w+)\b/.test(r.t)), loop = after.filter(r => !setup.includes(r)), text = r => L.slice(r.a - 1, block(r, p).b).join('\n'); const E = edit(p.code);
    loop.forEach(r => E.cut(block(r, p))); E.cut(l[0]); return reply('Here is the program that does one text after the other', p, atEnd(E.done(), `while True:\n    ${v} = input("${label(v)}: ")\n    if not ${v}:\n        break\n${shift(loop.map(text).join('\n'), '    ')}`), [END, `Each ${tick(v)} is a task of its own, so the model does not need the ones before.`]);
  };
  const withChat = p => withMemory(p) || chatAtTop(p);

  /* ---------- lists and loops: only the first entries, another order, an average, a chart ---------- */
  const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const text = (r, p) => p.code.split('\n').slice(r.a - 1, block(r, p).b).join('\n');
  // the loop at the top that shows something: { r, x: the name of one entry, l: the list }
  const shownLoop = p => {
    const say = py(p) ? /\bprint\(/ : /\bconsole\.log\(/, l = top(p).filter(r => !isDef(r) && say.test(text(r, p))).reverse();
    for (const r of l) { const m = py(p) ? /^for (.+?) in ([\s\S]+):$/.exec(r.t) : /^for \(\s*(?:const|let) (.+?) of ([\s\S]+)\)\s*\{?$/.exec(r.t); if (m) return { r, x: m[1], l: m[2].trim() }; }
    return null;
  };
  // the statement with a query: { r, i, j: where the text of the query stands in the program }
  const queryOf = p => { const m = /(["'`]{3}|["'`])(\s*SELECT\b[\s\S]*?)\1/i.exec(p.code); return m && { sql: m[2], put: t => p.code.replace(m[0], () => `${m[1]}${t}${m[1]}`), hana: /hdbcli|hana/i.test(p.code) }; };
  // the names that hold a list of values, and those that hold a dictionary with numbers
  const isList = (n, p) => top(p).some(r => new RegExp(`^(?:const |let )?${esc(n)}\\s*(?::[^=]+)?=\\s*(?:await )?(?:\\[|sorted\\(|list\\(|\\w+\\.(?:filter|map|sort|toSorted|slice)\\()`).test(r.t) || new RegExp(`^${esc(n)}\\s*=\\s*[^\\n]*(?:fetchall\\(\\)|json\\.loads?\\(|\\.json\\(\\)|re\\.findall\\()`).test(r.t));
  const countsOf = p => {
    if (!py(p)) return null; const d = top(p).map(r => /^(\w+)\s*(?::[^=]+)?=\s*(?:\{\}|defaultdict\((?:int|float)\)|Counter\([^)]*\))$/.exec(r.t)).find(m => m && new RegExp(`\\b${esc(m[1])}\\[[^\\n]+\\]\\s*(?:\\+?=)|^${esc(m[1])}\\s*=\\s*Counter\\([^)]`, 'm').test(p.code)); if (!d) return null;
    const add = p.rd.rows.find(r => new RegExp(`^${esc(d[1])}\\[`).test(r.t)), key = add && add.t.slice(d[1].length + 1, close(add.t, d[1].length)); return { n: d[1], add, key, floats: /defaultdict/.test(d[0]), made: top(p).find(r => target(r) === d[1]), one: add && /(?:\+=\s*1|\+\s*1)$/.test(add.t) };
  };
  const lastWord = k => (/["'](\w+)["']\]?$/.exec(k || '') || /(\w+)$/.exec(k || '') || [])[1] || '';
  const withFirst = (q, p) => {
    const m = /\b(first|top|last|only|to|best|largest|biggest|smallest|newest|oldest)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/.exec(q); if (!m) return ''; const n = Number(NUMBER[m[2]] || m[2]), end = m[1] === 'last', E = edit(p.code); if (!n) return '';
    const cut = l => (end ? `${l}[-${n}:]` : `${l}[:${n}]`), done = (code, ...notes) => reply(`Here is the program with only the ${end ? 'last' : 'first'} ${n}`, p, code, notes);
    const common = p.rd.rows.find(r => /\.most_common\(\s*\d*\s*\)/.test(r.t)); if (common && !end) { E.put(common, E.raw(common).replace(/\.most_common\(\s*\d*\s*\)/, `.most_common(${n})`)); return done(E.done(), '`most_common` gives the entries that appear most often, the most frequent one first.'); }
    const found = !end && p.rd.rows.find(r => /\.as_retriever\(|\.similarity_search\w*\(/.test(r.t)); if (found) {
      const raw = E.raw(found), call = /\.as_retriever\(/.test(raw) ? 'as_retriever' : /\.(similarity_search\w*)\(/.exec(raw)[1], had = /(["']k["']\s*:\s*|\bk\s*=\s*)\d+/.exec(raw);
      const t = had ? raw.replace(had[0], `${had[1]}${n}`) : raw.replace(new RegExp(`\\.${call}\\(`), () => `.${call}(`).replace(new RegExp(`(\\.${call}\\()([\\s\\S]*)$`), (x, a, b) => { const j = close(`(${b}`, 0), inside = b.slice(0, j - 1), arg = call === 'as_retriever' ? `search_kwargs={"k": ${n}}` : `k=${n}`; return `${a}${inside.trim() ? `${inside}, ${arg}` : arg}${b.slice(j - 1)}`; });
      E.put(found, t); return done(E.done(), `${tick('k')} says how many texts the search brings. So the ${n} best ones come, and nothing has to be cut off afterwards.`);
    }
    const s = queryOf(p); if (s && !end) {
      const had = /\b(TOP|LIMIT)\s+\d+/i.exec(s.sql); const t = had ? s.sql.replace(had[0], `${had[1]} ${n}`) : s.hana ? s.sql.replace(/^(\s*SELECT)\b/i, `$1 TOP ${n}`) : s.sql.replace(/;?(\s*)$/, ` LIMIT ${n}$1`);
      return done(s.put(t), `The database sends only ${n} rows, so the program does not have to throw anything away.`, !/ORDER\s+BY/i.test(s.sql) && 'Without `ORDER BY` the database may choose any rows. Add an order when it matters which ones come.');
    }
    const w = shownLoop(p); if (w) {
      const js = !py(p), raw = E.raw(w.r); let l = w.l, notes = []; const range = !js && /^range\((?:\s*(\d+)\s*,)?\s*(\w+)(?:\s*\+\s*1)?\s*\)$/.exec(l);
      if (js) l = end ? `${l}.slice(-${n})` : `${l}.slice(0, ${n})`; else if (range) { if (end) return ''; l = range[1] ? `range(${range[1]}, ${Number(range[1]) + n})` : `range(${n})`; }
      else if (/^enumerate\((\w+)\)$/.test(l)) l = l.replace(/\((\w+)\)$/, (x, a) => `(${cut(a)})`); else if (/(?:DictReader|csv\.reader)\(|^(?:reader|f|file)$/.test(l) || new RegExp(`\\b${esc(l)}\\s*=\\s*csv\\.`).test(p.code)) { if (end) return ''; l = `itertools.islice(${l}, ${n})`; notes = ['`islice` takes the first entries of something that comes piece by piece, such as the rows of a file. A file cannot be cut with `[:3]`.']; }
      else l = /\.(?:items|keys|values)\(\)$|^zip\(|^Counter\(/.test(l) || new RegExp(`^${esc(l)}\\s*=\\s*\\{`, 'm').test(p.code) ? cut(`list(${l})`) : cut(l);
      E.put(w.r, raw.replace(w.l, () => l)); const code = E.done(); return done(/islice/.test(l) ? addPy(code, 'import itertools') : code, ...(notes.length ? notes : [range ? `${tick(l)} gives ${n < 5 ? and(Array.from({ length: n }, (x, i) => String(Number(range[1] || 0) + i))) : `the numbers from ${range[1] || 0} to ${Number(range[1] || 0) + n - 1}`}: it stops before its end.` : `${tick(js ? (end ? `slice(-${n})` : `slice(0, ${n})`) : end ? `[-${n}:]` : `[:${n}]`)} cuts out these entries. When the list is shorter, it simply gives all of them.`]));
    }
    const each = !py(p) && top(p).find(r => /^(\w+)\.forEach\(/.test(r.t)); if (each) { E.put(each, E.raw(each).replace(/^(\s*\w+)\.forEach\(/, `$1.slice(${end ? `-${n}` : `0, ${n}`}).forEach(`)); return done(E.done(), `${tick(end ? `slice(-${n})` : `slice(0, ${n})`)} gives a shorter copy, the list itself stays as it is.`); }
    const pr = [...top(p)].reverse().find(r => { const x = /^print\((\w+)\)$/.exec(r.t); return x && isList(x[1], p); }); if (pr) { E.put(pr, E.raw(pr).replace(/\((\w+)\)\s*$/, (x, a) => `(${cut(a)})`)); return done(E.done(), `${tick(end ? `[-${n}:]` : `[:${n}]`)} cuts out these entries. When the list is shorter, it simply gives all of them.`); }
    return '';
  };
  // the field with numbers that the program uses for each row: order["amount"], order.amount
  const numberField = (x, p) => { const l = uniq([...p.code.matchAll(new RegExp(py(p) ? `\\b${esc(x)}\\[["'](\\w+)["']\\]` : `\\b${esc(x)}\\.(\\w+)\\b(?!\\()`, 'g'))].map(m => m[1])); return l.find(n => /amount|price|total|sum|value|quantity|count|stock|score|points|days|age|size|number/i.test(n)) || ''; };
  const withOrder = (q, p) => {
    const up = !/\b(?:desc\w*|largest|biggest|highest|most|newest|latest|best|down|reverse|backwards)\b/.test(q), E = edit(p.code), by = (/\bby (?:the )?(\w+)/.exec(q) || [])[1], s = queryOf(p);
    const done = (code, ...notes) => reply(`Here is the program with the ${up ? 'smallest' : 'largest'} value first`, p, code, notes);
    if (s) { const cols = (/SELECT\s+(?:TOP\s+\d+\s+)?([\s\S]*?)\s+FROM\b/i.exec(s.sql) || [])[1] || '', l = cols.split(',').map(x => x.trim().split(/\s+/).pop()).filter(x => /^\w+$/.test(x)); const c = by ? l.find(x => x.toLowerCase() === by) : l.find(x => /amount|price|total|sum|value|quantity|count|stock|score|date/i.test(x)); if (!c) return ''; const t = s.sql.replace(/\s+ORDER\s+BY\s+[^;]*?(?=\s+LIMIT\b|;|\s*$)/i, ''), o = ` ORDER BY ${c}${up ? '' : ' DESC'}`; return done(s.put(/\bLIMIT\b/i.test(t) ? t.replace(/\s+LIMIT\b/i, `${o} LIMIT`) : t.replace(/;?(\s*)$/, `${o}$1`)), 'The database sorts, that is faster than sorting in the program.'); }
    const w = shownLoop(p); if (w && /^\w+$/.test(w.x) && !/^sorted\(|range\(/.test(w.l)) {
      const c = !by ? numberField(w.x, p) : new RegExp(`\\b${esc(w.x)}(?:\\[["']|\\.)${esc(by)}\\b`).test(p.code) ? by : ''; if (!c) return ''; const raw = E.raw(w.r);
      if (py(p)) { E.put(w.r, raw.replace(w.l, () => `sorted(${w.l}, key=lambda x: x["${c}"]${up ? '' : ', reverse=True'})`)); return done(E.done(), `\`key\` says what is compared: the value ${tick(c)} of each entry.`); }
      E.put(w.r, raw.replace(w.l, () => `[...${w.l}].sort((a, b) => ${up ? `a.${c} - b.${c}` : `b.${c} - a.${c}`})`)); return done(E.done(), '`[...list]` makes a copy, because `sort` changes the list itself.');
    }
    const t = columnsOf(p); if (t && !tableOf(p)) { const pr = top(p).find(r => /^print\((\w+)(?:\[|\))/.test(r.t)), v = pr && /^print\((\w+)/.exec(pr.t)[1], c = by ? (new RegExp(`["']${esc(by)}["']`).test(p.code) ? by : '') : t.number || (/\[["'](\w+)["']\]\.(?:sum|mean|max)\(/.exec(p.code) || [])[1]; if (!v || !c) return ''; E.above(pr, `${v} = ${v}.sort_values("${c}"${up ? '' : ', ascending=False'})`); return done(E.done(), `${tick('sort_values')} gives a new table, so the result must go back into ${tick(v)}.`); }
    return '';
  };
  // the loop goes through a dictionary with numbers: "descending" means the number, not the name
  const orderOfTotals = (q, p) => {
    const w = py(p) && shownLoop(p), d = w && countsOf(p), m = w && /^(\w+)\s*,\s*(\w+)$/.exec(w.x); if (!d || !m || !new RegExp(`\\b${esc(d.n)}\\.items\\(\\)`).test(w.l)) return '';
    const by = (/\bby (?:the )?(\w+)/.exec(q) || [])[1], name = by === m[1] || /^(?:names?|keys?|alphabet\w*)$/.test(by || '') || /\balphabet/.test(q); if (by && !name && by !== m[2] && !/^(?:values?|numbers?|amounts?|totals?|sums?|counts?)$/.test(by)) return '';
    const down = /\b(?:desc\w*|largest|biggest|highest|most|down|reverse|z to a)\b/.test(q), want = `sorted(${d.n}.items()${name ? '' : ', key=lambda x: x[1]'}${down ? ', reverse=True' : ''})`; if (w.l.replace(/\s+/g, '') === want.replace(/\s+/g, '')) return `It sorts like that already, in line ${w.r.a}: ${name ? 'by the name' : `the ${down ? 'largest' : 'smallest'} number comes first`}.`;
    const E = edit(p.code); E.put(w.r, E.raw(w.r).replace(w.l, () => want)); return reply(`Here is the program with ${name ? 'the names in order' : `the ${down ? 'largest' : 'smallest'} number first`}`, p, E.done(), [name ? 'Without a `key`, `sorted` compares the names, because they stand first in each pair.' : `Each entry is a pair: the name of the group and its number. \`x[1]\` is the number, so \`sorted\` compares that.`]);
  };
  const withAverage = (q, p) => {
    if (!/\b(?:average|mean)\b/.test(q)) return ''; const E = edit(p.code), d = countsOf(p), w = shownLoop(p);
    // totals for each region: the number of rows is needed, too
    if (d && d.add && !d.one && w && new RegExp(`\\b${esc(d.n)}\\.items\\(\\)`).test(w.l) && !has(p.code, 'counts')) {
      const m = /^(\w+)\s*,\s*(\w+)$/.exec(w.x), pr = m && block(w.r, p).rows.find(r => /^print\(/.test(r.t)); if (!pr) return ''; const [, k, v] = m, avg = `${v} / counts[${k}]`, raw = E.raw(pr);
      E.below(d.made, d.floats ? 'counts = defaultdict(int)' : 'counts = {}'); E.below(d.add, `${E.pad(d.add)}counts[${d.key}] ${d.floats ? '+= 1' : `= counts.get(${d.key}, 0) + 1`}`); E.put(pr, /["']\)\s*$/.test(raw) && /print\(f["']/.test(raw) ? raw.replace(/(["'])\)\s*$/, `, average {${avg}:.2f}$1)`) : raw.replace(/\)\s*$/, `, "average", round(${avg}, 2))`));
      return reply('Here is the program with the average, too', p, E.done(), [`An average needs the number of rows, so ${tick('counts')} counts them beside ${tick(d.n)}.`]);
    }
    const pr = top(p).find(r => /^print\([\s\S]*\]\.sum\(\)\)$/.test(r.t)); if (pr) { const raw = E.raw(pr), e = pieces(/^\s*print\(([\s\S]*)\)\s*$/.exec(raw)[1]).pop().trim(); if (/groupby/.test(e)) return ''; E.below(pr, `print("Average:", ${e.replace(/\.sum\(\)$/, '.mean()')}.round(2))`); return reply('Here is the program with the average, too', p, E.done(), ['`mean()` leaves empty values out. When the table has no row, the result is `nan`.']); }
    if (py(p)) return ''; const r = top(p).find(x => /^(?:const|let) (\w+) = (\w+)\.reduce\(/.test(x.t)); if (!r || has(p.code, 'average')) return ''; const [, v, l] = /^(?:const|let) (\w+) = (\w+)\.reduce\(/.exec(r.t), out = top(p).find(x => x.a > r.a && /^console\.log\(/.test(x.t) && has(x.t, v)) || r;
    E.below(out, inStyle(p, `const average = ${l}.length ? ${v} / ${l}.length : 0;\nconsole.log(\`Average: \${average.toFixed(2)}\`);`)); return reply('Here is the program with the average, too', p, E.done(), ['For an empty list the division would give `NaN`, so the program asks for the length first.']);
  };
  const withChart = (q, p) => {
    if (!py(p) || serves(p) || /\bplt\b|matplotlib/.test(p.code)) return ''; const kind = /\bpie\b/.test(q) ? 'pie' : /\bline\b/.test(q) ? 'plot' : 'bar', E = edit(p.code), d = countsOf(p), w = shownLoop(p); let draw = '', title = '', before = '';
    const common = w && /^(Counter\(\w+\)|\w+)\.most_common\(\d*\)$/.test(w.l); const bars = (x, y) => (kind === 'pie' ? `plt.pie(${y}, labels=${x})` : `plt.${kind}(${x}, ${y})`);
    if (common) { E.put(w.r, `top = ${w.l}\n${E.raw(w.r).replace(w.l, 'top')}`); draw = bars('[name for name, _ in top]', '[number for _, number in top]'); title = 'The most frequent entries'; }
    else if (d) { draw = bars(`list(${d.n})`, `list(${d.n}.values())`); const by = d.add ? lastWord(d.key) : '', of = d.add && !d.one ? lastWord((/\+=?\s*(?:float|int)?\(?([\s\S]*?)\)?$/.exec(d.add.t.slice(d.n.length + 2 + (d.key || '').length)) || [])[1]) : 'Number'; title = by ? `${cap(of || 'number')} per ${by}` : 'Numbers'; }
    else { const t = columnsOf(p), pr = t && !tableOf(p) && top(p).find(r => /^print\((\w+)\[\[/.test(r.t)); const l = top(p).find(r => /^\w+\s*=\s*\[\s*-?\d[\d., -]*\]$/.test(r.t)); if (pr) { const v = /^print\((\w+)/.exec(pr.t)[1], cols = [...pr.t.matchAll(/["'](\w+)["']/g)].map(m => m[1]), y = t.number || cols.find(c => /amount|price|total|value|quantity|count/i.test(c)) || (/\[["'](\w+)["']\]\.(?:sum|mean)\(/.exec(p.code) || [])[1], x = cols.find(c => c !== y && !/^id$/i.test(c)) || cols.find(c => c !== y); if (!x || !y) return ''; draw = `${v}.plot(kind="${kind === 'plot' ? 'line' : kind}", x="${x}", y="${y}")`; title = `${cap(y)} per ${x}`; } else if (l) { const v = target(l); draw = kind === 'bar' ? `plt.bar(range(1, len(${v}) + 1), ${v})` : `plt.plot(${v})`; title = cap(v); } else return ''; }
    return reply('Here is the program with a chart', p, addPy(atEnd(`${E.done()}${before}`, `${draw}\nplt.title("${title}")\nplt.tight_layout()\nplt.savefig("chart.png")`), 'import matplotlib.pyplot as plt'), ['The picture stands in the file `chart.png`. In a notebook `plt.show()` shows it below the cell.', 'Install the package: `pip install matplotlib`']);
  };

  /* ---------- settings of SAP's orchestration client in JavaScript: model: { name: 'gpt-5.4', params: { … } } ---------- */
  // the same in Python: LLMModelDetails(name="gpt-5.4", params={"temperature": 0.2}), older programs use LLM(…, parameters={…})
  const pyParams = (m, p) => {
    const E = edit(p.code), r = p.rd.rows.find(x => /\b(?:LLMModelDetails|LLM)\(\s*name\s*=/.test(x.t)); if (!r) return '';
    const call = /\bLLMModelDetails\(/.test(r.t) ? 'LLMModelDetails' : 'LLM', word = call === 'LLM' ? 'parameters' : 'params';
    const name = m[1].toLowerCase().replace(/ /g, '_'), value = /^-?\d/.test(m[2]) ? m[2] : `"${m[2].toLowerCase()}"`, raw = E.raw(r);
    const model = (/name\s*=\s*["']([^"']+)/.exec(raw) || [])[1], row = ALL_MODELS.find(x => x.id === model);
    if (row && row.temp === 'never' && /^(?:temperature|top_p)$/.test(name)) return `${tick(model)} accepts no ${tick(name)}: the call would end with an error (400). This model thinks before it answers, and ${tick(`${word}={"reasoning_effort": "low"}`)} is the setting that it has instead.`;
    const at = raw.search(new RegExp(`\\b${word}\\s*=\\s*\\{`)); let t;
    if (at >= 0) { const i = raw.indexOf('{', at), j = close(raw, i); t = `${raw.slice(0, j).replace(/,?\s*$/, '')}${/\{\s*$/.test(raw.slice(0, j)) ? '' : ', '}"${name}": ${value}${raw.slice(j)}`; } else t = addArg(raw, call, `${word}={"${name}": ${value}}`, false);
    if (!t) return ''; E.put(r, t);
    return reply(`${tick(name)} is now ${tick(value)}`, p, inStyle(p, E.done()), [`Settings of the model stand in ${tick(word)}, beside its name.`]);
  };
  const withParams = (q0, p) => {
    const m = /\b(temperature|top[_ ]p|max[_ ](?:completion[_ ])?tokens|reasoning[_ ]effort)\b.*?(?:to|at|of|=|:|is)?\s*[`"']?(-?\d[\d.]*|none|minimal|low|medium|high)[`"']?$/i.exec(q0.replace(/[.!?]+$/, '')); if (!m) return ''; if (py(p)) return pyParams(m, p); if (!/\bOrchestrationClient\b/.test(p.code)) return ''; const r = p.rd.rows.find(x => /\bmodel\s*:\s*\{/.test(x.t)); if (!r) return '';
    const name = m[1].toLowerCase().replace(/ /g, '_'), value = /^-?\d/.test(m[2]) ? m[2] : `'${m[2].toLowerCase()}'`; const E = edit(p.code), raw = E.raw(r), i = raw.indexOf('{', raw.search(/\bmodel\s*:\s*\{/)), j = close(raw, i); if (j < 0) return ''; const model = (/name\s*:\s*["']([^"']+)/.exec(raw.slice(i, j)) || [])[1], row = ALL_MODELS.find(x => x.id === model);
    if (row && row.temp === 'never' && /^(?:temperature|top_p)$/.test(name)) return `${tick(model)} accepts no ${tick(name)}: the call would end with an error (400). This model thinks before it answers, and ${tick("reasoning_effort: 'low'")} is the setting that it has instead.`; if (/\bparams\s*:/.test(raw.slice(i, j))) return '';
    E.put(r, `${raw.slice(0, j).replace(/\s*$/, '')}, params: { ${name}: ${value} } ${raw.slice(j)}`); return reply(`${tick(name)} is now ${tick(value)}`, p, inStyle(p, E.done()), ['Settings of the model stand in `params`, beside its name.']);
  };

  /* ---------- which wish is it? ---------- */
  const DO = '(?:(?:please|can you|could you|would you|now|also|i want to|let me|how (?:do|can|could|would|should) (?:i|we|you)) )*'; const IT = '(?:it|this|that|(?:the|this|my|your|that) (?:\\w+ )?(?:code|program|script|function|functions|app|snippet|agent|class))'; const re = (...l) => new RegExp(`^(?:${l.map(x => DO + x.replace(/\bIT\b/g, IT)).join('|')})$`);
  const ASK = re('(?:ask|let|get|take)\\b.*\\b(?:user|person|me|keyboard)\\b.{0,40}', '(?:ask for|read|enter|type(?: in)?)\\b.*\\b(?:input|values?|numbers?|names?|texts?|keyboard)\\b.{0,30}', '(?:add|use|with) (?:the |an? |some )?(?:user )?inputs?(?: .{0,30})?');
  const SAVE = re('(?:save|write|store|export|put|print)\\b.*\\b(?:file|json|csv|txt)\\b.{0,30}'); const CHECK = re('(?:add |write |include |put in |do )?(?:an? |some |the |more )?(?:input )?(?:checks?|validation|input checks?|checks? (?:of|for) the (?:input|columns?|file|table|values?))(?: .{0,30})?', '(?:check|validate) (?:the |its |all )?(?:inputs?|columns?|file|table|values?|data|arguments?|parameters?|rows?)(?: .{0,20})?');
  const DB = /\b(?:hana|database|db)\b/; const SERVICE = re('(?:make|turn|convert|build|create|write|change|put|expose|offer|publish|provide|wrap|transform|use|run)\\b.*\\b(?:rest(?:ful)?(?: api| service)?|web ?(?:service|api|server)|http (?:service|api|server|endpoint)|api|micro ?service|endpoint|fastapi|flask|express)\\b.{0,30}', 'as (?:an? )?(?:rest(?:ful)? )?(?:web ?service|api|micro ?service|endpoint)', '(?:add|write|create) (?:an? |the )?(?:rest(?:ful)? )?(?:api|endpoint|web ?service)(?: .{0,30})?');
  const STREAM = re('(?:add |use |enable |with |support )?(?:the )?streaming(?: .{0,40})?', 'stream(?: (?:the|its|it|this|that|answers?|outputs?|responses?|results?|tokens?|text).{0,40})?', '(?:show|print|give|send|return|display|output|write) (?:me )?the (?:answer|output|response|result|text) (?:piece by piece|word by word|in pieces|step by step|while .{3,40}|as it (?:comes|arrives|is written).*|token by token|live)', 'make IT stream(?: .{0,30})?');
  const small = q0 => q0.toLowerCase().replace(/[`"]/g, '').replace(/[?!.]+$/, '').trim();
  const CHAT = re('(?:make|turn|convert|change|build|rewrite|extend|write|put)\\b.*\\b(?:chat|chat ?bot|conversation)\\b.{0,40}', 'as (?:an? )?(?:chat|chat ?bot)', '(?:add|give IT|with|use) (?:an? |the |some )?(?:chat )?(?:memory|history|loop)(?: .{0,30})?', '(?:let|make) (?:it|the model|the bot) remember.{0,50}');
  const FIRST = re('(?:(?:show|print|give|return|take|use|keep|only|just|with|display|list|get) )*(?:me )?(?:(?:only|just) )?the (?:first|top|last|best|largest|biggest|smallest|newest|oldest) (?:\\d+|[a-z]+)(?: (?!and )[a-z]+){0,3}', '(?:limit|cut|reduce) .{0,20}\\bto (?:the (?:first|top) )?\\d+(?: .{0,20})?', '(?:only|just|top) \\d+(?: [a-z]+){0,2}', '(?:show|print|give|return|take) (?:me )?(?:only|just) \\d+(?: [a-z]+){0,2}');
  const ORDER = re('(?:sort|order)\\b.{0,60}', '(?:the )?(?:largest|biggest|smallest|highest|lowest|newest|oldest)(?: \\w+)? first', '(?:in )?(?:descending|ascending|reverse) order');
  const AVERAGE = re('(?:add|show|print|calculate|compute|give|include|with|and)\\b.*\\b(?:average|mean)\\b.{0,30}', '(?:the )?average(?: too| as well)?'); const CHART = re('(?:as|show|draw|make|plot|add|create|with|print|display|put|turn|visuali[sz]e|paint)\\b.*\\b(?:chart|plot|graph|diagram|bars?|pie)\\b.{0,30}', 'visuali[sz]e IT', 'plot IT');
  // answers that are better than the general ones, so they are asked before all other rules
  const early = (q0, p) => {
    if (!p.rd || java(p)) return ''; const q = small(q0);
    return CHECK.test(q) ? withTextCheck(p) || withFieldCheck(p) : ASK.test(q) && py(p) && !/\binput\(/.test(p.code) ? askParams(p) : ORDER.test(q) ? orderOfTotals(q, p) : '';
  };
  const more = (q0, p) => {
    if (!p.rd || java(p)) return ''; const q = small(q0); let t = '';
    if (STREAM.test(q) && (t = withStreams(p))) return t; if (CHECK.test(q) && (t = withInputCheck(p))) return t; if (DB.test(q) && /^(?:please |can you |how (?:do|can) i |also |now )*(?:save|write|store|export|put|load|upload|insert|keep|send)\b/.test(q) && (t = withHanaTable(p))) return t;
    if (SAVE.test(q) && (t = withCallerSave(q0, p))) return t; if (ASK.test(q) && (t = withAsk(p))) return t; if (CHAT.test(q) && (t = withChat(p))) return t;
    if (FIRST.test(q) && (t = withFirst(q, p))) return t; if (ORDER.test(q) && (t = withOrder(q, p))) return t; if (AVERAGE.test(q) && (t = withAverage(q, p))) return t; if (CHART.test(q) && (t = withChart(q, p))) return t; if (SERVICE.test(q) && (t = withService(q0, p))) return t; return withParams(q0, p);
  };
  const change = F.programChange; F.programChange = (q0, p) => early(q0, p) || change(q0, p) || more(q0, p);
  F.moreKit = { columnsOf, SERVICE, STREAM, CHECK, ASK, SAVE, CHAT, FIRST, ORDER, AVERAGE, CHART, re, small, withService, ownFns, importInto };
})();
