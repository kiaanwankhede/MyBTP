/* SAP RPT-1 (sap-rpt-1-small / sap-rpt-1-large) on a foundation-models deployment of executable aicore-sap:
   POST <deployment>/predict           JSON: prediction_config.target_columns, index_column, rows (list of objects) or columns (object of lists)
   POST <deployment>/predict_parquet   multipart/form-data: file (parquet), prediction_config (JSON text), index_column, parse_data_types
   The practice model learns in context like RPT-1: the rows with known targets are the context, the rows with the placeholder
   are predicted from their nearest context rows (weighted vote for classification with a confidence, weighted mean with an
   interval for regression). A parquet file is read only if it is SAP's payment_transactions.parquet (RPT_DATA). */
'use strict';
(function () {
  const J = o => JSON.stringify(o);
  const err = (code, message) => [code, { error: { code: String(code), message } }];
  const fnv = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const LIMITS = { 'sap-rpt-1-small': { ctx: 2048, cols: 100, classes: 256 }, 'sap-rpt-1-large': { ctx: 8192, cols: 500, classes: 1023 }, 'sap-rpt-1.5-small': { ctx: 10000, cols: 200, classes: 512 }, 'sap-rpt-1.5-large': { ctx: 50000, cols: 500, classes: 1023 } };
  const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; if (typeof v === 'boolean' || v == null) return null; const s = String(v).trim(); if (!s || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s.replace(/,/g, ''))) return null; return parseFloat(s.replace(/,/g, '')); };
  const empty = v => v == null || v === '' || (typeof v === 'number' && isNaN(v)) || String(v).toLowerCase() === 'nan';

  // SAP's sample files, as rows of objects (the Excel and the parquet hold the same table)
  function sapRows(asText) { const D = window.RPT_DATA; if (!D) return null;
    return D.rows.map(r => Object.fromEntries(D.cols.map((c, i) => { let v = r[i]; if (asText && v != null) v = typeof v === 'boolean' ? (v ? 'True' : 'False') : String(v); if (v == null) v = asText ? '' : null; return [c, v]; }))); }
  function parquetRows(b64) { const D = window.RPT_DATA; if (!D || !b64) return null; if (fnv(b64) !== D.parquetHash) return null;
    // generate_parquet.py turned Days Late and Risk Score into strings
    return sapRows(false).map(r => Object.assign(r, { 'Days Late': String(r['Days Late']), 'Risk Score': String(r['Risk Score']) })); }

  function predict(body, model, opt = {}) {
    const b = body || {}; const pc = b.prediction_config || {}; const tc = pc.target_columns;
    if (!Array.isArray(tc) || !tc.length) return err(422, 'prediction_config.target_columns: at least one target column is required');
    if (tc.length > 10) return err(422, 'At most 10 target columns can be predicted in one call');
    for (const t of tc) { if (!t || !t.name) return err(422, 'Each target column needs a name');
      if (t.task_type != null && !['regression', 'classification'].includes(t.task_type)) return err(422, `target column ${t.name}: task_type must be "regression" or "classification", not "${t.task_type}"`); }
    let rows = b.rows;
    if (!rows && b.columns && typeof b.columns === 'object') { const ks = Object.keys(b.columns); const n = Math.max(0, ...ks.map(k => (b.columns[k] || []).length)); rows = Array.from({ length: n }, (_, i) => Object.fromEntries(ks.map(k => [k, (b.columns[k] || [])[i]]))); }
    if (!Array.isArray(rows) || !rows.length) return err(422, 'The request has no data: give rows (a list of objects) or columns (an object of lists)');
    const cols = [...new Set(rows.flatMap(r => Object.keys(r || {})))]; const lim = LIMITS[model] || LIMITS['sap-rpt-1-small'];
    if (cols.length > lim.cols) return err(422, `${cols.length} columns: ${model} accepts at most ${lim.cols}`);
    for (const t of tc) if (!cols.includes(t.name)) return err(422, `Target column "${t.name}" is not in the data. Columns: ${cols.slice(0, 30).join(', ')}`);
    const idx = b.index_column; if (idx && !cols.includes(idx)) return err(422, `index_column "${idx}" is not a column of the data`);
    const ph = t => t.prediction_placeholder ?? '[PREDICT]';
    const isQ = r => tc.some(t => String(r[t.name]) === String(ph(t)));
    const query = rows.filter(isQ); const ctx = rows.filter(r => !isQ(r) && tc.every(t => !empty(r[t.name])));
    if (!query.length) return err(422, `No prediction rows: no cell of the target columns holds the placeholder ${J(ph(tc[0]))}`);
    if (query.length > 128) return err(422, `${query.length} prediction rows: at most 128 per call`);
    if (!ctx.length) return err(422, 'No context rows: rows with known values in every target column teach the model the pattern');
    if (ctx.length > lim.ctx) return err(422, `${ctx.length} context rows: ${model} accepts at most ${lim.ctx}`);
    const parse = b.parse_data_types !== false && b.parse_data_types !== 'false';
    // task type: given, or regression when every context value is a number
    const tasks = tc.map(t => t.task_type || (ctx.every(r => num(r[t.name]) != null) ? 'regression' : 'classification'));
    for (let i = 0; i < tc.length; i++) { if (tasks[i] === 'regression' && ctx.some(r => num(r[tc[i].name]) == null)) return err(422, `Target column "${tc[i].name}" is a regression target but has non-numeric context values`);
      if (tasks[i] === 'classification') { const k = new Set(ctx.map(r => String(r[tc[i].name]))).size; if (k > lim.classes) return err(422, `Target column "${tc[i].name}" has ${k} classes: ${model} supports at most ${lim.classes}`); } }
    // features: every other column; numbers are compared scaled, text as equal / not equal; identifier-like text is left out
    const feats = cols.filter(c => c !== idx && !tc.some(t => t.name === c)).map(c => {
      const vals = ctx.map(r => r[c]).filter(v => !empty(v)); const nums = vals.map(v => typeof v === 'number' ? v : parse ? num(v) : null);
      const numeric = vals.length && nums.filter(x => x != null).length >= vals.length * 0.9;
      if (numeric) { const xs = nums.filter(x => x != null); const m = xs.reduce((a, x) => a + x, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length) || 1; return { c, numeric: true, sd }; }
      const distinct = new Set(vals.map(String)).size; return distinct > Math.max(20, vals.length * 0.6) ? null : { c, numeric: false };
    }).filter(Boolean);
    const val = (f, v) => empty(v) ? null : f.numeric ? (typeof v === 'number' ? v : parse ? num(v) : null) : String(v);
    const dist = (a, b2) => feats.reduce((s, f) => { const x = val(f, a[f.c]); const y = val(f, b2[f.c]); if (x == null || y == null) return s + 0.5; return s + (f.numeric ? Math.min(3, Math.abs(x - y) / f.sd) : (x === y ? 0 : 1)); }, 0) / Math.max(1, feats.length);
    const K = Math.min(opt.k || (/large/.test(model) ? 30 : 20), ctx.length);
    const q = (xs, p) => { const s = xs.slice().sort((a, c) => a - c); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
    const predictions = query.map(r => {
      const nb = ctx.map(c => ({ c, d: dist(r, c) })).sort((x, y) => x.d - y.d).slice(0, K).map(x => Object.assign(x, { w: 1 / (x.d + 0.05) }));
      const W = nb.reduce((a, x) => a + x.w, 0); const out = {};
      tc.forEach((t, i) => {
        if (tasks[i] === 'regression') { const ys = nb.map(x => num(x.c[t.name])); const mean = nb.reduce((a, x, j) => a + x.w * ys[j], 0) / W;
          out[t.name] = [{ confidence: null, confidence_interval: [+q(ys, 0.05).toFixed(2), +q(ys, 0.95).toFixed(2)], prediction: mean }]; }
        else { const votes = {}; nb.forEach(x => { const k = String(x.c[t.name]); votes[k] = (votes[k] || 0) + x.w; }); const ranked = Object.entries(votes).sort((a, c) => c[1] - a[1]);
          out[t.name] = ranked.slice(0, Math.max(1, Number(t.top_k || t.topK) || 1)).map(([v, w]) => ({ confidence: +(w / W).toFixed(2), confidence_interval: null, prediction: v })); }
      });
      if (idx) out[idx] = r[idx];
      return out;
    });
    const id = guid();
    if (window.PR && !opt.silent) PR.emit('rpt-predict', { model, rows: rows.length, query: query.length, ctx: ctx.length, targets: tc.map((t, i) => `${t.name}:${tasks[i]}`), index: idx || '', via: (window.AIC && AIC._via) || 'api', parquet: !!b._parquet });
    return [200, { id, metadata: { num_columns: cols.length, num_predictions: query.length * tc.length, num_query_rows: query.length, num_rows: rows.length }, predictions, status: { code: 0, message: 'ok' } }];
  }

  // a multipart body as the API Client and the SDKs send it: { __multipart: [{ name, value } | { name, file: { name, type, b64 } }] }
  function fromMultipart(body) {
    const parts = (body && body.__multipart) || null; if (!parts) return { e: 'Send the request as multipart/form-data with the parts file and prediction_config' };
    const get = n => parts.find(p => p.name === n); const f = get('file');
    if (!f || !f.file) return { e: 'The part "file" (the parquet file) is missing' };
    let cfg = get('prediction_config') || get('body'); if (!cfg) return { e: 'The part "prediction_config" (JSON) is missing' };
    let pc; try { pc = typeof cfg.value === 'string' ? JSON.parse(cfg.value) : cfg.value; } catch (e) { return { e: 'prediction_config is not valid JSON' }; }
    if (pc && pc.prediction_config) { const whole = pc; pc = whole.prediction_config; if (whole.index_column && !get('index_column')) parts.push({ name: 'index_column', value: whole.index_column }); }
    if (!/\.parquet$/i.test(f.file.name || '') && !/parquet/.test(f.file.type || '')) return { e: `The file ${f.file.name || ''} is not a parquet file` };
    const rows = parquetRows(f.file.b64);
    if (!rows) return { e: `Could not read ${f.file.name}: MyBTP's practice model reads only SAP's payment_transactions.parquet of the RPT-1 tutorial (with a real deployment any parquet file works)` };
    return { body: { prediction_config: pc, index_column: (get('index_column') || {}).value, parse_data_types: (get('parse_data_types') || {}).value, rows, _parquet: true } };
  }

  // the route on the deployment URL
  function route(d, c, method, sub, body) {
    const model = (c.params || {}).modelName || 'sap-rpt-1-small';
    if (method !== 'POST') return err(405, 'Method not allowed: use POST');
    if (sub === '/predict') { if (body && body.__multipart) return err(415, 'Send /predict a JSON body; files go to /predict_parquet'); return predict(body, model); }
    if (sub === '/predict_parquet' || sub === '/predict-parquet') { const r = fromMultipart(body); if (r.e) return err(400, r.e); return predict(r.body, model); }
    if (/\/chat\/completions$|\/completion$/.test(sub)) return err(400, `${model} is a tabular model: it has no chat endpoint. Use /predict with rows of a table.`);
    return err(404, `No route ${sub} on ${model}: use /predict or /predict_parquet`);
  }

  window.RPT = { predict, route, fromMultipart, sapRows, parquetRows, fnv };
})();
