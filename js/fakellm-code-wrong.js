/* Practice model: "What is wrong with this code?", "Why does it not work?", "Fix it" for a program that a person pastes.
   This file knows typical mistakes in JavaScript, CAP handlers and UI5 controllers, each with its line, the reason and the corrected program.
   The mistakes in Python programs stand in fakellm-code-wrong-py.js. */
(() => {
  const F = FakeLLM, X = F.programKit, { tick, close, pieces, and } = F.codeKit;
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lineOf = (code, i) => code.slice(0, i).split('\n').length;
  const put = (code, from, to, t) => code.slice(0, from) + t + code.slice(to);
  // several changes of one program, from the last to the first, so that the positions stay right
  const changed = (code, l) => l.slice().sort((a, b) => b[0] - a[0]).reduce((x, [from, to, t]) => put(x, from, to, t), code);
  const uniq = l => [...new Set(l)];
  const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- the structure of a JavaScript program ---------- */
  // the texts of a JavaScript program, and the program with spaces instead of comments and letters of texts: every position stays where it was.
  // Values inside of a template text stay readable
  const scan = code => {
    const out = code.split(''), n = code.length, texts = [], deep = []; const gone = (a, b) => { for (let i = a; i < b && i < n; i++) if (out[i] !== '\n') out[i] = ' '; };
    const template = i => { while (i < n) { if (code[i] === '`') return i + 1; if (code[i] === '$' && code[i + 1] === '{') { deep.push(0); return i + 2; } const w = code[i] === '\\' ? 2 : 1; gone(i, i + w); i += w; } return n; };
    let i = 0, before = '';
    while (i < n) {
      const c = code[i], d = code[i + 1]; let j = i + 1;
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && (d === '/' || d === '*')) { const e = code.indexOf(d === '/' ? '\n' : '*/', i + 2); j = e < 0 ? n : e + (d === '/' ? 0 : 2); gone(i, j); i = j; continue; }
      if (c === '"' || c === "'") { while (j < n && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' ? 2 : 1; gone(i + 1, j); if (!deep.length) texts.push([i, Math.min(j + 1, n)]); i = j + 1; before = c; continue; }
      if (c === '`') { i = template(j); before = c; continue; }
      if (c === '/' && (!before || /[(,=:[!&|?{};+\-*%~^<>]/.test(before) || /\b(?:return|typeof|case|in|of|delete|void)$/.test(before))) {
        let set = false; while (j < n && code[j] !== '\n' && (set || code[j] !== '/')) { if (code[j] === '\\') j++; else if (code[j] === '[') set = true; else if (code[j] === ']') set = false; j++; } if (code[j] === '/') { gone(i + 1, j); i = j + 1; before = '/x'; continue; } j = i + 1; }
      if (deep.length && c === '{') deep[deep.length - 1]++; if (deep.length && c === '}') { if (!deep[deep.length - 1]) { deep.pop(); i = template(j); before = '`'; continue; } deep[deep.length - 1]--; }
      if (/[\w$]/.test(c)) { while (j < n && /[\w$]/.test(code[j])) j++; before = code.slice(i, j); } else before = c; i = j;
    }
    return { bare: out.join(''), texts };
  };
  const veil = (code, js) => {
    if (js) return scan(code).bare; const gone = t => t.replace(/[^\n]/g, ' ');
    return code.replace(/[rRbBuUfF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|#[^\n]*/g, t => {
      if (t[0] === '#') return gone(t); const q = /^([a-zA-Z]*)("""|'''|["'])/.exec(t), inner = t.slice(q[0].length, -q[2].length); return q[0] + (/f/i.test(q[1]) ? inner.replace(/\{[^{}"'\n]*\}|[^\n]/g, x => (x.length > 1 ? x : ' ')) : gone(inner)) + q[2];
    });
  };
  // the bracket that opens what is closed at i
  const back = (s, i) => { let d = 0; for (let j = i; j >= 0; j--) { if (/[)\]}]/.test(s[j])) d++; else if (/[([{]/.test(s[j]) && !--d) return j; } return -1; };
  // the end of an expression that begins at i
  const endOf = (s, i) => { let j = i; for (; j < s.length; j++) { if (/[([{]/.test(s[j])) { const e = close(s, j); if (e < 0) return s.length; j = e; } else if (/[)\]},;]/.test(s[j]) || (s[j] === '\n' && !/^\s*[.?:+\-*/&|]/.test(s.slice(j)))) break; } return j; };
  const nameBefore = (s, i) => (/(?:(?:const|let|var)\s+(\w+)\s*(?::[^=\n]+)?=|(\w+)\s*:|(\w+)\s*=)\s*(?:async\s+)?$/.exec(s.slice(0, i)) || []).slice(1).find(Boolean) || '';
  // all functions: where the head begins, where the body stands, async or not
  const functionsOf = bare => {
    const out = [];
    const add = (at, open, end, name, kind) => { if (end < 0) return; const a = /\basync\s+$/.exec(bare.slice(0, at)); out.push({ at, async: Boolean(a), open, end, name, kind }); };
    for (const m of bare.matchAll(/\bfunction\b\s*\*?\s*(\w*)\s*\(/g)) { const j = close(bare, m.index + m[0].length - 1), o = j < 0 ? -1 : bare.indexOf('{', j); if (o > 0) add(m.index, o, close(bare, o), m[1] || nameBefore(bare, m.index), 'function'); }
    for (const m of bare.matchAll(/=>/g)) {
      const head = bare.slice(0, m.index).replace(/\s+$/, ''); const typed = /\)\s*:\s*[\w<>[\]|., ]+$/.exec(head); let i = (typed ? typed.index : head.length - 1);
      if (bare[i] === ')') i = back(bare, i); else while (/[\w$]/.test(bare[i - 1] || '')) i--;
      if (i < 0) continue; let o = m.index + 2; while (/\s/.test(bare[o] || '')) o++;
      if (bare[o] === '{') add(i, o, close(bare, o), nameBefore(bare, i), 'arrow'); else add(i, o - 1, endOf(bare, o), nameBefore(bare, i), 'short');
    }
    for (const m of bare.matchAll(/^([ \t]*(?:(?:static|public|private|protected|override|get|set)\s+)*)(async\s+)?(?:\*\s*)?(#?[\w$]+|\[[^\]\n]+\])\s*\(/gm)) {
      if (/^(?:if|for|while|switch|catch|function|return|with|await|typeof|super|new|throw|else|case|of|in)$/.test(m[3])) continue; const j = close(bare, m.index + m[0].length - 1), h = j > 0 && /^\s*(?::\s*[^{};=\n]+)?\{/.exec(bare.slice(j + 1)); if (!h) continue; const o = j + h[0].length; add(m.index + m[1].length + (m[2] || '').length, o, close(bare, o), m[3], 'method');
    }
    return out.sort((a, b) => a.at - b.at);
  };
  const inner = (fns, i) => fns.filter(f => f.open < i && i < f.end).pop();
  const AWAIT = /(?<![\w.$])await\b(?=\s*[\w$([{`'"!])/g;
  // every function that waits with `await` must be async
  const asAsync = code => {
    for (let n = 0; n < 8; n++) { const bare = veil(code, true), fns = functionsOf(bare); const f = [...bare.matchAll(AWAIT)].map(m => inner(fns, m.index)).find(x => x && !x.async); if (!f) break; code = put(code, f.at, f.at, 'async '); }
    return code;
  };
  // a file with `require` knows no `await` outside of functions: the rest of the program moves into a function
  const inMain = code => {
    const bare = veil(code, true); if (!/\brequire\(/.test(bare) || /^import\b/m.test(bare)) return code;
    const fns = functionsOf(bare), m = [...bare.matchAll(AWAIT)].find(x => !inner(fns, x.index)); if (!m) return code;
    const l = code.split('\n'); let from = lineOf(code, m.index) - 1; while (from > 0 && /^[\s})\].]/.test(l[from])) from--;
    return `${l.slice(0, from).join('\n').replace(/\s+$/, '')}\n\nasync function main() {\n${l.slice(from).join('\n').replace(/\s+$/, '').split('\n').map(x => (x ? `  ${x}` : x)).join('\n')}\n}\n\nmain();`.replace(/^\s+/, '');
  };
  const waits = code => inMain(asAsync(code));
  // where the program uses a variable next: "user.name"
  const nextUse = (code, v, from) => { const m = new RegExp(`(?<![\\w.])${esc(v)}(?:\\.\\w+(?:\\.\\w+)?|\\[[^\\]\\n]+\\])(?!\\()`).exec(code.slice(from)); return m ? m[0] : ''; };
  const declared = (code, v) => (new RegExp(`(?:const|let|var)\\s+${esc(v)}\\s*(?::[^=\\n]+)?=\\s*([\\s\\S]{0,400})`).exec(code) || [])[1] || '';
  const isList = (code, v) => /^\[/.test(declared(code, v)) || new RegExp(`(?<![\\w.])${esc(v)}\\.(?:length|push|map|filter|forEach|join)\\b`).test(code);

  /* ---------- typical mistakes in JavaScript: (code, bare) => { i: position, t: what is wrong, code: corrected, more: a hint } ---------- */
  const JS = [
    // a comma, a bracket … is the business of the older table in fakellm-code.js
    (code, bare) => {
      const fns = functionsOf(bare); const m = [...bare.matchAll(AWAIT)].find(x => { const f = inner(fns, x.index); return f && !f.async; }); if (!m) return null; const f = inner(fns, m.index);
      return { i: f.at, t: `\`await\` works only inside of an \`async\` function, and ${f.name ? tick(f.name) : 'the function'} in line ${lineOf(code, f.at)} is not one. So the program does not even start: "SyntaxError: await is only valid in async functions".`, code: waits(code) };
    },
    (code, bare) => { const x = inMain(code); if (x === code) return null; const fns = functionsOf(bare), m = [...bare.matchAll(AWAIT)].find(y => !inner(fns, y.index)); return { i: m.index, t: `\`await\` stands outside of a function (line ${lineOf(code, m.index)}). A file that loads its packages with \`require\` does not allow that: "SyntaxError: await is only valid in async functions and the top level bodies of modules".`, code: waits(code), more: 'With `import` instead of `require` (and `"type": "module"` in package.json) `await` may stand outside of functions, too.' }; },
    (code, bare) => {
      const m = /([\w.$]+)\.forEach\(\s*async\s+(?:function\s*\w*\s*)?\(?([\w\s,]+?)\)?\s*(?:=>\s*)?\{/.exec(bare); if (!m) return null; const o = m.index + m[1].length + 8, open = m.index + m[0].length - 1, end = close(bare, open), z = close(bare, o); if (end < 0 || z < 0) return null;
      const [v, i] = m[2].split(',').map(x => x.trim()); const body = code.slice(open + 1, end), one = /^\s*await ([\w.$]+\([^()]*\));?\s*$/.exec(body);
      const after = z + (bare[z + 1] === ';' ? 2 : 1); return { i: m.index, t: `\`forEach\` does not wait (line ${lineOf(code, m.index)}). It starts all calls and goes on at once, so what stands below runs before the work is done, and an error inside gets lost. A \`for … of\` loop waits in each round.`,
        code: waits(put(code, m.index, after, `for (const ${i ? `[${i}, ${v}] of ${m[1]}.entries()` : `${v} of ${m[1]}`}) {${body}}`)), more: one ? `When the order does not matter, \`await Promise.all(${m[1]}.map((${v}) => ${one[1]}))\` is quicker: all calls run at the same time.` : '' };
    },
    // an arrow function with curly brackets and without `return`
    (code, bare) => {
      for (const m of bare.matchAll(/\.(map|filter|find|findIndex|some|every|reduce|sort|flatMap)\(\s*(\((?:[^()]|\([^()]*\))*\)|\w+)\s*=>\s*\{/g)) {
        const o = m.index + m[0].length - 1, e = close(bare, o); if (e < 0) continue; const b = bare.slice(o + 1, e), raw = code.slice(o + 1, e).trim(); if (/\breturn\b|\bthrow\b/.test(b) || !b.trim() || (/map/i.test(m[1]) && /(?:^|[\n;{}])\s*[\w.$[\]]+$/.test(bare.slice(0, m.index)))) continue; const at = `line ${lineOf(code, m.index)}`;
        const lost = { map: 'the new list is full of `undefined`', flatMap: 'the new list is full of `undefined`', filter: '`filter` keeps nothing', find: '`find` never finds anything', findIndex: '`findIndex` always gives -1', some: '`some` is always false', every: '`every` is always false', reduce: 'the result is `undefined`', sort: 'the order stays as it was' }[m[1]];
        if (/^\s*[\w'"]+\s*:/.test(raw) && !/;/.test(b)) return { i: m.index, t: `After \`=>\` JavaScript takes \`{\` for the beginning of the function and not for an object (${at}). So nothing is returned, and ${lost}. Round brackets around the object make it clear.`, code: put(code, o, e + 1, `({ ${raw.replace(/\s*\n\s*/g, ' ').replace(/,\s*$/, '')} })`) };
        if (/^[^;{}]*;?\s*$/.test(b) && !/(?<![=!<>])=(?![=>])|\b(?:if|for|const|let|var)\b|\+\+|--/.test(b) && !/^\s*console\./.test(b)) return { i: m.index, t: `The arrow function has curly brackets, so it needs a \`return\` (${at}). Without it ${lost}. Without the brackets the value comes back by itself.`, code: put(code, o, e + 1, raw.replace(/;\s*$/, '')) };
      } return null;
    },
    // a function that calculates something and gives it to nobody
    (code, bare) => { const m = /\bfunction (\w+)\([^()]*\)\s*\{\s*((?:\w+(?:\.\w+)*|\d+(?:\.\d+)?)(?:\s*[-+*/%]\s*(?:\w+(?:\.\w+)*|\d+(?:\.\d+)?))+)\s*;?\s*\}/.exec(bare); return m && { i: m.index, t: `\`${m[1]}\` calculates the value and gives it to nobody (line ${lineOf(code, m.index + m[0].indexOf(m[2]))}): without \`return\` the function always gives \`undefined\`.`, code: put(code, m.index + m[0].indexOf(m[2]), m.index + m[0].indexOf(m[2]), 'return ') }; },
    (code, bare) => { const m = /\breturn[ \t]*\n\s*(?=[{[(])/.exec(bare); return m && { i: m.index, t: `JavaScript ends the line behind \`return\` by itself (line ${lineOf(code, m.index)}). So the function gives \`undefined\`, and what stands below is never reached. The bracket must stand in the same line.`, code: put(code, m.index, m.index + m[0].length, 'return ') }; },
    (code, bare) => {
      const m = /(?<![\w.])(\w+)\.sort\(\s*\)/.exec(bare); if (!m) return null; const d = declared(code, m[1]), list = /^\[\s*((?:-?\d+(?:\.\d+)?\s*,\s*)*-?\d+(?:\.\d+)?)\s*,?\s*\]/.exec(d); if (!list && !/\.map\(\s*\(?(\w+)\)?\s*=>\s*(?:Number\(|\1\.\w*(?:amount|price|age|count|total|quantity|stock|salary|days|hours|score|rating)\w*\))/i.test(d)) return null;
      const l = list ? list[1].split(',').map(Number) : null, now = l && l.slice().sort(); if (l && now.join() === l.slice().sort((a, b) => a - b).join()) return null;
      return { i: m.index, t: `\`sort()\` compares the entries as texts (line ${lineOf(code, m.index)}), and there "1000" comes before "9".${l ? ` The result is \`[${now.join(', ')}]\`.` : ''} A small function says that they are numbers.`, code: put(code, m.index + m[0].length - 1, m.index + m[0].length - 1, '(a, b) => a - b') };
    },
    (code, bare) => {
      const m = /\bfor\s*\(\s*(?:const|let|var)\s+(\w+)\s+(in)\s+(\w+)\s*\)/.exec(bare); if (!m || !isList(code, m[3]) || new RegExp(`(?<![\\w.])${esc(m[3])}\\[\\s*(?:\\+|Number\\()?${m[1]}\\b`).test(bare)) return null; const at = m.index + m[0].lastIndexOf(' in ') + 1; const d = /^\[([^[\]{}]*)\]/.exec(declared(code, m[3])), n = d ? pieces(d[1]).length : 0;
      const sum = new RegExp(`let (\\w+) = 0;?[\\s\\S]*?\\b\\1 \\+= ${m[1]}\\b`).exec(code); return { i: m.index, t: `\`for … in\` goes through the positions and not through the entries (line ${lineOf(code, m.index)}), and the positions are texts: "0", "1", "2".${sum && n ? ` So \`${sum[1]}\` ends as the text "0${[...Array(n).keys()].join('')}".` : ''} \`of\` gives the entries.`, code: put(code, at, at + 2, 'of') };
    },
    // an own async function without `await`
    (code, bare) => {
      const fns = functionsOf(bare); for (const f of fns.filter(x => x.async && x.name && x.kind !== 'method')) {
        const m = new RegExp(`(?:(?:const|let|var)\\s+(\\w+|\\{[^}]*\\}|\\[[^\\]]*\\])\\s*=\\s*|(?:console\\.log|res\\.json|res\\.send|JSON\\.stringify|if\\s*)\\(\\s*!?\\s*)(${esc(f.name)}\\()`).exec(bare); if (!m) continue; const i = m.index + m[0].length - m[2].length, z = close(bare, i + m[2].length - 1); if (/^\s*\.(?:then|catch)\(/.test(bare.slice(z + 1))) continue;
        const v = /^\w+$/.test(m[1] || '') ? m[1] : ''; if (v && new RegExp(`\\bawait\\s+(?:Promise\\.\\w+\\([^)]*)?${esc(v)}\\b|Promise\\.\\w+\\(\\[?[^)]*\\b${esc(v)}\\b|\\b${esc(v)}\\.then\\(`).test(bare)) continue; const use = v && nextUse(code, v, z);
        return { i, t: `\`${f.name}\` is an \`async\` function, so it gives a promise and not the value itself (line ${lineOf(code, i)}).${use ? ` Without \`await\` \`${use}\` is \`undefined\`.` : ' Without `await` the program goes on before the answer is there.'}`, code: waits(put(code, i, i, 'await ')) };
      } return null;
    },
    // calls of packages that give a promise
    (code, bare) => {
      const m = /(=\s*)((?!await\b|new\b)[\w.$]+\.(?:(?:chat\.completions|responses|messages|embeddings|models)\.create|chatCompletion|generateContent|generateContentStream|embed)\(|axios(?:\.(?:get|post|put|patch|delete))?\(|cds\.connect\.to\()/.exec(bare); if (!m) return null; const i = m.index + m[1].length, z = close(bare, i + m[2].length - 1); if (/^\s*\.(?:then|catch)\(/.test(bare.slice(z + 1)) || bare[m.index + 1] === '>') return null;
      const v = (/(?:const|let|var)\s+(\w+)\s*(?::[^=]+)?$/.exec(bare.slice(0, m.index)) || [])[1]; if (v && new RegExp(`\\bawait\\s+${v}\\b|\\b${v}\\.then\\(|Promise\\.\\w+\\(\\[?[^)]*\\b${v}\\b`).test(bare)) return null; const use = v && nextUse(code, v, z);
      return { i, t: `\`${m[2].slice(0, -1)}\` gives a promise (line ${lineOf(code, i)}).${use ? ` Without \`await\` the answer is not there yet, and \`${use.replace(/^(\w+\.\w+)\.\w+$/, '$1')}\` is \`undefined\`.` : ' Without `await` the answer is not there yet.'}`, code: waits(put(code, i, i, 'await ')) };
    },
    // filter, slice … give something new, and nobody keeps it
    (code, bare) => {
      const m = /^([ \t]*)(\w+)\.(filter|slice|concat|toSorted|toReversed|flat|toUpperCase|toLowerCase|trim|replace|replaceAll|padStart|padEnd|substring)(\()/m.exec(bare); if (!m || /[=(,?:&|+>]\s*$/.test(bare.slice(0, m.index))) return null; const z = close(bare, m.index + m[0].length - 1); if (z < 0 || !/^\s*;?[ \t]*(?:\n|$)/.test(bare.slice(z + 1))) return null;
      const text = /^(?:to(?:Upper|Lower)Case|trim|replace|replaceAll|padStart|padEnd|substring)$/.test(m[3]), at = m.index + m[1].length, call = code.slice(at, z + 1); let to; let name = m[2];
      if (text) to = put(code, at, z + 1, `${name} = ${call}`).replace(new RegExp(`\\bconst (?=${esc(name)}\\b)`), 'let '); else { const f = m[3] === 'filter' && /=>\s*!?\w+\.(\w+)\s*\)?$/.exec(call); name = f && f[1].length < 12 ? `${f[1]}${upper(m[2])}` : { filter: 'found', slice: 'part', concat: 'all', flat: 'flat' }[m[3]] || 'sorted'; to = `${code.slice(0, at)}const ${name} = ${call}${code.slice(z + 1).replace(new RegExp(`(?<![\\w.])${esc(m[2])}\\b`, 'g'), name)}`; }
      return { i: at, t: `\`${m[3]}\` does not change \`${m[2]}\` (line ${lineOf(code, at)}). It gives ${text ? 'a new text' : 'a new list'}, and nobody keeps it here.`, code: to };
    },
    (code, bare) => {
      const m = /([\w.$]+)\s*(===?|!==?)\s*(\[\s*\]|\{\s*\})/.exec(bare); if (!m) return null; const no = m[2][0] === '!', list = m[3][0] === '['; const len = list ? `${m[1]}.length` : `Object.keys(${m[1]}).length`;
      return { i: m.index, t: `\`${m[0]}\` is always ${no} (line ${lineOf(code, m.index)}). JavaScript asks whether both are the same object, and \`${m[3]}\` is always a new one. Ask for the ${list ? 'length' : 'number of fields'}.`, code: put(code, m.index, m.index + m[0].length, `${len} ${no ? '>' : '==='} 0`) };
    },
    (code, bare) => {
      const m = /\bfor\s*\(\s*(var)\s+(\w+)\s*=\s*0;\s*\2\s*<\s*([\w.]+);[^)]*\)\s*\{/.exec(bare); if (!m) return null; const o = m.index + m[0].length - 1, b = bare.slice(o, close(bare, o) + 1); const late = /\b(setTimeout|setInterval|addEventListener|then)\(\s*(?:['"][^'"]*['"],\s*)?(?:async\s+)?(?:function\b|\(|\w+\s*=>)/.exec(b); if (!late || !new RegExp(`\\b${m[2]}\\b`).test(b.slice(late.index))) return null; const i = m.index + m[0].indexOf('var');
      return { i, t: `\`var\` makes only one \`${m[2]}\` for the whole loop (line ${lineOf(code, i)}). When the inner function runs, the loop is over and \`${m[2]}\` is ${/^\d+$/.test(m[3]) ? m[3] : `as large as \`${m[3]}\``} in every round. \`let\` makes an own \`${m[2]}\` for each round.`, code: put(code, i, i + 3, 'let') };
    },
    (code, bare) => {
      const m = /JSON\.parse\(\s*((?:await\s+)?[\w.]+\.json\(\))\s*\)/.exec(bare); if (m) return { i: m.index, t: `\`.json()\` has made an object of the text already (line ${lineOf(code, m.index)}). \`JSON.parse\` wants a text, so it stops with a \`SyntaxError\`.`, code: waits(put(code, m.index, m.index + m[0].length, /^await/.test(m[1]) ? m[1] : `await ${m[1]}`)) };
      const x = /JSON\.parse\(\s*(\w+)\s*\)/.exec(bare); return x && /^await\s+[\w.]+\.json\(\)/.test(declared(code, x[1])) ? { i: x.index, t: `\`${x[1]}\` is an object already, because \`.json()\` has read the text (line ${lineOf(code, x.index)}). \`JSON.parse\` wants a text, so it stops with a \`SyntaxError\`.`, code: put(code, x.index, x.index + x[0].length, x[1]) } : null;
    },
    (code, bare) => {
      const m = /(?<![\w.'"])(\w+)\s*\+\s*(\w+)(?![\w.('"])/.exec(bare); if (!m) return null; const [a, b] = [m[1], m[2]].map(v => /^(?:document\.|[\w.]+\.)[^;\n]*\.value;?/.test(declared(code, v)) && !/name|text|street|city|title|mail|address|first|last/i.test(v)); if (!(a && b) && !(a && /^\d+$/.test(m[2]))) return null;
      const l = uniq([m[1], a && b ? m[2] : m[1]]).map(v => { const x = new RegExp(`((?:const|let|var)\\s+${esc(v)}\\s*=\\s*)([^;\\n]+)`).exec(code); return [x.index + x[1].length, x.index + x[0].length, `Number(${x[2]})`]; });
      return { i: m.index, t: `The value of an input field is always a text, and \`+\` joins texts (line ${lineOf(code, m.index)}): 2 and 3 give "23". Make numbers of them first.`, code: changed(code, l) };
    },
    (code, bare) => {
      const m = /^([ \t]*)?body:\s*(\w+)(?=\s*[,}\n])/m.exec(bare); if (!m || !/(?<![\w.])fetch\(/.test(bare) || /\bfetch\b[^\n;]*(?:\brequire\(|\bfrom\b)/.test(bare) || /^(?:JSON\.stringify|new (?:FormData|URLSearchParams|Blob)|['"`])/.test(declared(code, m[2]) || '') || /^(?:formData|form|params|text|json|payloadText|undefined|null)$/.test(m[2])) return null; const i = m.index + (m[1] || '').length, head = !/\bheaders\s*:/.test(bare);
      return { i, t: `\`fetch\` sends a text and not an object (line ${lineOf(code, i)}): the server gets "[object Object]". \`JSON.stringify\` makes the text${head ? ', and the header says that it is JSON' : ''}.`, code: put(code, i, m.index + m[0].length, `${head ? `headers: { 'Content-Type': 'application/json' },${/\n[ \t]*$/.test(bare.slice(0, i)) ? `\n${m[1] || ''}` : ' '}` : ''}body: JSON.stringify(${m[2]})`) };
    },
    (code, bare) => {
      const a = /(?:const|let|var)\s+(\w+)\s*=\s*express\(\)\s*;?/.exec(bare), u = /\breq\.body\b/.exec(bare); if (!a || !u || /express\.json\(|bodyParser|express\.urlencoded/.test(bare)) return null; const e = a.index + a[0].length;
      return { i: u.index, t: `\`req.body\` is \`undefined\` (line ${lineOf(code, u.index)}): Express reads the body of a request only when you tell it to. The line \`${a[1]}.use(express.json())\` must stand above the routes.`, code: put(code, e, e, `\n${a[1]}.use(express.json());`) };
    },
    (code, bare) => {
      const r = [...bare.matchAll(/\.(get|post|put|patch|delete)\(\s*(['"`])/g)].map(m => { const s = m.index + m[0].length, path = code.slice(s, code.indexOf(m[2], s)); const z = close(bare, m.index + m[0].indexOf('(')); return { path, from: s, to: z }; }).filter(x => /\/:\w+/.test(x.path) && x.to > 0);
      for (const x of r) { const have = [...x.path.matchAll(/:(\w+)/g)].map(m => m[1]), b = bare.slice(x.from, x.to); const m = /\breq\.params\.(\w+)/.exec(b); if (m && !have.includes(m[1])) { const i = x.from + m.index; return { i, t: `The address calls the value \`${have.join('`, `')}\`, but line ${lineOf(code, i)} reads \`req.params.${m[1]}\`. That is \`undefined\`.`, code: have.length === 1 ? put(code, x.from, x.to, code.slice(x.from, x.to).replace(new RegExp(`\\breq\\.params\\.${m[1]}\\b`, 'g'), `req.params.${have[0]}`)) : '' }; } } return null;
    },
    (code, bare) => {
      for (const m of bare.matchAll(/\b(\w+)\s*:\s*(null|undefined)\b/g)) { const v = (/(?:const|let|var)\s+(\w+)\s*=\s*\{[^{}]*$/.exec(bare.slice(0, m.index)) || [])[1]; const u = v && new RegExp(`(?<![\\w.])${esc(v)}\\.${m[1]}\\.(\\w+)`).exec(bare.slice(m.index)); if (!u || new RegExp(`(?<![\\w.])${esc(v)}(?:\\.${m[1]})?\\s*(?:=(?!=)|&&|\\?|!==?|===?)|\\(\\s*!?${esc(v)}\\.${m[1]}\\s*\\)`).test(bare.slice(m.index, m.index + u.index))) continue; const i = m.index + u.index;
        return { i, t: `\`${v}.${m[1]}\` is \`${m[2]}\` here, and \`${m[2]}\` has no fields (line ${lineOf(code, i)}): "TypeError: Cannot read properties of ${m[2]} (reading '${u[1]}')". With \`?.\` JavaScript stops there and gives \`undefined\` instead of an error.`, code: put(code, i, i + u[0].length, `${v}.${m[1]}?.${u[1]}`) }; } return null;
    },
    (code, bare) => { const m = /\bMath\.(max|min)\(\s*(\w+)\s*\)/.exec(bare); return m && isList(code, m[2]) ? { i: m.index, t: `\`Math.${m[1]}\` wants single numbers (line ${lineOf(code, m.index)}). With a list it gives \`NaN\`. Three dots unpack the list.`, code: put(code, m.index, m.index + m[0].length, `Math.${m[1]}(...${m[2]})`) } : null; },
    (code, bare) => { const m = /\.length\(\)/.exec(bare); return m && { i: m.index, t: `\`length\` is a value and no function (line ${lineOf(code, m.index)}), so it takes no brackets: "TypeError: … .length is not a function".`, code: code.replace(/\.length\(\)/g, '.length') }; },
    (code, bare) => { const m = /typeof\s+([\w.]+)\s*===?\s*(['"])array\2/.exec(code); void bare; return m && { i: m.index, t: `\`typeof\` says "object" for a list, never "array" (line ${lineOf(code, m.index)}). So the condition is never true.`, code: put(code, m.index, m.index + m[0].length, `Array.isArray(${m[1]})`) }; },
    (code, bare) => { const m = /localStorage\.setItem\(\s*[^,]+,\s*(\w+)\s*\)/.exec(bare); return m && /^[{[]/.test(declared(code, m[1])) ? { i: m.index, t: `\`localStorage\` keeps only texts (line ${lineOf(code, m.index)}). ${/^\{/.test(declared(code, m[1])) ? 'An object becomes "[object Object]"' : 'A list loses its structure'}, and the data is gone. \`JSON.stringify\` makes a text of it, and \`JSON.parse\` reads it again later.`, code: put(code, m.index + m[0].lastIndexOf(m[1]), m.index + m[0].lastIndexOf(m[1]) + m[1].length, `JSON.stringify(${m[1]})`) } : null; },
    (code, bare) => { const m = /(?<![\w.])(\w+)\.getMonth\(\)(?!\s*[+)\]]|\s*[<>=!]=?)/.exec(bare); return m && { i: m.index, t: `\`getMonth()\` counts from 0 (line ${lineOf(code, m.index)}): January is 0 and December is 11. For people add 1.`, code: put(code, m.index, m.index + m[0].length, `${/\+\s*$/.test(bare.slice(0, m.index)) || /^\s*\+/.test(bare.slice(m.index + m[0].length)) ? `(${m[0]} + 1)` : `${m[0]} + 1`}`) }; },
    // a loop that takes entries out of its own list
    (code, bare) => { const m = /\bfor\s*\(\s*let\s+(\w+)\s*=\s*0;\s*\1\s*<\s*(\w+)\.length;\s*\1\+\+\s*\)/.exec(bare); const s = m && new RegExp(`\\b${m[2]}\\.splice\\(\\s*${m[1]}\\s*,\\s*1\\s*\\)`).exec(bare.slice(m.index)); return s && !new RegExp(`${m[1]}--`).test(bare) ? { i: m.index + s.index, t: `The loop takes entries out of the list that it goes through (line ${lineOf(code, m.index + s.index)}). The entries behind move up by one, so the next one is skipped. Go through the list from the end to the beginning.`, code: put(code, m.index, m.index + m[0].length, `for (let ${m[1]} = ${m[2]}.length - 1; ${m[1]} >= 0; ${m[1]}--)`), more: `Shorter: \`${m[2]}.filter(…)\` gives a new list with the entries that stay.` } : null; },
    // the result of a call instead of a function: addEventListener('click', save()), setTimeout(show(), 1000), onClick={save()}
    (code, bare) => {
      const fns = functionsOf(bare); const FACTORY = /(?:^|\.)(?:bind|debounce|throttle|memoize|once|curry|partial|wrap\w*|create\w*|make\w*|build\w*|with\w*|use[A-Z]\w*|require|\w*[Hh]andlers?|\w*[Ll]isteners?|\w*[Cc]allbacks?)$/;
      for (const m of bare.matchAll(/\b(addEventListener|setTimeout|setInterval)\(|\b(on[A-Z]\w+)=\{/g)) {
        let i = m.index + m[0].length; if (m[1] === 'addEventListener') { i = endOf(bare, i); if (bare[i] !== ',') continue; i++; } while (/\s/.test(bare[i] || '')) i++; const e = endOf(bare, i), t = code.slice(i, e).trim(), c = /^(?!new\b|function\b|async\b|await\b)([\w$]+(?:\.[\w$]+)*)\(/.exec(t);
        if (c ? close(t, c[0].length - 1) !== t.length - 1 || FACTORY.test(c[1]) : !/^[\w$.]+\s*(?:\+\+|--)$|^(?:\+\+|--)[\w$.]+$|^[\w$.]+\s*[-+*/]?=(?![=>])/.test(t)) continue; const own = c && fns.find(f => f.name === c[1]); if (own && (/\breturn\s+(?:async\s*)?(?:function\b|\([^()]*\)\s*=>|\w+\s*=>)/.test(bare.slice(own.open, own.end)) || /^\s*(?:async\s*)?(?:\([^()]*\)|\w+)\s*=>/.test(bare.slice(own.open + 1, own.end)))) continue;
        const wait = m[1] && m[1] !== 'addEventListener', name = m[1] || m[2]; return { i, t: `\`${name}\` wants a function (line ${lineOf(code, i)}), but \`${t}\` runs at once, when JavaScript reads this line. ${wait ? `So nothing waits, and \`${name}\` gets only the result.` : m[2] ? 'So it runs while the page is drawn, and nothing happens at the click.' : 'So nothing happens at the click.'} \`() =>\` makes a function of it.`, code: put(code, i, i, '() => ') };
      } return null;
    },
    // 'Hello ${name}' in ordinary quotes
    (code, bare) => {
      const x = scan(code).texts.map(([a, e]) => ({ a, e, t: code.slice(a + 1, e - 1) })).find(y => { const v = /\$\{(\w+)[\w.]*\}/.exec(y.t); return v && new RegExp(`(?:const|let|var|function\\s+\\w+)\\b[^;\\n]*\\b${v[1]}\\b|[(,]\\s*${v[1]}\\s*[,):]|\\b${v[1]}\\s*=>`).test(bare); }); if (!x) return null;
      return { i: x.a, t: `Only a text in backticks fills in \`\${…}\` (line ${lineOf(code, x.a)}). In ordinary quotes it stays as it is: "${x.t}".`, code: put(code, x.a, x.e, `\`${x.t.replace(/`/g, '\\`')}\``) };
    },
    (code, bare) => { const m = /^([ \t]*)\}[ \t]*\n(\s*)(\w+)\s*(?::\s*(?:async\s+)?function\b|\([^()]*\)\s*\{)/m.exec(bare); if (!m || !/\.extend\([^{]*\{/.test(bare.slice(0, m.index)) || /\bclass\b/.test(bare) || /^(?:if|for|while|switch|catch)$/.test(m[3])) return null; const i = m.index + m[1].length + 1; return { i, t: `Between the functions of the controller a comma is missing, in front of \`${m[3]}\` (line ${lineOf(code, i)}). The file cannot be loaded: "SyntaxError: Unexpected identifier".`, code: put(code, i, i, ',') }; },
  ];

  /* ---------- typical mistakes in CAP handlers ---------- */
  // the handlers of a service: { phase, event, entity, fn }
  const handlersOf = (code, bare) => { const fns = functionsOf(bare); return [...bare.matchAll(/\b(this|srv|service|db)\.(before|on|after)\(/g)].map(m => { const o = m.index + m[0].length - 1, z = close(bare, o); const a = pieces(code.slice(o + 1, z)); const fn = fns.find(f => f.open > o && f.end < z + 1); return { i: m.index, srv: m[1], phase: m[2], event: (/['"](\w+)['"]/.exec(a[0]) || [])[1] || '', entity: a.length > 2 ? a[1].replace(/['"]/g, '') : '', fn }; }).filter(h => h.fn); };
  const CAP = [
    (code, bare) => {
      for (const m of bare.matchAll(/(?:(?:const|let|var)\s+(\w+|\{[^}]*\}|\[[^\]]*\])\s*=\s*)((?:SELECT|INSERT|UPDATE|DELETE|UPSERT)\b|(?:cds|srv|this|tx|db)\.run\()/g)) {
        const v = m[1], i = m.index + m[0].length - m[2].length, end = endOf(bare, i); if (/^\w+$/.test(v) && new RegExp(`\\bawait\\s+${v}\\b|\\brun\\(\\s*${v}\\b|\\b${v}\\.(?:where|columns|orderBy|limit|then)\\(|Promise\\.\\w+\\(\\[?[^)]*\\b${v}\\b`).test(bare.slice(end))) continue; const use = /^\w+$/.test(v) && nextUse(code, v, end);
        return { i, t: `\`${m[2].replace(/\($/, '')}\` only describes the query (line ${lineOf(code, i)}). It runs with \`await\`.${use ? ` Without it \`${v}\` is no data from the database, and \`${use}\` is \`undefined\`.` : ''}`, code: waits(put(code, i, i, 'await ')) };
      } return null;
    },
    (code, bare) => { const m = /^([ \t]*)((?:UPDATE|INSERT|DELETE|UPSERT)\b(?=\s*[.(]))/m.exec(bare); if (!m || /(?:await|return|=|\(|,|=>)\s*$/.test(bare.slice(0, m.index))) return null; const i = m.index + m[1].length; return { i, t: `Nobody runs the \`${m[2]}\` (line ${lineOf(code, i)}). Without \`await\` it is only the description of a statement, and nothing changes in the database.`, code: waits(put(code, i, i, 'await ')) }; },
    (code, bare) => {
      const m = /\bcds\.service\.impl\(\s*(async\s*)?\(\s*(\w*)\s*\)\s*=>\s*\{|module\.exports\s*=\s*(async\s*)?\(\s*(\w*)\s*\)\s*=>\s*\{/.exec(bare); if (!m) return null; const o = m.index + m[0].length - 1, e = close(bare, o), srv = m[2] || m[4]; const u = /\bthis\.(\w+)/.exec(bare.slice(o, e)); if (!u) return null; const a = m.index + m[0].search(/(?:async\s*)?\(\s*\w*\s*\)\s*=>/), head = /(async\s*)?(\(\s*\w*\s*\))\s*=>\s*\{$/.exec(m[0]);
      return { i: o + u.index, t: `An arrow function has no \`this\` of its own (line ${lineOf(code, a)}). So \`this\` is not the service, and \`this.${u[1]}\` is \`undefined\`. ${srv ? `Take \`${srv}\` instead, or an ordinary function.` : 'An ordinary function gets the service as `this`.'}`, code: srv ? put(code, o, e, code.slice(o, e).replace(/\bthis\.(?=on|before|after|entities|emit|run)/g, `${srv}.`)) : put(code, a, o + 1, `${head[1] ? 'async ' : ''}function ${head[2]} {`) };
    },
    (code, bare) => {
      for (const h of handlersOf(code, bare).filter(x => x.phase === 'on' && x.event !== 'error' && x.fn.kind !== 'short')) { const b = bare.slice(h.fn.open, h.fn.end); if (/\breturn\b|\bnext\(|\breq\.(?:reply|notify|info|reject|error)\(/.test(b) || !/\bSELECT\b/.test(b)) continue; const l = [...b.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*await\b/g)].pop(); if (!l) continue; const pad = (/\n([ \t]*)\S[^\n]*\s*$/.exec(b) || [0, '    '])[1], end = h.fn.open + b.replace(/\s+$/, '').length;
        return { i: h.i, t: `The handler for \`${h.event}\` gives nothing back (line ${lineOf(code, h.i)}), so the caller gets no data. An \`on\` handler answers the request itself: it needs a \`return\`.`, code: put(code, end, end, `\n${pad}return ${l[1]};`), more: h.event === 'READ' ? `Do you need \`on\` at all? It replaces the reading of CAP, so \`$filter\`, \`$top\` and the rest do nothing any more. To change some values, \`${h.srv}.after('READ', ${h.entity || 'Books'}, (rows) => { … })\` is enough.` : '' }; } return null;
    },
    // a handler that sends the request to its own service again
    (code, bare) => { for (const h of handlersOf(code, bare).filter(x => x.phase === 'on')) { const m = new RegExp(`\\b(?:${esc(h.srv)}|this|srv)\\.(run\\(\\s*req\\.query\\s*\\)|dispatch\\(\\s*req\\s*\\))`).exec(bare.slice(h.fn.open, h.fn.end)); if (!m) continue; const i = h.fn.open + m.index; return { i, t: `Line ${lineOf(code, i)} sends the request to the same service again, and there this handler answers it again. So it calls itself without an end. The database service \`cds.db\` runs the query without asking the handler.`, code: put(code, i, i + m[0].length, 'cds.db.run(req.query)'), more: 'Often shorter: `return next()` lets CAP do the reading. Then the handler needs `(req, next)`.' }; } return null; },
    (code, bare) => { for (const h of handlersOf(code, bare).filter(x => x.phase === 'before' && x.fn.kind !== 'short')) { const m = /\breturn\s+((['"`])[^'"`\n]*\2)/.exec(code.slice(h.fn.open, h.fn.end)); if (m) { const i = h.fn.open + m.index; return { i, t: `What a \`before\` handler returns is not used (line ${lineOf(code, i)}): the request goes on as if nothing had happened. \`req.reject\` stops it and sends the sentence to the caller.`, code: put(code, i, i + m[0].length, `return req.reject(400, ${m[1]})`) }; } } return null; },
    (code, bare) => {
      for (const h of handlersOf(code, bare).filter(x => x.phase === 'after')) { const b = code.slice(h.fn.open, h.fn.end), m = /\breturn\s+(\w+)\.(filter|map|slice|sort)\(/.exec(h.fn.kind === 'short' ? `return ${b.slice(1)}` : b); if (!m) continue; const w = /\.filter\(\s*\(?(\w+)\)?\s*=>\s*\1\.(\w+)\s*(===?|!==?|[<>]=?)\s*('[^']*'|\d+)\s*\)/.exec(b); const e = h.entity || 'Books';
        return { i: h.i, t: `What an \`after\` handler returns is not used (line ${lineOf(code, h.i)}): CAP sends the list that it has read. The handler can change the entries of the list, but not replace the list.`, code: '', more: w ? `To leave entries out, filter in the service definition, then the database does it: \`entity ${e} as projection on my.${e} where ${w[2]} ${w[3].replace(/^=+$/, '=').replace(/^!=+$/, '<>')} ${w[4]};\`` : 'Change the entries themselves: `for (const row of rows) row.title = …`. What has to be left out belongs into the service definition (`where`).' }; } return null;
    },
    (code, bare) => { const m = /^([ \t]*)(async\s+)?init\s*\(\s*\)\s*\{/m.exec(bare); if (!m || !/extends\s+cds\.ApplicationService\b/.test(bare) || /super\.init\(/.test(bare)) return null; const o = m.index + m[0].length - 1, e = close(bare, o), end = o + bare.slice(o, e).replace(/\s+$/, '').length; return e > 0 ? { i: m.index, t: `\`init\` never calls \`super.init()\` (line ${lineOf(code, m.index + 1)}). There CAP registers its own handlers for reading and writing, so without it every ordinary request ends with the status 501.`, code: put(code, end, end, `\n${m[1]}  return super.init();`) } : null; },
  ];

  /* ---------- typical mistakes in UI5 controllers ---------- */
  const UI5 = [
    (code, bare) => {
      const m = /sap\.ui\.define\(\s*\[([^\]]*)\]\s*,\s*(?:function\s*)?\(([^)]*)\)/.exec(code); if (!m) return null; const mods = pieces(m[1]).map(x => x.replace(/['"\s]/g, '')), names = pieces(m[2]); const last = mods.map(x => x.split('/').pop()); if (names.length < 2 || names.length > mods.length) return null;
      const k = names.findIndex((n, i) => n !== last[i] && last.includes(n)); if (k < 0) return null; const s = m.index + m[0].lastIndexOf('(') + 1, order = names.slice().sort((a, b) => last.indexOf(a) - last.indexOf(b)); void bare;
      return { i: s, t: `The names stand in another order than the modules (line ${lineOf(code, s)}). UI5 hands over the modules in the order of the list, so \`${names[k]}\` is in fact \`${mods[k]}\`.`, code: put(code, s, s + m[2].length, order.join(', ')) };
    },
    (code, bare) => {
      if (/\bthat\s*=\s*this\b|\bself\s*=\s*this\b/.test(bare)) return null; const fns = functionsOf(bare);
      for (const m of bare.matchAll(/\bthis\.(\w+)/g)) { const f = fns.filter(x => x.open < m.index && m.index < x.end && !['arrow', 'short'].includes(x.kind)).pop(); if (!f || f.kind !== 'function') continue; const up = fns.filter(x => x !== f && x.open < f.at && f.end < x.end && x.kind !== 'short').pop(); if (!up || !/[(,]\s*(?:async\s+)?$/.test(bare.slice(0, f.at)) || /sap\.ui\.define/.test(bare.slice(Math.max(0, f.at - 400), f.at)) && !up.name || /^\s*\.bind\(|^\s*,\s*this\b/.test(bare.slice(f.end + 1))) continue;
        const j = bare.indexOf('(', f.at), z = close(bare, j); return { i: m.index, t: `Inside of an ordinary function that you hand over, \`this\` is no longer the controller (line ${lineOf(code, m.index)}): "TypeError: Cannot read properties of undefined (reading '${m[1]}')". An arrow function keeps the \`this\` from outside.`, code: put(code, f.at, f.open, `${code.slice(j, z + 1)} => `) }; } return null;
    },
    (code, bare) => { const m = /\bonInit\s*(?::\s*(?:async\s+)?function\s*)?\(\s*\)\s*\{/.exec(bare); const o = m ? m.index + m[0].length - 1 : -1, b = m ? bare.slice(o, close(bare, o)) : ''; const u = /\bthis\.getView\(\)\.getModel\(\s*\)/.exec(b); return u && !/setModel\(/.test(b.slice(0, u.index)) ? { i: o + u.index, t: `In \`onInit\` the view does not hang in the app yet, so \`getView().getModel()\` is still \`undefined\` (line ${lineOf(code, o + u.index)}). The component has the model already.`, code: put(code, o + u.index, o + u.index + u[0].length, 'this.getOwnerComponent().getModel()') } : null; },
  ];

  /* ---------- both languages ---------- */
  const BOTH = [
    // day === 'Saturday' || 'Sunday'
    (code, bare, js) => {
      const V = js ? '(?:\'[^\'\\n]*\'|"[^"\\n]*"|-?\\d+)' : '(?:"[^"\\n]*"|\'[^\'\\n]*\'|-?\\d+)', OR = js ? '(?:\\|\\|)' : 'or';
      const m = new RegExp(`([\\w.]+(?:\\[[^\\]\\n]+\\])?(?:\\.\\w+\\(\\))?)\\s*(===?|!==?)\\s*(${V})((?:\\s*${OR}\\s*${V}(?!\\s*(?:===?|!==?|[<>.+\\[]|\\bin\\b)))+)`).exec(code); if (!m || /^["']/.test(m[1])) return null; const l = [m[3], ...pieces(m[4].replace(new RegExp(`^\\s*${OR}\\s*`), ''), js ? '||' : ' or ').map(x => x.trim())]; const no = m[2][0] === '!'; void bare;
      const to = js ? (l.length > 2 ? `${no ? '!' : ''}[${l.join(', ')}].includes(${m[1]})` : l.map(x => `${m[1]} ${m[2]} ${x}`).join(no ? ' && ' : ' || ')) : `${m[1]} ${no ? 'not in' : 'in'} (${l.join(', ')})`;
      return { i: m.index, t: `Only the first value is compared (line ${lineOf(code, m.index)}). \`${l[1]}\` alone always counts as true, so the condition is always true.`, code: put(code, m.index, m.index + m[0].length, to) };
    },
    (code, bare, js) => {
      const OR = js ? '\\|\\|' : 'or'; const m = new RegExp(`(?<![\\w.])([\\w.]+(?:\\[[^\\]\\n]+\\])?)\\s*(!==?)\\s*('[^'\\n]*'|"[^"\\n]*"|-?\\d+)\\s*(${OR})\\s*\\1\\s*!==?\\s*(?!\\3)('[^'\\n]*'|"[^"\\n]*"|-?\\d+)`).exec(code); if (!m) return null; void bare; const i = m.index + m[0].indexOf(m[4], m[1].length + m[3].length);
      return { i: m.index, t: `The condition is always true (line ${lineOf(code, m.index)}): \`${m[1]}\` cannot be ${m[3]} and ${m[5]} at the same time, so one of the two parts always holds. You mean \`${js ? '&&' : 'and'}\`.`, code: put(code, i, i + m[4].length, js ? '&&' : 'and') };
    },
    // decimal numbers are not exact
    (code, bare, js) => { const m = /([\w.]*\d\.\d+\s*[-+*]\s*[\w.]*\d\.\d+)\s*(===?)\s*(\d+\.\d+)/.exec(bare); return m && { i: m.index, t: `Computers keep most decimal numbers only nearly right: \`0.1 + 0.2\` is \`0.30000000000000004\` (line ${lineOf(code, m.index)}). Ask whether the difference is tiny.`, code: put(code, m.index, m.index + m[0].length, js ? `Math.abs(${m[1]} - ${m[3]}) < 1e-9` : `abs(${m[1]} - ${m[3]}) < 1e-9`) }; },
    // similarity = dot / length of a * length of b
    (code, bare) => { const N = '(?:[\\w.]*norm\\([\\w.]+\\)|Math\\.sqrt\\([\\w.]+\\)|\\w*(?:norm|len|mag)\\w*(?!\\())'; const m = new RegExp(`(\\/\\s*)(${N})(\\s*\\*\\s*)(${N})`, 'i').exec(bare); return m && /dot|sum|cosine|similar/i.test(code) ? { i: m.index, t: `\`/\` and \`*\` have the same rank, so the program divides by the first length and then multiplies with the second one (line ${lineOf(code, m.index)}). Both lengths belong below the line: they need brackets.`, code: put(code, m.index + m[1].length, m.index + m[0].length, `(${m[2]}${m[3]}${m[4]})`) } : null; },
    // a message of a chat with a wrong field or a wrong role
    (code, bare) => { void bare; const m = /(\{\s*["']?role["']?\s*:\s*(["'])\w+\2\s*,\s*["']?)(text|message|prompt|value|question|input|msg)(["']?\s*:)/.exec(code); return m && !/\b(?:genai|gemini)\b/i.test(code) ? { i: m.index, t: `Each message needs the fields \`role\` and \`content\` (line ${lineOf(code, m.index)}). The text stands in \`${m[3]}\`, so the model never gets it, and the call ends with the status 400.`, code: code.replace(/(\{\s*["']?role["']?\s*:\s*(["'])\w+\2\s*,\s*["']?)(?:text|message|prompt|value|question|input|msg)(["']?\s*:)/g, '$1content$3') } : null; },
    (code, bare) => { void bare; const m = /(["']?role["']?\s*:\s*)(["'])(human|ai|bot)\2/.exec(code); return m && /\bOpenAI\(|anthropic/i.test(code) && !/langchain/i.test(code) ? { i: m.index, t: `The API does not know the role "${m[3]}" (line ${lineOf(code, m.index)}). The roles are \`system\`, \`user\` and \`assistant\`.`, code: code.replace(/(["']?role["']?\s*:\s*)(["'])(human|ai|bot)\2/g, (x, a, q, r) => `${a}${q}${r === 'human' ? 'user' : 'assistant'}${q}`) } : null; },
    // the arguments of a function call are a text
    (code, bare, js) => {
      const m = js ? /([\w.[\]]+\.function\.arguments)\.(\w+)/.exec(bare) : /([\w.[\]]+\.function\.arguments)(\[|\.get\()/.exec(bare) || /\*\*([\w.[\]]+\.function\.arguments)\b/.exec(bare); if (!m) return null; const i = m.index + m[0].indexOf(m[1]); const to = js ? `JSON.parse(${m[1]})` : `json.loads(${m[1]})`; let c = put(code, i, i + m[1].length, to); if (!js && !/^import json\b/m.test(code)) c = `import json\n${c}`;
      return { i, t: `\`arguments\` is a text with JSON, not ${js ? 'an object' : 'a dictionary'} (line ${lineOf(code, i)}). Read it with \`${js ? 'JSON.parse' : 'json.loads'}\` first.`, code: c, more: /tool_calls|toolCalls/.test(code) && !/["']?tool_call_id|toolCallId/.test(code) ? 'Then the model needs the result, too: append its message with the function call and a message with the role `tool` and the `tool_call_id` to the list, and call the model again.' : '' };
    },
    // values and placeholders of a prompt of SAP's orchestration service
    (code, bare, js) => {
      const have = uniq([...code.matchAll(/\{\{\s*\?\s*(\w+)\s*\}\}/g)].map(m => m[1])); if (!have.length) { const m = /\{\{\s*(\w+)\s*\}\}/.exec(code); return m && /\bTemplate\(|promptTemplating|templating|orchestration/i.test(code) && !/langchain/i.test(code) ? { i: m.index, t: `A placeholder needs a question mark (line ${lineOf(code, m.index)}): \`{{?${m[1]}}}\`. Without it the text goes to the model as it stands there.`, code: code.replace(/\{\{\s*(\w+)\s*\}\}/g, '{{?$1}}') } : null; }
      const k = /\b(?:placeholder_values|placeholderValues|inputParams)\s*[=:]\s*\{/.exec(bare); let given = [], at = 0; if (k) { const o = k.index + k[0].length - 1, z = close(bare, o); at = o; given = pieces(code.slice(o + 1, z)).map(x => (/^["']?(\w+)["']?\s*(?::|$)/.exec(x) || [])[1]).filter(Boolean); if (/\.\.\.|\*\*/.test(bare.slice(o, z))) return null; } else { const t = [...code.matchAll(/TemplateValue\(\s*(?:name\s*=\s*)?["'](\w+)["']/g)]; if (!t.length) return null; at = t[0].index; given = t.map(m => m[1]); }
      const no = have.filter(x => !given.includes(x)), extra = given.filter(x => !have.includes(x)); if (!no.length || /\bdefaults\b/.test(bare)) return null; const grounded = no.filter(x => !/ground|context|document/i.test(x)); if (!grounded.length && /grounding/i.test(code)) return null; void js;
      return { i: at, t: `The prompt asks for ${and(no.map(x => `\`{{?${x}}}\``))}, but ${extra.length ? `the value has the name \`${extra[0]}\`` : 'nobody hands over a value for it'} (line ${lineOf(code, at)}). The service refuses the call with the status 400.`, code: no.length === 1 && extra.length === 1 ? put(code, at, code.length, code.slice(at).replace(new RegExp(`(["']?)\\b${extra[0]}\\b\\1(?=\\s*[:"',]|\\1)`), `$1${no[0]}$1`)) : '' };
    },
    // the size of a vector column and the model that makes the vectors
    (code, bare) => {
      void bare; const size = /(?:REAL_VECTOR|Vector|HALF_VECTOR)\(\s*(\d+)\s*\)/.exec(code), e = /text-embedding-(3-large|3-small|ada-002)/.exec(code); if (!size || !e || /dimensions/.test(code)) return null; const want = e[1] === '3-large' ? 3072 : 1536; return +size[1] === want ? null : { i: size.index, t: `The column takes vectors with ${size[1]} numbers (line ${lineOf(code, size.index)}), but \`text-embedding-${e[1]}\` makes ${want}. SAP HANA refuses the first row.`, code: code.replace(/((?:REAL_VECTOR|Vector|HALF_VECTOR)\(\s*)\d+/g, `$1${want}`) };
    },
    (code, bare) => {
      void bare; const m = /ORDER BY\s+(COSINE_SIMILARITY|L2DISTANCE)\s*\(/i.exec(code); if (!m) return null; const o = m.index + m[0].length - 1, z = close(code, o); if (z < 0) return null; const next = /^\s*(DESC|ASC)?\b/i.exec(code.slice(z + 1)), dir = (next[1] || 'ASC').toUpperCase(), cosine = /COSINE/i.test(m[1]); if (cosine === (dir === 'DESC')) return null;
      return { i: m.index, t: cosine ? `The query brings the texts that fit worst (line ${lineOf(code, m.index)}). \`COSINE_SIMILARITY\` is large for similar texts, so the largest value must come first: \`DESC\`.` : `The query brings the texts that fit worst (line ${lineOf(code, m.index)}). \`L2DISTANCE\` is small for similar texts, so the smallest value must come first: without \`DESC\`.`, code: put(code, z + 1, z + 1 + next[0].length, cosine ? ' DESC' : '') };
    },
    (code, bare) => { void bare; const l = uniq([...code.matchAll(/["'`](text-embedding-[\w-]+|gemini-embedding[\w-]*|amazon--titan-embed-text)["'`]/g)].map(m => m[1])); if (l.length < 2) return null; const i = code.indexOf(l[1]); return { i, t: `The program works with two embedding models, \`${l[0]}\` and \`${l[1]}\` (line ${lineOf(code, i)}). Vectors of different models cannot be compared: the texts and the question need the same model.`, code: code.split(l[1]).join(l[0]) }; },
    (code, bare) => { const s = /chunk_?size["']?\s*[=:]\s*(\d+)/i.exec(bare), o = /(chunk_?overlap["']?\s*[=:]\s*)(\d+)/i.exec(bare); return s && o && +o[2] >= +s[1] ? { i: o.index, t: `The overlap (${o[2]}) is not smaller than the piece itself (${s[1]}), so the program cannot move on in the text (line ${lineOf(code, o.index)}). About a tenth of the size is usual.`, code: put(code, o.index + o[1].length, o.index + o[0].length, String(Math.max(1, Math.round(+s[1] / 10)))) } : null; },
    // a parameter that the model refuses
    (code, bare, js) => {
      if (/orchestration|langchain|init_llm/i.test(code) && !/ChatOpenAI\(/.test(code)) return null; const m = /\bmodel(?:_name|Name)?["']?\s*[=:]\s*(["'])((?:gpt|o\d)[\w.-]*)\1/.exec(code); if (!m || typeof ModelParams === 'undefined') return null; const row = ALL_MODELS.find(x => x.id === m[2]); if (!row) return null; const val = k => (new RegExp(`\\b${k}["']?\\s*[=:]\\s*(\\d+(?:\\.\\d+)?)`).exec(bare) || [])[1];
      const P = {}; ['temperature', 'top_p', 'max_tokens'].forEach(k => { if (val(k) !== undefined && !(k === 'max_tokens' && /ChatOpenAI\(/.test(code))) P[k] = +val(k); }); const e = ModelParams.error(row, P, true); if (!e || !P[e.param] && P[e.param] !== 0) return null; const at = new RegExp(`\\b${e.param}["']?\\s*[=:]\\s*\\d+(?:\\.\\d+)?`).exec(bare); void js;
      const out = e.param === 'max_tokens' ? code.replace(/\bmax_tokens(?=["']?\s*[=:]\s*\d)/, 'max_completion_tokens') : code.replace(new RegExp(`\\n[ \\t]*["']?${e.param}["']?\\s*[=:]\\s*\\d+(?:\\.\\d+)?,?[ \\t]*(?=\\n)`), '').replace(new RegExp(`,\\s*["']?${e.param}["']?\\s*[=:]\\s*\\d+(?:\\.\\d+)?`), '').replace(new RegExp(`["']?${e.param}["']?\\s*[=:]\\s*\\d+(?:\\.\\d+)?,\\s*`), '');
      return { i: at.index, t: e.param === 'max_tokens' ? `\`${m[2]}\` thinks before it answers, and such models take \`max_completion_tokens\` instead of \`max_tokens\` (line ${lineOf(code, at.index)}). The call ends with the status 400.` : `\`${m[2]}\` takes no \`${e.param}\` (line ${lineOf(code, at.index)}). The call ends with the status 400: "${e.message}"`, code: out, more: e.param === 'max_tokens' ? 'The thinking counts, too: give it 1,000 or more, otherwise nothing is left for the answer.' : '' };
    },
    // Claude: the length is required, and the system prompt is a value of its own
    (code, bare) => { const m = /\.messages\.(?:create|stream)\(/.exec(bare); const o = m ? m.index + m[0].length - 1 : -1, z = m ? close(bare, o) : -1; if (z < 0 || /max_tokens/.test(bare.slice(o, z)) || /\*\*|\.\.\./.test(bare.slice(o, z))) return null; const js = /\{\s*$/.test(bare.slice(o, o + 3)), k = js ? bare.indexOf('{', o) : o, pad = /^\n([ \t]*)/.exec(bare.slice(k + 1)); const arg = js ? 'max_tokens: 1000,' : 'max_tokens=1000,'; return { i: m.index, t: `Claude needs a limit for the length of the answer (line ${lineOf(code, m.index)}): \`max_tokens\` is required there.`, code: put(code, k + 1, k + 1, pad ? `\n${pad[1]}${arg}` : `${js ? ' ' : ''}${arg}${js ? '' : ' '}`) }; },
    (code, bare) => {
      if (!/\.messages\.(?:create|stream)\(/.test(bare)) return null; const m = /\{\s*["']?role["']?\s*:\s*(["'])system\1\s*,\s*["']?content["']?\s*:\s*((["'])(?:(?!\3)[^\\\n]|\\.)*\3|\w+)\s*\}\s*,?\s*/.exec(code); if (!m) return null; const js = /\brole:/.test(m[0]); const c = put(code, m.index, m.index + m[0].length, ''); const at = /\.messages\.(?:create|stream)\(\s*\{?/.exec(c), k = at.index + at[0].length, pad = /^\n?([ \t]*)/.exec(c.slice(k).replace(/^[ \t]*/, '')); const nl = /^\s*\n/.test(c.slice(k)) || /\n\s*$/.test(at[0]); void pad;
      const p2 = (/\n([ \t]*)$/.exec(at[0]) || /^\n([ \t]*)/.exec(c.slice(k)) || [0, ''])[1]; const arg = js ? `system: ${m[2]},` : `system=${m[2]},`; return { i: m.index, t: `The list of messages knows only the roles \`user\` and \`assistant\` here (line ${lineOf(code, m.index)}). Claude gets the system prompt as a value of its own: \`system\`.`, code: put(c, k, k, nl ? (/\n[ \t]*$/.test(at[0]) ? `${arg}\n${p2}` : `\n${p2}${arg}`) : `${arg} `) };
    },
    (code, bare, js) => { const m = js ? /\bprocess\.env\(\s*(['"])/.exec(bare) : /\bos\.environ\(/.exec(bare) || /\bos\.getenv\[/.exec(bare); if (!m) return null; const o = m.index + m[0].search(/[([]/), z = close(bare, o); return { i: m.index, t: js ? `\`process.env\` is an object and no function (line ${lineOf(code, m.index)}).` : /getenv/.test(m[0]) ? `\`os.getenv\` is a function, so it takes round brackets (line ${lineOf(code, m.index)}).` : `\`os.environ\` is a kind of dictionary and no function (line ${lineOf(code, m.index)}): "TypeError: '_Environ' object is not callable". It takes square brackets.`, code: js ? put(code, o, z + 1, `.${code.slice(o + 1, z).trim().replace(/['"]/g, '')}`) : /getenv/.test(m[0]) ? put(code, o, z + 1, `(${code.slice(o + 1, z)})`) : put(code, o, z + 1, `[${code.slice(o + 1, z)}]`) }; },
  ];

  F.wrongKit = { JS, CAP, UI5, BOTH, PY: [], veil, functionsOf, inner, lineOf, put, changed, back, endOf, uniq, esc, declared, waits, X };
})();
