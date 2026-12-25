/* MyBTP: the practice model writes programs that call a language model through SAP AI Core: "How do I call Claude in Python?",
   "Show me tool calling in JavaScript", "Write a CAP action that summarizes a ticket with GPT", "Call the orchestration with curl",
   and changes them in the chat ("And in JavaScript?", "with streaming", "now with Claude", "without the filter").
   Own samples, built from the class names of the SAP Cloud SDK for AI (https://sap.github.io/ai-sdk). They run in MyBTP's own notebook,
   terminal and CAP, tests/flows.js checks that.
   F.sdk.wish(prompt) reads a wish { lang, model, parts, task, func, direct, topic }, F.sdk.write(wish) gives the answer as text.
   The programs themselves: fakellm-sdk-py.js (Python, LangChain), fakellm-sdk-js.js (JavaScript, TypeScript, CAP), fakellm-sdk-rest.js (curl, Java) */
(function () {
  const F = FakeLLM; const K = F.sdk = { lang: {} };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1); const and = (l, w = 'and') => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${w} ${l[l.length - 1]}` : l[0] || '');

  /* ---------- the words of a wish ---------- */
  const LANGS = [
    ['lc', /\blang ?(?:chain|graph)\b|\blcel\b/i], ['abap', /\babap\b/i], ['cap', /\bCAP\b|\bcap (?:app|application|service|project|handler|action|node|backend|model)\b|\bcds\b|\bcapire\b/], ['ts', /\btype ?script\b|\bts\b/i],
    ['js', /\bjava ?script\b|\bjs\b|\bnode(?:\.?js)?\b|\bnpm\b/i], ['java', /\bjava\b|\bspring(?: boot| ai)\b/i], ['other', /\bc#|\bc sharp\b|\.net\b|\bgolang\b|\bin go\b|\bphp\b|\bruby\b|\brust\b|\bkotlin\b|\bswift\b|\bpowershell\b/i],
    ['py', /\bpython\d?\b|\bpy\b|\bjupyter\b|\bnotebook\b|\bgen_ai_hub\b|\bsap-ai-sdk-gen\b|\bstreamlit\b/i],
    ['curl', /\bcurl\b|\brest(?:ful)?(?: api| call| request)\b|\b(?:with|via|over|in|using) rest\b|\bhttp (?:request|call)s?\b|\bpostman\b|\bbruno\b|\b(?:with|through|via|over|using|by|from) (?:the |an? )?(?:rest |orchestration |ai core |sap ai core |inference )?api\b|\bapi (?:call|request)s?\b|\brequest body\b|\bbody of (?:the|a) request\b|\bpayload\b/i],
  ];
  const NAMES = { py: 'Python', lc: 'LangChain', js: 'JavaScript', ts: 'TypeScript', cap: 'CAP', curl: 'curl', java: 'Java', other: 'REST' }; K.names = NAMES;
  // words that stand for a language model or for the service in front of it
  const MODEL = /\bllms?\b|\b(?:language|chat|ai|foundation|reasoning|embedding) models?\b|\bmodels?\b|\bgpt\b|\bgpt-?\d|\bclaude\b|\bgemini\b|\bmistral\b|\b(?:amazon )?nova\b|\bsonnet\b|\bhaiku\b|\bopus\b|\bopenai\b|\banthropic\b|\bgen(?:erative)? ?ai(?: hub)?\b|\bai core\b|\borchestration\b|\bchat completions?\b|\bcompletions? (?:api|call|endpoint)\b|\bai sdk\b|\bsap (?:cloud )?(?:ai )?sdk\b|\bcloud sdk for ai\b|\bai\b/i;
  // what the program can do besides asking a question. The first pattern is enough alone, the second one only next to a model or a language
  const PARTS = [
    ['embed', /\bembed(?:ding)?s?\b|\bvectori[sz]e\b|\bvectors? (?:for|of|from) (?:an? |the |my |your |some )?(?:text|sentence|document|word)s?\b/i],
    ['tools', /\b(?:tool|function)[- ]?(?:call(?:ing|s)?|use)\b|\b(?:call|use|using|add|give|define|register|with|own)\b[^.?!]{0,24}\btools?\b/i],
    ['agent', null, /\bagents?\b|\bagentic\b|\bcreate_agent\b|\breact loop\b/i],
    ['stream', /\bstream(?:ing|s|ed)?\b[^.?!]{0,40}\b(?:answers?|responses?|outputs?|tokens?|completions?|words?|text|chat|models?|llm|gpt|claude|gemini)\b|\b(?:answers?|responses?|outputs?|tokens?)\b[^.?!]{0,30}\bstream(?:ing|ed)?\b|\bword by word\b|\btoken by token\b/i, /\bstream(?:ing|s|ed)?\b/i],
    ['json', /\bstructured (?:output|answer|response)s?\b|\bresponse[_ ]format\b|\bjson[_ ]schema\b[^.?!]{0,40}\b(?:models?|llm|gpt|claude|answers?|output)\b/i, /\bjson\b|\bstructured (?:data|output)\b|\bpydantic\b/i],
    ['rag', /\brag\b|\bretrieval[- ]augmented\b/i, /\bvector (?:store|database|db)\b|\bretriev(?:al|er)\b/i],
    ['ground', /\b(?:document )?grounding\b/i, /\bgrounded\b|\bmy (?:own )?documents\b|\bdocument repositor\w+/i],
    ['mask', /\bdata masking\b|\bmasking module\b|\bmask\w*\b[^.?!]{0,30}\b(?:personal|names?|pii|data|e-?mails?|orchestration)\b|\b(?:anonymi[sz]|pseudonymi[sz])\w*/i, /\bmask(?:ing|ed|s)?\b|\bpersonal data\b|\bpii\b/i],
    ['filter', /\bcontent[- ]?(?:filter|safety|moderation)\w*|\bprompt shield\b|\bfilter(?:ing|s)?\b[^.?!]{0,30}\b(?:harmful|hate|violen\w+|toxic|offensive)\b|\b(?:harmful|hate|violen\w+)\b[^.?!]{0,20}\bfilter/i, /\b(?:input|output) filter\w*|\bfilter(?:ing|s)?\b[^.?!]{0,20}\b(?:content|input|output|answers?|prompts?)\b|\bfiltering module\b/i],
    ['translate', /\btranslation (?:module|config\w*)\b|\b(?:input|output) translation\b/i, /\btranslation\b/i],
    ['fallback', /\bfall ?back (?:models?|config\w*)\b|\bmodel fall ?backs?\b/i, /\bfall ?backs?\b|\b(?:second|other|another|backup|spare) model\b[^.?!]{0,40}\b(?:fail|down|busy|available|error|work)\w*|\bif (?:the|a|one|my) (?:first )?model\b[^.?!]{0,30}\b(?:fail|down|busy|not available|not work)\w*/i],
    ['history', /\bchat ?bots?\b|\b(?:chat|conversation|messages?)[- ]?history\b|\bmulti[- ]?turn\b/i, /\bremember\w*\b|\bconversation(?:al)?\b|\bmemory\b|\bfollow[- ]up questions?\b|\bchat (?:loop|program|app|function)\b/i],
    ['image', null, /\b(?:images?|pictures?|photos?|screenshots?|vision|multimodal)\b/i],
    ['file', null, /\bpdfs?\b|\b(?:send|attach|upload|pass|read|give|with|summari[sz]e)\b[^.?!]{0,24}\b(?:a |the |my )?(?:documents?|files?)\b/i],
    ['effort', /\breasoning[_ ]effort\b/i, /\breasoning\b|\bthink(?:ing)?\b[^.?!]{0,20}\b(?:harder|longer|budget|effort|more|mode|level)\b/i],
    ['params', null, /\btemperature\b|\bmax[_ ](?:completion[_ ]|output[_ ])?tokens\b|\btoken limit\b|\btop[_ ]p\b/i],
    ['cache', /\bprompt[- ]?cach\w+|\bcache[_ ]control\b/i, /\bcach(?:e|ing)\b/i],
    ['retry', null, /\bretr(?:y|ies|ying)\b|\brate limit\w*\b|\b429\b|\bback ?off\b|\berror handling\b|\b(?:handle|catch)\b[^.?!]{0,16}\b(?:errors?|exceptions?)\b|\btry[- ]?(?:\/|and )?(?:catch|except)\b|\btimeouts?\b/i],
    ['async', null, /\basync(?:io|hronous(?:ly)?)?\b|\b(?:in )?parallel\b|\bconcurren\w+|\bat the same time\b|\b(?:several|many|multiple|\d+) (?:prompts|questions|requests|calls)\b/i],
    ['usage', null, /\b(?:token )?usage\b|\b(?:count|how many|number of|measure|log|print|show|get|track|read|see)\b[^.?!]{0,24}\btokens\b/i],
    ['registry', /\bprompt registry\b|\btemplate[_ ]ref\b/i, /\bprompt[- ]templates?\b|\b(?:saved|stored) (?:prompt|template)s?\b/i],
    ['batch', null, /\bbatch(?: jobs?| service| api| processing| inference)?\b/i],
    ['models', null, /\blist\b[^.?!]{0,30}\bmodels\b|\bwhich (?:\w+ )?models\b|\b(?:all|available) (?:\w+ )?models\b/i],
    ['deploy', null, /\b(?:create|start|make|set up|new|list|show|see|get|stop|delete|check|wait for)\b[^.?!]{0,30}\b(?:deployments?|configurations?)\b|\bdeploy(?:s|ing)?\b/i],
    ['csv', null, /\b(?:each|every|all)(?: the)? (?:row|line|ticket|review|comment|record|entr)\w*\b|\bcsv\b|\bexcel\b|\bdata ?frame\b|\bpandas\b/i],
  ];
  // one of these stands for a call that is built in its own way, the others can be combined
  const SINGLE = ['embed', 'models', 'batch', 'deploy', 'registry', 'agent', 'rag'];
  // work on texts: what the model is asked to do
  const LANGUAGES = 'German|French|Spanish|Italian|Portuguese|Dutch|Polish|Hindi|Japanese|English';
  const TASKS = {
    // key = placeholder, value = an example, more = further examples, chat = the messages of a short conversation, fn = name of the function
    ask: { sys: 'Answer in one or two sentences.', key: 'question', value: 'What is SAP BTP?', more: ['What is SAP AI Core?', 'What is Joule?'], chat: ['My name is Asha. What is SAP AI Core?', 'What is my name?'], fn: 'ask', does: 'asks' },
    summarize: { re: /\bsummar(?:y|i[sz]e[sd]?|i[sz]ing|i[sz]ation)\b/i, sys: 'Summarize the text in one sentence.', key: 'text', fn: 'summarize', does: 'summarizes a text', value: 'The server room gets a new cooling system on Friday. The work takes four hours, from 18:00 to 22:00. The ticket system is not available during this time.', more: ['On Monday the canteen opens at 11:30, half an hour earlier than usual. A group of 80 students visits us and eats at 12:30.'], next: 'Shorter, please.' },
    translate: { re: /\btranslat(?:e|es|ing|ion|or)\b/i, sys: 'Translate the text into German. Answer only with the translation.', key: 'text', fn: 'translate', does: 'translates a text', value: 'Your order was shipped yesterday.', more: ['The invoice is due on Friday.'], next: 'It arrives on Monday.' },
    sentiment: { re: /\bsentiments?\b|\bmood of\b|\bpositive or negative\b/i, sys: 'Is the sentiment positive, neutral or negative? Answer with one word.', key: 'review', fn: 'sentiment', does: 'finds the sentiment of a review', value: 'Great support, my problem was solved within an hour.', more: ['The delivery was two weeks late.'] },
    classify: { re: /\bclassif(?:y|ies|ying|ication)\b|\bcategori[sz]\w*\b/i, sys: 'Classify the ticket as hardware, software, network or access. Answer with one word.', key: 'ticket', fn: 'classify', does: 'classifies a ticket', value: 'The printer on floor 2 prints only blank pages.', more: ['I cannot sign in since this morning.'] },
    reply: { re: /\b(?:repl(?:y|ies|ying)|answers?|responds?|write|draft|generate)\b[^.?!]{0,30}\b(?:e-?mails?|customers?|mails?)\b/i, sys: 'Write a short, friendly reply. Do not promise a date.', key: 'email', fn: 'write_reply', does: 'writes a reply to an e-mail', value: 'Hello, my order 4711 has not arrived yet. When will it come? Regards, Maria Lopez', more: ['Hi, the lamp from order 4712 is broken. What can I do? Thanks, Ben Carter'], next: 'Shorter, please.' },
    correct: { re: /\b(?:correct|fix|check)\w*\b[^.?!]{0,20}\b(?:grammar|spelling|texts?|typos?)\b/i, sys: 'Correct spelling and grammar. Answer only with the corrected text.', key: 'text', fn: 'correct', does: 'corrects a text', value: 'She go to the office every days.', more: ['We has a meeting tomorow.'] },
    sql: { re: /\btext[- ]to[- ]sql\b|\bnatural language\b[^.?!]{0,24}\bsql\b|\b(?:write|generate|create)s?\b[^.?!]{0,16}\bsql\b/i, sys: 'Write one SQL query for SAP HANA. Table ORDERS (ID, CUSTOMER, AMOUNT, ORDER_DATE). Answer only with the query.', key: 'question', fn: 'to_sql', does: 'turns a question into SQL', value: 'What is the total amount per customer?', more: ['Which customer has the most orders?'], next: 'Only for the year 2027, please.' },
  };
  K.tasks = TASKS;
  // functions that the model may ask for
  const TOOLS = [
    { re: /\bweather\b/i, name: 'get_weather', doc: 'Current weather in a city', arg: 'city', argDoc: 'Name of the city', data: { Pune: '29 degrees, sunny', Berlin: '18 degrees, cloudy' }, none: 'unknown', sys: 'You answer questions about the weather.', ask: 'What is the weather in Pune?', out: { name: 'weather', props: { city: { type: 'string' }, weather: { type: 'string' } } } },
    { re: /\bstock\b|\bmaterials?\b|\binventory\b|\bwarehouse\b/i, name: 'get_stock', doc: 'Pieces of a material that are in stock', arg: 'material', argDoc: 'Number of the material', data: { 'MAT-100': 40, 'MAT-200': 0 }, none: 0, sys: 'You answer questions about stock.', ask: 'How many pieces of MAT-100 are in stock?', out: { name: 'stock', props: { material: { type: 'string' }, pieces: { type: 'integer' } } } },
    { re: /\borders?\b|\bdeliver\w*\b|\bshipments?\b/i, name: 'get_order_status', doc: 'Status of a sales order', arg: 'order_id', argDoc: 'Number of the order', data: { 4711: 'shipped on 3 March', 4712: 'in production' }, none: 'unknown', sys: 'You answer questions about orders.', ask: 'What is the status of order 4711?', out: { name: 'order', props: { order_id: { type: 'string' }, status: { type: 'string' } } } },
    { name: 'get_leave_balance', doc: 'Leave days that an employee has left', arg: 'employee', argDoc: 'First name of the employee', data: { Asha: 12, Ben: 4 }, none: 0, sys: 'You help employees with questions about leave.', ask: 'How many leave days does Asha have left?', out: { name: 'balance', props: { employee: { type: 'string' }, days: { type: 'integer' } } } },
  ];
  // answers with fixed keys
  const S = (description, more) => Object.assign({ type: 'string' }, description ? { description } : {}, more); const N = description => Object.assign({ type: 'number' }, description ? { description } : {});
  const SHAPES = [
    { re: /\binvoices?\b|\breceipts?\b|\bbills?\b/i, name: 'invoice', key: 'text', sys: 'Read the invoice.', value: 'Invoice 4711 from Lumen GmbH, dated 3 March 2027. Total: 1,250.00 EUR, due on 2 April 2027.', more: ['Invoice 815 from Nordwind AG, dated 10 March 2027. Total: 310.50 EUR, due on 9 April 2027.'], props: { number: S(), supplier: S(), date: S('YYYY-MM-DD'), total: N(), currency: S() }, pick: ['supplier', 'total'] },
    { re: /\breviews?\b|\bfeedback\b|\bcomments?\b/i, name: 'review', key: 'text', sys: 'Read the review.', value: 'The desk lamp looks great, but the switch broke after two days.', more: ['The coffee machine is easy to clean and makes good coffee.'], props: { sentiment: S('', { enum: ['positive', 'neutral', 'negative'] }), product: S(), problem: S('Empty when there is none') }, pick: ['sentiment', 'product'] },
    { re: /\bpersons?\b|\bpeople\b|\bcontacts?\b|\bcv\b|\bcandidates?\b/i, name: 'person', key: 'text', sys: 'Read the text.', value: 'Maria Lopez is a purchasing manager in Hamburg. You reach them at maria.lopez@example.com.', more: ['Ben Carter works as a developer in Pune, ben.carter@example.com.'], props: { name: S(), job: S(), city: S(), email: S() }, pick: ['name', 'city'] },
    { name: 'ticket', key: 'ticket', sys: 'Read the ticket.', value: 'The printer on floor 2 prints only blank pages. It is urgent, we have visitors at 2 PM.', more: ['I cannot sign in since this morning. My password is not accepted.'], props: { category: S('', { enum: ['hardware', 'software', 'network', 'access'] }), priority: S('', { enum: ['low', 'medium', 'high'] }), summary: S('One short sentence') }, pick: ['category', 'priority'] },
  ];
  K.toolOf = w => TOOLS.find(t => t.re && t.re.test(w.topic || '')) || TOOLS[TOOLS.length - 1]; K.shapeOf = w => SHAPES.find(t => t.re && t.re.test(w.topic || '')) || SHAPES[w.parts.some(p => /^(?:image|file)$/.test(p)) ? 0 : SHAPES.length - 1];
  // the system text, the placeholder and the examples of a wish
  const ORDER = 'Hello, my order 4711 has not arrived yet. When will it come? Regards, Maria Lopez', GERMAN = 'Guten Tag, meine Bestellung 4711 ist noch nicht angekommen. Wann kommt sie an? Viele Grüße, Maria Lopez';
  K.taskOf = w => {
    const has = k => w.parts.includes(k); const t = TASKS[w.task] || TASKS.ask; const as = x => { const y = Object.assign({}, t, x); return Object.assign(y, { more: y.more || [], chat: y.chat || [y.value, y.next || (y.more || [])[0] || 'Thank you.'] }); };
    if (has('tools') || has('agent')) { const x = K.toolOf(w); return as({ sys: x.sys, key: 'question', value: x.ask, more: [], chat: [x.ask, 'Thank you. What did I ask first?'], fn: 'ask' }); }
    if (has('image') || has('file')) { const x = K.shapeOf(w); return as(has('json') ? { sys: 'Take the data from the document.', key: '', ask: x.sys, fn: 'extract' } : { sys: 'Answer in one or two sentences.', key: '', ask: has('file') ? (w.task === 'summarize' ? 'Summarize this document.' : 'What is this document about?') : 'What is in the picture?', fn: has('file') ? 'read_document' : 'describe' }); }
    if (has('json')) { const x = K.shapeOf(w); return as({ sys: x.sys, key: x.key, value: x.value, more: x.more, chat: null, fn: 'extract' }); }
    if (has('ground') || has('rag')) return as({ sys: 'Answer only from the context. If it holds no answer, say that you do not know.', key: 'question', value: 'How many days of annual leave do I have?', more: ['Who approves my leave?'], chat: ['How many days of annual leave do I have?', 'Who approves my leave?'], fn: 'ask' });
    if (/^(?:ask|reply)$/.test(w.task || 'ask') && (has('mask') || has('translate'))) {
      if (has('history') && has('mask')) return as({ chat: ['My name is Maria Lopez, maria.lopez@example.com. What is SAP AI Core?', 'What is my name?'] }); if (has('history')) return as({});
      return as({ sys: TASKS.reply.sys, key: 'email', value: `${has('translate') ? GERMAN : ORDER}${has('mask') ? ', maria.lopez@example.com' : ''}`, more: TASKS.reply.more, fn: 'write_reply' });
    }
    if (has('effort') && (w.task || 'ask') === 'ask') return as({ value: 'A machine makes 12 parts in 5 minutes. How many parts does it make in 2 hours?' });
    return as(w.task === 'translate' && w.to ? { sys: `Translate the text into ${w.to}. Answer only with the translation.` } : {});
  };

  /* ---------- what the prompt asks for ---------- */
  const CODE = /\b(?:codes?|scripts?|programs?|examples?|samples?|snippets?|functions?|methods?|class|handlers?|commands?|sdk|library|packages?|client|request body|payload|notebook|app|application|service|action)\b/i;
  const WANT = /^(?:please |can you |could you |would you |i (?:want|need|would like|'d like) (?:to )?(?:you to )?|let'?s |help me (?:to )?|now |ok,? |so )*(?:how (?:do|can|could|would|should|to)\b|(?:show|give|write|create|make|build|generate|provide|develop|implement|call|use|send|get|add|code|program|an?|some|the|simple|short|sample|example|minimal|complete|full|working|basic)\b|python|java ?script|node|type ?script|curl|cap\b|lang ?chain|java\b|c#|what (?:is|does|would) the (?:\w+ ){0,3}(?:code|request|call|command)|what does (?:the |a |an )?(?:[\w-]+ ){0,4}(?:code|request|call|command|body) look like|explain [^.?!]{4,60} (?:with|in) (?:a |an |some )?(?:python|java ?script|node|type ?script|code)|(?:streaming|tool calling|function calling|embeddings?|grounding|chat completion|orchestration)[^.?!]{0,30}(?:python|java ?script|node|type ?script|curl|example|code))/i;
  // other subjects that share these words, and work on a text of the user
  const NOT = /\b(?:joule|document ai|dox|hana[_ ]?ml|automl|n8n|i ?flows?|integration (?:suite|flow)|api (?:management|prox\w+|keys?)|mcp|a2a|scikit|sklearn|tensorflow|pytorch|train(?:ing|s|ed)?|fine[- ]?tun\w*|regression|forecast\w*|rpt|tabular|sap build|fiori|ui5|cline|copilot|cursor|pricing|prices?|data models?|cds models?|domain models?|odata|unit tests?|quiz|interview|exam|certification|lesson|course|learning plan|roadmap|blog|article about|essay|poem|story|presentation|slides|e-?mail (?:to|about)|checklist|user stor\w+|acceptance|architecture|diagram|image generation|generate (?:an? )?(?:image|picture)s?|requirements(?:\.txt| file)|package\.json|pyproject|docker ?file|docker[- ]?compose|\.?gitignore|manifest\.ya?ml|mta\.ya?ml|xs-security|makefile|jenkinsfile|helm|(?:github|gitlab)[- ](?:actions?|workflow|pipeline)|ci pipeline)\b/i;
  // ideas, lists, steps on a screen and samples of an answer: the older rules and js/fakellm-sdk-ask.js have these
  const IDEA = /\bexamples? (?:of|for|with)\b/i, PROGRAM = /\b(?:codes?|scripts?|programs?|snippets?|sdk|librar(?:y|ies)|packages?(?!\.json)|notebook|request body|payload|functions? (?:that|which|to|for))\b/i;
  const STEPS = /\b(?:postman|bruno|insomnia)\b|\b(?:tool|function) (?:definitions?|schemas?|declarations?)\b|\b(?:launchpad|cockpit|user interface|no[- ]code)\b|\bwithout (?:any |writing )?(?:cod(?:e|ing)|programming)\b/i;
  const OUTCOME = /\b(?:outputs?|responses?|results?|answers?|requests?) (?:of|from|for|to) (?:an? |the )?(?:[\w-]+ ){0,3}(?:api|service|completions?|orchestration|hub|endpoint)\b/i; const EITHER = /^(?:\S+ ){1,3}or (?:\S+ ?){1,3}(?:for\b|in\b|with\b|\?|$)/i;
  const TEXTJOB = /^(?:please )?(?:translate|summari[sz]e|rewrite|rephrase|correct|proofread|shorten|classify|rate|review|debug|explain|fix|improve|complete|convert|continue|repeat|extract)\b[^\n]*(?::|["“])/i;
  const modelOf = raw => {
    const l = F.modelsIn ? F.modelsIn(raw).filter(m => !m.retired) : []; const chat = l.find(m => m.caps.includes('Text Generation')); if (chat) return { model: chat.id };
    const emb = l.find(m => /embed/i.test(m.id)); const e = emb ? { emb: emb.id } : {}; const x = String(raw);
    const f = /\b(?:claude|anthropic|sonnet)\b/i.test(x) ? 'anthropic--claude-4.6-sonnet' : /\bhaiku\b/i.test(x) ? 'anthropic--claude-4.5-haiku' : /\bopus\b/i.test(x) ? 'anthropic--claude-4.8-opus' : /\bgemini\b/i.test(x) ? 'gemini-3.5-flash' : /\bmistral\b/i.test(x) ? 'mistralai--mistral-medium' : /\bnova\b/i.test(x) ? 'amazon--nova-lite' : '';
    return Object.assign(e, f ? { model: f } : {});
  };
  const CACHES = 'anthropic--claude-4.6-sonnet'; K.modelOf = modelOf; K.langOf = t => (LANGS.find(([, re]) => re.test(t)) || [''])[0];
  // the parts in a text. near = the text names a language or a model, then the weaker words count too
  K.partsOf = (t, near) => PARTS.filter(([, a, b]) => (a && a.test(t)) || (near && b && b.test(t))).map(x => x[0]);
  const tidy = (parts, t, lang) => {
    let l = parts.slice(); const no = (k, ...x) => { if (l.includes(k)) l = l.filter(y => !x.includes(y)); };
    if (l.includes('tools') && !l.includes('agent')) { if (/\bfunction\b/i.test(t) && !/\b(?:tool|function)[- ]?(?:call(?:ing|s)?|use)\b|\btools?\b/i.test(t)) l = l.filter(x => x !== 'tools'); }
    no('ground', 'rag'); if (l.includes('rag') && !/\b(?:hana|own|vector|lang ?chain|store|database|without grounding)\b/i.test(t) && lang !== 'lc') { l = l.filter(x => x !== 'rag').concat('ground'); }
    if (l.includes('embed') && l.some(x => ['rag', 'ground'].includes(x))) l = l.filter(x => x !== 'embed'); no('embed', 'stream', 'json', 'history', 'usage', 'file', 'csv', 'async', 'params', 'tools');
    no('agent', 'tools', 'rag', 'async', 'csv', 'usage', 'params', 'retry', 'fallback', 'image', 'file'); no('tools', 'json', 'async', 'csv', 'image', 'file'); no('image', 'file'); if (l.includes('image') || l.includes('file')) l = l.filter(x => !['history', 'async', 'csv', 'retry'].includes(x)); no('batch', 'async', 'json', 'file', 'csv'); no('models', 'deploy', 'json'); no('deploy', 'registry', 'params', 'file', 'usage', 'async');
    if (l.includes('registry') && !/\b(?:registry|template_ref|saved|stored)\b/i.test(t)) l = l.filter(x => x !== 'registry'); no('csv', 'file', 'async', 'batch', 'history', 'stream'); no('cache', 'usage', 'stream', 'history', 'async'); no('history', 'async'); if (l.includes('json')) l = l.filter(x => l.includes('agent') || x !== 'history'); no('retry', 'params');
    if (l.includes('fallback')) l = l.filter(x => x !== 'retry'); return l;
  };
  K.tidy = tidy;
  // loose = the caller knows already that a program is a good answer, so no word for code and no language is needed
  K.wish = (raw, loose) => {
    const t = String(raw || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' '); if (t.length < 8 || t.length > 420 || /```|=>|[{};]|\w\(\)/.test(t) || TEXTJOB.test(t) || NOT.test(t)) return null;
    const lang = K.langOf(t); if (lang === 'abap') return null; const code = CODE.test(t); const isModel = MODEL.test(t.replace(/\b(?:data|cds|domain|programming|pricing|role|licen[sc]e|billing|operating|deployment|cap) models?\b/gi, ' '));
    if ((!lang || lang === 'curl') && STEPS.test(t) || EITHER.test(t) && lang) return null; if (!lang && !loose && (OUTCOME.test(t) || (IDEA.test(t) && !PROGRAM.test(t)))) return null;
    const strong = K.partsOf(t, false), near = loose || !!lang || isModel || PROGRAM.test(t); const parts = tidy(near ? K.partsOf(t, true) : strong, t, lang); if (!loose && !WANT.test(t)) return null;
    // "Write a function that translates a text" is work for a model even when nobody names one
    const task = Object.keys(TASKS).find(k => TASKS[k].re && TASKS[k].re.test(t)) || (/\bextract\w*\b/i.test(t) ? 'extract' : 'ask'); const onText = task !== 'ask' && /\b(?:texts?|tickets?|e-?mails?|reviews?|documents?|articles?|comments?|feedback|sentences?|transcripts?|notes?|invoices?|messages?|incidents?|sentiment)\b/i.test(t);
    if (loose ? !(isModel || parts.length || lang) : !(isModel || strong.length || (onText && lang && code) || (PROGRAM.test(t) && parts.some(p => /^(?:stream|agent|history|batch|effort|usage)$/.test(p)) && !lang))) return null; if (!loose && !lang && !(code && (strong.length || /\b(?:code|scripts?|programs?|snippets?|sdk|functions?|samples?|examples?|request body|payload)\b/i.test(t)))) return null;
    if (task === 'extract' && !parts.includes('json') && !parts.some(p => SINGLE.includes(p))) parts.push('json');
    const to = new RegExp(`\\b(?:to|into|in) (${LANGUAGES})\\b`, 'i').exec(t); const direct = /\bdirect(?:ly)?\b|\bwithout (?:the )?orchestration\b|\bopenai (?:sdk|client|library|package|api|python)\b|\bnative (?:client|sdk|api)\b|\bconverse\b|\bresponses api\b|\banthropic (?:sdk|client|api)\b|\bboto3\b|\bgoogle[- _]genai\b/i.test(t);
    return Object.assign({ lang: lang || 'py', model: 'gpt-5-mini', parts, task: task === 'extract' ? 'ask' : task, func: /\b(?:functions?|methods?|helpers?|def)\b/i.test(t.replace(/\bfunction[- ]call\w*/gi, ' ')) || onText, direct, topic: t, guess: !lang }, to ? { to: cap(to[1].toLowerCase()) } : {}, /\bresponses api\b/i.test(t) ? { responses: true } : {}, /\bstreamlit\b/i.test(t) ? { ui: 'streamlit' } : {}, /\brequest body\b|\bbody of (?:the|a) request\b|\bpayload\b/i.test(t) ? { body: true } : {}, parts.includes('cache') ? { model: CACHES } : {}, modelOf(t));
  };

  /* ---------- the answer ---------- */
  const fence = b => `${b.title ? `${b.title}\n\n` : ''}\`\`\`${b.lang}\n${b.code}\n\`\`\``;
  const NOTES = {
    base: w => (w.lang === 'curl' ? '`{{?question}}` is a placeholder. The service fills it with the value from `placeholder_values`.' : `\`{{?${K.taskOf(w).key || 'question'}}}\` is a placeholder. The service puts your value in.`),
    model: w => `Another model: change only the name, for example to \`${/gemini/.test(w.model) ? 'gpt-5-mini' : 'gemini-3.5-flash'}\`.`,
    stream: w => `Streaming makes nothing faster, but the first words appear at once.${w.direct ? '' : ' A piece has at least 100 characters, so that filters and masking see enough text; `chunk_size` changes this.'}`,
    tools: () => 'The model never runs the function. It answers with a name and arguments, your program runs the function and sends the result back, then the model writes the answer.',
    agent: () => 'The agent repeats this by itself: ask the model, run the tool that it wants, send the result back, until the answer is complete.',
    json: () => 'With `strict` the answer has exactly these keys. The values can still be wrong, so check them before you save them.',
    ground: () => 'The service searches your documents first and puts the best passages into `{{?context}}`. `"*"` means all repositories of the resource group; put in the ID of one repository to search only there.',
    mask: () => 'The model sees `MASKED_PERSON_1` instead of the name. With pseudonymization the real values come back into the answer, with anonymization they do not.',
    filter: () => 'A blocked question ends with an error (status 400). For a blocked answer the finish reason is `content_filter`.',
    translate: () => 'The question is translated before the call and the answer after it. The model itself reads and writes English.',
    fallback: () => 'The second model answers when the first one is not available in the region, is too busy (429), takes too long (408) or has an error of its own (5xx). A mistake in your request does not count.',
    history: () => 'A model remembers nothing. The program sends the whole conversation with every question, so old turns cost tokens each time.',
    image: w => `The model must be able to read pictures. ${/nova-micro/.test(w.model) ? 'This one cannot.' : 'Look at the inputs in the Model Library.'}`,
    file: () => 'Not every model reads PDF files. The Model Library shows it under the inputs.',
    effort: () => 'More effort helps with hard questions, takes longer and costs more, because the thinking counts as output tokens.',
    params: w => (ModelParams.sampling(model(w.model) || {}, {}) ? 'Temperature 0 gives nearly the same answer each time, higher values give more variety.' : 'Many reasoning models refuse `temperature`. Their token limit also counts the thinking, so do not set it too low.'),
    cache: () => 'The first call writes the text into the cache, the next ones read it for a small part of the price. It needs a long text (about 1,000 tokens), and the same beginning each time.',
    retry: () => 'Only a busy service (429) and errors of the service (5xx) are worth a second try. A 400 or 403 stays the same.',
    async: () => 'The questions run at the same time, so all of them take about as long as the slowest one. The service has a limit for requests per minute: send large amounts in small groups.',
    usage: () => 'Input and output tokens have different prices. The Model Library shows the cost factors of each model.',
    registry: () => 'The prompt lives in the registry, not in the program. You change it there and raise its version, the program stays as it is.',
    embed: () => 'Similar texts have vectors that point in the same direction. The closer the cosine is to 1, the closer the meaning.',
    rag: () => 'Create the vectors of the documents and of the question with the same embedding model.',
    csv: () => 'Try it with ten rows first and look at the results. For thousands of rows a batch job costs less.',
  };
  const WORD = { stream: 'with streaming', json: 'with a JSON answer', tools: 'with tool calling', mask: 'with data masking', filter: 'with a content filter', ground: 'with grounding', history: 'as a chat with a memory', fallback: 'with a fallback model', usage: 'with the token usage', retry: 'with retries', image: 'with a picture', file: 'with a PDF' };
  K.offer = w => {
    const o = []; const has = k => w.parts.includes(k); if (w.lang !== 'py' && w.lang !== 'lc') o.push('in Python'); else o.push('in JavaScript'); const l = has('embed') ? [] : has('agent') || has('rag') ? ['stream'] : has('tools') ? ['stream', 'mask'] : has('json') ? ['tools', 'mask'] : has('ground') ? ['stream', 'mask'] : ['stream', 'tools', 'json'];
    if (!SINGLE.some(has) || has('agent')) l.filter(k => !has(k)).slice(0, 2).forEach(k => o.push(WORD[k])); if (!/claude/.test(w.model) && !has('embed') && o.length < 4) o.push('with Claude'); return `*More: ask for ${and(o.map(x => `"${x}"`), 'or')}.*`;
  };
  // a wish as text: a sentence, the code, what it needs, what is good to know
  // the wishes behind the programs of this session, by their first block of code
  const WROTE = new Map(); const firstCode = t => (/```\w+\n([\s\S]*?)\n?```/.exec(String(t || '')) || ['', ''])[1].trim();
  K.write = w => {
    const make = K.lang[w.lang === 'ts' ? 'js' : w.lang]; const a = make && make(w); if (!a) return ''; const code = String((a.blocks[0] || {}).code || '').trim(); WROTE.delete(code); WROTE.set(code, JSON.stringify(Object.assign({}, w, { before: undefined }))); if (WROTE.size > 300) WROTE.delete(WROTE.keys().next().value);
    const keys = w.parts.filter(p => NOTES[p] && !(a.skip || []).includes(p)); const notes = (a.notes || []).concat(keys.map(k => NOTES[k](w))); if (!keys.length && !SINGLE.some(p => w.parts.includes(p)) && !a.notes) notes.push(NOTES.base(w), NOTES.model(w));
    return `${w.before ? `${w.before}\n\n` : ''}${a.lead}\n\n${a.blocks.map(fence).join('\n\n')}\n\n**What it needs**\n${a.needs.map(x => `- ${x}`).join('\n')}${notes.length ? `\n\n**Good to know**\n${notes.slice(0, 4).map(x => `- ${x}`).join('\n')}` : ''}\n\n${K.offer(w)}`;
  };
  // the sentence above the code: "A Python function that summarizes a text, with gpt-5-mini:"
  K.lead = (w, what) => {
    const t = TASKS[w.task] || TASKS.ask; const l = w.parts.filter(p => WORD[p] && !(what && /^(?:json|image|file)$/.test(p) && /^Data from/.test(what))).map(p => WORD[p]); const m = `\`${w.model}\``;
    const base = what || (w.task !== 'ask' ? `${w.func ? 'A function' : 'A program'} that ${t.does}` : `A call of ${m}`); return `${base} in ${NAMES[w.lang]}${w.task !== 'ask' && !what ? `, with ${m}` : ''}${l.length ? `, ${and(l)}` : ''}${w.direct ? ', without the orchestration service' : ''}:`;
  };

  F.sdkAsk = raw => { const w = K.wish(raw); return w ? K.write(w) : ''; };

  /* ---------- the same program, changed: "And in JavaScript?", "with streaming", "now with Claude", "without the filter" ---------- */
  const SIGN = /gen_ai_hub|ai_core_sdk|@sap-ai-sdk\/|\/v2\/completion|inference\/deployments|\/v2\/lm\/|com\.sap\.ai\.sdk/;
  const MARKS = {
    embed: /EmbeddingsInput|embeddings\.create|EmbeddingClient|\/embeddings|init_embedding_model/, rag: /HanaDB|COSINE_SIMILARITY/, agent: /create_agent/, tools: /function_tool|tool_calls|getToolCalls|@tool\b/, stream: /\.stream\(|stream=True|"stream": \{|converse_stream|_stream\(|streamGenerateContent|converse-stream|executeStream/, json: /response_format|with_structured_output/,
    ground: /[Gg]rounding(?:Module)?Config|"grounding"/, mask: /[Mm]asking\w* ?=|"masking"|DpiMasking/, filter: /filtering ?=|"filtering"/, translate: /translation ?=|"translation"/, fallback: /with_model\(|withModel\(|"modules": \[/, history: /history\.extend|messagesHistory(?:: any)?(?:\[\])? = \[|checkpointer|"messages_history"|messages\.append|chats\.create/, image: /ImageItem|image_url/, file: /FileItem|file_data/,
    effort: /reasoning_effort/, params: /"temperature":|temperature: 0|temperature=0|max_completion_tokens/, cache: /cache_control/, retry: /run_with_retries|max_retries/, async: /asyncio|Promise\.all|max_concurrency/, usage: /\.usage\b|getTokenUsage|usage_metadata/, registry: /TemplateRefBy|template_ref/, batch: /BatchService|llm-batch-service/, models: /client\.models:|listModels|foundation-models\/models/, deploy: /deployment\.(?:create|query)|deploymentCreate|deploymentQuery|lm\/deployments/, csv: /DictReader|read_csv|read_excel/,
  };
  // the wish behind a program that the chat wrote, or null
  // reads the wish out of an answer. After a reload of the page only the program itself is left; loose = also a program that somebody else wrote
  K.read = (text, loose) => {
    const known = WROTE.get(firstCode(text)); if (known) return JSON.parse(known); if (!loose && !/\*\*What it needs\*\*/.test(String(text || ''))) return null; const c = [...String(text || '').matchAll(/```(\w+)\n([\s\S]*?)```/g)]; const code = c.map(x => x[2]).join('\n'); if (!SIGN.test(code)) return null; const kind = (c.find(x => SIGN.test(x[2])) || c[0])[1];
    const lang = /cds\.ApplicationService/.test(code) ? 'cap' : /langchain|langgraph/.test(code) ? 'lc' : { python: 'py', js: 'js', javascript: 'js', ts: 'ts', typescript: 'ts', bash: 'curl', json: 'curl', java: 'java' }[kind] || 'py';
    let parts = Object.keys(MARKS).filter(k => MARKS[k].test(code)); const no = (k, ...x) => { if (parts.includes(k)) parts = parts.filter(p => !x.includes(p)); }; no('embed', 'params', 'usage'); no('rag', 'embed', 'ground', 'tools'); no('agent', 'tools'); no('tools', ...(/history\.extend|messagesHistory(?:: any)?(?:\[\])? = \[/.test(code) ? [] : ['history'])); no('deploy', 'models'); no('batch', 'deploy'); no('cache', 'usage'); no('effort', 'usage', 'params');
    const names = [...code.matchAll(/["']([a-z][\w.-]*\d[\w.-]*|[\w.-]+--[\w.-]+)["']/g)].map(m => model(m[1])).filter(Boolean); const chat = names.find(m => m.caps.includes('Text Generation')), emb = names.find(m => /embed/i.test(m.id)); const task = Object.keys(TASKS).find(k => k !== 'ask' && code.includes(TASKS[k].sys)) || 'ask';
    const x = TOOLS.find(t => t.re && (code.includes(t.name) || code.includes(t.name.replace(/_(\w)/g, (_, l) => l.toUpperCase())))), s = parts.includes('json') && SHAPES.find(t => t.re && new RegExp(`["']${t.name}["']|class ${t.name}\\b`, 'i').test(code)); const to = /Translate the text into (\w+)\./.exec(code);
    return Object.assign({ lang, model: chat ? chat.id : 'gpt-5-mini', parts, task: to ? 'translate' : task, func: /\ndef \w+\(\w+: str\) -> |\n(?:export )?async function \w+\(\w+/.test(code), direct: /proxy\.native|foundation-models'|chat\/completions|\/converse|generateContent/.test(code), topic: [x ? x.ask : '', s ? s.name : '', /deployment\.query|deploymentQuery/.test(code) || (/lm\/deployments/.test(code) && !/configurationId/.test(code)) ? 'list the deployments' : ''].join(' ') }, emb ? { emb: emb.id } : {}, to ? { to: to[1] } : {}, kind === 'json' ? { body: true } : {}, /streamlit/.test(code) ? { ui: 'streamlit' } : {}, /import responses|\/v1\/responses/.test(code) ? { responses: true } : {});
  };
  const POINT = /\b(?:it|that|this|same|the (?:code|program|script|sample|example|function|command)|instead|version|too|as well|again)\b/i; const START = /^(?:(?:and|now|ok(?:ay)?|please|thanks?|thank you|great|good|cool|nice|perfect|then|so|also|but)\b[\s,.!]*)+|^(?=(?:with|without|in|as|add|remove|use|using|include|what about|how about|instead|the same|same|make|change|switch|convert|rewrite|no)\b)/i;
  const QUESTION = /^(?:what (?:is|are|does|do|happens)|why|when|who|where|which|is|are|does|did|should|explain|tell me|compare|how (?:much|many|long|often|does|good))\b/i;
  const RUNS = {
    py: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space, save the key as `key.json` in your project and create a notebook, for example `ask.ipynb`.', 'First cell: `%pip install "sap-ai-sdk-gen[all]"`', 'Second cell: `import os; os.environ["AICORE_SERVICE_KEY"] = open("key.json").read()`', 'Third cell: the program. Run it with the arrow on the left.'],
    js: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space and a terminal, then `mkdir ask`, `cd ask`, `npm init -y`, `npm pkg set type=module`.', '`npm install @sap-ai-sdk/orchestration dotenv`', 'Create the file `.env` with one line: `AICORE_SERVICE_KEY=\'{ ... the key as one line ... }\'`', 'Save the program as `ask.js` with `import \'dotenv/config\';` as its first line, then `node ask.js`.'],
    curl: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space and a terminal.', '`export AUTH_URL="..." CLIENT_ID="..." CLIENT_SECRET="..." AI_API_URL="..."` with the values of the key.', 'SAP AI Launchpad, **ML Operations › Deployments**: copy the ID of the deployment, then `export DEPLOYMENT_ID="..."`.', 'Paste the commands one after the other.'],
    cap: ['SAP Business Application Studio: `cds init ask`, `cd ask`, `npm add @sap-ai-sdk/orchestration`.', 'Create the files of the answer above.', '`cf login`, then `cds bind -2 <name of the SAP AI Core instance>`. Only the name is saved, not the key.', '`cds watch --profile hybrid`', 'Open the `.http` file and press **Send Request**.'],
  };
  F.sdkNext = (raw, hist) => {
    const said = (hist || []).filter(m => m.role === 'assistant').slice(-2).reverse(); const old = K.read(said[0] && said[0].content) || (said[1] && !/```/.test(said[0].content) ? K.read(said[1].content) : null); if (!old) return ''; const t = String(raw || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' '); if (t.length > 200 || /```|[{}]/.test(t)) return '';
    if (/^(?:and |ok(?:ay)?,? |so )*(?:how|where) (?:do|can|could|should) (?:i|we) (?:run|start|execute|try|test|use) (?:it|this|that|the (?:code|program|script|commands?|sample|example))\b|^how (?:to|do i) (?:run|start|try) (?:it|this|that)/i.test(t)) return `${RUNS[{ lc: 'py', ts: 'js' }[old.lang] || old.lang] ? RUNS[{ lc: 'py', ts: 'js' }[old.lang] || old.lang].map((x, i) => `${i + 1}. ${x}`).join('\n') : ''}`;
    const lead = START.test(t); const rest = t.replace(START, ''); if (QUESTION.test(rest) && !/\b(?:look|do)(?:es)? (?:it|that|this|the same)\b[^?]{0,20}\bin\b/i.test(rest)) return ''; const own = K.wish(t); const words = rest.split(' ').length; const change = lead || POINT.test(rest) || words <= 4;
    if (own && !change) return K.write(own.guess ? Object.assign(own, { lang: old.lang }) : own); if (!change || NOT.test(t)) return '';
    const cut = /\b(?:without|no|remove|drop|delete|leave out|skip)\b(?: the| any| that)? ([\w -]{3,40})/i.exec(rest); const off = cut ? K.partsOf(cut[1], true) : []; const add = K.partsOf(cut ? rest.replace(cut[0], ' ') : rest, true).filter(p => !off.includes(p)); const lang = K.langOf(rest), m = modelOf(rest); const w = Object.assign({}, old, { parts: old.parts.slice() }); let hit = false;
    if (lang && lang !== 'abap' && lang !== w.lang) { w.lang = lang; hit = true; } if (m.model && m.model !== w.model) { w.model = m.model; hit = true; } if (m.emb && m.emb !== w.emb) { w.emb = m.emb; hit = true; }
    if (off.some(p => w.parts.includes(p))) { w.parts = w.parts.filter(p => !off.includes(p)); hit = true; } const fresh = add.filter(p => !w.parts.includes(p)); if (fresh.length) { if (w.ui && fresh.some(p => p !== 'history')) delete w.ui; w.parts = K.tidy(w.parts.filter(p => !(SINGLE.includes(p) && !fresh.includes(p))).concat(fresh), `${t} registry`, w.lang); hit = true; }
    const task = Object.keys(TASKS).find(k => TASKS[k].re && TASKS[k].re.test(rest)); if (task && task !== w.task && !fresh.includes('translate')) { w.task = task; w.parts = w.parts.filter(p => p !== 'json'); hit = true; } const to = new RegExp(`\\b(?:to|into) (${LANGUAGES})\\b`, 'i').exec(rest); if (to && w.task === 'translate' && to[1] !== w.to) { w.to = cap(to[1].toLowerCase()); hit = true; }
    const tool = fresh.includes('tools') || w.parts.some(p => p === 'tools' || p === 'agent') ? TOOLS.find(x => x.re && x.re.test(rest)) : null; if (tool) { w.topic = tool.ask; hit = true; } if (/\b(?:functions?|methods?)\b/i.test(rest) && !fresh.includes('tools') && !w.func) { w.func = true; hit = true; } if (/\bdirect(?:ly)?\b|\bwithout (?:the )?orchestration\b|\b(?:shorter|simpler|easier|less code|fewer lines)\b/i.test(rest) && !w.direct) { w.direct = true; hit = true; } if (/\b(?:with|through|via|use) (?:the )?orchestration\b/i.test(rest) && w.direct) { w.direct = false; hit = true; }
    return hit ? K.write(w) : '';
  };

  /* ---------- the entrance ---------- */
  const core = F.coreAsk; F.coreAsk = raw => F.sdkAsk(raw) || core(raw);
  const next = F.followUp; F.followUp = (raw, opt = {}) => F.sdkNext(raw, opt.history) || next(raw, opt);
})();
