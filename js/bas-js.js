/* JavaScript and TypeScript in Business Application Studio: `node <file>`, `npx tsx <file>.ts` and `npx ts-node` in the terminal,
   and a Deno (TypeScript) kernel for Jupyter notebooks, as SAP's AI Core tutorials use for their "JavaScript SDK" tabs.
   Code is compiled in the browser with Sucrase (vendor/sucrase.js: TypeScript types removed, ES modules to CommonJS) and run
   with a small Node.js / Deno surface: console, process, fs, path, dotenv, Deno.readTextFile and friends.
   The SAP Cloud SDK for AI packages (@sap-ai-sdk/ai-api, orchestration, document-grounding, foundation-models) are MyBTP
   stand-ins: they read AICORE_SERVICE_KEY (from .env in the working directory, as the real SDK does with dotenv), get an
   OAuth token and call MyBTP's SAP AI Core through AIC.request, so the same deployments, resource groups and modules
   (masking, filtering, translation, grounding) apply as in AI Launchpad, the API Client and the Python notebooks.
   fetch goes where curl in the terminal goes: the simulated APIs, local servers and apps deployed to Cloud Foundry. */
'use strict';
(function () {
  const BAS = window.BAS; if (!BAS) return; const FS = BAS.fs; const HOME = BAS.HOME;
  const NODEV = 'v22.17.0'; const DENOV = '2.5.6';
  const J = (o, n) => JSON.stringify(o, null, n);

  /* ---------- Sucrase, loaded on first use ---------- */
  let sucP = null;
  const sucrase = () => sucP || (sucP = window.SUCRASE ? Promise.resolve(window.SUCRASE) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/sucrase.js'; s.onload = () => res(window.SUCRASE); s.onerror = () => { sucP = null; rej(new Error('Could not load the TypeScript compiler (vendor/sucrase.js)')); }; document.head.appendChild(s); }));
  // imports of a notebook cell become const bindings, so later cells see them (as in Deno's notebook kernel)
  function importsToConst(src) {
    return src.replace(/^[ \t]*import\s+type\s[^;'"]*?from\s*['"][^'"]+['"];?/gm, '')
      .replace(/^[ \t]*import\s+([^;'"]+?)\s+from\s*(['"][^'"]+['"])\s*;?/gm, (all, what, mod) => {
        const req = `require(${mod})`; const out = []; let w = what.trim();
        const ns = /\*\s+as\s+([\w$]+)/.exec(w); if (ns) { out.push(`const ${ns[1]} = ${req};`); w = w.replace(ns[0], ''); }
        const br = /\{([\s\S]*)\}/.exec(w); if (br) { const items = br[1].split(',').map(x => x.trim()).filter(x => x && !/^type\s/.test(x)).map(x => x.replace(/\s+as\s+/, ': ')); if (items.length) out.push(`const { ${items.join(', ')} } = ${req};`); w = w.replace(br[0], ''); }
        const def = /^([\w$]+)/.exec(w.replace(/^[\s,]+/, '')); if (def) out.push(`const ${def[1]} = ((m) => m && m.__esModule && 'default' in m ? m.default : m)(${req});`);
        return out.join(' ');
      })
      .replace(/^[ \t]*import\s*(['"][^'"]+['"])\s*;?/gm, 'require($1);')
      .replace(/^([ \t]*)export\s+(default\s+)?(?=const|let|var|function|class|async)/gm, '$1');
  }
  // main(); or (async () => { … })(); as a statement of a program: a promise that nobody waits for. When it fails, the program ends
  // with the error (cx.top), as in Node.js and Deno
  const NOWAIT = /^(?:void )?((?!if|for|while|switch|return|function|require|describe|it|test)[A-Za-z_$][\w$]*\([^()\n]*\));?[ \t]*$|^(?:void )?(\(async\b[^\n]*\{[ \t]*\n[\s\S]*?^\}\)\([^()\n]*\));?[ \t]*$/gm;
  const watched = code => code.replace(NOWAIT, (all, call, fn) => `__top(${call || fn});`);
  function compile(src, file, cell) {
    try { if (cell) return window.SUCRASE.transform(importsToConst(src), { transforms: ['typescript'], filePath: file + '.ts', production: true }).code;
      return window.SUCRASE.transform(src, { transforms: ['typescript', 'imports'], filePath: file, production: true, keepUnusedImports: true }).code; }
    catch (e) { const m = /\((\d+):(\d+)\)/.exec(e.message); const err = new SyntaxError(e.message.replace(/\s*\(\d+:\d+\)$/, '').replace(/^Error transforming [^:]*: /, '')); err.loc = m ? { line: +m[1], col: +m[2] } : null; err.file = file; throw err; }
  }

  /* ---------- where an error comes from ---------- */
  // a file of a program as a function: it starts in line 1 and names itself, so that the stack of an error shows the file and its line.
  // The code stands in a block, so that it may declare names such as process or expect itself
  const HEAD = {}; // the length of what stands in front of the first line of a file (the TypeScript step adds "use strict";)
  BAS.fileFn = (args, code, file, isAsync) => { const head = `(${isAsync ? 'async ' : ''}function (${args.join(', ')}) {{`; HEAD[file] = head.length + (/^"use strict";/.test(code) ? 13 : 0); return (0, eval)(`${head}${code}\n}})\n//# sourceURL=${file}`); };
  // the frames of a stack that belong to the program; those of MyBTP itself are left out
  const FRAME = /^\s+at (?:async )?(.*\()?(\/home\/(?:user|vcap)\/[^()\s:]+):(\d+):(\d+)\)?$/;
  const frameOf = l => {
    const m = FRAME.exec(l); if (!m) return null;
    const line = +m[3]; const col = line === 1 ? Math.max(1, m[4] - (HEAD[m[2]] || 0)) : +m[4]; const at = `${m[2]}:${line}:${col}`;
    const who = m[1] && (m[1] === 'eval (' ? 'Object.<anonymous> (' : m[1].replace(/^Object\.eval \[as \w+\] \($/, '<anonymous> (')); // the browser calls a function without a name eval
    return { file: m[2], line, col, text: `    at ${/^\s+at async /.test(l) ? 'async ' : ''}${who ? `${who}${at})` : at}` };
  };
  BAS.frames = e => String((e && e.stack) || '').split('\n').map(frameOf).filter(Boolean);
  // err.stack that a program prints itself: the same frames
  const OWN = /^\s+at .*(?:file|https?):\/\/\S+:\d+:\d+\)?$/;
  const tidy = s => (/\n\s+at /.test(s) ? s.split('\n').map(l => { const f = frameOf(l); return f ? f.text : OWN.test(l) ? null : l; }).filter(l => l !== null).join('\n') : s);
  // where a syntax error is: the browser only reads the code as a function and reports line and column
  BAS.syntaxAt = code => {
    let at = null; const on = e => { at = { line: e.lineno, col: e.colno }; e.preventDefault(); e.stopImmediatePropagation(); };
    const s = document.createElement('script'); s.textContent = `(function () {{${code}\n}})`; window.addEventListener('error', on, true); document.head.append(s); s.replaceWith(''); window.removeEventListener('error', on, true); return at;
  };
  // the line of the source with a mark below the column, as Node.js prints it
  BAS.srcLine = (text, at) => { const l = at && String(text || '').split('\n')[at.line - 1]; return l ? `${l}\n${' '.repeat(Math.max(0, Math.min(at.col - 1, l.length)))}^` : ''; };
  // the stack as the program sees it. An error of Node.js or of a package has a frame of its own (from), and maybe text after the frames (tail)
  const withFrame = (e, from, tail) => { Object.defineProperty(e, 'from', { value: from }); if (tail) Object.defineProperty(e, 'tail', { value: tail }); return e; };
  const stackOf = e => { const head = `${e.name}: ${e.message}`; const fr = (e.from ? ['    at ' + e.from] : []).concat(BAS.frames(e).map(x => x.text)); return (fr.length ? `${head}\n${fr.join('\n')}` : /\n\s+at /.test(e.stack || '') ? head : `[${head}]`) + (e.tail ? '\n' + e.tail : ''); };

  /* ---------- printing like Node's util.inspect ---------- */
  // the options of console.log: 3 levels, 80 characters per line, 100 entries of a list
  const KEY = /^[a-zA-Z_][a-zA-Z_0-9]*$/;
  const ESC = { '\n': '\\n', '\t': '\\t', '\r': '\\r', '\b': '\\b', '\f': '\\f', '\\': '\\\\' };
  const quoted = s => {
    const q = !s.includes("'") ? "'" : !s.includes('"') ? '"' : !/`|\$\{/.test(s) ? '`' : "'";
    const t = s.replace(/[\x00-\x1f\x7f-\x9f\\]/g, c => ESC[c] || `\\x${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
    return q + (q === "'" ? t.replace(/'/g, "\\'") : t) + q;
  };
  function inspect(value, opts) {
    const cx = Object.assign({ depth: 2, width: 80, max: 100, ind: 0, seen: [], cur: 0 }, typeof opts === 'object' && opts ? { depth: opts.depth === null ? Infinity : opts.depth === undefined ? 2 : opts.depth, width: opts.breakLength || 80, max: opts.maxArrayLength === undefined ? 100 : opts.maxArrayLength === null ? Infinity : opts.maxArrayLength, ind: opts.indent || 0 } : {});
    const pad = n => ' '.repeat(n);
    const primitive = v => {
      if (typeof v === 'string') return v.length > 16 && v.length > cx.width - cx.ind - 4 ? v.split(/(?<=\n)/).map(quoted).join(` +\n${pad(cx.ind + 2)}`) : quoted(v);
      return Object.is(v, -0) ? '-0' : typeof v === 'bigint' ? v + 'n' : String(v);
    };
    // the name in front of the bracket: '' for plain objects and arrays, "Foo " for a class, "Map(2) "
    const nameOf = (v, plain, size) => { const p = Object.getPrototypeOf(v); if (!p) return `[${plain}${size}: null prototype] `; const n = p.constructor && p.constructor.name || plain; return n === plain && !size ? '' : `${n}${size} `; };
    const more = n => `... ${n} more item${n > 1 ? 's' : ''}`;
    // long lists of short entries stand in columns
    const columns = (out, v) => {
      const n = v.length > cx.max ? out.length - 1 : out.length; const lens = out.slice(0, n).map(x => x.length); const total = lens.reduce((x, y) => x + y + 2, 0); const wide = Math.max(...lens) + 2;
      if (!(wide * 3 + cx.ind < cx.width && (total / wide > 5 || wide - 2 <= 6))) return out;
      const biased = Math.max(wide - 3 - Math.sqrt(wide - total / out.length), 1);
      const cols = Math.min(Math.round(Math.sqrt(2.5 * biased * n) / biased), Math.floor((cx.width - cx.ind) / wide), 12, 15); if (cols <= 1) return out;
      const w = Array.from({ length: cols }, (_, c) => Math.max(...lens.filter((_x, i) => i % cols === c), 0) + 2); const right = v.slice(0, out.length).every(x => typeof x === 'number' || typeof x === 'bigint'); const lines = [];
      for (let i = 0; i < n; i += cols) { const end = Math.min(i + cols, n); let l = ''; for (let j = i; j < end; j++) { const last = j === end - 1; const t = last ? out[j] : out[j] + ', '; l += right ? t.padStart(w[j - i] - (last ? 2 : 0)) : last ? t : t.padEnd(w[j - i]); } lines.push(l); }
      return n < out.length ? lines.concat(out[n]) : lines;
    };
    const join = (out, base, open, close, level, list) => {
      const n = out.length; if (list && n > 6) out = columns(out, list);
      if (cx.cur - level < 3 && n === out.length) { const start = n + cx.ind + open.length + base.length + 10; if (out.reduce((x, y) => x + y.length, 0) + n + start <= cx.width && !base.includes('\n')) { const one = out.join(', '); if (!one.includes('\n')) return `${base ? base + ' ' : ''}${open} ${one} ${close}`; } }
      const nl = `\n${pad(cx.ind)}`; return `${base ? base + ' ' : ''}${open}${nl}  ${out.join(`,${nl}  `)}${nl}${close}`;
    };
    const show = (v, level) => {
      if (v === null || v === undefined || (typeof v !== 'object' && typeof v !== 'function')) return typeof v === 'symbol' ? v.toString() : primitive(v);
      if (cx.seen.includes(v)) { cx.ref = v; return '[Circular *1]'; }
      if (v instanceof BAS.Buffer) return `<Buffer${Array.from(v.subarray(0, 50), x => ' ' + x.toString(16).padStart(2, '0')).join('')}${v.length > 50 ? ` ... ${v.length - 50} more byte${v.length > 51 ? 's' : ''}` : ''}>`;
      let keys = Object.keys(v); let base = ''; let open = '{', close = '}'; let list = null; let own = null; // own: the entries that are not properties
      const inner = f => { cx.ind += 2; try { return f(); } finally { cx.ind -= 2; } };
      if (Array.isArray(v) || (ArrayBuffer.isView(v) && !(v instanceof DataView))) {
        keys = keys.filter(k => !/^\d+$/.test(k)); const plain = Array.isArray(v); open = (plain ? nameOf(v, 'Array', v.constructor === Array || !v.constructor ? '' : `(${v.length})`) : `${v.constructor.name}(${v.length}) `) + '['; close = ']'; if (!v.length && !keys.length) return open + ']'; list = v;
        own = () => { const out = []; let hole = 0; const end = () => { if (hole) out.push(`<${hole} empty item${hole > 1 ? 's' : ''}>`); hole = 0; }; for (let i = 0; i < Math.min(v.length, cx.max); i++) { if (!(i in v)) { hole++; continue; } end(); out.push(inner(() => show(v[i], level + 1))); } end(); if (v.length > cx.max) out.push(more(v.length - cx.max)); return out; };
      } else if (v instanceof Set || v instanceof Map) {
        open = `${nameOf(v, v instanceof Set ? 'Set' : 'Map', `(${v.size})`)}{`; if (!v.size && !keys.length) return open + '}';
        own = () => inner(() => { const all = v instanceof Set ? [...v].map(x => () => show(x, level + 1)) : [...v].map(([k, x]) => () => `${show(k, level + 1)} => ${show(x, level + 1)}`); return all.slice(0, cx.max).map(f => f()).concat(all.length > cx.max ? [more(all.length - cx.max)] : []); });
      } else if (typeof v === 'function') {
        const src = Function.prototype.toString.call(v); const up = Object.getPrototypeOf(v);
        base = /^class\b/.test(src) ? `[class ${v.name || '(anonymous)'}${up && up.name ? ` extends ${up.name}` : ''}]` : `[${up && up.constructor && up.constructor.name || 'Function'}${v.name ? `: ${v.name}` : ' (anonymous)'}]`; if (!keys.length) return base;
      } else if (v instanceof RegExp || v instanceof Date) { base = v instanceof Date ? (isNaN(v) ? 'Invalid Date' : v.toISOString()) : String(v); if (!keys.length) return base; }
      else if (v instanceof Error) {
        base = stackOf(v); if (cx.ind) base = base.split('\n').join(`\n${pad(cx.ind)}`); if ('cause' in v && !keys.includes('cause')) keys.push('cause'); if (!keys.length) return base;
      } else if (v instanceof Promise) return 'Promise { <pending> }';
      else { open = nameOf(v, 'Object', '') + '{'; if (!keys.length && !Object.getOwnPropertySymbols(v).length) return open + '}'; }
      if (level > cx.depth) return `[${(nameOf(v, Array.isArray(v) ? 'Array' : 'Object', '') || (Array.isArray(v) ? 'Array ' : 'Object ')).trim()}]`;
      cx.seen.push(v); cx.cur = level; const out = own ? own() : [];
      keys.concat(Object.getOwnPropertySymbols(v).filter(k => Object.prototype.propertyIsEnumerable.call(v, k))).forEach(k => {
        const d = Object.getOwnPropertyDescriptor(v, k) || { value: v[k] }; const name = typeof k === 'symbol' ? `[${k.toString()}]` : d.enumerable === false ? `[${k}]` : KEY.test(k) ? k : quoted(k);
        out.push(`${name}: ${d.get ? (d.set ? '[Getter/Setter]' : '[Getter]') : d.set ? '[Setter]' : inner(() => show(d.value, level + 1))}`); });
      cx.seen.pop(); if (cx.ref === v) base = base ? `<ref *1> ${base}` : '<ref *1>';
      return join(out, base, open, close, level, list);
    };
    return show(value, 0);
  }
  BAS.inspect = inspect;
  const show = a => typeof a === 'string' ? tidy(a) : inspect(a);
  const fmt = args => { if (typeof args[0] === 'string' && /%[sdifjoO]/.test(args[0])) { let i = 1; const s = args[0].replace(/%[sdifjoO]/g, m => i < args.length ? (m === '%d' || m === '%i' ? String(parseInt(args[i++], 10)) : m === '%f' ? String(+args[i++]) : m === '%j' ? JSON.stringify(args[i++]) : m === '%s' ? String(args[i++]) : inspect(args[i++])) : m); return [s, ...args.slice(i).map(show)].join(' '); } return args.map(show).join(' '); };

  // console.table: one row per entry, one column per property
  function table(data, only) {
    if (data === null || typeof data !== 'object') return fmt([data]);
    const cell = v => inspect(v, { depth: v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 2 ? -1 : 0, maxArrayLength: 3, breakLength: Infinity });
    const it = data instanceof Map || data instanceof Set; const idx = it ? '(iteration index)' : '(index)'; const cols = []; const rows = []; let vals = false;
    (data instanceof Map ? [...data].map(([k, v], i) => [i, v, k]) : data instanceof Set ? [...data].map((v, i) => [i, v]) : Object.keys(data).map(k => [k, data[k]])).forEach(([i, v, k]) => {
      const row = { [idx]: String(i) }; if (data instanceof Map) row.Key = cell(k);
      if (it || v === null || (typeof v !== 'object' && typeof v !== 'function')) { row.Values = cell(v); vals = true; } else (only || Object.keys(v)).forEach(c => { if (!cols.includes(c)) cols.push(c); row['.' + c] = Object.prototype.hasOwnProperty.call(v, c) ? cell(v[c]) : ''; });
      rows.push(row); });
    const head = [[idx, idx]].concat(data instanceof Map ? [['Key', 'Key']] : [], cols.map(c => [c, '.' + c]), vals ? [['Values', 'Values']] : []); const w = head.map(([h, k]) => Math.max(h.length, ...rows.map(r => (r[k] || '').length)));
    const line = (l, m, r) => l + w.map(n => '─'.repeat(n + 2)).join(m) + r; const row = a => '│ ' + a.map((c, i) => c.padEnd(w[i])).join(' │ ') + ' │';
    return [line('┌', '┬', '┐'), row(head.map(h => h[0])), line('├', '┼', '┤'), ...rows.map(r => row(head.map(h => r[h[1]] || ''))), line('└', '┴', '┘')].join('\n');
  }

  // the console of a program and of the handlers of a CAP service
  BAS.format = (...a) => fmt(a);
  BAS.consoleOf = (out, err) => {
    const say = (...a) => out(fmt(a)); const cry = (...a) => err(fmt(a)); const none = () => {};
    return { log: say, info: say, debug: say, warn: cry, error: cry, dir: (v, o) => out(inspect(v, o)), table: (v, only) => out(table(v, only)), time: none, timeEnd: none, group: none, groupEnd: none, assert: (c, ...a) => { if (!c) err('Assertion failed' + (a.length ? ': ' + fmt(a) : '')); } };
  };

  /* ---------- .env files ---------- */
  function parseEnv(txt) {
    const o = {}; String(txt || '').split('\n').forEach(l => { const m = /^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)?\s*$/.exec(l); if (!m) return; let v = (m[2] || '').trim();
      if (/^(['"`])/.test(v)) { const q = v[0]; const e = v.lastIndexOf(q); v = e > 0 ? v.slice(1, e) : v.slice(1); if (q === '"') v = v.replace(/\\n/g, '\n'); } else v = v.replace(/\s+#.*$/, ''); o[m[1]] = v; }); return o;
  }

  /* ---------- Buffer: bytes with the encodings of Node.js ---------- */
  const latin = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return s; };
  class Buffer extends Uint8Array {
    static from(v, enc) {
      if (typeof v === 'string') {
        const e = String(enc || 'utf8').toLowerCase(); if (/^utf-?8$/.test(e)) return new Buffer(new TextEncoder().encode(v)); if (e === 'hex') return new Buffer((v.match(/^(?:[\da-f]{2})*/i)[0].match(/../g) || []).map(x => parseInt(x, 16)));
        return new Buffer(Array.from(/^base64/.test(e) ? atob(v.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z\d+/]/g, '')) : v, c => c.charCodeAt(0) & 255));
      }
      if (v == null || typeof v === 'number') throw Object.assign(new TypeError(`The first argument must be of type string or an instance of Buffer, ArrayBuffer, or Array or an Array-like Object. Received ${v == null ? v : `type number (${v})`}`), { code: 'ERR_INVALID_ARG_TYPE' });
      return v instanceof ArrayBuffer ? new Buffer(v) : new Buffer(Array.from(v.type === 'Buffer' && v.data ? v.data : v));
    }
    static alloc(n, fill) { const b = new Buffer(n); return fill === undefined ? b : typeof fill === 'string' ? b.map((x, i) => fill.charCodeAt(i % fill.length)) : b.fill(fill); }
    static isBuffer(v) { return v instanceof Buffer; }
    static byteLength(v, enc) { return typeof v === 'string' ? Buffer.from(v, enc).length : v.byteLength; }
    static concat(list) { const out = new Buffer(list.reduce((n, b) => n + b.length, 0)); let at = 0; list.forEach(b => { out.set(b, at); at += b.length; }); return out; }
    toString(enc, start, end) {
      const u = this.subarray(start || 0, end === undefined ? this.length : end); const e = String(enc || 'utf8').toLowerCase(); if (/^utf-?8$/.test(e)) return new TextDecoder().decode(u);
      if (e === 'hex') return Array.from(u, x => x.toString(16).padStart(2, '0')).join(''); if (e === 'base64') return btoa(latin(u)); return e === 'base64url' ? btoa(latin(u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : latin(u);
    }
    equals(b) { return this.length === b.length && this.every((x, i) => x === b[i]); }
    toJSON() { return { type: 'Buffer', data: Array.from(this) }; }
  }
  BAS.Buffer = Buffer;

  /* ---------- the SAP Cloud SDK for AI (stand-ins over MyBTP's SAP AI Core) ---------- */
  class ErrorWithCause extends Error { constructor(message, cause) { super(message); this.name = 'ErrorWithCause'; this.cause = cause; withFrame(this, 'OpenApiRequestBuilder.executeRaw (node_modules/@sap-cloud-sdk/openapi/dist/openapi-request-builder.js:85:19)', cause && `Caused by:\nAxiosError: Request failed with status code ${cause.status}`); this.stack = stackOf(this); } }
  function sdkOf(cx) {
    const keyOf = () => { const raw = cx.env.AICORE_SERVICE_KEY; if (!raw) throw new Error('Could not find service binding for "aicore". The environment variable AICORE_SERVICE_KEY is not set: add it to .env in the working directory (one line of service key JSON), or bind an SAP AI Core instance.');
      try { const k = JSON.parse(raw); if (!k.clientid || !k.serviceurls) throw new Error('missing fields'); return k; } catch (e) { throw new Error(`Error in parsing service key from the "AICORE_SERVICE_KEY" environment variable: ${e.message}. The value must be the service key JSON on a single line.`); } };
    let tok = null;
    const token = k => { if (tok && tok.k === k.clientid && tok.exp > Date.now()) return tok.t;
      const r = AIC.request({ method: 'POST', url: k.url.replace(/\/$/, '') + '/oauth/token', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=client_credentials&client_id=${encodeURIComponent(k.clientid)}&client_secret=${encodeURIComponent(k.clientsecret)}`, via: 'js-sdk' });
      if (r.status !== 200) throw new ErrorWithCause(r.status ? `Failed to fetch client credentials token for service "aicore": ${r.status} ${J(r.body)}` : `Failed to fetch client credentials token: ${r.error}`, { status: r.status, response: { status: r.status, data: r.body } });
      tok = { k: k.clientid, t: r.body.access_token, exp: Date.now() + 3600e3 }; return tok.t; };
    const call = (method, path, body, headers, base) => {
      const k = keyOf(); const url = (base || k.serviceurls.AI_API_URL.replace(/\/$/, '') + '/v2') + path;
      const h = Object.assign({ Authorization: 'Bearer ' + token(k), 'Content-Type': 'application/json' }, headers || {});
      const r = AIC.request({ method, url, headers: h, body: body == null ? undefined : J(body), via: 'js-sdk' });
      if (!r.status) throw new ErrorWithCause(`Request failed: ${r.error}`, { status: 0, response: { status: 0, data: r.error } });
      if (r.status >= 400) { const data = r.body; throw new ErrorWithCause(`Request failed with status code ${r.status}.`, { status: r.status, message: `Request failed with status code ${r.status}`, response: { status: r.status, data } }); }
      return r.body;
    };
    // every request takes a moment, a chat request with tools the time that a model needs. Without it a loop of requests would leave the page no time for anything else, Ctrl+C included
    const moment = tools => new Promise(r => cx.setTimeout(r, tools && tools.length ? 300 : 0));
    // the request builder of the SAP Cloud SDK: .execute() resolves with the body, .executeRaw() with the HTTP response
    const RB = (method, path, body, headers, base, map) => ({ execute: async () => { await moment(); const b = call(method, path, body, headers, base); return map ? map(b) : b; }, executeRaw: async () => { await moment(); const b = call(method, path, body, headers, base); return { status: 200, data: b, headers: {} }; }, addCustomHeaders(h) { headers = Object.assign({}, headers, h); return this; }, skipCsrfTokenFetching() { return this; } });
    const qs = q => { const e = Object.entries(q || {}).filter(([, v]) => v != null); return e.length ? '?' + e.map(([k, v]) => `${k}=${encodeURIComponent(Array.isArray(v) ? v.join(',') : v)}`).join('&') : ''; };
    const ai = {
      ScenarioApi: { scenarioQuery: (h) => RB('GET', '/lm/scenarios', null, h), scenarioGet: (id, h) => RB('GET', `/lm/scenarios/${id}`, null, h), scenarioQueryModels: (id, h) => RB('GET', `/lm/scenarios/${id}/models`, null, h) },
      ExecutableApi: { executableQuery: (sid, q, h) => RB('GET', `/lm/scenarios/${sid}/executables${qs(q)}`, null, h) },
      ConfigurationApi: { configurationQuery: (q, h) => RB('GET', '/lm/configurations' + qs(q), null, h), configurationCreate: (b, h) => RB('POST', '/lm/configurations', b, h), configurationGet: (id, q, h) => RB('GET', `/lm/configurations/${id}`, null, h || q) },
      DeploymentApi: { deploymentQuery: (q, h) => RB('GET', '/lm/deployments' + qs(q), null, h), deploymentCreate: (b, h) => RB('POST', '/lm/deployments', b, h), deploymentGet: (id, q, h) => RB('GET', `/lm/deployments/${id}`, null, h || q),
        deploymentModify: (id, b, h) => RB('PATCH', `/lm/deployments/${id}`, b, h), deploymentDelete: (id, h) => RB('DELETE', `/lm/deployments/${id}`, null, h) },
      ResourceGroupApi: { kubesubmitV4ResourcegroupsCreate: (b, h) => RB('POST', '/admin/resourceGroups', b, h), kubesubmitV4ResourcegroupsGetAll: (q, h) => RB('GET', '/admin/resourceGroups' + qs(q), null, h),
        kubesubmitV4ResourcegroupsGet: (id, h) => RB('GET', `/admin/resourceGroups/${id}`, null, h), kubesubmitV4ResourcegroupsDelete: (id, h) => RB('DELETE', `/admin/resourceGroups/${id}`, null, h) },
      SecretApi: { kubesubmitV4GenericSecretsCreate: (b, h) => RB('POST', '/admin/secrets', b, h), kubesubmitV4GenericSecretsGet: (q, h) => RB('GET', '/admin/secrets' + qs(q), null, h), kubesubmitV4GenericSecretsDelete: (n, h) => RB('DELETE', `/admin/secrets/${n}`, null, h) },
      ObjectStoreSecretApi: { kubesubmitV4ObjectStoreSecretsCreate: (b, h) => RB('POST', '/admin/objectStoreSecrets', b, h), kubesubmitV4ObjectStoreSecretsQuery: (q, h) => RB('GET', '/admin/objectStoreSecrets', null, h) },
      RepositoryApi: { kubesubmitV4RepositoriesGetAll: (q, h) => RB('GET', '/admin/repositories', null, h) },
      ArtifactApi: { artifactQuery: (q, h) => RB('GET', '/lm/artifacts' + qs(q), null, h), artifactCreate: (b, h) => RB('POST', '/lm/artifacts', b, h), artifactGet: (id, q, h) => RB('GET', `/lm/artifacts/${id}`, null, h || q) },
      ExecutionApi: { executionQuery: (q, h) => RB('GET', '/lm/executions' + qs(q), null, h), executionCreate: (b, h) => RB('POST', '/lm/executions', b, h), executionGet: (id, q, h) => RB('GET', `/lm/executions/${id}`, null, h || q) },
    };
    const DG = '/lm/document-grounding';
    const dg = {
      PipelinesApi: { createPipeline: (b, h) => RB('POST', DG + '/pipelines', b, h), getAllPipelines: (q, h) => RB('GET', DG + '/pipelines' + qs(q), null, h), getPipelineById: (id, h) => RB('GET', `${DG}/pipelines/${id}`, null, h),
        getPipelineStatus: (id, h) => RB('GET', `${DG}/pipelines/${id}/status`, null, h), deletePipelineById: (id, h) => RB('DELETE', `${DG}/pipelines/${id}`, null, h) },
      VectorApi: { createCollection: (b, h) => RB('POST', DG + '/vector/collections', b, h), getAllCollections: (q, h) => RB('GET', DG + '/vector/collections', null, h), getCollectionById: (id, h) => RB('GET', `${DG}/vector/collections/${id}`, null, h),
        createDocuments: (id, b, h) => RB('POST', `${DG}/vector/collections/${id}/documents`, b, h), getAllDocuments: (id, q, h) => RB('GET', `${DG}/vector/collections/${id}/documents`, null, h), search: (b, h) => RB('POST', DG + '/vector/search', b, h),
        deleteCollectionById: (id, h) => RB('DELETE', `${DG}/vector/collections/${id}`, null, h) },
      RetrievalApi: { getDataRepositories: (q, h) => RB('GET', DG + '/retrieval/dataRepositories', null, h), getDataRepositoryById: (id, h) => RB('GET', `${DG}/retrieval/dataRepositories/${id}`, null, h), search: (b, h) => RB('POST', DG + '/retrieval/search', b, h) },
    };
    // prompt templates and stored orchestration configurations; a version of an entry is found with scenario, version and name
    const [TPL, OCF] = [['', 'promptTemplates'], ['/registry/v2', 'orchestrationConfigs']].map(([base, kind]) => ({ all: `${base || '/lm'}/${kind}`, of: (s, v, n, what) => `${base || '/lm'}/scenarios/${[s, kind, n, 'versions', v].map(encodeURIComponent).join('/')}/${what}` }));
    const pr = {
      PromptTemplatesApi: { listPromptTemplates: (q, h) => RB('GET', TPL.all + qs(q), null, h), createUpdatePromptTemplate: (b, h) => RB('POST', TPL.all, b, h), getPromptTemplateByUuid: (id, h) => RB('GET', `${TPL.all}/${id}`, null, h), deletePromptTemplate: (id, h) => RB('DELETE', `${TPL.all}/${id}`, null, h),
        listPromptTemplateHistory: (scenario, version, name, h) => RB('GET', TPL.of(scenario, version, name, 'history'), null, h), exportPromptTemplate: (id, h) => RB('GET', `${TPL.all}/${id}/export`, null, h),
        parsePromptTemplateById: (id, b, q, h) => RB('POST', `${TPL.all}/${id}/substitution${qs(q)}`, b, h), parsePromptTemplateByNameVersion: (scenario, version, name, b, q, h) => RB('POST', TPL.of(scenario, version, name, 'substitution') + qs(q), b, h) },
      OrchestrationConfigsApi: { listOrchestrationConfigs: (q, h) => RB('GET', OCF.all + qs(q), null, h), createUpdateOrchestrationConfig: (b, h) => RB('POST', OCF.all, b, h), getOrchestrationConfigByUuid: (id, h) => RB('GET', `${OCF.all}/${id}`, null, h), deleteOrchestrationConfig: (id, h) => RB('DELETE', `${OCF.all}/${id}`, null, h),
        listOrchestrationConfigHistory: (scenario, version, name, h) => RB('GET', OCF.of(scenario, version, name, 'history'), null, h), exportOrchestrationConfig: (id, h) => RB('GET', `${OCF.all}/${id}/export`, null, h) },
    };
    // a RUNNING deployment of a scenario (and of a model) in the resource group, as the SDK resolves it: want = { id, exec, model, version }
    const findDep = (rg, scenario, want = {}) => {
      const q = call('GET', `/lm/deployments?scenarioId=${scenario}&status=RUNNING`, null, { 'AI-Resource-Group': rg }); const of = d => (((d.details || {}).resources || {}).backendDetails || {}).model || {};
      const ds = (q.resources || []).filter(d => (want.id ? d.id === want.id : (!want.exec || d.executableId === want.exec) && (!want.model || of(d).name === want.model) && (!want.version || of(d).version === want.version)));
      if (!ds.length) throw new Error(want.id ? `No deployment found with ID ${want.id} in resource group ${rg}.` : `No deployment matched the given criteria: ${J(Object.assign({ scenarioId: scenario }, want.exec ? { executableIds: [want.exec] } : {}, want.model ? { model: Object.assign({ name: want.model }, want.version ? { version: want.version } : {}) } : {}))}. Make sure the deployment is successful and it is the only deployment with the given criteria.`);
      return ds[0];
    };
    const urlOf = id => `${keyOf().serviceurls.AI_API_URL.replace(/\/$/, '')}/v2/inference/deployments/${id}`;
    // what a client of a model gets: the name, or { modelName, modelVersion, deploymentId, resourceGroup }
    const dest = m => { const o = typeof m === 'string' ? { modelName: m } : m || {}; if (!o.modelName && !o.deploymentId) throw new Error("The client needs a model: its name or { modelName, modelVersion, deploymentId, resourceGroup }."); return o; };
    const depOf = (m, exec) => { const o = dest(m); return o.deploymentId && !o.modelName ? { id: o.deploymentId } : findDep(o.resourceGroup || 'default', 'foundation-models', { id: o.deploymentId, exec, model: o.modelName, version: o.modelVersion }); };
    // model discovery and the way to a deployment (since version 2.19)
    Object.assign(ai, {
      listModels: async (o = {}) => (await ai.ScenarioApi.scenarioQueryModels(o.scenarioId || 'foundation-models', { 'AI-Resource-Group': o.resourceGroup || 'default' }).execute()).resources,
      filterFoundationModelsNonDeprecated: models => models.map(m => Object.assign({}, m, { versions: m.versions.filter(v => !v.deprecated) })).filter(m => m.versions.length),
      getFoundationModelLatestVersions: models => models.map(m => ({ model: m.model, executableId: m.executableId, latestVersions: m.versions.filter(v => v.isLatest) })),
      getFoundationModelDeploymentId: async (m, exec) => { await moment(); return depOf(m, exec).id; }, getFoundationModelDeploymentUrl: async (m, exec) => { await moment(); return urlOf(depOf(m, exec).id); },
      getOrchestrationDeploymentId: async (o = {}) => { await moment(); return findDep(o.resourceGroup || 'default', 'orchestration', { id: o.deploymentId }).id; }, getOrchestrationDeploymentUrl: async (o = {}) => { await moment(); return urlOf(findDep(o.resourceGroup || 'default', 'orchestration', { id: o.deploymentId }).id); },
    });
    const piece = n => () => new Promise(r => cx.setTimeout(r, Math.min(25, 2500 / Math.max(1, n)))); // the pieces of a streamed answer arrive one after the other
    const flow = (r, signal) => AIC.sdkStream(r, { signal, pause: piece(String(r.getContent() || '').split(/\s/).length) });
    const ent = e => typeof e === 'string' ? { type: e } : e;
    const orch = {
      OrchestrationClient: class OrchestrationClient {
        constructor(config, deploymentConfig, destination) { if (!config) throw new Error('The orchestration module configuration is required.'); this.config = config; this.dep = deploymentConfig || {}; this.dest = destination; }
        send(path, body) { const rg = this.dep.resourceGroup || 'default'; return call('POST', path, body, { 'AI-Resource-Group': rg }, `${urlOf(findDep(rg, 'orchestration', { id: this.dep.deploymentId }).id)}/v2`); }
        async chatCompletion(req, requestConfig) {
          const b = AIC.sdkBody(this.config, req); const first = [].concat((b.config || {}).modules || [])[0]; await moment((((first || {}).prompt_templating || {}).prompt || {}).tools); return AIC.sdkResponse(this.send('/completion', b));
        }
        async stream(req, signal) { return flow(await this.chatCompletion(req), signal); }
      },
      OrchestrationEmbeddingClient: class OrchestrationEmbeddingClient {
        constructor(config, deploymentConfig) { if (!(((config || {}).embeddings || {}).model || {}).name) throw new Error("The 'embeddings.model.name' property is required, for example { embeddings: { model: { name: 'text-embedding-3-small' } } }."); this.config = config; this.dep = deploymentConfig || {}; }
        async embed(req) { await moment(); return AIC.sdkEmbeddings(orch.OrchestrationClient.prototype.send.call(this, '/embeddings', AIC.sdkEmbedBody(this.config, req))); }
      },
      buildDpiMaskingProvider: (o = {}) => ({ type: 'sap_data_privacy_integration', method: o.method || 'anonymization', entities: (o.entities || []).map(ent), ...(o.allowlist ? { allowlist: o.allowlist } : {}), ...(o.mask_grounding_input ? { mask_grounding_input: o.mask_grounding_input } : {}) }),
      ...AIC.sdkFilters,
      buildTranslationConfig: (a, b) => { const o = typeof a === 'string' ? b : a; return { type: 'sap_document_translation', config: { ...(o.sourceLanguage ? { source_language: o.sourceLanguage } : {}), target_language: o.targetLanguage } }; },
      buildDocumentGroundingConfig: (o = {}) => ({ type: 'document_grounding_service', config: { placeholders: o.placeholders || (o.input_params ? { input: o.input_params, output: o.output_param } : undefined), filters: (o.filters || [{ data_repository_type: 'vector' }]).map(f => Object.assign({ data_repository_type: 'vector' }, f)), ...(o.metadata_params ? { metadata_params: o.metadata_params } : {}) } }),
      buildAzureContentFilter: o => AIC.sdkFilters.buildAzureContentSafetyFilter(o),
    };
    const fm = {
      AzureOpenAiChatClient: class AzureOpenAiChatClient {
        constructor(m) { this.m = dest(m); }
        async run(body) { await moment((body || {}).tools); return AIC.sdkChat(call('POST', '/chat/completions?api-version=2024-10-21', body, { 'AI-Resource-Group': this.m.resourceGroup || 'default' }, urlOf(depOf(this.m, 'azure-openai').id))); }
        async stream(body, signal) { return flow(await this.run(body), signal); }
      },
      AzureOpenAiEmbeddingClient: class AzureOpenAiEmbeddingClient {
        constructor(m) { this.m = dest(m); }
        async run(body) { await moment(); const data = call('POST', '/embeddings?api-version=2024-10-21', body, { 'AI-Resource-Group': this.m.resourceGroup || 'default' }, urlOf(depOf(this.m, 'azure-openai').id)); return AIC.sdkVectors(data); }
      },
    };
    // SAP RPT (@sap-ai-sdk/rpt): predict on a deployment of a sap-rpt model. The client has no default model since version 2.16
    const b64of = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const rpt = {
      RptClient: class RptClient {
        constructor(m) { this.o = dest(m); }
        base() { return urlOf(depOf(this.o, 'aicore-sap').id); }
        async predictWithoutSchema(data) { await moment(); return call('POST', '/predict', data, { 'AI-Resource-Group': this.o.resourceGroup || 'default' }, this.base()); }
        async predictWithSchema(schema, data) { await moment(); const ds = {}; (schema || []).forEach(c => { ds[c.name] = { dtype: c.dtype }; }); return call('POST', '/predict', Object.assign({}, data, { data_schema: ds }), { 'AI-Resource-Group': this.o.resourceGroup || 'default' }, this.base()); }
        async predictParquet(o = {}) { if (!o.file || typeof o.file.arrayBuffer !== 'function') throw new TypeError('predictParquet: file must be a Blob or File with the parquet content');
          const k = keyOf(); const url = this.base() + '/predict_parquet'; const b64 = await b64of(o.file);
          const body = { __multipart: [{ name: 'file', file: { name: o.file.name || 'data.parquet', type: o.file.type || 'application/vnd.apache.parquet', b64 } }, { name: 'prediction_config', value: J(o.prediction_config || {}) }].concat(o.index_column ? [{ name: 'index_column', value: o.index_column }] : []).concat(o.parse_data_types != null ? [{ name: 'parse_data_types', value: String(o.parse_data_types) }] : []) };
          const r = AIC.request({ method: 'POST', url, headers: { Authorization: 'Bearer ' + token(k), 'AI-Resource-Group': this.o.resourceGroup || 'default' }, body, via: 'js-sdk' });
          if (r.status >= 400 || !r.status) throw new ErrorWithCause(`Request failed with status code ${r.status}.`, { status: r.status, response: { status: r.status, data: r.body } }); return r.body; }
      },
    };
    return { '@sap-ai-sdk/ai-api': ai, '@sap-ai-sdk/document-grounding': dg, '@sap-ai-sdk/orchestration': orch, '@sap-ai-sdk/foundation-models': fm, '@sap-ai-sdk/rpt': rpt, '@sap-ai-sdk/prompt-registry': pr };
  }

  /* ---------- fetch ---------- */
  const STATUS = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
  const b64Of = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  // busy() tells the program that a request is on its way and returns the function for its end; agent is the name that the runtime sends
  BAS.fetcher = (sp, busy, agent) => async (input, init) => {
    const rq = input && typeof input === 'object' && !(input instanceof URL) && input.url ? input : null; const o = init || {}; const url = String(rq ? rq.url : input);
    let host; try { host = new URL(url); } catch (e) { throw Object.assign(new TypeError(`Failed to parse URL from ${url}`), { cause: Object.assign(new TypeError('Invalid URL'), { code: 'ERR_INVALID_URL', input: url }) }); }
    const method = String(o.method || (rq && rq.method) || 'GET').toUpperCase(); const h = new Headers(o.headers || (rq && rq.headers) || {}); const type = t => { if (!h.has('content-type')) h.set('content-type', t); }; if (!h.has('user-agent')) h.set('user-agent', agent || 'node');
    let body = o.body === undefined && rq && !/^(?:GET|HEAD)$/.test(method) ? await rq.text() : o.body; if (body == null) body = null; else if (/^(?:GET|HEAD)$/.test(method)) throw new TypeError('Request with GET/HEAD method cannot have body.');
    if (body instanceof URLSearchParams) { type('application/x-www-form-urlencoded;charset=UTF-8'); body = body.toString(); }
    else if (body instanceof FormData) { const l = []; for (const [name, v] of body.entries()) l.push(typeof v === 'string' ? { name, value: v } : { name, file: { name: v.name || 'blob', type: v.type || 'application/octet-stream', b64: b64Of(new Uint8Array(await v.arrayBuffer())) } }); h.set('content-type', 'multipart/form-data; boundary=----formdata-undici-0' + Math.random().toString().slice(2, 13)); body = { __multipart: l }; }
    else if (body instanceof Blob) body = await body.text(); else if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) body = new TextDecoder().decode(body); else if (body !== null) { body = String(body); type('text/plain;charset=UTF-8'); }
    const end = busy ? busy() : () => {}; let r;
    try { r = await BAS.http(sp, method, url, body, Object.fromEntries(h.entries())); } catch (e) {
      const why = String(e.message).replace(/^curl: \(\d+\) /, ''); if (/^400 Bad Request/.test(why)) r = { status: 400, headers: {}, body: 'Bad Request' };
      else {
        const cause = /resolve host/.test(why) ? withFrame(Object.assign(new Error(`getaddrinfo ENOTFOUND ${host.hostname}`), { errno: -3008, code: 'ENOTFOUND', syscall: 'getaddrinfo', hostname: host.hostname }), 'GetAddrInfoReqWrap.onlookupall [as oncomplete] (node:dns:122:26)')
          : withFrame(Object.assign(new Error(`connect ECONNREFUSED 127.0.0.1:${host.port || 443}`), { errno: -111, code: 'ECONNREFUSED', syscall: 'connect', address: '127.0.0.1', port: +host.port || 443 }), 'TCPConnectWrap.afterConnect [as oncomplete] (node:net:1611:16)');
        cause.stack = `${cause.name}: ${cause.message}`; const e2 = withFrame(new TypeError('fetch failed'), 'node:internal/deps/undici/undici:13510:13'); Object.defineProperty(e2, 'cause', { value: cause, writable: true, configurable: true }); throw e2;
      }
    } finally { end(); }
    const bin = r.body instanceof Uint8Array; const text = r.body == null ? '' : bin || typeof r.body === 'string' ? r.body : JSON.stringify(r.body); const rh = new Headers();
    Object.entries(r.headers || {}).forEach(([k, v]) => { try { rh.set(k, String(v)); } catch (e) { /* a value that a header cannot hold */ } }); if (!rh.has('content-type')) rh.set('content-type', bin ? 'application/octet-stream' : typeof r.body === 'string' ? 'text/plain' : 'application/json');
    const res = new Response(method === 'HEAD' || [204, 205, 304].includes(r.status) ? null : text, { status: r.status, statusText: STATUS[r.status] || '', headers: rh }); Object.defineProperty(res, 'url', { value: url }); return res;
  };

  /* ---------- the runtime: one per program run or notebook ---------- */
  // cx = { sp, cwd, env, out(text), err(text), deno: bool, timers: Map, dead: the program has ended or was stopped }
  function builtins(cx) {
    const P = p => FS.resolve(cx.cwd, String(p).replace(/^file:\/\//, ''));
    const enoent = (p, op) => Object.assign(new Error(`ENOENT: no such file or directory, ${op} '${p}'`), { code: 'ENOENT', errno: -2, syscall: op, path: p });
    const rd = (p, enc) => { const f = P(p); if (!FS.isFile(cx.sp, f)) throw enoent(p, 'open'); return cx.sp.fs[f]; };
    const wr = (p, d) => { const f = P(p); FS.write(cx.sp, f, typeof d === 'string' ? d : J(d)); cx.wrote = true; };
    const fsp = { readFile: async (p, e) => rd(p, e), writeFile: async (p, d) => wr(p, d), appendFile: async (p, d) => wr(p, (cx.sp.fs[P(p)] || '') + d), mkdir: async p => { FS.mkdir(cx.sp, P(p)); }, readdir: async p => FS.list(cx.sp, P(p)).map(([n]) => n),
      access: async p => { if (!FS.isFile(cx.sp, P(p)) && !FS.isDir(cx.sp, P(p))) throw enoent(p, 'access'); }, stat: async p => { const f = P(p); if (!FS.isFile(cx.sp, f) && !FS.isDir(cx.sp, f)) throw enoent(p, 'stat'); return { isFile: () => FS.isFile(cx.sp, f), isDirectory: () => !FS.isFile(cx.sp, f), size: (cx.sp.fs[f] || '').length }; }, unlink: async p => { delete cx.sp.fs[P(p)]; } };
    const fs = { readFileSync: rd, writeFileSync: wr, appendFileSync: (p, d) => wr(p, (cx.sp.fs[P(p)] || '') + d), existsSync: p => FS.isFile(cx.sp, P(p)) || FS.isDir(cx.sp, P(p)), mkdirSync: p => FS.mkdir(cx.sp, P(p)), readdirSync: p => FS.list(cx.sp, P(p)).map(([n]) => n), promises: fsp };
    const path = { join: (...a) => a.join('/').replace(/\/+/g, '/').split('/').reduce((o, x, i) => { if (x === '..') o.pop(); else if (x !== '.' || i === 0) o.push(x); return o; }, []).join('/') || '.', resolve: (...a) => a.reduce((b, x) => FS.resolve(b, x), cx.cwd), dirname: p => String(p).replace(/\/[^/]*$/, '') || '/',
      basename: (p, e) => { const b = String(p).split('/').pop(); return e && b.endsWith(e) ? b.slice(0, -e.length) : b; }, extname: p => (/\.[^./]+$/.exec(String(p)) || [''])[0], sep: '/', delimiter: ':' };
    const dotenv = { config: (o = {}) => { const f = P(o.path || '.env'); if (!FS.isFile(cx.sp, f)) return { error: enoent(f, 'open') }; const parsed = parseEnv(cx.sp.fs[f]); Object.entries(parsed).forEach(([k, v]) => { if (o.override || cx.env[k] === undefined) cx.env[k] = v; }); if (!o.quiet) cx.out(`[dotenv@17.2.3] injecting env (${Object.keys(parsed).length}) from ${o.path || '.env'} -- tip: ⚙️  write to custom object with { processEnv: myObject }`); return { parsed }; }, parse: parseEnv };
    const util = { inspect: (v, o) => inspect(v, o), format: (...a) => fmt(a), promisify: f => (...a) => new Promise((res, rej) => f(...a, (e, r) => e ? rej(e) : res(r))) };
    // http: createServer(handler).listen(port): the server answers previews and curl on localhost:<port> (BAS.RT), or a
    // Cloud Foundry route when the app runs after cf push (cx.onListen)
    const http = { STATUS_CODES: STATUS,
      createServer: (o, h) => { const handler = typeof o === 'function' ? o : h; const srv = { listening: false, on: () => srv, address: () => ({ port: srv.port }),
        listen: (...args) => { const port = Number(typeof args[0] === 'object' && args[0] ? args[0].port : args[0]) || 0; const done = args.find(x => typeof x === 'function'); srv.port = port || 3000; srv.listening = true;
          const handle = (method, url, data, headers) => new Promise(resolve => { const rh = {}; let body = ''; let ended = false;
            const res = { statusCode: 200, statusMessage: '', setHeader: (k, v) => { rh[String(k).toLowerCase()] = String(v); return res; }, getHeader: k => rh[String(k).toLowerCase()], removeHeader: k => { delete rh[String(k).toLowerCase()]; },
              writeHead: (c, m, hh) => { res.statusCode = c; const x = typeof m === 'object' ? m : hh; Object.entries(x || {}).forEach(([k, v]) => { rh[k.toLowerCase()] = String(v); }); return res; },
              write: d => { body += d == null ? '' : String(d); return true; }, end: d => { if (ended) return; ended = true; if (d != null) body += String(d); let b = body; if (/json/.test(rh['content-type'] || '')) { try { b = JSON.parse(body); } catch (e) { /* text */ } } resolve({ status: res.statusCode, headers: Object.assign({ 'content-type': 'text/plain' }, rh), body: b }); } };
            const raw = data == null ? '' : typeof data === 'string' ? data : JSON.stringify(data); const ls = {};
            const req = { method, url, headers: Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])), on: (ev, f) => { ls[ev] = f; if (ev === 'end') Promise.resolve().then(() => { if (ls.data && raw) ls.data(raw); f(); }); return req; }, setEncoding: () => req };
            try { handler(req, res); } catch (e) { cx.err(String(e.stack || e)); resolve({ status: 500, headers: { 'content-type': 'text/plain' }, body: 'Internal Server Error' }); }
            setTimeout(() => { if (!ended) resolve({ status: 504, headers: { 'content-type': 'text/plain' }, body: 'Gateway Timeout: the handler did not call res.end()' }); }, 8000); });
          if (cx.onListen) cx.onListen(srv.port, handle);
          else { const key = `${cx.sp.id}:${srv.port}`; if (BAS.RT[key]) { cx.fail(Object.assign(new Error(`listen EADDRINUSE: address already in use :::${srv.port}`), { code: 'EADDRINUSE' })); return srv; }
            BAS.RT[key] = { id: key, port: srv.port, root: cx.cwd, profile: 'node', handle }; (cx.servers = cx.servers || []).push(key); cx.timers.set('srv:' + srv.port, 's'); }
          if (window.PR) PR.emit('node-listen', { port: srv.port, cwd: cx.cwd, cf: !!cx.onListen }); if (done) Promise.resolve().then(done); return srv; },
        close: f => { const key = `${cx.sp.id}:${srv.port}`; if (BAS.RT[key] && BAS.RT[key].handle) delete BAS.RT[key]; cx.timers.delete('srv:' + srv.port); srv.listening = false; if (f) f(); return srv; } }; return srv; } };
    return { http, 'node:http': http, buffer: { Buffer }, 'fs/promises': fsp, fs, path, dotenv, 'dotenv/config': (dotenv.config({ quiet: true }), dotenv), util, process: cx.process, os: { EOL: '\n', platform: () => 'linux', homedir: () => HOME, tmpdir: () => '/tmp' }, events: { EventEmitter: class EventEmitter { on() { return this; } emit() { return false; } } } };
  }
  // a text as it is, without a line end added: an output that can do that has a function part()
  const write = (to, s) => { const x = typeof s === 'string' ? s : new TextDecoder().decode(s); if (to.part) to.part(x); else to(x.replace(/\n$/, '')); };
  function makeCx(sp, cwd, io, deno) {
    const cx = { sp, cwd, out: io.out, err: io.err, deno, timers: new Map(), cache: {}, env: { HOME, USER: 'user', PATH: '/usr/local/bin:/usr/bin:/bin', SHELL: '/bin/bash', NODE_ENV: undefined } };
    // the SAP Cloud SDK for AI loads .env from the working directory with dotenv
    const envf = FS.resolve(cwd, '.env'); if (FS.isFile(sp, envf)) Object.assign(cx.env, Object.fromEntries(Object.entries(parseEnv(sp.fs[envf])).filter(([k]) => cx.env[k] === undefined)));
    cx.process = { env: cx.env, argv: ['/usr/local/bin/node'], cwd: () => cx.cwd, chdir: d => { cx.cwd = FS.resolve(cx.cwd, d); }, platform: 'linux', version: NODEV, versions: { node: NODEV.slice(1) }, exit: c => { throw Object.assign(new Error('process.exit'), { exitCode: c || 0 }); }, exitCode: 0,
      stdout: { write: s => { write(cx.out, s); return true; }, isTTY: false }, stderr: { write: s => { write(cx.err, s); return true; }, isTTY: false }, on: () => cx.process, nextTick: (f, ...a) => Promise.resolve().then(() => f(...a)), hrtime: Object.assign(() => [0, 0], { bigint: () => BigInt(Math.round(performance.now() * 1e6)) }) };
    cx.console = BAS.consoleOf(cx.out, cx.err);
    // timers the program starts keep it alive, as in Node.js. After its end nothing of it goes on: no timer fires any more, and no request comes back
    const never = new Promise(() => {}); const live = p => p.then(v => (cx.dead ? never : v), e => (cx.dead ? never : Promise.reject(e)));
    cx.end = () => { cx.dead = true; (cx.servers || []).forEach(k => { delete BAS.RT[k]; }); cx.timers.forEach((k, id) => { clearTimeout(id); clearInterval(id); }); cx.timers.clear(); };
    cx.setTimeout = (f, ms, ...a) => { if (cx.dead) return 0; const id = setTimeout(() => { cx.timers.delete(id); try { f(...a); } catch (e) { cx.fail(e); } }, ms); cx.timers.set(id, 't'); return id; };
    cx.clearTimeout = id => { clearTimeout(id); cx.timers.delete(id); };
    cx.setInterval = (f, ms, ...a) => { if (cx.dead) return 0; const id = setInterval(() => { try { f(...a); } catch (e) { cx.fail(e); } }, Math.max(ms || 0, 10)); cx.timers.set(id, 'i'); return id; };
    cx.clearInterval = id => { clearInterval(id); cx.timers.delete(id); };
    cx.fail = e => { cx.uncaught = cx.uncaught || { e }; };
    cx.top = v => { if (v && typeof v.then === 'function') v.then(undefined, cx.fail); return v; };
    // a request on its way keeps the program alive too, and so does the moment in which it reads the answer
    let reqs = 0; const request = BAS.fetcher(sp, () => { const id = 'req:' + ++reqs; cx.timers.set(id, 'r'); return () => setTimeout(() => cx.timers.delete(id), 250); }, deno ? `Deno/${DENOV}` : 'node'); cx.fetch = (...a) => (cx.dead ? never : live(request(...a)));
    cx.builtins = builtins(cx); cx.sdk = null;
    const deno_out = to => ({ write: async u => { write(to, u); return u.length; }, writeSync: u => { write(to, u); return u.length; } });
    if (deno) cx.Deno = { stdout: deno_out(cx.out), stderr: deno_out(cx.err), version: { deno: DENOV, v8: '14.0.365.4', typescript: '5.9.2' }, cwd: () => cx.cwd, env: { get: k => cx.env[k], set: (k, v) => { cx.env[k] = v; }, toObject: () => Object.assign({}, cx.env) },
      readTextFile: async p => cx.builtins.fs.readFileSync(p), readTextFileSync: p => cx.builtins.fs.readFileSync(p), writeTextFile: async (p, d, o) => { const f = FS.resolve(cx.cwd, p); FS.write(sp, f, (o && o.append ? sp.fs[f] || '' : '') + d); }, writeTextFileSync: (p, d) => cx.builtins.fs.writeFileSync(p, d),
      readFile: async p => { const f = FS.resolve(cx.cwd, String(p)); if (!FS.isFile(sp, f)) throw Object.assign(new Error(`No such file or directory (os error 2): readfile '${p}'`), { name: 'NotFound' }); const v = sp.fs[f]; return BAS.isBin(v) ? BAS.binBytes(v) : new TextEncoder().encode(v); },
      stat: async p => { const f = FS.resolve(cx.cwd, String(p)); if (!FS.isFile(sp, f) && !FS.isDir(sp, f)) throw Object.assign(new Error(`No such file or directory (os error 2): stat '${p}'`), { name: 'NotFound' }); const v = sp.fs[f] || ''; return { isFile: FS.isFile(sp, f), isDirectory: !FS.isFile(sp, f), size: BAS.isBin(v) ? Math.floor((v.length - BAS.BIN.length) * 3 / 4) - ((v.match(/=+$/) || [''])[0].length) : new TextEncoder().encode(v).length, mtime: new Date() }; },
      readDir: async function* (p) { for (const [n, k] of FS.list(sp, FS.resolve(cx.cwd, p))) yield { name: n, isFile: k !== 'dir', isDirectory: k === 'dir' }; }, mkdir: async p => FS.mkdir(sp, FS.resolve(cx.cwd, p)), remove: async p => { delete sp.fs[FS.resolve(cx.cwd, p)]; }, exit: c => cx.process.exit(c), args: [] };
    return cx;
  }
  const NODE_BUILTIN = /^((node:)?(fs|fs\/promises|path|util|process|os|events|http|buffer|assert|assert\/strict)|node:test)$/;
  function requireFrom(cx, fromFile) {
    return name => {
      const n = String(name).replace(/^npm:/, '').replace(/^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+/, '$1'); // npm:@sap-ai-sdk/orchestration@2 -> @sap-ai-sdk/orchestration
      if (NODE_BUILTIN.test(n)) { const b = n.replace(/^node:/, ''); if (/^assert/.test(b) && !cx.builtins[b] && BAS.nodeAssert) cx.builtins[b] = BAS.nodeAssert(); return cx.builtins[b]; }
      if (/^jsr:|^https?:/.test(n)) throw new Error(`Module not found "${name}". MyBTP's dev space has no internet access for modules; use the npm packages of the SAP Cloud SDK for AI.`);
      if (/^\.{0,2}\//.test(n)) return loadFile(cx, FS.resolve(fromFile.replace(/\/[^/]*$/, ''), n));
      const pkg = n.startsWith('@') ? n.split('/').slice(0, 2).join('/') : n.split('/')[0];
      const known = ['dotenv', '@sap-ai-sdk/ai-api', '@sap-ai-sdk/orchestration', '@sap-ai-sdk/document-grounding', '@sap-ai-sdk/foundation-models', '@sap-ai-sdk/rpt', '@sap-ai-sdk/prompt-registry'];
      // an installed package: in node_modules of the nearest package.json (npm install), or any npm: import in the Deno kernel
      const root = FS.projectOf(cx.sp, fromFile) || FS.projectOf(cx.sp, cx.cwd + '/x');
      const inst = root && BAS.installedOf(cx.sp, root)[pkg];
      if (!inst && !(cx.deno && (/^npm:/.test(name) || known.includes(pkg) || pkg === '@sap-cloud-sdk/resilience'))) { const e = new Error(cx.deno ? `Could not find a matching package for 'npm:${pkg}' in the node_modules directory. Ensure you have all your JSR and npm dependencies listed in your deno.json or package.json, then run \`deno install\`. Alternatively, turn on auto-install by specifying \`"nodeModulesDir": "auto"\` in your deno.json file, or import it with the npm: prefix.` : `Cannot find module '${name}'\nRequire stack:\n- ${fromFile}`); e.code = 'MODULE_NOT_FOUND'; throw e; }
      if (BAS.nodeModules && BAS.nodeModules[pkg]) return BAS.nodeModules[pkg](cx, n); // @sap/cds and cds.test (bas-test.js), the MCP client (mcp-client.js)
      if (pkg === 'dotenv') return n === 'dotenv/config' ? cx.builtins['dotenv/config'] : cx.builtins.dotenv;
      if (known.includes(pkg)) { cx.sdk = cx.sdk || sdkOf(cx); return cx.sdk[pkg]; }
      if (pkg === 'xlsx') return xlsxOf();
      // @sap-cloud-sdk/resilience: the middleware options are accepted; MyBTP calls never time out or retry
      if (pkg === '@sap-cloud-sdk/resilience') return { resilience: (o = {}) => Object.assign(fn => fn, { options: o }) };
      if (pkg === '@sap-ai-sdk/langchain') throw new Error('@sap-ai-sdk/langchain is not available in MyBTP yet: use @sap-ai-sdk/orchestration or the Python LangChain classes in a notebook.');
      return {};
    };
  }
  // npm xlsx (SheetJS), the parts SAP's RPT-1 notebook uses: read, utils.sheet_to_json / json_to_sheet / sheet_to_csv.
  // MyBTP has no Excel parser: read() knows SAP's payment-delay-data.xlsx (by its content) and CSV text.
  function xlsxOf() {
    const fnv = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
    const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const fmtCell = v => v == null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v);
    const csvRows = t => { const r = (window.AIC && AIC.os && AIC.os.csv) ? AIC.os.csv(t) : t.split('\n').map(l => l.split(',')); const h = r.shift() || []; return { cols: h, rows: r.filter(x => x.some(v => v !== '')) }; };
    const read = (data, o = {}) => { const u = data instanceof Uint8Array ? data : data instanceof ArrayBuffer ? new Uint8Array(data) : typeof data === 'string' && o.type === 'base64' ? Uint8Array.from(atob(data), c => c.charCodeAt(0)) : null;
      const D = window.RPT_DATA;
      if (u && D && fnv(toB64(u)) === D.xlsxHash) return { SheetNames: [D.sheet], Sheets: { [D.sheet]: { __cols: D.cols, __rows: D.rows } } };
      const text = typeof data === 'string' && o.type !== 'base64' ? data : u ? new TextDecoder().decode(u) : '';
      if (u && u[0] === 0x50 && u[1] === 0x4b) throw new Error("MyBTP's xlsx stand-in reads only SAP's payment-delay-data.xlsx of the RPT-1 tutorial (and CSV text); a real Excel parser runs in Node.js or Deno on your machine.");
      const c = csvRows(text); return { SheetNames: ['Sheet1'], Sheets: { Sheet1: { __cols: c.cols, __rows: c.rows } } }; };
    const utils = {
      sheet_to_json: (ws, o = {}) => { if (ws.__json) return ws.__json.map(r => Object.assign({}, r)); return ws.__rows.map(r => Object.fromEntries(ws.__cols.map((c, i) => { const v = r[i]; return [c, v == null || v === '' ? (o.defval !== undefined ? o.defval : undefined) : o.raw === false ? fmtCell(v) : v]; }).filter(([, v]) => v !== undefined))); },
      json_to_sheet: arr => ({ __json: arr }),
      sheet_to_csv: ws => { const rows = ws.__json || utils.sheet_to_json(ws, { raw: false, defval: '' }); const cols = [...new Set(rows.flatMap(r => Object.keys(r)))]; const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; return [cols.map(q).join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n'); },
    };
    return { read, readFile: () => { throw new Error('XLSX.readFile: use Deno.readFile and XLSX.read in MyBTP'); }, utils, __esModule: false };
  }
  function loadFile(cx, f0) {
    const f = [f0, f0 + '.ts', f0 + '.js', f0 + '.mjs', f0 + '/index.ts', f0 + '/index.js'].find(x => FS.isFile(cx.sp, x));
    if (!f) { const e = new Error(`Cannot find module '${f0}'`); e.code = 'MODULE_NOT_FOUND'; throw e; }
    if (cx.cache[f]) return cx.cache[f].exports;
    if (/\.json$/.test(f)) return JSON.parse(cx.sp.fs[f]);
    const module = { exports: {} }; cx.cache[f] = module;
    const code = watched(compile(cx.sp.fs[f], f));
    const G = cx.globals || {}; const fn = BAS.fileFn(['__top', 'require', 'module', 'exports', '__filename', '__dirname', 'console', 'process', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Deno', 'fetch', 'Buffer', ...Object.keys(G)], code, f, true);
    module.p = fn(cx.top, requireFrom(cx, f), module, module.exports, f, f.replace(/\/[^/]*$/, ''), cx.console, cx.process, cx.setTimeout, cx.clearTimeout, cx.setInterval, cx.clearInterval, cx.Deno, cx.fetch, Buffer, ...Object.values(G));
    return module.exports;
  }
  const errText = (e, f, kind, files) => {
    const at = BAS.frames(e); const p = at[0]; const src = p ? BAS.srcLine((files || {})[p.file], p) : ''; const mark = src && src + '\n';
    if (kind === 'deno' && !(e instanceof SyntaxError && e.file)) return e && e.code === 'MODULE_NOT_FOUND' ? `error: ${e.message}` : `error: Uncaught (in promise) ${e instanceof Error ? `${e.name}: ${e.message}` : inspect(e)}\n${mark}${at.map(x => x.text.replace(x.file, `file://${x.file}`)).join('\n')}${e && e.cause ? `\nCaused by: ${e.cause}` : ''}`;
    if (!(e instanceof Error)) return `${f}\n\n[UnhandledPromiseRejection: the promise was rejected with the reason ${inspect(e)}, and nothing catches it] {\n  code: 'ERR_UNHANDLED_REJECTION'\n}\n\nNode.js ${NODEV}`;
    if (e instanceof SyntaxError && e.file) return `${e.file}:${e.loc ? e.loc.line : 1}\n${mark || BAS.srcLine((files || {})[e.file], e.loc) + '\n'}\nSyntaxError: ${e.message}\n\nNode.js ${NODEV}`;
    if (e.code === 'MODULE_NOT_FOUND') return `node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: ${e.message}\n\nNode.js ${NODEV}`;
    return `${p ? `${p.file}:${p.line}` : f}\n${mark}\n${inspect(e)}\n\nNode.js ${NODEV}`;
  };

  // the programs of the terminal that run now: any other promise that fails while nobody waits for it ends its program too
  // (the browser reports it only for a page from a web server)
  const LIVE = new Set();
  window.addEventListener('unhandledrejection', e => {
    const cx = [...LIVE].pop(); const own = !(e.reason instanceof Error) || BAS.frames(e.reason).length || /bas-js\.js/.test(e.reason.stack || ''); if (!cx || !own) return;
    e.preventDefault(); cx.fail(e.reason);
  });

  BAS.sucrase = sucrase;
  // loads one file for the test runner: prep(cx) sets the globals and modules of the runner
  BAS.nodeRun = async (sp, cwd, file, io, prep) => { const cx = makeCx(sp, cwd, io, false); if (prep) prep(cx); await sucrase(); loadFile(cx, file); await cx.cache[file].p; if (cx.uncaught) throw cx.uncaught.e; return cx; };

  /* ---------- terminal: node, npx tsx, npx ts-node ---------- */
  function runFile(kind) {
    return (sp, t, a, io) => {
      if (kind === 'node' && BAS.runTests && a.includes('--test')) return BAS.runTests(sp, t, 'node', a.filter(x => x !== '--test'), io);
      // node -e 'code' and node -p 'expression'
      const ev = kind === 'node' ? a.findIndex(x => /^(-e|-p|-pe|--eval|--print)$/.test(x)) : -1;
      if (ev >= 0) { const f = `${t.cwd}/[eval].js`; const show = /p/.test(a[ev].replace('--eval', '')); sp.fs[f] = show ? `console.log(eval(${JSON.stringify(a[ev + 1] || '')}))` : a[ev + 1] || ''; const done = io.fin; let run; t.busy = { name: 'node', stop: () => { if (run) run.end(); t.busy = null; done(false); } };
        return BAS.nodeRun(sp, t.cwd, f, { out: io.out, err: io.errOut }, cx => { run = cx; }).then(() => true, e => { if (e && e.exitCode !== undefined) return !e.exitCode; io.errOut(errText(e, '[eval]', kind, sp.fs)); return false; }).then(ok => { delete sp.fs[f]; if (!t.busy) return; t.busy = null; done(ok); }); }
      // options stand in front of the file; some take the next word as their value
      const opts = []; let i0 = 0; while (i0 < a.length && /^-./.test(a[i0])) { const [name, v] = [a[i0].split('=')[0], a[i0].includes('=') ? a[i0].replace(/^[^=]*=/, '') : null]; const takes = v === null && /^(-r|--require|--import|--loader|--env-file|--env-file-if-exists|-C|--conditions|--config|-c)$/.test(name); opts.push([name, takes ? a[i0 + 1] : v]); i0 += takes ? 2 : 1; }
      const args = a.slice(i0); const file = args[0]; if (kind === 'node' && BAS.runTests && file && /['"]node:test['"]/.test(sp.fs[FS.resolve(t.cwd, file)] || '')) return BAS.runTests(sp, t, 'node', [file], io); // a file with node:test runs its tests
      if (!file) { io.out(kind === 'node' ? `Welcome to Node.js ${NODEV}.\nThe interactive REPL is not available in this practice dev space: run a file with node <file>.js.` : `tsx: run a TypeScript file: npx tsx <file>.ts`); return io.fin(); }
      const f = FS.resolve(t.cwd, file);
      if (!FS.isFile(sp, f)) { io.errOut(kind === 'node' ? `node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: Cannot find module '${f}'\n    at Module._resolveFilename (node:internal/modules/cjs/loader:1225:15) {\n  code: 'MODULE_NOT_FOUND',\n  requireStack: []\n}\n\nNode.js ${NODEV}` : kind === 'deno' ? `error: Module not found "file://${f}".` : `Error: Cannot find module '${f}'`); return io.fin(false); }
      if (kind === 'node' && /\.(ts|mts|cts)$/.test(f) && !opts.some(o => o[0] === '--experimental-strip-types')) { io.errOut(`node:internal/modules/esm/get_format:218\n  throw new ERR_UNKNOWN_FILE_EXTENSION(ext, filepath);\n        ^\n\nTypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts" for ${f}\n\nNode.js ${NODEV}\n\nRun TypeScript with npx tsx ${file}`); return io.fin(false); }
      if (!/^(node|deno)$/.test(kind)) { const root = FS.projectOf(sp, f); if (!(root && BAS.installedOf(sp, root)[kind])) io.out(`Need to install the following packages:\n${kind}@${kind === 'tsx' ? '4.20.6' : '10.9.2'}\nOk to proceed? (y) y\n`); }
      const lines = []; let ok = true; let over = false; let part = false; const keep = (s, open) => { const x = String(s); if (part && lines.length) lines[lines.length - 1] += x.replace(/\n$/, ''); else lines.push(x.replace(/\n$/, '')); part = open && !x.endsWith('\n'); };
      const say = to => Object.assign(s => { if (over) return; keep(s, false); to(s); }, { part: s => { if (over) return; keep(s, true); (to.part || to)(s); } });
      const cx = makeCx(sp, t.cwd, { out: say(io.out), err: say(io.errOut) }, kind === 'deno');
      const rest = args.slice(1); cx.process.argv = [kind === 'deno' ? '/usr/bin/deno' : '/usr/local/bin/node', f, ...rest]; if (cx.Deno) cx.Deno.args = rest; // node file.js <arguments>
      for (const [name, v] of opts.filter(o => /^--env-file/.test(o[0]))) { const ef = FS.resolve(t.cwd, v || '.env'); if (FS.isFile(sp, ef)) Object.assign(cx.env, parseEnv(sp.fs[ef])); else if (!/if-exists/.test(name)) { io.errOut(kind === 'deno' ? `Warning The environment file "${v || '.env'}" was not found.` : `node: ${v}: not found`); if (kind !== 'deno') { t.last = 9; return io.fin(false); } } }
      Object.assign(cx.env, t.env || {}, t.cmdEnv || {}); // exported variables win over .env
      // stopped: Ctrl+C or the time limit
      const finish = stopped => { if (over) return; over = true; clearTimeout(limit); LIVE.delete(cx); cx.end(); t.busy = null; if (stopped) { ok = false; t.last = stopped; } else if (ok && cx.process.exitCode) { ok = false; t.last = cx.process.exitCode & 255; } if (cx.wrote && BAS.refreshTree) BAS.refreshTree(sp); save(); emit(!!stopped); io.fin(ok); };
      const emit = stopped => { if (window.PR) PR.emit('js-run', { file: f, how: kind, code: (sp.fs[f] || '').slice(0, 3000), ok, stopped, out: lines.join('\n').slice(0, 1500) }); };
      LIVE.add(cx); t.busy = { name: kind, stop: () => { io.out('^C'); finish(130); } };
      // an endless loop must not go on unseen: a program that serves no port ends after two minutes
      const limit = setTimeout(() => { if (over || [...cx.timers.values()].includes('s')) return; io.errOut('Terminated: MyBTP stops a program after two minutes. In your own terminal it goes on until you press Ctrl+C.'); finish(143); }, 120000);
      const failed = e => { if (over) return; if (e && e.exitCode != null) ok = !e.exitCode; else { ok = false; io.errOut(errText(e, f, kind, sp.fs)); } if (!ok) t.last = (e && e.exitCode) & 255 || 1; finish(); };
      sucrase().then(() => {
        try { loadFile(cx, f); } catch (e) { return failed(e); }
        Promise.resolve(cx.cache[f] && cx.cache[f].p).then(() => setTimeout(wait, 20), failed);
      }, e => { ok = false; io.errOut(e.message); finish(); });
      // the program ends when its main code is done and no timer is left
      const wait = () => { if (over) return; if (cx.uncaught) return failed(cx.uncaught.e); if (!cx.timers.size) return finish(); setTimeout(wait, 100); };
    };
  }
  // a Node.js app pushed with cf push: runs its start file with PORT and VCAP_SERVICES; resolves with the request handler
  BAS.nodeServe = (files, root, main, env, log) => new Promise((resolve, reject) => {
    const fsp = { id: 'cfnode', fs: files }; const cx = makeCx(fsp, root, { out: log, err: log }, false); Object.assign(cx.env, env || {});
    let got = false; cx.onListen = (port, handle) => { got = true; resolve(handle); };
    sucrase().then(() => { try { loadFile(cx, FS.resolve(root, main)); } catch (e) { return reject(e); } Promise.resolve(cx.cache[FS.resolve(root, main)] && cx.cache[FS.resolve(root, main)].p).then(() => setTimeout(() => { if (!got) reject(new Error('The app did not listen on $PORT')); }, 1500), reject); }, reject);
  });
  BAS.extCmd = BAS.extCmd || {};
  BAS.extCmd.node = runFile('node'); BAS.extCmd.tsx = runFile('tsx'); BAS.extCmd['ts-node'] = runFile('ts-node');
  BAS.extCmd.deno = (sp, t, a, io) => { if (a[0] === '--version' || a[0] === '-v') { io.out(`deno ${DENOV} (stable, release, x86_64-unknown-linux-gnu)\nv8 14.0.365.4\ntypescript 5.9.2`); return io.fin(); } if (a[0] === 'jupyter') { io.out(a.includes('--install') ? '✅ Deno kernelspec installed successfully at /home/user/.local/share/jupyter/kernels/deno.' : 'Deno kernel: deno jupyter --install'); return io.fin(); } if (a[0] === 'run') return runFile('deno')(sp, t, a.slice(1), io); io.out('Usage: deno run <file>.ts | deno jupyter --install'); return io.fin(); };

  /* ---------- the Deno kernel for notebooks ---------- */
  // top-level names a cell declares, so the next cells see them (like Deno's REPL)
  function topNames(code) {
    const names = new Set(); let d = 0; let i = 0; const n = code.length;
    while (i < n) {
      const c = code[i];
      if (c === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
      if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { const q = c; i++; while (i < n && code[i] !== q) { if (code[i] === '\\') i++; i++; } i++; continue; }
      if (c === '{' || c === '(' || c === '[') { d++; i++; continue; } if (c === '}' || c === ')' || c === ']') { d--; i++; continue; }
      if (d === 0 && /[A-Za-z_$]/.test(c) && !/[\w$]/.test(code[i - 1] || '')) {
        const m = /^(?:export\s+)?(?:(const|let|var)\s+([\s\S]*?)(?==|;|\n|$)|(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*))/.exec(code.slice(i, i + 400));
        if (m) { if (m[2]) { const decl = m[2].replace(/:[^=,{}]*$/, ''); (decl.match(/[A-Za-z_$][\w$]*/g) || []).forEach(x => { if (!/^(as|of|in)$/.test(x)) names.add(x); }); } if (m[3]) names.add(m[3]); if (m[4]) names.add(m[4]); i += m[0].length; continue; }
        const w = /^[\w$]+/.exec(code.slice(i)); i += w[0].length; continue;
      }
      i++;
    }
    return [...names];
  }
  const NB = BAS.jsKernel = { ctx: {} };
  NB.reset = key => { delete NB.ctx[key]; };
  NB.vars = key => { const k = NB.ctx[key]; if (!k) return []; return Object.entries(k.G).filter(([n]) => !/^_/.test(n)).map(([n, v]) => [n, Array.isArray(v) ? 'Array' : v === null ? 'null' : typeof v === 'object' ? (v.constructor && v.constructor.name) || 'Object' : typeof v, Array.isArray(v) ? String(v.length) : typeof v === 'string' ? String(v.length) : '', inspect(v, 1).slice(0, 80)]); };
  const AsyncFunctionCtor = Object.getPrototypeOf(async function () {}).constructor;
  NB.run = async (sp, path, src, out) => {
    await sucrase();
    const key = sp.id + ':' + path; const dir = path.replace(/\/[^/]*$/, '');
    const put = name => Object.assign(s => k.out(name, s), { part: s => k.out(name, s, true) }); const k = NB.ctx[key] = NB.ctx[key] || { G: {}, n: 0, cx: makeCx(sp, dir, { out: put('stdout'), err: put('stderr') }, true) };
    k.out = out; k.cx.cwd = dir; const n = ++k.n;
    const prev = Object.keys(k.G);
    let code;
    try { code = compile(src, `Cell In[${n}]`, true); } catch (e) { return { n, error: { ename: 'SyntaxError', evalue: e.message, traceback: [`Cell In[${n}]${e.loc ? ':' + e.loc.line : ''}`] } }; }
    // names of earlier cells come in through G and go back after the run; the cell's own top-level names are added
    const own = topNames(code);
    const inNames = prev.filter(x => !own.includes(x));
    const outNames = own;
    const body = `let {${inNames.join(', ')}} = __G;\ntry {\n${code}\n;${outNames.map(x => `try { __G[${J(x)}] = ${x}; } catch (__e) {}`).join(' ')}\n} finally { ${inNames.map(x => `__G[${J(x)}] = ${x};`).join(' ')} }`;
    const cx = k.cx;
    try {
      const fn = new AsyncFunctionCtor('__G', 'require', 'module', 'exports', 'console', 'process', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Deno', 'fetch', 'Buffer', '__filename', '__dirname', body);
      await fn(k.G, requireFrom(cx, path), { exports: {} }, {}, cx.console, cx.process, cx.setTimeout, cx.clearTimeout, cx.setInterval, cx.clearInterval, cx.Deno, cx.fetch, Buffer, path, dir);
      // let timers of the cell finish (polling loops), at most two minutes
      const t0 = performance.now(); while (cx.timers.size && performance.now() - t0 < 120000) await new Promise(r => setTimeout(r, 100));
      if (cx.uncaught) { const { e } = cx.uncaught; cx.uncaught = null; throw e; }
      if (cx.wrote && BAS.refreshTree) { BAS.refreshTree(sp); cx.wrote = false; }
      return { n };
    } catch (e) {
      const name = e && e.name || 'Error';
      return { n, error: { ename: name === 'ErrorWithCause' ? 'ErrorWithCause' : name, evalue: e && e.message || String(e), traceback: [`Uncaught ${name}: ${e && e.message || e}`, ...(e && e.cause ? [`  [cause]: ${inspect(e.cause, { indent: 2 })}`] : []), `    at Cell In[${n}]`] } };
    }
  };
})();
