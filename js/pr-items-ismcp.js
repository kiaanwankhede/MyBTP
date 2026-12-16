/* Practice phase 5, batch 2: SAP's Integration Suite MCP tutorials (area 'ismcp'):
   integration-suite-mcp-server, btp-integration-suite-mcp-gateway, teched-developer-garage-mcp-gateway.
   Everything runs in the subaccount Build-Dev (Integration Suite with the Integration Cell runtime, Developer Hub)
   and the dev space MyDevSpace (browser MCP Inspector). The backends (Business Data Graph, ServiceNow, Shopify)
   are practice stand-ins on *.practice.example hosts. Checks read events from is-mcp.js. */
'use strict';
(function () {
  const m = PR.m; const L = PR.L;
  const IS0 = '#/integration-suite/design/integrations'; const RT = '#/integration-suite/settings/runtimes';
  const DHC = '#/integration-suite/devhub/admin/content'; const DH0 = '#/integration-suite/devhub'; const BASD = '#/bas/manager';
  const DEST = '#/cockpit/sa/sa-build/destinations';
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const dest = n => { const sa = (S.subaccounts || []).find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).find(d => d.name === n); };
  const incl = d => !!d && (d.props || []).some(p => p.k === 'IntegrationCell.Include' && String(p.v) === 'true');
  const icStep = { t: 'Activate the Integration Cell', d: `Integration Suite of ${m(L.build)} › Settings › <b>Runtimes</b> › Integration Cell › <b>Enable</b>. Provisioning takes a few seconds here (up to 30 minutes on a real tenant): choose Refresh until it shows Active. API artifacts and MCP servers run only there. If it is already Active from an earlier exercise, just open the page.`, go: RT,
    ok: x => x.did('is-ic', e => e.status === 'Active') || (x.visited(/settings\/runtimes/) && IS.icActive()) };
  const tokStep = (sub, extra) => ({ t: 'Get an access token', d: `On the subscription page copy the <b>Token URL</b>, <b>Client ID</b> and <b>Client Secret</b>. In a terminal of ${m('MyDevSpace')} (or in the API Client, POST with a form body):${pre('curl -X POST "<Token URL>" \\\n  --data-urlencode grant_type=client_credentials \\\n  --data-urlencode client_id=<Client ID> \\\n  --data-urlencode client_secret=<Client Secret>')}Copy the ${code('access_token')}. It is valid for one hour.${extra || ''}`, go: DH0 + '/workspace',
    ok: x => x.did('dh-token', e => e.sub === sub) });
  const inspStep = (id, path, tool, what) => ({ t: 'Connect the MCP Inspector and call a tool', d: `In ${m('MyDevSpace')} run ${code('npx @modelcontextprotocol/inspector')} and open port 6274 (the link in the terminal, or Open in a New Tab). <b>Add Servers › + Add manually</b>: Server ID ${m(id)}, Transport ${m('streamable-http')}, URL = the MCP URL ending in ${code(path)}. Settings › add header ${code('Authorization: Bearer <access_token>')} › Close, then switch the server on (without the header you get 401). Tools tab › ${code(tool)} › Run: ${what}`, go: BASD,
    ok: x => x.did('mi-web', e => e.act === 'connect' && e.ok && e.id === id) && x.did('mcp-tool', e => e.tool === tool && e.ok) });

  PR.USE_AREA.ismcp = [['Subaccount', `${m(L.build)} (Integration Suite with Cloud Integration and the Integration Cell runtime)`], ['Developer Hub', 'Integration Suite › Developer Hub (left navigation)'], ['Dev space', `${m('MyDevSpace')} in SAP Business Application Studio, for the MCP Inspector and curl`], ['Backends', 'practice stand-ins: Business Data Graph, ServiceNow and Shopify on *.practice.example hosts']];

  PR.tut('integration-suite-mcp-server', {
    about: 'Turn the composed Plant Supply Risk API of the Business Data Graph into an MCP server on the MCP gateway of Integration Suite, publish it as a Developer Hub product, subscribe for an agent, and call its tools from the MCP Inspector.',
    use: [['OpenAPI file', '<a href="practice/is-mcp/plant-supply-risk-openapi.json" download>plant-supply-risk-openapi.json</a>'], ['Endpoint URL', m('https://supply-risk.bdg.practice.example/sap/graph/odata/v4')], ['Package', m('plant-supply-risk-package')], ['MCP server', `${m('plantSupplyRisk')}, MCP Path ${m('/plantsupplyrisk')}`], ['Product', m('PlantSupplyRisk')], ['Subscription', m('Plant Supply Risk Agent')], ['Inspector server ID', m('plantsupplyrisk-mcp-01')]],
    steps: [
      icStep,
      { t: 'Create the package and the MCP server', d: `Design › Integrations and APIs › Create package ${m('plant-supply-risk-package')} (Edit if needed). Artifacts › Add › <b>MCP Server</b> › Source Type <b>HTTP Endpoint with OpenAPI Specification</b> › Next. Upload the OpenAPI file, URL = the endpoint URL above, Name ${m('plantSupplyRisk')}, MCP Path ${m('/plantsupplyrisk')}. Select the 4 tools ${code('get_bestrun_assessment')}, ${code('get_bestrun_assessment_id')}, ${code('get_bestrun_assessment_id_addressRisks')}, ${code('get_bestrun_assessment_id_addressRisks_addressId')} › Add.`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'add' && e.name === 'plantSupplyRisk' && e.path === '/plantsupplyrisk' && e.source === 'openapi') },
      { t: 'Check the policies and deploy', d: `Policies tab: the default chain is <b>Authentication 1</b> (OAuth 2.0) and <b>Authorization 1</b> (scope ${code('API.invoke')}). Overview › <b>Deploy</b> › Yes. Copy the MCP URL.`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'deploy' && e.name === 'plantSupplyRisk') },
      { t: 'Publish a product in the Developer Hub', d: `Developer Hub › Admin Center › Content › system <b>Integration Suite</b> › tab AI Artifacts › select ${m('plantSupplyRisk')} › Create Product: Name ${m('PlantSupplyRisk')}, description "Get real-time visibility into plant supply risks". Publish, then Admin Center › Scheduled Requests until Success.`, go: DHC,
        ok: x => x.did('dh-product', e => e.name === 'PlantSupplyRisk') },
      { t: 'Subscribe for an agent', d: `Developer Hub › Home › ${m('PlantSupplyRisk')} › Subscribe › <b>Create New Subscription for Agent</b>: Name ${m('Plant Supply Risk Agent')} › Create. Refresh until Active.`, go: DH0,
        ok: x => x.did('dh-sub', e => e.name === 'Plant Supply Risk Agent' && e.act === 'active') },
      tokStep('Plant Supply Risk Agent'),
      inspStep('plantsupplyrisk-mcp-01', '/plantsupplyrisk', 'get_bestrun_assessment', `the plants and their risk assessments. Then try ${code('get_bestrun_assessment_id_addressRisks')} with id ${m('2010')} (London).`),
    ] });

  PR.tut('btp-integration-suite-mcp-gateway', {
    about: 'Build an API artifact on a ServiceNow destination, govern it with policies, and build an MCP server on top of the API, so an AI agent can open incidents. The API trusts the MCP server through the scope ESBMessaging.send.',
    use: [['Destination', `${m('ServiceNow')} in ${m(L.build)}: URL ${m('https://dev271828.service-now.practice.example')}, BasicAuthentication user ${m('admin')}, password ${m('Practice#2026')}, property ${m('IntegrationCell.Include')} = ${m('true')}`], ['Package', m('ServiceNow MCP')], ['API', `${m('ServiceNow API')}, relative URL ${m('/api/now/table')}, base path ${m('/ticketCreation')}`], ['MCP server', `${m('ServiceNowMCP')}, path ${m('/ticketCreationMCP')}`], ['Product', m('ServiceNowIncidents')], ['Subscription', m('Incident Agent')], ['Inspector server ID', m('servicenow-mcp-01')]],
    steps: [
      icStep,
      { t: 'Create the ServiceNow destination', d: `Cockpit › ${m(L.build)} › Connectivity › Destinations › Create › From Scratch. Name ${m('ServiceNow')}, Type HTTP, URL ${code('https://dev271828.service-now.practice.example')}, Proxy Internet, Authentication BasicAuthentication with user ${m('admin')} and password ${m('Practice#2026')}. Additional Properties › New Property ${code('IntegrationCell.Include')} = ${code('true')} (only destinations with it are offered to API artifacts). Save.`, go: DEST,
        ok: () => { const d = dest('ServiceNow'); return incl(d) && d.auth === 'BasicAuthentication' && /service-now/.test(d.url || ''); } },
      { t: 'Create the API artifact', d: `Integration Suite › create package ${m('ServiceNow MCP')} › Add › <b>API</b>: Runtime Profile Integration Cell › Next › API Provider, destination ${m('ServiceNow')} › Next › Name ${m('ServiceNow API')}, Relative URL ${code('/api/now/table')}, API Base Path ${code('/ticketCreation')} › Add and Open in API Designer.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'add' && e.name === 'ServiceNow API' && e.dest === 'ServiceNow' && e.basePath === '/ticketCreation') },
      { t: 'Describe the incident operation', d: `In the Code tab replace ${code('paths: {}')} with a POST operation on ${code('/incident')} (keep servers and security):${pre(`paths:\n  /incident:\n    post:\n      summary: Create an incident in ServiceNow\n      requestBody:\n        required: true\n        content:\n          application/json:\n            schema:\n              type: object\n              required:\n                - short_description\n                - description\n              properties:\n                short_description:\n                  type: string\n                description:\n                  type: string\n      responses:\n        '201':\n          description: Created`)}Save.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ServiceNow API' && (e.ops || []).includes('post_incident')) },
      { t: 'Let the MCP server call the API, then deploy', d: `Policies › Edit › <b>Authorization 1</b>: add the scope ${code('ESBMessaging.send')} (type it, Enter) and check <b>Trust Upstream MCP Authorization</b>. Save. Overview › Deploy › Yes.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ServiceNow API' && (e.scopes || []).includes('ESBMessaging.send') && e.trust) && x.did('is-api', e => e.act === 'deploy' && e.name === 'ServiceNow API') },
      { t: 'Build the MCP server on the API', d: `Back in the package: Add › MCP Server › Source Type <b>API</b> › API ${m('ServiceNow API')}, Name ${m('ServiceNowMCP')}, MCP Path ${code('/ticketCreationMCP')} › select ${code('post_incident')} › Add. Deploy it.`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'add' && e.name === 'ServiceNowMCP' && e.source === 'api') && x.did('is-mcp', e => e.act === 'deploy' && e.name === 'ServiceNowMCP') },
      { t: 'Product and subscription', d: `Developer Hub › Admin Center › Content › Integration Suite › AI Artifacts › ${m('ServiceNowMCP')} › Create Product ${m('ServiceNowIncidents')} › Publish (until Success). Home › ${m('ServiceNowIncidents')} › Subscribe › Create New Subscription for Agent ${m('Incident Agent')}.`, go: DHC,
        ok: x => x.did('dh-product', e => e.name === 'ServiceNowIncidents') && x.did('dh-sub', e => e.name === 'Incident Agent' && e.act === 'active') },
      tokStep('Incident Agent'),
      inspStep('servicenow-mcp-01', '/ticketCreationMCP', 'post_incident', `short_description ${m('Laptop does not start')}, any description. The result has the new incident number (INC00…).`),
    ] });

  PR.tut('teched-developer-garage-mcp-gateway', {
    about: 'SAP TechEd developer garage: generate an API for Shopify orders from a natural-language description, add the access token with a Content Modifier, expose the orders as MCP tools, and protect the backend with Surge Protection.',
    use: [['Destination', `${m('Shopify')} in ${m(L.build)} (prepared, like the instructors do; already has IntegrationCell.Include = true)`], ['Package', m('Webshop User01')], ['API', `${m('ShopifyAPI User01')}, relative URL ${m('/admin/api/2026-07')}, base path ${m('/webshopUser01')}`], ['Access token', `header ${m('X-Shopify-Access-Token')} = ${m('shpat_practice_7f3c9a1e52')}`], ['MCP server', `${m('ShopifyMCP User01')}, path ${m('/webshopUser01/mcp')}`], ['Product', m('WebshopUser01')], ['Subscription', m('Webshop Agent User01')], ['Inspector server ID', m('webshop-mcp-01')]],
    steps: [
      icStep,
      { t: 'Generate the API from a description', d: `Create package ${m('Webshop User01')} › Add › <b>API</b> › Integration Cell › API Provider, destination ${m('Shopify')} › Name ${m('ShopifyAPI User01')}, Relative URL ${code('/admin/api/2026-07')}, API Base Path ${code('/webshopUser01')}. In "Describe the API" write for example "Shopify Admin API for orders: query orders, get an order by its ID and create a new order with line items." › Add and Open in API Designer. Check the generated operations, Save.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'add' && e.name === 'ShopifyAPI User01' && e.nl) },
      { t: 'Policies: trust the MCP server and add the access token', d: `Policies › Edit › Authorization 1: scope ${code('ESBMessaging.send')} and Trust Upstream MCP Authorization. Then from the palette <b>Content Modifier</b> › Message Header › Add: Create, Name ${code('X-Shopify-Access-Token')}, Constant, value ${code('shpat_practice_7f3c9a1e52')}. Save, then Deploy.`, go: IS0,
        ok: x => x.did('is-api', e => e.act === 'save' && e.name === 'ShopifyAPI User01' && (e.scopes || []).includes('ESBMessaging.send') && e.trust && (e.hdrs || []).some(hh => /^x-shopify-access-token$/i.test(hh))) && x.did('is-api', e => e.act === 'deploy' && e.name === 'ShopifyAPI User01') },
      { t: 'MCP server with Surge Protection', d: `Add › MCP Server › Source Type API › ${m('ShopifyAPI User01')}, Name ${m('ShopifyMCP User01')}, MCP Path ${code('/webshopUser01/mcp')}, select all 3 order tools › Add. Policies › Edit › palette <b>Surge Protection</b>: Number of Calls ${m('5')}, Time Window ${m('10')} seconds, Abort. Save, Deploy.`, go: IS0,
        ok: x => x.did('is-mcp', e => e.act === 'save' && e.name === 'ShopifyMCP User01' && e.surge && +e.surge.calls === 5 && +e.surge.secs === 10) && x.did('is-mcp', e => e.act === 'deploy' && e.name === 'ShopifyMCP User01') },
      { t: 'Product and subscription', d: `Developer Hub › Content › Integration Suite › AI Artifacts › ${m('ShopifyMCP User01')} › Create Product ${m('WebshopUser01')} › Publish. Subscribe with a new agent subscription ${m('Webshop Agent User01')}.`, go: DHC,
        ok: x => x.did('dh-product', e => e.name === 'WebshopUser01') && x.did('dh-sub', e => e.name === 'Webshop Agent User01' && e.act === 'active') },
      tokStep('Webshop Agent User01'),
      Object.assign(inspStep('webshop-mcp-01', '/webshopUser01/mcp', 'post_orders_json', `order = ${code('{"email":"garage@example.com","line_items":[{"title":"MCP sticker pack","quantity":2,"price":"4.50"}]}')}. Then read it back with ${code('get_orders_order_id_json')} and the id from the result.`), {
        ok: x => x.did('shop-order', () => true) && x.did('mcp-tool', e => e.tool === 'get_orders_order_id_json' && e.ok) }),
      { t: 'Watch Surge Protection work', d: `Run ${code('get_orders_json')} 6 times within 10 seconds. The 6th call fails with "Surge protection: too many calls" (HTTP 429): the backend is protected from agents that loop.`, go: BASD,
        ok: x => x.did('is-surge', e => e.name === 'ShopifyMCP User01') },
    ] });
})();
