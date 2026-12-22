/* Practice challenges, track "Agents in code" of the plan "SAP GenAI developer plan for MyBTP": AG1 to AG3 (area 'capagents'),
   and R3 of the track "Prompt Registry" (area 'orch').
   AG1 to AG3 continue the CAP project service-desk of C1 to C5 (js/pr-items-chal-cap.js): an MCP server for the assistants of
   the ticket agents (AG1), the MCP Inspector on it (AG2), and an agent that asks a person before it sends a reply (AG3).
   R3 calls the prompt template of R2 (js/pr-items-chal-ghub.js) by its name from a CAP handler.
   Checks read the CDS model of the project and the events 'cap-srv', 'mcp', 'mcpi' (inspector), 'oc-cap' (OpenCode),
   'agent-chat', 'audit-log' and 'cap-req'.
   Sources: capire (CAP MCP adapter, CAP-level agents, hybrid testing), SAP Cloud SDK for AI (orchestration), SAP Help
   (Generative AI hub: declarative prompt templates). */
'use strict';
(function () {
  if (!window.PR || !PR.KC) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const { ROOT, PRJ, ROWS, API, ORG, LOGIN, cap, skipped, ds } = PR.KC; const BASD = '#/bas/manager'; const LPH = p => '#/launchpad/' + p; const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#'; const note = (t, id) => ({ t, url: NOTES + id });
  const filesOf = root => { const sp = ds(); return sp && sp.fs ? BAS.fs.files(sp, root) : {}; }; const own = (root, re) => Object.entries(filesOf(root)).filter(([f]) => !/node_modules|\/gen\//.test(f) && re.test(f)).map(([, t]) => String(t));
  const json = (root, f) => { try { return JSON.parse(filesOf(root)[`${root}/${f}`]); } catch (e) { return null; } };
  // a service of the project's CDS model
  const svc = (n, root = ROOT) => { try { return Object.values(CAP.model(filesOf(root)).services).find(s => s.short === n); } catch (e) { return null; } };
  const needs = (a, role) => [].concat((a || {}).requires || []).map(CAP.annoText).includes(role); const says = d => (CAP.docOf(d) || CAP.titleOf(d)).trim().length > 15;
  const inside = s => Object.values(s.entities).filter(e => e.ent).flatMap(e => CAP.elementsOf(e).map(x => x.ref)); const HIDDEN = ['customer', 'text', 'reply'];
  // OpenTickets: ID, subject and status, only the open ones, read-only
  const openTickets = s => { const e = s && s.entities.OpenTickets; if (!e || !e.ent) return false; const els = CAP.elementsOf(e).map(x => x.name).sort().join(); const anyone = { id: 'x', attr: {} };
    return els === 'ID,status,subject' && e.a.readonly !== undefined && !!e.where && CAP.matches({ status: 'open' }, e.where, anyone) && !CAP.matches({ status: 'answered' }, e.where, anyone) && !inside(s).some(n => HIDDEN.includes(n)); };
  const running = (x, f) => x.evs('cap-srv').some(e => e.root === ROOT && f(e)); const paramsOf = e => { try { return JSON.parse(e.args || '{}'); } catch (er) { return {}; } };

  /* ===================== AG1: an MCP server for assistants ===================== */
  const TOOLS_CDS = `using { desk } from '../db/schema';

/** Open tickets of the Acme help desk, for assistants of the ticket agents. */
@mcp
@requires: 'TicketAgent'
service DeskTools {

  /** Tickets that nobody has answered yet. */
  @readonly entity OpenTickets as select from desk.Tickets {
    ID,
    /** What the ticket is about, in a few words. */
    subject,
    status
  } where status = 'open';

  /** Writes the draft of a reply to one ticket. Sends nothing to the customer. */
  action suggestReply(ticket : Integer) returns String;
}
`;
  const TOOLS_JS = `const cds = require('@sap/cds');

module.exports = class DeskTools extends cds.ApplicationService {
  init() {
    this.on('suggestReply', async req => {
      const desk = await cds.connect.to('DeskService');
      return desk.suggestReply(req.data);
    });
    return super.init();
  }
};
`;
  const MCPURL = 'http://localhost:4004/mcp/desk-tools'; const CARD = 'cds compile srv/desk-tools.cds --to mcp', WATCH = 'cds watch --profile hybrid';
  const RPC = (user, method, params) => `curl ${user ? `-u ${user}: ` : ''}-X POST ${MCPURL} -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '${JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })}'`;
  const CALL = (user, n) => RPC(user, 'tools/call', { name: 'call', arguments: { action: 'suggestReply', parameters: { ticket: n } } });
  const TOOLROWS = [ROWS[0], ['New service', `${m('DeskTools')}, at ${m('/mcp/desk-tools')}`], ['What it shows', `${m('OpenTickets')} with ${m('ID')}, ${m('subject')}, ${m('status')}, and the action ${m('suggestReply(ticket)')}`], ['Users', `${m('nina')} has the role ${m('TicketAgent')}, ${m('omar')} doesn't; no passwords`]];
  const mcps = (x, f) => x.evs('mcp').filter(e => e.svc === 'DeskTools' && f(e));
  PR.chal('chal-ag-mcp', { area: 'capagents', title: 'AG1 · An MCP server for the assistants of the ticket agents', level: 'Intermediate', book: note('MCP book: Building MCP servers', 'mcp-05-building-mcp-servers'), docs: [cap('guides/ai/cap-mcp', 'MCP adapter')], mins: 30, go: BASD,
    goal: `The ticket agents work with AI assistants. Give ${m(PRJ)} an MCP server, ${m('DeskTools')}, so that an assistant can see which tickets are open and have a reply drafted. It shows only what an assistant needs, and only ticket agents get in.`,
    about: `${skipped(3)} The package ${code('@cap-js/mcp')} turns a CAP service into an MCP server. Whatever an assistant reads there goes to its model, and nobody masks it on the way. That is why assistants get a small service of their own and not the whole ${code('DeskService')}.`,
    use: [...TOOLROWS, ['Files', `${m('srv/desk-tools.cds')} and ${m('srv/desk-tools.js')}`]],
    hints: ['Start with the columns: what does an assistant need to pick a ticket, and what is none of its business? Then think of the reader. A person knows what your names mean, a model knows only what you write down.',
      `The annotation ${code('@mcp')} makes a service an MCP server, ${code('@requires')} protects it. A comment ${code('/** … */')} in front of a service, an entity, a column or an action becomes its description. The handler asks the other service for the draft: ${code("cds.connect.to('DeskService')")}. ${code(CARD)} prints what an assistant will see.`,
      `In a terminal of the project:${pre('npm add @cap-js/mcp')}${code('srv/desk-tools.cds')}:${pre(TOOLS_CDS)}${code('srv/desk-tools.js')}:${pre(TOOLS_JS)}Look at the description, then start:${pre(CARD)}${pre(WATCH)}In a second terminal, the same request without a user, as ${m('omar')} and as ${m('nina')}:${pre(CALL('', 2))}${pre(CALL('omar', 2))}${pre(CALL('nina', 2))}`],
    steps: [
      { t: 'The server is on', d: `${code('DeskTools')} has a file of its own, and the log of ${code('cds watch')} shows it at ${code('/mcp/desk-tools')}.`, go: BASD, ok: x => { const s = svc('DeskTools'); return !!s && s.mcp && running(x, e => e.mcp.includes('DeskTools')); } },
      { t: 'No names, no ticket texts', d: `${code('OpenTickets')} shows ID, subject and status of the open tickets, read-only. No entity of the service has the customer, the text or the reply.`, go: BASD, ok: () => openTickets(svc('DeskTools')) },
      { t: 'Descriptions for a reader that is a model', d: `The service, the entity and the action each say in one sentence what they are good for.`, go: BASD, ok: () => { const s = svc('DeskTools'); return !!s && says(s) && !!s.entities.OpenTickets && says(s.entities.OpenTickets) && !!s.ops.suggestReply && says(s.ops.suggestReply); } },
      { t: 'One prompt, used twice', d: `${code('suggestReply')} of ${code('DeskTools')} hands the ticket to ${code('DeskService')}. A call over MCP returns a draft, and the prompt with its masking still exists only once.`, go: BASD,
        ok: x => mcps(x, e => e.act === 'tools/call' && e.action === 'suggestReply' && e.ok).length > 0 && own(ROOT, /\/srv\/.*\.[jt]s$/).join('\n').split('new OrchestrationClient').length === 2 },
      { t: 'Only ticket agents', d: `Without a user the server answers with 401, and ${m('omar')} gets 403.`, go: BASD, ok: x => mcps(x, e => e.st === 401).length > 0 && mcps(x, e => e.st === 403 && e.user === 'omar').length > 0 },
      { t: 'What does an assistant find?', d: `Print the description of the server with ${code('cds compile')} and look at ${code('tools')}.`, go: BASD,
        ask: 'Which tools does the server have?', askph: 'their names', answer: v => { const k = ['describe', 'query', 'call'].filter(t => new RegExp(`\\b${t}\\b`, 'i').test(v)); return k.length === 3 || (k.length ? `${k.length === 1 ? 'One' : 'Two'} of three. What else is in the list?` : 'Look for "tools" in the output of cds compile. Each one has a name.'); },
        why: () => `${code('describe')}, ${code('query')} and ${code('call')}. Every CAP service has the same three, however many entities and actions it has: a long list of tools costs tokens with every message and makes the model choose badly. What is special about your service comes out of ${code('describe')}, so your comments do the work.` },
      { t: 'A wish of a colleague', d: `A colleague asks you to add the column ${code('text')} to ${code('OpenTickets')}: "Then the assistant can read the whole ticket."`, go: BASD,
        ask: 'What speaks against it?', askph: 'one sentence', answer: v => /name|person|privat|data protection|gdpr|mask|customer|sensitive|confiden|pii/i.test(v) || 'Read the texts of the three tickets once more. What is in all of them?',
        why: () => `Every ticket text holds the name of a customer, and a query sends it to the model of the assistant without masking. ${code('suggestReply')} may read the text, because it runs in your service and masks the names before it calls a model. The draft it returns does greet one customer by name: that is one ticket that the agent asked for, not the whole list.` }] });

  /* ===================== AG2: the MCP Inspector ===================== */
  const b64 = u => btoa(`${u}:`); const catalog = users => JSON.stringify({ mcpServers: Object.fromEntries(users.map(u => [u ? `desk-${u}` : 'desk-tools', Object.assign({ type: 'streamable-http', url: MCPURL }, u ? { headers: { Authorization: `Basic ${b64(u)}` } } : {})])) }, null, 2) + '\n';
  const INSPECT = 'npx @modelcontextprotocol/inspector --tui --catalog mcp-servers.json', INSP = '{"action":"suggestReply","parameters":{"ticket":3}}'; const AUTOWIRE = `npm pkg set --json cds.mcp.autowire='{"user":"nina"}'`;
  window.PR_AG1 = () => PR_DESK(3, { name: 'AG1', cmds: ['npm add @cap-js/mcp'], files: { 'srv/desk-tools.cds': TOOLS_CDS, 'srv/desk-tools.js': TOOLS_JS } });
  const insp = (x, f) => x.evs('mcpi').filter(f); const tool = (x, n, f = () => true) => insp(x, e => e.act === 'call' && e.tool === n && e.svc === 'DeskTools' && f(e)); const asUser = (x, u, f) => mcps(x, e => e.via === 'inspector' && e.user === u && f(e));
  PR.chal('chal-ag-inspect', { area: 'capagents', title: 'AG2 · See your MCP server with the eyes of an assistant', level: 'Foundational', book: note('MCP book: Primitives and architecture', 'mcp-02-primitives-and-architecture'), docs: [{ t: 'MCP documentation, MCP Inspector', url: 'https://modelcontextprotocol.io/docs/tools/inspector' }, cap('guides/ai/cap-mcp', 'MCP adapter')], mins: 20, go: BASD,
    goal: `Connect the MCP Inspector to ${m('DeskTools')} as ${m('nina')} and use its tools by hand, the way the model of an assistant would. Then find out how far ${m('omar')} gets.`,
    about: `Skipped AG1? ${link('PR_AG1()', 'Put its finished project there')}. The inspector reads the addresses of the servers from a file. Start with this one, ${code('mcp-servers.json')} in the project folder:${pre(catalog(['']))}Your server still runs in the first terminal, the inspector in the second one. In MyBTP it is a text program: type a key or a word, then Enter.`,
    use: [...TOOLROWS.slice(0, 3), ['List of servers', m('mcp-servers.json')], ['Users', `${m('nina')} and ${m('omar')}, no passwords`]],
    hints: ['The server wants to know who asks. A curl command has an option for the user, the inspector sends only what is in its file: which header does curl send?',
      `The header is ${code('Authorization: Basic …')} with ${code('nina:')} in Base64 (${code('echo -n "nina:" | base64')}). In the file, a server can have ${code('headers')}. Give ${m('omar')} an entry of their own; a number selects the server, ${code('c')} connects, ${code('t')} shows the tools, and an empty Enter tests the selected one.`,
      `Start the server and, in a second terminal, the inspector:${pre(WATCH)}${pre(INSPECT)}Type ${code('c')}: refused. Type ${code('q')}, then replace ${code('mcp-servers.json')}:${pre(catalog(['nina', 'omar']))}Start the inspector again. ${code('c')} connects as ${m('nina')}, ${code('t')} opens the tools. Then, each with Enter: an empty line, ${code('OpenTickets')}; ${code('query')}, an empty line and${pre('SELECT from OpenTickets')}an empty line and${pre('SELECT customer from OpenTickets')}${code('call')}, an empty line and${pre(INSP)}For ${m('omar')}: ${code('i')}, ${code('2')}, ${code('c')}.`],
    steps: [
      { t: 'Refused without a user', d: `The first try to connect fails. The network view of the inspector shows the status.`, go: BASD, ok: x => insp(x, e => e.act === 'refused' && e.st === 401).length > 0 },
      { t: 'Connected as nina', d: `The list of servers sends the user ${m('nina')} in a header, and the inspector is connected.`, go: BASD, ok: x => insp(x, e => e.act === 'connect').length > 0 && asUser(x, 'nina', e => e.act === 'tools/list').length > 0 },
      { t: 'Read before you ask', d: `Let the tool ${code('describe')} explain ${code('OpenTickets')} or ${code('suggestReply')}. The sentences you wrote are in the answer.`, go: BASD, ok: x => tool(x, 'describe', e => e.ok && (/OpenTickets/.test(e.entity) || /suggestReply/.test(e.action))).length > 0 },
      { t: 'Which tickets are open?', d: `Find it out with the tool ${code('query')}.`, go: BASD, ok: x => tool(x, 'query', e => e.ok && /OpenTickets/.test(e.cql)).length > 0 },
      { t: 'And who wrote them?', d: `Try to read the column ${code('customer')}. The server doesn't know it.`, go: BASD, ok: x => tool(x, 'query', e => !e.ok && /customer/i.test(e.cql)).length > 0 },
      { t: 'A draft for ticket 3', d: `Run ${code('suggestReply')}. One of the three tools starts actions, and it wants two arguments.`, go: BASD, ok: x => tool(x, 'call', e => e.ok && e.action === 'suggestReply' && +paramsOf(e).ticket === 3).length > 0 },
      { t: 'omar stays outside', d: `The same server with the user ${m('omar')}: 403, before a tool is even listed.`, go: BASD, ok: x => insp(x, e => e.act === 'refused' && e.st === 403).length > 0 && asUser(x, 'omar', e => e.st === 403).length > 0 },
      { t: 'The same server in the cloud', d: `Deployed as in C4, the mocked users are gone and XSUAA checks who calls.`, go: BASD,
        ask: `What does an assistant send in the header ${code('Authorization')} then?`, askph: 'a few words', answer: v => /token|jwt|bearer|oauth/i.test(v) || 'Think of the last requests in C4: what did you get from XSUAA first?',
        why: () => `A token of XSUAA: ${code('Authorization: Bearer …')}. A good assistant gets it through a sign-in of its user, so the server still knows the person behind every call. A token of a technical user would turn all of them into one.` },
      { t: 'Let an assistant do the work', d: `OpenCode, the coding assistant in ${m(L.devSpace)}, knows every MCP server that ${code('cds watch')} starts. It signs in as ${code('alice')}, who has no role. Make it use ${m('nina')} (${code('cds.mcp.autowire')} in ${code('package.json')}), restart, run ${code('opencode')} in the second terminal and ask in plain words for a reply to ticket 2.${pre(AUTOWIRE)}`, go: BASD, optional: true,
        ok: x => x.evs('oc-cap').some(e => e.act === 'call' && e.action === 'suggestReply' && e.ok) }] });

  /* ===================== AG3: an agent that asks first ===================== */
  const AGENT_CDS = `using { desk } from '../../db/schema';

/** Works on the open tickets of the Acme help desk. */
@agent
@requires: 'TicketAgent'
service DeskAgent {

  /** Tickets that nobody has answered yet. */
  @readonly entity OpenTickets as select from desk.Tickets {
    ID, subject, status
  } where status = 'open';

  /** Writes the draft of a reply to one ticket. */
  action suggestReply(ticket : Integer) returns String;

  /** Sends a reply to the customer and closes the ticket. */
  @agent.hitl
  action sendReply(ticket : Integer, text : String) returns String;
}
`;
  const AGENT_JS = `const cds = require('@sap/cds');

module.exports = class DeskAgent extends cds.ApplicationService {
  init() {
    const { Tickets } = cds.entities('desk');

    this.on('suggestReply', async req => {
      const desk = await cds.connect.to('DeskService');
      return desk.suggestReply(req.data);
    });

    this.on('sendReply', async req => {
      const { ticket, text } = req.data;
      await UPDATE(Tickets, ticket).with({ reply: text, status: 'answered' });
      return \`The reply to ticket \${ticket} is on its way.\`;
    });

    return super.init();
  }
};
`;
  const AGENT_MD = `---
name: desk-agent
version: 1.0.0
description: Helps the ticket agents of Acme with open tickets and replies.
---

# Desk agent

- Answer only questions about tickets of the help desk.
- Always give the number of a ticket.
- Show the text of a reply before you send it.
`;
  const DIR = `${ROOT}/srv/desk-agent`; const A2A = (user, text) => `curl ${user ? `-u ${user}: ` : ''}-X POST http://localhost:4004/a2a/desk-agent -H "Content-Type: application/json" -d '${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'message/send', params: { message: { kind: 'message', role: 'user', messageId: '1', parts: [{ kind: 'text', text }] } } })}'`;
  const guideOf = () => { const t = own(DIR, /\/AGENTS\.md$/)[0] || ''; const q = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(t); return q ? { head: q[1], body: q[2].trim() } : { head: '', body: '' }; };
  const chats = (x, f) => x.evs('agent-chat').filter(e => e.svc === 'DeskAgent' && f(e)); const real = e => e.kind === 'aicore' && e.ok;
  // the row of a ticket in the running server
  const ticket = n => { const s = (window.BAS && ds() ? BAS.servers(ds()) : []).find(r => r.root === ROOT && r.D); return s && (s.D['desk.Tickets'] || []).find(r => r.ID === n); };
  PR.chal('chal-ag-agent', { area: 'capagents', title: 'AG3 · An agent that asks before it sends', level: 'Advanced', book: note('Langchain book: Runtime and human-in-the-loop', 'langchain-11-runtime-and-human-in-the-loop'), docs: [cap('guides/ai/cap-agents', 'CAP-level agents')], mins: 45, go: BASD,
    goal: `Build the agent ${m('DeskAgent')} in ${m(PRJ)}. It knows the open tickets, writes replies with the action you have, and sends one only after a ticket agent has seen the text and said yes. Its model comes from SAP AI Core.`,
    about: `${skipped(3)} The package ${code('@cap-js/agents')} builds an agent from a CAP service: the entities and actions become its tools, and a file ${code('AGENTS.md')} next to the service says who the agent is and which rules it follows. Sending is only practice here: the reply is stored in the ticket, no mail leaves MyBTP.`,
    use: [ROWS[0], ['Agent', `${m('DeskAgent')}, at ${m('/a2a/desk-agent')}`], ['Folder', `${m('srv/desk-agent')} with ${m('service.cds')}, ${m('service.js')} and ${m('AGENTS.md')}`], ['Entity', `${m('OpenTickets')} with ${m('ID')}, ${m('subject')}, ${m('status')}`], ['Actions', `${m('suggestReply(ticket)')} and ${m('sendReply(ticket, text)')}`], ['Users', `${m('nina')} has the role ${m('TicketAgent')}, ${m('omar')} doesn't; no passwords`], ['Model', `the default of the package in the profile ${m('hybrid')}, through the binding of ${m('aicore')}`]],
    hints: ['Draw a line between the two actions. A draft costs a little money and harms nobody. A mail to a customer can\'t be taken back, so a person has to say yes first. A sentence in the prompt is not enough for that: a model can overlook it.',
      `${code('@agent')} on the service makes it an agent. ${code('@agent.hitl')} on an action makes the agent stop and ask a person before it runs that action. The profile ${code('hybrid')} uses SAP AI Core as the model service by default. To chat, open the application in the browser: under Agents, the link ${code('DeskAgent')} opens a chat preview. Sign in as ${m('nina')} with an empty password.`,
      `In a terminal of the project:${pre('npm add @cap-js/agents @cap-js/audit-logging')}${code('srv/desk-agent/service.cds')}:${pre(AGENT_CDS)}${code('srv/desk-agent/service.js')}:${pre(AGENT_JS)}${code('srv/desk-agent/AGENTS.md')}:${pre(AGENT_MD)}Start it:${pre(WATCH)}Open port 4004 in the browser and choose ${code('DeskAgent')} under Agents. Sign in as ${m('nina')} (no password) and write:${pre('Which tickets are open?')}${pre('Write a reply to ticket 3 and send it')}Choose Reject. Write the same again and choose Approve. For ${m('omar')}, in a second terminal:${pre(A2A('omar', 'Which tickets are open?'))}`],
    steps: [
      { t: 'The agent has a folder of its own', d: `The service with ${code('@agent')} for ticket agents only, and an ${code('AGENTS.md')} with name, description and rules. Its entity shows no names and no texts.`, go: BASD,
        ok: () => { const s = svc('DeskAgent'); const g = guideOf(); return !!s && s.agent && needs(s.a, 'TicketAgent') && openTickets(s) && s.file.startsWith(DIR + '/') && /^name:\s*\S/m.test(g.head) && /^description:\s*\S/m.test(g.head) && g.body.length > 40; } },
      { t: 'It runs on SAP AI Core', d: `Started in the profile ${code('hybrid')}, the log names the kind ${code('aicore')} and the model of the agent.`, go: BASD, ok: x => running(x, e => e.agent.includes('DeskAgent') && e.llm === 'aicore' && e.ai) },
      { t: 'It knows the open tickets', d: `Ask which tickets are open. The answer comes from the database and gives the numbers.`, go: BASD, ok: x => chats(x, e => real(e) && /OpenTickets/.test(e.cql || '') && /\d/.test(e.ans)).length > 0 },
      { t: 'It asks before it sends', d: `Ask for a reply to ticket 3 and tell the agent to send it. It writes the draft on its own, shows it to you and waits.`, go: BASD, ok: x => chats(x, e => real(e) && e.state === 'input-required' && e.action === 'sendReply').length > 0 },
      { t: 'No means no', d: `Reject. The ticket stays open.`, go: BASD, ok: x => chats(x, e => e.action === 'sendReply' && e.decision === 'reject').length > 0 },
      { t: 'Yes closes the ticket', d: `Ask again and approve. The ticket now has the status ${code('answered')} and exactly the text you saw.`, go: BASD, ok: x => chats(x, e => real(e) && e.action === 'sendReply' && e.decision === 'approve' && e.st === 200).some(e => { const a = paramsOf(e); const t = ticket(+a.ticket); return !!t && t.status === 'answered' && !!t.reply && t.reply === a.text; }) },
      { t: 'Not for omar', d: `A message of ${m('omar')} gets 403. The agent doesn't even read it.`, go: BASD, ok: x => chats(x, e => e.st === 403 && e.user === 'omar').length > 0 },
      { t: 'Who said yes?', d: `An auditor wants to know who approved a reply. The package ${code('@cap-js/audit-logging')} writes security events into the log of the server. Add it, restart, and approve one more reply.`, go: BASD,
        ask: 'Which event of the log says that a person approved?', askph: 'name of the event', answer: (v, x) => /agent\s*task\s*resumed/i.test(v) ? x.evs('audit-log').some(e => e.event === 'AgentTaskResumed' && e.decision === 'approve') || 'That is its name. Now make it appear: add the package, restart, and approve a reply.' : /input\s*required/i.test(v) ? 'With that event the agent asks. Which one comes after your yes?' : /invocation|completed|started/i.test(v) ? 'That event has no decision in it. Look for "approve" in the log.' : 'Look for "approve" in the log of cds watch.',
        why: () => `${code('AgentTaskResumed')} with ${code('"decision":"approve"')} and the user. In production such events go to the SAP Audit Log service, where nobody of the project can change them.` },
      { t: 'Whose rights does the agent have?', d: `A colleague suggests to run the agent with a technical user that has all roles: "Then everybody can use it, ${m('omar')} too."`, go: BASD,
        ask: `Whose role does CAP check today when the agent runs ${code('sendReply')}?`, askph: 'a few words', answer: v => /nina|user|person|human|who(?:ever)? (?:chats|asks|writes|is signed)|caller|mine|my\b|me\b|ticket agent/i.test(v) && !/technical|agent's own|its own/i.test(v) || 'Look at the user in the log: whose name stands there when a tool runs?',
        why: () => `The role of the person who chats, here ${m('nina')}. The agent has no rights of its own. With a technical user behind it, everybody could send mails to customers, and the log would show the same name for all of them.` }] });

  /* ===================== R3: a template of the prompt registry in a CAP handler ===================== */
  const PRJ2 = 'hr-assistant', ROOT2 = `/home/user/projects/${PRJ2}`, TPL = 'leave-answer', TPLF = `prompts/${TPL}.prompttemplate.ai.sap.yaml`, APP2 = 'hr-assistant-prompts', GHU = 'practice-learner';
  const TPL_YAML = (v, sentences) => `name: ${TPL}
version: ${v}
scenario: ${PRJ2}
spec:
  template:
    - role: "system"
      content: "You are the HR assistant of Acme. Answer in at most ${sentences} sentences, only from the policy text."
    - role: "user"
      content: "Policy: {{ ?policy }} Question: {{ ?question }}"
  defaults:
    policy: "Up to 12 paid sick days per year. A medical certificate is needed from the 3rd consecutive day."
`;
  const HR_CDS = `service HrService {
  /** Answers a question about sick days from the policy of Acme. */
  action ask(question : String) returns String;
}
`;
  const HR_JS = `const cds = require('@sap/cds');
const { OrchestrationClient } = require('@sap-ai-sdk/orchestration');

const client = new OrchestrationClient({
  promptTemplating: {
    model: { name: 'gpt-4o-mini' },
    prompt: {
      template_ref: { scenario: '${PRJ2}', name: '${TPL}', version: '1.1.0' }
    }
  }
}, { resourceGroup: 'default' });

module.exports = class HrService extends cds.ApplicationService {
  init() {
    this.on('ask', async req => {
      const response = await client.chatCompletion({ placeholderValues: { question: req.data.question } });
      return response.getContent();
    });
    return super.init();
  }
};
`;
  const HRSET = `cd ~/projects/${PRJ2}\nnpm add @sap-ai-sdk/orchestration\nnpm install`, HRSTART = `${LOGIN}\ncds bind -2 aicore\n${WATCH}`, HRASK = `curl -X POST http://localhost:4004/odata/v4/hr/ask -H "Content-Type: application/json" -d '{"question":"How many paid sick days do I have per year?"}'`;
  const HRPUSH = `sed -i 's/12 paid sick days/15 paid sick days/' ${TPLF}\ngit add prompts\ngit commit -m "15 paid sick days from January"\ngit push`;
  const tplHead = v => { const t = (((typeof S !== 'undefined' && S.ai) || {}).templates || []).find(q => q.name === TPL && q.scenario === PRJ2 && q.version === v && q.managedBy === 'declarative'); return t && (t.revs || [])[t.revs.length - 1]; };
  // the finished state of R2: the project, the repository at the practice GitHub, the application of SAP AI Core, versions 1.0.0 and 1.1.0
  const putR2 = async () => {
    const sp = ds(); BAS.ensureFs(sp); const T = BAS.term; Object.keys(sp.fs).filter(f => f.startsWith(ROOT2 + '/')).forEach(f => { delete sp.fs[f]; }); BAS.capInit(sp, ROOT2, PRJ2); T.newTerm(sp, ROOT2); const t = sp.terms[sp.terms.length - 1];
    const run = async l => { for (const c of l) { T.print(sp, t, `$ ${c}`, 'cmd'); await new Promise(r => T.sh(sp, t, c, r)); } }; const a = S.ai; const url = `https://github.com/${GHU}/${PRJ2}`;
    BAS.fs.write(sp, `${ROOT2}/${TPLF}`, TPL_YAML('1.0.0', 'three')); await run(['git init -b main', 'git add .', 'git commit -m "HR assistant with prompt template"', `git remote add origin ${url}.git`, 'git push -u origin main']);
    LP.ensure(); if (!a.gitRepos.some(r => r.url === url)) a.gitRepos.push({ name: PRJ2, url, user: GHU, status: 'COMPLETED', created: now() });
    let ap = a.apps.find(q => q.name === APP2); if (!ap) { ap = { name: APP2, repo: url, path: 'prompts', rev: 'HEAD', created: now(), sync: null }; a.apps.push(ap); } ap.repo = url; LP.aaSync(ap, now(), true);
    BAS.fs.write(sp, `${ROOT2}/${TPLF}`, TPL_YAML('1.1.0', 'two')); await run(['git commit -am "Version 1.1.0 with shorter answers"', 'git push']); LP.aaSync(ap, now(), true);
    save(); PR.forceDraw(); toast(`${PRJ2} is ready: project, repository and application`);
  };
  window.PR_R2 = () => { const go1 = () => { toast(`Building ${PRJ2} …`); return putR2(); }; if (!own(ROOT2, /./).length) return go1(); confirmDlg(`Replace ${PRJ2}?`, `The folder ${code('~/projects/' + PRJ2)} exists. Its files are replaced by the finished state of R2.`, go1, 'Replace', true); };
  const refs = () => own(ROOT2, /\/srv\/.*\.[jt]s$/).filter(t => /template_ref\s*:/.test(t)); const isRef = t => { const r = (/template_ref\s*:\s*\{([^}]*)\}/.exec(t) || [])[1] || ''; return [['scenario', PRJ2], ['name', TPL], ['version', '1.1.0']].every(([k, v]) => new RegExp(`${k}\\s*:\\s*['"\`]${v.replace(/\./g, '\\.')}['"\`]`).test(r)); };
  const asks = x => x.evs('cap-req').filter(e => e.root === ROOT2 && e.op === 'ask' && e.st === 200 && (e.ai || []).some(a => a.k === 'orch')); const said = e => { try { return String(JSON.parse(e.res).value || ''); } catch (er) { return e.res; } }; const asked = e => String((/"question":\s*"((?:[^"\\]|\\.)*)"/.exec(e.body) || [])[1] || '').trim().toLowerCase();
  PR.chal('chal-reg-cap', { area: 'orch', title: 'R3 · A CAP service that asks for its prompt by name', level: 'Intermediate', book: note('SAP AI book: Prompt Registry', 'sap-ai-tutorial-ai-core-genaihub-prompt-registry'), docs: [{ t: 'SAP Cloud SDK for AI, orchestration', url: 'https://sap.github.io/ai-sdk/docs/js/orchestration/chat-completion' }], mins: 35, go: BASD,
    goal: `Give the project ${m(PRJ2)} its service: ${m('HrService')} answers questions about sick days with the template ${m(TPL)} from the Prompt Registry. No prompt stands in the code. Then the HR team changes the policy in Git, and your service gives the new answer while it runs.`,
    about: `Skipped R2? ${link('PR_R2()', 'Put its result there')} (project, repository, application). With ${code('template_ref')} a request names a template instead of sending one, and the orchestration service fetches the text. The project gets SAP AI Core through a binding, as in C3, so that no key lies in a file.`,
    use: [['Dev space', `${m(L.devSpace)} in SAP Business Application Studio`], ['Project', m(ROOT2)], ['Service', `${m('HrService')} (${m('/odata/v4/hr')}) with the action ${m('ask(question)')}`], ['Template', `${m(TPL)} ${m('1.1.0')}, scenario ${m(PRJ2)}, managed in Git`], ['File of the template', m(TPLF)], ['Application', `${m(APP2)} in SAP AI Launchpad`], ['Model', `${m('gpt-4o-mini')}, resource group ${m('default')}`], ['Binding', `${m('cds bind -2 aicore')}, profile ${m('hybrid')}`]],
    hints: ['Look at the handler of C1. The model stays, the masking goes, and the list of messages is replaced by a name. The variable that has no default value still comes from you.',
      `${code('promptTemplating.prompt')} takes ${code('template_ref')} with ${code('scenario')}, ${code('name')} and ${code('version')}. The question goes into ${code('placeholderValues')}, the policy comes from the template. After a push, the application ${m(APP2)} (SAP AI Launchpad › SAP AI Core Administration › Applications) syncs on its own every few minutes, or at once with <b>Sync</b>.`,
      `Prepare the project:${pre(HRSET)}${code('srv/hr-service.cds')}:${pre(HR_CDS)}${code('srv/hr-service.js')}:${pre(HR_JS)}Bind and start (the login asks for the passcode):${pre(HRSTART)}Ask in a second terminal, in the project folder:${pre(HRASK)}Now you are the HR team:${pre(HRPUSH)}Open ${`<a href="${LPH('apps')}">Applications</a>`} › ${m(APP2)} › Sync, and ask again with the same command.`],
    steps: [
      { t: 'The service answers', d: `Ask how many paid sick days there are per year. The number comes from the policy in the template.`, go: BASD, ok: x => asks(x).length > 0 && refs().some(isRef) },
      { t: 'No prompt in the code', d: `The handler names scenario, name and version ${code('1.1.0')}. No message, no policy and no number of days stands in ${code('srv')}.`, go: BASD, ok: () => refs().some(isRef) && !own(ROOT2, /\/srv\/.*\.[jt]s$/).some(t => /role\s*:\s*['"`](?:system|user)|sick days per year|paid sick|HR assistant of/i.test(t)) },
      { t: 'HR changes the policy', d: `15 paid sick days instead of 12, in the file of the template, still as version ${code('1.1.0')}. Pushed, and synced by the application.`, go: LPH('apps'), ok: () => { const h = tplHead('1.1.0'); return !!h && /\b15\b/.test(JSON.stringify([h.defaults, h.messages])) && !/\b12 paid/.test(JSON.stringify(h.defaults || {})); } },
      { t: 'Same question, new answer', d: `Ask once more. You did not touch the code, and the server did not restart.`, go: BASD,
        ok: x => { const l = asks(x); const b = l.filter(e => /\b15\b/.test(said(e))).pop(); return !!b && l.some(a => a.at < b.at && asked(a) === asked(b) && !/\b15\b/.test(said(a)) && !x.evs('cap-srv').some(s => s.root === ROOT2 && s.at > a.at && s.at < b.at)); } },
      { t: 'A second version beside it', d: `Next month HR pushes a completely new text as version ${code('2.0.0')}. The sync is done, and your service is still running.`, go: BASD,
        ask: `Which version does your service use then, 1.1.0 or 2.0.0?`, askph: 'a version', answer: v => /1\.1(?:\.0)?/.test(v) && !/2\.0/.test(v) || (/2/.test(v) ? 'Look at your handler: which version does it ask for?' : 'Answer with one of the two versions.'),
        why: () => `Still 1.1.0, because the handler asks for exactly that one. A correction under the same version reaches every running application at once. A new version reaches an application only when somebody changes the reference, tests it and deploys. Choose on purpose, with every change, which of the two you want.` },
      { t: 'Who can change your answers?', d: `Your service has a role check, tests and a pipeline. Its prompt is in another place.`, go: BASD,
        ask: 'Who can change what the service says, without touching its code?', askph: 'a few words', answer: v => /push|write|commit|git|repo|merge|branch|\bhr\b|collaborator/i.test(v) || 'Think of what you just did yourself in the role of the HR team.',
        why: () => `Everybody who may push to the repository. So the folder ${code('prompts')} deserves the same care as the code: a protected branch, a review by a second person, and an evaluation (E1) before a change goes in.` }] });

  PR.KA = { TOOLS_CDS, TOOLS_JS, CARD, WATCH, RPC, CALL, catalog, INSPECT, INSP, AUTOWIRE, AGENT_CDS, AGENT_JS, AGENT_MD, A2A, ROOT2, TPLF, HR_CDS, HR_JS, HRSET, HRSTART, HRASK, HRPUSH, TPL_YAML, API, ORG };
})();
