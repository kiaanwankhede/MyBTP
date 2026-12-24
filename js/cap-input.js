/* What a service of a CAP app in MyBTP accepts: the values of a CREATE and an UPDATE are checked against the annotations of the elements.
   - @readonly, @Core.Computed and, for an UPDATE, @Core.Immutable: the value of the client is ignored without an error
   - @mandatory, @assert.range (numbers, dates, the values of an enum), @assert.format, @assert.target: checked before the handlers run
   - @assert: (case when … then 'text' end): checked on the written record; when it fails, the change is taken back
   - @assert.unique.<name>: [ elements ] of an entity: the database refuses a second record with the same values (CAP.twice, also in queries of the program)
   - @mandatory.message, @assert.range.message and @assert.format.message give an own text. An answer with several errors lists them in "details"
   Sources: capire (Declarative Constraints; Node.js: Events and Requests, error responses and codes). */
'use strict';
(function () {
  const CAP = window.CAP;
  // an annotation counts when it is true, or when its expression holds for the record
  const holds = (v, rec, user, at) => (v && typeof v === 'object' && !Array.isArray(v) && v['='] !== undefined ? CAP.matches(rec, v['='], user, at) : v !== undefined && v !== null && v !== false);
  // the annotations of an element; a foreign key has those of its association
  const notesOf = (pe, e) => (e.f.fk ? Object.assign({}, e.f.fk.a, pe.ea[e.f.fk.name], e.f.a, pe.ea[e.name]) : e.f.a || {});
  // { $value, message } or the value with an annotation of its own for the text
  const told = (a, name) => { const v = a[name]; const own = v && typeof v === 'object' && !Array.isArray(v) && v.$value !== undefined; return { v: own ? v.$value : v, text: CAP.annoText(own ? v.message : a[`${name}.message`]) }; };
  // one end of [0, 100], [(0), _]: brackets mean "without this value", the underscore "no limit"
  const end = x => (x && typeof x === 'object' ? { v: String(x['=']).trim(), open: true } : { v: x, open: false });
  const inside = (v, [from, to]) => { const cmp = x => (typeof v === 'number' || (v !== '' && !isNaN(v) && !isNaN(x)) ? Number(v) - Number(x) : String(v) < String(x) ? -1 : String(v) > String(x) ? 1 : 0); const a = end(from), b = end(to); return (a.v === '_' || (a.open ? cmp(a.v) > 0 : cmp(a.v) >= 0)) && (b.v === '_' || (b.open ? cmp(b.v) < 0 : cmp(b.v) <= 0)); };
  const shown = x => (x && typeof x === 'object' ? (String(x['=']).trim() === '_' ? '_' : `(${x['=']})`) : x);

  // the items of a composition: with the annotations of the service, where it shows them
  const partOf = (srv, S2, f) => { const to = CAP.entOf(srv.M, f.target); return to && (Object.values(S2.entities).find(x => x.ent === to) || { name: to.short, ent: to, ea: {}, excl: [], cols: null }); };

  // d = the data of the request; read-only values are taken out of it. Returns the list of errors, or null
  CAP.checkInput = (srv, S2, pe, ev, d, row, user, path = '') => {
    if (!pe || !pe.ent || !d || typeof d !== 'object') return null; const bad = []; const rec = Object.assign({}, row, d); const at = CAP.follow(srv, pe.ent, rec);
    const say = (code, target, message) => bad.push({ code, message, target: path + target });
    CAP.elementsOf(pe).forEach(e => {
      const a = notesOf(pe, e); const n = e.name; const f = e.f; const nested = f.fk && d[f.fk.name] && typeof d[f.fk.name] === 'object' ? d[f.fk.name] : null; const target = f.fk ? f.fk.name + '_ID' : n;
      if (!f.key && (holds(a.readonly, rec, user, at) || holds(a['Core.Computed'], rec, user, at) || (ev === 'UPDATE' && holds(a['Core.Immutable'], rec, user, at)))) { delete d[n]; if (nested) delete d[f.fk.name]; return; }
      const v = nested ? Object.values(nested)[0] : d[n]; const empty = v === null || (typeof v === 'string' && !v.trim());
      if (holds(told(a, 'mandatory').v, rec, user, at) && (v === undefined ? ev === 'CREATE' && f.def === undefined : empty)) { say('ASSERT_MANDATORY', target, told(a, 'mandatory').text || 'Value is required'); return; }
      if (v === undefined || v === null) return;
      const r = told(a, 'assert.range');
      if (Array.isArray(r.v) && r.v.length === 2 && !inside(v, r.v)) say('ASSERT_RANGE', target, r.text || `Value ${v} is not in the range [${r.v.map(shown).join(', ')}]`);
      else if (r.v === true && f.vals && !f.vals.some(x => String(x) === String(v))) say('ASSERT_ENUM', target, r.text || `Value "${v}" is not one of the allowed values: ${f.vals.join(', ')}`);
      const p = told(a, 'assert.format'); if (p.v) { let re = null; try { const w = /^\/(.*)\/([a-z]*)$/.exec(String(p.v)); re = w ? new RegExp(w[1], w[2]) : new RegExp(p.v, 'u'); } catch (x) { srv.log(`[cds] - @assert.format of ${pe.name}.${n} is not a valid pattern: ${p.v}`); } if (re && !re.test(String(v))) say('ASSERT_FORMAT', target, p.text || 'Input is not in the expected format.'); }
      if (f.fk && holds(a['assert.target'], rec, user, at) && CAP.follow(srv, pe.ent, Object.assign({}, rec, { [n]: v })).all(f.fk.name).length === 0) say('ASSERT_TARGET', target, 'Value doesn\'t exist');
    });
    // the items of a document that come with it
    pe.ent.fields.filter(f => f.assoc === 'Composition' && f.many && Array.isArray(d[f.name])).forEach(f => { const kid = partOf(srv, S2, f); if (kid) d[f.name].forEach((x, i) => { const l = CAP.checkInput(srv, S2, kid, 'CREATE', x, null, user, `${path}${f.name}(${i + 1})/`); if (l) bad.push(...l.filter(e => !(e.code === 'ASSERT_MANDATORY' && backTo(kid.ent, pe.ent, e.target)))); }); });
    return bad.length ? bad : null;
  };
  // the way back from an item to its document is filled by CAP
  const backTo = (kid, ent, target) => kid.fields.some(f => f.assoc && !f.many && f.target.split('.').pop() === ent.short && target.endsWith(`/${f.name}_ID`));

  // the UNIQUE constraint that a record breaks, or ''. As in SQL, a missing value is never equal to another one
  CAP.twice = (ent, rows, rec) => {
    const all = Object.entries(ent.a || {}).flatMap(([k, v]) => (k.startsWith('assert.unique.') ? [[k.slice(14), v]] : k === 'assert.unique' && v && typeof v === 'object' ? Object.entries(v) : [])).filter(([, l]) => Array.isArray(l));
    const hit = all.find(([, l]) => { const cols = l.map(x => { const n = x && x['='] ? x['='] : x, f = ent.fields.find(y => y.name === n); return f && f.assoc ? `${n}_ID` : n; }); return cols.length && cols.every(c => rec[c] !== undefined && rec[c] !== null) && rows.some(r => r !== rec && cols.every(c => String(r[c]) === String(rec[c]))); }); return hit ? hit[0] : '';
  };

  // `not null` is a matter of the database: it refuses the record, and the service has no text of its own for that (@mandatory has one)
  CAP.missing = (ent, row) => { const f = CAP.columns(ent).find(c => c.nn && !c.key && (row[c.name] === undefined || row[c.name] === null)); return f ? new Error(`NOT NULL constraint failed: ${ent.name.replace(/\./g, '_')}.${f.name}`) : null; };

  // the conditions that compare elements: row = the record as it stands in the table now; deep = its items came with it and are checked too
  CAP.checkRecord = (srv, S2, pe, row, user, deep) => {
    const bad = []; const rec = CAP.project(pe, row); const at = CAP.follow(srv, pe.ent, row);
    if (CAP.twice(pe.ent, srv.D[pe.ent.name] || [], row)) return [{ code: '400', message: 'Unique constraint violated' }];
    // a composition can carry a condition too: items @assert: (case when not exists items then … end)
    const parts = pe.ent.fields.filter(f => f.assoc && f.many).map(f => ({ name: f.name, f }));
    CAP.elementsOf(pe).concat(parts).forEach(e => { const x = (e.f.many ? Object.assign({}, e.f.a, pe.ea[e.name]) : notesOf(pe, e)).assert; const text = x && typeof x === 'object' ? String(x['='] || '') : ''; if (!/^\s*\(?\s*case\b/i.test(text)) return;
      const hit = [...text.matchAll(/\bwhen\b((?:'(?:[^']|'')*'|[^'])*?)\bthen\b\s*'((?:[^']|'')*)'/gi)].find(m => CAP.matches(rec, m[1], user, at)); if (hit) { const t = hit[2].replace(/''/g, "'"); bad.push({ code: /^[A-Z][A-Z\d_]+$/.test(t) ? t : '400', message: t, target: e.f.fk ? e.f.fk.name + '_ID' : e.name }); } });
    if (deep) pe.ent.fields.filter(f => f.assoc === 'Composition' && f.many).forEach(f => { const kid = partOf(srv, S2, f); if (kid) at.all(f.name).forEach((k, i) => bad.push(...(CAP.checkRecord(srv, S2, kid, k.row, user, true) || []).map(e => (e.target ? Object.assign(e, { target: `${f.name}(${i + 1})/${e.target}` }) : e)))); });
    return bad.length ? bad : null;
  };

  // the answer: one error, or MULTIPLE_ERRORS with the details
  CAP.badInput = (srv, l) => { l.forEach(e => srv.log(`[cds] - 400 > ${e.target ? `${e.target}: ` : ''}${e.message}`)); return { status: 400, body: { error: l.length === 1 ? l[0] : { code: 'MULTIPLE_ERRORS', message: 'Multiple errors occurred. Please see the details for more information.', details: l } } }; };
})();
