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
   Log texts follow SAP's tutorials; wording that the tutorials do not show is MyBTP's (see GUESSES.md). */
'use strict';
(function () {
  if (!window.BAS) return;
  BAS.extCmd = BAS.extCmd || {};
  const T = BAS.term; const FS = BAS.fs; const HOME = '/home/user'; const OCF = HOME + '/.config/opencode/opencode.json';
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const ins = (srv, p) => !!(srv.installed && (srv.installed[p] || (p === '@cap-js/mcp' && srv.installed['@cap-js/agents'])));
  const debug = (srv, c) => String((srv.env || {}).DEBUG || '').split(/[\s,]+/).some(x => x === c || x === '*' || x === 'all');
  // the endpoint of a service: /mcp/<last part of its path>, @mcp:'books' -> /mcp/books, @agent:'/my-agent' -> /my-agent
  const ep = (s, kind) => { const v = CAP.annoText(s.a[kind]); return v[0] === '/' ? v : `/${kind === 'mcp' ? 'mcp' : 'a2a'}/${v || s.path.split('/').filter(Boolean).pop()}`; };
  const mcpSvcs = srv => srv.M ? Object.values(srv.M.services).filter(s => s.mcp && ins(srv, '@cap-js/mcp')) : [];
  const agSvcs = srv => srv.M ? Object.values(srv.M.services).filter(s => s.agent && ins(srv, '@cap-js/agents')) : [];
  const svcLine = (srv, s) => { const src = String(srv.files[s.file] || ''); const i = src.search(new RegExp('\\bservice\\s+' + s.short + '\\b')); return i < 0 ? 1 : src.slice(0, i).split('\n').length; };
  const J = o => JSON.stringify(o);
  const jsish = o => JSON.stringify(o, null, 2).replace(/"([A-Za-z_$][\w$]*)":/g, '$1:').replace(/"/g, "'");
  const jsLine = o => jsish(o).replace(/\s*\n\s*/g, ' ');

  /* ---------- LLM configuration of CAP-level agents ---------- */
  // cds.requires.llm (package.json, .cdsrc.*, .env, variables); without a kind: auto in development, aicore in hybrid and production
  function llmCfg(srv) {
    const p = ((srv.conf || {}).requires || {}).llm || {};
    return { kind: p.kind || (srv.app || ['hybrid', 'production'].includes(srv.profile) ? 'aicore' : 'auto'), resourceGroup: p.resourceGroup || p.resourcegroup || 'default', model: p.model || 'anthropic--claude-4.6-sonnet' };
  }

  /* ---------- server start hooks (called by bas-run.js) ---------- */
  BAS.capPlugFiles = (srv, M) => (srv.installed && srv.installed['@cap-js/agents'] && Object.values(M.services).some(s => s.agent))
    ? ['node_modules/@cap-js/agents/srv/entities.cds', 'node_modules/@cap-js/attachments/index.cds', 'node_modules/@cap-js/attachments/db/index.cds'] : [];
  const autowire = srv => ((srv.conf || {}).mcp || {}).autowire;
  BAS.capPlug = (srv, out) => {
    const r = {}; const m = mcpSvcs(srv); const ag = agSvcs(srv);
    if (ag.length) { out('  > init from node_modules/@cap-js/attachments/db/data/sap.attachments-ScanStates_texts.csv\n  > init from node_modules/@cap-js/attachments/db/data/sap.attachments-ScanStates.csv'); }
    Object.values(srv.M.services).forEach(s => {
      const isM = m.includes(s), isA = ag.includes(s); if (!isM && !isA) return;
      r[s.name] = { at: [].concat(isM ? [ep(s, 'mcp')] : [], isA ? [ep(s, 'agent')] : []), before: isM && debug(srv, 'mcp') ? [`[mcp] - Adapter initialized { service: '${s.short}' }`] : [], after: [], line: svcLine(srv, s) };
    });
    const after = r._after = [];
    if (m.length && debug(srv, 'mcp')) after.push(`[mcp] - registering MCP services: [ ${m.map(s => `'${s.short}'`).join(', ')} ]`, ...(autowire(srv) === false ? [] : [`[mcp] - Written OpenCode config to: ${OCF}`]));
    if (ag.length) {
      const c = srv.llm = llmCfg(srv); ag.forEach(s => { const g = agentFile(srv, s); if (g) after.push(`[agents] - ${s.short}: using ${g.path.replace(srv.root + '/', '')}${g.skills.length ? ` and ${g.skills.length} skill${g.skills.length > 1 ? 's' : ''} (${g.skills.map(x => x.name).join(', ')})` : ''}`); });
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
    const m = mcpSvcs(srv); const ag = agSvcs(srv); const aw = autowire(srv);
    if (m.length && aw !== false) { let o = {}; try { o = JSON.parse(sp.fs[OCF] || '{}'); } catch (e) { o = {}; } o.$schema = o.$schema || 'https://opencode.ai/config.json'; o.mcp = o.mcp || {};
      const cred = 'Basic ' + btoa(aw && aw.user ? `${aw.user}:${aw.password || ''}` : 'alice:'); m.forEach(s => { o.mcp['cds:' + s.short] = { type: 'remote', url: `http://localhost:${srv.port}${ep(s, 'mcp')}`, headers: { Authorization: cred }, enabled: true }; });
      FS.write(sp, OCF, JSON.stringify(o, null, 2) + '\n'); srv.ocKeys = m.map(s => 'cds:' + s.short); save(); }
    const c = srv.llm || llmCfg(srv); emit('cap-srv', { root: srv.root, port: srv.port, profile: srv.profile || '', auth: srv.authKind || '', mcp: m.map(s => s.short), agent: ag.map(s => s.short), llm: ag.length ? c.kind : '', rg: ag.length ? c.resourceGroup : '', ai: !!srv.ai, debug: String((srv.env || {}).DEBUG || '') });
  };
  BAS.capPlugStop = (sp, srv) => {
    if (!srv.ocKeys || !sp.fs[OCF]) return; let o; try { o = JSON.parse(sp.fs[OCF]); } catch (e) { return; }
    srv.ocKeys.forEach(k => { if (o.mcp) delete o.mcp[k]; }); srv.ocKeys = null;
    if (o.mcp && !Object.keys(o.mcp).length) delete o.mcp; if (Object.keys(o).filter(k => k !== '$schema').length) FS.write(sp, OCF, JSON.stringify(o, null, 2) + '\n'); else FS.rm(sp, OCF); save();
  };

  /* ---------- CQL (SELECT only) ---------- */
  const splitTop = (s, sep) => { const out = []; let d = 0, q = null, cur = ''; for (const ch of s) { if (q) { if (ch === q) q = null; cur += ch; continue; } if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; } if (ch === '(' || ch === '{') d++; if (ch === ')' || ch === '}') d--; if (ch === sep && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  // splits at " and " / " or " outside quotes and brackets
  const splitWord = (s, w) => { const out = []; let d = 0, q = null, a = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === q) q = null; continue; } if (c === "'") q = c; else if (c === '(') d++; else if (c === ')') d--; else if (!d && /\s/.test(c) && s.slice(i + 1, i + 1 + w.length).toLowerCase() === w && /\s|\(/.test(s[i + 1 + w.length] || '')) { out.push(s.slice(a, i)); a = i + 1 + w.length; i = a - 1; } } out.push(s.slice(a)); return out.map(x => x.trim()); };
  const FN = { toupper: v => v == null ? v : String(v).toUpperCase(), upper: v => v == null ? v : String(v).toUpperCase(), tolower: v => v == null ? v : String(v).toLowerCase(), lower: v => v == null ? v : String(v).toLowerCase(), length: v => v == null ? v : String(v).length, trim: v => v == null ? v : String(v).trim(), year: v => v == null ? v : +String(v).slice(0, 4), month: v => v == null ? v : +String(v).slice(5, 7), day: v => v == null ? v : +String(v).slice(8, 10) };
  const AGG = { count: (l, x) => x === '*' || !x ? l.length : l.filter(r => evalExpr(x, r) != null).length, sum: (l, x) => l.reduce((n, r) => n + Number(evalExpr(x, r) || 0), 0), avg: (l, x) => l.length ? +(l.reduce((n, r) => n + Number(evalExpr(x, r) || 0), 0) / l.length).toFixed(2) : null, min: (l, x) => l.map(r => evalExpr(x, r)).filter(v => v != null).sort((a, b) => a > b ? 1 : -1)[0], max: (l, x) => l.map(r => evalExpr(x, r)).filter(v => v != null).sort((a, b) => a > b ? 1 : -1).pop() };
  const denied = c => Object.assign(new Error(c.st === 401 ? 'Unauthorized' : 'Forbidden'), { st: c.st, reason: c.reason });
  // the elements and rows of a service entity, as this user may see them
  function entityOf(srv, svc, n, user = CAP.User.privileged) {
    const short = String(n).split('.').pop(); const E = svc.entities[short]; if (!E || !E.ent) throw new Error(`No such entity "${n}" in ${svc.short}. Use the describe tool to see the entities.`);
    const c = CAP.checkEntity(E, 'READ', user, `${svc.short}.${short}`); if (c && c.st) throw denied(c);
    const by = r => CAP.follow(srv, E.ent, r); const rows = (srv.D[E.ent.name] || []).filter(r => (!E.where || CAP.matches(r, E.where, user, by(r))) && (!c || !c.where || CAP.matches(CAP.project(E, r), c.where, user, by(r)))).map(r => CAP.project(E, r));
    return { E, els: CAP.elementsOf(E), rows };
  }
  function evalExpr(x, r) { x = String(x).trim(); const f = /^(\w+)\s*\((.*)\)$/.exec(x); if (f) { const fn = FN[f[1].toLowerCase()]; if (!fn) throw new Error(`Function ${f[1]} is not supported`); return fn(evalExpr(f[2], r)); } if (/^'.*'$/.test(x)) return x.slice(1, -1).replace(/''/g, "'"); if (/^-?\d+(\.\d+)?$/.test(x)) return +x; if (/^(null|true|false)$/i.test(x)) return JSON.parse(x.toLowerCase()); if (!(x in r)) throw new Error(`"${x}" not found in the elements of the entity`); return r[x]; }
  function cond(c, r) {
    c = c.trim(); const ors = splitWord(c, 'or'); if (ors.length > 1) return ors.some(o => cond(o, r)); const ands = splitWord(c, 'and'); if (ands.length > 1) return ands.every(o => cond(o, r));
    if (/^not\s/i.test(c)) return !cond(c.slice(4), r); if (/^\(.*\)$/s.test(c)) return cond(c.slice(1, -1), r);
    const nl = /^(.+?)\s+is\s+(not\s+)?null$/i.exec(c); if (nl) return (evalExpr(nl[1], r) == null) !== !!nl[2];
    const inl = /^(.+?)\s+(not\s+)?in\s*\((.*)\)$/i.exec(c); if (inl) { const l = evalExpr(inl[1], r); return splitTop(inl[3], ',').some(v => evalExpr(v, r) == l) !== !!inl[2]; }
    const m = /^(.+?)\s*(=|!=|<>|<=|>=|<|>|\s+not\s+like\s+|\s+like\s+)\s*(.+)$/i.exec(c); if (!m) throw new Error(`Cannot parse condition: ${c}`);
    const l = evalExpr(m[1], r), v = evalExpr(m[3], r), op = m[2].trim().toLowerCase().replace(/\s+/g, ' ');
    if (/like/.test(op)) return new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is').test(String(l == null ? '' : l)) !== /not/.test(op);
    return op === '=' ? l == v : (op === '!=' || op === '<>') ? l != v : op === '<' ? l < v : op === '>' ? l > v : op === '<=' ? l <= v : l >= v;
  }
  BAS.cql = (srv, svc, text, user) => {
    const q = String(text || '').trim().replace(/;\s*$/, '').replace(/\s+/g, ' ');
    if (!/^select\b/i.test(q)) throw new Error('Only SELECT statements are allowed.');
    const m = /^select(?:\.one)?\s+(.*?)\s*\bfrom\s+([\w.]+)\s*(?:\{(.*?)\})?\s*(?:\bwhere\s+(.*?))?\s*(?:\bgroup\s+by\s+(.*?))?\s*(?:\border\s+by\s+(.*?))?\s*(?:\blimit\s+(\d+))?$/i.exec(q);
    if (!m) throw new Error(`Cannot parse CQL: ${q}`);
    const { els, rows } = entityOf(srv, svc, m[2], user); const empty = Object.fromEntries(els.map(e => [e.name, null]));
    let colSpec = (m[3] !== undefined ? m[3] : m[1]).trim(); if (!colSpec) colSpec = '*'; const cols = splitTop(colSpec, ',').map(c => { const a = /^(.*?)\s+as\s+(\w+)$/i.exec(c); const ex = (a ? a[1] : c).trim(); const f = /^(\w+)\s*\((.*)\)$/.exec(ex); return { ex, as: a ? a[2] : f ? f[1].toLowerCase() : ex, agg: f && AGG[f[1].toLowerCase()] ? [AGG[f[1].toLowerCase()], f[2].trim()] : null }; });
    cols.forEach(c => { if (c.ex !== '*' && !c.agg) evalExpr(c.ex, empty); }); if (m[4]) cond(m[4], empty); // unknown elements are an error, also when there are no rows
    let rs = rows.filter(r => !m[4] || cond(m[4], r));
    if (m[5] || cols.some(c => c.agg)) { const by = m[5] ? splitTop(m[5], ',') : []; const g = new Map(); if (!by.length) g.set('', rs); else rs.forEach(r => { const k = J(by.map(b => evalExpr(b, r))); g.set(k, (g.get(k) || []).concat([r])); }); rs = [...g.values()].map(l => Object.fromEntries(cols.map(c => [c.as, c.agg ? c.agg[0](l, c.agg[1]) : l.length ? evalExpr(c.ex, l[0]) : null]))); }
    const sort = l => { if (m[6]) splitTop(m[6], ',').reverse().forEach(s => { const [c, d] = s.split(/\s+/); l = l.slice().sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (/desc/i.test(d || '') ? -1 : 1)); }); return l.slice(0, Math.min(+(m[7] || 1000), 1000)); };
    if (m[5] || cols.some(c => c.agg)) return sort(rs);
    return sort(rs).map(r => { const o = {}; cols.forEach(c => { if (c.ex === '*') els.forEach(e => { o[e.name] = r[e.name] === undefined ? null : r[e.name]; }); else o[c.as] = evalExpr(c.ex, r); }); return o; });
  };
  // cds.mcp.format: cqn -> the query tool takes { SELECT: { from: { ref: ['Books'] }, columns, where, orderBy, limit } }
  const cqnToCql = c => { const s = (c || {}).SELECT; if (!s || !s.from) throw new Error('Only SELECT queries in CQN format are allowed.'); const x = v => typeof v === 'string' ? v : v.ref ? v.ref.join('.') : v.val !== undefined ? (typeof v.val === 'string' ? `'${v.val.replace(/'/g, "''")}'` : String(v.val)) : v.func ? `${v.func}(${(v.args || []).map(x).join(', ')})` : v.xpr ? `(${v.xpr.map(x).join(' ')})` : ''; const f = s.from.ref ? s.from.ref.join('.') : s.from;
    return `SELECT ${(s.columns || ['*']).map(v => x(v) + (v.as ? ` as ${v.as}` : '')).join(', ')} from ${f}${s.where ? ` where ${s.where.map(x).join(' ')}` : ''}${s.groupBy ? ` group by ${s.groupBy.map(x).join(', ')}` : ''}${s.orderBy ? ` order by ${s.orderBy.map(o => x(o) + (o.sort ? ' ' + o.sort : '')).join(', ')}` : ''}${s.limit && s.limit.rows ? ` limit ${s.limit.rows.val}` : ''}`; };
  // Token-Oriented Object Notation (tabular arrays)
  const toon = rows => { if (!rows.length) return '[0]:'; const ks = Object.keys(rows[0]); const v = x => x == null ? 'null' : /[,:\n"]|^\s|\s$/.test(String(x)) ? JSON.stringify(String(x)) : String(x); return `[${rows.length}]{${ks.join(',')}}:\n` + rows.map(r => '  ' + ks.map(k => v(r[k])).join(',')).join('\n'); };
  BAS.toon = toon;

  /* ---------- describe ---------- */
  const hint = d => [CAP.titleOf(d), CAP.docOf(d), CAP.annoText((d.a || {})['mcp.instructions'])].filter(Boolean).join(' · ').replace(/\s+/g, ' ');
  const sig = o => `${o.name}(${o.params.map(p => p.name + ': ' + p.type).join(', ')})${o.returns ? ' returns ' + o.returns : ''}`;
  function describe(srv, svc, a = {}, user) {
    const en = a.entities || a.entity; const an = a.actions || a.action; const note = d => { const t = hint(d); return t ? ` — ${t}` : ''; };
    if (en) { const { E, els } = entityOf(srv, svc, [].concat(en)[0], user); return `Entity ${svc.short}.${E.name}${note(E)}${note(E) || !hint(E.ent) ? '' : ` — ${hint(E.ent)}`}\nElements:\n` + els.map(e => `- ${e.name}: ${e.f.type || 'String'}${e.f.key ? ' (key)' : ''}${note(e.f)}`).join('\n'); }
    if (an) { const o = svc.ops[[].concat(an)[0]]; if (!o) throw new Error(`No such action or function "${an}"`); return `${o.kind} ${sig(o)}${note(o)}${o.params.length ? `\nParameters:\n${o.params.map(p => `- ${p.name}: ${p.type}${note(p)}`).join('\n')}` : ''}`; }
    const es = Object.values(svc.entities).filter(e => e.ent); const ops = Object.values(svc.ops);
    return `Service ${svc.short}${note(svc)}\nEntities:\n${es.map(e => `- ${e.name} (${CAP.elementsOf(e).map(x => x.name).join(', ')})${note(e) || (hint(e.ent) ? ` — ${hint(e.ent)}` : '')}`).join('\n')}${ops.length ? `\nActions and functions:\n${ops.map(o => `- ${o.kind} ${sig(o)}${note(o)}`).join('\n')}` : ''}`;
  }

  /* ---------- MCP endpoint ---------- */
  const INSTR = 'Always use the `describe` tool to explore the data model and available actions/functions. Only then use `query` to read data or `call` to invoke actions or functions.';
  const QDESC = "CAP CQL statement to execute queries; only SELECT statements are allowed. CQL is a superset of SQL, that supports path expressions to follow associations instead of JOINs, e.g. SELECT author.name from Books, postfix projection syntax, with nested expands, e.g. SELECT from Authors { ID, name, books { ID, title }}, standard CAP/OData functions and aggregates (count, sum, avg, min, max, lower, upper, substring, year, month, day, etc.). Database functions (CURRENT_USER, SESSION_USER, SYSUUID, CURRENT_SCHEMA) are not supported. LIMIT is auto-injected to the service max.";
  const jsonType = t => /^(cds\.)?(Integer|Int16|Int32|Int64|UInt8)\b/.test(t) ? 'integer' : /^(cds\.)?(Decimal|Double)\b/.test(t) ? 'number' : /^(cds\.)?Boolean\b/.test(t) ? 'boolean' : /^(many|array of)\b/.test(t) ? 'array' : 'string';
  const props = o => Object.fromEntries(o.params.map(p => [p.name, Object.assign({ type: jsonType(p.type) }, hint(p) ? { description: hint(p) } : {})]));
  const mcpCfg = srv => (srv && srv.conf || {}).mcp || {};
  const toolsOf = (svc, cfg = {}) => { const pre = String(cfg.prefix || '').replace('{service.name}', svc.name); const ops = Object.values(svc.ops); return [{ name: pre + 'describe', description: `Describe the data model of ${svc.short} service. Returns an overview of all entities and actions with descriptions. Specify 'entity' to get element details, or 'action' to get parameter details.`, inputSchema: { type: 'object', properties: Object.assign({ entity: { type: 'string', enum: Object.keys(svc.entities) } }, ops.length ? { action: { type: 'string', enum: ops.map(o => o.name) } } : {}) } },
    { name: pre + 'query', description: QDESC, inputSchema: cfg.format === 'cqn' ? { type: 'object', properties: { cqn: { type: 'object', description: 'The SELECT query in CQN format' } }, required: ['cqn'] } : { type: 'object', properties: { cql: { type: 'string', description: 'The CQL SELECT statement' } }, required: ['cql'] } }]
    .concat(!ops.length ? [] : cfg.per_action_tool ? ops.map(o => ({ name: pre + o.name, description: hint(o) || `Call the ${o.kind} ${o.name} of ${svc.short}.`, inputSchema: { type: 'object', properties: props(o), required: o.params.map(p => p.name) } }))
      : [{ name: pre + 'call', description: `Call an unbound action or function of ${svc.short}: ${ops.map(o => o.name).join(', ')}. Use 'describe' with the action first to learn its parameters.`, inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ops.map(o => o.name) }, parameters: { type: 'object' } }, required: ['action'] } }]); };
  // runs an unbound action or function for this user; a refusal is an error with st
  async function callOp(srv, svc, name, args, user, headers) {
    const op = svc.ops[name]; if (!op) throw new Error(`No such action or function "${name}" in ${svc.short}.`); const miss = op.params.filter(p => args[p.name] === undefined || args[p.name] === null || args[p.name] === ''); if (miss.length) throw new Error(`Missing required parameter${miss.length > 1 ? 's' : ''}: ${miss.map(p => p.name).join(', ')}`);
    const extra = Object.keys(args).find(k => !op.params.some(p => p.name === k)); if (extra) throw new Error(`Unknown parameter "${extra}" for ${op.name}`); const c = CAP.check(op.a, op.name, user); if (c && c.st) { srv.log(`[cds] - ${c.st} > ${c.reason}`); throw denied(c); }
    const r = await CAP.run(srv, svc, op.name, null, Object.assign({}, args), { user, headers: headers || {} }); if (r.body) throw Object.assign(new Error((r.body.error || {}).message || 'Error'), { st: r.status }); return r.result === undefined ? null : r.result;
  }
  async function mcpRpc(srv, svc, b, via, user, headers) {
    const id = b.id === undefined ? null : b.id; const res = result => ({ status: 200, type: 'text/event-stream', body: `event: message\ndata: ${J({ result, jsonrpc: '2.0', id })}` });
    const log = s => { if (debug(srv, 'mcp')) srv.log(s); }; const cfg = mcpCfg(srv); const p = b.params || {}; const a = p.arguments || {}; const pre = String(cfg.prefix || '').replace('{service.name}', svc.name); const tool = String(p.name || '').startsWith(pre) ? String(p.name || '').slice(pre.length) : '';
    const ev = o => emit('mcp', Object.assign({ svc: svc.short, act: b.method, tool: p.name || '', cql: a.cql || '', via, user: user.id, app: srv.app || '' }, o));
    if (b.method === 'tools/call') {
      const opn = tool === 'call' ? String(a.action || a.name || '') : svc.ops[tool] && cfg.per_action_tool ? tool : '';
      try {
        let r;
        if (tool === 'describe') { const en = [].concat(a.entity || a.entities || [])[0]; log(`[mcp] - describe { service: '${svc.short}', ${en ? `entity: '${en}'` : `entities: [ ${Object.keys(svc.entities).map(e => `'${e}'`).join(', ')} ]`} }`); r = { content: [{ type: 'text', text: describe(srv, svc, a, user) }] }; }
        else if (tool === 'query') { const cql = a.cqn ? cqnToCql(a.cqn) : a.cql; log(`[mcp] - query {\n  service: '${svc.short}',\n  cql: ${J(cql || '').replace(/^"|"$/g, () => /'/.test(cql || '') ? '"' : "'")}\n}`); const rows = BAS.cql(srv, svc, cql, user); r = { content: [{ type: 'text', text: toon(rows) }], structuredContent: { rows } }; }
        else if (tool === 'call' && !Object.keys(svc.ops).length) throw new Error(`${svc.short} has no actions or functions`);
        else if (opn) { const args = tool === 'call' ? a.parameters || a.args || {} : a; log(`[mcp] - ${svc.short} - call ${opn} ${jsLine(args)}`); const v = await callOp(srv, svc, opn, args, user, headers); r = { content: [{ type: 'text', text: typeof v === 'string' ? v : J(v) }], structuredContent: { result: v } }; }
        else if (tool === 'call') throw new Error("Missing required parameter: action");
        else { ev({ ok: false }); return { status: 200, type: 'application/json', body: { jsonrpc: '2.0', id, error: { code: -32602, message: `Tool ${p.name} not found` } } }; }
        ev({ ok: true, action: opn, args: J(a.parameters || a.args || {}), res: r.content[0].text.slice(0, 300) }); return res(r);
      } catch (e) { log(`[mcp] - error { message: '${e.message}' }`); ev({ ok: false, action: opn, st: e.st || 0, res: e.message }); return res({ content: [{ type: 'text', text: e.message }], isError: true }); }
    }
    ev({});
    if (b.method === 'initialize') { const own = CAP.annoText(svc.a['mcp.instructions']); return res({ protocolVersion: '2025-11-25', capabilities: { tools: { listChanged: false } }, serverInfo: { name: svc.short, version: '1.0.0', description: hint({ a: { title: svc.a.title, description: svc.a.description }, doc: svc.doc }) || `MCP server for ${svc.short}` }, instructions: INSTR + (own ? `\n\n${own}` : '') }); }
    if (/^notifications\//.test(b.method || '')) return { status: 202, type: 'text/plain', body: '' };
    if (b.method === 'ping') return res({});
    if (b.method === 'tools/list') { const l = toolsOf(svc, cfg); log(`[mcp] - Registered tool { tool: 'describe', service: '${svc.short}' }`); l.slice(1).forEach(t => log(`[mcp] - Registered generic tool { tool: '${t.name}', service: '${svc.short}' }`)); return res({ tools: l }); }
    return { status: 200, type: 'application/json', body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${b.method}` } } };
  }
  // requests to /mcp/... and /a2a/...; the user comes from the auth strategy of the server
  BAS.capProto = (srv, method, path, body, headers, q, user = CAP.User.anonymous) => {
    const at = (l, k) => l.map(s => ({ s, e: ep(s, k) })).find(x => path === x.e || path.startsWith(x.e + '/')); const M = at(mcpSvcs(srv), 'mcp'); const A = M ? null : at(agSvcs(srv), 'agent'); const hit = M || A; if (!hit) return null;
    const svc = hit.s; const rest = path.slice(hit.e.length); const client = headers['x-mybtp-client'];
    if (A && /\.well-known\/agent(-card)?\.json$/.test(rest)) { emit('agent-card', { svc: svc.short }); return Promise.resolve({ status: 200, type: 'application/json', body: agentCard(srv, svc) }); }
    const c = CAP.checkService(srv, svc, user); if (c) { emit(M ? 'mcp' : 'agent-chat', { svc: svc.short, act: method, ok: false, st: c.st, via: client || 'http', user: user.id, app: srv.app || '' }); return Promise.resolve(CAP.refused(srv, c)); }
    if (M) {
      if (method !== 'POST') { emit('mcp', { svc: svc.short, act: method, via: client || 'http' }); return Promise.resolve({ status: 405, type: 'application/json', body: { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null } }); }
      return mcpRpc(srv, svc, body && typeof body === 'object' ? body : {}, client || 'http', user, headers);
    }
    if (method === 'GET') return Promise.resolve({ status: 200, type: 'text/html', body: { __agentPreview: svc.name } });
    if (method === 'POST') { const b = body && typeof body === 'object' ? body : {}; const msg = (b.params || {}).message || {}; const id = b.id === undefined ? null : b.id; const txt = (msg.parts || []).map(p => p.text || '').join(' ');
      const over = quota(srv, user, txt); if (over) return Promise.resolve({ status: over.st, type: 'application/json', headers: over.retry ? { 'retry-after': String(over.retry) } : {}, body: { jsonrpc: '2.0', id, error: { code: over.st === 429 ? -32029 : -32602, message: over.text } } });
      return agentAsk(srv, svc, txt, client || 'a2a', { user, headers, taskId: msg.taskId, contextId: msg.contextId }).then(r => ({ status: 200, type: 'application/json', body: { jsonrpc: '2.0', id, result: a2aResult(r, msg) } })); }
    return null;
  };
  // cds.agents.quotas: checked before the agent starts
  function quota(srv, user, txt) {
    const q = ((srv.conf || {}).agents || {}).quotas || {}; const now = Date.now(); const T0 = srv.taskLog = (srv.taskLog || []).filter(x => now - x.at < 36e5); const wait = Math.ceil((36e5 - now % 36e5) / 1000);
    if (q.maxIncomingMessageLength && txt.length > +q.maxIncomingMessageLength) return { st: 400, text: `The message exceeds the maximum length of ${q.maxIncomingMessageLength} characters` };
    if (q.maxTasksPerHour && T0.length >= +q.maxTasksPerHour) return { st: 429, retry: wait, text: `The maximum of ${q.maxTasksPerHour} tasks per hour is reached` };
    if (q.maxTasksPerHourPerUser && T0.filter(x => x.user === user.id).length >= +q.maxTasksPerHourPerUser) return { st: 429, retry: wait, text: `The maximum of ${q.maxTasksPerHourPerUser} tasks per hour and user is reached` };
    T0.push({ at: now, user: user.id }); return null;
  }
  // an A2A message for a finished answer, a task when the agent waits for the user
  const a2aResult = (r, msg) => { const m = { kind: 'message', role: 'agent', messageId: guid(), parts: [{ kind: 'text', text: r.text }] }; if (r.tools && r.tools.length) m.metadata = { tools: r.tools }; if (!r.task) return m; m.taskId = r.task.id; m.contextId = r.task.contextId; return { kind: 'task', id: r.task.id, contextId: r.task.contextId, status: { state: r.task.state, message: m, timestamp: new Date().toISOString() }, history: msg.parts ? [Object.assign({ kind: 'message', role: 'user' }, msg)] : [] }; };

  /* ---------- AGENTS.md and skills ---------- */
  const front = t => { const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(String(t || '')); if (!m) return { head: {}, body: String(t || '').trim() }; let head = {}; try { head = (window.IS && IS.yaml ? IS.yaml(m[1]) : null) || {}; } catch (e) { head = Object.fromEntries((m[1].match(/^\w+:\s*\S.*$/gm) || []).map(l => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]; })); } return { head, body: m[2].trim() }; };
  // AGENTS.md next to the .cds file of the service: { path, head, body, skills }
  function agentFile(srv, svc) {
    const dir = svc.file.replace(/\/[^/]*$/, ''); const p = dir + '/AGENTS.md'; const t = srv.files[p]; if (t === undefined) return null;
    const skills = Object.keys(srv.files).filter(f => f.startsWith(dir + '/skills/') && /\/SKILL\.md$/.test(f)).map(f => { const x = front(srv.files[f]); return { name: x.head.name || f.split('/').slice(-2)[0], description: String(x.head.description || '').trim(), tags: (x.head.metadata || {}).tags || [], examples: (x.head.metadata || {}).examples || [], body: x.body }; });
    return Object.assign({ path: p, skills }, front(t));
  }
  function agentCard(srv, svc) {
    const es = Object.keys(svc.entities); const g = agentFile(srv, svc); const h = g ? g.head : {}; const host = srv.app ? srv.url || '' : `http://localhost:${srv.port}`; const ops = Object.values(svc.ops);
    return { name: h.name || svc.short, description: String(h.description || '').trim() || hint(svc) || `Agent for ${svc.short}`, url: `${host}${ep(svc, 'agent')}`, version: String(h.version || '1.0.0'), protocolVersion: '0.3.0', preferredTransport: 'JSONRPC',
      capabilities: { streaming: true, pushNotifications: false }, defaultInputModes: ['text/plain'], defaultOutputModes: ['text/plain'],
      skills: g && g.skills.length ? g.skills.map(s => ({ id: s.name, name: s.name, description: s.description, tags: [].concat(s.tags), examples: [].concat(s.examples) })) : [{ id: 'query', name: 'Data Query', description: `Query data from the service. Available entities: \n ${es.join(', ')}`, examples: es.map(e => `Show me all ${e}`), tags: ['query', 'data', 'read'].concat(es.map(e => e.toLowerCase())) }].concat(ops.length ? [{ id: 'call', name: 'Service Actions', description: `Call actions and functions of the service: ${ops.map(o => o.name).join(', ')}`, examples: [], tags: ['action'].concat(ops.map(o => o.name)) }] : []) };
  }

  /* ---------- a question in plain words -> a tool call ---------- */
  const STOP = 'a an the of for to in on at by with about from and or is are was were be do does did have has had i me my we our you your it its this that these those there which what who whom whose when where why how many much all any some show list give tell find get please can could would should ticket tickets number id'.split(' ');
  const stem = w => w.length > 4 ? w.toLowerCase().replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '') : w.toLowerCase();
  const wordsOf = t => (String(t || '').toLowerCase().match(/[\p{L}\d]+/gu) || []);
  const nameWords = n => String(n).replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[\s_]+/).map(w => w.toLowerCase());
  const single = n => String(n).toLowerCase().replace(/ies$/, 'y').replace(/s$/, '');
  const quote = v => typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
  function nl2cql(srv, svc, text, user) {
    const t = String(text || '').toLowerCase(); const names = Object.values(svc.entities).filter(e => e.ent).map(e => e.name); const en = names.find(n => t.includes(n.toLowerCase()) || t.includes(single(n))) || names[0]; if (!en) return null;
    let x; try { x = entityOf(srv, svc, en, user); } catch (e) { return { deny: e.message }; } const { els, rows } = x;
    const gone = CAP.columns(x.E.ent).map(f => f.name).find(n => n.length > 3 && !els.some(e => e.ref === n || e.name === n) && wordsOf(t).includes(n.toLowerCase())); if (gone) return { en, hidden: gone, els: els.map(e => e.name) }; // an element that the service does not expose
    const key = (els.find(e => e.f.key) || els[0] || {}).name;
    const strF = els.filter(e => !e.f.key && (!e.f.type || /String/i.test(e.f.type))).map(e => e.name); const many = /how many|\bcount\b|number of/.test(t); const asked = els.map(e => e.name).filter(n => n !== key && wordsOf(t).some(w => stem(w) === stem(n.toLowerCase())));
    const keyUsed = Object.values(svc.ops).some(o => o.params.some(p => p.name.toLowerCase().replace(/_?id$/, '') === single(nameWords(en).pop()))); // sendReply(ticket) needs the ID of a ticket
    const short = [key].concat(strF.slice(0, 2)); const cnt = w => ({ en, cql: `SELECT count(*) as count from ${en}${w ? ' where ' + w : ''}`, count: true, what: w });
    // one row by its key: "ticket 2", "Tickets with ID 2", "#2"
    const kn = els.find(e => e.f.key && /Int/.test(e.f.type || '')) ? new RegExp(`(?:\\b(?:${single(en)}s?|id|no\\.?|number)\\s*(?:id|no\\.?|number)?\\s*[=:#]?\\s*|#)(\\d+)\\b`).exec(t) : null;
    if (kn && !many) return { en, cql: `SELECT ${asked.length ? [key].concat(asked).join(', ') : els.map(e => e.name).join(', ')} from ${en} where ${key} = ${kn[1]}`, one: kn[1], field: key, value: kn[1] };
    for (const f of strF) { const vals = [...new Set(rows.map(r => r[f]).filter(Boolean))]; const hit = vals.find(v => t.includes(String(v).toLowerCase())) || vals.find(v => { const last = String(v).split(/\s+/).pop().toLowerCase(); return last.length > 3 && !STOP.includes(last) && String(v).length < 60 && new RegExp('\\b' + last.replace(/[^\p{L}\d]/gu, '.') + '\\b').test(t); });
      if (hit) { const w = `${f} = ${quote(hit)}`; if (many) return cnt(w); const other = strF.find(y => y !== f) || f; const cols = !keyUsed && els.length <= 5 && !els.some(e => /LargeString|\(\d{4,}\)/.test(e.f.type || '')) ? [other] : [...new Set([key].concat(asked.length ? asked : [other]))]; return { en, cql: `SELECT ${cols.join(', ')} from ${en} where ${w}`, field: f, value: hit, show: cols.length === 1 ? other : '' }; } }
    // words that occur in the texts: "tickets about the gripper"
    const w = wordsOf(t).filter(y => y.length > 3 && !STOP.includes(y) && !nameWords(en).includes(y) && stem(y) !== stem(en.toLowerCase())); const inText = strF.length ? w.find(y => rows.some(r => strF.some(f => String(r[f] || '').toLowerCase().includes(stem(y))))) : null;
    if (inText) { const s = stem(inText); const c = strF.filter(f => rows.some(r => String(r[f] || '').toLowerCase().includes(s))).map(f => `lower(${f}) like '%${s}%'`).join(' or '); return many ? cnt(c) : { en, cql: `SELECT ${short.join(', ')} from ${en} where ${c}`, field: 'text', value: inText }; }
    if (many) return cnt('');
    if (/\b(all|list|show|which|what)\b/.test(t) && (t.includes(en.toLowerCase()) || t.includes(single(en)))) return { en, cql: `SELECT from ${en} { ${els.map(e => e.name).join(', ')} }`, all: true };
    return null;
  }
  // an action of the service that the text asks for, with its parameters: { op, args, missing }
  function nl2call(srv, svc, text, user) {
    const tw = wordsOf(text).map(stem); let best = null;
    Object.values(svc.ops).forEach(op => { const nw = nameWords(op.name).map(stem); const hit = nw.filter(w => tw.includes(w)).length / nw.length; const dw = wordsOf(CAP.docOf(op)).filter(w => w.length > 3 && !STOP.includes(w)).map(stem); const dh = dw.filter(w => tw.includes(w)).length; const score = hit + Math.min(dh, 3) * .15; if (hit >= .5 && (!best || score > best.score)) best = { op, score, hit }; });
    if (!best) return null; const { op } = best;
    // "Which tickets are open?" asks for data, even when a function is called openTickets
    if (/^\s*(how many|which|what|who|when|where|list|show|find|are|is|do|does)\b/i.test(text)) { if (best.hit < 1) return null; const data = new Set(); Object.values(svc.entities).filter(e => e.ent).forEach(e => { nameWords(e.name).forEach(w => data.add(stem(w))); CAP.elementsOf(e).forEach(x => data.add(stem(x.name.toLowerCase()))); (srv.D[e.ent.name] || []).forEach(r => Object.values(r).forEach(v => { if (typeof v === 'string' && v.length < 40) wordsOf(v).forEach(w => data.add(stem(w))); })); }); if (nameWords(op.name).every(w => data.has(stem(w)))) return null; }
    const args = {}; const nums = (String(text).match(/\d+(?:\.\d+)?/g) || []).map(Number); const quoted = (String(text).match(/["“']([^"”']{2,})["”']/g) || []).map(s => s.slice(1, -1));
    op.params.forEach(p => { const E = Object.values(svc.entities).find(e => e.ent && single(e.name) === single(p.name.replace(/(_?id|no)$/i, ''))); const n = new RegExp(`${p.name}\\s*[:=#]?\\s*(\\d+(?:\\.\\d+)?)`, 'i').exec(text);
      if (/integer|number/.test(jsonType(p.type))) { if (n) { args[p.name] = Number(n[1]); nums.splice(nums.indexOf(Number(n[1])), 1); return; } if (E) { try { const { els, rows } = entityOf(srv, svc, E.name, user); const k = (els.find(e => e.f.key) || els[0]).name; const byNo = nums.findIndex(v => rows.some(r => r[k] == v)); if (byNo >= 0) { args[p.name] = nums.splice(byNo, 1)[0]; return; } const byText = rows.find(r => els.some(e => typeof r[e.name] === 'string' && r[e.name].length < 80 && r[e.name].length > 3 && String(text).toLowerCase().includes(r[e.name].toLowerCase()))); if (byText) { args[p.name] = byText[k]; return; } } catch (e) { /* no access to the entity: ask for the value */ } } if (nums.length) args[p.name] = nums.shift(); return; }
      if (jsonType(p.type) === 'boolean') { args[p.name] = !/\b(no|not|without|false)\b/i.test(text); return; } const after = new RegExp(`\\b${p.name}\\s*(?:is|:|=)?\\s+([\\w äöüß-]+?)(?:[.,;]|$)`, 'i').exec(text); if (quoted.length) args[p.name] = quoted.shift(); else if (after) args[p.name] = after[1].trim(); });
    return { op, args, missing: op.params.filter(p => args[p.name] === undefined) };
  }
  // the skill (skills/<name>/SKILL.md) that fits a question: words of its name and examples, or two words of its description
  const mainWords = t => wordsOf(t).filter(w => w.length > 3 && !STOP.includes(w)).map(stem);
  const skillOf = (g, text) => { const w = [...new Set(mainWords(text))]; const hits = t => { const n = new Set([].concat(t).flatMap(x => mainWords(x))); return w.filter(x => n.has(x)).length; }; return (g ? g.skills : []).find(s => hits([s.name].concat(s.examples)) || hits(s.description) > 1); };
  // the list items of a skill are rules in their order: rows that share a word with the first rule come first
  function ranked(skill, rows) {
    const rules = (skill.body.match(/^\s*(?:[-*]|\d+\.)\s+.+$/gm) || []).map(mainWords); const place = r => { const w = new Set(Object.values(r).filter(v => typeof v === 'string').flatMap(v => mainWords(v))); const i = rules.findIndex(l => l.some(x => w.has(x))); return i < 0 ? rules.length : i; };
    return rows.some(r => place(r) < rules.length) ? rows.map((r, i) => [place(r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]) : null;
  }
  const sentence = v => { const s = String(v == null ? '-' : v); return s.length > 220 ? s.slice(0, 217) + '…' : s; };
  function answerFrom(svc, plan, rows) {
    if (!plan) return null;
    if (plan.count) { const n = rows[0] ? rows[0].count : 0; return plan.what ? `${n} of the ${plan.en} match (${plan.what}).` : `There are ${n} ${plan.en} in ${svc.short}.`; }
    if (plan.one) { if (!rows.length) return `There is no entry with ${plan.field} ${plan.value} in ${plan.en}.`; return Object.entries(rows[0]).map(([k, v]) => `- ${k}: ${sentence(v)}`).join('\n'); }
    if (plan.all) return rows.map(r => '- ' + Object.values(r).map(sentence).join(' · ')).join('\n');
    if (!rows.length) return `I found nothing with ${plan.field} = ${plan.value}.`;
    return rows.map(r => '- ' + (plan.show ? r[plan.show] : Object.values(r).map(sentence).join(' · '))).join('\n');
  }
  function aiCheck(srv) {
    const c = srv.llm || llmCfg(srv);
    if (!srv.ai) return 'Agent error: Could not find service credentials for AI Core. Please check the service binding.';
    const ok = window.AIC && AIC.clients ? AIC.clients().some(x => x.j.clientid === srv.ai.clientid) : true;
    if (!ok) return 'Agent error: Request failed with status code 401: invalid client credentials in AICORE_SERVICE_KEY. Use the JSON of an AI Core service key.';
    const deps = (S.ai && S.ai.deployments || []).filter(d => d.status === 'RUNNING' && (d.rg || 'default') === c.resourceGroup && (S.ai.configs || []).some(x => x.id === d.config && x.scenario === 'orchestration'));
    if (!deps.length) return `Agent error: No deployment matched the given criteria: {"scenarioId":"orchestration"}. Make sure the deployment is successful and it is available in the "${c.resourceGroup}" resource group.`;
    if (!/^anthropic--claude-4\.6-sonnet$/.test(c.model) && typeof MODELS !== 'undefined' && !MODELS.some(m => m.name === c.model || m.id === c.model)) return `Agent error: Request failed with status code 400: Model ${c.model} not supported.`;
    return '';
  }
  // the description of AGENTS.md as a sentence: "Helps the ticket agents …" becomes "This agent helps the ticket agents …"
  const aboutMe = g => { const d = String(g.head.description || '').trim(); return /^(?:Answers|Assists|Creates|Explains|Finds|Gives|Handles|Helps|Knows|Looks|Manages|Reads|Sends|Shows|Supports|Tells|Works|Writes)\b/.test(d) ? `This agent ${d[0].toLowerCase()}${d.slice(1)}` : d; };
  // the agent: plans a tool call, asks for approval when the action has @agent.hitl, runs the tool as the signed-in user
  function agentAsk(srv, svc, text, via, o = {}) {
    const user = o.user || CAP.User.anonymous; const c = srv.llm || llmCfg(srv); const g = agentFile(srv, svc); const tools = []; text = String(text || ''); const dbg = s => { if (debug(srv, 'agents')) srv.log(s); }; const audit = (ev, d) => { if (srv.installed && srv.installed['@cap-js/audit-logging']) { srv.log(`[audit-log] - SecurityEvent: { data: '${J(Object.assign({ event: ev, agent: svc.short }, d))}', user: '${user.id}' }`); emit('audit-log', Object.assign({ event: ev, svc: svc.short, user: user.id }, d)); } };
    const fin = (ok, out, extra) => { const x = extra || {}; emit('agent-chat', Object.assign({ svc: svc.short, kind: c.kind, rg: c.resourceGroup, ok, text: text.slice(0, 300), via, user: user.id, ans: String(out).slice(0, 300), tools: tools.map(t => t.tool + (t.action ? ' ' + t.action : '')) }, Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'task')), x.task ? { state: x.task.state, action: x.task.op, args: J(x.task.args), decision: x.task.decision || '' } : {})); audit(ok ? (x.task && x.task.state === 'input-required' ? 'AgentInputRequired' : 'AgentTaskCompleted') : 'AgentTaskFailed', {}); return Promise.resolve(Object.assign({ ok, text: out, tools }, x)); };
    dbg(`[agents] - ${svc.short} request {\n  text: ${J(text.slice(0, 120)).replace(/^"|"$/g, "'")}\n}`);
    if (c.kind === 'mock') return fin(true, 'This is a mock response. The mock LLM answers every message with this same text, so you can try the chat round trip without a real LLM.');
    if (c.kind === 'auto') return fin(false, 'Agent error: No LLM is configured. In development, kind "auto" looks for the settings of a local coding agent (Claude Code, OpenCode, Codex) and found none. Set cds.requires.llm.kind to mock or aicore.');
    if (c.kind !== 'aicore') return fin(false, `Agent error: Unknown LLM kind "${c.kind}". Use mock, aicore or auto.`);
    const e = aiCheck(srv); if (e) return fin(false, e);
    const all = srv.tasks = srv.tasks || {}; const open = o.taskId ? all[o.taskId] : Object.values(all).filter(t => t.svc === svc.name && t.user === user.id && t.contextId === (o.contextId || '') && t.state === 'input-required').pop(); if (!open || open.state !== 'input-required') audit('AgentTaskStarted', {});
    const runOp = async (op, args, task) => {
      tools.push({ tool: 'call', action: op.name, parameters: args }); srv.log(`[mcp] - ${svc.short} - call ${op.name} ${jsLine(args)}`); audit('ToolInvocation', { tool: op.name });
      try { const v = await callOp(srv, svc, op.name, args, user, o.headers); if (task) task.state = 'completed'; const out = typeof v === 'string' ? v : v === null ? `Done: ${op.name} has run.` : typeof v !== 'object' ? `${op.name} returned ${v}.` : '```\n' + JSON.stringify(v, null, 2) + '\n```'; return fin(true, out, Object.assign({ call: op.name, st: 200 }, task ? { task } : {})); }
      catch (er) { if (task) task.state = 'completed'; return fin(false, er.st === 403 ? `I am not allowed to run ${op.name} for you: ${[].concat(op.a.requires || []).length ? `it needs the role ${[].concat(op.a.requires).map(CAP.annoText).join(' or ')}` : 'you lack the authorization'}. (403 Forbidden)` : `${op.name} failed: ${er.message}`, Object.assign({ call: op.name, st: er.st || 500 }, task ? { task } : {})); } };
    const wait = (task, out) => { task.state = 'input-required'; all[task.id] = task; return fin(true, out, { task }); }; const long = v => typeof v === 'string' && v.length > 60;
    const ask = (op, args) => { const l = Object.entries(args); return `I would like to run **${op.name}** with ${jsLine(Object.fromEntries(l.filter(([, v]) => !long(v))))}.${l.filter(([, v]) => long(v)).map(([k, v]) => `\n\n**${k}**\n${v}`).join('')}${l.some(([, v]) => long(v)) ? '\n\n' : ' '}This action needs your approval: approve or reject?`; };
    const start = (op, args) => { if (op.a['agent.hitl'] === undefined || op.a['agent.hitl'] === false) return runOp(op, args); return wait({ id: guid(), contextId: o.contextId || '', svc: svc.name, user: user.id, op: op.name, args, ask: 'approval' }, ask(op, args)); };
    if (open && open.state === 'input-required') { const op = svc.ops[open.op];
      if (open.ask === 'approval') { if (/^\s*(y|yes|ok|okay|sure|approved?|go ahead|do it|ja|please do)\b/i.test(text)) { dbg(`[agents] - task ${open.id} resumed: approved`); audit('AgentTaskResumed', { decision: 'approve' }); open.decision = 'approve'; return runOp(op, open.args, open); } if (/^\s*(n|no|nope|reject(ed)?|cancel|stop|don'?t|nein)\b/i.test(text)) { open.state = 'completed'; open.decision = 'reject'; dbg(`[agents] - task ${open.id} resumed: rejected`); audit('AgentTaskResumed', { decision: 'reject' }); return fin(true, `OK, I did not run ${op.name}.`, { task: open }); } open.state = 'canceled'; audit('AgentTaskCanceled', {}); audit('AgentTaskStarted', {}); }
      else { const p = open.missing[0]; const v = /integer|number/.test(jsonType(p.type)) ? Number((/\d+(?:\.\d+)?/.exec(text) || [])[0]) : text.trim(); if (v || v === 0) { open.args[p.name] = v; open.missing.shift(); if (open.missing.length) return wait(open, `And ${open.missing[0].name}?`); open.state = 'completed'; return start(op, open.args); } open.state = 'canceled'; } }
    const es = Object.keys(svc.entities); const first = es[0]; const title = (g && g.head.name) || svc.short;
    if (/^\s*(hi|hello|hey)\b|who are you|what can you do|^\s*help\b/i.test(text)) return fin(true, g ? `Hello! I am ${title}. ${aboutMe(g)}`.trim() : `Hello! I am the agent for ${svc.short}. I can answer questions about its data: ${es.join(', ')}. For example: "Show me all ${first}"${first === 'Books' ? ' or "Which books are by Edgar Allan Poe?"' : ''}`);
    const call = nl2call(srv, svc, text, user); const maker = call && call.missing.length === 1 && jsonType(call.missing[0].type) === 'string' ? Object.values(svc.ops).find(q => q !== call.op && /String/.test(q.returns || '') && q.a['agent.hitl'] === undefined && q.params.length && q.params.every(p => call.args[p.name] !== undefined) && nameWords(q.name).slice(1).some(w => nameWords(call.op.name).includes(w))) : null;
    // "write a reply to ticket 3 and send it": suggestReply writes the text that sendReply needs
    if (maker) { const a = Object.fromEntries(maker.params.map(p => [p.name, call.args[p.name]])); tools.push({ tool: 'describe' }, { tool: 'call', action: maker.name, parameters: a }); srv.log(`[mcp] - ${svc.short} - call ${maker.name} ${jsLine(a)}`); audit('ToolInvocation', { tool: maker.name });
      return callOp(srv, svc, maker.name, a, user, o.headers).then(v => start(call.op, Object.assign({}, call.args, { [call.missing[0].name]: String(v) })), er => fin(false, `${maker.name} failed: ${er.message}`, { call: maker.name, st: er.st || 500 })); }
    if (call) { tools.push({ tool: 'describe', action: call.op.name }); if (call.missing.length) return wait({ id: guid(), contextId: o.contextId || '', svc: svc.name, user: user.id, op: call.op.name, args: call.args, missing: call.missing, ask: 'param' }, `For ${call.op.name} I need the ${call.missing[0].name}${jsonType(call.missing[0].type) === 'integer' ? ' (a number)' : ''}. Which one?`); return start(call.op, call.args); }
    const skill = skillOf(g, text); let plan = nl2cql(srv, svc, text, user); if (!plan && skill) { const en = es.find(n => svc.entities[n].ent); if (en) plan = { en, cql: `SELECT from ${en} { ${CAP.elementsOf(svc.entities[en]).map(x => x.name).join(', ')} }`, all: true }; } if (plan && plan.deny) return fin(false, `I can't read this data for you: ${plan.deny}.`); if (plan && plan.hidden) { tools.push({ tool: 'describe' }); return fin(true, `I can't see a ${plan.hidden}: ${plan.en} only gives me ${plan.els.length > 1 ? `${plan.els.slice(0, -1).join(', ')} and ${plan.els[plan.els.length - 1]}` : plan.els[0]}.`, { hidden: plan.hidden }); }
    if (!plan) return fin(true, g ? `I can't help with that. ${aboutMe(g) || `I only know the data of ${svc.short}.`}` : `I could not map that to the data of ${svc.short}. I know ${es.filter(n => svc.entities[n].ent).map(n => `${n} (${CAP.elementsOf(svc.entities[n]).map(x => x.name).join(', ')})`).join(', ')}. Try "Show me all ${first}".`);
    let rows; try { rows = BAS.cql(srv, svc, plan.cql, user); } catch (er) { return fin(false, 'Agent error: ' + er.message); }
    tools.push({ tool: 'describe' }, { tool: 'query', cql: plan.cql }); audit('ToolInvocation', { tool: 'query' }); dbg(`[agents] - tool query { cql: ${J(plan.cql)} }`);
    const order = skill && !plan.count && !plan.one ? ranked(skill, rows) : null; if (skill) dbg(`[agents] - ${svc.short} uses the skill ${skill.name}`);
    return fin(true, order ? `In the order of my skill ${skill.name}:\n${answerFrom(svc, Object.assign({}, plan, { all: true }), order)}` : answerFrom(svc, plan, rows), { cql: plan.cql, model: c.model });
  }
  BAS.agentAsk = agentAsk;

  /* ---------- cds compile --to mcp: the server card ---------- */
  CAP.compileTo = CAP.compileTo || {};
  CAP.compileTo.mcp = (M, sp, root) => { const conf = CAP.conf(FS.files(sp, root), root); const pk = (() => { try { return JSON.parse(sp.fs[root + '/package.json']); } catch (e) { return {}; } })(); const l = Object.values(M.services).filter(s => s.mcp).map(s => ({ $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json', name: `${pk.name || 'app'}/${s.short}`, version: pk.version || '1.0.0', title: CAP.titleOf(s) || s.short, description: CAP.docOf(s) || `MCP server for ${s.short}`, remotes: [{ type: 'streamable-http', url: ep(s, 'mcp') }], tools: toolsOf(s, conf.mcp) })); if (!l.length) throw new Error('No service with @mcp in this model.'); return JSON.stringify(l.length === 1 ? l[0] : l, null, 2); };

  /* ---------- welcome page and Preview chat ---------- */
  BAS.capIndexExtra = (s, link) => {
    const m = mcpSvcs(s), ag = agSvcs(s); if (!m.length && !ag.length) return '';
    return (ag.length ? `<h3>Agents:</h3>${ag.map(v => `<div class="bx-svc"><div><b>${esc(v.short)}</b> <span class="muted small">A2A ${esc(ep(v, 'agent'))}</span></div><ul><li>${link(ep(v, 'agent') + '/preview/', v.short)} <span class="muted small">Preview</span></li><li>${link(ep(v, 'agent') + '/.well-known/agent-card.json', 'Agent Card')}</li></ul></div>`).join('')}` : '')
      + (m.length ? `<h3>MCP Servers:</h3>${m.map(v => `<div class="bx-svc"><div>${link(ep(v, 'mcp'), ep(v, 'mcp'))} <span class="muted small">${esc(v.short)} · streamable HTTP, POST only</span></div></div>`).join('')}` : '');
  };
  const mdLite = s => esc(s).replace(/```\n?([\s\S]*?)```/g, '<pre>$1</pre>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const toolLine = t => t.tool === 'query' ? `tool: query · ${t.cql}` : t.tool === 'call' ? `tool: call · ${t.action} ${jsLine(t.parameters || {})}` : `tool: describe${t.action ? ' · ' + t.action : ''}`;
  // the chat talks to the A2A endpoint with the user of the preview tab
  BAS.agentPreview = (sp, tb, srv, svcName) => {
    if (!srv) return '<div class="bx-perr"><h2>The server is not running</h2></div>';
    const svc = srv.M.services[svcName]; if (!svc) return '<p>No agent</p>'; const c = srv.llm || llmCfg(srv); tb.chat = tb.chat || []; tb.ctx = tb.ctx || guid();
    const show = () => { render(); requestAnimationFrame(() => { const m = document.querySelector('.cap-agm'); if (m) m.scrollTop = m.scrollHeight; }); };
    const say = v => { if (!v || tb.busy) return; tb.chat.forEach(m => { m.ask = false; }); tb.chat.push({ me: 1, t: v }); tb.busy = true; show();
      setTimeout(() => CAP.handle(srv, 'POST', ep(svc, 'agent'), { jsonrpc: '2.0', id: tb.chat.length, method: 'message/send', params: { message: { role: 'user', kind: 'message', messageId: guid(), contextId: tb.ctx, parts: [{ kind: 'text', text: v }] } } }, Object.assign({ 'content-type': 'application/json', 'x-mybtp-client': 'preview' }, tb.auth ? { authorization: tb.auth } : {}))
        .then(r => { const b = r.body && typeof r.body === 'object' ? r.body : {}; const x = b.result || {}; const m = x.kind === 'task' ? x.status.message : x; const txt = b.error ? b.error.message : m.parts ? m.parts.map(p => p.text).join('') : String(r.body); tb.chat.push({ t: txt, err: !!b.error || !m.parts || /^Agent error:/.test(txt), tools: ((m || {}).metadata || {}).tools || [], ask: x.kind === 'task' && x.status.state === 'input-required' && /approve or reject\?$/.test(txt) }); tb.busy = false; show(); })
        .catch(e => { tb.chat.push({ t: e.message, err: true }); tb.busy = false; show(); }), 500); };
    const send = () => { const inp = document.getElementById('bxAgIn'); say(inp && inp.value.trim()); }; const who = tb.auth ? (CAP.basic(tb.auth) || {}).user : '';
    return `<div class="cap-ag"><div class="cap-agh"><b>${esc(svc.short)}</b> <span class="muted small">Agent Preview · experimental · LLM: ${esc(c.kind)}${c.kind === 'aicore' ? ' · ' + esc(c.model) + ' · rg ' + esc(c.resourceGroup) : ''}${who ? ' · user ' + esc(who) : ''}</span></div>
      <div class="cap-agm">${tb.chat.length ? tb.chat.map(m => `<div class="cap-agb ${m.me ? 'me' : ''} ${m.err ? 'err' : ''}">${mdLite(m.t)}${(m.tools || []).map(t => `<div class="cap-agt">${esc(toolLine(t))}</div>`).join('')}${m.ask && !tb.busy ? `<div class="cap-agk"><ui5-button design="Positive" class="cap-agy" data-cb="${cb(() => say('approve'))}">Approve</ui5-button><ui5-button design="Negative" class="cap-agn" data-cb="${cb(() => say('reject'))}">Reject</ui5-button></div>` : ''}</div>`).join('') : `<div class="muted small">Send a message to the ${esc(svc.short)} agent.</div>`}${tb.busy ? '<div class="cap-agb muted">…</div>' : ''}</div>
      <div class="cap-agi"><ui5-input id="bxAgIn" placeholder="Message the agent" style="flex:1"></ui5-input><ui5-button id="bxAgSend" design="Emphasized" icon="paper-plane" data-cb="${cb(send)}">Send</ui5-button></div></div>`;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'bxAgIn') { const b = document.getElementById('bxAgSend'); if (b) b.click(); } });

  /* ---------- npm info ---------- */
  const INFO = {
    '@cap-js/agents': { v: '0.9.8', d: 'CAP-level agents: turn CDS services into agents with @agent', deps: { zod: '^4.0.0', marked: '^18', langchain: '^1.5.0', deepagents: '^1.10.0', '@a2a-js/sdk': '^0.3.12', '@cap-js/mcp': '^1.5', '@langchain/core': '^1', '@langchain/openai': '^1.5.13', '@cap-js/attachments': '>=3', '@langchain/anthropic': '^1.5.1', '@langchain/langgraph': '^1', '@sap-ai-sdk/langchain': '^2.13.0', '@langchain/mcp-adapters': '^1.1.3', '@sap-ai-sdk/orchestration': '^2.11.0', '@sap-cloud-sdk/http-client': '^4.9.1', '@sap-cloud-sdk/connectivity': '^4.7.0' } },
    '@cap-js/mcp': { v: '1.5.2', d: 'Model Context Protocol adapter for CAP', deps: { '@modelcontextprotocol/sdk': '^1.24.0', zod: '^4.0.0' } },
    '@sap/cds': { v: '9.4.1', d: 'SAP Cloud Application Programming Model - CDS for Node.js', deps: { '@sap/cds-compiler': '^6', '@sap/cds-fiori': '^2', express: '^4', js_yaml: '^4' } },
    '@modelcontextprotocol/sdk': { v: '1.32.3', d: 'The Model Context Protocol for TypeScript: clients and servers', l: 'MIT', h: 'https://modelcontextprotocol.io', deps: { zod: '^3.25 || ^4.0', ajv: '^8.17.1', express: '^5.2.1', hono: '^4.11.4', jose: '^6.1.3', eventsource: '^3.0.2', 'cross-spawn': '^7.0.5', 'pkce-challenge': '^5.0.0' } },
    '@modelcontextprotocol/inspector': { v: '2.2.0', d: 'Model Context Protocol inspector', l: 'MIT', h: 'https://modelcontextprotocol.io', deps: { '@modelcontextprotocol/sdk': '^1.24.0', ink: '^6', react: '^19' } },
  };
  BAS.npmInfo = (nm, field) => { const x = INFO[nm]; if (!x) return null; if (field === 'dependencies') return jsish(x.deps); if (field === 'version') return x.v; if (field) return '';
    return `${nm}@${x.v} | ${x.l || 'Apache-2.0'} | deps: ${Object.keys(x.deps).length} | versions: 12\n${x.d}\n${x.h || 'https://cap.cloud.sap'}\n\ndependencies:\n${Object.entries(x.deps).map(([k, v]) => `${k}: ${v}`).join(' ')}\n\ndist-tags:\nlatest: ${x.v}`; };

  /* ---------- export: an event for the exercises ---------- */
  const exp0 = BAS.extCmd.export;
  BAS.extCmd.export = (sp, t, a, io) => {
    a.forEach(x => { const m = /^(\w+)=(.*)$/s.exec(x); if (m) { let ok = false; try { const k = JSON.parse(m[2]); ok = !!(k && k.clientid && k.serviceurls); } catch (e) { /* not JSON */ } emit('env-export', { name: m[1], key: ok, multi: /\n/.test(m[2]) }); } });
    if (exp0) return exp0(sp, t, a, io); t.env = t.env || {}; a.forEach(x => { const m = /^(\w+)=(.*)$/s.exec(x); if (m) t.env[m[1]] = m[2]; }); save(); return io.fin();
  };
  // `code <folder>`: opens the folder (MyBTP: expands it in the Explorer and moves the terminal there)
  BAS.extCmd.code = (sp, t, a, io) => { const p = FS.resolve(t.cwd, a[0] || '.'); if (!FS.isDir(sp, p)) { io.errOut(`code: ${a[0]}: No such directory`); return io.fin(false); } t.cwd = p.replace(/\/$/, ''); sp.ui.open = sp.ui.open || {}; sp.ui.open[t.cwd] = true; io.out(`Opened ${t.cwd.replace(HOME, '~')} (MyBTP keeps one window: the Explorer shows it and this terminal now works in it)`); emit('code-open', { dir: t.cwd }); return io.fin(); };

  /* ---------- opencode with the autowired CAP MCP servers ---------- */
  const say = (sp, t, lines, then, gap = 140) => T.stream(sp, t, lines, then, gap);
  const ocServers = sp => { let o = {}; try { o = JSON.parse(sp.fs[OCF] || '{}'); } catch (e) { o = {}; } return Object.entries(o.mcp || {}).filter(([, v]) => v && v.enabled !== false); };
  const srvOfUrl = (sp, url) => { const m = /localhost:(\d+)(\/[\w/-]+)/.exec(url || ''); if (!m) return null; const s = BAS.RT[`${sp.id}:${m[1]}`]; if (!s || s.failed) return null; const svc = mcpSvcs(s).find(v => ep(v, 'mcp') === m[2].replace(/\/$/, '')); return svc ? { s, svc } : null; };
  const lower = h => Object.fromEntries(Object.entries(h || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  const rpc = (sp, x, method, params, id) => BAS.http(sp, 'POST', x.url, J({ jsonrpc: '2.0', id, method, params: params || {} }), Object.assign({ 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, lower(x.headers), { 'x-mybtp-client': 'opencode' })).then(r => { if (r.status >= 400) throw new Error(`${r.status} ${typeof r.body === 'string' ? r.body : 'error'}`); return r; });
  const dataOf = r => { try { return JSON.parse(String(r.body).split('data: ')[1]).result || {}; } catch (e) { return {}; } };
  function ocPrompt(sp, t) { if (!t.occ) return; t.ask = { prompt: '┃ ', fn: v => ocHandle(sp, t, v) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); save(); }
  function ocConnect(sp, t) { const list = ocServers(sp); t.occ.mcp = list.map(([n, v]) => ({ n, url: v.url, headers: v.headers, ok: !!srvOfUrl(sp, v.url) }));
    return Promise.all(t.occ.mcp.filter(x => x.ok).map((x, i) => rpc(sp, x, 'initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'opencode', version: '1.2.9' } }, i * 2).then(() => rpc(sp, x, 'tools/list', {}, i * 2 + 1)).catch(() => { x.ok = false; }))); }
  function ocHandle(sp, t, v) {
    const l = String(v || '').trim(); const low = l.toLowerCase(); if (!l) return ocPrompt(sp, t);
    if (/^\/(exit|quit)$/.test(low)) { t.occ = null; t.ask = null; T.print(sp, t, 'Bye.'); save(); BAS.refreshTerm(sp, t, true); return; }
    if (low === '/status' || low === '/mcp') { const list = t.occ.mcp || []; emit('oc-cap', { act: 'status', n: list.filter(x => x.ok).length });
      return say(sp, t, ['Status', `${list.length} MCP Server${list.length === 1 ? '' : 's'}`].concat(list.length ? list.map(x => `• ${x.n} ${x.ok ? 'Connected' : 'Failed (server not running)'}`) : ['(none) Start a CAP server with an @mcp service and @cap-js/mcp installed.']), () => ocPrompt(sp, t), 60); }
    if (/^\//.test(low)) return say(sp, t, ['Commands: /status, /exit'], () => ocPrompt(sp, t), 40);
    const live = (t.occ.mcp || []).filter(x => x.ok).map(x => Object.assign({}, x, srvOfUrl(sp, x.url))).filter(x => x.s);
    if (!live.length) { emit('oc-cap', { act: 'ask', text: l, tools: 0 }); return say(sp, t, ['+ Thought: 402ms', 'The user asks about data, but no MCP server is connected, so I have no tool to read it.', 'I cannot look this up: no MCP servers are connected (see /status). Start the CAP server with the MCP adapter first.'], () => ocPrompt(sp, t)); }
    const x = live.find(y => Object.keys(y.svc.entities).some(e => low.includes(single(e)))) || live[0]; const tn = x.n.replace(/[^\w]/g, '_'); const act = nl2call(x.s, x.svc, l);
    if (act && !act.missing.length) { say(sp, t, [`+ Thought: ${400 + Math.floor(Math.random() * 300)}ms`, `The user asks me to run ${act.op.name}. Let me look at its parameters and call it.`], () => {
      rpc(sp, x, 'tools/call', { name: 'describe', arguments: { action: act.op.name } }, 10).then(() => rpc(sp, x, 'tools/call', { name: 'call', arguments: { action: act.op.name, parameters: act.args } }, 11)).then(r => { const d = dataOf(r); const txt = ((d.content || [])[0] || {}).text || ''; emit('oc-cap', { act: 'call', text: l, action: act.op.name, ok: !d.isError });
        say(sp, t, [`* ${tn}_describe`, `* ${tn}_call`, `  [action=${act.op.name}, parameters=${J(act.args)}]`, d.isError ? `The tool returned an error: ${txt}` : txt], () => ocPrompt(sp, t)); }).catch(e => say(sp, t, ['Error: ' + e.message], () => ocPrompt(sp, t))); }); return undefined; }
    const plan0 = nl2cql(x.s, x.svc, l); const plan = plan0 && plan0.cql ? plan0 : null;
    if (!plan) { emit('oc-cap', { act: 'ask', text: l, tools: 1 }); return rpc(sp, x, 'tools/call', { name: 'describe', arguments: {} }, 9).then(() => say(sp, t, ['+ Thought: 511ms', `The user asks: ${l}. Let me describe the data model first.`, `* ${tn}_describe`, `I can answer questions about ${Object.keys(x.svc.entities).join(', ')} in ${x.svc.short}. Ask, for example, "what books are authored by Edgar Allan Poe?"`], () => ocPrompt(sp, t))); }
    say(sp, t, [`+ Thought: ${400 + Math.floor(Math.random() * 300)}ms`, `The user is asking: ${l}`, `Let me use the ${x.svc.short} to query for this.`, 'First, let me describe the data model.'], () => {
      rpc(sp, x, 'tools/call', { name: 'describe', arguments: {} }, 10).then(() => rpc(sp, x, 'tools/call', { name: 'query', arguments: { cql: plan.cql } }, 11)).then(r => {
        const rows = (dataOf(r).structuredContent || {}).rows || [];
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
  const iSample = tl => { const p = tl.inputSchema.properties || {}; const v = x => x.enum ? x.enum[0] : x.type === 'integer' || x.type === 'number' ? 1 : x.type === 'boolean' ? true : x.type === 'object' ? {} : '…'; return /describe$/.test(tl.name) ? J({ entity: v(p.entity) }) : J(Object.fromEntries(Object.entries(p).map(([k, x]) => [k, v(x)]))); };
  const iKeys = '[c] connect  [i] info  [n] network  [p] protocol  [t] tools  [Tab/number] select  [Enter] test  [q] quit';
  function iShow(sp, t, lines) { lines.forEach(l => T.print(sp, t, l)); T.print(sp, t, iKeys); iPrompt(sp, t); }
  // every server of the catalog keeps its own connection; a number in the info tab selects a server
  const iNew = () => ({ conn: false, info: null, net: [], proto: [], tools: [], id: 0 });
  function iUse(I, n) { const c = I.servers[I.sel]; c.st = Object.fromEntries(Object.keys(iNew()).map(k => [k, I[k]])); I.sel = n; Object.assign(I, I.servers[n].st || iNew()); }
  function iServers(I) { const many = I.servers.length > 1; return box('Servers', I.servers.map((s, i) => `${i === I.sel ? '▶' : ' '} ${many ? `${i + 1}  ` : ''}${s.n}  ${s.url}  ${(i === I.sel ? I.conn : (s.st || {}).conn) ? '● connected' : '○ not connected'}`).concat(many ? ['', 'Type a number to select a server.'] : [])); }
  function iCall(sp, I, method, params, http = 'POST') {
    const t0 = performance.now(); const url = I.servers[I.sel].url; const body = method ? { method, params: params || {}, jsonrpc: '2.0' } : null; if (method && !/^notifications\//.test(method)) body.id = I.id++;
    const own = Object.assign(lower(I.servers[I.sel].headers), { 'x-mybtp-client': 'inspector' }); const p = http === 'GET' ? BAS.http(I.sp, 'GET', url, null, Object.assign({ accept: 'text/event-stream' }, own)) : BAS.http(I.sp, 'POST', url, J(body), Object.assign({ 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, own));
    return p.then(r => { const ent = { http, url, method, status: r.status, ms: Math.max(9, Math.round(performance.now() - t0) + 8), at: new Date().toLocaleTimeString('en-US'), req: body, res: r.body, own: lower(I.servers[I.sel].headers) }; I.net.push(ent);
      if (r.status === 401 || r.status === 403) { emit('mcpi', { act: 'refused', st: r.status, method: method || http, server: I.servers[I.sel].n }); throw new Error(`${r.status} ${r.status === 401 ? 'Unauthorized: the server needs a user. Add "headers": { "Authorization": "Basic ..." } to this server in the catalog file' : 'Forbidden: this user lacks a role that the service requires'}`); }
      if (method) { let d = null; if (typeof r.body === 'string' && r.body.includes('data: ')) { try { d = JSON.parse(r.body.split('data: ')[1]); } catch (e) { d = null; } } I.proto.push({ method, kind: body.id === undefined ? 'notification' : 'request', req: body, res: d }); return d; } return null; });
  }
  const netDetail = e => [`${e.http} ${e.url}`, '', 'Category: transport', '', `Status: ${e.status} ${({ 200: 'OK', 202: 'Accepted', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 429: 'Too Many Requests' })[e.status] || ''}`, '', `${e.at} (${e.ms}ms)`, '', 'Request Headers:', '  accept: application/json, text/event-stream', ...Object.entries(e.own || {}).map(([k, v]) => `  ${k}: ${v}`), '  content-type: application/json', '', 'Request Body:', ''].concat(e.req ? JSON.stringify(e.req, null, 2).split('\n').map(l => '  ' + l) : ['  (none)'], ['', 'Response Body:', ''], String(typeof e.res === 'string' ? e.res : JSON.stringify(e.res)).split('\n').map(l => '  ' + l));
  function iTab(sp, t, tab, idx) {
    const I = t.insp; I.tab = tab; if (idx !== undefined) I.idx = idx; const i = I.idx || 0;
    if (!I.conn && tab !== 'info' && !(tab === 'network' && I.net.length)) return iShow(sp, t, iServers(I).concat(['Not connected. Press c to connect.']));
    if (tab === 'info') { const s = I.info; emit('mcpi', { act: 'info' }); return iShow(sp, t, iServers(I).concat(box('Info', s ? [`Name: ${s.serverInfo.name}`, `Version: ${s.serverInfo.version}`, 'Instructions:'].concat(String(s.instructions).match(/.{1,52}(\s|$)/g).map(x => '  ' + x.trim())) : ['Not connected. Press c to connect.']))); }
    if (tab === 'network') { emit('mcpi', { act: 'network', item: i }); return iShow(sp, t, box(`Network (${I.net.length})`, I.net.map((e, k) => `${k === i ? '▶' : ' '} MCP  ${e.http.padEnd(4)} ${e.status} ${e.ms}ms`).concat(['', '── details ──'], netDetail(I.net[i] || I.net[0])))); }
    if (tab === 'protocol') { const e = I.proto[i] || I.proto[0]; emit('mcpi', { act: 'protocol', item: e ? e.method : '' }); return iShow(sp, t, box(`Protocol (${I.proto.length})`, I.proto.map((e2, k) => `${k === i ? '▶' : ' '} ${e2.method} (${e2.kind})`).concat(['', '── details ──', 'Request:'], JSON.stringify(e.req, null, 2).split('\n').map(l => '  ' + l), ['Response:'], e.res ? JSON.stringify(e.res, null, 2).split('\n').map(l => '  ' + l) : ['  (no response body: 202 Accepted)']))); }
    if (tab === 'tools') { const tl = I.tools[i] || I.tools[0]; I.tool = tl; emit('mcpi', { act: 'tools', tool: tl ? tl.name : '' }); return iShow(sp, t, box(`Tools (${I.tools.length})`, I.tools.map((x, k) => `${k === i ? '▶' : ' '} ${x.name}`).concat(['', `── ${tl.name} ──`], String(tl.description).match(/.{1,60}(\s|$)/g).map(x => x.trim()), ['', 'Input schema:'], JSON.stringify(tl.inputSchema, null, 2).split('\n').map(l => '  ' + l), ['', 'Enter to Test']))); }
    return undefined;
  }
  function iHandle(sp, t, v) {
    const I = t.insp; const l = String(v || '').trim(); const low = l.toLowerCase();
    if (I.form) { const tl = I.form; I.form = null; if (!l) return iTab(sp, t, 'tools');
      let args; try { args = JSON.parse(l); } catch (e) { args = null; } const pr = tl.inputSchema.properties || {};
      if (!args || typeof args !== 'object') { if (pr.cql) args = { cql: l }; else if (pr.entity) args = (pr.action && (pr.action.enum || []).includes(l)) ? { action: l } : { entity: l }; else if (pr.action && (pr.action.enum || []).includes(l)) args = { action: l }; else { I.form = tl; T.print(sp, t, `Invalid JSON. Type the arguments of ${tl.name} as JSON, for example ${iSample(tl)}`, 'err'); t.ask = { prompt: 'args › ', fn: x => iHandle(sp, t, x) }; BAS.refreshTerm(sp, t, true); return undefined; } }
      return iCall(sp, I, 'tools/call', { name: tl.name, arguments: args }).then(d => { const r = d && d.result; emit('mcpi', { act: 'call', tool: tl.name, cql: args.cql || '', entity: args.entity || '', action: args.action || '', args: J(args.parameters || {}), ok: !!(r && !r.isError), svc: I.info ? I.info.serverInfo.name : '', res: r ? String(((r.content || [])[0] || {}).text || '').slice(0, 400) : '' });
        iShow(sp, t, box(`Result: ${tl.name}`, JSON.stringify(r || d, null, 2).split('\n'))); }).catch(e => iShow(sp, t, [`✗ ${e.message}`])); }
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
    if ((I.tab || 'info') === 'info' && I.servers.length > 1 && (low === 'tab' || /^\d+$/.test(low))) { const k = I.servers.length; iUse(I, low === 'tab' ? (I.sel + 1) % k : Math.min(Math.max(+low, 1), k) - 1); return iTab(sp, t, 'info'); }
    if (low === 'tab' || /^\d+$/.test(low)) { const n = low === 'tab' ? (I.idx || 0) + 1 : +low - 1; const len = I.tab === 'network' ? I.net.length : I.tab === 'protocol' ? I.proto.length : I.tab === 'tools' ? I.tools.length : 1; return iTab(sp, t, I.tab || 'info', ((n % len) + len) % len); }
    if (I.tab === 'tools' && I.tools.some(x => x.name === low)) return iTab(sp, t, 'tools', I.tools.findIndex(x => x.name === low));
    if (I.tab === 'protocol' && I.proto.some(x => x.method === low)) return iTab(sp, t, 'protocol', I.proto.findIndex(x => x.method === low));
    if (!l && I.tab === 'tools' && I.tool) { I.form = I.tool; emit('mcpi', { act: 'form', tool: I.tool.name }); T.print(sp, t, `── Test ${I.tool.name} ──`); const cqlF = !!(I.tool.inputSchema.properties || {}).cql; T.print(sp, t, cqlF ? 'cql: type the CQL statement, then Enter to send (empty Enter cancels)' : /describe$/.test(I.tool.name) ? `arguments: an entity name, or JSON like ${iSample(I.tool)}, then Enter` : `arguments: JSON like ${iSample(I.tool)}, then Enter (empty Enter cancels)`); t.ask = { prompt: cqlF ? 'cql › ' : 'args › ', fn: x => iHandle(sp, t, x) }; BAS.refreshTerm(sp, t, true); return undefined; }
    return iShow(sp, t, ['Unknown key. ' + (I.tab === 'tools' ? 'Type a tool name or its number to select it, Enter to test it.' : '')]);
  }
  const npx0 = BAS.npxExt;
  BAS.npxExt = (sp, t, a, io) => {
    const k = a.findIndex(x => /^@modelcontextprotocol\/inspector(@.*)?$/.test(x)); if (k < 0 || !a.includes('--tui')) return npx0 ? npx0(sp, t, a, io) : false; // the web and the command line client: is-mcpweb.js
    const rest = a.slice(k + 1);
    const ci = rest.indexOf('--catalog'); const cf = ci >= 0 ? rest[ci + 1] : ''; const servers = [];
    if (cf) { const p = FS.resolve(t.cwd, cf); if (!FS.isFile(sp, p)) { io.errOut(`Error: catalog file not found: ${cf}`); return io.fin(false); }
      let o; try { o = JSON.parse(sp.fs[p]); } catch (e) { io.errOut(`Error: ${cf} is not valid JSON: ${e.message}`); return io.fin(false); }
      Object.entries(o.mcpServers || {}).forEach(([n, v]) => servers.push({ n, url: v.url, type: v.type, headers: v.headers })); }
    if (!servers.length) { io.errOut('Error: no MCP servers in the catalog. Add "mcpServers" entries with type and url.'); return io.fin(false); }
    const I = t.insp = Object.assign({ sp, servers, sel: 0, tab: 'info' }, iNew());
    io.out('Need to install the following packages:\n@modelcontextprotocol/inspector@2.2.0\nOk to proceed? (y) y\n');
    io.out(`MCP Inspector TUI 2.2.0 · catalog ${cf} (${servers.length} server${servers.length === 1 ? '' : 's'})\n(MyBTP: type the key, then Enter)`);
    emit('mcpi', { act: 'start', catalog: cf, servers: servers.map(s => s.n), types: servers.map(s => s.type || '') }); io.fin(); iShow(sp, t, iServers(I)); return undefined;
  };
})();
