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
     answers [[question, answer]], tries [[prompt, re]], testing, deploy, about, use, extra (more steps), afterCreate */
  PR.intentTut = (slug, def) => {
    const type = def.type || 'Agent'; const tile = def.via !== 'prompt';
    const sol = e => (def.via === 'prompt' ? e.prof === def.prof && e.type === type : same(e.sol, def.name) && (!def.prof || e.prof === def.prof));
    const ev = step => x => x.did('jw-sol', e => e.step === step && sol(e));
    const modeTxt = def.mode === 'ideate' ? `<b>clear</b> the <b>Quick Create</b> checkbox (Ideate and Plan: Joule asks clarifying questions first)` : def.mode === 'either' ? `choose <b>Quick Create</b> (fast) or clear it to <b>Ideate and Plan</b> (Joule asks clarifying questions first)` : `select <b>Quick Create</b> (Joule skips the questions and adds <i>Fast Track</i> to the prompt)`;
    const steps = [
      tile ? { t: `Create the ${type === 'Agent' ? 'agent' : type.toLowerCase()} "${def.name}"`, d: `Open Joule Work › <b>Develop</b>. On the <b>${type}</b> tile choose <b>Create</b>, keep <b>New Solution</b>, enter the name ${code(def.name)} and the intent statement:<pre class="pr-pre">${esc(def.intent)}</pre>Then ${modeTxt} and choose <b>Create</b>. Your intent statement becomes the first prompt in the chat on the right.`, go: DEV,
        ok: x => x.did('jw-sol', e => e.step === 'create' && sol(e) && (def.mode === 'either' || !def.mode && e.quick || def.mode === 'quick' && e.quick || def.mode === 'ideate' && !e.quick)) }
        : { t: 'Describe the solution with + Create', d: `Open Joule Work › <b>Develop</b>, type the prompt in the box "Describe the solution you want to build" (clear Quick Create if it is offered) and send it:<pre class="pr-pre">${esc(def.intent)}</pre>Joule names the solution from the prompt and starts on the intent.`, go: DEV,
          ok: x => x.did('jw-sol', e => e.step === 'create' && sol(e)) },
      { t: 'Intent: let Joule map it to SAP\'s reference architecture', d: (def.answers ? `Joule asks clarifying questions. Answer them with the options or by typing in the chat. SAP's tutorial uses:<ul>${def.answers.map(a => `<li>${esc(a[0])} <b>${esc(a[1])}</b></li>`).join('')}</ul>` : def.mode === 'ideate' || def.mode === 'either' ? 'If Joule asks clarifying questions, answer them with your judgement (the backend is SAP S/4HANA). ' : '') + `When ${code('intent.md')} is written, open the <b>Intent</b> tab: the <b>Idea Board</b> shows the business process${def.process ? ` (${esc(def.process)})` : ''}, the fit-gap analysis and the <b>Intent fit</b> percentage.`, go: DEV,
        ok: x => ev('intent')(x) && (!def.answers || x.did('jw-sol', e => e.step === 'intent' && sol(e) && e.qa >= Math.min(def.answers.length, 3))) },
      { t: 'Requirement: generate the PRD', d: `Enter ${code('Create requirements')} in the chat (Quick Create does it by itself). Review the <b>Product Requirements Document</b>, in particular the <b>Solution Architecture</b> section that says what will be created.`, go: DEV, ok: ev('requirement') },
      { t: 'Specification: turn the PRD into tasks', d: `Enter ${code('Create specification')}. When the summary appears, open the <b>Code</b> tab: the ${code('specification/')} folder has a ${code('specification.md')} per asset with the task list.`, go: DEV, ok: ev('specification') },
      { t: 'Solution: build it', d: `Choose <b>Build</b> (top right) or enter ${code(def.buildCmd || 'Implement the solution')}. Joule works through the specification, ticks the tasks and writes the code, the data and the tests. Explore the result in the <b>Code</b> tab.`, go: DEV, ok: ev('solution') },
    ];
    if (def.testing !== false) steps.push({ t: 'Testing: read the automated test results', d: 'Choose the <b>Testing</b> tab: total tests, passed and failed, code coverage, the overall score, and the validation per artifact.', go: DEV, ok: x => ev('solution')(x) && x.visited(/#\/joule-studio\/develop\/[^/]+\/testing/) });
    (def.tries || []).forEach(([p, re], i) => steps.push({ t: i ? `Try: ${p.length > 60 ? p.slice(0, 57) + '…' : p}` : `Try your agent: "${p}"`, d: `${i ? '' : 'Open the <b>Solution</b> phase, view <b>Try</b>, and enter prompts where it says "Can I help with anything else". '}Ask:<pre class="pr-pre">${esc(p)}</pre>${def.tryNotes && def.tryNotes[i] ? def.tryNotes[i] : ''}`, go: DEV,
      ok: x => x.did('jw-try', e => (def.via === 'prompt' ? e.prof === def.prof : same(e.sol, def.name)) && re.test(e.text || '')) }));
    (def.extra || []).forEach(s => steps.push(s));
    PR.tut(slug, { about: def.about, use: [[def.via === 'prompt' ? 'Prompt' : `${type} name`, def.via === 'prompt' ? 'the prompt in step 1 (Joule names the solution)' : m(def.name)], ['Mode', def.mode === 'ideate' ? 'Ideate and Plan (Quick Create off)' : def.mode === 'either' ? 'Quick Create or Ideate and Plan' : 'Quick Create'], ...(def.use || [])], steps });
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
})();
