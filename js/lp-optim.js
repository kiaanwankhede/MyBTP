/* SAP AI Launchpad: Optimizations (Runs, Artifacts, Metric Evaluators and Jobs tabs; run, job, artifact and metric details;
   Runs Comparison). The Create wizards (evaluation, prompt optimization, custom metric) are in lp-optim-wiz.js.
   Sources: SAP Help (AI Launchpad) "Optimizations", "View Evaluations", "View Evaluation Job Details", "View Evaluation Run Details",
   "Compare Runs", "View Prompt Optimization Run Details", "View Metric Details", "Add an Artifact for Optimizations" and their
   screenshots; SAP tutorials ai-core-genaihub-evaluation(-comprehensive) and ai-core-genaihub-prompt-optimization (system metrics
   table, screenshots of every wizard step, run details and comparison charts). */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui;
  const SC_E = 'genai-evaluations', SC_O = 'genai-optimizations';
  const EXEC = { evaluation: ['genai-evaluations', '2.2.2'], optimization: ['genai-optimizations', '1.0.3'] };
  // the judge of the system metrics: SAP validated them with GPT-4.1; when that model leaves the library, GPT-5.4 takes over
  const JUDGE = (m => ({ name: m.id, version: m.version, params: { temperature: 0, max_tokens: 1000 } }))(MODELS.find(x => x.id === 'gpt-4.1') || model('gpt-5.4'));
  const op = () => { const a = ai(); a.op = a.op || { artifacts: [], metrics: [], jobs: [], runs: [] }; return a.op; };
  const inRg = list => list.filter(x => x.rg === ai().rg);
  const runs = () => inRg(op().runs);
  const jobs = () => inRg(op().jobs);
  const arts = () => inRg(op().artifacts);
  const metrics = () => op().metrics.filter(m => !m.rg || m.rg === ai().rg);
  const runById = id => op().runs.find(r => r.id === id);
  const jobById = id => op().jobs.find(j => j.id === id);
  const artById = id => op().artifacts.find(x => x.id === id);
  const metById = id => op().metrics.find(m => m.id === id || (m.was && m.was === id));
  // a metric by its name or by "name:version"; without a version the newest one. sc: the scenario, because both have a BLEU and a ROUGE
  const verNum = v => String(v).split('.').reduce((p, x) => p * 1000 + (+x || 0), 0);
  const metByName = (n, v, sc) => {
    const x = /^(.+):(\d+\.\d+\.\d+)$/.exec(String(n || '')); if (x && !v) { n = x[1]; v = x[2]; }
    // first in the resource group that is open in AI Launchpad, then in the others: a job of the AI API can run there
    const same = m => m.name === n && (!v || m.version === v); const here = metrics().filter(same); const l = (here.length ? here : op().metrics.filter(same)).sort((a, b) => verNum(b.version) - verNum(a.version)); return l.find(m => m.scenario === (sc || SC_E)) || l[0];
  };
  // how a job names a metric: with the version when the custom metric has several
  const metKey = m => !m.system && op().metrics.filter(x => x.name === m.name && x.scenario === m.scenario && (x.rg || '') === (m.rg || '')).length > 1 ? `${m.name}:${m.version}` : m.name;
  const OF = () => U.op = U.op || { sel: [], open: {}, rf: { name: '', tk: '', tv: '' }, af: { type: 'dataset', scen: '' }, aq: '', jf: { status: '', id: '' }, jsel: [], mf: { scen: '', llm: false, comp: false, imp: false, sys: false, hide: false }, mq: '', cmp: null, jtab: 'overview', jcol: false, rcat: {} };
  const dt = iso => iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '-';
  const hid = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hid(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hex16 = () => Array.from({ length: 16 }, () => (Math.random() * 16 | 0).toString(16)).join('');
  const pct = x => `${(x * 100).toFixed(2)}%`;
  const mLabel = key => { const m = model(String(key).replace(':', '@')); return m.provider === '?' ? key : m.label; };
  const mTag = key => { const m = model(String(key).replace(':', '@')); return m.provider === '?' ? key : `${m.id}:${m.version}`; };
  const CR = [{ label: 'Generative AI', href: L('models') }, { label: 'Optimizations', href: L('optimizations') }];

  /* ---------- system-defined metric evaluators (tutorial table "Computed Metrics" / "model-as-a-judge metrics", wizard screenshots) ---------- */
  const RUB = (...rules) => rules.map((rule, i) => ({ rating: rules.length - i, rule })); // the best rating first
  const SYS = [
    ['BERT Score', '1.0.0', SC_E, 'Computed', true, ['reference'], 'BERTScore compares the response with the reference using contextual embeddings from a BERT model and reports precision, recall and F1. It rewards answers that mean the same thing even with different words.', 'num'],
    ['BLEU', '1.0.0', SC_E, 'Computed', true, ['reference'], 'BLEU (Bilingual Evaluation Understudy) evaluates machine-translated text quality by calculating n-gram precision between candidate and reference texts, with a brevity penalty for candidates that are shorter than the reference.', 'num'],
    ['ROUGE', '1.0.0', SC_E, 'Computed', true, ['reference'], 'ROUGE (Recall-Oriented Understudy for Gisting Evaluation) is a set of metrics for evaluating summarization and machine translation. It measures the overlap of n-grams and of the longest common subsequence between the response and the reference.', 'num'],
    ['JSON Schema Match', '1.0.0', SC_E, 'Computed', false, ['json_schema'], 'Validates the LLM-generated response against a predefined JSON schema and returns a boolean result.', 'bool'],
    ['Content Filter on Input', '1.0.0', SC_E, 'Computed', false, [], 'Boolean indicating whether the input content filter was invoked.', 'bool'],
    ['Content Filter on Output', '1.0.0', SC_E, 'Computed', false, [], 'Boolean indicating whether the output content filter was invoked.', 'bool'],
    ['Exact Match', '1.0.0', SC_E, 'Computed', true, ['reference'], 'Boolean indicating whether the output exactly matches the reference.', 'bool'],
    ['Language Match', '1.0.0', SC_E, 'Computed', false, ['language'], 'Returns true or false to indicate whether the text of the response is in the given language.', 'bool'],
    ['Pointwise Instruction Following', '1.0.0', SC_E, 'LLM-as-a-judge', false, [], "Evaluates the model's ability to follow the instructions provided in the user prompt. Scores range from 1 to 5, with 1 indicating no instruction following and 5 indicating that every instruction was followed.", 'cat', false,
      { task: 'You are an expert evaluator. Rate how well the AI response follows the instructions in the user prompt.', definition: 'Instruction following is the ability of the response to do everything the user prompt asks, in the requested format, without adding what was not asked.', criteria: 'Check each explicit instruction (task, format, length, language, style) and whether the response satisfies it.', rubric: RUB('Fully follows every instruction.', 'Follows the instructions with minor deviations.', 'Follows the main instruction but misses some.', 'Mostly ignores the instructions.', 'Does not follow the instructions at all.'), props: ['prompt', 'response'] }],
    ['Pointwise Correctness', '1.0.0', SC_E, 'LLM-as-a-judge', true, ['reference'], 'Evaluates whether an LLM response is correct, accurate, and factual using a user-provided reference, for both general and retrieval-augmented questions. Scores range from 1 to 5, with 5 meaning fully correct.', 'cat', false,
      { task: 'You are an expert evaluator. Compare the AI response with the reference answer and rate its correctness.', definition: 'A correct response states the same facts as the reference and contains no wrong or invented facts.', criteria: 'Accuracy of facts compared with the reference; missing facts lower the rating; contradictions lower it most.', rubric: RUB('Fully correct and complete.', 'Correct with a small omission.', 'Partly correct.', 'Mostly incorrect.', 'Completely incorrect or contradicts the reference.'), props: ['prompt', 'response', 'reference'] }],
    ['Pointwise Answer Relevance', '1.0.0', SC_E, 'LLM-as-a-judge', false, [], "Measures how closely the model's response relates to the user prompt, for example whether it answers the question that was actually asked. Scores range from 1 to 5.", 'cat', true,
      { task: 'You are an expert evaluator. Rate how relevant the AI response is to the user prompt.', definition: 'A relevant response addresses the question that was asked and stays on topic.', criteria: 'Does the response answer the question? Does it contain off-topic content?', rubric: RUB('Fully relevant.', 'Relevant with small digressions.', 'Partly relevant.', 'Mostly off topic.', 'Not relevant at all.'), props: ['prompt', 'response'] }],
    ['Pointwise Conciseness', '1.0.0', SC_E, 'LLM-as-a-judge', false, [], "Measures whether the model's response is a short and concise answer to the user prompt, without repetition or unnecessary detail. Scores range from 1 to 5.", 'cat', true,
      { task: 'You are an expert evaluator. Rate how concise the AI response is.', definition: 'A concise response gives the needed information in as few words as possible.', criteria: 'Repetition, filler sentences and unrequested detail lower the rating.', rubric: RUB('Very concise.', 'Concise with a little extra text.', 'Some unnecessary content.', 'Wordy.', 'Very wordy and repetitive.'), props: ['prompt', 'response'] }],
    ['Pointwise RAG Groundedness', '1.0.0', SC_E, 'LLM-as-a-judge', false, ['context'], 'Measures whether every statement in the response is supported by the retrieved context of a grounding (RAG) scenario. Scores range from 1 to 3.', 'cat', false,
      { task: 'Rate whether the response is supported by the retrieved context.', definition: 'A grounded response only states what the context supports.', criteria: 'Statements without support in the context lower the rating.', rubric: RUB('Every statement is supported by the context.', 'Some statements are supported, others are not.', 'The response is not supported by the context.'), props: ['prompt', 'response', 'context'] }, [1, 2, 3]],
    ['Pointwise RAG Context Relevance', '1.0.0', SC_E, 'LLM-as-a-judge', false, ['context'], 'Measures whether the retrieved context is relevant to the user question, which tells you how good the retrieval step of a grounding scenario is. Scores range from 1 to 3.', 'cat', false,
      { task: 'Rate how relevant the retrieved context is for the question.', definition: 'Relevant context contains the information needed to answer.', criteria: 'Irrelevant chunks lower the rating.', rubric: RUB('The context addresses the question directly.', 'The context is related to the question, but does not answer it fully.', 'The context has nothing to do with the question.'), props: ['prompt', 'context'] }, [1, 2, 3]],
    ['Pointwise RAG Context Precision', '1.0.0', SC_E, 'LLM-as-a-judge', true, ['context', 'reference'], 'Measures how much of the retrieved context is relevant and useful for the question and its reference answer. Scores range from 1 to 3.', 'cat', true,
      { task: 'Rate how much of the retrieved context is useful for the answer.', definition: 'Precise retrieval returns the chunks with the answer and few others.', criteria: 'Useful chunks that come late and chunks without use lower the rating.', rubric: RUB('Most of the context is useful, and the useful part comes first.', 'Useful and useless parts are mixed.', 'Hardly anything in the context is useful.'), props: ['prompt', 'context', 'reference'] }, [1, 2, 3]],
    ['Pointwise RAG Completeness', '1.0.0', SC_E, 'LLM-as-a-judge', true, ['context', 'reference'], 'Measures whether the response uses all the information from the retrieved context that the reference answer needs. Scores range from 1 to 5.', 'cat', true,
      { task: 'Rate whether the response covers everything the reference needs from the context.', definition: 'A complete response leaves out nothing relevant from the context.', criteria: 'Each missing point lowers the rating.', rubric: RUB('Complete.', 'One small point missing.', 'Some points missing.', 'Most points missing.', 'Nothing relevant used.'), props: ['prompt', 'response', 'context', 'reference'] }],
    ['Semantic Similarity', '1.0.1', SC_O, 'LLM-as-a-judge', true, ['reference'], 'This metric uses an LLM-as-a-judge to evaluate the semantic similarity of the model response relative target golden response. The score is between 0 and 1, where 1 means the response has the same meaning as the golden response.', 'num', false,
      { task: 'Rate how similar in meaning the response is to the golden response.', definition: 'Two texts are similar when they state the same facts and intent, whatever the wording.', criteria: 'Differences in facts or intent lower the score; differences in wording do not.', rubric: RUB('Same meaning.', 'Nearly the same meaning.', 'Partly the same.', 'Mostly different.', 'Unrelated.'), props: ['response', 'reference'] }],
    ['JSON_Match', '1.0.0', SC_O, 'Computed', true, ['reference'], "This metric determines if the LLM's JSON output matches the golden JSON output.", 'num'],
    ['FC:ExactMatch', '1.0.0', SC_O, 'Computed', true, ['reference'], 'Exact match for function calling: the tool calls of the response must have the same names and arguments as those of the golden response.', 'bool'],
    ['BLEU', '1.0.0', SC_O, 'Computed', true, ['reference'], 'Precision of the n-grams of the response compared with the golden response, from 0 to 1. Higher values mean more similar wording.', 'num'],
    ['ROUGE', '1.0.0', SC_O, 'Computed', true, ['reference'], 'Overlap of word sequences between the response and the golden response, for summaries and translations. Upper and lower case make no difference.', 'num'],
    ['METEOR', '1.0.0', SC_O, 'Computed', true, ['reference'], 'Precision and recall with word stems and synonyms, so a paraphrase scores higher than with BLEU. Useful for languages with many word forms.', 'num'],
    ['EXACT_MATCH', '1.0.0', SC_O, 'Computed', true, ['reference'], 'Boolean indicating whether the output exactly matches the golden response.', 'bool'],
  ];
  // the ids of the system metrics are the same everywhere: SAP's samples for the Python SDK name three of them, the others are made from the name
  const SYS_IDS = { 'Pointwise Correctness': '36d1abca-cf01-48f6-9bd1-8d5e1272a374', 'Pointwise Instruction Following': 'cd3ffd21-faae-4f06-8184-52541182d9a5', 'Content Filter on Input': 'ba2ece64-d4ed-4645-96d3-8728af12515f' };
  const sysId = (name, scen) => { if (scen === SC_E && SYS_IDS[name]) return SYS_IDS[name];
    const r = rng(`${scen}/${name}`); const hex = n => Array.from({ length: n }, () => (r() * 16 | 0).toString(16)).join(''); return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[r() * 4 | 0]}${hex(3)}-${hex(12)}`; };
  const sysMetric = r => Object.assign({ id: sysId(r[0], r[2]), name: r[0], version: r[1], scenario: r[2], method: r[3], ref: r[4], vars: r[5], desc: r[6], kind: r[7], exp: !!r[8], system: true, managedBy: 'imperative', rg: null,
    created: '2026-08-14T09:00:00.000Z', def: r[9] ? Object.assign({ steps: [], examples: [], outType: 'numeric' }, r[9]) : null, model: r[9] ? JSON.parse(JSON.stringify(JUDGE)) : null }, r[10] ? { scale: r[10] } : {});
  // system metrics that changed or came later reach data saved with an older MyBTP, custom metrics are not touched. An id of an older MyBTP
  // stays valid (was), because a saved configuration can contain it
  function renewMetrics(a) {
    SYS.map(sysMetric).forEach(m => { const old = a.op.metrics.find(x => x.system && x.name === m.name && x.scenario === m.scenario); if (old) Object.assign(old, m, old.id === m.id ? {} : { was: old.id }); else a.op.metrics.push(m); });
  }

  /* ---------- seed data: datasets, one completed evaluation job with three runs, a grounding evaluation, a prompt optimization and a failed job ---------- */
  function seed(a) {
    if (a._opv && a._opv < 3 && a.op) { renewMetrics(a); a._opv = 3; }
    if ((a._opv || 0) >= 3) return;
    const prev = a.op; /* things made through the API before the first visit stay */
    a.op = { artifacts: [], metrics: SYS.map(sysMetric), jobs: [], runs: [] };
    const o = a.op; const at = (d, h, m, s) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, s || 0, 0); return x.toISOString(); };
    o.metrics.push(Object.assign(sysMetric(['politeness_judge', '0.0.1', SC_E, 'LLM-as-a-judge', false, [], 'Custom judge: rates whether a customer email reply is polite, empathetic and professional.', 'cat', false,
      { task: 'You are a customer service quality lead. Rate how polite the reply to the customer is.', definition: 'A polite reply thanks the customer, shows empathy, avoids blame and keeps a professional tone.', criteria: 'Greeting and closing; empathy for the problem; no blaming; professional wording.', rubric: RUB('Very polite and empathetic.', 'Polite.', 'Neutral.', 'Somewhat rude or cold.', 'Rude.'), props: ['prompt', 'response'],
        steps: ['Read the customer email in the prompt.', 'Read the reply.', 'Check each criterion and pick the rating.'], examples: [{ prompt: 'My parcel is late.', response: 'Not our problem, ask the carrier.', reference: '', rating: 1, explanation: 'Blames others and shows no empathy.' }], type: 'structured' }]),
      { id: guid(), system: false, rg: 'grounding', created: at(6, 10, 4, 12) }));
    const A = (name, desc, kind, scen, url, created, x) => { const r = Object.assign({ id: guid(), name, desc, kind, scenario: scen, url, labels: [], created, modified: created, rg: 'grounding', files: [] }, x); o.artifacts.push(r); return r; };
    const evalData = A('genai-eval-test-data', 'Demo artifacts for evaluation flow', 'dataset', SC_E, 'ai://genai-data/genaiEvaluation/tickets', at(14, 15, 9, 48),
      { labels: [{ k: 'ext.ai.sap.com/prompt-evaluation', v: 'true' }], files: [{ path: 'testdata/ticket_dataset.csv', type: 'csv', rows: 50, cols: ['ticket', 'reference'] }, { path: 'testdata/medicalqna_dataset.csv', type: 'csv', rows: 120, cols: ['question', 'reference'] }] });
    const ragData = A('hr-rag-eval-data', 'Questions about the HR policies with reference answers', 'dataset', SC_E, 'ai://genai-data/genaiEvaluation/hr-rag', at(9, 11, 2, 5),
      { files: [{ path: 'hr_questions.json', type: 'json', rows: 30, cols: ['grounding_input_variable_1', 'reference'] }] });
    const facData = A('facility-train', '', 'dataset', SC_O, 'ai://default/datasets', at(30, 14, 37, 1),
      { files: [{ path: 'facility-train.json', type: 'json', rows: 60, cols: ['request', 'reference'] }, { path: 'facility-small.json', type: 'json', rows: 12, cols: ['request', 'reference'] }] });
    const GPT = model('gpt-5.4').key, MINI = model('gpt-5-mini').key, GEM = model('gemini-3.5-flash').key;
    // evaluation job with three runs (tutorial "Evaluate prompt with several models")
    const ej = mkJob('evaluation', { mode: 'pm', tpl: 'ticket-triage', tplVersion: '2.0.0', models: [GPT, model('anthropic--claude-4.6-sonnet').key, GEM], ds: evalData.id, ftype: 'csv', file: 'testdata/ticket_dataset.csv', samples: 20, reps: 1,
      metrics: ['BLEU', 'ROUGE', 'Content Filter on Input', 'Content Filter on Output', 'Exact Match', 'Pointwise Instruction Following', 'Pointwise Correctness', 'Pointwise Answer Relevance', 'Pointwise Conciseness'], maps: [], tags: [{ k: 'team', v: 'service-desk' }] }, at(2, 15, 25, 18), 'grounding');
    ej.id = 'e8051fe79746e929'; finishJob(ej, at(2, 15, 28, 17));
    const rj = mkJob('evaluation', { mode: 'oc', ocs: ['hr_policy_assistant@0.0.1'], models: [], ds: ragData.id, ftype: 'json', file: 'hr_questions.json', samples: 30, reps: 1,
      metrics: ['Pointwise RAG Groundedness', 'Pointwise RAG Context Relevance', 'Pointwise Answer Relevance'], maps: [{ tv: 'prompt', tn: 'grounding_input_variable_1', ds: 'data', da: 'grounding_input_variable_1' }], tags: [], runName: 'rag-run' }, at(5, 9, 12, 40), 'grounding');
    finishJob(rj, at(5, 9, 16, 2));
    const oj = mkJob('optimization', { tpl: 'facility-triage', tplVersion: '1.0.0', origin: GPT, targets: [GEM], ds: facData.id, file: 'facility-train.json', metric: 'JSON_Match', maps: [{ target: GEM, name: 'facility-triage-gemini-3_5-flash', version: '0.0.1' }], fewshot: false }, at(1, 10, 41, 2), 'grounding');
    finishJob(oj, at(1, 10, 52, 9));
    const dj = mkJob('evaluation', { mode: 'pm', tpl: 'email-reply', tplVersion: '1.1.0', models: [MINI], ds: evalData.id, ftype: 'json', file: 'testdata/tickets.json', samples: 10, reps: 1, metrics: ['politeness_judge'], maps: [], tags: [] }, at(0, 8, 3, 55), 'grounding');
    failJob(dj, at(0, 8, 4, 31));
    if (prev) ['artifacts', 'metrics', 'jobs', 'runs'].forEach(k => { (prev[k] || []).forEach(x => { if (!a.op[k].some(y => y.id === x.id)) a.op[k].push(x); }); });
    a._opv = 3;
  }
  LP.hooks.push(seed);

  /* ---------- jobs: PENDING -> RUNNING -> COMPLETED (or DEAD), runs and output artifacts are written when the job ends ---------- */
  function mkJob(kind, cfg, created, rg) {
    const o = op(); const t = new Date(created).getTime();
    const j = { id: hex16(), kind, cfg: JSON.parse(JSON.stringify(cfg)), rg: rg || ai().rg, status: 'PENDING', target: 'COMPLETED', created, changed: created, submitted: new Date(t + 2000).toISOString(),
      started: null, finished: null, runIds: [], outIds: [], conf: `${kind === 'evaluation' ? 'genai-eval-conf' : 'genai-opt-conf'}-${hex16().slice(0, 4)}`, msgs: [], logs: [], _runAt: t + 3000, _doneAt: t + (kind === 'evaluation' ? 12000 : 16000) };
    j.msgs.push({ t: created, status: 'PENDING', sev: 'Info', msg: 'Execution created and waiting for resources.' });
    o.jobs.push(j); return j;
  }
  LP.opMkJob = (kind, cfg) => { const j = mkJob(kind, cfg, now()); j.err = checkJob(j); save(); return j; };
  // the SAP AI Core configuration behind a job created in AI Launchpad: AI Launchpad names it genai-evaluation_autogenerated
  // (genai-optimizations_autogenerated), and it shows in ML Operations > Configurations (tutorial screenshots image_31, image_41)
  LP.opCfgFor = j => {
    if (j.configId) return j.configId;
    const c = j.cfg; const conn = (ai().connections || []).find(x => x.id === ai().conn) || (ai().connections || [])[0] || {}; const dep = LP.orchDeployment ? LP.orchDeployment() : null;
    const tpl = (ai().templates || []).find(t => t.name === c.tpl && (!c.tplVersion || t.version === c.tplVersion)); const tref = t => t ? `${t.scenario}/${t.name}:${t.version}` : `${c.tpl}:${c.tplVersion || ''}`;
    const params = j.kind === 'evaluation' ? Object.assign({ testDataset: JSON.stringify({ path: c.file, type: c.ftype || 'csv' }), metrics: (c.metrics || []).join(','), repetitions: String(c.reps || 1), testRowCount: String(c.samples || -1) },
      c.mode === 'oc' ? { orchestrationRegistryIds: (c.ocs || []).map(k => { const x = (ai().orchCfgs || []).find(y => `${y.name}@${y.version}` === k); return x ? x.cid || x.revs[x.revs.length - 1].id : k; }).join(',') } : { promptTemplate: tref(tpl), models: (c.models || []).map(mTag).join(',') },
      dep ? { orchestrationDeploymentURL: `${conn.url || ''}/v2/inference/deployments/${dep.id}` } : {}, (c.maps || []).length ? { variableMapping: JSON.stringify(Object.fromEntries(c.maps.map(x => [`${x.tv}/${x.tn}`, `data/${x.da}`]))) } : {})
      : Object.assign({ basePrompt: tref(tpl), targetModels: (c.targets || []).map(mTag).join(','), includeFewShotExamples: String(!!c.fewshot),
        targetPromptMapping: (c.maps || []).map(x => `${mTag(x.target)}=${x.name}:${x.version}`).join(',') }, c.testFile ? { trainDataset: c.file || '', testDataset: c.testFile } : { dataset: c.file || '' }, (m => m && !m.system ? { customMetricId: m.id } : { optimizationMetric: c.metric || 'JSON_Match' })(metByName(c.metric, null, SC_O)),
        c.origin ? { baseModel: mTag(c.origin) } : {}, (c.varMaps || []).length ? { variableMapping: JSON.stringify(Object.fromEntries(c.varMaps.map(x => [x.tn, x.da]))) } : {});
    const cfg = { id: guid(), name: j.kind === 'evaluation' ? 'genai-evaluation_autogenerated' : 'genai-optimizations_autogenerated', rg: j.rg, scenario: EXEC[j.kind][0], executable: j.kind === 'evaluation' ? 'genai-evaluations-simplified' : 'genai-optimizations', version: EXEC[j.kind][1],
      params, artifacts: { [j.kind === 'evaluation' ? 'datasetFolder' : 'prompt-data']: c.ds }, created: j.created, auto: true };
    ai().configs.push(cfg); j.configId = cfg.id; j.conf = cfg.name; return cfg.id;
  };
  function checkJob(j) {
    const c = j.cfg; const ds = artById(c.ds); const f = ds && (ds.files || []).find(x => x.path === c.file);
    if (!ds) return 'Input artifact not found. It may have been deleted.';
    if (!f) return `FileNotFoundError: ${ds.url.replace(/\/$/, '')}/${c.file} does not exist in the object store.`;
    if (j.kind === 'evaluation' && f.type !== c.ftype && !(f.type === 'jsonl' && c.ftype === 'json')) return `ValueError: ${c.file} is not a valid ${c.ftype.toUpperCase()} file.`;
    const opt = j.kind === 'optimization'; const min = c.proto ? 3 : 25; const tf = c.testFile && (ds.files || []).find(x => x.path === c.testFile);
    if (opt && c.ftype && (f.type === 'csv') !== (c.ftype === 'csv')) return `ValueError: ${c.file} is not a valid ${c.ftype.toUpperCase()} file.`;
    if (opt && (f.rows < min || f.rows > 200)) return `ValueError: the dataset must contain between ${min} and 200 examples; ${c.file} contains ${f.rows}.`;
    if (opt && c.testFile && !tf) return `FileNotFoundError: ${ds.url.replace(/\/$/, '')}/${c.testFile} does not exist in the object store.`;
    if (tf && !tf.rows) return `ValueError: the test dataset ${c.testFile} has no examples.`; if (opt && tf && f.rows + tf.rows > 200) return `ValueError: train and test dataset together must contain at most 200 examples; they contain ${f.rows + tf.rows}.`;
    // the reference column: "reference" ("answer" in an optimization), or the one that a variable mapping names for the metric
    const col = m => LP.ev ? LP.ev.metricCol(c, m, 'reference') : 'reference';
    const lack = (opt ? [c.metric] : c.metrics).map(n => metByName(n, null, opt ? SC_O : SC_E)).filter(m => m && m.ref && (opt ? !f.cols.includes('reference') && !f.cols.includes('answer') : !f.cols.includes(col(m))));
    if (lack.length) return `KeyError: 'reference'. ${lack.map(m => m.name).join(', ')} need a reference column in the dataset.`;
    return LP.ev ? LP.ev.check(j) : '';
  }
  function log(j, t, line) { j.logs.push({ t, line }); }
  function startJob(j, t) {
    j.status = 'RUNNING'; j.started = t; j.changed = t;
    j.msgs.push({ t, status: 'RUNNING', sev: 'Info', msg: 'Execution is running.' });
    log(j, t, `Starting ${EXEC[j.kind][0]} executable version ${EXEC[j.kind][1]}`);
    log(j, t, `Downloading input artifact ${(artById(j.cfg.ds) || {}).name || '?'} (${j.cfg.file})`);
  }
  function failJob(j, t) {
    if (!j.started) startJob(j, j.submitted);
    const err = j.err || checkJob(j) || 'Execution failed.';
    log(j, t, `ERROR ${err}`); log(j, t, 'Execution failed, no runs were written.');
    j.status = 'DEAD'; j.finished = t; j.changed = t; j.msgs.push({ t, status: 'DEAD', sev: 'Error', msg: err });
  }
  function finishJob(j, t) {
    if (!j.started) startJob(j, j.submitted);
    j.err = j.err || checkJob(j) || (j.kind === 'evaluation' ? evalRuns : optRuns)(j, t);
    if (j.err) { failJob(j, t); return; }
    log(j, t, `Uploading output artifacts`); log(j, t, 'Execution completed successfully.');
    j.status = 'COMPLETED'; j.finished = t; j.changed = t; j.msgs.push({ t, status: 'COMPLETED', sev: 'Info', msg: 'Execution completed successfully.' });
  }
  // how well a model does an average task in this practice tenant (made-up values, ordered by generation and size)
  const QUAL = { 'gpt-6-astra': .95, 'gpt-6.1-sol': .95, 'gpt-6.1-terra': .93, 'gpt-6-luna': .88, 'gpt-5.6-sol': .94, 'gpt-5.6-terra': .92, 'gpt-5.6-luna': .86, 'gpt-5.5': .93, 'gpt-5.4': .91, 'gpt-5': .9, 'gpt-5-mini': .83, 'gpt-5-nano': .75, 'gpt-4.1': .87, 'gpt-4.1-mini': .8, 'gpt-4.1-nano': .73, 'gpt-4o': .85, 'gpt-4o-mini': .78,
    'gemini-4-hydrogen': .94, 'gemini-4-neon': .94, 'gemini-4-carbon': .92, 'gemini-4-argon': .9, 'gemini-3.8-flash': .9, 'gemini-3.5-flash': .87, 'gemini-3.5-flash-lite': .81, 'gemini-3.1-flash-lite': .79, 'gemini-2.5-pro': .88, 'gemini-2.5-flash': .8, 'gemini-2.5-flash-lite': .75,
    'anthropic--claude-4.8-opus': .95, 'anthropic--claude-4.7-opus': .94, 'anthropic--claude-4.6-opus': .94, 'anthropic--claude-4.5-opus': .92, 'anthropic--claude-4.6-sonnet': .92, 'anthropic--claude-4.5-sonnet': .9, 'anthropic--claude-4-sonnet': .87, 'anthropic--claude-4.5-haiku': .82,
    'mistralai--mistral-medium': .87, 'mistralai--mistral-small': .8, 'amazon--nova-pro': .8, 'amazon--nova-lite': .74, 'amazon--nova-micro': .7 };
  const qual = key => { const id = String(key).split(/[@:]/)[0]; return QUAL[id] ?? (.7 + (hid(id) % 150) / 1000); };
  const stats = arr => { const s = arr.slice().sort((x, y) => x - y); const n = s.length; const mean = s.reduce((p, c) => p + c, 0) / n; const sd = Math.sqrt(s.reduce((p, c) => p + (c - mean) ** 2, 0) / n);
    return { mean, median: n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, stddev: sd, min: s[0], max: s[n - 1] }; };
  const r3 = x => Math.round(x * 1000) / 1000;
  // scores of one run: numeric metrics as "<metric>/<statistic>", rating metrics as counts of 1..5
  function score(seedKey, q, names, n) {
    const num = {}; const cat = {};
    names.forEach(nm => {
      const m = metByName(nm) || { kind: 'cat', name: nm }; const r = rng(seedKey + nm); const qq = Math.min(.98, Math.max(.3, q + (r() - .5) * .12));
      if (m.kind === 'cat') { const c = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const v = Math.round(1 + 4 * qq + (r() + r() + r() - 1.5) * 1.1); c[Math.min(5, Math.max(1, v)) - 1]++; } cat[nm] = c;
        const vals = c.flatMap((k, i) => Array(k).fill(i + 1)); const s = stats(vals); num[`${nm}/mean`] = r3(s.mean); num[`${nm}/median`] = s.median; num[`${nm}/stddev`] = r3(s.stddev); }
      else if (m.kind === 'bool') { const rate = /Content Filter/.test(nm) ? .02 + r() * .04 : /Language/.test(nm) ? .93 + r() * .07 : /Schema/.test(nm) ? .85 + qq * .15 : .15 + qq * .6; let t = 0; for (let i = 0; i < n; i++) if (r() < rate) t++;
        num[`${nm}/true_count`] = t; num[`${nm}/false_count`] = n - t; }
      else { const base = nm === 'BLEU' ? .001 + Math.max(0, qq - .7) * .02 : nm === 'ROUGE' ? .12 + qq * .3 : nm === 'BERT Score' ? .8 + qq * .12 : qq; const vals = Array.from({ length: n }, () => Math.max(0, Math.min(1, base + (r() - .5) * base * .9)));
        const s = stats(vals); Object.entries(s).forEach(([k, v]) => { num[`${nm}/${k}`] = +v.toFixed(nm === 'BLEU' ? 4 : 3); }); }
    });
    return { num, cat };
  }
  const tagsFor = (j, key, extra) => [{ k: 'evaluation.ai.sap.com/child-of', v: j.id }, { k: 'evaluation.ai.sap.com/scenario-name', v: EXEC[j.kind][0] }].concat(key ? [{ k: 'evaluation.ai.sap.com/model', v: mTag(key) }] : []).concat(extra || []);
  // writes one run per model or configuration; returns an error text when no run got an answer
  function evalRuns(j, t) {
    const c = j.cfg; const o = op(); let n = (+c.samples || 20) * (+c.reps || 1); let done = 0; let bad = '';
    const subj = c.mode === 'oc' ? c.ocs.map(x => ({ key: null, oc: x, name: c.runName || `Run-${x.replace('@', '-')}`, q: .82 })) : c.models.map(k => ({ key: k, name: `Run-${c.tpl}-${model(k).id}-${model(k).version}`, q: qual(k) }));
    subj.forEach((s, i) => {
      // the rows of the dataset file, sent through the prompt (lp-eval.js); without the file, estimated scores
      const real = LP.ev && LP.ev.run(j, s, j.started); if (real && real.err) { bad = bad || real.err; log(j, t, `ERROR Run ${s.name}: ${real.err}`); return; }
      const sc = real || score(j.id + s.name, s.q, c.metrics, n); const r = rng(j.id + s.name + 'agg'); done++; if (real) { n = real.agg.completion_count; j.real = true; }
      const run = { id: guid(), name: s.name, task: 'evaluation', jobId: j.id, rg: j.rg, created: new Date(new Date(t).getTime() - i * 1000).toISOString(), changed: t, parent: null, model: s.key, oc: s.oc || null, tpl: c.mode === 'oc' ? null : `${c.tpl}:${c.tplVersion || ''}`,
        num: sc.num, cat: sc.cat, ...(real ? { vals: real.vals, rev: real.rev } : {}), ...(real && Object.keys(real.cats).length ? { cats: real.cats } : {}), agg: real ? real.agg : { average_latency: +(1.1 + r() * 2 + (s.key && ModelParams.thinks(model(s.key), {}) ? 1.6 : 0)).toFixed(3), completion_count: n, total_prompt_tokens: Math.round(n * (160 + r() * 140)), total_completion_tokens: Math.round(n * (60 + r() * 120)) },
        tags: tagsFor(j, s.key, (c.tags || []).filter(x => x.k)) };
      o.runs.push(run); j.runIds.push(run.id); log(j, t, `Run ${run.name}: ${n} completions evaluated with ${c.metrics.length} metrics`);
      if (real && real.failed) log(j, t, `WARNING Run ${run.name}: ${real.failed} requests without an answer`);
    });
    if (!done && bad) return bad;
    const jm = c.metrics.map(x => metByName(x)).filter(m => m && m.method === 'LLM-as-a-judge'); if (jm.length) log(j, t, `LLM-as-a-judge: ${jm.length} metrics x ${n * done} completions = ${jm.length * n * done} more requests to ${[...new Set(jm.map(m => (m.model || JUDGE).name))].join(', ')}`);
    const res = { id: guid(), name: 'evaluation_result', desc: `Evaluation results of execution ${j.id}`, kind: 'resultset', scenario: SC_E, url: `ai://default/${j.id}/evaluation_result`, labels: [], created: t, modified: t, rg: j.rg, files: [] };
    const dbg = { id: guid(), name: 'debug_files', desc: `Debug files of execution ${j.id}`, kind: 'resultset', scenario: SC_E, url: `ai://default/${j.id}/debug_files`, labels: [], created: t, modified: t, rg: j.rg, files: [] };
    o.artifacts.push(res, dbg); j.outIds.push(res.id, dbg.id); return '';
  }
  function optRuns(j, t) {
    const c = j.cfg; const o = op(); const met = metByName(c.metric, null, SC_O) || { name: c.metric, version: '1.0.0' };
    // scores of the real rows, when the dataset file is in the object store and the practice model can do the task
    const real = LP.ev && !toolsOf(c) ? LP.ev.optimize(j) : null; if (real && real.err) return real.err; if (real) log(j, t, `Optimizing on ${real.train} training examples, scoring on ${real.test} test examples`);
    const base = .6 + qual(c.origin || 'gpt-5.4') * .3; const res = { id: guid(), name: 'result-data', desc: '', kind: 'dataset', scenario: SC_O, url: `ai://default/${hex16().slice(0, 12)}-${j.id}`, labels: [], created: t, modified: t, rg: j.rg, files: [{ path: 'optimization_result.json', type: 'json', rows: c.targets.length, cols: ['target_model', 'prompt_template', 'score'] }] };
    o.artifacts.push(res); j.outIds.push(res.id);
    const parent = { id: guid(), name: c.tpl, task: 'optimization', jobId: j.id, rg: j.rg, created: t, changed: t, parent: null, model: c.origin || null, tpl: `${c.tpl}:${c.tplVersion || ''}`, num: {}, cat: {},
      tags: tagsFor(j, c.origin, [{ k: 'evaluation.ai.sap.com/promptTemplateId', v: (tplByName(c.tpl, c.tplVersion) || {}).id || guid() }]),
      opt: { metric: `${met.name}:${met.version}`, baseScore: c.origin ? +(real ? real.base : toolsOf(c) ? .11 : base).toFixed(4) : null, out: res.id, scores: [] } };
    o.runs.push(parent); j.runIds.push(parent.id);
    c.targets.forEach((k, i) => {
      const r = rng(j.id + k); const tc = !!toolsOf(c); const x = real && real.by[k];
      // tool calling: the base prompt ("You are a helpful assistant.") answers in prose, so it scores close to 0; the optimized one returns the JSON tool calls
      const before = x ? x.before : tc ? .06 + r() * .1 : Math.min(.99, base - .05 + (qual(k) - .8) * .5 + (r() - .5) * .04); const after = x ? x.after : tc ? Math.min(.97, .74 + qual(k) * .12 + r() * .06) : Math.min(.995, before + r() * .09 + (c.fewshot ? .02 : 0));
      const mp = (c.maps || []).find(x => x.target === k) || { name: `${c.tpl}-${model(k).id.replace(/\./g, '_')}`, version: '0.0.1' };
      const ch = { id: guid(), name: `${model(k).id}:${model(k).version}`, task: 'optimization', jobId: j.id, rg: j.rg, created: new Date(new Date(t).getTime() + (i + 1) * 1000).toISOString(), changed: t, parent: parent.id, model: k, tpl: `${mp.name}:${mp.version}`, num: {}, cat: {},
        tags: tagsFor(j, k, [{ k: 'evaluation.ai.sap.com/parent-run', v: parent.id }]),
        opt: { target: k, adapted: mp.name, adaptedVersion: mp.version, before: +before.toFixed(4), after: +after.toFixed(4), metric: `${met.name}:${met.version}`, requests: x ? x.requests : 40 + Math.round(r() * 60), ptok: x ? x.ptok : 52000 + Math.round(r() * 30000), ctok: x ? x.ctok : 9000 + Math.round(r() * 8000) } };
      o.runs.push(ch); j.runIds.push(ch.id); parent.opt.scores.push(ch.id);
      log(j, t, `Target ${mLabel(k)}: ${met.name} ${pct(before)} -> ${pct(after)}`);
      adaptTemplate(c, k, mp, j.rg, t, x && x.messages);
    });
    return '';
  }
  const tplByName = (n, v) => (ai().templates || []).find(x => x.name === n && (!v || x.version === v));
  // the optimizer writes the adapted template to the prompt registry (it appears in Prompt Management)
  // msgs: the messages that the optimizer found on the real rows; without them the usual rules are added to the base prompt
  function adaptTemplate(c, k, mp, rg, t, best) {
    const a = ai(); const b = tplByName(c.tpl, c.tplVersion); if (!b || !LP.mirrorTemplate || (a.templates || []).some(x => x.name === mp.name && x.version === mp.version)) return;
    const msgs = (best || b.messages || []).map(m => Object.assign({}, m)); const sys = msgs.find(m => m.role === 'system');
    const extra = `\n\nFollow these rules exactly:\n1. Read the whole input before you answer.\n2. Answer only in the format that the response format defines; add no text before or after it.\n3. If a value is unclear, choose the most likely value instead of leaving it empty.${c.fewshot ? '\n\nExamples:\nInput: The heating in room 2.14 has failed and it is 12 degrees.\nOutput: {"urgency": "high", "sentiment": "negative", "categories": {"emergency_repair_services": true, "routine_maintenance_requests": false}}' : ''}`;
    // a tool-calling dataset (a tools file next to the goldens, as in SAP's BFCL tutorials): the optimizer learns the JSON tool-call format
    const tl = toolsOf(c); const custom = !!c.customId;
    if (best) { /* finished prompt */ } else if (tl && window.BFCL) { const sysTxt = BFCL.optimizedSystem(sys ? sys.content : '', tl.tools, tl.golden, custom); if (sys) sys.content = sysTxt; else msgs.unshift({ role: 'system', content: sysTxt }); }
    else if (sys) sys.content += extra; else msgs.unshift({ role: 'system', content: extra.trim() });
    const rev = { id: guid(), created: t, messages: msgs, defaults: Object.assign({}, b.defaults), model: model(k).key || k, params: Object.assign({}, b.params), stream: true, tools: (b.tools || []).slice(), rf: b.rf || '', tags: ['optimized'], notes: `Adapted by prompt optimization from ${b.name} ${b.version} for ${mLabel(k)}.` };
    a.templates.push(LP.mirrorTemplate({ tid: uid('t'), name: mp.name, version: mp.version, scenario: b.scenario, access: 'Resource Group', rg, managedBy: 'imperative', revs: [rev] }));
  }
  // the tools file and the first golden answer of the job's dataset folder (null when the folder has no tools file)
  function toolsOf(c) {
    const ds = artById(c.ds); if (!ds || !ds.os || !window.AIC || !AIC.os) return null;
    const read = p => { const o = AIC.os.get(ds.os.bucket, [ds.os.prefix, p].filter(Boolean).join('/')); try { return o ? JSON.parse(o.text) : null; } catch (e) { return null; } };
    const tf = (ds.files || []).find(f => /tools?\.json$/i.test(f.path)); if (!tf) return null;
    const tools = read(tf.path); if (!Array.isArray(tools) || !tools.length) return null;
    const train = read(c.file); const golden = Array.isArray(train) && train[0] ? train[0].answer : null;
    return { tools, golden };
  }
  // advance jobs on a timer (and on reload, by their timestamps)
  function tick() {
    if (!S) return; // the files of the page are still loading
    const t = Date.now(); let ch = false;
    (S.ai.op ? S.ai.op.jobs : []).forEach(j => {
      if (j.status === 'PENDING' && j._runAt && t >= j._runAt) { startJob(j, new Date(j._runAt).toISOString()); ch = true; }
      if (j.status === 'RUNNING' && j._doneAt && t >= j._doneAt) { if (j.err) failJob(j, new Date(j._doneAt).toISOString()); else finishJob(j, new Date(j._doneAt).toISOString()); ch = true; }
    });
    if (ch) { save(); if (/\/optimizations(\?|\/job|$)/.test(location.hash) && !document.querySelector('.overlay') && !document.querySelector('ui5-popover[open]')) render(); }
  }
  setInterval(tick, 1000);
  LP.opTick = tick; LP.opFinish = finishJob;
  // value help inputs: the value comes from the value help dialog only (F4 or Enter opens it)
  document.addEventListener('keydown', e => { const t = e.target && e.target.closest && e.target.closest('.op-vh'); if (t && !['Tab', 'Enter', 'F4', 'Escape'].includes(e.key) && !e.ctrlKey && !e.metaKey) e.preventDefault(); }, true);
  document.addEventListener('paste', e => { if (e.target && e.target.closest && e.target.closest('.op-vh')) e.preventDefault(); }, true);

  /* ---------- shared bits ---------- */
  const ST = { PENDING: ['pending', 'info', 'PENDING'], RUNNING: ['process', 'info', 'RUNNING'], COMPLETED: ['complete', 'ok', 'COMPLETED'], DEAD: ['error', 'err', 'DEAD'], STOPPED: ['stop', 'warnx', 'STOPPED'], STOPPING: ['stop', 'warnx', 'STOPPING'], UNKNOWN: ['question-mark', 'none', 'UNKNOWN'] };
  const stHtml = s => { const x = ST[s] || ST.UNKNOWN; return `<span class="op-st ${x[1]}"><ui5-icon name="${x[0]}"></ui5-icon>${x[2]}</span>`; };
  const dur = (a, b) => { if (!a) return '-'; const s = Math.max(0, Math.round(((b ? new Date(b) : new Date()) - new Date(a)) / 1000)); const m = Math.floor(s / 60); const h = Math.floor(m / 60);
    return h ? `${h} hours ${m % 60} minutes` : m ? `${m} minutes ${s % 60} seconds` : `${s} seconds`; };
  const idCell = id => `<div class="op-idc"><span class="lnk" title="${esc(id)}">${esc(id)}</span><ui5-icon name="copy" interactive class="op-cpy" title="Copy ID" data-cb="${cb(() => copy(id))}"></ui5-icon></div>`;
  const tokens = (list, clear) => list.length ? `<div class="op-ftok"><span class="l">Filtered By:</span>${list.map(([l, fn]) => `<span class="op-tok">${esc(l)}<ui5-icon name="decline" interactive title="Remove" data-cb="${cb(fn)}"></ui5-icon></span>`).join('')}<span class="grow"></span><ui5-button design="Transparent" class="op-clr" data-cb="${cb(clear)}">Clear All Filters</ui5-button></div>` : '';
  const kvRow = (k, v) => `<div class="op-kv"><div class="k">${esc(k)}:</div><div class="v">${v}</div></div>`;
  LP.op = { op, runs, jobs, arts, metrics, metById, metByName, metKey, artById, runById, jobById, SC_E, SC_O, stHtml, mLabel, mTag, CR, OF, qual, JUDGE, dt, idCell, kvRow };

  /* ---------- the page ---------- */
  LP.pages.optimizations = ctx => LP.needRg(() => {
    const [, k, id] = ctx.parts;
    if (U.optFrom && LP.opWizard) { const tid = U.optFrom; U.optFrom = null; return LP.opWizard('optimization', { tplTid: tid }); }
    if (k === 'new' && LP.opWizard) return LP.opWizard(id === 'optimization' ? 'optimization' : id === 'metric' ? 'metric' : 'evaluation');
    if (k === 'run') { const r = runById(id); return r ? runPage(r) : gone('Run'); }
    if (k === 'job') { const j = jobById(id); return j ? jobPage(j) : gone('Job'); }
    if (k === 'artifact') { const x = artById(id); return x ? artPage(x) : gone('Artifact'); }
    if (k === 'metric') { const m = metById(id); return m ? metricPage(m) : gone('Metric evaluator'); }
    if (k === 'compare') return comparePage((ctx.q.ids || '').split(',').map(runById).filter(Boolean));
    return mainPage(['runs', 'artifacts', 'metrics', 'jobs'].includes(ctx.q.tab) ? ctx.q.tab : 'runs');
  });
  const gone = what => `<div class="lp-empty">${illus('NoEntries', `${what} not found`, 'It may have been deleted.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('optimizations')))}">Go to Optimizations</ui5-button>`)}</div>`;
  const TABS = [['runs', 'Runs'], ['artifacts', 'Artifacts'], ['metrics', 'Metric Evaluators'], ['jobs', 'Jobs']];
  function mainPage(tab) {
    const n = { runs: rFilter().length, artifacts: arts().length, metrics: metrics().length, jobs: jobs().length };
    const body = tab === 'artifacts' ? artifactsTab() : tab === 'metrics' ? metricsTab() : tab === 'jobs' ? jobsTab() : runsTab();
    const html = `<div class="lp-head pm-head op-head">${crumbs([CR[0], { label: 'Optimizations' }])}<div class="lp-tl"><h1>Optimizations</h1></div><div class="lp-sub">Evaluate foundation models and work flows for your use case.</div>
        <ui5-tabcontainer class="pm-tabs op-tabs" collapsed fixed>${TABS.map(([id, l]) => `<ui5-tab text="${l} (${n[id]})" data-t="${id}" ${tab === id ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer></div>
      <div class="lp-body op-body">${body}</div>`;
    return { full: true, cls: 'lp-page op-page', html, after: () => {
      $('.op-tabs').addEventListener('tab-select', ev => go(L('optimizations') + (ev.detail.tab.dataset.t === 'runs' ? '' : '?tab=' + ev.detail.tab.dataset.t)));
      const q = $('.op-aq'); if (q) q.addEventListener('input', () => { OF().aq = q.value; const b = $('#opArows'); b.innerHTML = artRows(); $('#opAcnt').textContent = `Artifacts (${aFilter().length})`; });
      const mq = $('.op-mq'); if (mq) mq.addEventListener('input', () => { OF().mq = mq.value; $('#opMcards').innerHTML = metricCards(mFilter(metrics(), OF().mf, OF().mq), { open: true }); $('#opMcnt').textContent = `Metric Evaluators (${mFilter(metrics(), OF().mf, OF().mq).length})`; });
      if (tab === 'metrics') LP.opWireMetricFilters && LP.opWireMetricFilters($('.op-mwrap'), OF().mf, () => render());
    } };
  }

  /* Runs tab (screenshot: checkbox, Run Name, Created On, Task, Tags "3 Items", chevron; Create, Compare, Filter) */
  function rFilter() {
    const f = OF().rf; const list = runs();
    const hit = r => (!f.name || r.name === f.name) && (!f.tk || r.tags.some(t => t.k === f.tk && (!f.tv || t.v === f.tv)));
    return list.filter(r => !r.parent && (hit(r) || list.some(c => c.parent === r.id && hit(c)))).sort((x, y) => String(y.created).localeCompare(String(x.created)));
  }
  function runsTab() {
    const f = OF(); const top = rFilter(); const all = runs(); f.sel = f.sel.filter(id => all.some(r => r.id === id));
    const rows = []; top.forEach(r => { rows.push([r, 0]); if (f.open[r.id]) all.filter(c => c.parent === r.id).forEach(c => rows.push([c, 1])); });
    const ck = r => `<ui5-checkbox class="op-ck" ${f.sel.includes(r.id) ? 'checked' : ''} accessible-name="Select ${esc(r.name)}" data-cb="${cb(el => { f.sel = el.checked ? f.sel.concat(r.id) : f.sel.filter(x => x !== r.id); render(); })}"></ui5-checkbox>`;
    const allOn = rows.length && rows.every(([r]) => f.sel.includes(r.id));
    const tok = [f.rf.name && [`Run Name: ${f.rf.name}`, () => { f.rf.name = ''; render(); }], f.rf.tk && [`Tag: ${f.rf.tk}${f.rf.tv ? ' = ' + f.rf.tv : ''}`, () => { f.rf.tk = ''; f.rf.tv = ''; render(); }]].filter(Boolean);
    return `${learn('Every <b>evaluation</b> job writes one <b>run</b> per model or orchestration configuration, with its metric scores. A <b>prompt optimization</b> writes a parent run (the baseline) with one child run per target model; expand it with the arrow. Select two to five runs of the same type and choose <b>Compare</b>.', 'docs')}
      <div class="lp-card op-card"><div class="op-tbar"><h2>Runs (${top.length})</h2><span class="grow"></span>
        <ui5-button design="Emphasized" class="op-create" data-cb="${cb(() => taskDlg())}">Create</ui5-button>
        <ui5-button class="op-compare" ${f.sel.length >= 2 ? '' : 'disabled'} data-cb="${cb(() => compare())}">Compare</ui5-button><span class="op-sep"></span>
        <ui5-button design="Transparent" icon="filter" tooltip="Filter" class="op-rfilter" data-cb="${cb(() => runFilterDlg())}"></ui5-button></div>
        ${tokens(tok, () => { f.rf = { name: '', tk: '', tv: '' }; render(); })}
        <div class="op-tscroll"><table class="pm-tab op-tab op-rtab"><thead><tr><th class="ck"><ui5-checkbox class="op-all" ${allOn ? 'checked' : ''} accessible-name="Select all" data-cb="${cb(el => { f.sel = el.checked ? rows.map(([r]) => r.id) : []; render(); })}"></ui5-checkbox></th><th>Run Name</th><th>Created On</th><th>Task</th><th>Tags</th><th class="nav"></th></tr></thead>
        <tbody>${rows.map(([r, lvl]) => { const kids = all.filter(c => c.parent === r.id).length;
          return `<tr tabindex="0" class="${f.sel.includes(r.id) ? 'sel' : ''} ${lvl ? 'child' : ''}" data-cb="${cb(() => go(L('optimizations/run/' + r.id)))}"><td class="ck">${ck(r)}</td>
            <td><div class="op-rn ${lvl ? 'l1' : ''}">${kids ? `<ui5-icon name="${f.open[r.id] ? 'navigation-down-arrow' : 'navigation-right-arrow'}" interactive class="op-exp" title="${f.open[r.id] ? 'Collapse' : 'Expand'}" data-cb="${cb(() => { f.open[r.id] = !f.open[r.id]; render(); })}"></ui5-icon>` : '<span class="op-expsp"></span>'}<b>${esc(r.name)}</b></div></td>
            <td>${esc(LP.ts(r.created))}</td><td>${r.task}</td><td><ui5-link class="op-tags" data-cb="${cb(el => tagPop(el, r))}">${r.tags.length} Items</ui5-link></td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`; }).join('')
          || `<tr class="none"><td colspan="6">${runs().length ? 'No runs match the filters.' : 'No runs yet. Choose Create to start an evaluation or a prompt optimization.'}</td></tr>`}</tbody></table></div></div>`;
  }
  function tagPop(el, r) {
    LP.pop(el, `<div class="op-tpop"><b>Tags (${r.tags.length})</b><table class="cs-vars"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${r.tags.map(t => `<tr><td>${esc(t.k)}</td><td>${esc(t.v)}</td></tr>`).join('')}</tbody></table></div>`);
  }
  function runFilterDlg() {
    const f = OF(); const { d, close } = dialogShell('Filter Runs', ''); d.classList.add('lp-dlg');
    d.innerHTML = `<div class="dlg-content lp-form"><p class="op-dnote">Your input must be an exact match.</p>
      ${LP.field('Run Name', `<ui5-input class="f-n" value="${esc(f.rf.name)}" placeholder="Enter run name" accessible-name="Run Name"></ui5-input>`)}
      ${LP.field('Tag Key', `<ui5-input class="f-k" value="${esc(f.rf.tk)}" placeholder="For example, evaluation.ai.sap.com/model" accessible-name="Tag Key"></ui5-input>`)}
      ${LP.field('Tag Value', `<ui5-input class="f-v" value="${esc(f.rf.tv)}" placeholder="For example, gpt-5.4:2026-03-05" accessible-name="Tag Value"></ui5-input>`)}</div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Apply</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { f.rf = { name: $('.f-n', d).value.trim(), tk: $('.f-k', d).value.trim(), tv: $('.f-v', d).value.trim() }; close(); render(); });
    $('.no', d).addEventListener('click', close);
  }
  function compare() {
    const f = OF(); const sel = f.sel.map(runById).filter(Boolean);
    if (sel.length > 5) { infoDlg('Compare Runs', '<p>You can compare the metrics of up to five runs. Clear some selections and try again.</p>'); return; }
    if (new Set(sel.map(r => r.task)).size > 1) { infoDlg('Compare Runs', '<p>Only runs of the same type can be compared. Select only evaluation runs or only optimization runs.</p>'); return; }
    openCompare(sel);
  }
  // Create: "Select a task type" (screenshot)
  function taskDlg() {
    const { d, close } = dialogShell('Select a task type', 'xl'); d.classList.add('lp-dlg', 'op-taskdlg');
    d.innerHTML = `<div class="dlg-content"><p class="op-tnote">Select the type of job you want to run.</p><div class="op-tcards">
        <div class="op-tcard" tabindex="0" data-k="optimization"><div class="t">Prompt Optimization</div><div class="s">Adapt a prompt template for improved performance with one or more target models using your own data.</div></div>
        <div class="op-tcard" tabindex="0" data-k="evaluation"><div class="t">Evaluation</div><div class="s">Evaluate one or more orchestration workflows to identify the best fit for your use case bringing your own test data and using standard or custom defined metric evaluators.</div></div></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button class="no">Cancel</ui5-button></div>`;
    $$('.op-tcard', d).forEach(c => { const pick = () => { close(); U.ow = null; go(L('optimizations/new/' + c.dataset.k)); }; c.addEventListener('click', pick); c.addEventListener('keydown', e => { if (e.key === 'Enter') pick(); }); });
    $('.no', d).addEventListener('click', close);
  }

  /* Artifacts tab (screenshot: Name/ID, Description, Type, Scenario, URL with Show More, Labels, Created On, Modified On; Search, Add, Filter; "Filtered By: Type: Dataset") */
  const KIND = { dataset: 'Dataset', resultset: 'Resultset', model: 'Model', other: 'Other' };
  function aFilter() {
    const f = OF(); const q = f.aq.toLowerCase();
    return arts().filter(x => (!f.af.type || x.kind === f.af.type) && (!f.af.scen || x.scenario === f.af.scen) && (!q || x.name.toLowerCase().includes(q) || x.id.includes(q) || (x.desc || '').toLowerCase().includes(q)))
      .sort((x, y) => String(y.created).localeCompare(String(x.created)) * (f.adesc === false ? -1 : 1));
  }
  function artRows() {
    const f = OF(); const list = aFilter(); f.aurl = f.aurl || {};
    return list.map(x => `<tr tabindex="0" data-cb="${cb(() => go(L('optimizations/artifact/' + x.id)))}"><td><div class="pm-nm">${esc(x.name)}</div>${idCell(x.id)}</td><td class="op-desc">${esc(x.desc || '')}</td><td>${x.kind}</td><td class="op-scen">${esc(x.scenario)}</td>
        <td class="op-url"><div class="${f.aurl[x.id] ? 'full' : ''}" title="${esc(x.url)}">${esc(x.url)}</div>${x.url.length > 22 ? `<ui5-link class="op-more" data-cb="${cb(() => { f.aurl[x.id] = !f.aurl[x.id]; const b = $('#opArows'); b.innerHTML = artRows(); })}">${f.aurl[x.id] ? 'Show Less' : 'Show More'}</ui5-link>` : ''}</td>
        <td><ui5-link class="op-lbl" data-cb="${cb(el => LP.pop(el, `<div class="op-tpop"><b>Labels (${x.labels.length})</b>${x.labels.length ? `<table class="cs-vars"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${x.labels.map(l => `<tr><td>${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('')}</tbody></table>` : '<p>No labels.</p>'}</div>`))}">${x.labels.length}<ui5-icon name="tag"></ui5-icon></ui5-link></td>
        <td>${dt(x.created)}</td><td>${dt(x.modified)}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')
      || `<tr class="none"><td colspan="9">${arts().length ? 'No artifacts match the search and filters.' : 'No artifacts yet. Choose Add to register a dataset.'}</td></tr>`;
  }
  function artifactsTab() {
    const f = OF(); const list = aFilter();
    const tok = [f.af.type && [`Type: ${KIND[f.af.type]}`, () => { f.af.type = ''; render(); }], f.af.scen && [`Scenario: ${f.af.scen}`, () => { f.af.scen = ''; render(); }]].filter(Boolean);
    return `${learn('An <b>artifact</b> is a reference to data in your object store: an <b>ai://</b> URL made of the object store secret name and a path. Evaluations and optimizations read their test data from a <b>dataset</b> artifact; jobs write <b>resultset</b> artifacts. Register a dataset with <b>Add</b>: upload a file to the object store, or point to an existing URL.', 'docs')}
      <div class="lp-card op-card"><div class="op-tbar"><h2 id="opAcnt">Artifacts (${list.length})</h2><span class="grow"></span>
        <ui5-input class="op-aq" placeholder="Search" value="${esc(f.aq)}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <ui5-button design="Emphasized" class="op-add" data-cb="${cb(() => addArtifactDlg())}">Add</ui5-button>
        <ui5-button design="Transparent" icon="filter" tooltip="Filter" class="op-afilter" data-cb="${cb(() => artFilterDlg())}"></ui5-button></div>
        ${tokens(tok, () => { f.af = { type: '', scen: '' }; render(); })}
        <div class="op-tscroll"><table class="pm-tab op-tab op-atab"><thead><tr><th>Name/ ID</th><th>Description</th><th>Type</th><th>Scenario</th><th>URL</th><th>Labels</th><th class="srt" data-cb="${cb(() => { f.adesc = f.adesc === false; render(); })}">Created On <ui5-icon name="${f.adesc === false ? 'sort-ascending' : 'sort-descending'}" class="pm-sortic"></ui5-icon></th><th>Modified On</th><th class="nav"></th></tr></thead>
        <tbody id="opArows">${artRows()}</tbody></table></div></div>`;
  }
  function artFilterDlg() {
    const f = OF(); const v = Object.assign({}, f.af); const { d, close } = dialogShell('Filter Artifacts', ''); d.classList.add('lp-dlg');
    const scens = [...new Set(arts().map(x => x.scenario).concat([SC_E, SC_O]))];
    d.innerHTML = `<div class="dlg-content lp-form">
      ${LP.field('Type', `<ui5-select class="f-t" accessible-name="Type"><ui5-option value="" ${!v.type ? 'selected' : ''}>All</ui5-option>${Object.entries(KIND).map(([k, l]) => `<ui5-option value="${k}" ${v.type === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>`)}
      ${LP.field('Scenario', `<ui5-select class="f-s" accessible-name="Scenario"><ui5-option value="" ${!v.scen ? 'selected' : ''}>All</ui5-option>${scens.map(s => `<ui5-option value="${esc(s)}" ${v.scen === s ? 'selected' : ''}>${esc(s)}</ui5-option>`).join('')}</ui5-select>`)}</div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Apply</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { f.af = { type: $('.f-t', d).selectedOption.value, scen: $('.f-s', d).selectedOption.value }; close(); render(); });
    $('.no', d).addEventListener('click', close);
  }
  // reads a chosen file and counts its records and columns (used by the wizards and the job checks): done({ text, rows, cols })
  const readData = (f, done) => { const rd = new FileReader(); rd.onload = () => { const text = String(rd.result || ''); const OS = window.AIC && AIC.os; const i = OS ? OS.info(f.name, text) : { rows: 0, cols: [] }; done({ text, rows: i.rows, cols: i.cols }); }; rd.readAsText(f); };
  // Add a new Artifact (SAP Help screenshot and tutorial screenshot): Upload File | Existing URL
  function addArtifactDlg() {
    const oss = LP.inRg(ai().osSecrets).map(s => s.name); if (!oss.includes('default')) oss.unshift('default');
    const v = { mode: 'upload', scen: '', name: '', desc: '', os: oss[0], sub: '', ow: true, file: null, url: '', subpath: '', labels: [], showLabels: false };
    const { d, close } = dialogShell('Add a new Artifact', 'xl'); d.classList.add('lp-dlg', 'op-adlg'); let errs = {};
    const ctUrl = () => `ai://${v.os}${v.sub.trim() ? '/' + v.sub.trim().replace(/^\/+|\/+$/g, '') : ''}`;
    const valid = () => v.scen && v.name.trim() && v.os && (v.mode === 'upload' ? v.file : v.sub.trim());
    const row = (label, inner, req, info) => `<div class="op-frow"><ui5-label show-colon ${req ? 'required' : ''}>${label}</ui5-label><div class="op-fin">${inner}${info ? `<ui5-icon name="information" class="op-info" tooltip="${esc(info)}"></ui5-icon>` : ''}</div></div>`;
    const draw = () => {
      d.innerHTML = `<div class="dlg-content op-aform"><div class="op-fsh">General Information</div>
        ${row('Registration Mode', `<ui5-segmented-button class="a-mode" accessible-name="Registration Mode"><ui5-segmented-button-item data-v="upload" ${v.mode === 'upload' ? 'selected' : ''}>Upload File</ui5-segmented-button-item><ui5-segmented-button-item data-v="url" ${v.mode === 'url' ? 'selected' : ''}>Existing URL</ui5-segmented-button-item></ui5-segmented-button>`, true, 'Upload File: the file is uploaded to the object store and registered. Existing URL: register data that is already in the object store.')}
        ${row('Select Scenario', `<ui5-input class="a-scen op-vh" value="${esc(v.scen)}" placeholder="Select a scenario" ${errs.scen ? 'value-state="Negative"' : ''} accessible-name="Select Scenario"><ui5-icon slot="icon" name="value-help" interactive class="a-scenvh"></ui5-icon></ui5-input>`, true)}
        ${row('Type', '<ui5-input readonly value="Dataset" accessible-name="Type"></ui5-input>', true)}
        ${row('Name', `<ui5-input class="a-name" value="${esc(v.name)}" placeholder="Enter name" ${errs.name ? `value-state="Negative"><div slot="valueStateMessage">${errs.name}</div` : ''} accessible-name="Name"></ui5-input>`, true)}
        ${row('Description', `<ui5-input class="a-desc" value="${esc(v.desc)}" placeholder="Describe your artifact" accessible-name="Description"></ui5-input>`)}
        <div class="op-fsh">${v.mode === 'upload' ? 'Upload File' : 'Artifact URL'}</div>
        ${row('Select Object Store', `<ui5-select class="a-os" accessible-name="Select Object Store">${oss.map(o => `<ui5-option value="${esc(o)}" ${v.os === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>`, true)}
        ${v.mode === 'upload' ? `${row('Sub-folder path', `<ui5-input class="a-sub" value="${esc(v.sub)}" placeholder="(Optional) Enter folder path relative to object store" accessible-name="Sub-folder path"></ui5-input>`, false, 'The folder in the object store, relative to the path prefix of the object store secret. It is created if it does not exist.')}
          ${row('Overwrite existing file', `<ui5-segmented-button class="a-ow" accessible-name="Overwrite existing file"><ui5-segmented-button-item data-v="1" ${v.ow ? 'selected' : ''}>Yes</ui5-segmented-button-item><ui5-segmented-button-item data-v="0" ${v.ow ? '' : 'selected'}>No</ui5-segmented-button-item></ui5-segmented-button>`, true)}
          ${row('Select file', `<ui5-file-uploader class="a-file" placeholder="Browse or drop a file" accept=".csv,.json,.jsonl" ${errs.file ? 'value-state="Negative"' : ''} value="${esc(v.file ? v.file.name : '')}" accessible-name="Select file"></ui5-file-uploader>`, true)}`
        : row('Sub-folder path', `<ui5-input class="a-sub" value="${esc(v.sub)}" placeholder="Enter folder or file path relative to object store" ${errs.sub ? `value-state="Negative"><div slot="valueStateMessage">${errs.sub}</div` : ''} accessible-name="Sub-folder path"></ui5-input>`, true, 'The folder (or a single file) in the object store where your data already is, relative to the path prefix of the object store secret. Files below it are part of the artifact; a job names the file it reads relative to this URL.')}
        <div class="op-ctu"><span class="l">Constructed artifact URL:</span><span class="u">${esc(ctUrl())}</span></div>
        ${v.showLabels ? `<div class="op-lblh"><b>Labels (${v.labels.length})</b><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Label" class="a-ladd"></ui5-button></div>
          <table class="op-ltab"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${v.labels.map((l, i) => `<tr><td><div class="op-lk"><span class="pre">ext.ai.sap.com/</span><ui5-input class="a-lk" data-i="${i}" value="${esc(l.k)}" accessible-name="Label key ${i + 1}"></ui5-input></div></td><td><ui5-input class="a-lv" data-i="${i}" value="${esc(l.v)}" accessible-name="Label value ${i + 1}"></ui5-input></td><td><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="a-ldel" data-i="${i}"></ui5-button></td></tr>`).join('')}</tbody></table>`
        : '<div class="op-addl"><ui5-link class="a-lbl">Add Labels</ui5-link><span>(Click to add label annotations to your artifact)</span></div>'}
        </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" ${valid() ? '' : 'disabled'}>Add</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      const upd = () => { $('.ok', d).disabled = !valid(); const u = $('.op-ctu .u', d); if (u) u.textContent = ctUrl(); };
      $('.a-mode', d).addEventListener('selection-change', e => { v.mode = e.detail.selectedItems[0].dataset.v; errs = {}; draw(); });
      const pickScen = () => showMenu($('.a-scen', d), [SC_E, SC_O].map(s => ({ label: s, fn: () => { v.scen = s; errs.scen = ''; draw(); } })));
      $('.a-scen', d).addEventListener('click', pickScen);
      $('.a-name', d).addEventListener('input', e => { v.name = e.target.value; upd(); }); $('.a-desc', d).addEventListener('input', e => { v.desc = e.target.value; });
      $('.a-os', d).addEventListener('change', e => { v.os = e.detail.selectedOption.value; upd(); });
      $('.a-sub', d).addEventListener('input', e => { v.sub = e.target.value; upd(); });
      if (v.mode === 'upload') {
        $('.a-ow', d).addEventListener('selection-change', e => { v.ow = e.detail.selectedItems[0].dataset.v === '1'; });
        $('.a-file', d).addEventListener('change', e => { const f = e.detail.files && e.detail.files[0]; if (f) { v.file = f; readFile(f); } upd(); });
      }
      const al = $('.a-lbl', d); if (al) al.addEventListener('click', () => { v.showLabels = true; v.labels.push({ k: '', v: '' }); draw(); });
      const la = $('.a-ladd', d); if (la) la.addEventListener('click', () => { v.labels.push({ k: '', v: '' }); draw(); });
      $$('.a-lk', d).forEach(i => i.addEventListener('input', () => { v.labels[+i.dataset.i].k = i.value; }));
      $$('.a-lv', d).forEach(i => i.addEventListener('input', () => { v.labels[+i.dataset.i].v = i.value; }));
      $$('.a-ldel', d).forEach(b => b.addEventListener('click', () => { v.labels.splice(+b.dataset.i, 1); draw(); }));
      $('.ok', d).addEventListener('click', submit); $('.no', d).addEventListener('click', close);
    };
    const readFile = f => readData(f, r => { v.text = r.text; v.fileInfo = r; });
    const submit = () => {
      errs = {}; if (!/^[\w.-]{1,64}$/.test(v.name.trim())) errs.name = 'Use letters, digits, hyphens (-), underscores (_) and periods (.) only';
      if (Object.values(errs).some(Boolean)) { draw(); return; }
      const t = now(); const fname = v.file ? v.file.name : v.sub.trim().split('/').pop() || 'data.csv'; const OS = window.AIC && AIC.os; const rs = OS ? OS.resolve(ctUrl(), ai().rg) : null;
      const x = { id: guid(), name: v.name.trim(), desc: v.desc.trim(), kind: 'dataset', scenario: v.scen, url: ctUrl(), labels: v.labels.filter(l => l.k.trim()).map(l => ({ k: 'ext.ai.sap.com/' + l.k.trim(), v: l.v.trim() })),
        created: t, modified: t, rg: ai().rg, files: [{ path: fname, type: /\.csv$/i.test(fname) ? 'csv' : /\.jsonl$/i.test(fname) ? 'jsonl' : 'json', rows: (v.fileInfo || {}).rows ?? 50, cols: (v.fileInfo || {}).cols && v.fileInfo.cols.length ? v.fileInfo.cols : ['prompt', 'reference'] }] };
      if (rs && !rs.err && rs.bucket) x.os = { bucket: rs.bucket, prefix: rs.prefix };
      if (v.mode === 'upload' && x.os && v.text != null) { OS.put(rs.bucket, [rs.prefix, fname].filter(Boolean).join('/'), v.text); if (window.PR) PR.emit('s3-put', { bucket: rs.bucket, key: OS.key([rs.prefix, fname].filter(Boolean).join('/')), via: 'launchpad' }); }
      if (v.mode === 'url') { // data that is already in the object store: the files under the URL (or what other artifacts know about them)
        const inOs = x.os ? OS.files(x.url, ai().rg) : [];
        const known = op().artifacts.flatMap(a => (a.files || []).map(f => [`${a.url.replace(/\/$/, '')}/${f.path}`, f]));
        const one = known.find(([u]) => u === x.url); const under = known.filter(([u]) => u.startsWith(x.url + '/'));
        if (inOs.length) x.files = inOs; else if (one) x.files = [Object.assign({}, one[1], { path: one[1].path.split('/').pop() })]; else if (under.length) x.files = under.map(([u, f]) => Object.assign({}, f, { path: u.slice(x.url.length + 1) }));
      }
      op().artifacts.push(x); close(); OF().af.type = ''; if (window.PR) PR.emit('op-artifact', { name: x.name, scenario: x.scenario, url: x.url, mode: v.mode, labels: x.labels.map(l => `${l.k}=${l.v}`), files: x.files.map(f => f.path), rg: x.rg }); commit(`Artifact ${x.name} added`);
    };
    draw();
  }
  LP.opAddArtifact = addArtifactDlg;
  const openCompare = rs => { U.op.cmp = null; if (window.PR) PR.emit('op-compare', { ids: rs.map(r => r.id), tpls: rs.map(r => r.tpl || r.oc || '') }); go(L('optimizations/compare') + '?ids=' + rs.map(r => r.id).join(',')); };
  /* Update File (SAP Help "Add an Artifact for Optimizations": users can update their artifact with new contents on the artifact
     details view): the chosen file goes into the folder of the artifact, a file with the same name is replaced. Jobs that ran
     before keep the version they read. */
  const canUpdate = x => !!(x.kind === 'dataset' && x.os && x.os.bucket && window.AIC && AIC.os);
  function updateFileDlg(x) {
    const { d, close } = dialogShell('Update File', ''); d.classList.add('lp-dlg', 'op-udlg'); let f = null, data = null;
    d.innerHTML = `<div class="dlg-content lp-form"><p class="op-dnote">Upload new contents for <b>${esc(x.name)}</b>. The file is stored in <span class="mono-ish">${esc(x.url)}</span>. A file with the same name is replaced.</p>
      ${LP.field('Select file', '<ui5-file-uploader class="u-file" placeholder="Browse or drop a file" accept=".csv,.json,.jsonl" accessible-name="Select file"></ui5-file-uploader>', true)}<div class="op-fhint u-hint"></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" disabled>Update</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
    $('.u-file', d).addEventListener('change', e => { f = e.detail.files && e.detail.files[0]; if (f) readData(f, r => { data = r; $('.u-hint', d).textContent = `${(x.files || []).some(y => y.path.split('/').pop() === f.name) ? 'Replaces' : 'Adds'} ${f.name}: ${r.rows} records, columns: ${r.cols.join(', ')}`; $('.ok', d).disabled = false; }); });
    $('.ok', d).addEventListener('click', () => { close(); LP.opPutFile(x, f.name, data.text); commit(`${f.name} updated`); }); $('.no', d).addEventListener('click', close);
  }
  // stores new contents for a file of a dataset artifact; up to three older versions stay for the jobs that read them
  LP.opPutFile = (x, name, text) => {
    const OS = AIC.os; const known = (x.files || []).find(y => y.path === name || y.path.split('/').pop() === name); const single = String(x.os.prefix || '').split('/').pop() === name; const path = known ? known.path : name;
    const key = single ? x.os.prefix : [x.os.prefix, path].filter(Boolean).join('/'); const old = OS.get(x.os.bucket, key);
    OS.put(x.os.bucket, key, text, old && old.text ? { prev: [{ t: old.t, text: old.text }].concat(old.prev || []).slice(0, 3) } : {});
    const i = OS.info(name, text); const file = { path, type: i.type, rows: i.rows, cols: i.cols }; if (known) Object.assign(known, file); else (x.files = x.files || []).push(file); x.modified = now(); save();
    if (window.PR) { PR.emit('s3-put', { bucket: x.os.bucket, key: OS.key(key), via: 'launchpad' }); PR.emit('op-artifact-file', { id: x.id, name: x.name, file: path, rows: i.rows, replaced: !!known }); }
  };
  function artPage(x) {
    const used = jobs().filter(j => j.cfg.ds === x.id || j.outIds.includes(x.id));
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Artifact Details' }))}<div class="lp-tl"><h1>${esc(x.name)}</h1><div class="acts">${canUpdate(x) ? `<ui5-button class="op-upd" data-cb="${cb(() => updateFileDlg(x))}">Update File</ui5-button>` : ''}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button></div></div>
        <div class="op-attrs">${[['ID', idCell(x.id)], ['Type', KIND[x.kind] || x.kind], ['Scenario', esc(x.scenario)], ['Created On', dt(x.created)], ['Modified On', dt(x.modified)]].map(([k, v]) => `<div class="a"><div class="k">${k}:</div><div class="v">${v}</div></div>`).join('')}</div></div>
      <div class="lp-body op-dbody">
        ${LP.sec('gen', 'General Information', `<div class="op-kvs">${kvRow('URL', `<span class="mono-ish">${esc(x.url)}</span> <ui5-icon name="copy" interactive class="op-cpy" title="Copy URL" data-cb="${cb(() => copy(x.url))}"></ui5-icon>`)}${kvRow('Description', esc(x.desc || '-'))}</div>`)}
        ${x.files && x.files.length ? LP.sec('files', `Files (${x.files.length})`, `<table class="pm-tab op-tab"><thead><tr><th>Path</th><th>File Type</th><th>Records</th><th>Columns</th></tr></thead><tbody>${x.files.map(f => `<tr><td class="mono-ish">${esc(f.path)}</td><td>${f.type.toUpperCase()}</td><td>${f.rows}</td><td>${esc(f.cols.join(', '))}</td></tr>`).join('')}</tbody></table>`) : ''}
        ${LP.sec('labels', `Labels (${x.labels.length})`, x.labels.length ? `<table class="pm-tab op-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${x.labels.map(l => `<tr><td>${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('')}</tbody></table>` : '<p class="op-none">No labels.</p>')}
        ${LP.sec('jobs', `Jobs (${used.length})`, used.length ? `<table class="pm-tab op-tab"><thead><tr><th>ID</th><th>Status</th><th>Use</th><th>Created On</th><th class="nav"></th></tr></thead><tbody>${used.map(j => `<tr tabindex="0" data-cb="${cb(() => go(L('optimizations/job/' + j.id)))}"><td>${j.id}</td><td>${stHtml(j.status)}</td><td>${j.cfg.ds === x.id ? 'Input' : 'Output'}</td><td>${esc(LP.ts(j.created))}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')}</tbody></table>` : '<p class="op-none">No job uses this artifact yet.</p>')}
      </div>`;
    return { full: true, cls: 'lp-page op-page', html };
  }

  /* Metric Evaluators tab: cards with filters (as on the wizard's metric step), Create opens the custom metric wizard */
  const mFilter = (list, f, q) => list.filter(m => (!f.scen || m.scenario === f.scen) && (!(f.llm || f.comp) || (f.llm && m.method === 'LLM-as-a-judge') || (f.comp && m.method === 'Computed'))
    && (!f.imp || m.managedBy === 'imperative') && (!f.sys || m.system) && (!q || m.name.toLowerCase().includes(String(q).toLowerCase()))).sort((x, y) => (x.system === y.system ? 0 : x.system ? 1 : -1) || x.name.localeCompare(y.name));
  LP.opMFilter = mFilter;
  // one card (wizard screenshots): checkbox, system icon, name, version, description with Show More, Reference Required, Scenario, Managed By, Required Variables, tags
  function metricCard(m, o) {
    o = o || {}; const sel = o.sel && o.sel.includes(m.id); const sm = (U.opSM = U.opSM || {})[m.id];
    return `<div class="op-mcard ${sel ? 'sel' : ''} ${o.single ? 'single' : ''}" tabindex="0" data-id="${m.id}" ${o.open ? `data-cb="${cb(() => go(L('optimizations/metric/' + m.id)))}"` : ''}>
      <div class="op-mtop">${o.check ? `<ui5-checkbox class="op-mck" ${sel ? 'checked' : ''} accessible-name="Select ${esc(m.name)}"></ui5-checkbox>` : ''}<span class="grow"></span>${m.exp ? '<span class="op-mic exp" title="Experimental"><ui5-icon name="lab"></ui5-icon></span>' : ''}${m.system ? '<span class="op-mic" title="System Predefined"><ui5-icon name="document-text"></ui5-icon></span>' : '<span class="op-mic cust" title="Custom"><ui5-icon name="user-edit"></ui5-icon></span>'}</div>
      <div class="op-mname">${esc(m.name)}</div><div class="op-mver">${esc(m.version)}</div>
      <div class="op-mdesc ${sm ? 'full' : ''}">${esc(m.desc)}</div>${m.desc.length > 90 ? `<ui5-link class="op-msm" data-sm="${m.id}">${sm ? 'Show Less' : 'Show More'}</ui5-link>` : ''}
      <div class="op-mkv"><div class="k">Reference Required:</div><div>${m.ref ? 'Yes' : 'No'}</div><div class="k">Scenario:</div><div>${esc(m.scenario)}</div><div class="k">Managed By:</div><div>${esc(m.managedBy)}</div>${m.vars.length ? `<div class="k">Required Variables:</div><div>${esc(m.vars.join(', '))}</div>` : ''}</div>
      <div class="op-mtags"><span class="op-tag">${m.scenario === SC_O ? 'Optimization' : 'Evaluation'}</span><span class="op-tag">${m.method}</span></div></div>`;
  }
  function metricCards(list, o) { return list.map(m => metricCard(m, o)).join('') || '<div class="op-mnone">No metric evaluators match the filters.</div>'; }
  LP.opMetricCard = metricCard; LP.opMetricCards = metricCards;
  // filter panel shared with the wizards (screenshot "2. Select Metric": Scenario, Evaluation Method, Managed By, Included Types)
  LP.opFilterPanel = (f, scens, fixedScen) => `<div class="op-mfil ${f.hide ? 'hidden' : ''}"><div class="op-mfh"><span>Filters</span><span class="grow"></span><ui5-button design="Transparent" icon="collapse-all" tooltip="Collapse All" class="mf-col"></ui5-button><ui5-button design="Transparent" icon="reset" tooltip="Reset All" class="mf-rst"></ui5-button></div>
      ${[['scen', 'Scenario', `<ui5-select class="mf-scen" accessible-name="Scenario" ${fixedScen ? 'disabled' : ''}><ui5-option value="" ${!f.scen ? 'selected' : ''}></ui5-option>${scens.map(s => `<ui5-option value="${esc(s)}" ${f.scen === s ? 'selected' : ''}>${esc(s)}</ui5-option>`).join('')}</ui5-select>`],
        ['meth', 'Evaluation Method', `<ui5-checkbox class="mf-llm" text="LLM-as-a-judge" ${f.llm ? 'checked' : ''}></ui5-checkbox><ui5-checkbox class="mf-comp" text="Computed" ${f.comp ? 'checked' : ''}></ui5-checkbox>`],
        ['mb', 'Managed By', `<ui5-checkbox class="mf-imp" text="Imperative" ${f.imp ? 'checked' : ''}></ui5-checkbox>`],
        ['inc', 'Included Types', `<div class="mf-sysw"><ui5-checkbox class="mf-sys" ${f.sys ? 'checked' : ''} accessible-name="System Predefined"></ui5-checkbox><span class="op-mic"><ui5-icon name="document-text"></ui5-icon></span><span>System Predefined</span></div>`]]
        .map(([k, l, inner]) => `<div class="op-mfg ${(f.closed || {})[k] ? 'closed' : ''}" data-k="${k}"><div class="op-mfl"><ui5-icon name="${(f.closed || {})[k] ? 'navigation-right-arrow' : 'navigation-down-arrow'}" interactive class="mf-tg"></ui5-icon><span>${l}:</span><ui5-button design="Transparent" icon="reset" tooltip="Reset" class="mf-r1" data-k="${k}"></ui5-button></div><div class="op-mfc">${inner}</div></div>`).join('')}</div>`;
  LP.opWireMetricFilters = (root, f, redraw) => {
    if (!root) return; const q = s => root.querySelector(s);
    const sc = q('.mf-scen'); if (sc) sc.addEventListener('change', e => { f.scen = e.detail.selectedOption.value; redraw(); });
    [['.mf-llm', 'llm'], ['.mf-comp', 'comp'], ['.mf-imp', 'imp'], ['.mf-sys', 'sys']].forEach(([s, k]) => { const c = q(s); if (c) c.addEventListener('change', () => { f[k] = c.checked; redraw(); }); });
    root.querySelectorAll('.mf-r1').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; if (k === 'scen' && !(q('.mf-scen') || {}).disabled) f.scen = ''; if (k === 'meth') { f.llm = false; f.comp = false; } if (k === 'mb') f.imp = false; if (k === 'inc') f.sys = false; redraw(); }));
    const r = q('.mf-rst'); if (r) r.addEventListener('click', () => { if (!(q('.mf-scen') || {}).disabled) f.scen = ''; f.llm = f.comp = f.imp = f.sys = false; redraw(); });
    const c = q('.mf-col'); if (c) c.addEventListener('click', () => { const all = ['scen', 'meth', 'mb', 'inc']; f.closed = f.closed || {}; const shut = !all.every(k => f.closed[k]); all.forEach(k => { f.closed[k] = shut; }); redraw(); });
    root.querySelectorAll('.mf-tg').forEach(t => t.addEventListener('click', () => { const k = t.closest('.op-mfg').dataset.k; f.closed = f.closed || {}; f.closed[k] = !f.closed[k]; redraw(); }));
    const tg = q('.mf-hide'); if (tg) tg.addEventListener('click', () => { f.hide = !f.hide; redraw(); });
    root.addEventListener('click', e => { const l = e.target.closest('.op-msm'); if (l) { e.stopPropagation(); e.preventDefault(); U.opSM = U.opSM || {}; U.opSM[l.dataset.sm] = !U.opSM[l.dataset.sm]; redraw(); } }, true);
  };
  function metricsTab() {
    const f = OF().mf; const list = mFilter(metrics(), f, OF().mq); const scens = [...new Set(metrics().map(m => m.scenario))];
    return `${learn('A <b>metric evaluator</b> scores each response of a run. <b>Computed</b> metrics (BLEU, ROUGE, BERT Score, Exact Match, JSON Schema Match, content filter flags) are calculated; <b>LLM-as-a-judge</b> metrics ask a judge model (${JUDGE.name}) to rate the response from 1 to 5 against a rubric. Metrics that need a <b>reference</b> read the expected answer from the dataset. Create your own LLM-as-a-judge metric with <b>Create</b>.', 'docs')}
      <div class="op-mwrap ${f.hide ? 'nof' : ''}">${LP.opFilterPanel(f, scens)}
      <div class="op-mright"><div class="op-mbar"><h2 id="opMcnt">Metric Evaluators (${list.length})</h2><span class="grow"></span><ui5-input class="op-mq" placeholder="Search" value="${esc(OF().mq)}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <ui5-button design="Emphasized" class="op-mcreate" data-cb="${cb(() => { U.ow = null; go(L('optimizations/new/metric')); })}">Create</ui5-button><ui5-button icon="${f.hide ? 'show' : 'hide'}" tooltip="${f.hide ? 'Show Filters' : 'Hide Filters'}" class="mf-hide"></ui5-button></div>
        <div class="op-mcards" id="opMcards">${metricCards(list, { open: true })}</div></div></div>`;
  }
  function metricPage(m) {
    const f = OF(); const tab = f.mtab === 'model' && m.model ? 'model' : 'def'; const vers = metrics().filter(x => x.name === m.name).sort((a, b) => a.version.localeCompare(b.version));
    const df = m.def || {};
    const defHtml = m.def ? `<div class="op-kvs">${kvRow('Evaluation Method', esc(m.method))}${kvRow('Metric Type', esc(df.type || 'structured'))}${kvRow('Output Type', df.outType === 'text' ? 'Text' : 'Numeric')}${kvRow('Properties', esc((df.props || []).join(', ')))}</div>
        <h3 class="op-h3">Evaluation Task</h3><p class="op-pre">${esc(df.task)}</p><h3 class="op-h3">Definition</h3><p class="op-pre">${esc(df.definition)}</p>${df.criteria ? `<h3 class="op-h3">Criteria</h3><p class="op-pre">${esc(df.criteria)}</p>` : ''}
        <h3 class="op-h3">Rating Rubric (${(df.rubric || []).length})</h3><table class="pm-tab op-tab"><thead><tr><th>Rating</th><th>Rule</th></tr></thead><tbody>${(df.rubric || []).map(x => `<tr><td>${esc(x.rating)}</td><td>${esc(x.rule)}</td></tr>`).join('')}</tbody></table>
        ${(df.steps || []).length ? `<h3 class="op-h3">Evaluation Steps (${df.steps.length})</h3><ol class="op-steps">${df.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
        ${(df.examples || []).length ? `<h3 class="op-h3">Few-Shot Examples (${df.examples.length})</h3><table class="pm-tab op-tab"><thead><tr><th>Prompt</th><th>Response</th><th>Reference</th><th>Rating</th><th>Explanation</th></tr></thead><tbody>${df.examples.map(x => `<tr><td>${esc(x.prompt)}</td><td>${esc(x.response)}</td><td>${esc(x.reference || '')}</td><td>${esc(x.rating)}</td><td>${esc(x.explanation)}</td></tr>`).join('')}</tbody></table>` : ''}`
      : `<div class="op-kvs">${kvRow('Evaluation Method', 'Computed')}${kvRow('Output', m.kind === 'bool' ? 'Boolean per response; the run reports true_count and false_count' : 'Number between 0 and 1 per response; the run reports mean, median, stddev, p90 and p95')}${kvRow('Reference Required', m.ref ? 'Yes' : 'No')}${kvRow('Required Variables', esc(m.vars.join(', ') || '-'))}</div><h3 class="op-h3">Description</h3><p class="op-pre">${esc(m.desc)}</p>`;
    const modelHtml = m.model ? `<div class="op-kvs">${kvRow('Judge Model', esc(mLabel(m.model.name)))}${kvRow('Model Name', esc(m.model.name))}${kvRow('Model Version', esc(m.model.version))}</div><h3 class="op-h3">Parameters</h3><table class="pm-tab op-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${Object.entries(m.model.params || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : '';
    const acts = `${m.system ? '' : `<ui5-button design="Transparent" icon="edit" tooltip="Edit" class="op-medit" data-cb="${cb(() => { U.ow = null; U.owFrom = { metric: m.id, edit: true }; go(L('optimizations/new/metric')); })}"></ui5-button>`}
      ${m.def ? `<ui5-button class="op-mdup" data-cb="${cb(() => { U.ow = null; U.owFrom = { metric: m.id }; go(L('optimizations/new/metric')); })}">Duplicate</ui5-button>` : ''}
      ${m.system ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete Revision" class="op-mdel" data-cb="${cb(() => confirmDlg('Delete Revision', `<p>Delete version ${esc(m.version)} of ${esc(m.name)}? ${vers.length < 2 ? 'This is its only version, so the metric is deleted.' : ''}</p>`, () => { op().metrics = op().metrics.filter(x => x !== m); const nx = vers.find(x => x !== m); go(L(nx ? 'optimizations/metric/' + nx.id : 'optimizations?tab=metrics')); commit(`Version ${m.version} of ${m.name} deleted`); }, 'Delete', true))}"></ui5-button>`}`;
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Metric Details' }))}<div class="lp-tl"><h1>${esc(m.name)}</h1><div class="acts">${acts}</div></div>
        <div class="op-attrs">${[['Version', vers.length > 1 ? `<ui5-select class="op-mvsel" accessible-name="Version">${vers.map(x => `<ui5-option value="${x.id}" ${x === m ? 'selected' : ''}>${esc(x.version)}</ui5-option>`).join('')}</ui5-select>` : esc(m.version)], ['ID', idCell(m.id)], ['Scenario', esc(m.scenario)], ['Managed By', esc(m.managedBy)], ['Created On', esc(LP.ts(m.created))]].map(([k, v]) => `<div class="a"><div class="k">${k}:</div><div class="v">${v}</div></div>`).join('')}</div>
        <div class="op-mtags hd">${m.system ? '<span class="op-tag">System Predefined</span>' : '<span class="op-tag">Custom</span>'}${m.exp ? '<span class="op-tag">Experimental</span>' : ''}</div>
        <ui5-tabcontainer class="pm-tabs op-mtabs" collapsed fixed><ui5-tab text="Definition" data-t="def" ${tab === 'def' ? 'selected' : ''}></ui5-tab>${m.model ? `<ui5-tab text="Model Configuration" data-t="model" ${tab === 'model' ? 'selected' : ''}></ui5-tab>` : ''}</ui5-tabcontainer></div>
      <div class="lp-body op-dbody"><div class="lp-card op-dcard">${tab === 'model' ? modelHtml : defHtml}</div></div>`;
    return { full: true, cls: 'lp-page op-page', html, after: () => {
      $('.op-mtabs').addEventListener('tab-select', ev => { f.mtab = ev.detail.tab.dataset.t; render(); });
      const vs = $('.op-mvsel'); if (vs) vs.addEventListener('change', e => go(L('optimizations/metric/' + e.detail.selectedOption.value)));
    } };
  }

  /* Jobs tab: select jobs to Stop or Delete (Help: only running or pending jobs stop; Completed, Dead, Stopped or Unknown jobs delete) */
  const CAN_STOP = ['PENDING', 'RUNNING'], CAN_DEL = ['COMPLETED', 'DEAD', 'STOPPED', 'UNKNOWN'];
  function jobsTab() {
    const f = OF(); const all = jobs(); f.jsel = f.jsel.filter(id => all.some(j => j.id === id));
    const list = all.filter(j => (!f.jf.status || j.status === f.jf.status) && (!f.jf.id || j.id === f.jf.id)).sort((x, y) => String(y.created).localeCompare(String(x.created)));
    const sel = f.jsel.map(jobById).filter(Boolean);
    const tok = [f.jf.id && [`ID: ${f.jf.id}`, () => { f.jf.id = ''; render(); }], f.jf.status && [`Status: ${f.jf.status}`, () => { f.jf.status = ''; render(); }]].filter(Boolean);
    return `${learn('A <b>job</b> is an SAP AI Core <b>execution</b> of the genai-evaluations or genai-optimizations executable. It reads the dataset artifact, calls the models through your orchestration deployment, writes runs with metrics and output artifacts, then ends as COMPLETED (or DEAD on an error). Open a job for its status messages and logs.', 'docs')}
      <div class="lp-card op-card"><div class="op-tbar"><h2>Jobs (${list.length})</h2><span class="grow"></span>
        <ui5-button class="op-jstop" ${sel.some(j => CAN_STOP.includes(j.status)) ? '' : 'disabled'} data-cb="${cb(() => stopJobs(sel))}">Stop</ui5-button>
        <ui5-button class="op-jdel" ${sel.some(j => CAN_DEL.includes(j.status)) ? '' : 'disabled'} data-cb="${cb(() => delJobs(sel))}">Delete</ui5-button><span class="op-sep"></span>
        <ui5-button design="Transparent" icon="filter" tooltip="Filter" class="op-jfilter" data-cb="${cb(() => jobFilterDlg())}"></ui5-button></div>
        ${tokens(tok, () => { f.jf = { status: '', id: '' }; render(); })}
        <div class="op-tscroll"><table class="pm-tab op-tab op-jtab"><thead><tr><th class="ck"><ui5-checkbox ${list.length && list.every(j => f.jsel.includes(j.id)) ? 'checked' : ''} accessible-name="Select all" data-cb="${cb(el => { f.jsel = el.checked ? list.map(j => j.id) : []; render(); })}"></ui5-checkbox></th><th>ID</th><th>Status</th><th>Task</th><th>Configuration</th><th>Created On</th><th>Duration</th><th class="nav"></th></tr></thead>
        <tbody>${list.map(j => `<tr tabindex="0" class="${f.jsel.includes(j.id) ? 'sel' : ''}" data-cb="${cb(() => { f.jtab = 'overview'; go(L('optimizations/job/' + j.id)); })}"><td class="ck"><ui5-checkbox ${f.jsel.includes(j.id) ? 'checked' : ''} accessible-name="Select ${j.id}" data-cb="${cb(el => { f.jsel = el.checked ? f.jsel.concat(j.id) : f.jsel.filter(x => x !== j.id); render(); })}"></ui5-checkbox></td>
          <td><b>${j.id}</b></td><td>${stHtml(j.status)}</td><td>${j.kind}</td><td>${esc(j.conf)}</td><td>${esc(LP.ts(j.created))}</td><td>${j.started ? dur(j.started, j.finished) : '-'}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')
          || `<tr class="none"><td colspan="8">${all.length ? 'No jobs match the filters.' : 'No jobs yet.'}</td></tr>`}</tbody></table></div></div>`;
  }
  function jobFilterDlg() {
    const f = OF(); const { d, close } = dialogShell('Filter Jobs', ''); d.classList.add('lp-dlg');
    d.innerHTML = `<div class="dlg-content lp-form"><p class="op-dnote">Your input must be an exact match.</p>${LP.field('ID', `<ui5-input class="f-i" value="${esc(f.jf.id)}" accessible-name="ID"></ui5-input>`)}
      ${LP.field('Status', `<ui5-select class="f-s" accessible-name="Status"><ui5-option value="">All</ui5-option>${Object.keys(ST).map(s => `<ui5-option value="${s}" ${f.jf.status === s ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select>`)}</div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Apply</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
    $('.ok', d).addEventListener('click', () => { f.jf = { id: $('.f-i', d).value.trim(), status: $('.f-s', d).selectedOption.value }; close(); render(); });
    $('.no', d).addEventListener('click', close);
  }
  function stopJobs(list) {
    const ok = list.filter(j => CAN_STOP.includes(j.status)); const skip = list.length - ok.length;
    confirmDlg('Stop', `<p>Stop ${ok.length === 1 ? `job ${ok[0].id}` : `${ok.length} jobs`}? Runs that are not finished are not written.${skip ? ` ${skip} selected job${skip > 1 ? 's are' : ' is'} not running or pending and ${skip > 1 ? 'are' : 'is'} skipped.` : ''}</p>`, () => {
      const t = now(); ok.forEach(j => { j.status = 'STOPPED'; j.target = 'STOPPED'; j.finished = t; j.changed = t; j._doneAt = null; j._runAt = null; j.msgs.push({ t, status: 'STOPPED', sev: 'Warning', msg: 'Execution stopped by user.' }); log(j, t, 'Received stop request, execution stopped.'); });
      OF().jsel = []; commit(`${ok.length} job${ok.length > 1 ? 's' : ''} stopped`);
    }, 'Stop');
  }
  function delJobs(list, after) {
    const ok = list.filter(j => CAN_DEL.includes(j.status)); const skip = list.length - ok.length;
    confirmDlg('Delete', `<p>Delete ${ok.length === 1 ? `job ${ok[0].id}` : `${ok.length} jobs`}? Their runs stay in the Runs tab.${skip ? ` ${skip} selected job${skip > 1 ? 's' : ''} can't be deleted in ${skip > 1 ? 'their' : 'its'} current status and ${skip > 1 ? 'are' : 'is'} skipped.` : ''}</p>`, () => {
      op().jobs = op().jobs.filter(j => !ok.includes(j)); OF().jsel = []; if (window.PR) PR.emit('opjob-delete', { kinds: ok.map(j => j.kind), ids: ok.map(j => j.id) }); if (after) after(); commit(`${ok.length} job${ok.length > 1 ? 's' : ''} deleted`);
    }, 'Delete', true);
  }
  function duplicate(j) { U.ow = null; U.owFrom = { job: j.id }; go(L('optimizations/new/' + j.kind)); }

  /* Job Details (SAP Help screenshot): header with statuses and timestamps; Overview (Process Overview), Status, Metric Resource, Logs, Associated Runs */
  function jobPage(j) {
    const f = OF(); const tab = f.jtab || 'overview'; const rs = j.runIds.map(runById).filter(Boolean); const ds = artById(j.cfg.ds);
    const attrs = [['Current Status', stHtml(j.status)], ['Created On', esc(LP.ts(j.created))], ['Changed On', esc(LP.ts(j.changed))], ['Submitted On', esc(LP.ts(j.submitted))], ['Started On', esc(LP.ts(j.started) || '-')], ['Finished On', esc(LP.ts(j.finished) || '-')], ['Duration', j.started ? dur(j.started, j.finished) : '-']];
    const node = (icon, label, on) => `<div class="op-pn ${on || ''}"><div class="c"><ui5-icon name="${icon}"></ui5-icon></div><div class="l">${label}</div></div>`;
    const box = (title, lines, cls) => `<div class="op-pb ${cls || ''}"><div class="t">${title}</div><div class="b">${lines}</div></div>`;
    const outs = j.outIds.map(artById).filter(Boolean);
    const overview = `<div class="op-psec"><div class="op-psh"><b>Process Overview</b><span class="grow"></span><ui5-label>Collapse:</ui5-label><ui5-switch class="op-pcol" ${f.jcol ? 'checked' : ''} accessible-name="Collapse"></ui5-switch></div>
      <div class="op-proc"><div class="op-pline">${node('form', 'Executable')}<span class="ar">»</span>${node('documents', 'Input Artifacts')}<span class="ar">»</span>${node('action-settings', 'Configuration')}<span class="ar">»</span>${node('process', 'Execution', j.status === 'COMPLETED' ? 'ok' : j.status === 'DEAD' ? 'err' : j.status === 'RUNNING' ? 'run' : '')}<span class="ar">»</span>${node('documents', 'Output Artifacts')}</div>
      ${f.jcol ? '' : `<div class="op-pboxes">${box(EXEC[j.kind][0], `Scenario : ${EXEC[j.kind][0]}<br>Version : ${EXEC[j.kind][1]}`)}${box(ds ? esc(ds.name) : '-', ds ? `Type : ${ds.kind}<br>ID : ${ds.id}` : 'Deleted')}${box(esc(j.conf), '')}${box(j.id, stHtml(j.status), 'exec')}
        <div class="op-pouts">${outs.length ? outs.map(x => `<div class="op-pb lnk" data-cb="${cb(() => go(L('optimizations/artifact/' + x.id)))}"><div class="t">${esc(x.name)}</div><div class="b">Type : ${x.kind === 'dataset' ? 'dataset' : 'resultset'}<br>ID : ${x.id}</div></div>`).join('') : `<div class="op-pb empty"><div class="b">${j.status === 'DEAD' || j.status === 'STOPPED' ? 'No output artifacts.' : 'Written when the execution completes.'}</div></div>`}</div></div>`}</div></div>`;
    const statusT = `<table class="pm-tab op-tab"><thead><tr><th>Timestamp</th><th>Status</th><th>Severity</th><th>Message</th></tr></thead><tbody>${j.msgs.slice().reverse().map(m => `<tr><td class="nw">${esc(LP.ts(m.t))}</td><td>${stHtml(m.status)}</td><td><span class="op-sev ${m.sev.toLowerCase()}">${m.sev}</span></td><td class="op-msg">${esc(m.msg)}</td></tr>`).join('')}</tbody></table>`;
    const mres = rs.flatMap(r => Object.entries(r.num).map(([k, v]) => [r, k, v]).concat(r.opt && r.parent ? [[r, `${r.opt.metric}/optimized_score`, r.opt.after]] : []));
    const metricT = mres.length ? `<table class="pm-tab op-tab"><thead><tr><th>Run</th><th>Name</th><th>Value</th><th>Step</th><th>Timestamp</th></tr></thead><tbody>${mres.map(([r, k, v]) => `<tr><td>${esc(r.name)}</td><td>${esc(k)}</td><td>${v}</td><td>0</td><td class="nw">${esc(LP.ts(j.finished))}</td></tr>`).join('')}</tbody></table>` : `<p class="op-none">${j.status === 'COMPLETED' ? 'No metrics.' : 'Metrics are written when the execution completes.'}</p>`;
    const logsT = `<div class="op-logbar"><span class="grow"></span><ui5-button icon="download" class="op-logdl" data-cb="${cb(() => { const b = new Blob([j.logs.map(l => `${l.t} ${l.line}`).join('\n')], { type: 'text/plain' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${j.id}-logs.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); })}">Download</ui5-button></div>
      <div class="op-logs">${j.logs.map(l => `<div class="${/ERROR/.test(l.line) ? 'err' : ''}"><span class="ts">${esc(l.t)}</span> ${esc(l.line)}</div>`).join('') || '<div>No logs yet.</div>'}</div>`;
    const runsT = `<table class="pm-tab op-tab"><thead><tr><th>Run Name</th><th>Created On</th><th>Task</th><th class="nav"></th></tr></thead><tbody>${rs.map(r => `<tr tabindex="0" data-cb="${cb(() => go(L('optimizations/run/' + r.id)))}"><td><b>${esc(r.name)}</b></td><td>${esc(LP.ts(r.created))}</td><td>${r.task}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('') || `<tr class="none"><td colspan="4">No runs${j.status === 'COMPLETED' ? '' : ' yet'}.</td></tr>`}</tbody></table>
      ${rs.filter(r => r.task === 'evaluation').length >= 2 ? `<div class="op-cmpl"><ui5-button data-cb="${cb(() => openCompare(rs.slice(0, 5)))}">Compare Runs</ui5-button></div>` : ''}`;
    const T = [['overview', 'Overview'], ['status', 'Status'], ['metric', 'Metric Resource'], ['logs', 'Logs'], ['runs', `Associated Runs (${rs.length})`]];
    const html = `<div class="lp-head op-jhead ${f.jhide ? 'hd-col' : ''}">${crumbs(CR.concat({ label: 'Job Details' }))}<div class="lp-tl"><h1>${j.id}</h1><div class="acts">
        <ui5-button class="op-jdup" data-cb="${cb(() => duplicate(j))}">Duplicate</ui5-button><ui5-button class="op-jstop1" ${CAN_STOP.includes(j.status) ? '' : 'disabled'} data-cb="${cb(() => stopJobs([j]))}">Stop</ui5-button>
        <ui5-button class="op-jdel1" ${CAN_DEL.includes(j.status) ? '' : 'disabled'} data-cb="${cb(() => delJobs([j], () => go(L('optimizations?tab=jobs'))))}">Delete</ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { tick(); render(); })}"></ui5-button></div></div>
        ${f.jhide ? '' : `<div class="op-attrs">${attrs.map(([k, v]) => `<div class="a"><div class="k">${k}:</div><div class="v">${v}</div></div>`).join('')}</div><div class="op-attrs"><div class="a"><div class="k">Target Status:</div><div class="v">${stHtml(j.target)}</div></div></div>`}
        <div class="op-hdrctl"><ui5-button design="Transparent" icon="${f.jhide ? 'slim-arrow-down' : 'slim-arrow-up'}" tooltip="${f.jhide ? 'Expand Header' : 'Collapse Header'}" data-cb="${cb(() => { f.jhide = !f.jhide; render(); })}"></ui5-button><ui5-button design="Transparent" icon="pushpin-off" tooltip="Pin Header"></ui5-button></div>
        <ui5-tabcontainer class="pm-tabs op-jtabs" collapsed fixed>${T.map(([k, l]) => `<ui5-tab text="${l}" data-t="${k}" ${tab === k ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer></div>
      <div class="lp-body op-dbody op-jbody"><div class="lp-card op-dcard">${tab === 'status' ? statusT : tab === 'metric' ? metricT : tab === 'logs' ? logsT : tab === 'runs' ? runsT : overview}</div></div>`;
    return { full: true, cls: 'lp-page op-page', html, after: () => {
      $('.op-jtabs').addEventListener('tab-select', ev => { f.jtab = ev.detail.tab.dataset.t; render(); });
      const c = $('.op-pcol'); if (c) c.addEventListener('change', () => { f.jcol = c.checked; render(); });
    } };
  }

  /* Run Details: evaluation (metadata, aggregates, metrics, categorical charts, tags) and optimization (Baseline Scores, Optimization Scores, Tags) */
  function tagsSec(r) {
    const f = OF(); f.tagEd = f.tagEd || {};
    return `<div class="lp-card op-dcard"><div class="op-sech"><b>Tags</b><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Tag" class="op-tadd" data-cb="${cb(() => { r.tags.push({ k: '', v: '', _new: true }); render(); })}"></ui5-button></div>
      <table class="pm-tab op-tab op-ttab"><thead><tr><th>Key</th><th>Value</th><th class="x"></th></tr></thead><tbody>${r.tags.map((t, i) => `<tr><td><ui5-input class="op-tk" data-i="${i}" value="${esc(t.k)}" accessible-name="Key ${i + 1}"></ui5-input></td><td><ui5-input class="op-tv" data-i="${i}" value="${esc(t.v)}" accessible-name="Value ${i + 1}"></ui5-input></td>
        <td class="x"><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { r.tags.splice(i, 1); r.changed = now(); commit('Tag deleted'); })}"></ui5-button><ui5-button design="Transparent" icon="accept" tooltip="Save" class="op-tsave" data-i="${i}" disabled></ui5-button></td></tr>`).join('') || '<tr class="none"><td colspan="3">No tags.</td></tr>'}</tbody></table></div>`;
  }
  function wireTags(r) {
    $$('.op-ttab tbody tr').forEach(tr => { const k = $('.op-tk', tr), v = $('.op-tv', tr), s = $('.op-tsave', tr); if (!k) return; const i = +k.dataset.i;
      const dirty = () => { s.disabled = !(k.value.trim() && (k.value !== r.tags[i].k || v.value !== r.tags[i].v)); }; k.addEventListener('input', dirty); v.addEventListener('input', dirty);
      s.addEventListener('click', () => { if (s.disabled) return; r.tags[i] = { k: k.value.trim(), v: v.value }; r.changed = now(); commit('Tag saved'); }); });
  }
  function runPage(r) {
    CARDS.length = 0; const j = jobById(r.jobId); const isOpt = r.task === 'optimization';
    const del = () => confirmDlg('Delete', `<p>Delete run ${esc(r.name)}${op().runs.some(c => c.parent === r.id) ? ' and its child runs' : ''}?</p>`, () => { op().runs = op().runs.filter(x => x !== r && x.parent !== r.id); go(L('optimizations')); commit(`Run ${r.name} deleted`); }, 'Delete', true);
    const acts = `${isOpt ? '' : `<ui5-button class="op-rdup" ${j ? '' : 'disabled'} data-cb="${cb(() => duplicate(j))}">Duplicate</ui5-button><ui5-button class="op-rdel" data-cb="${cb(del)}">Delete</ui5-button>`}${isOpt ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete" class="op-rdel" data-cb="${cb(del)}"></ui5-button>` : ''}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button>`;
    const head = `<div class="lp-head">${crumbs(CR.concat({ label: 'Run Details' }))}<div class="lp-tl"><h1>${esc(r.name)}</h1><div class="acts">${acts}</div></div>
      <div class="op-attrs">${[['Task', r.task], ['Created On', esc(LP.ts(r.created))], ['Changed On', esc(LP.ts(r.changed))]].concat(j ? [['Job', `<ui5-link data-cb="${cb(() => go(L('optimizations/job/' + j.id)))}">${j.id}</ui5-link>`]] : []).map(([k, v]) => `<div class="a"><div class="k">${k}:</div><div class="v">${v}</div></div>`).join('')}</div></div>`;
    const body = isOpt ? (r.parent ? childBody(r) : optBody(r)) : evalBody(r, j);
    return { full: true, cls: 'lp-page op-page', html: head + `<div class="lp-body op-dbody">${body}${tagsSec(r)}</div>`, after: () => { wireTags(r); wireCards(); } };
  }
  const tplLink = ref => { if (!ref) return '-'; const [n, v] = ref.split(':'); const t = tplByName(n, v) || tplByName(n); return t ? `<ui5-link data-cb="${cb(() => go(L('prompts/t/' + t.tid)))}">${esc(n)}</ui5-link>` : esc(n); };
  const modelLink = key => { if (!key) return '-'; const m = model(key); return m.provider === '?' ? esc(key) : `<ui5-link data-cb="${cb(() => go(L('models/' + encodeURIComponent(m.id))))}">${esc(m.id)} (version: ${esc(m.version)})</ui5-link>`; };
  function optBody(r) {
    const o = r.opt; const out = artById(o.out); const kids = o.scores.map(runById).filter(Boolean); const f = OF(); f.oexp = f.oexp || {};
    const big = x => { const s = (x * 100).toFixed(2); return `<span class="op-big">${s}<small>%</small></span>`; };
    return `<div class="lp-card op-dcard"><div class="op-sech"><b>Baseline Scores</b></div><div class="op-bs">
        <div><div class="k">Baseline Prompt Template:</div><div>${tplLink(r.tpl)}</div></div><div><div class="k">Origin Model:</div><div>${modelLink(r.model)}</div></div><div><div class="k">Baseline Score:</div><div class="op-big0">${o.baseScore != null ? pct(o.baseScore) : '-'}</div></div></div></div>
      <div class="lp-card op-dcard"><div class="op-sech"><b>Optimization Scores (${kids.length})</b></div>
        <div class="op-oart">Optimization Output Artifact: <b><i>${out ? `<ui5-link data-cb="${cb(() => go(L('optimizations/artifact/' + out.id)))}">${esc(out.name)}</ui5-link>` : '-'}</i></b>${out ? ` <span class="op-oid">${out.id}</span><ui5-icon name="copy" interactive class="op-cpy" title="Copy ID" data-cb="${cb(() => copy(out.id))}"></ui5-icon>` : ''}</div>
        <table class="pm-tab op-tab op-ostab"><thead><tr><th class="ex"></th><th>Optimized Run Name</th><th>Adapted Prompt Template</th><th>Target Model</th><th>Optimization Score</th><th class="nav"></th></tr></thead><tbody>${kids.map(c => { const x = c.opt; const up = x.after > x.before;
          return `<tr tabindex="0" data-cb="${cb(() => go(L('optimizations/run/' + c.id)))}"><td class="ex"><ui5-icon name="${f.oexp[c.id] ? 'navigation-down-arrow' : 'navigation-right-arrow'}" interactive title="${f.oexp[c.id] ? 'Collapse' : 'Expand'}" data-cb="${cb(() => { f.oexp[c.id] = !f.oexp[c.id]; render(); })}"></ui5-icon></td><td>${esc(c.name)}</td><td>${tplLink(`${x.adapted}:${x.adaptedVersion}`)}</td><td>${modelLink(x.target)}</td>
            <td class="nw">${big(x.before)} <span class="op-arr">→</span> <span class="${up ? 'op-up' : ''}">${big(x.after)}</span></td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>
            ${f.oexp[c.id] ? `<tr class="op-oexp"><td></td><td colspan="5"><div class="op-oexpg"><div><b>Optimization Metric Scores</b><div class="op-kvs">${kvRow('Metric', esc(x.metric))}${kvRow('Baseline prompt on target model', pct(x.before))}${kvRow('Adapted prompt on target model', pct(x.after))}${kvRow('Change', `${x.after >= x.before ? '+' : ''}${((x.after - x.before) * 100).toFixed(2)} points`)}</div></div>
              <div><b>Consumption</b><div class="op-kvs">${kvRow('LLM requests', x.requests)}${kvRow('Prompt tokens', x.ptok.toLocaleString('en-US'))}${kvRow('Completion tokens', x.ctok.toLocaleString('en-US'))}</div></div></div></td></tr>` : ''}`; }).join('') || '<tr class="none"><td colspan="6">No optimization results.</td></tr>'}</tbody></table></div>`;
  }
  function childBody(r) {
    const x = r.opt; const p = runById(r.parent);
    return `<div class="lp-card op-dcard"><div class="op-sech"><b>Optimization Result</b></div><div class="op-bs">
        <div><div class="k">Parent Run:</div><div>${p ? `<ui5-link data-cb="${cb(() => go(L('optimizations/run/' + p.id)))}">${esc(p.name)}</ui5-link>` : '-'}</div></div><div><div class="k">Target Model:</div><div>${modelLink(x.target)}</div></div><div><div class="k">Adapted Prompt Template:</div><div>${tplLink(`${x.adapted}:${x.adaptedVersion}`)} <span class="op-ver">(version ${esc(x.adaptedVersion)})</span></div></div></div>
        <div class="op-bs"><div><div class="k">Optimizer Metric:</div><div>${esc(x.metric)}</div></div><div><div class="k">Score Before:</div><div class="op-big0">${pct(x.before)}</div></div><div><div class="k">Score After:</div><div class="op-big0 op-up">${pct(x.after)}</div></div></div></div>
      <div class="lp-card op-dcard"><div class="op-sech"><b>Consumption</b></div><div class="op-kvs">${kvRow('LLM requests', x.requests)}${kvRow('Prompt tokens', x.ptok.toLocaleString('en-US'))}${kvRow('Completion tokens', x.ctok.toLocaleString('en-US'))}</div></div>`;
  }
  function evalBody(r, j) {
    const c = j ? j.cfg : {}; const ds = artById(c.ds); const f = OF(); const cats = Object.keys(r.cat);
    f.rcat[r.id] = f.rcat[r.id] || cats.slice(0, 2);
    const meta = `<div class="op-kvs two">${r.oc ? kvRow('Orchestration Configuration', esc(r.oc.replace('@', ' '))) : kvRow('Prompt Template', `${tplLink(r.tpl)}${(r.tpl || '').split(':')[1] ? ` <span class="op-ver">(version ${esc(r.tpl.split(':')[1])})</span>` : ''}`) + kvRow('Model', modelLink(r.model))}${kvRow('Test Dataset', ds ? `<ui5-link data-cb="${cb(() => go(L('optimizations/artifact/' + ds.id)))}">${esc(ds.name)}</ui5-link>` : '-')}${kvRow('Dataset File', esc(c.file || '-'))}${kvRow('Number of test samples', esc(c.samples || '-'))}${kvRow('Repetitions', esc(c.reps || 1))}</div>`;
    const agg = `<div class="op-aggs">${Object.entries(r.agg).map(([k, v]) => `<div class="op-agg"><div class="k">${k}</div><div class="v">${typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : v.toLocaleString('en-US')}${k === 'average_latency' ? '<small> s</small>' : ''}</div></div>`).join('')}</div>`;
    const num = `<table class="pm-tab op-tab"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>${Object.entries(r.num).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table>`;
    const catCards = f.rcat[r.id].map((m, i) => catCard({ run: r, metric: m }, i, { opts: cats.map(x => [x, x]), onSel: v => { f.rcat[r.id][i] = v; render(); }, onDel: () => { f.rcat[r.id].splice(i, 1); render(); } })).join('');
    return `<div class="lp-card op-dcard"><div class="op-sech"><b>Metadata</b></div>${meta}</div>
      <div class="lp-card op-dcard"><div class="op-sech"><b>Aggregates</b></div>${agg}</div>
      <div class="lp-card op-dcard"><div class="op-sech"><b>Metrics (${Object.keys(r.num).length})</b></div>${num}</div>
      ${cats.length ? `<div class="op-cath"><h2>Categorical Metrics</h2><ui5-button design="Transparent" icon="add" tooltip="Add" class="op-cadd" data-cb="${cb(() => { f.rcat[r.id].push(cats.find(x => !f.rcat[r.id].includes(x)) || cats[0]); render(); })}"></ui5-button></div><div class="op-cgrid">${catCards}</div>` : ''}`;
  }

  /* ---------- charts (Runs Comparison screenshots): horizontal bars per run for a numeric metric, vertical bars 1..5 for a rating metric ---------- */
  const BAR = '#1b90ff';
  // axis: a 1-2-5 step and as many ticks as needed to pass the largest value
  const scale = (raw, want) => { if (!(raw > 0)) raw = 1; const r = raw / want; const p = Math.pow(10, Math.floor(Math.log10(r))); const n = r / p; const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
    const ticks = Math.max(1, Math.ceil(raw / step - 1e-9)); const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); return { mx: step * ticks, ticks, f: v => v.toFixed(dec) }; };
  const fmtV = v => Math.abs(v) < 0.01 && v !== 0 ? v.toFixed(3) : Math.abs(v) < 1 ? +v.toFixed(3) : +v.toFixed(2);
  function hbars(rows, axis, big) {
    const W = big ? 900 : 560, LW = big ? 330 : 250, H = Math.max(160, rows.length * (big ? 110 : 90) + 60), top = 20, bot = 50, pw = W - LW - 110, ph = H - top - bot; const sc = scale(Math.max(...rows.map(r => r[1]), 0) * 1.05, 4); const mx = sc.mx, ticks = sc.ticks;
    const bh = Math.min(70, ph / rows.length * .65);
    // a long name is cut, the "(version …)" at its end stays
    const trunc = s => { const max = big ? 46 : 34; if (s.length <= max) return s; const end = (s.match(/ \([^()]*\)$/) || [''])[0]; return end ? `${s.slice(0, Math.max(8, max - end.length - 1))}…${end}` : s.slice(0, max - 1) + '...'; };
    return `<svg class="op-chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(axis)} by run">
      ${Array.from({ length: ticks + 1 }, (_, i) => { const x = LW + pw * i / ticks; return `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + ph}" stroke="#a8b3bd" stroke-width="1"/><text x="${x}" y="${top + ph + 18}" text-anchor="middle" class="tk">${sc.f(mx * i / ticks)}</text>`; }).join('')}
      ${rows.map(([n, v], i) => { const cy = top + ph * (i + .5) / rows.length; const w = Math.max(1, pw * v / mx); return `<text x="${LW - 8}" y="${cy + 4}" text-anchor="end" class="lb"><title>${esc(n)}</title>${esc(trunc(n))}</text>
        <rect x="${LW}" y="${cy - bh / 2}" width="${w}" height="${bh}" fill="${BAR}"><title>${esc(n)}: ${v}</title></rect><text x="${LW + w + 6}" y="${cy + 4}" class="vl">${fmtV(v)}</text>`; }).join('')}
      <text x="${LW + pw / 2}" y="${H - 8}" text-anchor="middle" class="ax">${esc(axis)}</text><text transform="translate(14 ${top + ph / 2}) rotate(-90)" text-anchor="middle" class="ax">Runs</text>
      <rect x="${W - 96}" y="${top}" width="12" height="12" fill="${BAR}"/><text x="${W - 78}" y="${top + 10}" class="lg"><title>${esc(axis.split('/')[0])}</title>${esc(axis.split('/')[0].length > 12 ? axis.split('/')[0].slice(0, 11) + '…' : axis.split('/')[0])}</text></svg>`;
  }
  // steps: the ratings of the metric, 1 to 5 unless it has others
  const STEPS5 = ['1', '2', '3', '4', '5']; const stepsOf = (r, m) => (r.cats || {})[m] || STEPS5;
  function vbars(counts, axis, rel, big, steps) {
    const W = big ? 760 : 520, H = big ? 460 : 380, L0 = 60, top = 30, bot = 60, pw = W - L0 - 100, ph = H - top - bot; const tot = counts.reduce((p, c) => p + c, 0) || 1; const vals = rel ? counts.map(c => c / tot) : counts;
    const sc = scale(Math.max(...vals, rel ? .01 : 1) * 1.05, 6); const mx = sc.mx, ticks = sc.ticks; const nb = counts.length; const bw = Math.min(pw / nb * .6, pw / 5 * .8);
    return `<svg class="op-chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(axis)} rating distribution">
      ${Array.from({ length: ticks + 1 }, (_, i) => { const y = top + ph - ph * i / ticks; return `<line x1="${L0}" y1="${y}" x2="${L0 + pw}" y2="${y}" stroke="#a8b3bd" stroke-width="1"/><text x="${L0 - 10}" y="${y + 4}" text-anchor="end" class="tk">${sc.f(mx * i / ticks)}</text>`; }).join('')}
      ${vals.map((v, i) => { const cx = L0 + pw * (i + .5) / nb; const h = ph * v / mx; return `<rect x="${cx - bw / 2}" y="${top + ph - h}" width="${bw}" height="${Math.max(0, h)}" fill="${BAR}"><title>Rating ${esc(steps[i])}: ${rel ? (v * 100).toFixed(1) + '%' : v}</title></rect><text x="${cx}" y="${top + ph - h - 6}" text-anchor="middle" class="vl">${rel ? fmtV(v) : v}</text><text x="${cx}" y="${top + ph + 18}" text-anchor="middle" class="tk">${esc(steps[i])}</text>`; }).join('')}
      <text x="${L0 + pw / 2}" y="${H - 12}" text-anchor="middle" class="ax">${esc(axis)}</text><text transform="translate(16 ${top + ph / 2}) rotate(-90)" text-anchor="middle" class="ax">${rel ? 'Relative Frequency' : 'Count'}</text>
      <rect x="${W - 86}" y="${top}" width="12" height="12" fill="${BAR}"/><text x="${W - 68}" y="${top + 10}" class="lg">${rel ? 'Frequency' : 'Count'}</text></svg>`;
  }
  const entropy = c => { const t = c.reduce((p, x) => p + x, 0) || 1; return c.reduce((p, x) => x ? p - (x / t) * Math.log2(x / t) : p, 0); };
  const CARDS = [];
  // a categorical card: Metric select, info, delete, full screen; Count | Relative Frequency; Mode and Total Entropy
  function catCard(sel, i, o) {
    const counts = sel.run.cat[sel.metric] || [0, 0, 0, 0, 0]; const steps = stepsOf(sel.run, sel.metric); const id = CARDS.push({ sel, o }) - 1; const rel = !!sel.rel; const mode = counts.indexOf(Math.max(...counts));
    return `<div class="lp-card op-ccard" data-card="${id}"><div class="op-cctl"><ui5-label show-colon>Metric</ui5-label><ui5-select class="op-csel" accessible-name="Metric">${o.opts.map(([v, l]) => `<ui5-option value="${esc(v)}" ${v === (o.cur || sel.metric) ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select>
        <ui5-icon name="information" interactive class="op-cinfo" title="${esc((metByName(sel.metric) || {}).desc || sel.metric)}"></ui5-icon><span class="grow"></span><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="op-cdel"></ui5-button><ui5-button design="Transparent" icon="full-screen" tooltip="Full Screen" class="op-cfs"></ui5-button></div>
      <ui5-segmented-button class="op-crel" accessible-name="Show"><ui5-segmented-button-item data-v="0" ${rel ? '' : 'selected'}>Count</ui5-segmented-button-item><ui5-segmented-button-item data-v="1" ${rel ? 'selected' : ''}>Relative Frequency</ui5-segmented-button-item></ui5-segmented-button>
      ${vbars(counts, sel.metric, rel, false, steps)}<div class="op-cfoot"><div><div class="k">Mode</div><div>${esc(steps[mode])} : ${counts[mode]}</div></div><div class="r"><div class="k">Total Entropy</div><div>${entropy(counts).toFixed(3)}</div></div></div></div>`;
  }
  // runs of one comparison with the same name (another version of the template, or a repeated job) get what tells them apart
  const nameIn = (rs, r) => { const twins = rs.filter(x => x.name === r.name); if (twins.length < 2) return r.name; const v = x => String(x.tpl || x.oc || '').split(/[:@]/)[1] || ''; return `${r.name} (${new Set(twins.map(v)).size === twins.length ? `version ${v(r)}` : LP.ts(r.created)})`; };
  function numCard(rs, key, i, o) {
    const id = CARDS.push({ num: true, rs, key, o }) - 1; const rows = rs.map(r => [nameIn(rs, r), r.num[key] ?? 0]);
    return `<div class="lp-card op-ccard num" data-card="${id}"><div class="op-cctl"><ui5-label show-colon>Metric</ui5-label><ui5-select class="op-csel" accessible-name="Metric">${o.opts.map(v => `<ui5-option value="${esc(v)}" ${v === key ? 'selected' : ''}>${esc(v)}</ui5-option>`).join('')}</ui5-select>
        <ui5-icon name="information" interactive class="op-cinfo" title="${esc((metByName(key.split('/')[0]) || {}).desc || key)}"></ui5-icon><span class="grow"></span><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="op-cdel"></ui5-button><ui5-button design="Transparent" icon="full-screen" tooltip="Full Screen" class="op-cfs"></ui5-button></div>
      ${hbars(rows, key)}</div>`;
  }
  function wireCards() {
    $$('.op-ccard').forEach(el => { const c = CARDS[+el.dataset.card]; if (!c) return;
      $('.op-csel', el).addEventListener('change', e => c.o.onSel(e.detail.selectedOption.value));
      $('.op-cdel', el).addEventListener('click', () => c.o.onDel());
      const rb = $('.op-crel', el); if (rb) rb.addEventListener('selection-change', e => { c.sel.rel = e.detail.selectedItems[0].dataset.v === '1'; if (c.o.onRel) c.o.onRel(c.sel.rel); else render(); });
      $('.op-cfs', el).addEventListener('click', () => { const { d, close } = dialogShell(c.num ? c.key : `${c.o.title || c.sel.run.name}/${c.sel.metric}`, 'xl'); d.classList.add('lp-dlg', 'op-fsdlg');
        d.innerHTML = `<div class="dlg-content">${c.num ? hbars(c.rs.map(r => [nameIn(c.rs, r), r.num[c.key] ?? 0]), c.key, true) : vbars(c.sel.run.cat[c.sel.metric] || [0, 0, 0, 0, 0], c.sel.metric, c.sel.rel, true, stepsOf(c.sel.run, c.sel.metric))}</div><div slot="footer" class="dlg-foot"><ui5-button class="no">Close</ui5-button></div>`; $('.no', d).addEventListener('click', close); });
    });
  }

  /* Runs Comparison (screenshots): Numeric Metrics cards with horizontal bars per run, Categorical Metrics cards with the rating distribution */
  function comparePage(rs) {
    CARDS.length = 0;
    if (rs.length < 2) return gone('Runs to compare');
    const f = OF(); const keys = [...new Set(rs.flatMap(r => Object.keys(r.num)))]; const catPairs = rs.flatMap(r => Object.keys(r.cat).map(m => [r, m]));
    if (!f.cmp || f.cmp.ids !== rs.map(r => r.id).join(',')) {
      const first = keys.find(k => /\/mean$/.test(k) && !/Pointwise/.test(k)) || keys[0];
      const second = keys.find(k => /Pointwise.*\/mean$/.test(k) && k !== first);
      f.cmp = { ids: rs.map(r => r.id).join(','), num: [first, second].filter(Boolean), cat: catPairs.slice(0, 2).map(([r, m]) => ({ rid: r.id, metric: m, rel: false })) };
    }
    const cmp = f.cmp; const isOpt = rs[0].task === 'optimization';
    const optT = isOpt ? `<div class="lp-card op-dcard"><table class="pm-tab op-tab"><thead><tr><th>Run</th><th>Target Model</th><th>Metric</th><th>Before</th><th>After</th></tr></thead><tbody>${rs.map(r => r.opt && r.parent ? `<tr><td>${esc(r.name)}</td><td>${esc(mLabel(r.opt.target))}</td><td>${esc(r.opt.metric)}</td><td>${pct(r.opt.before)}</td><td>${pct(r.opt.after)}</td></tr>` : `<tr><td>${esc(r.name)}</td><td>${esc(mLabel(r.model))}</td><td>${esc((r.opt || {}).metric || '-')}</td><td>${r.opt && r.opt.baseScore != null ? pct(r.opt.baseScore) : '-'}</td><td>-</td></tr>`).join('')}</tbody></table></div>` : '';
    const numHtml = cmp.num.map((k, i) => numCard(rs, k, i, { opts: keys, onSel: v => { cmp.num[i] = v; render(); }, onDel: () => { cmp.num.splice(i, 1); render(); } })).join('');
    const catHtml = cmp.cat.map((c, i) => { const r = runById(c.rid); if (!r) return ''; return catCard({ run: r, metric: c.metric, rel: c.rel }, i, { title: nameIn(rs, r), opts: catPairs.map(([rr, m]) => [`${rr.id}|${m}`, `${nameIn(rs, rr)}/${m}`]), cur: `${r.id}|${c.metric}`,
      onSel: v => { const [rid, m] = v.split('|'); cmp.cat[i] = { rid, metric: m, rel: c.rel }; render(); }, onDel: () => { cmp.cat.splice(i, 1); render(); }, onRel: rel => { c.rel = rel; render(); } }); }).join('');
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Runs Comparison' }))}<div class="lp-tl"><h1>Runs Comparison</h1></div></div>
      <div class="lp-body op-dbody op-cmp"><p class="op-csub">Compare run performance across your selected metrics. Metrics are aggregated at run level.</p>${optT}
        ${keys.length ? `<div class="op-cath"><h2>Numeric Metrics</h2><ui5-button design="Transparent" icon="add" tooltip="Add" class="op-nadd" data-cb="${cb(() => { cmp.num.push(keys.find(k => !cmp.num.includes(k)) || keys[0]); render(); })}"></ui5-button></div><div class="op-cgrid">${numHtml || '<p class="op-none">Choose Add to compare a metric.</p>'}</div>` : ''}
        ${catPairs.length ? `<div class="op-cath"><h2>Categorical Metrics</h2><ui5-button design="Transparent" icon="add" tooltip="Add" class="op-cadd" data-cb="${cb(() => { const [r, m] = catPairs.find(([rr, mm]) => !cmp.cat.some(c => c.rid === rr.id && c.metric === mm)) || catPairs[0]; cmp.cat.push({ rid: r.id, metric: m, rel: false }); render(); })}"></ui5-button></div><div class="op-cgrid">${catHtml || '<p class="op-none">Choose Add to compare a rating metric.</p>'}</div>` : ''}</div>`;
    return { full: true, cls: 'lp-page op-page', html, after: wireCards };
  }
})();
