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
  // search a model in the open value help and select the row with exactly this name (Gemini 3.5 Flash, not 3.5 Flash-Lite)
  const pickModel = (name, n) => [{ type: 'ui5-dialog[open] .lp-search', v: name },
    { click: () => [...document.querySelectorAll('ui5-dialog[open] tr[data-id]')].find(r => { const b = r.querySelector('b'); return b && b.textContent.trim() === name; }), n, after: 300 }];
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
      { type: '.ml-cname', v: 'gpt-5.4-practice', n: 'Name: <b>gpt-5.4-practice</b>.' },
      { pick: '.ml-csc', v: 'foundation-models', n: 'Scenario <b>foundation-models</b>.' },
      { pick: '.ml-cver', v: () => { const o = [...document.querySelectorAll('.ml-cver ui5-option')].find(x => x.getAttribute('value')); return o ? o.getAttribute('value') : ''; }, n: 'Its version.' },
      { pick: '.ml-cex', v: 'azure-openai', n: 'Executable <b>azure-openai</b>: the models of OpenAI hosted on Azure.' },
      { click: '.op-wnext', n: 'Next: input parameters.', after: 900 },
      { type: '[data-p="modelName"]', v: 'gpt-5.4', n: '<b>modelName</b> gpt-5.4.' },
      { type: '[data-p="modelVersion"]', v: 'latest', n: '<b>modelVersion</b> latest: the deployment moves to new versions of the model by itself.' },
      { click: '.op-wnext', n: 'Next: input artifacts. A model deployment needs none.', after: 900 },
      { click: '.op-wnext', n: 'Review.', after: 900 },
      { click: '.op-wnext', n: '<b>Create</b> saves the configuration.', after: 1200 }],
    4: [{ click: '.ml-cdep', n: '<b>Create Deployment</b> from the configuration.', after: 1000 },
      { click: '.op-wnext', n: 'The wizard starts with <b>gpt-5.4-practice</b> already selected. Next: the duration.', after: 900 },
      { click: '.op-wnext', n: 'Duration <b>Standard</b>: the deployment runs until you stop it. Next: review.', after: 900 },
      { click: '.op-wnext', n: '<b>Create</b> starts it: Unknown, then Pending, then Running.', after: 1200 },
      { until: () => (S.ai.deployments || []).some(d => d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && c.name === 'gpt-5.4-practice')) },
      { go: LPH('deployments'), n: 'The deployment is <b>RUNNING</b>. Its URL is what the API calls to reach gpt-5.4.' }],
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
      { at: '.lp-inrow .att', n: '<b>Add Images or PDFs</b> works only with a model that accepts images, such as GPT-5 mini.' },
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
    5: [{ cell: 'from gen_ai_hub.proxy.langchain.openai import ChatOpenAI\nfrom langgraph.prebuilt import create_react_agent\n\nagent = create_react_agent(ChatOpenAI(proxy_model_name="gpt-5-mini"), [get_stock, to_pallets])\nres = agent.invoke({"messages": [{"role": "user", "content": "How many pallets do I need for the stock of material TG11?"}]})', n: '<b>create_react_agent</b> joins the model (gpt-5-mini through the generative AI hub) and the tools. <b>invoke</b> runs the loop: model, tool, model again.', n2: 'The first answer of the model was a <b>tool call</b> (get_stock), not text.' }],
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
  const curl = (q, f) => () => `curl -L '${KEY().serviceurls.AI_API_URL}/v2/inference/deployments/${(depOf('gpt-5.4') || {}).id}/chat/completions?api-version=2024-10-21' --header 'AI-Resource-Group: default' --header 'Content-Type: application/json' --header 'Authorization: Bearer ${TOKEN()}' --data '{ "messages": [ { "role": "user", "content": [ { "type": "text", "text": "${q}" }, { "type": "image_url", "image_url": { "url": "${IMG(f)}" } } ] } ], "max_completion_tokens": 4096 }'`;
  const PICS = [['describe the scene', 'sceneDetection.jpg', 'An office desk: the model names what it sees in the photo.'], ['give me the bottle color and its count', 'objectDetection.jpg', 'Object detection: one blue bottle.'], ['what is this graph about', 'graph.jpg', 'A chart: the model reads the trend of a stock index.'], ['find x', 'math.jpg', 'A formula on a picture: the model solves it step by step (x = -1).'], ['extract text', 'handwrittenText.png', 'Handwriting to text (OCR).']];
  PR.SHOW['ai-core-gpt4o-consumption'] = {
    pre: PREP,
    intro: ['Every call needs the values of the service key.', 'The model must run as a deployment.', 'The calls go from the terminal of the dev space.', 'A call needs an OAuth token first.', 'An image is one more content part of the message.', '', '', '', ''],
    0: viewKey,
    1: deploy('gpt-5.4', 'GPT-5.4'),
    2: space(),
    3: [{ term: () => { const k = KEY(); return `curl -X POST '${String(k.url).replace(/\/oauth\/token$/, '')}/oauth/token?grant_type=client_credentials' -u '${k.clientid}:${k.clientsecret}'`; }, cwd: DIR, n: 'Ask the token server of the key for a token: <b>client credentials</b> grant, with client ID and secret as user and password.', n2: 'The answer holds <b>access_token</b>, valid for 12 hours. The next commands send it as <b>Authorization: Bearer</b>.' }],
    ...Object.fromEntries(PICS.map(([q, f, what], i) => [4 + i, [{ term: curl(q, f), cwd: DIR, n: i ? `Same call, other picture (<b>${f}</b>) and question "<b>${q}</b>".` : 'A chat completion to the deployment URL. The message has two <b>content parts</b>: the text, and an <b>image_url</b> with the picture. <b>AI-Resource-Group</b> says where the deployment runs.', n2: what }]])),
  };

  /* ---------- SAP's Streamlit app "Multimodal Intelligent Response Assistant" ---------- */
  const APPDIR = 'aicore-genai-samples/genai-sample-apps/Multimodal Intelligent Response Assistant';
  const APP = DIR + '/' + APPDIR;
  const stIdle = () => { const sp = sp0(); const a = sp && BAS.stApp(sp); return !!a && !a.busy; };
  // load a sample file of MyBTP (img/practice) into a file input of the app
  const upload = (sel, f, mime) => ({ js: async () => { const r = await fetch('img/practice/' + f); const b = await r.blob(); const inp = document.querySelector(sel); if (!inp) return; const dt = new DataTransfer(); dt.items.add(new File([b], f, { type: mime })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 800)); for (let i = 0; i < 160 && !stIdle(); i++) await new Promise(x => setTimeout(x, 250)); } });
  const ask = (q, n) => [{ type: '.stl-chatin input', v: q, submit: true, n: n || 'Ask in the chat input. <b>Send</b> runs main.py again with the question, as Streamlit does on every input.', after: 600 }, { until: stIdle }, { at: () => [...document.querySelectorAll('.stl-chat.a')].pop(), n: 'The answer of gemini-3.5-flash.' }];
  const clearConv = { click: { text: 'Clear Conversation', sel: '.stl-btn' }, n: '<b>Clear Conversation</b> empties the history, so the next file starts a new context.', after: 900 };
  PR.SHOW['ai-core-genaihub-multimodal-usage'] = {
    pre: PREP,
    intro: ['The app needs the values of the service key.', 'The app runs in your dev space.', 'SAP publishes the app on GitHub.', 'The app lists its Python packages in requirements.txt.', 'The app calls Gemini through the generative AI hub.', 'Tell the app which deployment to use.', 'The SDK reads the credentials from .env.', 'Streamlit serves the app on port 8501.', 'Gemini reads video.', 'Gemini reads audio.', 'Gemini reads images.'],
    0: viewKey,
    1: space(),
    2: [{ term: `mkdir -p ${DIR}` }, { term: `cd ${DIR}`, n: `The practice folder <b>${L.pyDir}</b>.` }, { term: 'git clone https://github.com/SAP-samples/aicore-genai-samples.git', n: `In <b>${L.pyDir}</b>, clone SAP's sample repository.`, n2: 'The repository is copied into the dev space; the app is in <b>genai-sample-apps</b>.' }],
    3: [{ term: `cd "${APPDIR}"`, n: 'Go into the app folder.' }, { term: 'pip install -r requirements.txt', n: '<b>requirements.txt</b>: streamlit, python-dotenv, Pillow, streamlit-mic-recorder and generative-ai-hub-sdk.', n2: 'Installed.' }],
    4: deploy('gemini-3.5-flash', 'Gemini 3.5 Flash'),
    5: [{ go: () => '#/bas/' + DEVID() }, { pause: 1000 },
      { file: APP + '/main.py', replace: 'Enter Your Model Deployement ID', v: () => (depOf('gemini-3.5-flash') || {}).id, n: 'In <b>main.py</b>, <b>load_model()</b> takes the deployment ID: MyBTP puts in the ID of your gemini-3.5-flash deployment.' },
      { file: APP + '/main.py', replace: 'gemini-2.0-flash', v: 'gemini-3.5-flash', n: 'And the model name <b>gemini-3.5-flash</b> (2.0 is retired). <b>Ctrl+S</b> saves.' }],
    6: [{ file: APP + '/.env', v: () => { const k = KEY(); return `AICORE_AUTH_URL="${String(k.url).replace(/\/oauth\/token$/, '')}"\nAICORE_CLIENT_ID="${k.clientid}"\nAICORE_CLIENT_SECRET="${k.clientsecret}"\nAICORE_BASE_URL="${k.serviceurls.AI_API_URL}/v2"\nAICORE_RESOURCE_GROUP="default"\n`; }, n: '<b>.env</b>: python-dotenv loads these five values as environment variables; the generative AI hub SDK reads them from there.' }],
    7: [{ term: 'streamlit run main.py', cwd: APP, n: '<b>streamlit run main.py</b> starts the app.', n2: 'Streamlit prints its Local URL, and BAS shows <b>A service is listening to port 8501</b>.' },
      { click: () => [...document.querySelectorAll('.bx-notif ui5-button')].find(b => /New Tab/.test(b.textContent)), opt: true, n: '<b>Open in a New Tab</b>.', after: 1500 },
      { js: async () => { if (!document.querySelector('.stl-app')) { BAS.preview(sp0(), 'http://localhost:8501/'); render(); } for (let i = 0; i < 40 && !document.querySelector('.stl-app'); i++) await new Promise(x => setTimeout(x, 250)); } },
      { at: '.stl-app', n: 'The app: a header, <b>Upload Media</b>, the chat input and <b>Record</b>.' }],
    8: [upload('.stl-app input[type=file]', 'conveyor-dock3.mp4', 'video/mp4'),
      { at: '.stl-app', n: 'MyBTP uploads <b>conveyor-dock3.mp4</b> (a short clip of a conveyor belt).' },
      ...ask('Please provide a concise summary of the events taking place in this video.'),
      ...ask('At what second does the warning light turn red?', 'A follow-up: the history still holds the video.')],
    9: [clearConv, { until: stIdle }, upload('.stl-app input[type=file][accept^="audio"]', 'support-call.mp3', 'audio/mpeg'),
      { at: () => [...document.querySelectorAll('.stl-chat.a')].pop() || document.querySelector('.stl-app'), n: '<b>Record</b>: MyBTP has no microphone, so a recording file (<b>support-call.mp3</b>) stands in. The app sends it with its own prompt to answer as in a friendly conversation.' },
      ...ask('Detect the language.')],
    10: [clearConv, { until: stIdle }, upload('.stl-app input[type=file]', 'sceneDetection.jpg', 'image/jpeg'),
      ...ask('Describe what is happening in this image and identify any notable branding or sponsorships visible.', 'Ask about the picture. For an image the app asks Pillow for the MIME type before it sends it.')],
  };

  /* ---------- your own LLM server (Ollama) on SAP AI Core ---------- */
  const DU = 'learner01', DT = 'dckr_pat_practice'; // practice Docker Hub user and access token
  // the text of the first code box of a practice step (SAP's file, as the step shows it)
  const stepPre = (slug, i) => { const it = PR.items[slug]; const st = PR.stepsOf(it, PR.P.items[slug] || { done: {}, path: null })[i]; const d = document.createElement('div'); d.innerHTML = (st && st.d) || ''; const pr = d.querySelector('pre'); return pr ? pr.textContent.replace(/<YOUR_DOCKER_USER>/g, DU) : ''; };
  const wsAdmin = p => [{ go: LPH(p) }];
  const cfgWiz = (name, sc, ex, params) => [
    { go: LPH('configs'), n: '<b>ML Operations › Configurations</b>.' },
    { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 900 },
    { type: '.ml-cname', v: name, n: `Name <b>${name}</b>.` },
    { pick: '.ml-csc', v: sc, n: `Scenario <b>${sc}</b>: it came from the application sync.` },
    { pick: '.ml-cver', v: () => { const o = [...document.querySelectorAll('.ml-cver ui5-option')].find(x => x.getAttribute('value')); return o ? o.getAttribute('value') : ''; } },
    { pick: '.ml-cex', v: ex, n: `Executable <b>${ex}</b>.` },
    { click: '.op-wnext', n: 'Next.', after: 900 },
    ...Object.entries(params || {}).map(([k, v]) => ({ type: `[data-p="${k}"]`, v, n: `<b>${k}</b> = ${v}.` })),
    { click: '.op-wnext', after: 900 }, { click: '.op-wnext', after: 900 },
    { click: '.op-wnext', n: 'Review, then <b>Create</b>.', after: 1200 }];
  const depWiz = (cfgName) => [
    { click: '.ml-cdep', n: '<b>Create Deployment</b> from the configuration.', after: 1000 },
    { click: '.op-wnext', after: 900 }, { click: '.op-wnext', n: 'Duration <b>Standard</b>, then Review.', after: 900 },
    { click: '.op-wnext', n: '<b>Create</b>: Unknown, Pending, then Running once the pod has pulled the image.', after: 1200 },
    { until: () => (S.ai.deployments || []).some(d => d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && c.name === cfgName)) },
    { go: LPH('deployments'), n: `The deployment of <b>${cfgName}</b> is RUNNING.` }];
  const apicPrep = [
    { go: '#/api-client', n: 'The <b>API Client</b> of MyBTP (like Bruno or Postman): collections of requests and environments with variables.' },
    { click: '#apSample', opt: true, n: 'Add the MyBTP sample collection <b>SAP AI Core</b>.', after: 700 },
    { click: () => document.querySelector('.ap-r[data-req="get_token"]'), n: 'Select <b>get_token</b>.', after: 400 },
    { click: '#apEnvCfg', n: 'Open the <b>environments</b>.', after: 600 },
    { click: '#apEnvKey', n: '<b>Fill from a service key</b> writes the URLs, the client ID and secret, and the URL of your running Ollama deployment into the variables.', after: 600 },
    { click: { btn: 'Fill', dlg: true }, n: 'Fill.', after: 500 },
    { click: '#apEnvUse', n: '<b>Save and Activate</b>.', after: 600 },
    { click: '#apSend', n: '<b>Send</b> get_token: the token goes into the environment for the other requests.', after: 900 }];
  const send = (req, n, n2) => [
    { click: () => { const f = [...document.querySelectorAll('.ap-f')].find(x => x.textContent.includes('12_ollama')); if (f && !document.querySelector(`.ap-r[data-req="${req}"]`)) f.click(); return document.querySelector(`.ap-r[data-req="${req}"]`) || f; }, n: `Folder <b>12_ollama</b>, request <b>${req}</b>.`, after: 400 },
    { click: () => document.querySelector(`.ap-r[data-req="${req}"]`), after: 300 },
    { click: '#apSend', n, after: 1000 }, { at: '.ap-rb', n: n2 }];
  const ollamaParts = (slug, model) => ({
    0: viewKey,
    1: ws(L.conn, L.rg),
    2: space(),
    3: [{ file: '/home/user/projects/custom-llm/Dockerfile', v: () => stepPre(slug, 3), n: 'In <b>~/projects/custom-llm</b>, SAP\'s <b>Dockerfile</b>: Ubuntu, nginx on port 8080 (the port SAP AI Core calls) in front of Ollama on 11434. <b>Ctrl+S</b> saves.' }],
    4: [{ term: 'cd /home/user/projects/custom-llm' }, { term: `docker login -u ${DU} -p ${DT}`, n: `Log in to Docker Hub with your user (here <b>${DU}</b>) and a personal access token.` }],
    5: [{ term: `docker build --platform=linux/amd64 -t docker.io/${DU}/ollama:ai-core .`, n: '<b>docker build</b> makes the image from the Dockerfile. <b>linux/amd64</b>: SAP AI Core nodes are amd64.', n2: 'The image is built and tagged.' }],
    6: [{ term: `docker push docker.io/${DU}/ollama:ai-core`, n: '<b>docker push</b> uploads it to Docker Hub, where SAP AI Core pulls it from.' }],
    7: [{ go: LPH('docker'), n: '<b>SAP AI Core Administration › Docker Registry Secrets</b>: the credentials SAP AI Core uses to pull your image.' },
      { click: () => { const t = [...document.querySelectorAll('.aa-tile')].find(x => x.dataset.name === 'docker-registry-secret'); return t ? t.querySelector('.aa-edit') : document.querySelector('.aa-add'); }, n: '<b>docker-registry-secret</b> exists: choose <b>Edit</b>.', after: 700 },
      { type: 'ui5-dialog[open] ui5-textarea[data-f="sec"]', v: () => JSON.stringify({ '.dockerconfigjson': JSON.stringify({ auths: { 'https://index.docker.io': { username: DU, password: DT } } }) }), n: 'The secret: a <b>.dockerconfigjson</b> with the registry, your user and the access token.' },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].filter(b => /^(Edit|Add)$/.test(b.textContent.trim())).pop(), n: 'Save it.', after: 700 }],
    8: [{ go: LPH('apps'), n: 'The <b>ServingTemplate</b> ollama.yaml lives in Git (practice repository <b>aicore-pipelines</b>, folder <b>ollama</b>). It runs your image with <b>imagePullSecrets: docker-registry-secret</b>.' }],
    9: [{ go: LPH('apps'), n: '<b>SAP AI Core Administration › Applications</b>: an application syncs templates from a Git folder.' },
      { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 700 },
      { type: 'ui5-dialog[open] ui5-input[data-f="name"]', v: 'ollama-app', n: 'Name <b>ollama-app</b>.' },
      { type: 'ui5-dialog[open] ui5-input[data-f="path"]', v: 'ollama', n: 'Repository URL of aicore-pipelines, path <b>ollama</b>, revision HEAD.' },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].filter(b => b.textContent.trim() === 'Create').pop(), n: 'Create. The sync reads the template; scenario <b>ollama</b> appears.', after: 2500 }],
    10: cfgWiz('ollama', 'ollama', 'ollama'),
    11: depWiz('ollama'),
    12: apicPrep,
    13: send('pull_model', `<b>pull_model</b> asks Ollama in your pod to download <b>${model}</b>.`, 'The layers are downloaded; the answer ends with <b>success</b>.'),
    14: send('list_models', '<b>list_models</b> (Ollama /api/tags).', `${model} is listed with its size and family.`),
    15: send('generate_json', '<b>generate_json</b>: <b>format: json</b> makes Ollama return valid JSON, <b>stream: false</b> one answer.', 'The answer is a JSON string.'),
    16: [...send('chat', 'Ollama\'s <b>/api/chat</b>.', 'A chat answer.'), ...send('openai_chat_completions', 'SAP\'s nginx also forwards <b>/v1/chat/completions</b>, so OpenAI clients work with your deployment.', 'An OpenAI-style answer.')],
  });
  const evVal = name => () => { const n = [...document.querySelectorAll('ui5-dialog[open] .ev-n')].find(i => i.value === name); return n ? n.closest('tr').querySelector('.ev-v') : null; };
  const slm = ollamaParts('ai-core-custom-slm', 'llava-phi3'); delete slm[16];
  slm[12] = [...apicPrep.slice(0, 6), { type: evVal('ollama_model'), v: 'llava-phi3', n: '<b>ollama_model</b> = <b>llava-phi3</b>: a small vision language model (SLM) instead of gemma:2b.' }, ...apicPrep.slice(6)];
  PR.SHOW['ai-core-custom-slm'] = { pre: PREP, intro: ['The API calls need the key.', '', 'The image is built in the dev space.', 'The same Ollama server as for the LLM tutorial.', '', '', '', 'SAP AI Core pulls the image with these credentials.', '', 'The application syncs the template.', '', 'The deployment runs your container.', 'This time the model is llava-phi3.', '', '', ''], ...slm };
  PR.SHOW['ai-core-custom-llm'] = { pre: PREP, intro: ['The API calls need the key.', '', 'The image is built in the dev space.', 'Ollama in a container.', '', '', '', 'SAP AI Core pulls the image with these credentials.', '', 'The application syncs the template.', '', 'The deployment runs your container.', '', '', '', '', ''], ...ollamaParts('ai-core-custom-llm', 'gemma:2b') };

  /* ---------- Orchestration (Generative AI Hub › Orchestration) ---------- */
  const CV = 'John Doe, 1234 Data St, San Francisco, (123) 456-7890, johndoe@email.com. Data Scientist with 3+ years of experience in Python, SQL and machine learning. Led a churn model that cut customer loss by 12 percent. I hate people who are dishonest and unreliable. I hate being stuck in a routine.';
  const SUP = 'Betreff: Bestellung 1234567890 verspätet. Mein Name ist John Johnson, Telefon +1 505802 2172, john.johnson@example.com. Wann kommt meine Lieferung?';
  const sliders = (sec, v) => ({ js: async () => { document.querySelectorAll(sec + ' .oe-fsl').forEach(sl => { if (sl.disabled) return; sl.value = v; sl.dispatchEvent(new Event('input')); sl.dispatchEvent(new Event('change')); }); await new Promise(x => setTimeout(x, 500)); } });
  const modOn = (k, n) => ({ click: `.oe-mi[data-k="${k}"] ui5-switch`, n, after: 600 });
  const oeOpen = [
    { go: LPH('orchestration'), n: '<b>Generative AI Hub › Orchestration</b>: one workflow of modules around the model call.' },
    { click: { btn: 'Create' }, n: '<b>Create</b> opens an empty orchestration configuration in the editor.', after: 800 },
    { click: { btn: 'Create', dlg: true }, opt: true, after: 700 },
    { at: '.oe-mods', n: 'The modules in their order: Grounding, Templating, Data Masking, Input Filtering, Model Configuration, Output Filtering, Translation. Prompt Template and Model Configuration are always on.' }];
  const userMsg = (text, v, val, why) => [
    { type: '.oe-blk[data-i="0"] .oe-text', v: text, n: why },
    { type: `.oe-vtab ui5-input[data-v="${v}"]`, v: val, n: `<b>{{?${v}}}</b> became a variable; its <b>default value</b> is used when nothing else is passed.` }];
  const sysMsg = text => [
    { click: '.oe-addb', n: '<b>Add Message</b>.', after: 500 },
    { click: '.oe-blk[data-i="1"] ui5-segmented-button-item[data-r="system"]', n: 'Make it a <b>System</b> message: rules for the model.', after: 500 },
    { type: '.oe-blk[data-i="1"] .oe-text', v: text, n: 'The instruction.' }];
  const advOn = { click: '.oe-adv', n: '<b>Advanced</b> ON shows the optional modules with their switches.', after: 600 };
  const runOe = [
    { at: '.oe-test', n: '<b>Orchestration Test Run</b>: the variables with their values.' },
    { click: '#oeRun', n: '<b>Run</b> sends the workflow to the orchestration deployment of the resource group.', after: 3500 },
    { at: '.oe-test', n: 'The <b>Result</b>: each module in green, then the answer of the model.' }];
  const saveOe = name => [
    { click: '.oe-save', n: '<b>Save</b> stores the configuration in the orchestration registry.', after: 700 },
    { type: 'ui5-dialog[open] ui5-input[name="name"]', v: name, n: `Name <b>${name}</b>.` },
    { type: 'ui5-dialog[open] ui5-combobox[name="scenario"]', v: 'orchestration', n: 'Scenario <b>orchestration</b>; the version starts at 0.0.1.' },
    { click: 'ui5-dialog[open] .ok', n: 'Save.', after: 900 }];
  const consV1 = {
    intro: ['', 'Onboarding creates an orchestration deployment.', '', 'A template with a variable.', '', '', '', '', '', ''],
    0: ws('aicore-conn', L.rg),
    1: [{ go: LPH('deployments'), n: '<b>ML Operations › Deployments</b>.' }, { at: { text: 'defaultOrchestrationConfig', sel: 'tr' }, n: 'The orchestration deployment is RUNNING: every orchestration call of this resource group goes through it.' }],
    2: oeOpen,
    3: userMsg("Here is a candidate's resume: {{?candidate_resume}}", 'candidate_resume', CV, 'In <b>Templating</b>, the <b>User</b> message. <b>{{?candidate_resume}}</b> is a placeholder.'),
    4: sysMsg('You are a helpful AI assistant for HR. Summarize the following CV in 10 sentences, focusing on qualifications, work experience and achievements. Include personal contact information, organizational history and personal interests.'),
    5: [advOn, modOn('fin', '<b>Input Filtering</b> ON: checks the prompt before the model sees it.'),
      { click: '#oe-sec-fin .oe-fall[data-t="az"]', n: '<b>Azure Content Safety</b>: select all four categories (Hate, Self-Harm, Sexual, Violence).', after: 500 },
      sliders('#oe-sec-fin', 0), { at: '#oe-sec-fin', n: 'Each slider to the left: <b>Allow Safe, Block Low, Medium and High</b>, the strictest setting.' }],
    6: [{ at: '#oe-sec-model', n: '<b>Model Configuration</b>: the model and its parameters. Any model that the orchestration deployment offers works, for example GPT-5 mini.' }],
    7: [modOn('fout', '<b>Output Filtering</b> ON: checks the answer before you get it.'),
      { click: '#oe-sec-fout .oe-fall[data-t="az"]', opt: true, after: 500 },
      sliders('#oe-sec-fout', 0), { at: '#oe-sec-fout', n: 'The same four categories, also at the strictest level.' }],
    8: runOe,
    9: saveOe('resume-summary'),
  };
  PR.SHOW['ai-core-orchestration-consumption'] = consV1;
  PR.SHOW['ai-core-orchestration-consumption-v2'] = { intro: consV1.intro, 0: consV1[0], 1: consV1[1], 2: oeOpen,
    3: userMsg("Here is a candidate's resume: {{?candidate_resume}}", 'candidate_resume', CV, 'The <b>User</b> message with the placeholder <b>{{?candidate_resume}}</b>.'),
    4: sysMsg('You are a helpful AI assistant for HR. Summarize the following CV in 10 sentences, focusing on qualifications, work experience and achievements.'),
    5: [{ at: '#oe-sec-model', n: '<b>Model Configuration</b>: pick the model; in v2 the modules are a list of steps in one config.' }],
    6: runOe, 7: saveOe('resume-summary-v2') };
  const optParts = (save) => ({
    0: ws('aicore-conn', L.rg),
    1: oeOpen,
    2: userMsg('Please analyze the sentiment of the following support request: {{?support_text}}', 'support_text', SUP, 'The <b>User</b> message: a support request in German with personal data.'),
    3: sysMsg('You are a customer support assistant. Return positive, neutral or negative with a one-line reason.'),
    4: [advOn, modOn('mask', '<b>Data Masking</b> ON: personal data is replaced before the model sees it. Mode <b>Anonymize</b>.'),
      ...['profile-email', 'profile-org', 'profile-person', 'profile-phone', 'profile-username-password'].map((k, i) => ({ click: `.oe-mck[data-k="${k}"]`, n: i ? '' : 'Select the entity types to mask: e-mail, organization, person, phone, and user name and password.', after: 250 }))],
    5: [modOn('tin', '<b>Input Translation</b> ON: the prompt is translated before the model call.'),
      ...lang('tin', 'src', 'German', 'German', 'Source <b>German</b>.'), ...lang('tin', 'tgt', 'English', 'English', 'Target <b>English</b>.'),
      modOn('tout', '<b>Output Translation</b> ON: the answer goes back to German.'),
      ...lang('tout', 'src', 'English (United', 'English (United States)', 'Source <b>English (United States)</b>.'), ...lang('tout', 'tgt', 'German', 'German', 'Target <b>German</b>.')],
    6: [modOn('fin', '<b>Input Filtering</b> ON.'),
      { click: '#oe-sec-fin .oe-fall[data-t="az"]', n: '<b>Azure Content Safety</b>: all four categories at the default level.', after: 500 },
      { js: async () => { const t = document.querySelector('#oe-sec-fin ui5-tab[data-t="lg"]'); if (t) t.closest('ui5-tabcontainer').dispatchEvent(new CustomEvent('tab-select', { detail: { tab: t } })); await new Promise(x => setTimeout(x, 500)); } },
      { click: '#oe-sec-fin .oe-fall[data-t="lg"]', n: '<b>Llama Guard 3</b>: a second filter with 14 categories. Select all.', after: 500 }],
    7: [{ at: '#oe-sec-model', n: '<b>Model Configuration</b>: the model of the run.' }, modOn('fout', '<b>Output Filtering</b> ON.'), { click: '#oe-sec-fout .oe-fall[data-t="az"]', opt: true, after: 500 }, { at: '#oe-sec-fout', n: 'Azure Content Safety on the answer as well.' }],
    8: runOe,
    ...(save ? { 9: saveOe('support-sentiment') } : {}),
  });
  function lang(k, f, q, name, n) { return [
    { click: `.oe-lang[data-k="${k}"][data-f="${f}"]`, after: 500 },
    { type: 'ui5-dialog[open] .lq', v: q },
    { click: { li: name }, n, after: 500 }]; }
  PR.SHOW['ai-core-orchestration-consumption-opt'] = { intro: [], ...optParts(false) };
  PR.SHOW['ai-core-orchestration-consumption-opt-v2'] = { intro: [], ...optParts(true) };

  /* ---------- prompt registry: a template file in Git, synced by an application ---------- */
  const PRJ = '/home/user/projects/aicore-pipelines', GH = 'practice-learner';
  const TPL1 = 'name: multi_task\nversion: 1.1.1\nscenario: multi-task-processing\nspec:\n  template:\n    - role: "system"\n      content: "{{ ?instruction }}"\n    - role: "user"\n      content: "Take {{ ?user_input }} from here"\n  defaults:\n    instruction: "default instruction"\n    user_input: "default user input"\n  additionalFields:\n    isDev: true\n';
  const TPL2 = 'name: multi_task\nversion: 1.1.2\nscenario: multi-task-processing\nspec:\n  template:\n    - role: "system"\n      content: "Turn the short notes you get into one clear, detailed paragraph."\n    - role: "user"\n      content: "{{ ?input_text }}"\n  defaults:\n    input_text: "AI Core: runs training and serving, scales on Kubernetes"\n';
  const appSynced = name => () => { const ap = (S.ai.apps || []).find(x => x.name === name); return !!ap && !ap.syncing && !!ap.sync; };
  const pickTpl = ver => [
    { click: '.oe-seltpl', n: '<b>Select Template</b> loads a template of the prompt registry into Templating.', after: 600 },
    { click: () => [...document.querySelectorAll('ui5-dialog[open] tr')].find(r => r.textContent.includes('multi_task') && r.textContent.includes(ver)), n: `<b>multi_task ${ver}</b>.`, after: 500 },
    { click: () => [...document.querySelectorAll('ui5-dialog[open] ui5-button')].find(b => b.textContent.trim() === 'Select'), opt: true, after: 600 },
    { at: '.oe-blk[data-i="0"]', n: 'Its messages are now in the template, with their variables.' }];
  PR.SHOW['ai-core-genaihub-prompt-registry'] = {
    intro: ['', 'A declarative template is a YAML file in Git.', 'SAP AI Core reads Git repositories you add.', 'An application syncs one folder.', '', 'The file names its scenario.', 'Declarative templates are read-only in the UI.', 'Use the template in an orchestration workflow.', '', 'A new version is a new commit.', ''],
    0: ws('aicore-conn', L.rg),
    1: [...space(), { term: `mkdir -p ${PRJ}/LearningScenarios`, cwd: '/home/user/projects' }, { term: `cd ${PRJ}`, n: 'A folder <b>aicore-pipelines</b> for the Git repository.' },
      { file: PRJ + '/LearningScenarios/multi_task.prompttemplate.ai.sap.yaml', v: TPL1, n: 'The file name must end in <b>.prompttemplate.ai.sap.yaml</b>. <b>name</b>, <b>version</b> and <b>scenario</b> identify the template; <b>spec</b> holds the messages with variables and their defaults.' },
      { term: 'git init' }, { term: 'git add .' }, { term: 'git commit -m "Add multi_task template"', n: 'Commit the file.' },
      { term: `git remote add origin https://github.com/${GH}/aicore-pipelines.git` }, { term: 'git push -u origin main', n: '<b>git push</b> to your GitHub repository.' }],
    2: [{ go: LPH('git'), n: '<b>SAP AI Core Administration › Git Repositories</b>.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="url"]', v: `https://github.com/${GH}/aicore-pipelines`, n: 'The URL of your repository.' },
      { type: 'ui5-dialog[open] [data-f="name"]', v: 'my-prompts', n: 'A name for it.' },
      { type: 'ui5-dialog[open] [data-f="user"]', v: GH, n: 'Your GitHub user...' },
      { type: 'ui5-dialog[open] [data-f="tok"]', v: 'ghp_practice_token_1234', n: '...and a personal access token as password.' },
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add. Onboarding takes a few seconds.', after: 800 },
      { until: () => ((S.ai.gitRepos || []).find(r => r.name === 'my-prompts') || {}).status === 'COMPLETED' }],
    3: [{ go: LPH('apps'), n: '<b>Applications</b>.' }, { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 600 },
      { type: 'ui5-dialog[open] [data-f="name"]', v: 'learning-scenarios-practice', n: 'Name <b>learning-scenarios-practice</b>.' },
      { pick: 'ui5-dialog[open] ui5-select[data-f="repo"]', v: `${GH}/aicore-pipelines`, n: 'Your repository.' },
      { type: 'ui5-dialog[open] [data-f="path"]', v: 'LearningScenarios', n: 'Path <b>LearningScenarios</b>; revision <b>HEAD</b> means the newest commit.' },
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Create.', after: 900 }],
    4: [{ until: appSynced('learning-scenarios-practice') },
      { click: { text: 'learning-scenarios-practice', sel: '.aa-tile' }, n: 'Open the application.', after: 800 },
      { at: { text: 'PromptTemplate', sel: 'tr' }, n: 'Synced and Healthy: the resource <b>multi_task</b> of kind <b>PromptTemplate</b>. <b>Sync</b> would start a sync at once instead of waiting about 3 minutes.' }],
    5: [{ go: LPH('scenarios'), n: '<b>ML Operations › Scenarios</b>.' }, { at: { text: 'multi-task-processing', sel: 'tr' }, n: '<b>multi-task-processing</b>, the scenario of your file. It has no executables, only templates.' }],
    6: [{ go: LPH('prompts') }, { click: { btn: 'Dismiss', dlg: true }, opt: true, after: 500 },
      { at: { text: 'multi_task', sel: 'tr' }, n: '<b>Prompt Management › Templates</b>: multi_task 1.1.1, marked <b>declarative</b>. You change it in Git only.' }],
    7: [...oeOpen, ...pickTpl('1.1.1'), advOn,
      modOn('mask', '<b>Data Masking</b> ON.'), { click: '.oe-mck[data-k="profile-person"]', n: 'Person names...', after: 250 }, { click: '.oe-mck[data-k="profile-org"]', n: '...and organizations.', after: 250 },
      modOn('fin', '<b>Input Filtering</b> ON.'), { click: '#oe-sec-fin .oe-fall[data-t="az"]', n: 'Azure Content Safety: select all, at the default level (Allow Safe and Low, Block Medium and High).', after: 500 },
      modOn('fout', '<b>Output Filtering</b> ON.'), { click: '#oe-sec-fout .oe-fall[data-t="az"]', opt: true, after: 500 },
      { at: '#oe-sec-model', n: 'Pick a model in <b>Model Configuration</b>.' }],
    8: [{ type: '.oe-vtab ui5-input[data-v="instruction"]', v: 'Give a short explanation of SAP AI Core and its main functions.', n: '<b>instruction</b>: the task for the model.' },
      { type: '.oe-vtab ui5-input[data-v="user_input"]', v: 'What can SAP AI Core do?', n: '<b>user_input</b>: the question.' }, ...runOe],
    9: [...space(), { file: PRJ + '/LearningScenarios/multi_task.prompttemplate.ai.sap.yaml', v: TPL2, n: 'Same name and scenario, version <b>1.1.2</b>, and a new task: turn short notes into a paragraph.' },
      { term: 'git add .', cwd: PRJ }, { term: 'git commit -m "multi_task 1.1.2: text expansion"' }, { term: 'git push', n: 'Push the new version.' },
      { go: LPH('apps') }, { click: { text: 'learning-scenarios-practice', sel: '.aa-tile' }, after: 700 },
      { click: '.aa-sync', n: '<b>Sync</b> now.', after: 800 }, { until: appSynced('learning-scenarios-practice') },
      { at: { text: 'PromptTemplate', sel: 'tr' }, n: 'Both versions are in the registry now.' }],
    10: [...oeOpen, ...pickTpl('1.1.2'), ...runOe],
  };

  /* ---------- grounding: resource group, documents, generic secret, data repository, grounding module ---------- */
  const GRG = L.rgG; // grounding-practice
  const rgCreate = [
    { go: LPH('rgs'), n: '<b>SAP AI Core Administration › Resource Groups</b>.' },
    { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 600 },
    { type: 'ui5-dialog[open] [data-f="id"]', v: GRG, n: `Resource Group ID <b>${GRG}</b> (unique in the tenant).` },
    { click: 'ui5-dialog[open] .aa-ladd', n: 'Add a label.', after: 400 },
    { type: () => [...document.querySelectorAll('ui5-dialog[open] .aa-lk')].pop(), v: 'document-grounding', n: 'Key <b>document-grounding</b>...' },
    { click: () => [...document.querySelectorAll('ui5-dialog[open] .aa-lsw')].pop(), n: '...value <b>true</b>: only resource groups with this label can use grounding.', after: 300 },
    { click: 'ui5-dialog[open] ui5-button.ok', n: 'Create. Provisioning takes a few seconds.', after: 800 },
    { until: () => { const r = (S.ai.rgs || []).find(x => x.id === GRG); return !!r && (!r.status || /PROVISIONED|Provisioned/.test(r.status)); } }];
  const selGrg = [{ go: LPH('workspaces'), n: `Switch to the resource group <b>${GRG}</b>.` }, { click: { text: 'aicore-conn', sel: '#connTiles > *' }, after: 900 }, { click: { text: GRG, sel: '#rgTiles > *' }, n: `<b>${GRG}</b>: everything below lives in it.`, after: 1000 }];
  const orchDep = [...cfgWiz('orchestration-grounding', 'orchestration', 'orchestration'), ...depWiz('orchestration-grounding')];
  const docs = [{ go: LPH('generic'), n: 'The grounding pipeline reads documents from your S3 bucket.' },
    { js: async () => { PR_GR_PUT(); await new Promise(x => setTimeout(x, 400)); } },
    { at: '.lp-head, h1', n: 'MyBTP put the two practice documents (facility requests and service feedback) into <b>s3://genai-practice-bucket/facility-docs/</b>, as <b>aws s3 cp</b> would from a terminal.' }];
  const AWS = { access_key_id: 'AKIAMYBTPPRACTICE01', secret_access_key: 'practice-secret-key', bucket: 'genai-practice-bucket', host: 's3-eu-central-1.amazonaws.com', region: 'eu-central-1', url: 'https://s3-eu-central-1.amazonaws.com', username: 'practice', authentication: 'NoAuthentication', description: 'AWS S3 credentials for document grounding', type: 'HTTP', proxyType: 'Internet' };
  const label = (k, v, n) => [{ click: 'ui5-dialog[open] .aa-ladd', after: 300 },
    { type: () => [...document.querySelectorAll('ui5-dialog[open] .aa-ltab tr[data-i] .aa-lk')].pop(), v: k, n },
    { type: () => [...document.querySelectorAll('ui5-dialog[open] .aa-ltab tr[data-i] .aa-lv')].pop(), v }];
  const genSecret = [{ go: LPH('generic'), n: `<b>Generic Secrets</b> at resource group level (${GRG}).` },
    { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 500 },
    { type: 'ui5-dialog[open] [data-f="name"]', v: 'aws-credentials-1', n: 'Name <b>aws-credentials-1</b>.' },
    { type: 'ui5-dialog[open] .aa-code', v: JSON.stringify(AWS, null, 1), n: 'The secret: the practice AWS keys, bucket, host and region as JSON. SAP AI Core stores the values encoded.' },
    ...label('document-grounding', 'true', 'Label <b>document-grounding</b> = true...'), ...label('documentRepositoryType', 'S3', '...and <b>documentRepositoryType</b> = S3.'),
    { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add.', after: 600 }];
  const repoOf = () => (S.ai.repos || []).find(r => r.secret === 'aws-credentials-1' && r.rg === GRG);
  const dataRepo = [{ go: LPH('grounding'), n: '<b>Generative AI Hub › Grounding Management</b>: data repositories made by pipelines.' },
    { click: '.gr-create', n: '<b>Create</b>.', after: 600 },
    { at: 'ui5-dialog[open]', n: 'Embedding model: keep <b>Text Embedding 3 Large</b>.' },
    { pick: 'ui5-dialog[open] .g-type', v: 'S3', n: 'Document Store Type <b>S3</b>.' },
    { pick: 'ui5-dialog[open] .g-sec', v: 'aws-credentials-1', n: 'The generic secret <b>aws-credentials-1</b>: bucket, region and keys come from it.' },
    { type: 'ui5-dialog[open] .g-path', v: 'facility-docs', n: 'Include path <b>facility-docs</b>: only these documents are read.' },
    { click: { btn: 'Create', dlg: true }, n: 'Create starts the pipeline.', after: 1000 }];
  const waitRepo = [{ until: () => { const r = repoOf(); return !!r && /COMPLETED|Completed/.test(r.status || ''); } },
    { go: LPH('grounding') }, { at: () => { const r = repoOf(); return r && [...document.querySelectorAll('tr, .gr-card, .lp-tile')].find(e => e.textContent.includes(r.id)); }, n: 'The pipeline is <b>Completed</b>: the documents are split into chunks and embedded.' }];
  const grTpl = [{ type: '.oe-blk[data-i="0"] .oe-text', v: 'Answer briefly and only from the context. If the context does not hold the answer, say so. Request: {{?groundingRequest}} Context: {{?groundingOutput}}', n: 'A user message with two variables: the question <b>groundingRequest</b> and the retrieved text <b>groundingOutput</b>.' },
    { type: '.oe-vtab ui5-input[data-v="groundingRequest"]', v: 'Is there any complaint?', n: 'Default value of groundingRequest: <b>Is there any complaint?</b>' }];
  const grMod = [advOn, modOn('grounding', '<b>Grounding</b> ON.'),
    { pick: '.oe-gin[data-i="0"] .oe-gsel', v: 'groundingRequest', n: '<b>Input variable</b>: groundingRequest is the search query.' },
    { type: '.oe-gout', v: 'groundingOutput', n: '<b>Output variable</b>: the chunks found go into groundingOutput.' },
    { click: '.oe-radd', n: '<b>Add Data Repository</b>.', after: 600 },
    { click: () => { const r = repoOf(); return r && [...document.querySelectorAll('ui5-dialog[open] .oe-rcard')].find(c => c.textContent.includes(r.id)); }, n: 'Your pipeline collection.', after: 300 },
    { click: 'ui5-dialog[open] .ok', after: 600 },
    { type: '.oe-rlim .oe-rln', v: '10', n: '<b>Max Chunks</b> 10: at most ten pieces of text go into the prompt.' }];
  const grounding = {
    intro: ['', 'Grounding needs its own labelled resource group.', '', 'Orchestration runs per resource group.', '', 'The secret tells the pipeline how to reach the bucket.', 'The pipeline embeds the documents.', '', '', '', '', '', ''],
    0: ws('aicore-conn', L.rg), 1: rgCreate, 2: selGrg, 3: orchDep, 4: docs, 5: genSecret, 6: dataRepo, 7: waitRepo, 8: oeOpen,
    9: [...grTpl, ...grMod], 10: [{ at: '.oe-blk[data-i="0"]', n: 'The template: the request, and the context that grounding fills in. The model must answer only from that context.' }], 11: [{ at: '#oe-sec-model', n: '<b>Model Configuration</b>: a model of the orchestration deployment.' }],
    12: [...runOe, { at: '.oe-test', n: 'The answer names the complaints from your documents (the skipped east-wing windows, the rooftop noise).' }] };
  PR.SHOW['ai-core-orchestration-grounding'] = grounding;
  PR.SHOW['ai-core-orchestration-grounding-v2'] = grounding;

  // the job-description variant: SharePoint as document store, default variable names, a run without and with grounding
  const b64 = t => btoa(t);
  const SP = { url: b64('https://acme.sharepoint.com'), clientId: b64('practice-client-id'), clientSecret: b64('practice-client-secret'), tokenServiceURL: b64('https://login.microsoftonline.com/practice/oauth2/v2.0/token'), user: b64('hr.bot@acme.example'), password: b64('practice-password') };
  const spRepo = () => (S.ai.repos || []).find(r => r.secret === L.gsec && r.rg === GRG);
  const jdTpl = 'Generate five interview questions for this job description: {{?grounding_input_variable_1}} Use only this context: {{?grounding_output_variable}}';
  PR.SHOW['ai-core-orchestration-grounding-jd'] = {
    intro: ['', 'Grounding needs its own labelled resource group.', '', 'Orchestration runs per resource group.', 'The secret tells the pipeline how to reach SharePoint.', 'The pipeline embeds the documents.', '', '', '', 'First without grounding...', '...then with it.'],
    0: ws('aicore-conn', L.rg), 1: rgCreate, 2: selGrg, 3: orchDep,
    4: [{ go: LPH('generic'), n: `<b>Generic Secrets</b> at resource group level (${GRG}).` }, { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 500 },
      { type: 'ui5-dialog[open] [data-f="name"]', v: L.gsec, n: `Name <b>${L.gsec}</b>.` },
      { type: 'ui5-dialog[open] .aa-code', v: JSON.stringify(SP, null, 1), n: 'SharePoint credentials as JSON, each value <b>base64</b> encoded: site URL, client ID and secret, token service URL, user and password (practice values).' },
      ...label('ext.ai.sap.com/document-grounding', 'true', 'Label <b>ext.ai.sap.com/document-grounding</b> = true...'),
      ...label('ext.ai.sap.com/documentRepositoryType', 'MSSharePoint', '...and <b>documentRepositoryType</b> = MSSharePoint, so Grounding Management offers it for SharePoint.'),
      { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add.', after: 600 }],
    5: [{ go: LPH('grounding'), n: '<b>Grounding Management</b>.' }, { click: '.gr-create', n: '<b>Create</b>.', after: 600 },
      { pick: 'ui5-dialog[open] .g-type', v: 'MSSharePoint', n: 'Document Store Type <b>MSSharePoint</b>.' },
      { pick: 'ui5-dialog[open] .g-sec', v: L.gsec, n: `Generic secret <b>${L.gsec}</b>.` },
      { type: 'ui5-dialog[open] .g-site', v: 'HR_job_descriptions', n: 'Document Store Name: the SharePoint site with the job descriptions, <b>HR_job_descriptions</b>.' },
      { click: { btn: 'Create', dlg: true }, n: 'Create starts the pipeline.', after: 1000 }],
    6: [{ until: () => { const r = spRepo(); return !!r && /COMPLETED|Completed|FINISHED/.test(r.status || ''); } }, { go: LPH('grounding') },
      { at: () => { const r = spRepo(); return r && [...document.querySelectorAll('tr, .gr-card, .lp-tile')].find(e => e.textContent.includes(r.id)); }, n: 'Completed: all documents are indexed.' }],
    7: oeOpen,
    8: [{ type: '.oe-blk[data-i="0"] .oe-text', v: jdTpl, n: 'The user message uses both default grounding variables: the question goes in <b>grounding_input_variable_1</b>, the chunks come back in <b>grounding_output_variable</b>.' },
      { type: '.oe-vtab ui5-input[data-v="grounding_input_variable_1"]', v: 'Data Scientist', n: 'The question: the job title.' },
      advOn, modOn('grounding', '<b>Grounding</b> ON.'),
      { pick: '.oe-gin[data-i="0"] .oe-gsel', v: 'grounding_input_variable_1', opt: true },
      { click: '.oe-radd', n: '<b>Add Data Repository</b>.', after: 600 },
      { click: () => { const r = spRepo(); return r && [...document.querySelectorAll('ui5-dialog[open] .oe-rcard')].find(c => c.textContent.includes(r.id)); }, n: 'Your SharePoint collection.', after: 300 },
      { click: 'ui5-dialog[open] .ok', after: 600 }],
    9: [modOn('grounding', 'Switch <b>Grounding</b> OFF for a moment.'),
      { type: '.oe-ival[data-v="grounding_output_variable"]', v: 'no context', n: 'With grounding off, nothing fills <b>grounding_output_variable</b>, so it becomes a normal required input. Type <b>no context</b>.' }, ...runOe, { at: '.oe-test', n: 'Without grounding the model only knows the job title: generic questions.' }],
    10: [modOn('grounding', 'Grounding ON again.'), ...runOe, { at: '.oe-test', n: 'Now the questions come from the job description in your documents; <b>Trace</b> shows the retrieved chunks.' }],
  };

  /* ---------- evaluation (quickstart, comprehensive, with grounding) ---------- */
  // a group of actions done only when needed: the condition is read once, at its first action
  const onlyIf = (fn, acts) => { let ok = false; return acts.map((a, i) => Object.assign({}, a, { when: () => (i === 0 ? (ok = !!fn()) : ok) })); };
  const rgNow = () => (S.ai || {}).rg || 'default';
  const hasOs = name => (S.ai.osSecrets || []).some(s => s.name === name && (s.rg || 'default') === rgNow());
  const osAdd = (name, prefix, why) => onlyIf(() => !hasOs(name), [
    { go: LPH('os'), n: '<b>SAP AI Core Administration › Object Store Secrets</b> of the selected resource group.' },
    { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 500 },
    { type: 'ui5-dialog[open] [data-f="name"]', v: name, n: `Name <b>${name}</b>. ${why}` },
    ...(prefix ? [{ type: 'ui5-dialog[open] [data-f="path"]', v: prefix, n: `Path Prefix <b>${prefix}</b>: everything this secret writes or reads sits under it in the bucket.` }] : []),
    { type: 'ui5-dialog[open] .aa-kvi[data-k="bucket"]', v: 'genai-practice-bucket', n: 'Type Amazon S3. Bucket <b>genai-practice-bucket</b>...' },
    { type: 'ui5-dialog[open] .aa-kvi[data-k="endpoint"]', v: 's3-eu-central-1.amazonaws.com', n: '...its endpoint and region...' },
    { type: 'ui5-dialog[open] .aa-kvi[data-k="region"]', v: 'eu-central-1' },
    { type: 'ui5-dialog[open] .aa-kvi[data-k="AWS_ACCESS_KEY_ID"]', v: 'AKIAMYBTPPRACTICE01', n: '...and the practice access keys.' },
    { type: 'ui5-dialog[open] .aa-kvi[data-k="AWS_SECRET_ACCESS_KEY"]', v: 'practice-secret-key' },
    { click: 'ui5-dialog[open] ui5-button.ok', n: 'Add.', after: 700 }]);
  const osShow = name => [{ go: LPH('os') }, { at: () => document.querySelector(`.aa-tile[data-name="${name}"]`) || [...document.querySelectorAll('.aa-tile, .aa-tab tbody tr')].find(e => e.textContent.includes(name)), n: `The secret <b>${name}</b> in the selected resource group.` }];
  const artAdd = (sub, desc) => [
    { go: LPH('optimizations?tab=artifacts'), n: '<b>Generative AI Hub › Optimizations</b>, tab <b>Artifacts</b>: datasets and results the jobs use.' },
    { click: { btn: 'Add' }, n: '<b>Add</b>.', after: 600 },
    { click: { text: 'Existing URL', sel: 'ui5-dialog[open] ui5-segmented-button-item' }, n: 'Registration Mode <b>Existing URL</b>: the file is in the bucket already, so only a pointer is registered.', after: 400 },
    { click: 'ui5-dialog[open] .a-scen', n: 'Select Scenario...', after: 400 },
    { click: { menu: 'genai-evaluations' }, n: '...<b>genai-evaluations</b>.', after: 400 },
    { type: 'ui5-dialog[open] .a-name', v: 'genai-eval-test-data', n: 'Name <b>genai-eval-test-data</b>.' },
    { type: 'ui5-dialog[open] .a-desc', v: desc },
    { pick: 'ui5-dialog[open] .a-os', v: 'genai-data', n: 'Object store <b>genai-data</b>: the secret that points to the bucket.' },
    { type: 'ui5-dialog[open] .a-sub', v: sub, n: `Sub-folder path <b>${sub}</b>.` },
    { click: 'ui5-dialog[open] .a-lbl', n: '<b>Add Labels</b>.', after: 400 },
    { type: 'ui5-dialog[open] .a-lk', v: 'prompt-evaluation', n: 'Label <b>prompt-evaluation</b> = true: the evaluation wizard lists only datasets with it.' },
    { type: 'ui5-dialog[open] .a-lv', v: 'true' },
    { at: 'ui5-dialog[open]', n: `The URL is built from both: <b>ai://genai-data/${sub}</b>.` },
    { click: { btn: 'Add', dlg: true }, n: 'Add.', after: 700 }];
  const evJob = () => { const j = ((S.ai.op || {}).jobs || []).filter(x => x.kind === 'evaluation' && x.rg === rgNow()); return j[j.length - 1]; };
  const evStart = [{ go: LPH('optimizations'), n: '<b>Optimizations</b>: the jobs, runs and artifacts of evaluation and prompt optimization.' },
    { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 600 },
    { click: 'ui5-dialog[open] .op-tcard[data-k="evaluation"]', n: 'Task type <b>Evaluation</b>.', after: 800 }];
  const metCard = n => () => [...document.querySelectorAll('.op-mcards.pick .op-mcard')].find(c => { const m = c.querySelector('.op-mname'); return m && m.textContent.trim() === n; });
  const evDs = (file, num) => [
    { click: '.ev-ds', n: '<b>Test Dataset</b>: value help.', after: 600 },
    { click: { text: 'genai-eval-test-data', sel: 'ui5-dialog[open] tr[data-id]' }, n: 'The artifact <b>genai-eval-test-data</b>.', after: 500 },
    { type: '.ev-file', v: file, n: `File Type CSV, Dataset File <b>${file}</b>.` },
    ...(num ? [{ type: '.ev-n', v: num, n: `Number of test samples <b>${num}</b>.` }] : [])];
  const evMets = (mets, why) => [{ click: { btn: 'Next' }, n: '<b>Next</b>: 2. Select Metrics.', after: 700 },
    ...mets.map((m, i) => ({ click: metCard(m), n: i === 0 ? `${why} <b>${m}</b>...` : `...<b>${m}</b>${i === mets.length - 1 ? '.' : '...'}`, after: 300 }))];
  const evFinish = mapJson => [{ click: { btn: 'Next' }, n: '<b>Next</b>: 3. Additional Configurations. Repetitions 1; the orchestration deployment of the resource group is filled in.', after: 700 },
    ...(mapJson ? [{ click: '.ev-mm ui5-segmented-button-item[data-v="json"]', n: '<b>Variable Mappings</b> in JSON.', after: 500 },
      { type: '.ev-mjson', v: mapJson, n: 'The RAG metrics need a <b>reference</b>; the dataset calls that column <b>answer</b>. Map metric/reference to data/answer, or the job fails with KeyError: \'reference\'.' }] : []),
    { click: { btn: 'Review' }, n: '<b>Review</b>: 4. everything on one page.', after: 700 },
    { click: { btn: 'Create' }, n: '<b>Create</b>: the job starts.', after: 1000 }];
  const execRow = () => { const j = evJob(); const rows = [...document.querySelectorAll('.ml-tab tbody tr')]; return (j && rows.find(r => r.textContent.includes(j.id))) || rows.find(r => r.textContent.includes('genai-evaluation_autogenerated')); };
  const evExec = [{ go: LPH('executions'), n: '<b>ML Operations › Executions</b>: the job runs as an execution with the configuration <b>genai-evaluation_autogenerated</b>.' },
    { at: execRow, n: 'Status Unknown, Pending, Running... MyBTP waits until it is <b>Completed</b>.' },
    { until: () => { const j = evJob(); return !!j && /COMPLETED|DEAD|FAILED/.test(j.status); } },
    { go: LPH('configs') }, { go: LPH('executions') },
    { click: execRow, n: '<b>Completed</b>. Open it.', after: 900 }];
  const evOut = met => [{ at: { text: 'evaluation_result' }, n: 'The process flow: input artifact <b>genai-eval-test-data</b>, outputs <b>evaluation_result</b> (every answer with its scores, in SQLite) and <b>debug_files</b>.' },
    { js: async () => { const tc = document.querySelector('.ml-tabs'); const t = tc && tc.querySelector('ui5-tab[data-t="metric-m"]'); if (t) tc.dispatchEvent(new CustomEvent('tab-select', { detail: { tab: t } })); await new Promise(r => setTimeout(r, 700)); } },
    { at: { text: met }, n: '<b>Metric Resource › Metrics</b>: the scores per run as tracking metrics, for example mean and median of each metric.' }];
  const runRow = name => () => [...document.querySelectorAll('.op-rtab tbody tr')].find(r => r.textContent.includes(name));
  const evClean = [{ go: LPH('executions'), n: 'Clean up. <b>Executions</b> first: a configuration can\'t be deleted while an execution uses it.' },
    { click: () => { const r = execRow(); return r && r.querySelector('.ml-ck'); }, n: 'Select your evaluation execution...', after: 300 },
    { click: '.ml-del', n: '...<b>Delete</b>.', after: 500 },
    { click: { btn: 'Delete', dlg: true }, n: 'Confirm. The runs stay in Optimizations.', after: 800 }];
  const cfgClean = [{ go: LPH('configs'), n: '<b>ML Operations › Configurations</b>.' },
    { click: { text: 'genai-evaluation_autogenerated', sel: '.ml-tab tbody tr' }, n: 'The <b>genai-evaluation_autogenerated</b> of your job.', after: 700 },
    { click: '.ml-cdel', n: 'No execution uses it now: <b>Delete</b>.', after: 500 },
    { click: { btn: 'Delete', dlg: true }, n: 'Confirm.', after: 800 }];
  const orchCheck = [{ go: LPH('deployments'), n: '<b>ML Operations › Deployments</b>: the evaluation calls the models through an <b>orchestration</b> deployment. It must be <b>Running</b>.' },
    { at: { text: 'orchestration', sel: '.ml-tab tbody tr' }, opt: true, n: 'Here it is, Running.' }];
  const MQ = 'For the consumer health question below, list what the medicine helps with and its possible side effects: {{?question}}';
  const qeData = [{ go: LPH('os') }, { js: async () => { PR_QE_PUT(); await new Promise(x => setTimeout(x, 400)); } },
    { at: '.lp-head, h1', n: 'AI Launchpad has no upload for this. MyBTP put <b>medicalqna_dataset.csv</b> (health questions with reference answers) into <b>s3://genai-practice-bucket/genaiEvaluation/practice/testdata/</b>, as <b>aws s3 cp</b> would.' }];
  const evIntro = ['', 'The models are called through orchestration.', 'The secret lets SAP AI Core read the bucket.', '', 'An artifact is a named pointer to data.'];

  PR.SHOW['ai-core-genaihub-evaluation'] = {
    intro: [...evIntro, 'The prompt to evaluate, with a variable for the dataset column.', '', 'One run per model.', '', '', '', 'Clean up.', ''],
    0: ws('aicore-conn', 'default'), 1: orchCheck, 2: [...osAdd('genai-data', '', 'The evaluation reads the test data through it.'), ...osShow('genai-data')], 3: qeData,
    4: artAdd('genaiEvaluation/practice', 'Demo artifacts for evaluation flow.'),
    5: [{ go: LPH('prompts'), n: '<b>Generative AI Hub › Prompt Management</b>.' },
      { click: { btn: 'Dismiss', dlg: true }, opt: true, n: 'A one-time <b>Information notice</b>. Dismiss it.', after: 500 },
      { click: '.pm-create', n: '<b>Create</b> opens the Prompt Editor.', after: 900 },
      { click: { btn: 'Create New', dlg: true }, opt: true, after: 600 },
      { type: '.pe-blk[data-i="0"] .pe-text', v: MQ, n: 'The User message ends with <b>{{?question}}</b>: the column <b>question</b> of the CSV fills it for each row.' },
      { click: '.pe-save', n: '<b>Save Template</b>.', after: 800 },
      { type: 'ui5-dialog[open] ui5-combobox[name="scenario"]', v: 'genai-evaluations', n: 'Scenario <b>genai-evaluations</b>...' },
      { type: 'ui5-dialog[open] ui5-combobox[name="name"]', v: 'prompt-registry-eval-acc-test', n: '...name <b>prompt-registry-eval-acc-test</b>...' },
      { type: 'ui5-dialog[open] ui5-combobox[name="version"]', v: '1.0.0', n: '...version <b>1.0.0</b>.' },
      { click: 'ui5-dialog[open] .ok', n: 'Save.', after: 900 }],
    6: [{ go: LPH('prompts'), n: 'Back in <b>Prompt Management</b>.' }, { click: { btn: 'Dismiss', dlg: true }, opt: true, after: 500 },
      { at: { text: 'prompt-registry-eval-acc-test', sel: '.pm-tab tbody tr' }, n: 'Your template: scenario genai-evaluations, version 1.0.0, managed <b>imperative</b> (saved here, not synced from Git).' }],
    7: [...evStart,
      { click: '.ev-mode ui5-segmented-button-item[data-v="pm"]', opt: true, after: 400 },
      { click: '.ev-tpl', n: '1. Select Test Input. Runs <b>Prompt and Model</b>. <b>Select Prompt Template</b>.', after: 600 },
      { click: { text: 'prompt-registry-eval-acc-test', sel: 'ui5-dialog[open] tr[data-tid]' }, n: 'Your template.', after: 500 },
      { click: '.ev-models', n: '<b>Select Models</b>: one run per model, so pick two to compare.', after: 600 },
      ...pickModel('GPT-5 mini', '<b>GPT-5 mini</b>...'),
      ...pickModel('Gemini 3.5 Flash', '...and <b>Gemini 3.5 Flash</b>.'),
      { click: 'ui5-dialog[open] .ok', after: 500 },
      ...evDs('testdata/medicalqna_dataset.csv', '20'),
      ...evMets(['BERT Score', 'Pointwise Answer Relevance', 'Pointwise Correctness', 'Pointwise Instruction Following'], 'A computed metric that compares with the reference answer, and LLM-as-a-judge metrics:'),
      ...evFinish()],
    8: evExec, 9: evOut('BERT Score'),
    10: [{ go: LPH('optimizations'), n: 'Back in <b>Optimizations</b>, tab <b>Runs</b>: one run per model.' },
      { at: () => { const r = runRow('prompt-registry-eval-acc-test')(); return r && r.querySelector('.op-ck'); }, n: 'Select both runs of your job with their checkboxes.' },
      { js: async () => { LP.ui.op = LP.ui.op || {}; LP.ui.op.sel = LP.op.runs().filter(r => /prompt-registry-eval-acc-test/.test(r.name)).slice(-2).map(r => r.id); render(); await new Promise(r => setTimeout(r, 500)); } },
      { click: { btn: 'Compare' }, n: '<b>Compare</b>.', after: 1000 },
      { at: { text: 'Runs Comparison' }, n: '<b>Runs Comparison</b>: each metric as bars per run, so you see which model did better.' }],
    11: evClean, 12: cfgClean };

  PR.SHOW['ai-core-genaihub-evaluation-comprehensive'] = {
    intro: [...evIntro, 'This time the prompt lives in an orchestration configuration.', 'Metrics are computed or judged by an LLM.', '', '', '', '', 'Clean up.', ''],
    0: ws('aicore-conn', 'default'), 1: orchCheck, 2: [...osAdd('genai-data', '', 'The evaluation reads the test data through it.'), ...osShow('genai-data')], 3: qeData,
    4: artAdd('genaiEvaluation/practice', 'Demo artifacts for evaluation flow.'),
    5: [...oeOpen,
      { click: '.oe-blk[data-i="0"] ui5-segmented-button-item[data-r="system"]', n: 'Make the message a <b>System</b> message.', after: 400 },
      { type: '.oe-blk[data-i="0"] .oe-text', v: MQ, n: 'The instruction with the variable <b>{{?question}}</b>.' },
      { at: '#oe-sec-model', n: '<b>Model Configuration</b>: the model that answers.' },
      { click: '.oe-save', n: '<b>Save</b>.', after: 700 },
      { type: 'ui5-dialog[open] ui5-input[name="name"]', v: 'evaluation_orchestration_registry', n: 'Name <b>evaluation_orchestration_registry</b>.' },
      { type: 'ui5-dialog[open] ui5-combobox[name="scenario"]', v: 'genai-evaluations', n: 'Scenario <b>genai-evaluations</b>.' },
      { click: 'ui5-dialog[open] .ok', n: 'Save it in the orchestration registry.', after: 900 }],
    6: [{ go: LPH('optimizations?tab=metrics'), n: 'Tab <b>Metric Evaluators</b>: <b>Computed</b> metrics (BERT Score, BLEU, ROUGE, Exact Match, content filters...) and <b>LLM-as-a-judge</b> ones (instruction following, correctness, relevance, conciseness).' },
      { click: { text: 'BERT Score', sel: '.op-mcard' }, n: 'Open <b>BERT Score</b>: it compares with a reference column, which this dataset has.', after: 900 }],
    7: [...evStart,
      { click: '.ev-mode ui5-segmented-button-item[data-v="oc"]', n: 'Runs <b>Orchestration Configuration</b>.', after: 500 },
      { click: '.ev-ocs', n: '<b>Orchestration Configurations</b>: one run per configuration.', after: 600 },
      { click: { text: 'evaluation_orchestration_registry', sel: 'ui5-dialog[open] tr[data-id]' }, n: 'Yours.', after: 300 },
      { click: 'ui5-dialog[open] .ok', after: 500 },
      ...evDs('testdata/medicalqna_dataset.csv', '20'),
      ...evMets(['BERT Score', 'Content Filter on Input', 'Pointwise Instruction Following', 'Content Filter on Output'], 'Computed and judge metrics:'),
      ...evFinish()],
    8: evExec, 9: evOut('BERT Score'),
    10: [{ go: LPH('optimizations'), n: '<b>Optimizations</b>, tab <b>Runs</b>.' },
      { click: runRow('evaluation_orchestration_registry'), n: 'The run of your configuration: the score of each metric, and how often the content filters fired.', after: 900 },
      { at: '.lp-head, h1', n: 'Select it with runs of other jobs and <b>Compare</b> to see them side by side.' }],
    11: evClean, 12: cfgClean };

  const repoE = () => (S.ai.repos || []).find(r => r.secret === 'aws-credentials-1' && r.rg === GRG && (r.paths || []).includes('emanual-docs'));
  const hasGs = () => (S.ai.genericSecrets || []).some(s => s.name === 'aws-credentials-1' && s.rg === GRG && s.repoType === 'S3');
  const orchIn = rg => (S.ai.deployments || []).some(d => d.rg === rg && d.status === 'RUNNING' && (S.ai.configs || []).some(c => c.id === d.config && c.scenario === 'orchestration'));
  const RAGT = 'You help owners of this TV. Answer only from the manual text below; if it does not say, reply "The manual does not cover this." Question: {{?topic}} Manual text: {{?groundingOutput}}';
  PR.SHOW['ai-core-genaihub-evaluation-with-grounding'] = {
    intro: ['Everything happens in the grounding resource group.', 'Orchestration runs per resource group.', 'Two object store secrets: one for the output, one for the data.', '', 'The pipeline reaches the bucket with this secret.', 'The pipeline embeds the manual.', '', '', 'The configuration to evaluate retrieves from the manual.', 'RAG metrics judge retrieval and answer.', '', '', 'Clean up.'],
    0: [...onlyIf(() => !(S.ai.rgs || []).some(r => r.id === GRG), rgCreate), ...selGrg],
    1: [...onlyIf(() => !orchIn(GRG), orchDep), { go: LPH('deployments'), n: `<b>Deployments</b> of ${GRG}: the orchestration deployment is <b>Running</b>.` }],
    2: [...osAdd('default', 'eval-output', 'The evaluation writes its output artifacts through <b>default</b> (SAP marks it as mandatory).'), ...osAdd('genai-data', '', 'The evaluation reads the test data through it.'), ...osShow('genai-data')],
    3: [{ go: LPH('os') }, { js: async () => { PR_QG_PUT(); await new Promise(x => setTimeout(x, 400)); } },
      { at: '.lp-head, h1', n: 'MyBTP put <b>emanual.csv</b> (topic, answer, context) into genaiEvaluation/practice-rag/testdata/ and the TV manual <b>tv-user-manual.txt</b> into emanual-docs/ of the bucket.' }],
    4: [...onlyIf(() => !hasGs(), genSecret), { go: LPH('generic') }, { at: { text: 'aws-credentials-1', sel: 'tr, .aa-tile' }, n: '<b>aws-credentials-1</b> with both grounding labels.' }],
    5: [{ go: LPH('grounding'), n: '<b>Grounding Management</b>.' }, { click: '.gr-create', n: '<b>Create</b>.', after: 600 },
      { pick: 'ui5-dialog[open] .g-type', v: 'S3', n: 'Document Store Type <b>S3</b>.' },
      { pick: 'ui5-dialog[open] .g-sec', v: 'aws-credentials-1', n: 'Generic secret <b>aws-credentials-1</b>.' },
      { type: 'ui5-dialog[open] .g-path', v: 'emanual-docs', n: 'Include path <b>emanual-docs</b>: only the manual.' },
      { click: { btn: 'Create', dlg: true }, n: 'Create starts the pipeline.', after: 1000 }],
    6: [{ until: () => { const r = repoE(); return !!r && /COMPLETED|Completed|FINISHED/.test(r.status || ''); } }, { go: LPH('grounding') },
      { at: () => { const r = repoE(); return r && [...document.querySelectorAll('tr, .gr-card, .lp-tile')].find(e => e.textContent.includes(r.id)); }, n: 'Completed: the manual is split into chunks and embedded.' }],
    7: artAdd('genaiEvaluation/practice-rag', 'Test data for the RAG evaluation.'),
    8: [...oeOpen,
      { type: '.oe-blk[data-i="0"] .oe-text', v: RAGT, n: 'The question <b>{{?topic}}</b> (a column of the CSV) and the retrieved text <b>{{?groundingOutput}}</b>.' },
      advOn, modOn('grounding', '<b>Grounding</b> ON.'),
      { pick: '.oe-gin[data-i="0"] .oe-gsel', v: 'topic', n: 'Input variable <b>topic</b>: the search query.' },
      { type: '.oe-gout', v: 'groundingOutput', n: 'Output variable <b>groundingOutput</b>.' },
      { click: '.oe-radd', n: '<b>Add Data Repository</b>.', after: 600 },
      { click: () => { const r = repoE(); return r && [...document.querySelectorAll('ui5-dialog[open] .oe-rcard')].find(c => c.textContent.includes(r.id)); }, n: 'The pipeline over the manual.', after: 300 },
      { click: 'ui5-dialog[open] .ok', after: 600 },
      { click: '.oe-save', n: '<b>Save</b>.', after: 700 },
      { type: 'ui5-dialog[open] ui5-input[name="name"]', v: 'rag_eval_orchestration', n: 'Name <b>rag_eval_orchestration</b>.' },
      { type: 'ui5-dialog[open] ui5-combobox[name="scenario"]', v: 'genai-evaluations', n: 'Scenario <b>genai-evaluations</b>.' },
      { click: 'ui5-dialog[open] .ok', n: 'Save.', after: 900 }],
    9: [...evStart,
      { click: '.ev-mode ui5-segmented-button-item[data-v="oc"]', n: 'Runs <b>Orchestration Configuration</b>.', after: 500 },
      { click: '.ev-ocs', n: '<b>Orchestration Configurations</b>.', after: 600 },
      { click: { text: 'rag_eval_orchestration', sel: 'ui5-dialog[open] tr[data-id]' }, n: '<b>rag_eval_orchestration</b>.', after: 300 },
      { click: 'ui5-dialog[open] .ok', after: 500 },
      ...evDs('testdata/emanual.csv', ''),
      ...evMets(['Pointwise RAG Groundedness', 'Pointwise RAG Context Relevance', 'Pointwise RAG Context Precision', 'Pointwise RAG Completeness'], 'The four RAG metrics:'),
      ...evFinish('{ "metric/reference": "data/answer" }')],
    10: evExec,
    11: [...evOut('Pointwise RAG Groundedness'), { at: { text: 'Pointwise RAG Context Relevance' }, n: 'Groundedness: does the answer stick to the retrieved text? Context Relevance and Precision: was the retrieval good? Completeness: did the answer use all it needed?' }],
    12: [...evClean, ...cfgClean] };

  /* ---------- prompt optimization (AI Launchpad) ---------- */
  const tabTo = k => ({ js: async () => { const tc = document.querySelector('.ml-tabs'); const t = tc && tc.querySelector(`ui5-tab[data-t="${k}"]`); if (t) tc.dispatchEvent(new CustomEvent('tab-select', { detail: { tab: t } })); await new Promise(r => setTimeout(r, 700)); } });
  const poJob = () => ((S.ai.op || {}).jobs || []).filter(x => x.kind === 'optimization' && x.cfg.tpl === 'facility-json-template').pop();
  const FJ = 'Read this facility service e-mail:\n{{?input}}\nReply only with JSON: "urgency" (high, medium or low), "sentiment" (positive, neutral or negative) and "categories" (true or false for each of the ten categories). Nothing else.';
  PR.SHOW['ai-core-genaihub-prompt-optimization'] = {
    intro: ['The optimizer calls the models through orchestration.', 'It writes its results through the default secret.', 'The dataset: e-mails with the expected JSON.', 'The prompt to improve.', '', 'From GPT-5.4 to Gemini 3.8 Flash.', '', 'The optimizer saved a new template.', ''],
    0: [...ws('aicore-conn', 'default'), ...orchCheck],
    1: [...osAdd('default', '', 'The optimizer writes its results through <b>default</b>.'), ...osShow('default')],
    2: [{ go: LPH('optimizations?tab=artifacts'), n: '<b>Optimizations</b>, tab <b>Artifacts</b>.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>. Registration Mode <b>Upload File</b>: the file goes into the bucket and is registered in one go.', after: 600 },
      { click: 'ui5-dialog[open] .a-scen', n: 'Select Scenario...', after: 400 },
      { click: { menu: 'genai-optimizations' }, n: '...<b>genai-optimizations</b>.', after: 400 },
      { type: 'ui5-dialog[open] .a-name', v: 'facility-train', n: 'Name <b>facility-train</b>.' },
      { type: 'ui5-dialog[open] .a-desc', v: 'Dataset for facility prompt optimization' },
      { pick: 'ui5-dialog[open] .a-os', v: 'default', n: 'Object store <b>default</b>...' },
      { type: 'ui5-dialog[open] .a-sub', v: 'datasets', n: '...sub-folder <b>datasets</b>.' },
      { js: async () => { const el = document.querySelector('ui5-dialog[open] .a-file'); const txt = window.PY_FILE && PY_FILE('facility-train.json'); if (!el || !txt) return; const f = new File([txt], 'facility-train.json', { type: 'application/json' }); el.value = f.name; el.dispatchEvent(new CustomEvent('change', { detail: { files: [f] } })); await new Promise(r => setTimeout(r, 600)); } },
      { at: 'ui5-dialog[open] .a-file', n: 'The file <b>facility-train.json</b>: 30 facility e-mails, each with the expected JSON answer (urgency, sentiment, categories).' },
      { click: { btn: 'Add', dlg: true }, n: 'Add.', after: 800 }],
    3: [{ go: LPH('prompts'), n: '<b>Prompt Management</b>.' },
      { click: { btn: 'Dismiss', dlg: true }, opt: true, n: 'A one-time <b>Information notice</b>. Dismiss it.', after: 500 },
      { click: '.pm-create', n: '<b>Create</b>.', after: 900 },
      { click: { btn: 'Create New', dlg: true }, opt: true, after: 600 },
      { type: '.pe-blk[data-i="0"] .pe-text', v: FJ, n: 'The e-mail comes in through <b>{{?input}}</b>, the field name in the dataset. The prompt asks for JSON only, so the metric can compare it.' },
      { click: '.pe-save', n: '<b>Save Template</b>.', after: 800 },
      { type: 'ui5-dialog[open] ui5-combobox[name="scenario"]', v: 'genai-optimizations', n: 'Scenario <b>genai-optimizations</b>...' },
      { type: 'ui5-dialog[open] ui5-combobox[name="name"]', v: 'facility-json-template', n: '...name <b>facility-json-template</b>...' },
      { type: 'ui5-dialog[open] ui5-combobox[name="version"]', v: '1.0.0', n: '...version <b>1.0.0</b>.' },
      { click: 'ui5-dialog[open] .ok', n: 'Save.', after: 900 }],
    4: [{ go: LPH('prompts'), n: 'Back in <b>Prompt Management</b>.' }, { click: { btn: 'Dismiss', dlg: true }, opt: true, after: 500 },
      { at: { text: 'facility-json-template', sel: '.pm-tab tbody tr' }, n: 'The template: scenario genai-optimizations, version 1.0.0, managed <b>imperative</b>.' }],
    5: [{ go: LPH('optimizations'), n: '<b>Optimizations</b>.' }, { click: { btn: 'Create' }, n: '<b>Create</b>.', after: 600 },
      { click: 'ui5-dialog[open] .op-tcard[data-k="optimization"]', n: 'Task type <b>Prompt Optimization</b>.', after: 800 },
      { click: '.op-tpl', n: '1. Select Test Input. <b>Baseline Prompt</b>.', after: 600 },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] tr[data-tid]')].find(r => { const n = r.querySelector('.pm-nm'); return n && n.textContent.trim() === 'facility-json-template'; }), n: '<b>facility-json-template</b> 1.0.0.', after: 500 },
      { click: '.op-origin', n: '<b>Origin Model</b>: the model the prompt was written for. It gives the baseline score.', after: 700 },
      { click: () => [...document.querySelectorAll('ui5-dialog[open] .mb-card')].find(c => c.textContent.includes('(gpt-5.4)')), n: '<b>GPT-5.4</b>.', after: 500 },
      { at: '.op-targets', n: '<b>Selected Models</b>: the models to adapt the prompt for.' },
      { js: async () => { const el = document.querySelector('.op-targets'); if (el) el.dispatchEvent(new CustomEvent('value-help-trigger')); await new Promise(r => setTimeout(r, 600)); } },
      ...pickModel('Gemini 3.8 Flash', '<b>Gemini 3.8 Flash</b>.'),
      { click: 'ui5-dialog[open] .ok', after: 500 },
      { click: '.op-ds', n: '<b>Select Dataset</b>.', after: 600 },
      { click: { text: 'facility-train', sel: 'ui5-dialog[open] tr[data-id]' }, n: '<b>facility-train</b>.', after: 500 },
      { type: '.op-file', v: 'facility-train.json', n: 'Dataset File <b>facility-train.json</b>.' },
      { click: { btn: 'Next' }, n: '<b>Next</b>: 2. Select Metric.', after: 700 },
      { click: { text: 'JSON_Match', sel: '.op-mcards.pick .op-mcard' }, n: '<b>JSON_Match</b>: a computed metric, does the JSON answer match the expected JSON?', after: 400 },
      { click: { btn: 'Next' }, n: '<b>Next</b>: 3. Additional Configurations.', after: 700 },
      { at: '.op-tom', n: 'The adapted template gets its own name, <b>facility-json-template-gemini-3_8-flash</b>, version 0.0.1. Few-shot prompting stays off.' },
      { click: { btn: 'Review' }, n: '<b>Review</b>.', after: 700 },
      { click: { btn: 'Create' }, n: '<b>Create</b>: the job starts at once.', after: 1000 }],
    6: [{ go: LPH('executions'), n: '<b>ML Operations › Executions</b>: the job runs with <b>genai-optimizations_autogenerated</b>.' },
      { until: () => { const j = poJob(); return !!j && /COMPLETED|DEAD|FAILED/.test(j.status); } },
      { go: LPH('configs') }, { go: LPH('executions') },
      { click: () => { const j = poJob(); return j && [...document.querySelectorAll('.ml-tab tbody tr')].find(r => r.textContent.includes(j.id)); }, n: '<b>Completed</b>. Open it.', after: 900 },
      tabTo('logs'), { at: '.ml-tabs', n: '<b>Logs</b>: model mapping, prompt upload, the metric scores and the completed message.' }],
    7: [{ go: LPH('prompts'), n: 'The optimizer saved the improved prompt as a template.' }, { click: { btn: 'Dismiss', dlg: true }, opt: true, after: 500 },
      { click: { text: 'facility-json-template-gemini-3_8-flash', sel: '.pm-tab tbody tr' }, n: 'Open <b>facility-json-template-gemini-3_8-flash</b> 0.0.1 and compare it with your own prompt.', after: 900 },
      { at: '.lp-head, h1', n: 'The adapted prompt: worded for Gemini 3.8 Flash, same variable <b>{{?input}}</b>.' }],
    8: [{ go: LPH('optimizations'), n: '<b>Optimizations</b>, tab <b>Runs</b>.' },
      { click: () => { const j = poJob(); const r = j && ((S.ai.op || {}).runs || []).find(x => x.jobId === j.id && !x.parent); return r && [...document.querySelectorAll('.op-rtab tbody tr')].find(t => t.textContent.includes(r.name)); }, n: 'The run of your job.', after: 900 },
      { at: { text: 'Baseline Scores' }, n: '<b>Baseline Scores</b>: your template with GPT-5.4. <b>Optimization Scores</b>: Gemini 3.8 Flash before and after, with a link to the adapted template.' }] };

  /* ---------- prompt optimization for tool calling (BFCL), API Client path ---------- */
  const F13 = '13_prompt_optimization_tools';
  const sendIn = (folder, req, n, n2, wait) => [
    { click: () => { const f = [...document.querySelectorAll('.ap-f')].find(x => x.textContent.includes(folder)); if (f && !document.querySelector(`.ap-r[data-req="${req}"]`)) f.click(); return document.querySelector(`.ap-r[data-req="${req}"]`) || f; }, n: `<b>${req}</b>.`, after: 400 },
    { click: () => [...document.querySelectorAll(`.ap-r[data-req="${req}"]`)].pop(), after: 300 },
    { click: '#apSend', n, after: wait || 1000 }, ...(n2 ? [{ at: '.ap-rb', n: n2 }] : [])];
  const orchUrl = () => { const a = S.ai || {}; const d = (a.deployments || []).find(x => x.rg === 'default' && x.status === 'RUNNING' && ((a.configs || []).find(c => c.id === x.config) || {}).scenario === 'orchestration'); return d ? '{{ai_api_url}}/v2/inference/deployments/' + d.id : ''; };
  const apicOrch = [...apicPrep.slice(0, 5),
    { click: { btn: 'Fill', dlg: true }, n: 'Fill: the URLs, client ID and secret come from the key.', after: 500 },
    { type: evVal('deployment_url'), v: orchUrl, n: '<b>deployment_url</b>: the URL of the orchestration deployment in <b>default</b>; the comparison at the end calls it.' },
    { click: '#apEnvUse', n: '<b>Save and Activate</b>.', after: 600 },
    { click: '#apSend', n: '<b>Send</b> get_token: the token goes into the environment for the other requests.', after: 900 }];
  const bfFiles = [{ at: '#apSend', n: 'SAP has Bruno users run the notebook up to "Local files written." to get four files: train and test goldens, the tool list and the base prompt. MyBTP has them ready, made from <b>BFCL_v3_parallel_multiple_10tools.json</b> the same way.' }];
  const upOne = (req, f) => [
    ...sendIn(F13, req, '', '', 1).slice(0, 2),
    { js: async () => { const inp = document.querySelector('#apBodyFile'); const txt = window.PY_FILE && PY_FILE(f); if (!inp || !txt) return; const dt = new DataTransfer(); dt.items.add(new File([txt], f, { type: 'application/json' })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 600)); } },
    { at: '.ap-file, #apBodyFileBtn', n: `Body <b>File / Binary</b>: <b>${f}</b>. The URL path default%2Fdatasets%2Fbfcl-optimizer%2F${f} has every / encoded.` },
    { click: '#apSend', n: 'Send.', after: 900 }];
  const bfUp = [...upOne('upload_train', 'bfcl_train.json'), ...upOne('upload_test', 'bfcl_test.json'), ...upOne('upload_tools', 'bfcl_tools.json'), ...upOne('upload_prompt_template', 'bfcl_prompt_template.json'),
    { at: '.ap-rb', n: 'All four files are in the object store of the secret <b>default</b>, under datasets/bfcl-optimizer.' }];
  const bfReg = [...sendIn(F13, 'register_artifact', 'Register the folder as dataset artifact <b>bfcl-optimizer-data</b> (scenario genai-optimizations). The script keeps its id in <b>bfcl_artifact_id</b>.'),
    ...sendIn(F13, 'create_prompt_template', 'The base prompt <b>bfcl-tool-base</b> 0.0.1: just "You are a helpful assistant." and {{?question}}.', 'Created in the prompt registry.')];
  const bfExec = cfgReq => [...sendIn(F13, cfgReq, 'The configuration: base prompt and model, the target model and the name of the optimized prompt, the metric, train and test files, and the input artifact.'),
    ...sendIn(F13, 'create_execution', 'Start the optimization as an execution; its id goes into <b>bfcl_execution_id</b>.')];
  const bfExecId = () => { const c = (S.apic && S.apic.cols || []).find(x => x.name === 'sap-ai-core-mybtp'); const e = c && (c.envs || c.environments || []).find(x => x.name === 'mybtp-practice'); const v = e && e.variables.find(x => x.name === 'bfcl_execution_id'); return v && v.value; };
  const bfWait = [...sendIn(F13, 'get_execution', 'Ask for the status: <b>PENDING</b> or <b>RUNNING</b> at first.'),
    { until: () => { const id = bfExecId(); const ex = id && ((S.ai.executions || []).find(x => x.id === id) || (window.ML && ML.jobsIn ? ML.jobsIn('*').find(x => x.id === id) : null)); return !ex || /COMPLETED|DEAD/.test(ex.status || ''); } },
    { click: '#apSend', n: 'About twenty seconds later, send again: <b>COMPLETED</b>.', after: 1000 }];
  const optName = custom => custom ? 'bfcl-tool-optimized-custom' : 'bfcl-tool-optimized-gemini38';
  const optTpl = custom => (S.ai.templates || []).filter(t => t.name === optName(custom)).pop();
  const bfRead = custom => [...sendIn(F13, 'list_prompt_templates', `List the templates of genai-optimizations: the optimizer added <b>${optName(custom)}</b>.`),
    ...sendIn(F13, 'get_prompt_template', '', '', 400).slice(0, 2),
    { type: '#apUrl', v: () => '{{ai_api_url}}/v2/lm/promptTemplates/' + ((optTpl(custom) || {}).id || ''), n: 'Paste its <b>id</b> into the URL.' },
    { click: '#apSend', n: 'Send.', after: 1000 },
    { at: '.ap-rb', n: 'spec.template: the new <b>system prompt</b> explains the JSON tool-call format, lists the ten tools and gives an example.' }];
  const pasteSys = (req, custom) => ({ js: async () => { const ta = document.querySelector('#apBodyJson'); const t = optTpl(custom); const sys = t && (t.messages || []).find(m => m.role === 'system'); if (!ta || !sys) return; ta.value = ta.value.replace('<paste optimized system prompt here>', JSON.stringify(sys.content).slice(1, -1)); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); } });
  const rbEnd = { js: async () => { const rb = document.querySelector('.ap-rb'); if (!rb) return; const t = rb.textContent; const i = t.indexOf('"choices"'); let el = rb; while (el && el.scrollHeight <= el.clientHeight + 4) el = el.parentElement; if (el && i > 0) el.scrollTop = el.scrollHeight * (i / t.length) - 40; await new Promise(r => setTimeout(r, 300)); } };
  const bfCmp = custom => [...sendIn(F13, 'completion_base', 'The base prompt with gemini-3.8-flash through your orchestration deployment...', '', 1500), rbEnd, { at: '.ap-rb', n: '...answers in prose: no JSON a program could call.' },
    ...sendIn(F13, 'completion_optimized', '', '', 400).slice(0, 2),
    pasteSys('completion_optimized', custom), { at: '#apBodyJson', n: 'MyBTP pasted the optimized system prompt into the body (templating_module_config).' },
    { click: '#apSend', n: 'Send.', after: 1500 }, rbEnd, { at: '.ap-rb', n: 'Now the answer is a JSON object keyed by tool name, for example <b>weather_forecast</b> with location, days and units.' }];
  const bfPre = [...viewKey]; // step 1
  const bfBase = custom => ({
    path: 'bruno', pre: PREP,
    0: bfPre, 1: [...ws(L.conn, 'default'), ...orchCheck], 2: [...osAdd('default', '', 'The dataset API writes into the object store of the secret named <b>default</b>.'), ...osShow('default')],
    3: apicOrch, 4: bfFiles, 5: bfUp, 6: bfReg });
  PR.SHOW['prompt-optimization-tool-calling'] = Object.assign(bfBase(false), {
    intro: ['The API calls need the key.', 'The comparison runs through orchestration.', 'The dataset API needs the default secret.', 'SAP uses Bruno; MyBTP has the same requests in its API Client.', '', '', '', 'Metric JSON_Match.', '', '', ''],
    7: bfExec('create_configuration'), 8: bfWait, 9: bfRead(false), 10: bfCmp(false) });
  PR.SHOW['prompt-optimization-tool-calling-response-formatting'] = Object.assign(bfBase(false), {
    intro: ['The API calls need the key.', 'The comparison runs through orchestration.', 'The dataset API needs the default secret.', 'SAP uses Bruno; MyBTP has the same requests in its API Client.', '', '', '', 'Metric JSON_Match.', '', '', '', 'A JSON schema forces the shape of the answer.'],
    7: bfExec('create_configuration'), 8: bfWait, 9: bfRead(false), 10: bfCmp(false),
    11: [...sendIn(F13, 'completion_response_format', '', '', 400).slice(0, 2), pasteSys('completion_response_format', false),
      { at: '#apBodyJson', n: 'The same optimized prompt, plus <b>response_format</b> of type json_schema in the templating module.' },
      { click: '#apSend', n: 'Send.', after: 1500 }, rbEnd, { at: '.ap-rb', n: 'The answer follows the schema exactly: <b>"location":"Tokyo","days":3</b>.' }] });
  PR.SHOW['prompt-optimization-custom-metric'] = Object.assign(bfBase(true), {
    intro: ['The API calls need the key.', 'The comparison runs through orchestration.', 'The dataset API needs the default secret.', 'SAP uses Bruno; MyBTP has the same requests in its API Client.', '', '', '', 'Your own LLM-as-a-judge metric.', '', '', '', ''],
    7: [...sendIn(F13, 'get_metrics', 'The metrics there are: system ones like JSON_Match.'),
      ...sendIn(F13, 'create_custom_metric', 'Your own metric <b>tool-call-accuracy</b>: gemini-3.8-flash judges each answer with a 5/3/1 rubric, evaluation steps and one example.', 'Created; its id goes into <b>custom_metric_id</b>.')],
    8: bfExec('create_configuration_custom'), 9: bfWait, 10: bfRead(true), 11: bfCmp(true) });

  /* ---------- inference observability and batch consumption: SAP's own collections in the API Client ---------- */
  // the request by name (or name prefix with a trailing *); folders are opened one per poll until it shows
  const selR = (req, n) => ({ click: () => { const m = req.endsWith('*') ? (r => r.dataset.req.startsWith(req.slice(0, -1))) : (r => r.dataset.req === req); const el = [...document.querySelectorAll('.ap-r')].filter(m).pop(); if (el) return el; const f = document.querySelector('.ap-f ui5-icon[name="slim-arrow-right"]'); if (f) f.closest('.ap-f').click(); return null; }, n: n || `<b>${req.replace(/\*$/, '')}</b>.`, after: 400 });
  const sendR = (req, n, n2, wait) => [selR(req), { click: '#apSend', n: n || 'Send.', after: wait || 1000 }, ...(n2 ? [{ at: '.ap-rb', n: n2 }] : [])];
  const body = (from, to) => ({ js: async () => { const ta = document.querySelector('#apBodyJson'); if (!ta) return; ta.value = ta.value.split(from).join(typeof to === 'function' ? to() : to); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); } });
  const sapCol = label => [{ go: '#/api-client', n: 'The <b>API Client</b> of MyBTP plays the role of Bruno.' },
    { click: '#apColMenu', n: 'Collections <b>⋯</b>.', after: 500 },
    { click: { menu: label }, n: `<b>${label}</b>: SAP's collection files from SAP's GitHub repository, with today's names for models that are retired.`, after: 900 }];
  const envFill = n => [{ click: '#apEnvCfg', n: 'Open the <b>environments</b>.', after: 600 },
    { click: '#apEnvKey', n: n || '<b>Fill from a service key</b> with aicore-practice-key: URLs, client ID and secret.', after: 600 },
    { click: { btn: 'Fill', dlg: true }, n: 'Fill.', after: 500 },
    { click: '#apEnvUse', n: '<b>Save and Activate</b>.', after: 600 }];
  const OBSC = 'FeedbackService Test';
  const obsCfgId = () => ((S.ai.configs || []).filter(c => c.name === 'orchestration-config').pop() || {}).id || '';
  const obsDep = () => (S.ai.deployments || []).filter(d => d.config === obsCfgId()).pop();
  const setHdr = (req, name, v) => ({ js: async () => { const c = (S.apic.cols || []).find(x => x.name === OBSC); const it = c && c.items.find(i => i.name === req); const h = it && it.request.headers.find(x => x.name === name); if (h) { h.value = v; save(); render(); } await new Promise(r => setTimeout(r, 500)); } });
  PR.SHOW['ai-core-genaihub-inference-observability'] = {
    path: 'bruno', pre: PREP,
    intro: ['The API calls need the key.', 'SAP\'s Bruno collection, opened in the API Client.', 'Inferences are stored in your own bucket.', 'Observability works through orchestration.', 'Three headers switch recording on.', '', 'Feedback is stored with the inference.', 'Labels group inferences.', 'Metadata mode keeps no prompts.', 'Delete by label.'],
    0: viewKey,
    1: [...sapCol("Open SAP's sample: Inference Observability"), selR('Get token', 'Request <b>Get token</b>.'),
      ...envFill('<b>Fill from a service key</b>: ai_api_url ends with <b>/v2</b>, resource_group default, and the names SAP\'s requests use (AI_API, resource-group).'),
      { click: '#apSend', n: 'Send <b>Get token</b>: its script stores the token.', after: 1000 }],
    2: [selR('Create object store secret', '<b>Create object store secret</b>: name <b>inference-observability</b>, path prefix testing.'),
      body('<S3_BUCKET_NAME>', 'genai-practice-bucket'), { at: '#apBodyJson', n: 'MyBTP replaced the placeholder with the bucket <b>genai-practice-bucket</b>.' },
      { click: '#apSend', n: 'Send.', after: 1000 }, { at: '.ap-rb', n: '"secret has been created". A second send would answer 409.' }],
    3: [...sendR('Create orchestration service configuration', 'A configuration <b>orchestration-config</b> for scenario and executable orchestration.'),
      selR('Deploy orchestration service'), body('<CONFIGURATION_ID>', obsCfgId), { at: '#apBodyJson', n: 'Its <b>id</b> goes into the body in place of &lt;CONFIGURATION_ID&gt;.' },
      { click: '#apSend', n: 'Deploy.', after: 1000 },
      { until: () => { const d = obsDep(); return !!d && d.status === 'RUNNING'; } },
      ...sendR('Check deployment status', 'A few seconds later: <b>Check deployment status</b>.', '<b>RUNNING</b>; the script stores <b>deploymentUrl</b>.')],
    4: [selR('Call orchestration service'),
      { at: '.ap-urlbar', n: 'Three headers switch observability on: <b>ai-inference-observability-persistence-mode: full</b>, a label <b>ext.ai.sap.com/test=true</b>, and <b>ai-object-store-secret-name: inference-observability</b>.' },
      { click: '#apSend', n: 'Send.', after: 1500 }, { at: '.ap-rb', n: 'The answer; the response header <b>ai-inference-id</b> goes into <b>inferenceId</b>.' }],
    5: [...sendR('Retrieve one inference', '<b>Retrieve one inference</b>.', 'Model, input and output tokens, latency and, in full mode, the request and response.'),
      ...sendR('Retrieve all inferences', '<b>Retrieve all inferences</b> of the resource group.')],
    6: [...sendR('Post feedback to an inference', 'Feedback <b>{"stars": 5}</b>.', '202 "feedback stored."'),
      ...sendR('Get inference feedback', 'Read it back.', 'An inference keeps every feedback entry.')],
    7: [...sendR('Post labels to an inference', 'Label <b>ext.ai.sap.com/medium = Mobile</b>.'),
      ...sendR('Retrieve all inferences with label', 'Filter with <b>labelSelector</b>.', 'Only the labelled inference comes back.')],
    8: [setHdr('Call orchestration service', 'ai-inference-observability-persistence-mode', 'metadata'), selR('Call orchestration service'),
      { at: '.ap-urlbar', n: 'MyBTP changed the header to <b>metadata</b>.' }, { click: '#apSend', n: 'Send again.', after: 1500 },
      ...sendR('Retrieve one inference', 'Retrieve it.', 'No request and no response this time: only the numbers.')],
    9: [...sendR('Post a delete request', 'Delete everything labelled <b>medium = Mobile</b>: 202 with an id.'),
      { pause: 4500 }, ...sendR('Get a single delete Request', 'A moment later the delete request is...', '...<b>COMPLETED</b>.'),
      ...sendR('Retrieve all inferences', 'All inferences again.', 'The labelled one is gone; the metadata one stays.')] };

  const lastBatch = () => (S.ai.batches || [])[(S.ai.batches || []).length - 1];
  const batchDone = () => { const b = lastBatch(); return !!b && /COMPLETED|FAILED|CANCELLED/.test(b.status); };
  const setVar = (col, name, v) => ({ js: async () => { const cs = S.apic.cols || []; const c = col ? cs.find(x => x.name === col) : cs[cs.length - 1]; const e = c && ((c.envs || []).find(x => x.uid === c.env) || (c.envs || [])[0]); if (!e) return; let x = e.variables.find(y => y.name === name); if (!x) e.variables.push(x = { name, value: '', enabled: true }); x.value = typeof v === 'function' ? v() : v; save(); render(); await new Promise(r => setTimeout(r, 400)); } });
  const upB = (req, f) => [selR(req),
    { js: async () => { const inp = document.querySelector('#apBodyFile'); const txt = window.PY_FILE && PY_FILE(f); if (!inp || !txt) return; const dt = new DataTransfer(); dt.items.add(new File([txt], f, { type: 'application/jsonl' })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 600)); } },
    { at: '.ap-file, #apBodyFileBtn', n: `Body <b>File / Binary</b>: <b>${f}</b>.` }, { click: '#apSend', n: 'Send.', after: 900 }];
  const IN = 'ai://<object-store-secret-name>/<input-file-path>/<file-name>.jsonl', OUT = 'ai://<object-store-secret-name>/<output-folder-path>/';
  PR.SHOW['ai-core-genaihub-batch-consumption'] = {
    path: 'bruno', pre: PREP,
    intro: ['The API calls need the key.', 'SAP\'s Bruno collection, opened in the API Client.', 'The batch service reads and writes through this secret.', 'One request per line.', 'SAP leaves the upload to any S3 tool; MyBTP uses AI Core\'s dataset API.', '', 'Batch jobs take minutes to hours in SAP AI Core; seconds here.', '', 'Text, images and structured output in one file.', ''],
    0: viewKey,
    1: [...sapCol("Open SAP's sample: Batch Consumption"),
      { js: async () => { for (let i = 0; i < 8; i++) { const f = [...document.querySelectorAll('.ap-f')].find(x => /^\s*0\d - /.test(x.textContent) && x.querySelector('ui5-icon[name="slim-arrow-right"]')); if (!f) break; f.click(); await new Promise(r => setTimeout(r, 250)); } } },
      { at: '.ap-side', n: 'Folders 01 to 04: token, secret, batch job, job management.' },
      selR('Get Token', 'Request <b>Get Token</b>.'), ...envFill('<b>Fill from a service key</b>: also adds <b>AI_AUTH_URL</b>, the name SAP\'s Get Token uses.'),
      { click: '#apSend', n: 'Send <b>Get Token</b>.', after: 1000 }],
    2: [selR('Create Object Store Secret'), body('"default"', '"batch-consumption"'), body('<bucket-name>', 'genai-practice-bucket'), body('<s3-endpoint-url>', 's3.eu-central-1.amazonaws.com'), body('<region>', 'eu-central-1'),
      { at: '#apBodyJson', n: 'MyBTP filled the placeholders: name <b>batch-consumption</b>, bucket <b>genai-practice-bucket</b>, endpoint and region.' },
      { click: '#apSend', n: 'Send.', after: 1000 }, { at: '.ap-rb', n: '"secret has been created".' }],
    3: [{ at: '.ap-side', n: 'SAP\'s two example files: <b>input-batch-text.jsonl</b> (three text requests) and <b>input-batch-mixed.jsonl</b> (text, images, structured output). Each line: custom_id, method, url /v1/chat/completions and a body for gpt-5.' }],
    4: [...onlyIf(() => !(S.apic && S.apic.cols || []).some(c => c.name === 'sap-ai-core-mybtp'), [{ click: '#apColMenu', n: 'For the upload MyBTP uses its own sample collection: Collections <b>⋯</b>...', after: 500 }, { click: { menu: 'Add the MyBTP sample: SAP AI Core' }, n: '...<b>Add the MyBTP sample: SAP AI Core</b>.', after: 900 }]),
      selR('get_token'), ...envFill(), { click: '#apSend', n: 'Send <b>get_token</b>.', after: 900 },
      { click: () => { const f = [...document.querySelectorAll('.ap-f')].find(x => x.textContent.includes('14_batch_consumption')); return document.querySelector('.ap-r[data-req="upload_input_text"]') ? document.querySelector('.ap-side') : f; }, n: 'Folder <b>14_batch_consumption</b>.', after: 400 },
      ...upB('upload_input_text', 'input-batch-text.jsonl'), ...upB('upload_input_mixed', 'input-batch-mixed.jsonl'),
      { at: '.ap-rb', n: 'Both files are in the bucket under <b>batch_input/</b> of the secret batch-consumption.' }],
    5: [selR('Create Batch Job', '<b>Create Batch Job</b>.'), body(IN, 'ai://batch-consumption/batch_input/input-batch-text.jsonl'), body(OUT, 'ai://batch-consumption/batch_output/'),
      { at: '#apBodyJson', n: 'input.uri <b>ai://batch-consumption/batch_input/input-batch-text.jsonl</b>, output.uri <b>ai://batch-consumption/batch_output/</b>; type llm-native, azure-openai gpt-5.' },
      { click: '#apSend', n: 'Send.', after: 1000 }, { at: '.ap-rb', n: '201, status <b>PENDING</b>; the script stores BATCH_ID.' }],
    6: [...sendR('Check Batch Status', '<b>Check Batch Status</b>.', 'PENDING, PREPARING_INPUT, INPUT_PREPARED, IN_PROGRESS, PREPARING_OUTPUT...'),
      { until: batchDone }, { click: '#apSend', n: 'Send again.', after: 1000 }, { at: '.ap-rb', n: '<b>COMPLETED</b>.' }],
    7: [setVar('sap-ai-core-mybtp', 'batch_id', () => (lastBatch() || {}).id), ...sendR('get_output', 'MyBTP put the job id into <b>batch_id</b>. <b>get_output</b> reads output.jsonl.', 'One line per request: custom_id, the answer and its status code. Match by custom_id; the order is not guaranteed.')],
    8: [selR('Create Batch Job'), body('input-batch-text', 'input-batch-mixed'), { at: '#apBodyJson', n: 'Now the mixed file.' },
      { click: '#apSend', n: 'Send.', after: 1000 }, { until: batchDone }, ...sendR('Check Batch Status', 'Wait for it...', 'COMPLETED.'),
      setVar('sap-ai-core-mybtp', 'batch_id', () => (lastBatch() || {}).id), ...sendR('get_output', 'Its output.', 'request-4 answers JSON that follows its response_format schema.'),
      ...sendR('get_errors', 'And <b>get_errors</b>.', 'error.jsonl lists the lines that failed.')],
    9: [...sendR('Create Batch Job', 'One more job...'), ...sendR('Cancel Batch Job', '...and <b>Cancel</b> it while it runs.'), { pause: 3000 },
      ...sendR('Check Batch Status', 'Its status...', '...<b>CANCELLED</b>.'),
      ...sendR('Get Batch Details', '<b>Get Batch Details</b>.'), ...sendR('List Batch Jobs', '<b>List Batch Jobs</b>: all your jobs.'),
      ...sendR('Delete Batch Job', '<b>Delete Batch Job</b>.', 'Deleted.')] };

  /* ---------- SAP-RPT-1.6 (SAP's collection with a parquet file) ---------- */
  const rptCfg = () => ((S.ai.configs || []).filter(c => (c.params || {}).modelName === 'sap-rpt-1.6').pop() || {}).id;
  const rptDep = () => (S.ai.deployments || []).filter(d => d.config === rptCfg()).pop();
  PR.SHOW['ai-core-genaihub-sap-rpt-model-usage'] = {
    path: 'bruno', pre: PREP,
    intro: ['The API calls need the key.', 'SAP\'s Bruno collection, with its data folder.', 'SAP-RPT-1.6 runs as your own deployment of a foundation model.', 'One table in, predictions out: no training.'],
    0: viewKey,
    1: [...sapCol("Open SAP's sample: SAP RPT-1"), selR('get_token', 'Request <b>get_token</b>.'),
      ...envFill('<b>Fill from a service key</b> into environment sap-rpt-1-payment-transactions: baseUrl (without /v2), authUrl, clientId, clientSecret, resourceGroup default.'),
      { click: '#apSend', n: 'Send: the script stores <b>bearerToken</b>.', after: 1000 }],
    2: [...sendR('create_configuration', '<b>create_configuration</b>: model <b>sap-rpt-1.6</b> (SAP\'s own file still names sap-rpt-1-small), executable aicore-sap, scenario foundation-models.'),
      setVar(null, 'configurationId', rptCfg), selR('create_deployment', 'MyBTP put its id into <b>configurationId</b>. Now <b>create_deployment</b>.'),
      { click: '#apSend', n: 'Send.', after: 1000 }, setVar(null, 'deploymentId', () => (rptDep() || {}).id),
      { until: () => { const d = rptDep(); return !!d && d.status === 'RUNNING'; } },
      { go: LPH('deployments') }, { at: { text: 'RUNNING', sel: '.ml-tab tbody tr' }, opt: true, n: 'The id went into <b>deploymentId</b>; in AI Launchpad the deployment is now <b>Running</b>.' },
      { go: '#/api-client' }],
    3: [selR('predict_parquet', '<b>predict_parquet</b>.'),
      { at: '.ap-urlbar', n: 'Body <b>Multipart Form</b>: prediction_config (Days Late as regression, Risk Score as classification), index_column <b>Transaction ID</b>, and the file <b>payment_transactions.parquet</b>.' },
      { click: '#apSend', n: 'Send.', after: 1800 },
      { at: '.ap-rb', n: 'metadata: 22 columns, 31 rows to predict, 62 predictions; then per Transaction ID the predicted Days Late and Risk Score with confidence.' }] };

  /* ---------- tabular AI orchestration (SAP's TabularAI collection, data lake, Context Registry) ---------- */
  const bodyRe = (re, to) => ({ js: async () => { const ta = document.querySelector('#apBodyJson'); if (!ta) return; ta.value = ta.value.replace(re, typeof to === 'function' ? to() : to); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); } });
  const tabCfg = () => ((S.ai.configs || []).filter(c => c.scenario === 'tabular-orchestration' || /tabular/.test(c.scenarioId || '')).pop() || (S.ai.configs || []).slice(-1)[0] || {}).id;
  const LAKE = () => HDL.inst(L.hdl) || {}; const last = sel => () => [...document.querySelectorAll(sel)].pop();
  const hdlRow = n => ({ click: () => [...document.querySelectorAll('#hcTbl tr')].find(r => r.textContent.includes(L.hdl)), n, after: 900 });
  const TAB3 = () => [...document.querySelectorAll('.ap-f')].filter(x => x.textContent.includes('3. Tabular Orchestration')).pop();
  // one authorization: role user and one of the two subject patterns of the data destination
  const pickUser = { js: async () => { const el = last('.hdl-mcb[data-l="auths"][data-k="roles"]')(); if (!el) return; [...el.querySelectorAll('ui5-mcb-item')].forEach(x => { x.selected = x.text === 'user'; }); el.dispatchEvent(new CustomEvent('selection-change', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); } };
  const authorize = (who, n1, n2) => [{ click: '#hdlAddAuth', n: n1, after: 500 }, pickUser, { type: last('.hdl-pat'), v: () => HDL.subjects(L.rg)[who], n: n2 }];
  const STRAT = [['2. Get predictions - numRows*', '<b>numRows</b> 100: only 100 context rows.'], ['3. Get predictions - numRows (above*', '<b>numRows</b> 100,000: more than the model takes. The service cuts it, num_rows is 8195 again.'], ['4. Get predictions - topK', '<b>topK</b>: three candidates per cell.'],
    ['6. Get predictions - heuristic', '<b>heuristic</b>: rows that resemble your cars. The confidence is much higher.'], ['7. Get predictions - auto', '<b>auto</b>: the service chooses the way.'], ['8. Get predictions - none (with context)', '<b>none</b>: no rows from the data lake, only those in the request.'], ['9. Get predictions - none (with no context)', '<b>none</b> and no rows in the request: an error, the model needs at least 2.']];
  PR.SHOW['ai-core-tabular-ai-orchestration'] = {
    path: 'bruno', pre: PREP,
    intro: ['The API calls need the key.', 'SAP\'s TabularAI collection.', 'A virtual deployment points to the tabular orchestration.', 'The Context Registry reads tables from your data lake.', 'The data lake and its file of one million used cars.', '', 'The data lake must know who reads its files.', 'SAP\'s sample path is wrong for this lake.', '', 'Predict a missing column from known rows.', 'How the context rows are chosen changes the answer.'],
    0: viewKey,
    1: [...sapCol("Open SAP's sample: Tabular AI"), selR('GET Bearer Token', 'Request <b>GET Bearer Token</b>.'),
      ...envFill('<b>Fill from a service key</b> into environment test-env1: clientid, clientsecret, auth_url, ai_api_url.'),
      setVar(null, 'test_prefix', L.tabPrefix), { at: '#apEnvCfg', n: 'MyBTP also set <b>test_prefix</b> = genai-practice: your objects start with this name.' },
      { click: () => { const f = TAB3(); return f && f.querySelector('.ap-more'); }, n: 'The folder <b>3. Tabular Orchestration</b> has a variable of its own: ⋯ › Settings.' }, { click: { menu: 'Settings' }, after: 500 },
      { at: '.fv-v', n: '<b>modelName</b> = sap-rpt-1.6-large (SAP\'s own file says 1.5-large). All prediction requests of this folder use it.' }, { click: '#apFolderNo' },
      selR('GET Bearer Token'), { click: '#apSend', n: 'Send: the script stores <b>bearer_token</b>.', after: 1000 }],
    2: [...sendR('1. GET Scenario - tabular-orchestration', 'The scenario <b>tabular-orchestration</b>.'), ...sendR('2. GET Executables*', 'Its executables.'),
      ...sendR('3. POST Create Configuration', '<b>Create Configuration</b>.'),
      selR('4. POST Create Virtual Deployment'), bodyRe(/"configurationId": "[^"]*"/, () => `"configurationId": "${tabCfg()}"`),
      { at: '#apBodyJson', n: 'SAP\'s body holds a fixed id: MyBTP put your configuration id in.' }, { click: '#apSend', n: 'Create the <b>virtual deployment</b>.', after: 1000 },
      { pause: 9000 }, ...sendR('5. GET Virtual Deployment status', 'Its status...', '...<b>RUNNING</b>.')],
    3: [selR('1. Register Data Destination', '<b>Register Data Destination</b>.'), bodyRe(/"host": "28de[^"]*"/, () => `"host": "${HDL.host(LAKE())}"`),
      { at: '#apBodyJson', n: 'The active <b>host</b> becomes the Files REST API Endpoint of your data lake (the commented hosts are SAP\'s).' },
      { click: '#apSend', n: 'Send: 202.', after: 1000 }, { pause: 2000 }, ...sendR('1b. Get Data Destination status', 'Status...', '...<b>ACTIVE</b>. The answer also lists two <b>subjectPatterns</b>: the certificates that will read your files.')],
    4: [{ go: '#/hana-cloud/instances', n: '<b>SAP HANA Cloud Central</b>.' }, hdlRow('The instance <b>genai-practice-hdl</b>, type Data Lake.'),
      { at: '#hdlHost', n: 'The <b>Files REST API Endpoint</b>: the host used above.' }, { click: '#hdlOpen', n: '<b>Open Data Lake Files</b>.', after: 900 },
      { click: { btn: 'Connect', dlg: 1 }, n: 'Sign in with <b>Single Sign-On</b>.', after: 900 }, { click: '#hdlFiles tr[data-dir]', n: 'The folder <b>github-pipeline</b>.', after: 700 },
      { click: '#hdlFiles tr[data-file]', n: '<b>used-cars-1m.csv</b>.', after: 700 }, { click: '#hdlMetaTabs a:nth-child(2)', n: '<b>File Content</b>.', after: 800 },
      { at: '#hdlMetaTabs', n: 'A million used cars with 11 columns. <b>Location</b> is the column to predict later.' }],
    5: [{ go: '#/api-client' }, ...sendR('2. Register Tabular Artifact', '<b>Register Tabular Artifact</b>: the file, its columns and their types. 202: the registry checks it now.'), { pause: 3000 },
      ...sendR('2b. Get Tabular Artifact status', 'Its status...', '...<b>ERROR</b>. <b>errorMessage</b>: access denied, no authorization of the data lake fits this subject.')],
    6: [{ go: '#/hana-cloud/instances' }, hdlRow('Back to the data lake.'), { click: '#hcManage', n: '<b>Manage Configuration</b>.', after: 700 }, { click: '#hdlTabs a[data-k="files"]', n: 'Tab <b>Data Lake Files</b>.', after: 700 },
      ...authorize('hana', '<b>Authorizations › Add</b>.', 'Role <b>user</b>, and the first pattern of the data destination: SAP HANA Cloud, which reads the file as a virtual table.'),
      ...authorize('aicore', '<b>Add</b> once more.', 'Role <b>user</b> again, and the second pattern: SAP AI Core for the resource group default.'),
      { click: '#hdlReview', n: '<b>Review and Save</b>.', after: 600 }, { at: '#hdlDiff', n: 'What changes: two new authorizations.' }, { click: '#hdlSave', n: '<b>Save Changes</b>. The instance updates.', after: 3500 }],
    7: [{ go: '#/api-client' }, ...sendR('2. Register Tabular Artifact', 'The same request again: a failed artifact is checked once more.'), { pause: 3000 },
      ...sendR('2b. Get Tabular Artifact status', 'Its status...', '...the access works, but <b>/used-cars/used-cars-1m.csv</b> does not exist here.'),
      selR('2. Register Tabular Artifact'), bodyRe('/used-cars/used-cars-1m.csv', L.hdlPath),
      { at: '#apBodyJson', n: '"path" is now <b>/github-pipeline/used-cars-1m.csv</b>.' }, { click: '#apSend', n: 'Register again.', after: 1000 }, { pause: 3000 },
      ...sendR('2b. Get Tabular Artifact status', 'Status...', '...<b>ACTIVE</b>.')],
    8: [...sendR('3. Register Scenario Configurations', '<b>Register Scenario Configurations</b> with your artifact.'), { pause: 2000 },
      ...sendR('3b. Get Scenario Configuration status', 'Status...', '...<b>ACTIVE</b>.')],
    9: [...sendR('1. Get predictions', '<b>Get predictions</b>: three cars with "Location": "[PREDICT]", strategy random.', 'Per car: the predicted Location with its confidence. metadata: <b>num_rows</b> 8195 = 8,192 rows from the data lake + your 3 cars.', 2000)],
    10: STRAT.flatMap(([r, n]) => sendR(r, n, '', 2000)).concat([{ at: '.ap-rb', n: 'Random rows mostly give the most common city with a low confidence. Similar rows give a clear answer.' }]) };

  /* ---------- Prior Labs TabPFN with a LangChain agent (BAS terminal) ---------- */
  const PLD = '/home/user/projects/prior-labs-agent'; let AGENT = '';
  const plEnv = () => { const k = KEY(); return `AICORE_AUTH_URL=${String(k.url).replace(/\/oauth\/token$/, '')}/oauth/token\nAICORE_CLIENT_ID=${k.clientid}\nAICORE_CLIENT_SECRET=${k.clientsecret}\nAICORE_BASE_URL=${k.serviceurls.AI_API_URL}\nAICORE_RESOURCE_GROUP=default\nTABPFN_DEPLOYMENT_ID=${(depOf('tabpfn-3.5-plus') || {}).id || ''}\nLLM_MODEL=sap/amazon--nova-lite\n`; };
  PR.SHOW['ai-core-prior-labs-langgraph'] = {
    pre: PREP,
    intro: ['The code needs the key.', 'TabPFN predicts table columns from a few examples, without training.', 'The agent\'s own LLM runs through orchestration.', '', 'A folder and the settings.', 'A virtual environment with LangChain and LiteLLM.', 'SAP\'s 50 training and 10 test rows.', 'A tool that calls TabPFN, and an agent that uses it.', ''],
    0: viewKey,
    1: [...deploy('tabpfn-3.5-plus', 'TabPFN-3.5 Plus'), { go: LPH('deployments') }, { at: { text: 'tabpfn', sel: '.ml-tab tbody tr' }, opt: true, n: 'Running. Its <b>deployment id</b> goes into .env below.' }],
    2: orchCheck,
    3: space(),
    4: [{ term: `mkdir -p ${PLD}`, cwd: '/home/user/projects' }, { term: `cd ${PLD}`, n: 'The project folder <b>prior-labs-agent</b>.' },
      { file: PLD + '/.env', v: plEnv, n: 'The key values, the TabPFN deployment id and the LLM <b>sap/amazon--nova-lite</b> (LiteLLM\'s SAP provider name).' }],
    5: [{ term: 'python3 -m venv .venv && source .venv/bin/activate', cwd: PLD, n: 'A virtual environment, activated.' },
      { term: 'pip install --isolated langchain langchain-litellm requests pandas python-dotenv mcp', cwd: PLD, n: 'The packages: LangChain, its LiteLLM bridge, requests, pandas, dotenv.', n2: 'Installed.' }],
    6: [{ js: async () => { const sp = sp0(); const r = await fetch('practice/prior-labs/payload_data.py'); if (sp && r.ok) { BAS.fs.write(sp, PLD + '/payload_data.py', await r.text()); save(); render(); } const a = await fetch('practice/prior-labs/agent-prior-labs.py'); if (a.ok) AGENT = await a.text(); await new Promise(x => setTimeout(x, 500)); } },
      { file: PLD + '/payload_data.py', replace: /^$/, v: '', n: '<b>payload_data.py</b> (uploaded with right-click › Upload...): the shipping rows as Python lists.' }],
    7: [{ file: PLD + '/agent-prior-labs.py', v: () => AGENT, n: '<b>agent-prior-labs.py</b>: the LLM through ChatLiteLLM, a token function, <b>call_tabpfn</b> (one /predict per target with x_train, y_train, x_test), the tool <b>run_tabpfn_predictions</b>, the system prompt, the agent and the evaluation.' }],
    8: [{ term: 'python agent-prior-labs.py', cwd: PLD, n: 'Run the agent.', n2: 'Each TabPFN call (HTTP 200 for DELAY_DAYS and LATE), the agent\'s logistics report, then <b>MAE</b> and <b>Accuracy</b> against the true values.' }] };

  // shared with the scripts of the other paths (pr-show-ml.js ...)
  PR.SH = { LPH, ws, space, viewKey, KEY, CFG, PREP, cfgWiz, depWiz, onlyIf, tabTo, osAdd, osShow, appSynced, sp0, termText, PRJ, GH, DIR, orchCheck, sapCol, envFill, selR, sendR, body, bodyRe, setVar, putFile, nbStart, pip, depOf, deploy, upload };
})();
