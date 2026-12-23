/* MCP servers of Joule agents in Joule Studio, classic edition (window.SB.mcp): the dialog Add MCP Server with the review of the tools, the rows of
   the agent editor, and the calls of an agent at runtime. Structure and rules after SAP Help "Add MCP Servers to Your Joule Agent"; SAP shows no
   picture of this dialog.
   A server is a destination of the subaccount Build-Dev that is registered in the control tower and has the additional property
   sap-joule-studio-mcp-server = true. The two practice servers of the tutorials (SB.MCP in js/sb-s4.js) have an address that nobody answers: their tools
   and answers stand there. Every other server gets real requests, JSON-RPC over Streamable HTTP, through DST.send (js/dest-call.js): the MCP
   gateway of SAP Integration Suite, or an app in Cloud Foundry with the CAP MCP adapter.
   One entry of agent.mcp: { id, name, desc, dest, path, ns, timeout, query: [{ k, v }], tools: [names], defs: [{ name, desc, ins }] }. Entries from
   before this file have only name, desc, dest and tools.
   - discover({ dest, path, query, timeout }): { tools: [{ name, desc, schema }] } or { err }; a promise for servers that get requests
   - run({ … }): a generator for DST.run, one request of a person to an agent; the practice model plans with the tools that the servers list */
'use strict';
(function () {
  const M = SB.mcp = {}; const PROP = 'sap-joule-studio-mcp-server'; const AGENT = 'Joule Agent Runtime/1.0';
  const sa = () => Cockpit.SA('sa-build'); const cockpit = n => ((sa() || {}).dests || []).find(d => d.name === n); const fixed = n => (SB.MCP || {})[n];
  M.live = x => !fixed(x.dest);
  // the destinations of the control tower that are meant for MCP servers
  M.dests = () => (S.build.dests || []).map(d => d.name).filter(n => { const d = cockpit(n); return !!d && (d.props || []).some(p => p.k === PROP && String(p.v).trim() === 'true'); });

  /* ---------- rules for a server ---------- */
  // these types need a person at a browser, or a person whose token is exchanged. An agent calls its tools without one
  const PERSON = ['OAuth2AuthorizationCode', 'OAuth2SAMLBearerAssertion', 'SAMLAssertion', 'PrincipalPropagation', 'OAuth2UserTokenExchange', 'OAuth2TokenExchange', 'OAuth2TechnicalUserPropagation'];
  M.problem = n => {
    const d = cockpit(n); if (!d) return `The subaccount ${(sa() || {}).name || 'of Joule Studio'} has no destination with this name.`;
    let u; try { u = new URL(d.url); } catch (e) { return `${d.url || 'The empty address'} is not a valid address.`; }
    if (u.protocol !== 'https:') return 'Joule Studio calls MCP servers only with https.';
    if (/\/mcp\/?$/.test(u.pathname)) return 'The URL of the destination ends in /mcp. Leave this part out there: it belongs into the field Path of the MCP server.';
    return PERSON.includes(d.auth) ? `The authentication ${d.auth} needs a signed-in person. Use one that works without, best OAuth2ClientCredentials.` : '';
  };
  M.pathErr = p => (!p ? 'Enter a path' : p[0] !== '/' ? 'The path starts with a /' : /[?:=.]/.test(p) ? 'The path must not contain the characters ? : = .' : /\s/.test(p) ? 'The path must not contain spaces' : '');
  const pathOf = x => x.path || '/mcp';
  const address = x => { const q = (x.query || []).filter(y => y.k); return pathOf(x) + (q.length ? '?' + q.map(y => `${encodeURIComponent(y.k)}=${encodeURIComponent(y.v || '')}`).join('&') : ''); };
  // without a namespace of its own a server gets one from the names of project, agent and server
  M.nsOf = (p, a, x) => x.ns || [p && p.name, a.name, x.name].filter(Boolean).map(t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).join('_');

  /* ---------- requests ---------- */
  const within = (r, secs) => {
    if (!r || typeof r.then !== 'function') return r; let t; const late = new Promise(ok => { t = setTimeout(() => ok({ status: 0, error: `The server gave no answer within ${plural(secs, 'second')}.` }), secs * 1000); });
    return Promise.race([r, late]).finally(() => clearTimeout(t));
  };
  // one message for the server: { status, body } or { status: 0, error }, or a promise of it
  const post = (x, msg) => {
    const d = cockpit(x.dest); const r = DST.send(sa(), d, d.auth === 'OAuth2JWTBearer' ? S.me.email : '', 'POST', address(x), Object.assign({ jsonrpc: '2.0' }, msg), { 'user-agent': AGENT, accept: 'application/json, text/event-stream' });
    return within(DST.then(r, y => { const z = IS.mcp.unwrap(y); if (typeof z.body !== 'string') return z; try { return Object.assign({}, z, { body: JSON.parse(z.body) }); } catch (e) { return z; } }), +x.timeout || 200);
  };
  const good = r => r.status >= 200 && r.status < 300;
  // why a request did not work, in one sentence
  const why = r => {
    const b = r.body; const e = b && typeof b === 'object' ? b.error || b.message : b; const t = String((e && typeof e === 'object' ? e.message : e && b.error_description) || e || '').trim().slice(0, 300);
    return !r.status ? r.error || 'Nobody answers at this address.' : good(r) ? t || 'The answer is not one of an MCP server.' : `The server answered ${r.status}${t ? `: ${t}` : ''}`;
  };
  function* connect(x) {
    const p = M.problem(x.dest) || M.pathErr(pathOf(x)); if (p) return { err: p };
    const hello = yield post(x, { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'joule-agent', version: '1.0' } } }); if (!good(hello) || !(hello.body || {}).result) return { err: why(hello), status: hello.status };
    yield post(x, { method: 'notifications/initialized' }); const tools = []; let cursor;
    do { const l = yield post(x, { id: 2, method: 'tools/list', params: cursor ? { cursor } : {} }); if (!good(l) || !(l.body || {}).result) return { err: why(l), status: l.status }; tools.push(...(l.body.result.tools || [])); cursor = l.body.result.nextCursor; } while (cursor && tools.length < 500);
    return { tools: tools.map(t => ({ name: t.name, desc: t.description || t.title || '', schema: t.inputSchema || {} })) };
  }
  M.discover = x => {
    const f = fixed(x.dest); if (!f) return DST.run(connect(x));
    return pathOf(x) === '/mcp' ? { tools: f.map(t => ({ name: t.name, desc: t.desc, schema: { type: 'object', properties: t.input ? { [t.input]: { type: 'string' } } : {} } })) } : { err: 'The server answered 404: Not Found', status: 404 };
  };
  // one call of a tool: { text, isError }, or { down } when the server did not get as far as the tool
  function* call(x, name, args, id) {
    const r = yield post(x, { id, method: 'tools/call', params: { name, arguments: args } }); const b = r.body || {};
    if (good(r) && b.result) return { text: (b.result.content || []).map(c => c.text || '').filter(Boolean).join('\n') || (b.result.structuredContent ? JSON.stringify(b.result.structuredContent) : ''), isError: !!b.result.isError };
    return good(r) && b.error ? { text: `MCP error ${b.error.code}: ${b.error.message}`, isError: true } : { down: why(r) };
  }

  /* ---------- an agent at work ---------- */
  // the next turn of the model: tools of a data service are planned over several turns, other tools run once each
  const next = o => FakeLLM.agent.next(o) || FakeLLM.agent.other(o);
  /* req = { p, a, text, system, conv, limit (thinking steps), fit(server) = how well its texts fit the request, kids and ev = the timeline }.
     A server is opened once per conversation, so its list of tools stays the same until a new chat. After a question of the agent the next message
     completes the request. The result: { text, tools } or null, when the request has nothing to do with the tools */
  M.run = function* (req) {
    const { a, conv, kids, ev, limit } = req; const box = conv.mcp = conv.mcp || {}; const seen = conv.mcpSteps = conv.mcpSteps || []; const servers = a.mcp.filter(M.live).sort((x, y) => req.fit(y) - req.fit(x)); let down = '', id = seen.length + 2, turns = 0;
    const user = conv.mcpAsk && !/\?\s*$/.test(req.text) ? `${conv.mcpAsk} ${/^\W*\d+\W*$/.test(req.text) ? 'number ' : ''}${req.text}` : req.text; delete conv.mcpAsk;
    const timed = function* (te, g) { const t0 = Date.now(); const r = yield* g; te.ms = Math.max(1, Date.now() - t0); return r; };
    for (const x of servers) {
      if (box[x.id || x.name]) continue; const te = ev(kids, `MCP server: ${x.name}`, 'chain-link', { tkind: 'MCP Server', ref: x.dest, inputs: { destination: x.dest, path: pathOf(x) } });
      const r = yield* timed(te, connect(x)); if (!r.err) { box[x.id || x.name] = r.tools; te.outputs = { tools: r.tools.map(t => t.name) }; continue; }
      te.err = `Unable to find MCP server tools for destination "${x.dest}". ${r.err}`; down = down || `I cannot reach the tools of "${x.name}" right now. ${r.err}`;
    }
    for (const x of servers) {
      const key = x.id || x.name; const defs = box[key]; if (!defs) continue; const tools = defs.map(t => ({ name: t.name, description: t.desc, inputSchema: t.schema })); const past = seen.filter(s => s.srv === key); const steps = [];
      for (;;) {
        const r = next({ system: req.system, user, tools, steps, past }); if (!r) break; const names = [...new Set(steps.map(s => s.name))]; if (r.open) conv.mcpAsk = user; if (r.text) return { text: r.text, tools: names };
        if (turns++ >= limit) return { text: `I stopped after ${limit} thinking steps, the limit in my model settings, and the work is not finished. So far I have called ${names.map(n => `${n} ${plural(steps.filter(s => s.name === n).length, 'time')}`).join(', ')}.`, tools: names };
        for (const c of r.calls) {
          const te = ev(kids, `Tool call: ${c.name}`, 'chain-link', { tkind: 'MCP', ref: `${x.name}/${c.name}`, inputs: { namespace: M.nsOf(req.p, a, x), arguments: c.args } }); const o = yield* timed(te, call(x, c.name, c.args, ++id));
          if (o.down) { te.err = o.down; delete box[key]; return { text: `${steps.length ? `I could not finish: the` : 'The'} tools of "${x.name}" do not answer right now. ${o.down}`, tools: names }; }
          if (o.isError) te.err = o.text; te.outputs = { result: o.text }; const s = { srv: key, name: c.name, args: c.args, text: o.text.slice(0, 4000), isError: o.isError }; steps.push(s); seen.push(s); if (seen.length > 30) seen.shift();
        }
      }
    }
    return down ? { text: down, tools: [] } : null;
  };

  /* ---------- the agent editor ---------- */
  M.rows = (a, ro, changed) => (!a.mcp.length ? '<p class="muted small">No MCP servers yet.</p>' : `<div class="ja-tr head"><span></span><span>Name</span><span>Description and tools</span><span>Destination</span><span></span></div>${a.mcp.map((x, i) => `<div class="ja-tr"><span class="pa-ki grey md"><ui5-icon name="chain-link"></ui5-icon></span><b>${esc(x.name)}</b>
    <div>${esc(x.desc || '')}<div class="jmcp-tags">${(x.tools || []).map(t => `<span title="${esc(((x.defs || []).find(d => d.name === t) || {}).desc || '')}">${esc(t)}</span>`).join('')}</div></div>
    <div>${esc(x.dest)}<div class="small muted">Path ${esc(pathOf(x))}${x.ns ? `, namespace ${esc(x.ns)}` : ''}</div></div>
    <span>${ro ? '' : `<ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => M.dlg(a, x, changed))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { a.mcp.splice(i, 1); changed(); })}"></ui5-button>`}</span></div>`).join('')}`);

  /* the dialog: Add MCP Server, or Edit MCP Server for the entry x. The tools are read as soon as a destination is chosen, and again after a change
     of the path or of a query parameter. Only the box with the tools is drawn again then: a new dialog would swallow the next click */
  M.dlg = (a, x, then) => {
    const v0 = x || {}; const st = { key: '', busy: false, res: null, send: false, open: !!x && (pathOf(x) !== '/mcp' || !!x.ns || (x.query || []).length > 0), query: (v0.query || []).map(q => Object.assign({}, q)) }; let f;
    const others = a.mcp.filter(y => y !== x); const list = M.dests(); if (x && !list.includes(x.dest)) list.unshift(x.dest); const el = sel => $(sel, f.el);
    const review = () => {
      if (!st.key) return '<div class="jmcp-none">Choose a destination. The tools of its server appear here.</div>'; if (st.busy) return '<div class="jmcp-none"><ui5-busy-indicator active size="S"></ui5-busy-indicator>Reading the tools of the server</div>';
      if (st.res.err) return `<ui5-message-strip design="Negative" hide-close-button>Unable to find MCP server tools for destination "${esc(f ? f.values.dest : v0.dest)}". ${esc(st.res.err)}</ui5-message-strip>`;
      return st.res.tools.map(t => { const ins = Object.keys(t.schema.properties || {}); return `<div class="jmcp-t"><b>${esc(t.name)}</b><p>${esc(t.desc)}</p><span>${ins.length ? `Input: ${esc(ins.join(', '))}` : 'No input'}</span></div>`; }).join('') || '<div class="jmcp-none">The server has no tools.</div>';
    };
    const show = () => { const b = el('#jmcpTools'); if (b) b.innerHTML = review(); const n = el('#jmcpN'); if (n) n.textContent = count(); }; const count = () => (st.key && !st.busy && st.res.tools ? `(${st.res.tools.length})` : '');
    const read = (v, again) => {
      const e = { dest: v.dest, path: String(v.path || '').trim(), query: st.query, timeout: v.timeout }; const key = v.dest ? JSON.stringify([v.dest, address(e)]) : ''; if (key === st.key && !again) return; st.key = key; st.send = false; if (!key) { st.busy = false; st.res = null; return; }
      const bad = M.pathErr(e.path); const r = bad ? { err: `${bad}.` } : M.discover(e); if (!r.then) { st.busy = false; st.res = r; return; }
      st.busy = true; r.catch(y => ({ err: y.message })).then(y => { if (st.key !== key) return; st.busy = false; st.res = y; show(); if (!st.send) return; st.send = false; if (y.tools && y.tools.length) { done(f.values); f.close(); } });
    };
    const open = on => { st.open = on; f.el.classList.toggle('jmcp-open', on); const b = el('#jmcpAdv'); if (b) b.icon = on ? 'slim-arrow-down' : 'slim-arrow-right'; };
    const queryRows = () => st.query.map((q, i) => `<div class="jmcp-q"><ui5-input data-q="k" data-i="${i}" value="${esc(q.k)}" placeholder="Key" accessible-name="Key"></ui5-input><ui5-input data-q="v" data-i="${i}" value="${esc(q.v)}" placeholder="Value" accessible-name="Value"></ui5-input><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { st.query.splice(i, 1); drawQuery(); again(); })}"></ui5-button></div>`).join('');
    const again = () => { f.values.path = el('[name="path"]').value; read(f.values); show(); }; const drawQuery = () => { el('#jmcpQ').innerHTML = queryRows(); wireQuery(); };
    const wireQuery = () => $$('#jmcpQ [data-q]', f.el).forEach(i => { i.addEventListener('input', () => { st.query[+i.dataset.i][i.dataset.q] = i.value.trim(); }); i.addEventListener('change', again); });
    const done = v => {
      const e = { id: v0.id || uid('mcp'), name: v.name.trim(), desc: v.desc.trim(), dest: v.dest, path: v.path.trim(), ns: v.ns.trim(), timeout: +v.timeout, query: st.query.filter(q => q.k), tools: st.res.tools.map(t => t.name), defs: st.res.tools.map(t => ({ name: t.name, desc: t.desc, ins: Object.keys(t.schema.properties || {}) })) };
      if (x) Object.assign(x, e); else a.mcp.push(e); then(); toast(`MCP server ${x ? 'saved' : 'added'}. ${plural(e.tools.length, 'tool')}: ${e.tools.join(', ')}.`);
    };
    const adv = o => Object.assign({ cls: 'jmcp-a' }, o); const head = (t, more = '') => ({ type: 'html', cls: 'jmcp-hd', html: `<h4>${t}${more}</h4>` });
    // after the choice of a destination the page shows its tools; the focus does not go back to the first field
    const step = { noFocus: false, after: (d, v) => { const p = $('[name="path"]', d); p.addEventListener('change', () => { v.path = p.value; read(v); show(); }); if (!f) return; wireQuery(); if (step.noFocus) setTimeout(() => { step.noFocus = false; const b = el('#jmcpTools'); if (b) b.scrollIntoView({ block: 'nearest' }); }, 120); } };
    f = form({ title: x ? 'Edit MCP Server' : 'Add MCP Server', cls: st.open ? 'jmcp jmcp-open' : 'jmcp', submit: x ? 'Save' : 'Add Server',
      intro: '<ui5-message-strip design="Critical" hide-close-button>Connect only to MCP servers that you know and that are allowed for this purpose. The texts of a server go to the model of your agent, and the agent hands its data over to the server.</ui5-message-strip>',
      steps: [Object.assign(step, { fields: [head('Server Details'), { name: 'name', label: 'Name', req: true, value: v0.name || '', placeholder: 'Enter a name', validate: n => (others.some(y => y.name.toLowerCase() === n.trim().toLowerCase()) ? 'The agent has an MCP server with this name' : '') },
        { name: 'desc', label: 'Description', type: 'textarea', rows: 3, req: true, value: v0.desc || '', placeholder: 'Enter a description', hint: 'What the server is for, and when the agent should call it. The agent reads this text.' },
        { type: 'html', cls: 'jmcp-hd', html: () => `<ui5-button id="jmcpAdv" design="Transparent" icon="${st.open ? 'slim-arrow-down' : 'slim-arrow-right'}" data-cb="${cb(() => open(!st.open))}">Advanced Options</ui5-button>` },
        adv({ name: 'path', label: 'Path', req: true, value: pathOf(v0), hint: 'Where the server has its MCP endpoint. Joule Studio adds it to the URL of the destination. Not allowed: ? : = .', validate: p => { const m = M.pathErr(p.trim()); if (m) open(true); return m; } }),
        adv({ name: 'ns', label: 'Namespace', value: v0.ns || '', placeholder: 'Made from project, agent and server when empty', hint: 'A short label that keeps tools with the same name apart. You see it in the trace of a test.', validate: n => { const m = !n.trim() ? '' : !/^[\w-]+$/.test(n.trim()) ? 'Use only letters, digits, - and _' : others.some(y => y.ns === n.trim()) ? 'Another MCP server of the agent has this namespace' : ''; if (m) open(true); return m; } }),
        adv({ name: 'timeout', label: 'Timeout (seconds)', type: 'number', req: true, value: String(v0.timeout || 200), hint: 'How long the agent waits for the answer of a tool.', validate: t => { const m = /^[1-9]\d*$/.test(String(t).trim()) ? '' : 'Enter a whole number'; if (m) open(true); return m; } }),
        adv({ type: 'html', html: () => `<div class="ac-row"><ui5-label show-colon class="grow">Query Parameters</ui5-label><ui5-button id="jmcpQAdd" design="Transparent" icon="add" tooltip="Add Query Parameter" data-cb="${cb(() => { st.query.push({ k: '', v: '' }); drawQuery(); })}"></ui5-button></div><div id="jmcpQ">${queryRows()}</div><div class="hint">Added to every request, for example to choose a language. The path and the body stay the same.</div>` }),
        { name: 'dest', label: 'Destination', type: 'select', cls: 'jmcp-d', req: true, value: v0.dest || '', placeholder: 'Select a destination', options: list, hint: `Destinations of the control tower with the additional property <b>${PROP}</b> = true. Streamable HTTP with https; a URL must not end in /mcp.` },
        { type: 'html', cls: 'jmcp-hd', html: () => `<div class="ac-row"><h4 class="grow">Tools <span id="jmcpN">${count()}</span></h4><ui5-button id="jmcpRead" design="Transparent" icon="refresh" tooltip="Read the tools again" data-cb="${cb(() => { f.values.path = el('[name="path"]').value; read(f.values, true); show(); })}"></ui5-button></div><div id="jmcpTools">${review()}</div>` }] })],
      onChange: (v, n) => { if (n === 'dest') { read(v); step.noFocus = true; } },
      onSubmit: v => { read(v); if (st.busy) { st.send = true; return false; } if (st.res.err || !st.res.tools.length) return 'The server lists no tools, so the agent would get nothing from it. Correct the destination or the path.'; done(v); } });
    wireQuery(); if (x) { read(f.values); show(); }
  };
})();
