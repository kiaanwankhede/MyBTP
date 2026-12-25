/* The window of a chat, and questions about the chat itself.
   - The Chat of SAP AI Launchpad sends only the newest messages to the model (setting Context History). js/lp-chat.js hands over the messages above them
     as opt.older. When a question needs one of these, the practice model says so and how to go on, instead of guessing.
   - "What is Context History?", "Why do you forget my program?", "Does a long chat cost more?", "How do I download the chat?"
   Loads after fakellm-prog.js and fakellm-tools.js, because it wraps the outermost F.reply. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.programNext || !FakeLLM.codeTalk) return;
  const F = FakeLLM, MAX = 20;
  const textOf = m => String((m && m.content) || '');
  // Context History of the request that is answered right now; 0 when it does not come from the chat screen
  let size = 0;

  /* ---------- the words on the chat screen ---------- */
  const IN = '(?: (?:in|of|for) (?:(?:the|a|this) )?(?:chat(?: (?:screen|page|settings|of (?:the )?(?:sap )?ai launchpad))?|(?:sap )?(?:ai )?launchpad|generative ai hub))?';
  const WORDS = [
    ['(?:chat )?context histor(?:y|ies)(?: settings?| sliders?)?', 'Context History', 'Context History is a setting of the **Chat** in SAP AI Launchpad: how many of the newest messages go to the model with each request, from 1 to 20. A model keeps nothing between two requests, so it knows only these messages. With 5 it sees your new message and the four before it, that is two questions with their answers. A program or a picture above them is gone for the model, although you still see it on the screen.', 'Before many questions about one program: **Configure** next to the model name, tab **Chat Context**, slider to 20, **Save**. Each message then costs more input tokens.'],
    ['chat contexts?', 'Chat Context', 'The chat context goes to the model with every message, in addition to what you type: messages that you write once, with the role user, assistant or system (rules, for example, or two samples of a good answer), the values of their variables, and the number of earlier messages (Context History). It counts for the whole chat and costs tokens each time.', '**Configure** next to the model name, tab **Chat Context**, a message with the role System: "Answer in two sentences and in simple words."'],
    ['streaming responses?', 'Streaming Response', 'With this switch the chat shows an answer piece by piece, while the model writes it. The answer is not ready earlier, but the first words appear at once. Without it the whole answer appears at the end. For a model that cannot stream the switch is grey.', '**Configure** next to the model name, tab **Model Settings**.'],
    ['(?:chat |request )?message sizes?', 'Message Size', 'The number below the message field says how large the next request is: your message, the attached files, the chat context and the messages that Context History keeps. The limit is 5.00 MB, and 2.50 MB for the chat context alone. A picture or a PDF file counts about a third more than on your disk, because it travels as Base64 text.', 'Too large? Remove a file, or lower Context History.'],
    ['variable definitions?(?: tables?)?', 'Variable Definitions', 'This table lists the placeholders of a prompt, written as `{{?name}}`. The **Current Value** is used for the next request. Where it is empty, the **Default Value** counts. So one prompt serves for many cases.', '`Summarize {{?text}} in {{?language}}` with the default value English for `language`.'],
    ['generic disclaimers?|disclaimer messages?', 'Disclaimer', 'The notice above the **Chat** and the **Prompt Editor**, for example "Do not send personal data to any model". An administrator writes it in SAP AI Launchpad under **Generative AI Hub › Administration**, tab **Disclaimer Message**, and switches it on there. All users of the tenant see it.', ''],
    ['select templates?(?: buttons?)?', 'Select Template', 'This button takes the messages of a saved prompt into the chat, together with its variables. Then every message of the chat follows this prompt, for example "You are an HR assistant, answer in {{?language}}". Templates come from the **Prompt Editor** and stand in **Prompt Management**.', '**Configure** next to the model name, tab **Chat Context**, **Select Template**, pick one, fill its variables, **Save**.'],
    ['use in chat(?: buttons?)?', 'Use in Chat', 'This button on the card of a model opens the chat with this model. A chat that you have begun goes on, and a line shows the change. When the old model reads pictures or PDF files and the new one does not, a new chat starts.', '**Model Library**, open a model, **Use in Chat**.'],
    ['current values?(?: and (?:the )?default values?)?|default values?(?: and (?:the )?current values?)?(?: of (?:a |the )?(?:prompt )?variables?)?|current values? and (?:the )?default values? of (?:a |the )?(?:prompt )?variables?', 'Current Value and Default Value', 'Both belong to a placeholder such as `{{?language}}` in a prompt. The **Default Value** is saved with the prompt and counts whenever nobody gives another one. The **Current Value** is what you try out right now.', 'Default Value `English`, Current Value `German`: this time the answer comes in German, and without your entry it is English.'],
    ['(?:the )?memory (?:in|of|for|with) (?:langchain|langgraph)|(?:langchain|langgraph)(?:\'s)? memory|chat ?bot memory|conversation(?:al)? (?:buffer )?memory|conversationbuffermemory', 'Memory in LangChain and LangGraph', 'A model keeps nothing between two calls, so the program must hand over the conversation. LangGraph and the agents of LangChain do this with a **checkpointer**: it stores the messages under a `thread_id`, and each call with the same ID knows the earlier ones. Facts that must outlive a conversation belong into a store or into your own database. Classes such as `ConversationBufferMemory` come from older versions of LangChain.', '`agent = create_agent(model, tools, checkpointer=InMemorySaver())`, then `agent.invoke(messages, {"configurable": {"thread_id": "42"}})`'],
    ['model settings?|chat settings?', 'Chat settings', 'The gear next to the model name (**Configure**) opens two tabs. **Model Settings**: the model, its parameters (for example the maximum number of tokens, the temperature or the reasoning effort, each model has its own) and **Streaming Response**. **Chat Context**: how many earlier messages go along (**Context History**), messages that go to the model every time, and their variables.', ''],
    ['(?:conversation|chat|message) histor(?:y|ies)', 'Chat history', 'The chat history is the list of all messages of a conversation. A model keeps nothing by itself, so the app sends the history again with each request. That is why a long chat costs more with every message, and why the oldest messages must be left out or summed up at some point.', 'Chat of SAP AI Launchpad: the setting Context History. Orchestration service: `history` in Python, `messagesHistory` in JavaScript.'],
  ];
  F.TERMS.unshift(...WORDS.map(([words, title, text, example]) => [new RegExp(`^(?:${words})${IN}$`), title, text, '', example, true]));
  if (F.VS) F.VS.unshift([/^(?:the )?(?:chat )?context history$/, /^(?:the )?context windows?(?: of (?:a|the) model)?$/, 'Context History', 'Context window', ['What it is|a setting of the chat: how many of the newest messages are sent|a limit of the model: how much text it can take in at once', 'Counted in|messages, 1 to 20|tokens, for example 128,000 or 1 million', 'Who decides|you, under **Configure › Chat Context**|the maker of the model', 'When it is too small|the model forgets what stands further above|the request fails with an error about too many tokens'], 'the model forgets your program or your picture: raise it', 'you want to send long documents: pick a model with a large one']);

  /* ---------- questions about the chat itself ---------- */
  const clean = raw => String(raw || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase().replace(/^(?:(?:and|ok(?:ay)?|so|then|now|but|please|hi|hello|hey|sorry|hm+|oh)\b[\s,.!:]*(?=\S))+/, '').replace(/(?:[?!.\s]|,? please)+$/, '');
  const WAYS = 'Raise the setting: **Configure** next to the model name, tab **Chat Context**, slider **Context History**, **Save**. Each message then costs more tokens, because the older ones are sent again every time.';
  const now = () => (!size ? ' (1 to 20)' : size === 1 ? '. It is 1 at the moment, so I get only your new message' : `. It is ${size} at the moment, so I get your new message and the ${size - 1} before it`);
  const forgets = () => `A model keeps nothing between two messages. The chat sends the newest ones again with each request, and I know only these. How many that are says the setting **Context History**${now()}.\n\nTwo ways to go on:\n\n- Paste what you need once more, together with your question.\n- ${WAYS}`;
  const raise = () => `1. Choose **Configure**, the gear next to the model name.\n2. Open the tab **Chat Context**.\n3. Move the slider **Context History**: 1 to 20 messages${size ? `, at the moment ${size}` : ''}.\n4. **Save**.\n\nIt counts from your next message on. A high number costs more tokens with each message. When an error says that there are too many tokens, lower it.`;
  const memory = () => `${F.errorAlone ? F.errorAlone('The model forgets the conversation', []) : ''}\n\n*Ask "Show me a chatbot with memory in Python" for a complete program with SAP's models.*`.trim();
  const reads = kind => { const m = typeof MODELS === 'undefined' ? [] : MODELS.filter(x => !x.old && x.inputs.includes(kind)); return ['gpt-5.4', 'gemini-3.5-flash', 'anthropic--claude-4.6-sonnet'].map(id => m.find(x => x.id === id)).filter(Boolean).map(x => x.label).slice(0, 2); };
  const THING = '(?:my|the|our) (?:\\w+ )?(?:programs?|code|scripts?|functions?|texts?|mails?|e-?mails?|questions?|messages?|pictures?|images?|photos?|files?|tables?|models?|names?|examples?|rules?|instructions?|chats?|conversations?|beginning|start)|what (?:i|we) (?:just )?(?:said|wrote|asked|told|pasted|talked|discussed)|everything|earlier|before|any ?more|older? messages?|things';
  const CHAT = '(?:the|this|my|our|a) (?:whole |long )?(?:chat|conversation)';
  const OBJECT = new RegExp(`\\b(?:${THING})\\b`), HERE = new RegExp(`\\b${CHAT}\\b`), HISTORY = new RegExp(`\\b(?:${CHAT}|chat history)\\b`);
  const REMEMBER = new RegExp(`^(?:do|can|will|did|could) you (?:still |really |also )?(?:remember|recall|know|see|keep) (?:${THING}|anything|something)\\b`);
  const STORED = new RegExp(`^(?:is|are|will|where|how long|does|do)\\b.*\\b(?:${CHAT}|(?:my|the|our) (?:chats|messages|questions))\\b.*\\b(?:saved|stored|kept|stay|stays|there tomorrow|deleted|lost)\\b`);
  const WATCHED = new RegExp(`\\b(?:see|read|access|open|look at)\\b.*\\b(?:${CHAT}|what i (?:write|ask|type)|my (?:messages|questions|prompts))\\b`);
  const SELF = [
    // "Why do you forget my program?", "You forgot what I said"
    [q => (/^(?:why|how come|how is it that)\b/.test(q) && /\b(?:you|(?:the|this|a) chat|chats)\b/.test(q) || /^(?:did you|have you|you|the chat)\b/.test(q)) && (/\bforg[eo]t\w*|\b(?:not|n't|never|no longer|cannot) (?:\w+ )?(?:remember|recall|keep)\b|\blos(?:e|t|es)\b/.test(q) || /\b(?:not|n't|no longer|cannot) (?:\w+ )?(?:know|see|find|have)\b/.test(q) && /\b(?:any ?more|earlier|before)\b|\bstill\b/.test(q)) && OBJECT.test(q), forgets],
    [q => /^(?:do|can|will|did) you (?:still )?(?:know|remember|recall) my name$|^why (?:do|can|did) you not (?:know|remember) my name$|^why (?:don't|can't|didn't) you (?:know|remember) my name$/.test(q), (q, hist) => F.reply('What is my name?', { history: hist, follow: true }).text],
    [q => REMEMBER.test(q) && !/\b(?:capital|formula|rules? of|meaning)\b/.test(q) && !/\b(?:my|the) (?:name|names)\b/.test(q) && !(/\bsee my (?:\w+ )?(?:files?|pictures?|images?|photos?|tables?|names?)\b/.test(q) && !/\bstill\b|\bany ?more\b/.test(q)), forgets],
    [q => /^how (?:long|good|big|large) is your memory|^how far back (?:do|can) you|^how (?:many|much)\b.*\b(?:do|can|will) you (?:still )?(?:remember|keep|see|know)\b(?!.*\bmodels?\b)|^what (?:do|can) you (?:still )?remember|^do you have (?:a|any) memory|^are you able to remember/.test(q), forgets],
    // the setting
    [q => /\b(?:context history|chat context|chat settings)\b/.test(q) && (/^(?:raise|increase|lower|reduce|decrease|change|set|adjust|open)\b/.test(q) || /^(?:how|where)\b.*\b(?:raise|increase|lower|reduce|decrease|change|set|adjust|edit|open|find|configure|see|is|are)\b/.test(q)), raise],
    [q => /\bcontext history\b/.test(q) && /^(?:which|what|how)\b.*\b(?:value|number|high|large|big|many|good|best|recommend\w*|should|choose|take)\b/.test(q), () => 'It depends on the chat:\n\n| Your chat | Context History |\n|---|---|\n| Single questions that have nothing to do with each other | 1 |\n| A question with one or two follow-ups | 5 |\n| Many questions about one program, one text or one picture | 20 |\n\nA higher number costs more tokens with each message, a small one lets the model forget. For a new topic choose **Clear chat history**, then nothing old goes along.'],
    // money
    [q => /\b(?:cost|costs|expensive|dearer|price|tokens|cheaper|money)\b/.test(q) && /\b(?:chats?|conversations?|messages?|history)\b/.test(q) && (/\b(?:long|longer|each|every|more and more|grow\w*|increas\w*|rise|rises|goes up|context history)\b/.test(q)) && !/\b(?:batch|api|program|code|app|joule|users?|month|year|day)\b/.test(q), q => `${/^(?:does|do|is|are|will)\b/.test(q) ? '**Yes.** ' : ''}With each message the chat sends the older ones again, and all of them count as input tokens.\n\nSay every message has 200 tokens. The first request sends 200, the third one 1,000: three questions and the two answers in between. **Context History** puts a lid on it: with 5 it stays at these 1,000, with 1 it is always 200.\n\nWhat helps:\n\n- Choose **Clear chat history** before a new topic.\n- Lower **Context History** when a question does not need the older ones.\n- Ask for short answers. They are sent again, too.`],
    // buttons
    [q => /\b(?:download|export|save|keep)\b/.test(q) && HERE.test(q) && /^(?:how|can|could|where|is it possible|download|export|save)\b/.test(q) && !/\b(?:python|java ?script|code|database|hana|table|joule)\b/.test(q), () => 'Choose **Download** at the top right of the chat. You get a JSON file with the model, its parameters, the chat context and all messages; pictures and PDF files stand in it as Base64 text.\n\nOnly one message: the copy icon next to it. A prompt that you want to use again belongs into the **Prompt Editor**: save it there as a template.'],
    [q => /\b(?:clear|delete|reset|empty|remove|start)\b/.test(q) && (HISTORY.test(q) || /\b(?:a )?new chat\b/.test(q)) && /^(?:how|can|could|where|clear|delete|reset|start|empty|is it possible)\b/.test(q) && !/\b(?:python|java ?script|code|database|hana|table|joule|slack|teams|whatsapp)\b/.test(q) || /^(?:a )?new chat$/.test(q), () => 'Choose **Clear chat history** at the top right of the chat. All messages are gone at once, and the next question starts from zero. The settings of the chat stay.\n\nDo you still need them? Choose **Download** before that. Prompts that you have saved stand in **Prompt Management**; delete them there.'],
    [q => /\b(?:attach|upload|add|send|paste|insert|use)\b/.test(q) && /\b(?:files?|images?|pictures?|photos?|screenshots?|pdfs?|documents?)\b/.test(q) && /\b(?:chat|message|you)\b/.test(q) && /^(?:how|can|could|where|is it possible)\b/.test(q) && !/\b(?:python|java ?script|code|api|joule|grounding|repository|document ai|e-?mail)\b/.test(q), () => `1. Take a model that reads pictures or PDF files${reads('Image').length ? `, for example ${reads('Image').join(' or ')}` : ''}: **Configure › Model Settings**. The model selection has a filter for the input type.\n2. Choose **Add Images or PDFs** in the message field, or paste the file there with Ctrl+V.\n3. Write your question and send it.\n\nThe whole request may have 5.00 MB. For pictures you also need the role \`prompt_media_executor\`. Send no pictures with personal data.`],
    [q => /\b(?:change|switch|choose|select|pick|use|take|set)\b/.test(q) && /\bmodels?\b/.test(q) && /\bchats?\b/.test(q) && /^(?:how|can|could|where|is it possible)\b/.test(q) && !/\b(?:python|java ?script|code|api|joule|temperature|parameters?)\b/.test(q), () => '1. Choose **Configure**, the gear next to the model name, tab **Model Settings**.\n2. Open the value help of the field **Model** and pick a model. Each card shows what the model reads and what it costs.\n3. **Save**. The chat goes on, and a line shows the change.\n\nThe other way: **Model Library**, open a model, **Use in Chat**. When the new model does not read pictures or PDF files, but the old one did, a new chat starts.'],
    [q => /\b(?:settings?|configure|adjust|options?)\b/.test(q) && /\bchats?\b/.test(q) && /^(?:which|what|how|where|can)\b/.test(q) && !/\b(?:joule|python|api)\b/.test(q), () => 'Choose **Configure**, the gear next to the model name.\n\n**Model Settings**\n\n- **Model**: which one answers.\n- **Parameters**: for example the maximum number of tokens, the temperature or the reasoning effort. Each model has its own.\n- **Streaming Response**: shows the answer while it is written.\n\n**Chat Context**\n\n- **Context History**: how many of the newest messages go to the model.\n- **Messages**: texts that go along every time, for example a system message with rules. **Select Template** takes them from a saved prompt.\n- **Variable Definitions**: the values for placeholders such as `{{?language}}`.'],
    [q => /\bsystem (?:message|prompt|role)\b|\brole system\b/.test(q) && /\bchat\b/.test(q) && /^(?:how|where|can|could)\b/.test(q) && !/\b(?:python|java ?script|code|api|program|bot|chatbot)\b/.test(q), () => '1. Choose **Configure**, the gear next to the model name, tab **Chat Context**.\n2. Under **Messages** set the role of the message to **System**, or add another one with **Add Message**.\n3. Write the rule, for example "Answer in at most three sentences. If you do not know it, say so."\n4. **Save**.\n\nThe message goes to the model with every question of this chat, so a long one costs tokens each time.'],
    // where it stays, and who sees it
    [q => STORED.test(q) && !/\b(?:joule|database|hana)\b/.test(q), () => 'Do not use the chat as a store. It is a place to try things out, and **Clear chat history** or a new chat removes everything.\n\n- Keep what you need with **Download** (a JSON file).\n- Save a good prompt as a template in the **Prompt Editor**.\n\nHere in MyBTP the chat stays in this browser, one for each connection and resource group, until you clear it or delete the data of the browser. Attached files are gone after a reload.'],
    [q => /\b(?:others?|other users?|colleagues?|admins?|administrators?|boss|manager|sap|anybody|anyone|somebody|someone|who)\b/.test(q) && WATCHED.test(q) && !/\bjoule\b/.test(q), () => 'Here in MyBTP nobody: the chat stays in your browser, and no model provider gets your text.\n\nIn a real system your text leaves the browser. It goes through the orchestration service to the provider of the model, and logs of your company can hold parts of it. So write no personal data and no secrets into a prompt, and look at the disclaimer above the chat: it says what your company allows.'],
    // programs
    [q => /\b(?:chat ?bots?|bots?|assistants?|my (?:chat|app|program|agent)|a chat)\b/.test(q) && /\b(?:memory|remembers?|forgets?|earlier messages|history|conversation)\b/.test(q) && /^(?:how|what|can|why)\b/.test(q) && !/\b(?:joule|langgraph|langchain|cap|java ?script|java)\b/.test(q) || /^how (?:do|can|would|should) (?:i|you|we)\b.*\b(?:send|keep|pass|give|store|save)\b.*\b(?:earlier|older|previous|last|old) (?:messages?|questions?|turns?)|^how (?:do|can|would|should) (?:i|you|we)\b.*\b(?:keep|store|send|save) the (?:history|conversation)\b/.test(q), memory],
  ];
  // the answers of this file that say what the model no longer sees
  const again = (what, rest = 'together with your question') => [what, `Paste ${what} again, ${rest}`];
  const WHAT = {
    program: again('the program'), query: again('the query'), diagram: again('the diagram', 'together with your wish'), file: again('the file'), pattern: again('the pattern'), command: again('the command'),
    mail: again('the mail', 'together with your wish'), text: again('the text'), table: again('the table'), tables: ['your tables', 'Name the tables and their columns again, together with your question'],
    model: ['your data model', 'Ask for the data model again, then ask your question'], list: ['the list', 'Paste the list again, or ask for a new one'], chat: ['what this is about', 'Ask with one complete sentence that needs no other message'],
  };
  const NOTE = new RegExp(`^I (?:still )?do not see (?:${Object.values(WHAT).map(x => x[0]).join('|')})(?: any more\\.|:) `);
  // these answers and the ones about the setting are talk about the chat, not a part of its topic
  const ASIDE = new RegExp(`${NOTE.source}|^A model keeps nothing between two messages\\. The chat sends|^1\\. Choose \\*\\*Configure\\*\\*, the gear|^Thank you\\. (?:The \\d+ newest messages go|Ask your question again)`);
  const last = l => l.filter(m => m && m.role === 'assistant').pop();
  // a short question right after such an answer
  const afterNote = q => (/^(?:why|why not|why is that|what does (?:that|this) mean|i (?:do not|don't) understand(?: (?:that|this|it))?|explain(?: (?:that|this|it))?)$/.test(q) ? forgets()
    : /^(?:how|where|where is (?:it|that|this)|how do i do (?:that|this|it)|where (?:do|can) i (?:find|change|set) (?:it|that|this(?: setting)?)|show me how|how do i (?:raise|change|increase|set) (?:it|that|this(?: setting)?)|which settings?)$/.test(q) ? raise()
      : /^(?:done|raised|i (?:have )?(?:raised|changed|increased|set) (?:it|that|the setting)(?: to \d+)?|(?:it is|it's|now it is) (?:now )?\d+(?: now)?|i did(?: it| that)?|ok,? done|it is done)$/.test(q) ? `Thank you. ${size > 1 ? `The ${size} newest messages go to the model now. ` : ''}Ask your question again.` : '');
  // "What does Select Template do?", "What is the slider Context History for?"
  const DOES = new RegExp(`^(?:what|which)(?:'s| is| does| do| are)? (?:the )?(?:(?:button|switch|setting|slider|field|tab|table) )?(.+?)(?: (?:do|does|for|good for|mean|used for|setting|button|switch|slider))*${IN}$`), OWN = WORDS.map(([words, title]) => [new RegExp(`^(?:${words})$`), title]);
  const label = q => { const m = DOES.exec(q), t = m && OWN.find(([re]) => re.test(m[1])), row = t && F.TERMS.find(r => r[1] === t[1]); return row ? `## ${row[1]}\n\n${row[2]}${row[4] ? `\n\n**Example:** ${row[4]}` : ''}` : ''; };
  F.chatSelf = (raw, hist = []) => {
    if (hist.length && F.jouleNext(raw, hist)) return ''; // "Is my data safe?" in a chat about Joule asks about Joule
    const t = String(raw || ''); if (!t.trim() || t.length > 160 || /\n|```/.test(t)) return ''; const q = clean(t); const n = last(hist);
    if (n && ASIDE.test(textOf(n))) { const a = afterNote(q); if (a) return a; }
    const e = SELF.find(([ok]) => ok(q)); return e ? e[1](q, hist) : label(q);
  };
  const talk = F.codeTalk; F.codeTalk = (raw, hist) => F.chatSelf(raw, hist) || talk(raw, hist);

  /* ---------- a question about a message that the model no longer gets ---------- */
  // answers that show: the model does not know what the question is about
  const LOST = new RegExp(`^(?:Hi! )?(?:${[
    "I do not see|I don't see|I see (?:only|no )|I see the (?:code|model|query|text|program|file)\\b[^.]*?, but|I do not know your tables|I know what \\*\\*|I cannot run code, I only read it",
    'Sure\\. (?:Paste|Send|Who|What)|With pleasure\\. About what|Show me the (?:program|query)|Here is a starting point|I can only answer half',
    '(?:Feedback on|From|Missing in|An example of|A checklist for) what\\?|For which of the two\\?|What is it about\\? Paste|What should I add|My last answer was complete\\. What|Which one\\? Copy the exact',
    'Only one entry is left|(?:My|The) list has only|The practice model translates|\\*\\*[^*]+\\*\\* is more than my rules can do|I checked the code for typical mistakes|The text does not say',
    'Here is the code with comments:\\s*```\\w*\\n(?:pip|npm|cf|cds) ',
  ].join('|')})`);
  const blindly = t => F.weakAnswer(t) || LOST.test(t);
  // "Write a reply", "Give me a headline": to what?
  const REPLY = /^(?:please )?(?:write|draft|create|make|give me|prepare) (?:me )?(?:an? |the |some )?(?:\w+ )?(?:reply|answer|response|invitation|reminder|headline|title|summary|teaser|tweet|checklist|quiz|faq|flashcards?)(?: (?:for|to|about|from) (?:it|this|that|them))?[.!]?$/i;
  // the question names the thing itself
  const NAMES = {
    program: 'program|code|script|function|class|handler|report', query: 'query|statement|code', diagram: 'diagram|chart', file: 'file', pattern: 'pattern|expression', command: 'command|call', mail: 'mail|e-?mail|message',
    text: 'text|article|notes', table: 'table|rows|columns', tables: 'tables?', model: '(?:data )?model|entity|entities', list: 'list|entries|points',
  };
  const named = (kind, q) => !!NAMES[kind] && new RegExp(`\\b(?:the|this|that|my|your) (?:\\w+ )?(?:${NAMES[kind]})\\b`, 'i').test(q);
  // words that point to something in the chat, and wishes that need the words of an older message
  const POINTS = /^(?:and|now|but|also|(?:what|how) about)\b|\b(?:instead|as well|too|again)[.!?]?$|\b(?:it|its|this|that|these|those|they|them|here|the (?:program|code|script|function|line|loop|variable|mail|text|model|tables?|service|query|answer|result|first|second|third|last|other|same|whole)(?: one)?)\b|\blines? \d/i;
  const CHANGES = new RegExp(`^(?:(?:please|now|and|then|ok),? )*(?:${[
    'put|sort|order|rank|shorten|shorter|longer|summari[sz]e|translate|rewrite|rephrase|turn|convert|remove|delete|swap|rename|replace|group|list|keep|drop|merge|split|expand|extend|draw|make (?:it|them|that|this)',
    'explain (?:number|point|step|line)|more about (?:number|point|step)|what about number|i like (?:number|the)|(?:step|number) \\d|the (?:top|best|first|last|other|worst)|only|without|with sample',
    'more formal|more friendly|friendlier|as (?:an?|json|xml|csv|yaml|html|markdown|bullet|flash)|into|in (?:simple|one|two|three|\\d|plain|short|other)',
  ].join('|')})\\b`, 'i');
  const WISH = /^(?:(?:please|now|and|then|ok),? )*(?:use|add|set|change|take|wrap|handle|increase|reduce|limit|log|catch|check|validate|run|fix|improve|refactor|comment|document|stream|cache|mask|store|save|return|print)\b/i, CODELIKE = /^(?:program|query|file|model|pattern|diagram)$/;
  const quietly = f => { const K = F.sdk || {}, was = K.quiet; K.quiet = true; try { return f(); } finally { K.quiet = was; } };
  // such an answer and its question are no part of the conversation: after it the chat goes on where it was
  const rid = l => { const out = []; (l || []).forEach(m => { if (m && m.role === 'assistant' && ASIDE.test(textOf(m)) && out.length && out[out.length - 1].role === 'user') out.pop(); else out.push(m); }); return out; };

  // the words of a text without the everyday ones; plural and singular count as the same
  const COMMON = new Set(('the and for are was were has have had not but you your with this that these those from into over then than when where what which who whom how why can could may might must shall should will would does did done one two its his her their them'
    + ' they our out off too also only just more most less least very much many some any all each every both same other another such like yes no here there ask say says said text answer question questions example want need').split(' '));
  const KEYWORDS = new Set(('select from where group order having count sum avg min max round year month day join left inner outer as and not null between distinct case when then else end insert into values update set delete create table view primary key integer nvarchar decimal'
    + ' date with over partition row_number limit desc asc current_date add_days add_years add_months references default data type loop endloop write report inline class method endmethod endclass definition implementation public section interfaces final endif descending ascending'
    + ' import const let var function return await async def print true false none self for while new string uuid entity namespace using service projection managed cuid association composition many').split(' '));
  const TOKEN = /[A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß-]{2,}|\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?/g;
  const tokens = t => String(t).match(TOKEN) || [], isNumber = w => /^\d/.test(w);
  const stem = w => w.toLowerCase().replace(/ies$/, 'y').replace(/(?:'s|es|s)$/, '').replace(/(\d),(?=\d{3})/g, '$1');
  const words = t => new Set(tokens(t).filter(w => !COMMON.has(w.toLowerCase())).map(stem));
  const flat = t => ` ${String(t).toLowerCase().replace(/(\d)[.,](?=\d)/g, '$1').replace(/[^a-zäöüß0-9_]+/g, ' ').trim()} `;
  // the code of a message, without commands for a terminal, and the rest of it
  const BLOCK = /(`{3,})([\w-]*)[^\n]*\n([\s\S]*?)\n[ \t]*\1/g, SHELL = /^(?:bash|sh|shell|powershell|console|cmd)$/i;
  const codeIn = t => [...String(t).matchAll(BLOCK)].filter(m => !SHELL.test(m[2])).map(m => m[3]).join('\n');
  // did the person paste something: a text, a table, a program, the names of tables?
  const TABLES = /\b\w+ ?\(\w+(?:, \w+)+\)/;
  const pasted = t => /\n/.test(t) || t.length > 160 || TABLES.test(t) || /["“][^"“”]*(?:\s[^"“”\s]+){4,}["”]/.test(t) || t.length > 100 && /[.:] ?["“]?[A-Z][^.]+\.\s[A-Z]/.test(t);

  // where the thing stands that the answer needs: the shortest end of the chat with which the answer comes out
  const anchorOf = (all, from, comes) => {
    let bad = from, step = 2; while (from + step < all.length && !comes(all.slice(-(from + step)))) { bad = from + step; step *= 2; }
    let good = Math.min(all.length, from + step); while (good - bad > 2) { const mid = bad + 2 * Math.floor((good - bad) / 4); if (comes(all.slice(-mid))) good = mid; else bad = mid; }
    return all.length - good;
  };
  // Is everything that this answer needs still to be seen? A topic is seen in the answers about it. What came from a text, a table or a program must stand there word for word.
  const visible = (f, q, see, old, first) => {
    const W = words(see), O = words(old), gone = w => { const s = stem(w); return O.has(s) && !W.has(s); };
    const thing = pasted(first.q) || !!codeIn(first.a) || /^\*\*Subject:/.test(first.a), code = codeIn(f);
    const from = /^\s*(\d+)\. /m.exec(f); if (from && +from[1] > 1 && !new RegExp(`(?:^|\\s)${+from[1] - 1}\\. `).test(see)) return false;
    if (code) {
      const names = [...new Set(tokens(code).filter(w => !isNumber(w) && !KEYWORDS.has(w.toLowerCase())))], lost = names.filter(gone);
      const most = /\b(?:SELECT\b[\s\S]*?\bFROM|UPDATE \w+\s+SET|INSERT INTO|DELETE FROM)\b/.test(code) ? 1 : 3; return lost.length <= most && !(lost.length && names.length - lost.length < 3);
    }
    if (!thing && !CHANGES.test(q)) return true;
    // five words in a row that only the older messages have
    const prose = String(f).replace(BLOCK, '\n'), p = flat(prose).trim().split(' '), now = flat(see), before = flat(old);
    for (let i = 0; i + 5 <= p.length; i++) { const five = ` ${p.slice(i, i + 5).join(' ')} `; if (before.includes(five) && !now.includes(five)) return false; }
    if (!thing) return true;
    if (tokens(prose).some(w => isNumber(w) && w.length > 1 && gone(w))) return false;
    if (/^(?:So you use it|How to run it)/.test(f)) return true;
    const mine = [...words(f)]; return mine.length < 8 ? !mine.some(t => O.has(t) && !W.has(t)) : mine.filter(t => W.has(t)).length >= 0.6 * mine.length;
  };
  // the name of the thing for the note
  const LANGS = { sql: 'query', cds: 'model', mermaid: 'diagram', dockerfile: 'file', yaml: 'file', json: 'file', text: 'file', xml: 'file', ini: 'file', bash: 'command' };
  const kindOf = ({ q, a }, wish, all) => {
    try { if (F.modelAgain && F.modelAgain(wish, all)) return 'model'; } catch (e) { /* no data model in this chat */ }
    const { code } = (F.splitCode && F.splitCode(q)) || {}; if (code && code.length > 30 && !TABLES.test(q)) { if (/^\s*REPORT \w+\s*\.|\bEND(?:LOOP|SELECT|METHOD|FORM)\b|^\s*DATA[:(]|\bCALL FUNCTION '/m.test(code)) return 'program'; const k = F.codeKind(code); return k === 'sql' ? 'query' : k === 'cds' ? 'model' : 'program'; }
    if (/^\s*\|.*\|\s*$/m.test(q) || /(?:^|\n)[^\n,;]+([,;])[^\n]*(?:\n[^\n,;]+\1[^\n]*){2}/.test(q)) return 'table'; if (/\b(?:hi|dear|hello)\b[^.!?]{0,40},|\bmail\b/i.test(q) && pasted(q)) return 'mail'; if (TABLES.test(q)) return 'tables';
    if (pasted(q)) return 'text'; if (/^\*\*Subject:/.test(a)) return 'mail'; if (/\b(?:regular expression|regex)\b/i.test(q) || /^[^\n]*\b(?:regular expression|pattern)\b/i.test(a)) return 'pattern';
    const m = /```(\w+)/.exec(a); if (m) return LANGS[m[1].toLowerCase()] || 'program'; return (a.match(/^\s*(?:\d+\.|-|\| *\d+ *\|) /gm) || []).length > 2 && (CHANGES.test(wish) || /^(?:another|more)\b/i.test(wish)) ? 'list' : 'chat';
  };
  const note = (kind, n, need, twice) => {
    const [what, paste] = WHAT[kind], some = n === 1 ? 'only your new message goes' : `only the ${n} newest messages go`, up = n < MAX && need < MAX;
    if (twice) return `I still do not see ${what}: **Context History** is set to ${n}. ${paste}${up ? ', or raise the setting under **Configure › Chat Context**' : ''}.`;
    return `I do not see ${what} any more. ${kind === 'chat' ? 'The message that it belongs to is an older one' : 'It stands in an older message'}, and **Context History** is set to ${n}: ${some} to the model.\n\n${up ? `Two ways to go on:\n\n- ${paste}.\n- ${WAYS}` : `${paste}. The setting cannot be raised far enough, ${MAX} messages are the most.`}`;
  };
  // which thing did this note name?
  const whichOf = m => Object.keys(WHAT).find(k => textOf(m).includes(` see ${WHAT[k][0]}`)) || 'chat';
  const inner = F.reply;
  F.reply = function (prompt, opt = {}) {
    const raw = String(prompt || ''), hist = rid(opt.history), older = rid(opt.older).slice(-80);
    // the rules inside call F.reply, too: these calls get no older messages, and so they come back at once
    const o = Object.assign({}, opt, { history: hist, older: [] });
    const was = [size, F.windowCut]; size = +opt.size || size; F.windowCut = older.length > 0 || !!F.windowCut;
    try {
      const said = last(opt.history || []), twice = !!said && NOTE.test(textOf(said));
      if (said && ASIDE.test(textOf(said)) && !opt.grounded) { const a = F.chatSelf(raw, opt.history); if (a) return { text: a, promptTokens: Math.max(8, Math.round(raw.length / 4)), responseTokens: Math.round(a.length / 4) }; }
      const r = inner(prompt, o); const sys = String(opt.system || '');
      if (!older.length || !r || !r.text || r.refused || opt.grounded || (opt.files || []).length || !raw.trim() || raw.length > 400 || /```/.test(raw) || /\bjson\b/i.test(sys) || F.scopeOf(sys) || /context history/i.test(r.text)) return r;
      const send = text => Object.assign({}, r, { text, responseTokens: Math.max(1, Math.round(text.length / 4)) }), n = size || hist.length + 1;
      if (/^Your first message in this chat was:/.test(r.text)) return send(`${r.text.replace('Your first message in this chat was:', 'The first message that I see is:')}\n\nThere are older ones, but **Context History** is set to ${n}, so I do not get them.`);
      // a wish or a question that needs something from before
      const points = POINTS.test(raw) || CHANGES.test(raw) || REPLY.test(raw);
      // what would the answer be with all messages, and what without any?
      const all = [...older, ...hist], ask = l => String((inner(prompt, Object.assign({}, o, { history: l })) || {}).text || ''); F.windowCut = false; const full = quietly(() => ask(all));
      const silent = /^The text does not say/.test(full); if (twice && CHANGES.test(raw) && full === r.text) return send(note(whichOf(said), n, 0, true)); if (!full || full === r.text || !silent && blindly(full) || full.includes(r.text.slice(0, 160))) return twice && blindly(r.text) && (points || raw.trim().split(/\s+/).length < 6) ? send(note(whichOf(said), n, 0, true)) : r;
      const blind = blindly(r.text) || /^## /.test(r.text) && /```/.test(full) && !/^## /.test(full) && !F.isQuestion(raw);
      // a joke or a coin gives another answer each time
      F.windowCut = true; if (!blind && quietly(() => ask(hist)) !== r.text) return r; F.windowCut = false;
      const at = quietly(() => anchorOf(all, hist.length, l => ask(l) === full)), first = { q: textOf(all[at]), a: textOf(all[at + 1]) }, textsOf = l => l.map(textOf).join('\n');
      // all that it needs stands in the newest messages, too
      if (!silent && visible(full, raw, `${textsOf(hist)}\n${raw}`, textsOf(older), first)) return send(/```/.test(full) ? ask(all) : full);
      const kind = quietly(() => kindOf(first, raw, all)), sure = blind || named(kind, raw) || twice && CHANGES.test(raw), alone = sure ? '' : quietly(() => ask([])); if (!sure && alone !== r.text) return r;
      // the message itself, all after it, the new question, and this answer with its question
      const need = all.length - at + 3;
      // a good answer to a question that stands for itself: only a hint
      if (!sure && !points && !(CODELIKE.test(kind) && WISH.test(raw))) return kind === 'chat' || !F.isQuestion(raw) && !/^(?:tables|model)$/.test(kind) ? r : send(`${r.text}\n\n*If you mean ${WHAT[kind][0]} further above: I do not see ${/^your tables|s$/.test(WHAT[kind][0]) ? 'them' : 'it'} any more (Context History: ${n}).*`);
      return send(note(kind, n, need, twice));
    } finally { [size, F.windowCut] = was; }
  };
})();
