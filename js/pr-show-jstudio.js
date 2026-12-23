/* Show me scripts: Joule Studio path (Joule Work › Develop with intent-based development, Joule Work conversations,
   the AI Skills Library and the Joule Studio CLI).
   The 17 intent tutorials (pr-items-intent.js) get their scripts from their definition in PR.INTENT through ibd():
   create the solution, answer Joule's questions, then intent, requirement, specification, solution, evaluation,
   testing and the Try prompts. Steps that only one tutorial has (deploy, n8n nodes, extension instruction and MCP
   server) are in EXTRA. With Quick Create Joule runs every phase by itself: the demo waits for the run, then tours the
   phase tabs. These tutorials run in the older layout with the phase bar.
   SAP's two newest tutorials use today's layout: their parts come from today(). The other tutorials of the path have
   their own scripts at the end and reuse the same parts. */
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
        { at: '.n8-nd[data-type="CUSTOM.sapTaskCenter"] .n8-bx', n: 'The new <b>SAP Task Center</b> node asks the manager before an escalation ticket is created. The Switch behind it follows the decision.' }],
      [{ click: '#jwAddNode', n: 'Now by hand: <b>+</b> (Add node).', after: 700 }, { type: '#jwNpQ', v: 'SAP Agent', n: 'Search <b>SAP Agent</b>...' }, { pause: 400 },
        { click: '.jw-npi[data-n="SAP Agent"]', n: '...select it.', after: 900 },
        { at: '[data-p="agentName"], .n8-pb0', n: 'The SAP Agent node calls an AI agent of another solution (A2A). Here you would choose the agent, and what it is asked.' }, { click: '#n8Close', n: 'Close the node.', after: 600 },
        { at: '.n8-nd[data-type="CUSTOM.sapAgent"] .n8-bx', n: 'The <b>SAP Agent</b> node is on the canvas. No line leads to it yet, so it does not run.' }],
      [{ click: '#jwExec', n: '<b>Execute workflow</b>.', after: 800 }, { click: '#n8Send', n: 'The workflow waits for a message. MyBTP sends a sample: a database is down.', after: 900 }, waitFor(() => !!document.querySelector('#n8Task'), 60000),
        { click: '#n8Task', n: 'Severity P1, so the manager is asked: <b>Open task</b>.', after: 1000 }, { click: '.tc-dec[data-k="approved"]', n: 'The task in the <b>SAP Task Center</b>. The manager agrees: <b>Approve</b>...', after: 700 },
        { click: 'ui5-dialog[open] .dlg-foot ui5-button', n: '...and confirms.', after: 900 }, T('solution'), waitFor(() => { const s = sol(); const r = s && JWF.testOf(s, JWF.list(s)[0]); return !!r && r.ex.status === 'success'; }, 60000),
        { at: '#jwN8', n: 'Every node on the way has a green tick. Double-click a node to see what went in and what came out.' }]],
    'joule-studio-agent-extension': (sol, H, T) => [
      [T('solution'), seg('Design'), { click: '#jwIEdit', n: 'Design › <b>Instructions and Context</b> › <b>Edit</b>.', after: 600 },
        { type: '#jwInstr', v: 'Tax Validation Policy: ALWAYS validate tax on pending invoices using the validate-tax tool before recommending approval. Response Handling:\n- ERROR/BLOCK: Flag as non-approvable\n- WARNING: Note discrepancy, allow with warning\n- OK: Safe to approve\nNote: Watch for International vendors charging domestic tax rates on cross-border shipments.', n: 'The tax validation policy: always call validate-tax before recommending approval, and what to do with each answer.' },
        { click: '.jw-ied .jw-acc', n: '<b>Save</b>.', after: 700 }, { at: 'pre.jw-ctx', n: 'The instruction is part of the extension now.' }],
      [{ click: '#jwAddSrv', n: 'Extensions › MCP Servers › <b>Add Server</b>.', after: 700 },
        { click: 'ui5-dialog[open] ui5-button.jwDet[data-n="Tax Validator MCP Server"]', n: '<b>Tax Validator MCP Server</b> › <b>View Details</b>: its tools.', after: 700 },
        { click: '#jwAddM', n: '<b>Add MCP Server</b>.', after: 800 },
        { at: () => [...document.querySelectorAll('.jw-design .jw-hr')].find(r => /Tax Validator/.test(r.textContent)), n: 'The agent can call the tax validator now.' }]],
  };

  Object.entries(PR.INTENT || {}).filter(([, def]) => !def.today).forEach(([slug, def]) => intentShow(slug, def));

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

  /* ---------- today's layout: SAP's two newest tutorials ----------
     The pages stand in the list on the left, the chat with Joule on the right. The demo opens pages and files with
     clicks, because these tutorials count only what the learner opened. A small window hides the list or the chat:
     left and chat bring them back without a note, so the number of notes stays the same. */
  function today(name) {
    const sol = () => sols().find(s => s.ga && !s.away && same(s.name, name)); // newest first
    const url = part => () => { const s = sol(); return s ? `${DEV}/${s.id}/${part}` : DEV; };
    const till = (fn, ms) => waitFor(() => { const s = sol(); return !!s && fn(s); }, ms);
    const press = (button, area) => ({ js: async () => { const b = document.querySelector(button); if (b && !document.querySelector(area)) { b.click(); await w8(500); } } });
    const left = press('#jwgSideT', '#jwgSide'); const chat = press('#jwgChatT', '#jwgChat');
    const built = till(s => !s.busy && s.phase >= 5);

    // create the solution from its tile. o: tile, base, intent, quick (tick Quick Create), stays (it is ticked already), n {notes}
    const create = o => [
      { go: DEV, n: o.n.start },
      { click: `ui5-button.jw-tcreate[data-t="${o.tile}"]`, n: `On the tile <b>${o.tile}</b>: <b>Create</b>.`, after: 700 },
      { at: '#jwSol', n: '<b>New Solution</b>. (You can also add the asset to a solution that you already have.)' },
      ...(o.base ? [{ click: '#jwPickAg', n: '<b>Agent</b>: the icon in the field opens the <b>Agent Catalog</b>.', after: 800 },
        { type: 'ui5-dialog[open] #jwQ', v: o.base, n: `Search <b>${esc(o.base)}</b>...` }, { pause: 500 },
        { click: () => { const c = [...document.querySelectorAll('ui5-dialog[open] .jw-acard')].find(e => same((e.querySelector('b') || {}).textContent, o.base)); return c && c.querySelector('ui5-button'); }, n: '...and choose <b>Add</b> on its card.', after: 700 },
        { at: () => { const l = document.querySelectorAll('ui5-dialog[open] .jw-box'); return l[l.length - 1] || null; }, n: o.n.base },
        { click: '#jwSel', n: '<b>Select Agent</b>.', after: 700 }] : []),
      { type: '#jwName', v: name, n: `<b>Name</b>: ${esc(name)}.` },
      { type: '#jwIntent', v: o.intent, n: o.n.intent },
      o.quick ? { click: '#jwQuick', n: o.n.quick } : { at: '#jwQuick', n: o.n.quick },
      { click: '#jwOk', n: '<b>Create</b>.', after: 1200 }];

    // pages in the list on the left, by their name
    const row = t => () => [...document.querySelectorAll('#jwgSide .jwg-row')].find(r => r.textContent.trim().startsWith(t)) || null;
    const page = (t, n) => [left, { click: row(t), n, after: 900 }];
    // files: unfold the folders above the file, then open it
    const folder = names => { let list = document.querySelector('#jwgTree > ul'); let a = null; for (const d of names) { a = list && [...list.children].map(li => li.firstElementChild).find(e => e.title === d && e.hasAttribute('aria-expanded')); if (!a) return null; list = a.nextElementSibling; } return a; };
    const file = (path, n) => [left, ...path.split('/').slice(0, -1).map((d, i, l) => { const at = () => folder(l.slice(0, i + 1)); return { when: () => { const a = at(); return !!a && a.getAttribute('aria-expanded') === 'false'; }, click: at, after: 400 }; }),
      { click: `#jwgTree .jwg-f[data-path="${path}"]`, n, after: 900 }];

    // a document: the note stands below the text of a heading, and the heading moves to the top
    const head = re => () => [...document.querySelectorAll('#jwpDoc h1, #jwpDoc h2, #jwpDoc h3, #jwpDoc h4')].find(h => re.test(h.textContent.trim())) || null;
    const under = re => () => { const h = head(re)(); if (!h) return null; const all = [...document.querySelectorAll('#jwpDoc .mde-b')]; let i = all.indexOf(h.closest('.mde-b')); while (all[i + 1] && !all[i + 1].classList.contains('head')) i++; return all[i]; };
    const read = (re, n) => ({ at: under(re), top: head(re), n });

    // the chat: a step that Joule wrote down, a question with options (i = number of the option), a free answer, the confirm box
    const step = (re, n, n2) => [{ click: findIn('#jwLog a.jwk-s', re), n, after: 600 }, { at: () => { const a = findIn('#jwLog a.jwk-s[aria-expanded="true"]', re)(); return a && a.nextElementSibling; }, n: n2 }];
    const submit = n => ({ click: lastOf('#jwLog .jwk-q .jw-submit'), n: n || '<b>Submit Answer</b>.', after: 700 });
    const asks = free => waitFor(() => { const s = sol(); return !!s && !s.busy && !!document.querySelector(free ? '#jwLog .jwk-q.free textarea' : '#jwLog .jwk-q:not(.done) .jwk-op'); }, 60000);
    const choose = (i, n) => [chat, asks(), { click: () => document.querySelectorAll('#jwLog .jwk-q:not(.done) .jwk-op')[i] || null, n, after: 400 }, submit()];
    const write = (v, n, n2) => [chat, asks(true), { type: '#jwLog .jwk-q.free textarea', v, n }, submit(n2)];
    const confirm = n => [chat, waitFor(() => !!document.querySelector('#jwkAsk .jwk-op'), 60000), { at: '#jwkAsk', n }, { click: '#jwkAsk .jwk-op', n: 'Select <b>confirm</b>...', after: 400 }, { click: '#jwkAsk .jw-submit', n: '...and <b>Submit Answer</b>.', after: 700 }];

    // the workflow editor
    const node = n => `.n8-nd[data-n="${n}"] .n8-bx`;
    const room = n => [{ at: '#jwgSideT', n }, { js: async () => { for (const [b, area] of [['#jwgSideT', '#jwgSide'], ['#jwgChatT', '#jwgChat']]) if (document.querySelector(area)) { document.querySelector(b).click(); await w8(500); } const fit = document.querySelector('.n8 [data-a="fit"], [data-a="fit"]'); if (fit) fit.click(); await w8(500); } }];
    const openNode = n => ({ js: async () => { const E = Object.values(N8N.ui.eds).find(e => e.root && e.root.isConnected); if (E) N8N.ui.openNode(E, n); await w8(800); } });
    return { sol, url, till, built, left, chat, create, page, file, read, step, choose, write, confirm, node, room, openNode };
  }

  /* ---------- Invoice Exception Agent with an n8n workflow ---------- */
  {
    const WF = 'blocked-invoice-release-workflow'; const T = today('Invoice Exception Agent'); const HITL = 'SAP Human-in-the-Loop: AP Clerk Approval';
    const asked = s => !s.busy && (s.qa || []).some(q => q.who && !q.a);
    const running = () => { const s = T.sol(); const r = s && JWF.testOf(s, WF); return r && r.ex.status; };
    PR.SHOW['create-invoice-exception-agent-with-n8n'] = {
      intro: ['One sentence becomes a workflow with an approval.', 'Joule writes down what it does. Look over its shoulder.', 'The plan in detail, and one question that only you can answer.', 'How each node will be set.', 'A solution is a folder of files, ready for Git.', 'Look at the workflow, open one node, then let it run.'],
      0: [...T.create({ tile: 'n8n Workflow', intent: PR.INTENT['create-invoice-exception-agent-with-n8n'].intent, n: {
          start: 'Joule Work › <b>Develop</b> is Joule Studio. The tiles create a new solution. The box below them takes a free description.',
          intent: 'The <b>intent statement</b> says what starts the workflow, what it reads, who decides, and what happens after a yes.',
          quick: '<b>Quick Create</b> is ticked for a workflow: Joule goes through all phases and only asks what it cannot find out.' } }),
        { at: '#jwLog', n: 'Your sentence is the first message. Below it Joule writes down each step that it takes.' }],
      1: [T.till(asked), T.chat, { js: async () => { const l = document.querySelector('#jwLog'); if (l) l.scrollTop = 0; await w8(300); } },
        ...T.step(/^\s*Activate Skill/, 'Joule has done its first steps and now waits with a question (part 3). First look back at the start: open the first <b>Activate Skill</b>.', 'The skill <b>intent-analysis</b> turns your sentence into a plan. A skill is a set of instructions that Joule loads only when it needs them.'),
        ...T.step(/Analyzing Fit-Gap/, 'Below <b>Called 4 tools</b>: <b>Analyzing Fit-Gap in SAP Knowledge Graph</b>.', 'For each requirement: what SAP already has, and what this solution must build itself.'),
        ...T.page('Intent Summary', 'The result of this phase is a document: <b>Intent Summary</b> under Solution Progress.'),
        T.read(/^Business challenge$/i, 'The problem in the words of the business. If this is wrong, everything after it is wrong too.'),
        T.read(/^Process Hierarchy$/i, 'Where the work stands in SAP\'s Reference Business Architecture: <b>Source to Pay</b>, below it <b>Invoice to Pay</b>.'),
        T.read(/^Key findings$/i, 'What Joule found out. One line is worth a second look: you asked for a SAP Agent, but no deployed agent compares these documents, so Joule plans a model node and says so.'),
        { at: findIn('#jwpDoc .mde-b', /^\s*\d+%\s*$/), n: 'The <b>Intent fit</b>: how well the plan covers your intent. One thing is still open (who approves?), so it can rise.' }],
      2: [...T.page('Requirements', '<b>Requirements</b>: the Product Requirements Document (PRD). It says what the solution must do, for whom, and how you can tell that it works.'),
        T.read(/^R04:/, 'Each requirement has a user story and acceptance criteria. This one is the approval.'),
        T.read(/^Automation & Agent Behaviour$/, 'The guardrails in three lines: what works alone, what a person decides, and the only node that writes to SAP S/4HANA.'),
        T.read(/^Risks, Assumptions, and Dependencies$/, 'What must be true in your landscape, so that the workflow can run. The first line is still open: who gets the approval task?'),
        ...T.write('learner@example.com', 'That is what Joule asks in the chat. It must not guess who decides about invoices. Here it is you: <b>learner@example.com</b>.', '<b>Submit Answer</b>. Joule now writes the specification and builds the solution.')],
      3: [T.built, ...T.page('Specifications', 'Everything is built. <b>Specifications</b> shows the plan that Joule followed.'),
        { click: findIn('.jwp-grp .jwp-cv', /Workflow Topology/), n: 'Unfold <b>Workflow Topology</b>...', after: 500 },
        { at: () => { const b = findIn('.jwp-grp .jwp-cv', /Workflow Topology/)(); return b && b.nextElementSibling; }, top: findIn('.jwp-grp .jwp-cv', /Workflow Topology/), n: '...each line is one connection. Follow the path: webhook, blocked invoices, documents, model, approval, release.' },
        { click: findIn('.jwp-grp .jwp-cv', /^\s*R15\b/), n: 'Then a part for each node. <b>R15</b> is the node that changes data in SAP S/4HANA.', after: 500 },
        { at: () => { const b = findIn('.jwp-grp .jwp-cv', /^\s*R15\b/)(); return b && b.nextElementSibling; }, n: 'It calls the tool <b>release-supplier-invoice</b>. It stands behind the output <b>approved</b> of the node "Approved?" (R12), so a person has said yes before.' }],
      4: [...T.file(`specification/workflows/${WF}/specification.md`, `The <b>File Tree</b> holds all files of the solution. Here is the plan that you just read, as text: specification › workflows › ${WF} › <b>specification.md</b>.`),
        ...T.file(`assets/workflows/${WF}/${WF}.n8n.json`, `Under <b>assets</b> stands the workflow itself: <b>${WF}.n8n.json</b>, the format of n8n.`),
        { at: '#jwpCode', n: 'Nodes with their parameters, then the connections. You could import this file into any n8n.' },
        ...T.file('solution.yaml', '<b>solution.yaml</b>: name, version, and the list of the assets. Every solution has one.'),
        { at: '#jwpTabs', n: 'Each file has its own tab. You can change a file here, on its page, or by telling Joule in the chat: all three change the same file.' }],
      5: [...T.page(WF, `Under <b>Solution Artifacts</b>: <b>${WF}</b>.`),
        ...T.room('A workflow needs room: this button hides the list on the left, and the button at the top right hides the chat.'),
        { at: T.node('SAP MCP Client: Get Blocked Invoices'), n: 'Reads the blocked invoices, with a tool of the MCP server for supplier invoices.' },
        { at: T.node('AI Agent: Analyze Block Reason'), n: 'A model compares invoice, purchase order, goods receipt and contract, and names the reason of each block.' },
        { at: T.node(HITL), n: '<b>SAP Human-in-the-Loop</b> sends the task to the AP clerk, and the workflow waits. A double-click opens the node.' }, T.openNode(HITL),
        { at: '[data-p="recipients.recipientValues.0.userId"]', n: 'The task goes to the address that you gave Joule in the chat.' },
        { click: '#n8Close', n: 'Close the node.', after: 600 },
        { click: '#jwExec', n: 'SAP\'s tutorial ends here. MyBTP can also run the workflow: <b>Execute workflow</b>.', after: 800 },
        { click: '#n8Send', n: 'The webhook waits for a call. In place of Joule you send a <b>test message</b>: all company codes.', after: 900 },
        waitFor(() => !!document.querySelector('#n8Task'), 60000),
        { click: '#n8Task', n: 'The green path has run. Now the workflow waits for a person: <b>Open task</b>.', after: 1000 },
        { at: '.tc-html', n: 'The task in the <b>SAP Task Center</b>: four blocked invoices, the reason of each block, and what the model recommends. Only one of them should be released.' },
        { click: '.tc-dec[data-k="approved"]', n: 'You agree: <b>Approve</b>...', after: 700 },
        { click: 'ui5-dialog[open] .dlg-foot ui5-button', n: '...you could add a note for the workflow. Confirm with <b>Approve</b>.', after: 900 },
        { go: T.url(`solution/${WF}`), n: 'Back in Joule Studio (the Back button of the browser does the same). The workflow went on by itself.' },
        waitFor(() => running() === 'success', 30000), T.openNode('Build Summary'),
        { at: '.n8-io[data-side="out"]', n: 'The output of <b>Build Summary</b>, the answer for Joule: invoice 5105600112 is released. The other three stay blocked, and the message names their reasons.' }],
    };
  }

  /* ---------- Journal Entry Agent: run it in Joule Work, then extend it ---------- */
  {
    const T = today('Journal Entry Extension'); const BASE = 'Journal Entry Agent';
    // an answer in the conversation is complete
    const replied = re => waitFor(() => { const a = lastAns(); return !document.querySelector('#jwCLog .jwc-run') && !!a && re.test(a.textContent); }, 30000);
    // the browser does not open its file window from a script: MyBTP puts SAP's sample file into the upload field
    const upload = { js: async () => { const x = JWA.SAMPLE; const el = document.querySelector('#jwUpF'); if (!el) return; const d = new DataTransfer(); d.items.add(new File([await DAW.xlsxFile([x.head, ...x.rows])], x.file)); el.files = d.files; el.dispatchEvent(new Event('change', { bubbles: true })); await w8(900); } };
    const hook = re => () => [...document.querySelectorAll('#jwgIn .jwp-row')].find(r => re.test(r.textContent)) || null;
    PR.SHOW['create-agent-extension'] = {
      intro: ['First the standard agent, without any change.', 'It gets SAP\'s sample file.', 'You approve, the agent writes the proposal.', 'Now you add one rule to this agent, without touching the agent itself.', 'Joule asks before it writes. That is the way without Quick Create.', 'Three documents, three clicks: requirements, specification, solution.', 'A larger intent needs all four layers of an extension.'],
      0: [...newConv('Joule Work › <b>Conversations</b>. First you use the standard Journal Entry Agent.'),
        ...say('@Financial Closing Assistant Create Journal Entry Proposal from File', 'Call the assistant with <b>@</b> and say what you need.'), replied(/file/i),
        { at: lastAns, n: 'The assistant has handed over to the <b>Journal Entry Agent</b>. It asks for a file.' }],
      1: [{ at: '#jwUp', n: '<b>Select your files</b>, then pick <b>agent_lab_journal_entry.xlsx</b> (the link stands in "All names for this exercise"). MyBTP does it for you.' }, upload,
        { click: '#jwUpS', n: 'The file is attached: <b>Send</b>.', after: 1200 }, replied(/Approve Mapping/),
        { at: lastAns, n: 'The agent has read three lines, company code 1710, in USD. It shows which field each column belongs to.' }],
      2: [{ click: findIn('#jwCLog .jwcB', /Approve Mapping/), n: 'The mapping is right: <b>Approve Mapping</b>.', after: 1200 }, replied(/proposal/i),
        { at: lastAns, n: 'The proposal is ready. Notice what is missing: no check, no warning, no report. This is the standard agent.' },
        { click: lastOf('#jwCLog .jwcOpen'), n: 'Open it in the app <b>Manage Journal Entry Proposals</b>.', after: 1200 },
        { at: '.sc-op .sc-oh', n: 'The proposal in SAP S/4HANA Cloud. An accountant checks it and posts it. The agent never posts by itself.' }],
      3: T.create({ tile: 'Extension', base: BASE, intent: TX.JE_DISC, n: {
        start: 'Joule Work › <b>Develop</b>. An extension changes how an agent of SAP works, without changing the agent.',
        base: 'The <b>Extension Points</b> say what you may add: a pre-hook, a post-hook, MCP servers, an instruction. Not every agent has all four.',
        intent: 'The intent: one critical instruction, a <b>disclaimer</b> in every answer.',
        quick: '<b>Quick Create</b> stays cleared this time, so that Joule asks you.' } }),
      4: [...T.choose(0, 'Joule asks for the <b>business reason</b>. Choose the one that fits...'),
        ...T.write('100% of the answers carry the disclaimer', 'How will you measure the success? A good answer has a number: <b>100% of the answers carry the disclaimer</b>.'),
        ...T.confirm('What Joule understood: challenge, goal, process, fit gap. Read it before you go on. A mistake is cheap to correct here.'),
        T.till(s => !s.busy && s.phase >= 1), ...T.page('Intent Summary', 'Joule has written the <b>Intent Summary</b>.'),
        T.read(/^Key findings$/i, 'The agent has the extension point <b>Instruction</b>. One sentence needs no hook, no API and no MCP server.'),
        ...T.file('intent.md', 'The same text is a file: <b>intent.md</b> in the File Tree.')],
      5: [...T.page('Intent Summary', 'Back to the <b>Intent Summary</b>...'),
        { click: '#jwCreateReq', n: '...<b>Generate Requirements</b>.', after: 900 }, ...T.confirm('A short version of the requirements. The full document follows after your yes.'),
        T.till(s => !s.busy && s.phase >= 2), ...T.page('Requirements', 'The page <b>Requirements</b>.'), T.read(/^R01:/, 'One requirement, with the way to check it.'),
        { click: '#jwCreateSpec', n: '<b>Generate Specifications</b>.', after: 900 }, T.till(s => !s.busy && s.phase >= 3), ...T.page('Specifications', 'The page <b>Specification</b>.'),
        { at: '.jwp-spec', n: 'The tasks for the only asset, <b>journal-entry-agent-extension</b>.' },
        { click: '#jwBuild', n: '<b>Generate Solution</b>.', after: 900 }, T.built, ...T.page('journal-entry-agent-extension', 'The extension below <b>Solution Artifacts</b>.'),
        { at: '#jwgIn .jwp-row', n: 'Your sentence stands here as <b>Instruction</b>. You can change it with <b>Edit</b>.' },
        ...T.file('assets/journal-entry-agent-extension/extension.yaml', 'And as a file: <b>extension.yaml</b>.'),
        { at: '#jwpCode', n: 'Joule wrote it, you did not. It names the agent and your rule. Do not deploy it in SAP\'s lab: an agent can have only one extension, and yours would block the others.' }],
      6: [...T.create({ tile: 'Extension', base: BASE, intent: TX.JE_45, quick: true, n: {
          start: 'Another extension for the same agent.', base: 'This time all four extension points are needed.',
          intent: 'The intent: ask above 45 EUR, compare with earlier postings, tag each line, and make a report.', quick: '<b>Quick Create</b>: no questions this time, straight to the result.' } }),
        { at: '#jwLog', n: 'Joule goes through all phases. MyBTP waits until the solution is built.' }, T.built,
        { at: T.node('Any Line Exceeds 45 EUR?'), n: 'Joule opens the first layer: the <b>pre-hook</b> journal-entry-approval-gate. It runs before the agent and looks at each line.' },
        { at: T.node('Build Approval Request'), n: 'Above 45 EUR it stops the agent and asks the user in the chat. Below it the agent goes on.' },
        ...T.page('journal-entry-validation-report', 'The second layer, the <b>post-hook</b>: journal-entry-validation-report. It runs after the agent and adds a coloured report to the answer.'),
        ...T.page('sap-s4-journalentryitembasic', 'The third layer: <b>MCP servers</b>.'),
        { at: '#jwgIn', n: 'Their tools read the earlier postings from SAP S/4HANA. A switch turns off a tool that the agent does not need.' },
        ...T.page('journal-entry-agent-extension', 'The fourth layer, the <b>instruction</b>. This page also joins all layers.'),
        { at: hook(/journal-entry-approval-gate/), n: 'The pre-hook: <b>BEFORE</b>. On failure the agent stops (<b>FAIL</b>), so nothing goes through without the check.' },
        { at: hook(/journal-entry-validation-report/), n: 'The post-hook: <b>AFTER</b>. On failure the agent goes on (<b>CONTINUE</b>): a missing report must not cost the user the answer.' }],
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
