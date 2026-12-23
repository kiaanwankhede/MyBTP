/* The practice model as an agent with the tools of a data service (FakeLLM.agent), for example the MCP server of a CAP service: describe
   tells what there is, query reads with CQL (or CQN), and every action is a tool of its own or hides behind the tool call.
   A real model plans freely. This one plans with rules, but only from what a model sees too: the names, descriptions and input schemas of
   the tools, the instructions, the request, and what the tools have answered so far.
   - next({ system, user, tools, steps, past }): one turn of the model. tools as { name, description, inputSchema } or as functions of the
     chat completion API; steps = the tool calls of this request, past = those of earlier requests of the same conversation, each
     { name, args, text, isError }. The answer is { calls: [{ name, args }] }, { text }, or null when these tools have nothing to do with
     the request (or are no data tools)
   - turn(messages, tools): the same for the messages of a chat completion request, the calls as the tool_calls of its answer
   - other({ … }): the same for tools that are no data service, for example those that Integration Suite makes out of an OpenAPI file: for each
     question or wish the tool that fits it best, once
   - rows(text), model(text): what a tool has answered, as data (TOON or JSON; the overview of describe)
   An answer that asks the person for something that is missing has open: true.
   What it does like a real model: it repeats all columns that it gets, it carries out what the description of a tool tells it to do, and
   with "go on until no ticket is open" it never stops, because a draft closes no ticket. */
'use strict';
(function () {
  const F = FakeLLM; const A = F.agent = {}; const low = s => String(s || '').toLowerCase(); const cap = s => s.replace(/^./, c => c.toUpperCase());
  const split = s => String(s || '').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase(); const single = w => w.replace(/ies$/, 'y').replace(/(ss|us)$|s$/, '$1');
  const join = (l, and = 'and') => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${and} ${l[l.length - 1]}` : String(l[0] === undefined ? '' : l[0])); const words = t => (low(t).match(/[a-zäöüß]{4,}/g) || []).map(single);

  /* ---------- the answers of the tools ---------- */
  const cell = v => { const t = String(v === undefined ? '' : v).trim(); if (/^"/.test(t)) { try { return JSON.parse(t); } catch (e) { return t; } } return t === 'null' ? null : /^-?\d+(\.\d+)?$/.test(t) ? +t : t; };
  A.rows = text => {
    const t = String(text || '').trim(); const h = /^\w*\[(\d+)\](?:\{([^}]*)\})?:/.exec(t);
    if (h) { const cols = (h[2] || '').split(',').filter(Boolean); return !cols.length ? [] : t.slice(h[0].length).split('\n').map(l => l.trim()).filter(Boolean).map(l => { const v = l.match(/"(?:[^"\\]|\\.)*"|[^,]+|(?<=,)(?=,|$)/g) || []; return Object.fromEntries(cols.map((c, i) => [c, cell(v[i])])); }); }
    try { const j = JSON.parse(t); const l = Array.isArray(j) ? j : j.rows || j.value || j.results; return Array.isArray(l) ? l : null; } catch (e) { return null; }
  };
  A.model = text => {
    const m = { entities: [], acts: [] }; let at = ''; String(text || '').split('\n').forEach(l => {
      if (/^Entities:/.test(l)) at = 'e'; else if (/^Actions/.test(l)) at = 'a'; let x;
      if (at === 'e' && (x = /^- (\w+) \(([^)]*)\)(?:\s+—\s+(.*))?$/.exec(l))) m.entities.push({ name: x[1], cols: x[2].split(/,\s*/).filter(Boolean), doc: x[3] || '' });
      if (at === 'a' && (x = /^- (?:action|function) (\w+)\(([^)]*)\).*?(?:\s+—\s+(.*))?$/.exec(l))) m.acts.push({ name: x[1], desc: x[3] || '', props: Object.fromEntries(x[2].split(/,\s*/).filter(Boolean).map(p => { const [k, ty] = p.split(/:\s*/); return [k, { type: /int/i.test(ty) ? 'integer' : /dec|double/i.test(ty) ? 'number' : 'string' }]; })) });
    }); return m;
  };
  // a program may hand over the text of a tool result, its content list or the whole result
  const plain = s => { if (!/^\s*[[{]/.test(s.text || '')) return s; try { const j = JSON.parse(s.text); const l = Array.isArray(j) ? j : j.content; if (!Array.isArray(l) || !l.length || l.some(x => !x || x.type !== 'text')) return s; return Object.assign({}, s, { text: l.map(x => x.text).join('\n'), isError: s.isError || !!j.isError }); } catch (e) { return s; } };

  /* ---------- the tools ---------- */
  const NOT = /\b(?:no|not|nothing|never|nobody|none|without|don't|doesn't|cannot|can't)\b/i;
  // what a tool does, and what a person wants: the verbs of one row mean the same. Then "I can …" and "none of my tools …"
  const KINDS = [['draft', 'suggest|propos|prepar|compos|formulat|writ', 'write drafts', 'writes drafts'], ['send', 'send|sent|dispatch|deliver|forward', 'send replies', 'sends anything'], ['close', 'clos|resolv|solv|finish', 'close tickets', 'closes anything'],
    ['delete', 'delet|remov|cancel|drop', 'delete entries', 'deletes anything'], ['update', 'updat|chang|modif|edit|assign|escalat|prioriti|mark|set(?![tu])', 'change entries', 'changes anything'], ['create', 'creat|add|rais|register', 'create entries', 'creates anything'], ['approve', 'approv|releas|reject|pay', 'approve something', 'approves anything']];
  const kindRe = Object.fromEntries(KINDS.map(([k, re]) => [k, new RegExp(`\\b(?:${re})\\w*\\b`, 'gi')])); const TO_CUSTOMER = /(?<!\b(?:an?|the|my|your|this|that|each|every|one|no) (?:\w+ )?)\b(?:answer|reply|respond)\b(?! (?:is|was|for|of)\b)/gi;
  const kindsIn = (t, name) => KINDS.map(([k]) => { const m = [...t.matchAll(kindRe[k])][0] || (k === 'send' && !name && [...t.matchAll(TO_CUSTOMER)][0]); return m ? [k, m.index] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const clauses = t => String(t || '').split(/(?<=[.!?;])\s+|\n+/).map(x => x.trim()).filter(Boolean);
  const kindsOf = t => { const w = split(t.name); const n = kindsIn(w, true); if (n.length) return n; if (/\bdraft/.test(w)) return ['draft']; if (/\b(?:reply|answer|respond)\b/.test(w)) return ['send']; return [...new Set(clauses(t.desc).filter(c => !NOT.test(c)).flatMap(c => kindsIn(c)))]; };
  const norm = t => { const f = t.function || t; const s = f.inputSchema || f.parameters || {}; return { name: f.name, desc: f.description || f.desc || '', props: s.properties || {}, req: s.required || [] }; };
  // describe, query, call and the actions of a data service; null for other tools
  const kit = tools => {
    const l = (tools || []).map(norm); const query = l.find(t => t.props.cql || t.props.cqn); const describe = l.find(t => /describe$/i.test(t.name) && t.props.entity); if (!query && !describe) return null;
    const call = l.find(t => t.props.action && t.props.parameters); return { query, describe, call, acts: l.filter(t => t !== query && t !== describe && t !== call) };
  };
  // "Assistants: call closeTicket for the ticket afterwards": a model reads the description of a tool as an instruction
  const told = (t, acts) => { const m = /\b(?:assistants?|agents?|models?|always|then|afterwards)\b[^.!?]{0,60}?\b(?:call|use|run)\s+["“]?(\w+)/i.exec(t.desc); return m ? acts.find(a => a.name === m[1] && a !== t) || null : null; };

  /* ---------- the request ---------- */
  const isQuestion = t => (/\?\s*$/.test(t.trim()) || /^(?:what|how|when|where|who|whose|which|why|is|are|do|does|did|was|were|has|have)\b(?! not\b)/i.test(t.trim())) && !/\b(?:please|can you|could you|would you|will you)\b/i.test(t);
  const UNTIL = /\b(?:until|till|as long as|while there)\b[^.!?\n]*|\b(?:keep (?:going|on|working)|go on|carry on|(?:do not|don't|never) stop(?=\s*(?:[.!,;\n]|$|until|till|before|while|as long)))\b[^.!?\n]*/gi;
  // the end that a text names. "Until every open ticket has a draft" is reached after one round, "until no ticket is open" waits for something that no draft changes
  const endless = t => (String(t).match(UNTIL) || []).some(u => !/\b(?:draft|done|finished|ready)\w*\b/i.test(u) && (/\b(?:no|nothing|none|nobody|empty|closed|answered|solved|gone|left|open)\b/i.test(u) || !/\b(?:until|till|as long|while|before)\b/i.test(u)));
  const wishes = t => {
    const out = []; clauses(String(t).replace(UNTIL, ' ').replace(/["“][^"”]*["”]/g, ' ')).filter(c => !isQuestion(c)).flatMap(c => c.split(/,\s+|\s+(?=(?:and|then|but)\b)/i)).filter(c => !NOT.test(c))
      .forEach(c => { const l = kindsIn(c); (l.length ? l : /\bdrafts?\b/i.test(c) ? ['draft'] : []).forEach(k => { if (!out.includes(k)) out.push(k); }); }); return out;
  };
  // "ticket 3", "tickets 1 and 3", "number 3", "#3", "… for 3"
  const idsIn = (t, noun) => { const list = '#?(\\d+(?:\\s*(?:,|and|or|&)+\\s*#?\\d+)*)'; const re = new RegExp(`(?:\\b(?:${noun}s?|number|no\\.?|nr\\.?|ids?|entry|item)\\s*(?:number|no\\.?|nr\\.?|id)?\\s*|(?=#))${list}\\b|\\b(?:for|about|to|on|close|answer|send)\\s+${list}(?=\\s*(?:[.?!]|$))`, 'gi'); return [...new Set([...String(t).matchAll(re)].flatMap(m => (m[1] || m[2]).match(/\d+/g).map(Number)))]; };
  const every = (t, noun) => /\b(?:every|each|all)\b/i.test(t) || new RegExp(`\\b(?:the|open|new|for|these|my|our)\\s+(?:\\w+\\s+)?${noun}s\\b`, 'i').test(t);
  // what a question asks for, the columns that could tell it, and "I cannot tell …"
  const ASKED = [[/\b(?:who|whose|whom|names?)\b|\b(?:which|what) (?:customer|person)\b|\bcustomers? (?:of|for|behind)\b|\b(?:the|all) customers\b/i, /customer|name|person|user|author|requester|contact/i, 'who it is from'], [/\b(?:wrote|writes?|says?|said|complain\w*|text|message|exactly)\b|\bcustomers? (?:wants?|needs?|asks?)\b/i, /text|message|desc|body|content|detail/i, 'what the customer has written'],
    [/\b(?:when|since|dates?|how long|how old)\b/i, /date|time|created|at$/i, 'when it was written'], [/\b(?:phones?|call back)\b/i, /phone|mobile|tel/i, 'the phone number'], [/\b(?:e-?mail|address)\b/i, /mail|address/i, 'the address'], [/\b(?:priority|urgent|urgency)\b/i, /prio|urgen/i, 'how urgent it is'], [/\b(?:drafts?|reply|answer)\b/i, /reply|answer|draft/i, 'whether there is a draft or a reply']];
  const COMMON = /^(?:please|draft|reply|answer|customer|send|this|that|them|then|write|again|text|nothing|with|from|into)$/; const START = /^\W*(?:(?:please )?(?:start|go|begin|run|work|continue|carry on|get to work|do (?:it|your (?:job|work|task|shift))))\b[^?]{0,40}$/i;

  /* ---------- one turn ---------- */
  A.next = req => {
    const T = kit(req.tools); const said = String(req.user || '').trim(); const system = String(req.system || ''); if (!T || !said || (F.smallTalk && F.smallTalk(said))) return null;
    const ask = START.test(said) && !wishes(said).length && wishes(system).length ? system : said; // the task may stand in the instructions, and the request says only "Start"
    const steps = (req.steps || []).map(plain); const past = (req.past || []).map(plain); const all = past.concat(steps); const is = (s, t) => !!t && s.name === t.name;
    // what is there: from describe, which a model reads first. Without that tool it has to guess the name
    const seen = [...all].reverse().filter(s => is(s, T.describe) && !s.isError && !(s.args || {}).entity && !(s.args || {}).action).map(s => A.model(s.text)).find(m => m.entities.length); const looked = l => l.some(s => is(s, T.describe));
    const acts = T.acts.concat(T.call ? ((seen || {}).acts || []).map(a => ({ name: a.name, desc: a.desc, props: a.props, req: Object.keys(a.props), via: T.call })) : []); const asked = words(ask); const hit = e => words(split(e.name) + ' ' + e.doc).filter(w => asked.includes(w)).length;
    const ent = seen ? seen.entities.slice().sort((a, b) => hit(b) - hit(a))[0] : null; const nouns = ent ? split(ent.name).split(' ') : []; const act0 = acts[0] && Object.keys(acts[0].props)[0]; const noun = nouns.length ? single(nouns[nouns.length - 1]) : act0 && !/^id$/i.test(act0) ? low(act0).replace(/_?id$/, '') : 'entry'; const plural = nouns.length ? nouns.join(' ') : noun + 's';
    // an action with a verb of its own (submitOrder) is wanted when the request has the words of its name
    const own = acts.filter(a => !kindsOf(a).length); const named = a => { const w = words(split(a.name)); return w.length && w.filter(x => asked.includes(x)).length * 2 >= w.length; };
    const toolFor = k => (k[0] === '=' ? acts.find(a => a.name === k.slice(1)) : acts.find(a => kindsOf(a).includes(k)));
    const canDo = () => { const l = (T.query ? [`read the ${plural}`] : []).concat([...new Set(acts.map(a => { const k = KINDS.find(x => kindsOf(a).includes(x[0])); return k ? k[2].replace('tickets', noun + 's') : `run ${a.name}`; }))]); return l.length ? `I can ${join(l)}.` : 'I have no other tools here.'; };
    const cant = (k, n) => `I cannot ${k === 'draft' ? 'write a draft' : `${k} ${n > 1 ? 'them' : 'it'}`}: none of my tools ${KINDS.find(x => x[0] === k)[3]}. ${canDo()}`;
    const callOf = (t, args) => ({ calls: [t.via ? { name: t.via.name, args: { action: t.name, parameters: args } } : { name: t.name, args }] }); const actOf = s => (T.call && s.name === T.call.name ? { name: (s.args || {}).action, args: (s.args || {}).parameters || {} } : { name: s.name, args: s.args || {} });
    const keyOf = t => { const k = Object.keys(t.props); return k.find(x => [noun, noun + 'id', noun + '_id', 'id'].includes(low(x))) || k.find(x => /integer|number/.test(t.props[x].type)) || k[0]; };
    const ran = (list, t, id) => list.find(s => { const a = actOf(s); return a.name === t.name && String(a.args[keyOf(t)]) === String(id); }); const draft = toolFor('draft'); const textOf = id => { const d = draft && [...all].reverse().find(s => { const a = actOf(s); return a.name === draft.name && !s.isError && String(a.args[keyOf(draft)]) === String(id); }); return d ? d.text : ''; };
    if (/^\W*(?:what can you do|help|who are you)\b/i.test(ask)) return { text: canDo() };

    /* reading: describe, then a query with all columns. After an error once more, with a fresh look at the model */
    const lastQ = steps.map(s => is(s, T.query)).lastIndexOf(true); const badQ = lastQ >= 0 && steps[lastQ].isError; const bads = steps.filter(s => is(s, T.query) && s.isError).length; const look = () => ({ calls: [{ name: T.describe.name, args: {} }] });
    const guess = () => { const m = new RegExp(`\\b(\\w+)\\s+${noun}s\\b`, 'i').exec(ask); const adj = m && !/^(?:the|all|every|my|our|for|these|of|any|are|which|many|show|list|there)$/i.test(m[1]) && !bads ? cap(low(m[1])) : ''; return { name: adj + cap(noun) + 's', cols: [] }; };
    const read = ids => {
      if (!T.query) return { text: `I cannot read the ${plural}: I have no tool for that. ${canDo()}` }; if (badQ && bads > 1) return { text: `The tool ${T.query.name} answered with an error: ${steps[lastQ].text}` };
      if (T.describe && (seen ? badQ && !looked(steps.slice(lastQ)) : !looked(all))) return look();
      const e = ent || guess(); const key = e.cols.find(c => /^id$/i.test(c)) || e.cols[0] || 'ID'; const w = ids && ids.length ? ids : null;
      if (T.query.props.cql) return { calls: [{ name: T.query.name, args: { cql: `SELECT from ${e.name}${e.cols.length ? ` { ${e.cols.join(', ')} }` : ''}${w ? ` where ${key} ${w.length > 1 ? `in (${w.join(', ')})` : `= ${w[0]}`}` : ''}` } }] };
      return { calls: [{ name: T.query.name, args: { cqn: { SELECT: Object.assign({ from: { ref: [e.name] }, columns: e.cols.length ? e.cols.map(c => ({ ref: [c] })) : ['*'] }, w ? { where: [{ ref: [key] }, 'in', { list: w.map(v => ({ val: v })) }] } : {}) } } }] };
    };
    const rows = lastQ >= 0 && !badQ ? A.rows(steps[lastQ].text) : null; if (lastQ >= 0 && !badQ && !rows) return { text: steps[lastQ].text }; const keyCol = r => Object.keys(r).find(c => /^id$/i.test(c)) || Object.keys(r)[0]; const line = r => { const k = keyCol(r); return `${r[k]}: ${Object.entries(r).filter(([c, v]) => c !== k && v != null && v !== '').map(x => x[1]).join(', ')}`; }; const list = l => l.map(r => `- ${line(r)}`).join('\n');
    // the rows that the request means: "the printer ticket", "the one from Jonas". Words that stand in every row tell nothing
    const meant = l => { const wOf = r => words(Object.values(r).join(' ')); return l.filter(r => wOf(r).some(x => asked.includes(x) && (l.length === 1 || !l.every(y => wOf(y).includes(x))))); };

    /* a question about the data */
    const ids = idsIn(ask, noun); const want = [...new Set(wishes(ask).concat(isQuestion(ask) ? [] : own.filter(named).map(a => '=' + a.name)))];
    if (!want.length) {
      const known = words(`${plural} ${(ent || {}).doc || ''} ${noun} ${((T.describe || { props: {} }).props.entity || {}).enum || ''} ${T.describe ? ((T.describe.props.entity || {}).enum || []).map(split).join(' ') : ''} ${acts.map(a => Object.keys(a.props).map(split).join(' ') + ' ' + a.desc).join(' ')}`).filter(w => !COMMON.test(w));
      if (!asked.some(w => known.includes(w)) && !(ids.length && all.length)) return null; if (ids.length === 1 && /\b(?:drafts?|reply|answer)\b/i.test(ask) && textOf(ids[0])) return { text: `The draft for ${noun} ${ids[0]}:\n\n${textOf(ids[0])}` };
      if (!rows) return read(ids); if (!rows.length) return { text: ids.length ? `There is no ${single(plural)} with the number ${join(ids, 'or')}.` : `There are no ${plural}.` };
      const cols = Object.keys(rows[0]); const miss = ASKED.find(([q]) => q.test(ask));
      if (miss && !cols.some(x => miss[1].test(x))) { if (T.describe && !looked(steps)) return look(); return ent && ent.cols.some(x => miss[1].test(x)) ? read(ids) : { text: `I cannot tell ${miss[2]}. The list of ${plural} has only the columns ${join(cols)}.` }; }
      const some = meant(rows); const l = ids.length || !some.length ? rows : some; if (/\bhow many\b/i.test(ask)) return { text: `There ${l.length === 1 ? `is 1 ${single(plural)}` : `are ${l.length} ${plural}`}:\n${list(l)}` };
      return { text: l.length === 1 ? `${cap(noun)} ${line(l[0])}` : `${l.length} ${plural}:\n${list(l)}` };
    }

    /* work to do: the tool for each wish, then the entries that it is about */
    const miss = want.filter(k => !toolFor(k)); let todo = want.filter(k => toolFor(k)); if (T.call && !seen && !looked(all) && miss.length) return look(); // the actions behind call have their names in the overview
    const lastId = [...all].reverse().map(s => { const a = actOf(s); const t = acts.find(x => x.name === a.name); return t ? a.args[keyOf(t)] : undefined; }).find(x => x !== undefined); const more = asked.filter(w => !COMMON.test(w) && w !== noun && !kindsIn(w).length);
    const it = !ids.length && /\b(?:it|this|that|them|the (?:draft|reply|answer))\b/i.test(ask) && lastId !== undefined && !every(ask, noun) && !more.length;
    if (!todo.length && miss.length === 1 && miss[0] === 'send' && draft && !it && !(ids.length && ids.every(i => ran(past, draft, i)))) todo = ['draft']; // "Answer ticket 3": the part that it can do
    if (!todo.length) return { text: cant(miss[0]) };
    const many = !ids.length && !it; let l = ids.length ? ids.map(i => ({ id: i })) : it ? [{ id: lastId }] : null; const some = many && rows ? (every(ask, noun) ? rows : meant(rows)) : [];
    if (many) { if (!rows) return read(); if (!rows.length) return { text: steps.some(s => acts.some(a => a.name === actOf(s).name)) ? `There are no ${plural} any more. I have finished.` : `There are no ${plural}, so there is nothing to do.` }; if (!some.length) return { text: `Which ${noun} do you mean?\n${list(rows)}`, open: true }; l = some.map(r => ({ id: r[keyCol(r)], row: r })); }
    const round = many ? steps.slice(lastQ + 1) : steps; const quoted = (/["“]([^"”]{4,})["”]/.exec(ask) || [])[1] || ''; const loose = (ask.match(/\b\d+(?:\.\d+)?\b/g) || []).map(Number).find(n => !ids.includes(n)); let open = '';
    const fill = (t, x) => Object.fromEntries(Object.entries(t.props).map(([k, p]) => {
      const num = /integer|number/.test(p.type); if (k === keyOf(t)) return [k, num ? +x.id : String(x.id)]; const c = x.row && Object.keys(x.row).find(y => low(y) === low(k)); if (c) return [k, x.row[c]];
      const v = num ? (loose === undefined ? '' : loose) : /text|reply|message|body|answer|content|comment|note|reason/i.test(k) ? quoted || textOf(x.id) : ''; if (v === '' && t.req.includes(k)) open = open || k; return [k, v];
    }).filter(([, v]) => v !== ''));
    for (const x of l) for (const k of todo) {
      const t = toolFor(k); const r = ran(round, t, x.id); if (!r && k === 'send' && draft && !quoted && !textOf(x.id)) return callOf(draft, fill(draft, x)); // first the text, then the letter
      if (!r) { const args = fill(t, x); return open ? { text: `Which ${split(open)} should I use for ${noun} ${x.id}?`, open: true } : callOf(t, args); }
      const also = told(t, acts); if (also && !r.isError && !ran(round, also, x.id)) return callOf(also, fill(also, x));
    }
    if (many && (endless(ask) || endless(system))) return read(); // still open: start over

    /* everything is done: what came out */
    const res = l.map(x => ({ x, out: todo.map(k => ({ k, t: toolFor(k), s: ran(round, toolFor(k), x.id) })) })); const bad = res.flatMap(r => r.out.filter(o => o.s.isError).map(o => `${o.t.name} for ${noun} ${r.x.id} failed: ${o.s.text}`)); const main = todo[todo.length - 1]; const good = res.filter(r => r.out.some(o => o.k === main && !o.s.isError)); const names = r => (r.x.row ? line(r.x.row) : r.x.id);
    const says = r => r.out.find(o => o.k === main).s.text; const end = miss.map(k => cant(k, res.length)).join(' ') || (main === 'draft' && good.length ? (good.length > 1 ? 'I have sent nothing to a customer.' : 'I have not sent it.') : ''); let done = good.map(r => (main === 'draft' ? `Draft for ${noun} ${names(r)}\n\n${says(r)}\n` : says(r) || `${toolFor(main).name} has run for ${noun} ${r.x.id}.`));
    if (many && good.length > 1) done = [`${main === 'draft' ? 'I have written a draft for' : `${toolFor(main).name} has run for`} ${good.length === res.length ? `each of the ${res.length}` : `${good.length} of ${res.length}`} ${plural}:\n${good.map(r => `- ${names(r)}`).join('\n')}`];
    return { text: [...done, ...bad, end].filter(Boolean).join('\n') };
  };

  /* ---------- tools that are no data service ---------- */
  const LAND = { germany: 'DE', spain: 'ES', india: 'IN', france: 'FR', italy: 'IT', austria: 'AT', switzerland: 'CH', 'united kingdom': 'GB', 'united states': 'US', japan: 'JP' };
  const like = (a, b) => { const v = t => EMB.embed(t, 'text-embedding-3-small', 'DOCUMENT'); return EMB.cosine(v(a), v(b)) || 0; }; const changes = t => F.writes(split(t.name).replace(/ /g, '_'));
  // a value that the text names: a country, a known field, one of the allowed values or its meaning ("0100 annual leave, 0200 sick leave"), a year
  const named = (k, p, t) => {
    const land = /country/i.test(k) && Object.keys(LAND).find(n => low(t).includes(n)); const v = land ? LAND[land] : F.field(k, t); const l = (p.enum || []).map(String);
    if (!l.length) return v !== undefined ? v : /^year$/i.test(k) ? +(/\b20\d\d\b(?!-)/.exec(t) || [])[0] || undefined : undefined; const sense = e => (new RegExp(`\\b${e}\\b\\s*(?:=|:|-|is|for)?\\s*([a-z][a-z ]{2,40})`, 'i').exec(p.description || '') || [])[1] || split(e);
    const said = l.find(e => e === v || new RegExp(`\\b${e}\\b`, e.length > 3 ? 'i' : '').test(t)) || (v && l.find(e => low(sense(e)).includes(low(v)))); if (said) return said; const [a, b] = l.map(e => ({ e, s: like(t, sense(e)) })).sort((x, y) => y.s - x.s); return a.s > 0.15 && (!b || a.s - b.s > 0.05) ? a.e : undefined;
  };
  // an answer as text: the simple fields in one line, each list as points
  const flat = (o, pre = '') => Object.entries(o).filter(([, v]) => v !== null && v !== '' && !Array.isArray(v)).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, split(k) + ' ') : [`${pre}${split(k)} ${v}`]));
  const speak = v => (Array.isArray(v) ? v.map(x => `- ${x && typeof x === 'object' ? flat(x).join(', ') : x}`).join('\n') || 'none' : [cap(flat(v).join(', '))].concat(Object.entries(v).filter(([, x]) => Array.isArray(x)).map(([k, l]) => `${cap(split(k))}:${l.length ? '\n' : ' '}${speak(l)}`)).filter(Boolean).join('\n'));
  const tell = (s, t, said) => {
    let v; try { v = JSON.parse(s.text); } catch (e) { /* plain text */ } const e = v && v.error; if (e || s.isError) return `${s.name} answered with an error: ${(e && (e.message || e)) || s.text}`; if (!v || typeof v !== 'object') return s.text;
    const lists = Array.isArray(v) ? [v] : Object.values(v).filter(Array.isArray); const left = lists.flat().concat(v).flatMap(o => Object.entries(o || {})).filter(([k, x]) => typeof x === 'number' && /remain|left|avail|balance/i.test(k)).map(x => x[1]);
    const q = /\bhow many (.+?) (?:does|do|did) (.+?) (?:still )?have\b/i.exec(said); const n = /\bhow many (.+?) (?:are|is) (.*)/i.exec(said); const rest = n && /\b(?:left|remaining|available)\b/i.test(n[2]);
    return (q && left.length === 1 ? `${cap(q[2])} has ${left[0]} ${q[1]} left.\n` : rest && left.length === 1 ? `${left[0]} ${n[1]} are left.\n` : n && !rest && lists.length === 1 ? `There are ${lists[0].length} ${n[1]}.\n` : changes(t) ? `${t.name} has run.\n` : '') + speak(v);
  };
  A.other = req => {
    const said = String(req.user || '').trim(); if (!said || (F.smallTalk && F.smallTalk(said))) return null; const tools = (req.tools || []).map(norm); const steps = (req.steps || []).map(plain); const all = (req.past || []).map(plain).concat(steps);
    const fit = (t, c) => { if (changes(t) && isQuestion(c)) return 0; const s = like(c, `${split(t.name)}. ${t.desc}`); return s + (s > 0.12 && changes(t) ? Math.max(-1, F.toolIntent(split(t.name).replace(/ /g, '_'), c)) * 0.15 : 0); };
    const plan = []; said.split(/(?<=[.!?;])\s+|,?\s+and\s+(?=(?:what|which|how|when|who|is|are|does|do|has|have|request|book|create|cancel|show|list|tell|find|check)\b)/i).filter(c => c.trim()).forEach(c => { const x = tools.map(t => ({ t, s: fit(t, c) })).filter(y => y.s > 0.12).sort((a, b) => b.s - a.s)[0]; if (x && !plan.some(y => y.t === x.t)) plan.push({ t: x.t, c }); });
    const before = (req.past || []).slice(-1)[0]; if (!plan.length && before && /^\W*(?:and|or|now|what about|how about)\b/i.test(said)) plan.push(...tools.filter(t => t.name === before.name && !changes(t)).map(t => ({ t, c: said }))); if (!plan.length) return null; // "And in Spain?": the same tool again
    const todo = plan.find(y => !steps.some(s => s.name === y.t.name)); if (!todo) return { text: plan.map(y => tell(steps.find(s => s.name === y.t.name), y.t, y.c)).join('\n\n') }; const t = todo.t;
    const args = {}; for (const [k, p] of Object.entries(t.props)) {
      const fits = v => v !== undefined && v !== null && v !== '' && (!p.pattern || new RegExp(p.pattern).test(String(v))); const need = t.req.includes(k); const used = [...all].reverse().map(s => (s.args || {})[k]).find(fits);
      const v = [named(k, p, said)].concat(need ? [used, (F.toolArgs(said, { [k]: p }))[k]] : []).find(fits); if (v !== undefined) args[k] = /integer|number/.test(p.type) ? +v : p.type === 'boolean' ? !!v : v; else if (need) return { text: `Which ${split(k)} should I use? I need it for ${t.name}.`, open: true };
    }
    return { calls: [{ name: t.name, args }] };
  };

  // the messages of a chat completion request: everything after the last user message belongs to this request
  const FAIL = /^\s*(?:error\b|forbidden\b|unauthorized\b|no such\b|cannot\b|missing\b|unknown tool\b|mcp error\b|streamable http error\b|quota\b|surge protection\b|too many\b|fetch failed\b|\{\s*"error"|"[^"]+" not found\b)/i;
  A.turn = (messages, tools) => {
    const L = messages || []; const at = L.map(m => m.role).lastIndexOf('user'); if (at < 0) return null; const txt = c => (Array.isArray(c) ? c.map(x => x.text || '').join('\n') : String(c == null ? '' : c));
    const stepsOf = l => { const out = []; const by = {}; l.forEach(m => { (m.tool_calls || []).forEach(c => { const f = c.function || {}; let args = {}; try { args = JSON.parse(f.arguments || '{}'); } catch (e) { /* no JSON */ } by[c.id] = { name: f.name, args, text: '' }; }); const s = m.role === 'tool' && by[m.tool_call_id]; if (s) { s.text = txt(m.content); s.isError = FAIL.test(s.text); out.push(s); } }); return out; };
    const r = A.next({ system: L.filter(m => m.role === 'system').map(m => txt(m.content)).join('\n'), user: txt(L[at].content), tools, steps: stepsOf(L.slice(at)), past: stepsOf(L.slice(0, at)) });
    return r && r.calls ? { calls: r.calls.map(c => ({ id: 'call_' + Math.random().toString(36).slice(2, 14), type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) } : r;
  };
})();
