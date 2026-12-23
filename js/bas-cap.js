/* SAP Business Application Studio: a small runtime for CAP Node.js projects (practice).
   - CDS model: namespace, entities (with cuid/managed aspects, keys, defaults, Association/Composition, cds.Vector), services
     (projections, functions, actions, @path), CSV initial data in db/data/<namespace>-<Entity>.csv.
   - Server: OData V4 (service document, $metadata, entity sets with $top/$skip/$filter eq/$select/$orderby/$count,
     single entities, POST/PATCH/DELETE, functions and actions), the "Welcome to @sap/cds Server" index page.
   - Custom handlers in srv/*.js really run: require('@sap/cds') gives a small cds (ApplicationService, service.impl,
     SELECT/INSERT/UPDATE/DELETE, cds.log, cds.env), and the SAP Cloud SDK for AI packages @sap-ai-sdk/orchestration and
     @sap-ai-sdk/foundation-models are simulated against this account's SAP AI Core state (orchestration deployment,
     model catalog) and the practice model (FakeLLM).
   Sources: capire (cap.cloud.sap/docs: Getting Started, CDS, Serving OData, Providing Services, Hybrid Testing, Deploy to
   CF), SAP Cloud SDK for AI docs (sap.github.io/ai-sdk: Connecting to AI Core, Orchestration Chat Completion). */
'use strict';
(function () {
  const CAP = window.CAP = {};
  // comments become spaces, so positions stay the same; // and /* inside strings are text
  const strip = s => String(s || '').replace(/'(?:[^'\n]|'')*'|`[^`]*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, m => /^['`]/.test(m) ? m : m.replace(/[^\n]/g, ' '));
  const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase();
  // @path: '/x' is absolute, @path: 'x' and the default name are below /odata/v4
  CAP.svcPath = (name, path) => path && path.startsWith('/') ? path.replace(/\/$/, '') : '/odata/v4/' + (path || kebab(name.split('.').pop().replace(/Service$/, '') || name));
  class CdsErr extends Error { constructor(file, line, col, msg) { super(`${file}:${line}:${col}: ${msg}`); this.file = file; this.line = line; this.col = col; this.short = msg; } }
  CAP.CdsErr = CdsErr;
  const lineOf = (src, off) => { const pre = src.slice(0, off); return [pre.split('\n').length, off - pre.lastIndexOf('\n')]; };
  function block(src, open) { let d = 0; for (let i = open; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}') { d--; if (!d) return i; } } return -1; }
  const ASPECTS = {
    cuid: [{ name: 'ID', type: 'UUID', key: true }],
    managed: [{ name: 'createdAt', type: 'Timestamp' }, { name: 'createdBy', type: 'String(255)' }, { name: 'modifiedAt', type: 'Timestamp' }, { name: 'modifiedBy', type: 'String(255)' }],
    CodeList: [{ name: 'name', type: 'String(255)' }, { name: 'descr', type: 'String(1000)' }],
    temporal: [{ name: 'validFrom', type: 'Timestamp' }, { name: 'validTo', type: 'Timestamp' }],
  };
  const KNOWN = /^(cds\.)?(UUID|Boolean|Integer|Int16|Int32|Int64|UInt8|Decimal|Double|Date|Time|DateTime|Timestamp|String|LargeString|Binary|LargeBinary|Vector|Association|Composition|array|many|Map)\b/;
  // "many X" and "array of X" are lists of X
  const isMany = t => /^(many|array\s+of)\s/.test(String(t || '').trim()); const bareType = t => String(t || 'String').trim().replace(/^(many|array\s+of)\s+/, '').trim();
  // body: the elements between the braces, without annotations; els: the same elements with their annotations (CAP.scan)
  function fields(body, file, src, off, types, els) {
    const out = []; const re = /(?:(?:virtual|localized)\s+)?(key\s+)?(\w+)\s*:\s*([^;]+);/g; let m; body = body.replace(/\benum\s*\{[^}]*\}/g, x => x.replace(/[^\n]/g, ' '));
    while ((m = re.exec(body))) {
      let [, key, name, rest] = m; rest = rest.trim(); const el = (els || []).find(x => x.name === name);
      const def = /\s+default\s+(.+)$/i.exec(rest); if (def) rest = rest.slice(0, def.index).trim();
      const nn = /\s+not\s+null\s*$/i.test(rest); rest = rest.replace(/\s+not\s+null\s*$/i, '');
      const loc = /^localized\s+/.test(rest); if (loc) rest = rest.replace(/^localized\s+/, ''); const nokeys = /\{\s*\}$/.test(rest);
      const typeName = rest.split(/[\s(]/)[0];
      if (!KNOWN.test(rest) && !types[typeName] && !/^[A-Z]/.test(typeName)) { const [l, c] = lineOf(src, off + m.index + m[0].indexOf(rest)); throw new CdsErr(file, l, c, `No artifact has been found with name “${typeName}”`); }
      const cm = /^(?:sap\.common\.)?(Currency|Country|Language)$/.exec(rest); if (cm) { name = name + '_code'; rest = cm[1] === 'Currency' ? 'String(3)' : cm[1] === 'Country' ? 'String(3)' : 'String(14)'; }
      const f = { name, type: rest, key: !!key, nn }; if (loc) f.localized = true; if (el) { f.a = Object.assign({}, el.a); f.doc = el.doc; }
      if (def) f.def = def[1].trim().replace(/^#/, '').replace(/^'(.*)'$/, '$1'); // an enum symbol (#open) or a literal
      const as = /^(Association|Composition)\s+(?:to|of)\s+(?:many\s+|one\s+)?([\w.]+)/.exec(rest); if (as) { f.assoc = as[1]; f.target = as[2]; f.many = /\bmany\b/.test(rest); if (nokeys) f.nokeys = true; }
      const vec = /^(?:cds\.)?Vector\s*\(\s*(\d+)\s*\)/.exec(rest); if (vec) f.vec = +vec[1];
      out.push(f);
    }
    return out;
  }
  /* parse all .cds files of a project into a model */
  CAP.model = files => {
    const M = { entities: {}, services: {}, views: {}, ext: {}, extEnts: {}, errors: [], files: [] };
    const proj = (e, base, usings) => { const pe = { name: e.name, base, excl: e.excl || [], cols: e.cols || null, a: Object.assign({}, e.a), doc: e.doc, ea: {}, actions: Object.fromEntries((e.actions || []).map(o => [o.name, opOf(o)])) }; if (e.base) { const parts = e.base.split('.'); pe.base = usings[parts[0]] ? usings[parts[0]] + (parts.length > 1 ? '.' + parts.slice(1).join('.') : '') : e.base; if (e.where) pe.where = e.where; } return pe; };
    const cds = Object.keys(files).filter(f => /\.cds$/.test(f) && !/node_modules|\/gen\//.test(f)).sort((a, b) => (/\/db\//.test(b) - /\/db\//.test(a)) || a.localeCompare(b));
    const types = {}; const scans = []; const opOf = o => ({ kind: o.kind, name: o.name, params: o.params.map(x => ({ name: x.name, type: x.type, a: Object.assign({}, x.a), doc: x.doc })), returns: o.returns.replace(/^array\s+of\s+/, 'many '), a: Object.assign({}, o.a), doc: o.doc });
    cds.forEach(file => {
      const raw = files[file]; const X = CAP.scan(raw); const src = X.blank(strip(raw)); M.files.push(file);
      try {
        // brace balance
        let d = 0; for (let i = 0; i < src.length; i++) { if (src[i] === '{') d++; if (src[i] === '}') { d--; if (d < 0) { const [l, c] = lineOf(src, i); throw new CdsErr(file, l, c, 'Extraneous input “}”'); } } }
        if (d > 0) { const [l, c] = lineOf(src, src.length); throw new CdsErr(file, l, c, 'Missing “}” at end of file'); }
        const ns = (/^\s*namespace\s+([\w.]+)\s*;/m.exec(src) || [])[1] || '';
        const q = n => (ns ? ns + '.' : '') + n;
        const usings = {}; src.replace(/using\s*\{([^}]*)\}\s*from\s*'([^']+)'/g, (_, list, from) => { list.split(',').forEach(x => { const mm = /([\w.]+)(?:\s+as\s+(\w+))?/.exec(x.trim()); if (mm) usings[mm[2] || mm[1].split('.').pop()] = mm[1]; }); });
        src.replace(/using\s+([\w.]+)\s+as\s+(\w+)\s+from/g, (_, full, al) => { usings[al] = full; }); src.replace(/using\s+([\w.]+)\s+from/g, (_, full) => { usings[full.split('.').pop()] = full; }); scans.push({ X, usings });
        src.replace(/\btype\s+(\w+)\s*:\s*([^;{]+);/g, (_, n, t) => { types[n] = t.trim(); });
        src.replace(/\btype\s+(\w+)\s*:?\s*\{([^}]*)\}/g, (_, n, b) => { types[n] = 'struct'; M.types = M.types || {}; M.types[n] = b.split(';').map(x => x.trim()).filter(Boolean).map(x => { const [fn, ft] = x.split(':').map(y => y.trim()); return { name: fn, type: ft || 'String' }; }); });
        // services with their entities (projections, or entities defined in the service), actions and functions
        const svcRanges = [];
        X.defs.filter(d => d.kind === 'service' && d.open !== undefined).forEach(d => {
          svcRanges.push([d.s, d.close === undefined ? src.length : d.close]); const name = q(d.name);
          const S = M.services[name] = { name, short: d.name, path: '', file, line: d.line, entities: {}, ops: {}, a: Object.assign({}, d.a), doc: d.doc, mcp: false, agent: false };
          X.defs.filter(e => e.svc === d && !e.ent).forEach(e => {
            if (e.kind === 'action' || e.kind === 'function') { S.ops[e.name] = opOf(e); return; }
            if (e.kind !== 'entity') return;
            const pe = S.entities[e.name] = proj(e, name + '.' + e.name, usings);
            if (!e.base && e.open !== undefined) M.entities[pe.base] = { name: pe.base, short: e.name, ns: name, file, a: {}, doc: e.doc, fields: fields(src.slice(e.open + 1, e.close), file, src, e.open + 1, types, e.elements) };
          });
        });
        // entities outside services
        const entRe = /entity\s+(\w+)\s*(?::\s*([\w.,\s]+?))?\s*\{/g; let em;
        while ((em = entRe.exec(src))) {
          if (svcRanges.some(([a, b]) => em.index > a && em.index < b)) continue;
          const open = src.indexOf('{', em.index + em[0].length - 1); const close = block(src, open);
          const aspects = (em[2] || '').split(',').map(x => x.trim()).filter(Boolean);
          let fl = [];
          aspects.forEach(a => { const n = a.split('.').pop(); if (ASPECTS[n]) fl.push(...ASPECTS[n].map(x => ({ ...x }))); else if (!usings[n] && !M.entities[q(n)]) { const [l, c] = lineOf(src, em.index); throw new CdsErr(file, l, c, `No artifact has been found with name “${a}”`); } });
          const d = X.defs.find(x => x.kind === 'entity' && x.s === em.index) || { a: {}, doc: '', elements: [] };
          fl = fl.concat(fields(src.slice(open + 1, close), file, src, open + 1, types, d.elements));
          M.entities[q(em[1])] = { name: q(em[1]), short: em[1], ns, file, fields: fl, a: Object.assign({}, d.a), doc: d.doc };
        }
        // projections outside of services, for example an own view on an entity of an imported service
        X.defs.filter(d => d.kind === 'entity' && !d.svc && d.base).forEach(d => { M.views[q(d.name)] = Object.assign(proj(d, '', usings), { full: q(d.name), short: d.name, file }); });
      } catch (e) { M.errors.push(e instanceof CdsErr ? e : new CdsErr(file, 1, 1, e.message)); }
    });
    Object.keys(files).filter(f => /\/srv\/external\/[^/]+\.csn$/.test(f) && !/\/(node_modules|gen)\//.test(f) && files[f.replace(/csn$/, 'cds')] === undefined).forEach(f => { M.files.push(f); try { CAP.csn(M, f, files[f]); } catch (e) { M.errors.push(new CdsErr(f, 1, 1, e.message)); } });
    CAP.annotate(M, scans);
    Object.values(M.services).forEach(S => { S.path = CAP.svcPath(S.short, CAP.annoText(S.a.path)); ['mcp', 'agent'].forEach(k => { S[k] = S.a[k] !== undefined && S.a[k] !== false; }); });
    // resolve service projections; annotations of the base entity count too, own ones win
    const bind = (e, file) => {
      if (e.ent || e.lost) return; const by = n => l => l[n] || Object.values(l).find(x => x.short === n.split('.').pop() && x !== e); const find = by(e.base); const base = M.entities[e.base] || M.views[e.base] || find(M.entities) || find(M.views);
      if (!base) { e.lost = true; M.errors.push(new CdsErr(file, 1, 1, `No artifact has been found with name “${e.base}”`)); return; }
      if (!base.full) { e.ent = base; e.a = Object.assign({}, base.a, e.a); e.doc = e.doc || base.doc; return; }
      // a projection on a projection: its names lead to the elements of the entity behind both
      e.lost = true; bind(base, base.file); if (!base.ent) return; e.lost = false; const of = CAP.elementsOf(base).map(x => ({ ref: x.ref, as: x.name, a: x.f.a, doc: x.f.doc })); const own = (e.cols || []).filter(c => !c.all); const ref = n => (of.find(x => x.as === n) || { ref: n }).ref;
      e.cols = e.cols ? e.cols.flatMap(c => c.all ? of.filter(x => !own.some(y => y.as === x.as)) : of.some(x => x.as === c.ref) ? [Object.assign({}, c, { ref: ref(c.ref) })] : []) : of; e.where = [base.where, e.where && e.where.replace(/'(?:[^']|'')*'|[\w$.]+/g, w => (w[0] === "'" ? w : ref(w)))].filter(Boolean).map(w => `(${w})`).join(' and ') || undefined; e.ent = base.ent; e.a = Object.assign({}, base.a, e.a); e.doc = e.doc || base.doc;
    };
    Object.values(M.views).forEach(v => bind(v, v.file)); Object.values(M.services).forEach(S => Object.values(S.entities).forEach(e => bind(e, S.file)));
    CAP.setApart(M);
    // the structured types that the operations and elements of a service use, also inside of each other: its $metadata describes them
    Object.values(M.services).forEach(S => {
      S.types = {}; S.alias = types; const use = t => { const n = bareType(t).split('.').pop(); if (!M.types || !M.types[n] || S.types[n]) return; S.types[n] = M.types[n]; M.types[n].forEach(f => use(f.type)); };
      [...Object.values(S.ops), ...Object.values(S.entities).flatMap(e => Object.values(e.actions || {}))].forEach(o => { use(o.returns); o.params.forEach(p => use(p.type)); });
      Object.values(S.entities).forEach(e => ((e.ent || {}).fields || []).forEach(f => use(f.type)));
    });
    return M;
  };
  CAP.keyOf = ent => (ent.fields.find(f => f.key) || ent.fields[0] || { name: 'ID' }).name;
  CAP.keysOf = ent => { const l = ent.fields.filter(f => f.key).map(f => f.name); return l.length ? l : [CAP.keyOf(ent)]; };

  /* ---------- CSV ---------- */
  CAP.csv = text => {
    const lines = String(text || '').split(/\r?\n/).filter(l => l.trim()); if (!lines.length) return [];
    const sep = lines[0].includes(';') ? ';' : ',';
    const cells = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    const head = cells(lines[0]).map(h => h.trim());
    return lines.slice(1).map(l => { const c = cells(l); const o = {}; head.forEach((h, i) => { o[h] = c[i] === undefined ? null : c[i]; }); return o; });
  };
  const conv = (f, v) => { if (v === null || v === undefined || v === '') return v === '' && /String/.test(f.type) ? '' : null; if (/^(cds\.)?(Integer|Int\d+|UInt8)/.test(f.type)) return parseInt(v, 10); if (/^(cds\.)?(Decimal|Double)/.test(f.type)) return Number(v); if (/^(cds\.)?Boolean/.test(f.type)) return v === true || v === 'true'; return v; };

  /* ---------- database (in-memory, like sqlite :memory:) ---------- */
  CAP.db = (M, files, root, mocked = []) => {
    const D = {};
    Object.values(M.entities).concat(mocked).forEach(e => {
      const csvFile = Object.keys(files).find(f => f.startsWith(root + '/') && /\/(db|srv|external)\/(data|csv)\//.test(f) && (f.endsWith('/' + e.name.replace(/\.(?=[^.]*$)/, '-') + '.csv') || f.endsWith('/' + e.name.replace(/\./g, '-') + '.csv') || f.endsWith('/' + e.name + '.csv')));
      D[e.name] = csvFile ? CAP.csv(files[csvFile]).map(r => { const o = {}; e.fields.forEach(f => { if (f.assoc && !f.many) { const fk = f.name + '_' + 'ID'; if (r[fk] !== undefined) o[fk] = /^-?\d+$/.test(r[fk]) ? +r[fk] : r[fk]; } else if (!f.assoc) o[f.name] = r[f.name] !== undefined ? conv(f, r[f.name]) : dflt(f); }); if (e.fields.some(f => f.name === 'ID' && f.type === 'UUID') && !o.ID) o.ID = guid(); return o; }) : [];
      D[e.name]._csv = csvFile || null;
    });
    return D;
  };
  // the default value of an element, and all columns of a table
  const dflt = CAP.dflt = f => f.def === undefined ? null : conv(f, /^\$now$/i.test(f.def) ? new Date().toISOString() : f.def);
  CAP.columns = e => e.fields.filter(f => !f.many && !f.nokeys && !/\son\s/.test(f.assoc ? f.type : '')).map(f => f.assoc ? { name: f.name + '_ID', type: 'UUID', fk: f } : f);

  /* ---------- queries (cds.ql subset) ---------- */
  // columns(o => { o.ID, o.title.as('name'), o.items(i => { i.quantity }) }): the elements that the function touches, and the associations it follows
  const touched = fn => {
    const cols = []; const exp = {}; const rec = name => new Proxy(function () {}, { get: (_, k) => (k === 'as' ? a => { cols[cols.lastIndexOf(name)] = `${name} as ${a}`; } : undefined), apply: (_, me, [x]) => { cols.splice(cols.lastIndexOf(name), 1); exp[name] = typeof x === 'function' ? touched(x) : { cols: ['*'], exp: {} }; } });
    const add = k => { cols.push(k); return rec(k); }; fn(new Proxy(function () {}, { get: (_, k) => (typeof k === 'string' ? add(k) : undefined), apply: (_, me, [x]) => add(/^\.?\*$/.test([].concat(x)[0]) ? '*' : String([].concat(x)[0]))})); return { cols: cols.includes('*') ? ['*'] : cols, exp };
  };
  const listOf = v => `(${[].concat(v).map(x => CAP.lit(x)).join(', ')})`;
  class Query {
    constructor(kind, target) { this.kind = kind; this.target = target; this._where = null; this._cols = null; this._limit = null; this._order = null; this._one = false; }
    columns(...c) { if (typeof c[0] === 'function') { const t = touched(c[0]); this._cols = t.cols; this._exp = t.exp; return this; } if (c[0] && c[0].raw) c = c[0][0].split(','); this._cols = c.flat().map(x => typeof x === 'string' ? x.trim() : x && x.ref ? x.ref[0] + (x.as ? ` as ${x.as}` : '') : String(x)); return this; }
    // where`ID = ${x} and price > ${y}`, where({ ID: x }), where('ID = ?', x), where('ID =', x, 'and price >', y)
    where(w, ...vals) { if (Array.isArray(w) && w.raw) { this._raw = (this._raw ? this._raw + ' AND ' : '') + '(' + w.reduce((a, str, i) => a + str + (i < vals.length ? (/\bin\s*$/i.test(str) && Array.isArray(vals[i]) ? listOf(vals[i]) : CAP.lit(vals[i])) : ''), '') + ')'; return this; } if (typeof w === 'string' && vals.length && !w.includes('?')) { this._raw = (this._raw ? this._raw + ' AND ' : '') + '(' + [w, ...vals].map((x, i, l) => i % 2 ? (Array.isArray(x) && /\bin\s*$/i.test(l[i - 1]) ? listOf(x) : CAP.lit(x)) : x).join(' ') + ')'; return this; } if (typeof w === 'string' && /\(|\b(like|in|between|or)\b|[<>]/i.test(w)) { let k = 0; this._raw = (this._raw ? this._raw + ' AND ' : '') + '(' + w.replace(/\?/g, () => CAP.lit(vals[k++])) + ')'; return this; } if (typeof w === 'string') { const o = {}; const parts = w.split(/\s+and\s+/i); let k = 0; parts.forEach(p => { const mm = /(\w+)\s*=\s*(\?|'[^']*'|[\w.-]+)/.exec(p); if (mm) o[mm[1]] = mm[2] === '?' ? vals[k++] : mm[2].replace(/^'|'$/g, ''); }); this._where = Object.assign(this._where || {}, o); } else this._where = Object.assign(this._where || {}, w); return this; }
    limit(n, o) { this._limit = [n, o || 0]; return this; }
    and(...a) { return this.where(...a); }
    // orderBy('price desc'), orderBy({ price: 'desc' }), orderBy`price desc, title`
    orderBy(...o) { this._order = o.flatMap(x => x && x.raw ? x[0].split(',') : typeof x === 'string' ? x.split(/,(?![^(]*\))/) : Array.isArray(x) ? x : Object.entries(x || {}).map(([k, d]) => `${k} ${d}`)).map(x => String(x).trim()); return this; }
    entries(...e) { this._entries = e.flat(); return this; }
    with(d) { this._data = d; return this; }
    set(d) { this._data = d; return this; }
    // _exec: the service that this query belongs to, otherwise the database
    then(res, rej) { return Promise.resolve().then(() => (this._exec || Query.exec || (() => { throw new Error('No database connection'); }))(this)).then(res, rej); }
  }
  const tgt = t => typeof t === 'string' ? t : t && t.name ? (t._svc ? `${t._svc}.${t.name}` : t.name) : String(t); // an entity of a service keeps its service: DeskService.Tickets
  const byKey = (q, k) => k === undefined ? q : q.where(typeof k === 'object' && k !== null ? k : { ID: k }); const isEnt = t => !!t && typeof t === 'object' && !!t.name && !Array.isArray(t);
  const selFrom = (t, k, f) => { if (typeof k === 'function') { f = k; k = undefined; } const q = byKey(new Query('SELECT', tgt(t)), k); if (k !== undefined) q._one = true; return f === undefined ? q : q.columns(f); }; const oneFrom = (t, k, f) => { const q = selFrom(t, k, f); q._one = true; return q; };
  CAP.ql = {
    SELECT: Object.assign((...c) => isEnt(c[0]) ? selFrom(...c) : ({ from: (t, k) => selFrom(t, k).columns(...c) }), { from: selFrom, one: Object.assign((...c) => isEnt(c[0]) ? oneFrom(...c) : ({ from: (t, k) => oneFrom(t, k).columns(...c) }), { from: oneFrom }) }),
    INSERT: { into: t => new Query('INSERT', tgt(t)) },
    UPSERT: { into: t => new Query('UPSERT', tgt(t)) },
    UPDATE: Object.assign((t, k) => byKey(new Query('UPDATE', tgt(t)), k), { entity: (t, k) => byKey(new Query('UPDATE', tgt(t)), k) }),
    DELETE: Object.assign((t, k) => byKey(new Query('DELETE', tgt(t)), k), { from: (t, k) => byKey(new Query('DELETE', tgt(t)), k) }),
  };
  CAP.Query = Query;
  // one condition of where({ … }): a value, a list (in), or operators: { stock: { '>': 5 } }
  const OPS = { '=': (a, b) => String(a) === String(b), '==': (a, b) => String(a) === String(b), '!=': (a, b) => String(a) !== String(b), '<>': (a, b) => String(a) !== String(b), '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, in: (a, b) => [].concat(b).some(x => String(x) === String(a)), 'not in': (a, b) => ![].concat(b).some(x => String(x) === String(a)), like: (a, b) => new RegExp('^' + String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is').test(String(a)) };
  const isOps = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every(k => OPS[k]);
  const match = (r, w) => !w || Object.entries(w).every(([k, v]) => { const x = r[k] === undefined ? null : r[k]; return isOps(v) ? Object.entries(v).every(([o, y]) => x !== null && OPS[o](x, y)) : Array.isArray(v) ? OPS.in(x, v) : v === null ? x === null : String(x) === String(v); });
  // the chosen columns of a row: 'title', 'title as name'
  const pick = (r, cols) => { const o = {}; (cols && cols.length && cols[0] !== '*' ? cols : Object.keys(r)).forEach(c => { const m = /^(.+?)\s+as\s+(\w+)$/i.exec(c); const k = m ? m[1] : c; o[m ? m[2] : c] = r[k] === undefined ? null : r[k]; }); return o; };
  // new values of UPDATE: a value, or a change of the old one: { '+=': 1 }
  const change = v => v && typeof v === 'object' ? ['+=', '-='].find(k => k in v) : undefined;
  const namesOf = (base, pe) => (pe ? CAP.elementsOf(pe).concat((pe.cols || []).filter(c => c.as).map(c => ({ name: c.as }))) : CAP.columns(base)).map(x => x.name);
  const refOf = (pe, k) => { const e = pe && CAP.elementsOf(pe).find(x => x.name === k); return e ? e.ref : k; };
  const TEXTS = /'(?:[^']|'')*'|[A-Za-z_]\w*/g; // literals and names of a condition
  // SELECT.from(Products, 'HT-1000') means the key, whatever its name is
  const keyed = (w, base, pe) => { if (!w || !('ID' in w) || namesOf(base, pe).includes('ID')) return w; const { ID, ...more } = w; return Object.assign({ [pe ? CAP.keyName(pe) : CAP.keyOf(base)]: ID }, more); };
  const checkNames = (q, base, pe) => {
    const own = namesOf(base, pe); const cols = (q._cols || []).map(c => String(c).split(/\s+as\s+/i)); const as = cols.map(c => c[1]).filter(Boolean); const no = Object.keys(q._where || {}).concat(cols.map(c => c[0]), (q._order || []).map(o => String(o).split(/\s+/)[0]).filter(c => !as.includes(c))).find(n => /^[A-Za-z_]\w*$/.test(n) && !own.includes(n));
    if (no) throw Object.assign(new Error(`no such column: ${no}`), { code: 'SQLITE_ERROR' });
  };
  function execOn(D, M, q, user) {
    const { ent: base, pe } = resolve(M, q.target); const name = base ? base.name : q.target; const rows = D[name]; const view = r => pe ? CAP.project(pe, r) : r; const who = { id: user || 'anonymous', attr: {} }; const seen = r => !pe || !pe.where || CAP.matches(r, pe.where, who); const hit = r => match(r, q._where) && (!q._raw || CAP.matches(r, q._raw, who));
    if (!rows) throw Object.assign(new Error(`no such table: ${q.target.replace(/\./g, '_')}`), { code: 'SQLITE_ERROR' });
    const ent = base; if (q._where) q = Object.assign(Object.create(q), { _where: keyed(q._where, base, pe) }); checkNames(q, base, pe);
    if (q.kind === 'SELECT') {
      let out = rows.filter(seen).map(view).filter(hit);
      if (q._order) { const by = q._order.map(o => String(o).split(/\s+/)); out = out.slice().sort((a, b) => by.reduce((n, [c, d]) => n || (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (/desc/i.test(d || '') ? -1 : 1), 0)); }
      if (q._limit) out = out.slice(q._limit[1], q._limit[1] + q._limit[0]);
      out = out.map(r => pick(r, q._cols));
      return q._one ? (out[0] || null) : out;
    }
    if (q.kind === 'INSERT' || q.kind === 'UPSERT') {
      (q._entries || []).forEach(e => { const o = {}; ent.fields.forEach(f => { if (!f.assoc) o[f.name] = e[f.name] !== undefined ? e[f.name] : dflt(f); }); if (ent.fields.some(f => f.name === 'ID' && f.type === 'UUID') && !o.ID) o.ID = guid(); if (ent.fields.some(f => f.name === 'createdAt')) { o.createdAt = o.modifiedAt = new Date().toISOString(); o.createdBy = o.modifiedBy = user || 'anonymous'; }
        const ks = CAP.keysOf(ent); const ex = rows.findIndex(r => ks.every(k => String(r[k]) === String(o[k])));
        if (ex >= 0) { if (q.kind === 'INSERT') throw Object.assign(new Error('Entity already exists'), { code: 400 }); rows[ex] = Object.assign(rows[ex], e); } else rows.push(o); (q._made = q._made || []).push(ex >= 0 ? rows[ex] : o); });
      return { affectedRows: (q._entries || []).length };
    }
    if (q.kind === 'UPDATE') { let n = 0; rows.forEach(r => { if (seen(r) && hit(view(r))) { Object.entries((pe ? CAP.unproject(pe, q._data) : q._data) || {}).forEach(([k, v]) => { if (!(k in r) && !CAP.columns(ent).some(f => f.name === k)) return; const c = change(v); r[k] = c ? Number(r[k] || 0) + (c === '+=' ? 1 : -1) * Number(v[c]) : v; }); n++; } }); return n; }
    if (q.kind === 'DELETE') { const before = rows.length; for (let i = rows.length - 1; i >= 0; i--) if (seen(rows[i]) && hit(view(rows[i]))) rows.splice(i, 1); return before - rows.length; }
    throw new Error('Unsupported query');
  }

  // the records behind the associations of some rows, read with further queries: exp = { items: { cols, exp } }
  async function expand(srv, ent, rows, exp) {
    for (const [name, s] of Object.entries(exp)) {
      const f = ent.fields.find(x => x.name === name && x.assoc); if (!f) throw new Error(`“${name}” is not an association of ${ent.name}`);
      const to = resolve(srv.M, ent.remote ? `${ent.remote}.${f.target.split('.').pop()}` : f.target).ent; const on = /\son\s+(.+)$/i.exec(f.type.replace(/\s+/g, ' '));
      if (!on && f.nokeys) throw new Error(`The association ${name} of ${ent.name} does not say how its records are found: cds import writes an empty list of keys. The real system knows it. For the mock, change the imported file: on ${name}.<element> = <element>`);
      for (const r of rows) {
        const w = {}; if (on) on[1].split(/\s+and\s+/i).forEach(p => { const [a, b] = p.split('=').map(x => x.trim()); const [far, near] = a.startsWith(name + '.') ? [a, b] : [b, a]; const k = far.slice(name.length + 1); if (near === '$self') w[`${k}_ID`] = r[CAP.keyOf(ent)]; else w[k] = near[0] === "'" ? near.slice(1, -1) : r[near]; }); else w[CAP.keyOf(to)] = r[`${name}_ID`];
        const none = Object.values(w).some(x => x === undefined || x === null); r[name] = none ? (f.many ? [] : null) : await srv.exec(Object.assign(new Query('SELECT', to.name), { _where: w, _cols: s.cols, _exp: s.exp, _one: !f.many }));
      }
    }
    return rows;
  }
  async function withExpand(srv, q) {
    const { ent } = resolve(srv.M, q.target); if (!ent) return srv.exec(Object.assign(Object.create(Object.getPrototypeOf(q)), q, { _exp: null })); const all = await srv.exec(Object.assign(Object.create(Object.getPrototypeOf(q)), q, { _cols: null, _exp: null })); const rows = await expand(srv, ent, [].concat(all || []), q._exp);
    const out = rows.map(r => Object.assign(q._cols && !q._cols.length ? {} : pick(r, q._cols), Object.fromEntries(Object.keys(q._exp).map(k => [k, r[k]])))); return q._one ? out[0] || null : out;
  }
  // $expand=items($select=product,quantity),customer
  const expandOf = text => Object.fromEntries(String(text).split(/,(?![^(]*\))/).map(x => { const m = /^\s*(\w+)\s*(?:\((.*)\))?\s*$/.exec(x) || [x, x]; const sel = /\$select=([^;)]*)/.exec(m[2] || ''); return [m[1], { cols: sel ? sel[1].split(',').map(y => y.trim()) : ['*'], exp: {} }]; }));

  /* ---------- SQL backends: SAP HANA Cloud (HDI container) or the in-memory SQLite stand-in ---------- */
  CAP.lit = (v, f) => { if (v === null || v === undefined) return 'NULL'; if (f && f.vec) return `TO_REAL_VECTOR('${typeof v === 'string' ? v : JSON.stringify(Array.from(v))}')`; if (Array.isArray(v) || v instanceof Float32Array) return `TO_REAL_VECTOR('${JSON.stringify(Array.from(v))}')`; if (typeof v === 'number') return String(v); if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; return `'${String(v).replace(/'/g, "''")}'`; };
  CAP.tableOf = e => e.name.replace(/\./g, '_').toUpperCase();
  const VEC_FN = /\b(cosine_similarity|l2distance|to_real_vector|vector_embedding)\s*\(/i;
  // the entity behind a name: of the database model (Tickets, desk.Tickets), or of a service (OpenTickets, DeskAgent.OpenTickets) with its projection
  function resolve(M, target) {
    const t = String(target); const e = M.entities[t] || (M.extEnts || {})[t]; if (e) return { ent: e }; const v = (M.views || {})[t]; if (v && v.ent) return { ent: v.ent, pe: v }; const i = t.lastIndexOf('.'); const own = i < 0 ? null : Object.values(M.services).find(x => x.name === t.slice(0, i) || x.short === t.slice(0, i)); const pe0 = own && own.entities[t.slice(i + 1)]; if (pe0 && pe0.ent) return { ent: pe0.ent, pe: pe0 };
    const s = Object.values(M.entities).find(x => x.short === t || x.name.endsWith('.' + t)); if (s) return { ent: s };
    for (const l of [M.views || {}, ...Object.values(M.services).map(x => x.entities)]) { const pe = l[t.slice(i + 1)] || Object.values(l).find(x => x.full && x.short === t); if (pe && pe.ent) return { ent: pe.ent, pe }; }
    return {};
  }
  CAP.resolve = resolve; const entOf = CAP.entOf = (M, target) => resolve(M, target).ent;
  function hanaOf(srv) {
    const inst = typeof HC !== 'undefined' ? HC.inst(srv.hana.inst) : null;
    if (!inst) throw Object.assign(new Error(`Connection failed: the SAP HANA Cloud instance of binding ${srv.hana.name || 'db'} does not exist any more.`), { code: 'ECONNREFUSED' });
    if (inst.state !== 'Running') throw Object.assign(new Error(`Connection failed: SAP DBTech JDBC: [-10709]: Connection failed (RTE:[89006] System call 'connect' failed, rc=111:Connection refused). The SAP HANA Cloud instance ${inst.name} is ${String(inst.state).toLowerCase()}; start it in SAP HANA Cloud Central.`), { code: 'ECONNREFUSED' });
    return { inst, db: HC.db(inst), schema: srv.hana.schema };
  }
  // run SQL text on HANA (schema of the HDI container) or on a temporary copy of the in-memory data
  function runSql(srv, sql) {
    let inst, db, schema;
    if (srv.hana) ({ inst, db, schema } = hanaOf(srv));
    else {
      if (VEC_FN.test(sql)) { const fn = VEC_FN.exec(sql)[1]; throw Object.assign(new Error(`SQLITE_ERROR: no such function: ${fn}`), { code: 'SQLITE_ERROR', query: sql }); }
      inst = { id: 'sqlite', name: 'sqlite' }; db = HSQL.newDb('APP'); schema = 'APP';
      Object.values(srv.M.entities).concat(Object.values(srv.M.extEnts || {}).filter(e => srv.D[e.name])).forEach(e => { const cols = CAP.columns(e); const rows = srv.D[e.name] || [];
        HSQL.run(db, inst, `CREATE COLUMN TABLE "${CAP.tableOf(e)}" (${cols.map(c => `"${c.name.toUpperCase()}" ${BAS.sqlType(c.type)}`).join(', ')})`);
        rows.forEach(r => HSQL.run(db, inst, `INSERT INTO "${CAP.tableOf(e)}" VALUES (${cols.map(c => CAP.lit(r[c.name], c)).join(', ')})`)); });
    }
    if (srv.trace && srv.trace.sql.length < 12 && /^\s*(?:select|with)\b/i.test(sql)) srv.trace.sql.push(sql.replace(/\[[-\d.,eE+\s]{60,}\]/g, '[…]').slice(0, 500));
    const prev = db.cur; db.cur = schema;
    try {
      const r = HSQL.run(db, inst, sql); const e = r.find(x => x.type === 'err');
      if (e) throw Object.assign(new Error(srv.hana ? `${e.text.replace(/^\[\d+\]: /, '')}` : `SQLITE_ERROR: ${e.text.replace(/^\[\d+\]: /, '')}`), { code: srv.hana ? e.code : 'SQLITE_ERROR', query: sql });
      return r[r.length - 1] || { type: 'msg', n: 0 };
    } finally { db.cur = prev; }
  }
  CAP.runSql = runSql;
  // rows of a result set → objects with the entity's element names (HANA returns upper-case column names)
  function rowsOf(rs, ent) {
    const names = {}; (ent ? CAP.columns(ent) : []).forEach(c => { names[c.name.toUpperCase()] = c.name; });
    return (rs.rows || []).map(r => { const o = {}; rs.cols.forEach((c, i) => { let v = r[i]; if (HSQL.isVec(v)) v = HSQL.vText(v); o[names[c] || (c === c.toUpperCase() && /[A-Z]/.test(c) ? c.toLowerCase() : c)] = v === undefined ? null : v; }); return o; });
  }
  CAP.rowsOf = rowsOf;
  const col = c => /^[A-Za-z_]\w*$/.test(c) ? `"${c.toUpperCase()}"` : c;
  const whereSql = (q, ent, pe) => { const parts = []; const ref = k => refOf(pe, k); const list = (v, f) => `(${[].concat(v).map(x => CAP.lit(x, f)).join(', ')})`;
    if (q._where) Object.entries(keyed(q._where, ent, pe)).forEach(([k0, v]) => { const k = ref(k0); const f = ent.fields.find(x => x.name === k); if (isOps(v)) Object.entries(v).forEach(([o, y]) => parts.push(`${col(k)} ${o === '==' ? '=' : o.toUpperCase()} ${/in$/.test(o) ? list(y, f) : CAP.lit(y, f)}`)); else parts.push(Array.isArray(v) && !(f && f.vec) ? `${col(k)} IN ${list(v, f)}` : v === null ? `${col(k)} IS NULL` : `${col(k)} = ${CAP.lit(v, f)}`); }); if (pe && pe.where && !/\$/.test(pe.where)) parts.push(`(${pe.where})`); if (q._raw) parts.push(pe ? q._raw.replace(TEXTS, x => (x[0] === "'" ? x : ref(x))) : q._raw); return parts.length ? ' WHERE ' + parts.join(' AND ') : ''; };
  function sqlExec(srv, q) {
    const M = srv.M; const { ent, pe } = resolve(M, q.target);
    if (!ent) throw Object.assign(new Error(srv.hana ? `invalid table name: Could not find table/view ${String(q.target).replace(/\./g, '_').toUpperCase()} in schema ${srv.hana.schema}` : `no such table: ${String(q.target).replace(/\./g, '_')}`), { code: srv.hana ? 259 : 'SQLITE_ERROR' });
    const T = `"${CAP.tableOf(ent)}"`;
    if (q.kind === 'SELECT') {
      const cols = q._cols && q._cols.length && q._cols[0] !== '*' ? q._cols.map(c => { const a = /^(.*?)\s+as\s+(\w+)$/i.exec(c); const own = (a ? a[1] : c).trim(); const fn = /^(\w+)\s*\(/.exec(own); const as = a ? a[2] : fn ? fn[1].toLowerCase() : refOf(pe, own) !== own ? own : ''; return `${fn && pe ? own.replace(TEXTS, x => (x[0] === "'" ? x : refOf(pe, x))) : col(refOf(pe, own))}${as ? ` AS "${as}"` : ''}`; }).join(', ') : '*';
      const order = q._order ? ' ORDER BY ' + q._order.map(o => { const [c, d] = String(o).trim().split(/\s+(?=asc$|desc$)/i); const al = (q._cols || []).some(x => new RegExp(`\\s+as\\s+${c}$`, 'i').test(x)); return `${al ? `"${c}"` : col(refOf(pe, c))}${d ? ' ' + d.toUpperCase() : ''}`; }).join(', ') : '';
      const lim = q._one ? ' LIMIT 1' : q._limit ? ` LIMIT ${q._limit[0]} OFFSET ${q._limit[1] || 0}` : '';
      const rs = runSql(srv, `SELECT ${cols} FROM ${T}${whereSql(q, ent, pe)}${order}${lim}`);
      const out = rowsOf(rs, ent).map(r => pe && cols === '*' ? CAP.project(pe, r) : r); return q._one ? (out[0] || null) : out;
    }
    if (!srv.hana) return execOn(srv.D, M, q, srv.user);
    const cols = CAP.columns(ent);
    if (q.kind === 'INSERT' || q.kind === 'UPSERT') {
      const key = CAP.keyOf(ent); let n = 0;
      (q._entries || []).forEach(e0 => { const e = Object.assign({}, e0); if (cols.some(c => c.name === 'ID' && c.type === 'UUID') && !e.ID) e.ID = guid(); if (cols.some(c => c.name === 'createdAt')) { e.createdAt = e.modifiedAt = new Date().toISOString(); e.createdBy = e.modifiedBy = srv.user || 'anonymous'; }
        cols.forEach(c => { if (e[c.name] === undefined && c.def !== undefined) e[c.name] = dflt(c); });
        if (q.kind === 'UPSERT') runSql(srv, `DELETE FROM ${T} WHERE ${col(key)} = ${CAP.lit(e[key])}`);
        runSql(srv, `INSERT INTO ${T} (${cols.map(c => col(c.name)).join(', ')}) VALUES (${cols.map(c => CAP.lit(e[c.name], c)).join(', ')})`); n++; (q._made = q._made || []).push(Object.fromEntries(cols.map(c => [c.name, e[c.name] === undefined ? null : e[c.name]]))); });
      return { affectedRows: n };
    }
    if (q.kind === 'UPDATE') { const d = (pe ? CAP.unproject(pe, q._data) : q._data) || {}; const set = Object.entries(d).map(([k, v]) => { const c = change(v); return `${col(k)} = ${c ? `${col(k)} ${c[0]} ${Number(v[c])}` : CAP.lit(v, cols.find(x => x.name === k))}`; }); if (!set.length) return 0; const r = runSql(srv, `UPDATE ${T} SET ${set.join(', ')}${whereSql(q, ent, pe)}`); return r.n || 0; }
    if (q.kind === 'DELETE') { const r = runSql(srv, `DELETE FROM ${T}${whereSql(q, ent, pe)}`); return r.n || 0; }
    throw new Error('Unsupported query');
  }
  CAP.sqlExec = sqlExec;
  // cds.run / cds.db.run: a query object or SQL text with ? parameters
  CAP.runAny = (srv, q, params) => {
    if (q && q instanceof Query) return q.then(x => x);
    if (typeof q === 'string') { let k = 0; const p = [].concat(params || []); const sql = q.replace(/\?/g, () => CAP.lit(p[k++])); return Promise.resolve().then(() => { const r = runSql(srv, sql); return r.type === 'rs' ? rowsOf(r, null) : (r.n !== undefined ? r.n : 0); }); }
    if (Array.isArray(q)) return Promise.all(q.map(x => CAP.runAny(srv, x)));
    return Promise.resolve(q);
  };
  // OData requests read srv.D: on HANA, load it from the tables first and write changed entity sets back
  CAP.hanaLoad = srv => { const snap = {}; Object.values(srv.M.entities).forEach(e => { const rs = runSql(srv, `SELECT * FROM "${CAP.tableOf(e)}"`); const rows = rowsOf(rs, e); rows._csv = null; srv.D[e.name] = rows; snap[e.name] = JSON.stringify(rows); }); return snap; };
  CAP.hanaSave = (srv, snap) => { Object.values(srv.M.entities).forEach(e => { const rows = srv.D[e.name]; if (!rows || JSON.stringify(rows) === snap[e.name]) return; const cols = CAP.columns(e); runSql(srv, `DELETE FROM "${CAP.tableOf(e)}"`); rows.forEach(r => runSql(srv, `INSERT INTO "${CAP.tableOf(e)}" (${cols.map(c => col(c.name)).join(', ')}) VALUES (${cols.map(c => CAP.lit(r[c.name], c)).join(', ')})`)); }); };

  /* ---------- SAP Cloud SDK for AI (simulated) ---------- */
  const NO_KEY = 'Could not find service credentials for AI Core. Please check the service binding.';
  function aiCtx(srv) {
    if (!srv.ai) throw new Error(NO_KEY);
    return srv.ai;
  }
  // an error of SAP's SDK has the status of the answer only in its cause, so for CAP it is an unexpected error (500)
  const sdkErr = (st, text, data) => Object.assign(new Error(`Request failed with status code ${st}.\nError message: ${text}`), { name: 'ErrorWithCause', cause: Object.assign(new Error(`Request failed with status code ${st}`), { name: 'AxiosError', status: st, response: { status: st, data: data || { error: { code: st, message: text } } } }) });
  function orchDeployment(rg) {
    const deps = (S.ai && S.ai.deployments || []).filter(d => d.status === 'RUNNING' && (d.rg || 'default') === rg && (S.ai.configs || []).some(c => c.id === d.config && c.scenario === 'orchestration'));
    if (!deps.length) throw new Error(`No deployment matched the given criteria: {"scenarioId":"orchestration","executableId":"orchestration"}. Make sure the deployment is successful and it is available in the "${rg}" resource group.`);
    return deps[0];
  }
  function modelOk(name, kind) {
    const m = (typeof MODELS !== 'undefined' ? MODELS : []).find(x => x.id === name);
    if (!m) throw sdkErr(400, `400 - LLM Module: Model ${name} in version latest not found.`);
    if (kind === 'chat' && !m.caps.includes('Text Generation')) throw sdkErr(400, `400 - LLM Module: Model ${name} does not support chat completion.`);
    if (kind === 'embed' && !m.caps.includes('Embedding')) throw sdkErr(400, `400 - Model ${name} does not support embeddings.`);
    return m;
  }
  // the response object of the orchestration client over the answer of the API
  function respObj(data) {
    const fr = data.final_result || {}; const ch = i => (fr.choices || [])[i || 0] || {}; const msg = i => ch(i).message || {};
    return { data, rawResponse: { status: 200, data }, getContent: i => msg(i).content, getFinishReason: i => ch(i).finish_reason, getTokenUsage: () => fr.usage, getAssistantMessage: i => msg(i), getAllMessages: i => [...((data.intermediate_results || {}).templating || []), msg(i)],
      getToolCalls: i => msg(i).tool_calls, getRefusal: i => msg(i).refusal, getIntermediateResults: () => data.intermediate_results, getIntermediateFailures: () => data.intermediate_failures };
  }
  const ent = e => typeof e === 'string' ? { type: e } : e;
  // the template or the orchestration configuration of the Prompt Registry that a request names: scenario/name:version, or its ID
  const refIn = body => { const r = body.config_ref || ([].concat((body.config || {}).modules || []).map(x => ((x.prompt_templating || {}).prompt || {}).template_ref).find(Boolean)); return r ? r.id || `${r.scenario}/${r.name}:${r.version}` : ''; };
  // one module set of the API from the camelCase configuration of the client; messages of the request follow the template
  function modulesOf(c, messages) {
    const pt = c.promptTemplating || (c.llm ? { model: { name: c.llm.model_name || c.llm.name, params: c.llm.model_params }, prompt: c.templating } : null);
    if (!pt || !pt.model || !pt.model.name) throw sdkErr(400, '400 - The promptTemplating module needs a model: promptTemplating: { model: { name: "..." } }');
    const pr = typeof pt.prompt === 'string' ? { template: [{ role: 'user', content: pt.prompt }] } : Array.isArray(pt.prompt) ? { template: pt.prompt } : Object.assign({}, pt.prompt || {});
    if (!pr.template_ref) pr.template = [...(pr.template || []), ...messages];
    const mods = { prompt_templating: { prompt: pr, model: { name: pt.model.name, version: pt.model.version || 'latest', params: pt.model.params || {} } } };
    if (c.masking) mods.masking = { providers: (c.masking.masking_providers || c.masking.providers || []).map(x => Object.assign({}, x, { entities: (x.entities || []).map(ent) })) };
    ['filtering', 'grounding', 'translation'].forEach(k => { if (c[k]) mods[k] = c[k]; });
    return mods;
  }
  function sdk(srv) {
    const llm = (model, msgs) => {
      const sys = msgs.filter(m => m.role === 'system').map(m => typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).join('\n');
      const user = msgs.filter(m => m.role === 'user').map(m => typeof m.content === 'string' ? m.content : (m.content || []).map(c => c.text || '').join(' ')).pop() || '';
      const hist = msgs.slice(0, -1).filter(m => m.role !== 'system');
      const rag = AIC.rag(user, sys); if (rag) return { text: rag, pt: Math.ceil((sys + user).length / 4), rt: Math.ceil(rag.length / 4) };
      const r = (typeof FakeLLM !== 'undefined') ? FakeLLM.reply(user, { model, system: sys, history: hist }) : { text: 'OK', promptTokens: 10, responseTokens: 1 };
      return { text: String(r.text || r), pt: r.promptTokens || Math.ceil((sys + user).length / 4), rt: r.responseTokens || Math.ceil(String(r.text || r).length / 4) };
    };
    class OrchestrationClient {
      constructor(config, deploymentConfig, destination) { this.config = config; this.dep = deploymentConfig || {}; this.dest = destination; if (!config) throw new Error('Orchestration module configuration is required.'); }
      // module sets (a list = fallbacks), or a reference to a saved orchestration configuration
      body(request) {
        const c = typeof this.config === 'string' ? JSON.parse(this.config) : this.config; const more = request.messages || [];
        const isRef = !Array.isArray(c) && !c.promptTemplating && !c.llm && (c.id || (c.scenario && c.name && c.version)); const byRef = isRef || [].concat(c).some(x => (((x.promptTemplating || {}).prompt || {}).template_ref));
        const rest = { placeholder_values: Object.assign({}, request.placeholderValues || request.inputParams || {}), messages_history: [...(request.messagesHistory || []), ...(byRef ? more : [])] };
        if (isRef) return Object.assign({ config_ref: c.id ? { id: c.id } : { scenario: c.scenario, name: c.name, version: c.version } }, rest);
        return Object.assign({ config: { modules: Array.isArray(c) ? c.map(x => modulesOf(x, more)) : modulesOf(c, more) } }, rest);
      }
      async chatCompletion(request = {}) {
        aiCtx(srv); const body = this.body(request); const rg = this.dep.resourceGroup || 'default'; const dep = orchDeployment(rg);
        const sets = body.config ? [].concat(body.config.modules) : []; const names = sets.map(x => x.prompt_templating.model.name);
        sets.forEach(x => { const g = x.grounding && x.grounding.config; const ph = (g || {}).placeholders || {}; if (g && (!(ph.input || []).length || !ph.output)) throw sdkErr(400, '400 - Grounding Module: placeholders.input and placeholders.output are required.');
          ((g || {}).filters || []).filter(f => f.data_repository_type !== 'help.sap.com').forEach(f => { f.data_repositories = (f.data_repositories || ['*']).map(id => { if (id === '*') return id; const r = (S.ai.repos || []).find(y => (y.rg || 'default') === rg && [y.id, y.name, y.tag, y.title].includes(id)); if (!r) throw sdkErr(400, `400 - Grounding Module: Data repository ${id} not found in resource group ${rg}.`); return r.id; }); }); });
        srv.log(`[ai-sdk] POST ${dep.url || 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/' + dep.id}/v2/completion (resource group ${rg}${names.length ? `, model ${names.join(', then ')}` : ''})`);
        const via = AIC._via; AIC._via = 'cap'; let st, data; try { [st, data] = AIC.orchestrate(body, rg, 2, dep); } finally { AIC._via = via; }
        if (st !== 200) { const e = [].concat(data.error || data).pop(); throw sdkErr(st, /^\d+ - /.test(e.message) ? e.message : `${e.code || st} - ${e.location || 'Request'}: ${e.message}`, data); }
        const inter = data.intermediate_results || {}; const g = AIC.lastGround;
        if (inter.grounding && g) srv.log(`[ai-sdk] grounding: ${g.n} chunk(s) retrieved for "${g.q.slice(0, 60)}" from ${g.docs.join(', ') || 'no document'} (resource group ${rg})`);
        (srv.trace || { ai: [] }).ai.push({ k: 'orch', model: data.final_result.model, rg, on: Object.keys((sets[0] || {})).filter(x => x !== 'prompt_templating'), gr: inter.grounding && g ? { n: g.n, docs: g.docs } : null, user: (((inter.templating || []).filter(x => x.role === 'user').pop() || {}).content || '').slice(0, 500), sys: (((inter.templating || []).find(x => x.role === 'system') || {}).content || '').slice(0, 500), masked: String(((inter.input_masking || {}).data || {}).masked_template || '').slice(0, 1400), ref: refIn(body), use: (data.final_result || {}).usage });
        return respObj(data);
      }
      async stream(request) { const r = await this.chatCompletion(request); const text = r.getContent() || ''; const words = () => (async function* () { for (const w of text.split(/(?<=\s)/)) yield w; })();
        return { stream: { toContentStream: words, [Symbol.asyncIterator]: async function* () { for await (const w of words()) yield { getDeltaContent: () => w }; } }, getFinishReason: () => r.getFinishReason(), getTokenUsage: () => r.getTokenUsage() }; }
    }
    class AzureOpenAiChatClient {
      constructor(model, destination) { this.model = typeof model === 'string' ? model : model && (model.modelName || model.name); }
      async run(req = {}) { aiCtx(srv); modelOk(this.model, 'chat'); const msgs = req.messages || []; const r = llm(this.model, msgs);
        const data = { id: 'chatcmpl-' + uid(), object: 'chat.completion', model: this.model, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage: { prompt_tokens: r.pt, completion_tokens: r.rt, total_tokens: r.pt + r.rt } };
        srv.log(`[ai-sdk] POST /v2/inference/deployments/<${this.model} deployment>/chat/completions`);
        (srv.trace || { ai: [] }).ai.push({ k: 'chat', model: this.model, user: String((msgs.filter(m => m.role === 'user').pop() || {}).content || '').slice(0, 500) });
        return { data, getContent: () => r.text, getFinishReason: () => 'stop', getTokenUsage: () => data.usage }; }
    }
    class AzureOpenAiEmbeddingClient {
      constructor(model) { this.model = typeof model === 'string' ? model : model && (model.modelName || model.name); }
      async run(req = {}) { aiCtx(srv); modelOk(this.model, 'embed'); const inp = Array.isArray(req.input) ? req.input : [req.input];
        const vecs = inp.map(t => Array.from(EMB.embed(String(t), this.model, 'DOCUMENT')));
        srv.log(`[ai-sdk] POST /v2/inference/deployments/<${this.model} deployment>/embeddings (${inp.length} input(s), ${vecs[0].length} dimensions)`);
        (srv.trace || { ai: [] }).ai.push({ k: 'embed', model: this.model, n: inp.length });
        return { data: { data: vecs.map((e, i) => ({ index: i, embedding: e })) }, getEmbedding: (i = 0) => vecs[i], getEmbeddings: () => vecs }; }
    }
    class OrchestrationEmbeddingClient {
      constructor(config, deploymentConfig) { if (!config || !config.embeddings || !config.embeddings.model || !config.embeddings.model.name) throw new Error('Orchestration embedding configuration is required: { embeddings: { model: { name } } }'); this.config = config; this.dep = deploymentConfig || {}; }
      async embed(request = {}) {
        aiCtx(srv); const rg = this.dep.resourceGroup || 'default'; const dep = orchDeployment(rg); const name = this.config.embeddings.model.name; modelOk(name, 'embed');
        const inp = Array.isArray(request.input) ? request.input : [request.input]; if (!inp.length || inp.some(x => x === undefined || x === null || x === '')) throw sdkErr(400, '400 - Embeddings: input must be a non-empty string or array of strings.');
        const ty = String(request.type || 'text').toLowerCase() === 'query' ? 'QUERY' : 'DOCUMENT';
        const dims = this.config.embeddings.model.params && this.config.embeddings.model.params.dimensions;
        // the masking module replaces personal data before the embedding model sees the texts
        const mk = this.config.masking && (this.config.masking.masking_providers || this.config.masking.providers || [])[0]; const mask = mk ? AIC.maskTexts(inp, mk) : null; const sent = mask ? mask.texts : inp.map(String);
        const vecs = sent.map(t => { let v = Array.from(EMB.embed(t, name, ty)); if (dims && dims < v.length) v = v.slice(0, dims); return v; });
        const tokens = sent.reduce((n, t) => n + Math.ceil(t.length / 4), 0);
        srv.log(`[ai-sdk] POST ${dep.url || 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/' + dep.id}/v2/embeddings (resource group ${rg}, model ${name}, ${inp.length} input(s), ${vecs[0].length} dimensions)`);
        (srv.trace || { ai: [] }).ai.push({ k: 'embed', model: name, n: inp.length, type: ty, on: mask ? ['masking'] : [], text: sent[0].slice(0, 500) });
        const data = { request_id: guid(), ...(mask ? { intermediate_results: { input_masking: { message: 'Embedding input is masked successfully.', data: { masked_input: JSON.stringify(sent), entities_masked: mask.hits } } } } : {}), final_result: { object: 'list', data: vecs.map((e, i) => ({ object: 'embedding', index: i, embedding: e })), model: name, usage: { prompt_tokens: tokens, total_tokens: tokens } } };
        return { response: { status: 200, data }, getEmbeddings: () => data.final_result.data, getTokenUsage: () => data.final_result.usage, getIntermediateResults: () => data.intermediate_results };
      }
    }
    const LV = { ALLOW_SAFE: 0, ALLOW_SAFE_LOW: 2, ALLOW_SAFE_LOW_MEDIUM: 4, ALLOW_ALL: 6 };
    const cfgOf = (a, b) => (typeof a === 'string' ? b : a) || {}; // the first argument can be the direction 'input' or 'output'
    const buildAzureContentSafetyFilter = (a, b) => ({ type: 'azure_content_safety', config: Object.fromEntries(Object.entries(cfgOf(a, b)).map(([k, v]) => [k.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase(), typeof v === 'string' && v in LV ? LV[v] : v])) });
    const buildLlamaGuard38BFilter = (a, b) => ({ type: 'llama_guard_3_8b', config: Object.fromEntries([].concat(cfgOf(a, b)).flatMap(x => typeof x === 'string' ? [x] : Object.keys(x)).map(k => [k, true])) });
    const buildDpiMaskingProvider = (x = {}) => Object.assign({}, x, { type: 'sap_data_privacy_integration', method: x.method || 'anonymization', entities: (x.entities || []).map(ent) });
    const buildTranslationConfig = (a, b) => { const x = cfgOf(a, b); return { type: 'sap_document_translation', config: Object.assign(x.sourceLanguage ? { source_language: x.sourceLanguage } : {}, { target_language: x.targetLanguage }) }; };
    const buildDocumentGroundingConfig = (x = {}) => ({ type: 'document_grounding_service', config: Object.assign({ placeholders: x.placeholders, filters: (x.filters || [{}]).map(f => Object.assign({ data_repository_type: 'vector' }, f)) }, x.metadata_params ? { metadata_params: x.metadata_params } : {}) });
    return {
      '@sap-ai-sdk/orchestration': { OrchestrationClient, OrchestrationEmbeddingClient, buildAzureContentSafetyFilter, buildLlamaGuard38BFilter, buildDpiMaskingProvider, buildTranslationConfig, buildDocumentGroundingConfig },
      '@sap-ai-sdk/foundation-models': { AzureOpenAiChatClient, AzureOpenAiEmbeddingClient },
    };
  }
  CAP.SDK_PKGS = ['@sap-ai-sdk/orchestration', '@sap-ai-sdk/foundation-models'];
  CAP.SUPPORTED = ['@sap/cds', '@sap/cds-dk', '@cap-js/sqlite', '@cap-js/hana', '@sap/xssec', 'express', 'dotenv', ...CAP.SDK_PKGS];

  /* ---------- the server ---------- */
  // srv = { files, root, profile, port, log(line), ai: credentials|null, deployed, user }
  CAP.start = srv => {
    const files = srv.files; const root = srv.root;
    const own = Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith(root + '/')));
    // a deployed app (srv.built) finds only what the build copied into gen/srv: the folder srv and a few files of the project folder
    const shipped = f => !srv.built || (f.startsWith(root + '/') && /^(?:(?:srv|node_modules)\/|(?:package(?:-lock)?|\.cdsrc)\.json$|\.npmrc$)/.test(f.slice(root.length + 1)) && !/\/(?:\.env|default-env\.json)$/.test(f));
    const at = f => (shipped(f) ? own[f] : undefined); const place = f => (srv.built ? f.replace(root, '/home/vcap/app') : f);
    const M = CAP.model(own); srv.M = M;
    if (M.errors.length) { M.errors.forEach(e => srv.log(`[ERROR] ${e.message.replace(root + '/', '')}`)); throw new Error('CDS compilation failed'); }
    const pkg = (() => { try { return JSON.parse(own[root + '/package.json'] || '{}'); } catch (e) { return {}; } })(); srv.pkg = pkg;
    const installed = srv.installed || {}; srv.conf = srv.conf || CAP.conf(own, root, srv.profile, srv.env); srv.mocks = CAP.mocks(srv); srv.remotes = {};
    const D = CAP.db(M, own, root, srv.mocks.flatMap(x => Object.values(x.entities).map(e => e.ent).filter(Boolean))); srv.D = D;
    srv.handlers = {};
    // the cds facade given to handler files
    const services = {}; const entMap = l => Object.assign(() => Object.fromEntries(l), Object.fromEntries(l)); // this.entities and this.entities('ns')
    class ApplicationService {
      constructor(name) { this.name = name; this._h = []; }
      on(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'on', ev: e, ent, fn })); return this; }
      before(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'before', ev: e, ent, fn })); return this; }
      after(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'after', ev: e, ent, fn })); return this; }
      init() { return Promise.resolve(); }
      get entities() { const S2 = M.services[this.name] || M.ext[this.name]; return entMap(Object.keys((S2 || {}).entities || {}).map(n => [n, { name: n, _svc: this.name }])); }
      run(q, p) { return CAP.runAny(srv, q, p); }
      tx(ctx, fn) { return txOf(c => ({ context: c, run: (q, p) => CAP.runAny(srv, q, p) }))(ctx, fn); }
    }
    // srv.tx({ user: cds.User.privileged }, async tx => …): the calls in the function run as this user. Without a function it gives the transaction itself
    const txOf = make => (ctx, fn) => {
      if (typeof ctx === 'function') { fn = ctx; ctx = null; } const was = cds.context; const c = Object.assign({}, was, ctx); const tx = make(c); if (!fn) return Object.assign(tx, { commit: async () => {}, rollback: async () => {} });
      return (async () => { cds.context = c; try { return await fn(tx); } finally { cds.context = was; } })();
    };
    // cds.connect.to('CatalogService'): another service of this application, called without HTTP; the roles of the current user count there too, or those of the user of its transaction
    const localOf = (n, as) => {
      const S3 = Object.values(M.services).find(x => x.name === n || x.short === n); if (!S3) return null;
      const no = (st, text) => Object.assign(new Error(text), { status: st, code: st, rejected: true });
      const call = async (ev, data) => {
        const op = S3.ops[ev]; const ctx = cds.context; const user = (as || ctx).user; if (!op) throw no(501, `Service "${S3.short}" has no handler for "${ev}".`);
        const c = [CAP.checkService(srv, S3, user), CAP.check(op.a, ev, user)].find(x => x && x.st); if (c) { if (c.reason) srv.log(`[cds] - ${c.st} > ${c.reason}`); throw no(c.st, STD[c.st]); }
        const all = Object.assign(Object.fromEntries(op.params.map(p => [p.name, null])), data); const r = await runHandlers(srv, S3, ev, null, all, { user }); cds.context = ctx;
        if (r.body) throw no(r.status, r.body.error.message); return r.result;
      };
      const args = (op, a) => a.length === 1 && a[0] && typeof a[0] === 'object' && !Array.isArray(a[0]) ? a[0] : Object.fromEntries(op.params.map((p, i) => [p.name, a[i] === undefined ? null : a[i]])); // suggest({ ticket: 1 }) or suggest(1)
      const o = { name: S3.name, kind: 'app-service', get entities() { return S3.inst.entities; }, run: (q, p) => CAP.runAny(srv, q, p), read: (e, k) => k === undefined ? CAP.ql.SELECT.from(e) : CAP.ql.SELECT.one.from(e).where(typeof k === 'object' ? k : { ID: k }), send: (ev, data) => ev && typeof ev === 'object' ? call(ev.event || ev.method, ev.data) : call(ev, data), tx: txOf(c => Object.assign(localOf(n, c), { context: c })) };
      Object.values(S3.ops).forEach(op => { o[op.name] = (...a) => call(op.name, args(op, a)); }); return o;
    };
    // cds.on('bootstrap', app => …), cds.once('served', …), cds.on('listening', …)
    const events = []; const emit = async (ev, ...a) => { for (const h of events.filter(x => x.ev === ev)) { if (h.once) events.splice(events.indexOf(h), 1); await h.fn(...a); } }; srv.express = CAP.express();
    // what cds.connect.to and cds.services know: services of this app, services of cds.requires, and the technical ones
    const TECH = /^(db|auth|aicore|llm|messaging|outbox|queue|audit-log|attachments|notifications|telemetry|html5-runtime|destinations|connectivity|toggles|extensibility|multitenancy|mcp|agents?)$/;
    const connect = async (n, o) => {
      const name = typeof n === 'string' ? n : (n && n.name) || ''; const s = localOf(name) || CAP.remote(srv, name, o); if (s) return s;
      if (!TECH.test(name) && !((srv.conf || {}).requires || {})[name] && !(cds.env.requires || {})[name]) throw new Error(`cds.connect.to('${name}'): neither the model nor cds.requires has a service with this name.${Object.keys(M.ext).length ? ` Imported services: ${Object.keys(M.ext).join(', ')}` : ' Import its API first: cds import <file>'}`);
      return { run: (q, p) => CAP.runAny(srv, q, p), kind: name === 'db' ? (srv.hana ? 'hana' : 'sqlite') : name };
    };
    const cdsLog = id => { const f = (...a) => srv.log(`[${id || 'cds'}] - ` + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); return { info: f, log: f, warn: f, error: f, debug: () => {}, trace: () => {} }; };
    const cds = {
      ApplicationService, Service: ApplicationService,
      service: { impl: fn => { const C = class extends ApplicationService { init() { return fn.call(this, this); } }; C._impl = true; return C; } },
      ql: CAP.ql, ...CAP.ql,
      User: CAP.User, context: { user: CAP.User.anonymous }, log: cdsLog, env: { requires: Object.assign({}, (srv.conf || {}).requires, srv.ai ? { aicore: { kind: 'aicore', credentials: srv.ai } } : {}), profiles: CAP.profiles(srv.profile) },
      run: (q, p) => CAP.runAny(srv, q, p), get db() { return { run: (q, p) => CAP.runAny(srv, q, p), kind: srv.hana ? 'hana' : 'sqlite' }; }, tx: (ctx, fn) => txOf(c => ({ context: c, run: (q, p) => CAP.runAny(srv, q, p) }))(ctx, fn), connect: { to: connect }, on: (ev, fn) => { events.push({ ev, fn }); return cds; }, once: (ev, fn) => { events.push({ ev, fn, once: true }); return cds; }, emit, app: srv.express, server: async () => ({ close() {} }),
      get services() { const l = Object.values(M.services).concat(srv.mocks); return Object.fromEntries(l.flatMap(x => { const o = localOf(x.name) || CAP.remote(srv, x.name); return [[x.name, o], [x.short, o]]; })); },
      // cds.entities.Books, cds.entities('my.shop').Books, cds.entities('CatalogService').Books
      get entities() { const l = Object.values(M.entities).map(e => [e.short, { name: e.name }]).concat(Object.values(M.views).map(e => [e.short, { name: e.full }])); const at = ns => { const s = M.services[ns] || M.ext[ns] || Object.values(M.services).find(x => x.short === ns); return s ? Object.fromEntries(Object.keys(s.entities).map(n => [n, { name: n, _svc: s.name }])) : Object.fromEntries(l.filter(([, e]) => !ns || e.name.startsWith(ns + '.'))); }; return Object.assign(at, Object.fromEntries(l)); },
      utils: { uuid: guid }, version: '9.4.1',
    };
    srv.cds = cds;
    srv.exec = q => (q._exp && Object.keys(q._exp).length && q.kind === 'SELECT' ? withExpand(srv, q) : srv.hana || q._raw || (q._cols || []).some(c => /[()]/.test(c)) ? sqlExec(srv, q) : execOn(srv.D, M, q, srv.user));
    Query.exec = srv.exec;
    const sdkMods = sdk(srv);
    const env = Object.assign({}, srv.env || {});
    if (srv.ai && srv.profile !== 'production') env.VCAP_SERVICES = JSON.stringify({ aicore: [{ name: 'aicore', label: 'aicore', credentials: srv.ai }] });
    const cache = {};
    const req = (from, name) => {
      if (name === '@sap/cds') return cds;
      if (name === 'dotenv') return { config: () => ({ parsed: {} }) };
      if (name === 'express') return CAP.expressModule;
      if (/^\.\.?\//.test(name)) { let p = (from.replace(/\/[^/]*$/, '') + '/' + name).split('/'); const st = []; p.forEach(x => { if (x === '..') st.pop(); else if (x !== '.') st.push(x); }); let f = st.join('/'); if (!at(f)) f = [f + '.js', f + '.json', f + '/index.js'].find(at) || f; if (!at(f)) throw Object.assign(new Error(`Cannot find module '${name}'\nRequire stack:\n- ${place(from)}`), { code: 'MODULE_NOT_FOUND' }); return load(f); }
      if (/^(node:)?fs(\/promises)?$/.test(name)) { const abs = p => { p = String(p); if (!p.startsWith('/')) p = root + '/' + p; const st = []; p.split('/').forEach(x => { if (x === '..') st.pop(); else if (x && x !== '.') st.push(x); }); return '/' + st.join('/'); }; const enoent = p => Object.assign(new Error(`ENOENT: no such file or directory, open '${p}'`), { code: 'ENOENT' });
        const readFileSync = p => { const a = abs(p); if (files[a] === undefined || !shipped(a)) throw enoent(place(a)); return files[a]; }; const readdirSync = p => { const a = abs(p).replace(/\/$/, '') + '/'; const names = new Set(Object.keys(files).filter(k => k.startsWith(a) && shipped(k)).map(k => k.slice(a.length).split('/')[0])); if (!names.size) throw enoent(place(a)); return [...names]; };
        const api = { readFileSync, readdirSync, existsSync: p => { const a = abs(p); return (files[a] !== undefined && shipped(a)) || Object.keys(files).some(k => k.startsWith(a + '/') && shipped(k)); } };
        return /promises/.test(name) ? { readFile: async p => readFileSync(p), readdir: async p => readdirSync(p) } : Object.assign(api, { promises: { readFile: async p => readFileSync(p), readdir: async p => readdirSync(p) } }); }
      if (/^(node:)?buffer$/.test(name)) return { Buffer: BAS.Buffer };
      if (/^node:|^(path|util|crypto)$/.test(name)) return name.includes('crypto') ? { randomUUID: guid } : name.includes('path') ? { join: (...a) => a.join('/').replace(/\/+/g, '/'), resolve: (...a) => a.join('/').replace(/\/+/g, '/'), basename: p => String(p).split('/').pop(), extname: p => (/\.[^./]+$/.exec(p) || [''])[0] } : {};
      if (!installed[name]) throw Object.assign(new Error(`Cannot find module '${name}'\nRequire stack:\n- ${place(from)}`), { code: 'MODULE_NOT_FOUND', hint: name });
      if (sdkMods[name]) return sdkMods[name];
      throw new Error(`The package ${name} is installed, but this practice runtime cannot load it. Supported: ${CAP.SUPPORTED.join(', ')}`);
    };
    function load(f) {
      if (cache[f]) return cache[f].exports;
      const module = { exports: {} }; cache[f] = module;
      if (/\.json$/.test(f)) { try { module.exports = JSON.parse(own[f]); } catch (e) { throw new Error(`${f}: ${e.message}`); } return module.exports; }
      let code = own[f];
      // ES module syntax → CommonJS (CAP Node.js projects are CommonJS by default)
      code = code.replace(/^\s*import\s+(\w+)\s+from\s+['"]([^'"]+)['"];?/gm, 'const $1 = require("$2");')
        .replace(/^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"];?/gm, (m, l, p) => `const {${l.replace(/\s+as\s+/g, ': ')}} = require("${p}");`)
        .replace(/^\s*import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"];?/gm, 'const $1 = require("$2");')
        .replace(/^\s*export\s+default\s+/m, 'module.exports = ').replace(/^\s*export\s+(class|function|const|async)/gm, '$1');
      const consoleObj = { log: (...a) => srv.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x, null, 2)).join(' ')), error: (...a) => srv.log(a.map(x => x && x.message ? x.message : typeof x === 'string' ? x : JSON.stringify(x)).join(' ')), warn: (...a) => srv.log(a.join(' ')), info: (...a) => srv.log(a.join(' ')) };
      const proc = { env, cwd: () => root, argv: [] };
      try { BAS.fileFn(['require', 'module', 'exports', 'console', 'process', 'cds', 'SELECT', 'INSERT', 'UPSERT', 'UPDATE', 'DELETE', '__filename', '__dirname', 'fetch', 'Buffer'], code, place(f))(n => req(f, n), module, module.exports, consoleObj, proc, cds, CAP.ql.SELECT, CAP.ql.INSERT, CAP.ql.UPSERT, CAP.ql.UPDATE, CAP.ql.DELETE, f, f.replace(/\/[^/]*$/, ''), BAS.fetcher(srv.sp ? BAS.spOf(srv.sp) : { id: '', fs: {} }), BAS.Buffer); }
      catch (e) { throw placed(e, f, e instanceof SyntaxError ? BAS.syntaxAt(code) : null); }
      return module.exports;
    }
    // an error with its place in the source: file, line, the line itself. One from a file that this one requires has it already
    function placed(e, f, syntax) {
      if (!e || e.orig || typeof e !== 'object') return e; const at = syntax || BAS.frames(e)[0]; if (!at && !f) return e;
      const file = at && at.file ? at.file.replace(/^\/home\/vcap\/app/, () => root) : f; const src = at ? BAS.srcLine(own[file], at) : '';
      return Object.assign(new Error(`${file.replace(root + '/', '')}${at ? ':' + at.line : ''}\n${src ? src + '\n' : ''}${e.name}: ${e.message}`), { orig: e });
    }
    const started = f => { try { return Promise.resolve(f()).catch(e => { throw placed(e); }); } catch (e) { throw placed(e); } };
    srv.load = load;
    // srv/server.js or server.js: code that runs before the services start. Its export can be a function that calls cds.server
    const ready = []; const own1 = ['/server.js', '/srv/server.js'].map(f => root + f).find(at); if (own1) { srv.custom = own1.replace(root + '/', ''); const f = load(own1); ready.push(started(async () => { await emit('bootstrap', srv.express); if (typeof f === 'function' && f !== cds.server) await f({}); })); }
    // implementation of each service: srv/<file>.js next to its .cds, or @impl. The handlers of a mocked service: srv/external/<file>.js
    Object.values(M.services).concat(srv.mocks).forEach(S2 => {
      const js = S2.file.replace(/\.(cds|csn)$/, '.js'); const inst = new ApplicationService(S2.name); services[S2.name] = inst; S2.inst = inst; S2.impl = null;
      if (own[js]) {
        const ex = load(js); S2.impl = js.replace(root + '/', '');
        let Impl = ex; if (Impl && typeof Impl === 'object' && Impl.default) Impl = Impl.default;
        if (typeof Impl === 'function' && Impl.prototype instanceof ApplicationService) { const o = new Impl(S2.name); o._h = []; services[S2.name] = o; S2.inst = o; ready.push(started(() => o.init())); }
        else if (typeof Impl === 'function') ready.push(started(() => Impl.call(inst, inst)));
      }
    });
    srv.ready = Promise.all(ready).then(() => emit('served', cds.services)).then(() => emit('listening', { server: srv.express, url: `http://localhost:${srv.port || 4004}` })).catch(e => { srv.log(`[ERROR] ${e.message}`); throw e; });
    return srv;
  };

  /* ---------- request handling ---------- */
  const err = (code, msg) => ({ status: code, body: { error: { code: String(code), message: msg } } });
  const STD = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
  // the answer for a request that CAP.check refused
  const refused = (srv, c) => { if (c.reason) srv.log(`[cds] - ${c.st} > ${c.reason}`); return c.st === 401 ? { status: 401, type: 'text/plain', headers: { 'www-authenticate': ['mocked', 'basic'].includes(srv.authKind) ? 'Basic realm="Users"' : 'Bearer' }, body: 'Unauthorized' } : c.st === 403 ? { status: 403, body: { error: { message: 'Forbidden', code: '403' } } } : err(c.st, c.reason || STD[c.st]); };
  CAP.refused = refused;
  function parseArgs(s) { const o = {}; if (!s) return o; s.split(/,(?=(?:[^']*'[^']*')*[^']*$)/).forEach(p => { const [k, ...v] = p.split('='); let val = decodeURIComponent(v.join('=').trim()); if (/^'.*'$/.test(val)) val = val.slice(1, -1).replace(/''/g, "'"); else if (!isNaN(val) && val !== '') val = Number(val); else if (val === 'true' || val === 'false') val = val === 'true'; o[k.trim()] = val; }); return o; }
  async function runHandlers(srv, S2, ev, entName, data, extra = {}) {
    const inst = S2.inst; const hs = (inst._h || []).filter(h => (h.ev === ev || h.ev === '*') && (!h.ent || [].concat(h.ent).some(x => (x && x.name || x) === entName)));
    let replied; let rejected = null; const user = extra.user || CAP.User.anonymous; if (srv.cds) srv.cds.context = { user, tenant: user.tenant, event: ev };
    // in production, the message of an internal error stays in the log: the caller gets the generic text (unless err.$sanitize is false)
    const failed = e => { const st = e.status || e.statusCode || (e.code >= 300 && e.code < 600 ? +e.code : 500); return err(st, srv.profile === 'production' && st >= 500 && e.$sanitize !== false ? STD[st] || STD[500] : e.message); };
    // req.reject(403), req.reject(403, 'text'), req.reject('text'), req.reject({ code, message })
    const why = (c, m, std) => { if (c && typeof c === 'object') { m = c.message; c = +(c.status || c.code) || std; } else if (typeof c !== 'number') { m = c; c = std; } return { status: c, message: m === undefined ? STD[c] || 'Error' : m }; };
    const req = { event: ev, data: data || {}, params: extra.params || [], target: entName ? { name: entName } : null, query: extra.query || null, user, tenant: user.tenant, headers: extra.headers || {}, http: { req: { headers: extra.headers || {} }, res: {} },
      error(c, m) { const x = why(c, m, 500); rejected = x; return this; }, reject(c, m) { const x = why(c, m, 400); throw Object.assign(new Error(x.message), { status: x.status, rejected: true }); },
      reply(x) { replied = x; return x; }, notify() {}, warn() {}, info() {} };
    try {
      for (const h of hs.filter(h => h.phase === 'before')) { await h.fn(req); if (rejected) break; }
      if (rejected) return failed(rejected);
      let result;
      const ons = hs.filter(h => h.phase === 'on');
      if (ons.length) { for (const h of ons) { const r = await h.fn(req, async () => extra.generic ? extra.generic(req) : undefined); if (r !== undefined) { result = r; break; } if (replied !== undefined) { result = replied; break; } if (rejected) break; } }
      else if (extra.generic) result = await extra.generic(req);
      else return err(501, `Service "${S2.short}" has no handler for "${ev}".`);
      if (rejected) return failed(rejected);
      for (const h of hs.filter(h => h.phase === 'after')) await h.fn(result, req);
      return { status: 200, result };
    } catch (e) {
      if (e.rejected) { if (e.status === 401 || e.status === 403) srv.log(`[cds] - ${e.status} > rejected by a handler: ${e.message}`); return failed(e); }
      // an error that the program did not expect is logged with its place in the source
      if (!e.logged) srv.log(`[cds] - ${e.status ? '' : `${e.name || 'Error'}: `}${e.message}`); if (!e.status) BAS.frames(e).slice(0, 4).forEach(x => srv.log(x.text.replace('at <anonymous> (', `at ${S2.short}.<anonymous> (`)));
      return failed(e.orig || e);
    }
  }
  const xmlType = t => { const b = String(t || 'String').replace(/^cds\./, ''); const m = /^(\w+)(?:\((\d+)(?:,\s*(\d+))?\))?/.exec(b) || []; const T = { UUID: 'Edm.Guid', String: 'Edm.String', LargeString: 'Edm.String', Integer: 'Edm.Int32', Int16: 'Edm.Int16', Int32: 'Edm.Int32', Int64: 'Edm.Int64', UInt8: 'Edm.Byte', Decimal: 'Edm.Decimal', Double: 'Edm.Double', Boolean: 'Edm.Boolean', Date: 'Edm.Date', Time: 'Edm.TimeOfDay', DateTime: 'Edm.DateTimeOffset', Timestamp: 'Edm.DateTimeOffset', Binary: 'Edm.Binary', LargeBinary: 'Edm.Binary', Vector: 'Edm.String' }[m[1]] || 'Edm.String'; return T + (m[2] && m[1] === 'String' ? `" MaxLength="${m[2]}` : '') + (m[1] === 'Decimal' && m[2] ? `" Precision="${m[2]}" Scale="${m[3] || 0}` : ''); };
  // the EDM type of an element, a parameter or a result: a structured type of the service has its own name, "many X" and "array of X" are collections
  const edmType = (S2, t) => {
    const b = bareType(t); const n = b.split('.').pop(); const own = (S2.types || {})[n] || (S2.entities[n] && !PRIM.test(b)); const al = (S2.alias || {})[n]; const one = own ? `${S2.short}.${n}` : xmlType(al && al !== 'struct' && !PRIM.test(b) ? al : b);
    return isMany(t) ? `Collection(${one.split('"')[0]})" Nullable="true` : one;
  };
  CAP.metadata = (S2) => `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="${S2.short}" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityContainer Name="EntityContainer">
${Object.values(S2.entities).map(e => `        <EntitySet Name="${e.name}" EntityType="${S2.short}.${e.name}"/>`).join('\n')}
${Object.values(S2.ops).map(o => o.kind === 'function' ? `        <FunctionImport Name="${o.name}" Function="${S2.short}.${o.name}"/>` : `        <ActionImport Name="${o.name}" Action="${S2.short}.${o.name}"/>`).join('\n')}
      </EntityContainer>
${Object.values(S2.entities).filter(e => e.ent).map(e => `      <EntityType Name="${e.name}">
        <Key><PropertyRef Name="${CAP.keyName(e)}"/></Key>
${CAP.elementsOf(e).map(x => `        <Property Name="${x.name}" Type="${edmType(S2, x.f.type)}"${x.f.key ? ' Nullable="false"' : ''}/>`).join('\n')}
      </EntityType>`).concat(Object.entries(S2.types || {}).map(([n, fs]) => `      <ComplexType Name="${n}">
${fs.map(f => `        <Property Name="${f.name}" Type="${edmType(S2, f.type)}"/>`).join('\n')}
      </ComplexType>`)).join('\n')}
${Object.values(S2.ops).map(o => `      <${o.kind === 'function' ? 'Function' : 'Action'} Name="${o.name}" IsBound="false">
${[...o.params.map(p => `        <Parameter Name="${p.name}" Type="${edmType(S2, p.type)}"/>`), ...(o.returns ? [`        <ReturnType Type="${edmType(S2, o.returns)}"/>`] : [])].join('\n')}
      </${o.kind === 'function' ? 'Function' : 'Action'}>`).concat(Object.values(S2.entities).flatMap(e => Object.values(e.actions || {}).map(o => `      <${o.kind === 'function' ? 'Function' : 'Action'} Name="${o.name}" IsBound="true">
        <Parameter Name="in" Type="${S2.short}.${e.name}"/>
${o.params.map(p => `        <Parameter Name="${p.name}" Type="${edmType(S2, p.type)}"/>\n`).join('')}${o.returns ? `        <ReturnType Type="${edmType(S2, o.returns)}"/>\n` : ''}      </${o.kind === 'function' ? 'Function' : 'Action'}>`))).join('\n')}
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;
  const PRIM = /^(cds\.)?(UUID|Boolean|Integer|Int16|Int32|Int64|UInt8|Decimal|Double|Date|Time|DateTime|Timestamp|String|LargeString|Binary|LargeBinary)\b/;
  function opResult(S2, op, result) {
    const v = result === undefined ? null : result; if (v === null && op.kind === 'action') return { status: 204, body: '' };
    const many = /^many /.test(op.returns); const base = op.returns.replace(/^many /, ''); const prim = PRIM.test(base) || !base; const t = prim ? xmlType(base).split('"')[0] : S2.entities[base] ? base : `${S2.short}.${base}`; const ctx = { '@odata.context': `$metadata#${many ? `Collection(${t})` : t}` };
    return { status: 200, body: !prim && !many && v && typeof v === 'object' && !Array.isArray(v) ? Object.assign(ctx, v) : Object.assign(ctx, { value: v }) };
  }
  CAP.run = (srv, S2, ev, target, data, x) => runHandlers(srv, S2, ev, target, data, x); // for the MCP adapter and agents
  // handle one HTTP request against a running server: returns { status, headers, body, type }
  CAP.handle = async (srv, method, url, body, headers = {}) => {
    const tr = srv.trace = { sql: [], ai: [] }; const r = await handleDb(srv, method, url, body, headers);
    if (window.PR && !srv.quiet && srv.M && !/^\/(?:$|favicon|\$fiori|mcp\/|a2a\/)/.test(url)) { const last = (decodeURIComponent(url.split('?')[0]).split('/').pop() || ''); const name = last.split('(')[0]; const op = Object.values(srv.M.services).map(x => x.ops[name] || Object.values(x.entities).map(e => (e.actions || {})[name.split('.').pop()]).find(Boolean)).find(Boolean); const t = r.body && typeof r.body === 'object' ? JSON.stringify(r.body) : String(r.body || '');
      PR.emit('cap-req', { root: srv.root || '', port: srv.port || 0, app: srv.app || '', profile: srv.profile || '', hana: !!srv.hana, auth: srv.authKind || '', user: srv.user || '', m: String(method).toUpperCase(), url: decodeURIComponent(url).slice(0, 300), op: op ? op.name : '', kind: op ? op.kind : '', body: body && typeof body === 'object' ? JSON.stringify(body).slice(0, 600) : '', st: r.status, res: t.slice(0, 700), sql: tr.sql.slice(0, 6), ai: tr.ai.slice(0, 4), csrf: Object.keys(r.headers || {}).some(h => /^x-csrf-token$/i.test(h)) }); }
    return r;
  };
  const handleDb = async (srv, method, url, body, headers) => {
    await srv.ready; const p0 = decodeURIComponent(url.split('?')[0]); let snap = null;
    // routes that srv/server.js added to the Express app come first
    if (srv.express && srv.express.stack.length) { if (srv.exec) Query.exec = srv.exec; let own; try { own = await CAP.routes(srv, srv.express, String(method).toUpperCase(), url, body, headers); } catch (e) { srv.log(`[error] - ${e.message}`); own = err(+e.status || 500, srv.profile === 'production' ? STD[+e.status || 500] || STD[500] : e.message); } if (own) return Object.assign(own, { ms: 2, headers: Object.assign({ 'content-type': own.type || 'application/json', 'x-powered-by': 'Express' }, own.headers) }); }
    const last = (p0.split('/').pop() || '').split('(')[0]; const isOp = !!(srv.M && Object.values(srv.M.services).some(S2 => S2.ops[last]));
    if (srv.hana && !isOp && p0 !== '/' && p0 !== '' && !/\$metadata$/.test(p0) && srv.M && !Object.values(srv.M.services).some(S2 => S2.path === p0.replace(/\/$/, ''))) {
      try { snap = CAP.hanaLoad(srv); } catch (e) { srv.log(`[error] - ${e.message}`); return { status: 500, headers: { 'content-type': 'application/json' }, body: { error: { code: String(e.code || '500'), message: e.message } } }; }
    }
    const r = await handle0(srv, method, url, body, headers);
    if (snap && r.status < 400) { try { CAP.hanaSave(srv, snap); } catch (e) { srv.log(`[error] - ${e.message}`); return { status: 500, headers: { 'content-type': 'application/json' }, body: { error: { code: String(e.code || '500'), message: e.message } } }; } }
    return r;
  };
  const handle0 = async (srv, method, url, body, headers = {}) => {
    method = method.toUpperCase(); const head = method === 'HEAD'; if (head) method = 'GET'; await srv.ready;
    const [pathPart, qs] = url.split('?'); const path = decodeURIComponent(pathPart);
    const q = {}; (qs || '').split('&').filter(Boolean).forEach(p => { const [k, ...v] = p.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); });
    const M = srv.M; const t0 = performance.now(); if (srv.exec) Query.exec = srv.exec;
    if (path !== '/' && path !== '' && !/^\/(favicon|\$fiori|mcp\/|a2a\/)/.test(path)) srv.log(`[odata] - ${head ? 'HEAD' : method} ${url}`);
    const done = r => { if (r.status >= 400) srv.log(`[error] - ${r.status} > ${head ? 'HEAD' : method} ${url}`); if (head) r.body = ''; r.ms = Math.round(performance.now() - t0 + 3); r.headers = Object.assign({ 'content-type': r.type || 'application/json;odata.metadata=minimal', 'x-correlation-id': guid(), 'odata-version': '4.0' }, r.headers || {}); return r; };
    if (path === '/' || path === '') return done(srv.profile === 'production' ? { status: 404, type: 'text/html', body: `Cannot ${method} /` } : { status: 200, type: 'text/html', body: 'index' }); // the index page belongs to the development profile
    const L = CAP.login(srv, headers); srv.user = L.user ? L.user.id : 'anonymous'; if (L.st) return done(refused(srv, { st: 401, reason: ['mocked', 'basic'].includes(srv.authKind) ? 'invalid credentials' : 'invalid or expired token, or a token for another application' }));
    const user = L.user; const run = (S3, ev, t, d, x) => runHandlers(srv, S3, ev, t, d, Object.assign({ user, headers }, x));
    if (BAS.capProto) { const pr = BAS.capProto(srv, method, path, body, headers, q, user); if (pr) return done(await pr); }
    const S2 = Object.values(M.services).concat(srv.mocks || []).filter(s => path === s.path || path.startsWith(s.path + '/')).sort((a, b) => b.path.length - a.path.length)[0];
    if (!S2) return done({ status: 404, type: 'text/html', body: `Cannot ${method} ${path}` });
    const sc = CAP.checkService(srv, S2, user); if (sc) return done(refused(srv, sc));
    const rest = path.slice(S2.path.length).replace(/^\//, '').replace(/^(\w+)\/(\d+|[\da-f]{8}-[\da-f-]{27})(?=\/|$)/i, (m0, e, k) => S2.entities[e] ? `${e}(${k})` : m0); // the key can be a part of the path: /Tickets/3
    if (!rest) return done({ status: 200, body: { '@odata.context': '$metadata', value: [...Object.keys(S2.entities).map(n => ({ name: n, url: n })), ...Object.values(S2.ops).filter(o => o.kind === 'function').map(o => ({ name: o.name, url: o.name, kind: 'FunctionImport' }))] } });
    if (rest === '$metadata') return done({ status: 200, type: 'application/xml', body: CAP.metadata(S2) });
    const m = /^(\w+)(?:\(((?:'(?:[^']|'')*'|[^')])*)\))?(?:\/([\w.$]+)(?:\((.*)\))?)?$/.exec(rest) || /^(\w+)\((.*)\)$/.exec(rest); if (!m) return done(err(404, `Invalid resource path "${rest}"`));
    const [, name, args, sub, subArgs] = m;
    const callOp = async (op, ev, data, target, x) => {
      if (op.kind === 'function' && method !== 'GET') return err(405, `Method ${method} is not allowed for function ${op.name}`);
      if (op.kind === 'action' && method !== 'POST') return err(405, `Method ${method} is not allowed for action ${op.name}. Use POST.`);
      for (const p of op.params) if (data[p.name] === undefined) data[p.name] = null;
      const r = await run(S2, ev, target, data, x); return r.body ? r : opResult(S2, op, r.result);
    };
    // functions and actions
    if (S2.ops[name]) {
      const op = S2.ops[name]; const c = CAP.check(op.a, name, user); if (c && c.st) return done(refused(srv, c));
      return done(await callOp(op, name, op.kind === 'function' ? parseArgs(args) : Object.assign({}, body), null));
    }
    const pe = S2.entities[name]; if (!pe) return done(err(404, `Invalid resource path "${name}"`));
    const ent = pe.ent; const key = CAP.keyOf(ent); const vkey = CAP.keyName(pe); const target = name; const full = `${S2.short}.${name}`; const table = srv.D[ent.name];
    // entities of a service that lives elsewhere have no table here: a handler has to ask that service
    const rows = table || new Proxy([], { get: () => { throw new Error(srv.hana ? `invalid table name: Could not find table/view ${full.replace(/\./g, '_').toUpperCase()} in schema ${srv.hana.schema}` : `SQLITE_ERROR: no such table: ${full.replace(/\./g, '_')}`); } });
    let keyVal = null; let given = {}; if (args !== undefined && args !== '') { given = parseArgs(args.includes('=') ? args : `${vkey}=${args}`); keyVal = given[vkey] !== undefined ? given[vkey] : Object.values(given)[0]; }
    const els = CAP.elementsOf(pe); const asked = Object.entries(given).map(([k, v]) => [(els.find(e => e.name === k) || { ref: key }).ref, v]); const it = x => asked.every(([k, v]) => String(x[k]) === String(v)); // one key, or several: Items(order='1',pos='10')
    const shown = CAP.elementsOf(pe).map(e => e.name); const show = x => CAP.project(pe, x); const cut = x => { if (!x || typeof x !== 'object') return x; const o = Object.assign({}, x); (pe.excl || []).forEach(k => delete o[k]); return o; };
    // a bound action or function: /Tickets(1)/DeskService.suggestReply
    const bo = sub && pe.actions[sub.split('.').pop()];
    const ev = bo ? bo.name : { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' }[method] || method;
    const ec = CAP.checkEntity(pe, ev, user, full); if (ec && ec.st) return done(refused(srv, ec)); const only = ec && ec.where; const mine = x => (!only || CAP.matches(show(x), only, user)) && (!pe.where || CAP.matches(x, pe.where, user));
    if (bo) {
      const c = CAP.check(bo.a, bo.name, user); if (c && c.st) return done(refused(srv, c)); const row = rows.find(it); if (!row) return done(err(404, 'Not Found')); if (!mine(row)) return done(refused(srv, { st: 403, reason: `${full}(${keyVal}) does not match the condition of @restrict` }));
      return done(await callOp(bo, bo.name, bo.kind === 'function' ? parseArgs(subArgs) : Object.assign({}, body), target, { params: [keyVal] }));
    }
    if (sub && sub !== '$count' && !(keyVal !== null && shown.includes(sub))) return done(err(404, `Invalid resource path "${rest}"`));
    // the associations of ?$expand=, unless the handler has filled them already
    const deeper = async l => { if (!q.$expand || !table) return l; const ex = Object.fromEntries(Object.entries(expandOf(q.$expand)).filter(([k]) => l.some(x => x && x[k] === undefined))); return Object.keys(ex).length ? expand(srv, ent, l, ex) : l; };
    if (method === 'GET') {
      if (keyVal !== null) {
        const r = await run(S2, 'READ', target, {}, { params: [keyVal], query: CAP.queryOf(`${S2.name}.${name}`, q, given), generic: async () => { const x = rows.find(it); return x && mine(x) ? (await deeper([show(x)]))[0] : null; } });
        if (r.body) return done(r); if (!r.result) return done(err(404, 'Not Found'));
        const one = cut(Array.isArray(r.result) ? r.result[0] : r.result);
        return done(sub ? { status: 200, body: { '@odata.context': `$metadata#${name}(${keyVal})/${sub}`, value: one[sub] === undefined ? null : one[sub] } } : { status: 200, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, one) });
      }
      const r = await run(S2, 'READ', target, {}, { query: CAP.queryOf(`${S2.name}.${name}`, q), generic: async () => {
        let out = rows.filter(mine).map(show);
        if (q.$filter) { const parts = q.$filter.split(/\s+and\s+/i); out = out.filter(row => parts.every(p => { const mm = /^(\w+)\s+(eq|ne|gt|lt|ge|le)\s+(.+)$/.exec(p.trim()); if (!mm) { const c = /^contains\((\w+),\s*'([^']*)'\)$/.exec(p.trim()); return c ? String(row[c[1]] || '').toLowerCase().includes(c[2].toLowerCase()) : true; } let v = mm[3].trim(); v = /^'.*'$/.test(v) ? v.slice(1, -1) : v === 'null' ? null : isNaN(v) ? v : Number(v); const x = row[mm[1]]; return { eq: x == v, ne: x != v, gt: x > v, lt: x < v, ge: x >= v, le: x <= v }[mm[2]]; })); }
        if (q.$orderby) { const [c, d] = q.$orderby.split(/\s+/); out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (d === 'desc' ? -1 : 1)); }
        q._n = out.length; if (q.$skip) out = out.slice(+q.$skip); if (q.$top) out = out.slice(0, +q.$top);
        return deeper(out);
      } });
      if (r.body) return done(r);
      let out = Array.isArray(r.result) ? r.result : r.result ? [r.result] : []; if (sub === '$count') return done({ status: 200, type: 'text/plain', body: String(q._n === undefined ? out.length : q._n) });
      if (pe.excl && pe.excl.length) out = out.map(cut);
      if (q.$select) { const cols = q.$select.split(',').map(s => s.trim()); if (!cols.includes(vkey)) cols.unshift(vkey); if (q.$expand) cols.push(...Object.keys(expandOf(q.$expand))); out = out.map(x => Object.fromEntries(cols.map(c => [c, x[c] === undefined ? null : x[c]]))); }
      const b = { '@odata.context': `$metadata#${name}` }; if (q.$count === 'true') b['@odata.count'] = q._n === undefined ? out.length : q._n; b.value = out;
      return done({ status: 200, body: b });
    }
    if (method === 'POST') {
      if (keyVal !== null) return done(err(405, 'Method POST is not allowed on a single entity'));
      const d = Object.assign({}, body); const r = await run(S2, 'CREATE', target, d, { query: CAP.ql.INSERT.into(`${S2.name}.${name}`).entries(d), generic: async rq => { const q1 = new Query('INSERT', ent.name).entries(CAP.unproject(pe, rq.data)); await q1; return show(q1._made[0]); } }); // the new row with its generated values
      if (r.body) return done(r); return done({ status: 201, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, r.result) });
    }
    // changing a row that exists but is not covered by the condition of @restrict: 403, not 404
    const row = keyVal === null || !table ? null : rows.find(it); if (row && !mine(row)) return done(refused(srv, { st: 403, reason: `${full}(${keyVal}) does not match the condition of @restrict` }));
    if (method === 'PATCH' || method === 'PUT') {
      if (keyVal === null) return done(err(405, `Method ${method} is only allowed on a single entity, like ${name}(${vkey}=...)`));
      const d = Object.assign({}, body); const r = await run(S2, 'UPDATE', target, d, { params: [keyVal], query: CAP.ql.UPDATE(`${S2.name}.${name}`, given).with(d), generic: async rq => { if (!table) return rows.length; if (!row) return null; Object.assign(row, CAP.unproject(pe, rq.data)); if ('modifiedAt' in row) { row.modifiedAt = new Date().toISOString(); row.modifiedBy = user.id; } return show(row); } });
      if (r.body) return done(r); if (!r.result) return done(err(404, 'Not Found')); return done({ status: 200, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, r.result) });
    }
    if (method === 'DELETE') {
      if (keyVal === null) return done(err(405, 'Method DELETE is only allowed on a single entity'));
      const r = await run(S2, 'DELETE', target, {}, { params: [keyVal], query: CAP.ql.DELETE.from(`${S2.name}.${name}`, given), generic: async () => { const i = rows.findIndex(it); if (i < 0) return null; rows.splice(i, 1); return 1; } });
      if (r.body) return done(r); if (!r.result) return done(err(404, 'Not Found')); return done({ status: 204, body: '' });
    }
    return done(err(405, `Method ${method} is not allowed`));
  };

  /* ---------- .http files (REST Client) ---------- */
  CAP.parseHttp = text => {
    const vars = {}; const reqs = []; let cur = null;
    String(text).split('\n').forEach((line, i) => {
      const vm = /^@(\w+)\s*=\s*(.*)$/.exec(line.trim()); if (vm && !cur) { vars[vm[1]] = vm[2].trim(); return; }
      if (/^###/.test(line)) { if (cur) reqs.push(cur); cur = null; return; }
      const rm = /^(GET|POST|PATCH|PUT|DELETE)\s+(\S+)(?:\s+HTTP\/[\d.]+)?\s*$/i.exec(line.trim());
      if (rm && !cur) { cur = { line: i, method: rm[1].toUpperCase(), url: rm[2], headers: {}, body: '', inBody: false }; return; }
      if (!cur) return;
      if (!cur.inBody) { const hm = /^([\w-]+)\s*:\s*(.*)$/.exec(line.trim()); if (hm) { cur.headers[hm[1].toLowerCase()] = hm[2]; return; } if (!line.trim()) { cur.inBody = true; return; } }
      else cur.body += line + '\n';
    });
    if (cur) reqs.push(cur);
    const sub = s => String(s).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => vars[k] !== undefined ? vars[k] : m);
    return reqs.map(r => ({ ...r, url: sub(r.url), body: sub(r.body.trim()), headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k, sub(v)])) }));
  };
})();
