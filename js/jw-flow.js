/* Joule Studio: what runs behind agents and workflows.
   A solution keeps its n8n workflows (s.flows) next to the generated files. Test runs belong to the editor. After a deployment
   the Agent Gateway starts live runs of the deployed copy (s.live). A run that waits for a person survives a reload of the page. */
'use strict';
window.JWF = (function () {
  const N = N8N; const own = new WeakMap(); const HOOK = 'n8n-nodes-base.webhook'; const KEEP = 30;
  const st = () => { S.js = S.js || {}; ['nx', 'tasks', 'sent', 'solutions'].forEach(k => { S.js[k] = S.js[k] || []; }); return S.js; };
  const sol = id => st().solutions.find(s => s.id === id); const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const on = []; const fire = (type, x) => on.forEach(f => { try { f(type, x); } catch (e) { console.error(e); } });

  /* ---------- the workflows of a solution ---------- */
  const list = s => (s.assets || []).filter(a => a.kind === 'n8n Workflow').map(a => a.name);
  // today's layout keeps all workflows in one folder. In the older layout each workflow stands beside the other assets
  const dirOf = (s, a) => (s.ga && a.kind === 'n8n Workflow' ? `workflows/${a.name}` : a.name);
  const path = (s, name) => (s.ga ? `assets/workflows/${name}/${name}.n8n.json` : `assets/${name}/workflows/${name}.n8n.json`);
  const mirror = (s, name) => { s.files = s.files || {}; s.files[path(s, name)] = N.toJson(s.flows[name]); s.updated = now(); };
  // the draft of a workflow is written when it is needed for the first time
  const flow = (s, name) => {
    s.flows = s.flows || {}; let wf = s.flows[name]; if (!wf) { wf = s.flows[name] = JWW.draft(s, name); if (s.files && s.files['solution.yaml']) mirror(s, name); }
    own.set(wf, { sol: s.id }); return wf;
  };
  const liveFlow = (s, name) => { const wf = s.live && s.live.flows[name]; if (wf) own.set(wf, { sol: s.id, live: true }); return wf || null; };
  // the workflow that a run worked with. As long as it runs, that is the deployed copy
  const flowOf = r => { const wf = r.wf || liveFlow(sol(r.sol) || {}, r.asset); if (wf) own.set(wf, { sol: r.sol, live: true }); return wf || null; };
  // the deployed workflows of a solution that can be called: their webhook is switched on
  const callable = s => (s.live && s.status === 'Deployed' ? Object.keys(s.live.flows).filter(n => N.triggers(s.live.flows[n]).some(t => t.type === HOOK && !t.disabled)) : []);
  // the JSON file was changed in the code editor: '' or what is wrong with it
  const fromFile = (s, p) => {
    const name = list(s).find(n => path(s, n) === p); if (!name) return ''; let wf; try { wf = N.fromJson(s.files[p]); } catch (e) { return `${e.message} ${e.description || ''}`.trim(); }
    wf.name = wf.name || name; s.flows = s.flows || {}; s.flows[name] = wf; own.set(wf, { sol: s.id }); s.updated = now(); return '';
  };

  /* ---------- MCP servers of a solution: generated ones are assets, servers of the catalog come with the extension ---------- */
  const servers = (s, live) => { if (!s) return []; const ext = (live && s.live ? s.live.ext : s.ext) || {}; const names = (live && s.live ? s.live.servers : (s.assets || []).filter(a => a.kind === 'MCP Server').map(a => a.name)).concat(ext.mcp || []); return [...new Set(names.map(JWB.server).filter(Boolean))].map(v => { const off = offOf(s, v.name, live); return off.length ? Object.assign({}, v, { tools: v.tools.filter(t => !off.includes(t.name)) }) : v; }); };
  // tools that the learner took out of the description of a server
  const offOf = (s, name, live) => ((((live && s.live ? s.live.tools : s.srv) || {})[name]) || {}).off || [];
  const addServer = (s, name) => { const v = JWB.server(name); if (!v || s.assets.some(a => a.name === v.name)) return false; s.assets.push({ name: v.name, kind: 'MCP Server' }); Object.assign(s.files, JWB.files(v.name, ord(s, v.name))); s.updated = now(); return true; };
  const ord = (s, name) => `customer.build:apiResource:${slug(s.name)}.${name}:v1`;

  /* ---------- agents that can be called ---------- */
  const agents = env => JWD.AGENTS.map(a => ({ name: a.name, label: a.name, desc: a.desc })).concat(st().solutions.filter(s => s.status === 'Deployed' && s.id !== (env || {}).sol).flatMap(s => s.assets.filter(a => a.kind === 'AI Agent').map(a => ({ name: a.name, label: a.name, desc: String(s.intent || '').split('\n')[0].slice(0, 140) }))));

  /* ---------- approval tasks ---------- */
  const tasks = () => st().tasks; const taskOf = id => tasks().find(t => t.id === id);
  const task = (t, env) => {
    const e = env || {}; const x = Object.assign({ id: guid(), no: String(4100 + tasks().length + 1), status: 'READY', at: now(), sol: e.sol || '', live: !!e.live, users: [], groups: [], attrs: [], priority: 'Medium' }, t); tasks().unshift(x);
    const old = tasks().filter(q => q.status !== 'READY').slice(40); if (old.length) st().tasks = tasks().filter(q => !old.includes(q));
    emit('jw-task', { act: 'create', id: x.id, subject: x.subject, users: x.users, live: x.live, sol: (sol(x.sol) || {}).name || '' }); fire('task', x); return x.id;
  };
  const cancelTasks = ex => tasks().forEach(t => { if (t.ex === ex && t.status === 'READY') { t.status = 'CANCELED'; t.done = now(); fire('task', t); } });
  // the decision of a person: closes the task and lets the workflow go on
  const decide = async (id, decision, comment, who) => {
    const t = taskOf(id); if (!t || t.status !== 'READY') return false; Object.assign(t, { status: 'COMPLETED', decision, comment: comment || '', by: who || S.me.email, done: now() });
    emit('jw-task', { act: 'complete', id: t.id, subject: t.subject, decision, comment: !!comment, live: t.live, sol: (sol(t.sol) || {}).name || '' }); save(); fire('task', t);
    const r = st().nx.find(q => q.ex && q.ex.id === t.ex && q.ex.status === 'waiting'); if (r) await resume(r, { response: decision, comment: comment || '', by: t.by }); return true;
  };

  /* ---------- sent mails and Teams messages: they stay in the browser ---------- */
  const send = (kind, m, env) => { const x = Object.assign({ id: String(Date.now()) + Math.floor(Math.random() * 90 + 10), kind, at: now(), sol: (env || {}).sol || '', live: !!(env || {}).live }, m); st().sent.unshift(x); st().sent.splice(60); emit('jw-sent', { kind, to: x.to || [x.where], subject: x.subject || '', body: String(x.body || '').slice(0, 300), live: x.live }); fire('sent', x); return x.id; };

  /* ---------- runs ---------- */
  const runs = f => st().nx.filter(f || (() => true)); const rec = id => st().nx.find(r => r.id === id);
  // big files of a finished run are not kept
  const slim = ex => { Object.values(ex.run || {}).forEach(rs => rs.forEach(r => (r.out || []).forEach(l => (l || []).forEach(it => Object.values(it.binary || {}).forEach(b => { if (b && String(b.data || '').length > 60000) { b.data = ''; b.gone = true; } }))))); return ex; };
  const trim = () => { const l = st().nx; let n = 0; st().nx = l.filter(r => (r.ex && r.ex.status === 'waiting') || !r.live || ++n <= KEEP); };
  const label = { success: 'Success', error: 'Error', waiting: 'Waiting', running: 'Running', canceled: 'Stopped' };
  // for the practice checks: what the workflow got, what the models said, which nodes had pinned data, what people decided, and the answer
  const brief = v => (v === undefined || v === null ? '' : typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 900);
  const calledWith = r => { const wf = r.live ? flowOf(r) : flow(sol(r.sol), r.asset); const t = wf && N.triggers(wf).find(n => r.ex.run[n.name]); const it = t && ((r.ex.run[t.name][0].out || [])[0] || [])[0]; return ((it || {}).json || {}).body; };
  const decisions = r => tasks().filter(t => t.ex === r.ex.id && t.decision); const decided = r => decisions(r).map(t => t.decision);
  const models = r => { const wf = r.live ? flowOf(r) : flow(sol(r.sol), r.asset); return Object.entries(r.ex.run).filter(([n]) => ((wf && N.node(wf, n)) || {}).type === 'CUSTOM.sapAiCore').flatMap(([, l]) => l.flatMap(q => ((q.out || [])[0] || []).map(it => brief((it.json || {}).output)))).join('\n').slice(0, 900); };
  const seen = r => { const wf = r.wf || {}; const err = r.ex.err; emit('jw-run', { id: r.id, sol: (sol(r.sol) || {}).name || '', asset: r.asset, live: !!r.live, status: r.ex.status, ran: Object.keys(r.ex.run), dest: r.ex.dest || '', by: r.by || '', status2: r.out ? r.out.status : 0, wf: wf.name || '', in: brief(calledWith(r)), out: r.ex.resp ? brief(r.ex.resp.body) : '', err: err ? brief(`${err.node}: ${err.message}`) : '', ai: models(r), pins: Object.keys(r.ex.run).filter(n => r.ex.run[n].some(q => q.pinned)), decided: decided(r) }); };

  // the last test run of each workflow stays, so that the editor shows it again
  const testOf = (s, name) => st().nx.find(r => !r.live && r.sol === s.id && r.asset === name);
  const keepTest = (s, name, ex) => {
    const old = testOf(s, name); if (old && (!ex || old.ex !== ex)) { cancelTasks(old.ex.id); st().nx = st().nx.filter(r => r !== old); } if (!ex) { save(); return; }
    let r = testOf(s, name); if (!r) { r = { id: ex.id, sol: s.id, asset: name, live: false, at: now(), ex }; st().nx.unshift(r); trim(); } if (ex.status === 'canceled') cancelTasks(ex.id); if (ex.status !== 'waiting') slim(ex); if (!ex.mock && !ex.copy) seen(r); save(); fire('test', r);
  };

  // what the caller of the webhook gets when the run is over
  const last = ex => { const rs = ex.run[ex.last] || []; const r = rs[rs.length - 1]; return ((r && r.out) || []).find(l => l && l.length) || []; };
  const answerOf = (wf, ex, hook) => {
    if (ex.resp) return { status: ex.resp.status, headers: ex.resp.headers, body: ex.resp.body }; const a = N.full(hook); if (ex.status === 'error') return { status: 500, body: { message: 'Error in the workflow', node: (ex.err || {}).node, detail: (ex.err || {}).message } }; if (ex.status === 'canceled') return { status: 500, body: { message: 'The execution was stopped' } };
    if (a.responseMode === 'lastNode') { const l = last(ex); const j = a.responseData === 'allEntries' ? l.map(i => i.json) : a.responseData === 'noData' ? '' : (l[0] || { json: {} }).json; return { status: +(a.options || {}).responseCode || 200, body: j }; }
    return { status: 200, body: { message: 'The workflow finished without an answer' }, silent: true };
  };
  const settle = (r, out) => { if (r.out) return; r.out = Object.assign({ at: now(), ms: Date.now() - new Date(r.at).getTime() }, out); fire('answer', r); };
  const optOf = (r, wf, env) => { const s = sol(r.sol) || {}; s.store = s.store || {}; return { mode: r.live ? 'production' : 'manual', env, store: (s.store[r.asset] = s.store[r.asset] || {}), on: ev => { if (ev.type === 'response') settle(r, { status: ev.resp.status, headers: ev.resp.headers, body: ev.resp.body }); fire('step', r); } }; };
  const over = (r, wf, ex) => {
    if (ex.status === 'waiting') { r.wf = N.clone(wf); seen(r); save(); fire('wait', r); return r; }
    const hook = N.node(wf, r.hook) || N.triggers(wf)[0]; settle(r, hook ? answerOf(wf, ex, hook) : { status: 500, body: { message: 'The workflow has no trigger' } }); slim(ex); seen(r); if (r.live) r.wf = N.clone(wf); save(); fire('end', r); return r;
  };
  /* a call of a deployed workflow through the Agent Gateway. o: body, query, by (who called), label, call (what goes on with the answer),
     prev (a failed run: the results of its nodes are kept), wf (another workflow than the deployed one).
     Returns the record at once; the answer is in r.out, listeners get 'answer', 'wait' and 'end'. */
  const start = (s, name, o = {}) => {
    const wf = o.wf || liveFlow(s, name); const r = { id: 0, sol: s.id, asset: name, live: true, at: now(), by: o.by || '', label: o.label || '', call: o.call || null, ver: (s.live || {}).ver || '' }; if (o.prev) r.of = o.prev.id; const hook = wf && N.triggers(wf).find(t => t.type === HOOK && !t.disabled);
    if (!hook) { r.id = N.nextId(); r.ex = { id: r.id, status: 'error', run: {}, t0: r.at, t: Date.now(), mode: 'production', err: { message: wf ? 'The workflow has no Webhook node' : 'The workflow is not deployed' } }; r.out = { status: 404, at: r.at, ms: 0, body: { message: r.ex.err.message } }; return r; }
    const env = { sol: s.id, live: true, depth: (o.depth || 0) }; const input = o.prev ? o.prev.ex.input : [{ json: { headers: { 'content-type': 'application/json' }, params: {}, query: o.query || {}, body: N.clone(o.body === undefined ? {} : o.body), executionMode: 'production' } }];
    if (o.wf) own.set(wf, env); const job = N.run(wf, Object.assign(optOf(r, wf, env), { from: hook.name, input, prev: o.prev && o.prev.ex })); r.id = job.ex.id; r.ex = job.ex; r.hook = hook.name; st().nx.unshift(r); trim(); const a = N.full(hook); if ((a.responseMode || 'onReceived') === 'onReceived') later(0, () => settle(r, { status: +(a.options || {}).responseCode || 200, body: { message: 'Workflow started' } }));
    fire('start', r); job.done.then(ex => over(r, wf, ex)); return r;
  };
  // goes on after a decision, a call or the end of a waiting time
  const resume = async (r, answer) => {
    if (r.going || !r.ex || r.ex.status !== 'waiting') return r; r.going = true;
    try {
      const s = sol(r.sol); if (!r.live) { const E = N.ui && N.ui.eds[`${r.sol}/${r.asset}`]; if (E && E.ex === r.ex) { await N.ui.resume(E, answer); return r; } }
      const wf = r.live ? r.wf : flow(s, r.asset); const env = { sol: r.sol, live: r.live }; own.set(wf, env); const p = N.resume(wf, r.ex, answer, optOf(r, wf, env)); fire('step', r); const ex = await p; if (r.live) over(r, wf, ex); else keepTest(s, r.asset, ex); return r;
    } finally { delete r.going; save(); }
  };
  // a new run that goes on at the failed node. original: with the workflow of that time, otherwise with the one that is deployed now
  const retry = (r, original) => start(sol(r.sol), r.asset, { prev: r, wf: original && r.wf ? N.clone(r.wf) : null, by: S.me.email, label: `Retry of #${r.id}` });
  const forget = r => { if (r.ex && r.ex.status === 'waiting') stop(r); st().nx = st().nx.filter(q => q !== r); save(); };
  const stop = r => { if (r.ex.status === 'waiting') { r.ex.status = 'canceled'; r.ex.t1 = now(); Object.values(r.ex.run).forEach(rs => rs.forEach(q => { if (q.st === 'waiting') q.st = 'error'; })); cancelTasks(r.ex.id); settle(r, { status: 500, body: { message: 'The execution was stopped' } }); save(); fire('end', r); } else r.ex.cancel = true; };

  /* ---------- deployment: checks first, then a copy that later changes do not touch ---------- */
  const problems = s => list(s).flatMap(name => { const wf = flow(s, name); const l = []; const add = (node, text, level) => l.push({ asset: name, node, text, level: level || 'error' }); const main = wf.nodes.filter(n => !N.def(n.type).note); if (!main.length) { add('', 'The workflow is empty'); return l; }
    const tr = N.triggers(wf).filter(t => !t.disabled); if (!tr.length) add('', 'The workflow has no trigger'); else if (!tr.some(t => t.type === HOOK)) add('', 'Without a Webhook node nobody can call the deployed workflow', 'warning'); const reach = new Set(tr.map(t => t.name)); let n = 0; while (n !== reach.size) { n = reach.size; N.links(wf).forEach(k => { if (reach.has(k.from) && k.type === 'main') reach.add(k.to); if (reach.has(k.to) && k.type !== 'main') reach.add(k.from); }); }
    main.forEach(q => { if (q.disabled) return; if (!reach.has(q.name)) { add(q.name, 'is not connected to a trigger and never runs', 'warning'); return; } if (N.def(q.type).missing) add(q.name, `has the node type ${q.type}, which SAP-managed n8n does not offer`); N.issues(wf, q).forEach(t => add(q.name, t)); });
    // a branch without a next node: the caller of the webhook gets no answer on this way
    main.forEach(q => { if (q.disabled || !reach.has(q.name)) return; const o = N.outputs(q); if (o.length < 2) return; o.forEach((t, i) => { if (!N.links(wf, 'main').some(k => k.from === q.name && k.o === i)) add(q.name, `the output ${t || i + 1} is not connected`, 'warning'); }); }); return l; });
  // c: a prepared copy of the content (JWL.copy), for example of an earlier version
  const publish = (s, c) => { s.live = Object.assign({ at: now() }, c || { flows: Object.fromEntries(list(s).map(n => [n, N.clone(flow(s, n))])), servers: s.assets.filter(a => a.kind === 'MCP Server').map(a => a.name), tools: N.clone(s.srv || {}), ext: N.clone(s.ext || {}), base: s.base || '' }); Object.values(s.live.flows).forEach(w => { w.active = true; }); save(); };
  const withdraw = s => { st().nx.filter(r => r.live && r.sol === s.id && r.ex.status === 'waiting').forEach(stop); delete s.live; save(); };
  const drop = s => { st().nx.filter(r => r.sol === s.id).forEach(r => { if (r.ex) cancelTasks(r.ex.id); }); st().nx = st().nx.filter(r => r.sol !== s.id); };

  /* ---------- options of the editor for one workflow ---------- */
  const edit = (s, name, more) => { s.store = s.store || {}; const wf = flow(s, name); const t = testOf(s, name); return Object.assign({ key: `${s.id}/${name}`, wf, env: { sol: s.id }, store: (s.store[name] = s.store[name] || {}), title: name, ex: t ? t.ex : null, samples: () => JWW.samples(s, name), onChange: () => { mirror(s, name); save(); fire('flow', { s, name }); }, onRun: ex => keepTest(s, name, ex), on: ev => note(s, name, ev), openTask: id => { if (JWF.openTask) JWF.openTask(id); } }, more); };
  // what the learner did in the editor, for the practice checks
  const note = (s, name, ev) => { if (ev.act === 'run') emit('jw-n8n', { sol: s.name, exec: true, status: ev.status, nodes: flow(s, name).nodes.length }); if (ev.act === 'open') { emit('jw-node', { sol: s.name, asset: name, node: ev.node, type: ev.type }); return; } if (ev.act === 'run' || ev.act === 'start') return; if (/^(add|delete|connect|unlink|pin|param|setting|map|rename|disable)$/.test(ev.act)) emit('jw-flow', Object.assign({ sol: s.name, asset: name }, ev, { value: typeof ev.value === 'object' ? JSON.stringify(ev.value).slice(0, 300) : ev.value })); if (ev.act === 'add') emit('jw-n8n', { sol: s.name, node: N.def(ev.type).label || N.def(ev.type).name, how: ev.how === 'panel' ? 'plus' : ev.how, type: ev.type, nodes: flow(s, name).nodes.length }); };

  /* ---------- clock: ends waiting times, also after a reload ---------- */
  const watch = []; let clock = 0; const tick = () => { const t = Date.now(); runs(r => r.ex && r.ex.status === 'waiting' && !r.going).forEach(r => { const h = r.ex.hold || {}; if (h.until && h.until <= t) resume(r, {}); }); watch.forEach(f => f(t)); };
  // runs that were cut off when the page was closed
  const wake = () => { if (clock) return; clock = setInterval(tick, 1000); let n = 0; st().nx.forEach(r => { delete r.going; if (r.ex && r.ex.status === 'running') { n++; r.ex.status = 'canceled'; r.ex.err = { message: 'The page was closed during this run', description: '' }; Object.values(r.ex.run || {}).forEach(rs => rs.forEach(q => { if (q.st === 'running') q.st = 'error'; })); if (r.live) settle(r, { status: 500, body: { message: 'The page was closed during this run' } }); } }); if (n) save(); };

  /* ---------- HTML that comes from a workflow: only plain formatting stays ---------- */
  const TAGS = 'P,BR,B,STRONG,I,EM,U,S,UL,OL,LI,TABLE,THEAD,TBODY,TR,TD,TH,H1,H2,H3,H4,H5,SPAN,DIV,CODE,PRE,HR,BLOCKQUOTE,A,SMALL'.split(','); const CSS = /^(color|background|background-color|padding|text-align|font-weight|border|border-radius|border-collapse|width|margin|font-size)$/;
  const clean = html => {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html'); const walk = el => [...el.children].forEach(c => {
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|TITLE|SVG|MATH|TEMPLATE)$/i.test(c.tagName)) { c.replaceWith(''); return; } walk(c); if (!TAGS.includes(c.tagName)) { c.replaceWith(...c.childNodes); return; }
      [...c.attributes].forEach(a => { if (a.name === 'style') { const s = a.value.split(';').map(q => q.split(':')).filter(q => q.length === 2 && CSS.test(q[0].trim().toLowerCase()) && !/url|expression|javascript/i.test(q[1])).map(q => `${q[0].trim()}:${q[1].trim()}`).join(';'); if (s) c.setAttribute('style', s); else c.removeAttribute('style'); } else if (a.name === 'href') { if (!/^(https?:|mailto:|#)/i.test(a.value)) c.removeAttribute('href'); else { c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); } } else if (!['colspan', 'rowspan', 'target', 'rel'].includes(a.name)) c.removeAttribute(a.name); }); });
    const box = doc.body.firstElementChild; walk(box); return box.innerHTML;
  };
  // a text of a workflow: HTML when it has tags, otherwise markdown
  const rich = t => (/<(p|br|b|strong|ul|ol|table|div|span|h\d|i|em)\b/i.test(String(t)) ? clean(String(t)) : JW.md(String(t ?? '')));

  Object.assign(N.host, {
    envOf: wf => own.get(wf) || null, agents, mcpServers: env => (env && env.sol ? servers(sol(env.sol), env.live).map(v => ({ name: v.name, desc: v.desc, tools: v.tools.map(t => ({ name: t.name, desc: t.desc, schema: t.schema })) })) : []),
    callAgent: (name, text, o, x) => JWA.ask(name, text, o, x), callTool: async (name, tool, args, x) => { const env = x.env || {}; const s = env.sol && sol(env.sol); if (s && offOf(s, name, env.live).includes(tool)) return { isError: true, message: `${name} has no tool ${tool}`, description: 'The tool is switched off in this solution.' }; const r = await JWB.call(name, tool, args, x); emit('jw-tool', { server: name, tool, args: JSON.stringify(args).slice(0, 300), ok: !(r && r.isError), live: x.mode === 'production', sol: (sol((x.env || {}).sol) || {}).name || '' }); return r; }, createTask: task, send,
  });
  return { st, sol, on, fire, list, path, dirOf, mirror, flow, liveFlow, flowOf, callable, fromFile, servers, addServer, ord, agents, tasks, taskOf, task, decide, decisions, cancelTasks, send, runs, rec, testOf, keepTest, start, retry, forget, resume, stop, settle, label, problems, publish, withdraw, drop, edit, tick, watch, wake, clean, rich };
})();
