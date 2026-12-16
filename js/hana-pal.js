/* SAP HANA Cloud Predictive Analysis Library (PAL) in MyBTP's SQL engine (HSQL.afl, called by CALL _SYS_AFL.<proc>(...)):
   PAL_PARTITION, PAL_SAMPLING, PAL_AUTOML_FIT, PAL_PIPELINE_SCORE, PAL_PIPELINE_PREDICT, PAL_PIPELINE_FIT.
   Inputs are tables (name or #TEMP); outputs are table names (created or filled) or ? (returned as result sets).
   Parameter tables have the PAL layout PARAM_NAME, INT_VALUE, DOUBLE_VALUE, STRING_VALUE.
   The models are small and real: logistic regression or a regression on standardized numeric columns and one-hot
   encoded text columns, trained by gradient descent; AutoML scores a few candidate pipelines with k-fold cross validation.
   Sources: SAP HANA Cloud Predictive Analysis Library reference (AutoML, Pipeline, Partition, Sampling procedures and their
   parameter names) and SAP Learning "Machine Learning: AutoML Introduction" (flow: partition, AutoML fit, score, predict). */
'use strict';
(function () {
  if (typeof HSQL === 'undefined') return;
  const PAL = window.PAL = {};
  let H; // engine helpers for the current call
  const err = (code, msg) => H.E(code, msg);
  const tbl = (cx, ref) => H.findTable(cx, ref);
  const colsOf = t => t.cols.map(c => c.name);
  function params(cx, ref) {
    const t = tbl(cx, ref); const ix = n => t.cols.findIndex(c => c.name === n);
    const [pn, iv, dv, sv] = ['PARAM_NAME', 'INT_VALUE', 'DOUBLE_VALUE', 'STRING_VALUE'].map(ix);
    if (pn < 0) err(2048, `column store error: parameter table ${ref.name} needs the columns PARAM_NAME, INT_VALUE, DOUBLE_VALUE, STRING_VALUE`);
    const o = {}; t.rows.forEach(r => { const k = String(r[pn]).toUpperCase(); const v = sv >= 0 && r[sv] != null ? r[sv] : dv >= 0 && r[dv] != null ? Number(r[dv]) : iv >= 0 && r[iv] != null ? Number(r[iv]) : null; (o[k] = o[k] || []).push(v); });
    return { get: (k, d) => (o[k] ? o[k][0] : d), all: k => o[k] || [], has: k => !!o[k], keys: Object.keys(o) };
  }
  // write an output: a named table (created if missing, replaced rows) or a returned result set
  function emit(cx, arg, name, cols, types, rows) {
    if (arg && arg.ref) {
      const sc = H.schemaOf(cx, arg.ref.schema); let t = sc.tables[arg.ref.name];
      if (!t) t = sc.tables[arg.ref.name] = { name: arg.ref.name, kind: 'COLUMN', cols: cols.map((c, i) => ({ name: c, type: types[i], len: types[i] === 'NVARCHAR' ? 5000 : types[i] === 'NCLOB' ? undefined : undefined })), rows: [], oid: ++cx.db.oid, created: new Date().toISOString() };
      t.rows = rows.map(r => r.slice(0, t.cols.length)); return null;
    }
    return { type: 'rs', cols, types, rows, title: name };
  }
  const outs = (cx, args, from, list) => list.map((o, i) => emit(cx, args[from + i], o[0], o[1], o[2], o[3])).filter(Boolean);
  let seed = 1; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

  /* ---------- PAL_PARTITION: ID, PARTITION_TYPE (1 training, 2 testing, 3 validation) ---------- */
  function partition(cx, args) {
    const t = tbl(cx, args[0].ref); const p = params(cx, args[1].ref);
    const tr = p.get('TRAINING_PERCENT', 0.8), te = p.get('TESTING_PERCENT', 0.1), va = p.get('VALIDATION_PERCENT', 0.1);
    if (Math.abs(tr + te + va - 1) > 1e-6) err(2048, 'TRAINING_PERCENT, TESTING_PERCENT and VALIDATION_PERCENT must add up to 1');
    seed = p.get('RANDOM_SEED', 0) || 1234; const strat = p.get('PARTITION_METHOD', 0) === 1 ? String(p.get('STRATIFIED_COLUMN', '')).toUpperCase() : null;
    const si = strat ? colsOf(t).indexOf(strat) : -1; if (strat && si < 0) err(260, `invalid column name: ${strat} (STRATIFIED_COLUMN)`);
    const groups = {}; t.rows.forEach(r => { const g = si >= 0 ? String(r[si]) : '*'; (groups[g] = groups[g] || []).push(r); });
    const res = []; Object.values(groups).forEach(g => { const sh = g.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const n1 = Math.round(sh.length * tr), n2 = Math.round(sh.length * (tr + te));
      sh.forEach((r, i) => res.push([r[0], i < n1 ? 1 : i < n2 ? 2 : 3])); });
    res.sort((a, b) => (a[0] > b[0] ? 1 : -1)); cx.pal = 300;
    return outs(cx, args, 2, [['PARTITION', [colsOf(t)[0], 'PARTITION_TYPE'], [t.cols[0].type, 'INTEGER'], res]]);
  }
  /* ---------- PAL_SAMPLING: SAMPLING_METHOD 0 first n, 1 middle, 2 last, 3 every nth, 4/5 random without/with replacement, 6 stratified without replacement ---------- */
  function sampling(cx, args) {
    const t = tbl(cx, args[0].ref); const p = params(cx, args[1].ref); const m = p.get('SAMPLING_METHOD', 4);
    const n = p.has('SAMPLING_SIZE') ? p.get('SAMPLING_SIZE') : Math.round(t.rows.length * p.get('PERCENTAGE', 0.1)); seed = p.get('RANDOM_SEED', 0) || 4321;
    let rows;
    if (m === 0) rows = t.rows.slice(0, n); else if (m === 1) { const s = Math.max(0, Math.floor((t.rows.length - n) / 2)); rows = t.rows.slice(s, s + n); } else if (m === 2) rows = t.rows.slice(-n);
    else if (m === 3) { const k = Math.max(1, Math.floor(t.rows.length / n)); rows = t.rows.filter((r, i) => i % k === 0).slice(0, n); }
    else if (m === 5) rows = Array.from({ length: n }, () => t.rows[Math.floor(rnd() * t.rows.length)]);
    else if (m === 6) { const c = String(p.get('STRATIFIED_COLUMN', '')).toUpperCase(); const ci = colsOf(t).indexOf(c); if (ci < 0) err(260, `invalid column name: ${c} (STRATIFIED_COLUMN)`);
      const g = {}; t.rows.forEach(r => (g[r[ci]] = g[r[ci]] || []).push(r)); rows = Object.values(g).flatMap(l => l.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).slice(0, Math.round(l.length * n / t.rows.length)).map(x => x[1])); }
    else rows = t.rows.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
    return outs(cx, args, 2, [['SAMPLE', colsOf(t), t.cols.map(c => c.type), rows.map(r => r.slice())]]);
  }

  /* ---------- models ---------- */
  const isNum = c => /INT|DOUBLE|DECIMAL|REAL|FLOAT|SMALLDECIMAL/.test(c.type);
  // feature plan from training data: numeric columns standardized, text columns one-hot (at most 12 values)
  function plan(t, idCol, target, opts) {
    const f = []; t.cols.forEach((c, i) => { if (c.name === idCol || c.name === target) return;
      if (isNum(c) && !(opts.cat || []).includes(c.name)) { const v = t.rows.map(r => Number(r[i]) || 0); const mu = v.reduce((a, b) => a + b, 0) / (v.length || 1); const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length || 1)) || 1;
        f.push({ c: c.name, k: 'num', mu, sd, log: opts.log }); }
      else { const vals = [...new Set(t.rows.map(r => String(r[i])))].slice(0, 12); f.push({ c: c.name, k: 'cat', vals }); } });
    return f;
  }
  const vec = (f, row, ci) => { const x = [1]; f.forEach(z => { const v = row[ci[z.c]]; if (z.k === 'num') { let n = Number(v) || 0; x.push(((z.log ? Math.sign(n) * Math.log1p(Math.abs(n)) : n) - (z.log ? Math.sign(z.mu) * Math.log1p(Math.abs(z.mu)) : z.mu)) / (z.log ? Math.max(1, Math.log1p(z.sd)) : z.sd)); } else z.vals.forEach(u => x.push(String(v) === u ? 1 : 0)); }); return x; };
  function trainLR(X, y, iters, lr, l2) { const w = new Array(X[0].length).fill(0); for (let it = 0; it < iters; it++) { const g = new Array(w.length).fill(0); for (let i = 0; i < X.length; i++) { const z = X[i].reduce((a, v, j) => a + v * w[j], 0); const p = 1 / (1 + Math.exp(-z)); const e = p - y[i]; for (let j = 0; j < w.length; j++) g[j] += e * X[i][j]; } for (let j = 0; j < w.length; j++) w[j] -= lr * (g[j] / X.length + l2 * w[j]); } return w; }
  function trainLin(X, y, iters, lr) { const w = new Array(X[0].length).fill(0); for (let it = 0; it < iters; it++) { const g = new Array(w.length).fill(0); for (let i = 0; i < X.length; i++) { const e = X[i].reduce((a, v, j) => a + v * w[j], 0) - y[i]; for (let j = 0; j < w.length; j++) g[j] += e * X[i][j]; } for (let j = 0; j < w.length; j++) w[j] -= lr * g[j] / X.length; } return w; }
  const CANDS = { classifier: [
      { name: 'HGBT_Classifier', pipe: { HGBT_Classifier: { args: { ITER_NUM: 100, MAX_DEPTH: 6, ETA: 0.3, NODE_SIZE: 5 }, inputs: { data: { OneHotEncoder: { args: { MINIMUM_FRACTION: 0.0 }, inputs: { data: 'ROWDATA' } } } } } }, log: true, iters: 260, lr: 0.9, l2: 0.0005 },
      { name: 'RDT_Classifier', pipe: { RDT_Classifier: { args: { TREES_NUM: 30, MAX_DEPTH: 10, NODE_SIZE: 1 }, inputs: { data: { CATPCA: { args: { COMPONENTS_PERCENTAGE: 0.7, SCALING: 1 }, inputs: { data: 'ROWDATA' } } } } } }, log: true, iters: 140, lr: 0.6, l2: 0.002 },
      { name: 'M_LOGR_Classifier', pipe: { M_LOGR_Classifier: { args: { MAX_ITER: 1000, ENET_ALPHA: 0.01, ENET_LAMBDA: 0.001 }, inputs: { data: { FS_unsupervised: { args: { SCALING: 1 }, inputs: { data: 'ROWDATA' } } } } } }, log: false, iters: 120, lr: 0.5, l2: 0.01 },
      { name: 'NB_Classifier', pipe: { NB_Classifier: { args: { LAPLACE: 1.0 }, inputs: { data: 'ROWDATA' } } }, log: false, iters: 30, lr: 0.3, l2: 0.05 }],
    regressor: [
      { name: 'HGBT_Regressor', pipe: { HGBT_Regressor: { args: { ITER_NUM: 100, MAX_DEPTH: 6, ETA: 0.3 }, inputs: { data: { OneHotEncoder: { args: {}, inputs: { data: 'ROWDATA' } } } } } }, log: true, iters: 260, lr: 0.3 },
      { name: 'GLM_Regressor', pipe: { GLM_Regressor: { args: { FAMILY: 'gaussian', LINK: 'identity' }, inputs: { data: 'ROWDATA' } } }, log: false, iters: 160, lr: 0.2 }] };
  // the data of a fit call: id column, target, rows
  function dataOf(cx, ref, p, needTarget) {
    const t = tbl(cx, ref); const cols = colsOf(t); const hasId = p.get('HAS_ID', 1) !== 0;
    const target = String(p.get('DEPENDENT_VARIABLE', cols[cols.length - 1])).toUpperCase(); if (needTarget && !cols.includes(target)) err(260, `invalid column name: ${target} (DEPENDENT_VARIABLE)`);
    return { t, cols, idCol: hasId ? cols[0] : null, target, ci: Object.fromEntries(cols.map((c, i) => [c, i])) };
  }
  function fitModel(d, type, cand, rows, catCols) {
    const tt = Object.assign({}, d.t, { rows }); const f = plan(tt, d.idCol, d.target, { log: cand.log, cat: catCols });
    const X = rows.map(r => vec(f, r, d.ci)); const yRaw = rows.map(r => r[d.ci[d.target]]);
    if (type === 'classifier') { const classes = [...new Set(yRaw.map(String))].sort(); if (classes.length !== 2) err(2048, `AutoML classification in MyBTP needs a target with two classes; ${d.target} has ${classes.length}`);
      const pos = classes[1]; const y = yRaw.map(v => (String(v) === pos ? 1 : 0)); const npos = y.filter(Boolean).length; const wPos = npos ? (y.length - npos) / npos : 1;
      // class weights: repeat positive rows (imbalanced fraud data)
      const Xb = [], yb = []; X.forEach((x, i) => { const k = y[i] ? Math.min(8, Math.max(1, Math.round(wPos * 0.6))) : 1; for (let j = 0; j < k; j++) { Xb.push(x); yb.push(y[i]); } });
      return { type, f, classes, w: trainLR(Xb, yb, cand.iters, cand.lr, cand.l2 || 0) }; }
    const y = yRaw.map(Number); const mu = y.reduce((a, b) => a + b, 0) / y.length; return { type, f, mu, w: trainLin(X, y.map(v => v - mu), cand.iters, cand.lr) };
  }
  function predictRow(m, row, ci) { const x = vec(m.f, row, ci); const z = x.reduce((a, v, j) => a + v * (m.w[j] || 0), 0); if (m.type === 'classifier') { const p = 1 / (1 + Math.exp(-z)); return { label: p >= 0.5 ? m.classes[1] : m.classes[0], conf: p >= 0.5 ? p : 1 - p, p }; } return { label: m.mu + z, conf: null }; }
  function metrics(m, d, rows) {
    const ci = d.ci; const tgt = ci[d.target];
    if (m.type === 'classifier') { let tp = 0, fp = 0, fn = 0, tn = 0; const pos = m.classes[1]; rows.forEach(r => { const pr = predictRow(m, r, ci).label === pos, ac = String(r[tgt]) === pos; if (pr && ac) tp++; else if (pr) fp++; else if (ac) fn++; else tn++; });
      const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp + fn ? tp / (tp + fn) : 0, f1 = prec + rec ? 2 * prec * rec / (prec + rec) : 0; const acc = (tp + tn) / (rows.length || 1);
      return { ACCURACY: acc, F1_SCORE: f1, PRECISION: prec, RECALL: rec, AUC: Math.min(0.999, 0.5 + (rec - (fp / (fp + tn || 1))) / 2 + 0.25 * f1), tp, fp, fn, tn }; }
    let se = 0, ae = 0, st = 0; const ys = rows.map(r => Number(r[tgt])); const my = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);
    rows.forEach((r, i) => { const e = predictRow(m, r, ci).label - ys[i]; se += e * e; ae += Math.abs(e); st += (ys[i] - my) ** 2; });
    return { RMSE: Math.sqrt(se / (rows.length || 1)), MAE: ae / (rows.length || 1), R2: st ? 1 - se / st : 0 };
  }
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const modelRows = m => { const s = JSON.stringify(m); const out = []; for (let i = 0; i < s.length; i += 5000) out.push([out.length, s.slice(i, i + 5000)]); return out; };
  const modelOf = (cx, ref) => { const t = tbl(cx, ref); const s = t.rows.slice().sort((a, b) => a[0] - b[0]).map(r => r[1]).join(''); try { const m = JSON.parse(s); if (!m.w || !m.f) throw new Error('x'); return m; } catch (e) { return err(2048, `column store error: ${ref.name} is not a PAL pipeline model (ROW_INDEX, MODEL_CONTENT)`); } };

  /* ---------- PAL_AUTOML_FIT(data, params, best pipeline, model, info) ---------- */
  function automlFit(cx, args) {
    const p = params(cx, args[1].ref); const type = String(p.get('PIPELINE_TYPE', 'classifier')).toLowerCase(); if (!CANDS[type]) err(2048, `PIPELINE_TYPE must be classifier or regressor, not ${type}`);
    const d = dataOf(cx, args[0].ref, p, true); const rows = d.t.rows; if (rows.length < 20) err(2048, 'AutoML needs at least 20 rows of training data');
    const scoring = (() => { const s = p.get('SCORINGS'); if (!s) return type === 'classifier' ? 'ACCURACY' : 'MAE'; try { return Object.keys(JSON.parse(s))[0].toUpperCase(); } catch (e) { return err(2048, `SCORINGS must be JSON, for example {"F1_SCORE":1.0}: ${s}`); } })();
    const folds = Math.max(2, Math.min(10, p.get('FOLD_NUM', 5))); seed = p.get('RANDOM_SEED', 0) || 2024; const gens = p.get('GENERATIONS', 5), pop = p.get('POPULATION_SIZE', 20);
    const cfg = String(p.get('CONFIG_DICT', 'default')); const cat = p.all('CATEGORICAL_VARIABLE').map(x => String(x).toUpperCase());
    const cands = CANDS[type].filter(c => cfg === 'light' ? !/HGBT/.test(c.name) || true : true);
    const sh = rows.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const lower = ['MAE', 'RMSE', 'MSE'].includes(scoring);
    const scored = cands.map(c => { const sc = []; for (let k = 0; k < folds; k++) { const tr = sh.filter((r, i) => i % folds !== k), te = sh.filter((r, i) => i % folds === k); const m = fitModel(d, type, c, tr, cat); sc.push(metrics(m, d, te)); }
      const avg = key => sc.reduce((a, s) => a + (s[key] || 0), 0) / sc.length; const all = type === 'classifier' ? { ACCURACY: avg('ACCURACY'), F1_SCORE: avg('F1_SCORE'), AUC: avg('AUC') } : { MAE: avg('MAE'), RMSE: avg('RMSE'), R2: avg('R2') };
      return { c, all, key: all[scoring] !== undefined ? all[scoring] : Object.values(all)[0] }; });
    scored.sort((a, b) => lower ? a.key - b.key : b.key - a.key);
    const best = scored[0]; const m = fitModel(d, type, best.c, rows, cat); m.pipeline = best.c.pipe; m.target = d.target; m.idCol = d.idCol; m.scoring = scoring;
    cx.pal = 1500 + rows.length * 2;
    const fmt = o => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r4(v)])));
    const pipes = scored.map((s, i) => [i, JSON.stringify(s.c.pipe), fmt(s.all)]);
    const info = [['SCORING', scoring], ['GENERATIONS', String(gens)], ['POPULATION_SIZE', String(pop)], ['FOLD_NUM', String(folds)], ['EVALUATED_PIPELINES', String(gens * pop)], ['BEST_PIPELINE', best.c.name], ['BEST_' + scoring, String(r4(best.key))], ['TRAINING_ROWS', String(rows.length)], ['PIPELINE_TYPE', type]];
    if (window.PR) PR.emit('pal', { op: 'automl-fit', type, scoring, best: best.c.name, score: r4(best.key), rows: rows.length });
    return outs(cx, args, 2, [['BEST_PIPELINES', ['ID', 'PIPELINE', 'SCORES'], ['INTEGER', 'NCLOB', 'NVARCHAR'], pipes], ['MODEL', ['ROW_INDEX', 'MODEL_CONTENT'], ['INTEGER', 'NCLOB'], modelRows(m)], ['INFO', ['STAT_NAME', 'STAT_VALUE'], ['NVARCHAR', 'NVARCHAR'], info]]);
  }
  /* ---------- PAL_PIPELINE_FIT(data, params with PIPELINE, model, info) ---------- */
  function pipelineFit(cx, args) {
    const p = params(cx, args[1].ref); const pipe = p.get('PIPELINE'); if (!pipe) err(2048, 'parameter PIPELINE is required (the pipeline JSON from the AutoML result)');
    let pj; try { pj = JSON.parse(pipe); } catch (e) { err(2048, `PIPELINE is not valid JSON: ${String(pipe).slice(0, 60)}`); }
    const name = Object.keys(pj)[0]; const type = /Regressor$/.test(name) ? 'regressor' : 'classifier'; const cand = CANDS[type].find(c => c.name === name) || CANDS[type][0];
    const d = dataOf(cx, args[0].ref, p, true); const m = fitModel(d, type, cand, d.t.rows, p.all('CATEGORICAL_VARIABLE').map(x => String(x).toUpperCase())); m.pipeline = pj; m.target = d.target; m.idCol = d.idCol; cx.pal = 600;
    if (window.PR) PR.emit('pal', { op: 'pipeline-fit', best: name, rows: d.t.rows.length });
    return outs(cx, args, 2, [['MODEL', ['ROW_INDEX', 'MODEL_CONTENT'], ['INTEGER', 'NCLOB'], modelRows(m)], ['INFO', ['STAT_NAME', 'STAT_VALUE'], ['NVARCHAR', 'NVARCHAR'], [['PIPELINE', name], ['TRAINING_ROWS', String(d.t.rows.length)]]]]);
  }
  /* ---------- PAL_PIPELINE_PREDICT(data, model, params, result, info) ---------- */
  function pipelinePredict(cx, args) {
    const m = modelOf(cx, args[1].ref); const t = tbl(cx, args[0].ref); const cols = colsOf(t); const ci = Object.fromEntries(cols.map((c, i) => [c, i]));
    m.f.forEach(z => { if (!(z.c in ci)) err(260, `invalid column name: ${z.c} is missing in ${args[0].ref.name}`); });
    const res = t.rows.map(r => { const pr = predictRow(m, r, ci); return [r[0], m.type === 'classifier' ? pr.label : r4(pr.label), pr.conf == null ? null : r4(pr.conf), JSON.stringify(m.type === 'classifier' ? { [m.classes[1]]: r4(pr.p), [m.classes[0]]: r4(1 - pr.p) } : {})]; });
    cx.pal = 400; if (window.PR) PR.emit('pal', { op: 'pipeline-predict', rows: res.length, pos: m.type === 'classifier' ? res.filter(r => r[1] === m.classes[1]).length : null });
    return outs(cx, args, 3, [['RESULT', [cols[0], 'SCORES', 'CONFIDENCE', 'REASON_CODE'], [t.cols[0].type, 'NVARCHAR', 'DOUBLE', 'NCLOB'], res], ['INFO', ['STAT_NAME', 'STAT_VALUE'], ['NVARCHAR', 'NVARCHAR'], [['PREDICTED_ROWS', String(res.length)]]]]);
  }
  /* ---------- PAL_PIPELINE_SCORE(data with target, model, params, result, stats) ---------- */
  function pipelineScore(cx, args) {
    const m = modelOf(cx, args[1].ref); const t = tbl(cx, args[0].ref); const cols = colsOf(t); const ci = Object.fromEntries(cols.map((c, i) => [c, i]));
    if (!(m.target in ci)) err(260, `invalid column name: the target ${m.target} is missing in ${args[0].ref.name}`);
    const d = { t, cols, ci, target: m.target, idCol: m.idCol }; const s = metrics(m, d, t.rows);
    const res = t.rows.map(r => { const pr = predictRow(m, r, ci); return [r[0], m.type === 'classifier' ? pr.label : r4(pr.label), pr.conf == null ? null : r4(pr.conf)]; });
    const stats = m.type === 'classifier' ? [['ACCURACY', String(r4(s.ACCURACY)), null], ['AUC', String(r4(s.AUC)), null], ['RECALL', String(r4(s.RECALL)), m.classes[1]], ['PRECISION', String(r4(s.PRECISION)), m.classes[1]], ['F1_SCORE', String(r4(s.F1_SCORE)), m.classes[1]], ['SUPPORT', String(s.tp + s.fn), m.classes[1]], ['RECALL', String(r4(s.tn / (s.tn + s.fp || 1))), m.classes[0]], ['SUPPORT', String(s.tn + s.fp), m.classes[0]]]
      : [['R2', String(r4(s.R2)), null], ['RMSE', String(r4(s.RMSE)), null], ['MAE', String(r4(s.MAE)), null]];
    cx.pal = 500; if (window.PR) PR.emit('pal', { op: 'pipeline-score', metrics: Object.fromEntries(stats.filter(x => !x[2] || x[2] === (m.classes || [])[1]).map(x => [x[0], Number(x[1])])) });
    return outs(cx, args, 3, [['RESULT', [cols[0], 'SCORES', 'CONFIDENCE'], [t.cols[0].type, 'NVARCHAR', 'DOUBLE'], res], ['STATS', ['STAT_NAME', 'STAT_VALUE', 'CLASS_NAME'], ['NVARCHAR', 'NVARCHAR', 'NVARCHAR'], stats]]);
  }
  const PROCS = { PAL_PARTITION: [partition, 2, 1], PAL_SAMPLING: [sampling, 2, 1], PAL_AUTOML_FIT: [automlFit, 2, 3], PAL_PIPELINE_FIT: [pipelineFit, 2, 2], PAL_PIPELINE_PREDICT: [pipelinePredict, 3, 2], PAL_PIPELINE_SCORE: [pipelineScore, 3, 2] };
  PAL.PROCS = Object.keys(PROCS);
  HSQL.afl = (cx, name, args, helpers) => {
    H = helpers; const pr = PROCS[name]; if (!pr) err(328, `invalid name of function or procedure: _SYS_AFL.${name} (MyBTP knows ${Object.keys(PROCS).join(', ')})`);
    if (args.length !== pr[1] + pr[2]) err(1281, `wrong number or types of parameters in call: _SYS_AFL.${name} takes ${pr[1]} input tables and ${pr[2]} outputs (table names or ?), got ${args.length} arguments`);
    args.slice(0, pr[1]).forEach((a, i) => { if (!a.ref) err(1281, `wrong number or types of parameters in call: argument ${i + 1} of ${name} must be an input table`); });
    const r = pr[0](cx, args); return r.length ? r : H.ok(null, `${name} finished; results written to ${args.slice(pr[1]).map(a => a.ref.name).join(', ')}`);
  };
})();
