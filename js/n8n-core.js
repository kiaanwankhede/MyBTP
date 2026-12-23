'use strict';
/* n8n in the practice Joule Studio, part 1: node registry, expressions, workflow runner, import and export.
   A workflow has the JSON layout of n8n (nodes, connections, pinData, settings), so its text can be copied in both directions.
   Dates are in n8n-date.js, the nodes in n8n-nodes.js and n8n-ai.js, the editor in n8n-ui.js. */
(function () {
  const N = window.N8N = { defs: {}, SPEED: 1 };
  const own = (o, k) => o !== null && o !== undefined && Object.prototype.hasOwnProperty.call(o, k);
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const clone = v => { if (v === undefined) return undefined; const t = JSON.stringify(v); return t === undefined ? undefined : JSON.parse(t); };
  const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms * N.SPEED)));
  const quote = s => `“${s}”`;
  const nid = () => guid();
  Object.assign(N, { own, isObj, clone, sleep });

  // an error with a second line that says what to do; kind tells the editor how to show it
  class FlowError extends Error { constructor(message, description, more) { super(message); this.name = 'FlowError'; this.description = description || ''; Object.assign(this, more || {}); } }
  N.Err = FlowError;
  N.fail = (message, description, more) => { throw new FlowError(message, description, more); };

  /* ---------- node registry ---------- */
  // def: name, v (versions, newest first), icon, color, cat, desc, alias, trigger, in, out, sub, props, creds, subtitle(node), run(x)
  // in and out are lists of labels ('' = no label) or functions of the full parameters
  N.CATS = [['trigger', 'Triggers', 'Start the workflow'], ['sap', 'SAP', 'Agents, models, tools and approvals of SAP'], ['ai', 'AI', 'Classify, extract, summarize and check text with a model'], ['data', 'Data transformation', 'Change, filter or convert data'],
    ['flow', 'Flow', 'Branch, merge or loop the flow'], ['core', 'Core', 'Run code, answer a webhook'], ['app', 'Notifications', 'Send a mail or a Teams message']];
  N.reg = (type, def) => { N.defs[type] = Object.assign({ type, v: 1, in: [''], out: [''], props: [], cat: 'core', alias: [] }, def); };
  const MISSING = { name: 'Unknown node', cat: 'core', in: [''], out: [''], props: [], v: 1, missing: true, alias: [], desc: 'This node type is not part of SAP-managed n8n.' };
  N.def = type => N.defs[type] || Object.assign({ type }, MISSING);
  N.node = (wf, name) => wf.nodes.find(n => n.name === name);
  // parameters with their defaults; a parameter counts only while its show condition holds
  const visible = (p, all) => !p.show || !!p.show(all);
  N.visible = visible;
  N.fill = (props, given, root) => {
    const o = {}; const g = given || {}; const ctx = root || o;
    props.forEach(p => { if (own(g, p.n) && !own(o, p.n)) o[p.n] = g[p.n]; });
    props.forEach(p => { if (!own(o, p.n) && visible(p, ctx)) o[p.n] = clone(typeof p.d === 'function' ? p.d(ctx) : p.d); });
    Object.keys(g).forEach(k => { if (!own(o, k)) o[k] = g[k]; });
    return o;
  };
  N.full = node => N.fill(N.def(node.type).props, node.parameters);
  const listOf = (v, node) => (typeof v === 'function' ? v(N.full(node), node) : v);
  // outputs with their labels; "Continue (using error output)" adds one at the end
  N.outputs = node => { const d = N.def(node.type); if (d.sub) return []; const o = listOf(d.out, node).slice(); if (node.onError === 'continueErrorOutput') { if (o.length === 1 && !o[0]) o[0] = 'Success'; o.push('Error'); } return o; };
  // inputs: main ones, then the slots for sub-nodes such as the chat model
  N.inputs = node => { const d = N.def(node.type); return d.trigger || d.sub ? [] : listOf(d.in, node).slice(); };
  N.slots = node => { const d = N.def(node.type); return d.slots ? listOf(d.slots, node) : []; };
  N.subtitle = node => { const d = N.def(node.type); try { return (d.subtitle && d.subtitle(N.full(node), node)) || ''; } catch (e) { return ''; } };

  /* ---------- connections ---------- */
  // connections[from][kind][output] = [{node, type, index}]
  N.targets = (wf, from, kind = 'main') => ((wf.connections[from] || {})[kind] || []).map(x => (x || []).filter(c => N.node(wf, c.node)));
  N.links = (wf, kind) => { const l = []; Object.entries(wf.connections || {}).forEach(([from, k]) => Object.entries(k).forEach(([type, outs]) => { if (kind && type !== kind) return; (outs || []).forEach((cs, o) => (cs || []).forEach(c => { if (N.node(wf, from) && N.node(wf, c.node)) l.push({ from, o, to: c.node, i: c.index || 0, type }); })); })); return l; };
  N.sources = (wf, to, kind = 'main') => N.links(wf, kind).filter(l => l.to === to);
  N.connect = (wf, from, o, to, i = 0, type = 'main') => {
    if (from === to && type !== 'main') return false; const c = wf.connections; const k = c[from] = c[from] || {}; const outs = k[type] = k[type] || []; while (outs.length <= o) outs.push([]);
    outs[o] = outs[o] || []; if (outs[o].some(x => x.node === to && (x.index || 0) === i)) return false;
    if (type !== 'main') N.sources(wf, to, type).forEach(l => N.unlink(wf, l)); // one model per node
    outs[o].push({ node: to, type, index: i }); return true;
  };
  N.unlink = (wf, l) => { const outs = ((wf.connections[l.from] || {})[l.type || 'main'] || [])[l.o]; if (!outs) return; const at = outs.findIndex(c => c.node === l.to && (c.index || 0) === (l.i || 0)); if (at >= 0) outs.splice(at, 1); N.prune(wf); };
  N.prune = wf => { Object.keys(wf.connections).forEach(f => { const k = wf.connections[f]; Object.keys(k).forEach(t => { while (k[t].length && !(k[t][k[t].length - 1] || []).length) k[t].pop(); if (!k[t].length) delete k[t]; }); if (!Object.keys(k).length) delete wf.connections[f]; }); };
  // all nodes in front of a node (its own sub-nodes and theirs included)
  N.before = (wf, name) => { const seen = new Set(); const walk = n => N.links(wf).filter(l => l.to === n).forEach(l => { if (!seen.has(l.from)) { seen.add(l.from); walk(l.from); } }); walk(name); return seen; };
  N.triggers = wf => wf.nodes.filter(n => N.def(n.type).trigger);

  /* ---------- changing a workflow ---------- */
  N.empty = name => ({ name: name || 'My workflow', nodes: [], connections: {}, pinData: {}, settings: { executionOrder: 'v1', binaryMode: 'separate' }, active: false });
  N.freeName = (wf, base) => { if (!N.node(wf, base)) return base; const stem = base.replace(/\d+$/, '') || base; for (let i = 1; ; i++) if (!N.node(wf, stem + i)) return stem + i; };
  N.newNode = (wf, type, pos, params, name) => { const d = N.def(type); const v = Array.isArray(d.v) ? d.v[0] : d.v; const n = { parameters: Object.assign({}, clone(d.start || {}), params || {}), id: nid(), name: N.freeName(wf, name || d.name), type, typeVersion: v, position: pos || [0, 0] }; if (d.hook) n.webhookId = nid(); if (d.creds) n.credentials = clone(d.creds); return n; };
  N.add = (wf, type, pos, params, name) => { const n = N.newNode(wf, type, pos, params, name); wf.nodes.push(n); return n; };
  // a node that is taken out of a chain leaves its neighbours connected
  N.drop = (wf, name) => {
    const inn = N.sources(wf, name); const out = N.links(wf, 'main').filter(l => l.from === name && l.to !== name);
    wf.nodes = wf.nodes.filter(n => n.name !== name); delete wf.connections[name]; Object.values(wf.connections).forEach(k => Object.values(k).forEach(outs => outs.forEach((cs, i) => { if (cs) outs[i] = cs.filter(c => c.node !== name); })));
    const next = out.filter(l => l.o === 0); if (inn.length === 1 && inn[0].from !== name && next.length === 1) N.connect(wf, inn[0].from, inn[0].o, next[0].to, next[0].i);
    if (wf.pinData) delete wf.pinData[name]; N.prune(wf);
  };
  // the new name also goes into the expressions that refer to the node
  N.rename = (wf, from, to) => {
    to = String(to || '').trim(); if (!to || to === from) return from; to = N.node(wf, to) ? N.freeName(wf, to) : to; const n = N.node(wf, from); n.name = to;
    if (own(wf.connections, from)) { const c = {}; Object.keys(wf.connections).forEach(k => { c[k === from ? to : k] = wf.connections[k]; }); wf.connections = c; }
    Object.values(wf.connections).forEach(k => Object.values(k).forEach(outs => outs.forEach(cs => (cs || []).forEach(c => { if (c.node === from) c.node = to; }))));
    if (wf.pinData && own(wf.pinData, from)) { wf.pinData[to] = wf.pinData[from]; delete wf.pinData[from]; }
    const esc1 = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const re = new RegExp(`(\\$\\(|\\$node\\[|\\$items\\()(\\s*)(["'\`])${esc1(from)}\\3`, 'g'); const put = to.replace(/\\/g, '\\\\').replace(/(["'`])/g, '\\$1');
    const walk = v => (typeof v === 'string' ? v.replace(re, (m, a, b, q) => `${a}${b}${q}${put}${q}`) : Array.isArray(v) ? v.map(walk) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
    wf.nodes.forEach(x => { x.parameters = walk(x.parameters || {}); }); return to;
  };
  N.isExpr = v => typeof v === 'string' && v[0] === '=';

  /* ---------- import and export ---------- */
  N.toJson = wf => { const o = { name: wf.name, nodes: wf.nodes.map(n => Object.assign({}, n)), connections: wf.connections, pinData: wf.pinData || {}, settings: wf.settings || { executionOrder: 'v1', binaryMode: 'separate' }, active: !!wf.active }; return JSON.stringify(o, null, 2) + '\n'; };
  // text or object to a workflow; throws a FlowError that says what is wrong
  N.fromJson = src => {
    let o = src; if (typeof src === 'string') { try { o = JSON.parse(src); } catch (e) { N.fail('This is not valid JSON.', e.message); } }
    if (!isObj(o) || !Array.isArray(o.nodes)) N.fail('This is not a workflow.', 'A workflow needs a list called nodes.');
    const wf = N.empty(o.name); const names = new Set(); Object.assign(wf.settings, isObj(o.settings) ? o.settings : {}); wf.pinData = isObj(o.pinData) ? clone(o.pinData) : {}; if (o.id) wf.id = o.id;
    o.nodes.forEach((n, i) => {
      if (!isObj(n) || !n.type) N.fail(`Node ${i + 1} has no type.`, 'Every node needs a name, a type and a position.'); const name = String(n.name || N.def(n.type).name || 'Node'); if (names.has(name)) N.fail(`Two nodes are called ${quote(name)}.`, 'Names must be unique, because connections use them.'); names.add(name);
      wf.nodes.push(Object.assign({ parameters: {}, id: nid(), typeVersion: 1, position: [i * 220, 0] }, clone(n), { name }));
    });
    Object.entries(isObj(o.connections) ? o.connections : {}).forEach(([from, k]) => Object.entries(k || {}).forEach(([type, outs]) => (outs || []).forEach((cs, oi) => (cs || []).forEach(c => { if (c && names.has(from) && names.has(c.node)) N.connect(wf, from, oi, c.node, c.index || 0, type); }))));
    return wf;
  };

  /* ---------- expressions ---------- */
  // text without the leading "=" to pieces of text and code; }} inside a string or an object does not end the code
  N.split = text => {
    const out = []; let i = 0; let buf = ''; const T = String(text);
    while (i < T.length) {
      if (T.startsWith('{{', i)) {
        let j = i + 2; let depth = 0; let q = ''; let end = -1;
        for (; j < T.length; j++) { const c = T[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; continue; } if (c === '"' || c === "'" || c === '`') { q = c; continue; } if (c === '{') depth++; else if (c === '}') { if (!depth && T[j + 1] === '}') { end = j; break; } if (depth) depth--; } }
        if (end < 0) end = T.indexOf('}}', i + 2);
        if (end < 0) { buf += T.slice(i); break; }
        if (buf) { out.push({ k: 'text', v: buf }); buf = ''; } out.push({ k: 'code', v: T.slice(i + 2, end), at: i }); i = end + 2; continue;
      }
      buf += T[i++];
    }
    if (buf || !out.length) out.push({ k: 'text', v: buf }); return out;
  };
  const GLOBALS = { Math, JSON, Object, Array, String, Number, Boolean, Date, RegExp, Map, Set, Intl, Error, Promise, Symbol, BigInt, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, encodeURI, decodeURI, NaN, Infinity, undefined, btoa: s => btoa(s), atob: s => atob(s) };
  N.GLOBALS = GLOBALS;
  // words that would lead out of the expression into the page; names of the page itself (window, document) are simply undefined in there
  const UNSAFE = /\b(constructor|__proto__|prototype|__defineGetter__|__defineSetter__|__lookupGetter__|__lookupSetter__|import(?=\s*\())/;
  N.unsafe = code => { const bare = String(code).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, s => (/^['"](constructor|__proto__|prototype)['"]$/.test(s) ? s : '""')); const m = UNSAFE.exec(bare); return m ? m[1] : ''; };
  const compiled = new Map();
  const compile = code => {
    let f = compiled.get(code); if (f) return f; const bad = N.unsafe(code); if (bad) N.fail(`${quote(bad)} cannot be used in an expression`, 'Expressions only see the data of the workflow.', { kind: 'unsafe' });
    const body = code.trim().replace(/;+$/, ''); if (!body) f = () => undefined; else { try { f = new Function('$$scope', `with ($$scope) { return (${body}\n); }`); } catch (e) { N.fail('invalid syntax', e.message, { kind: 'syntax' }); } }
    if (compiled.size > 800) compiled.clear(); compiled.set(code, f); return f;
  };
  let extOn = 0;
  // the helper functions of n8n on text, numbers, lists, objects and dates exist only while an expression runs
  const withExt = fn => { if (!extOn++ && N.extOn) N.extOn(); try { return fn(); } finally { if (!--extOn && N.extOff) N.extOff(); } };
  N.withExt = withExt;
  N.code = (code, scope) => withExt(() => {
    const f = compile(code); const px = new Proxy(scope, { has: (t, k) => typeof k === 'string' && k !== '$$scope' && (k in t || own(GLOBALS, k) || k in window), get: (t, k) => (k === Symbol.unscopables ? undefined : k in t ? t[k] : GLOBALS[k]), set: () => true });
    try { return f.call(Object.create(null), px); } catch (e) {
      if (e instanceof FlowError) throw e; if (e instanceof TypeError && /undefined|null/.test(e.message) && !/is not a function/.test(e.message)) return undefined;
      const m = /([^\s.(]+) is not a function/.exec(e.message); if (m) N.fail(`${m[1]} is not a function`, `Check the name and the type of the value in front of it. The expression was: ${code.trim().slice(0, 160)}`, { kind: 'expr' });
      return N.fail(e.message, `The expression was: ${code.trim().slice(0, 160)}`, { kind: 'expr' });
    }
  });
  const show = v => (v === undefined || v === null ? '' : typeof v === 'string' ? v : N.isDate && N.isDate(v) ? v.toString() : v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.map(x => (isObj(x) ? '[object Object]' : show(x))).join(',') : isObj(v) ? '[object Object]' : String(v));
  N.text = (text, scope) => { const ps = N.split(text); if (ps.length === 1 && ps[0].k === 'code') return N.code(ps[0].v, scope); return ps.map(p => (p.k === 'text' ? p.v : show(N.code(p.v, scope)))).join(''); };
  // resolves every expression inside a value
  N.resolve = (v, scope) => (typeof v === 'string' ? (v[0] === '=' ? N.text(v.slice(1), scope) : v) : Array.isArray(v) ? v.map(x => N.resolve(x, scope)) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, N.resolve(x, scope)])) : v);

  /* ---------- the data an expression can see ---------- */
  const view = it => (it ? { json: clone(it.json), binary: clone(it.binary), pairedItem: clone(it.pairedItem) } : undefined);
  N.srcItems = (ex, s) => { const r = s && (ex.run[s.n] || [])[s.r || 0]; return (r && r.out && r.out[s.o || 0]) || []; };
  // follows an item back to the node it came from: all items of the target that led to it
  const back = (ex, s, i, target, seen, hits) => {
    if (!s || seen.has(`${s.n}|${s.o}|${s.r}|${i}`)) return; seen.add(`${s.n}|${s.o}|${s.r}|${i}`); const it = N.srcItems(ex, s)[i]; if (!it) return;
    if (s.n === target) { hits.add(it); return; } const run = ex.run[s.n][s.r || 0]; const p = it.pairedItem; const l = p === undefined || p === null ? [] : Array.isArray(p) ? p : [p];
    l.forEach(x => { const o = typeof x === 'number' ? { item: x } : x; back(ex, (run.src || [])[o.input || 0], o.item || 0, target, seen, hits); });
  };
  // scope of an expression: {wf, ex, node, items, i, src, k (run number of the node), inputIndex, mode}
  N.scope = c => {
    const { wf, ex, node } = c; const items = c.items || []; const i = c.i || 0; const it = items[i]; const s = Object.create(null); const memo = {};
    const get = (k, f) => Object.defineProperty(s, k, { enumerable: true, get: () => (own(memo, k) ? memo[k] : (memo[k] = f())) });
    const noData = () => N.fail('No input data', 'Run the previous nodes first.', { kind: 'nodata' });
    // a fresh copy each time, so that sort() or an assignment in one expression does not change what the next one reads
    const live = (k, f) => Object.defineProperty(s, k, { enumerable: true, configurable: true, get: f }); live('$json', () => (it ? clone(it.json) : c.preview ? noData() : undefined)); live('$binary', () => (it ? clone(it.binary) || {} : {}));
    const src0 = (c.src || [])[c.inputIndex || 0] || null; const prev = src0 && N.node(wf, src0.n);
    s.$input = { get item() { return it ? view(it) : c.preview ? noData() : undefined; }, all: () => items.map(view), first: () => view(items[0]), last: () => view(items[items.length - 1]), get params() { return prev ? clone(N.full(prev)) : {}; }, get context() { return clone((prev && ex && ex.ctx[prev.name]) || {}); } };
    s.$itemIndex = i; s.$runIndex = c.k || 0; s.$prevNode = { name: src0 ? src0.n : undefined, outputIndex: src0 ? src0.o || 0 : undefined, runIndex: src0 ? src0.r || 0 : undefined };
    const ref = name => {
      const nd = N.node(wf, name); if (!nd) N.fail(`There is no node called ${quote(name)}`, 'Check the name in $(…). It has to match the node on the canvas exactly.', { kind: 'noref', ref: name });
      const runs = (ex && ex.run[name]) || []; const need = () => { if (!runs.length || !runs[runs.length - 1].out) N.fail(`${quote(name)} has not run yet`, 'An expression can only read nodes that ran before this one. Run that node first, or connect it so that it runs earlier.', { kind: 'notrun', ref: name }); };
      const out = b => { const outs = N.outputs(nd); if (typeof b === 'string') { const at = outs.indexOf(b); return at < 0 ? 0 : at; } if (b !== undefined && b !== null) return b; const l = N.links(wf, 'main').find(x => x.from === name && (x.to === node.name || N.before(wf, node.name).has(x.to))); return l ? l.o : 0; };
      const list = (b, r) => { need(); const run = runs[r === undefined || r === null ? runs.length - 1 : r < 0 ? runs.length + r : r]; return ((run && run.out && run.out[out(b)]) || []); };
      const linked = at => {
        need(); const hits = new Set(); (c.src || []).forEach((x, xi) => { if (xi === (c.inputIndex || 0) || hits.size === 0) back(ex, x, at, name, new Set(), hits); });
        if (hits.size === 1) return view([...hits][0]); if (hits.size > 1) N.fail(`More than one item of ${quote(name)} belongs to this item`, 'Use .first(), .last() or .all()[index] instead of .item.', { kind: 'multi' });
        const all = list(); if (all.length === 1) return view(all[0]); return N.fail(`No item of ${quote(name)} belongs to this item`, 'The link between the items got lost on the way, for example in a Code node that returns new items without pairedItem. Use .first(), .last() or .all() instead of .item.', { kind: 'nolink' });
      };
      return { get item() { return linked(i); }, itemMatching: at => linked(at || 0), pairedItem: at => linked(at || 0), all: (b, r) => list(b, r).map(view), first: (b, r) => view(list(b, r)[0]), last: (b, r) => { const l = list(b, r); return view(l[l.length - 1]); },
        get params() { return clone(N.full(nd)); }, get context() { return clone((ex && ex.ctx[name]) || {}); }, get isExecuted() { return runs.some(r => r.out); } };
    };
    s.$ = ref; s.$node = new Proxy({}, { get: (t, k) => { if (typeof k !== 'string') return undefined; const r = ref(k); return { get json() { return (r.item || {}).json; }, get binary() { return (r.item || {}).binary; }, get parameter() { return r.params; }, get context() { return r.context; }, runIndex: ((ex && ex.run[k]) || []).length - 1 }; } });
    s.$items = (n, o, r) => (n ? ref(n).all(o, r) : items.map(view));
    get('$parameter', () => clone(N.full(node))); s.$nodeVersion = node.typeVersion || 1; s.$nodeId = node.id; s.$webhookId = node.webhookId;
    s.$workflow = { id: wf.id || 'wf', name: wf.name, active: !!wf.active };
    const cd = (ex && (ex.custom = ex.custom || {})) || {}; s.$execution = { id: ex ? String(ex.id) : '[filled when the workflow runs]', mode: ex && ex.mode === 'production' ? 'production' : 'test', resumeUrl: '[routed through the Agent Gateway]', resumeFormUrl: '', customData: { set: (k, v) => { cd[k] = String(v); }, setAll: o => Object.entries(o || {}).forEach(([k, v]) => { cd[k] = String(v); }), get: k => cd[k], getAll: () => Object.assign({}, cd) } };
    s.$vars = Object.assign({}, wf.vars || {}); get('$env', () => N.fail('Environment variables cannot be read in SAP-managed n8n', '', { kind: 'expr' })); s.$secrets = {};
    if (N.DateTime) { s.DateTime = N.DateTime; s.Duration = N.Duration; s.Interval = N.Interval; get('$now', () => N.DateTime.now()); get('$today', () => N.DateTime.now().startOf('day')); }
    s.$if = (a, b, d) => (a ? b : d); s.$ifEmpty = (v, d) => (N.isEmpty(v) ? d : v); s.$min = (...a) => Math.min(...a); s.$max = (...a) => Math.max(...a); s.$jmespath = (o, q) => N.jmespath(o, q); s.numberList = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (x, j) => a + (b < a ? -j : j)); s.$fromAI = (k, d, t, v) => v;
    Object.assign(s, c.extra || {}); return s;
  };
  N.isEmpty = v => v === undefined || v === null || v === '' || (typeof v === 'number' && isNaN(v)) || (Array.isArray(v) && !v.length) || (isObj(v) && !(v instanceof Date) && !(N.isDate && N.isDate(v)) && !Object.keys(v).length);

  /* ---------- conditions of If, Filter and Switch ---------- */
  const EX = [['exists', 'exists', 1], ['notExists', 'does not exist', 1], ['empty', 'is empty', 1], ['notEmpty', 'is not empty', 1]];
  N.OPS = {
    string: { l: 'String', icon: 'str', ops: [...EX, ['equals', 'is equal to'], ['notEquals', 'is not equal to'], ['contains', 'contains'], ['notContains', 'does not contain'], ['startsWith', 'starts with'], ['notStartsWith', 'does not start with'], ['endsWith', 'ends with'], ['notEndsWith', 'does not end with'], ['regex', 'matches regex'], ['notRegex', 'does not match regex']] },
    number: { l: 'Number', icon: 'num', ops: [...EX, ['equals', 'is equal to'], ['notEquals', 'is not equal to'], ['gt', 'is greater than'], ['lt', 'is less than'], ['gte', 'is greater than or equal to'], ['lte', 'is less than or equal to']] },
    dateTime: { l: 'Date & Time', icon: 'date', ops: [...EX, ['equals', 'is equal to'], ['notEquals', 'is not equal to'], ['after', 'is after'], ['before', 'is before'], ['afterOrEquals', 'is after or equal to'], ['beforeOrEquals', 'is before or equal to']] },
    boolean: { l: 'Boolean', icon: 'bool', ops: [...EX, ['true', 'is true', 1], ['false', 'is false', 1], ['equals', 'is equal to'], ['notEquals', 'is not equal to']] },
    array: { l: 'Array', icon: 'arr', ops: [...EX, ['contains', 'contains'], ['notContains', 'does not contain'], ['lengthEquals', 'length equal to', 0, 'number'], ['lengthNotEquals', 'length not equal to', 0, 'number'], ['lengthGt', 'length greater than', 0, 'number'], ['lengthLt', 'length less than', 0, 'number'], ['lengthGte', 'length greater than or equal to', 0, 'number'], ['lengthLte', 'length less than or equal to', 0, 'number']] },
    object: { l: 'Object', icon: 'obj', ops: EX.slice() },
  };
  N.opOf = o => ((N.OPS[(o || {}).type] || N.OPS.string).ops.find(x => x[0] === o.operation) || ['equals', 'is equal to']);
  const kindOf = v => (v === null || v === undefined ? 'nothing' : Array.isArray(v) ? 'a list' : N.isDate && N.isDate(v) ? 'a date' : typeof v === 'string' ? 'text' : typeof v === 'number' ? 'a number' : typeof v === 'boolean' ? 'a boolean' : 'an object');
  const WANT = { string: 'text', number: 'a number', boolean: 'a boolean', dateTime: 'a date', array: 'a list', object: 'an object' };
  // value as the type of the comparison; strict keeps the types as they are (dates may always be text)
  N.cast = (v, type, strict) => {
    if (v === null || v === undefined || type === 'any') return { ok: true, v };
    switch (type) {
      case 'string': return typeof v === 'string' ? { ok: true, v } : strict ? { ok: false } : { ok: true, v: typeof v === 'object' && !(N.isDate && N.isDate(v)) ? JSON.stringify(v) : show(v) };
      case 'number': if (typeof v === 'number') return { ok: !isNaN(v), v }; if (strict || typeof v === 'object') return { ok: false }; if (typeof v === 'boolean') return { ok: true, v: +v }; { const n = Number(String(v).trim()); return String(v).trim() === '' || isNaN(n) ? { ok: false } : { ok: true, v: n }; }
      case 'boolean': if (typeof v === 'boolean') return { ok: true, v }; if (strict) return { ok: false }; { const t = String(v).trim().toLowerCase(); return ['true', '1'].includes(t) ? { ok: true, v: true } : ['false', '0'].includes(t) ? { ok: true, v: false } : { ok: false }; }
      case 'dateTime': { const d = N.toDate(v); return d && d.isValid ? { ok: true, v: d } : { ok: false }; }
      case 'array': if (Array.isArray(v)) return { ok: true, v }; if (!strict && typeof v === 'string') { try { const x = JSON.parse(v); if (Array.isArray(x)) return { ok: true, v: x }; } catch (e) { /* not a list */ } } return { ok: false };
      default: if (isObj(v)) return { ok: true, v }; if (!strict && typeof v === 'string') { try { const x = JSON.parse(v); if (isObj(x)) return { ok: true, v: x }; } catch (e) { /* not an object */ } } return { ok: false };
    }
  };
  const short = v => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t === undefined ? 'undefined' : t.length > 60 ? t.slice(0, 57) + '…' : t; };
  // one condition with resolved values
  N.test = (cond, opts, no) => {
    const o = cond.operator || { type: 'string', operation: 'equals' }; const ci = opts.caseSensitive === false; const strict = opts.typeValidation !== 'loose'; const op = o.operation; const L = cond.leftValue; const R = cond.rightValue; const one = N.opOf(o)[2];
    if (op === 'exists') return L !== undefined && L !== null; if (op === 'notExists') return L === undefined || L === null;
    const conv = (v, t, side, st) => { const c = N.cast(v, t, st); if (!c.ok) N.fail(`Wrong type in condition ${no}: ${quote(short(v))} is ${kindOf(v)}, the comparison needs ${WANT[t] || t}`, side === 'l' && strict ? 'Turn on “Convert types where required”, or choose a comparison that fits the type of the value.' : 'Correct the value, or choose another comparison.', { kind: 'type' }); return c.v; };
    const l = conv(L === '' && o.type !== 'string' && !strict ? undefined : L, o.type, 'l', strict); if (op === 'empty') return N.isEmpty(l); if (op === 'notEmpty') return !N.isEmpty(l);
    const rt = N.opOf(o)[3] || (o.type === 'array' ? 'any' : o.type); const r = one ? undefined : conv(R, rt, 'r', false); const low = v => (ci && typeof v === 'string' ? v.toLowerCase() : v);
    if (o.type === 'string') {
      const a = low(l === undefined || l === null ? '' : l); const b = low(r === undefined || r === null ? '' : r); const re = () => { const m = /^\/(.*)\/([a-z]*)$/s.exec(String(r || '')); try { return m ? new RegExp(m[1], m[2]) : new RegExp(String(r || ''), ci ? 'i' : ''); } catch (e) { return N.fail(`The regular expression in condition ${no} is not valid`, e.message); } };
      switch (op) { case 'equals': return a === b; case 'notEquals': return a !== b; case 'contains': return a.includes(b); case 'notContains': return !a.includes(b); case 'startsWith': return a.startsWith(b); case 'notStartsWith': return !a.startsWith(b); case 'endsWith': return a.endsWith(b); case 'notEndsWith': return !a.endsWith(b); case 'regex': return re().test(l === undefined || l === null ? '' : l); default: return !re().test(l === undefined || l === null ? '' : l); }
    }
    if (o.type === 'boolean') { if (op === 'true') return l === true; if (op === 'false') return l === false; return op === 'equals' ? l === r : l !== r; }
    if (o.type === 'array') { const a = l || []; const has = () => a.some(x => low(typeof x === 'object' ? JSON.stringify(x) : x) === low(typeof r === 'object' && r ? JSON.stringify(r) : r) || String(low(x)) === String(low(r))); const n = Number(r);
      switch (op) { case 'contains': return has(); case 'notContains': return !has(); case 'lengthEquals': return a.length === n; case 'lengthNotEquals': return a.length !== n; case 'lengthGt': return a.length > n; case 'lengthLt': return a.length < n; case 'lengthGte': return a.length >= n; default: return a.length <= n; } }
    const x = o.type === 'dateTime' ? (l ? l.toMillis() : NaN) : l; const y = o.type === 'dateTime' ? (r ? r.toMillis() : NaN) : r;
    switch (op) { case 'equals': return x === y; case 'notEquals': return x !== y; case 'gt': case 'after': return x > y; case 'lt': case 'before': return x < y; case 'gte': case 'afterOrEquals': return x >= y; default: return x <= y; }
  };
  // a whole filter parameter {options, conditions, combinator}
  N.matches = (f, opts) => { const cs = (f && f.conditions) || []; const o = Object.assign({}, (f && f.options) || {}, opts || {}); if (!cs.length) return true; const r = cs.map((c, i) => N.test(c, o, i + 1)); return f.combinator === 'or' ? r.some(Boolean) : r.every(Boolean); };

  /* ---------- runner ---------- */
  // numbers of executions are never used twice, also not after a reload: approval tasks and runs of extensions refer to them
  let seq = 1000;
  N.nextId = () => { const st = (typeof S !== 'undefined' && S && S.js) || {}; seq = Math.max(seq, +st.seq || 0, ...(st.nx || []).map(e => +e.id || 0), ...(st.tasks || []).map(t => +t.ex || 0)) + 1; if (st.nx) st.seq = seq; return seq; };
  const byTop = (wf, a, b) => { const p = N.node(wf, a).position; const q = N.node(wf, b).position; return p[1] - q[1] || p[0] - q[0]; };
  const inputCount = (wf, name) => Math.max(1, ...N.sources(wf, name).map(l => l.i + 1));
  // puts a node on the list of nodes to run; one with several inputs waits until each of them has been served
  const queue = (wf, ex, l, src) => {
    const n = inputCount(wf, l.to); if (n < 2) { ex.stack.unshift({ n: l.to, src: [src] }); return; }
    const w = ex.wait[l.to] = ex.wait[l.to] || []; let e = w.find(x => !x[l.i]); if (!e) { e = Array(n).fill(null); w.push(e); } e[l.i] = src;
    if (e.every(Boolean)) { w.splice(w.indexOf(e), 1); if (!w.length) delete ex.wait[l.to]; ex.stack.unshift({ n: l.to, src: e }); }
  };
  // nothing left to run: a waiting node starts with the inputs it has, first the ones that wait for no other waiting node
  const release = (wf, ex) => {
    for (;;) {
      const names = Object.keys(ex.wait).sort((a, b) => byTop(wf, a, b)); if (!names.length) return false; const free = names.find(n => { const b = N.before(wf, n); return !names.some(m => m !== n && b.has(m)); }) || names[0];
      const e = ex.wait[free].shift(); if (!ex.wait[free].length) delete ex.wait[free]; if (N.def(N.node(wf, free).type).allInputs && e.some(x => !x)) continue;
      if (e.some(s => s && N.srcItems(ex, s).length)) { ex.stack.push({ n: free, src: e }); return true; }
    }
  };
  // what a node returned, as clean lists of items; items without a link to the input get one where it is clear
  const tidyOut = (res, inputs, outs) => {
    const list = Array.isArray(res) && (!res.length || res.some(Array.isArray)) ? res : [res || []]; const first = (inputs || []).find(a => a && a.length) || []; const fi = Math.max(0, (inputs || []).indexOf(first)); const total = (list[0] || []).length;
    const o = list.map(l => (l || []).map((it, at) => { const x = { json: clone(isObj(it.json) ? it.json : {}) || {} }; if (it.binary && Object.keys(it.binary).length) x.binary = clone(it.binary); if (it.pairedItem !== undefined) x.pairedItem = clone(it.pairedItem); else if (first.length === 1) x.pairedItem = { item: 0, input: fi || undefined }; else if (list.length === 1 && first.length === total) x.pairedItem = { item: at, input: fi || undefined }; if (it.error) x.error = String(it.error); return x; }));
    while (o.length < outs) o.push([]); return o;
  };
  const errOf = e => ({ message: e.message || String(e), description: e.description || '', kind: e.kind || '', item: e.item });
  // what a node's run function gets
  const nodeCtx = (wf, ex, node, r, inputs, k, opt) => {
    const items = inputs[0] || []; const d = N.def(node.type); const all = N.full(node); const scopes = {}; const ctx = ex.ctx;
    const x = {
      wf, ex, node, inputs, items, k, mode: ex.mode, env: opt.env || {}, raw: all, src: r.src,
      scope: (i = 0, inputIndex = 0, extra) => { const key = `${i}|${inputIndex}`; if (extra) return N.scope({ wf, ex, node, items: inputs[inputIndex] || [], i, src: r.src, k, inputIndex, extra }); return (scopes[key] = scopes[key] || N.scope({ wf, ex, node, items: inputs[inputIndex] || [], i, src: r.src, k, inputIndex })); },
      // parameter with its expressions resolved for an item
      p: (name, i = 0, dflt) => { const v = name.split('.').reduce((o, q) => (o === undefined || o === null ? undefined : o[q]), all); let out; try { out = N.resolve(v, x.scope(i)); } catch (e) { e.item = i; const def = d.props.find(q => q.n === name.split('.')[0]); if (def && !e.param) e.param = def.l; throw e; } return out === undefined ? dflt : out; },
      opt: (name, dflt, i = 0) => { const o = all.options || {}; return own(o, name) ? N.resolve(o[name], x.scope(i)) : dflt; },
      // context that a node keeps while the workflow runs (Loop Over Items) and the memory that stays after it (Remove Duplicates)
      get ctx() { return (ctx[node.name] = ctx[node.name] || {}); }, resetCtx: () => { delete ctx[node.name]; },
      store: opt.store || {}, fail: (m, dsc, more) => N.fail(m, dsc, more), sleep, log: t => { (r.log = r.log || []).push(String(t)); },
      // pause of the whole run: {until} or {task}
      pause: w => { ex.hold = Object.assign({ node: node.name }, w); },
      subs: kind => N.sources(wf, node.name, kind).map(l => N.node(wf, l.from)).filter(n => n && !n.disabled),
      runSub: async (sub, input, fn) => { const e = { q: ++ex.seq, t: Date.now(), ms: 0, st: 'running', src: [], sub: node.name, in: clone(input), out: null }; (ex.run[sub.name] = ex.run[sub.name] || []).push(e); opt.on({ type: 'before', node: sub.name }); try { const o = await fn(); e.out = [[{ json: clone(o) || {} }]]; e.st = 'success'; return o; } catch (er) { e.st = 'error'; e.err = errOf(er); throw er; } finally { e.ms = Date.now() - e.t; opt.on({ type: 'after', node: sub.name, status: e.st }); } },
      respond: a => { if (!ex.resp) { ex.resp = Object.assign({ status: 200, headers: {}, by: node.name }, a); opt.on({ type: 'response', resp: ex.resp }); } },
    };
    return x;
  };
  const runOne = async (wf, ex, node, r, inputs, k, opt, given) => {
    const d = N.def(node.type); const x = nodeCtx(wf, ex, node, r, inputs, k, opt); const outs = N.outputs(node).length; const tries = node.retryOnFail ? Math.min(5, Math.max(2, +node.maxTries || 3)) : 1; let err;
    if (d.missing) N.fail(`The node type ${quote(node.type)} is not available`, 'SAP-managed n8n offers a fixed list of nodes. Replace this node by one of them.');
    const miss = N.issues(wf, node); if (miss.length) N.fail(miss[0], 'Open the node and complete its parameters.', { kind: 'param' });
    for (let t = 1; t <= tries; t++) {
      try { r.tries = t; const res = given !== undefined ? await d.resume(x, given) : await d.run(x); if (ex.hold) return null; return tidyOut(res, inputs, outs); } catch (e) { err = e; if (t < tries) await sleep(Math.min(5000, node.waitBetweenTries === undefined ? 1000 : +node.waitBetweenTries)); }
    }
    if (node.onError === 'continueRegularOutput' || node.onError === 'continueErrorOutput') {
      r.err = errOf(err); r.soft = true; const bad = (inputs[0] || [{ json: {} }]).map((it, i) => ({ json: Object.assign({}, node.onError === 'continueErrorOutput' ? it.json : {}, { error: err.message }), pairedItem: { item: i } })); const o = tidyOut([[]], inputs, outs); o[node.onError === 'continueErrorOutput' ? outs - 1 : 0] = tidyOut([bad], inputs, 1)[0]; return o;
    }
    throw err;
  };
  const pinsOf = (wf, node, mode) => (mode === 'production' ? null : (wf.pinData || {})[node.name]);
  // runs until nothing is left, a node fails, or a node waits for a person or a point in time
  const loop = async (wf, ex, opt) => {
    const only = ex.dest ? new Set([...N.before(wf, ex.dest), ex.dest]) : null;
    for (let guard = 0; guard < 5000; guard++) {
      if (ex.cancel) { ex.status = 'canceled'; break; }
      if (!ex.stack.length && !release(wf, ex)) break;
      const job = ex.stack.shift(); const node = N.node(wf, job.n); if (!node || (only && !only.has(node.name))) continue;
      const runs = ex.run[node.name] = ex.run[node.name] || []; const k = runs.length; const inputs = job.src.map(s => (s ? N.srcItems(ex, s) : job.alone ? [{ json: {} }] : [])); if (node.executeOnce) inputs.forEach((a, i) => { inputs[i] = a.slice(0, 1); });
      const old = ex.reuse && ex.reuse[node.name] && ex.reuse[node.name][k]; const r = { q: ++ex.seq, t: Date.now(), ms: 0, st: 'running', src: job.src.filter(Boolean).length ? job.src : [], out: null }; runs.push(r); opt.on({ type: 'before', node: node.name });
      const pin = pinsOf(wf, node, ex.mode); const d = N.def(node.type);
      try {
        if (node.disabled) { await sleep(40); r.out = tidyOut([(inputs[0] || []).map((it, i) => Object.assign({}, it, { pairedItem: { item: i } }))], inputs, N.outputs(node).length); r.off = true; }
        else if (pin) { await sleep(60); r.out = tidyOut([N.asItems(pin)], inputs, N.outputs(node).length); r.pinned = true; }
        else if (old && old.out && old.st === 'success') { r.out = clone(old.out); r.ms = old.ms; r.kept = true; }
        else if (d.trigger) { await sleep(120); r.out = tidyOut([ex.input ? clone(ex.input) : (await d.run(nodeCtx(wf, ex, node, r, [[]], k, opt)))[0]], [], 1); }
        else { await sleep(d.wait === undefined ? 160 : d.wait); r.out = await runOne(wf, ex, node, r, inputs, k, opt); if (ex.hold) { r.st = 'waiting'; ex.job = job; ex.status = 'waiting'; ex.last = node.name; opt.on({ type: 'waiting', node: node.name }); return ex; } }
        finish(wf, ex, node, r, k, opt);
      } catch (e) { failRun(ex, node, r, e, opt); break; }
      if (node.name === ex.dest) break;
    }
    return end(wf, ex, opt);
  };
  const finish = (wf, ex, node, r, k, opt) => {
    if (node.alwaysOutputData && r.out.every(o => !o.length)) r.out[0] = [{ json: {}, pairedItem: { item: 0 } }];
    r.st = 'success'; if (!r.kept) r.ms = Date.now() - r.t; ex.last = node.name; opt.on({ type: 'after', node: node.name, status: r.soft ? 'warning' : 'success' });
    if (node.name === ex.dest) return; const next = N.links(wf, 'main').filter(l => l.from === node.name && r.out[l.o] && (r.out[l.o].length || l.i > 0));
    next.sort((a, b) => byTop(wf, b.to, a.to) || b.i - a.i).forEach(l => queue(wf, ex, l, { n: node.name, o: l.o, r: k }));
  };
  const failRun = (ex, node, r, e, opt) => { r.st = 'error'; r.ms = Date.now() - r.t; r.err = errOf(e); if (e.param) r.err.param = e.param; ex.last = node.name; ex.status = 'error'; ex.err = Object.assign({ node: node.name }, r.err); opt.on({ type: 'after', node: node.name, status: 'error' }); };
  const end = (wf, ex, opt) => { if (ex.status === 'running') ex.status = 'success'; ex.t1 = now(); ex.ms = Date.now() - ex.t; delete ex.job; delete ex.hold; delete ex.reuse; delete ex.cancel; ex.stack = []; ex.wait = {}; opt.on({ type: 'end', status: ex.status }); return ex; };
  const ready = opt => Object.assign({ on: () => {} }, opt, { on: e => { try { if (opt && opt.on) opt.on(e); } catch (er) { console.error(er); } } });
  /* starts a run. opt: mode 'manual' | 'production', from (trigger name), dest (stop after this node), input (items of the trigger), prev (earlier run whose results are kept),
     dirty (names whose earlier result no longer counts), on(event), env (what nodes may need: the solution), store */
  N.run = (wf, opt) => {
    const o = ready(opt); const trig = N.triggers(wf).filter(t => !t.disabled); const only = o.dest ? new Set([...N.before(wf, o.dest), o.dest]) : null;
    const start = o.from ? N.node(wf, o.from) : trig.find(t => !only || only.has(t.name)); const ex = { id: N.nextId(), mode: o.mode || 'manual', status: 'running', t0: now(), t: Date.now(), run: {}, ctx: {}, stack: [], wait: {}, seq: 0, last: '', dest: o.dest || '', wf: wf.name };
    if (o.input) ex.input = clone(o.input); if (o.meta) Object.assign(ex, o.meta);
    if (o.prev) { ex.reuse = {}; const bad = new Set(o.dirty || []); const stale = n => bad.has(n) || [...N.before(wf, n)].some(b => bad.has(b)); Object.entries(o.prev.run || {}).forEach(([n, rs]) => { if (n !== o.dest && N.node(wf, n) && !stale(n) && rs.every(r => r.st === 'success')) ex.reuse[n] = rs; }); }
    // a node without a trigger in front of it can be run alone: it starts with the first node of its chain
    const first = start ? [start.name] : o.dest ? (() => { const all = [...only]; const l = all.filter(n => !N.sources(wf, n).length && !N.def(N.node(wf, n).type).sub); return l.length ? l : [o.dest]; })() : [];
    first.forEach(n => ex.stack.push(N.def(N.node(wf, n).type).trigger ? { n, src: [] } : { n, src: [null], alone: true })); return { ex, done: loop(wf, ex, o) };
  };
  // goes on after a pause: the waiting node gets the answer
  N.resume = async (wf, ex, answer, opt) => {
    const o = ready(opt); const job = ex.job; const h = ex.hold; if (ex.status !== 'waiting' || !job) return ex; const node = N.node(wf, job.n); ex.status = 'running'; delete ex.hold; delete ex.job; const runs = ex.run[job.n]; const r = runs[runs.length - 1]; const inputs = job.src.map(s => (s ? N.srcItems(ex, s) : job.alone ? [{ json: {} }] : []));
    if (!node) { ex.status = 'error'; ex.err = { message: `The node ${quote(job.n)} no longer exists`, description: '' }; return end(wf, ex, o); }
    o.on({ type: 'before', node: node.name }); try { r.out = await runOne(wf, ex, node, r, inputs, runs.length - 1, o, Object.assign({ hold: h }, answer)); if (ex.hold) { ex.job = job; ex.status = 'waiting'; return ex; } finish(wf, ex, node, r, runs.length - 1, o); } catch (e) { failRun(ex, node, r, e, o); return end(wf, ex, o); }
    return loop(wf, ex, o);
  };
  // pinned data may be typed as plain objects or as items with json
  N.asItems = v => (Array.isArray(v) ? v : [v]).map(x => (isObj(x) && isObj(x.json) && Object.keys(x).every(k => ['json', 'binary', 'pairedItem', 'error'].includes(k)) ? x : { json: isObj(x) ? x : { value: x } }));

  /* ---------- what is missing in a node ---------- */
  N.issues = (wf, node) => {
    const d = N.def(node.type); if (d.missing || node.disabled) return []; const all = N.full(node); const l = [];
    d.props.forEach(p => { if (!p.req || !visible(p, all)) return; const v = all[p.n]; if (p.t === 'collection' || p.t === 'fixed') return; if (v === undefined || v === null || v === '' || v === '=' || (Array.isArray(v) && !v.length)) l.push(`${quote(p.l)} is required`); });
    N.slots(node).forEach(s => { if (s.req && !N.sources(wf, node.name, s.t).some(c => !N.node(wf, c.from).disabled)) l.push(`Connect a ${s.l.toLowerCase()} to this node`); });
    if (d.check) (d.check(all, node, wf) || []).forEach(t => l.push(t)); return l;
  };

  /* ---------- tidy up: columns from left to right, a node in the middle of its branches ---------- */
  N.tidy = wf => {
    const main = wf.nodes.filter(n => !N.def(n.type).sub && !N.def(n.type).note).map(n => n.name); if (!main.length) return; const all = N.links(wf, 'main'); const col = {}; const y = {};
    const rank = (a, b) => byTop(wf, a, b); const roots = main.filter(n => !all.some(l => l.to === n)).sort(rank);
    // the end of a loop leads back to an earlier node: such links do not count for the columns
    const back = new Set(); const st = {}; const visit = n => { st[n] = 1; all.filter(l => l.from === n).forEach(l => { if (st[l.to] === 1) back.add(l); else if (!st[l.to]) visit(l.to); }); st[n] = 2; }; roots.concat(main).forEach(n => { if (!st[n]) visit(n); }); const links = all.filter(l => !back.has(l));
    const depth = n => { if (!own(col, n)) col[n] = Math.max(-1, ...links.filter(l => l.to === n).map(l => depth(l.from))) + 1; return col[n]; }; main.forEach(depth);
    // every branch gets lanes of its own; so does a link that passes other nodes on its way
    let lane = 0; const way = new Map(); const place = n => { y[n] = 0; const ys = links.filter(l => l.from === n).sort((a, b) => a.o - b.o).map(l => { const far = col[l.to] - col[n] > 1; const v = !own(y, l.to) ? place(l.to) : far ? lane++ : null; if (far) way.set(l, v); return v; }).filter(v => v !== null); y[n] = ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : lane++; return y[n]; };
    roots.forEach(place); main.forEach(n => { if (!own(y, n)) place(n); });
    const last = Math.max(...main.map(n => col[n])); for (let c = 0; c <= last; c++) {
      const here = main.filter(n => col[n] === c); // a node where branches meet stands on the lane of the longest link, so that this link stays free of other nodes
      here.forEach(n => { const inn = links.filter(l => l.to === n); if (!inn.length || (inn.length === 1 && links.filter(l => l.from === inn[0].from).length > 1)) return; const first = Math.min(...inn.map(l => col[l.from])); const at = inn.filter(l => col[l.from] === first).map(l => (inn.length > 1 && way.has(l) ? way.get(l) : y[l.from])); y[n] = at.reduce((a, v) => a + v, 0) / at.length; });
      here.sort((a, b) => y[a] - y[b]).forEach((n, i) => { if (i && y[n] - y[here[i - 1]] < 1) y[n] = y[here[i - 1]] + 1; });
    }
    const pos = main.map(n => N.node(wf, n).position); const x0 = Math.min(...pos.map(q => q[0])); const y0 = Math.min(...pos.map(q => q[1])); const top = Math.min(...main.map(n => y[n]));
    // wide nodes make their column wider, nodes with sub-nodes need more room below them
    const slots = n => N.slots(N.node(wf, n)).length; const left = []; let x = x0; for (let c = 0; c <= last; c++) { left.push(x); x += main.some(n => col[n] === c && slots(n)) ? 384 : 224; }
    const hung = main.filter(n => wf.nodes.some(m => N.def(m.type).sub && N.links(wf).some(l => l.from === m.name && l.to === n))); const extra = v => hung.filter(n => y[n] < v - 0.01 && main.some(m => y[m] > y[n] + 0.01 && Math.abs(col[m] - col[n]) < 2)).reduce((s, n) => s.add(Math.round(y[n] * 10)), new Set()).size * 208;
    main.forEach(n => { N.node(wf, n).position = [left[col[n]], y0 + Math.round((y[n] - top) * 192 + extra(y[n]))]; });
    // sub-nodes hang below their node
    wf.nodes.filter(n => N.def(n.type).sub).forEach(n => { const l = N.links(wf).find(c => c.from === n.name); const q = l && N.node(wf, l.to); if (!q) return; const l2 = N.slots(q); const j = Math.max(0, l2.findIndex(z => z.t === l.type)); n.position = [q.position[0] + Math.round(256 * (j + 1) / (l2.length + 1) - 40), q.position[1] + 208]; });
  };
})();
