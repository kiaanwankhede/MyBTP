/* The practice stand-in for tabular foundation models (SAP RPT, Prior Labs TabPFN). Like them it learns in context: nothing is
   trained or stored, the rows with known targets that come with a request are all it knows. For each request it grows an
   ensemble of random decision trees on that context: a category column splits into its values, numbers and dates at
   thresholds, text by the words it contains. A split is kept only when it predicts the rows of the node that it has not
   counted (leave one out), so an identifier or a column without meaning is never used.
   - classification: the confidence is the share of the trees, brought in line with how often they are right on context rows
     that they have not seen; a value that is not in the context can never be predicted;
   - regression: the mean of the trees, with the 5 % and 95 % quantiles of the rows near the query as the interval;
   - context rows that are the same case as a query row (all texts equal, numbers and dates almost equal; if there is none, the rows
     that differ in a single column, with half the weight) count as evidence of their own, next to the trees: that is how a few close
     rows, picked by a context selection, outweigh thousands of other rows;
   - explanations: how far the splits on a column moved the predicted value, and the context rows that end next to the query.
   TABM.run(job) is used by rpt.js and tab-ai.js. job: { table {column: [values]}, ctx [row numbers], query [row numbers],
   feats [columns], types {column: 'string' | 'numeric' | 'date'}, parse, targets [{name, task}], seed, trees, top, explain,
   quantiles [shares, adds q and mode to each value of a regression] }. */
'use strict';
(function () {
  const TABM = window.TABM = {};

  /* ---------- values ---------- */
  const blank = TABM.blank = v => v == null || v === '' || (typeof v === 'number' && isNaN(v)) || (typeof v === 'string' && /^\s*(nan|none|null|nat)?\s*$/i.test(v));
  const num = TABM.num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; if (typeof v !== 'string') return null; const s = v.trim().replace(/,(?=\d{3}(\D|$))/g, ''); return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ? parseFloat(s) : null; };
  // a date as a day number: 2026-12-23 (with or without a time), 23.12.2026, 23-12-2026, 12/23/2026
  const day = TABM.day = v => { if (typeof v !== 'string') return null; const s = v.trim(); let m = /^(\d{4})-(\d\d?)-(\d\d?)([T ].*)?$/.exec(s); let y, mo, d;
    if (m) [, y, mo, d] = m; else if ((m = /^(\d\d?)[.-](\d\d?)[.-](\d{4})$/.exec(s))) [, d, mo, y] = m; else if ((m = /^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(s))) [, mo, d, y] = m; else return null;
    return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31 ? Math.round(Date.UTC(+y, mo - 1, +d) / 864e5) : null; };
  const words = TABM.words = s => [...new Set((String(s).match(/[A-Z]?[a-zß-öø-ÿ]+|[A-Z]+(?![a-z])|\d+(?:\.\d+)?/g) || []).map(w => w.toLowerCase()))];
  // the same request gives the same answer: every random choice comes from this generator
  const rng = TABM.rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- columns ---------- */
  // the type of a column, from its known values: 'numeric', 'date' or 'string'
  TABM.typeOf = (vals, parse = true) => { const k = vals.filter(v => !blank(v)); if (!k.length) return 'string'; const share = f => k.filter(v => f(v) != null).length / k.length;
    if (share(v => typeof v === 'number' || parse ? num(v) : null) >= 0.9) return 'numeric'; return parse && share(day) >= 0.9 ? 'date' : 'string'; };
  // one column as the features the trees split on; positions 0 to nc - 1 are the context, the rest are query rows
  function encode(col, raw, nc, type, parse) {
    const out = []; const N = raw.length; const kind = type || TABM.typeOf(raw.slice(0, nc), parse);
    const category = vals => { const code = new Map(); const x = new Int32Array(N); for (let i = 0; i < N; i++) { const v = blank(vals[i]) ? '' : String(vals[i]); let c = code.get(v); if (c === undefined) { if (i >= nc) c = -1; else code.set(v, c = code.size); } x[i] = c; } return { col, kind: 'cat', x, k: code.size }; };
    if (kind === 'numeric' || kind === 'date') {
      const get = kind === 'date' ? day : num; const x = new Float64Array(N); const seen = new Set(); for (let i = 0; i < N; i++) { const v = blank(raw[i]) ? null : get(raw[i]); x[i] = v == null ? NaN : v; if (i < nc && v != null) seen.add(v); }
      if (seen.size > 1) out.push({ col, kind: 'num', x });
      if (kind === 'date') { out.push(category(Array.from(x, v => isNaN(v) ? '' : new Date(v * 864e5).getUTCMonth()))); out.push(category(Array.from(x, v => isNaN(v) ? '' : new Date(v * 864e5).getUTCDay()))); }
      else if (seen.size > 1 && seen.size <= Math.min(60, nc / 4)) out.push(category(raw)); // codes that look like numbers, such as cost centers
      return out.filter(f => f.kind === 'num' || f.k > 1);
    }
    const c = category(raw); if (c.k > 1 && (c.k <= 20 || c.k <= nc * 0.6)) out.push(c);
    if (c.k > 12) { // text: the words that occur more than once
      const tok = raw.map(v => blank(v) ? [] : words(v)); const df = new Map(); for (let i = 0; i < nc; i++) tok[i].forEach(w => df.set(w, (df.get(w) || 0) + 1));
      const id = new Map(); df.forEach((n, w) => { if (n > 1 && n < nc) id.set(w, id.size); });
      if (id.size) out.push({ col, kind: 'txt', tok: tok.map(l => l.map(w => id.get(w)).filter(w => w !== undefined)) }); }
    return out;
  }

  /* ---------- trees ---------- */
  const LN = new Float64Array(70000); for (let i = 1; i < LN.length; i++) LN[i] = Math.log(i);
  const A = 1; // how many rows the node above counts for, when a node has few rows of its own
  // splits: how much better are the rows of the node predicted when each branch answers for its own rows (leave one out)?
  function gainC(cells, tot, prior, n) { let s = 0; cells.forEach((c, key) => { const b = Math.floor(key / 65536); const p = prior.get(key % 65536) / n; s += c * (Math.log((c - 1 + A * p) / (tot.get(b) - 1 + A)) - Math.log(p)); }); return s / n; }
  function gainR(br, mean, sse, n) { let e = 0; br.forEach(b => { const m = b.s / b.n; const within = Math.max(0, b.q - b.s * m); e += b.n > 1 ? within * (b.n / (b.n - 1)) ** 2 : (b.s - mean) ** 2; }); return 1 - e / (sse * (n / (n - 1)) ** 2 || 1); }
  const branch = (f, th, r) => f.kind === 'cat' ? f.x[r] : f.kind === 'num' ? (isNaN(f.x[r]) ? 2 : f.x[r] <= th ? 0 : 1) : (f.tok[r].includes(th) ? 1 : 0);
  function makeNode(T, rows, ban) {
    const nd = { rows, n: rows.length, ban, f: null, th: null, kids: null, other: null };
    if (T.reg) { let s = 0, q = 0; for (const r of rows) { s += T.y[r]; q += T.y[r] * T.y[r]; } nd.mean = s / nd.n; nd.sse = Math.max(0, q - s * nd.mean); }
    else { nd.cnt = new Map(); for (const r of rows) nd.cnt.set(T.y[r], (nd.cnt.get(T.y[r]) || 0) + 1); }
    return nd;
  }
  function score(T, nd, f, th) {
    if (T.reg) { const br = new Map(); for (const r of nd.rows) { const b = branch(f, th, r); let o = br.get(b); if (!o) br.set(b, o = { n: 0, s: 0, q: 0 }); const y = T.y[r]; o.n++; o.s += y; o.q += y * y; } return br.size < 2 ? -1 : gainR(br, nd.mean, nd.sse, nd.n); }
    const cells = new Map(), tot = new Map(); for (const r of nd.rows) { const b = branch(f, th, r); const k = b * 65536 + T.y[r]; cells.set(k, (cells.get(k) || 0) + 1); tot.set(b, (tot.get(b) || 0) + 1); } return tot.size < 2 ? -1 : gainC(cells, tot, nd.cnt, nd.n);
  }
  function grow(T, rows, ban, depth) {
    const nd = makeNode(T, rows, ban); const n = nd.n;
    if (n < 2 || depth > 24 || (T.reg ? nd.sse <= 1e-9 * n : nd.cnt.size < 2)) return nd;
    const feats = T.F.filter(f => f !== ban); const R = T.rnd; let best = 0.01, bf = null, bt = null;
    const pick = feats.slice(); const m = Math.max(Math.min(3, pick.length), Math.ceil(pick.length * 0.55)); for (let i = 0; i < m && i < pick.length; i++) { const j = i + Math.floor(R() * (pick.length - i)); [pick[i], pick[j]] = [pick[j], pick[i]]; }
    for (const f of pick.slice(0, m)) {
      if (f.kind === 'cat') { const g = score(T, nd, f, null); if (g > best) { best = g; bf = f; bt = null; } continue; }
      const tried = new Set(); for (let t = 0; t < (f.kind === 'num' ? 8 : 14); t++) { let th; const r = rows[Math.floor(R() * n)];
        if (f.kind === 'num') { const a = f.x[r], b = f.x[rows[Math.floor(R() * n)]]; if (isNaN(a) || isNaN(b) || a === b) continue; th = (a + b) / 2; } else { const l = f.tok[r]; if (!l.length) continue; th = l[Math.floor(R() * l.length)]; }
        if (tried.has(th)) continue; tried.add(th); const g = score(T, nd, f, th); if (g > best) { best = g; bf = f; bt = th; } }
    }
    if (!bf) return nd;
    const parts = new Map(); for (const r of rows) { const b = branch(bf, bt, r); if (!parts.has(b)) parts.set(b, []); parts.get(b).push(r); }
    nd.f = bf; nd.th = bt; nd.kids = new Map(); parts.forEach((l, b) => nd.kids.set(b, grow(T, l, null, depth + 1))); return nd;
  }
  // the nodes a query row passes; a value that the node does not know leads to a tree of the same rows without this column
  function walk(T, root, q) {
    const path = [root]; let nd = root;
    while (nd.f) { const f = nd.f; const lost = f.kind === 'cat' ? !nd.kids.has(f.x[q]) : f.kind === 'num' && isNaN(f.x[q]) && !nd.kids.has(2); let next;
      if (lost) { if (!nd.other) { nd.other = path.length > 24 ? makeNode(T, nd.rows, f) : grow(T, nd.rows, f, path.length); nd.other.side = true; } next = nd.other; } else next = nd.kids.get(branch(f, nd.th, q));
      path.push(next); nd = next; }
    return path;
  }

  // the shares of the classes at the end of some paths: each node is mixed with the ones above it
  function shares(paths, k) {
    const p = new Float64Array(k); const share = 1 / paths.length;
    paths.forEach(l => { let w = share; for (let i = l.length - 1; i >= 0; i--) { const nd = l[i]; if (nd.side) continue; const den = nd.n + (i ? A : 0); nd.cnt.forEach((c, j) => { p[j] += w * c / den; }); w *= A / den; } });
    return p;
  }
  /* How sure may the trees be? Each tree has left out about a third of the context rows: predict some of them with the trees that
     do not know them, and take the exponent for the shares that fits their real classes best (1.6 is the starting point). */
  function sharpness(T, forest, bags, nc, k) {
    const step = Math.max(1, Math.floor(nc / 240)); const seen = [];
    for (let r = 0; r < nc; r += step) { const free = forest.filter((_, i) => !bags[i][r]); if (free.length < 4) continue; const p = shares(free.map(root => walk(T, root, r)), k); seen.push([p, T.y[r]]); }
    let best = 1.6, top = -Infinity;
    for (const g of [0.6, 0.8, 1, 1.25, 1.6, 2, 2.5]) { let s = -6 * Math.log(g / 1.6) ** 2; seen.forEach(([p, y]) => { let all = 0; for (let j = 0; j < k; j++) if (p[j]) all += p[j] ** g; s += Math.log(Math.max(1e-3, p[y] ** g / all)); }); if (s > top) { top = s; best = g; } }
    return best;
  }

  // for each query row the context rows that are the same case: every text equal, every number and date within a hundredth of the spread.
  // Without such a row, in a table of at least four columns: the rows where one column differs. Result: { rows, w: weight of a row }
  const SAME = 2; // the answer of the trees counts for as much as this number of such rows
  function sameCase(cols, nc, nq) {
    const text = cols.filter(c => !c.x), nums = cols.filter(c => c.x); const key = i => text.map(c => c.v[i]).join('\u0001'); if (!cols.length) return Array.from({ length: nq }, () => ({ rows: [], w: 1 }));
    nums.forEach(c => { let n = 0, s = 0, q = 0; for (let i = 0; i < nc; i++) if (!isNaN(c.x[i])) { n++; s += c.x[i]; q += c.x[i] * c.x[i]; } c.near = n ? Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) / 100 : 0; });
    const by = new Map(); for (let i = nc; i < nc + nq; i++) by.set(key(i), []); for (let i = 0; i < nc; i++) { const l = by.get(key(i)); if (l) l.push(i); }
    const eq = (c, i, k) => { if (!c.x) return c.v[i] === c.v[k]; const a = c.x[i], b = c.x[k]; return isNaN(a) ? isNaN(b) : Math.abs(a - b) <= c.near; };
    return Array.from({ length: nq }, (_, k) => { const rows = by.get(key(nc + k)).filter(i => nums.every(c => eq(c, i, nc + k))); if (rows.length || cols.length < 4) return { rows, w: 1 };
      for (let i = 0; i < nc; i++) { let miss = 0; for (const c of cols) if (!eq(c, i, nc + k) && ++miss > 1) break; if (miss < 2) rows.push(i); } return { rows, w: 0.5 }; });
  }

  // the most likely value: the one with the most weight around it; near is a sorted list of [value, weight]
  function peak(near, at) { const wide = (at(0.75) - at(0.25)) / 3; const l = near.length > 400 ? near.filter((_, i) => i % Math.ceil(near.length / 400) === 0) : near; let best = l[0][0], top = -1; for (const [v] of l) { let s = 0; for (const [u, w] of l) if (Math.abs(u - v) <= wide) s += w * (wide ? 1 - Math.abs(u - v) / wide * 0.5 : 1); if (s > top) { top = s; best = v; } } return best; }

  /* ---------- a request ---------- */
  TABM.run = job => {
    const { table, ctx, query, feats, targets } = job; const pos = ctx.concat(query); const nc = ctx.length; const types = job.types || {}; const parse = job.parse !== false; const ex = job.explain || {};
    const F = feats.flatMap((c, i) => encode(i, pos.map(r => table[c][r]), nc, types[c], parse));
    const same = sameCase(feats.map(c => { const v = pos.map(r => table[c][r]); const kind = types[c] || TABM.typeOf(v.slice(0, nc), parse); const get = kind === 'numeric' ? num : kind === 'date' ? day : null; return get ? { x: Float64Array.from(v, u => { const w = blank(u) ? null : get(u); return w == null ? NaN : w; }) } : { v: v.map(u => blank(u) ? '' : String(u).trim().toLowerCase()) }; }), nc, query.length);
    const wantC = ex.columns || 0, wantR = ex.rows || 0; const colSum = query.map(() => new Float64Array(feats.length)); const rowSum = wantR ? query.map(() => new Map()) : null;
    const preds = targets.map((t, ti) => {
      const reg = t.task === 'regression'; const rnd = rng((job.seed || 1) + ti * 7919); let y, labels = null;
      if (reg) y = Float64Array.from(ctx, r => num(table[t.name][r])); else { labels = []; const code = new Map(); y = Int32Array.from(ctx, r => { const v = String(table[t.name][r]); let c = code.get(v); if (c === undefined) { code.set(v, c = labels.length); labels.push(v); } return c; }); }
      const T = { F, y, reg, rnd }; const size = Math.min(nc, job.maxRows || 4096); const forest = [], bags = [];
      for (let k = 0; k < (job.trees || 48); k++) { const rows = new Array(size); const bag = new Uint8Array(nc); for (let i = 0; i < size; i++) bag[rows[i] = Math.floor(rnd() * nc)] = 1; forest.push(grow(T, rows, null, 0)); bags.push(bag); }
      const g = reg ? 1 : sharpness(T, forest, bags, nc, labels.length);
      return query.map((_, qi) => {
        const paths = forest.map(root => walk(T, root, nc + qi)); const own = same[qi].rows; const part = SAME / (SAME + own.length * same[qi].w); const share = part / forest.length; let out, cls = -1; // the trees keep this part of the vote, the rest goes to the same cases
        if (reg) { let mean = 0; const near = []; paths.forEach(p => { let m = p[0].mean; for (let i = 1; i < p.length; i++) m = p[i].side ? m : (p[i].n * p[i].mean + A * m) / (p[i].n + A); mean += share * m; let i = p.length - 1; while (i && p[i].n < 5) i--; p[i].rows.forEach(r => near.push([y[r], share / p[i].n])); }); own.forEach(r => { mean += y[r] * (1 - part) / own.length; near.push([y[r], (1 - part) / own.length]); });
          near.sort((a, b) => a[0] - b[0]); const at = w => { let s = 0; for (const [v, x] of near) { s += x; if (s >= w) return v; } return near[near.length - 1][0]; }; out = { value: mean, low: Math.min(at(0.05), mean), high: Math.max(at(0.95), mean) };
          if (job.quantiles) { out.q = job.quantiles.map(at); out.mode = peak(near, at); } }
        else { const p = shares(paths, labels.length); let all = 0; for (let k = 0; k < p.length; k++) all += (p[k] = p[k] ** g); for (let k = 0; k < p.length; k++) p[k] *= part / all; own.forEach(r => { p[y[r]] += (1 - part) / own.length; });
          const rank = Array.from(p, (v, k) => [labels[k], v, k]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); cls = rank[0][2]; out = { ranked: rank.slice(0, Math.max(1, job.top || 1)).map(x => ({ value: x[0], p: Math.min(1, x[1]) })) }; }
        if (wantC || wantR) paths.forEach(l => { let v = reg ? l[0].mean : (l[0].cnt.get(cls) || 0) / l[0].n; const sd = reg ? Math.sqrt(l[0].sse / l[0].n) || 1 : 1;
          for (let i = 1; i < l.length; i++) { const nd = l[i]; if (nd.side) continue; const v2 = reg ? (nd.n * nd.mean + A * v) / (nd.n + A) : ((nd.cnt.get(cls) || 0) + A * v) / (nd.n + A); colSum[qi][l[i - 1].f.col] += Math.abs(v2 - v) / sd; v = v2; }
          if (wantR) { const leaf = l[l.length - 1]; leaf.rows.forEach(r => rowSum[qi].set(r, (rowSum[qi].get(r) || 0) + 1 / leaf.n)); } }); if (wantR) own.forEach(r => rowSum[qi].set(r, (rowSum[qi].get(r) || 0) + forest.length));
        return out;
      });
    });
    const res = { preds };
    if (wantC) res.columns = colSum.map(s => { const all = s.reduce((a, x) => a + x, 0) || 1; return Array.from(s, (v, i) => [feats[i], v / all]).sort((a, b) => b[1] - a[1]).slice(0, wantC); });
    if (wantR) res.rows = rowSum.map(m => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, wantR).map(x => ctx[x[0]]));
    return res;
  };
})();
