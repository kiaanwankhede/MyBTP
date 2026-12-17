/* Practice items, phase 2 (part 2): prompting LLMs in the generative AI hub, the classic SAP AI Core ML Ops tutorials
   (Hello World, the house price predictor with live data, serving and predictions, metrics) and the Azure object store.
   Each item follows the SAP tutorial of the same slug on developers.sap.com; the steps are short summaries in MyBTP's
   words, checked against ML Operations, SAP AI Core Administration, the Prompt Editor, Chat and the AI Core API console. */
'use strict';
(function () {
  if (!window.PR) return;
  const A = () => (typeof S !== 'undefined' && S.ai) || {};
  const LPH = p => `#/launchpad/${p}`;
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const cfgOf = id => (A().configs || []).find(c => c.id === id) || {};
  const addedCfg = (x, f) => x.added('cfg').filter(c => { try { return f(c); } catch (e) { return false; } });
  const addedExe = (x, f, st) => x.added('exe').filter(e => (!st || e.status === st) && f(cfgOf(e.config), e));
  // executions of the house price tutorials count from the start of the earliest of them (the metrics tutorial reuses the trainings of the data tutorial)
  const HP = ['ai-core-data', 'ai-core-metrics', 'ai-core-deploy'];
  const hpFrom = () => Math.min(...HP.map(k => Date.parse(((PR.P.items || {})[k] || {}).started || '') || Infinity));
  const myExe = (x, f, st) => { const t0 = hpFrom(); const add = x.added('exe'); return (A().executions || []).filter(e => (add.includes(e) || Date.parse(e.created) >= t0) && (!st || e.status === st) && f(cfgOf(e.config), e)); };
  const addedDep = (x, f, st) => x.added('dep').filter(d => (!st || d.status === st) && f(cfgOf(d.config), d));
  const api = (x, m, re, st) => x.did('aicore-api', e => e.m === m && re.test(e.p) && (st == null || (typeof st === 'function' ? st(e.st) : e.st === st)));
  const ok2 = c => c >= 200 && c < 300;
  const ws = () => !!(A().conn && A().rg);
  const L = PR.L; const m = PR.m;
  const gitOk = x => x.added('git').some(r => r.status === 'COMPLETED') || (A().gitRepos || []).some(r => r.status === 'COMPLETED' && String(r.url || '').endsWith('/' + L.gitRepo)) && x.visited(/^#\/launchpad\/git/);
  const appOk = (x, more) => x.added('app').some(ap => ap.sync && ap.sync.status === 'Synced' && (!more || more(ap))) || (A().apps || []).some(ap => ap.name === L.gitApp && ap.sync && ap.sync.status === 'Synced' && (!more || more(ap)) && x.visited(/^#\/launchpad\/apps/));
  const S_WS = { t: 'Open your SAP AI Core connection', d: `In AI Launchpad open <b>Workspaces</b>, select the connection ${m(L.conn)} (or ${m(L.connSeed)}) and the resource group ${m(L.rg)}. ML Operations and SAP AI Core Administration appear in the side navigation.`, go: LPH('workspaces'), ok: ws };
  const visitedEx = (x, f) => (A().executions || []).some(e => f(cfgOf(e.config), e) && x.visited(new RegExp(`^#/launchpad/executions/${e.id}`)));

  /* ===================== Prompt LLMs in the generative AI hub ===================== */
  const fm = c => c.scenario === 'foundation-models';
  // SAP's prompting exercises, with the learner's own text: [title, what the prompt does, check on the prompt text]
  const PE_TASKS = [
    ['Summarize a text', 'asks for a summary in at most 30 words of a long text you paste below the instruction (for example a page of an annual report)', /summar/i],
    ['Answer a question from a context', 'gives a context paragraph and a question, and asks to answer briefly or say "Unsure about answer"', /context/i],
    ['Classify the sentiment of a review', 'asks for the sentiment of a short product review as one word, positive or negative', /sentiment/i],
    ['Expand notes into a blog post', 'gives two or three sentences and asks to expand them into a blog post of about 500 words', /expand|blog/i],
    ['Change the tone', 'rewrites an informal sentence in a corporate, professional tone', /tone|corporate|professional|formal/i],
    ['Proofread a paragraph', 'asks to proofread and correct a paragraph that you wrote with a few spelling and grammar mistakes', /proofread|correct|spell|grammar/i],
    ['Do several tasks at once with a JSON answer', 'reads one review and returns JSON with the keys Sentiment, Anger (true or false), Item and Brand, using "unknown" when a value is missing', /json/i],
    ['Few-shot prompting', 'shows two or three examples of input and expected output first, and then gives a new input in the same form', /example|input:|output:|→|->/i],
    ['Zero-shot prompting', 'asks for a classification without any example, for example the category of a support e-mail from a fixed list', /classif|categor/i],
  ];
  PR.tut('ai-core-generative-ai', {
    about: 'Set up SAP AI Core and AI Launchpad, make a model available with a foundation-models configuration and deployment, then prompt it in the Prompt Editor and in Chat (with an image).',
    learn: ['How the foundation-models scenario turns a configuration into a model deployment', 'Model version "latest" and deprecation dates', 'What frequency penalty, presence penalty, max tokens and temperature do', 'Prompting patterns: summary, question answering, classification, expansion, tone, proofreading, several tasks with JSON, few-shot and zero-shot', 'How an administrator deletes the prompt data of a user', 'How to ask about an image in Chat'],
    steps: [
      { t: 'Provision SAP AI Core and AI Launchpad', d: 'In the cockpit run the boosters for SAP AI Core and SAP AI Launchpad (Boosters), or check that the AI-Dev subaccount already has the <b>aicore</b> instance with a service key and the AI Launchpad subscription.', go: '#/cockpit/ga/boosters',
        ok: x => x.did('booster', e => /aicore|ai/.test(e.id)) || x.visited(/^#\/cockpit\/sa\/[^/]+\/instances/) },
      S_WS,
      { t: 'Check the foundation-models scenario', d: 'ML Operations › <b>Scenarios</b>: the scenario <b>foundation-models</b> is there (it comes with the extended plan). In the API console the same list is GET /v2/lm/scenarios.', go: LPH('scenarios'),
        ok: x => x.visited(/^#\/launchpad\/scenarios/) || api(x, 'GET', /scenarios$/, 200) },
      { t: 'Create a configuration for a model', d: `In resource group ${m(L.rg)} open ML Operations › <b>Configurations › Create</b>. <b>1. Enter Name and Executable</b>: Configuration Name ${code('gpt-4o-practice')}, Scenario ${code('foundation-models')}, its version, Executable ${code('azure-openai')}. <b>2. Input Parameters</b>: ${code('modelName')} ${code('gpt-4o')}, ${code('modelVersion')} ${code('latest')}. <b>3. Input Artifacts</b>: none. <b>4. Review</b> and <b>Create</b>.`,
        note: 'With modelVersion latest the deployment moves to new model versions by itself (auto upgrade); a fixed version stops working on its deprecation date.', go: LPH('configs'),
        ok: x => addedCfg(x, c => fm(c) && !!(c.params || {}).modelName).length > 0 },
      { t: 'Deploy it and wait for RUNNING', d: 'In the configuration choose <b>Create Deployment</b>, duration Standard, Review, Create. The status goes from Unknown to Pending to <b>Running</b>.', go: LPH('deployments'),
        ok: x => addedDep(x, fm, 'RUNNING').length > 0 },
      { t: 'Prompt the model in the Prompt Editor', d: 'Generative AI Hub › <b>Prompt Editor</b>: give the prompt a name (and a collection if you like), open <b>Model and parameters</b>, pick the model, set temperature or max tokens, write a prompt and choose <b>Run</b>.', go: LPH('prompt-editor'),
        ok: x => x.did('pe-run', () => true) },
      { t: 'Save it and find it again', d: 'Save the prompt (<b>Save Template</b>), then open <b>Prompt Management</b> and find it by name or collection. <b>Create New</b> starts an empty prompt; <b>Select</b> opens a saved one.', go: LPH('prompts'),
        ok: x => (x.added('tpl').length > 0 || x.added('prm').length > 0) && x.visited(/^#\/launchpad\/prompts/) },
      { t: 'Delete the prompts of a user who left', d: `Generative AI Hub › <b>Administration</b>, tab <b>User Data</b>: type the e-mail ${code('ravi.kumar@example.com')} (a colleague who left the practice team) and press Enter. The user's data is found, so <b>Delete</b> becomes active; choose it and confirm. All prompts that user saved are gone.`,
        note: 'Do not use your own e-mail here: that deletes the prompts you saved in this tutorial.', go: LPH('admin'), ok: x => x.did('user-data-del', e => e.email !== String((S.me || {}).email || '').toLowerCase()) },
      ...PE_TASKS.map(([t, d, re]) => ({ t, d: `In the <b>Prompt Editor</b> write a prompt of your own that ${d}, then choose <b>Run</b>.`, go: LPH('prompt-editor'), ok: x => x.did('pe-run', e => re.test(e.text || '')) })),
      { t: 'Ask about an image in Chat', d: 'Generative AI Hub › <b>Chat</b>: pick a model that accepts images (for example GPT-4o), use <b>Add Images or PDFs</b> to upload a photo (the tutorial uses a supermarket shelf of cereal boxes) and ask what products you see.', go: LPH('chat'),
        ok: x => x.did('chat-msg', e => e.images > 0) },
      { t: 'Ask follow-up questions about the same image', d: 'Without uploading again, ask "Group the cereals by their primary ingredients", then about the shelf placement strategy and the box design. The chat keeps the image in its context.', go: LPH('chat'),
        ok: x => x.did('chat-msg', e => e.images > 0) && x.did('chat-msg', e => !e.images && e.turn >= 2) },
    ],
  });

  /* ===================== Quick Start for Your First AI Project (Hello World) ===================== */
  const hello = c => c.executable === 'first-pipeline';
  PR.tut('ai-core-helloworld', {
    about: `MyBTP has a practice GitHub: any repository URL works, and its folders ${code('LearningScenarios')} and ${code('hello-pipelines')} already hold the tutorial's workflow (executable ${code('first-pipeline')}, scenario ${code('learning')}). A token shorter than 8 characters fails onboarding, like a wrong token would.`,
    learn: ['How Git repositories, applications and Argo CD sync bring workflows into SAP AI Core', 'Executable and scenario IDs in the workflow YAML', 'How to run a workflow as an execution and read its logs'],
    steps: [
      { t: 'Create a GitHub repository and a personal access token', d: `On GitHub create the repository ${code('aicore-pipelines')} (private) and a personal access token with full control of private repositories. In MyBTP you only need the URL and some token text.`, manual: true },
      S_WS,
      { t: 'Onboard the repository', d: `SAP AI Core Administration › <b>Git Repositories › Add</b>: URL ${m('https://github.com/<your GitHub user>/' + L.gitRepo)}, your GitHub user name and the token. Wait for the status <b>Completed</b>.`, note: `If ${L.gitRepo} is onboarded from an earlier exercise, keep it: open Git Repositories and check it is Completed.`, go: LPH('git'),
        ok: gitOk },
      { t: 'Place the workflow in the repository', d: `In GitHub add ${code('LearningScenarios/hello_pipeline.yaml')} with the workflow from the tutorial: ${code('metadata.name: first-pipeline')} is the executable ID, the labels set scenario ${code('learning')}, and the container prints "hello world".`, note: 'The practice repository already contains this file.', manual: true },
      { t: 'Create an application to sync the workflows', d: `SAP AI Core Administration › <b>Applications › Create</b>: application name ${code(L.gitApp)} (the tutorial uses learning-scenarios-app, which MyBTP already has), the URL of ${code(L.gitRepo)}, path ${code('LearningScenarios')} and revision HEAD.`, note: `If ${L.gitApp} exists from an earlier exercise, open it and choose Sync instead.`, go: LPH('apps'),
        ok: x => appOk(x) },
      { t: 'Check the sync for errors', d: 'Open the application: <b>Sync Status</b> Synced and <b>Health</b> Healthy, and the synced resources list first-pipeline. A wrong path or a missing repository shows an error here.', go: LPH('apps'),
        ok: x => x.added('app').some(ap => ap.sync && ap.sync.status === 'Synced' && x.visited(new RegExp('^#/launchpad/apps/' + encodeURIComponent(ap.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))) || appOk(x, ap => x.visited(new RegExp('^#/launchpad/apps/' + encodeURIComponent(ap.name)))) },
      { t: 'Check your scenario', d: 'ML Operations › <b>Scenarios</b>: the scenario <b>Tutorial</b> (ID learning) with the executable <b>first-pipeline</b>.', go: LPH('scenarios'), ok: x => x.visited(/^#\/launchpad\/scenarios\/learning/) },
      { t: 'Create a configuration for the workflow', d: 'In the scenario (or ML Operations › Configurations) choose <b>Create</b>: a name, scenario learning, version 1.0, executable first-pipeline. No parameters or artifacts are needed.', go: LPH('configs'),
        ok: x => addedCfg(x, hello).length > 0 },
      { t: 'Run it as an execution', d: 'In the configuration choose <b>Create Execution</b>. The status goes Unknown, Pending, Running, <b>Completed</b>.', go: LPH('executions'), ok: x => addedExe(x, hello, 'COMPLETED').length > 0 },
      { t: 'Read the logs', d: 'Open the execution and its <b>Logs</b> tab: "hello world".', go: LPH('executions'), ok: x => addedExe(x, hello, 'COMPLETED').some(e => x.visited(new RegExp(`^#/launchpad/executions/${e.id}`))) },
    ],
  });

  /* ===================== House price predictor with live data ===================== */
  const dataP = c => c.executable === 'data-pipeline';
  PR.tut('ai-core-data', {
    about: `The practice repository already holds the workflow ${code('data-pipeline')} (scenario ${code('learning-datalines')}, placeholders housedataset, DT_MAX_DEPTH and housepricemodel) and the data files. In MyBTP the "S3 bucket" is any path you type; the object store secret must exist in your resource group.`,
    learn: ['Input and output artifact placeholders and hyperparameters in a workflow', 'Object store secrets and artifact URLs (ai://secret/path)', 'How the same workflow trains different models from different data'],
    steps: [
      { t: 'Read the training code and the workflow placeholders', d: `In the tutorial: main.py reads /app/data/train.csv and DT_MAX_DEPTH, and saves model.pkl to /app/model. The workflow declares the input artifact ${code('housedataset')}, the parameter ${code('DT_MAX_DEPTH')}, the output ${code('housepricemodel')} and the resource plan starter.`, manual: true },
      S_WS,
      { t: 'Observe the scenario and its placeholders', d: 'ML Operations › Scenarios › <b>House Price (Tutorial)</b> › executable <b>training</b> (data-pipeline): its Parameters and Input/Output Artifacts tabs show the placeholders.', go: LPH('scenarios/learning-datalines'),
        ok: x => x.visited(/^#\/launchpad\/scenarios\/learning-datalines/) },
      { t: 'Store an object store secret', d: `SAP AI Core Administration › <b>Object Store Secrets › Add</b> in resource group default: name ${code('default')} (the workflow writes the model through it), type S3, your bucket, endpoint, region, path prefix and the keys.`, note: 'If the secret default already exists in the resource group, open it and check the path prefix.', go: LPH('os'),
        ok: x => x.added('os').some(s => s.rg === 'default') || (A().osSecrets || []).some(s => s.rg === 'default' && s.name === 'default') && x.visited(/^#\/launchpad\/os/) },
      { t: 'Register the dataset as an artifact', d: `ML Operations › <b>Datasets › Register</b>: scenario learning-datalines, a name ("House Price Dataset"), URL ${code('ai://default/data/jan')} (the secret name and the folder, not the file).`, go: LPH('datasets'),
        ok: x => x.added('art').some(a => a.kind === 'dataset' && a.scenario === 'learning-datalines') },
      { t: 'Configuration with the dataset and DT_MAX_DEPTH', d: `ML Operations › Configurations › <b>Create</b>: scenario learning-datalines, executable data-pipeline, ${code('DT_MAX_DEPTH')} = ${code('3')}, and your dataset for housedataset.`, go: LPH('configs'),
        ok: x => addedCfg(x, c => dataP(c) && !!(c.artifacts || {}).housedataset).length > 0 },
      { t: 'Run the execution and find the model', d: 'Create Execution and wait for <b>Completed</b>. The output artifact <b>housepricemodel</b> appears under ML Operations › Models.', go: LPH('executions'),
        ok: x => addedExe(x, dataP, 'COMPLETED').length > 0 && x.visited(/^#\/launchpad\/aimodels/) },
      { t: 'Train again with new data', d: `Register a second dataset (for example ${code('ai://default/data/feb')}), create another configuration with it and run another execution. You now have two models.`, go: LPH('configs'),
        ok: x => addedExe(x, dataP, 'COMPLETED').map(e => cfgOf(e.config).artifacts.housedataset).filter((v, i, l) => l.indexOf(v) === i).length >= 2 },
      { t: 'Schedule an execution (optional)', d: 'In a configuration choose <b>Create Schedule</b>: a cron expression and an end date. The schedule starts executions by itself.', go: LPH('schedules'), ok: x => x.added('sched').length > 0, manual: true },
    ],
  });

  /* ===================== Make predictions for house prices ===================== */
  const servP = c => c.executable === 'server-pipeline';
  PR.tut('ai-core-deploy', {
    about: `The serving executable ${code('server-pipeline')} and its Docker image are already in the practice repository; the registry secret ${code('docker-registry-secret')} exists. Train a model first (tutorial "Ingest Live Data…") or use one of the seeded house price models.`,
    learn: ['What a serving executable (KServe) contains: resource plan, replicas, image, STORAGE_URI', 'How a deployment URL serves predictions', 'How to switch the model of a running deployment without changing its URL'],
    steps: [
      { t: 'Read the serving code', d: `In the tutorial: a Flask app loads /mnt/models/model.pkl and answers ${code('POST /v2/predict')} with the predicted price (and ${code('GET /v2/greet')}).`, manual: true },
      S_WS,
      { t: 'Find the serving executable', d: 'ML Operations › Scenarios › House Price (Tutorial): the executable <b>server</b> (server-pipeline) with the parameter greetmessage and the input artifact housepricemodel.', go: LPH('scenarios/learning-datalines'),
        ok: x => x.visited(/^#\/launchpad\/scenarios\/learning-datalines/) },
      { t: 'Configuration with a model', d: `Configurations › <b>Create</b>: name ${code('House Price Predictor Jan')}, scenario learning-datalines, executable server-pipeline, greetmessage ${code('Hi AI Core Server')}, and a model artifact for housepricemodel.`, go: LPH('configs'),
        ok: x => addedCfg(x, c => servP(c) && !!(c.artifacts || {}).housepricemodel).length > 0 },
      { t: 'Start the deployment', d: 'In the configuration choose <b>Create Deployment</b> (Standard), Review, Create. Wait for <b>Running</b>; the Logs tab shows the serving engine starting.', go: LPH('deployments'),
        ok: x => addedDep(x, servP, 'RUNNING').length > 0 },
      { t: 'Make a prediction', d: `Copy the deployment URL. In the AI Core API console choose the preset <b>House price prediction</b>, put your deployment ID into the path ${code('/v2/inference/deployments/<id>/v2/predict')} and Send the house features (MedInc 8.3252, HouseAge 41, …). The answer is the price in units of 100,000 USD.`, go: '#/aicore',
        ok: x => api(x, 'POST', /\/v\d+\/predict$/, 200) },
      { t: 'Switch the deployed model', d: 'Create a second configuration (House Price Predictor Feb) with another model, then in Deployments select your deployment and choose <b>Update</b> with it. The URL stays the same; predictions change.', go: LPH('deployments'),
        ok: x => x.added('dep').some(d => d._upd && servP(cfgOf(d.config))) },
      { t: 'Stop the deployment', d: 'A running deployment costs money. In the deployment details choose <b>Stop</b>.', go: LPH('deployments'), ok: x => x.added('dep').some(d => servP(cfgOf(d.config)) && /STOPP/.test(d.status)) },
    ],
  });

  /* ===================== Generate metrics and compare models ===================== */
  PR.tut('ai-core-metrics', {
    about: `In MyBTP the training code of ${code('data-pipeline')} already logs the metrics of the tutorial: N_observations, (Val) Fold R2 per step, Test data R2 attached to the model, custom feature importance and tags.`,
    learn: ['Metric logging with the SAP AI Core tracking SDK (metrics, custom info, tags)', 'Metrics attached to a model artifact', 'How to compare executions'],
    steps: [
      { t: 'Read the metric logging code', d: `In the tutorial: ${code('aic_connection.log_metrics')} with steps and labels, ${code('set_custom_info')} for feature importance and ${code('set_tags')} after training.`, manual: true },
      S_WS,
      { t: 'Run two trainings with different settings', d: `Create two configurations of data-pipeline with different ${code('DT_MAX_DEPTH')} (for example 3 and 6) or datasets, and run both executions to Completed.`, go: LPH('configs'),
        ok: x => myExe(x, dataP, 'COMPLETED').length >= 2 },
      { t: 'Retrieve the metrics', d: 'Open one execution: the <b>Metrics</b> show N_observations, the fold R2 values and Test data R2; custom info and tags are listed too. The model artifact shows the metrics attached to it.', go: LPH('executions'),
        ok: x => myExe(x, dataP, 'COMPLETED').some(e => x.visited(new RegExp(`^#/launchpad/executions/${e.id}`))) },
      { t: 'Compare the executions', d: 'In ML Operations › Executions select both and choose <b>View Metrics</b>: a table and a chart side by side.', go: LPH('executions'), ok: x => x.visited(/^#\/launchpad\/(executions|aimodels)\/metrics/) },
    ],
  });

  /* ===================== Azure data bucket ===================== */
  PR.tut('ai-core-azure', {
    about: 'Use Azure Blob Storage instead of AWS S3 for datasets and models: one object store secret of type Azure.',
    steps: [
      { t: 'Set up Azure Blob Storage', d: 'In the Azure portal create a storage account and a container, and a service principal (client ID and secret) or a SAS token with access to it.', manual: true },
      S_WS,
      { t: 'Create the object store secret for Azure', d: 'SAP AI Core Administration › <b>Object Store Secrets › Add</b>: type <b>Azure Blob Storage</b>, the container URI, path prefix, client ID, client secret, storage account and tenant ID.', go: LPH('os'),
        ok: x => x.added('os').some(s => /azure/i.test(s.type || '')) },
    ],
  });
})();
