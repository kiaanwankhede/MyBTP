/* Git basics shared by the dev space terminal (bas-git.js) and the practice GitHub pages (ghub.js): commit ids, kept file
   versions, line differences, patches, three-way merges and .gitignore rules. A repository record holds
   blobs { hash: text } and commits [{ id, msg, at, by, mail, tree: { file: hash }, p: [parent ids] }], newest first. */
'use strict';
(function () {
  const GIT = window.GIT = {};
  const KEEP = 25; // commits per branch whose file versions are kept (the browser storage is small)

  GIT.sha = () => Array.from({ length: 40 }, () => (Math.random() * 16 | 0).toString(16)).join('');
  // content hash of a file version (two 53-bit mixes, 20 hex digits)
  GIT.hash = text => {
    const mix = seed => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0; i < text.length; i++) { const ch = text.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0'); };
    return (mix(0) + mix(7)).slice(0, 20);
  };

  /* ---------- file versions ---------- */
  GIT.put = (r, text) => { const h = GIT.hash(text); r.blobs = r.blobs || {}; r.blobs[h] = text; return h; };
  GIT.treeOf = (r, files) => { const t = {}; Object.keys(files).sort().forEach(f => { t[f] = GIT.put(r, files[f]); }); return t; };
  // the files of a commit, or null when their versions are no longer kept
  GIT.filesOf = (r, c) => { if (!c || !c.tree) return null; const out = {}; for (const [f, h] of Object.entries(c.tree)) { if (!r.blobs || r.blobs[h] === undefined) return null; out[f] = r.blobs[h]; } return out; };
  // drop the versions of old commits; lists = the commit lists of all branches
  GIT.gc = (r, lists, extra = []) => {
    const used = new Set(extra); lists.forEach(l => l.forEach((c, i) => { if (!c.tree) return; if (i >= KEEP) delete c.tree; else Object.values(c.tree).forEach(h => used.add(h)); }));
    Object.keys(r.blobs || {}).forEach(h => { if (!used.has(h)) delete r.blobs[h]; });
  };
  // the commits of a list that can be reached from one of them (old commits without parent ids follow the list)
  GIT.from = (list, id) => { const at = new Map(list.map((c, i) => [c.id, i])); const seen = new Set(); const todo = [id]; while (todo.length) { const x = todo.pop(); if (seen.has(x) || !at.has(x)) continue; seen.add(x); const c = list[at.get(x)]; if (c.p) todo.push(...c.p); else if (list[at.get(x) + 1]) todo.push(list[at.get(x) + 1].id); } return list.filter(c => seen.has(c.id)); };
  // differences between two file maps (or trees): added, modified, deleted
  GIT.changes = (a, b) => { const out = []; const has = (o, f) => Object.prototype.hasOwnProperty.call(o, f);
    Object.keys(b).forEach(f => { if (!has(a, f)) out.push({ f, k: 'A' }); else if (a[f] !== b[f]) out.push({ f, k: 'M' }); }); Object.keys(a).forEach(f => { if (!has(b, f)) out.push({ f, k: 'D' }); });
    return out.sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0); };

  /* ---------- line differences ---------- */
  const lines = t => { if (t === undefined || t === null || t === '') return []; const l = String(t).split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  GIT.lines = lines;
  // shortest edit script (Myers): [[' ' | '-' | '+', line]]
  function script(a, b) {
    let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
    let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    const x0 = a.slice(s, a.length - e), y0 = b.slice(s, b.length - e); const head = a.slice(0, s).map(l => [' ', l]), tail = a.slice(a.length - e).map(l => [' ', l]);
    const n = x0.length, m = y0.length; if (!n || !m) return [...head, ...x0.map(l => ['-', l]), ...y0.map(l => ['+', l]), ...tail];
    let v = { 1: 0 }; const trace = []; let found = -1;
    for (let d = 0; d <= Math.min(n + m, 1200) && found < 0; d++) {
      trace.push(Object.assign({}, v));
      for (let k = -d; k <= d; k += 2) { let x = k === -d || (k !== d && v[k - 1] < v[k + 1]) ? v[k + 1] : v[k - 1] + 1; let y = x - k; while (x < n && y < m && x0[x] === y0[y]) { x++; y++; } v[k] = x; if (x >= n && y >= m) { found = d; break; } }
    }
    if (found < 0) return [...head, ...x0.map(l => ['-', l]), ...y0.map(l => ['+', l]), ...tail];
    const mid = []; let x = n, y = m;
    for (let d = found; d > 0; d--) { const w = trace[d]; const k = x - y; const pk = k === -d || (k !== d && w[k - 1] < w[k + 1]) ? k + 1 : k - 1; const px = w[pk], py = px - pk; while (x > px && y > py) { mid.push([' ', x0[--x]]); y--; } if (x === px) mid.push(['+', y0[--y]]); else mid.push(['-', x0[--x]]); }
    while (x > 0 && y > 0) { mid.push([' ', x0[--x]]); y--; }
    return [...head, ...mid.reverse(), ...tail];
  }
  // rows with line numbers: { t, s, a, b }
  GIT.diff = (from, to) => { let a = 0, b = 0; return script(lines(from), lines(to)).map(([t, s]) => ({ t, s, a: t === '+' ? null : ++a, b: t === '-' ? null : ++b })); };
  GIT.hunks = (from, to, ctx = 3) => {
    const rows = GIT.diff(from, to); const out = []; let i = 0;
    while (i < rows.length) { if (rows[i].t === ' ') { i++; continue; } let s = Math.max(0, i - ctx); let e = i; let last = i; while (e < rows.length && e - last <= ctx * 2) { if (rows[e].t !== ' ') last = e; e++; } e = Math.min(rows.length, last + ctx + 1);
      const part = rows.slice(s, e); const A = part.filter(r => r.a !== null), B = part.filter(r => r.b !== null); const before = rows.slice(0, s);
      out.push({ rows: part, a0: A.length ? A[0].a : before.filter(r => r.a !== null).length, an: A.length, b0: B.length ? B[0].b : before.filter(r => r.b !== null).length, bn: B.length }); i = e; }
    return out;
  };
  GIT.stat = (from, to) => { const d = script(lines(from), lines(to)); return { add: d.filter(x => x[0] === '+').length, del: d.filter(x => x[0] === '-').length }; };
  // one file as text in the unified format; from or to is undefined for a new or deleted file
  GIT.patch = (f, from, to) => {
    const h = t => t === undefined ? '0000000' : GIT.hash(t).slice(0, 7); const out = [`diff --git a/${f} b/${f}`]; if (from === undefined) out.push('new file mode 100644'); if (to === undefined) out.push('deleted file mode 100644');
    out.push(`index ${h(from)}..${h(to)}${from !== undefined && to !== undefined ? ' 100644' : ''}`); const bin = t => typeof t === 'string' && t.charCodeAt(0) === 1; if (bin(from) || bin(to)) { out.push(`Binary files ${from === undefined ? '/dev/null' : 'a/' + f} and ${to === undefined ? '/dev/null' : 'b/' + f} differ`); return out.join('\n'); }
    const hs = GIT.hunks(from, to); if (hs.length) out.push(`--- ${from === undefined ? '/dev/null' : 'a/' + f}`, `+++ ${to === undefined ? '/dev/null' : 'b/' + f}`);
    const rng = (p, n) => n === 1 ? `${p}` : `${p},${n}`; const old = lines(from);
    // like git, the header names the last line above the hunk that starts with a letter, $ or _
    hs.forEach(x => { let i = (x.an ? x.a0 : x.a0 + 1) - 2; while (i >= 0 && !/^[A-Za-z_$]/.test(old[i])) i--; out.push(`@@ -${rng(x.a0, x.an)} +${rng(x.b0, x.bn)} @@${i >= 0 ? ' ' + old[i].trimEnd().slice(0, 80) : ''}`); x.rows.forEach(r => out.push(r.t + r.s)); });
    return out.join('\n');
  };

  // a deleted and a new file with mostly the same lines count as renamed: { f, from, k: 'R', sim }
  GIT.renames = (ch, a, b) => {
    const del = ch.filter(x => x.k === 'D'); const out = ch.filter(x => x.k === 'M');
    ch.filter(x => x.k === 'A').forEach(x => { let best = null; del.forEach(d => { if (d.used || !a[d.f] || !b[x.f]) return; const n = lines(a[d.f]).length + lines(b[x.f]).length; const st = a[d.f] === b[x.f] ? { add: 0, del: 0 } : GIT.stat(a[d.f], b[x.f]); const sim = Math.floor(100 * (1 - (st.add + st.del) / Math.max(1, n))); if (sim >= 50 && (!best || sim > best.sim)) best = { d, sim }; }); if (best) { best.d.used = true; out.push({ f: x.f, from: best.d.f, k: 'R', sim: best.sim }); } else out.push(x); });
    return out.concat(del.filter(d => !d.used)).sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0);
  };

  /* ---------- three-way merge ---------- */
  function regions(base, x) { const out = []; let i = 0; let cur = null; script(base, x).forEach(([t, s]) => { if (t === ' ') { if (cur) { out.push(cur); cur = null; } i++; return; } cur = cur || { s: i, e: i, l: [] }; if (t === '-') { i++; cur.e = i; } else cur.l.push(s); }); if (cur) out.push(cur); return out; }
  GIT.merge = (base, ours, theirs, lo = 'HEAD', lt = 'theirs') => {
    if (ours === theirs) return { text: ours, conflict: false }; if (base === ours) return { text: theirs, conflict: false }; if (base === theirs) return { text: ours, conflict: false };
    const B = lines(base), A = regions(B, lines(ours)), T = regions(B, lines(theirs)); const out = []; let p = 0; let conflict = false;
    const take = to => { while (p < to) out.push(B[p++]); }; const build = (list, s, e) => { const o = []; let q = s; list.forEach(r => { while (q < r.s) o.push(B[q++]); o.push(...r.l); q = r.e; }); while (q < e) o.push(B[q++]); return o; };
    while (A.length || T.length) {
      const a = A[0], t = T[0];
      if (a && (!t || a.e < t.s)) { take(a.s); out.push(...a.l); p = a.e; A.shift(); continue; }
      if (t && (!a || t.e < a.s)) { take(t.s); out.push(...t.l); p = t.e; T.shift(); continue; }
      let s = Math.min(a.s, t.s), e = Math.max(a.e, t.e); const ga = [], gt = []; let more = true;
      while (more) { more = false; [[A, ga], [T, gt]].forEach(([list, g]) => { while (list[0] && list[0].s <= e) { const r = list.shift(); g.push(r); if (r.e > e) e = r.e; more = true; } }); }
      take(s); const x = build(ga, s, e), y = build(gt, s, e); if (x.join('\n') === y.join('\n')) out.push(...x); else { conflict = true; out.push(`<<<<<<< ${lo}`, ...x, '=======', ...y, `>>>>>>> ${lt}`); } p = e;
    }
    take(B.length); return { text: out.length ? out.join('\n') + '\n' : '', conflict };
  };
  // merge two file maps with their common base: { files, conflicts: [file], changed: [{ f, k }] }
  GIT.mergeFiles = (base, ours, theirs, lo, lt) => {
    const files = Object.assign({}, ours); const conflicts = [];
    GIT.changes(base, theirs).forEach(({ f }) => { const b = base[f], o = ours[f], t = theirs[f]; if (o === t) return; if (o === b) { if (t === undefined) delete files[f]; else files[f] = t; return; }
      if (t === undefined || o === undefined) { conflicts.push(f); files[f] = o === undefined ? t : o; return; } const m = GIT.merge(b || '', o, t, lo, lt); files[f] = m.text; if (m.conflict) conflicts.push(f); });
    return { files, conflicts, changed: GIT.changes(ours, files) };
  };

  /* ---------- .gitignore ---------- */
  GIT.ignore = text => {
    const rules = String(text || '').split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l && !l.startsWith('#')).map(l => {
      const neg = l.startsWith('!'); if (neg) l = l.slice(1); const dir = l.endsWith('/'); if (dir) l = l.slice(0, -1); const rooted = l.includes('/'); l = l.replace(/^\//, '');
      const re = l.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?|\*|\?/g, m => m === '?' ? '[^/]' : m === '*' ? '[^/]*' : m === '**/' ? '(?:.*/)?' : '.*');
      return { neg, re: new RegExp(`^${rooted ? '' : '(?:.*/)?'}${re}${dir ? '/' : '(?:/|$)'}`) };
    });
    return f => { let ig = false; rules.forEach(r => { if (r.re.test(f)) ig = !r.neg; }); return ig; };
  };
})();
