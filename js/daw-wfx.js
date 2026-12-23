/* SAP Document AI workspace: the workflow expressions language and the workflow runtime (executions).
   Sources: SAP Help pages Expressions Language, Reserved Keywords, Workflow Nodes and Their Functions, Extraction, Condition, Email Split, For-Each,
   Pagewise PDF Split, External Call, Extraction Result, Document Status, Delete Document, Configure Workflow Parameters, Extension Workflows, Executions. */
(function () {
  const X = DAW.wfx = {};
  X.RESERVED = 'Array abstract apply arguments as async await Boolean boolean break byte call case catch char class condition const continue Date debugger decodeURI decodeURIComponent default delete div do double Error EvalError else encodeURI encodeURIComponent enum escape eval export extends Float32Array Float64Array Function false fileId final finally float for from function Generator GeneratorFunction goto history Infinity Int16Array Int32Array Int8Array InternalError Intl Iterator if implements import in instanceof int interface isFinite isNaN item JSON let location long loopCounter Map Math mod NaN Number navigator nrOfInstances null Object of ParallelArray Promise Proxy package parseFloat parentId parseInt plus private protected public RangeError ReferenceError Reflect Regexp return SAP Set String Symbol SyntaxError sap screen short static super synchronized TypeError this throw throws transient true try typeof URIError Uint16Array Uint32Array Uint8Array Uint8ClampedArray undefined unescape var void volatile WeakMap WeakSet while window with yield start'.split(' ');

  /* ---------- parser ---------- */
  function lex(src) {
    const t = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"' || c === "'") { let j = i + 1; let s = ''; while (j < src.length && src[j] !== c) { if (src[j] === '\\' && j + 1 < src.length) { s += src[j + 1]; j += 2; continue; } s += src[j++]; } if (j >= src.length) throw new Error('A string is not closed'); t.push({ k: 'str', v: s }); i = j + 1; continue; }
      if (/[0-9]/.test(c)) { let j = i; while (j < src.length && /[0-9.]/.test(src[j])) j++; t.push({ k: 'num', v: parseFloat(src.slice(i, j)) }); i = j; continue; }
      if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j++; t.push({ k: 'id', v: src.slice(i, j) }); i = j; continue; }
      const two = src.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('<>!().,[]'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
      throw new Error(`Unexpected character "${c}"`);
    }
    return t;
  }
  function parse(src) {
    const t = lex(src); let p = 0;
    const peek = v => t[p] && t[p].k === 'op' && t[p].v === v;
    const eat = v => { if (!peek(v)) throw new Error(`Expected "${v}"${t[p] ? ` near "${t[p].v}"` : ' at the end'}`); p++; };
    const bin = (next, ops) => () => { let l = next(); while (t[p] && t[p].k === 'op' && ops.includes(t[p].v)) { const op = t[p++].v; l = { k: 'bin', op, l, r: next() }; } return l; };
    const primary = () => {
      const x = t[p++]; if (!x) throw new Error('The expression ends too early');
      if (x.k === 'str' || x.k === 'num') return { k: 'lit', v: x.v };
      if (x.k === 'id') return x.v === 'true' ? { k: 'lit', v: true } : x.v === 'false' ? { k: 'lit', v: false } : x.v === 'null' ? { k: 'lit', v: null } : { k: 'id', v: x.v };
      if (x.k === 'op' && x.v === '(') { const e = or(); eat(')'); return e; }
      throw new Error(`Unexpected "${x.v}"`);
    };
    const postfix = () => {
      let e = primary();
      for (;;) {
        if (peek('.')) { p++; const n = t[p++]; if (!n || n.k !== 'id') throw new Error('Expected a method or property name after "."'); e = { k: 'mem', o: e, n: n.v }; }
        else if (peek('(')) { p++; const args = []; if (!peek(')')) { args.push(or()); while (peek(',')) { p++; args.push(or()); } } eat(')'); e = { k: 'call', f: e, args }; }
        else if (peek('[')) { p++; const i = or(); eat(']'); e = { k: 'idx', o: e, i }; }
        else break;
      }
      return e;
    };
    const unary = () => peek('!') ? (p++, { k: 'not', e: unary() }) : postfix();
    const rel = bin(unary, ['<', '>', '<=', '>=']); const eq = bin(rel, ['==', '!=']); const and = bin(eq, ['&&']); const or = bin(and, ['||']);
    const e = or(); if (p < t.length) throw new Error(`Unexpected "${t[p].v}"`); return e;
  }
  X.parse = parse;
  X.check = src => { try { if (!String(src).trim()) return 'Enter an expression'; parse(src); return ''; } catch (e) { return e.message; } };

  /* ---------- values ---------- */
  const isW = v => v && typeof v === 'object' && v.__json !== undefined;
  const J = v => v !== null && typeof v === 'object' ? { __json: v, get: k => J(Array.isArray(v) ? undefined : v[k]), item: i => J(Array.isArray(v) ? v[i] : undefined), toString: () => JSON.stringify(v) } : v;
  const raw = v => isW(v) ? v.__json : v;
  const eqv = (a, b) => { a = raw(a); b = raw(b); if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b); if (typeof a === 'number' && typeof b === 'number') return a === b; return String(a) === String(b); };
  X.J = J; X.raw = raw;
  function ev(n, env) {
    switch (n.k) {
      case 'lit': return n.v;
      case 'id': { if (n.v in env) return env[n.v]; throw new Error(`Unknown identifier "${n.v}". Use the identifier of a node before this one, start, item, fileId or SAP`); }
      case 'mem': { const o = ev(n.o, env); if (o == null) throw new Error(`Can't read "${n.n}" of an empty value`); const v = o[n.n]; if (v === undefined) throw new Error(`"${n.n}" is not a method or property here`); return typeof v === 'function' ? v.bind(o) : v; }
      case 'call': { const f = ev(n.f, env); if (typeof f !== 'function') throw new Error('This is not a method'); return f(...n.args.map(a => ev(a, env))); }
      case 'idx': { const o = raw(ev(n.o, env)); const i = raw(ev(n.i, env)); if (!Array.isArray(o)) throw new Error('Only lists can be indexed with [ ]'); const el = o[i]; return el && typeof el === 'object' && typeof el.getName === 'function' ? el : J(el); }
      case 'not': return !raw(ev(n.e, env));
      case 'bin': {
        if (n.op === '&&') return !!raw(ev(n.l, env)) && !!raw(ev(n.r, env));
        if (n.op === '||') return !!raw(ev(n.l, env)) || !!raw(ev(n.r, env));
        const a = raw(ev(n.l, env)); const b = raw(ev(n.r, env));
        if (n.op === '==') return eqv(a, b); if (n.op === '!=') return !eqv(a, b);
        const na = +a; const nb = +b; return n.op === '<' ? na < nb : n.op === '>' ? na > nb : n.op === '<=' ? na <= nb : na >= nb;
      }
    }
    throw new Error('Invalid expression');
  }
  X.eval = (src, env) => ev(parse(src), env);
  // text templates: static text with ${expression}
  X.tmpl = (s, env) => String(s || '').replace(/\$\{((?:[^{}"']|"[^"]*"|'[^']*')*)\}/g, (m, e) => { const v = raw(X.eval(e, env)); return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); });

  /* ---------- files (the runtime keeps them per workspace) ---------- */
  const files = () => { const w = DAW.ws(); return (w.files = w.files || {}); };
  const KINDS = [['invoice', /invoice|rechnung|bill/i], ['purchase order', /\bpo[-_ ]?\d|purchase|order/i], ['payment advice', /payment|remit/i], ['delivery note', /deliver|dn[-_]\d/i]];
  X.kindOf = name => /\.eml$/i.test(name) ? 'email' : (KINDS.find(([, r]) => r.test(name)) || ['custom'])[0];
  X.addFile = o => { const f = Object.assign({ id: guid(), name: 'file', kind: X.kindOf(o.name || ''), size: 0.2 + Math.random(), pages: 1 + Math.floor(Math.random() * 3), at: now() }, o); files()[f.id] = f; return f; };
  X.file = id => files()[raw(id)];
  const mailOf = f => f && (f.mail || (f.kind === 'email' ? { from: 'sender@example.com', fromName: 'Sender', to: [{ name: 'Accounts Payable', address: 'ap@example.com' }], cc: [], subject: f.name.replace(/\.eml$/i, '').replace(/[_-]+/g, ' '), body: '', atts: [] } : null));
  const person = p => ({ getName: () => p ? p.name || '' : '', getAddress: () => p ? p.address || '' : '', toString: () => p ? `"${p.name}" <${p.address}>` : '' });
  const SAP = {
    EmailUtils: {
      getSubject: id => (mailOf(X.file(id)) || {}).subject || '',
      getMessageId: id => { const f = X.file(id); const m = mailOf(f); return m ? (m.msgId || (m.msgId = '<' + (f.id || '').slice(0, 8) + '@mail.example.com>')) : ''; },
      getChannelId: id => (X.file(id) || {}).channel || '',
      getFrom: id => { const m = mailOf(X.file(id)) || {}; return person(m.from ? { name: m.fromName || m.from.split('@')[0], address: m.from } : null); },
      getTo: id => ((mailOf(X.file(id)) || {}).to || []).map(person),
      getCc: id => ((mailOf(X.file(id)) || {}).cc || []).map(person),
      getNumberOfAttachments: id => ((mailOf(X.file(id)) || {}).atts || []).length,
    },
    FileUtils: {
      getFileName: id => (X.file(id) || {}).name || '',
      getFileSize: id => +(((X.file(id) || {}).size || 0).toFixed(2)),
      getPageCount: id => (X.file(id) || {}).pages || 1,
      isEmail: id => (X.file(id) || {}).kind === 'email',
      getExtension: id => (((X.file(id) || {}).name || '').split('.').pop() || '').toLowerCase(),
    },
    ListUtils: { size: l => { const a = raw(l); return Array.isArray(a) ? a.length : 0; }, toDelimitedString: (l, d) => (raw(l) || []).map(x => String(raw(x) == null ? '' : (x.toString ? x.toString() : x))).filter(Boolean).join(d) },
    StringUtils: {
      containsString: (s, x) => String(raw(s) ?? '').includes(String(raw(x))), containsPattern: (s, x) => new RegExp(String(raw(x))).test(String(raw(s) ?? '')),
      startsWith: (s, x) => String(raw(s) ?? '').startsWith(String(raw(x))), endsWith: (s, x) => String(raw(s) ?? '').endsWith(String(raw(x))),
      upperCase: s => String(raw(s) ?? '').toUpperCase(), lowerCase: s => String(raw(s) ?? '').toLowerCase(), substring: (s, a, b) => String(raw(s) ?? '').substring(a, b),
      replace: (s, a, b) => String(raw(s) ?? '').split(String(raw(a))).join(String(raw(b))), length: s => String(raw(s) ?? '').length,
      encodeUrl: s => encodeURIComponent(String(raw(s) ?? '')), escapeJson: s => JSON.stringify(String(raw(s) ?? '')).slice(1, -1),
    },
  };

  /* ---------- outputs of Extraction and Extraction Result nodes ---------- */
  function simple(d) {
    const s = DAW.schema(d.schema); const v = DAW.ver(s, d.ver); const res = d.res || { vals: {}, tabs: {} };
    // numbers as numbers, dates as YYYY-MM-DD, an empty field as null
    const val = (f, x) => (!x || x.v === '' || x.v == null ? null : f.type === 'number' && !isNaN(+x.v) ? +x.v : x.v);
    const rec = list => { const o = {}; list.forEach(e => { if (e.kind === 'field') o[e.name] = val(e, res.vals[e.id]); else if (e.kind === 'group') o[e.name] = rec(e.children); else o[e.name] = (res.tabs[e.id] || []).map(r => { const x = {}; e.children.filter(c => c.kind === 'field').forEach(f => { x[f.name] = val(f, r.cells[f.id]); }); return x; }); }); return o; };
    return v ? rec(v.entities) : {};
  }
  function fetchValue(d, path) {
    const s = DAW.schema(d.schema); const v = DAW.ver(s, d.ver); if (!v) return null; const res = d.res || { vals: {}, tabs: {} };
    const segs = String(path).match(/[A-Za-z0-9_]+(\(\d*\))?/g) || [];
    const all = []; DAW.walk(v.entities, e => all.push(e));
    const byName = n => all.find(e => e.name === n);
    const head = byName(segs[0] && segs[0].replace(/\(.*/, '')); if (!head) throw new Error(`fetchValue: no entity "${segs[0]}" in the schema ${s.name}`);
    const conf = segs[segs.length - 1] === 'confidence';
    if (head.kind === 'field') { const x = res.vals[head.id]; return x ? (conf ? +x.c.toFixed(3) : x.v) : null; }
    if (head.kind === 'table') {
      const rows = res.tabs[head.id] || []; let line = null; let occ = 1; let fname = null;
      segs.slice(1).forEach(sg => { const m = sg.match(/^(\w+)\((\d*)\)$/); if (m && m[1] === 'line') line = m[2] ? +m[2] : 1; else if (m && m[1] === 'occurrence') occ = +m[2] || 1; else if (sg !== 'confidence' && sg !== 'line') fname = sg; });
      const f = head.children.find(c => c.name === fname); if (!f) throw new Error(`fetchValue: no field "${fname}" in the table ${head.name}`);
      const row = line != null ? rows[line - 1] : rows.filter(r => r.cells[f.id] && r.cells[f.id].v !== '')[occ - 1];
      const x = row && row.cells[f.id]; return x ? (conf ? +x.c.toFixed(3) : x.v) : null;
    }
    return J(simple(d)[head.name]);
  }
  const docOut = (d, f) => ({ __doc: d.id,
    fetchValue: p => fetchValue(DAW.doc(d.id) || d, p), getDocumentId: () => d.id, getResult: () => J(DAW.doc(d.id) ? DAW.doc(d.id).res : d.res), getResultAsString: () => JSON.stringify((DAW.doc(d.id) || d).res || {}),
    getStatus: () => (DAW.doc(d.id) || d).status, getSchemaId: () => d.schema, getFileId: () => d.file || (f && f.id) || '', getSchemaVersionId: () => d.schema + '_v' + d.ver, getDocumentTypeId: () => d.type,
    getSimpleResult: () => J(simple(DAW.doc(d.id) || d)), getSimpleResultAsString: () => JSON.stringify(simple(DAW.doc(d.id) || d)), toString: () => d.id });
  X.docOut = docOut;
  const docIdOf = v => { if (v && v.__doc) return v.__doc; return String(raw(v) ?? ''); };

  /* ---------- runtime ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitFor = async (exec, cond, maxMs) => { const t0 = Date.now(); for (;;) { if (exec.cancel) throw new Error('CANCELED'); const r = cond(); if (r) return r; if (Date.now() - t0 > maxMs) return null; await sleep(400); } };
  const brief = v => { v = raw(v); if (v == null) return ''; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); return s.length > 140 ? s.slice(0, 137) + '…' : s; };
  X.count = nodes => nodes.reduce((n, x) => n + 1 + (x.body ? X.count(x.body) : 0) + (x.branches ? x.branches.reduce((m, b) => m + X.count(b.nodes), 0) + X.count(x.dflt || []) : 0), 0);
  async function runSeq(nodes, ctx, steps) {
    for (const n of nodes) {
      if (ctx.exec.cancel) throw new Error('CANCELED');
      const st = { id: n.id, ident: n.ident, kind: n.kind, label: n.label, at: now(), status: 'Running', in: {}, out: {} }; steps.push(st); ctx.save();
      await sleep(ctx.fast ? 0 : 450);
      try { await NODE[n.kind](n, ctx, st); st.status = 'Completed'; st.end = now(); }
      catch (e) { st.status = e.message === 'CANCELED' ? 'Canceled' : 'Failed'; st.end = now(); if (e.message !== 'CANCELED') st.error = e.message; throw e; }
      ctx.save();
    }
  }
  const fileArg = (n, ctx, st) => { const id = n.cfg.fileExpr ? docIdOf(X.eval(n.cfg.fileExpr, ctx.env())) : ctx.item != null ? ctx.item : ctx.start.file; st.in['File ID'] = id; const f = X.file(id); if (!f) throw new Error(`File ${id || '(empty)'} not found`); st.in.File = f.name; return f; };
  const NODE = {
    async extraction(n, ctx, st) {
      const f = fileArg(n, ctx, st); const [sid, vv] = String(n.cfg.sv || '').split('|'); const s = DAW.schema(sid); const v = s && DAW.ver(s, vv);
      if (!v) throw new Error('The schema version of this node no longer exists'); if (v.status !== 'ACTIVE') throw new Error(`The schema version ${s.name} (version ${v.v}) is inactive. Activate it first`);
      st.in['Schema Version'] = `${s.name} (version ${v.v})`;
      const input = {}; Object.entries(n.cfg.inputs || {}).forEach(([fid, x]) => { input[fid] = x.expr ? brief(X.eval(x.v, ctx.env())) : x.v; });
      const type = ['invoice', 'purchase order', 'payment advice', 'delivery note'].includes(f.kind) ? f.kind : s.doc;
      const d = DAW.newDoc({ name: f.name, type, schema: s.id, ver: v.v, size: Math.round(f.size * 1024 * 1024), input, kind: f.kind === 'email' || f.kind === 'body' ? 'email' : f.kind, channel: f.channel || '', exec: ctx.exec.id, by: ctx.exec.by, file: f.id });
      d.t0 = Date.now(); st.docs = [d.id]; ctx.save();
      // the node returns when the extraction is complete
      const done = await waitFor(ctx.exec, () => { const x = DAW.doc(d.id); return !x ? 'gone' : !['open', 'inProgress'].includes(x.status) || (x.status === 'inProgress' && x.res) ? 'ok' : null; }, 60000);
      const x = DAW.doc(d.id); if (!done || !x) throw new Error('The extraction did not finish');
      if (x.status === 'failed') throw new Error(`Extraction failed for ${f.name}`);
      st.out.Status = DAW.stText(x.status); ctx.out[n.ident] = docOut(x, f);
    },
    async condition(n, ctx, st) {
      for (const b of n.branches) {
        let r; try { r = raw(X.eval(b.expr, ctx.env())); } catch (e) { throw new Error(`Branch ${b.label || '(no label)'}: ${e.message}`); }
        st.in[`Branch ${b.label || '?'}`] = `${b.expr} → ${r === true ? 'true' : r === false ? 'false' : brief(r)}`;
        if (r === true) { st.out['Branch Taken'] = b.label || 'True'; st.sub = []; await runSeq(b.nodes, ctx, st.sub); return; }
      }
      st.out['Branch Taken'] = 'default'; st.sub = []; await runSeq(n.dflt || [], ctx, st.sub);
    },
    async emailSplit(n, ctx, st) {
      const f = fileArg(n, ctx, st); const level = +n.cfg.level || 1; const exts = (n.cfg.exts || '').split(',').map(x => x.trim().toLowerCase().replace(/^\./, '')).filter(Boolean);
      if (f.kind !== 'email') { st.out.Note = 'The file is not an email; it is passed on as it is'; const ids = [f.id]; ctx.out[n.ident] = { getFileIds: () => J(ids) }; st.out['File IDs'] = ids.length; return; }
      const ids = []; const walk = (m, lvl, base) => {
        if (n.cfg.bodies !== false) { const b = X.addFile({ name: base + '_body.txt', kind: 'email body', mail: m, parent: f.id, channel: f.channel }); ids.push(b.id); }
        (m.atts || []).forEach(a => { const nm = typeof a === 'string' ? a : a.name; const ext = nm.split('.').pop().toLowerCase();
          if (ext === 'eml' && lvl < level && a.mail) { walk(a.mail, lvl + 1, nm.replace(/\.eml$/i, '')); return; }
          if (exts.length && !exts.includes(ext)) return; const af = X.addFile({ name: nm, parent: f.id, channel: f.channel }); ids.push(af.id); });
      };
      walk(mailOf(f), 1, f.name.replace(/\.eml$/i, ''));
      ctx.out[n.ident] = { getFileIds: () => J(ids) }; st.out['File IDs'] = `${ids.length} file(s): ` + ids.map(id => X.file(id).name).join(', ');
    },
    async forEach(n, ctx, st) {
      let list; try { list = raw(X.eval(n.cfg.iter, ctx.env())); } catch (e) { throw new Error('Iterator Expression: ' + e.message); }
      if (!Array.isArray(list)) throw new Error('The iterator expression must return a list of file IDs');
      if (list.length > 100) throw new Error(`The loop has ${list.length} iterations; no more than 100 are allowed`);
      st.in.Iterator = n.cfg.iter; st.out.Iterations = list.length; st.iters = [];
      for (let i = 0; i < list.length; i++) { const it = { item: raw(list[i]), name: (X.file(raw(list[i])) || {}).name || raw(list[i]), steps: [] }; st.iters.push(it); const prev = ctx.item; ctx.item = it.item; try { await runSeq(n.body, ctx, it.steps); } finally { ctx.item = prev; } }
    },
    async pdfSplit(n, ctx, st) {
      const f = fileArg(n, ctx, st); if (!/\.pdf$/i.test(f.name)) throw new Error(`${f.name} is not a PDF file`);
      const ids = []; for (let i = 1; i <= (f.pages || 1); i++) ids.push(X.addFile({ name: f.name.replace(/\.pdf$/i, '') + `_page_${i}.pdf`, kind: f.kind, pages: 1, parent: f.id, channel: f.channel, size: f.size / (f.pages || 1) }).id);
      ctx.out[n.ident] = { getFileIds: () => J(ids) }; st.out['File IDs'] = `${ids.length} single-page PDF file(s)`;
    },
    async externalCall(n, ctx, st) {
      const c = DAW.ws().channels.find(x => x.id === n.cfg.ch); if (!c) throw new Error('Channel not found'); st.in.Channel = c.name;
      if (c.status !== 'Active') throw new Error(`Channel not found or inactive: ${c.name}`);
      const suffix = X.tmpl(n.cfg.suffix || '', ctx.env()); if (/[<>\\^`|]/.test(suffix)) throw new Error('Characters not permitted in URL suffix');
      const live = DAW.channelLive(c); const d = ((DAI.access().sa || {}).dests || []).find(x => x.name === c.dest); const url = String((d || c).url || '').replace(/\/$/, '') + suffix; st.in.URL = url; const method = st.in['HTTP Method'] = n.cfg.method || 'GET';
      let body = null; if (method === 'POST') { const txt = X.tmpl(n.cfg.payload || '', ctx.env()); try { body = txt ? JSON.parse(txt) : {}; } catch (e) { throw new Error('Invalid JSON in payload data: ' + e.message); } st.in.Payload = brief(body); }
      await sleep(ctx.fast ? 0 : 500);
      const real = live ? await DAW.channelCall(c, method, suffix, body === null ? undefined : body) : null;
      const log = (code, msg) => DAW.channelHistory(c, { ev: `External Call (${method})`, doc: ctx.exec.docId || '', docName: `Workflow ${ctx.wf.name}`, code, msg });
      if (real && real.err) { log(real.code, real.err); throw new Error(real.err); }
      // a made-up target system answers like a typical REST service
      const code = real ? real.code : /notfound|missing/i.test(url) ? 404 : 200;
      const resp = real ? (real.json !== undefined ? real.json : real.text) : code === 404 ? { error: { code: 'NOT_FOUND', message: 'No record found' } } : method === 'POST' ? Object.assign({ id: String(10000 + Math.floor(Math.random() * 89999)), received: true, timestamp: now() }, body && body.documentId ? { documentId: body.documentId } : {}) : { id: String(10000 + Math.floor(Math.random() * 89999)), exists: true, data: [{ name: 'Item A' }, { name: 'Item B' }], timestamp: now() };
      st.out['Status Code'] = code; st.out.Response = brief(resp);
      log(code, code < 300 ? 'OK' : real ? DAW.whyNot(real) : 'Not Found');
      const okCodes = (n.cfg.codes || '2xx').split(',').map(x => x.trim()).filter(Boolean);
      if (!okCodes.some(p => new RegExp('^' + p.replace(/x/gi, '\\d') + '$').test(String(code)))) throw new Error(`Status code mismatch: the external system returned ${code}; expected ${okCodes.join(',')}`);
      ctx.out[n.ident] = { getStatusCode: () => code, getResponseJson: () => J(resp) };
    },
    async extractionResult(n, ctx, st) {
      const id = docIdOf(X.eval(n.cfg.docExpr, ctx.env())); st.in['Document ID'] = id; let d = DAW.doc(id); if (!d) throw new Error(`Document ${id} not found`);
      if (ctx.wf.type !== 'Extension') {
        const want = n.cfg.wait || 'reviewNeeded'; st.in['Wait for Status'] = DAW.stText(want);
        const max = Math.min(8640, (+n.cfg.max || 1) * ({ minutes: 1, hours: 60, days: 1440 }[n.cfg.unit || 'hours'])) * 60000;
        const bad = ['rejected', 'obsolete'];
        const ok = await waitFor(ctx.exec, () => { const x = DAW.doc(id); if (!x) return 'gone'; if (bad.includes(x.status)) return 'bad'; if (want === 'confirmed' ? x.status === 'confirmed' : !['open', 'inProgress'].includes(x.status)) return 'ok'; if (!st.waiting) { st.waiting = true; st.out.Waiting = `Waiting for the status ${DAW.stText(want)}`; ctx.save(); } return null; }, want === 'confirmed' ? max : 60000);
        delete st.out.Waiting;
        if (!ok) throw new Error(`Timeout: the document did not reach the status ${DAW.stText(want)}`);
        if (ok === 'gone') throw new Error('The document was deleted');
        if (ok === 'bad' && n.cfg.failBad !== false) throw new Error(`EXTRACTION_FAILED: the document has the status ${DAW.stText(DAW.doc(id).status)}`);
        d = DAW.doc(id);
      }
      st.out.Status = DAW.stText(d.status); ctx.out[n.ident] = docOut(d);
    },
    async docStatus(n, ctx, st) {
      const id = docIdOf(X.eval(n.cfg.docExpr, ctx.env())); const d = DAW.doc(id); st.in['Document ID'] = id; if (!d) throw new Error(`Document ${id} not found`);
      const to = n.cfg.status; if (!to) throw new Error('No target document status');
      d.status = to; d.changed = now(); st.out['New Status'] = DAW.stText(to);
      if (to === 'rejected') { d.rejectReason = n.cfg.reason + (n.cfg.comment ? ': ' + X.tmpl(n.cfg.comment, ctx.env()) : ''); st.out['Rejection Reason'] = d.rejectReason; }
      if (to === 'confirmed') DAW.allCells(d.res || { vals: {}, tabs: {} }).forEach(c => { if (c.x.v !== '') c.x.c = 1; });
      d.msgs.unshift({ at: now(), type: 'Information', msg: `Status set to ${DAW.stText(to)} by the workflow ${ctx.wf.name}.`, code: 'WORKFLOW_STATUS', by: 'workflow' }); d.wfStatusSet = ctx.exec.id;
      if (DAW.notify) DAW.notify(d);
    },
    async deleteDoc(n, ctx, st) {
      const id = docIdOf(X.eval(n.cfg.docExpr, ctx.env())); const d = DAW.doc(id); st.in['Document ID'] = id; if (!d) throw new Error(`Document ${id} not found`);
      const w = DAW.ws(); const gone = n.cfg.delFile && d.file ? w.docs.filter(x => x.file === d.file) : [d];
      w.docs = w.docs.filter(x => !gone.includes(x)); if (n.cfg.delFile && d.file) delete files()[d.file];
      st.out.Deleted = gone.map(x => x.name).join(', ') + (n.cfg.delFile ? ' (and the file)' : '');
    },
  };
  X.NODE = NODE; X.SAP = SAP;

  // start a workflow execution; returns the execution at once and runs it in the background
  X.run = (wf, o) => {
    const w = DAW.ws(); const f = o.fileId ? X.file(o.fileId) : o.file ? X.addFile({ name: o.file, kind: o.kind === 'email' || /\.eml$/i.test(o.file) ? 'email' : undefined, mail: o.mail, channel: o.channel || '' }) : null;
    const ex = { id: guid(), wf: wf.id, wfName: wf.name, status: 'Scheduled', scheduled: now(), started: '', ended: '', file: f ? f.id : '', fileName: f ? f.name : '', params: o.params || {}, by: o.by || (o.channel ? 'channel' : o.docId ? 'SAP Document AI' : DAW.me()), channel: o.channel || '', docId: o.docId || '', phase: o.phase || '', steps: [], error: '' };
    w.execs.unshift(ex); if (w.execs.length > 300) w.execs.length = 300;
    const ctx = { wf, exec: ex, start: { file: f ? f.id : '' }, out: {}, item: null, fast: !!o.fast, save: () => { save(); DAW.ui.wfDirty = true; } };
    const start = { getInputParameter: name => { const p = (wf.params || []).find(x => x.name === raw(name)); const v = ex.params[raw(name)]; if (!p) throw new Error(`No workflow parameter "${raw(name)}"`); return p.type === 'Number' ? (v === '' || v == null ? null : +v) : p.type === 'Boolean' ? v === true || v === 'true' : v ?? ''; }, getDocumentId: () => ex.docId, getExtensionPhase: () => ex.phase, getFileId: () => ex.file };
    ctx.env = () => Object.assign({ SAP, start, fileId: ex.file, item: ctx.item }, ctx.out);
    (async () => {
      await sleep(o.fast ? 0 : 300); ex.status = 'Running'; ex.started = now(); ctx.save();
      try { await runSeq(wf.nodes, ctx, ex.steps); ex.status = 'Completed'; }
      catch (e) { ex.status = e.message === 'CANCELED' ? 'Canceled' : 'Failed'; ex.error = e.message === 'CANCELED' ? 'Canceled by ' + (ex.canceledBy || DAW.me()) : e.message; }
      ex.ended = now(); delete ex.cancel; ctx.save();
      if (o.done) o.done(ex);
    })();
    return ex;
  };
  // an execution can't survive a reload of the page (MyBTP runs in the browser)
  X.recover = () => { const w = DAW.ws(); let ch = false; (w.execs || []).forEach(e => { if (['Scheduled', 'Running'].includes(e.status) && !X.live[e.id]) { e.status = 'Failed'; e.error = 'Interrupted: the page was reloaded while the execution was running (MyBTP runs the workflow in your browser).'; e.ended = e.ended || now(); ch = true; } }); return ch; };
  X.live = {};
  const run0 = X.run; X.run = (wf, o) => { const ex = run0(wf, Object.assign({}, o, { done: e => { delete X.live[e.id]; if (o.done) o.done(e); } })); X.live[ex.id] = true; return ex; };
})();
