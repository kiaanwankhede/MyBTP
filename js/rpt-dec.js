/* SAP-RPT-Decisions (model sap-rpt-decisions): typed answers about one case, learned from labeled examples, on a foundation-models
   deployment of executable aicore-sap.
   POST <deployment>/systemone   { state, questions: { key: { type: noul | choice | score, instructions, criteria } }, examples: [{ state, answers }] }
   Fields, limits, the shapes of the answers and the count of the tokens follow SAP Help (SAP-RPT-Decisions).
   The stand-in weighs four things for every question: the trees of tab-model.js over the examples (from six examples on), the examples
   that are most like the case, the descriptions in the criteria, and for answers about a mood or an urgency the tone of the text.
   With more examples the examples count more. RPTDEC.decide(body) returns the answer or { e, loc }. */
'use strict';
(function () {
  const DEC = window.RPTDEC = {}; const MODEL = 'sap-rpt-decisions'; const LIM = DEC.LIMITS = { examples: 2048, questions: 10, columns: 100, options: 255 };
  const no = (loc, e, type, code) => ({ e, loc, type: type || 'value_error', code: code || 422 }); const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);

  /* ---------- the request ---------- */
  // the possible answers of a question as [{ key: as it stands in the answer, val: as it stands in an example, text: what it means }]
  const labels = q => (q.type === 'noul' ? [true, false].map(v => ({ key: String(v), val: v, text: String((q.criteria || {})[v] || '') })) : q.type === 'choice' ? Object.entries(q.criteria).map(([k, t]) => ({ key: k, val: k, text: `${k}: ${textOf(t)}` })) : q.criteria.map((t, i) => ({ key: String(i), val: i, text: textOf(t) })));
  const textOf = v => (v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(textOf).join('\n') : typeof v === 'object' ? JSON.stringify(v) : String(v));
  // the known answer of an example as the key of a label; undefined = not one of them
  const known = (q, v) => (q.type === 'noul' ? (/^(true|false)$/.test(String(v)) ? String(v) : undefined) : q.type === 'choice' ? (typeof v === 'string' && Object.prototype.hasOwnProperty.call(q.criteria, v) ? v : undefined) : /^\d+$/.test(String(v)) && +v < q.criteria.length ? String(+v) : undefined);
  // a state as named fields; a text or a list of texts is a single field
  const fields = s => (isObj(s) ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v !== null && typeof v === 'object' ? textOf(v) : v])) : { state: textOf(s) });
  function check(b) {
    if (!isObj(b)) return no([], 'Input should be a JSON object', 'type_error'); for (const k of ['state', 'questions', 'examples']) if (b[k] == null) return no([k], 'Field required', 'missing');
    if (typeof b.state !== 'string' && typeof b.state !== 'object') return no(['state'], 'Input should be a string, an object or a list', 'type_error'); if (!textOf(b.state).trim() || textOf(b.state) === '{}') return no(['state'], 'The state is empty: send the case that the questions are about.');
    if (!isObj(b.questions) || !Object.keys(b.questions).length) return no(['questions'], 'At least one question is required.'); const Q = Object.entries(b.questions); if (Q.length > LIM.questions) return no(['questions'], `Too many questions provided. Maximum is ${LIM.questions}.`);
    for (const [k, q] of Q) {
      const at = x => ['questions', k, ...[].concat(x)]; if (!isObj(q)) return no(at([]), 'Input should be an object with type, instructions and criteria', 'type_error'); if (!['noul', 'choice', 'score'].includes(q.type)) return no(at('type'), q.type == null ? 'Field required' : "Input should be 'noul', 'choice' or 'score'", q.type == null ? 'missing' : 'literal_error');
      if (q.instructions == null || !textOf(q.instructions).trim()) return no(at('instructions'), 'Field required', 'missing');
      if (q.type === 'noul') { if (q.criteria != null && (!isObj(q.criteria) || Object.keys(q.criteria).some(x => !/^(true|false)$/.test(x)))) return no(at('criteria'), 'The criteria of a noul question are { "true": "…", "false": "…" }', 'type_error'); }
      else { const n = q.criteria == null ? -1 : q.type === 'choice' ? (isObj(q.criteria) ? Object.keys(q.criteria).length : -2) : Array.isArray(q.criteria) ? q.criteria.length : -2; if (n === -1) return no(at('criteria'), 'Field required', 'missing'); if (n === -2) return no(at('criteria'), q.type === 'choice' ? 'The criteria of a choice question are an object: { option: description }' : 'The criteria of a score question are a list of level descriptions, the lowest level first', 'type_error');
        if (n < 2 || n > LIM.options) return no(at('criteria'), `A ${q.type} question needs 2 to ${LIM.options} ${q.type === 'choice' ? 'options' : 'levels'}, not ${n}.`); }
    }
    if (!Array.isArray(b.examples)) return no(['examples'], 'Input should be a list of { state, answers }', 'type_error'); const n = b.examples.length; if (n < 2 || n > LIM.examples) return no(['examples'], n < 2 ? 'At least 2 examples are required: the model learns the decision from them.' : `Too many examples provided. Maximum is ${LIM.examples}.`);
    const seen = Object.fromEntries(Q.map(([k]) => [k, new Set()]));
    for (let i = 0; i < n; i++) { const x = b.examples[i]; for (const k of ['state', 'answers']) if (!isObj(x) || x[k] == null) return no(['examples', i, k], 'Field required', 'missing');
      for (const [k, v] of Object.entries(x.answers)) { const q = b.questions[k]; if (!q) return no(['examples', i, 'answers', k], `There is no question "${k}".`, 'value_error', 400); if (v == null) continue; const l = known(q, v); if (l === undefined) return no(['examples', i, 'answers', k], q.type === 'noul' ? 'Input should be true or false' : q.type === 'choice' ? `"${textOf(v)}" is not one of the options: ${Object.keys(q.criteria).join(', ')}` : `Input should be the index of a level, 0 to ${q.criteria.length - 1}`, 'value_error', 400); seen[k].add(l); } }
    for (const [k, q] of Q) { const lost = labels(q).find(l => !seen[k].has(l.key) && (q.type !== 'noul' || (q.criteria && l.key in q.criteria) || !seen[k].size)); if (lost) return no(['questions', k], `No example has the answer ${q.type === 'choice' ? `"${lost.key}"` : lost.key}. The model can only predict answers that it has seen: add an example for every ${q.type === 'choice' ? 'option' : q.type === 'score' ? 'level' : 'outcome'}.`, 'value_error', 400); }
    const names = new Set([b.state, ...b.examples.map(x => x.state)].flatMap(s => Object.keys(fields(s)))); if (names.size + Q.length > LIM.columns) return no(['state'], `Too many columns: ${names.size} state fields and ${Q.length} questions. Together they may be up to ${LIM.columns}.`, 'value_error', 400);
    return null;
  }

  /* ---------- texts ---------- */
  const GOOD = /^(?:good|great|love[ds]?|loving|like[ds]?|happy|glad|pleased|delighted|excellent|perfect(?:ly)?|awesome|amazing|fantastic|wonderful|best|nice(?:ly)?|helpful|friendly|quick(?:ly)?|fast|easy|easily|recommend(?:ed)?|satisfied|positive|polite|appreciat\w*|thanks?|thankful|grateful|works?|worked|reliable|decent|fine|calm|solved|resolved|superb|smooth(?:ly)?|clean|praise|impressed|comfortable|fair)$/;
  const BAD = /^(?:bad|terrible|awful|horrible|worst|worse|poor(?:ly)?|hate[ds]?|angry|anger|annoy\w*|frustrat\w*|furious|upset|unhappy|disappoint\w*|useless|broken?|broke|defect\w*|fail(?:s|ed|ing|ure)?|dies|died|dead|drains?|drained|slow(?:ly)?|late|delay(?:ed)?|lost|missing|wrong|error|errors|crash(?:e[sd])?|expensive|overpriced|overcharged|refund|complain\w*|complaint|hostile|threat\w*|negative|dissatisf\w*|unacceptable|rude|nobody|ignored|damaged|scratched|problem|problems|issue|issues|leak(?:s|ing|ed)?|waste|scam|cancel(?:led)?|dirty|noisy|loud|unusable|stopped|stuck|unsafe|urgent)$/;
  const VERY = /^(?:very|so|too|really|extremely|totally|completely|super|absolutely|highly|three|twice)$/; const NOT = /^(?:not|no|never|nobody|nothing|without|don|doesn|didn|isn|wasn|won|can|cannot|couldn|hardly|neither)$/;
  // the mood of a text from -1 (very negative) to 1 (very positive); "not good" turns a word around, "very" makes it stronger
  const mood = DEC.mood = t => {
    const w = String(t).toLowerCase().replace(/n['’]t\b/g, ' not').match(/[a-zà-ÿ]+|!/g) || []; let s = 0;
    w.forEach((x, i) => { const next = w[i + 1] || ''; const v = GOOD.test(x) ? 1 : BAD.test(x) ? -1 : 0; if (!v) { if (/^(?:repl|respon|answer|help|arriv|work|worth)/.test(x) && NOT.test(w[i - 1] || '')) s -= 1; else if (x === 'too' && !GOOD.test(next) && !BAD.test(next) && i < w.length - 1) s -= 0.9; else if (/^(?:instead|fix|waited|waiting|forever|again|complain)$/.test(x)) s -= 0.45; return; } const near = w.slice(Math.max(0, i - 3), i); const turned = near.some(y => NOT.test(y)) && !(v < 0 && /^nobody$/.test(x)); s += v * (VERY.test(w[i - 1] || '') ? 1.6 : 1) * (turned ? (v > 0 ? -1 : -0.5) : 1); });
    return Math.tanh(s / 1.5);
  };
  const NOW = /\b(?:urgent(?:ly)?|immediate(?:ly)?|asap|now|today|critical|emergency|blocked|blocking|outage|down|stopped|leak\w*|fire|danger\w*|injur\w*|cannot work|can't work|three times|refund me|at once|right away|deadline|severe|high(?:est)?|must)\b/gi; const LATER = /\b(?:can wait|wait|later|whenever|no (?:rush|hurry)|someday|next (?:month|year|release)|low(?:est)?|minor|sometime|not urgent|question|curious|thanks?|suggestion|idea|when (?:will|is)|nice to have)\b/gi;
  const haste = t => { const s = String(t); return Math.tanh(((s.match(NOW) || []).length * 1.2 + (/!/.test(s) ? 0.5 : 0) - (s.match(LATER) || []).length) / 1.5 + (/\bthis week|soon|medium\b/i.test(s) ? 0.1 : 0)); };
  // what a text is about: a case and the description of an option meet here although they use different words
  const ABOUT = [['money', /\b(?:bill\w*|invoic\w*|charged|overcharg\w*|refund\w*|pay|paid|payments?|pric\w*|costs?|expensive|cheap\w*|fees?|money|credit card|my card|subscription|discount|budget|value for)\b|[$€£₹]\s?\d/gi], ['service', /\b(?:support|service|hotline|repl(?:y|ied|ies)|respon\w+|answer\w*|help\w*|team|staff|agents?|call(?:ed|ing)? (?:me |us )?back|nobody|on hold|rude|friendly)\b/gi],
    ['power', /\b(?:batter\w+|runtime|power|drain\w*|charg(?:er|ing)|recharg\w*|plug|lasts?|empty)\b/gi], ['delivery', /\b(?:deliver\w*|ship\w*|parcels?|packages?|courier|carrier|arriv\w*|transit|tracking|pallets?|truck)\b/gi], ['quality', /\b(?:broke\w*|defect\w*|damag\w*|scratch\w*|crack\w*|quality|material|faulty|torn|dent\w*|rust\w*)\b/gi],
    ['access', /\b(?:passwords?|log ?ins?|logged|sign[- ]?in|locked|access|user ?name|authori[sz]\w+|permissions?|roles?|account)\b/gi], ['software', /\b(?:apps?|software|updates?|crash\w*|bugs?|version|install\w*|browser|freez\w*|program|website)\b/gi], ['device', /\b(?:laptops?|monitors?|printers?|keyboards?|screens?|mouse|docking|hardware|phones?|headsets?)\b/gi], ['network', /\b(?:wi-?fi|network|vpn|internet|offline|connection|router)\b/gi],
    ['people', /\b(?:leave|vacation|holidays?|sick\w*|salary|payslips?|payroll|parental|overtime|colleagues?|hiring)\b/gi], ['goods', /\b(?:orders?|purchas\w*|supplier|vendor|stock|quantit\w+|warehouse|goods|items?)\b/gi], ['danger', /\b(?:fire|smoke|burn\w*|injur\w*|danger\w*|unsafe|leak\w*|explo\w+|electric shock)\b/gi], ['law', /\b(?:contracts?|lawyers?|legal|lawsuit|privacy|gdpr|terms|complian\w+)\b/gi]];
  // the words of a text in their order; a subject (#money) stands where its first word stands
  const tokens = t => { const s = String(t); const words = typeof EMB !== 'undefined' ? EMB.tokens(s) : s.toLowerCase().match(/[a-z0-9äöüß]+/g) || []; const about = ABOUT.map(([k, re]) => [k, s.search(re), (s.match(re) || []).length]).filter(x => x[2]).sort((a, b) => a[1] - b[1]); about.forEach(([k, at]) => words.splice(Math.min(words.length, Math.round(words.length * at / (s.length || 1))), 0, '#' + k)); return words; };
  // how much two texts have in common: the shared words, rare words count more, the first words and the first subject of the case more than the last ones
  function common(a, b, rare) { if (!a.length || !b.length) return 0; const B = new Set(b); let s = 0; let k = 0; const seen = new Set(); a.forEach((w, i) => { if (seen.has(w)) return; seen.add(w); const late = w[0] === '#' ? 0.9 * k++ : 0.1 * i; if (B.has(w)) s += rare(w) / (1 + late); }); let x = 0, y = 0; seen.forEach(w => { x += rare(w); }); B.forEach(w => { y += rare(w); }); return s / Math.sqrt(x * y || 1); }

  /* ---------- one question ---------- */
  const soft = (l, k) => { const m = Math.max(...l); const e = l.map(x => Math.exp((x - m) * k)); const s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
  function answer(q, cols, rows, own, seed) {
    // cols: [{ name, kind: text | number | value, v: values of the examples and, at the end, of the case }]; rows: the examples with an answer
    const L = labels(q).filter(l => q.type !== 'noul' || rows.some(r => r.a === l.key)); const at = rows.map(r => L.findIndex(l => l.key === r.a)); const n = rows.length; const query = own; const parts = [];
    if (L.length === 1) return L.map(l => [l, 1]);
    const share = L.map((_, k) => at.filter(x => x === k).length / n);
    // 1. the trees over the table of the examples
    if (n >= 6 && window.TABM) {
      const table = {}; const types = {}; cols.forEach((c, i) => { const all = rows.map(r => c.v[r.i]).concat([c.v[query]]); if (c.kind === 'text') { table['w' + i] = all; types['w' + i] = 'string'; table['m' + i] = all.map(mood); types['m' + i] = 'numeric'; table['u' + i] = all.map(haste); types['u' + i] = 'numeric'; } else { table['c' + i] = all; if (c.kind === 'value') types['c' + i] = 'string'; } }); table.y = rows.map(r => r.a).concat([null]);
      const t = TABM.run({ table, ctx: rows.map((_, i) => i), query: [n], feats: Object.keys(table).filter(k => k !== 'y'), types, targets: [{ name: 'y', task: 'classification' }], seed, trees: 64, top: L.length }).preds[0][0].ranked; parts.push([1.3 * n / (n + 12), L.map(l => (t.find(x => x.value === l.key) || { p: 0 }).p)]);
    }
    /* does the answer depend on the mood? The criteria say it (calm, angry), or a yes/no question asks for it (is it negative?) */
    const wish = q.type === 'noul' && !q.criteria ? mood(textOf(q.instructions).replace(/\b(?:issue|problem|error)s?\b/gi, '')) : 0; const sides = Math.abs(wish) > 0.4 ? L.map(l => ((l.key === 'true') === (wish > 0) ? 0.93 : -0.93)) : L.map(l => mood(l.text)); const moody = Math.max(...sides) - Math.min(...sides) >= 0.7;
    // 2. the examples that are most like the case
    const text = cols.filter(c => c.kind === 'text'); const df = new Map(); const tok = text.map(c => c.v.map(v => tokens(textOf(v)))); tok.forEach(l => l.forEach(w => new Set(w).forEach(x => df.set(x, (df.get(x) || 0) + 1)))); const N = cols.length ? cols[0].v.length : 1; const rare = w => (w[0] === '#' ? 2.2 : 1) * Math.log(1 + N / (df.get(w) || 0.5));
    const like = rows.map(r => { let s = 0, all = 0; cols.forEach(c => { const a = c.v[query], b = c.v[r.i]; if (a == null || a === '') return; all++; if (c.kind === 'text') { const k = text.indexOf(c); const w = moody ? 0.5 : 1; s += w * common(tok[k][query], tok[k][r.i], rare) + (1 - w) * (1 - Math.abs(mood(textOf(a)) - mood(textOf(b))) / 2); } else if (c.kind === 'number') s += b == null ? 0 : Math.exp(-Math.abs(a - b) / (c.wide || 1)); else s += String(a) === String(b) ? 1 : 0; }); return all ? s / all : 0; });
    const vote = new Array(L.length).fill(0); like.forEach((s, i) => { vote[at[i]] += Math.exp((moody ? 7 : 5) * s) / Math.sqrt(share[at[i]]); }); const sum = vote.reduce((a, b) => a + b, 0); parts.push([0.9, vote.map(v => v / sum)]);
    // 3. the words of the criteria, or of a yes/no question itself
    const mine = text.flatMap(c => tok[text.indexOf(c)][query]); const said = L.map(l => tokens(l.text)); const few = 14 / (n + 14);
    if (mine.length && said.some(x => x.length)) parts.push([1.1 * few, soft(said.map(x => common(mine, x, rare)), 6)]);
    else if (mine.length && q.type === 'noul') { const ask = tokens(textOf(q.instructions)); const c = common(mine, ask, rare); const same = ask.some(w => w[0] === '#') ? (ask.some(w => w[0] === '#' && mine.includes(w)) ? 0.25 : -0.15) : 0; if (!moody) parts.push([(same ? 1.2 : 0.7) * few, L.map(l => { const p = 1 / (1 + Math.exp(-(c + same - 0.12) * 9)); return l.key === 'true' ? p : 1 - p; })]); }
    // 4. the tone, when the answers differ in mood or in urgency
    const whole = text.map(c => textOf(c.v[query])).join(' '); const tone = (f, m, wide) => { if (Math.max(...m) - Math.min(...m) < 0.7) return; const s = f(whole); parts.push([1.6 * 20 / (n + 20), soft(m.map(x => -((s - x) ** 2) / (2 * wide * wide)), 1)]); };
    if (whole) { if (moody) tone(mood, sides, wish ? 0.55 : 0.42); if (q.type === 'score' || /urgen|priorit|soon|attention/i.test(textOf(q.instructions))) tone(haste, L.map(l => haste(l.text)), 0.45); }
    const log = L.map((_, k) => parts.reduce((s, [w, p]) => s + w * Math.log(p[k] + 0.012), 0)); return soft(log, 0.64 + 0.36 * n / (n + 20)).map((p, k) => [L[k], p]);
  }
  // two digits that add up to 1
  const digits = l => { const r = l.map(p => Math.round(p * 100)); const d = 100 - r.reduce((a, b) => a + b, 0); r[r.indexOf(Math.max(...r))] += d; return r.map(x => x / 100); };
  const two = x => Math.round(x * 100) / 100;
  /* how decisive a distribution is: 0 = flat, 1 = one answer. Of options: the largest share above the flat one. Of levels: how close together the
     shares lie, measured at every border between two levels */
  const decisive = (p, ordered) => { const k = p.length; if (!ordered) return two((Math.max(...p) - 1 / k) / (1 - 1 / k)); let f = 0, s = 0, u = 0; for (let i = 0; i < k - 1; i++) { f += p[i]; s += f * (1 - f); const g = (i + 1) / k; u += g * (1 - g); } return two(Math.max(0, 1 - s / u)); };

  DEC.decide = b => {
    const bad = check(b); if (bad) return bad; const Q = Object.entries(b.questions); const ex = b.examples.map(x => fields(x.state)); const own = fields(b.state); const all = [...ex, own]; const names = [...new Set(all.flatMap(Object.keys))]; const n = ex.length;
    const cols = names.map(name => { const v = all.map(f => (f[name] === undefined ? null : f[name])); const k = v.filter(x => x != null && x !== ''); const num = k.length && k.every(x => typeof x === 'number'); const s = k.map(String); const words = s.reduce((a, x) => a + x.split(/\s+/).length, 0) / (s.length || 1); const m = num ? k.reduce((a, x) => a + x, 0) / k.length : 0;
      return { name, v, kind: num ? 'number' : words >= 3 || names.length === 1 ? 'text' : 'value', wide: num ? Math.sqrt(k.reduce((a, x) => a + (x - m) ** 2, 0) / k.length) || 1 : 0 }; });
    const answers = {}; Q.forEach(([key, q], i) => {
      const rows = b.examples.map((x, j) => ({ i: j, a: x.answers[key] == null ? undefined : known(q, x.answers[key]) })).filter(r => r.a !== undefined); const res = answer(q, cols, rows, n, 11 + i * 101 + n); const p = Object.fromEntries(res.map(([l, x]) => [l.key, x]));
      if (q.type === 'noul') { answers[key] = { type: 'noul', noul: two(p.true === undefined ? 0 : p.true) }; return; }
      const d = digits(res.map(x => x[1])); const probabilities = Object.fromEntries(res.map(([l], j) => [l.key, d[j]])); const top = d.indexOf(Math.max(...d));
      answers[key] = q.type === 'choice' ? { type: 'choice', choice: res[top][0].key, probabilities, confidence: decisive(d) } : { type: 'score', score: two(d.reduce((s, x, j) => s + x * j, 0)), legend: Object.fromEntries(res.map(([l]) => [l.key, l.text])), probabilities, confidence: decisive(d, true) };
    });
    const cells = f => Object.values(f).filter(v => v != null && v !== '').length; // every value of the table that is known counts as a token
    return { model: MODEL, answers, usage: { input_tokens: ex.reduce((s, f, i) => s + cells(f) + Object.values(b.examples[i].answers).filter(v => v != null).length, cells(own)), output_tokens: Q.length }, metadata: { num_columns: names.length + Q.length, num_rows: n + 1, num_predictions: Q.length, num_query_rows: 1 } };
  };

  // the route on the deployment URL
  DEC.route = (d, c, method, sub, body) => {
    if (sub !== '/systemone') return [404, { error: { code: '404', message: `No route ${sub} on ${MODEL}: use /systemone with a state, questions and examples` } }]; if (method !== 'POST') return [405, { error: { code: '405', message: 'Method not allowed: use POST' } }];
    const r = DEC.decide(body); if (r.e) return RPT.bad(r.loc, r.e, r.type, r.code);
    if (window.PR) PR.emit('rpt-decision', { model: MODEL, examples: body.examples.length, questions: Object.entries(body.questions).map(([k, q]) => `${k}:${q.type}`), fields: r.metadata.num_columns - r.metadata.num_predictions, answers: Object.fromEntries(Object.entries(r.answers).map(([k, a]) => [k, a.type === 'noul' ? a.noul : a.type === 'choice' ? a.choice : a.score])), via: (window.AIC && AIC._via) || 'api' });
    return [200, r];
  };
})();
