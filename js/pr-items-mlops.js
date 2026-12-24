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
  const DL = (dir, f) => `<a href="practice/${dir}/${f}" download="${f}">${f}</a>`;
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
      { t: 'Create a configuration for a model', d: `In resource group ${m(L.rg)} open ML Operations › <b>Configurations › Create</b>. <b>1. Enter Name and Executable</b>: Configuration Name ${code('gpt-5.4-practice')}, Scenario ${code('foundation-models')}, its version, Executable ${code('azure-openai')}. <b>2. Input Parameters</b>: ${code('modelName')} ${code('gpt-5.4')}, ${code('modelVersion')} ${code('latest')}. <b>3. Input Artifacts</b>: none. <b>4. Review</b> and <b>Create</b>.`,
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
      { t: 'Ask about an image in Chat', d: 'Generative AI Hub › <b>Chat</b>: pick a model that accepts images (for example GPT-5.4), use <b>Add Images or PDFs</b> to upload a photo and ask what products you see. The tutorial uses a supermarket shelf of cereal boxes; MyBTP has a drawn one: <a href="#" onclick="PR_SHELF();return false">cereal-shelf.png</a>. The practice model recognises this picture and SAP\'s sample images; of any other photo it can only tell type and size.', go: LPH('chat'),
        ok: x => x.did('chat-msg', e => e.images > 0) },
      { t: 'Ask follow-up questions about the same image', d: 'Without uploading again, ask "Group the cereals by their primary ingredients", then about the shelf placement strategy and the box design. The chat keeps the image in its context as long as <b>Context History</b> (settings next to the model name) reaches back to it: 5 messages are enough for two follow-up questions, so raise it to 10 first.', go: LPH('chat'),
        ok: x => x.did('chat-msg', e => e.images > 0) && x.did('chat-msg', e => !e.images && e.turn >= 2) },
    ],
  });

  /* ===================== Quick Start for Your First AI Project (Hello World) ===================== */
  const hello = c => c.executable === 'first-pipeline';
  // Hello World: the workflow file lives in your own repository, pushed from Business Application Studio, and an application syncs it
  const HW = { file: 'LearningScenarios/hello_pipeline.yaml', id: 'first-pipeline', cfg: 'hello-pipeline-conf', msg: 'Hello from SAP AI Core' };
  const ghKeyOf = u => (window.BAS && BAS.ghKey ? BAS.ghKey(u) : '');
  const hwRepo = () => Object.keys(S.gh || {}).find(k => Object.keys(S.gh[k].files || {}).includes(HW.file));
  const hwApps = () => (A().apps || []).filter(ap => hwRepo() && ghKeyOf(ap.repo) === hwRepo() && /^learningscenarios$/i.test(String(ap.path || '').replace(/^\/+|\/+$/g, '')));
  const hwSynced = () => hwApps().some(ap => ap.sync && ap.sync.status === 'Synced' && (ap.sync.resources || []).some(r => r.id === HW.id && r.kind === 'WorkflowTemplate' && r.status === 'Synced'));
  const hwTpl = () => (A().gitTpls || {})[HW.id];
  const hwCfgs = () => (A().configs || []).filter(c => c.name === HW.cfg && hello(c));
  const logsOf = e => (e.logs || []).map(l => l.msg).join('\n');
  PR.tut('ai-core-helloworld', {
    about: 'Put your first workflow into your own GitHub repository, let SAP AI Core sync it through an application, and run it: the execution prints a greeting. Then change the workflow in Git and see the new version and message.',
    learn: ['How Git repositories, applications and Argo CD sync bring workflows into SAP AI Core', 'Executable and scenario IDs in the workflow YAML', 'How to run a workflow as an execution and read its logs', 'How a change in Git reaches the next execution'],
    intro: `MyBTP plays GitHub for you: a ${code('git push')} from Business Application Studio stores the files (nothing leaves your browser), and SAP AI Core reads them from there. The executable ID ${code(HW.id)} must be unique across all repositories of your SAP AI Core instance; in MyBTP the practice repository has one too, which yours replaces.`,
    use: [['Repository', `${m('https://github.com/<your GitHub user>/' + L.gitRepo)} (private)`], ['Workflow file', m(HW.file)], ['Executable / scenario', `${m(HW.id)} / ${m('learning')} (Tutorial)`], ['Application', `${m(L.gitApp)}, path ${m('LearningScenarios')}, revision ${m('HEAD')}`], ['Configuration', m(HW.cfg)], ['Resource group', m(L.rg)]],
    steps: [
      { t: 'Create the repository and a personal access token', d: `On GitHub create the private repository ${code(L.gitRepo)}, then under <b>Settings › Developer Settings › Personal access tokens</b> generate a token (note ${code('my_access_token')}, scope <b>Full control of private repositories</b>) and keep it. In MyBTP the repository is created by your first push in the next step, and any token text of 8 or more characters works.`, manual: true },
      { t: 'Place the workflow in the repository', d: `In Business Application Studio open a terminal in ${code('~/projects')}: ${code('mkdir -p ' + L.gitRepo + '/LearningScenarios && cd ' + L.gitRepo)}. Create ${code(HW.file)}: an Argo ${code('WorkflowTemplate')} with ${code('metadata.name: ' + HW.id)} (the executable ID), the annotations ${code('scenarios.ai.sap.com/name: "Tutorial"')}, ${code('scenarios.ai.sap.com/description')}, ${code('executables.ai.sap.com/name: "Hello Pipeline"')} and ${code('executables.ai.sap.com/description')}, the labels ${code('scenarios.ai.sap.com/id: "learning"')} and ${code('ai.sap.com/version: "1.0"')}, and a ${code('spec')} whose entrypoint step runs a container from ${code('docker.io/python:latest')} with ${code("python3 -c")} and ${code(`print("${HW.msg}")`)}. Then ${code('git init')}, ${code('git add .')}, ${code('git commit -m "Add hello pipeline"')}, ${code('git remote add origin https://github.com/<your GitHub user>/' + L.gitRepo + '.git')}, ${code('git push -u origin main')}.`,
        note: 'Do not reuse the file name hello_pipeline.yaml as an ID anywhere in SAP AI Core. In the real product the file usually comes from GitHub\'s own editor (Add file › Create new file); the push does the same.', go: '#/bas', ok: x => x.did('git-push', e => (e.files || []).includes(HW.file)) || !!hwRepo() && x.visited(/^#\/bas/) },
      S_WS,
      { t: 'Onboard the repository', d: `SAP AI Core Administration › <b>Git Repositories › Add</b>: URL ${m('https://github.com/<your GitHub user>/' + L.gitRepo)} (the URL of your push), your GitHub user name and the token as password. Wait for the status <b>Completed</b>.`, note: `If this URL is onboarded from an earlier exercise, keep it: open Git Repositories and check it is Completed.`, go: LPH('git'),
        ok: () => !!hwRepo() && (A().gitRepos || []).some(r => r.status === 'COMPLETED' && ghKeyOf(r.url) === hwRepo()) },
      { t: 'Create an application to sync the workflows', d: `SAP AI Core Administration › <b>Applications › Create</b>: Application Name ${code(L.gitApp)} (SAP's example is learning-scenarios-app, which MyBTP's practice repository already uses), Repository URL of your repository, Path ${code('LearningScenarios')}, Revision ${code('HEAD')} (always the newest commit).`, note: `If ${L.gitApp} exists with this URL from an earlier exercise, open it and choose Sync instead.`, go: LPH('apps'),
        ok: () => hwApps().length > 0 },
      { t: 'Check the sync for errors', d: `Open the application and choose <b>Refresh</b>: <b>Sync Status</b> Synced, <b>Health</b> Healthy, and <b>Reconciled At</b> shows how long ago it synced (every three minutes, or now with Sync). The table lists the resource ${code(HW.id)} of kind <b>WorkflowTemplate</b>; its ID is the ${code('metadata.name')} of your file. A YAML mistake shows up here as a failed resource.`, go: LPH('apps'),
        ok: x => hwSynced() && hwApps().some(ap => x.visited(new RegExp('^#/launchpad/apps/' + encodeURIComponent(ap.name)))) },
      { t: 'Check your scenario', d: `ML Operations › <b>Scenarios</b>: the scenario <b>Tutorial</b> (ID ${code('learning')}) was created from your annotations. Open it and look at the executable <b>Hello Pipeline</b> (${code(HW.id)}, version 1.0): compare the values with your YAML file.`, go: LPH('scenarios'), ok: x => hwSynced() && x.visited(/^#\/launchpad\/scenarios\/learning(\/|$|\?)/) },
      { t: 'Create a configuration', d: `ML Operations › <b>Configurations › Create</b>: Configuration Name ${code(HW.cfg)}, Scenario ${code('learning')}, Version ${code('1.0')}, Executable ${code(HW.id)}. <b>Next</b> through the steps (no parameters or artifacts) and <b>Create</b>. You create it once and reuse it.`, go: LPH('configs'),
        ok: x => addedCfg(x, c => hello(c) && c.name === HW.cfg).length > 0 || hwCfgs().length > 0 && x.visited(/^#\/launchpad\/configs/) },
      { t: 'Run it as an execution and read the logs', d: `In ${m(HW.cfg)} choose <b>Create Execution</b>. The status goes Unknown, Pending, Running, <b>Completed</b> (choose Refresh; SAP suggests every 30 seconds). The <b>Logs</b> tab shows ${code(HW.msg)}.`, go: LPH('executions'),
        ok: x => addedExe(x, (c, e) => hello(c) && c.name === HW.cfg && logsOf(e).includes(HW.msg), 'COMPLETED').some(e => x.visited(new RegExp(`^#/launchpad/executions/${e.id}`))) },
      { t: 'Update your workflow', d: `In ${code(HW.file)} change the text of the ${code('print')} to a greeting of your own and raise ${code('ai.sap.com/version')} to ${code('"2.0"')}. Commit and ${code('git push')}, then choose <b>Sync</b> in ${m(L.gitApp)} (or wait up to three minutes).`, go: '#/bas',
        ok: () => { const t = hwTpl(); return hwSynced() && !!t && t.ver === '2.0' && (t.prints || []).some(p => p && p !== HW.msg); } },
      { t: 'Create a new execution', d: `Open ${m(HW.cfg)}: its version now shows ${code('2.0')}, taken from the executable. Choose <b>Create Execution</b> again; the logs show your new greeting.`, go: LPH('configs'),
        ok: x => { const t = hwTpl(); const nw = ((t && t.prints) || []).find(p => p && p !== HW.msg); return !!nw && addedExe(x, (c, e) => hello(c) && logsOf(e).includes(nw), 'COMPLETED').length > 0; } },
    ],
  });

  /* ===================== House price predictor with live data ===================== */
  const dataP = c => c.executable === 'data-pipeline';
  // SAP's names: bucket folder example-dataset/house-price-toy, secret mys3 for the data, secret default (path .../model) for the models
  const HD = { b: L.bucket || 'genai-practice-bucket', pre: 'example-dataset/house-price-toy', os: 'mys3', a1: 'House Price Dataset 101', a2: 'House Price Dataset 201', c1: 'House Price January 1', c2: 'House Price February 1' };
  const hdKey = mon => `${HD.pre}/data/${mon}/train.csv`;
  const hdHas = mon => !!(window.AIC && AIC.os && AIC.os.get(HD.b, hdKey(mon)));
  const hdArt = (x, mon) => x.added('art').filter(r => r.kind === 'dataset' && r.scenario === 'learning-datalines' && r.url === `ai://${HD.os}/data/${mon}`);
  const artOf = id => (A().artifacts || []).find(r => r.id === id) || {};
  const hdCfg = (x, mon, depth) => addedCfg(x, c => dataP(c) && artOf((c.artifacts || {}).housedataset).url === `ai://${HD.os}/data/${mon}` && String((c.params || {}).DT_MAX_DEPTH).trim() === depth);
  const hdSecret = n => (A().osSecrets || []).find(z => z.name === n && (z.rg || 'default') === L.rg);
  PR.tut('ai-core-data', {
    about: `The practice repository already holds the workflow ${code('data-pipeline')} (scenario ${code('learning-datalines')}, House Price (Tutorial)) with the placeholders of SAP's tutorial. You upload the training data to the practice S3 bucket ${code(HD.b)} from the Business Application Studio terminal, point two object store secrets at it, and train two models from two months of data.`,
    learn: ['Input and output artifact placeholders and hyperparameters in a workflow', 'Uploading data to S3 with the AWS CLI', 'Object store secrets, path prefixes and artifact URLs (ai://secret/path)', 'Why a secret named default is needed for output models', 'How the same workflow trains different models from different data'],
    use: [['Training data', `${DL('ai-core-code', 'train.csv')} (MyBTP's practice copy of the California housing rows)`],
      ['S3 bucket', `${code(HD.b)}, access key ${code(L.awsKey || 'AKIAMYBTPPRACTICE01')}, secret key ${code(L.awsSecret || 'practice-secret-key')}, region ${code('eu-central-1')}`],
      ['Data folders', `${code(HD.pre + '/data/jan/train.csv')} and ${code(HD.pre + '/data/feb/train.csv')}`],
      ['Object store secrets', `${m(HD.os)} (path prefix ${code(HD.pre)}) and ${m('default')} (path prefix ${code(HD.pre + '/model')}), both in resource group ${m(L.rg)}`],
      ['Datasets', `${m(HD.a1)} (${code('ai://' + HD.os + '/data/jan')}) and ${m(HD.a2)} (${code('ai://' + HD.os + '/data/feb')})`],
      ['Configurations', `${m(HD.c1)} (DT_MAX_DEPTH ${code('3')}, Jan) and ${m(HD.c2)} (DT_MAX_DEPTH ${code('5')}, Feb)`]],
    steps: [
      { t: 'Understand the code and the workflow placeholders', d: `In SAP's tutorial main.py reads ${code('/app/data/train.csv')} and the environment variable ${code('DT_MAX_DEPTH')}, and saves ${code('model.pkl')} to ${code('/app/model')}. The workflow maps an input artifact ${code('housedataset')} to /app/data, a workflow parameter DT_MAX_DEPTH to the environment variable, the output ${code('housepricemodel')} (from /app/model) and the resource plan ${code('starter')}.`, manual: true },
      S_WS,
      { t: 'Observe the scenario and its placeholders', d: 'ML Operations › Scenarios › <b>House Price (Tutorial)</b> › executable <b>training</b> (data-pipeline): the Parameters tab lists DT_MAX_DEPTH, the Input Artifacts tab housedataset and the Output Artifacts tab housepricemodel.', go: LPH('scenarios/learning-datalines'),
        ok: x => x.visited(/^#\/launchpad\/scenarios\/learning-datalines/) },
      { t: 'Connect the terminal to AWS S3', d: `Business Application Studio › Terminal: ${code('aws configure set aws_access_key_id ' + (L.awsKey || 'AKIAMYBTPPRACTICE01'))}, ${code('aws configure set aws_secret_access_key ' + (L.awsSecret || 'practice-secret-key'))} and ${code('aws configure set region eu-central-1')}. (SAP runs the interactive ${code('aws configure')} on a laptop; it writes the same two files.) Check with ${code('aws s3 ls')}: it lists ${code(HD.b)}.`, go: '#/bas',
        ok: x => x.did('aws-configure') && x.did('aws-s3', e => e.op === 'ls' && e.bucket === HD.b) },
      { t: 'Upload the data for January and February', d: `Download ${DL('ai-core-code', 'train.csv')}, drag it into the Explorer of your dev space, and in the terminal (same folder): ${code(`aws s3 cp train.csv s3://${HD.b}/${hdKey('jan')}`)}, then the same command with ${code('feb')} instead of jan. List them with ${code(`aws s3 ls s3://${HD.b}/${HD.pre}/data/`)}: two folders, jan/ and feb/.`, go: '#/bas',
        ok: x => hdHas('jan') && hdHas('feb') && x.did('aws-s3', e => e.op === 'ls' && e.bucket === HD.b && String(e.key).includes(HD.pre + '/data')) },
      { t: `Add the object store secret ${HD.os}`, d: `SAP AI Core Administration › <b>Object Store Secrets › Add</b> in resource group ${m(L.rg)}: Name ${code(HD.os)}, Type S3, Path Prefix ${code(HD.pre)}, bucket ${code(HD.b)}, endpoint ${code('s3-eu-central-1.amazonaws.com')}, region ${code('eu-central-1')}, and the two AWS keys above. The path prefix fences the secret in: an artifact URL ${code('ai://' + HD.os + '/data/jan')} means ${code(HD.pre + '/data/jan')} in the bucket.`, go: LPH('os'),
        ok: () => { const z = hdSecret(HD.os); return !!z && z.bucket === HD.b && String(z.path || '').replace(/\/+$/, '') === HD.pre; } },
      { t: 'Register the two datasets', d: `ML Operations › <b>Datasets › Add</b>: scenario House Price (Tutorial), Name ${code(HD.a1)} with a description, URL ${code('ai://' + HD.os + '/data/jan')} (the folder, not the file), labels if you like, Review, Add. Then the same for ${code(HD.a2)} with ${code('ai://' + HD.os + '/data/feb')}. The practice tenant already lists older datasets of the same names (on ${code('ai://default/...')}); yours are the newest.`, go: LPH('datasets'),
        ok: x => hdArt(x, 'jan').length > 0 && hdArt(x, 'feb').length > 0 },
      { t: 'Configuration with the January data', d: `ML Operations › Configurations › <b>Create</b>: Name ${code(HD.c1)}, scenario House Price (Tutorial), version, executable training (data-pipeline). Next: ${code('DT_MAX_DEPTH')} = ${code('3')}. Next: in Available Artifacts pick your ${HD.a1} (check its ID) for ${code('housedataset')}. Review, Create.`, go: LPH('configs'),
        ok: x => hdCfg(x, 'jan', '3').length > 0 },
      { t: 'Point the secret default at your bucket', d: `Output models are always written through the secret named ${code('default')} of the resource group (not to be mixed up with the resource group default). The practice tenant has one on another bucket: open it in Object Store Secrets and choose <b>Edit</b> (or remove and add it): bucket ${code(HD.b)}, Path Prefix ${code(HD.pre + '/model')}, same endpoint, region and keys.`, go: LPH('os'),
        ok: () => { const z = hdSecret('default'); return !!z && z.bucket === HD.b && String(z.path || '').replace(/\/+$/, '') === HD.pre + '/model'; } },
      { t: 'Run the execution', d: `In ${m(HD.c1)} choose <b>Create Execution</b>. The Logs tab shows the download of ${code('train.csv')} from S3, the training and the upload of the model; status <b>Completed</b>. The output artifact <b>housepricemodel</b> appears under ML Operations › Models.`, go: LPH('executions'),
        ok: x => addedExe(x, c => hdCfg(x, 'jan', '3').some(k => k.id === c.id), 'COMPLETED').length > 0 },
      { t: 'Train again with February data', d: `Configurations › Create: Name ${code(HD.c2)}, same scenario and executable, ${code('DT_MAX_DEPTH')} = ${code('5')}, ${HD.a2} for housedataset. Then <b>Create Execution</b>. Open the model card of the new execution: its Process Flow links back to the execution. You now have two models.`, go: LPH('configs'),
        ok: x => addedExe(x, c => hdCfg(x, 'feb', '5').some(k => k.id === c.id), 'COMPLETED').length > 0 },
      { t: 'Schedule an execution (optional)', d: `Executions › <b>Schedule</b>: scenario, executable, configuration ${m(HD.c1)}, then a name and the time. Create, and find it under ML Operations › Schedules.`, go: LPH('schedules'), ok: x => x.added('sched').length > 0, optional: true },
      { t: 'Find your model in S3', d: `Terminal: ${code(`aws s3 ls s3://${HD.b}/${HD.pre}/model/<execution ID>/housepricemodel/`)}. It holds ${code('model.pkl')}, written through the secret default.`, go: '#/bas',
        ok: x => x.did('aws-s3', e => e.op === 'ls' && e.bucket === HD.b && /\/model\/[^/]+\/housepricemodel/.test(String(e.key))) },
    ],
  });

  /* ===================== Make predictions for house prices ===================== */
  const servP = c => c.executable === 'server-pipeline';
  PR.tut('ai-core-deploy', {
    about: `The serving executable ${code('server-pipeline')} and its Docker image are already in the practice repository; the registry secret ${code('docker-registry-secret')} exists. Use the two models of the tutorial "Ingest Live Data…": the ${code('housepricemodel')} outputs of the executions of ${m(HD.c1)} and ${m(HD.c2)} (or seeded house price models if you skipped it).`,
    use: [['Configurations', `${m('House Price Predictor Jan')} (model of ${m(HD.c1)}) and ${m('House Price Predictor Feb')} (model of ${m(HD.c2)}), greetmessage ${code('Hi AI Core Server')}`], ['Resource group', `${m(L.rg)} (header ${code('AI-Resource-Group: default')})`]],
    learn: ['What a serving executable (KServe) contains: resource plan, replicas, image, STORAGE_URI', 'How a deployment URL serves predictions', 'How to switch the model of a running deployment without changing its URL'],
    steps: [
      { t: 'Read the serving code', d: `In the tutorial: a Flask app loads /mnt/models/model.pkl and answers ${code('POST /v2/predict')} with the predicted price (and ${code('GET /v2/greet')}).`, manual: true },
      S_WS,
      { t: 'Find the serving executable', d: 'ML Operations › Scenarios › House Price (Tutorial): the executable <b>server</b> (server-pipeline) with the parameter greetmessage and the input artifact housepricemodel.', go: LPH('scenarios/learning-datalines'),
        ok: x => x.visited(/^#\/launchpad\/scenarios\/learning-datalines/) },
      { t: 'Configuration with a model', d: `Configurations › <b>Create</b>: name ${code('House Price Predictor Jan')}, scenario House Price (Tutorial), executable server (server-pipeline). Next: greetmessage ${code('Hi AI Core Server')}. Next: in Available Artifacts find the model by its ID (the housepricemodel of your ${m(HD.c1)} execution) and tick ${code('housepricemodel')}. Review, Create.`, go: LPH('configs'),
        ok: x => addedCfg(x, c => servP(c) && !!(c.artifacts || {}).housepricemodel).length > 0 },
      { t: 'Start the deployment', d: 'In the configuration choose <b>Start Deployment</b>. Pick the time to live: <b>Standard</b> (unlimited) or Custom with an expiry. Review, then create. While it starts the ID may briefly be "not found". Wait for <b>Running</b>; the Logs tab shows the serving engine starting.', go: LPH('deployments'),
        ok: x => addedDep(x, servP, 'RUNNING').length > 0 },
      { t: 'Make a prediction', d: `Copy the deployment URL. In the AI Core API console choose the preset <b>House price prediction</b>, put your deployment ID into the path ${code('/v2/inference/deployments/<id>/v2/predict')} and Send the house features (MedInc 8.3252, HouseAge 41, …). The answer is the price in units of 100,000 USD.`, go: '#/aicore',
        ok: x => api(x, 'POST', /\/v\d+\/predict$/, 200) },
      { t: 'Switch the deployed model', d: `Create a second configuration ${code('House Price Predictor Feb')} with the model of your ${m(HD.c2)} execution. Then ML Operations › Deployments › your deployment › <b>Update</b>, select House Price Predictor Feb, Update. The URL stays the same; predictions change.`, go: LPH('deployments'),
        ok: x => x.added('dep').some(d => d._upd && servP(cfgOf(d.config))) },
      { t: 'Stop the deployment', d: 'A running deployment costs money. In the deployment details choose <b>Stop</b>.', go: LPH('deployments'), ok: x => x.added('dep').some(d => servP(cfgOf(d.config)) && /STOPP/.test(d.status)) },
      { t: 'Check running resources (optional)', d: 'Before you stop it, open the deployment details: the <b>Scaling</b> tab shows min, max and running replicas, the <b>Resources</b> tab the resource plan (starter). A stopped deployment cannot be restarted; deploy the configuration again for a new URL.', go: LPH('deployments'), optional: true,
        ok: x => x.did('dep-tab', e => e.k === 'scaling') && x.did('dep-tab', e => e.k === 'resources') },
    ],
  });

  /* ===================== Generate metrics and compare models ===================== */
  const MT = { dir: '~/projects/house-price-metrics', file: 'LearningScenarios/hello-metrics.yaml', id: 'house-metrics-train', cfg: 'House Price (Jan) metrics' };
  const metP = c => c.executable === MT.id;
  const devFile = (re, f) => (((typeof S !== 'undefined' && S.build && S.build.devSpaces) || [])).some(sp => Object.entries(sp.fs || {}).some(([pth, c]) => re.test(pth) && (!f || f(String(c)))));
  const mtTpl = () => window.ML && ML.TPL && ML.TPL[MT.id];
  const mtSynced = () => (A().apps || []).some(ap => ap.sync && (ap.sync.resources || []).some(r => r.id === MT.id && r.status === 'Synced'));
  PR.tut('ai-core-metrics', {
    about: `Add metric logging to the house price training: a new image ${code('house-price:04')} and a new executable ${code(MT.id)} (training-metrics) in the scenario House Price (Tutorial). It reuses the Docker secret ${m('credstutorialrepo')} from "Build a House Price Predictor" and the dataset ${m(HD.a1)} from "Ingest Live Data".`,
    learn: ['Metric logging with the SAP AI Core tracking SDK (metrics with steps and labels, custom info, tags)', 'Metrics attached to a model artifact', 'Where AI Launchpad shows metrics', 'How to compare executions'],
    use: [['Folder', `${code(MT.dir)} in ${m('MyDevSpace')}`], ['Files', `${DL('ai-core-metrics', 'main.py')}, ${DL('ai-core-metrics', 'requirements.txt')}, ${DL('ai-core-metrics', 'Dockerfile')}, ${DL('ai-core-metrics', 'hello-metrics.yaml')}`],
      ['Docker image', `${code('docker.io/<your Docker user>/house-price:04')}, pulled with ${m('credstutorialrepo')}`], ['Workflow', `${code(MT.file)} in ${m(L.gitRepo)}, synced by ${m(L.gitApp)}`],
      ['Configuration', `${m(MT.cfg)}: scenario House Price (Tutorial), version 2.0, executable training-metrics, DT_MAX_DEPTH your choice, housedataset = ${m(HD.a1)}`]],
    steps: [
      { t: 'Add metric logging to the code', d: `In ${code(MT.dir)} write ${code('main.py')} (or upload the file above): a ${code('Tracking()')} connection, ${code('log_metrics')} for N_observations, one ${code('(Val) Fold R2')} per step and ${code('Test data R2')} with the label ${code('metrics.ai.sap.com/Artifact.name')} = housepricemodel, ${code('set_custom_info')} for the feature importance and ${code('set_tags')} at the end. Add ${code('ai-core-sdk')} to requirements.txt.`, go: '#/bas',
        ok: () => devFile(/\/house-price-metrics\/main\.py$/, c => /log_metrics/.test(c) && /set_custom_info/.test(c) && /set_tags/.test(c)) && devFile(/\/house-price-metrics\/requirements\.txt$/, c => /ai-core-sdk/.test(c)) },
      { t: 'Build and push the image house-price:04', d: `With the Dockerfile above: ${code('docker build --platform linux/amd64 -t docker.io/<your Docker user>/house-price:04 .')}, then ${code('docker push docker.io/<your Docker user>/house-price:04')} (log in first if needed).`, go: '#/bas',
        ok: x => x.did('docker', e => e.op === 'push' && /\/house-price:04$/.test(e.ref || '')) },
      { t: 'Add the workflow hello-metrics.yaml', d: `Put ${code(MT.file)} into your clone of ${m(L.gitRepo)} (file above, with your Docker user in the image): executable ${code(MT.id)}, name training-metrics, version 2.0, ${code('imagePullSecrets: credstutorialrepo')}. Commit, ${code('git push')}, then <b>Sync</b> ${m(L.gitApp)}.`, go: '#/bas',
        ok: () => { const t = mtTpl(); return mtSynced() && !!t && t.own && t.ver === '2.0' && /\/house-price:04$/.test(t.image || ''); } },
      S_WS,
      { t: 'Configuration and execution', d: `ML Operations › Configurations › <b>Create</b>: Name ${code(MT.cfg)}, scenario House Price (Tutorial), version ${code('2.0')}, executable <b>training-metrics</b>. DT_MAX_DEPTH: your choice (for example ${code('3')}). housedataset: ${m(HD.a1)}. Review, Create, then <b>Create Execution</b> and wait for Completed.`, go: LPH('configs'),
        ok: x => addedExe(x, (c, e) => metP(c) && c.name === MT.cfg && e._live, 'COMPLETED').length > 0 },
      { t: 'Retrieve the metrics', d: 'Open the execution and choose the <b>Metric Resource</b> tab: Metrics (N_observations, the fold R2 values by step, Test data R2), Custom Info and Tags. Then open the model housepricemodel under ML Operations › Models: its <b>Metrics</b> tab lists the metrics labelled with its name.', go: LPH('executions'),
        ok: x => x.did('ml-exec-tab', e => /^metric/.test(e.tab || '') && addedExe(x, (c, ex) => metP(c) && ex.id === e.id).length > 0) && x.did('ml-art-tab', e => e.tab === 'metrics') },
      { t: 'Compare metrics (optional)', d: `Create two more configurations of training-metrics, one with DT_MAX_DEPTH ${code('3')} and one with ${code('6')}, run both, then in Executions select them and choose <b>View Metrics</b>: a table and a chart side by side.`, go: LPH('executions'), optional: true,
        ok: x => addedExe(x, c => metP(c), 'COMPLETED').map(e => String(cfgOf(e.config).params.DT_MAX_DEPTH)).filter((v, i, l) => l.indexOf(v) === i).length >= 2 && x.visited(/^#\/launchpad\/(executions|aimodels)\/metrics/) },
    ],
  });

  /* ===================== Azure data bucket ===================== */
  const AZ = { rg: 'azure-practice', uri: 'https://mybtppractice.blob.core.windows.net/ai-data' };
  const azSec = () => (A().osSecrets || []).find(z => z.name === 'default' && z.rg === AZ.rg && /azure/i.test(z.type || ''));
  PR.tut('ai-core-azure', {
    about: `Keep training data and models in Azure Blob Storage instead of AWS S3: one object store secret of type azure, created through the SAP AI Core API (AI Launchpad cannot do every step, says SAP). Resource group ${m(L.rg)} already has a secret named default (S3), so this exercise uses its own resource group ${m(AZ.rg)}.`,
    learn: ['What Azure Blob Storage offers for SAP AI Core', 'The fields of an Azure object store secret (container URI, client ID and secret, SAS token, tenant, subscription)', 'Creating secrets with the SAP AI Core API'],
    use: [['Resource group', `${m(AZ.rg)} (header ${code('AI-Resource-Group: ' + AZ.rg)})`], ['Container URI', `${code(AZ.uri)} (storage account mybtppractice, container ai-data; any account and container of the right form work here)`],
      ['API tool', 'AI Core API console (Postman in SAP\'s tutorial) or the API Client with the SAP AI Core collection'], ['Secret', `${m('default')}, type ${code('azure')}`]],
    steps: [
      { t: 'Set up Azure Blob Storage', d: 'In the Azure portal: a storage account and a container, an app registration (client ID, client secret) with access to it, a SAS token, and your tenant and subscription IDs. MyBTP accepts any values of the right form.', manual: true },
      { t: 'Get the SAP AI Core API ready', d: `SAP imports the AI Core API JSON from the SAP Business Accelerator Hub into Postman. In MyBTP open the <a href="#/aicore">AI Core API console</a> (or the API Client) and choose <b>Get token</b> with the key ${m(L.aicoreKey)} (or the seeded key).`, go: '#/aicore',
        ok: x => x.did('aicore-token') || x.did('aicore-api') },
      { t: `Create the resource group ${AZ.rg}`, d: `POST ${code('/v2/admin/resourceGroups')} with body ${code(`{"resourceGroupId": "${AZ.rg}"}`)} (or AI Launchpad › SAP AI Core Administration › Resource Groups › Create). Wait until it is provisioned.`, go: '#/aicore',
        ok: () => (A().rgs || []).some(g => g.id === AZ.rg) },
      { t: 'Create the Azure object store secret', d: `POST ${code('/v2/admin/objectStoreSecrets')} with header ${code('AI-Resource-Group: ' + AZ.rg)} and a body with ${code('"name": "default"')}, ${code('"type": "azure"')}, a ${code('pathPrefix')} and ${code('data')}: CONTAINER_URI (${code(AZ.uri)}), REGION, CLIENT_ID, CLIENT_SECRET, STORAGE_ACCESS_KEY (the SAS token), TENANT_ID, SUBSCRIPTION_ID. Replace every placeholder; the answer is "secret has been created".`, go: '#/aicore',
        ok: x => !!azSec() && api(x, 'POST', /\/v2\/admin\/objectStoreSecrets$/, 200) },
      { t: 'Check the secret', d: `GET ${code('/v2/admin/objectStoreSecrets')} with the same header lists default; in AI Launchpad (resource group ${m(AZ.rg)}) Object Store Secrets shows it with type Azure.`, go: '#/aicore',
        ok: x => !!azSec() && (api(x, 'GET', /\/v2\/admin\/objectStoreSecrets(\/default)?$/, 200) || x.visited(/^#\/launchpad\/os/)) },
    ],
  });
})();
