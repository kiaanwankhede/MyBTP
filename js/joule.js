/* Joule (dummy): a floating Joule panel used in the cockpit, SAP Build and Work Zone sites, a full-page Joule chat,
   and the new, intent-based Joule Studio. Joule answers with simple keyword rules, not a real model. */
'use strict';

const Joule = {
  open: false, ctx: null, msgs: [],
  fab(ctx) {
    this.ctx = ctx;
    // Joule opens from the shell bar's Joule button (top right), as in the real products
    this.draw();
  },
  hide() { $('.joule-panel')?.remove(); this.open = false; },
  // the new-chat button also clears open questions of skills (missing inputs, confirmations)
  chips() {
    if (this.ctx === 'cockpit') return ['Show my subaccounts', 'Add alex.admin@example.com to subaccount LeaveApp-Dev', 'Which entitlements does AI-Dev have?', 'What can you do?'];
    const caps = Joule.capabilities().slice(0, 2).map(c => c.kind === 'Joule Skill' ? `Run ${c.name}` : `Ask ${c.name}`);
    return ['What is my leave balance?', ...caps, 'What can you do?'];
  },
  bodyHtml(full) {
    const m = this.msgs.length ? this.msgs : [{ r: 'a', t: `Hi ${S.me.name}, I'm Joule. How can I help?` }];
    return `<div class="msgs" id="jMsgs">${m.map(x => x.r === 'sys' ? `<div class="msg sys">${esc(x.t)}</div>` : (x.r !== 'u' && !x.t && x.html && /js-(bub|card)/.test(x.html) ? `<div class="msg a js-raw">${x.html}</div>` : `<div class="msg ${x.r === 'u' ? 'u' : 'a'}">${esc(x.t)}${x.html ? `<div class="cardlike">${x.html}</div>` : ''}</div>`)).join('')}</div>
      <div class="chips">${this.chips().map(c => `<a data-cb="${cb(() => this.send(c))}">${esc(c)}</a>`).join('')}</div>
      <div class="inp"><input id="jIn" placeholder="Message Joule…" data-enter="${cb(el => this.send(el.value))}">${btn('➤', () => this.send($('#jIn').value), 'primary')}</div><div class="small muted" style="text-align:center;padding:0 0 6px">Joule uses AI. Verify results. (Dummy rules here.)</div>`;
  },
  draw() {
    const h = location.hash; const fullPage = h === '#/joule' || h.startsWith('#/joule/') || h.startsWith('#/joule-studio/conversations');
    if (fullPage) { render(); return; }
    let p = $('.joule-panel');
    if (!this.open) { p?.remove(); return; }
    if (!p) { p = document.createElement('div'); p.className = 'joule-panel'; document.body.appendChild(p); }
    p.innerHTML = `<header>◆ Joule <span class="small" style="opacity:.8;margin-left:6px">${esc({ cockpit: 'in BTP cockpit', build: 'in SAP Build', site: 'in your site' }[this.ctx] || '')}</span><button data-cb="${cb(() => { this.msgs = []; this.jconv = {}; this.draw(); })}" title="New chat">⟲</button><button data-cb="${cb(() => { this.open = false; this.draw(); })}">✕</button></header><div class="chat" style="flex:1;min-height:0">${this.bodyHtml()}</div>`;
    const m = $('#jMsgs', p); if (m) m.scrollTop = m.scrollHeight; $('#jIn', p)?.focus();
  },
  say(t, html) { this.msgs.push({ r: 'a', t, html }); },
  capabilities() {
    const out = [];
    S.build.projects.filter(p => p.type === 'Joule Agent and Skill' && (p.versions || []).some(v => v.state === 'Deployed')).forEach(p => p.artifacts.filter(a => a.kind === 'Joule Skill' || a.kind === 'Joule Agent').forEach(a => out.push(Object.assign({ project: p.name }, a))));
    S.js.solutions.filter(s => s.deployed).forEach(s => out.push({ kind: 'Joule Agent', name: s.name, desc: s.intent, tools: [], model: { base: 'gpt-4.1-mini' }, expertise: s.intent, instructions: '' }));
    return out;
  },
  send(text) {
    text = String(text || '').trim(); if (!text) return;
    this.msgs.push({ r: 'u', t: text });
    try { this.respond(text); } catch (e) { this.say('Something went wrong in the dummy: ' + e.message); }
    this.draw();
  },
  respond(text) {
    const t = text.toLowerCase();
    if (/what can you do|help/.test(t)) {
      const caps = this.capabilities();
      this.say('Here is what I can do in this dummy:', `<ul style="margin:0;padding-left:18px">${this.ctx === 'cockpit' ? '<li>List your subaccounts and their entitlements</li><li>Add a user to a subaccount with a role collection</li>' : ''}<li>Answer "What is my leave balance?"</li>${caps.map(c => `<li>${esc(c.kind)}: <b>${esc(c.name)}</b>${c.project ? ` (project ${esc(c.project)})` : ''}</li>`).join('') || '<li>No custom skills or agents are deployed yet. Build one in Joule Studio and deploy it.</li>'}</ul>`);
      return;
    }
    if (/subaccounts?/.test(t) && /(show|list|my|which)/.test(t) && !/entitle/.test(t)) {
      this.say(`You have ${S.subaccounts.length} subaccounts:`, S.subaccounts.map(s => `<div><a href="#/cockpit/sa/${s.id}/overview">${esc(s.name)}</a> <span class="small muted">${esc(region(s.region).label)}</span></div>`).join('')); return;
    }
    if (/entitle/.test(t)) {
      const sa = S.subaccounts.find(s => t.includes(s.name.toLowerCase()));
      if (!sa) { this.say('Which subaccount? Name one of: ' + S.subaccounts.map(s => s.name).join(', ')); return; }
      this.say(`${sa.name} has ${sa.ents.length} entitlements:`, sa.ents.map(e => `<div>${esc(svc(e.svc).name)} · ${esc(e.plan)} · ${e.qty == null ? '1 shared unit' : e.qty}</div>`).join('') || 'none'); return;
    }
    const add = text.match(/add\s+(?:user\s+)?([\w.+-]+@[\w-]+\.[\w.]+)\s+to\s+(?:the\s+)?(?:subaccount\s+)?([\w-]+)(?:\s+with\s+(?:the\s+)?(?:role collection\s+)?(.+))?/i);
    if (add) { this.addUser(add[1], add[2], add[3] && add[3].trim()); return; }
    if (/leave (balance|days)|my leave/.test(t)) { this.say('', '<b>Leave balance</b><br>Dear Learner, your leave balance is 12 days. (Dummy data.)'); return; }
    // deployed skills and agents of Joule Studio, classic edition: the runtime in sb-joule.js (scenario selection, input slots, activities)
    if (window.SB && SB.joule && SB.joule.answer) { const r = SB.joule.answer(text, this.jconv || (this.jconv = {})); if (r) { r.forEach(m => this.say(m.t || '', m.html)); return; } }
    const caps = this.capabilities(); const words = t.split(/\W+/).filter(w => w.length > 3);
    const scored = caps.map(c => ({ c, s: (t.includes(c.name.toLowerCase()) ? 5 : 0) + words.filter(w => c.name.toLowerCase().includes(w)).length * 2 + words.filter(w => (c.desc || '').toLowerCase().includes(w)).length })).sort((a, b) => b.s - a.s);
    if (scored[0] && scored[0].s >= 2) {
      const c = scored[0].c;
      if (c.kind === 'Joule Skill') { const sm = (c.steps || []).find(s => s.type === 'Send Message'); this.say(c.genResp ? `I ran the skill "${c.name}".` : '', `<b>${esc(c.name)}</b><br>${esc((sm && (sm.cfg.text || sm.name)) || 'Done.').replace(/\{\{(\w+)\}\}/g, 'John')}<div class="small muted" style="margin-top:4px">Steps: Initialize → Scenario selection → Resolving input slots → ${(c.steps || []).map(s => esc(s.name)).join(' → ')} → Localize</div>`); }
      else { const r = FakeLLM.reply(text, { model: c.model?.base }); this.say(`(${c.name}) ` + r.text, `<div class="small muted">Agent invoked: ${esc(c.name)} · planning → ${(c.tools || []).map(x => esc(x.name)).join(', ') || 'no tools'} → response</div>`); }
      return;
    }
    this.say('I can’t help with that in this dummy yet. Try one of the suggestions below, or deploy your own skill or agent from Joule Studio and ask again.');
  },
  addUser(email, saName, rc) {
    const sa = S.subaccounts.find(s => s.name.toLowerCase() === saName.toLowerCase());
    if (!sa) { this.say(`I couldn't find a subaccount called ${saName}. You have: ${S.subaccounts.map(s => s.name).join(', ')}.`); return; }
    const rcObj = rc && sa.rcs.find(r => r.name.toLowerCase() === rc.toLowerCase());
    if (!rcObj) {
      this.say(`You need to provide a valid role collection. You have ${sa.rcs.length} role collections in the subaccount ${sa.name}. Which one should I use?`, sa.rcs.map(r => `<div class="row" style="justify-content:space-between;margin:3px 0"><span>${esc(r.name)}</span><a data-cb="${cb(() => this.send(`Add ${email} to subaccount ${sa.name} with role collection ${r.name}`))}">Select</a></div>`).join(''));
      return;
    }
    const id = uid('ca');
    this.say('', `<b>Confirm Action</b><br>Do you want me to add the user ${esc(email)} to the subaccount ${esc(sa.name)} with the ${esc(rcObj.name)} role collection?<div class="row" style="margin-top:8px" id="${id}">${btn('Confirm', () => {
      let u = sa.users.find(x => x.email === email); if (!u) { u = { email, idp: 'Default identity provider', rcs: [] }; sa.users.push(u); } if (!u.rcs.includes(rcObj.name)) u.rcs.push(rcObj.name); save();
      this.say(`User ${email} was added to subaccount ${sa.name} successfully.`, `<a href="#/cockpit/sa/${sa.id}/users">Open Users of ${esc(sa.name)}</a>`); this.draw(); if (location.hash.includes('/users')) render();
    }, 'primary sm')}${btn('Cancel', () => { this.say('Cancelled.'); this.draw(); }, 'sm')}</div>`);
  },
};

(function () {
  /* ---------------- full-page Joule ---------------- */
  Products.joule = { title: 'Joule', homeHash: '#/joule', page: () => {
    Joule.ctx = 'site';
    return { full: true, html: `<div style="max-width:860px;margin:0 auto;height:100%;display:flex;flex-direction:column;padding:12px 16px">${learn('This is Joule on its own page (in real life: Joule Work, or Joule inside SAP apps and Work Zone sites). It knows only simple rules plus the skills and agents you deploy from Joule Studio.')}<div class="chat card" style="flex:1;min-height:0;padding:0">${Joule.bodyHtml(true)}</div></div>`, after: () => { const m = $('#jMsgs'); if (m) m.scrollTop = m.scrollHeight; $('#jIn')?.focus(); } };
  } };

  /* ---------------- new Joule Studio ---------------- */
  const base = '#/joule-studio';
  const JS = { view: 'Design', file: null, tab: 'Develop' };
  const PHASES = ['Intent Summary', 'Requirements', 'Specifications', 'Solution Artifacts', 'Test', 'Deploy'];
  const NEXT = ['Create requirements', 'Create specification', 'Build solution for this project', 'Run the tests', 'Deploy'];
  const CATALOG_AGENTS = [['Accounting Accruals Agent', 'Finance'], ['Financial Closing Assistant', 'Finance'], ['Journal Entry Agent', 'Finance'], ['Asset Accounting Anomaly', 'Finance'], ['Supplier Disruption Response Agent', 'Supply Chain'], ['Performance Goals Recommendations Agent', 'HR']];
  const sol = id => S.js.solutions.find(s => s.id === id);
  function nav() { return [{ label: 'Conversations', icon: '💬', href: `${base}/conversations` }, { label: 'Spaces', icon: '▤', href: `${base}/spaces` }, { label: 'Develop', icon: '{ }', href: `${base}/develop` }]; }
  function page(ctx) {
    const [p = 'develop', id] = ctx.parts;
    if (p === 'conversations') { Joule.ctx = 'site'; return { full: true, html: `<div style="max-width:860px;margin:0 auto;height:100%;display:flex;flex-direction:column;padding:12px 16px"><div class="chat card" style="flex:1;min-height:0;padding:0">${Joule.bodyHtml(true)}</div></div>`, after: () => { $('#jIn')?.focus(); } }; }
    if (p === 'spaces') return head('Spaces') + learn('Spaces group conversations, files and agents for a team or topic.', 'guess') + notSimulated('Spaces');
    if (p === 'solution') { const s = sol(id); return s ? solutionPage(s) : 'Not found'; }
    return develop();
  }
  function develop() {
    return learn('The <b>new Joule Studio</b> is intent-based: you describe what you want, and Joule writes an intent, a requirements document (PRD), a specification, the agent code and tests, then deploys. You can read and edit every generated file. The classic, low-code edition lives in the SAP Build lobby.') +
      head('Solutions', btn('+ New', createPicker, 'primary')) +
      table([{ h: 'Name', f: s => `<b>${esc(s.name)}</b>` }, { h: 'Type', f: s => esc(s.type) }, { h: 'Phase', f: s => esc(PHASES[s.phase]) }, { h: 'Status', f: s => s.deployed ? badge('Deployed') : badge('Draft') }, { h: 'Created', f: s => fmtDate(s.created) }], S.js.solutions, { onRow: s => go(`${base}/solution/${s.id}`), empty: 'No solutions yet. Click + New.' });
  }
  function createPicker() {
    const ov = infoDlg('What do you want to create?', `<div class="cards">
      <div class="tile" data-cb="${cb(() => { ov.remove(); createAgent(); })}"><h3>Agent</h3><p class="meta">Create, test, and deploy custom Joule agents tailored to your SAP landscape and business processes.</p>${btn('Create', null, 'sm')}</div>
      <div class="tile dim" title="Coming Soon"><span class="badge info">Coming Soon</span><h3>n8n Workflow</h3><p class="meta">Build workflows that orchestrate Joule agents and n8n agents and automations across the enterprise.</p></div>
      <div class="tile" data-cb="${cb(() => { ov.remove(); createExtension(); })}"><h3>Extension</h3><p class="meta">Develop custom solutions, such as agent extensions, data model extensions, and agent skills.</p>${btn('Create', null, 'sm')}</div></div>
      <div class="field" style="margin-top:14px"><textarea id="descIn" placeholder="Describe the solution you want to build with Joule Studio..."></textarea><div class="row" style="margin-top:6px"><span class="badge">💡 Guided</span><span class="right">${btn('➤', () => { const d = $('#descIn').value.trim(); ov.remove(); createAgent(d); }, 'primary sm')}</span></div></div><p class="small muted" style="text-align:center">Joule uses AI. Verify results.</p>`, 'wide');
  }
  function createAgent(intent) {
    form({ title: 'Create Agent', fields: [{ name: 'sol', label: 'Solution', type: 'select', placeholder: false, options: ['New Solution'] }, { name: 'name', label: 'Name', req: true, placeholder: 'Agent name' }, { name: 'intent', label: 'Intent Statement', type: 'textarea', req: true, value: intent || '', placeholder: 'Please create an agent. The agent should…' }, { name: 'quick', label: 'Quick Create', type: 'checkbox', hint: 'Skip the review between phases: Joule writes intent, requirements, specification and code in one go.' }], submit: 'Create',
      onSubmit: v => { const s = newSolution(v.name, 'Agent', v.intent); if (v.quick) { s.chat.push({ r: 'a', t: 'Quick Create: called 4 tools (reference architecture mapping, API discovery, metadata update, fit-gap analysis).' }); for (let i = 0; i < 3; i++) advance(s, true); } commit('Solution created'); go(`${base}/solution/${s.id}`); } });
  }
  function createExtension() {
    form({ title: 'Create Extension', size: 'wide', steps: [
      { title: 'Type', fields: [{ name: 'kind', label: 'Extension type', type: 'radio', req: true, value: 'Agent Extension', options: [{ v: 'Agent Extension', l: 'Agent Extension', d: 'Extend an SAP-delivered agent through its extension points (for example instructions or tools).' }, { v: 'Agent Skill', l: 'Agent Skill', d: 'A new skill an agent can use.' }, { v: 'Custom Data Fields', l: 'Custom Data Fields', d: 'Extend a data model.' }] }] },
      { title: 'Select Agent', skip: v => v.kind !== 'Agent Extension', fields: [{ name: 'agent', label: 'Agent Catalog: discover and extend prebuilt SAP AI agents', type: 'radio', req: true, options: CATALOG_AGENTS.map(([n, l]) => ({ v: n, l: n, d: `${l} · S4H PuC · V 1.0.0 · Extension Points: Instruction` })) }] },
      { title: 'Name', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'intent', label: 'Intent Statement', type: 'textarea', req: true }] }], submit: 'OK',
    onSubmit: v => { const s = newSolution(v.name, v.kind, v.intent); s.base = v.agent; commit('Extension created'); go(`${base}/solution/${s.id}`); } });
  }
  function newSolution(name, type, intent) {
    const s = { id: uid('sol'), name, type, intent, phase: 0, files: {}, chat: [], deployed: false, created: now() };
    s.files['intent.md'] = `# Intent: ${name}\n\n## Goal\n${intent}\n\n## Users\nBusiness users who ask Joule in natural language.\n\n## Fit-gap analysis\n| Requirement | Standard asset found | Gap? |\n|---|---|---|\n| Read business data | OData API in SAP Knowledge Graph | No |\n| ${type === 'Agent' ? 'Custom reasoning' : 'Extend ' + type} | — | Yes |`;
    s.chat.push({ r: 'u', t: intent }, { r: 'a', t: 'Generating your intent document… Done. I mapped your request to SAP’s reference architecture and checked for standard assets.', steps: ['Thought', 'Activate Skill', 'Discovering APIs in SAP Knowledge Graph', 'Finding MCP Server', 'Update solution metadata'] });
    S.js.solutions.unshift(s); return s;
  }
  function advance(s, quiet) {
    const n = s.name; const id = slug(n);
    if (s.phase === 0) { s.files['product-requirements-document.md'] = `# PRD: ${n}\n\n## Product purpose & value proposition\n${s.intent}\n\n## Functional requirements\n1. Understand the user's request in natural language.\n2. Call the needed SAP APIs through MCP tools.\n3. Answer briefly and cite the records used.\n\n## Non-functional\n- Answers under 10 seconds\n- Respect the user's authorizations`; s.chat.push({ r: 'u', t: 'Create requirements' }, { r: 'a', t: 'I wrote the Product Requirements Document (PRD). Review it in the Code view.', steps: ['Activate Skill', 'Read File: intent.md', 'Write File: product-requirements-document.md'] }); }
    else if (s.phase === 1) { s.files['specification/specification.md'] = `# Specification: ${n}\n\n1. Read the guideline files\n2. Basic setup: read product-requirements-document.md and intent.md, bootstrap the agent code\n3. Check /.well-known/agent.json\n4. Runtime skills\n5. System prompt\n6. MCP server: sap-odata-mcp\n7. Tools: get_records, get_record_by_key\n8. Error handling\n9. Tests\n10. Deployment descriptor\n11. Documentation`; s.chat.push({ r: 'u', t: 'Create specification' }, { r: 'a', t: 'The specification has 11 steps. Next: build the solution.', steps: ['Read File: product-requirements-document.md', 'Write File: specification/specification.md'] }); }
    else if (s.phase === 2) { s.files[`${id}/app/agent.py`] = `# Generated by Joule Studio (dummy)\nfrom joule_sdk import Agent, tool\n\nagent = Agent(name="${n}", instructions=open("prompt.md").read())\n\n@tool\ndef get_records(entity: str, top: int = 5):\n    \"\"\"Read records through the sap-odata-mcp server.\"\"\"\n    ...\n`; s.files[`${id}/prompt.md`] = `You are ${n}. ${s.intent}\nAnswer briefly. Use the tools for every fact.`; s.files[`${id}/tests/test_agent.py`] = 'def test_answers_with_records():\n    assert True  # dummy'; s.chat.push({ r: 'u', t: 'Build solution for this project' }, { r: 'a', t: 'Skills activated, files written. Step 1: bootstrapping the agent… done. Solution artifacts: the agent and one MCP server.', steps: ['Activate Skill', 'Execute Command: bootstrap', 'Write File: app/agent.py', 'Write File: tests/test_agent.py'] }); }
    else if (s.phase === 3) { s.tests = 58; s.chat.push({ r: 'u', t: 'Now run the tests' }, { r: 'a', t: 'Testing Overview: 58 tests, 58 passed, 0 failed, score 100%.', steps: ['Execute Command: pytest', 'Summarize results'] }); }
    else if (s.phase === 4) { s.deployed = true; s.chat.push({ r: 'u', t: 'Deploy' }, { r: 'a', t: `Deployment finished. "${n}" is available in Joule. Click Try now.`, steps: ['Package', 'Deploy to Joule', 'Register agent card'] }); }
    if (s.phase < PHASES.length - 1) s.phase++;
    if (!quiet) commit();
  }
  function solutionPage(s) {
    const files = Object.keys(s.files); if (!JS.file || !s.files[JS.file]) JS.file = files[0];
    const left = `<div class="palette" style="width:250px"><div class="small muted">Solution Progress</div>${PHASES.map((p, i) => `<div style="padding:5px 4px">${i < s.phase || (i === s.phase && s.deployed) ? '✓' : i === s.phase ? '✱' : '○'} ${esc(p)}</div>`).join('')}
      <div class="small muted" style="margin-top:14px">File Tree</div>${files.map(f => `<div class="pi" style="${f === JS.file ? 'border-color:var(--accent)' : ''}" data-cb="${cb(() => { JS.file = f; JS.view = 'Code'; render(); })}">📄 ${esc(f)}</div>`).join('')}</div>`;
    const design = s.phase >= 3 ? `<div class="card"><div class="row"><h3 style="margin:0">◆ ${esc(s.name)}</h3><span class="right badge">${esc(s.type)}</span></div><p class="small muted">${esc(s.intent)}</p></div>
      <div class="card"><div class="row"><b>Instructions and Context</b><span class="right">${btn('Edit', () => form({ title: 'Instructions and Context', fields: [{ name: 'p', label: 'Instructions', type: 'textarea', rows: 8, value: s.files[Object.keys(s.files).find(f => f.endsWith('prompt.md'))] || '' }], submit: 'Save', onSubmit: v => { const f = Object.keys(s.files).find(f => f.endsWith('prompt.md')); s.files[f] = v.p; commit('Saved'); } }), 'sm')}</span></div></div>
      <div class="card"><b>Extensions (MCP Servers)</b><div class="pill">sap-odata-mcp</div></div><div class="card"><b>Hooks</b> <span class="small muted">(1 hook: log every tool call)</span></div>
      ${s.tests ? `<div class="card"><b>Testing Overview</b>: ${s.tests} tests, ${s.tests} passed, 0 failed · score 100%</div>` : ''}` : '<div class="empty card">The design appears after "Build solution for this project". Until then, review the generated documents in the Code view.</div>';
    const code = `<div class="row" style="margin-bottom:6px"><b class="mono">${esc(JS.file)}</b><span class="right">${btn('Edit', () => form({ title: JS.file, size: 'wide', fields: [{ name: 't', label: 'Content', type: 'textarea', mono: true, rows: 16, value: s.files[JS.file] }], submit: 'Save', onSubmit: v => { s.files[JS.file] = v.t; commit('Saved'); } }), 'sm')}</span></div><pre style="min-height:300px">${esc(s.files[JS.file] || '')}</pre>`;
    const nextLabel = NEXT[s.phase] && !(s.phase === 4 && s.deployed) ? NEXT[s.phase] : null;
    const right = `<div class="props" style="width:380px;padding:0;display:flex;flex-direction:column"><div class="chat" style="flex:1;min-height:0"><div class="msgs" id="sMsgs">${s.chat.map(m => `<div class="msg ${m.r === 'u' ? 'u' : 'a'}">${esc(m.t)}${m.steps ? `<div class="timeline" style="margin-top:6px">${m.steps.map(x => `<div>${esc(x)}</div>`).join('')}</div>` : ''}</div>`).join('')}</div>
      ${nextLabel ? `<div style="padding:8px 10px">${btn(nextLabel, () => advance(s), 'primary')}</div>` : s.deployed ? `<div style="padding:8px 10px">${btn('Try now', () => { Joule.msgs = []; go('#/joule-studio/conversations'); toast(`Ask Joule something about ${s.name}`); }, 'primary')}</div>` : ''}
      <div class="inp"><input id="sIn" placeholder="Ask Joule to change something…" data-enter="${cb(el => { if (!el.value.trim()) return; s.chat.push({ r: 'u', t: el.value }, { r: 'a', t: 'Updated the intent and the affected files (dummy).', steps: ['Thought', 'Edit File: intent.md'] }); s.files['intent.md'] += `\n\n## Change request\n${el.value}`; commit(); })}"></div></div></div>`;
    return { full: true, html: `<div class="editor"><div class="editor-head"><a href="${base}/develop">← Solutions</a><span class="title">${esc(s.name)}</span>${['Develop', 'Manage', 'Deploy'].map(t => `<a class="btn ${JS.tab === t ? 'primary' : 'ghost'} sm" data-cb="${cb(() => { JS.tab = t; render(); })}">${t}</a>`).join('')}<span style="flex:1"></span>${menuBtn('Actions', [{ label: 'Delete solution', fn: () => { S.js.solutions = S.js.solutions.filter(x => x !== s); commit('Deleted'); go(`${base}/develop`); } }], 'sm')}</div>
      ${JS.tab === 'Develop' ? `<div class="editor-body">${left}<div class="canvas" style="background:#f6f7f9">${seg(['Design', 'Code'], JS.view, t => { JS.view = t; render(); })}<div style="margin-top:12px">${JS.view === 'Design' ? design : code}</div></div>${right}</div>`
        : JS.tab === 'Manage' ? `<div class="page">${kv([['Type', esc(s.type)], ['Base agent', esc(s.base || '-')], ['Created', fmtDate(s.created)], ['Files', files.length]])}</div>`
          : `<div class="page">${s.deployed ? '<div class="banner ok">Deployed and active in Joule.</div>' : '<div class="banner info">Not deployed. Finish the phases in Develop, then Deploy.</div>'}</div>`}</div>`, after: () => { const m = $('#sMsgs'); if (m) m.scrollTop = m.scrollHeight; } };
  }
  Products['joule-studio'] = { title: 'Joule Studio', sub: 'new edition', homeHash: '#/joule-studio/develop', nav, page };
})();
