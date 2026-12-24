/* Practice items, phase 1: SAP tutorials for setting up SAP AI Core and AI Launchpad, orchestration in AI Launchpad,
   and evaluation and prompt optimization. Each item follows the SAP tutorial of the same slug on developers.sap.com;
   the steps are short summaries in MyBTP's words, with checks against the dummy data.
   Step shape: { t: title, d: html, note?: html, go: '#/hash' | fn(x), ok: fn(x) => bool, manual?: true }. */
'use strict';
(function () {
  if (!window.PR) return;
  const LPH = p => `#/launchpad/${p}`;
  const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // the subaccount the learner works in, or the Account Explorer when none is known yet
  const L = PR.L; const m = PR.m;
  const saHash = (x, p) => { const sa = S.subaccounts.find(s => s.name === L.genai) || x.sas()[0]; return sa ? `#/cockpit/sa/${sa.id}/${p}` : '#/cockpit/ga/explorer'; };
  const goSa = p => x => go(saHash(x, p));
  const sawSaPage = (x, p, f) => x.sas().some(sa => x.visited(new RegExp(`^#/cockpit/sa/${reEsc(sa.id)}/${p}`)) && (!f || f(sa)));
  const hasEnt = (sa, svc, plan) => (sa.ents || []).some(e => e.svc === svc && (!plan || e.plan === plan));
  const entDone = (x, svc, plan) => x.added('ent').some(o => o.e.svc === svc && (!plan || o.e.plan === plan)) || sawSaPage(x, 'entitlements', sa => hasEnt(sa, svc, plan));
  const boosted = (x, id) => x.did('booster', e => e.id === id);
  const instDone = (x, svc, plan) => x.added('inst').some(o => o.i.svc === svc && (!plan || o.i.plan === plan)) || boosted(x, svc === 'aicore' ? 'aicore' : svc);
  const keyDone = x => x.added('key').some(o => o.i.svc === 'aicore') || x.all('key').some(o => o.i.svc === 'aicore' && o.k.name === L.aicoreKey && x.visited(new RegExp(`^#/cockpit/sa/${reEsc(o.sa.id)}/instances`)));
  const subDone = x => x.added('sub').some(o => o.x.svc === 'ai-launchpad') || boosted(x, 'ai');
  // a connection added now, or my-ai-core from an earlier exercise once the Workspaces page was opened
  const connAdded = x => x.added('conn').length > 0 || ((S.ai || {}).connections || []).some(c => c.name === L.conn) && x.visited(/^#\/launchpad\/workspaces/);
  const connMine = (x, id) => x.added('conn').some(c => c.id === id) || ((S.ai || {}).connections || []).some(c => c.id === id && c.name === L.conn);
  const wsReady = x => { const a = S.ai || {}; return !!(a.conn && a.rg); };
  const runs = (x, f) => x.did('orch-run', e => e.ok && (!f || f(e)));
  const hasVar = (e, v) => (e.vars || []).includes(v) || new RegExp(`\\{\\{\\s*\\?${reEsc(v)}\\s*\\}\\}`).test(e.text || '');
  const draftHas = (x, f) => { const d = x.draft(); try { return !!(d && f(d)); } catch (err) { return false; } };
  const userHas = (d, re) => d.blocks.some(b => b.role === 'user' && re.test(b.content || ''));
  const sysHas = d => d.blocks.some(b => b.role === 'system' && (b.content || '').trim());
  const gsGround = s => !!s.grounding || /document-grounding/.test(JSON.stringify(s.labels || ''));
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const CODE_LATER = 'coming in phase 3';

  /* ---------- shared steps ---------- */
  const S_WS = {
    t: 'Open your workspace and the resource group',
    d: `In AI Launchpad open <b>Workspaces</b>, select the connection ${m(L.conn)} (or ${m(L.connSeed)} if you skipped the setup exercises), then the resource group ${m(L.rg)}, where the orchestration deployment runs. The connection and group show in the header.`,
    go: LPH('workspaces'), ok: wsReady,
  };
  const S_WS_ADD = {
    t: 'Add a workspace (connection to SAP AI Core)',
    d: `In <b>Workspaces</b> choose <b>Add</b>; the dialog <b>Create AI API Connection</b> opens. Connection Name ${code(L.conn)}. Take the other values from the service key ${code(L.aicoreKey)} of ${code(L.genai)} (Instances and Subscriptions › SAP AI Core › the key › View): <b>AI API URL</b> = ${code('serviceurls.AI_API_URL')}, <b>XSUAA URL</b> = ${code('url')} (the field already ends with /oauth/token), <b>Client ID</b> = ${code('clientid')}, <b>Client Secret</b> = ${code('clientsecret')}. Choose <b>Create</b>.`,
    note: `If ${L.conn} exists from an earlier exercise, keep it: open Workspaces and check that it is there.`, go: LPH('workspaces'), ok: connAdded,
  };
  const S_WS_SEL = {
    t: 'Select the connection and a resource group',
    d: `Click ${m(L.conn)}, then the resource group ${m(L.rg)}. New apps appear in the side navigation: SAP AI Core Administration, ML Operations and Generative AI Hub.`,
    go: LPH('workspaces'), ok: x => { const a = S.ai || {}; return !!a.rg && connMine(x, a.conn); },
  };
  const S_OS = {
    t: 'Register an object store secret',
    d: `Under <b>SAP AI Core Administration › Object Store Secrets</b> choose <b>Add</b> and enter the bucket, endpoint, region, path prefix and the access keys. AI Core reads datasets and writes results through this secret. Name it ${code(L.os)} in resource group ${code(L.rg)}. If ${code(L.os)} already exists there, use it.`,
    note: 'MyBTP keeps no real keys. Type any values; the secret is only stored in your browser.',
    go: LPH('os'), ok: x => x.added('os').length > 0 || x.all('os').some(s => s.name === 'default' && s.rg === (S.ai || {}).rg) && x.visited(/^#\/launchpad\/os/),
  };
  const S_ORCH = {
    t: 'Open Orchestration in Generative AI Hub',
    d: 'In the side navigation expand <b>Generative AI Hub</b> and choose <b>Orchestration</b>, then <b>Create</b> (or open a saved configuration and edit it). The editor shows the modules as a flow: Grounding, Templating, Data Masking, Input Filtering, Model Configuration, Output Filtering and Translation.',
    go: LPH('orchestration'), ok: x => x.visited(/^#\/launchpad\/orchestration/),
  };
  const S_RUN = (t, d, f) => ({ t, d, go: LPH('orchestration'), ok: x => runs(x, f) });
  const S_SAVE_CFG = {
    t: 'Save the orchestration configuration',
    d: 'Choose <b>Save</b>, give the configuration a name, version and scenario. It is stored in the orchestration registry and can be opened again later.',
    go: LPH('orchestration'), ok: x => x.added('ocfg').length > 0,
  };

  /* ===================== Setup ===================== */
  PR.tut('ai-core-launchpad-provisioning', {
    about: 'Add the entitlements for SAP AI Core and SAP AI Launchpad, run the two boosters that create the instance and the subscription, and create the service key that tools use to reach SAP AI Core.',
    learn: ['How entitlements and quota work for SAP AI Core', 'How boosters set up a subaccount', 'Where the service key of SAP AI Core comes from'],
    steps: [
      { t: `Create the subaccount ${L.genai}`, d: `Open the <a href="#/cockpit/ga/explorer">Account Explorer</a> and choose <b>Create › Subaccount</b>. Display name ${m(L.genai)}, region <b>${esc(L.region)}</b>, subdomain ${m(L.genaiSub)}, then <b>Create</b>. If ${m(L.genai)} is already in the list from an earlier exercise, this step is done.`, go: '#/cockpit/ga/explorer', ok: () => (S.subaccounts || []).some(z => z.name === L.genai) },
      { t: 'Add the SAP AI Core entitlement', d: `Open ${m(L.genai)} and go to <b>Entitlements</b>. Choose <b>Edit</b> (SAP's older screenshot calls it <b>Configure Entitlements</b>) › <b>Add Service Plans</b>, select <b>SAP AI Core</b> with the plan <b>extended</b> and <b>Save</b>. (The tutorial shows standard; extended also gives the generative AI hub, which the later exercises need.)`, go: goSa('entitlements'), ok: x => entDone(x, 'aicore') },
      { t: 'Run the booster for SAP AI Core', d: `In the global account choose <b>Boosters</b>, open <b>Set Up Account for SAP AI Core</b> and choose <b>Start</b>.<br>1. <b>Select Scenario</b>: <b>Select Subaccount</b>, <b>Next</b>.<br>2. <b>Configure Subaccount</b>: in the Entitlements table Plan <b>extended</b>, Subaccount ${m(L.genai)}, Org is filled in, Space ${m(L.space)}; <b>Next</b>.<br>3. <b>Review</b> and <b>Finish</b>. The Progress dialog shows each phase; in <b>Success</b> choose <b>Navigate to Subaccount</b>. The booster creates the instance ${m(L.aicoreInst)}.`, go: '#/cockpit/ga/boosters', ok: x => boosted(x, 'aicore') || instDone(x, 'aicore') },
      { t: 'Find the instance and create a service key', d: `In the subaccount open <b>Services › Instances and Subscriptions</b>. On ${m(L.aicoreInst)} choose <b>… › Create Service Key</b>, name it ${m(L.aicoreKey)} and <b>Create</b>. You can view or download the key later from the same menu.`, note: 'The booster already creates one key; a key of your own counts too.', go: goSa('instances'), ok: keyDone },
      { t: 'Add the SAP AI Launchpad entitlement', d: `Back in <b>Entitlements</b> of ${m(L.genai)}, add <b>SAP AI Launchpad</b> with the <b>standard</b> plan and save.`, go: goSa('entitlements'), ok: x => entDone(x, 'ai-launchpad') },
      { t: 'Run the booster for SAP AI Launchpad', d: `In <b>Boosters</b> start <b>Set Up Account for SAP AI Launchpad</b>. <b>Select Scenario</b>: <b>Select Subaccount</b>, <b>Next</b>. <b>Configure Subaccount</b>: Plan <b>standard</b>, Subaccount ${m(L.genai)}, Space ${m(L.space)}, <b>Next</b>. <b>Review</b> and <b>Finish</b>; wait for <b>Success</b>.`, go: '#/cockpit/ga/boosters', ok: subDone },
      { t: 'Check the subscription', d: 'Open <b>Instances and Subscriptions</b> again. SAP AI Launchpad is listed under <b>Subscriptions</b>; its link opens the application.', go: goSa('instances'), ok: x => subDone(x) && sawSaPage(x, 'instances', sa => (sa.subs || []).some(s => s.svc === 'ai-launchpad')) },
    ],
  });

  PR.tut('ai-core-genaihub-provisioning', {
    about: 'Set up SAP AI Core with the extended plan, which unlocks the generative AI hub, using the booster, then create a service key and check the orchestration deployment that onboarding creates for you.',
    learn: ['Why the generative AI hub needs the extended plan', 'How the SAP AI Core booster works', 'That an orchestration deployment is created in the default resource group'],
    intro: `Work in ${m(L.genai)}. If you did the first setup exercise it already has SAP AI Core: do the steps anyway; the booster keeps what exists. If you start here, create ${m(L.genai)} first in the <a href="#/cockpit/ga/explorer">Account Explorer</a> (region ${esc(L.region)}, subdomain ${m(L.genaiSub)}).`,
    paths: {
      lp: { label: 'SAP BTP cockpit and AI Launchpad', steps: null },
      api: { label: 'SAP BTP cockpit and the AI Core API console (like Postman)', steps: null },
    },
  });
  (() => {
    const base = [
      { t: 'Add the SAP AI Core extended plan', d: `In ${m(L.genai)} open <b>Entitlements</b>, search for SAP AI Core, then <b>Edit › Add Service Plans</b>: select <b>SAP AI Core</b> and the <b>extended</b> plan, and save. The standard plan has no generative AI hub.`, go: goSa('entitlements'), ok: x => entDone(x, 'aicore', 'extended') },
      { t: 'Run the booster for SAP AI Core', d: `In <b>Boosters</b> open <b>Set Up Account for SAP AI Core</b> and <b>Start</b>. <b>Select Scenario</b>: <b>Select Subaccount</b>, <b>Next</b>. <b>Configure Subaccount</b>: Plan <b>extended</b> in the Entitlements table, Subaccount ${m(L.genai)}, Space ${m(L.space)}, <b>Next</b>. <b>Review</b> and <b>Finish</b>; wait for <b>Success</b>.`, go: '#/cockpit/ga/boosters', ok: x => boosted(x, 'aicore') || instDone(x, 'aicore', 'extended') },
      { t: 'View the instance and create a service key', d: `Open <b>Services › Instances and Subscriptions</b>, open ${m(L.aicoreInst)} (chevron) and choose <b>… › Create Service Key</b> named ${m(L.aicoreKey)} (if it exists already, just view it). The key holds the client ID and secret, the token URL and the AI API URL.`, go: goSa('instances'), ok: keyDone },
    ];
    const it = PR.items['ai-core-genaihub-provisioning'];
    it.paths.lp.steps = base.concat([
      S_WS_ADD,
      { t: 'Find the orchestration deployment', d: `Select the <b>default</b> resource group and open <b>ML Operations › Deployments</b>. Onboarding created a deployment of the configuration ${m('defaultOrchestrationConfig')} (scenario <b>orchestration</b>); it is <b>Running</b>. Open it: its <b>Deployment URL</b> is your orchestration URL, which the orchestration tutorials need.`, go: LPH('deployments'), ok: x => x.visited(/^#\/launchpad\/deployments/) && (S.ai || {}).rg === 'default' },
    ]);
    it.paths.api.steps = base.concat([
      { t: 'Get an access token', d: `SAP sends two curl requests; MyBTP's AI Core API console does the same. Open it: it uses the service key, posting ${code('grant_type=client_credentials')} with the client ID and secret to the key's ${code('url')} plus ${code('/oauth/token')}. Choose <b>Get token</b>; the answer holds ${code('access_token')}.`, go: '#/aicore', ok: x => x.did('aicore-token') },
      { t: 'List the deployments in the default group', d: `Send ${code('GET /v2/lm/deployments')} with the header ${code('AI-Resource-Group: default')}. In the answer find the deployment whose ${code('configurationName')} is ${code('defaultOrchestrationConfig')}: its ${code('deploymentUrl')} is your orchestration URL. Copy it for the orchestration tutorials.`, go: '#/aicore', ok: x => x.did('aicore-api', e => e.m === 'GET' && e.p === '/v2/lm/deployments' && e.rg === 'default' && e.st === 200) },
    ]);
  })();

  PR.tut('ai-launchpad-provisioning', {
    about: 'Subscribe to SAP AI Launchpad with its booster and connect it to your SAP AI Core instance, so that you can use the generative AI hub from the browser.',
    learn: ['How to subscribe to SAP AI Launchpad', 'How to add a connection (workspace) to SAP AI Core', 'How to select a resource group'],
    intro: `Work in ${m(L.genai)}, where SAP AI Core and its key ${m(L.aicoreKey)} are.`,
    steps: [
      { t: 'Add the SAP AI Launchpad entitlement', d: `In ${m(L.genai)} open <b>Entitlements</b>, choose <b>Edit › Add Service Plans</b>, select <b>SAP AI Launchpad</b> with the <b>standard</b> plan and save.`, go: goSa('entitlements'), ok: x => entDone(x, 'ai-launchpad') },
      { t: 'Run the booster for SAP AI Launchpad', d: `In <b>Boosters</b> start <b>Set Up Account for SAP AI Launchpad</b>. <b>Select Scenario</b>: <b>Select Subaccount</b>, <b>Next</b>. <b>Configure Subaccount</b>: Plan <b>standard</b>, Subaccount ${m(L.genai)}, Space ${m(L.space)}, <b>Next</b>. <b>Review</b> and <b>Finish</b>. Wait until <b>Success</b> appears.`, go: '#/cockpit/ga/boosters', ok: subDone },
      { t: 'View the subscription', d: 'In <b>Instances and Subscriptions</b> find SAP AI Launchpad under <b>Subscriptions</b> and open it with <b>Go to Application</b>.', go: goSa('instances'), ok: x => subDone(x) && (x.visited(/^#\/launchpad/) || sawSaPage(x, 'instances')) },
      Object.assign({}, S_WS_ADD, { t: `Add the connection ${L.conn}` }),
      S_WS_SEL,
      { t: 'Open the generative AI hub', d: 'With the resource group selected, open <b>Generative AI Hub › Orchestration</b>, the place where you build and test prompts.', go: LPH('orchestration'), ok: x => x.visited(/^#\/launchpad\/orchestration/) && wsReady(x) },
    ],
  });

  PR.tut('ai-core-setup', {
    about: 'Connect a tool to your SAP AI Core instance with its service key: AI Launchpad through a workspace, or an API client such as Postman with an OAuth token.',
    learn: ['What is inside the SAP AI Core service key', 'How AI Launchpad connects to SAP AI Core', 'How an API client gets a token and calls the AI API'],
    paths: {
      lp: { label: 'SAP AI Launchpad', steps: [
        { t: 'Get your SAP AI Core keys', d: `In ${m(L.genai)} open ${m(L.aicoreInst)} in <b>Instances and Subscriptions</b> and view the key ${m(L.aicoreKey)} (or create it). You need ${code('clientid')}, ${code('clientsecret')}, ${code('url')} (the token server) and ${code('serviceurls.AI_API_URL')}.`, go: goSa('instances'), ok: x => keyDone(x) || x.visited(/^#\/cockpit\/sa\/[^/]+\/instances/) },
        { t: 'Open SAP AI Launchpad', d: 'Open the application from its subscription in <b>Instances and Subscriptions</b>, or from the MyBTP home page.', go: LPH('workspaces'), ok: x => x.visited(/^#\/launchpad/) },
        S_WS_ADD,
        Object.assign({}, S_WS_SEL, { t: 'Connect and select the default resource group', ok: x => { const a = S.ai || {}; return a.rg === 'default' && connMine(x, a.conn); } }),
        { t: 'Look at the scenarios', d: 'Open <b>ML Operations › Scenarios</b>. A scenario groups the executables (templates) of one use case; the orchestration scenario is there from onboarding.', go: LPH('scenarios'), ok: x => x.visited(/^#\/launchpad\/scenarios/) },
        { t: 'Know the roles you need', d: 'AI Launchpad shows only the apps your role collections allow, for example <b>ailaunchpad_genai_administrator</b> or <b>ailaunchpad_aicore_admin_editor</b>. In the cockpit they are under <b>Security › Users</b>.', go: goSa('users'), manual: true },
      ] },
      api: { label: 'API client (MyBTP AI Core API console, like Postman)', steps: [
        { t: 'Get your SAP AI Core keys', d: `View the service key of your SAP AI Core instance. An API client needs ${code('clientid')}, ${code('clientsecret')}, ${code('url')} + ${code('/oauth/token')} and ${code('AI_API_URL')} + ${code('/v2')}.`, go: goSa('instances'), ok: x => keyDone(x) || x.visited(/^#\/cockpit\/sa\/[^/]+\/instances/) },
        { t: 'Get a new access token', d: 'Open the API console and choose <b>Get token</b>. Like Postman’s <b>Get New Access Token</b>, it uses the client credentials grant.', go: '#/aicore', ok: x => x.did('aicore-token') },
        { t: 'List the resource groups', d: `Send ${code('GET /v2/admin/resourceGroups')}. Check that a resource group named ${code('default')} is in the answer.`, go: '#/aicore', ok: x => x.did('aicore-api', e => e.m === 'GET' && e.p === '/v2/admin/resourceGroups' && e.st === 200) },
        { t: 'Call an AI API endpoint with the resource group header', d: `Send ${code('GET /v2/lm/scenarios')} with the header ${code('AI-Resource-Group')}. Most AI API calls need this header; admin calls such as resource groups do not.`, go: '#/aicore', ok: x => x.did('aicore-api', e => e.m === 'GET' && e.p === '/v2/lm/scenarios' && e.st === 200) },
      ] },
      py: { label: 'SAP AI Core SDK (Python)', disabled: CODE_LATER, steps: [] },
    },
  });

  /* ===================== Orchestration ===================== */
  // all four Azure Content Safety categories selected at the strictest level (0)
  const trOk = d => /^de/.test((d.tin || {}).src || '') && /^en/.test((d.tin || {}).tgt || '') && /^en/.test((d.tout || {}).src || '') && /^de/.test((d.tout || {}).tgt || '');
  const azAt = (on, f, lvl) => !!on && !!f && f.azSel && f.azSel.length === 4 && f.azSel.every(k => +f.az[k] === lvl);
  const strict = (on, f) => !!on && !!f && f.azSel && f.azSel.length === 4 && f.azSel.every(k => +f.az[k] === 0);
  const RESUME_NOTE = `Any résumé text works; MyBTP's tutorial text is in SAP's page. Keep a name, an email and a phone number in it to see masking later.`;
  const consumption = (slug, extra, noFilters) => PR.tut(slug, Object.assign({
    about: 'Use the orchestration service in AI Launchpad to send a templated prompt to a model: write a prompt with a variable, pick the model and run it.',
    learn: ['How the templating module uses variables like {{?candidate_resume}}', 'How to choose a model in Model Configuration', 'How to test an orchestration workflow'],
    intro: `Use resource group ${m(L.rg)}: it has a running orchestration deployment.`,
    paths: {
      lp: { label: 'SAP AI Launchpad', steps: [
        S_WS,
        { t: 'Check the orchestration deployment', d: `Open <b>ML Operations › Deployments</b> in ${m(L.rg)}: onboarding created a <b>Running</b> orchestration deployment there. Only if none is listed, create one (SAP marks this optional): <b>ML Operations › Configurations › Create</b>, Name ${code('orchestration')}, Scenario ${code('orchestration')}, Version ${code('0.0.1')}, Executable ${code('orchestration')}, then <b>Create Deployment</b> and wait for <b>Running</b>.`, go: LPH('deployments'), ok: x => x.visited(/^#\/launchpad\/deployments/) && orchRunning((S.ai || {}).rg) },
        S_ORCH,
        { t: 'Write the user message with a variable', d: `In <b>Templating</b> on the <b>User</b> tab enter ${code("Here is a candidate's resume: {{?candidate_resume}}")}. The variable <b>candidate_resume</b> is created; give it a default value (the résumé text).`, note: RESUME_NOTE, go: LPH('orchestration'), ok: x => draftHas(x, d => userHas(d, /\{\{\s*\?candidate_resume\s*\}\}/)) || runs(x, e => hasVar(e, 'candidate_resume')) },
        { t: 'Add the system message', d: 'Add a <b>System</b> message: you are an HR assistant; summarize the CV in 10 sentences, with qualifications, experience and achievements.', go: LPH('orchestration'), ok: x => draftHas(x, sysHas) || runs(x, e => (e.roles || []).includes('system')) },
        ...(noFilters ? [] : [
        { t: 'Leave Data Masking empty and set Input Filtering', d: 'Turn on the advanced modules. <b>Data Masking</b>: mode <b>Anonymize</b> with no data types (masking is the next tutorial). <b>Input Filtering</b>: on the Azure Content Safety tab select <b>Hate</b>, <b>Self-Harm</b>, <b>Sexual</b> and <b>Violence</b> and move each slider to the left, <b>Allow Safe, Block Low, Medium and High</b>.', go: LPH('orchestration'), ok: x => draftHas(x, d => strict(d.on.fin, d.fin)) || runs(x, e => strict((e.on || {}).fin, e.fin)) }]),
        { t: 'Pick the model', d: 'In <b>Model Configuration</b> choose a model that the orchestration deployment offers, for example GPT-5 mini or Claude.', go: LPH('orchestration'), ok: x => draftHas(x, d => !!d.model) && x.visited(/^#\/launchpad\/orchestration/) },
        ...(noFilters ? [] : [
        { t: 'Set Output Filtering the same way', d: 'In <b>Output Filtering</b> select the same four categories, each at <b>Allow Safe, Block Low, Medium and High</b>.', go: LPH('orchestration'), ok: x => draftHas(x, d => strict(d.on.fout, d.fout)) || runs(x, e => strict((e.on || {}).fout, e.fout)) }]),
        S_RUN('Run the workflow and read the result', 'Choose <b>Test</b>, check the value of <b>candidate_resume</b> and choose <b>Run</b>. The <b>Result</b> shows the summary with every module in green. It contains the contact data, which the next tutorial masks.', e => hasVar(e, 'candidate_resume') && (e.roles || []).includes('system') && (noFilters || strict((e.on || {}).fin, e.fin) && strict((e.on || {}).fout, e.fout))),
        Object.assign({}, S_SAVE_CFG, { t: 'Save the configuration (optional in SAP\'s tutorial)', manual: false }),
      ] },
      py: { label: 'Python SDK', disabled: CODE_LATER, steps: [] },
      js: { label: 'JavaScript SDK', disabled: CODE_LATER, steps: [] },
    },
  }, extra || {}));
  consumption('ai-core-orchestration-consumption');
  consumption('ai-core-orchestration-consumption-v2', { about: 'The orchestration consumption tutorial for the v2 orchestration API: build a templated prompt in AI Launchpad, pick a model and run it. This version leaves the optional modules (masking, filtering) for the next tutorial.' }, true);

  const MASK5 = ['profile-email', 'profile-org', 'profile-person', 'profile-phone', 'profile-username-password'];
  const optional = (slug, extra, save) => PR.tut(slug, Object.assign({
    about: 'Add the optional orchestration modules to a sentiment analysis prompt: data masking, translation, and input and output content filtering, then compare what the model gets and returns.',
    learn: ['Anonymization versus pseudonymization in data masking', 'How input and output translation work', 'How content filter levels for hate, self-harm, sexual content and violence work'],
    intro: `Use resource group ${m(L.rg)}: it has a running orchestration deployment.`,
    paths: {
      lp: { label: 'SAP AI Launchpad', steps: [
        S_WS, S_ORCH,
        { t: 'Template: the support request', d: `On the <b>User</b> tab enter ${code('Please analyze the sentiment of the following support request: {{?support_text}}')} and give <b>support_text</b> a default value (the German support e-mail from SAP's tutorial, with a name, an order number and a phone number).`, go: LPH('orchestration'), ok: x => draftHas(x, d => userHas(d, /\{\{\s*\?support_text\s*\}\}/)) || runs(x, e => hasVar(e, 'support_text')) },
        { t: 'Template: the system message', d: 'Add a <b>System</b> message: you are a customer support assistant; return whether the sentiment is positive, neutral or negative, with a one-line reason.', go: LPH('orchestration'), ok: x => draftHas(x, sysHas) },
        { t: 'Data masking: anonymize five kinds of data', d: 'Switch on <b>Data Masking</b>, keep the mode <b>Anonymize</b> and check exactly these five types: <b>Email Addresses</b>, <b>Organizations</b>, <b>Person Names</b>, <b>Phone Numbers</b> and <b>Usernames and Passwords</b> (SAP’s text uses the older names Email Address, Organization Name, Person’s Name, Person’s Phone Number, Username & Password).', go: LPH('orchestration'), ok: x => draftHas(x, d => d.on.mask && d.mask.method === 'anonymization' && MASK5.every(k => d.mask.types.includes(k))) || runs(x, e => e.on.mask && e.mask && e.mask.method === 'anonymization' && MASK5.every(k => e.mask.types.includes(k))) },
        { t: 'Translation: German in, German out', d: 'Switch on <b>Input Translation</b>: Source Language <b>German</b>, Target Language <b>English</b>. Switch on <b>Output Translation</b>: Source Language <b>English (United States)</b>, Target Language <b>German</b>.', go: LPH('orchestration'), ok: x => draftHas(x, d => d.on.tin && d.on.tout && trOk(d)) || runs(x, e => e.on.tin && e.on.tout && trOk(e)) },
        { t: 'Input filtering: Azure Content Safety and Llama Guard 3', d: 'Switch on <b>Input Filtering</b>. On the <b>Azure Content Safety</b> tab check <b>Select All</b>: Hate, Self-Harm, Sexual and Violence stay at the default <b>Allow Safe and Low, Block Medium and High</b> (4/4). On the <b>Llama Guard 3</b> tab check <b>Select All</b> as well (14/14).', go: LPH('orchestration'), ok: x => draftHas(x, d => azAt(d.on.fin, d.fin, 2) && d.fin.lg.length === 14) || runs(x, e => azAt((e.on || {}).fin, e.fin, 2) && e.fin.lg.length === 14) },
        { t: 'Model and output filtering', d: 'In <b>Model Configuration</b> pick a model that suits text classification, for example GPT-5.4 or Claude. Switch on <b>Output Filtering</b>: Azure Content Safety <b>Select All</b> (4/4) at <b>Allow Safe and Low, Block Medium and High</b>; leave Llama Guard 3 empty (0/14).', go: LPH('orchestration'), ok: x => draftHas(x, d => !!d.model && azAt(d.on.fout, d.fout, 2)) || runs(x, e => azAt((e.on || {}).fout, e.fout, 2)) },
        S_RUN('Run and look at the masked, filtered result', 'Choose <b>Test</b>, then <b>Run</b>. In the result and the trace, names, e-mail and phone are masked before the model saw them, and the answer comes back in German.', e => e.on.mask && e.on.fin && e.on.fout && e.on.tin && e.on.tout),
        ...(save ? [Object.assign({}, S_SAVE_CFG, { t: 'Save the configuration for later (optional in SAP\'s tutorial)' })] : []),
      ] },
      py: { label: 'Python SDK', disabled: CODE_LATER, steps: [] },
      js: { label: 'JavaScript SDK', disabled: CODE_LATER, steps: [] },
    },
  }, extra || {}));
  optional('ai-core-orchestration-consumption-opt');
  optional('ai-core-orchestration-consumption-opt-v2', { about: 'The optional orchestration modules with the v2 orchestration API: data masking, translation and content filtering around a sentiment analysis prompt.' }, true);

  // prompt registry: the template file lives in your own GitHub repository, pushed from Business Application Studio
  const PT_FILE = 'LearningScenarios/multi_task.prompttemplate.ai.sap.yaml';
  const ownApps = () => ((S.ai || {}).apps || []).filter(ap => { const k = window.BAS && BAS.ghKey ? BAS.ghKey(ap.repo) : ''; return k && S.gh && S.gh[k] && ap.sync; });
  const ptSynced = ver => ownApps().some(ap => (ap.sync.resources || []).some(r => r.kind === 'PromptTemplate' && r.id === 'multi_task' && r.version === ver && r.status === 'Synced'));
  const ptHead = ver => { const t = ((S.ai || {}).templates || []).find(x => x.name === 'multi_task' && x.version === ver && x.managedBy === 'declarative'); return t && t.revs ? t.revs[t.revs.length - 1] : null; };
  const pushedRepo = () => Object.keys(S.gh || {}).find(k => Object.keys(S.gh[k].files || {}).includes(PT_FILE));
  PR.tut('ai-core-genaihub-prompt-registry', {
    about: 'Manage prompt templates declaratively: a YAML file in your Git repository, synced by an SAP AI Core application into the prompt registry, then used in an orchestration workflow.',
    learn: ['The *.prompttemplate.ai.sap.yaml file format', 'How Git repositories and applications sync content to SAP AI Core', 'How to use a registry template in orchestration', 'How a new version in Git becomes a new template version'],
    intro: `You write the template in Business Application Studio and push it to your own GitHub repository ${code('https://github.com/<your GitHub user>/' + L.gitRepo)} (MyBTP keeps pushed files; nothing leaves your browser). SAP AI Core then reads it through the application ${code(L.gitApp)} (path ${code('LearningScenarios')}).`,
    steps: [
      S_WS,
      { t: 'Write the template file and push it to Git', d: `In Business Application Studio open a terminal in ${code('~/projects')}: ${code('mkdir -p ' + L.gitRepo + '/LearningScenarios && cd ' + L.gitRepo)}. Create ${code(PT_FILE)} with ${code('name: multi_task')}, ${code('version: 1.1.1')}, ${code('scenario: multi-task-processing')} and a ${code('spec')} whose ${code('template')} has a system message ${code('"{{ ?instruction }}"')} and a user message ${code('"Take {{ ?user_input }} from here"')}; add ${code('defaults')} for both variables and, if you like, ${code('additionalFields')} (free metadata such as isDev or blockedModels). Then ${code('git init')}, ${code('git add .')}, ${code('git commit -m "Add multi_task template"')}, ${code('git remote add origin https://github.com/<your GitHub user>/' + L.gitRepo + '.git')} and ${code('git push -u origin main')}.`, note: 'The file name must end with .prompttemplate.ai.sap.yaml. defaults and additionalFields are optional.', go: '#/bas', ok: x => x.did('git-push', e => (e.files || []).includes(PT_FILE)) || !!pushedRepo() && x.visited(/^#\/bas/) },
      { t: 'Add your Git repository', d: `In AI Launchpad open <b>SAP AI Core Administration › Git Repositories</b> and choose <b>Add</b>: URL ${code('https://github.com/<your GitHub user>/' + L.gitRepo)} (the same as your push), your GitHub user name and a personal access token as password. The password is only checked when an application reads the repository. Onboarding takes a few seconds.`, note: `If this URL is onboarded from an earlier exercise, keep it and check that it is Completed.`, go: LPH('git'), ok: x => { const k = pushedRepo(); return !!k && ((S.ai || {}).gitRepos || []).some(r => r.status === 'COMPLETED' && window.BAS && BAS.ghKey(r.url) === k); } },
      { t: 'Create an application for the folder', d: `In <b>Applications</b> choose <b>Create</b>: name ${code(L.gitApp)}, Repository URL of your repository, Path ${code('LearningScenarios')}, Revision ${code('HEAD')} (always the newest commit).`, note: `If ${L.gitApp} exists from an earlier exercise with this URL, open it instead.`, go: LPH('apps'), ok: x => ownApps().some(ap => /^learningscenarios$/i.test(String(ap.path || '').replace(/^\/+|\/+$/g, ''))) },
      { t: 'Sync the application', d: `Open ${m(L.gitApp)} and choose <b>Sync</b>. The status turns <b>Synced</b> and <b>Healthy</b>, and the resources list ${code('multi_task')} of kind <b>PromptTemplate</b>.`, go: LPH('apps'), ok: () => ptSynced('1.1.1') },
      { t: 'Check the scenario', d: `Open <b>ML Operations › Scenarios</b>. The scenario of your file, ${code('multi-task-processing')}, is listed (with no executables: it only holds prompt templates).`, go: LPH('scenarios'), ok: x => x.visited(/^#\/launchpad\/scenarios/) && ptSynced('1.1.1') && !!(window.ML && ML.scen && ML.scen('multi-task-processing')) },
      { t: 'Find the template in Prompt Management', d: 'Open <b>Generative AI Hub › Prompt Management</b>, tab <b>Templates</b>. <b>multi_task</b> 1.1.1 is marked <b>declarative</b>: you change it only in Git.', go: LPH('prompts'), ok: x => x.visited(/^#\/launchpad\/prompts/) && ptSynced('1.1.1') },
      { t: 'Build the workflow with the template', d: `In <b>Orchestration</b> choose <b>Create</b> and keep Grounding off. In <b>Templating</b> choose <b>Select Template</b> and pick <b>multi_task</b> 1.1.1. Switch on the advanced modules: <b>Data Masking</b> with <b>Person Names</b> and <b>Organizations</b>; <b>Input Filtering</b> and <b>Output Filtering</b> with Azure Content Safety <b>Select All</b> at <b>Allow Safe and Low, Block Medium and High</b>; pick a model in <b>Model Configuration</b>.`, go: LPH('orchestration'), ok: x => draftHas(x, d => userHas(d, /Take \{\{\s*\?user_input\s*\}\} from here/) && d.on.mask && ['profile-person', 'profile-org'].every(k => d.mask.types.includes(k)) && azAt(d.on.fin, d.fin, 2) && azAt(d.on.fout, d.fout, 2)) || runs(x, e => /Take .* from here/.test(e.text || '') && e.on.mask && azAt(e.on.fin, e.fin, 2)) },
      S_RUN('Test it with your own values', `Choose <b>Test</b>. Set <b>instruction</b> to a task such as ${code('Give a short explanation of SAP AI Core and its main functions.')} and <b>user_input</b> to a question such as ${code('What can SAP AI Core do?')}, then <b>Run</b>. The answer follows your instruction; masking and filtering ran around the model.`, e => hasVar(e, 'instruction') && hasVar(e, 'user_input') && e.on.mask && azAt(e.on.fin, e.fin, 2) && azAt(e.on.fout, e.fout, 2)),
      { t: 'Publish version 1.1.2 with a new task', d: `Change the file in Business Application Studio: keep ${code('name')} and ${code('scenario')}, raise ${code('version')} to ${code('1.1.2')} and replace only the ${code('spec')} with another task, for example text expansion (a system message asking to turn short notes into a full paragraph, a user message ${code('"{{ ?input_text }}"')} and a default for input_text). Commit, ${code('git push')}, then choose <b>Sync</b> in ${m(L.gitApp)}. Prompt Management now has <b>multi_task</b> 1.1.2 next to 1.1.1.`, go: '#/bas', ok: () => ptSynced('1.1.2') && !!ptHead('1.1.2') },
      S_RUN('Run the new version', 'In Orchestration choose <b>Select Template</b> again, pick <b>multi_task</b> 1.1.2, fill its variable and run. The same workflow now does the new task.', e => { const h = ptHead('1.1.2'); const c = h && (h.messages || []).map(mm => mm.content).find(s2 => s2 && s2.trim()); return !!c && (e.text || '').includes(c.replace(/\{\{\s*\?\s*([\w-]+)\s*\}\}/g, '{{?$1}}').slice(0, 40)); }),
    ],
  });

  // the orchestration service runs per resource group, so a new grounding group needs its own deployment
  const orchRunning = rg => ((S.ai || {}).deployments || []).some(d => d.rg === rg && d.status === 'RUNNING' && (((S.ai || {}).configs || []).find(c => c.id === d.config) || {}).scenario === 'orchestration');
  const S_ORCH_DEP = { t: 'Deploy orchestration in the grounding resource group', d: `Orchestration runs per resource group. With ${m(L.rgG)} selected open <b>ML Operations › Configurations › Create</b>: name ${m('orchestration-grounding')}, scenario ${m('orchestration')}, executable ${m('orchestration')}; then <b>Create Deployment</b> and wait for <b>Running</b>. If one runs there already (from an earlier exercise), just check it under <b>ML Operations › Deployments</b>.`,
    go: LPH('configs'), ok: x => { const a = S.ai || {}; const r = (a.rgs || []).find(g => g.id === a.rg); return !!(r && r.grounding && orchRunning(r.id)); } };
  const gsDone = x => x.added('gs').some(gsGround) || x.all('gs').some(s => gsGround(s) && s.rg === (S.ai || {}).rg) && x.visited(/^#\/launchpad\/generic/);
  // SAP's use case: a SharePoint site with job descriptions, and a request that needs one of them
  const JD = PR.JD = { site: 'HR_job_descriptions', path: 'Shared Documents/Job descriptions', role: 'Senior Developer for AI Projects', q: 'Summarize the job description Senior Developer for AI Projects and generate 10 technical interview questions for it.' };
  const groundingSteps = (opts) => [
    S_WS,
    { t: 'Create a resource group for grounding', d: `Open <b>SAP AI Core Administration › Resource Groups</b> and choose <b>Create</b>. Enter the ID ${code(L.rgG)} and add the label ${code('document-grounding')} = ${code('true')} (the labels subaccount_id, zone_id and instance_id are optional).`, note: `If ${L.rgG} exists from an earlier grounding exercise, open it and check the label instead.`, go: LPH('rgs'), ok: x => x.added('rg').some(r => r.grounding) || x.all('rg').some(r => r.grounding && x.visited(new RegExp(`^#/launchpad/rgs/${reEsc(r.id)}`)) && r.id !== 'grounding') },
    { t: 'Select the grounding resource group', d: `In the header (or in Workspaces) switch to the resource group ${m(L.rgG)}.`, go: LPH('workspaces'), ok: x => { const a = S.ai || {}; const r = (a.rgs || []).find(g => g.id === a.rg); return !!(r && r.grounding); } },
    S_ORCH_DEP,
    { t: 'Create a generic secret for the document store', d: `In <b>Generic Secrets</b> choose <b>Add</b> at resource group level (${code(L.rgG)}). Name it ${code(L.gsec)}, enter the credentials as JSON with base64 values (${opts.store === 'sp' ? 'SharePoint: url, clientId, clientSecret, tokenServiceURL, user, password' : 'SharePoint, or S3: url, access key, secret key, bucket, region'}) and the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}.`, go: LPH('generic'), ok: gsDone },
    { t: 'Create the data repository (pipeline)', d: `Open <b>Generative AI Hub › Grounding Management</b> and choose <b>Create</b>. Keep the embedding model, pick the document store type (${opts.store === 'sp' ? 'MSSharePoint' : 'MSSharePoint or S3'}), the generic secret ${code(L.gsec)}${opts.jd ? ` and, as Document Store Name, the SharePoint site ${code(JD.site)}. It holds four job descriptions. The pipeline reads and embeds them.` : ', a name and the include paths. The pipeline reads and embeds the documents.'}`, go: LPH('grounding'), ok: x => x.added('repo').length > 0 },
    { t: 'Wait for the pipeline to finish', d: 'Open the data repository. Its status turns <b>Completed</b> when all documents are indexed; you can search it under <b>Grounding Management › Search</b>.', go: LPH('grounding'), ok: x => x.added('repo').some(r => r.status === 'FINISHED') },
    S_ORCH,
    { t: 'Switch on grounding in the workflow', d: `Switch on the <b>Grounding</b> module. Keep the input variable ${code('grounding_input_variable_1')} and output ${code('grounding_output_variable')}, and pick your data repository. In the user message use both, for example ${code('Request: {{?grounding_input_variable_1}}')} and in the next line ${code('Context: {{?grounding_output_variable}}')}.`, go: LPH('orchestration'), ok: x => draftHas(x, d => d.on.grounding && userHas(d, /grounding_output_variable/)) || runs(x, e => e.on.grounding) },
  ].concat(opts.compare ? [S_RUN('Run without grounding', opts.jd ? `Switch Grounding off, enter ${code(JD.q)} as ${code('grounding_input_variable_1')} and ${code('no context')} as ${code('grounding_output_variable')}, and choose <b>Run</b>. The model only knows the title: it describes such a position in general and asks general questions.` : 'Switch Grounding off and run a question about your documents. The model answers from general knowledge, often wrongly.', e => !e.on.grounding)] : [])
    .concat([S_RUN(opts.compare ? 'Run with grounding and compare' : 'Run with grounding', opts.jd ? 'Switch Grounding on again and run the same request. The summary now has the facts of your document, and each question names the task or requirement behind it. The trace shows the chunks in the grounding result.' : 'Run with a question about your documents. The answer now uses the retrieved chunks; the trace shows the grounding result.', e => e.on.grounding)]);

  // SAP's AI Launchpad option of the orchestration grounding tutorials, with the AWS S3 document store (option 2)
  const GR = { rg: L.rgG, bucket: L.bucket || 'genai-practice-bucket', gs: 'aws-credentials-1', docs: 'facility-docs', q: 'Is there any complaint?', inV: 'groundingRequest', outV: 'groundingOutput', max: 10 };
  const GR_FILES = {
    'facility-requests-march.txt': 'Facility requests, March (MyBTP practice data)\n\nRiverfront Business Complex, cleaning: Complaint from the tenant on floor 4: the windows of the east wing were skipped again during the last cleaning round. It is the third time this quarter. Contact Mark Phillips asked for a fix before the end of the month.\n\nHarbour View Offices, heating: Radiators in meeting room 2 are cold in the morning. The caretaker bled them; the request is closed.\n\nGreen Park Tower, lifts: Lift B stopped between floors for ten minutes. The maintenance company replaced a door sensor. No one was hurt.\n',
    'service-feedback.md': '# Service feedback (MyBTP practice data)\n\nRiverfront Business Complex: Reception thanks the security team for the quick help during the fire drill.\n\nHarbour View Offices: Complaint about the noise of the new air handling unit on the roof. Facility management will add sound insulation in April.\n\nGreen Park Tower: Positive feedback on the new bicycle parking.\n',
  };
  const grKey = n => `${GR.docs}/${n}`;
  const grIn = () => !!(window.AIC && AIC.os && Object.keys(GR_FILES).every(n => AIC.os.get(GR.bucket, grKey(n))));
  window.PR_GR_PUT = () => { if (!(window.AIC && AIC.os)) return; Object.entries(GR_FILES).forEach(([n, t]) => { AIC.os.put(GR.bucket, grKey(n), t); PR.emit('s3-put', { bucket: GR.bucket, key: grKey(n), via: 'practice' }); });
    toast(`Uploaded ${Object.keys(GR_FILES).length} documents to s3://${GR.bucket}/${GR.docs}/`); PR.forceDraw && PR.forceDraw(); };
  const grRg = () => ((S.ai || {}).rgs || []).find(g => g.id === GR.rg);
  const grSec = () => ((S.ai || {}).genericSecrets || []).find(g => g.name === GR.gs && g.rg === GR.rg);
  const grRepos = () => ((S.ai || {}).repos || []).filter(r => r.rg === GR.rg && r.secret === GR.gs && r.store === 'S3');
  const grRepoOk = r => r.status === 'FINISHED' && (r.docs || []).some(d => Object.keys(GR_FILES).includes(d.name || d));
  const grDraft = d => d.on.grounding && d.g.inputs.includes(GR.inV) && d.g.output === GR.outV && d.g.repos.some(id => grRepos().some(r => r.id === id && grRepoOk(r)));
  const grLp = () => [
    { t: 'Open your workspace', d: `In <b>Workspaces</b> select the connection ${m(L.conn)} (or ${m(L.connSeed)}). SAP AI Core Administration, ML Operations and Generative AI Hub appear in the side navigation.`, go: LPH('workspaces'), ok: x => !!(S.ai || {}).conn && x.visited(/^#\/launchpad/) },
    { t: `Create the resource group ${GR.rg}`, d: `Open <b>SAP AI Core Administration › Resource Groups</b> and choose <b>Create</b>. Resource Group ID ${code(GR.rg)} (it must be unique). The label keys ${code('subaccount_id')}, ${code('zone_id')} and ${code('instance_id')} are offered; fill them if you want. Add the label ${code('document-grounding')} with the value ${code('true')}: only resource groups with this label can use grounding. Choose <b>Create</b>; the tile appears in All Resource Groups.`,
      note: `If ${GR.rg} exists from an earlier grounding exercise, open it and check the label instead.`, go: LPH('rgs'), ok: x => { const r = grRg(); return !!(r && r.grounding) && (x.added('rg').some(g => g.id === GR.rg) || x.visited(/^#\/launchpad\/rgs/)); } },
    { t: `Select ${GR.rg}`, d: `In the header (or in Workspaces) switch to the resource group ${m(GR.rg)}. Everything below lives in it.`, go: LPH('workspaces'), ok: () => (S.ai || {}).rg === GR.rg && !!(grRg() || {}).grounding },
    Object.assign({}, S_ORCH_DEP, { ok: () => orchRunning(GR.rg) }),
    { t: 'Put your documents into the S3 bucket', d: `The grounding pipeline reads the documents from your bucket. SAP's tutorial uses your own files; MyBTP has two practice documents about facility requests (cleaning, heating, lifts, noise). <a href="#" onclick="PR_GR_PUT();return false">Upload them to ${code(`s3://${GR.bucket}/${GR.docs}/`)}</a>, or copy your own .txt or .md files there with ${code('aws s3 cp')} in a terminal of your BAS dev space.`,
      note: 'AI Launchpad has no upload step: the bucket is filled with your own S3 tool.', go: LPH('generic'), ok: grIn },
    { t: `Add the generic secret ${GR.gs}`, d: `Open <b>SAP AI Core Administration › Generic Secrets</b>, switch to resource-group level and choose <b>Add</b>. Resource Group ${m(GR.rg)}, Name ${code(GR.gs)} (lowercase letters, numbers and hyphens; no hyphen at the start or end). In <b>Secret</b> enter JSON with ${['access_key_id', 'secret_access_key', 'bucket', 'host', 'region', 'url', 'username', 'authentication', 'description', 'type', 'proxyType'].map(code).join(', ')}: the practice AWS keys ${code(L.awsKey || 'AKIAMYBTPPRACTICE01')} and ${code(L.awsSecret || 'practice-secret-key')}, bucket ${code(GR.bucket)}, host ${code('s3-eu-central-1.amazonaws.com')}, region ${code('eu-central-1')}, url ${code('https://s3-eu-central-1.amazonaws.com')}, authentication ${code('NoAuthentication')}, type ${code('HTTP')}, proxyType ${code('Internet')}. Then <b>Add Labels</b>: ${code('document-grounding')} = ${code('true')} and ${code('documentRepositoryType')} = ${code('S3')} (the prefix ${code('ext.ai.sap.com/')} is already there). Choose <b>Add</b>.`,
      note: `If ${GR.gs} exists in ${GR.rg} from the grounding evaluation tutorial, keep it. SAP asks for base64 values in the API; MyBTP takes plain or base64.`, go: LPH('generic'), ok: () => { const g = grSec(); return !!(g && g.grounding && g.repoType === 'S3' && g.bucket === GR.bucket); } },
    { t: 'Create the data repository', d: `Open <b>Generative AI Hub › Grounding Management</b> and choose <b>Create</b>. Embedding Model: keep ${m('Text Embedding 3 Large')}. Document Store Type <b>S3</b>. Document Grounding Generic Secret ${code(GR.gs)}. The bucket, region and keys come from the secret. Include Paths are optional; add ${code(GR.docs)} so that only these documents are read. Choose <b>Create</b>.`,
      go: LPH('grounding'), ok: x => x.added('repo').some(r => r.rg === GR.rg && r.secret === GR.gs && r.store === 'S3') || grRepos().length > 0 && x.visited(/^#\/launchpad\/grounding/) },
    { t: 'Wait until the pipeline is completed', d: `Open the data repository (its name is ${code('pipeline-<id>-collection')}). The status turns <b>Completed</b> when the documents are split into chunks and embedded; the documents list shows ${Object.keys(GR_FILES).map(m).join(' and ')}.`,
      go: LPH('grounding'), ok: () => grRepos().some(grRepoOk) },
    S_ORCH,
    { t: 'Configure the grounding module', d: `In the workflow select <b>Grounding</b> and switch it on. <b>Input Variables</b>: replace ${code('grounding_input_variable_1')} with ${code(GR.inV)} (type the name in the template first, or pick it). <b>Output Variable</b>: ${code(GR.outV)}. <b>Selected Sources</b>: choose <b>Add Data Repository</b> and pick your ${code('pipeline-…-collection')}; set <b>Max Chunks</b> to ${code(String(GR.max))}. With no source selected, grounding searches all repositories.`,
      go: LPH('orchestration'), ok: x => draftHas(x, d => grDraft(d) && ((d.g.lim || {})[d.g.repos[0]] || {}).n === GR.max) || runs(x, e => e.on.grounding && hasVar(e, GR.inV)) },
    { t: 'Write the prompt with both variables', d: `In <b>Templating</b> write a <b>User</b> message in your own words: answer briefly and only from the context, and say so when the context does not hold the answer. End it with ${code(`Request: {{?${GR.inV}}} Context: {{?${GR.outV}}}`)}. In <b>Variable Definitions</b> give ${code(GR.inV)} the default ${code(GR.q)}; ${code(GR.outV)} is filled by grounding.`,
      go: LPH('orchestration'), ok: x => draftHas(x, d => userHas(d, new RegExp(`\\{\\{\\s*\\?${GR.inV}\\s*\\}\\}`)) && userHas(d, new RegExp(`\\{\\{\\s*\\?${GR.outV}\\s*\\}\\}`))) || runs(x, e => hasVar(e, GR.inV) && hasVar(e, GR.outV)) },
    { t: 'Pick the model', d: 'In <b>Model Configuration</b> choose a model of the orchestration deployment. With no model chosen the default is used. Extra parameters (for example n for several answers) go in the JSON field.', go: LPH('orchestration'), ok: x => draftHas(x, d => !!d.model && d.on.grounding) },
    S_RUN('Test the workflow', `Switch from <b>Build</b> to <b>Test</b>, check the orchestration deployment, keep ${code(GR.q)} as ${code(GR.inV)} and choose <b>Run</b>. All modules turn green and the answer names the complaints from your documents (the skipped east-wing windows, the rooftop noise). The <b>Trace</b> tab shows the retrieved chunks.`,
      e => e.on.grounding && hasVar(e, GR.inV) && hasVar(e, GR.outV) && e.repos > 0),
  ];
  const grUse = () => [['Resource group', `${m(GR.rg)} with label ${m('document-grounding')} = ${m('true')}`], ['Documents', `${m(`s3://${GR.bucket}/${GR.docs}/`)}`], ['Generic secret', `${m(GR.gs)} in ${m(GR.rg)}, labels document-grounding and documentRepositoryType S3`], ['Data repository', `${m('pipeline-<id>-collection')}, type S3`], ['Grounding variables', `${m(GR.inV)} in, ${m(GR.outV)} out, Max Chunks ${GR.max}`]];

  PR.tut('ai-core-orchestration-grounding', {
    about: 'Ground the answers of an orchestration workflow on your own documents: a resource group with the grounding label, a generic secret for the document store, a data repository, and the grounding module.',
    learn: ['Why grounding needs its own resource group label', 'How generic secrets hold document store credentials', 'How the grounding module feeds retrieved chunks into the prompt'],
    use: grUse(), paths: { lp: { label: 'SAP AI Launchpad (S3 document store)', steps: grLp() }, py: { label: 'Python SDK', disabled: CODE_LATER, steps: [] }, bruno: { label: 'Bruno', disabled: CODE_LATER, steps: [] } },
  });
  PR.tut('ai-core-orchestration-grounding-v2', {
    about: 'Grounding with the v2 orchestration API: set up the grounding resource group, generic secret and pipeline, then add the grounding module to the workflow and get context-aware answers.',
    learn: ['Pipeline API versus Vector API for data ingestion', 'How to find the data repository ID', 'How to configure the grounding module in a v2 workflow'],
    use: grUse(), paths: { lp: { label: 'SAP AI Launchpad (S3 document store)', steps: grLp() }, js: { label: 'JavaScript SDK', disabled: CODE_LATER, steps: [] }, py: { label: 'Python SDK', disabled: CODE_LATER, steps: [] } },
  });
  PR.tut('ai-core-orchestration-grounding-jd', {
    about: 'Generate interview questions from a job description kept in SharePoint: a generic secret, a grounding pipeline, then orchestration with and without grounding.',
    learn: ['How a SharePoint document store is connected', 'How grounding changes the answer for the same prompt'],
    intro: 'SAP\'s tutorial sends these as Bruno requests. MyBTP has no Bruno yet, so you do the same calls on the AI Launchpad screens.',
    paths: { lp: { label: 'SAP AI Launchpad (instead of Bruno)', steps: groundingSteps({ store: 'sp', compare: true, jd: true }) }, bruno: { label: 'Bruno', disabled: CODE_LATER, steps: [] } },
  });

  /* ===================== Evaluation and prompt optimization ===================== */
  const EVS = 'genai-evaluations';
  const opJob = (x, kind, st) => x.added('opjob').some(j => j.kind === kind && (!st || j.status === st));
  const S_ART = (scen, label) => ({
    t: 'Register the dataset as an artifact',
    d: `Upload the dataset to your bucket, then in <b>Generative AI Hub › Optimizations</b> open the <b>Artifacts</b> tab and choose <b>Add</b>: scenario ${code(scen)}, a name, the object store and sub-folder path${label ? `, and the label ${code(label)} = ${code('true')}` : ''}.`,
    note: 'In MyBTP you can upload the file in the wizard instead of a real bucket.',
    go: LPH('optimizations?tab=artifacts'), ok: x => x.added('opart').some(a => a.kind === 'dataset' && a.scenario === scen),
  });
  const S_TPL = (scen, what) => ({
    t: 'Create the prompt template',
    d: `Open <b>Generative AI Hub › Prompt Editor</b>${what ? `, ${what}` : ''}. Use variables for the dataset columns (for example ${code('{{?question}}')}), then <b>Save Template</b> with the scenario ${code(scen)}, a name and a version.`,
    go: LPH('prompt-editor'), ok: x => x.added('tpl').some(o => o.t.scenario === scen),
  });
  const S_EVAL_JOB = {
    t: 'Create and run the evaluation',
    d: 'In <b>Optimizations</b> choose <b>Create › Evaluation</b>. Pick the dataset artifact, the prompt template (or an orchestration configuration), one or more models, and the metrics (for example Pointwise Answer Relevance, BERT Score, Content Filter). Review and create; the job starts.',
    go: LPH('optimizations/new/evaluation'), ok: x => opJob(x, 'evaluation'),
  };
  const S_EVAL_DONE = { t: 'Wait until the job is completed', d: 'In the <b>Jobs</b> tab the status goes from Pending to Running to <b>Completed</b>.', go: LPH('optimizations?tab=jobs'), ok: x => opJob(x, 'evaluation', 'COMPLETED') };
  const S_EVAL_VIEW = { t: 'Analyze the results', d: 'Open the <b>Runs</b> tab: one run per model. Open a run for its metric scores, or select several and choose <b>Compare</b> to see the models side by side.', go: LPH('optimizations'), ok: x => opJob(x, 'evaluation', 'COMPLETED') && (x.visited(/^#\/launchpad\/optimizations\/(run|compare)/)) };
  const S_CLEAN = { t: 'Delete what you no longer need', d: 'Delete the evaluation job and, if you want, the artifacts and the template you created. Deleting a job also removes its runs.', go: LPH('optimizations?tab=jobs'), ok: x => x.did('opjob-delete', e => (e.kinds || []).includes('evaluation')) || x.did('aicore-api', e => e.m === 'DELETE' && /\/v2\/lm\/executions\//.test(e.p) && e.st < 300) };

  // Quickstart (ai-core-genaihub-evaluation), SAP AI Launchpad option, in SAP's order: workspace, object store secret, data in the
  // bucket, dataset artifact with the prompt-evaluation label, template in Prompt Management, evaluation job (test input, metrics,
  // additional configurations, review), the execution in ML Operations, run comparison, then delete the execution and configuration
  const QE = { os: 'genai-data', bucket: L.bucket || 'genai-practice-bucket', folder: 'genaiEvaluation/practice', file: 'testdata/medicalqna_dataset.csv', art: 'genai-eval-test-data', desc: 'Demo artifacts for evaluation flow.', tpl: 'prompt-registry-eval-acc-test', ver: '1.0.0',
    mets: ['BERT Score', 'Pointwise Answer Relevance', 'Pointwise Correctness', 'Pointwise Instruction Following'] };
  const qeKey = () => `${QE.folder}/${QE.file}`;
  const qeInBucket = () => !!(window.AIC && AIC.os && AIC.os.get(QE.bucket, qeKey()));
  window.PR_QE_PUT = () => { const csv = window.PY_FILE && PY_FILE('medicalqna_dataset.csv'); if (!csv || !(window.AIC && AIC.os)) return; AIC.os.put(QE.bucket, qeKey(), csv); PR.emit('s3-put', { bucket: QE.bucket, key: qeKey(), via: 'practice' }); toast(`Uploaded to s3://${QE.bucket}/${qeKey()}`); PR.forceDraw && PR.forceDraw(); };
  const qeTpl = t => t.name === QE.tpl && t.scenario === EVS && t.version === QE.ver;
  const QOC = 'evaluation_orchestration_registry';
  const qeOcs = () => ((S.ai || {}).orchCfgs || []).filter(c => c.name === QOC && c.scenario === EVS);
  const qeJobsM = (x, o) => x.added('opjob').filter(j => j.kind === 'evaluation' && j.rg === L.rg && (o.mode === 'oc' ? j.cfg.mode === 'oc' && j.cfg.ocs.some(k => k.startsWith(QOC + '@')) : j.cfg.tpl === QE.tpl));
  const qeJobOkM = o => j => { const a = LP.op && LP.op.artById(j.cfg.ds); return (o.mode === 'oc' || j.cfg.models.length > 1) && a && a.name === QE.art && j.cfg.file === QE.file && o.mets.every(n => j.cfg.metrics.includes(n)) && +j.cfg.reps === 1; };
  const qeDoneM = (x, o) => qeJobsM(x, o).filter(qeJobOkM(o)).filter(j => j.status === 'COMPLETED');
  // SAP's AI Launchpad option of the two evaluation tutorials; o.mode 'pm' = prompt template + models (quickstart), 'oc' = orchestration configuration (comprehensive)
  const evalLp = o => [
    { t: 'Open your workspace and the resource group', d: `In <b>Workspaces</b> select the connection ${m(L.conn)} (or ${m(L.connSeed)}) and the resource group ${m(L.rg)}. SAP AI Core Administration, ML Operations and Generative AI Hub appear in the side navigation.`, go: LPH('workspaces'), ok: wsReady },
    { t: 'Check the orchestration deployment', d: `The evaluation calls the models through orchestration. Open <b>ML Operations › Deployments</b> in ${m(L.rg)}: an ${m('orchestration')} deployment must be <b>Running</b>. If there is none, create a configuration (scenario and executable ${m('orchestration')}) and a deployment from it.`,
      go: LPH('deployments'), ok: x => orchRunning(L.rg) && x.visited(/^#\/launchpad\/deployments/) },
    { t: `Add the object store secret ${QE.os}`, d: `Open <b>SAP AI Core Administration › Object Store Secrets</b> and choose <b>Add</b>. Resource Group ${m(L.rg)}, Name ${code(QE.os)}, Type <b>Amazon S3</b>, Path Prefix empty. Secret: Bucket ${code(QE.bucket)}, Endpoint ${code('s3-eu-central-1.amazonaws.com')}, Region ${code('eu-central-1')}, AWS Access Key ID ${code(L.awsKey || 'AKIAMYBTPPRACTICE01')}, AWS Secret Access Key ${code(L.awsSecret || 'practice-secret-key')}. Choose <b>Add</b>.`,
      note: `These are MyBTP practice keys, not real ones. In code view the secret is the JSON with AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY. If ${QE.os} exists from the other evaluation tutorial, keep it.`, go: LPH('os'), ok: () => ((S.ai || {}).osSecrets || []).some(s2 => s2.name === QE.os && (s2.rg || 'default') === L.rg && s2.bucket === QE.bucket) },
    { t: 'Put the test data into the bucket', d: `SAP's tutorial prepares ${code('medicalqna_dataset.csv')} (consumer health questions with reference answers) on your computer and uploads it with your own S3 tool to ${code(`s3://${QE.bucket}/${qeKey()}`)}. AI Launchpad has no step for this.<br>In MyBTP: <a href="#" onclick="PR_QE_PUT();return false">upload the practice file there</a>, or <a href="#" onclick="PY_SAMPLE('medicalqna_dataset.csv');return false">download it</a> and copy it with ${code(`aws s3 cp medicalqna_dataset.csv s3://${QE.bucket}/${qeKey()}`)} in a terminal of your BAS dev space (after ${code('aws configure set')} with the keys above).`,
      go: LPH('os'), ok: qeInBucket },
    { t: 'Register the data as a dataset artifact', d: `Open <b>Generative AI Hub › Optimizations</b>, tab <b>Artifacts</b>, and choose <b>Add</b>. Registration Mode <b>Existing URL</b>, Select Scenario ${code(EVS)}, Name ${code(QE.art)}, Description ${code(QE.desc)}, Select Object Store ${code(QE.os)}, Sub-folder path ${code(QE.folder)}. Choose <b>Add Labels</b>: key ${code('prompt-evaluation')} (the prefix ${code('ext.ai.sap.com/')} is already there), value ${code('true')}. Check the constructed URL ${code(`ai://${QE.os}/${QE.folder}`)}, then <b>Add</b>.`,
      note: `The Artifacts list opens filtered by Type: Dataset. If ${QE.art} exists in ${L.rg} from the other evaluation tutorial, open it to check its URL and label instead.`, go: LPH('optimizations?tab=artifacts'),
      ok: x => { const good = a => a.name === QE.art && a.scenario === EVS && a.rg === L.rg && a.url === `ai://${QE.os}/${QE.folder}` && a.labels.some(l => l.k === 'ext.ai.sap.com/prompt-evaluation' && l.v === 'true') && (a.files || []).some(f => f.path === QE.file);
        return x.added('opart').some(good) || x.all('opart').some(a => good(a) && x.visited(new RegExp(`^#/launchpad/optimizations/artifact/${reEsc(a.id)}`))); } },
  ].concat(o.mode === 'pm' ? [
    { t: 'Create the prompt template', d: `Open <b>Generative AI Hub › Prompt Management</b>, tab <b>Templates</b>, and choose <b>Create</b>; the Prompt Editor opens. In <b>Message Blocks</b> keep the <b>User</b> block and write your own instruction that ends with the variable, for example ${code('For the consumer health question below, list what the medicine helps with and its possible side effects: {{?question}}')}. <b>Variable Definitions</b> now lists ${code('question')}; leave its values empty. Choose <b>Save</b>: Scenario ${code(EVS)}, Name ${code(QE.tpl)}, Version ${code(QE.ver)}, then <b>Save</b>.`,
      go: LPH('prompts'), ok: x => x.added('tpl').some(t => qeTpl(t.t) && /\{\{\s*\?question\s*\}\}/.test(JSON.stringify(t.r.messages || t.t.messages || t.r))) },
    { t: 'Check the template in Prompt Management', d: `Back in <b>Prompt Management › Templates</b> find ${m(QE.tpl)}: scenario ${m(EVS)}, version ${m(QE.ver)}, Managed By <b>imperative</b> (saved through the API or AI Launchpad, not from Git). Open it to see its versions.`,
      go: LPH('prompts'), ok: x => ((S.ai || {}).templates || []).some(qeTpl) && x.visited(/^#\/launchpad\/prompts/) },
  ] : [
    { t: 'Save the prompt in an orchestration configuration', d: `This tutorial gives the prompt inline, in the orchestration registry. Open <b>Generative AI Hub › Orchestration</b> and choose <b>Create</b>. With Advanced <b>OFF</b> the modules are Prompt Template and Model Configuration. In <b>Prompt Template › Messages</b> choose <b>System</b> and write your own instruction with the variable, for example ${code('For the consumer health question below, list what the medicine helps with and its possible side effects: {{?question}}')}. In <b>Model Configuration</b> pick a model (for example Claude 4.5 Haiku). Choose <b>Save</b>: Orchestration Configuration Name ${code(QOC)}, Scenario Name ${code(EVS)}, then <b>Save</b>.`,
      go: LPH('orchestration'), ok: x => x.added('ocfg').some(v => v.c.name === QOC && v.c.scenario === EVS && /\?question/.test(JSON.stringify(v.r.spec || v.r))) },
    { t: 'Look at the metric evaluators', d: `Open <b>Optimizations</b>, tab <b>Metric Evaluators</b>. System metrics are <b>Computed</b> (BERT Score, BLEU, ROUGE, JSON Schema Match, Content Filter on Input and Output, Exact Match, Language Match) or <b>LLM-as-a-judge</b> (Pointwise Instruction Following, Correctness, Answer Relevance, Conciseness). Open ${m('BERT Score')}: it needs a reference column, which ${m('medicalqna_dataset.csv')} has.`,
      note: 'SAP\'s tutorial registers custom metrics with the API (POST /v2/lm/evaluationMetrics) and then picks them in the job. You can also try Create › Metric here; it is optional and not needed for this tutorial.', go: LPH('optimizations?tab=metrics'), ok: x => x.visited(/^#\/launchpad\/optimizations\/metric\//) },
  ]).concat([
    { t: 'Create the evaluation job', d: `Open <b>Optimizations</b>, choose <b>Create</b> and the task type <b>Evaluation</b>.<br><b>1. Select Test Input</b>: ${o.mode === 'pm' ? `Runs <b>Prompt and Model</b>, Select Prompt Template ${code(QE.tpl)}, Select Models: two or more (for example GPT-5.4 and Gemini 3.5 Flash; one run per model).` : `Runs <b>Orchestration Configuration</b>, Orchestration Configurations ${code(QOC)} (one run per configuration).`} Test Dataset: ${code(QE.art)}, File Type <b>CSV</b>, Dataset File ${code(QE.file)}, Number of test samples ${code('20')}. <b>Next</b>.<br><b>2. Select Metrics</b>: ${o.mets.map(code).join(', ')}. <b>Next</b>.<br><b>3. Additional Configurations</b>: Repetitions ${code('1')}; the Orchestration Deployment is filled with the running deployment of ${m(L.rg)}. <b>Review</b>.<br><b>4. Review</b>: check the summary and choose <b>Create</b>. The job starts its execution.`,
      note: `The step is done when a job with ${o.mode === 'pm' ? 'this template, two or more models' : 'this orchestration configuration'}, this dataset file, the four metrics and 1 repetition exists. If you missed something, create the job again.`, go: LPH('optimizations'), ok: x => qeJobsM(x, o).some(qeJobOkM(o)) },
    { t: 'Follow the execution in ML Operations', d: `Open <b>ML Operations › Executions</b>. The newest execution has the configuration ${m('genai-evaluation_autogenerated')}. Open it: the Current Status goes <b>Unknown → Pending → Running → Completed</b> (target status Completed). Choose the refresh icon to update it.`,
      go: LPH('executions'), ok: x => qeDoneM(x, o).some(j => x.visited(new RegExp(`^#/launchpad/executions/${j.id}`))) },
    { t: 'Look at the outputs of the execution', d: `In the completed execution: the <b>Overview</b> process flow shows the input artifact ${m(QE.art)} and the output artifacts ${m('evaluation_result')} (the SQLite results with every answer and score) and ${m('debug_files')}. The tab <b>Metric Resource › Metrics</b> lists the tracking metrics: the aggregated scores per run (label RUN), for example ${code('BERT Score/mean')}.`,
      go: LPH('executions'), ok: x => qeDoneM(x, o).length > 0 && x.did('ml-exec-tab', e => e.job && /^metric/.test(e.tab)) },
    o.mode === 'pm' ? { t: 'Compare the runs', d: `Open <b>Optimizations</b>, tab <b>Runs</b>. Your job wrote one run per model, named ${code(`Run-${QE.tpl}-<model>-<version>`)}. Open one for its scores, then select the runs of your job and choose <b>Compare</b>: Runs Comparison shows each metric (aggregated at run level) as bars per run.`,
      go: LPH('optimizations'), ok: x => qeDoneM(x, o).length > 0 && x.visited(/^#\/launchpad\/optimizations\/compare/) }
      : { t: 'View the results of the run', d: `Open <b>Optimizations</b>, tab <b>Runs</b>, and open the run of your job (named after ${m(QOC)}). It shows the score of each selected metric, for example BERT Score and how often the content filters were triggered. Select it with runs of other jobs and choose <b>Compare</b> to see them side by side.`,
        go: LPH('optimizations'), ok: x => qeDoneM(x, o).some(j => (j.runIds || []).some(id => x.visited(new RegExp(`^#/launchpad/optimizations/run/${id}`)))) || qeDoneM(x, o).length > 0 && x.visited(/^#\/launchpad\/optimizations\/compare/) },
    { t: 'Delete the execution', d: `Open <b>ML Operations › Executions</b>, select your evaluation execution and choose <b>Delete</b>, then confirm. Deleting can't be undone; the runs stay in Optimizations.`,
      go: LPH('executions'), ok: x => x.did('ml-exec-delete', e => (e.scenarios || []).includes(EVS)) },
    { t: 'Delete the configuration', d: `Open <b>ML Operations › Configurations</b>, open ${m('genai-evaluation_autogenerated')} of your job (no execution uses it now) and choose <b>Delete</b>.`,
      go: LPH('configs'), ok: x => x.did('ml-cfg-delete', e => e.scenario === EVS) },
  ]);
  const qeUse = o => [['Resource group', `${m(L.rg)} (it has a running orchestration deployment)`], ['Object store secret', `${m(QE.os)} in ${m(L.rg)}, type Amazon S3, bucket ${m(QE.bucket)}`], ['Test data', `${m('medicalqna_dataset.csv')} at ${m(`s3://${QE.bucket}/${qeKey()}`)}`],
    ['Dataset artifact', `${m(QE.art)} (scenario ${m(EVS)}, URL ${m(`ai://${QE.os}/${QE.folder}`)}, label ${m('ext.ai.sap.com/prompt-evaluation')} = ${m('true')})`],
    o.mode === 'pm' ? ['Prompt template', `${m(QE.tpl)} version ${m(QE.ver)}, scenario ${m(EVS)}`] : ['Orchestration configuration', `${m(QOC)}, scenario ${m(EVS)}`], ['Metrics', o.mets.map(m).join(', ')], ['Configuration', `${m('genai-evaluation_autogenerated')} (AI Launchpad creates it with the job)`]];
  const QM = { mode: 'pm', mets: QE.mets }, CM = { mode: 'oc', mets: ['BERT Score', 'Content Filter on Input', 'Pointwise Instruction Following', 'Content Filter on Output'] };
  PR.tut('ai-core-genaihub-evaluation', {
    about: 'Evaluate one prompt with several models on your own test data: put the data into your bucket, register it as a dataset artifact, save a prompt template, create an evaluation job with metrics, follow its execution in ML Operations, compare the runs and clean up.',
    learn: ['How an evaluation job uses a dataset artifact, a prompt template, models and metric evaluators', 'Where the execution, its tracking metrics and output artifacts show in ML Operations', 'How to compare runs across models', 'What to delete afterwards'],
    use: qeUse(QM), paths: { lp: { label: 'SAP AI Launchpad', steps: evalLp(QM) }, py: { label: 'Python', disabled: CODE_LATER, steps: [] }, bruno: { label: 'Bruno', disabled: CODE_LATER, steps: [] } },
  });
  PR.tut('ai-core-genaihub-evaluation-comprehensive', {
    about: 'The full evaluation flow: the same dataset, but the prompt is given inline in an orchestration configuration; learn computed and LLM-as-a-judge metrics (and where custom metrics come in), run the job, follow it in ML Operations, read the results and clean up.',
    learn: ['Prompt registry template versus inline prompt in an orchestration configuration', 'Computed metrics versus LLM-as-a-judge metrics, and custom metrics', 'Where the execution, tracking metrics and outputs show', 'What to delete afterwards'],
    use: qeUse(CM), paths: { lp: { label: 'SAP AI Launchpad', steps: evalLp(CM) }, py: { label: 'Python', disabled: CODE_LATER, steps: [] }, bruno: { label: 'Bruno', disabled: CODE_LATER, steps: [] } },
  });
  // Evaluation with grounding (ai-core-genaihub-evaluation-with-grounding), SAP AI Launchpad option: object store secrets, test data and
  // the TV manual in the bucket, generic S3 secret with the grounding labels, pipeline, dataset artifact, orchestration configuration
  // with Grounding Management (input topic, output groundingOutput), evaluation job with the four RAG metrics, ML Operations, clean up
  const QG = { rg: L.rgG, os: 'genai-data', bucket: QE.bucket, folder: 'genaiEvaluation/practice-rag', file: 'testdata/emanual.csv', docs: 'emanual-docs', doc: 'tv-user-manual.txt', gs: 'aws-credentials-1', oc: 'rag_eval_orchestration',
    mets: ['Pointwise RAG Groundedness', 'Pointwise RAG Context Relevance', 'Pointwise RAG Context Precision', 'Pointwise RAG Completeness'] };
  const qgKey = () => `${QG.folder}/${QG.file}`, qgDoc = () => `${QG.docs}/${QG.doc}`;
  const qgIn = () => !!(window.AIC && AIC.os && AIC.os.get(QG.bucket, qgKey()) && AIC.os.get(QG.bucket, qgDoc()));
  window.PR_QG_PUT = () => { const csv = window.PY_FILE && PY_FILE('emanual.csv'); if (!csv || !(window.AIC && AIC.os)) return;
    // the "TV user manual" is made of the context column: one section per topic
    const man = 'TV user manual (MyBTP practice copy)\n\n' + AIC.os.rows('x.csv', csv).map(r => `${r.topic.replace(/\?$/, '')}:\n${r.context}`).join('\n\n') + '\n';
    AIC.os.put(QG.bucket, qgKey(), csv); AIC.os.put(QG.bucket, qgDoc(), man);
    PR.emit('s3-put', { bucket: QG.bucket, key: qgKey(), via: 'practice' }); PR.emit('s3-put', { bucket: QG.bucket, key: qgDoc(), via: 'practice' });
    toast(`Uploaded ${QG.file.split('/').pop()} and ${QG.doc} to s3://${QG.bucket}/`); PR.forceDraw && PR.forceDraw(); };
  const qgRg = () => ((S.ai || {}).rgs || []).find(g => g.id === QG.rg);
  const qgSec = () => ((S.ai || {}).genericSecrets || []).find(g => g.name === QG.gs && g.rg === QG.rg);
  const qgRepo = () => ((S.ai || {}).repos || []).filter(r => r.rg === QG.rg && r.secret === QG.gs && r.store === 'S3');
  const qgOcOk = r => { const g = ((((r || {}).spec || {}).spec || (r || {}).spec || {}).modules || {}).grounding; const ph = g && g.config && g.config.placeholders; const fl = g && g.config && g.config.filters || [];
    return !!(ph && (ph.input || []).includes('topic') && ph.output === 'groundingOutput' && fl.some(f => (f.data_repositories || []).some(id => id !== '*')) && /\{\{\s*\?topic\s*\}\}/.test(JSON.stringify(r)) && /\{\{\s*\?groundingOutput\s*\}\}/.test(JSON.stringify(r))); };
  const qgJobs = x => x.added('opjob').filter(j => j.kind === 'evaluation' && j.rg === QG.rg && j.cfg.mode === 'oc' && j.cfg.ocs.some(k => k.startsWith(QG.oc + '@')));
  const qgJobOk = j => { const a = LP.op && LP.op.artById(j.cfg.ds); return a && a.name === QE.art && j.cfg.file === QG.file && QG.mets.every(n => j.cfg.metrics.includes(n)) && +j.cfg.reps === 1 && (j.cfg.maps || []).some(mp => mp.tv === 'metric' && mp.tn === 'reference' && mp.da === 'answer'); };
  const qgDone = x => qgJobs(x).filter(qgJobOk).filter(j => j.status === 'COMPLETED');
  const groundEvalLp = () => [
    { t: `Open your workspace and the resource group ${QG.rg}`, d: `In <b>Workspaces</b> select the connection ${m(L.conn)} (or ${m(L.connSeed)}) and the resource group ${m(QG.rg)}. If it does not exist yet, create it first: <b>SAP AI Core Administration › Resource Groups › Create</b>, ID ${code(QG.rg)}, label ${code('document-grounding')} = ${code('true')}.`,
      note: `${QG.rg} is the grounding resource group of the other grounding exercises; every name below lives in it.`, go: LPH('workspaces'), ok: () => { const a = S.ai || {}; const r = qgRg(); return !!(a.conn && r && r.grounding && a.rg === QG.rg); } },
    Object.assign({}, S_ORCH_DEP, { ok: () => orchRunning(QG.rg) }),
    { t: 'Add the object store secrets default and genai-data', d: `Open <b>SAP AI Core Administration › Object Store Secrets</b> and choose <b>Add</b> twice, both in resource group ${m(QG.rg)}, type <b>Amazon S3</b>, bucket ${code(QG.bucket)}, endpoint ${code('s3-eu-central-1.amazonaws.com')}, region ${code('eu-central-1')}, AWS Access Key ID ${code(L.awsKey || 'AKIAMYBTPPRACTICE01')}, AWS Secret Access Key ${code(L.awsSecret || 'practice-secret-key')}:<br>1. Name ${code('default')}, Path Prefix ${code('eval-output')}: the evaluation writes its output artifacts here (SAP marks this secret as mandatory).<br>2. Name ${code(QG.os)}, Path Prefix empty: it points to the test data.`,
      note: 'Object store secrets belong to one resource group, so the ones of the other evaluation tutorials (in default) do not count here.', go: LPH('os'),
      ok: () => ['default', QG.os].every(n => ((S.ai || {}).osSecrets || []).some(s2 => s2.name === n && s2.rg === QG.rg && s2.bucket === QG.bucket)) },
    { t: 'Put the test data and the TV manual into the bucket', d: `The test data ${code('emanual.csv')} has the columns ${code('topic')} (the question), ${code('answer')} (the expected answer) and ${code('context')} (the manual text that holds the answer). The grounding pipeline needs the manual itself as a document. Upload both: ${code(`s3://${QG.bucket}/${qgKey()}`)} and ${code(`s3://${QG.bucket}/${qgDoc()}`)}.<br>In MyBTP: <a href="#" onclick="PR_QG_PUT();return false">upload both practice files there</a>, or <a href="#" onclick="PY_SAMPLE('emanual.csv');return false">download emanual.csv</a> and copy it with ${code('aws s3 cp')} in a terminal of your BAS dev space.`,
      note: 'SAP\'s tutorial uploads its dataset folder with a small boto3 script; AI Launchpad has no upload step.', go: LPH('os'), ok: qgIn },
    { t: `Add the generic secret ${QG.gs}`, d: `Open <b>SAP AI Core Administration › Generic Secrets</b>, switch to resource-group level and choose <b>Add</b>. Resource Group ${m(QG.rg)}, Name ${code(QG.gs)}. In <b>Secret</b> enter JSON with the keys ${['access_key_id', 'secret_access_key', 'bucket', 'host', 'region', 'url', 'username', 'authentication', 'description', 'type', 'proxyType'].map(code).join(', ')}: the two practice AWS keys, bucket ${code(QG.bucket)}, host ${code('s3-eu-central-1.amazonaws.com')}, region ${code('eu-central-1')}, url ${code('https://s3-eu-central-1.amazonaws.com')}, authentication ${code('NoAuthentication')}, type ${code('HTTP')}, proxyType ${code('Internet')} (SAP asks for each value base64 encoded; MyBTP takes plain or base64). Then <b>Add Labels</b>: ${code('document-grounding')} = ${code('true')} and ${code('documentRepositoryType')} = ${code('S3')} (the prefix ${code('ext.ai.sap.com/')} is already there). Choose <b>Add</b>.`,
      note: 'The two labels are what make it a grounding secret: Grounding Management lists only secrets with them.', go: LPH('generic'), ok: () => { const g = qgSec(); return !!(g && g.grounding && g.repoType === 'S3' && g.bucket === QG.bucket); } },
    { t: 'Create the grounding pipeline over the manual', d: `Open <b>Generative AI Hub › Grounding Management</b> and choose <b>Create</b>. Embedding Model ${m('Text Embedding 3 Large')}, Document Store Type <b>S3</b>, Generic Secret ${code(QG.gs)}, Include Paths: add ${code(QG.docs)}. Choose <b>Create</b>; the pipeline reads ${m(QG.doc)} and splits it into chunks.`,
      go: LPH('grounding'), ok: x => x.added('repo').some(r => r.rg === QG.rg && r.secret === QG.gs && r.store === 'S3') || qgRepo().length > 0 && x.visited(/^#\/launchpad\/grounding/) },
    { t: 'Wait for the pipeline and try a search', d: `Open the data repository: its status turns <b>Completed</b> when ${m(QG.doc)} is indexed. Optional: in <b>Grounding Management › Search</b> look for ${code('factory reset PIN')} to see the chunk that comes back.`,
      go: LPH('grounding'), ok: () => qgRepo().some(r => r.status === 'FINISHED') },
    { t: `Register the dataset artifact ${QE.art}`, d: `Open <b>Generative AI Hub › Optimizations</b>, tab <b>Artifacts</b>, and choose <b>Add</b>. Registration Mode <b>Existing URL</b>, Select Scenario ${code(EVS)}, Name ${code(QE.art)}, Description ${code('Test data for the RAG evaluation.')}, Select Object Store ${code(QG.os)}, Sub-folder path ${code(QG.folder)}, label ${code('prompt-evaluation')} = ${code('true')}. Check the URL ${code(`ai://${QG.os}/${QG.folder}`)}, then <b>Add</b>.`,
      note: `Same name as in the other evaluation tutorials, but this one is registered in ${QG.rg}.`, go: LPH('optimizations?tab=artifacts'),
      ok: x => { const good = a => a.name === QE.art && a.scenario === EVS && a.rg === QG.rg && a.url === `ai://${QG.os}/${QG.folder}` && (a.files || []).some(f => f.path === QG.file);
        return x.added('opart').some(good) || x.all('opart').some(a => good(a) && x.visited(new RegExp(`^#/launchpad/optimizations/artifact/${reEsc(a.id)}`))); } },
    { t: 'Save an orchestration configuration with grounding', d: `Open <b>Generative AI Hub › Orchestration</b>, choose <b>Create</b> and switch <b>Advanced</b> ON.<br>1. <b>Prompt Template</b>: in the <b>User</b> message write your own instruction with both variables, for example ${code('You help owners of this TV. Answer only from the manual text below; if it does not say, reply "The manual does not cover this." Question: {{?topic}} Manual text: {{?groundingOutput}}')}.<br>2. Switch <b>Grounding Management</b> ON: Input Variables ${code('topic')}, Output Variable ${code('groundingOutput')}, <b>Data Repositories</b> + and select your pipeline.<br>3. <b>Model Configuration</b>: pick a model.<br>4. <b>Save</b>: name ${code(QG.oc)}, scenario ${code(EVS)}.`,
      note: 'Write the template first: the Input Variables list offers the variables of the template.', go: LPH('orchestration'),
      ok: x => x.added('ocfg').some(v => v.c.name === QG.oc && v.c.scenario === EVS && qgOcOk(v.r)) },
    { t: 'Create the RAG evaluation job', d: `Open <b>Optimizations</b>, choose <b>Create</b> and <b>Evaluation</b>.<br><b>1. Select Test Input</b>: Runs <b>Orchestration Configuration</b>, Orchestration Configurations ${code(QG.oc)}, Test Dataset ${code(QE.art)}, File Type <b>CSV</b>, Dataset File ${code(QG.file)}, Number of test samples empty or ${code('10')} (the practice file has 10 rows; SAP's has more and uses 20).<br><b>2. Select Metrics</b>: ${QG.mets.map(code).join(', ')}.<br><b>3. Additional Configurations</b>: Repetitions ${code('1')}, the orchestration deployment of ${m(QG.rg)}, and in <b>Variable Mapping</b> the row metric ${code('reference')} → data ${code('answer')}.<br><b>4. Review</b> and <b>Create</b>.`,
      note: `Why the mapping: Context Precision and Completeness compare with a reference answer, and the file calls that column answer. SAP's tutorial maps prompt/question → data/topic instead, because its prompt uses {{?question}}; your prompt uses {{?topic}}, which already matches the column. Without a reference the job fails with KeyError: 'reference'.`,
      go: LPH('optimizations'), ok: x => qgJobs(x).some(qgJobOk) },
    { t: 'Follow the execution in ML Operations', d: `Open <b>ML Operations › Executions</b> (resource group ${m(QG.rg)}). Open the newest execution with the configuration ${m('genai-evaluation_autogenerated')} and refresh until it is <b>Completed</b>.`,
      go: LPH('executions'), ok: x => qgDone(x).some(j => x.visited(new RegExp(`^#/launchpad/executions/${j.id}`))) },
    { t: 'Read the RAG scores', d: `Open <b>Optimizations</b>, tab <b>Runs</b>, and the run of your job. Groundedness says whether the answer sticks to the retrieved text, Context Relevance and Precision how good the retrieval was, Completeness whether the answer used everything the reference needed. In the execution, <b>Metric Resource › Metrics</b> shows the same scores as tracking metrics.`,
      go: LPH('optimizations'), ok: x => qgDone(x).some(j => (j.runIds || []).some(id => x.visited(new RegExp(`^#/launchpad/optimizations/run/${id}`)))) || qgDone(x).length > 0 && x.did('ml-exec-tab', e => e.job && /^metric/.test(e.tab)) },
    { t: 'Delete the execution and its configuration', d: `In <b>ML Operations › Executions</b> select your evaluation execution, choose <b>Delete</b> and confirm. Then open <b>Configurations</b>, the ${m('genai-evaluation_autogenerated')} of your job, and choose <b>Delete</b>. Keep the pipeline and the secrets if you continue with other grounding exercises.`,
      go: LPH('executions'), ok: x => x.did('ml-exec-delete', e => (e.scenarios || []).includes(EVS)) && x.did('ml-cfg-delete', e => e.scenario === EVS) },
  ];
  PR.tut('ai-core-genaihub-evaluation-with-grounding', {
    about: 'Evaluate a RAG workflow: put a TV manual and test questions into your bucket, ground an orchestration configuration on the manual through an S3 pipeline, and score it with the four RAG metrics.',
    learn: ['How a generic S3 secret with grounding labels feeds a pipeline', 'How to evaluate an orchestration configuration that uses grounding', 'What Groundedness, Context Relevance, Context Precision and Completeness measure', 'How variable mapping supplies a reference answer'],
    use: [['Resource group', `${m(QG.rg)} (label document-grounding = true, running orchestration deployment)`], ['Object store secrets', `${m('default')} (outputs) and ${m(QG.os)} in ${m(QG.rg)}, bucket ${m(QG.bucket)}`],
      ['Files', `${m(`s3://${QG.bucket}/${qgKey()}`)} and ${m(`s3://${QG.bucket}/${qgDoc()}`)}`], ['Generic secret', `${m(QG.gs)} with labels document-grounding = true, documentRepositoryType = S3`],
      ['Dataset artifact', `${m(QE.art)} in ${m(QG.rg)}, URL ${m(`ai://${QG.os}/${QG.folder}`)}`], ['Orchestration configuration', `${m(QG.oc)}, scenario ${m(EVS)}, grounding input ${m('topic')}, output ${m('groundingOutput')}`], ['Metrics', QG.mets.map(m).join(', ')]],
    paths: { lp: { label: 'SAP AI Launchpad', steps: groundEvalLp() }, py: { label: 'Python', disabled: CODE_LATER, steps: [] } },
  });
  // Prompt optimization (ai-core-genaihub-prompt-optimization), SAP AI Launchpad option: workspace, object store secret default, dataset
  // artifact facility-train (upload), template facility-json-template, optimization job (baseline, origin, target, dataset, JSON_Match,
  // adapted template name), execution and logs in ML Operations, adapted template in Prompt Management, run details
  const QO = { os: 'default', bucket: QE.bucket, sub: 'datasets', file: 'facility-train.json', art: 'facility-train', desc: 'Dataset for facility prompt optimization', tpl: 'facility-json-template', ver: '1.0.0', origin: 'gpt-5.4', target: 'gemini-3.8-flash', metric: 'JSON_Match' };
  const QO_OLD = { origin: 'gpt-4o', target: 'gemini-2.5-pro' }; // the models of this tutorial until December 2026: jobs with them count too
  const SCO = 'genai-optimizations';
  const qoAdapted = (o = QO) => `${QO.tpl}-${o.target.replace(/\./g, '_')}`;
  const qoJobs = x => x.added('opjob').filter(j => j.kind === 'optimization' && j.rg === L.rg && j.cfg.tpl === QO.tpl);
  const qoJobOk = j => { const a = LP.op && LP.op.artById(j.cfg.ds); return a && a.name === QO.art && j.cfg.file === QO.file && j.cfg.metric === QO.metric && [QO, QO_OLD].some(o => String(j.cfg.origin || '').startsWith(o.origin + '@') && (j.cfg.targets || []).some(t => t.startsWith(o.target + '@'))); };
  const qoDone = x => qoJobs(x).filter(qoJobOk).filter(j => j.status === 'COMPLETED');
  const promptOptLp = () => [
    { t: 'Open your workspace and the resource group', d: `In <b>Workspaces</b> select the connection ${m(L.conn)} (or ${m(L.connSeed)}) and the resource group ${m(L.rg)}. Its orchestration deployment must be <b>Running</b> (ML Operations › Deployments); the optimizer calls the models through it.`,
      go: LPH('workspaces'), ok: () => { const a = S.ai || {}; return !!(a.conn && a.rg === L.rg && orchRunning(L.rg)); } },
    { t: `Check the object store secret ${QO.os}`, d: `Open <b>SAP AI Core Administration › Object Store Secrets</b> in ${m(L.rg)}. If there is no ${m(QO.os)}, choose <b>Add</b>: Name ${code(QO.os)}, Type <b>Amazon S3</b>, Path Prefix empty, Bucket ${code(QO.bucket)}, Endpoint ${code('s3-eu-central-1.amazonaws.com')}, Region ${code('eu-central-1')}, AWS Access Key ID ${code(L.awsKey || 'AKIAMYBTPPRACTICE01')}, AWS Secret Access Key ${code(L.awsSecret || 'practice-secret-key')}. The optimizer writes its results through this secret.`,
      go: LPH('os'), ok: x => ((S.ai || {}).osSecrets || []).some(s2 => s2.name === QO.os && (s2.rg || 'default') === L.rg) && x.visited(/^#\/launchpad\/os/) },
    { t: `Upload the dataset as artifact ${QO.art}`, d: `<a href="#" onclick="PY_SAMPLE('${QO.file}');return false">Download ${esc(QO.file)}</a>: 30 facility support e-mails, each with ${code('fields.input')} (the e-mail) and ${code('answer')} (the expected JSON with urgency, sentiment and categories). Then open <b>Generative AI Hub › Optimizations</b>, tab <b>Artifacts</b>, <b>Add</b>: Registration Mode <b>Upload File</b>, Select Scenario ${code(SCO)}, Name ${code(QO.art)}, Description ${code(QO.desc)}, Select Object Store ${code(QO.os)}, Sub-folder path ${code(QO.sub)}, Select file ${m(QO.file)}. Optional label ${code('prompt-optimization')} = ${code('true')}. Choose <b>Add</b>.`,
      note: 'Upload File needs the role genai_manager or custom_evaluation; without it, put the file into the bucket yourself and use Existing URL. The optimizer needs 25 to 200 examples.', go: LPH('optimizations?tab=artifacts'),
      ok: x => x.added('opart').some(a => a.name === QO.art && a.scenario === SCO && a.rg === L.rg && (a.files || []).some(f => f.path === QO.file)) },
    { t: `Create the prompt template ${QO.tpl}`, d: `Open <b>Prompt Management</b>, tab <b>Templates</b>, <b>Create</b>. In <b>Message Blocks</b> add a <b>System</b> message (for example ${code('You sort facility service e-mails.')}) and a <b>User</b> message of your own that contains ${code('{{?input}}')} and asks for JSON with ${code('urgency')} (high, medium, low), ${code('sentiment')} (positive, neutral, negative) and ${code('categories')} (true or false for each of the ten categories in the dataset), and nothing else. <b>Save</b>: Scenario ${code(SCO)}, Name ${code(QO.tpl)}, Version ${code(QO.ver)}.`,
      note: 'The variable must be called input: it is the key under fields in the dataset.', go: LPH('prompts'),
      ok: x => x.added('tpl').some(t => t.t.name === QO.tpl && t.t.scenario === SCO && t.t.version === QO.ver && /\{\{\s*\?input\s*\}\}/.test(JSON.stringify(t.r))) },
    { t: 'Check the template in Prompt Management', d: `In <b>Prompt Management › Templates</b> find ${m(QO.tpl)}: scenario ${m(SCO)}, version ${m(QO.ver)}, Managed By <b>imperative</b>.`,
      go: LPH('prompts'), ok: x => ((S.ai || {}).templates || []).some(t => t.name === QO.tpl && t.scenario === SCO) && x.visited(/^#\/launchpad\/prompts/) },
    { t: 'Create the optimization job', d: `Open <b>Optimizations</b>, choose <b>Create</b> and <b>Prompt Optimization</b>.<br><b>1. Select Test Input</b>: Baseline Prompt ${code(QO.tpl)} (version ${QO.ver}), Origin Model <b>GPT-5.4</b> (gives a baseline score), Target Models <b>Gemini 3.8 Flash</b>, Select Dataset ${code(QO.art)}, Dataset File ${code(QO.file)}. <b>Next</b>.<br><b>2. Select Metric</b>: ${code(QO.metric)} (computed: does the JSON answer match the expected JSON). <b>Next</b>.<br><b>3. Additional Configurations</b>: keep the generated Adapted Prompt Template Name ${code(qoAdapted())} and Version ${code('0.0.1')}; Few-shot Prompting off. <b>Review</b>.<br><b>4. Review</b> and <b>Create</b>: the job starts at once.`,
      note: 'SAP\'s text calls this "register an optimization configuration"; AI Launchpad creates the configuration genai-optimizations_autogenerated together with the job.', go: LPH('optimizations'), ok: x => qoJobs(x).some(qoJobOk) },
    { t: 'Follow the execution and its logs', d: `Open <b>ML Operations › Executions</b> and the newest execution with ${m('genai-optimizations_autogenerated')}. Refresh until it is <b>Completed</b>, then open the <b>Logs</b> tab: model mapping, prompt upload, metric scores and the completed message.`,
      go: LPH('executions'), ok: x => qoDone(x).some(j => x.visited(new RegExp(`^#/launchpad/executions/${j.id}`))) && x.did('ml-exec-tab', e => e.job && e.tab === 'logs') },
    { t: 'Find the adapted prompt template', d: `The execution's output artifact ${m('result-data')} holds the results. The optimizer also saved the improved prompt: in <b>Prompt Management › Templates</b> open ${m(qoAdapted())} version ${m('0.0.1')} and compare it with ${m(QO.tpl)}.`,
      go: LPH('prompts'), ok: x => qoDone(x).length > 0 && ((S.ai || {}).templates || []).some(t => t.name === qoAdapted() || t.name === qoAdapted(QO_OLD)) && x.visited(/^#\/launchpad\/prompts\/t\//) },
    { t: 'Read the scores in the run', d: `Open <b>Optimizations</b>, tab <b>Runs</b>, and the run of your job. <b>Baseline Scores</b> shows the score of ${m(QO.tpl)} with GPT-5.4; <b>Optimization Scores</b> shows Gemini 3.8 Flash before → after optimization, with a link to the adapted template.`,
      go: LPH('optimizations'), ok: x => qoDone(x).some(j => (j.runIds || []).some(id => x.visited(new RegExp(`^#/launchpad/optimizations/run/${id}`)))) },
  ];
  PR.tut('ai-core-genaihub-prompt-optimization', {
    about: 'Let prompt optimization rewrite a prompt template for a target model: a dataset of e-mails with expected JSON answers, a template, the JSON_Match metric, and an optimization job that saves the improved prompt in the prompt registry.',
    learn: ['How prompt optimization connects the prompt registry, the object store and ML tracking', 'How to upload a dataset artifact with expected outputs', 'How baseline, origin model and target model relate', 'Where the adapted template and the scores show'],
    use: [['Resource group', `${m(L.rg)} (running orchestration deployment)`], ['Object store secret', `${m(QO.os)} in ${m(L.rg)}`], ['Dataset artifact', `${m(QO.art)} (scenario ${m(SCO)}, URL ${m(`ai://${QO.os}/${QO.sub}`)}, file ${m(QO.file)})`],
      ['Prompt template', `${m(QO.tpl)} ${m(QO.ver)}, variable ${m('input')}`], ['Job', `origin GPT-5.4, target Gemini 3.8 Flash, metric ${m(QO.metric)}`], ['Adapted template', `${m(qoAdapted())} ${m('0.0.1')}`]],
    paths: { lp: { label: 'SAP AI Launchpad', steps: promptOptLp() }, py: { label: 'Python SDK', disabled: CODE_LATER, steps: [] }, bruno: { label: 'Bruno', disabled: CODE_LATER, steps: [] } },
  });
})();
