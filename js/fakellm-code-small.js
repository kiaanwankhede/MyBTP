/* Changes of small Python programs in the chat: "with a while loop", "shorter", "sort it by age", "only the even numbers".
   Each new version runs in the small Python of js/fakellm-code-run.js first. It is shown only when its result is
   the same as before, or the one that the wish asks for. */
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut;
  const { fence, esc, target, insideOf, paramsOf } = X;
  const { tick, pieces, cut, close } = F.codeKit;
  const { known, programOf, play, prints, argsFor } = O;

  const pad = t => /^\s*/.exec(t)[0];
  const bodyRows = (rows, i) => { let j = i + 1; while (rows[j] && rows[j].deep > rows[i].deep) j++; return rows.slice(i + 1, j); };
  const indented = (L, r) => L.slice(r.a - 1, r.b).map(x => `    ${x}`);

  // does the new version give the same output, and do its functions give the same values?
  const sameAs = (p, code) => {
    const n = programOf(code); if (!n.rd) return false; const a = play(p), b = play(n); if (!known(a) || !known(b) || a.error || b.error || a.out !== b.out) return false;
    return p.rd.C.fns.filter(f => n.rd.C.fns.includes(f)).every(f => {
      const s = argsFor(f, p); if (!s) return true; const lists = [s.args, s.args.map(x => (/^\d+$/.test(x) ? '1' : x)), s.args.map(x => (/^\d+$/.test(x) ? '7' : x))]; const calls = lists.map(l => `${f}(${l.join(', ')})`);
      const [x, y] = [p.code, code].map(c => O.run(c, { calls, steps: 80000 })); return known(x) && known(y) && !x.error && !y.error && x.calls.every((c, i) => c.value === y.calls[i].value && c.out === y.calls[i].out);
    });
  };
  const answer = (lead, code, notes = []) => { const r = play(programOf(code)); const n = notes.filter(Boolean); return `${lead}:\n\n${fence('python', code)}${known(r) && r.out && !r.error ? `\n\n${prints(r)}` : ''}${n.length ? `\n\n${n.length > 1 ? n.map(x => `- ${x}`).join('\n') : n[0]}` : ''}`; };

  /* ---------- a loop in one line ---------- */
  const fold = p => {
    const { rows } = p.rd, L = p.code.split('\n');
    for (let i = 0; i < rows.length; i++) {
      const lo = /^for\s+([\w, ]+?)\s+in\s+(.+):$/.exec(rows[i].t); if (!lo) continue; const body = bodyRows(rows, i), c = /^if\s+(.+):$/.exec((body[0] || { t: '' }).t); const rest = c ? body.slice(1) : body; if (rest.length !== 1 || (c && rest[0].deep <= body[0].deep)) continue;
      const [, x, from] = lo, act = rest[0].t, when = c ? ` if ${c[1]}` : ''; let m, v = '', made = '', start = null, lib = '', note = '';
      if ((m = /^(\w+)\s*\+=\s*(.+)$/.exec(act))) { v = m[1]; start = /^0(?:\.0)?$/; made = m[2] === '1' ? (c ? `sum(1 for ${x} in ${from}${when})` : `len(${from})`) : m[2] === x && !c ? `sum(${from})` : `sum(${m[2]} for ${x} in ${from}${when})`; note = m[2] === '1' && !c ? '`len` counts the entries.' : '`sum` adds up all values. Python goes through the list by itself.'; }
      else if ((m = /^(\w+)\.append\((.+)\)$/.exec(act))) { v = m[1]; start = /^(?:\[\]|list\(\))$/; made = m[2] === x && !c ? `list(${from})` : `[${m[2]} for ${x} in ${from}${when}]`; note = 'This is a **list comprehension**. Read it from the middle: for each entry, if the condition is true, take this value.'; if (!c) note = 'This is a **list comprehension**. Read it from the middle: for each entry take this value.'; }
      else if ((m = /^(\w+)\[(.+?)\]\s*=\s*\1\.get\(\2,\s*0\)\s*\+\s*1$/.exec(act)) && m[2] === x && !c) { v = m[1]; start = /^(?:\{\}|dict\(\))$/; made = `dict(Counter(${from}))`; lib = 'from collections import Counter'; note = '`Counter` belongs to Python and counts how often each entry comes up.'; }
      else if ((m = /^(\w+)\[(.+?)\]\s*=\s*(.+)$/.exec(act)) && !m[3].includes(`${m[1]}[`) && !m[3].includes(`${m[1]}.`)) { v = m[1]; start = /^(?:\{\}|dict\(\))$/; made = `{${m[2]}: ${m[3]} for ${x} in ${from}${when}}`; note = 'This is a **dictionary comprehension**: for each entry one key and one value.'; }
      else if (c && (m = /^(\w+)\s*=\s*(\w+)$/.exec(act)) && m[2] === x && (c[1] === `${x} > ${m[1]}` || c[1] === `${m[1]} < ${x}` || c[1] === `${x} < ${m[1]}` || c[1] === `${m[1]} > ${x}`)) { v = m[1]; const big = c[1] === `${x} > ${v}` || c[1] === `${v} < ${x}`; start = new RegExp(`^${esc(from)}\\[0\\]$`); made = `${big ? 'max' : 'min'}(${from})`; note = `Python has ${tick(big ? 'max' : 'min')} for this already.`; }
      if (!v) continue; const s = [...rows.slice(0, i)].reverse().find(r => r.deep === rows[i].deep && target(r) === v); if (!s || !start.test(s.t.replace(/^\w+(?:\s*:[^=]+)?\s*=\s*/, ''))) continue;
      const end = body[body.length - 1], next = rows[rows.indexOf(end) + 1]; const back = next && next.t === `return ${v}` && next.deep === rows[i].deep; const out = L.slice(); out.splice(rows[i].a - 1, (back ? next.b : end.b) - rows[i].a + 1, `${pad(L[rows[i].a - 1])}${back ? 'return' : `${v} =`} ${made}`); out.splice(s.a - 1, s.b - s.a + 1); let code = out.join('\n'); if (lib && !code.includes(lib)) code = `${lib}\n${/^(?:import|from) /.test(code) ? '' : '\n'}${code}`;
      if (made.length < 90 && sameAs(p, code)) return { code, note };
    }
    return null;
  };

  // "if x: return True, else: return False" and similar
  const plainReturn = p => { const L = p.code.split('\n'), { rows } = p.rd; for (let i = 0; i < rows.length - 1; i++) { const c = /^if\s+(.+):$/.exec(rows[i].t); if (!c || !/^return True$/.test(rows[i + 1].t)) continue; const other = rows[i + 2] && rows[i + 2].t === 'else:' ? rows[i + 3] : rows[i + 2]; if (!other || other.t !== 'return False') continue; const code = [...L.slice(0, rows[i].a - 1), `${pad(L[rows[i].a - 1])}return ${c[1]}`, ...L.slice(other.b)].join('\n'); if (sameAs(p, code)) return { code, note: 'The condition itself is already true or false, so no `if` is needed.' }; } return null; };
  const shorter = p => { let at = p, notes = [], n = 0; for (let x = fold(at) || plainReturn(at); x && n < 4; x = fold(at) || plainReturn(at)) { at = programOf(x.code); notes = [...new Set([...notes, x.note])]; n++; } return n ? answer('Here is a shorter version', at.code, notes) : ''; };

  /* ---------- for and while ---------- */
  const asWhile = p => {
    const { rows } = p.rd, L = p.code.split('\n'); const i = rows.findIndex(r => /^for\s+\w+\s+in\s+.+:$/.test(r.t)); if (i < 0) return /^while\b/m.test(p.rd.rows.map(r => r.t).join('\n')) ? 'It uses a `while` loop already.' : ''; const [, v, from] = /^for\s+(\w+)\s+in\s+(.+):$/.exec(rows[i].t); const body = bodyRows(rows, i); if (body.some(r => r.t === 'continue')) return ''; const s = pad(L[rows[i].a - 1]), q = `${s}    `; const rg = /^range\((.+)\)$/.exec(from); let head, step, first = [];
    if (rg) { const a = pieces(rg[1]); const [x, y, z] = a.length === 1 ? ['0', a[0], '1'] : [a[0], a[1], a[2] || '1']; if (!/^-?\d+$/.test(z)) return ''; head = [`${s}${v} = ${x}`, `${s}while ${v} ${/^-/.test(z) ? '>' : '<'} ${y}:`]; step = `${q}${v} ${/^-/.test(z) ? '-=' : '+='} ${z.replace('-', '')}`; } else if (/^\w+$/.test(from)) { const k = new RegExp('\\bi\\b').test(p.code) ? 'index' : 'i'; head = [`${s}${k} = 0`, `${s}while ${k} < len(${from}):`]; first = [`${q}${v} = ${from}[${k}]`]; step = `${q}${k} += 1`; } else return '';
    const end = body[body.length - 1]; const code = [...L.slice(0, rows[i].a - 1), ...head, ...first, ...L.slice(rows[i].b, end.b), step, ...L.slice(end.b)].join('\n'); return sameAs(p, code) ? answer('Here it is with a `while` loop', code, [`A ${tick('while')} loop does not count by itself. ${tick(head[0].trim())} sets the start, and ${tick(step.trim())} goes on by one step. Without this line it would never end.`, 'For a list or a fixed number of rounds the `for` loop is the usual way: it is shorter, and it always ends.']) : '';
  };
  const asFor = p => {
    const { rows } = p.rd, L = p.code.split('\n'); const i = rows.findIndex(r => /^while\s+\w+\s*(?:<=?|>=?)\s*[\w().]+:$/.test(r.t)); if (i < 0) return rows.some(r => /^for\b/.test(r.t)) ? 'It uses a `for` loop already.' : ''; const [, v, op, end] = /^while\s+(\w+)\s*(<=?|>=?)\s*([\w().]+):$/.exec(rows[i].t); const body = bodyRows(rows, i); const step = body.find(r => new RegExp(`^${v}\\s*[-+]=\\s*\\d+$`).test(r.t) && r.deep === body[0].deep); const start = [...rows.slice(0, i)].reverse().find(r => target(r) === v && r.deep === rows[i].deep); if (!step || !start || body.filter(r => new RegExp(`^${v}\\s*[-+*/]?=(?!=)`).test(r.t)).length > 1) return '';
    const by = `${/-=/.test(step.t) ? '-' : ''}${/(\d+)$/.exec(step.t)[1]}`, from = start.t.replace(/^\w+\s*=\s*/, ''); const plus = x => (/^-?\d+$/.test(x) ? String(Number(x) + (/-/.test(by) ? -1 : 1)) : `${x} ${/-/.test(by) ? '- 1' : '+ 1'}`); const to = /=/.test(op) ? plus(end) : end; const args = by === '1' ? (from === '0' ? to : `${from}, ${to}`) : `${from}, ${to}, ${by}`; const drop = new Set(); for (let n = step.a; n <= step.b; n++) drop.add(n); for (let n = start.a; n <= start.b; n++) drop.add(n); const code = L.map((t, n) => (drop.has(n + 1) ? null : n + 1 === rows[i].a ? `${pad(t)}for ${v} in range(${args}):` : t)).filter(t => t !== null).join('\n');
    return sameAs(p, code) ? answer('Here it is with a `for` loop', code, [`${tick(`range(${args})`)} gives all numbers itself, so the start value and ${tick(step.t)} are no longer needed. The loop cannot run for ever any more.`]) : '';
  };

  /* ---------- recursion and back ---------- */
  const asLoop = p => {
    for (const f of p.rd.C.fns) {
      const h = insideOf(f, p), x = paramsOf(f, p)[0]; if (!h || !x || !new RegExp(`\\b${f}\\(`).test(h.body.map(r => r.t).join('\n'))) continue; const t = h.body.map(r => r.t).join('\n'), L = p.code.split('\n'), n = x.n, s = pad(L[h.body[0].a - 1]); let l = null;
      if (new RegExp(`return\\s+${n}\\s*\\*\\s*${f}\\(${n} - 1\\)$`).test(t)) l = ['result = 1', `for i in range(2, ${n} + 1):`, '    result *= i', 'return result']; else if (new RegExp(`return\\s+${f}\\(${n} - 1\\)\\s*\\+\\s*${f}\\(${n} - 2\\)$`).test(t)) l = ['a, b = 0, 1', `for _ in range(${n}):`, '    a, b = b, a + b', 'return a']; else if (new RegExp(`return\\s+${n}\\s*\\+\\s*${f}\\(${n} - 1\\)$`).test(t)) l = ['result = 0', `for i in range(1, ${n} + 1):`, '    result += i', 'return result']; else if (new RegExp(`return\\s+${n}\\[0\\]\\s*\\+\\s*${f}\\(${n}\\[1:\\]\\)$`).test(t)) l = ['total = 0', `for x in ${n}:`, '    total += x', 'return total'];
      if (!l) continue; const code = [...L.slice(0, h.body[0].a - 1), ...l.map(y => s + y), ...L.slice(h.end)].join('\n'); if (sameAs(p, code)) return answer('Here it is without recursion', code, ['A loop needs no memory for the waiting calls, so it also works for large numbers. Python stops a recursion after about 1,000 calls.']);
    }
    return '';
  };
  const asRecursion = p => {
    for (const f of p.rd.C.fns) {
      const h = insideOf(f, p), x = paramsOf(f, p)[0]; if (!h || !x) continue; const L = p.code.split('\n'), n = x.n, s = pad(L[h.body[0].a - 1]); if (new RegExp(`\\b${f}\\(`).test(h.body.map(r => r.t).join('\n'))) return `${tick(f)} calls itself already, so it is recursive.`;
      for (const l of [[`if ${n} <= 1:`, '    return 1', `return ${n} * ${f}(${n} - 1)`], [`if ${n} <= 1:`, `    return ${n}`, `return ${f}(${n} - 1) + ${f}(${n} - 2)`], [`if ${n} <= 0:`, '    return 0', `return ${n} + ${f}(${n} - 1)`], [`if not ${n}:`, '    return 0', `return ${n}[0] + ${f}(${n}[1:])`], [`if not ${n}:`, '    return 0', `return 1 + ${f}(${n}[1:])`], [`if ${n} == "":`, '    return ""', `return ${f}(${n}[1:]) + ${n}[0]`]]) { const code = [...L.slice(0, h.body[0].a - 1), ...l.map(y => s + y), ...L.slice(h.end)].join('\n'); if (sameAs(p, code)) return answer('Here it is with recursion', code, [`${tick(f)} calls itself with a smaller task, until the task is so small that the answer is known (${tick(l[0].replace(/^if |:$/g, ''))}).`]); }
    }
    return '';
  };

  /* ---------- another number of rounds, another order, a selection ---------- */
  const counting = (p, n, times) => {
    const { rows } = p.rd, L = p.code.split('\n'); const i = rows.findIndex(r => /^(?:for\s+\w+\s+in\s+range\(|while\s+\w+\s*[<>])/.test(r.t)); if (i < 0) return ''; const t = L[rows[i].a - 1]; const tries = []; const rg = /range\(([^()]*)\)/.exec(t);
    if (rg) { const a = pieces(rg[1]); const from = a.length > 1 ? a[0] : '0'; const put = to => t.replace(rg[0], `range(${a.length > 1 ? `${from}, ` : ''}${to}${a[2] ? `, ${a[2]}` : ''})`); if (times) tries.push(put(a.length > 1 && /^\d+$/.test(from) ? Number(from) + n : n)); else tries.push(put(n + 1), put(n)); } else { const w = /([<>]=?\s*)(-?\w+)(\s*:)/.exec(t); [n, n + 1].forEach(x => tries.push(t.replace(w[0], `${w[1]}${x}${w[3]}`))); if (times) tries.reverse(); }
    for (const x of tries) { const code = [...L.slice(0, rows[i].a - 1), x, ...L.slice(rows[i].a)].join('\n'); const trace = [], r = O.run(code, { trace }); if (!known(r) || r.error) continue; const rounds = trace.filter(y => y.line === rows[i].a).length, last = (r.out.trim().match(/-?\d+/g) || []).map(Number); if (times ? rounds === n : last.includes(n) && !last.includes(n + 1)) return answer(times ? `Here the loop runs ${n} times` : `Here it goes up to ${n}`, code, [rg && !times ? `${tick('range')} stops before its end, so the end is ${n + 1}.` : '']); }
    return '';
  };
  // for x in sorted(rows, key=…) counts as for x in rows: an older order is replaced
  const plainLoop = t => { const at = t.indexOf(' in sorted('); if (at < 0) return t; const i = at + ' in sorted('.length - 1, e = close(t, i); return `${t.slice(0, at)} in ${pieces(t.slice(i + 1, e))[0]}${t.slice(e + 1)}`; };
  const fieldOf = (p, word) => (word ? (new RegExp(`["'](\\w*${esc(word)}\\w*)["']\\s*:`, 'i').exec(p.code) || [])[1] : '');
  const sorted = (p, by, down) => {
    const { rows } = p.rd, L = p.code.split('\n'); const lead = by ? `Here it is sorted by ${by}` : 'Here it is sorted'; const rev = down ? ', reverse=True' : ''; const put = (r, t) => { const code = [...L.slice(0, r.a - 1), `${pad(L[r.a - 1])}${t}`, ...L.slice(r.a)].join('\n'); const x = play(programOf(code)); return known(x) && !x.error ? code : ''; }; let c; const VALUE = /^(?:value|count|number|frequency|amount)s?$/, KEY = /^(?:key|name|letter|alphabet)s?$/; const pair = '`items()` gives pairs of key and value. `key=lambda item: item[1]` says that the second part, the value, decides about the order.';
    for (const r of rows) {
      const t = plainLoop(r.t); const d = /^for\s+(\w+)\s*,\s*(\w+)\s+in\s+(\w+)\.items\(\):$/.exec(t); if (d) { const val = by && (d[2].toLowerCase().includes(by) || by.includes(d[2].toLowerCase()) || VALUE.test(by)); if (by && !val && !d[1].toLowerCase().includes(by) && !KEY.test(by)) return ''; if ((c = put(r, `for ${d[1]}, ${d[2]} in sorted(${d[3]}.items()${val ? ', key=lambda item: item[1]' : ''}${rev}):`))) return answer(lead, c, [val ? pair : '`sorted` compares the keys first.', down ? '`reverse=True` puts the largest first.' : '']); }
      const l = /^for\s+(\w+)\s+in\s+(\w+):$/.exec(t); if (l) { const field = fieldOf(p, by); if (by && !field && !KEY.test(by) && !VALUE.test(by) && by !== l[1] && by !== 'size') return ''; if ((c = put(r, `for ${l[1]} in sorted(${l[2]}${field ? `, key=lambda ${l[1]}: ${l[1]}["${field}"]` : ''}${rev}):`))) return answer(lead, c, [field ? `${tick(`key=lambda ${l[1]}: ${l[1]}["${field}"]`)} says which field decides about the order.` : `${tick('sorted')} makes a new list, ${tick(l[2])} itself keeps its order.`, down ? '`reverse=True` puts the largest first.' : '']); }
      const pr = /^print\((\w+)\)$/.exec(r.t); if (!pr) continue; const made = rows.find(x => target(x) === pr[1]); const v = made ? made.t.replace(/^\w+\s*=\s*/, '') : ''; if (/^\[/.test(v) && !by && (c = put(r, `print(sorted(${pr[1]}${rev}))`))) return answer(lead, c, [`${tick('sorted')} makes a new list, ${tick(pr[1])} itself keeps its order.`]);
      if (/^(?:\{|dict\()/.test(v) && (!by || VALUE.test(by) || KEY.test(by))) { const val = by ? VALUE.test(by) : /count|total|sum|number/i.test(pr[1]); if ((c = put(r, `print(dict(sorted(${pr[1]}.items()${val ? ', key=lambda item: item[1]' : ''}${rev})))`))) return answer(by ? lead : `Here it is sorted by the ${val ? 'values' : 'keys'}`, c, [val ? pair : '`items()` gives pairs of key and value, and `sorted` compares the keys first.']); }
    }
    return '';
  };
  const backwards = p => { const { rows } = p.rd, L = p.code.split('\n'); const r = rows.find(x => /^for\s+\w+\s+in\s+(?:range\([^()]*\)|\w+):$/.test(x.t)); if (!r) return ''; const m = /\bin\s+(.+):$/.exec(r.t)[1]; const code = [...L.slice(0, r.a - 1), L[r.a - 1].replace(`in ${m}:`, () => `in reversed(${m}):`), ...L.slice(r.a)].join('\n'); const x = play(programOf(code)); return known(x) && !x.error ? answer('Here it goes backwards', code, ['`reversed` takes the entries from the last to the first.']) : ''; };
  const NUMBERWORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20 };
  const only = (p, q) => {
    const { rows } = p.rd, L = p.code.split('\n'); const i = rows.findIndex(r => /^for\s+(?:\w+\s*,\s*)?\w+\s+in\s+.+:$/.test(r.t)); if (i < 0) return ''; const vars = /^for\s+(?:(\w+)\s*,\s*)?(\w+)\s+in/.exec(rows[i].t); const body = bodyRows(rows, i); let m; const num = x => (x in NUMBERWORDS ? NUMBERWORDS[x] : x);
    // entries that are dictionaries: which field is meant?
    const keys = [...new Set([...p.code.matchAll(/["'](\w+)["']\s*:\s*(["']|-?\d|True|False)/g)].map(x => `${x[1]}|${/["']/.test(x[2]) ? 'text' : 'number'}`))].map(x => x.split('|')); const dict = keys.length && new RegExp(`\\b${vars[2]}\\[["']|\\b${vars[2]}\\.get\\(`).test(body.map(r => r.t).join('\n')); const pick = kind => { if (!dict) return vars[1] && kind === 'text' ? vars[1] : vars[2]; const k = keys.find(x => x[1] === kind && q.includes(x[0].toLowerCase())) || keys.find(x => x[1] === kind && x[0] === (kind === 'text' ? 'name' : 'age')) || keys.find(x => x[1] === kind); return k ? `${vars[2]}["${k[0]}"]` : ''; };
    const v = pick('number'), w = pick('text'); let c = ''; const size = x => /^-?\d+$/.test(String(num(x)));
    if (/\beven\b/.test(q)) c = v && `${v} % 2 == 0`; else if (/\bodd\b/.test(q)) c = v && `${v} % 2 != 0`; else if ((m = /\b(?:greater|larger|bigger|higher|more|over|above|older)\b(?: than)?\s+(-?\d+|\w+)$/.exec(q)) && size(m[1])) c = v && `${v} > ${num(m[1])}`; else if ((m = /\b(?:less|smaller|lower|under|below|younger|fewer)\b(?: than)?\s+(-?\d+|\w+)$/.exec(q)) && size(m[1])) c = v && `${v} < ${num(m[1])}`; else if ((m = /\b(?:begin|start)(?:s|ning|ing)? with (?:an? )?["']?(\w+)["']?$/.exec(q))) c = w && `${w}.lower().startswith("${m[1].toLowerCase()}")`; else if ((m = /\b(?:divisible|divided) by (\d+)$/.exec(q))) c = v && `${v} % ${m[1]} == 0`; if (!c) return '';
    const s = pad(L[body[0].a - 1]); const code = [...L.slice(0, body[0].a - 1), `${s}if ${c}:`, ...body.flatMap(r => indented(L, r)), ...L.slice(body[body.length - 1].b)].join('\n'); const r = play(programOf(code)); return known(r) && !r.error ? answer('Here it takes only these', code, [`${tick(`if ${c}:`)} lets only the entries through for which this is true.`, r.out ? '' : 'At the moment no entry fits, so nothing is printed.']) : '';
  };

  /* ---------- the output ---------- */
  const WORDS = [[/\b(?:sum|total)\b/, 'Sum', n => `sum(${n})`], [/\b(?:average|mean)\b/, 'Average', n => `sum(${n}) / len(${n})`], [/\b(?:max(?:imum)?|largest|biggest|highest)\b/, 'Largest', n => `max(${n})`], [/\b(?:min(?:imum)?|smallest|lowest)\b/, 'Smallest', n => `min(${n})`], [/\b(?:length|number of|how many|count)\b/, 'Number', n => `len(${n})`], [/\b(?:sorted|in order)\b/, 'Sorted', n => `sorted(${n})`]];
  const also = (p, q0) => { const q = q0.replace(/\s+(?:instead|rather than|and not)\b.*$/, ''), w = WORDS.find(([re]) => re.test(q)); if (!w) return ''; const l = p.rd.rows.filter(r => !r.deep && /^\w+\s*=\s*\[/.test(r.t)); if (l.length !== 1) return ''; const code = `${p.code.replace(/\s+$/, '')}\nprint("${w[1]}:", ${w[2](target(l[0]))})`; const r = play(programOf(code)); return known(r) && !r.error ? answer(`Here is the program with the ${w[1].toLowerCase() === 'number' ? 'number of entries' : w[1] === 'Largest' || w[1] === 'Smallest' ? `${w[1].toLowerCase()} value` : w[1].toLowerCase()}`, code) : ''; };
  const rounded = (p, n) => { const L = p.code.split('\n'); const r = [...p.rd.rows].reverse().find(x => /^print\(.+\)$/.test(x.t) && x.a === x.b); if (!r) return ''; const a = pieces(r.t.slice(6, -1)); const i = a.map((x, j) => (/^["']|=/.test(x) ? -1 : j)).filter(j => j >= 0).pop(); if (i === undefined) return ''; const f = /^f(["'])(.*)\1$/.exec(a[i]); a[i] = f ? `f${f[1]}${f[2].replace(/\{([^{}:]+)\}(?![^{]*\{[^{}:]+\})/, `{$1:.${n}f}`)}${f[1]}` : `round(${a[i]}, ${n})`; const code = [...L.slice(0, r.a - 1), `${pad(L[r.a - 1])}print(${a.join(', ')})`, ...L.slice(r.a)].join('\n'); const x = play(programOf(code)); return known(x) && !x.error ? answer(`Here the result has ${n} decimal place${n === 1 ? '' : 's'}`, code, [f ? `${tick(`:.${n}f`)} always shows ${n} digits behind the point.` : `${tick(`round(x, ${n})`)} rounds the number. When the zeros at the end should stay (2.50), use ${tick(`f"{x:.${n}f}"`)}.`]) : ''; };
  // print("Hello", name) and "Hello " + name become one f-string
  const fString = p => {
    const L = p.code.split('\n'); let n = 0; p.rd.rows.forEach(r => { const m = r.a === r.b && /^(\s*(?:print|return)\s*\(?)(.*?)(\)?)$/.exec(L[r.a - 1]); if (!m || !/^\s*print\(/.test(L[r.a - 1]) || /\bf["']/.test(m[2])) return; const a = pieces(m[2]); if (a.some(x => /^(?:sep|end|file)\s*=/.test(x))) return; const one = (a.length > 1 ? a : m[2].split(/\s*\+\s*/)).map(x => { const t = /^(["'])(.*)\1$/.exec(x), s = /^str\((.*)\)$/.exec(x); return t ? t[2].replace(/[{}]/g, '$&$&') : `{${(s ? s[1] : x).replace(/"/g, "'")}}`; }).join(a.length > 1 ? ' ' : ''); if (!/\{/.test(one) || !/[^{}\s]\s*\{|\}\s*[^{}\s]/.test(one.replace(/\{[^}]*\}/g, '{}'))) return; L[r.a - 1] = `${pad(L[r.a - 1])}print(f"${one}")`; n++; }); const code = L.join('\n');
    return n && sameAs(p, code) ? answer(`Here it is with ${n > 1 ? 'f-strings' : 'an f-string'}`, code, ['The `f` before the quotes lets you write names and calculations in curly brackets inside of the text.']) : '';
  };
  const oneLine = p => { const L = p.code.split('\n'); const r = p.rd.rows.find(x => x.deep && /^print\(.+\)$/.test(x.t) && !/\bend\s*=/.test(x.t)); if (!r) return ''; const code = [...L.slice(0, r.a - 1), L[r.a - 1].replace(/\)\s*$/, ', end=" ")'), ...L.slice(r.a)].join('\n'); const x = play(programOf(code)); return known(x) && !x.error ? answer('Here all of it stands in one line', code, ['`end=" "` puts a space behind each value instead of a new line.']) : ''; };
  const realCopy = p => { const m = p.rd.rows.map(r => ({ r, m: /^(\w+)\s*=\s*(\w+)$/.exec(r.t) })).find(x => x.m && p.rd.rows.some(y => y.a < x.r.a && target(y) === x.m[2] && /=\s*(?:\[|\{)/.test(y.t))); if (!m) return ''; const L = p.code.split('\n'); L[m.r.a - 1] = L[m.r.a - 1].replace(/=\s*(\w+)\s*$/, '= $1.copy()'); return answer(`With ${tick(`${m.m[1]} = ${m.m[2]}.copy()`)}`, L.join('\n'), [/\[\s*[[{]/.test(p.code) ? 'When lists stand inside of the list, `copy()` copies only the outer one. `copy.deepcopy(…)` copies everything.' : `Now ${tick(m.m[1])} and ${tick(m.m[2])} are two different lists.`]); };

  /* ---------- which wish is it? ---------- */
  const MORE = '(?:(?:please|can you|could you|how (?:do|can|would|could) (?:i|you|we)|i want to|now|then|also) )*(?:(?:re)?write|make|turn|change|convert|do|show(?: me)?|give me|put|use|solve|have)?\\s*(?:it|this|that|the (?:code|program|loop|function)|the same)?\\s*(?:with|using|as|in|into|to|by)?\\s*(?:an? |the |only )?';
  const RULES = [
    [/^(?:is|does) (?:it|this|that|the \w+) (?:a )?(?:recursive|recursion|call itself|use recursion)(?: function)?$/, p => { const f = p.rd.C.fns.find(n => new RegExp(`\\b${n}\\(`).test((insideOf(n, p) || { body: [] }).body.map(r => r.t).join('\n'))); if (!f) return 'No. No function of it calls itself.'; const r = insideOf(f, p).body.find(x => new RegExp(`\\b${f}\\(`).test(x.t)); const e = insideOf(f, p).body.find(x => /^if\b/.test(x.t)); return `Yes. ${tick(f)} calls itself in line ${r.a}: ${tick(r.t)}.${e ? ` ${tick(e.t.replace(/:$/, ''))} is the end: there it gives back a value without another call.` : ''}`; }],
    [new RegExp(`^${MORE}while[- ]?loop(?: instead.*)?$`), p => asWhile(p)],
    [new RegExp(`^${MORE}for[- ]?loop(?: instead.*)?$`), p => asFor(p)],
    [new RegExp(`^${MORE}(?:list|dict(?:ionary)?) comprehension(?: instead.*)?$`), p => shorter(p)],
    [/^(?:(?:please|can you|could you|how (?:do|can) i|is there a) )*(?:(?:re)?write |make |show me )?(?:it |this |the (?:code|program|function) )?(?:(?:much |even |a bit )?shorter|simpler|more compact|in one line of code|without (?:a|the) loop)(?: (?:way|version|please))?$|^(?:a )?shorter version$|^(?:simplify|shorten) (?:it|this|the \w+)$/, p => shorter(p)],
    [/\b(?:without|instead of|no|remove the) recursion\b|\b(?:iterative(?:ly)?|non[- ]recursive|with a loop)\b/, p => asLoop(p)],
    [/\bwith recursion\b|\brecursive(?:ly)?\b|\buse recursion\b/, (p, q) => (/^(?:is|what|why|when)\b/.test(q) ? '' : asRecursion(p))],
    [/\b(?:real|own|true|separate|independent|deep) copy\b|^(?:how (?:do|can) i )?(?:make a )?copy (?:it|the list|of the list)$/, p => realCopy(p)],
    [/^(?:.*\b)?(?:count|go|run|loop|print|numbers?|up)\b(?: .{0,20})?\b(?:to|until|till)\s+(-?\d+)$/, (p, q, m) => counting(p, Number(m[1]), false)],
    [/\b(?:run|loop|repeat|print|do|say)\b.*?\b(\d+) times$/, (p, q, m) => counting(p, Number(m[1]), true)],
    [/^(?:.*\b)?(?:sort|order|sorted|ordered)\b(?!.*\bfunction\b)/, (p, q) => { const by = (/\bby (?:the |their |its )?(\w+)/.exec(q) || [])[1] || (/\balphabet/.test(q) ? 'name' : ''); return sorted(p, by, /\b(?:descending|desc|reverse|highest first|largest first|biggest first|oldest first|z to a|downwards?)\b/.test(q)); }],
    [/^(?:.*\b)?(?:backwards?|in reverse(?: order)?|reversed|from the end|the other way round)$/, p => backwards(p)],
    [/\bonly\b.*\b(?:even|odd|greater|larger|bigger|higher|more than|over|above|less|smaller|lower|under|below|older|younger|fewer|starts?|starting|begins?|beginning|divisible)\b|^(?:skip|leave out) the (?:odd|even)\b/, (p, q) => only(p, /^(?:skip|leave out)/.test(q) ? (/odd/.test(q) ? 'even' : 'odd') : q)],
    [/^(?:.*\b)?(?:print|show|write|put) (?:it|them|all|everything|the \w+)(?: all)? (?:in|on) (?:one|a single|the same) line$|\bside by side$|\bnext to each other$/, p => oneLine(p)],
    [/\bf[- ]?strings?\b/, (p, q) => (/^(?:what|why)\b/.test(q) ? '' : fString(p))],
    [/(?<!\b(?:each|every|first|last|next|one|this|a) )\bround(?:ed)?\b|\b(\d+|one|two|three) (?:decimals?|decimal places?|digits (?:after|behind) the (?:point|comma))\b/, (p, q) => { const n = (/\b(\d+|one|two|three)\b(?= (?:decimals?|decimal|digits))/.exec(q) || /\bto (\d+)\b/.exec(q) || [])[1]; return /^(?:what|why)\b/.test(q) ? '' : rounded(p, n === undefined ? 2 : Number(n in NUMBERWORDS ? NUMBERWORDS[n] : n)); }],
    [/^(?:(?:please|can you|could you|now|and|i (?:also )?want|how (?:do|can) i) )*(?:also |add |print |show |calculate |give me )+.*\b(?:sum|total|average|mean|max(?:imum)?|min(?:imum)?|largest|biggest|smallest|highest|lowest|length|number of|how many|sorted)\b(?:.*\b(?:too|as well|also))?/, (p, q) => also(p, q)],
  ];
  const small = (q0, p) => {
    if (p.lang !== 'python' || !p.rd || p.code.split('\n').length > 60) return ''; const q = String(q0).toLowerCase().replace(/[`"]/g, '').replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(); if (cut(q, 200) !== q) return ''; const hit = RULES.find(([re]) => re.test(q)); if (!hit) return ''; const r = play(p); if (!known(r)) return '';
    for (const [re, fn] of RULES) { const m = re.exec(q); const t = m && fn(p, q, m); if (t) return t; } return '';
  };
  const change = F.programChange; F.programChange = (q0, p) => small(q0, p) || change(q0, p);
  F.programSmall = { small, fold, sameAs };
})();
