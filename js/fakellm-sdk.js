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
    ['history', /\bchat ?bots?\b|\bchat (?:with (?:an? |its )?(?:memory|history)|in (?:python|java ?script|node(?:\.?js)?|type ?script|java)|(?:that|which) (?:calls|uses|asks|remembers))\b|\b(?:chat|conversation|messages?)[- ]?history\b|\bmulti[- ]?turn\b/i, /\bremember\w*\b|\bconversation(?:al)?\b|\bmemory\b|\bfollow[- ]up questions?\b|\bchat (?:loop|program|app|function)\b/i],
    ['image', null, /\b(?:images?|pictures?|photos?|screenshots?|vision|multimodal)\b/i],
    ['file', null, /\bpdfs?\b|\b(?:send|attach|upload|pass|read|give|with|summari[sz]e)\b[^.?!]{0,24}\b(?:a |the |my )?(?:documents?|files?)\b/i],
    ['effort', /\breasoning[_ ]effort\b/i, /\breasoning\b|\bthink(?:ing)?\b[^.?!]{0,20}\b(?:harder|longer|budget|effort|more|mode|level)\b/i],
    ['params', null, /\btemperature\b|\bmax[_ ](?:completion[_ ]|output[_ ])?tokens\b|\btoken limit\b|\btop[_ ]p\b/i],
    ['cache', /\bprompt[- ]?cach\w+|\bcache[_ ]control\b/i, /\bcach(?:e|ing)\b/i],
    ['retry', null, /\bretr(?:y|ies|ying)\b|\brate limit\w*\b|\b429\b|\bback ?off\b|\berror handling\b|\b(?:handle|catch)\b[^.?!]{0,16}\b(?:errors?|exceptions?)\b|\btry[- ]?(?:\/|and )?(?:catch|except)\b|\btimeouts?\b/i],
    ['async', null, /\basync(?:io|hronous(?:ly)?)?\b|\b(?:in )?parallel\b|\bconcurren\w+|\bat the same time\b|\b(?:several|many|multiple|\d+) (?:prompts|questions|requests|calls)\b/i],
    ['usage', null, /\b(?:token )?usage\b|\b(?:count|how many|number of|measure|log|print|show|get|track|read|see)\b[^.?!]{0,24}\btokens\b/i],
    ['registry', /\bprompt registry\b|\btemplate[_ ]ref\b/i, /\bprompt[- ]templates?\b|\b(?:saved|stored) (?:prompt|template)s?\b/i],
    ['batch', /\bllm[- ]?batch\b|(?<!schedul\w{0,3} (?:an? )?)\bbatch (?:jobs?|service|api|processing|inference)\b[^.?!]{0,40}\b(?:python|java ?script|node(?:\.?js)?|type ?script|curl|language models?|llms?|gpt|prompts?|ai core)\b|\b(?:python|java ?script|node(?:\.?js)?|curl)\b[^.?!]{0,30}\bbatch (?:jobs?|service|api|inference)\b/i, /\bbatch(?: jobs?| service| api| processing| inference)?\b/i],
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
    { re: /\bweather\b/i, about: 'the weather', name: 'get_weather', doc: 'Current weather in a city', arg: 'city', argDoc: 'Name of the city', data: { Pune: '29 degrees, sunny', Berlin: '18 degrees, cloudy' }, none: 'unknown', sys: 'You answer questions about the weather.', ask: 'What is the weather in Pune?', out: { name: 'weather', props: { city: { type: 'string' }, weather: { type: 'string' } } } },
    { re: /\bstock\b|\bmaterials?\b|\binventory\b|\bwarehouse\b/i, about: 'stock', name: 'get_stock', doc: 'Pieces of a material that are in stock', arg: 'material', argDoc: 'Number of the material', data: { 'MAT-100': 40, 'MAT-200': 0 }, none: 0, sys: 'You answer questions about stock.', ask: 'How many pieces of MAT-100 are in stock?', out: { name: 'stock', props: { material: { type: 'string' }, pieces: { type: 'integer' } } } },
    { re: /\borders?\b|\bdeliver\w*\b|\bshipments?\b/i, about: 'orders', name: 'get_order_status', doc: 'Status of a sales order', arg: 'order_id', argDoc: 'Number of the order', data: { 4711: 'shipped on 3 March', 4712: 'in production' }, none: 'unknown', sys: 'You answer questions about orders.', ask: 'What is the status of order 4711?', out: { name: 'order', props: { order_id: { type: 'string' }, status: { type: 'string' } } } },
    { re: /\bexchange rates?\b|\bcurrenc(?:y|ies)\b/i, about: 'exchange rates', name: 'get_exchange_rate', doc: 'How much of a currency you get for one euro', arg: 'currency', argDoc: 'Code of the currency, for example USD', data: { USD: 1.08, INR: 90.5 }, none: 0, sys: 'You answer questions about exchange rates.', ask: 'What is the exchange rate of USD?', out: { name: 'rate', props: { currency: { type: 'string' }, rate: { type: 'number' } } } },
    { re: /\bcustomers?\b(?! (?:service|support))/i, about: 'customers', name: 'get_customer', doc: 'Name and city of a customer', arg: 'customer_id', argDoc: 'Number of the customer', data: { 1000: 'Lumen GmbH, Hamburg', 2000: 'Nordwind AG, Kiel' }, none: 'unknown', sys: 'You answer questions about customers.', ask: 'Who is customer 1000?', out: { name: 'customer', props: { customer_id: { type: 'string' }, name: { type: 'string' } } } },
    { about: 'leave', name: 'get_leave_balance', doc: 'Leave days that an employee has left', arg: 'employee', argDoc: 'First name of the employee', data: { Asha: 12, Ben: 4 }, none: 0, sys: 'You help employees with questions about leave.', ask: 'How many leave days does Asha have left?', out: { name: 'balance', props: { employee: { type: 'string' }, days: { type: 'integer' } } } },
  ];
  // answers with fixed keys
  const S = (description, more) => Object.assign({ type: 'string' }, description ? { description } : {}, more); const N = description => Object.assign({ type: 'number' }, description ? { description } : {});
  const SHAPES = [
    { re: /\binvoices?\b|\breceipts?\b|\bbills?\b/i, name: 'invoice', key: 'text', sys: 'Read the invoice.', value: 'Invoice 4711 from Lumen GmbH, dated 3 March 2027. Total: 1,250.00 EUR, due on 2 April 2027.', more: ['Invoice 815 from Nordwind AG, dated 10 March 2027. Total: 310.50 EUR, due on 9 April 2027.'], props: { number: S(), supplier: S(), date: S('YYYY-MM-DD'), total: N(), currency: S() }, pick: ['supplier', 'total'] },
    { re: /\breviews?\b|\bfeedback\b|\bcomments?\b/i, name: 'review', key: 'text', sys: 'Read the review.', value: 'The desk lamp looks great, but the switch broke after two days.', more: ['The coffee machine is easy to clean and makes good coffee.'], props: { sentiment: S('', { enum: ['positive', 'neutral', 'negative'] }), product: S(), problem: S('Empty when there is none') }, pick: ['sentiment', 'product'] },
    { re: /\bpersons?\b|\bpeople\b|\bcontacts?\b|\bcv\b|\bcandidates?\b/i, name: 'person', key: 'text', sys: 'Read the text.', value: 'Maria Lopez is a purchasing manager in Hamburg. You reach them at maria.lopez@example.com.', more: ['Ben Carter works as a developer in Pune, ben.carter@example.com.'], props: { name: S(), job: S(), city: S(), email: S() }, pick: ['name', 'city'] },
    { name: 'ticket', key: 'ticket', sys: 'Read the ticket.', value: 'The printer on floor 2 prints only blank pages. It is urgent, we have visitors at 2 PM.', more: ['I cannot sign in since this morning. My password is not accepted.'], props: { category: S('', { enum: ['hardware', 'software', 'network', 'access'] }), priority: S('', { enum: ['low', 'medium', 'high'] }), summary: S('One short sentence') }, pick: ['category', 'priority'] },
  ];
  K.toolOf = w => TOOLS.find(t => t.re && t.re.test(w.topic || '')) || TOOLS[TOOLS.length - 1];
  // all functions of a program: the first one fits the question, the others came later ("Add a second tool for the weather")
  K.toolsOf = w => [K.toolOf(w), ...(w.tools || []).map(n => TOOLS.find(t => t.name === n))].filter((t, i, l) => t && l.indexOf(t) === i);
  const shape = w => SHAPES.find(t => t.re && t.re.test(w.topic || '')) || SHAPES[w.parts.some(p => /^(?:image|file)$/.test(p)) ? 0 : SHAPES.length - 1];
  // the form of the answer with the changes from the chat: fields = keys that were added, less = keys that were taken out, labels = the allowed values
  K.shapeOf = w => {
    const s = shape(w); if (!w.fields && !w.less && !w.labels && !w.value) return s; const props = {}; Object.keys(s.props).filter(k => !(w.less || []).includes(k)).forEach(k => { props[k] = s.props[k]; }); (w.fields || []).forEach(([k, p]) => { props[k] = p; });
    const list = w.labels && Object.keys(props).find(k => props[k].enum); if (list) props[list] = Object.assign({}, props[list], { enum: w.labels }); const old = s.pick.filter(k => props[k]), added = (w.fields || []).map(x => x[0]); const pick = added.length ? [old[0], added[added.length - 1]].filter(Boolean) : [...new Set(old.concat(Object.keys(props)))].slice(0, 2);
    return Object.assign({}, s, { props, pick }, w.value ? { value: w.value } : {});
  };
  // the system text, the placeholder and the examples of a wish
  const ORDER = 'Hello, my order 4711 has not arrived yet. When will it come? Regards, Maria Lopez', GERMAN = 'Guten Tag, meine Bestellung 4711 ist noch nicht angekommen. Wann kommt sie an? Viele Grüße, Maria Lopez';
  const LABELS = ['hardware', 'software', 'network', 'access'];
  K.taskOf = w => {
    const t = taskOf(w), l = K.toolsOf(w); const work = w.parts.some(p => p === 'tools' || p === 'agent');
    if (work && l.length > 1) { t.sys = `You answer questions about ${and(l.map(x => x.about))}.`; t.value = l.map(x => x.ask).join(' '); t.chat = [t.value, t.chat[1]]; }
    if (w.labels && w.task === 'classify' && !w.parts.includes('json')) t.sys = `Classify the ticket as ${and(w.labels, 'or')}. Answer with one word.`; if (w.value && t.key) { t.value = w.value; t.chat = [w.value, t.chat[1]]; } if (w.sys) t.sys = w.sys; return t;
  };
  const taskOf = w => {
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
    no('agent', 'tools', 'rag', 'async', 'csv', 'retry', 'fallback', 'image', 'file'); no('tools', 'json', 'async', 'csv', 'image', 'file'); no('image', 'file'); if (l.includes('image') || l.includes('file')) l = l.filter(x => !['history', 'async', 'csv', 'retry'].includes(x)); no('batch', 'async', 'json', 'file', 'csv'); no('models', 'deploy', 'json'); no('deploy', 'registry', 'params', 'file', 'usage', 'async');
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
    if (loose ? !(isModel || parts.length || lang) : !(isModel || strong.length || (onText && lang && code) || (PROGRAM.test(t) && parts.some(p => /^(?:stream|agent|history|batch|effort|usage)$/.test(p)) && !lang) || (PROGRAM.test(t) && parts.includes('agent') && !/\b(?:travel|insurance|estate|sales|service|support|user|call cent(?:er|re))[- ]agents?\b/i.test(t)))) return null; if (!loose && !lang && !(code && (strong.length || /\b(?:code|scripts?|programs?|snippets?|sdk|functions?|samples?|examples?|request body|payload)\b/i.test(t)))) return null;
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
    mask: w => (w.parts.includes('embed') ? 'The model turns `MASKED_PERSON_1` into numbers, not the name. So names play no part when texts are compared.' : w.anon ? 'The model sees `MASKED_PERSON` instead of the name. The answer keeps this word, the real name never comes back.' : 'The model sees `MASKED_PERSON_1` instead of the name. With pseudonymization the real values come back into the answer, with anonymization they do not.'),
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
  const WORD = { stream: 'with streaming', json: 'with a JSON answer', tools: 'with tool calling', mask: 'with data masking', filter: 'with a content filter', ground: 'with grounding', history: 'as a chat with a memory', fallback: 'with a fallback model', usage: 'with the token usage', retry: 'with retries', image: 'with a picture', file: 'with a PDF', translate: 'with translation', effort: 'with reasoning effort', params: 'with settings for the answer', cache: 'with prompt caching', async: 'with several calls at the same time', registry: 'with a prompt from the prompt registry', csv: 'for each row of a table' };
  // a program that only shows the deployments
  K.listing = w => w.parts.includes('deploy') && /\b(?:list|show me all|see|which|all|get)\b[^.?!]{0,30}\bdeployments\b/i.test(w.topic || '');
  K.words = (w, keys) => { const l = keys.filter(k => w.parts.includes(k)).map(k => WORD[k]); return l.length ? `, ${and(l)}` : ''; };
  K.offer = w => {
    const o = []; const has = k => w.parts.includes(k); if (w.lang !== 'py' && w.lang !== 'lc') o.push('in Python'); else o.push('in JavaScript'); if (w.lang === 'java' && ['tools', 'agent', 'embed'].some(has)) return '*More: ask for "in Python" or "in JavaScript".*'; const l = has('embed') ? [] : has('agent') || has('rag') ? ['stream'] : has('tools') ? ['stream', 'mask'] : has('json') ? ['tools', 'mask'] : has('ground') ? ['stream', 'mask'] : ['stream', 'tools', 'json'];
    if (!SINGLE.some(has) || has('agent')) l.filter(k => !has(k)).slice(0, 2).forEach(k => o.push(WORD[k])); if (!/claude/.test(w.model) && !['embed', 'models', 'batch'].some(has) && !K.listing(w) && o.length < 4) o.push('with Claude'); return `*More: ask for ${and(o.map(x => `"${x}"`), 'or')}.*`;
  };
  // a wish as text: a sentence, the code, what it needs, what is good to know
  // the wishes behind the programs of this session, by their first block of code
  const WROTE = new Map(); const firstCode = t => (/```\w+\n([\s\S]*?)\n?```/.exec(String(t || '')) || ['', ''])[1].trim();
  // the wishes are also kept in the browser, for a chat that goes on after a reload of the page: not everything can be read out of a program again
  const KEPT = 'mybtp-sdk-wishes'; const sign = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return `${s.length}-${h.toString(36)}`; };
  const kept = () => { try { return JSON.parse(localStorage.getItem(KEPT)) || []; } catch (e) { return []; } };
  const keep = (code, w) => { if (K.quiet) return; try { const id = sign(code); const l = kept().filter(x => x[0] !== id); l.push([id, w]); localStorage.setItem(KEPT, JSON.stringify(l.slice(-60))); } catch (e) { /* the browser keeps nothing */ } };
  const build = w => {
    const make = K.lang[w.lang === 'ts' ? 'js' : w.lang]; const a = make && make(w); if (!a) return null; const main = a.blocks.find(b => /^(?:python|js|ts|java)$/.test(b.lang)); const more = [];
    if (main && w.safe && K.guard) { const x = K.guard(main.code, main.lang); if (x) { main.code = x; more.push('with error handling'); } } if (main && w.comments && K.comment) { const x = K.comment(main.code, main.lang); if (x) { main.code = x; more.push('with comments'); } }
    if (more.length) a.lead = a.lead.replace(/:?$/, `, ${and(more)}:`); return a;
  };
  // old = the wish of the program that was changed. Then only what is new is said about packages, keys and files
  // another name for the function or the action ("Rename the action to toGerman"), in the style of the language
  const named = (n, lang) => (/^(?:py|lc)$/.test(lang) ? n.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase() : n.replace(/_(\w)/g, (x, c) => c.toUpperCase()));
  K.write = (w, old) => {
    const a = build(w); if (!a) return '';
    if (w.as) a.blocks.forEach(b => { b.code = b.code.replace(new RegExp(`\\b${named(w.as[0], w.lang)}\\b`, 'g'), named(w.as[1], w.lang)); }); const past = old ? build(old) || {} : {}; const code = String((a.blocks[0] || {}).code || '').trim(); WROTE.delete(code); WROTE.set(code, JSON.stringify(Object.assign({}, w, { before: undefined }))); keep(code, Object.assign({}, w, { before: undefined })); if (WROTE.size > 300) WROTE.delete(WROTE.keys().next().value);
    const keys = w.parts.filter(p => NOTES[p] && !(a.skip || []).includes(p) && !(old && old.parts.includes(p))); const same = old && (old.lang === w.lang || /^(?:js ts|ts js|py lc|lc py)$/.test(`${old.lang} ${w.lang}`)); const needs = same ? a.needs.filter(x => !(past.needs || []).includes(x)) : a.needs;
    const notes = (a.notes || []).filter(x => !(past.notes || []).includes(x)).concat(keys.map(k => NOTES[k](w))); if (!old && !keys.length && !SINGLE.some(p => w.parts.includes(p)) && !a.notes) notes.push(NOTES.base(w), NOTES.model(w));
    return `${w.before ? `${w.before}\n\n` : ''}${a.lead}\n\n${a.blocks.map(fence).join('\n\n')}${needs.length ? `\n\n**What it ${same ? 'also ' : ''}needs**\n${needs.map(x => `- ${x}`).join('\n')}` : ''}${notes.length ? `\n\n**Good to know**\n${notes.slice(0, 4).map(x => `- ${x}`).join('\n')}` : ''}\n\n${K.offer(w)}`;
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
    ground: /[Gg]rounding(?:Module)?Config|"grounding"/, mask: /[Mm]asking\w* ?=|"masking"|DpiMasking/, filter: /filtering ?=|"filtering"/, translate: /TranslationModuleConfig|translation: \{|"translation": \{|buildTranslationConfig/, fallback: /with_model\(|withModel\(|"modules": \[/, history: /history\.extend|messagesHistory(?:: any)?(?:\[\])? = \[|checkpointer|"messages_history"|messages\.append|chats\.create/, image: /ImageItem|image_url/, file: /FileItem|file_data/,
    effort: /reasoning_effort/, params: /"temperature":|temperature: 0|temperature=0|max_completion_tokens/, cache: /cache_control|cached_tokens|Answer from this handbook/, retry: /run_with_retries|max_retries|with_retry/, async: /asyncio|Promise\.all|max_concurrency/, usage: /\.usage\b|getTokenUsage|usage_metadata/, registry: /TemplateRefBy|template_ref/, batch: /BatchService|llm-batch-service/, models: /client\.models:|listModels|foundation-models\/models/, deploy: /deployment\.(?:create|query)|deploymentCreate|deploymentQuery|lm\/deployments/, csv: /DictReader|read_csv|read_excel|result\.csv/,
  };
  // the wish behind a program that the chat wrote, or null
  // reads the wish out of an answer. After a reload of the page only the program itself is left; loose = also a program that somebody else wrote
  K.read = (text, loose) => {
    const first = firstCode(text); const known = WROTE.get(first); if (known) return JSON.parse(known); const old = first ? kept().find(x => x[0] === sign(first)) : null; if (old) return old[1]; if (!loose && !/\*\*What it (?:also )?needs\*\*|\*More: ask for "/.test(String(text || ''))) return null; const c = [...String(text || '').matchAll(/```(\w+)\n([\s\S]*?)```/g)]; const code = c.map(x => x[2]).join('\n'); if (!SIGN.test(code)) return null; const kind = (c.find(x => SIGN.test(x[2])) || c[0])[1];
    const lang = /cds\.ApplicationService/.test(code) ? 'cap' : /langchain|langgraph/.test(code) ? 'lc' : { python: 'py', js: 'js', javascript: 'js', ts: 'ts', typescript: 'ts', bash: 'curl', json: 'curl', java: 'java' }[kind] || 'py';
    let parts = Object.keys(MARKS).filter(k => MARKS[k].test(code)); const no = (k, ...x) => { if (parts.includes(k)) parts = parts.filter(p => !x.includes(p)); }; no('embed', 'params', 'usage'); no('rag', 'embed', 'ground', 'tools'); no('agent', 'tools'); no('tools', ...(/history\.extend|messagesHistory(?:: any)?(?:\[\])? = \[/.test(code) ? [] : ['history'])); no('deploy', 'models'); no('batch', 'deploy'); no('cache', 'usage'); no('effort', 'usage', 'params'); no('csv', 'async'); if (/tools=\[\]/.test(code)) parts = parts.filter(p => p !== 'agent');
    const names = [...code.matchAll(/["']([a-z][\w.-]*\d[\w.-]*|[\w.-]+--[\w.-]+)["']/g)].map(m => model(m[1])).filter(Boolean); const chat = names.find(m => m.caps.includes('Text Generation')), emb = names.find(m => /embed/i.test(m.id)); const flat = code.replace(/["'] ?\+?\n\s*["']/g, ''); const own = /Classify the ticket as ([^."]+)\. Answer with one word/.exec(flat); const work = Object.keys(TASKS).find(k => k !== 'ask' && flat.includes(TASKS[k].sys)) || (own ? 'classify' : 'ask'); const task = work === 'reply' && /AssistantService/.test(code) ? 'ask' : work;
    const at = t => Math.max(code.indexOf(t.name), code.indexOf(t.name.replace(/_(\w)/g, (_, l) => l.toUpperCase()))); const fns = TOOLS.filter(t => at(t) >= 0).sort((a, b) => at(a) - at(b)); const x = fns[0]; const s = parts.includes('json') && SHAPES.find(t => t.re && new RegExp(`["']${t.name}["']|class ${t.name}\\b`, 'i').test(code)); const to = /Translate the text into (\w+)\./.exec(code);
    return Object.assign({ lang, model: chat ? chat.id : 'gpt-5-mini', parts, task: to ? 'translate' : task, func: /\ndef (?!with_model\b|get_)\w+\(\w+: str\) -> |\n(?:export )?async function \w+\(\w+/.test(code), direct: /proxy\.native|foundation-models'|chat\/completions|\/converse|generateContent/.test(code), topic: [x ? x.ask : '', s ? s.name : '', /deployment\.query|deploymentQuery/.test(code) || (/lm\/deployments/.test(code) && !/configurationId/.test(code)) ? 'list the deployments' : ''].join(' ') }, emb ? { emb: emb.id } : {}, to ? { to: to[1] } : {}, kind === 'json' ? { body: true } : {}, /streamlit/.test(code) ? { ui: 'streamlit' } : {}, /import responses|\/v1\/responses/.test(code) ? { responses: true } : {}, fns.length > 1 ? { tools: fns.slice(1).map(t => t.name) } : {}, own && task === 'classify' && own[1] !== and(LABELS, 'or') ? { labels: list(own[1]) } : {}, lang !== 'java' && /MaskingMethod\.ANONYMIZATION|\bmethod["']?: ?["']anonymization/.test(code) ? { anon: true } : {}, (l => (l.length ? { hide: l } : {}))([...new Set([...code.matchAll(/ProfileEntity\.([A-Z_]+)|profile-([a-z-]+)/g)].map(m => (m[1] || m[2]).toLowerCase().replace(/_/g, '-')))].filter(k => !/^(?:person|email)$/.test(k))));
  };
  const POINT = /\b(?:it|that|this|same|the (?:code|program|script|sample|example|function|command)|instead|version|too|as well|again)\b/i; const START = /^(?:(?:and|now|ok(?:ay)?|please|thanks?|thank you|great|good|cool|nice|perfect|then|so|also|but)\b[\s,.!]*)+|^(?=(?:with|without|in|as|add|remove|use|using|include|what about|how about|instead|the same|same|make|change|switch|convert|rewrite|no)\b)/i;
  const QUESTION = /^(?:what (?:is|are|does|do|happens)|why|when|who|where|which|is|are|does|did|should|explain|tell me|compare|how (?:much|many|long|often|does|good))\b/i;
  const RUNS = {
    py: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space, save the key as `key.json` in your project and create a notebook, for example `ask.ipynb`.', 'First cell: `%pip install "sap-ai-sdk-gen[all]"`', 'Second cell: `import os; os.environ["AICORE_SERVICE_KEY"] = open("key.json").read()`', 'Third cell: the program. Run it with the arrow on the left.'],
    js: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space and a terminal, then `mkdir ask`, `cd ask`, `npm init -y`, `npm pkg set type=module`.', '`npm install @sap-ai-sdk/orchestration dotenv`', 'Create the file `.env` with one line: `AICORE_SERVICE_KEY=\'{ ... the key as one line ... }\'`', 'Save the program as `ask.js` with `import \'dotenv/config\';` as its first line, then `node ask.js`.'],
    java: ['Make a Maven project in your editor, or with `mvn archetype:generate`.', 'In `pom.xml`: the dependency `com.sap.ai.sdk:orchestration`. The newest version stands on Maven Central.', 'Save the program as `src/main/java/Ask.java`.', 'Set the environment variable `AICORE_SERVICE_KEY`: the service key of SAP AI Core as one line of JSON.', '`mvn compile exec:java -Dexec.mainClass=Ask`'],
    curl: ['Copy the service key: cockpit, subaccount with SAP AI Core, **Services › Instances and Subscriptions**, open the instance, **Service Keys**.', 'SAP Business Application Studio: open a dev space and a terminal.', '`export AUTH_URL="..." CLIENT_ID="..." CLIENT_SECRET="..." AI_API_URL="..."` with the values of the key.', 'SAP AI Launchpad, **ML Operations › Deployments**: copy the ID of the deployment, then `export DEPLOYMENT_ID="..."`.', 'Paste the commands one after the other.'],
    cap: ['SAP Business Application Studio: `cds init ask`, `cd ask`, `npm add @sap-ai-sdk/orchestration`.', 'Create the files of the answer above.', '`cf login`, then `cds bind -2 <name of the SAP AI Core instance>`. Only the name is saved, not the key.', '`cds watch --profile hybrid`', 'Open the `.http` file and press **Send Request**.'],
  };
  K.runs = RUNS;
  /* small changes: another text, another rule, one key more, a second function. Returns the new wish, or null */
  const strip = s => s.trim().replace(/^["'“”`]+|["'“”`]+$/g, '').trim(); const list = s => s.split(/\s*(?:[,;/]|\b(?:or|and)\b)\s*/i).map(strip).filter(Boolean); const snake = s => s.toLowerCase().replace(/\be-?mail\b/g, 'email').replace(/["'`“”]/g, '').replace(/\b(?:the|an?)\b/g, ' ').trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const HIDE = [[/\bphones?\b|\btelephone\b/i, 'phone'], [/(?<!e-?mail |mail |ip )\baddress(?:es)?\b/i, 'address'], [/\bcompan(?:y|ies)\b|\borgani[sz]ations?\b/i, 'org'], [/\blocations?\b|\bcit(?:y|ies)\b|\bplaces?\b/i, 'location'], [/\bibans?\b|\bbank accounts?\b/i, 'iban'], [/\bcredit cards?\b/i, 'credit-card-number'], [/\bpassports?\b/i, 'passport'], [/\bsocial security\b/i, 'ssn'], [/\bpasswords?\b|\buser ?names?\b/i, 'username-password']];
  // "the due date", "number of visitors", "whether it is urgent", "the name of the customer" as a key with its type. A value that may be missing can be null
  const DATA = /\b(?:dates?|names?|numbers?|amounts?|prices?|totals?|e-?mails?|phones?|rooms?|floors?|buildings?|cit(?:y|ies)|countr(?:y|ies)|address(?:es)?|customers?|suppliers?|persons?|products?|orders?|quantit(?:y|ies)|languages?|urgency|deadlines?|status|departments?|teams?|reasons?|solutions?|summary|title|keywords?|tags|topics?|currency|taxe?s?|invoice|contact|author|location|time|device|cause|description|subject|sentiment|rating|score|id)\b/i;
  const field = s => {
    let x = strip(s).toLowerCase().replace(/^(?:the|an?) /, ''); let m; if ((m = /^(?:whether|if) (?:it|he|she|they|this|there|the [\w ]+?) (?:is|are|was|were|has|have)(?: been)? (?:an? )?([\w -]+)$/.exec(x))) return [snake(m[1]), { type: 'boolean' }];
    if ((m = /^(name|number|date|type|id|e-?mail(?: address)?|address|phone(?: number)?|status|price|city|language) of (?:the |an? )?([\w -]+)$/.exec(x)) && !/s$/.test(m[2])) x = `${m[2]} ${m[1]}`; const k = snake(x); if (!k || k.length > 32 || k.split('_').length > 4 || /^\d/.test(k)) return null; const or = (type, d) => [k, { type: [type, 'null'], description: `${d}null when the text does not say it` }];
    if (/(?:^|_)(?:date|deadline|birthday)(?:_|$)/.test(k)) return or('string', 'YYYY-MM-DD, '); if (/^(?:is|has|needs|can)_|^(?:urgent|paid|open|approved|complaint)$/.test(k)) return [k, { type: 'boolean' }]; if (/(?:^|_)(?:amount|price|total|sum|costs?|tax|vat|discount|salary|weight|percent(?:age)?|rate)$/.test(k)) return or('number', '');
    if (/^number_of_|(?:^|_)(?:quantity|count|age|year|floor|pieces|days|hours|rating|score)$/.test(k)) return or('integer', ''); if (/(?:^|_)(?:keywords|tags|items|products|topics|names|people|persons|steps|dates|orders)$/.test(k)) return [k, { type: 'array', items: { type: 'string' } }]; return or('string', '');
  };
  const MORE = /^(?:(?:add|include|insert|extract|return|get|give me|read|also|and|plus|with|i(?: also)? (?:need|want)|we(?: also)? need)\b(?: also)? )+/i; const KEYS = /\b(?:fields?|keys?|propert(?:y|ies)|attributes?|columns?)\b/i;
  const STYLE = [[/^(?:shorter|brief|less (?:text|words|long|detail|verbose))/i, 'Keep the answer short.'], [/^(?:longer|more (?:detail|text|words))/i, 'Answer in detail.'], [/^(?:less formal|more (?:casual|relaxed))/i, 'Write in a casual tone.'], [/\bformal/i, 'Write in a formal tone.'], [/\bfriendl/i, 'Write in a friendly tone.'], [/\bpolite/i, 'Be polite.']];
  K.tweak = (rest, old, also) => {
    const w = Object.assign({}, old, { parts: old.parts.slice() }); const has = k => w.parts.includes(k); const t = K.taskOf(old); let m; const own = !['embed', 'models', 'batch', 'deploy', 'rag', 'cache', 'csv'].some(has); const set = (k, v) => { w[k] = v; return w; };
    if (/^(?:add|insert|write|put|with|give me|i need)\b[^.?!]{0,24}\bcomments?\b(?! (?:field|column|box))|^comment (?:it|this|the (?:code|program|lines))\b|^document (?:it|this|the (?:code|program))\b/i.test(rest)) return old.comments ? null : set('comments', true); if (/^(?:without|remove|no|delete|drop)\b[^.?!]{0,16}\bcomments?\b/i.test(rest) && old.comments) return set('comments', false);
    // another question or text, another rule for the answer
    if (own && t.key && (m = /^(?:change|set|replace|switch) (?:the |my )?(?:example |sample )?(?:question|text|ticket|e-?mail|review|input|value)(?: to| with| by| into)[:\s]+(.{3,240})$/i.exec(rest) || /^(?:use|take|try|put in|insert|ask)(?: it)?(?: with)? (?:the |this |my )?(?:question|text|ticket|e-?mail|review|input)[:\s]+["'“]?(.{8,240})$/i.exec(rest) || /^ask (?:it |the model )?["'“](.{3,240})["'”]$/i.exec(rest))) return set('value', strip(m[1]));
    if (own && (m = /^(?:change|set|replace|switch) (?:the )?(?:system (?:message|prompt)|instructions?|rules?|prompt)(?: to| with| by| into)[:\s]+(.{3,300})$/i.exec(rest))) return set('sys', cap(strip(m[1])).replace(/([^.!?])$/, '$1.'));
    if (own && (m = /^(?:(?:make|let|have) (?:it|the model|the answer|claude|gpt|gemini) |(?:it|the model|the (?:answer|reply)) (?:should|must|has to|shall) (?:always |also )?|i want (?:it|the model|the answer|answers) (?:to )?)?(answer|reply|respond|be|write)?\b ?((?:in|as|like|with|only|more|less|shorter|longer|polite\w*|formal\w*|friendly|brief\w*)\b.{0,70})$/i.exec(rest)) && (m[1] || /^(?:make|let|have|it|the|i want)\b/i.test(rest)) && !/^(?:make|let|have) it (?:much |a bit |even )?(?:shorter|longer|brief\w*|more (?:simple|compact|readable))$/i.test(rest) && !/\b(?:python|java ?script|type ?script|node|curl|cap|lang ?chain|json|streaming|comments?|function|class|code|program|lines?)\b/i.test(m[2])) {
      const how = /^(?:shorter|longer|polite\w*|formal\w*|friendl\w+|brief\w*|more|less)\b/i.test(m[2]); const more = (how && (STYLE.find(([re]) => re.test(m[2])) || [])[1]) || `${how ? 'Be' : /^write$/i.test(m[1] || '') ? 'Write' : 'Answer'} ${m[2]}.`; const base = /\b(?:sentences?|words?|bullet points?|short\w*|long\w*|detail\w*|paragraphs?|brief\w*)\b/i.test(m[2]) ? t.sys.replace(/ ?Answer in one or two sentences\./, '') : t.sys; return set('sys', `${base}${base ? ' ' : ''}${more.replace(/\s*[.!]+$/, '.')}`);
    }
    // the allowed values: "Add the category security", "Use the labels bug, feature and question"
    const lists = has('json') ? Object.values(K.shapeOf(w).props).find(p => p.enum) : null; if (w.task === 'classify' || lists) {
      const now = w.labels || (lists ? lists.enum : LABELS), name = '(?:categor(?:y|ies)|labels?|class(?:es)?|types?|options?|values?)'; const good = l => l.length && l.length < 9 && l.every(x => x.length < 30 && x.split(' ').length < 4);
      if ((m = new RegExp(`^(?:add|include|insert|with|and)(?: also)? (?:the |an? |another |one more |new )*${name}(?: called| named)?[:\\s]+(.{2,80})$`, 'i').exec(rest)) && good(list(m[1]))) return set('labels', [...new Set(now.concat(list(m[1]).map(x => x.toLowerCase())))]);
      if ((m = new RegExp(`^(?:(?:use|take|with|try)(?: only)? (?:the |these |my |other |own )*${name}|(?:change|set|replace|switch) (?:the )?${name} (?:to|with|by)|classify (?:it |them |the tickets? )?(?:as|into|in|by))[:\\s]+(.{4,120})$`, 'i').exec(rest)) && good(list(m[1])) && list(m[1]).length > 1) return set('labels', list(m[1]).map(x => x.toLowerCase()));
      if ((m = new RegExp(`^(?:without|remove|drop|delete) (?:the )?${name} (.{2,40})$`, 'i').exec(rest)) && now.includes(strip(m[1]).toLowerCase()) && now.length > 2) return set('labels', now.filter(x => x !== strip(m[1]).toLowerCase()));
    }
    // one key more or less in the JSON
    if (has('json') && !has('agent')) {
      const props = K.shapeOf(w).props; if ((m = /^(?:without|remove|drop|delete|leave out|skip|no|i do(?: not|n't) need) (?:the |an? |any )?(?:(?:fields?|keys?|property|value|attribute) )?(.{2,40}?)(?: (?:fields?|keys?|property|value|attribute))?$/i.exec(rest))) { const k = snake(m[1]); if (props[k] && Object.keys(props).length > 1) { if ((w.fields || []).some(f => f[0] === k)) w.fields = w.fields.filter(f => f[0] !== k); else w.less = [...(w.less || []), k]; return w; } }
      if (MORE.test(rest) || also) { let x = rest.replace(MORE, '').replace(/,? (?:too|as well|also|please|in the (?:json|answer|output|result)|to (?:it|the (?:schema|json|answer|output|result)))$/i, ''); const key = KEYS.test(x); if (key) x = x.replace(/^.*?\b(?:fields?|keys?|propert(?:y|ies)|attributes?|columns?)\b(?: (?:for|with|called|named|of|that (?:says|holds|shows|tells)(?: me)?))?[:\s]*/i, '') || x.replace(/\b(?:fields?|keys?|propert(?:y|ies)|attributes?|columns?)\b/i, ''); if (key || (list(x).length < 6 && list(x).every(y => y.split(' ').length < 6) && DATA.test(x) && !K.partsOf(x, true).filter(p => !['file', 'image'].includes(p)).length)) { const l = (/^(?:whether|if)\b/i.test(x) ? [x] : list(x)).map(field); if (l.length && l.length < 6 && l.every(Boolean) && l.some(f => !props[f[0]])) return set('fields', (w.fields || []).concat(l.filter(f => !props[f[0]]))); } }
    }
    // a second function
    if (has('tools') || has('agent')) {
      const x = TOOLS.find(y => (y.re ? y.re : /\b(?:leave|vacation|holidays?)\b/i).test(rest)), have = K.toolsOf(w); const more = /^add\b|\b(?:second|another|one more|additional|more|also|too|as well|both|plus|extra|two)\b/i.test(rest); if (/^(?:without|remove|drop|delete)\b/i.test(rest)) { if (x && have.length > 1 && (w.tools || []).includes(x.name)) return set('tools', w.tools.filter(n => n !== x.name)); }
      else if (x && more && !have.includes(x)) return set('tools', [...(w.tools || []), x.name]); else if (!x && /\b(?:second|another|one more|two|several|more)\b[^.?!]{0,12}\b(?:tools?|functions?)\b/i.test(rest) && have.length < 4) return set('tools', [...(w.tools || []), TOOLS.find(y => !have.includes(y)).name]);
    }
    // what is hidden, and how
    if (has('mask')) {
      const text = rest.replace(/\b(?:instead of|not|no)\b.*$/i, ''); if (/\banonymi[sz]/i.test(text) && !/pseudonymi[sz]/i.test(text) && !w.anon) return set('anon', true); if (/pseudonymi[sz]/i.test(text) && w.anon) return set('anon', false);
      const more = HIDE.filter(([re, k]) => re.test(rest) && !(w.hide || []).includes(k)).map(x => x[1]); if (more.length && /^(?:add|also|mask|hide|include|with|and|plus)\b|\b(?:too|also|as well)\b/i.test(rest)) return set('hide', (w.hide || []).concat(more));
    }
    return null;
  };
  // a program that is built in its own way takes only some of the other parts. For the rest: another way, or why it makes no sense
  const GOES = { agent: ['stream', 'json', 'history', 'usage', 'params', 'effort'], rag: ['stream'], registry: ['stream', 'usage', 'mask', 'filter', 'translate', 'fallback', 'params', 'effort', 'async', 'retry'], embed: ['mask'] };
  const SERVICE = { mask: 'Data masking belongs', filter: 'Content filters belong', ground: 'Grounding belongs', translate: 'The translation module belongs', fallback: 'A fallback model belongs', registry: 'The prompt registry belongs' };
  const instead = (single, bad, w) => {
    const part = bad.find(p => SERVICE[p]); const lang = w.lang === 'lc' ? 'py' : w.lang; const rest = w.parts.filter(p => p !== single && !SINGLE.includes(p)); const parts = first => K.tidy([first, ...rest, ...bad], 'registry', lang);
    if (single === 'agent' && part) return K.write(Object.assign({}, w, { lang, parts: parts('tools') }, lang === 'py' ? { before: `${SERVICE[part]} to the orchestration service, and an agent of LangChain calls the model directly. So here is tool calling with this service. Your program runs the loop itself:` } : {}));
    if (single === 'rag' && (part || bad.includes('history'))) return K.write(Object.assign({}, w, { lang: lang === 'cap' ? 'cap' : 'py', topic: '', parts: K.tidy(['ground', ...rest, ...bad], '', 'py') }, { before: `${part ? `${SERVICE[part]} to the orchestration service, and it can search your documents, too` : 'With the grounding of the orchestration service this is a few lines more'}. So the documents come from there, not from your own table:` }));
    if (single === 'embed') return bad.includes('stream') ? 'There is nothing to stream here. An embedding is a list of numbers, and it comes back in one piece, mostly in less than a second.' : bad.some(p => /^(?:json|tools|history|effort|params|filter|translate|cache|fallback)$/.test(p)) ? 'That does not fit here: an embedding model only turns a text into numbers. It writes no answer, so it knows no tools, no JSON schema, no temperature and no conversation.\n\nFor these you need a language model. Ask "How do I call GPT in Python?".' : '';
    if (single === 'batch' && (part || bad.some(p => /^(?:stream|history)$/.test(p)))) return part ? `${SERVICE[part]} to the orchestration service, and a batch job calls the model directly. So it is not possible in a batch job.\n\nTwo ways out: mask or check the texts yourself before you write the file, or send single calls through the orchestration service, several at the same time. Ask "Ask several questions at the same time in Python".` : 'That does not fit to a batch job: nobody waits for its answers, and each line of the file is a request of its own.';
    return '';
  };
  F.sdkNext = (raw, hist, at) => {
    const p = at === undefined && K.last ? K.last(hist, K.about) : at; if (!p) return ''; const old = p.w, far = p.gap > 0; const t = String(raw || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' '); if (t.length > 360 || /```/.test(t)) return '';
    if ((!far || /\b(?:code|program|script|commands?|sample|example)\b/i.test(t)) && (/^(?:and |ok(?:ay)?,? |so )*(?:how|where) (?:do|can|could|should) (?:i|we) (?:run|start|execute|try|test|use) (?:it|this|that|the (?:code|program|script|commands?|sample|example))\b/i.test(t) || /^how (?:to|do i) (?:run|start|try) (?:it|this|that)/i.test(t))) { const l = RUNS[{ lc: 'py', ts: 'js' }[old.lang] || old.lang]; return l ? l.map((x, i) => `${i + 1}. ${x}`).join('\n') : ''; }
    const ASKS = /^(?:(?:can|could|would|will) (?:you|we|i|it)(?: please)?(?: also)? |please |i(?: would|'d)? (?:want|need|like)(?: you)? to |let'?s |is it possible to |how (?:do|can|could|would|should) (?:i|we|you) (?:also )?(?=(?:add|include|insert|switch|remove|mask|hide|turn|make|stream|handle|catch|get rid)\b))+/i; const lead = START.test(t) || ASKS.test(t); const rest = t.replace(START, '').replace(ASKS, '').replace(/[.!?\s]+$/, ''); if (QUESTION.test(rest) && !/\b(?:look|do)(?:es)? (?:it|that|this|the same)\b[^?]{0,20}\bin\b/i.test(rest)) return '';
    const x = far ? null : K.tweak(rest, old, /^(?:and|also|plus)\b/i.test(t) || /\b(?:too|as well)[.!?]*$/i.test(t)); if (x) return K.write(x, old); if (/[{}]/.test(t) || t.length > 200) return ''; const own = K.wish(t); const words = rest.split(' ').length, bare = rest.replace(/["“][^"”]* [^"”]*["”]/g, '""'); const change = lead || POINT.test(rest) || words <= 4;
    if (own && !change) return K.write(own.guess ? Object.assign(own, { lang: old.lang }) : own); if (!change || NOT.test(t)) return '';
    const cut = /\b(?:without|no|remove|drop|delete|leave out|skip)\b(?: the| any| that)? ([\w -]{3,40})/i.exec(rest); const off = cut ? K.partsOf(cut[1], true) : []; const add = K.partsOf(cut ? bare.replace(cut[0], ' ') : bare, true).filter(y => !off.includes(y)); const lang = K.langOf(rest), m = modelOf(rest); const w = Object.assign({}, old, { parts: old.parts.slice() }); let hit = false;
    if (off.includes('retry') && w.safe) { w.safe = false; hit = true; } if (lang && lang !== 'abap' && lang !== w.lang) { w.lang = lang; hit = true; } if (m.model && m.model !== w.model) { w.model = m.model; hit = true; } if (m.emb && m.emb !== w.emb) { w.emb = m.emb; hit = true; }
    if (off.some(y => w.parts.includes(y))) { w.parts = w.parts.filter(y => !off.includes(y)); hit = true; } let fresh = add.filter(y => !w.parts.includes(y)); const single = w.parts.find(y => SINGLE.includes(y));
    if (single && fresh.length && !fresh.some(y => SINGLE.includes(y))) {
      const bad = fresh.filter(y => !(GOES[single] || []).includes(y)); if (bad.includes('retry')) { w.safe = true; hit = true; fresh = fresh.filter(y => y !== 'retry'); bad.splice(bad.indexOf('retry'), 1); } if (bad.length) { const y = instead(single, bad, w); if (y) return y; } else if (fresh.length) { w.parts = K.tidy(w.parts.concat(fresh), `${t} registry vector`, w.lang); hit = true; fresh = []; }
    }
    if (fresh.length) { if (w.ui && fresh.some(y => y !== 'history')) delete w.ui; w.parts = K.tidy(w.parts.filter(y => !(SINGLE.includes(y) && !fresh.includes(y))).concat(fresh), `${t} registry`, w.lang); hit = true; }
    const task = Object.keys(TASKS).find(k => TASKS[k].re && TASKS[k].re.test(bare)); if (task && task !== w.task && !fresh.includes('translate') && !far) { w.task = task; w.parts = w.parts.filter(y => y !== 'json'); ['value', 'sys', 'labels', 'fields', 'less'].forEach(k => { delete w[k]; }); hit = true; } const to = new RegExp(`\\b(?:to|into) (${LANGUAGES})\\b`, 'i').exec(rest); if (to && w.task === 'translate' && to[1] !== w.to) { w.to = cap(to[1].toLowerCase()); hit = true; }
    const tool = fresh.includes('tools') || w.parts.some(y => y === 'tools' || y === 'agent') ? TOOLS.find(y => y.re && y.re.test(rest)) : null; if (tool && !far) { w.topic = tool.ask; hit = true; } if (/\b(?:functions?|methods?)\b/i.test(rest) && !/\b(?:rename|names?|call)\b/i.test(rest) && !fresh.includes('tools') && !w.func && !far) { w.func = true; hit = true; } if (!far && /\bdirect(?:ly)?\b|\bwithout (?:the )?orchestration\b|\b(?:shorter|simpler|easier|less code|fewer lines)\b/i.test(rest) && !w.direct) { w.direct = true; hit = true; } if (/\b(?:with|through|via|use) (?:the )?orchestration\b/i.test(rest) && w.direct) { w.direct = false; hit = true; }
    if (!hit) return ''; const made = K.write(w, old), codes = l => l.map(b => b.code).join('\n');
    if (made && codes(K.blocksOf(made)) !== codes(p.blocks)) return made;
    // the writer knows no other form for this wish: the same program once more would look like a change
    return /\b(?:shorter|simpler|easier|less|fewer)\b/i.test(rest) ? 'It is as short as I can write it. Each part has a job: say "Explain it", and I go through them.' : '';
  };

  /* ---------- the entrance ---------- */
  const core = F.coreAsk; F.coreAsk = raw => F.jouleAsk(raw) || F.sdkAsk(raw) || core(raw);
  const next = F.followUp; F.followUp = (raw, opt = {}) => F.sdkNext(raw, opt.history) || next(raw, opt);
})();
