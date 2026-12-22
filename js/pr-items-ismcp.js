/* Practice phase 5, batch 2: SAP's Integration Suite MCP tutorials (area 'ismcp'):
   integration-suite-mcp-server, btp-integration-suite-mcp-gateway, teched-developer-garage-mcp-gateway.
   Everything runs in the subaccount Build-Dev (Integration Suite with the Integration Cell runtime, Developer Hub)
   and the dev space MyDevSpace (browser MCP Inspector). The backends (Business Data Graph, ServiceNow, Shopify)
   are practice stand-ins on *.practice.example hosts. Checks read events of js/is-mcp*.js. */
'use strict';
(function () {
  const m = PR.m; const L = PR.L;
  const IS0 = '#/integration-suite/design/integrations'; const RT = '#/integration-suite/settings/runtimes';
  const DH0 = '#/integration-suite/devhub'; const DHC = DH0 + '/admin/content'; const BASD = '#/bas/manager';
  const DEST = '#/cockpit/sa/sa-build/destinations';
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const dest = n => { const sa = (S.subaccounts || []).find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).find(d => d.name === n); };
  const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  // the first visit: capabilities and roles; then the runtime
  const first = `<b>First visit?</b> Home page of Integration Suite › <b>Add Capabilities</b>: tick <b>Build Integration Scenarios</b> and <b>Manage APIs</b> › Next Step until <b>Activate</b>. After a few seconds choose <b>Assign them to me</b> in the yellow message.`;
  const icStep = { t: 'Activate the Integration Cell', d: `${first}<br>Then, in the Integration Suite of ${m(L.build)}: <b>Settings</b> › <b>Runtimes</b> › tab <b>Integration Cell</b> › <b>Activate</b>. Provisioning takes a few seconds here (up to 30 minutes on a real tenant): choose <b>Refresh</b> until the status is Active. API artifacts and MCP servers run only there. If it is already Active from an earlier exercise, just open the page.`, go: RT,
    ok: x => IS.canDesign() && (x.did('is-ic', e => e.status === 'Active') || (x.visited(/settings\/runtimes/) && IS.icActive())) };
  // the way from a new package to the Add menu
  const pkgWay = (n, what) => `<b>Design › Integrations and APIs</b> › <b>Create</b>: Name ${m(n)} and a short description › <b>Save</b>. Then <b>Edit</b> › tab <b>Artifacts</b> › <b>Add</b> › <b>${what}</b>.`;
  const deployed = `<b>Deploy</b> (top right): Runtime Profile Integration Cell, Virtual Host as proposed › <b>Deploy</b>.`;
  const prodStep = (srv, prod, desc) => ({ t: 'Publish a product in the Developer Hub', d: list(`Choose <b>Engage</b> on the left, or the grid icon at the top right › <b>Developer Hub</b>.`,
      `<b>Admin Center › Content</b> › tab Business Systems › your system of the type Integration Suite › tab <b>AI Artifacts</b>.`,
      `Tick ${m(srv)} › <b>Create Product</b>: Name ${m(prod)}, Description "${desc}" › <b>Publish</b>.`,
      `Publishing runs in the background: <b>Admin Center › Scheduled Requests</b> › Refresh until the status is <b>Success</b>.`), go: DHC,
    ok: x => x.did('dh-product', e => e.name === prod && e.act === 'published') });
  const subStep = (prod, sub, desc) => ({ t: 'Subscribe for an agent', d: list(`Developer Hub (the title at the top left opens the catalog) › the product ${m(prod)}.`,
      `<b>Subscribe</b> › <b>Create New Subscription for Agent</b>: Name ${m(sub)}, Description "${desc}" › <b>Create</b>.`,
      `Choose the refresh icon until the status is <b>Active</b>: only then the credentials exist. You find the subscription again under <b>My Workspace › Subscriptions › Agents</b>.`), go: DH0,
    ok: x => x.did('dh-sub', e => e.name === sub && e.act === 'active') });
  const both = (a, b) => ({ t: 'Publish a product and subscribe for an agent', d: `<b>Product</b>${a.d}<b>Subscription</b>${b.d}`, go: DHC, ok: x => a.ok(x) && b.ok(x) });
  const tokStep = sub => ({ t: 'Get an access token', d: `Open ${m(sub)} under <b>My Workspace › Subscriptions › Agents</b>. The section <b>Credentials</b> has the three values (each with a copy icon): <b>Token URL</b>, <b>Key</b> (the OAuth client ID) and <b>Secret</b> (the client secret). In a terminal of the dev space ${m('MyDevSpace')}:${pre("curl -s -X POST '<Token URL>' \\\n  --data-urlencode 'grant_type=client_credentials' \\\n  --data-urlencode 'client_id=<Key>' \\\n  --data-urlencode 'client_secret=<Secret>' | jq -r .access_token")}Keep the single quotes: key and secret contain characters such as ${code('|')}, ${code('!')} and ${code('$')}. Copy the token. It is valid for one hour; after a 401 later on, run the command again.`, go: DH0 + '/workspace',
    ok: x => x.did('dh-token', e => e.sub === sub) });
  const conn = (id, path) => [`In a terminal of ${m('MyDevSpace')} run ${code('npx @modelcontextprotocol/inspector')} and open port 6274 (Open in a New Tab, or the link in the terminal).`,
      `<b>Add Servers › + Add manually</b>: Server ID ${m(id)}, Transport ${m('streamable-http')}, URL = the MCP URL of your server (it ends in ${code(path)}) › <b>Add</b>.`,
      `On the card <b>Settings › Custom Headers › + Add Header</b>: key ${code('Authorization')}, value ${code('Bearer <token>')}. Under OAuth Settings, Enterprise-managed authorization stays unchecked. Close the settings.`,
      `Turn the switch of the card on: <b>Connected</b>. (Without the header you get 401.)`];
  const inspStep = (id, path, tool, what, ok) => ({ t: 'Connect the MCP Inspector and call a tool', d: list(...conn(id, path), `Tab <b>Tools</b> › ${code(tool)} › <b>Execute Tool</b>: ${what}`), go: BASD,
    ok: ok || (x => x.did('mi-web', e => e.act === 'connect' && e.ok && e.id === id) && x.did('mcp-tool', e => e.tool === tool && e.ok)) });

  PR.USE_AREA.ismcp = [['Subaccount', `${m(L.build)} (Integration Suite with Cloud Integration and the Integration Cell runtime)`], ['Developer Hub', 'Integration Suite › Engage (left navigation), or the grid icon › Developer Hub'], ['Dev space', `${m('MyDevSpace')} in SAP Business Application Studio, for the MCP Inspector and curl`], ['Backends', 'practice stand-ins: Business Data Graph, ServiceNow and Shopify on *.practice.example hosts']];

  PR.tut('integration-suite-mcp-server', {
    about: 'Turn the composed Plant Supply Risk API of the Business Data Graph into an MCP server on the MCP gateway of Integration Suite, publish it as a Developer Hub product, subscribe for an agent, and call its tools from the MCP Inspector.',
    use: [['OpenAPI file', '<a href="practice/is-mcp/plant-supply-risk-openapi.json" download>plant-supply-risk-openapi.json</a>'], ['Endpoint URL', m('https://supply-risk.bdg.practice.example/sap/graph/odata/v4')], ['Package', m('plant-supply-risk-package')], ['MCP server', `${m('plantSupplyRisk')}, MCP Path ${m('/plantsupplyrisk')}`], ['Product', m('PlantSupplyRisk')], ['Subscription', m('Plant Supply Risk Agent')], ['Inspector server ID', m('plantsupplyrisk-mcp-01')]],
    steps: [
      icStep,
      { t: 'Create the package and the MCP server', d: `${pkgWay('plant-supply-risk-package', 'MCP Server')}${list(`Select Source Type: <b>HTTP Endpoint with OpenAPI Specification</b> › Next.`,
        `Provide MCP Details: Method <b>Upload</b>, File Name = the OpenAPI file (link under "Names"), Source <b>URL</b>, URL ${m('https://supply-risk.bdg.practice.example/sap/graph/odata/v4')}, Name ${m('plantSupplyRisk')} (the ID follows), MCP Path ${m('/plantsupplyrisk')} › Next.`,
        `Create Tools: tick only the four tools an agent needs for this job: ${code('get_bestrun_assessment')}, ${code('get_bestrun_assessment_id')}, ${code('get_bestrun_assessment_id_addressRisks')}, ${code('get_bestrun_assessment_id_addressRisks_addressId')} › <b>Add</b>.`)}`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'add' && e.name === 'plantSupplyRisk' && e.path === '/plantsupplyrisk' && e.source === 'openapi') },
      { t: 'Check the policies and deploy', d: `Tab <b>Policies</b>: every MCP server starts with <b>Authentication</b> (who is calling?) and <b>Authorization 1</b> (may this caller use the server?). Choose Authorization 1 › <b>Policy Settings</b>: with <b>OAuth Scope or Developer Key</b> a call passes with the scope ${code('API.invoke')} or with the developer key that the credentials of the Developer Hub carry. ${deployed} Copy the <b>MCP URL</b> under the title.`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'deploy' && e.name === 'plantSupplyRisk') },
      prodStep('plantSupplyRisk', 'PlantSupplyRisk', 'Get real-time visibility into plant supply risks'),
      subStep('PlantSupplyRisk', 'Plant Supply Risk Agent', 'Chooses the most reliable supplier for a material and a plant'),
      tokStep('Plant Supply Risk Agent'),
      inspStep('plantsupplyrisk-mcp-01', '/plantsupplyrisk', 'get_bestrun_assessment', `the plants and their risk assessments. Then try ${code('get_bestrun_assessment_id_addressRisks')} with id ${m('2010')} (London).`),
    ] });

  // the operations of tutorial 2: ServiceNow's table API for incidents
  const SN_PATHS = `paths:
  /incident:
    get:
      summary: Find incidents
      parameters:
        - name: sysparm_query
          in: query
          description: Filter of ServiceNow, for example number=INC0010001
          schema: { type: string }
        - name: sysparm_limit
          in: query
          description: Largest number of incidents to return
          schema: { type: integer }
      responses:
        '200': { description: The incidents that match }
    post:
      summary: Create an incident
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [short_description, description]
              properties:
                short_description: { type: string, description: The problem in one line }
                description: { type: string, description: What happened and since when }
      responses:
        '201': { description: The new incident with its number }
  '/incident/{sys_id}':
    get:
      summary: Read one incident
      parameters:
        - name: sys_id
          in: path
          required: true
          description: Internal ID of the incident, 32 characters
          schema: { type: string }
      responses:
        '200': { description: The incident }`;
  PR.ISMCP = { SN_PATHS };
  PR.tut('btp-integration-suite-mcp-gateway', {
    about: 'Build an API artifact on a ServiceNow destination, govern it with policies, and build an MCP server on top of the API, so an AI agent can find and open incidents. The API trusts the MCP server through the scope ESBMessaging.send.',
    use: [['Destination', `${m('ServiceNow')} in ${m(L.build)}: URL ${m('https://dev271828.service-now.practice.example')}, BasicAuthentication user ${m('admin')}, password ${m('Practice#2026')}, label ${m('IntegrationCell.Include')} = ${m('true')}`], ['Package', m('ServiceNow MCP')], ['API', `${m('ServiceNow API')}, relative URL ${m('/api/now/table')}, base path ${m('/ticketCreation')}`], ['MCP server', `${m('ServiceNowMCP')}, path ${m('/ticketCreationMCP')}`], ['Product', m('ServiceNowIncidents')], ['Subscription', m('Incident Agent')], ['Inspector server ID', m('servicenow-mcp-01')]],
    steps: [
      icStep,
      { t: 'Create the ServiceNow destination', d: `Cockpit › ${m(L.build)} › Connectivity › Destinations › Create › From Scratch. Name ${m('ServiceNow')}, Type HTTP, Proxy Type Internet, URL ${m('https://dev271828.service-now.practice.example')}, Authentication BasicAuthentication with user ${m('admin')} and password ${m('Practice#2026')}. Labels › <b>Add Label</b>: ${m('IntegrationCell.Include')} = ${m('true')} (SAP's tutorial adds the same pair as an additional property too). Integration Suite offers only destinations with this label to API artifacts. <b>Create</b>.`, go: DEST,
        ok: () => { const d = dest('ServiceNow'); return !!d && IS.mcp.inCell(d) && d.auth === 'BasicAuthentication' && /service-now/.test(d.url || ''); } },
      { t: 'Create the API artifact', d: `${pkgWay('ServiceNow MCP', 'API')}${list(`Runtime Profile <b>Integration Cell</b> › Next.`, `Select a Method: <b>API Provider</b> › Next › Destinations: ${m('ServiceNow')} › Next.`, `Provide API Details: Name ${m('ServiceNow API')}, Relative URL ${m('/api/now/table')}, API Base Path ${m('/ticketCreation')} › Next.`, `The generator stays empty, because you write the operations yourself in the next step: <b>Add and Open in API Designer</b>.`)}`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'add' && e.name === 'ServiceNow API' && e.dest === 'ServiceNow' && e.basePath === '/ticketCreation') },
      { t: 'Describe the incident operations', d: `The API Designer opens with an empty API. In the <b>Code</b> view replace only the line ${code('paths: {}')} with these operations. ${code('servers')}, ${code('components')} and ${code('security')} stay as they are:${pre(SN_PATHS)}The preview on the left now lists three operations. <b>Save</b>, then <b>Switch to API Details</b>.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ServiceNow API' && (e.ops || []).includes('post_incident') && (e.ops || []).includes('get_incident')) },
      { t: 'Let the MCP server call the API, then deploy', d: `Tab <b>Policies</b> (choose <b>Edit</b> if the page is not in edit mode):${list(`<b>Authorization 1</b> › Policy Settings: add the scope ${m('ESBMessaging.send')} (type it, press Enter) and tick <b>Trust Upstream MCP Authorization</b>.`, `<b>Authentication</b> › Policy Settings › Type: add <b>Basic</b>.`, `<b>Save</b>, then ${deployed}`)}`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ServiceNow API' && (e.scopes || []).includes('ESBMessaging.send') && e.trust) && x.did('is-api', e => e.act === 'deploy' && e.name === 'ServiceNow API') },
      { t: 'Build the MCP server on the API', d: `Back in the package ${m('ServiceNow MCP')}: Edit › Artifacts › Add › <b>MCP Server</b>.${list(`Source Type <b>API</b> › Next.`, `API: open the value help (icon in the field), choose ${m('ServiceNow API')} › Add. Name ${m('ServiceNowMCP')}, MCP Path ${m('/ticketCreationMCP')} › Next.`, `Tick all three tools: ${code('get_incident')}, ${code('post_incident')}, ${code('get_incident_sys_id')} › <b>Add</b>.`, deployed)}`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'add' && e.name === 'ServiceNowMCP' && e.source === 'api') && x.did('is-mcp', e => e.act === 'deploy' && e.name === 'ServiceNowMCP') },
      both(prodStep('ServiceNowMCP', 'ServiceNowIncidents', 'Find and create ServiceNow incidents from AI agents'), subStep('ServiceNowIncidents', 'Incident Agent', 'Opens incidents for employees')),
      tokStep('Incident Agent'),
      inspStep('servicenow-mcp-01', '/ticketCreationMCP', 'post_incident', `short_description ${m('Laptop does not start')}, any description. The result has the new incident number (INC00…). Then read it back: ${code('get_incident')} with sysparm_query ${code('number=<your number>')}.`),
    ] });

  const NL = 'Shopify Admin API for orders: query orders, get an order by its ID and create a new order (sales order) with line items.';
  PR.ISMCP.NL = NL;
  PR.tut('teched-developer-garage-mcp-gateway', {
    about: 'SAP TechEd developer garage: generate an API for Shopify orders from a natural-language description, add the access token with a Content Modifier, expose the orders as MCP tools, and protect the backend with Surge Protection.',
    use: [['Destination', `${m('Shopify')} in ${m(L.build)} (prepared, like the instructors do; already has IntegrationCell.Include = true)`], ['Package', m('Webshop User01')], ['API', `${m('ShopifyAPI User01')}, relative URL ${m('/admin/api/2026-07')}, base path ${m('/webshopUser01')}`], ['Access token', `header ${m('X-Shopify-Access-Token')} = ${m('shpat_practice_7f3c9a1e52')}`], ['MCP server', `${m('ShopifyAPI_User01_mcpServer')}, path ${m('/webshopUser01/mcp')}`], ['Product', m('WebshopUser01')], ['Subscription', m('Webshop Agent User01')], ['Inspector server ID', m('webshop-mcp-01')]],
    steps: [
      icStep,
      { t: 'Generate the API from a description', d: `${pkgWay('Webshop User01', 'API')}${list(`Runtime Profile <b>Integration Cell</b> › Next.`, `<b>API Provider</b> › Next › Destinations: ${m('Shopify')} › Next.`, `Name ${m('ShopifyAPI User01')}, Relative URL ${m('/admin/api/2026-07')}, API Base Path ${m('/webshopUser01')} › Next.`, `Describe your API in plain words:${pre(NL)}<b>Generate</b> › check the operations › <b>Add and Open in API Designer</b>.`)}Look at the three operations, then <b>Save</b> and <b>Switch to API Details</b>.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'add' && e.name === 'ShopifyAPI User01' && e.nl) },
      { t: 'Policies: trust the MCP server and add the access token', d: `Tab <b>Policies</b> (Edit if needed):${list(`<b>Authorization 1</b> › Policy Settings: scope ${m('ESBMessaging.send')} (Enter) and <b>Trust Upstream MCP Authorization</b>.`, `Choose the line after Authorization 1 and its <b>+</b>, or the toolbar icon <b>Transformation</b> › <b>Content Modifier</b>. In its settings tab <b>Message Header</b> › Add: Action Create, Name ${m('X-Shopify-Access-Token')}, Source Type Constant, Source Value ${m('shpat_practice_7f3c9a1e52')}.`, `<b>Save</b>, then ${deployed}`)}`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ShopifyAPI User01' && (e.scopes || []).includes('ESBMessaging.send') && e.trust && (e.hdrs || []).some(hh => /^x-shopify-access-token$/i.test(hh))) && x.did('is-api', e => e.act === 'deploy' && e.name === 'ShopifyAPI User01') },
      { t: 'MCP server with Surge Protection', d: list(`Back in the package ${m('Webshop User01')}: Edit › Artifacts › Add › <b>MCP Server</b> › Source Type <b>API</b> › Next.`, `API: value help › ${m('ShopifyAPI User01')} › Add. Name ${m('ShopifyAPI_User01_mcpServer')} (only letters, digits and underscores), MCP Path ${m('/webshopUser01/mcp')} › Next › tick all three order tools › <b>Add</b>.`, `Tab Policies › Edit › toolbar icon <b>Traffic Management</b> › <b>Surge Protection</b>. Tab <b>Configure for Surge</b>: On Error Abort, Calls ${m('5')}, Duration ${m('10')}, Duration Unit seconds.`, `<b>Save</b>, then ${deployed}`), go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'save' && e.name === 'ShopifyAPI_User01_mcpServer' && e.surge && +e.surge.calls === 5 && +e.surge.dur === 10) && x.did('is-mcp', e => e.act === 'deploy' && e.name === 'ShopifyAPI_User01_mcpServer') },
      both(prodStep('ShopifyAPI_User01_mcpServer', 'WebshopUser01', 'Shopify orders as tools for AI agents'), subStep('WebshopUser01', 'Webshop Agent User01', 'Answers questions about orders and creates new ones')),
      tokStep('Webshop Agent User01'),
      inspStep('webshop-mcp-01', '/webshopUser01/mcp', 'post_orders_json', `an order for ${m('garage@example.com')} with one line item: title ${m('MCP sticker pack')}, price ${m('4.50')}, quantity ${m('2')} (choose + to add the line item, or Edit as JSON). Then read it back: ${code('get_orders_order_id_json')} with the id of the result. If a call is refused with "Surge protection", wait ten seconds: connecting already used several calls.`, x => x.did('shop-order', () => true) && x.did('mcp-tool', e => e.tool === 'get_orders_order_id_json' && e.ok)),
      { t: 'Watch Surge Protection work', d: `Run ${code('get_orders_json')} six times within ten seconds (or use <b>Load test</b> next to Execute Tool with 6 requests). One of the last calls fails with HTTP 429 and "Surge protection: more than 5 requests in 10 seconds": the shop is protected from agents that loop. Every request to the MCP server counts, also the ones of the Inspector itself (see its tab Network).`, go: BASD,
        ok: x => x.did('is-surge', e => e.name === 'ShopifyAPI_User01_mcpServer') || x.did('mi-web', e => e.act === 'load' && e.id === 'webshop-mcp-01' && e.bad > 0) },
    ] });
})();
