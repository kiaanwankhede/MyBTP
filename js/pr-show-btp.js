/* "Show me" scripts (pr-show.js) for the BTP Foundations path. One list of actions per practice step; every note is
   MyBTP's own wording, based on SAP's tutorials and the SAP BTP documentation. */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW) return;
  const L = PR.L;
  const saId = name => ((S.subaccounts || []).find(s => s.name === name) || {}).id;
  const SA = p => () => `#/cockpit/sa/${saId(L.genai)}/${p}`;
  const editEnt = { click: () => [...document.querySelectorAll('ui5-button')].find(b => /^(Configure Entitlements|Edit)$/.test(b.textContent.trim()) && b.getBoundingClientRect().width), n: '<b>Edit</b> switches the entitlements table into edit mode. Only in edit mode can you add service plans or change quota. (Older SAP screenshots call this button <b>Configure Entitlements</b>.)' };
  const addPlans = { click: { btn: 'Add Service Plans' }, n: '<b>Add Service Plans</b> opens the catalog of services your <b>global account</b> has bought. A subaccount can only use what the global account owns, and only after you entitle it here.' };
  const ent = (svc, search, key, plan, why) => [
    { go: SA('entitlements'), n: `This is <b>Entitlements</b> of ${L.genai}. An entitlement is the right to use a service plan in this subaccount, plus its quota. Without it, the service does not even show up in the Service Marketplace of the subaccount.` },
    editEnt, addPlans,
    { type: '#aspq', v: search, n: 'The search box filters the catalog on the left. Type part of the service name.' },
    { click: { li: svc, list: '#aspl' }, n: `Select <b>${svc}</b>. The right side then lists its plans.` },
    { click: `ui5-checkbox[data-k^="${key}:${plan}"]`, n: why },
    { click: '#aspok', n: 'Add the checked plan to the table. Nothing is saved yet.' },
    { click: { btn: 'Save' }, n: '<b>Save</b> stores the entitlements. Now the service appears in the marketplace of this subaccount.', after: 900 },
  ];
  const booster = (id, title, why) => [
    { go: `#/cockpit/ga/boosters/${id}`, n: `<b>Boosters</b> are guided setups in the global account. "${title}" does the usual setup steps for you: entitlement, Cloud Foundry, service instance or subscription, role collections. ${why}` },
    { click: { btn: 'Start' }, n: '<b>Start</b> opens the booster wizard.' },
    { at: 'ui5-dialog[open] ui5-radio-button[value="existing"]', n: '<b>Select Subaccount</b>: the booster works in a subaccount that exists. (Create Subaccount would make a new one; you made yours in step 1.)' },
    { click: { btn: 'Next', dlg: true }, n: 'Next: the subaccount details.' },
    { pick: 'ui5-dialog[open] ui5-select[name="sa"]', v: L.genai, n: `Pick <b>${L.genai}</b>. The Org field below shows the Cloud Foundry org the booster creates or uses.` },
    { at: 'ui5-dialog[open] .bs-etab', n: 'The <b>Entitlements</b> table shows which plan the booster assigns and how much quota it takes from the global account.' },
    { click: { btn: 'Next', dlg: true }, n: 'Next: a review of everything.' },
    { click: { btn: 'Finish', dlg: true }, n: '<b>Finish</b> runs the booster. It shows its progress step by step and takes a few seconds.' },
    { until: () => !!document.querySelector('ui5-dialog[open] .bs-nav') },
    { click: 'ui5-dialog[open] .bs-nav', n: 'The booster ran successfully. <b>Navigate to Subaccount</b> opens the subaccount it worked on.', after: 1500 },
  ];
  const keyPart = [
      { go: SA('instances'), n: '<b>Instances and Subscriptions</b> lists everything the subaccount uses: service instances (like SAP AI Core) and subscriptions to SaaS applications.' },
      { at: { text: 'default_aicore', sel: 'table.is-tbl tr' }, n: '<b>default_aicore</b> is the instance the booster created, with the plan extended.' },
      { click: () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes('default_aicore')), n: 'Choose the row to open the instance details on the right.', after: 900 },
      { click: '#isDetKey', n: '<b>Create Service Key</b>: a key is a set of credentials for one client.', after: 700 },
      { type: 'ui5-dialog[open] [name="name"]', v: L.aicoreKey, n: `Name it <b>${L.aicoreKey}</b>. The AI Launchpad connection, the API console and the Python and JavaScript exercises all use this key.` },
      { click: { btn: 'Create', dlg: true }, n: 'Create the key. Its JSON holds <b>clientid</b>, <b>clientsecret</b>, <b>url</b> (to get an OAuth token) and <b>serviceurls.AI_API_URL</b> (the AI Core API).', after: 900 },
  ];
  // the service key aicore-practice-key of GenAI-Practice (the values the AI Launchpad connection needs)
  const K = () => { const sa = (S.subaccounts || []).find(x => x.name === L.genai) || {}; const i = (sa.insts || []).find(x => x.svc === 'aicore') || { keys: [] }; const k = i.keys.find(x => x.name === L.aicoreKey) || i.keys[0] || {}; const j = k.json || Cockpit.keyJson('aicore', sa); return typeof j === 'string' ? JSON.parse(j) : j; };
  const conn = [
    { go: '#/launchpad/workspaces', n: '<b>Workspaces</b> is the start page of SAP AI Launchpad. A workspace is an <b>AI API connection</b> (one SAP AI Core instance) plus a <b>resource group</b> in it.' },
    { click: { btn: 'Add' }, n: '<b>Add</b> creates a connection to an SAP AI Core instance.' },
    { type: 'ui5-dialog[open] [name="name"]', v: L.conn, n: `<b>Connection Name</b>: your label for this instance. The exercises use <b>${L.conn}</b>.` },
    { type: 'ui5-dialog[open] [name="url"]', v: () => K().serviceurls.AI_API_URL, n: '<b>AI API URL</b>: <span class="mono">serviceurls.AI_API_URL</span> of the service key, the address of the AI Core API.' },
    { type: 'ui5-dialog[open] [name="xsuaa"]', v: () => String(K().url).replace(/\/oauth\/token$/, ''), n: '<b>XSUAA URL</b>: <span class="mono">url</span> of the key, the token server of your subaccount. The field adds /oauth/token itself.' },
    { type: 'ui5-dialog[open] [name="cid"]', v: () => K().clientid, n: '<b>Client ID</b>: <span class="mono">clientid</span> of the key.' },
    { type: 'ui5-dialog[open] [name="csec"]', v: () => K().clientsecret, n: '<b>Client Secret</b>: <span class="mono">clientsecret</span> of the key. With ID and secret the launchpad gets an OAuth token for every call.' },
    { click: 'ui5-dialog[open] ui5-button.ok', n: '<b>Create</b> tests the values by asking for a token, then saves the connection.', after: 1200 },
  ];
  const pickWs = [
    { click: { text: L.conn, sel: '#connTiles > *' }, n: `Select <b>${L.conn}</b>. The middle column then lists the resource groups of that SAP AI Core instance.`, after: 1200 },
    { click: { text: L.rg, sel: '#rgTiles > *' }, n: `Select the resource group <b>${L.rg}</b>. Deployments, prompts and grounding live inside one resource group; <b>default</b> exists in every instance.`, after: 1200 },
    { at: '#sidenav, .lp-nav, ui5-side-navigation', n: 'New apps appear in the side navigation: <b>SAP AI Core Administration</b>, <b>ML Operations</b> and <b>Generative AI Hub</b>. Which ones you see depends on your role collections.' },
  ];
  PR.SHOW['ai-core-launchpad-provisioning'] = {
    intro: ['A subaccount is where services run. It belongs to the global account Acme Learning and lives in one region.',
      'SAP AI Core needs an entitlement before you can create it.', 'The booster creates the SAP AI Core instance.',
      'A service key holds the credentials that tools use to call SAP AI Core.', 'SAP AI Launchpad is a separate service, so it gets its own entitlement.',
      'The second booster subscribes to SAP AI Launchpad.', 'Check the result.'],
    0: [
      { go: '#/cockpit/ga/explorer', n: 'The <b>Account Explorer</b> of the global account lists all directories and subaccounts.' },
      { click: { btn: 'Create' }, n: '<b>Create</b> offers a subaccount or a directory. Directories only group subaccounts; the work happens in subaccounts.' },
      { click: { menu: 'Subaccount' }, n: 'Choose <b>Subaccount</b>.' },
      { type: 'ui5-dialog[open] [name="name"]', v: L.genai, n: '<b>Display Name</b>: any name you like. All GenAI exercises use <b>' + L.genai + '</b>, so later steps find it.' },
      { pick: 'ui5-dialog[open] ui5-select[name="region"]', v: L.region, n: '<b>Region</b>: the data center where the subaccount runs. SAP AI Core and the generative AI hub are not offered in every region; Frankfurt (eu10) has them.' },
      { type: 'ui5-dialog[open] [name="subdomain"]', v: L.genaiSub, n: '<b>Subdomain</b>: must be unique in the region and becomes part of the URLs of the subaccount, for example the token URL in service keys. Lowercase letters, digits and hyphens.' },
      { click: { btn: 'Create', dlg: true }, n: '<b>Create</b> starts provisioning. It takes a few seconds; the tile shows the status.', after: 3500 },
      { at: { text: L.genai, sel: 'a, b, span, ui5-link' }, n: `${L.genai} is there. Next: give it the right to use SAP AI Core.` },
    ],
    1: ent('SAP AI Core', 'AI Core', 'aicore', 'extended', '<b>extended</b> is the plan with the generative AI hub (the large language models, orchestration, grounding). <b>standard</b> covers only training and serving your own models; <b>free</b> is a small try-out without the generative AI hub.'),
    2: booster('aicore', 'Set Up Account for SAP AI Core', 'Here it creates the SAP AI Core instance default_aicore in your subaccount.'),
    3: keyPart,
    4: ent('SAP AI Launchpad', 'Launchpad', 'ai-launchpad', 'standard', '<b>standard</b> is the subscription plan of SAP AI Launchpad, the web UI for SAP AI Core.'),
    5: booster('ai', 'Set Up Account for SAP AI Launchpad', 'Here it subscribes the subaccount to SAP AI Launchpad and assigns its role collections to you.'),
    6: [
      { go: SA('instances'), n: 'Back in <b>Instances and Subscriptions</b>.' },
      { at: { text: 'SAP AI Launchpad', sel: 'table tr, .is-tbl tr, ui5-li, div' }, n: '<b>SAP AI Launchpad</b> is under Subscriptions. Its link opens the application; in the next tutorials you connect it to SAP AI Core with the key ' + L.aicoreKey + '.' },
    ],
  };
  const P = PR.SHOW['ai-core-launchpad-provisioning'];
  const EXT = 'extended is the plan with the generative AI hub (large language models, orchestration, grounding). standard has no generative AI hub.';
  PR.SHOW['ai-core-genaihub-provisioning'] = {
    pre: [['ai-core-launchpad-provisioning', [0]]],
    intro: ['The generative AI hub is part of SAP AI Core with the extended plan.', 'The booster creates the instance with that plan.', 'Tools reach SAP AI Core with a service key.', 'SAP AI Launchpad needs a connection to the instance.', 'Onboarding creates an orchestration deployment for you.'],
    0: ent('SAP AI Core', 'AI Core', 'aicore', 'extended', `<b>extended</b>: ${EXT.replace(/^extended is /, '')}`),
    1: booster('aicore', 'Set Up Account for SAP AI Core', 'Here it creates the SAP AI Core instance default_aicore with the plan extended.'),
    2: keyPart,
    3: conn,
    4: [...pickWs,
      { go: '#/launchpad/deployments', n: '<b>ML Operations › Deployments</b> lists what runs in the resource group.' },
      { at: { text: 'defaultOrchestrationConfig', sel: 'ui5-table-row, tr' }, n: 'The deployment of <b>defaultOrchestrationConfig</b> (scenario <b>orchestration</b>) was created when the instance was onboarded. It is Running; its <b>Deployment URL</b> is the orchestration endpoint that the orchestration tutorials call.' }],
  };
  PR.SHOW['ai-launchpad-provisioning'] = {
    pre: [['ai-core-launchpad-provisioning', [0, 1, 2, 3]]],
    intro: ['SAP AI Launchpad is its own service with its own entitlement.', 'The booster subscribes the subaccount to it.', 'A subscription is an application SAP runs for you.', 'Connect the launchpad to your SAP AI Core instance.', 'Pick the workspace.', 'The generative AI hub is now open.'],
    0: P[4], 1: P[5],
    2: [{ go: SA('instances'), n: '<b>Instances and Subscriptions</b>: subscriptions are listed below the instances.' },
      { at: { text: 'SAP AI Launchpad', sel: 'table tr' }, n: '<b>SAP AI Launchpad</b> with the plan standard. <b>Go to Application</b> on this row opens it (MyBTP opens it in the same window).' }],
    3: conn, 4: pickWs,
    5: [{ go: '#/launchpad/orchestration', n: '<b>Generative AI Hub › Orchestration</b> is where you build and test prompts: a template, a model and optional modules such as grounding, filtering and masking.' }],
  };
  PR.SHOW['ai-core-setup'] = {
    pre: [['ai-core-launchpad-provisioning', [0, 1, 2, 3, 4, 5]]],
    intro: ['Every tool needs the four values of the service key.', 'SAP AI Launchpad is the web tool for SAP AI Core.', 'Connect it to the instance.', 'Pick the workspace.', 'Scenarios group the executables of one use case.', 'What you may see depends on your role collections.'],
    0: [{ go: SA('instances'), n: 'In <b>Instances and Subscriptions</b> of ' + L.genai + ' the instance default_aicore has the key ' + L.aicoreKey + '.' },
      { click: () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes('default_aicore')), n: 'Choose default_aicore to open its details.', after: 900 },
      { click: { text: 'Service Keys and Bindings', sel: '.mk-tabs a' }, n: 'The tab <b>Service Keys and Bindings</b> lists the keys of the instance.', after: 600 },
      { click: { text: L.aicoreKey, sel: '.mk-mid table.is-tbl a' }, n: 'Choose the key name to view its values.', after: 900 },
      { at: 'ui5-dialog[open]', n: 'You need four values: <b>clientid</b> and <b>clientsecret</b> (who you are), <b>url</b> (where to get a token) and <b>serviceurls.AI_API_URL</b> (where the API is).' },
      { click: { btn: 'Close', dlg: true }, n: 'Close the key.' }],
    1: [{ go: '#/launchpad/workspaces', n: 'SAP AI Launchpad opens from its subscription, or in MyBTP from the home page.' }],
    2: conn, 3: pickWs,
    4: [{ go: '#/launchpad/scenarios', n: '<b>ML Operations › Scenarios</b>: a scenario groups the executables (workflow and serving templates) of one use case. <b>orchestration</b> and <b>foundation-models</b> are there from onboarding; your own scenarios come from Git.' }],
    5: [{ go: SA('users'), n: '<b>Security › Users</b> of the subaccount shows the role collections of each user. AI Launchpad shows only the apps your role collections allow, for example <b>ailaunchpad_genai_administrator</b> or <b>ailaunchpad_aicore_admin_editor</b>.' }],
  };

  /* BTP book labs: commands in the terminal of MyDevSpace */
  const DEV = () => '#/bas/' + ((S.build.devSpaces || []).find(x => x.name === 'MyDevSpace') || {}).id;
  const AID = () => ((S.subaccounts || []).find(x => x.name === 'AI-Dev') || {}).saId;
  const PRJ = '/home/user/projects';
  const openDev = n => [{ go: DEV, n: n || 'The dev space <b>MyDevSpace</b> in SAP Business Application Studio has a terminal with the btp and cf command line tools.' }, { pause: 1500 }];
  const btpLogin = [
    { term: 'btp login --sso', cwd: PRJ, n: '<b>btp login --sso</b> signs in to the global account through the browser (single sign-on), so no password is typed in the terminal.' },
    { term: 'btp list accounts/subaccount', n: 'Lists the subaccounts with their IDs. The btp CLI addresses subaccounts by ID, not by name.' },
    { term: () => `btp target --subaccount ${AID()}`, n: '<b>btp target</b> makes AI-Dev the default for the next commands (you still pass --subaccount below, as the book does).' },
  ];
  PR.SHOW['btp-lab7'] = {
    intro: ['The btp CLI does in commands what the cockpit does in screens.', 'A role collection is built from roles; roles come from role templates of applications.', '', '', '', 'The cockpit shows the same result.'],
    0: [...openDev(), ...btpLogin],
    1: [{ term: () => `btp list security/role --subaccount ${AID()}`, n: 'Lists the roles of the subaccount with their role template and application.', n2: '<b>ailaunchpad_genai_experimenter</b> comes from the application <b>ai-launchpad!t544</b>: you need both names to add the role.' }],
    2: [{ term: () => `btp create security/role-collection "Lab_Viewers" --description "Generative AI hub users" --subaccount ${AID()}`, n: 'Creates the empty role collection <b>Lab_Viewers</b>. Users get role collections, never single roles.' }],
    3: [{ term: () => `btp add security/role "ailaunchpad_genai_experimenter" --to-role-collection "Lab_Viewers" --of-app "ai-launchpad!t544" --of-role-template "ailaunchpad_genai_experimenter" --subaccount ${AID()}`, n: 'Adds the one role to Lab_Viewers: role name, application and role template identify it.' }],
    4: [{ term: () => `btp assign security/role-collection "Lab_Viewers" --to-user colleague@example.com --subaccount ${AID()}`, n: 'Assigns the collection to <b>colleague@example.com</b>. If the user is not known yet, a user record is created for the default identity provider.' },
      { term: () => `btp get security/user colleague@example.com --subaccount ${AID()}`, n: 'Shows the user with its role collections.', n2: 'Lab_Viewers is listed for the user.' }],
    5: [{ go: '#/cockpit/sa/sa-ai/users', n: '<b>AI-Dev › Security › Users</b>: colleague@example.com has Lab_Viewers, the same result as in the CLI.' }],
  };
  const FILES = { 'package.json': '{\n  "name": "hello-btp",\n  "version": "1.0.0",\n  "scripts": { "start": "node server.js" }\n}\n',
    'server.js': "const http = require('http');\nconst services = Object.keys(JSON.parse(process.env.VCAP_SERVICES || '{}'));\nhttp.createServer((req, res) => res.end('Hello from BTP. Bound services: ' + (services.join(', ') || 'none') + '\\n'))\n  .listen(process.env.PORT || 8080, () => console.log('listening on ' + (process.env.PORT || 8080)));\n" };
  const origin = () => { const sa = S.subaccounts.find(x => x.name === 'AI-Dev'); const l = Cockpit.trustList ? Cockpit.trustList(sa) : (sa.trust || []); return (l.find(t => t.name === 'lab-trust') || {}).origin || 'sap.custom'; };
  const sp0 = () => (S.build.devSpaces || []).find(x => x.name === 'MyDevSpace');
  PR.SHOW['btp-lab8'] = {
    intro: ['A tiny Node.js app that prints which services are bound to it.', 'Run it in the dev space first.', 'Cloud Foundry: org of AI-Dev, a new space for the lab.', 'cf push uploads and starts the app.', 'Bind a service and restage, so the app sees it.', 'Check the result.', 'Remove what the lab made.'],
    0: [...openDev(), { term: 'mkdir -p ~/projects/hello-btp && cd ~/projects/hello-btp', cwd: PRJ, n: 'A folder for the app.' },
      { js: async () => { const sp = sp0(); try { const f = await fetch('practice/btp-labs/hello-btp/server.js'); if (f.ok) FILES['server.js'] = await f.text(); const g = await fetch('practice/btp-labs/hello-btp/package.json'); if (g.ok) FILES['package.json'] = await g.text(); } catch (e) { /* file:// */ }
        Object.entries(FILES).forEach(([n, t]) => BAS.fs.write(sp, `${PRJ}/hello-btp/${n}`, t)); save(); BAS.openFile(sp, `${PRJ}/hello-btp/server.js`); render(); } },
      { at: '.bx-tabs, .bx-editor, #bxEd', n: 'MyBTP wrote <b>package.json</b> (its start script runs <span class="mono">node server.js</span>) and <b>server.js</b>: it reads <span class="mono">VCAP_SERVICES</span>, where Cloud Foundry lists the bound services, and answers with their names.' }],
    1: [{ term: 'npm start', cwd: PRJ + '/hello-btp', n: '<b>npm start</b> runs the app locally on port 8080.', n2: 'Locally nothing is bound: the page would say <b>Bound services: none</b>.' },
      { js: async () => { const sp = sp0(); const t = sp.terms.find(x => x.id === sp.curTerm); if (t && t.busy && t.busy.stop) t.busy.stop(); await new Promise(r => setTimeout(r, 400)); } }],
    2: [{ term: 'cf login -a https://api.cf.eu10-004.hana.ondemand.com --sso', cwd: PRJ + '/hello-btp', n: '<b>cf login --sso</b> with the API endpoint of AI-Dev (on the subaccount overview). It asks for a temporary code from the login page.' },
      { term: () => sp0().passcode, n: 'The temporary authentication code (MyBTP fills it in for the demo).' },
      { term: 'cf create-space lab-dev', n: 'A new space <b>lab-dev</b> keeps the lab apart from your other apps.' },
      { term: 'cf target -s lab-dev', n: 'Target it: the next commands work in lab-dev.' }],
    3: [{ term: 'cf push hello-btp -m 128M --random-route', n: '<b>cf push</b> uploads the folder, detects Node.js (buildpack), gives it 128 MB and a random route, and starts it.', n2: 'The app is running; the route is its public URL.' },
      { term: 'cf app hello-btp', n: '<b>cf app</b> shows state, instances, memory and the route.' }],
    4: [{ term: 'cf create-service xsuaa application lab-xsuaa', n: 'Creates an <b>XSUAA</b> instance (plan application): the service that issues OAuth tokens for your app.' },
      { term: 'cf bind-service hello-btp lab-xsuaa', n: 'Binding puts the credentials of lab-xsuaa into the app\'s environment.' },
      { term: 'cf restage hello-btp', n: 'The app reads its environment only at start: <b>restage</b> rebuilds and restarts it with the new binding.' }],
    5: [{ term: () => { const sa = S.subaccounts.find(s => s.name === 'AI-Dev'); const ap = sa.cf.spaces.find(s => s.name === 'lab-dev').apps.find(a => a.name === 'hello-btp'); return 'curl ' + S.bas.cfApps[ap.id].url; }, n: 'Call the route.', n2: 'Now it says <b>Bound services: xsuaa</b>.' },
      { term: 'cf services', n: '<b>cf services</b> lists lab-xsuaa and the app bound to it.' }],
    6: [{ term: 'cf delete hello-btp -r -f', n: 'Delete the app and its route (-r) without asking (-f).' },
      { term: 'cf delete-service lab-xsuaa -f', n: 'Then the service instance: it can go now that no app is bound.' },
      { term: 'cf delete-space lab-dev -f', n: 'And the space.' }],
  };
  PR.SHOW['btp-lab10'] = {
    pre: [['btp-lab7', [0, 1, 2, 3]]],
    intro: ['Your own Identity Authentication tenant, as the identity provider of AI-Dev.', '', 'A trust makes the subaccount accept logons from the tenant.', 'A user that exists only in the tenant.', 'Role collections are given to the user of that identity provider.', 'The logon creates the shadow user.', '', 'Remove what the lab made.'],
    0: [{ go: '#/ias', n: 'The admin console of your <b>Cloud Identity Services</b> tenant <b>acme.accounts.example.com</b>. You are its administrator.' }],
    1: [...openDev(), ...btpLogin],
    2: [{ term: 'btp list security/available-idp', n: 'Lists the Identity Authentication tenants the global account may trust.' },
      { term: () => `btp create security/trust --idp acme.accounts.example.com --subaccount ${AID()} --name lab-trust`, n: 'Creates the trust <b>lab-trust</b>.', n2: 'Note the <b>origin</b>: it names this identity provider in user and role commands.' }],
    3: [{ go: '#/ias', n: 'Back in the tenant.' }, { click: '#iasAdd', n: '<b>Add</b> a user.' },
      { type: 'ui5-dialog[open] [name="last"]', v: 'Lab', n: 'Last name <b>Lab</b>.' }, { type: 'ui5-dialog[open] [name="email"]', v: 'lab.user@example.com', n: 'E-mail <b>lab.user@example.com</b>: the logon name.' },
      { click: { btn: 'Save', dlg: true }, n: 'Save. The user is <b>Inactive</b> until the activation e-mail is used.', after: 900 },
      { click: '#iasActivate', n: '<b>Open Activation E-Mail</b> (MyBTP shows the mail here): the user sets a password.' },
      { type: 'ui5-dialog[open] [name="pw"]', v: 'Welcome1!', n: 'A practice password.' }, { type: 'ui5-dialog[open] [name="pw2"]', v: 'Welcome1!', n: 'Again.' },
      { click: { btn: 'Continue', dlg: true }, n: 'The user is now <b>Active</b>.' }],
    4: [...openDev(), { term: () => { const o = origin(); return `btp assign security/role-collection "Lab_Viewers" --to-user lab.user@example.com --of-idp ${o} --subaccount ${AID()}`; }, cwd: PRJ, n: '<b>--of-idp</b> with the origin of lab-trust: the collection goes to the tenant user, not to a user of the default identity provider.' }],
    5: [{ go: '#/logon?sa=sa-ai&app=ai-launchpad&reset=1', n: 'The logon page of AI Launchpad in AI-Dev now offers the tenant as a second identity provider.' },
      { click: () => [...document.querySelectorAll('.lg-idp')].find(e => !/sap\.default/.test(e.dataset.o || '') && e.getBoundingClientRect().width), n: 'Choose the tenant (lab-trust).' },
      { type: '#lgForm [data-f=u]', v: 'lab.user@example.com', n: 'The tenant user.' }, { type: '#lgForm [data-f=p]', v: 'Welcome1!', n: 'Its password.' },
      { click: '#lgGo', n: 'Sign in. The app opens with the role of Lab_Viewers.' }],
    6: [{ go: '#/cockpit/sa/sa-ai/users', n: '<b>Security › Users</b> lists lab.user@example.com with <b>lab-trust</b> as identity provider: the <b>shadow user</b> that holds its role collections in the subaccount.' }],
    7: [...openDev(), { term: () => { const o = origin(); return `btp delete security/trust ${o} --subaccount ${AID()} --confirm`; }, cwd: PRJ, n: 'Deleting the trust removes its shadow users too.' },
      { go: '#/ias', n: 'In the tenant, delete the user.' }, { click: '.ias-u[data-u="lab.user@example.com"]', n: 'Select lab.user@example.com.' },
      { click: () => [...document.querySelectorAll('.ias-act ui5-button')].find(b => /Delete/.test(b.textContent)), n: 'Delete.' }, { click: { btn: 'Delete', dlg: true }, n: 'Confirm.' }],
  };
})();
