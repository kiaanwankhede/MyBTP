/* Tabular AI at runtime in SAP AI Core, on the deployment URL (POST /predict):
   - scenario tabular-orchestration: picks context rows from the files of a scenario configuration (tcr.js) with a strategy (random,
     heuristic, auto, none), adds the context rows of the request and asks a model of the SAP RPT family (rpt.js) for the open cells;
   - executable prior-labs (TabPFN): the training rows come with the request (x_train, y_train, x_test) as JSON or as CSV files.
   Nothing is stored. Sources: SAP Help "Generative AI hub" (API Specification, Prediction Examples, Troubleshooting, Prior Labs) and the
   tutorials ai-core-tabular-ai-orchestration and ai-core-prior-labs-langgraph. How the heuristic strategy weighs a match is not
   published: here a match counts more, the fewer rows it fits (see GUESSES.md). */
'use strict';
(function () {
  const err = (code, message) => [code, { error: { code: String(code), message } }];
  const emit = (e, d, join) => { if (window.PR) PR.emit(e, Object.assign({ via: (window.AIC && AIC._via) || 'api' }, d), join); };
  // a test of many invoices takes several requests: the ones with the same settings and other invoices count as one event
  const SAME = ['st', 'model', 'strategy', 'numRows', 'own', 'query', 'topK', 'index', 'scm', 'rg']; const oneTest = (a, b) => { const gl = a.st === 200 && SAME.every(k => a[k] === b[k]) && GLD.join(a.gl, b.gl); return gl ? Object.assign({}, b, { gl, calls: (a.calls || 1) + 1 }) : null; };

  /* ================= context selection ================= */
  const codes = new WeakMap(); // columns of the data, prepared for quick comparisons
  const norm = v => String(v).trim().toLowerCase();
  function coded(col, type) {
    if (codes.has(col)) return codes.get(col); let o; const n = col.length;
    const read = TCR.isNumber(type) ? TABM.num : type === 'cds.Date' || (type !== 'cds.Boolean' && TABM.typeOf(col.slice(0, 200)) === 'date') ? TABM.day : null;
    if (read) { const x = new Float64Array(n); for (let r = 0; r < n; r++) { const v = col[r] == null ? null : read(col[r]); x[r] = v == null ? NaN : v; } o = { kind: read === TABM.num ? 'num' : 'date', x }; }
    else { const dict = new Map(); const x = new Int32Array(n); for (let r = 0; r < n; r++) { if (col[r] == null) { x[r] = -2; continue; } const v = norm(col[r]); let c = dict.get(v); if (c === undefined) dict.set(v, c = dict.size); x[r] = c; } o = { kind: 'str', x, dict }; }
    codes.set(col, o); return o;
  }
  // k different numbers of 0 to n - 1; the ones in skip (a Uint8Array) are left out
  function draw(n, k, rnd, skip) { const a = []; for (let r = 0; r < n; r++) if (!skip || !skip[r]) a.push(r); k = Math.min(k, a.length); for (let i = 0; i < k; i++) { const j = i + Math.floor(rnd() * (a.length - i)); const t = a[i]; a[i] = a[j]; a[j] = t; } a.length = k; return a; }
  // the rows most similar to one query row, best first. Each column that matches sets a bit; a rare match weighs more than a common one
  function nearest(vals, cols, n, k, rnd, o) {
    const mask = new Uint32Array(n); const w = cols.map((c, j) => {
      const v = vals[j]; if (TABM.blank(v)) return 0; const bit = (1 << j) >>> 0; const x = c.x; let hits = 0;
      if (c.kind === 'str') { const q = c.dict.get(norm(v)); if (q === undefined) return 0; for (let r = 0; r < n; r++) if (x[r] === q) { mask[r] |= bit; hits++; } }
      else { const q = c.kind === 'num' ? TABM.num(v) : TABM.day(String(v)); if (q == null) return 0; const d = c.kind === 'num' ? Math.abs(q) * o.num : o.days; for (let r = 0; r < n; r++) if (Math.abs(x[r] - q) <= d) { mask[r] |= bit; hits++; } }
      return hits ? Math.log(n / hits) + 0.01 : 0; });
    const count = new Map(); for (let r = 0; r < n; r++) if (mask[r] && (!o.pool || o.pool[r])) count.set(mask[r], (count.get(mask[r]) || 0) + 1);
    const weight = m => w.reduce((s, x, j) => s + (m & (1 << j) ? x : 0), 0); const best = [...count.keys()].map(m => [m, weight(m)]).sort((a, b) => b[1] - a[1]);
    const lists = new Map(); let have = 0; for (const [m] of best) { if (have >= k) break; lists.set(m, []); have += count.get(m); }
    for (let r = 0; r < n; r++) if (mask[r] && (!o.pool || o.pool[r])) { const l = lists.get(mask[r]); if (l) l.push(r); }
    const out = []; lists.forEach(l => { const need = k - out.length; if (l.length <= need) l.forEach(r => out.push(r)); else draw(l.length, need, rnd).forEach(i => out.push(l[i])); }); return out;
  }
  /* rows of the data for a request. src { cols, types, n }, feats: the columns to compare, q: the query table, rows: its rows with open cells */
  function choose(strategy, src, n, q, rows, feats, cfg, index) {
    const rnd = strategy === 'random' && cfg.deterministic ? TABM.rng(RPT.fnv([index || '', src.n, index ? src.cols[index][0] : ''].join('|'))) : Math.random; const N = src.n; n = Math.min(n, N);
    if (strategy === 'random') return draw(N, n, rnd);
    const ratio = cfg.methodRatio == null ? 0.67 : cfg.methodRatio; const want = Math.round(n * ratio); const taken = new Uint8Array(N); const out = [];
    const o = { num: cfg.fuzzyNumPct == null ? 0.1 : cfg.fuzzyNumPct, days: cfg.fuzzyDateDays == null ? 30 : cfg.fuzzyDateDays, pool: null };
    if (cfg.poolSize && cfg.poolSize < N) { o.pool = new Uint8Array(N); draw(N, cfg.poolSize, rnd).forEach(r => { o.pool[r] = 1; }); }
    const use = feats.slice(0, 31); const cols = use.map(k => coded(src.cols[k], src.types[k])); const lists = rows.map(r => nearest(use.map(k => q.cols[k][r]), cols, N, want, rnd, o)); const at = lists.map(() => 0);
    // the query rows take turns, so that each of them gets its share of the context
    for (let more = true; more && out.length < want;) { more = false; for (let i = 0; i < lists.length && out.length < want; i++) { const l = lists[i]; while (at[i] < l.length && taken[l[at[i]]]) at[i]++; if (at[i] < l.length) { taken[l[at[i]]] = 1; out.push(l[at[i]++]); more = true; } } }
    return out.concat(draw(N, n - out.length, rnd, taken));
  }

  /* ================= tabular-orchestration: POST /predict ================= */
  // context rows per model; 128 query rows for all of them
  const MODELS = { 'sap-rpt-1-small': 2048, 'sap-rpt-1-large': 8192, 'sap-rpt-1.5': 2048, 'sap-rpt-1.5-large': 8192, 'sap-rpt-1.6': 2048, 'sap-rpt-1.6-large': 8192 }; const QUERY = 128;
  const codeOf = m => { const [, v, size] = /^sap-rpt-(1(?:\.\d)?)(?:-(small|large))?$/.exec(m); return `SAP_RPT${v.replace('.', '_')}_${(size || 'small').toUpperCase()}_ERROR`; };
  const FIELDS = {
    '': ['modelName', 'scenarioConfigName', 'predictionConfig', 'modelConfig', 'contextSelectionConfig', 'columns', 'contextColumns', 'rows', 'contextRows'], predictionConfig: ['targetColumns'], target: ['name', 'predictionPlaceholder', 'taskType', 'topK'],
    contextSelectionConfig: ['numRows', 'indexColumn', 'strategy', 'strategyConfig'], random: ['deterministic'], heuristic: ['methodRatio', 'poolSize', 'fuzzyNumPct', 'fuzzyDateDays', 'allowTimeoutFallback'], none: [],
  }; FIELDS.auto = FIELDS.heuristic;
  const REQ = 'Field required', EXTRA = 'Extra inputs are not permitted'; const isObj = v => v && typeof v === 'object' && !Array.isArray(v); const whole = v => Number.isInteger(v);
  // the first mistake in a request, or null
  function mistake(b) {
    const extra = (o, k, at) => { const x = Object.keys(o).find(f => !FIELDS[k].includes(f)); return x ? `${at}${x}: ${EXTRA}` : null; }; const pc = b.predictionConfig, cs = b.contextSelectionConfig;
    let e = extra(b, '', ''); if (e) return e; if (!b.modelName) return `modelName: ${REQ}`; if (!MODELS[b.modelName]) return `modelName: Input should be one of ${Object.keys(MODELS).join(', ')}`;
    if (!isObj(pc)) return `predictionConfig: ${REQ}`; if ((e = extra(pc, 'predictionConfig', 'predictionConfig.'))) return e; if (!Array.isArray(pc.targetColumns)) return `predictionConfig.targetColumns: ${REQ}`; if (!pc.targetColumns.length) return 'predictionConfig.targetColumns: List should have at least 1 item';
    for (let i = 0; i < pc.targetColumns.length; i++) { const t = pc.targetColumns[i] || {}; const at = `predictionConfig.targetColumns.${i}.`; if ((e = extra(t, 'target', at))) return e; if (!t.name) return `${at}name: ${REQ}`; if (t.taskType != null && !['classification', 'regression'].includes(t.taskType)) return `${at}taskType: Input should be 'classification' or 'regression'`;
      if (t.topK != null && !(whole(t.topK) && t.topK >= 1)) return `${at}topK: Input should be greater than or equal to 1`; if (t.topK != null && t.taskType === 'regression') return `${at}topK: Value error, topK is possible for classification only`; }
    if (cs != null) { if (!isObj(cs)) return 'contextSelectionConfig: Input should be an object'; if ((e = extra(cs, 'contextSelectionConfig', 'contextSelectionConfig.'))) return e; const s = cs.strategy == null ? 'random' : cs.strategy; if (!['none', 'random', 'heuristic', 'auto'].includes(s)) return "contextSelectionConfig.strategy: Input should be 'none', 'random', 'heuristic' or 'auto'";
      if (cs.numRows != null && !(whole(cs.numRows) && cs.numRows >= 0)) return 'contextSelectionConfig.numRows: Input should be greater than or equal to 0'; if (s === 'heuristic' && !cs.indexColumn) return "contextSelectionConfig: Value error, 'indexColumn' is required when strategy is 'heuristic'";
      const c = cs.strategyConfig; if (c != null) { if (!isObj(c)) return 'contextSelectionConfig.strategyConfig: Input should be an object'; const at = 'contextSelectionConfig.strategyConfig.'; if ((e = extra(c, s, at))) return e; if (c.methodRatio != null && !(c.methodRatio >= 0 && c.methodRatio <= 1)) return `${at}methodRatio: Input should be from 0 to 1`; if (c.poolSize != null && !(whole(c.poolSize) && c.poolSize > 0)) return `${at}poolSize: Input should be greater than 0`; for (const k of ['fuzzyNumPct', 'fuzzyDateDays']) if (c[k] != null && !(c[k] >= 0)) return `${at}${k}: Input should be greater than or equal to 0`; } }
    if (b.rows && b.columns) return "Cannot provide both 'rows' and 'columns'"; if (!b.rows && !b.columns) return "Must provide either 'rows' or 'columns' for query data";
    if (b.rows && b.contextColumns) return "When using 'rows' for query data, use 'contextRows' for context data"; if (b.columns && b.contextRows) return "When using 'columns' for query data, use 'contextColumns' for context data";
    if (b.rows ? !Array.isArray(b.rows) || !b.rows.every(isObj) : !isObj(b.columns)) return b.rows ? 'rows: Input should be a list of objects' : 'columns: Input should be an object of lists';
    const same = (x, y) => x.length === y.length && x.every(k => y.includes(k)); const q = RPT.tableOf(b.rows, b.columns); if (!q.names.length || !q.n) return 'The query data needs at least one column and one row'; if (b.columns && q.uneven) return 'All columns must have the same number of rows'; if (b.rows && !b.rows.every(r => same(Object.keys(r), q.names))) return 'All rows must have the same set of keys';
    const lost = pc.targetColumns.find(t => !q.names.includes(t.name)); if (lost) return `Target column '${lost.name}' does not exist in the query data`; if (q.n > QUERY) return `Query rows (${q.n}) exceeds maximum (${QUERY})`;
    if (b.contextColumns || b.contextRows) { const c = RPT.tableOf(b.contextRows, b.contextColumns); if (c.uneven) return 'All context columns must have the same number of rows'; if (!same(c.names, q.names)) return 'Context columns schema does not match query columns schema'; }
    return null;
  }
  // several files behind one configuration: one table of the rows of all of them
  const joined = (parts, names) => parts.length === 1 ? parts[0] : { n: parts.reduce((s, p) => s + p.n, 0), columns: parts[0].columns, cols: Object.fromEntries(names.map(k => [k, [].concat(...parts.map(p => p.cols[k]))])) };

  function tabPredict(d, c, body) {
    const b = body || {}; const rg = d.rg; const start = performance.now(); const cs = b.contextSelectionConfig || {}; const targets0 = Array.isArray((b.predictionConfig || {}).targetColumns) ? b.predictionConfig.targetColumns.filter(isObj) : []; let ctx = [], own = 0, tSel = 0, tRun = 0, r = null, gl = null;
    const scm = b.scenarioConfigName || ''; const strategy = !scm || cs.numRows === 0 || cs.numRows === null ? 'none' : cs.strategy || 'random';
    const secs = ms => (ms / 1000).toFixed(3); const heads = () => ({ 'x-context-selector-t': secs(tSel), 'x-tfm-t': secs(tRun), 'x-rtt': secs(performance.now() - start), 'x-trace-id': guid().replace(/-/g, '') });
    const done = (st, js, code) => { emit('tab-predict', { model: b.modelName || '', strategy, asked: cs.strategy || '', numRows: cs.numRows == null ? null : cs.numRows, ctx: ctx.length, own, query: r && r.query ? r.query.length : 0, topK: targets0.some(t => t.topK > 1), targets: targets0.map(t => t.name), index: cs.indexColumn || '', scm, st, code: code || '', rg, gl }, oneTest); return [st, js, heads()]; };
    const stop = (st, code, message) => done(st, { error: { code, message } }, code); const e = mistake(b); if (e) return stop(400, 'VALIDATION_ERROR', e);
    const max = MODELS[b.modelName]; const q = RPT.tableOf(b.rows, b.columns); const mine = b.contextColumns || b.contextRows ? RPT.tableOf(b.contextRows, b.contextColumns) : { n: 0, cols: {} }; own = mine.n;
    const targets = targets0.map(t => ({ name: t.name, placeholder: t.predictionPlaceholder == null ? '[PREDICT]' : t.predictionPlaceholder, task: t.taskType || 'classification', top: t.topK || 1 })); const idx = cs.indexColumn || '';
    const open = Array.from({ length: q.n }, (_, i) => i).filter(i => targets.some(t => String(q.cols[t.name][i]) === String(t.placeholder))); let src = null;
    if (strategy !== 'none') {
      const got = TCR.context(scm, rg); if (got.e) return stop(500, got.code, got.e);
      const parts = got.parts.filter(p => q.names.every(k => p.cols[k]) && (!idx || p.cols[idx])); if (!parts.length) { const p = got.parts[0]; const lost = q.names.concat(idx || []).filter((k, i, l) => !p.cols[k] && l.indexOf(k) === i); return stop(500, 'CONTEXT_SELECTOR_ERROR', `Tabular artifact '${p.name}' has no column ${lost.map(k => `'${k}'`).join(', ')}`); }
      src = joined(parts, q.names.concat(idx && !q.names.includes(idx) ? idx : [])); src.types = Object.fromEntries(src.columns.map(x => [x.name, x.cdsType]));
      const n = Math.max(0, Math.min(cs.numRows == null ? max : cs.numRows, max - own - (q.n - open.length))); const feats = q.names.filter(k => k !== idx && !targets.some(t => t.name === k)); ctx = choose(strategy, src, n, q, open, feats, cs.strategyConfig || {}, idx); tSel = performance.now() - start;
    }
    const table = { names: q.names, n: ctx.length + own + q.n, cols: Object.fromEntries(q.names.map(k => [k, ctx.map(i => src.cols[k][i]).concat(mine.cols[k] || [], q.cols[k])])) }; const mc = b.modelConfig || {}; const at = performance.now();
    r = RPT.solve({ table, targets, index: q.names.includes(idx) ? idx : undefined, types: Object.fromEntries(Object.entries(mc.data_schema || {}).map(([k, v]) => [k, (v || {}).dtype])), parse: mc.parse_data_types !== false, model: b.modelName, explain: mc.explanations, deep: mc.context_mode === 'deep', maxQuery: QUERY, maxCtx: max }); tRun = performance.now() - at;
    if (r.e) { const text = r.e; r = null; return stop(500, codeOf(b.modelName), text); }
    if (window.GLD) gl = GLD.judge({ table, query: r.query, ctx: r.ctx, targets, preds: r.preds, feats: r.feats, columns: r.columns });
    const indexOf = v => src && TCR.isNumber(src.types[idx]) && TABM.num(v) != null ? TABM.num(v) : v;
    const predictions = r.query.map((row, i) => { const o = Object.fromEntries(targets.map((t, k) => [t.name, r.preds[k][i]])); if (q.names.includes(idx)) o[idx] = indexOf(table.cols[idx][row]); return Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]])); });
    const out = { id: guid(), metadata: { num_columns: q.names.length, num_rows: table.n, num_predictions: r.query.length * targets.length, num_query_rows: r.query.length }, predictions, status: r.dropped ? { code: 1, message: 'Warning: context rows without a number in a target column of a regression were left out' } : { code: 0, message: 'ok' } };
    if (r.columns || r.rows) out.explanations = { top_column_scores: r.columns ? r.columns.map(l => Object.fromEntries(l.map(([k, s]) => [k, +s.toFixed(3)]))) : null, top_relevant_context_rows: r.rows || null };
    return done(200, out);
  }

  /* ================= Prior Labs TabPFN: POST /predict ================= */
  const CONFIG = { n_estimators: 8, softmax_temperature: 0.9, average_before_softmax: false, balance_probabilities: false, categorical_features_indices: null, random_state: null, inference_precision: 'auto', fit_mode: 'fit_preprocessors', memory_saving_mode: null, inference_config: null };
  const TASKS = { regression: ['mean', 'median', 'mode', 'quantiles', 'main', 'full'], classification: ['probas', 'preds', 'top_k'] }; const DECILES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
  // the parts x_train, y_train and x_test (files) and request (text) of a multipart upload -> the same as the JSON body, or { e }
  function fromParts(parts) {
    const part = n => parts.find(p => p.name === n); const out = {}; for (const n of ['x_train', 'y_train', 'x_test']) { const f = (part(n) || {}).file; if (!f) return { e: `The file ${n} is missing`, at: n }; let rows = null; if (/\.parquet$/i.test(f.name || '')) { try { rows = PARQUET.rowsOf(f.b64); } catch (e) { return { e: `${n}: ${e.message}`, at: n }; } }
      else rows = /\.csv$/i.test(f.name || '') || /csv|text\/plain/.test(f.type || '') ? HDL.csv(new TextDecoder().decode(Uint8Array.from(atob(f.b64), ch => ch.charCodeAt(0))), ',') : null;
      if (!rows) return { e: `${n}: send a CSV or parquet file`, st: 415, at: n }; const t = HDL.tableOf(rows); out[n] = t ? t.cols : {}; }
    const r = part('request'); if (!r) return { e: 'The text field request (JSON) is missing', at: 'request' }; try { Object.assign(out, JSON.parse(r.value)); } catch (e) { return { e: 'request is not valid JSON', at: 'request' }; } return out;
  }
  function tabpfn(d, c, body) {
    const no = (at, msg, st = 422) => [st, { detail: [{ loc: ['body'].concat(at), msg, type: 'value_error' }] }]; let b = body || {}; if (b.__multipart) { b = fromParts(b.__multipart); if (b.e) return no(b.at, b.e, b.st); }
    const tk = b.task_config || {}; const task = tk.task; const model = (c.params || {}).modelName || 'tabpfn-3.5-plus'; const pp = tk.predict_params || {}; if (!TASKS[task]) return no(['task_config', 'task'], "Input should be 'classification' or 'regression'");
    const cfg = tk.tabpfn_config || {}; const odd = Object.keys(cfg).find(k => !(k in CONFIG)); if (odd) return no(['task_config', 'tabpfn_config', odd], EXTRA); if (cfg.n_estimators != null && !(whole(cfg.n_estimators) && cfg.n_estimators >= 1 && cfg.n_estimators <= 8)) return no(['task_config', 'tabpfn_config', 'n_estimators'], 'Input should be from 1 to 8');
    const tab = v => Array.isArray(v) ? RPT.tableOf(v) : isObj(v) ? RPT.tableOf(null, v) : null; const train = tab(b.x_train), test = tab(b.x_test); if (!train) return no(['x_train'], REQ); if (!test) return no(['x_test'], REQ); if (train.uneven || test.uneven) return no([train.uneven ? 'x_train' : 'x_test'], 'All columns need the same number of values');
    const names = train.names; if (names.slice().sort().join('\n') !== test.names.slice().sort().join('\n')) return no(['x_test'], `The columns must be the same as in x_train: ${names.join(', ')}`);
    let y = b.y_train; if (isObj(y)) { const k = Object.keys(y); if (k.length !== 1) return no(['y_train'], 'Exactly one column is expected'); y = y[k[0]]; } if (!Array.isArray(y)) return no(['y_train'], REQ); if (y.length && isObj(y[0])) y = y.map(r => Object.values(r)[0]);
    const n = train.n; if (y.length !== n) return no(['y_train'], `x_train has ${n} rows, y_train ${y.length}`); if (n < 2) return no(['x_train'], 'At least 2 rows are needed'); const reg = task === 'regression'; if (reg && y.some(v => TABM.num(v) == null)) return no(['y_train'], 'A regression needs numbers');
    const classes = reg ? null : [...new Set(y.map(String))].sort((p, q) => TABM.num(p) != null && TABM.num(q) != null ? p - q : p < q ? -1 : 1); if (classes && classes.length > 160) return no(['y_train'], `Too many classes (${classes.length}). Up to 160 are possible.`);
    const ot = pp.output_type || TASKS[task][0]; if (!TASKS[task].includes(ot)) return no(['task_config', 'predict_params', 'output_type'], `Input should be one of ${TASKS[task].join(', ')} for ${task}`); const qs = Array.isArray(pp.quantiles) ? pp.quantiles : DECILES; if (qs.some(x => !(x >= 0 && x <= 1))) return no(['task_config', 'predict_params', 'quantiles'], 'Input should be from 0 to 1');
    const topK = pp.top_k; if (ot === 'top_k' && !(whole(topK) && topK > 0)) return no(['task_config', 'predict_params', 'top_k'], 'Needed for the output type top_k: a whole number greater than 0');
    const Y = '\u0000y'; const table = Object.assign(Object.fromEntries(names.map(k => [k, train.cols[k].concat(test.cols[k])])), { [Y]: reg ? y : y.map(String) }); const seq = (from, len) => Array.from({ length: len }, (_, i) => from + i); const used = Object.assign({}, CONFIG, cfg);
    const p = TABM.run({ table, ctx: seq(0, n), query: seq(n, test.n), feats: names, types: Object.fromEntries((cfg.categorical_features_indices || []).filter(i => names[i]).map(i => [names[i], 'string'])), targets: [{ name: Y, task }], seed: cfg.random_state != null ? cfg.random_state + 1 : 35, trees: 8 * used.n_estimators, top: classes ? classes.length : 1, quantiles: reg ? qs.concat(0.5) : null }).preds[0];
    let prediction; const r6 = v => +v.toFixed(6);
    if (reg) { const kind = { mean: p.map(x => r6(x.value)), median: p.map(x => r6(x.q[qs.length])), mode: p.map(x => r6(x.mode)), quantiles: qs.map((_, i) => p.map(x => r6(x.q[i]))) }; prediction = ot === 'main' ? kind : ot === 'full' ? Object.assign({}, kind, { distribution: { shares: qs, values: p.map(x => x.q.slice(0, qs.length).map(r6)) } }) : kind[ot]; }
    else { const prior = classes.map(k => y.filter(v => String(v) === k).length / n); const probs = p.map(x => { const l = classes.map((k, i) => { const h = x.ranked.find(z => z.value === k); return ((h ? h.p : 0) / (used.balance_probabilities ? prior[i] : 1)) ** (0.9 / used.softmax_temperature); }); const all = l.reduce((s, v) => s + v, 0) || 1; return l.map(v => r6(v / all)); }); const own = k => y.find(v => String(v) === classes[k]); // the label as it was sent
      const rank = probs.map(l => l.map((v, i) => [v, i]).sort((s, t) => t[0] - s[0] || s[1] - t[1])); prediction = ot === 'probas' ? probs : ot === 'preds' ? rank.map(l => own(l[0][1])) : { classes: classes.map((_, i) => own(i)), values: rank.map(l => l.slice(0, topK).map(x => x[1])), probabilities: rank.map(l => l.slice(0, topK).map(x => x[0])) }; }
    emit('tabpfn-predict', { model, task, train: n, test: test.n, cols: names.length, ot, rg: d.rg, files: !!(body || {}).__multipart });
    return [200, { prediction, metadata: { task, test_set_num_rows: test.n, test_set_num_cols: names.length, tabpfn_config: used, classes: ot === 'top_k' ? null : classes, n_estimators: used.n_estimators, package_version: '3.5.0', top_k: topK == null ? null : topK }, usage: { train_rows: n, train_cols: names.length, test_rows: test.n, n_estimators: used.n_estimators }, model_id: model }];
  }

  function route(d, c, method, sub, body) {
    if (method !== 'POST') return err(405, 'Method not allowed: use POST');
    if (sub === '/predict') return c.scenario === 'tabular-orchestration' || c.executable === 'tabular-orchestration' ? tabPredict(d, c, body) : tabpfn(d, c, body);
    return err(404, `No route ${sub}: use /predict`);
  }
  const isTab = c => c && (c.scenario === 'tabular-orchestration' || c.executable === 'tabular-orchestration' || (c.executable === 'prior-labs' && /tabpfn/i.test((c.params || {}).modelName || '')));
  // the final answer of an agent whose tool returned TabPFN / RPT predictions (JSON with "predictions"): a short operations report
  function report(done, prompt, sys) {
    let data = null; for (const d of done) { try { const j = JSON.parse(String(d.r || '')); if (j && j.predictions && typeof j.predictions === 'object' && !Array.isArray(j.predictions)) { data = j.predictions; break; } } catch (e) { /* not JSON */ } }
    if (!data) return null;
    const targets = Object.keys(data); const reg = targets.find(t => (data[t] || []).some(x => typeof x[t] === 'number')); const cls = targets.find(t => t !== reg);
    const idOf = x => x.ORD_ID || x.id || x.ID || Object.values(x)[0]; const grp = x => x.SHIP_METHOD || x.CARRIER || x.CATEGORY || '';
    const out = [];
    if (reg) { const by = {}; data[reg].forEach(x => { (by[grp(x)] = by[grp(x)] || []).push(x); }); const days = v => { const r = Math.round(v); return `${r} day${r === 1 ? '' : 's'} delay`; };
      out.push(`**Predicted delivery delay (${reg}) by shipping method**`); Object.keys(by).sort().forEach(g => { out.push(`${g || 'Other'}`); by[g].forEach(x => out.push(`  - ${idOf(x)}: ${days(Number(x[reg]))} (model value ${Number(x[reg]).toFixed(2)})`)); }); out.push('');
      const avg = Object.entries(by).map(([g, l]) => [g, l.reduce((a, x) => a + Number(x[reg]), 0) / l.length]).sort((a, b) => b[1] - a[1]);
      out.push('**Patterns**'); if (avg.length > 1) out.push(`- Longest predicted delay: ${avg[0][0]} (${avg[0][1].toFixed(1)} days); shortest: ${avg[avg.length - 1][0]} (${avg[avg.length - 1][1].toFixed(1)} days).`);
      const late = data[reg].filter(x => Number(x[reg]) >= 0.5).length; out.push(`- ${late} of ${data[reg].length} orders are predicted to arrive at least half a day after the promised date.`); out.push(''); }
    if (cls) { const l = data[cls] || []; const yes = l.filter(x => /^(yes|true|1|late)$/i.test(String(x[cls])));
      out.push(`**On-time / late status (${cls})**`); l.forEach(x => out.push(`  - ${idOf(x)}${grp(x) ? ` (${grp(x)})` : ''}: ${/^(yes|true|1|late)$/i.test(String(x[cls])) ? 'Late' : 'On time'}`));
      out.push(`- ${yes.length} of ${l.length} orders predicted late${yes.length ? `, shipping methods: ${[...new Set(yes.map(grp).filter(Boolean))].join(', ')}` : ''}.`); }
    out.push('', '_All values are the model predictions from the tool, not estimates of mine._');
    return out.join('\n');
  }

  window.TABAI = { report, route, isTab, tabPredict, tabpfn, choose, MODELS };
})();
