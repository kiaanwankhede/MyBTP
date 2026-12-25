/* Wishes that do not fit a program: one clear sentence why, and what works instead. "Stream the answer" for a program
   without a model, "Add a login" for a script on the own computer, "Use orders.csv instead" for a program that reads no
   file. Asked last, after all rules that can change the program (js/fakellm-code-change.js, js/fakellm-code-more.js). */
(() => {
  const F = FakeLLM, X = F.programKit, M = F.moreKit;
  const { tick, and, cap } = F.codeKit, { onlyFunctions, routesOf, filesOf, insideOf, paramsOf, mainFn, esc } = X;
  const { re, small, ownFns } = M, { fileIn, single } = F.partsKit;

  /* ---------- what kind of program is it? ---------- */
  const py = p => p.lang === 'python', java = p => p.rd.lang === 'java', has = (p, r) => r.test(p.code);
  const isCap = p => has(p, /\bcds\.(?:service|ApplicationService|connect)\b|\b(?:srv|this)\.(?:on|before|after)\(\s*["'](?:READ|CREATE|UPDATE|DELETE)["']/);
  const isUi5 = p => has(p, /\bsap\.ui\.define\b/), isSpring = p => has(p, /@(?:Rest)?Controller\b|@(?:Get|Post|Request)Mapping\b/);
  const isBrowser = p => !py(p) && has(p, /\bdocument\.|\bwindow\.|\baddEventListener\(/), plainServer = p => has(p, /\bcreateServer\(/);
  // a program that only moves a table to SAP HANA trains no model
  const kindOf = p => { const k = X.kindOf(p); return k === 'ml' && !has(p, /\.fit\(/) ? 'db' : k; };
  const kinds = p => [isCap(p) && 'cap', isUi5(p) && 'ui5', isSpring(p) && 'spring', java(p) && 'java', isBrowser(p) && 'browser', kindOf(p), onlyFunctions(p) && 'fn', py(p) ? 'py' : 'js', 'all'].filter(Boolean);
  // the first text of the table that belongs to the program: { cap: …, web: …, all: … }
  const pick = (p, table) => {
    for (const k of kinds(p)) { const x = table[k], t = typeof x === 'function' ? x(p) : x; if (t) return t; }
    return '';
  };
  const what = p => {
    const k = kindOf(p), fns = ownFns(p), cls = p.rd.C.cls;
    if (isCap(p)) return 'This CAP service'; if (isUi5(p)) return 'This UI5 controller'; if (k === 'web') return 'This web service'; if (k === 'mcp') return 'This MCP server';
    if (k === 'page') return 'This Streamlit page'; if (k === 'test') return 'This test'; if (java(p)) return 'This Java class'; if (isBrowser(p)) return 'This script of a web page';
    if (onlyFunctions(p)) return cls.length ? `The class ${tick(cls[0])}` : fns.length === 1 ? `The function ${tick(fns[0])}` : 'This file with functions';
    return 'This program';
  };
  const code = (p, t, tag) => `\n\n${X.fence(tag || p.tag, t)}`;
  const lineOf = (p, r) => { const x = p.rd.rows.find(y => r.test(y.t)); return x ? x.a : 0; };
  const language = p => (java(p) ? 'Java' : py(p) ? 'Python' : 'JavaScript');
  const says = (...l) => l.filter(Boolean).join(' ');

  /* ---------- the model of the program ---------- */
  // a model, a client or a function that the program uses, but that is made somewhere else
  const lost = p => { const l = F.codeNames(p); return ((l && l.lost) || []).map(x => x.n).find(n => /^(?:llm\w*|model|client|chain|agent|service|ask|embed\w*|embeddings?|retriever)$/i.test(n)) || ''; };
  // 'text', 'vector', 'ml', 'mcp', 'test', 'elsewhere', or '' for a program without a model
  const brain = p => {
    const k = kindOf(p), n = lost(p); if (['mcp', 'test', 'ml'].includes(k)) return k;
    if (/^(?:embed\w*|embeddings?|retriever)$/i.test(n)) return 'vector'; if (n) return 'elsewhere';
    if (has(p, /\.(?:chatCompletion|a?invoke|generate_content)\(|\b(?:completions|messages|responses)\.create\(|\bservice\.a?run\(/) && k !== 'embed') return 'text';
    return k === 'embed' || has(p, /[Ee]mbed|COSINE_SIMILARITY|REAL_VECTOR/) ? 'vector' : ['llm', 'rag', 'agent'].includes(k) ? 'text' : '';
  };
  const none = p => `${what(p)} calls no model`;
  const offer = p => `Ask for "a call of a model in ${language(p)}", then you get a program that does it.`;
  // the line that makes the model, with one setting
  const madeWith = (p, n, model, setting) => {
    const [k, v] = setting || []; if (!py(p)) return `const client = new OrchestrationClient({\n  promptTemplating: {\n    model: { name: '${model}'${k ? `, params: { ${k}: ${v} }` : ''} },\n    prompt: { template: [{ role: 'user', content: '{{?question}}' }] }\n  }\n});`;
    if (/^service$/i.test(n)) return `llm = LLM(name="${model}"${k ? `, parameters={"${k}": ${v}}` : ''})`;
    const make = `init_llm("${model}"${k ? `, ${k}=${v}` : ''})`; return /_with_tools$/.test(n) ? `llm = ${make}\n${n} = llm.bind_tools(tools)` : /^ask$/.test(n) ? `llm = ${make}\n\n\ndef ask(prompt):\n    ${has(p, /write_stream\(\s*ask/) ? 'for piece in llm.stream(prompt):\n        yield piece.content' : 'return llm.invoke(prompt).content'}` : `${/^llm|^model$/.test(n) ? n : 'llm'} = ${make}`;
  };
  const elsewhere = (p, thing, model, setting) => {
    const n = lost(p); if (n === 'client' && py(p)) return `The program uses ${tick(n)}, but the line that makes it is not in the code that you pasted. ${cap(thing)} belongs into the call itself, beside \`messages=\`.`;
    return `${n === 'ask' ? 'The model is called in the function `ask`, and this function is' : `The program uses ${tick(n)}, but the line that makes it is`} not in the code that you pasted. ${cap(thing)} belongs there, for example:${code(p, madeWith(p, n, model, setting))}`;
  };
  // values that stand in the program and can be changed: [{ n: 'test_size', v: '0.2', a: 6 }]
  const VALUE = /(?<![\w.$?"'{(])(\w+)\s*[=:]\s*(-?\d[\d_.]*|"[^"{}]{1,30}"|'[^'{}]{1,30}')(?=\s*(?:[,)}\]]|$))|(?<=[({,]\s*)(\w+)\s*[=:]\s*(-?\d[\d_.]*|"[^"{}]{1,30}"|'[^'{}]{1,30}')(?=\s*(?:[,)}\]]|$))/g;
  const NOVALUE = /^(?:role|type|content|description|name|method|encoding|mode|status|status_code|address|user|userkey|password|host|port|url|kind|case|default|accept|error|message|detail|media_type|mimetype|grant_type|transport|stream_mode|schema|key|label|id|id_column|table_name|start|high|low|scenario_id|total|sum|word|text|question|prompt|title|sheet_name|func)$/i;
  const values = p => {
    const out = []; p.rd.rows.forEach(r => {
      if (r.imports || r.note || /=\s*\[\s*\{/.test(r.t)) return;
      [...r.t.matchAll(VALUE)].forEach(m => { const n = m[1] || m[3], v = m[2] || m[4]; if (!NOVALUE.test(n) && !/^0(?:\.0+)?$/.test(v) && !out.some(x => x.n === n)) out.push({ n, v, a: r.a }); });
    });
    return out.slice(0, 4);
  };
  const canChange = p => { const l = values(p); return l.length ? `What stands in the program and can be changed: ${and(l.map(x => `${tick(`${x.n}${py(p) ? '=' : ': '}${x.v}`)} (line ${x.a})`))}.` : ''; };

  /* ---------- streaming ---------- */
  const noStream = (q, p) => {
    const b = brain(p); if (b === 'text' && !isCap(p) && kindOf(p) !== 'agent') return '';
    if (b === 'vector' && !has(p, /\bSELECT\b/)) return 'A model for vectors gives its whole list of numbers back at once, so there is nothing to stream. Streaming belongs to the model that writes an answer from the texts that were found.';
    return pick(p, {
      cap: () => (b ? `An action of CAP gives its answer back as a whole. A chat page that shows the words as they come needs a normal route beside the service, in \`server.js\`:${code(p, "const cds = require('@sap/cds');\n\ncds.on('bootstrap', (app) => {\n  app.post('/chat', require('express').json(), async (req, res) => {\n    const response = await client.stream({ placeholderValues: { question: req.body.question } });\n    res.type('text/plain');\n    for await (const piece of response.stream.toContentStream()) res.write(piece);\n    res.end();\n  });\n});", 'js')}\n\nThis route stands outside of the rules of CAP. So it must check itself who may call it.` : ''),
      page: () => (has(p, /write_stream/) ? `The page shows the answer in pieces already: \`st.write_stream\` in line ${lineOf(p, /write_stream/)}. For that, \`ask\` must hand over the pieces with \`yield\`:${code(p, 'def ask(prompt):\n    for piece in llm.stream(prompt):\n        yield piece.content')}` : ''),
      agent: () => (has(p, /\bmessages\.create\(/) ? `The model is called in two places here, so a function of its own is the best way. It prints the pieces, and it gives back the whole answer for the loop:${code(p, 'def ask(messages):\n    with client.messages.stream(\n        model="claude-sonnet-4-5", max_tokens=1024, tools=tools, messages=messages\n    ) as stream:\n        for piece in stream.text_stream:\n            print(piece, end="", flush=True)\n        return stream.get_final_message()')}\n\nThen write \`response = ask(messages)\` in both places, and leave the last \`print\` out.` : ''),
      test: 'A test waits for the whole result and compares it, so there is nothing to stream here. The test of a function that streams joins the pieces first: `"".join(ask("Hello"))`.',
      mcp: 'A tool of an MCP server gives its result back as a whole. When it takes long, it can say how far it is: with the parameter `ctx: Context` and `await ctx.report_progress(3, 10)`.\n\nThe model that writes the answer runs in the client, and the client streams it.',
      spring: () => `${none(p)}, so there is no answer that could come word by word. A long list can leave the service in pieces, though: the type \`StreamingResponseBody\` of Spring writes the answer part by part.`,
      db: () => (py(p) && has(p, /\bcursor\b|\bcur\b/) ? `${none(p)}, so there is no answer that could come word by word. Many rows can come in pieces, though: \`cursor.fetchmany(1000)\` brings the next 1,000, and an empty list says that there are no more.` : ''),
      ml: () => says('Nobody writes a text here, so there is nothing to stream: the program trains a model with a table.', has(p, /sklearn/) && 'With `verbose=1` the training shows how far it is.'),
      http: () => `${none(p)}, so there is no answer that could come word by word. A large file from an address can come in pieces, though:${code(p, py(p) ? 'with requests.get(url, stream=True, timeout=10) as response:\n    for part in response.iter_content(8192):\n        file.write(part)' : 'for await (const part of response.body) {\n  console.log(part.length, \'bytes\');\n}')}`,
      table: () => (has(p, /read_csv\(/) ? `${none(p)}, so there is no answer that could come word by word. A very large table can be read in pieces, though:${code(p, `for part in pd.read_csv("${filesOf(p)[0] || 'data.csv'}", chunksize=10_000):\n    print(len(part))`)}` : ''),
      file: () => `${none(p)}, so there is no answer that could come word by word. ${has(p, /json\.load\(/) ? 'And a JSON file is always read as a whole. For very large data write one object into each line (JSON Lines), then the program can read line by line: `for line in f: order = json.loads(line)`.' : has(p, /\.read\(\)|read_text\(/) ? 'A very large file can be read line by line, though: `for line in f:` instead of `f.read()`.' : 'The file comes line by line already, so its size does not matter.'}`,
      web: () => `${none(p)}, so there is no answer that could come word by word. A long list can leave the service in pieces, though: ${has(p, /FastAPI/) ? '`StreamingResponse(rows(), media_type="text/csv")`, where `rows` is a function with `yield`' : has(p, /Flask/) ? '`Response(rows(), mimetype="text/csv")`, where `rows` is a function with `yield`' : '`res.write(part)` sends a part at once, and `res.end()` closes the answer'}.`,
      all: () => `${none(p)}, so there is no answer that could come word by word. Ask for "a call of a model in ${language(p)} with streaming", then you see how it looks.`,
    });
  };

  /* ---------- settings of a model, another model ---------- */
  const SETTING = /\b(temperature|creativity|top[_ ]?p|max(?:imum)?[_ ](?:completion[_ ]|output[_ ])?tokens|reasoning[_ ]effort|seed|system (?:message|prompt|rule))\b/;
  const noSetting = (q, p) => {
    const m = SETTING.exec(q); if (!m) return ''; const s = /^system/.test(m[1]) ? 'system message' : /^creat/.test(m[1]) ? 'temperature' : /^max/.test(m[1]) ? 'max_tokens' : m[1].replace(/[ _]/g, '_').replace(/^topp$/, 'top_p');
    const v = (/-?\d[\d.]*/.exec(q.replace(/top[_ ]?p/, '')) || [])[0] || (/\b(none|minimal|low|medium|high)\b/.exec(q) || [])[1], b = brain(p), word = s === 'system message' ? s : tick(s);
    const value = v ? (/^[a-z]/.test(v) ? (py(p) ? `"${v}"` : `'${v}'`) : v) : { temperature: '0.2', top_p: '0.9', max_tokens: '500', seed: '42', reasoning_effort: py(p) ? '"low"' : "'low'" }[s];
    if (b === 'text') return ''; if (b === 'elsewhere') return s === 'system message' ? '' : elsewhere(p, word, 'gpt-5.4', [s, value]);
    if (b === 'vector') return `The model of this program makes vectors and writes no text, so it has no ${word}. The same text always gives the same vector.\n\nThe ${word} belongs to the model that writes an answer from the texts that were found.`;
    if (b === 'ml') return says(`This program trains its own model with a table, and such a model has no ${word}.`, canChange(p));
    if (b === 'mcp') return `This MCP server calls no model. It is the other way round: a model calls its tools. That model runs in the client, so the ${word} is set there.`;
    if (b === 'test') return `The test works with a stand-in, not with a real model. So a ${word} changes nothing here.`;
    return `${none(p)}, so it has no ${word}.${s === 'system message' ? ` ${offer(p)}` : ` It belongs into the call of a model, for example ${tick(java(p) ? `new OrchestrationAiModel("gpt-5.4", Map.of("${s}", ${value.replace(/'/g, '"')}), "latest")` : py(p) ? `llm = init_llm("gpt-5.4", ${s}=${value})` : `model: { name: 'gpt-5.4', params: { ${s}: ${value} } }`)}.`}`;
  };
  const MODEL = /\b(?:gpt|claude|anthropic|gemini|mistral|nova|sonar|llama|text-embedding)[\w.-]*|\b(?:another|a different|a better|a cheaper|a newer|an open) (?:model|llm)\b/i;
  const USE = /^(?:(?:please|can (?:i|you|we)|could you|how (?:do|can) i|i want to|let me|now) )*(?:use|take|try|switch|change|go|with|replace|run)\b/;
  const noModel = (q, p, q0) => {
    if (!USE.test(q)) return ''; const m = MODEL.exec(q0); if (!m) return ''; const row = (F.modelsIn(q0) || [])[0], id = row ? row.id : /^(?:gpt|claude|anthropic|gemini|mistral|nova|sonar|llama|text)/i.test(m[0]) ? m[0] : 'gpt-5-mini', makes = /embed/i.test(id), b = brain(p);
    if (makes && !['vector', 'ml'].includes(b)) return `${tick(id)} makes vectors of texts. It cannot answer a question, so it is needed only for a search by meaning.${b ? ' For the answer the program needs a model that writes.' : ''} Ask for "a call of an embedding model in ${language(p)}", then you see how it looks.`;
    if (b === 'elsewhere') return elsewhere(p, 'the name of the model', id); if (b === 'text') return '';
    if (b === 'vector') return makes ? '' : `${tick(id)} writes texts, it cannot make vectors. For vectors there are models of their own: ${tick('text-embedding-3-small')} and ${tick('text-embedding-3-large')}.\n\nAfter a change every text needs a new vector, because the vectors of two models do not fit together.`;
    if (b === 'ml') return `The program trains its own small model with a table, and a language model such as ${tick(id)} cannot take its place. For tables SAP has the model \`sap-rpt-1.6\`: it predicts a column from example rows, without any training.`;
    if (b === 'mcp') return `This MCP server calls no model. It is the other way round: a model calls its tools. So choose ${tick(id)} in the client or in the agent that is connected with the server.`;
    if (b === 'test') return `The test works with a stand-in, so that it costs nothing and always gives the same result. ${tick(id)} belongs into the program that is tested.`;
    return `${none(p)}, so there is nothing to change. Ask for "a call of ${id} in ${language(p)}", then you get a program that uses it.`;
  };

  /* ---------- a chat ---------- */
  const noChat = (q, p) => {
    const b = brain(p); if (kindOf(p) === 'web' && b && b !== 'vector') {
      const keep = 'A web service has many callers at the same time, so it must not keep one conversation in a variable. The page keeps the messages, and it sends all of them each time:';
      const sample = has(p, /\bfastapi\b/i) ? `class Chat(BaseModel):\n    messages: list[dict]\n\n\n@app.post("/chat")\ndef chat(body: Chat):\n    ${has(p, /\binvoke\(|ChatOpenAI/) ? 'answer = llm.invoke(body.messages)\n    return {"answer": answer.content}' : 'response = client.chat.completions.create(model="gpt-5-mini", messages=body.messages)\n    return {"answer": response.choices[0].message.content}'}` : has(p, /\bFlask\b/) ? '@app.post("/chat")\ndef chat():\n    messages = request.get_json()["messages"]\n    answer = llm.invoke(messages)\n    return jsonify({"answer": answer.content})' : `app.post('/chat', async (req, res) => {\n  ${has(p, /completions\.create/) ? `const completion = await openai.chat.completions.create({\n    model: 'gpt-5-mini',\n    messages: req.body.messages,\n  });\n  res.json({ answer: completion.choices[0].message.content });` : 'const response = await client.chatCompletion({ messages: req.body.messages });\n  res.json({ answer: response.getContent() });'}\n});`;
      return `${keep}${code(p, sample)}\n\nOne message looks like this: \`{"role": "user", "content": "Hello"}\`. The answers of the model go back into the list with the role \`assistant\`.`;
    }
    if (isCap(p) && b) return `A service has many callers, so it must not keep one conversation in a variable. The page keeps the messages, and the action gets all of them each time:${code(p, 'type Message { role : String; content : LargeString; }\n\nservice ChatService {\n  action chat(messages : many Message) returns LargeString;\n}', 'cds')}\n\nThe handler hands them on: ${tick('client.chatCompletion({ messages: req.data.messages })')}.`;
    if (b === 'vector' && !['test', 'mcp'].includes(kindOf(p))) return `This program ${has(p, /\bINSERT\b|add_documents|from_documents|from_texts/) ? 'saves texts with their vectors' : 'finds texts'}, and nobody writes an answer yet. For a chat hand the texts that were found to a model together with the question. Ask for "a chat in ${language(p)}", and put the search in front of the call.`;
    return pick(p, {
      test: 'A test has nobody to talk to: it must run alone, for example at night. The chat belongs into the program that is tested.',
      mcp: 'The chat is the client: there a person writes to a model, and the model calls the tools of this server when it needs them. Connect the server with a client, for example with Claude Desktop, Joule Studio or your own agent.',
      all: () => `${none(p)}, so nobody is there who could answer. ${!isCap(p) && !isUi5(p) && !isBrowser(p) && (ownFns(p).length || kindOf(p) === 'other') && kindOf(p) !== 'web' ? 'When only the values should come from a person, say "Ask the user for the input".' : ''} For a chat with a model ask for "a chat in ${language(p)}".`.replace(/ {2,}/g, ' '),
    });
  };

  /* ---------- input, saving, checks ---------- */
  const route = p => routesOf(p)[0] || {}, isNumber = x => /number/.test(x.type) || /^\d/.test(x.value);
  // does the program go through this value like through a list?
  const rowsIn = (n, p) => has(p, new RegExp(`\\bfor (?:\\w+|\\((?:const|let) \\w+) (?:in|of) ${esc(n)}\\b|\\b${esc(n)}\\s*\\.(?:map|filter|reduce|forEach|some|every|find)\\(|\\b(?:sum|len|max|min|sorted)\\(${esc(n)}\\b`));
  const PASSWORD = p => `The program works with a table in SAP HANA, so nobody types the data. The password is a good thing to ask for, because it must not stand in the file:${code(p, 'from getpass import getpass\n\npassword = getpass("Password: ")')}`;
  const noInput = (q, p) => pick(p, {
    cap: () => 'A service has no keyboard. Its values come with each request, and a handler finds them in `req.data`: `const { quantity } = req.data;`. The person types them into the page, for example into a field of a Fiori app.',
    ui5: () => `In a UI5 app the person types into a field of the view, and the model takes the value over:${code(p, '<Input value="{ui>/name}" placeholder="Your name" />', 'xml')}\n\nThe controller reads it when it needs it: ${tick('this.getView().getModel("ui").getProperty("/name")')}.`,
    web: () => `A web service has no keyboard: its values come with each request${route(p).path ? `, for example to ${tick(`${route(p).me || 'GET'} ${route(p).path}`)}` : ''}. ${has(p, /FastAPI/) ? 'Parameters stand behind the `?` of the address, more data in the body: a class with `BaseModel` describes them.' : has(p, /Flask/) ? 'Read them with `request.args["name"]` (address) or `request.json["name"]` (body).' : has(p, /express/i) ? 'Read them with `req.query.name` (address) or `req.body.name` (body).' : 'Read the part behind the `?` with `new URL(req.url, "http://localhost").searchParams`.'}`,
    spring: () => 'A web service has no keyboard: its values come with each request. This class reads them already, from the address (`@PathVariable`) and from the body (`@RequestBody`). Values behind the `?` come with `@RequestParam`.',
    java: () => `With a \`Scanner\` the program reads what the person types:${code(p, 'Scanner in = new Scanner(System.in);\nSystem.out.print("Name: ");\nString name = in.nextLine();\nSystem.out.println("Hello " + name);')}\n\nIt needs \`import java.util.Scanner;\` at the top.`,
    browser: () => (has(p, /\.target\.value|\.value\b/) ? 'The script reads already what the person types: `e.target.value` is the text of the field.' : `On a page the person types into a field, and the script reads it:${code(p, "const status = document.getElementById('status').value;")}\n\nThe page needs the field for it: \`<input id="status">\`.`),
    page: () => (has(p, /chat_input|text_input|number_input|selectbox/) ? `The page asks the person already, in line ${lineOf(p, /chat_input|text_input|number_input|selectbox/)}. More fields: \`st.text_input("Name")\`, \`st.number_input("Amount")\`, \`st.selectbox("Status", ["open", "paid"])\`.` : 'On a Streamlit page a field asks the person: `name = st.text_input("Name")`.'),
    mcp: 'The model fills in the values when it calls the tool. So the names of the parameters, their types and the text below `def` matter: from them the model knows what to hand over.',
    test: 'A test must run without a person, for example at night. The values stand in the test on purpose, so that each run gives the same result. More examples come with `@pytest.mark.parametrize`.',
    db: () => (has(p, /REAL_VECTOR|COSINE_SIMILARITY/) && X.nameIn('vector', p) ? `The program searches with \`vector\`, the numbers of a text. So ask for the text, and make the vector from it:${code(p, 'from gen_ai_hub.proxy.langchain import init_embedding_model\n\ntext = input("What are you looking for? ")\nvector = init_embedding_model("text-embedding-3-small").embed_query(text)')}\n\nThe model must be the same one that made the vectors in the table.` : has(p, /ConnectionContext/) ? PASSWORD(p) : ''),
    ml: () => (has(p, /ConnectionContext/) ? PASSWORD(p) : ''),
    fn: () => {
      const f = mainFn(p), ps = f ? paramsOf(f, p) : []; if (p.rd.C.cls.length) return `The class ${tick(p.rd.C.cls[0])} does not ask itself. The program that uses it asks, and hands the value over: ${tick(py(p) ? 'value = input("Value: ")' : "const value = await rl.question('Value: ');")}.`;
      if (/func|callback|\bfn\b/.test(ps.map(x => x.n).join(' ')) || insideOf(f, p) && /^return (?:function|\w+$)/.test((insideOf(f, p).body.slice(-1)[0] || {}).t || '') && /\bdef \w+[\s\S]*\bdef \w+/.test(p.code)) return `${tick(f)} works with another function, so there is nothing that a person could type. The program around it asks, and hands the values to its own function.`;
      if (ps[0] && rowsIn(ps[0].n, p)) return `${tick(f)} gets a whole list, and nobody types that into a terminal. A file is better: say "Use ${ps[0].n}.json instead".`;
      return !py(p) && ps.length ? `The function gets its values from the one who calls it. In a program for the terminal this one asks:${code(p, `import { createInterface } from 'node:readline/promises';\n\nconst rl = createInterface({ input: process.stdin, output: process.stdout });\nconst ${ps[0].n} = ${isNumber(ps[0]) ? 'Number(' : ''}await rl.question('${cap(ps[0].n)}: ')${isNumber(ps[0]) ? ')' : ''};\nrl.close();\nconsole.log(${/^\s*(?:export )?async /m.test(p.code) ? 'await ' : ''}${f}(${ps[0].n}));`)}` : '';
    },
    all: () => says('Nothing in this program changes from run to run, so there is nothing to ask for.', canChange(p)),
  });
  const noSave = (q, p) => pick(p, {
    cap: 'A CAP service writes into the database already: each `POST`, `PATCH` and `DELETE` changes the tables. A file beside the service would be gone after the next start in Cloud Foundry.',
    ui5: 'A page may not write files to the computer by itself. A UI5 app saves through its service: `this.getView().getModel().submitBatch("changes")`. For a table that the person can take along there is the export to a spreadsheet (`sap.ui.export.Spreadsheet`).',
    web: 'Each answer goes to the one who asked, so the service itself does not need a file. And a file on the server is gone after the next start in Cloud Foundry.\n\nWhat works: a table. Say "Save the data in SAP HANA".',
    spring: 'Each answer goes to the one who asked, so the service itself does not need a file. And a file on the server is gone after the next start in Cloud Foundry. `service.save(order)` is the right place: it writes into the database.',
    java: () => `Java writes a file in one line:${code(p, 'Files.writeString(Path.of("result.txt"), text);')}\n\nIt needs \`import java.nio.file.Files;\` and \`import java.nio.file.Path;\`. The easiest way without any change: \`java Main.java > result.txt\`.`,
    browser: () => `A page may not write files to the computer by itself, but it can offer a download:${code(p, "const link = document.createElement('a');\nlink.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));\nlink.download = 'result.json';\nlink.click();")}`,
    page: () => `The page runs on the server, so a file there does not help the person. A button for a download does:${code(p, 'st.download_button("Download", text, file_name="result.txt")')}`,
    mcp: 'The result goes to the model that called the tool. When a file is wanted, make a tool of its own for it, so that the model decides when it is needed: `@mcp.tool()` above `def save_note(text: str) -> str:`.',
    test: '`pytest` writes its result into a file when you ask for it: `pytest --junitxml=result.xml`. CI servers read exactly this format.',
    embed: 'The program saves its result already: the texts and their vectors stand in the table in SAP HANA.',
    fn: () => {
      const f = mainFn(p); if (!f || p.rd.C.cls.length || /\bdef \w+[\s\S]*\n\s+def \w+/.test(p.code)) return `${what(p)} gives nothing out itself. The program that uses it saves the result: ${tick(py(p) ? 'Path("result.txt").write_text(str(result), encoding="utf-8")' : "writeFileSync('result.json', JSON.stringify(result, null, 2))")}.`;
      if (py(p)) return `${tick(f)} only gives its result back. So the place for saving is behind the call:${code(p, `from pathlib import Path\n\nresult = ${f}(${paramsOf(f, p).filter(x => !x.value).map(x => (/question|prompt/.test(x.n) ? '"What is SAP BTP?"' : x.n)).join(', ')})\nPath("result.txt").write_text(str(result), encoding="utf-8")`)}`;
      return `${tick(f)} only gives its result back. So the place for saving is behind the call:${code(p, `import { writeFileSync } from 'node:fs';\n\nconst result = ${/^\s*(?:export )?(?:async function|const \w+ = async)/m.test(p.code) ? 'await ' : ''}${X.callOf(f, p)};\nwriteFileSync('result.json', JSON.stringify(result, null, 2));`)}`;
    },
    all: () => {
      const said = /(\w+)\s*=\s*input\(/.exec(p.code), out = said && [...p.code.matchAll(/print\((?:["'][^"']*["'],\s*)?(\w+)\)/g)].map(m => m[1]).find(n => n !== said[1]);
      if (said) return `The program talks with a person, so let it write each round into a file itself${out ? `:${code(p, `with open("chat.txt", "a", encoding="utf-8") as f:\n    f.write(f"You: {${said[1]}}\\nAnswer: {${out}}\\n")`)}\n\nThese lines stand behind the \`print\` with the answer. \`"a"\` means: add it at the end.` : ': `with open("result.txt", "a", encoding="utf-8") as f:`. The letter `a` means: add it at the end.'}`;
      return `The easiest way needs no change of the program: ${tick(`${py(p) ? 'python main.py' : 'node main.js'} > result.txt`)} writes everything that it prints into a file.`;
    },
  });
  const noCheck = (q, p) => pick(p, {
    cap: () => `In CAP most checks need no code. They stand beside the field, and the service answers with 400 by itself:${code(p, 'entity Orders : cuid {\n  @mandatory quantity : Integer @assert.range: [1, 100];\n  status : String enum { open; paid } @assert.range;\n}', 'cds')}\n\nA check with a condition of its own belongs into a \`before\` handler: \`if (!req.data.quantity) req.reject(400, 'How many?');\``,
    ui5: 'This controller takes no input. A field in the view checks its value with a type: `value="{path: \'/amount\', type: \'sap.ui.model.type.Float\', constraints: {minimum: 0}}"`. The service must check it again, because everybody can change the code of a page.',
    spring: () => `In Spring the rules stand beside the fields, and \`@Valid\` switches them on:${code(p, 'public record Order(@NotNull Long customerId, @Positive int quantity) {}\n\n@PostMapping\npublic ResponseEntity<Order> create(@Valid @RequestBody Order order) { … }')}\n\nA wrong value gives the status 400. It needs the dependency \`spring-boot-starter-validation\`.`,
    web: 'Look at the body before you use it: a missing field should give the status 400 with one clear sentence. Say "Add error handling", then the service does that.',
    browser: 'The script gets its values from the page and from the service. A field checks its value itself: `<input type="number" min="1" required>`. The service must check it again, because everybody can change the code of a page.',
    page: () => `One line is enough here, because Streamlit gives only a text that is not empty. Against very long questions: ${tick('st.chat_input("Your question", max_chars=2000)')}.`,
    test: 'The values stand in the test on purpose. What can be checked is the function: one test for each wrong value, with `pytest.raises(ValueError)`.',
    http: () => `The values stand in the program, so nobody can hand over wrong ones. What comes from outside is the answer: ${has(p, /raise_for_status|\.ok\b/) ? 'the status is checked already.' : `check its status (${tick(py(p) ? 'response.raise_for_status()' : 'if (!response.ok) throw …')}).`} The next check is the field that you read: ${py(p) ? '`data.get("value", [])` gives an empty list when it is missing.' : '`data.value ?? []` gives an empty list when it is missing.'}`,
    all: () => 'All values stand in the program itself, so nobody can hand over wrong ones. A check is needed as soon as a value comes from outside: say "Ask the user for the input" or "Make a web service out of it" first.',
  });

  /* ---------- parts of a web service: routes, fields, login, CORS ---------- */
  const asService = (p, more) => (M.withService('make a web service out of it', p) ? `Say "Make a web service out of it", ${more}` : '');
  const thingOf = q => { const m = /\b(?:deletes?|removes?|updates?|changes?|lists?|shows?|gets?|creates?|returns?|adds?|finds?)\s+(?:an? |the |all |one |new )*(\w+)/.exec(q.replace(/^.*?\b(?:route|endpoint)s?\b/, '')); return m ? m[1].replace(/ies$/, 'y').replace(/s$/, '') : 'item'; };
  const noRoute = (q, p) => {
    const t = thingOf(q), T = cap(t), many = /y$/.test(t) ? t.replace(/y$/, 'ies') : `${t}s`, kill = /\b(?:delete|remove)/.test(q);
    return pick(p, {
      cap: () => `In CAP the routes come from the service definition. Each entity of the service has all of them already: ${tick(`GET`)}, ${tick('POST')}, ${tick('PATCH')} and ${tick('DELETE')} on ${tick(`/odata/v4/<service>/${cap(many)}(<ID>)`)}. So nothing is to be written${kill ? ` for deleting a ${t}` : ''}, only ${tick(`entity ${cap(many)} as projection on my.${cap(many)};`)} in the service.\n\nSomething that is more than that is an action: ${tick(`action cancel${T}(ID : UUID);`)} and a handler ${tick(`this.on('cancel${T}', …)`)}.`,
      ui5: () => `In a UI5 app a route leads to a view, and it stands in \`manifest.json\` under \`routing\`. ${kill ? `Deleting is a request to the service: ${tick(`this.getView().getModel().delete("/${cap(many)}(…)")`)}.` : ''}`.trim(),
      spring: () => `In Spring a method with the right annotation is a route:${code(p, kill ? `@DeleteMapping("/{id}")\npublic ResponseEntity<Void> delete(@PathVariable Long id) {\n    service.deleteById(id);\n    return ResponseEntity.noContent().build();\n}` : `@GetMapping\npublic List<${T}> all() {\n    return service.findAll();\n}`)}${kill ? '\n\n204 (`noContent`) means: done, and there is nothing to show.' : ''}`,
      mcp: () => `What is a route elsewhere is a tool here. The model reads its name and the text below \`def\`:${code(p, `@mcp.tool()\ndef ${kill ? 'delete' : 'get'}_${t}(${t}_id: int) -> str:\n    """${kill ? 'Delete' : 'Read'} one ${t}. ${kill ? 'Ask the person before.' : ''}"""\n    ${t} = ${many}.${kill ? 'pop' : 'get'}(${t}_id, None)\n    return ${kill ? '"deleted"' : `str(${t})`} if ${t} else "not found"`.replace(/ """$/m, '"""'))}`,
      page: 'Streamlit has no routes. Another page is a file of its own in the folder `pages`, and it appears in the menu on the left. A button does something: `if st.button("Delete"): …`.',
      web: () => (has(p, /createServer\(/) ? `The server looks at the method and the address itself, so a route is one more \`if\` in front of the 404:${code(p, `if (req.method === '${kill ? 'DELETE' : 'GET'}' && req.url.startsWith('/${many}/')) {\n  const id = req.url.split('/')[2];\n  const found = ${many}.${kill ? 'delete' : 'has'}(id);\n  res.writeHead(found ? ${kill ? 204 : 200} : 404);\n  res.end();\n  return;\n}`)}\n\nWith more than three routes Express is easier to read.` : `The service keeps no ${many}, so there is nothing that a route could ${kill ? 'delete' : 'show'}. First it needs a place for them: ${tick(py(p) ? `${many} = {}` : `const ${many} = new Map();`)} for trying, a table for real use.`),
      all: () => says(`${what(p)} is no web service, so it has no routes.`, asService(p, 'then it can be called with an address, and each function gets a route.')) || '',
    });
  };
  const fieldOf = q => { const m = /\b(?:field|property|attribute|column)s?\s+(?:called |named |for (?:the )?)?(\w+)/.exec(q) || /\b(?:an?|the)\s+(\w+)\s+(?:field|property|attribute|column)\b/.exec(q); return m && !/^(?:to|for|in|with|the|too)$/.test(m[1]) ? m[1] : 'priority'; };
  const tableName = p => (/(\w+)\s*=\s*pd\.(?:read_|DataFrame)/.exec(p.code) || [0, 'df'])[1];
  const numberColumn = p => (/\[\s*["'](amount|price|total|value|quantity|days|revenue|cost|score|points|age|calls|stock)["']/i.exec(p.code) || [])[1];
  // the variable that holds one row in a JavaScript program: not a request, an event or a response
  const rowVar = p => {
    if (isCap(p) || kindOf(p) === 'web') return '';
    const l = [...p.code.matchAll(/\(?\b(\w+)(?:: \w+)?\)? =>|\b(?:const|let) (\w+) of\b/g)].map(m => m[1] || m[2]).filter(x => !/^(?:req|res|r|e|ev|event|err|error|t|resolve|response|url)$/.test(x));
    return l.find(x => has(p, new RegExp(`\\b${esc(x)}\\.(?!data\\b|json\\b|status\\(|target\\b|ok\\b|url\\b|headers\\b|body\\b)\\w+\\b(?!\\()`))) || '';
  };
  const TABLEFIELD = (f, p) => {
    const made = p.rd.rows.find(r => /CREATE (?:COLUMN )?TABLE/i.test(r.t)), t = (/\b(?:FROM|INTO|TABLE)\s+(\w+)/.exec(p.code) || /(?:\.table\(\s*|table_name\s*=\s*)["'](\w+)["']/.exec(p.code) || [])[1]; if (!t) return '';
    if (made) return `The fields are the columns of the table ${tick(t)}. One more stands in the \`CREATE TABLE\` of line ${made.a}: ${tick(`${f.toUpperCase()} NVARCHAR(20)`)}. Then each row needs one more value, and the \`INSERT\` one more question mark.`;
    return `The fields are the columns of the table. Add one with SQL: ${tick(`ALTER TABLE ${t} ADD ${has(p, /\bsqlite3\b/) ? `COLUMN ${f} TEXT` : `(${f.toUpperCase()} NVARCHAR(20))`}`)}${has(p, /\bSELECT\b/) ? ', and then name it in the `SELECT` of the program, too' : ''}.`;
  };
  const noField = (q, p) => {
    const f = fieldOf(q), row = (py(p) ? [...p.code.matchAll(/\bfor (\w+) in\b/g)].map(m => m[1]).find(x => has(p, new RegExp(`\\b${esc(x)}\\[["']\\w+["']\\]`))) : rowVar(p));
    const face = !py(p) && p.rd.rows.find(r => /^(?:export )?(?:interface|type) \w+/.test(r.t)), shape = face && /(?:interface|type) (\w+)/.exec(face.t)[1];
    if (shape && kindOf(p) !== 'web' && !isCap(p)) return `In TypeScript the interface says which fields there are. One more in ${tick(shape)} (line ${face.a}):${code(p, `${f}?: string;`)}\n\nThe question mark means: the field may be missing. Without it every ${single(shape.toLowerCase())} in the program must have the field at once.`;
    if (has(p, /\bpd\.read_|\bDataFrame\b/) && !has(p, /ConnectionContext/)) return `The columns come from the file. A new one is made with one line: ${tick(`${tableName(p)}["${f}"] = "normal"`)}${numberColumn(p) ? `, or from another column: ${tick(`${tableName(p)}["${f}"] = ${tableName(p)}["${numberColumn(p)}"].gt(${/days|points|score|age|stock|quantity|calls/i.test(numberColumn(p)) ? 10 : 1000}).map({True: "high", False: "normal"})`)}` : ''}.`;
    const own = p.rd.rows.find(r => !r.deep && /=\s*\[\s*\{/.test(r.t) && !/role/.test(r.t)), first = own && /\{[^{}]*\}/.exec(own.t);
    if (row && first && !has(p, /messages/)) return `The rows stand in the program itself, in line ${own.a}. So write the new field there:${code(p, first[0].replace(/\s*\}$/, py(p) ? `, "${f}": "high"}` : `, ${f}: 'high' }`))}\n\nThe program then reads it like the others: ${tick(py(p) ? `${row}["${f}"]` : `${row}.${f}`)}.`;
    if (row && !has(p, /messages|chunk\b/)) return `The rows come from outside, so a new field is there as soon as the data hold it. The program reads it like the others: ${py(p) ? `${tick(`${row}["${f}"]`)}, or ${tick(`${row}.get("${f}", "normal")`)}` : `${tick(`${row}.${f}`)}, or ${tick(`${row}.${f} ?? 'normal'`)}`} when some rows do not have it.`;
    return pick(p, {
      cap: `The fields of a CAP service stand in \`db/schema.cds\`, not in this file: ${tick(`${f} : String(20);`)} in the entity. After \`cds deploy\` the table has the new column, and the service shows it by itself.`,
      ui5: `A field belongs into the view: ${tick(`<Input value="{ui>/${f}}" />`)}. The model needs a start value for it: ${tick(`new JSONModel({ count: 0, ${f}: "" })`)}.`,
      web: () => (plainServer(p) ? `The server reads no data from a request yet, so there is no place for ${tick(f)}. From the address it comes with ${tick(`new URL(req.url, 'http://localhost').searchParams.get('${f}')`)}.` : has(p, /\{[^}]*\}\s*=\s*req\.body/) ? `The body of the request may hold any fields, so one more name in the brackets is enough:${code(p, /(?:const|let)\s*\{\s*([^}]*?)\s*\}\s*=\s*req\.body;?/.exec(p.code)[0].replace(/\s*\}\s*=/, `, ${f} = 'normal' } =`))}\n\n\`= 'normal'\` is the value when the caller does not send the field.` : has(p, /\bFlask\b/) ? `The body of the request may hold any fields, so one line is enough: ${tick(`${f} = request.json.get("${f}", "normal")`)}. The second value counts when the caller does not send the field.` : has(p, /FastAPI/) && !has(p, /BaseModel/) ? `The function of a route takes its values as parameters. So one more is enough: ${tick(`${f}: str = "normal"`)} behind the others. The caller writes it into the address: ${tick(`?${f}=high`)}.` : has(p, /req\.body\.\w+/) ? `The body of the request may hold any fields here, so one line is enough: ${tick(`${f}: req.body.${f} ?? 'normal',`)} beside the others${lineOf(p, /req\.body\.\w+/) ? `, near line ${lineOf(p, /req\.body\.\w+/)}` : ''}. When the data go into a table, the table needs the column, too.` : `The service has no class or object with fields. ${py(p) ? `It would need one: ${tick(`class Item(BaseModel):`)} with ${tick(`${f}: str = "normal"`)}.` : `A new value of the request is simply there: ${tick(`req.body.${f}`)}.`}`),
      spring: `The fields stand in the class \`Order\`, not here: ${tick(`private String ${f};`)} with its getter and setter. With JPA the table gets the column, too.`,
      embed: () => TABLEFIELD(f, p), db: () => TABLEFIELD(f, p) || 'The fields are the columns of the table.',
      mcp: `A tool has parameters instead of fields: ${tick(`${f}: str = "normal"`)} behind the others. The model fills it in, so say in the text below \`def\` what the values mean.`,
      page: `On a Streamlit page a field is one line: ${tick(`${f} = st.selectbox("${cap(f)}", ["low", "normal", "high"])`)}.`,
      test: `The fields belong to the program that is tested. When it has ${tick(f)}, the test needs one more \`assert\` for it.`,
      browser: `A field belongs into the page: ${tick(`<select id="${f}">…</select>`)}, and the script reads it with ${tick(`document.getElementById('${f}').value`)}.`,
      all: () => `${what(p)} keeps no records with fields, so there is no place for ${tick(f)}. That changes as soon as it works with rows, for example from a file or a table.`,
    });
  };
  const SAFE = 'Nobody calls it from outside: it runs where you start it, with your own rights.';
  const noLogin = (q, p) => (plainServer(p) ? `The server looks at each request itself, so the check stands at the top of its function:${code(p, "if (req.headers.authorization !== `Bearer ${process.env.API_KEY}`) {\n  res.writeHead(401);\n  res.end();\n  return;\n}")}${has(p, /["']\/health["']/) ? '\n\nPut it below the part with `/health`: this address must stay open, because Cloud Foundry asks it whether the app is alive.' : ''}\n\nThe key comes from an environment variable, so it does not stand in the code.` : pick(p, {
    cap: () => `CAP does the login itself, one line in the service is enough: ${tick("@requires: 'authenticated-user'")} above \`service\`, or ${tick("@restrict: [{ grant: 'READ', to: 'Viewer' }]")} at an entity.\n\nOn SAP BTP the users come from the SAP Authorization and Trust Management service: \`cds add xsuaa\`. For trying, CAP has made-up users such as \`alice\`.`,
    ui5: 'The page itself has no login. On SAP BTP the approuter stands in front of it: it sends the person to the login page, and gives the token on to the service. In the code of the page you must not keep any key or password.',
    spring: () => `With the dependency \`spring-boot-starter-security\` every address needs a login at once. On SAP BTP the library \`com.sap.cloud.security:resourceserver-security-spring-boot-starter\` checks the tokens, and a method says who may call it:${code(p, '@PreAuthorize("hasAuthority(\'Admin\')")\n@PostMapping')}`,
    page: 'Streamlit has a login for this: `st.login()` and `st.user`, with the data of your identity provider in `.streamlit/secrets.toml`. On SAP BTP an approuter in front of the page is the usual way.',
    mcp: () => (has(p, /stdio/) ? 'This server runs over `stdio`: the client starts it as a program on the same computer, so it has the rights of this person and needs no login. A login (OAuth) is needed when the server runs in the network, with `transport="streamable-http"`.' : ''),
    browser: 'The page itself has no login. Everything in it can be read by everybody, so no key and no password belongs into it. The service that it calls checks who asks, and an approuter in front of both does the login on SAP BTP.',
    test: 'A test needs no login. When the program that is tested has one, the test uses a made-up user or a stand-in for the check.',
    http: () => `${SAFE} ${has(p, /Authorization|auth\b|CLIENT_ID/) ? 'It logs in at the other service already.' : `For the other service a token goes into the header: ${tick(py(p) ? 'headers={"Authorization": f"Bearer {token}"}' : 'headers: { Authorization: `Bearer ${token}` }')}.`}`,
    db: `${SAFE} The database has a login already: user and password of the connection.`,
    all: () => says(`${what(p)} needs no login. ${SAFE}`, asService(p, 'and after that "Add a login": then it can be called over the network, and somebody must check who asks.')),
  }));
  const noCors = (q, p) => (plainServer(p) ? `Two things at the top of the function: every answer says which page may read it, and the question that the browser asks first (\`OPTIONS\`) gets an answer of its own:${code(p, "res.setHeader('Access-Control-Allow-Origin', 'https://my-page.example.com');\nif (req.method === 'OPTIONS') {\n  res.writeHead(204, {\n    'Access-Control-Allow-Methods': 'GET,POST',\n    'Access-Control-Allow-Headers': 'Content-Type',\n  });\n  res.end();\n  return;\n}")}\n\nWrite the address of your page there, not \`*\`.` : pick(p, {
    cap: () => F.corsFor('cap'),
    ui5: 'CORS is a matter of the service, not of the page: the service must allow the address of the page. In a UI5 app you do not need it, because the path in `ui5.yaml` (while you develop) and the approuter (later) make one address of both.',
    spring: () => `In Spring one line above the class is enough:${code(p, '@CrossOrigin(origins = "https://my-page.example.com")\n@RestController')}`,
    browser: 'CORS is a matter of the service that this page calls, not of the page. That service must answer with `Access-Control-Allow-Origin` and the address of the page. In the script itself nothing can be changed about it.',
    page: 'Streamlit serves the page and does the calls on the server. So no other address calls it from a browser, and CORS plays no role.',
    mcp: () => (has(p, /stdio/) ? 'This server runs over `stdio`, so no browser calls it, and CORS plays no role.' : ''),
    all: () => says(`CORS is a rule of the browser for web services, and ${what(p).replace(/^This/, 'this').replace(/^The/, 'the')} is none: no page can call it.`, asService(p, 'and then "Add CORS".')),
  }));

  /* ---------- a database ---------- */
  const CONNECT = 'connection = dbapi.connect(\n    address=os.environ["HANA_HOST"],\n    port=443,\n    user=os.environ["HANA_USER"],\n    password=os.environ["HANA_PASSWORD"],\n)';
  const noDb = (q, p) => {
    if (has(p, /\bsqlite3\b/)) return `The program reads from SQLite, a database in one file. For SAP HANA only the connection changes, the cursor and the \`SELECT\` stay the same:${code(p, `import os\n\nfrom hdbcli import dbapi\n\n${CONNECT.replace('connection', (/(\w+)\s*=\s*sqlite3\.connect/.exec(p.code) || [0, 'connection'])[1])}`)}\n\nThe table must be there, too: \`CREATE COLUMN TABLE\` makes it, and the SAP HANA database explorer has **Import Data** for its rows.`;
    if (has(p, /\bcfenv\b|AppEnv\(/)) return `The program reads the access data of the bound database already. With them it can connect:${code(p, `from hdbcli import dbapi\n\nconnection = dbapi.connect(\n    address=hana.credentials["host"],\n    port=int(hana.credentials["port"]),\n    user=hana.credentials["user"],\n    password=hana.credentials["password"],\n)`)}\n\nThen \`cursor.execute("INSERT INTO …", values)\` writes a row.`;
    if (has(p, /ConnectionContext\(|dbapi\.connect\(|hana-client|HanaDB/)) return `The program works with SAP HANA already, in line ${lineOf(p, /ConnectionContext\(|dbapi\.connect\(|hana-client|HanaDB/)}.${has(p, /\bINSERT\b|create_dataframe_from_pandas/) ? ' It writes its rows into a table there.' : has(p, /create_retrieval|SELECT/) ? ' It only reads there, and it changes nothing.' : ''}`;
    return pick(p, {
      cap: 'A CAP service saves its data in a database already. While you develop that is SQLite, and for SAP HANA you change no code: `cds add hana`, then `cds deploy --to hana` for a first try, or `cds up` for everything.',
      ui5: 'A page never talks to a database itself. The service behind it does that, for example a CAP service with SAP HANA, and the page works with its model.',
      spring: 'The database stands behind `service.save(order)`, not in this class. For SAP HANA the project needs the driver `com.sap.cloud.db.jdbc:ngdbc` and the address in `application.properties` (`spring.datasource.url=jdbc:sap://…:443`).',
      java: 'The program keeps no data. In Java the driver `com.sap.cloud.db.jdbc:ngdbc` connects with SAP HANA: `DriverManager.getConnection("jdbc:sap://<host>:443", user, password)`.',
      browser: 'A page never talks to a database itself, because everybody could read the password. The service behind it does that.',
      mcp: () => `Each tool can run one SQL statement of its own, then the data stand in SAP HANA and not in the code:${code(p, 'cursor.execute("SELECT DAYS FROM LEAVE_BALANCE WHERE EMPLOYEE_ID = ?", (employee_id,))\nrow = cursor.fetchone()\nreturn row[0] if row else 0')}\n\nThe question mark keeps the value apart from the SQL. That matters here, because a model fills it in.`,
      web: () => (!has(p, /\bdb\./) && !brain(p) ? 'The service keeps no data, it only answers. So there is nothing yet that could be saved.' : has(p, /\bdb\.(?:insert|query|save)/) ? `The service hands its data to \`db\` already, in line ${lineOf(p, /\bdb\./)}. Which database stands behind it is decided where \`db\` is made, and this line is not in the code that you pasted. For SAP HANA: the package \`@sap/hana-client\`.` : `The service keeps no data, it only answers. What could be worth a table is each question with its answer and the time:${code(p, 'CREATE COLUMN TABLE ANSWERS (\n  ID BIGINT GENERATED BY DEFAULT AS IDENTITY,\n  QUESTION NCLOB, ANSWER NCLOB,\n  CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);', 'sql')}`),
      test: 'A test should leave nothing behind, so it needs no database. When the program that is tested has one, use a stand-in or an own table for tests.',
      page: 'The page keeps the messages in `st.session_state`, so they are gone when the person closes it. For SAP HANA write each message into a table with `hdbcli`, as soon as it is added to the list.',
      agent: () => keepAnswers(p), llm: () => keepAnswers(p), rag: () => keepAnswers(p),
      http: () => (py(p) ? `The program shows the data and keeps nothing. As a table of pandas they go to SAP HANA in one step:${code(p, 'import pandas as pd\nfrom hana_ml import dataframe\n\nrows = pd.DataFrame(response.json()["value"])\ndataframe.create_dataframe_from_pandas(connection, rows, "ORDERS", force=True)')}\n\n\`connection\` comes from \`dataframe.ConnectionContext(address=…, port=443, user=…, password=…)\`.` : ''),
      embed: () => `The vectors of the program can stand in SAP HANA Cloud: LangChain has the store \`HanaDB\` for it.${code(p, 'from langchain_hana import HanaDB\n\nstore = HanaDB(connection=connection, embedding=OpenAIEmbeddings(), table_name="DOCS")\nstore.add_documents(chunks)')}`,
      fn: () => `${what(p)} keeps no data: it gets its values and gives a result back. The program that calls it can save the result.`,
      ml: () => `The table of the program goes to SAP HANA in one step:${code(p, `from hana_ml import dataframe\n\ndataframe.create_dataframe_from_pandas(connection, ${tableName(p)}, "${(filesOf(p)[0] || 'data').replace(/\.\w+$/, '').replace(/\W+/g, '_').toUpperCase()}", force=True)`)}\n\n\`connection\` comes from \`dataframe.ConnectionContext(address=…, port=443, user=…, password=…)\`. The trained model itself is no table: save it as a file with \`joblib.dump\`.`,
      file: () => { const t = (/^(\w+)\s*=\s*(?:defaultdict\((?:int|float)\)|Counter\(|\{\})/m.exec(p.code) || [])[1]; return t ? `Each entry of ${tick(t)} becomes one row. Make the table once:${code(p, 'CREATE COLUMN TABLE TOTALS (\n  NAME NVARCHAR(100) PRIMARY KEY,\n  VALUE DECIMAL(15, 2)\n);', 'sql')}\n\nThen write all entries at once:${code(p, `import os\n\nfrom hdbcli import dbapi\n\n${CONNECT}\ncursor = connection.cursor()\ncursor.executemany("INSERT INTO TOTALS (NAME, VALUE) VALUES (?, ?)", list(${t}.items()))\nconnection.close()`)}` : ''; },
      all: () => (py(p) ? `The program has no table, but a value can be a row, too:${code(p, `import os\n\nfrom hdbcli import dbapi\n\n${CONNECT}\ncursor = connection.cursor()\ncursor.execute("INSERT INTO RESULTS (NAME, VALUE) VALUES (?, ?)", ("total", str(result)))\nconnection.close()`)}` : 'The program keeps no data. In JavaScript the package `@sap/hana-client` connects with SAP HANA, and in a CAP project `INSERT.into(Orders).entries(rows)` is enough.'),
    });
  };
  const keepAnswers = p => (py(p) ? `Each answer can be one row of a table. Make the table once:${code(p, 'CREATE COLUMN TABLE ANSWERS (\n  QUESTION NCLOB, ANSWER NCLOB,\n  CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);', 'sql')}\n\nThen save each answer behind the call:${code(p, `import os\n\nfrom hdbcli import dbapi\n\n${CONNECT}\ncursor = connection.cursor()\ncursor.execute("INSERT INTO ANSWERS (QUESTION, ANSWER) VALUES (?, ?)", (question, answer))\nconnection.close()`)}\n\nThe question marks keep the texts apart from the SQL, so nobody can change the statement with a question.` : 'Each answer can be one row of a table. In a CAP project that is one line behind the call: `await INSERT.into(Answers).entries({ question, answer });`. Without CAP the package `@sap/hana-client` connects with SAP HANA.');

  /* ---------- lists, numbers, files ---------- */
  const CAPLIST = { first: '`?$top=3` gives the first three rows', order: '`?$orderby=price desc` sorts them', average: '`?$apply=aggregate(price with average as average)` calculates the average' };
  const listRoute = p => (/\.get\(\s*["'`]\/(\w+s)["'`]/.exec(p.code) || [])[1];
  const noList = (q, p, want) => pick(p, {
    cap: () => (want === 'chart' ? 'A service gives data and draws nothing. In a Fiori app the chart comes from the annotation `@UI.Chart` in the service, without any code in the page.' : `In CAP the one who asks decides that, in the address: ${CAPLIST[want]}. The service does it without any code.`),
    web: () => (want === 'chart' ? 'A service gives data and draws nothing. The page that calls it draws the chart, for example with Chart.js.' : want === 'first' && listRoute(p) ? `The one who asks should decide that, so it belongs into the address: ${tick(`/${listRoute(p)}?limit=${(/\d+/.exec(q) || ['3'])[0]}`)}.` : ''),
    page: () => (want === 'chart' ? 'Streamlit draws a chart in one line: `st.bar_chart(df, x="region", y="amount")`. This page has no table with numbers yet.' : ''),
    test: () => (want === 'first' ? 'With `pytest -k empty` only the tests with this word in their name run, and `pytest -x` stops at the first one that fails.' : 'A test compares values, there is nothing to calculate or to draw. `pytest --durations=3` shows the three slowest tests.'),
    all: () => ({
      first: `${what(p)} gives no list out, so there is nothing to cut off.`, order: `${what(p)} gives no list out, so there is nothing to sort.`,
      average: `${what(p)} gives no list of numbers out, and an average needs several numbers.`, chart: `${what(p)} gives no numbers out that a chart could show. A chart needs pairs: a name and a number, for example a region and its amount.`,
    }[want]),
  });
  // what the main function gives back: 'list', 'number' or ''
  const bodyOf = p => { const f = mainFn(p), x = f && insideOf(f, p); return x ? x.body : []; };
  const gives = p => {
    const body = bodyOf(p), last = body.filter(r => /^return\b/.test(r.t)).pop(); if (!last) return '';
    const x = last.t.replace(/^return\s*/, '').replace(/;$/, ''), n = (/^(\w+)(?:\[[^\]]*:[^\]]*\])?$/.exec(x) || [])[1], all = body.map(r => r.t).join('\n');
    if (/\.reduce\(|^(?:sum|len|round|max|min|int|float)\(|\.length$/.test(x)) return 'number';
    if (/^\[|^sorted\(|^list\(|\.(?:map|filter|slice|sort)\(|\.split\(/.test(x)) return 'list'; if (!n) return '';
    if (new RegExp(`\\b${n}\\.(?:append|push|extend|sort)\\(|\\b${n}\\s*=\\s*(?:\\[|list\\(|sorted\\()|\\b${n}\\[\\w+ [+-] 1\\]`).test(all)) return 'list';
    return new RegExp(`\\b${n}\\s*\\+=|\\b${n}\\s*=\\s*(?:0\\b|sum\\()`).test(all) ? 'number' : '';
  };
  const headOf = (f, p) => { const m = new RegExp(`${esc(f)}\\s*(?:=\\s*(?:async\\s*)?)?\\(([^)]*)\\)`).exec(p.code); return m ? m[1].trim() : ''; };
  // one more function beside the one that adds up: the same rows, the same condition
  const averageOf = (f, p) => {
    const rows = bodyOf(p), t = rows.map(r => r.t).join('\n'), ps = paramsOf(f, p)[0]; if (!ps) return '';
    if (py(p)) {
      const loop = /^for (\w+) in (\w+):$/m.exec(t), add = /^\w+\s*\+=\s*(.+)$/m.exec(t), cond = /^if (.+):$/m.exec(t); if (loop && add && !/^\d+$/.test(add[1])) return `def average(${headOf(f, p)}):\n    values = [${add[1]} for ${loop[1]} in ${loop[2]}${cond ? ` if ${cond[1]}` : ''}]\n    return sum(values) / len(values) if values else 0`;
      return /^return sum\((\w+)\)$/m.test(t) ? `def average(${headOf(f, p)}):\n    return sum(${ps.n}) / len(${ps.n}) if ${ps.n} else 0` : '';
    }
    const m = /^return ([\s\S]+?)\s*\.reduce\(\s*\((\w+), (\w+)\) => \2 \+ (\3(?:\.\w+)?)/m.exec(t); if (!m) return '';
    const values = `${m[1].replace(/\s+/g, ' ').replace(/ \./g, '.')}${m[4].includes('.') ? `.map((${m[3]}) => ${m[4]})` : ''}`, ts = /:/.test(headOf(f, p));
    return `export function average(${headOf(f, p)})${ts ? ': number' : ''} {\n  const values = ${values};\n  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;\n}`;
  };
  const SORTED = /ORDER BY[^"'`]*\bDESC\b|\.most_common\(|\.sort_values\([^)]*ascending\s*=\s*False|\breverse\s*=\s*True/;
  const ofList = (q, p, want) => {
    const f = mainFn(p), alone = f && !isCap(p) && !isUi5(p) && !java(p) && !['web', 'page', 'mcp', 'test', 'agent', 'llm'].includes(kindOf(p)) && !p.rd.C.cls.length, back = alone ? gives(p) : '', wait = !py(p) && /^\s*(?:export )?(?:async function|const \w+ = async)/m.test(p.code);
    const down = !/\b(?:asc\w*|smallest|lowest|oldest|up)\b/.test(q), args = f ? paramsOf(f, p).filter(x => !x.value).map(x => x.n).join(', ') : '', call = `${wait ? '(await ' : ''}${f}(${args})${wait ? ')' : ''}`, n = (/\d+/.exec(q) || ['3'])[0];
    if (want === 'order') {
      const turn = p.rd.rows.find(r => /^if \(?(\w+)\[(\w+)\] > \1\[\2 \+ 1\]/.test(r.t)); if (turn && down) return `Turn the comparison around, in line ${turn.a}: ${tick(turn.t.replace(' > ', ' < ').replace(/\s*\{$/, ' {'))}. Then the larger value moves to the front.`;
      const has1 = p.rd.rows.find(r => SORTED.test(r.t)); if (has1 && down) return `It sorts like that already, in line ${has1.a}: the ${/COSINE_SIMILARITY/.test(has1.t) ? 'most similar text' : /most_common/.test(has1.t) ? 'most frequent entry' : 'largest value'} comes first.`;
      if (/binary/i.test(f)) return `${tick(f)} needs a list that is sorted from small to large. With another order it would not find anything.`;
      if (brain(p) === 'vector' && !f) return 'The search gives the most similar text first already.';
      if (back === 'list' && /chunk|split/i.test(f)) return `The pieces of ${tick(f)} stand in the order of the text, and this order matters: who reads them later needs them one after the other. So there is nothing to sort.`;
      if (back === 'list') {
        const keys = py(p) ? [] : [...p.code.matchAll(/\b(amount|price|total|quantity|points|stock|title|name):/g)].map(m => m[1]), key = keys[0], numbers = py(p) || /\.push\(\w+\.(?:id|amount|price|total)\)|\.map\(\(?\w+\)? => \w+\.(?:id|amount|price|total)\)/.test(p.code), [a, b] = down ? ['b', 'a'] : ['a', 'b'];
        const how = key ? (/title|name/.test(key) ? `${a}.${key}.localeCompare(${b}.${key})` : `${a}.${key} - ${b}.${key}`) : numbers ? `${a} - ${b}` : ''; if (!how) return `${tick(f)} gives a list back, so sort it behind the call, with the field that should decide: ${tick(`.sort((a, b) => ${a}.amount - ${b}.amount)`)}. The function itself stays as it is.`;
        return `${tick(f)} gives a list back, so sort it behind the call: ${tick(py(p) ? `sorted(${call}${down ? ', reverse=True' : ''})` : `${call}.sort((a, b) => ${how})`)}. The function itself stays as it is.`;
      }
      if (back === 'number') return `${tick(f)} gives one number back, so there is nothing to sort. The order of the rows changes nothing about it.`;
    }
    if (want === 'first') {
      const limit = back === 'list' && paramsOf(f, p).find(x => /^(?:k|n|top|limit|count|max_?\w+)$/i.test(x.n) && /^\d+$/.test(x.value) && !/token|char|length/i.test(x.n));
      if (limit) return `${tick(f)} has a parameter for that: ${tick(`${wait ? 'await ' : ''}${f}(${args}${args ? ', ' : ''}${py(p) ? `${limit.n}=` : ''}${n})`)}.${limit.value === n ? ` And ${n} is what it takes when you say nothing.` : ` Without a value it takes ${limit.value}.`}`;
      if (back === 'list') return `${tick(f)} gives a list back, so cut the list behind the call: ${tick(`${call}${py(p) ? `[:${n}]` : `.slice(0, ${n})`}`)}. The function itself stays as it is, because another program may need all entries.`; if (back === 'number') return `${tick(f)} gives one number back, so there is nothing to cut off.`;
    }
    if (want === 'average' && back === 'number') { const x = averageOf(f, p); if (x) return `${tick(f)} calculates the sum. A second function beside it is the clean way, because each one then does one thing:${code(p, x)}\n\nFor an empty list it gives 0 instead of an error.`; if (/\+= 1$/m.test(bodyOf(p).map(r => r.t).join('\n'))) return `${tick(f)} counts, so there is only one number. An average needs a number in each row, for example an amount.`; }
    return noList(q, p, want);
  };
  // values that many programs have: said when this one does not have it
  const KNOWN = [[/^(?:top_?)?k$/i, 'says how many texts a search gives back'], [/^chunk_?size$/i, 'says how long one piece of a text may be'], [/^(?:chunk_?)?overlap$/i, 'says how many characters two pieces share'], [/^time_?out$/i, 'says how many seconds the program waits for an answer'], [/^(?:max_?)?retries$/i, 'says how often a call is tried again'], [/^n_estimators$/i, 'says how many trees a model has'], [/^limit$/i, 'says how many rows come at most']];
  const noValue = (q, p, q0) => {
    const m = /^(?:(?:please|can you|now|also) )*(?:set|change|make|put|increase|raise|reduce|lower|decrease|turn)\s+(?:the )?[`"']?([a-z_]\w*)[`"']?\s+(?:to|=|by|at|on)\s+[`"']?[\w.-]+[`"']?$/i.exec(q0.replace(/[.!?]+$/, '')); if (!m || SETTING.test(m[1].toLowerCase()) || /^(?:it|this|that|model|language|color|name)$/i.test(m[1])) return '';
    const n = m[1], l = values(p); if (new RegExp(`\\b${esc(n)}\\b`, 'i').test(p.code)) return '';
    const x = l.find(y => /^\d/.test(y.v)), k = KNOWN.find(([r]) => r.test(n));
    return says(`There is no ${tick(n)} in this program.`, k && `Elsewhere it ${k[1]}.`, canChange(p), x ? `For example: "Set ${x.n} to ${/^\d+$/.test(x.v) ? Number(x.v) * 2 : '0.3'}".` : '');
  };
  const noFile = (q, p, q0) => {
    const m = fileIn(q0); if (!m || filesOf(p).length) return ''; const { file, ext } = m, f = mainFn(p), ps = f && kindOf(p) !== 'http' ? paramsOf(f, p).filter(x => !x.value) : [], js = !py(p);
    const text = ps[0] && /text|content|document/i.test(ps[0].n), rows = ps[0] && !text && rowsIn(ps[0].n, p) && !/binary|sort/i.test(f), given = ((F.codeNames(p) || {}).lost || []).map(x => x.n).find(n => /^(?:data|df|table|rows)$/.test(n));
    if (!js && given && has(p, /pandas_df|from_pandas/) && /csv|xls/.test(ext)) return `The program uses the table ${tick(given)}, but it does not say where it comes from. This line belongs in front of it:${code(p, `import pandas as pd\n\n${given} = pd.read_${/xls/.test(ext) ? 'excel' : 'csv'}("${file}")`)}`;
    if (js && f && rows && onlyFunctions(p) && /csv|json/.test(ext)) return `${tick(f)} reads no file: it gets its values from the one who calls it. So read ${tick(file)} there and hand the rows over:${code(p, ext === 'json' ? `import { readFileSync } from 'node:fs';\n\nconst ${ps[0].n} = JSON.parse(readFileSync('${file}', 'utf8'));\nconsole.log(${f}(${ps[0].n}));` : `import { readFileSync } from 'node:fs';\nimport { parse } from 'csv-parse/sync';\n\nconst ${ps[0].n} = parse(readFileSync('${file}'), { columns: true, cast: true });\nconsole.log(${f}(${ps[0].n}));`)}${ext === 'csv' ? '\n\nThe reader comes with `npm install csv-parse`. `cast: true` makes numbers of the texts that look like numbers.' : ''}`;
    if (['text', 'elsewhere'].includes(brain(p)) && !js && kindOf(p) !== 'web' && kindOf(p) !== 'page' && !/pdf|doc|xls/.test(ext)) return `This program reads no file. When the model should answer from ${tick(file)}, the text of the file belongs into the prompt:${code(p, `from pathlib import Path\n\ntext = Path("${file}").read_text(encoding="utf-8")\nprompt = f"Answer only from this ${/csv/.test(ext) ? 'table' : 'text'}:\\n{text}\\n\\nQuestion: {question}"`)}\n\nThat works as long as the file is small. For many pages a search in front of the model is better, so that only the right parts go into the prompt.`;
    const read = /csv$/i.test(ext) && !text ? `import csv\n\nwith open("${file}", newline="", encoding="utf-8") as f:\n    ${ps[0] ? ps[0].n : 'rows'} = list(csv.DictReader(f))` : /json$/i.test(ext) ? `import json\n\nwith open("${file}", encoding="utf-8") as f:\n    ${ps[0] ? ps[0].n : 'rows'} = json.load(f)` : `from pathlib import Path\n\n${ps[0] ? ps[0].n : 'text'} = Path("${file}").read_text(encoding="utf-8")`;
    if (!js && f && onlyFunctions(p) && (rows && /csv|json/i.test(ext) || text && /txt|md|csv/i.test(ext))) return `${tick(f)} reads no file: it gets its values from the one who calls it. So read ${tick(file)} there and hand the ${rows ? 'rows' : 'whole text'} over:${code(p, `${read}\nprint(${f}(${ps[0].n}))`)}${rows && /csv/i.test(ext) ? '\n\nEverything in a CSV file is a text, so a number needs `float(…)` before you calculate with it.' : ''}`;
    return says(pick(p, {
      cap: `A CAP service reads no file while it runs. A table gets its first rows from \`db/data/<namespace>-<Entity>.csv\`, so rename ${tick(file)} like this, and put it there.`,
      ui5: `A page cannot open a file of the computer by itself. For made-up data put a JSON file into the app: \`new JSONModel("model/data.json")\`.`,
      browser: `The page gets its data from an address. A file beside the page works, too: ${tick(`fetch('${file}')`)}, when both come from the same server.`,
      http: () => `The program reads no file: its data come from an address${(/https?:\/\/[^\s"'`?{]+/.exec(p.code) || [])[0] ? ` (${tick((/https?:\/\/[^\s"'`?{]+/.exec(p.code) || [])[0])})` : ''}. To read ${tick(file)} instead, the call must go, and this takes its place:${js ? code(p, `import { readFileSync } from 'node:fs';\n\nconst text = readFileSync('${file}', 'utf8');`) : code(p, read)}`,
      db: `The program reads no file: its data come from a table in SAP HANA. To bring ${tick(file)} into this table, the SAP HANA database explorer has **Import Data**.`,
      ml: () => (has(p, /ConnectionContext/) ? `The data come from a table in SAP HANA. Put the file there first:${code(p, `import pandas as pd\n\ndataframe.create_dataframe_from_pandas(cc, pd.read_csv("${file}"), "ORDERS", force=True)`)}` : ''),
      all: () => `${what(p)} reads no file, so there is nothing to change.`,
    }), '');
  };

  /* ---------- a function, comments, waiting, a log ---------- */
  const noFunction = (q, p) => pick(p, {
    cap: 'The work stands in functions already: each handler is one, and CAP calls it when a request comes. What several handlers need can become a function of its own, above the class.',
    ui5: 'The work stands in functions already: each method of the controller is one, and the view calls them. A helper that several methods need gets a name with an underscore: `_showMessage: function (text) { … }`.',
    spring: 'The work stands in methods already: each one answers one address. The real work belongs into `OrderService`, so that this class stays short.',
    java: () => `In Java every piece of work is a method. Here it stands in \`main\`, and it can get one of its own:${code(p, 'static void greetAll(List<String> names) {\n    for (String name : names) {\n        System.out.println("Hello " + name);\n    }\n}')}\n\nThen \`main\` only calls it: \`greetAll(names);\``,
    web: () => (plainServer(p) ? 'The work stands in one function already: `createServer` calls it for each request. When it grows, each address can get a function of its own, for example `function health(req, res) { … }`, and the big one only chooses between them.' : 'The work stands in functions already: each route has one, and the service calls it when a request comes. What several routes need can become a function of its own, above the first route.'),
    agent: () => `The loop is worth a function, because the question is the only thing that changes:${code(p, 'def ask(question):\n    messages = [{"role": "user", "content": question}]\n    response = client.messages.create(\n        model="claude-sonnet-4-5", max_tokens=1024, tools=tools, messages=messages\n    )\n    while response.stop_reason == "tool_use":\n        …  # the loop as it stands now\n    return response.content[0].text')}`,
    llm: () => (has(p, /\bwhile True:/) ? `The program runs until somebody ends it, so the whole loop can only be a \`main\` function. What helps more is a function for one question:${code(p, 'def ask(question):\n    messages.append({"role": "user", "content": question})\n    response = client.chat.completions.create(model="gpt-4o", messages=messages)\n    answer = response.choices[0].message.content\n    messages.append({"role": "assistant", "content": answer})\n    return answer')}\n\nIn the loop only this stays: \`print("Bot:", ask(question))\`` : ''),
    all: () => `${what(p)} is so short that a function brings little. It is worth it as soon as the same steps are needed twice, or with other values.`,
  });
  const noDocs = (q, p) => pick(p, {
    java: () => `In Java these texts are called Javadoc. They stand above the class and above each method:${code(p, isSpring(p) ? '/**\n * Returns one order.\n *\n * @param id the number of the order\n * @return the order, or 404 when it does not exist\n */' : '/** Greets each person of a list. */')}\n\nThe editor shows them as soon as somebody uses the method.`,
    all: () => (py(p) ? '' : `Docstrings are a part of Python. In JavaScript the same thing is JSDoc, a comment that begins with \`/**\` above a function that has a name.${ownFns(p).length ? '' : ' This program has none, so nobody would see such a text in the editor.'} Say "Add comments", then each part gets its explanation.`),
  });
  const RETRYJS = 'async function again(work, times = 3) {\n  for (let attempt = 1; ; attempt++) {\n    try {\n      return await work();\n    } catch (error) {\n      if (attempt === times) throw error;\n      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));\n    }\n  }\n}';
  const noRetry = (q, p) => pick(p, {
    cap: () => (brain(p) ? 'The SDK of SAP can try again itself: `max_retries: 3` beside the name of the model, in the configuration of the client. (Gemini models do not know this setting.) The handler stays as it is.' : 'The database of the service stands beside it, so a second try brings nothing: when something fails, CAP takes the whole request back, and the caller can send it again. A call of another service is worth a second try, but this one makes none.'),
    spring: 'The class only calls `service`, in the same program, so a second try would fail in the same way. A call of another system is worth it: Spring has `@Retryable(maxAttempts = 3)` from the package `spring-retry`.',
    java: 'The program waits for nobody: it calls no service and no database. So a second try would give the same result.',
    web: 'The service calls nobody else, so a second try would give the same result. The page that calls it can try again.',
    llm: () => (py(p) ? 'The client tries again itself: `init_llm("gpt-5.4", max_retries=5)`. The default is 2, with a pause that grows. That helps when the service is busy (429) or not there for a moment (5xx).' : ''),
    js: () => (has(p, /\baxios\b|\bfetch\(/) ? `A small function that runs the call again is enough, with a pause that grows:${code(p, RETRYJS)}\n\n${has(p, /\baxios\b/) ? 'Then write `again(() => axios.post(…))` around the call.' : 'Then write `again(() => fetch(…))` around the call.'} Try again only when the service was not there or was busy (429, 5xx). A wrong password stays wrong.` : ''),
    all: () => `${what(p)} waits for nobody: it calls no service and no database. So a second try would give the same result.`,
  });
  const noTimeout = (q, p) => pick(p, {
    cap: () => (brain(p) ? 'The time limit belongs to the client of the model: `timeout: 30` beside the name of the model, in its configuration. (Gemini models do not know this setting.) For other services it stands in `package.json`: `cds.requires.<service>.credentials.requestTimeout`.' : 'This service calls no other system, only its own database, so there is nobody to wait for. For another service the limit stands in `package.json`: `cds.requires.<service>.credentials.requestTimeout`.'),
    spring: 'The class only calls `service`, in the same program. The time limit belongs to the place where another system is called: `RestClient` and `WebClient` have one, and for the database it is `spring.datasource.hikari.connection-timeout`.',
    web: 'The service itself waits only for `db`. The time limit belongs to the place where this connection is made. For the callers the server has one: `server.requestTimeout = 30_000`.',
    all: () => `${what(p)} waits for nobody: it calls no service and no database. So it needs no time limit.`,
  });
  const noLog = (q, p) => pick(p, {
    ui5: () => `UI5 has a log of its own. Add \`"sap/base/Log"\` to the list at the top and \`Log\` to the function, then:${code(p, 'Log.info("Button pressed", "count: " + model.getProperty("/count"));')}\n\nThe console of the browser shows these lines (F12), with the level that the address sets: \`?sap-ui-log-level=INFO\`.`,
    java: () => `In Java a logger is made once for each class:${code(p, 'private static final Logger LOG = LoggerFactory.getLogger(Main.class);\n\nLOG.info("Greeting {} people", names.size());'.replace(/Main/g, (/class (\w+)/.exec(p.code) || [])[1] || 'Main').replace('"Greeting {} people", names.size()', isSpring(p) ? '"Order {} was read", id' : '"Greeting {} people", names.size()'))}\n\n\`Logger\` and \`LoggerFactory\` come from \`org.slf4j\`${isSpring(p) ? ', which Spring Boot brings along' : ''}. The \`{}\` is filled only when the line is really written.`,
    browser: 'In the browser the log is the console: `console.info("Orders loaded", value.length);`. Only the person at this computer sees it (F12). To see errors of other people, the page must send them to a service.',
    all: () => (py(p) ? '' : `In a small JavaScript program \`console.info\` and \`console.error\` are the log: the first one goes to the output, the second one to the error output, so both can be kept apart. For more (time, level, JSON) there is the package \`pino\`: ${tick("const log = pino(); log.info({ count }, 'loaded');")}.`),
  });
  const noErrors = (q, p) => (java(p) && !isSpring(p) ? 'Nothing in this class can fail: the names stand in the code, and `println` throws nothing. As soon as it reads a file or calls a service, `try { … } catch (IOException e) { … }` belongs around that part.' : isSpring(p) ? `Two places are enough. When the order does not exist, the method answers with 404:${code(p, 'Order order = service.findById(id);\nif (order == null) {\n    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No order " + id);\n}\nreturn order;')}\n\nAnd one class catches what nobody expected, for all controllers:${code(p, '@RestControllerAdvice\npublic class Errors {\n    @ExceptionHandler(Exception.class)\n    public ResponseEntity<String> any(Exception e) {\n        return ResponseEntity.status(500).body("Something went wrong");\n    }\n}')}` : '');
  const noTypes = (q, p) => (kindOf(p) === 'web' ? 'The functions of the routes take nothing and give an answer of the framework back, so type hints would say nothing new. They help in the functions that do the work: `def summarize_text(text: str) -> str:`.' : '');
  const noSdk = (q, p) => (java(p) ? `${none(p)}, so there is nothing that SAP's SDK could take over. Ask for "a call of a model in Java", then you see how it looks with SAP's SDK.` : '');

  /* ---------- another language ---------- */
  const TWIN = [
    [/\bstreamlit\b/, 'Streamlit exists only for Python. In JavaScript the page is made of HTML with a small script, and an Express service calls the model.'],
    [/\bhana_ml\b/, 'The package `hana_ml` exists only for Python. In JavaScript `@sap/hana-client` runs the same work as SQL, for example `CALL _SYS_AFL.PAL_…`.'],
    [/\bsklearn\b|\bxgboost\b/, 'scikit-learn exists only for Python. The usual way: the model stays in Python behind a small web service ("Make a web service out of it"), and the JavaScript program calls it with `fetch`.'],
    [/\bpandas\b/, 'pandas exists only for Python. In JavaScript `csv-parse` reads the file, and a loop with a `Map` adds up the values of each group. For more than that the work is better done in the database.'],
    [/\bfastmcp\b|\bmcp\.server\b/i, 'For JavaScript there is a package of its own: `@modelcontextprotocol/sdk`. The idea is the same: `server.registerTool("get_leave_balance", { description, inputSchema }, async ({ employee_id }) => …)`.'],
    [/\blanggraph\b/, 'LangGraph exists for JavaScript, too: the package `@langchain/langgraph` with nearly the same names (`StateGraph`, `addNode`, `addEdge`, `compile`, `invoke`).'],
    [/\blangchain/, 'LangChain exists for JavaScript, too: `@langchain/openai`, `@langchain/core` and `langchain`, with nearly the same names. `llm.invoke(…)` becomes `await llm.invoke(…)`, and the settings stand in an object: `new ChatOpenAI({ model: "gpt-5-mini", temperature: 0.2 })`.'],
    [/\bhdbcli\b/, 'In JavaScript the package `@sap/hana-client` takes the place of `hdbcli`: `connection.exec("SELECT …", [value])` gives the rows.'],
    [/\btiktoken\b/, 'In JavaScript the package `js-tiktoken` counts the tokens: `getEncoding("cl100k_base").encode(text)`.'],
    [/\bcfenv\b/, 'In JavaScript the package `@sap/xsenv` reads the bound services: `xsenv.getServices({ hana: { label: "hana" } })`.'],
    [/\bai_core_client\b|\bai_api_client_sdk\b|\bai_core_sdk\b/, 'In JavaScript the package `@sap-ai-sdk/ai-api` does that: `ArtifactApi.artifactCreate(body, { "AI-Resource-Group": "default" }).execute()`.'],
    [/\bpytest\b/, 'In JavaScript the test runner is a part of Node.js: `import test from "node:test"` and `import assert from "node:assert/strict"`, started with `node --test`.'],
    [/\basyncio\b/, 'In JavaScript every program can wait: `asyncio.gather(…)` becomes `await Promise.all(…)`, `httpx` becomes `fetch`, and nobody needs `asyncio.run`. For the limit of five calls at the same time there is the package `p-limit`.'],
    [/\banthropic\b/, 'The package `@anthropic-ai/sdk` has the same names: `const message = await client.messages.create({ model, max_tokens, messages })`, and the answer stands in `message.content[0].text`.'],
    [/\bsqlite3\b/, 'Node.js brings SQLite along: `import { DatabaseSync } from "node:sqlite"`, then `new DatabaseSync("shop.db").prepare("SELECT …").all()` gives the rows as objects.'],
    [/\bjson\.load\(/, 'A JSON file needs no package: `JSON.parse(readFileSync("orders.json", "utf8"))`. The totals stand in an object: `totals[order.region] = (totals[order.region] ?? 0) + order.amount;`, and `Object.entries(totals)` goes through them.'],
    [/\bgen_ai_hub\b/, 'For JavaScript SAP has a package of its own: `@sap-ai-sdk/orchestration`. Ask for "a call of a model in JavaScript", then you see the same call.'],
    [/\bCounter\(/, 'JavaScript has no `Counter`. A `Map` counts instead: `counts.set(word, (counts.get(word) ?? 0) + 1)`, and `[...counts].sort((a, b) => b[1] - a[1]).slice(0, 3)` gives the three most frequent ones.'],
    [/\bimport csv\b/, 'In JavaScript the package `csv-parse/sync` reads the file: `parse(readFileSync("sales.csv"), { columns: true })` gives one object for each row. The loop that adds up stays the same.'],
  ];
  const OWN = [
    [p => has(p, /\bdef \w*retry\w*\(/), `In JavaScript a function gets the work as another function:${'\u0001'}`, RETRYJS.replace('again', 'retry')],
    [p => has(p, /\bdef fib\w*\(/), 'In JavaScript it looks like this:\u0001', 'export function fibonacci(n) {\n  let a = 0;\n  let b = 1;\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}'],
    [p => has(p, /\bdef \w*palindrome\w*\(/), 'In JavaScript it looks like this:\u0001', "export function isPalindrome(text) {\n  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, '');\n  return clean === [...clean].reverse().join('');\n}"],
    [p => has(p, /\bclass Stack\b/), 'In JavaScript a list is a stack already: `push` puts on top, `pop` takes from the top. As a class:\u0001', 'export class Stack {\n  #items = [];\n  push(item) { this.#items.push(item); }\n  pop() {\n    if (!this.#items.length) throw new Error(\'The stack is empty\');\n    return this.#items.pop();\n  }\n  get size() { return this.#items.length; }\n}'],
    [p => has(p, /\bclass Conversation\b/) && has(p, /\bllm\.invoke\(self\.messages\)/), 'The class looks nearly the same. What is new is `async` and `await`, because in JavaScript nothing stands still while a model answers:\u0001', "export class Conversation {\n  constructor(system) {\n    this.messages = [{ role: 'system', content: system }];\n  }\n\n  async ask(text) {\n    this.messages.push({ role: 'user', content: text });\n    const reply = (await llm.invoke(this.messages)).content;\n    this.messages.push({ role: 'assistant', content: reply });\n    return reply;\n  }\n}\n\nconst chat = new Conversation('Be short.');\nconsole.log(await chat.ask('Hello'));"],
    [p => has(p, /\bdef bubble_?sort\w*\(/), 'In JavaScript it looks like this:\u0001', 'export function bubbleSort(items) {\n  const a = [...items];\n  for (let i = 0; i < a.length; i++) {\n    for (let j = 0; j < a.length - 1 - i; j++) {\n      if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];\n    }\n  }\n  return a;\n}'],
    [p => has(p, /^\s*\w+\s*=\s*\[\w+ \*\* 2 for \w+ in range\(1, 6\)\]/m), 'JavaScript has no list comprehension, `map` does the same:\u0001', 'const squares = [1, 2, 3, 4, 5].map((x) => x ** 2);\nconsole.log(squares);'],
  ];
  const noTranslation = (q, p) => {
    const to = /\btypescript\b/.test(q) ? 'TypeScript' : /\b(?:javascript|node(?:\.?js)?|js)\b/.test(q) ? 'JavaScript' : /\bpython\b/.test(q) ? 'Python' : /\b(java|abap|c#|go|kotlin|rust|php|c\+\+)\b/.test(q) ? 'other' : ''; if (!to) return '';
    if (java(p)) return to === 'other' ? '' : `The practice model reads Java, but it cannot translate it. ${to === 'Python' ? 'In Python' : 'In JavaScript'} the same program is shorter, because nobody needs a class around it:${isSpring(p) ? (to === 'Python' ? code(p, 'from fastapi import FastAPI\n\napp = FastAPI()\n\n\n@app.get("/orders/{order_id}")\ndef get_order(order_id: int):\n    return orders[order_id]', 'python') : code(p, "import express from 'express';\n\nconst app = express();\napp.use(express.json());\n\napp.get('/orders/:id', (req, res) => res.json(orders.get(req.params.id)));\n\napp.listen(process.env.PORT || 3000);", 'js')) : (to === 'Python' ? code(p, 'names = ["Asha", "Ben", "Chris"]\nfor name in names:\n    print("Hello", name)', 'python') : code(p, "const names = ['Asha', 'Ben', 'Chris'];\nfor (const name of names) console.log('Hello', name);", 'js'))}`;
    if (!py(p) || !/Script$/.test(to)) return ''; const own = OWN.find(([f]) => f(p)); if (own) return own[1].replace('\u0001', code(p, own[2], 'js'));
    const all = TWIN.filter(([r]) => r.test(p.code)), l = (has(p, /\bsklearn\b/) ? all.slice(0, 1) : all).map(x => x[1]).slice(0, 2), more = 'The practice model translates only simple programs line by line, and this one is more than that.';
    const known = !all.length && ownFns(p).length === 1 && F.codeTwin && F.codeTwin(p.code, false); if (known) return `JavaScript has no short form for every line of this program. This is the usual code for the same task:${code(p, known.code, 'js')}`;
    const last = ownFns(p).length > 1 ? 'Paste one function alone, then I try to translate that.' : ['text', 'elsewhere'].includes(brain(p)) && !has(p, /gen_ai_hub/) ? 'Or ask for "a call of a model in JavaScript", then you get a whole program.' : '';
    return says(more, l.length > 1 ? `What takes the place of the packages:\n\n${l.map(x => `- ${x}`).join('\n')}${last ? '\n\n' : ''}` : l.length ? `${l[0]}${last ? '\n\n' : ''}` : '', last).replace(/\n\n /g, '\n\n');
  };

  /* ---------- a test ---------- */
  const noTest = (q, p) => pick(p, {
    cap: () => `A CAP service is tested through its requests, with the test server of CAP:${code(p, "const cds = require('@sap/cds');\n\ndescribe('orders', () => {\n  const { POST } = cds.test(__dirname + '/..');\n\n  it('refuses an order without enough stock', async () => {\n    await expect(POST('/odata/v4/orders/Orders', { book_ID: 201, quantity: 9999 }))\n      .rejects.toMatchObject({ response: { status: 409 } });\n  });\n});", 'js')}\n\nThe path and the numbers are examples: take those of your service. \`npm add -D @cap-js/cds-test\` brings the test server, \`npx jest\` runs it.`,
    ui5: () => `UI5 brings QUnit along. A stand-in for the view is enough to test one method:${code(p, 'QUnit.test("onPress counts", function (assert) {\n  const model = new JSONModel({ count: 0 });\n  const controller = new Main();\n  controller.getView = () => ({ getModel: () => model });\n  controller.onPress();\n  assert.strictEqual(model.getProperty("/count"), 1);\n});', 'js')}`,
    spring: () => `Spring tests a controller without a real server, and \`service\` becomes a stand-in:${code(p, '@WebMvcTest(OrderController.class)\nclass OrderControllerTest {\n    @Autowired MockMvc mvc;\n    @MockitoBean OrderService service;\n\n    @Test\n    void readsOneOrder() throws Exception {\n        when(service.findById(1L)).thenReturn(new Order());\n        mvc.perform(get("/orders/1")).andExpect(status().isOk());\n    }\n}')}`,
    java: () => (/CLIENT\.chatCompletion\(\)/.test(p.code) && F.sdk && F.sdk.javaTest && F.sdk.javaTest(p.code, 'Hello')) || 'The program only prints, and a test cannot see that. Move the work into a method that gives its result back, for example `static String greet(String name)`. Then JUnit checks it: `assertEquals("Hello Asha", Main.greet("Asha"));`.',
    db: () => (has(p, /ConnectionContext/) ? 'This program needs a database, so a normal test cannot run it. What is worth checking after each run: the number of rows and the names of the columns, for example `assert df.count() == len(data)`. Write such checks as `assert` lines at the end, and let them run in the space for tests.' : ''),
    ml: () => (has(p, /hana_ml|ConnectionContext/) ? 'This program needs a database, so a normal test cannot run it. What is worth checking after each run: the number of rows, the names of the columns, and that the accuracy is not worse than last time. Write these checks as `assert` lines at the end, and let them run in the space for tests.' : 'A test for training asks for a rule and not for an exact number: with a small table in which the answer is obvious, the accuracy must be above 0.9. Say "Put it into a function" first, then the test can hand over this small table.'),
    agent: 'A test must not call the real model: that costs money, and the answer changes. Put the loop into a function that gets `client` as a parameter. The test then hands over a stand-in (`MagicMock`) with two prepared answers: first the call of the tool, then the text.',
    rag: 'A test must not call the real model. Say "Put it into a function" first, with the store and the model as parameters. The test then hands over a small store with three texts and a stand-in for the model, and checks that the right text arrives in the prompt.',
    llm: () => (py(p) ? (has(p, /\binput\(/) ? 'A test cannot type into a loop. Say "Put it into a function" first: a function for one question can be tested with a stand-in instead of the real model.' : ownFns(p).length ? 'A test must not call the real model: that costs money, and the answer changes. Give the function its client as a parameter. The test then hands over a stand-in (`MagicMock`) with an answer that you know.' : 'A test must not call the real model: that costs money, and the answer changes. Say "Put it into a function" first, then the test can put a stand-in in the place of the model.') : 'A test must not call the real model. Put the call into a function that gets `client` as a parameter, then the test hands over a stand-in: `{ chatCompletion: async () => ({ getContent: () => \'Paris\' }) }`. `node --test` runs it.'),
    table: 'The program reads its file at once, so a test cannot give it other data. Say "Put it into a function" first: then the test writes a small file with three rows and compares the result.',
    web: () => { const at = (/req\.url === ["']([^"']+)["']/.exec(p.code) || [0, '/'])[1], port = (/\|\|\s*(\d{4,5})/.exec(p.code) || [0, '3000'])[1]; return `A server is tested with real requests while it runs. Save this as \`server.test.js\`:${code(p, `const test = require('node:test');\nconst assert = require('node:assert/strict');\n\nconst url = 'http://localhost:${port}';\n\ntest('${at} answers', async () => {\n  const response = await fetch(\`\${url}${at}\`);\n  assert.equal(response.status, 200);\n});\n\ntest('an unknown address gives 404', async () => {\n  const response = await fetch(\`\${url}/nothing\`);\n  assert.equal(response.status, 404);\n});`, 'js')}\n\nStart the server in one terminal (\`node main.js\`), and the test in another one: \`node --test\`.`; },
    all: () => (py(p) ? '' : has(p, /\.reduce\(|\+=/) ? 'The program runs from top to bottom, and a test cannot call it. Say "Put it into a function" first, so that the function gives its result back. Then `node --test` checks it with a small list whose result you know: `assert.equal(getTotal([{ amount: 50 }, { amount: 80 }]), 130);`' : 'The program only prints, and a test cannot see that. Move the text into a function that gives it back, for example `const greet = (name) => `Hello ${name}`;`. Then `node --test` checks it: `assert.equal(greet(\'Asha\'), \'Hello Asha\');`'.replace(/`const greet = \(name\) => `Hello \$\{name\}`;`/, tick('const greet = (name) => `Hello ${name}`;'))),
  });

  /* ---------- which wish is it? The first text counts ---------- */
  const ADD = '(?:add|include|write|create|insert|make|build|implement|put|use|with|give|need|have)\\b.*\\b';
  const ROUTE = re(`${ADD}(?:routes?|endpoints?)\\b.{0,50}`), FIELD = re(`${ADD}(?:field|property|attribute|column)s?\\b.{0,40}`), LOGIN = re(`${ADD}(?:log ?in|authentication|authori[sz]ation|api[- ]?key|password|auth|sso|xsuaa|oauth)\\b.{0,40}`, '(?:protect|secure) .{2,40}');
  const CORS = re('(?:add|enable|allow|use|configure|set up|with|activate)\\b.{0,12}\\bcors\\b.{0,30}'), DB = re('(?:save|write|store|export|put|load|upload|insert|keep|send|use|connect)\\b.*\\b(?:hana|database|db)\\b.{0,30}'), FUNCTION = re('(?:put|turn|make|wrap|move|convert|pack|change|rewrite)\\b.*\\bfunctions?\\b.{0,30}', 'as a function');
  const DOCS = re(`${ADD}(?:doc ?strings?|jsdoc|javadoc|documentation)\\b.{0,30}`), RETRY = re(`${ADD}(?:retry|retries|retry logic)\\b.{0,30}`, '(?:let it |make it )?(?:try (?:it )?again|retry)\\b.{0,50}'), TIMEOUT = re('(?:add|set|use|with|include)\\b.*\\btime ?(?:out|limit)s?\\b.{0,40}');
  const LOG = re(`${ADD}(?:logs?|logging|logger)\\b.{0,30}`, 'log .{2,40}'), ERRORS = re(`${ADD}(?:error|exception)s? ?(?:handling|handler|checks?)\\b.{0,30}`, '(?:handle|catch) .{0,20}(?:errors?|exceptions?).{0,20}'), TYPES = re(`${ADD}types?(?: hints?| annotations?)?\\b.{0,20}`), SDK = /\bsap(?:'s)? (?:ai )?(?:cloud )?(?:sdk|generative|gen ai|ai core)\b/;
  const LANGUAGE = re('(?:rewrite|translate|convert|write|port|change|show|give|turn|make|do)\\b.*\\b(?:in|to|into|as)\\b (?:javascript|typescript|node(?:\\.?js)?|js|python|java|abap|c#|go|kotlin|rust|php)', 'in (?:javascript|typescript|node(?:\\.?js)?|js|python|java)', '(?:javascript|typescript|python)(?: version)?'), TEST = re(`${ADD}(?:unit |automatic )?tests?\\b.{0,40}`, 'test (?:it|this|the .{2,20})'), SET = /^(?:(?:please|can you|now) )*(?:set|change|make|put|increase|raise|reduce|lower|decrease|turn|use|add|with|give)\b/;
  const TABLE = [
    [q => M.STREAM.test(q), noStream], [q => SETTING.test(q) && SET.test(q), noSetting], [q => USE.test(q), noModel], [q => M.CHAT.test(q), noChat], [q => fileIn(q), noFile], [q => LANGUAGE.test(q), noTranslation],
    [q => ROUTE.test(q), noRoute], [q => LOGIN.test(q), noLogin], [q => CORS.test(q), noCors], [q => DB.test(q), noDb], [q => FIELD.test(q), noField], [q => DOCS.test(q), noDocs], [q => TYPES.test(q), noTypes], [q => RETRY.test(q), noRetry], [q => TIMEOUT.test(q), noTimeout], [q => LOG.test(q), noLog], [q => ERRORS.test(q), noErrors], [q => SDK.test(q) && USE.test(q.replace(/^rewrite|^convert|^port/, 'use')), noSdk],
    [q => M.CHECK.test(q), noCheck], [q => M.SAVE.test(q), noSave], [q => TEST.test(q), noTest], [q => FUNCTION.test(q), noFunction], [q => M.FIRST.test(q), (q, p) => ofList(q, p, 'first')], [q => M.ORDER.test(q), (q, p) => ofList(q, p, 'order')], [q => M.AVERAGE.test(q), (q, p) => ofList(q, p, 'average')], [q => M.CHART.test(q), (q, p) => ofList(q, p, 'chart')], [q => M.ASK.test(q), noInput], [q => SET.test(q), noValue],
  ];
  F.nofitKit = { brain, lost, none, offer, what, language, says };
  F.wishMisfit = (q0, p) => {
    if (!p.rd) return ''; const q = small(q0); if (q.length > 160) return '';
    for (const [is, say] of TABLE) { const t = is(q) ? say(q, p, q0) : ''; if (t) return t; }
    return '';
  };
})();
