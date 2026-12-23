/* Practice challenges, track "Grounding and RAG" of the plan "SAP GenAI developer plan for MyBTP": K1 to K6.
   K1 (pipeline over an S3 bucket), K2 (collection through the Vector API) and K3 (metadata filter) are in area 'orch',
   K4 (vectors and similarity search in SQL) in 'hana', K5 (own RAG service) and K6 (own RAG or grounding module) in 'capagents'.
   All of them use the same small world: Acme's robots RX-200 and RX-500. Checks read the state (bucket, secrets, data
   repositories, SAP HANA Cloud tables, project files) and the events 'gr-search' (document searches), 'orch-api'
   (orchestration calls with the chunks they retrieved), 'hana-sql' (SQL console) and 'cap-req' (requests to a CAP service).
   Sources: SAP Help generative AI hub guide (Grounding, Create a Pipeline with AWS S3, Manually Restart a Document Grounding
   Pipeline, Vector Search, Retrieval Search, Using the Grounding Module), SAP HANA Cloud vector engine guide, capire
   (vector embeddings) and the SAP Cloud SDK for AI documentation (document grounding). */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const J = o => JSON.stringify(o, null, 2);
  const LPH = h => '#/launchpad/' + h; const API = '#/api-client'; const BASD = '#/bas/manager'; const RG = L.rgG;
  const book = (f, t) => ({ t, url: `https://kiaanwankhede.github.io/MyNotes/#sap-ai-${f}` });
  const BOOK_GR = book('tutorial-rag-grounding-genai-hub', 'SAP AI book: RAG and grounding in the generative AI hub');
  const BOOK_HANA = book('tutorial-ai-core-genai-hana-vector', 'SAP AI book: RAG with the SAP HANA Cloud vector engine');
  const A = () => S.ai || {}; const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`;
  const rgOk = () => (A().rgs || []).some(r => r.id === RG && r.grounding);
  const orchRunning = rg => (A().deployments || []).some(d => d.rg === rg && d.status === 'RUNNING' && ((A().configs || []).find(c => c.id === d.config) || {}).scenario === 'orchestration');

  /* ===================== K1: pipeline over an S3 bucket ===================== */
  const DIR = 'service-manuals';
  const FILES = {
    [`${DIR}/rx-200-manual.txt`]: `RX-200 picking robot, operating manual

Start-up: Press the green button for three seconds. The RX-200 drives to its charging station and checks its sensors.

Charging: The RX-200 charges for 90 minutes. A full battery lasts 6 hours.

Emergency stop: Press the red button on the RX-200. To start again, turn the red button to the right and press the green button.

Cleaning: Wipe the camera of the RX-200 with a dry cloth every week. Do not use alcohol.
`,
    [`${DIR}/rx-500-manual.txt`]: `RX-500 pallet robot, operating manual

Start-up: Switch the RX-500 on with the key. Wait until the blue light stops flashing before you load a pallet.

Charging: The RX-500 charges overnight for 5 hours. A full battery lasts 10 hours.

Emergency stop: The RX-500 stops when a person comes closer than one meter. Check the area, then reset it with code F7.

Error codes: E12 means that the lifting fork is blocked. Remove the load by hand and start the robot again.

Maintenance: Change the oil of the lifting fork after 500 operating hours.
`,
    'internal/price-list-2027.txt': `Internal price list 2027, for sales managers only

RX-200: list price 18,500 EUR, lowest price after discount 15,900 EUR.

RX-500: list price 64,000 EUR, lowest price after discount 55,000 EUR.
`,
  };
  const NEXT = { [`${DIR}/rx-700-manual.txt`]: `RX-700 forklift robot, operating manual

Start-up: Log on with your badge. The RX-700 needs two minutes until all cameras are ready.

Emergency stop: Say "stop" or press the red button. A technician has to release the RX-700 with the service key.
` };
  const inBucket = f => !!(window.AIC && AIC.os) && Object.keys(f).every(k => AIC.os.get(L.bucket, k));
  const put = f => { if (!(window.AIC && AIC.os)) return; Object.entries(f).forEach(([k, t]) => { AIC.os.put(L.bucket, k, t); PR.emit('s3-put', { bucket: L.bucket, key: k, via: 'practice' }); }); toast(`Uploaded ${Object.keys(f).length} file(s) to s3://${L.bucket}/`); PR.forceDraw && PR.forceDraw(); };
  window.PR_K1_PUT = next => put(next ? NEXT : FILES);
  const base = k => k.split('/').pop(); const MANUALS = Object.keys(FILES).filter(k => k.startsWith(DIR + '/')).map(base); const NEWDOC = base(Object.keys(NEXT)[0]);
  const s3Secret = () => (A().genericSecrets || []).some(g => g.rg === RG && g.grounding && g.repoType === 'S3' && g.bucket === L.bucket);
  const pipes = x => x.added('repo').filter(r => r.rg === RG && r.store === 'S3' && r.status === 'FINISHED' && MANUALS.every(n => (r.docs || []).includes(n)) && !(r.docs || []).some(n => ![...MANUALS, NEWDOC].includes(n)));
  const chunksIn = n => { const r = (A().repos || []).filter(y => y.chunks && y.chunks[n]).pop(); return r ? r.chunks[n].length : 0; };
  const Q1 = 'How do I reset the RX-500 after an emergency stop?';
  const SECRET = { access_key_id: L.awsKey, secret_access_key: L.awsSecret, bucket: L.bucket, host: 's3-eu-central-1.amazonaws.com', region: 'eu-central-1', url: 'https://s3-eu-central-1.amazonaws.com', username: '', authentication: 'NoAuthentication', description: 'Service manuals of the robots', type: 'HTTP', proxyType: 'Internet' };
  PR.chal('chal-gr-pipeline', { area: 'orch', title: 'K1 · A grounding pipeline over your S3 bucket', level: 'Intermediate', book: BOOK_GR, mins: 30, go: LPH('grounding'),
    goal: `Acme's service technicians will ask an assistant about two robots. The manuals are in the S3 bucket ${m(L.bucket)}, right next to an internal price list. Build a grounding pipeline that reads the manuals and never sees the price list, find a paragraph with a documents search, and bring in a third manual later.`,
    about: `The files in the bucket:<ul>${Object.keys(FILES).map(k => `<li>${code(k)}</li>`).join('')}</ul>A pipeline cuts every document into chunks, turns each chunk into a vector and stores both. The grounding module searches these vectors later. Grounding doesn't know what is confidential: whatever is in a data repository can end up in an answer.`,
    use: [['Resource group', `${m(RG)} with the label ${m('document-grounding')} = ${m('true')}`], ['S3 bucket', `${m(L.bucket)}, folders ${m(DIR)} and ${m('internal')}`], ['Generic secret', `${m('aws-credentials-1')} in ${m(RG)} (use it again if it exists)`], ['Search question', code(Q1)]],
    hints: ['Follow the data: bucket, secret, pipeline. Grounding Management offers a secret only when it has the two grounding labels. Which folder is read is a setting of the pipeline, not of the secret.',
      `Secret: SAP AI Core Administration › <b>Generic Secrets</b> › Add, labels ${code('document-grounding')} = ${code('true')} and ${code('documentRepositoryType')} = ${code('S3')}. Pipeline: Generative AI Hub › <b>Grounding Management</b> › Create, type S3, your secret, and ${code(DIR)} under Include Paths. Search: <b>Run Search</b> on the page of the data repository. A new file comes in with the <b>Sync</b> button there.`,
      `The secret as JSON:${pre(J(SECRET))}Then Grounding Management › Create: Document Store Type <b>S3</b>, secret ${code('aws-credentials-1')}, Include Paths ${code(DIR)}, Create. Wait for the status Completed and open the data repository: two documents. If ${code('price-list-2027.txt')} is among them, delete the repository and create it again with the include path. Run Search: query ${code(Q1)}, Run.`],
    steps: [
      { t: 'A resource group that allows grounding', d: `${m(RG)} with the label ${code('document-grounding')} = ${code('true')}, selected in the header of SAP AI Launchpad. Other resource groups can't use grounding.`, go: LPH('rgs'), ok: () => rgOk() },
      { t: 'The files are in the bucket', d: `${link('PR_K1_PUT()', 'Put the three files into the bucket')}, or copy your own versions with ${code('aws s3 cp')} in a terminal of ${m(L.devSpace)}.`, go: LPH('generic'), ok: () => inBucket(FILES) },
      { t: 'A secret opens the bucket for grounding', d: `A generic secret in ${m(RG)} with the keys of the bucket and both grounding labels.`, go: LPH('generic'), ok: s3Secret },
      { t: 'The pipeline holds the two manuals and nothing else', d: 'A new data repository of the type S3 with the status Completed. The price list is not among its documents.', go: LPH('grounding'), ok: x => pipes(x).length > 0 },
      { t: 'How the manual was cut', d: `Open the data repository and select ${code('rx-500-manual.txt')}.`, go: LPH('grounding'),
        ask: `Into how many chunks did the pipeline cut ${code('rx-500-manual.txt')}?`, askph: 'a number', answer: v => { const n = chunksIn('rx-500-manual.txt'); return !n ? 'Create the pipeline first: the number is on the page of the data repository.' : parseInt(v, 10) === n || 'Look at the tab Chunks of the document: the number is in brackets.'; },
        why: () => 'The title and every paragraph became a chunk of their own. A search returns chunks, not documents, so a paragraph has to make sense when it is read alone. The real service also cuts long paragraphs.' },
      { t: 'The search finds the right paragraph', d: `Run a documents search in your data repository:${pre(Q1)}The first hit has to be the emergency stop of the RX-500, not the one of the RX-200.`, go: LPH('grounding/search'),
        ok: x => { const ids = pipes(x).map(r => r.id); return x.did('gr-search', e => e.rg === RG && e.f.some(f => f.r.includes('*') || f.r.some(id => ids.includes(id))) && (e.hits[0] || {}).d === 'rx-500-manual.txt' && /^Emergency stop/.test(e.hits[0].c[0] || '')); } },
      { t: 'A third manual comes in', d: `${link('PR_K1_PUT(1)', `Put ${NEWDOC} into the folder`)}. SAP reads the bucket once a day. Don't wait: start the pipeline yourself, then open the synchronizations and see which document was added.`, go: LPH('grounding'),
        ok: x => pipes(x).some(r => r.docs.includes(NEWDOC) && (r.syncs || []).length > 1) }] });

  /* ===================== K2: your own collection through the Vector API ===================== */
  const COL = 'robot-parts'; const Q2 = 'How long does the robot run on one battery charge?';
  const md = (key, ...value) => ({ key, value }); const ck = (content, i) => ({ content, metadata: [md('index', String(i + 1))] });
  const PARTS = [
    { product: 'RX-200', source: 'rx-200-data-sheet', texts: ['One battery charge lasts 6 hours. Charging takes 90 minutes.', 'The gripper lifts up to 2 kg.'] },
    { product: 'RX-500', source: 'rx-500-data-sheet', texts: ['One battery charge lasts 10 hours. Charging takes 5 hours.', 'The gripper lifts up to 12 kg.'] },
    { product: '', source: 'safety-sheet', texts: ['Switch the robot off before you open the battery cover.', 'Keep a distance of two meters while the gripper moves.'] }];
  const DOCS = { documents: PARTS.map(p => ({ metadata: [...(p.product ? [md('product', p.product)] : []), md('source', p.source)], chunks: p.texts.map(ck) })) };
  const NEWCOL = { title: COL, embeddingConfig: { modelName: 'text-embedding-3-large' }, metadata: [md('purpose', 'service')] };
  const meta = (d, k) => [].concat(((d.metadata || []).find(y => y.key === k) || {}).value || [])[0] || '';
  const cols = () => (A().repos || []).filter(r => r.vector && r.rg === RG && r.title === COL);
  const full = r => ['RX-200', 'RX-500'].every(p => r.vdocs.some(d => meta(d, 'product') === p && meta(d, 'source') && d.chunks.length > 1)) && r.vdocs.some(d => !meta(d, 'product') && meta(d, 'source'));
  // the finished collection for a learner who starts with K3 or K6
  window.PR_K2_SEED = () => { if (!rgOk()) { toast(`Create the resource group ${RG} with the label document-grounding = true first (challenge K1)`); return; } if (!cols().some(full)) AIC.addDocs(AIC.collection(RG, NEWCOL), DOCS.documents); save(); toast(`The collection ${COL} is in ${RG}`); PR.forceDraw && PR.forceDraw(); };
  const VEC = q => ({ query: q, filters: [{ id: 'f1', collectionIds: ['<COLLECTION_ID>'], configuration: { maxChunkCount: 3 }, collectionMetadata: [], documentMetadata: [], chunkMetadata: [] }] });
  const KEYROWS = [['Service key', `${m(L.aicoreKey)}, for <b>Fill from a service key</b> in the environment ${m('mybtp-practice')}`], ['Resource group', `${m(RG)} with the label ${m('document-grounding')} = ${m('true')} (the environment already uses it)`]];
  PR.chal('chal-gr-vector', { area: 'orch', title: 'K2 · Your own collection through the Vector API', level: 'Intermediate', book: BOOK_GR, mins: 25, go: API,
    goal: `The technical data of the robots comes from a product database, not from files. Store it as the collection ${m(COL)} through the Vector API: three documents, with metadata that says which robot and which source a text belongs to. Then search the collection.`,
    about: `The six texts:<ul>${PARTS.map(p => `<li>${p.product ? `product ${code(p.product)}, ` : 'no product, for all robots, '}source ${code(p.source)}:<br>${p.texts.map(esc).join('<br>')}</li>`).join('')}</ul>With the Vector API you decide what a chunk is. The service only makes the vectors and stores them. Nobody refreshes a collection for you: when the data changes, your program sends it again.`,
    use: [...KEYROWS, ['Collection', m(COL)], ['Metadata keys', `${m('product')} and ${m('source')}, on the documents`]],
    hints: ['Two calls build it: one creates the empty collection, one sends the documents with their chunks. Metadata belongs to a document; the chunks hold the texts.',
      `API Client › <b>Import the SAP AI Core sample collection</b>, environment ${code('mybtp-practice')} filled from your service key, then ${code('get_token')}. In ${code('06_vector')} change and send ${code('create_collections')}, ${code('create_documents')} and ${code('search')}. The ID of the collection replaces ${code('<COLLECTION_ID>')}.`,
      `${code('create_collections')}:${pre(J(NEWCOL))}${code('create_documents')}:${pre(J(DOCS))}${code('search')}:${pre(J(VEC(Q2)))}`],
    steps: [
      { t: `The collection ${COL} exists`, d: `${code('POST /v2/lm/document-grounding/vector/collections')} with the title ${code(COL)}. The answer is 202 with an empty body.`, go: API, ok: x => x.added('repo').some(r => cols().includes(r)) },
      { t: 'Find its ID', d: 'The next request needs the ID of the collection, and the body of the answer is empty.', go: API,
        ask: 'Which response header leads to the ID?', askph: 'the name of the header', answer: v => /^\s*location\s*:?\s*$/i.test(v) || 'Open the tab Headers of the response of create_collections.',
        why: () => `${code('location')} ends with ${code('/vector/collections/<ID>/creationStatus')}. Creating a collection takes a moment, so the service answers at once and tells you where to ask for the status.` },
      { t: 'Three documents with metadata', d: `One document per robot with the metadata ${code('product')} and ${code('source')}, and the safety sheet with ${code('source')} only.`, go: API, ok: () => cols().some(full) },
      { t: 'A search returns both robots', d: `Search the collection:${pre(Q2)}`, go: API, ok: x => x.did('gr-search', e => /vector|retrieval/.test(e.api) && e.rg === RG && ['RX-200', 'RX-500'].every(p => e.hits.some(h => (h.m || {}).product === p && /battery charge lasts/.test(h.c[0])))) },
      { t: 'Tell the two answers apart', d: 'Read the hits. The two battery texts look almost the same.', go: API,
        ask: 'Which metadata key says which robot a text belongs to?', askph: 'the key', answer: v => /^\s*"?product"?\s*$/i.test(v) || (/source/i.test(v) ? 'The source names a data sheet. One key names the robot itself.' : 'Look at the metadata of the documents in the search result.'),
        why: () => `${code('product')}. The texts never name their robot, so no search can prefer the right one, however good the question is. The metadata can, and that is challenge K3.` },
      { t: 'Extra: the same search across all repositories', d: `${code('07_retrieval › retrieval_vector')} searches pipelines and collections together, with ${code('dataRepositories')} set to ${code('["*"]')}. The grounding module uses this search.`, go: API, optional: true,
        ok: x => x.did('gr-search', e => e.api === 'retrieval' && e.rg === RG && e.f.some(f => f.r.includes('*')) && e.hits.length > 0) }] });

  /* ===================== K3: grounding with a metadata filter ===================== */
  const Q3 = 'How long does the RX-500 run on one battery charge?', Q3B = 'What must I do before I open the battery cover?';
  const ASK = (extra, params, sys) => ({ config: { modules: {
    prompt_templating: { model: { name: 'gpt-4o-mini' }, prompt: { template: [{ role: 'system', content: sys || 'Answer only from the context. If the context does not hold the answer, say that you do not know.' }, { role: 'user', content: 'Context: {{?context}}\nQuestion: {{?question}}' }] } },
    grounding: { type: 'document_grounding_service', config: Object.assign({ filters: [Object.assign({ id: 'robots', data_repository_type: 'vector', data_repositories: ['<COLLECTION_ID>'], search_config: { max_chunk_count: 3 } }, extra ? { document_metadata: [extra] } : {})], placeholders: { input: ['question'], output: 'context' } }, params ? { metadata_params: params } : {}) } } },
    placeholder_values: { question: Q3 } });
  const ONLY = { key: 'product', value: ['RX-500'] }; const LOOSE = Object.assign({}, ONLY, { select_mode: ['ignoreIfKeyAbsent'] });
  const CITE = 'Answer only from the context and name the source of every fact. If the context does not hold the answer, say that you do not know.';
  const grounded = x => { const ids = cols().map(r => r.id); return x.evs('orch-api').filter(e => e.gr && e.rg === RG && e.gr.f.some(f => f.r.includes('*') || f.r.some(id => ids.includes(id)))); };
  const prods = e => e.gr.c.map(c => (c.m || {}).product || ''); const cond = e => e.gr.f.flatMap(f => f.d || []).find(d => d.key === 'product' && [].concat(d.value).includes('RX-500'));
  const loose = d => [].concat((d || {}).select_mode || []).includes('ignoreIfKeyAbsent');
  PR.chal('chal-gr-filter', { area: 'orch', title: 'K3 · Answer for one robot only', level: 'Advanced', book: BOOK_GR, mins: 30, go: API,
    goal: `A technician stands in front of an RX-500 and asks how long the battery lasts. The collection ${m(COL)} holds the facts of two robots. Ground the answer on the facts of the RX-500 only, let the general safety rules in as well, and make the answer name its source.`,
    about: `The questions:${pre(Q3)}${pre(Q3B)}The grounding module of the orchestration API takes filters on the metadata of the data repository, the document and the chunk. SAP AI Launchpad doesn't offer them in the orchestration editor, so this challenge uses the API.`,
    use: [...KEYROWS, ['Orchestration deployment', `a running one in ${m(RG)}`], ['Collection', `${m(COL)} (from K2)`], ['Request', m('05_orchestration › completion_v2')]],
    hints: [`The filter belongs to the search, not to the prompt: an entry of ${code('filters')} can carry ${code('document_metadata')}. Look into ${code('intermediate_results.grounding')} after every call and see which texts the model got.`,
      `Send ${code('completion_v2')} with a ${code('grounding')} module: ${code('data_repositories')} holds the ID of the collection, ${code('placeholders')} say which variable is the question and which one receives the texts. Then add ${code('document_metadata')}, then ${code('select_mode')}, then ${code('metadata_params')} next to ${code('filters')}.`,
      `Without a filter:${pre(J(ASK()))}With the filter, add this to the entry in ${code('filters')}:${pre('"document_metadata": ' + J([ONLY]))}With the safety rules (question: ${code(Q3B)}):${pre('"document_metadata": ' + J([LOOSE]))}With the source, add this next to ${code('filters')}:${pre('"metadata_params": ["source"]')}and ask for it in the system message:${pre(CITE)}`],
    steps: [
      { t: `The collection and a deployment are in ${RG}`, d: `The collection ${m(COL)} from K2 (skipped it? ${link('PR_K2_SEED()', 'Put the finished collection there')}) and a running orchestration deployment in the same resource group. If you deploy it now, fill the environment from the service key again: that sets ${code('orchestration_service_url')}.`, go: LPH('deployments'), ok: () => cols().some(full) && orchRunning(RG) },
      { t: 'Without a filter the model reads about both robots', d: `Ground the first question on the collection. It names the RX-500, and still the texts of both robots arrive.`, go: API, ok: x => grounded(x).some(e => !e.gr.f.some(f => (f.d || []).length) && ['RX-200', 'RX-500'].every(p => prods(e).includes(p))) },
      { t: 'What did the model have to choose from?', d: `Look at ${code('intermediate_results › grounding › data › grounding_result')} of that answer.`, go: API,
        ask: 'How many different battery times are in the context?', askph: 'a number', answer: v => /^\s*(?:2|two)\b/i.test(v) || 'Count the sentences "One battery charge lasts … hours" in grounding_result.',
        why: () => 'Two: 6 hours and 10 hours, and no text says which robot it means. The best the model can do is repeat both or guess. A better prompt doesn\'t repair a context that is wrong.' },
      { t: 'With the filter the answer is 10 hours', d: `Only documents with ${code('product')} = ${code('RX-500')} may reach the model.`, go: API,
        ok: x => grounded(x).some(e => cond(e) && prods(e).length && prods(e).every(p => p === 'RX-500') && /10 hours/.test(e.answer) && !/6 hours/.test(e.answer)) },
      { t: 'The safety rules may come in, too', d: `The safety sheet has no ${code('product')}, so the filter shuts it out. Ask the second question and let documents without this key pass, but still no texts of the RX-200.`, go: API,
        ok: x => grounded(x).some(e => loose(cond(e)) && prods(e).includes('') && !prods(e).includes('RX-200') && /switch(?:ed)?\b.*\boff/i.test(e.answer)) },
      { t: 'The answer names its source', d: `Hand the metadata ${code('source')} to the prompt together with the texts, and tell the model to name it.`, go: API,
        ok: x => grounded(x).some(e => (e.gr.p || []).some(p => p === 'source' || p === '*') && /rx-500-data-sheet|safety-sheet/.test(e.answer)) }] });

  /* ===================== K4: vectors and similarity search in SQL ===================== */
  const T = 'TICKET_KB', MODEL = 'SAP_NEB.20240715'; const Q4 = 'My notebook shows nothing on the display after I switch it on';
  const TICKETS = [['Laptop does not start, the screen stays black', 'Hold the power button for 30 seconds, then connect the charger.'], ['Printer on floor 3 prints empty pages', 'Replace the toner and print a test page.'], ['Password expired, sign-in to SAP fails', 'Reset the password in the identity portal.'],
    ['Outlook does not send mails with large files', 'Put the file on the team drive and send a link.'], ['VPN connection breaks every ten minutes', 'Update the VPN client to version 7.2.'], ['Meeting room camera is not found', 'Unplug the camera and plug it into the left port.']];
  const DATA = `CREATE TABLE ${T} (ID INTEGER PRIMARY KEY, PROBLEM NVARCHAR(200), SOLUTION NVARCHAR(300));\n${TICKETS.map(([p, s], i) => `INSERT INTO ${T} VALUES (${i + 1}, '${p}', '${s}');`).join('\n')}`;
  const VSQL = `ALTER TABLE ${T} ADD (EMB REAL_VECTOR(768));\nUPDATE ${T} SET EMB = VECTOR_EMBEDDING(PROBLEM, 'DOCUMENT', '${MODEL}');`;
  const SSQL = `SELECT TOP 3 PROBLEM, SOLUTION,\n  COSINE_SIMILARITY(EMB, VECTOR_EMBEDDING('${Q4}', 'QUERY', '${MODEL}')) AS SCORE\nFROM ${T}\nORDER BY SCORE DESC;`;
  const hana = () => (window.HC || typeof HC !== 'undefined') && HC.ensure().insts.find(i => i.name === L.hanaInst);
  const kb = () => { const i = hana(); if (!i) return null; const db = HC.db(i); const sc = Object.values(db.schemas).find(s => s.tables[T]); return sc ? { t: sc.tables[T], db } : null; };
  const vecCol = t => t.cols.findIndex(c => /VECTOR/.test(c.type)); const sqls = (x, f) => x.did('hana-sql', e => e.inst === L.hanaInst && e.st.some(q => q.ok && f(q)));
  PR.chal('chal-hana-vector', { area: 'hana', title: 'K4 · Find similar tickets with SQL', level: 'Intermediate', book: BOOK_HANA, mins: 25, go: '#/hana-cloud/instances',
    goal: `Acme's help desk wants to find old tickets that describe the same problem in other words. A search for words fails: a user writes "notebook", the old ticket says "laptop". Store the tickets in the table ${m(T)}, let SAP HANA Cloud turn them into vectors, and find the right one by its meaning. No program, only SQL.`,
    about: `Six solved tickets:${pre(DATA)}The new ticket:${pre(Q4)}SAP HANA Cloud brings its own embedding models. They belong to the feature Natural Language Processing (NLP), which is switched off when an instance is created.`,
    use: [['SAP HANA Cloud', `instance ${m(L.hanaInst)} (subaccount ${esc(L.aidev)}), user ${m(L.hanaUser)}, password ${m(L.hanaPwd)}`], ['Tool', 'SAP HANA Cloud Central › Open › SAP HANA Database Explorer › Open SQL Console'], ['Table', m(T)], ['Embedding model', m(MODEL)]],
    hints: [`One function turns a text into a vector, another one compares two vectors. The tickets are embedded as ${code('DOCUMENT')}, the question as ${code('QUERY')}, both with the same model.`,
      `NLP: SAP HANA Cloud Central › ${m(L.hanaInst)} › Manage Configuration › Additional Features. In the SQL console: a column of the type ${code('REAL_VECTOR(768)')}, filled with ${code("VECTOR_EMBEDDING(text, 'DOCUMENT', model)")}. Search: ${code('ORDER BY COSINE_SIMILARITY(…) DESC')} with ${code('TOP 3')}.`,
      `The word search:${pre(`SELECT * FROM ${T} WHERE PROBLEM LIKE '%notebook%';`)}The vectors:${pre(VSQL)}Their size:${pre(`SELECT ID, CARDINALITY(EMB) FROM ${T};`)}The search by meaning:${pre(SSQL)}`],
    steps: [
      { t: `Six tickets in ${T}`, d: `Run the statements from the background box in the SQL console of ${m(L.hanaInst)}.`, go: '#/hana-dbx', ok: () => { const k = kb(); return !!k && k.t.rows.length >= 6; } },
      { t: 'The search for a word finds nothing', d: `Look for the word ${code('notebook')} with ${code('LIKE')}. The result is empty, although ticket 1 describes this very problem.`, go: '#/hana-dbx', ok: x => sqls(x, q => /\bLIKE\b/i.test(q.sql) && /notebook/i.test(q.sql) && new RegExp(T, 'i').test(q.sql) && q.n === 0) },
      { t: 'The database can make vectors', d: `Switch on Natural Language Processing for ${m(L.hanaInst)}. Without it, ${code('VECTOR_EMBEDDING')} answers "feature not supported".`, go: '#/hana-cloud/instances', ok: () => !!(hana() || {}).nlp },
      { t: 'Every ticket has a vector', d: `A vector column in ${m(T)}, filled by the database itself from the text of the problem.`, go: '#/hana-dbx', ok: () => { const k = kb(); if (!k) return false; const c = vecCol(k.t); return c >= 0 && k.t.rows.length >= 6 && k.t.rows.every(r => HSQL.isVec(r[c])); } },
      { t: 'How long is a vector?', d: `${code('CARDINALITY')} returns the number of values.`, go: '#/hana-dbx',
        ask: 'How many numbers describe one ticket?', askph: 'a number', answer: v => { const k = kb(); const c = k ? vecCol(k.t) : -1; const r = c >= 0 && k.t.rows.find(y => HSQL.isVec(y[c])); return !r ? 'Fill the vector column first.' : parseInt(String(v).replace(/[.,\s]/g, ''), 10) === HSQL.vDim(r[c]) || 'Run SELECT CARDINALITY(…) on the vector column.'; },
        why: () => `768 for every text, short or long, because the model fixes the size. ${code('text-embedding-3-large')} returns 3072. Vectors of two models can't be compared, so changing the model means embedding all tickets again.` },
      { t: 'The search by meaning finds ticket 1', d: `The three tickets closest to the new one, best match first. The first row is the laptop with the black screen.`, go: '#/hana-dbx',
        ok: x => sqls(x, q => /COSINE_SIMILARITY|L2DISTANCE/i.test(q.sql) && /VECTOR_EMBEDDING/i.test(q.sql) && /notebook/i.test(q.sql) && q.n > 0 && q.rows[0].some(v => /^Laptop does not start/.test(String(v)))) },
      { t: 'Extra: an index for many tickets', d: `Without an index the database compares the question with every row. ${code('CREATE HNSW VECTOR INDEX')} makes the search fast for millions of rows, at the price of an approximate result.`, go: '#/hana-dbx', optional: true, ok: () => { const k = kb(); return !!k && k.db.idx.some(i => i.table === T); } }] });

  /* ===================== K5: your own RAG service in CAP ===================== */
  const P = '/home/user/projects', PRJ = 'robot-help', ROOT = `${P}/${PRJ}`; const Q5 = 'How long does one battery charge last?', Q5B = 'What does the robot cost?';
  const ds = () => ((S.build || {}).devSpaces || []).find(s => s.name === L.devSpace) || ((S.build || {}).devSpaces || [])[0]; const files = re => { const sp = ds(); return sp ? Object.entries(sp.fs || {}).filter(([k]) => k.startsWith(ROOT + '/') && !/node_modules|\/gen\//.test(k) && re.test(k)).map(([, v]) => String(v)) : []; };
  const PJSON = `[\n${PARTS.filter(p => p.product).flatMap(p => p.texts.map(text => `  { "product": "${p.product}", "source": "${p.source}", "text": "${text}" }`)).join(',\n')}\n]`;
  const SCHEMA = `namespace robots;
using { cuid } from '@sap/cds/common';

entity Parts : cuid {
  product   : String(20);
  source    : String(100);
  text      : LargeString;
  embedding : Vector(1536);
}
`;
  const CDS = more => `using { robots } from '../db/schema';

service HelpService {
  type Answer {
    answer  : LargeString;
    sources : array of String;
  }

  action loadParts() returns Integer;
  action ask(product : String, question : String) returns Answer;${more ? '\n  action askGrounded(product : String, question : String) returns Answer;' : ''}
}
`;
  const JS1 = `const cds = require('@sap/cds');
const { OrchestrationClient, OrchestrationEmbeddingClient } = require('@sap-ai-sdk/orchestration');
const parts = require('../db/parts.json');

const embedder = new OrchestrationEmbeddingClient(
  { embeddings: { model: { name: 'text-embedding-3-small' } } },
  { resourceGroup: 'default' }
);
const template = [
  { role: 'system', content: 'Answer only from the context. If the context does not hold the answer, say that you do not know.' },
  { role: 'user', content: 'Context: {{?context}}\\nQuestion: {{?question}}' }
];
const chat = new OrchestrationClient(
  { promptTemplating: { model: { name: 'gpt-4o-mini' }, prompt: { template } } },
  { resourceGroup: 'default' }
);

module.exports = class HelpService extends cds.ApplicationService {
  init() {
    const Parts = 'robots.Parts';

    // text and vector go into SAP HANA Cloud together
    this.on('loadParts', async () => {
      const response = await embedder.embed({ input: parts.map(p => p.text), type: 'document' });
      const rows = response.getEmbeddings().map(e => ({ ...parts[e.index], embedding: JSON.stringify(e.embedding) }));
      await DELETE.from(Parts);
      await INSERT.into(Parts).entries(rows);
      return rows.length;
    });

    // SQL filters by product and sorts by similarity, the model writes the answer
    this.on('ask', async req => {
      const { product, question } = req.data;
      const response = await embedder.embed({ input: question, type: 'query' });
      const vector = JSON.stringify(response.getEmbeddings()[0].embedding);
      const found = await SELECT.from(Parts)
        .columns('source', 'text', \`cosine_similarity(embedding, to_real_vector('\${vector}')) as score\`)
        .where({ product })
        .orderBy('score desc')
        .limit(2);
      const context = found.map(f => f.text).join('\\n');
      const result = await chat.chatCompletion({ placeholderValues: { context, question } });
      return { answer: result.getContent(), sources: [...new Set(found.map(f => f.source))] };
    });
`;
  const JSEND = `
    return super.init();
  }
};
`;
  const CURL = (op, product, question) => `curl -X POST http://localhost:4004/odata/v4/help/${op} -H "Content-Type: application/json" -d '${JSON.stringify({ product, question })}'`;
  const SETUP = `cd ${P}\ncds init ${PRJ}\ncd ${PRJ}\nnpm add @sap-ai-sdk/orchestration\nnpm install`;
  const BIND = 'cf login -a https://api.cf.eu10-004.hana.ondemand.com --sso\ncds bind -2 aicore\ncds add hana\nnpm install\ncds deploy --to hana\ncds watch --profile hybrid';
  const LOAD = 'curl -X POST http://localhost:4004/odata/v4/help/loadParts -H "Content-Type: application/json" -d "{}"';
  const reqs = (x, op, f) => x.did('cap-req', e => e.root === ROOT && e.op === op && e.st === 200 && f(e)); const forP = p => e => new RegExp(`"${p}"`).test(e.body); const unknown = e => /do(?:n't| not) know|cannot answer|does not contain information|no information/i.test(e.res);
  const vectorsIn = () => { const inst = S.subaccounts.flatMap(sa => sa.insts || []).find(i => i.name === `${PRJ}-db` && i.schema); if (!inst || typeof HC === 'undefined') return 0; const hi = HC.inst(inst.hana); const sc = hi && HC.db(hi).schemas[inst.schema];
    return sc ? Math.max(0, ...Object.values(sc.tables).map(t => { const c = vecCol(t); return c < 0 ? 0 : t.rows.filter(r => HSQL.isVec(r[c])).length; })) : 0; };
  const CAPROWS = [['Project', m(ROOT)], ['Service', `${m('HelpService')} (${m('/odata/v4/help')}) with the actions ${m('loadParts')} and ${m('ask')}`], ['Bindings', `SAP AI Core ${m('aicore')} and the HDI container ${m(`${PRJ}-db`)} in the space ${m('dev')} of ${esc(L.aidev)}`], ['Models', `${m('text-embedding-3-small')} and ${m('gpt-4o-mini')}, resource group ${m('default')}`]];
  PR.chal('chal-cap-rag', { area: 'capagents', title: 'K5 · Build your own RAG service in CAP', level: 'Advanced', book: BOOK_HANA, mins: 60, go: BASD,
    goal: `Build the CAP project ${m(PRJ)}. Its ${m('HelpService')} has two actions. ${m('loadParts')} stores the robot data with vectors in SAP HANA Cloud. ${m('ask')} takes a product and a question, finds the matching texts of that product in SQL, and lets a model answer from them. Without facts it says that it doesn't know.`,
    about: `The data, for example as ${code('db/parts.json')}:${pre(PJSON)}The two questions:${pre(Q5)}${pre(Q5B)}Vectors need SAP HANA Cloud. In the local SQLite database ${code('cosine_similarity')} doesn't exist, so run the project with the profile ${code('hybrid')}.`,
    use: CAPROWS,
    hints: [`Two calls to SAP AI Core and one SELECT: embed the question, let SQL filter by product and sort by similarity, then send the texts with the question to the model.`,
      `Entity with ${code('embedding : Vector(1536)')}. ${code('OrchestrationEmbeddingClient')} makes the vectors, ${code('OrchestrationClient')} the answer, both from ${code('@sap-ai-sdk/orchestration')}. In the SELECT: ${code('.where({ product })')} and a column ${code("cosine_similarity(embedding, to_real_vector('…')) as score")}. Then ${code('cds bind -2 aicore')}, ${code('cds add hana')}, ${code('cds deploy --to hana')} and ${code('cds watch --profile hybrid')}.`,
      `Terminal of ${m(L.devSpace)}:${pre(SETUP)}${code('db/schema.cds')}:${pre(SCHEMA)}${code('srv/help-service.cds')}:${pre(CDS())}${code('srv/help-service.js')}:${pre(JS1 + JSEND)}Save the data as ${code('db/parts.json')}. Bind, deploy the table and start (the login asks for the passcode):${pre(BIND)}In a second terminal:${pre(LOAD)}${pre(CURL('ask', 'RX-500', Q5))}`],
    steps: [
      { t: 'The service has its two actions', d: `${code('loadParts()')} and ${code('ask(product, question)')} in a .cds file below ${code('srv')}.`, go: BASD, ok: () => files(/\/srv\/.*\.cds$/).some(t => /\baction\s+loadParts\s*\(/.test(t) && /\b(?:action|function)\s+ask\s*\(\s*product\s*:/.test(t)) },
      { t: 'The texts are in SAP HANA Cloud with their vectors', d: `${code('loadParts')} fills the table in the HDI container. Look at it in the SAP HANA Database Explorer if you like.`, go: BASD, ok: x => reqs(x, 'loadParts', e => e.hana && e.ai.some(a => a.k === 'embed')) && vectorsIn() >= 4 },
      { t: 'Each robot gets its own answer', d: `Ask the first question for both robots. The RX-200 runs 6 hours, the RX-500 runs 10 hours. The answer comes from the model, the texts come from SQL.`, go: BASD,
        ok: x => [['RX-200', /\b6 hours/, /10 hours/], ['RX-500', /10 hours/, /\b6 hours/]].every(([p, yes, no]) => reqs(x, 'ask', e => forP(p)(e) && e.hana && yes.test(e.res) && !no.test(e.res) && e.sql.some(q => /cosine_similarity|l2distance/i.test(q)) && e.ai.some(a => a.k !== 'embed' && /battery charge lasts/i.test(`${a.user || ''} ${a.sys || ''}`)))) },
      { t: 'No facts, no answer', d: `Ask the second question. The data has no prices, and the service must say so instead of making one up.`, go: BASD, ok: x => reqs(x, 'ask', e => /cost|price/i.test(e.body) && unknown(e)) },
      { t: 'Where is the wrong robot sorted out?', d: `Both robots have a sentence about the battery, and both fit the question equally well.`, go: BASD,
        ask: 'Which part of the SELECT keeps the other robot out: the columns, the where, the order or the limit?', askph: 'one word', answer: v => /\bwhere\b/i.test(v) || (/order|limit|score|similar/i.test(v) ? 'Similarity can\'t tell the robots apart: the two sentences are almost the same.' : 'Which part would you take out to get both robots?'),
        why: () => `The ${code('where')}. Hard facts such as product, plant, language or authorization belong into an SQL condition. Similarity only ranks what is left.` }] });

  /* ===================== K6: own RAG or the grounding module ===================== */
  const GR6 = (id) => `const { OrchestrationClient, OrchestrationEmbeddingClient, buildDocumentGroundingConfig } = require('@sap-ai-sdk/orchestration');

    // the grounding module searches the collection, no vectors in this service
    this.on('askGrounded', async req => {
      const { product, question } = req.data;
      const client = new OrchestrationClient({
        promptTemplating: { model: { name: 'gpt-4o-mini' }, prompt: { template } },
        grounding: buildDocumentGroundingConfig({
          placeholders: { input: ['question'], output: 'context' },
          filters: [{
            id: 'robots',
            data_repositories: ['${id}'],
            document_metadata: [{ key: 'product', value: [product] }]
          }]
        })
      }, { resourceGroup: '${RG}' });
      const result = await client.chatCompletion({ placeholderValues: { question } });
      return { answer: result.getContent(), sources: ['${COL}'] };
    });`;
  const [GIMP, GJS] = [GR6('<COLLECTION_ID>').split('\n\n')[0], GR6('<COLLECTION_ID>').split('\n\n').slice(1).join('\n\n')];
  const pickRag = (v, want) => { const g = /ground|modul|pipeline/i.test(v), o = /\bown\b|hana|cap\b|self/i.test(v); return g === o ? 'Answer with "grounding" or "own".' : (want === 'g' ? g : o); };
  PR.chal('chal-cap-compare', { area: 'capagents', title: 'K6 · Own RAG or the grounding module?', level: 'Advanced', book: BOOK_GR, mins: 35, go: BASD,
    goal: `Give the ${m('HelpService')} of ${m(PRJ)} a second way to the same answer: ${m('askGrounded')} leaves the search to the grounding module and the collection ${m(COL)}. Ask both the same questions, count what each of them does, and decide which one fits two new projects.`,
    about: `The questions:${pre(Q5)}${pre(Q5B)}<b>Own RAG</b>: you write the loading and the search, and the vectors lie next to your business data. <b>Grounding module</b>: SAP AI Core loads, embeds and searches, and your service sends one request.`,
    use: [...CAPROWS.slice(0, 1), ['Service', `${m('HelpService')} with a third action ${m('askGrounded')}`], CAPROWS[2], ['Collection', `${m(COL)} in ${m(RG)} (from K2)`], ['Orchestration deployment', `a running one in ${m(RG)}`]],
    hints: [`${code('askGrounded')} is shorter than ${code('ask')}: no embedding call, no SELECT. The product becomes a metadata filter, as in K3.`,
      `${code('buildDocumentGroundingConfig')} from ${code('@sap-ai-sdk/orchestration')} takes ${code('placeholders')} and ${code('filters')}. Create the client inside the handler, because the filter depends on the product, and give it the resource group ${code(RG)}. ID of the collection: SAP AI Launchpad › Grounding Management.`,
      `In ${code('srv/help-service.cds')} add ${pre('action askGrounded(product : String, question : String) returns Answer;')}In ${code('srv/help-service.js')} change the import:${pre(GIMP)}and add the handler in front of ${code('return super.init();')}, with the ID of your collection:${pre(GJS)}Then:${pre(CURL('askGrounded', 'RX-500', Q5))}`],
    steps: [
      { t: `The collection and a deployment are in ${RG}`, d: `The collection ${m(COL)} from K2 (skipped it? ${link('PR_K2_SEED()', 'Put the finished collection there')}) and a running orchestration deployment in the same resource group.`, go: LPH('grounding'), ok: () => cols().some(full) && orchRunning(RG) },
      { t: 'askGrounded gives the same answer', d: `Ask the first question for the RX-500: 10 hours, this time from the grounding module, with a filter on the product.`, go: BASD,
        ok: x => reqs(x, 'askGrounded', e => forP('RX-500')(e) && /10 hours/.test(e.res) && !/\b6 hours/.test(e.res) && e.ai.some(a => a.gr && a.gr.n > 0)) },
      { t: 'Neither of them guesses', d: 'Ask both the second question. Both have to say that they don\'t know.', go: BASD, ok: x => ['ask', 'askGrounded'].every(op => reqs(x, op, e => /cost|price/i.test(e.body) && unknown(e))) },
      { t: 'Count the requests', d: `The log of ${code('cds watch')} has one line ${code('[ai-sdk] POST …')} per request to SAP AI Core. Ask both actions once more and count.`, go: BASD,
        ask: `How many requests does ${code('ask')} send, and how many ${code('askGrounded')}?`, askph: 'two numbers, for example 3 and 3', answer: v => { const n = String(v).match(/\d+|one|two|three/gi) || []; const w = { one: 1, two: 2, three: 3 }; const [a, b] = n.map(y => w[y.toLowerCase()] || +y); return (a === 2 && b === 1) || (n.length < 2 ? 'Give two numbers: first ask, then askGrounded.' : 'Count the lines that start with [ai-sdk] POST for a single question.'); },
        why: () => 'Two and one. Your own search needs the vector of the question first (embedding), then the answer (completion). With the grounding module the orchestration service embeds and searches itself.' },
      { t: 'What happens when a fact changes?', d: `The RX-500 gets a bigger battery: 12 hours. You change ${code('db/parts.json')} and restart the server. Try it if you are not sure.`, go: BASD,
        ask: `Without another call of ${code('loadParts')}: does ${code('ask')} answer with the old or the new value?`, askph: 'old or new', answer: v => /\bold\b|\b10\b/i.test(v) || (/new|12/i.test(v) ? 'The answer comes from the table in SAP HANA Cloud, not from the file.' : 'Answer with old or new.'),
        why: () => 'The old one. Vectors and texts are a copy, and keeping it fresh is your job. The same is true for a collection of the Vector API. Only a pipeline does it for you: it reads its source again every day.' },
      { t: 'Project 1: policies in SharePoint', d: '400 policy documents lie in SharePoint and change every week. The assistant answers general questions about them. Nobody wants to write or run a program that loads them.', go: BASD,
        ask: 'Which way fits better: grounding or own?', askph: 'grounding or own', answer: v => pickRag(v, 'g') === true || (typeof pickRag(v, 'g') === 'string' ? pickRag(v, 'g') : 'Who would load the changed documents every week?'),
        why: () => 'The grounding module with a SharePoint pipeline: SAP reads the documents every day, cuts and embeds them, and there is no code to run.' },
      { t: 'Project 2: orders of the signed-in user', d: 'The assistant finds similar complaints, but only for orders that the signed-in user may see. Orders and authorizations are in the tables of your CAP application in SAP HANA Cloud.', go: BASD,
        ask: 'Which way fits better: grounding or own?', askph: 'grounding or own', answer: v => pickRag(v, 'o') === true || (typeof pickRag(v, 'o') === 'string' ? pickRag(v, 'o') : 'Where are the authorizations checked, and can the grounding module join your tables?'),
        why: () => 'Own RAG: one SELECT joins the vectors with orders and authorizations, so nobody gets a text that they may not see. The grounding module filters by metadata only.' }] });
  // the texts of the challenges, for the tests
  PR.K = { FILES, NEXT, Q1, Q2, Q3, Q3B, Q4, Q5, Q5B, NEWCOL, DOCS, VEC, ASK, ONLY, LOOSE, CITE, DATA, VSQL, SSQL, SCHEMA, CDS, JS1, JSEND, GIMP, GJS, PJSON, SETUP, BIND, LOAD, CURL, ROOT, COL };
})();
