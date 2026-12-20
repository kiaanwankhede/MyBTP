/* "Show me" scripts (pr-show.js) for the Generative AI Hub path. One list of actions per practice step; every note is
   MyBTP's own wording, based on SAP's tutorials and the SAP AI Core / AI Launchpad documentation. */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW) return;
  const LPH = p => '#/launchpad/' + p;
  // select a workspace: the connection, then the resource group
  const ws = (conn, rg) => [
    { go: LPH('workspaces'), n: '<b>Workspaces</b>: pick the SAP AI Core connection and the resource group to work in.' },
    { click: { text: conn, sel: '#connTiles > *' }, n: `Select the connection <b>${conn}</b>. The middle column lists its resource groups.`, after: 1000 },
    { click: { text: rg, sel: '#rgTiles > *' }, n: `Select the resource group <b>${rg}</b>. Everything you create next lives in it.`, after: 1000 },
  ];
  // a sample photo of a supermarket shelf, drawn on a canvas and handed to a file input
  const shelf = () => new Promise(res => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 420; const g = c.getContext('2d');
    g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 640, 420); g.fillStyle = '#8a6a48'; [130, 270, 410].forEach(y => g.fillRect(0, y, 640, 10));
    const box = [['Oat Crunch', '#c8862a'], ['Corn Flakes', '#e3b92b'], ['Choco Puffs', '#6b3e26'], ['Bran Plus', '#7a8f3a'], ['Honey Rings', '#d9822b'], ['Rice Pops', '#3a7bc8']];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const [n, col] = box[(i + r * 2) % 6]; const x = 12 + i * 104, y = 20 + r * 140; g.fillStyle = col; g.fillRect(x, y, 92, 108); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText(n, x + 6, y + 56); }
    c.toBlob(b => res(new File([b], 'cereal-shelf.png', { type: 'image/png' })), 'image/png');
  });
  const putFile = async (sel, fileFn) => { const f = await fileFn(); const inp = document.querySelector(sel); if (!inp) return; const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 600)); };

  /* ---------- dev space, notebooks, credentials ---------- */
  const L = PR.L; const DIR = '/home/user/projects/' + L.pyDir;
  const DEVID = () => ((S.build && S.build.devSpaces || []).find(x => x.name === L.devSpace) || {}).id;
  const space = n => [{ go: '#/bas/manager' }, { go: () => '#/bas/' + DEVID(), n: n || `The dev space <b>${L.devSpace}</b> in SAP Business Application Studio: Explorer on the left, editor in the middle, terminal below.` }, { pause: 1200 }];
  // the service key of SAP AI Core (GenAI-Practice first, else AI-Dev); its JSON is made on first view, as in the cockpit
  const KEY = () => { for (const n of [L.genai, 'AI-Dev']) { const sa = (S.subaccounts || []).find(x => x.name === n); const i = sa && (sa.insts || []).find(x => x.svc === 'aicore'); const k = i && (i.keys.find(x => x.name === L.aicoreKey) || i.keys[0]); if (k) { if (!k.json) { k.json = Cockpit.keyJson('aicore', sa); save(); } return typeof k.json === 'string' ? JSON.parse(k.json) : k.json; } } return { url: '', serviceurls: {} }; };
  const CFG = () => { const k = KEY(); return JSON.stringify({ AICORE_AUTH_URL: String(k.url).replace(/\/oauth\/token$/, '') + '/oauth/token', AICORE_CLIENT_ID: k.clientid, AICORE_CLIENT_SECRET: k.clientsecret, AICORE_BASE_URL: k.serviceurls.AI_API_URL + '/v2', AICORE_RESOURCE_GROUP: 'default' }, null, 2) + '\n'; };
  const nbStart = nb => [{ nb: DIR + '/' + nb, n: `MyBTP creates <b>${L.pyDir}/${nb}</b> (in BAS: right-click the folder › New File...). A <b>.ipynb</b> file opens as a notebook: code cells that run one by one and keep their variables.` }];
  const pip = pk => [{ cell: 'pip install ' + pk, n: `<b>pip install ${pk}</b> in the first cell. On the first run the kernel picker asks for a Python: MyBTP picks <b>Python (Pyodide)</b>.`, n2: 'The packages are installed into the kernel of this notebook.' }];
  const cfgStep = [{ file: '/home/user/.aicore/config.json', v: CFG, n: '<b>~/.aicore/config.json</b>: the SDK reads the four values of the service key and the resource group from here. MyBTP fills them from the key of your SAP AI Core instance; <b>Ctrl+S</b> saves.' }];

  // the Prompt Editor: one prompt per prompting exercise (own example texts)
  const pe = (text, why, first) => [
    { go: LPH('prompt-editor'), n: first ? '<b>Generative AI Hub › Prompt Editor</b>. Each exercise is one prompt: write it in the message block and run it.' : '' },
    { click: '.pe-new', n: '<b>Create New</b> starts from an empty prompt, so the earlier one does not get in the way.', after: 700 },
    { click: { btn: 'Create New', dlg: true }, opt: true, after: 700 },
    { type: '.pe-blk .pe-text', v: text, n: why },
    { click: '.pe-run', n: '<b>Run</b> sends the prompt to the selected model; the answer appears under <b>Response</b>.', after: 2500 },
    { at: '#peRespCard', n: 'Read the answer. Change a word in the prompt and run it again to see how the result moves.' },
  ];
  const TASKS = [
    ['Summarize the text below in at most 30 words.\n\nText: In 2026 the company grew revenue by 12 percent, mainly from cloud subscriptions in Europe and Asia. Operating costs rose by 4 percent because of new data centers. The board proposes a higher dividend and plans to hire 2,000 engineers next year.', 'A <b>summary</b> prompt: the instruction first, then the text. A limit (30 words) keeps the answer short and easy to check.'],
    ['Use the context to answer the question in one sentence. If the context does not contain the answer, reply "Unsure about answer".\n\nContext: SAP AI Core runs AI workloads on SAP BTP. The generative AI hub gives access to models of several providers through one API.\n\nQuestion: Which service gives access to models of several providers?', 'A <b>question with context</b>: the model must answer only from the given text, and say so when it can\'t. This is the idea behind grounding.'],
    ['What is the sentiment of this product review? Answer with one word: positive or negative.\n\nReview: The blender is loud, but it crushes ice in seconds and cleans up easily. Very happy with it.', '<b>Sentiment</b>: a fixed set of answers (positive or negative) makes the output easy to use in a program.'],
    ['Expand these notes into a blog post of about 500 words with a title and three sections.\n\nNotes: Our team moved its prompts into one shared template library. Reviews got faster. New colleagues learn from good examples.', '<b>Expand</b>: a few notes become a longer text. Giving the length and the structure steers the result.'],
    ['Rewrite this message in a corporate, professional tone.\n\nMessage: hey all, the server thing broke again last night, we fixed it but pls stop pushing stuff on fridays ok?', '<b>Change the tone</b>: the content stays, the style changes.'],
    ['Proofread and correct this paragraph. Return the corrected text only.\n\nParagraph: Their are many reason why teams chose SAP BTP. It offer one platform for data, AI and integration, and it make development more faster.', '<b>Proofread</b>: the model fixes spelling and grammar. "Return the corrected text only" avoids a long explanation.'],
    ['Read the review and return JSON with the keys Sentiment, Anger (true or false), Item and Brand. Use "unknown" when a value is missing.\n\nReview: My new FlowMax kettle from Nordline stopped working after two days. Really annoyed!', '<b>Several tasks with a JSON answer</b>: one prompt does four small tasks, and JSON makes the answer easy to read in code.'],
    ['Classify the ticket as Billing, Technical or Other.\n\nInput: I was charged twice this month.\nOutput: Billing\n\nInput: The app crashes when I upload a file.\nOutput: Technical\n\nInput: My invoice shows the wrong address.\nOutput:', '<b>Few-shot</b>: two examples of input and output show the model the pattern before the new input.'],
    ['Classify this support e-mail into one category from this list: Billing, Technical, Account, Other. Answer with the category only.\n\nE-mail: I cannot log in since I changed my phone.', '<b>Zero-shot</b>: the same kind of task, but without any example. Only the instruction and the list of categories guide the model.'],
  ];

  PR.SHOW['ai-core-generative-ai'] = {
    intro: ['SAP AI Core and AI Launchpad must exist first.', 'Work in one connection and resource group.', 'Foundation models come with the extended plan.', 'A configuration says which model to deploy.', 'The deployment makes the model callable.', 'Now prompt the model.', 'Saved prompts can be found again.', 'Administrators can remove the prompts of a user who left.',
      'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Prompting exercise.', 'Chat also takes images.', 'The chat keeps the image in its context.'],
    0: [{ go: '#/cockpit/sa/sa-ai/instances', n: '<b>AI-Dev › Instances and Subscriptions</b>: the instance <b>aicore</b> (SAP AI Core, plan extended) with a service key, and the subscription to <b>SAP AI Launchpad</b>. The boosters of the BTP Foundations path create the same.' }],
    1: ws('aicore-conn', 'default'),
    2: [{ go: LPH('scenarios'), n: '<b>ML Operations › Scenarios</b>. <b>foundation-models</b> is there for every instance with the extended plan: its executables deploy the models of the generative AI hub.' },
      { at: { text: 'foundation-models', sel: 'tr' }, n: 'Its executables are one per provider, for example <b>azure-openai</b>, <b>aws-bedrock</b> or <b>gcp-vertexai</b>.' }],
    3: [{ go: LPH('configs'), n: '<b>ML Operations › Configurations</b>: a configuration binds an executable to concrete parameter values.' },
      { click: { btn: 'Create' }, n: '<b>Create</b> opens the wizard.', after: 900 },
      { type: '.ml-cname', v: 'gpt-4o-practice', n: 'Name: <b>gpt-4o-practice</b>.' },
      { pick: '.ml-csc', v: 'foundation-models', n: 'Scenario <b>foundation-models</b>.' },
      { pick: '.ml-cver', v: () => { const o = [...document.querySelectorAll('.ml-cver ui5-option')].find(x => x.getAttribute('value')); return o ? o.getAttribute('value') : ''; }, n: 'Its version.' },
      { pick: '.ml-cex', v: 'azure-openai', n: 'Executable <b>azure-openai</b>: the models of OpenAI hosted on Azure.' },
      { click: '.op-wnext', n: 'Next: input parameters.', after: 900 },
      { type: '[data-p="modelName"]', v: 'gpt-4o', n: '<b>modelName</b> gpt-4o.' },
      { type: '[data-p="modelVersion"]', v: 'latest', n: '<b>modelVersion</b> latest: the deployment moves to new versions of the model by itself.' },
      { click: '.op-wnext', n: 'Next: input artifacts. A model deployment needs none.', after: 900 },
      { click: '.op-wnext', n: 'Review.', after: 900 },
      { click: '.op-wnext', n: '<b>Create</b> saves the configuration.', after: 1200 }],
    4: [{ click: '.ml-cdep', n: '<b>Create Deployment</b> from the configuration.', after: 1000 },
      { click: '.op-wnext', n: 'The wizard starts with <b>gpt-4o-practice</b> already selected. Next: the duration.', after: 900 },
      { click: '.op-wnext', n: 'Duration <b>Standard</b>: the deployment runs until you stop it. Next: review.', after: 900 },
      { click: '.op-wnext', n: '<b>Create</b> starts it: Unknown, then Pending, then Running.', after: 1200 },
      { until: () => (S.ai.deployments || []).some(d => d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && c.name === 'gpt-4o-practice')) },
      { go: LPH('deployments'), n: 'The deployment is <b>RUNNING</b>. Its URL is what the API calls to reach gpt-4o.' }],
    5: [{ go: LPH('prompt-editor'), n: '<b>Generative AI Hub › Prompt Editor</b>.' },
      { at: '.pe-model', n: 'The <b>model</b> of the prompt. The value help lists every model your instance can use; the parameters (temperature, max tokens) belong to it.' },
      { type: '.pe-blk .pe-text', v: 'Explain in three sentences what the generative AI hub in SAP AI Core is for.', n: 'Write the prompt into the <b>User</b> message block.' },
      { click: '.pe-run', n: '<b>Run</b>.', after: 2500 }],
    6: [{ click: '.pe-save', n: '<b>Save</b> keeps the prompt as a template (the response is not saved).', after: 800 },
      { type: 'ui5-dialog[open] ui5-combobox[name="name"]', v: 'genai-intro', n: 'Template name <b>genai-intro</b>, scenario foundation-models, version 1.0.0.' },
      { click: 'ui5-dialog[open] .ok', n: 'Save.', after: 900 },
      { go: LPH('prompts') },
      { click: { btn: 'Dismiss', dlg: true }, opt: true, n: 'A one-time <b>Information notice</b> about moving old prompts to templates. Dismiss it.', after: 600 },
      { at: { text: 'genai-intro', sel: 'tr' }, n: '<b>Prompt Management</b> lists saved templates; search by name, or open one in the editor with <b>Select</b>. Here is <b>genai-intro</b>.' }],
    7: [{ go: LPH('admin?tab=user'), n: '<b>Generative AI Hub › Administration</b>, tab <b>User Data</b>: manual offboarding of a user.' },
      { type: '.ad-uid', v: 'ravi.kumar@example.com', n: 'The e-mail of the colleague who left: <b>ravi.kumar@example.com</b>.' },
      { click: '.ad-usrch', n: 'Search. The user has saved prompts, so <b>Delete</b> becomes active.', after: 700 },
      { click: '.ad-udel', n: '<b>Delete</b> removes all prompts that user saved.' },
      { click: { btn: 'Delete', dlg: true }, n: 'Confirm. This can\'t be undone.', after: 800 }],
    ...Object.fromEntries(TASKS.map(([t, why], i) => [8 + i, pe(t, why, i === 0)])),
    17: [{ go: LPH('chat'), n: '<b>Generative AI Hub › Chat</b>: a conversation with one model.' },
      { at: '.lp-inrow .att', n: '<b>Add Images or PDFs</b> works only with a model that accepts images, such as GPT-4o.' },
      { js: () => putFile('#chatFile', shelf) },
      { at: '#chatFiles', n: 'MyBTP attached a sample photo of a cereal shelf.' },
      { type: '#chatIn', v: 'What products do you see on this shelf?', n: 'Ask about the picture.' },
      { click: '.lp-inrow .send', n: 'Send.', after: 2500 }],
    18: [{ type: '#chatIn', v: 'Group the cereals by their primary ingredients.', n: 'A follow-up, without uploading again.' },
      { click: '.lp-inrow .send', n: 'Send. The image is still in the chat context.', after: 2500 },
      { type: '#chatIn', v: 'Why might the store put the chocolate cereal at a child\'s eye level?', n: 'Ask about the shelf placement.' },
      { click: '.lp-inrow .send', n: 'Send.', after: 2500 }],
  };
  PR.SHOW['py-langgraph-agent'] = {
    intro: ['Everything runs in a notebook of your dev space.', 'One notebook for the agent.', 'The SDK of the generative AI hub plus LangGraph.', 'The SDK needs the service key.', 'Tools are plain Python functions.', 'The model decides to call a tool.', 'The agent loops until the model answers in text.'],
    0: space(),
    1: nbStart('agent.ipynb'),
    2: pip('sap-ai-sdk-gen[langchain] langgraph'),
    3: cfgStep,
    4: [{ cell: 'from langchain_core.tools import tool\n\n@tool\ndef get_stock(material: str) -> int:\n    """Get the stock quantity of a material."""\n    return {"TG11": 1240, "TG12": 300}.get(material, 0)\n\n@tool\ndef to_pallets(quantity: int) -> int:\n    """Convert a quantity of pieces to pallets (40 pieces each)."""\n    return -(-quantity // 40)', n: 'Two tools with <b>@tool</b>. The docstring is the description the model reads to decide which tool fits.' }],
    5: [{ cell: 'from gen_ai_hub.proxy.langchain.openai import ChatOpenAI\nfrom langgraph.prebuilt import create_react_agent\n\nagent = create_react_agent(ChatOpenAI(proxy_model_name="gpt-4o-mini"), [get_stock, to_pallets])\nres = agent.invoke({"messages": [{"role": "user", "content": "How many pallets do I need for the stock of material TG11?"}]})', n: '<b>create_react_agent</b> joins the model (gpt-4o-mini through the generative AI hub) and the tools. <b>invoke</b> runs the loop: model, tool, model again.', n2: 'The first answer of the model was a <b>tool call</b> (get_stock), not text.' }],
    6: [{ cell: 'for m in res["messages"]:\n    print(type(m).__name__, getattr(m, "tool_calls", "") or m.content)', n: 'Print every message of the run.', n2: 'You see the user question, the tool calls, the <b>ToolMessages</b> with 1240 and 31, and the final answer that uses both.' }],
  };

  /* ---------- the service key, a model deployment, the terminal ---------- */
  const PREP = [['ai-core-launchpad-provisioning', [0, 1, 2, 3, 4, 5]], ['ai-core-setup', [2, 3]]]; // GenAI-Practice, its key, the connection my-ai-core
  const SAH = p => () => `#/cockpit/sa/${((S.subaccounts || []).find(x => x.name === L.genai) || {}).id}/${p}`;
  const viewKey = [
    { go: SAH('instances'), n: `<b>${L.genai} › Instances and Subscriptions</b>. The instance <b>${L.aicoreInst}</b> has the key <b>${L.aicoreKey}</b> from the BTP Foundations path.` },
    { click: () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes(L.aicoreInst)), n: 'Open the instance.', after: 900 },
    { click: { text: 'Service Keys and Bindings', sel: '.mk-tabs a' }, n: 'Tab <b>Service Keys and Bindings</b>.', after: 600 },
    { click: { text: L.aicoreKey, sel: '.mk-mid table.is-tbl a' }, n: 'Open the key.', after: 900 },
    { at: 'ui5-dialog[open]', n: 'The four values every client needs: <b>clientid</b>, <b>clientsecret</b>, <b>url</b> (the token server) and <b>serviceurls.AI_API_URL</b>. <b>Download</b> would save them as a JSON file.' },
    { click: { btn: 'Close', dlg: true }, n: 'Close.' }];
  // the running deployment of a model in the selected resource group
  const depOf = id => { const a = S.ai || {}; return (a.deployments || []).find(d => d.status === 'RUNNING' && (a.configs || []).some(c => c.id === d.config && (c.params || {}).modelName === id)); };
  const deploy = (id, label) => [
    ...ws(L.conn, L.rg),
    { go: LPH('models'), n: '<b>Generative AI Hub › Model Library</b>: every model the generative AI hub offers, with its provider, versions and cost.' },
    { type: '.mb-search', v: id, n: `Search <b>${id}</b>.` },
    { click: () => [...document.querySelectorAll('.mb-card')].find(c => c.textContent.includes(`(${id})`)), n: `Open the model card of <b>${label || id}</b>.`, after: 1000 },
    { click: { btn: 'Deploy' }, n: '<b>Deploy</b> creates a configuration (scenario foundation-models) and starts a deployment in one go.', after: 700 },
    { at: 'ui5-dialog[open]', n: 'Configuration name, model version <b>latest</b> (it moves to new versions by itself) and duration <b>Standard</b>.' },
    { click: { btn: 'Deploy', dlg: true }, n: 'Deploy.', after: 1000 },
    { until: () => !!depOf(id) },
    { go: LPH('deployments'), n: `The deployment of ${id} is <b>RUNNING</b>. Its ID and <b>Deployment URL</b> are what the clients call.` }];
  const sp0 = () => (S.build.devSpaces || []).find(x => x.name === L.devSpace);
  const termText = () => { const sp = sp0(); const t = sp && (sp.terms || []).find(x => x.id === sp.curTerm); return t ? t.lines.map(l => l.t).join('\n') : ''; };
  const TOKEN = () => (/"access_token"\s*:\s*"([^"]+)"/.exec(termText()) || [])[1] || '<token>';
  const IMG = f => `https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/${f}`;
  const curl = (q, f) => () => `curl -L '${KEY().serviceurls.AI_API_URL}/v2/inference/deployments/${(depOf('gpt-4o') || {}).id}/chat/completions?api-version=2023-05-15' --header 'AI-Resource-Group: default' --header 'Content-Type: application/json' --header 'Authorization: Bearer ${TOKEN()}' --data '{ "messages": [ { "role": "user", "content": [ { "type": "text", "text": "${q}" }, { "type": "image_url", "image_url": { "url": "${IMG(f)}" } } ] } ], "max_tokens": 4096 }'`;
  const G4 = [['describe the scene', 'sceneDetection.jpg', 'An office desk: the model names what it sees in the photo.'], ['give me the bottle color and its count', 'objectDetection.jpg', 'Object detection: one blue bottle.'], ['what is this graph about', 'graph.jpg', 'A chart: the model reads the trend of a stock index.'], ['find x', 'math.jpg', 'A formula on a picture: the model solves it step by step (x = -1).'], ['extract text', 'handwrittenText.png', 'Handwriting to text (OCR).']];
  PR.SHOW['ai-core-gpt4o-consumption'] = {
    pre: PREP,
    intro: ['Every call needs the values of the service key.', 'The model must run as a deployment.', 'The calls go from the terminal of the dev space.', 'A call needs an OAuth token first.', 'An image is one more content part of the message.', '', '', '', ''],
    0: viewKey,
    1: deploy('gpt-4o', 'GPT-4o'),
    2: space(),
    3: [{ term: () => { const k = KEY(); return `curl -X POST '${String(k.url).replace(/\/oauth\/token$/, '')}/oauth/token?grant_type=client_credentials' -u '${k.clientid}:${k.clientsecret}'`; }, cwd: DIR, n: 'Ask the token server of the key for a token: <b>client credentials</b> grant, with client ID and secret as user and password.', n2: 'The answer holds <b>access_token</b>, valid for 12 hours. The next commands send it as <b>Authorization: Bearer</b>.' }],
    ...Object.fromEntries(G4.map(([q, f, what], i) => [4 + i, [{ term: curl(q, f), cwd: DIR, n: i ? `Same call, other picture (<b>${f}</b>) and question "<b>${q}</b>".` : 'A chat completion to the deployment URL. The message has two <b>content parts</b>: the text, and an <b>image_url</b> with the picture. <b>AI-Resource-Group</b> says where the deployment runs.', n2: what }]])),
  };
})();
