/* Practice phase 6: SAP's intent-based Joule Studio tutorials (area 'jintent').
   They share one flow in Joule Work › Develop: create (name, intent, Quick Create or Ideate and Plan) → Intent →
   Requirement → Specification → Solution → Testing → Try. PR.intentTut builds the steps from a short definition;
   checks read the 'jw-sol' events (jw-dev.js emitSol) and 'jw-try' events (Try tab). */
'use strict';
(function () {
  const m = PR.m; const L = PR.L;
  const DEV = '#/joule-studio/develop';
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  PR.USE_AREA.jintent = [['App', 'Joule Work › Develop (MyBTP home › Joule Work, or Joule Studio in the product switcher)'], ['System landscape', 'SAP S/4HANA as the backend; the generated agents use simulated data, as in SAP\'s Agent Lab']];

  /* def: name, intent, mode 'quick'|'ideate'|'either', prof (JWD profile key), type, via 'tile'|'prompt',
     answers [[question, answer]], tries [[prompt, re]], testing, deploy, about, use, extra (more steps), afterCreate,
     today: 1 for a tutorial in today's layout, it brings all its steps itself: steps(h) */
  // helpers for the steps of a tutorial in today's layout. opened: pages that the learner opened, not Joule
  const HERE = (def, sol) => {
    const find = () => ((S.js || {}).solutions || []).find(s => s.ga && !s.away && same(s.name, def.name));
    return { ev: (x, step) => x.did('jw-sol', e => e.step === step && sol(e)), opened: (x, re) => x.did('jw-open', e => same(e.sol, def.name) && re.test(e.page)), find, to: part => () => { const s = find(); return s ? `${DEV}/${s.id}${part ? `/${part}` : ''}` : DEV; } };
  };
  const SIDE = 'If the list on the left is hidden, the icon in front of the title shows it.';
  PR.INTENT = {}; // the definitions, also for the Show me scripts (pr-show-jstudio.js)
  // SAP wrote most of these tutorials for the layout with the phase bar. MyBTP shows it while such a tutorial is open (jwOld, see JW.ga)
  const LAYOUT = ['Layout', 'Joule Studio with the bar Intent › Requirement › Specification › Solution, as in SAP\'s pictures. SAP has a new layout today. MyBTP shows the older one only while this tutorial is open (Joule Work › your user › Settings › Develop).'];
  PR.intentTut = (slug, def) => {
    PR.INTENT[slug] = def;
    const type = def.type || 'Agent'; const tile = def.via !== 'prompt';
    const sol = e => (def.via === 'prompt' ? e.prof === def.prof && e.type === type : same(e.sol, def.name) && (!def.prof || e.prof === def.prof));
    const ev = step => x => x.did('jw-sol', e => e.step === step && sol(e));
    const modeTxt = def.mode === 'ideate' ? `<b>clear</b> the <b>Quick Create</b> checkbox (Ideate and Plan: Joule asks clarifying questions first)` : def.mode === 'either' ? `choose <b>Quick Create</b> (fast) or clear it to <b>Ideate and Plan</b> (Joule asks clarifying questions first)` : `select <b>Quick Create</b> (Joule skips the questions and adds <i>Fast Track</i> to the prompt)`;
    const steps = def.today ? def.steps(HERE(def, sol)) : [
      tile ? { t: `Create the ${type === 'Agent' ? 'agent' : type.toLowerCase()} "${def.name}"`, d: `Open Joule Work › <b>Develop</b>. ${def.tileText || `On the <b>${type}</b> tile choose <b>Create</b>`}, keep <b>New Solution</b>, enter the name ${code(def.name)} and the intent statement:<pre class="pr-pre">${esc(def.intent)}</pre>Then ${modeTxt} and choose <b>Create</b>. Your intent statement becomes the first prompt in the chat on the right.`, go: DEV,
        ok: x => x.did('jw-sol', e => e.step === 'create' && sol(e) && (def.mode === 'either' || !def.mode && e.quick || def.mode === 'quick' && e.quick || def.mode === 'ideate' && !e.quick)) }
        : { t: 'Describe the solution with + Create', d: `Open Joule Work › <b>Develop</b>, type the prompt in the box "Describe the solution you want to build" (clear Quick Create if it is offered) and send it:<pre class="pr-pre">${esc(def.intent)}</pre>Joule names the solution from the prompt and starts on the intent.`, go: DEV,
          ok: x => x.did('jw-sol', e => e.step === 'create' && sol(e)) },
      { t: def.bizq ? 'Confirm the business goals, review the intent' : 'Intent: let Joule map it to SAP\'s reference architecture', d: (def.bizq ? 'Even with Quick Create, Joule asks for the <b>Business Goals & Success Criteria</b>: pick at least one measurable metric and submit (or type your own in the chat, e.g. "no baseline yet" for unknown details). ' : '') + (def.answers ? `Joule asks clarifying questions. Answer them with the options or by typing in the chat. SAP's tutorial uses:<ul>${def.answers.map(a => `<li>${esc(a[0])} <b>${esc(a[1])}</b></li>`).join('')}</ul>` : def.mode === 'ideate' || def.mode === 'either' ? 'If Joule asks clarifying questions, answer them with your judgement (the backend is SAP S/4HANA). ' : '') + `When ${code('intent.md')} is written, open the <b>Intent</b> tab: the <b>Idea Board</b> shows the business process${def.process ? ` (${esc(def.process)})` : ''}, the fit-gap analysis and the <b>Intent fit</b> percentage.`, go: DEV,
        ok: x => ev('intent')(x) && (!def.bizq || x.did('jw-sol', e => e.step === 'intent' && sol(e) && e.qa >= 1)) && (!def.answers || x.did('jw-sol', e => e.step === 'intent' && sol(e) && e.qa >= Math.min(def.answers.length, 3))) },
      { t: 'Requirement: generate the PRD', d: `Enter ${code('Create requirements')} in the chat (Quick Create does it by itself). Review the <b>Product Requirements Document</b>, in particular the <b>Solution Architecture</b> section that says what will be created.`, go: DEV, ok: ev('requirement') },
      { t: 'Specification: turn the PRD into tasks', d: `Enter ${code('Create specification')}. When the summary appears, open the <b>Code</b> tab: the ${code('specification/')} folder has a ${code('specification.md')} per asset with the task list.`, go: DEV, ok: ev('specification') },
      { t: 'Solution: build it', d: `Choose <b>Build</b> (top right) or enter ${code(def.buildCmd || 'Implement the solution')}. Joule works through the specification, ticks the tasks and writes the code, the data and the tests. Explore the result in the <b>Code</b> tab.`, go: DEV, ok: ev('solution') },
    ];
    if (def.evalStep) steps.push({ t: 'Review the agent definition, generate evaluation scenarios', d: 'Select the agent under the solution and open <b>Design</b> (the low-code agent definition): LLM configuration, <b>Agent Configurations</b> (circuit-breaker threshold, thread TTL, summarization trigger) and the <b>MCP Servers</b> Joule configured. In the <b>Evaluation</b> section choose <b>Generate scenarios</b>.', go: DEV, ok: x => x.did('jw-eval', e => sol(e)) });
    if (def.testing !== false && !def.today) steps.push({ t: def.testSol ? 'Testing: rerun the tests with Test Solution' : 'Testing: read the automated test results', d: 'Choose the <b>Testing</b> tab: total tests, passed and failed, code coverage, the overall score, and the validation per artifact.' + (def.testSol ? ' Choose <b>Test Solution</b> to run the suite again (sometimes it finds something new).' : ''), go: DEV, ok: def.testSol ? x => x.did('jw-test', e => sol(e)) : x => ev('solution')(x) && x.visited(/#\/joule-studio\/develop\/[^/]+\/testing/) });
    (def.tries || []).forEach(([p, re], i) => steps.push({ t: i ? `Try: ${p.length > 60 ? p.slice(0, 57) + '…' : p}` : `Try your agent: "${p}"`, d: `${i ? '' : 'Open the <b>Solution</b> phase, view <b>Try</b>, and enter prompts where it says "Can I help with anything else". '}Ask:<pre class="pr-pre">${esc(p)}</pre>${def.tryNotes && def.tryNotes[i] ? def.tryNotes[i] : ''}`, go: DEV,
      ok: x => x.did('jw-try', e => (def.via === 'prompt' ? e.prof === def.prof : same(e.sol, def.name)) && re.test(e.text || '')) }));
    (def.extra || []).forEach(s => steps.push(s));
    PR.tut(slug, { jwOld: def.today ? 0 : 1, about: def.about, use: [...(def.today ? [] : [LAYOUT]), [def.via === 'prompt' ? 'Prompt' : `${type} name`, def.via === 'prompt' ? 'the prompt in step 1 (Joule names the solution)' : m(def.name)], ['Mode', def.mode === 'ideate' ? 'Ideate and Plan (Quick Create off)' : def.mode === 'either' ? 'Quick Create or Ideate and Plan' : 'Quick Create'], ...(def.use || [])], steps });
  };

  /* ---------- batch 2 ---------- */
  PR.intentTut('joule-studio-hr-onboarding-assistant', {
    name: 'HR Virtual Assistant', prof: 'hr', mode: 'either',
    intent: 'Create an AI agent that acts as an HR virtual assistant, answers employee HR questions, analyzes workforce data, predicts attrition risks, and generates actionable insights and development recommendations using simulated HCM data.',
    about: 'Build an HR agent from one intent statement: Joule maps it to "Recruit to Retire", writes the PRD and the specification, builds a Python A2A agent with simulated HCM data, runs its tests, and you try it (and deploy it if you like).',
    buildCmd: 'Build solution for this project',
    tries: [['What is the attrition risk for employee E004?', /attrition|risk/i], ['Show me workforce analytics for the Engineering department', /workforce|analytic/i]],
    extra: [{ t: 'Deployment: deploy and use Try now', d: 'Choose <b>Deploy</b> (top right) › <b>Deploy</b>. Expand the deployment record and choose <b>Try now</b> to talk to the deployed agent over A2A.', go: DEV,
      ok: x => x.visited(/#\/joule-studio\/agent\//) || x.did('jw-try', e => same(e.sol, 'HR Virtual Assistant') && e.live) }],
  });
  PR.intentTut('joule-studio-fi-collection-workbench', {
    via: 'prompt', prof: 'coll', type: 'Application', mode: 'ideate', name: 'Collections workbench',
    intent: 'I need a collections workbench that shows overdue customer receivables. Set up automated payment reminder sequences, and create an AI assistant that can draft personalized collection emails based on the customer\'s payment history and outstanding invoices.',
    about: 'One prompt, three assets: Joule plans a CAP + React workbench for AR specialists, an n8n workflow for tiered payment reminders and a Python agent that drafts collection emails. You preview the solution at the end.',
    testing: false,
    tries: [['Draft an email for customer CR1001', /draft|email/i]], tryNotes: ['The solution has three assets. Open the breadcrumb menu next to the phase and pick the one ending in <b>-agent</b> (AI Agent): its view is <b>Try</b>. The n8n reminder workflow and the CAP + React app are in the <b>Code</b> tab.'],
  });
  PR.intentTut('joule-studio-cx-agent-create', {
    name: 'AI Sales Assistant', prof: 'cx', mode: 'quick',
    intent: 'AI-powered discount strategy suggestion agent that analyzes customer orders and margin targets from SAP S/4HANA SD, providing sales reps with contextualized discount recommendations.',
    about: 'Sales reps want 2–3 ranked discount strategies (discount %, rationale, win probability, margin impact) from the customer\'s order history and margin targets. Quick Create takes the intent through to a tested agent.',
    tries: [['How can I use this solution?', /how can i use/i], ['Recommend discount strategy for customer Best Run SAP Company', /discount|strateg/i]],
  });
  PR.intentTut('joule-studio-fi-collection-assistant', {
    name: 'AR Collection Email', prof: 'collmail', mode: 'either',
    intent: 'Create an agent which drafts personalized collection emails based on payment history and outstanding items.',
    about: 'An agent for AR clerks that picks the escalation tone (friendly → firm → legal warning) and drafts a collection email from open items and payment history. Try it with Ideate and Plan to answer SAP\'s six questions.',
    answers: [['Who are the primary users of this agent?', 'Accounts receivable clerks and finance managers'], ['What pain points do they face today?', 'Manual email drafting, escalation tone applied inconsistently, inaccurate emails damage customer relationships'], ['What data should the agent use?', 'Outstanding invoice amounts and due dates, customer payment history, customer master data'], ['How should the agent handle escalation?', 'Select a tone automatically (friendly reminder → firm → legal warning) by days overdue or prior reminders; the AR clerk approves drafts'], ['What is your current system landscape?', 'SAP S/4HANA Public Cloud'], ['What does success look like?', 'Reduce DSO, reduce manual drafting time, increase the collection rate']],
    testing: false,
    tries: [['How can I use this solution?', /how can i use/i], ['Draft a collection email for customer CR1003', /draft|email/i]], tryNotes: ['', 'Check the tone the agent picked and why. The draft is never sent automatically.'],
  });
  // with answers the intent check wants answered questions: only on the Ideate path, so relax it for Quick Create
  (it => { const s = it.steps[1]; const ok = s.ok; s.ok = x => ok(x) || x.did('jw-sol', e => e.step === 'intent' && same(e.sol, 'AR Collection Email') && e.quick); })(PR.item('joule-studio-fi-collection-assistant'));
  PR.intentTut('joule-studio-scm-equipment-assistant', {
    name: 'Equipment Troubleshooting Agent', prof: 'equip', mode: 'quick', process: 'Acquire to Decommission',
    intent: 'Create an AI agent that helps maintenance technicians quickly access equipment history and troubleshooting guidance.',
    about: 'A troubleshooting helper for maintenance technicians. Joule (with SAP Signavio) maps the intent to "Acquire to Decommission"; the agent answers from simulated equipment history.',
    testing: false,
    tries: [['How can I test this agent?', /how can i test/i], ['Compressor C-210 is overheating. What should I check?', /overheat|check|vibrat|slip|leak/i]], tryNotes: ['Joule lists the prompts the generated agent understands.', ''],
  });
  /* ---------- batch 3 ---------- */
  PR.intentTut('joule-studio-spend-supplier-assistant', {
    name: 'Supplier Performance Assistant', prof: 'supp', mode: 'either',
    intent: 'Create an AI agent that monitors supplier performance, identifies at-risk suppliers, and recommends approved alternative suppliers using simulated procurement data.',
    about: 'A procurement agent: supplier KPIs (on-time delivery, quality, price variance), at-risk suppliers and approved alternatives, from simulated procurement data. Quick Create runs every phase by itself; Ideate and Plan pauses for your answers and commands.',
    buildCmd: 'Build the solution',
    tries: [['review all suppliers and their KPI scores', /review all suppliers|kpi/i], ['Recommend an alternative for Global Chem Corp.', /alternativ/i]],
    extra: [{ t: 'Deployment: deploy and use Try now', d: 'Choose <b>Deploy</b> › <b>Deploy</b>, expand the deployment record and choose <b>Try now</b>.', go: DEV, ok: x => x.did('jw-try', e => same(e.sol, 'Supplier Performance Assistant') && e.live) }],
  });
  PR.intentTut('joule-studio-n8n-workflow-create', {
    name: 'IT Incident Triage + Auto Routing Agent', prof: 'inc', type: 'n8n Workflow', mode: 'quick', testing: false,
    intent: 'You are an IT operations AI agent built using N8N workflows to analyze incoming incident reports from multiple sources (webhook payloads, JSON logs) and classify them into severity levels (P1–P4), detect probable root cause category (application, infrastructure, integration, user error), and generate a structured incident ticket payload. You must: Normalize unstructured incident text into structured JSON; Identify urgency and impact based on keywords and patterns; Suggest next best action (restart service, escalate, ignore, collect logs); Route output to appropriate n8n workflow nodes (e.g., "high-priority-escalation", "auto-resolution", "log-analysis").',
    about: 'An n8n workflow from an intent: severity P1–P4, root cause category, ticket payload and routing. Then you change the finished workflow twice: once with an intent (SAP Task Center approval node) and once by hand (SAP Agent node), and execute it.',
    extra: [
      { t: 'Change the workflow with intent: add SAP Task Center', d: 'With the solution built, enter in the chat:<pre class="pr-pre">Add an SAP Task Center node within the N8N workflow to send workflow approvals to the manager</pre>Open the workflow in the Solution view: the new node asks the manager before an escalation ticket is created. The <b>Switch</b> behind it follows the decision.', go: DEV,
        ok: x => x.did('jw-n8n', e => same(e.sol, 'IT Incident Triage + Auto Routing Agent') && e.node === 'SAP Task Center' && e.how === 'intent') },
      { t: 'Add an SAP Agent node with +', d: 'In the n8n canvas choose <b>+</b> (Add node) on the right, type <b>SAP Agent</b> and select it. This node calls an AI agent of another solution. Its details open: you would choose the agent there. Close them. The node has no line yet, so it does not run.', go: DEV,
        ok: x => x.did('jw-n8n', e => same(e.sol, 'IT Incident Triage + Auto Routing Agent') && e.node === 'SAP Agent' && e.how === 'plus') },
      { t: 'Execute the workflow', d: 'Choose <b>Execute workflow</b>. The workflow waits for a message: take "Database outage (monitoring)" and choose <b>Send test message</b>. The severity is P1, so it waits for the manager: <b>Open task</b> › <b>Approve</b>, then go back with the Back button of the browser. Every node on the way has a green tick. Double-click a node to see its data.', go: DEV, ok: x => x.did('jw-n8n', e => same(e.sol, 'IT Incident Triage + Auto Routing Agent') && e.exec && e.status !== 'error') },
    ],
  });
  PR.intentTut('create-invoice-exception-agent-with-n8n', {
    name: 'Invoice Exception Agent', prof: 'invexc', type: 'n8n Workflow', mode: 'quick', today: 1,
    intent: 'Create an n8n workflow with a webhook trigger, triggered by a Joule Agent from SAP Joule chat. The workflow reads all blocked supplier invoices from SAP S/4HANA Cloud using the SAP MCP Client, analyses each invoice using a SAP Agent to identify the block reason across Purchase Order, Goods Receipt, and Supplier Contract, presents the agent\'s findings to the AP Clerk in SAP Task Center using SAP Human-in-the-Loop, and — if the AP Clerk approves — releases the invoice in S/4HANA Cloud via the SAP MCP Client.',
    about: 'Supplier invoices are blocked when they do not fit the purchase order, the goods receipt or the contract. Today people look up the reason in many places. In this tutorial one sentence becomes an n8n workflow: it reads the blocked invoices, a model finds the reason, and the AP clerk decides once in the SAP Task Center before anything is released. You follow each document that Joule writes on the way.',
    use: [['Approver', `${m('learner@example.com')} (that is you)`], ['Workflow', m('blocked-invoice-release-workflow')], ['SAP\'s preview', 'SAP\'s tutorial ends before the first run. In MyBTP you can also execute and deploy the workflow.']],
    steps: h => [
      { t: 'Create the n8n workflow "Invoice Exception Agent"', d: `Open Joule Work and choose <b>Develop</b> in the navigation bar on the left (SAP's text calls it Joule Studio). On the tile <b>n8n Workflow</b> choose <b>Create</b>. If you see a solution instead of the tiles, choose <b>New</b> in the Solutions pane first. Fill in:<ul><li><b>Solution</b>: New Solution</li><li><b>Name</b>: ${code('Invoice Exception Agent')}</li><li><b>Intent Statement</b>:</li></ul><pre class="pr-pre">${esc(PR.INTENT['create-invoice-exception-agent-with-n8n'].intent)}</pre><b>Quick Create</b> stays ticked: Joule only asks what it cannot find out. Choose <b>Create</b>.`, go: DEV,
        ok: x => x.did('jw-sol', e => e.step === 'create' && same(e.sol, 'Invoice Exception Agent') && e.type === 'n8n Workflow' && e.quick) },
      { t: 'Look behind the first steps, read the intent summary', d: `Joule writes down each step in the chat on the right. Scroll up to the first ones:<ol><li>Click the first <b>Activate Skill</b>. It is ${code('intent-analysis')}, the skill that turns your sentence into a plan.</li><li>Below <b>Called 4 tools</b> click <b>Analyzing Fit-Gap in SAP Knowledge Graph</b>: what does SAP cover already, and what must be built?</li><li>Choose <b>Intent Summary</b> under <b>Solution Progress</b> on the left. Read the business challenge, the process hierarchy, the key findings and, at the end, the <b>Intent fit</b>.</li></ol>`, go: h.to('intent'),
        ok: x => h.ev(x, 'intent') && x.did('jw-step', e => same(e.sol, 'Invoice Exception Agent') && e.open && e.skill === 'intent-analysis') && h.opened(x, /^intent$/) },
      { t: 'Requirements: read the guardrails, name the approver', d: `Joule goes on by itself and writes the <b>Product Requirements Document</b>. Read two parts of it:<ul><li><b>Solution Architecture</b> › Automation & Agent Behaviour: what the workflow does alone, what a person decides, and what it writes to SAP S/4HANA</li><li><b>Risks, Assumptions, and Dependencies</b></li></ul>Then Joule waits for you in the chat, because it must not guess who decides about an invoice. Write ${code('learner@example.com')} into the box below the question and choose <b>Submit Answer</b>.`, go: h.to('requirement'),
        ok: x => { const s = h.find(); return h.ev(x, 'requirement') && !!s && (s.qa || []).some(q => q.a && !q.skip && (q.who || /@/.test(q.a))); } },
      { t: 'Specifications: the plan for each node', d: `Now Joule writes the specification and builds the solution. When the summary stands in the chat, choose <b>Specifications</b> under <b>Solution Progress</b>. ${SIDE} Unfold the parts of ${code('blocked-invoice-release-workflow')}:<ul><li><b>Workflow Topology</b>: how the nodes are connected</li><li><b>R1</b> to <b>R17</b>: what goes into each node</li></ul>Find the node that changes data in SAP S/4HANA. Which node must say yes before it runs?`, go: h.to('specification'),
        ok: x => h.ev(x, 'specification') && h.opened(x, /^specification$/) },
      { t: 'File Tree: the solution as files', d: `Everything that Joule made is a file, so a team can keep the solution in Git. Open these three in the <b>File Tree</b>, each one gets its own tab:<ul><li>specification › workflows › blocked-invoice-release-workflow › ${code('specification.md')}, the plan as text</li><li>assets › workflows › blocked-invoice-release-workflow › ${code('blocked-invoice-release-workflow.n8n.json')}, the workflow for n8n</li><li>${code('solution.yaml')}, the version and the list of the assets</li></ul>You can change a file here, on its page, or by telling Joule in the chat.`, go: h.to('file'),
        ok: x => h.ev(x, 'solution') && [/^file\/specification\/workflows\/.+\/specification\.md$/, /^file\/assets\/workflows\/.+\.n8n\.json$/, /^file\/solution\.yaml$/].every(re => h.opened(x, re)) },
      { t: 'The workflow in the n8n editor', d: `Choose ${code('blocked-invoice-release-workflow')} under <b>Solution Artifacts</b>. Follow the line from left to right: read the blocked invoices, get purchase order, goods receipt and contract, let a model find the reason, ask the AP clerk, release. Then double-click the node <b>SAP Human-in-the-Loop: AP Clerk Approval</b>. The task must go to your address.<br><br>SAP's tutorial ends here. In MyBTP you can also try it:<ol><li>Choose <b>Execute workflow</b>, then <b>Send test message</b>.</li><li>The workflow waits for a person. Choose <b>Open task</b>, read what the model found, and approve the task.</li><li>Go back with the Back button of the browser. Double-click <b>Build Summary</b> and read its output.</li></ol>`, go: h.to('solution/blocked-invoice-release-workflow'),
        ok: x => h.ev(x, 'solution') && x.did('jw-node', e => same(e.sol, 'Invoice Exception Agent') && e.type === 'CUSTOM.sapTaskCenter') },
    ],
  });
  PR.intentTut('joule-studio-agent-extension', {
    name: 'AP Notification', prof: 'ap', type: 'Agent Extension', mode: 'either', testing: false, tileText: 'On the <b>Extension</b> tile choose <b>Create</b>, then <b>Agent Extension</b>',
    intent: 'Create an extension to the AP Invoice Agent. Add a post-hook n8n workflow. For any invoice that cannot be matched: Create a SAP Task Center task. Send a notification to the responsible AP team member via SAP Task Center.',
    about: 'Extend SAP\'s AP Invoice Agent without touching it: a post-hook n8n workflow for unmatched invoices, an instruction (tax validation policy) and the Tax Validator MCP server.',
    use: [['Agent to extend', m('AP Invoice Agent') + ' (Joule finds it from the intent)'], ['Note', `MyBTP has a seeded solution ${m('Ap notification')}; create your own ${m('AP Notification')} next to it.`]],
    extra: [
      { t: 'Add the tax validation instruction', d: 'In the <b>Design</b> tab choose <b>Edit</b> under <b>Instructions and Context</b> and add:<pre class="pr-pre">Tax Validation Policy: ALWAYS validate tax on pending invoices using the validate-tax tool before recommending approval. Response Handling:\n- ERROR/BLOCK: Flag as non-approvable\n- WARNING: Note discrepancy, allow with warning\n- OK: Safe to approve\nNote: Watch for International vendors charging domestic tax rates on cross-border shipments.</pre>Save it.', go: DEV,
        ok: x => x.did('jw-ext', e => e.what === 'instr' && /validate-tax/i.test(e.text || '') && /ap notification/i.test(e.sol)) },
      { t: 'Add the Tax Validator MCP server', d: 'In the <b>Design</b> tab under <b>Extensions › MCP Servers</b> choose <b>Add Server</b>, <b>View Details</b> on Tax Validator MCP Server, then <b>Add MCP Server</b>.', go: DEV,
        ok: x => x.did('jw-ext', e => e.what === 'mcp' && e.server === 'Tax Validator MCP Server' && /ap notification/i.test(e.sol)) },
    ],
  });

  // Data product with the Data Product Creation Agent, then SAP's pre-deployed billing agent
  const BDC_PROMPT = 'Create a data product combining Sales Orders and Billing Documents to create a real-time Order-to-Cash data foundation that protects revenue, accelerates cash flow, and eliminates manual reporting.';
  const dp = st => x => x.did('jw-sol', e => e.step === st && e.type === 'Data Product');
  PR.IBD_TXT = { BDC_PROMPT }; // prompt texts, also for the Show me scripts
  PR.tut('joule-studio-bdc-agent-create', {
    jwOld: 1, about: 'Joule Studio\'s Data Product Creation Agent builds a derived data product in SAP Business Data Cloud from the Sales Order and Billing Document data products. Then you try the pre-deployed "Billing completeness and revenue recognition agent" that analyses it.',
    use: [LAYOUT, ['Prompt', 'the prompt in step 1 (in the Develop chat box)'], ['Mode', 'Quick Create'], ['Formation', m('Order-to-Cash')], ['Agent to test', m('Billing completeness and revenue recognition agent') + ' (already deployed in MyBTP)']],
    steps: [
      { t: 'Describe the data product in the chat', d: `Open Joule Work › <b>Develop</b>, keep <b>Quick Create</b> and enter in the box "Describe the solution you want to build":<pre class="pr-pre">${esc(BDC_PROMPT)}</pre>`, go: DEV, ok: dp('create') },
      { t: 'Intent: formation and data products', d: 'Joule maps the request to the Order-to-Cash formation and finds the Sales Order and Billing Document data products. Requirement and specification are skipped: the agent creates the data product directly.', go: DEV, ok: dp('intent') },
      { t: 'Solution: review the data product definition', d: `Check the proposed transformations, then look at the Solution view (inputs, output fields) and the DPD file ${code('data-product-definition.json')} in the Code tab.`, go: DEV, ok: x => dp('solution')(x) && x.visited(/#\/joule-studio\/develop\/[^/]+\/solution/) },
      { t: 'Ask for a data preview', d: `Enter:<pre class="pr-pre">show a data preview of the first 10 rows in md format</pre>`, go: DEV, ok: x => x.did('jw-dp', e => e.what === 'preview') },
      { t: 'Publish the data product', d: 'Choose <b>Publish</b> (or ask Joule to publish it). It goes to the data product catalog, ready for analytic models.', go: DEV, ok: x => x.did('jw-dp', e => e.what === 'publish') },
      { t: 'Test: the billing completeness agent', d: 'In the Solutions list find <b>Billing completeness and revenue recognition agent</b>, open its <b>Deployment</b> tab and choose <b>Try now</b>. Pick the skill <b>What is the breakdown of our ordered value by billing completion status?</b> and read the chart, then ask a follow-up (partially billed orders, revenue leakage by sales organization).', go: DEV,
        ok: x => x.did('jw-try', e => e.live && e.prof === 'billing' && /breakdown|completion status/i.test(e.text || '')) },
    ],
  });

  // Instruction extension for the Journal Entry Agent (behind the Financial Closing Assistant)
  const JE_DISC = 'Please create an agent extension. The extension should add the following CRITICAL instruction that must be followed: PUT DISCLAIMER: This is an AI-generated response when responding back to the user.';
  const JE_45 = 'Before processing any journal entry, check if any line item amount exceeds €45. If it does, pause and ask the user for explicit approval before continuing. Once approved, validate the uploaded journal entry proposal against historical journal entry posting patterns in SAP S/4HANA Cloud Public Edition. To do this, query the Universal Journal through the MCP tool to retrieve historical posting data. For each line item, compare the combination of Company Code, G/L Account, Cost Center, Profit Center, and Segment with previously posted journal entries. Tag each line as Commonly Used, Rare Pattern or No Historical Match. Once validation is complete, generate a local HTML summary file and open it automatically in the browser.';
  Object.assign(PR.IBD_TXT, { JE_DISC, JE_45 });
  const JEX = 'Journal Entry Extension'; const jeExt = (st, re) => x => x.did('jw-sol', e => e.step === st && same(e.sol, JEX) && re.test(e.intent || '')); const DISC = /disclaimer/i;
  const jeH = HERE({ name: JEX }, () => true); const jeTo = part => () => (jeH.find() ? jeH.to(part)() : DEV);
  PR.tut('create-agent-extension', {
    about: 'First you run the standard Journal Entry Agent through the Financial Closing Assistant: a proposal from an Excel file, without any extra check. Then you add one sentence to every answer of this agent with an extension. At the end you build a second extension with four layers: a question above €45, a check against earlier postings, rules for the agent and a report.',
    use: [['File', `<a href="practice/joule-ext/agent_lab_journal_entry.xlsx" download>agent_lab_journal_entry.xlsx</a> (SAP's sample: 3 lines, company code 1710, USD)`], ['Agent to extend', m('Journal Entry Agent') + ' (from the Agent Catalog)'], ['Extension name', m(JEX) + ' (both times)'], ['Deploy', 'do not deploy. An agent can have only one extension, and in SAP\'s lab yours would block the others']],
    steps: [
      { t: 'Call the Financial Closing Assistant', d: 'Download the sample file (see "All names for this exercise"). Open Joule Work › <b>Conversations</b>, start a new conversation and send:<pre class="pr-pre">@Financial Closing Assistant Create Journal Entry Proposal from File</pre>The assistant hands over to the Journal Entry Agent, and the agent asks for a file.', go: '#/joule-studio/conversations', ok: x => x.did('jw-msg', e => e.kind === 'je' && e.step === 'ask') },
      { t: 'Upload the Excel file and send it', d: 'Choose <b>Select your files</b> (or drag the file into the box), pick <b>agent_lab_journal_entry.xlsx</b> and choose <b>Send</b>. The agent reads the columns and shows which field each column belongs to.', go: '#/joule-studio/conversations', ok: x => x.did('jw-msg', e => e.kind === 'je' && e.step === 'mapping' && /agent_lab_journal_entry/i.test(e.file || '')) },
      { t: 'Approve the mapping', d: 'Compare the mapping with the columns of your file, then choose <b>Approve Mapping</b>. The proposal is ready in the app <b>Manage Journal Entry Proposals</b>: open it from the answer.<br><br>Notice what is missing: no check, no warning, no report. This is the standard agent.', go: '#/joule-studio/conversations', ok: x => x.did('jw-msg', e => e.kind === 'je' && e.step === 'proposal') },
      { t: 'Create the instruction extension', d: `Joule Work › <b>Develop</b>, tile <b>Extension</b> › <b>Create</b>. Keep <b>New Solution</b> and fill in:<ol><li><b>Agent</b>: open the <b>Agent Catalog</b> with the icon in the field, search ${code('Journal Entry Agent')} and choose <b>Add</b>.</li><li>Look at the <b>Extension Points</b> of the agent, then choose <b>Select Agent</b>.</li><li><b>Name</b>: ${code(JEX)}</li><li><b>Intent Statement</b>:</li></ol><pre class="pr-pre">${esc(JE_DISC)}</pre>Leave <b>Quick Create</b> cleared, so that Joule asks you. Choose <b>Create</b>.`, go: DEV,
        ok: x => jeExt('create', DISC)(x) && x.did('jw-ext', e => e.what === 'base' && e.base === 'Journal Entry Agent' && same(e.sol, JEX)) },
      { t: 'Answer the questions, review the intent', d: `<ol><li>Choose a <b>business reason</b> and <b>Submit Answer</b>.</li><li>Joule wants to know how you measure the success. Write ${code('100% of the answers carry the disclaimer')} and choose <b>Submit Answer</b>.</li><li>Read the summary. Select <b>confirm</b> and choose <b>Submit Answer</b>.</li><li>Joule writes the <b>Intent Summary</b>. The same text is a file: open ${code('intent.md')} in the <b>File Tree</b>.</li></ol>Which extension point does this sentence need, and does it need an API?`, go: jeTo('intent'),
        ok: x => jeExt('intent', DISC)(x) && jeH.opened(x, /^file\/intent\.md$/) },
      { t: 'Generate the requirements, the specification and the solution', d: `Go back to <b>Intent Summary</b>.<ol><li>Choose <b>Generate Requirements</b> at the top right, read Joule's summary and confirm it.</li><li>On the page <b>Requirements</b> choose <b>Generate Specifications</b>, on the page <b>Specification</b> choose <b>Generate Solution</b>. (${code('proceed')} in the chat does the same.)</li><li>Below <b>Solution Artifacts</b> open the extension: your sentence stands there as <b>Instruction</b>.</li><li>Open its ${code('extension.yaml')} in the <b>File Tree</b>.</li></ol>Joule wrote this file, you did not. Do not deploy it.`, go: jeTo('requirement'),
        ok: x => jeExt('solution', DISC)(x) && jeH.opened(x, /^file\/assets\/.+\/extension\.yaml$/) },
      { t: 'A four-layer extension', d: `Create another <b>Agent Extension</b> for the <b>Journal Entry Agent</b> with the same name ${code(JEX)} and this intent:<pre class="pr-pre">${esc(JE_45)}</pre>Answer the questions and send ${code('proceed')} after each document, or tick <b>Quick Create</b> to go straight to the result. Then look at the layers:<ul><li>${code('journal-entry-approval-gate')}: the <b>pre-hook</b>. Joule opens it for you. It runs before the agent and stops it above €45.</li><li>${code('journal-entry-validation-report')}: the <b>post-hook</b>. It adds a coloured report to the answer.</li><li>two <b>MCP servers</b>: the tools for the earlier postings</li><li>${code('journal-entry-agent-extension')}: the rules, and the place where all layers come together</li></ul>Open the last three below <b>Solution Artifacts</b>. ${SIDE}<br><br>If hooks and tools are switched off in a system, Joule tells you what it leaves out (scope reconciliation).`, go: DEV,
        ok: x => { const b = x.evs('jw-sol').filter(e => e.step === 'solution' && same(e.sol, JEX) && /45/.test(e.intent || '')).pop(); return !!b && ['validation-report', 'agent-extension'].every(a => x.did('jw-open', e => e.page === `solution/journal-entry-${a}` && e.at >= b.at)); } },
    ],
  });
  /* ---------- batch 4: Quick Create with mandatory business goals, agent definition, evaluation, Test Solution ---------- */
  const B4 = { mode: 'quick', bizq: true, evalStep: true, testSol: true, buildCmd: 'Build the solution' };
  PR.intentTut('balance-confirmation-agent', Object.assign({}, B4, {
    name: 'Automated Processing of Balance Confirmations', prof: 'bal', buildCmd: 'execute specification',
    intent: 'Please create an agent. The agent should automatically process incoming balance confirmation requests from business partners and generate appropriate, legally compliant response letters. The objective is to reduce processing time, minimize follow-up inquiries, and improve the quality and traceability of communication.',
    about: 'RaiLona\'s finance team gets three kinds of balance confirmation requests (verification, balance list, exception-only). The agent classifies them, reconciles with SAP S/4HANA through three read-only MCP servers, and writes compliant letters; discrepancies go to a human.',
    tries: [['Process the balance confirmation request from Bike Parts GmbH as of 2026-11-30', /balance confirmation|bike parts/i], ['Sunrise Components Ltd. states a balance of EUR 14,100.00. Please check it.', /sunrise/i]], tryNotes: ['', 'A difference: the agent routes it to human review instead of sending a letter.'],
  }));
  PR.intentTut('budget-variance-agent', Object.assign({}, B4, {
    name: 'Budgeting Agent for Cost Center Increases', prof: 'budget',
    intent: 'Please create an agent. The agent should detect unexpected cost increases (e.g., energy price hikes), validate event details, and identify affected cost centers. It proposes a revised plan and budget adjustments for the remaining fiscal periods, including clear calculations, assumptions, and forecast deltas. It drafts approval communications to decision makers with a professional email template and an embedded chart comparing the original plan vs. revised plan vs. forecast. Upon approval, it applies the prepared budget updates, logs actions for auditability, and supports configuration for thresholds, scenarios, and time granularity.',
    about: 'Mid-year cost shocks: spot, sustained or cascade increases. The agent detects them, finds affected cost centers (also through shared service cost centers), proposes revised budgets, drafts the approval email with a chart, and writes back only after approval.',
    tries: [['Energy prices rise by 18% from October. Which cost centers are affected and what is the revised budget?', /energy|cost/i], ['Draft the approval email', /email/i], ['Approved. Apply the budget updates.', /approv/i]],
  }));
  PR.intentTut('build-a-demand-spike-agent', Object.assign({}, B4, {
    name: 'Demand Spike Delivery Prioritization Agent', prof: 'spike',
    intent: 'Build an agent to handle the following scenario. A sudden demand spike for a product leads to a distribution shortage. The available product stock must be allocated across multiple customers, but not all customers are equal in strategic importance. An AI agent is needed to score and rank customers dynamically — based on open order volume, year-to-date revenue, and credit rating — and produce a prioritized delivery batch plan. The plan should be presented to a human reviewer for approval before the agent applies the allocations to the delivery schedules in SAP S/4HANA Cloud (Public Edition).',
    about: 'Not enough stock for all open orders: the agent scores customers (open order volume, YTD revenue, credit rating), builds a delivery batch plan and waits for a reviewer before changing delivery schedules in SAP S/4HANA.',
    tries: [['Product TG11 has only 500 pieces in stock. Prioritize the deliveries.', /prioriti|stock|allocat/i], ['Approve the plan', /approv/i]],
  }));
  PR.intentTut('build-a-supplier-performance-assistant-agent', Object.assign({}, B4, {
    name: 'Supplier Performance Assistant', prof: 'supp', buildCmd: 'execute specification/specification.md',
    intent: 'Create an AI agent that monitors supplier performance, identifies at-risk suppliers, and recommends approved alternative suppliers using procurement data from SAP system.',
    about: 'The SAP-data version of the supplier agent: delivery, quality and price/contract drift signals from the Supplier Evaluation Scorecard, Operational Score and Purchase Order APIs, ranked approved alternatives, and an advisory for the procurement manager.',
    use: [['Business goal', 'e.g. "Reduce supply chain disruptions by 20%" or "Cut time to identify at-risk suppliers by 50%"'], ['If you did the earlier supplier tutorial', `a second ${m('Supplier Performance Assistant')} is fine; the checks follow the newest one`]],
    tries: [['Which suppliers are currently trending toward risk?', /trending|risk/i]],
  }));
  /* ---------- batch 5 ---------- */
  PR.intentTut('build-an-ai-sales-assistant-agent', Object.assign({}, B4, {
    name: 'AI Sales Assistant', prof: 'cx', buildCmd: 'execute specification/specification.md',
    intent: 'AI-powered discount strategy suggestion agent that analyzes customer orders, pipeline and margin targets from SAP Sales Cloud and SAP S/4HANA Cloud, providing sales reps with contextualized discount recommendations.',
    about: 'The full version of the sales assistant: order history from SAP S/4HANA, pipeline from SAP Sales Cloud and margin targets, with MCP servers, business goals, evaluation scenarios and tests.',
    use: [['If you did the short sales tutorial', `a second ${m('AI Sales Assistant')} is fine; the checks follow the newest one`]],
    tries: [['Recommend discount strategy for customer Best Run SAP Company', /discount|strateg/i]],
  }));
  PR.intentTut('build-performance-goals-recommendations-agent', Object.assign({}, B4, {
    name: 'Performance and Goals Recommendations', prof: 'goals',
    intent: 'Please create an agent. The agent should interact with a sales representative in a step-by-step manner to help them create meaningful quarterly development objectives. The agent retrieves territory data from the CRM system - including managed accounts, leads in the territory, open opportunities, and historical sales performance - on a quarterly basis. It fetches the representative\'s current profile and existing goals from SAP SuccessFactors. Based on this combined data, the agent recommends relevant goal options across pipeline, activity, and growth dimensions, guides the representative through goal selection and refinement in a conversational flow, and upon explicit confirmation, creates the approved goals directly in SAP SuccessFactors.',
    about: 'A coaching agent for sales reps: territory data from the CRM plus profile and goals from SAP SuccessFactors, goal options for pipeline, activity and growth, and goals written to SuccessFactors only after the rep confirms.',
    tries: [['What are you responsible for?', /responsible/i], ['Help me create my goals for Q1 2027', /goal/i], ['I choose goals 1, 3 and 5', /choose|select|pick/i], ['Confirm', /confirm/i]], tryNotes: ['A prompt that needs no live tool calls.', '', '', 'Only now are the goals created in SuccessFactors.'],
  }));
  PR.intentTut('cable-roll-optimizer-agent', Object.assign({}, B4, {
    name: 'Cable Roll Optimizer', prof: 'cable', buildCmd: 'execute specification',
    intent: 'Create an agent that should optimize cable roll selection for manufacturing work orders to minimize offcut waste. It reads work order requirements from SAP S/4HANA - including cable material, required length, and specification - and checks available batch stock across all storage locations. Based on this data, the agent applies an optimization engine to recommend the single roll or combination of rolls that fulfills the work order with minimum waste. Where local stock is insufficient, the agent identifies available rolls at other locations and recommends raising a stock transfer order accordingly. All recommendations are presented to the planner for review and approval before any SAP data is modified. The agent supports configuration for acceptable waste thresholds, location priority rules, and batch selection criteria such as expiry date and certificate status.',
    about: 'A cutting-stock problem: pick the cable roll (or two) with the least offcut, skip expired certificates, and propose a stock transfer order when the best roll is elsewhere. A deterministic engine decides; the LLM only explains.',
    tries: [['What cable requirements can you help me optimise?', /cable requirements/i], ['Optimise work order 1000235', /1000235/], ['Approve', /approv/i]], tryNotes: ['', 'No single roll is long enough: watch the two-roll combination, the expired batch and the stock transfer order.', ''],
  }));
  PR.intentTut('financial-closing-advisor-agent', Object.assign({}, B4, {
    name: 'Financial Closing Advisor', prof: 'fca', buildCmd: 'execute specification/specification.md',
    intent: 'Please create an agent. The agent should support financial controllers during the financial closing cycle by monitoring the status, priority, and sequence of all closing tasks and workflows. It retrieves the current status of each closing activity from the SAP Financial Closing Cockpit, identifies completed, in-progress, blocked, and pending tasks, evaluates the dependency chain and priority of each task, and recommends to the controller the next financial closing activities to be actioned - in the correct sequence and with clear reasoning. Where tasks are blocked by errors, missing data, or incomplete upstream activities, the agent identifies the root cause and suggests corrective actions. The agent supports configuration for closing calendar, task ownership, escalation thresholds, and deadline proximity alerts.',
    about: 'An advisor for the month-end close: task status from the Financial Closing Cockpit, a dependency graph, the next tasks in the right order, and root causes for blocked tasks.',
    tries: [['Which closing tasks should I work on next?', /next/i], ['Why is the foreign currency valuation blocked?', /why|blocked/i]],
  }));
  // IBD from a coding agent: jl CLI + opencode in a terminal (SAP uses VS Code; MyBTP uses the BAS terminal)
  const SD = '/home/user/projects/supplier-agent'; const SDI = 'I am a procurement manager at a manufacturing company using SAP S/4HANA Public Cloud. Our key supplier in Taiwan has just announced a production halt due to a factory fire starting today. I need an agent that: 1. Retrieves all open purchase orders and scheduling agreements linked to affected suppliers in SAP S/4HANA 2. Scores each item HIGH / MEDIUM / LOW based on delivery proximity, open value, and geographic overlap. Rules the agent must follow: - Every output must be labeled [Confirmed Fact], [Assumption], or [Recommendation]';
  const BASDS = '#/bas/manager';
  Object.assign(PR.IBD_TXT, { SD, SDI });
  PR.tut('build-a-supplier-disruption-response-agent-on-sap', {
    jwOld: 1, about: 'Intent-based development without the browser: the Joule Studio CLI (jl) and a coding agent (opencode) in a terminal run the same intent → PRD → specification → code flow, then deploy the agent to Joule Studio. SAP uses VS Code on a lab desktop; in MyBTP you use the terminal of your Business Application Studio dev space.',
    use: [LAYOUT, ['Dev space', `${m('MyDevSpace')} in Business Application Studio (any running dev space works)`], ['Working folder', `${m(SD)} (create it with mkdir, then cd into it)`], ['Coding agent', m('opencode')], ['Sign-in URL', 'Joule Work › your user (bottom left) › Settings › Develop › CLI Authorization'], ['Agent folder', m('assets/supplier-disruption-agent')]],
    steps: [
      { t: 'Copy your Sign-in URL', d: 'Open Joule Work, choose your user icon (bottom left) › <b>Settings</b> › <b>Develop</b> and copy the <b>Sign-in URL</b> under CLI Authorization.', go: '#/joule-studio/develop', ok: x => x.did('jw-settings', e => e.what === 'cli-url') },
      { t: 'Create the folder and check the CLI', d: `In your dev space open a terminal and run:<pre class="pr-pre">mkdir -p ${SD}\ncd ${SD}\njl --help\njl version</pre>`, go: BASDS, ok: x => x.did('jl', e => e.cmd === 'help') && x.did('jl', e => e.cmd === 'version') },
      { t: 'Log in', d: 'Pass your Sign-in URL to jl login, in single quotes:<pre class="pr-pre">jl login \'&lt;your Sign-in URL&gt;\'</pre>A 401 means the URL is wrong or expired: copy it again.', go: BASDS, ok: x => x.did('jl', e => e.cmd === 'login' && e.ok) },
      { t: 'Initialize the project for opencode', d: `<pre class="pr-pre">jl init opencode</pre>It fetches the IBD skills into ${code('.agents/skills')} and writes ${code('opencode.json')}.`, go: BASDS, ok: x => x.did('jl', e => e.cmd === 'init' && e.agent === 'opencode') },
      { t: 'Start opencode and enter the intent', d: `Run ${code('opencode --auto')} and paste:<pre class="pr-pre">${esc(SDI)}</pre>Answer the clarifying questions (business goal: cover 100% of affected POs within 15 minutes; system: SAP S/4HANA Public Cloud; process: Source to Pay; labels for every output; 30 minutes; only CE_PURCHASEORDER_0001, API_SCHED_AGRMT_PROCESS_SRV and CE_SUPPLIERLIST_0001). In a hurry? End the prompt with <i>FastTrack.</i> Accept the intent draft.`, go: BASDS, ok: x => x.did('oc', e => e.stage === 'intent') },
      { t: 'PRD and specification', d: `Read ${code('intent.md')}, then type ${code('Continue with PRD')}. Check the PRD (metrics, personas, only the three registered APIs, milestones as requirements) and type ${code('Create specification')}. The specification must list exactly the three available MCP servers.`, go: BASDS, ok: x => x.did('oc', e => e.stage === 'spec') },
      { t: 'Execute the specification, hunt the code', d: `Type ${code('Execute specification')}. Then find in the files: ${code('get_model_name()')} in ${code('app/agent.py')}, the milestone logs M1–M5, the thresholds in ${code('app/tools/scoring_engine.py')} (labelled [Assumption]), ${code('label_confirmed_fact')}, ${code('app/mcp_tools.py')} and ${code('tests/conftest.py')}.`, go: BASDS, ok: x => x.did('oc', e => e.stage === 'exec') },
      { t: 'Mock data mode, deploy, say hi', d: `Open ${code('assets/supplier-disruption-agent/asset.yaml')} and add under ${code('container:')}:<pre class="pr-pre">  env:\n    - name: IBD_TESTING\n      value: "1"</pre>In opencode type ${code('deploy the agent')}, then ${code("Use Joule to send a 'hi' to my agent.")} (or exit with /exit and run ${code('jl a2a message "hi" --solution <id> --asset supplier-disruption-agent')}).`, go: BASDS,
        ok: x => x.did('oc', e => e.stage === 'deploy' && e.mock) && (x.did('oc', e => e.stage === 'hi') || x.did('jl', e => e.cmd === 'a2a' && /^hi/i.test(e.text || ''))) },
      { t: 'Run the disruption scenario', d: 'Send the test message (Joule Studio › your deployed solution › Try now, or jl a2a message):<pre class="pr-pre">Our supplier in Taiwan has announced a factory fire. The disruption started on 2024-03-01. What purchase orders and scheduling agreements are at risk?</pre>Check M1 intake, M2 data [Confirmed Fact], M3 HIGH/MEDIUM/LOW with rationale and [Assumption] thresholds, M4 report with [Recommendation].', go: '#/joule-studio/develop',
        ok: x => x.did('jw-try', e => e.prof === 'sdis' && e.live && /fire|disruption/i.test(e.text || '')) },
    ],
  });
})();
