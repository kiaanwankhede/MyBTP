/* CAP apps that use APIs of other systems, and the custom file srv/server.js.
   - cds import <file.edmx> [--as cds] [--force]: an OData V2 or V4 API becomes a service definition in srv/external, as .csn, or as .cds with a
     checksum that protects your own changes; package.json gets an entry in cds.requires (BAS.cdsImport)
   - imported services (@cds.external) are not part of the own model: CAP.model keeps them in M.ext and M.extEnts, without tables and roles
   - CAP.mocks: cds watch plays an imported service itself while its entry in cds.requires has no address. Its data comes from srv/external/data,
     and srv/external/<name>.js can add handlers
   - CAP.remote: with an address (a destination, or url with username and password) the queries become OData requests. send, get, post, … take
     a path. csrf: true fetches a token before a change. An answer with an error becomes an error with status 502
   - CAP.express: the small Express app that cds.on('bootstrap', app => …) receives
   Sources: capire (Consuming Services, Remote Services, CDS Import API, cds.server, Querying in JavaScript), expressjs.com (routing). */
'use strict';
(function () {
  const CAP = window.CAP; const BAS = window.BAS; const FS = BAS.fs; const later = v => !!v && typeof v.then === 'function';

  /* ---------- EDMX files ---------- */
  const cdsType = (p, v) => {
    const g = k => p.getAttribute(k); const [len, pr, sc] = [g('MaxLength'), g('Precision'), g('Scale')]; const time = +pr > 0 ? 'Timestamp' : 'DateTime';
    switch (g('Type')) {
      case 'Edm.String': return len && +len ? `String(${len})` : 'LargeString'; case 'Edm.Decimal': return pr ? `Decimal(${pr}, ${sc || 0})` : 'Decimal'; case 'Edm.Boolean': return 'Boolean'; case 'Edm.Guid': return 'UUID'; case 'Edm.Int64': return 'Int64'; case 'Edm.Double': case 'Edm.Single': return 'Double';
      case 'Edm.Int16': case 'Edm.Int32': case 'Edm.Byte': case 'Edm.SByte': return 'Integer'; case 'Edm.Date': return 'Date'; case 'Edm.DateTime': return v === 2 && g('sap:display-format') === 'Date' ? 'Date' : time; case 'Edm.DateTimeOffset': return time; case 'Edm.Time': case 'Edm.TimeOfDay': return 'Time'; default: return 'LargeBinary';
    }
  };
  // the entity sets of an API with their fields and navigations, and its functions
  CAP.edmx = text => {
    const doc = new DOMParser().parseFromString(String(text), 'application/xml'); const root = doc.documentElement; if (doc.querySelector('parsererror')) throw new Error('the file is not valid XML'); if (root.localName !== 'Edmx') throw new Error('the file has no element edmx:Edmx, so it is not the EDMX file of an OData API');
    const v = root.getAttribute('Version') === '4.0' ? 4 : 2; const all = (el, n) => [...el.getElementsByTagNameNS('*', n)]; const a = (el, k) => el.getAttribute(k) || ''; const alias = {}; const byName = n => { const o = {}; all(root, 'Schema').forEach(s => { if (a(s, 'Alias')) alias[a(s, 'Alias')] = a(s, 'Namespace'); all(s, n).forEach(x => { o[`${a(s, 'Namespace')}.${a(x, 'Name')}`] = x; }); }); return o; };
    const types = byName('EntityType'); const links = byName('Association'); const full = n => { const m = /^(.*)\.(\w+)$/.exec(n) || [n, '', n]; return `${alias[m[1]] || m[1]}.${m[2]}`; };
    const sets = all(root, 'EntitySet').map(s => ({ name: a(s, 'Name'), type: full(a(s, 'EntityType')) })); const setOf = t => (sets.find(s => s.type === t) || {}).name; if (!sets.length) throw new Error('the file has no entity sets');
    sets.forEach(s => {
      const t = types[s.type]; if (!t) throw new Error(`the entity type ${s.type} is missing`); const keys = all(t, 'PropertyRef').map(p => a(p, 'Name')); s.label = a(t, 'sap:label');
      s.fields = all(t, 'Property').map(p => ({ name: a(p, 'Name'), type: cdsType(p, v), key: keys.includes(a(p, 'Name')), nn: a(p, 'Nullable') === 'false', label: a(p, 'sap:label'), date: a(p, 'sap:display-format') }));
      s.navs = all(t, 'NavigationProperty').map(p => { const l = links[full(a(p, 'Relationship'))]; const end = l && all(l, 'End').find(e => a(e, 'Role') === a(p, 'ToRole')); const m = /^Collection\((.*)\)$/.exec(a(p, 'Type')); return { name: a(p, 'Name'), target: setOf(full(end ? a(end, 'Type') : m ? m[1] : a(p, 'Type'))), many: end ? a(end, 'Multiplicity') === '*' : !!m }; }).filter(n => n.target);
    });
    const fns = v === 2 ? all(root, 'FunctionImport').map(f => ({ name: a(f, 'Name'), kind: /GET/i.test(a(f, 'm:HttpMethod')) ? 'function' : 'action', params: all(f, 'Parameter').map(p => ({ name: a(p, 'Name'), type: cdsType(p, v).replace('LargeString', 'String') })), returns: a(f, 'ReturnType') ? cdsType({ getAttribute: k => (k === 'Type' ? a(f, 'ReturnType') : null) }, v).replace('LargeString', 'String') : '' })) : [];
    return { v, sets, fns };
  };
  const sum32 = (s, seed) => { let h = seed; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); }; const checksum = s => [2166136261, 33554467, 709607, 40503].map(x => sum32(s, x)).join('');
  const HEAD = /^\/\* checksum : (\w+) \*\/\n/; const quoted = s => `'${String(s).replace(/'/g, "''")}'`;
  const asCds = (name, E) => {
    const ent = s => `  @cds.external : true\n  @cds.persistence.skip : true\n${s.label ? `  @sap.label : ${quoted(s.label)}\n` : ''}  entity ${s.name} {\n${s.fields.map(f => `${f.date ? `    @sap.display.format : ${quoted(f.date)}\n` : ''}${f.label ? `    @sap.label : ${quoted(f.label)}\n` : ''}    ${f.key ? 'key ' : ''}${f.name} : ${f.type}${f.nn ? ' not null' : ''};`).join('\n')}${s.navs.map(n => `\n    ${n.name} : Association to ${n.many ? 'many ' : ''}${s.name === n.target ? '' : name + '.'}${n.target} {  };`).join('')}\n  };`;
    const fn = f => `  @cds.external : true\n  ${f.kind} ${f.name}(${f.params.map(p => `${p.name} : ${p.type}`).join(', ')})${f.returns ? ` returns ${f.returns}` : ''};`;
    const body = `@cds.external : true\n@m.IsDefaultEntityContainer : 'true'\nservice ${name} {\n${E.sets.map(ent).concat(E.fns.map(fn)).join('\n\n')}\n};\n`; return `/* checksum : ${checksum(body)} */\n${body}`;
  };
  const asCsn = (name, E) => {
    const ty = t => { const m = /^(\w+)(?:\((\d+)(?:, (\d+))?\))?$/.exec(t); return Object.assign({ type: 'cds.' + m[1] }, m[1] === 'Decimal' ? (m[2] ? { precision: +m[2], scale: +m[3] } : {}) : m[2] ? { length: +m[2] } : {}); }; const ext = { '@cds.external': true };
    const defs = { [name]: Object.assign({ kind: 'service' }, ext) }; E.sets.forEach(s => { const el = {}; s.fields.forEach(f => { el[f.name] = Object.assign(f.key ? { key: true } : {}, f.label ? { '@sap.label': f.label } : {}, ty(f.type), f.nn ? { notNull: true } : {}); }); s.navs.forEach(n => { el[n.name] = Object.assign({ type: 'cds.Association' }, n.many ? { cardinality: { max: '*' } } : {}, { target: `${name}.${n.target}`, keys: [] }); }); defs[`${name}.${s.name}`] = Object.assign({ kind: 'entity' }, ext, { '@cds.persistence.skip': true }, s.label ? { '@sap.label': s.label } : {}, { elements: el }); });
    E.fns.forEach(f => { defs[`${name}.${f.name}`] = Object.assign({ kind: f.kind }, ext, { params: Object.fromEntries(f.params.map(p => [p.name, ty(p.type)])) }, f.returns ? { returns: ty(f.returns) } : {}); }); const body = { definitions: defs, $version: '2.0' }; return JSON.stringify(Object.assign({ meta: { creator: 'cds import', checksum: checksum(JSON.stringify(body)) } }, body), null, 2) + '\n';
  };
  // the definitions of a .csn file in srv/external as a service of the model
  CAP.csn = (M, file, text) => {
    const defs = JSON.parse(text).definitions || {}; const ty = e => String(e.type || 'cds.String').replace(/^cds\./, '') + (e.precision ? `(${e.precision}, ${e.scale || 0})` : e.length ? `(${e.length})` : ''); const annos = d => Object.fromEntries(Object.entries(d).filter(([k]) => k[0] === '@').map(([k, v]) => [k.slice(1), v]));
    Object.entries(defs).filter(([, d]) => d.kind === 'service').forEach(([name, d]) => {
      const Sv = M.services[name] = { name, short: name.split('.').pop(), path: '', file, line: 1, entities: {}, ops: {}, a: annos(d), doc: '', mcp: false, agent: false };
      Object.entries(defs).filter(([n]) => n.startsWith(name + '.')).forEach(([n, x]) => { const short = n.slice(name.length + 1);
        if (x.kind === 'action' || x.kind === 'function') { Sv.ops[short] = { kind: x.kind, name: short, params: Object.entries(x.params || {}).map(([k, p]) => ({ name: k, type: ty(p), a: {}, doc: '' })), returns: x.returns ? ty(x.returns) : '', a: annos(x), doc: '' }; return; } if (x.kind !== 'entity') return;
        M.entities[n] = { name: n, short, ns: name, file, a: {}, doc: '', fields: Object.entries(x.elements || {}).map(([k, e]) => (e.target ? { name: k, type: 'Association', key: false, assoc: 'Association', target: e.target, many: !!e.cardinality, nokeys: true } : { name: k, type: ty(e), key: !!e.key, nn: !!e.notNull, a: annos(e) })) };
        Sv.entities[short] = { name: short, base: n, excl: [], cols: null, a: annos(x), doc: '', ea: {}, actions: {} }; });
    });
  };
  // imported services belong to another system: here they have no tables and are not served. An association names its target without the service
  CAP.setApart = M => {
    M.ext = {}; M.extEnts = {}; Object.values(M.services).filter(s => s.a['cds.external']).forEach(s => { M.ext[s.name] = s; delete M.services[s.name]; Object.values(s.entities).forEach(e => { if (!e.ent) return; e.ent.remote = s.name; M.extEnts[e.ent.name] = e.ent; delete M.entities[e.ent.name]; }); });
  };

  /* ---------- cds import ---------- */
  BAS.cdsImport = (sp, t, root, a, { out, err, fin }) => {
    const conf = (() => { try { return JSON.parse(sp.fs[root + '/.cdsrc.json'] || '{}').import || {}; } catch (e) { return {}; } })(); const val = k => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; }; const as = val('--as') || conf.as || 'csn'; const force = a.includes('--force') || conf.force === true;
    const file = a.find((x, i) => !x.startsWith('-') && a[i - 1] !== '--as'); const no = m => { err(`[cds] - Error: ${m}`); return fin(false); }; if (!file) return no('name the file of the API, for example: cds import ~/API_BUSINESS_PARTNER.edmx --as cds');
    const p = FS.resolve(t.cwd, file); if (!FS.isFile(sp, p)) return no(`there is no file ${file}`); if (!/\.(edmx|xml)$/i.test(p)) return no(`${file} is not an EDMX file. Here, cds import reads the EDMX files of OData V2 and V4`); if (!['cds', 'csn', 'json'].includes(as)) return no(`--as knows cds and csn, not ${as}`);
    let E; try { E = CAP.edmx(sp.fs[p]); } catch (e) { return no(`${file} cannot be imported: ${e.message}`); }
    const base = p.split('/').pop().replace(/\.[^.]+$/, ''); const name = base.replace(/[^\w.]/g, '_'); const ext = as === 'cds' ? 'cds' : 'csn'; const dir = `${root}/srv/external`; const f = `${dir}/${base}.${ext}`; const now0 = sp.fs[f];
    if (now0 !== undefined && !force) { const m = HEAD.exec(now0); const own = ext === 'cds' ? !m || m[1] !== checksum(now0.slice(m[0].length)) : false; if (own) return no(`srv/external/${base}.cds has changes that were made after the import. With --force they are lost`); }
    const put = (q, text) => { if (sp.fs[q] !== text) FS.write(sp, q, text); }; put(`${dir}/${base}.edmx`, sp.fs[p]); put(f, ext === 'cds' ? asCds(name, E) : asCsn(name, E)); const twin = `${dir}/${base}.${ext === 'cds' ? 'csn' : 'cds'}`; if (sp.fs[twin] !== undefined) delete sp.fs[twin]; // one definition of a service is enough
    out(`[cds] - srv/external/${base}.${ext} describes the service ${name}: ${E.sets.map(s => s.name).join(', ')}\n\n  Use it in a model:    using { ${name} } from './external/${base}';\n  Use it in a program:  const api = await cds.connect.to('${name}');\n`);
    const pkg = BAS.pkgOf(sp, root); pkg.cds = pkg.cds || {}; pkg.cds.requires = pkg.cds.requires || {}; const was = pkg.cds.requires[name]; if (!was) { pkg.cds.requires[name] = { kind: E.v === 2 ? 'odata-v2' : 'odata', model: `srv/external/${base}` }; BAS.setPkg(sp, root, pkg); out(`[cds] - package.json: cds.requires.${name} is new`); } else out(`[cds] - package.json: cds.requires.${name} stays as it is`);
    if (window.PR) PR.emit('cds-import', { root, name, as: ext, v: E.v }); BAS.refreshTree && BAS.refreshTree(sp); return fin();
  };

  /* ---------- conditions of a query as a $filter, and back ---------- */
  const TOK = /'(?:[^']|'')*'|<=|>=|<>|!=|==|[=<>(),]|-?\d+(?:\.\d+)?(?![\w-])|[\w$.]+/g; const isOps = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every(k => /^(=|==|!=|<>|<|<=|>|>=|in|not in|like)$/i.test(k));
  const text1 = v => (typeof v === 'boolean' ? String(v) : CAP.lit(v)); const textN = v => `(${[].concat(v).map(text1).join(', ')})`;
  // where({ a: 1, b: { '>': 2 } }) and where`…` as one text
  const whereText = (q, name) => { const parts = Object.entries(q._where || {}).map(([k0, v]) => { const k = name(k0); return isOps(v) ? Object.entries(v).map(([o, x]) => `${k} ${o} ${/in$/i.test(o) ? textN(x) : text1(x)}`).join(' and ') : Array.isArray(v) ? `${k} in ${textN(v)}` : v === null || v === undefined ? `${k} is null` : `${k} = ${text1(v)}`; }); if (q._raw) parts.push(q._raw.replace(/'(?:[^']|'')*'|[A-Za-z_]\w*/g, x => (x[0] === "'" ? x : name(x)))); return parts.join(' and '); };
  const NOT = f => Object.assign(new Error(f), { status: 400 });
  const toFilter = (text, fields, v) => {
    const T = text.match(TOK) || []; let i = 0; const is = w => T[i] !== undefined && T[i].toLowerCase() === w; const next = w => (is(w) ? (i++, true) : false); const need = w => { if (!next(w)) throw NOT(`The condition “${text}” cannot be sent to a remote service: ${w} is expected before “${T[i] || 'the end'}”.`); };
    const lit = (t, f) => { const ty = String((f || {}).type || ''); if (/^(true|false|null)$/i.test(t)) return t.toLowerCase(); const s = t[0] === "'" ? t.slice(1, -1).replace(/''/g, "'") : t; const q = `'${s.replace(/'/g, "''")}'`; if (/^Date\b/.test(ty)) return v === 2 ? `datetime'${s.slice(0, 10)}T00:00:00'` : s.slice(0, 10); if (/^(DateTime|Timestamp)/.test(ty)) return v === 2 ? `datetime'${s.replace(/(\.\d+)?Z?$/, '')}'` : s; if (/^(Decimal|Double)/.test(ty)) return v === 2 && /^Dec/.test(ty) ? `${s}m` : s; if (/^(Int|UInt)/.test(ty)) return s; return ty || t[0] === "'" ? q : s; };
    const cmp = () => {
      if (next('not')) return `not ${cmp()}`; if (next('(')) { const x = or(); need(')'); return `(${x})`; } const l = T[i++]; if (l === undefined) throw NOT(`The condition “${text}” ends too early.`); const f = fields.find(x => x.name === l); if (l[0] === "'" || /^-?\d/.test(l)) { const op = { '=': 'eq', '==': 'eq', '!=': 'ne', '<>': 'ne' }[T[i++]]; return `${l} ${op} ${T[i++]}`; } // 1 = 1
      const not = next('not'); const un = x => (not ? `not (${x})` : x); if (next('is')) { const n = next('not'); need('null'); return `${l} ${n ? 'ne' : 'eq'} null`; } if (next('in')) { need('('); const x = []; while (T[i] !== undefined && T[i] !== ')') { if (T[i] !== ',') x.push(`${l} eq ${lit(T[i], f)}`); i++; } need(')'); return un(x.length > 1 ? `(${x.join(' or ')})` : x[0] || 'false'); }
      if (next('between')) { const a = lit(T[i++], f); need('and'); return un(`(${l} ge ${a} and ${l} le ${lit(T[i++], f)})`); }
      if (next('like')) { const p = T[i++].slice(1, -1); const x = `'${p.replace(/^%|%$/g, '')}'`; return un(/^%.*%$/.test(p) ? (v === 2 ? `substringof(${x},${l}) eq true` : `contains(${l},${x})`) : p.endsWith('%') ? `startswith(${l},${x})${v === 2 ? ' eq true' : ''}` : p.startsWith('%') ? `endswith(${l},${x})${v === 2 ? ' eq true' : ''}` : `${l} eq ${x}`); }
      const op = { '=': 'eq', '==': 'eq', '!=': 'ne', '<>': 'ne', '<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge' }[T[i]]; if (!op) throw NOT(`The condition “${text}” cannot be sent to a remote service from “${T[i] || 'the end'}” on.`); i++; const r = T[i++]; if (r === undefined) throw NOT(`The condition “${text}” ends too early.`); return `${l} ${op} ${fields.some(x => x.name === r) ? r : lit(r, f)}`;
    };
    const and = () => { const x = [cmp()]; while (next('and')) x.push(cmp()); return x.join(' and '); }; const or = () => { const x = [and()]; while (next('or')) x.push(and()); return x.join(' or '); }; const r = or(); if (i < T.length) throw NOT(`The condition “${text}” cannot be sent to a remote service from “${T[i]}” on.`); return r;
  };
  // the request GET /Suppliers?$filter=… as a query, for handlers that pass req.query on
  CAP.queryOf = (target, q, key) => {
    const r = CAP.ql.SELECT.from(target); if (key) { r._where = key; r._one = true; } if (q.$select) r._cols = q.$select.split(',').map(x => x.trim()); if (q.$top || q.$skip) r._limit = [+(q.$top || 1000), +(q.$skip || 0)]; if (q.$orderby) r._order = q.$orderby.split(',').map(x => x.trim());
    if (q.$filter) r._raw = '(' + q.$filter.replace(/'(?:[^']|'')*'|\b(contains|startswith|endswith)\((\w+),\s*'((?:[^']|'')*)'\)|\s(eq|ne|gt|ge|lt|le)\s/g, (m, f, k, x, op) => (f ? `${k} like '${f === 'startswith' ? '' : '%'}${x}${f === 'endswith' ? '' : '%'}'` : op ? { eq: ' = ', ne: ' != ', gt: ' > ', ge: ' >= ', lt: ' < ', le: ' <= ' }[op] : m)).replace(/= null\b/g, 'is null') + ')'; return r;
  };

  /* ---------- values between CDS and OData V2 ---------- */
  const num = f => /^(Decimal|Double|Int|UInt)/.test(f.type); const plain = o => Object.fromEntries(Object.entries(o).filter(([k]) => !/^(@odata\.|__metadata$)/.test(k)));
  const target = (M, e, f) => M.extEnts[f.target] || M.extEnts[`${e.remote}.${f.target.split('.').pop()}`];
  const read = (M, e, o, v) => {
    if (!o || typeof o !== 'object') return o; const r = {}; Object.entries(plain(o)).forEach(([k, x]) => { const f = e && e.fields.find(y => y.name === k); if (x && typeof x === 'object' && x.__deferred) return; if (f && f.assoc && x) { const l = Array.isArray(x) ? x : x.results; const T = target(M, e, f); r[k] = l ? l.map(y => read(M, T, y, v)) : read(M, T, x, v); return; } if (v !== 2 || x === null) { r[k] = x; return; }
      const d = /^\/Date\((-?\d+)/.exec(x); r[k] = d ? (f && /^Date\b/.test(f.type) ? new Date(+d[1]).toISOString().slice(0, 10) : new Date(+d[1]).toISOString()) : f && num(f) && x !== '' ? Number(x) : x; }); return r;
  };
  const write = (M, e, o, v) => {
    if (v !== 2 || !o || typeof o !== 'object') return o; const r = {}; Object.entries(o).forEach(([k, x]) => { const f = e && e.fields.find(y => y.name === k); if (x === undefined) return; if (f && f.assoc && x) { const l = Array.isArray(x) ? x : x.results; const T = target(M, e, f); r[k] = l ? l.map(y => write(M, T, y, v)) : write(M, T, x, v); return; } r[k] = x === null || !f ? x : /^Date\b/.test(f.type) && /^\d{4}-\d\d-\d\d$/.test(x) ? `${x}T00:00:00` : /^(DateTime|Timestamp)/.test(f.type) && typeof x === 'string' ? x.replace(/(\.\d+)?Z$/, '') : /^(Decimal|Int64)/.test(f.type) ? String(x) : x; }); return r;
  };

  /* ---------- the services behind cds.connect.to ---------- */
  const confOf = (srv, name) => ((srv.conf || {}).requires || {})[name]; const addressed = c => !!(c && c.credentials && (c.credentials.url || c.credentials.destination)); const defOf = (srv, name) => { const c = confOf(srv, name) || {}; return srv.M.ext[c.service || name] || Object.values(srv.M.ext).find(x => x.short === (c.service || name)) || null; };
  // which imported services does cds watch play itself?
  CAP.mocks = srv => (srv.profile === 'production' ? [] : Object.values(srv.M.ext).filter(x => !addressed(confOf(srv, x.name))));
  // the entity that a query means: one of the imported service, or one of your own projections on it
  const aim = (srv, X, t) => {
    const n = String(t); const short = n.split('.').pop(); const own = X.entities[short]; if (own && n === `${X.name}.${short}`) return { e: own.ent }; const r = CAP.resolve(srv.M, n); if (r.ent && r.ent.remote === X.name) return { e: r.ent, pe: r.pe }; if (own) return { e: own.ent };
    throw new Error(`The service ${X.name} has no entity ${short}. It has: ${Object.keys(X.entities).join(', ')}.`);
  };
  // reads and changes of an entity, by query or with read, create, update, delete
  const crud = (o, run, path) => {
    const own = q => { q._exec = run; return q; }; const Q = CAP.ql; const isPath = x => typeof x === 'string' && /[/(?]/.test(x);
    return Object.assign(o, { run: (q, p) => (Array.isArray(q) ? Promise.all(q.map(x => run(x))) : run(q, p)), read: (e, k) => own(k === undefined ? Q.SELECT.from(e) : Q.SELECT.from(e, k)), create: (e, d) => { const q = own(Q.INSERT.into(e)); return d === undefined ? q : q.entries(d); }, insert: d => ({ into: e => own(Q.INSERT.into(e).entries(d)) }), upsert: d => ({ into: e => own(Q.UPSERT.into(e).entries(d)) }), update: (e, k) => own(Q.UPDATE(e, k)),
      get: (x, d) => (isPath(x) ? path('GET', x, undefined, d) : o.read(x, d)), post: (x, d, h) => (isPath(x) ? path('POST', x, d, h) : o.create(x, d)), put: (x, d, h) => (isPath(x) ? path('PUT', x, d, h) : o.update(x).with(d)), patch: (x, d, h) => (isPath(x) ? path('PATCH', x, d, h) : o.update(x).with(d)), delete: (x, k) => (isPath(x) ? path('DELETE', x) : own(k === undefined ? Q.DELETE.from(x) : Q.DELETE.from(x, k))),
      tx: f => (typeof f === 'function' ? f(o) : o), on: () => o, before: () => o, after: () => o });
  };
  // an imported service without an address: its handlers and its data live in this process
  const mocked = (srv, X) => {
    const cds = srv.cds; const like = (q, x) => Object.assign(Object.create(Object.getPrototypeOf(q)), q, { _exec: null }, x);
    const fire = async (ev, name, data, q, generic) => { const ctx = cds.context; const r = await CAP.run(srv, X, ev, name, data, { user: ctx.user, query: q, generic }); cds.context = ctx; if (r.body) throw Object.assign(new Error(r.body.error.message), { status: r.status, logged: true }); return r.result; };
    const run = async q => {
      if (!q || !q.kind) throw new Error('A mocked service takes queries, for example SELECT.from(…).'); const { e, pe } = aim(srv, X, q.target); const name = e.short; const at = like(q, { target: pe ? q.target : e.name });
      if (!pe && q._where && 'ID' in q._where && !e.fields.some(f => f.name === 'ID')) { const { ID, ...w } = q._where; at._where = Object.assign({ [CAP.keyOf(e)]: ID }, w); }
      if (q.kind === 'SELECT') return fire('READ', name, {}, at, () => srv.exec(at)); if (q.kind === 'UPDATE') return fire('UPDATE', name, Object.assign({}, q._data), at, req => srv.exec(like(at, { _data: req.data }))); if (q.kind === 'DELETE') return fire('DELETE', name, {}, at, () => srv.exec(at));
      const add = async req => {
        const none = CAP.keysOf(e).filter(k => req.data[k] === undefined || req.data[k] === null); if (none.length) throw new Error(`The mocked entity ${e.name} needs a value for ${none.join(' and ')}. A real system numbers new documents by itself; here, a handler in ${X.file.replace(srv.root + '/', '').replace(/\.\w+$/, '.js')} can do that.`);
        await srv.exec(CAP.ql.INSERT.into(e.name).entries(req.data)); return req.data;
      };
      const made = []; for (const x of q._entries || []) { const r = await fire('CREATE', name, Object.assign({}, pe ? CAP.unproject(pe, x) : x), at, add); made.push(pe ? CAP.project(pe, r) : r); } return made.length === 1 ? made[0] : made;
    };
    const o = { name: X.name, kind: 'app-service', definition: { name: X.name, kind: 'service' }, get entities() { return X.inst.entities; } }; crud(o, run, async (m, p) => { throw new Error(`${X.name} is mocked, so the path ${p} leads nowhere. Use a query like SELECT.from(…), or give the service an address in cds.requires.`); });
    o.send = (a, b) => { if (!a || typeof a !== 'object') return fire(a, null, b || {}); return a.query ? run(a.query) : a.event ? fire(a.event, null, a.data || {}) : o.get(String(a.path || '/x')); }; Object.values(X.ops).forEach(op => { o[op.name] = d => fire(op.name, null, d || {}); }); return o;
  };
  // where the requests go: { sa, d (destination), base (path in front of the service) }
  const place = (srv, name, cred) => {
    if (cred.url) return { sa: (srv.dest || {}).sa, base: cred.path || '', d: { name, url: cred.url, auth: cred.authentication || (cred.username || cred.user ? 'BasicAuthentication' : 'NoAuthentication'), f: { User: cred.username || cred.user, Password: cred.password, clientId: cred.clientId, clientSecret: cred.clientSecret, tokenServiceURL: cred.tokenServiceUrl || cred.tokenServiceURL }, props: Object.entries(cred.headers || {}).map(([k, v]) => ({ k: `URL.headers.${k}`, v })) } };
    if (!srv.dest) throw new Error(`The destination ${cred.destination} cannot be read: ${srv.profile === 'production' ? 'the app has no binding to a Destination service instance (cds add destination, then deploy again)' : 'this server has no binding to a Destination service instance (cds bind -2 <instance>, then cds watch --profile hybrid)'}.`);
    const d = (srv.dest.sa.dests || []).find(x => x.name === cred.destination); if (!d) throw new Error(`Subaccount ${srv.dest.sa.name} has no destination ${cred.destination}.`); return { sa: srv.dest.sa, d, base: cred.path || '' };
  };
  const remote = (srv, name, conf, X) => {
    const v = /^odata-v2$/.test(conf.kind) ? 2 : 4; const M = srv.M; const said = r => { const b = r.body; const e = b && typeof b === 'object' && b.error; return e ? (e.message && e.message.value) || e.message || JSON.stringify(e) : typeof b === 'string' && b ? b.slice(0, 300) : 'no explanation'; };
    const user = () => { const u = srv.cds.context && srv.cds.context.user; return u && /@/.test(u.id) ? u.id : ''; };
    // one request. A change of data gets the x-csrf-token of the system first, when the configuration asks for it
    const call = async (method, path, data, headers) => {
      const P = place(srv, name, conf.credentials); const at = P.base.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, ''); const h = Object.assign({}, headers); const front = P.base.replace(/\/+$/, '') + '/'; const go = async (m, p, b, x) => { const r = await DST.send(P.sa, P.d, user(), m, p, b, x); srv.log(`[remote] - ${name}: ${m} ${decodeURI(p.startsWith(front) ? p.slice(front.length) : p)}${m === 'HEAD' ? ' for a CSRF token' : ''} → ${r.status || r.error}`); return r; };
      if (conf.csrf && !['GET', 'HEAD'].includes(method)) { const c = conf.csrf === true ? {} : conf.csrf; const r = await go(String(c.method || 'HEAD').toUpperCase(), c.url || at.split('?')[0].replace(/\([^)]*\)$/, ''), undefined, { 'x-csrf-token': 'Fetch' }); if (r.headers && r.headers['x-csrf-token']) { h['x-csrf-token'] = r.headers['x-csrf-token']; if (r.headers['set-cookie']) h.cookie = String(r.headers['set-cookie']).split(';')[0]; } }
      const r = await go(method, at, data, h); const cut = x => (x === undefined || x === null ? '' : (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 700));
      if (window.PR && !srv.quiet) PR.emit('cap-remote', { root: srv.root || '', app: srv.app || '', profile: srv.profile || '', svc: name, dest: P.d.name, m: method, url: decodeURIComponent(r.url || at).slice(0, 400), st: r.status, body: cut(data), res: cut(r.body || r.error) });
      if (!r.status || r.status >= 400) { const why = r.status ? `${name} answered ${r.status}: ${said(r)}` : `${name} cannot be reached: ${r.error}`; throw Object.assign(new Error(why), { status: 502, statusCode: 502, reason: { status: r.status, message: said(r), request: { method, url: r.url }, response: { status: r.status, body: r.body } } }); }
      return r;
    };
    const open = b => { const d = v === 2 && b && typeof b === 'object' && 'd' in b ? b.d : b; return d && typeof d === 'object' ? (Array.isArray(d.results) ? d.results : v === 4 && Array.isArray(d.value) ? d.value : d) : d; };
    const mapped = (e, b) => { const d = open(b); return Array.isArray(d) ? d.map(x => read(M, e, x, v)) : read(M, e, d, v); };
    const quote = (e, k, x) => { const f = e.fields.find(y => y.name === k); return f && num(f) ? String(x) : `'${String(x).replace(/'/g, "''")}'`; };
    const byKey = (e, w) => { const ks = CAP.keysOf(e); const o = 'ID' in w && !ks.includes('ID') ? { [ks[0]]: w.ID } : w; if (!ks.every(k => o[k] !== undefined)) throw new Error(`A change of ${e.short} needs its key: ${ks.join(', ')}.`); return `${e.short}(${ks.length > 1 ? ks.map(k => `${k}=${quote(e, k, o[k])}`).join(',') : quote(e, ks[0], o[ks[0]])})`; };
    const run = async q => {
      if (!q || !q.kind) throw new Error('A remote service takes queries like SELECT.from(…), not SQL.'); if (!X) throw new Error(`${name} has no model, so it only knows requests by path: get('/…'), post('/…', data), send({ method, path, data }).`); const { e, pe } = aim(srv, X, q.target); const name1 = k => { const el = pe && CAP.elementsOf(pe).find(x => x.name === k); return el ? el.ref : k === 'ID' && !e.fields.some(f => f.name === 'ID') ? CAP.keyOf(e) : k; }; const back = r => (pe && r ? CAP.project(pe, r) : r); const renamed = (q._cols || []).map(c => String(c).split(/\s+as\s+/i)).filter(x => x[1]); const named = r => { renamed.forEach(([a, b]) => { r[b] = r[a] === undefined ? null : r[a]; delete r[a]; }); return r; };
      if (q.kind === 'SELECT') {
        const p = []; const w = whereText(q, name1); if (w) p.push(`$filter=${toFilter(w.replace(/^\((.*)\)$/, (m, x) => (/[()]/.test(x) ? m : x)), e.fields, v)}`);
        const cnt = q._cols && q._cols.length === 1 && /^count\(\s*[*1]?\s*\)(?:\s+as\s+(\w+))?$/i.exec(q._cols[0]); if (cnt) { const r = await call('GET', `${e.short}/$count${p.length ? '?' + p.join('&') : ''}`); return q._one ? { [cnt[1] || 'count']: Number(r.body) } : [{ [cnt[1] || 'count']: Number(r.body) }]; }
        const ex = Object.entries(q._exp || {}); const star = !q._cols || !q._cols.length || q._cols[0] === '*'; const cols = star ? (pe && pe.cols && !pe.cols.some(c => c.all) ? CAP.elementsOf(pe).map(x => x.ref) : null) : q._cols.map(c => name1(String(c).split(/\s+as\s+/i)[0])); const deep = v === 2 && cols ? ex.flatMap(([k, s]) => (s.cols[0] === '*' ? [`${k}/*`] : s.cols.map(c => `${k}/${c}`))) : []; if (cols) p.push(`$select=${cols.concat(deep).join(',')}`);
        if (ex.length) p.push(`$expand=${ex.map(([k, s]) => (v === 4 && s.cols[0] !== '*' ? `${k}($select=${s.cols.join(',')})` : k)).join(',')}`); if (q._order) p.push(`$orderby=${q._order.map(o => (typeof o === 'string' ? o.split(',').map(x => { const [c, d] = x.trim().split(/\s+/); return `${name1(c)}${d ? ' ' + d.toLowerCase() : ''}`; }).join(',') : Object.entries(o).map(([c, d]) => `${name1(c)} ${d}`).join(','))).join(',')}`);
        if (q._one) p.push('$top=1'); else if (q._limit) { p.push(`$top=${q._limit[0]}`); if (q._limit[1]) p.push(`$skip=${q._limit[1]}`); }
        const l = [].concat(mapped(e, (await call('GET', e.short + (p.length ? '?' + p.join('&') : ''))).body)).map(back).map(named); return q._one ? l[0] || null : l;
      }
      if (q.kind === 'INSERT' || q.kind === 'UPSERT') { const made = []; for (const x of q._entries || []) made.push(back(mapped(e, (await call('POST', e.short, write(M, e, pe ? CAP.unproject(pe, x) : x, v))).body))); return made.length === 1 ? made[0] : made; }
      if (q.kind === 'UPDATE') { const r = await call('PATCH', byKey(e, q._where || {}), write(M, e, q._data, v)); return r.body ? back(mapped(e, r.body)) : q._data; } await call('DELETE', byKey(e, q._where || {})); return 1;
    };
    const path = async (m, p, d, h) => { const e = X && (X.entities[p.replace(/^\/+/, '').split(/[/(?]/)[0]] || {}).ent; return mapped(e, (await call(m, p, d === undefined ? undefined : write(M, e, d, v), h)).body); };
    // functions and actions of the API: V2 takes the parameters in the address, a V4 action in the body
    const op = (o, d) => { const list = o.params.filter(q => d[q.name] !== undefined).map(q => [q.name, /^Date/.test(q.type) && v === 2 ? `datetime'${String(d[q.name]).slice(0, 10)}T00:00:00'` : /^(Integer|Decimal|Int|Boolean|Double)/.test(q.type) ? d[q.name] : `'${String(d[q.name]).replace(/'/g, "''")}'`]); return v === 2 ? path(o.kind === 'function' ? 'GET' : 'POST', `/${o.name}?${list.map(x => x.join('=')).join('&')}`) : o.kind === 'function' ? path('GET', `/${o.name}(${list.map(x => x.join('=')).join(',')})`) : path('POST', `/${o.name}`, d); };
    const o = { name, kind: conf.kind || 'odata', options: conf, definition: X ? { name: X.name, kind: 'service' } : undefined, get entities() { const l = Object.keys((X || {}).entities || {}).map(n => [n, { name: n, _svc: X.name }]); return Object.assign(() => Object.fromEntries(l), Object.fromEntries(l)); } }; crud(o, run, path);
    o.send = (a, b, c, h) => { if (a && typeof a === 'object') return a.query ? run(a.query) : a.event ? o.send(a.event, a.data) : path(String(a.method || 'GET').toUpperCase(), String(a.path || '/'), a.data, a.headers); if (/^(GET|POST|PUT|PATCH|DELETE)$/i.test(a) && typeof b === 'string') return path(a.toUpperCase(), b, c, h); const f = X && X.ops[a]; if (!f) return Promise.reject(new Error(`${name} has no action or function ${a}.`)); return op(f, b || {}); };
    Object.values((X || {}).ops || {}).forEach(f => { o[f.name] = (...a) => op(f, a.length === 1 && a[0] && typeof a[0] === 'object' ? a[0] : Object.fromEntries(f.params.map((q, i) => [q.name, a[i]]))); }); return o;
  };
  // the service for cds.connect.to(name), or null when neither cds.requires nor an imported file knows it
  CAP.remote = (srv, name, opt) => {
    srv.remotes = srv.remotes || {}; if (srv.remotes[name] && !opt) return srv.remotes[name]; const conf = opt ? Object.assign({}, confOf(srv, name), opt) : confOf(srv, name); const X = defOf(srv, name); if (!X && !(conf && /^(odata|odata-v2|odata-v4|rest)$/.test(conf.kind || '') )) return null;
    if (!addressed(conf)) { if (srv.profile === 'production') throw new Error(`cds.requires.${name} has no address in the profile production. Add "[production]": { "credentials": { "destination": "…", "path": "…" } }.`); if (!X) throw new Error(`cds.requires.${name} has neither an address nor a model.`); return (srv.remotes[name] = mocked(srv, X)); }
    const c = conf.credentials; srv.log(`[cds] - connect to ${name} > ${conf.kind || 'odata'} { ${c.url ? `url: '${c.url}'` : `destination: '${c.destination}'`}${c.path ? `, path: '${c.path}'` : ''} }`); return (srv.remotes[name] = remote(srv, name, conf, X));
  };

  /* ---------- the Express app in front of the services ---------- */
  const paths = p => { const l = [].concat(p).map(x => (x instanceof RegExp ? { re: x, names: [] } : (() => { const names = []; const s = String(x).replace(/\/+$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (m, n) => { names.push(n); return '([^/]+)'; }).replace(/\*\w*/g, '.*'); return { src: s, names }; })())); return (u, prefix) => { for (const x of l) { const m = (x.re || new RegExp(`^${x.src}${prefix ? '(?=/|$)' : '/?$'}`, 'i')).exec(u); if (m) return { params: Object.fromEntries(x.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])), at: m[0].replace(/\/$/, '') }; } return null; }; };
  CAP.express = () => {
    const stack = []; const add = (m, p, fns, prefix) => { const test = paths(p); fns.flat(3).filter(f => typeof f === 'function').forEach(fn => stack.push({ m, test, fn, prefix })); };
    const app = { stack, locals: {}, use(p, ...f) { if (typeof p === 'function' || Array.isArray(p) && typeof p[0] === 'function') add('', '/', [p, ...f], true); else add('', p, f, true); return app; }, set: () => app, enable: () => app, disable: () => app, route: p => Object.fromEntries(VERBS.map(m => [m, (...f) => { app[m](p, ...f); return app.route(p); }])) }; const VERBS = ['get', 'head', 'post', 'put', 'patch', 'delete', 'options', 'all'];
    VERBS.forEach(m => { app[m] = (p, ...f) => { if (m === 'get' && !f.length) return undefined; add(m, p, f, false); return app; }; }); return app;
  };
  CAP.expressModule = Object.assign(() => CAP.express(), { Router: () => CAP.express(), json: () => (q, r, next) => next(), text: () => (q, r, next) => next(), urlencoded: () => (q, r, next) => next(), static: () => (q, r, next) => next() });
  // runs the routes for one request: { status, headers, body, type }, or null when they leave the request to CAP
  CAP.routes = (srv, app, method, url, body, headers) => new Promise((ok, no) => {
    const [p, qs] = url.split('?'); const low = {}; Object.entries(headers || {}).forEach(([k, v]) => { low[k.toLowerCase()] = v; }); const q = { method, url, originalUrl: url, path: decodeURIComponent(p), query: Object.fromEntries(new URLSearchParams(qs || '')), headers: low, body: body === undefined ? {} : body, params: {}, get: n => low[String(n).toLowerCase()], header: n => low[String(n).toLowerCase()] };
    let over = false; const out = { status: 200, headers: {}, body: '' }; const end = b => { if (over) return res; over = true; out.body = method === 'HEAD' ? '' : b === undefined || b === null ? '' : b; if (typeof out.body === 'object' && !out.headers['content-type']) out.headers['content-type'] = 'application/json; charset=utf-8'; else if (!out.headers['content-type']) out.headers['content-type'] = 'text/html; charset=utf-8'; out.type = out.headers['content-type']; ok(out); return res; };
    const set = (k, v) => { if (typeof k === 'object') Object.entries(k).forEach(([a, b]) => set(a, b)); else out.headers[String(k).toLowerCase()] = String(v); return res; }; const res = { locals: {}, status: c => { out.status = +c; return res; }, set, header: set, setHeader: set, append: set, get: k => out.headers[String(k).toLowerCase()], getHeader: k => out.headers[String(k).toLowerCase()], type: t => set('content-type', /\//.test(t) ? t : { json: 'application/json', text: 'text/plain', html: 'text/html' }[t] || t), send: end, json: end, end, sendStatus: c => { out.status = +c; return end(String(c)); }, cookie: (n, v) => set('set-cookie', `${n}=${v}; Path=/`), redirect: (a, b) => { out.status = b ? +a : 302; set('location', b || a); return end(''); }, get statusCode() { return out.status; }, set statusCode(c) { out.status = +c; }, writeHead: (c, h) => { out.status = c; if (h) set(h); return res; } };
    let i = 0; const next = e => { if (over) return; if (e && e !== 'route') { over = true; no(e instanceof Error ? e : new Error(String(e))); return; } const l = app.stack[i++]; if (!l) { over = true; ok(null); return; } const okay = !l.m || l.m === 'all' || l.m === method.toLowerCase() || (method === 'HEAD' && l.m === 'get'); const m = okay && l.test(q.path, l.prefix); if (!m) { next(); return; } q.params = m.params;
      if (typeof l.fn === 'object') { next(); return; } try { const r = l.fn(q, res, next); if (later(r)) r.catch(x => { if (!over) { over = true; no(x); } }); } catch (x) { over = true; no(x); } };
    next(); setTimeout(() => { if (!over) { over = true; ok({ status: 504, headers: { 'content-type': 'text/plain' }, type: 'text/plain', body: `The route for ${method} ${p} neither sent an answer nor called next().` }); } }, 8000);
  });
})();
