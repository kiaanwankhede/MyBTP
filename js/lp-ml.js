/* SAP AI Launchpad (dummy): ML Operations. Data, the simulated AI runtime (executions, deployments, schedules), and the screens
   Overview, Scenarios (Scenario Details, Executable Details), Configurations (Configuration Details), Executions (Execution Details),
   Deployments (Deployment Details, Update), Schedules, Datasets, Models, Result Sets and Other Artifacts (with details and filters).
   The wizards and the metrics comparison are in lp-ml-wiz.js.
   Sources: SAP Help for SAP AI Launchpad, ML Operations chapter (every page from "Overview" to "Find an Other Artifact") and its
   screenshots; SAP Help for SAP AI Core, Troubleshooting (Execution, Deployment, Artifacts); SAP tutorials ai-core-helloworld,
   ai-core-code, ai-core-data, ai-core-deploy and ai-core-metrics (template annotations, artifacts, metrics, schedule screens);
   class screenshots in MyNotes (launchpad-deployments-list, launchpad-select-executable, launchpad-select-configuration,
   launchpad-deployment-pending, ail04-ail08). */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui;
  const ML = LP.ml = {}; window.ML = ML;
  const CR = { label: 'Operations', href: L('ml') };
  const PFX = 'ext.ai.sap.com/';
  const M = () => U.mlo = U.mlo || { sort: {}, sel: {}, f: {}, hdr: false, tab: {}, col: {}, q: {} };
  const ts = iso => LP.ts(iso) || '-';
  const dts = iso => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
  const hex = p => p + Array.from({ length: 15 }, () => (Math.random() * 16 | 0).toString(16)).join('');
  const dur = (a, b) => { if (!a) return '-'; let s = Math.max(0, Math.round(((b ? new Date(b) : new Date()) - new Date(a)) / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
    return d ? `${d} days ${h} hours ${m} minutes ${s} seconds` : h ? `${h} hours ${m} minutes ${s} seconds` : `${m} minutes ${s} seconds`; };
  ML.CR = CR; ML.ts = ts; ML.dur = dur; ML.M = M; ML.PFX = PFX;

  /* ================= scenarios and executables ================= */
  // global scenarios of the extended plan (dates and descriptions from the launchpad-select-executable screenshot and SAP Help)
  const FM = [['aicore-cohere', 'AI Core executable for Cohere LLMs', '2025-08-14T09:55:15Z'], ['aicore-mistralai', 'AI Core executable for MistralAI LLMs', '2024-10-08T11:26:41Z'],
    ['aicore-nvidia', 'AI Core executable for Nvidia models served in SAP AI Core', '2025-05-16T13:36:55Z'], ['aicore-sap', 'AI Core executable for SAP LLMs', '2025-02-06T21:00:31Z'],
    ['aws-bedrock', 'AI Core executable for AWS Bedrock', '2024-05-29T17:12:16Z'], ['azure-openai', 'AI Core executable for Azure OpenAI', '2023-10-08T16:11:15Z'],
    ['gcp-vertexai', 'AI Core executable for GCP Vertex AI', '2024-04-08T12:22:40Z'], ['perplexity-ai', 'AI Core executable for Perplexity LLMs with online search', '2025-10-16T16:31:57Z'],
    ['prior-labs', 'AI Core executable for Prior Labs tabular foundation models', '2026-09-14T15:50:21Z']];
  const fmModels = ex => MODELS.filter(m => m.exec === ex);
  const fmDefault = ex => ex === 'azure-openai' ? 'gpt-5-mini' : ((fmModels(ex).find(m => !m.deprecated) || {}).id || '');
  const fmExec = ([id, desc, created]) => {
    const ms = [...new Set(fmModels(id).map(m => m.id))];
    return { id, name: id, desc, ver: '0.0.1', kind: 'serving', created, global: true,
      params: [{ n: 'modelName', type: 'string', def: fmDefault(id), desc: `supportedModels: ${ms.join(', ')}` },
        { n: 'modelVersion', type: 'string', def: 'latest', desc: 'Model version, or latest to always use the newest version' }],
      inA: [], outA: [], labels: [['ai.sap.com/resourcePlan', 'infer.s']] };
  };
  const GLOBAL = () => [
    { id: 'foundation-models', name: 'foundation-models', desc: 'AI Core Global Scenario for LLM Access', created: '2023-11-03T19:32:46Z', global: true, execs: FM.map(fmExec) },
    { id: 'tabular-orchestration', name: 'tabular-orchestration', desc: 'AI Core Global Scenario for Tabular AI', created: '2026-09-30T08:12:44Z', global: true,
      execs: [{ id: 'tabular-orchestration', name: 'tabular-orchestration', desc: 'AI Core executable for Tabular AI predictions with context from the Context Registry', ver: '0.0.1', kind: 'serving', created: '2026-09-30T08:12:44Z', global: true,
        params: [{ n: 'modelName', type: 'string', def: 'sap-rpt-1.5-large', desc: `supportedModels: ${Object.keys(TABAI.MODELS).join(', ')}. A request can name another one in modelName.` }], inA: [], outA: [], labels: [['ai.sap.com/resourcePlan', 'infer.s']] }] },
    { id: 'orchestration', name: 'orchestration', desc: 'AI Core Global Scenario for the Orchestration Service', created: '2024-05-21T11:43:39Z', global: true,
      execs: [{ id: 'orchestration', name: 'orchestration', desc: 'AI Core executable for the Orchestration Service', ver: '0.0.1', kind: 'serving', created: '2024-05-21T11:43:39Z', global: true,
        params: [P('modelFilterList', 'string', '', 'Model restriction: JSON list of models, for example [{"modelName": "gpt-5-mini", "modelVersions": ["2025-08-07"]}]. Without modelVersions all versions count.'),
          P('modelFilterListType', 'string', '', 'How to read modelFilterList: allow (only these models) or deny (all but these models)')],
        inA: [], outA: [], labels: [['ai.sap.com/resourcePlan', 'starter']] }] },
    // evaluation and prompt optimization run as executions of these global scenarios (AI Launchpad's Optimizations creates the configuration "..._autogenerated")
    { id: 'genai-evaluations', name: 'genai-evaluations', desc: 'AI Core Global Scenario for the evaluation of generative AI workflows', created: '2025-06-23T09:14:02Z', global: true,
      execs: [{ id: 'genai-evaluations-simplified', name: 'genai-evaluations-simplified', desc: 'Evaluates a prompt template with models, or orchestration configurations, on a test dataset with metric evaluators', ver: '2.2.2', kind: 'workflow', created: '2025-06-23T09:14:02Z', global: true,
        params: [P('testDataset', 'string', undefined, 'JSON with the path of the test file relative to the dataset artifact and its type, for example {"path": "testdata/data.csv", "type": "csv"}'), P('metrics', 'string', undefined, 'Comma-separated metric evaluators, for example "BERT Score,Pointwise Correctness"'),
          P('promptTemplate', 'string', '', 'Prompt template from the prompt registry: <scenario>/<name>:<version> or its ID (with models)'), P('models', 'string', '', 'Comma-separated models, for example "gpt-5.4:2026-03-05,gemini-3.5-flash:001"'),
          P('orchestrationRegistryIds', 'string', '', 'Comma-separated IDs of orchestration configurations (instead of promptTemplate and models)'), P('orchestrationDeploymentURL', 'string', '', 'URL of the orchestration deployment that the evaluation calls'),
          P('repetitions', 'string', '1', 'How often each test sample is sent'), P('testRowCount', 'string', '-1', 'Number of test samples; -1 uses all rows'), P('variableMapping', 'string', '', 'JSON that maps prompt and metric variables to dataset columns')],
        inA: [A('datasetFolder', 'dataset')], outA: [A('evaluation_result', 'resultset'), A('debug_files', 'resultset')], labels: [['ai.sap.com/resourcePlan', 'starter']] }] },
    { id: 'genai-optimizations', name: 'genai-optimizations', desc: 'AI Core Global Scenario for prompt optimization', created: '2025-09-30T07:40:18Z', global: true,
      execs: [{ id: 'genai-optimizations', name: 'genai-optimizations', desc: 'Adapts a prompt template to target models with a dataset and an optimizer metric', ver: '1.0.3', kind: 'workflow', created: '2025-09-30T07:40:18Z', global: true,
        params: [P('basePrompt', 'string', undefined, 'Base prompt template: <scenario>/<name>:<version>'), P('targetModels', 'string', undefined, 'Comma-separated target models'), P('optimizationMetric', 'string', 'JSON_Match', 'System metric, or custom with customMetricId'),
          P('baseModel', 'string', '', 'Origin model for the baseline score'), P('trainDataset', 'string', '', 'Path of the training file in the dataset artifact'), P('testDataset', 'string', 'none', 'Path of a separate test file, or none'),
          P('targetPromptMapping', 'string', '', '<model>=<name>:<version> for each target model'), P('includeFewShotExamples', 'string', 'false', 'Adds examples from the dataset to the adapted prompt'), P('customMetricId', 'string', 'none', 'ID of a custom metric evaluator')],
        inA: [A('prompt-data', 'dataset')], outA: [A('result-data', 'dataset')], labels: [['ai.sap.com/resourcePlan', 'starter']] }] }];
  // templates in the practice Git repository (annotations from the SAP tutorials); the id is the template's metadata.name
  const W = (sc, scName, scDesc, name, desc, ver, params, inA, outA, labels) => ({ kind: 'workflow', sc, scName, scDesc, name, desc, ver, params, inA, outA, labels: labels || [] });
  const SV = (...a) => Object.assign(W(...a), { kind: 'serving' });
  const P = (n, type, def, desc) => ({ n, type, def, desc }); const A = (n, kind) => ({ n, kind });
  const TPL = {
    'first-pipeline': W('learning', 'Tutorial', 'Introduction to SAP AI Core', 'Hello Pipeline', 'Greets the user', '1.0', [], [], []),
    'code-pipeline': W('learning-code', 'Code (Tutorial)', 'Tutorial to add custom code to SAP AI Core', 'House Price (Sklearn Example)', 'Trains model on median house prices', '1.0', [], [], []),
    'data-pipeline': W('learning-datalines', 'House Price (Tutorial)', 'Learning to predict house price', 'training', 'Train with live data', '2.0', [P('DT_MAX_DEPTH', 'string', undefined, 'Maximum depth of the decision tree (a whole number as text, for example "3")')], [A('housedataset', 'dataset')], [A('housepricemodel', 'model')]),
    'server-pipeline': SV('learning-datalines', 'House Price (Tutorial)', 'Learning to predict house price', 'server', 'Create online server to make live predictions', '1.0', [P('greetmessage', 'string')], [A('housepricemodel', 'model')], [], [['ai.sap.com/resourcePlan', 'starter']]),
    'text-clf-train': W('text-clf-tutorial', 'text-clf-tutorial-scenario', 'Classify airline feedback as complaint or compliment', 'text-clf-train-tutorial-exec', 'Text classification Scikit training executable', '2.1.0', [], [A('text-data', 'dataset')], [A('text-model-tutorial', 'model')]),
    'text-clf-infer': SV('text-clf-tutorial', 'text-clf-tutorial-scenario', 'Classify airline feedback as complaint or compliment', 'text-clf-infer-tutorial-exec', 'Text classification Scikit serving executable', '2.1.0', [], [A('text-model-tutorial', 'model')], [], [['ai.sap.com/resourcePlan', 'starter']]),
  };
  // tutorials ai-core-custom-llm / ai-core-custom-slm: an Ollama server from your own Docker image (folder ollama of the practice repository)
  TPL.ollama = Object.assign(SV('ollama', 'ollama', 'Run a ollama server on SAP AI Core', 'ollama', 'ollama service', '0.0.1', [], [], [], [['ai.sap.com/resourcePlan', 'infer.s']]), { image: 'docker.io/<YOUR_DOCKER_USER>/ollama:ai-core', pullSecret: 'docker-registry-secret', needs: 'ollama' });
  ML.TPL = TPL;
  // ai-core-code: the practice repository's code-pipeline.yaml runs your own image (pushed with docker push) with the secret credstutorialrepo
  Object.assign(TPL['code-pipeline'], { image: 'docker.io/<YOUR_DOCKER_USER>/house-price:01', pullSecret: 'credstutorialrepo' });
  // all scenarios: global ones plus those synced from the applications of SAP AI Core Administration
  function scenarios() {
    const a = ai(); const seen = a.mlSeen = a.mlSeen || {}; const map = {};
    GLOBAL().forEach(s => { map[s.id] = s; });
    (a.apps || []).forEach(ap => ((ap.sync && ap.sync.resources) || []).forEach(r => {
      if (r.kind === 'PromptTemplate' && r.scenario && r.status === 'Synced') { if (!map[r.scenario]) map[r.scenario] = { id: r.scenario, name: r.scenario, desc: '', execs: [], created: r.at || ap.sync.finished }; return; }
      const t = TPL[r.id]; if (!t || r.status !== 'Synced') return;
      if (!seen[r.id]) seen[r.id] = ap.sync.finished || now();
      const s = map[t.sc] = map[t.sc] || { id: t.sc, name: t.scName, desc: t.scDesc, execs: [] };
      if (!s.execs.some(e => e.id === r.id)) s.execs.push(Object.assign({ id: r.id, created: seen[r.id], app: ap.name }, t));
    }));
    return Object.values(map).map(s => { const cs = s.execs.map(e => e.created).sort(); return Object.assign(s, { created: s.created || cs[0], changed: s.global ? s.created : cs[cs.length - 1], versions: [...new Set(s.execs.map(e => e.ver))].sort() }); });
  }
  const scen = id => scenarios().find(s => s.id === id);
  const execDef = (sc, ex) => { const s = scen(sc); return s && s.execs.find(e => e.id === ex); };
  ML.scenarios = scenarios; ML.scen = scen; ML.execDef = execDef;

  /* ================= artifacts ================= */
  const KINDS = { dataset: ['Datasets', 'Dataset', 'datasets'], model: ['Models', 'Model', 'aimodels'], resultset: ['Result Sets', 'Result Set', 'results'], other: ['Other Artifacts', 'Other Artifact', 'artifacts'] };
  ML.KINDS = KINDS;
  // artifacts of this resource group, including the evaluation data of Optimizations (they are SAP AI Core artifacts too)
  function arts(kind, rg) {
    const a = ai(); const r = rg || a.rg; const own = (a.artifacts || []).filter(x => r === '*' || x.rg === r);
    const op = (a.op ? a.op.artifacts : []).filter(x => r === '*' || x.rg === r).map(x => ({ id: x.id, name: x.name, kind: x.kind, url: x.url, scenario: x.scenario, desc: x.desc, labels: x.labels || [], exec: x.jobId || '', rg: x.rg, created: x.created, changed: x.modified || x.created, ext: 'op' }));
    return own.concat(op).filter(x => !kind || x.kind === kind);
  }
  const artById = id => (ai().artifacts || []).find(x => x.id === id) || arts(null, '*').find(x => x.id === id);
  ML.arts = arts; ML.artById = artById;
  const cfgById = id => ai().configs.find(c => c.id === id);
  // evaluation and prompt optimization jobs of Optimizations are SAP AI Core executions too (scenarios genai-evaluations and
  // genai-optimizations): ML Operations lists them with their configuration "..._autogenerated", status, logs, tracking metrics and outputs
  const opJobs = () => (window.LP && LP.op ? LP.op.op().jobs : []);
  function jobExec(j) {
    if (!j.configId && LP.opCfgFor) LP.opCfgFor(j);
    const runs = (LP.op ? LP.op.op().runs : []).filter(r => (j.runIds || []).includes(r.id)); const pod = `${j.id}-${String(Math.abs(hashS(j.id)) % 9e9 + 1e9).slice(0, 10)}`;
    const st = j.status === 'PENDING' && Date.now() < Date.parse(j.created) + 2000 ? 'UNKNOWN' : j.status;
    return { id: j.id, config: j.configId || '', rg: j.rg, status: st, target: j.target || 'COMPLETED', created: j.created, changed: j.changed, submitted: j.submitted, started: j.started, finished: j.finished,
      outIds: (j.outIds || []).slice(), err: j.status === 'DEAD' ? ((j.msgs[j.msgs.length - 1] || {}).msg || j.err || 'Execution failed.') : '', sched: '',
      metrics: runs.flatMap(r => Object.entries(r.num || {}).map(([n, v]) => ({ name: n, value: v, ts: j.finished || j.changed, step: 0, labels: [{ k: 'run', v: r.name }] }))),
      custom: [], tags: [{ name: 'evaluation.ai.sap.com/scenario-name', value: j.kind === 'evaluation' ? 'genai-evaluations' : 'genai-optimizations' }].concat(runs.length ? [{ name: 'evaluation.ai.sap.com/runs', value: String(runs.length) }] : []),
      logs: (j.logs || []).map(l => ({ t: l.t, msg: l.line, container: 'main', pod, stream: 'stdout' })), _job: j };
  }
  const jobsIn = rg => opJobs().filter(j => rg === '*' || j.rg === rg).map(jobExec);
  ML.jobExec = jobExec; ML.jobsIn = jobsIn;
  const exById = id => (ai().executions || []).find(e => e.id === id) || jobsIn('*').find(e => e.id === id);
  // delete executions; for an evaluation or optimization job its runs stay in Optimizations (as when the job is deleted there)
  ML.delExecs = list => { const js = list.filter(e => e._job).map(e => e._job); ai().executions = ai().executions.filter(e => !list.includes(e));
    if (js.length && LP.op) { LP.op.op().jobs = LP.op.op().jobs.filter(j => !js.includes(j)); if (window.PR) PR.emit('opjob-delete', { kinds: js.map(j => j.kind), ids: js.map(j => j.id), via: 'ml' }); }
    if (window.PR) PR.emit('ml-exec-delete', { ids: list.map(e => e.id), scenarios: list.map(e => (cfgById(e.config) || {}).scenario || '') }); };
  const depById = id => ai().deployments.find(d => d.id === id);
  ML.cfgById = cfgById; ML.exById = exById; ML.depById = depById; ML.depLogs = d => depLogs(d);
  const SEED_DS = /^ai:\/\/default\/data\/(jan|feb)$/;
  const osOk = (rg, url) => { const m = /^ai:\/\/([^/]+)\//.exec(url || ''); return m && (ai().osSecrets || []).some(s => s.rg === rg && s.name === m[1]); };

  /* ================= seed and upgrade ================= */
  function seed(a) {
    a.artifacts = a.artifacts || []; a.executions = a.executions || []; a.schedules = a.schedules || []; a.mlBoards = a.mlBoards || {};
    if ((a._mlv || 0) >= 1) return;
    // the practice repository folder LearningScenarios now also holds the house price templates: sync once so they show up
    const ago = (d, h) => new Date(Date.now() - d * 864e5 - (h || 0) * 36e5).toISOString();
    if (LP.aaSync) (a.apps || []).forEach(ap => { if (String(ap.path).toLowerCase() === 'learningscenarios') LP.aaSync(ap, null, true); });
    // the practice templates were first synced when the practice application was created, before the seeded runs
    a.mlSeen = a.mlSeen || {}; ['first-pipeline', 'code-pipeline', 'data-pipeline', 'server-pipeline'].forEach((id, i) => { a.mlSeen[id] = a.mlSeen[id] || ago(12 - i * 0.1); });
    const plus = (iso, s) => new Date(Date.parse(iso) + s * 1000).toISOString();
    (a.datasets || []).forEach(d => a.artifacts.push({ id: guid(), name: d.name, kind: 'dataset', url: d.url, scenario: d.scenario, desc: d.desc || '', labels: [], exec: '', rg: d.rg || 'default', created: d.created || ago(3), changed: d.created || ago(3) }));
    a.datasets = [];
    // configurations and deployments of the first cut get the fields the details pages need
    a.configs.forEach(c => { c.artifacts = c.artifacts || {}; c.params = c.params || {}; c.version = c.version || '0.0.1'; });
    a.deployments.forEach(d => { d.changed = d.changed || d.created; d.submitted = d.submitted || plus(d.created, 18); d.started = d.started || (d.status === 'RUNNING' ? plus(d.created, 105) : null); d.lastGood = d.lastGood || (d.status === 'RUNNING' ? d.config : null); d.until = d.until || null; });
    const rg = 'default';
    const ds = (name, month, d) => { const x = { id: guid(), name, kind: 'dataset', url: `ai://default/data/${month.toLowerCase()}`, scenario: 'learning-datalines', desc: `Prices in the month of ${month}`, labels: [{ k: PFX + 'month', v: month }], exec: '', rg, created: ago(d), changed: ago(d) }; a.artifacts.push(x); return x; };
    const d101 = ds('House Price Dataset 101', 'Jan', 9); const d201 = ds('House Price Dataset 201', 'Feb', 8);
    const cfg = (name, ex, params, arts, d) => { const t = TPL[ex]; const c = { id: guid(), name, rg, scenario: t.sc, executable: ex, version: t.ver, params, artifacts: arts, created: ago(d) }; a.configs.push(c); return c; };
    const cJan = cfg('House Price January 1', 'data-pipeline', { DT_MAX_DEPTH: '3' }, { housedataset: d101.id }, 8);
    const cFeb = cfg('House Price February 1', 'data-pipeline', { DT_MAX_DEPTH: '6' }, { housedataset: d201.id }, 7);
    const cBad = cfg('House Price February 2', 'data-pipeline', { DT_MAX_DEPTH: 'six' }, { housedataset: d201.id }, 6);
    cfg('hello-config', 'first-pipeline', {}, {}, 10);
    const run = (c, d, sched) => { const e = newExec(c, ago(d), sched); settle(e); return e; };
    run(a.configs.find(c => c.name === 'hello-config'), 10);
    const e1 = run(cJan, 8 - 0.02); run(cBad, 6 - 0.01);
    const sch1 = { id: guid(), name: 'schedule-1', config: cFeb.id, rg, mode: 'once', at: ago(5), cron: '', start: '', end: '', status: 'INACTIVE', created: ago(5.1), changed: ago(5) };
    const e2 = run(cFeb, 5, sch1.id); sch1.ran = e2.created; a.schedules.push(sch1);
    const sch2 = { id: guid(), name: 'nightly-retrain', config: cJan.id, rg, mode: 'cron', at: '', cron: '0 2 * * *', start: ago(3), end: new Date(Date.now() + 30 * 864e5).toISOString(), status: 'ACTIVE', created: ago(3.2), changed: ago(3.2) };
    a.schedules.push(sch2);
    // runs the nightly schedule made so far (02:00 UTC each night since its start)
    let n = nextCron(sch2.cron, Date.parse(sch2.start)); while (n && n < Date.now() - 60000) { run(cJan, (Date.now() - n) / 864e5, sch2.id); sch2.last = new Date(n).toISOString(); n = nextCron(sch2.cron, n); }
    const model = a.artifacts.find(x => x.exec === e2.id && x.kind === 'model');
    const cSrv = cfg('house-price-server', 'server-pipeline', { greetmessage: 'Hello from the house price server' }, { housepricemodel: model ? model.id : '' }, 4);
    const dep = newDep(cSrv, ago(4), 'Standard'); settleDep(dep);
    a._mlv = 1;
  }
  LP.hooks.push(seed);

  /* ================= simulated runtime: executions ================= */
  const metricsFor = (depth, month) => {
    const base = { 1: .29, 2: .44, 3: .506, 4: .58, 5: .63, 6: .6865, 7: .70, 8: .705, 9: .70, 10: .69 }[depth] || Math.max(.4, .69 - (depth - 10) * .015);
    const off = month === 'Feb' ? -.011 : 0; const fold = i => +(base + off + Math.sin(depth * 7 + i * 3) * .021).toFixed(16);
    return { folds: [1, 2, 3, 4, 5].map(fold), test: +(base + off - .0137 + Math.cos(depth) * .006).toFixed(16), n: 20640 };
  };
  // what a template does in the dummy: the error it hits, or the outputs, metrics and logs it writes
  function check(e) {
    const a = ai(); const c = cfgById(e.config); if (!c) return 'Configuration not found.';
    const x = execDef(c.scenario, c.executable); if (!x) return `Executable ${c.executable} not found in scenario ${c.scenario}. Check that the application that syncs it is healthy (SAP AI Core Administration > Applications).`;
    for (const p of x.params) if (p.def === undefined && !String((c.params || {})[p.n] ?? '').length) return `Parameter ${p.n} has no value.`;
    for (const i of x.inA) {
      const art = artById((c.artifacts || {})[i.n]); if (!art) return `Failed to load artifacts: input artifact ${i.n} not found (artifact ID ${(c.artifacts || {})[i.n] || '-'}). It may have been deleted.`;
      if (/\/$/.test(art.url)) return 'Failed to load artifacts: The specified key does not exist';
      if (!osOk(c.rg, art.url)) return `Failed to load artifacts: object store secret "${(/^ai:\/\/([^/]+)/.exec(art.url) || [])[1] || '?'}" not found in resource group ${c.rg} (artifact URL ${art.url}).`;
      // your own dataset folders must really hold the file the code reads (the seeded Jan/Feb datasets of the practice tenant are there already)
      if (e._live && (c.executable === 'data-pipeline' || c.executable === 'house-metrics-train') && i.n === 'housedataset' && window.AIC && AIC.os && !SEED_DS.test(art.url)) {
        const r = AIC.os.resolve(art.url, c.rg) || {};
        if (!AIC.os.files(art.url, c.rg).some(f => /(^|\/)train\.csv$/.test(f.path))) return `Failed to load artifacts: no object under s3://${r.bucket || '?'}/${r.prefix || ''}/ (artifact ${art.name}, URL ${art.url}). FileNotFoundError: [Errno 2] No such file or directory: '/app/data/train.csv'`;
      }
    }
    if (c.executable === 'data-pipeline' && !/^\d+$/.test(String(c.params.DT_MAX_DEPTH || '').trim())) return `ValueError: invalid literal for int() with base 10: '${c.params.DT_MAX_DEPTH}'`;
    // workflows that run your own Docker image (ai-core-code, movie recommendation): the image must be pushed and its pull secret exist
    if (e._live && TPL[c.executable] && TPL[c.executable].image && window.OLLAMA) { const bad = OLLAMA.depCheck(TPL[c.executable], c); if (bad) return bad.msg.replace(/^\(500\) Pod \S+:/, `(500) Pod ${c.executable}-${e.id.slice(0, 5)}:`); }
    return '';
  }
  function newExec(c, at, sched, live) {
    const a = ai(); const t = Date.parse(at || now());
    const e = { id: hex('e'), config: c.id, rg: c.rg, status: 'UNKNOWN', target: 'COMPLETED', created: new Date(t).toISOString(), changed: new Date(t).toISOString(), submitted: null, started: null, finished: null,
      outIds: [], metrics: [], custom: [], tags: [], logs: [], sched: sched || '', _p: t + 1500, _r: t + 5000 }; if (live) e._live = true;
    e.err = check(e); e._d = e._r + (e.err ? 3500 : 11000);
    a.executions.push(e); return e;
  }
  ML.newExec = (c, sched) => {
    if (/^genai-(evaluations|optimizations)$/.test(c.scenario) && LP.opRunCfg) { const r = LP.opRunCfg(c, c.rg); if (r.e) { infoDlg('Execution not created', `<p>${esc(r.e)}</p>`, 'sm'); return null; } save(); return jobExec(r.j); }
    const e = newExec(c, now(), sched, true); save(); return e; };
  const blocked = e => { const c = cfgById(e.config); const x = c && execDef(c.scenario, c.executable); return x && x.outA.length && !(ai().osSecrets || []).some(s => s.rg === e.rg && s.name === 'default'); };
  const logL = (e, t, msg, container, stream) => e.logs.push({ t: new Date(t).toISOString(), msg, container: container || 'main', pod: `${e.id}-${(Math.abs(hashS(e.id)) % 9e9 + 1e9).toString().slice(0, 10)}`, stream: stream || 'stdout' });
  const hashS = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; };
  function advance(e, t) {
    let ch = false;
    if (e.status === 'UNKNOWN' && e.target !== 'STOPPED' && t >= e._p) {
      if (blocked(e)) { if (!e.stuck) { e.stuck = true; ch = true; } return ch; }
      if (e.stuck) { e.stuck = false; const d = t - e._p; e._r += d; e._d += d; e._p = t; }
      e.status = 'PENDING'; e.submitted = new Date(e._p).toISOString(); e.changed = e.submitted; ch = true;
    }
    if (e.status === 'PENDING' && t >= e._r) { e.status = 'RUNNING'; e.started = new Date(e._r).toISOString(); e.changed = e.started; startLogs(e); ch = true; }
    if (e.status === 'RUNNING' && t >= e._d) { finish(e, e._d); ch = true; }
    if (e.status === 'STOPPING' && t >= e._s) { e.status = 'STOPPED'; e.finished = new Date(e._s).toISOString(); e.changed = e.finished; logL(e, e._s, 'Received stop request, execution stopped.', 'wait'); ch = true; }
    return ch;
  }
  function settle(e) { let g = 0; while (['UNKNOWN', 'PENDING', 'RUNNING'].includes(e.status) && g++ < 5) advance(e, e._d + 1); }
  function startLogs(e) {
    const c = cfgById(e.config) || {}; const t = e._r;
    logL(e, t, `time="${new Date(t).toISOString()}" level=info msg="Starting Workflow Executor" version=v3.5.10`, 'init');
    Object.entries(c.artifacts || {}).forEach(([n, id], i) => { const art = artById(id); if (art) logL(e, t + 400 + i, `time="${new Date(t + 400).toISOString()}" level=info msg="Getting directory from s3" endpoint=s3-eu-central-1.amazonaws.com key=${art.url.replace(/^ai:\/\/[^/]+\//, 'ai-data/')} path=/argo/inputs/artifacts/${n}.tmp`, 'init'); });
  }
  function finish(e, at) {
    const a = ai(); const c = cfgById(e.config) || {}; const x = execDef(c.scenario, c.executable) || { outA: [] }; const t = at;
    e.finished = new Date(t).toISOString(); e.changed = e.finished;
    if (e.err) {
      e.status = 'DEAD'; logL(e, t - 900, `Traceback (most recent call last):\n  File "/app/src/main.py", line 7, in <module>\n${e.err}`, 'main', 'stderr');
      return;
    }
    e.status = 'COMPLETED';
    // what the container prints: from your own synced workflow file, else the practice repository's hello_pipeline.yaml
    const own = TPL[c.executable] && TPL[c.executable].prints;
    if (own && own.length) own.forEach((ln, k) => logL(e, t - 3000 + k * 10, ln, 'main'));
    else if (c.executable === 'first-pipeline') logL(e, t - 3000, 'Hello from SAP AI Core', 'main');
    const trn = c.executable === 'data-pipeline' || c.executable === 'house-metrics-train';
    if (trn || c.executable === 'code-pipeline') {
      const art = artById((c.artifacts || {}).housedataset); const month = art ? (((art.labels || []).find(l => l.k === PFX + 'month') || {}).v || ((/\/(jan|feb|mar|apr)\b/i.exec(art.url) || [])[1] || 'Jan').replace(/^./, ch => ch.toUpperCase())) : 'Jan';
      const depth = trn ? (parseInt(c.params.DT_MAX_DEPTH, 10) || 8) : 2; const m = metricsFor(depth, month); const at0 = t - 6000;
      logL(e, at0, `Reading ${trn ? '/app/data/train.csv' : 'California housing data'} (${m.n} rows, 8 features)`);
      m.folds.forEach((v, i) => logL(e, at0 + 600 * (i + 1), `Fold ${i + 1} R2: ${v}`));
      if (c.executable === 'code-pipeline') logL(e, t - 2000, `Test Data Score ${m.test}`); else { logL(e, t - 2000, `Test data R2: ${m.test}`); logL(e, t - 1500, 'Finished Training'); }
      // SAP's data tutorial code logs no metrics; the metrics tutorial's house-metrics-train does (seeded data-pipeline runs keep theirs)
      if (c.executable === 'house-metrics-train' || (c.executable === 'data-pipeline' && !e._live)) {
        const iso = s => new Date(at0 + s).toISOString();
        e.metrics = [{ name: 'N_observations', value: m.n, ts: iso(200), step: 0, labels: [] }, ...m.folds.map((v, i) => ({ name: '(Val) Fold R2', value: v, ts: iso(600 * (i + 1)), step: i + 1, labels: [] })),
          { name: 'Test data R2', value: m.test, ts: iso(4100), step: 0, labels: [{ k: 'metrics.ai.sap.com/Artifact.name', v: 'housepricemodel' }] }];
        e.custom = [{ name: 'Feature Importance (verbose)', value: JSON.stringify({ importances_mean: [0.5512, 0.0312, 0.0418, 0.0105, 0.0071, 0.1127, 0.3315, 0.2984].map(v => +(v * (depth / 6)).toFixed(4)), importances_std: [0.0121, 0.0021, 0.0033, 0.0009, 0.0006, 0.0067, 0.0102, 0.0094] }) },
          { name: 'Feature Importance (brief)', value: JSON.stringify({ MedInc: 0.5512, Latitude: 0.3315, Longitude: 0.2984, AveOccup: 0.1127, AveRooms: 0.0418, HouseAge: 0.0312 }) }];
        e.tags = [{ name: 'Validation Method Used', value: 'K-Fold' }, { name: 'Metrics', value: 'R2' }];
      }
    }
    if (c.executable === 'text-clf-train') {
      logL(e, t - 5000, 'Loaded 3,000 labelled feedback texts'); logL(e, t - 3000, 'Accuracy on hold-out set: 0.8933'); logL(e, t - 1500, 'Model saved to /app/model');
      e.metrics = [{ name: 'Accuracy', value: 0.8933, ts: new Date(t - 3000).toISOString(), step: 0, labels: [{ k: 'metrics.ai.sap.com/Artifact.name', v: 'text-model-tutorial' }] }];
    }
    if (ML.execDone) ML.execDone(e, c, (at, msg) => logL(e, at, msg), t);
    x.outA.forEach((o, i) => {
      const art = { id: guid(), name: o.n, kind: o.kind, url: `ai://default/${e.id}/${o.n}`, scenario: c.scenario, desc: '', labels: [], exec: e.id, rg: e.rg, created: new Date(t + 200 + i).toISOString(), changed: new Date(t + 200 + i).toISOString() };
      a.artifacts.push(art); e.outIds.push(art.id);
      const ds = (a.osSecrets || []).find(z => z.name === 'default' && (z.rg || 'default') === e.rg) || { bucket: 'hcp-1a2b3c', path: 'ai-data' };
      const okey = [ds.path, e.id, o.n].filter(Boolean).join('/');
      if (e._live && window.AIC && AIC.os && ds.bucket && trn) AIC.os.put(ds.bucket, okey + '/model.pkl', `pickled DecisionTreeRegressor(max_depth=${(c.params || {}).DT_MAX_DEPTH || ''}) trained by execution ${e.id}`, { size: 18432 });
      logL(e, t + 100, `time="${new Date(t + 100).toISOString()}" level=info msg="Saving artifact ${o.n}" bucket=${ds.bucket} key=${okey}`, 'wait');
    });
  }
  ML.stopExec = list => { const t = Date.now(); list.forEach(e => { if (e._job) { const j = e._job, ti = new Date(t).toISOString(); Object.assign(j, { status: 'STOPPED', target: 'STOPPED', finished: ti, changed: ti, _doneAt: null, _runAt: null }); j.msgs.push({ t: ti, status: 'STOPPED', sev: 'Warning', msg: 'Execution stopped by user.' }); j.logs.push({ t: ti, line: 'Received stop request, execution stopped.' }); return; }
    e.target = 'STOPPED'; e.status = 'STOPPING'; e.changed = new Date(t).toISOString(); e._s = t + 2000; }); };
  ML.CAN_STOP = ['PENDING', 'RUNNING']; ML.CAN_DEL = ['COMPLETED', 'DEAD', 'STOPPED', 'UNKNOWN'];

  /* ================= simulated runtime: deployments ================= */
  function depCheck(d) {
    const c = cfgById(d.config); if (!c) return { code: '05010002', msg: 'Configuration not found.' };
    const x = execDef(c.scenario, c.executable); if (!x) return { code: '05010002', msg: `Executable ${c.executable} not found in scenario ${c.scenario}.` };
    if (c.scenario === 'foundation-models') {
      const ms = fmModels(c.executable); const name = (c.params || {}).modelName || fmDefault(c.executable); const ver = (c.params || {}).modelVersion || 'latest';
      const m = ms.filter(y => y.id === name); const old = !m.length && ALL_MODELS.find(y => y.id === name && y.exec === c.executable);
      if (old) return { code: '05010002', msg: `(400) Model ${name} is retired${old.retire ? ` since ${old.retire}` : ''} and cannot be deployed any more.${old.replacement ? ` Use ${old.replacement} instead.` : ''}` };
      if (!m.length) return { code: '05010002', msg: `(400) Model ${name} is not supported by executable ${c.executable}. Check the parameter modelName of configuration ${c.name}.` };
      if (ver !== 'latest' && !m.some(y => y.version === ver)) return { code: '05010002', msg: `(400) Version ${ver} of model ${name} is not available. Use latest or one of: ${m.map(y => y.version).join(', ')}.` };
    }
    if (c.scenario === 'orchestration') { const f = LP.modelFilter({ config: c.id }); if (f && f.err) return { code: '05010002', msg: `(400) ${f.err}` }; }
    if (window.OLLAMA && TPL[c.executable] && TPL[c.executable].image) { const bad = OLLAMA.depCheck(TPL[c.executable], c); if (bad) return bad; }
    for (const i of x.inA) { const art = artById((c.artifacts || {})[i.n]); if (!art) return { code: '05010002', msg: `(500) Internal Server Error. Storage initializer failed: input artifact ${i.n} not found.` };
      if (!osOk(c.rg, art.url)) return { code: '05010002', msg: `(500) Internal Server Error. Storage initializer failed: object store secret for ${art.url} not found in resource group ${c.rg}.` }; }
    if (ML.depCheckExt) { const r = ML.depCheckExt(d, c, x); if (r) return r; }
    return null;
  }
  function newDep(c, at, duration) {
    const t = Date.parse(at || now()); const created = new Date(t).toISOString();
    const until = duration && duration !== 'Standard' ? new Date(t + duration.n * { Minutes: 6e4, Hours: 36e5, Days: 864e5 }[duration.unit]).toISOString() : null;
    const d = { id: hex('d'), config: c.id, rg: c.rg, status: 'UNKNOWN', target: 'RUNNING', created, changed: created, submitted: null, started: null, finished: null, duration: duration || 'Standard', until, lastGood: null, err: null, _p: t + 1200, _r: t + 4500 };
    ai().deployments.push(d); return d;
  }
  ML.newDep = (c, duration) => { const d = newDep(c, now(), duration); save(); return d; };
  function advDep(d, t) {
    let ch = false;
    if (d.status === 'UNKNOWN' && d.target === 'RUNNING' && d._p && t >= d._p) { d.status = 'PENDING'; d.submitted = d.submitted || new Date(d._p).toISOString(); d.changed = new Date(d._p).toISOString(); ch = true; }
    if (d.status === 'PENDING' && d.target === 'RUNNING' && d._r && t >= d._r) {
      const bad = depCheck(d); const at = new Date(d._r).toISOString(); d.changed = at; ch = true;
      if (bad) { d.status = 'DEAD'; d.finished = at; d.err = bad; d.updErr = d._upd && d.lastGood ? d.lastGood : null; }
      else { d.status = 'RUNNING'; d.started = d.started || at; d.err = null; d.updErr = null; d.lastGood = d.config; }
      d._upd = false; d._r = null;
    }
    if (d.status === 'STOPPING' && t >= d._s) { d.status = 'STOPPED'; d.finished = new Date(d._s).toISOString(); d.changed = d.finished; ch = true; }
    return ch;
  }
  function settleDep(d) { advDep(d, d._r + 1); advDep(d, d._r + 1); advDep(d, Date.parse(d.created) + 7000); }
  ML.stopDep = list => { const t = Date.now(); list.forEach(d => { delete d.ollama; d.target = 'STOPPED'; d.status = 'STOPPING'; d.changed = new Date(t).toISOString(); d._s = t + 2500; }); };
  ML.updateDep = (d, c) => { const t = Date.now(); d.config = c.id; d.status = 'PENDING'; d.target = 'RUNNING'; d.changed = new Date(t).toISOString(); d._r = t + 5000; d._upd = true; d.err = null; d.updErr = null; d.finished = null; };
  ML.CAN_DSTOP = ['PENDING', 'RUNNING']; ML.CAN_DDEL = ['STOPPED', 'DEAD', 'UNKNOWN']; ML.CAN_UPD = ['PENDING', 'RUNNING', 'DEAD'];
  ML.depUrl = d => `${(LP.conn() || { url: 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com' }).url}/v2/inference/deployments/${d.id}`;
  // the model library, Chat and Prompt Management start deployments through this function
  window.Launchpad = window.Launchpad || {};
  window.Launchpad.startDeployment = (c, dur) => {
    c.artifacts = c.artifacts || {}; const m = /^(\d+)([mhd])$/.exec(String(dur || ''));
    const d = newDep(c, now(), m ? { n: +m[1], unit: { m: 'Minutes', h: 'Hours', d: 'Days' }[m[2]] } : 'Standard'); commit('Deployment created'); return d;
  };

  /* ================= simulated runtime: schedules (cron in UTC) ================= */
  function cronField(f, lo, hi) {
    const set = new Set();
    for (const part of String(f).split(',')) {
      const m = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part); if (!m) return null;
      let a = m[1] === '*' ? lo : +m[2]; let b = m[1] === '*' ? hi : m[3] !== undefined ? +m[3] : (m[4] ? hi : a); const st = m[4] ? +m[4] : 1;
      if (hi === 6 && b === 7) b = 6; if (a < lo || b > hi || a > b || st < 1) return null;
      for (let v = a; v <= b; v += st) set.add(v); if (hi === 6 && /(^|[^\d])7$/.test(part)) set.add(0);
    }
    return set;
  }
  function parseCron(s) {
    const f = String(s || '').trim().split(/\s+/); if (f.length !== 5) return null;
    const r = [cronField(f[0], 0, 59), cronField(f[1], 0, 23), cronField(f[2], 1, 31), cronField(f[3], 1, 12), cronField(f[4].replace(/^7$/, '0'), 0, 6)];
    return r.some(x => !x) ? null : { min: r[0], hour: r[1], dom: r[2], mon: r[3], dow: r[4], domAll: f[2] === '*', dowAll: f[4] === '*' };
  }
  function nextCron(s, after) {
    const c = parseCron(s); if (!c) return null; const d = new Date(Math.floor(after / 60000) * 60000 + 60000);
    for (let i = 0; i < 366 * 24 * 60; i++) {
      const dayOk = c.domAll && c.dowAll ? true : c.domAll ? c.dow.has(d.getUTCDay()) : c.dowAll ? c.dom.has(d.getUTCDate()) : (c.dom.has(d.getUTCDate()) || c.dow.has(d.getUTCDay()));
      if (c.mon.has(d.getUTCMonth() + 1) && dayOk && c.hour.has(d.getUTCHours()) && c.min.has(d.getUTCMinutes())) return d.getTime();
      if (!c.mon.has(d.getUTCMonth() + 1) || !dayOk) { d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 1); i += 1439; continue; }
      if (!c.hour.has(d.getUTCHours())) { d.setUTCMinutes(0, 0, 0); d.setUTCHours(d.getUTCHours() + 1); i += 59; continue; }
      d.setUTCMinutes(d.getUTCMinutes() + 1);
    }
    return null;
  }
  ML.parseCron = parseCron; ML.nextCron = nextCron;
  function schedTick(s, t) {
    if (s.status !== 'ACTIVE') return false; const c = cfgById(s.config);
    if (s.mode === 'once') { if (t >= Date.parse(s.at)) { if (c) newExec(c, s.at, s.id, true); s.ran = s.at; s.status = 'INACTIVE'; s.changed = new Date(t).toISOString(); return true; } return false; }
    const from = Math.max(s.last ? Date.parse(s.last) : 0, s.start ? Date.parse(s.start) - 60000 : Date.parse(s.created));
    const n = nextCron(s.cron, from); let ch = false;
    if (s.end && (n == null || n > Date.parse(s.end)) && t >= Date.parse(s.end)) { s.status = 'INACTIVE'; s.changed = new Date(t).toISOString(); return true; }
    if (n != null && t >= n && (!s.end || n <= Date.parse(s.end))) { if (c) newExec(c, new Date(n).toISOString(), s.id, true); s.last = new Date(n).toISOString(); ch = true; }
    return ch;
  }

  function tick() {
    if (!S) return; // the files of the page are still loading
    if (typeof S === 'undefined' || !S || !S.ai || !S.ai.executions) return;
    const a = S.ai; const t = Date.now(); let ch = false;
    a.schedules.forEach(s => { if (schedTick(s, t)) ch = true; });
    a.executions.forEach(e => { if (advance(e, t)) ch = true; });
    let depCh = false; a.deployments.forEach(d => { if (d._p === undefined && d.status === 'UNKNOWN') return; if (advDep(d, t)) { ch = true; depCh = true; } });
    const gone = a.deployments.filter(d => d.until && t >= Date.parse(d.until)); if (gone.length) { a.deployments = a.deployments.filter(d => !gone.includes(d)); ch = true; }
    if (!ch) return; save();
    const h = location.hash.split('?')[0];
    // Chat, Prompt Editor, Orchestration and the Model Library wait for deployments too
    const typing = document.activeElement && /^(INPUT|TEXTAREA|UI5-INPUT|UI5-TEXTAREA)$/.test(document.activeElement.tagName);
    if (depCh && h.startsWith('#/launchpad') && !document.querySelector('.overlay') && !document.querySelector('ui5-popover[open]') && !typing) { render(); return; }
    if (['ml', 'executions', 'deployments', 'schedules', 'aimodels', 'datasets', 'results', 'artifacts', 'configs'].some(p => h === L(p) || h.startsWith(L(p) + '/')) && !document.querySelector('.overlay') && !document.querySelector('ui5-popover[open]') && !document.querySelector('.ml-noref')) render();
  }
  setInterval(tick, 1000);
  ML.tick = tick;

  /* ================= shared screen parts ================= */
  const stHtml = s => LP.op.stHtml(s);
  ML.stHtml = stHtml;
  const idCell = (id, href) => `<div class="ml-id"><span class="lnk" title="${esc(id)}">${esc(id)}</span><ui5-icon name="copy" interactive class="op-cpy" title="Copy ID" data-cb="${cb((el, e) => { if (e) e.stopPropagation(); copy(id); })}"></ui5-icon></div>`;
  ML.idCell = idCell;
  const sortIc = k => `<ui5-icon name="${(M().sort[k] || 'desc') === 'desc' ? 'sort-descending' : 'sort-ascending'}" interactive class="ml-sort" title="Sort" data-cb="${cb(() => { M().sort[k] = (M().sort[k] || 'desc') === 'desc' ? 'asc' : 'desc'; render(); })}"></ui5-icon>`;
  const sorted = (k, list, f = x => x.created) => list.slice().sort((x, y) => ((M().sort[k] || 'desc') === 'desc' ? -1 : 1) * (Date.parse(f(x)) - Date.parse(f(y))));
  ML.sortIc = sortIc; ML.sorted = sorted;
  // list frame: breadcrumbs, then a card with "Title (n)", search and toolbar buttons
  function listPage(crumb, body, after) {
    return { full: true, cls: 'lp-page ml-page', html: `<div class="lp-head ml-lhead">${crumbs([CR, { label: crumb }])}</div><div class="lp-body ml-body">${body}</div>`, after: () => { wireSearch(); if (after) after(); } };
  }
  ML.listPage = listPage;
  const toolbar = (title, n, right, q) => `<div class="ml-tb"><h2 class="ml-cnt" data-t="${esc(title)}">${esc(title)} (${n})</h2><span class="grow"></span>${q ? `<ui5-input class="ml-q" data-k="${esc(q)}" placeholder="Search" value="${esc(M().q[q] || '')}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` : ''}${right || ''}</div>`;
  ML.toolbar = toolbar;
  // search filters the rows in place (data-s holds the searchable text), so the input keeps its focus
  function wireSearch(root) {
    $$('.ml-q', root || document).forEach(inp => {
      const apply = () => { const v = String(inp.value || '').toLowerCase(); M().q[inp.dataset.k] = inp.value; const card = inp.closest('.ml-card, .ml-sec, .ml-pane') || document;
        let n = 0; $$('tr[data-s]', card).forEach(tr => { const on = !v || tr.dataset.s.includes(v); tr.style.display = on ? '' : 'none'; if (on) n++; });
        const h = $('.ml-cnt', card); if (h && h.dataset.t) h.textContent = `${h.dataset.t} (${n})`;
        const none = $('.ml-nomatch', card); if (none) none.style.display = n || !$$('tr[data-s]', card).length ? 'none' : ''; };
      inp.addEventListener('input', apply); if (inp.value) apply();
    });
  }
  ML.wireSearch = wireSearch;
  const nav = '<td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td>';
  ML.navTd = nav;
  // object page header: title, actions, attributes, collapse and pin; tabs below
  function objPage(o) {
    const m = M(); const hid = m.hdr;
    const html = `<div class="lp-head ml-ohead ${hid ? 'hd-col' : ''}">${crumbs([CR].concat(o.trail))}
        <div class="lp-tl"><h1>${o.title}</h1><div class="acts">${o.acts || ''}</div></div>
        ${hid ? '' : `<div class="ml-attrs">${o.attrs.map(col => `<div class="ml-acol">${col.map(([k, v]) => `<div class="a"><div class="k">${k}:</div><div class="v">${v}</div></div>`).join('')}</div>`).join('')}</div>`}
        <div class="op-hdrctl"><ui5-button design="Transparent" icon="${hid ? 'slim-arrow-down' : 'slim-arrow-up'}" tooltip="${hid ? 'Expand Header' : 'Collapse Header'}" class="ml-hc" data-cb="${cb(() => { m.hdr = !m.hdr; render(); })}"></ui5-button><ui5-button design="Transparent" icon="pushpin-off" tooltip="Pin Header" data-cb="${cb(el => { el.icon = el.icon === 'pushpin-on' ? 'pushpin-off' : 'pushpin-on'; })}"></ui5-button></div>
        ${o.tabs ? `<ui5-tabcontainer class="pm-tabs ml-tabs" collapsed fixed>${o.tabs.map(t => t.sub ? `<ui5-tab text="${esc(t.l)}" data-t="${t.k}" ${o.tab === t.k || t.sub.some(s => s[0] === o.tab) ? 'selected' : ''}>${t.sub.map(s => `<ui5-tab slot="items" text="${esc(s[1])}" data-t="${s[0]}" ${o.tab === s[0] ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tab>` : `<ui5-tab text="${esc(t.l)}" data-t="${t.k}" ${o.tab === t.k ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>` : ''}</div>
      <div class="lp-body ml-dbody">${o.body}</div>`;
    return { full: true, cls: 'lp-page ml-page', html, after: () => {
      const tc = $('.ml-tabs'); if (tc) tc.addEventListener('tab-select', ev => { o.onTab(ev.detail.tab.dataset.t); });
      wireSearch(); if (o.after) o.after();
    } };
  }
  ML.objPage = objPage;
  // collapsible section with a count and its own search, as on the executable and configuration pages
  function sec(k, title, n, inner, search, right) {
    const c = M().col; const shut = c[k];
    return `<section class="ml-sec"><div class="ml-sh"><ui5-icon name="${shut ? 'navigation-right-arrow' : 'navigation-down-arrow'}" interactive class="ml-tw" title="${shut ? 'Expand' : 'Collapse'}" data-cb="${cb(() => { c[k] = !c[k]; render(); })}"></ui5-icon><h3 class="ml-cnt" data-t="${esc(title)}">${esc(title)} (${n})</h3><span class="grow"></span>${right || ''}${search && !shut ? `<ui5-input class="ml-q" data-k="${esc(k)}" placeholder="${esc(search === true ? 'Search' : search)}" value="${esc(M().q[k] || '')}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` : ''}</div>${shut ? '' : inner}</section>`;
  }
  ML.sec = sec;
  const showMore = (text, n = 42) => { text = String(text || ''); if (text.length <= n) return esc(text) || '-'; return `<span class="ml-more"><span class="s">${esc(text.slice(0, n))}…</span><span class="f">${esc(text)}</span><ui5-link class="ml-sm" data-cb="${cb(el => { const w = el.closest('.ml-more'); w.classList.toggle('open'); el.textContent = w.classList.contains('open') ? 'Show Less' : 'Show More'; })}">Show More</ui5-link></span>`; };
  ML.showMore = showMore;
  const labelsCell = labels => `<span class="ml-lab" ${labels.length ? `data-cb="${cb((el, e) => { if (e) e.stopPropagation(); LP.pop(el, `<div class="ml-lpop"><b>Labels (${labels.length})</b><table class="pm-tab">${labels.map(l => `<tr><td class="mono">${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('')}</table></div>`); })}"` : ''}>${labels.length}<ui5-icon name="tags"></ui5-icon></span>`;
  ML.labelsCell = labelsCell;
  const empty = (title, sub, acts) => `<div class="ml-empty">${illus('NoEntries', title, sub || '', acts || '')}</div>`;
  ML.empty = empty;
  const notFound = (what, href, crumb) => listPage(crumb, empty(`${what} not found`, 'It may have been deleted.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(href))}">Go to ${crumb.replace(/^All /, '')}</ui5-button>`));
  const json = o => `<pre class="ml-json">${esc(JSON.stringify(o, null, 4))}</pre>`;
  ML.json = json;
  const scName = id => { const s = scen(id); return s ? s.name : id; };
  ML.scName = scName;

  /* ================= Overview ================= */
  LP.pages.ml = () => {
    const c = LP.conn(); if (!c) return LP.nothing('Select an AI API connection in Workspaces first.');
    const a = ai(); const m = M(); const sel = m.ovRg || ''; const rgs = a.rgs.map(r => r.id); const show = sel ? [sel] : rgs;
    const scs = scenarios();
    const bars = (rows, unit) => { const max = Math.max(1, ...rows.map(r => r[1])); const nice = max <= 4 ? max : Math.ceil(max / 2) * 2; const W = 380, rowH = 34, H = rows.length * rowH + 30, L0 = 88;
      const x = v => L0 + v / nice * (W - L0 - 16); const ticks = nice <= 4 ? [...Array(nice + 1).keys()] : [0, nice / 4, nice / 2, nice * 3 / 4, nice].map(v => Math.round(v));
      return `<svg class="chart ml-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="Count per resource group">${ticks.map(v => `<line x1="${x(v)}" x2="${x(v)}" y1="4" y2="${H - 24}" class="grid"/><text x="${x(v)}" y="${H - 8}" class="tick" text-anchor="middle">${v}</text>`).join('')}
        ${rows.map(([rg, v], i) => { const y = 8 + i * rowH; const w = Math.max(0, x(v) - L0); return `<text x="${L0 - 6}" y="${y + 15}" class="tick" text-anchor="end">${esc(rg)}</text>${w ? `<path d="M${L0},${y + 4}H${L0 + w - 4}Q${L0 + w},${y + 4} ${L0 + w},${y + 8}V${y + 18}Q${L0 + w},${y + 22} ${L0 + w - 4},${y + 22}H${L0}Z" fill="${CHART_COLORS[0]}" data-tip="Resource Group: <b>${esc(rg)}</b><br>${unit}: <b>${v}</b>"/>` : ''}<rect x="${L0}" y="${y}" width="${W - L0}" height="${rowH - 4}" fill="transparent" data-tip="Resource Group: <b>${esc(rg)}</b><br>${unit}: <b>${v}</b>"/>`; }).join('')}</svg>`; };
    const card = (title, n, chartTitle, svg, legend) => `<div class="ml-ocard"><div class="ml-ochd"><div class="t">${title}</div><div class="n">${n}</div></div><div class="ml-ocb"><div class="ct">${chartTitle}</div>${svg}<div class="ml-leg"><span class="sw"></span>${legend}</div></div></div>`;
    const cnt = (f) => show.map(r => [r, f(r)]);
    const exN = cnt(r => (a.executions || []).filter(e => e.rg === r).length); const dpN = cnt(r => a.deployments.filter(d => d.rg === r && d.status === 'RUNNING').length); const arN = cnt(r => arts(null, r).filter(x => x.kind === 'dataset' || x.kind === 'model').length);
    const sum = l => l.reduce((s, x) => s + x[1], 0);
    // scenarios by number of executables (column chart)
    const SW = 420, SH = 190, maxE = Math.max(2, ...scs.map(s => s.execs.length)); const top = maxE <= 6 ? (maxE % 2 ? maxE + 1 : maxE) : Math.ceil(maxE / 4) * 4; const bw = Math.min(46, (SW - 40) / scs.length * .62);
    const sy = v => 10 + (SH - 40) * (1 - v / top);
    const scSvg = `<svg class="chart ml-cols" viewBox="0 0 ${SW} ${SH}" role="img" aria-label="Scenarios by number of executables">${[0, top / 2, top].map(v => `<line x1="34" x2="${SW - 6}" y1="${sy(v)}" y2="${sy(v)}" class="grid"/><text x="28" y="${sy(v) + 4}" class="tick" text-anchor="end">${v}</text>`).join('')}
      ${scs.map((s, i) => { const band = (SW - 40) / scs.length; const x0 = 36 + band * i + (band - bw) / 2; const y0 = sy(s.execs.length); const h = sy(0) - y0; const tip = `Scenario: <b>${esc(s.name)}</b><br>Number of Executables: <b>${s.execs.length}</b>`;
        return `<path d="M${x0},${sy(0)}V${y0 + 4}Q${x0},${y0} ${x0 + 4},${y0}H${x0 + bw - 4}Q${x0 + bw},${y0} ${x0 + bw},${y0 + 4}V${sy(0)}Z" fill="${CHART_COLORS[0]}" data-tip="${tip}"/><text x="${x0 + bw / 2}" y="${SH - 12}" class="tick" text-anchor="middle">${esc(s.name.length > 11 ? s.name.slice(0, 10) + '…' : s.name)}</text><rect x="${36 + band * i}" y="0" width="${band}" height="${SH - 24}" fill="transparent" data-tip="${tip}" class="hit" data-cb="${cb(() => go(L('scenarios/' + encodeURIComponent(s.id))))}"/>`; }).join('')}</svg>`;
    const panel = (k, title, inner, right) => `<div class="ml-opanel"><div class="ml-oph"><ui5-icon name="${m.col['ov' + k] ? 'navigation-right-arrow' : 'navigation-down-arrow'}" interactive class="ml-tw" data-cb="${cb(() => { m.col['ov' + k] = !m.col['ov' + k]; render(); })}"></ui5-icon><h2>${title}</h2><span class="grow"></span>${m.col['ov' + k] ? '' : right || ''}</div>${m.col['ov' + k] ? '' : inner}</div>`;
    const body = `${learn('The <b>Overview</b> counts what exists in the SAP AI Core tenant of this connection, across all resource groups: <b>scenarios</b> (with their executables, shared by all groups), and per resource group the <b>executions</b> (training runs), active (running) <b>deployments</b>, and registered <b>artifacts</b> (datasets and models). Hover a bar for the number; choose a scenario column to open it.', 'docs')}
      ${panel('t', 'Main Tenant Charts', `<div class="ml-ocards">${card('Scenarios', scs.length, 'By Number of Executables', scSvg, 'Number of Executables')}</div>`)}
      ${panel('r', 'Resource Group Charts', `<div class="ml-ocards">${card('Executions', sum(exN), 'Count per Resource Group', bars(exN, 'Number of Executions'), 'Number of Executions')}${card('Deployments', sum(dpN), 'Count per Resource Group', bars(dpN, 'Number of Deployments'), 'Number of Deployments')}${card('Artifacts', sum(arN), 'Count per Resource Group', bars(arN, 'Number of Artifacts'), 'Number of Artifacts')}</div>
        <details class="ml-tview"><summary>Show the numbers as a table</summary><table class="pm-tab"><thead><tr><th>Resource Group</th><th>Executions</th><th>Running Deployments</th><th>Datasets and Models</th></tr></thead><tbody>${show.map((r, i) => `<tr><td>${esc(r)}</td><td>${exN[i][1]}</td><td>${dpN[i][1]}</td><td>${arN[i][1]}</td></tr>`).join('')}</tbody></table></details>`,
      `<ui5-label show-colon>Resource Group</ui5-label><ui5-select class="ml-ovrg" accessible-name="Resource Group"><ui5-option value="" ${sel ? '' : 'selected'}>All Resource Groups</ui5-option>${rgs.map(r => `<ui5-option value="${esc(r)}" ${sel === r ? 'selected' : ''}>${esc(r)}</ui5-option>`).join('')}</ui5-select>`)}`;
    return { full: true, cls: 'lp-page ml-page', html: `<div class="lp-head ml-lhead">${crumbs([CR, { label: 'Overview' }])}<div class="lp-tl"><h1>Overview: ${esc(c.name)} (${sel ? esc(sel) : 'All Resource Groups'})</h1><div class="acts"><ui5-button icon="refresh" tooltip="Refresh" data-cb="${cb(() => { tick(); render(); toast('Refreshed'); })}"></ui5-button></div></div></div><div class="lp-body ml-body">${body}</div>`,
      after: () => { const s = $('.ml-ovrg'); if (s) s.addEventListener('change', e => { m.ovRg = e.detail.selectedOption.value; render(); }); } };
  };

  /* ================= Scenarios ================= */
  LP.pages.scenarios = ctx => {
    if (!LP.conn()) return LP.nothing('Select an AI API connection in Workspaces first.');
    const id = ctx.parts[1]; if (id && ctx.parts[2] === 'executables' && ctx.parts[3]) return execPage(id, ctx.parts[3]);
    if (id) { const s = scen(id); return s ? scenPage(s) : notFound('Scenario', L('scenarios'), 'All Scenarios'); }
    const list = sorted('scen', scenarios());
    const rows = list.map(s => `<tr tabindex="0" data-s="${esc((s.name + ' ' + s.id + ' ' + s.desc).toLowerCase())}" data-cb="${cb(() => go(L('scenarios/' + encodeURIComponent(s.id))))}"><td><b>${esc(s.name)}</b><div class="ml-sub">${esc(s.id)}</div></td><td class="ml-desc">${showMore(s.desc, 48)}</td><td class="nw">${esc(ts(s.created))}</td><td class="nw">${esc(ts(s.changed))}</td><td class="num">${s.execs.length}</td><td class="num">${s.versions.length}</td>${nav}</tr>`).join('');
    const body = `${learn('A <b>scenario</b> is the technical realization of an AI use case and groups its <b>executables</b>: workflow executables train a model or run batch inference, serving executables deploy a model. <b>foundation-models</b> and <b>orchestration</b> come with the generative AI hub; your own scenarios appear when an application in SAP AI Core Administration syncs templates from Git (scenario ID, name and version come from the template annotations). Scenarios are shared by all resource groups.', 'docs')}
      <div class="lp-card ml-card">${toolbar('Scenarios', list.length, '', 'scen')}
      <table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Description</th><th>Created On ${sortIc('scen')}</th><th>Changed On</th><th class="num">Executables</th><th class="num">Versions</th><th class="nav"></th></tr></thead><tbody>${rows}</tbody></table><div class="ml-nomatch" style="display:none">No scenarios match your search.</div></div>`;
    return listPage('All Scenarios', body);
  };
  function scenPage(s) {
    const m = M(); const tab = m.tab.scen || 'overview'; const wf = s.execs.filter(e => e.kind === 'workflow'); const sv = s.execs.filter(e => e.kind === 'serving');
    const tpls = (ai().templates || []).filter(t => t.revs && t.scenario === s.id);
    const vers = s.versions.length ? s.versions : ['0.0.1'];
    const vchart = (list, label) => { const W = 240, H = 170; const counts = vers.map(v => list.filter(e => e.ver === v).length); const top = Math.max(1, ...counts); const bw = Math.min(70, (W - 40) / vers.length * .6); const y = v => 12 + (H - 50) * (1 - v / top);
      return `<svg class="chart ml-cols" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} by version">${[0, top].map(v => `<line x1="30" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="24" y="${y(v) + 4}" class="tick" text-anchor="end">${v}</text>`).join('')}
        ${vers.map((v, i) => { const band = (W - 36) / vers.length; const x0 = 32 + band * i + (band - bw) / 2; const n = counts[i]; const tip = `Version: <b>${esc(v)}</b><br>${label}: <b>${n}</b>`; return `${n ? `<path d="M${x0},${y(0)}V${y(n) + 4}Q${x0},${y(n)} ${x0 + 4},${y(n)}H${x0 + bw - 4}Q${x0 + bw},${y(n)} ${x0 + bw},${y(n) + 4}V${y(0)}Z" fill="${CHART_COLORS[0]}" data-tip="${tip}"/>` : ''}<rect x="${32 + band * i}" y="0" width="${band}" height="${H - 36}" fill="transparent" data-tip="${tip}"/><text x="${x0 + bw / 2}" y="${H - 24}" class="tick" text-anchor="middle">${esc(v)}</text>`; }).join('')}<text x="${W / 2 + 12}" y="${H - 4}" class="tick" text-anchor="middle">Version</text></svg>`; };
    const card = (t, svg, leg) => `<div class="ml-ocard sm"><div class="ml-ochd"><div class="t b">${t}</div></div><div class="ml-ocb"><div class="ct">By Version</div>${svg}<div class="ml-leg"><span class="sw"></span>${leg}</div></div></div>`;
    const ver = m.scVer || ''; const vis = l => l.filter(e => !ver || e.ver === ver);
    const exTab = (title, list, k) => sec(k, title, vis(list).length, `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Description</th><th>Scenario Version</th><th>Created On</th><th class="num">Parameters</th><th class="num">Artifacts</th><th class="nav"></th></tr></thead><tbody>${vis(list).map(e => `<tr tabindex="0" data-s="${esc((e.name + ' ' + e.id + ' ' + e.desc).toLowerCase())}" data-cb="${cb(() => go(L(`scenarios/${encodeURIComponent(s.id)}/executables/${encodeURIComponent(e.id)}`)))}"><td><b>${esc(e.name)}</b></td><td class="ml-desc">${showMore(e.desc, 40)}</td><td>${esc(e.ver)}</td><td class="nw">${esc(ts(e.created))}</td><td class="num">${e.params.length}</td><td class="num">${e.inA.length + e.outA.length}</td>${nav}</tr>`).join('') || `<tr class="none"><td colspan="7">No ${title.toLowerCase()}${ver ? ` in version ${esc(ver)}` : ''}.</td></tr>`}</tbody></table>`, true);
    const delRev = t => confirmDlg('Delete Revision', `<p>Delete the newest revision of prompt template <b>${esc(t.name)}</b> (version ${esc(t.version)})?${t.revs.length === 1 ? ' It is the only revision, so the template is deleted.' : ''}</p>`, () => { t.revs.pop(); const a = ai(); if (!t.revs.length) a.templates = a.templates.filter(x => x !== t); else LP.mirrorTemplate(t); commit(t.revs.length ? 'Revision deleted' : 'Prompt template deleted'); }, 'Delete', true);
    const tplTab = `<div class="lp-card ml-card">${toolbar('Prompt Templates', tpls.length, '', 'sctpl')}<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Version</th><th>Access Level</th><th>Resource Group</th><th class="num">Revisions</th><th>Changed On</th><th></th><th class="nav"></th></tr></thead><tbody>${tpls.map(t => `<tr tabindex="0" data-s="${esc(t.name.toLowerCase())}" data-cb="${cb(() => { if (t.access === 'Tenant' || t.rg === ai().rg) go(L('prompts/t/' + t.tid)); else toast(`Select resource group ${t.rg} in Workspaces to open this template`); })}"><td><b>${esc(t.name)}</b></td><td>${esc(t.version)}</td><td>${esc(t.access)}</td><td>${esc(t.access === 'Tenant' ? '-' : t.rg)}</td><td class="num">${t.revs.length}</td><td class="nw">${esc(ts(t.modified))}</td><td><ui5-button design="Transparent" icon="delete" tooltip="Delete Revision" data-cb="${cb(() => delRev(t))}"></ui5-button></td>${nav}</tr>`).join('') || '<tr class="none"><td colspan="8">No prompt templates use this scenario.</td></tr>'}</tbody></table></div>`;
    const body = tab === 'overview' ? `<div class="ml-ocards">${card('Workflow Executables', vchart(wf, 'Number of Workflow Executables'), 'Number of Workflow Executables')}${card('Serving Executables', vchart(sv, 'Number of Serving Executables'), 'Number of Serving Executables')}</div>`
      : tab === 'templates' ? tplTab
      : `<div class="ml-show"><ui5-label show-colon>Show</ui5-label><ui5-select class="ml-scver" accessible-name="Show"><ui5-option value="" ${ver ? '' : 'selected'}>All Versions</ui5-option>${s.versions.map(v => `<ui5-option value="${esc(v)}" ${ver === v ? 'selected' : ''}>${esc(v)}</ui5-option>`).join('')}</ui5-select></div>
        ${tab !== 'ex-serving' ? exTab('Workflow Executables', wf, 'scwf') : ''}${tab !== 'ex-workflow' ? exTab('Serving Executables', sv, 'scsv') : ''}`;
    return objPage({ trail: [{ label: 'All Scenarios', href: L('scenarios') }, { label: 'Scenario Details' }], title: esc(s.name),
      acts: `<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button>`,
      attrs: [[['Scenario ID', esc(s.id)], ['Description', showMore(s.desc, 40)]], [['Created On', esc(ts(s.created))], ['Changed On', esc(ts(s.changed))]]].concat(s.global ? [] : [[['Synced By', `<ui5-link data-cb="${cb(() => go(L('apps/' + encodeURIComponent(s.execs[0].app))))}">${esc(s.execs[0].app)}</ui5-link>`]]]),
      tabs: [{ k: 'overview', l: 'Overview' }, { k: 'executables', l: `Executables (${s.execs.length})`, sub: [['ex-workflow', `Workflow Executables (${wf.length})`], ['ex-serving', `Serving Executables (${sv.length})`]] }, { k: 'templates', l: `Prompt Templates (${tpls.length})` }],
      tab, onTab: k => { m.tab.scen = k; render(); }, body: `<div class="ml-wrap">${body}</div>`,
      after: () => { const v = $('.ml-scver'); if (v) v.addEventListener('change', e => { m.scVer = e.detail.selectedOption.value; render(); }); } });
  }
  function execPage(sid, eid) {
    const s = scen(decodeURIComponent(sid)); const x = s && s.execs.find(e => e.id === decodeURIComponent(eid)); if (!x) return notFound('Executable', L('scenarios'), 'All Scenarios');
    const pt = x.params.length ? `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Type</th><th>Default Value</th><th>Description</th></tr></thead><tbody>${x.params.map(p => `<tr data-s="${esc(p.n.toLowerCase())}"><td><b>${esc(p.n)}</b></td><td>${esc(p.type)}</td><td>${p.def !== undefined ? esc(p.def) : '<span class="muted">- (mandatory)</span>'}</td><td class="ml-desc">${showMore(p.desc || '', 60)}</td></tr>`).join('')}</tbody></table>` : '<p class="ml-none">This executable has no parameters.</p>';
    const at = (list, out) => list.length ? `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Kind</th></tr></thead><tbody>${list.map(i => `<tr data-s="${esc(i.n.toLowerCase())}"><td><b>${esc(i.n)}</b></td><td>${esc(i.kind)}</td></tr>`).join('')}</tbody></table>` : `<p class="ml-none">This executable has no ${out ? 'output' : 'input'} artifacts.</p>`;
    const labs = x.labels.concat([['scenarios.ai.sap.com/id', s.id], ['ai.sap.com/version', x.ver]]);
    const body = `<div class="ml-wrap">${learn(x.kind === 'workflow' ? 'A <b>workflow executable</b> (an Argo WorkflowTemplate in SAP AI Core) trains a model or runs batch inference. Its <b>placeholders</b> are the parameters and input artifacts: a <b>configuration</b> fills them, and <b>Create Execution</b> runs it. Output artifacts are registered automatically when the execution completes.' : 'A <b>serving executable</b> (a ServingTemplate in SAP AI Core) serves a model for online inference. A <b>configuration</b> fills its parameters and input artifacts (usually a model); a <b>deployment</b> runs it and gives you an inference URL.', 'docs')}
      ${sec('xp', 'Parameters', x.params.length, pt, true)}${sec('xi', 'Input Artifacts', x.inA.length, at(x.inA), true)}${sec('xo', 'Output Artifacts', x.outA.length, at(x.outA, true), true)}
      ${sec('xl', 'Labels', labs.length, `<table class="pm-tab ml-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${labs.map(([k, v]) => `<tr data-s="${esc(k.toLowerCase())}"><td class="mono">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`, true)}</div>`;
    return objPage({ trail: [{ label: 'All Scenarios', href: L('scenarios') }, { label: s.name, href: L('scenarios/' + encodeURIComponent(s.id)) }, { label: 'Executable Details' }], title: esc(x.name),
      acts: `<ui5-button design="Emphasized" data-cb="${cb(() => { if (!LP.rgObj()) { toast('Select a resource group in Workspaces first'); return; } ML.wizConfig({ sc: s.id, ver: x.ver, ex: x.id }); })}">Create Configuration</ui5-button>`,
      attrs: [[['Executable ID', esc(x.id)], ['Description', showMore(x.desc, 40)]], [['Scenario Version', esc(x.ver)], ['Deployable', x.kind === 'serving' ? 'Yes' : 'No']], [['Created On', esc(ts(x.created))]]], body });
  }

  /* ================= Configurations ================= */
  const filt = k => M().f[k] = M().f[k] || {};
  const filtTokens = (k, labels) => { const f = filt(k); const on = Object.entries(f).filter(([, v]) => v && (!Array.isArray(v) || v.length)); if (!on.length) return '';
    return `<div class="op-ftok ml-ftok"><span class="l">Filtered By:</span>${on.map(([n, v]) => `<span class="op-tok">${esc(labels[n] || n)}: ${esc(Array.isArray(v) ? v.map(c => `${PFX}${c.k} ${c.op} ${c.v}`).join('; ') : v)}<ui5-icon name="decline" interactive title="Remove" data-cb="${cb(() => { delete f[n]; render(); })}"></ui5-icon></span>`).join('')}<span class="grow"></span><ui5-button design="Transparent" data-cb="${cb(() => { M().f[k] = {}; render(); })}">Clear All</ui5-button></div>`; };
  ML.filt = filt; ML.filtTokens = filtTokens;
  const FL = { id: 'ID', conf: 'Configuration ID', status: 'Status', sc: 'Scenario', ver: 'Version', ex: 'Executable', name: 'Name', exec: 'Execution ID', labels: 'Labels' };
  const matchSc = (f, c) => (!f.sc || (c && c.scenario === f.sc)) && (!f.ver || (c && c.version === f.ver)) && (!f.ex || (c && c.executable === f.ex));
  LP.pages.configs = ctx => LP.needRg(() => {
    const id = ctx.parts[1]; if (id) { const c = cfgById(id); return c && c.rg === ai().rg ? cfgPage(c) : notFound('Configuration', L('configs'), 'All Configurations'); }
    const f = filt('configs');
    const list = sorted('configs', LP.inRg(ai().configs).filter(c => (!f.id || c.id === f.id) && matchSc(f, c)));
    const rows = list.map(c => { const x = execDef(c.scenario, c.executable);
      return `<tr tabindex="0" data-s="${esc(c.name.toLowerCase())}" data-cb="${cb(() => go(L('configs/' + c.id)))}"><td><b>${esc(c.name)}</b>${idCell(c.id)}</td><td>${esc(scName(c.scenario))}<div class="ml-sub">Version ${esc(c.version)}</div></td><td>${esc(x ? x.name : c.executable)}</td><td class="nw">${esc(ts(c.created))}</td><td class="num">${Object.keys(c.params || {}).length}</td><td class="num">${Object.keys(c.artifacts || {}).length}</td>${nav}</tr>`; }).join('');
    const body = `${learn('A <b>configuration</b> binds values to the placeholders of one executable: <b>parameters</b> (for a generative AI model: modelName and modelVersion) and <b>input artifacts</b> (datasets for training, models for serving). Open a configuration to start an <b>execution</b> (workflow executables) or a <b>deployment</b> (serving executables). Configurations belong to one resource group and cannot be changed; create a new one instead. A configuration that no execution or deployment uses can be deleted (open it and choose <b>Delete</b>).', 'docs')}
      <div class="lp-card ml-card">${toolbar('Configurations', list.length, `<ui5-button design="Emphasized" class="ml-create" data-cb="${cb(() => ML.wizConfig())}">Create</ui5-button><ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => filterDlg('configs'))}"></ui5-button>`, 'configs')}
      ${filtTokens('configs', Object.assign({}, FL, { id: 'Configuration ID' }))}
      <table class="pm-tab ml-tab"><thead><tr><th>Name / ID</th><th>Scenario</th><th>Executable</th><th>Created On ${sortIc('configs')}</th><th class="num">Parameters</th><th class="num">Input Artifacts</th><th class="nav"></th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="7">${ai().configs.some(c => c.rg === ai().rg) ? 'No configurations match the filter.' : 'No configurations yet. Choose Create.'}</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No configurations match your search.</div></div>`;
    return listPage('All Configurations', body);
  });
  ML.paramRows = (c, x) => {
    const ps = x ? x.params : Object.keys(c.params || {}).map(n => ({ n, type: 'string' })); const val = p => (c.params || {})[p.n];
    const mand = ps.filter(p => p.def === undefined), opt = ps.filter(p => p.def !== undefined);
    const row = p => `<tr data-s="${esc(p.n.toLowerCase())}"><td><b>${esc(p.n)}</b></td><td class="ml-desc">${showMore(p.desc || '', 36)}</td><td>${esc(p.type)}</td><td>${val(p) !== undefined && val(p) !== '' ? esc(val(p)) : ''}${p.def !== undefined ? `<div class="ml-sub">Default: ${esc(p.def)}</div>` : ''}</td></tr>`;
    return ps.length ? `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Description</th><th>Type</th><th>Value</th></tr></thead><tbody>${mand.length ? `<tr class="grp"><td colspan="4">Mandatory Parameters</td></tr>${mand.map(row).join('')}` : ''}${opt.length ? `<tr class="grp"><td colspan="4">Optional Parameters</td></tr>${opt.map(row).join('')}` : ''}</tbody></table>` : '<p class="ml-none">This configuration has no parameters.</p>';
  };
  ML.artRows = (c, x) => {
    const ins = x ? x.inA : Object.keys(c.artifacts || {}).map(n => ({ n, kind: '' }));
    return ins.length ? `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Description</th><th>Labels</th><th>Type</th><th>Assigned Artifact</th></tr></thead><tbody>${ins.map(i => { const art = artById((c.artifacts || {})[i.n]);
      return `<tr data-s="${esc(i.n.toLowerCase())}"><td><b>${esc(i.n)}</b></td><td>${art ? showMore(art.desc || '', 30) : ''}</td><td>${labelsCell(art ? art.labels || [] : [])}</td><td>${esc(i.kind || (art && art.kind) || '')}</td><td>${art ? `<ui5-link data-cb="${cb(() => openArt(art))}">${esc(art.name)}</ui5-link><div class="ml-sub mono">${esc(art.id)}</div>` : `<span class="ml-miss">${(c.artifacts || {})[i.n] ? 'Artifact deleted' : 'Not assigned'}</span>`}</td></tr>`; }).join('')}</tbody></table>` : '<p class="ml-none">No input artifacts are defined for this executable.</p>';
  };
  function openArt(art) { if (art.ext === 'op') go(L('optimizations/artifact/' + art.id)); else go(L(`${KINDS[art.kind][2]}/${art.id}`)); }
  ML.openArt = openArt;
  function cfgPage(c) {
    const x = execDef(c.scenario, c.executable); const serving = x ? x.kind === 'serving' : c.scenario !== 'learning';
    const used = { ex: (ai().executions || []).filter(e => e.config === c.id).concat(jobsIn(c.rg).filter(e => e.config === c.id)), dep: ai().deployments.filter(d => d.config === c.id) };
    const inUse = used.dep.length || used.ex.length;
    const del = `<ui5-button class="ml-cdel" ${inUse ? `disabled tooltip="Delete the ${used.dep.length ? 'deployments' : 'executions'} of this configuration first"` : ''} data-cb="${cb(() => confirmDlg('Delete Configuration', `<p>Delete configuration ${esc(c.name)} (${c.id})? This can't be undone.</p>`, () => { ai().configs = ai().configs.filter(y => y !== c); if (window.PR) PR.emit('ml-cfg-delete', { id: c.id, name: c.name, scenario: c.scenario }); go(L('configs')); commit('Configuration deleted'); }, 'Delete', true))}">Delete</ui5-button>`;
    const body = `<div class="ml-wrap">${!x ? `<ui5-message-strip design="Critical" hide-close-button class="ml-strip">Executable ${esc(c.executable)} is no longer available in scenario ${esc(c.scenario)}. Executions and deployments with this configuration fail until the template is synced again.</ui5-message-strip>` : ''}
      ${sec('cp', 'Parameters', x ? x.params.length : Object.keys(c.params || {}).length, ML.paramRows(c, x), true)}${sec('ca', 'Input Artifacts', x ? x.inA.length : Object.keys(c.artifacts || {}).length, ML.artRows(c, x), true)}
      ${sec('cu', serving ? 'Deployments' : 'Executions', serving ? used.dep.length : used.ex.length, `<table class="pm-tab ml-tab"><thead><tr><th>ID</th><th>Status</th><th>Created On</th><th class="nav"></th></tr></thead><tbody>${(serving ? used.dep : used.ex).map(r => `<tr tabindex="0" data-s="${r.id}" data-cb="${cb(() => go(L((serving ? 'deployments/' : 'executions/') + r.id)))}"><td class="mono">${r.id}</td><td>${stHtml(r.status)}</td><td class="nw">${esc(ts(r.created))}</td>${nav}</tr>`).join('') || `<tr class="none"><td colspan="4">This configuration has no ${serving ? 'deployments' : 'executions'} yet.</td></tr>`}</tbody></table>`)}</div>`;
    return objPage({ trail: [{ label: 'All Configurations', href: L('configs') }, { label: 'Configuration Details' }], title: esc(c.name),
      acts: (serving ? `<ui5-button design="Emphasized" class="ml-cdep" data-cb="${cb(() => ML.wizDeploy({ sc: c.scenario, ex: c.executable, cfg: c.id, step: 3 }))}">Create Deployment</ui5-button>`
        : `<ui5-button design="Emphasized" class="ml-cexe" data-cb="${cb(() => { const e = ML.newExec(c); if (!e) return; commit('Execution created'); go(L('executions/' + e.id)); })}">Create Execution</ui5-button>`) + del,
      attrs: [[['Configuration ID', `${idCell(c.id)}`], ['Created On', esc(ts(c.created))]], [['Scenario', `${esc(scName(c.scenario))}<div class="ml-sub">Version ${esc(c.version)}</div>`], ['Executable', esc(x ? x.name : c.executable)]]], body });
  }

  /* ================= filter dialog (configurations, executions, deployments, schedules) ================= */
  function filterDlg(k) {
    const f = Object.assign({}, filt(k)); const idName = { configs: 'Configuration ID', executions: 'Execution ID', deployments: 'Deployment ID', schedules: 'Schedule ID' }[k];
    const STAT = k === 'executions' ? ['UNKNOWN', 'PENDING', 'RUNNING', 'COMPLETED', 'DEAD', 'STOPPING', 'STOPPED'] : k === 'deployments' ? ['UNKNOWN', 'PENDING', 'RUNNING', 'DEAD', 'STOPPING', 'STOPPED'] : ['ACTIVE', 'INACTIVE'];
    const { d, close } = dialogShell('Filter', 'sm'); d.classList.add('lp-dlg', 'ml-fdlg'); let err = '';
    const draw = () => {
      const scs = scenarios(); const s = scs.find(x => x.id === f.sc); const exs = s ? s.execs.filter(e => (!f.ver || e.ver === f.ver) && (k === 'configs' || (k === 'deployments' ? e.kind === 'serving' : e.kind === 'workflow'))) : [];
      const sel = (cls, opts, val, ph) => `<ui5-select class="${cls}" accessible-name="${ph}"><ui5-option value="" ${val ? '' : 'selected'}>${ph === 'Status' ? 'All' : ''}</ui5-option>${opts.map(o => `<ui5-option value="${esc(o[0])}" ${val === o[0] ? 'selected' : ''}>${esc(o[1])}</ui5-option>`).join('')}</ui5-select>`;
      d.innerHTML = `<div slot="header" class="ml-fh"><span>Filter</span><span class="grow"></span><ui5-button design="Transparent" class="rst">Reset</ui5-button></div><div class="dlg-content lp-form">
        ${LP.field(idName, `<ui5-input class="fid" value="${esc(f.id || '')}" placeholder="Enter ${idName}" ${err ? 'value-state="Negative"' : ''}>${err ? `<div slot="valueStateMessage">${esc(err)}</div>` : ''}</ui5-input>`)}
        ${k !== 'configs' ? LP.field('Configuration ID', `<ui5-input class="fconf" value="${esc(f.conf || '')}" placeholder="Enter Configuration ID"></ui5-input>`) + LP.field('Status', sel('fst', STAT.map(x => [x, x]), f.status, 'Status')) : ''}
        ${k !== 'schedules' ? `<div class="ml-fsep">or choose a scenario</div>${LP.field('Scenario', sel('fsc', scs.map(x => [x.id, x.name]), f.sc, 'Scenario'))}${s ? LP.field('Version', sel('fver', s.versions.map(v => [v, v]), f.ver, 'Version')) + LP.field('Executable', sel('fex', exs.map(e => [e.id, e.name]), f.ex, 'Executable')) : ''}` : ''}
        </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Apply</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      const r = () => { f.id = $('.fid', d).value.trim(); const c2 = $('.fconf', d); if (c2) f.conf = c2.value.trim(); };
      const on = (cls, key, reset) => { const el = $(cls, d); if (el) el.addEventListener('change', e => { r(); f[key] = e.detail.selectedOption.value; (reset || []).forEach(x => { f[x] = ''; }); draw(); }); };
      on('.fsc', 'sc', ['ver', 'ex']); on('.fver', 'ver', ['ex']); on('.fex', 'ex'); on('.fst', 'status');
      $('.rst', d).addEventListener('click', () => { Object.keys(f).forEach(x => { f[x] = ''; }); err = ''; draw(); });
      $('.no', d).addEventListener('click', close);
      $('.ok', d).addEventListener('click', () => { r(); if (f.id && !/^[a-z0-9-]+$/.test(f.id)) { err = `A valid ${idName.toLowerCase()} consists of lowercase characters, hyphens (-) and numbers`; draw(); return; }
        Object.keys(f).forEach(x => { if (!f[x]) delete f[x]; }); M().f[k] = f; close(); render(); });
    };
    draw();
  }
  ML.filterDlg = filterDlg;

  /* ================= Executions ================= */
  ML.execRows = (list, k, opts = {}) => {
    const sel = M().sel[k] = (M().sel[k] || []).filter(id => list.some(e => e.id === id));
    return `<table class="pm-tab ml-tab"><thead><tr><th class="ck"><ui5-checkbox class="ml-all" data-k="${k}" ${list.length && sel.length === list.length ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox></th><th>ID</th><th>Configuration</th><th>Current Status</th><th>Target Status</th><th>Created On ${sortIc(k)}</th><th>Changed On</th><th class="nav"></th></tr></thead><tbody>${list.map(e => { const c = cfgById(e.config);
      return `<tr tabindex="0" class="${sel.includes(e.id) ? 'sel' : ''}" data-s="${esc((e.id + ' ' + (c ? c.name : '')).toLowerCase())}" data-cb="${cb(() => go(L('executions/' + e.id)))}"><td class="ck"><ui5-checkbox class="ml-ck" data-k="${k}" data-id="${e.id}" ${sel.includes(e.id) ? 'checked' : ''} accessible-name="Select ${e.id}"></ui5-checkbox></td><td><b class="mono">${e.id}</b></td><td>${c ? `${esc(c.name)}<div class="ml-sub mono">${c.id}</div>` : '<span class="ml-miss">Deleted</span>'}</td><td>${stHtml(e.status)}</td><td>${stHtml(e.target)}</td><td class="nw">${esc(ts(e.created))}</td><td class="nw">${esc(ts(e.changed))}</td>${nav}</tr>`; }).join('') || `<tr class="none"><td colspan="8">${opts.empty || 'No executions.'}</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No executions match your search.</div>`;
  };
  // selection checkboxes in a table (they don't open the row)
  ML.wireSel = (k, list) => {
    $$(`.ml-ck[data-k="${k}"]`).forEach(c => c.addEventListener('change', () => { const s = M().sel[k]; const i = s.indexOf(c.dataset.id); if (c.checked && i < 0) s.push(c.dataset.id); if (!c.checked && i >= 0) s.splice(i, 1); render(); }));
    $$(`.ml-ck[data-k="${k}"], .ml-all[data-k="${k}"]`).forEach(c => c.addEventListener('click', e => e.stopPropagation()));
    const all = $(`.ml-all[data-k="${k}"]`); if (all) all.addEventListener('change', () => { M().sel[k] = all.checked ? list.map(x => x.id) : []; render(); });
  };
  ML.execActions = (k, list) => {
    const sel = (M().sel[k] || []).map(exById).filter(Boolean);
    return `<ui5-button class="ml-stop" ${sel.some(e => ML.CAN_STOP.includes(e.status)) ? '' : 'disabled'} data-cb="${cb(() => bulk('stop', sel, k))}">Stop</ui5-button><ui5-button class="ml-del" ${sel.some(e => ML.CAN_DEL.includes(e.status)) ? '' : 'disabled'} data-cb="${cb(() => bulk('delete', sel, k))}">Delete</ui5-button><ui5-button class="ml-vm" ${sel.length ? '' : 'disabled'} data-cb="${cb(() => { if (sel.length > 5) { toast('You can compare up to five executions'); return; } go(L('executions/metrics') + '?ids=' + sel.map(e => e.id).join(',')); })}">View Metrics (${sel.length})</ui5-button>`;
  };
  function bulk(op, sel, k) {
    const ok = sel.filter(e => (op === 'stop' ? ML.CAN_STOP : ML.CAN_DEL).includes(e.status)).slice(0, 100); const skip = sel.length - ok.length;
    confirmDlg(op === 'stop' ? 'Stop Executions' : 'Delete Executions', `<p>${ok.length} of your ${sel.length} selected execution${sel.length > 1 ? 's' : ''} will be ${op === 'stop' ? 'stopped' : 'deleted'}.${skip ? ` ${skip} can't be ${op === 'stop' ? 'stopped' : 'deleted'} in ${skip > 1 ? 'their' : 'its'} current status (only ${op === 'stop' ? 'pending or running' : 'completed, stopped, dead or unknown'} executions can be).` : ''}${op === 'delete' ? ' Deleting an execution doesn\'t delete its models or result sets.' : ''}</p>`, () => {
      if (op === 'stop') ML.stopExec(ok); else ML.delExecs(ok); M().sel[k] = []; commit(`${ok.length} execution${ok.length === 1 ? '' : 's'} ${op === 'stop' ? 'stopping' : 'deleted'}`);
    }, op === 'stop' ? 'Stop' : 'Delete', op === 'delete');
  }
  ML.bulkExec = bulk;
  LP.pages.executions = ctx => LP.needRg(() => {
    const id = ctx.parts[1]; if (id) { const e = exById(id); return e && e.rg === ai().rg ? execDetails(e) : notFound('Execution', L('executions'), 'All Executions'); }
    const f = filt('executions');
    const list = sorted('executions', LP.inRg(ai().executions).concat(jobsIn(ai().rg)).filter(e => { const c = cfgById(e.config); return (!f.id || e.id === f.id) && (!f.conf || e.config === f.conf) && (!f.status || e.status === f.status) && matchSc(f, c); }));
    const body = `${learn('An <b>execution</b> runs a workflow executable once, with the values of a configuration: it trains a model (registered under <b>Models</b>) or writes a result set. Its status goes Unknown → Pending → Running → Completed (or Dead on an error). Select up to five executions and choose <b>View Metrics</b> to compare them. <b>Schedule</b> creates executions automatically.', 'docs')}
      <div class="lp-card ml-card">${toolbar('Executions', list.length, `<ui5-button design="Emphasized" class="ml-create" data-cb="${cb(() => ML.createExecDlg())}">Create</ui5-button><ui5-button class="ml-sched" data-cb="${cb(() => ML.wizSched())}">Schedule</ui5-button>${ML.execActions('executions', list)}<ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => filterDlg('executions'))}"></ui5-button>`, 'executions')}
      ${filtTokens('executions', Object.assign({}, FL, { id: 'Execution ID' }))}${ML.execRows(list, 'executions', { empty: LP.inRg(ai().executions).length ? 'No executions match the filter.' : 'No executions yet. Choose Create, or open a configuration of a workflow executable.' })}</div>`;
    return listPage('All Executions', body, () => ML.wireSel('executions', list));
  });
  function logsPane(k, list, title) {
    const m = M(); const st = m.logs = m.logs || {}; const o = st[k] = st[k] || { asc: false, from: '', to: '', open: null };
    const rows = list.filter(l => (!o.from || l.t >= o.from) && (!o.to || l.t <= o.to)).sort((a, b) => (o.asc ? 1 : -1) * (Date.parse(a.t) - Date.parse(b.t)));
    const cur = o.open != null ? list[o.open] : null;
    const dl = all => { const pick = all ? list : rows; const b = new Blob([pick.map(l => `${l.t}\t${l.container}\t${l.msg}`).join('\n')], { type: 'text/plain' }); const aa = document.createElement('a'); aa.href = URL.createObjectURL(b); aa.download = `${k}-logs.txt`; aa.click(); setTimeout(() => URL.revokeObjectURL(aa.href), 1000); };
    return `<div class="ml-logs ${cur ? 'two' : ''}"><div class="ml-lcol"><div class="ml-lh"><h3>${title}</h3><span class="grow"></span><ui5-button design="Transparent" icon="action-settings" tooltip="View Settings" data-cb="${cb(() => logSettings(o))}"></ui5-button><ui5-button design="Transparent" icon="download" tooltip="Download Logs" data-cb="${cb(el => showMenu(el, [{ label: 'Download All Logs', fn: () => dl(true) }, { label: 'Download Filtered Logs', fn: () => dl(false), disabled: !o.from && !o.to }]))}"></ui5-button></div>
      ${o.from || o.to ? `<div class="op-ftok"><span class="l">Filtered By:</span><span class="op-tok">Timestamp ${o.from ? 'from ' + esc(dts(o.from)) : ''} ${o.to ? 'to ' + esc(dts(o.to)) : ''}<ui5-icon name="decline" interactive title="Remove" data-cb="${cb(() => { o.from = ''; o.to = ''; render(); })}"></ui5-icon></span></div>` : ''}
      <div class="ml-lth">Timestamp <ui5-icon name="${o.asc ? 'sort-ascending' : 'sort-descending'}"></ui5-icon></div>
      ${rows.map(l => { const i = list.indexOf(l); return `<div class="ml-lrow ${o.open === i ? 'sel' : ''}" tabindex="0" data-cb="${cb(() => { o.open = i; render(); })}"><div class="t">${esc(ts(l.t))}</div><div class="k">Message:</div><div class="m">${esc(l.msg.split('\n')[0])}</div><ui5-icon name="slim-arrow-right"></ui5-icon></div>`; }).join('') || '<p class="ml-none">No logs yet. Logs are available after the container has started.</p>'}</div>
      ${cur ? `<div class="ml-ldet"><div class="ml-lh"><h3>Log Event Details</h3><span class="muted">Timestamp: ${esc(dts(cur.t))}</span><span class="grow"></span><ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { o.open = null; render(); })}"></ui5-button></div>
        ${[['Message', cur.msg], ['Container', cur.container], ['Pod', cur.pod], ['Stream', cur.stream]].map(([kk, v]) => `<div class="ml-lf"><ui5-label show-colon>${kk}</ui5-label><ui5-textarea readonly rows="${kk === 'Message' ? 4 : 1}" value="${esc(v)}" accessible-name="${kk}"></ui5-textarea></div>`).join('')}</div>` : ''}</div>`;
  }
  ML.logsPane = logsPane;
  function logSettings(o) {
    const v = { asc: o.asc, from: o.from ? o.from.slice(0, 16) : '', to: o.to ? o.to.slice(0, 16) : '' };
    const { d, close } = dialogShell('View Settings', 'sm'); d.classList.add('lp-dlg');
    d.innerHTML = `<div class="dlg-content lp-form"><h4 class="ml-vsh">Sort</h4><ui5-radio-button name="ord" text="Ascending" class="asc" ${v.asc ? 'checked' : ''}></ui5-radio-button><ui5-radio-button name="ord" text="Descending" class="desc" ${v.asc ? '' : 'checked'}></ui5-radio-button>
      <h4 class="ml-vsh">Filter by Timestamp (UTC)</h4>${LP.field('From', `<input type="datetime-local" class="ml-dt from" value="${esc(v.from)}">`)}${LP.field('To', `<input type="datetime-local" class="ml-dt to" value="${esc(v.to)}">`)}</div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">OK</ui5-button><ui5-button design="Transparent" class="rst">Reset</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { o.asc = $('.asc', d).checked; const fr = $('.from', d).value, to = $('.to', d).value; o.from = fr ? new Date(fr + 'Z').toISOString() : ''; o.to = to ? new Date(to + 'Z').toISOString() : ''; close(); render(); });
    $('.rst', d).addEventListener('click', () => { o.asc = false; o.from = ''; o.to = ''; close(); render(); }); $('.no', d).addEventListener('click', close);
  }
  // process flow: circles on a line and a box below each (Executable, Input Artifacts, Configuration, Execution or Deployment, Output Artifacts)
  ML.flow = (k, nodes) => {
    const m = M(); const col = m.col['flow' + k];
    const node = n => `<div class="op-pn ${n.cls || ''}"><div class="c"><ui5-icon name="${n.icon}"></ui5-icon></div><div class="l">${n.label}</div></div>`;
    const box = n => n.boxes ? `<div class="op-pouts">${n.boxes.map(b => `<div class="op-pb ${b.href ? 'lnk' : ''} ${b.cls || ''}" ${b.href ? `tabindex="0" data-cb="${cb(() => go(b.href))}"` : ''}><div class="t">${b.title}</div><div class="b">${b.lines || ''}</div></div>`).join('')}</div>` : `<div class="op-pb ${n.href ? 'lnk' : ''} ${n.boxCls || ''}" ${n.href ? `tabindex="0" data-cb="${cb(() => go(n.href))}"` : ''}><div class="t">${n.title}</div><div class="b">${n.lines || ''}</div></div>`;
    return `<div class="op-psec ml-flow"><div class="op-psh"><b>Process Flow</b><span class="grow"></span><ui5-label>Collapse:</ui5-label><ui5-switch class="ml-fcol" ${col ? 'checked' : ''} accessible-name="Collapse" data-chg="${cb(el => { m.col['flow' + k] = el.checked; render(); })}"></ui5-switch></div>
      <div class="op-proc"><div class="op-pline" style="grid-template-columns:repeat(${nodes.length},10rem)">${nodes.map(node).join('')}</div>${col ? '' : `<div class="op-pboxes" style="grid-template-columns:repeat(${nodes.length},10rem)">${nodes.map(box).join('')}</div>`}</div></div>`;
  };
  function execStatusDetails(e) {
    const c = cfgById(e.config) || {}; const pod = `${e.id}-${(Math.abs(hashS(e.id)) % 9e9 + 1e9).toString().slice(0, 10)}`;
    if (e.status === 'UNKNOWN' && e.stuck) return { message: 'Execution is waiting: output artifacts can\'t be stored. Check that an object store secret with the name default exists in this resource group (SAP AI Core Administration > Object Store Secrets).', reason: 'ObjectStoreSecretMissing' };
    if (['UNKNOWN', 'PENDING'].includes(e.status)) return { message: e.status === 'UNKNOWN' ? 'Execution is being synchronized with the AI runtime.' : 'Execution is pending: waiting for computing resources.' };
    const last = e.logs.filter(l => l.container === 'main').map(l => l.msg).slice(-2).join(' ');
    return { details: [{ container_name: 'main', exit_code: e.status === 'DEAD' ? 1 : e.status === 'RUNNING' ? null : 0, last_log_messages: last.slice(-300), message: e.status === 'DEAD' ? e.err : '', pod_name: pod, ready: e.status === 'RUNNING' },
      { container_name: 'wait', exit_code: e.status === 'RUNNING' ? null : 0, last_log_messages: '', message: '', pod_name: pod, ready: e.status === 'RUNNING' }],
      workflow_info: [{ exit_code: e.status === 'DEAD' ? '1' : '', id: pod, message: e.status === 'DEAD' ? `child '${pod}' failed` : '', name: `${c.executable || ''}-${e.id.slice(1, 6)}`, phase: { RUNNING: 'Running', COMPLETED: 'Succeeded', DEAD: 'Failed', STOPPING: 'Running', STOPPED: 'Failed' }[e.status] || 'Pending' }] };
  }
  function execDetails(e) {
    const m = M(); if (m.exId !== e.id) { m.exId = e.id; m.tab.exec = 'overview'; } const tab = m.tab.exec || 'overview'; const c = cfgById(e.config) || {}; const x = execDef(c.scenario, c.executable);
    const ins = x ? x.inA.map(i => artById((c.artifacts || {})[i.n])).filter(Boolean) : []; const outs = e.outIds.map(artById).filter(Boolean);
    const cls = { COMPLETED: 'ok', DEAD: 'err', RUNNING: 'run', STOPPED: 'err' }[e.status] || '';
    const nodes = [{ icon: 'form', label: 'Executable', title: esc(x ? x.name : c.executable || '-'), lines: `Scenario : ${esc(scName(c.scenario))}<br>Version : ${esc(c.version || '')}`, href: x ? L(`scenarios/${encodeURIComponent(c.scenario)}/executables/${encodeURIComponent(x.id)}`) : '' }]
      .concat(x && x.inA.length ? [{ icon: 'documents', label: 'Input Artifacts', boxes: ins.length ? ins.map(a => ({ title: esc(a.name), lines: `Type : ${a.kind}<br>ID : ${a.id}`, href: a.ext === 'op' ? L('optimizations/artifact/' + a.id) : L(`${KINDS[a.kind][2]}/${a.id}`) })) : [{ title: 'Deleted', cls: 'empty' }] }] : [])
      .concat([{ icon: 'action-settings', label: 'Configuration', title: esc(c.name || 'Deleted'), href: c.id ? L('configs/' + c.id) : '' }, { icon: 'process', label: 'Execution', title: e.id, lines: stHtml(e.status), cls, boxCls: 'exec' }])
      .concat(x && x.outA.length ? [{ icon: 'documents', label: 'Output Artifacts', boxes: outs.length ? outs.map(a => ({ title: esc(a.name), lines: `Type : ${a.kind}<br>ID : ${a.id}`, href: a.ext === 'op' ? L('optimizations/artifact/' + a.id) : L(`${KINDS[a.kind][2]}/${a.id}`) })) : [{ title: '', lines: e.status === 'DEAD' || e.status === 'STOPPED' ? 'No output artifacts.' : 'Registered when the execution completes.', cls: 'empty' }] }] : []);
    const strip = e.status === 'DEAD' ? `<ui5-message-strip design="Negative" hide-close-button class="ml-strip">${esc(e.err)}</ui5-message-strip>` : e.stuck ? `<ui5-message-strip design="Critical" hide-close-button class="ml-strip">The execution stays in status UNKNOWN: its output artifacts need an object store secret named <b>default</b> in resource group ${esc(e.rg)}. Add one in SAP AI Core Administration &gt; Object Store Secrets; the execution then continues.</ui5-message-strip>` : '';
    const mx = e.metrics; const groups = {}; mx.forEach(r => { (groups[r.name] = groups[r.name] || []).push(r); });
    const mOpen = m.col.mgrp = m.col.mgrp || {};
    const metT = `<table class="pm-tab ml-tab ml-met"><thead><tr><th>Name</th><th class="num">Value</th><th>Timestamp</th><th class="num">Step</th><th>Labels</th></tr></thead><tbody>${Object.entries(groups).map(([n, rs]) => rs.length > 1
      ? `<tr class="grpm" data-s="${esc(n.toLowerCase())}"><td><ui5-icon name="${mOpen[n] === false ? 'navigation-right-arrow' : 'navigation-down-arrow'}" interactive class="ml-tw" data-cb="${cb(() => { mOpen[n] = mOpen[n] === false; render(); })}"></ui5-icon> <b>${esc(n)} (${rs.length})</b></td><td></td><td></td><td></td><td></td></tr>${mOpen[n] === false ? '' : rs.map(r => mrow(r, true)).join('')}` : mrow(rs[0])).join('') || '<tr class="none"><td colspan="5">No metrics were logged by this execution.</td></tr>'}</tbody></table>`;
    const ci = m.ci = m.ci || {}; const curCi = e.custom.find(x2 => x2.name === ci[e.id]) || null;
    const custT = `<div class="ml-ci"><table class="pm-tab ml-tab"><thead><tr><th>Name</th><th class="nav"></th></tr></thead><tbody>${e.custom.map(x2 => `<tr tabindex="0" class="${curCi === x2 ? 'sel' : ''}" data-s="${esc(x2.name.toLowerCase())}" data-cb="${cb(() => { ci[e.id] = x2.name; render(); })}"><td><b>${esc(x2.name)}</b></td>${nav}</tr>`).join('') || '<tr class="none"><td colspan="2">No custom information.</td></tr>'}</tbody></table><div class="ml-cid"><div class="ml-cidh">Details</div>${curCi ? json(JSON.parse(curCi.value)) : '<p class="ml-none">Select an entry to see its value.</p>'}</div></div>`;
    const tagT = `<div class="ml-tags">${e.tags.map(t => `<span class="ml-pill" data-s="${esc(t.name.toLowerCase())}">${esc(t.name)} : ${esc(t.value)}</span>`).join('') || '<p class="ml-none">No tags.</p>'}</div>`;
    const metric = sec('em', 'Metrics', mx.length, metT, 'Search by name') + sec('ec', 'Custom Info', e.custom.length, custT) + sec('et', 'Tags', e.tags.length, tagT, 'Search by name');
    const body = tab === 'status' ? `<div class="lp-card ml-card"><div class="ml-tb"><h2>Status Details</h2></div>${json(execStatusDetails(e))}</div>`
      : tab.startsWith('metric') ? `<div class="ml-wrap ml-mres" data-focus="${tab}">${metric}</div>`
      : tab === 'logs' ? `<div class="lp-card ml-card">${logsPane('x' + e.id, e.logs, 'Execution Logs')}</div>`
      : `${strip}<div class="lp-card ml-card">${ML.flow('x', nodes)}${e.status === 'DEAD' ? sec('esd', 'Status Details', 1, json(execStatusDetails(e))) : ''}</div>`;
    return objPage({ trail: [{ label: 'All Executions', href: L('executions') }, { label: 'Execution Details' }], title: e.id,
      acts: `<ui5-button class="ml-xstop" ${ML.CAN_STOP.includes(e.status) ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Warning', `<p>Stop execution ${e.id}? The computing resources it uses are released.</p>`, () => { ML.stopExec([e]); commit('Execution stopping'); }, 'Stop'))}">Stop</ui5-button><ui5-button class="ml-xdel" ${ML.CAN_DEL.includes(e.status) ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Warning', `<p>Delete execution ${e.id}? Its models and result sets are not deleted.</p>`, () => { ML.delExecs([e]); go(L('executions')); commit('Execution deleted'); }, 'Delete', true))}">Delete</ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { tick(); render(); })}"></ui5-button>`,
      attrs: [[['Current Status', stHtml(e.status)]], [['Target Status', stHtml(e.target)]], [['Created On', esc(ts(e.created))]], [['Changed On', esc(ts(e.changed))]], [['Submitted On', esc(e.submitted ? ts(e.submitted) : '-')]], [['Started On', esc(e.started ? ts(e.started) : '-')]], [['Finished On', esc(e.finished ? ts(e.finished) : '-')]], [['Duration', esc(e.started ? dur(e.started, e.finished) : '-')]]]
        .concat(e.sched ? [[['Schedule', (() => { const s = ai().schedules.find(y => y.id === e.sched); return s ? `<ui5-link data-cb="${cb(() => { M().schSel = s.id; go(L('schedules')); })}">${esc(s.name)}</ui5-link>` : 'Deleted'; })()]]] : []),
      tabs: [{ k: 'overview', l: 'Overview' }, { k: 'status', l: 'Status' }, { k: 'metric', l: 'Metric Resource', sub: [['metric-m', 'Metrics'], ['metric-c', 'Custom Info'], ['metric-t', 'Tags']] }, { k: 'logs', l: 'Logs' }],
      tab, onTab: k => { m.tab.exec = k; if (window.PR) PR.emit('ml-exec-tab', { tab: k, id: e.id, job: !!e._job }); if (k.startsWith('metric-')) { m.col.em = k !== 'metric-m'; m.col.ec = k !== 'metric-c'; m.col.et = k !== 'metric-t'; } render(); }, body });
  }
  const mrow = (r, sub) => `<tr data-s="${esc(r.name.toLowerCase())}"><td class="${sub ? 'ml-indent' : ''}"><b>${esc(r.name)}</b></td><td class="num">${esc(r.value)}</td><td class="nw">${esc(dts(r.ts))}</td><td class="num">${r.step}</td><td>${(r.labels || []).map(l => `<span class="ml-pill">${esc(l.k.replace(/^metrics\.ai\.sap\.com\//, '').replace('.name', '').toUpperCase())} : ${esc(String(l.v).toUpperCase())}</span>`).join('')}</td></tr>`;
  ML.mrow = mrow;

  /* ================= Deployments ================= */
  LP.pages.deployments = ctx => LP.needRg(() => {
    const id = ctx.parts[1]; if (id) { const d = depById(id); return d && d.rg === ai().rg ? depDetails(d) : notFound('Deployment', L('deployments'), 'All Deployments'); }
    const f = filt('deployments');
    const list = sorted('deployments', LP.inRg(ai().deployments).filter(d => { const c = cfgById(d.config); return (!f.id || d.id === f.id) && (!f.conf || d.config === f.conf) && (!f.status || d.status === f.status) && matchSc(f, c); }));
    const k = 'deployments'; const sel = M().sel[k] = (M().sel[k] || []).filter(x => list.some(d => d.id === x)); const sd = sel.map(depById);
    const rows = list.map(d => { const c = cfgById(d.config); return `<tr tabindex="0" class="${sel.includes(d.id) ? 'sel' : ''}" data-s="${esc((d.id + ' ' + (c ? c.name : '')).toLowerCase())}" data-cb="${cb(() => go(L('deployments/' + d.id)))}"><td class="ck"><ui5-checkbox class="ml-ck" data-k="${k}" data-id="${d.id}" ${sel.includes(d.id) ? 'checked' : ''} accessible-name="Select ${d.id}"></ui5-checkbox></td><td>${idCell(d.id)}</td><td>${c ? esc(c.name) : '<span class="ml-miss">Deleted</span>'}</td><td>${stHtml(d.status)}</td><td class="nw">${d.until ? esc(ts(d.until)) : 'Unlimited'}</td><td class="nw">${esc(ts(d.created))}</td><td class="nw">${esc(ts(d.changed))}</td>${nav}</tr>`; }).join('');
    const bulkD = op => { const ok = sd.filter(d => (op === 'stop' ? ML.CAN_DSTOP : ML.CAN_DDEL).includes(d.status)); const skip = sd.length - ok.length;
      confirmDlg(op === 'stop' ? 'Stop Deployments' : 'Delete Deployments', `<p>${ok.length} of your ${sd.length} selected deployment${sd.length > 1 ? 's' : ''} will be ${op === 'stop' ? 'stopped' : 'deleted'}.${skip ? ` ${skip} can't be ${op === 'stop' ? 'stopped' : 'deleted'} in ${skip > 1 ? 'their' : 'its'} current status.` : ''}</p>`, () => {
        if (op === 'stop') ML.stopDep(ok); else ai().deployments = ai().deployments.filter(d => !ok.includes(d)); M().sel[k] = []; commit(`${ok.length} deployment${ok.length === 1 ? '' : 's'} ${op === 'stop' ? 'stopping' : 'deleted'}`); }, op === 'stop' ? 'Stop' : 'Delete', op === 'delete'); };
    const body = `${learn('A <b>deployment</b> runs a serving executable with a configuration and gives an <b>inference URL</b> (for generative AI: the model or orchestration endpoint). Status: Unknown → Pending → Running. Only a running deployment answers requests; stopped deployments can\'t be restarted (create a new one). A custom <b>duration</b> stops and deletes the deployment at its Running Until time.', 'docs')}
      <div class="lp-card ml-card">${toolbar('Deployments', list.length, `<ui5-button design="Emphasized" class="ml-create" data-cb="${cb(() => ML.wizDeploy())}">Create</ui5-button><ui5-button class="ml-stop" ${sd.some(d => ML.CAN_DSTOP.includes(d.status)) ? '' : 'disabled'} data-cb="${cb(() => bulkD('stop'))}">Stop</ui5-button><ui5-button class="ml-del" ${sd.some(d => ML.CAN_DDEL.includes(d.status)) ? '' : 'disabled'} data-cb="${cb(() => bulkD('delete'))}">Delete</ui5-button><ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => filterDlg('deployments'))}"></ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { tick(); render(); })}"></ui5-button>`, 'deployments')}
      ${filtTokens('deployments', Object.assign({}, FL, { id: 'Deployment ID' }))}
      <table class="pm-tab ml-tab"><thead><tr><th class="ck"><ui5-checkbox class="ml-all" data-k="${k}" ${list.length && sel.length === list.length ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox></th><th>ID</th><th>Configuration</th><th>Status</th><th>Running Until</th><th>Created On ${sortIc(k)}</th><th>Changed On</th><th class="nav"></th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="8">${LP.inRg(ai().deployments).length ? 'No deployments match the filter.' : 'No deployments yet. Choose Create.'}</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No deployments match your search.</div></div>`;
    return listPage('All Deployments', body, () => ML.wireSel(k, list));
  });
  function depStatus(d) {
    if (d.status === 'DEAD' && d.err) return { aiApiDetails: { reconciler: { message: [{ code: d.err.code, message: d.err.msg }] }, statusUpdater: { message: [] } } };
    if (['UNKNOWN', 'PENDING'].includes(d.status)) return { aiApiDetails: { reconciler: { message: [] }, statusUpdater: { message: [{ code: '05010016', message: `Deployment id ${d.id} not found` }] } } };
    return { aiApiDetails: { reconciler: { message: [] }, statusUpdater: { message: [] } }, modelStatus: { states: { activeModelState: d.status === 'RUNNING' ? 'Loaded' : 'Unloaded', targetModelState: d.target === 'RUNNING' ? 'Loaded' : 'Unloaded' } } };
  }
  function depLogs(d) {
    const c = cfgById(d.config) || {}; if (!d.started && d.status !== 'DEAD') return [];
    const t = Date.parse(d.started || d.finished); const L2 = (s, msg) => ({ t: new Date(t + s * 1000).toISOString(), msg, container: 'kserve-container', pod: `${d.id}-predictor-00001-deployment-7c9f6b5d8-x2kqz`, stream: 'stderr' });
    if (d.status === 'DEAD') return [L2(0, `Storage initializer failed. ${d.err ? d.err.msg : ''}`)];
    if (ML.depLogsExt) { const r = ML.depLogsExt(d, c, L2); if (r) return r; }
    if (c.executable === 'server-pipeline') return [L2(0, '* Serving Flask app \'main\''), L2(0.4, 'WARNING: This is a development server. Do not use it in a production deployment. Use a production WSGI server instead.'), L2(0.6, '* Running on all addresses (0.0.0.0)'), L2(0.7, '* Running on http://127.0.0.1:9001'), L2(0.8, 'Press CTRL+C to quit')];
    return [L2(0, `Starting ${c.scenario === 'orchestration' ? 'orchestration service' : 'model proxy for ' + ((c.params || {}).modelName || fmDefault(c.executable))}`), L2(1.2, 'Ready to serve requests on port 8080')];
  }
  function depDetails(d) {
    const m = M(); if (m.dpId !== d.id) { m.dpId = d.id; m.tab.dep = 'overview'; } const tab = m.tab.dep || 'overview'; const c = cfgById(d.config) || {}; const x = execDef(c.scenario, c.executable);
    const ins = x ? x.inA.map(i => artById((c.artifacts || {})[i.n])).filter(Boolean) : [];
    const url = ML.depUrl(d); const cls = { RUNNING: 'ok', DEAD: 'err', STOPPED: 'err' }[d.status] || (d.status === 'PENDING' ? 'run' : '');
    const nodes = [{ icon: 'form', label: 'Executable', title: esc(x ? x.name : c.executable || '-'), lines: `Scenario : ${esc(scName(c.scenario))}<br>Version : ${esc(c.version || '')}`, href: x ? L(`scenarios/${encodeURIComponent(c.scenario)}/executables/${encodeURIComponent(x.id)}`) : '' }]
      .concat(x && x.inA.length ? [{ icon: 'documents', label: 'Input Artifacts', boxes: ins.length ? ins.map(a => ({ title: esc(a.name), lines: `Type : ${a.kind}<br>ID : ${a.id}`, href: a.ext === 'op' ? L('optimizations/artifact/' + a.id) : L(`${KINDS[a.kind][2]}/${a.id}`) })) : [{ title: 'Deleted', cls: 'empty' }] }] : [])
      .concat([{ icon: 'action-settings', label: 'Configuration', title: esc(c.name || 'Deleted'), lines: c.params && c.params.modelName ? `modelName : ${esc(c.params.modelName)}` : '', href: c.id ? L('configs/' + c.id) : '' }, { icon: 'cloud', label: 'Deployment', title: d.id, lines: stHtml(d.status), cls, boxCls: 'exec' }]);
    const last = d.updErr ? cfgById(d.updErr) : null;
    const strip = d.status === 'DEAD' ? `<ui5-message-strip design="Negative" hide-close-button class="ml-strip">${last ? `Deployment could not be updated successfully. You can try updating again using the latest running configuration ${esc(last.name)} (ID: ${last.id}).` : esc(d.err ? d.err.msg : 'The deployment failed.')}</ui5-message-strip>` : '';
    const sv = x && x.id === 'server-pipeline';
    const scaling = { backend_details: { predictor: { max_replicas: sv ? '5' : '1', min_replicas: '1', running_replicas: d.status === 'RUNNING' ? 1 : 0 } } };
    const res = { backend_details: { predictor: { resource_plan: x ? ((x.labels.find(l => l[0] === 'ai.sap.com/resourcePlan') || [])[1] || 'starter') : 'starter' } } };
    const body = tab === 'status' ? `<div class="lp-card ml-card"><div class="ml-tb"><h2>Status Details</h2></div>${json(depStatus(d))}</div>`
      : tab === 'scaling' ? `<div class="lp-card ml-card"><div class="ml-tb"><h2>Scaling Details</h2></div>${json(scaling)}</div>`
      : tab === 'resources' ? `<div class="lp-card ml-card"><div class="ml-tb"><h2>Resource Plan</h2></div>${json(res)}</div>`
      : tab === 'logs' ? `<div class="lp-card ml-card">${logsPane('d' + d.id, depLogs(d), 'Deployment Logs')}</div>`
      : `${strip}<div class="lp-card ml-card">${ML.flow('d', nodes)}</div>${d.status === 'RUNNING' ? learn(`Call it from code: <span class="mono">POST ${esc(url)}${c.scenario === 'orchestration' ? '/v2/completion' : c.scenario === 'foundation-models' ? '/chat/completions?api-version=2024-10-21' : '/v2/predict'}</span> with the header <span class="mono">AI-Resource-Group: ${esc(d.rg)}</span>. Try it in the <a href="#/aicore">AI Core API console</a>.`, 'docs') : ''}`;
    return objPage({ trail: [{ label: 'All Deployments', href: L('deployments') }, { label: 'Deployment Details' }], title: d.id,
      acts: `<ui5-button class="ml-dupd" ${ML.CAN_UPD.includes(d.status) ? '' : 'disabled'} data-cb="${cb(() => ML.updateDlg(d))}">Update</ui5-button><ui5-button class="ml-dstop" ${ML.CAN_DSTOP.includes(d.status) ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Warning', `<p>Stop deployment ${d.id}? A stopped deployment can't be restarted; its URL stops working.</p>`, () => { ML.stopDep([d]); commit('Deployment stopping'); }, 'Stop'))}">Stop</ui5-button><ui5-button class="ml-ddel" ${ML.CAN_DDEL.includes(d.status) ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Warning', `<p>Delete deployment ${d.id}? Its information is removed and can't be retrieved.</p>`, () => { ai().deployments = ai().deployments.filter(y => y !== d); go(L('deployments')); commit('Deployment deleted'); }, 'Delete', true))}">Delete</ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { tick(); render(); })}"></ui5-button>`,
      attrs: [[['Current Status', stHtml(d.status)], ['Target Status', stHtml(d.target)]], [['Created On', esc(ts(d.created))], ['Running Until', d.until ? esc(ts(d.until)) : 'Unlimited']], [['Changed On', esc(ts(d.changed))]], [['Submitted On', esc(d.submitted ? ts(d.submitted) : '-')]], [['Started On', esc(d.started ? ts(d.started) : '-')]],
        [['URL', d.status === 'RUNNING' ? `<span class="ml-url mono">${esc(url)}</span><ui5-icon name="copy" interactive class="op-cpy" title="Copy URL" data-cb="${cb(() => copy(url))}"></ui5-icon>` : '<span class="muted">URL isn\'t available</span>']], [['Duration', esc(d.started ? dur(d.started, d.finished) : '-')]]],
      tabs: [{ k: 'overview', l: 'Overview' }, { k: 'status', l: 'Status' }, { k: 'scaling', l: 'Scaling' }, { k: 'resources', l: 'Resources' }, { k: 'logs', l: 'Logs' }], tab, onTab: k => { m.tab.dep = k; if (window.PR) PR.emit('dep-tab', { k }); render(); }, body });
  }

  /* ================= Schedules ================= */
  LP.pages.schedules = () => LP.needRg(() => {
    const m = M(); const f = filt('schedules');
    const list = sorted('schedules', LP.inRg(ai().schedules).filter(s => (!f.id || s.id === f.id) && (!f.conf || s.config === f.conf) && (!f.status || s.status === f.status)));
    const cur = list.find(s => s.id === m.schSel) || list[0]; if (cur) m.schSel = cur.id;
    const left = `<div class="ml-sl">${toolbar('Schedules', list.length, `<ui5-button design="Emphasized" class="ml-create" data-cb="${cb(() => ML.wizSched())}">Create</ui5-button><ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => filterDlg('schedules'))}"></ui5-button>`)}
      ${filtTokens('schedules', Object.assign({}, FL, { id: 'Schedule ID', conf: 'Configuration ID' }))}<div class="ml-slh">Name / ID</div>
      ${list.map(s => `<div class="ml-si ${cur === s ? 'sel' : ''}" tabindex="0" data-cb="${cb(() => { m.schSel = s.id; render(); })}"><div class="n">${esc(s.name)}</div>${idCell(s.id)}<div class="k">Configuration: <span>${s.config}</span></div><div class="k">Status: ${schSt(s.status)}</div><div class="k">Created On: <span>${esc(ts(s.created))}</span></div><ui5-icon name="slim-arrow-right" class="arr"></ui5-icon></div>`).join('') || `<div class="ml-none pad">${LP.inRg(ai().schedules).length ? 'No schedules match the filter.' : 'No schedules yet. Choose Create.'}</div>`}</div>`;
    const right = cur ? schedDetail(cur) : `<div class="ml-sd">${empty('No schedule selected', 'Create a schedule to run executions automatically.')}</div>`;
    return { full: true, cls: 'lp-page ml-page', html: `<div class="lp-head ml-lhead">${crumbs([CR, { label: 'All Schedules' }])}</div><div class="lp-body ml-body ml-sbody ${m.schFull ? 'full' : ''}">${learn('A <b>schedule</b> creates executions of one configuration automatically: once at a date and time, or <b>recurring</b> with a cron expression (minute hour day-of-month month day-of-week, in <b>UTC</b>), optionally between a start and an end. Stopping a schedule keeps its executions; so does deleting it.', 'docs')}<div class="ml-split">${m.schFull ? '' : left}${right}</div></div>`,
      after: () => wireSearch() };
  });
  const schSt = s => `<span class="op-st ${s === 'ACTIVE' ? 'info' : 'none'}"><ui5-icon name="${s === 'ACTIVE' ? 'status-in-process' : 'status-inactive'}"></ui5-icon>${s === 'ACTIVE' ? 'Active' : 'Inactive'}</span>`;
  ML.schSt = schSt;
  function schedDetail(s) {
    const m = M(); const tab = m.tab.sch || 'details'; const c = cfgById(s.config); const ex = sorted('schAssoc', (ai().executions || []).filter(e => e.sched === s.id));
    const endPassed = s.mode === 'once' ? !!s.ran : s.end && Date.parse(s.end) <= Date.now();
    const next = s.status === 'ACTIVE' ? (s.mode === 'once' ? Date.parse(s.at) : nextCron(s.cron, Math.max(Date.now(), s.start ? Date.parse(s.start) - 60000 : 0))) : null;
    const det = s.mode === 'once' ? `<div class="ml-sdg"><h4>One-time</h4>${LP.op.kvRow('Date', esc(dts(s.at)))}${LP.op.kvRow('Executed', s.ran ? esc(ts(s.ran)) : 'Not yet')}</div>`
      : `<div class="ml-sdg"><h4>Dates</h4>${LP.op.kvRow('Start', s.start ? esc(dts(s.start)) : 'When created')}${LP.op.kvRow('End', s.end ? esc(dts(s.end)) : 'No end')}</div><div class="ml-sdg"><h4>Recurrence</h4>${LP.op.kvRow('Cron Expression', `<span class="mono">${esc(s.cron)}</span> (UTC)`)}${LP.op.kvRow('Next Run', next ? esc(dts(new Date(next).toISOString())) : '-')}${LP.op.kvRow('Last Run', s.last ? esc(ts(s.last)) : '-')}</div>`;
    const acts = `<ui5-button design="Transparent" class="ml-sedit" data-cb="${cb(() => ML.wizSched({ edit: s }))}">Edit</ui5-button><ui5-button design="Transparent" class="ml-sdel" data-cb="${cb(() => confirmDlg('Delete Schedule', `<p>Delete schedule <b>${esc(s.name)}</b>? The ${ex.length} execution${ex.length === 1 ? '' : 's'} it created ${ex.length === 1 ? 'is' : 'are'} not deleted.</p>`, () => { ai().schedules = ai().schedules.filter(y => y !== s); m.schSel = null; commit('Schedule deleted'); }, 'Delete', true))}">Delete</ui5-button>
      ${s.status === 'ACTIVE' ? `<ui5-button design="Transparent" class="ml-sstop" data-cb="${cb(() => { s.status = 'INACTIVE'; s.changed = now(); commit('Schedule stopped'); })}">Stop</ui5-button>` : `<ui5-button design="Transparent" class="ml-sres" ${endPassed ? 'disabled tooltip="The end time of this schedule has passed"' : ''} data-cb="${cb(() => { s.status = 'ACTIVE'; s.changed = now(); if (s.mode === 'cron') s.last = now(); commit('Schedule resumed'); })}">Resume</ui5-button>`}
      <ui5-button design="Transparent" icon="${m.schFull ? 'exit-full-screen' : 'full-screen'}" tooltip="${m.schFull ? 'Exit Full Screen' : 'Full Screen'}" data-cb="${cb(() => { m.schFull = !m.schFull; render(); })}"></ui5-button>`;
    const k = 'sch-' + s.id;
    return `<div class="ml-sd"><div class="ml-sdh"><div class="lp-tl"><h1>${esc(s.name)}</h1><div class="acts">${acts}</div></div>
      <div class="ml-attrs"><div class="ml-acol"><div class="a"><div class="k">Schedule ID:</div><div class="v">${idCell(s.id)}</div></div><div class="a"><div class="k">Created On:</div><div class="v">${esc(ts(s.created))}</div></div></div><div class="ml-acol"><div class="a"><div class="k">Configuration ID:</div><div class="v">${c ? `<ui5-link data-cb="${cb(() => go(L('configs/' + c.id)))}">${c.id}</ui5-link>` : esc(s.config) + ' (deleted)'}</div></div></div><div class="ml-acol"><div class="a"><div class="k">Status:</div><div class="v">${schSt(s.status)}</div></div></div></div>
      <ui5-tabcontainer class="pm-tabs ml-stabs" collapsed fixed><ui5-tab text="Scheduling Details" data-t="details" ${tab === 'details' ? 'selected' : ''}></ui5-tab><ui5-tab text="Associated Executions (${ex.length})" data-t="assoc" ${tab === 'assoc' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer></div>
      <div class="ml-sdb">${tab === 'assoc' ? `<div class="lp-card ml-card">${toolbar('Executions', ex.length, ML.execActions(k, ex))}${ML.execRows(ex, k, { empty: 'This schedule has not created any executions yet.' })}</div>` : `<div class="lp-card ml-card"><div class="ml-tb"><h2>Scheduling Details</h2></div><div class="ml-sdgs">${det}</div></div>`}</div></div>`
      + `<script-after data-k="${k}"></script-after>`;
  }
  // wire the schedule tabs and the selection of associated executions after each render
  document.addEventListener('tab-select', e => { const t = e.target; if (t && t.classList && t.classList.contains('ml-stabs')) { M().tab.sch = e.detail.tab.dataset.t; render(); } });
  new MutationObserver(() => { const s = $('script-after'); if (!s) return; const k = s.dataset.k; s.remove(); const sc = (ai().schedules || []).find(x => 'sch-' + x.id === k); if (sc) ML.wireSel(k, (ai().executions || []).filter(e => e.sched === sc.id)); }).observe(document.body, { childList: true, subtree: true });

  /* ================= Datasets, Models, Result Sets, Other Artifacts ================= */
  function artList(kind) {
    return ctx => LP.needRg(() => {
      const [plural, single, route] = KINDS[kind]; const id = ctx.parts[1];
      if (id) { const x = artById(id); return x && x.rg === ai().rg && x.kind === kind ? artPage(x) : notFound(single, L(route), 'All ' + plural); }
      const f = filt(route); const k = route;
      const list = sorted(k, arts(kind).filter(x => (!f.name || x.name.toLowerCase().includes(f.name.toLowerCase())) && (!f.id || x.id === f.id) && (!f.sc || x.scenario === f.sc) && (!f.exec || x.exec === f.exec)
        && (!f.labels || f.labels.every(cl => { const l = (x.labels || []).find(y => y.k === PFX + cl.k); return cl.op === 'EQUALS' ? l && l.v === cl.v : cl.op === 'NOT EQUALS' ? !l || l.v !== cl.v : cl.op === 'CONTAINS' ? l && l.v.includes(cl.v) : !!l; }))));
      const isM = kind === 'model'; const sel = isM ? (M().sel[k] = (M().sel[k] || []).filter(x => list.some(y => y.id === x))) : [];
      const rows = list.map(x => `<tr tabindex="0" class="${sel.includes(x.id) ? 'sel' : ''}" data-s="${esc((x.name + ' ' + (x.desc || '')).toLowerCase())}" data-cb="${cb(() => openArt(x))}">${isM ? `<td class="ck"><ui5-checkbox class="ml-ck" data-k="${k}" data-id="${x.id}" ${sel.includes(x.id) ? 'checked' : ''} accessible-name="Select ${esc(x.name)}"></ui5-checkbox></td>` : ''}<td><b>${esc(x.name)}</b>${idCell(x.id)}</td><td class="ml-desc">${showMore(x.desc, 18)}</td><td>${esc(scName(x.scenario))}</td><td class="ml-urlc">${showMore(x.url, 34)}</td><td class="mono">${x.exec ? `<ui5-link data-cb="${cb((el, e) => { if (e) e.stopPropagation(); if (exById(x.exec)) go(L('executions/' + x.exec)); else if (x.ext === 'op') go(L('optimizations/job/' + x.exec)); else toast('The execution was deleted'); })}">${esc(x.exec)}</ui5-link>` : ''}</td><td>${labelsCell(x.labels || [])}</td><td class="nw">${esc(ts(x.created))}</td><td class="nw">${esc(ts(x.changed))}</td>${nav}</tr>`).join('');
      const intro = { dataset: 'A <b>dataset</b> is a registered reference (an <span class="mono">ai://</span> URL) to training data in your object store. The URL starts with the name of an object store secret of this resource group, followed by the path: <span class="mono">ai://&lt;object store secret&gt;/&lt;path&gt;</span>. Use its ID as an input artifact in a configuration.', model: 'A <b>model</b> is registered automatically when an execution writes it as an output artifact (it then knows its source execution), or you add an existing model from your object store. Use its ID in a configuration of a serving executable to deploy it. Select up to five models and choose <b>View Metrics</b> to compare them.', resultset: 'A <b>result set</b> is the output of a batch inference execution. You can also add one that is already in your object store.', other: 'Any artifact that is not a dataset, model or result set is an <b>other artifact</b>, for example a vocabulary file or a set of images.' }[kind];
      const body = `${learn(intro, 'docs')}<div class="lp-card ml-card">${toolbar(plural, list.length, `${isM ? `<ui5-button class="ml-vm" ${sel.length ? '' : 'disabled'} data-cb="${cb(() => { if (sel.length > 5) { toast('You can compare up to five models'); return; } go(L('aimodels/metrics') + '?ids=' + sel.join(',')); })}">View Metrics (${sel.length})</ui5-button>` : ''}<ui5-button design="Emphasized" class="ml-add" data-cb="${cb(() => ML.wizArt(kind))}">Add</ui5-button><ui5-button design="Transparent" icon="filter" tooltip="Filter" data-cb="${cb(() => artFilter(route))}"></ui5-button>`, route)}
        ${filtTokens(route, { name: 'Name', id: 'Artifact ID', sc: 'Scenario', exec: 'Execution ID', labels: 'Labels' })}
        <div class="ml-tscroll"><table class="pm-tab ml-tab"><thead><tr>${isM ? `<th class="ck"><ui5-checkbox class="ml-all" data-k="${k}" ${list.length && sel.length === list.length ? 'checked' : ''} accessible-name="Select All"></ui5-checkbox></th>` : ''}<th>Name / ID</th><th>Description</th><th>Scenario</th><th>URL</th><th>Execution ID</th><th>Labels</th><th>Created On ${sortIc(k)}</th><th>Changed On</th><th class="nav"></th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="10">${arts(kind).length ? `No ${plural.toLowerCase()} match the filter.` : `No ${plural.toLowerCase()} have been registered yet.`}</td></tr>`}</tbody></table></div><div class="ml-nomatch" style="display:none">No ${plural.toLowerCase()} match your search.</div></div>`;
      return listPage('All ' + plural, body, () => { if (isM) ML.wireSel(k, list); });
    });
  }
  ['dataset', 'model', 'resultset', 'other'].forEach(k => { LP.pages[KINDS[k][2]] = artList(k); });
  function artFilter(route) {
    const f = JSON.parse(JSON.stringify(filt(route))); f.labels = f.labels && f.labels.length ? f.labels : [{ k: '', op: 'EQUALS', v: '' }];
    const { d, close } = dialogShell('Filter', 'wide'); d.classList.add('lp-dlg', 'ml-fdlg');
    const read = () => { ['name', 'id', 'exec'].forEach(n => { f[n] = $('.f' + n, d).value.trim(); }); $$('.ml-cl', d).forEach((r, i) => { f.labels[i] = { k: $('.ck', r).value.trim(), op: $('.co', r).value || 'EQUALS', v: $('.cv', r).value }; }); };
    const draw = () => {
      d.innerHTML = `<div slot="header" class="ml-fh"><span>Filter</span><span class="grow"></span><ui5-button design="Transparent" class="rst">Reset</ui5-button></div><div class="dlg-content lp-form">
        <h4 class="ml-vsh">Filter by attributes</h4>
        ${LP.field('Name', `<ui5-input class="fname" value="${esc(f.name || '')}" placeholder="Enter Name"></ui5-input>`)}${LP.field('Artifact ID', `<ui5-input class="fid" value="${esc(f.id || '')}" placeholder="Enter Artifact ID"></ui5-input>`)}
        ${LP.field('Scenario', `<ui5-select class="fsc" accessible-name="Scenario"><ui5-option value=""></ui5-option>${scenarios().map(s => `<ui5-option value="${esc(s.id)}" ${f.sc === s.id ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('')}</ui5-select>`)}
        ${LP.field('Execution ID', `<ui5-input class="fexec" value="${esc(f.exec || '')}" placeholder="Enter Execution ID"></ui5-input>`)}
        <div class="ml-vsh row"><h4>Filter by labels</h4><span class="grow"></span><ui5-button design="Emphasized" class="cadd" ${f.labels.length >= 10 ? 'disabled' : ''}>Add</ui5-button></div>
        ${f.labels.map((c, i) => `<div class="ml-cl"><ui5-label>Clause ${i + 1}:</ui5-label><span class="ml-pfx">${PFX}</span><ui5-input class="ck" value="${esc(c.k)}" placeholder="Enter label key" accessible-name="Label key ${i + 1}"></ui5-input><ui5-select class="co" accessible-name="Operator ${i + 1}">${['EQUALS', 'NOT EQUALS', 'CONTAINS', 'EXISTS'].map(o => `<ui5-option value="${o}" ${c.op === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select><ui5-input class="cv" value="${esc(c.v)}" accessible-name="Value ${i + 1}"></ui5-input><ui5-button design="Transparent" icon="decline" tooltip="Remove" class="cdel" data-i="${i}"></ui5-button></div>`).join('')}
        </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Apply</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      $('.fsc', d).addEventListener('change', e => { f.sc = e.detail.selectedOption.value; });
      $('.cadd', d).addEventListener('click', () => { read(); f.labels.push({ k: '', op: 'EQUALS', v: '' }); draw(); });
      $$('.cdel', d).forEach(b => b.addEventListener('click', () => { read(); f.labels.splice(+b.dataset.i, 1); if (!f.labels.length) f.labels.push({ k: '', op: 'EQUALS', v: '' }); draw(); }));
      $('.rst', d).addEventListener('click', () => { Object.keys(f).forEach(x => { f[x] = ''; }); f.labels = [{ k: '', op: 'EQUALS', v: '' }]; draw(); });
      $('.no', d).addEventListener('click', close);
      $('.ok', d).addEventListener('click', () => { read(); f.labels = f.labels.filter(c => c.k); if (!f.labels.length) delete f.labels; Object.keys(f).forEach(x => { if (!f[x]) delete f[x]; }); M().f[route] = f; close(); render(); });
    };
    draw();
  }
  function artPage(x) {
    const m = M(); if (m.arId !== x.id) { m.arId = x.id; m.tab.art = 'overview'; } const [, single, route] = KINDS[x.kind]; const tab = x.kind === 'model' ? (m.tab.art || 'overview') : 'overview';
    const e = x.exec ? exById(x.exec) : null; const c = e ? cfgById(e.config) : null; const xd = c ? execDef(c.scenario, c.executable) : null;
    const mets = e ? e.metrics.filter(r => x.kind !== 'model' || !(r.labels || []).length || r.labels.some(l => l.v === x.name)) : [];
    let flow = '';
    if (e) { const ins = xd ? xd.inA.map(i => artById((c.artifacts || {})[i.n])).filter(Boolean) : [];
      flow = ML.flow('a', [{ icon: 'form', label: 'Executable', title: esc(xd ? xd.name : c ? c.executable : '-'), lines: c ? `Scenario : ${esc(scName(c.scenario))}<br>Version : ${esc(c.version)}` : '' }]
        .concat(ins.length ? [{ icon: 'documents', label: 'Input Artifacts', boxes: ins.map(a => ({ title: esc(a.name), lines: `Type : ${a.kind}`, href: a.ext === 'op' ? L('optimizations/artifact/' + a.id) : L(`${KINDS[a.kind][2]}/${a.id}`) })) }] : [])
        .concat([{ icon: 'action-settings', label: 'Configuration', title: esc(c ? c.name : 'Deleted'), href: c ? L('configs/' + c.id) : '' }, { icon: 'process', label: 'Execution', title: e.id, lines: stHtml(e.status), cls: 'ok', boxCls: 'exec', href: L('executions/' + e.id) }, { icon: 'documents', label: 'Output Artifacts', boxes: e.outIds.map(artById).filter(Boolean).map(a => ({ title: esc(a.name), lines: `Type : ${a.kind}`, cls: a.id === x.id ? 'exec' : '', href: a.id === x.id ? '' : L(`${KINDS[a.kind][2]}/${a.id}`) })) }])); }
    const ov = `<div class="ml-wrap">${sec('al', 'Labels', (x.labels || []).length, (x.labels || []).length ? `<table class="pm-tab ml-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${x.labels.map(l => `<tr data-s="${esc(l.k.toLowerCase())}"><td class="mono">${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('')}</tbody></table>` : '<p class="ml-none">No labels.</p>')}
      ${sec('as', 'Source Execution', e ? 1 : 0, e ? flow : x.exec ? `<p class="ml-none">The source execution ${esc(x.exec)} was deleted.</p>` : `<p class="ml-none">This ${single.toLowerCase()} was added manually, so it has no source execution.</p>`)}</div>`;
    const met = `<div class="ml-wrap">${sec('amet', 'Metrics', mets.length, `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th class="num">Value</th><th>Timestamp</th><th class="num">Step</th><th>Labels</th></tr></thead><tbody>${mets.map(r => mrow(r)).join('') || '<tr class="none"><td colspan="5">No metrics.</td></tr>'}</tbody></table>`, 'Search by name')}</div>`;
    return objPage({ trail: [{ label: 'All ' + KINDS[x.kind][0], href: L(route) }, { label: single + ' Details' }], title: esc(x.name),
      acts: `<ui5-button data-cb="${cb(() => { render(); toast('Refreshed'); })}">Refresh</ui5-button>`,
      attrs: [[[single === 'Model' ? 'Model ID' : 'Artifact ID', idCell(x.id)], ['Created On', esc(ts(x.created))]], [['Scenario', esc(scName(x.scenario))], ['Executable', esc(xd ? xd.name : '-')]], [['URL', `<span class="mono ml-url">${esc(x.url)}</span>`], ['Description', showMore(x.desc || '-', 40)]]],
      tabs: x.kind === 'model' ? [{ k: 'overview', l: 'Overview' }, { k: 'metrics', l: `Metrics (${mets.length})` }] : null, tab, onTab: k => { m.tab.art = k; if (window.PR) PR.emit('ml-art-tab', { tab: k, id: x.id }); render(); }, body: tab === 'metrics' ? met : ov });
  }
})();
