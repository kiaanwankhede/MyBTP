/* Show me scripts: Integration Suite AI path (MCP server from OpenAPI, MCP from API artifacts, Shopify with Surge Protection).
   Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { space, onlyIf } = PR.SH;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 700 });
  const next = n => ok('Next', n, 450);
  const ck = (v, n) => ({ click: `${D} ui5-checkbox[value="${v}"]`, n, after: 150 });
  const radio = (t, n) => ({ click: () => [...document.querySelectorAll(`${D} ui5-radio-button`)].find(r => (r.getAttribute('text') || r.textContent || '').trim() === t) || null, n, after: 350 });
  const row = (t, n) => ({ click: () => [...document.querySelectorAll(`${D} tr`)].filter(r => r.getClientRects().length && r.textContent.includes(t)).pop() || null, n, after: 250 });
  const pkgId = name => ((IS.st().pkgs || []).find(x => x.name === name) || {}).id;
  const secret = id => ((document.getElementById(id) || { dataset: {} }).dataset.value || '').trim();
  const C = {};

  // Integration Suite capabilities and the Integration Cell (once per state)
  const icPart = [
    ...onlyIf(() => !(IS.active('ci') && IS.active('apim')), [{ go: '#/integration-suite', n: 'First the Integration Suite needs its capabilities: <b>Add Capabilities</b>.' },
      { click: '#isAddCaps', after: 600 }, { click: `${D} ui5-checkbox[value="ci"]`, n: '<b>Build Integration Scenarios</b> (Cloud Integration)...' }, { click: `${D} ui5-checkbox[value="apim"]`, n: '...and <b>Manage APIs</b> (API Management).' },
      ok('Next Step', '', 450), ok('Next Step', '', 450), ok('Next Step', '', 450), ok('Activate', 'Activate.', 900), { until: () => IS.active('ci') && IS.active('apim') }, { pause: 600 },
      { click: '#isAssignMe', opt: true, n: 'Assign the role collections to your user.', after: 700 }]),
    { go: '#/integration-suite/settings/runtimes', n: '<b>Settings › Runtimes</b>: API artifacts and MCP servers run on the <b>Integration Cell</b>.' },
    ...onlyIf(() => !IS.icActive(), [{ click: '#ismIcEnable', n: '<b>Activate</b> (a few seconds here, up to 30 minutes on a real tenant).', after: 600 },
      { until: () => IS.icActive() }, { click: '#ismIcRefresh', n: '<b>Refresh</b>.', after: 500 }]),
    { at: '#ismIcSt', n: 'The Integration Cell is <b>Active</b>.' }];

  const pkg = (name, desc) => [{ go: '#/integration-suite/design/integrations', n: '<b>Design › Integrations and APIs</b>.' },
    ...onlyIf(() => !pkgId(name), [{ click: '#isPkCreate', n: '<b>Create</b> a package.', after: 600 },
      { type: '[data-pf="name"]', v: name, n: `Name <b>${name}</b>...` }, { type: '[data-pf="desc"]', v: desc, n: '...and a short description.' }, { click: '#isPkSave', n: '<b>Save</b>.', after: 800 }]),
    { go: () => '#/integration-suite/design/integrations/' + pkgId(name) + '/artifacts', n: 'The package\'s <b>Artifacts</b> tab.' },
    { click: '#isPkEdit', opt: true, n: '<b>Edit</b>.', after: 500 }];
  const back = name => [{ go: () => '#/integration-suite/design/integrations/' + pkgId(name) + '/artifacts', n: 'Back in the package.' }, { click: '#isPkEdit', opt: true, after: 500 }];
  const add = what => [{ click: '#isArtAdd', n: '<b>Add</b>...', after: 400 }, { click: { menu: what }, n: `...<b>${what}</b>.`, after: 600 }];
  const deploy = n => [{ click: '#ismDeploy', n: n || '<b>Deploy</b>.', after: 600 }, ok('Deploy', 'Runtime profile and virtual host are proposed: <b>Deploy</b>.', 1000)];
  // the policy flow: choose a policy, open the toolbar, open a settings tab
  const policies = n => [{ click: '#ismTabs a[data-k="Policies"]', n: n || '<b>Policies</b>: the flow each call passes.', after: 500 }, { click: '#ismEdit', opt: true, after: 500 }];
  const pol = (name, n) => ({ click: `.ism-pol[data-pol="${name}"]`, n, after: 450 });
  const tool0 = (grp, key, n1, n2) => [{ click: '#ismPal-' + grp, n: n1, after: 400 }, { click: `ui5-popover.ism-pop a.ism-pi[data-k="${key}"]`, n: n2, after: 500 }];
  const save0 = { click: '#ismSave', n: '<b>Save</b>.', after: 700 };
  const trust = [pol('Authorization 1', '<b>Authorization 1</b>: may this caller use the API?'),
    { type: '#ismScopeIn', v: 'ESBMessaging.send', n: 'Add the scope <b>ESBMessaging.send</b> (Enter), the scope of MCP servers and integration flows...' },
    { js: async () => { const el = document.getElementById('ismScopeIn'); if (el) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(400); } },
    { click: '#ismTrust', n: '...and <b>Trust Upstream MCP Authorization</b>: the MCP server in front has already checked the agent.', after: 300 }];
  const product = (art, name, desc) => [{ go: '#/integration-suite/devhub', n: '<b>Engage</b> on the left, or the grid icon › <b>Developer Hub</b>.' },
    { click: '#dhAdmin', n: '<b>Admin Center</b>...', after: 400 }, { click: 'ui5-popover.dv-pop a[data-adm="content"]', n: '...<b>Content</b>.', after: 600 },
    { click: '#dhSysIs', n: 'The business system of the Integration Suite.', after: 600 }, { click: '#dhTab-AIArtifacts', n: 'Tab <b>AI Artifacts</b>: the deployed MCP servers.', after: 500 },
    { click: `ui5-checkbox[data-name="${art}"]`, n: `Select <b>${art}</b>.`, after: 300 }, { click: '#dhCreateProd', n: '<b>Create Product</b>.', after: 600 },
    f('name', name, `Name <b>${name}</b>...`), f('desc', desc, '...and a description.'), ok('Publish', '<b>Publish</b>. This runs in the background.', 900),
    { click: '#dhReqMsg a', n: 'Follow it in <b>Scheduled Requests</b>.', after: 600 }, { pause: 5200 }, { click: '#dhReqRefresh', n: '<b>Refresh</b> until Success.', after: 500 }];
  const subscribe = (prod, name, desc) => [{ go: '#/integration-suite/devhub', n: 'The catalog of the Developer Hub.' },
    { click: `.dv-card[data-prod="${prod}"]`, n: `The product <b>${prod}</b>.`, after: 600 }, { click: '#dhSubscribe', n: '<b>Subscribe</b>...', after: 400 },
    { click: { menu: 'Create New Subscription for Agent' }, n: '...<b>Create New Subscription for Agent</b>.', after: 500 },
    f('name', name, `Name <b>${name}</b>...`), f('desc', desc, '...and what this agent does.'), ok('Create', '<b>Create</b>.', 900),
    { pause: 4300 }, { click: '#dhSubRefresh', n: '<b>Refresh</b> until the status is Active: the credentials appear.', after: 600 }];
  const lines = () => { const sp = PR.SH.sp0(); const t = sp && sp.terms.find(x => x.id === sp.curTerm); return t ? t.lines.map(l => l.t) : []; };
  const token = () => [{ js: async () => { C.url = secret('dhTokUrl'); C.key = secret('dhKey'); C.sec = secret('dhSecret'); } },
    { at: '#dhTokUrl', n: 'The section <b>Credentials</b>: <b>Token URL</b>, <b>Key</b> (the client ID) and <b>Secret</b>, each with a copy icon.' }, { click: '#dhEye', n: 'The eye icon shows key and secret.', after: 500 },
    ...space(), { term: () => `curl -s -X POST '${C.url}' --data-urlencode 'grant_type=client_credentials' --data-urlencode 'client_id=${C.key}' --data-urlencode 'client_secret=${C.sec}' | jq -r .access_token`, cwd: '/home/user/projects', n: 'In a terminal of MyDevSpace: a POST to the token URL with key and secret. The single quotes matter, both contain special characters.', n2: 'The <b>access token</b>, valid for one hour.' },
    { js: async () => { C.tok = lines().map(x => x.trim()).filter(x => /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(x)).pop() || ''; } }];
  const mi = (sel, n, after) => ({ click: sel, n, after: after || 450 });
  const inspect = (id, path) => [...space(),
    ...onlyIf(() => !Object.keys(BAS.RT || {}).some(k => k.endsWith(':6274')), [{ term: 'npx @modelcontextprotocol/inspector', n: 'Start the <b>MCP Inspector</b>.', n2: 'It runs on port 6274.' }]),
    { js: async () => { BAS.preview(PR.SH.sp0(), 'http://localhost:6274'); await w8(900); } }, mi('#bxFull', 'Port 6274 opens in a preview; this icon shows it in a browser tab.', 900),
    { click: '#miTab-Servers', opt: true, after: 300 }, mi('#miAdd', '<b>Add Servers</b>...'), mi({ text: '+ Add manually', sel: '#miRoot button' }, '...<b>+ Add manually</b>.'),
    { type: '#miDlg [name="id"]', v: id, n: `Server ID <b>${id}</b>...` }, { pick: '#miDlg [name="t"]', v: 'streamable-http', n: '...transport <b>streamable-http</b>...' }, { type: '#miDlg [name="url"]', v: () => 'https://' + IS.vhost() + path, n: `...and the MCP URL ending in <b>${path}</b>.` }, mi('#miKeep', '<b>Add</b>.', 600),
    mi(`.mi-card[data-srv="${id}"] .mi-set`, '<b>Settings</b> of the server...'), mi({ text: 'Custom Headers', sel: '#miDlg summary' }, '...<b>Custom Headers</b>...'), mi({ text: '+ Add Header', sel: '#miDlg button' }, '...<b>+ Add Header</b>.'),
    { type: '#miDlg [data-kv="k"]', v: 'Authorization', n: 'Key <b>Authorization</b>...' }, { type: '#miDlg [data-kv="v"]', v: () => 'Bearer ' + (C.tok || ''), n: '...value <b>Bearer</b> and your token (without it: 401).' }, mi('#miClose', 'Close.'),
    mi(`.mi-card[data-srv="${id}"] .mi-sw`, 'Switch it <b>on</b>.', 1600), mi('#miTab-Tools', 'Connected. The <b>Tools</b> tab.', 500)];
  const tool = (name, args, n, n2) => [{ click: `.mi-it[data-tool="${name}"]`, n: n || `Tool <b>${name}</b>.`, after: 400 },
    ...Object.entries(args).map(([k, v]) => ({ type: `.mi-arg[data-arg="${k}"]`, v, n: `<b>${k}</b>.` })),
    { click: '#miExec', n: '<b>Execute Tool</b>.', after: 1000 }, { at: '#miResult', opt: true, n: n2 || 'The result.' }];

  /* ---------- MCP server from an OpenAPI specification ---------- */
  PR.SHOW['integration-suite-mcp-server'] = {
    intro: ['MCP servers run on the Integration Cell.', 'An MCP server made from an OpenAPI file: each operation can become a tool.', 'Two policies protect every MCP server.', 'The Developer Hub publishes it as a product.', 'An agent subscription gets its own credentials.', 'Client credentials give a token.', 'An MCP client calls the tools.'],
    0: icPart,
    1: [...pkg('plant-supply-risk-package', 'MCP artifacts for the plant supply risk API'), ...add('MCP Server'),
      radio('HTTP Endpoint with OpenAPI Specification', 'Source Type <b>HTTP Endpoint with OpenAPI Specification</b>.'), next(), radio('Upload', 'Method <b>Upload</b>...'),
      { js: async () => { const up = document.querySelector(`${D} ui5-file-uploader[name="file"]`); if (up) { const fl = new File([JSON.stringify(IS.BDG_SPEC, null, 2)], 'plant-supply-risk-openapi.json', { type: 'application/json' }); up.dispatchEvent(new CustomEvent('change', { detail: { files: [fl] } })); } await w8(800); } },
      { at: `${D} ui5-file-uploader[name="file"]`, n: '...the file <b>plant-supply-risk-openapi.json</b>...' },
      f('url', () => IS.BDG_URL, '...the endpoint URL of the Business Data Graph...'), f('name', 'plantSupplyRisk', '...name <b>plantSupplyRisk</b>...'), f('path', '/plantsupplyrisk', '...MCP Path <b>/plantsupplyrisk</b>.'), next(),
      ck('get_bestrun_assessment', 'Select four of the six tools: only what an agent needs for this job.'), ck('get_bestrun_assessment_id'), ck('get_bestrun_assessment_id_addressRisks'), ck('get_bestrun_assessment_id_addressRisks_addressId'), ok('Add', '<b>Add</b>.', 1000)],
    2: [...policies('<b>Policies</b>: Authentication asks who is calling...').slice(0, 1), pol('Authorization 1', '...and <b>Authorization 1</b> if this caller may use the server.'), { at: '#ismSheet', n: 'The scope <b>API.invoke</b> or the developer key of the Developer Hub is enough.' },
      ...deploy(), { at: '#ismUrl', n: 'Deployed. The <b>MCP URL</b> ends in /plantsupplyrisk; the icon next to it copies it.' }],
    3: product('plantSupplyRisk', 'PlantSupplyRisk', 'Get real-time visibility into plant supply risks'),
    4: subscribe('PlantSupplyRisk', 'Plant Supply Risk Agent', 'Chooses the most reliable supplier for a material and a plant'),
    5: token(),
    6: [...inspect('plantsupplyrisk-mcp-01', '/plantsupplyrisk'), ...tool('get_bestrun_assessment', {}, 'Tool <b>get_bestrun_assessment</b>.', 'The plants and their risk assessments.'),
      ...tool('get_bestrun_assessment_id_addressRisks', { id: '2010' }, 'Then <b>get_bestrun_assessment_id_addressRisks</b> with id 2010...', '...the address risks of London.')] };

  /* ---------- ServiceNow incidents through an API artifact ---------- */
  const destHas = n => { const sa = (S.subaccounts || []).find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).some(d => d.name === n); };
  PR.SHOW['btp-integration-suite-mcp-gateway'] = {
    intro: ['', 'The backend: a destination in the subaccount.', 'An API artifact on the Integration Cell.', 'The API needs an operation.', 'MCP server and API talk with a token.', 'An MCP server made from the API artifact.', '', '', ''],
    0: icPart,
    1: [{ go: '#/cockpit/sa/sa-build/destinations', n: `Cockpit › subaccount <b>${PR.L.build}</b> › Connectivity › <b>Destinations</b>.` },
      ...onlyIf(() => !destHas('ServiceNow'), [{ click: '#dsCreate', n: '<b>Create</b>...', after: 500 }, ok('Create', '...From Scratch.', 800),
        { type: 'ui5-input[data-k="name"]', v: 'ServiceNow', n: 'Name <b>ServiceNow</b>, type HTTP...' }, { type: 'ui5-input[data-k="url"]', v: 'https://dev271828.service-now.practice.example', n: '...the URL of the ServiceNow instance, proxy Internet...' },
        { pick: 'ui5-select[data-k="auth"]', v: 'BasicAuthentication', n: '...<b>BasicAuthentication</b>...' }, { pause: 400 },
        { type: 'ui5-input[data-k="f.User"]', v: 'admin', n: '...user admin...' }, { type: 'ui5-input[data-k="f.Password"]', v: 'Practice#2026', n: '...and the password.' },
        { click: '#dsAddLabel', n: '<b>Add Label</b>...', after: 400 }, { type: 'ui5-combobox[data-lk="0"]', v: 'IntegrationCell.Include', n: '...<b>IntegrationCell.Include</b> = true: Integration Suite may use this destination for API artifacts.' }, { type: 'ui5-input[data-lv="0"]', v: 'true' },
        { click: '#dsSave', n: '<b>Create</b>.', after: 800 }])],
    2: [...pkg('ServiceNow MCP', 'API and MCP server for ServiceNow incidents'), ...add('API'),
      { at: D, n: 'Runtime Profile <b>Integration Cell</b>.' }, next(), radio('API Provider', '<b>API Provider</b>: the backend is a destination.'), next(), row('ServiceNow', 'The destination <b>ServiceNow</b>.'), next(),
      f('name', 'ServiceNow API', 'Name <b>ServiceNow API</b>...'), f('relUrl', '/api/now/table', '...Relative URL <b>/api/now/table</b>...'), f('basePath', '/ticketCreation', '...API Base Path <b>/ticketCreation</b>.'), next(),
      ok('Add and Open in API Designer', 'No description for the generator this time: <b>Add and Open in API Designer</b>.', 1000)],
    3: [{ js: async () => { const ta = document.getElementById('ismSpec'); if (ta) { ta.value = ta.value.replace('paths: {}', PR.ISMCP.SN_PATHS); ta.dispatchEvent(new Event('input', { bubbles: true })); } await w8(700); } },
      { at: '#ismSpec', n: 'In the <b>Code</b> view the line <b>paths: {}</b> becomes three operations: find, create and read an incident. Servers and security stay.' }, { at: '#ismPrev', opt: true, n: 'The preview lists them.' }, save0, { click: '#ismSwitch', n: '<b>Switch to API Details</b>.', after: 600 }],
    4: [...policies(), ...trust, pol('Authentication', '<b>Authentication</b>: which kinds of sign-in the API accepts.'),
      { js: async () => { const el = document.getElementById('ismAuthTypes'); if (el) { [...el.querySelectorAll('ui5-mcb-item')].forEach(x => { if (x.dataset.v === 'basic') x.selected = true; }); el.dispatchEvent(new CustomEvent('selection-change')); } await w8(400); } }, { at: '#ismAuthTypes', n: 'Type: <b>Basic</b> joins OAuth and Client Certificate.' }, save0, ...deploy()],
    5: [...back('ServiceNow MCP'), ...add('MCP Server'), { at: D, n: 'Source Type <b>API</b>.' }, next(), { click: `${D} [name="api"] ui5-icon`, n: 'The value help of the field <b>API</b>...', after: 500 }, row('ServiceNow API', '...<b>ServiceNow API</b>...'), { click: '#ismPickAdd', n: '...<b>Add</b>.', after: 400 },
      f('name', 'ServiceNowMCP', 'Name <b>ServiceNowMCP</b>...'), f('path', '/ticketCreationMCP', '...MCP Path <b>/ticketCreationMCP</b>.'), next(),
      ck('get_incident', 'All three operations become tools.'), ck('post_incident'), ck('get_incident_sys_id'), ok('Add', '<b>Add</b>.', 1000), ...deploy()],
    6: [...product('ServiceNowMCP', 'ServiceNowIncidents', 'Find and create ServiceNow incidents from AI agents'), ...subscribe('ServiceNowIncidents', 'Incident Agent', 'Opens incidents for employees')],
    7: token(),
    8: [...inspect('servicenow-mcp-01', '/ticketCreationMCP'), ...tool('post_incident', { short_description: 'Laptop does not start', description: 'Black screen after the update, created by my AI agent' }, '<b>post_incident</b>.', 'An incident number <b>INC00...</b>: created in ServiceNow by the agent.'),
      { js: async () => { C.inc = (/INC00\d+/.exec((document.getElementById('miResult') || {}).textContent || '') || [''])[0]; } }, ...tool('get_incident', { sysparm_query: () => 'number=' + C.inc }, 'Read it back: <b>get_incident</b>, filtered by the number.', 'The same incident, read from ServiceNow.')] };

  /* ---------- Shopify orders, natural-language API, Surge Protection ---------- */
  PR.SHOW['teched-developer-garage-mcp-gateway'] = {
    intro: ['', 'Describe the API in words; the designer writes the specification.', 'Shopify wants its token in a header.', 'Surge Protection stops agents that loop.', '', '', '', '', ''],
    0: icPart,
    1: [...pkg('Webshop User01', 'TechEd developer garage: Shopify orders as MCP tools'), ...add('API'), next(), radio('API Provider', '<b>API Provider</b>.'), next(), row('Shopify', 'The destination <b>Shopify</b>.'), next(),
      f('name', 'ShopifyAPI User01', 'Name <b>ShopifyAPI User01</b>...'), f('relUrl', '/admin/api/2026-07', '...Relative URL <b>/admin/api/2026-07</b>...'), f('basePath', '/webshopUser01', '...API Base Path <b>/webshopUser01</b>.'), next(),
      f('nl', () => PR.ISMCP.NL, '<b>Describe your API</b> in plain words...'), { click: '#ismGen', n: '...and <b>Generate</b>.', after: 2600 },
      ok('Add and Open in API Designer', '<b>Add and Open in API Designer</b>.', 1000), { at: '#ismSpec', n: 'The generated specification has /orders.json and /orders/{order_id}.json.' }, save0, { click: '#ismSwitch', n: '<b>Switch to API Details</b>.', after: 600 }],
    2: [...policies(), ...trust, ...tool0('step-transform', 'step:contentModifier', 'Toolbar › <b>Transformation</b>...', '...<b>Content Modifier</b>: it changes headers and body on the way to the shop.'),
      { click: '#ismSheetTabs a[data-tab="Message Header"]', n: 'Tab <b>Message Header</b>...', after: 400 }, { click: '#ismSheet .if-tadd', n: '...<b>Add</b>.', after: 400 },
      { type: () => document.querySelectorAll('#ismSheet .if-tc')[1] || null, v: 'X-Shopify-Access-Token', n: 'Create the header <b>X-Shopify-Access-Token</b>...' }, { type: () => document.querySelectorAll('#ismSheet .if-tc')[3] || null, v: 'shpat_practice_7f3c9a1e52', n: '...with the shop\'s access token as a constant.' }, save0, ...deploy()],
    3: [...back('Webshop User01'), ...add('MCP Server'), { at: D, n: 'Source Type <b>API</b>.' }, next(), { click: `${D} [name="api"] ui5-icon`, n: 'The value help of the field <b>API</b>...', after: 500 }, row('ShopifyAPI User01', '...<b>ShopifyAPI User01</b>...'), { click: '#ismPickAdd', n: '...<b>Add</b>.', after: 400 },
      f('name', 'ShopifyAPI_User01_mcpServer', 'Name <b>ShopifyAPI_User01_mcpServer</b>...'), f('path', '/webshopUser01/mcp', '...MCP Path <b>/webshopUser01/mcp</b>.'), next(),
      ck('get_orders_json', 'All three order tools.'), ck('post_orders_json'), ck('get_orders_order_id_json'), ok('Add', '<b>Add</b>.', 1000),
      ...policies(), ...tool0('traffic', 'surge', 'Toolbar › <b>Traffic Management</b>...', '...<b>Surge Protection</b>.'),
      { type: '#ismP-calls', v: '5', n: 'Calls <b>5</b>...' }, { type: '#ismP-dur', v: '10', n: '...in <b>10</b> seconds. More calls are aborted.' }, save0, ...deploy()],
    4: [...product('ShopifyAPI_User01_mcpServer', 'WebshopUser01', 'Shopify orders as tools for AI agents'), ...subscribe('WebshopUser01', 'Webshop Agent User01', 'Answers questions about orders and creates new ones')],
    5: token(),
    6: [...inspect('webshop-mcp-01', '/webshopUser01/mcp'), { js: async () => { if (IS.mcp.surgeReset) IS.mcp.surgeReset(); } }, { click: '.mi-it[data-tool="post_orders_json"]', n: 'Tool <b>post_orders_json</b>.', after: 400 }, { click: '#miForm [data-mi="asjson"]', opt: true, n: '<b>Edit as JSON</b> is quicker for nested arguments.', after: 400 },
      { type: '#miJson', v: JSON.stringify({ order: { email: 'garage@example.com', line_items: [{ title: 'MCP sticker pack', quantity: 2, price: '4.50' }] } }), n: 'An order with one line item.' }, { click: '#miExec', n: '<b>Execute Tool</b>.', after: 1000 }, { at: '#miResult', opt: true, n: 'The new order with its 10-digit id.' },
      { js: async () => { const m = ((document.getElementById('miResult') || {}).textContent || '').match(/"id":\s*(\d{10})/); C.oid = m ? m[1] : ''; } },
      ...tool('get_orders_order_id_json', { order_id: () => C.oid || '' }, 'Read it back: <b>get_orders_order_id_json</b> with that id.', 'The order with the MCP sticker pack.')],
    7: [{ click: '.mi-it[data-tool="get_orders_json"]', n: 'Tool <b>get_orders_json</b>.', after: 300 }, { at: '#miExec', n: 'MyBTP now presses <b>Execute Tool</b> six times within 10 seconds, like an agent stuck in a loop.' },
      { js: async () => { for (let k = 0; k < 7; k++) { if (!document.getElementById('miExec')) { const t = document.querySelector('.mi-it[data-tool="get_orders_json"]'); if (t) t.click(); await w8(150); } const b = document.getElementById('miExec'); if (b) b.click(); await w8(750); if (/Surge protection/.test((document.getElementById('miResult') || {}).textContent || '')) break; } } },
      { at: '#miResult', n: '<b>Surge protection</b>: more than 5 requests in 10 seconds (HTTP 429). The shop is safe from looping agents.' }] };
})();
