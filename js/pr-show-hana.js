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
})();
