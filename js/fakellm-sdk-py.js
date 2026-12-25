/* MyBTP: the Python programs of js/fakellm-sdk.js: SAP's SDK with the orchestration service (gen_ai_hub.orchestration_v2), the direct
   clients for GPT, Claude and Gemini, LangChain and LangGraph, embeddings, RAG with SAP HANA Cloud, batch jobs, deployments, Streamlit.
   Class names: https://sap.github.io/ai-sdk/docs/python/overview. Each program runs in MyBTP's notebook (tests/flows.js). */
(function () {
  const K = FakeLLM.sdk; const WIDTH = 88; const q = s => JSON.stringify(String(s)); const lines = (...l) => l.filter(x => x !== null && x !== undefined && x !== false).join('\n');
  // blocks of code with one empty line between them, two around a function
  const join = l => l.filter(Boolean).reduce((a, x) => (a ? `${a}${/^(?:def|class|async def|@)/.test(x) || /^(?:def|class|async def|@)/.test(a.split(/\n\n+(?=\S)/).pop()) ? '\n\n\n' : '\n\n'}${x}` : x), '');

  /* ---------- pieces of Python ---------- */
  const from = (mod, names) => {
    const l = [...new Set(names)].sort((a, b) => (a < b ? -1 : 1)); const one = `from ${mod} import ${l.join(', ')}`; if (one.length <= WIDTH) return one;
    const rows = ['   ']; l.forEach(n => { const r = rows[rows.length - 1]; if (`${r} ${n},`.length > WIDTH) rows.push(`    ${n},`); else rows[rows.length - 1] = `${r} ${n},`; }); return `from ${mod} import (\n${rows.join('\n')}\n)`;
  };
  // a long text as several short ones in brackets
  const chunks = (s, max) => { const l = ['']; String(s).split(/(?<=\s)/).forEach(w => { const last = l[l.length - 1]; if (q(last + w).length > max || (/[.!?:]\s$/.test(last) && last.length * 2 > max)) l.push(w); else l[l.length - 1] += w; }); return l; };
  const text = (s, indent, used, close = '') => (indent + used + q(s).length <= WIDTH ? q(s) : `(\n${chunks(s, WIDTH - indent - 4).map(x => ' '.repeat(indent + 4) + q(x)).join('\n')}${close}\n${' '.repeat(indent)})`);
  const set = (name, s) => `${name} = ${text(s, 0, name.length + 3)}`;
  // dictionaries and lists. { raw: 'code' } goes in as it is
  const show = (v, indent = 0, used = 0) => {
    const flat = x => (x === null ? 'None' : x.raw !== undefined ? x.raw : typeof x === 'boolean' ? (x ? 'True' : 'False') : typeof x === 'number' ? String(x) : typeof x === 'string' ? q(x) : Array.isArray(x) ? `[${x.map(flat).join(', ')}]` : `{${Object.entries(x).map(([k, y]) => `${q(k)}: ${flat(y)}`).join(', ')}}`);
    const one = flat(v); if (typeof v === 'string') return text(v, indent, used); if (typeof v !== 'object' || v === null || v.raw !== undefined || indent + used + one.length <= WIDTH) return one; const sp = ' '.repeat(indent + 4);
    return Array.isArray(v) ? `[\n${v.map(x => `${sp}${show(x, indent + 4, 1)},`).join('\n')}\n${' '.repeat(indent)}]` : `{\n${Object.entries(v).map(([k, x]) => `${sp}${q(k)}: ${show(x, indent + 4, q(k).length + 3)},`).join('\n')}\n${' '.repeat(indent)}}`;
  };
  K.py = { from, set, show, q };
  const schema = props => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
  const dict = data => `{${Object.entries(data).map(([k, v]) => `${q(k)}: ${typeof v === 'number' ? v : q(v)}`).join(', ')}}`;
  const lookup = x => [`    data = ${dict(x.data)}  # your data`, `    return data.get(${x.arg}, ${typeof x.none === 'number' ? x.none : q(x.none)})`];
  const typeOf = x => (typeof x.none !== 'number' ? 'str' : Object.values(x.data).every(Number.isInteger) ? 'int' : 'float');
  // several functions: a dictionary finds the one that the model wants
  const FUNCTIONS = l => { const one = `functions = {${l.map(x => `${q(x.name)}: ${x.name}`).join(', ')}}`; return one.length <= WIDTH ? one : `functions = {\n${l.map(x => `    ${q(x.name)}: ${x.name},`).join('\n')}\n}`; }; const wanted = l => (l.length > 1 ? 'functions[call.function.name]' : l[0].name);
  const PIP = '`pip install "sap-ai-sdk-gen[all]"`'; const KEY = 'The service key of SAP AI Core in the environment variable `AICORE_SERVICE_KEY` (the whole JSON text)';
  const ORCH = 'A running deployment of the orchestration service. The resource group `default` has one, and the model itself needs no deployment'; const DEP = m => `A running deployment of \`${m}\` in SAP AI Core`;
  const RUN = 'In MyBTP you can run it in a notebook in SAP Business Application Studio';

  /* ---------- the orchestration service ---------- */
  const ANSWER = 'result.final_result.choices[0].message.content', PIECE = 'chunk.final_result.choices[0].delta.content or ""', TOKENS = 'print("Tokens:", result.final_result.usage.total_tokens)';
  const push = (code, n = 4) => code.split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');
  // the second model of a fallback: another provider than the first one
  const second = w => (/claude/.test(w.model) ? 'gpt-5-mini' : 'anthropic--claude-4.6-sonnet');
  // the parameters of the model. A model that thinks needs room for that
  const paramsOf = w => {
    const has = k => w.parts.includes(k), m = model(w.model) || {}; const p = has('effort') ? { reasoning_effort: 'high' } : {}; if (!has('params')) return p;
    return Object.assign(p, ModelParams.sampling(m, p) ? { max_tokens: ModelParams.thinks(m, p) ? 2000 : 500, temperature: 0.2 } : { [m.provider === 'OpenAI' ? 'max_completion_tokens' : 'max_tokens']: 2000 });
  };
  // the modules around the model: { names to import, code above the configuration, key of ModuleConfig }
  const MODULES = {
    mask: w => ({
      names: ['DPIStandardEntity', 'MaskingMethod', 'MaskingModuleConfig', 'MaskingProviderConfig', 'ProfileEntity'].concat(w.parts.some(p => /^(?:image|file)$/.test(p)) ? ['MaskFileInputMethod'] : []), key: 'masking',
      code: lines('masking = MaskingModuleConfig(providers=[MaskingProviderConfig(', `    method=MaskingMethod.${w.anon ? 'ANONYMIZATION' : 'PSEUDONYMIZATION'},`, '    entities=[', ...['person', 'email', ...(w.hide || [])].map(k => `        DPIStandardEntity(type=ProfileEntity.${k.toUpperCase().replace(/-/g, '_')}),`), '    ],', w.parts.some(p => /^(?:image|file)$/.test(p)) ? '    mask_file_input_method=MaskFileInputMethod.ANONYMIZATION,' : null, ')])'),
    }),
    filter: () => ({
      names: ['AzureContentSafetyInput', 'AzureContentSafetyInputFilterConfig', 'AzureContentSafetyOutput', 'AzureContentSafetyOutputFilterConfig', 'AzureThreshold', 'FilteringModuleConfig', 'InputFiltering', 'OutputFiltering'], key: 'filtering',
      code: lines('strict = dict(', '    hate=AzureThreshold.ALLOW_SAFE, self_harm=AzureThreshold.ALLOW_SAFE,', '    sexual=AzureThreshold.ALLOW_SAFE, violence=AzureThreshold.ALLOW_SAFE,', ')', 'filtering = FilteringModuleConfig(', '    input=InputFiltering(filters=[AzureContentSafetyInputFilterConfig(', '        config=AzureContentSafetyInput(**strict, prompt_shield=True))]),', '    output=OutputFiltering(filters=[AzureContentSafetyOutputFilterConfig(', '        config=AzureContentSafetyOutput(**strict))]),', ')'),
    }),
    ground: () => ({
      names: ['DataRepositoryType', 'DocumentGroundingConfig', 'DocumentGroundingFilter', 'DocumentGroundingPlaceholders', 'GroundingModuleConfig', 'GroundingSearchConfig'], key: 'grounding',
      code: lines('grounding = GroundingModuleConfig(config=DocumentGroundingConfig(', '    filters=[DocumentGroundingFilter(', '        id="my-documents",', '        data_repository_type=DataRepositoryType.VECTOR,', '        data_repositories=["*"],', '        search_config=GroundingSearchConfig(max_chunk_count=5),', '    )],', '    placeholders=DocumentGroundingPlaceholders(input=["question"], output="context"),', '))'),
    }),
    translate: () => ({
      names: ['InputTranslationConfig', 'OutputTranslationConfig', 'SAPDocumentTranslationInput', 'SAPDocumentTranslationOutput', 'TranslationModuleConfig'], key: 'translation',
      code: lines('translation = TranslationModuleConfig(', '    input=SAPDocumentTranslationInput(config=InputTranslationConfig(', '        source_language="de-DE", target_language="en-US")),', '    output=SAPDocumentTranslationOutput(config=OutputTranslationConfig(', '        source_language="en-US", target_language="de-DE")),', ')'),
    }),
  };
  /* the lines that call the service. t = K.taskOf(w): the placeholder is t.key, the example t.value */
  const callOf = (w, t) => {
    const has = k => w.parts.includes(k); const json = has('json'), stream = has('stream'); const run = has('retry') ? 'run_with_retries' : 'run'; const long = !!t.key && (has('stream') ? 35 : w.func || has('retry') ? 60 : 43) - q(t.key).length < q(t.value).length; const val = long ? t.key : q(t.value); const given = long ? set(t.key, t.value) : '';
    const values = x => `{${q(t.key)}: ${x}}`; const args = (v, h) => [v ? `placeholder_values=${v}` : '', h ? `history=${h}` : ''].filter(Boolean).join(', '); const result = json ? `json.loads(${ANSWER})` : ANSWER; const type = json ? 'dict' : 'str';
    // blocked by a filter, or an error of the service
    const safe = code => (has('filter') || has('retry') ? lines('try:', push(code), 'except OrchestrationError as error:', has('filter') ? '    print("Blocked or failed:", error.message)' : '    print("Failed:", error.code, error.message)') : code);
    const say = (h, kept) => lines(h == null ? 'for chunk in stream:' : `for chunk in service.stream(${h}):`, ...(kept ? [`    piece = ${PIECE}`, '    print(piece, end="", flush=True)', '    answer += piece'] : [`    print(${PIECE}, end="", flush=True)`]), has('usage') ? '    usage = chunk.final_result.usage or usage' : null, 'print()');
    const told = 'print("Tokens:", usage.total_tokens)';
    if (has('tools')) {
      const l = K.toolsOf(w), wide = !has('history') && q(t.value).length > 62; const memory = has('history'); const work = lines(`${w.loop && !stream && !memory ? 'while' : 'if'} message.tool_calls:`, '    turn = result.intermediate_results.templating + [message]', '    for call in message.tool_calls:', '        print("The model asks for", call.function.name, call.function.arguments)', `        output = ${wanted(l)}.execute(**call.function.parse_arguments())`, '        turn.append(ToolChatMessage(content=str(output), tool_call_id=call.id))');
      const first = h => lines(`result = service.${run}(${args('values', h)})`, 'message = result.final_result.choices[0].message');
      if (!memory) return [lines(wide ? set(t.key, t.value) : null, `values = ${values(wide ? t.key : q(t.value))}`, first('')), stream ? lines(has('usage') ? 'usage = result.final_result.usage' : null, work, push(lines(`stream = service.stream(config=streaming, ${args('values', 'turn')})`, say(null))), 'else:', '    print(message.content)') : lines(work, `    result = service.${run}(${args('values', 'turn')})`, w.loop ? '    message = result.final_result.choices[0].message' : null), stream ? (has('usage') ? told : '') : lines(`print(${ANSWER})`, has('usage') ? TOKENS : null)];
      const end = ['    history.extend([UserMessage(content=text), AssistantMessage(content=answer)])'];
      return ['history = []', stream ? lines('def chat(text: str) -> None:', `    values = ${values('text')}`, push(first('history')), '    answer = message.content or ""', push(work), push(lines('stream = service.stream(', `    config=streaming, ${args('values', 'turn')})`, say(null, true)), 8), '    else:', '        print(answer)', ...end) : lines('def chat(text: str) -> str:', `    values = ${values('text')}`, push(first('history')), push(work), `        result = service.${run}(${args('values', 'turn')})`, `    answer = ${ANSWER}`, ...end, has('usage') ? push(TOKENS) : null, '    return answer'), lines(...t.chat.map(x => (stream ? `chat(${q(x)})` : `print(chat(${q(x)}))`)))];
    }
    if (has('history')) {
      const body = stream ? lines('    answer = ""', has('usage') ? '    usage = None' : null, push(say(args(values('text'), 'history'), true)), has('usage') ? push(told) : null) : lines(`    result = service.${run}(${args(values('text'), 'history')})`, `    answer = ${ANSWER}`, has('usage') ? push(TOKENS) : null);
      const turns = t.chat.map((x, i) => [i ? 'follow_up' : t.key, x]); const wide = q(t.chat[0]).length > 76; const show1 = x => (stream ? `chat(${x})` : `print(chat(${x}))`);
      return ['history = []', lines(`def chat(text: str) -> ${stream ? 'None' : 'str'}:`, body, '    history.extend([UserMessage(content=text), AssistantMessage(content=answer)])', stream ? null : '    return answer'), wide ? set(turns[0][0], turns[0][1]) : '', safe(lines(...turns.map(([, x], i) => show1(!i && wide ? turns[0][0] : q(x)))))];
    }
    if (has('async')) {
      if (stream) return [lines(`async def ${t.fn}(${t.key}: str) -> None:`, `    async for chunk in await service.astream(placeholder_values=${values(t.key)}):`, `        print(${PIECE}, end="", flush=True)`, '    print()'), given, `asyncio.run(${t.fn}(${val}))  # in a notebook: await ${t.fn}(${long ? t.key : '...'})`];
      const all = `${t.key}s`; const list = [t.value, ...t.more]; const one = `    ${all} = [${list.map(q).join(', ')}]`;
      return [lines(`async def ${t.fn}(${t.key}: str) -> ${type}:`, `    result = await service.${has('retry') ? 'arun_with_retries' : 'arun'}(placeholder_values=${values(t.key)})`, has('usage') ? push(TOKENS) : null, `    return ${result}`),
        lines('async def main():', one.length <= WIDTH ? one : lines(`    ${all} = [`, ...list.map(x => `        ${text(x, 8, 1)},`), '    ]'), `    answers = await asyncio.gather(*(${t.fn}(x) for x in ${all}))`, `    for ${t.key}, answer in zip(${all}, answers):`, `        print(${t.key}, answer, sep="\\n  ")`), 'asyncio.run(main())  # in a notebook: await main()'];
    }
    if (has('csv')) {
      const col = { summarize: 'summary', translate: 'translation', sentiment: 'sentiment', classify: 'category', reply: 'reply', correct: 'corrected' }[w.task] || 'answer'; const f = fileOf(w, t);
      const def = lines(`def ${t.fn}(${t.key}: str) -> ${type}:`, `    result = service.${run}(placeholder_values=${values(t.key)})`, `    return ${result}`);
      return [def, ...table(f, json ? { rows: `row.update(${t.fn}(row["text"]))`, frame: `table = table.join(pd.DataFrame(table["text"].map(${t.fn}).tolist()))` } : { rows: `row[${q(col)}] = ${t.fn}(row["text"])`, frame: `table[${q(col)}] = table["text"].map(${t.fn})` })];
    }
    if (has('cache')) return [lines('for question in ["How many days of leave do I have?", "Who approves my leave?"]:', '    result = service.run(placeholder_values={"question": question})', '    print(result.final_result.choices[0].message.content)', ...(marks(w) || own(w) ? ['    details = result.final_result.usage.prompt_tokens_details'] : []), marks(w) ? '    print("written:", details.cache_creation_tokens, "read:", details.cached_tokens)' : own(w) ? '    print("read from the cache:", details.cached_tokens)' : null)];
    if (stream) return [given, safe(lines(json ? 'answer = ""' : null, has('usage') ? 'usage = None' : null, say(args(t.key ? values(val) : ''), json), has('usage') ? told : null, json ? `data = json.loads(answer)  # complete only at the end` : null, json ? printed(w) : null))];
    // a function, and one call of it
    if ((w.func || has('retry')) && t.key) return [lines(`def ${t.fn}(${t.key}: str) -> ${type}:`, has('retry') ? '    # busy (429) or an error of the service (5xx): wait and try again' : null, `    result = service.${run}(placeholder_values=${values(t.key)})`, has('usage') ? push(TOKENS) : null, `    return ${result}`), given, safe(`print(${t.fn}(${val}))`)];
    return [given, safe(lines(`result = service.${run}(${args(t.key ? values(val) : '')})`, json ? `data = ${result}` : `print(${ANSWER})`, json ? printed(w) : null, has('usage') || has('effort') ? 'usage = result.final_result.usage' : null, has('usage') ? 'print("Input:", usage.prompt_tokens, "Output:", usage.completion_tokens)' : null, has('effort') ? 'print("Tokens for thinking:", usage.completion_tokens_details.reasoning_tokens)' : null, has('fallback') ? 'print("Answered by", result.final_result.model)' : null))];
  };
  const printed = w => `print(${K.shapeOf(w).pick.map(k => `data[${q(k)}]`).join(', ')})`;
  // Claude and Nova cache what the request marks, the models of OpenAI cache long beginnings by themselves
  const marks = w => /^(?:Anthropic|Amazon)$/.test((model(w.model) || {}).provider), own = w => (model(w.model) || {}).provider === 'OpenAI';
  // a table on disk: the csv module, or pandas for "Excel" and "pandas"
  const fileOf = (w, t) => { const xl = /\bexcel\b/i.test(w.topic || ''); return { name: `${t.key}s.${xl ? 'xlsx' : 'csv'}`, xl, pandas: xl || /\bpandas\b|\bdata ?frame\b/i.test(w.topic || '') }; };
  const table = (f, step) => (f.pandas ? [lines(`table = pd.${f.xl ? 'read_excel' : 'read_csv'}(${q(f.name)})`, step.frame, `table.${f.xl ? 'to_excel("result.xlsx"' : 'to_csv("result.csv"'}, index=False)`, 'print(table)')]
    : [lines(`with open(${q(f.name)}, newline="", encoding="utf-8") as source:`, '    rows = list(csv.DictReader(source))'), step.all || lines('for row in rows:', `    ${step.rows}`), lines('with open("result.csv", "w", newline="", encoding="utf-8") as target:', '    writer = csv.DictWriter(target, fieldnames=rows[0].keys())', '    writer.writeheader()', '    writer.writerows(rows)', 'print(len(rows), "rows are in result.csv")')]);
  // the modules of Python that the code uses
  const STD = [['asyncio', /\basyncio\./], ['csv', /\bcsv\./], ['json', /\bjson\./], ['math', /\bmath\./], ['os', /\bos\./], ['time', /\btime\.sleep/]]; const imports = code => STD.filter(([, re]) => re.test(code)).map(([m]) => `import ${m}`).join('\n');

  const TWO = lines('config = OrchestrationConfig(modules=modules)', 'streaming = OrchestrationConfig(', '    modules=modules, stream=GlobalStreamOptions(enabled=True),', ')');
  const orch = w => {
    const has = k => w.parts.includes(k); const t = K.taskOf(w); const names = ['LLMModelDetails', 'ModuleConfig', 'OrchestrationConfig', 'OrchestrationService', 'PromptTemplatingModuleConfig']; const before = [], keys = [], options = []; const needs = [PIP, KEY];
    const msg = (cls, s) => { const one = `    ${cls}(content=${q(s)}),`; return one.length <= WIDTH ? one : `    ${cls}(content=(\n${chunks(s, WIDTH - 8).map(x => `        ${q(x)}`).join('\n')}\n    )),`; };
    /* the prompt */
    let sys = msg('SystemMessage', t.sys); let user = msg('UserMessage', has('ground') ? `Question: {{?${t.key}}}\n\nContext: {{?context}}` : `{{?${t.key}}}`);
    if (has('image') || has('file')) { const cls = has('image') ? 'ImageItem' : 'FileItem', file = has('image') ? 'photo.png' : 'document.pdf'; names.push(cls); user = `    UserMessage(content=[${cls}.from_file(${q(file)}), ${q(t.ask)}]),`; if (user.length > WIDTH) user = lines('    UserMessage(content=[', `        ${cls}.from_file(${q(file)}),`, `        ${q(t.ask)},`, '    ]),'); needs.push(`The file \`${file}\` next to the program`); }
    if (has('cache')) {
      before.push('# your long text, at least about 1,000 tokens\nhandbook = "Employees have 30 days of annual leave. The manager approves it. " * 200'); if (marks(w)) names.push('CacheControl', 'TextPart');
      sys = marks(w) ? '    SystemMessage(content=[TextPart(\n        text="Answer from this handbook: " + handbook,\n        cache_control=CacheControl(type="ephemeral"),\n    )]),' : '    SystemMessage(content="Answer from this handbook: " + handbook),';
    }
    const more = [];
    if (has('tools')) {
      const l = K.toolsOf(w); names.push('ToolChatMessage', 'function_tool'); more.push(`tools=[${l.map(x => x.name).join(', ')}]`);
      l.forEach(x => before.push(lines('@function_tool()', `def ${x.name}(${x.arg}: str) -> ${typeOf(x)}:`, `    """${x.doc}."""`, ...lookup(x)))); if (l.length > 1) before.push(FUNCTIONS(l));
    }
    if (has('json')) { const s = K.shapeOf(w); names.push('JSONResponseSchema', 'ResponseFormatJsonSchema'); before.push(`schema = ${show(schema(s.props), 0, 9)}`); more.push(`response_format=ResponseFormatJsonSchema(\n    json_schema=JSONResponseSchema(name=${q(s.name)}, schema=schema, strict=True)\n)`); }
    const setup = [];
    if (has('registry')) {
      names.push('TemplateRefByScenarioNameVersion'); const role = (r, s) => `        PromptTemplate(role=${q(r)}, content=${text(s, 8, 39)}),`;
      setup.push(lines('# once: save the prompt in the registry', 'registry = PromptTemplateClient(proxy_client=get_proxy_client("gen-ai-hub"))', 'registry.create_prompt_template(', '    scenario="support", name="short-answer", version="1.0.0",', '    prompt_template_spec=PromptTemplateSpec(template=[', role('system', t.sys), role('user', `{{?${t.key}}}`), '    ]),', ')'), lines('# every call: only the name of the prompt', 'prompt = TemplateRefByScenarioNameVersion(', '    scenario="support", name="short-answer", version="1.0.0")'));
    } else { names.push('SystemMessage', 'Template', 'UserMessage'); setup.push(`prompt = Template(template=[\n${sys}\n${user}\n]${more.map(x => `, ${x}`).join('')})`); }
    /* the configuration */
    const params = paramsOf(w); const details = (name, n) => { const p = Object.keys(params).length ? `, params=${show(params)}` : '', one = `LLMModelDetails(name=${name}${p})`; return n + 8 + one.length <= WIDTH ? one : `LLMModelDetails(\n${' '.repeat(n + 4)}name=${name}${n + 12 + name.length + p.length <= WIDTH ? p : p.replace(', ', `,\n${' '.repeat(n + 4)}`)},\n${' '.repeat(n)})`; };
    Object.keys(MODULES).filter(has).forEach(k => { const m = MODULES[k](w); names.push(...m.names); before.push(m.code); keys.push(`${m.key}=${m.key}`); });
    needs.push(has('ground') ? 'A document repository (SAP AI Launchpad: **Generative AI Hub › Grounding Management**) and an orchestration deployment in the same resource group, here `grounding`' : ORCH);
    if (has('stream')) { names.push('GlobalStreamOptions'); options.push('stream=GlobalStreamOptions(enabled=True)'); }
    const templating = 'prompt_templating=PromptTemplatingModuleConfig(prompt=prompt, model=model)'; const both = has('tools') && has('stream'); let config;
    if (has('fallback')) {
      setup.push(lines('def with_model(name: str) -> ModuleConfig:', `    model = ${details('name', 4)}`, '    return ModuleConfig(', `        ${templating},`, ...keys.map(x => `        ${x},`), '    )')); const pair = [`with_model(${q(w.model)}),`, `with_model(${q(second(w))}),`];
      config = lines('# the second model answers when the first one fails', both ? lines('modules = [', ...pair.map(x => `    ${x}`), ']', TWO) : options.length ? lines('config = OrchestrationConfig(', '    modules=[', ...pair.map(x => `        ${x}`), '    ],', ...options.map(x => `    ${x},`), ')') : lines('config = OrchestrationConfig(modules=[', ...pair.map(x => `    ${x}`), '])'));
    } else {
      const m = `model = ${details(q(w.model), 0)}`; if (has('registry')) setup.push(m); else setup[setup.length - 1] += `\n${m}`;
      config = both ? lines('modules = ModuleConfig(', `    ${templating},`, ...keys.map(x => `    ${x},`), ')', TWO) : options.length ? lines('config = OrchestrationConfig(', '    modules=ModuleConfig(', `        ${templating},`, ...keys.map(x => `        ${x},`), '    ),', ...options.map(x => `    ${x},`), ')') : lines('config = OrchestrationConfig(modules=ModuleConfig(', `    ${templating},`, ...keys.map(x => `    ${x},`), '))');
    }
    config += has('ground') ? '\nclient = GenAIHubProxyClient(resource_group="grounding")  # the group of your documents\nservice = OrchestrationService(config=config, proxy_client=client)' : '\nservice = OrchestrationService(config=config)';
    /* the call, and what the program has to import */
    const call = callOf(w, t); const body = join([...before, ...setup, config, ...call]); if (/\bAssistantMessage\(/.test(body)) names.push('AssistantMessage'); if (/\bOrchestrationError\b/.test(body)) names.push('OrchestrationError');
    const third = lines(/\bpd\./.test(body) ? 'import pandas as pd' : null, from('gen_ai_hub.orchestration_v2', names), has('registry') ? from('gen_ai_hub.prompt_registry', ['PromptTemplate', 'PromptTemplateClient', 'PromptTemplateSpec']) : null, has('registry') ? 'from gen_ai_hub.proxy import get_proxy_client' : null, has('ground') ? 'from gen_ai_hub.proxy import GenAIHubProxyClient' : null);
    if (has('csv')) needs.push(`The file \`${fileOf(w, t).name}\` with a column \`text\``); const code = join([imports(body), third, body]);
    const kind = has('image') ? 'a picture' : has('file') ? 'a PDF' : 'a text'; const what = has('json') && w.task === 'ask' ? `Data from ${kind} with \`${w.model}\`` : (has('mask') || has('translate')) && w.task === 'ask' && t.key === 'email' ? `A reply to ${has('translate') ? 'a German' : 'an'} e-mail with \`${w.model}\`` : '';
    return { lead: K.lead(w, what), blocks: [{ lang: 'python', code }], needs: [...needs, RUN], notes: has('async') && has('stream') ? ['In a web server, for example with FastAPI, the function gives the pieces on with `yield` instead of `print`.'] : has('cache') && !marks(w) ? [own(w) ? 'The models of OpenAI cache a long beginning by themselves. For Claude and Nova you mark the text with `cache_control`: ask for "with Claude".' : 'For Claude and Nova you mark the text with `cache_control`: ask for "with Claude".'] : undefined };
  };

  /* ---------- the direct clients of the providers ---------- */
  const direct = w => {
    const has = k => w.parts.includes(k); const t = K.taskOf(w); if (['mask', 'filter', 'ground', 'translate', 'fallback', 'registry', 'image', 'file', 'csv', 'cache', 'retry', 'async', 'params'].some(has)) return null; const m = model(w.model) || {};
    const long = q(t.value).length > 44, val = long ? t.key : q(t.value), given = long ? set(t.key, t.value) : ''; const raw = code => ({ raw: code });
    const one = (blocks, notes) => ({ lead: K.lead(w), blocks: [{ lang: 'python', code: join(blocks) }], needs: [PIP, KEY, DEP(w.model), RUN], notes: notes || ['The direct client gives you all features of the provider. Masking, filters and grounding belong to the orchestration service.'] });
    // call(user) = the lines of the request, answer = where its text stands, tokens = the line that prints the usage
    const ask = (head, call, answer, tokens) => (w.func ? [head, lines(`def ${t.fn}(${t.key}: str) -> str:`, push(call(t.key)), has('usage') ? push(tokens) : null, `    return ${answer}`), given, `print(${t.fn}(${val}))`] : [head, given, lines(call(val), `print(${answer})`, has('usage') || has('effort') ? tokens : null)]);
    const flow = (head, call, loop) => [head, given, lines(call(val), ...loop, 'print()')]; const talk = lines(...t.chat.map(x => `print(ask(${q(x)}))`));
    if (m.provider === 'OpenAI') {
      const first = [{ role: 'system', content: t.sys }]; const head = 'from gen_ai_hub.proxy.native.openai import chat'; const text1 = 'response.choices[0].message.content';
      if (w.responses) return one(ask('from gen_ai_hub.proxy.native.openai import responses', user => lines('response = responses.create(', `    model=${q(w.model)},`, `    instructions=${text(t.sys, 4, 13)},`, `    input=${user},`, ')'), 'response.output_text', lines('usage = response.usage', 'print("Input:", usage.input_tokens, "Output:", usage.output_tokens)')));
      const create = (user, more, name = 'response') => lines(`${name} = chat.completions.create(`, `    model_name=${q(w.model)},`, `    messages=${show(first.concat({ role: 'user', content: raw(user) }), 4, 9)},`, has('effort') ? '    reasoning_effort="high",' : null, more, ')');
      if (has('tools')) {
        const l = K.toolsOf(w); const tool = x => ({ type: 'function', function: { name: x.name, description: x.doc, parameters: { type: 'object', properties: { [x.arg]: { type: 'string', description: x.argDoc } }, required: [x.arg] } } }); const call = `response = chat.completions.create(\n    model_name=${q(w.model)}, messages=messages, tools=tools)`;
        return one(['import json', head, ...l.map(x => lines(`def ${x.name}(${x.arg}: str):`, ...lookup(x))), l.length > 1 ? FUNCTIONS(l) : '', `tools = ${show(l.map(tool), 0, 8)}`, `messages = ${show([{ role: 'system', content: t.sys }, { role: 'user', content: t.value }], 0, 11)}`, lines(call, 'message = response.choices[0].message'),
          lines('if message.tool_calls:', '    messages.append(message)', '    for call in message.tool_calls:', `        output = str(${wanted(l)}(**json.loads(call.function.arguments)))`, '        messages.append({"role": "tool", "tool_call_id": call.id, "content": output})', push(call)), `print(${text1})`], []);
      }
      if (has('json')) { const s = K.shapeOf(w); const name = s.name[0].toUpperCase() + s.name.slice(1); return one([classOf(s).head, lines(classOf(s).pyd, head), classOf(s).code, set(s.key, s.value), lines('response = chat.completions.parse(', `    model=${q(w.model)},`, `    messages=${show([{ role: 'system', content: s.sys }, { role: 'user', content: raw(s.key) }], 4, 9)},`, `    response_format=${name},`, ')', `answer = response.choices[0].message.parsed`, `print(${s.pick.map(k => `answer.${k}`).join(', ')})`)], ['The class is the form of the answer. The client turns it into a JSON schema and the answer back into an object.']); }
      if (has('history')) return one([head, `messages = ${show(first, 0, 11)}`, lines('def ask(text: str) -> str:', '    messages.append({"role": "user", "content": text})', `    response = chat.completions.create(model_name=${q(w.model)}, messages=messages)`, `    answer = ${text1}`, '    messages.append({"role": "assistant", "content": answer})', '    return answer'), talk], []);
      if (has('stream')) return one(flow(head, user => create(user, '    stream=True,', 'stream'), ['for chunk in stream:', '    if chunk.choices:', '        print(chunk.choices[0].delta.content or "", end="", flush=True)']), []);
      return one(ask(head, user => create(user), text1, lines('usage = response.usage', 'print("Input:", usage.prompt_tokens, "Output:", usage.completion_tokens)')));
    }
    if (['json', 'tools', 'effort'].some(has)) return null;
    if (/^(?:Anthropic|Amazon)$/.test(m.provider)) {
      const head = lines('from gen_ai_hub.proxy.native.amazon import Session', '', `client = Session().client(model_name=${q(w.model)})`); const notes = ['SAP AI Core offers Claude and Nova with the calls of Amazon Bedrock: `converse` and `invoke_model`.']; const system = `system=[{"text": ${text(t.sys, 4, 17)}}],`;
      const call = name => user => lines(`response = client.${name}(`, `    ${system}`, `    messages=[{"role": "user", "content": [{"text": ${user}}]}],`, '    inferenceConfig={"maxTokens": 1000},', ')'); const text1 = 'response["output"]["message"]["content"][0]["text"]';
      if (has('history')) return one([head, 'messages = []', lines('def ask(text: str) -> str:', '    messages.append({"role": "user", "content": [{"text": text}]})', '    response = client.converse(', `        system=[{"text": ${text(t.sys, 8, 17)}}],`, '        messages=messages,', '    )', '    messages.append(response["output"]["message"])', `    return ${text1}`), talk], notes);
      if (has('stream')) return one(flow(head, call('converse_stream'), ['for event in response["stream"]:', '    if "contentBlockDelta" in event:', '        print(event["contentBlockDelta"]["delta"].get("text", ""), end="", flush=True)']), notes);
      return one(ask(head, call('converse'), text1, lines('usage = response["usage"]', 'print("Input:", usage["inputTokens"], "Output:", usage["outputTokens"])')), notes);
    }
    if (m.provider === 'Google') {
      const head = lines('from gen_ai_hub.proxy import get_proxy_client', 'from gen_ai_hub.proxy.native.google_genai import Client', '', 'client = Client(proxy_client=get_proxy_client("gen-ai-hub"))'); const cfg = n => `config={"system_instruction": ${text(t.sys, n, 31)}},`;
      const call = (name, out) => user => lines(`${out} = client.models.${name}(`, `    model=${q(w.model)},`, `    contents=${user},`, `    ${cfg(4)}`, ')');
      if (has('history')) return one([head, lines('chat = client.chats.create(', `    model=${q(w.model)},`, `    ${cfg(4)}`, ')', ...t.chat.map(x => `print(chat.send_message(${q(x)}).text)`))], []);
      if (has('stream')) return one(flow(head, call('generate_content_stream', 'stream'), ['for chunk in stream:', '    print(chunk.text or "", end="", flush=True)']), []);
      return one(ask(head, call('generate_content', 'response'), 'response.text', lines('usage = response.usage_metadata', 'print("Input:", usage.prompt_token_count, "Output:", usage.candidates_token_count)')));
    }
    return null;
  };
  // the form of an answer as a class of pydantic
  const classOf = s => {
    const PY = { string: 'str', number: 'float', integer: 'int', boolean: 'bool' }; const type = p => { const l = [].concat(p.type); const main = l.find(x => x !== 'null'); const x = p.enum ? `Literal[${p.enum.map(q).join(', ')}]` : main === 'array' ? `list[${PY[(p.items || {}).type] || 'str'}]` : PY[main]; return l.includes('null') ? `${x} | None` : x; };
    const rows = Object.entries(s.props).map(([k, p]) => { const one = `    ${k}: ${type(p)}${p.description ? ` = Field(description=${q(p.description)})` : ''}`; return one.length <= WIDTH ? one : p.enum ? `    ${k}: Literal[\n${chunks(p.enum.map(q).join(', '), WIDTH - 4).map(x => `        ${x.trim()}`).join('\n')}\n    ]` : `    ${k}: ${type(p)} = Field(\n        description=${text(p.description, 8, 12)})`; });
    const code = lines(`class ${s.name[0].toUpperCase()}${s.name.slice(1)}(BaseModel):`, ...rows); return { head: /\bLiteral\[/.test(code) ? 'from typing import Literal' : '', pyd: `from pydantic import BaseModel${/\bField\(/.test(code) ? ', Field' : ''}`, code };
  };

  /* ---------- embeddings ---------- */
  const TEXTS = ['How do I reset my password?', 'I forgot my password.', 'When does the canteen open?'];
  const COSINE = lines('def cosine(a, b):', '    return sum(x * y for x, y in zip(a, b)) / (math.hypot(*a) * math.hypot(*b))');
  const COMPARE = lines('print(len(vectors[0]), "numbers for each text")', 'for text, vector in zip(texts[1:], vectors[1:]):', '    print(round(cosine(vectors[0], vector), 2), text)');
  const embed = w => {
    const m = w.emb || 'text-embedding-3-small'; const mask = w.parts.includes('mask') ? MODULES.mask(w) : null; const texts = `texts = ${show(mask ? [TEXTS[0], 'Maria Lopez forgot the password.', TEXTS[2]] : TEXTS, 0, 8)}`;
    if (w.direct && !mask) return { lead: 'Embeddings in Python with the direct client:', blocks: [{ lang: 'python', code: join(['import math', 'from gen_ai_hub.proxy.native.openai import embeddings', texts, lines(`response = embeddings.create(model_name=${q(m)}, input=texts)`, 'vectors = [item.embedding for item in response.data]'), COSINE, COMPARE]) }], needs: [PIP, KEY, DEP(m), RUN] };
    const code = join(['import math', from('gen_ai_hub.orchestration_v2', ['EmbeddingsInput', 'EmbeddingsInputType', 'EmbeddingsModelConfig', 'EmbeddingsModelDetails', 'EmbeddingsModuleConfigs', 'EmbeddingsOrchestrationConfig', 'OrchestrationService'].concat(mask ? mask.names : [])), mask ? mask.code : '', lines(`model = EmbeddingsModelDetails(name=${q(m)})`, 'config = EmbeddingsOrchestrationConfig(modules=EmbeddingsModuleConfigs(', '    embeddings=EmbeddingsModelConfig(model=model),', mask ? '    masking=masking,' : null, '))', 'service = OrchestrationService()'), texts, lines('response = service.embed(', '    config=config,', '    input=EmbeddingsInput(text=texts, type=EmbeddingsInputType.DOCUMENT),', ')', 'vectors = [item.embedding for item in response.final_result.data]'), COSINE, COMPARE]);
    return { lead: `Embeddings in Python${mask ? ' with data masking' : ''}: \`${m}\` turns each text into numbers, then the program compares them:`, blocks: [{ lang: 'python', code }], needs: [PIP, KEY, ORCH, RUN], notes: ['For a question use `EmbeddingsInputType.QUERY`, for the texts that you search `DOCUMENT`.'] };
  };

  /* ---------- models, deployments, batch jobs ---------- */
  const models = () => ({ lead: 'All models of the generative AI hub in Python:', blocks: [{ lang: 'python', code: lines('from gen_ai_hub.proxy import get_proxy_client', '', 'client = get_proxy_client("gen-ai-hub")', 'for model in client.models:', '    latest = model.versions[-1]', '    print(model.model, "|", latest.name, "|", ", ".join(latest.capabilities or []))') }], needs: [PIP, KEY, RUN], notes: ['The same list with end dates and prices: SAP AI Launchpad, **Generative AI Hub › Model Library**.'] });
  const deploy = w => {
    const m = model(w.model) || {}; const list = /\b(?:list|show me all|see|which|all)\b[^.?!]{0,30}\bdeployments\b/i.test(w.topic || ''); const needs = ['`pip install sap-ai-sdk-core`', KEY.replace('the environment variable `AICORE_SERVICE_KEY` (the whole JSON text)', 'environment variables: `AICORE_CLIENT_ID`, `AICORE_CLIENT_SECRET`, `AICORE_AUTH_URL`, `AICORE_BASE_URL`, `AICORE_RESOURCE_GROUP`'), RUN];
    if (list) return { lead: 'The deployments of a resource group in Python:', blocks: [{ lang: 'python', code: lines('from ai_core_sdk.ai_core_v2_client import AICoreV2Client', '', 'client = AICoreV2Client.from_env()', 'for d in client.deployment.query().resources:', '    print(d.id, d.status.value, d.scenario_id, d.deployment_url)') }], needs };
    const code = join([lines('import time'), lines('from ai_api_client_sdk.models.parameter_binding import ParameterBinding', 'from ai_api_client_sdk.models.status import Status', 'from ai_core_sdk.ai_core_v2_client import AICoreV2Client'), 'client = AICoreV2Client.from_env()', lines('# 1. the configuration: which model', 'configuration = client.configuration.create(', `    name=${q(`${w.model.replace(/^.*--/, '')}-config`)},`, '    scenario_id="foundation-models",', `    executable_id=${q(m.exec || 'azure-openai')},`, '    parameter_bindings=[', `        ParameterBinding(key="modelName", value=${q(w.model)}),`, '        ParameterBinding(key="modelVersion", value="latest"),', '    ],', '    input_artifact_bindings=[],', ')'), lines('# 2. the deployment: start it and wait until it runs', 'created = client.deployment.create(configuration_id=configuration.id)', 'deployment = client.deployment.get(created.id)', 'while deployment.status != Status.RUNNING:', '    time.sleep(10)', '    deployment = client.deployment.get(created.id)', 'print(deployment.id, deployment.deployment_url)')]);
    return { lead: `A deployment of \`${w.model}\` in Python, for calls without the orchestration service:`, blocks: [{ lang: 'python', code }], needs, notes: ['Through the orchestration service you need none of this: one orchestration deployment serves all its models.', 'A deployment of a model from the generative AI hub costs nothing by itself. You pay for the tokens.'] };
  };
  // batch jobs exist only for the models of OpenAI
  K.batchModel = w => ((model(w.model) || {}).provider === 'OpenAI' ? w.model : 'gpt-5-mini');
  const batch = w => {
    const m = K.batchModel(w); const line = n => JSON.stringify({ custom_id: `ticket-${n}`, method: 'POST', url: '/v1/chat/completions', body: { model: m, messages: [{ role: 'user', content: `Classify the ticket: ${['The printer is empty.', 'I cannot sign in.'][n - 1]}` }] } });
    return { lead: 'A batch job in Python: one file with many requests, at a lower price, and the answers come later:', blocks: [{ title: 'The file `input.jsonl`, one request in each line:', lang: 'json', code: `${line(1)}\n${line(2)}` }, { title: 'The program:', lang: 'python', code: join(['import time', 'from gen_ai_hub.batch_service import BatchService', lines('service = BatchService()', 'job = service.create(', '    type="llm-native",', '    provider="azure-openai",', `    model=${q(m)},`, '    input_uri="ai://my-store/batch/input.jsonl",', '    output_uri="ai://my-store/batch/output/",', ')'), lines('status = service.get_status(job.id)', 'while status.current_status not in ("COMPLETED", "FAILED", "CANCELLED"):', '    time.sleep(30)', '    status = service.get_status(job.id)', 'print(job.id, status.current_status)')]) }], needs: [PIP, KEY, 'An object store (for example Amazon S3) with a secret of the name `my-store` in SAP AI Core, and `input.jsonl` in its folder `batch`', RUN], notes: ['A batch job calls the model directly. Masking, filters and grounding are not possible there.', 'At the moment only the models of OpenAI take part.'], skip: [] };
  };

  /* ---------- LangChain and LangGraph ---------- */
  const TOOL = x => lines('@tool', `def ${x.name}(${x.arg}: str) -> ${typeOf(x)}:`, `    """${x.doc}."""`, ...lookup(x));
  const WAYS = { service: 'This part belongs to the orchestration service, so the program uses SAP\'s own classes and not LangChain.', sdk: 'LangChain has nothing of its own for this, so the program uses SAP\'s SDK.', file: 'Each provider wants a PDF in another form. The classes of the orchestration service take the same file for every model.' };
  const chain = w => {
    const has = k => w.parts.includes(k); const t = K.taskOf(w), m = model(w.model) || {}; const needs = [PIP, KEY, DEP(w.model), RUN];
    const way = ['mask', 'filter', 'ground', 'translate', 'registry', 'cache'].some(has) || (has('effort') && m.provider !== 'OpenAI') ? 'service' : ['batch', 'models', 'deploy'].some(has) ? 'sdk' : has('file') ? 'file' : '';
    if (way) { const a = K.lang.py(Object.assign({}, w, { lang: 'py' })); return Object.assign(a, { notes: [WAYS[way]].concat(a.notes || []) }); }
    const one = (lead, blocks, more = {}) => { const body = join(blocks.filter(Boolean)); const std = lines(imports(body), /\bLiteral\[/.test(body) ? 'from typing import Literal' : null); return Object.assign({ lead, blocks: [{ lang: 'python', code: join([std, body]) }], needs }, more); };
    // the model, with its settings
    const room = has('params') ? (ModelParams.thinks(m, {}) ? 2000 : 500) : 1000; const init = name => (has('effort') ? `ChatOpenAI(proxy_model_name=${q(name)}, reasoning_effort="high")` : `init_llm(${q(name)}, max_tokens=${room}${has('params') && ModelParams.sampling(m, {}) ? ', temperature=0.2' : ''})`);
    const start = `from gen_ai_hub.proxy.langchain import ${has('effort') ? 'ChatOpenAI' : 'init_llm'}`; const form = has('json') ? classOf(has('agent') || has('tools') ? K.toolOf(w).out : K.shapeOf(w)) : null; const cls = form && /class (\w+)/.exec(form.code)[1]; const typed = form ? `.with_structured_output(${cls})` : ''; const again = has('retry') ? '.with_retry(stop_after_attempt=3)' : '';
    const last = 'llm = first.with_fallbacks([second])  # the second one answers when the first one fails'; const whole = `llm = ${init(w.model)}${typed}${again}`;
    const llm = !has('fallback') ? (whole.length <= WIDTH ? whole : lines(`llm = ${init(w.model)}`, `llm = llm${typed}${again}`)) : form ? lines('first, second = [', `    ${init('?').replace('"?"', 'name')}${typed}`, `    for name in (${q(w.model)}, ${q(second(w))})`, ']', last) : lines(`first = ${init(w.model)}`, `second = ${init(second(w))}`, last);
    if (has('embed')) { const e = w.emb || 'text-embedding-3-small'; return one('Embeddings with LangChain:', ['from gen_ai_hub.proxy.langchain import init_embedding_model', `texts = ${show(TEXTS, 0, 8)}`, lines(`embedding = init_embedding_model(${q(e)})`, 'vectors = embedding.embed_documents(texts)'), COSINE, COMPARE], { needs: [PIP, KEY, DEP(e), RUN], notes: ['For a question there is `embedding.embed_query("...")`.'] }); }
    if (has('rag')) return rag(w); if (/\blang ?graph\b|\bstate ?graph\b/i.test(w.topic || '') && !['agent', 'tools', 'history', 'json', 'stream', 'image'].some(has)) return graph(w);
    /* an agent, tools, or a chat with a memory */
    if (has('agent') || has('tools') || has('history')) {
      const l = K.toolsOf(w), memory = has('history'), tools = has('agent') || has('tools'), stream = has('stream'); const ask1 = v => `{"messages": [{"role": "user", "content": ${v}}]}`;
      const agent = lines('agent = create_agent(', `    ${init(w.model)},`, `    tools=[${tools ? l.map(x => x.name).join(', ') : ''}],`, `    system_prompt=${text(t.sys, 4, 15)},`, form ? `    response_format=${cls},` : null, memory ? '    checkpointer=InMemorySaver(),' : null, ')');
      const pieces = (v, cfg) => lines(`for piece, about in agent.stream(${v}${cfg}, stream_mode="messages"):`, '    if about["langgraph_node"] == "model":', '        print(piece.content, end="", flush=True)', 'print()'); const final = form ? 'result["structured_response"]' : 'result["messages"][-1].content';
      const call = memory ? [lines(`def chat(text: str, thread: str = "asha") -> ${stream ? 'None' : 'str'}:`, '    config = {"configurable": {"thread_id": thread}}', stream ? push(lines(`messages = ${ask1('text')}`, pieces('messages', ', config'))) : lines(`    result = agent.invoke(${ask1('text')}, config)`, `    return ${final}`)), q(t.chat[0]).length > 72 ? set(t.key, t.chat[0]) : '', lines(...t.chat.map((y, i) => [!i && q(y).length > 72 ? t.key : q(y)]).map(([y]) => (stream ? `chat(${y})` : `print(chat(${y}))`)))]
        : stream ? [lines(set('question', t.value), `messages = ${ask1('question')}`, pieces('messages', ''))] : [lines(set('question', t.value), `result = agent.invoke(${ask1('question')})`, `print(${final})`, has('usage') ? lines('tokens = [m.usage_metadata["total_tokens"] for m in result["messages"] if m.type == "ai"]', 'print(len(tokens), "calls of the model,", sum(tokens), "tokens")') : null)];
      return one(tools ? `An agent in Python with LangChain, \`${w.model}\` and ${l.length > 1 ? `${['', '', 'two', 'three', 'four'][l.length]} tools` : 'one tool'}${memory ? ', with a memory' : ''}${stream ? ', with streaming' : ''}${form ? ', with an answer in fixed fields' : ''}:` : `A chat with a memory in LangChain, with \`${w.model}\`${stream ? ' and streaming' : ''}:`,
        [lines(form ? form.pyd : null, start, 'from langchain.agents import create_agent', tools ? 'from langchain_core.tools import tool' : null, memory ? 'from langgraph.checkpoint.memory import InMemorySaver' : null), ...(tools ? l.map(TOOL) : []), form ? form.code : '', agent, ...call],
        { notes: memory || has('usage') || /\blang ?graph\b/i.test(w.topic || '') ? [/\blang ?graph\b/i.test(w.topic || '') ? '`create_agent` of LangChain builds its loop as a graph of LangGraph. For steps of your own ask "Show me a graph with LangGraph in Python".' : '', memory ? 'The checkpointer keeps the conversation for each `thread_id`. `InMemorySaver` forgets it when the program ends.' : '', has('usage') ? (memory || stream ? 'The tokens stand in `usage_metadata` of each message of the model. With streaming only the last piece has them.' : 'An agent calls the model several times, so one question costs several times the tokens.') : ''].filter(Boolean) : undefined, skip: ['history', 'usage', has('agent') ? 'tools' : ''] });
    }
    /* a picture */
    if (has('image')) return one(K.lead(w, form ? `Data from a picture with \`${w.model}\`` : ''), [lines('import base64', 'from pathlib import Path'), lines(form ? form.pyd : null, start), form ? form.code : '', 'photo = base64.b64encode(Path("photo.png").read_bytes()).decode()', llm, lines('answer = llm.invoke([("user", [', `    {"type": "text", "text": ${q(t.ask)}},`, '    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{photo}"}},', '])])', form ? `print(${K.shapeOf(w).pick.map(k => `answer.${k}`).join(', ')})` : 'print(answer.content)')], { needs: [PIP, KEY, DEP(w.model), 'The file `photo.png` next to the program', RUN] });
    /* a chain: prompt | model | text */
    const long = q(t.value).length > 44, val = long ? t.key : q(t.value), given = long ? set(t.key, t.value) : ''; const values = x => `{${q(t.key)}: ${x}}`; const message = has('usage') || !!form; const wide = `    ("user", "{${t.key}}"),`;
    const head = lines(form ? form.pyd : null, start, message ? null : 'from langchain_core.output_parsers import StrOutputParser', 'from langchain_core.prompts import ChatPromptTemplate'); const prompt = lines('prompt = ChatPromptTemplate.from_messages([', `    ("system", ${text(t.sys, 4, 13)}),`, wide, '])');
    const body = [form ? form.code : '', lines(prompt, llm, `chain = prompt | llm${message ? '' : ' | StrOutputParser()'}`)]; const fields = a => K.shapeOf(w).pick.map(k => `${a}.${k}`).join(', ');
    const call = () => {
      if (has('csv')) {
        const f = fileOf(w, t); const col = { summarize: 'summary', translate: 'translation', sentiment: 'sentiment', classify: 'category', reply: 'reply', correct: 'corrected' }[w.task] || 'answer'; const batch = (v, rows) => lines(`inputs = [${values(v)} for ${rows}]`, 'answers = chain.batch(inputs, config={"max_concurrency": 5})');
        return table(f, { frame: lines(batch('text', 'text in table["text"]'), form ? 'table = table.join(pd.DataFrame([answer.model_dump() for answer in answers]))' : `table[${q(col)}] = answers`), all: lines(batch('row["text"]', 'row in rows'), 'for row, answer in zip(rows, answers):', form ? '    row.update(answer.model_dump())' : `    row[${q(col)}] = answer`) });
      }
      if (has('async')) {
        const all = `${t.key}s`, l = [t.value, ...t.more], one1 = `${all} = [${l.map(q).join(', ')}]`; const list = one1.length <= WIDTH ? one1 : lines(`${all} = [`, ...l.map(x => `    ${text(x, 4, 1)},`), ']'); const shown = [`for ${t.key}, answer in zip(${all}, answers):`, `    print(${t.key}, answer, sep="\\n  ")`];
        return /\basync/i.test(w.topic || '') ? [list, lines('async def main():', `    answers = await asyncio.gather(*(chain.ainvoke(${values('x')}) for x in ${all}))`, ...shown.map(x => `    ${x}`)), 'asyncio.run(main())  # in a notebook: await main()'] : [list, lines(`inputs = [${values('x')} for x in ${all}]`, 'answers = chain.batch(inputs, config={"max_concurrency": 5})', ...shown)];
      }
      if (has('stream') && !form) return [given, has('usage') ? lines('answer = None', `for piece in chain.stream(${values(val)}):`, '    print(piece.content, end="", flush=True)', '    answer = piece if answer is None else answer + piece', 'print()', 'print(answer.usage_metadata)') : lines(`for piece in chain.stream(${values(val)}):`, '    print(piece, end="", flush=True)', 'print()')];
      if (w.func) return [lines(`def ${t.fn}(${t.key}: str) -> ${form ? cls : 'str'}:`, has('usage') && !form ? lines(`    answer = chain.invoke(${values(t.key)})`, '    print("Tokens:", answer.usage_metadata["total_tokens"])', '    return answer.content') : `    return chain.invoke(${values(t.key)})`), given, form ? lines(`answer = ${t.fn}(${val})`, `print(${fields('answer')})`) : `print(${t.fn}(${val}))`];
      return [given, form ? lines(`answer = chain.invoke(${values(val)})`, `print(${fields('answer')})`) : has('usage') ? lines(`answer = chain.invoke(${values(val)})`, 'print(answer.content)', 'print(answer.usage_metadata)') : `print(chain.invoke(${values(val)}))`];
    };
    const notes = form ? ['The class is the form of the answer. LangChain turns it into a JSON schema and the answer back into an object.'] : [`\`|\` puts the steps together: fill the prompt, call the model${message ? '' : ', take the text out of the answer'}.`, `Another model: change only the name, for example to \`${/gemini/.test(w.model) ? 'gpt-5-mini' : 'gemini-3.5-flash'}\`. \`init_llm\` finds the right class.`];
    if (has('csv')) needs.push(`The file \`${fileOf(w, t).name}\` with a column \`text\``); const all = [head, ...body, ...call()]; if (/\bpd\./.test(all.join('\n'))) all[0] = `import pandas as pd\n${head}`;
    return one(K.lead(w, w.task !== 'ask' ? '' : form ? `Data from a text with \`${w.model}\`` : `A chain with \`${w.model}\``), all, { notes, skip: form ? ['json'] : [] });
  };
  // LangGraph without an agent: fixed steps, and a decision between them
  const graph = w => ({ lead: `A graph with LangGraph and \`${w.model}\`: one step classifies a ticket, then the graph takes one of two ways:`, blocks: [{ lang: 'python', code: join([lines('from typing import TypedDict', 'from gen_ai_hub.proxy.langchain import init_llm', 'from langgraph.graph import END, START, StateGraph'), `llm = init_llm(${q(w.model)}, max_tokens=1000)`, lines('class State(TypedDict):', '    ticket: str', '    team: str', '    answer: str'),
    lines('def classify(state: State) -> dict:', '    task = "Classify the ticket as hardware, software, network or access. Answer with one word."', '    team = llm.invoke([("system", task), ("user", state["ticket"])]).content', '    return {"team": team.strip().lower()}'), lines('def reply(state: State) -> dict:', '    task = "Write a short, friendly reply to the ticket. Do not promise a date."', '    return {"answer": llm.invoke([("system", task), ("user", state["ticket"])]).content}'), lines('def forward(state: State) -> dict:', '    return {"answer": f"Sent to the {state[\'team\']} team."}  # your own code, no model'),
    lines('graph = StateGraph(State)', 'graph.add_node("classify", classify)', 'graph.add_node("reply", reply)', 'graph.add_node("forward", forward)', 'graph.add_edge(START, "classify")', 'graph.add_conditional_edges("classify", lambda state: "reply" if state["team"] == "access" else "forward")', 'graph.add_edge("reply", END)', 'graph.add_edge("forward", END)', 'app = graph.compile()'), lines('result = app.invoke({"ticket": "The printer on floor 2 prints only blank pages."})', 'print(result["team"])', 'print(result["answer"])')]) }],
  needs: [PIP, KEY, DEP(w.model), RUN], notes: ['A node is a function. It gets the state and returns the part that it has changed.', 'An edge says what comes next. `add_conditional_edges` asks a function for the name of the next node.', 'You decide the way here. When the model shall decide it, take an agent: ask for "an agent with LangGraph".'] });
  const rag = w => {
    const stream = w.parts.includes('stream');
    const code = join(['import os', lines('from gen_ai_hub.proxy.langchain import init_embedding_model, init_llm', 'from hdbcli import dbapi', 'from langchain_core.output_parsers import StrOutputParser', 'from langchain_core.prompts import ChatPromptTemplate', 'from langchain_hana import HanaDB'),
      lines('connection = dbapi.connect(', '    address=os.environ["HANA_HOST"], port=443, encrypt=True,', '    user=os.environ["HANA_USER"], password=os.environ["HANA_PASSWORD"],', ')', 'store = HanaDB(', '    connection=connection,', `    embedding=init_embedding_model(${q(w.emb || 'text-embedding-3-small')}),`, '    table_name="POLICY_CHUNKS",', ')'),
      lines('# once: save the texts with their vectors', 'store.add_texts([', '    "Employees have 30 days of annual leave.",', '    "Travel requests need the approval of the manager.",', '    "The canteen opens at 11:30 and closes at 14:00.",', '])'),
      lines('prompt = ChatPromptTemplate.from_messages([', '    ("system", "Answer only from the context. If it holds no answer, say so."),', '    ("user", "Context:\\n{context}\\n\\nQuestion: {question}"),', '])', `chain = prompt | init_llm(${q(w.model)}, max_tokens=1000) | StrOutputParser()`),
      lines(`def ask(question: str) -> ${stream ? 'None' : 'str'}:`, '    found = store.similarity_search(question, k=2)', '    context = "\\n".join(document.page_content for document in found)', ...(stream ? ['    for piece in chain.stream({"context": context, "question": question}):', '        print(piece, end="", flush=True)', '    print()'] : ['    return chain.invoke({"context": context, "question": question})'])), stream ? 'ask("How many days of leave do I have?")' : 'print(ask("How many days of leave do I have?"))']);
    return { lead: `RAG in Python with LangChain and the vector engine of SAP HANA Cloud. The answers come from \`${w.model}\`:`, blocks: [{ lang: 'python', code }], needs: ['`pip install "sap-ai-sdk-gen[all]" langchain-hana`', KEY, `Running deployments of \`${w.model}\` and \`${w.emb || 'text-embedding-3-small'}\``, 'An SAP HANA Cloud database that allows connections from your address. Its host, user and password go into `HANA_HOST`, `HANA_USER` and `HANA_PASSWORD`', RUN], notes: ['Without a database of your own: ask for "grounding in Python". Then the orchestration service searches your documents.'] };
  };

  /* ---------- a chat page with Streamlit ---------- */
  const streamlit = w => ({ lead: `A chat page with Streamlit and \`${w.model}\`:`, blocks: [{ title: 'The file `app.py`:', lang: 'python', code: join([lines('import streamlit as st', from('gen_ai_hub.orchestration_v2', ['AssistantMessage', 'LLMModelDetails', 'ModuleConfig', 'OrchestrationConfig', 'OrchestrationService', 'PromptTemplatingModuleConfig', 'SystemMessage', 'Template', 'UserMessage'])), lines('prompt = Template(template=[', '    SystemMessage(content="Answer in one or two sentences."),', '    UserMessage(content="{{?question}}"),', '])', `model = LLMModelDetails(name=${q(w.model)})`, 'config = OrchestrationConfig(modules=ModuleConfig(', '    prompt_templating=PromptTemplatingModuleConfig(prompt=prompt, model=model),', '))'), lines('st.title("Ask SAP BTP")', 'history = st.session_state.setdefault("history", [])', 'for message in history:', '    st.chat_message(message.role).write(message.content)'), lines('question = st.chat_input("Your question")', 'if question:', '    st.chat_message("user").write(question)', '    result = OrchestrationService(config=config).run(', '        placeholder_values={"question": question}, history=history)', '    answer = result.final_result.choices[0].message.content', '    st.chat_message("assistant").write(answer)', '    history.extend([UserMessage(content=question), AssistantMessage(content=answer)])')]) }], needs: ['`pip install "sap-ai-sdk-gen[all]" streamlit`', KEY, ORCH, 'Start it with `streamlit run app.py`. In MyBTP this works in the terminal of SAP Business Application Studio'], notes: ['Streamlit runs the whole file again after every input. `st.session_state` keeps the conversation.'], skip: ['history'] });

  K.lang.py = w => {
    const has = k => w.parts.includes(k); if (w.ui === 'streamlit') return streamlit(w); if (has('embed')) return embed(w); if (has('models')) return models(w); if (has('deploy')) return deploy(w); if (has('batch')) return batch(w);
    if (has('rag')) return rag(w);
    if (has('agent')) {
      if (!['mask', 'filter', 'ground', 'translate', 'registry'].some(has)) return chain(w);
      const a = orch(Object.assign({}, w, { loop: true, parts: w.parts.filter(p => p !== 'agent' && p !== 'registry').concat('tools') })); a.notes = ['The loop of the agent stands in the program itself: ask the model, run the tool, ask again. An agent of LangChain calls the model directly, without the orchestration service.']; a.skip = ['agent']; return a;
    }
    const d = w.direct && direct(w); if (d) return d; const a = orch(Object.assign({}, w, { direct: false })); if (w.direct) a.notes = ['The orchestration service does this in the same way for every model, so the program uses it here and not the client of the provider.'].concat(a.notes || []); return a;
  };
  K.lang.lc = chain;
})();
