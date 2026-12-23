/* SAP Business Application Studio: Guide Center guides with steps and actions (open the Template Wizard, run a command
   in the terminal, insert a snippet into the project, open a tool). Guides for the GenAI developer path:
   create and run a CAP project, call the generative AI hub with the SAP Cloud SDK for AI, deploy to Cloud Foundry.
   Sources: SAP Help BAS "Guide Center"; capire; SAP Cloud SDK for AI docs (Orchestration chat completion, Connecting to
   AI Core with cds bind); SAP AI Core help (orchestration deployment). */
'use strict';
(function () {
  const BAS = window.BAS; const FS = BAS.fs; const PROJ = BAS.PROJ;
  const capProjects = sp => FS.list(sp, PROJ).filter(([n, k]) => k === 'dir' && /@sap\/cds/.test(sp.fs[`${PROJ}/${n}/package.json`] || '')).map(([n]) => n);
  const pickProject = (sp, title, fn) => { const ps = capProjects(sp); if (!ps.length) { toast('Create a CAP project first (step 1 of the first guide)'); return; } if (ps.length === 1) return fn(PROJ + '/' + ps[0]); const t = (sp.terms || []).find(x => x.id === sp.curTerm); const cur = t && BAS.fs.projectOf(sp, t.cwd); const def = cur && ps.includes(cur.split('/').pop()) ? cur.split('/').pop() : ps[0]; form({ title, size: 'sm', fields: [{ name: 'p', label: 'Project', type: 'select', placeholder: false, value: def, options: ps }], submit: 'OK', onSubmit: v => fn(PROJ + '/' + v.p) }); };
  const svcFile = (sp, root) => Object.keys(sp.fs).filter(f => f.startsWith(root + '/srv/') && f.endsWith('.cds')).sort()[0];
  const svcName = (sp, f) => (/service\s+(\w+)/.exec(sp.fs[f] || '') || [])[1];
  const run = (sp, cmd) => pickProject(sp, 'Run in Project', root => BAS.termRun(sp, cmd, root));
  const AI_HANDLER = (svc, fn) => `const cds = require('@sap/cds');
const { OrchestrationClient } = require('@sap-ai-sdk/orchestration');

module.exports = class ${svc} extends cds.ApplicationService {
  init() {
    // Orchestration service of the generative AI hub (SAP AI Core).
    // The client finds the AI Core credentials in the service binding (VCAP_SERVICES "aicore"),
    // locally after "cds bind -2 aicore" and "cds watch --profile hybrid".
    const client = new OrchestrationClient({
      promptTemplating: {
        model: { name: 'gpt-4o-mini', params: { max_tokens: 500, temperature: 0.2 } },
        prompt: {
          template: [
            { role: 'system', content: 'You are a helpful assistant for SAP BTP developers. Answer in at most three sentences.' },
            { role: 'user', content: '{{?question}}' }
          ]
        }
      }
    }, { resourceGroup: 'default' });

    this.on('${fn}', async (req) => {
      const { question } = req.data;
      if (!question) return req.reject(400, 'Please ask a question.');
      const response = await client.chatCompletion({
        placeholderValues: { question }
      });
      console.log('Token usage:', JSON.stringify(response.getTokenUsage()));
      return response.getContent();
    });

    return super.init();
  }
};
`;

  /* ---------- RAG: documents, model, retrieval handler ---------- */
  const RAG_DOCS = {
    'sap-ai-core.md': `# SAP AI Core and the generative AI hub

SAP AI Core is the SAP BTP service that runs AI workloads. It trains models with workflows, serves them as deployments and gives access to large language models from several providers through the generative AI hub.

Work in SAP AI Core is organised in resource groups. A resource group holds its own configurations, executions, deployments and secrets, so teams or tenants stay separated.

The orchestration service is a deployment of the scenario orchestration. One call to it can combine templating, data masking, content filtering, grounding and the model call itself, and the model is chosen per request.

Grounding adds facts from your own documents to the prompt. A data repository holds the document chunks with their embeddings, and the grounding module retrieves the chunks that best match the user question before the model answers.

Applications call SAP AI Core with the SAP Cloud SDK for AI. In a CAP application the SDK reads the credentials of the bound aicore service instance from VCAP_SERVICES, or locally from a hybrid binding created with cds bind.
`,
    'sap-hana-vector.md': `# SAP HANA Cloud vector engine

The SAP HANA Cloud vector engine stores embeddings in columns of type REAL_VECTOR next to the business data. An embedding is a list of numbers that represents the meaning of a text, so texts with a similar meaning get vectors that point in a similar direction.

COSINE_SIMILARITY compares two vectors and returns a value between -1 and 1, where 1 means the same direction. L2DISTANCE returns the Euclidean distance, where smaller means closer. TO_REAL_VECTOR turns a text such as '[0.1,0.2]' into a vector.

An HNSW vector index speeds up the nearest neighbour search on large tables. Without an index SAP HANA Cloud compares the question vector with every row.

In CAP, an element of type Vector(1536) becomes a REAL_VECTOR(1536) column when the model is deployed to SAP HANA Cloud. The local SQLite database has no vector functions, so similarity search needs a hybrid binding to an HDI container.

Retrieval augmented generation, or RAG, first finds the most similar chunks with a vector search and then passes them to the language model together with the question, so the answer is based on your own documents.
`,
    'leave-policy.md': `# Leave policy (example company document)

Employees get 28 days of paid vacation per calendar year. Up to 5 unused days can be carried over to the next year and must be taken by 31 March.

Sick leave of more than three days needs a doctor's certificate. The certificate is uploaded in the leave request app within one week.

Parental leave is requested at least seven weeks before it starts. The manager confirms the request and HR checks the entitlement.
`,
  };
  const RAG_CDS = ns => `using { cuid } from '@sap/cds/common';
${ns ? `namespace ${ns};\n` : ''}
entity DocumentChunks : cuid {
  source    : String(200);
  text      : LargeString;
  embedding : Vector(1536);
}
`;
  const RAG_SRV = ns => `using { ${ns ? ns + '.' : ''}DocumentChunks as db } from '../db/rag';

service RagService {
  @readonly entity DocumentChunks as projection on db excluding { embedding };

  type SearchResult {
    source : String;
    text   : LargeString;
    score  : Double;
  }

  action   loadDocuments() returns Integer;
  function search(question : String) returns array of SearchResult;
}
`;
  const RAG_JS = ns => `const cds = require('@sap/cds');
const fs = require('fs');
const path = require('path');
const { OrchestrationEmbeddingClient } = require('@sap-ai-sdk/orchestration');

// text-embedding-3-small returns 1536 numbers, the size of DocumentChunks.embedding
const embedder = new OrchestrationEmbeddingClient(
  { embeddings: { model: { name: 'text-embedding-3-small' } } },
  { resourceGroup: 'default' }
);

module.exports = class RagService extends cds.ApplicationService {
  init() {
    const DocumentChunks = '${ns ? ns + '.' : ''}DocumentChunks';

    // split db/docs/*.md into paragraphs, embed them and store text + vector
    this.on('loadDocuments', async () => {
      const dir = path.join(__dirname, '../db/docs');
      const chunks = [];
      for (const file of fs.readdirSync(dir)) {
        const text = fs.readFileSync(path.join(dir, file), 'utf8');
        text.split(/\\n\\s*\\n/).map(p => p.trim()).filter(p => p.length > 40 && !p.startsWith('#'))
          .forEach(p => chunks.push({ source: file, text: p }));
      }
      const response = await embedder.embed({ input: chunks.map(c => c.text), type: 'document' });
      response.getEmbeddings().forEach(e => { chunks[e.index].embedding = JSON.stringify(e.embedding); });
      await DELETE.from(DocumentChunks);
      await INSERT.into(DocumentChunks).entries(chunks);
      console.log('Embedded chunks:', chunks.length, 'tokens:', JSON.stringify(response.getTokenUsage()));
      return chunks.length;
    });

    // embed the question and return the 3 most similar chunks
    this.on('search', async req => {
      const { question } = req.data;
      if (!question) return req.reject(400, 'Please pass a question.');
      const response = await embedder.embed({ input: question, type: 'query' });
      const vector = JSON.stringify(response.getEmbeddings()[0].embedding);
      return SELECT.from(DocumentChunks)
        .columns('source', 'text', \`cosine_similarity(embedding, to_real_vector('\${vector}')) as score\`)
        .orderBy('score desc')
        .limit(3);
    });

    return super.init();
  }
};
`;
  const RAG_SRV2 = ns => RAG_SRV(ns).replace("  action   loadDocuments() returns Integer;", `  type Answer {
    answer  : LargeString;
    sources : array of String;
  }

  action   loadDocuments() returns Integer;
  function ask(question : String) returns Answer;
  function askGrounded(question : String) returns Answer;`);
  const RAG_JS2 = ns => `const cds = require('@sap/cds');
const fs = require('fs');
const path = require('path');
const { OrchestrationClient, OrchestrationEmbeddingClient, buildDocumentGroundingConfig } = require('@sap-ai-sdk/orchestration');

const embedder = new OrchestrationEmbeddingClient(
  { embeddings: { model: { name: 'text-embedding-3-small' } } },
  { resourceGroup: 'default' }
);

// RAG with our own vectors: the chunks found in SAP HANA Cloud go into {{?context}}
const chat = new OrchestrationClient({
  promptTemplating: {
    model: { name: 'gpt-4o-mini', params: { temperature: 0 } },
    prompt: {
      template: [
        { role: 'system', content: 'You answer questions about company documents in two sentences. Use only the context. If the context does not contain the answer, say that you do not know.' },
        { role: 'user', content: 'Context:\\n{{?context}}\\n\\nQuestion: {{?question}}' }
      ]
    }
  }
}, { resourceGroup: 'default' });

// RAG with the grounding module: orchestration searches the data repositories of
// resource group "grounding" (SAP AI Launchpad > Grounding Management) and fills {{?groundingOutput}}
const groundedChat = new OrchestrationClient({
  promptTemplating: {
    model: { name: 'gpt-4o-mini' },
    prompt: {
      template: [
        { role: 'system', content: 'Answer in two sentences using only the context. If you are not sure, say that you do not know.' },
        { role: 'user', content: 'Question: {{?groundingRequest}}\\nContext: {{?groundingOutput}}' }
      ]
    }
  },
  grounding: buildDocumentGroundingConfig({
    placeholders: { input: ['groundingRequest'], output: 'groundingOutput' },
    filters: [{ id: 'all-repositories', data_repository_type: 'vector', data_repositories: ['*'] }]
  })
}, { resourceGroup: 'grounding' });

module.exports = class RagService extends cds.ApplicationService {
  init() {
    const DocumentChunks = '${ns ? ns + '.' : ''}DocumentChunks';

    const findChunks = async (question, top = 3) => {
      const response = await embedder.embed({ input: question, type: 'query' });
      const vector = JSON.stringify(response.getEmbeddings()[0].embedding);
      return SELECT.from(DocumentChunks)
        .columns('source', 'text', \`cosine_similarity(embedding, to_real_vector('\${vector}')) as score\`)
        .orderBy('score desc')
        .limit(top);
    };

    this.on('loadDocuments', async () => {
      const dir = path.join(__dirname, '../db/docs');
      const chunks = [];
      for (const file of fs.readdirSync(dir)) {
        const text = fs.readFileSync(path.join(dir, file), 'utf8');
        text.split(/\\n\\s*\\n/).map(p => p.trim()).filter(p => p.length > 40 && !p.startsWith('#'))
          .forEach(p => chunks.push({ source: file, text: p }));
      }
      const response = await embedder.embed({ input: chunks.map(c => c.text), type: 'document' });
      response.getEmbeddings().forEach(e => { chunks[e.index].embedding = JSON.stringify(e.embedding); });
      await DELETE.from(DocumentChunks);
      await INSERT.into(DocumentChunks).entries(chunks);
      return chunks.length;
    });

    this.on('search', async req => {
      if (!req.data.question) return req.reject(400, 'Please pass a question.');
      return findChunks(req.data.question);
    });

    this.on('ask', async req => {
      const { question } = req.data;
      if (!question) return req.reject(400, 'Please pass a question.');
      const chunks = (await findChunks(question)).filter(c => c.score > 0.2);
      const context = chunks.map(c => c.text).join('\\n');
      const response = await chat.chatCompletion({ placeholderValues: { context, question } });
      console.log('RAG', JSON.stringify({ question, chunks: chunks.length, tokens: response.getTokenUsage().total_tokens }));
      return { answer: response.getContent(), sources: [...new Set(chunks.map(c => c.source))] };
    });

    this.on('askGrounded', async req => {
      const { question } = req.data;
      if (!question) return req.reject(400, 'Please pass a question.');
      const response = await groundedChat.chatCompletion({ placeholderValues: { groundingRequest: question } });
      return { answer: response.getContent(), sources: ['grounding module (resource group grounding)'] };
    });

    return super.init();
  }
};
`;
  const nsOf = (sp, root) => (/^\s*namespace\s+([\w.]+)\s*;/m.exec(sp.fs[root + '/db/schema.cds'] || '') || [])[1] || '';
  BAS.ragSnippet = (sp, root, part) => {
    const ns = nsOf(sp, root);
    if (part === 'model') {
      Object.entries(RAG_DOCS).forEach(([n, c]) => { if (!FS.isFile(sp, root + '/db/docs/' + n)) FS.write(sp, root + '/db/docs/' + n, c); });
      FS.write(sp, root + '/db/rag.cds', RAG_CDS(ns)); FS.write(sp, root + '/srv/rag-service.cds', RAG_SRV(ns)); save(); BAS.onSave(sp, root + '/srv/rag-service.cds'); BAS.openFile(sp, root + '/db/rag.cds'); return;
    }
    if (part === 'handler') { if (!FS.isFile(sp, root + '/srv/rag-service.cds')) { toast('Insert the data model first (step 2)'); return; } FS.write(sp, root + '/srv/rag-service.js', RAG_JS(ns)); save(); BAS.onSave(sp, root + '/srv/rag-service.js'); BAS.openFile(sp, root + '/srv/rag-service.js'); return; }
    if (part === 'ask') { if (!FS.isFile(sp, root + '/srv/rag-service.js')) { toast('Do the guide "Store documents as vectors in SAP HANA Cloud and search them" first'); return; } FS.write(sp, root + '/srv/rag-service.cds', RAG_SRV2(ns)); FS.write(sp, root + '/srv/rag-service.js', RAG_JS2(ns)); save(); BAS.onSave(sp, root + '/srv/rag-service.js'); BAS.openFile(sp, root + '/srv/rag-service.js'); return; }
    if (part === 'http2') { const p = root + '/test/ask.http'; FS.write(sp, p, `@server = http://localhost:4004\n\n### RAG with our own vectors in SAP HANA Cloud\nGET {{server}}/odata/v4/rag/ask(question='How many vacation days can I carry over')\n\n### A question the documents do not answer\nGET {{server}}/odata/v4/rag/ask(question='What is the price of a coffee in the canteen')\n\n### RAG with the grounding module (data repositories of resource group grounding)\nGET {{server}}/odata/v4/rag/askGrounded(question='How many vacation days do I get')\n`); save(); BAS.openFile(sp, p); return; }
    if (part === 'mta') { const f = root + '/mta.yaml'; if (!FS.isFile(sp, f)) { toast('Run cds add xsuaa,mta first'); return; } let y = sp.fs[f]; if (!/service-name:\s*aicore/.test(y)) { y = y.replace(/(\n  - name: [\w-]+-srv[\s\S]*?\n    requires:\n)/, '$1      - name: aicore\n'); y = y.replace(/\nresources:\n/, '\nresources:\n  - name: aicore\n    type: org.cloudfoundry.existing-service\n    parameters:\n      service-name: aicore\n'); } FS.write(sp, f, y); save(); BAS.openFile(sp, f); return; }
    if (part === 'http') { const p = root + '/test/rag.http'; FS.write(sp, p, `@server = http://localhost:4004\n\n### 1. Embed the documents in db/docs and store them\nPOST {{server}}/odata/v4/rag/loadDocuments\nContent-Type: application/json\n\n{}\n\n### 2. The stored chunks (without the vectors)\nGET {{server}}/odata/v4/rag/DocumentChunks?$select=source,text\n\n### 3. Similarity search\nGET {{server}}/odata/v4/rag/search(question='How many vacation days can I carry over')\n\n### 4. Another question\nGET {{server}}/odata/v4/rag/search(question='What does the grounding module do')\n`); save(); BAS.openFile(sp, p); }
  };
  BAS.GUIDES = [
    { id: 'cap', title: 'Create and run a CAP project', desc: 'Generate a CAP project with the Template Wizard, install its dependencies and run it locally.', steps: [
      { t: 'Create the project', d: 'Open the Template Wizard, choose <b>CAP Project</b>, enter a name (for example <code>genai-app</code>) and select <b>Basic Sample</b>. The wizard runs npm install for you.', a: [['Open Template Wizard', sp => BAS.openTab(sp, { k: 'wizard', step: 0 }, 'wizard')]] },
      { t: 'Run the project', d: '<code>cds watch</code> compiles the CDS model, fills an in-memory SQLite database from the CSV files in db/data, serves the services and restarts on every saved change.', a: [['Run cds watch', sp => run(sp, 'cds watch')]] },
      { t: 'Open the service', d: 'When "A service is listening to port 4004" shows, choose <b>Open in a New Tab</b>. The index page lists the service endpoints; select an entity to see its data as OData JSON.', a: [['Open localhost:4004', sp => BAS.preview(sp, 'http://localhost:4004/')]] },
    ] },
    { id: 'genai', title: 'Call the generative AI hub from a CAP service', desc: 'Use the SAP Cloud SDK for AI (@sap-ai-sdk/orchestration) in a CAP function that answers questions.', steps: [
      { t: 'Check the orchestration deployment', d: 'The SDK calls the <b>orchestration</b> deployment of SAP AI Core in resource group <b>default</b>. Check in SAP AI Launchpad › ML Operations › Deployments that one is <b>Running</b>.', a: [['Open SAP AI Launchpad Deployments', () => go('#/launchpad/ml-operations/deployments')]] },
      { t: 'Install the SDK', d: 'Adds <code>@sap-ai-sdk/orchestration</code> to package.json and installs it.', a: [['npm add @sap-ai-sdk/orchestration', sp => run(sp, 'npm add @sap-ai-sdk/orchestration')]] },
      { t: 'Add a function to the service', d: 'Adds <code>function ask(question : String) returns String;</code> to the service definition.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = svcFile(sp, root); if (!f) { toast('The project has no service in srv/*.cds'); return; } let c = sp.fs[f]; if (/function\s+ask\s*\(/.test(c)) { toast('The function ask exists already'); BAS.openFile(sp, f); return; } const i = c.lastIndexOf('}'); c = c.slice(0, i).replace(/\s*$/, '\n') + '  function ask(question : String) returns String;\n' + c.slice(i); FS.write(sp, f, c); save(); BAS.onSave(sp, f); BAS.openFile(sp, f); toast('Snippet inserted'); })]] },
      { t: 'Implement the handler', d: 'Creates the implementation next to the service file (same name, .js). It builds an <b>OrchestrationClient</b> with a prompt template and returns <code>response.getContent()</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = svcFile(sp, root); if (!f) { toast('The project has no service in srv/*.cds'); return; } const js = f.replace(/\.cds$/, '.js'); const svc = svcName(sp, f) || 'Service'; if (FS.isFile(sp, js) && sp.fs[js].trim()) { toast(`${js.split('/').pop()} exists; open it and add the handler yourself`); BAS.openFile(sp, js); return; } FS.write(sp, js, AI_HANDLER(svc, 'ask')); save(); BAS.onSave(sp, js); BAS.openFile(sp, js); toast('Snippet inserted'); })]] },
      { t: 'Bind SAP AI Core for hybrid testing', d: 'Log in to Cloud Foundry (org of the subaccount with SAP AI Core) and bind the instance. <code>cds bind</code> stores only a reference in .cdsrc-private.json; the credentials are read when the app starts.', a: [['Log in to Cloud Foundry', sp => { sp.ui.side = 'cf'; save(); render(); }], ['cds bind -2 aicore', sp => run(sp, 'cds bind -2 aicore')]] },
      { t: 'Run with the binding and test', d: 'Run with the hybrid profile, then call the function, for example <code>GET http://localhost:4004/odata/v4/&lt;service&gt;/ask(question=\'What is SAP BTP\')</code> from the preview or a .http file.', a: [['cds watch --profile hybrid', sp => run(sp, 'cds watch --profile hybrid')], ['Create test.http', sp => pickProject(sp, 'Create test.http', root => { const f = svcFile(sp, root); const M = CAP.model(FS.files(sp, root)); const s = Object.values(M.services)[0]; const p = root + '/test/ask.http'; FS.write(sp, p, `@server = http://localhost:4004\n\n### Ask the generative AI hub\nGET {{server}}${s ? s.path : '/odata/v4/service'}/ask(question='What is SAP BTP')\n\n### The same as POST, if you declare ask as an action\n# POST {{server}}${s ? s.path : ''}/ask\n# Content-Type: application/json\n#\n# { "question": "What is SAP BTP" }\n`); save(); BAS.openFile(sp, p); })]] },
    ] },
    { id: 'rag', title: 'Store documents as vectors in SAP HANA Cloud and search them', desc: 'Part 1 of retrieval augmented generation (RAG): embed document chunks with the SAP Cloud SDK for AI, store them in a Vector column in SAP HANA Cloud and find the chunks closest to a question.', steps: [
      { t: 'Prepare the project', d: 'Use the project from the guide <b>Call the generative AI hub from a CAP service</b>, or create one: <code>cds init rag-app --add sample</code>, <code>npm install</code> and <code>npm add @sap-ai-sdk/orchestration</code>. Embeddings use the orchestration deployment in resource group <b>default</b>, like chat completion.', a: [['Create rag-app', sp => BAS.termRun(sp, 'cds init rag-app --add sample && cd rag-app && npm install && npm add @sap-ai-sdk/orchestration', PROJ)]] },
      { t: 'Add the data model and the documents', d: 'Creates <code>db/rag.cds</code> with the entity <b>DocumentChunks</b> (text and <code>embedding : Vector(1536)</code>), <code>srv/rag-service.cds</code> with the action <b>loadDocuments</b> and the function <b>search</b>, and three Markdown files in <code>db/docs</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { BAS.ragSnippet(sp, root, 'model'); toast('Snippet inserted'); })]] },
      { t: 'Implement loading and search', d: 'Creates <code>srv/rag-service.js</code>. <b>loadDocuments</b> splits the files into paragraphs, embeds them with the <b>OrchestrationEmbeddingClient</b> (type document) and inserts text and vector. <b>search</b> embeds the question (type query) and orders the chunks by <code>cosine_similarity(embedding, to_real_vector(...))</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { BAS.ragSnippet(sp, root, 'handler'); toast('Snippet inserted'); })], ['Create test/rag.http', sp => pickProject(sp, 'Create test/rag.http', root => BAS.ragSnippet(sp, root, 'http'))]] },
      { t: 'Bind SAP AI Core and try it locally', d: 'Embeddings need the SAP AI Core credentials: log in to Cloud Foundry, <code>cds bind -2 aicore</code> and <code>cds watch --profile hybrid</code>. In test/rag.http, request 1 (load) works and stores the vectors in the local SQLite database, but request 3 (search) fails with <i>no such function: cosine_similarity</i>: SQLite has no vector functions.', a: [['Log in to Cloud Foundry', sp => { sp.ui.side = 'cf'; save(); render(); }], ['cds bind -2 aicore', sp => run(sp, 'cds bind -2 aicore')], ['cds watch --profile hybrid', sp => run(sp, 'cds watch --profile hybrid')]] },
      { t: 'Deploy the tables to SAP HANA Cloud', d: 'Stop cds watch (Ctrl+C), then <code>cds add hana</code>, <code>npm install</code> and <code>cds deploy --to hana</code>. This creates the HDI container <i>&lt;project&gt;-db</i> on the running SAP HANA Cloud instance of the subaccount, deploys the tables (the Vector element becomes REAL_VECTOR(1536)) and adds the binding <b>db</b> to the hybrid profile.', a: [['cds add hana && npm install', sp => run(sp, 'cds add hana && npm install')], ['cds deploy --to hana', sp => run(sp, 'cds deploy --to hana')]] },
      { t: 'Run with SAP HANA Cloud and search', d: 'Run <code>cds watch --profile hybrid</code> again: the log shows <i>connect to db &gt; hana</i>, so the app reads and writes the HDI container. Send request 1 (load) and then request 3 (search): the best chunk comes first, with the highest score.', a: [['cds watch --profile hybrid', sp => run(sp, 'cds watch --profile hybrid')]] },
      { t: 'See the vectors in SAP HANA Database Explorer', d: 'Open the SAP HANA Cloud instance in Database Explorer, log in as DBADMIN and look at the schema of the HDI container (its name is shown in a message when Database Explorer opens; choose it with the schema filter of Catalog › Tables): the table <i>&lt;NAMESPACE&gt;_DOCUMENTCHUNKS</i> holds the text and the REAL_VECTOR column. You can run the same similarity search there with SQL.', a: [['Open Database Explorer', sp => { const insts = typeof HC !== 'undefined' ? HC.ensure().insts.filter(i => i.type === 'SAP HANA Database') : []; const hdi = S.subaccounts.flatMap(sa => sa.insts || []).find(x => x.svc === 'hana' && x.schema && /-db$/.test(x.name)); const i = (hdi && insts.find(x => x.id === hdi.hana)) || insts.find(x => x.state === 'Running') || insts[0]; if (!i) { go('#/hana-cloud/instances'); return; } if (hdi) toast(`Schema of the HDI container ${hdi.name}: ${hdi.schema}`); HC.openDbx(i); }]] },
    ] },
    { id: 'rag2', title: 'Answer questions from your documents (RAG) and deploy', desc: 'Part 2 of RAG: send the chunks found in SAP HANA Cloud with the question to the orchestration service, compare with the grounding module, then deploy the app to Cloud Foundry.', steps: [
      { t: 'Start from part 1', d: 'You need the project from the guide <b>Store documents as vectors in SAP HANA Cloud and search them</b>, deployed to SAP HANA Cloud with <code>cds deploy --to hana</code> and loaded with <b>loadDocuments</b>.', a: [['Open part 1', sp => BAS.openTab(sp, { k: 'guide', g: 'rag' }, 'guide')]] },
      { t: 'Add ask and askGrounded', d: 'Replaces <code>srv/rag-service.cds</code> and <code>.js</code>. <b>ask</b> finds the 3 closest chunks, keeps those with a score above 0.2 and passes them as <code>{{?context}}</code> to an <b>OrchestrationClient</b> whose system message says to answer only from the context. <b>askGrounded</b> lets orchestration do the retrieval: <code>buildDocumentGroundingConfig</code> searches the data repositories of resource group <b>grounding</b> (the ones in SAP AI Launchpad › Grounding Management).', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { BAS.ragSnippet(sp, root, 'ask'); toast('Snippet inserted'); })], ['Create test/ask.http', sp => pickProject(sp, 'Create test/ask.http', root => BAS.ragSnippet(sp, root, 'http2'))]] },
      { t: 'Test with the hybrid profile', d: 'Run <code>cds watch --profile hybrid</code> and send the requests in test/ask.http. The first answer comes from the leave policy and lists it in <b>sources</b>. The second question is not in the documents, so the model says it does not know: that is the point of grounding. The log shows how many chunks went into the prompt.', a: [['cds watch --profile hybrid', sp => run(sp, 'cds watch --profile hybrid')]] },
      { t: 'Add XSUAA and the MTA descriptor', d: '<code>cds add xsuaa,mta</code> and <code>npm install</code>. The generated mta.yaml has an HDI container resource named like the one <code>cds deploy</code> created, so the deployed app uses the same tables and data. Then add SAP AI Core as an existing service.', a: [['cds add xsuaa,mta && npm install', sp => run(sp, 'cds add xsuaa,mta && npm install')], ['Add aicore to mta.yaml', sp => pickProject(sp, 'Add aicore to mta.yaml', root => { BAS.ragSnippet(sp, root, 'mta'); toast('aicore added to mta.yaml'); })]] },
      { t: 'Build and deploy', d: '<code>mbt build</code>, then <code>cf deploy</code> the archive. The HDI deployer keeps tables that did not change, so the document chunks stay. The archive of the app holds the folder <code>srv</code> and the compiled model, but not <code>db/docs</code>: <b>loadDocuments</b> finds its files only in your project, so load the documents before you deploy.', a: [['mbt build', sp => run(sp, 'mbt build')], ['cf deploy', sp => pickProject(sp, 'Deploy', root => { const a = Object.keys(sp.mtar || {}).filter(p => p.startsWith(root + '/')).pop(); if (!a) { toast('Run mbt build first'); return; } BAS.termRun(sp, 'cf deploy ' + a.replace(root + '/', ''), root); })]] },
      { t: 'Call the deployed app', d: 'Create a service key of the XSUAA instance, get a token (<code>curl -X POST &lt;url&gt;/oauth/token -u "&lt;clientid&gt;:&lt;clientsecret&gt;" -d grant_type=client_credentials</code>) and call <code>https://&lt;app route&gt;/odata/v4/rag/ask(question=\'...\')</code> with <code>-H "Authorization: Bearer &lt;token&gt;"</code>. The app route is shown by <code>cf apps</code>.', a: [['cf apps', sp => run(sp, 'cf apps')]] },
    ] },
    { id: 'deploy', title: 'Deploy a CAP project to Cloud Foundry', desc: 'Add SAP HANA Cloud, XSUAA and an MTA descriptor, build the archive and deploy it.', steps: [
      { t: 'Add deployment configuration', d: '<code>cds add hana,xsuaa,mta</code> adds @cap-js/hana and @sap/xssec, xs-security.json and mta.yaml with an HDI container and an XSUAA instance. Run <code>npm install</code> afterwards.', a: [['cds add hana,xsuaa,mta', sp => run(sp, 'cds add hana,xsuaa,mta && npm install')]] },
      { t: 'Bind SAP AI Core in mta.yaml', d: 'The deployed app needs the AI Core binding too. Add the existing instance as a resource and require it in the srv module:<pre>  - name: aicore\n    type: org.cloudfoundry.existing-service\n    parameters:\n      service-name: aicore</pre>and under the srv module <code>requires: - name: aicore</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = root + '/mta.yaml'; if (!FS.isFile(sp, f)) { toast('Run cds add mta first'); return; } let y = sp.fs[f]; if (/service-name:\s*aicore/.test(y)) { toast('aicore is already in mta.yaml'); BAS.openFile(sp, f); return; } y = y.replace(/(\n  - name: [\w-]+-srv[\s\S]*?\n    requires:\n)/, '$1      - name: aicore\n'); y = y.replace(/\nresources:\n/, '\nresources:\n  - name: aicore\n    type: org.cloudfoundry.existing-service\n    parameters:\n      service-name: aicore\n'); FS.write(sp, f, y); save(); BAS.openFile(sp, f); toast('Snippet inserted'); })]] },
      { t: 'Build the MTA archive', d: '<code>mbt build</code> runs npm ci and cds build --production and writes mta_archives/&lt;id&gt;_&lt;version&gt;.mtar.', a: [['mbt build', sp => run(sp, 'mbt build')]] },
      { t: 'Deploy', d: 'Log in and target the space (Cloud Foundry view), then deploy the archive. The MultiApps plugin creates the services and apps; see them in the cockpit under Cloud Foundry › Spaces.', a: [['Log in to Cloud Foundry', sp => { sp.ui.side = 'cf'; save(); render(); }], ['cf deploy', sp => pickProject(sp, 'Deploy', root => { const a = Object.keys(sp.mtar || {}).filter(p => p.startsWith(root + '/') && FS.isFile(sp, p)).pop(); if (!a) { toast('Build the MTA archive first'); return; } BAS.termRun(sp, `cf deploy ${a.replace(root + '/', '')}`, root); })]] },
      { t: 'Call the deployed service', d: 'With XSUAA, the service needs a JWT. Create a service key of the XSUAA instance (<code>cf create-service-key &lt;app&gt;-auth key</code>, <code>cf service-key &lt;app&gt;-auth key</code>), get a token with the client credentials (<code>curl -X POST &lt;url&gt;/oauth/token -u "&lt;clientid&gt;:&lt;clientsecret&gt;" -d grant_type=client_credentials</code>) and send it as <code>Authorization: Bearer &lt;token&gt;</code>.', a: [] },
    ] },
  ];
  BAS.guideView = (sp, tb) => {
    const g = BAS.GUIDES.find(x => x.id === tb.g) || BAS.GUIDES[0]; tb.done = tb.done || {};
    return `<div class="bx-guide"><div class="bx-gl">${BAS.GUIDES.map(x => `<a class="${x === g ? 'on' : ''}" data-cb="${cb(() => { tb.g = x.id; save(); render(); })}">${esc(x.title)}</a>`).join('')}</div>
      <div class="bx-gb"><h1>${esc(g.title)}</h1><p class="muted">${esc(g.desc)}</p>${g.steps.map((s, i) => `<div class="bx-gs ${tb.done[g.id + i] ? 'done' : ''}"><div class="bx-gn">${tb.done[g.id + i] ? '<ui5-icon name="accept"></ui5-icon>' : i + 1}</div><div><h3>${esc(s.t)}</h3><div class="bx-gd">${s.d}</div><div class="bx-ga">${s.a.map(([l, fn]) => `<ui5-button data-cb="${cb(() => { tb.done[g.id + i] = true; save(); fn(sp); })}">${esc(l)}</ui5-button>`).join('')}<ui5-checkbox text="Done" ${tb.done[g.id + i] ? 'checked' : ''} data-cb="${cb(() => { tb.done[g.id + i] = !tb.done[g.id + i]; save(); render(); })}"></ui5-checkbox></div></div></div>`).join('')}</div></div>`;
  };
})();
