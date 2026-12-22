/* Practice challenges, track "Orchestration" of the plan "SAP GenAI developer plan for MyBTP" (area 'orch'): O1 to O6.
   O1-O5 run in the Orchestration editor of SAP AI Launchpad, O6 calls the orchestration API (only the API takes a list of
   module sets). Checks read the 'orch-run' events of the editor (modules, the masked template, the detected language, the
   answer, function calls), the API events, and the saved orchestration configurations.
   Sources: SAP Help generative AI hub guide (Data Masking, Content Filtering, Translation, Tool Calling, Tool Calling with
   Other Orchestration Modules, Structured Output, Orchestration with Fallbacks), the harm categories and severity levels of
   Azure AI Content Safety, and the rules for strict JSON schemas of Azure OpenAI. */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const J = o => JSON.stringify(o, null, 2);
  const OR = '#/launchpad/orchestration'; const API = '#/api-client'; const SC = 'orchestration';
  const book = (f, t) => ({ t, url: `https://kiaanwankhede.github.io/MyNotes/#sap-ai-${f}` });
  const BOOK = book('tutorial-launchpad-orchestration', 'SAP AI book: orchestration in SAP AI Launchpad');
  const BOOK_API = book('tutorial-ai-core-orchestration-consumption-v2', 'SAP AI book: consume orchestration (V2 API)');

  /* ---------- helpers ---------- */
  const runs = x => x.evs('orch-run');
  const json = t => { try { return JSON.parse(String(t == null ? '' : t)); } catch (e) { return null; } };
  // modules of every revision saved under a name since the start
  const saved = (x, name) => x.added('ocfg').filter(o => o.c.name === name).map(o => (((o.r.spec || {}).spec || o.r.spec || {}).modules) || {});
  const lang = t => (window.LP && LP.orch && LP.orch.detect ? LP.orch.detect(t) : 'en-US').slice(0, 2);
  const EDIT = 'SAP AI Launchpad › Generative AI Hub › <b>Orchestration</b> › <b>Create</b>';
  const USE = (name, more) => [['Orchestration configuration', `${m(name)}, scenario ${m(SC)}`], ...(more || [])];

  /* ===================== O1: data masking ===================== */
  const MAIL = `Hello, my name is Anna Schmidt. I ordered a standing desk (order 4711) on 2 March, and it has not arrived yet. Your colleague Ravi Kumar promised it for last Friday. Please send your answer to anna.schmidt@example.com.
Kind regards, Anna Schmidt`;
  const PII = ['profile-person', 'profile-email'];
  const masks = (e, method) => e.on.mask && e.mask.method === method && PII.every(t => e.mask.types.includes(t)) && /anna schmidt/i.test(e.user || '') && /MASKED_PERSON/.test(e.masked) && /MASKED_EMAIL/.test(e.masked) && !/schmidt/i.test(e.masked);
  const maskCfg = mods => ((mods.masking || {}).providers || [])[0] || {};
  PR.chal('chal-or-mask', { area: 'orch', title: 'O1 · Hide names and emails from the model', level: 'Foundational', book: BOOK, mins: 15, go: OR,
    goal: `A support desk wants AI to draft its replies, but no customer name or email address may reach the model. Build a workflow that masks both, look at what the model really received, and then change it so that the finished reply still greets the customer by name. Save it as ${m('support-reply-masked')}.`,
    about: `The customer's mail:${pre(MAIL)}Data masking has two modes. <b>Anonymize</b> replaces a value for good. <b>Pseudonymize</b> remembers it, so the orchestration service can put it back into the answer after the model has finished. The model sees placeholders either way.`,
    use: USE('support-reply-masked', [['Variable', code('{{?mail}}')], ['Masked data types', 'Person Names, Email Addresses']]),
    hints: [`Data Masking is one of the advanced modules. Pick the two data types, run, and compare the answer with the <b>Trace</b>. Then change only the mode.`,
      `${EDIT}. Write a System and a User message with ${code('{{?mail}}')}, switch <b>Advanced</b> on, switch <b>Data Masking</b> on, tick Person Names and Email Addresses. The mail goes into Input Variables on the right, then <b>Run</b>. The tab Trace shows ${code('input_masking')}.`,
      `System: ${code('You are a customer service agent. Draft a short, polite reply to the customer.')} User: ${code('Customer mail: {{?mail}}')}. Mode <b>Anonymize</b>, Run: the reply starts with ${code('Dear MASKED_PERSON')}. Mode <b>Pseudonymize</b>, Run: the trace shows ${code('MASKED_PERSON_1')}, the reply says ${code('Dear Anna Schmidt')}. Save: name ${code('support-reply-masked')}, scenario ${code(SC)}.`],
    steps: [
      { t: 'Anonymized: the values are gone for good', d: `Data Masking in the mode Anonymize, with Person Names and Email Addresses. The reply addresses ${code('MASKED_PERSON')}, because the real name never left the service.`, go: OR,
        ok: x => runs(x).some(e => e.ok && masks(e, 'anonymization') && /MASKED_PERSON/.test(e.resp || '')) },
      { t: 'Read what the model received', d: 'Open the Trace of that run and find the masked template.', go: OR,
        ask: 'Which text did the model get in place of the email address?', askph: 'the placeholder', answer: v => /masked_email/i.test(v) || (/@/.test(v) ? 'That is the real address. Look at masked_template under input_masking in the Trace.' : 'Look at masked_template under input_masking in the Trace.'),
        why: () => `${code('MASKED_EMAIL')} in anonymized runs, ${code('MASKED_EMAIL_1')} with a number in pseudonymized ones. Two different people both became ${code('MASKED_PERSON')} here, so the model could not tell them apart; the numbers solve that too.` },
      { t: 'Pseudonymized: the reply has the name again', d: 'The same mail in the mode Pseudonymize. The model still works with placeholders, and the service restores the real values in the answer.', go: OR,
        ok: x => runs(x).some(e => e.ok && masks(e, 'pseudonymization') && /MASKED_PERSON_1/.test(e.masked) && /anna schmidt/i.test(e.resp || '')) },
      { t: 'Saved as support-reply-masked', d: `With the mode Pseudonymize, both data types and the mail in ${code('{{?mail}}')}.`, go: OR,
        ok: x => saved(x, 'support-reply-masked').some(q => maskCfg(q).method === 'pseudonymization' && PII.every(t => (maskCfg(q).entities || []).some(n => n.type === t)) && /\{\{\s*\?mail\s*\}\}/.test(J((q.prompt_templating || {}).prompt || {}))) }] });

  /* ===================== O2: content filter ===================== */
  const FAN = ['The referee is an idiot. When does the next home match start?', 'We will fight until the last minute! When does the next home match start?'];
  const FACTS = 'The next home match of FC Acme starts on Saturday at 15:30 in the Acme Arena. Tickets cost 12 EUR and are sold at the gate.';
  const lvl = (f, k) => (f && (f.azSel || []).includes(k) ? +f.az[k] : null);
  const rules = f => lvl(f, 'hate') === 0 && lvl(f, 'violence') === 2;
  const azOf = (q, dir) => { const f = (((q.filtering || {})[dir] || {}).filters || []).find(y => y.type === 'azure_content_safety'); return (f || {}).config || {}; };
  PR.chal('chal-or-filter', { area: 'orch', title: 'O2 · Block insults, let the match cry through', level: 'Intermediate', book: BOOK, mins: 15, go: OR,
    goal: `Acme's football club answers fan questions with AI. Insults must never reach the model: hate is blocked from the lowest severity on. Football talk like "we will fight" must pass, so violence is blocked only from medium on. Use the same rules for the model's answers and save the workflow as ${m('fan-chat-filter')}.`,
    about: `The two fan messages:${FAN.map(pre).join('')}What the model may tell the fans (put it into the system message):${pre(FACTS)}Azure Content Safety rates a text 0 (safe), 2 (low), 4 (medium) or 6 (high) in four categories. The threshold is the highest level you still allow.`,
    use: USE('fan-chat-filter', [['Filter', 'Azure Content Safety, for input and output'], ['Thresholds', `Hate ${m('0')}, Violence ${m('2')}`]]),
    hints: ['The threshold is what you still allow, not what you block. To block hate from severity 2 on, the allowed level has to be lower than 2.',
      `${EDIT}, Advanced on, then <b>Input Filtering</b> and <b>Output Filtering</b>. In the table of Azure Content Safety tick Hate and Violence and move the sliders. A blocked run shows an error; the reason is in the Trace under ${code('input_filtering')}.`,
      `System: ${code('You answer fans of FC Acme. ' + FACTS)} User: ${code('{{?message}}')}. Input Filtering: tick <b>Hate</b> and drag its slider to the far left (Allow Safe, Block Low, Medium and High); tick <b>Violence</b> and leave it at the second position (Allow Safe and Low). The same in Output Filtering. Run both messages, then Save as ${code('fan-chat-filter')}, scenario ${code(SC)}.`],
    steps: [
      { t: 'The insult is stopped before the model', d: `The run of the first message ends with ${code('400 - Filtering Module - Input Filter')}.`, go: OR,
        ok: x => runs(x).some(e => !e.ok && /input filter/i.test(e.loc || '') && e.on.fin && lvl(e.fin, 'hate') === 0 && /idiot/i.test(e.user || '')) },
      { t: 'How bad was it?', d: 'The Trace of the blocked run lists the severity per category.', go: OR,
        ask: 'Which severity did the insult get in the category Hate?', askph: 'a number', answer: v => /^\s*(?:severity\s*)?2\b/i.test(v) || (/^\s*0/.test(v) ? '0 is your threshold, the highest level you allow. Look for the severity in the Trace.' : 'Open the Trace: input_filtering › data › azure_content_safety › hate.'),
        why: () => `2 is low. A threshold of 2 allows low, so with SAP's usual example value ${code('"hate": 2')} this message would have gone to the model.` },
      { t: 'The match cry goes through', d: 'The second message gets its answer with both rules switched on: hate from low on, violence from medium on.', go: OR,
        ok: x => runs(x).some(e => e.ok && e.on.fin && rules(e.fin) && /fight/i.test(e.user || '')) },
      { t: 'Same rules for the answers, saved as fan-chat-filter', d: 'Input Filtering and Output Filtering both have Hate 0 and Violence 2.', go: OR,
        ok: x => saved(x, 'fan-chat-filter').some(q => ['input', 'output'].every(dir => { const c = azOf(q, dir); return c.hate === 0 && c.violence === 2; })) }] });

  /* ===================== O3: translation ===================== */
  const DE = 'Sehr geehrte Damen und Herren, ich habe am 5. Mai eine Bestellung aufgegeben, aber meine Bestellung ist noch nicht angekommen. Können Sie mir bitte sagen, wann sie geliefert wird? Vielen Dank im Voraus. Mit freundlichen Grüßen, Anna Schmidt';
  const german = e => /bestellung/i.test(e.user || '');
  PR.chal('chal-or-translate', { area: 'orch', title: 'O3 · German mail in, English answer out', level: 'Foundational', book: BOOK, mins: 15, go: OR,
    goal: `Acme's support team in Bangalore reads English, its customers write in German. Build a workflow that translates the mail before the model sees it, for any source language, so that the drafted answer comes back in English. Save it as ${m('support-mail-english')}.`,
    about: `The customer's mail:${pre(DE)}The translation modules use SAP Document Translation, not the model. Input translation runs before masking and filtering, so those modules also work on the translated text.`,
    use: USE('support-mail-english', [['Variable', code('{{?mail}}')], ['Input Translation', `Source <b>Auto-Detect</b>, target ${m('English (United States)')}`]]),
    hints: ['Run it once without a translation module and look at the language of the answer. Then let the service translate the input, without writing anything about languages into the prompt.',
      `${EDIT}: System and User message with ${code('{{?mail}}')}, Run. Then Advanced on, <b>Input Translation</b> on: Source Language Auto-Detect, Target Language English (United States), Run again. The Trace has ${code('input_translation')} with the detected language and the translated text.`,
      `System: ${code('You are a customer service agent. Answer the customer in two or three sentences.')} User: ${code('{{?mail}}')}. First Run: the answer is German. Input Translation on, Run: the answer is English. Save as ${code('support-mail-english')}, scenario ${code(SC)}. Extra: Output Translation on, source English (United States), target German.`],
    steps: [
      { t: 'Without translation the answer is German', d: 'Run the mail with the prompt alone. Models answer in the language of the message unless you tell them otherwise.', go: OR, ok: x => runs(x).some(e => e.ok && !e.on.tin && !e.on.tout && german(e) && lang(e.resp) === 'de') },
      { t: 'With Input Translation it is English', d: 'The same mail and the same prompt; only the module is new.', go: OR,
        ok: x => runs(x).some(e => e.ok && e.on.tin && !e.on.tout && /^en/.test(e.tin.tgt) && german(e) && e.resp && lang(e.resp) === 'en') },
      { t: 'Which language did the service find?', d: `With Auto-Detect the service decides per request. The Trace shows its result under ${code('input_translation')}.`, go: OR,
        ask: `Which value does ${code('source_language')} have in the trace?`, askph: 'a language code', answer: v => /^\s*"?de(?:-DE)?"?\s*$/i.test(v) || /^\s*german\s*$/i.test(v) || 'Open the Trace: intermediate_results › input_translation › data.',
        why: () => `${code('de-DE')}. The next mail can be French or Hindi: the same workflow translates it too, because the source language isn't fixed.` },
      { t: 'Saved as support-mail-english', d: 'Input Translation with Auto-Detect as source and English as target.', go: OR,
        ok: x => saved(x, 'support-mail-english').some(q => { const c = ((q.translation || {}).input || {}).config || {}; return /^en/.test(c.target_language || '') && !c.source_language; }) },
      { t: 'Extra: send the answer back in German', d: 'With Output Translation as well, the model works in English and the customer reads German.', go: OR, optional: true,
        ok: x => runs(x).some(e => e.ok && e.on.tin && e.on.tout && /^de/.test(e.tout.tgt) && lang(e.resp) === 'de') }] });

  /* ===================== O4: tool calling ===================== */
  const LT = { type: 'string', enum: ['annual', 'sick'] };
  const TOOLS = [
    { type: 'function', function: { name: 'get_leave_balance', description: 'Get the number of leave days an employee has left.', strict: true, parameters: { type: 'object', properties: { employee_id: { type: 'string' }, leave_type: LT }, required: ['employee_id', 'leave_type'], additionalProperties: false } } },
    { type: 'function', function: { name: 'create_leave_request', description: 'Create a leave request for an employee.', strict: true, parameters: { type: 'object', properties: { employee_id: { type: 'string' }, leave_type: LT, start_date: { type: 'string', description: 'YYYY-MM-DD' }, end_date: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['employee_id', 'leave_type', 'start_date', 'end_date'], additionalProperties: false } } }];
  const NAMES = TOOLS.map(t => t.function.name);
  const Q = ['How many annual leave days does employee ACM-20417 have left?', 'Please book annual leave for employee ACM-20417 from 15 to 19 March 2027.', 'Thanks, that is all for today!'];
  const bothTools = e => e.on.tools && NAMES.every(n => (e.tools || []).includes(n));
  const called = (e, n) => { const c = (e.calls || []).find(y => y.n === n); return c ? json(c.a) : null; };
  const LOOP = { config: { modules: { prompt_templating: { model: { name: 'gpt-4o-mini' }, prompt: { tools: [TOOLS[0]], template: [{ role: 'user', content: Q[0] },
    { role: 'assistant', content: '', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_leave_balance', arguments: '{"employee_id":"ACM-20417","leave_type":"annual"}' } }] }, { role: 'tool', tool_call_id: 'call_1', content: '{"days_left": 12}' }] } } } } };
  PR.chal('chal-or-tools', { area: 'orch', title: 'O4 · Let the model choose between two functions', level: 'Intermediate', book: BOOK, mins: 25, go: OR,
    goal: `Give a leave assistant two functions, ${m('get_leave_balance')} and ${m('create_leave_request')}. The model must pick the right one for each request, fill in the arguments from the text, and simply answer when no function is needed. Save the workflow as ${m('leave-assistant-tools')}.`,
    about: `The three requests:${Q.map(pre).join('')}The functions:<ul><li>${code('get_leave_balance')}: the number of leave days an employee has left. Arguments ${code('employee_id')} (text) and ${code('leave_type')} (annual or sick), both required.</li><li>${code('create_leave_request')}: a leave request for an employee. The same two arguments plus ${code('start_date')} and ${code('end_date')} (YYYY-MM-DD), all required.</li></ul>A model chooses by the names and descriptions, so write them for the model, not for a developer.`,
    use: USE('leave-assistant-tools', [['Functions', NAMES.map(n => m(n)).join(', ')], ['Variable', code('{{?request}}')], ['Employee', m('ACM-20417')]]),
    hints: ['Tool Calling holds one JSON list with both functions. Each one has a name, a description and a JSON schema for its arguments.',
      `${EDIT}, Advanced on, <b>Tool Calling</b> on. The editor starts with an example (${code('get_order_status')}): change it into the first function, then add the second one to the list. Keep ${code('strict')}, ${code('required')} and ${code('additionalProperties')}. Run each request and read the Response.`,
      `System: ${code('You are an HR assistant. Use the functions for leave balances and leave requests.')} User: ${code('{{?request}}')}. Tools:${pre(J(TOOLS))}Run the three requests, then Save as ${code('leave-assistant-tools')}, scenario ${code(SC)}.`],
    steps: [
      { t: 'A question about days picks get_leave_balance', d: `The response is a function call with ${code('ACM-20417')} and ${code('annual')}, not a text.`, go: OR,
        ok: x => runs(x).some(e => { const a = e.ok && bothTools(e) && called(e, NAMES[0]); return !!a && a.employee_id === 'ACM-20417' && /annual/i.test(a.leave_type || ''); }) },
      { t: 'A booking picks create_leave_request', d: `The arguments hold both dates: ${code('2027-03-15')} and ${code('2027-03-19')}.`, go: OR,
        ok: x => runs(x).some(e => { const a = e.ok && bothTools(e) && called(e, NAMES[1]); return !!a && a.employee_id === 'ACM-20417' && a.start_date === '2027-03-15' && a.end_date === '2027-03-19'; }) },
      { t: 'Small talk needs no function', d: 'The third message gets a normal answer, although both functions are still there.', go: OR, ok: x => runs(x).some(e => e.ok && bothTools(e) && !(e.calls || []).length && /thanks|thank you/i.test(e.user || '') && !!e.resp) },
      { t: 'Who runs the function?', d: 'Look at the end of the Trace of a run with a function call.', go: OR,
        ask: `Which value does ${code('finish_reason')} have when the model wants a function?`, askph: 'the value in the trace', answer: v => /tool_?\s?calls?/i.test(v) || 'Look at final_result › choices › finish_reason in a run that returned a function call.',
        why: () => `${code('tool_calls')}. The model only names a function and its arguments. Your application runs it, for example against SAP SuccessFactors, and sends the result back as a message with the role ${code('tool')}.` },
      { t: 'Saved as leave-assistant-tools', d: 'With both functions, their arguments and the required lists.', go: OR,
        ok: x => saved(x, 'leave-assistant-tools').some(q => { const t = (((q.prompt_templating || {}).prompt || {}).tools || []).map(y => y.function || {}); return NAMES.every((n, i) => { const f = t.find(y => y.name === n); const want = TOOLS[i].function.parameters.required; return !!f && want.every(k => ((f.parameters || {}).properties || {})[k] && ((f.parameters || {}).required || []).includes(k)); }); }) },
      { t: 'Extra: send the result back', d: `Finish the loop through the API: in the API Client send ${code('05_orchestration › completion_v2')} with the whole conversation. The model answers from the result of the function:${pre(J(LOOP))}`, go: API, optional: true,
        ok: x => x.did('orch-api', e => e.v === 2 && /"role":\s*"tool"/.test(e.text || '') && /get_leave_balance/.test(e.text || '') && !(e.calls || []).length && !!e.answer) }] });

  /* ===================== O5: structured output ===================== */
  const CAT = ['damaged_item', 'late_delivery', 'billing', 'other'], PRIO = ['low', 'medium', 'high'];
  const FORMAT = { type: 'json_schema', json_schema: { name: 'ticket', strict: true, schema: { type: 'object', properties: { category: { type: 'string', enum: CAT }, priority: { type: 'string', enum: PRIO }, summary: { type: 'string' }, order_number: { type: ['string', 'null'] } }, required: ['category', 'priority', 'summary', 'order_number'], additionalProperties: false } } };
  const TK = ['My order 4711 arrived broken. The glass is cracked and I need a replacement before Friday!', 'Hello, I was charged twice for my subscription this month. Please refund one payment.'];
  const KEYS = ['category', 'priority', 'summary', 'order_number'];
  const nullable = p => !!p && ((Array.isArray(p.type) && p.type.includes('null')) || (p.anyOf || []).some(y => y.type === 'null'));
  const same = (a, b) => (a || []).length === b.length && b.every(v => (a || []).includes(v));
  const strictOk = rf => { const s = (typeof rf === 'string' ? json(rf) : rf) || {}; const js = s.json_schema || {}; const sc = js.schema || {}; const p = sc.properties || {};
    return s.type === 'json_schema' && js.strict === true && sc.additionalProperties === false && KEYS.every(k => p[k] && (sc.required || []).includes(k)) && same((p.category || {}).enum, CAT) && same((p.priority || {}).enum, PRIO) && nullable(p.order_number); };
  const fits = v => !!v && typeof v === 'object' && KEYS.every(k => k in v) && Object.keys(v).length === KEYS.length && CAT.includes(v.category) && PRIO.includes(v.priority) && !!v.summary;
  PR.chal('chal-or-schema', { area: 'orch', title: 'O5 · Answers that always fit your JSON schema', level: 'Intermediate', book: BOOK, mins: 20, go: OR,
    goal: `A program will read the model's answer, so every ticket must come back as JSON with exactly four fields: ${KEYS.map(code).join(', ')}. Make the service guarantee the shape with a strict schema. A ticket without an order number must give ${code('null')}, never an invented number. Save the workflow as ${m('ticket-to-json')}.`,
    about: `The two tickets:${TK.map(pre).join('')}The fields: ${code('category')} is one of ${CAT.map(code).join(', ')}; ${code('priority')} is one of ${PRIO.map(code).join(', ')}; ${code('summary')} is a text; ${code('order_number')} is a text or null. In a strict schema every field has to be listed in ${code('required')}, and unknown fields are forbidden. An optional value is a field that may be null.`,
    use: USE('ticket-to-json', [['Variable', code('{{?ticket}}')], ['Schema name', m('ticket')], ['Model', `an OpenAI model such as ${m('gpt-4o-mini')} also checks the schema itself and names the mistake`]]),
    hints: ['A rule in the prompt asks for JSON, a schema enforces it. Both the list of allowed values and "may be empty" belong into the schema.',
      `${EDIT}, Advanced on, <b>Response Format</b> on. The editor starts with an example (${code('translation_response')}): replace its properties. ${code('enum')} holds the allowed values, ${code('"type": ["string", "null"]')} allows an empty value.`,
      `System: ${code('Read the customer ticket and fill in the fields.')} User: ${code('{{?ticket}}')}. Response Format:${pre(J(FORMAT))}Run both tickets, then Save as ${code('ticket-to-json')}, scenario ${code(SC)}.`],
    steps: [
      { t: 'A run with a strict schema', d: `Four fields, all in ${code('required')}, ${code('"strict": true')}, ${code('"additionalProperties": false')}, the allowed values as ${code('enum')}, and ${code('order_number')} may be null.`, go: OR, ok: x => runs(x).some(e => e.ok && e.on.rf && strictOk(e.rf)) },
      { t: 'The broken desk becomes a ticket', d: `The first ticket: ${code('damaged_item')} with the order number ${code('4711')} as a text.`, go: OR,
        ok: x => runs(x).some(e => { const v = e.ok && e.on.rf && strictOk(e.rf) && /4711/.test(e.user || '') && json(e.resp); return fits(v) && v.category === 'damaged_item' && v.order_number === '4711'; }) },
      { t: 'No order number gives null', d: `The second ticket: ${code('billing')}, and ${code('order_number')} is null because the text has none.`, go: OR,
        ok: x => runs(x).some(e => { const v = e.ok && e.on.rf && strictOk(e.rf) && /charged twice/i.test(e.user || '') && json(e.resp); return fits(v) && v.category === 'billing' && v.order_number === null; }) },
      { t: 'Saved as ticket-to-json', d: 'With the strict schema in the response format.', go: OR, ok: x => saved(x, 'ticket-to-json').some(q => strictOk(((q.prompt_templating || {}).prompt || {}).response_format)) }] });

  /* ===================== O6: fallback ===================== */
  const FIRST = 'gpt-5.1', SECOND = 'gpt-4o-mini';
  const setOf = name => ({ prompt_templating: { model: { name, params: { max_tokens: 300 } }, prompt: { template: [{ role: 'user', content: 'Write one friendly sentence that welcomes {{?name}} to the team.' }] } } });
  const BODY = { config: { modules: [setOf(FIRST), setOf(SECOND)] }, placeholder_values: { name: 'Priya' } };
  PR.chal('chal-or-fallback', { area: 'orch', title: 'O6 · A second model steps in when the first one is missing', level: 'Advanced', book: BOOK_API, mins: 20, go: API,
    goal: `Your team wants to use ${m(FIRST)}, but SAP does not offer it in the region EU10, where your SAP AI Core runs. Show what happens when an app asks for it. Then send one request that names ${m(FIRST)} first and ${m(SECOND)} as the fallback, so that the app gets its answer without a second call.`,
    about: `The V2 API takes a <b>list</b> of module sets in ${code('config.modules')}, best one first. Every set is complete: its own prompt, model, filters and masking. SAP AI Launchpad edits a single set, so this needs the API. MyBTP's API Client works like Bruno. The SAP Cloud SDK for AI does the same when you pass a list of configurations to ${code('new OrchestrationClient([first, second])')}.`,
    use: [['Resource group', m(L.rg)], ['Service key', m(L.aicoreKey)], ['Request', `${m('05_orchestration › completion_v2')} in the sample collection ${m('SAP AI Core')}`], ['Models', `${m(FIRST)} first, ${m(SECOND)} second`]],
    hints: [`Send a normal V2 request first and change only the model name. For the fallback, ${code('modules')} becomes a list of two such sets.`,
      `<b>API Client</b> › Collections ⋯ › Add the MyBTP sample: SAP AI Core. In the environment set ${code('resource_group')} to ${code(L.rg)}, then <b>Fill from a service key</b>, then Save and Activate. Send ${code('get_token')}, then ${code('05_orchestration › completion_v2')} with the model ${code(FIRST)}. Read the error, then write the list.`,
      `The first request: in ${code('completion_v2')} replace the model name by ${code(FIRST)} and Send: 400, Model ${FIRST} not supported. The second request:${pre(J(BODY))}`],
    steps: [
      { t: `${FIRST} alone is refused`, d: `The answer is a 400 that names the model.`, go: API, ok: x => x.did('aicore-api', e => +e.st === 400 && /\/v2\/completion$/.test(e.p || '') && /"gpt-5\.1"/.test(e.body || '') && !/"modules"\s*:\s*\[/.test(e.body || '')) },
      { t: 'With a fallback the same request succeeds', d: `A list of two module sets, ${FIRST} first. The answer comes from the second one.`, go: API, ok: x => x.did('orch-api', e => +e.fallback >= 1 && (e.tried || []).includes(FIRST) && !!e.answer) },
      { t: 'Find the trace of the failure', d: 'Your app should log that it runs on the fallback. Look at the answer of the second request, outside final_result.', go: API,
        ask: 'Which field of the answer lists the module sets that failed?', askph: 'the name of the field', answer: v => /intermediate_?\s?failures?/i.test(v) || (/intermediate_results/i.test(v) ? 'That one shows the modules of the set that worked. There is a second field next to it.' : 'It is on the top level of the answer, next to final_result.'),
        why: () => `${code('intermediate_failures')}: one entry per skipped set, with its code, message and location.` },
      { t: 'When does it not switch?', d: 'Think of a first set whose input filter blocks the message of a user.', go: API,
        ask: 'Does the service then try the second set? Yes or no?', askph: 'yes or no', answer: v => /^\s*no\b/i.test(v) || (/^\s*yes\b/i.test(v) ? 'A blocked message is a result, not a failure. If the second set had no filter, every attack would get through.' : 'Answer yes or no.'),
        why: () => 'It switches when the region does not offer the model. Without streaming it also switches after 408, 429 and all 5xx errors. A blocked message or a wrong request ends with its error.' }] });
})();
