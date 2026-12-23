/* CAP projects in the Business Application Studio dev space: annotations and doc comments of CDS files, and the cds
   configuration of a project with its profiles.
   - CAP.scan(text): walks a CDS file and returns its definitions (services, entities, actions, functions, bound actions,
     parameters, elements) with their annotations (@requires, @restrict, @readonly, @mcp, @agent, @title, @(a: 1, b: 2) …)
     and doc comments, plus the "annotate X with …" statements. The ranges of all annotations can be blanked, so the
     model parser in bas-cap.js sees plain definitions with unchanged positions.
   - CAP.annotate(M, scans): merges "annotate X with …" (also from other files) into the model.
   - CAP.conf(files, root, profile): package.json#cds, .cdsrc.json, .cdsrc.yaml and .cdsrc-private.json with the sections
     [development], [hybrid], [production] of the active profiles.
   Sources: capire (CDS Definition Language: Annotations, Doc Comments; Node.js: cds.env, Profiles; Authorization). */
'use strict';
(function () {
  const CAP = window.CAP;

  /* ---------- tokens ---------- */
  const cleanDoc = s => s.replace(/^\s*\*+ ?/gm, '').replace(/[ \t]+$/gm, '').trim();
  // `text` and ```text```: multi-line strings without the common indentation
  const dedent = s => { const l = s.replace(/^\r?\n/, '').replace(/\n[ \t]*$/, '').split('\n'); const ind = Math.min(...l.filter(x => x.trim()).map(x => /^[ \t]*/.exec(x)[0].length)); return l.map(x => x.slice(isFinite(ind) ? ind : 0)).join('\n'); };
  function lex(raw) {
    const T = []; const n = raw.length; let i = 0; let doc = '';
    while (i < n) {
      const c = raw[i]; const s = i; let t;
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && raw[i + 1] === '/') { while (i < n && raw[i] !== '\n') i++; continue; }
      if (c === '/' && raw[i + 1] === '*') { let e = raw.indexOf('*/', i + 2); if (e < 0) e = n; if (raw[i + 2] === '*' && e > i + 3) doc = cleanDoc(raw.slice(i + 3, e)); i = e + 2; continue; }
      if (c === "'") { let v = ''; i++; while (i < n) { if (raw[i] !== "'") v += raw[i++]; else if (raw[i + 1] === "'") { v += "'"; i += 2; } else { i++; break; } } t = { k: 'str', v }; }
      else if (c === '`') { const f = raw.startsWith('```', i) ? '```' : '`'; let e = raw.indexOf(f, i + f.length); if (e < 0) e = n; t = { k: 'str', v: dedent(raw.slice(i + f.length, e)) }; i = e + f.length; }
      else if (c === '"') { let e = raw.indexOf('"', i + 1); if (e < 0) e = n; t = { k: 'id', v: raw.slice(i + 1, e) }; i = e + 1; }
      else if (raw.startsWith('![', i)) { let e = raw.indexOf(']', i); if (e < 0) e = n; t = { k: 'id', v: raw.slice(i + 2, e) }; i = e + 1; }
      else if (/\d/.test(c) || (c === '-' && /\d/.test(raw[i + 1] || ''))) { const m = /^-?\d+(\.\d+)?/.exec(raw.slice(i, i + 40)); t = { k: 'num', v: Number(m[0]) }; i += m[0].length; }
      else if (/[\w$]/.test(c)) { const m = /^[\w$]+/.exec(raw.slice(i, i + 200)); t = { k: 'id', v: m[0] }; i += m[0].length; }
      else { t = { k: 'p', v: c }; i++; }
      t.s = s; t.e = i; if (doc) { t.doc = doc; doc = ''; } T.push(t);
    }
    return T;
  }

  /* ---------- definitions of one file ---------- */
  function scan(raw) {
    const T = lex(raw); let j = 0; const out = { defs: [], annotates: [], ranges: [] };
    const more = () => j < T.length; const is = (v, o = 0) => { const t = T[j + o]; return !!t && t.k !== 'str' && t.v === v; };
    const open = () => is('(') || is('[') || is('{'); const shut = () => is(')') || is(']') || is('}');
    const lineAt = p => raw.slice(0, p).split('\n').length;
    // dotted names: my.bookshop.Books, UI.LineItem #Qualifier
    const name = () => { let n = ''; while (more() && (T[j].k === 'id' || T[j].k === 'str')) { n += T[j++].v; if (!is('.')) break; n += '.'; j++; } return n; };
    const value = () => {
      const t = T[j]; if (!t) return true;
      if (t.k === 'str' || t.k === 'num') { j++; return t.v; }
      if (is('#')) { j++; const v = more() ? T[j++].v : ''; return { '#': v }; }
      if (is('[')) { j++; const a = []; while (more() && !is(']')) { a.push(value()); if (is(',')) j++; else if (!is(']')) j++; } j++; return a; }
      if (is('{')) { j++; const o = {}; while (more() && !is('}')) { if (is('@')) j++; const n = name(); if (is(':')) { j++; o[n] = value(); } else if (n) o[n] = true; if (is(',')) j++; else if (!is('}')) j++; } j++; return o; }
      if (is('(')) { const s = t.e; let d = 0; do { if (open()) d++; else if (shut()) d--; j++; } while (more() && d > 0); return { '=': raw.slice(s, T[j - 1].s).trim() }; }
      const n = name(); if (!n) { j++; return true; }
      return n === 'true' ? true : n === 'false' ? false : n === 'null' ? null : { '=': n };
    };
    const one = into => {
      const s = T[j].s; j++;
      const pair = () => { let n = name(); if (is('#') && T[j + 1] && T[j + 1].k === 'id') { j++; n += '#' + T[j++].v; } if (is(':')) { j++; into[n] = value(); } else if (n) into[n] = true; };
      if (is('(')) { j++; while (more() && !is(')')) { if (is('@')) j++; pair(); if (is(',')) j++; else if (!is(')')) j++; } j++; } else pair();
      out.ranges.push([s, T[Math.min(j, T.length) - 1].e]);
    };
    const annos = into => { while (is('@')) one(into); return into; };
    // annotations and the doc comment in front of a definition
    const head = () => { const h = { a: {}, doc: more() && T[j].doc || '' }; while (is('@')) { one(h.a); if (more() && T[j].doc) h.doc = T[j].doc; } return h; };
    // a type or a return type as text, without annotations
    const typeText = (stops, into) => { let d = 0; let s = ''; let prev = null; while (more()) { if (is('@')) { one(d ? {} : into); continue; } if (!d && stops.some(x => is(x))) break; if (open()) d++; else if (shut()) d--; const t = T[j++]; const w = t.k === 'str' ? `'${t.v}'` : String(t.v); s += (prev && /[\w']$/.test(s) && /^[\w']/.test(w) ? ' ' : '') + w; prev = t; } return s.trim(); };
    const define = (kind, t, h, x) => { const d = Object.assign({ kind, name: '', a: h.a, doc: h.doc, s: t.s, line: lineAt(t.s), svc: null, ent: null }, x); d.name = name(); annos(d.a); out.defs.push(d); return d; };
    const operation = (h, svc, ent) => {
      const t = T[j++]; const d = define(t.v, t, h, { svc, ent, params: [], returns: '' });
      if (is('(')) { j++; while (more() && !is(')')) { const p = head(); const q = { name: name(), type: 'String', a: p.a, doc: p.doc }; annos(q.a); if (is(':')) { j++; q.type = typeText([',', ')'], q.a) || 'String'; } if (q.name) d.params.push(q); if (is(',')) j++; else if (!is(')')) j++; } j++; }
      annos(d.a); if (is('returns')) { j++; d.returns = typeText([';'], d.a); }
      if (is(';')) j++;
      return d;
    };
    const bound = d => { j++; if (!is('{')) return; j++; d.actions = []; while (more() && !is('}')) { const h = head(); if (is('action') || is('function')) d.actions.push(operation(h, d.svc, d)); else if (!is('}')) j++; } j++; if (is(';')) j++; };
    const elements = d => {
      d.open = T[j].s; j++; d.elements = [];
      while (more() && !is('}')) {
        const h = head(); if (is('}')) break;
        while (['key', 'virtual', 'localized', 'masked'].some(w => is(w)) && T[j + 1] && T[j + 1].k === 'id') j++;
        const e = { name: name(), a: h.a, doc: h.doc }; if (e.name) d.elements.push(e); let k = 0;
        while (more()) { if (is('@')) { one(k ? {} : e.a); continue; } if (open()) k++; else if (shut()) { if (!k) break; k--; } if (is(';') && !k) break; j++; }
        if (is(';')) j++;
      }
      if (more()) { d.close = T[j].s; j++; }
    };
    // the column list of a projection: { ID, name as label, *, @title: 'x' price }
    const columns = () => {
      j++; const cols = [];
      while (more() && !is('}')) {
        const h = head(); while (is('key') && T[j + 1] && T[j + 1].k === 'id') j++;
        if (is('*')) { cols.push({ all: true }); j++; }
        else { let k = 0; let ref = ''; let as = ''; while (more()) { if (is('@')) { one(h.a); continue; } if (!k && (is(',') || is('}'))) break; if (open()) k++; else if (shut()) k--; if (!k && is('as') && T[j + 1]) { as = String(T[j + 1].v); j += 2; continue; } if (!k && is(':')) { j++; continue; } if (!as) ref += T[j].v; j++; }
          if (ref) cols.push({ ref, as: as || ref.split('.').pop(), a: h.a, doc: h.doc }); }
        if (is(',')) j++; else if (!is('}')) j++;
      }
      j++; return cols;
    };
    const skipStatement = braces => { let d = 0; while (more()) { if (is('@')) { one({}); continue; } if (open()) d++; else if (shut()) { if (!d) return; d--; if (!d && braces && is('}')) { j++; if (is(';')) j++; return; } } if (is(';') && !d) { j++; return; } j++; } };
    const statement = svc => {
      const h = head(); if (!more() || is('}')) return; while (is('define') || is('abstract') || is('final')) j++;
      const t = T[j]; if (!t) return; const kw = t.k === 'id' ? t.v : '';
      if (kw === 'service' || kw === 'context') {
        j++; const d = define(kw, t, h, { svc: null });
        if (is('{')) { d.open = T[j].s; j++; const inner = kw === 'service' ? d : svc; let g = 0; while (more() && !is('}') && g++ < 5000) { const at = j; statement(inner); if (j === at) j++; } if (more()) { d.close = T[j].s; j++; } }
        if (is(';')) j++; return;
      }
      if (['entity', 'view', 'type', 'aspect', 'event'].includes(kw)) {
        j++; const d = define(kw === 'view' ? 'entity' : kw, t, h, { svc });
        if (is(':')) { while (more() && !is('{') && !is(';') && !is('}')) { if (is('@')) one(d.a); else j++; } }
        if (is('{')) {
          elements(d); const at = j; const late = annos({}); // after the closing brace: annotations of the next definition, unless "actions" or ";" follows
          if (is('actions') || is(';')) Object.assign(d.a, late); else j = at;
          if (is('actions')) bound(d); else if (is(';')) j++;
          return;
        }
        if (is('as')) {
          j++; if (is('projection')) { j++; if (is('on')) j++; } else if (is('select')) { while (more() && !is('from') && !is(';') && !is('{')) j++; if (is('from')) j++; }
          d.base = name(); d.excl = []; if (is('as')) j += 2;
          while (more() && !is(';') && !is('}')) {
            if (is('{')) d.cols = columns();
            else if (is('excluding')) { j++; if (is('{')) { j++; while (more() && !is('}')) { const n = name(); if (n) d.excl.push(n); if (is(',')) j++; else if (!is('}')) j++; } j++; } }
            else if (is('where')) { const s = T[j].e; j++; while (more() && !is(';') && !is('actions') && !is('group') && !is('order') && !is('@')) j++; d.where = raw.slice(s, more() ? T[j].s : raw.length).trim(); }
            else if (is('actions')) { bound(d); return; }
            else if (is('@')) one(d.a); else j++;
          }
        }
        if (is(';')) j++; return;
      }
      if (kw === 'action' || kw === 'function') { operation(h, svc, null); return; }
      if (kw === 'annotate') {
        j++; const n = { target: name(), a: h.a, elements: {}, actions: {}, params: {} }; out.annotates.push(n); if (is('with')) j++; annos(n.a);
        const list = (into, inner) => { const end = is('(') ? ')' : '}'; j++; while (more() && !is(end)) { const x = head(); const k = name(); annos(x.a); if (inner && is('(')) skipGroup(); annos(x.a); if (k) into[k] = Object.assign(into[k] || {}, x.a); if (is(';') || is(',')) j++; else if (!is(end)) j++; } j++; };
        const skipGroup = () => { let d = 0; do { if (is('@')) { one({}); continue; } if (open()) d++; else if (shut()) d--; j++; } while (more() && d > 0); };
        if (is('{')) list(n.elements); else if (is('(')) list(n.params);
        if (is('actions')) { j++; if (is('{')) list(n.actions, true); }
        annos(n.a); if (is(';')) j++; return;
      }
      skipStatement(kw === 'extend');
    };
    let guard = 0; while (more() && guard++ < 20000) { const at = j; statement(null); if (j === at) j++; }
    // the text without annotations; positions stay the same
    out.blank = src => { if (!out.ranges.length) return src; const c = src.split(''); out.ranges.forEach(([s, e]) => { for (let i = s; i < e; i++) if (c[i] !== '\n') c[i] = ' '; }); return c.join(''); };
    return out;
  }
  // the model is built again on every render, so scans are kept by file content
  const memo = new Map();
  CAP.scan = raw => { const k = String(raw || ''); let r = memo.get(k); if (!r) { r = scan(k); if (memo.size > 150) memo.clear(); memo.set(k, r); } return r; };

  /* ---------- annotate X with … ---------- */
  CAP.annotate = (M, scans) => {
    const svcs = Object.values(M.services);
    scans.forEach(({ X, usings }) => X.annotates.forEach(n => {
      const parts = n.target.split('.'); const full = usings[parts[0]] ? [usings[parts[0]], ...parts.slice(1)].join('.') : n.target;
      const S = svcs.find(s => [s.name, s.short].includes(full)); if (S) { Object.assign(S.a, n.a); return; }
      const own = svcs.find(s => [s.name, s.short].some(x => full.startsWith(x + '.'))); const last = parts[parts.length - 1];
      const fieldsOn = (fl, from) => Object.entries(from).forEach(([k, a]) => { const f = fl.find(x => x.name === k); if (f) f.a = Object.assign({}, f.a, a); });
      if (own && own.ops[last]) { Object.assign(own.ops[last].a, n.a); fieldsOn(own.ops[last].params, n.params); return; }
      const pe = own && own.entities[last];
      if (pe) { Object.assign(pe.a, n.a); Object.entries(n.elements).forEach(([k, a]) => { pe.ea[k] = Object.assign({}, pe.ea[k], a); }); Object.entries(n.actions).forEach(([k, a]) => { if (pe.actions[k]) Object.assign(pe.actions[k].a, a); }); return; }
      const e = M.entities[full] || Object.values(M.entities).find(x => x.short === last); if (e) { Object.assign(e.a, n.a); fieldsOn(e.fields, n.elements); }
    }));
  };
  // the plain text of an annotation: 'x', (x), #x
  CAP.annoText = v => v === undefined || v === null || v === true || v === false ? '' : typeof v === 'object' ? (v['='] !== undefined ? String(v['=']) : v['#'] !== undefined ? String(v['#']) : '') : String(v);
  CAP.docOf = d => CAP.annoText((d.a || {}).description) || CAP.annoText((d.a || {})['Core.Description']) || d.doc || '';
  CAP.titleOf = d => CAP.annoText((d.a || {}).title) || CAP.annoText((d.a || {})['Common.Label']) || '';

  /* ---------- what a service shows of an entity ---------- */
  // elements of a service entity in the service's names: { name, ref (element of the base entity), f (field) }
  CAP.elementsOf = pe => {
    if (!pe.ent) return []; if (pe._els) return pe._els; const base = CAP.columns(pe.ent).map(f => ({ name: f.name, ref: f.name, f })); const list = pe.cols; let els = base;
    if (list && list.length) { els = []; const put = e => { if (!els.some(x => x.name === e.name)) els.push(e); }; const named = list.filter(c => !c.all);
      list.forEach(c => { if (c.all) base.filter(b => !named.some(n => n.as === b.name)).forEach(put); else { const b = base.find(x => x.name === c.ref) || base.find(x => x.name === c.ref + '_ID'); if (b) put({ name: b.name === c.ref ? c.as : c.as + '_ID', ref: b.ref, f: Object.assign({}, b.f, { a: Object.assign({}, b.f.a, c.a), doc: c.doc || b.f.doc }) }); } }); }
    els = els.filter(e => !(pe.excl || []).includes(e.name)); pe._els = els.map(e => pe.ea[e.name] ? Object.assign({}, e, { f: Object.assign({}, e.f, { a: Object.assign({}, e.f.a, pe.ea[e.name]) }) }) : e); return pe._els;
  };
  const plain = pe => !(pe.cols && pe.cols.length) && !(pe.excl || []).length;
  // one row of the base entity as the service shows it, and back
  CAP.project = (pe, row) => { if (!row || typeof row !== 'object') return row; if (plain(pe)) return Object.assign({}, row); const o = {}; CAP.elementsOf(pe).forEach(e => { o[e.name] = row[e.ref] === undefined ? null : row[e.ref]; }); return o; };
  CAP.unproject = (pe, data) => { if (plain(pe) || !data) return data; const o = {}; const els = CAP.elementsOf(pe); Object.entries(data).forEach(([k, v]) => { const e = els.find(x => x.name === k); o[e ? e.ref : k] = v; }); return o; };
  CAP.keyName = pe => { const k = CAP.keyOf(pe.ent); const e = CAP.elementsOf(pe).find(x => x.ref === k); return e ? e.name : k; };

  /* ---------- project configuration ---------- */
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => { Object.entries(b || {}).forEach(([k, v]) => { a[k] = isObj(v) && isObj(a[k]) ? merge(a[k], v) : isObj(v) ? merge({}, v) : v; }); return a; };
  // cds watch --profile hybrid also uses the development settings; production stands alone
  CAP.profiles = p => !p || p === 'development' ? ['development'] : p === 'production' ? ['production'] : [p, 'development'];
  const forProfiles = (o, act) => { if (!isObj(o)) return o; const r = {}; Object.entries(o).forEach(([k, v]) => { if (!/^\[.*\]$/.test(k)) r[k] = forProfiles(v, act); }); act.slice().reverse().forEach(p => { const s = o[`[${p}]`]; if (isObj(s)) merge(r, forProfiles(s, act)); }); return r; };
  CAP.conf = (files, root, profile, env) => {
    const act = CAP.profiles(profile); const json = t => { try { return JSON.parse(t); } catch (e) { return {}; } }; const c = {};
    const put = o => { if (isObj(o)) merge(c, forProfiles(o, act)); };
    if (files[root + '/.cdsrc.json']) put(json(files[root + '/.cdsrc.json']));
    if (files[root + '/.cdsrc.yaml'] && window.IS && IS.yaml) { try { put(IS.yaml(files[root + '/.cdsrc.yaml'])); } catch (e) { /* not valid YAML: ignored, like an empty file */ } }
    put(json(files[root + '/package.json'] || '{}').cds); if (files[root + '/.cdsrc-private.json']) put(json(files[root + '/.cdsrc-private.json']));
    Object.entries(env || {}).forEach(([k, v]) => { const m = /^cds[_.](.+)$/i.exec(k); if (!m) return; const p = (/^[A-Z0-9_]+$/.test(m[1]) ? m[1].toLowerCase() : m[1]).split(/[_.]/); let o = c; p.slice(0, -1).forEach(x => { o = o[x] = isObj(o[x]) ? o[x] : o[x] ? { kind: o[x] } : {}; }); o[p[p.length - 1]] = v === 'true' ? true : v === 'false' ? false : v; });
    // "auth": "mocked" is short for { "kind": "mocked" }
    c.requires = isObj(c.requires) ? c.requires : {}; Object.keys(c.requires).forEach(k => { if (typeof c.requires[k] === 'string') c.requires[k] = { kind: c.requires[k] }; });
    return c;
  };
})();
