/* "Write a test for it" for a pasted Python program.
   The expected values are no guesses. The function runs in the small Python of js/fakellm-code-run.js first, with
   sample values. Calls that go outside (a web service, a model, a database) get a stand-in, in the trial and in the
   test. A test with stand-ins is shown only when it passes there. */
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut, K = F.changeKit;
  const { fence, esc, uniq, target, paramsOf, insideOf, sample } = X;
  const { tick, and, pieces, close } = F.codeKit;
  const { known, programOf, argsFor, bodyOf } = O;

  const PYTEST = 'Save it as `test_main.py` next to the program and run `pytest` (`pip install pytest`).';
  // first = "The program has no function …" with the changed program
  const answer = (tag, code, notes, first) => `Here is a test${first ? `. ${first}\n\nThe test` : ''}:\n\n${fence(tag, code)}\n\n${notes.filter(Boolean).join('\n\n')}`;
  const indent = (lines, pad = '    ') => lines.join('\n').split('\n').map(l => (l ? pad + l : l)).join('\n');
  const kindOfValue = v => (/^\[/.test(v) ? 'list' : /^\{/.test(v) ? 'dict' : /^["']/.test(v) ? 'str' : /^-?\d/.test(v) ? 'num' : '');
  // 'Asha' of Python's own output as "Asha"
  // defaultdict, Counter and OrderedDict are equal to a normal dictionary with the same content, so the test shows the simple form
  const simple = v => {
    for (let m; (m = /\b(?:defaultdict\((?:<class ["'][\w.]+["']>|None|<function[^>]*>)(?:, (?=\{))?|(?:Counter|OrderedDict)\()/.exec(v));) {
      const from = m.index + m[0].length, to = F.codeKit.close(v, m.index + m[0].indexOf('(')); if (to < 0) return v; v = v.slice(0, m.index) + (v.slice(from, to).trim() || '{}') + v.slice(to + 1);
    } return v;
  };
  const quoted = v => simple(v).replace(/'((?:[^'"\\])*)'/g, '"$1"');
  const EMPTY = { '[]': 'an_empty_list', '""': 'an_empty_text', '{}': 'an_empty_dictionary' };
  const NAMES = { ...EMPTY, 0: '0', '-1': 'a_negative_number' };
  const neutral = v => /^(?:\[\]|\{\}|''|""|0|0\.0|None|False|set\(\)|\(\))$/.test(v);

  // lines at the top of the file that work as soon as the test imports it
  const runsOnImport = p => {
    const WORKS = /\binput\(|\bopen\(|\.(?:invoke|run|create|load|execute|connect|fit)\(|\bread_\w+\(|create_(?:react_)?agent\(|\basyncio\.run\(/;
    const works = r => !r.deep && !/^(?:import|from|def|async def|class|if __name__)\b|^@/.test(r.t) && (/^(?:print\(|for\b|while\b|with\b)/.test(r.t) || (/^\w+(?:\.\w+)+\(/.test(r.t) && !/^\w+(?:\.\w+)*\.(?:add_\w+|append|update|insert|register\w*|include_\w+|\w*[cC]onfig\w*|set\w*|mount)\(/.test(r.t)) || WORKS.test(r.t));
    // a try at the top: its first line counts, unless it only looks whether a package is there
    const tried = r => !r.deep && /^try:$/.test(r.t) && p.rd.rows.find(x => x.a > r.b && !x.note && !/^(?:import|from)\b/.test(x.t) && x.deep);
    const l = p.rd.rows.map(r => (works(r) ? r : tried(r))).filter(Boolean); if (!l.length) return '';
    const text = l[0].t.replace(/:$/, ''), shown = text.length > 60 ? `${text.slice(0, 57)}…` : text;
    const [it, they] = l.length === 1 ? ['it', 'it runs'] : ['such lines', 'they run'];
    return `The import runs the whole file, also line ${l[0].a} (${tick(shown)})${l.length === 1 ? '' : ' and what follows'}. Put ${it} below ${tick('if __name__ == "__main__":')}, then ${they} only when you start the program yourself.`;
  };
  // the same program with the work at its end below if __name__, null when it does no harm or stands elsewhere
  const guarded = (p, always) => {
    const L = p.code.replace(/\s+$/, '').split('\n'), top = p.rd.rows.filter(r => !r.deep); if (L.length > 45 || !p.rd.C.fns.length || top.some(r => /^if __name__/.test(r.t)) || /\bimport streamlit\b/.test(p.code)) return null;
    let i = top.length; const still = r => /^(?:import|from|def|async def|class)\b|^@/.test(r.t); while (i > 0 && !still(top[i - 1])) i--;
    const tail = top.slice(i), at = tail.findIndex(r => /^(?:print\(|for\b|while\b|with\b|if\b|try\b)/.test(r.t) || new RegExp(`(?<![\\w.])(?:${p.rd.C.fns.map(esc).join('|')})\\(|\\b(?:open|input)\\(|\\.(?:run|invoke|create|execute)\\(`).test(r.t)); if (at < 0) return null;
    const alone1 = F.pyRun(p.code, { asModule: true, calls: [] }); if (!always && known(alone1) && !alone1.error) return null; const from = tail[at].a - 1; if (L.slice(from).some(x => /^(?:def|class|async def|@)/.test(x))) return null;
    const code = `${L.slice(0, from).join('\n').replace(/\s+$/, '')}\n\n\nif __name__ == "__main__":\n${indent(L.slice(from))}`; const q = { ...programOf(code), tag: 'python' }; return q.rd ? q : null;
  };
  // a client that asks for a key as soon as it is made
  const needsKey = p => {
    const m = !/gen_ai_hub/.test(p.code) && p.rd.rows.find(r => !r.deep && /=\s*(?:openai\.)?(?:Async)?(?:OpenAI|ChatOpenAI|OpenAIEmbeddings)\(/.test(r.t) && !/api_key/.test(r.t));
    return m ? `${tick(m.t.replace(/\([\s\S]*$/, '(…)'))} wants a key as soon as the file is loaded, also in a test. Any text will do: ${tick('OPENAI_API_KEY=test pytest')}.` : '';
  };

  /* ---------- a function alone ---------- */
  const LIBS = /^(?:math|collections|functools|itertools|json|re|string|operator|statistics|dataclasses|enum|abc|typing|copy|heapq|time|datetime|random)$/;
  const LITERAL = /^\w+(?:\s*:[^=]+)?\s*=\s*(?:["'[{]|\(\s*["'\d]|-?\d|True|False|None|re\.compile)/;
  // the text of a function with the helpers and constants that it uses, without decorators and foreign packages
  const partsOf = (fn, p) => {
    const L = p.code.split('\n'), seen = new Set(), parts = [];
    const look = text => uniq(text.match(/\b[A-Za-z_]\w*\b/g) || []).filter(w => w !== fn).forEach(add);
    function add(name) {
      if (seen.has(name)) return; seen.add(name);
      const f = (p.rd.C.fns.includes(name) || p.rd.C.cls.includes(name)) && insideOf(name, p);
      if (f && f.head && !f.head.deep) { const text = L.slice(f.head.a - 1, f.end).join('\n'); look(text); parts.push(text); return; }
      const row = p.rd.rows.find(r => !r.deep && target(r) === name && LITERAL.test(r.t));
      if (row) { const text = L.slice(row.a - 1, row.b).join('\n'); look(text); parts.push(text); }
    }
    add(fn);
    const imports = p.rd.rows.filter(r => !r.deep && /^(?:import|from)\s/.test(r.t)).flatMap(r => {
      const from = /^from\s+(\w+)/.exec(r.t); if (from) return LIBS.test(from[1]) ? [r.t] : [];
      return r.t.slice(7).split(',').map(x => x.trim()).filter(x => LIBS.test(x.split(/[\s.]/)[0])).map(x => `import ${x}`);
    });
    return [...imports, '', ...parts].join('\n').trim();
  };
  // the program itself when it can run, otherwise only the function
  const alone = (fn, p) => {
    const whole = F.pyRun(p.code, { asModule: true, calls: [], inputs: ['5', '5'] }); if (known(whole) && !whole.error) return p;
    const code = partsOf(fn, p), q = { ...programOf(code), tag: 'python', whole: p }; const r = q.rd && F.pyRun(code, { asModule: true });
    return known(r) && !r.error ? q : null;
  };

  /* ---------- plain functions ---------- */
  // a tool of LangChain or of SAP's SDK is an object: get_weather.invoke({"city": "Pune"})
  const wrapped = (fn, p) => {
    const f = insideOf(fn, p), before = (f && f.before && f.before.t) || '';
    return /^@tool\b/.test(before) && /langchain|crewai/.test(p.code) ? 'invoke' : /^@function_tool\b/.test(before) && /gen_ai_hub/.test(p.code) ? 'execute' : '';
  };
  const callOf = (fn, args, names, how) => {
    if (how === 'invoke') return `${fn}.invoke({${args.map((a, i) => `"${names[i]}": ${a}`).join(', ')}})`;
    if (how === 'execute') return `${fn}.execute(${args.map((a, i) => `${names[i]}=${a}`).join(', ')})`;
    return `${fn}(${args.join(', ')})`;
  };
  // the results of several calls: [{ args, value, out, error, kind }]
  const results = (fn, q, lists) => {
    const run = calls => { const r = F.pyRun(q.code, { asModule: true, calls, inputs: Array(8).fill('5'), steps: 120000 }); return known(r) && r.calls ? r : null; };
    const r = run(lists.map(a => `${fn}(${a.join(', ')})`)); if (!r) return [];
    const l = r.calls.map((c, i) => ({ args: lists[i], ...c })); l.loose = r.notes || [];
    const gen = l.filter(c => /^<generator/.test(c.value || '')); if (!gen.length) return l;
    const g = run(gen.map(c => `list(${fn}(${c.args.join(', ')}))`)); if (!g) return [];
    gen.forEach((c, i) => Object.assign(c, g.calls[i], { list: true })); return l;
  };
  const LONG = /-?\d+\.\d{7,}/;
  const near = v => String(Number(Number(v).toFixed(4)));
  const assertion = (call0, c) => {
    const call = c.list ? `list(${call0})` : call0;
    if (c.value === 'True') return `assert ${call}`;
    if (c.value === 'False') return `assert not ${call}`;
    if (c.value === 'None') return `assert ${call} is None`;
    if (/^deque\(\[/.test(c.value)) return `assert list(${call}) == ${quoted(c.value.replace(/^deque\(([\s\S]*?)(?:, maxlen=\d+)?\)$/, '$1'))}`;
    if (LONG.test(c.value)) return /^-?[\d.]+$/.test(c.value) ? `assert ${call} == pytest.approx(${near(c.value)}, abs=0.001)` : '';
    return `assert ${call} == ${quoted(c.value)}`;
  };
  // a long line of a test in several lines
  const broken = line => {
    const m = /^((?:assert .+? == )|(?:[\w.[\]]+ = ))(\[.+\]|\{.+\})$/.exec(line); if (line.length < 85 || !m) return line;
    return `${m[1]}${m[2][0]}\n${pieces(m[2].slice(1, -1)).map(x => `    ${x},`).join('\n')}\n${m[2].slice(-1)}`;
  };
  const rowsText = v => `[\n${pieces(v.slice(1, -1)).map(x => `    ${x},`).join('\n')}\n]`;

  // the borders of "if points >= 90": the values around each number at which the result changes
  const borders = (fn, q) => {
    const ps = paramsOf(fn, q); if (ps.length !== 1) return null; const n = esc(ps[0].n);
    const LIMIT = new RegExp(`\\b${n}\\s*[<>]=?\\s*(-?\\d+)\\b(?!\\.)|\\b(-?\\d+)\\s*<=?\\s*${n}\\b`, 'g');
    const found = uniq([...bodyOf(fn, q).matchAll(LIMIT)].map(m => Number(m[1] || m[2]))).sort((a, b) => b - a); if (!found.length || found.length > 5) return null;
    const points = uniq(found.flatMap(c => [c + 1, c, c - 1])), l = results(fn, q, points.map(x => [String(x)]));
    if (l.length !== points.length || l.some(c => c.error || c.value === 'None')) return null; const at = x => l[points.indexOf(x)], use = [];
    found.forEach(c => { if (at(c).value !== at(c - 1).value) use.push(c, c - 1); else if (at(c + 1).value !== at(c).value) use.push(c + 1, c); }); if (use.length < 2) return null;
    const rows = uniq(use).map(at), about = rows.some(c => LONG.test(c.value)); return { n: ps[0].n, about, rows: rows.map(c => [c.args[0], about ? near(c.value) : quoted(c.value)]) };
  };
  // sample values for a yes/no function until both answers came up
  const TRY = {
    num: ['4', '7', '0', '1', '2', '10', '-1', '100'], str: ['"level"', '"abc"', '""', '"asha@example.com"', '"Secret-123"', '"12345"', '"A"'], list: ['[1, 2, 3]', '[3, 1, 2]', '[]', '[1, 1]'],
    'num num': [['5', '3'], ['3', '5'], ['4', '4']], 'str str': [['"level"', '"level"'], ['"abc"', '"abcd"'], ['"abcd"', '"abc"'], ['"listen"', '"silent"']],
  };
  const bothWays = (fn, q, first) => {
    const l0 = TRY[first.args.map(kindOfValue).join(' ')]; if (!l0) return [first]; const l = results(fn, q, l0.map(x => [].concat(x))).filter(c => !c.error);
    const yes = l.filter(c => c.value === 'True'), no = l.filter(c => c.value === 'False'); return yes.length && no.length ? [yes[0], no[0], ...yes.slice(1, 2)] : [first];
  };
  // def chunk_text(text, size=500, overlap=50): with small numbers one can see what happens
  const small = (fn, q, args) => {
    const big = paramsOf(fn, q).filter(x => /^\d{2,}$/.test(x.value) && /size|chunk|max|limit|width|length|words|tokens|chars|step|overlap/i.test(x.n)); if (!big.length || !args.length || !/^["[]/.test(args[0])) return null;
    const first = /^"/.test(args[0]) ? '"abcdefghij"' : '[1, 2, 3, 4, 5, 6]'; const c = results(fn, q, [[first, ...args.slice(1), ...big.map(x => `${x.n}=${/overlap/i.test(x.n) ? 1 : 4}`)]])[0];
    return c && !c.error && c.value !== 'None' ? c : null;
  };
  // {"E1": 12}.get(employee_id, 0): a known and an unknown key
  const lookup = (fn, q, args) => {
    const b = bodyOf(fn, q), ps = paramsOf(fn, q); if (!ps.length) return null; const n = esc(ps[0].n);
    const m = new RegExp(`(\\{[^{}]*\\}|\\b[A-Za-z_]\\w*)(?:\\.get\\(\\s*${n}\\b|\\[\\s*${n}\\s*\\])`).exec(b); if (!m) return null;
    const row = /^\{/.test(m[1]) ? m[1] : (q.rd.rows.find(r => target(r) === m[1] && /=\s*\{/.test(r.t)) || { t: '' }).t; const key = /\{\s*("[^"]*"|'[^']*'|-?\d+)\s*:/.exec(row); if (!key) return null;
    const [yes, no] = results(fn, q, [[key[1], ...args.slice(1)], [/^-?\d/.test(key[1]) ? '99999' : '"unknown"', ...args.slice(1)]]); return yes && !yes.error ? { yes, no: no || {}, n: ps[0].n } : null;
  };

  /* ---------- a function that reads or writes a file ---------- */
  const TMP = `${tick('tmp_path')} is an empty folder that pytest makes for each test. So the test brings its own file and does not touch yours.`;
  // JSON text as a Python value
  const asPython = text => { const r = F.pyRun(`import json\njson.loads(${JSON.stringify(text)})`, { last: {} }); return known(r) && r.last ? quoted(r.last) : ''; };
  const constant = n => n.replace(/\.\w+$/, '').replace(/^.*\//, '').replace(/\W+/g, '_').toUpperCase();
  // how the sample file gets into the test: { above: constant in front of the tests, lines, needs }
  const brought = (name, text, where) => {
    const json = /\.json$/.test(name) && asPython(text), short = JSON.stringify(text); if (json) return json.length > 70 ? { above: `${constant(name)} = ${json.startsWith('[') ? rowsText(json) : `{\n${pieces(json.slice(1, -1)).map(x => `    ${x},`).join('\n')}\n}`}`, lines: [`${where}.write_text(json.dumps(${constant(name)}))`], needs: 'import json', value: json, as: constant(name) } : { lines: [`${where}.write_text(json.dumps(${json}))`], needs: 'import json', value: json };
    return short.length + where.length > 66 && !/"""|\\/.test(text) ? { above: `${constant(name)} = """${text}"""`, lines: [`${where}.write_text(${constant(name)})`] } : { lines: [`${where}.write_text(${short})`] };
  };
  const ofFile = (fn, p, q, base) => {
    const params = paramsOf(fn, q).filter(x => !x.value), made = Object.entries(base.made || {}), out = Object.entries(base.files || {}).map(([n, t]) => [n, t.replace(/\r\n/g, '\n')]); const names = uniq([...made, ...out].map(x => x[0])); if (!names.length || names.length > 2) return null;
    const given = n => base.args.findIndex(a => a === `"${n}"`), fixed = names.filter(n => given(n) < 0), needs = [], above = [], start = []; if (names.some(n => (base.value || '').includes(n) || (base.out || '').includes(n))) return null;
    const place = n => (given(n) < 0 ? `(tmp_path / "${n}")` : names.length - fixed.length === 1 ? 'file' : params[given(n)].n); names.filter(n => given(n) >= 0).forEach(n => start.push(`${place(n)} = tmp_path / "${n}"`)); if (fixed.length) start.push('monkeypatch.chdir(tmp_path)');
    let same = null; const fill = l => l.flatMap(([n, t]) => { const b = brought(n, t, place(n)); if (b.above && !above.includes(b.above)) above.push(b.above); if (b.needs) needs.push(b.needs); if (b.as && b.value === quoted(base.value || '')) same = b.as; return b.lines; });
    if (/^(?:<|dict_|range\()/.test(base.value || '')) return null; const call = `${fn}(${base.args.map(a => { const n = names.find(x => a === `"${x}"`); return n ? place(n) : quoted(a); }).join(', ')})`, ask = (value, printed) => (value === 'None' ? (printed ? [call, `assert capsys.readouterr().out == ${JSON.stringify(printed)}`] : [call]) : [assertion(call, { value })]);
    const func = (name, lines) => `def ${name}(${['tmp_path', ...(fixed.length ? ['monkeypatch'] : []), ...(lines.some(x => /\bcapsys\b/.test(x)) ? ['capsys'] : [])].join(', ')}):\n${indent(lines.map(broken))}`;
    const first = [...start, ...fill(made)], result = same && base.value !== 'None' ? [`assert ${call} == ${same}`] : ask(base.value, base.out); if (result.some(x => !x)) return null;
    const wrote = out.map(([n, t]) => { const json = /^\s*[[{]/.test(t) && asPython(t); if (json && (t.length > 60 || /\n/.test(t))) { needs.push('import json'); return `assert json.loads(${place(n)}.read_text()) == ${json}`; } return `assert ${place(n)}.read_text() == ${JSON.stringify(t)}`; });
    const tests = [func(`test_${fn}`, [...first, ...result, ...wrote])], notes = [TMP];
    // the same with an empty file, and without a file when the function has an answer for that
    const run = files => { const r = F.pyRun(q.code, { asModule: true, files, calls: [`${fn}(${base.args.join(', ')})`] }); return known(r) && r.calls && r.calls[0]; };
    if (made.length === 1 && base.value !== 'None') {
      const [n, t] = made[0], head = /\.csv$/.test(n) && /DictReader|next\(/.test(p.code) ? `${t.split('\n')[0]}\n` : '', c = !/\.json$/.test(n) && run({ [n]: head });
      if (c && !c.error && c.value !== base.value) tests.push(func(`test_${fn}_of_an_empty_file`, [...start, `${place(n)}.write_text(${JSON.stringify(head)})`, ...ask(c.value, c.out)])); else if (c && c.error) notes.push(`With an empty file the function stops with ${tick(c.error)}. Decide what should come out there, then write a test for that, too.`);
      const none = /FileNotFoundError|\bexcept\b|exists\(\)|isfile\(/.test(bodyOf(fn, q)) && run({}); if (none && !none.error && given(n) >= 0) tests.push(func(`test_${fn}_without_a_file`, ask(none.value, none.out).map(x => x.replace(new RegExp(`\\b${place(n)}\\b`), `tmp_path / "missing${(/\.\w+$/.exec(n) || [''])[0]}"`))));
    }
    return { out: [...above.map(x => ({ above: x })), ...tests], notes, needs };
  };

  // the tests of one function: { out: [functions of the test file], notes }
  const testsOf = (fn, p, q) => {
    const base = argsFor(fn, q);
    if (base && (base.made || base.files)) {
      const r = O.run(q.code, { asModule: true, calls: [`${fn}(${base.args.join(', ')})`] }), own = known(r) && r.calls && r.calls[0]; if (!own || own.error) return null;
      if (r.made || r.files) return ofFile(fn, p, q, { ...base, ...own, made: r.made, files: r.files });
    } if (!base || /object at 0x|<function|<bound/.test(base.value || '')) return null;
    const params = paramsOf(fn, q).filter(x => !x.value), names = params.map(x => x.n), body = bodyOf(fn, q), how = wrapped(fn, p); const out = [], notes = [];
    const call = c => callOf(fn, c.args.map(quoted), names, how); const asks = /\binput\(/.test(body);
    const func = (name, lines, more = '') => out.push(`def ${name}(${[more, asks ? 'monkeypatch' : ''].filter(Boolean).join(', ')}):\n${indent([...(asks ? ['monkeypatch.setattr("builtins.input", lambda text="": "5")'] : []), ...lines].map(broken))}`);
    const first = results(fn, q, [base.args]); if (!first.length) return null;
    if (first.loose.includes('random')) {
      const m = /randint\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(body); if (!m || !/^-?\d+$/.test(first[0].value || '')) return null;
      out.push(`def test_${fn}():\n    for _ in range(100):\n        assert ${m[1]} <= ${call(base)} <= ${m[2]}`); return { out, notes: ['The result is random, so the test cannot ask for one value. It checks what must be true for every result.'] };
    }
    if (first.loose.includes('now')) return null;
    // known results (is_even, factorial …), the borders of a condition, keys of a table, small numbers
    const rows = base.args.some(a => /^\[\{/.test(a)), examples = rows ? [] : O.examples(fn, params.length); const right = examples.length ? results(fn, q, examples.map(x => pieces(x[0]))) : [];
    const fits = (c, i) => !c.error && O.same(c.value, examples[i][1]), good = right.filter(fits), wrong = right.findIndex((c, i) => !fits(c, i));
    const edge = !good.length && borders(fn, q), look = lookup(fn, q, base.args), few = small(fn, q, base.args);
    if (edge) {
      const want = edge.about ? 'pytest.approx(expected, abs=0.001)' : 'expected';
      out.push(`@pytest.mark.parametrize("${edge.n}, expected", [\n${edge.rows.map(r => `    (${r[0]}, ${r[1]}),`).join('\n')}\n])\ndef test_${fn}(${edge.n}, expected):\n    assert ${callOf(fn, [edge.n], names, how)} == ${want}`);
      notes.push('Most mistakes stand at the borders, so the test takes the values directly at and next to each limit.');
    }
    const l = look ? [look.yes] : few ? [few] : good.length ? good.slice(0, 4) : /^(?:True|False)$/.test(base.value) ? bothWays(fn, q, first[0]) : [first[0]]; if (l[0].error) return null;
    if (!edge || new RegExp(`\\b${fn}\\(`).test(body)) {
      if (l[0].value === 'None' && !look) { if (!l[0].out || asks) return null; func(`test_${fn}`, [call(l[0]), `assert capsys.readouterr().out == ${JSON.stringify(l[0].out)}`], 'capsys'); } else {
        const big = l[0].args.findIndex(a => a.length > 45 && /^\[/.test(a)), name = big >= 0 ? params[big].n : ''; const one = c => assertion(call(c), c);
        const lines = big >= 0 ? [`${name} = ${rowsText(quoted(l[0].args[big]))}`, one({ ...l[0], args: l[0].args.map((a, i) => (i === big ? name : a)) })] : l.map(one).filter(Boolean);
        if (!lines.length || !lines[lines.length - 1]) return null; func(`test_${fn}`, lines);
        if (big >= 0 && rows && /\bif\b/.test(body)) notes.push('The second entry must not count, so the test finds a wrong condition.');
      }
    }
    if (look && look.no.value !== undefined && !look.no.error) func(`test_${fn}_of_an_unknown_${look.n}`, [assertion(call(look.no), look.no)]);
    else if (look && look.no.error) { out.push(`def test_${fn}_of_an_unknown_${look.n}():\n    with pytest.raises(${look.no.kind}):\n        ${call(look.no)}`); notes.push(`An unknown ${tick(look.n)} ends with ${tick(look.no.kind)}. If you want another answer there, change the program and the second test.`); }
    // searching: the case "not there"
    if (l[0].args.length === 2 && kindOfValue(l[0].args[0]) === 'list' && kindOfValue(l[0].args[1]) === 'num' && /search|find|index|contains|position/i.test(fn)) { const c = results(fn, q, [[l[0].args[0], '99']])[0]; if (c && !c.error) func(`test_${fn}_not_found`, [assertion(call(c), c)]); }
    // what happens with nothing, and which values does the function refuse?
    const asked = new Set(l.map(c => c.args.join(', '))), EDGE = { list: ['[]'], str: ['""'], dict: ['{}'], num: ['0', '-1'] }, raises = /\braise\b/.test(body); const from = l[0].args.findIndex(a => EDGE[kindOfValue(a)]);
    const more = look ? [] : l[0].args.flatMap((a, j) => (EDGE[kindOfValue(a)] || []).map(v => [j, v])).filter(([j, v]) => raises || (j === from && v !== '-1') || v === '0').map(([j, v]) => l[0].args.map((a, k) => (k === j ? v : a))).filter(a => !asked.has(a.join(', ')));
    if (!edge || raises) results(fn, q, more).forEach((c, k) => {
      const j = more[k].findIndex((a, x) => a !== l[0].args[x]), v = more[k][j], own = c.error && new RegExp(`\\braise ${c.kind}\\b`).test(body);
      if (own) out.push(`def test_${fn}_refuses_${NAMES[v]}():\n    with pytest.raises(${c.kind}):\n        ${call(c)}`);
      else if (!c.error && EMPTY[v] && neutral(c.value) && !out.some(x => x.includes(`_of_${EMPTY[v]}(`))) func(`test_${fn}_of_${EMPTY[v]}`, [assertion(call(c), c)]);
      else if (c.error && /^(?:\[\]|""|0)$/.test(v) && !/^(?:TypeError|RecursionError)$/.test(c.kind) && notes.length < 3) notes.push(`With ${tick(v)} the function stops with ${tick(c.error)}. Decide what should come out there, then write a test for that, too.`);
    });
    if (wrong >= 0 && (good.length || !/^(?:TypeError|AttributeError)/.test(right[wrong].error || ''))) notes.unshift(`Careful: ${tick(`${fn}(${examples[wrong][0]})`)} gives ${tick(right[wrong].error || right[wrong].value)}, but it should be ${tick(examples[wrong][1])}. Say "What is wrong with it?", and I look for the mistake.`);
    if (how) notes.push(`${tick(how === 'invoke' ? '@tool' : '@function_tool()')} makes an object of the function. That is why the test calls it with ${tick(how === 'invoke' ? '.invoke({…})' : '.execute(…)')}.`);
    return out.length ? { out, notes } : null;
  };
  // the test file: imports of Python, of packages, of the program
  const file = (names, parts, more = []) => {
    const all = parts.join('\n\n\n'), std = more.filter(x => /^import (?:asyncio|json|os|runpy)$/.test(x)), mock = more.filter(x => /^from unittest/.test(x)), rest = more.filter(x => !std.includes(x) && !mock.includes(x));
    return `${[uniq([...std, ...mock]).join('\n'), uniq([...(/\bpytest\./.test(all) ? ['import pytest'] : []), ...rest]).join('\n'), `from main import ${uniq(names).join(', ')}`].filter(Boolean).join('\n\n')}\n\n\n${all}`;
  };
  const plain = (p, first) => {
    const fns = p.rd.C.fns.filter(f => !/^(?:_|main$|test_)/.test(f) && insideOf(f, p) && !insideOf(f, p).head.deep).slice(0, 4), above = [], parts = [], notes = [], used = [], needs = [];
    for (const f of fns) { const q = alone(f, p), t = q && testsOf(f, p, q); if (t) { above.push(...t.out.filter(x => x.above).map(x => x.above)); needs.push(...(t.needs || [])); t.out = t.out.filter(x => !x.above); parts.push(...t.out); notes.push(...t.notes); used.push(f, ...p.rd.C.cls.filter(c => new RegExp(`\\b${c}\\(`).test(t.out.join('\n')))); } }
    return parts.length ? answer('python', file(used, above.length ? [`${uniq(above).join('\n')}\n\n\n${parts[0]}`, ...parts.slice(1)] : parts, needs), [...uniq(notes).slice(0, 3), runsOnImport(p), PYTEST], first) : '';
  };

  /* ---------- the trial with stand-ins: a small unittest.mock and pytest ---------- */
  const MOCK = `
class _Call:
    def __init__(self, args, kwargs):
        self.args = args
        self.kwargs = kwargs
    def __repr__(self):
        return "call(" + ", ".join([repr(a) for a in self.args] + [k + "=" + repr(v) for k, v in self.kwargs.items()]) + ")"

class MagicMock:
    def __init__(self, return_value=None, side_effect=None, **more):
        self._kids = {}
        self.call_count = 0
        self.call_args = None
        self.side_effect = side_effect
        if return_value is not None:
            self.return_value = return_value
        for k, v in more.items():
            setattr(self, k, v)
    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        kid = MagicMock()
        setattr(self, name, kid)
        return kid
    def __call__(self, *args, **kwargs):
        self.call_count += 1
        self.call_args = _Call(args, kwargs)
        e = self.side_effect
        if e is None:
            return self.return_value
        if isinstance(e, list):
            e = e.pop(0)
            if not isinstance(e, Exception):
                return e
        if isinstance(e, Exception):
            raise e
        return e(*args, **kwargs)
    def __getitem__(self, i):
        if i not in self._kids:
            self._kids[i] = MagicMock()
        return self._kids[i]
    def __iter__(self):
        return iter([])
    def __repr__(self):
        return "<MagicMock>"
    def __enter__(self):
        return self
    def __exit__(self, *a):
        return False
    def assert_called_once(self):
        assert self.call_count == 1

AsyncMock = MagicMock

class _Raises:
    def __init__(self, kind):
        self.kind = kind
    def __enter__(self):
        return self
    def __exit__(self, kind, value, tb):
        if kind is None:
            raise AssertionError("no error came")
        return issubclass(kind, self.kind)

class _Near:
    def __init__(self, x, d):
        self.x = x
        self.d = d
    def __eq__(self, o):
        return abs(self.x - o) <= self.d

class pytest:
    @staticmethod
    def raises(kind):
        return _Raises(kind)
    @staticmethod
    def approx(x, abs=0.000001):
        return _Near(x, abs)

class RequestException(Exception):
    pass
class HTTPError(RequestException):
    pass
class ConnectionError(RequestException):
    pass
class Timeout(RequestException):
    pass
class BaseModel:
    def __init__(self, **more):
        for k, v in more.items():
            setattr(self, k, v)
`;
  // lines that only the real MagicMock needs
  const real = l => l.filter(x => !/\.__enter__\.return_value = /.test(x));
  const passes = (parts, lines) => { const r = F.pyRun(`${MOCK}\n${parts}\n\ndef _test():\n${indent(real(lines))}\n\n_test()\n`, { steps: 150000 }); return known(r) && !r.error; };
  // what does this expression give after these lines? { value } or { error, kind }
  const valueIn = (parts, lines, e) => {
    const r = F.pyRun(`${MOCK}\n${parts}\n\ndef _test():\n${indent([...real(lines), `return ${e}`])}\n`, { steps: 150000, asModule: true, calls: ['_test()'] });
    return !known(r) ? null : r.error ? { error: r.error, kind: r.kind } : r.calls[0];
  };

  /* ---------- which calls of a function go outside? ---------- */
  const PAGE = 'Employees get 30 leave days.', NET = /^(?:requests|httpx)$/;
  const BUILTIN = /^(?:print|len|str|int|float|bool|list|dict|set|tuple|sorted|sum|max|min|range|enumerate|zip|map|filter|any|all|abs|round|isinstance|type|next|iter|repr|open|input|super|reversed|format|getattr|hasattr|os|logging|logger|log|Exception|ValueError|KeyError|TypeError|RuntimeError|IndexError|TimeoutError|asyncio)$/;
  const WORD = /^(?:if|else|elif|for|in|not|and|or|is|return|try|except|finally|with|as|while|raise|yield|lambda|None|True|False|async|await|pass|break|continue|from|import|assert|del|global|def|class|self|cls)$/;
  const PATH = '((?:\\.\\w+|\\[(?:-?\\d+|["\']\\w+["\'])\\])*)';
  const word = v => `(?<![\\w."'])${esc(v)}`;
  // a text as a line of Python: '{"answer": "30 days"}' reads better than one with \"
  const lit = t => (/"/.test(t) && !/['\\\n]/.test(t) ? `'${t}'` : JSON.stringify(t));
  // the entries of an answer that comes as JSON, as the program names them
  const SAYS = { answer: '30 days', topic: 'leave', summary: 'The printer is broken.', translation: 'Der Drucker funktioniert nicht.', language: 'German', category: 'hardware', sentiment: 'negative', reason: 'It does not print.' };
  const formOf = keys => `{${keys.map(k => `"${k}": ${SAYS[k] ? `"${SAYS[k]}"` : sample(k, '', false)}`).join(', ')}}`;
  const keysOf = p => ((F.answerKeys && F.answerKeys(p)) || []);
  // what the last name of a path gives in the test: .content, .output_text, .status_code
  const valueAt = (path, text) => {
    const n = (/(\w+)["'\]]*$/.exec(path) || [])[1] || ''; const FIX = { id: '"d1"', name: '"Asha"', model: '"gpt-5-mini"', url: '"https://example.com"', status: '"RUNNING"', status_code: '200', ok: 'True', tool_calls: '[]', embedding: '[0.1, 0.2]' };
    return FIX[n] || (/^(?:content|text|output_text|answer|output|page_content|summary|result)$/.test(n) ? lit(text) : /tokens?$/.test(n) ? '100' : /reason$/.test(n) ? '"stop"' : '"test"');
  };
  // nested data from the keys that are read: data["main"]["temp"], data["weather"][0]["description"]
  const nested = (paths, give) => {
    const tree = {}; paths.forEach(path => { let t = tree; path.forEach(k => { t[k] = t[k] || {}; t = t[k]; }); });
    const text = (t, key) => { const ks = Object.keys(t); if (!ks.length) return give(key); if (ks.every(k => /^#\d+$/.test(k))) return `[${text(t[ks[0]], key)}]`; return `{${ks.map(k => `"${k}": ${text(t[k], k)}`).join(', ')}}`; }; return text(tree, '');
  };
  const steps = text => [...text.matchAll(/\[(\d+)\]|\[["'](\w+)["']\]|\.get\(\s*["'](\w+)["'][^)]*\)/g)].map(m => (m[1] ? `#${m[1]}` : m[2] || m[3]));
  // the data of a web service, by the keys that the function reads
  const dataFor = (v, fn, p) => {
    const body = bodyOf(fn, p), all = `${body}\n${p.rd.rows.filter(r => !r.deep || r.t.includes(`${fn}(`)).map(r => r.t).join('\n')}`; const SUB = '((?:\\[(?:\\d+|["\']\\w+["\'])\\]|\\.get\\(\\s*["\']\\w+["\'][^)]*\\))+)';
    const at = [`\\.json\\(\\)${SUB}`, `${esc(fn)}\\([^()]*\\)${SUB}`, ...(v ? [`${word(v)}${SUB}`] : [])]; const paths = at.flatMap(x => [...all.matchAll(new RegExp(x, 'g'))].map(m => steps(m[1])));
    const list = () => { for (const m of body.matchAll(/\bfor\s+(\w+)\s+in\s/g)) { const r = O.rowsFor(m[1], body); if (r) return r; } return '[{"id": 1, "name": "Asha"}]'; };
    const give = k => (/^(?:value|results?|items|data|rows|entries|orders|d)$/.test(k) ? list() : /token/.test(k) ? '"abc"' : /^(?:answer|text|message|content|summary)$/.test(k) ? '"30 days"' : /temp/.test(k) ? '21.5' : sample(k, '', false));
    if (paths.length) return nested(paths, give); return new RegExp(`\\bin\\s+(?:${v ? `${word(v)}\\b|` : ''}[\\w.]+\\.json\\(\\))`).test(all) ? list() : '{"id": 7, "name": "Asha"}';
  };
  const rowOfSql = sql => {
    const m = /SELECT\s+(?:TOP\s+\d+\s+|DISTINCT\s+)?([\s\S]+?)\s+FROM/i.exec(sql), cols = m && !/^\s*\*/.test(m[1]) ? pieces(m[1]) : ['ID', 'TEXT'];
    const l = cols.map((c, i) => (/COUNT|SUM|AVG|PRICE|AMOUNT|TOTAL|SCORE|SIM/i.test(c) ? '100' : /\bID\b/i.test(c) || !i ? '1' : '"Leave policy"')); return `(${l.join(', ')}${l.length === 1 ? ',' : ''})`;
  };
  // names and the packages that they come from
  const importsOf = p => {
    const M = new Map(), add = (list, from) => list.split(',').forEach(x => { const [a, b] = x.trim().split(/\s+as\s+/); if (a) M.set((b || a).split('.')[0], from || a); });
    for (const m of p.code.matchAll(/^\s*from\s+([\w.]+)\s+import\s+(?:\(([^)]*)\)|(.+))$/gm)) add(m[2] || m[3], m[1]); for (const m of p.code.matchAll(/^\s*import\s+(.+)$/gm)) add(m[1], ''); return M;
  };
  const localsOf = (rows, params) => new Set([...params, ...rows.flatMap(t => [...t.matchAll(/\bfor\s+([\w, ()]+?)\s+in\b|\bas\s+(\w+)|\blambda\s+([\w, ]*):|(\w+)\s*:=|^([\w, ]+?)\s*(?::[^=]+)?=(?!=)/g)].flatMap(m => (m[1] || m[2] || m[3] || m[4] || m[5] || '').split(/[,()]/).map(x => x.trim()))).filter(Boolean)]);
  // names in the statements, also inside of f"…{name}…", without attributes, texts and keyword arguments
  const namesIn = all => {
    const bare = all.replace(/\b[frbFRB]{1,2}(?=["'])/g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, m => (/\{[^}]*\}/.test(m) ? ` ${(m.match(/\{([^{}:!]*)/g) || []).join(' ').replace(/[{"']/g, ' ')} ` : '""'));
    return uniq([...bare.matchAll(/(?<![\w.])([A-Za-z_]\w*)\b(?!\s*=(?!=))/g)].map(m => m[1])).filter(n => !WORD.test(n) && !BUILTIN.test(n));
  };

  // rows of a function and of the functions of the program that it calls
  const rowsWith = (fn, p, seen = new Set()) => {
    if (seen.has(fn)) return []; seen.add(fn); const f = insideOf(fn, p); if (!f) return []; const own = f.body.map(r => r.t); const others = p.rd.C.fns.filter(g => g !== fn && own.some(t => new RegExp(`${word(g)}\\(`).test(t)));
    return [...others.flatMap(g => rowsWith(g, p, seen)), ...own];
  };
  const TEXTS = /retriev|store|search|load_docs|documents/i, MODEL = /llm|model|chain|(?<!core_)(?<!api_)client|agent|graph|rag|service|chat|bot|app|openai|anthropic/i;
  // the stand-ins of a function: S.names (arguments of the test), S.patches, S.sets (lines that say what comes back)
  const standIns = (fn, p, opt = {}) => {
    const rows = opt.rows || rowsWith(fn, p), all = rows.join('\n'), text = opt.text || '30 days'; const own = uniq(['', fn, ...p.rd.C.fns.filter(g => rows.some(t => new RegExp(`${word(g)}\\(`).test(t)))]).flatMap(g => (g ? paramsOf(g, p).map(x => x.n) : []));
    const local = localsOf(rows, [...own, ...(opt.skip || [])]), M = importsOf(p), inFile = n => p.rd.rows.find(r => !r.deep && target(r) === n);
    const S = { patches: [], sets: [], names: [], consts: [], classes: [], envs: [], still: [], http: '', model: '', db: false }, alias = [];
    const put = (path, v) => { if (v && !S.sets.some(x => x.startsWith(`${path} = `))) S.sets.push(`${path} = ${v}`); };
    const root = (v, path, patch, more) => { if (alias.some(a => a.v === v)) return; alias.push({ v, path, ...more }); S.names.push(path); S.patches.push(patch); };
    const patchOf = n => `@patch("main.${n}"${inFile(n) || M.has(n) ? '' : ', create=True'})`;
    for (const n of [...(opt.params || []), ...namesIn(all).filter(x => !local.has(x) && !p.rd.C.fns.includes(x) && !p.rd.C.cls.includes(x))]) {
      const from = M.get(n), row = inFile(n); if (from && LIBS.test(from.split('.')[0])) continue; const used = re => new RegExp(re).test(all);
      if ((opt.params || []).includes(n)) { alias.push({ v: n, path: n }); S.names.push(n); if (MODEL.test(n)) S.model = n; continue; }
      if (NET.test(n)) { const m = new RegExp(`\\b${n}\\.(get|post|put|patch|delete)\\(`).exec(all); if (!m) { if (used(`\\b${n}\\.(?:\\w*Error|\\w*Exception|Timeout|exceptions)`)) continue; return null; } if (S.http) return null; S.http = `${n}.${m[1]}`; root(S.http, m[1], `@patch("main.${S.http}")`, { exact: true }); continue; }
      if (n === 'dbapi') { S.db = true; root('dbapi.connect', 'connect', '@patch("main.dbapi.connect")', { exact: true }); continue; }
      if (/^[A-Z][A-Z_\d]*$/.test(n)) { if (!row) S.consts.push([n, '"test"', ', create=True']); else if (/\bos\./.test(row.t)) S.consts.push([n, '"test"', '']); continue; }
      if (/^[A-Z]/.test(n)) {
        if (used(`\\bexcept\\s+\\(?[\\w., ]*\\b${n}\\b`)) { S.classes.push([n, 'error', !from]); continue; }
        if (/^(?:OpenAI|AsyncOpenAI|Anthropic|OrchestrationService|ChatOpenAI|ChatBedrock\w*|ChatGoogleGenerativeAI|OpenAIEmbeddings|AzureOpenAI)$/.test(n)) { root(n, n, patchOf(n)); S.model = S.model || n; continue; }
        S.classes.push([n, used(`${word(n)}\\.[A-Z]`) ? 'names' : 'data', !from]); continue;
      }
      if (row && LITERAL.test(row.t)) continue; if (row && /=\s*(?:asyncio|threading|logging)\./.test(row.t)) { S.still.push(n); continue; } if (row && /=\s*os\./.test(row.t)) { S.consts.push([n, '"test"', '']); continue; }
      if (row || used(`${word(n)}(?:\\.\\w|\\()`) || used(`\\bin\\s+${n}\\b`)) { root(n, n, patchOf(n)); if (MODEL.test(n)) S.model = S.model || n; continue; }
      S.consts.push([n, sample(n, '', false), ', create=True']);
    }
    if (!alias.length) return null;

    // one entry of a list that comes back: d.page_content, chunk.choices[0].delta.content, row[0]
    const item = v => {
      const paths = uniq([...all.matchAll(new RegExp(`${word(v)}((?:\\.\\w+|\\[(?:\\d+|["']\\w+["'])\\])+)(?![\\w(])`, 'g'))].map(m => m[1])); if (!paths.length) return lit(text);
      if (paths.every(x => /^\[\d\]$/.test(x))) return rowOfSql(S.sql || ''); if (paths.every(x => /^\[["']/.test(x))) return nested(paths.map(steps), k => sample(k, '', false));
      if (paths.every(x => /^\.\w+$|^\.metadata\[/.test(x))) {
        const meta = uniq(paths.map(x => (/^\.metadata\[["'](\w+)/.exec(x) || [])[1]).filter(Boolean)), simple = uniq(paths.filter(x => /^\.\w+$/.test(x) && x !== '.metadata'));
        return `MagicMock(${[...simple.map(x => `${x.slice(1)}=${/^\.(?:page_content|text)$/.test(x) ? JSON.stringify(PAGE) : valueAt(x, text)}`), ...(meta.length ? [`metadata={${meta.map(k => `"${k}": ${/page/.test(k) ? '1' : '"handbook.pdf"'}`).join(', ')}}`] : [])].join(', ')})`;
      }
      S.sets.push('piece = MagicMock()', ...paths.map(x => `piece${x} = ${valueAt(x, text)}`)); return 'piece';
    };
    const names = uniq([...p.code.matchAll(new RegExp(`^[ \\t]*(\\w+)\\s*=\\s*${esc(fn)}\\(`, 'gm'))].map(m => m[1])), SUB = '((?:\\[(?:\\d+|["\']\\w+["\'])\\])+)';
    const keys = [`${esc(fn)}\\([^()]*\\)${SUB}`, ...names.map(n => `${word(n)}${SUB}`)].flatMap(x => [...p.rd.rows.filter(r => r.a > (insideOf(fn, p) || { end: 0 }).end).map(r => r.t).join('\n').matchAll(new RegExp(x, 'g'))].map(m => steps(m[1])));
    const plainResult = (v, last) => (keys.length && !/embed/i.test(`${v} ${last}`) ? nested(keys, k => (/context|documents|sources/.test(k) ? `["${PAGE}"]` : lit(text))) : TEXTS.test(`${v} ${last}`) ? `["${PAGE}"]` : /embed/i.test(`${v} ${last}`) ? '[0.1, 0.2]' : lit(text));
    const later = (i, re) => new RegExp(re).test(rows.slice(i + 1).join('\n'));

    rows.forEach((t, i) => {
      S.envs.push(...[...t.matchAll(/os\.(?:environ\[\s*|environ\.get\(\s*|getenv\(\s*)["'](\w+)["']/g)].map(m => m[1]));
      for (let k = 0; k < alias.length; k++) {
        const a = alias[k]; if (a.from > i) continue;
        for (const m of t.matchAll(new RegExp(`${word(a.v)}${a.exact ? '()' : PATH}(?:(\\()|(?![\\w(]))`, 'g'))) {
          const attrs = m[1], last = (/\.(\w+)$/.exec(attrs) || [])[1] || '';
          if (!m[2]) {
            if (attrs && !a.data && !new RegExp(`^${esc(a.v)}${PATH}\\s*=(?!=)`).test(t)) put(`${a.path}${attrs}`, valueAt(attrs, text));
            const lo = !attrs && a.result && new RegExp(`\\bfor\\s+(\\w+)\\s+in\\s+${esc(a.v)}(?![\\w.[(])`).exec(t); if (lo) put(a.path, `[${item(lo[1])}]`); continue;
          }
          const open = m.index + m[0].length - 1, end = close(t, open); if (end < 0) continue; const before = t.slice(0, m.index), rest = t.slice(end + 1), path = `${a.path}${attrs}.return_value`;
          const as = /^(\w+)\s*(?::[^=]+)?=\s*(?:await\s+)?$/.exec(before), wth = /^(?:async\s+)?with\s+$/.test(before) && /^\s*as\s+(\w+)/.exec(rest);
          if (wth) { S.sets.push(`${path}.__enter__.return_value = ${path}`); alias.push({ v: wth[1], path, from: i + 1, result: true }); continue; }
          if (last === 'json') { const v = as && !rest.trim() ? as[1] : null; S.sets.push(`${path} = ${dataFor(v, fn, p)}`); if (v) alias.push({ v, path, data: true, from: i + 1 }); continue; }
          if (/^execute/.test(last)) { S.sql = t; if (!as) continue; } if (/^(?:raise_for_status|commit|rollback|close|append|write|error|info|warning|add|update|exception|debug)$/.test(last)) continue;
          if (/^fetch(?:all|many)$/.test(last)) { put(path, `[${rowOfSql(S.sql || all)}]`); continue; } if (last === 'fetchone') { put(path, rowOfSql(S.sql || all)); continue; }
          const tail = new RegExp(`^${PATH}`).exec(rest)[1], after = rest.slice(tail.length), lo = /\bfor\s+(\w+)\s+in\s+(?:await\s+)?$/.exec(before);
          if (lo && !tail) { put(path, `[${item(lo[1])}]`); continue; }
          if (/^\(/.test(after)) {
            // a method of the result: .json()["answer"], .content.strip(), .cursor()
            const y = /^(.*)\.(\w+)$/.exec(tail); if (!y) continue; const more = after.slice(close(after, 0) + 1), p2 = `${path}${tail}.return_value`;
            if (y[2] === 'json') S.sets.push(`${p2} = ${dataFor(null, fn, p)}`); else if (/^fetch/.test(y[2])) put(p2, y[2] === 'fetchone' ? rowOfSql(t) : `[${rowOfSql(t)}]`); else if (y[2] === 'model_dump') put(p2, formOf(keysOf(p))); else if (/^(?:strip|lower|upper|split|replace|startswith|splitlines)$/.test(y[2]) && y[1]) put(`${path}${y[1]}`, lit(text)); else if (/^\.model_dump\(/.test(more)) put(`${p2}.model_dump.return_value`, formOf(keysOf(p))); else { const t2 = new RegExp(`^${PATH}`).exec(more)[1]; if (t2) put(`${p2}${t2}`, valueAt(t2, text)); } continue;
          }
          if (tail) { put(`${path}${tail}`, valueAt(tail, text)); continue; }
          if (as && !after.trim()) {
            alias.push({ v: as[1], path, from: i + 1, result: true }); const object = later(i, `${word(as[1])}(?:\\.|\\[)`) || later(i, `\\bin\\s+${as[1]}\\b`) || /^(?:cursor|connect)$/.test(last); if (!object) put(path, plainResult(a.v, last)); continue;
          }
          if (!attrs || /chain|rag/i.test(a.v) || TEXTS.test(`${a.v} ${last}`) || /embed/i.test(`${a.v} ${last}`)) put(path, plainResult(a.v, last));
        }
      }
    });
    S.envs = uniq(S.envs); return S;
  };

  // the program part of the trial: stand-ins for names of other packages, then the function with its helpers
  const DATA = n => `class ${n}:\n    def __init__(self, *args, **kwargs):\n        self.args = args\n        self.kwargs = kwargs\n        for k, v in kwargs.items():\n            setattr(self, k, v)\n    def __repr__(self):\n        return "${n}(" + ", ".join([repr(a) for a in self.args] + [k + "=" + repr(v) for k, v in self.kwargs.items()]) + ")"`;
  const trialCode = (fn, p, S) => {
    let code = partsOf(fn, p).replace(/\basync def\b/g, 'def').replace(/\bawait\s+/g, '').replace(/\basync (with|for)\b/g, '$1'); const head = [];
    S.classes.forEach(([n, kind]) => head.push(kind === 'error' ? `class ${n}(Exception):\n    pass` : kind === 'names' ? `${n} = MagicMock()` : DATA(n))); S.still.forEach(n => head.push(`${n} = MagicMock()`)); S.consts.forEach(([n, v]) => head.push(`${n} = ${v}`));
    if (S.http) { const [m, f] = S.http.split('.'); head.push(`${m} = MagicMock()`, `${f} = ${m}.${f}`, ...['HTTPError', 'RequestException', 'ConnectionError', 'Timeout'].flatMap(e => [`${m}.${e} = ${e}`, `${m}.exceptions.${e} = ${e}`])); }
    if (S.db) head.push('dbapi = MagicMock()', 'connect = dbapi.connect'); S.names.filter(n => n !== 'connect' && n !== S.http.split('.')[1]).forEach(n => head.push(`${n} = MagicMock()`));
    if (/\bos\.(?:environ|getenv)/.test(code)) head.push(`class os:\n    environ = {${S.envs.map(e => `"${e}": "test"`).join(', ')}}\n    @staticmethod\n    def getenv(n, d=None):\n        return os.environ.get(n, d)`);
    if (/\b(?:logging|logger|log)\./.test(code)) head.push('logging = MagicMock()\nlogger = MagicMock()\nlog = MagicMock()'); return `${head.join('\n')}\n${code}`;
  };
  // the decorators of the test and its arguments: the lowest decorator gives the first argument
  const patchText = S => [
    ...S.patches, ...S.consts.map(([n, v, more]) => `@patch("main.${n}", ${v}${more})`), ...S.classes.filter(c => c[2]).map(([n, kind]) => `@patch("main.${n}", ${kind === 'error' ? 'ValueError, ' : ''}create=True)`),
    ...(S.envs.length ? [`@patch.dict("os.environ", {${S.envs.map(e => `"${e}": "test"`).join(', ')}})`] : []),
  ].reverse().join('\n');
  const argsOf = S => [...S.names, ...S.classes.filter(c => c[2] && c[1] === 'data').map(c => c[0])].join(', ');
  const added = S => [...S.consts.filter(c => /create/.test(c[2])).map(c => c[0]), ...S.classes.filter(c => c[2]).map(c => c[0]), ...S.patches.filter(x => /create=True/.test(x)).map(x => /main\.(\w+)/.exec(x)[1])];
  const createNote = S => { const l = added(S); return l.length ? `${and(l.map(tick))} ${l.length > 1 ? 'are' : 'is'} not in the program that you pasted, so the test adds ${l.length > 1 ? 'them' : 'it'} with ${tick('create=True')}. If your file has ${l.length > 1 ? 'them' : 'it'}, leave that out.` : ''; };
  const standNote = S => {
    if (S.http) return `${tick('patch')} puts a stand-in in the place of ${tick(S.http)} while the test runs. So the test needs no network, and it knows the data that comes back.`;
    if (S.db) return `${tick('patch')} puts ${S.names.length > 1 ? 'stand-ins' : 'a stand-in'} in the place of ${and(S.names.map(n => tick(n === 'connect' ? 'dbapi.connect' : n)))}, so the test needs no database. It does not check the SQL text: try that once in the SAP HANA Database Explorer.`;
    const one = S.names.length === 1, them = `${tick('patch')} puts ${one ? 'a stand-in' : 'stand-ins'} in the place of ${and(S.names.map(tick))}`;
    return S.model ? `${them}: the test costs nothing, needs no key and always gets the same answer. It checks your code, not the quality of the model. For that take a list of questions with good answers (evaluation).` : `${them} while the test runs, so it needs nothing from outside and always gets the same answer.`;
  };
  // what the function hands back when it is the object of the call itself: llm.invoke.return_value
  const objectOf = (body, S) => { for (const n of S.names) { const v = S.http ? S.http : n === 'connect' ? 'dbapi.connect' : n, m = new RegExp(`${word(v)}((?:\\.\\w+)*)\\(`).exec(body); if (m) return `${n}${m[1]}.return_value`; } return ''; };
  // the text that the model answers: JSON when the function reads JSON
  const answerFor = (body, fn, p) => {
    if (!/json\.loads|model_validate_json/.test(body)) return /\b(?:int|float)\(/.test(body) ? '42' : (([[/transl/i, 'Der Drucker funktioniert nicht.'], [/summar|short/i, 'The printer is broken.'], [/sentiment|mood|feeling/i, 'negative'], [/classif|categor|label/i, 'hardware'], [/title|subject|headline/i, 'Broken printer']].find(x => x[0].test(fn)) || [])[1] || '30 days');
    const keys = uniq([...body.matchAll(/json\.loads\([\s\S]*?\)(?:\[|\.get\()["'](\w+)["']|\b(?:data|result|parsed|answer|reply|info|out)(?:\[|\.get\()["'](\w+)["']/g)].map(m => m[1] || m[2])); if (keys.length) return `{${keys.map(k => `"${k}": "30 days"`).join(', ')}}`; const named = keysOf(p); return formOf(named.length ? named : ['answer']).replace(/: True\b/g, ': true').replace(/: False\b/g, ': false');
  };
  const stateFor = (n, body) => { const keys = uniq([...body.matchAll(new RegExp(`\\b${esc(n)}(?:\\[|\\.get\\()["'](\\w+)["']`, 'g'))].map(m => m[1])); return `{${(keys.length ? keys : ['messages']).map(k => `"${k}": ${k === 'messages' ? '["What is 3 times 4?"]' : /context|docs|documents/.test(k) ? `["${PAGE}"]` : sample(k, '', false)}`).join(', ')}}`; };

  const outside = (fn, p, first) => {
    const f = insideOf(fn, p); if (!f || f.head.deep) return ''; const body = bodyOf(fn, p), isAsync = new RegExp(`async def ${fn}\\b`).test(p.code); if (isAsync && /\byield\b/.test(body)) return '';
    const params = paramsOf(fn, p).filter(x => !x.value), client = params.find(x => /^(?:client|llm|model|session|service|chain|conn|connection|cursor|retriever|db)$/.test(x.n)); if (isAsync && !client) return '';
    const args = params.map(x => (x === client ? x.n : /^state$/.test(x.n) ? stateFor(x.n, body) : quoted(O.guess(fn, x, p)))); const S = standIns(fn, p, { text: answerFor(body, fn, p), params: client ? [client.n] : [] }); if (!S || S.names.length > 3) return '';
    if (client && S.names.length > 1) return ''; const code = trialCode(fn, p, S), sets = S.sets, call0 = `${fn}(${args.join(', ')})`; let v = valueIn(code, sets, call0); if (!v || v.error) return '';
    const list = /^<generator/.test(v.value); if (list) { v = valueIn(code, sets, `list(${call0})`); if (!v || v.error) return ''; } const call = isAsync ? `asyncio.run(${call0})` : list ? `list(${call0})` : call0, lines = [], what = objectOf(body, S);
    // 1. the result
    if (v.value === '<MagicMock>') { if (!what) return ''; lines.push(`assert ${call} is ${what}`); } else if (v.value === 'None') lines.push(call); else if (/<MagicMock>/.test(v.value)) {
      const key = /^\{'(\w+)': (\[?)<MagicMock>\]?\}$/.exec(v.value); if (!key || !what) return ''; lines.push(`result = ${call}`, `assert result["${key[1]}"] == ${key[2] ? `[${what}]` : what}`);
    } else lines.push(assertion(call, v));
    // 2. what went out
    const texts = args.filter(a => /^".+"$/.test(a)).sort((a, b) => b.length - a.length);
    if (S.http) {
      const m = S.http.split('.')[1], sent = (valueIn(code, [...sets, call0], `${m}.call_args`) || {}).value || ''; const url = /^call\('(https?:\/\/[^']+)'/.exec(sent), path = url && url[1].replace(/^https?:\/\/[^/]+/, '');
      if (path && args.some(a => path.includes(a.replace(/^"|"$/g, '')))) lines.push(`assert ${m}.call_args.args[0].endswith("${path}")`); else if (texts.some(a => sent.includes(a.slice(1, -1)))) lines.push(`assert ${texts.find(a => sent.includes(a.slice(1, -1)))} in str(${m}.call_args)`);
    } else if (texts.length && what && !S.db) { const c = what.replace(/\.return_value$/, ''), sent = (valueIn(code, [...sets, call0], `str(${c}.call_args)`) || {}).value || '', in1 = texts.find(a => sent.includes(a.slice(1, -1))); if (in1) lines.push(`assert ${in1} in str(${c}.call_args)`); }
    if (S.db) {
      const cursor = 'connect.return_value.cursor.return_value'; if (/\.executemany\(/.test(body)) { const n = valueIn(code, [...sets, call0], `len(${cursor}.executemany.call_args.args[1])`); if (n && !n.error) lines.push(`assert len(${cursor}.executemany.call_args.args[1]) == ${n.value}`); }
      if (/\.commit\(\)/.test(body)) lines.push('connect.return_value.commit.assert_called_once()');
    }
    if (v.value === 'None' && lines.length === 1) { if (!what) return ''; lines.push(`${what.replace(/\.return_value$/, '')}.assert_called_once()`); }
    const own = client ? [`${client.n} = MagicMock()`] : [], trial = [...own, ...sets, ...lines].map(x => x.replace(/asyncio\.run\((.*)\)(?= ==| is|$)/, '$1')); if (!passes(code, trial)) return '';
    // 3. the test, and one more for an error of the service
    const awaited = isAsync ? uniq(sets.map(x => (new RegExp(`^${client.n}((?:\\.\\w+)+?)\\.return_value`).exec(x) || [])[1]).filter(Boolean)).map(m => `${client.n}${m} = AsyncMock(return_value=MagicMock())`) : []; const deco = client ? patchText({ ...S, names: [], patches: [] }) : patchText(S), arg = client ? argsOf({ ...S, names: [] }) : argsOf(S);
    const make = (name, l) => `${deco ? `${deco}\n` : ''}def ${name}(${arg}):\n${indent(l.map(broken))}`; const tests = [make(`test_${fn}`, [...own, ...awaited, ...sets, ...lines])], more = [];
    if (S.http && !isAsync) {
      const [m, g] = S.http.split('.'), says = /raise_for_status\(\)/.test(body), caught = /\bexcept\b/.test(body), set = says ? `${g}.return_value.raise_for_status.side_effect = ${m}.HTTPError("404")` : `${g}.side_effect = ${m}.ConnectionError("no network")`; let l = null;
      if (caught) { const e = valueIn(code, [...sets, set], call0); if (e && !e.error && !/Magic/.test(e.value)) l = [set, assertion(call0, e)]; } else if (says) l = [set, `with pytest.raises(${m}.HTTPError):`, `    ${call0}`]; if (l && l.every(Boolean) && passes(code, l)) { tests.push(make(`test_${fn}_with_an_error`, l)); more.push(`import ${m}`); }
    }
    const text = tests.join('\n\n\n'), mocks = [/\bAsyncMock\(/.test(text) && 'AsyncMock', /\bMagicMock\(/.test(text) && 'MagicMock', /@patch/.test(text) && 'patch'].filter(Boolean); if (mocks.length) more.push(`from unittest.mock import ${mocks.join(', ')}`); if (isAsync) more.push('import asyncio');
    const note = client ? `${tick('MagicMock')} stands in for ${tick(client.n)}: the test needs no network and no key, and it always gets the same answer.${isAsync ? ` ${tick('AsyncMock')} is the same for a function that is called with ${tick('await')}.` : ''}` : standNote(S);
    return answer('python', file([fn, ...p.rd.C.cls.filter(c => new RegExp(`\\b${c}\\(`).test(text))], [text], more), [note, createNote(S), needsKey(p), runsOnImport(p), PYTEST], first);
  };

  /* ---------- a web service that calls a model ---------- */
  const service = p => {
    const w = K.webOf(p); if (!w || !(w.fast || w.flask)) return ''; const r = w.routes.find(x => x.fn && standIns(x.fn, p, { skip: ['request', 'jsonify', 'app', 'HTTPException', 'StreamingResponse', 'JSONResponse'] })); if (!r) return ''; const body = bodyOf(r.fn, p), stream = /StreamingResponse\(/.test(body);
    const S = standIns(r.fn, p, { text: answerFor(body, r.fn, p), skip: ['request', 'jsonify', 'app', 'HTTPException', 'StreamingResponse', 'JSONResponse', 'Request', 'Response'] }); if (!S || S.names.length > 3) return ''; const params = paramsOf(r.fn, p).filter(x => !x.value); const byBody = params.find(x => p.rd.C.cls.includes(x.type)), fields = byBody ? X.fieldsOf(byBody.type, p) || [] : [];
    const keys = w.flask ? uniq([...body.matchAll(/(?:request\.(?:json|get_json\([^)]*\))|\b(?:data|body|payload))(?:\[|\.get\()\s*["'](\w+)["']/g)].map(m => m[1])).map(n => ({ n, type: '' })) : fields; const value = x => sample(x.n, x.type, false), json = keys.length ? `{${keys.map(x => `"${x.n}": ${value(x)}`).join(', ')}}` : '';
    const args = params.map(x => (x === byBody ? `${x.type}(${fields.map(y => `${y.n}=${value(y)}`).join(', ')})` : value(x))); const head = [`request = MagicMock()\nrequest.json = ${json || '{}'}\nrequest.get_json.return_value = ${json || '{}'}\ndef jsonify(*a, **k):\n    return a[0] if a else k`, DATA('HTTPException'), 'class StreamingResponse:\n    def __init__(self, content, media_type=""):\n        self.text = "".join(content)', 'def JSONResponse(content=None, status_code=200):\n    return content'].join('\n');
    const code = `${head}\n${trialCode(r.fn, p, S)}`, call = `${r.fn}(${args.join(', ')})`; const v = valueIn(code, S.sets, stream ? `${call}.text` : call); if (!v || v.error || /Magic|object at/.test(v.value)) return ''; const tuple = /^\((\{[\s\S]*\}), (\d{3})\)$/.exec(v.value), out = tuple ? tuple[1] : v.value, status = tuple ? tuple[2] : '200';
    const at = X.pathOf(r.path), query = w.fast ? params.filter(x => x !== byBody && !new RegExp(`\\{${x.n}\\b`).test(r.path)) : []; const url = `"${at}"${query.length ? `, params={${query.map(x => `"${x.n}": ${value(x)}`).join(', ')}}` : ''}${json && r.me !== 'GET' ? `, json=${json}` : ''}`; const web = S.names.includes('client') ? 'web' : 'client', client = w.fast ? web : `${r.app || 'app'}.test_client()`;
    const lines = [...S.sets, `response = ${client}.${r.me.toLowerCase()}(${url})`, `assert response.status_code == ${status}`, stream ? `assert response.text == ${JSON.stringify(F.pyRun(`print(${v.value}, end="")`).out)}` : `assert response.${w.fast ? 'json()' : 'get_json()'} == ${quoted(out)}`]; const mocks = [/\bMagicMock\(/.test(lines.join()) && 'MagicMock', 'patch'].filter(Boolean).join(', ');
    const text = `from unittest.mock import ${mocks}\n\n${w.fast ? 'from fastapi.testclient import TestClient\n\n' : ''}from main import ${r.app || 'app'}\n${w.fast ? `\n${web} = TestClient(${r.app || 'app'})\n` : ''}\n\n${patchText(S)}\ndef test_${r.fn}(${argsOf(S)}):\n${indent(lines.map(broken))}`;
    return answer('python', text, [`${tick(w.fast ? 'TestClient' : 'test_client()')} calls the service directly, no server has to run. ${standNote(S)}`, createNote(S), needsKey(p), w.fast ? PYTEST.replace('(`pip install pytest`)', '(`pip install pytest httpx`)') : PYTEST]);
  };

  /* ---------- a decorator, and "try again" as a function ---------- */
  const TIMES = /times|tries|attempts|retries|max|count/i, WAIT = /delay|wait|backoff|sleep|second|pause|base|factor/i, KNOWN = /^(?:Exception|BaseException|as|ValueError|KeyError|TypeError|RuntimeError|TimeoutError|ConnectionError|OSError|IOError)$/;
  const again = (fn, p) => {
    const f = insideOf(fn, p); if (!f || f.head.deep) return ''; const params = paramsOf(fn, p), body = bodyOf(fn, p), inner = /\bdef\s+\w+\(\s*\*\w+\s*,\s*\*\*\w+\s*\)/.test(body), loop = /\bfor\b|\bwhile\b/.test(body); const caught = /\bexcept\b\s*\(?([\w.]+)?/.exec(body); if (!inner && !(caught && loop)) return '';
    const own = caught && caught[1] && !KNOWN.test(caught[1]) && !p.rd.C.cls.includes(caught[1]) ? caught[1] : '', name = own.split('.').pop(), error = caught && caught[1] && KNOWN.test(caught[1]) && !/^(?:Exception|BaseException|as)$/.test(caught[1]) ? caught[1] : 'ValueError'; const M = importsOf(p), lacks = own && !M.has(own.split('.')[0]);
    const wait = params.find(x => WAIT.test(x.n) && x.value), times = params.find(x => TIMES.test(x.n) && x.value && x !== wait), sleeps = /\btime\.sleep\(|(?<![\w.])sleep\(/.test(body), timed = M.has('time'); const code = `import time\nimport random\nimport functools\nfrom functools import wraps\n${own ? `class ${name}(Exception):\n    pass\n` : ''}${partsOf(fn, p)}`; const real1 = l => l.map(x => (own ? x.replace(/\bValueError\b/, name) : x));
    const patches = [...(own ? [`@patch("main.${own}", ValueError${lacks ? ', create=True' : ''})`] : []), ...(sleeps && !wait ? [timed ? '@patch("main.time.sleep")' : '@patch("main.time", create=True)'] : [])], arg = sleeps && !wait ? (timed ? 'sleep' : 'time') : ''; const one = (n, l) => `${patches.map(x => `${x}\n`).join('')}def ${n}(${arg}):\n${indent(l)}`; const say = (names, tests, notes) => answer('python', file(names, tests, tests.join().includes('MagicMock(') ? [`from unittest.mock import MagicMock${patches.length ? ', patch' : ''}`] : patches.length ? ['from unittest.mock import patch'] : []), [...notes, lacks || (arg && !timed) ? `${and([lacks && own, arg && !timed && 'time'].filter(Boolean).map(tick))} ${lacks && arg && !timed ? 'are' : 'is'} not in the program that you pasted, so the test adds ${lacks && arg && !timed ? 'them' : 'it'} with ${tick('create=True')}.` : '', runsOnImport(p), PYTEST]);
    if (inner) {
      const direct = params.length === 1 && !params[0].value; if (!direct && params.some(x => !x.value)) return ''; const use = n => (direct ? `@${fn}` : `@${fn}(${[times && `${times.n}=${n}`, wait && `${wait.n}=0`].filter(Boolean).join(', ')})`);
      if (caught && loop) {
        const ok = ['calls = []', '', use(3), 'def unstable():', '    calls.append(1)', '    if len(calls) < 3:', `        raise ${error}("not yet")`, '    return "done"', '', 'assert unstable() == "done"', 'assert len(calls) == 3']; if (!passes(code, real1(ok))) return ''; const end = ['calls = []', '', use(2), 'def broken():', '    calls.append(1)', `    raise ${error}("always")`, '', `with pytest.raises(${error}):`, '    broken()', `assert len(calls) == ${times ? 2 : 3}`]; const gives = passes(code, real1(end));
        return say([fn], [one('test_tries_again', ok), ...(gives ? [one('test_gives_up', end)] : [])], [`The first test fails two times and then works, so the function must run three times.${gives ? ' The second one never works: then the error has to come out.' : ''}`, wait ? `With ${tick(`${wait.n}=0`)} the test does not wait.` : arg ? `The stand-in for ${tick('time.sleep')} saves the waiting.` : '']);
      }
      const cache = ['calls = []', '', use(3), 'def square(n):', '    calls.append(n)', '    return n * n', '', 'assert square(4) == 16', 'assert square(4) == 16', 'assert calls == [4]  # the second answer came from the cache']; if (passes(code, cache)) return say([fn], [`def test_${fn}():\n${indent(cache)}`], ['The list `calls` shows how often the function really ran.']);
      const keep = [use(3), 'def add(a, b):', '    return a + b', '', 'assert add(2, 3) == 5'], named = [...keep, 'assert add.__name__ == "add"']; if (!passes(code, keep)) return ''; const wraps = /\bwraps\(/.test(body); return say([fn], [`def test_${fn}_keeps_the_result():\n${indent(wraps ? named : keep)}`], [`A decorator puts something around a function. The function itself must still do its work${wraps ? ` and keep its name (that is what ${tick('@wraps')} is for)` : ''}.`]);
    }
    const run = params.find(x => !x.value && new RegExp(`(?<![\\w.])${esc(x.n)}\\(`).test(body)); if (!run || params.filter(x => !x.value).length > 1) return ''; const zero = wait ? `, ${wait.n}=0` : '', few = times ? `, ${times.n}=3` : ''; const ok = [`${run.n} = MagicMock(side_effect=[${error}("busy"), "done"])`, `assert ${fn}(${run.n}${zero}) == "done"`, `assert ${run.n}.call_count == 2`], end = [`${run.n} = MagicMock(side_effect=${error}("busy"))`, `with pytest.raises(${error}):`, `    ${fn}(${run.n}${few}${zero})`, `assert ${run.n}.call_count == 3`]; if (!passes(code, real1(ok))) return '';
    return say([fn], [one('test_tries_again', ok), ...(few && passes(code, real1(end)) ? [one('test_gives_up', end)] : [])], [`${tick('side_effect')} says what each call does: first the error, then the answer.`, arg ? `The stand-in for ${tick(timed ? 'time.sleep' : 'time')} saves the waiting.` : '']);
  };

  /* ---------- a text in pieces of so many tokens ---------- */
  const tokens = (fn, p) => {
    const body = bodyOf(fn, p), enc = /(\w+)\.encode\(/.exec(body), need = paramsOf(fn, p).filter(x => !x.value), max = paramsOf(fn, p).find(x => /max|size|limit|tokens|chunk/i.test(x.n) && x.value); if (!enc || !/\.decode\(/.test(body) || need.length !== 1 || !max || !p.rd.rows.some(r => !r.deep && target(r) === enc[1])) return '';
    const over = paramsOf(fn, p).find(x => /overlap/i.test(x.n)); const lines = ['text = "The printer on floor 3 does not work since Monday."', `parts = ${fn}(text, ${max.n}=4${over ? `, ${over.n}=0` : ''})`, 'assert "".join(parts) == text  # nothing got lost', `assert all(len(${enc[1]}.encode(part)) <= 4 for part in parts)`];
    const code = `class _Enc:\n    def encode(self, t):\n        return [ord(c) for c in t]\n    def decode(self, l):\n        return "".join(chr(n) for n in l)\n${enc[1]} = _Enc()\n${partsOf(fn, p)}`; if (!passes(code, lines)) return '';
    return answer('python', file([enc[1], fn], [`def test_${fn}():\n${indent(lines)}`]), ['How a text is cut into tokens depends on the model. So the test does not ask for certain pieces. It checks what must always be true: put together, the pieces give the whole text, and no piece is too long.', runsOnImport(p), PYTEST]);
  };

  /* ---------- vectors ---------- */
  const vectors = p => {
    const needs = f => paramsOf(f, p).filter(x => !x.value), fns = p.rd.C.fns, cos = fns.find(f => /cos(?:ine)?(?:_?sim\w*)?$|cosine/i.test(f) && needs(f).length === 2); const parts = [], notes = [], names = [];
    if (cos) { names.push(cos); parts.push(`def test_${cos}():\n    assert ${cos}([1, 0], [1, 0]) == pytest.approx(1)  # the same direction\n    assert ${cos}([1, 0], [0, 1]) == pytest.approx(0)  # nothing in common`); notes.push(`${tick('pytest.approx')} allows for the tiny rounding of decimal numbers.`); }
    const top = fns.find(f => f !== cos && /top|search|similar|nearest|closest|best|rank|retriev/i.test(f) && /(?<![\w.])\w*embed\w*\(/.test(bodyOf(f, p)));
    if (top) {
      const b = bodyOf(top, p), need = needs(top), emb = /(?<![\w.])(\w*embed\w*)\(/.exec(b)[1], k = paramsOf(top, p).find(x => /^(?:k|n|top_?k|top_?n|limit)$/i.test(x.n)); const q = need.findIndex(x => /query|question|^text$|^q$|prompt/i.test(x.n)), docs = need.findIndex((x, i) => i !== q && /texts|docs|documents|chunks|corpus|sentences|items|passages/i.test(x.n)); const pairs = /\(\s*[\w.]*(?:cos|sim|score)[\w.]*(?:\([^()]*(?:\([^()]*\))*[^()]*\))?\s*,\s*\w+\s*\)/.test(b) && /return\s+\w+\[/.test(b);
      if (q >= 0 && docs >= 0 && need.length === 2 && k && (pairs || /return\s+\[/.test(b))) { names.push(top); parts.push(`def test_${top}(monkeypatch):\n    vectors = {"leave": [1, 0], "holiday": [0.9, 0.1], "printer": [0, 1]}\n    monkeypatch.setattr("main.${emb}", vectors.get, raising=False)\n    result = ${top}(${need.map((x, i) => (i === q ? '"leave"' : '["printer", "holiday"]')).join(', ')}, ${k.n}=1)\n    assert ${pairs ? '[text for score, text in result]' : 'result'} == ["holiday"]`); notes.push(`A small dictionary takes the place of ${tick(emb)}: three words with vectors that I chose, so one knows which text must win. The test needs no model.`); }
    }
    return parts.length ? answer('python', file(names, parts), [...notes, runsOnImport(p), PYTEST]) : '';
  };

  /* ---------- a class ---------- */
  const classTest = p => {
    const c = p.rd.C.cls.find(x => { const y = insideOf(x, p); return y && y.body.some(r => /^def\s/.test(r.t)); }); if (!c) return ''; const f = insideOf(c, p), body = f.body.map(r => r.t).join('\n'), v = c.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
    const methods = f.body.map((r, i) => { const m = /^def\s+(\w+)\((.*)\)/.exec(r.t); return m && { n: m[1], prop: i > 0 && /^@property/.test(f.body[i - 1].t), ps: pieces(m[2]).filter(x => !/^(?:self|cls)\b|^\*/.test(x) && !/=/.test(x)).map(x => ({ n: x.split(':')[0].trim(), type: (x.split(':')[1] || '').trim() })) }; }).filter(Boolean); const init = methods.find(m => m.n === '__init__');
    const value = x => (/^system$|rules?$|instructions?/.test(x.n) ? '"Be short."' : sample(x.n, x.type, false)), args = m => (m ? m.ps : []).map(value).join(', '); const locals = methods.flatMap(m => m.ps.map(x => x.n));
    // a class that calls a model or a service gets stand-ins as a function does
    const S = standIns(c, p, { rows: f.body.map(r => r.t.replace(/^def\s.*$/, '')), skip: locals }); if (S && S.names.length > 2) return ''; const code = S ? trialCode(c, p, S) : partsOf(c, p), sets = S ? S.sets : []; const look = (l, e) => valueIn(code, [...sets, ...l], e); const lines = [`${v} = ${c}(${args(init)})`]; const start = look(lines, 'None'); if (!start || start.error) return '';
    const open = methods.filter(m => !/^_/.test(m.n)), order = open.slice().sort((a, b) => (b.ps.length ? 1 : 0) - (a.ps.length ? 1 : 0)), attrs = uniq([...body.matchAll(/\bself\.([a-z]\w*)\s*(?::[^=]+)?=(?!=)/g)].map(m => m[1])); const state = l => attrs.map(a => (look(l, `${v}.${a}`) || {}).value || ''); let checks = 0;
    for (const m of order.slice(0, 6)) {
      const call = m.prop ? `${v}.${m.n}` : `${v}.${m.n}(${args(m)})`, before = state(lines), r = look(lines, call); if (!r) return ''; if (r.error || /Magic|object at|<gen/.test(r.value)) continue;
      if (r.value === 'None') lines.push(call); else { lines.push(assertion(call, r)); checks++; } const after = state(lines), i = after.findIndex((x, j) => x && x !== before[j] && !/object at/.test(x)); if (i < 0) continue;
      if (/^[[{]/.test(after[i]) && after[i].length > 45) { lines.push(`assert len(${v}.${attrs[i]}) == ${look(lines, `len(${v}.${attrs[i]})`).value}`); checks++; } else if (r.value === 'None' && !/Magic/.test(after[i])) { lines.push(assertion(`${v}.${attrs[i]}`, { value: after[i] })); checks++; }
    }
    if (!checks || lines.some(x => !x) || !passes(code, [...sets, ...lines])) return ''; const refuse = open.filter(m => !m.prop).map(m => { const call = `${v}.${m.n}(${args(m)})`, r = look([lines[0]], call); return r && r.error && !/^(?:TypeError|NameError|AttributeError)/.test(r.error) ? [m.n, call, r.kind] : null; }).find(Boolean); const deco = S ? patchText(S) : '';
    const tests = [`${deco ? `${deco}\n` : ''}def test_${v}(${S ? argsOf(S) : ''}):\n${indent([...sets, ...lines].map(broken))}`, ...(refuse ? [`def test_${refuse[0]}_too_early():\n    ${lines[0]}\n    with pytest.raises(${refuse[2]}):\n        ${refuse[1]}`] : [])];
    return answer('python', file([c], tests, S ? [`from unittest.mock import ${/MagicMock\(/.test(tests.join()) ? 'MagicMock, ' : ''}patch`] : []), [S ? standNote(S) : `Each test makes its own ${tick(c)}, so no test depends on another one.`, S ? createNote(S) : '', runsOnImport(p), PYTEST]);
  };

  /* ---------- a program without functions ---------- */
  const OUTPUT = 'The program has no function that a test could call. So the test runs the whole file and compares what it prints.';
  // the same for a program with files: it runs in an empty folder that gets the sample files first
  const folderTest = (p, r) => {
    const out = Object.entries(r.files || {}).map(([n, t]) => [n, t.replace(/\r\n/g, '\n')]), needs = [], above = []; if (r.inputs.length || Object.keys(r.made || {}).length + out.length > 3) return ''; const main = /^if __name__\s*==/m.test(p.code) ? ', run_name="__main__"' : '';
    const fill = Object.entries(r.made || {}).flatMap(([n, t]) => { const b = brought(n, t, `(tmp_path / "${n}")`); if (b.above) above.push(b.above); if (b.needs) needs.push(b.needs); return b.lines; });
    const lines = [...fill, 'monkeypatch.chdir(tmp_path)', ...(r.args ? [`monkeypatch.setattr("sys.argv", ["main.py", ${r.args.map(a => `"${a}"`).join(', ')}])`] : []), `runpy.run_path(MAIN${main})`, ...(r.out ? [`assert capsys.readouterr().out == ${JSON.stringify(r.out)}`] : []), ...out.map(([n, t]) => { const json = /^\s*[[{]/.test(t) && asPython(t); if (json) needs.push('import json'); return json ? `assert json.loads((tmp_path / "${n}").read_text()) == ${json}` : `assert (tmp_path / "${n}").read_text() == ${JSON.stringify(t)}`; })];
    return answer('python', `${uniq([...needs, 'import runpy']).sort().join('\n')}\nfrom pathlib import Path\n\nMAIN = str(Path(__file__).with_name("main.py"))\n${above.length ? `${above.join('\n')}\n` : ''}\n\ndef test_output(tmp_path, monkeypatch${r.out ? ', capsys' : ''}):\n${indent(lines.map(broken))}`, [OUTPUT, TMP, PYTEST]);
  };
  const scriptTest = p => {
    const r = O.play(p); if (known(r) && !r.error && (r.made || r.files || r.args)) return r.notes.length || (r.out || '').length > 400 ? '' : madeInto(p) || folderTest(p, r); if (!known(r) || r.error || !r.out || r.notes.length || r.out.length > 400) return ''; const main = /^if __name__\s*==/m.test(p.code) ? ', run_name="__main__"' : '', ask = r.inputs.length, text = ask ? F.pyRun(p.code, { inputs: r.inputs }).out : r.out;
    const l = text.split('\n').slice(0, -1), want = l.length > 3 ? `(\n${l.map(x => `        ${JSON.stringify(`${x}\n`)}`).join('\n')}\n    )` : JSON.stringify(text);
    const inputs = ask ? `    answers = iter([${r.inputs.map(x => `"${x}"`).join(', ')}])\n    monkeypatch.setattr("builtins.input", lambda text="": print(text, end="") or next(answers))\n` : '';
    return answer('python', `import runpy\n\n\ndef test_output(capsys${ask ? ', monkeypatch' : ''}):\n${inputs}    runpy.run_path("main.py"${main})\n    assert capsys.readouterr().out == ${want}`, [OUTPUT, `Better for the long run: put the work into a function that gives back its result. Say "Put it into a function", and I do that.${ask ? ' `monkeypatch` answers the questions of `input()`.' : ''}`, PYTEST]);
  };
  // the work goes into a function first, then the test can call it
  const madeInto = p => {
    const r = K.asFunction(p); if (!r || r.name === 'main') return ''; const code = (/```python\n([\s\S]*?)\n```/.exec(K.intoFunction(p)) || [])[1]; if (!code) return ''; const q = { ...programOf(code), tag: 'python' }; if (!q.rd) return '';
    const first = `The program has no function that a test could call, so its work gets one first. Save this as ${tick('main.py')}:\n\n${fence('python', code)}`; return outside(r.name, q, first) || plain(q, first);
  };
  // services that are bound to the app on SAP BTP
  const bindings = p => {
    if (!/VCAP_SERVICES/.test(p.code) || p.rd.C.fns.length) return ''; const services = uniq([...p.code.matchAll(/\["(xsuaa|hana|aicore|destination|connectivity)"\]|label=["'](\w+)["']/g)].map(m => m[1] || m[2])); if (!services.length) return '';
    const rows = services.map(s => {
      const v = (new RegExp(`(\\w+)\\s*=\\s*[^\\n]*["']${s}["']`).exec(p.code) || [])[1], keys = v ? uniq([...p.code.matchAll(new RegExp(`\\b${v}(?:\\.credentials)?\\[["'](\\w+)["']\\]`, 'g'))].map(m => m[1])) : [];
      return `        "${s}": [{\n            "label": "${s}", "name": "my-${s}", "tags": ["${s}"],\n            "credentials": {${(keys.length ? keys : ['url']).map(k => `"${k}": "${/host|url/.test(k) ? 'example.com' : 'test'}"`).join(', ')}},\n        }],`;
    });
    return answer('python', `import json\nimport runpy\n\n\ndef test_reads_the_bindings(monkeypatch, capsys):\n    services = {\n${rows.join('\n')}\n    }\n    monkeypatch.setenv("VCAP_SERVICES", json.dumps(services))\n    runpy.run_path("main.py")\n    assert "example.com" in capsys.readouterr().out`, [`On SAP BTP the platform sets ${tick('VCAP_SERVICES')} when a service is bound to the app. In the test ${tick('monkeypatch.setenv')} does that with made-up values, so nothing secret stands in the test.`, OUTPUT, PYTEST]);
  };
  const page = p => {
    if (!/\bimport streamlit\b/.test(p.code)) return ''; const title = /st\.(title|header)\(\s*(["'][^"']*["'])/.exec(p.code), chat = /st\.chat_input\(/.test(p.code), box = /st\.text_(input|area)\(/.exec(p.code), button = /st\.button\(/.test(p.code); if (!title && !chat && !button) return '';
    const start = 'at = AppTest.from_file("app.py").run()', one = (n, l) => `def ${n}():\n${indent([start, ...l])}`, asked = '"How many leave days do I have?"'; const tests = [one('test_page_starts', ['assert not at.exception', ...(title ? [`assert at.${title[1]}[0].value == ${title[2].replace(/'/g, '"')}`] : [])])];
    if (chat) tests.push(one('test_question_is_shown', [`at.chat_input[0].set_value(${asked}).run()`, `assert at.chat_message[0].markdown[0].value == ${asked}`])); else if (box && button) tests.push(one('test_button', [`at.text_${box[1]}[0].set_value("The printer does not work.")`, 'at.button[0].click().run()', 'assert not at.exception']));
    const other = (/write_stream\((\w+)\(/.exec(p.code) || [])[1], lacks = other && !p.rd.C.fns.includes(other) && !importsOf(p).has(other);
    return answer('python', `from streamlit.testing.v1 import AppTest\n\n\n${tests.join('\n\n\n')}`, [`${tick('AppTest')} belongs to Streamlit. It runs the page without a browser and gives you its parts as lists: ${tick('at.title')}, ${tick('at.chat_input')}, ${tick('at.chat_message')}.`, lacks ? `The page needs ${tick(other)}, which is not in the program that you pasted. For a test let it give back fixed pieces, for example ${tick('yield "30 days"')}, so that no model is asked.` : /invoke\(|completions|\.run\(|\.stream\(/.test(p.code) ? 'This test asks the real model. Put the call into a file of its own, then a test can replace it.' : '', 'Save the page as `app.py`, the test as `test_app.py`, and run `pytest` (`pip install pytest`).']);
  };

  const testFor = p => {
    const fns = p.rd.C.fns.filter(f => insideOf(f, p) && !insideOf(f, p).head.deep), any = write => fns.map(f => write(f, p)).find(Boolean) || '';
    if (p.rd.C.routes.length) return service(p); if (fns.length || p.rd.C.cls.length) return any(again) || vectors(p) || any(tokens) || plain(p) || fns.filter(f => f !== 'main').map(f => outside(f, p)).find(Boolean) || classTest(p) || page(p);
    return bindings(p) || page(p) || scriptTest(p) || madeInto(p);
  };
  const repairFirst = p => { const r = O.play(p); return known(r) && r.error && (!/^NameError/.test(r.error) || O.reason(r, p).code) ? `A test would fail at once, because the program itself stops with an error. So repair that first.\n\n${O.broken(p, r)}\n\nThen say "Write a test for it" again.` : ''; };
  F.programTest = p => {
    if (!p.rd || p.lang !== 'python') return ''; const g = guarded(p), t = g ? testFor(g) : ''; if (!t.startsWith('Here is a test:')) return testFor(p) || repairFirst(p);
    return t.replace('Here is a test:', () => `Here is a test. The last lines of the program would run each time the test imports it, so they go below ${tick('if __name__ == "__main__":')} first. Save this as ${tick('main.py')}:\n\n${fence('python', g.code)}\n\nThe test:`);
  };
  F.testKit = { MOCK, answer, indent, quoted, partsOf, alone, results, passes, valueIn, standIns, trialCode, patchText, runsOnImport, guarded };
})();
