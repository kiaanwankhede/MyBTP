/* Typical mistakes of programs that work with files: a file that is closed already, numbers from a csv file that are texts,
   json.loads for a file, lines that keep their line break, "w" that empties the file, a path with \n in it …
   O.WHY   = rows [error text, (match, context) => { why, tip, code } or null]
   O.NOTES = rows (program, run) => { t, code, odd: true } for programs that run, but do something else than one thinks. */
(() => {
  const F = FakeLLM, O = F.programOut, X = F.programKit;
  const { esc } = X, { tick, and, pieces, lit } = F.codeKit, { change, known } = O;

  /* ---------- the program as rows: which files are opened, where and how ---------- */
  const indentOf = line => /^\s*/.exec(line)[0];
  const blockOf = (rows, i) => { let j = i + 1; while (j < rows.length && rows[j].deep > rows[i].deep) j++; return rows.slice(i + 1, j); };
  const lastLine = (rows, i) => (blockOf(rows, i).pop() || rows[i]).b;
  const at = (p, line) => p.rd.rows.findIndex(r => r.a <= line && r.b >= line);
  const uses = (text, name) => new RegExp(`(?<![\\w.])${name}\\b`).test(text);
  // { f: variable, args, name: "names.txt" with its quotes, mode, row, i, block (rows below with), rest: other arguments }
  const opened = p => p.rd.rows.map((row, i) => {
    const w = /^with\s+open\((.*)\)\s+as\s+(\w+)\s*:$/.exec(row.t), a = !w && /^(\w+)\s*=\s*open\((.*)\)$/.exec(row.t); if (!w && !a) return null;
    const args = w ? w[1] : a[2], l = pieces(args), named = l.map(x => /^mode\s*=\s*(.+)$/.exec(x)).find(Boolean), second = l[1] && !/^\w+\s*=/.test(l[1]) ? l[1] : '';
    return { f: w ? w[2] : a[1], args, name: l[0], mode: lit(named ? named[1] : second) || 'r', rest: l.slice(1).filter(x => x !== second && !/^mode\s*=/.test(x)), row, i, block: w ? blockOf(p.rd.rows, i) : null };
  }).filter(Boolean);
  const openedAt = (p, line) => { const k = at(p, line); return opened(p).filter(o => o.i < k); };
  const withMode = (p, o, mode) => change(p, o.row.a, t => t.replace(`open(${o.args})`, () => `open(${[o.name, ...(mode ? [`"${mode}"`] : []), ...o.rest].join(', ')})`));
  const withImport = (code, name) => (new RegExp(`^(?:import|from) ${name}\\b`, 'm').test(code) ? code : `import ${name}\n${/^(?:import|from) /.test(code) ? '' : '\n'}${code}`);
  const free = (p, name) => (uses(p.code, name) ? `${name}ile` : name);

  /* ---------- errors ---------- */
  const closed = (m, { p, line, text }) => {
    const { rows } = p.rd, k = at(p, line), now = rows[k], o = openedAt(p, line).pop(); if (!o || !now) return null;
    if (!o.block) {
      const stop = [...rows.slice(0, k)].reverse().find(r => r.t === `${o.f}.close()`); if (!stop) return null;
      return { why: `Line ${stop.a} closes the file. After that nothing can be read from it any more. Open it again.`, code: uses(now.t, o.f) ? change(p, line, t => t.replace(new RegExp(`(?<![\\w.])${o.f}\\b`), () => `open(${o.args})`)) : '' };
    }
    const end = lastLine(rows, o.i), said = `The block of ${tick('with')} ends with line ${end}, and there Python closes the file.`; if (line <= end) return null;
    const made = o.block.map(r => ({ r, m: new RegExp(`^(\\w+)\\s*=\\s*((?:csv\\.)?(\\w+)\\(${o.f}\\b.*\\))$`).exec(r.t) })).find(x => x.m && uses(now.t, x.m[1]) && !/^(?:list|len|sorted)$/.test(x.m[3]));
    if (made) return { why: `${said} But ${tick(made.m[3])} reads the lines only when the loop asks for them, and that is later. ${tick('list(…)')} reads all of them at once, while the file is still open.`, code: change(p, made.r.a, t => t.replace(made.m[2], () => `list(${made.m[2]})`)) };
    const had = o.block.map(r => new RegExp(`^(\\w+)\\s*=\\s*${o.f}\\.(read|readlines)\\(\\)$`).exec(r.t)).find(Boolean), again = had && (had[2] === 'read' ? `${o.f}.read()` : new RegExp(`\\bin ${o.f}\\b`).test(text) ? `in ${o.f}` : `${o.f}.readlines()`);
    if (had && text.includes(again)) return { why: `${said} What it held is still there, in ${tick(had[1])}.`, code: change(p, line, t => t.replace(again, () => (/^in /.test(again) ? `in ${had[1]}` : had[1]))) };
    const L = p.code.split('\n'), more = indentOf(L[o.block[0].a - 1]).slice(indentOf(L[o.row.a - 1]).length), last = lastLine(rows, k);
    for (let i = end; i < last; i++) if (L[i].trim()) L[i] = more + L[i]; return { why: `${said} What works with the file must stand inside of the block.`, code: L.join('\n') };
  };
  const KIND = { int: 'a number', float: 'a number', dict: 'a dictionary', list: 'a list', tuple: 'a tuple', bool: 'a value of the type `bool`', NoneType: '`None`' };
  const wrongText = (m, { p, r, line, text }) => {
    const x = /^\s*(\w+)\.write\(([\s\S]*)\)\s*$/.exec(text), why = `${tick('write')} takes only a text, and this is ${KIND[m[1]] || `a value of the type ${tick(m[1])}`}.`; if (!x || m[1] === 'NoneType') return { why };
    const o = openedAt(p, line).filter(y => y.f === x[1]).pop(), [, f, v] = x, put = t => change(p, line, l => l.replace(text.trim(), () => t)), loop = blockOwner(p, line);
    if (m[1] === 'dict' || (/^(?:list|tuple)$/.test(m[1]) && (/\.json["']/.test(o ? o.name : '') || /^import json\b/m.test(p.code)))) return { why: `${why} ${tick('json.dump')} writes it as JSON.`, code: withImport(put(`json.dump(${v}, ${f}, indent=2)`), 'json') };
    if (/^(?:list|tuple)$/.test(m[1])) return { why: `${why} ${tick('"\\n".join(…)')} makes one text of it, with one entry in each line.`, code: put(`${f}.write("\\n".join(${/^[[(]'/.test((r.vars || {})[v] || v) || /^\[["']/.test(v) ? v : `str(x) for x in ${v}`}))`) };
    return { why: `${why} ${tick('str(…)')} makes a text of it.${loop ? ` The ${tick('"\\n"')} at the end begins a new line.` : ''}`, code: put(`${f}.write(str(${v})${loop ? ' + "\\n"' : ''})`) };
  };
  // the loop around a line, if there is one
  const blockOwner = (p, line) => { const { rows } = p.rd, k = at(p, line); for (let i = k - 1; i >= 0; i--) if (rows[i].deep < rows[k].deep && /^(?:for|while)\b/.test(rows[i].t) && lastLine(rows, i) >= line) return rows[i]; return null; };
  const notReadable = (m, { p, line }) => {
    const { rows } = p.rd, k = at(p, line), now = rows[k], o = openedAt(p, line).filter(x => uses(now.t, x.f)).pop() || openedAt(p, line).pop(); if (!o) return null;
    const writes = rows.some(r => new RegExp(`(?<![\\w.])${o.f}\\.write|\\bdump\\(.*\\b${o.f}\\b|\\b(?:DictW|w)riter\\(${o.f}\\b|\\bfile=${o.f}\\b`).test(r.t)), why = `The file is opened with ${tick(`"${o.mode}"`)}, and that allows only writing.`;
    if (!writes) return { why: `${why}${/w/.test(o.mode) ? ` And careful: ${tick('"w"')} empties the file at once, so its old content is gone.` : ''} Without this mode the file is opened for reading.`, code: withMode(p, o, '') };
    if (!o.block) return { why: `${why} Close it first, then open it again for reading.` }; const last = lastLine(rows, k), L = p.code.split('\n'); if (last !== lastLine(rows, o.i)) return { why: `${why} Read it in a block of its own, after the first one.` };
    const part = L.splice(now.a - 1, last - now.a + 1); while (L.length && !L[now.a - 2].trim()) L.splice(now.a - 2, 1); L.splice(now.a - 1, 0, '', `${indentOf(L[o.row.a - 1])}with open(${[o.name, ...o.rest].join(', ')}) as ${o.f}:`, ...part);
    return { why: `${why} Read it in a block of its own. The first block has closed the file then, so everything is really written.`, code: L.join('\n') };
  };
  const notWritable = (m, { p, line }) => {
    const o = openedAt(p, line).pop(); if (!o) return null; const reads = p.rd.rows.some(r => r !== o.row && new RegExp(`(?<![\\w.])${o.f}\\.read|\\bin ${o.f}\\b|\\bload\\(${o.f}\\b|eader\\(${o.f}\\b`).test(r.t)), one = !blockOwner(p, line);
    return { why: `${tick(`open(${o.args})`)} opens the file only for reading. ${tick('"w"')} writes the file new, ${tick('"a"')} adds something at its end and keeps what is there.${reads ? ' Reading and writing need two blocks: read first, then open the file again for writing.' : ''}`, code: reads ? '' : withMode(p, o, one ? 'a' : 'w') };
  };
  // numbers in a file are texts
  const textNumber = (m, { p, r, text, line }) => {
    if (!Object.keys(r.made || {}).length || /\bjson\.loads?\(/.test(p.code)) return null; const vars = r.vars || {}, all = Object.values(vars).join(' '), csv = /\bcsv\.|\.split\(["'][,;]/.test(p.code);
    const num = s => /^'\s*-?\d+(?:\.\d+)?(?:\\n)?\s*'$/.test(s || ''), inside = v => (/^[[(]/.test(v || '') ? pieces(v.slice(1, -1)) : []);
    const isNumber = e => { let x; if ((x = /^(\w+)\[(["'])(\w+)\2\]$/.exec(e))) return new RegExp(`'${x[3]}': '-?\\d+(?:\\.\\d+)?'`).test(vars[x[1]] || all); if ((x = /^(\w+)\[(-?\d+)\]$/.exec(e))) return num(inside(vars[x[1]]).at(+x[2])) || (!vars[x[1]] && new RegExp(`\\['[^\\]]*'\\d`).test(all)); return num(vars[e]); };
    const money = e => /amount|price|total|cost|net|gross|rate|value|salary|sum|size|weight|temp/i.test(e) || /'\d+\.\d+'/.test(all), to = e => (money(e) ? 'float' : 'int'); let was = '', code = '';
    const list = /\b(?:sum|max|min)\((\w+)\)/.exec(text); if (list && inside(vars[list[1]]).length && inside(vars[list[1]]).every(num)) {
      const v = list[1], t = to(v), rows = p.rd.rows.map(r => ({ r, set: new RegExp(`^${v}\\s*=\\s*(.*(?:split|splitlines|readlines)\\(.*\\))$`).exec(r.t), each: new RegExp(`^${v}\\s*=\\s*\\[(\\w+)(?:\\.r?strip\\(\\))?(\\s+for\\s+\\1\\s+in\\s+.*)\\]$`).exec(r.t), put: new RegExp(`^${v}\\.append\\((\\w+(?:\\.r?strip\\(\\))?|\\w+\\[(?:["']\\w+["']|-?\\d+)\\])\\)$`).exec(r.t) }));
      const s = rows.find(x => x.r.a < line && (x.set || x.each || x.put)); code = !s ? change(p, line, l => l.replace(list[0], () => list[0].replace(v, () => `${t}(x) for x in ${v}`))) : change(p, s.r.a, l => (s.set ? l.replace(s.set[1], () => `[${t}(x) for x in ${s.set[1]}]`) : s.each ? l.replace(/\[.*\]/, () => `[${t}(${s.each[1]})${s.each[2]}]`) : l.replace(s.put[1], () => `${t}(${s.put[1].replace(/\.r?strip\(\)$/, '')})`)));
      return { why: `${csv ? 'The values of a csv file are' : 'What comes out of a file is'} always text. So ${tick(v)} holds texts such as ${tick(inside(vars[v])[0].replace(/'/g, '"'))}, no numbers. ${tick(`${t}(…)`)} makes a number of each one.`, code };
    }
    else {
      const wrap = l => l.replace(/(?<![\w."'])((?:\w+\[(?:(["'])\w+\2|-?\d+)\])|(?!["'])\b[a-z_]\w*\b(?![\w("'[.]|\s*(?:[-+*/]?=(?!=))))/g, (e, a, q, i) => { if (/\b(?:int|float|str)\($/.test(l.slice(0, i)) || !isNumber(e)) return e; was = was || e; return `${to(e)}(${e})`; });
      code = change(p, line, l => { const s = indentOf(l); return s + wrap(l.slice(s.length)); }); if (!was) { const x = [...text.matchAll(/\w+\[(?:(["'])\w+\1|-?\d+)\]/g)].map(y => y[0]).find(isNumber); if (x) { was = x; code = change(p, line, l => l.split(x).join(`${to(x)}(${x})`)); } }
    }
    if (!was) return null; const fn = to(was.replace(/\[.*/, x => x)); const v = (was.match(/^(\w+)$/) ? vars[was] : '') || '';
    return { why: `${csv ? 'The values of a csv file are' : 'What comes out of a file is'} always text. So ${tick(was)} is ${v ? tick(v) : `a text such as ${tick('"100"')}`} here, not a number. ${tick(`${fn}(…)`)} makes a number of it.`, code };
  };
  const openFirst = (p, line, name, v) => { const f = free(p, 'f'); return change(p, line, l => `${indentOf(l)}with open(${name}) as ${f}:\n${indentOf(l)}    ${l.trim().replace(v, () => `json.load(${f})`)}`); };
  const TEXTWORK = 'split strip replace lower upper splitlines startswith endswith find count lstrip rstrip title partition index format';
  const ROWS = [
    [/^ValueError: I\/O operation on closed file/, closed],
    [/^TypeError: write\(\) argument must be str, not (\w+)/, wrongText],
    [/^TypeError: data must be str, not (\w+)/, (m, { p, text, line }) => { const x = /\.write_text\((.+)\)\s*$/.exec(text); return { why: `${tick('write_text')} takes only a text, and this is ${KIND[m[1]] || 'something else'}.`, code: !x ? '' : /dict|list/.test(m[1]) ? withImport(change(p, line, l => l.replace(x[0], () => `.write_text(json.dumps(${x[1]}, indent=2))`)), 'json') : change(p, line, l => l.replace(x[0], () => `.write_text(str(${x[1]}))`)) }; }],
    [/UnsupportedOperation: not readable/, notReadable],
    [/UnsupportedOperation: not writable/, notWritable],
    [/^TypeError: (?:unsupported operand type\(s\) for \S+: '(?:int|float|str)' and '(?:int|float|str)'|can only concatenate str \(not "(?:int|float)"\)|can't multiply sequence by non-int of type '(?:str|float)'|'[<>]=?' not supported between instances of '(?:str|int|float)' and '(?:str|int|float)'|bad operand type for \S+ '?str)/, textNumber],
    [/^TypeError: the JSON object must be str, bytes or bytearray, not (\S+)$/, (m, { p, line, text }) => {
      if (/TextIOWrapper/.test(m[1])) return { why: `${tick('json.loads')}, with an s, reads a text. ${tick('json.load')} reads a file.`, code: change(p, line, l => l.replace(/\bloads\(/, 'load(')) };
      const x = /json\.loads\(([\w.]+)\)/.exec(text); if (/Path$/.test(m[1])) return { why: 'This is only the path of the file, not its text.', code: x ? change(p, line, l => l.replace(x[0], () => `json.loads(${x[1]}.read_text())`)) : '' };
      return /^(?:dict|list)$/.test(m[1]) ? { why: `This is ${KIND[m[1]]} already, so there is no JSON left to read. Use it as it is.`, code: x ? change(p, line, l => l.replace(x[0], () => x[1])) : '' } : null;
    }],
    [/^AttributeError: '(?:str|PosixPath)' object has no attribute 'read'/, (m, { p, line, text }) => { const x = /json\.load\(((["'])[^"']+\2|\w+)\)/.exec(text); return x ? { why: `${tick('json.load')} wants the opened file, and ${tick(x[1])} is only its name.`, code: openFirst(p, line, x[1], x[0]) } : null; }],
    [/^JSONDecodeError: Expecting value: line 1 column 1/, (m, { p, r, line, text }) => { const x = /json\.loads\(((["'])[^"']+\2|\w+)\)/.exec(text), v = x && (x[2] ? x[1] : (r.vars || {})[x[1]] || ''); return v && /^["'][^\s"'{[]+\.(?:json|txt)["']$/.test(v) ? { why: `This reads the text ${tick(v.replace(/'/g, '"'))} itself as JSON, not the file with this name.`, code: openFirst(p, line, x[1], x[0]) } : null; }],
    [/^TypeError: dumps\(\) takes 1 positional argument but 2 were given/, (m, { p, line }) => ({ why: `${tick('json.dumps')}, with an s, gives back a text. ${tick('json.dump')} writes into a file.`, code: change(p, line, l => l.replace(/\bdumps\(/, 'dump(')) })],
    [/^TypeError: dump\(\) missing 1 required positional argument: 'fp'/, (m, { p, line }) => { const o = openedAt(p, line).pop(); return { why: `${tick('json.dump')} writes into a file, and the call does not say into which one.${o ? '' : ` When you want only the text, take ${tick('json.dumps(…)')}, with an s.`}`, code: change(p, line, l => (o ? l.replace(/\bdump\((.+)\)/, (y, a) => `dump(${a}, ${o.f})`) : l.replace(/\bdump\(/, 'dumps('))) }; }],
    [/^TypeError: list indices must be integers or slices, not str/, (m, { p, text }) => (/\bcsv\.reader\(|\breader\(/.test(p.code) && /\[["']/.test(text) ? { why: `${tick('csv.reader')} gives each line as a list, so its entries have only numbers: ${tick('row[0]')}. ${tick('csv.DictReader')} takes the first line of the file as the names of the columns.${/\bnext\(/.test(p.code) ? ' Then the line with `next(…)` must go, too.' : ''}`, code: p.code.replace(/\breader\(/, 'DictReader(').replace(/^import csv$|^from csv import reader$/m, x => (x === 'import csv' ? x : 'from csv import DictReader')).replace(/^\s*(?:\w+\s*=\s*)?next\(\w+\)\n/m, '') } : null)],
    [/^KeyError: (-?\d+)$/, (m, { p, r, line, text }) => { const x = /\b(\w+)\[(-?\d+)\]/.exec(text), row = x && (r.vars || {})[x[1]], keys = [...String(row || '').matchAll(/'(\w+)': /g)].map(y => y[1]), k = keys.at(+m[1]); return /DictReader\(/.test(p.code) && x ? { why: `${tick('DictReader')} gives a dictionary for each line. So ask for the name of the column, not for its number.${keys.length ? ` The names stand in the first line of the file, here ${and(keys.map(tick))}.` : ''}`, code: k ? change(p, line, l => l.replace(/\[(-?\d+)\]/g, (y, n) => (keys.at(+n) ? `["${keys.at(+n)}"]` : y))) : '' } : null; }],
    [/^AttributeError: 'dict' object has no attribute '(\w+)'/, (m, { p, line, text }) => { const x = new RegExp(`(\\w+(?:\\[[^\\]]*\\])*)\\.${m[1]}\\b(?!\\()`).exec(text); return x && !/^(?:append|push|add|length|size|has_key)$/.test(m[1]) ? { why: `${tick(x[1])} is a dictionary. Its entries stand in square brackets with their name in quotes: ${tick(`${x[1]}["${m[1]}"]`)}.`, code: /^\w+$/.test(x[1]) ? p.code.replace(new RegExp(`(?<![\\w."'])${x[1]}\\.(\\w+)\\b(?!\\()`, 'g'), (y, k) => `${x[1]}["${k}"]`) : change(p, line, l => l.replace(x[0], () => `${x[1]}["${m[1]}"]`)) } : null; }],
    [/^AttributeError: '_io\.TextIOWrapper' object has no attribute '(\w+)'/, (m, { p, line, text }) => {
      const x = new RegExp(`(\\w+|open\\([^)]*\\))\\.${m[1]}\\b`).exec(text), what = x && /^open/.test(x[1]) ? tick('open(…)') : x ? tick(x[1]) : 'This'; if (TEXTWORK.split(' ').includes(m[1])) return { why: `${what} is the opened file, not its text. ${tick('.read()')} gives the text.`, code: x ? change(p, line, l => l.replace(x[0], () => `${x[1]}.read().${m[1]}`)) : '' };
      if (/^(?:append|add|push|writeline|println?)$/.test(m[1])) { const o = openedAt(p, line).pop(); return { why: `A file has no ${tick(`.${m[1]}`)}. ${tick('.write(…)')} adds a text, when the file is opened with ${tick('"a"')} (add at the end) or ${tick('"w"')} (write it new).`, code: x && o && /[wa+]/.test(o.mode) ? change(p, line, l => l.replace(`.${m[1]}(`, '.write(')) : '' }; } return null;
    }],
    [/^TypeError: object of type '(_io\.TextIOWrapper|_csv\.reader|DictReader)' has no len|^TypeError: '(_io\.TextIOWrapper|_csv\.reader|DictReader)' object is not subscriptable/, (m, { p, line, text }) => {
      const file = /Text/.test(m[1] || m[2]), x = m[1] ? /\blen\((.+?)\)(?=\s*$|\)|[^\w)])/.exec(text) : /\b(\w+)\[/.exec(text), v = x && /^\w+$/.test(x[1]) ? x[1] : '', made = !file && v && p.rd.rows.map(r => ({ r, m: new RegExp(`^${v}\\s*=\\s*(.+)$`).exec(r.t) })).find(y => y.m);
      return { why: file ? `The opened file is no list, Python reads it line by line. ${tick('.readlines()')} gives all lines as a list.` : `${tick(m[1] || m[2]).replace('_csv', 'csv')} gives the rows one after the other, it is no list. ${tick('list(…)')} makes one.`, code: file && v ? change(p, line, l => l.replace(m[1] ? `len(${v})` : `${v}[`, () => (m[1] ? `len(${v}.readlines())` : `${v}.readlines()[`))) : made ? change(p, made.r.a, l => l.replace(made.m[1], () => `list(${made.m[1]})`)) : '' };
    }],
    [/^ValueError: must have exactly one of create\/read\/write\/append mode/, (m, { p, line }) => {
      const { rows } = p.rd, name = (/(\w+)\s*=\s*open\(|\bas\s+(\w+)\s*:/.exec(p.code.split('\n')[line - 1]) || []).slice(1).find(Boolean) || 'f', writes = rows.some(r => new RegExp(`(?<![\\w.])${name}\\.write|\\bdump\\(.*\\b${name}\\b|riter\\(${name}\\b`).test(r.t)), reads = rows.some(r => new RegExp(`(?<![\\w.])${name}\\.read|\\bin ${name}\\b|\\bload\\(${name}\\b|eader\\(${name}\\b`).test(r.t));
      return { why: `There is no such mode. ${tick('"r"')} reads, ${tick('"w"')} writes the file new, ${tick('"a"')} adds at its end and keeps what is there.${writes && reads ? ` ${tick('"r+"')} reads and writes, but mostly two blocks are clearer: read first, then open the file again for writing.` : ''}`, code: change(p, line, l => l.replace(/(["'])(?=[rwa]{2,}\1)[rwa]+\1/, writes && reads ? '"r+"' : writes ? '"a"' : '"r"')) };
    }],
    [/^ValueError: dict contains fields not in fieldnames: (.+)$/, (m, { p }) => { const l = m[1].replace(/'/g, '"'), x = /fieldnames\s*=\s*\[([^\]]*)\]|DictWriter\(\s*\w+\s*,\s*\[([^\]]*)\]/.exec(p.code), had = x && (x[1] ?? x[2]); return { why: `The dictionary has ${/,/.test(l) ? 'the keys' : 'the key'} ${tick(l)}, and ${tick('fieldnames')} does not name ${/,/.test(l) ? 'them' : 'it'}. ${tick('extrasaction="ignore"')} leaves such values out.`, code: had ? p.code.replace(x[0], () => x[0].replace(had, () => `${had}, ${l}`)) : '' }; }],
  ];
  O.WHY.unshift(...ROWS);

  /* ---------- programs that run, but do something else than one thinks ---------- */
  const loopsOver = (p, o) => p.rd.rows.map((r, i) => ({ r, i, m: new RegExp(`^for\\s+(\\w+)\\s+in\\s+(?:${o ? o.f : '\\w+'}|open\\([^)]*\\))\\s*:$`).exec(r.t) })).filter(x => x.m && (o || /\bopen\(/.test(x.r.t)));
  const lineLoops = p => { const l = opened(p), names = l.map(o => o.f); return p.rd.rows.map((r, i) => ({ r, i, m: /^for\s+(\w+)\s+in\s+(\w+|open\([^)]*\))\s*:$/.exec(r.t) })).filter(x => x.m && (/^open\(/.test(x.m[2]) || names.includes(x.m[2]))); };
  // names that hold the lines of a file: lines = f.readlines()
  const lineLists = p => { const names = opened(p).map(o => o.f); return p.rd.rows.map(r => ({ r, m: /^(\w+)\s*=\s*(?:(\w+)\.readlines\(\)|list\((\w+)\)|open\([^)]*\)\.readlines\(\))$/.exec(r.t) })).filter(x => x.m && (!(x.m[2] || x.m[3]) || names.includes(x.m[2] || x.m[3]))); };
  const NOTES = [
    // text = f.read(), and the loop over it goes letter by letter
    p => {
      const { rows } = p.rd;
      for (const r of rows) {
        const m = /^(\w+)\s*=\s*((?:\w+|open\([^)]*\)|Path\([^)]*\))\.read(?:_text)?\(\))$/.exec(r.t); if (!m) continue; const i = rows.findIndex(x => x.a > r.a && new RegExp(`^for\\s+\\w+\\s+in\\s+${m[1]}\\s*:$`).test(x.t)); if (i < 0) continue;
        const v = /^for\s+(\w+)/.exec(rows[i].t)[1], body = blockOf(rows, i).map(x => x.t).join('\n'); if (/^(?:c|ch|char|character|letter|sign|l|x)$/.test(v) || (!/^(?:line|row|name|entry|record|zeile|item)s?$/.test(v) && !new RegExp(`\\b${v}\\.split\\(|\\b(?:int|float)\\(${v}\\b|${v}\\[`).test(body))) continue;
        return { odd: true, t: `${tick(m[1])} is one long text. So ${tick(rows[i].t.replace(/:$/, ''))} goes through its letters one by one, not through the lines. ${tick('.splitlines()')} cuts the text into lines.`, code: change(p, r.a, l => l.replace(m[2], () => `${m[2]}.splitlines()`)) };
      } return '';
    },
    // a line keeps its line break, so "Asha\n" is not "Asha"
    p => {
      const TEXT = '["\'](?![^"\']*\\\\n)[^"\']+["\']';
      for (const { r, m } of lineLists(p)) { const v = m[1]; const x = new RegExp(`(${TEXT})\\s+(?:not\\s+)?in\\s+${v}\\b|(?<![\\w.])${v}\\.(?:index|count|remove)\\((${TEXT})\\)|(?<![\\w.])${v}\\[-?\\w+\\]\\s*[!=]=\\s*(${TEXT})`).exec(p.code) || (new RegExp(`\\bin\\s+${v}\\b(?!\\s*:)`).test(p.code) && []); if (!x) continue; const s = (x[1] || x[2] || x[3] || '"Asha"').replace(/'/g, '"'); return { odd: true, t: `Each entry of ${tick(v)} still has its line break at the end: ${tick(`${s.slice(0, -1)}\\n"`)}. So none of them is equal to ${tick(s)}. ${tick('.read().splitlines()')} gives the lines without it.`, code: change(p, r.a, l => l.replace(/(\w+|open\([^)]*\))\.readlines\(\)|list\((\w+)\)/, (y, a, b) => `${a || b}.read().splitlines()`)) }; }
      for (const { r, i, m } of lineLoops(p)) { const v = m[1], hit = blockOf(p.rd.rows, i).find(x => new RegExp(`(?<![\\w.])${v}\\s*[!=]=\\s*${TEXT}|(?<![\\w.])${v}\\s+(?:not\\s+)?in\\s+(?:\\[|\\{|\\()|${TEXT}\\s*[!=]=\\s*${v}\\b(?!\\.)`).test(x.t)), clean = blockOf(p.rd.rows, i).some(x => new RegExp(`^${v}\\s*=\\s*${v}\\.(?:r?strip|replace)`).test(x.t)); if (!hit || clean) continue; const s = (/["'][^"']+["']/.exec(hit.t) || ['"yes"'])[0].replace(/'/g, '"'); return { odd: true, t: `${tick(v)} still has its line break at the end: ${tick(`${s.slice(0, -1)}\\n"`)}. So it is never equal to ${tick(s)}. ${tick('.strip()')} cuts it off.`, code: change(p, hit.a, l => l.replace(new RegExp(`(?<![\\w.])${v}\\b(?!\\.)`), `${v}.strip()`)) }; }
      return '';
    },
    // print adds a line break to a line that has one
    p => {
      const lists = lineLists(p).map(x => x.m[1]), loops = [...lineLoops(p), ...p.rd.rows.map((r, i) => ({ r, i, m: /^for\s+(\w+)\s+in\s+(\w+)\s*:$/.exec(r.t) })).filter(x => x.m && lists.includes(x.m[2]))];
      for (const { i, m } of loops) { const v = m[1], body = blockOf(p.rd.rows, i); if (body.some(x => new RegExp(`^${v}\\s*=`).test(x.t))) continue; const x = body.find(y => new RegExp(`^print\\((?:.*,\\s*)?${v}(?:\\.(?:upper|lower|title)\\(\\))?\\)$|^print\\(f(["']).*\\{${v}\\}\\1\\)$`).test(y.t)); if (x) return { odd: true, t: `Each line of the file still ends with its own line break, and ${tick('print')} adds another one. That makes the empty lines. ${tick(`${v}.strip()`)} cuts the first one off.`, code: change(p, x.a, l => l.replace(new RegExp(`(\\(|,\\s*|\\{)${v}(?=[.)}])`), `$1${v}.strip()`)) }; }
      return '';
    },
    // the second reading of a file finds nothing
    p => {
      const { rows } = p.rd;
      for (const o of opened(p)) {
        const reads = rows.map((r, i) => ({ r, i, m: new RegExp(`(?<![\\w.])${o.f}\\.(read|readlines)\\(\\)|\\bin\\s+(${o.f})\\b|\\b(?:DictReader|reader|load|list|sorted)\\((${o.f})\\b`).exec(r.t) })).filter(x => x.m && x.i > o.i && (!o.block || o.block.includes(x.r)));
        for (let j = 1; j < reads.length; j++) {
          const [x, y] = [reads[j - 1], reads[j]]; if (y.i <= x.i || rows.slice(x.i, y.i).some(r => new RegExp(`${o.f}\\.(?:seek|close)\\(|\\bbreak\\b|=\\s*open\\(`).test(r.t)) || rows[y.i].deep > rows[x.i].deep && /^for\b/.test(rows[x.i].t) && blockOf(rows, x.i).includes(y.r)) continue;
          const had = /^(\w+)\s*=\s*\w+\.read\(\)$/.exec(x.r.t), said = `Line ${x.r.a} has read the file to its end. After that there is nothing left for line ${y.r.a}.`;
          if (had && y.m[2]) return { odd: true, t: `${said} The text is in ${tick(had[1])}, so take its lines: ${tick(`${had[1]}.splitlines()`)}.`, code: change(p, y.r.a, l => l.replace(new RegExp(`\\bin\\s+${o.f}\\b`), `in ${had[1]}.splitlines()`)) };
          const L = p.code.split('\n'); L.splice(y.r.a - 1, 0, `${indentOf(L[y.r.a - 1])}${o.f}.seek(0)`); return { odd: true, t: `${said} ${tick(`${o.f}.seek(0)`)} goes back to the beginning.`, code: L.join('\n') };
        }
      } return '';
    },
    // "w" empties the file each time it is opened
    p => {
      const { rows } = p.rd;
      for (const o of opened(p)) {
        if (!/^w/.test(o.mode) || !/^["']/.test(o.name)) continue; const loop = blockOwner(p, o.row.a), fn = rows.slice(0, o.i).reverse().find(r => /^(?:async )?def\b/.test(r.t) && r.deep < o.row.deep), n = fn && /def\s+(\w+)/.exec(fn.t)[1], calls = n ? rows.filter(r => r !== fn && new RegExp(`(?<![\\w.])${n}\\(`).test(r.t)) : [];
        if (loop || calls.length > 1 || calls.some(c => blockOwner(p, c.a))) return { odd: true, t: `${tick('"w"')} empties the file each time it is opened. So only the ${loop || calls.length > 1 ? 'last entry' : 'newest entry'} remains. ${tick('"a"')} (append) adds at the end and keeps what is there.`, code: withMode(p, o, 'a') };
      } return '';
    },
    // written, but never closed
    p => {
      const { rows } = p.rd, o = opened(p).find(x => !x.block && /[wa]/.test(x.mode) && !rows.some(r => r.t === `${x.f}.close()`)); if (!o || !rows.some(r => new RegExp(`(?<![\\w.])${o.f}\\.write`).test(r.t))) return '';
      let last = o.i; rows.forEach((r, i) => { if (i > o.i && r.deep >= o.row.deep && uses(r.t, o.f)) last = i; }); const own = rows.slice(o.i + 1, last + 1); if (own.some(r => r.deep < o.row.deep)) return ''; while (last > o.i && rows[last].deep > o.row.deep && !rows.slice(o.i, last).some((r, i) => r.deep === o.row.deep && lastLine(rows, o.i + i) >= rows[last].b)) last++;
      const L = p.code.split('\n'), end = lastLine(rows, last); for (let i = o.row.b; i < end; i++) if (L[i].trim()) L[i] = `    ${L[i]}`; L[o.row.a - 1] = `${indentOf(L[o.row.a - 1])}with open(${o.args}) as ${o.f}:`;
      return { odd: true, shut: true, t: `The program never closes the file. Python keeps what you write in its memory first and may put it into the file only when the file is closed. Until then the file can look empty. ${tick('with open(…) as f:')} closes it by itself.`, code: L.join('\n') };
    },
    // "C:\new\test.txt" has a line break and a tab in it
    p => {
      const m = /(?<![\w"'])(["'])([A-Za-z]:\\[^"'\n]*|[^"'\n]*\\[ntrbfav][^"'\n]*\\[^"'\n]*\.\w+|\.{0,2}\\?\w+\\[ntrbfav]\w*\.\w+)\1/.exec(p.code); if (!m || !/(?<!\\)\\[ntrbfavx0-7]/.test(m[2])) return ''; const l = [...new Set([...m[2].matchAll(/(?<!\\)\\([ntrbfav])/g)].map(x => x[1]))].slice(0, 2), WHAT = { n: 'a line break', t: 'a tab', r: 'a carriage return', b: 'a backspace', f: 'a page break', a: 'a beep', v: 'a vertical tab' }; if (!l.length) return '';
      return { odd: true, t: `In ${tick(m[0])} Python reads ${and(l.map(x => `${tick(`\\${x}`)} as ${WHAT[x]}`))}. So it looks for another path. An ${tick('r')} in front of the quotes switches that off. ${tick('/')} instead of ${tick('\\')} works on Windows, too.`, code: p.code.replace(m[0], () => `r${m[0]}`), path: true };
    },
    // csv.reader("orders.csv") reads the letters of the name
    p => { const m = /\b(?:csv\.)?(?:reader|DictReader)\((["'][^"']+\.\w+["'])/.exec(p.code); if (!m) return ''; const r = p.rd.rows.find(x => x.t.includes(m[0])); if (!r) return ''; const f = free(p, 'f'), last = Math.max(...p.rd.rows.filter(x => x.a >= r.a && x.deep >= r.deep).map(x => x.b)), L = p.code.split('\n'), s = indentOf(L[r.a - 1]); for (let i = r.a - 1; i < last; i++) if (L[i].trim()) L[i] = `    ${L[i]}`; L[r.a - 1] = L[r.a - 1].replace(m[1], () => f); L.splice(r.a - 1, 0, `${s}with open(${m[1]}, newline="") as ${f}:`); return { odd: true, t: `${tick(m[0].slice(0, m[0].indexOf('(')))} wants the opened file. With the name alone it goes through the letters of ${tick(m[1])}, not through the lines of the file.`, code: L.join('\n') }; },
    // empty rows between the rows of a csv file on Windows
    (p, r, bare, q) => { if (!/\b(?:empty|blank)\b|\bbetween\b|\bevery (?:second|other)\b/.test(q || '') || !/\b(?:csv\.)?(?:writer|DictWriter)\(/.test(p.code)) return ''; const o = opened(p).find(x => /^[wa]/.test(x.mode) && !x.rest.some(y => /^newline/.test(y))); return o ? { odd: true, t: `On Windows ${tick('open')} makes ${tick('\\r\\n')} of each ${tick('\\n')}, and the csv module has written its own ${tick('\\r\\n')} already. So each row ends twice, and that looks like an empty row. ${tick('newline=""')} switches that off.`, code: change(p, o.row.a, l => l.replace(`open(${o.args})`, () => `open(${o.args}, newline="")`)) } : ''; },
    // print(f) shows the file object
    (p, r) => { if (!/<_io\.TextIOWrapper/.test(r.out || '')) return ''; const o = opened(p).find(x => new RegExp(`print\\(.*(?<![\\w.])${x.f}\\b(?!\\.)`).test(p.code)); if (!o) return ''; const row = p.rd.rows.find(x => new RegExp(`^print\\(.*(?<![\\w.])${o.f}\\b(?!\\.)`).test(x.t)); return { odd: true, t: `${tick(o.f)} is the opened file itself, not its text. ${tick(`${o.f}.read()`)} gives the text.`, code: change(p, row.a, l => l.replace(new RegExp(`(?<![\\w.])${o.f}\\b(?!\\.)`), `${o.f}.read()`)) }; },
  ];
  O.NOTES.unshift(...NOTES);
  O.fileBugs = { opened, known };
})();
