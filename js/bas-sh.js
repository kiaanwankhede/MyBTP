/* The shell of the terminal in SAP Business Application Studio, a small bash:
   - lists (&&, ||, ;), pipes, $( ) and # comments; NAME=value sets a shell variable, export hands it to programs
   - > and >> write the output of a command into a file, 2>/dev/null drops its error messages
   - the text tools that people put behind a pipe: jq, grep, head, tail, wc, sort, uniq, cut, tr, sed, base64, tee, cat,
     python3 -m json.tool. They also read files.
   A server (cds watch, npm start) keeps running, so its output can't go into a pipe or a file here. */
'use strict';
(function () {
  const T = BAS.term; const FS = BAS.fs;
  const RUNS = /^(cds(-tsx)?\s+(w|watch|s|serve|run)|npm\s+(start|run|test)|npx\s+(cds\s+(w|watch|s|serve|run)|@modelcontextprotocol\/)|streamlit|opencode|cf\s+(login|l)|aws\s+configure|clear)\b/;

  /* ---------- parsing ---------- */
  // position after the quote or bracket that starts at s[i]
  function skip(s, i) {
    const c = s[i];
    if (c === "'") { const e = s.indexOf("'", i + 1); return e < 0 ? s.length : e + 1; }
    for (let k = i + 1; k < s.length; k++) {
      if (s[k] === '\\') k++;
      else if (s[k] === (c === '"' ? '"' : ')')) return k + 1;
      else if (s[k] === '$' && s[k + 1] === '(') k = skip(s, k + 1) - 1;
      else if (c === '(' && /["'(]/.test(s[k])) k = skip(s, k) - 1;
    }
    return s.length;
  }
  // "a && b | c; d" -> [{ op: '', pipe: ['a'] }, { op: '&&', pipe: ['b', 'c'] }, { op: ';', pipe: ['d'] }]
  function parse(s) {
    const out = [{ op: '', pipe: [] }]; let a = 0; let i = 0; const cur = () => out[out.length - 1]; const end = e => { cur().pipe.push(s.slice(a, e).trim()); };
    while (i < s.length) {
      const c = s[i]; const two = s.slice(i, i + 2);
      if (c === '\\') { i += 2; continue; } if (c === '"' || c === "'") { i = skip(s, i); continue; } if (two === '$(') { i = skip(s, i + 1); continue; }
      if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) { s = s.slice(0, i); break; }
      if (two === '&&' || two === '||') { end(i); out.push({ op: two, pipe: [] }); i += 2; a = i; continue; }
      if (c === ';') { end(i); out.push({ op: ';', pipe: [] }); a = ++i; continue; }
      if (c === '|') { end(i); a = ++i; continue; }
      i++;
    }
    end(s.length); return out.filter((x, n) => x.pipe.some(Boolean) || (n < out.length - 1 && x.op !== ';'));
  }
  // the words of a command as they are written, quotes included; > and < start a word of their own
  function words(s) {
    const out = []; let a = -1;
    for (let i = 0; i <= s.length;) {
      const c = s[i]; if (c === undefined || /\s/.test(c)) { if (a >= 0) out.push(s.slice(a, i)); a = -1; i++; continue; } if (a < 0) a = i;
      if (c === '\\') i += 2; else if (c === '"' || c === "'") i = skip(s, i); else if (c === '$' && s[i + 1] === '(') i = skip(s, i + 1);
      else if (/[<>]/.test(c) && i > a && !/^[12&]$|[<>]$/.test(s.slice(a, i))) { out.push(s.slice(a, i)); a = i++; } else i++;
    }
    return out;
  }
  // takes the redirections out of a command: { cmd, file, append, quiet, input }; file '' = /dev/null
  function redirects(s) {
    const r = { cmd: s, file: null, append: false, quiet: false, input: null }; const w = words(s); const keep = [];
    for (let i = 0; i < w.length; i++) {
      const m = /^([12&]?)(>>?|<)([\s\S]*)$/.exec(w[i]); if (!m) { keep.push(w[i]); continue; } const f = m[3] || w[++i] || '';
      if (m[2] === '<') r.input = f; else if (m[1] === '2') r.quiet = r.quiet || f === '/dev/null'; else if (f[0] !== '&') { r.file = f === '/dev/null' ? '' : f; r.append = m[2] === '>>'; }
    }
    if (keep.length < w.length) r.cmd = keep.join(' '); return r;
  }

  /* ---------- running ---------- */
  T.sh = (sp, t, line, done = () => {}) => {
    const items = parse(String(line)); const syntax = items.find((x, n) => x.pipe.some(c => !c) && !(items.length === 1 && x.pipe.length === 1) && !(n === items.length - 1 && x.op === ';'));
    if (syntax) { T.print(sp, t, `bash: syntax error near unexpected token \`${syntax.pipe.length > 1 ? '|' : syntax.op || (items[1] || {}).op || 'newline'}'`, 'err'); return done(false); }
    const next = ok => { const it = items.shift(); if (!it) return done(ok); if ((it.op === '&&' && ok === false) || (it.op === '||' && ok !== false)) return next(ok); return pipe(sp, t, it.pipe, null, false, next); };
    return next(true);
  };
  // runs a | b | c; with cap the output goes to done(ok, text) instead of the screen
  function pipe(sp, t, parts, stdin, cap, done) {
    const [first, ...rest] = parts; if (!rest.length) return one(sp, t, first, stdin, cap, done);
    return one(sp, t, first, stdin, true, (ok, text) => pipe(sp, t, rest, text || '', cap, done));
  }
  let nr = 0;
  function one(sp, t, raw, stdin, cap, done, vars = {}) {
    // $( ) first: the text of the inner command becomes a variable, so quotes and spaces in it stay as they are
    for (let i = 0, dq = false; i < raw.length;) {
      if (raw[i] === '\\') { i += 2; continue; } if (raw[i] === '"') dq = !dq; if (raw[i] === "'" && !dq) { i = skip(raw, i); continue; }
      if (raw[i] === '$' && raw[i + 1] === '(') { const e = skip(raw, i + 1); const inner = raw.slice(i + 2, e - 1); const k = `__${++nr}`; const it = parse(inner);
        if (it.length !== 1) { T.print(sp, t, 'bash: $( ) can hold one command or one pipe in this terminal', 'err'); return done(false, ''); }
        return pipe(sp, t, it[0].pipe, null, true, (ok, text) => one(sp, t, raw.slice(0, i) + `\${${k}}` + raw.slice(e), stdin, cap, done, Object.assign({}, vars, { [k]: String(text || '').replace(/\n+$/, '') }))); }
      i++;
    }
    const E = Object.assign({ HOME: '/home/user', USER: 'user', PWD: t.cwd }, t.env || {}, t.vars || {}, vars); const r = redirects(raw); ['file', 'input'].forEach(k => { if (r[k]) r[k] = T.args(r[k], E).join(' '); }); const err = s => { if (!r.quiet) T.print(sp, t, s, 'err'); };
    const toFile = r.file !== null; const hold = cap || toFile;
    if (hold && RUNS.test(r.cmd)) { err(`bash: ${r.cmd.split(/\s+/).slice(0, 2).join(' ')} keeps running or asks questions; MyBTP can't send its output into a pipe or a file`); return done(false, ''); }
    if (r.input !== null) { const p = FS.resolve(t.cwd, r.input); if (!FS.isFile(sp, p)) { err(`bash: ${r.input}: No such file or directory`); return done(false, ''); } stdin = sp.fs[p]; }
    const fin = (ok, text = '') => { if (toFile && r.file) { const p = FS.resolve(t.cwd, r.file); FS.write(sp, p, (r.append ? (sp.fs[p] || '') : '') + (text && !text.endsWith('\n') ? text + '\n' : text)); BAS.refreshTree && BAS.refreshTree(sp); if (BAS.onSave) BAS.onSave(sp, p); save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return done(ok, ''); } return done(ok, text); };
    const a = T.args(r.cmd, E); const name = a[0]; const json = /^python3?$/.test(name) && a[1] === '-m' && a[2] === 'json.tool';
    if (json || (name === 'cat' ? stdin !== null : TOOLS[name])) { // cat with files is a command of the terminal
      let res; try { res = json ? tool(sp, t, 'jq', ['.'].concat(a.slice(3)), stdin) : tool(sp, t, name, a.slice(1), stdin); } catch (e) { err(e.message); res = { ok: false, out: '' }; }
      if (hold) return fin(res.ok, res.out); if (res.out) T.print(sp, t, res.out.replace(/\n$/, '')); save(); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); return done(res.ok, '');
    }
    return T.exec(sp, t, r.cmd, fin, { cap: hold, vars, quiet: r.quiet });
  }

  /* ---------- text tools ---------- */
  const linesOf = s => { const l = String(s).split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  // options and operands: val = options with a value
  function opts(args, val, name) {
    const o = {}; const pos = [];
    for (let i = 0; i < args.length; i++) { const x = args[i]; if (x === '--') { pos.push(...args.slice(i + 1)); break; } if (!/^-./.test(x)) { pos.push(x); continue; }
      if (x.startsWith('--')) { const [k, v] = x.slice(2).split(/=(.*)/s); o[k] = v === undefined ? (val.includes(k) ? args[++i] : true) : v; continue; }
      if (/^-\d+$/.test(x)) { o.n = x.slice(1); continue; }
      for (let k = 1; k < x.length; k++) { if (val.includes(x[k])) { o[x[k]] = x.slice(k + 1) || args[++i]; if (o[x[k]] === undefined) throw new Error(`${name}: option requires an argument -- '${x[k]}'`); break; } o[x[k]] = true; } }
    return { o, pos };
  }
  function tool(sp, t, name, args, stdin) {
    const read = (files, one0) => { if (!files.length) { if (stdin === null) throw new Error(`${name}: reading from the keyboard is not supported in this terminal; use a pipe or a file`); return [{ n: '', s: stdin }]; }
      return files.map(f => { const p = FS.resolve(t.cwd, f); if (f === '-') return { n: '', s: stdin || '' }; if (!FS.isFile(sp, p)) throw new Error(one0 ? one0(f) : `${name}: ${f}: ${FS.isDir(sp, p) ? 'Is a directory' : 'No such file or directory'}`); return { n: f, s: sp.fs[p] }; }); };
    return TOOLS[name](args, read, { sp, t, stdin });
  }
  const res = (l, ok = true) => ({ ok, out: l.length ? l.join('\n') + '\n' : '' });
  const TOOLS = {
    head: (a, read) => { const { o, pos } = opts(a, ['n', 'c'], 'head'); const s = read(pos).map(f => f.s).join(''); if (o.c) return { ok: true, out: s.slice(0, +o.c) }; const n = o.n === undefined ? 10 : +o.n; return res(n < 0 ? linesOf(s).slice(0, n) : linesOf(s).slice(0, n)); },
    tail: (a, read) => { const { o, pos } = opts(a, ['n', 'c'], 'tail'); const s = read(pos).map(f => f.s).join(''); const n = String(o.n === undefined ? 10 : o.n); const l = linesOf(s); return res(n[0] === '+' ? l.slice(+n.slice(1) - 1) : +n === 0 ? [] : l.slice(-Math.abs(+n))); },
    wc: (a, read) => { const { o, pos } = opts(a, [], 'wc'); return res(read(pos).map(f => { const v = { l: (f.s.match(/\n/g) || []).length, w: (f.s.match(/\S+/g) || []).length, c: new Blob([f.s]).size }; const k = ['l', 'w', 'c'].filter(x => o[x]); return (k.length ? k : ['l', 'w', 'c']).map(x => v[x]).join(' ') + (f.n ? ' ' + f.n : ''); })); },
    sort: (a, read) => { const { o, pos } = opts(a, ['k', 't'], 'sort'); let l = linesOf(read(pos).map(f => f.s).join('')); const f = x => { if (!o.k) return x; const c = x.split(o.t || /\s+/); return c[parseInt(o.k, 10) - 1] || ''; }; l.sort((x, y) => o.n ? parseFloat(f(x)) - parseFloat(f(y)) : f(x) < f(y) ? -1 : f(x) > f(y) ? 1 : 0); if (o.r) l.reverse(); if (o.u) l = [...new Set(l)]; return res(l); },
    uniq: (a, read) => { const { o, pos } = opts(a, [], 'uniq'); const out = []; linesOf(read(pos).map(f => f.s).join('')).forEach(x => { const p = out[out.length - 1]; if (p && p.x === x) p.n++; else out.push({ x, n: 1 }); }); return res(out.map(x => o.c ? `${String(x.n).padStart(7)} ${x.x}` : x.x)); },
    cut: (a, read) => { const { o, pos } = opts(a, ['d', 'f', 'c'], 'cut'); if (!o.f && !o.c) throw new Error('cut: you must specify a list of bytes, characters, or fields'); const want = String(o.f || o.c).split(',').map(x => { const m = /^(\d*)(-?)(\d*)$/.exec(x) || []; return [+(m[1] || 1), m[2] ? +(m[3] || 1e9) : +(m[1] || 1)]; }); const pick = l => l.filter((_, i) => want.some(([x, y]) => i + 1 >= x && i + 1 <= y));
      return res(linesOf(read(pos).map(f => f.s).join('')).map(l => { if (o.c) return pick(l.split('')).join(''); const d = o.d || '\t'; return l.includes(d) ? pick(l.split(d)).join(d) : l; })); },
    tr: (a, read) => { const { o, pos } = opts(a, [], 'tr'); const set = s => String(s || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/(\w)-(\w)/g, (m, x, y) => { let r = ''; for (let c = x.charCodeAt(0); c <= y.charCodeAt(0); c++) r += String.fromCharCode(c); return r; }); const s = read([])[0].s; const x = set(pos[0]); const y = set(pos[1]); if (o.s && !y) return { ok: true, out: [...s].filter((c, i, l) => !x.includes(c) || c !== l[i - 1]).join('') }; return { ok: true, out: [...s].map(c => { const i = x.indexOf(c); return i < 0 ? c : o.d ? '' : y[Math.min(i, y.length - 1)] || ''; }).join('') }; },
    sed: (a, read) => { const { o, pos } = opts(a, ['e'], 'sed'); const prog = o.e || pos.shift() || ''; const s = /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gi]*)$/.exec(prog); const ln = /^(\d+|\$)(?:,(\d+|\$))?([pd])$/.exec(prog); if (!s && !ln) throw new Error(`sed: -e expression #1: this terminal knows s/text/new/g, 3p and 3d, not ${prog}`);
      const l = linesOf(read(pos).map(f => f.s).join('')); if (s) { const rx = new RegExp(o.E || o.r ? s[2] : s[2].replace(/\\([(){}|+?])|([(){}|+?])/g, (m, e, p) => e || '\\' + p), s[4]); return res(l.map(x => x.replace(rx, s[3].replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&')))); }
      const n = x => x === '$' ? l.length : +x; const from = n(ln[1]); const to = ln[2] ? n(ln[2]) : from; const inR = i => i + 1 >= from && i + 1 <= to; return res(ln[3] === 'd' ? l.filter((_, i) => !inR(i)) : l.flatMap((x, i) => (o.n ? [] : [x]).concat(inR(i) ? [x] : []))); },
    base64: (a, read) => { const { o, pos } = opts(a, ['w'], 'base64'); const s = read(pos).map(f => f.s).join(''); if (o.d || o.D || o.decode) { const c = s.replace(/\s+/g, ''); const b = c.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''); try { return { ok: true, out: decodeURIComponent(escape(atob(b))) }; } catch (e) { throw new Error('base64: invalid input'); } } const e = btoa(unescape(encodeURIComponent(s))); return res(o.w === '0' ? [e] : e.match(/.{1,76}/g) || ['']); },
    tee: (a, read, x) => { const { o, pos } = opts(a, [], 'tee'); const s = read([])[0].s; pos.forEach(f => { const p = FS.resolve(x.t.cwd, f); FS.write(x.sp, p, (o.a ? (x.sp.fs[p] || '') : '') + s); if (BAS.onSave) BAS.onSave(x.sp, p); }); BAS.refreshTree && BAS.refreshTree(x.sp); return { ok: true, out: s }; },
    grep: (a, read, x) => {
      const { o, pos } = opts(a, ['e', 'A', 'B', 'C'], 'grep'); const pat = o.e !== undefined ? o.e : pos.shift(); if (pat === undefined) throw new Error('Usage: grep [OPTION]... PATTERNS [FILE]...');
      let src = o.F ? pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : o.E || o.P ? pat : pat.replace(/\\([(){}|+?])|([(){}|+?])/g, (m, e, p) => e || '\\' + p); if (o.w) src = `\\b(?:${src})\\b`; let rx; try { rx = new RegExp(src, o.i ? 'i' : ''); } catch (e) { throw new Error(`grep: ${e.message}`); }
      let files = pos; if (o.r || o.R) { const dirs = pos.length ? pos : ['.']; files = dirs.flatMap(d => { const p = FS.resolve(x.t.cwd, d); if (FS.isFile(x.sp, p)) return [d]; return Object.keys(x.sp.fs).filter(f => f.startsWith(p + '/') && !/\/(node_modules|\.git)\//.test(f)).sort().map(f => (d === '.' ? './' : d.replace(/\/$/, '') + '/') + f.slice(p.length + 1)); }); if (!files.length) return res([], false); }
      const F = read(files); const many = F.length > 1 || o.r || o.R; const out = []; let any = false;
      F.forEach(f => { const l = linesOf(f.s); const hit = l.map(s => rx.test(s) !== !!o.v); const n = hit.filter(Boolean).length; if (n) any = true; const pre = many && !o.h ? f.n + ':' : ''; if (o.l) { if (n) out.push(f.n); return; } if (o.c) { out.push(pre + n); return; }
        const B = +(o.B || o.C || 0); const A = +(o.A || o.C || 0); l.forEach((s, i) => { const show = hit[i] || (A && hit.slice(Math.max(0, i - A), i).some(Boolean)) || (B && hit.slice(i + 1, i + 1 + B).some(Boolean)); if (!show) return; if (o.o && hit[i] && !o.v) { (s.match(new RegExp(rx.source, rx.flags + 'g')) || []).forEach(y => out.push(pre + (o.n ? i + 1 + ':' : '') + y)); return; } out.push(pre + (o.n ? i + 1 + (hit[i] ? ':' : '-') : '') + s); }); });
      return o.q ? { ok: any, out: '' } : res(out, any); },
    jq: (a, read) => {
      const o = { args: {} }; const pos = []; for (let i = 0; i < a.length; i++) { const x = a[i]; if (x === '--arg' || x === '--argjson') { o.args[a[i + 1]] = x === '--arg' ? a[i + 2] : JSON.parse(a[i + 2]); i += 2; } else if (x.startsWith('--')) o[{ 'raw-output': 'r', 'compact-output': 'c', 'null-input': 'n', slurp: 's', 'exit-status': 'e', 'sort-keys': 'S', 'join-output': 'j' }[x.slice(2)] || x.slice(2)] = true; else if (/^-[a-zA-Z]+$/.test(x)) x.slice(1).split('').forEach(k => { o[k] = true; }); else pos.push(x); }
      const filt = pos.length ? pos.shift() : '.'; let src = [{ n: '', s: 'null' }]; if (!o.n) src = read(pos, f => `jq: error: Could not open ${f}: No such file or directory`); if (window.PR) PR.emit('jq', { args: a.join(' ') });
      const vals = o.n ? [null] : src.flatMap(f => BAS.jsonValues(f.s, f.n || '<stdin>')); const inp = o.s ? [vals] : vals; const f = BAS.jq(filt); const out = []; inp.forEach(v => f(v, Object.assign({}, o.args)).forEach(r => out.push((o.r || o.j) && typeof r === 'string' ? r : o.c ? JSON.stringify(r) : JSON.stringify(o.S ? sortKeys(r) : r, null, 2))));
      return { ok: !(o.e && [undefined, null, false].includes(out.length ? JSON.parse(out[out.length - 1]) : null)), out: out.length ? (o.j ? out.join('') : out.join('\n') + '\n') : '' }; },
    cat: (a, read) => ({ ok: true, out: read(a.filter(x => x[0] !== '-' || x === '-')).map(f => f.s).join('') }),
    printf: a => ({ ok: true, out: (() => { let i = 1; const f = String(a[0] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let s = ''; do { s += f.replace(/%[sd]/g, () => a[i++] === undefined ? '' : a[i - 1]); } while (i < a.length && /%[sd]/.test(f)); return s; })() }),
  };
  TOOLS.less = TOOLS.more = (a, read) => TOOLS.cat(a, read);
  const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;

  /* ---------- jq ---------- */
  // the JSON values of a text, one after the other
  BAS.jsonValues = (s, name) => {
    const out = []; const txt = String(s); let i = 0;
    while (i < txt.length) { while (i < txt.length && /\s/.test(txt[i])) i++; if (i >= txt.length) break; let e = i; const c = txt[i];
      if (c === '{' || c === '[') { let d = 0; let q = false; for (; e < txt.length; e++) { const x = txt[e]; if (q) { if (x === '\\') e++; else if (x === '"') q = false; } else if (x === '"') q = true; else if (x === '{' || x === '[') d++; else if ((x === '}' || x === ']') && !--d) { e++; break; } } } else if (c === '"') { for (e++; e < txt.length; e++) { if (txt[e] === '\\') e++; else if (txt[e] === '"') { e++; break; } } } else while (e < txt.length && !/[\s,[\]{}]/.test(txt[e])) e++;
      try { out.push(JSON.parse(txt.slice(i, Math.max(e, i + 1)))); } catch (er) { const ln = txt.slice(0, i).split('\n').length; throw new Error(name === '<stdin>' ? `jq: parse error: Invalid ${/[A-Za-z]/.test(c) ? 'numeric literal' : 'literal'} at line ${ln}, column ${Math.max(1, e - txt.lastIndexOf('\n', i))}` : `jq: error (at ${name}:${ln}): Cannot parse the file as JSON: ${er.message}`); }
      i = Math.max(e, i + 1); }
    return out;
  };
  const type = v => v === null || v === undefined ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const eq = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
  const RANK = { null: 0, boolean: 1, number: 2, string: 3, array: 4, object: 5 };
  const cmp = (a, b) => { const x = RANK[type(a)]; const y = RANK[type(b)]; if (x !== y) return x - y; if (x === 4) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; };
  const idx = (v, k) => { if (v === null || v === undefined) return null; if (typeof k === 'number' && Array.isArray(v)) { const r = v[k < 0 ? v.length + k : k]; return r === undefined ? null : r; } if (typeof k === 'string' && type(v) === 'object') return v[k] === undefined ? null : v[k]; throw new Error(`jq: error (at <stdin>:0): Cannot index ${type(v)} with ${typeof k === 'string' ? `"${k}"` : type(k)}`); };
  const FN = {
    keys: v => type(v) === 'array' ? v.map((_, i) => i) : Object.keys(v).sort(), length: v => v === null ? 0 : typeof v === 'number' ? Math.abs(v) : type(v) === 'object' ? Object.keys(v).length : v.length, not: v => v === false || v === null, type, tostring: v => typeof v === 'string' ? v : JSON.stringify(v), tonumber: v => Number(v), ascii_downcase: v => v.toLowerCase(), ascii_upcase: v => v.toUpperCase(),
    to_entries: v => Object.entries(v).map(([key, value]) => ({ key, value })), from_entries: v => Object.fromEntries(v.map(x => [x.key !== undefined ? x.key : x.name, x.value])), add: v => v.reduce((a, b) => a === null ? b : typeof a === 'object' && !Array.isArray(a) ? Object.assign({}, a, b) : Array.isArray(a) ? a.concat(b) : a + b, null), first: v => idx(v, 0), last: v => idx(v, -1), sort: v => v.slice().sort(cmp), unique: v => v.slice().sort(cmp).filter((x, i, l) => !i || !eq(x, l[i - 1])), reverse: v => type(v) === 'string' ? [...v].reverse().join('') : v.slice().reverse(), min: v => v.slice().sort(cmp)[0], max: v => v.slice().sort(cmp).pop(), values: v => v, floor: Math.floor, fromjson: v => JSON.parse(v), tojson: v => JSON.stringify(v), flatten: v => v.flat(Infinity), any: v => v.some(x => x !== false && x !== null), all: v => v.every(x => x !== false && x !== null),
    '@base64': v => btoa(unescape(encodeURIComponent(FN.tostring(v)))), '@base64d': v => decodeURIComponent(escape(atob(v.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')))), '@text': v => FN.tostring(v), '@json': v => JSON.stringify(v), '@uri': v => encodeURIComponent(FN.tostring(v)), '@csv': v => v.map(x => typeof x === 'string' ? `"${x.replace(/"/g, '""')}"` : x).join(','), '@tsv': v => v.join('\t'),
  };
  const ok = v => v !== false && v !== null && v !== undefined;
  // functions with arguments: (value, args as filters, variables) -> list of results
  const FA = {
    map: (v, [f], $) => [(type(v) === 'object' ? Object.values(v) : v).flatMap(x => f(x, $))], select: (v, [f], $) => f(v, $).filter(ok).map(() => v), has: (v, [f], $) => f(v, $).map(k => type(v) === 'array' ? k < v.length : k in v), sort_by: (v, [f], $) => [v.slice().sort((a, b) => cmp(f(a, $), f(b, $)))], group_by: (v, [f], $) => { const g = []; v.slice().sort((a, b) => cmp(f(a, $), f(b, $))).forEach(x => { const l = g[g.length - 1]; if (l && eq(f(l[0], $), f(x, $))) l.push(x); else g.push([x]); }); return [g]; },
    join: (v, [f], $) => f(v, $).map(s => v.map(x => x === null ? '' : FN.tostring(x)).join(s)), split: (v, [f], $) => f(v, $).map(s => v.split(s)), test: (v, [f], $) => f(v, $).map(s => new RegExp(s).test(v)), startswith: (v, [f], $) => f(v, $).map(s => v.startsWith(s)), endswith: (v, [f], $) => f(v, $).map(s => v.endsWith(s)), contains: (v, [f], $) => f(v, $).map(s => typeof v === 'string' ? v.includes(s) : Array.isArray(v) ? s.every(y => v.some(z => typeof z === 'string' && typeof y === 'string' ? z.includes(y) : eq(z, y))) : Object.keys(s).every(k => eq(v[k], s[k]))),
    ltrimstr: (v, [f], $) => f(v, $).map(s => typeof v === 'string' && v.startsWith(s) ? v.slice(s.length) : v), rtrimstr: (v, [f], $) => f(v, $).map(s => typeof v === 'string' && v.endsWith(s) ? v.slice(0, -s.length) : v), sub: (v, [f, g], $) => [v.replace(new RegExp(f(v, $)[0]), g(v, $)[0])], gsub: (v, [f, g], $) => [v.replace(new RegExp(f(v, $)[0], 'g'), g(v, $)[0])], del: (v, [f], $, src) => { const c = JSON.parse(JSON.stringify(v)); const p = /^\s*\.([\w-]+)\s*$/.exec(src); if (p) delete c[p[1]]; return [c]; }, range: (v, [f], $) => f(v, $).flatMap(n => Array.from({ length: n }, (_, i) => i)),
  };
  // compiles a jq filter: returns f(value, variables) -> list of results
  BAS.jq = src => {
    const T0 = String(src).match(/"(?:\\.|[^"\\])*"|@\w+|\$\w+|\.\.|\.[A-Za-z_][\w]*|\.|\/\/|==|!=|<=|>=|[A-Za-z_]\w*|\d+(?:\.\d+)?|[|,()[\]{}:?<>+\-*/%]|\S/g) || []; let i = 0;
    const bad = () => { throw new Error(`jq: error: syntax error, unexpected ${T0[i] === undefined ? 'end of file' : `'${T0[i]}'`} (Unix shell quoting issues?) at <top-level>, line 1:\n${src}\njq: 1 compile error`); };
    const peek = x => T0[i] === x; const eat = x => peek(x) ? (i++, true) : false; const need = x => { if (!eat(x)) bad(); };
    const bin = (next, ops) => () => { let l = next(); while (ops[T0[i]]) { const f = ops[T0[i++]]; const a = l; const b = next(); l = (v, $) => a(v, $).flatMap(x => b(v, $).map(y => f(x, y))); } return l; };
    const str = s => { const parts = []; const body = s.slice(1, -1); let at = 0; const re = /\\\(((?:[^()]|\([^()]*\))*)\)/g; let m; while ((m = re.exec(body))) { parts.push(JSON.parse(`"${body.slice(at, m.index)}"`), BAS.jq(m[1])); at = m.index + m[0].length; } if (!parts.length) { const c = JSON.parse(s); return () => [c]; } parts.push(JSON.parse(`"${body.slice(at)}"`)); return (v, $) => [parts.map(p => typeof p === 'string' ? p : FN.tostring(p(v, $)[0])).join('')]; };
    function pipe0() { const a = comma(); if (/^as$/.test(T0[i] || '')) { i++; const k = T0[i++].slice(1); need('|'); const b = pipe0(); return (v, $) => a(v, $).flatMap(x => b(v, Object.assign({}, $, { [k]: x }))); } if (!eat('|')) return a; const b = pipe0(); return (v, $) => a(v, $).flatMap(x => b(x, $)); }
    function comma() { const l = [alt()]; while (eat(',')) l.push(alt()); return l.length === 1 ? l[0] : (v, $) => l.flatMap(f => f(v, $)); }
    function alt() { const a = or(); if (!eat('//')) return a; const b = alt(); return (v, $) => { let r = []; try { r = a(v, $).filter(ok); } catch (e) { r = []; } return r.length ? r : b(v, $); }; }
    const or = () => { let l = and(); while (eat('or')) { const a = l; const b = and(); l = (v, $) => [a(v, $).some(ok) || b(v, $).some(ok)]; } return l; };
    const and = () => { let l = comp(); while (eat('and')) { const a = l; const b = comp(); l = (v, $) => [a(v, $).some(ok) && b(v, $).some(ok)]; } return l; };
    const mul = bin(() => post(), { '*': (a, b) => type(a) === 'object' ? Object.assign({}, a, b) : a * b, '/': (a, b) => typeof a === 'string' ? a.split(b) : a / b, '%': (a, b) => a % b });
    const sum = bin(() => mul(), { '+': (a, b) => a === null ? b : b === null ? a : FN.add([a, b]), '-': (a, b) => Array.isArray(a) ? a.filter(x => !b.some(y => eq(x, y))) : a - b });
    const comp = bin(() => sum(), { '==': eq, '!=': (a, b) => !eq(a, b), '<': (a, b) => cmp(a, b) < 0, '>': (a, b) => cmp(a, b) > 0, '<=': (a, b) => cmp(a, b) <= 0, '>=': (a, b) => cmp(a, b) >= 0 });
    function post() {
      let f = term();
      for (;;) { const p = f;
        if (/^\.[A-Za-z_]/.test(T0[i] || '')) { const k = T0[i++].slice(1); f = (v, $) => p(v, $).map(x => idx(x, k)); }
        else if (peek('.') && /^"/.test(T0[i + 1] || '')) { i++; const k = JSON.parse(T0[i++]); f = (v, $) => p(v, $).map(x => idx(x, k)); }
        else if (peek('.') && T0[i + 1] === '[') i++;
        else if (peek('[')) f = index(p);
        else if (eat('?')) f = (v, $) => { try { return p(v, $); } catch (e) { return []; } };
        else return f; }
    }
    function index(p) { need('['); if (eat(']')) return (v, $) => p(v, $).flatMap(x => { if (x === null || typeof x !== 'object') throw new Error(`jq: error (at <stdin>:0): Cannot iterate over ${type(x)}${x === null || x === undefined ? '' : ` (${JSON.stringify(x)})`}`); return Object.values(x); });
      if (eat(':')) { const b = pipe0(); need(']'); return (v, $) => p(v, $).map(x => x.slice(0, b(v, $)[0])); } const a = pipe0(); if (eat(':')) { const b = peek(']') ? null : pipe0(); need(']'); return (v, $) => p(v, $).map(x => x.slice(a(v, $)[0], b ? b(v, $)[0] : undefined)); } need(']'); return (v, $) => p(v, $).flatMap(x => a(v, $).map(k => idx(x, k))); }
    function term() {
      const t = T0[i]; if (t === undefined) bad();
      if (t === '..') { i++; const walk = v => [v].concat(v && typeof v === 'object' ? Object.values(v).flatMap(walk) : []); return v => walk(v); }
      if (t === '.') { i++; if (/^"/.test(T0[i] || '')) { const k = JSON.parse(T0[i++]); return v => [idx(v, k)]; } return v => [v]; }
      if (/^\.[A-Za-z_]/.test(t)) { i++; const k = t.slice(1); return v => [idx(v, k)]; }
      if (t[0] === '"') { i++; return str(t); } if (/^\d/.test(t)) { i++; return () => [Number(t)]; } if (t === '-') { i++; const f = post(); return (v, $) => f(v, $).map(x => -x); }
      if (t[0] === '$') { i++; const k = t.slice(1); return (v, $) => { if (!$ || !(k in $)) throw new Error(`jq: error: $${k} is not defined at <top-level>, line 1:\n${src}\njq: 1 compile error`); return [$[k]]; }; }
      if (t === '(') { i++; const f = pipe0(); need(')'); return f; }
      if (t === '[') { i++; if (eat(']')) return () => [[]]; const f = pipe0(); need(']'); return (v, $) => [f(v, $)]; }
      if (t === '{') { i++; const ents = []; while (!peek('}')) { let kf; let vf; const k = T0[i++]; if (k === undefined) bad(); if (k === '(') { kf = pipe0(); need(')'); } else if (k[0] === '"') kf = str(k); else if (k[0] === '$') { const n = k.slice(1); kf = () => [n]; vf = (v, $) => [$[n]]; } else if (/^[A-Za-z_]/.test(k)) kf = () => [k]; else { i--; bad(); } if (eat(':')) vf = alt(); else if (!vf) vf = (v, $) => [idx(v, kf(v, $)[0])]; ents.push([kf, vf]); if (!eat(',') && !peek('}')) bad(); } i++;
        return (v, $) => ents.reduce((l, [kf, vf]) => l.flatMap(o => vf(v, $).map(x => Object.assign({}, o, { [kf(v, $)[0]]: x }))), [{}]); }
      if (t === 'if') { i++; const c = pipe0(); if (!eat('then')) bad(); const a = pipe0(); const b = eat('else') ? pipe0() : v => [v]; if (!eat('end')) bad(); return (v, $) => c(v, $).flatMap(x => ok(x) ? a(v, $) : b(v, $)); }
      if (['true', 'false', 'null'].includes(t)) { i++; const c = JSON.parse(t); return () => [c]; } if (t === 'empty') { i++; return () => []; }
      if (/^[A-Za-z_@]/.test(t)) { i++; if (eat('(')) { const args = []; const at = i; do args.push(pipe0()); while (T0[i] === ';' && ++i); const s = T0.slice(at, i).join(''); need(')'); if (!FA[t]) throw new Error(`jq: error: ${t}/${args.length} is not defined at <top-level>, line 1:\n${src}\njq: 1 compile error`); return (v, $) => FA[t](v, args, $, s); }
        if (!FN[t]) throw new Error(`jq: error: ${t}/0 is not defined at <top-level>, line 1:\n${src}\njq: 1 compile error`); return v => { if (/^(keys|to_entries)$/.test(t) && (v === null || typeof v !== 'object')) throw new Error(`jq: error (at <stdin>:0): ${type(v)} has no keys`); return [FN[t](v)]; }; }
      return bad();
    }
    const f = pipe0(); if (i < T0.length) bad(); return (v, $) => f(v, $ || {});
  };
})();
