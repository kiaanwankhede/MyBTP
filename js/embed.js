/* Practice embeddings shared by MyBTP screens (SAP HANA Cloud vector engine, grounding, RAG).
   Real embedding models are neural networks. This one is a deterministic stand-in: every word (after lower-casing,
   a light stemming and a small synonym table) adds weight to a few fixed positions of the vector, so texts that share
   words or synonyms get a high cosine similarity and unrelated texts a low one. Same text + model always gives the
   same vector, so nothing has to be stored. Dimensions follow the real models (SAP_NEB/SAP_GXY 768, ada-002 1536,
   text-embedding-3-large 3072, ...). */
'use strict';
const EMB = (() => {
  const STOP = new Set('a an and are as at be by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these this to us was we what when where which who why will with you your'.split(' '));
  // synonym groups: each word maps to the first word of its group (its "concept")
  const GROUPS = ['path route way', 'shortest fastest minimal minimum', 'vertex vertices node', 'edge relationship connection link', 'graph network', 'algorithm method procedure',
    'leave vacation holiday absence pto', 'invoice bill', 'price cost fee charge', 'employee staff worker', 'customer client buyer', 'order purchase', 'error failure fault problem issue',
    'create make add build', 'delete remove drop', 'search find lookup query retrieve retrieval', 'vector embedding', 'similar similarity close nearest neighbor', 'table relation',
    'start begin boot launch switch turn', 'laptop notebook computer pc', 'screen display monitor', 'black dark blank', 'car vehicle automobile', 'policy rule', 'claim reimbursement', 'insurance coverage', 'hospital clinic', 'doctor physician', 'travel trip journey', 'money cash fund'];
  const SYN = {}; GROUPS.forEach(g => { const w = g.split(' '); w.forEach(x => { SYN[x] = w[0]; }); });
  const stem = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '') : w;
  const tokens = text => String(text || '').toLowerCase().replace(/\bbattery charge\b/g, 'battery charging').replace(/[^a-z0-9äöüß]+/g, ' ').split(' ').filter(w => w && !STOP.has(w)).map(w => SYN[w] || SYN[stem(w)] || stem(w));
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const DIMS = { 'SAP_NEB': 768, 'SAP_GXY': 768, 'text-embedding-ada-002': 1536, 'text-embedding-3-small': 1536, 'text-embedding-3-large': 3072, 'amazon--titan-embed-text': 1024, 'nvidia--llama-3.2-nv-embedqa-1b': 2048, 'gemini-embedding': 768 };
  const base = m => String(m || '').replace(/"/g, '').replace(/\.(\d[\w.-]*)$/, '').replace(/@.*$/, '');
  const dim = m => { const b = base(m); for (const [k, v] of Object.entries(DIMS)) if (b.startsWith(k)) return v; return 1024; };
  const cache = new Map();
  function embed(text, model, type) {
    const key = model + '|' + text; if (cache.has(key)) return cache.get(key);
    const n = dim(model); const v = new Float32Array(n); const toks = tokens(text);
    toks.forEach((t, i) => {
      const w = Math.min(3, .6 + t.length / 4); const r = rng(hash(t));
      for (let k = 0; k < 8; k++) { const ix = Math.floor(r() * n); v[ix] += (r() < .5 ? -1 : 1) * w * (.5 + r() / 2); }
      if (i) { const r2 = rng(hash(toks[i - 1] + '_' + t)); for (let k = 0; k < 3; k++) { const ix = Math.floor(r2() * n); v[ix] += (r2() < .5 ? -1 : 1) * .6; } }
    });
    const rm = rng(hash(base(model))); for (let i = 0; i < n; i++) v[i] += (rm() - .5) * .04;
    let s = 0; for (let i = 0; i < n; i++) s += v[i] * v[i]; s = Math.sqrt(s) || 1; for (let i = 0; i < n; i++) v[i] = Math.fround(v[i] / s);
    const out = Array.from(v); if (cache.size > 3000) cache.clear(); cache.set(key, out); return out;
  }
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const norm = a => Math.sqrt(dot(a, a));
  const cosine = (a, b) => { const na = norm(a), nb = norm(b); return na && nb ? dot(a, b) / (na * nb) : null; };
  const l2 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
  // a cross-encoder reads query and text together: word overlap (with synonyms) scored more sharply than the vectors
  function cross(text, query) { const q = new Set(tokens(query)); if (!q.size) return 0; const t = tokens(text); const hit = [...q].filter(x => t.includes(x)).length; return +(1 / (1 + Math.exp(-(hit / q.size * 8 - 3)))).toFixed(6); }
  return { embed, dim, tokens, cosine, l2, norm, dot, cross, base };
})();
