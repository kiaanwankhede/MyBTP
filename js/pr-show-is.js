/* Show me scripts: Integration Suite AI path (MCP server from OpenAPI, MCP from API artifacts, Shopify with Surge Protection).
   Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { space, onlyIf } = PR.SH;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const sel = (name, v, n) => ({ pick: `${D} ui5-select[name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 700 });
  const next = n => ok('Next Step', n, 450);
  const ck = (v, n) => ({ click: `${D} ui5-checkbox[value="${v}"]`, n, after: 150 });
  const pkgId = name => ((IS.st().pkgs || []).find(x => x.name === name) || {}).id;
  const txt = id => ((document.getElementById(id) || {}).textContent || '').trim();
  const C = {};

  // Integration Suite capabilities and the Integration Cell (once per state)
  const icPart = [
    ...onlyIf(() => !(IS.active('ci') && IS.active('apim')), [{ go: '#/integration-suite', n: 'First the Integration Suite needs its capabilities: <b>Add Capabilities</b>.' },
      { click: '#isAddCaps', after: 600 }, { click: `${D} ui5-checkbox[value="ci"]`, n: '<b>Build Integration Scenarios</b> (Cloud Integration)...' }, { click: `${D} ui5-checkbox[value="apim"]`, n: '...and <b>Manage APIs</b> (API Management).' },
      next(), next(), next(), ok('Activate', 'Activate.', 900), { until: () => IS.active('ci') && IS.active('apim') }, { pause: 600 },
      { click: '#isAssignMe', opt: true, n: 'Assign the role collections to your user.', after: 700 }]),
    { go: '#/integration-suite/settings/runtimes', n: '<b>Settings › Runtimes</b>: API artifacts and MCP servers run on the <b>Integration Cell</b>.' },
    ...onlyIf(() => !IS.icActive(), [{ click: '#ismIcEnable', n: '<b>Enable</b> (a few seconds here, up to 30 minutes on a real tenant).', after: 600 },
      { until: () => IS.icActive() }, { click: '#ismIcRefresh', n: '<b>Refresh</b>.', after: 500 }]),
    { at: '#ismIcSt', n: 'The Integration Cell is <b>Active</b>.' }];

  const pkg = (name, desc) => [{ go: '#/integration-suite/design/integrations', n: '<b>Design › Integrations and APIs</b>.' },
    ...onlyIf(() => !pkgId(name), [{ click: '#isPkCreate', n: '<b>Create</b> a package.', after: 600 },
      { type: '[data-pf="name"]', v: name, n: `Name <b>${name}</b>...` }, { type: '[data-pf="desc"]', v: desc, n: '...and a description.' }, { click: '#isPkSave', n: 'Save.', after: 800 }]),
    { go: () => '#/integration-suite/design/integrations/' + pkgId(name) + '/artifacts', n: 'The package\'s <b>Artifacts</b> tab.' },
    { click: '#isPkEdit', opt: true, n: '<b>Edit</b>.', after: 500 }];
  const add = what => [{ click: '#isArtAdd', n: '<b>Add</b>...', after: 400 }, { click: { menu: what }, n: `...<b>${what}</b>.`, after: 600 }];
  const deploy = n => [{ click: '#ismTab-Overview', after: 400 }, { click: '#ismDeploy', n: n || '<b>Deploy</b>.', after: 600 }, ok('Yes', 'Yes.', 1000)];
  const authz = more => [{ click: '#ismTab-Policies', n: '<b>Policies</b>...', after: 500 }, { click: '#ismEdit', n: '...<b>Edit</b>.', after: 500 },
    { click: '.ism-pol[data-pol="Authorization 1"]', n: '<b>Authorization 1</b>.', after: 500 },
    { type: '#ismScopeIn', v: 'ESBMessaging.send', n: 'Add the scope <b>ESBMessaging.send</b> (Enter), so the MCP server may call this API...' },
    { js: async () => { const el = document.getElementById('ismScopeIn'); if (el) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(400); } },
    { click: '#ismTrust', n: '...and <b>Trust Upstream MCP Authorization</b>.', after: 300 }, ...(more || []), { click: '#ismSave', n: '<b>Save</b>.', after: 700 }];
  const product = (art, name, desc) => [{ go: '#/integration-suite/devhub/admin/content', n: '<b>Developer Hub › Admin Center › Content</b>.' },
    { click: '#dhSysIs', n: 'System <b>Integration Suite</b>, tab AI Artifacts.', after: 600 },
    { click: `ui5-checkbox[data-name="${art}"]`, n: `Select <b>${art}</b>.`, after: 300 }, { click: '#dhCreateProd', n: '<b>Create Product</b>.', after: 600 },
    f('name', name, `Name <b>${name}</b>...`), f('desc', desc, '...and a description.'), ok('Publish', '<b>Publish</b>: a scheduled request, Running.', 900),
    { pause: 5600 }, { click: '#dhReqRefresh', n: '<b>Refresh</b> until Success.', after: 500 }];
  const subscribe = (prod, name, desc) => [{ go: '#/integration-suite/devhub', n: 'Developer Hub <b>Home</b>.' },
    { click: `.dh-card[data-prod="${prod}"]`, n: `The product <b>${prod}</b>.`, after: 600 }, { click: '#dhSubscribe', n: '<b>Subscribe</b>...', after: 400 },
    { click: { menu: 'Create New Subscription for Agent' }, n: '...<b>Create New Subscription for Agent</b>.', after: 500 },
    f('name', name, `Name <b>${name}</b>.`), ...(desc ? [f('desc', desc)] : []), ok('Create', 'Create.', 900),
    { pause: 4600 }, { click: '#dhSubRefresh', n: '<b>Refresh</b> until Active: the credentials appear.', after: 600 }];
  const token = () => [{ js: async () => { C.url = txt('dhTokUrl'); C.key = txt('dhKey'); C.sec = txt('dhSecret'); } },
    { at: '#dhTokUrl', n: 'Copy the <b>Token URL</b>, <b>Key</b> and <b>Secret</b>.' },
    ...space(), { term: () => `curl -X POST "${C.url}" --data-urlencode grant_type=client_credentials --data-urlencode client_id=${C.key} --data-urlencode client_secret=${C.sec}`, cwd: '/home/user/projects', n: 'In a terminal of MyDevSpace: POST to the token URL with the client credentials.', n2: 'The <b>access_token</b>, valid for one hour.' },
    { js: async () => { const sp = PR.SH.sp0(); const t = sp && sp.terms.find(x => x.id === sp.curTerm); const all = t ? t.lines.map(l => l.t).join('\n') : ''; const m = all.match(/"access_token"\s*:\s*"([^"]+)"/g); C.tok = m ? m.pop().replace(/.*"access_token"\s*:\s*"|"$/g, '') : ''; } }];
  const inspect = (id, path) => [...space(),
    ...onlyIf(() => !Object.keys(BAS.RT || {}).some(k => k.endsWith(':6274')), [{ term: 'npx @modelcontextprotocol/inspector', n: 'Start the <b>MCP Inspector</b>.', n2: 'It runs on port 6274.' }]),
    { js: async () => { BAS.preview(PR.SH.sp0(), 'http://localhost:6274'); await w8(900); } },
    { click: '#miTab-Servers', opt: true, after: 300 }, { click: '#miAdd', n: 'The inspector on port 6274: <b>Add Servers</b>...', after: 400 }, { click: { menu: '+ Add manually' }, n: '...<b>+ Add manually</b>.', after: 500 },
    f('id', id, `Server ID <b>${id}</b>...`), sel('transport', 'streamable-http', '...transport <b>streamable-http</b>...'), f('url', () => 'https://' + IS.vhost() + path, `...and the MCP URL ending in <b>${path}</b>.`), ok('Add', 'Add.', 600),
    { click: `.mi-card[data-srv="${id}"] .mi-set`, n: '<b>Settings</b> of the server...', after: 500 }, f('hnew', () => 'Authorization: Bearer ' + (C.tok || ''), '...header <b>Authorization: Bearer</b> and your token (without it: 401).'), ok('Close', 'Close.', 500),
    { click: `.mi-card[data-srv="${id}"] ui5-switch`, n: 'Switch it <b>on</b>.', after: 800 }, { click: '#miTab-Tools', n: 'The <b>Tools</b> tab.', after: 500 }];
  const tool = (name, args, n, n2) => [{ click: `.mi-tl a[data-tool="${name}"]`, n: n || `Tool <b>${name}</b>.`, after: 400 },
    ...Object.entries(args).map(([k, v]) => ({ type: `.mi-arg[data-arg="${k}"]`, v, n: `<b>${k}</b>.` })),
    { click: '#miExec', n: '<b>Run</b>.', after: 800 }, { at: '#miResult', opt: true, n: n2 || 'The result.' }];

  /* ---------- MCP server from an OpenAPI specification ---------- */
  PR.SHOW['integration-suite-mcp-server'] = {
    intro: ['MCP servers run on the Integration Cell.', 'An MCP server made from an OpenAPI file: each operation becomes a tool.', 'OAuth and a scope protect it.', 'The Developer Hub publishes it as a product.', 'An agent subscription gets its own credentials.', 'Client credentials give a token.', 'An MCP client calls the tools.'],
    0: icPart,
    1: [...pkg('plant-supply-risk-package', 'This package is created to create MCP artifacts using the OpenAPI specification & API composed URL from the plant supply risk graph.'), ...add('MCP Server'),
      { at: D, n: 'Source Type <b>HTTP Endpoint with OpenAPI Specification</b>.' }, next(),
      { js: async () => { const up = document.querySelector(`${D} ui5-file-uploader[name="file"]`); if (up) { const fl = new File([JSON.stringify(IS.BDG_SPEC, null, 2)], 'plant-supply-risk-openapi.json', { type: 'application/json' }); up.dispatchEvent(new CustomEvent('change', { detail: { files: [fl] } })); } await w8(800); } },
      { at: `${D} ui5-file-uploader[name="file"]`, n: 'Upload <b>plant-supply-risk-openapi.json</b>...' },
      f('url', () => IS.BDG_URL, '...the endpoint URL of the Business Data Graph...'), f('name', 'plantSupplyRisk', '...name <b>plantSupplyRisk</b>...'), f('path', '/plantsupplyrisk', '...MCP Path <b>/plantsupplyrisk</b>.'), next(),
      ck('get_bestrun_assessment', 'Select the four tools...'), ck('get_bestrun_assessment_id'), ck('get_bestrun_assessment_id_addressRisks'), ck('get_bestrun_assessment_id_addressRisks_addressId', '...one per GET operation.'), ok('Add', '<b>Add</b>.', 1000)],
    2: [{ click: '#ismTab-Policies', n: '<b>Policies</b>: Authentication 1 (OAuth 2.0)...', after: 500 }, { click: '.ism-pol[data-pol="Authorization 1"]', n: '...and Authorization 1 with the scope <b>API.invoke</b>.', after: 500 },
      ...deploy('<b>Deploy</b>.'), { at: '#ismDeploy, .ism-head, body', n: 'Deployed: the MCP URL ends in /plantsupplyrisk.' }],
    3: product('plantSupplyRisk', 'PlantSupplyRisk', 'Get real-time visibility into plant supply risks and potential disruptions across the supply chain'),
    4: subscribe('PlantSupplyRisk', 'Plant Supply Risk Agent', 'Select most reliable supplier for each material and location taking into consideration the risk and physical distance'),
    5: token(),
    6: [...inspect('plantsupplyrisk-mcp-01', '/plantsupplyrisk'), ...tool('get_bestrun_assessment', {}, 'Tool <b>get_bestrun_assessment</b>.', 'The plants and their risk assessments.'),
      ...tool('get_bestrun_assessment_id_addressRisks', { id: '2010' }, 'Then <b>get_bestrun_assessment_id_addressRisks</b> with id 2010...', '...the address risks of London.')] };

  /* ---------- ServiceNow incidents through an API artifact ---------- */
  const SN_YAML = ['paths:', '  /incident:', '    post:', '      summary: Create an incident in ServiceNow', '      operationId: post_incident', '      requestBody:', '        required: true', '        content:', '          application/json:', '            schema:', '              type: object', '              required:', '                - short_description', '                - description', '              properties:', '                short_description:', '                  type: string', '                description:', '                  type: string', '      responses:', "        '201':", '          description: Created'].join('\n');
  const destHas = n => { const sa = (S.subaccounts || []).find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).some(d => d.name === n); };
  PR.SHOW['btp-integration-suite-mcp-gateway'] = {
    intro: ['', 'The backend: a destination in the subaccount.', 'An API artifact on the Integration Cell.', 'The API needs an operation.', 'MCP server and API talk with a token.', 'An MCP server made from the API artifact.', '', '', ''],
    0: icPart,
    1: [{ go: '#/cockpit/sa/sa-build/destinations', n: `Cockpit › subaccount <b>${PR.L.build}</b> › Connectivity › <b>Destinations</b>.` },
      ...onlyIf(() => !destHas('ServiceNow'), [{ click: '#dsCreate', n: '<b>Create</b>...', after: 500 }, ok('Create', '...From Scratch.', 800),
        { type: 'ui5-input[data-k="name"]', v: 'ServiceNow', n: 'Name <b>ServiceNow</b>, type HTTP...' }, { type: 'ui5-input[data-k="url"]', v: 'https://dev271828.service-now.practice.example', n: '...the URL of the ServiceNow instance, proxy Internet...' },
        { pick: 'ui5-select[data-k="auth"]', v: 'BasicAuthentication', n: '...<b>BasicAuthentication</b>...' }, { pause: 400 },
        { type: 'ui5-input[data-k="f.User"]', v: 'admin', n: '...user admin...' }, { type: 'ui5-input[data-k="f.Password"]', v: 'Practice#2026', n: '...and the password.' },
        { click: '#dsAddProp', n: 'An additional property...', after: 400 }, { type: 'ui5-combobox[data-pk="0"]', v: 'IntegrationCell.Include', n: '...<b>IntegrationCell.Include</b> = true: the Integration Cell may use this destination.' }, { type: 'ui5-input[data-pv="0"]', v: 'true' },
        { click: '#dsSave', n: '<b>Save</b>.', after: 800 }])],
    2: [...pkg('ServiceNow MCP', 'API and MCP server that create ServiceNow incidents for AI agents'), ...add('API'),
      { at: D, n: 'Runtime Profile <b>Integration Cell</b>.' }, next(), sel('dest', 'ServiceNow', 'API Provider: the destination <b>ServiceNow</b>.'), next(),
      f('name', 'ServiceNow API', 'Name <b>ServiceNow API</b>...'), f('relUrl', '/api/now/table', '...Relative URL <b>/api/now/table</b>...'), f('basePath', '/ticketCreation', '...API Base Path <b>/ticketCreation</b>.'),
      ok('Add and Open in API Designer', '<b>Add and Open in API Designer</b>.', 1000)],
    3: [{ js: async () => { const ta = document.getElementById('ismSpec'); if (ta) { ta.value = ta.value.replace('paths: {}', SN_YAML); ta.dispatchEvent(new Event('input', { bubbles: true })); } await w8(400); } },
      { at: '#ismSpec', n: 'In the <b>Code</b> tab, <b>paths: {}</b> becomes a POST on <b>/incident</b> with short_description and description (servers and security stay).' }, { click: '#ismSave', n: '<b>Save</b>.', after: 700 }],
    4: [...authz(), ...deploy()],
    5: [{ go: () => '#/integration-suite/design/integrations/' + pkgId('ServiceNow MCP') + '/artifacts', n: 'Back in the package.' }, { click: '#isPkEdit', opt: true, after: 500 }, ...add('MCP Server'),
      { click: () => [...document.querySelectorAll(`${D} ui5-radio-button`)].find(r => /^API \(an API artifact/.test(r.getAttribute('text') || r.textContent || '')), n: 'Source Type <b>API</b>.', after: 300 }, next(),
      sel('api', 'ServiceNow API', 'API <b>ServiceNow API</b>...'), f('name', 'ServiceNowMCP', '...name <b>ServiceNowMCP</b>...'), f('path', '/ticketCreationMCP', '...MCP Path <b>/ticketCreationMCP</b>.'), next(),
      ck('post_incident', 'The tool <b>post_incident</b>.'), ok('Add', 'Add.', 1000), ...deploy()],
    6: [...product('ServiceNowMCP', 'ServiceNowIncidents', 'Create ServiceNow incidents from AI agents'), ...subscribe('ServiceNowIncidents', 'Incident Agent')],
    7: token(),
    8: [...inspect('servicenow-mcp-01', '/ticketCreationMCP'), ...tool('post_incident', { short_description: 'Laptop does not start', description: 'Black screen after the update, created by my AI agent' }, '<b>post_incident</b>.', 'An incident number <b>INC00...</b>: created in ServiceNow by the agent.')] };

  /* ---------- Shopify orders, natural-language API, Surge Protection ---------- */
  PR.SHOW['teched-developer-garage-mcp-gateway'] = {
    intro: ['', 'Describe the API in words; the designer writes the specification.', 'Shopify wants its token in a header.', 'Surge Protection stops agents that loop.', '', '', '', '', ''],
    0: icPart,
    1: [...pkg('Webshop User01', 'TechEd developer garage: Shopify orders as MCP tools'), ...add('API'), next(), sel('dest', 'Shopify', 'API Provider: the destination <b>Shopify</b>.'), next(),
      f('name', 'ShopifyAPI User01', 'Name <b>ShopifyAPI User01</b>...'), f('relUrl', '/admin/api/2026-07', '...Relative URL <b>/admin/api/2026-07</b>...'), f('basePath', '/webshopUser01', '...API Base Path <b>/webshopUser01</b>.'),
      f('nl', 'Shopify Admin API for orders: query orders, get an order by its ID and create a new order (sales order) with line items.', '<b>Describe the API</b> in plain words.'),
      ok('Add and Open in API Designer', 'Add and Open in API Designer.', 1000), { at: '#ismSpec', n: 'The generated specification has /orders.json and /orders/{order_id}.json.' }, { click: '#ismSave', n: 'Save.', after: 700 }],
    2: [...authz([{ click: '.ism-pi[data-k="cm"]', n: 'From the palette: <b>Content Modifier</b>...', after: 500 }, { click: '#ismCmAdd', n: '...Message Header › Add...', after: 400 },
      { type: '.ism-hn', v: 'X-Shopify-Access-Token', n: '...<b>X-Shopify-Access-Token</b>...' }, { type: '.ism-hv', v: 'shpat_practice_7f3c9a1e52', n: '...with the shop\'s access token.' }]), ...deploy()],
    3: [{ go: () => '#/integration-suite/design/integrations/' + pkgId('Webshop User01') + '/artifacts', n: 'Back in the package.' }, { click: '#isPkEdit', opt: true, after: 500 }, ...add('MCP Server'),
      { click: () => [...document.querySelectorAll(`${D} ui5-radio-button`)].find(r => /^API \(an API artifact/.test(r.getAttribute('text') || r.textContent || '')), n: 'Source Type <b>API</b>.', after: 300 }, next(),
      sel('api', 'ShopifyAPI User01', 'API <b>ShopifyAPI User01</b>...'), f('name', 'ShopifyMCP User01', '...name <b>ShopifyMCP User01</b>...'), f('path', '/webshopUser01/mcp', '...MCP Path <b>/webshopUser01/mcp</b>.'), next(),
      ck('get_orders_json', 'All three order tools.'), ck('post_orders_json'), ck('get_orders_order_id_json'), ok('Add', 'Add.', 1000),
      { click: '#ismTab-Policies', n: '<b>Policies</b>...', after: 500 }, { click: '#ismEdit', n: '...Edit.', after: 500 }, { click: '.ism-pi[data-k="surge"]', n: 'Palette: <b>Surge Protection</b>...', after: 500 },
      { type: '#ismP-calls', v: '5', n: '...Number of Calls <b>5</b>...' }, { type: '#ismP-secs', v: '10', n: '...in <b>10</b> seconds.' }, { click: '#ismSave', n: 'Save.', after: 700 }, ...deploy()],
    4: [...product('ShopifyMCP User01', 'WebshopUser01', 'Query and create Shopify orders from AI agents'), ...subscribe('WebshopUser01', 'Webshop Agent User01')],
    5: token(),
    6: [...inspect('webshop-mcp-01', '/webshopUser01/mcp'), ...tool('post_orders_json', { order: JSON.stringify({ email: 'garage@example.com', line_items: [{ title: 'MCP sticker pack', quantity: 2, price: '4.50' }] }) }, '<b>post_orders_json</b> with an order.', 'The new order with its 10-digit id.'),
      { js: async () => { const m = ((document.getElementById('miResult') || {}).textContent || '').match(/"id":\s*(\d{10})/); C.oid = m ? m[1] : ''; } },
      ...tool('get_orders_order_id_json', { order_id: () => C.oid || '' }, 'Read it back: <b>get_orders_order_id_json</b> with that id.', 'The order with the MCP sticker pack.')],
    7: [{ click: '.mi-tl a[data-tool="get_orders_json"]', n: 'Tool <b>get_orders_json</b>.', after: 300 }, { at: '#miExec', n: 'MyBTP now presses <b>Run</b> six times within 10 seconds, like an agent stuck in a loop.' },
      { js: async () => { for (let k = 0; k < 6; k++) { const b = document.getElementById('miExec'); if (b) b.click(); await w8(700); } } },
      { click: '#miExec', n: '...the sixth call...', after: 600 }, { at: '#miResult', n: '..."Surge protection: too many calls" (HTTP 429). The backend is safe from looping agents.' }] };
})();
