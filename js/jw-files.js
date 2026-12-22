/* Joule Studio: documents and files of a solution in today's form.
   plan() reads from the intent of an extension what it needs: instructions, MCP servers, hooks. The documents intent.md,
   product-requirements-document.md and specification/ are written from the plan or from the profile of the solution.
   Files that the learner edits (solution.yaml, extension.yaml, translation.json, n8n JSON) change the solution. */
'use strict';
window.JWX = (function () {
  const D = JWD; const N = N8N; const PRD = 'product-requirements-document.md'; const TASKS = 'sap.afc:apiResource:TaskProviderV2:v1';
  const prof = s => D.P[s.prof] || D.P.gen; const lower = t => (/^[A-Z][A-Z\d/]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)); const upper = t => t.charAt(0).toUpperCase() + t.slice(1); const end = t => t.trim().replace(/[.\s]+$/, '') + '.';
  const answers = s => (s.qa || []).filter(q => q.a); const textOf = JWW.textOf;
  const agentOf = s => D.AGENTS.find(a => a.name === s.base) || null; const ordOf = a => (a ? a.ord : 'sap.agt:agent:not-selected:v1');
  const said = t => t.split(/(?<=[.!?])\s+|\n+/).map(q => q.trim()).filter(Boolean); const cell = v => String(v || '—').replace(/\|/g, '/').replace(/\n+/g, ' ');
  const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map(r => `| ${r.map(cell).join(' | ')} |`).join('\n')}`; const list = l => l.map(q => `- ${q}`).join('\n');

  /* ---------- what an extension needs ---------- */
  const RULE = /\balways\b|\bnever\b|\bdisclaimer\b|\b(?:start|begin|end|finish|close)s? (?:every|each|all|any|the|its) (?:answers?|responses?|repl)|\b(?:answers?|respond|reply) in \w/i;
  const plan = s => {
    const t = textOf(s).replace(/\b(?:no|without|not|never)\b[^.,;\n]{0,24}\b(?:report|summary|hook|mcp|approval)\w*/gi, ' '); const a = agentOf(s); const can = k => !a || a.ext.includes(k);
    const pre = can('Pre-Hook') && /\bpre-?hooks?\b|\bbefore\b[^.\n]{0,70}\b(?:process|creat|post|agent|answer|start|run)|\bapprov\w*\b[^.\n]{0,90}\bbefore\b|\bpause and ask\b|\bapproval gate\b/i.test(t);
    const post = can('Post-Hook') && /\bpost-?hooks?\b|\bafter (?:the agent|each|every|it has|creating|creation|posting|the (?:answer|response|entry|proposal))\b|\bhtml\b|\bsummary (?:report|file)\b|\breport\b/i.test(t);
    const check = /\bmcp\b|universal journal|historical|earlier postings|posting patterns?/i.test(t); const m = /\binstructions?\b[^:\n]{0,80}:\s*([\s\S]+)/i.exec(s.intent);
    const rules = said(s.intent).filter(q => RULE.test(q) && !/\bapprov|\bhook\b/i.test(q)); const instr = m ? m[1].trim() : pre || post || check ? (check && s.base === 'Journal Entry Agent' ? CHECK : rules.join(' ')) : s.intent.trim();
    return { pre, post, check: check && can('MCP Server'), instr: can('Instruction') ? instr : '' };
  };
  // the rules for a check against earlier postings, when the intent asks for one
  const CHECK = ['Check of journal entry proposals against earlier postings:', '1. Look for earlier postings with the same company code, G/L account and cost center. Use the tools of the MCP servers.', '2. Give each line one of these tags: Commonly Used (3 or more earlier postings), Rare Pattern (1 or 2), No Historical Match (none).', '3. Point out every line that is not Commonly Used, and say why.', '4. Never change amounts, accounts or cost centers on your own.'].join('\n');
  const stem = s => slug(s.name).replace(/-(?:agent-)?extension$/, '').replace(/-agent$/, '') || slug(s.name); const JE = 'Journal Entry Agent';
  // the assets of a solution. draft: which workflow Joule writes for it
  const assets = s => {
    const p = prof(s); const b = stem(s); const l = []; const flow = (name, draft) => l.push({ name, kind: 'n8n Workflow', draft });
    if (s.type === 'n8n Workflow') flow(p.assetName || `${b.replace(/-workflow$/, '').slice(0, 40)}-workflow`);
    else if (s.type === 'Agent Extension') {
      const q = plan(s); const t = textOf(s); if (q.pre) { if (s.base === JE && /approv|limit|exceed|above|over/i.test(t)) flow(/-approval$/.test(b) ? `${b}-gate` : `${b}-approval-gate`, 'gate'); else flow(`${b}-pre-hook`, 'before'); }
      if (q.post) { if (s.base === 'AP Invoice Agent') flow(`${b}-post-hook`, 'ap'); else if (s.base === JE && /report|summary|html|pattern|histor|earlier/i.test(t)) flow(`${b.replace(/-approval$/, '')}-validation-report`, 'report'); else flow(`${b}-post-hook`, 'after'); } l.push({ name: `${b}-agent-extension`, kind: 'Agent Extension' });
    } else return null;
    const sv = JWW.serversFor(Object.assign({}, s, { assets: l })); if (s.type === 'Agent Extension' && plan(s).check && !sv.length) sv.push('sap-s4-journalentryitembasic-srv-mcp-server'); sv.forEach(n => l.push({ name: n, kind: 'MCP Server' })); return l;
  };
  // hooks, MCP servers and the instruction of a new extension
  const wire = s => {
    const e = s.ext = Object.assign({ instr: '', mcp: [], pre: [], post: [] }, s.ext); const q = plan(s); if (!e.instr) e.instr = q.instr; const flows = s.assets.filter(a => a.kind === 'n8n Workflow');
    if (!e.pre.length && !e.post.length) flows.forEach(a => { const before = /^(gate|before)$/.test(a.draft); (before ? e.pre : e.post).push({ name: a.name, wf: a.name, fail: before ? 'FAIL' : 'CONTINUE', to: 60 }); });
    s.assets.filter(a => a.kind === 'MCP Server').forEach(a => { const v = JWB.server(a.name); if (v && !e.mcp.includes(v.title)) e.mcp.push(v.title); });
  };
  // open points: Joule notes them in the workflow, the documents repeat them
  const gaps = s => [...new Set(JWF.list(s).flatMap(n => JWW.draft(s, n).nodes.filter(q => N.def(q.type).note).flatMap(q => (/\*\*Open, because[^\n]*\*\*\n([\s\S]*)/.exec(q.parameters.content || '') || ['', ''])[1].split('\n').filter(l => /^- /.test(l)).map(l => l.slice(2)))))];

  /* ---------- requirements: from the plan of an extension, the steps of a workflow or the goals of the profile ---------- */
  const steps = (s, name) => { const wf = (s.flows || {})[name] || JWW.draft(s, name); return JWW.names(wf).map(n => N.node(wf, n)); };
  const kind = n => { const d = N.def(n.type); return d.label || d.name; };
  const limit = s => { const m = JWW.limitOf(s); return m ? `${fmtNum(m.v, m.v % 1 ? 2 : 0)} ${m.c}` : 'the limit'; };
  const reqs = s => {
    const p = prof(s); const open = gaps(s); const no = q => open.some(o => q.test(o)); const l = [];
    if (s.type === 'Agent Extension') {
      const has = d => s.assets.find(a => a.draft === d); const e = plan(s); const ag = s.base || 'agent';
      if (has('gate')) l.push({ t: `Approval above ${limit(s)}`, need: 'A large journal entry is created without a second pair of eyes.', who: 'As the person who answers for the books', want: `I decide about every journal entry above ${limit(s)} before the agent creates it`, ok: ['An entry above the limit waits until a person has decided', 'After an approval the agent goes on with the same entry', no(/rejection/) ? 'Open: what happens after a rejection' : 'After a rejection nothing is created, and the user reads why', 'An entry up to the limit passes without a task'], prio: 'must', asset: `${ag} (Pre-Hook), SAP-managed n8n, SAP Task Center`, hook: TASKS, note: 'The agent waits for the answer of the workflow' });
      if (has('before')) l.push({ t: 'Check before the agent starts', need: 'The agent works on every message, also on messages that it should not get.', who: 'As the owner of the process', want: 'I check each message before the agent reads it', ok: ['The workflow gets every message first', 'A message that fails the check does not reach the agent', 'The user reads why the agent stopped'], prio: 'must', asset: `${ag} (Pre-Hook), SAP-managed n8n`, note: 'The rule stands in one Code node' });
      if (has('report')) l.push({ t: 'Check against earlier postings', need: 'Unusual combinations of account and cost center are found late, in the closing.', who: 'As an accountant', want: 'I see for each line how often the same combination was posted before', ok: ['Each line has one of the tags Commonly Used, Rare Pattern or No Historical Match', 'The report stands below the answer of the agent', 'If the report fails, the user still gets the answer'], prio: 'high', asset: `${ag} (Post-Hook), SAP-managed n8n`, api: 'API_JOURNALENTRYITEMBASIC_SRV', note: 'Reads only, changes nothing' });
      if (has('ap')) l.push({ t: 'Task for invoices without a match', need: 'An invoice that cannot be matched needs a person, and nobody is told.', who: 'As a member of the accounts payable team', want: 'I get a task for every invoice that the agent could not match', ok: ['The task has the invoice, the supplier and the reason', 'An invoice with a match creates no task'], prio: 'must', asset: `${ag} (Post-Hook), SAP-managed n8n, SAP Task Center`, hook: TASKS, note: 'Runs after the answer of the agent' });
      if (has('after')) l.push({ t: 'Action after the answer', need: 'What follows on the answer of the agent is done by hand.', who: 'As a user of the agent', want: 'the next step starts by itself after the answer', ok: ['The workflow gets the answer and its data', 'If the workflow fails, the user still gets the answer'], prio: 'must', asset: `${ag} (Post-Hook), SAP-managed n8n`, note: 'Runs after the answer of the agent' });
      if (e.check && !has('report')) l.push({ t: 'Data for the check', need: 'The agent does not know what was posted before.', who: 'As an accountant', want: 'the agent looks at earlier postings', ok: ['The agent reads the Universal Journal through an MCP server'], prio: 'high', asset: `${ag} (MCP Servers)`, api: 'API_JOURNALENTRYITEMBASIC_SRV', note: 'Reads only' });
      if (e.instr) l.push({ t: 'Company rules in every answer', need: `The ${ag} works the same way for every customer.`, who: 'As a user of the agent', want: 'every answer follows the rules of my company', ok: [`The answers follow the instruction: “${cell(said(e.instr)[0]).slice(0, 130)}”`, 'Amounts and results of the agent do not change'], prio: l.length ? 'high' : 'must', asset: `${ag} (Instruction)`, note: 'No API and no tool needed' });
      return l;
    }
    if (s.prof === 'gen' && s.type === 'n8n Workflow') return steps(s, JWF.list(s)[0]).filter(n => !/webhook|respondToWebhook|\.set$|stickyNote/i.test(n.type)).slice(0, 6).map((n, i) => ({ t: n.name, need: 'People do this step by hand today.', who: 'As the owner of the process', want: `the workflow does the step “${n.name}” by itself`, ok: [`The node ${n.name} (${kind(n)}) runs for each request`, 'The caller always gets an answer'], prio: i < 3 ? 'must' : 'high', asset: kind(n), note: '' }));
    return (p.goals || []).map((g, i) => ({ t: g[0], need: i ? '' : p.problem, who: i ? 'As a specialist' : 'As a business user', want: `I need ${lower(g[1]).replace(/\.$/, '')}`, ok: [end(g[1]).slice(0, -1)], prio: i < 3 ? 'must' : i < 5 ? 'high' : 'nice', asset: '', note: '' }));
  };
  const fits = s => {
    if (s.type !== 'Agent Extension' && !(s.prof === 'gen' && s.type === 'n8n Workflow')) return (prof(s).fit || []).map(r => [r[0], r[1], r[2], r[3], r[4], r[5], '', r[6], r[7] || (r[6] === 'Yes' ? 'Built in this solution' : '')]);
    const sv = s.assets.filter(a => a.kind === 'MCP Server').map(a => JWB.server(a.name)).filter(Boolean); return reqs(s).map(r => { const v = r.api && sv.find(q => q.api.ord.includes(r.api)); return [r.t, r.asset, v ? v.api.ord : '', v ? JWF.ord(s, v.name) : '', v ? v.ver : '', r.hook || '', '', 'No', r.note]; });
  };

  /* ---------- the documents ---------- */
  const tree = (node, pad = '', last = true, top = true) => { const [name, kids] = Array.isArray(node) ? node : [node, []]; const mine = top ? name : `${pad}${last ? '└── ' : '├── '}${name}`; const next = top ? '' : `${pad}${last ? '    ' : '│   '}`; return [mine, ...(kids || []).map((k, i) => tree(k, next, i === kids.length - 1, false))].join('\n'); };
  const CATEGORY = { 'Agent Extension': 'agent-extension', 'n8n Workflow': 'n8n-workflow', Agent: 'ai-agent', Application: 'btp-extension', 'Data Product': 'data-product', 'Agent Skill': 'agent-skill', 'Custom Data Fields': 'data-extension' };
  const titleOf = s => { const p = prof(s); return s.type === 'Agent Extension' || !p.title || s.prof === 'gen' ? s.name : p.title; };
  const challenge = s => { const p = prof(s); return s.prof !== 'gen' ? p.problem : s.type === 'Agent Extension' ? `${reqs(s).map(r => r.need).filter(Boolean).slice(0, 2).join(' ')} The solution adds what is missing, and the agent of SAP stays as it is.` : `People do this by hand today: ${lower(said(s.intent)[0] || s.intent)}`; };
  const summary = s => {
    const c = {}; s.assets.forEach(a => { c[a.kind] = (c[a.kind] || 0) + 1; }); const w = { 'n8n Workflow': 'n8n workflow', 'Agent Extension': 'agent extension', 'MCP Server': 'MCP server', 'AI Agent': 'AI agent', 'BTP Extension (CAP + React)': 'application', 'Data Product': 'data product', 'Agent Skill': 'agent skill', 'Custom Data Fields': 'data extension' };
    return Object.entries(c).map(([k, n]) => plural(n, w[k] || k)).join(', ').replace(/, ([^,]+)$/, ' and $1');
  };
  const solution = s => {
    if (s.type === 'Agent Extension') { const e = plan(s); const l = [e.instr ? 'an instruction' : '', s.assets.some(a => /^(gate|before)$/.test(a.draft)) ? 'a pre-hook that runs before the agent' : '', s.assets.some(a => a.kind === 'n8n Workflow' && !/^(gate|before)$/.test(a.draft)) ? 'a post-hook that runs after the agent' : '', s.assets.some(a => a.kind === 'MCP Server') ? 'MCP servers that read SAP S/4HANA' : ''].filter(Boolean); return `Extend the ${s.base || 'agent'} (\`${ordOf(agentOf(s))}\`) with ${l.join(', ').replace(/, ([^,]+)$/, ' and $1')}. The agent itself is not changed.`; }
    const p = prof(s); if (p.solDesc) return p.solDesc; if (s.type === 'n8n Workflow') return `An n8n workflow with a webhook: ${steps(s, JWF.list(s)[0]).map(n => n.name).join(' → ')}.`; return `${upper(CATEGORY[s.type] || 'solution')} on SAP BTP for: ${lower(end(s.intent))}`;
  };
  const metrics = s => {
    const p = prof(s); const goal = (answers(s).find(q => /Business Goals/i.test(q.q)) || {}).a; const E2E = `${(p.proc || ['Record to Report'])[0]}`;
    if (goal) return goal.split(/,\s+(?=[A-Z])/).map(g => [g, '', (/\d[\d.,]*\s*%/.exec(g) || ['as agreed'])[0], '', E2E, 'user']);
    return reqs(s).slice(0, 4).map((r, i) => [r.t, '0%', '100%', i ? '' : 'with the first release', E2E, 'analysis']);
  };
  const intentMd = s => {
    const p = prof(s); const open = gaps(s); const sv = s.assets.filter(a => a.kind === 'MCP Server').map(a => JWB.server(a.name)).filter(Boolean); const a = agentOf(s); const ans = answers(s);
    const key = [...(s.type === 'Agent Extension' ? [a ? `The ${a.name} (\`${a.ord}\`, version ${a.ver}) offers these extension points: ${a.ext.join(', ')}.` : 'No agent is selected yet.'] : []), ...(sv.length ? [`${plural(sv.length, 'MCP server')} needed: ${sv.map(v => `\`${v.name}\``).join(', ')}.`] : ['No MCP server is needed.']), ...(JWF.list(s).length ? [`${plural(JWF.list(s).length, 'n8n workflow')} needed. ${s.type === 'Agent Extension' ? 'Hooks are a limited preview: ask your administrator whether they are switched on in your landscape.' : 'It starts through a webhook.'}`] : s.type === 'Agent Extension' ? ['No n8n workflow is needed.'] : []), ...ans.map(q => `${q.q} **${cell(q.a)}**`), ...open.map(o => `**Open:** the intent does not say ${o}.`)];
    const proc = p.proc || ['Record to Report', []]; return [`# ${titleOf(s)}`, `## Business challenge\n${challenge(s)}`, `## Business Goals & Success Criteria\n${table(['Metric', 'Baseline', 'Target', 'Timeline', 'Process / Capability', 'Source'], metrics(s))}`,
      `## Business Architecture (RBA)\n### End-to-End Process\n${proc[0]}\n\n### Process Hierarchy\n\`\`\`\n${tree(proc)}\n\`\`\`\n\n### Summary\n${s.prof === 'gen' ? `${s.name} belongs to the end-to-end process ${proc[0]}.` : p.context}`,
      `## Fit Gap Analysis\n${table(['Requirement (business)', 'Standard asset(s) found', 'API ORD ID', 'MCP Server ORD ID', 'MCP Server Version', 'Webhook API ORD ID', 'Data Product ORD ID', 'Gap?', 'Notes / assumptions'], fits(s))}\n\n### Key findings\n${list(key)}`,
      `## Recommendations\n### ${titleOf(s)}\n**Executive Summary**\n\n${s.type === 'Agent Extension' ? `Extend the ${s.base || 'agent'} instead of building a new agent: ${summary(s)}.` : `Build ${summary(s)}.`}\n\n**Recommended Solution**\n\n${solution(s)}\n\n**Recommended solution category**\n\n${CATEGORY[s.type] || 'btp-extension'}\n\n**Intent fit**\n\n${fitOf(s)}%`].join('\n\n') + '\n';
  };
  const fitOf = s => Math.max(60, (s.prof === 'gen' ? 95 : prof(s).fitPct || 90) - 5 * gaps(s).length);
  // nodes of all workflows that a person decides, and nodes that change data in SAP S/4HANA
  const people = s => JWF.list(s).flatMap(n => steps(s, n)).filter(n => n.type === 'CUSTOM.sapTaskCenter');
  const writers = s => JWF.list(s).flatMap(n => steps(s, n)).filter(n => n.type === 'CUSTOM.sapMcpClient' && ((JWB.server(n.parameters.mcpServer) || { tools: [] }).tools.find(t => t.name === n.parameters.tool) || {}).write);
  const owner = s => prof(s).owner || 'Process owner';
  // [name, what the person does, what changes]
  const personas = s => {
    const wait = people(s).length > 0; const ap = ['Approver', 'decides when an amount or a case needs a person', 'gets a task in SAP Task Center and in Joule Work with all facts, and decides there']; const own = [owner(s), 'answers for the result', 'sees every run and what the solution did in it'];
    return s.type === 'Agent Extension' ? [[`User of the ${s.base || 'agent'}`, 'works with the agent in Joule', 'works as before and sees what the company added'], ...(wait ? [ap] : []), own] : [['Requester', 'sends a request and waits for the result', 'gets a clear answer without manual steps'], ...(wait ? [ap] : []), own];
  };
  const milestones = s => { const l = reqs(s).slice(0, 3); return [['M1 Request received', 'the request is logged with its user', 'a request has no user or no text'], ...l.map((r, i) => [`M${i + 2} ${r.t}`, lower(r.ok[0]), 'the step ends with an error or without a result']), [`M${l.length + 2} Answer sent`, 'the caller has an answer', 'the caller waits longer than the timeout']]; };
  const nonGoals = s => [s.type === 'Agent Extension' ? `Changes to the ${s.base || 'agent'} itself` : 'Changes to standard content of SAP', 'Use of productive data in the development environment'];
  const risks = s => {
    const ext = s.type === 'Agent Extension'; const sv = s.assets.filter(a => a.kind === 'MCP Server');
    return [...gaps(s).map(o => `**Open point:** the intent does not say ${o}. The workflow keeps this place empty.`), ...(ext ? ['**Risk:** an extension applies to everybody who uses the agent.', `**Dependency:** the ${s.base || 'agent'} has no other extension.`] : JWF.list(s).length ? ['**Dependency:** the caller knows the webhook of the workflow.'] : []), ...(sv.length ? [`**Dependency:** the MCP ${sv.length > 1 ? 'servers' : 'server'} ${sv.map(a => `\`${a.name}\``).join(', ')} and a formation with SAP S/4HANA.`] : []), '**Assumption:** amounts and dates come in the format of the examples.'];
  };
  const prdMd = s => {
    const p = prof(s); const R = reqs(s); const ext = s.type === 'Agent Extension'; const flows = JWF.list(s); const wait = people(s); const write = writers(s); const M = milestones(s); const before = s.assets.some(a => /^(gate|before)$/.test(a.draft));
    const one = r => { const i = R.indexOf(r); return `#### R${String(i + 1).padStart(2, '0')}: ${r.t}\n${r.need ? `**Problem to solve:** ${r.need}\n\n` : ''}**User story:** ${r.who}, ${r.want}.\n\n**Acceptance criteria:**\n${list(r.ok)}\n\n**Maps to objective:** ${Math.min(i + 1, 3)}\n\n**Priority rank:** ${i + 1}`; };
    const group = (k, name) => { const l = R.filter(r => r.prio === k); return l.length ? `### ${name}\n${l.map(one).join('\n\n')}` : ''; }; const [first, second, ...others] = personas(s); const who = ([n, does, gets]) => `${n === owner(s) ? `**${n}** ${does}.` : `This person ${does}.`} With this solution the person ${gets}.`;
    const alone = flows.length ? flows.flatMap(n => steps(s, n)).filter(n => !wait.includes(n) && !write.includes(n)).slice(0, 6).map(n => n.name).join(', ') : ext ? 'follows the instruction' : (p.tools || []).map(q => q[1]).join(', ') || 'reads and answers';
    return ['# Product Requirements Document (PRD)', `**Title:** ${titleOf(s)}\n**Date:** ${now().slice(0, 10)}\n**Owner:** ${owner(s)}\n**Solution Category:** ${KINDS[s.type] || s.type}`,
      `## Product Purpose & Value Proposition\n**Elevator Pitch:** ${solution(s)}\n\n**Business Need:** ${challenge(s)}\n\n**Expected Value:** ${metrics(s).map(m => `${m[0]}: ${m[2]}`).join('; ')}.\n\n**Product Objectives (Prioritized):**\n${R.slice(0, 3).map((r, i) => `${i + 1}. ${r.t}`).join('\n')}`,
      `## Business Metrics\n${table(['Metric', 'Baseline', 'Target', 'Timeline', 'Process / Capability', 'Source'], metrics(s))}`,
      `## User Profiles & Personas\n### Primary Persona: ${first[0]}\n${who(first)}\n\n### Secondary Persona: ${second[0]}\n${who(second)}${others.length ? `\n\n### Other User Types\n${list(others.map(q => `**${q[0]}:** ${q[1]}`))}` : ''}`,
      `## Goals and Non-Goals\n### Goals (In Scope)\n${list(R.map(r => r.t))}\n\n### Non-Goals (Out of Scope)\n${list(nonGoals(s))}`, `## Requirements\n${[group('must', 'Must-Have'), group('high', 'High-Want'), group('nice', 'Nice-to-Have')].filter(Boolean).join('\n\n')}`,
      `## Product Principles\n${list([ext ? 'The agent of SAP stays unchanged. The extension can be taken away at any time.' : 'One request, one clear result.', 'Rules decide. Models only read and write texts.', 'No change in SAP S/4HANA without a trace.'])}`, `## Business Context\n${s.prof === 'gen' ? `End-to-end process: ${(p.proc || ['Record to Report'])[0]}.` : p.context}`,
      `## Non-Functional Requirements\n${list([before ? 'When nobody has to decide, the pre-hook answers within seconds, because the user waits for it' : 'An answer without a person takes less than 10 seconds', 'The solution uses the authorizations of the person who asks', 'Every run can be found later with its input and its result', 'The same input gives the same decision'])}`,
      `## Solution Architecture\n${table(['Asset', 'Type', 'Task'], s.assets.map(a => [`\`${a.name}\``, JWL.typeOf(a.kind), taskOf(s, a)]))}\n\n### Agent Extensibility & Instrumentation\n${list([ext ? 'More rules can be added to the instruction without a new workflow' : 'New sources can be added as MCP servers', `The milestones M1 to M${M.length} are written to the log`])}\n\n### Automation & Agent Behaviour\n${list([`**Works alone:** ${alone}`, `**A person decides:** ${wait.length ? wait.map(n => n.name).join(', ') : 'nothing in this solution'}`, `**Writes to SAP S/4HANA:** ${write.length ? write.map(n => `${n.name} (\`${n.parameters.tool}\`)`).join(', ') : ext && s.base === JE ? 'only the proposal of the agent' : 'nothing'}`])}`,
      `## Milestones\n${table(['Milestone', 'Achieved when', 'Missed when'], M)}`, `## Risks, Assumptions, and Dependencies\n${list(risks(s))}`].join('\n\n') + '\n';
  };

  /* ---------- summaries in the chat ---------- */
  const KINDS = { Agent: 'AI Agent', 'Agent Extension': 'Agent Extension', 'n8n Workflow': 'n8n Workflow', Application: 'BTP Extension', 'Data Product': 'Data Product' };
  const missing = s => { const o = gaps(s); return o.length ? `**Missing or unclear information:**\n${list(o.map(q => `the intent does not say ${q}`))}` : '**Missing or unclear information:** none'; };
  const intentSummary = s => { const p = prof(s); const proc = p.proc || ['Record to Report', []]; const down = []; let n = proc; while (Array.isArray(n) && (n[1] || []).length) { n = n[1][0]; down.push(Array.isArray(n) ? n[0] : n); } const sv = s.assets.filter(a => a.kind === 'MCP Server'); const a = agentOf(s);
    return ['This is what I have understood. Please check it before I go on.\n\n---\n\n**Intent Analysis Summary**', `**Business Challenge:** ${challenge(s)}`, `**Affected User Roles:** ${personas(s).map(q => q[0]).join(', ')}`, `**Business Goals & Success Criteria:**\n${table(['Metric', 'Baseline', 'Target', 'Timeline', 'Process / Capability', 'Source'], metrics(s))}`, `**Business Architecture (RBA):**\n${list([`End-to-End Process: ${proc[0]}`, ...(down.length ? [`Sub-process: ${down.slice(0, 2).join(' → ')}`] : [])])}`,
      `**Fit Gap Analysis – Key Findings:**\n${list([...(s.type === 'Agent Extension' && a ? [`The ${a.name} (\`${a.ord}\`) can be extended with ${a.ext.map(q => EXT[q]).join(', ')}`] : []), ...reqs(s).slice(0, 4).map(r => `${r.t}: ${r.asset || 'part of this solution'}`), sv.length ? `MCP servers: ${sv.map(q => `\`${q.name}\``).join(', ')}` : 'No MCP server is needed'])}`, missing(s), `**Recommended Solution:**\n${list([`Category: **${KINDS[s.type] || s.type}**`, `Approach: ${solution(s)}`, `Assets: ${summary(s)}`, `Intent Fit: **${fitOf(s)}%**`])}`, '---\n\nType **confirm** to go on, or tell me what I should change.'].join('\n\n'); };
  // Quick Create asks nothing: Joule says in short what it understood and goes on
  const quickMd = s => { const sv = s.assets.filter(a => a.kind === 'MCP Server'); const f = fits(s); const own = f.filter(r => r[7] === 'Yes').length; return ['**Quick Confirmation**', `**Challenge:** ${challenge(s)}`, `**Solution:** ${solution(s)}`, `**Fit gap:** ${own ? `standard assets cover ${f.length - own} of ${f.length} requirements, the solution builds the rest` : 'standard assets cover all requirements'}${sv.length ? `. MCP servers: ${sv.map(a => `\`${a.name}\``).join(', ')}` : ''}.`, missing(s), 'I write all documents now and build the solution.'].join('\n\n'); };
  const EXT = { Instruction: 'instructions', 'MCP Server': 'MCP servers', 'Pre-Hook': 'pre-hooks', 'Post-Hook': 'post-hooks' };
  const prdSummary = s => { const R = reqs(s); return ['This will be in the requirements document.\n\n---\n\n**Product Requirements Document Summary**', `**Solution Category:** ${KINDS[s.type] || s.type}`, `**Product Purpose & Value Proposition:** ${solution(s)}`, `**User Personas:**\n${list(personas(s).map(q => `${q[0]}: ${q[1]}`))}`, `**Key Requirements (Must-Have):**\n${list(R.filter(r => r.prio === 'must').map(r => r.t))}`, `**Solution Architecture:** ${summary(s)}`, `**Key Milestones:**\n${list(milestones(s).map(m => `${m[0]}: ${m[1]}`))}`, `**Scope Boundaries:**\n${list([`In scope: ${R.map(r => r.t).join(', ')}`, `Out of scope: ${nonGoals(s).map(lower).join(', ')}`])}`, missing(s), `---\n\nType **confirm** and I write \`${PRD}\`, or tell me what I should change.`].join('\n\n'); };
  const specSummary = s => `The specification is ready.\n\n---\n\n**Specification Summary**\n\n**${plural(s.assets.length, 'asset')}:**\n${list(s.assets.map(a => `\`${a.name}\` (${KIND2[a.kind] || a.kind}), ${plural(spec(s, a).reduce((n, q) => n + q[1].length, 0), 'task')}`))}\n\n---\n\nTo build the solution, choose **Generate Solution** or say **execute specification/specification.md**.`;
  const KIND2 = { 'AI Agent': 'AI Agent', 'BTP Extension (CAP + React)': 'BTP Extension' };
  // the last message of the build: what was created, and what is still open
  const doneMd = s => {
    const sv = s.assets.filter(a => a.kind === 'MCP Server').map(a => JWB.server(a.name)).filter(Boolean); const flows = s.assets.filter(a => a.kind === 'n8n Workflow'); const e = s.ext || {}; const hook = n => [...(e.pre || []).map(h => [h, 'BEFORE']), ...(e.post || []).map(h => [h, 'AFTER'])].find(([h]) => h.wf === n); const a = agentOf(s); const err = JWL.check(s).filter(p => p.level === 'error'); const warn = JWL.check(s).filter(p => p.level !== 'error');
    return ['The solution is built. This is what I created:\n\n---\n\n**Implementation Complete**', sv.length ? `**${plural(sv.length, 'MCP server')}**\n${table(['Asset', 'API', 'Tools'], sv.map(v => [`\`${v.name}\``, v.api.t, `${v.tools.length} (${v.tools.slice(0, 3).map(t => t.name).join(', ')}${v.tools.length > 3 ? ', …' : ''})`]))}` : '',
      flows.length ? `**${plural(flows.length, 'n8n workflow')}**\n${table(['Workflow', ...(s.type === 'Agent Extension' ? ['Hook type'] : []), 'Task'], flows.map(f => [`\`${f.name}\``, ...(s.type === 'Agent Extension' ? [(hook(f.name) || ['', '—'])[1]] : []), taskOf(s, f)]))}` : '',
      s.type === 'Agent Extension' ? `**1 agent extension** for \`${s.base || 'no agent'}${a ? ` v${a.ver}` : ''}\`\n${list([e.instr ? `**Instruction:** ${cell(said(e.instr)[0]).slice(0, 150)}` : '**Instruction:** none', `**MCP servers:** ${(e.mcp || []).join(', ') || 'none'}`, `**Hooks:** ${[...(e.pre || []).map(h => `${h.name} (BEFORE, on failure ${h.fail}, ${h.to} s)`), ...(e.post || []).map(h => `${h.name} (AFTER, on failure ${h.fail}, ${h.to} s)`)].join('; ') || 'none'}`])}` : '',
      err.length ? `**Before you can deploy**\n${list(err.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : '', warn.length ? `**Please check**\n${list(warn.map(p => `**${JWL.where(p)}**: ${p.text}`))}` : '', err.length ? 'Complete these points, then choose **Deploy**.' : 'The solution is ready. Choose **Deploy** or say **deploy the solution**.'].filter(Boolean).join('\n\n');
  };
  const taskOf = (s, a) => { const e = s.ext || {}; if (a.kind === 'n8n Workflow') return { gate: 'Asks a person for large entries before the agent goes on', before: 'Checks each message before the agent reads it', report: 'Compares the lines with earlier postings, writes a report', ap: 'Creates a task for an invoice without a match', after: 'Does the next step after the answer of the agent' }[a.draft] || `${steps(s, a.name).length} nodes, starts with ${(steps(s, a.name)[0] || {}).name || 'a webhook'}`; if (a.kind === 'Agent Extension') return `Connects ${[plan(s).instr || e.instr ? 'the instruction' : '', s.assets.some(q => q.kind === 'n8n Workflow') ? 'the hooks' : '', s.assets.some(q => q.kind === 'MCP Server') ? 'the MCP servers' : ''].filter(Boolean).join(', ') || 'the rules'} with the ${s.base || 'agent'}`; if (a.kind === 'MCP Server') { const v = JWB.server(a.name); return v ? `${v.api.t}: ${plural(v.tools.length, 'tool')}` : ''; } if (a.kind === 'AI Agent') return `${plural((prof(s).tools || []).length, 'tool')}: ${(prof(s).tools || []).map(t => t[1]).join(', ')}`; return ''; };

  /* the specification of one asset: [[title, [tasks]]] */
  const GUIDE = { 'n8n Workflow': 'n8n-workflow', 'Agent Extension': 'agent-extension', 'MCP Server': 'mcp-server', 'AI Agent': 'agent' };
  const spec = (s, a) => {
    const r = `assets/${a.name}/`; const setup = more => ['Solution Setup', [`Create \`${r}asset.yaml\` with the type \`${JWL.typeOf(a.kind)}\``, `Add \`${r}asset.yaml\` to the assets in \`solution.yaml\``, ...more]];
    if (a.kind === 'n8n Workflow') { const l = steps(s, a.name); const v = s.assets.filter(q => q.kind === 'MCP Server'); return [setup([`Create \`${JWF.path(a.name)}\``, ...(v.length ? [`Read the tool schemas in \`specification/${a.name}/mcp-specs/\``] : [])]), ['Asset Implementation', [...l.map(n => `Add the node **${n.name}** (${kind(n)}${N.subtitle(n) ? `, ${N.subtitle(n)}` : ''})`), 'Connect the nodes and give every branch an answer', `Run the workflow with ${plural(JWW.samples(s, a.name).length, 'test message')}`]]]; }
    if (a.kind === 'Agent Extension') { const e = Object.assign({ instr: '', pre: [], post: [], mcp: [] }, s.ext); const q = plan(s); const pre = e.pre.length ? e.pre : s.assets.filter(x => /^(gate|before)$/.test(x.draft)).map(x => ({ name: x.name })); const post = e.post.length ? e.post : s.assets.filter(x => x.kind === 'n8n Workflow' && !/^(gate|before)$/.test(x.draft)).map(x => ({ name: x.name })); return [setup([`Create \`${r}extension.yaml\` for the agent \`${ordOf(agentOf(s))}\``]), ['Asset Implementation', [...(e.instr || q.instr ? [`Write the instruction: “${cell(said(e.instr || q.instr)[0]).slice(0, 140)}”`] : []), ...pre.map(h => `Register \`${h.name}\` as pre-hook: type \`BEFORE\`, can short-circuit, on failure \`${h.fail || 'FAIL'}\`, timeout ${h.to || 60} s`), ...post.map(h => `Register \`${h.name}\` as post-hook: type \`AFTER\`, on failure \`${h.fail || 'CONTINUE'}\`, timeout ${h.to || 60} s`), ...s.assets.filter(x => x.kind === 'MCP Server').map(x => `Add the tools of \`${x.name}\``), 'Validate the YAML files']]]; }
    if (a.kind === 'MCP Server') { const v = JWB.server(a.name); return [setup([`Copy the API specification of \`${v ? v.api.ord : a.name}\``]), ['Asset Implementation', [`Write \`${r}mcp-translation/translation.json\``, ...(v ? v.tools.map(t => `Keep the operation \`${t.path.split('?')[0]}\` as tool \`${t.name}\``) : [])]]]; }
    return JW._.specSections(a, s);
  };
  const specMd = (s, a) => { const g = GUIDE[a.kind] || 'btp-extension'; return `# Specification: ${a.name}\n\n> **Guidelines:** read [guidelines.md](../guidelines.md) and [guidelines-${g}.md](../guidelines-${g}.md) before you start with the tasks.\n\n${spec(s, a).map(([t, l]) => `## ${t}\n\n${l.map(q => `- [${s.phase >= 5 ? 'x' : ' '}] ${q}`).join('\n')}`).join('\n\n')}\n`; };
  const RULES = { 'n8n-workflow': ['Use only nodes that SAP-managed n8n offers.', 'A workflow with the option “Using Respond to Webhook Node” answers on every branch.', 'What the intent leaves open stays open and gets a note.'], 'agent-extension': ['Change nothing in the agent of SAP.', 'A pre-hook that protects something fails closed: on failure FAIL.', 'A post-hook does not block the answer: on failure CONTINUE.'], 'mcp-server': ['Keep only the operations that the solution needs.', 'Calls use the authorizations of the user (principal propagation).'], agent: ['The agent answers under /.well-known/agent.json (A2A).', 'Tools have typed inputs and a clear description.'], 'btp-extension': ['Use CAP for services and UI5 Web Components for the pages.'] };
  // writes the files of the specification
  const specFiles = s => {
    const f = { 'specification/guidelines.md': '# Guidelines\n\n- Work only below `assets/`.\n- Use only APIs that stand in `intent.md`.\n- Write a log line for every milestone of the requirements document.\n- Run the tests before the work is reported as done.\n', 'specification/specification.md': `# Specification\n\n${s.assets.map(a => `- [${a.name}](${a.name}/specification.md) (${JWL.typeOf(a.kind)}, ${plural(spec(s, a).length, 'step')})`).join('\n')}\n` };
    s.assets.forEach(a => { const g = GUIDE[a.kind] || 'btp-extension'; f[`specification/guidelines-${g}.md`] = `# Guidelines: ${g}\n\n${list(RULES[g])}\n`; f[`specification/${a.name}/specification.md`] = specMd(s, a); if (a.kind === 'n8n Workflow') [...new Set(steps(s, a.name).filter(n => n.type === 'CUSTOM.sapMcpClient').map(n => `${n.parameters.mcpServer}|${n.parameters.tool}`))].forEach(k => { const [v, t] = k.split('|'); const q = ((JWB.server(v) || { tools: [] }).tools.find(x => x.name === t)); if (q) f[`specification/${a.name}/mcp-specs/${t}.json`] = JSON.stringify({ name: q.name, description: q.desc, inputSchema: q.schema }, null, 2); }); }); return f;
  };

  /* ---------- asset files ---------- */
  const yaml = o => IS.yamlOut(o) + '\n'; const brief = s => cell(said(s.intent)[0] || s.intent).slice(0, 150);
  const solutionYaml = s => yaml({ apiVersion: 'solution.sap/v1', kind: 'Solution', metadata: { name: slug(s.name), version: s.ver || '1.0.0', description: brief(s) }, assets: s.phase >= 3 ? s.assets.map(a => `assets/${a.name}/asset.yaml`) : [] });
  const needs = (s, names) => names.map(n => ({ name: n, kind: 'mcp-server', ordId: JWF.ord(s, n) }));
  const assetYaml = (s, a) => {
    const o = { apiVersion: 'asset.sap/v1', type: JWL.typeOf(a.kind), metadata: { name: a.name, version: '1.0.0', description: taskOf(s, a) || brief(s) } }; const sv = s.assets.filter(q => q.kind === 'MCP Server').map(q => q.name);
    if (a.kind === 'n8n Workflow') { o.workflow = `workflows/${a.name}.n8n.json`; const used = [...new Set(steps(s, a.name).filter(n => n.type === 'CUSTOM.sapMcpClient').map(n => n.parameters.mcpServer))].filter(n => sv.includes(n)); if (used.length) o.requires = needs(s, used); }
    else if (a.kind === 'Agent Extension') { const g = agentOf(s); o.extension = 'extension.yaml'; o.requires = [{ name: slug(s.base || 'agent'), kind: 'agent', ordId: ordOf(g) }, ...JWF.list(s).map(n => ({ name: n, kind: 'asset' })), ...needs(s, sv)]; } else if (a.kind === 'AI Agent') { o.container = { buildPath: '.', port: 5000 }; if (sv.length) o.requires = needs(s, sv); } return yaml(o);
  };
  const hookYaml = (h, type) => ({ name: h.name, type, deploymentType: 'N8N', workflow: h.wf, ...(type === 'BEFORE' ? { canShortCircuit: h.stop !== false } : {}), onFailure: h.fail, timeout: Number(h.to) || 60 });
  const extensionYaml = (s, a) => { const e = s.ext || {}; const g = agentOf(s); return yaml({ apiVersion: 'joule.sap.com/v1', kind: 'AgentExtension', metadata: { name: a.name, version: '1.0.0' }, spec: { agent: { name: s.base || '', ordId: ordOf(g), version: g ? g.ver : '' }, instructions: e.instr || '', mcpServers: (e.mcp || []).map(n => { const v = JWB.server(n); return v ? { name: v.name, ordId: s.assets.some(q => q.name === v.name) ? JWF.ord(s, v.name) : `sap.mcp:apiResource:${v.name}:v1` } : { name: n }; }), hooks: [...(e.pre || []).map(h => hookYaml(h, 'BEFORE')), ...(e.post || []).map(h => hookYaml(h, 'AFTER'))] } }); };
  // files of workflows, extensions and MCP servers; the other kinds are written in jw-dev.js
  const files = s => {
    const f = { 'solution.yaml': solutionYaml(s) };
    s.assets.forEach(a => {
      const r = `assets/${a.name}/`; if (a.kind === 'MCP Server') { Object.assign(f, serverFiles(s, a.name)); return; } f[r + 'asset.yaml'] = assetYaml(s, a);
      if (a.kind === 'n8n Workflow') f[JWF.path(a.name)] = N.toJson(JWF.flow(s, a.name)); else if (a.kind === 'Agent Extension') f[r + 'extension.yaml'] = extensionYaml(s, a);
    }); return f;
  };
  const serverFiles = (s, name) => { const f = JWB.files(name, JWF.ord(s, name)); const off = ((s.srv || {})[name] || {}).off || []; const p = `assets/${name}/mcp-translation/translation.json`; if (off.length && f[p]) { const o = JSON.parse(f[p]); o.tools = o.tools.filter(t => !off.includes(t.name)); f[p] = JSON.stringify(o, null, 2); } return f; };
  // the extension was changed on a page: its files follow
  const rewrite = s => { s.updated = now(); if (s.phase < 5) return; s.files['solution.yaml'] = IS.yamlOut(Object.assign(manifest(s), { assets: s.assets.map(a => `assets/${a.name}/asset.yaml`) })) + '\n'; s.assets.forEach(a => { if (a.kind === 'Agent Extension') { s.files[`assets/${a.name}/extension.yaml`] = extensionYaml(s, a); s.files[`assets/${a.name}/asset.yaml`] = assetYaml(s, a); if (s.bad) delete s.bad[`assets/${a.name}/extension.yaml`]; } }); };
  const manifest = s => { const m = JWL.manifest(s); return m.error || !m.metadata ? { apiVersion: 'solution.sap/v1', kind: 'Solution', metadata: { name: slug(s.name), version: JWL.version(s), description: brief(s) } } : m; };

  /* ---------- the way back: a file was edited ---------- */
  // Joule remembers the lines that it wrote. What is new in a document comes from the learner and counts like the intent
  const mark = l => JWL.hash(l.trim().replace(/^- \[[ xX]\]\s*/, '- ')).slice(-5); const marks = t => t.split('\n').filter(l => l.trim()).map(mark);
  const keep = (s, p) => { const t = s.files[p] || ''; s.lines = s.lines || {}; s.lines[p] = `${mark(marks(t).join(' '))} ${[...new Set(marks(t))].join(' ')}`; ['adds', 'hand'].forEach(k => { if (s[k]) delete s[k][p]; }); };
  const isDoc = p => p === 'intent.md' || p === PRD || /^specification\/.*\.md$/.test(p);
  const readDoc = (s, p) => {
    const t = s.files[p] || ''; const [all, ...known] = ((s.lines || {})[p] || '').split(' '); s.adds = s.adds || {}; s.hand = s.hand || {}; if (mark(marks(t).join(' ')) === all) { delete s.adds[p]; delete s.hand[p]; return; }
    s.hand[p] = 1; const mine = t.split('\n').filter(l => l.trim() && !known.includes(mark(l))); if (mine.length) s.adds[p] = mine.join('\n'); else delete s.adds[p];
  };
  // failure mode, timeout and short circuit of the hooks, as the specification of the extension says it
  const SEC = { s: 1, m: 60, h: 3600, d: 86400 };
  const fromSpec = s => {
    const a = s.assets.find(q => q.kind === 'Agent Extension'); const t = a && s.files[`specification/${a.name}/specification.md`]; if (!t || !s.ext) return;
    [...s.ext.pre, ...s.ext.post].forEach(h => {
      const l = t.split('\n').find(q => q.includes(`\`${h.name}\` as p`)); if (!l) return; const f = /on failure\W+(FAIL|CONTINUE)/i.exec(l); const to = /timeout\W+(\d+)\s*([smhd])?/i.exec(l);
      if (f) h.fail = f[1].toUpperCase(); if (to) h.to = Math.min(86400, Math.max(1, to[1] * SEC[(to[2] || 's').toLowerCase()])); if (s.ext.pre.includes(h)) { if (/\b(?:cannot|can not|never|not)\b[^,]*short-?circuit/i.test(l)) h.stop = false; else delete h.stop; }
    });
  };
  const need = (ok, msg) => { if (!ok) throw new Error(msg); };
  const readExtension = (s, t) => {
    const y = IS.yaml(t); need(y && y.spec && typeof y.spec === 'object', 'the part “spec” is missing'); const q = y.spec; const L = (v, n) => { need(v === undefined || v === null || Array.isArray(v), `spec.${n} must be a list`); return v || []; };
    const hooks = L(q.hooks, 'hooks').map((h, i) => { need(h && h.name, `hook ${i + 1} has no name`); need(/^(BEFORE|AFTER)$/.test(h.type), `the type of the hook ${h.name} must be BEFORE or AFTER`); return { k: h.type === 'BEFORE' ? 'pre' : 'post', h: Object.assign({ name: String(h.name), wf: String(h.workflow || ''), fail: String(h.onFailure || ''), to: h.timeout === undefined ? 60 : Number(h.timeout) }, h.type === 'BEFORE' && h.canShortCircuit === false ? { stop: false } : {}) }; });
    const mcp = L(q.mcpServers, 'mcpServers').map(m => { const n = typeof m === 'string' ? m : (m || {}).name; need(n, 'an entry of spec.mcpServers has no name'); const v = JWB.server(n); return v ? v.title : String(n); }); s.ext = { instr: String(q.instructions || '').replace(/\n+$/, ''), mcp, pre: hooks.filter(x => x.k === 'pre').map(x => x.h), post: hooks.filter(x => x.k === 'post').map(x => x.h) };
  };
  const readServer = (s, name, t) => { const o = JSON.parse(t); need(o && Array.isArray(o.tools), 'the list “tools” is missing'); const v = JWB.server(name); if (!v) return; const there = o.tools.map(q => (q || {}).name); const odd = there.find(n => !v.tools.some(q => q.name === n)); need(odd === undefined, `the API has no operation for the tool ${odd}`); s.srv = s.srv || {}; s.srv[name] = { off: v.tools.map(q => q.name).filter(n => !there.includes(n)) }; };
  // takes over a changed file. Returns '' or what is wrong with it
  const read = (s, p) => {
    if (!s.ga) return /\.n8n\.json$/.test(p) ? JWF.fromFile(s, p) : ''; if (isDoc(p)) { readDoc(s, p); return ''; } const t = s.files[p] || ''; let bad = ''; const ext = s.assets.find(a => a.kind === 'Agent Extension' && p === `assets/${a.name}/extension.yaml`); const srv = s.assets.find(a => a.kind === 'MCP Server' && p === `assets/${a.name}/mcp-translation/translation.json`);
    try {
      if (ext) readExtension(s, t); else if (srv) readServer(s, srv.name, t); else if (/\.n8n\.json$/.test(p)) bad = JWF.fromFile(s, p);
      else if (p === 'solution.yaml') { const y = IS.yaml(t); need(y && y.metadata && y.metadata.version, 'metadata.version is missing'); s.ver = String(y.metadata.version); } else if (/\.ya?ml$/.test(p)) IS.yaml(t); else if (/\.json$/.test(p)) JSON.parse(t);
    } catch (e) { bad = upper(String(e.message || e)); }
    s.bad = s.bad || {}; if (bad) s.bad[p] = bad; else delete s.bad[p]; return bad;
  };
  return { PRD, CATEGORY, KINDS, GUIDE, prof, plan, assets, wire, gaps, reqs, agentOf, ordOf, titleOf, summary, solution, fitOf, taskOf, steps, kind, intentMd, prdMd, intentSummary, prdSummary, specSummary, quickMd, doneMd, spec, specMd, specFiles, solutionYaml, files, serverFiles, extensionYaml, rewrite, read, isDoc, keep, mark, fromSpec, textOf, answers };
})();
