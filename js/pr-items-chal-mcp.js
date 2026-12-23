/* Practice challenges, track "MCP in Integration Suite" of the plan "SAP GenAI developer plan for MyBTP": M1 to M3 (area 'ismcp').
   M1 makes an MCP server from the OpenAPI file of an old HR back end and shapes its tools for a model, M2 opens it to one agent
   through the Developer Hub, M3 protects it with a surge protection for everybody and a quota for each agent.
   Everything runs in the subaccount Build-Dev with the Acme Leave API (js/is-mcpsys.js, file practice/is-mcp/leave-api-openapi.json).
   Its data fits the leave policy of the prompt challenges (Priya Sharma, ACM-20417).
   Checks read the saved server (a.data), its deployed copy (a.rt.snap), the call log of the gateway (IS.st().mcpLog)
   and the events of js/is-mcp*.js.
   Sources: SAP Help, Integration Suite (MCP server from an HTTP endpoint, tool simplification, Developer Hub credentials,
   Surge Protection, Quota, externalized parameters, MCP server charts). */
'use strict';
(function () {
  if (!window.PR || !window.IS || !IS.mcp) return;
  const M = IS.mcp; const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#'; const note = (t, id) => ({ t, url: NOTES + id }); const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`;
  const help = (slug, t) => ({ t: `SAP Help, ${t}`, url: `https://help.sap.com/docs/integration-suite/isuite-integrations-and-apis/${slug}` });
  const IS0 = '#/integration-suite/design/integrations', HUB = '#/integration-suite/devhub', BASD = '#/bas/manager', DESTS = '#/cockpit/sa/sa-build/destinations';
  const PKG = 'hr-agent-tools', SRV = 'leave_tools', DST = 'leave-api', PATH = '/hr/leave', PROD = 'HR Agent Tools', HR = 'HR Helpdesk Agent', TRAVEL = 'Travel Agent', PAY = 'Payroll Agent', PRIYA = 'ACM-20417';
  const LEAVE = IS.PRACTICE.LEAVE;

  /* ---------- the finished server ---------- */
  // operation of the API, the name the wizard gives it, and what an agent should see instead; hide/out: fields that only the back end needs
  const TOOLS = [
    { op: 'GET /employees/{employeeId}/leaveBalances', was: 'get_employees_employeeId_leaveBalances', name: 'get_leave_balance', title: 'Leave balance', desc: 'Returns how many leave days an employee has left in 2027, for each leave type. Use it before you promise or request days off.', hide: ['expand', 'format'], at: 'balances[].', out: ['timeAccountId', 'payrollArea', 'changedAt'] },
    { op: 'GET /employees/{employeeId}/leaveRequests', was: 'get_employees_employeeId_leaveRequests', name: 'list_leave_requests', title: 'Leave requests of an employee', desc: 'Lists the leave requests of one employee with dates, working days and status. Use it to see what is booked or still waits for approval.', hide: ['$top', '$skip', '$filter', '$orderby', 'expand', 'format'], at: 'leaveRequests[].', out: ['payrollArea', 'costCenter', 'changedAt'] },
    { op: 'POST /employees/{employeeId}/leaveRequests', was: 'post_employees_employeeId_leaveRequests', name: 'create_leave_request', title: 'Request leave', desc: 'Sends a leave request to the manager, who approves or rejects it. Use it only after the employee has confirmed the dates.', hide: ['costCenter', 'externalReference', 'sourceSystem', 'createdBy'], at: '', out: ['payrollArea', 'costCenter', 'changedAt'] },
    { op: 'GET /publicHolidays', was: 'get_publicHolidays', name: 'get_public_holidays', title: 'Public holidays', desc: 'Lists the public holidays of a country (DE or ES) in one year. They do not count as leave days.', hide: [], at: '', out: [] }];
  const CLOSED = ['9001', '9002']; const CODES = '0100 annual leave, 0110 unpaid leave, 0200 sick leave, 0610 parental leave';
  const POLICY = 'Rules of the Acme leave policy by topic. Topics: annual, sick, parental, booking';
  const ARGS = [['employee_id', 'Employee ID', 'For example ACM-20417'], ['first_day', 'First day', 'yyyy-MM-dd'], ['last_day', 'Last day', 'yyyy-MM-dd']];
  const PLAN = `Plan annual leave for {{employee_id}} from {{first_day}} to {{last_day}}.
Read the leave policy on annual leave and booking. Check the balance and the public holidays.
Tell me how many days it takes and how many are left. Send the request only after I have confirmed it.`;

  /* ---------- what exists ---------- */
  const art = () => IS.allArts().find(a => a.type === 'MCPServer' && a.name === SRV); const page = () => { const a = art(); return a ? IS.H('design', 'integrations', a._pkg, 'art', a.id) : IS0; };
  const running = a => !!a && !!a.rt && a.rt.status === 'Started' && !!a.rt.snap; const pols = () => { const a = art(); return running(a) ? a.rt.snap.policies : []; };
  const subOf = n => M.DH().subs.find(s => s.name === n); const prodOk = () => { const a = art(); return !!a && M.DH().products.some(p => p.name === PROD && p.status === 'Published' && p.arts.includes(a.id)); };
  const subOk = n => { const s = subOf(n); return !!s && s.kind === 'Agent' && M.subStatus(s) === 'Active' && M.prodsOf(s).some(p => p.name === PROD); };
  // calls of leave_tools since the start of the challenge; a load test writes one entry for equal calls (n)
  const calls = (x, f) => { const t = Date.parse(x.r.started) || 0; return (M.st().mcpLog || []).filter(e => e.name === SRV && e.t >= t && f(e)); }; const no = (st, pol) => e => e.st === st && e.pol === pol;
  const after = (a, b) => a.some(e => b.some(g => g.t > e.t)); // one of b came later than one of a
  const inTen = (x, n, f) => { const l = calls(x, f).sort((a, b) => a.t - b.t); return l.some((e, i) => { let c = 0; for (let j = i; j < l.length && l[j].t - e.t <= 1e4; j++) c += l[j].n || 1; return c >= n; }); };

  /* ---------- M1: what a good server looks like ---------- */
  const names = (sc) => M.schemaRows(sc).map(r => r.name); const inOf = t => M.schemaRows(M.toolDef(t).inputSchema); const outOf = t => names(M.toolDef(t).outputSchema);
  const NOISE = /^(expand|format|\$\w+|costCenter|externalReference|sourceSystem|createdBy)$/; const INTERNAL = /^(payrollArea|timeAccountId|changedAt|costCenter)$/;
  const four = d => M.tools(d).map(t => `${t.method} ${t.path}`).sort().join() === TOOLS.map(t => t.op).sort().join(); const toolBy = (d, op) => M.tools(d).find(t => `${t.method} ${t.path}` === op);
  const srcTitle = (d, t) => (M.opsFor(d).find(o => o.name === t.src) || {}).title || ''; const says = t => String(t || '').trim().length >= 40;
  const NEED = [
    four,
    d => four(d) && TOOLS.every(w => { const t = toolBy(d, w.op); return t.name === w.name && says(t.desc) && !!t.title && t.title !== srcTitle(d, t); }) && new Set(M.tools(d).map(t => t.desc.trim())).size === 4,
    d => four(d) && M.tools(d).every(t => !inOf(t).some(r => NOISE.test(r.name)) && !outOf(t).some(n => INTERNAL.test(n))),
    d => four(d) && M.tools(d).every(t => inOf(t).filter(r => r.name === 'leaveType').every(r => /annual/i.test(r.desc) && /sick/i.test(r.desc) && !(r.enum || []).some(v => CLOSED.includes(v)))),
    d => (d.resources || []).some(r => r.uri === 'api://policies/{topic}' && r.name === 'leave_policy' && ['annual', 'sick', 'parental', 'booking'].every(k => new RegExp(k, 'i').test(r.desc || ''))),
    d => (d.prompts || []).some(p => { const t = (p.msgs || []).map(y => y.text).join('\n'); const used = (t.match(/\{\{\s*[\w-]+\s*\}\}/g) || []).map(y => y.replace(/[{}\s]/g, '')); const a = (p.args || []).map(y => y.name); return p.name === 'plan_leave' && a.length >= 3 && a.every(n => used.includes(n)) && used.every(n => a.includes(n)) && /balance/i.test(t) && /policy|rules/i.test(t) && /confirm|agree|ask|approve|wait|ok(ay)?\b/i.test(t); }),
  ];
  const need = i => () => { const a = art(); return !!a && NEED[i](a.data); }; const what = d => JSON.stringify([d.tools, d.resources, d.prompts]);
  const live = () => { const a = art(); return running(a) && what(a.rt.snap) === what(a.data) && NEED.every(f => f(a.data)); };
  // the figure below the input fields of a tool: how much smaller the definition is than with every field of the source
  const bare = t => Object.assign({}, t, { hide: [], hideEnum: {}, hideOut: [], text: {}, textOut: {} }); const cut = t => Math.round((1 - M.tokens(M.toolDef(t)) / M.tokens(M.toolDef(bare(t)))) * 100);

  /* ---------- seeds for skipped challenges ---------- */
  const cell = () => { IS.access(); const s = M.st(); ['ci', 'apim'].forEach(id => { if (!IS.active(id)) s.caps[id] = { status: 'Active', at: now(), cfg: id === 'ci' ? { env: 'Non-Production', mq: false } : { hub: true, comp: false, env: 'Non-Production' } }; }); IS.giveRoles(['ci', 'apim']); if (M.icStatus() !== 'Active') Object.assign(s.ic, { status: 'Active', t: 0 }); };
  const pkg = (name, desc) => { const s = M.st(); let p = s.pkgs.find(x => x.name === name); if (!p) { p = IS.newPkg({ name, tech: name.replace(/\W/g, ''), desc }); s.pkgs.push(p); } return p; };
  const destination = () => { const sa = M.home(); if (sa.dests.some(d => d.name === DST)) return; sa.dests.push({ name: DST, type: 'HTTP', url: IS.LEAVE_URL, proxy: 'Internet', auth: 'BasicAuthentication', desc: 'Leave API of the HR back end', props: [], labels: [{ k: 'IntegrationCell.Include', v: 'true' }], f: { User: LEAVE.user, Password: LEAVE.pw } }); };
  function server() {
    const spec = JSON.stringify(IS.LEAVE_SPEC, null, 2); const ops = IS.opsOf(spec); const by = k => ops.find(o => `${o.method} ${o.path}` === k); let a = art(); const p = a ? IS.pkg(a._pkg) : pkg(PKG, 'MCP servers for agents of the HR department');
    if (!a) a = IS.newArt(p, { name: SRV, aid: SRV, type: 'MCPServer', profile: 'Integration Cell', desc: 'Leave balances, leave requests and public holidays' });
    a.data = M.inherit({ source: 'openapi', method: 'Upload', fname: 'leave-api-openapi.json', srcType: 'dest', url: '', dest: DST, relUrl: '', rtDest: '', api: '', spec, path: PATH, ver: '1.0.0', vhost: 'default',
      tools: TOOLS.map(w => { const t = Object.assign(M.toolOf(by(w.op)), { name: w.name, title: w.title, desc: w.desc, hide: w.hide.slice(), hideOut: w.out.map(o => w.at + o) }); if (M.schemaRows(t.inputSchema).some(r => r.path === 'leaveType')) { t.hideEnum = { leaveType: CLOSED.slice() }; t.text = { leaveType: CODES }; } return t; }),
      resources: [Object.assign(M.resOf(by('GET /policies/{topic}')), { name: 'leave_policy', title: 'Leave policy', desc: POLICY })],
      prompts: [{ name: 'plan_leave', title: 'Plan a leave', desc: 'Checks balance and policy, then prepares a leave request', args: ARGS.map(([name, title, desc]) => ({ name, title, desc, req: true })), msgs: [{ role: 'user', text: PLAN }] }], policies: M.defPolicies(), ext: {}, known: ops.map(o => o.name) });
    a.ext = {}; M.deploy(p, a); return a;
  }
  const product = (name, a, desc) => { const D = M.DH(); let p = D.products.find(x => x.name === name); if (!p) { p = { id: name.replace(/\s+/g, '_'), name, short: '', desc, desc__html: '', type: 'AI', at: now(), by: IS.me() }; D.products.push(p); } Object.assign(p, { arts: [a.id], meta: { [a.id]: IS.dv.meta(a) }, status: 'Published', pubAt: now(), modAt: now(), modBy: IS.me() }); return p; };
  const subscribe = (name, p, desc) => { const D = M.DH(); let s = D.subs.find(x => x.name === name); if (s) return s; const c = M.newCred(); s = { id: 's' + uid(), kind: 'Agent', name, short: '', desc, desc__html: '', cbUrl: '', dev: IS.me(), by: IS.me(), status: 'Active', t: Date.now() - 6e4, at: now(), modAt: now(), prod: p.id, prods: [p.id], creds: [c], key: c.key, secret: c.secret }; D.subs.push(s); return s; };
  // the other team of M2: an agent with valid credentials for a different product
  async function travelTeam() {
    if (subOf(TRAVEL) || !IS.icActive()) return; M.seedDests('remote'); const found = await M.discover({ dest: 'AcmeTravel', relUrl: '' }); if (found.err || subOf(TRAVEL)) return; const p = pkg('travel-agent-tools', 'MCP servers for agents of the travel team');
    let a = IS.allArts().find(x => x.name === 'travel_tools'); if (!a) { a = IS.newArt(p, { name: 'travel_tools', aid: 'travel_tools', type: 'MCPServer', profile: 'Integration Cell', desc: 'Trains, hotels and reservations of the travel agency' });
      a.data = M.inherit({ source: 'remote', method: '', fname: '', srcType: 'dest', url: '', dest: 'AcmeTravel', relUrl: '', rtDest: '', api: '', spec: '', path: '/travel/agent', ver: '1.0.0', vhost: 'default', tools: found.tools.filter(t => !/export/.test(t.name)).map(M.toolOf), resources: found.resources, prompts: found.prompts, policies: M.defPolicies(), ext: {}, known: found.tools.map(t => t.name) }); M.deploy(p, a); }
    subscribe(TRAVEL, product('Travel Tools', a, 'Search trains and hotels and reserve them for a day'), 'Plans business trips'); save();
  }
  const finish = t => { save(); render(); toast(t); PR.forceDraw(); };
  const putM1 = () => { cell(); destination(); server(); }; const putM2 = () => { if (!live()) putM1(); if (!prodOk()) product(PROD, art(), 'Tools for agents that answer questions about leave'); if (!subOf(HR)) subscribe(HR, M.DH().products.find(p => p.name === PROD), 'Answers questions about leave and sends leave requests'); };
  window.PR_IC = () => { cell(); finish('Integration Suite is ready: capabilities, roles and Integration Cell'); };
  window.PR_M1 = () => { const put = async () => { putM1(); await travelTeam(); finish(`${SRV} is deployed`); }; if (art()) confirmDlg(`Replace ${SRV}?`, `The MCP server ${code(SRV)} exists. It is replaced by the finished state of M1.`, put, 'Replace', true); else put(); };
  window.PR_M2 = async () => { putM2(); await travelTeam(); pay(); finish(`${PROD} is published, ${HR} and ${PAY} have credentials`); };
  const pay = () => { const p = M.DH().products.find(y => y.name === PROD && y.status === 'Published'); if (p && !subOf(PAY)) { subscribe(PAY, p, 'Compares leave days with the payroll'); save(); } };
  const ready = `New to Integration Suite in MyBTP? ${link('PR_IC()', 'Prepare it')}: both capabilities, your roles and the Integration Cell.`;

  /* ===================== M1: tools that an agent understands ===================== */
  const FILE = '<a href="practice/is-mcp/leave-api-openapi.json" download>leave-api-openapi.json</a>'; const HRAPI = ['Backends', 'Acme Leave API, a practice HR system']; const SERVER = ['MCP server', `${m(SRV)} in the package ${m(PKG)}, MCP Path ${m(PATH)}`];
  const WIKI = `Leave types
  0100  annual leave
  0110  unpaid leave
  0200  sick leave
  0610  parental leave
  9001, 9002  closed since 2024
Policy topics
  annual, sick, parental, booking
Lists
  short, an employee has a handful
  of requests a year`;
  const toolTexts = w => `<br><b>${code(w.name)}</b> (was ${code(w.was)}), Title "${esc(w.title)}"${pre(w.desc)}`; const hides = (w, l) => `${code(w.name)}: ${l.map(code).join(', ')}`;
  PR.chal('chal-mcp-tools', { area: 'ismcp', title: 'M1 · Tools that an agent understands', level: 'Intermediate', book: note('MCP book: Primitives and architecture', 'mcp-02-primitives-and-architecture'), docs: [help('create-mcp-server-from-http-endpoint', 'MCP server from an HTTP endpoint'), help('mcp-server-tool-simplification', 'tool simplification')], mins: 40, go: IS0,
    goal: `The HR helpdesk gets an agent that answers questions about leave and sends leave requests. Turn the old Leave API into the MCP server ${m(SRV)} for it: four tools that a model picks and fills in correctly, the leave policy as a resource, and a prompt for planning. The agent must not be able to approve, reject or cancel anything.`,
    about: `${ready} The Leave API has served other programs for ten years: one-word descriptions, codes, technical fields. A programmer who needs more opens the wiki. A model never does, it sees the definitions of the tools and nothing else. This is on the wiki page:${pre(WIKI)}`,
    use: [['OpenAPI file', FILE], ['Destination', `${m(DST)} in ${m(L.build)}: URL ${m(IS.LEAVE_URL)}, user ${m(LEAVE.user)}, password ${m(LEAVE.pw)}, label ${m('IntegrationCell.Include')} = ${m('true')}`], ['Package', m(PKG)], ['MCP server', `${m(SRV)}, MCP Path ${m(PATH)}`], ['Tools', TOOLS.map(t => m(t.name)).join(', ')], ['Resource', m('leave_policy')], ['Prompt', `${m('plan_leave')} with ${ARGS.map(a => m(a[0])).join(', ')}`], ['Developer Hub', null], ['Dev space', null], HRAPI],
    hints: ['Read the file as if it were all you know about the HR department of Acme. Which of the operations would you give to somebody on their first day, and what would you have to explain?',
      `At the bottom of the form of a destination is <b>Add Label</b>. In the wizard for the server choose <b>HTTP Endpoint with OpenAPI Specification</b>, the method <b>Upload</b> and, as source, the destination. Everything else is on the tab <b>MCP Configuration</b>. A tool has the tabs Details, Input Schema and Output Schema: each optional field has <b>Hide</b>, and the link in the column Values opens the codes. Resources and Prompts have an <b>Add</b> of their own. In a prompt you write an argument as ${code('{{name}}')}.`,
      list(`Cockpit › ${m(L.build)} › Connectivity › Destinations › <b>Create</b> › From Scratch: Name ${m(DST)}, Type HTTP, URL ${m(IS.LEAVE_URL)}, Proxy Type Internet, Authentication BasicAuthentication, User ${m(LEAVE.user)}, Password ${m(LEAVE.pw)}. <b>Add Label</b>: ${m('IntegrationCell.Include')} = ${m('true')} › <b>Create</b>.`,
        `Integration Suite › Design › Integrations and APIs › <b>Create</b>: Name ${m(PKG)} and a short description › <b>Save</b>. Then <b>Edit</b> › Artifacts › <b>Add</b> › MCP Server.`,
        `HTTP Endpoint with OpenAPI Specification › Next. Method Upload, the file ${FILE}, Source Destination, Destination ${m(DST)} (value help), Name ${m(SRV)}, MCP Path ${m(PATH)} › Next.`,
        `Tick these four operations › <b>Add</b>: ${TOOLS.map(t => code(t.was)).join(', ')}.`,
        `<b>Edit</b> › MCP Configuration › Tools › Details of each tool: Name, Title and Description.${TOOLS.map(toolTexts).join('')}`,
        `Input Schema › <b>Hide</b>: ${TOOLS.filter(t => t.hide.length).map(t => hides(t, t.hide)).join('; ')}. Output Schema › <b>Hide</b>: ${TOOLS.filter(t => t.out.length).map(t => hides(t, t.out)).join('; ')}.`,
        `Input Schema of ${code('get_leave_balance')} and of ${code('create_leave_request')}, field ${code('leaveType')}: open the link under Values, clear ${code('9001')} and ${code('9002')} › Confirm. Description:${pre(CODES)}`,
        `Resources › <b>Add</b>: tick ${code('get_policies_topic')} › Add. Name ${m('leave_policy')}, Description:${pre(POLICY)}`,
        `Prompts › <b>Add</b>: Name ${m('plan_leave')}, Title "Plan a leave" › Next. <b>Add Argument</b> three times: ${ARGS.map(a => m(a[0])).join(', ')}, all required › Next. Message of the user:${pre(PLAN)}<b>Add</b>.`,
        `<b>Save</b>, then <b>Deploy</b> › Deploy.`)],
    steps: [
      { t: 'The gateway can reach the Leave API', d: `The destination ${m(DST)} has the user and the password of the API, and Integration Suite is allowed to use it.`, go: DESTS,
        ok: () => { const d = ((M.home() || {}).dests || []).find(y => y.name === DST); return !!d && M.inCell(d) && String(d.url || '').replace(/\/$/, '') === IS.LEAVE_URL && d.auth === 'BasicAuthentication' && d.f.User === LEAVE.user && d.f.Password === LEAVE.pw; } },
      { t: 'An MCP server made from the file', d: `${m(SRV)} is in the package ${m(PKG)}. It knows the destination, not the password, and clients will call it at ${code(PATH)}.`, go: page,
        ok: () => { const a = art(); return !!a && a.data.source === 'openapi' && a.data.srcType === 'dest' && a.data.dest === DST && a.data.path === PATH && (IS.pkg(a._pkg) || {}).name === PKG; } },
      { t: 'Four tools out of eleven operations', d: `The agent can read balances, requests and public holidays, and it can ask for leave. It can't approve, reject or cancel, and it can't browse the employees.`, go: page, ok: need(0) },
      { t: 'Names and descriptions for a model', d: `Every tool has the name from the list below. Title and description say what you get and when to use it. "Create" says neither.`, go: page, ok: need(1) },
      { t: 'Fields that only the back end needs are gone', d: `No tool offers paging, output formats, cost centres or source systems, and none lets an agent write somebody else's name into ${code('createdBy')}. No answer carries payroll areas, cost centres, internal account numbers or change dates.`, go: page, ok: need(2) },
      { t: 'Codes that mean something', d: `Where an agent chooses a ${code('leaveType')}, the description explains the codes, and the two closed ones can't be chosen.`, go: page, ok: need(3) },
      { t: 'The leave policy, one topic at a time', d: `The resource ${m('leave_policy')} is a template with the URI ${code('api://policies/{topic}')}. A client can't guess the topics, so the description names all four.`, go: page, ok: need(4) },
      { t: 'A prompt for planning', d: `${m('plan_leave')} takes the employee and the two dates and uses all three in its text. It tells the agent to look at the balance and the policy first, and to ask before it sends a request.`, go: page, ok: need(5) },
      { t: 'Saved and deployed', d: `The Integration Cell runs exactly what you see in the editor.`, go: page, ok: live },
      { t: 'What did it save?', d: `An agent sends the definitions of all its tools to its model, with every single request. Below the input fields of a tool you see how many tokens its definition takes.`, go: page,
        ask: `By how many percent did the definition of ${code('list_leave_requests')} shrink?`, askph: 'a number', answer: v => { const a = art(); const t = a && toolBy(a.data, TOOLS[1].op); if (!t) return 'Finish the tools first.'; const n = parseFloat((/\d+([.,]\d+)?/.exec(v) || [''])[0].replace(',', '.')); if (Number.isNaN(n)) return 'Answer with a number.'; return Math.abs(n - cut(t)) <= 1 || (n === M.tokens(M.toolDef(t)) ? 'That is the number of tokens it takes now. The percentage stands right behind it.' : 'Open the tool › Input Schema and read the line "Definition for the agent".'); },
        why: () => { const d = art().data; const sum = l => l.reduce((n, t) => n + M.tokens(M.toolDef(t)), 0); const all = sum(M.opsFor(d).map(M.toolOf)); const mine = sum(M.tools(d)); return `The eleven operations as they came out of the file take about ${fmtNum(all)} tokens, your four tools about ${fmtNum(mine)}. In a conversation with ten requests to the model the difference is paid ten times. The second gain is not on the bill: with four clear tools a model rarely picks the wrong one.`; } }] });

  /* ===================== M2: one agent gets in ===================== */
  const RPC = (method, params) => JSON.stringify(Object.assign({ jsonrpc: '2.0', id: 1, method }, params ? { params } : {})); const CALL = (name, args) => RPC('tools/call', { name, arguments: args });
  const TOKEN = (v, who) => `${v}=$(curl -s -X POST '<Token URL>' \\
  --data-urlencode 'grant_type=client_credentials' \\
  --data-urlencode 'client_id=<Key${who}>' \\
  --data-urlencode 'client_secret=<Secret${who}>' | jq -r .access_token)`;
  const POST = (tok, body, end) => `curl -s ${end ? '' : '-i '}-X POST "$URL"${tok ? ` -H "Authorization: Bearer $${tok}"` : ''} -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '${body}'${end || ''}`;
  const LISTB = RPC('tools/list'), BALB = CALL('get_leave_balance', { employeeId: PRIYA }), REQB = CALL('create_leave_request', { employeeId: PRIYA, leaveType: '0100', startDate: '2027-03-15', endDate: '2027-03-19' });
  const TEXT = " | jq -r '.result.content[0].text' | jq"; const skipped = (n, fn) => `Skipped ${n}? ${link(fn, 'Put the finished server there')}.`;
  const rotated = x => { const s = subOf(HR); if (!s || M.credsOf(s).length !== 1) return false; const ev = x.r.ev || []; const key = M.credsOf(s)[0].key; const hub = act => e => e.t === 'dh-sub' && e.name === HR && e.act === act; const i = ev.findIndex(hub('credential-added')); const j = ev.findIndex((e, n) => n > i && e.t === 'is-gw' && e.status === 200 && e.key === key); return i >= 0 && j > i && ev.some((e, n) => n > j && hub('credential-deleted')(e)); };
  PR.chal('chal-mcp-hub', { area: 'ismcp', title: 'M2 · One agent gets in, everybody else stays out', level: 'Intermediate', book: note('MCP book: Deployment and building a client', 'mcp-06-deployment-and-building-a-client'), docs: [{ t: 'SAP Help, subscribe for an agent', url: 'https://help.sap.com/docs/SAP_INTEGRATION_SUITE/9519789d5664487f8b9cd89eba514477/f74f47d2b2944f9dbc645bc179e2d4e1.html?version=CLOUD' }, help('invoke-mcp-server-artifact-by-obtaining-credentials-via-developer-hub', 'call an MCP server with these credentials'), help('manage-credentials', 'manage credentials')], mins: 40, go: HUB,
    onStart: () => { delete M.st().leave; save(); travelTeam(); }, // the HR system starts with its first data, the other team is there
    goal: `The agent of the HR helpdesk is ready. Offer ${m(SRV)} in the Developer Hub, give this one agent credentials of its own and prove that nobody else gets in. Then let it do its first job: Priya Sharma would like to take off 15 to 19 March 2027.`,
    about: `${skipped('M1', 'PR_M1()')} You play two teams here: the API team publishes, the agent team subscribes. A third team was faster than you, so your list of subscriptions already has ${m(TRAVEL)}, with credentials for ${m('Travel Tools')}. An MCP server answers JSON-RPC requests that arrive with POST. You can send them with the MCP Inspector, or with curl and a body like this one:${pre(LISTB)}${pre(BALB)}`,
    use: [SERVER, ['Product', m(PROD)], ['Subscriptions', `${m(HR)} (yours), ${m(TRAVEL)} (the other team)`], ['Employee', `Priya Sharma, ${m(PRIYA)}; manager Daniel Weber`], ['Leave', `annual leave ${m('0100')}, ${m('2027-03-15')} to ${m('2027-03-19')}`], HRAPI],
    hints: ['The gateway asks two questions: who are you, and are you allowed in here? 401 is a no to the first one, 403 to the second. Which of your three requests fails at which question?',
      `Publish in <b>Admin Center › Content</b>, tab AI Artifacts of your system. The product page has <b>Subscribe</b>. The subscription shows Token URL, Key and Secret, and the plus icon next to Credentials adds a second pair. In a terminal of ${m('MyDevSpace')} you turn them into a token with curl and send it as ${code('Authorization: Bearer …')}. Keep keys and secrets in single quotes, they contain characters such as ${code('$')} and ${code('|')}.`,
      list(`Integration Suite › <b>Engage</b> › Admin Center › Content › your system › AI Artifacts: tick ${m(SRV)} › <b>Create Product</b>, Name ${m(PROD)} › <b>Publish</b>. Scheduled Requests › Refresh until Success.`,
        `Title at the top left › ${m(PROD)} › <b>Subscribe</b> › Create New Subscription for Agent: Name ${m(HR)} › <b>Create</b>. Refresh until the status is Active.`,
        `Terminal in ${m('MyDevSpace')}. Set the address (copy the MCP URL of ${m(SRV)}), then ask without a token: 401.${pre("URL='<MCP URL>'")}${pre(POST('', LISTB))}`,
        `Get a token with the credentials of ${m(HR)} and ask again: your four tools.${pre(TOKEN('T1', ''))}${pre(POST('T1', LISTB, " | jq -r '.result.tools[].name'"))}`,
        `My Workspace › Subscriptions › Agents › ${m(TRAVEL)}: the same two commands with its Key and Secret: 403.${pre(TOKEN('T2', ' of Travel Agent'))}${pre(POST('T2', LISTB))}`,
        `The balance and the request:${pre(POST('T1', BALB, TEXT))}${pre(POST('T1', REQB, TEXT))}`,
        `My Workspace › ${m(HR)} › Credentials › <b>+</b> › Generate, then Refresh. Get a token with the new Key and Secret into ${code('T3')} and call a tool with it. Only then delete the first credential (Delete, Refresh).${pre(TOKEN('T3', ' of the second credential'))}${pre(POST('T3', BALB, TEXT))}`,
        `The user is in the destination ${m(DST)}.`)],
    steps: [
      { t: 'On offer in the Developer Hub', d: `The product ${m(PROD)} is published and contains ${m(SRV)}.`, go: HUB + '/admin/content', ok: prodOk },
      { t: 'Credentials for one agent', d: `${m(HR)} is an active subscription of the product. It is an agent, not an application.`, go: HUB, ok: () => subOk(HR) },
      { t: 'Without a token', d: `Ask ${m(SRV)} for its tools without any credentials. What is the status of the answer?`, go: BASD, ok: x => calls(x, e => e.st === 401 && !e.agent).length > 0 },
      { t: 'With a token', d: `The same request with a token of ${m(HR)} brings back your four tools.`, go: BASD, ok: x => calls(x, e => e.m === 'tools/list' && e.st === 200 && e.agent === HR).length > 0 },
      { t: 'With a token of the travel team', d: `${m(TRAVEL)} has valid credentials as well. Get a token with them and try your server.`, go: HUB + '/workspace', ok: x => calls(x, e => e.st === 403 && e.agent === TRAVEL).length > 0 },
      { t: 'Is there enough leave?', d: `Call ${code('get_leave_balance')} for Priya Sharma, ${m(PRIYA)}, as ${m(HR)}.`, go: BASD,
        ask: 'How many days of annual leave does Priya have left?', askph: 'a number', answer: (v, x) => { if (!calls(x, e => e.tool === 'get_leave_balance' && e.st === 200 && e.agent === HR).length) return `No answer of get_leave_balance for ${HR} yet. Call the tool first.`; const n = Number((/\d+/.exec(v) || [''])[0]); return n === M.leaveLeft(PRIYA) || (n === 12 && M.leaveLeft(PRIYA) === 7) || (n === 10 ? 'That is the sick leave (0200). Annual leave is 0100.' : 'Look at the entry with leaveType 0100 and its field remaining.'); },
        why: () => '12 of 27: the entitlement of 25 days, 2 days carried over from 2026, and 15 days are booked for August. The agent knew which entry to read, because your description explains the code 0100.' },
      { t: 'The first job', d: `Request annual leave from 15 to 19 March 2027 with ${code('create_leave_request')}. The request stays PENDING until her manager, Daniel Weber, has decided. That is why the agent has no tool to approve it.`, go: BASD,
        ok: x => calls(x, e => e.tool === 'create_leave_request' && e.st < 300 && e.agent === HR).length > 0 && ((M.st().leave || {}).reqs || []).some(r => r.employeeId === PRIYA && r.leaveType === '0100' && r.startDate === '2027-03-15' && r.endDate === '2027-03-19' && r.status === 'PENDING') },
      { t: 'New credentials without a break', d: `Credentials have to change now and then, and the agent may not stand still for it. Give ${m(HR)} a second pair, call a tool with it, and only then delete the first pair.`, go: HUB + '/workspace', ok: rotated },
      { t: 'Whom does the HR system see?', d: `Priya's request is in the HR system now. The agent signed in at the gateway with its own key. Who signed in at the Leave API?`, go: DESTS,
        ask: 'Which user sent the request to the Leave API?', askph: 'a user name', answer: v => /svc[-_ ]?leave/i.test(v) || (/priya|acm-?20417/i.test(v) ? 'It would be good if it were Priya. Look at the destination: whose user and password does the gateway send?' : /agent|sb-/i.test(v) ? 'That is what the gateway sees. Behind it the destination takes over.' : 'The answer is in the destination leave-api.'),
        why: () => `${code('svc-leave')}, for every agent and every employee. The gateway knows the agent, but the HR system sees one technical user and can't tell who asked. So nobody stops the agent from reading the balance of a colleague: another employee number is enough. Two ways out: the code of the agent takes the number from the signed-in user, never from the chat. Or the user is passed on to the back end, for example with a destination of the type ${code('OAuth2SAMLBearerAssertion')} or ${code('OAuth2JWTBearer')}.` }] });

  /* ===================== M3: an agent that runs wild ===================== */
  const BAL = `BAL='${BALB}'`; const POSTB = (tok, end) => POST(tok, BALB, end).replace(`'${BALB}'`, '"$BAL"'); const ONLY = t => `curl -s -o /dev/null -w "${t}%{http_code}\\n" `; // -w prints the status, the answer itself goes to /dev/null
  const LOOP = (tok, n, more) => `for i in {1..${n}}; do ${POSTB(tok, ' ').replace('curl -s ', ONLY('')).trim()}${more || ''}; done | sort | uniq -c`; const ms = p => Number(p.dur) * (M.UNIT_MS[p.unit] || 0); const IDENT = '${context.authn.getClientID()}'; const TITLE = { auth: 'Authentication', oidc: 'Authentication', authz: 'Authorization', surge: 'Surge Protection', quota: 'Quota' };
  const surge = () => pols().find(p => p.k === 'surge' && Number(p.calls) === 20 && ms(p) === 1e4 && p.onError !== 'Continue'); const quota = n => pols().find(p => p.k === 'quota' && Number(p.calls) === n && ms(p) === 36e5 && /getClientID\(\)/.test(p.ident || '') && p.onError !== 'Continue');
  const refused = f => { const n = {}; (M.st().mcpLog || []).filter(e => e.name === SRV && e.err === 'policy' && f(e)).forEach(e => { const k = TITLE[e.pol] || e.pol; n[k] = (n[k] || 0) + (e.n || 1); }); return Object.entries(n).sort((a, b) => b[1] - a[1]); };
  PR.chal('chal-mcp-limits', { area: 'ismcp', title: 'M3 · Stop an agent that runs wild', level: 'Advanced', book: note('MCP book: Deployment and building a client', 'mcp-06-deployment-and-building-a-client'), docs: [help('surge-protection', 'Surge Protection'), help('add-quota-policy-to-api-endpoint', 'Quota'), help('configure-externalized-parameters', 'externalized parameters'), help('mcp-server-charts', 'MCP server charts')], mins: 45, go: IS0,
    onStart: pay, // a second agent uses the same product
    goal: `Last night an agent got stuck in a loop. It asked for the same leave balance thousands of times, and the HR system became slow for everybody. HR now sets two limits: the Leave API gets at most 20 requests in ten seconds, whoever sends them, and no agent gets more than 30 calls an hour. Build both into ${m(SRV)} and prove that they hold.`,
    about: `${skipped('M2', 'PR_M2()')} Meanwhile a second agent uses your product: ${m(PAY)}, see My Workspace › Subscriptions › Agents. You will need tokens of both agents. A loop in the terminal sends one call after the other and counts the answers by status:${pre(BAL)}${pre(LOOP('T1', 30))}Here ${code('$URL')} is the MCP URL and ${code('$T1')} the token of ${m(HR)}.`,
    use: [SERVER, ['Agents', `${m(HR)} and ${m(PAY)}, both subscribed to ${m(PROD)}`], ['Limit for everybody', `${m('20')} calls in ${m('10')} seconds`], ['Limit for each agent', `${m('30')} calls in ${m('1')} hour`], HRAPI],
    hints: ['One limit protects the back end, the other one is a fair share for each agent. Only one of them has to know who is calling. And a loop doesn\'t have to be fast to be expensive.',
      `Both policies are under <b>Traffic Management</b> on the tab Policies. ${code(IDENT)} stands for the client ID of the token. In the mode Dynamic an hour starts with the first call of the agent. To use up a quota without touching the other limit, let the loop pause: ${code('sleep 0.6')}. A field of a policy becomes a parameter with <b>Externalize</b>; later <b>Configure</b> changes its value.`,
      list(`Tokens of both agents, in one terminal:${pre("URL='<MCP URL>'")}${pre(TOKEN('T1', ' of HR Helpdesk Agent'))}${pre(TOKEN('T2', ' of Payroll Agent'))}The loop before you change anything:${pre(BAL)}${pre(LOOP('T1', 30))}`,
        `Start the MCP Inspector in a second terminal:${pre('npx @modelcontextprotocol/inspector')}Add ${m(SRV)} with its MCP URL and a header ${code('Authorization')} = ${code('Bearer <token>')} (${code('echo $T1')} prints the token), connect it and count the requests on the tab Network.`,
        `${m(SRV)} › <b>Edit</b> › Policies › Traffic Management › <b>Surge Protection</b>. Configure for Surge: Calls ${m('20')}, Duration ${m('10')}, Unit seconds › Save › Deploy.`,
        `The same loop again. Wait ten seconds, then one call:${pre(POSTB('T1', TEXT))}`,
        `The loop, and one call of the other agent right behind it:${pre(`${LOOP('T1', 30)}; ${POSTB('T2', ' ').replace('curl -s ', ONLY('Payroll Agent: ')).trim()}`)}`,
        `Edit › Policies › Traffic Management › <b>Quota</b>. Configure for Quota: Mode Dynamic, Calls ${m('30')}, Duration ${m('1')}, Unit hour, Quota Identifier:${pre(IDENT)}Save › Deploy.`,
        `A slow loop, then the other agent:${pre(LOOP('T1', 35, '; sleep 0.6'))}${pre(POSTB('T2', TEXT))}`,
        `Edit › Policies › Quota › Configure for Quota › <b>Externalize</b>: Parameter ${m('{{calls_per_hour}}')} for Calls, default ${m('30')} › OK › Save. Then <b>Configure</b>: ${m('60')} › Save, and Deploy.`,
        `Analyze › type MCP Server › <b>Health</b> › MCP Policy Errors.`)],
    steps: [
      { t: 'Nothing stops a loop yet', d: `Do this before you change the server: send 30 calls in a row as ${m(HR)}. All of them get through.`, go: BASD, ok: x => inTen(x, 30, e => e.agent === HR && e.st === 200) },
      { t: 'What does a normal client need?', d: `A limit that is too low locks out the wrong people. Connect the MCP Inspector to ${m(SRV)} and look at its tab Network.`, go: BASD,
        ask: 'How many HTTP requests does the Inspector send just to connect?', askph: 'a number', answer: v => { const n = Number((/\d+/.exec(v) || [''])[0]); return n === 7 || (n === 6 ? 'Almost. One of them is a GET and gets the answer 405.' : 'Connect, then count the requests on the tab Network before you call a tool.'); },
        why: () => `7: ${code('initialize')}, the notification that the client is ready, a GET that asks for an event stream, and one list each for tools, resources, resource templates and prompts. The policies count all of them. With a limit of 5 requests in ten seconds this client could never connect. 20 leaves room for a few clients at the same time.` },
      { t: 'A ceiling for everybody', d: `The Integration Cell lets at most 20 requests in ten seconds through to ${m(SRV)}.`, go: page, ok: () => !!surge() },
      { t: 'The loop hits the ceiling', d: `The same loop again. Some calls come back with 429, and ten seconds later a single call works as if nothing had happened.`, go: BASD, ok: x => after(calls(x, no(429, 'surge')), calls(x, e => e.agent === HR && e.m === 'tools/call' && e.st === 200)) },
      { t: 'Who else pays for the loop?', d: `Let ${m(HR)} loop once more, and send one single call of ${m(PAY)} right behind it.`, go: BASD,
        ask: `Which status does ${m(PAY)} get?`, askph: 'a number', answer: (v, x) => { if (!calls(x, e => e.agent === PAY && no(429, 'surge')(e)).length) return `Not tried yet: the call of ${PAY} has to arrive within ten seconds after the loop. Put both commands into one line, with a semicolon between them.`; return /429/.test(v) || 'Look at the status of its answer.'; },
        why: () => `429, for its very first call. Surge Protection counts what arrives and doesn't ask who sent it. It protects the back end. It doesn't protect the agents from each other: one loop locks out all of them.` },
      { t: 'A fair share for each agent', d: `A quota of 30 calls an hour is deployed, and every agent has a counter of its own.`, go: page, ok: () => !!quota(30) || !!quota(60) },
      { t: 'One agent is done, the other works on', d: `One of the two agents has used up its hour, and the quota refuses its calls. The other one still gets answers.`, go: BASD,
        ok: x => { const l = calls(x, no(429, 'quota')); return l.some(e => calls(x, g => g.t > e.t && g.agent && g.agent !== e.agent && g.m === 'tools/call' && g.st === 200).length > 0); } },
      { t: 'Two pairs of credentials', d: `In M2 you gave an agent a second pair of credentials to change them without a break.`, go: page,
        ask: 'How many calls an hour can an agent make that has two pairs?', askph: 'a number', answer: v => { const n = Number((/\d+/.exec(v) || [''])[0]); return n === 60 || (n === 30 ? 'That would be fair. But what exactly does the quota identifier stand for?' : 'Look at the quota identifier: which value does it count, and how many of them does this agent have?'); },
        why: () => `60. The quota counts client IDs, and every pair has its own. For the few hours of a change that is fine. Delete the old pair afterwards, or an agent finds out that it can double its share.` },
      { t: 'A limit that operations can change', d: `The HR system gets faster hardware. Operations should be able to react without an integration developer: make the number of calls in the quota a parameter. Then raise it to 60 with <b>Configure</b>, outside the editor, and deploy.`, go: page,
        ok: () => { const a = art(); if (!a) return false; const q = a.data.policies.find(p => p.k === 'quota'); const k = q && M.extOf(q.calls); return !!k && Number((a.ext || {})[k]) === 60 && !!quota(60); } },
      { t: 'Who said no?', d: `Open <b>Analyze</b> and look at the MCP servers: which policy refused calls of ${m(SRV)}, and how often?`, go: '#/integration-suite/analyze?type=mcp&page=health',
        ask: 'Which policy refused the most calls?', askph: 'its name', answer: (v, x) => { const t = Date.parse(x.r.started) || 0; const top = [refused(() => true)[0], refused(e => e.t >= t)[0]].filter(Boolean).map(e => e[0].split(' ')[0].toLowerCase()); if (!top.length) return 'No call was refused yet. Finish the steps above first.'; return top.some(k => v.toLowerCase().includes(k)) || 'Look at the chart MCP Policy Errors on the page Health.'; },
        why: () => { const l = refused(() => true); return `${l.map(([k, n]) => `${k}: ${fmtNum(n)}`).join(', ')}. Each policy tells its own story. Many refusals by Surge Protection mean a loop, or a limit that is too low for normal work. The quota shows who needs a bigger share. Refusals by Authentication are often tokens that have expired, and Authorization shows clients that knock at the wrong door.`; } }] });

  PR.KM = { SEED: { cell, pkg, product, subscribe }, LOOP, POST, POSTB, TOKEN, TEXT, BAL, TOOLS, CLOSED, CODES, POLICY, ARGS, PLAN, LISTB, BALB, REQB, IDENT, NAMES: { PKG, SRV, DST, PATH, PROD, HR, TRAVEL, PAY, PRIYA } };
})();
