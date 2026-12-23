/* SAP Document AI, practice version of instant learning (premium and embedded edition, switched on with the configuration key
   enableInstantLearning). A confirmed document becomes the example for the next documents with the same layout; the newest example
   counts. SAP does not publish how the service uses an example. Here the example keeps: the place of each value, the order of day
   and month, which part of a longer text is the value, how the cells of a table row make up a value, which statement stood for a
   value of a list, and the fields that stay empty. Header fields gain confidence with every confirmation, line items do not.
   SAP Help: "Instant Learning (Embedded Edition and Premium Edition)" and its best practices. */
'use strict';
(function () {
  const DAI = window.DAI;
  const dash = t => /^\s*[-–—]?\s*$/.test(t);
  // how the value may write a number of the page: as printed, without thousands separators, with a point instead of a decimal comma
  const FORMS = { '': t => t, t: t => t.replace(/(\d),(?=\d{3}(?!\d))/g, '$1'), c: t => t.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.') };
  const plain = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  // the shape of a value inside a longer text: the order number in "4500081207 / Pos. 10" is ten digits
  const shape = v => '(?<![\\p{L}\\d])' + v.match(/\d+|\p{L}+|[^\d\p{L}]+/gu).map(x => (/^\d/.test(x) ? `\\d{${x.length}}` : /^\p{L}/u.test(x) ? `\\p{L}{${x.length}}` : plain(x))).join('') + '(?![\\p{L}\\d])';
  const places = (d, k, li) => d.blocks.map((b, i) => i).filter(i => d.blocks[i].k === k && (li == null ? d.blocks[i].li == null : d.blocks[i].li === li));
  const words = t => (String(t).toLowerCase().match(/[\p{L}\d]+/gu) || []);
  const alike = (a, b) => { const x = words(a); const y = words(b); let n = 0; while (n < x.length && n < y.length && x[n] === y[n]) n++; return n >= 2 || (n > 0 && n === x.length && n === y.length); };

  DAI.layoutOf = d => d.form || d.style || '';
  const examples = d => { const l = (DAI.store().learn || {})[d.schema]; return (l && l['@']) || {}; };

  /* ---------- header fields ---------- */
  function readHeader(d, f, e) {
    if (e.none) return { value: '', raw: '', idx: [], none: true };
    const idx = e.s.flatMap(k => places(d, k)); if (!idx.length) return null; let raw = DAI.textAt(d, idx);
    if (e.say) { const s = e.say.find(([t]) => alike(t, raw)); return s ? { value: s[1], raw, idx } : null; }
    if (e.part) { const m = new RegExp(e.part, 'u').exec(raw); if (!m) return null; raw = m[0]; }
    return { value: DAI.readAs(FORMS[e.f || ''](raw), f.type, e.dm), raw, idx };
  }
  const order = (raw, value) => { const r = DAI.gen.readings(raw); return !r ? '' : r.both ? (r.dmy === value ? 'dmy' : 'mdy') : r.dmy ? 'dmy' : 'mdy'; };
  // the place of a confirmed value on its page: under its box, or else the text that reads like the value
  function findHeader(d, f, x, old) {
    if (x.value === '' || x.value == null) return { none: 1 };
    const boxed = x.box ? [...new Set(DAI.blocksIn(d, x.box).filter(i => d.blocks[i].li == null && d.blocks[i].k).map(i => d.blocks[i].k))] : [];
    if (f.type === 'list of values') { const run = DAI.gen.run(d, f, null, ''); const s = boxed.length ? boxed : run.lov && run.lov.c ? [...new Set(run.lov.c.idx.map(i => d.blocks[i].k))] : []; if (!s.length) return null; const t = DAI.textAt(d, s.flatMap(k => places(d, k)));
      return { s, say: [[t, x.value]].concat(((old && old.say) || []).filter(z => z[0] !== t)).slice(0, 5) }; }
    const tries = (boxed.length ? [boxed] : []).concat(d.blocks.filter(b => b.li == null && b.k && b.k !== 'th').map(b => [b.k])); const right = e => { const r = readHeader(d, f, e); return r && r.value === x.value; };
    for (const s of tries) { const dm = f.type === 'date' ? order(DAI.textAt(d, s.flatMap(k => places(d, k))), x.value) : ''; for (const form of f.type === 'string' ? ['', 't', 'c'] : ['']) { const e = Object.assign({ s }, dm ? { dm } : {}, form ? { f: form } : {}); if (right(e)) return e; } }
    if (f.type === 'string') for (const s of tries) { const e = { s, part: shape(x.value) }; if (right(e)) return e; }
    return null;
  }

  /* ---------- line items: a value is made of the cells of its row ('^' is the heading above the row) and of fixed text ---------- */
  function cells(d, li) {
    const c = {}; d.blocks.forEach((b, i) => { if (b.li !== li || !b.k) return; if (c[b.k]) { c[b.k].t += ' ' + b.t; c[b.k].idx.push(i); } else c[b.k] = { t: b.t, idx: [i] }; if (b.gt) { const g = d.blocks.findIndex(z => z.k === b.gt); if (g >= 0) c['^'] = { t: d.blocks[g].t, idx: [g] }; } }); return c;
  }
  const inside = (text, t) => { const m = new RegExp(`(?<![\\p{L}\\d]|\\d[.,])${plain(t)}(?![\\p{L}\\d]|[.,]\\d)`, 'u').exec(text); return m ? m.index : -1; };
  function compose(value, c, first, form, type) {
    if (value === '' || value == null) return [];
    if (type && type !== 'string') { const k = first.concat(Object.keys(c)).find(z => c[z] && !dash(c[z].t) && DAI.readAs(FORMS[form](c[z].t), type, '') === String(value)); if (k) return [[k]]; }
    const opts = Object.entries(c).filter(([, x]) => !dash(x.t)).map(([k, x]) => ({ k, t: FORMS[form](x.t) })).sort((a, b) => b.t.length - a.t.length || first.includes(b.k) - first.includes(a.k));
    const parts = [value]; const used = new Set();
    opts.forEach(o => { if (used.has(o.k)) return; const i = parts.findIndex(z => typeof z === 'string' && inside(z, o.t) >= 0); if (i < 0) return; const at = inside(parts[i], o.t); parts.splice(i, 1, parts[i].slice(0, at), [o.k], parts[i].slice(at + o.t.length)); used.add(o.k); });
    const list = parts.filter(z => z !== ''); return used.size && list.every(z => typeof z !== 'string' || (z.length <= 12 && !/\d/.test(z))) ? list : null; // other text was typed, it does not come from the page
  }
  const sig = (c, of) => of.map(k => (!c[k] ? '0' : dash(c[k].t) ? '-' : '1')).join('');
  function readLine(d, f, e, li) {
    const c = cells(d, li); const p = e.p.find(x => x.g === sig(c, e.of)); if (!p) return null; const used = p.v.filter(z => typeof z !== 'string');
    const value = p.v.map(z => (typeof z === 'string' ? z : FORMS[e.f || ''](c[z[0]].t))).join(''); return { value: f.type === 'string' ? value : DAI.readAs(value, f.type, ''), raw: used.map(([k]) => c[k].t).join(' '), idx: used.flatMap(([k]) => c[k].idx) };
  }
  // the row of the page that a confirmed line item comes from
  function rowOf(d, line, i) {
    const n = d.lmap ? d.lmap.length : 0; let best = [-1, 0]; const count = Math.max(n, ...d.blocks.map(b => (b.li == null ? 0 : b.li + 1)));
    for (let li = 0; li < count; li++) { const t = Object.values(cells(d, li)).filter(x => !dash(x.t)).flatMap(x => Object.values(FORMS).map(f => f(x.t))); const p = line.filter(x => x.value && t.some(z => inside(String(x.value), z) >= 0)).length + (li === i ? 0.5 : 0); if (p > best[1]) best = [li, p]; }
    return best[0];
  }
  function findLine(d, f, lines, col) {
    const rows = lines.map(([line, li]) => ({ x: line.find(z => z.name === f.name), c: cells(d, li) })).filter(r => r.x); if (!rows.length) return null;
    // cells with the same text: the field takes the column that its other rows use
    const twice = r => Object.values(r.c).filter(z => !dash(z.t) && String(r.x.value).includes(z.t)).some((z, i, l) => l.findIndex(y => y.t === z.t) !== i);
    const cols = l => [...new Set(l.filter(Boolean).flatMap(p => p.filter(z => typeof z !== 'string').map(z => z[0])))];
    // one way to write numbers for the whole column: the one that explains most rows
    const tries = Object.keys(FORMS).map(form => { const sure = cols(rows.filter(r => !twice(r)).map(r => compose(r.x.value, r.c, col, form, f.type))); return { form, all: rows.map(r => ({ r, v: compose(r.x.value, r.c, sure.length ? sure : col, form, f.type) })).filter(z => z.v) }; });
    const { form, all } = tries.reduce((a, b) => (b.all.length > a.all.length ? b : a)); const of = [...new Set(cols(all.map(z => z.v)).concat(col))].sort(); if (!of.length) return null;
    const by = {}; all.forEach(z => { const g = sig(z.r.c, of); const t = JSON.stringify(z.v); by[g] = by[g] || {}; by[g][t] = (by[g][t] || 0) + 1; });
    const p = Object.entries(by).map(([g, l]) => ({ g, v: JSON.parse(Object.entries(l).sort((a, b) => b[1] - a[1])[0][0]) })); return p.length ? Object.assign({ of, p }, form ? { f: form } : {}) : null;
  }

  // the place on the page of a corrected value that came without a box (REST API): the box of the text that reads like it, or null
  DAI.placeOf = (d, x, value, li) => {
    const box = idx => (idx.length ? DAI.union(idx.map(i => DAI.brect(d.blocks[i]))) : null); const v = String(value);
    if (li == null) { const ver = DAI.ver(DAI.schema(d.schema), d.ver); const f = (ver && ver.header.find(z => z.name === x.name)) || { name: x.name, label: x.label, type: x.type }; const e = findHeader(d, f, { value: v, box: null }, null); return e && e.s ? box(e.s.flatMap(k => places(d, k))) : null; }
    const c = cells(d, li); for (const form of Object.keys(FORMS)) { const p = compose(v, c, [], form, x.type); if (p) return box(p.filter(z => typeof z !== 'string').flatMap(([k]) => c[k].idx)); } return null;
  };

  /* ---------- learning and using ---------- */
  // d was confirmed with the values res; returns the labels of the corrected fields that the example now covers
  DAI.learnFrom = (d, res) => {
    const ver = DAI.ver(DAI.schema(d.schema), d.ver); if (!ver || !DAI.learns()) return [];
    const st = DAI.store(); st.learn = st.learn || {}; const l = st.learn[d.schema] = st.learn[d.schema] || {}; l['@'] = l['@'] || {}; const key = DAI.layoutOf(d); const old = l['@'][key] || { h: {}, l: {}, n: {} };
    const first = d.res0 || d.res; const got = []; const e = l['@'][key] = { doc: d.id, name: d.name, at: now(), h: {}, l: {}, n: {} }; const place = z => (z ? JSON.stringify([z.s, z.none]) : '');
    ver.header.filter(f => f.setup === 'auto').forEach(f => {
      const x = res.header.find(z => z.name === f.name); if (!x) return; const was = first.header.find(z => z.name === f.name) || { value: '' }; const z = findHeader(d, f, x, old.h[f.name]); if (!z) return;
      e.h[f.name] = z; e.n[f.name] = place(z) === place(old.h[f.name]) ? (old.n[f.name] || 0) + 1 : 1; if (was.value !== x.value) got.push(f.label || f.name);
    });
    const lines = res.lines.map((line, i) => [line, rowOf(d, line, i)]).filter(z => z[1] >= 0);
    ver.line.filter(f => f.setup === 'auto').forEach(f => {
      const base = lines.flatMap(([, li]) => { const r = f.ext && d.type !== 'custom' ? ((d.lmap[li] || {})[f.ext] || []) : ((DAI.gen.run(d, f, li, '').out || {}).idx || []); return r.map(i => d.blocks[i]).filter(b => b.li != null).map(b => b.k); }); const z = findLine(d, f, lines, [...new Set(base)]); if (!z) return;
      e.l[f.name] = z; if (lines.some(([line, li]) => { const x = line.find(y => y.name === f.name); const w = ((first.lines[li] || []).find(y => y.name === f.name) || { value: '' }).value; return x && x.value !== w; })) got.push(f.label || f.name);
    });
    return [...new Set(got)];
  };
  // what the example of the same layout says about a field: {value, raw, idx, n: number of confirmations} or null
  DAI.learned = (d, f, li) => {
    const e = examples(d)[DAI.layoutOf(d)]; const z = e && (li == null ? e.h : e.l)[f.name]; if (!z) return null;
    const r = li == null ? readHeader(d, f, z) : readLine(d, f, z, li); return r ? Object.assign(r, { n: li == null ? e.n[f.name] || 1 : 0, from: e.name }) : null;
  };
})();
