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
      { term: 'git add .', cwd: PRJ }, { term: 'git commit -m "New greeting"' }, { term: 'git push', n: 'Commit and push.' },
      { go: () => LPH('apps/' + encodeURIComponent(L.gitApp)) }, { click: '.aa-sync', n: '<b>Sync</b> now instead of waiting up to three minutes.', after: 700 }, closeInfo,
      { until: () => { const t = (S.ai.gitTpls || {})['first-pipeline']; return appSynced(L.gitApp)() && !!t && /2\.0/.test(JSON.stringify(t)); } }],
    10: [{ go: LPH('configs') }, { click: { text: 'hello-pipeline-conf', sel: '.ml-tab tbody tr' }, n: '<b>hello-pipeline-conf</b> now shows version 2.0, taken from the executable.', after: 800 },
      { click: '.ml-cexe', n: '<b>Create Execution</b> again.', after: 1000 }, ...openExec.slice(0, 3), tabTo('logs'), { at: '.ml-tabs', n: 'The logs show your new greeting.' }] };
})();
