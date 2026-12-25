/* One more check in a function of a program in the chat: "Raise a ValueError when the price is negative", "Return 0 when the list is empty",
   "Throw an error if name is missing", for Python and JavaScript. A Python version runs in the small Python first, with a call that shows the
   check. Loads after fakellm-code-small.js. */
'use strict';
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut;
  const { fence, esc, insideOf, paramsOf } = X;
  const tick = s => `\`${s}\``;

  const ASK = /^(?:(?:please|can you|could you|now|and|also|then|it should|it must|the (?:function|program|code) (?:should|must)|i want (?:it|you|the function) to|let (?:it|the function)|make (?:it|the function)) )*(raise|throw|give back|give|return)s?(?: back)? (?:me )?(.{0,60}?),? ?\b(?:when|if|in case|whenever|for|unless)\b (.+?)$/i;
  const NUM = '(-?\\d+(?:\\.\\d+)?|zero|one|ten|a hundred)', number = s => ({ zero: '0', one: '1', ten: '10', 'a hundred': '100' }[s.toLowerCase()] || s);
  // what is said about a value: [words, (js, name, m) => condition, what must be true, a value that breaks the rule]
  const STATES = [
    [/^(?:negative or zero|zero or negative|not positive|0 or (?:less|negative)|zero or less)$/, () => ['<= 0'], () => 'must be greater than 0', () => '0'],
    [new RegExp(`^(?:negative|below (?:zero|0)|less than (?:zero|0)|smaller than (?:zero|0)|under (?:zero|0))$`), () => ['< 0'], () => 'must not be negative', () => '-1'],
    [/^(?:zero|0|equal to (?:zero|0))$/, js => [js ? '=== 0' : '== 0'], () => 'must not be zero', () => '0'],
    [/^(?:an )?empty(?: (?:list|text|string|array|dictionary|dict|value|name))?$/, (js, k) => (js ? (k === 'list' ? ['.length === 0'] : ['!', '']) : ['not ', '']), () => 'must not be empty', (js, k) => (k === 'str' ? "''" : k === 'dict' ? '{}' : '[]')],
    [/^(?:none|null|undefined|missing|nothing|not (?:given|set|there|defined|filled))$/, js => [js ? '=== undefined' : 'is None'], () => 'is missing', js => (js ? 'undefined' : 'None')],
    [/^(?:not a (?:number|numeric value)|no number|a (?:text|string)|not numeric)$/, js => (js ? ['typeof ', " !== 'number'"] : ['not isinstance(', ', (int, float))']), () => 'must be a number', () => "'abc'"],
    [/^(?:not a (?:text|string)|no (?:text|string)|a number)$/, js => (js ? ['typeof ', " !== 'string'"] : ['not isinstance(', ', str)']), () => 'must be a text', () => '5'],
    [/^(?:not a list|no list|not an array)$/, js => (js ? ['!Array.isArray(', ')'] : ['not isinstance(', ', list)']), () => 'must be a list', () => '5'],
    [new RegExp(`^(?:greater|larger|bigger|higher|more) than ${NUM}$|^(?:over|above) ${NUM}$`), (js, k, m) => [`> ${number(m[1] || m[2])}`], m => `must not be greater than ${number(m[1] || m[2])}`, (js, k, m) => String(Number(number(m[1] || m[2])) + 1)],
    [new RegExp(`^(?:less|smaller|lower) than ${NUM}$|^(?:under|below) ${NUM}$`), (js, k, m) => [`< ${number(m[1] || m[2])}`], m => `must be at least ${number(m[1] || m[2])}`, (js, k, m) => String(Number(number(m[1] || m[2])) - 1)],
    [new RegExp(`^(?:longer than|more than) ${NUM} (?:characters|letters|entries|items)$`), (js, k, m) => (js ? [`.length > ${number(m[1])}`] : ['len(', `) > ${number(m[1])}`]), m => `must not be longer than ${number(m[1])}`, (js, k, m) => (k === 'list' ? (js ? `Array(${Number(number(m[1])) + 1}).fill(1)` : `[1] * ${Number(number(m[1])) + 1}`) : js ? `'a'.repeat(${Number(number(m[1])) + 1})` : `'a' * ${Number(number(m[1])) + 1}`)],
  ];
  // "the price is negative", "there are no orders", "an empty list", "a negative price"
  const clause = s => {
    const t = s.trim().replace(/[.?!]+$/, ''); let m = /^(?:there (?:is|are) no|we have no|it (?:has|gets) no) (?:the )?(\w+)$/i.exec(t); if (m) return { who: m[1], is: 'empty' };
    m = /^(?:the |an? |its |one of the )?(?:value (?:of|for) (?:the )?)?(`?\w+`?)(?: (?:parameter|argument|value|variable|field))? (?:is|are|was|were|has|gets) (?:an? (?=number|text|string|list)|only |the )?(.+)$/i.exec(t); if (m) return { who: m[1].replace(/`/g, ''), is: (/\bis (?:an? )(number|text|string)$/i.exec(t) ? `a ${/(number|text|string)$/i.exec(t)[1]}` : m[2]).toLowerCase() };
    m = /^(?:an? |the )?(negative|empty|missing) (\w+)$/i.exec(t); if (m) return { who: m[2], is: m[1].toLowerCase() }; m = new RegExp(`^(?:an? )?(\\w+) ((?:greater|larger|bigger|higher|less|smaller|lower) than ${NUM}|(?:over|above|under|below) ${NUM})$`, 'i').exec(t); return m ? { who: m[1], is: m[2].toLowerCase() } : null;
  };
  const LISTY = /^(?:lists?|arrays?|entries|items|values|rows|data|input)$/i, ANY = /^(?:it|this|that|value|input|number|argument|parameter|text|string|name)$/i;
  // the parameter that is meant, with the function to which it belongs
  const find = (who, p, is) => {
    const all = p.rd.C.fns.flatMap(f => paramsOf(f, p).map(x => ({ f, x }))); const w = who.toLowerCase(), flat = s => s.toLowerCase().replace(/_/g, ''); const hit = all.find(y => y.x.n.toLowerCase() === w) || all.find(y => flat(y.x.n).replace(/s$/, '') === flat(w).replace(/s$/, '')) || all.find(y => flat(y.x.n).includes(flat(w)) || flat(w).includes(flat(y.x.n)) && y.x.n.length > 2); if (hit) return hit;
    const body = y => insideOf(y.f, p).body.map(r => r.t).join('\n'); if (LISTY.test(who) || is === 'empty') { const l = all.filter(y => new RegExp(`\\b(?:in|of) ${esc(y.x.n)}\\b|\\b(?:len|sum|max|min|sorted)\\(${esc(y.x.n)}\\b|\\b${esc(y.x.n)}(?:\\.(?:map|filter|reduce|forEach|length|join)\\b|\\[)`).test(body(y))); if (l.length === 1) return l[0]; }
    return ANY.test(who) && all.length === 1 ? all[0] : null;
  };
  const VALUE = (t, js) => { const s = t.trim().replace(/^(?:the |a |an )?(?:value|number|text|result) /i, '').replace(/^(?:just |only |simply )/i, ''); if (/^-?\d+(?:\.\d+)?$/.test(s) || /^(["'])[^"']*\1$/.test(s)) return s; const m = { none: js ? 'null' : 'None', null: js ? 'null' : 'None', nothing: js ? 'null' : 'None', zero: '0', false: js ? 'false' : 'False', true: js ? 'true' : 'True', 'an empty list': '[]', '[]': '[]', 'an empty text': js ? "''" : '""', 'an empty string': js ? "''" : '""', 'an empty dictionary': '{}', undefined: 'undefined' }; return m[t.trim().toLowerCase()] || m[s.toLowerCase()] || ''; };
  const KNOWN = { value: 'ValueError', type: 'TypeError', key: 'KeyError', index: 'IndexError', runtime: 'RuntimeError', range: 'RangeError' };
  // { cls } for "a ValueError", "a value error", "an own OrderError", "an error"; null when no error is meant
  const errorIn = t => { let m = /^(?:an? |the )?(?:own |new )?(?:exception |error )?`?([A-Z]\w*(?:Error|Exception))`?(?: (?:error|exception|message))?$/.exec(t); if (m) return { cls: m[1] }; m = /^(?:an? |the )?(value|type|key|index|runtime|range)[- ]?error$/i.exec(t); if (m) return { cls: KNOWN[m[1].toLowerCase()] }; return /^(?:an? |the )?(?:clear |good |own )?(?:error|exception)(?: message)?$/i.test(t) ? { cls: '' } : null; };

  const guard = (q0, p) => {
    if (!/^(?:python|javascript)$/.test(p.lang) || !p.rd || !p.rd.C.fns.length) return ''; const q = String(q0).replace(/\s+/g, ' ').trim().replace(/[.?!]+$/, ''); const m = ASK.exec(q); if (!m || q.length > 160 || /^(?:what|when|why|how)\b/i.test(q)) return ''; const js = p.lang === 'javascript';
    const c = clause(m[3]); if (!c) return ''; const err = errorIn(m[2].trim()), back = /^(?:return|give)/i.test(m[1]) && !err ? VALUE(m[2], js) : ''; if (!err && !back) return ''; const st = STATES.map(s => [s, s[0].exec(c.is)]).find(x => x[1]); if (!st) return ''; const at = find(c.who, p, c.is); if (!at) return '';
    const n = at.x.n, inside = insideOf(at.f, p); if (!inside || !inside.body.length) return ''; const L = p.code.split('\n'), text = inside.body.map(r => r.t).join('\n'); const kind = new RegExp(`\\b(?:in|of) ${esc(n)}\\b|\\b(?:len|sum|max|min|sorted|statistics\\.\\w+)\\(${esc(n)}\\b|\\b${esc(n)}\\.(?:map|filter|reduce|forEach|append|push|join)\\b`).test(text) ? 'list' : new RegExp(`\\b${esc(n)}\\.(?:lower|upper|split|strip|replace|toLowerCase|toUpperCase|trim|startswith|title)\\b`).test(text) || /^(?:text|name|word|prompt|question|city|message|title|email|query)$/i.test(n) || /str/.test(at.x.type) ? 'str' : new RegExp(`\\b${esc(n)}\\.(?:items|keys|values|get)\\b`).test(text) ? 'dict' : '';
    const [s, hit] = st; const part = s[1](js, kind, hit); const test = v => (part.length === 1 ? (/^\./.test(part[0]) ? `${v}${part[0]}` : `${v} ${part[0]}`) : `${part[0]}${v}${part[1]}`); const must = s[2](hit);
    // "when a value is negative" for a list: one of its entries
    const each = kind === 'list' && !/^(?:empty|not a list|no list|not an array|an empty list)$/.test(c.is) && !/\blonger\b|\bentries\b|\bitems\b/.test(c.is) && !(new RegExp(`^${esc(n)}$`, 'i').test(c.who) && /^(?:none|null|undefined|missing|not (?:given|set|there))$/.test(c.is)); const v = each ? (js ? (new RegExp(`\\b${esc(n)}\\.\\w+\\(\\(?(\\w+)\\)? =>`).exec(text) || [, 'x'])[1] : (new RegExp(`\\bfor (\\w+) in ${esc(n)}\\b`).exec(text) || [, 'x'])[1]) : n; const cond = each ? (js ? `${n}.some((${v}) => ${test(v)})` : `any(${test(v)} for ${v} in ${n})`) : test(n);
    const cls = err && err.cls ? err.cls : js ? 'Error' : 'ValueError'; const known = js ? /^(?:Error|TypeError|RangeError)$/ : /^(?:ValueError|TypeError|KeyError|IndexError|RuntimeError|LookupError|Exception|AssertionError|NotImplementedError)$/; const own = !known.test(cls) && !new RegExp(`\\bclass ${cls}\\b`).test(p.code) ? (js ? `class ${cls} extends Error {}\n\n` : `class ${cls}(Exception):\n    """The input does not fit."""\n\n\n`) : '';
    const act = back ? `return ${back}${js ? ';' : ''}` : js ? `throw new ${cls}('${n} ${must}');` : `raise ${cls}("${n} ${must}")`; if (new RegExp(`${esc(cond)}`).test(text)) return `The function checks this already: ${tick((inside.body.find(r => r.t.includes(cond)) || inside.body[0]).t)}.`;
    // behind the head of the function and its docstring
    let i = inside.head.b; const step = (/^\s*/.exec(L[inside.body[0].a - 1]) || [''])[0]; if (/^\s*(?:"""|''')/.test(L[i] || '')) { const sign = L[i].trim().slice(0, 3); if (L[i].trim().length > 3 && L[i].trim().endsWith(sign)) i++; else { i++; while (i < L.length && !L[i].includes(sign)) i++; i++; } }
    if (!step) return ''; const unit = js && !/^\s{4}/.test(step) ? '  ' : '    '; const put = js ? [`${step}if (${cond}) ${act}`] : [`${step}if ${cond}:`, `${step}${unit}${act}`]; const code = `${own}${[...L.slice(0, i), ...put, ...L.slice(i)].join('\n')}`;
    const ps = paramsOf(at.f, p), one = s[3](js, each ? '' : kind, hit), wrong = each ? `[${one}]` : one; let show = '';
    if (!js) { const base = O.argsFor(at.f, p); const args = base ? base.args.slice() : ps.map(() => '1'); const k = ps.filter(x => !x.value).findIndex(x => x.n === n); if (k >= 0) args[k] = wrong; const call = k >= 0 ? `${at.f}(${args.join(', ')})` : `${at.f}(${args.concat(`${n}=${wrong}`).join(', ')})`; const r = O.run(code, { calls: [call], inputs: ['5', '5'] }), x = O.known(r) && r.calls && r.calls[0]; if (O.known(r) && !x && r.error) return ''; if (x && x.error) show = `${tick(call)} now stops with ${tick(x.error)}.`; else if (x) show = `${tick(call)} now returns ${tick(x.value)}.`; }
    else show = `${tick(`${at.f}(${ps.map(x => (x.n === n ? wrong : '…')).join(', ')})`)} now ${back ? `returns ${tick(back)}` : `stops with ${tick(`${cls}: ${n} ${must}`)}`}.`;
    const more = back ? 'The check stands at the top, so nothing is calculated with such a value.' : js ? `Who calls it can catch the error:\n\n${fence('js', `try {\n  ${at.f}(…);\n} catch (err) {\n  console.log(err.message);\n}`)}` : `Who calls it can catch the error:\n\n${fence('python', `try:\n    ${at.f}(…)\nexcept ${cls} as err:\n    print(err)`)}`;
    return `Here is the function with the check:\n\n${fence(p.tag || (js ? 'js' : 'python'), code)}\n\n${[show, more].filter(Boolean).join(' ')}`;
  };

  // "It prints an error when I call it with a text": the same as "What happens when I call it with a text?"
  const SAYS = /^(?:(?:and|but|now|ok|so)[, ]+)*(?:it|this|the (?:function|program|code)|`?\w+(?:\(\))?`?) (?:also |still |always )?(?:prints?|gives?|throws?|shows?|returns?|raises?|fails?|crashes|stops?|breaks?|(?:does not|doesn['’]?t|do not) work)(?: me| back)?(?: with)?(?: an?| the)? ?(?:errors?|exceptions?|wrong (?:result|value|answer)|nothing)?,? (?:when|if|for|with) (.+?)[.?!]*(?: why| what is wrong)?[.?!]*$/i;
  const change = F.programChange; F.programChange = (q0, p) => { const g = guard(q0, p); if (g) return g; const m = p.lang === 'python' && p.rd ? SAYS.exec(String(q0).trim()) : null; if (m) { const t = O.whatIf(`What happens if ${m[1]}?`, p); if (t) return t; } return change(q0, p); };
  F.programGuard = guard; F.programSays = SAYS;
})();
