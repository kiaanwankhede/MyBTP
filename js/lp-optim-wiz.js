/* SAP AI Launchpad Optimizations: the full-page wizards "Create Evaluation Job", "Create a new Optimization Job" and the custom metric
   evaluator wizard. Sources: tutorial screenshots of every step (ai-core-genaihub-evaluation image_ail_26, 27, 29, 40;
   ai-core-genaihub-prompt-optimization image_ail05-08), SAP Help "Create an Evaluation", "Create a Prompt Optimization",
   "Create a Custom Metric Evaluator" and the custom metric JSON structure of the comprehensive evaluation tutorial. */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui; const P = LP.op;
  const STEPS = { evaluation: ['Select Test Input', 'Select Metrics', 'Additional Configurations', 'Review'], optimization: ['Select Test Input', 'Select Metric', 'Additional Configurations', 'Review'], metric: ['General Information', 'Metric Configuration', 'Review'] };
  const TITLE = { evaluation: 'Create Evaluation Job', optimization: 'Create a new Optimization Job', metric: 'Create Metric Evaluator' };
  const usable = m => m.provider !== '?' && m.orch && m.caps.includes('Text Generation') && !m.deprecated;
  const optOk = m => !/mistral|deepseek/i.test(m.id);
  const W = () => U.ow;

  function fresh(kind, preset) {
    const from = U.owFrom; U.owFrom = null;
    const j = from && from.job ? P.jobById(from.job) : null;
    if (kind === 'evaluation') {
      const v = { mode: 'pm', tpl: '', tplVersion: '', models: [], ocs: [], ds: '', ftype: 'csv', file: '', samples: '', metrics: [], reps: 1, maps: [{ tv: 'prompt', tn: '', ds: 'data', da: '' }], mapMode: 'list', mapJson: '', tags: [{ k: '', v: '' }] };
      if (j) { Object.assign(v, JSON.parse(JSON.stringify(j.cfg))); if (!v.maps.length) v.maps = [{ tv: 'prompt', tn: '', ds: 'data', da: '' }]; if (!v.tags.length) v.tags = [{ k: '', v: '' }]; delete v.runName; }
      return { kind, step: 0, max: j ? 3 : 0, v, errs: {}, mf: { scen: '', llm: false, comp: false, imp: false, sys: false, hide: false }, mq: '' };
    }
    if (kind === 'optimization') {
      const v = { tpl: '', tplVersion: '', origin: '', targets: [], ds: '', split: 'single', ftype: 'json', file: '', testFile: '', metric: '', maps: [], varMaps: [blankMap()], mapMode: 'list', mapJson: '', fewshot: false };
      if (j) { Object.assign(v, JSON.parse(JSON.stringify(j.cfg))); v.split = v.testFile ? 'files' : 'single'; v.varMaps = (v.varMaps || []).map(x => Object.assign(blankMap(), x)); if (!v.varMaps.length) v.varMaps = [blankMap()]; }
      if (preset && preset.tplTid) { const t = LP.templates().find(x => x.tid === preset.tplTid); if (t) { v.tpl = t.name; v.tplVersion = t.version; v.origin = t.model || ''; } }
      return { kind, step: 0, max: j ? 3 : 0, v, errs: {}, mf: { scen: P.SC_O, llm: false, comp: false, imp: false, sys: false, hide: false }, mq: '' };
    }
    const m = from && from.metric ? P.metById(from.metric) : null; const df = (m && m.def) || {};
    const bump = ver => { const p = String(ver).split('.').map(Number); p[2] = (p[2] || 0) + 1; return p.join('.'); };
    const v = { scen: m ? m.scenario : P.SC_E, name: m ? (from.edit ? m.name : `${m.name}_copy`) : '', version: m ? (from.edit ? bump(P.metrics().filter(x => x.name === m.name).map(x => x.version).sort().pop()) : '0.0.1') : '0.0.1', desc: m ? m.desc : '', type: df.type || 'structured', method: 'LLM-as-a-judge',
      props: (df.props || ['prompt', 'response']).slice(), model: m && m.model ? `${m.model.name}@${m.model.version}` : `${P.JUDGE.name}@${P.JUDGE.version}`, temperature: m && m.model ? m.model.params.temperature : 0, max_tokens: m && m.model ? m.model.params.max_tokens : 1000,
      task: df.task || '', definition: df.definition || '', criteria: df.criteria || '', outType: df.outType || 'numeric', rubric: (df.rubric || [{ rating: 5, rule: '' }, { rating: 1, rule: '' }]).map(x => Object.assign({}, x)), steps: (df.steps || []).slice(), examples: (df.examples || []).map(x => Object.assign({}, x)) };
    return { kind, step: 0, max: m ? 2 : 0, v, errs: {}, edit: !!(m && from.edit), lock: m && from.edit ? m.name : null };
  }

  LP.opWizard = (kind, preset) => {
    if (!W() || W().kind !== kind || preset) U.ow = fresh(kind, preset);
    const w = W(); const steps = STEPS[kind]; const last = steps.length - 1;
    const bar = `<div class="op-wbar">${steps.map((s, i) => `${i ? `<span class="op-wl ${i <= w.max ? 'on' : ''}"></span>` : ''}<div class="op-ws ${i === w.step ? 'cur' : i <= w.max ? 'done' : ''}" ${i <= w.max && i !== w.step ? `tabindex="0" data-cb="${cb(() => goStep(i))}"` : ''}><span class="n">${i + 1}</span><span class="t">${s}</span></div>`).join('')}</div>`;
    const body = kind === 'evaluation' ? [evStep1, metricStep, evStep3, evReview][w.step]() : kind === 'optimization' ? [opStep1, metricStep, opStep3, opReview][w.step]() : [mtStep1, mtStep2, mtReview][w.step]();
    const title = w.edit ? 'Edit Metric Evaluator' : TITLE[kind];
    const html = `<div class="lp-head op-whead">${crumbs(P.CR.concat({ label: title }))}${bar}</div>
      <div class="lp-body op-wbody" id="opWbody">${body}</div>
      <div class="op-wfoot">${w.step ? `<ui5-button design="Transparent" class="op-wprev" data-cb="${cb(() => goStep(w.step - 1))}">Previous</ui5-button>` : ''}
        <ui5-button design="Emphasized" class="op-wnext" data-cb="${cb(() => next())}">${w.step === last ? (w.edit ? 'Save' : 'Create') : w.step === last - 1 ? 'Review' : 'Next'}</ui5-button>
        <ui5-button design="Transparent" class="op-wcancel" data-cb="${cb(() => { U.ow = null; go(L(kind === 'metric' ? 'optimizations?tab=metrics' : 'optimizations')); })}">Cancel</ui5-button></div>`;
    return { full: true, cls: 'lp-page op-page op-wpage', html, after: () => { wire(); const b = $('#opWbody'); if (b && w._top) { b.scrollTop = 0; w._top = false; } } };
  };
  const goStep = i => { const w = W(); w.step = i; w.max = Math.max(w.max, i); w.errs = {}; w._top = true; render(); };
  function next() {
    const w = W(); const steps = STEPS[w.kind]; const err = validate(w);
    w.errs = err; if (Object.keys(err).length) { render(); const f = $('[value-state="Negative"], .op-werr'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center' }); return; }
    if (w.step < steps.length - 1) { goStep(w.step + 1); return; }
    create(w);
  }

  /* ---------- form helpers (label column on the left, as in the screenshots) ---------- */
  const row = (label, inner, req, info, err) => `<div class="op-frow ${err ? 'bad' : ''}"><ui5-label show-colon ${req ? 'required' : ''} wrapping-type="Normal">${label}</ui5-label><div class="op-fin">${inner}${info ? `<ui5-icon name="information" interactive class="op-info" title="${esc(info)}"></ui5-icon>` : '<span class="op-isp"></span>'}</div>${err ? `<div class="op-ferr">${esc(err)}</div>` : ''}</div>`;
  const vs = e => e ? 'value-state="Negative"' : '';
  const vh = (cls, value, ph, err, label) => `<ui5-input class="${cls} op-vh" value="${esc(value)}" placeholder="${esc(ph)}" ${vs(err)} accessible-name="${esc(label)}"><ui5-icon slot="icon" name="value-help" interactive></ui5-icon></ui5-input>`;
  const sec = (title, desc, right) => `<div class="op-wsh"><b>${title}</b><span class="grow"></span>${right || ''}</div>${desc ? `<p class="op-wd">${desc}</p>` : ''}`;
  const h = (n, t, sub) => `<h2 class="op-wh">${n}. ${t}</h2>${sub ? `<p class="op-wsub">${sub}</p>` : ''}`;
  const tplName = v => v.tpl ? v.tpl : '';
  const dsArt = v => P.artById(v.ds);
  const fileInfo = v => { const a = dsArt(v); return a && (a.files || []).find(f => f.path === v.file); };

  // generic value help table: single or multiple selection with search
  function pick(o) {
    let q = ''; const sel = new Set(o.selected || []);
    const { d, close } = dialogShell(o.title, 'xl'); d.classList.add('lp-dlg', 'op-pick');
    const draw = () => {
      const rows = o.rows.filter(r => !q || r.text.toLowerCase().includes(q));
      $('.cnt', d).textContent = `${o.noun} (${rows.length})`;
      $('.tb', d).innerHTML = rows.map(r => `<tr data-id="${esc(r.id)}" tabindex="0" class="${sel.has(r.id) ? 'sel' : ''} ${r.off ? 'off' : ''}" ${r.off ? `title="${esc(r.off)}"` : ''}>${o.multi ? `<td class="ck"><ui5-checkbox ${sel.has(r.id) ? 'checked' : ''} ${r.off ? 'disabled' : ''} accessible-name="Select"></ui5-checkbox></td>` : ''}${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')
        || `<tr class="none"><td colspan="${o.cols.length + 1}">${o.empty || 'No items.'}</td></tr>`;
      $$('.tb tr[data-id]', d).forEach(tr => tr.addEventListener('click', () => { const id = tr.dataset.id; const r = o.rows.find(x => x.id === id); if (r.off) return;
        if (!o.multi) { close(); o.onOk([id]); return; }
        if (sel.has(id)) sel.delete(id); else { if (o.max && sel.size >= o.max) { toast(`A maximum of ${o.max} can be selected`); draw(); return; } sel.add(id); } draw(); upd(); }));
    };
    const upd = () => { const ok = $('.ok', d); if (ok) ok.textContent = `OK${sel.size ? ` (${sel.size})` : ''}`; };
    d.innerHTML = `<div class="dlg-content">${o.note ? `<ui5-message-strip design="Information" hide-close-button class="op-pnote">${o.note}</ui5-message-strip>` : ''}<div class="lp-tplbar"><b class="cnt"></b><span class="grow"></span>${o.extra || ''}<ui5-input class="lp-search" placeholder="Search" show-clear-icon accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <table class="cs-vars lp-tpltab op-ptab"><thead><tr>${o.multi ? '<th class="ck"></th>' : ''}${o.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody class="tb"></tbody></table></div>
      <div slot="footer" class="dlg-foot">${o.multi ? '<ui5-button design="Emphasized" class="ok">OK</ui5-button>' : ''}<ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    const s = $('ui5-input', d); s.addEventListener('input', () => { q = s.value.toLowerCase(); draw(); });
    if (o.multi) $('.ok', d).addEventListener('click', () => { close(); o.onOk([...sel]); });
    $('.no', d).addEventListener('click', close);
    const ex = $('.op-pextra', d); if (ex) ex.addEventListener('click', () => { close(); o.onExtra(); });
    draw(); upd();
  }
  const modelRows = filter => MODELS.filter(usable).map(m => ({ id: m.key, text: `${m.label} ${m.id} ${m.provider}`, off: filter && !filter(m) ? 'Not supported for prompt optimization' : '', cells: [`<b>${esc(m.label)}</b><div class="op-sub">${esc(m.id)}</div>`, esc(m.provider), esc(m.version), esc(m.hosting)] }));
  const pickModels = (title, selected, onOk, o) => pick(Object.assign({ title, noun: 'Models', multi: true, selected, cols: ['Model', 'Provider', 'Version', 'Hosting'], rows: modelRows(o && o.filter), onOk }, o));
  const pickDataset = (scen, onOk) => pick({ title: 'Select Dataset', noun: 'Datasets', cols: ['Name / ID', 'Description', 'Scenario', 'URL', 'Created On'], empty: `No dataset artifacts for ${scen}. Choose Add Artifact to register one.`,
    rows: P.arts().filter(x => x.kind === 'dataset' && x.scenario === scen).map(x => ({ id: x.id, text: `${x.name} ${x.id} ${x.desc}`, cells: [`<b>${esc(x.name)}</b><div class="op-sub">${esc(x.id)}</div>`, esc(x.desc || ''), esc(x.scenario), `<span class="mono-ish">${esc(x.url)}</span>`, esc(LP.ts(x.created))] })),
    extra: '<ui5-button class="op-pextra" icon="add">Add Artifact</ui5-button>', onExtra: () => LP.opAddArtifact(), onOk: ids => onOk(ids[0]) });
  const pickTpl = onOk => LP.pickTemplate(t => onOk(t));

  /* ---------- Evaluation step 1 (screenshot image_ail_26) ---------- */
  function evStep1() {
    const w = W(); const v = w.v; const e = w.errs; const fi = fileInfo(v); const ds = dsArt(v);
    const seg = `<ui5-segmented-button class="ev-mode" accessible-name="Runs"><ui5-segmented-button-item data-v="oc" ${v.mode === 'oc' ? 'selected' : ''}>Orchestration Configuration</ui5-segmented-button-item><ui5-segmented-button-item data-v="pm" ${v.mode === 'pm' ? 'selected' : ''}>Prompt and Model</ui5-segmented-button-item></ui5-segmented-button>`;
    const runs = v.mode === 'pm' ? `<p class="op-wd">Select a prompt and set of models to evaluate.</p>
        ${row('Select Prompt Template', vh('ev-tpl', v.tpl ? `${v.tpl}` : '', 'Select a prompt template', e.tpl, 'Select Prompt Template'), true, '', e.tpl)}
        ${row('Select Models', vh('ev-models', v.models.map(P.mLabel).join(','), 'Select models', e.models, 'Select Models'), true, 'One run is created for each model. Select two or more models to compare them.', e.models)}`
      : `<p class="op-wd">Select one or more orchestration configurations to evaluate.</p>
        ${row('Orchestration Configurations', `<ui5-multi-input class="ev-ocs op-vh" show-value-help-icon placeholder="${v.ocs.length ? '' : 'Select orchestration configurations'}" ${vs(e.ocs)} accessible-name="Orchestration Configurations">${v.ocs.map(k => `<ui5-token slot="tokens" text="${esc(k.split('@')[0])}" data-k="${esc(k)}"></ui5-token>`).join('')}</ui5-multi-input>`, true, 'One run is created for each orchestration configuration.', e.ocs)}`;
    return `${h(1, 'Select Test Input', 'Configure your runs and select a test dataset.')}
      ${sec('Runs', '', seg)}${runs}
      ${sec('Test Dataset', 'Select a test dataset artifact for the selected runs. Your test dataset must contain variable values and can also include ground truth references.')}
      ${row('Select Dataset', vh('ev-ds', ds ? ds.name : '', 'Select a dataset', e.ds, 'Select Dataset'), true, '', e.ds)}
      ${row('File Type', `<ui5-segmented-button class="ev-ft" accessible-name="File Type"><ui5-segmented-button-item data-v="csv" ${v.ftype === 'csv' ? 'selected' : ''}>CSV</ui5-segmented-button-item><ui5-segmented-button-item data-v="json" ${v.ftype === 'json' ? 'selected' : ''}>JSON</ui5-segmented-button-item></ui5-segmented-button>`, true)}
      ${row('Dataset File', `<ui5-input class="ev-file" value="${esc(v.file)}" placeholder="Enter the path of the file" show-suggestions ${vs(e.file)} accessible-name="Dataset File">${ds ? ds.files.map(f => `<ui5-suggestion-item text="${esc(f.path)}" additional-text="${f.rows} records"></ui5-suggestion-item>`).join('') : ''}</ui5-input>`, true, 'The path of the test data file relative to the URL of the dataset artifact, for example testdata/medicalqna_dataset.csv.', e.file)}
      ${fi ? `<div class="op-fhint">${fi.rows} records, columns: ${esc(fi.cols.join(', '))}</div>` : ''}
      ${row('Number of test samples', `<ui5-input class="ev-n" type="Number" value="${esc(v.samples)}" placeholder="All records" ${vs(e.samples)} accessible-name="Number of test samples"></ui5-input>`, false, 'How many records of the file are used. Leave empty to use all of them.', e.samples)}`;
  }
  /* ---------- metric step (screenshots image_27 and image_ail06): filters, search, cards ---------- */
  function metricStep() {
    const w = W(); const v = w.v; const opt = w.kind === 'optimization';
    const base = P.metrics().filter(m => m.scenario === (opt ? P.SC_O : P.SC_E)); const list = LP.opMFilter(base, w.mf, w.mq);
    const sel = (opt ? [v.metric] : v.metrics).map(n => (P.metByName(n, null, opt ? P.SC_O : P.SC_E) || {}).id).filter(Boolean);
    return `${h(2, opt ? 'Select Metric' : 'Select Metrics', opt ? 'Select an optimizer metric to evaluate the optimization results.' : 'Select the metrics to be calculated in this evaluation.')}
      ${w.errs.metrics ? `<ui5-message-strip design="Negative" hide-close-button class="op-werr">${esc(w.errs.metrics)}</ui5-message-strip>` : ''}
      <div class="op-mwrap ${w.mf.hide ? 'nof' : ''}">${LP.opFilterPanel(w.mf, [opt ? P.SC_O : P.SC_E])}
        <div class="op-mright"><div class="op-mbar"><h2>Metric Evaluators (${list.length})${opt ? '' : `<span class="op-msel">${sel.length} selected</span>`}</h2><span class="grow"></span><ui5-input class="op-wmq" placeholder="Search" value="${esc(w.mq)}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button icon="${w.mf.hide ? 'show' : 'hide'}" tooltip="${w.mf.hide ? 'Show Filters' : 'Hide Filters'}" class="mf-hide"></ui5-button></div>
        <div class="op-mcards pick">${LP.opMetricCards(list, { check: !opt, single: opt, sel })}</div></div></div>`;
  }
  /* ---------- variable mappings as a list or as JSON (screenshot image_29) ----------
     An evaluation maps "prompt/<variable>" and "<metric>/<variable>" to "data/<column>"; an optimization maps the variables of
     the prompt template to columns, both without a prefix (SAP Help "Variable Mapping" of both kinds). */
  const MAPS = { evaluation: { list: 'maps', ph: '{ "prompt/question": "data/question" }' }, optimization: { list: 'varMaps', ph: '{ "user_query": "input_text" }' } };
  const blankMap = () => ({ tv: 'prompt', tn: '', ds: 'data', da: '' });
  function mapEditor() {
    const w = W(); const v = w.v; const e = w.errs; const ev = w.kind === 'evaluation'; const list = v[MAPS[w.kind].list]; const cols = (fileInfo(v) || { cols: [] }).cols; w.lm = w.lm || false;
    const kinds = m => [...new Set(['prompt', 'metric', 'all_metrics', ...v.metrics.map(n => P.metByName(n)).filter(y => y && y.vars.length).map(y => LP.ev.slug(y.name)), m.tv])];
    const maps = v.mapMode === 'json' ? `<ui5-textarea class="ev-mjson" rows="6" value="${esc(v.mapJson)}" placeholder='${MAPS[w.kind].ph}' ${vs(e.maps)} accessible-name="Variable Mappings JSON"></ui5-textarea>${e.maps ? `<div class="op-ferr">${esc(e.maps)}</div>` : ''}`
      : `<table class="op-mtab"><thead><tr><th>Target Variable</th><th>Data Source</th><th></th></tr></thead><tbody>${list.map((m, i) => `<tr data-i="${i}"><td><div class="op-pair">${ev ? `<ui5-select class="ev-tv" accessible-name="Target Variable type">${kinds(m).map(k => `<ui5-option value="${esc(k)}" ${m.tv === k ? 'selected' : ''}>${esc(k)}</ui5-option>`).join('')}</ui5-select>` : ''}<ui5-input class="ev-tn" value="${esc(m.tn)}" placeholder="Enter variable name" accessible-name="Target variable name"></ui5-input></div></td>
          <td><div class="op-pair">${ev ? '<ui5-select disabled accessible-name="Data Source type"><ui5-option selected>data</ui5-option></ui5-select>' : ''}<ui5-input class="ev-da" value="${esc(m.da)}" placeholder="Enter data attribute" accessible-name="Data attribute" ${cols.length ? 'show-suggestions' : ''}>${cols.map(c => `<ui5-suggestion-item text="${esc(c)}"></ui5-suggestion-item>`).join('')}</ui5-input></div></td>
          <td class="x"><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="ev-mdel" ${list.length < 2 && !m.tn && !m.da ? 'disabled' : ''}></ui5-button></td></tr>`).join('')}</tbody></table>${e.maps ? `<div class="op-ferr">${esc(e.maps)}</div>` : ''}`;
    return `${sec('Variable Mappings', '', `<ui5-button design="Transparent" icon="add" tooltip="Add Mapping" class="ev-madd" ${v.mapMode === 'json' ? 'disabled' : ''}></ui5-button><ui5-segmented-button class="ev-mm" accessible-name="Mapping view"><ui5-segmented-button-item data-v="json" ${v.mapMode === 'json' ? 'selected' : ''}>JSON</ui5-segmented-button-item><ui5-segmented-button-item data-v="list" ${v.mapMode === 'list' ? 'selected' : ''}>List</ui5-segmented-button-item></ui5-segmented-button>`)}
      <p class="op-wd dark ${w.lm ? '' : 'clamp'}">${ev ? 'When prompt and metric evaluator variable names are mismatched from the dataset, relate them by applying variable mappings. Variable mappings are key-value pairs in JSON format. The following keywords are available: <b>prompt/&lt;variable&gt;</b> for a variable of the prompt template, <b>metric/&lt;variable&gt;</b> for a variable of a metric evaluator (for example metric/reference; <b>all_metrics/reference</b> means the same, and the name of a metric limits the mapping to this metric), and <b>data/&lt;column&gt;</b> for a column of the dataset. Example: { "prompt/ticket": "data/ticket_text" }.' : 'When a variable of the baseline prompt has another name than the attribute in the dataset, relate them by applying variable mappings. Variable mappings are key-value pairs in JSON format: the variable of the prompt template, then the attribute of the dataset. Names that are the same need no mapping. Example: { "user_query": "input_text" }.'}</p>
      <ui5-link class="ev-lm">${w.lm ? 'Show Less' : 'Learn More'}</ui5-link>${maps}`;
  }
  // the mapping of the form as the JSON object of the configuration, and back
  const mapObj = v => Object.fromEntries((v.maps || []).filter(m => m.tn.trim() && m.da.trim()).map(m => [`${m.tv}/${m.tn.trim()}`, `data/${m.da.trim()}`]));
  const varObj = v => Object.fromEntries((v.varMaps || []).filter(m => m.tn.trim() && m.da.trim()).map(m => [m.tn.trim(), m.da.trim()]));
  function checkMaps(w) {
    const v = w.v; const k = MAPS[w.kind]; const ev = w.kind === 'evaluation';
    if (v.mapMode !== 'json') return v[k.list].some(m => !m.tn.trim() !== !m.da.trim()) ? 'Fill in both the target variable and the data attribute of each mapping, or delete the row' : '';
    try {
      const o = JSON.parse(v.mapJson || '{}'); if (typeof o !== 'object' || Array.isArray(o)) throw 0;
      const l = Object.entries(o).map(([key, val]) => ev ? { tv: key.split('/')[0], tn: key.split('/').slice(1).join('/'), ds: 'data', da: String(val).replace(/^data\//, '') } : { tv: 'prompt', tn: key, ds: 'data', da: String(val) }); v[k.list] = l.length ? l : [blankMap()]; return '';
    } catch (x) { return `Enter a JSON object, for example ${k.ph}`; }
  }

  /* ---------- Evaluation step 3 (screenshot image_29) ---------- */
  function evStep3() {
    const w = W(); const v = w.v; const e = w.errs; const dep = LP.orchDeployment();
    return `${h(3, 'Additional Configurations')}
      <div class="op-wsh plain"><b>Number of repetitions</b></div>
      ${row('Repetitions', `<ui5-step-input class="ev-reps" value="${v.reps}" min="1" max="10" accessible-name="Repetitions"></ui5-step-input>`, false, 'Each test sample is sent this many times; LLM answers vary, so repetitions make the scores more stable.')}
      <div class="op-wsh plain"><b>Orchestration Inference Endpoint</b></div><p class="op-wd">Select an orchestration deployment</p>
      ${row('Orchestration Deployment', `<ui5-input readonly value="${esc(dep ? dep.id : '')}" placeholder="No running orchestration deployment" ${vs(e.dep)} accessible-name="Orchestration Deployment"></ui5-input>`, false, 'The evaluation calls the models through the orchestration deployment of this resource group.', e.dep)}
      ${mapEditor()}
      ${sec(`Tags (${v.tags.filter(t => t.k.trim()).length})`, '', '<ui5-button design="Transparent" icon="add" tooltip="Add Tag" class="ev-tadd"></ui5-button>')}<p class="op-wd">Tags will apply to all runs in the job.</p>
      <table class="op-mtab tags"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${v.tags.map((t, i) => `<tr data-i="${i}"><td><ui5-input class="ev-tk" value="${esc(t.k)}" placeholder="Enter key" accessible-name="Tag key"></ui5-input></td><td><ui5-input class="ev-tval" value="${esc(t.v)}" placeholder="Enter value" accessible-name="Tag value"></ui5-input></td><td class="x"><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="ev-tdel"></ui5-button></td></tr>`).join('')}</tbody></table>`;
  }
  const rv = (k, val) => `<div class="op-rrow"><div class="k">${esc(k)}:</div><div class="v">${val}</div></div>`;
  const rsec = (n, title, step, inner) => `<div class="op-rsh"><b>${n}.${title}</b><span class="grow"></span><ui5-link data-cb="${cb(() => goStep(step))}">Edit</ui5-link></div><div class="op-rbody">${inner}</div>`;
  function evReview() {
    const v = W().v; const ds = dsArt(v); const mets = v.metrics.map(n => P.metByName(n)).filter(Boolean); const dep = LP.orchDeployment(); const SM = (U.opRvSM = U.opRvSM || {});
    return `${h(4, 'Review')}
      ${rsec(1, 'Selected Test Input', 0, (v.mode === 'pm' ? rv('Selected Prompt Template', esc(v.tpl)) + rv('Models', esc(v.models.map(P.mLabel).join(','))) : rv('Orchestration Configurations', esc(v.ocs.map(x => x.replace('@', ' ')).join(', '))))
        + rv('Test Dataset', esc(ds ? ds.name : '')) + rv('File Type', v.ftype) + rv('Dataset File', esc(v.file)) + rv('Number of test samples', esc(v.samples || 'All')))}
      ${rsec(2, 'Selected Metrics', 1, `<div class="op-rtt"><b>Metrics (${mets.length})</b></div><table class="pm-tab op-tab op-rmt"><thead><tr><th>Evaluator</th><th>Description</th></tr></thead><tbody>${mets.map(m => `<tr><td>${esc(P.metKey(m))}</td><td><div class="op-rdesc ${SM[m.id] ? 'full' : ''}">${esc(m.desc)}</div>${m.desc.length > 110 ? `<ui5-link data-cb="${cb(() => { SM[m.id] = !SM[m.id]; render(); })}">${SM[m.id] ? 'Show Less' : 'Show More'}</ui5-link>` : ''}</td></tr>`).join('')}</tbody></table>`)}
      ${rsec(3, 'Additional Configurations', 2, rv('Repetitions', v.reps) + rv('Orchestration Deployment', esc(dep ? dep.id : '-')) + rv('Variable Mappings', esc(JSON.stringify(mapObj(v)) === '{}' ? '-' : JSON.stringify(mapObj(v)))) + rv('Tags', esc(v.tags.filter(t => t.k.trim()).map(t => `${t.k}: ${t.v}`).join(', ') || '-')))}`;
  }

  /* ---------- Prompt optimization (screenshots image_ail05, 07, 08) ---------- */
  function opStep1() {
    const w = W(); const v = w.v; const e = w.errs; const ds = dsArt(v); const fi = fileInfo(v); const two = v.split === 'files';
    const fileIn = (cls, val, name, err) => `<ui5-input class="${cls}" value="${esc(val)}" placeholder="Enter the path of the file" show-suggestions ${vs(err)} accessible-name="${name}">${ds ? ds.files.map(f => `<ui5-suggestion-item text="${esc(f.path)}" additional-text="${f.rows} records"></ui5-suggestion-item>`).join('') : ''}</ui5-input>`;
    return `${h(1, 'Select Test Input', 'Select your baseline input, one or more target models to optimize and a dataset to run the job.')}
      ${sec('Baseline Run', 'Select a baseline prompt optimize. Optionally, select an origin model to establish a baseline score for comparison.')}
      ${row('Baseline Prompt', vh('op-tpl', v.tpl, 'Select a prompt template', e.tpl, 'Baseline Prompt'), true, '', e.tpl)}
      ${row('Origin Model', `<ui5-input class="op-origin op-vh" value="${esc(v.origin ? P.mLabel(v.origin) : '')}" placeholder="Select a model" accessible-name="Origin Model" ${v.origin ? 'show-clear-icon' : ''}><ui5-icon slot="icon" name="value-help" interactive></ui5-icon></ui5-input>`)}
      ${sec(`Target Models (${v.targets.length})`, 'Select one or more target models to optimise your baseline prompt. A maximum of 4 target models can be selected.')}
      ${row('Selected Models', `<ui5-multi-input class="op-targets" show-value-help-icon placeholder="${v.targets.length ? '' : 'Select target models'}" ${vs(e.targets)} accessible-name="Selected Models">${v.targets.map(k => `<ui5-token slot="tokens" text="${esc(P.mLabel(k))}" data-k="${esc(k)}"></ui5-token>`).join('')}</ui5-multi-input>`, true, '', e.targets)}
      ${sec('Dataset', 'Select a dataset artifact to run the optimization job. Your dataset must contain template variable values and ground truth references. Click the link to <ui5-link class="op-dlm">Learn More.</ui5-link>')}
      ${w.dlm ? '<ui5-message-strip design="Information" class="op-dlms" hide-close-button>The dataset is a JSON or CSV file with 25 to 200 examples. Each example holds a value for every variable of the baseline prompt template, and an <b>answer</b> (or <b>reference</b>) with the expected answer (for JSON_Match, the expected JSON). With a single dataset, the optimizer uses part of the examples to rewrite the prompt and the rest to score it. With separate files you decide which examples are kept for the score: at least 25 for the training and one for the test, together not more than 200.</ui5-message-strip>' : ''}
      ${row('Dataset Split Type', `<ui5-segmented-button class="op-split" accessible-name="Dataset Split Type"><ui5-segmented-button-item data-v="single" ${two ? '' : 'selected'}>Single Dataset</ui5-segmented-button-item><ui5-segmented-button-item data-v="files" ${two ? 'selected' : ''}>Train and Test Datasets</ui5-segmented-button-item></ui5-segmented-button>`, true, 'Single Dataset: the job splits the file into a training part and a test part. Train and Test Datasets: you give one file for each.')}
      ${row('Select Dataset', vh('op-ds', ds ? ds.name : '', 'Select a dataset', e.ds, 'Select Dataset'), true, '', e.ds)}
      ${row('File Type', `<ui5-segmented-button class="op-ft" accessible-name="File Type"><ui5-segmented-button-item data-v="csv" ${v.ftype === 'csv' ? 'selected' : ''}>CSV</ui5-segmented-button-item><ui5-segmented-button-item data-v="json" ${v.ftype === 'json' ? 'selected' : ''}>JSON</ui5-segmented-button-item></ui5-segmented-button>`, true)}
      ${row(two ? 'Training Dataset File' : 'Dataset File', fileIn('op-file', v.file, two ? 'Training Dataset File' : 'Dataset File', e.file), true, 'The path of the file relative to the URL of the dataset artifact, for example facility-train.json.', e.file)}
      ${fi ? `<div class="op-fhint">${fi.rows} records, columns: ${esc(fi.cols.join(', '))}</div>` : ''}
      ${two ? row('Test Dataset File', fileIn('op-tfile', v.testFile, 'Test Dataset File', e.testFile), true, 'The examples that the optimizer never sees. The scores come from this file.', e.testFile) : ''}`;
  }
  // Auto Generate: <template>-<model> with the first version that is not taken in the prompt registry
  const freeVer = n => { let i = 1; while ((ai().templates || []).some(t => t.name === n && t.version === `0.0.${i}`)) i++; return `0.0.${i}`; };
  const autoMaps = v => v.targets.map(k => { const old = v.maps.find(m => m.target === k); const n = `${v.tpl}-${model(k).id.replace(/\./g, '_')}`; return old || { target: k, name: n, version: freeVer(n) }; });
  function opStep3() {
    const w = W(); const v = w.v; const e = w.errs; v.maps = autoMaps(v);
    return `${h(3, 'Additional Configurations')}
      ${sec('Target Output Mapping', 'Enter names for optimized target outputs to store the optimization results in registry in addition to the object store. All outputs are saved as an artifact by default. A optimization run will be created for each target model.', `<ui5-link class="op-auto">Auto Generate</ui5-link>`)}
      <table class="op-mtab op-tom"><thead><tr><th>Target Model</th><th>Adapted Prompt Template Name</th><th>Version</th></tr></thead><tbody>${v.maps.map((m, i) => `<tr data-i="${i}"><td>${esc(P.mLabel(m.target))}</td><td><ui5-input class="op-mn" value="${esc(m.name)}" ${vs(e['n' + i])} accessible-name="Adapted Prompt Template Name">${e['n' + i] ? `<div slot="valueStateMessage">${esc(e['n' + i])}</div>` : ''}</ui5-input></td><td><ui5-input class="op-mv" value="${esc(m.version)}" ${vs(e['v' + i])} accessible-name="Version">${e['v' + i] ? `<div slot="valueStateMessage">${esc(e['v' + i])}</div>` : ''}</ui5-input></td></tr>`).join('')}</tbody></table>${Object.keys(e).filter(k => /^[nv]\d+$/.test(k) && e[k]).map(k => `<div class="op-ferr blk">${esc(P.mLabel(v.maps[+k.slice(1)].target))}: ${esc(e[k])}</div>`).join('')}
      ${mapEditor()}
      ${sec('Advanced Settings')}
      <div class="op-fs"><ui5-label show-colon>Enable Few-shot Prompting</ui5-label><ui5-switch class="op-few" ${v.fewshot ? 'checked' : ''} accessible-name="Enable Few-shot Prompting"></ui5-switch><ui5-icon name="information" interactive class="op-info" title="The optimizer adds examples from your dataset to the adapted prompt (few-shot prompting). This often raises the score but makes every request longer."></ui5-icon></div>`;
  }
  function opReview() {
    const v = W().v; const ds = dsArt(v); const m = P.metByName(v.metric, null, P.SC_O) || {}; const url = f => esc(ds ? `${ds.url.replace(/\/$/, '')}/${f}` : f); const two = v.split === 'files';
    return `${h(4, 'Review')}<ui5-message-strip design="Information" hide-close-button class="op-rstrip">Starting this optimization initiates large language model requests and both the number of requests and the runtime depend on dataset size.</ui5-message-strip>
      ${rsec(1, 'Selected Test Input', 0, rv('Baseline Prompt', esc(v.tpl)) + rv('Origin Model', esc(v.origin ? P.mLabel(v.origin) : '-')) + rv('Target Models', esc(v.targets.map(P.mLabel).join(', '))) + rv('Dataset Split Type', two ? 'Train and Test Datasets' : 'Single Dataset') + rv('Selected Dataset', esc(ds ? ds.name : '')) + rv('File Type', v.ftype) + rv(two ? 'Training Dataset File' : 'Dataset File', url(v.file)) + (two ? rv('Test Dataset File', url(v.testFile)) : ''))}
      ${rsec(2, 'Selected Metric', 1, rv('Optimizer Metric', esc(`${m.name}:${m.version}`)))}
      ${rsec(3, 'Additional Configurations', 2, `<div class="op-rtt"><b>Target Output Mapping</b></div><table class="pm-tab op-tab"><thead><tr><th>Target Model</th><th>Adapted Prompt Template Name</th><th>Version</th></tr></thead><tbody>${v.maps.map(x => `<tr><td>${esc(P.mLabel(x.target))}</td><td>${esc(x.name)}</td><td>${esc(x.version)}</td></tr>`).join('')}</tbody></table>
        ${rv('Variable Mappings', esc(JSON.stringify(varObj(v)) === '{}' ? '-' : JSON.stringify(varObj(v))))}
        <div class="op-rtt"><b>Advanced Settings</b></div>${rv('Enable Few-shot Prompting', v.fewshot ? 'ON' : 'OFF')}`)}`;
  }

  /* ---------- custom metric evaluator (SAP Help "Create a Custom Metric Evaluator"; JSON structure from the tutorial) ---------- */
  function mtStep1() {
    const w = W(); const v = w.v; const e = w.errs;
    return `${h(1, 'General Information', 'Describe your metric. Custom metrics are LLM-as-a-judge metrics: a judge model rates each response with your rubric.')}
      ${row('Scenario', `<ui5-select class="mt-scen" accessible-name="Scenario">${[P.SC_E, P.SC_O].map(s => `<ui5-option value="${s}" ${v.scen === s ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select>`, true)}
      ${row('Name', `<ui5-input class="mt-name" value="${esc(v.name)}" placeholder="For example, politeness_judge" ${w.lock ? 'readonly' : ''} ${vs(e.name)} accessible-name="Name"></ui5-input>`, true, 'Letters, digits, hyphens, underscores and periods.', e.name)}
      ${row('Version', `<ui5-input class="mt-ver" value="${esc(v.version)}" ${vs(e.version)} accessible-name="Version"></ui5-input>`, true, 'major.minor.patch. Name, version and scenario identify the metric in an evaluation configuration.', e.version)}
      ${row('Description', `<ui5-textarea class="mt-desc" rows="3" value="${esc(v.desc)}" placeholder="Describe what the metric measures" accessible-name="Description"></ui5-textarea>`)}
      ${row('Metric Type', `<ui5-select class="mt-type" accessible-name="Metric Type"><ui5-option value="structured" ${v.type === 'structured' ? 'selected' : ''}>structured</ui5-option><ui5-option value="free-form" ${v.type === 'free-form' ? 'selected' : ''}>free-form</ui5-option></ui5-select>`, false, 'structured: you fill in the task, definition, criteria and rubric and the system builds the judge prompt. free-form: you write the whole judge prompt in the evaluation task.')}
      ${row('Evaluation Method', '<ui5-select disabled accessible-name="Evaluation Method"><ui5-option selected>LLM-as-a-judge</ui5-option></ui5-select>', true)}`;
  }
  const PROPS = ['prompt', 'response', 'reference', 'context'];
  function mtStep2() {
    const w = W(); const v = w.v; const e = w.errs;
    const list = (cls, items, tmpl) => items.map((x, i) => `<div class="mt-row" data-i="${i}">${tmpl(x, i)}<ui5-button design="Transparent" icon="delete" tooltip="Delete" class="${cls}-del"></ui5-button></div>`).join('');
    return `${h(2, 'Metric Configuration')}
      ${sec('Properties', 'Choose the data that the judge model sees for each response.')}
      <div class="mt-props ${e.props ? 'bad' : ''}">${PROPS.map(p => `<ui5-checkbox class="mt-prop" data-p="${p}" text="${p}" ${v.props.includes(p) ? 'checked' : ''}></ui5-checkbox>`).join('')}</div>${e.props ? `<div class="op-ferr">${esc(e.props)}</div>` : ''}
      ${sec('Judge Model')}
      ${row('Model', vh('mt-model', P.mLabel(v.model) + ` (${model(v.model).version || ''})`, 'Select a model', e.model, 'Model'), true, '', e.model)}
      ${row('temperature', `<ui5-step-input class="mt-temp" value="${v.temperature}" min="0" max="2" step="0.1" value-precision="1" accessible-name="temperature"></ui5-step-input>`, false, 'Use 0 so that the judge rates the same response the same way every time.')}
      ${row('max_tokens', `<ui5-step-input class="mt-max" value="${v.max_tokens}" min="50" max="16000" step="50" accessible-name="max_tokens"></ui5-step-input>`)}
      ${sec('Prompt')}
      ${row('Evaluation Task', `<ui5-textarea class="mt-task" rows="3" value="${esc(v.task)}" placeholder="Describe the goal of this evaluation" ${vs(e.task)} accessible-name="Evaluation Task"></ui5-textarea>`, true, '', e.task)}
      ${row('Definition', `<ui5-textarea class="mt-def" rows="3" value="${esc(v.definition)}" placeholder="Define the quality that the metric measures" ${vs(e.definition)} accessible-name="Definition"></ui5-textarea>`, true, '', e.definition)}
      ${row('Criteria', `<ui5-textarea class="mt-crit" rows="3" value="${esc(v.criteria)}" placeholder="Explain how the evaluation is performed" accessible-name="Criteria"></ui5-textarea>`)}
      ${row('Output Type', `<div class="mt-ot"><span>Text</span><ui5-switch class="mt-out" ${v.outType === 'numeric' ? 'checked' : ''} accessible-name="Output Type numeric"></ui5-switch><span>Numeric</span></div>`, true, 'Numeric: the judge returns the rating number. Text: the judge returns a label.')}
      ${sec(`Rating Rubric (${v.rubric.length})`, '', '<ui5-button design="Transparent" icon="add" tooltip="Add Rubric" class="mt-radd"></ui5-button>')}
      <div class="mt-list ${e.rubric ? 'bad' : ''}">${list('mt-r', v.rubric, x => `<ui5-input class="mt-rr" value="${esc(x.rating)}" placeholder="Rating" accessible-name="Rating"></ui5-input><ui5-input class="mt-rule" value="${esc(x.rule)}" placeholder="Rule for this rating" accessible-name="Rule"></ui5-input>`)}</div>${e.rubric ? `<div class="op-ferr">${esc(e.rubric)}</div>` : ''}
      ${sec(`Evaluation Steps (${v.steps.length})`, 'Optional: the steps the judge model should follow.', '<ui5-button design="Transparent" icon="add" tooltip="Add Step" class="mt-sadd"></ui5-button>')}
      <div class="mt-list">${list('mt-s', v.steps, (x, i) => `<span class="mt-n">${i + 1}.</span><ui5-input class="mt-step" value="${esc(x)}" placeholder="Describe the step" accessible-name="Step ${i + 1}"></ui5-input>`)}</div>
      ${sec(`Few-Shot Examples (${v.examples.length})`, 'Optional: set precedents with rated examples.', '<ui5-button design="Transparent" icon="add" tooltip="Add Example" class="mt-eadd"></ui5-button>')}
      <div class="mt-list ex">${list('mt-e', v.examples, x => ['prompt', 'response', 'reference', 'rating', 'explanation'].map(k => `<ui5-input class="mt-ex" data-k="${k}" value="${esc(x[k] ?? '')}" placeholder="${k}" accessible-name="${k}"></ui5-input>`).join(''))}</div>`;
  }
  function mtReview() {
    const v = W().v;
    return `${h(3, 'Review')}${rsec(1, 'General Information', 0, rv('Scenario', v.scen) + rv('Name', esc(v.name)) + rv('Version', esc(v.version)) + rv('Description', esc(v.desc || '-')) + rv('Metric Type', v.type) + rv('Evaluation Method', 'LLM-as-a-judge'))}
      ${rsec(2, 'Metric Configuration', 1, rv('Properties', esc(v.props.join(', '))) + rv('Judge Model', esc(`${P.mLabel(v.model)} (${model(v.model).version})`)) + rv('Parameters', `temperature ${v.temperature}, max_tokens ${v.max_tokens}`) + rv('Evaluation Task', esc(v.task)) + rv('Definition', esc(v.definition)) + rv('Criteria', esc(v.criteria || '-')) + rv('Output Type', v.outType === 'numeric' ? 'Numeric' : 'Text')
        + `<div class="op-rtt"><b>Rating Rubric (${v.rubric.length})</b></div><table class="pm-tab op-tab"><thead><tr><th>Rating</th><th>Rule</th></tr></thead><tbody>${v.rubric.map(x => `<tr><td>${esc(x.rating)}</td><td>${esc(x.rule)}</td></tr>`).join('')}</tbody></table>`
        + rv('Evaluation Steps', esc(v.steps.filter(Boolean).join(' / ') || '-')) + rv('Few-Shot Examples', v.examples.length))}
      <div class="op-rtt"><b>JSON</b></div><pre class="op-json">${esc(JSON.stringify(metricJson(v), null, 2))}</pre>`;
  }
  const metricJson = v => { const m = model(v.model); return { scenario: v.scen, metricName: v.name, version: v.version, type: v.type, model_configuration: { model_name: m.id, model_version: m.version, parameters: { temperature: +v.temperature, max_tokens: +v.max_tokens } },
    prompt_configuration: { evaluation_task: v.task, definition: v.definition, criteria: v.criteria || undefined, rating_rubric: v.rubric.map(x => ({ rating: isNaN(+x.rating) ? x.rating : +x.rating, rule: x.rule })), include_properties: v.props, evaluation_steps: v.steps.filter(Boolean), examples: v.examples } }; };

  /* ---------- validation ---------- */
  function validate(w) {
    const v = w.v; const e = {}; const s = w.step;
    if (w.kind === 'evaluation') {
      if (s === 0) {
        if (v.mode === 'pm') { if (!v.tpl) e.tpl = 'Select a prompt template'; if (!v.models.length) e.models = 'Select at least one model'; } else if (!v.ocs.length) e.ocs = 'Select at least one orchestration configuration';
        if (!v.ds) e.ds = 'Select a dataset'; if (!v.file.trim()) e.file = 'Enter the dataset file';
        if (v.samples !== '' && !(+v.samples >= 1)) e.samples = 'Enter a number greater than 0';
        const fi = fileInfo(v); if (fi && v.samples !== '' && +v.samples > fi.rows) e.samples = `The file has only ${fi.rows} records`;
      }
      if (s === 1 && !v.metrics.length) e.metrics = 'Select at least one metric.';
      if (s === 2) { if (!LP.orchDeployment()) e.dep = 'No running orchestration deployment in this resource group. Create one in ML Operations > Deployments.';
        const bad = checkMaps(w); if (bad) e.maps = bad; }
    } else if (w.kind === 'optimization') {
      if (s === 0) { if (!v.tpl) e.tpl = 'Select a baseline prompt'; if (!v.targets.length) e.targets = 'Select at least one target model'; if (v.targets.length > 4) e.targets = 'A maximum of 4 target models can be selected'; if (!v.ds) e.ds = 'Select a dataset'; if (!v.file.trim()) e.file = 'Enter the dataset file';
        if (v.split === 'files') { if (!v.testFile.trim()) e.testFile = 'Enter the test dataset file'; else if (v.testFile.trim() === v.file.trim()) e.testFile = 'Use another file than for the training: scores of examples that the optimizer has seen say little'; } }
      if (s === 1 && !v.metric) e.metrics = 'Select an optimizer metric.';
      if (s === 2) { const bad = checkMaps(w); if (bad) e.maps = bad; }
      if (s === 2) v.maps.forEach((m, i) => { if (!/^[\w.-]{1,120}$/.test(m.name)) e['n' + i] = 'Use letters, digits, hyphens, underscores and periods'; if (!/^\d+\.\d+\.\d+$/.test(m.version)) e['v' + i] = 'Enter a version like 0.0.1';
        if ((ai().templates || []).some(t => t.name === m.name && t.version === m.version)) e['v' + i] = `Template ${m.name} ${m.version} exists; choose another version`; });
    } else {
      if (s === 0) { if (!/^[\w.-]{1,64}$/.test(v.name.trim())) e.name = 'Enter a name with letters, digits, hyphens, underscores and periods'; if (!/^\d+\.\d+\.\d+$/.test(v.version)) e.version = 'Enter a version like 0.0.1';
        else if (P.metrics().some(m => m.name === v.name.trim() && m.version === v.version)) e.version = `${v.name} ${v.version} exists`; }
      if (s === 1) { if (!v.props.length) e.props = 'Choose at least one property'; if (!v.model) e.model = 'Select a judge model'; if (!v.task.trim()) e.task = 'Enter the evaluation task'; if (!v.definition.trim()) e.definition = 'Enter the definition';
        if (!v.rubric.some(x => String(x.rule).trim())) e.rubric = 'Enter at least one rating rubric'; }
    }
    return e;
  }

  /* ---------- create ---------- */
  function create(w) {
    const v = w.v;
    if (w.kind === 'metric') {
      const m = model(v.model); const id = guid();
      P.op().metrics.push({ id, name: v.name.trim(), version: v.version, scenario: v.scen, method: 'LLM-as-a-judge', ref: v.props.includes('reference'), vars: v.props.filter(p => p === 'reference' || p === 'context'), desc: v.desc.trim() || v.definition.trim(), kind: 'cat', exp: false, system: false, managedBy: 'imperative', rg: ai().rg, created: now(),
        def: { type: v.type, task: v.task, definition: v.definition, criteria: v.criteria, rubric: v.rubric.filter(x => String(x.rule).trim()), steps: v.steps.filter(Boolean), examples: v.examples, props: v.props.slice(), outType: v.outType }, model: { name: m.id, version: m.version, params: { temperature: +v.temperature, max_tokens: +v.max_tokens } } });
      U.ow = null; go(L('optimizations/metric/' + id)); commit(`Metric evaluator ${v.name} ${v.version} ${w.edit ? 'saved as a new version' : 'created'}`); return;
    }
    const cfg = JSON.parse(JSON.stringify(v));
    if (w.kind === 'evaluation') { cfg.maps = cfg.maps.filter(m => m.tn.trim() && m.da.trim()); cfg.tags = cfg.tags.filter(t => t.k.trim()); cfg.samples = cfg.samples === '' ? ((fileInfo(v) || {}).rows || 20) : +cfg.samples; }
    else { cfg.varMaps = Object.entries(varObj(v)).map(([tn, da]) => ({ tn, da })); cfg.file = cfg.file.trim(); cfg.testFile = cfg.split === 'files' ? cfg.testFile.trim() : ''; delete cfg.split; }
    delete cfg.mapMode; delete cfg.mapJson;
    const j = LP.opMkJob(w.kind, cfg); LP.opCfgFor(j); save(); U.ow = null; P.OF().jtab = 'overview';
    go(L('optimizations?tab=jobs')); commit(`${w.kind === 'evaluation' ? 'Evaluation' : 'Optimization'} job ${j.id} created`);
  }

  /* ---------- events ---------- */
  function wire() {
    const w = W(); if (!w) return; const v = w.v; const on = (s, ev, fn) => { const el = $(s); if (el) el.addEventListener(ev, fn); }; const each = (s, ev, fn) => $$(s).forEach(el => el.addEventListener(ev, () => fn(el)));
    const val = el => el.value; const rowI = el => +el.closest('[data-i]').dataset.i;
    const hint = () => { const fi = fileInfo(v); let el = $('.op-fhint'); const at = $('.ev-file, .op-file'); if (!at) return; const rowEl = at.closest('.op-frow');
      if (!fi) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.className = 'op-fhint'; rowEl.after(el); } el.textContent = `${fi.rows} records, columns: ${fi.cols.join(', ')}`; };
    const vhOpen = (s, fn) => { const el = $(s); if (!el) return; el.addEventListener('click', ev => { if (ev.composedPath().some(n => n.tagName === 'UI5-TOKEN')) return; fn(); }); el.addEventListener('keydown', e => { if (e.key === 'F4' || e.key === 'Enter') fn(); }); };
    if (MAPS[w.kind]) {
      const key = MAPS[w.kind].list; const list = () => v[key];
      on('.ev-madd', 'click', () => { list().push(blankMap()); render(); });
      on('.ev-mm', 'selection-change', e => { const m = e.detail.selectedItems[0].dataset.v; if (m === v.mapMode) return; if (m === 'json') { v.mapJson = JSON.stringify(w.kind === 'evaluation' ? mapObj(v) : varObj(v), null, 2); v.mapMode = 'json'; w.errs = {}; render(); return; } const err = checkMaps(w); if (err) { w.errs = { maps: err }; render(); return; } v.mapMode = 'list'; w.errs = {}; render(); });
      on('.ev-mjson', 'input', e => { v.mapJson = val(e.target); });
      on('.ev-lm', 'click', () => { w.lm = !w.lm; render(); });
      each('.ev-tv', 'change', el => { list()[rowI(el)].tv = el.selectedOption.value; }); each('.ev-tn', 'input', el => { list()[rowI(el)].tn = el.value; }); each('.ev-da', 'input', el => { list()[rowI(el)].da = el.value; }); each('.ev-da', 'change', el => { list()[rowI(el)].da = el.value; });
      each('.ev-mdel', 'click', el => { list().splice(rowI(el), 1); if (!list().length) list().push(blankMap()); render(); });
    }
    if (w.kind === 'evaluation') {
      on('.ev-mode', 'selection-change', e => { v.mode = e.detail.selectedItems[0].dataset.v; w.errs = {}; render(); });
      vhOpen('.ev-tpl', () => pickTpl(t => { v.tpl = t.name; v.tplVersion = t.version; w.errs.tpl = ''; render(); }));
      vhOpen('.ev-models', () => pickModels('Select Models', v.models, ks => { v.models = ks; w.errs.models = ''; render(); }));
      vhOpen('.ev-ocs', () => pick({ title: 'Select Orchestration Configurations', noun: 'Configurations', multi: true, selected: v.ocs, cols: ['Name', 'Version', 'Scenario', 'Created On'], empty: 'No orchestration configurations saved. Save one in Orchestration first.',
        rows: (ai().orchCfgs || []).map(c => ({ id: `${c.name}@${c.version}`, text: c.name, cells: [`<b>${esc(c.name)}</b>`, esc(c.version), esc(c.scenario), esc(LP.ts(c.revs[c.revs.length - 1].created))] })), onOk: ids => { v.ocs = ids; w.errs.ocs = ''; render(); } }));
      { const oi = $('.ev-ocs'); if (oi) { oi.addEventListener('token-delete', e => { e.stopPropagation(); const ts = e.detail.tokens || [e.detail.token]; ts.forEach(t => { v.ocs = v.ocs.filter(k => k !== t.dataset.k); }); render(); }); } }
      vhOpen('.ev-ds', () => pickDataset(P.SC_E, id => { v.ds = id; const a = P.artById(id); if (a && a.files.length === 1) { v.file = a.files[0].path; v.ftype = a.files[0].type; } w.errs.ds = ''; render(); }));
      on('.ev-ft', 'selection-change', e => { v.ftype = e.detail.selectedItems[0].dataset.v; });
      on('.ev-file', 'change', e => { v.file = val(e.target).trim(); const fi = fileInfo(v); if (fi && fi.type !== v.ftype) { v.ftype = fi.type; const sb = $('.ev-ft'); if (sb) [...sb.children].forEach(it => { it.selected = it.dataset.v === v.ftype; }); } hint(); }); on('.ev-file', 'input', e => { v.file = val(e.target); });
      on('.ev-n', 'input', e => { v.samples = val(e.target); });
      on('.ev-reps', 'change', e => { v.reps = +e.target.value || 1; });
      on('.ev-tadd', 'click', () => { v.tags.push({ k: '', v: '' }); render(); });
      each('.ev-tk', 'input', el => { v.tags[rowI(el)].k = el.value; }); each('.ev-tval', 'input', el => { v.tags[rowI(el)].v = el.value; });
      each('.ev-tdel', 'click', el => { v.tags.splice(rowI(el), 1); if (!v.tags.length) v.tags.push({ k: '', v: '' }); render(); });
    }
    if (w.kind === 'optimization') {
      vhOpen('.op-tpl', () => pickTpl(t => { v.tpl = t.name; v.tplVersion = t.version; if (!v.origin) v.origin = t.model || ''; v.maps = []; w.errs.tpl = ''; render(); }));
      const og = $('.op-origin'); if (og) { const open = () => LP.pickModel({ title: 'Select Origin Model', selected: v.origin, base: MODELS.filter(usable), onPick: m => { v.origin = m.key; render(); } });
        og.addEventListener('click', e => { if (e.target.closest && e.target.closest('[part="clear-icon"]')) return; open(); }); og.addEventListener('input', () => { if (!og.value) { v.origin = ''; render(); } }); }
      const mi = $('.op-targets'); if (mi) {
        const open = () => pickModels('Select Target Models', v.targets, ks => { v.targets = ks.slice(0, 4); v.maps = []; w.errs.targets = ''; render(); }, { max: 4, filter: optOk, note: 'Mistral and DeepSeek models are not supported for prompt optimization. A maximum of 4 target models can be selected.' });
        mi.addEventListener('value-help-trigger', open); mi.addEventListener('token-delete', e => { const ts = e.detail.tokens || [e.detail.token]; ts.forEach(t => { v.targets = v.targets.filter(k => k !== t.dataset.k); }); v.maps = []; render(); });
      }
      on('.op-dlm', 'click', () => { w.dlm = !w.dlm; render(); });
      vhOpen('.op-ds', () => pickDataset(P.SC_O, id => { v.ds = id; const a = P.artById(id); if (a && a.files.length === 1) { v.file = a.files[0].path; v.ftype = a.files[0].type === 'csv' ? 'csv' : 'json'; } w.errs.ds = ''; render(); }));
      on('.op-split', 'selection-change', e => { v.split = e.detail.selectedItems[0].dataset.v; w.errs = {}; render(); }); on('.op-ft', 'selection-change', e => { v.ftype = e.detail.selectedItems[0].dataset.v; });
      on('.op-file', 'change', e => { v.file = val(e.target).trim(); const fi = fileInfo(v); const ty = fi && (fi.type === 'csv' ? 'csv' : 'json'); if (ty && ty !== v.ftype) { v.ftype = ty; const sb = $('.op-ft'); if (sb) [...sb.children].forEach(it => { it.selected = it.dataset.v === ty; }); } hint(); }); on('.op-file', 'input', e => { v.file = val(e.target); });
      on('.op-tfile', 'change', e => { v.testFile = val(e.target).trim(); }); on('.op-tfile', 'input', e => { v.testFile = val(e.target); });
      on('.op-auto', 'click', () => { v.maps = []; v.maps = autoMaps(v); w.errs = {}; render(); });
      each('.op-mn', 'input', el => { v.maps[rowI(el)].name = el.value; }); each('.op-mv', 'input', el => { v.maps[rowI(el)].version = el.value; });
      on('.op-few', 'change', e => { v.fewshot = e.target.checked; });
    }
    if (w.kind === 'metric') {
      on('.mt-scen', 'change', e => { v.scen = e.detail.selectedOption.value; }); on('.mt-name', 'input', e => { v.name = val(e.target); }); on('.mt-ver', 'input', e => { v.version = val(e.target); }); on('.mt-desc', 'input', e => { v.desc = val(e.target); });
      on('.mt-type', 'change', e => { v.type = e.detail.selectedOption.value; });
      each('.mt-prop', 'change', el => { const p = el.dataset.p; v.props = el.checked ? [...new Set(v.props.concat(p))] : v.props.filter(x => x !== p); });
      vhOpen('.mt-model', () => LP.pickModel({ title: 'Select Judge Model', selected: v.model, base: MODELS.filter(usable), onPick: m => { v.model = m.key; render(); } }));
      on('.mt-temp', 'change', e => { v.temperature = +e.target.value; }); on('.mt-max', 'change', e => { v.max_tokens = +e.target.value; });
      on('.mt-task', 'input', e => { v.task = val(e.target); }); on('.mt-def', 'input', e => { v.definition = val(e.target); }); on('.mt-crit', 'input', e => { v.criteria = val(e.target); });
      on('.mt-out', 'change', e => { v.outType = e.target.checked ? 'numeric' : 'text'; });
      on('.mt-radd', 'click', () => { v.rubric.push({ rating: '', rule: '' }); render(); }); each('.mt-r-del', 'click', el => { v.rubric.splice(rowI(el), 1); render(); });
      each('.mt-rr', 'input', el => { v.rubric[rowI(el)].rating = el.value; }); each('.mt-rule', 'input', el => { v.rubric[rowI(el)].rule = el.value; });
      on('.mt-sadd', 'click', () => { v.steps.push(''); render(); }); each('.mt-s-del', 'click', el => { v.steps.splice(rowI(el), 1); render(); }); each('.mt-step', 'input', el => { v.steps[rowI(el)] = el.value; });
      on('.mt-eadd', 'click', () => { v.examples.push({ prompt: '', response: '', reference: '', rating: '', explanation: '' }); render(); }); each('.mt-e-del', 'click', el => { v.examples.splice(rowI(el), 1); render(); });
      each('.mt-ex', 'input', el => { v.examples[rowI(el)][el.dataset.k] = el.value; });
    }
    // metric step: filters, search, selection
    const mw = $('.op-wbody .op-mwrap');
    if (mw) {
      LP.opWireMetricFilters(mw, w.mf, () => render());
      const cards = () => $$('.op-mcards.pick .op-mcard').forEach(c => c.addEventListener('click', ev => { if (ev.target.closest('.op-msm')) return; const m = P.metById(c.dataset.id);
        // a custom metric with several versions is chosen with its version
        const opt = w.kind === 'optimization'; const is = n => (P.metByName(n, null, opt ? P.SC_O : P.SC_E) || {}).id === m.id;
        if (opt) v.metric = is(v.metric) ? '' : P.metKey(m); else v.metrics = v.metrics.some(is) ? v.metrics.filter(n => !is(n)) : v.metrics.concat(P.metKey(m));
        w.errs = {}; render(); }));
      on('.op-wmq', 'input', e => { w.mq = val(e.target); const tmp = document.createElement('div'); tmp.innerHTML = metricStep(); $('.op-mcards.pick').innerHTML = $('.op-mcards.pick', tmp).innerHTML; $('.op-wbody .op-mbar h2').innerHTML = $('.op-mbar h2', tmp).innerHTML; cards(); });
      cards();
    }
  }
})();
