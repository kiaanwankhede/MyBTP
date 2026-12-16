/* CAP-level MCP and agents in the Business Application Studio dev space, for SAP's tutorials
   cap-add-mcp-capabilities, cap-examine-mcp-startup, cap-create-agent and cap-connect-agent-to-llm (DJ Adams).
   - @cap-js/mcp: services annotated @mcp are also served at /mcp/<name> (JSON-RPC: initialize, tools/list,
     tools/call describe | query | call). query runs CQL (SELECT only) against the in-memory data; results in TOON.
     "Autowiring": while the server runs, ~/.config/opencode/opencode.json lists the MCP server.
   - @cap-js/agents: services annotated @agent are also served at /a2a/<name> (agent card, A2A message/send, Preview
     chat on the welcome page). cds.requires.llm.kind = auto (default) | mock | aicore (+ resourceGroup, model);
     aicore needs AI Core credentials (AICORE_SERVICE_KEY or a binding).
   - opencode outside a Joule Studio project: a coding agent that uses the autowired CAP MCP servers.
   - npx @modelcontextprotocol/inspector --tui --catalog <file>: the inspector TUI (line based: type the key, then Enter).
   - jq (-c, -r, '.', '.a.b'), export VAR="$(jq -c . file)" and $(cat file).
   Log texts follow SAP's tutorials; wording that the tutorials do not show is MyBTP's (see GUESSES.md). */
'use strict';
(function () {
  if (!window.BAS) return;
  BAS.extCmd = BAS.extCmd || {};
  const T = BAS.term; const FS = BAS.fs; const HOME = '/home/user'; const OCF = HOME + '/.config/opencode/opencode.json';
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const ins = (srv, p) => !!(srv.installed && (srv.installed[p] || (p === '@cap-js/mcp' && srv.installed['@cap-js/agents'])));
  const debug = (srv, c) => String((srv.env || {}).DEBUG || '').split(/[\s,]+/).some(x => x === c || x === '*' || x === 'all');
  const seg = s => s.path.split('/').filter(Boolean).pop();
  const mcpSvcs = srv => srv.M ? Object.values(srv.M.services).filter(s => s.mcp && ins(srv, '@cap-js/mcp')) : [];
  const agSvcs = srv => srv.M ? Object.values(srv.M.services).filter(s => s.agent && ins(srv, '@cap-js/agents')) : [];
  const svcLine = (srv, s) => { const src = String(srv.files[s.file] || ''); const i = src.search(new RegExp('\\bservice\\s+' + s.short + '\\b')); return i < 0 ? 1 : src.slice(0, i).split('\n').length; };
  const J = o => JSON.stringify(o);
  const jsish = o => JSON.stringify(o, null, 2).replace(/"([A-Za-z_$][\w$]*)":/g, '$1:').replace(/"/g, "'");

  /* ---------- LLM configuration of CAP-level agents ---------- */
  function llmCfg(srv) {
    const e = srv.env || {}; const pr = ((srv.pkg || {}).cds || {}).requires || {}; const p = pr.llm || {};
    const g = k => e['cds_requires_llm_' + k] || e['cds.requires.llm.' + k] || e['CDS_REQUIRES_LLM_' + k.toUpperCase()] || p[k];
    return { kind: g('kind') || 'auto', resourceGroup: g('resourceGroup') || 'default', model: g('model') || 'anthropic--claude-4.6-sonnet' };
  }

  /* ---------- server start hooks (called by bas-run.js) ---------- */
  BAS.capPlugFiles = (srv, M) => (srv.installed && srv.installed['@cap-js/agents'] && Object.values(M.services).some(s => s.agent))
    ? ['node_modules/@cap-js/agents/srv/entities.cds', 'node_modules/@cap-js/attachments/index.cds', 'node_modules/@cap-js/attachments/db/index.cds'] : [];
  BAS.capPlug = (srv, out) => {
    const r = {}; const m = mcpSvcs(srv); const ag = agSvcs(srv);
    if (ag.length) { out('  > init from node_modules/@cap-js/attachments/db/data/sap.attachments-ScanStates_texts.csv\n  > init from node_modules/@cap-js/attachments/db/data/sap.attachments-ScanStates.csv'); }
    Object.values(srv.M.services).forEach(s => {
      const isM = m.includes(s), isA = ag.includes(s); if (!isM && !isA) return;
      r[s.name] = { at: [].concat(isM ? ['/mcp/' + seg(s)] : [], isA ? ['/a2a/' + seg(s)] : []), before: isM && debug(srv, 'mcp') ? [`[mcp] - Adapter initialized { service: '${s.short}' }`] : [], after: [], line: svcLine(srv, s) };
    });
    const after = r._after = [];
    if (m.length && debug(srv, 'mcp')) after.push(`[mcp] - registering MCP services: [ ${m.map(s => `'${s.short}'`).join(', ')} ]`, `[mcp] - Written OpenCode config to: ${OCF}`);
    if (ag.length) {
      const c = srv.llm = llmCfg(srv);
      if (debug(srv, 'agents') && c.kind === 'auto') { const sp0 = spOf(srv.sp); const has = !!(sp0 && FS.isFile(sp0, OCF));
        after.push('[agents] - Failed loading Claude settings from ~/.claude/settings.json', has ? '[agents] - Loaded OpenCode settings from ~/.config/opencode/opencode.json (no LLM provider configured)' : '[agents] - Failed loading OpenCode settings from ~/.config/opencode/opencode.json', '[agents] - Failed loading Codex settings from ~/.codex/config.toml'); }
      if (c.kind === 'mock') after.push(`[agents] - cds.connect.to 'llm' with: {\n  impl: '@cap-js/agents/lib/models/mock',\n  kind: 'mock',\n  credentials: {}\n}`);
      if (c.kind === 'aicore') after.push(`[agents] - cds.connect.to 'llm' with: {\n  impl: '@cap-js/agents/lib/models/aicore',\n  model: '${c.model}',\n  contentFilter: true,\n  kind: 'aicore',\n  resourceGroup: '${c.resourceGroup}',\n  credentials: {}\n}`);
      if (c.kind === 'auto' && debug(srv, 'agents')) after.push("[agents] - no local LLM configuration found; the agent answers with an error until cds.requires.llm is set");
    }
    return r;
  };
  const spOf = id => (S.build && S.build.devSpaces || []).find(x => x.id === id);
  BAS.capPlugListen = (sp, srv) => {
    const m = mcpSvcs(srv); const ag = agSvcs(srv);
    if (m.length) { let o = {}; try { o = JSON.parse(sp.fs[OCF] || '{}'); } catch (e) { o = {}; } o.$schema = o.$schema || 'https://opencode.ai/config.json'; o.mcp = o.mcp || {};
      m.forEach(s => { o.mcp['cds:' + s.short] = { type: 'remote', url: `http://localhost:${srv.port}/mcp/${seg(s)}`, headers: { Authorization: 'Basic YWxpY2U6' }, enabled: true }; });
      FS.write(sp, OCF, JSON.stringify(o, null, 2) + '\n'); srv.ocKeys = m.map(s => 'cds:' + s.short); save(); }
    emit('cap-srv', { root: srv.root, port: srv.port, mcp: m.map(s => s.short), agent: ag.map(s => s.short), llm: ag.length ? (srv.llm || llmCfg(srv)).kind : '', rg: ag.length ? (srv.llm || llmCfg(srv)).resourceGroup : '', ai: !!srv.ai, debug: String((srv.env || {}).DEBUG || '') });
  };
  BAS.capPlugStop = (sp, srv) => {
    if (!srv.ocKeys || !sp.fs[OCF]) return; let o; try { o = JSON.parse(sp.fs[OCF]); } catch (e) { return; }
    srv.ocKeys.forEach(k => { if (o.mcp) delete o.mcp[k]; }); srv.ocKeys = null;
    if (o.mcp && !Object.keys(o.mcp).length) delete o.mcp; if (Object.keys(o).filter(k => k !== '$schema').length) FS.write(sp, OCF, JSON.stringify(o, null, 2) + '\n'); else FS.rm(sp, OCF); save();
  };

  /* ---------- CQL (SELECT only) ---------- */
  const splitTop = (s, sep) => { const out = []; let d = 0, q = null, cur = ''; for (const ch of s) { if (q) { if (ch === q) q = null; cur += ch; continue; } if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; } if (ch === '(' || ch === '{') d++; if (ch === ')' || ch === '}') d--; if (ch === sep && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  const FN = { toupper: v => v == null ? v : String(v).toUpperCase(), upper: v => v == null ? v : String(v).toUpperCase(), tolower: v => v == null ? v : String(v).toLowerCase(), lower: v => v == null ? v : String(v).toLowerCase(), length: v => v == null ? v : String(v).length, trim: v => v == null ? v : String(v).trim() };
  function entityOf(srv, svc, n) {
    const short = n.split('.').pop(); const E = svc.entities[short]; if (!E) throw new Error(`No such entity "${n}" in ${svc.short}. Use the describe tool to see the entities.`);
    const full = (E.ent && E.ent.name) || E.base; const ent = srv.M.entities[full] || E.ent; return { E, ent, rows: srv.D[full] || [] };
  }
  function evalExpr(x, r) { x = x.trim(); const f = /^(\w+)\s*\(\s*(\w+)\s*\)$/.exec(x); if (f) { const fn = FN[f[1].toLowerCase()]; if (!fn) throw new Error(`Function ${f[1]} is not supported`); return fn(r[f[2]]); } if (/^'.*'$/.test(x)) return x.slice(1, -1).replace(/''/g, "'"); if (/^-?\d+(\.\d+)?$/.test(x)) return +x; if (!(x in r)) throw new Error(`"${x}" not found in the elements of the entity`); return r[x]; }
  function cond(c, r) {
    const ors = c.split(/\s+or\s+/i); return ors.some(o => o.split(/\s+and\s+/i).every(a => {
      const m = /^(.+?)\s*(=|!=|<>|<=|>=|<|>|\s+like\s+)\s*(.+)$/i.exec(a.trim().replace(/^\(|\)$/g, '')); if (!m) throw new Error(`Cannot parse condition: ${a}`);
      const l = evalExpr(m[1], r), v = evalExpr(m[3], r), op = m[2].trim().toLowerCase();
      if (op === 'like') return new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i').test(String(l));
      return op === '=' ? l == v : (op === '!=' || op === '<>') ? l != v : op === '<' ? l < v : op === '>' ? l > v : op === '<=' ? l <= v : l >= v; }));
  }
  BAS.cql = (srv, svc, text) => {
    const q = String(text || '').trim().replace(/;\s*$/, '').replace(/\s+/g, ' ');
    if (!/^select\b/i.test(q)) throw new Error('Only SELECT statements are allowed.');
    const m = /^select\s+(.*?)\s*\bfrom\s+([\w.]+)\s*(?:\{(.*)\})?\s*(?:\bwhere\s+(.*?))?\s*(?:\border\s+by\s+(.*?))?\s*(?:\blimit\s+(\d+))?$/i.exec(q);
    if (!m) throw new Error(`Cannot parse CQL: ${q}`);
    const { ent, rows } = entityOf(srv, svc, m[2]);
    let colSpec = (m[3] !== undefined ? m[3] : m[1]).trim(); if (!colSpec) colSpec = '*';
    let rs = rows.filter(r => !m[4] || cond(m[4], r));
    if (m[5]) { const [c, d] = m[5].trim().split(/\s+/); rs = rs.slice().sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (/desc/i.test(d || '') ? -1 : 1)); }
    const cols = splitTop(colSpec, ',');
    if (cols.length === 1 && /^count\s*\(\s*\*?\s*\)(\s+as\s+\w+)?$/i.test(cols[0])) { const al = (/as\s+(\w+)/i.exec(cols[0]) || [])[1] || 'count'; return [{ [al]: rs.length }]; }
    rs = rs.slice(0, +(m[6] || 1000));
    const fl = (ent && ent.fields || []).filter(f => !f.assoc).map(f => f.name);
    return rs.map(r => { const o = {}; cols.forEach(c => { if (c === '*') { fl.forEach(n => { o[n] = r[n]; }); return; } const a = /^(.*?)\s+as\s+(\w+)$/i.exec(c); const ex = a ? a[1] : c; const f = /^(\w+)\s*\(\s*(\w+)\s*\)$/.exec(ex.trim()); o[a ? a[2] : f ? f[1].toLowerCase() : ex.trim()] = evalExpr(ex, r); }); return o; });
  };
  // Token-Oriented Object Notation (tabular arrays)
  const toon = rows => { if (!rows.length) return '[0]:'; const ks = Object.keys(rows[0]); const v = x => x == null ? 'null' : /[,:\n"]|^\s|\s$/.test(String(x)) ? JSON.stringify(String(x)) : String(x); return `[${rows.length}]{${ks.join(',')}}:\n` + rows.map(r => '  ' + ks.map(k => v(r[k])).join(',')).join('\n'); };
  BAS.toon = toon;
  function describe(srv, svc, a = {}) {
    if (a.entity) { const { ent } = entityOf(srv, svc, a.entity); return `Entity ${svc.short}.${a.entity.split('.').pop()}\nElements:\n` + (ent.fields || []).map(f => `- ${f.name}: ${f.type || (f.assoc ? 'Association to ' + f.target : 'String')}${f.key ? ' (key)' : ''}`).join('\n'); }
    if (a.action) { const o = svc.ops[a.action]; if (!o) throw new Error(`No such action or function "${a.action}"`); return `${o.kind} ${o.name}(${o.params.map(p => p.name + ': ' + p.type).join(', ')})${o.returns ? ' returns ' + o.returns : ''}`; }
    const es = Object.keys(svc.entities); const ops = Object.values(svc.ops);
    return `Service ${svc.short}\nEntities:\n${es.map(e => { const { ent } = entityOf(srv, svc, e); return `- ${e} (${(ent.fields || []).filter(f => !f.assoc).map(f => f.name).join(', ')})`; }).join('\n')}${ops.length ? `\nActions and functions:\n${ops.map(o => `- ${o.kind} ${o.name}`).join('\n')}` : ''}`;
  }

  /* ---------- MCP endpoint ---------- */
  const INSTR = 'Always use the `describe` tool to explore the data model and available actions/functions. Only then use `query` to read data or `call` to invoke actions or functions.';
  const QDESC = "CAP CQL statement to execute queries; only SELECT statements are allowed. CQL is a superset of SQL, that supports path expressions to follow associations instead of JOINs, e.g. SELECT author.name from Books, postfix projection syntax, with nested expands, e.g. SELECT from Authors { ID, name, books { ID, title }}, standard CAP/OData functions and aggregates (count, sum, avg, min, max, lower, upper, substring, year, month, day, etc.). Database functions (CURRENT_USER, SESSION_USER, SYSUUID, CURRENT_SCHEMA) are not supported. LIMIT is auto-injected to the service max.";
  const toolsOf = svc => [{ name: 'describe', description: `Describe the data model of ${svc.short} service. Returns an overview of all entities and actions with descriptions. Specify 'entity' to get element details, or 'action' to get parameter details.`, inputSchema: { type: 'object', properties: { entity: { type: 'string' }, action: { type: 'string' } } } },
    { name: 'query', description: QDESC, inputSchema: { type: 'object', properties: { cql: { type: 'string', description: 'The CQL SELECT statement' } }, required: ['cql'] } }]
    .concat(Object.keys(svc.ops).length ? [{ name: 'call', description: `Call an action or function of ${svc.short}.`, inputSchema: { type: 'object', properties: { name: { type: 'string' }, args: { type: 'object' } }, required: ['name'] } }] : []);
  function mcpRpc(srv, svc, b, via) {
    const id = b.id === undefined ? null : b.id; const res = result => ({ status: 200, type: 'text/event-stream', body: `event: message\ndata: ${J({ result, jsonrpc: '2.0', id })}` });
    const dbg = debug(srv, 'mcp'); const log = s => { if (dbg) srv.log(s); };
    emit('mcp', { svc: svc.short, act: b.method, tool: (b.params || {}).name || '', cql: ((b.params || {}).arguments || {}).cql || '', via });
    if (b.method === 'initialize') return res({ protocolVersion: '2025-11-25', capabilities: { tools: { listChanged: false } }, serverInfo: { name: svc.short, version: '1.0.0', description: `MCP server for ${svc.short}` }, instructions: INSTR });
    if (/^notifications\//.test(b.method || '')) return { status: 202, type: 'text/plain', body: '' };
    if (b.method === 'ping') return res({});
    if (b.method === 'tools/list') { log(`[mcp] - Registered tool { tool: 'describe', service: '${svc.short}' }`); log(`[mcp] - Registered generic tool { tool: 'query', service: '${svc.short}' }`); return res({ tools: toolsOf(svc) }); }
    if (b.method === 'tools/call') {
      const p = b.params || {}; const a = p.arguments || {};
      try {
        if (p.name === 'describe') { log(`[mcp] - describe { service: '${svc.short}', ${a.entity ? `entity: '${a.entity}'` : `entities: [ ${Object.keys(svc.entities).map(e => `'${e}'`).join(', ')} ]`} }`); return res({ content: [{ type: 'text', text: describe(srv, svc, a) }] }); }
        if (p.name === 'query') { log(`[mcp] - query {\n  service: '${svc.short}',\n  cql: ${J(a.cql || '').replace(/^"|"$/g, m => /'/.test(a.cql || '') ? '"' : "'")}\n}`); const rows = BAS.cql(srv, svc, a.cql); return res({ content: [{ type: 'text', text: toon(rows) }], structuredContent: { rows } }); }
        if (p.name === 'call') throw new Error(Object.keys(svc.ops).length ? 'Use OData to call actions in MyBTP' : `${svc.short} has no actions or functions`);
        return { status: 200, type: 'application/json', body: { jsonrpc: '2.0', id, error: { code: -32602, message: `Tool ${p.name} not found` } } };
      } catch (e) { log(`[mcp] - error { message: '${e.message}' }`); return res({ content: [{ type: 'text', text: e.message }], isError: true }); }
    }
    return { status: 200, type: 'application/json', body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${b.method}` } } };
  }
  BAS.capProto = (srv, method, path, body, headers) => {
    const m = /^\/(mcp|a2a)\/(\w+)(\/.*)?$/.exec(path); if (!m) return null;
    const list = m[1] === 'mcp' ? mcpSvcs(srv) : agSvcs(srv); const svc = list.find(s => seg(s) === m[2]); if (!svc) return null;
    const via = headers['x-mybtp-client'] || 'http';
    if (m[1] === 'mcp') {
      if (method !== 'POST') { emit('mcp', { svc: svc.short, act: method, via }); } if (method !== 'POST') return Promise.resolve({ status: 405, type: 'application/json', body: { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null } });
      return Promise.resolve(mcpRpc(srv, svc, body && typeof body === 'object' ? body : {}, via));
    }
    const rest = m[3] || '';
    if (/\.well-known\/agent(-card)?\.json$/.test(rest)) { emit('agent-card', { svc: svc.short }); return Promise.resolve({ status: 200, type: 'application/json', body: agentCard(srv, svc) }); }
    if (method === 'GET') return Promise.resolve({ status: 200, type: 'text/html', body: { __agentPreview: svc.name } });
    if (method === 'POST') { const b = body && typeof body === 'object' ? body : {}; const txt = (((b.params || {}).message || {}).parts || []).map(p => p.text || '').join(' ');
      return agentAsk(srv, svc, txt, 'a2a').then(r => ({ status: 200, type: 'application/json', body: { jsonrpc: '2.0', id: b.id === undefined ? null : b.id, result: { kind: 'message', role: 'agent', messageId: guid(), parts: [{ kind: 'text', text: r.text }] } } })); }
    return null;
  };
  function agentCard(srv, svc) {
    const es = Object.keys(svc.entities);
    return { name: svc.short, description: `Agent for ${svc.short}`, url: `http://localhost:${srv.port}/a2a/${seg(svc)}`, version: '1.0.0', protocolVersion: '0.3.0', preferredTransport: 'JSONRPC',
      capabilities: { streaming: true, pushNotifications: false }, defaultInputModes: ['text/plain'], defaultOutputModes: ['text/plain'],
      skills: [{ id: 'query', name: 'Data Query', description: `Query data from the service. Available entities: \n ${es.join(', ')}`, examples: es.map(e => `Show me all ${e}`), tags: ['query', 'data', 'read'].concat(es.map(e => e.toLowerCase())) }] };
  }

  /* ---------- the agent (and opencode) turning a question into CQL ---------- */
  function nl2cql(srv, svc, text) {
    const t = String(text || '').toLowerCase(); const en = Object.keys(svc.entities)[0]; if (!en) return null; const { ent, rows } = entityOf(srv, svc, en);
    const strF = (ent.fields || []).filter(f => !f.assoc && !f.key && (!f.type || /String/i.test(f.type))).map(f => f.name);
    for (const f of strF) { const vals = [...new Set(rows.map(r => r[f]).filter(Boolean))]; const hit = vals.find(v => t.includes(String(v).toLowerCase())) || vals.find(v => { const last = String(v).split(/\s+/).pop().toLowerCase(); return last.length > 3 && new RegExp('\\b' + last + '\\b').test(t); });
      if (hit) { const other = strF.find(x => x !== f) || f; return { cql: `SELECT ${other} from ${en} where ${f} = '${String(hit).replace(/'/g, "''")}'`, field: f, value: hit, show: other }; } }
    if (/how many|count|number of/.test(t)) return { cql: `SELECT count(*) as count from ${en}`, count: true };
    if (/\b(all|list|show|which|what)\b/.test(t) && (t.includes(en.toLowerCase()) || t.includes(en.toLowerCase().replace(/s$/, '')))) return { cql: `SELECT from ${en} { ${(ent.fields || []).filter(f => !f.assoc).map(f => f.name).join(', ')} }`, all: true };
    return null;
  }
  function answerFrom(svc, plan, rows) {
    if (!plan) return null;
    if (plan.count) return `There are ${rows[0] ? rows[0].count : 0} ${Object.keys(svc.entities)[0]} in ${svc.short}.`;
    if (plan.all) return rows.map(r => '- ' + Object.values(r).join(' · ')).join('\n');
    if (!rows.length) return `I found nothing with ${plan.field} = ${plan.value}.`;
    return rows.map(r => '- ' + r[plan.show]).join('\n');
  }
  function aiCheck(srv) {
    const c = srv.llm || llmCfg(srv);
    if (!srv.ai) return 'Agent error: Could not find service credentials for AI Core. Please check the service binding.';
    const ok = window.AIC && AIC.keys ? AIC.keys().some(x => x.j.clientid === srv.ai.clientid) : true;
    if (!ok) return 'Agent error: Request failed with status code 401: invalid client credentials in AICORE_SERVICE_KEY. Use the JSON of an AI Core service key.';
    const deps = (S.ai && S.ai.deployments || []).filter(d => d.status === 'RUNNING' && (d.rg || 'default') === c.resourceGroup && (S.ai.configs || []).some(x => x.id === d.config && x.scenario === 'orchestration'));
    if (!deps.length) return `Agent error: No deployment matched the given criteria: {"scenarioId":"orchestration"}. Make sure the deployment is successful and it is available in the "${c.resourceGroup}" resource group.`;
    return '';
  }
  function agentAsk(srv, svc, text, via) {
    const c = srv.llm || llmCfg(srv); const dbg = debug(srv, 'agents'); const fin = (ok, out, extra) => { emit('agent-chat', Object.assign({ svc: svc.short, kind: c.kind, rg: c.resourceGroup, ok, text: String(text || '').slice(0, 300), via }, extra || {})); return Promise.resolve(Object.assign({ ok, text: out }, extra || {})); };
    if (dbg) srv.log(`[agents] - ${svc.short} agent received: ${J(String(text || '').slice(0, 120))}`);
    if (c.kind === 'mock') return fin(true, 'This is a mock response. The mock LLM answers every message with this same text, so you can try the chat round trip without a real LLM.');
    if (c.kind === 'auto') return fin(false, 'Agent error: No LLM is configured. In development, kind "auto" looks for the settings of a local coding agent (Claude Code, OpenCode, Codex) and found none. Set cds.requires.llm.kind to mock or aicore.');
    if (c.kind !== 'aicore') return fin(false, `Agent error: Unknown LLM kind "${c.kind}". Use mock, aicore or auto.`);
    const e = aiCheck(srv); if (e) return fin(false, e);
    if (/^\s*(hi|hello|hey)\b|who are you|what can you do|help/i.test(text)) return fin(true, `Hello! I am the agent for ${svc.short}. I can answer questions about its data: ${Object.keys(svc.entities).join(', ')}. For example: "Show me all ${Object.keys(svc.entities)[0]}" or "Which books are by Edgar Allan Poe?"`);
    const plan = nl2cql(srv, svc, text);
    if (!plan) return fin(true, `I could not map that to the data of ${svc.short}. I know ${Object.keys(svc.entities).map(n => { const x = entityOf(srv, svc, n); return `${n} (${(x.ent.fields || []).filter(f => !f.assoc).map(f => f.name).join(', ')})`; }).join(', ')}. Try "Show me all ${Object.keys(svc.entities)[0]}".`);
    let rows; try { rows = BAS.cql(srv, svc, plan.cql); } catch (er) { return fin(false, 'Agent error: ' + er.message); }
    if (dbg) srv.log(`[agents] - tool query { cql: ${J(plan.cql)} }`);
    return fin(true, answerFrom(svc, plan, rows), { cql: plan.cql, model: c.model });
  }
  BAS.agentAsk = agentAsk;

  /* ---------- welcome page and Preview chat ---------- */
  BAS.capIndexExtra = (s, link) => {
    const m = mcpSvcs(s), ag = agSvcs(s); if (!m.length && !ag.length) return '';
    return (ag.length ? `<h3>Agents:</h3>${ag.map(v => `<div class="bx-svc"><div><b>${esc(v.short)}</b> <span class="muted small">A2A /a2a/${esc(seg(v))}</span></div><ul><li>${link('/a2a/' + seg(v), v.short)} <span class="muted small">Preview</span></li><li>${link('/a2a/' + seg(v) + '/.well-known/agent-card.json', 'Agent Card')}</li></ul></div>`).join('')}` : '')
      + (m.length ? `<h3>MCP Servers:</h3>${m.map(v => `<div class="bx-svc"><div>${link('/mcp/' + seg(v), '/mcp/' + seg(v))} <span class="muted small">${esc(v.short)} · streamable HTTP, POST only</span></div></div>`).join('')}` : '');
  };
  const mdLite = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  BAS.agentPreview = (sp, tb, srv, svcName) => {
    if (!srv) return '<div class="bx-perr"><h2>The server is not running</h2></div>';
    const svc = srv.M.services[svcName]; if (!svc) return '<p>No agent</p>'; const c = srv.llm || llmCfg(srv); tb.chat = tb.chat || [];
    const send = () => { const inp = document.getElementById('bxAgIn'); const v = inp && inp.value.trim(); if (!v || tb.busy) return; tb.chat.push({ me: 1, t: v }); tb.busy = true; render();
      setTimeout(() => agentAsk(srv, svc, v, 'preview').then(r => { tb.chat.push({ t: r.text, err: !r.ok, cql: r.cql }); tb.busy = false; render(); }), 500); };
    return `<div class="cap-ag"><div class="cap-agh"><b>${esc(svc.short)}</b> <span class="muted small">Agent Preview · experimental · LLM: ${esc(c.kind)}${c.kind === 'aicore' ? ' · ' + esc(c.model) + ' · rg ' + esc(c.resourceGroup) : ''}</span></div>
      <div class="cap-agm">${tb.chat.length ? tb.chat.map(m => `<div class="cap-agb ${m.me ? 'me' : ''} ${m.err ? 'err' : ''}">${mdLite(m.t)}${m.cql ? `<div class="cap-agt">tool: query · ${esc(m.cql)}</div>` : ''}</div>`).join('') : `<div class="muted small">Send a message to the ${esc(svc.short)} agent.</div>`}${tb.busy ? '<div class="cap-agb muted">…</div>' : ''}</div>
      <div class="cap-agi"><ui5-input id="bxAgIn" placeholder="Message the agent" style="flex:1"></ui5-input><ui5-button id="bxAgSend" design="Emphasized" icon="paper-plane" data-cb="${cb(send)}">Send</ui5-button></div></div>`;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'bxAgIn') { const b = document.getElementById('bxAgSend'); if (b) b.click(); } });

  /* ---------- npm info ---------- */
  const INFO = {
    '@cap-js/agents': { v: '0.9.8', d: 'CAP-level agents: turn CDS services into agents with @agent', deps: { zod: '^4.0.0', marked: '^18', langchain: '^1.5.0', deepagents: '^1.10.0', '@a2a-js/sdk': '^0.3.12', '@cap-js/mcp': '^1.5', '@langchain/core': '^1', '@langchain/openai': '^1.5.13', '@cap-js/attachments': '>=3', '@langchain/anthropic': '^1.5.1', '@langchain/langgraph': '^1', '@sap-ai-sdk/langchain': '^2.13.0', '@langchain/mcp-adapters': '^1.1.3', '@sap-ai-sdk/orchestration': '^2.11.0', '@sap-cloud-sdk/http-client': '^4.9.1', '@sap-cloud-sdk/connectivity': '^4.7.0' } },
    '@cap-js/mcp': { v: '1.5.2', d: 'Model Context Protocol adapter for CAP', deps: { '@modelcontextprotocol/sdk': '^1.24.0', zod: '^4.0.0' } },
    '@sap/cds': { v: '9.4.1', d: 'SAP Cloud Application Programming Model - CDS for Node.js', deps: { '@sap/cds-compiler': '^6', '@sap/cds-fiori': '^2', express: '^4', js_yaml: '^4' } },
    '@modelcontextprotocol/inspector': { v: '2.2.0', d: 'Model Context Protocol inspector', deps: { '@modelcontextprotocol/sdk': '^1.24.0', ink: '^6', react: '^19' } },
  };
  BAS.npmInfo = (nm, field) => { const x = INFO[nm]; if (!x) return null; if (field === 'dependencies') return jsish(x.deps); if (field === 'version') return x.v; if (field) return '';
    return `${nm}@${x.v} | Apache-2.0 | deps: ${Object.keys(x.deps).length} | versions: 12\n${x.d}\nhttps://cap.cloud.sap\n\ndependencies:\n${Object.entries(x.deps).map(([k, v]) => `${k}: ${v}`).join(' ')}\n\ndist-tags:\nlatest: ${x.v}`; };

  /* ---------- jq, export with $(...) ---------- */
  const jqApply = (o, f) => { if (!f || f === '.') return o; return f.replace(/^\./, '').split('.').filter(Boolean).reduce((a, k) => a == null ? null : a[k.replace(/^"|"$/g, '')], o); };
  function jqRun(sp, cwd, args) {
    const c = args.includes('-c') || args.includes('--compact-output'); const r = args.includes('-r') || args.includes('--raw-output');
    const pos = args.filter(x => !/^-/.test(x)); const filt = pos[0] || '.'; const file = pos[1]; if (!file) throw new Error('jq: reading from stdin is not supported in this terminal; pass a file');
    const p = FS.resolve(cwd, file); if (!FS.isFile(sp, p)) throw new Error(`jq: error: Could not open ${file}: No such file or directory`);
    let o; try { o = JSON.parse(sp.fs[p]); } catch (e) { throw new Error(`jq: error (at ${file}:0): Cannot parse the file as JSON: ${e.message}`); }
    const v = jqApply(o, filt); return r && typeof v === 'string' ? v : c ? JSON.stringify(v) : JSON.stringify(v, null, 2);
  }
  BAS.extCmd.jq = (sp, t, a, io) => { try { io.out(jqRun(sp, t.cwd, a)); emit('jq', { args: a.join(' ') }); return io.fin(); } catch (e) { io.errOut(e.message); return io.fin(false); } };
  const subst = (sp, t, v) => v.replace(/\$\((jq|cat)\s+([^)]*)\)/g, (m, cmd, rest) => { const args = rest.trim().split(/\s+/); if (cmd === 'cat') { const p = FS.resolve(t.cwd, args[0]); if (!FS.isFile(sp, p)) throw new Error(`cat: ${args[0]}: No such file or directory`); return sp.fs[p].replace(/\n$/, ''); } return jqRun(sp, t.cwd, args); });
  const exp0 = BAS.extCmd.export;
  BAS.extCmd.export = (sp, t, a, io) => {
    let args = a; const j = a.join(' '); if (/\$\(/.test(j)) { const m = /^(\w+)=(.*)$/.exec(j); if (m) args = [m[1] + '=' + m[2]]; }
    try { args = args.map(x => subst(sp, t, x)); } catch (e) { io.errOut(e.message); return io.fin(false); }
    args.forEach(x => { const m = /^(\w+)=(.*)$/s.exec(x); if (m) { let ok = false; try { const k = JSON.parse(m[2]); ok = !!(k && k.clientid && k.serviceurls); } catch (e) { /* not JSON */ } emit('env-export', { name: m[1], key: ok, multi: /\n/.test(m[2]) }); } });
    if (exp0) return exp0(sp, t, args, io); t.env = t.env || {}; args.forEach(x => { const m = /^(\w+)=(.*)$/s.exec(x); if (m) t.env[m[1]] = m[2]; }); save(); return io.fin();
  };
  // `code <folder>`: opens the folder (MyBTP: expands it in the Explorer and moves the terminal there)
  BAS.extCmd.code = (sp, t, a, io) => { const p = FS.resolve(t.cwd, a[0] || '.'); if (!FS.isDir(sp, p)) { io.errOut(`code: ${a[0]}: No such directory`); return io.fin(false); } t.cwd = p.replace(/\/$/, ''); sp.ui.open = sp.ui.open || {}; sp.ui.open[t.cwd] = true; io.out(`Opened ${t.cwd.replace(HOME, '~')} (MyBTP keeps one window: the Explorer shows it and this terminal now works in it)`); emit('code-open', { dir: t.cwd }); return io.fin(); };

  /* ---------- opencode with the autowired CAP MCP servers ---------- */
  const say = (sp, t, lines, then, gap = 140) => T.stream(sp, t, lines, then, gap);
  const ocServers = sp => { let o = {}; try { o = JSON.parse(sp.fs[OCF] || '{}'); } catch (e) { o = {}; } return Object.entries(o.mcp || {}).filter(([, v]) => v && v.enabled !== false); };
  const srvOfUrl = (sp, url) => { const m = /localhost:(\d+)\/mcp\/(\w+)/.exec(url || ''); if (!m) return null; const s = BAS.RT[`${sp.id}:${m[1]}`]; if (!s || s.failed) return null; const svc = mcpSvcs(s).find(v => seg(v) === m[2]); return svc ? { s, svc } : null; };
  const rpc = (sp, url, method, params, id) => BAS.http(sp, 'POST', url, J({ jsonrpc: '2.0', id, method, params: params || {} }), { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-mybtp-client': 'opencode', authorization: 'Basic YWxpY2U6' });
  function ocPrompt(sp, t) { if (!t.occ) return; t.ask = { prompt: '┃ ', fn: v => ocHandle(sp, t, v) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); save(); }
  function ocConnect(sp, t) { const list = ocServers(sp); t.occ.mcp = list.map(([n, v]) => ({ n, url: v.url, ok: !!srvOfUrl(sp, v.url) }));
    return Promise.all(t.occ.mcp.filter(x => x.ok).map((x, i) => rpc(sp, x.url, 'initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'opencode', version: '1.2.9' } }, i * 2).then(() => rpc(sp, x.url, 'tools/list', {}, i * 2 + 1)).catch(() => { x.ok = false; }))); }
  function ocHandle(sp, t, v) {
    const l = String(v || '').trim(); const low = l.toLowerCase(); if (!l) return ocPrompt(sp, t);
    if (/^\/(exit|quit)$/.test(low)) { t.occ = null; t.ask = null; T.print(sp, t, 'Bye.'); save(); BAS.refreshTerm(sp, t, true); return; }
    if (low === '/status' || low === '/mcp') { const list = t.occ.mcp || []; emit('oc-cap', { act: 'status', n: list.filter(x => x.ok).length });
      return say(sp, t, ['Status', `${list.length} MCP Server${list.length === 1 ? '' : 's'}`].concat(list.length ? list.map(x => `• ${x.n} ${x.ok ? 'Connected' : 'Failed (server not running)'}`) : ['(none) Start a CAP server with an @mcp service and @cap-js/mcp installed.']), () => ocPrompt(sp, t), 60); }
    if (/^\//.test(low)) return say(sp, t, ['Commands: /status, /exit'], () => ocPrompt(sp, t), 40);
    const live = (t.occ.mcp || []).filter(x => x.ok).map(x => Object.assign({}, x, srvOfUrl(sp, x.url))).filter(x => x.s);
    if (!live.length) { emit('oc-cap', { act: 'ask', text: l, tools: 0 }); return say(sp, t, ['+ Thought: 402ms', 'The user asks about data, but no MCP server is connected, so I have no tool to read it.', 'I cannot look this up: no MCP servers are connected (see /status). Start the CAP server with the MCP adapter first.'], () => ocPrompt(sp, t)); }
    const x = live[0]; const plan = nl2cql(x.s, x.svc, l); const tn = x.n.replace(/[^\w]/g, '_');
    if (!plan) { emit('oc-cap', { act: 'ask', text: l, tools: 1 }); return rpc(sp, x.url, 'tools/call', { name: 'describe', arguments: {} }, 9).then(() => say(sp, t, ['+ Thought: 511ms', `The user asks: ${l}. Let me describe the data model first.`, `* ${tn}_describe`, `I can answer questions about ${Object.keys(x.svc.entities).join(', ')} in ${x.svc.short}. Ask, for example, "what books are authored by Edgar Allan Poe?"`], () => ocPrompt(sp, t))); }
    say(sp, t, [`+ Thought: ${400 + Math.floor(Math.random() * 300)}ms`, `The user is asking: ${l}`, `Let me use the ${x.svc.short} to query for this.`, 'First, let me describe the data model.'], () => {
      rpc(sp, x.url, 'tools/call', { name: 'describe', arguments: {} }, 10).then(() => rpc(sp, x.url, 'tools/call', { name: 'query', arguments: { cql: plan.cql } }, 11)).then(r => {
        let rows = []; try { const d = JSON.parse(String(r.body).split('data: ')[1]); rows = (d.result.structuredContent || {}).rows || []; } catch (e) { rows = []; }
        emit('oc-cap', { act: 'ask', text: l, tools: 2, cql: plan.cql, n: rows.length });
        say(sp, t, [`* ${tn}_describe`, `* ${tn}_query`, `  [cql=${plan.cql}]`, answerFrom(x.svc, plan, rows)], () => ocPrompt(sp, t));
      }).catch(e => say(sp, t, ['Error: ' + e.message], () => ocPrompt(sp, t)));
    }); return undefined;
  }
  const oc0 = BAS.extCmd.opencode;
  BAS.extCmd.opencode = (sp, t, a, io) => {
    if (a[0] === '--version' || FS.isFile(sp, t.cwd + '/.jl/project.json') || FS.isFile(sp, t.cwd + '/opencode.json')) return oc0(sp, t, a, io);
    if (t.env && t.env.GITHUB_TOKEN) { io.errOut('opencode: GITHUB_TOKEN is set, so opencode tries GitHub Copilot models. Run unset GITHUB_TOKEN first.'); return io.fin(false); }
    t.occ = { mcp: [] }; io.out('Connecting to MCP servers…');
    ocConnect(sp, t).then(() => { const n = (t.occ.mcp || []).filter(x => x.ok).length;
      io.out(`┌  opencode 1.2.9  ·  model: sap/anthropic--claude-4.5-sonnet\n│  ${t.cwd.replace(HOME, '~')}\n└  Ask anything. /status for details, /exit to quit.          ${n} MCP /status`);
      emit('oc-cap', { act: 'open', n }); io.fin(); ocPrompt(sp, t); });
  };

  /* ---------- MCP Inspector (TUI) ---------- */
  const box = (title, lines) => [`┌─ ${title} ${'─'.repeat(Math.max(2, 60 - title.length))}`].concat(lines.map(l => '│ ' + l), ['└' + '─'.repeat(64)]);
  function iPrompt(sp, t) { if (!t.insp) return; t.ask = { prompt: 'inspector › ', fn: v => iHandle(sp, t, v) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); save(); }
  const iKeys = '[c] connect  [i] info  [n] network  [p] protocol  [t] tools  [Tab/number] select  [Enter] test  [q] quit';
  function iShow(sp, t, lines) { lines.forEach(l => T.print(sp, t, l)); T.print(sp, t, iKeys); iPrompt(sp, t); }
  function iServers(I) { return box('Servers', I.servers.map((s, i) => `${i === I.sel ? '▶' : ' '} ${s.n}  ${s.url}  ${I.conn ? '● connected' : '○ not connected'}`)); }
  function iCall(sp, I, method, params, http = 'POST') {
    const t0 = performance.now(); const url = I.servers[I.sel].url; const body = method ? { method, params: params || {}, jsonrpc: '2.0' } : null; if (method && !/^notifications\//.test(method)) body.id = I.id++;
    const p = http === 'GET' ? BAS.http(I.sp, 'GET', url, null, { accept: 'text/event-stream', 'x-mybtp-client': 'inspector' }) : BAS.http(I.sp, 'POST', url, J(body), { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-mybtp-client': 'inspector' });
    return p.then(r => { const ent = { http, url, method, status: r.status, ms: Math.max(9, Math.round(performance.now() - t0) + 8), at: new Date().toLocaleTimeString('en-US'), req: body, res: r.body }; I.net.push(ent);
      if (method) { let d = null; if (typeof r.body === 'string' && r.body.includes('data: ')) { try { d = JSON.parse(r.body.split('data: ')[1]); } catch (e) { d = null; } } I.proto.push({ method, kind: body.id === undefined ? 'notification' : 'request', req: body, res: d }); return d; } return null; });
  }
  const netDetail = e => [`${e.http} ${e.url}`, '', 'Category: transport', '', `Status: ${e.status} ${({ 200: 'OK', 202: 'Accepted', 405: 'Method Not Allowed' })[e.status] || ''}`, '', `${e.at} (${e.ms}ms)`, '', 'Request Headers:', '  accept: application/json, text/event-stream', '  content-type: application/json', '', 'Request Body:', ''].concat(e.req ? JSON.stringify(e.req, null, 2).split('\n').map(l => '  ' + l) : ['  (none)'], ['', 'Response Body:', ''], String(typeof e.res === 'string' ? e.res : JSON.stringify(e.res)).split('\n').map(l => '  ' + l));
  function iTab(sp, t, tab, idx) {
    const I = t.insp; I.tab = tab; if (idx !== undefined) I.idx = idx; const i = I.idx || 0;
    if (!I.conn && tab !== 'info') return iShow(sp, t, iServers(I).concat(['Not connected. Press c to connect.']));
    if (tab === 'info') { const s = I.info; emit('mcpi', { act: 'info' }); return iShow(sp, t, iServers(I).concat(box('Info', s ? [`Name: ${s.serverInfo.name}`, `Version: ${s.serverInfo.version}`, 'Instructions:'].concat(String(s.instructions).match(/.{1,52}(\s|$)/g).map(x => '  ' + x.trim())) : ['Not connected. Press c to connect.']))); }
    if (tab === 'network') { emit('mcpi', { act: 'network', item: i }); return iShow(sp, t, box(`Network (${I.net.length})`, I.net.map((e, k) => `${k === i ? '▶' : ' '} MCP  ${e.http.padEnd(4)} ${e.status} ${e.ms}ms`).concat(['', '── details ──'], netDetail(I.net[i] || I.net[0])))); }
    if (tab === 'protocol') { const e = I.proto[i] || I.proto[0]; emit('mcpi', { act: 'protocol', item: e ? e.method : '' }); return iShow(sp, t, box(`Protocol (${I.proto.length})`, I.proto.map((e2, k) => `${k === i ? '▶' : ' '} ${e2.method} (${e2.kind})`).concat(['', '── details ──', 'Request:'], JSON.stringify(e.req, null, 2).split('\n').map(l => '  ' + l), ['Response:'], e.res ? JSON.stringify(e.res, null, 2).split('\n').map(l => '  ' + l) : ['  (no response body: 202 Accepted)']))); }
    if (tab === 'tools') { const tl = I.tools[i] || I.tools[0]; I.tool = tl; emit('mcpi', { act: 'tools', tool: tl ? tl.name : '' }); return iShow(sp, t, box(`Tools (${I.tools.length})`, I.tools.map((x, k) => `${k === i ? '▶' : ' '} ${x.name}`).concat(['', `── ${tl.name} ──`], String(tl.description).match(/.{1,60}(\s|$)/g).map(x => x.trim()), ['', 'Input schema:'], JSON.stringify(tl.inputSchema, null, 2).split('\n').map(l => '  ' + l), ['', 'Enter to Test']))); }
    return undefined;
  }
  function iHandle(sp, t, v) {
    const I = t.insp; const l = String(v || '').trim(); const low = l.toLowerCase();
    if (I.form) { const tl = I.form; I.form = null; if (!l) return iTab(sp, t, 'tools');
      const args = tl.name === 'query' ? { cql: l } : (() => { try { return JSON.parse(l); } catch (e) { return { entity: l }; } })();
      return iCall(sp, I, 'tools/call', { name: tl.name, arguments: args }).then(d => { const r = d && d.result; emit('mcpi', { act: 'call', tool: tl.name, cql: args.cql || '', ok: !!(r && !r.isError) });
        iShow(sp, t, box(`Result: ${tl.name}`, JSON.stringify(r || d, null, 2).split('\n'))); }); }
    if (['q', 'quit', 'exit', 'ctrl+c'].includes(low)) { t.insp = null; t.ask = null; T.print(sp, t, 'Inspector closed.'); emit('mcpi', { act: 'quit' }); save(); BAS.refreshTerm(sp, t, true); return undefined; }
    if (low === 'c' || low === 'connect') {
      if (I.conn) return iTab(sp, t, 'info');
      return iCall(sp, I, 'initialize', { protocolVersion: '2025-11-25', capabilities: { sampling: {}, elicitation: { form: {} }, roots: { listChanged: true }, extensions: { 'io.modelcontextprotocol/tasks': {}, 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } }, clientInfo: { name: 'inspector-tui', version: '2.2.0' } })
        .then(d => { if (!d) throw new Error('no answer'); I.info = d.result; return iCall(sp, I, 'notifications/initialized'); }).then(() => iCall(sp, I, null, null, 'GET')).then(() => iCall(sp, I, 'tools/list')).then(d => { I.tools = d.result.tools; I.conn = true; emit('mcpi', { act: 'connect', server: I.servers[I.sel].n }); iTab(sp, t, 'info'); })
        .catch(e => { iShow(sp, t, [`✗ Could not connect to ${I.servers[I.sel].url}: ${String(e.message || e).replace(/^curl: \(\d+\) /, '')}`]); });
    }
    if (low === 'i' || low === 'info') return iTab(sp, t, 'info');
    if (low === 'n' || low === 'network') return iTab(sp, t, 'network', 0);
    if (low === 'p' || low === 'protocol') return iTab(sp, t, 'protocol', 0);
    if (low === 't' || low === 'tools') return iTab(sp, t, 'tools', 0);
    if (low === 'tab' || /^\d+$/.test(low)) { const n = low === 'tab' ? (I.idx || 0) + 1 : +low - 1; const len = I.tab === 'network' ? I.net.length : I.tab === 'protocol' ? I.proto.length : I.tab === 'tools' ? I.tools.length : 1; return iTab(sp, t, I.tab || 'info', ((n % len) + len) % len); }
    if (I.tab === 'tools' && I.tools.some(x => x.name === low)) return iTab(sp, t, 'tools', I.tools.findIndex(x => x.name === low));
    if (I.tab === 'protocol' && I.proto.some(x => x.method === low)) return iTab(sp, t, 'protocol', I.proto.findIndex(x => x.method === low));
    if (!l && I.tab === 'tools' && I.tool) { I.form = I.tool; emit('mcpi', { act: 'form', tool: I.tool.name }); T.print(sp, t, `── Test ${I.tool.name} ──`); T.print(sp, t, I.tool.name === 'query' ? 'cql: type the CQL statement, then Enter to send (empty Enter cancels)' : 'arguments: an entity name, or JSON like {"entity":"Books"}, then Enter'); t.ask = { prompt: I.tool.name === 'query' ? 'cql › ' : 'args › ', fn: x => iHandle(sp, t, x) }; BAS.refreshTerm(sp, t, true); return undefined; }
    return iShow(sp, t, ['Unknown key. ' + (I.tab === 'tools' ? 'Type a tool name or its number to select it, Enter to test it.' : '')]);
  }
  const npx0 = BAS.npxExt;
  BAS.npxExt = (sp, t, a, io) => {
    const k = a.findIndex(x => /^@modelcontextprotocol\/inspector(@.*)?$/.test(x)); if (k < 0) return npx0 ? npx0(sp, t, a, io) : false;
    const rest = a.slice(k + 1); if (!rest.includes('--tui')) { io.errOut('The web UI of the inspector does not run inside MyBTP. Use the terminal UI: npx @modelcontextprotocol/inspector --tui --catalog mcp-servers.json'); return io.fin(false); }
    const ci = rest.indexOf('--catalog'); const cf = ci >= 0 ? rest[ci + 1] : ''; const servers = [];
    if (cf) { const p = FS.resolve(t.cwd, cf); if (!FS.isFile(sp, p)) { io.errOut(`Error: catalog file not found: ${cf}`); return io.fin(false); }
      let o; try { o = JSON.parse(sp.fs[p]); } catch (e) { io.errOut(`Error: ${cf} is not valid JSON: ${e.message}`); return io.fin(false); }
      Object.entries(o.mcpServers || {}).forEach(([n, v]) => servers.push({ n, url: v.url, type: v.type })); }
    if (!servers.length) { io.errOut('Error: no MCP servers in the catalog. Add "mcpServers" entries with type and url.'); return io.fin(false); }
    const I = t.insp = { sp, servers, sel: 0, conn: false, net: [], proto: [], tools: [], id: 0, tab: 'info' };
    io.out('Need to install the following packages:\n@modelcontextprotocol/inspector@2.2.0\nOk to proceed? (y) y\n');
    io.out(`MCP Inspector TUI 2.2.0 · catalog ${cf} (${servers.length} server${servers.length === 1 ? '' : 's'})\n(MyBTP: type the key, then Enter)`);
    emit('mcpi', { act: 'start', catalog: cf, servers: servers.map(s => s.n), types: servers.map(s => s.type || '') }); io.fin(); iShow(sp, t, iServers(I)); return undefined;
  };
})();
