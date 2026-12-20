/* "Show me" scripts (pr-show.js) for the Classic ML on SAP AI Core path. Helpers come from pr-show-genai.js (PR.SH).
   Every note is MyBTP's own wording, based on SAP's tutorials and the SAP AI Core / AI Launchpad documentation. */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { LPH, ws, space, onlyIf, tabTo, appSynced, PRJ, GH, cfgWiz } = PR.SH;
  const L = PR.L;
  const closeInfo = { js: async () => { await new Promise(r => setTimeout(r, 900)); document.querySelectorAll('ui5-dialog').forEach(d => { if (d.open && /Sync Application/.test(d.getAttribute('header-text') || '')) d.open = false; }); await new Promise(r => setTimeout(r, 300)); } };
  const hwYaml = (msg, ver) => `apiVersion: argoproj.io/v1alpha1
kind: WorkflowTemplate
metadata:
  name: first-pipeline
  annotations:
    scenarios.ai.sap.com/description: "Introduction to SAP AI Core"
    scenarios.ai.sap.com/name: "Tutorial"
    executables.ai.sap.com/description: "Greets you"
    executables.ai.sap.com/name: "Hello Pipeline"
  labels:
    scenarios.ai.sap.com/id: "learning"
    ai.sap.com/version: "${ver}"
spec:
  entrypoint: mypipeline
  templates:
  - name: mypipeline
    container:
      image: docker.io/python:latest
      command: ["python3", "-c"]
      args: ["print('${msg}')"]
`;
  const HWF = PRJ + '/LearningScenarios/hello_pipeline.yaml';
  const ghHas = () => Object.keys(S.gh || {}).some(k => Object.keys(S.gh[k].files || {}).includes('LearningScenarios/hello_pipeline.yaml'));
  const repoIn = () => (S.ai.gitRepos || []).some(r => (r.url || '').includes(GH + '/aicore-pipelines') && r.status === 'COMPLETED');
  const appIn = () => (S.ai.apps || []).some(a => a.name === L.gitApp);
  const hwCfg = () => (S.ai.configs || []).filter(c => c.name === 'hello-pipeline-conf').pop();
  const hwExec = () => { const c = hwCfg(); return c && (S.ai.executions || []).filter(e => e.config === c.id).pop(); };
  const execEnd = () => { const e = hwExec(); return !!e && /COMPLETED|DEAD/.test(e.status || ''); };
  const openExec = [{ until: execEnd }, { go: LPH('configs') }, { go: () => LPH('executions/' + (hwExec() || {}).id), n: 'The execution: Unknown, Pending, Running, then <b>Completed</b>. SAP suggests a Refresh every 30 seconds; here it takes seconds.' },
    tabTo('logs'), { at: '.ml-tabs', n: '<b>Logs</b>: what the container printed.' }];
  const runExec = [{ go: LPH('configs'), n: '<b>Configurations</b>.' },
    { click: { text: 'hello-pipeline-conf', sel: '.ml-tab tbody tr' }, n: 'Open <b>hello-pipeline-conf</b>.', after: 800 },
    { click: '.ml-cexe', n: '<b>Create Execution</b>: SAP AI Core starts the workflow once.', after: 1000 }, ...openExec];
  PR.SHOW['ai-core-helloworld'] = {
    intro: ['SAP AI Core reads workflows from a Git repository.', 'A workflow is an Argo WorkflowTemplate in YAML.', '', 'SAP AI Core needs access to the repository.', 'An application syncs one folder of it.', '', 'The annotations became a scenario.', 'A configuration binds an executable.', '', 'A change is a new commit.', ''],
    0: [{ at: '.lp-head, h1, body', n: 'On GitHub you would create the private repository <b>aicore-pipelines</b> and a personal access token. MyBTP plays GitHub: your first push creates the repository, and any token of 8 or more characters works.' }],
    1: [...space(), { term: `mkdir -p ${PRJ}/LearningScenarios`, cwd: '/home/user/projects' }, { term: `cd ${PRJ}`, n: 'A folder <b>aicore-pipelines</b> with the sub-folder <b>LearningScenarios</b>.' },
      { file: HWF, v: hwYaml('Hello from SAP AI Core', '1.0'), n: '<b>metadata.name</b> first-pipeline is the executable ID. The annotations name the scenario (Tutorial) and the executable; the label <b>scenarios.ai.sap.com/id</b> is the scenario ID, <b>ai.sap.com/version</b> its version. The container just prints a greeting.' },
      ...onlyIf(() => !ghHas(), [{ term: 'git init' }, { term: `git remote add origin https://github.com/${GH}/aicore-pipelines.git` }]),
      { term: 'git add .' }, { term: 'git commit -m "Add hello pipeline"', n: 'Commit the file...' }, { term: 'git push -u origin main', n: '...and push it to GitHub.' }],
    2: ws('aicore-conn', 'default'),
    3: onlyIf(() => !repoIn(), [{ go: LPH('git'), n: '<b>SAP AI Core Administration › Git Repositories</b>.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="url"]', v: `https://github.com/${GH}/aicore-pipelines`, n: 'The URL of your repository.' },
      { type: 'ui5-dialog[open] [data-f="name"]', v: 'my-aicore-pipelines', n: 'A name of your own: <b>my-aicore-pipelines</b>.' },
      { type: 'ui5-dialog[open] [data-f="user"]', v: GH, n: 'Your GitHub user...' },
      { type: 'ui5-dialog[open] [data-f="tok"]', v: 'ghp_practice_token_1234', n: '...and the token as password.' },
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add. The status turns <b>Completed</b> after a few seconds.', after: 800 },
      { until: () => repoIn() }]).concat([{ go: LPH('git') }, { at: { text: 'my-aicore-pipelines', sel: 'tr, .aa-tile' }, opt: true, n: 'The repository is onboarded: status <b>Completed</b>.' }]),
    4: onlyIf(() => !appIn(), [{ go: LPH('apps'), n: '<b>Applications</b>.' }, { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="name"]', v: L.gitApp, n: `Name <b>${L.gitApp}</b>.` },
      { pick: 'ui5-dialog[open] ui5-select[data-f="repo"]', v: `${GH}/aicore-pipelines`, n: 'Your repository.' },
      { type: 'ui5-dialog[open] [data-f="path"]', v: 'LearningScenarios', n: 'Path <b>LearningScenarios</b>; revision <b>HEAD</b>, always the newest commit.' },
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Create.', after: 900 }]).concat([{ go: LPH('apps') }, { at: () => document.querySelector(`.aa-tile[data-name="${L.gitApp}"]`) || [...document.querySelectorAll('.aa-tile')].find(t => t.textContent.includes(L.gitApp)), n: 'The application.' }]),
    5: [{ until: appSynced(L.gitApp) }, { go: () => LPH('apps/' + encodeURIComponent(L.gitApp)), n: 'Open the application.' },
      { click: '.aa-ref', n: '<b>Refresh</b>: Sync Status <b>Synced</b>, Health <b>Healthy</b>, and when it last reconciled (every three minutes, or now with Sync).', after: 700 },
      { at: { text: 'first-pipeline', sel: 'tr' }, n: 'The resource <b>first-pipeline</b>, kind WorkflowTemplate. A YAML mistake would show here as a failed resource.' }],
    6: [{ go: LPH('scenarios/learning'), n: '<b>ML Operations › Scenarios › Tutorial</b> (ID learning): made from your annotations.' },
      { at: { text: 'first-pipeline', sel: 'tr, .ml-ex, li' }, opt: true, n: 'Its executable <b>Hello Pipeline</b> (first-pipeline, version 1.0). Compare it with your file.' }],
    7: cfgWiz('hello-pipeline-conf', 'learning', 'first-pipeline'),
    8: runExec,
    9: [...space(), { file: HWF, replace: /print\('[^']*'\)/, v: "print('Hello again, this is my own pipeline')", n: 'Your own greeting in the print...' },
      { file: HWF, replace: /ai\.sap\.com\/version: "[^"]*"/, v: 'ai.sap.com/version: "2.0"', n: '...and version <b>2.0</b>.' },
      { term: `cd ${PRJ}` }, { term: 'git add .' }, { term: 'git commit -m "New greeting"' }, { term: 'git push', n: 'Commit and push.' },
      { go: () => LPH('apps/' + encodeURIComponent(L.gitApp)) }, { click: '.aa-sync', n: '<b>Sync</b> now instead of waiting up to three minutes.', after: 700 }, closeInfo,
      { until: () => { const t = (S.ai.gitTpls || {})['first-pipeline']; return appSynced(L.gitApp)() && !!t && /2\.0/.test(JSON.stringify(t)); } }],
    10: [{ go: LPH('configs') }, { click: { text: 'hello-pipeline-conf', sel: '.ml-tab tbody tr' }, n: '<b>hello-pipeline-conf</b> now shows version 2.0, taken from the executable.', after: 800 },
      { click: '.ml-cexe', n: '<b>Create Execution</b> again.', after: 1000 }, ...openExec.slice(0, 3), tabTo('logs'), { at: '.ml-tabs', n: 'The logs show your new greeting.' }] };

  /* ---------- house price data: S3 upload with the AWS CLI, secrets, datasets, trainings ---------- */
  const HP = '/home/user/projects/house-price', B = 'genai-practice-bucket', P = 'example-dataset/house-price-toy';
  const KEYS = [['bucket', B], ['endpoint', 's3-eu-central-1.amazonaws.com'], ['region', 'eu-central-1'], ['AWS_ACCESS_KEY_ID', 'AKIAMYBTPPRACTICE01'], ['AWS_SECRET_ACCESS_KEY', 'practice-secret-key']];
  const kvi = (first) => KEYS.map(([k, v], i) => ({ type: `ui5-dialog[open] .aa-kvi[data-k="${k}"]`, v, ...(i === 0 ? { n: first } : {}) }));
  const artOf = (name, url) => (S.ai.artifacts || []).filter(a => a.name === name && a.url === url).pop();
  const regDs = (name, mon) => [{ go: LPH('datasets/new'), n: '<b>ML Operations › Datasets › Add</b>: a wizard.' },
    { click: () => [...document.querySelectorAll('tr[data-cb]')].find(t => t.textContent.includes('learning-datalines')), n: 'Scenario <b>House Price (Tutorial)</b>.', after: 300 },
    { click: '.op-wnext', after: 800 },
    { type: '.ml-aname', v: name, n: `Name <b>${name}</b>.` }, { type: '.ml-adsc', v: `House prices of ${mon === 'jan' ? 'January' : 'February'}` },
    { click: '.op-wnext', after: 800 },
    { type: '.ml-aurl', v: 'ai://mys3/data/' + mon, n: `URL <b>ai://mys3/data/${mon}</b>: the secret mys3, then the folder below its path prefix (the folder, not the file).` },
    { click: '.op-wnext', after: 800 }, { click: '.op-wnext', n: 'No labels. Review.', after: 800 },
    { click: '.op-wnext', n: '<b>Add</b>.', after: 1000 }];
  const cfgArt = (name, depth, dsName, mon) => [{ go: LPH('configs'), n: '<b>Configurations › Create</b>.' }, { click: { btn: 'Create' }, after: 900 },
    { type: '.ml-cname', v: name, n: `Name <b>${name}</b>.` },
    { pick: '.ml-csc', v: 'learning-datalines', n: 'Scenario <b>House Price (Tutorial)</b>.' },
    { pick: '.ml-cver', v: () => (window.ML && ML.TPL && ML.TPL['data-pipeline'] || {}).ver || '2.0', n: 'The version that has the data pipeline.' },
    { pick: '.ml-cex', v: 'data-pipeline', n: 'Executable <b>training</b> (data-pipeline).' },
    { click: '.op-wnext', after: 900 },
    { type: '[data-p="DT_MAX_DEPTH"]', v: depth, n: `<b>DT_MAX_DEPTH</b> = ${depth}: how deep the decision tree may grow.` },
    { click: '.op-wnext', after: 900 },
    { pick: () => { const a = artOf(dsName, 'ai://mys3/data/' + mon); return a && document.querySelector(`.ml-asg[data-asg="${a.id}"]`); }, v: 'housedataset', n: `In Available Artifacts your <b>${dsName}</b> (the newest one, on ai://mys3) goes to <b>housedataset</b>.` },
    { click: '.op-wnext', after: 900 }, { click: '.op-wnext', n: 'Review, then <b>Create</b>.', after: 1200 }];
  const cfgBy = n => (S.ai.configs || []).filter(c => c.name === n).pop();
  const execOf = n => { const c = cfgBy(n); return c && (S.ai.executions || []).filter(e => e.config === c.id).pop(); };
  const runCfg = (n, what) => [{ go: LPH('configs') }, { click: { text: n, sel: '.ml-tab tbody tr' }, n: `Open <b>${n}</b>.`, after: 800 },
    { click: '.ml-cexe', n: '<b>Create Execution</b>.', after: 1000 },
    { until: () => { const e = execOf(n); return !!e && /COMPLETED|DEAD/.test(e.status || ''); } },
    { go: LPH('configs') }, { go: () => LPH('executions/' + (execOf(n) || {}).id), n: what || 'Completed.' }];
  PR.SHOW['ai-core-data'] = {
    intro: ['', '', 'The executable says what it needs.', 'The AWS CLI in the dev space.', 'The data goes to S3 first.', 'A secret with a path prefix.', 'Datasets point to folders.', 'A configuration fills the placeholders.', 'Models are written through the secret named default.', '', 'Same code, other data.', '', 'The model file in S3.'],
    0: [{ at: 'body', n: 'In SAP\'s code, <b>main.py</b> reads /app/data/train.csv and the variable DT_MAX_DEPTH and saves model.pkl to /app/model. The workflow maps the input artifact <b>housedataset</b> to /app/data, the parameter to the variable, and /app/model to the output <b>housepricemodel</b>.' }],
    1: ws('aicore-conn', 'default'),
    2: [{ go: LPH('scenarios/learning-datalines'), n: '<b>Scenarios › House Price (Tutorial)</b>.' },
      { click: { text: 'data-pipeline', sel: '.ml-tab tbody tr, tr' }, opt: true, n: 'The executable <b>training</b> (data-pipeline).', after: 900 },
      { at: '.ml-tabs, .lp-head', n: 'Its tabs: <b>Parameters</b> DT_MAX_DEPTH, <b>Input Artifacts</b> housedataset, <b>Output Artifacts</b> housepricemodel.' }],
    3: [...space(), { term: `mkdir -p ${HP}`, cwd: '/home/user/projects' }, { term: `cd ${HP}` },
      { term: 'aws configure set aws_access_key_id AKIAMYBTPPRACTICE01', n: 'The access key...' }, { term: 'aws configure set aws_secret_access_key practice-secret-key', n: '...the secret key...' },
      { term: 'aws configure set region eu-central-1', n: '...and the region. (SAP runs the interactive aws configure; it writes the same files.)' },
      { term: 'aws s3 ls', n: 'List the buckets.', n2: '<b>genai-practice-bucket</b> is there.' }],
    4: [{ js: async () => { const sp = PR.SH.sp0(); const r = await fetch('practice/ai-core-code/train.csv'); if (sp && r.ok) { BAS.fs.write(sp, HP + '/train.csv', await r.text()); save(); render(); } await new Promise(x => setTimeout(x, 500)); } },
      { term: `ls`, cwd: HP, n: '<b>train.csv</b> is in the folder (dragged into the Explorer).' },
      { term: `aws s3 cp train.csv s3://${B}/${P}/data/jan/train.csv`, n: 'Upload it for <b>January</b>...' },
      { term: `aws s3 cp train.csv s3://${B}/${P}/data/feb/train.csv`, n: '...and for <b>February</b>.' },
      { term: `aws s3 ls s3://${B}/${P}/data/`, n: 'List the folder.', n2: 'Two folders, <b>jan/</b> and <b>feb/</b>.' }],
    5: onlyIf(() => !(S.ai.osSecrets || []).some(x => x.name === 'mys3' && (x.rg || 'default') === 'default'), [{ go: LPH('os'), n: '<b>Object Store Secrets</b> of default.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 500 },
      { type: 'ui5-dialog[open] [data-f="name"]', v: 'mys3', n: 'Name <b>mys3</b>.' },
      { type: 'ui5-dialog[open] [data-f="path"]', v: P, n: `Path Prefix <b>${P}</b>: ai://mys3/data/jan then means ${P}/data/jan in the bucket.` },
      ...kvi('Bucket, endpoint, region and the two keys.'),
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add.', after: 700 }]).concat([{ go: LPH('os') }, { at: '.aa-tile[data-name="mys3"]', opt: true, n: '<b>mys3</b>.' }]),
    6: [...regDs('House Price Dataset 101', 'jan'), ...regDs('House Price Dataset 201', 'feb'), { go: LPH('datasets') }, { at: { text: 'House Price Dataset 201', sel: '.ml-tab tbody tr' }, n: 'Both datasets; the older ones of the same names point to ai://default.' }],
    7: cfgArt('House Price January 1', '3', 'House Price Dataset 101', 'jan'),
    8: [{ go: LPH('os'), n: 'Output models always go through the secret named <b>default</b>. The practice one points at another bucket.' },
      { click: () => { const t = document.querySelector('.aa-tile[data-name="default"]'); return t && t.querySelector('.aa-edit'); }, n: '<b>Edit</b> it.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="path"]', v: P + '/model', n: `Path Prefix <b>${P}/model</b>.` },
      ...kvi('Your bucket and keys.'),
      { click: { btn: 'Edit', dlg: true }, n: 'Save.', after: 700 }],
    9: runCfg('House Price January 1', 'The execution. Logs: train.csv downloaded from S3, the training, the model uploaded. Completed.').concat([tabTo('logs'), { at: '.ml-tabs', n: 'The <b>Logs</b>. The output <b>housepricemodel</b> is now under ML Operations › Models.' }]),
    10: [...cfgArt('House Price February 1', '5', 'House Price Dataset 201', 'feb'), ...runCfg('House Price February 1', 'February: Completed. You now have two models.'),
      { go: LPH('aimodels'), n: '<b>Models</b>: one housepricemodel per execution; its process flow links back to the execution.' }],
    11: [{ go: LPH('schedules'), n: 'Optional: <b>Schedules</b> run a configuration at a set time or on a cron expression. Skipped here.' }],
    12: [...space(), { term: () => `aws s3 ls s3://${B}/${P}/model/${(execOf('House Price January 1') || {}).id}/housepricemodel/`, cwd: HP, n: 'The model folder of the January execution.', n2: '<b>model.pkl</b>, written through the secret default.' }] };

  /* ---------- deploy the house price model ---------- */
  const tplVer = ex => (window.ML && ML.TPL && ML.TPL[ex] || {}).ver || '1.0';
  const modelOf = cfgName => { const e = execOf(cfgName); return e && (e.outIds || [])[0]; };
  const cfgWithArt = (name, ex, params, slot, artId, artNote) => [{ go: LPH('configs'), n: '<b>Configurations › Create</b>.' }, { click: { btn: 'Create' }, after: 900 },
    { type: '.ml-cname', v: name, n: `Name <b>${name}</b>.` },
    { pick: '.ml-csc', v: 'learning-datalines', n: 'Scenario <b>House Price (Tutorial)</b>.' },
    { pick: '.ml-cver', v: () => tplVer(ex) },
    { pick: '.ml-cex', v: ex, n: `Executable <b>${ex}</b>.` },
    { click: '.op-wnext', after: 900 },
    ...Object.entries(params).map(([k, v]) => ({ type: `[data-p="${k}"]`, v, n: `<b>${k}</b> = ${v}.` })),
    { click: '.op-wnext', after: 900 },
    { pick: () => { const id = artId(); return id && document.querySelector(`.ml-asg[data-asg="${id}"]`); }, v: slot, n: artNote },
    { click: '.op-wnext', after: 900 }, { click: '.op-wnext', n: 'Review, then <b>Create</b>.', after: 1200 }];
  const depOfCfg = n => { const c = cfgBy(n); return c && (S.ai.deployments || []).filter(d => d.config === c.id).pop(); };
  const hpDep = () => depOfCfg('House Price Predictor Jan') || (S.ai.deployments || []).filter(d => { const c = (S.ai.configs || []).find(x => x.id === d.config); return c && c.executable === 'server-pipeline'; }).pop();
  PR.SHOW['ai-core-deploy'] = {
    pre: [['ai-core-data', [1, 3, 4, 5, 6, 7, 8, 9, 10]]],
    intro: ['', '', 'A serving executable answers requests.', 'The model is an input artifact.', 'A deployment runs it with a URL.', '', 'Update swaps the model, the URL stays.', 'A running deployment costs money.', ''],
    0: [{ at: 'body', n: 'In SAP\'s code a small <b>Flask</b> app loads /mnt/models/model.pkl and answers <b>POST /v2/predict</b> with a price (and GET /v2/greet).' }],
    1: ws('aicore-conn', 'default'),
    2: [{ go: LPH('scenarios/learning-datalines'), n: '<b>Scenarios › House Price (Tutorial)</b>.' },
      { click: { text: 'server-pipeline', sel: '.ml-tab tbody tr, tr' }, opt: true, n: 'The executable <b>server</b> (server-pipeline): parameter <b>greetmessage</b>, input artifact <b>housepricemodel</b>.', after: 900 }],
    3: cfgWithArt('House Price Predictor Jan', 'server-pipeline', { greetmessage: 'Hi AI Core Server' }, 'housepricemodel', () => modelOf('House Price January 1'), 'The model of your <b>House Price January 1</b> execution (find it by its ID) goes to <b>housepricemodel</b>.'),
    4: [{ go: LPH('configs') }, { click: { text: 'House Price Predictor Jan', sel: '.ml-tab tbody tr' }, n: 'Open the configuration.', after: 800 }, ...PR.SH.depWiz('House Price Predictor Jan'),
      { click: () => { const d = hpDep(); return d && [...document.querySelectorAll('.ml-tab tbody tr')].find(r => r.textContent.includes(d.id)); }, n: 'Open it: the <b>deployment URL</b>.', after: 900 }],
    5: [{ go: '#/aicore', n: 'The <b>AI Core API console</b> of MyBTP.' }, { click: { btn: 'Get token' }, n: '<b>Get token</b> with the service key.', after: 900 },
      { js: async () => { const s0 = document.querySelector('select'); const o = s0 && [...s0.options].find(x => /House price prediction/.test(x.textContent)); if (o) { s0.value = o.value; s0.dispatchEvent(new Event('change', { bubbles: true })); } await new Promise(r => setTimeout(r, 500)); } },
      { at: 'textarea', n: 'The preset <b>House price prediction</b>: POST with the house features (MedInc 8.3252, HouseAge 41, ...).' },
      { type: '#apiPath', v: () => `/v2/inference/deployments/${(hpDep() || {}).id}/v2/predict`, n: 'Your deployment ID in the path.' },
      { click: { btn: 'Send' }, n: 'Send.', after: 1200 }, { at: 'textarea, pre', n: 'The answer is the price in units of 100,000 USD.' }],
    6: [...cfgWithArt('House Price Predictor Feb', 'server-pipeline', { greetmessage: 'Hi AI Core Server' }, 'housepricemodel', () => modelOf('House Price February 1'), 'This time the model of <b>House Price February 1</b>.'),
      { go: () => LPH('deployments/' + (hpDep() || {}).id), n: 'Your deployment.' },
      { click: '.ml-dupd', n: '<b>Update</b>.', after: 700 },
      { click: { text: 'House Price Predictor Feb', sel: 'ui5-dialog[open] tr[data-id]' }, n: '<b>House Price Predictor Feb</b>.', after: 300 },
      { click: { btn: 'Update', dlg: true }, n: 'Update: same URL, new model.', after: 1000 },
      { until: () => { const d = hpDep(); const c = cfgBy('House Price Predictor Feb'); return !!d && !!c && d.config === c.id && d.status === 'RUNNING'; } }],
    7: [{ go: () => LPH('deployments/' + (hpDep() || {}).id) }, tabTo('scaling'), { at: '.ml-tabs', n: 'Before stopping: <b>Scaling</b> shows min, max and running replicas...' }, tabTo('resources'), { at: '.ml-tabs', n: '...and <b>Resources</b> the resource plan (starter).' }, { click: '.ml-dstop', n: '<b>Stop</b>.', after: 600 },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].find(b => /^(OK|Stop)$/.test(b.textContent.trim())), n: 'Confirm.', after: 1000 }],
    8: [{ at: '.ml-tabs, .lp-head', n: 'A stopped deployment can\'t restart: deploy the configuration again for a new URL.' }] };

  /* ---------- metrics ---------- */
  const HM = '/home/user/projects/house-price-metrics', DU = 'learner01', DT = 'dckr_pat_practice';
  const PF = {}; const pf = f => PF[f] || '';
  const mcfg = () => cfgBy('House Price (Jan) metrics');
  const mExec = () => { const c = mcfg(); return c && (S.ai.executions || []).filter(e => e.config === c.id).pop(); };
  PR.SHOW['ai-core-metrics'] = {
    pre: [['ai-core-helloworld', [1, 3, 4]], ['ai-core-data', [1, 3, 4, 5, 6]]],
    intro: ['The training code logs metrics.', 'A new image with that code.', 'A workflow that runs the new image.', '', '', 'Metrics, custom info and tags.', ''],
    0: [{ js: async () => { for (const f of ['main.py', 'requirements.txt', 'Dockerfile', 'hello-metrics.yaml']) { const r = await fetch('practice/ai-core-metrics/' + f); if (r.ok) PF[f] = (await r.text()).replace('<YOUR_DOCKER_USERNAME>', DU); } } },
      ...space(), { term: `mkdir -p ${HM}`, cwd: '/home/user/projects' }, { term: `cd ${HM}` },
      { file: HM + '/main.py', v: () => pf('main.py'), n: '<b>main.py</b>: a <b>Tracking()</b> connection; <b>log_metrics</b> for N_observations, the R2 of each fold (with a step) and Test data R2 (labelled with the model name); <b>set_custom_info</b> for the feature importance; <b>set_tags</b> at the end.' },
      { file: HM + '/requirements.txt', v: () => pf('requirements.txt'), n: '<b>ai-core-sdk</b> joins the requirements.' }],
    1: [{ file: HM + '/Dockerfile', v: () => pf('Dockerfile'), n: 'The Dockerfile.' },
      { term: `docker build --platform linux/amd64 -t docker.io/${DU}/house-price:04 .`, cwd: HM, n: 'Build <b>house-price:04</b>.', n2: 'Built.' },
      { term: `docker login -u ${DU} -p ${DT}`, n: 'Log in to Docker Hub.' },
      { term: `docker push docker.io/${DU}/house-price:04`, n: 'Push it.', n2: 'Pushed.' }],
    2: [{ file: PRJ + '/LearningScenarios/hello-metrics.yaml', v: () => pf('hello-metrics.yaml'), n: '<b>hello-metrics.yaml</b>: executable <b>house-metrics-train</b> (name training-metrics, version 2.0), your image, and <b>imagePullSecrets: credstutorialrepo</b>.' },
      { term: `cd ${PRJ}` }, { term: 'git add .' }, { term: 'git commit -m "metrics workflow"' }, { term: 'git push', n: 'Commit and push.' },
      ...onlyIf(() => !(S.ai.dockerSecrets || []).some(x => x.name === 'credstutorialrepo'), [{ go: LPH('docker'), n: 'The workflow pulls with <b>credstutorialrepo</b>: add that Docker registry secret.' },
        { click: { btn: 'Add' }, after: 600 },
        { type: 'ui5-dialog[open] [data-f="name"]', v: 'credstutorialrepo', n: 'Name <b>credstutorialrepo</b>.' },
        { type: 'ui5-dialog[open] ui5-textarea[data-f="sec"]', v: () => JSON.stringify({ '.dockerconfigjson': JSON.stringify({ auths: { 'https://index.docker.io': { username: DU, password: DT } } }) }), n: 'Your Docker user and token as .dockerconfigjson.' },
        { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].filter(b => /^(Add)$/.test(b.textContent.trim())).pop(), n: 'Add.', after: 700 }]),
      { go: () => LPH('apps/' + encodeURIComponent(L.gitApp)) }, { click: '.aa-sync', n: '<b>Sync</b> learning-scenarios-practice.', after: 700 }, closeInfo,
      { until: () => !!(window.ML && ML.TPL && ML.TPL['house-metrics-train']) }],
    3: ws('aicore-conn', 'default'),
    4: [...cfgWithArt('House Price (Jan) metrics', 'house-metrics-train', { DT_MAX_DEPTH: '3' }, 'housedataset', () => (artOf('House Price Dataset 101', 'ai://mys3/data/jan') || {}).id, '<b>House Price Dataset 101</b> for housedataset.'),
      { go: LPH('configs') }, { click: { text: 'House Price (Jan) metrics', sel: '.ml-tab tbody tr' }, after: 800 },
      { click: '.ml-cexe', n: '<b>Create Execution</b>.', after: 1000 },
      { until: () => { const e = mExec(); return !!e && /COMPLETED|DEAD/.test(e.status || ''); } }],
    5: [{ go: LPH('configs') }, { go: () => LPH('executions/' + (mExec() || {}).id), n: 'The completed execution.' }, tabTo('metric-m'),
      { at: '.ml-tabs', n: '<b>Metric Resource › Metrics</b>: N_observations, the fold R2 values by step, Test data R2. Custom Info and Tags are next to it.' },
      { go: () => LPH('aimodels/' + ((mExec() || {}).outIds || [])[0]), n: 'The model <b>housepricemodel</b>: its Metrics tab lists the metrics labelled with its name.' },
      { js: async () => { const t = [...document.querySelectorAll('ui5-tab')].find(x => /Metrics/.test(x.getAttribute('text') || '')); const tc = t && t.closest('ui5-tabcontainer'); if (tc) tc.dispatchEvent(new CustomEvent('tab-select', { detail: { tab: t } })); await new Promise(r => setTimeout(r, 600)); } }],
    6: [...[3, 6].flatMap(d => {
        const nm = 'House Price metrics depth ' + d;
        return [...cfgWithArt(nm, 'house-metrics-train', { DT_MAX_DEPTH: String(d) }, 'housedataset', () => (artOf('House Price Dataset 101', 'ai://mys3/data/jan') || {}).id, `Optional: a second run with DT_MAX_DEPTH <b>${d}</b>, same dataset.`),
          { go: LPH('configs') }, { click: { text: nm, sel: '.ml-tab tbody tr' }, after: 800 },
          { click: '.ml-cexe', n: '<b>Create Execution</b>.', after: 1000 },
          { until: () => { const e = execOf(nm); return !!e && /COMPLETED|DEAD/.test(e.status || ''); } }];
      }),
      { go: LPH('executions'), n: '<b>Executions</b>: select the two new runs.' },
      { js: async () => { ['House Price metrics depth 3', 'House Price metrics depth 6'].forEach(nm => { const e = execOf(nm); const c = e && document.querySelector(`.ml-ck[data-id="${e.id}"]`); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } }); await new Promise(r => setTimeout(r, 700)); } },
      { click: '.ml-vm', n: '<b>View Metrics (2)</b>.', after: 1200 },
      { at: 'body', n: 'Both executions side by side: the table of metric values and a chart. Depth 6 fits the training data more closely; compare Test data R2.' }] };
  /* ---------- Azure data bucket ---------- */
  const AZRG = 'azure-practice', AZURI = 'https://mybtppractice.blob.core.windows.net/ai-data';
  const nsel = (i, f) => ({ js: async () => { const s0 = document.querySelectorAll('#app select, main select, select')[i]; const o = s0 && [...s0.options].find(f); if (o) { s0.value = o.value; s0.dispatchEvent(new Event('change', { bubbles: true })); } await new Promise(r => setTimeout(r, 500)); } });
  const azBody = () => JSON.stringify({ name: 'default', type: 'azure', pathPrefix: 'house-price', data: { CONTAINER_URI: AZURI, REGION: 'westeurope', CLIENT_ID: '1c2d3e4f-0000-4000-8000-123456789abc', CLIENT_SECRET: 'practice~secret', STORAGE_ACCESS_KEY: 'sv=2024-01-01&sig=abc', TENANT_ID: '9f8e7d6c-0000-4000-8000-abcdefabcdef', SUBSCRIPTION_ID: '0a1b2c3d-0000-4000-8000-0123456789ab' } }, null, 2);
  const azHas = () => (S.ai.osSecrets || []).some(z => z.name === 'default' && z.rg === AZRG && /azure/i.test(z.type || ''));
  PR.SHOW['ai-core-azure'] = {
    intro: ['In the Azure portal you prepare the storage; MyBTP has no Azure portal.', 'SAP uses Postman; MyBTP has its own API console.', '', '', ''],
    0: [{ at: 'body', n: 'In the <b>Azure portal</b>: a storage account (here <b>mybtppractice</b>) with a container <b>ai-data</b>, an app registration with a client ID and secret, a SAS token, and your tenant and subscription IDs. Nothing to click in MyBTP for this part.' }],
    1: [{ go: '#/aicore', n: 'The <b>AI Core API console</b> plays Postman here: same calls, same answers.' },
      { click: { btn: 'Get token' }, n: '<b>Get token</b>: client credentials with the AI Core service key.', after: 900 }],
    2: onlyIf(() => !(S.ai.rgs || []).some(g => g.id === AZRG), [nsel(0, o => /Create resource group/.test(o.textContent)),
      { at: 'textarea', n: 'Preset <b>Create resource group</b>: POST /v2/admin/resourceGroups.' },
      { type: 'textarea', v: JSON.stringify({ resourceGroupId: AZRG }, null, 2), n: `Body: resourceGroupId <b>${AZRG}</b>. The secret named default of resource group default is S3, so Azure gets its own group.` },
      { click: { btn: 'Send' }, n: 'Send.', after: 1000 }]).concat([{ at: 'pre, textarea', opt: true, n: 'The group is being provisioned.' }]),
    3: [nsel(1, o => o.textContent === 'POST'), { type: '#apiPath', v: '/v2/admin/objectStoreSecrets', n: 'POST <b>/v2/admin/objectStoreSecrets</b>.' },
      nsel(2, o => o.textContent === AZRG), { at: () => document.querySelectorAll('select')[2], n: `Header <b>AI-Resource-Group: ${AZRG}</b>.` },
      { type: 'textarea', v: azBody, n: 'The body: name <b>default</b>, type <b>azure</b>, a pathPrefix, and data with CONTAINER_URI, REGION, CLIENT_ID, CLIENT_SECRET, STORAGE_ACCESS_KEY (the SAS token), TENANT_ID and SUBSCRIPTION_ID. Every placeholder replaced.' },
      { click: { btn: 'Send' }, n: 'Send.', n2: 'Answer: the secret has been created.', after: 1000 }],
    4: [nsel(1, o => o.textContent === 'GET'), { type: 'textarea', v: '', n: 'GET with an empty body...' },
      { click: { btn: 'Send' }, n: '...and the same header lists the secrets of azure-practice.', after: 1000 }, { at: 'pre, .card:last-of-type', opt: true, n: '<b>default</b>, type azure.' }] };
  /* ---------- own code: house price predictor ---------- */
  const HC = '/home/user/projects/hello-aicore-code', CF = {};
  const cf = f => CF[f] || '';
  const dsecAdd = () => onlyIf(() => !(S.ai.dockerSecrets || []).some(x => x.name === 'credstutorialrepo'), [{ go: LPH('docker'), n: '<b>SAP AI Core Administration › Docker Registry Secrets</b>.' },
    { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 600 },
    { type: 'ui5-dialog[open] [data-f="name"]', v: 'credstutorialrepo', n: 'Name <b>credstutorialrepo</b>.' },
    { type: 'ui5-dialog[open] ui5-textarea[data-f="sec"]', v: () => JSON.stringify({ '.dockerconfigjson': JSON.stringify({ auths: { 'https://index.docker.io': { username: DU, password: DT } } }) }), n: 'The secret: <b>.dockerconfigjson</b> with your Docker user and access token for https://index.docker.io. SAP AI Core does not test it; a wrong one only fails when the image is pulled.' },
    { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].filter(b => /^(Add)$/.test(b.textContent.trim())).pop(), n: 'Add.', after: 700 }]);
  const cfgPlain = (name, sc, scName, ver, ex, exName) => [{ go: LPH('configs'), n: '<b>ML Operations › Configurations › Create</b>.' }, { click: { btn: 'Create' }, after: 900 },
    { type: '.ml-cname', v: name, n: `Name <b>${name}</b>.` },
    { pick: '.ml-csc', v: sc, n: `Scenario <b>${scName}</b>.` },
    { pick: '.ml-cver', v: ver },
    { pick: '.ml-cex', v: ex, n: `Executable <b>${exName}</b>.` },
    { click: '.op-wnext', after: 900 }, { click: '.op-wnext', opt: true, after: 900 }, { click: '.op-wnext', opt: true, after: 900 },
    { click: () => { const b = document.querySelector('.op-wnext'); return b && /Create/.test(b.textContent) ? b : null; }, opt: true, n: 'Review, then <b>Create</b>.', after: 1200 }];
  PR.SHOW['ai-core-code'] = {
    pre: [['ai-core-helloworld', [1, 3, 4]]],
    intro: ['SAP AI Core runs Docker images, not loose files.', '', 'The Dockerfile packs the code.', '', 'Docker Hub holds the image.', 'SAP AI Core needs to pull it.', 'The workflow names the image.', '', '', 'Optional.'],
    0: [{ js: async () => { for (const f of ['main.py', 'requirements.txt', 'Dockerfile', 'code-pipeline.yaml']) { const r = await fetch('practice/ai-core-code/' + f); if (r.ok) CF[f] = (await r.text()).replace('<YOUR_DOCKER_USERNAME>', DU); } } },
      ...space(), { term: `mkdir -p ${HC}`, cwd: '/home/user/projects', n: 'A folder <b>hello-aicore-code</b> in MyDevSpace.' }, { term: `cd ${HC}` }],
    1: [{ file: HC + '/main.py', v: () => cf('main.py'), n: '<b>main.py</b>: loads the California housing data, trains a DecisionTreeRegressor and prints <b>Test Data Score</b>.' },
      { file: HC + '/requirements.txt', v: () => cf('requirements.txt'), n: '<b>requirements.txt</b>: the libraries it needs.' }],
    2: [{ file: HC + '/Dockerfile', v: () => cf('Dockerfile'), n: '<b>Dockerfile</b>: FROM python, copy the two files to /app/src, pip install, and open /app for the group 65534. No command: the workflow says what to run.' }],
    3: [{ term: `docker build --platform linux/amd64 -t docker.io/${DU}/house-price:01 .`, cwd: HC, n: 'Build for <b>linux/amd64</b> with the tag <b>docker.io/learner01/house-price:01</b>. The dot at the end is the folder.', n2: 'Built.' }],
    4: [{ term: `docker login -u ${DU} -p ${DT}`, n: 'Log in with your Docker user and an access token (Docker Hub › Account Settings › Security).' },
      { term: `docker push docker.io/${DU}/house-price:01`, n: 'Push the image.', n2: 'Pushed: a digest.' }],
    5: dsecAdd().concat([{ go: LPH('docker') }, { at: { text: 'credstutorialrepo', sel: 'tr, .aa-tile, li' }, opt: true, n: '<b>credstutorialrepo</b> is there.' }]),
    6: [...space(), { file: PRJ + '/LearningScenarios/code-pipeline.yaml', v: () => cf('code-pipeline.yaml'), n: '<b>code-pipeline.yaml</b>: executable <b>code-pipeline</b> in scenario <b>learning-code</b> (Code (Tutorial)), <b>imagePullSecrets: credstutorialrepo</b>, your image and the command python /app/src/main.py.' },
      { term: `cd ${PRJ}` }, { term: 'git add .' }, { term: 'git commit -m "Add code pipeline"' }, { term: 'git push', n: 'Commit and push.' },
      { go: () => LPH('apps/' + encodeURIComponent(L.gitApp)), n: `<b>Applications › ${L.gitApp}</b>.` }, { click: '.aa-sync', n: '<b>Sync</b> instead of waiting up to 3 minutes.', after: 700 }, closeInfo,
      { until: () => (S.ai.apps || []).some(ap => ap.sync && (ap.sync.resources || []).some(r => r.id === 'code-pipeline' && r.status === 'Synced')) },
      { click: '.aa-ref', opt: true, after: 600 }, { at: { text: 'code-pipeline', sel: 'tr, td' }, opt: true, n: 'The resource <b>code-pipeline</b> is Synced.' }],
    7: [...ws('aicore-conn', 'default'), ...cfgPlain('code-workflow-1', 'learning-code', 'Code (Tutorial)', '1.0', 'code-pipeline', 'House Price (Sklearn Example)')],
    8: [...runCfg('code-workflow-1', 'COMPLETED: the pull secret let SAP AI Core pull your image.'), tabTo('logs'), { at: '.ml-tabs', n: 'The <b>Logs</b>: "Test Data Score 0.6...". DEAD with ImagePullBackOff would mean a wrong image name or secret.' }],
    9: onlyIf(() => !(S.ai.schedules || []).some(x => x.name === 'Demo-Schedule'), [{ go: LPH('schedules'), n: 'Optional: <b>Schedules</b> start executions for you.' },
      { click: 'ui5-button.ml-create', n: '<b>Create</b>.', after: 800 },
      { click: { text: 'Code (Tutorial)', sel: 'tr' }, n: 'Scenario <b>Code (Tutorial)</b>.', after: 300 }, { click: { btn: 'Next' }, after: 500 },
      { click: { text: 'code-pipeline', sel: 'tr' }, n: 'The executable.', after: 300 }, { click: { btn: 'Next' }, after: 500 },
      { click: { text: 'code-workflow-1', sel: 'tr' }, n: 'Configuration <b>code-workflow-1</b>.', after: 300 }, { click: { btn: 'Next' }, after: 600 },
      { type: '.ml-sname', v: 'Demo-Schedule', n: 'Name <b>Demo-Schedule</b>.' },
      { click: 'ui5-radio-button.ml-rec', n: '<b>Recurring</b>...', after: 400 },
      { type: '.ml-cron', v: '0 2 * * *', n: '...with the cron expression <b>0 2 * * *</b>: every night at 02:00 UTC. (One-time takes a date instead.)' },
      { click: { btn: 'Review' }, after: 500 }, { click: { btn: 'Create' }, n: 'Review, then <b>Create</b>.', after: 900 }]).concat([{ go: LPH('schedules') }, { at: { text: 'Demo-Schedule', sel: 'tr, td' }, opt: true, n: '<b>Demo-Schedule</b> is active. Stop it when you are done.' }]) };
  /* ---------- TensorFlow GPU serving (SDK notebook) ---------- */
  const TFD = '/home/user/projects/tf-byod', TFX = {};
  const b64 = buf => { let s0 = ''; const u = new Uint8Array(buf); for (let k = 0; k < u.length; k += 0x8000) s0 += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000)); return btoa(s0); };
  const tfLoad = { js: async () => {
    for (const f of ['model.h5', 'max_pad_len.txt', 'label_encoded_classes.npy', 'tokens.json']) { const r = await fetch('practice/ai-core-tf/' + f); if (r.ok) TFX['model/' + f] = /\.(h5|npy)$/.test(f) ? '\u0001b64:' + b64(await r.arrayBuffer()) : await r.text(); }
    for (const f of ['Dockerfile', 'requirements.txt', 'serve.py', 'tf_template.py', 'serving_executable.yaml']) { const r = await fetch('practice/ai-core-tf/' + f); if (r.ok) TFX[f] = (await r.text()).replace('YOUR_DOCKER_USER_NAME', DU); } } };
  const tfPut = (keys) => ({ js: async () => { const sp = PR.SH.sp0(); if (sp) { keys.forEach(([f, to]) => BAS.fs.write(sp, to, TFX[f] || '')); save(); render(); } await new Promise(r => setTimeout(r, 500)); } });
  const TFRG = 'resource_group="tf-demo"';
  PR.SHOW['ai-core-tensorflow-byod'] = {
    pre: PR.SH.PREP.concat([['ai-core-helloworld', [1, 3, 4]]]),
    intro: ['Each tutorial on GPUs gets its own resource group.', 'SAP AI Core reads models from your object store.', 'A secret whose path prefix ends above the model folder.', 'A serving template from your repository.', 'The files become an artifact.', 'A -gpu base image.', 'The template pulls with docker-registry-secret.', '', '', '', 'Is the GPU there?', 'GPUs cost: stop when done.'],
    0: [tfLoad, ...space(), { term: `mkdir -p ${TFD}/model ${TFD}/infer`, cwd: '/home/user/projects', n: 'A folder <b>tf-byod</b> with <b>model</b> and <b>infer</b>.' },
      { file: TFD + '/creds.json', v: () => JSON.stringify(PR.SH.KEY(), null, 2), n: '<b>creds.json</b>: the service key of your SAP AI Core instance.' },
      { nb: TFD + '/tf-byod.ipynb', n: 'The notebook <b>tf-byod.ipynb</b>.' },
      { cell: '!pip install ai-core-sdk', n: '<b>pip install ai-core-sdk</b>. The kernel picker: Python (Pyodide).' },
      { cell: 'import json\nfrom ai_core_sdk.ai_core_v2_client import AICoreV2Client\nk = json.load(open("creds.json"))\nai_core_client = AICoreV2Client(base_url=k["serviceurls"]["AI_API_URL"] + "/v2", auth_url=k["url"] + "/oauth/token", client_id=k["clientid"], client_secret=k["clientsecret"])\nresponse = ai_core_client.resource_groups.create("tf-demo")\nprint(response.__dict__)', n: 'A client from the key, then <b>resource_groups.create("tf-demo")</b>.', n2: 'tf-demo is being provisioned.' },
      { pause: 4000 }],
    1: [tfPut(['max_pad_len.txt', 'label_encoded_classes.npy', 'tokens.json', 'model.h5'].map(f => ['model/' + f, TFD + '/model/' + f])),
      { term: `cd ${TFD}` }, { term: 'ls model', n: 'The four model files are in <b>model</b> (uploaded in the Explorer): model.h5, tokens.json, max_pad_len.txt, label_encoded_classes.npy.' },
      { term: 'aws configure set aws_access_key_id AKIAMYBTPPRACTICE01', n: 'The practice AWS key for the CLI (skip if you set it up in the data tutorial)...' }, { term: 'aws configure set aws_secret_access_key practice-secret-key' }, { term: 'aws configure set region eu-central-1' },
      { term: `aws s3 cp model s3://${B}/movie-clf/model/ --recursive`, n: `Copy them to <b>s3://${B}/movie-clf/model/</b>.`, n2: 'Uploaded.' }],
    2: [{ cell: `response = ai_core_client.object_store_secrets.create(${TFRG}, type="S3", name="my-s3-secret1", path_prefix="movie-clf", endpoint="s3.eu-central-1.amazonaws.com", bucket="${B}", region="eu-central-1", data={"AWS_ACCESS_KEY_ID": "AKIAMYBTPPRACTICE01", "AWS_SECRET_ACCESS_KEY": "practice-secret-key"})\nprint(response.__dict__)`, n: 'Object store secret <b>my-s3-secret1</b> in tf-demo, path prefix <b>movie-clf</b>: ai://my-s3-secret1/model then means movie-clf/model.' }],
    3: [tfPut([['serving_executable.yaml', PRJ + '/tutorial-tf-text-clf/serving_executable.yaml']]),
      { file: PRJ + '/tutorial-tf-text-clf/serving_executable.yaml', v: () => TFX['serving_executable.yaml'] || '', n: '<b>serving_executable.yaml</b> in the folder <b>tutorial-tf-text-clf</b>: scenario tf-text-clf, resource plan <b>infer.s</b> (a GPU), the input artifact modelArtifact as STORAGE_URI, your image.' },
      { term: `cd ${PRJ}` }, { term: 'git add .' }, { term: 'git commit -m "TF serving"' }, { term: 'git push', n: 'Commit and push.' },
      { cell: `response = ai_core_client.applications.create(application_name="tf-clf-app", repository_url="https://github.com/${GH}/aicore-pipelines", path="tutorial-tf-text-clf", revision="HEAD")\nprint(response.__dict__)`, n: 'Application <b>tf-clf-app</b> for that folder.' },
      { pause: 4500 },
      { cell: 's = ai_core_client.applications.get_status(application_name="tf-clf-app")\nprint(s.sync_status, [r.name for r in s.sync_ressources_status])', n: 'Its status...', n2: '<b>Synced</b>: tf-text-clf-serve.' }],
    4: [{ cell: `from ai_api_client_sdk.models.artifact import Artifact\nartifact = ai_core_client.artifact.create(${TFRG}, name="tf-txt-clf-model", kind=Artifact.Kind.MODEL, url="ai://my-s3-secret1/model", scenario_id="tf-text-clf", description="Review Classification Model")\nprint(artifact.__dict__)`, n: 'Register the files as the model <b>tf-txt-clf-model</b>, URL <b>ai://my-s3-secret1/model</b>.', n2: 'Its id is kept in <b>artifact</b>.' }],
    5: [...space(), tfPut(['Dockerfile', 'requirements.txt', 'serve.py', 'tf_template.py'].map(f => [f, TFD + '/infer/' + f])),
      { file: TFD + '/infer/Dockerfile', v: () => TFX.Dockerfile || '', n: 'The <b>Dockerfile</b> starts FROM tensorflow/tensorflow:2.10.0-<b>gpu</b>-jupyter; serve.py answers POST /v1/predict.' },
      { term: `cd ${TFD}/infer` }, { term: `docker build -t docker.io/${DU}/movie-review-clf-serve:0.0.1 .`, n: 'Build...', n2: 'Built.' },
      { term: `docker login -u ${DU} -p ${DT}` }, { term: `docker push docker.io/${DU}/movie-review-clf-serve:0.0.1`, n: '...and push.', n2: 'Pushed.' }],
    6: [{ go: LPH('docker'), n: '<b>Docker Registry Secrets</b>: the template uses <b>docker-registry-secret</b>.' },
      { click: '.aa-tile[data-name="docker-registry-secret"] .aa-edit', n: '<b>Edit</b> it.', after: 600 },
      { type: 'ui5-dialog[open] ui5-textarea[data-f="sec"]', v: () => JSON.stringify({ '.dockerconfigjson': JSON.stringify({ auths: { 'https://index.docker.io': { username: DU, password: DT } } }) }), n: 'Your Docker user and token.' },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].filter(b => /^(Edit)$/.test(b.textContent.trim())).pop(), n: 'Save.', after: 700 }],
    7: [...space(), { cell: `from ai_api_client_sdk.models.input_artifact_binding import InputArtifactBinding\nconf = ai_core_client.configuration.create(name="TF-clf-serve-conf", ${TFRG}, scenario_id="tf-text-clf", executable_id="tf-text-clf-serve", input_artifact_bindings=[InputArtifactBinding(key="modelArtifact", artifact_id=artifact.id)])\nprint(conf.__dict__)`, n: 'Configuration <b>TF-clf-serve-conf</b>: modelArtifact = your artifact.' }],
    8: [{ cell: `dep = ai_core_client.deployment.create(${TFRG}, configuration_id=conf.id)\nprint(dep.id)`, n: 'Start the deployment.' }, { pause: 7000 },
      { cell: `d = ai_core_client.deployment.get(${TFRG}, deployment_id=dep.id)\nprint(d.status, d.status_details)`, n: 'Its status...', n2: '<b>RUNNING</b>.' }],
    9: [{ cell: `prediction = ai_core_client.rest_client.post(${TFRG}, path="/inference/deployments/" + dep.id + "/v1/predict", body={"text": "The story after the interval had predictable twist-turns."})\nprint(prediction)`, n: 'POST a review to <b>/v1/predict</b>.', n2: 'One class and its confidence: negative.' }],
    10: [{ cell: `logs = ai_core_client.deployment.query_logs(${TFRG}, deployment_id=dep.id)\nfor l in logs.data.result:\n    print(l.msg)`, n: 'The deployment logs...', n2: '<b>Num GPUs Available: 1</b>. 0 would mean no -gpu image or no GPU plan.' }],
    11: [{ cell: `from ai_core_sdk.models import TargetStatus\nr = ai_core_client.deployment.modify(${TFRG}, deployment_id=dep.id, target_status=TargetStatus.STOPPED)\nprint(r.__dict__)`, n: 'Stop it: <b>TargetStatus.STOPPED</b>.' }] };
  /* ---------- Metaflow setup ---------- */
  const MFD = '/home/user/projects/metaflow-tutorial', MFX = {};
  PR.SHOW['ai-core-metaflow-setup'] = {
    intro: ['BAS (Linux) stands in for your laptop.', 'A venv keeps the packages of this project apart.', '', 'Metaflow looks for its settings under HOME.', '', 'Where Metaflow keeps its data: S3.', 'The S3 datastore needs AWS keys.', 'A flow is a class with steps.', '', ''],
    0: [{ js: async () => { const r = await fetch('practice/ai-core-metaflow/hellometaflow.py'); if (r.ok) MFX.flow = await r.text(); } },
      ...space(), { term: `mkdir -p ${MFD}`, cwd: '/home/user/projects', n: 'A folder <b>metaflow-tutorial</b>.' }, { term: `cd ${MFD}` }],
    1: [{ term: 'python -m venv tutorial_metaflow', n: '<b>python -m venv tutorial_metaflow</b> creates the environment...' },
      { term: 'source tutorial_metaflow/bin/activate', n: '...and <b>source .../activate</b> switches to it.', n2: 'The prompt now starts with <b>(tutorial_metaflow)</b>.' }],
    2: [{ term: 'which python', n: '<b>which python</b>...', n2: '...a path inside tutorial_metaflow/bin.' }],
    3: [{ term: 'export USERNAME=tutorialuser', n: '<b>USERNAME</b> for Metaflow runs...' }, { term: 'export HOME=/root', n: '...and <b>HOME=/root</b>, where it looks for its settings.' }],
    4: [{ term: 'pip install sap-ai-core-metaflow', n: '<b>pip install sap-ai-core-metaflow</b>: Metaflow plus the SAP AI Core plug-in.', n2: 'Installed.' }],
    5: [{ term: 'mkdir -p $HOME/.metaflowconfig' }, { term: 'touch $HOME/.metaflowconfig/config.json', n: 'An empty <b>config.json</b> in $HOME/.metaflowconfig...' },
      { file: '/root/.metaflowconfig/config.json', v: JSON.stringify({ METAFLOW_DATASTORE_SYSROOT_S3: `s3://${B}/metaflow`, METAFLOW_DATATOOLS_SYSROOT_S3: `s3://${B}/metaflow/data`, METAFLOW_DEFAULT_DATASTORE: 's3' }, null, 4), n: `...with the S3 datastore in <b>${B}/metaflow</b>.` }],
    6: [{ term: 'mkdir -p $HOME/.aws', cwd: MFD }, { file: '/root/.aws/credentials', v: '[default]\naws_access_key_id = AKIAMYBTPPRACTICE01\naws_secret_access_key = practice-secret-key\n', n: '<b>~/.aws/credentials</b>: the practice key, no quotes around the values.' }],
    7: [{ file: MFD + '/hellometaflow.py', v: () => MFX.flow || '', n: '<b>hellometaflow.py</b>: a FlowSpec with the steps start › hello › end; each @step ends with self.next(...).' }],
    8: [{ term: `cd ${MFD}` }, { term: 'python hellometaflow.py show', n: '<b>show</b> lists the steps...', n2: 'start => hello => end.' },
      { term: 'python hellometaflow.py run', n: '...and <b>run</b> runs them.', n2: '"Metaflow says: Hi!", then Done. Its data went to S3.' }],
    9: [{ term: 'deactivate', n: '<b>deactivate</b> leaves the environment; source .../activate brings it back.' }] };
  /* ---------- SAP AI Core Toolkit in the editor ---------- */
  const TC = 'c:ai-core-practice', TS = TC + ':ml:s:learning-datalines';
  const tn = id => ({ click: typeof id === 'function' ? () => document.querySelector(`.aic-n[data-aic="${id()}"]`) : `.aic-n[data-aic="${id}"]`, after: 500 });
  const tmore = (id, item, n) => [{ click: typeof id === 'function' ? () => document.querySelector(`.aic-more[data-aicm="${id()}"]`) : `.aic-more[data-aicm="${id}"]`, after: 400 }, { click: { menu: item }, n, after: 500 }];
  const tf = (name, v, n) => ({ type: `ui5-dialog[open] [name="${name}"]`, v, n });
  const tok = (b, n) => ({ click: { btn: b, dlg: true }, n, after: 700 });
  const tkOpen = { click: '.bx-act a[data-side="aicore"]', after: 500 };
  const cfgId = n => (cfgBy(n) || {}).id;
  PR.SHOW['ai-core-vs-code-toolkit'] = {
    pre: PR.SH.PREP.concat([['ai-core-code', [0, 1, 2, 3, 4]]]),
    intro: ['BAS is VS Code compatible.', 'The toolkit is an extension.', 'Done in the own-code tutorial.', 'One connection per service key.', 'Optional: the repository may be there.', '', '', 'The data goes to S3.', '', '', '', '', '', ''],
    0: [...space(), { term: `cd ${HC}`, n: 'The folder <b>hello-aicore-code</b> from "Build a House Price Predictor".' }],
    1: [{ click: '.bx-act a[data-side="ext"]', n: 'Activity bar › <b>Extensions</b>.', after: 600 },
      { click: '.aic-inst[data-n="SAP AI Core Toolkit"]', n: 'MARKETPLACE: <b>SAP AI Core Toolkit</b> › <b>Install</b>. A new icon joins the activity bar.', after: 700 }],
    2: [{ term: `docker push docker.io/${DU}/house-price:01`, n: 'The image <b>house-price:01</b> is already built and pushed; pushing again changes nothing.' }],
    3: [{ ...tkOpen, n: 'Open <b>SAP AI Core Toolkit</b>.' }, { click: '#aicAddConn', n: '<b>Add Connection</b> (+).', after: 600 },
      { type: 'ui5-dialog[open] [name="key"]', v: () => JSON.stringify(PR.SH.KEY(), null, 2), n: 'Name <b>ai-core-practice</b> and the service key JSON of your SAP AI Core instance.' }, tok('Add', 'Add.')],
    4: [tn(TC + ':admin'), tn(TC + ':admin:git'), { at: `.aic-n[data-aic="${TC}:admin"]`, n: 'Optional: <b>Admin Operations › GitHub Repositories</b> already lists your repository from Hello World; Register Git Repository is only needed for a new one.' }],
    5: [...tmore(TC + ':admin:apps', 'Register Application', 'Right-click <b>Applications</b> › <b>Register Application</b>.'),
      tf('name', 'vscode-house-app', 'Name <b>vscode-house-app</b>, your repository...'), tf('path', 'LearningScenarios', '...path <b>LearningScenarios</b>...'), tf('rev', 'HEAD', '...revision <b>HEAD</b> (upper case).'), tok('Register', 'Register.'),
      { until: () => (S.ai.apps || []).some(a => a.name === 'vscode-house-app' && a.sync && a.sync.status === 'Synced') }, tn(TC + ':admin:apps'),
      ...tmore(TC + ':admin:app:vscode-house-app', 'Get Application Status', 'On the application: <b>Get Application Status</b>.'), { at: '.bx-out', opt: true, n: 'The Output view: Synced, with data-pipeline among the resources.' }],
    6: [...tmore(TC + ':admin:docker', 'Create Docker Credentials', 'Right-click <b>Docker Credentials</b> › <b>Create Docker Credentials</b>.'),
      tf('user', DU, 'Your Docker user...'), tf('pw', DT, '...and token...'), tf('name', 'dockerlearner01', '...name <b>dockerlearner01</b>.'), tok('Create', 'Create.')],
    7: [{ js: async () => { const sp = PR.SH.sp0(); const r = await fetch('practice/ai-core-code/train.csv'); if (sp && r.ok) { BAS.fs.write(sp, HC + '/train.csv', await r.text()); save(); render(); } await new Promise(x => setTimeout(x, 500)); } },
      ...space(), { term: `cd ${HC}` }, { term: 'aws configure set aws_access_key_id AKIAMYBTPPRACTICE01', n: 'The practice AWS key for the CLI...' }, { term: 'aws configure set aws_secret_access_key practice-secret-key' },
      { term: `aws s3 cp train.csv s3://${B}/${P}/data/train.csv`, n: `...then <b>train.csv</b> to ${P}/data.`, n2: 'Uploaded.' }],
    8: [{ go: LPH('os'), n: `The toolkit's <b>Register Object Store Creds</b> would answer 409: resource group default already has a secret <b>default</b>. Edit it here instead, so ai://default/data reaches ${P}/data.` },
      { click: '.aa-tile[data-name="default"] .aa-edit', n: '<b>Edit</b> default.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="path"]', v: P, n: `Path Prefix <b>${P}</b>.` }, ...kvi('Bucket, endpoint, region and keys.'),
      { click: { btn: 'Edit', dlg: true }, n: 'Save.', after: 700 }],
    9: [...space(), tkOpen, tn(TC + ':ml'), tn(TC + ':ml:sc'), tn(TS),
      ...tmore(TS + ':art', 'Create Artifact', '<b>ML Operations › ML Scenarios › House Price (Tutorial)</b>: right-click Artifacts › <b>Create Artifact</b>.'),
      tf('name', 'house-price-data', 'Name <b>house-price-data</b>, type dataset, URL ai://default/data.'), tok('Create', 'Create.')],
    10: [...tmore(TS + ':tc', 'Create Training Configuration', 'Right-click <b>Training Configurations</b> › <b>Create Training Configuration</b>.'),
      tf('name', 'vscode-house-train', 'Name <b>vscode-house-train</b>, executable data-pipeline...'), tf('p_DT_MAX_DEPTH', '3', '...DT_MAX_DEPTH <b>3</b>...'),
      { pick: 'ui5-dialog[open] ui5-select[name="in_housedataset"]', v: 'house-price-data', n: '...housedataset = <b>house-price-data</b>.' }, tok('Create', 'Create.')],
    11: [tn(TS + ':tc'), tn(() => TS + ':c:' + cfgId('vscode-house-train')),
      ...tmore(() => TS + ':c:' + cfgId('vscode-house-train') + ':ex', 'Start Execution', 'Right-click <b>Executions</b> › <b>Start Execution</b>.'),
      { until: () => { const e = execOf('vscode-house-train'); return !!e && /COMPLETED|DEAD/.test(e.status || ''); } }, { ...tn(() => TS + ':c:' + cfgId('vscode-house-train') + ':ex'), when: () => !document.querySelector(`.aic-n[data-aic="${TS}:c:${cfgId('vscode-house-train')}:e:${(execOf('vscode-house-train') || {}).id}"]`) },
      ...tmore(() => TS + ':c:' + cfgId('vscode-house-train') + ':e:' + (execOf('vscode-house-train') || {}).id, 'Check Execution Logs', 'On the execution: <b>Check Execution Logs</b>.'),
      { at: '.bx-out', opt: true, n: 'The log in the Output view: the training and Test data R2. COMPLETED.' }],
    12: [...tmore(TS + ':sv', 'Create Serving Configuration', 'Right-click <b>Serving Configurations</b> › <b>Create Serving Configuration</b>.'),
      tf('name', 'vscode-house-serve', 'Name <b>vscode-house-serve</b>, executable server-pipeline...'), tf('p_greetmessage', 'Hello', '...greetmessage...'),
      { pick: 'ui5-dialog[open] ui5-select[name="in_housepricemodel"]', v: 'housepricemodel', n: '...housepricemodel = the model of your execution.' }, tok('Create', 'Create.'),
      tn(TS + ':sv'), tn(() => TS + ':c:' + cfgId('vscode-house-serve')),
      ...tmore(() => TS + ':c:' + cfgId('vscode-house-serve') + ':dp', 'Start Deployment', 'Right-click <b>Deployments</b> › <b>Start Deployment</b>.'),
      { until: () => { const d = depOfCfg('vscode-house-serve'); return !!d && /RUNNING|DEAD/.test(d.status || ''); } }, { ...tn(() => TS + ':c:' + cfgId('vscode-house-serve') + ':dp'), when: () => !document.querySelector(`.aic-n[data-aic="${TS}:c:${cfgId('vscode-house-serve')}:d:${(depOfCfg('vscode-house-serve') || {}).id}"]`) },
      ...tmore(() => TS + ':c:' + cfgId('vscode-house-serve') + ':d:' + (depOfCfg('vscode-house-serve') || {}).id, 'View Deployment Details', 'On the deployment: <b>View Deployment Details</b>.'),
      { at: '.bx-out', opt: true, n: 'The Output view shows the <b>deploymentUrl</b>.' }],
    13: [{ go: '#/aicore', n: 'Call it: the <b>AI Core API console</b> (Postman, curl or the API Client work the same).' }, { click: { btn: 'Get token' }, after: 900 },
      { js: async () => { const s0 = document.querySelector('select'); const o = s0 && [...s0.options].find(x => /House price prediction/.test(x.textContent)); if (o) { s0.value = o.value; s0.dispatchEvent(new Event('change', { bubbles: true })); } await new Promise(r => setTimeout(r, 500)); } },
      { type: '#apiPath', v: () => `/v2/inference/deployments/${(depOfCfg('vscode-house-serve') || {}).id}/v2/predict`, n: 'POST to <b>/v2/predict</b> of your deployment, header AI-Resource-Group default, the house features as body.' },
      { click: { btn: 'Send' }, n: 'Send.', after: 1200 }, { at: 'textarea, pre', n: 'The predicted price.' }] };
  /* ---------- Template wizard (@sap/ai-core generator) ---------- */
  const MR = '/home/user/projects/movie-rec/template';
  const nbTab = () => { const sp = PR.SH.sp0(); const tb = sp && sp.ui && sp.ui.tabs.find(x => x.id === sp.ui.cur); return tb && tb._nb; };
  const runCell = (i, n, n2) => [{ at: `.bx-cell[data-i="${i}"]`, n },
    { js: async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const c0 = document.querySelector(`.bx-cell[data-i="${i}"]`); if (c0) c0.scrollIntoView({ block: 'center' }); const b = document.querySelector(`.bx-crun[data-i="${i}"]`); if (b) b.click(); await w(400);
      const k = [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => /Pyodide/.test(m.getAttribute('text') || '')); if (k) k.closest('ui5-menu').dispatchEvent(new CustomEvent('item-click', { detail: { item: k, text: k.getAttribute('text') } }));
      for (let t = 0; t < 600; t++) { const nb = nbTab(); const c = nb && nb.cells[i]; if (!c || c.execution_count != null || (c.outputs || []).some(o => o.output_type === 'error')) break; await w(250); } await w(300); } },
    ...(n2 ? [{ at: `.bx-cell[data-i="${i}"]`, n: n2 }] : [])];
  const setCell = (i, f) => ({ js: async () => { const nb = nbTab(); if (nb && nb.cells[i]) { nb.cells[i].source = f(nb.cells[i].source.join('')).split(/(?<=\n)/); nb.cells[i].outputs = []; nb.cells[i].execution_count = null; render(); } await new Promise(r => setTimeout(r, 400)); } });
  PR.SHOW['ai-core-template-wizard'] = {
    pre: PR.SH.PREP.concat([['ai-core-helloworld', [1, 3, 4]]]),
    intro: ['The Template Wizard is the Application Wizard of VS Code.', 'Generators are npm packages.', 'The generator asks a few questions and writes the project.', 'Two files that only you can fill.', 'The generated notebook drives everything.', '', '', ''],
    0: [...space(), { term: 'cd /home/user/projects', cwd: '/home/user/projects', n: 'MyDevSpace, folder <b>projects</b>.' }],
    1: [{ js: async () => { BAS.wizardOpen(PR.SH.sp0()); await new Promise(r => setTimeout(r, 700)); } }, { at: '#aicExploreGens', n: 'F1 › <b>Open Template Wizard</b>. No AI Core generator yet.' },
      { click: '#aicExploreGens', n: '<b>Explore and Install Generators</b>.', after: 600 },
      { type: 'ui5-dialog[open] ui5-input', v: 'ai core', n: 'Search <b>ai core</b>.' },
      { click: '.aic-gen[data-n="@sap/ai-core"] .aic-ginst', n: '<b>@sap/ai-core</b> › Install.', after: 800 }],
    2: [{ js: async () => { document.querySelectorAll('ui5-dialog[open]').forEach(d => { d.open = false; }); await new Promise(r => setTimeout(r, 300)); } },
      { click: { text: 'AI Core', sel: '.bx-gen' }, n: 'The new generator <b>AI Core</b>...', after: 300 }, { click: '#bxWNext', n: '...Start.', after: 500 },
      { click: '.aic-pt[data-t="sample"]', n: 'Project type <b>AI core sample project</b>.', after: 300 }, { click: '#bxWNext', after: 500 }, { click: '#bxWNext', opt: true, after: 400 },
      { type: '#aicGName', v: 'movie-rec', n: 'Project name <b>movie-rec</b> (version 1.0.0)...' }, { type: '#aicGSc', v: 'movie-rec-practice', n: '...scenario ID <b>movie-rec-practice</b>, resource plans starter.' },
      { click: '#bxWNext', after: 500 }, { at: { text: 'Movie Recommendation', sel: '*' }, opt: true, n: 'The sample <b>Movie Recommendation</b>.' }, { click: '#bxWNext', after: 500 },
      { type: '#aicGUser', v: DU, n: `Docker registry docker.io, user <b>${DU}</b>.` }, { click: '#bxWNext', n: '<b>Finish</b>: the generator writes the project.', after: 1000 },
      { term: 'ls movie-rec/template movie-rec/template/pipelines', cwd: '/home/user/projects', n: 'Templates, Dockerfiles and a notebook.' }],
    3: [{ file: MR + '/pipelines/ai-core_creds.json', v: () => JSON.stringify(PR.SH.KEY(), null, 2), n: '<b>ai-core_creds.json</b>: the service key of your SAP AI Core instance.' },
      { file: MR + '/pipelines/S3_creds.json', v: JSON.stringify({ AWS_ACCESS_KEY_ID: 'AKIAMYBTPPRACTICE01', AWS_SECRET_ACCESS_KEY: 'practice-secret-key', bucket: B, region: 'eu-central-1', path_prefix: 'movie-rec' }, null, 2), n: `<b>S3_creds.json</b>: the practice AWS key, bucket ${B}, region eu-central-1.` }],
    4: [{ js: async () => { BAS.openFile(PR.SH.sp0(), MR + '/pipelines/AI-core-sdk-notebook.ipynb'); await new Promise(r => setTimeout(r, 1200)); } },
      setCell(1, () => `resource_group = "default"\nscenario_id = "movie-rec-practice"\ngit_repo_url = "https://github.com/${GH}/aicore-pipelines"\napplication_name = "movie-rec-app"\napp_path = "movie-rec/template/workflows"\nobject_store_secret = "movie-os"\n`),
      ...runCell(1, '<b>AI-core-sdk-notebook.ipynb</b>: first the variables (resource group, scenario, your repository, application movie-rec-app).'),
      setCell(2, t => /pip install/.test(t) ? t : '!pip install ai-core-sdk\n' + t), ...runCell(2, 'The client from ai-core_creds.json.'),
      ...runCell(3, 'The object store secret from S3_creds.json.', 'Created (a 409 from earlier exercises would be fine too).')],
    5: [{ js: async () => { const sp = PR.SH.sp0(); if (sp) { Object.keys(sp.fs).filter(f => f.startsWith(MR + '/workflows/')).forEach(f => BAS.fs.write(sp, PRJ + '/movie-rec/template/workflows/' + f.slice(MR.length + 11), sp.fs[f])); save(); render(); } await new Promise(r => setTimeout(r, 500)); } },
      { term: `cd ${PRJ}`, n: 'The folder <b>movie-rec/template/workflows</b> is copied into your repository <b>aicore-pipelines</b> (drag and drop in the Explorer)...' }, { term: 'git add .' }, { term: 'git commit -m "movie-rec templates"' }, { term: 'git push', n: '...then commit and push.' },
      ...runCell(4, `<b>applications.create</b>: movie-rec-app on the folder movie-rec/template/workflows of your repository.`), { pause: 4500 },
      ...runCell(5, 'The status...', '<b>Synced</b>: movie-rec-training and the serving template.')],
    6: [...runCell(6, 'Training: a configuration and an execution.'), { until: () => (S.ai.executions || []).some(e => { const c = (S.ai.configs || []).find(x => x.id === e.config); return c && c.executable === 'movie-rec-training' && /COMPLETED|DEAD/.test(e.status); }) },
      ...runCell(7, 'Its status...', '<b>COMPLETED</b>.')],
    7: [...runCell(8, 'Serving: a configuration with the movie model and a deployment.'), { pause: 7000 },
      ...runCell(9, 'Its status...', '<b>RUNNING</b>.'), ...runCell(10, 'The last cell: POST /v1/predict with user_id 42 and top_n 5.', 'Five recommended movies.')] };
})();
