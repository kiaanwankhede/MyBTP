/* Joule Studio, today's form: the conversation that leads from the intent to a deployed solution.
   Intent, requirements, specification and solution are written one after the other. Before the intent and before the
   requirements Joule shows a summary: the learner confirms it, or writes what has to change and gets a new summary.
   After the build the chat changes workflows, the extension and the documents, runs the tests and deploys. */
'use strict';
window.JWK = (function () {
  const D = JWD; const N = N8N; const { step, text, tools, run, emitSol } = JW._; const base = '#/joule-studio/develop'; const T = JWW.T;
  const emit = (t, d) => { if (window.PR) PR.emit(t, d); }; const onSol = s => location.hash.startsWith(`${base}/${s.id}`); const open = (s, part) => { if (onSol(s)) go(`${base}/${s.id}/${part}`); };
  const user = t => ({ k: 'user', t }); const list = l => l.map(q => `- ${q}`).join('\n'); const OTHER = 'Other (please describe)'; 
  /* ---------- what stands behind a step: the learner opens it in the chat ---------- */
  const SKILLS = {
    'intent-analysis': 'Reads the intent, maps it to a business process and compares it with what SAP offers already. Asks when something important is missing. The result is intent.md.',
    'knowledge-graph-search': 'Knows how to look up processes, APIs and agents in the SAP Knowledge Graph.',
    'product-requirements': 'Turns the intent into requirements: personas, user stories, acceptance criteria, guardrails and milestones. The result is product-requirements-document.md.',
    'technical-specification': 'Splits the requirements into assets and small tasks. Writes one specification for each asset.',
    'setup-solution': 'Creates solution.yaml, and a folder with asset.yaml for each asset.',
    'n8n-workflow': 'Knows the nodes of the managed n8n, their parameters and how to connect them.',
    'agent-extension': 'Knows the extension points of the SAP agents and the format of extension.yaml.',
    'sap-agent-bootstrap': 'Creates the project of a Python agent with its tools, its prompt and its tests.',
    'mcp-server': 'Turns the operations of an API into tools for an agent.',
    'agent-skill': 'Knows how a good skill for an agent is written.', 'data-extension': 'Knows custom fields and custom logic of SAP S/4HANA Cloud.', 'cap-application': 'Knows how to build a service and pages with CAP.',
    'evaluation-scenarios': 'Writes test talks for an agent: a first message, checks for the answer and the expected tool calls.',
  };
  const did = (t, a, b, d) => Object.assign(step(t, a, b), { d }); const skill = n => did('Activate Skill', 100, 200, { skill: n }); const reads = (...f) => did(f.length > 1 ? `Read ${f.length} files` : 'Read File', 60, 200, { files: f }); const writes = f => did('Write File', 150, 900, { files: [f] }); const updates = f => did('Update File', 150, 500, { files: [f] }); const cmd = (c, a, b) => did('Execute Command', a, b, { cmd: c });
  const guide = s => ({ Agent: 'sap-agent-bootstrap', 'n8n Workflow': 'n8n-workflow', 'Agent Extension': 'agent-extension', 'Agent Skill': 'agent-skill', 'Custom Data Fields': 'data-extension', Application: 'cap-application' }[s.type] || 'setup-solution');

  /* ---------- the start: what Joule looks up, then its questions ---------- */
  const KIND = { 'Agent Extension': 'Build an agent extension.', 'n8n Workflow': 'Build an n8n workflow.', Agent: 'Build an agent.', Application: 'Build an application.', 'Agent Skill': 'Build an agent skill.', 'Custom Data Fields': 'Build a data extension.', 'Data Product': 'Build a data product.' };
  const prompt = s => { const a = JWX.agentOf(s); const t = s.intent.trim(); return `${t}${/[.!?]$/.test(t) ? '' : '.'} ${KIND[s.type] || ''}${a ? ` Extend agent: ${a.name} (${a.ord}).` : ''} start with intent-analysis${s.quick ? '. Fast track.' : ''}`; };
  const looked = s => {
    const sv = s.assets.filter(a => a.kind === 'MCP Server').map(a => JWB.server(a.name)).filter(Boolean); const R = JWX.reqs(s); const way = []; let n = JWX.procOf(s); while (n) { way.push(Array.isArray(n) ? n[0] : n); n = Array.isArray(n) && (n[1] || [])[0]; } const apis = [...new Set(sv.map(v => `${v.api.t} (${v.api.ord})`))]; const said = s.intent.trim().split(/(?<=[.!?])\s/)[0].slice(0, 160);
    const l = [['Mapping to Reference Business Architecture in SAP Knowledge Graph', '9s', { in: said, out: [way.join(' › ')] }], ['Analyzing Fit-Gap in SAP Knowledge Graph', '1s', { in: way[0], out: R.slice(0, 6).map(r => `${r.t}: ${r.asset || 'part of this solution'}`) }], ['Discovering APIs in SAP Knowledge Graph', '19s', { in: way[way.length - 1], out: apis.length ? apis : ['No API is needed.'] }]];
    if (s.type === 'Agent Extension') l.splice(1, 0, ['Get Extensible Agents', '567ms', { out: 'agents' }]); if (JWF.list(s).length && s.type === 'n8n Workflow') l.splice(1, 0, ['List Supported Nodes', '490ms', { out: 'nodes' }]);
    return [Object.assign(tools(l), { open: true }), ...(sv.length ? [text('Now I look for MCP servers for these APIs.'), did('Finding MCP Server', 300, 700, { in: apis.join(', '), out: sv.map(v => `${v.name}: ${plural(v.tools.length, 'tool')}`) })] : [])];
  };
  const found = s => { const a = JWX.agentOf(s); return a ? `I found the ${a.name} in your environment and mapped it to the business process.` : s.type === 'Agent Extension' ? 'I mapped the intent to the business process, but it does not name the agent that you want to extend.' : 'I mapped the intent to the business process and looked for APIs.'; };
  const opening = s => [user(prompt(s)), step('Thought', 200, 700), skill('intent-analysis'), skill('knowledge-graph-search'), did('List Files', 60, 200, { cmd: 'ls', out: ['The folder is empty.'] }), did('Update solution metadata', 100, 300, { in: s.name, out: [`Type: ${s.type}`, `Mode: ${s.quick ? 'Quick Create' : 'Guided'}`] }), text('This project is empty, so I start at the beginning. First I look at your business landscape.'), ...looked(s)];
  // profiles bring their own questions. Without a profile Joule asks for the reason and the goal of an extension
  const GOAL = { Agent: 'What is the business goal, and how do you measure it? For example: “A question about an order takes one minute instead of ten”.', 'n8n Workflow': 'What is the business goal, and how do you measure it? For example: “Every customer has an answer within one hour”.' };
  const WHO = { q: 'Who gets the approval task in the SAP Task Center? Write the email address of a person, or the ID of a group.', who: 1, opts: [] };
  const questions = s => {
    const own = s.type === 'Agent Extension' && s.prof === 'gen' ? [{ q: 'What is the main business reason for this extension? Choose the answer that fits best, or write your own.', opts: ['Audit or compliance: the company must be able to show that a rule is followed', 'Fewer errors: something is found before it causes work', 'Transparency: the users should see what the agent did', OTHER] }, { q: 'What is the business goal, and how do you measure it? For example: “100% of the entries above the limit are approved by a person, from the first day”.', goal: 1, opts: [] }] : ((JWX.prof(s).ask && JWX.prof(s).ask(s, OTHER)) || JWX.prof(s).qs || []).map(q => (q.who ? WHO : Object.assign({}, q, { opts: (q.opts || []).filter(o => !/^Other\b/.test(o)).concat(q.opts && q.opts.length ? [OTHER] : []) }))).concat(s.prof === 'gen' && GOAL[s.type] ? [{ q: GOAL[s.type], goal: 1, opts: [] }] : []);
    return (s.type === 'Agent Extension' && !s.base ? [{ q: 'Which agent do you want to extend?', agent: 1, opts: [...D.AGENTS.filter(a => !a.extended).slice(0, 5).map(a => a.name), 'Browse Agent Catalog'] }] : []).concat(own).map(q => Object.assign({ a: '' }, q));
  };
  const start = s => {
    s.view = 'questions'; s.pending = 'start'; const p = JWX.prof(s); const items = opening(s);
    if (s.quick && p.bizq) { s.qa = [Object.assign({ a: '' }, p.bizq)]; run(s, [...items, text('With Quick Create I skip my questions. I only need the business goals from you, because I measure the solution against them.'), { k: 'q', qi: 0 }], null, ''); return; }
    if (s.quick) { run(s, [...items, text(found(s)), step('Thought', 200, 900), text(JWX.quickMd(s))], () => write(s, 'intent'), 'Looks at your landscape'); return; }
    s.qa = questions(s); run(s, [...items, text(`${found(s)} Before I write the plan, I need ${s.qa.length > 1 ? 'some details' : 'one detail'} from you.`), { k: 'q', qi: 0 }], null, '');
  };
  const answer = (s, qi, a, sel) => {
    if (a === 'Browse Agent Catalog') { JW.agentCatalog(g => answer(s, qi, g.name)); return; }
    const q = s.qa[qi]; q.a = a; if (sel) q.sel = sel; if (q.agent) { const g = D.AGENTS.find(x => a.toLowerCase().includes(x.name.toLowerCase())); if (!g) { q.a = ''; toast('Choose one of the agents'); return; } q.a = s.base = g.name; emit('jw-ext', { sol: s.name, base: s.base, what: 'base' }); }
    if (q.who) {
      const t = a.trim().replace(/[.!]$/, ''); const m = mailsIn(t); q.skip = /^(?:skip|later|not yet|nobody|no one|none|i don['’]?t know|no idea|leave (?:it|this|that)\b.*)$/i.test(t); q.a = m.length ? m.join(', ') : q.skip ? t : /^(?:me|myself|i|i do|to me|it['’]s me)$/i.test(t) ? S.me.email : t.split(/\s*[,;]\s*|\s+and\s+/).every(g => /^[\w.:-]{2,60}$/.test(g)) ? t : '';
      if (!q.a) { s.chat = s.chat.filter(c => !(c.k === 'q' && c.qi === qi)); s.chat.push(user(a)); run(s, [step('Thought', 200, 900), text(`I cannot send a task to “${t}”. I need an address such as \`${S.me.email}\`, or the ID of a group such as \`AP_CLERKS\`. If you want to decide it later, write **skip**.`), { k: 'q', qi }], null, ''); return; }
    }
    const next = s.qa.findIndex(x => !x.a); if (next >= 0) { run(s, [step('Thought', 200, 900), { k: 'q', qi: next }], null, ''); return; }
    plan(s); if (q.who && s.phase >= 2) { if (!q.skip) redo(s, `The approval task goes to ${q.a}`); createSpec(s); return; } if (s.quick) write(s, 'intent'); else ask(s, 'intent', [step('Thought', 200, 900)]);
  };
  // assets follow the intent and everything that was said later, as long as nothing is built
  const plan = s => { if (s.phase < 5) s.assets = JWX.assets(s) || s.assets; };

  /* ---------- summary, confirmation, change ---------- */
  const SUM = { intent: s => JWX.intentSummary(s), requirement: s => JWX.prdSummary(s) }; const FILE = { intent: 'intent.md', requirement: JWX.PRD };
  const ask = (s, what, items) => run(s, [...items, text(SUM[what](s))], () => { s.ask = what; }, '');
  const YES = /^(?:yes|yep|ok|okay|confirm(?:ed)?|proceed|go (?:on|ahead)|continue|looks good|sounds good|fine|sure|correct|do it)\b[\s,.!]*(?:please|thanks|thank you|go on|proceed|continue|confirm|with it)?[\s.!]*$/i;
  const confirm = (s, t) => { const what = s.ask; if (!what || s.busy) return; s.ask = ''; s.chat.push(user(t || 'confirm')); write(s, what); };
  const change = (s, t) => {
    const what = s.ask; const before = JWX.gaps(s); s.ask = ''; s.chat.push(user(t)); s.qa.push({ q: 'Your change:', a: t, own: 1 }); plan(s); const now2 = JWX.gaps(s); const closed = before.filter(g => !now2.includes(g)); if (what === 'requirement') redo(s, t, ['intent.md']);
    ask(s, what, [step('Thought', 200, 900), text(`I took that in.${closed.length ? ` It answers what was open: ${closed.join(' and ')}.` : ''}${what === 'requirement' ? ' I also updated `intent.md`.' : ''} Here is the new summary.`)]);
  };
  // writes documents again after a change. A document that the learner edited keeps its text and gets the change at the end
  const redo = (s, t, only) => { const done = []; const put = (f, make) => { if (s.files[f] === undefined || (only && !only.includes(f))) return; if ((s.hand || {})[f]) { const l = `- ${t.replace(/\s+/g, ' ')}`; s.files[f] = `${s.files[f].replace(/\n+$/, '')}\n${/\n## Changes\n/.test(s.files[f]) ? '' : '\n## Changes\n'}${l}\n`; if ((s.lines || {})[f]) s.lines[f] += ` ${JWX.mark('## Changes')} ${JWX.mark(l)}`; } else { s.files[f] = make(); JWX.keep(s, f); } done.push(f); }; put('intent.md', () => JWX.intentMd(s)); put(JWX.PRD, () => JWX.prdMd(s)); return done; };

  /* ---------- the four documents ---------- */
  const specs = s => { const f = JWX.specFiles(s); Object.assign(s.files, f); Object.keys(f).filter(JWX.isDoc).forEach(p => JWX.keep(s, p)); };
  const APPLY = {
    intent: s => { s.files['intent.md'] = JWX.intentMd(s); JWX.keep(s, 'intent.md'); s.phase = Math.max(s.phase, 1); s.view = ''; emitSol(s, 'intent'); },
    requirement: s => { if (!s.files['intent.md']) APPLY.intent(s); s.files[JWX.PRD] = JWX.prdMd(s); JWX.keep(s, JWX.PRD); s.phase = Math.max(s.phase, 2); emitSol(s, 'requirement'); },
    specification: s => { if (!s.files[JWX.PRD]) APPLY.requirement(s); specs(s); s.phase = Math.max(s.phase, 3); emitSol(s, 'specification'); },
    solution: s => {
      if (!s.files['specification/specification.md']) APPLY.specification(s); s.phase = Math.max(s.phase, 5); if (JWX.extOf(s)) { JWX.wire(s); JWX.fromSpec(s); }
      Object.assign(s.files, JWX.code(s)); s.made = Object.fromEntries(JWF.list(s).map(n => [n, sign(JWF.flow(s, n))])); JWR.mark(s);
      Object.keys(s.files).filter(f => /^specification\/.+\/specification\.md$/.test(f)).forEach(f => { s.files[f] = s.files[f].replace(/- \[ \]/g, '- [x]'); }); emitSol(s, 'solution');
    },
  };
  const write = (s, what) => {
    const dp = s.type === 'Data Product'; s.pending = what; const FILES = { intent: 'intent.md', requirement: JWX.PRD }; const next = { intent: dp ? 'A data product needs no requirements document and no specification: I create it now.' : 'Next come the requirements. Choose **Generate Requirements** or say **create requirements**.', requirement: 'Next comes the specification. Choose **Generate Specifications** or say **create specification**.' }[what];
    run(s, [step('Thought', 200, 900), writes(FILES[what]), text(`\`${FILE[what]}\` is written.${s.quick ? '' : ` ${next}`}`)], () => { APPLY[what](s); open(s, what); if (dp) JW._.buildDP(s); else if (s.quick) (what === 'intent' ? createReq : createSpec)(s); }, 'Writes the document');
  };
  const free = s => { if (s.busy) { toast('Joule is still working'); return false; } return true; };
  const createReq = (s, t) => { if (!free(s)) return; if (s.type === 'Data Product') { JW._.buildDP(s); return; } const items = [step('Thought', 200, 900), skill('product-requirements'), reads('intent.md')]; if (s.quick) { run(s, items, () => write(s, 'requirement'), 'Prepares the requirements'); return; } s.chat.push(user(t || 'Build requirement for this project')); ask(s, 'requirement', items); };
  // Quick Create skips the questions of Joule. Only one thing cannot be guessed: who decides
  const askWho = s => {
    if (!s.quick || s.type !== 'n8n Workflow' || s.qa.some(q => q.who && q.skip) || !JWF.list(s).some(n => JWW.nobody(s, n))) return false; let qi = s.qa.findIndex(q => q.who); if (qi < 0) qi = s.qa.push(Object.assign({ a: '' }, WHO)) - 1; s.chat = s.chat.filter(c => !(c.k === 'q' && c.qi === qi));
    s.pending = ''; run(s, [step('Thought', 200, 900), skill('technical-specification'), reads('intent.md', JWX.PRD), text('Before I can plan the workflow, I need one detail that I must not guess.'), { k: 'q', qi }], null, 'Reads the requirements'); return true;
  };
  const createSpec = (s, t) => {
    if (!free(s)) return; if (askWho(s)) return; if (!s.quick) s.chat.push(user(t || 'Build specification for this project')); s.ask = ''; s.pending = 'specification';
    const f = Object.keys(JWX.specFiles(s)).filter(p => /specification\.md$/.test(p)); const dirs = s.assets.map(a => `specification/${JWF.dirOf(s, a)}`);
    run(s, [step('Thought', 200, 900), skill('technical-specification'), skill(guide(s)), reads('intent.md', JWX.PRD), text('I have everything that I need. Now I write the specification.'), cmd(`mkdir -p ${dirs.join(' ')}`, 20, 60), ...f.slice(0, 5).map(writes), ...(s.quick ? [] : [text(JWX.specSummary(s))])], () => { APPLY.specification(s); open(s, 'specification'); if (s.quick) build(s); }, 'Writes the specification');
  };
  const SKILL = { 'AI Agent': 'the agent', 'n8n Workflow': 'the workflow', 'Agent Extension': 'the extension', 'MCP Server': 'the MCP server' };
  const build = (s, t) => {
    if (!free(s)) return; if (!s.quick) s.chat.push(user(t || 'execute specification/specification.md')); s.ask = ''; s.pending = 'solution'; const dir = a => `assets/${JWF.dirOf(s, a)}`; const main = a => ({ 'n8n Workflow': [JWF.path(s, a.name)], 'Agent Extension': [`${dir(a)}/extension.yaml`], 'AI Agent': ['app/agent.py', 'app/mcp_tools.py', 'app/main.py'].map(p => `${dir(a)}/${p}`), 'MCP Server': [`${dir(a)}/mcp-translation/translation.json`] }[a.kind] || [`${dir(a)}/asset.yaml`]);
    const work = s.assets.slice(0, 6).flatMap(a => [text(`Now I create ${SKILL[a.kind] || 'the asset'} \`${a.name}\`.`), ...main(a).map(writes), ...(a.kind === 'n8n Workflow' ? [did('Validate N8N Workflow', 500, 900, { in: a.name, check: a.name })] : [])]); const specs1 = Object.keys(s.files).filter(p => /^specification\/.+\/specification\.md$/.test(p));
    run(s, [step('Thought', 200, 900), reads('specification/specification.md'), skill('setup-solution'), cmd(`mkdir -p ${s.assets.map(dir).join(' ')}`, 200, 700), ...work, text('Now I check the files and mark the finished tasks in the specification.'), cmd('jl validate', 400, 1200), ...specs1.slice(0, 4).map(updates)], () => {
      APPLY.solution(s); const l = JWL.check(s); s.chat.forEach(c => { if (c.d && c.d.check && !c.d.out) { const own = l.filter(p => p.asset === c.d.check).map(p => `${p.node ? `${p.node}: ` : ''}${p.text}`); c.d.out = own.length ? own : ['No errors.']; } else if (c.d && c.d.cmd === 'jl validate' && !c.d.out) c.d.out = [`${plural(l.filter(p => p.level === 'error').length, 'error')}, ${plural(l.filter(p => p.level !== 'error').length, 'warning')}`]; }); s.chat.push(text(JWX.doneMd(s))); s.quick = false; open(s, `solution/${encodeURIComponent(s.assets[0].name)}`); }, 'Builds the solution');
  };
  const sign = wf => JWL.hash(JSON.stringify([wf.nodes.filter(n => !N.def(n.type).note).map(n => [n.name, n.type, n.parameters, n.disabled]), wf.connections], (k, v) => (k === 'id' ? undefined : v)));

  /* ---------- after a stop or a reload of the page ---------- */
  const asked = (s, qi) => s.chat.some(m => m.k === 'q' && m.qi === qi);
  const goOn = s => {
    const w = s.qa.findIndex(q => q.who && !q.a && !q.skip); if (!s.busy && !s.ask && s.phase >= 2 && s.phase < 5 && w >= 0) { if (!asked(s, w)) s.chat.push({ k: 'q', qi: w }); return true; }
    if (s.busy || s.ask || s.phase >= 1) return false; if (s.quick && !s.qa.length) { plan(s); run(s, [step('Thought', 200, 900), text(JWX.quickMd(s))], () => write(s, 'intent'), 'Looks at your landscape'); return true; } const q = s.qa.findIndex(x => !x.a); if (q >= 0) { if (!s.chat.some(m => m.k === 'q' && m.qi === q)) s.chat.push({ k: 'q', qi: q }); return true; }
    if (s.qa.length) { plan(s); s.chat.push(text(SUM.intent(s))); s.ask = 'intent'; return true; } s.qa = questions(s); s.chat.push(text(found(s)), { k: 'q', qi: 0 }); return true;
  };
  const complete = s => { if (s.phase < 5) return; const f = JWX.code(s); const lost = s.assets.filter(a => s.files[`assets/${JWF.dirOf(s, a)}/asset.yaml`] === undefined); if (!lost.length) return; JWX.wire(s); lost.forEach(a => { Object.keys(f).filter(p => p.startsWith(`assets/${JWF.dirOf(s, a)}/`)).forEach(p => { if (s.files[p] === undefined) s.files[p] = f[p]; }); if (a.kind === 'n8n Workflow') { s.made = s.made || {}; s.made[a.name] = sign(JWF.flow(s, a.name)); } if (a.kind === 'AI Agent') JWR.mark(s); }); JWX.rewrite(s); };
  const recover = s => { const p = s.pending; s.busy = ''; s.pending = ''; delete s.halt; if (s.quick && !(s.qa || []).some(q => !q.a)) { plan(s); APPLY.solution(s); s.chat.push(text(JWX.doneMd(s))); s.quick = false; } else if (p && APPLY[p]) { APPLY[p](s); if (p === 'solution') s.chat.push(text(JWX.doneMd(s))); } else if (s.phase === 1 && !s.ask && p === '' && s.chat.length && s.chat[s.chat.length - 1].k === 'step') { s.chat.push(text(SUM.requirement(s))); s.ask = 'requirement'; } else goOn(s); if (s.ga) complete(s); save(); };
  const stop = s => { s.halt = 1; };

  /* ---------- changes that Joule makes in a built solution ---------- */
  const mailsIn = t => [...new Set(t.match(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g) || [])]; const quoted = t => (/["“”„]([^"“”„]{3,600})["“”]/.exec(t) || [])[1] || ''; const names = l => l.join(l.length === 2 ? ' and ' : ', ');
  const SECS = { s: 1, m: 60, h: 3600, d: 86400 }; const secsIn = t => { const m = /(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|s|minutes?|mins?|hours?|hrs?|h|days?)\b/i.exec(t); return m ? Math.round(+m[1] * SECS[m[2][0].toLowerCase()]) : 0; };
  // a free place to the right of a node
  const beside = (wf, n) => { let [x, y] = [n.position[0] + 220, n.position[1] + 140]; while (wf.nodes.some(q => Math.abs(q.position[0] - x) < 110 && Math.abs(q.position[1] - y) < 100)) y += 120; return [x, y]; };
  const EDIT = [
    // who gets a task or a mail
    (s, t, f, did) => {
      const m = mailsIn(t); if (!m.length) return; const more = /\b(?:also|additional(?:ly)?|too|as well)\b/i.test(t);
      if (/approv|\btasks?\b|recipient|review|decid|assign|person/i.test(t)) f.wf.nodes.filter(n => n.type === T.task).forEach(n => { const old = ((n.parameters.recipients || {}).recipientValues || []).map(r => r.userId).filter(Boolean); const l = [...new Set([...(more ? old : []), ...m])]; n.parameters.recipients = { recipientValues: l.map(userId => ({ userId })) }; did.push(`**${n.name}** sends its task to ${names(l)}.`); f.hit = 1; });
      if (/\bmail|notif|inform|tell/i.test(t) || !f.hit) f.wf.nodes.filter(n => n.type === T.mail).forEach(n => { if (/^=/.test(n.parameters.toRecipients || '')) return; n.parameters.toRecipients = m.join(', '); did.push(`**${n.name}** goes to ${names(m)}.`); f.hit = 1; });
    },
    // what happens after a rejection
    (s, t, f, did) => {
      if (!/reject|declin|refus|not approv|denie/i.test(t)) return; const gate = /^(gate|before)$/.test(JWW.kindOf(s, f.name)); const say = quoted(t); const end = f.wf.nodes.find(n => n.type === T.out);
      f.wf.nodes.filter(n => n.type === T.sw).forEach(q => {
        const o = N.outputs(q).findIndex(x => /reject/i.test(x)); if (o < 0) return; const l = N.links(f.wf, 'main').find(k => k.from === q.name && k.o === o); const msg = say || (gate ? 'The journal entry was rejected. Nothing was created.' : 'The request was rejected.');
        const par = gate ? JWW.raw({ shortCircuit: true, message: msg }) : JWW.set([['status', 'string', 'rejected'], ['message', 'string', msg]]);
        if (!l) { const n = N.add(f.wf, T.set, beside(f.wf, q), par, gate ? 'Stop the Agent' : 'Rejected'); N.connect(f.wf, q.name, o, n.name, 0); if (end) N.connect(f.wf, n.name, 0, end.name, 0); did.push(`The output **rejected** of **${q.name}** leads to the new node **${n.name}**${gate ? ', which answers with `shortCircuit: true`, so the agent stops' : ''}. The user reads: “${msg}”`); f.hit = 1; } else if (say) { const n = N.node(f.wf, l.to); if (n && n.type === T.set) { n.parameters = par; did.push(`**${n.name}** now answers: “${msg}”`); f.hit = 1; } }
      });
    },
    // the limit of a rule
    (s, t, f, did) => {
      if (!/limit|threshold|\babove\b|\bover\b|more than|exceed|up to|below/i.test(t)) return; const m = N.money(t).find(q => q.v > 0); const v = m ? m.v : +((/(?:limit|threshold|above|over|than|to)\D{0,20}?(\d[\d,]*(?:\.\d+)?)(?![\d,.]*\s*(?:%|s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|d|days?)(?!\w))/i.exec(t) || [])[1] || '').replace(/,/g, ''); if (!(v > 0)) return; const txt = fmtNum(v, v % 1 ? 2 : 0); const olds = [];
      f.wf.nodes.forEach(n => { if (n.type === T.code && /const LIMIT = [\d.]+;/.test(n.parameters.jsCode || '')) { olds.push(+/const LIMIT = ([\d.]+);/.exec(n.parameters.jsCode)[1]); n.parameters.jsCode = n.parameters.jsCode.replace(/const LIMIT = [\d.]+;/, `const LIMIT = ${v};`); f.hit = 1; } if (n.type === T.iff) ((n.parameters.conditions || {}).conditions || []).forEach(c => { if ((c.operator || {}).type === 'number' && typeof c.rightValue === 'number' && c.rightValue > 0) { olds.push(c.rightValue); c.rightValue = v; f.hit = 1; } }); });
      if (!olds.length) return; const was = fmtNum(olds[0], olds[0] % 1 ? 2 : 0); f.wf.nodes.map(n => n.name).filter(n => n.includes(was)).forEach(n => N.rename(f.wf, n, n.replace(was, txt))); f.wf.nodes.forEach(n => { ['content', 'jsCode', 'jsonOutput'].forEach(k => { if (typeof n.parameters[k] === 'string') n.parameters[k] = n.parameters[k].split(was).join(txt); }); }); did.push(`The limit in \`${f.name}\` is ${txt} instead of ${was}.`);
    },
  ];
  // an open point on the note of a workflow is answered now: its line goes away
  const SETTLED = [[/^- who gets the (?:approval )?task\n?/m, /recipient/i], [/^- who gets the mail\n?/m, /\bto\b|recipient/i], [/^- what happens after a rejection\n?/m, /rejected/i], [/^- what happens with refunds above[^\n]*\n?/m, /output false/i]];
  const tidy = (s, name) => { const l = JWL.check(s).filter(p => p.asset === name); const wf = JWF.flow(s, name); let hit = false; wf.nodes.filter(n => N.def(n.type).note).forEach(n => { const old = n.parameters.content || ''; let t = old; if (!/\*\*Open, because/.test(t)) return; SETTLED.forEach(([line, err]) => { if (line.test(t) && !l.some(p => err.test(p.text))) t = t.replace(line, ''); }); if (t === old) return; if (!/\*\*Open, because[^\n]*\n+- /.test(t)) t = t.replace(/\n*\*\*Open, because[^\n]*\n*/, '\n'); n.parameters.content = t.replace(/\s+$/, ''); hit = true; }); if (hit) JWF.mirror(s, name); };
  // changes of the extension itself: hooks, instruction, MCP servers
  const editExt = (s, t, did) => {
    const e = s.ext; if (!JWX.extOf(s)) return; const hooks = [...(/post-?hook/i.test(t) ? [] : e.pre.map(h => [h, 'pre-hook'])), ...(/pre-?hook/i.test(t) ? [] : e.post.map(h => [h, 'post-hook']))]; const sec = /time-?out|\bwaits?\b|at most|up to \d+ (?:s|m|h|d)/i.test(t) ? secsIn(t) : 0; const mode = /\bCONTINUE\b/.test(t) ? 'CONTINUE' : /\bFAIL\b/.test(t) ? 'FAIL' : '';
    if (sec) hooks.forEach(([h, k]) => { h.to = Math.min(86400, sec); did.push(`The ${k} **${h.name}** waits up to ${JWA.secs(h.to)} for its workflow.${sec > 86400 ? ' More than one day is not possible.' : ''}`); }); if (mode) hooks.forEach(([h, k]) => { h.fail = mode; did.push(`The ${k} **${h.name}** has the failure mode ${mode}.`); });
    const i = /\binstructions?\b/i.test(t) && (/\binstructions?\b[^:\n]{0,80}:\s*([\s\S]{4,})/i.exec(t) || [])[1] || (/\binstructions?\b/i.test(t) && quoted(t)); if (i) { const add = /\b(?:add|append|also)\b/i.test(t) && e.instr; e.instr = add ? `${e.instr}\n${i.trim()}` : i.trim().replace(/^["“]|["”]$/g, ''); did.push(add ? 'The instruction has one more rule.' : 'The instruction is new.'); emit('jw-ext', { sol: s.name, base: s.base, what: 'instr', text: e.instr.slice(0, 600) }); }
  };
  const editServers = (s, t, did) => {
    if (!/\bmcp\b/i.test(t)) return; const l = JWB.SRV.filter(v => t.toLowerCase().includes(v.title.toLowerCase()) || t.includes(v.name)).map(v => v.name); const hit = l.length ? l : JWW.known(t); const out = /\b(?:remove|delete|without|drop)\b/i.test(t); if (!hit.length && !out && s.phase >= 5) { did.push(`I found no MCP server for that. These exist: ${JWB.SRV.map(v => v.title).join(', ')}.`); return; }
    hit.forEach(n => {
      const v = JWB.server(n); if (out) { if (s.ext) s.ext.mcp = s.ext.mcp.filter(q => q !== v.title && q !== v.name); if (s.assets.some(a => a.name === n)) { s.assets = s.assets.filter(a => a.name !== n); Object.keys(s.files).filter(f => f.startsWith(`assets/${n}/`)).forEach(f => { delete s.files[f]; }); } did.push(`The **${v.title}** is no longer part of the solution.`); return; }
      const fresh = JWF.addServer(s, n); if (JWX.extOf(s) && !s.ext.mcp.includes(v.title)) { s.ext.mcp.push(v.title); emit('jw-ext', { sol: s.name, base: s.base, what: 'mcp', server: v.title }); } did.push(fresh ? `The MCP server \`${n}\` (${v.title}, ${plural(v.tools.length, 'tool')}: ${v.tools.map(q => `\`${q.name}\``).slice(0, 5).join(', ')}${v.tools.length > 5 ? ', …' : ''}) is a new asset of the solution.${JWF.list(s).length ? ' In a workflow, the node **SAP MCP Client** can use it now.' : ''}` : `The **${v.title}** was already part of the solution.`);
    });
  };
  // models that a text names: by the id, or by words such as “GPT-5” or “Claude Sonnet 4.5”
  const modelsIn = t => { let q = t.toLowerCase(); const hit = []; JWR.catalog().map(m => ({ id: m.id, w: m.id.replace(/^.*--/, '').split('-') })).sort((a, b) => b.w.length - a.w.length || b.id.length - a.id.length).forEach(m => { const forms = [m.w, ...(m.w.length === 3 ? [[m.w[0], m.w[2], m.w[1]]] : [])].map(w => w.map(x => x.replace(/\./g, '\\.')).join('[\\s-]*')); const r = new RegExp(`(?:[a-z]+--)?\\b(?:${forms.join('|')})\\b(?![.\\d])`).exec(q); if (r) { hit.push([r.index, m.id]); q = q.replace(r[0], ' '.repeat(r[0].length)); } }); return hit.sort((a, b) => a[0] - b[0]).map(x => x[1]); };
  // a rule goes to the end of the system prompt
  const addRule = (s, t) => { const p = JWR.conf(s).prompt.replace(/\s+$/, ''); const r = t.trim().replace(/^please\s+/i, '').replace(/^./, c => c.toUpperCase()); JWR.set(s, 'prompt', `${p}\n${/(?:^|\n)- [^\n]*$/.test(p) ? '- ' : '\n'}${r}`); return `The system prompt of the agent has one more rule: “${r}”`; };
  // the custom agent: settings, rules and skills
  const editAgent = (s, t, did) => {
    if (!JWR.agentOf(s)) return; const put = (k, v, label) => { const e = JWR.wrong(k, v); did.push(e ? `I did not change the ${label}: ${e.replace(/\.$/, '')}.` : JWR.set(s, k, v) ? `The ${label} of the agent is \`${v}\` now.` : `The ${label} was \`${v}\` already.`); }; const num = re => (re.exec(t) || [])[1];
    if (/\b(?:add|create|write)\b[^.:]*\bskill\b/i.test(t)) {
      const n = ((/\bskill\b[^.:]*?\b(?:called|named|for|to)\s+["“]?(\w[\w -]{2,40})/i.exec(t) || [])[1] || 'New skill').trim(); const l = ((/:\s*([\s\S]{4,})/.exec(t) || [])[1] || '').split(/\n+|;\s*|(?<=[.!?])\s+/).map(q => q.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').trim()).filter(Boolean); const p = JWR.addSkill(s, n, `---\nname: ${slug(n)}\ndescription: Use it for ${n.toLowerCase()}.\n---\n# ${n}\n\n${(l.length ? l : ['First step', 'Second step']).map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`);
      did.push(p ? `The agent has the new skill \`${slug(n)}\`${l.length ? ` with ${plural(l.length, 'step')}` : ''}. Its file is \`${p}\`.` : `The agent has a skill \`${slug(n)}\` already.`); return;
    }
    const temp = num(/\b(?:temperature|creativity)\b[^\d.]{0,24}(\d+(?:\.\d+)?)/i); if (temp !== undefined) put('temp', +temp, 'temperature'); if (/\b(?:threads?|conversations?|ttl|sessions?)\b/i.test(t) && secsIn(t)) put('ttl', secsIn(t), 'thread TTL (seconds)');
    const m = modelsIn(t); if (m.length) { if (/fall-?back/i.test(t)) put('fallback', m.map(x => `sap/${x}`).join(', '), 'list of fallback models'); else if (/summar/i.test(t)) put('sumModel', `@sap/${m[0]}`, 'summarization model'); else put('model', `sap/${m[0]}`, 'model'); }
    const rule = (/\b(?:rules?|prompt)\b[^:\n]{0,60}:\s*([\s\S]{4,})/i.exec(t) || [])[1] || (/\b(?:rule|prompt)\b/i.test(t) && quoted(t)); if (rule) did.push(addRule(s, rule.replace(/^["“]|["”]$/g, '')));
  };
  // the requirements say more than before: workflows that nobody changed by hand are written again
  const rewrite = (s, t, did, miss) => {
    const old = JWF.list(s).map(n => [n, JWF.flow(s, n)]); const mine = old.filter(([n, wf]) => (s.made || {})[n] !== sign(wf)).map(q => q[0]); s.qa.push({ q: 'Your change:', a: t, own: 1 }); const fresh = JWX.assets(s) || [];
    old.forEach(([n, wf]) => { const d = JWW.draft(s, n); if (sign(d) === sign(wf) || (s.made || {})[n] === sign(d)) return; if (mine.includes(n)) { miss.push(`You changed \`${n}\` yourself, so I did not write it again.`); return; } s.flows[n] = d; JWF.mirror(s, n); s.made[n] = sign(d); did.push(`I wrote the workflow \`${n}\` again: ${JWW.names(d).join(' → ')}.`); });
    fresh.filter(a => !s.assets.some(q => q.name === a.name)).forEach(a => { if (a.kind === 'n8n Workflow' && JWF.list(s).some(n => JWW.kindOf(s, n) === a.draft)) return; s.assets.splice(Math.max(0, s.assets.findIndex(q => q.kind === 'MCP Server') < 0 ? s.assets.length : s.assets.findIndex(q => q.kind === 'MCP Server')), 0, a); did.push(`New asset: \`${a.name}\`.`); if (a.kind === 'n8n Workflow') { const pre = /^(gate|before)$/.test(a.draft); (pre ? s.ext.pre : s.ext.post).push({ name: a.name, wf: a.name, fail: pre ? 'FAIL' : 'CONTINUE', to: 60 }); JWF.mirror(s, (JWF.flow(s, a.name), a.name)); s.made[a.name] = sign(s.flows[a.name]); } });
  };
  // applies a change to a built solution. Returns the answer of Joule
  const adapt = (s, t) => {
    const did = []; const miss = []; const nodeText = /\b(?:add|insert)\b[^.]*\bnode\b/i.test(t) && JWF.list(s).length ? JW._.addByText(s, t) : ''; if (nodeText) did.push(nodeText);
    if (!nodeText) { JWF.list(s).forEach(n => { const f = { name: n, wf: JWF.flow(s, n), hit: 0 }; EDIT.forEach(e => e(s, t, f, did)); if (f.hit) { JWF.mirror(s, n); emit('jw-flow', { sol: s.name, asset: n, act: 'param', node: '', how: 'intent' }); } }); editExt(s, t, did); editServers(s, t, did); editAgent(s, t, did); if (!did.length) { rewrite(s, t, did, miss); if (!did.length && !miss.length && JWR.agentOf(s)) did.push(addRule(s, t)); } else s.qa.push({ q: 'Your change:', a: t, own: 1 }); }
    JWF.list(s).forEach(n => tidy(s, n)); const docs = redo(s, t); const extra = JWX.code(s); s.assets.forEach(a => { Object.keys(extra).filter(f => f.startsWith(`assets/${JWF.dirOf(s, a)}/`) && s.files[f] === undefined).forEach(f => { s.files[f] = extra[f]; }); }); JWX.rewrite(s); const err = JWL.check(s).filter(p => p.level === 'error'); const warn = JWL.check(s).filter(p => p.level !== 'error');
    return `${did.length ? `Done:\n\n${list(did)}` : miss.length ? list(miss) : 'I added this to the requirements, but I found nothing in the solution that I can change for it. Please change it yourself: open the artifact on the left.'}${did.length && miss.length ? `\n\n${list(miss)}` : ''}${docs.length ? `\n\nI also updated ${docs.map(d => `\`${d}\``).join(' and ')}.` : ''}${err.length ? `\n\n**Still missing before you can deploy**\n${list(err.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : warn.length ? `\n\n**Please check**\n${list(warn.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : s.status === 'Deployed' ? '\n\nThe deployed version does not know this change yet. Deploy again to use it.' : '\n\nThe solution has no open errors. You can test and deploy it.'}`;
  };

  /* ---------- questions about the solution ---------- */
  const HELP = [
    [/scenario|evaluat/i, 'An **evaluation scenario** is a test talk with the deployed agent. It has a first message, checks for the answer, rules and expected tool calls. Generated scenarios have placeholder values such as `SO-000000`: put real numbers of your system there. Run them under **Manage** › **Monitoring & Analytics** › **Evaluations**.'],
    [/\bskills?\b/i, 'An **agent skill** is a folder with the file `SKILL.md`. The agent always knows the name and the description of its skills. It reads the whole text only when a question fits, so long instructions for rare jobs belong in a skill and not in the system prompt.'],
    [/temperature|creativity/i, 'The **temperature** says how freely the model writes. With 0 the same question gets the same answer, which is right for facts and numbers. Higher values help with texts such as mails.'],
    [/circuit|breaker|cooldown/i, 'The **circuit breaker** protects the agent from a model that does not answer. After some failures in a row the model is skipped for the cooldown time, and the next model of the **fallback** list takes over.'],
    [/fall-?back/i, '**Fallback models** take over when the first model is not available: write them in the order in which they are tried, separated by commas.'],
    [/\bttl\b|forget|remember|memory|thread/i, 'A **thread** is one conversation. After the **Thread TTL** without a new message the agent forgets it, and the next message starts from zero.'],
    [/summar/i, 'When the history of a thread is longer than the **summarization trigger**, a small model writes a summary, and the agent works with that. A low value saves tokens, a high value keeps more details.'],
    [/short-?circuit|stop(?:s|ping)? the agent|pre-?hook/i, 'A **pre-hook** runs before the agent. Its workflow gets the message of the user and the data that the agent works with. It answers with JSON:\n\n- `{ "shortCircuit": false }`: the agent goes on.\n- `{ "shortCircuit": true, "message": "…" }`: the agent does not start, and the user reads the message.\n\nOnly the value `true` stops the agent. An empty answer lets it go on, so give every branch of the workflow an answer.'],
    [/post-?hook/i, 'A **post-hook** runs after the agent. Its workflow also gets the answer of the agent. It answers with JSON:\n\n- `{}`: the answer stays as it is.\n- `{ "message": "…" }`: replaces the text of the agent.\n- `{ "html": "…" }`: is shown below the text.'],
    [/on failure|\bFAIL\b|\bCONTINUE\b|failure mode/i, '**On failure** says what happens when the workflow behind a hook has an error or needs too long.\n\n- **FAIL**: the agent stops, and the user reads that the hook failed. Use it for hooks that protect something, such as an approval.\n- **CONTINUE**: the agent goes on without the hook. Use it for extras, such as a report.'],
    [/time-?out/i, 'The **timeout** is the longest time that the agent waits for the workflow of a hook. 60 seconds are enough for a calculation. When a person has to approve something, set it to hours: 86400 seconds are one day.'],
    [/snapshot|release|version/i, 'Each deployment makes a **snapshot** such as `1.0.0+snapshot.3`. Snapshots are for the development environment. A **release** has a clean number such as `1.1.0`: raise `metadata.version` in `solution.yaml`, push, then choose **Release** in the Git menu.'],
    [/undeploy/i, 'To take the solution away from the runtime, choose **Actions** › **Undeploy**. The files stay, and you can deploy again later.'],
    [/\bmcp\b/i, 'An **MCP server** of a solution is a description, not a program. It lists the operations of one SAP API as tools. The Agent Gateway reads it, calls the API with the rights of the user and gives the result back.'],
    [/test|try/i, 'A workflow: open it and choose **Execute workflow** with one of the test messages. An agent: open its **Preview**. An extension: deploy it, then start a new conversation with the agent.'],
  ];
  // the answer to a question about the solution or about Joule Studio
  const explain = (s, t) => { const h = HELP.find(([re]) => re.test(t)); return h ? h[1] : `${status(s)}\n\nYou can also ask me about ${JWR.agentOf(s) ? 'skills, fallback models, evaluation scenarios' : 'hooks, failure modes, timeouts'}, versions and MCP servers, or tell me what to change.`; };
  const status = s => { const l = s.phase >= 5 ? JWL.check(s) : []; const err = l.filter(p => p.level === 'error'); const warn = l.filter(p => p.level !== 'error'); return s.phase < 5 ? { 1: 'The intent is written. Say **create requirements** to go on.', 2: 'The requirements are written. Say **create specification** to go on.', 3: 'The specification is written. Say **execute specification/specification.md** to build the solution.' }[s.phase] || 'I am still working on the intent.' : `${JWX.summary(s).replace(/^./, c => c.toUpperCase())}, status ${s.status || 'Draft'}.${err.length ? `\n\n**Errors, a deployment would fail**\n${list(err.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : ''}${warn.length ? `\n\n**Warnings**\n${list(warn.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : ''}${l.length ? '' : '\n\nI found no errors.'}`; };
  // what the learner can do about an error
  const hint = p => (/recipient/i.test(p.text) ? `Tell me who gets the task, for example: *The approval goes to ${S.me.email}*. Or open the node and add a recipient.` : /already has/.test(p.text) ? 'Undeploy the other solution, or add your rules to it.' : /timeout|On failure/i.test(p.text) ? 'Open the extension and edit the hook.' : /cannot be read|missing|version/.test(p.text) ? 'Open the file in the file tree and correct it.' : 'Open the artifact and correct it.');
  // hints for the errors of the last deployment
  const why = s => { const d = (s.deploys || [])[0]; const err = JWL.check(s).filter(p => p.level === 'error'); if (!err.length) return d && d.done === 'Failed' ? `Deployment ${d.no} failed, but these errors are corrected now. Deploy again.` : 'I found no errors in this solution.'; return `This stops the deployment:\n\n${err.map(p => `- **${JWL.where(p)}**: ${p.text}. ${hint(p)}`).join('\n')}`; };

  /* ---------- a message of the learner ---------- */
  const reply = (s, t, md, items) => { s.chat.push(user(t)); run(s, [...(items || [step('Thought', 200, 900)]), text(md)], null, ''); };
  const failed = r => Object.values(r.groups).flatMap(g => g.flatMap(([, l]) => l)).filter(q => q[1]); const result = r => `Test run finished: ${r.passed} of ${r.total} tests passed, coverage ${r.coverage}%.${r.failed ? `\n\n${list(failed(r).map(([n, e]) => `\`${n}\`: ${e}`))}\n\nSay **fix the failing tests**, and I correct what I can.` : ' The report is on the page **Testing** › **Overview**.'}`;
  const noAgent = s => { if (JWR.agentOf(s)) return false; run(s, [text('Generated tests and scenarios exist for agents only. Test a workflow with **Execute workflow**, and an extension in a conversation after the deployment.')], null, ''); return true; };
  const test = s => { if (!free(s) || noAgent(s)) return; run(s, [step('Execute Command', 2000, 5000)], () => { s.chat.push(text(result(JWR.runTests(s)))); }, 'Runs the tests'); };
  const fixTests = s => { if (noAgent(s)) return; run(s, [step('Thought', 200, 900), step('Read 2 files', 60, 200), step('Write File', 200, 600), step('Execute Command', 2000, 5000)], () => { const did = JWR.repair(s); const r = JWR.runTests(s); s.chat.push(text(`${did.length ? `Done:\n\n${list(did)}` : r.failed ? 'I found nothing that I can correct for you.' : 'There was nothing to correct.'}\n\n${result(r)}`)); }, 'Corrects the failing tests'); };
  // a scenario that the learner changed keeps its text
  const scenarios = (s, t) => {
    if (!free(s)) return; s.chat.push(user(t || 'Generate evaluation scenarios')); if (noAgent(s)) return;
    const ag = JWR.agentOf(s); run(s, [skill('evaluation-scenarios'), reads(JWR.file(s)), step('Thought', 200, 900), ...JWR.makeScenarios(s).slice(0, 4).map(q => writes(`${JWR.dir(ag)}${q.id}.yaml`))], () => {
      const old = JWR.scenarios(s).slice(); const kept = []; const l = JWR.makeScenarios(s); l.forEach(q => { const o = old.find(x => x.id === q.id); if (o && JWR.yamlOf(o) !== JWR.yamlOf(q)) kept.push(o.id); else JWR.putScenario(s, q); }); const zero = l.map(q => (JWR.ZERO.exec(q.input) || [])[0]).find(Boolean);
      s.chat.push(text(`The agent has ${plural(JWR.scenarios(s).length, 'evaluation scenario')} now, in \`${JWR.dir(JWR.agentOf(s))}\`.${kept.length ? ` I kept what you changed in ${kept.map(k => `\`${k}\``).join(', ')}.` : ''}${zero ? `\n\n**Some of them have placeholder values** such as \`${zero}\`. Replace these with real data of your system. As long as they are there, the scenarios fail.` : ''}\n\nThen deploy the solution and run the scenarios under **Manage** › **Monitoring & Analytics** › **Evaluations**.`)); emit('jw-eval', { sol: s.name, prof: s.prof, type: s.type, n: l.length });
    }, 'Writes evaluation scenarios');
  };
  const send = (s, raw) => {
    const t = String(raw || '').trim(); if (!t || !free(s)) return; const qi = s.qa.findIndex(q => !q.a); const help = /\?\s*$/.test(t) && !/^(?:can|could|would) you\b/i.test(t) && HELP.find(([re]) => re.test(t));
    // a question of the learner between the questions of Joule: the open question comes again after the answer
    if (qi >= 0 && (s.phase < 1 || s.qa[qi].who)) { if (!help) { answer(s, qi, t, []); return; } s.chat = s.chat.filter(m => !(m.k === 'q' && m.qi === qi)); s.chat.push(user(t)); run(s, [step('Thought', 200, 900), text(help[1]), { k: 'q', qi }], null, ''); return; }
    if (s.ask) { if (YES.test(t)) confirm(s, t); else if (help) reply(s, t, help[1]); else change(s, t); return; } const built = s.phase >= 5; const asks = /\?\s*$|^(?:what|why|how|which|who|when|where|is|are|does|do|can|could)\b/i.test(t) && !(built && mailsIn(t).length);
    // "go on" is the next step, also after a stop
    if (!built && s.phase >= 1 && YES.test(t) && s.type !== 'Data Product') { if (s.quick) s.chat.push(user(t)); (s.phase === 1 ? createReq : s.phase === 2 ? createSpec : build)(s, t); commit(); return; }
    if (/\b(?:create|build|generate|write)\b[^.]*\b(?:requirements?|prd)\b/i.test(t) && !asks) { if (s.phase === 1) createReq(s, t); else reply(s, t, s.phase < 1 ? 'The intent comes first.' : 'The requirements are written already. Tell me what should change.'); return; }
    if (/execute\s+specification|\b(?:build|generate|implement)\b[^.]*\bsolution\b|^(?:build|implement)(?: it)?[.!]?$/i.test(t) && !asks) { if (s.phase === 3) build(s, t); else reply(s, t, built ? 'The solution is built already. Tell me what should change.' : status(s)); return; }
    if (/\b(?:create|build|generate|write)\b[^.]*\bspecifications?\b/i.test(t) && !asks) { if (s.phase === 2) createSpec(s, t); else reply(s, t, s.phase < 2 ? 'The requirements come first.' : 'The specification is written already. Tell me what should change.'); return; }
    if (s.phase < 1) { s.chat.push(user(t)); if (!goOn(s)) s.chat.push(text(status(s))); commit(); return; }
    if (s.type === 'Data Product' && JW._.dpChat(s, t)) return;
    if (built && /\bundeploy\b/i.test(t) && !asks) { if (s.status === 'Deployed') JW.undeployDlg(s); else reply(s, t, 'This solution is not deployed.'); return; }
    if (built && /\b(?:re)?deploy\b/i.test(t) && !asks) { JWL.deploy(s, 'Development', { say: t }); commit(); return; }
    if (built && JWE.chat(s, t)) return;
    if (built && /\b(?:fix|correct|repair)\b[^.]*\btests?\b|\btests?\b[^.]*\b(?:fix|correct|repair)\b/i.test(t) && !/^(?:why|what|how)\b/i.test(t)) { s.chat.push(user(t)); fixTests(s); return; }
    if (built && asks && /\btests?\b/i.test(t) && /\bfail|\bwhy\b|\bwrong\b/i.test(t) && s.report) { reply(s, t, s.report.failed ? `These tests failed:\n\n${list(failed(s.report).map(([n, e]) => `\`${n}\`: ${e}`))}` : 'All tests passed in the last run.'); return; }
    if (/\bwhy\b|what(?:'s| is) wrong|\bfix\b|\berrors?\b.*\?/i.test(t) && built && !mailsIn(t).length) { reply(s, t, why(s)); return; }
    if (/\bstatus\b|what(?:'s| is) (?:open|missing|next)|\bcheck (?:the|my) solution\b/i.test(t)) { reply(s, t, status(s)); return; }
    if (built && /\b(?:run|execute|start|repeat)\b[^.]*\btests?\b|^test\b/i.test(t) && !asks) { s.chat.push(user(t)); test(s); return; }
    if (built && /\b(?:generate|create|write)\b[^.]*\bscenarios?\b/i.test(t) && !asks) { scenarios(s, t); return; }
    if (asks && !/^(?:can|could) you\b/i.test(t)) { reply(s, t, explain(s, t)); return; }
    if (built) { s.chat.push(user(t)); let md = ''; run(s, [step('Thought', 200, 900), reads('intent.md', JWX.PRD), step('Update File', 200, 600)], () => { md = adapt(s, t); s.chat.push(text(md)); }, 'Changes the solution'); return; }
    // before the build: the documents follow the change
    const before = JWX.gaps(s); s.chat.push(user(t)); s.qa.push({ q: 'Your change:', a: t, own: 1 }); plan(s); const closed = before.filter(g => !JWX.gaps(s).includes(g));
    run(s, [step('Thought', 200, 900), reads('intent.md'), step('Update File', 200, 600)], () => { const docs = redo(s, t); if (s.phase >= 3) { Object.keys(s.files).filter(f => /^specification\//.test(f)).forEach(f => { delete s.files[f]; }); specs(s); docs.push('specification/'); } s.chat.push(text(`I updated ${docs.map(d => `\`${d}\``).join(', ')}.${closed.length ? ` This was open and is clear now: ${closed.join(' and ')}.` : ''} The solution will have ${JWX.summary(s)}.`)); }, 'Updates the documents');
  };

  /* ---------- an asset that is added to a solution later: it has its own intent, name and profile ---------- */
  const addPart = (s, v) => {
    const all = `${v.intent} ${v.name}`; const p = { type: v.type, name: v.name.trim(), intent: v.intent.trim(), prof: JWY.profOf(v.type, all), qa: [], base: v.type === 'Agent Extension' ? v.base || (D.AGENTS.find(a => all.toLowerCase().includes(a.name.toLowerCase().replace(/ agent$/, ''))) || { name: '' }).name : '' };
    const make = () => JWX.assets(Object.assign({}, s, p, { parts: [], assets: [] })) || []; const first = p.name; let k = 2; while (make().some(a => a.kind !== 'MCP Server' && s.assets.some(q => q.name === a.name))) { p.name = `${first} ${k}`; k += 1; }
    const now1 = s.assets.map(a => a.name); s.parts = s.parts || []; const i = s.parts.push(p) - 1; const add = make().filter(a => !now1.includes(a.name)).map(a => (a.kind === 'MCP Server' ? a : Object.assign(a, { part: i }))); s.assets.push(...add); if (p.type === 'Agent Extension') { s.base = p.base; if (p.base) emit('jw-ext', { sol: s.name, base: p.base, what: 'base' }); }
    s.chat.push(user(`${p.intent}${/[.!?]$/.test(p.intent) ? '' : '.'} ${KIND[p.type] || ''} Add it to this solution.`));
    run(s, [step('Thought', 200, 900), skill(guide(p)), reads('intent.md', JWX.PRD), ...add.slice(0, 5).map(a => writes(`assets/${JWF.dirOf(s, a)}/asset.yaml`))], () => {
      const docs = redo(s, p.intent); if (s.phase >= 3) { Object.keys(s.files).filter(f => /^specification\//.test(f)).forEach(f => { if (!(s.hand || {})[f]) delete s.files[f]; }); const f = JWX.specFiles(s); Object.keys(f).forEach(q => { if (s.files[q] === undefined) { s.files[q] = f[q]; if (JWX.isDoc(q)) JWX.keep(s, q); } }); docs.push('specification/'); }
      complete(s);
      const names2 = add.map(a => a.name); const l = s.phase >= 5 ? JWL.check(s).filter(q => names2.includes(q.asset)) : []; const err = l.filter(q => q.level === 'error');
      s.chat.push(text(`${s.phase >= 5 ? 'The solution has' : 'The solution will also have'} ${plural(add.length, 'new asset')}:\n\n${list(add.map(a => `\`${a.name}\` (${KIND2(a.kind)}): ${JWX.taskOf(s, a)}`))}\n\nI updated ${docs.map(d => `\`${d}\``).join(', ')}.${l.length ? `\n\n**${err.length ? 'Still missing before you can deploy' : 'Please check'}**\n${list(l.map(q => `**${JWL.where(q)}**: ${q.text}`))}` : s.status === 'Deployed' ? '\n\nDeploy again: the running version does not have the new assets yet.' : ''}`)); emit('jw-part', { sol: s.name, type: p.type, name: p.name, assets: names2 }); if (s.phase >= 5 && add.length) open(s, `solution/${encodeURIComponent(add[0].name)}`);
    }, 'Adds it to the solution');
  };
  const KIND2 = k => ({ 'n8n Workflow': 'n8n workflow', 'Agent Extension': 'agent extension', 'AI Agent': 'agent', 'Agent Skill': 'agent skill', 'Custom Data Fields': 'data extension' }[k] || k);

  // the chat of a solution that was finished before the learner opens it
  const story = s => [...opening(s), text(found(s)), ...s.qa.flatMap((q, i) => (q.own ? [] : [{ k: 'q', qi: i }])), text(JWX.intentSummary(s)), user('confirm'), writes('intent.md'), text('`intent.md` is written.'), skill('product-requirements'), writes(JWX.PRD), text(`\`${JWX.PRD}\` is written.`), skill('technical-specification'), writes('specification/specification.md'), skill('setup-solution'), ...s.assets.slice(0, 5).map(a => writes(`assets/${JWF.dirOf(s, a)}/asset.yaml`)), text(JWX.doneMd(s))];
  return { OTHER, SKILLS, start, answer, ask, confirm, change, send, stop, goOn, recover, createReq, createSpec, build, test, scenarios, addPart, modelsIn, adapt, sign, status, explain, why, hint, story, write: APPLY, questions, prompt };
})();
