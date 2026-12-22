/* Joule Work: the app frame (left rail: Conversations, Spaces, Develop), Conversations, Spaces,
   the "Try now" page of a deployed agent, and the answers of agents built in the new Joule Studio.
   Layout of Conversations and Spaces follows SAP's design-system pages for Joule Work (engagement layer). */
'use strict';
(function () {
  const D = JWD; const base = '#/joule-studio'; const ui = JW.ui;
  const I = (n, extra = '') => `<ui5-icon name="${n}" ${extra}></ui5-icon>`;
  const ib = (icon, tip, fn, cls = '', extra = '') => `<ui5-button ${icon ? `icon="${icon}"` : ''} design="Transparent" tooltip="${esc(tip)}" class="${cls}" ${extra} data-cb="${cb(fn)}">${icon ? '' : '@'}</ui5-button>`;
  const st = () => { S.js = S.js || {}; S.js.solutions = S.js.solutions || []; S.js.convs = S.js.convs || []; S.js.spaces = S.js.spaces || []; return S.js; };
  const md = t => JW.md(t);
  const SPACES_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>';

  /* ---------------- agents built in the new Joule Studio answer from simulated data ---------------- */
  JW.agentAnswer = function (s, text) {
    const t = text.toLowerCase(); const p = s.prof; const th = 4 + Math.round(Math.random() * 10);
    const R = (mdText, tools) => ({ md: mdText, tools, th });
    const P = D.P[p] || D.P.gen;
    if (/how (can|do|should|could) i (use|test|try)|what can (you|this agent|this solution|i) do|which prompts|how does this (agent|solution) work/.test(t)) return R(JW.helpMd(s, P), []);
    if (P.answer) { const a = P.answer(t, text, s); if (a) return R(a[0], a[1] || []); }
    if (p === 'hr') {
      const id = (text.match(/E0*(\d+)/i) || [])[1]; const e = id && D.HR.find(x => +x[0].slice(1) === +id);
      if (/attrition|risk/.test(t) && e) return R(`**Attrition risk for ${e[1]} (${e[0]}): ${e[5] > 0.65 ? 'High' : e[5] > 0.35 ? 'Medium' : 'Low'}** (score ${e[5].toFixed(2)})\n\n⚠️ **Note: This data is simulated for demonstration purposes.**\n\n**Top contributing factors:**\n- Tenure: ${e[4]} years${e[4] < 2 ? ' (short tenure raises risk)' : ''}\n- Time since last promotion: ${Math.round(e[4] * 8) % 30} months\n- Engagement score: ${(4.5 - e[5] * 2).toFixed(1)} / 5\n\n**Suggested action:** ${e[5] > 0.5 ? 'schedule a stay interview within 2 weeks and review career path options.' : 'keep regular 1:1s; no immediate action needed.'}`, ['predict_attrition_risk', 'get_employee_profile']);
      if (e) return R(`Employee Profile: ${e[1]} (${e[0]})\n\n⚠️ **Note: This data is simulated for demonstration purposes.**\n\n---\n\n👤 **Basic Information**\n\n**Name**: ${e[1]}\n\n**Employee ID**: ${e[0]}\n\n**Role**: ${e[2]}\n\n**Department**: ${e[3]}\n\n**Tenure**: ${e[4]} years`, ['get_employee_profile']);
      if (/workforce|analytic|headcount|department|overview/.test(t)) { const dep = D.HR.find(x => t.includes(x[3].toLowerCase())); const list = dep ? D.HR.filter(x => x[3] === dep[3]) : D.HR; return R(`**Workforce analytics${dep ? ' — ' + dep[3] : ''}**\n\n| Metric | Value |\n|---|---|\n| Headcount | ${dep ? 5 : 30} |\n| Average tenure | ${(list.reduce((a, x) => a + x[4], 0) / list.length).toFixed(1)} years |\n| High attrition risk | ${list.filter(x => x[5] > 0.65).length} |\n| Engagement (avg) | 3.9 / 5 |\n\n**Highest risk:** ${list.sort((a, b) => b[5] - a[5]).slice(0, 2).map(x => `${x[1]} (${x[0]}, ${x[5].toFixed(2)})`).join(', ')}`, ['get_workforce_analytics']); }
      if (/leave|vacation|holiday|polic|sick|parental/.test(t)) return R('You are entitled to **25 days of annual leave per calendar year** (pro-rated if you work part-time).\n\n**Key details:**\n\n- Leave accrues from your first day of employment\n- You must request approval from your line manager at least 2 weeks in advance\n- You can carry over up to 5 unused days to the following year\n- Sick leave: up to 10 paid days per year with a doctor\'s note after 3 days\n\nIs there anything else you\'d like to know about vacation policy or other HR topics?', ['answer_hr_policy_question']);
      if (/develop|recommend|career|learn/.test(t)) return R(`**Development recommendations${e ? ` for ${e[1]}` : ''}**\n\n1. **Skill gap:** stakeholder management → course "Influencing without authority" (4 h)\n2. **Career path:** next role ${e ? 'Lead ' + e[2].replace(/^Senior /, '') : 'team lead'} in 12–18 months\n3. **Stretch assignment:** lead one cross-team project this quarter\n\n**Priority action:** agree on the stretch assignment in the next 1:1.`, ['get_development_recommendations']);
    }
    if (p === 'ap') {
      if (/tax/.test(t)) return R('For a **cross-border invoice** the supplier normally must **not** charge your domestic VAT; reverse charge applies.\n\n- `validate-tax` result: **WARNING** — domestic rate 19% charged by a foreign vendor\n- Recommendation: allow with a warning and ask the vendor for a corrected invoice', ['validate-tax', 'lookup-tax-rate']);
      const inv = (text.match(/\b(51\d{8})\b/) || [])[1] || '5100000456';
      const ok = /123$/.test(inv);
      return R(ok ? `Invoice **${inv}** was matched (3-way: PO 4500012345, goods receipt 5000067890). It is ready for touchless posting.` : `Invoice **${inv}** could **not** be matched: the invoice quantity (120 PC) is higher than the goods receipt (100 PC).\n\nThe post-hook created an **SAP Task Center task** "Unmatched invoice ${inv}" for the AP responsible of company code 1010 and sent a notification.`, ['get_invoice', 'match_invoice', ...(ok ? [] : ['agent_post_hook'])]);
    }
    if (p === 'coll') return R('Here is a draft for **customer CR1001 (Acme Corporation)**:\n\n**Subject:** Friendly reminder: invoice INV-2024-001 is 64 days overdue\n\nDear Acme Corporation team,\n\nour records show that invoice INV-2024-001 over € 12,400 is now 64 days overdue. You have paid on time in 9 of your last 10 invoices, so this may be an oversight. Could you let us know the expected payment date?\n\nKind regards,\nCollections Team\n\n*Draft only: review before sending.*', ['get_open_invoices', 'get_payment_history', 'draft_collection_email']);
    if (p === 'inc') { const sev = /down|all users|outage|data loss/.test(t) ? 'P1' : /error|fail|some users/.test(t) ? 'P2' : /slow/.test(t) ? 'P3' : 'P4'; return R(`**Severity: ${sev}**\n\n- Root cause category: ${/db|database/.test(t) ? 'database' : /login|auth/.test(t) ? 'application' : /printer|paper/.test(t) ? 'hardware' : 'infrastructure'}\n- Routed to: ${sev === 'P1' || sev === 'P2' ? 'on-call team, manager approval task created in SAP Task Center' : 'service desk queue'}\n- Ticket: INC-${Math.floor(10000 + Math.random() * 89999)}`, ['classify_severity', 'route_incident']); }
    return R(`I looked into "${esc(text)}". Based on the simulated records, there are **3 matching items**; the most recent was updated today. Ask me for details on any of them.`, ['get_records', 'summarize']);
  };

  // "How can I use / test this?": what the generated agent can do, from its tools and sample prompts
  JW.helpMd = function (s, P) {
    const title = P.title && s.prof !== 'gen' ? P.title : s.name;
    return `**${title}** helps you with ${P.short}.${P.simNote === false ? '' : '\n\n⚠️ **Note: the data is simulated for demonstration purposes.**'}\n\n**What I can do:**\n${P.tools.map(x => `- **${x[1]}** (\`${x[0]}\`): ${x[2]}`).join('\n')}\n\n**Try asking:**\n${P.prompts.map(x => `- "${x}"`).join('\n')}${P.helpTail ? '\n\n' + P.helpTail : ''}`;
  };

  /* ---------------- frame ---------------- */
  // the gem of the frame is an own drawing
  const GEM = '<svg viewBox="0 0 28 26" width="25" height="23" aria-hidden="true"><defs><linearGradient id="jwGem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9b78ff"/><stop offset="1" stop-color="#4316b4"/></linearGradient></defs><path d="M7 1.5h14a2 2 0 0 1 1.6.8l4.6 6.1a2 2 0 0 1-.1 2.5L15.5 24.3a2 2 0 0 1-3 0L.9 10.9a2 2 0 0 1-.1-2.5l4.6-6.1A2 2 0 0 1 7 1.5Z" fill="url(#jwGem)"/><path d="M1 9.6h26M9 9.6 14 24l5-14.4L14 2 9 9.6Z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  // the bell: approvals that wait for the learner, then the last deployments of the solutions
  function news(el) {
    $$('#jwNews').forEach(x => x.replaceWith('')); const pop = document.createElement('ui5-popover'); pop.id = 'jwNews'; pop.setAttribute('placement', 'End'); pop.setAttribute('header-text', 'Notifications');
    const row = (icon, title, text, at, fn) => `<a class="jw-nw" role="button" tabindex="0" data-cb="${cb(() => { pop.open = false; fn(); })}">${I(icon)}<span><b>${esc(title)}</b><small>${esc(text)} · ${JW.ago(at)}</small></span></a>`;
    const wait = TC.open(); const dep = st().solutions.flatMap(s => (s.deploys || []).map(d => ({ s, d }))).sort((a, b) => b.d.at.localeCompare(a.d.at)).slice(0, 5);
    pop.innerHTML = `<div class="jw-nwl">${wait.length ? `<h4>Waits for your decision (${wait.length})</h4>${wait.slice(0, 6).map(t => row('approvals', t.title, `${TC.PROV[t.prov].n} · ${t.type}`, t.at, () => (t.prov === 'jw' ? JWF.openTask(t.id) : go(`#/task-center/inbox/${encodeURIComponent(t.id)}`)))).join('')}<a class="jw-lnk" data-cb="${cb(() => { pop.open = false; go('#/task-center'); })}">All tasks in SAP Task Center</a>` : ''}
      ${dep.length ? `<h4>Deployments</h4>${dep.map(({ s, d }) => row(d.done === 'Failed' ? 'error' : 'upload-to-cloud', s.name, d.done === 'Failed' ? `Deployment ${d.no} failed` : d.done === 'Undeployed' ? `Undeployed from ${d.env}` : d.done ? `Deployed to ${d.env}` : `Deployment to ${d.env} is running`, d.at, () => go(`${base}/develop/${s.id}/deployment`))).join('')}` : ''}
      ${wait.length || dep.length ? '' : illus('NoNotifications', 'No notifications', 'Approval tasks and deployments appear here.', '', 'Spot')}</div>`;
    pop.addEventListener('close', () => pop.replaceWith('')); document.body.appendChild(pop); pop.opener = el; pop.open = true;
  }
  function rail(area) {
    const item = (key, label, icon, href) => `<a class="jw-ri ${area === key ? 'on' : ''} jw-ri-${key}" href="${href}" title="${label}">${icon}<span>${label}</span></a>`;
    const act = (label, icon, fn, more = '', text = label) => `<a class="jw-ri" role="button" tabindex="0" title="${esc(label)}" data-cb="${cb(fn)}">${icon}${more}<span>${esc(text)}</span></a>`; const n = TC.open().length;
    return `<nav class="jw-rail ${ui.wide ? 'wide' : ''}"><a class="jw-logo" role="button" tabindex="0" title="Products" data-cb="${cb(el => openSwitcher(el))}">${GEM}<b>Joule Work</b></a><span class="jw-dummy" title="Nothing here is real. Data lives only in this browser.">DUMMY</span><span class="jw-rg"></span>
      ${item('conversations', 'Conversations', I('discussion-2'), `${base}/conversations`)}${item('spaces', 'Spaces', SPACES_SVG, `${base}/spaces`)}${item('develop', 'Develop', I('source-code'), `${base}/develop`)}<span class="jw-rg"></span>
      ${act('Notifications', I('bell'), news, n ? `<i class="jw-bdg">${n > 9 ? '9+' : n}</i>` : '')}
      ${act('Learning notes', I('lightbulb'), () => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); toast(document.body.classList.contains('nolearn') ? 'Learning notes hidden' : 'Learning notes shown'); })}
      <a class="jw-me" role="button" tabindex="0" title="${esc(S.me.name)}" data-cb="${cb(el => openProfile(el))}"><i class="jw-av">${esc(S.me.initials)}</i><span>${esc(S.me.name)}</span></a>
      ${act(ui.wide ? 'Collapse the navigation' : 'Expand the navigation', I(ui.wide ? 'close-command-field' : 'open-command-field'), () => { ui.wide = !ui.wide; render(); }, '', 'Collapse')}</nav>`;
  }
  function page(ctx) {
    st(); JW.watch(); JWF.wake(); JW.seed(); if (D.seed2) D.seed2(); JWL.wake();
    const area = ctx.parts[0] || 'develop'; if (ui.at !== ctx.hash) { ui.at = ctx.hash; ui.plist = false; }
    let r;
    if (area === 'conversations') r = JW.conversations(ctx);
    else if (area === 'spaces') r = spaces(ctx);
    else if (area === 'agent') r = agentPage(ctx);
    else r = JW.develop(ctx);
    return { full: true, cls: 'jw-page', html: `<div class="jw">${rail(area === 'agent' ? 'develop' : area)}${r.html}</div>`, after: r.after };
  }

  /* ---------------- Try now: the deployed agent ---------------- */
  function agentPage(ctx) {
    const s = st().solutions.find(x => x.id === ctx.parts[1]); if (!s) return { html: illus('UnableToLoad', 'Agent not found', '') };
    const a = s.assets.find(x => x.name === ctx.parts[2]) || s.assets[0]; const p = D.P[s.prof] || D.P.gen;
    const k = 'live:' + a.name; const msgs = s.tries[k] = s.tries[k] || [];
    const send = t => { t = String(t || '').trim(); if (!t) return; msgs.push({ r: 'u', t }); const r = JW.agentAnswer(s, t); msgs.push({ r: 'a', md: r.md, th: r.th }); if (window.PR) PR.emit('jw-try', { sol: s.name, prof: s.prof, text: t.slice(0, 300), tools: r.tools, reply: String(r.md || '').slice(0, 600), live: true }); commit(); };
    return { html: `<div class="jw-agent"><div class="jw-sh">${ib('nav-back', 'Back', () => go(`${base}/develop/${s.id}/deployment`))}<a class="jw-lnk" href="${base}/develop/${s.id}/deployment">${esc(s.name)}</a> / <b>${esc(a.name)}</b><span style="flex:1"></span>${ib('screen-split-one', 'Panel', () => { })}</div>
      <div class="jw-agb" id="jwAgLog"><div class="jw-agc"><div class="jw-agh"><span class="jw-gem lg">${I('ai')}</span><div><b>${esc(a.name)}</b><div class="jw-small">v1.0.0</div></div></div><p>${esc(s.intent.split('\n')[0])}</p><div class="jw-small">Endpoint</div><div class="mono jw-small" style="margin-bottom:1rem">https://${slug(a.name)}.cfapps.eu10.hana.ondemand.example/.well-known/agent.json</div><div class="jw-small">Skills</div><div class="jw-skb"><b>${esc(a.name)}</b><p class="jw-small">${esc(s.intent.split('\n')[0])}</p>${p.prompts.map(x => `<a class="jw-pchip" data-cb="${cb(() => send(x))}">${esc(x)}</a>`).join('')}</div></div>
      ${msgs.map(m => m.r === 'u' ? `<div class="jw-u"><div>${esc(m.t)}</div></div>` : `<div class="jw-md"><div class="jw-small blue">Thought for ${m.th} seconds</div>${md(m.md)}</div>`).join('')}</div>
      <div class="jw-tryin"><textarea id="jwAgIn" placeholder="Can I help with anything else?" data-enter="${cb(el => send(el.value))}"></textarea><div class="jw-descf"><span style="flex:1"></span>${ib('paper-plane', 'Send', () => send($('#jwAgIn').value), 'jw-send')}</div></div><p class="jw-ai">Joule uses AI. Verify results.</p></div>`, after: () => { const l = $('#jwAgLog'); if (l) l.scrollTop = l.scrollHeight; } };
  }

  /* drafting an agent intent with Joule Work (tutorial "Draft a Financial Close Recommendation Agent Intent"):
     turn 1 names the gap, turn 2 gives a structured breakdown and a paste-ready intent paragraph built from the message */
  const AREAS = [['accrual', 'accruals'], ['journal', 'journal entries'], ['reconcil', 'reconciliations'], ['intercompany', 'intercompany'], ['\\bfx\\b|foreign exchange|currency', 'FX'], ['sub-?ledger|tie-?out', 'sub-ledger-to-GL tie-outs']];
  function intentAnswer(c, text) {
    const t = text.toLowerCase(); const all = c.msgs.filter(m => m.r === 'u').map(m => m.t).join(' ').toLowerCase();
    const areas = AREAS.filter(([re]) => new RegExp(re).test(all)).map(a => a[1]);
    const wantsIntent = /\bintent\b/.test(t) && /(joule studio|paste|paragraph|shape)/.test(t);
    const closeQ = /\bclose\b|closing|period-end|month-end|year-end/.test(t) && areas.length >= 2;
    if (!wantsIntent && !closeQ) return false;
    const steps = ['Understand request', 'Check available agents and data access', 'Compose answer'];
    if (!wantsIntent) {
      c.msgs.push({ r: 'a', t: '', md: `It sounds like you are in the middle of the close with a lot in flight: ${areas.join(', ')}. You have the task list and the mechanics under control; what you need is a read on where things actually stand.\n\nI should be clear about a limit: **I don't have direct access to your live ledger balances, open items or real-time close status**, so I can't rank what needs your attention this hour from the actual numbers.\n\nWhat I can do now:\n\n- Give you a best-practice sequence for the remaining close days (cut-off checks, accrual reviews, intercompany matching, FX revaluation, sub-ledger tie-outs)\n- Point you to the standard reports for each area\n- Help you describe a dedicated agent that reads this data and gives you prioritized recommendations, so you can build it in Joule Studio\n\nWhich would help most?`, src: { steps } });
      if (window.PR) PR.emit('jw-msg', { kind: 'gap', areas, text: text.slice(0, 300) }); return true;
    }
    const nm = (/(?:agent|called|named)[,:]?\s+(?:a |an |the )?([A-Z][\w-]*(?:\s+[A-Z][\w-]*){1,5}\s+Agent)\b/.exec(text) || /\b([A-Z][\w-]*(?:\s+[A-Z][\w-]*){1,5}\s+Agent)\b/.exec(text) || [])[1] || 'Recommendation Agent';
    const has = re => re.test(t);
    const prio = [['material', 'materiality'], ['block', 'blocking dependencies'], ['deadline', 'deadline proximity'], ['risk', 'risk']].filter(([k]) => t.includes(k)).map(x => x[1]);
    const ar = areas.length ? areas : ['the areas you named'];
    const A = { name: nm, scope: ar, prio, tiers: has(/tier/), evidence: has(/evidence/), flag: has(/flag|overdue|off\b/), missing: has(/missing|guess/), recOnly: has(/only recommend|never post|recommend.{0,20}never|never (post|execute)/), next: has(/next thing|next action|single next/), short: has(/short|concise/) };
    const para = `Build the ${nm}, a dedicated agent for the financial controller that reads live close data across ${ar.length > 1 ? ar.slice(0, -1).join(', ') + ' and ' + ar.at(-1) : ar[0]} and tells the controller what to work on next and why. It ranks open items by ${prio.length ? (prio.length > 1 ? prio.slice(0, -1).join(', ') + ' and ' + prio.at(-1) : prio[0]) : 'their importance for the close'}${A.tiers ? ' and presents them in clear tiers' : ''}${A.evidence ? ' with the rationale and the evidence it used for every item' : ''}. ${A.flag ? 'It flags anything that looks off or is overdue. ' : ''}${A.missing ? 'When data is missing it says so instead of guessing. ' : ''}${A.recOnly ? 'It only recommends and never posts, executes or changes anything in the system. ' : ''}${A.short ? 'Its answers are short and ' : 'Its answers '}${A.next ? 'always end with the single next action the controller should take.' : 'end with a clear recommendation.'}`;
    const md0 = `Here is a structured breakdown of the agent you described, followed by a paste-ready intent paragraph.\n\n**Agent**\n\n- Name: ${nm}\n- Owner: you (financial controller)\n\n**Scope**\n\n${ar.map(x => `- ${x}`).join('\n')}\n\n**Prioritization**\n\n${(prio.length ? prio : ['not specified yet']).map(x => `- ${x}`).join('\n')}\n\n**Output format**\n\n- ${A.tiers ? 'Clear tiers' : 'Ranked list'}${A.evidence ? ', each item with rationale and cited evidence' : ''}\n- ${A.short ? 'Concise' : 'Plain'} answers${A.next ? ' that end with the single next action' : ''}\n\n**Guardrails**\n\n${[A.flag && 'Flags items that look off or are overdue', A.missing && 'Admits missing data instead of guessing', A.recOnly && 'Recommends only; never posts or executes'].filter(Boolean).map(x => `- ${x}`).join('\n') || '- none named yet'}\n\n**Intent statement (paste into Joule Studio)**\n\n> ${para}`;
    c.msgs.push({ r: 'a', t: '', md: md0, src: { steps } });
    if (window.PR) PR.emit('jw-msg', { kind: 'intent', name: nm, areas: ar, prio, anchors: Object.keys(A).filter(k => A[k] && (typeof A[k] !== 'object' || A[k].length)), para });
    return true;
  }
  JW.intentAnswer = intentAnswer;

  /* ---------------- Spaces: AI-generated dashboards made of sections and cards ---------------- */
  function cardsFor(topic) {
    const t = topic.toLowerCase(); const B = S.build || {}; const ai = S.ai || {};
    const sub = S.subaccounts || [];
    if (/ai|deploy|model|launchpad/.test(t)) { const deps = (ai.deployments || []); return { title: 'AI deployments', cards: [{ k: 'Summary', t: 'Summary', body: `<p>${deps.length} deployments in SAP AI Core, ${deps.filter(d => d.status === 'RUNNING').length} running.</p>` }, { k: 'KPI', t: 'Running deployments', kpi: deps.filter(d => d.status === 'RUNNING').length, of: deps.length }, { k: 'Table', t: 'Deployments', rows: deps.slice(0, 6).map(d => [d.id, d.rg, d.status]) , cols: ['ID', 'Resource group', 'Status'] }, { k: 'Action', t: 'Actions', links: [['Open SAP AI Launchpad', '#/launchpad'], ['Open ML Operations', '#/launchpad']] }] }; }
    if (/build|project|process|app/.test(t)) { const ps = B.projects || []; return { title: 'SAP Build projects', cards: [{ k: 'Summary', t: 'Summary', body: `<p>${ps.length} projects in SAP Build: ${[...new Set(ps.map(p => p.type))].join(', ')}.</p>` }, { k: 'KPI', t: 'Deployed projects', kpi: ps.filter(p => (p.versions || []).some(v => v.state === 'Deployed')).length, of: ps.length }, { k: 'Table', t: 'Projects', rows: ps.slice(0, 8).map(p => [p.name, p.type, (p.versions || []).some(v => v.state === 'Deployed') ? 'Deployed' : 'Draft']), cols: ['Name', 'Type', 'Status'] }, { k: 'Action', t: 'Actions', links: [['Open the SAP Build lobby', '#/build'], ['Open Monitoring', '#/build/monitoring']] }] }; }
    if (/leave|hr|absence|vacation/.test(t)) return { title: 'My leave', cards: [{ k: 'Summary', t: 'Summary', body: '<p>You have 12 days of leave left this year. 2 requests are pending approval.</p>' }, { k: 'KPI', t: 'Leave balance', kpi: 12, of: 25, unit: 'days' }, { k: 'Alert', t: 'Time-sensitive', body: '<p>5 days expire on 31 March if not taken.</p>' }, { k: 'Action', t: 'Actions', links: [['Request leave', '#/joule-studio/conversations']] }] };
    return { title: 'My BTP landscape', cards: [{ k: 'Summary', t: 'Summary', body: `<p>Global account with ${sub.length} subaccounts in ${[...new Set(sub.map(s => s.region))].length} regions.</p>` }, { k: 'KPI', t: 'Subaccounts', kpi: sub.length }, { k: 'Table', t: 'Subaccounts', rows: sub.map(s => [s.name, typeof region === 'function' ? region(s.region).label : s.region, (s.ents || []).length + ' entitlements']), cols: ['Name', 'Region', 'Entitlements'] }, { k: 'Insight', t: 'Insight', body: `<p>${sub.filter(s => !(s.users || []).length).length} subaccounts have no users yet.</p>` }, { k: 'Action', t: 'Actions', links: sub.slice(0, 3).map(s => [`Open ${s.name}`, `#/cockpit/sa/${s.id}/overview`]) }] };
  }
  function makeSpace(topic, convId) {
    const g = cardsFor(topic || 'landscape');
    const sp = { id: uid('sp'), title: g.title, at: now(), conv: convId || '', pin: false, msgs: [], secs: [{ id: uid('se'), title: 'Overview', cards: g.cards.filter(c => c.k !== 'Table').map(c => Object.assign({ id: uid('cd'), size: 1 }, c)) }, ...(g.cards.some(c => c.k === 'Table') ? [{ id: uid('se'), title: 'Details', cards: g.cards.filter(c => c.k === 'Table').map(c => Object.assign({ id: uid('cd'), size: 2 }, c)) }] : [])] };
    st().spaces.unshift(sp); return sp;
  }
  JW.makeSpace = makeSpace;
  function cardHtml(sp, se, c) {
    let body = c.body || '';
    if (c.k === 'KPI') body = `<div class="jw-kv">${c.kpi}<small>${c.unit ? ' ' + c.unit : ''}${c.of != null ? ` of ${c.of}` : ''}</small></div>${c.of ? `<div class="jw-bar"><span style="width:${Math.round(c.kpi / c.of * 100)}%"></span></div>` : ''}`;
    if (c.k === 'Table') body = `<table class="jw-tbl full"><thead><tr>${c.cols.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${c.rows.map(r => `<tr>${r.map(x => `<td>${esc(String(x))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${c.cols.length}" class="muted">No data</td></tr>`}</tbody></table>`;
    if (c.k === 'Action') body = (c.links || []).map(l => `<div><a class="jw-lnk" href="${l[1]}">${esc(l[0])}</a></div>`).join('');
    const ic = { Summary: 'document-text', KPI: 'kpi-corporate-performance', Table: 'table-view', Action: 'action', Insight: 'lightbulb', Alert: 'alert' }[c.k] || 'document';
    return `<div class="jw-spc ${c.k === 'Alert' ? 'alert' : ''} ${c.size > 1 ? 'w2' : ''}" data-cid="${c.id}"><div class="jw-spch">${I(ic)}<b>${esc(c.t)}</b><span style="flex:1"></span>${ib('overflow', 'Card actions', el => showMenu(el, [{ label: c.size > 1 ? 'Make smaller' : 'Make wider', icon: 'resize', fn: () => { c.size = c.size > 1 ? 1 : 2; commit(); } }, { label: 'Expand', icon: 'full-screen', fn: () => infoDlg(c.t, body, 'wide') }, { label: 'Ask Joule about this card', icon: 'ai', fn: () => { ui.spchat = true; render(); setTimeout(() => { const t = $('#jwSpIn'); if (t) { t.value = `Explain the card "${c.t}"`; t.focus(); } }, 50); } }, { label: 'Move to another section', icon: 'move', disabled: sp.secs.length < 2, fn: () => { const to = sp.secs.find(x => x !== se); se.cards = se.cards.filter(x => x !== c); to.cards.push(c); commit('Card moved'); } }, null, { label: 'Remove', icon: 'delete', fn: () => { se.cards = se.cards.filter(x => x !== c); commit('Card removed'); } }]))}</div><div class="jw-spcb">${body}</div></div>`;
  }
  function spaces(ctx) {
    const all = st().spaces; const sp = all.find(x => x.id === ctx.parts[1]);
    const list = all.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at.localeCompare(a.at));
    const spMenu = x => [{ label: x.pin ? 'Unpin' : 'Pin', icon: 'pushpin-off', fn: () => { x.pin = !x.pin; commit(); } }, { label: 'Rename', icon: 'edit', fn: () => form({ title: 'Rename Space', fields: [{ name: 't', label: 'Title', req: true, value: x.title }], submit: 'Save', onSubmit: v => { x.title = v.t; commit(); } }) }, null, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Space', `Delete the space "${esc(x.title)}"?`, () => { st().spaces = all.filter(y => y !== x); commit('Space deleted'); go(`${base}/spaces`); }, 'Delete', true) }];
    const newSpace = () => form({ title: 'New Space', intro: 'Describe what the space is for. Joule generates the first cards; you can add more by prompting.', fields: [{ name: 't', label: 'Create a space for…', req: true, placeholder: 'my BTP landscape / SAP Build projects / AI deployments / my leave' }], submit: 'Create', onSubmit: v => { const s = makeSpace(v.t); save(); go(`${base}/spaces/${s.id}`); } });
    const left = JW.listOn() ? `<aside class="jw-list"><div class="jw-lh"><span class="jw-lt">Spaces</span><ui5-button icon="add" id="jwNewSpace" data-cb="${cb(newSpace)}">New Space</ui5-button>${JW.listClose()}</div><div class="jw-cards">${list.map(x => `<div class="jw-cv ${x === sp ? 'sel' : ''}" data-cb="${cb(() => JW.pick(`${base}/spaces/${x.id}`))}">${x.pin ? I('pushpin-off', 'class="jw-pin"') : ''}<span class="jw-cvt">${esc(x.title)}</span>${ib('overflow', 'More', el => showMenu(el, spMenu(x)), 'jw-more')}<div class="jw-small">${JW.ago(x.at)}</div></div>`).join('') || '<p class="muted small" style="padding:0 1rem">No spaces yet. Choose New Space, or ask Joule to "create a space for …" in a conversation.</p>'}</div></aside>` : '';
    if (!sp) return { html: left + `<div class="jw-mid"><div class="jw-sh">${ib('screen-split-one', JW.listOn() ? 'Hide the spaces' : 'Show the spaces', JW.flipList, 'jw-sq')}<b class="jw-qt">Spaces</b></div>${learnBox()}${illus('NoEntries', 'Build a space once', 'Spaces are AI-generated dashboards. Cards refresh on demand.', `<ui5-button design="Emphasized" icon="add" data-cb="${cb(newSpace)}">New Space</ui5-button>`)}</div>` };
    const sendSp = t => {
      t = String(t || '').trim(); if (!t) return; sp.msgs.push({ r: 'u', t }); const l = t.toLowerCase();
      if (/remove|delete/.test(l)) { const se = sp.secs.find(s => s.cards.some(c => l.includes(c.t.toLowerCase()))); if (se) { const c = se.cards.find(c => l.includes(c.t.toLowerCase())); se.cards = se.cards.filter(x => x !== c); sp.msgs.push({ r: 'a', t: `I removed the card "${c.t}".` }); } else sp.msgs.push({ r: 'a', t: 'Which card should I remove? Name its title.' }); }
      else if (/explain|what does/.test(l)) { const c = sp.secs.flatMap(s => s.cards).find(c => l.includes(c.t.toLowerCase())); sp.msgs.push({ r: 'a', t: c ? `"${c.t}" is a ${c.k.toLowerCase()} card generated from the dummy data of this browser. It refreshes when you choose Refresh in the space menu.` : 'Name the card you want explained.' }); }
      else { const g = cardsFor(t); const c = g.cards.find(x => x.k === 'Table') || g.cards[0]; const se = sp.secs.find(s => s.title === 'Added by Joule') || (sp.secs.push({ id: uid('se'), title: 'Added by Joule', cards: [] }), sp.secs[sp.secs.length - 1]); se.cards.push(Object.assign({ id: uid('cd'), size: c.k === 'Table' ? 2 : 1 }, c, { t: c.k === 'Table' ? c.t : g.title })); sp.msgs.push({ r: 'a', t: `I added the card "${c.k === 'Table' ? c.t : g.title}" to the section "Added by Joule".` }); }
      sp.at = now(); commit();
    };
    const head = `<div class="jw-sh">${ib('screen-split-one', JW.listOn() ? 'Hide the spaces' : 'Show the spaces', JW.flipList, 'jw-sq')}${ib('menu', 'Jump to section', el => showMenu(el, sp.secs.map(se => ({ label: se.title, fn: () => document.getElementById('sec-' + se.id)?.scrollIntoView({ behavior: 'smooth' }) }))))}<b class="jw-qt">${esc(sp.title)}</b>${ib('overflow', 'More', el => showMenu(el, [{ label: 'Refresh cards', icon: 'refresh', fn: () => { const g = cardsFor(sp.title); sp.secs.forEach(se => se.cards.forEach(c => { const n = g.cards.find(x => x.k === c.k && x.t === c.t); if (n) Object.assign(c, n, { id: c.id, size: c.size }); })); commit('Cards refreshed'); } }, { label: 'Add section', icon: 'add', fn: () => form({ title: 'Add Section', fields: [{ name: 't', label: 'Title', req: true }], submit: 'Add', onSubmit: v => { sp.secs.push({ id: uid('se'), title: v.t, cards: [] }); commit(); } }) }, null, ...spMenu(sp)]))}<span style="flex:1"></span>${sp.conv ? ib('chain-link', 'Related conversation', () => go(`${base}/conversations/${sp.conv}`)) : ''}${ib('discussion-2', 'Conversation', () => { ui.spchat = !ui.spchat; render(); }, 'jw-sq ' + (ui.spchat ? 'on' : ''))}</div>`;
    const body = `<div class="jw-spb">${sp.secs.map((se, i) => { const col = (ui.secc || (ui.secc = {}))[se.id]; return `<section class="jw-sec" id="sec-${se.id}"><div class="jw-sech">${ib(col ? 'expand' : 'collapse', col ? 'Expand' : 'Collapse', () => { ui.secc[se.id] = !col; render(); })}<b>${esc(se.title)}</b><span class="jw-small">${plural(se.cards.length, 'card')}</span><span style="flex:1"></span>${ib('overflow', 'Section actions', el => showMenu(el, [{ label: 'Rename', icon: 'edit', fn: () => form({ title: 'Rename Section', fields: [{ name: 't', label: 'Title', req: true, value: se.title }], submit: 'Save', onSubmit: v => { se.title = v.t; commit(); } }) }, { label: 'Move up', icon: 'navigation-up-arrow', disabled: i === 0, fn: () => { sp.secs.splice(i, 1); sp.secs.splice(i - 1, 0, se); commit(); } }, { label: 'Move down', icon: 'navigation-down-arrow', disabled: i === sp.secs.length - 1, fn: () => { sp.secs.splice(i, 1); sp.secs.splice(i + 1, 0, se); commit(); } }, null, { label: 'Remove section', icon: 'delete', fn: () => { sp.secs.splice(i, 1); commit(); } }]))}</div>${col ? `<p class="jw-small" style="margin:.25rem 1rem">${se.cards.map(c => esc(c.t)).join(' · ')}</p>` : `<div class="jw-spg">${se.cards.map(c => cardHtml(sp, se, c)).join('') || '<p class="muted small">Empty section. Ask Joule to add a card.</p>'}</div>`}</section>`; }).join('')}
      ${ui.spchat ? '' : `<div class="jw-cin wide"><textarea id="jwSpIn" placeholder="Ask Joule to add, change or explain cards…" data-enter="${cb(el => sendSp(el.value))}"></textarea><div class="jw-descf"><span style="flex:1"></span>${ib('paper-plane', 'Send', () => sendSp($('#jwSpIn').value), 'jw-send')}</div></div>`}</div>`;
    const right = ui.spchat ? `<aside class="jw-chat"><div class="jw-cht">${esc(sp.title)}</div><div class="jw-log">${sp.msgs.map(m => m.r === 'u' ? `<div class="jw-u"><div>${esc(m.t)}</div></div>` : `<div class="jw-md"><p>${esc(m.t)}</p></div>`).join('') || '<p class="jw-small muted">Ask Joule to add a card ("add a card for SAP Build projects"), remove one, or explain one.</p>'}</div><div class="jw-cin"><textarea id="jwSpIn" placeholder="Message Joule..." data-enter="${cb(el => sendSp(el.value))}"></textarea><div class="jw-descf"><span style="flex:1"></span>${ib('paper-plane', 'Send', () => sendSp($('#jwSpIn').value), 'jw-send')}</div></div><p class="jw-ai">AI generated. Verify results.</p></aside>` : '';
    return { html: left + `<div class="jw-mid">${head}${body}</div>` + right };
  }
  function learnBox() { return `<div style="padding:1rem 1.5rem 0">${learn('<b>Joule Work</b> has three areas: <b>Conversations</b> (chat with Joule and @assistants), <b>Spaces</b> (dashboards Joule builds from your intent, made of sections and cards) and <b>Develop</b> (the new Joule Studio). Layout from SAP\'s design-system pages; the cards use this browser\'s dummy data.', 'guess')}</div>`; }

  // user › Settings: General and Develop (CLI Authorization with the personal Sign-in URL for jl login)
  function settingsDlg() {
    const { d, close } = dialogShell('Settings', 'wide'); let tab = 'Develop';
    const draw = () => {
      d.innerHTML = `<div class="jw-set"><div class="jw-setn">${['General', 'Develop'].map(x => `<a class="${x === tab ? 'on' : ''}" data-t="${x}">${x}</a>`).join('')}</div><div class="jw-setb">${tab === 'General' ? '<h3>General</h3><p><b>Language:</b> English</p><p><b>Theme:</b> SAP Horizon Morning</p><p><b>Time zone:</b> browser default</p>' : `<h3>CLI Authorization</h3><p class="jw-small">Use this Sign-in URL to log in with the Joule Studio CLI: <code>jl login '&lt;Sign-in URL&gt;'</code>. Keep it private: it identifies you.</p><div style="display:flex;gap:.5rem;align-items:center"><ui5-input id="jwCliUrl" readonly value="${esc(JLCLI.signUrl())}" style="flex:1"></ui5-input><ui5-button id="jwCliCopy" icon="copy">Copy</ui5-button></div>`}</div></div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="jwSetX">Close</ui5-button></div>`;
      $$('.jw-setn a', d).forEach(a => { a.onclick = () => { tab = a.dataset.t; draw(); }; }); $('#jwSetX', d).onclick = close;
      if ($('#jwCliCopy', d)) $('#jwCliCopy', d).onclick = () => { copy(JLCLI.signUrl()); if (window.PR) PR.emit('jw-settings', { what: 'cli-url' }); };
      if (tab === 'Develop' && window.PR) PR.emit('jw-settings', { what: 'develop' });
    };
    draw();
  }
  JW.settingsDlg = settingsDlg;
  Products['joule-studio'] = { title: 'Joule Work', shell: 'jw', homeHash: `${base}/develop`, page, profileMenu: () => window.JLCLI ? [{ label: 'Settings', icon: 'action-settings', fn: settingsDlg }] : [] };
})();
