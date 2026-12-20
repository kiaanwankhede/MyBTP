/* Show me scripts: HANA AI path (RAG with the vector engine in Python, HANA Cloud trial AutoML). Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { LPH, ws, space, CFG, PREP, cfgWiz, depWiz, DIR } = PR.SH;
  const L = PR.L;
  const T = L.hanaTable || 'GRAPH_DOCU_2503';
  const host = () => { try { return HC.host(S.hana.insts.find(i => i.name === L.hanaInst)); } catch (e) { return ''; } };
  const embRun = () => (S.ai.deployments || []).some(d => d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && (c.params || {}).modelName === 'text-embedding-3-small'));

  PR.SHOW['ai-core-genai-hana-vector'] = {
    pre: PREP,
    intro: ['', 'A notebook keeps its variables from cell to cell.', '', 'The SDK reads its credentials from a file.', 'Chunks of the HANA graph docs, already embedded.', '', 'A REAL_VECTOR column holds the embeddings.', 'The question needs the same embedding model.', '', 'The vector engine ranks the chunks.', 'Retrieval plus generation.'],
    0: [...space(), { term: `mkdir -p ${DIR}`, cwd: '/home/user/projects' }, { term: `cd ${DIR}`, n: `The practice folder <b>${L.pyDir}</b>.` }],
    1: [{ nb: DIR + '/hana-rag.ipynb', n: '<b>hana-rag.ipynb</b>: a new notebook in the folder.' }],
    2: [{ cell: '!pip install hdbcli\n!pip install hana_ml\n!pip install generative-ai-hub-sdk[langchain]\n!pip install tiktoken', n: 'The packages: <b>hdbcli</b> (HANA driver), hana_ml, the <b>generative AI hub SDK</b> with LangChain, and tiktoken. Kernel: Python (Pyodide).', n2: 'Installed.' }],
    3: [{ file: '/home/user/.aicore/config.json', v: CFG, n: '<b>~/.aicore/config.json</b>: auth URL, client ID and secret, base URL and resource group from the service key.' }],
    4: [{ js: async () => { const sp = PR.SH.sp0(); if (sp && window.PY_FILE) { BAS.fs.write(sp, DIR + '/' + T + '.csv', PY_FILE(T + '.csv')); save(); render(); } await new Promise(r => setTimeout(r, 500)); } },
      { term: 'ls', cwd: DIR, n: `<b>${T}.csv</b> is uploaded into the folder: 16 chunks with a 1536-number vector each.` },
      { cell: `import csv\ndata = []\nwith open('${T}.csv', encoding='utf-8') as csvfile:\n    for row in csv.reader(csvfile):\n        data.append(row)\nprint(len(data))`, n: 'Read it with <b>csv.reader</b>.', n2: '17 rows: the header and 16 chunks.' }],
    5: [{ cell: () => `from hdbcli import dbapi\ncc = dbapi.connect(address='${host()}', port='443', user='${L.hanaUser}', password='${L.hanaPwd}', encrypt=True)\ncursor = cc.cursor()`, n: `<b>dbapi.connect</b> to the SQL endpoint of <b>${L.hanaInst}</b>, port 443, user ${L.hanaUser}, encrypted.` }],
    6: [{ cell: `cursor.execute('''CREATE TABLE ${T}(ID1 BIGINT, ID2 BIGINT, L1 NVARCHAR(3), L2 NVARCHAR(3), L3 NVARCHAR(3), FILENAME NVARCHAR(100), HEADER1 NVARCHAR(5000), HEADER2 NVARCHAR(5000), TEXT NCLOB, VECTOR_STR REAL_VECTOR);''')\ncursor.executemany('INSERT INTO ${T}(ID1, ID2, L1, L2, L3, FILENAME, HEADER1, HEADER2, TEXT, VECTOR_STR) VALUES (?,?,?,?,?,?,?,?,?,TO_REAL_VECTOR(?))', data[1:])\ncursor.execute('SELECT COUNT(*) FROM ${T}')\nprint(cursor.fetchall())`, n: `<b>CREATE TABLE ${T}</b> with a <b>REAL_VECTOR</b> column, then <b>executemany</b> INSERT with TO_REAL_VECTOR(?).`, n2: '16 rows in the table.' }],
    7: [...PR.SH.onlyIf(() => !embRun(), [...ws(L.conn, 'default'), ...cfgWiz('text-embedding-3-small-config', 'foundation-models', 'azure-openai', { modelName: 'text-embedding-3-small', modelVersion: 'latest' }), ...depWiz('text-embedding-3-small-config')]),
      { go: LPH('deployments'), n: 'A deployment of <b>text-embedding-3-small</b> is RUNNING in resource group default (the model the CSV vectors were made with).' }],
    8: [...space(), { cell: 'from gen_ai_hub.proxy.native.openai import embeddings\ndef get_embedding(input, model="text-embedding-3-small"):\n    return embeddings.create(model_name=model, input=input).data[0].embedding\nprint(len(get_embedding("What is a graph?")))', n: '<b>get_embedding</b> with the generative AI hub SDK.', n2: '1536 numbers.' }],
    9: [{ cell: `cursor = cc.cursor()\ndef run_vector_search(query, metric="COSINE_SIMILARITY", k=4):\n    sort = 'ASC' if metric == 'L2DISTANCE' else 'DESC'\n    qv = get_embedding(query)\n    sql = '''SELECT TOP {k} "ID2", "TEXT" FROM "${T}" ORDER BY "{metric}"("VECTOR_STR", TO_REAL_VECTOR('{qv}')) {sort}'''.format(k=k, metric=metric, qv=qv, sort=sort)\n    cursor.execute(sql)\n    return cursor.fetchall()[:k]\nprint(run_vector_search("I want to calculate a shortest path")[0][1])`, n: '<b>run_vector_search</b>: embed the question, ORDER BY <b>COSINE_SIMILARITY</b> DESC (L2DISTANCE would be ASC), TOP k.', n2: 'The best chunk is about shortest paths.' }],
    10: [{ cell: `from langchain.prompts import PromptTemplate\nfrom gen_ai_hub.proxy.langchain.openai import ChatOpenAI\npromptTemplate = PromptTemplate.from_template("Use the following pieces of context to answer the question at the end.\\nContext:\\n{context}\\nQuestion:\\n{query}\\n")\ndef retrieve_and_query_llm(query, metric='COSINE_SIMILARITY', k=4):\n    context = run_vector_search(query, metric, k)\n    prompt = promptTemplate.format(query=query, context=' '.join(str(context)))\n    print(ChatOpenAI(proxy_model_name='gpt-4o-mini', max_tokens=8000).invoke(prompt).content)\nretrieve_and_query_llm("I want to calculate a shortest path. How do I do that?")`, n: 'A <b>PromptTemplate</b> with {context} and {query}, and <b>gpt-4o-mini</b> through ChatOpenAI of the SDK.', n2: 'The answer uses the retrieved chunks: SHORTEST_PATH.' }] };
  /* ---------- HANA Cloud basic trial + AutoML ---------- */
  const HT = { user: '', pw: '', code: {} };
  const grab = ids => ({ js: async () => { ids.forEach(id => { const e = document.querySelector(`[data-code="${id}"]`); if (e) HT.code[id] = e.textContent; }); } });
  const DN = '/home/user/projects/' + (L.pyDir || 'genai-practice');
  PR.SHOW['hana-cloud-trial-basic-automl'] = {
    intro: ['The trial is a separate HANA Cloud instance with a workbook of exercises.', '', 'The workbook shows code; you run it in a notebook.', '', 'AutoML tries many pipelines and keeps the best.', '', '', ''],
    0: [{ go: '#/hana-trial', n: 'The <b>SAP HANA Cloud basic trial</b> page.' },
      { type: '#htReg [data-f=first]', v: 'Asha', n: 'First name...' }, { type: '#htReg [data-f=last]', v: 'Rao', n: '...last name...' }, { type: '#htReg [data-f=email]', v: 'asha@example.com', n: '...and email.' },
      { click: '#htReg [data-f=terms]', n: 'Accept the terms.', after: 300 }, { click: '#htRegGo', n: '<b>Submit</b>.', after: 600 },
      { js: async () => { const u = document.querySelector('#htUser'), w = document.querySelector('#htPw'); HT.user = u ? u.textContent.trim() : ''; HT.pw = w ? w.textContent.trim() : ''; } },
      { at: '#htUser', n: 'Your <b>TRIAL_</b> username and password (also in the welcome mail). Note them.' }],
    1: [{ go: '#/hana-trial/login', n: '<b>Start your basic trial!</b> opens the logon.' }, { type: '#htLogin [data-f=user]', v: () => HT.user, n: 'Username...' }, { type: '#htLogin [data-f=pw]', v: () => HT.pw, n: '...and password.' },
      { click: '#htLoginGo', n: 'Log on.', after: 600 }, { click: '#htWb', n: 'The workbook <b>Basic Trial - Introduction to SAP HANA Cloud</b>...', after: 400 }, { click: '#htStartWb', n: '...Start.', after: 500 }],
    2: [{ go: '#/hana-trial/wb/gs', n: '<b>Getting Started</b>: connection code and the first queries on GX_TRANSACTIONS.' }, grab(['gs-conn', 'gs-data', 'gs-agg']), { go: '#/hana-trial/wb/ml' }, grab(['ml-split', 'ml-fit', 'ml-score', 'ml-predict']),
      ...space(), { term: `mkdir -p ${DN}`, cwd: '/home/user/projects' }, { nb: DN + '/getting-started.ipynb', n: 'In Business Application Studio: a notebook <b>getting-started.ipynb</b>.' },
      { cell: '!pip install hana-ml pandas', n: '<b>pip install hana-ml pandas</b>.' },
      { cell: () => HT.code['gs-conn'] || '', n: 'The connection cell of the workbook: <b>ConnectionContext</b> to your trial with your user.', n2: 'Connected: the current schema is your trial user.' },
      { cell: () => HT.code['gs-data'] || '', n: 'A hana-ml <b>DataFrame</b> on GX_TRANSACTIONS.', n2: '1500 rows, still in HANA.' },
      { cell: () => HT.code['gs-agg'] || '', n: 'An aggregation by transaction type, computed in the database.' }],
    3: [{ go: '#/hana-trial/wb/gs', n: 'Back in the workbook: the validation question.' }, { type: '#htAns-gs', v: '5', n: 'The answer: <b>5</b> transaction types.' }, { click: '#htSubmit-gs', n: '<b>Submit Answer</b>.', after: 500 }],
    4: [...space(), { cell: () => HT.code['ml-split'] || '', n: '<b>train_test_val_split</b>, stratified on FRAUD, 70/30.', n2: '1050 training rows.' },
      { cell: () => HT.code['ml-fit'] || '', n: '<b>AutomaticClassification</b>: generations of pipelines, scored; fit runs PAL_AUTOML_FIT in HANA.', n2: 'The best pipelines with their SCORES.' }],
    5: [{ cell: () => HT.code['ml-score'] || '', n: '<b>score</b> on the test data...', n2: 'ACCURACY, RECALL and the other statistics.' },
      { cell: () => HT.code['ml-predict'] || '', n: '...and <b>predict</b> without the label.' }],
    6: [{ go: '#/hana-trial/wb/ml', n: 'The AutoML validation question.' }, { click: 'input[name="htq-ml"][value="PAL_AUTOML_FIT"]', n: '<b>PAL_AUTOML_FIT</b> is the procedure behind fit.', after: 200 }, { click: '#htSubmit-ml', n: 'Submit.', after: 500 }],
    7: [{ go: '#/hana-trial/wb/kc', n: '<b>Knowledge Check</b>.' }, { click: 'input[name="htq-kc"][value="F1_SCORE"]', n: '<b>F1_SCORE</b>.', after: 200 }, { click: '#htSubmit-kc', n: 'Submit.', after: 500 }] };
  /* ---------- CAP and BAS: MCP adapter, inspector, @agent ---------- */
  const PP = '/home/user/projects', P1 = PP + '/cap-add-mcp-capabilities', P2 = PP + '/cap-create-agent';
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const stop = n => ({ js: async () => { BAS.stopServer(PR.SH.sp0(), 4004); await w8(500); }, ...(n ? {} : {}) });
  const ctrlC = n => [{ at: '#bxTIn, .bx-term', n: n || '<b>Ctrl+C</b> stops the server.' }, stop()];
  const newT = cwd => ({ js: async () => { const sp = PR.SH.sp0(); const t = BAS.term.newTerm(sp, cwd); sp.curTerm = t.id; save(); render(); await w8(600); } });
  const useT = k => ({ js: async () => { const sp = PR.SH.sp0(); if (sp.terms[k]) { sp.curTerm = sp.terms[k].id; save(); render(); } await w8(400); } });
  const prev = u => ({ js: async () => { BAS.preview(PR.SH.sp0(), u); await w8(1000); } });
  const ask = (q, n, n2) => [prev('http://localhost:4004/a2a/catalog'), { type: '#bxAgIn', v: q, n }, { click: '#bxAgSend', n: 'Send.', after: 2000 }, ...(n2 ? [{ at: '.bx-prev, #bxAgIn', n: n2 }] : [])];
  PR.SHOW['cap-add-mcp-capabilities'] = {
    intro: ['A tiny CAP bookshop.', 'One annotation marks the service for MCP.', 'The plugin does the work.', 'MCP speaks JSON-RPC over POST.', 'OpenCode is an AI coding agent in the terminal.', '', ''],
    0: [...space(), { term: `cd ${PP}`, cwd: PP }, { term: 'cds init --add tiny-sample,nodejs cap-add-mcp-capabilities', n: '<b>cds init</b> with the tiny bookshop sample.' }, { term: 'code cap-add-mcp-capabilities/', n: 'Open the project.' }, { term: `cd ${P1}` },
      { term: 'npm install', n: '<b>npm install</b>...' }, { term: 'cds watch', n: '...and <b>cds watch</b>.', n2: "CatalogService is served at /odata/v4/catalog." }],
    1: [{ file: P1 + '/srv/cat-service.cds', replace: /^/, v: '@mcp\n', n: '<b>@mcp</b> above the service. Saved: cds watch restarts, but nothing changes yet: the adapter plugin is missing.' }],
    2: [...ctrlC(), { term: 'npm add @cap-js/mcp', n: '<b>npm add @cap-js/mcp</b>...' }, { term: 'DEBUG=mcp cds watch', n: '...and <b>DEBUG=mcp cds watch</b>.', n2: 'The log: Adapter initialized, the paths /odata/v4/catalog and <b>/mcp/catalog</b>, and "Written OpenCode config".' }],
    3: [prev('http://localhost:4004/mcp/catalog'), { at: '.bx-prev, body', n: '<b>/mcp/catalog</b> in the preview: "Method not allowed." is right, a browser sends GET but MCP wants POST.' }],
    4: [...space(), newT(P1), { term: 'opencode', n: 'A <b>second terminal</b> (the server keeps running in the first): <b>opencode</b>.', n2: 'The status line: 1 MCP.' },
      { term: '/status', n: '<b>/status</b>...', n2: '...cds:CatalogService Connected.' }],
    5: [{ term: 'what books are authored by Edgar Allan Poe?', n: 'Ask a question.', n2: 'OpenCode calls the <b>describe</b> tool, then <b>query</b> with CQL; the answer lists The Raven and Eleonora.' }],
    6: [{ term: '/exit', n: 'SAP\'s last question: "Basic YWxpY2U6" in the OpenCode config is Base64 for <b>alice:</b>, the mock user with an empty password. /exit leaves OpenCode.' }] };
  PR.SHOW['cap-examine-mcp-startup'] = {
    pre: [['cap-add-mcp-capabilities', [0, 1, 2]]],
    intro: ['', 'The inspector reads a catalog of servers.', 'A terminal UI for MCP.', '', 'The raw HTTP requests of the start.', 'The JSON-RPC messages.', 'What the model sees of each tool.', '', ''],
    0: [...space(), useT(0), stop(), { term: `cd ${P1}` }, { term: 'DEBUG=mcp cds watch', n: '<b>DEBUG=mcp cds watch</b>: the MCP endpoint is http://localhost:4004/mcp/catalog.' }],
    1: [{ file: P1 + '/mcp-servers.json', v: JSON.stringify({ mcpServers: { 'cds-CatalogService': { type: 'streamable-http', url: 'http://localhost:4004/mcp/catalog' } } }, null, 2), n: '<b>mcp-servers.json</b>: one server, type streamable-http, the URL.' }],
    2: [newT(P1), { term: 'npx @modelcontextprotocol/inspector --tui --catalog mcp-servers.json', n: 'A second terminal: the <b>MCP inspector</b> in TUI mode.', n2: '▶ cds-CatalogService, not connected yet.' }],
    3: [{ term: 'c', n: '<b>c</b> connects.', n2: 'Info: CatalogService 1.0.0 and the instructions "Always use the describe tool...".' }],
    4: [{ term: 'n', n: '<b>n</b>: Network.', n2: 'initialize 200, notifications/initialized 202, GET 405, tools/list 200.' }],
    5: [{ term: 'p', n: '<b>p</b>: Protocol...' }, { term: 'tools/list', n: '...<b>tools/list</b>: two tools, describe and query. No call tool: CatalogService has no actions.' }],
    6: [{ term: 't', n: '<b>t</b>: Tools.' }, { term: 'describe', n: '<b>describe</b>: its description and input schema...' }, { term: 'query', n: '...and <b>query</b>.' }],
    7: [{ term: ' ', n: 'Enter on an empty line opens the form.' }, { term: 'select from Books { toupper(title), author }', n: 'A CQL query.', n2: 'The result: rows in TOON format plus structuredContent.' }],
    8: [{ term: 'q', n: '<b>q</b> quits the inspector.' }, useT(0), ...ctrlC('Ctrl+C stops the CAP server.')] };
  PR.SHOW['cap-create-agent'] = {
    intro: ['A second tiny bookshop.', 'The plugin brings LangGraph, A2A and the SAP AI SDK.', '', '', 'An A2A agent card describes the agent.', 'A mock model needs no credentials.'],
    0: [...space(), useT(0), stop(), { term: `cd ${PP}`, cwd: PP }, { term: 'cds init --add tiny-sample,nodejs cap-create-agent', n: '<b>cds init</b> a new project <b>cap-create-agent</b>.' }, { term: 'code cap-create-agent/' }],
    1: [{ term: `cd ${P2}` }, { term: 'npm add @cap-js/agents@0.9.8', n: '<b>npm add @cap-js/agents@0.9.8</b>.' }, { term: 'npm info @cap-js/agents dependencies', n: 'Its dependencies...', n2: 'LangChain, LangGraph, deepagents, the A2A SDK, @cap-js/mcp, the SAP Cloud SDK for AI.' }],
    2: [{ file: P2 + '/srv/cat-service.cds', replace: /^/, v: '@agent\n', n: '<b>@agent</b> above the service.' }],
    3: [{ term: 'DEBUG=agents cds watch', n: '<b>DEBUG=agents cds watch</b>.', n2: 'CatalogService at <b>/a2a/catalog</b>; the "Failed loading ... settings" lines are the plugin looking for agent settings.' }],
    4: [prev('http://localhost:4004'), { at: '.bx-prev, body', n: 'The welcome page: under <b>Agents</b> a Preview and an Agent Card.' },
      { click: { text: 'Agent Card', sel: '.bx-plink' }, n: '<b>Agent Card</b>...', after: 900 }, { at: '.bx-prev, body', n: '...the skill <b>query</b> (Data Query), example "Show me all Books".' }],
    5: [stop(), { term: 'cds_requires_llm_kind=mock cds watch', n: 'Restart with a <b>mock</b> LLM.', n2: "cds.connect.to 'llm' with the mock implementation." },
      ...ask('Hello agent', 'The Preview: say hello.', 'A mock response: the plumbing works.')] };
  PR.SHOW['cap-connect-agent-to-llm'] = {
    pre: [['cap-create-agent', [0, 1, 2]]],
    intro: ['Real model: SAP AI Core.', 'Configuration without credentials fails clearly.', 'The key of your SAP AI Core instance.', 'One line, in an environment variable.', ''],
    0: [...space(), useT(0), stop(), { file: P2 + '/.env', v: 'cds.requires.llm.kind=aicore\ncds.requires.llm.resourceGroup=default\n', n: '<b>.env</b>: the LLM kind <b>aicore</b> and resource group <b>default</b>.' }],
    1: [{ term: `cd ${P2}` }, { term: 'cds watch', n: '<b>cds watch</b>.', n2: "cds.connect.to 'llm' with kind aicore, resourceGroup 'default'." },
      ...ask('Show me all Books', 'Ask in the Preview...', '"Could not find service credentials for AI Core": no key yet.')],
    2: [...space(), stop(), { file: P2 + '/sk.json', v: () => JSON.stringify(PR.SH.KEY(), null, 2), n: '<b>sk.json</b>: the service key of your SAP AI Core instance (downloaded from the cockpit).' }],
    3: [{ term: `cd ${P2}` }, { term: 'jq -c . sk.json', n: '<b>jq -c</b> makes it one line...' }, { term: 'export AICORE_SERVICE_KEY="$(jq -c . sk.json)"', n: '...for <b>AICORE_SERVICE_KEY</b>.' }, { term: 'echo $AICORE_SERVICE_KEY', n: 'Check it.' }],
    4: [{ term: 'cds watch', n: 'In the same terminal: <b>cds watch</b>.' }, ...ask('What books are authored by Edgar Allan Poe?', 'Ask again.', 'The agent answers through SAP AI Core: The Raven, Eleonora.')] };
})();
