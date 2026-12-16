/* Practice phase 5, batch 1: SAP's CAP-level MCP and agent tutorials (area 'capagents', DJ Adams):
   cap-add-mcp-capabilities, cap-examine-mcp-startup, cap-create-agent, cap-connect-agent-to-llm.
   SAP uses VS Code or a GitHub Codespace; in MyBTP everything runs in the Business Application Studio dev space
   MyDevSpace (terminal, editor, preview). Checks read events from cap-mcp.js (cap-srv, mcp, oc-cap, mcpi, agent-chat,
   agent-card, npm-info, jq, env-export) and the dev space files. */
'use strict';
(function () {
  const m = PR.m; const L = PR.L;
  const BASD = '#/bas/manager';
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const P = '/home/user/projects'; const P1 = P + '/cap-add-mcp-capabilities'; const P2 = P + '/cap-create-agent';
  const dsFile = f => { const sp = (S.build && S.build.devSpaces || []).find(s => s.name === 'MyDevSpace') || (S.build && S.build.devSpaces || [])[0]; return sp ? sp.fs[f] : undefined; };
  const srv = (root, f) => x => x.did('cap-srv', e => e.root === root && f(e));
  PR.USE_AREA.capagents = [['Dev space', `${m('MyDevSpace')} in SAP Business Application Studio (SAP's tutorials use VS Code or a GitHub Codespace; the commands are the same)`], ['Projects folder', m(P)], ['Second terminal', 'Terminal › New Terminal (or + in the terminal panel) while cds watch runs in the first one']];

  PR.tut('cap-add-mcp-capabilities', {
    about: 'Serve a CAP service over the Model Context Protocol: one @mcp annotation plus the @cap-js/mcp plugin. The server autowires itself into OpenCode, and the coding agent answers questions with the describe and query tools.',
    use: [['Project', m(P1)], ['Service', `${m('CatalogService')} with entity ${m('Books')} (tiny-sample facet)`], ['MCP endpoint', m('http://localhost:4004/mcp/catalog')], ['Coding agent', `${m('opencode')} (already installed in MyDevSpace)`]],
    steps: [
      { t: 'Create the project and start it', d: `In a terminal of MyDevSpace:${pre(`cd ${P}\ncds init --add tiny-sample,nodejs cap-add-mcp-capabilities\ncode cap-add-mcp-capabilities/\nnpm install\ncds watch`)}MyBTP needs ${code('npm install')} before the first ${code('cds watch')}. Open ${code('http://localhost:4004')} (Open in a New Tab) and select <b>Books</b>.`, go: BASD,
        ok: x => !!dsFile(P1 + '/db/data/CatalogService.Books.csv') && x.did('cap-srv', e => e.root === P1) },
      { t: 'Annotate the service with @mcp', d: `Open ${code('srv/cat-service.cds')} and add ${code('@mcp')} above ${code('@odata')}. Save: cds watch restarts, and nothing changes yet, because the MCP adapter plugin is missing.`, go: BASD, ok: () => /@mcp\b/.test(dsFile(P1 + '/srv/cat-service.cds') || '') },
      { t: 'Add the MCP adapter plugin', d: `Stop the server (Ctrl+C), then:${pre('npm add @cap-js/mcp\nDEBUG=mcp cds watch')}Find in the log: ${code("[mcp] - Adapter initialized")}, the paths ${code("'/odata/v4/catalog', '/mcp/catalog'")} and ${code('Written OpenCode config')}. Look at ${code('~/.config/opencode/opencode.json')} (autowiring; it is removed when the server stops).`, go: BASD,
        ok: srv(P1, e => e.mcp.includes('CatalogService') && /mcp/.test(e.debug)) },
      { t: 'Peek at the MCP endpoint', d: `Open ${code('http://localhost:4004/mcp/catalog')} (in the preview's address bar, or ${code('curl http://localhost:4004/mcp/catalog')} in a second terminal). The JSON-RPC error "Method not allowed." is expected: MCP uses POST.`, go: BASD, ok: x => x.did('mcp', e => e.svc === 'CatalogService' && e.act === 'GET') },
      { t: 'Start OpenCode and check /status', d: `Keep the server running. Open a <b>second terminal</b> in ${code(P1)} and run ${code('opencode')}. The status line shows ${code('1 MCP /status')}; type ${code('/status')} to see ${code('cds:CatalogService Connected')}. With DEBUG=mcp the server logs the tools describe and query.`, go: BASD, ok: x => x.did('oc-cap', e => e.act === 'status' && e.n >= 1) },
      { t: 'Ask a question', d: `In OpenCode type:${pre('what books are authored by Edgar Allan Poe?')}Watch both terminals: OpenCode calls ${code('cds_CatalogService_describe')}, then ${code('cds_CatalogService_query')} with CQL; the server logs ${code('[mcp] - describe')} and ${code('[mcp] - query')}. The answer: The Raven, Eleonora.`, go: BASD, ok: x => x.did('oc-cap', e => e.act === 'ask' && e.tools === 2 && /poe/i.test(e.text || '') && e.n > 0) },
      { t: 'Wrap-up question', d: `SAP's closing question: what is ${code('Basic YWxpY2U6')} in the OpenCode config? Decode the Base64 (for example ${code('echo YWxpY2U6 | base64 -d')} on your own computer): it is the mock user ${code('alice')} with an empty password, the default mocked authentication of a CAP server in development. Exit OpenCode with ${code('/exit')}.`, go: BASD, ok: x => x.did('oc-cap', e => e.act === 'ask') },
    ],
  });

  PR.tut('cap-examine-mcp-startup', {
    about: 'Look under the hood of the MCP adapter with the MCP Inspector (terminal UI): the JSON-RPC requests on the network, the protocol messages (initialize, notifications/initialized, tools/list), the two tools and a CQL query sent by hand.',
    use: [['Project', `${m(P1)} (from the previous tutorial)`], ['Catalog file', `${m('mcp-servers.json')} in the project folder`], ['Inspector', `${m('npx @modelcontextprotocol/inspector --tui --catalog mcp-servers.json')} in a second terminal`], ['MyBTP keys', 'The TUI is line based here: type the key (c, n, p, t, a number or a tool name), then Enter']],
    steps: [
      { t: 'Start the CAP server with MCP debug output', d: `In ${code(P1)}: ${code('DEBUG=mcp cds watch')}. The MCP endpoint is ${code('http://localhost:4004/mcp/catalog')}.`, go: BASD, ok: srv(P1, e => e.mcp.includes('CatalogService') && /mcp/.test(e.debug)) },
      { t: 'Create the catalog file', d: `Create ${code('mcp-servers.json')} in the project folder:${pre(JSON.stringify({ mcpServers: { 'cds-CatalogService': { type: 'streamable-http', url: 'http://localhost:4004/mcp/catalog' } } }, null, 2))}`, go: BASD,
        ok: () => { try { const o = JSON.parse(dsFile(P1 + '/mcp-servers.json') || '{}'); return Object.values(o.mcpServers || {}).some(v => /localhost:4004\/mcp\/catalog/.test(v.url || '')); } catch (e) { return false; } } },
      { t: 'Start the inspector', d: `In a second terminal in ${code(P1)}:${pre('npx @modelcontextprotocol/inspector --tui --catalog mcp-servers.json')}The server "cds-CatalogService" is listed and pre-selected (▶), not connected yet.`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'start' && (e.servers || []).length) },
      { t: 'Connect (c)', d: `Type ${code('c')} (Enter). The Info tab shows Name: CatalogService, Version: 1.0.0 and the default instructions of the adapter ("Always use the describe tool …").`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'connect') },
      { t: 'Network tab (n)', d: `Type ${code('n')}. Four requests: POST 200 (initialize), POST 202 (notifications/initialized), GET 405, POST 200 (tools/list). Type ${code('2')}, ${code('3')}… to see each one's headers and bodies; the instructions come back in the response to "initialize".`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'network') },
      { t: 'Protocol tab (p)', d: `Type ${code('p')}, then ${code('tools/list')} (or its number). The response describes the two tools ${code('describe')} and ${code('query')}; ${code('call')} is missing because CatalogService has no actions or functions.`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'protocol' && e.item === 'tools/list') },
      { t: 'Tools tab (t)', d: `Type ${code('t')}, then ${code('describe')} and ${code('query')} to read each tool's description and input schema: the protocol data, now one level higher.`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'tools' && e.tool === 'describe') && x.did('mcpi', e => e.act === 'tools' && e.tool === 'query') },
      { t: 'Test the query tool', d: `With ${code('query')} selected, press Enter on an empty line to open the form, then send:${pre('select from Books { toupper(title), author }')}The result is JSON: ${code('content.text')} holds the rows in TOON format, ${code('structuredContent')} the same rows as JSON. The server logs ${code('[mcp] - query')}.`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'call' && e.tool === 'query' && e.ok && /toupper/i.test(e.cql || '')) },
      { t: 'Finish', d: `Explore more if you like, then quit the inspector (${code('q')}) and stop the CAP server (Ctrl+C).`, go: BASD, ok: x => x.did('mcpi', e => e.act === 'quit') },
    ],
  });

  PR.tut('cap-create-agent', {
    about: 'Turn a CAP service into an agent with one @agent annotation and the @cap-js/agents plugin: an A2A endpoint, an Agent Card, and a Preview chat on the welcome page, first with a mock LLM.',
    use: [['Project', m(P2)], ['Plugin', m('@cap-js/agents@0.9.8')], ['A2A endpoint', m('http://localhost:4004/a2a/catalog')], ['LLM for this tutorial', `${m('mock')} (cds_requires_llm_kind=mock)`]],
    steps: [
      { t: 'Create the project', d: `In a terminal of MyDevSpace:${pre(`cd ${P}\ncds init --add tiny-sample,nodejs cap-create-agent\ncode cap-create-agent/`)}`, go: BASD, ok: () => !!dsFile(P2 + '/srv/cat-service.cds') },
      { t: 'Add the agents plugin', d: `${pre('npm add @cap-js/agents@0.9.8\nnpm info @cap-js/agents dependencies')}Note the dependencies: LangChain, LangGraph, deepagents, the A2A SDK, @cap-js/mcp and the SAP Cloud SDK for AI.`, go: BASD, ok: x => x.did('npm-info', e => e.pkg === '@cap-js/agents' && e.field === 'dependencies') && /@cap-js\/agents/.test(dsFile(P2 + '/package.json') || '') },
      { t: 'Annotate the service with @agent', d: `In ${code('srv/cat-service.cds')} add ${code('@agent')} above ${code('@odata')} and save.`, go: BASD, ok: () => /@agent\b/.test(dsFile(P2 + '/srv/cat-service.cds') || '') },
      { t: 'Restart with agents debug output', d: `${code('DEBUG=agents cds watch')}. Look at the log: the model now also loads the plugin files, CatalogService is served at ${code('/a2a/catalog')}, and the "Failed loading … settings" lines show the automatic LLM configuration (kind auto) finding no local coding agent settings.`, go: BASD, ok: srv(P2, e => e.agent.includes('CatalogService') && /agents/.test(e.debug)) },
      { t: 'Welcome page and Agent Card', d: `Open ${code('http://localhost:4004')}: under <b>Agents</b> the CatalogService has a Preview and an <b>Agent Card</b>. Open the card: its skill ${code('query')} ("Data Query") has the example "Show me all Books".`, go: BASD, ok: x => x.did('agent-card', e => e.svc === 'CatalogService') },
      { t: 'Preview with the mock LLM', d: `Stop the server and restart it with:${pre('cds_requires_llm_kind=mock cds watch')}The log shows ${code("cds.connect.to 'llm'")} with impl ${code('@cap-js/agents/lib/models/mock')}. Open the welcome page, choose the agent's <b>CatalogService</b> Preview link and send a message: the mock LLM gives the same answer to everything.`, go: BASD,
        ok: x => x.did('agent-chat', e => e.svc === 'CatalogService' && e.kind === 'mock' && e.ok) },
    ],
  });

  PR.tut('cap-connect-agent-to-llm', {
    about: 'Run the agent locally but use a real LLM through SAP AI Core (hybrid): set cds.requires.llm.kind=aicore with a resource group in .env, then provide the AI Core service key in AICORE_SERVICE_KEY.',
    use: [['Project', `${m(P2)} (from the previous tutorial)`], ['Subaccount / AI Core', `${m(L.genai)}, instance ${m(L.aicoreInst)} (extended plan)`], ['Service key', `${m(L.aicoreKey)} saved as ${m('sk.json')} in the project`], ['Resource group', `${m('default')} (it has a running orchestration deployment; SAP's event used codejam-genai)`], ['Model', m('anthropic--claude-4.6-sonnet')]],
    steps: [
      { t: 'Configure the LLM in .env', d: `Stop any running server. Create ${code('.env')} in ${code(P2)}:${pre('cds.requires.llm.kind=aicore\ncds.requires.llm.resourceGroup=default')}`, go: BASD,
        ok: () => { const e = dsFile(P2 + '/.env') || ''; return /cds[._]requires[._]llm[._]kind\s*=\s*aicore/i.test(e) && /resourceGroup\s*=\s*default/.test(e); } },
      { t: 'Try it without credentials', d: `Run ${code('cds watch')}: the log shows ${code("cds.connect.to 'llm'")} with kind aicore and resourceGroup 'default'. Send a message in the agent's Preview: "Agent error: Could not find service credentials for AI Core" is expected. Stop the server.`, go: BASD,
        ok: x => x.did('agent-chat', e => e.kind === 'aicore' && !e.ok && /default/.test(e.rg || '')) },
      { t: 'Get the service key into sk.json', d: `In the cockpit open ${m(L.genai)} › Instances and Subscriptions › ${m(L.aicoreInst)} › key ${m(L.aicoreKey)} and download it (or copy its JSON). Put it into ${code(P2 + '/sk.json')} (Explorer › Upload…, or create the file and paste). SAP's event handed out temporary keys in password-protected ZIP files instead.`, go: BASD,
        ok: () => { try { const k = JSON.parse(dsFile(P2 + '/sk.json') || '{}'); return !!(k.clientid && k.serviceurls); } catch (e) { return false; } } },
      { t: 'Store it in AICORE_SERVICE_KEY', d: `The value must be one line, so compact it with jq:${pre('jq -c . sk.json\nexport AICORE_SERVICE_KEY="$(jq -c . sk.json)"\necho $AICORE_SERVICE_KEY')}`, go: BASD, ok: x => x.did('env-export', e => e.name === 'AICORE_SERVICE_KEY' && e.key) },
      { t: 'Retry with configuration and credentials', d: `In the same terminal run ${code('cds watch')} again, open the agent's Preview and ask, for example, "What books are authored by Edgar Allan Poe?" or "Show me all Books". The agent now answers through AI Core.`, go: BASD,
        ok: x => x.did('agent-chat', e => e.kind === 'aicore' && e.ok) },
    ],
  });
})();
