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
  const strip = s => String(s || '').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, m => ' '.repeat(m.length));
  const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase();
  CAP.svcPath = (name, ann) => { const p = /@\(?\s*path\s*:\s*'([^']+)'/.exec(ann || '') || /@path\s*:\s*'([^']+)'/.exec(ann || ''); const base = p ? p[1].replace(/^\//, '') : kebab(name.split('.').pop().replace(/Service$/, '') || name); return '/odata/v4/' + base; };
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
  function fields(body, file, src, off, types) {
    const out = []; const re = /(?:@[\w.]+(?:\s*:\s*(?:'[^']*'|[\w.#]+)|\s*\([^)]*\))?\s*)*(key\s+)?(\w+)\s*:\s*([^;]+);/g; let m;
    // remove inline annotation lines before parsing
    while ((m = re.exec(body))) {
      let [, key, name, rest] = m; rest = rest.trim();
      const def = /\s+default\s+(.+)$/i.exec(rest); if (def) rest = rest.slice(0, def.index).trim();
      const nn = /\s+not\s+null\s*$/i.test(rest); rest = rest.replace(/\s+not\s+null\s*$/i, '');
      const loc = /^localized\s+/.test(rest); if (loc) rest = rest.replace(/^localized\s+/, '');
      const typeName = rest.split(/[\s(]/)[0];
      if (!KNOWN.test(rest) && !types[typeName] && !/^[A-Z]/.test(typeName)) { const [l, c] = lineOf(src, off + m.index + m[0].indexOf(rest)); throw new CdsErr(file, l, c, `No artifact has been found with name “${typeName}”`); }
      const cm = /^(?:sap\.common\.)?(Currency|Country|Language)$/.exec(rest); if (cm) { name = name + '_code'; rest = cm[1] === 'Currency' ? 'String(3)' : cm[1] === 'Country' ? 'String(3)' : 'String(14)'; }
      const f = { name, type: rest, key: !!key, nn }; if (loc) f.localized = true;
      if (def) f.def = def[1].trim().replace(/^'(.*)'$/, '$1');
      const as = /^(Association|Composition)\s+(?:to|of)\s+(?:many\s+|one\s+)?([\w.]+)/.exec(rest); if (as) { f.assoc = as[1]; f.target = as[2]; f.many = /\bmany\b/.test(rest); }
      const vec = /^(?:cds\.)?Vector\s*\(\s*(\d+)\s*\)/.exec(rest); if (vec) f.vec = +vec[1];
      out.push(f);
    }
    return out;
  }
  /* parse all .cds files of a project into a model */
  CAP.model = files => {
    const M = { entities: {}, services: {}, errors: [], files: [] };
    const cds = Object.keys(files).filter(f => /\.cds$/.test(f) && !/node_modules|\/gen\//.test(f)).sort((a, b) => (/\/db\//.test(b) - /\/db\//.test(a)) || a.localeCompare(b));
    const types = {};
    cds.forEach(file => {
      const raw = files[file]; const src = strip(raw); M.files.push(file);
      try {
        // brace balance
        let d = 0; for (let i = 0; i < src.length; i++) { if (src[i] === '{') d++; if (src[i] === '}') { d--; if (d < 0) { const [l, c] = lineOf(src, i); throw new CdsErr(file, l, c, 'Extraneous input “}”'); } } }
        if (d > 0) { const [l, c] = lineOf(src, src.length); throw new CdsErr(file, l, c, 'Missing “}” at end of file'); }
        const ns = (/^\s*namespace\s+([\w.]+)\s*;/m.exec(src) || [])[1] || '';
        const q = n => (ns ? ns + '.' : '') + n;
        const usings = {}; src.replace(/using\s*\{([^}]*)\}\s*from\s*'([^']+)'/g, (_, list, from) => { list.split(',').forEach(x => { const mm = /([\w.]+)(?:\s+as\s+(\w+))?/.exec(x.trim()); if (mm) usings[mm[2] || mm[1].split('.').pop()] = mm[1]; }); });
        src.replace(/using\s+([\w.]+)\s+as\s+(\w+)\s+from/g, (_, full, al) => { usings[al] = full; });
        src.replace(/\btype\s+(\w+)\s*:\s*([^;{]+);/g, (_, n, t) => { types[n] = t.trim(); });
        src.replace(/\btype\s+(\w+)\s*:?\s*\{([^}]*)\}/g, (_, n, b) => { types[n] = 'struct'; M.types = M.types || {}; M.types[n] = b.split(';').map(x => x.trim()).filter(Boolean).map(x => { const [fn, ft] = x.split(':').map(y => y.trim()); return { name: fn, type: ft || 'String' }; }); });
        // services
        const svcRe = /((?:@[^\n]*\n\s*)*)service\s+([\w.]+)\s*(@\([^)]*\)|@path\s*:\s*'[^']*')?\s*\{/g; let sm; const svcRanges = [];
        while ((sm = svcRe.exec(src))) {
          const open = src.indexOf('{', sm.index + sm[0].length - 1); const close = block(src, open); svcRanges.push([sm.index, close]);
          const body = src.slice(open + 1, close); const name = q(sm[2]);
          const S = M.services[name] = { name, short: sm[2], path: CAP.svcPath(sm[2], (sm[1] || '') + (sm[3] || '')), file, entities: {}, ops: {}, requires: (/@requires\s*:\s*'([^']+)'/.exec(sm[1] || '') || [])[1] || '', annos: (sm[1] || '') + (sm[3] || ''), mcp: /@mcp\b/.test(sm[1] || ''), agent: /@agent\b/.test(sm[1] || '') };
          // entities defined inline in the service (cds init --add tiny-sample)
          { const ieRe = /entity\s+(\w+)\s*\{/g; let ie; while ((ie = ieRe.exec(body))) { const o2 = body.indexOf('{', ie.index + ie[0].length - 1); const c2 = block(body, o2); const full = name + '.' + ie[1];
            M.entities[full] = { name: full, short: ie[1], ns: name, file, fields: fields(body.slice(o2 + 1, c2), file, src, open + 1 + o2 + 1, types) }; S.entities[ie[1]] = { name: ie[1], base: full, excl: [] }; } }
          body.replace(/entity\s+(\w+)\s+as\s+(?:projection\s+on|select\s+from)\s+([\w.]+)(\s+excluding\s*\{([^}]*)\})?/g, (_, en, base, _x, excl) => { const parts = base.split('.'); let full = base; if (usings[parts[0]]) full = usings[parts[0]] + (parts.length > 1 ? '.' + parts.slice(1).join('.') : ''); S.entities[en] = { name: en, base: full, excl: (excl || '').split(',').map(x => x.trim()).filter(Boolean) }; });
          body.replace(/\b(function|action)\s+(\w+)\s*\(([^)]*)\)\s*(?:returns\s+([^;]+))?;/g, (_, kind, on, params, ret) => {
            S.ops[on] = { kind, name: on, params: params.split(',').map(p => p.trim()).filter(Boolean).map(p => { const [pn, pt] = p.split(':').map(x => x.trim()); return { name: pn, type: pt || 'String' }; }), returns: (ret || '').trim().replace(/^array\s+of\s+/, 'many ') };
          });
        }
        // entities outside services
        const entRe = /entity\s+(\w+)\s*(?::\s*([\w.,\s]+?))?\s*\{/g; let em;
        while ((em = entRe.exec(src))) {
          if (svcRanges.some(([a, b]) => em.index > a && em.index < b)) continue;
          const open = src.indexOf('{', em.index + em[0].length - 1); const close = block(src, open);
          const aspects = (em[2] || '').split(',').map(x => x.trim()).filter(Boolean);
          let fl = [];
          aspects.forEach(a => { const n = a.split('.').pop(); if (ASPECTS[n]) fl.push(...ASPECTS[n].map(x => ({ ...x }))); else if (!usings[n] && !M.entities[q(n)]) { const [l, c] = lineOf(src, em.index); throw new CdsErr(file, l, c, `No artifact has been found with name “${a}”`); } });
          fl = fl.concat(fields(src.slice(open + 1, close), file, src, open + 1, types));
          M.entities[q(em[1])] = { name: q(em[1]), short: em[1], ns, file, fields: fl };
        }
      } catch (e) { M.errors.push(e instanceof CdsErr ? e : new CdsErr(file, 1, 1, e.message)); }
    });
    // resolve service projections
    Object.values(M.services).forEach(S => Object.values(S.entities).forEach(e => {
      const base = M.entities[e.base] || Object.values(M.entities).find(x => x.short === e.base.split('.').pop());
      if (!base) M.errors.push(new CdsErr(S.file, 1, 1, `No artifact has been found with name “${e.base}”`)); else e.ent = base;
    }));
    return M;
  };
  CAP.keyOf = ent => (ent.fields.find(f => f.key) || ent.fields[0] || { name: 'ID' }).name;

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
  CAP.db = (M, files, root) => {
    const D = {};
    Object.values(M.entities).forEach(e => {
      const csvFile = Object.keys(files).find(f => f.startsWith(root + '/') && /\/(db|srv)\/(data|csv)\//.test(f) && (f.endsWith('/' + e.name.replace(/\.(?=[^.]*$)/, '-') + '.csv') || f.endsWith('/' + e.name.replace(/\./g, '-') + '.csv') || f.endsWith('/' + e.name + '.csv')));
      D[e.name] = csvFile ? CAP.csv(files[csvFile]).map(r => { const o = {}; e.fields.forEach(f => { if (f.assoc && !f.many) { const fk = f.name + '_' + 'ID'; if (r[fk] !== undefined) o[fk] = /^-?\d+$/.test(r[fk]) ? +r[fk] : r[fk]; } else if (!f.assoc) o[f.name] = r[f.name] !== undefined ? conv(f, r[f.name]) : (f.def !== undefined ? conv(f, f.def) : null); }); if (e.fields.some(f => f.name === 'ID' && f.type === 'UUID') && !o.ID) o.ID = guid(); return o; }) : [];
      D[e.name]._csv = csvFile || null;
    });
    return D;
  };
  CAP.columns = e => e.fields.filter(f => !f.many).map(f => f.assoc ? { name: f.name + '_ID', type: 'UUID', fk: f } : f);

  /* ---------- queries (cds.ql subset) ---------- */
  class Query {
    constructor(kind, target) { this.kind = kind; this.target = target; this._where = null; this._cols = null; this._limit = null; this._order = null; this._one = false; }
    columns(...c) { this._cols = c.flat().map(x => typeof x === 'string' ? x : x && x.ref ? x.ref[0] : String(x)); return this; }
    where(w, ...vals) { if (Array.isArray(w) && w.raw) { this._raw = (this._raw ? this._raw + ' AND ' : '') + '(' + w.reduce((a, str, i) => a + str + (i < vals.length ? CAP.lit(vals[i]) : ''), '') + ')'; return this; } if (typeof w === 'string' && /\(|\b(like|in|between|or)\b|[<>]/i.test(w)) { let k = 0; this._raw = (this._raw ? this._raw + ' AND ' : '') + '(' + w.replace(/\?/g, () => CAP.lit(vals[k++])) + ')'; return this; } if (typeof w === 'string') { const o = {}; const parts = w.split(/\s+and\s+/i); let k = 0; parts.forEach(p => { const mm = /(\w+)\s*=\s*(\?|'[^']*'|[\w.-]+)/.exec(p); if (mm) o[mm[1]] = mm[2] === '?' ? vals[k++] : mm[2].replace(/^'|'$/g, ''); }); this._where = Object.assign(this._where || {}, o); } else this._where = Object.assign(this._where || {}, w); return this; }
    limit(n, o) { this._limit = [n, o || 0]; return this; }
    orderBy(...o) { this._order = o.flat(); return this; }
    entries(...e) { this._entries = e.flat(); return this; }
    with(d) { this._data = d; return this; }
    set(d) { this._data = d; return this; }
    then(res, rej) { return Promise.resolve().then(() => (Query.exec || (() => { throw new Error('No database connection'); }))(this)).then(res, rej); }
  }
  const tgt = t => typeof t === 'string' ? t : t && t.name ? t.name : String(t);
  CAP.ql = {
    SELECT: Object.assign((...c) => ({ from: t => new Query('SELECT', tgt(t)).columns(...c) }), { from: (t, k) => { const q = new Query('SELECT', tgt(t)); if (k !== undefined) { q._one = true; q.where(typeof k === 'object' ? k : { ID: k }); } return q; }, one: { from: (t, k) => { const q = CAP.ql.SELECT.from(t, k); q._one = true; return q; } } }),
    INSERT: { into: t => new Query('INSERT', tgt(t)) },
    UPSERT: { into: t => new Query('UPSERT', tgt(t)) },
    UPDATE: Object.assign(t => new Query('UPDATE', tgt(t)), { entity: t => new Query('UPDATE', tgt(t)) }),
    DELETE: { from: t => new Query('DELETE', tgt(t)) },
  };
  CAP.Query = Query;
  const match = (r, w) => !w || Object.entries(w).every(([k, v]) => String(r[k]) === String(v));
  function execOn(D, M, q) {
    let name = q.target; let rows = D[name];
    if (!rows) { const e = Object.values(M.entities).find(x => x.short === name || x.name.endsWith('.' + name)); if (e) { name = e.name; rows = D[name]; } }
    if (!rows) { for (const S of Object.values(M.services)) { const pe = S.entities[name.split('.').pop()]; if (pe && pe.ent) { name = pe.ent.name; rows = D[name]; break; } } }
    if (!rows) throw Object.assign(new Error(`no such table: ${q.target.replace(/\./g, '_')}`), { code: 'SQLITE_ERROR' });
    const ent = M.entities[name];
    if (q.kind === 'SELECT') {
      let out = rows.filter(r => match(r, q._where));
      if (q._order) { const [col, dir] = String(q._order[0]).split(/\s+/); out = out.slice().sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (/desc/i.test(dir || '') ? -1 : 1)); }
      if (q._limit) out = out.slice(q._limit[1], q._limit[1] + q._limit[0]);
      out = out.map(r => { const o = {}; (q._cols && q._cols.length && q._cols[0] !== '*' ? q._cols : Object.keys(r)).forEach(c => { o[c] = r[c] === undefined ? null : r[c]; }); return o; });
      return q._one ? (out[0] || null) : out;
    }
    if (q.kind === 'INSERT' || q.kind === 'UPSERT') {
      (q._entries || []).forEach(e => { const o = {}; ent.fields.forEach(f => { if (!f.assoc) o[f.name] = e[f.name] !== undefined ? e[f.name] : f.def !== undefined ? conv(f, f.def) : null; }); if (ent.fields.some(f => f.name === 'ID' && f.type === 'UUID') && !o.ID) o.ID = guid(); if (ent.fields.some(f => f.name === 'createdAt')) { o.createdAt = o.modifiedAt = new Date().toISOString(); o.createdBy = o.modifiedBy = 'anonymous'; }
        const k = CAP.keyOf(ent); const ex = rows.findIndex(r => String(r[k]) === String(o[k]));
        if (ex >= 0) { if (q.kind === 'INSERT') throw Object.assign(new Error('Entity already exists'), { code: 400 }); rows[ex] = Object.assign(rows[ex], e); } else rows.push(o); });
      return { affectedRows: (q._entries || []).length };
    }
    if (q.kind === 'UPDATE') { let n = 0; rows.forEach(r => { if (match(r, q._where)) { Object.assign(r, q._data || {}); n++; } }); return n; }
    if (q.kind === 'DELETE') { const before = rows.length; for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i], q._where)) rows.splice(i, 1); return before - rows.length; }
    throw new Error('Unsupported query');
  }

  /* ---------- SQL backends: SAP HANA Cloud (HDI container) or the in-memory SQLite stand-in ---------- */
  CAP.lit = (v, f) => { if (v === null || v === undefined) return 'NULL'; if (f && f.vec) return `TO_REAL_VECTOR('${typeof v === 'string' ? v : JSON.stringify(Array.from(v))}')`; if (Array.isArray(v) || v instanceof Float32Array) return `TO_REAL_VECTOR('${JSON.stringify(Array.from(v))}')`; if (typeof v === 'number') return String(v); if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; return `'${String(v).replace(/'/g, "''")}'`; };
  CAP.tableOf = e => e.name.replace(/\./g, '_').toUpperCase();
  const VEC_FN = /\b(cosine_similarity|l2distance|to_real_vector|vector_embedding)\s*\(/i;
  function entOf(M, target) {
    let e = M.entities[target] || Object.values(M.entities).find(x => x.short === target || x.name.endsWith('.' + target));
    if (!e) for (const S2 of Object.values(M.services)) { const pe = S2.entities[String(target).split('.').pop()]; if (pe && pe.ent) { e = pe.ent; break; } }
    return e;
  }
  CAP.entOf = entOf;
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
      Object.values(srv.M.entities).forEach(e => { const cols = CAP.columns(e); const rows = srv.D[e.name] || [];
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
  const whereSql = (q, ent) => { const parts = []; if (q._where) Object.entries(q._where).forEach(([k, v]) => { const f = ent.fields.find(x => x.name === k); parts.push(`${col(k)} = ${CAP.lit(v, f)}`); }); if (q._raw) parts.push(q._raw); return parts.length ? ' WHERE ' + parts.join(' AND ') : ''; };
  function sqlExec(srv, q) {
    const M = srv.M; const ent = entOf(M, q.target);
    if (!ent) throw Object.assign(new Error(srv.hana ? `invalid table name: Could not find table/view ${String(q.target).replace(/\./g, '_').toUpperCase()} in schema ${srv.hana.schema}` : `no such table: ${String(q.target).replace(/\./g, '_')}`), { code: srv.hana ? 259 : 'SQLITE_ERROR' });
    const T = `"${CAP.tableOf(ent)}"`;
    if (q.kind === 'SELECT') {
      const cols = q._cols && q._cols.length && q._cols[0] !== '*' ? q._cols.map(c => { const a = /^(.*?)\s+as\s+(\w+)$/i.exec(c); return a ? `${col(a[1].trim())} AS "${a[2]}"` : col(c); }).join(', ') : '*';
      const order = q._order ? ' ORDER BY ' + q._order.map(o => { const [c, d] = String(o).trim().split(/\s+(?=asc$|desc$)/i); const al = (q._cols || []).some(x => new RegExp(`\\s+as\\s+${c}$`, 'i').test(x)); return `${al ? `"${c}"` : col(c)}${d ? ' ' + d.toUpperCase() : ''}`; }).join(', ') : '';
      const lim = q._one ? ' LIMIT 1' : q._limit ? ` LIMIT ${q._limit[0]} OFFSET ${q._limit[1] || 0}` : '';
      const rs = runSql(srv, `SELECT ${cols} FROM ${T}${whereSql(q, ent)}${order}${lim}`);
      const out = rowsOf(rs, ent); return q._one ? (out[0] || null) : out;
    }
    if (!srv.hana) return execOn(srv.D, M, q);
    const cols = CAP.columns(ent);
    if (q.kind === 'INSERT' || q.kind === 'UPSERT') {
      const key = CAP.keyOf(ent); let n = 0;
      (q._entries || []).forEach(e0 => { const e = Object.assign({}, e0); if (cols.some(c => c.name === 'ID' && c.type === 'UUID') && !e.ID) e.ID = guid(); if (cols.some(c => c.name === 'createdAt')) { e.createdAt = e.modifiedAt = new Date().toISOString(); e.createdBy = e.modifiedBy = srv.user || 'anonymous'; }
        cols.forEach(c => { if (e[c.name] === undefined && c.def !== undefined) e[c.name] = conv(c, c.def); });
        if (q.kind === 'UPSERT') runSql(srv, `DELETE FROM ${T} WHERE ${col(key)} = ${CAP.lit(e[key])}`);
        runSql(srv, `INSERT INTO ${T} (${cols.map(c => col(c.name)).join(', ')}) VALUES (${cols.map(c => CAP.lit(e[c.name], c)).join(', ')})`); n++; });
      return { affectedRows: n };
    }
    if (q.kind === 'UPDATE') { const d = q._data || {}; const set = Object.entries(d).map(([k, v]) => `${col(k)} = ${CAP.lit(v, cols.find(c => c.name === k))}`); if (!set.length) return 0; const r = runSql(srv, `UPDATE ${T} SET ${set.join(', ')}${whereSql(q, ent)}`); return r.n || 0; }
    if (q.kind === 'DELETE') { const r = runSql(srv, `DELETE FROM ${T}${whereSql(q, ent)}`); return r.n || 0; }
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
  function orchDeployment(rg) {
    const deps = (S.ai && S.ai.deployments || []).filter(d => d.status === 'RUNNING' && (d.rg || 'default') === rg && (S.ai.configs || []).some(c => c.id === d.config && c.scenario === 'orchestration'));
    if (!deps.length) throw new Error(`No deployment matched the given criteria: {"scenarioId":"orchestration","executableId":"orchestration"}. Make sure the deployment is successful and it is available in the "${rg}" resource group.`);
    return deps[0];
  }
  function modelOk(name, kind) {
    const m = (typeof MODELS !== 'undefined' ? MODELS : []).find(x => x.id === name);
    if (!m) throw Object.assign(new Error(`Request failed with status code 400.\nError message: 400 - LLM Module: Model ${name} in version latest not found.`), { status: 400 });
    if (kind === 'chat' && !m.caps.includes('Text Generation')) throw Object.assign(new Error(`Request failed with status code 400.\nError message: 400 - LLM Module: Model ${name} does not support chat completion.`), { status: 400 });
    if (kind === 'embed' && !m.caps.includes('Embedding')) throw Object.assign(new Error(`Request failed with status code 400.\nError message: 400 - Model ${name} does not support embeddings.`), { status: 400 });
    return m;
  }
  // the response object of the orchestration client over the answer of the API
  function respObj(data) {
    const fr = data.final_result || {}; const ch = i => (fr.choices || [])[i || 0] || {}; const msg = i => ch(i).message || {};
    return { data, rawResponse: { status: 200, data }, getContent: i => msg(i).content, getFinishReason: i => ch(i).finish_reason, getTokenUsage: () => fr.usage, getAssistantMessage: i => msg(i), getAllMessages: i => [...((data.intermediate_results || {}).templating || []), msg(i)],
      getToolCalls: i => msg(i).tool_calls, getRefusal: i => msg(i).refusal, getIntermediateResults: () => data.intermediate_results, getIntermediateFailures: () => data.intermediate_failures };
  }
  const ent = e => typeof e === 'string' ? { type: e } : e;
  // one module set of the API from the camelCase configuration of the client; messages of the request follow the template
  function modulesOf(c, messages) {
    const pt = c.promptTemplating || (c.llm ? { model: { name: c.llm.model_name || c.llm.name, params: c.llm.model_params }, prompt: c.templating } : null);
    if (!pt || !pt.model || !pt.model.name) throw Object.assign(new Error('Request failed with status code 400.\nError message: 400 - The promptTemplating module needs a model: promptTemplating: { model: { name: "..." } }'), { status: 400 });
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
        sets.forEach(x => { const g = x.grounding && x.grounding.config; const ph = (g || {}).placeholders || {}; if (g && (!(ph.input || []).length || !ph.output)) throw Object.assign(new Error('Request failed with status code 400.\nError message: 400 - Grounding Module: placeholders.input and placeholders.output are required.'), { status: 400 });
          ((g || {}).filters || []).filter(f => f.data_repository_type !== 'help.sap.com').forEach(f => { f.data_repositories = (f.data_repositories || ['*']).map(id => { if (id === '*') return id; const r = (S.ai.repos || []).find(y => (y.rg || 'default') === rg && [y.id, y.name, y.tag, y.title].includes(id)); if (!r) throw Object.assign(new Error(`Request failed with status code 400.\nError message: 400 - Grounding Module: Data repository ${id} not found in resource group ${rg}.`), { status: 400 }); return r.id; }); }); });
        srv.log(`[ai-sdk] POST ${dep.url || 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/' + dep.id}/v2/completion (resource group ${rg}${names.length ? `, model ${names.join(', then ')}` : ''})`);
        const via = AIC._via; AIC._via = 'cap'; let st, data; try { [st, data] = AIC.orchestrate(body, rg, 2, dep); } finally { AIC._via = via; }
        if (st !== 200) { const e = [].concat(data.error || data).pop(); throw Object.assign(new Error(`Request failed with status code ${st}.\nError message: ${/^\d+ - /.test(e.message) ? e.message : `${e.code || st} - ${e.location || 'Request'}: ${e.message}`}`), { status: st, cause: { response: { status: st, data } } }); }
        const inter = data.intermediate_results || {}; const g = AIC.lastGround;
        if (inter.grounding && g) srv.log(`[ai-sdk] grounding: ${g.n} chunk(s) retrieved for "${g.q.slice(0, 60)}" from ${g.docs.join(', ') || 'no document'} (resource group ${rg})`);
        (srv.trace || { ai: [] }).ai.push({ k: 'orch', model: data.final_result.model, rg, on: Object.keys((sets[0] || {})).filter(x => x !== 'prompt_templating'), gr: inter.grounding && g ? { n: g.n, docs: g.docs } : null, user: (((inter.templating || []).filter(x => x.role === 'user').pop() || {}).content || '').slice(0, 500), sys: (((inter.templating || []).find(x => x.role === 'system') || {}).content || '').slice(0, 500) });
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
        const inp = Array.isArray(request.input) ? request.input : [request.input]; if (!inp.length || inp.some(x => x === undefined || x === null || x === '')) throw Object.assign(new Error('Request failed with status code 400.\nError message: 400 - Embeddings: input must be a non-empty string or array of strings.'), { status: 400 });
        const ty = String(request.type || 'text').toLowerCase() === 'query' ? 'QUERY' : 'DOCUMENT';
        const dims = this.config.embeddings.model.params && this.config.embeddings.model.params.dimensions;
        const vecs = inp.map(t => { let v = Array.from(EMB.embed(String(t), name, ty)); if (dims && dims < v.length) v = v.slice(0, dims); return v; });
        const tokens = inp.reduce((n, t) => n + Math.ceil(String(t).length / 4), 0);
        srv.log(`[ai-sdk] POST ${dep.url || 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2/inference/deployments/' + dep.id}/v2/embeddings (resource group ${rg}, model ${name}, ${inp.length} input(s), ${vecs[0].length} dimensions)`);
        (srv.trace || { ai: [] }).ai.push({ k: 'embed', model: name, n: inp.length, type: ty });
        const data = { request_id: guid(), final_result: { object: 'list', data: vecs.map((e, i) => ({ object: 'embedding', index: i, embedding: e })), model: name, usage: { prompt_tokens: tokens, total_tokens: tokens } } };
        return { response: { status: 200, data }, getEmbeddings: () => data.final_result.data, getTokenUsage: () => data.final_result.usage, getIntermediateResults: () => undefined };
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
    const M = CAP.model(own); srv.M = M;
    if (M.errors.length) { M.errors.forEach(e => srv.log(`[ERROR] ${e.message.replace(root + '/', '')}`)); throw new Error('CDS compilation failed'); }
    const D = CAP.db(M, own, root); srv.D = D;
    const pkg = (() => { try { return JSON.parse(own[root + '/package.json'] || '{}'); } catch (e) { return {}; } })(); srv.pkg = pkg;
    const installed = srv.installed || {};
    srv.handlers = {};
    // the cds facade given to handler files
    const services = {};
    class ApplicationService {
      constructor(name) { this.name = name; this._h = []; }
      on(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'on', ev: e, ent, fn })); return this; }
      before(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'before', ev: e, ent, fn })); return this; }
      after(ev, ent, fn) { if (typeof ent === 'function') { fn = ent; ent = null; } [].concat(ev).forEach(e => this._h.push({ phase: 'after', ev: e, ent, fn })); return this; }
      init() { return Promise.resolve(); }
      get entities() { const S2 = M.services[this.name]; return Object.fromEntries(Object.keys((S2 || {}).entities || {}).map(n => [n, { name: n }])); }
      run(q, p) { return CAP.runAny(srv, q, p); }
    }
    const cdsLog = id => { const f = (...a) => srv.log(`[${id || 'cds'}] - ` + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); return { info: f, log: f, warn: f, error: f, debug: () => {}, trace: () => {} }; };
    const cds = {
      ApplicationService, Service: ApplicationService,
      service: { impl: fn => { const C = class extends ApplicationService { init() { return fn.call(this, this); } }; C._impl = true; return C; } },
      ql: CAP.ql, ...CAP.ql,
      log: cdsLog, env: { requires: srv.ai ? { aicore: { kind: 'aicore', credentials: srv.ai } } : {}, profiles: [srv.profile] },
      run: (q, p) => CAP.runAny(srv, q, p), get db() { return { run: (q, p) => CAP.runAny(srv, q, p), kind: srv.hana ? 'hana' : 'sqlite' }; }, connect: { to: async n => ({ run: (q, p) => CAP.runAny(srv, q, p), kind: n === 'db' ? (srv.hana ? 'hana' : 'sqlite') : n }) },
      get entities() { return Object.fromEntries(Object.values(M.entities).map(e => [e.short, { name: e.name }])); },
      utils: { uuid: guid }, version: '9.4.1',
    };
    srv.exec = q => (srv.hana || q._raw || (q._cols || []).some(c => /[()]/.test(c)) ? sqlExec(srv, q) : execOn(srv.D, M, q));
    Query.exec = srv.exec;
    const sdkMods = sdk(srv);
    const env = Object.assign({}, srv.env || {});
    if (srv.ai && srv.profile !== 'production') env.VCAP_SERVICES = JSON.stringify({ aicore: [{ name: 'aicore', label: 'aicore', credentials: srv.ai }] });
    const cache = {};
    const req = (from, name) => {
      if (name === '@sap/cds') return cds;
      if (name === 'dotenv') return { config: () => ({ parsed: {} }) };
      if (name === 'express') throw new Error('express is started by cds for you; custom express servers are not part of this practice runtime');
      if (/^\.\.?\//.test(name)) { let p = (from.replace(/\/[^/]*$/, '') + '/' + name).split('/'); const st = []; p.forEach(x => { if (x === '..') st.pop(); else if (x !== '.') st.push(x); }); let f = st.join('/'); if (!own[f]) f = [f + '.js', f + '.json', f + '/index.js'].find(x => own[x]) || f; if (!own[f]) throw Object.assign(new Error(`Cannot find module '${name}'\nRequire stack:\n- ${from}`), { code: 'MODULE_NOT_FOUND' }); return load(f); }
      if (/^(node:)?fs(\/promises)?$/.test(name)) { const abs = p => { p = String(p); if (!p.startsWith('/')) p = root + '/' + p; const st = []; p.split('/').forEach(x => { if (x === '..') st.pop(); else if (x && x !== '.') st.push(x); }); return '/' + st.join('/'); }; const enoent = p => Object.assign(new Error(`ENOENT: no such file or directory, open '${p}'`), { code: 'ENOENT' });
        const readFileSync = p => { const a = abs(p); if (files[a] === undefined) throw enoent(a); return files[a]; }; const readdirSync = p => { const a = abs(p).replace(/\/$/, '') + '/'; const names = new Set(Object.keys(files).filter(k => k.startsWith(a)).map(k => k.slice(a.length).split('/')[0])); if (!names.size) throw enoent(a); return [...names]; };
        const api = { readFileSync, readdirSync, existsSync: p => { const a = abs(p); return files[a] !== undefined || Object.keys(files).some(k => k.startsWith(a + '/')); } };
        return /promises/.test(name) ? { readFile: async p => readFileSync(p), readdir: async p => readdirSync(p) } : Object.assign(api, { promises: { readFile: async p => readFileSync(p), readdir: async p => readdirSync(p) } }); }
      if (/^node:|^(path|util|crypto)$/.test(name)) return name.includes('crypto') ? { randomUUID: guid } : name.includes('path') ? { join: (...a) => a.join('/').replace(/\/+/g, '/'), resolve: (...a) => a.join('/').replace(/\/+/g, '/'), basename: p => String(p).split('/').pop(), extname: p => (/\.[^./]+$/.exec(p) || [''])[0] } : {};
      if (!installed[name]) throw Object.assign(new Error(`Cannot find module '${name}'\nRequire stack:\n- ${from}`), { code: 'MODULE_NOT_FOUND', hint: name });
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
      try { new Function('require', 'module', 'exports', 'console', 'process', 'cds', 'SELECT', 'INSERT', 'UPSERT', 'UPDATE', 'DELETE', '__filename', '__dirname', '{\n' + code + '\n}')(n => req(f, n), module, module.exports, consoleObj, proc, cds, CAP.ql.SELECT, CAP.ql.INSERT, CAP.ql.UPSERT, CAP.ql.UPDATE, CAP.ql.DELETE, f, f.replace(/\/[^/]*$/, '')); }
      catch (e) { const where = /<anonymous>:(\d+):(\d+)/.exec(e.stack || ''); throw Object.assign(new Error(`${f.replace(root + '/', '')}${where ? ':' + (where[1] - 2) : ''}\n${e.name}: ${e.message}`), { orig: e }); }
      return module.exports;
    }
    srv.load = load;
    // implementation of each service: srv/<file>.js next to its .cds, or @impl
    const ready = [];
    Object.values(M.services).forEach(S2 => {
      const js = S2.file.replace(/\.cds$/, '.js'); const inst = new ApplicationService(S2.name); services[S2.name] = inst; S2.inst = inst; S2.impl = null;
      if (own[js]) {
        const ex = load(js); S2.impl = js.replace(root + '/', '');
        let Impl = ex; if (Impl && typeof Impl === 'object' && Impl.default) Impl = Impl.default;
        if (typeof Impl === 'function' && Impl.prototype instanceof ApplicationService) { const o = new Impl(S2.name); o._h = []; services[S2.name] = o; S2.inst = o; ready.push(Promise.resolve(o.init())); }
        else if (typeof Impl === 'function') ready.push(Promise.resolve(Impl.call(inst, inst)));
      }
    });
    srv.ready = Promise.all(ready).catch(e => { srv.log(`[ERROR] ${e.message}`); throw e; });
    return srv;
  };

  /* ---------- request handling ---------- */
  const err = (code, msg) => ({ status: code, body: { error: { code: String(code), message: msg } } });
  function parseArgs(s) { const o = {}; if (!s) return o; s.split(/,(?=(?:[^']*'[^']*')*[^']*$)/).forEach(p => { const [k, ...v] = p.split('='); let val = decodeURIComponent(v.join('=').trim()); if (/^'.*'$/.test(val)) val = val.slice(1, -1).replace(/''/g, "'"); else if (!isNaN(val) && val !== '') val = Number(val); else if (val === 'true' || val === 'false') val = val === 'true'; o[k.trim()] = val; }); return o; }
  async function runHandlers(srv, S2, ev, entName, data, extra = {}) {
    const inst = S2.inst; const hs = (inst._h || []).filter(h => (h.ev === ev || h.ev === '*') && (!h.ent || [].concat(h.ent).some(x => (x && x.name || x) === entName)));
    let replied; let rejected = null;
    const req = { event: ev, data: data || {}, params: extra.params || [], target: entName ? { name: entName } : null, query: extra.query || null, user: { id: srv.user || 'anonymous', is: r => r === 'authenticated-user' && srv.user && srv.user !== 'anonymous' }, headers: {}, http: { req: {}, res: {} },
      error(c, m) { if (typeof c !== 'number') { m = c; c = 500; } rejected = { status: c, message: m }; return this; }, reject(c, m) { if (typeof c !== 'number') { m = c; c = 400; } const e = Object.assign(new Error(m), { status: c, rejected: true }); throw e; },
      reply(x) { replied = x; return x; }, notify() {}, warn() {}, info() {} };
    try {
      for (const h of hs.filter(h => h.phase === 'before')) { await h.fn(req); if (rejected) break; }
      if (rejected) return err(rejected.status, rejected.message);
      let result;
      const ons = hs.filter(h => h.phase === 'on');
      if (ons.length) { for (const h of ons) { const r = await h.fn(req, async () => extra.generic ? extra.generic() : undefined); if (r !== undefined) { result = r; break; } if (replied !== undefined) { result = replied; break; } if (rejected) break; } }
      else if (extra.generic) result = await extra.generic();
      else return err(501, `Service "${S2.short}" has no handler for "${ev}".`);
      if (rejected) return err(rejected.status, rejected.message);
      for (const h of hs.filter(h => h.phase === 'after')) await h.fn(result, req);
      return { status: 200, result };
    } catch (e) {
      if (e.rejected) return err(e.status, e.message);
      srv.log(`[cds] - ${e.status ? '' : 'Error: '}${e.message}`);
      return err(e.status || 500, e.message);
    }
  }
  const xmlType = t => { const b = String(t || 'String').replace(/^cds\./, ''); const m = /^(\w+)(?:\((\d+)(?:,\s*(\d+))?\))?/.exec(b) || []; const T = { UUID: 'Edm.Guid', String: 'Edm.String', LargeString: 'Edm.String', Integer: 'Edm.Int32', Int16: 'Edm.Int16', Int32: 'Edm.Int32', Int64: 'Edm.Int64', UInt8: 'Edm.Byte', Decimal: 'Edm.Decimal', Double: 'Edm.Double', Boolean: 'Edm.Boolean', Date: 'Edm.Date', Time: 'Edm.TimeOfDay', DateTime: 'Edm.DateTimeOffset', Timestamp: 'Edm.DateTimeOffset', Binary: 'Edm.Binary', LargeBinary: 'Edm.Binary', Vector: 'Edm.String' }[m[1]] || 'Edm.String'; return T + (m[2] && m[1] === 'String' ? `" MaxLength="${m[2]}` : '') + (m[1] === 'Decimal' && m[2] ? `" Precision="${m[2]}" Scale="${m[3] || 0}` : ''); };
  CAP.metadata = (S2) => `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="${S2.short}" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityContainer Name="EntityContainer">
${Object.values(S2.entities).map(e => `        <EntitySet Name="${e.name}" EntityType="${S2.short}.${e.name}"/>`).join('\n')}
${Object.values(S2.ops).map(o => o.kind === 'function' ? `        <FunctionImport Name="${o.name}" Function="${S2.short}.${o.name}"/>` : `        <ActionImport Name="${o.name}" Action="${S2.short}.${o.name}"/>`).join('\n')}
      </EntityContainer>
${Object.values(S2.entities).filter(e => e.ent).map(e => `      <EntityType Name="${e.name}">
        <Key><PropertyRef Name="${CAP.keyOf(e.ent)}"/></Key>
${CAP.columns(e.ent).map(f => `        <Property Name="${f.name}" Type="${xmlType(f.type)}"${f.key ? ' Nullable="false"' : ''}/>`).join('\n')}
      </EntityType>`).join('\n')}
${Object.values(S2.ops).map(o => `      <${o.kind === 'function' ? 'Function' : 'Action'} Name="${o.name}" IsBound="false">
${o.params.map(p => `        <Parameter Name="${p.name}" Type="${xmlType(p.type)}"/>`).join('\n')}
${o.returns ? `        <ReturnType Type="${xmlType(o.returns)}"/>` : ''}
      </${o.kind === 'function' ? 'Function' : 'Action'}>`).join('\n')}
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;
  // handle one HTTP request against a running server: returns { status, headers, body, type }
  CAP.handle = async (srv, method, url, body, headers = {}) => {
    const tr = srv.trace = { sql: [], ai: [] }; const r = await handleDb(srv, method, url, body, headers);
    if (window.PR && srv.M && !/^\/(?:$|favicon|\$fiori|mcp\/|a2a\/)/.test(url)) { const last = (decodeURIComponent(url.split('?')[0]).split('/').pop() || ''); const name = last.split('(')[0]; const op = Object.values(srv.M.services).map(x => x.ops[name]).find(Boolean); const t = r.body && typeof r.body === 'object' ? JSON.stringify(r.body) : String(r.body || '');
      PR.emit('cap-req', { root: srv.root || '', port: srv.port || 0, app: srv.app || '', profile: srv.profile || '', hana: !!srv.hana, auth: srv.auth || '', user: srv.user || '', m: String(method).toUpperCase(), url: decodeURIComponent(url).slice(0, 300), op: op ? name : '', kind: op ? op.kind : '', body: body && typeof body === 'object' ? JSON.stringify(body).slice(0, 600) : '', st: r.status, res: t.slice(0, 700), sql: tr.sql.slice(0, 6), ai: tr.ai.slice(0, 4) }); }
    return r;
  };
  const handleDb = async (srv, method, url, body, headers) => {
    await srv.ready; const p0 = decodeURIComponent(url.split('?')[0]); let snap = null;
    const last = (p0.split('/').pop() || '').split('(')[0]; const isOp = !!(srv.M && Object.values(srv.M.services).some(S2 => S2.ops[last]));
    if (srv.hana && !isOp && p0 !== '/' && p0 !== '' && !/\$metadata$/.test(p0) && srv.M && !Object.values(srv.M.services).some(S2 => S2.path === p0.replace(/\/$/, ''))) {
      try { snap = CAP.hanaLoad(srv); } catch (e) { srv.log(`[error] - ${e.message}`); return { status: 500, headers: { 'content-type': 'application/json' }, body: { error: { code: String(e.code || '500'), message: e.message } } }; }
    }
    const r = await handle0(srv, method, url, body, headers);
    if (snap && r.status < 400) { try { CAP.hanaSave(srv, snap); } catch (e) { srv.log(`[error] - ${e.message}`); return { status: 500, headers: { 'content-type': 'application/json' }, body: { error: { code: String(e.code || '500'), message: e.message } } }; } }
    return r;
  };
  const handle0 = async (srv, method, url, body, headers = {}) => {
    method = method.toUpperCase(); await srv.ready;
    const [pathPart, qs] = url.split('?'); const path = decodeURIComponent(pathPart);
    const q = {}; (qs || '').split('&').filter(Boolean).forEach(p => { const [k, ...v] = p.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); });
    const M = srv.M; const t0 = performance.now(); if (srv.exec) Query.exec = srv.exec;
    if (path !== '/' && path !== '' && !/^\/(favicon|\$fiori|mcp\/|a2a\/)/.test(path)) srv.log(`[odata] - ${method} ${url}`);
    const done = r => { if (r.status >= 400) srv.log(`[error] - ${r.status} > ${method} ${url}`); r.ms = Math.round(performance.now() - t0 + 3); r.headers = Object.assign({ 'content-type': r.type || 'application/json;odata.metadata=minimal', 'x-correlation-id': guid(), 'odata-version': '4.0' }, r.headers || {}); return r; };
    if (path === '/' || path === '') return done({ status: 200, type: 'text/html', body: 'index' });
    if (BAS.capProto) { const pr = BAS.capProto(srv, method, path, body, headers, q); if (pr) return done(await pr); }
    const S2 = Object.values(M.services).filter(s => path === s.path || path.startsWith(s.path + '/')).sort((a, b) => b.path.length - a.path.length)[0];
    if (!S2) return done({ status: 404, type: 'text/html', body: `Cannot ${method} ${path}` });
    // authentication (production with xsuaa, or @requires)
    if ((srv.auth === 'xsuaa' && !headers.authorization) || (S2.requires && srv.auth === 'xsuaa' && !headers.authorization)) return done({ status: 401, type: 'text/plain', body: 'Unauthorized' });
    const rest = path.slice(S2.path.length).replace(/^\//, '');
    if (!rest) return done({ status: 200, body: { '@odata.context': '$metadata', value: [...Object.keys(S2.entities).map(n => ({ name: n, url: n })), ...Object.values(S2.ops).filter(o => o.kind === 'function').map(o => ({ name: o.name, url: o.name, kind: 'FunctionImport' }))] } });
    if (rest === '$metadata') return done({ status: 200, type: 'application/xml', body: CAP.metadata(S2) });
    const m = /^(\w+)(?:\((.*)\))?(?:\/(\w+))?$/.exec(rest); if (!m) return done(err(404, `Invalid resource path "${rest}"`));
    const [, name, args] = m;
    // functions and actions
    if (S2.ops[name]) {
      const op = S2.ops[name];
      if (op.kind === 'function' && method !== 'GET') return done(err(405, `Method ${method} is not allowed for function ${name}`));
      if (op.kind === 'action' && method !== 'POST') return done(err(405, `Method ${method} is not allowed for action ${name}. Use POST.`));
      const data = op.kind === 'function' ? parseArgs(args) : (body || {});
      for (const p of op.params) if (data[p.name] === undefined) data[p.name] = null;
      const r = await runHandlers(srv, S2, name, null, data);
      if (r.body) return done(r);
      const v = r.result === undefined ? null : r.result;
      return done({ status: v === null && op.kind === 'action' ? 204 : 200, body: v === null && op.kind === 'action' ? '' : (() => { const base = op.returns.replace(/^many /, ''); const prim = /^(cds\.)?(UUID|Boolean|Integer|Int16|Int32|Int64|UInt8|Decimal|Double|Date|Time|DateTime|Timestamp|String|LargeString|Binary|LargeBinary)\b/.test(base) || !base; const t = prim ? xmlType(base).split('"')[0] : (S2.entities[base] ? base : `${S2.short}.${base}`); const ctx = { '@odata.context': `$metadata#${/^many /.test(op.returns) ? `Collection(${t})` : t}` }; return !prim && !/^many /.test(op.returns) && v && typeof v === 'object' && !Array.isArray(v) ? Object.assign(ctx, v) : Object.assign(ctx, { value: v }); })() });
    }
    const pe = S2.entities[name]; if (!pe) return done(err(404, `Invalid resource path "${name}"`));
    const ent = pe.ent; const key = CAP.keyOf(ent); const rows = srv.D[ent.name];
    let keyVal = null; if (args !== undefined) { const a = parseArgs(args.includes('=') ? args : `${key}=${args}`); keyVal = a[key] !== undefined ? a[key] : Object.values(a)[0]; }
    const target = name;
    if (method === 'GET') {
      if (keyVal !== null) {
        const r = await runHandlers(srv, S2, 'READ', target, {}, { params: [keyVal], generic: async () => rows.find(x => String(x[key]) === String(keyVal)) || null });
        if (r.body) return done(r); if (!r.result) return done(err(404, 'Not Found'));
        const one = Object.assign({}, Array.isArray(r.result) ? r.result[0] : r.result); (pe.excl || []).forEach(k => delete one[k]);
        return done({ status: 200, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, one) });
      }
      const r = await runHandlers(srv, S2, 'READ', target, {}, { query: q, generic: async () => {
        let out = rows.slice();
        if (q.$filter) { const parts = q.$filter.split(/\s+and\s+/i); out = out.filter(row => parts.every(p => { const mm = /^(\w+)\s+(eq|ne|gt|lt|ge|le)\s+(.+)$/.exec(p.trim()); if (!mm) { const c = /^contains\((\w+),\s*'([^']*)'\)$/.exec(p.trim()); return c ? String(row[c[1]] || '').toLowerCase().includes(c[2].toLowerCase()) : true; } let v = mm[3].trim(); v = /^'.*'$/.test(v) ? v.slice(1, -1) : v === 'null' ? null : isNaN(v) ? v : Number(v); const x = row[mm[1]]; return { eq: x == v, ne: x != v, gt: x > v, lt: x < v, ge: x >= v, le: x <= v }[mm[2]]; })); }
        if (q.$orderby) { const [c, d] = q.$orderby.split(/\s+/); out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (d === 'desc' ? -1 : 1)); }
        if (q.$skip) out = out.slice(+q.$skip); if (q.$top) out = out.slice(0, +q.$top);
        return out;
      } });
      if (r.body) return done(r);
      let out = Array.isArray(r.result) ? r.result : r.result ? [r.result] : [];
      if (pe.excl && pe.excl.length) out = out.map(x => { const o = Object.assign({}, x); pe.excl.forEach(k => delete o[k]); return o; });
      if (q.$select) { const cols = q.$select.split(',').map(s => s.trim()); if (!cols.includes(key)) cols.unshift(key); out = out.map(x => Object.fromEntries(cols.map(c => [c, x[c] === undefined ? null : x[c]]))); }
      const b = { '@odata.context': `$metadata#${name}` }; if (q.$count === 'true') b['@odata.count'] = rows.length; b.value = out;
      return done({ status: 200, body: b });
    }
    if (method === 'POST') {
      if (keyVal !== null) return done(err(405, 'Method POST is not allowed on a single entity'));
      const r = await runHandlers(srv, S2, 'CREATE', target, body || {}, { generic: async () => { await new Query('INSERT', ent.name).entries(body || {}); const k = (body || {})[key]; return k !== undefined ? rows.find(x => String(x[key]) === String(k)) : rows[rows.length - 1]; } });
      if (r.body) return done(r); return done({ status: 201, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, r.result) });
    }
    if (method === 'PATCH' || method === 'PUT') {
      if (keyVal === null) return done(err(405, `Method ${method} is only allowed on a single entity, like ${name}(${key}=...)`));
      const r = await runHandlers(srv, S2, 'UPDATE', target, body || {}, { params: [keyVal], generic: async () => { const row = rows.find(x => String(x[key]) === String(keyVal)); if (!row) return null; Object.assign(row, body || {}); if ('modifiedAt' in row) row.modifiedAt = new Date().toISOString(); return row; } });
      if (r.body) return done(r); if (!r.result) return done(err(404, 'Not Found')); return done({ status: 200, body: Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, r.result) });
    }
    if (method === 'DELETE') {
      if (keyVal === null) return done(err(405, 'Method DELETE is only allowed on a single entity'));
      const r = await runHandlers(srv, S2, 'DELETE', target, {}, { params: [keyVal], generic: async () => { const i = rows.findIndex(x => String(x[key]) === String(keyVal)); if (i < 0) return null; rows.splice(i, 1); return 1; } });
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
