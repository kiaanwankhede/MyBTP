/* Show me scripts: Joule Studio path (Joule Work › Develop with intent-based development, Joule Work conversations,
   the AI Skills Library and the Joule Studio CLI).
   The 17 intent tutorials (pr-items-intent.js) get their scripts from their definition in PR.INTENT through ibd():
   create the solution, answer Joule's questions, then intent, requirement, specification, solution, evaluation,
   testing and the Try prompts. Steps that only one tutorial has (deploy, n8n nodes, extension instruction and MCP
   server) are in EXTRA. With Quick Create Joule runs every phase by itself: the demo waits for the run, then tours the
   phase tabs. The five other tutorials of the path have their own scripts at the end and reuse the same parts. */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !window.JW) return;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const DEV = '#/joule-studio/develop'; const CONV = '#/joule-studio/conversations';
  const TX = PR.IBD_TXT || {};
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const sols = () => ((S.js || {}).solutions || []);
  const waitFor = (fn, ms) => ({ js: async () => { for (let t = 0; t < (ms || 90000) && !fn(); t += 250) await w8(250); await w8(300); } });
  const rerender = { js: async () => { render(); await w8(500); } };
  // the page Try now: the agent has answered the last message
  const answered = waitFor(() => { const l = document.querySelector('#jwTryLog'); return !!l && !!l.querySelector('.jwc-u') && !l.querySelector('.jwc-run'); }, 12000);
  const seg = v => ({ when: () => JW.ui.view !== v, click: { text: v, sel: '.jw-sh .jw-seg a' }, n: { Try: 'View <b>Try</b>: talk to the agent before it goes live.', Code: 'View <b>Code</b>: the files behind this phase.', Design: 'View <b>Design</b>: the low-code definition of the agent.', View: 'Back to <b>View</b>.' }[v], after: 600 });
  const lastOf = sel => () => { const l = [...document.querySelectorAll(sel)]; return l[l.length - 1] || null; };
  const findIn = (sel, re) => () => [...document.querySelectorAll(sel)].find(e => re.test(e.textContent)) || null;
  const heading = re => () => [...document.querySelectorAll('.jw-body h2, .jw-body h3, .jw-body h4')].find(h => re.test(h.textContent)) || null;
  // the last element of the section under a heading: the note goes below the section, the heading scrolls to the top
  const lvl = e => /^H\d$/.test(e.tagName) ? +e.tagName[1] : 9;
  const sectEnd = re => () => { const h = heading(re)(); if (!h) return null; let e = h, n = h.nextElementSibling; while (n && lvl(n) > lvl(h)) { e = n; n = n.nextElementSibling; } return e; };
  const sect = (re, n) => ({ at: sectEnd(re), top: heading(re), n });
  // the mode lives in memory only: an earlier demo may have left Guided, so set Quick Create quietly (the step count stays fixed)
  const QUICK = { js: async () => { if ((JW.ui.mode || 'Quick Create') !== 'Quick Create') { JW.ui.mode = 'Quick Create'; render(); await w8(400); } } };

  /* ---------- the parts of one intent-based solution ----------
     def as in pr-items-intent.js; also quick (true/false), nq (number of questions) and sol (how to find the solution) */
  function ibd(def) {
    const type = def.type || 'Agent'; const prompt = def.via === 'prompt';
    const quick = def.quick != null ? def.quick : def.mode === 'quick' || (def.mode === 'either' && !def.answers);
    const sol = def.sol || (() => sols().find(s => prompt ? s.prof === def.prof && s.type === type : same(s.name, def.name))); // newest first
    const H = ph => () => { const s = sol(); return s ? `${DEV}/${s.id}${ph ? '/' + ph : ''}` : DEV; };
    // open a phase tab like its link in the phase bar does: the view starts again from the tab's first view
    const T = (ph, extra) => Object.assign({ go: () => { JW.ui.view = ''; const h = H(ph)(); if (location.hash === h) render(); return h; } }, extra || {});
    const idle = n => waitFor(() => { const s = sol(); return !!s && !s.busy && (n == null || s.phase >= n); });
    const pendQ = () => { const s = sol(); return !!s && !s.busy && s.phase < 1 && (s.qa || []).some(q => !q.a); };
    const curQ = () => { const s = sol(); return (s && (s.qa || []).find(q => !q.a)) || { q: '', opts: [] }; };
    const qi = () => { const s = sol(); return s ? (s.qa || []).findIndex(q => !q.a) : -1; };
    const send = (box, v, n) => [{ type: box === 'try' ? '#jwTryIn' : '#jwMsg', v, n }, { click: box === 'try' ? '.jw-tryin .jw-send' : '.jw-cin .jw-send', after: 700 }];
    const tile = type === 'Agent Extension' ? 'Extension' : type;
    const tileTxt = { Agent: 'Agent', 'n8n Workflow': 'n8n Workflow', Application: 'Application', Extension: 'Extension' }[tile];

    // part: create the solution
    const create = prompt ? [
      { go: DEV, n: 'Joule Work › <b>Develop</b>. Instead of a tile you can describe the solution in the box below the tiles: Joule picks the type and the name.' },
      ...(def.mode === 'ideate' ? [{ click: '.jw-desc .jw-mode', n: 'The mode menu below the box...', after: 500 }, { click: { menu: 'Guided' }, n: '...<b>Guided</b>: Joule asks clarifying questions first (Quick Create would skip them).', after: 600 }] : [QUICK]),
      { type: '#jwDesc', v: def.intent, n: 'The prompt: what the solution must do, in business words.' },
      { click: '.jw-desc .jw-send', n: '<b>Send</b>.', after: 1200 },
      { at: '#jwLog', n: 'Joule names the solution from the prompt and starts on the intent: it maps the request to SAP\'s reference business architecture and looks for APIs in the SAP Knowledge Graph.' }]
      : [
        { go: DEV, n: 'Joule Work › <b>Develop</b>: the intent-based Joule Studio. The tiles create a new solution: Agent, n8n Workflow, Application or Extension.' },
        { click: `ui5-button.jw-tcreate[data-t="${tile}"]`, n: `On the <b>${tileTxt}</b> tile, <b>Create</b>.`, after: 700 },
        ...(tile === 'Extension' ? [{ click: 'ui5-dialog[open] .jw-xt[data-t="Agent Extension"]', n: '<b>Agent Extension</b>: give an SAP agent extra instructions, tools or hooks without changing the agent itself.', after: 700 }] : []),
        ...(def.base ? [{ click: '#jwPickAg', n: '<b>Agent to extend</b>: open the <b>Agent Catalog</b>.', after: 800 },
          { type: 'ui5-dialog[open] #jwQ', v: def.base, n: `Search <b>${esc(def.base)}</b>...` }, { pause: 700 },
          { click: () => [...document.querySelectorAll('ui5-dialog[open] .jw-acard')].find(c => same((c.querySelector('b') || {}).textContent, def.base)), n: '...and open its card.', after: 700 },
          { at: 'ui5-dialog[open] .jw-box', n: `The agent and its <b>extension points</b>: what an extension may add to it${def.baseNote ? ` (${def.baseNote})` : ''}.` },
          { click: '#jwSel', n: '<b>Select Agent</b>.', after: 700 }] : []),
        { at: '#jwSol', n: 'Solution: <b>New Solution</b>. (You could also add this asset to a solution you already have.)' },
        { type: '#jwName', v: def.name, n: `Name <b>${def.name}</b>.` },
        { type: '#jwIntent', v: def.intent, n: def.intentNote || 'The <b>intent statement</b>: what it should do, in business words. It becomes the first prompt for Joule.' },
        quick ? { click: '#jwQuick', n: '<b>Quick Create</b>: Joule skips the clarifying questions and runs every phase by itself (it adds <i>Fast Track</i> to the prompt).' }
          : { at: '#jwQuick', n: 'Quick Create stays <b>off</b>: Ideate and Plan, so Joule asks clarifying questions before it writes the plan.' },
        { click: '#jwOk', n: `<b>${type === 'Agent' ? 'Create' : 'OK'}</b>.`, after: 1200 },
        { at: '#jwLog', n: `Your intent is the first message${quick ? ', with <i>Fast Track</i>' : ''}. Joule maps it to SAP's reference business architecture and looks for APIs in the SAP Knowledge Graph.` }];

    // part: questions (as many as Joule asks), then the intent on the Idea Board
    const answers = def.answers || [];
    const done1 = () => { const s = sol(); return !!s && !s.busy && s.phase >= (quick ? 5 : 1); };
    const typed = () => pendQ() && !!answers[qi()]; const chips = () => pendQ() && !answers[qi()] && !!curQ().chips; const boxes = () => pendQ() && !answers[qi()] && !curQ().chips;
    const P = ((window.JWD || {}).P || {})[def.prof];
    const nq = def.nq != null ? def.nq : !P ? 8 : quick ? (P.bizq ? 1 : 0) : (P.qs || []).length + (type === 'Agent Extension' && !def.base && !/agent/i.test(def.intent) ? 1 : 0);
    const qa = Array.from({ length: nq }, () => [
      waitFor(() => pendQ() || done1(), 90000),
      { when: pendQ, at: '#jwLog .jw-q, #jwLog .jw-chips', n: () => { const q = curQ(); const a = answers[qi()]; return `Joule asks: <b>${esc(q.q)}</b><br>${a ? `SAP's tutorial answers <b>${esc(a[1])}</b>: type it in the chat.` : q.chips ? `Pick an option, here <b>${esc(q.opts[0])}</b>.` : `Select one or more options and choose <b>Submit Answer</b> (or type your own answer). Here: <b>${esc(q.opts[0])}</b>.`}`; } },
      { when: typed, type: '#jwMsg', v: () => (answers[qi()] || [])[1] || '' }, { when: typed, click: '.jw-cin .jw-send', after: 700 },
      { when: chips, click: '#jwLog .jw-chip', after: 700 },
      { when: boxes, click: '#jwLog .jw-q ui5-checkbox.jw-qo', after: 300 }, { when: boxes, click: '#jwLog .jw-q .jw-submit', after: 700 },
    ]).flat();
    const intent = [
      ...(quick ? [{ at: '#jwLog', n: 'Quick Create: Joule now writes the intent, the product requirements and the specification, then builds and tests the solution, all by itself. It stops only to ask what it must know (the business goals are mandatory). Watch the chat: MyBTP waits for the run, then shows each phase.' }] : []),
      ...qa, idle(quick ? 5 : 1),
      T('intent', { at: '.jw-ib', n: 'The <b>Intent</b> tab, the <b>Idea Board</b>: the intent in Joule\'s words, the problem statement, goals and metrics, and the business context.' }),
      { click: { text: 'View details', sel: '.jw-ibh .jw-lnk' }, n: '<b>View details</b>...', after: 600 },
      { at: '.jw-bp', n: `...the <b>business process</b> from SAP's reference architecture${def.process ? ` (${esc(def.process)})` : ''}.` },
      { at: '.jw-fit', n: 'The <b>Recommended Solution</b> and the <b>Intent fit</b>: how much of the intent SAP\'s standard assets and APIs cover.' },
      { click: { text: 'View details', sel: '.jw-rech .jw-lnk' }, n: 'Its <b>View details</b>...', after: 600 },
      { at: '.jw-recb table', n: '...the <b>fit-gap analysis</b>: per business requirement the standard asset or API found and whether a gap remains.' }];

    // parts: requirement, specification, solution
    const req = [...(quick ? [] : [...send('chat', 'Create requirements', 'In the chat: <b>Create requirements</b> (or the <b>Create Requirement</b> button on the Idea Board).'), idle(2)]),
      T('requirement', { at: '.jw-doc', n: 'The <b>Product Requirements Document</b> (PRD): users, functional and non-functional requirements, constraints. Click it to edit it in the Code view.' }),
      ...(quick && P && P.bizq ? [sect(/^Business Metrics$/, 'The business goal you confirmed is in <b>Business Metrics</b>: the KPI the solution is measured by.')] : []),
      sect(/^Solution Architecture$/, '<b>Solution Architecture</b>: what Joule will create, asset by asset (for an agent: the A2A agent, the model, its tools and the MCP servers it will call).'),
      ...(type === 'Agent' || type === 'Application' ? [sect(/^Automation & Agent Behaviour$/, '<b>Automation & Agent Behaviour</b>: what the agent may do alone, its guardrails, and what a person decides.')] : [])];
    const spec = [...(quick ? [] : [...send('chat', 'Create specification', 'In the chat: <b>Create specification</b>.'), idle(3)]),
      T('specification', { at: '.jw-spec', n: 'The <b>specification</b>: for each asset a list of tasks in steps. Joule ticks them while it builds.' }),
      seg('Code'), { at: '.jw-body', n: `The <b>specification/</b> folder: a specification.md per asset, and the guidelines Joule must follow (only the APIs from intent.md, milestone logs M1–M5, tests must pass).` }];
    const builtNote = () => { const s = sol(); const l = s ? s.assets.map(a => `<b>${esc(a.name)}</b> (${esc(a.kind)})`).join(', ') : ''; return `${quick ? 'Joule built the solution in the same run.' : 'Built.'} Under <b>assets/</b> one folder per asset: ${l}. Every task of the specification is ticked.`; };
    const solp = [...(quick ? [] : [...send('chat', def.buildCmd || 'Implement the solution', `<b>${esc(def.buildCmd || 'Implement the solution')}</b> in the chat (or <b>Build Solution</b> at the top right).`), idle(5)]),
      T('solution'), seg('Code'), { at: '.jw-body', n: builtNote }];

    // part: evaluation scenarios (agent definition)
    const evalp = [T('solution'), seg('Design'),
      { at: '.jw-design .jw-box', n: 'The <b>agent definition</b>: model (sap/anthropic--claude-4.5-sonnet), instructions and tools.' },
      { at: heading(/^Agent Configurations$/), opt: true, n: '<b>Agent Configurations</b>: circuit-breaker threshold (3 failed tool calls), thread TTL, summarization trigger, injection resistance.' },
      { at: heading(/^MCP Servers$/), opt: true, n: 'The <b>MCP servers</b> Joule configured from the specification.' },
      { click: '#jwGenEval', n: 'In <b>Evaluation</b>: <b>Generate scenarios</b>.', after: 700 },
      waitFor(() => { const s = sol(); return !!s && !s.busy && !!s.evals; }, 30000),
      { at: () => { const b = document.getElementById('jwGenEval'); const sec = b && b.closest('.jw-dsec'); return (sec && sec.querySelector('table')) || sec; }, n: 'Scenarios from your intent: input and expected behaviour, including a guardrail case (the agent must refuse to write without approval).' }];

    // part: testing
    const test = [T('testing', { at: '.jw-kpis', n: '<b>Testing</b>: total tests, passed, failed, code coverage and the overall score.' }),
      { at: '.jw-va', n: '<b>Validation by artifact</b>: each asset with its tests (one per tool, plus agent card and startup).' },
      ...(def.testSol ? [{ click: '#jwTestSol', n: '<b>Test Solution</b> runs the suite again (now and then it finds something new).', after: 700 }, waitFor(() => { const s = sol(); return !!s && !s.busy; }, 30000), { at: '#jwLog', n: 'The test run is finished: every test passes.' }] : [])];

    // parts: Try prompts
    const tryp = (p, i) => {
      const n0 = def.tryNotes && def.tryNotes[i];
      const pick = type === 'Application' ? [{ click: '.jw-crumb', n: 'The solution has several assets: the breadcrumb menu lists them...', after: 500 },
        { click: () => [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => /\(AI Agent\)$/.test(m.getAttribute('text') || '')), n: '...pick the one ending in <b>-agent</b> (AI Agent).', after: 700 }] : [];
      const count = () => { const s = sol(); return s ? Object.values(s.tries || {}).reduce((t, m) => t + m.length, 0) : 0; };
      let before = 0;
      return [...(i ? [] : [T('solution'), ...pick]), // an AI agent opens in Try
        { js: async () => { before = count(); } },
        ...send('try', p, `Ask: <b>${esc(p)}</b>`),
        waitFor(() => count() >= before + 2, 15000),
        { at: lastOf('#jwTryLog .jw-md'), n: n0 || (i ? 'The answer, from the simulated data. The <b>Traces</b> panel below shows the run and each tool call.' : 'The agent answers from its simulated data. The <b>Traces</b> panel below shows the run and each tool call.') }];
    };
    return { type, quick, sol, H, T, idle, send, create, qa, intent, req, spec, solp, evalp, test, tryp, P };
  }

  /* ---------- one intent tutorial from its definition ---------- */
  function intentShow(slug, def) {
    const X = ibd(def);
    const parts = [X.create, X.intent, X.req, X.spec, X.solp];
    if (def.evalStep) parts.push(X.evalp);
    if (def.testing !== false) parts.push(X.test);
    (def.tries || []).forEach((t, i) => parts.push(X.tryp(t[0], i)));
    (EXTRA[slug] ? EXTRA[slug](X.sol, X.H, X.T) : []).forEach(p => parts.push(p));
    const intro = [X.quick ? 'Quick Create runs every phase by itself.' : 'Ideate and Plan: Joule asks first, then you move it from phase to phase.', def.answers ? 'SAP\'s tutorial gives the answers.' : '', 'The PRD says what will be built.', 'The specification turns the PRD into tasks.', 'Build: code, data and tests.'];
    if (def.evalStep) intro.push('The agent definition can be checked against generated scenarios.');
    if (def.testing !== false) intro.push('');
    const sc = { intro }; parts.forEach((p, i) => { sc[i] = p; });
    PR.SHOW[slug] = sc;
  }

  /* ---------- steps that only one tutorial has ---------- */
  const deployTry = (sol, H) => [
    { click: '#jwDeploy', n: '<b>Deploy</b> (top right)...', after: 600 },
    { click: '#jwDepGo', n: '...environment <b>Development</b>, <b>Deploy</b>.', after: 900 },
    waitFor(() => { const s = sol(); return !!s && s.status === 'Deployed'; }, 15000), rerender,
    { at: '.jw-cd', n: 'The <b>Deployment</b> tab: the solution runs in Development.' },
    { click: { text: 'Try now', sel: '.jw-cd .jw-tbtn' }, n: '<b>Try now</b>: talk to the deployed agent over A2A.', after: 900 },
    { click: '.jw-skb .jw-pchip', n: 'Its skills offer sample prompts: pick one.', after: 900 },
    answered, { at: lastOf('#jwTryLog .jw-md'), n: 'The deployed agent answers like the one in Try.' }];
  const EXTRA = {
    'joule-studio-hr-onboarding-assistant': (sol, H) => [deployTry(sol, H)],
    'joule-studio-spend-supplier-assistant': (sol, H) => [deployTry(sol, H)],
    'joule-studio-n8n-workflow-create': (sol, H, T) => [
      [T('solution'), { type: '#jwMsg', v: 'Add an SAP Task Center node within the N8N workflow to send workflow approvals to the manager', n: 'Change the finished workflow with an intent: ask for an <b>SAP Task Center</b> node that sends approvals to the manager.' }, { click: '.jw-cin .jw-send', after: 700 },
        waitFor(() => { const s = sol(); return !!s && !s.busy && JSON.stringify(s.n8nNodes || {}).includes('SAP Task Center'); }, 20000), { js: async () => { render(); await w8(600); } },
        { at: () => [...document.querySelectorAll('.jw-node')].find(n => /SAP Task Center/.test(n.textContent)), n: 'The new <b>SAP Task Center</b> node sits before "Respond to Webhook".' }],
      [{ click: '#jwAddNode', n: 'Now by hand: <b>+</b> (Add node).', after: 700 }, { type: '#jwNpQ', v: 'SAP Agent', n: 'Search <b>SAP Agent</b>...' }, { pause: 400 },
        { click: '.jw-npi[data-n="SAP Agent"]', n: '...select it: the SAP Agent node triggers an AI agent from another solution (A2A).', after: 800 },
        { at: () => [...document.querySelectorAll('.jw-node')].find(n => /SAP Agent/.test(n.textContent)), n: 'The <b>SAP Agent</b> node is in the workflow.' }],
      [{ click: '#jwExec', n: '<b>Execute workflow</b>.', after: 900 }, { at: '.jw-n8nc', n: 'Every node has a green tick. Click a node to see its last run.' }]],
    'create-invoice-exception-agent-with-n8n': (sol, H, T) => [
      [T('solution'), seg('Code'), { at: '.jw-body', n: 'The <b>Code</b> view: specification/specification.md, the <b>assets/</b> folder and <b>solution.yaml</b>.' }, seg('View'),
        { at: '.jw-n8nc', n: 'The generated workflow: webhook, SAP MCP Client (blocked invoices), AI Agent (block reason across PO, goods receipt and contract), SAP Human-in-the-Loop (the AP clerk decides), release.' }]],
    'joule-studio-agent-extension': (sol, H, T) => [
      [T('solution'), seg('Design'), { click: '#jwIEdit', n: 'Design › <b>Instructions and Context</b> › <b>Edit</b>.', after: 600 },
        { type: '#jwInstr', v: 'Tax Validation Policy: ALWAYS validate tax on pending invoices using the validate-tax tool before recommending approval. Response Handling:\n- ERROR/BLOCK: Flag as non-approvable\n- WARNING: Note discrepancy, allow with warning\n- OK: Safe to approve\nNote: Watch for International vendors charging domestic tax rates on cross-border shipments.', n: 'The tax validation policy: always call validate-tax before recommending approval, and what to do with each answer.' },
        { click: '.jw-ied .jw-acc', n: '<b>Save</b>.', after: 700 }, { at: 'pre.jw-ctx', n: 'The instruction is part of the extension now.' }],
      [{ click: '#jwAddSrv', n: 'Extensions › MCP Servers › <b>Add Server</b>.', after: 700 },
        { click: 'ui5-dialog[open] ui5-button.jwDet[data-n="Tax Validator MCP Server"]', n: '<b>Tax Validator MCP Server</b> › <b>View Details</b>: its tools.', after: 700 },
        { click: '#jwAddM', n: '<b>Add MCP Server</b>.', after: 800 },
        { at: () => [...document.querySelectorAll('.jw-design .jw-hr')].find(r => /Tax Validator/.test(r.textContent)), n: 'The agent can call the tax validator now.' }]],
  };

  Object.entries(PR.INTENT || {}).forEach(([slug, def]) => intentShow(slug, def));

  /* ---------- Joule Work conversations ---------- */
  const newConv = n => [{ go: CONV, n: n || 'Joule Work › <b>Conversations</b>.' }, { click: '#jwNewConv', n: '<b>New</b>: a new conversation.', after: 700 }];
  const say = (v, n, wait) => [{ type: '#jwCIn', v, n }, { click: '.jw-cin.wide .jw-send', after: wait || 1200 }];
  const lastAns = lastOf('#jwCLog .jw-am');

  /* ---------- data product with the Data Product Creation Agent, then SAP's billing agent ---------- */
  {
    const dps = () => sols().find(s => s.type === 'Data Product');
    const X = ibd({ name: '', type: 'Data Product', quick: true, nq: 0, sol: dps });
    const ready = k => waitFor(() => { const s = dps(); return !!s && !s.busy && s.phase >= 5 && (!k || !!s[k]); }, 60000);
    const billing = () => sols().find(s => s.prof === 'billing');
    PR.SHOW['joule-studio-bdc-agent-create'] = {
      intro: ['One prompt: the Data Product Creation Agent builds a derived data product in SAP Business Data Cloud.', 'No requirement or specification for a data product.', 'You review the definition...', '...preview the data...', '...and publish it.', 'Then you ask SAP\'s billing agent about this kind of data.'],
      0: [{ go: DEV, n: 'Joule Work › <b>Develop</b>. Describe the data product in the box below the tiles: Joule hands it to the <b>Data Product Creation Agent</b>.' },
        QUICK,
        { type: '#jwDesc', v: TX.BDC_PROMPT, n: 'The prompt: one data product from sales orders and billing documents, as an Order-to-Cash foundation.' },
        { click: '.jw-desc .jw-send', n: '<b>Send</b>.', after: 1200 },
        { at: '#jwLog', n: 'Joule names the solution from the prompt and starts on the intent.' }],
      1: [ready(),
        { at: findIn('#jwLog p', /formation/), n: 'The agent maps the request to the <b>Order-to-Cash</b> formation and finds the <b>Sales Order</b> and <b>Billing Document</b> data products in SAP Business Data Cloud. Requirement and specification are skipped: it creates the data product directly.' },
        { at: () => { const p = findIn('#jwLog p', /^Proposed transformations/)(); return (p && p.nextElementSibling) || p; }, n: 'The <b>proposed transformations</b>: how the two inputs become one data product.' }],
      2: [X.T('solution', { at: '.jw-design .jw-box', n: 'The <b>Solution</b> view: the new data product, still a <b>Draft</b>.' }),
        sect(/^Input Data Products$/, 'Its <b>inputs</b>: the Sales Order and Billing Document data products, with their ORD IDs.'),
        sect(/^Output Fields$/, 'The <b>output fields</b> and their types.'),
        seg('Code'), { at: '.jw-body', n: 'In <b>Code</b>: <b>data-product-definition.json</b>, the data product definition (DPD) file.' }],
      3: [seg('View'), ...X.send('chat', 'show a data preview of the first 10 rows in md format', 'In the chat: <b>show a data preview of the first 10 rows in md format</b> (or the <b>Data Preview</b> button).'),
        ready('dpPreview'), rerender,
        sect(/^Data Preview$/, 'The first 10 rows, also in the chat: ordered and billed value per order and its billing completion status.')],
      4: [{ click: '#jwDpPub', n: '<b>Publish</b> (or ask Joule to publish it).', after: 700 },
        ready('dpPub'), rerender,
        { at: '.jw-design .jw-box', n: 'Status <b>Published</b>: the data product is in the data product catalog of SAP Business Data Cloud, ready for analytic models.' }],
      5: [{ click: findIn('.jw-sc', /Billing completeness and revenue recognition agent/i), n: 'In the Solutions list: <b>Billing completeness and revenue recognition agent</b>. SAP\'s Agent Lab has it deployed already: it analyses an analytic model on such a data product.', after: 900 },
        { go: () => { const s = billing(); return s ? `${DEV}/${s.id}/deployment` : DEV; }, at: '.jw-cd', n: 'Its <b>Deployment</b> phase: it runs in Development.' },
        { click: { text: 'Try now', sel: '.jw-cd .jw-tbtn' }, n: '<b>Try now</b>.', after: 900 },
        { click: findIn('.jw-skb .jw-pchip', /breakdown of our ordered value/i), n: 'The skill <b>What is the breakdown of our ordered value by billing completion status?</b>', after: 1800 },
        answered, { at: lastOf('#jwTryLog .jw-md'), n: 'Ordered value per billing completion status, with a bar per status: how much is not fully billed yet.' },
        { type: '#jwTryIn', v: 'Where do we have revenue leakage by sales organization?', n: 'A follow-up: <b>revenue leakage by sales organization</b>.' }, { click: '#jwTryGo', after: 900 }, answered,
        { at: lastOf('#jwTryLog .jw-md'), n: 'The unbilled value per sales organization.' }],
    };
  }

  /* ---------- Journal Entry Agent: run it in Joule Work, then extend it ---------- */
  {
    const JE = { name: 'Journal Entry Extension', type: 'Agent Extension', prof: 'jeext', base: 'Journal Entry Agent', baseNote: 'Instruction and MCP Server, no hooks' };
    const X1 = ibd(Object.assign({}, JE, { intent: TX.JE_DISC, quick: false, nq: 2, buildCmd: 'Build the solution', intentNote: 'The intent: one <b>critical instruction</b>, a disclaimer on every response.' }));
    // the second extension has the same name: ibd finds the newest
    const X2 = ibd(Object.assign({}, JE, { intent: TX.JE_45, quick: true, nq: 0, intentNote: 'The intent: four layers. An approval above €45 before processing, a check against posting history through MCP, tags per line, and an HTML summary afterwards.' }));
    PR.SHOW['create-agent-extension'] = {
      intro: ['', '', 'This is the standard behaviour.', 'An instruction extension: Joule finds the agent in the Agent Catalog.', '', '', 'A larger extension shows what the agent cannot take.'],
      0: [...newConv('Joule Work › <b>Conversations</b>: first the standard Journal Entry Agent, called through the Financial Closing Assistant.'),
        ...say('@Financial Closing Assistant Create Journal Entry Proposal from File', 'Call the assistant with <b>@</b> and ask for a journal entry proposal from a file.'),
        { at: lastAns, n: 'The agent asks for an Excel or CSV file.' }],
      1: [{ at: '.jw-cin.wide ui5-button[tooltip="Attach file"]', n: '<b>+</b> (Attach file): pick <b>agent_lab_journal_entry.xlsx</b> (download it from "Use these names"). MyBTP attaches it for you.' },
        { js: async () => { const ta = document.querySelector('#jwCIn'); if (ta) ta.value = (ta.value ? ta.value + '\n\n' : '') + '[Attached: agent_lab_journal_entry.xlsx]'; toast('agent_lab_journal_entry.xlsx attached'); await w8(600); } },
        { click: '.jw-cin.wide .jw-send', n: '<b>Send</b>.', after: 1500 },
        { at: lastAns, n: 'The agent reads the file (3 lines, company code 1710, USD) and shows how it maps the columns.' }],
      2: [...say('Approve Mapping', 'Reply <b>Approve Mapping</b>.', 1500),
        { at: lastAns, n: 'The proposal is ready in the Manage Journal Entry Proposals app. No checks, no flags, no report: the standard behaviour that the extension will change.' }],
      3: X1.create,
      4: X1.intent,
      5: [...X1.req, ...X1.spec, ...X1.solp, { at: '.jw-body', n: '<b>extension.yaml</b> carries your instruction under <b>instructions</b>. Do not deploy it in SAP\'s lab (it would change the agent for every participant).' }],
      6: [...X2.create, X2.idle(5),
        { at: findIn('#jwLog p', /^Scope reconciliation/), n: 'The <b>scope reconciliation</b>: the Journal Entry Agent offers only Instruction and MCP Server. There is no pre-hook for the €45 pause or the summary, so Joule writes those into the instruction. The posting history comes through the <b>Journal Entry Line Items MCP Server</b>. (In SAP\'s lab system MCP tools and n8n hooks may both be switched off: then everything goes into the instruction.)' },
        X2.T('solution'), seg('Code'), { at: '.jw-body', n: 'The second <b>extension.yaml</b>: the rules are in <b>instructions</b>, the MCP server under <b>mcpServers</b>, and <b>hooks</b> stays empty.' }],
    };
  }

  /* ---------- Joule Work: name the gap, then draft the intent for a Financial Close Recommendation Agent ---------- */
  {
    const T1 = 'We are three days into the August close and I am behind. Accruals, journal entries, reconciliations, intercompany, FX revaluation and the sub-ledger tie-outs are all still open. What should I work on first today?';
    const T2 = 'Help me shape an intent for Joule Studio. I want a Financial Close Recommendation Agent that reads my live close data across these areas and ranks the open items by materiality, blocking dependencies, deadline proximity and risk. It should show them in tiers with the evidence for each item, flag anything that looks off or is overdue, say when data is missing instead of guessing, only recommend and never post anything, keep answers short and end with the single next thing I should do. Give me a paste-ready paragraph.';
    PR.SHOW['get-productive-with-joule-work-for-financial-closing-advisor'] = {
      intro: ['A close-day question shows what Joule Work can and cannot see.', 'Then Joule Work turns your description into an intent for Joule Studio.', ''],
      0: [...newConv(), ...say(T1, 'Turn 1: the real close-day question, in your own words: which areas are open and what to do first.', 1500),
        { at: lastAns, n: 'Joule Work names the areas and is clear about its limit: it has <b>no access to your live close data</b>, so it cannot rank the work from the numbers. That gap is what an agent can fill.' }],
      1: [...say(T2, 'Turn 2: describe the agent you want (name, areas, the four priorities, tiers with evidence, guardrails) and ask for a paste-ready paragraph.', 1800),
        { at: lastAns, n: 'A structured breakdown: agent, scope, prioritization, output format and guardrails...' }],
      2: [{ at: lastOf('#jwCLog .jw-am blockquote'), n: '...and the <b>intent statement</b> to paste into Joule Studio. Check it names the agent, the six areas, the four priorities, tiers with evidence, flagging, admitting missing data, recommend only and the single next action. If something is missing, ask Joule Work to add it.' },
        { at: lastOf('#jwCLog .jw-am ui5-button[tooltip="Copy"]'), n: '<b>Copy</b> it. The tutorial "Financial Closing Advisor" builds the agent from such an intent in Joule Studio.' }],
    };
  }

  /* ---------- BAS helpers for the last two scripts ---------- */
  const SH = PR.SH || {};
  // open a file of the dev space in the editor and select the first match of re (the note goes on the editor)
  const openF = (path, re, n) => [{ js: async () => {
    const sp = SH.sp0 && SH.sp0(); if (!sp || sp.fs[path] == null) return; BAS.openFile(sp, path); await w8(700);
    const ed = document.querySelector('#bxEd'); if (!ed || !re) return; const m = re.exec(ed.value); if (!m) return;
    const line = ed.value.slice(0, m.index).split('\n').length; const lh = parseFloat(getComputedStyle(ed).lineHeight) || 18;
    ed.focus(); ed.setSelectionRange(m.index, m.index + m[0].length); ed.scrollTop = Math.max(0, (line - 4) * lh); ed.dispatchEvent(new Event('scroll')); await w8(200);
  } }, { at: '#bxEd', n }];

  /* ---------- AI Skills Library: browse, install, your own skill on GitHub, register it ---------- */
  {
    const GH = SH.GH || 'practice-learner'; const ID = 'SAP/ai-skills-library/aicore-admin-resources';
    const REPO = '/home/user/projects/my-ai-skills'; const GP = '/home/user/projects/genai-practice'; const SLUG = 'summarize-meeting-notes';
    const SKILL = '---\nname: Summarize Meeting Notes\ndescription: Turns raw meeting notes into decisions, action items with owners and open questions.\n---\n\n## When to use\nThe user pastes the notes of a meeting and wants a short summary.\n\n## Instructions\n1. Read the notes from start to end once.\n2. List the decisions that were made, one line each.\n3. List the action items as a table: task, owner, due date ("not set" when the notes do not say).\n4. List the open questions that still need an answer.\n5. Add nothing that is not in the notes.\n';
    const README = '# My AI skills\n\nSkills for AI coding assistants. Install one with npx skills add.\n\nAuthor: Practice Learner\nLicense: MIT\n';
    const allFilters = { js: async () => { for (const id of ['sklKind', 'sklCls', 'sklPub']) { const b = document.querySelector(`#${id} button[data-v="all"]:not(.on)`); if (b) { b.click(); await w8(250); } } } };
    const mine = () => [...document.querySelectorAll('.skl-card, .skl-row')].find(e => /Summarize Meeting Notes/.test(e.textContent)) || null;
    PR.SHOW['ai-skills-library'] = {
      intro: ['A catalog of skills, plugins and MCP servers for AI assistants.', 'Two ways to install the same skill.', 'A skill is a folder with a SKILL.md file.', 'GitHub hosts it; anyone can install it from there.', 'The library points to your repository after a review.'],
      0: [{ go: '#/skills', n: 'The <b>AI Skills Library</b> (product switcher › AI Skills Library): skills, plugins, marketplaces and MCP servers that install with one command.' }, allFilters,
        { type: '#sklQ', v: 'AI Core', n: 'Search by name or tag: <b>AI Core</b>.' },
        { click: '#sklCls button[data-v="platform"]', n: '<b>Classification</b>: Platform (development, DevOps, security) or Business (finance, HR, procurement)...', after: 500 },
        { click: '#sklPub button[data-v="sap"]', n: '...and <b>Publisher</b>: SAP or Third-Party.', after: 500 },
        { click: '#sklView button[data-v="list"]', n: 'The list view: name, type, publisher, description and trust level in rows.', after: 500 },
        { click: `.skl-row[data-id="${ID}"]`, n: 'Open <b>AI Core Admin Resources</b>.', after: 800 },
        { at: '.skl-dh', n: 'Name, trust level <b>SAP Certified</b> and type, then what it does and the business outcome.' },
        { at: '.skl-meta', n: 'Details: publisher, author, category, classification, trust level, license and version, then the tags...' },
        { at: findIn('.skl-det a', /Source repository/), n: '...the <b>source repository</b> on GitHub and the result of the security scan.' }],
      1: [{ click: '#sklDesk', n: 'Option A: <b>Add to Joule Work Desktop</b>...', after: 600 },
        { click: { text: 'Open Joule Work Desktop', sel: 'ui5-dialog[open] ui5-button' }, n: '...the page asks to open the desktop app: <b>Open Joule Work Desktop</b>.', after: 800 },
        { at: '.skl-done', n: 'Installed in Joule Work Desktop. (Joule Work in the browser says Coming soon.)' },
        { click: '#sklCopy', n: 'Option C, the CLI: <b>Copy</b> the npx command.', after: 400 },
        ...(SH.space ? SH.space('Paste it in a terminal of your dev space <b>MyDevSpace</b>: Node.js is there.') : []),
        { term: `mkdir -p ${GP} && cd ${GP}`, cwd: '/home/user/projects', n: 'The folder <b>genai-practice</b> of the Gen AI Hub tutorials.' },
        { term: `npx skills add SAP/ai-skills-library --skill aicore-admin-resources`, n: 'Run the copied command.', n2: 'Installed: <b>.agents/skills/aicore-admin-resources/SKILL.md</b>, where coding agents look for skills.' }],
      2: [{ term: `mkdir -p ${REPO}/skills/${SLUG} && cd ${REPO}`, n: 'Your own repository folder <b>my-ai-skills</b>, with one folder per skill: <b>skills/summarize-meeting-notes</b>.' },
        { file: `${REPO}/skills/${SLUG}/SKILL.md`, v: SKILL, n: '<b>SKILL.md</b>: name and description between the --- lines (the agent reads them to decide when to use the skill), then the instructions. Saved.' },
        { file: `${REPO}/README.md`, v: README, n: '<b>README.md</b> with author and license: the library only takes repositories that have them. Saved.' }],
      3: [{ term: 'git init', n: 'Make the folder a Git repository...' }, { term: 'git add .' },
        { term: `git commit -m "Add ${SLUG}"`, n: '...commit the skill...' },
        { term: `git remote add origin https://github.com/${GH}/my-ai-skills.git`, n: `...connect your public GitHub repository (here <b>${GH}/my-ai-skills</b>)...` },
        { term: 'git push -u origin main', n: '...and <b>push</b>.' },
        { term: `cd ${GP}`, n: 'Test it as a user would, in <b>genai-practice</b>...' },
        { term: `npx skills add ${GH}/my-ai-skills --skill ${SLUG}`, n: '...install it from your repository.', n2: 'Installed from GitHub into <b>.agents/skills/summarize-meeting-notes</b>, before any review.' }],
      4: [{ go: '#/skills' }, allFilters, { click: '#sklSubmit', n: 'Back in the library: <b>Submit Skills</b>.', after: 700 },
        { type: 'ui5-dialog[open] ui5-input[name="repo"]', v: `https://github.com/${GH}/my-ai-skills`, n: 'Your public repository...' },
        { type: 'ui5-dialog[open] ui5-input[name="path"]', v: `skills/${SLUG}`, n: '...the skill folder (the one with SKILL.md)...' },
        { at: 'ui5-dialog[open] ui5-select[name="cls"]', n: '...classification <b>Business</b>...' },
        { type: 'ui5-dialog[open] ui5-input[name="outcome"]', v: 'Meeting notes become decisions, owners and open questions', n: '...the business outcome in one sentence...' },
        { click: 'ui5-dialog[open] ui5-checkbox[name="ok"]', n: '...and confirm that the repository is public, with author and license.', after: 400 },
        { click: { text: 'Submit new issue', sel: 'ui5-dialog[open] ui5-button' }, n: '<b>Submit new issue</b>: SAP\'s library opens a GitHub issue "Register a New Skill" for it.', after: 900 },
        { at: '.skl-mysubs', n: 'Your submissions: <b>In review</b> until a maintainer onboards it.' },
        waitFor(() => ((S.skl || {}).subs || []).some(x => x.slug === SLUG && x.status === 'Onboarded'), 15000), rerender,
        { at: '.skl-mysubs', n: '<b>Onboarded</b>.' },
        { click: '#sklPub button[data-v="third"]', n: 'Publisher <b>Third-Party</b>...', after: 500 },
        { type: '#sklQ', v: 'meeting', n: '...search <b>meeting</b>...' }, { pause: 500 },
        { at: mine, n: '...your <b>Summarize Meeting Notes</b>, trust level <b>Community</b>. Updates you push show up here.' }],
    };
  }

  /* ---------- Joule Studio CLI: jl + opencode in the BAS terminal, deploy, then the scenario ---------- */
  {
    const SD = TX.SD || '/home/user/projects/supplier-agent'; const AG = `${SD}/assets/supplier-disruption-agent`;
    const sdSol = () => sols().find(x => x.prof === 'sdis' && x.cli) || null;
    const ANS = [['Cover 100% of the affected purchase orders within 15 minutes, with the full triage report within 30 minutes', 'Question 1, the <b>business goal</b>: a measurable outcome.'],
      ['SAP S/4HANA Public Cloud for purchase orders and scheduling agreements', 'Question 2, the <b>SAP systems</b>.'],
      ['Source to Pay, the supplier disruption response part', 'Question 3, the <b>business process</b>.'],
      ['Label every output [Confirmed Fact], [Assumption] or [Recommendation]', 'Question 4, <b>compliance</b>: the three labels.'],
      ['Everything triaged within 30 minutes of the disruption signal', 'Question 5, the <b>timeline</b>.'],
      ['Only CE_PURCHASEORDER_0001, API_SCHED_AGRMT_PROCESS_SRV and CE_SUPPLIERLIST_0001', 'Question 6, the <b>APIs</b>: only the three that have MCP servers in this landscape.']];
    const SCEN = 'Our supplier in Taiwan has announced a factory fire. The disruption started on 2024-03-01. What purchase orders and scheduling agreements are at risk?';
    PR.SHOW['build-a-supplier-disruption-response-agent-on-sap'] = {
      intro: ['The CLI signs in with a personal URL from Joule Work.', 'SAP uses VS Code on a lab desktop; MyBTP uses the terminal of your dev space.', '', 'The project gets the IBD skills for the coding agent.', 'The same intent flow as in the browser, in a terminal.', '', 'opencode writes the agent; you check what it wrote.', 'Mock data, because no S/4HANA is behind the lab.', 'The deployed agent in Joule Studio.'],
      0: [{ go: DEV, n: 'Joule Work. The Joule Studio CLI needs your personal sign-in URL.' },
        { click: '.jw-av', n: 'Your user icon (bottom left)...', after: 500 }, { click: { menu: 'Settings' }, n: '...<b>Settings</b>.', after: 700 },
        { at: 'ui5-dialog[open] .jw-setb', n: 'Tab <b>Develop</b>: CLI Authorization with your <b>Sign-in URL</b>.' },
        { click: '#jwCliCopy', n: '<b>Copy</b> it.', after: 400 }, { click: '#jwSetX', after: 400 }],
      1: [...(SH.space ? SH.space() : []),
        { term: `mkdir -p ${SD} && cd ${SD}`, cwd: '/home/user/projects', n: 'A working folder <b>supplier-agent</b>.' },
        { term: 'jl --help', n: '<b>jl</b>, the Joule Studio CLI: its commands...' }, { term: 'jl version', n: '...and its version.' }],
      2: [{ term: () => `jl login '${window.JLCLI ? JLCLI.signUrl() : ''}'`, n: '<b>jl login</b> with the copied URL in single quotes.', n2: 'Logged in. A 401 would mean the URL is wrong or expired: copy it again.' }],
      3: [{ term: 'jl init opencode', n: '<b>jl init opencode</b>: a Joule Studio project for the coding agent <b>opencode</b>.', n2: 'It fetched the IBD skills into <b>.agents/skills</b> and wrote <b>opencode.json</b>.' }],
      4: [{ term: 'opencode --auto', n: '<b>opencode --auto</b> starts the coding agent in the terminal (it runs its commands without asking).' },
        { term: TX.SDI || '', n: 'The intent, as the procurement manager: the supplier in Taiwan, what the agent must retrieve and score, and the labeling rule.' },
        ...ANS.map(([v, n]) => ({ term: v, n })),
        { term: 'yes', n: 'opencode wrote <b>intent.md</b> and asks you to accept the draft: <b>yes</b>.' }],
      5: [...openF(`${SD}/intent.md`, /^## /m, '<b>intent.md</b>: the summary, the fit-gap and the recommended pro-code Python agent.'),
        { term: 'Continue with PRD', n: '<b>Continue with PRD</b>.' },
        ...openF(`${SD}/product-requirements-document.md`, /## Business Metrics/, 'The PRD: business metrics, personas, only the three registered APIs, the milestones as requirements.'),
        { term: 'Create specification', n: '<b>Create specification</b>.' },
        ...openF(`${SD}/specification/supplier-disruption-agent/specification.md`, /## MCP Servers/, 'The specification lists exactly the three available MCP servers.')],
      6: [{ term: 'Execute specification', n: '<b>Execute specification</b>: opencode bootstraps the agent, writes the code and runs the tests.' },
        ...openF(`${AG}/app/agent.py`, /def get_model_name/, '<b>app/agent.py</b>: <b>get_model_name()</b> sets the LLM...'),
        ...openF(`${AG}/app/agent.py`, /\[M1\.achieved\]/, '...and the milestone logs <b>M1</b> to <b>M5</b>, one per business step.'),
        ...openF(`${AG}/app/tools/scoring_engine.py`, /DELIVERY_HIGH_DAYS/, '<b>app/tools/scoring_engine.py</b>: the HIGH / MEDIUM / LOW thresholds, marked [Assumption].'),
        ...openF(`${AG}/app/tools/labeling.py`, /def label_confirmed_fact/, '<b>app/tools/labeling.py</b>: <b>label_confirmed_fact</b> and the other labels.'),
        ...openF(`${AG}/tests/conftest.py`, /monkeypatch/, '<b>tests/conftest.py</b> replaces the MCP tools of <b>app/mcp_tools.py</b>, so the tests run without SAP.')],
      7: [{ file: `${AG}/asset.yaml`, append: true, v: '  env:\n    - name: IBD_TESTING\n      value: "1"\n', n: '<b>asset.yaml</b>: under <b>container</b> the variable <b>IBD_TESTING</b> = "1", so the agent answers from mock data. Saved.' },
        { term: 'deploy the agent', n: 'In opencode: <b>deploy the agent</b>.', n2: 'Deployed to the SAP managed Joule Studio runtime in mock data mode, with its solution ID.' },
        { term: 'Use Joule to send a \'hi\' to my agent.', n: 'A first message.', n2: 'opencode calls <b>jl a2a message</b>: the agent introduces itself.' }],
      8: [{ go: () => { const x = sdSol(); return x ? `${DEV}/${x.id}/deployment` : DEV; }, at: '.jw-cd', n: 'Joule Studio: the <b>Supplier Disruption Response Agent</b> runs in Development.' },
        { click: { text: 'Try now', sel: '.jw-cd .jw-tbtn' }, n: '<b>Try now</b>.', after: 900 },
        { type: '#jwTryIn', v: SCEN, n: 'The test message: a factory fire at the supplier in Taiwan since 2024-03-01. Which orders are at risk?' }, { click: '#jwTryGo', after: 900 }, answered,
        { at: lastOf('#jwTryLog .jw-md'), n: 'Check the milestones: M1 intake, M2 the data as [Confirmed Fact], M3 HIGH / MEDIUM / LOW with reasons and [Assumption] thresholds, M4 the report with [Recommendation].' }],
    };
  }
})();
