/* SAP RPT (sap-rpt-1, 1.5 and 1.6, each also as -large) on a foundation-models deployment of executable aicore-sap:
   POST <deployment>/predict           JSON: prediction_config { target_columns, explanations, context_mode }, index_column,
                                       rows (list of objects) or columns (object of lists), data_schema, parse_data_types
   POST <deployment>/predict_parquet   multipart/form-data: file (parquet), prediction_config (JSON text), index_column, parse_data_types
   The other two SAP RPT models have files of their own: sap-rpt-ts (rpt-ts.js, /forecast) and sap-rpt-decisions (rpt-dec.js, /systemone).
   Rows with a placeholder in a target column are predicted, rows with known targets are the context; the predictions come from
   the in-context model of tab-model.js. Limits, request fields, answers and the error format follow SAP Help (SAP-RPT-1, 1.5, 1.6,
   their explainability pages, example payloads). Parquet files are read by parquet.js. */
'use strict';
(function () {
  const J = o => JSON.stringify(o);
  const err = (code, message) => [code, { error: { code: String(code), message } }];
  const fnv = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // the service checks a request like pydantic: where, what, which kind of error
  const bad = (loc, msg, type = 'value_error', code = 422) => [code, { status: { code: 2, message: 'Invalid input' }, detail: [{ loc, msg, type }] }];
  const LIMITS = {
    'sap-rpt-1-small': { ctx: 2048, cols: 100, query: 128, trees: 32 }, 'sap-rpt-1-large': { ctx: 65536, cols: 256, query: 128, trees: 48 },
    'sap-rpt-1.5': { ctx: 2048, cols: 100, query: 512, trees: 48, explain: true }, 'sap-rpt-1.5-large': { ctx: 65536, cols: 256, query: 512, trees: 56, explain: true },
    'sap-rpt-1.6': { ctx: 2048, cols: 100, query: 512, trees: 60, explain: true }, 'sap-rpt-1.6-large': { ctx: 65536, cols: 256, query: 512, trees: 72, explain: true, deep: true },
  };
  const blank = v => TABM.blank(v);
  // the data types of data_schema and how the model reads such a column
  const DTYPES = Object.fromEntries(Object.entries({ string: ['string', 'largestring', 'uuid', 'boolean'], numeric: ['numeric', 'integer', 'int16', 'int32', 'int64', 'uint8', 'decimal', 'double', 'time'], date: ['date', 'datetime', 'timestamp'] }).flatMap(([kind, l]) => l.map(x => [x, kind])));
  const minutes = v => { const m = /^\s*(\d{1,2}):(\d\d)(?::(\d\d))?/.exec(typeof v === 'string' ? v : ''); return m ? +m[1] * 60 + +m[2] + (+m[3] || 0) / 60 : v; };

  // JSON.parse turns 476100.0 into 476100, but the service treats a target with such a number as a regression: keep the text of these numbers
  const FLOAT = '\u0002';
  const keepFloats = raw => /\d\.0+\s*[,\]}]/.test(raw) ? JSON.parse(raw.replace(/"(?:[^"\\]|\\.)*"|-?\d+\.0+(?![\d.eE])/g, m => m[0] === '"' ? m : `"\\u0002${m}"`)) : null;
  const value = v => typeof v === 'string' && v[0] === FLOAT ? parseFloat(v.slice(1)) : v;
  const label = v => typeof v === 'string' && v[0] === FLOAT ? v.slice(1) : typeof v === 'boolean' ? (v ? 'True' : 'False') : String(v);
  const floatLike = v => typeof v === 'number' ? !Number.isInteger(v) : typeof v === 'string' && (v[0] === FLOAT || /^\s*[-+]?\d+\.\d+([eE][-+]?\d+)?\s*$/.test(v));

  // the table of a request as columns; rows may leave out keys
  function tableOf(rows, columns) {
    if (columns) { const names = Object.keys(columns); const n = Math.max(0, ...names.map(k => (columns[k] || []).length)); return { names, n, cols: Object.assign({}, columns), uneven: names.find(k => !Array.isArray(columns[k]) || columns[k].length !== n) }; }
    const names = []; const seen = new Set(); rows.forEach(r => Object.keys(r || {}).forEach(k => { if (!seen.has(k)) { seen.add(k); names.push(k); } })); return { names, n: rows.length, cols: Object.fromEntries(names.map(k => [k, rows.map(r => (r || {})[k])])) };
  }

  /* predictions for a table: { table, targets [{ name, placeholder, task, top }], index, types, parse, model, explain } -> { query, ctx, preds, tasks, columns, rows, dropped }
     or { e: text }. Used by /predict here and by the tabular orchestration (tab-ai.js). */
  function solve(o) {
    const { table, targets } = o; const { names, n, cols } = table; const lim = LIMITS[o.model] || LIMITS['sap-rpt-1.5']; const query = [], ctx = [];
    for (let i = 0; i < n; i++) { if (targets.some(t => String(cols[t.name][i]) === String(t.placeholder))) query.push(i); else ctx.push(i); }
    if (!query.length) return { e: 'No query rows found: no cell of a target column holds its placeholder' };
    if (query.length > (o.maxQuery || lim.query)) return { e: `Too many query rows provided. Maximum is ${o.maxQuery || lim.query}.` };
    const tasks = targets.map(t => t.task || (ctx.some(i => floatLike(cols[t.name][i])) ? 'regression' : 'classification'));
    const plain = Object.fromEntries(names.map(k => [k, cols[k].some(v => typeof v === 'string' && v[0] === FLOAT) ? cols[k].map(value) : cols[k]]));
    const known = i => targets.every((t, k) => tasks[k] === 'regression' ? TABM.num(plain[t.name][i]) != null : !blank(cols[t.name][i])); const use = ctx.filter(known);
    const dropped = ctx.some(i => targets.some((t, k) => tasks[k] === 'regression' && TABM.num(plain[t.name][i]) == null));
    if (use.length < 2) return { e: 'Not enough context rows provided. Minimum is 2.' };
    if (use.length > (o.maxCtx || lim.ctx)) return { e: `Too many context rows provided. Maximum is ${o.maxCtx || lim.ctx}.` };
    targets.forEach((t, k) => { if (tasks[k] === 'classification') plain[t.name] = cols[t.name].map(label); });
    const feats = names.filter(k => k !== o.index && !targets.some(t => t.name === k)); const ex = o.explain || {};
    const r = TABM.run({ table: plain, ctx: use, query, feats, targets: targets.map((t, k) => ({ name: t.name, task: tasks[k] })), types: o.types, parse: o.parse, trees: Math.round(lim.trees * (o.deep ? 1.5 : 1)), top: Math.max(1, ...targets.map(t => t.top || 1)),
      seed: fnv([o.model.replace(/-(small|large)$/, ''), use.length, query.length, names.join()].join('|')), explain: { columns: ex.top_column_scores, rows: ex.top_relevant_context_rows } });
    const preds = r.preds.map((l, k) => l.map(x => tasks[k] === 'regression' ? [{ confidence: null, confidence_interval: [+x.low.toFixed(2), +x.high.toFixed(2)], prediction: x.value }] : x.ranked.slice(0, targets[k].top || 1).map(c => ({ confidence: Math.round(c.p * 100) / 100, confidence_interval: null, prediction: c.value }))));
    return { query, ctx: use, preds, tasks, feats, dropped, columns: r.columns, rows: r.rows };
  }

  function predict(body, model, opt = {}) {
    const b = (opt.raw && keepFloats(opt.raw)) || body || {}; const lim = LIMITS[model] || LIMITS['sap-rpt-1-small']; const pc = b.prediction_config;
    if (!pc || typeof pc !== 'object') return bad(['prediction_config'], 'Field required', 'missing');
    const tc = pc.target_columns; if (!Array.isArray(tc)) return bad(['prediction_config', 'target_columns'], 'Field required', 'missing');
    if (!tc.length || tc.length > 10) return bad(['prediction_config', 'target_columns'], tc.length ? 'Too many target columns provided. Maximum is 10.' : 'At least one target column is required.');
    for (let i = 0; i < tc.length; i++) { const t = tc[i] || {}; const at = k => ['prediction_config', 'target_columns', i, k];
      for (const k of ['name', 'prediction_placeholder']) if (t[k] == null) return bad(at(k), 'Field required', 'missing');
      if (t.task_type != null && !['regression', 'classification'].includes(t.task_type)) return bad(at('task_type'), "Input should be 'classification' or 'regression'", 'literal_error');
      if (t.top_k != null && !(Number.isInteger(t.top_k) && t.top_k > 0)) return bad(at('top_k'), 'Input should be an integer greater than 0', 'greater_than'); }
    const ex = pc.explanations; if (ex) { if (!lim.explain) return bad(['prediction_config', 'explanations'], `Explanations are not available for ${model}. Use sap-rpt-1.6 or sap-rpt-1.6-large.`);
      for (const k of ['top_column_scores', 'top_relevant_context_rows']) if (ex[k] != null && !(Number.isInteger(ex[k]) && ex[k] >= 0 && ex[k] <= 20)) return bad(['prediction_config', 'explanations', k], 'Input should be an integer from 0 to 20', 'less_than_equal'); }
    const mode = pc.context_mode; if (mode != null && mode !== 'default') { if (mode !== 'deep') return bad(['prediction_config', 'context_mode'], "Input should be 'default' or 'deep'", 'literal_error'); if (!lim.deep) return bad(['prediction_config', 'context_mode'], `The context mode deep is available only for sap-rpt-1.6-large, not for ${model}`); }
    if (!b.rows && !b.columns) return bad([], "Provide the table as either 'rows' or 'columns'."); if (b.rows && b.columns) return bad([], "Provide either 'rows' or 'columns', not both.");
    if (b.rows ? !Array.isArray(b.rows) : typeof b.columns !== 'object' || Array.isArray(b.columns)) return bad([b.rows ? 'rows' : 'columns'], b.rows ? 'Input should be a list of objects' : 'Input should be an object that maps column names to lists', 'type_error');
    const table = tableOf(b.rows, b.columns); if (table.uneven) return bad(['columns', table.uneven], 'All columns need the same number of values.');
    if (table.names.length > lim.cols) return bad([], `Too many columns provided. Maximum is ${lim.cols}.`, 'value_error', 400);
    const lost = tc.findIndex(t => !table.names.includes(t.name)); if (lost >= 0) return bad(['prediction_config', 'target_columns', lost, 'name'], `The table has no column "${tc[lost].name}".`);
    const idx = b.index_column; if (idx && !table.names.includes(idx)) return bad(['index_column'], `The table has no column "${idx}".`);
    const types = {}; for (const [k, v] of Object.entries(b.data_schema || {})) { const kind = DTYPES[(v || {}).dtype]; if (!kind) return bad(['data_schema', k, 'dtype'], `Input should be one of ${Object.keys(DTYPES).map(x => `'${x}'`).join(', ')}`, 'literal_error'); types[k] = kind; if (v.dtype === 'time' && table.cols[k] && k !== idx && !tc.some(t => t.name === k)) table.cols = Object.assign({}, table.cols, { [k]: table.cols[k].map(minutes) }); }
    const targets = tc.map(t => ({ name: t.name, placeholder: t.prediction_placeholder, task: t.task_type, top: t.top_k || 1 }));
    const r = solve({ table, targets, index: idx, types, parse: b.parse_data_types !== false && b.parse_data_types !== 'false', model, explain: ex, deep: mode === 'deep' });
    if (r.e) return bad([], r.e, 'value_error', 400);
    const cell = (k, i) => { const v = table.cols[k][i]; return typeof v === 'string' && v[0] === FLOAT ? v.slice(1) : v; };
    const predictions = r.query.map((row, i) => Object.assign(Object.fromEntries(targets.map((t, k) => [t.name, r.preds[k][i]])), idx ? { [idx]: cell(idx, row) } : {}));
    const out = { id: guid(), metadata: { num_columns: table.names.length, num_predictions: r.query.length * targets.length, num_query_rows: r.query.length, num_rows: table.n }, predictions,
      status: r.dropped ? { code: 1, message: 'Warning: some context rows have no number in a target column of a regression. These rows were left out; check the data, the predictions may be less accurate.' } : { code: 0, message: 'ok' } };
    if (ex && (ex.top_column_scores || ex.top_relevant_context_rows)) out.explanations = { top_column_scores: r.columns ? r.columns.map(l => Object.fromEntries(l.map(([c, s]) => [c, +s.toFixed(3)]))) : null, top_relevant_context_rows: r.rows || null };
    if (window.PR && !opt.silent) PR.emit('rpt-predict', Object.assign({ model, rows: table.n, query: r.query.length, ctx: r.ctx.length, targets: targets.map((t, i) => `${t.name}:${r.tasks[i]}`), asked: tc.every(t => t.task_type), index: idx || '', via: (window.AIC && AIC._via) || 'api', parquet: !!b._parquet, warn: r.dropped, explain: ex ? [ex.top_column_scores || 0, ex.top_relevant_context_rows || 0] : null, mode: mode || '' },
      window.GLD ? { gl: GLD.judge({ table, query: r.query, ctx: r.ctx, targets, preds: r.preds, feats: r.feats, columns: r.columns }) } : {}));
    return [200, out];
  }
  // the text of an error answer
  const reason = js => js && js.detail ? js.detail.map(d => (d.loc.length ? d.loc.join('.') + ': ' : '') + d.msg).join('; ') : ((js || {}).error || {}).message || '';

  // a multipart body as the API Client and the SDKs send it: { __multipart: [{ name, value } | { name, file: { name, type, b64 } }] }
  function fromMultipart(body) {
    const parts = (body && body.__multipart) || null; if (!parts) return { e: 'Send the request as multipart/form-data with the parts file and prediction_config' };
    const get = n => parts.find(p => p.name === n); const f = get('file');
    if (!f || !f.file) return { e: 'The part "file" (the parquet file) is missing' };
    let cfg = get('prediction_config') || get('body'); if (!cfg) return { e: 'The part "prediction_config" (JSON) is missing' };
    let pc; try { pc = typeof cfg.value === 'string' ? JSON.parse(cfg.value) : cfg.value; } catch (e) { return { e: 'prediction_config is not valid JSON' }; }
    if (pc && pc.prediction_config) { const whole = pc; pc = whole.prediction_config; if (whole.index_column && !get('index_column')) parts.push({ name: 'index_column', value: whole.index_column }); }
    if (!/\.parquet$/i.test(f.file.name || '') && !/parquet/.test(f.file.type || '')) return { e: `The file ${f.file.name || ''} is not a parquet file` };
    let rows; try { rows = PARQUET.rowsOf(f.file.b64); } catch (e) { return { e: `Could not read ${f.file.name}. ${e.message}` }; }
    return { body: { prediction_config: pc, index_column: (get('index_column') || {}).value, parse_data_types: (get('parse_data_types') || {}).value, rows, _parquet: true } };
  }

  // the route on the deployment URL; raw is the text of the request body
  function route(d, c, method, sub, body, raw) {
    const model = (c.params || {}).modelName || 'sap-rpt-1-small'; if (/^sap-rpt-ts/.test(model)) return RPTTS.route(d, c, method, sub, body); if (/^sap-rpt-decisions/.test(model)) return RPTDEC.route(d, c, method, sub, body);
    if (method !== 'POST') return err(405, 'Method not allowed: use POST');
    if (sub === '/predict') { if (body && body.__multipart) return err(415, 'Send /predict a JSON body; files go to /predict_parquet'); return predict(body, model, { raw }); }
    if (sub === '/predict_parquet' || sub === '/predict-parquet') { const r = fromMultipart(body); if (r.e) return bad([], r.e, 'value_error', 400); return predict(r.body, model); }
    if (/\/chat\/completions$|\/completion$/.test(sub)) return err(400, `${model} is a tabular model: it has no chat endpoint. Use /predict with rows of a table.`);
    return err(404, `No route ${sub} on ${model}: use /predict or /predict_parquet`);
  }

  window.RPT = { predict, bad, solve, tableOf, reason, route, fromMultipart, fnv, LIMITS };
})();
