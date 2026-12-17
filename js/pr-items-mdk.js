/* Practice phase 8b: mobile development kit with agentic AI (area 'mdk'), SAP's 3 tutorials
   cp-mobile-dev-kit-mcp-setup / -app / -enhance. MyBTP runs them in Business Application Studio (VS Code compatible):
   mdk.js (MDK MCP server via npm -g, Cline with the SAP AI Core provider, MCP settings, rules, Mobile App Editor, the
   agent's tools), mdk-gen.js (the generated project) and mdk-client.js (the phone at #/mdk-client). Every step reads
   a saved event or the saved state; later tutorials name what the earlier ones made. */
'use strict';
(function () {
  if (!window.PR) return;
  const m = PR.m; const L = PR.L; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const BASH = '#/bas/manager'; const PHONE = '#/mdk-client';
  const DIR = '/home/user/projects/mdk-demo'; const PROJ = 'mdk-demo'; const APP = 'SAP MDK App'; const APPID = 'myapp.mdk.demo';
  const DEST = 'com.sap.edm.sampleservice.v4'; const ORG = 'acme-learning_ai-dev'; const SPACE = 'dev'; const API = 'https://api.cf.eu10-004.hana.ondemand.com';
  const PKG = '@sap/mdk-mcp-server'; const EXT_MDK = 'SAP Mobile Development Kit Editor'; const EXT_CL = 'Cline'; const RULE = 'AGENTS.md';
  const MCP_JSON = '{\n  "mcpServers": {\n    "mdk-mcp": {\n      "type": "stdio",\n      "command": "mdk-mcp",\n      "args": ["--schema-version", "26.6"]\n    }\n  }\n}';
  const RULES_TXT = '- Do not create a .service.metadata file.\n- Do not create .xml files in the Services folder.\n- Leave .project.json unchanged.\n- When I ask how to do something or for suggestions, answer only: do not add or change files in my project.';
  const P_CREATE = 'Generate an MDK offline project that shows customers, products, sales order headers and sales order items. I also want to create, change and delete records locally.';
  const P_DEPLOY = 'Deploy the project and show the onboarding QR code.';
  const P_EXPLAIN = 'Explain this line: let result = clientAPI.actionResults.AppUpdate.data;';
  const P_MEDIA = 'Business users should upload media files to the back end, but each file may be at most 2 MB. Check the documentation and suggest how to do this.';
  const P_OFFLINE = 'How does an offline app work on a mobile device?';
  const P_ENH = 'Change the main page to a bottom bar with an icon for each item, and remove the com_sap... section header, the page caption and the Sync option. Also regenerate the sales order list page: show the order ID, the customer name, the price with its currency, a styled status (add style classes if needed) and the date with the DT (date time) formatter. Then validate and deploy the project.';
  const P_CAP = 'On the sales order list page the caption is only text. I want it to also show the total number of sales orders, for example Sales Orders (total count).';
  const spaces = () => ((typeof S !== 'undefined' && S && S.build && S.build.devSpaces) || []);
  const anySp = f => spaces().some(f);
  const apps = () => ((typeof S !== 'undefined' && S && S.mdk && S.mdk.apps) || []);
  const app = () => apps().find(a => a.appId === APPID && a.org === ORG);
  const dev = () => (typeof S !== 'undefined' && S && S.mdk && S.mdk.device) || {};
  const devVer = () => { const a = app(); const d = dev(); return a && d.app === a.id && d.onb === 'done' ? a.versions.find(v => v.n === d.ver) : null; };
  const ruleOk = sp => { const t = String((sp.fs || {})['/home/user/projects/.clinerules/' + RULE] || ''); return /service\.metadata/.test(t) && /\.xml/.test(t) && /project\.json/.test(t) && t.split('\n').filter(l => l.trim().startsWith('-')).length >= 4; };
  const cl = (x, f) => x.did('cline-chat', f);
  const tool = (x, tl, f) => x.did('cline-tool', e => e.tool === tl && e.ok && (!f || f(e)));
  const devApp = (x, f) => x.did('mdk-client', e => e.appId === APPID && (!f || f(e)));

  PR.USE_AREA.mdk = [['Editor', `${m('MyDevSpace')} in Business Application Studio (SAP's tutorials use Visual Studio Code on your machine; the extensions, commands and prompts are the same)`],
    ['Cloud Foundry', `subaccount ${m(L.aidev)}: org ${m(ORG)}, space ${m(SPACE)}, API endpoint ${m(API)}`],
    ['LLM', `Cline provider ${m('SAP AI Core')} with the key ${m(L.aicoreKey)} (or any SAP AI Core key), resource group ${m(L.rg)}, a RUNNING model deployment`],
    ['Mobile app', `${m(APP)}, ID ${m(APPID)}, security ${m('XSUAA')}, sample service ESPM, destination ${m(DEST)}; project folder ${m('~/projects/' + PROJ)}`],
    ['Phone', `<a href="${PHONE}">MDK client</a> (product switcher › MDK client (phone)), Android or iOS`]];

  /* 1 ---------- set up the MCP server ---------- */
  PR.tut('cp-mobile-dev-kit-mcp-setup', {
    about: 'Prepare an agentic MDK workspace: the MDK MCP server gives an AI agent MDK templates, best practices, project context and the MDK CLI tools. You install it, connect the Cline agent to a model in SAP AI Core, register the server in Cline and add a rule file that keeps the agent away from files it must not touch.',
    learn: ['What MCP is: host application, MCP client, MCP server', 'Installing @sap/mdk-mcp-server globally with npm', 'Cline with the SAP AI Core provider (client id and secret, base and auth URL, resource group, model)', 'Registering a stdio MCP server in cline_mcp_settings.json and the schema versions it accepts', 'The four tools mdk-create, mdk-gen, mdk-manage and mdk-docs', 'Project rules for the agent (.clinerules)'],
    use: [['Dev space', m('MyDevSpace')], ['npm package', `${m(PKG)} (command ${m('mdk-mcp')})`], ['Extensions', `${m(EXT_MDK)}, ${m(EXT_CL)}`], ['AI Core key', `${m(L.aicoreKey)}: values clientid, clientsecret, serviceurls.AI_API_URL and url`], ['MCP settings', pre(MCP_JSON)], ['Rule file', `${m(RULE)} with:${pre(RULES_TXT)}`]],
    steps: [
      { t: 'Open your dev space', d: `<a href="${BASH}">Business Application Studio</a> › open ${m('MyDevSpace')} and a terminal (Terminal › New Terminal).`, go: BASH, ok: x => x.visited(/^#\/bas\/(?!manager)/) },
      { t: 'Install the MDK MCP server', d: `In the terminal: ${code('npm install -g ' + PKG)}. Check it with ${code('mdk-mcp --version')}. (SAP's other option clones the open-source repository, builds it and runs ${code('npm i -g ' + PKG + '@.')} in the clone.) The Cloud Foundry CLI is already in the dev space: ${code('cf --version')}.`, go: BASH,
        ok: x => x.did('npm-g', e => e.pkg === PKG) || anySp(sp => !!(sp.npmG || {})[PKG]) },
      { t: `Install ${EXT_MDK}`, d: `Activity bar › <b>Extensions</b> › MARKETPLACE: search ${code('mobile development kit')} › <b>${EXT_MDK}</b> › Install.`, go: BASH, ok: x => x.did('bas-ext', e => e.name === EXT_MDK) || anySp(sp => (sp.ext || []).includes(EXT_MDK)) },
      { t: 'Install Cline', d: `Extensions › search ${code('cline')} › <b>${EXT_CL}</b> › Install. The Cline icon appears in the activity bar.`, go: BASH, ok: x => x.did('bas-ext', e => e.name === EXT_CL) || anySp(sp => (sp.ext || []).includes(EXT_CL)) },
      { t: 'Connect Cline to SAP AI Core', d: `Open <b>Cline</b>. At "How will you use Cline?" pick <b>Bring my own API key</b> › Continue. API Provider ${m('SAP AI Core')}: AI Core Client Id and Client Secret, Base URL (${m('serviceurls.AI_API_URL')}) and Auth URL (${m('url')}) from the key ${m(L.aicoreKey)}, resource group ${m(L.rg)}. Refresh models, pick a deployed model, then <b>Done</b>. No key yet? Create it in the cockpit (instance ${m(L.aicoreInst)} › Create service key).`, go: BASH,
        ok: x => x.did('cline-provider', e => e.p === 'sap' && !!e.model) },
      { t: 'Register the MDK MCP server', d: `Below the Cline prompt box: <b>Manage MCP Servers</b> › <b>Settings</b> › <b>Configure MCP Servers</b>. Put this into the JSON file and save it:${pre(MCP_JSON)}Other schema versions: 26.3, 25.9, 25.6, 24.11, 24.7. Under Installed, ${m('mdk-mcp')} gets a green dot and lists its 4 tools. Click <b>Done</b>.`, go: BASH,
        ok: x => x.did('cline-mcp', e => e.ok && e.name === 'mdk-mcp') },
      { t: `Create the rule file ${RULE}`, d: `Below the prompt box: <b>Manage Cline Rules &amp; Workflows</b> › rule name ${code(RULE)} › <b>+</b>. Write the four rules into the new file and save it (your own words are fine):${pre(RULES_TXT)}`, go: BASH,
        ok: x => x.did('cline-rule', e => e.name === RULE) && anySp(ruleOk) },
    ],
  });

  /* 2 ---------- the first MDK app ---------- */
  PR.tut('cp-mobile-dev-kit-mcp-app', {
    about: `Let the agent build a whole MDK app: log on to Cloud Foundry, create the SAP Mobile Services app ${APP} with the Mobile App Editor and add it to an empty project folder, generate an offline CRUD project with one prompt, deploy it with a QR code and run it in the MDK client on the phone.`,
    learn: ['cf login with single sign-on and the API endpoint of the subaccount', 'Mobile App Editor: SAP Mobile Services app, XSUAA, sample OData service ESPM, destinations', 'The .service.metadata file the MCP server works from', 'mdk-create (CRUD template, offline) and mdk-manage (deploy, QR code)', 'Onboarding the MDK client, the offline store, the request queue and Sync Changes'],
    use: [['Needs', `the setup tutorial: ${m(PKG)}, Cline with SAP AI Core, MCP server ${m('mdk-mcp')}, rule ${m(RULE)}`], ['Project folder', m('~/projects/' + PROJ)], ['Cloud Foundry', `${code('cf login -a ' + API + ' --sso')}: org ${m(ORG)}, space ${m(SPACE)}`],
      ['Mobile app', `${m(APP)}, ID ${m(APPID)}, ${m('XSUAA')}, Add Mobile Sample OData ESPM; destination ${m(DEST)}`], ['Prompts', `${pre(P_CREATE)}${pre(P_DEPLOY)}`], ['Phone', `<a href="${PHONE}">MDK client</a>, passcode of 8 digits or more`]],
    steps: [
      { t: `Create the folder ${PROJ}`, d: `In the terminal of ${m('MyDevSpace')}: ${code('mkdir -p ~/projects/' + PROJ + ' && cd ~/projects/' + PROJ)}. This empty folder becomes the MDK project.`, go: BASH, ok: () => anySp(sp => BAS.fs.isDir(sp, DIR)) },
      { t: 'Log on to Cloud Foundry', d: `${code('cf login -a ' + API + ' --sso')}. Open the link, copy the temporary code and paste it at the prompt. Org ${m(ORG)} and space ${m(SPACE)} are targeted (the endpoint is on the overview of subaccount ${m(L.aidev)}).`, go: BASH,
        ok: x => x.did('cf-login', e => e.org === ORG && e.space === SPACE) },
      { t: `Create the mobile app ${APP}`, d: `Command palette (F1 or Ctrl+Shift+P) › <b>MDK: Open Mobile App Editor</b> › <b>Create New</b>. Application Name ${code(APP)}, Application ID ${code(APPID)}, Security Settings ${m('XSUAA')}, check <b>Add Mobile Sample OData ESPM</b> › <b>Create App</b>. Wait until the state is ${m('Started')} (Refresh).`, go: BASH,
        ok: x => x.did('mdk-app', e => e.op === 'create' && e.appId === APPID && e.name === APP && e.sec === 'XSUAA' && e.espm) || !!(app() && app().espm && app().sec === 'XSUAA') },
      { t: 'Add the app to the project', d: `In the editor select ${m(APP)}, destination ${m(DEST)}, project folder ${m('~/projects/' + PROJ)} › <b>Add App to Project</b>. The folder now has ${code('.service.metadata')}.`, go: BASH,
        ok: x => x.did('mdk-app', e => e.op === 'add' && e.appId === APPID && e.dest === DEST && e.folder === PROJ) },
      { t: 'Generate the MDK project with the agent', d: `Open <b>Cline</b> and send:${pre(P_CREATE)}Approve the ${m('mdk-create')} tool call (or turn on Auto-approve). The project files appear in ${m(PROJ)}: Application.app, Pages, Actions, Services/com_sap_edm_sampleservice_v4.service ...`, go: BASH,
        ok: x => x.did('mdk-create', e => e.folder === PROJ && e.offline && (e.ents || []).length >= 4) },
      { t: 'Deploy with an onboarding QR code', d: `Send:${pre(P_DEPLOY)}Approve ${m('mdk-manage')}. It validates, deploys to ${m(APPID)} and shows the QR code, which is also saved as ${code('.build/qrcode.svg')}.`, go: BASH,
        ok: x => x.did('mdk-deploy', e => e.appId === APPID && e.qr) },
      { t: 'Onboard the MDK client', d: `Open the <a href="${PHONE}">MDK client</a> (Android or iOS) › <b>Scan</b> › the QR code of ${m(APP)} › <b>Agree</b> › <b>Start</b> › log on › <b>Allow</b> › create and confirm a passcode. The offline store is initialized and the Main page lists the entity sets under ${m('com_sap_edm_sampleservice_v4')}.`, go: PHONE,
        ok: x => devApp(x, e => e.op === 'onboard' && e.offline) },
      { t: 'Change a record offline', d: 'Open an entity set, e.g. <b>Customers</b>, open a record › <b>Edit</b> (pencil), change a field › <b>Save</b>. Or create one with <b>+</b>, or delete one with the trash icon. The change waits in the offline request queue (see the info box beside the phone).', go: PHONE,
        ok: x => devApp(x, e => ['create', 'update', 'delete'].includes(e.op) && e.offline) },
      { t: 'Sync Changes', d: 'Back on the Main page: user menu (person icon) › <b>Sync Changes</b>. The queue is uploaded and the store downloaded again, "Sync completed".', go: PHONE,
        ok: x => devApp(x, e => e.op === 'sync' && e.n > 0) },
    ],
  });

  /* 3 ---------- evolve the app ---------- */
  PR.tut('cp-mobile-dev-kit-mcp-enhance', {
    about: `Work with the agent on ${APP} from the previous tutorial: ask project-aware questions (a client API, the documentation, offline concepts), let it rebuild the main page as a bottom navigation and the sales order list, add a rule with the client API count(), deploy each change and take the update on the phone.`,
    learn: ['Asking an MCP-backed agent about your own code (clientAPI.actionResults)', 'mdk-docs: documentation, component schemas and examples (Form Cell Attachment)', 'BottomNavigation, ObjectCell bindings, $(DT) and $(C) formatters, style classes for a status', 'Rules: a JavaScript function bound to Caption that calls clientAPI.count()', 'App updates: Check for Updates and the New Version Available dialog'],
    use: [['Needs', `${m(APP)} (${m(APPID)}) deployed from ${m('~/projects/' + PROJ)} and onboarded on the <a href="${PHONE}">MDK client</a>`], ['Prompts', [P_EXPLAIN, P_MEDIA, P_OFFLINE, P_ENH, P_CAP].map(pre).join('')]],
    steps: [
      { t: 'Ask the agent to explain a line', d: `In Cline send:${pre(P_EXPLAIN)}The line is in ${code('Rules/Application/AppUpdateSuccess.js')} of your project.`, go: BASH, ok: x => cl(x, e => /actionResults\.AppUpdate/.test(e.text || '')) },
      { t: 'Ask how to limit uploads to 2 MB', d: `Send:${pre(P_MEDIA)}Approve the ${m('mdk-docs')} tool. The answer uses a Form Cell Attachment control and writes a README with examples.`, go: BASH, ok: x => tool(x, 'mdk-docs', e => e.intent === 'media') },
      { t: 'Ask a concept question', d: `For example:${pre(P_OFFLINE)}`, go: BASH, optional: true, ok: x => cl(x, e => /offline/i.test(e.text || '') && /how/i.test(e.text || '')) },
      { t: 'Rebuild the main page and the sales order list', d: `Send:${pre(P_ENH)}Approve the tool calls (mdk-docs, mdk-gen, mdk-manage validate and deploy).`, go: BASH, ok: x => x.did('mdk-deploy', e => e.appId === APPID && e.layout === 'bottom') },
      { t: 'Take the update on the phone', d: `<a href="${PHONE}">MDK client</a> › user menu › <b>Check for Updates</b>. At <b>New Version Available!</b> tap <b>Now</b>. The main page is now a bottom navigation.`, go: PHONE,
        ok: x => devApp(x, e => e.op === 'update-app') && !!devVer() && /BottomNavigation/.test(devVer().files['Pages/Main.page'] || '') },
      { t: 'Open Sales Orders', d: 'Tap <b>Sales Orders</b> in the bottom bar: order ID, customer name, price with currency, the date formatted and a colored status.', go: PHONE, ok: x => devApp(x, e => e.op === 'tab' && e.tab === 'Sales Orders') },
      { t: 'Add the total count to the caption', d: `Send:${pre(P_CAP)}The agent writes ${code('Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js')}, binds it to Caption of ${code('SalesOrderHeaders_List.page')} (right-click › Open With › Text Editor to see it), validates and deploys.`, go: BASH,
        ok: x => x.did('mdk-deploy', e => e.appId === APPID && e.caption) },
      { t: 'Test the caption on the phone', d: 'User menu › <b>Check for Updates</b> › <b>Now</b>, then <b>Sales Orders</b>: the caption shows the number, e.g. "Sales Orders (12)".', go: PHONE,
        ok: x => devApp(x, e => e.op === 'caption' && /^Sales Orders \(\d+\)$/.test(e.text || '')) },
    ],
  });
})();
