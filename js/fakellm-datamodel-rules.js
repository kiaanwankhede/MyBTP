/* Rules for the service of a data model (js/fakellm-datamodel-chat.js): who may do what.
   "Make it read-only", "Only managers may approve", "Only admins may delete orders", "Employees may only see their own requests",
   "Hide the salary", "Who may do what?". The rules are a part of the state of the chat, so the service file always shows all of them.
   F.dm.rules(st, message) gives { text, state }, or null when the message says nothing about rights.
   Facts: CAP documentation, "Authorization" (@requires, @restrict, @readonly, actions) and "Authentication" (mocked users). */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.dm || !FakeLLM.dm.middle) return;
  const F = FakeLLM;
  const { words, one, cap, and, code, nsOf, called, people, nameOf, middle, isKid, ent, find, clean, plain, a } = F.dm;
  const single = x => one(words(x.e)), bold = l => and(l.map(v => `**${v}**`)), ticks = l => and(l.map(v => `\`${v}\``));

  /* ---------- the rules so far: for each entity who may do what, its actions, its read-only and its hidden fields ---------- */
  const EVENTS = ['READ', 'CREATE', 'UPDATE', 'DELETE'], WRITE = ['CREATE', 'UPDATE', 'DELETE'], SAY = { READ: 'read', CREATE: 'create', UPDATE: 'change', DELETE: 'delete' };
  // a right: { to: 'Manager' or '' for everybody who is signed in, of: '' all records, 'own' or 'team' }
  const anyone = () => [{ to: '', of: '' }], svcOf = st => st.svc || { need: 'authenticated-user', of: {}, more: [], told: false };
  const rule = (svc, x) => ({ may: Object.fromEntries(EVENTS.map(v => [v, anyone()])), acts: [], lock: [], hide: [], gone: false, fill: '', pub: false, ...(svc.of[x.e] || {}) });
  // an entity is public only as long as everybody may read all of it
  const put = (svc, x, patch) => { const r = { ...rule(svc, x), ...patch }; return { ...svc, of: { ...svc.of, [x.e]: { ...r, pub: r.pub && r.may.READ.some(g => !g.to && !g.of) } } }; };
  const top = model => model.filter(x => !isKid(model, x)), parent = (model, x) => model.find(y => y.f.some(f => f.kids === x.e)) || x;
  // the entity that stands for the whole service: not a table that only links two others
  const face = model => { const x = middle(model); return x.f.some(f => !f.to && !f.kids) ? x : [...top(model)].sort((v, w) => w.f.length - v.f.length)[0] || x; };
  const free = l => l.length === 1 && !l[0].to && !l[0].of && !l[0].on, isOpen = r => EVENTS.every(v => free(r.may[v])), isRead = r => free(r.may.READ) && WRITE.every(v => !r.may[v].length);

  // "their own requests": the person in the record is the one who is signed in
  const mailed = model => { const p = people(model); return p && p.f.some(f => f.n === 'email') ? p : null; };
  const link = (model, x, role) => { const p = mailed(model), l = p ? x.f.filter(f => f.to === p.e) : []; return l.find(f => role && words(f.n) === words(role)) || l[0]; };
  const whose = (model, x, g) => { const p = mailed(model), f = link(model, x, g.as || g.to), boss = g.of === 'team' ? 'manager.' : ''; return x === p ? `${boss}email = $user` : f ? `${f.n}.${boss}email = $user` : 'createdBy = $user'; };

  // the rights grouped by person: [{ to, of, ev: ['READ', 'approve'] }]. Who decides about the records of others must also see them
  const groups = r => {
    const out = [], add = (g, v) => { let h = out.find(o => o.to === g.to && o.of === g.of && (o.on || '') === (g.on || '')); if (!h) out.push(h = { ...g, ev: [] }); h.ev.push(v); };
    EVENTS.forEach(v => r.may[v].forEach(g => add(g, v))); r.acts.forEach(c => add({ to: c.to || '', of: c.of || '' }, c.n));
    if (!r.may.READ.some(g => !g.to && !g.of)) out.filter(g => g.to && !g.ev.includes('READ') && !out.some(o => o.to === g.to && !o.of && o.ev.includes('READ'))).forEach(g => g.ev.unshift('READ'));
    return out.sort((a, b) => !!a.to - !!b.to);
  };
  const granted = (g, r) => {
    const acts = r.acts.map(c => c.n), all = EVENTS.every(v => g.ev.includes(v)); if (g.to && all && acts.every(n => g.ev.includes(n))) return "'*'";
    const l = WRITE.every(v => g.ev.includes(v)) ? [...(g.ev.includes('READ') ? ['READ'] : []), 'WRITE', ...g.ev.filter(v => acts.includes(v))] : g.ev; return l.length > 1 ? `[${l.map(v => `'${v}'`).join(', ')}]` : `'${l[0]}'`;
  };

  /* ---------- the files ---------- */
  const lineOf = (st, svc, x, w) => {
    const r = rule(svc, x), bare = (isOpen(r) || isRead(r)) && !r.acts.some(c => c.of), has = n => x.f.some(f => f.n === n), hide = r.hide.filter(has);
    // a service that every visitor may call (any): only the public entities stay open
    const shut = svc.need === 'any' && !r.pub, restrict = bare ? (shut ? " @(requires: 'authenticated-user')" : '') : ` @(restrict: [\n${groups(r).map(g => `    { grant: ${granted(g, r)}${g.to || shut ? `, to: '${g.to || 'authenticated-user'}'` : ''}${g.of || g.on ? `, where: (${[g.of && whose(st.model, x, g), g.on].filter(Boolean).join(' and ')})` : ''} }`).join(',\n')}\n  ])`;
    const acts = r.acts.length ? ` actions {\n${r.acts.map(c => `    ${bare && c.to ? `@(requires: '${c.to}') ` : ''}action ${c.n}(${c.p ? `${c.p.n} : ${c.p.t}` : ''});`).join('\n')}\n  }` : '';
    return `  ${isRead(r) && bare ? '@readonly ' : ''}entity ${bare ? x.e.padEnd(w) : x.e}${restrict} as projection on my.${x.e}${hide.length ? ` excluding { ${hide.join(', ')} }` : ''}${acts};`;
  };
  // the entities of the service: parts of a composition come with their parent, unless they have rules of their own
  const exposed = (st, svc) => st.model.filter(x => !rule(svc, x).gone && (!isKid(st.model, x) || svc.of[x.e]));
  const serviceOf = st => {
    const svc = svcOf(st), ns = nsOf(st.a), name = `${cap(ns)}Service`, l = exposed(st, svc), all = l.length > 1 && l.every(x => isRead(rule(svc, x)) && !rule(svc, x).acts.length), w = Math.max(...l.map(x => x.e.length));
    const locks = l.map(x => ({ x, names: [...new Set([rule(svc, x).fill, ...rule(svc, x).lock])].filter(n => x.f.some(f => f.n === n) && !rule(svc, x).hide.includes(n)) })).filter(o => o.names.length);
    // a field that the service fills itself: CAP checks @mandatory before the handler runs
    const filled = (x, n) => (rule(svc, x).fill === n && x.f.some(f => f.n === n && f.must) ? ' @mandatory: false' : '');
    const more = svc.more.filter(o => st.model.some(x => x.e === o.e)).map(o => `\n\n@requires: '${o.to}'\nservice ${o.to}Service {\n  entity ${o.e} as projection on my.${o.e};\n}`).join('');
    return `// srv/${ns}-service.cds\nusing { my.${ns} as my } from '../db/schema';\n\n@requires: '${svc.need}'\nservice ${name} {\n${l.map(x => lineOf(st, svc, x, all ? w : l.some(y => isRead(rule(svc, y))) ? 0 : w)).join('\n')}\n}${locks.map(({ x, names }) => `\n\nannotate ${name}.${x.e} with {\n${names.map(n => `  ${n} @readonly${filled(x, n)};`).join('\n')}\n};`).join('')}${more}`;
  };
  // what an action does: it moves the status one step, or fills the date
  const DOES = [[/^(?:approve|accept)$/, /^approved$/], [/^(?:reject|decline|refuse)$/, /^rejected$/], [/^(?:submit|send)$/, /^(?:submitted|sent)$/], [/^cancel$/, /^cancelled$/], [/^close$/, /^closed$/], [/^(?:pay|settle)$/, /^paid$/], [/^(?:solve|resolve|fix)$/, /^solved$/], [/^(?:ship|deliver)$/, /^(?:shipped|delivered)$/], [/^(?:finish|complete)$/, /^(?:done|closed|solved)$/], [/^(?:start|begin)$/, /^(?:running|inProgress)$/], [/^(?:check ?in)$/, /^checkedIn$/], [/^(?:check ?out)$/, /^checkedOut$/], [/^(?:hire)$/, /^hired$/], [/^(?:publish)$/, /^published$/]];
  // the status before the step. Nobody cancels what is over: "attended", "shipped"
  const OVER = /^(?:attended|done|checkedIn|checkedOut|shipped|paid|hired|delivered|closed|approved|won|solved)$/;
  const before = (l, to) => { if (/^(?:approved|rejected)$/.test(to) && l.includes('submitted')) return 'submitted'; const s = l.slice(0, l.indexOf(to)), o = s.filter(v => !OVER.test(v)); return /^(?:cancelled|rejected)$/.test(to) && o.length ? (o.length > 1 ? o : o[0]) : s[s.length - 1] || l[0]; };
  const either = l => ticks([].concat(l)).replace(/ and /, ' or ');
  const planned = (model, verb, x0) => {
    const n = F.camel(verb), goal = (DOES.find(([r]) => r.test(words(n))) || [])[1], near = x0 ? model.filter(x => x.f.some(f => f.to === x0.e)) : [...top(model), ...model.filter(x => isKid(model, x))], l = x0 ? [x0] : near;
    const step = xs => goal && xs.flatMap(x => x.f.filter(f => f.list).map(f => ({ x, f: f.n, l: f.list, to: f.list.find(q => goal.test(q)) }))).find(q => q.to), s = step(l) || step(near), d = !s && l.flatMap(x => x.f.filter(f => /^Date$/.test(f.t || '') && words(f.n).split(' ')[0].startsWith(n.replace(/e$/, ''))).map(f => ({ x, f: f.n })))[0];
    return { n, x: (s || d || { x: x0 || middle(model) }).x, set: s ? { f: s.f, to: s.to, from: before(s.l, s.to) } : null, day: d ? d.f : '' };
  };
  const bodyOf = (x, c) => {
    const it = single(x); if (c.p) return `await UPDATE(${x.e}).set({ ${c.p.n}: req.data.${c.p.n} }).where({ ID });`;
    if (c.set && Array.isArray(c.set.from)) return `const done = await UPDATE(${x.e}).set({ ${c.set.f}: '${c.set.to}' }).where({ ID, ${c.set.f}: { in: [${c.set.from.map(v => `'${v}'`).join(', ')}] } });\n      if (!done) return req.reject(409, 'The ${it} cannot be ${words(c.set.to)} any more');`;
    if (c.set) return `const done = await UPDATE(${x.e}).set({ ${c.set.f}: '${c.set.to}' }).where({ ID, ${c.set.f}: '${c.set.from}' });\n      if (!done) return req.reject(409, 'The ${it} is not in the status "${words(c.set.from)}"');`;
    if (c.day) return `const today = new Date().toISOString().slice(0, 10);\n      const done = await UPDATE(${x.e}).set({ ${c.day}: today }).where({ ID, ${c.day}: null });\n      if (!done) return req.reject(409, 'The ${it} has a date already');`;
    return `const ${F.camel(it)} = await SELECT.one.from(${x.e}).where({ ID });\n      if (!${F.camel(it)}) return req.reject(404, 'There is no such ${it}');\n      // what "${words(c.n)}" means for your application`;
  };
  const handlerOf = st => {
    const svc = svcOf(st), limits = F.dm.countsOf ? F.dm.countsOf(st) : [], l = exposed(st, svc).filter(x => rule(svc, x).acts.length || rule(svc, x).fill || limits.some(c => c.e === x.e)); if (!l.length) return ''; const p = people(st.model), fills = l.filter(x => rule(svc, x).fill), names = [...new Set([...l.map(x => x.e), ...(fills.length ? [p.e] : [])])];
    return `const cds = require('@sap/cds');\n\nmodule.exports = class ${cap(nsOf(st.a))}Service extends cds.ApplicationService {\n  init() {\n    const { ${names.join(', ')} } = this.entities;\n\n${fills.map(x => `    this.before('CREATE', ${x.e}, async req => {\n      const me = await SELECT.one.from(${p.e}).where({ email: req.user.id });\n      if (!me) return req.reject(403, 'You are not in the list of ${words(p.e)}');\n      req.data.${rule(svc, x).fill}_ID = me.ID;\n    });\n\n`).join('')}${limits.map(c => `    this.before(['CREATE', 'UPDATE'], ${c.e}, req => {\n      const { ${c.f} } = req.data;\n      if (${c.f} && ${c.f}.length ${c.top ? '>' : '<'} ${c.v}) req.error(400, '${c.msg}', '${c.f}');\n    });\n\n`).join('')}${l.flatMap(x => rule(svc, x).acts.map(c => `    this.on('${c.n}', ${x.e}, async req => {\n      const [{ ID }] = req.params;\n      ${bodyOf(x, c)}\n    });\n\n`)).join('')}    return super.init();\n  }\n};`;
  };

  /* ---------- the texts ---------- */
  const signedIn = (svc, r) => (svc.need === 'any' ? (r && r.pub ? 'everybody, also without a login' : 'everybody signed in') : svc.need === 'authenticated-user' ? 'everybody signed in' : `\`${svc.need}\``);
  const cell = l => (!l.length ? '' : l.some(g => !g.of && !g.on) ? 'yes' : l.every(g => g.on) ? l.map(g => `${g.of ? 'their own, ' : ''}${g.on.replace(/\w+ (!?=) '(\w+)'/g, (z, o, v) => (o === '=' ? `only "${words(v)}"` : `not "${words(v)}"`)).replace(/ and /g, ', ')}`).join(', ') : l.some(g => g.of === 'team') ? (l.some(g => g.of === 'own') ? 'their own and their team' : 'only their team') : 'only their own');
  // one row for each thing that can be done, one column for each kind of user
  const matrix = (st, svc, x) => {
    const r = rule(svc, x), g = groups(r), cols = [...new Set(['', ...g.map(o => o.to)])], rows = [...EVENTS.map(v => [SAY[v], v]), ...r.acts.map(c => [words(c.n), c.n])]; const right = (to, v) => g.filter(o => (o.to === to || !o.to) && o.ev.includes(v));
    return `| ${x.e} | ${cols.map(to => (to ? `\`${to}\`` : signedIn(svc, r))).join(' | ')} |\n|${'---|'.repeat(cols.length + 1)}\n${rows.map(([say, v]) => `| ${say} | ${cols.map(to => cell(right(to, v))).join(' | ')} |`).join('\n')}`;
  };
  const roles = svc => [...new Set([...Object.values(svc.of).flatMap(r => groups(r).map(g => g.to)), ...svc.more.map(o => o.to), ...(/^(?:any|authenticated-user)$/.test(svc.need) ? [] : [svc.need])])].filter(Boolean);
  // two test users, one with every role and one without. Where a rule compares the e-mail address they are the first two people of the sample data
  const usersOf = (st, svc = svcOf(st)) => {
    const l = roles(svc), p = /email = \$user/.test(serviceOf({ ...st, svc })) ? mailed(st.model) : null;
    return p ? F.dm.records(st.model, 3)[p.e].slice(0, 2).map((row, i) => ({ id: row.email, say: cap(row.email.split(/[.@]/)[0]), roles: i ? [] : l, row })) : [{ id: 'mei', say: 'Mei', roles: l }, { id: 'jonas', say: 'Jonas', roles: [] }];
  };
  const usersJson = l => code('json', `"cds": {\n  "requires": {\n    "auth": {\n      "kind": "mocked",\n      "users": {\n${l.map(u => `        "${u.id}": { "roles": [${u.roles.map(r => `"${r}"`).join(', ')}] }`).join(',\n')}\n      }\n    }\n  }\n}`);
  const toldOf = l => l.map(u => `${u.id}:${u.roles.join()}`).join('|');
  // how a user gets the role: said once in a chat, then only the test users when they change
  const howRoles = (st, svc) => {
    const l = roles(svc), users = l.length ? usersOf(st, svc) : [], mail = users[0] && users[0].row; if (!l.length || svc.told === toldOf(users)) return ''; const same = mail ? ' `$user` is the name of the signed-in user, so the test users are called like the e-mail addresses in the data.' : '';
    if (svc.told) return `The test users in \`package.json\` now:${svc.told.split(':')[0] === users[0].id ? '' : same}\n\n${usersJson(users)}`;
    return `**How somebody gets the role.** ${l.length > 1 ? `${ticks(l)} are names` : `\`${l[0]}\` is a name`} that you choose. \`cds add xsuaa\` writes ${l.length > 1 ? 'them' : 'it'} into \`xs-security.json\`, and after the deployment an administrator assigns ${l.length > 1 ? 'them' : 'it'} to the users with a role collection. For tests on your own computer name two users in \`package.json\`:\n\n${usersJson(users)}\n\nThen send the same request as each of them, the password stays empty.${same} Say "How do I test that?", and I write the requests.`;
  };
  // a condition with createdBy needs the aspect `managed` at its entity
  const logged = (model, svc) => model.map(y => (!y.log && EVENTS.some(v => rule(svc, y).may[v].some(g => (g.of === 'own' || g.of === 'team') && whose(model, y, g).startsWith('createdBy'))) ? { ...y, log: true } : y));
  // lead, the service file, the handler when there are new actions, the table, the hints
  const reply = (st, svc, lead, x, notes = [], acts = false) => {
    const hit = Object.keys(svc.of).filter(e => svc.of[e] !== svcOf(st).of[e]), now = { ...st, model: logged(st.model, svc), svc, last: { k: 'rule', e: x ? x.e : hit.find(e => e === face(st.model).e) || hit[0] || '' } }, how = howRoles(st, svc), file = `srv/${nsOf(st.a)}-service.js`, r = x && rule(svc, x), table = x && !isOpen(r) && !(isRead(r) && !r.acts.length) || (x && r.acts.some(c => c.to)) ? matrix(st, svc, x) : '';
    return { text: [lead, code('cds', serviceOf(now)), acts && handlerOf(now) ? `${rule(svc, x).acts.length ? `The logic of the ${rule(svc, x).acts.length > 1 ? 'actions stands' : 'action stands'}` : 'The rest is a few lines of code'} in \`${file}\`, with the same name as the service file:\n\n${code('javascript', handlerOf(now))}` : '', table ? `Who may do what:\n\n${table}` : '', notes.filter(Boolean).map(n => (notes.filter(Boolean).length > 1 ? `- ${n}` : n)).join('\n'), how].filter(Boolean).join('\n\n'), state: { ...now, svc: { ...svc, told: how ? toldOf(usersOf(st, svc)) : svc.told } } };
  };

  /* ---------- what a sentence says ---------- */
  const EVERY = /^(?:every(?:body|one)|any(?:body|one)|all|people|persons?|others|(?:(?:the|all|all the|every|any|normal|other|all other|simple|signed[- ]in) )*users?|(?:everybody|everyone|anybody|anyone|somebody|someone) else|the (?:others|rest)|all others)$/, NOBODY = /^(?:nobody|no ?one|no users?|none)$/;
  // the name of a role, '' for everybody, null when the word is no kind of person
  const roleOf = (model, s) => {
    const t = s.toLowerCase().replace(/["'`]/g, '').trim(); if (EVERY.test(t)) return ''; const w = one(plain(t).replace(/^(?:people|users?|persons?|colleagues|somebody|someone|those) (?:with|in|from|of|who have) (?:the |an? )?(?:role )?/, '').replace(/ (?:role|roles|department|team|people|users?|colleagues)$/, '')); if (!/^[a-z][a-z-]*(?: [a-z-]+){0,2}$/.test(w)) return null;
    if (/^(?:only|just|solely)\b/.test(w)) return null; if (/^(?:it|this|that|these|those|i|we|you|they|he|she|service|model|field|column|entity|table|data|record|value|status|state|price|app|api|user interface|system|database|there|what|which|who|how|when|why|if|please|one|two|three)$/.test(w) || (/ing$/.test(w) && !/ (?:department|team|people|staff|colleagues)$/.test(t))) return null; const x = ent(model, w); if (x && !F.dm.kit.PERSONS(x)) return null; if (find(model, w).some(h => !h.f.to)) return null;
    return /^(?:admin|administrator|system admin(?:istrator)?)$/.test(w) ? 'Admin' : /^(?:boss|supervisor|line manager|superior)$/.test(w) ? 'Manager' : /^(?:hr|it|qa)$/.test(w) ? w.toUpperCase() : cap(F.camel(w));
  };
  const VERBS = [[/^(?:see|read|view|look at|display|access|list|search)$/, ['READ']], [/^(?:create|add|enter|insert)$/, ['CREATE']], [/^(?:edit|update|modify|correct)$/, ['UPDATE']], [/^(?:change|write|maintain|manage|touch|alter|work with)$/, WRITE], [/^(?:delete|remove)$/, ['DELETE']], [/^do$/, EVENTS]];
  // "approve" is an action, "lend" creates a loan, "delete" is one of the four events
  const verbOf = (model, w) => {
    const e = VERBS.find(([r]) => r.test(w)); if (e) return { w, ev: e[1] }; if (DOES.some(([r]) => r.test(w))) return { w, act: w };
    const v = F.dm.kit.VERB[w] && model.filter(x => x.f.some(f => f.to)).find(x => new RegExp(`\\b(?:${F.dm.kit.VERB[w]})`).test(single(x))); return v ? { w, ev: ['CREATE'], make: v } : null;
  };
  // "deleted", "approving", "approval" → the verb
  const FORMS = { seen: 'see', written: 'write', read: 'read', paid: 'pay', lent: 'lend', sent: 'send', done: 'do', approval: 'approve', deletion: 'delete', creation: 'create', changes: 'change', access: 'access', rejection: 'reject', cancellation: 'cancel', submission: 'submit', publication: 'publish', 'checked in': 'check in', 'checked out': 'check out' };
  const baseOf = (model, w) => { if (FORMS[w]) return FORMS[w]; const s = w.replace(/(?:ed|ing)$/, ''); return s === w ? '' : [s, `${s}e`, s.replace(/(.)\1$/, '$1'), s.replace(/i$/, 'y')].find(v => verbOf(model, v)) || ''; };
  const verbsAt = (model, s, form) => {
    const out = []; let t = s.trim(), m; while ((m = (out.length ? /^\s*(?:,\s*(?:and |or )?|and |or |\/\s*)(look at|work with|check(?:ed|ing)?[- ]?(?:in|out)|[a-z]+)\b/ : /^(look at|work with|check(?:ed|ing)?[- ]?(?:in|out)|[a-z]+)\b/).exec(t))) { const w = form ? baseOf(model, m[1]) : m[1].replace(/^check-?(in|out)$/, 'check $1'), v = w && verbOf(model, w); if (!v) break; out.push(v); t = t.slice(m[0].length); }
    return out.length ? { verbs: out, rest: t.trim() } : null;
  };
  // the thing that the rule is about: entities, one field, or everything; whose records
  const targetOf = (model, s) => {
    let t = ` ${s.toLowerCase().replace(/["'`]/g, '').trim()} `.replace(/ (?:any ?more|at all|please|now|too|as well|again|in the (?:service|app|api|system)|via the (?:service|api)) $/, ' '), of = '', others = false;
    if (/ of (?:their|his|her|the|its) (?:own )?(?:team|people|employees|staff|department|group|(?:direct )?reports|colleagues)(?: members?)? $/.test(t)) { of = 'team'; t = t.replace(/ of (?:their|his|her|the|its) (?:own )?[a-z ]+ $/, ' '); }
    if (/ of (?:others|other (?:[a-z]+)|(?:somebody|someone|anybody|anyone) else|each other|(?:their )?colleagues) $/.test(t)) { others = true; t = t.replace(/ of [a-z ]+ $/, ' '); }
    { const p = people(model), m = /^ (?:the )?other ([a-z ]+) $/.exec(t); if (m && p && ent(model, m[1]) === p) { others = true; t = ` ${m[1]} `; } }
    if (/\bown\b| (?:that|which) (?:they|he|she)(?: or she)? (?:have |has )?(?:themselves )?(?:created|made|wrote|written|submitted|entered|opened) $| (?:of )?themselves $/.test(t)) { of = 'own'; t = t.replace(/ (?:that|which) (?:they|he|she).*$/, ' ').replace(/ (?:his or her|their|his|her|its)? ?(?:very )?own\b/, ' ').replace(/ (?:of )?themselves $/, ' '); }
    const syn = w => (F.dm.dictionary(model).find(([d, z]) => d === w && z.x && !z.f && !z.role) || [])[1]; t = t.trim().replace(/^(?:to|of|on|in|for|with|at) /, '').replace(/^(?:(?:the|an?|any|all|every|each|new|existing|these|those|this|that|its|their|his|her|our|whole|other) )+/, '').trim(); const base = { of, others }, also = /^(?:payment|transfer|posting)s?$/.test(t) && model.find(y => y.e === 'Transactions'); if (also && !ent(model, t)) return { ...base, xs: [also] };
    // "their own record", "their own profile": the record of the person, not what belongs to it
    const p1 = people(model); if (of === 'own' && p1 && p1.f.some(f => f.n === 'email') && !ent(model, t) && /^(?:(?:personal |master |contact )?(?:record|profile|entry|account|details|contact data|master data|personal data|address data)|person|user|name and address)$/.test(t)) return { ...base, xs: [p1] };
    if (!t || /^(?:it|them|everything|anything|something|all|data|records?|rows?|entries|entry|model|things?|ones?|entity|entities|service|content)$/.test(t)) return { ...base, xs: null }; const x = ent(model, t) || (syn(t) || {}).x; if (x) return { ...base, xs: [x] };
    const two = /^(.+?) (?:of|in|from|for) (?:(?:the|an?|all|any|every|each) )?(.+)$/.exec(t), y = two && ent(model, two[2]), named = (l, w) => find(l, w)[0] || find(l, one(w))[0] || F.dm.dictionary(model).filter(([d, z]) => d === w && z.f && !z.role && l.includes(z.x)).map(([, z]) => z)[0], f = y && named([y], two[1]); if (f) return { ...base, xs: [y], f: f.f };
    const l = t.split(/\s*(?:,|\band\b|\bor\b)\s*(?:the )?/).filter(Boolean), es = l.map(v => ent(model, v)); if (l.length > 1 && es.every(Boolean)) return { ...base, xs: es }; const h = [...find(model, t), ...find(model, one(t)), named(model, t)].filter(q => q && !q.f.kids), best = h.find(q => q.x === middle(model)) || h.find(q => !isKid(model, q.x)) || h[0]; if (best) return { ...base, xs: [best.x], f: best.f };
    // "invoices above 1000": the rule is for invoices, the rest is said in the answer
    const cut = / ((?:above|over|more than|under|below|up to|less than|longer than|shorter than|with|without|until|before|after|that|which|if|when|unless|in|at|on) .+)$/.exec(t), more = cut && targetOf(model, t.slice(0, cut.index)); return more ? { ...more, rest: cut[1] } : null;
  };

  // "published posts", "posts in the status draft", "drafts"
  const inState = (model, s) => {
    const t = s.trim().replace(/^(?:(?:the|an?|any|all|every|other) )+/, ''); for (const x of [middle(model), ...model]) for (const f of x.f.filter(y => y.list)) for (const v of f.list) {
      const w = words(v); if (t === F.plural(w) && !ent(model, t)) return { x, f, v }; const m = new RegExp(`^${w} (.+)$`).exec(t) || new RegExp(`^(.+?) (?:(?:that|which) (?:are|is|have been)|with|in)(?: (?:the|a))?(?: (?:status|state|stage))? ["'\`]?${w}["'\`]?$`).exec(t); if (m && ent(model, m[1]) === x) return { x, f, v }; }
    return null;
  };

  /* ---------- the rules change ---------- */
  const strong = svc => roles(svc).find(r => r === 'Admin') || roles(svc)[0] || 'Admin';
  const doing = verbs => { const ev = [...new Set(verbs.flatMap(v => v.ev || []))], acts = verbs.filter(v => v.act).map(v => v.act), all = EVENTS.every(v => ev.includes(v)); return and([...(all ? ['do everything'] : ev.map(v => SAY[v])), ...acts]); };
  const about = (model, t) => (t.xs ? bold(t.xs.map(x => x.e)) : 'every entity');
  // the entities that a rule changes: the parts of a composition follow their parent
  const reached = (st, t, verbs) => { const made = verbs.map(v => v.make).filter(Boolean); return made.length ? made : [...new Set((t.xs || top(st.model)).map(x => parent(st.model, x)))]; };
  const withAct = (st, svc, verb, x0, who) => {
    const c = planned(st.model, verb, x0), r = rule(svc, c.x), acts = [...r.acts.filter(o => o.n !== c.n), { n: c.n, set: c.set, day: c.day, ...who }]; return { svc: put(svc, c.x, { acts, lock: [...new Set([...r.lock, ...(c.set ? [c.set.f] : c.day ? [c.day] : [])])] }), c };
  };
  // one value may only be changed by a role: the field is read-only, and an action writes it
  const guardField = (st, svc, x, f, to) => { const n = F.camel(`change ${words(f.n)}`), r = rule(svc, x), t = f.to ? 'UUID' : f.t || 'String(20)'; return { svc: put(svc, x, { acts: [...r.acts.filter(o => o.n !== n), { n, to, p: { n: f.to ? `${f.n}_ID` : f.n, t } }], lock: [...new Set([...r.lock, f.n])] }), n }; };
  // without an e-mail address of the person only the creator of a record is known
  const personless = (model, x) => { const p = people(model), f = p && x.f.find(g => g.to === p.e); return `\`createdBy\` is the user who created the record.${x.log ? '' : ` The field comes with \`managed\`, so **${x.e}** has it now: \`entity ${x.e} : cuid, managed\` in \`db/schema.cds\`. The sample records have no creator, only new ones do.`}${f && !mailed(model) ? ` If the ${single(p)} is meant, the model must know the address: say "Add an email to ${p.e}", then the condition can be \`${f.n}.email = $user\`.` : ''}`; };
  // "Managers may only see the requests of their team": everybody their own ones, the role those of the team
  const team = (st, role, ev, t) => {
    const { model } = st, x = t.xs ? parent(model, t.xs[0]) : middle(model); let svc = svcOf(st); const r = rule(svc, x), may = { ...r.may }, hit = ev.includes('READ') ? ['READ', 'UPDATE', 'DELETE'] : ev.filter(v => v !== 'CREATE'); if (!hit.length) return null; const see = ev.includes('READ');
    hit.forEach(v => { const l = may[v].map(g => (!g.to && !g.of ? { to: '', of: 'own' } : g)).filter(g => g.to !== role); may[v] = v === 'READ' || !see ? [...l, { to: role, of: 'team' }] : l; }); svc = put(svc, x, { may }); const f = link(model, x);
    return reply(st, svc, `The role \`${role}\` ${see ? 'sees' : `may ${and(hit.map(v => SAY[v]))}`} the ${words(x.e)} of their own team now, and everybody ${see ? 'sees' : 'only'} their own:`, x, [`CAP follows the way \`${whose(model, x, { of: 'team' }).split(' ')[0]}\` and compares the end with the signed-in user. A change in the organization works at once, because nothing is stored twice.`, `A manager with two levels below sees only the first one. For the whole tree you need a list of all employees below, for example in a table that a job fills.`, f ? '' : REFUSED]);
  };
  const GUARD = f => `\`${f}\` is read-only in the service. Otherwise everybody could write a new value with a simple \`PATCH\` and get around the action. Your own code in the handler can still set it.`, REFUSED = 'Who does not have the role gets **403 Forbidden**, who is not signed in **401 Unauthorized**.';

  // "Only managers may approve": everybody else loses the right
  const only = (st, role, verbs, t, as) => {
    if (t.rest && verbs.some(v => !v.act)) return null; let svc = svcOf(st); const { model } = st, ev = [...new Set(verbs.filter(v => !v.act).flatMap(v => v.ev))], acts = verbs.filter(v => v.act), notes = []; let x = null;
    if (t.f && ev.length) {
      const y = t.xs[0]; if (ev.join() === 'READ') return hidden(st, y, t.f, role); const g = guardField(st, svc, parent(model, y), t.f, role); if (parent(model, y) !== y) return null;
      return reply(st, g.svc, `Only the role \`${role}\` may change \`${t.f.n}\` in **${y.e}** now. \`@restrict\` protects whole records, not one field. So the change gets an action of its own, and the action asks for the role:`, y, [GUARD(t.f.n), REFUSED], true);
    }
    if (acts.length) {
      const who = { to: role, of: t.of || '', ...(as ? { as: words(as) } : {}) }, sees = svc, sets = acts.map(v => { const r = withAct(st, svc, v.act, t.xs && t.xs[0], who); svc = r.svc; x = r.c.x; return r.c; }), field = [...new Set(sets.map(c => (c.set ? c.set.f : c.day)).filter(Boolean))]; if (field.length) notes.push(GUARD(field[0])); if (sets.some(c => c.set)) notes.push(`The condition in \`where\` of the handler lets only ${a(single(x))} in the status ${either(sets.find(c => c.set).set.from)} through, even if two people click at the same moment.`); if (role && !rule(sees, x).may.READ.some(g => !g.to && !g.of) && !rule(sees, x).may.READ.some(g => g.to === role)) notes.push(`The role sees ${t.of === 'team' ? 'these' : 'all'} ${words(x.e)} too, otherwise it could not decide about them.`);
      if (t.rest) notes.push(`"${t.rest}" is not in the rule yet. Check it in the handler: read the record first, compare the value, and stop with \`req.reject(403, …)\`.`); if (t.of && /^created/.test(whose(model, x, who))) notes.push(personless(model, x));
    }
    if (ev.length) {
      const l = reached(st, t, verbs); l.forEach(y => { const r = rule(svc, y), may = { ...r.may }; ev.forEach(v => { may[v] = [{ to: role, of: t.of || '' }]; }); if (ev.includes('READ')) ['UPDATE', 'DELETE'].forEach(v => { if (free(may[v])) may[v] = [{ to: role, of: t.of || '' }]; }); svc = put(svc, y, { may }); }); x = x || (l.includes(middle(model)) ? middle(model) : l[0]);
      if (ev.length === 3 && verbs.some(v => /^(?:change|write|maintain|manage)$/.test(v.w))) notes.push(`I took create, change and delete together, \`WRITE\` stands for all three. If you mean only one of them, say it: "Only ${words(role)}s may delete ${words(l[0].e)}".`); const kid = t.xs && t.xs.find(y => parent(model, y) !== y); if (kid) notes.push(`The ${words(kid.e)} are a part of **${parent(model, kid).e}** and follow the rule of their parent.`);
    }
    notes.push(REFUSED); const made = verbs.find(v => v.make), obj = made ? `create **${made.make.e}**` : `${doing(verbs)}${ev.length || t.xs ? ` ${ev.length ? about(model, t) : bold([x.e])}` : ''}`;
    return reply(st, svc, role ? `Only the role \`${role}\` may ${obj} now${t.of === 'team' ? ', and only for their own team' : ''}.${made ? ` To ${made.w} means: a new record in **${made.make.e}**.` : ''}${acts.length ? ` ${acts.length > 1 ? 'These are actions of their own' : `"${cap(acts[0].act)}" is an action of its own`}, because a role can protect an action, but not a single value of a field:` : ''}` : `Everybody may ${doing(verbs)} only their own ${words(x.e)} now. ${acts.length > 1 ? 'These are actions of their own, and their' : `"${cap(acts[0].act)}" is an action of its own, and its`} condition stands in \`where\`:`, x, notes, !!acts.length);
  };
  // "Everybody may only see published posts", "Nobody may see drafts", "Only editors may see drafts", "Nobody may change approved requests"
  const byState = (st, how, role, ev, s) => {
    const { model } = st, x = s.x; if (parent(model, x) !== x) return null; let svc = svcOf(st); const r = rule(svc, x), may = { ...r.may }, evs = ev.includes('READ') ? ['READ', 'UPDATE', 'DELETE'] : ev.filter(v => v !== 'CREATE'); if (!evs.length) return null; const just = how === 'just' || how === 'may', on = `${s.f.n} ${just ? '=' : '!='} '${s.v}'`, sees = ev.includes('READ');
    evs.forEach(v => { may[v] = [...may[v].map(g => (g.to && g.to !== role ? g : { ...g, to: '', on: g.on && !g.on.includes(on) ? `${g.on} and ${on}` : on })), ...(how === 'only' ? [{ to: role, of: '' }] : [])]; }); svc = put(svc, x, { may }); const all = how === 'only' ? role : roles(svc)[0];
    return reply(st, svc, `Everybody ${sees ? 'sees' : `may ${and(evs.map(v => SAY[v]))}`} only ${words(x.e)} ${just ? `in the status \`${s.v}\`` : `that are not in the status \`${s.v}\``} now${how === 'only' ? `, and the role \`${role}\` ${sees ? 'sees' : 'may do it with'} all of them` : ''}. The status is a condition in \`where\`:`, x, [sees ? 'CAP adds the condition to every query, also to counts and to `$expand`. A record that does not fit gives **404 Not Found**.' : 'A request for a record that does not fit gives **403 Forbidden**.', all ? '' : `Somebody must work with the other ${words(x.e)} too. Say for example "Admins may do everything".`]);
  };
  // "Employees may only see their own requests"
  const own = (st, t, ev, role) => {
    const { model } = st, x = t.xs ? parent(model, t.xs[0]) : middle(model); let svc = svcOf(st); const r = rule(svc, x), may = { ...r.may }, hit = ev.includes('READ') ? ['READ', 'UPDATE', 'DELETE'] : ev.filter(v => v !== 'CREATE'), g = { to: '', of: 'own', as: role ? words(role) : '' }, f0 = link(model, x, g.as), fills = ev.includes('CREATE') && x !== mailed(model) && f0; if (!hit.length && !fills) return null; if (fills) { ['READ', 'UPDATE', 'DELETE'].forEach(v => hit.includes(v) || hit.push(v)); }
    hit.forEach(v => { const was = may[v].find(q => !q.to); if (was) may[v] = [was.on ? { ...g, on: was.on } : g, ...may[v].filter(q => q.to)]; else if (v === 'READ') may[v] = [g, ...may[v]]; }); svc = put(svc, x, { may, ...(fills ? { fill: f0.n } : {}) }); const cond = whose(model, x, g), has = roles(svc);
    return reply(st, svc, fills ? `Everybody works only with their own ${words(x.e)} now. \`where\` protects the records that exist. In a new one the server fills in \`${f0.n}\` itself, so nobody can write a record for somebody else:` : `Everybody ${ev.includes('READ') ? 'sees' : `may ${and(hit.map(v => SAY[v]))}`} only their own ${x === people(model) ? `record in **${x.e}**` : words(x.e)} now. The condition stands in \`where\`, and CAP adds it to every query:`, x, [cond.startsWith('created') ? personless(model, x) : `\`$user\` is the ID of the signed-in user, here the e-mail address. ${x === people(model) ? 'So the address decides which record belongs to whom.' : `CAP follows the association \`${cond.split('.')[0]}\` to compare it.`}`,
      ev.includes('READ') ? `The records of others are not refused, they are simply not there: a request for one of them gives **404 Not Found**.` : `A change of somebody else's record gives **403 Forbidden**.`, has.length ? `The role ${ticks(has)} still sees everything.` : `Nobody sees all ${words(x.e)} now. If somebody must, say for example "Admins may do everything".`], !!fills);
  };
  const hidden = (st, x, f, role) => {
    let svc = svcOf(st); const r = rule(svc, x); svc = put(svc, x, { hide: [...new Set([...r.hide, f.n])] }); if (role) svc = { ...svc, more: [...svc.more.filter(o => o.e !== x.e || o.to !== role), { to: role, e: x.e }] };
    return reply(st, svc, role ? `Only the role \`${role}\` sees \`${f.n}\` now. \`@restrict\` works on whole records, not on one field. So the field leaves the service for everybody, and the role gets a service of its own:` : `\`${f.n}\` is not in the service any more:`, null, [`\`excluding\` takes the field out of every answer, also out of \`$expand\` and \`$filter\`. The table keeps the column.`, role ? `\`${role}Service\` has an address of its own, so its users open another app or another page.` : `Whoever needs the field gets a second service with a role in front of it. Say for example "Only HR may see the ${words(f.n)}".`]);
  };
  const readOnly = (st, xs, but) => {
    let svc = svcOf(st); const l = xs ? (but ? top(st.model).filter(x => !xs.includes(x)) : xs.map(x => parent(st.model, x))) : top(st.model); if (!l.length) return null; const may = { READ: anyone(), CREATE: [], UPDATE: [], DELETE: [] }; l.forEach(x => { const r = rule(svc, x); svc = put(svc, x, { may: { ...may, READ: r.may.READ } }); }); const all = !xs, x = l[0];
    return reply(st, svc, `${all ? 'The whole service is' : `${bold(l.map(y => y.e))} ${l.length > 1 ? 'are' : 'is'}`} read-only now${but ? `, only ${bold(xs.map(y => y.e))} can be changed` : ''}:`, rule(svc, x).acts.length ? x : null, [`\`@readonly\` refuses every \`POST\`, \`PATCH\` and \`DELETE\` with **405 Method Not Allowed**, for administrators too.`, all ? 'The data then comes from somewhere else: from CSV files, from a job, or from a second service for the people who maintain it.' : `Somebody must still maintain the ${words(x.e)}. If that is done here, say for example "Only admins may change ${words(x.e)}".`]);
  };

  /* ---------- the sentences ---------- */
  const MAY = '(?:may|can|could|should|must|shall|(?:is|are|should be|must be) (?:allowed|able|permitted) to|(?:has|have) the right to|should be able to)', NOT = "(?:not|never|no longer)", CANT = "(?:cannot|can't|mustn't|shouldn't|must not|may not|can not|should not|(?:is|are) not allowed to|(?:is|are) not able to)";
  const ask = (st, p) => {
    const { model } = st, svc = svcOf(st); let m; const ruled = exposed(st, svc).filter(x => svc.of[x.e] && !(isOpen(rule(svc, x)) && !rule(svc, x).acts.length));
    if (/^(?:who (?:may|can|is allowed to|should) do what|(?:show|give|list)(?: me)? (?:the |all )?(?:access |authori[sz]ation )?(?:rules|rights|permissions|matrix|roles)|which (?:roles|rights|rules)(?: (?:are there|do we have|exist|does (?:it|the service) have))?|what (?:are|is) the (?:access )?(?:rules|roles|permissions|rights))$/.test(p) && ruled.length) return { text: `${ruled.map(x => matrix(st, svc, x)).join('\n\n')}\n\n${roles(svc).length ? `Roles in this service: ${ticks(roles(svc))}. ` : ''}${exposed(st, svc).length > ruled.length ? `${bold(exposed(st, svc).filter(x => !ruled.includes(x)).map(x => x.e))}: ${signedIn(svc)} may read and change.` : ''}`.trim() };
    if ((m = new RegExp(`^(?:and )?who (?:${MAY}|is allowed to|has the right to) (.+)$`).exec(p)) || (m = /^(?:and )?who ((?:approves|rejects|deletes|creates|changes|edits|reads|sees)\b.*)$/.exec(p))) {
      const v = verbsAt(model, m[1].replace(/^(\w+?)(?:es|s)\b/, (z, w) => (verbOf(model, w) ? w : verbOf(model, `${w}e`) ? `${w}e` : z))), t = v && targetOf(model, v.rest); if (!v || !t || v.verbs.some(q => q.make)) return null; const act = v.verbs.find(q => q.act), at = act && !t.xs && model.find(y => rule(svc, y).acts.some(o => o.n === act.act)), c = act && planned(model, act.act, t.xs ? t.xs[0] : at || undefined), x = act ? c.x : t.xs ? parent(model, t.xs[0]) : middle(model), r = rule(svc, x), a = act && r.acts.find(o => o.n === c.n), e = act ? '' : v.verbs[0].ev[0];
      if (act && !a) return { text: `So far the service has no rule for that: ${signedIn(svc)} can change ${c.set ? `\`${c.set.f}\` in ` : ''}**${x.e}** with a normal update.\n\nSay "Only managers may ${words(c.n)}", and I add an action with a role in front of it.` }; const l = act ? [a] : r.may[e]; if (!l.length) return { text: `Nobody: **${x.e}** ${isRead(r) ? 'is read-only' : `has no right for "${SAY[e]}"`} in the service.` };
      return { text: `${cap(and(l.map(g => `${g.to ? `the role \`${g.to}\`` : signedIn(svc)}${g.of === 'own' ? ', but only their own records' : g.of === 'team' ? ', but only for their own team' : ''}`)))}.${isOpen(r) && !r.acts.length ? ` There is no rule for **${x.e}** yet. Say for example "Only admins may delete ${words(x.e)}".` : `\n\n${matrix(st, svc, x)}`}` };
    }
    if ((m = new RegExp(`^what (?:${MAY}|is|are) (?:the |an? )?([a-z -]+?) (?:do|allowed to do)$`).exec(p)) && ruled.length) { const role = roleOf(model, m[1]); if (role !== null) return { text: `${roles(svc).includes(role) || !role ? '' : `There is no role \`${role}\` in this service, so these users have the rights of everybody who is signed in.\n\n`}${ruled.map(x => matrix(st, svc, x)).join('\n\n')}` }; }
    return null;
  };
  const whoIn = (model, s) => (NOBODY.test(s.trim()) ? 'nobody' : roleOf(model, s.trim()));
  // the sentence is a rule, but the model has no word for its object: "Only doctors may see the diagnosis"
  const unknown = (st, raw) => {
    const { model } = st, p = clean(raw).toLowerCase(); if (p.length > 170 || /[\n{};=?]| but |^(?:who|what|which|how|why|when|where)\b/.test(p)) return null;
    const hid = /^(?:don't|do not|never) (?:show|expose|send|return) (.+)$|^hide (.+)$/.exec(p), say = new RegExp(`^(?:only |just |solely )?(.+?) (?:${CANT}|${MAY}(?: ${NOT}| only| just| also)?) (look at|work with|[a-z]+)\\b(.*)$`).exec(p), v = say && whoIn(model, say[1]) !== null && verbOf(model, say[2]), x = middle(model);
    const obj = (hid ? hid[1] || hid[2] : v ? say[3] : '').trim().replace(/^(?:the |an? |any |all |every |their |own |other |of )*/, '').replace(/ (?:in|from|of) (?:the )?(?:service|api|app)$/, ''); if (!/^[a-z][a-z -]{2,40}$/.test(obj) || targetOf(model, obj) || inState(model, obj) || /^(?:it|them|this|that|me|us|you|everything|anything|code|sql|cds|an? .*|more|less)$|\b(?:query|sql|code|diagram|table|example|again)\b/.test(obj)) return null;
    const o = /(?:ss|us|is)$/.test(obj) ? obj : one(obj), known = x.f.filter(f => !f.to && !f.kids).slice(0, 5).map(f => words(f.n)), secret = [x, ...model].flatMap(y => y.f).find(f => /^(?:salary|iban|email|phone|price|amount|notes|address)$/.test(f.n)); return { text: `This model has no **${o}** yet, so there is nothing that the rule could protect. Add it first, for example "Add a field ${o} to ${x.e}", and say the rule again.${known.length ? `\n\n**${x.e}** has ${and(known.map(k => `*${k}*`))}. ${secret ? `A rule that works now: "Only admins may see the ${words(secret.n)}".` : ''}` : ''}` };
  };
  F.dm.rules = (st, raw) => sentence(st, raw) || unknown(st, raw);
  // "only for themselves", "nobody for somebody else", "take the employee from the login": a new record belongs to the person who creates it
  const MAKE = '(?:create|submit|enter|make|write|add|file|request|book|place|record|send|open|register|apply for)', ELSE = '(?:(?:somebody|someone|anybody|anyone) else|others|other (?:people|persons|users|[a-z]+)|another (?:person|user|[a-z]+)|(?:a |their )?colleagues?)';
  const forSelf = (model, p) => {
    const mine = x => `everybody may only create their own ${words(x.e)}`; let m = new RegExp(`^(?:.+?) (?:may|can|should|must) only ${MAKE} (.+?) (?:for (?:themselves|himself or herself|him or herself|oneself|their own)|(?:in|under) their own name|on their own behalf)$`).exec(p) || new RegExp(`^(?:nobody|no one|no [a-z]+|(?:.+?) (?:may|can|should|must) not|(?:.+?) (?:cannot|can't|mustn't|shouldn't))(?: (?:may|can|should|must))?(?: be able to)? ${MAKE} (.+?) (?:for|in the name of|on behalf of) ${ELSE}$`).exec(p); let x = m && ent(model, m[1]); if (x) return mine(x);
    if (/^.+? (?:may|can|should|must) only (?:order|book|apply|register|sign up|enroll|buy) for (?:themselves|himself or herself|oneself)$/.test(p)) return mine(middle(model));
    m = /^(?:(?:the (?:service|server|system|app|handler) (?:should|must|can|shall) |please |automatically )?(?:fill(?: in)?|set|take|derive|get|determine) (?:the )?([a-z ]+?)(?: in)?(?: field)? (?:automatically|by itself|itself|on the server|(?:from|with|by) (?:the |a )?(?:login|sign-in|token|(?:(?:signed|logged)[- ]in|current) user(?:'s e-?mail)?|user (?:who|that) is (?:signed|logged) in|session))|the ([a-z ]+?) (?:is|should be|must be|has to be) (?:always )?(?:the )?(?:(?:signed|logged)[- ]in (?:user|person)|current user|(?:one|person|user) (?:who|that) is (?:signed|logged) in|user (?:who|that) creates (?:it|the [a-z ]+)|creator))$/.exec(p);
    const w = m && plain(m[1] || m[2]), at = p1 => [middle(model), ...model].find(y => y.f.some(f => f.to === p1.e && words(f.n) === w)) || [middle(model), ...model].find(y => y !== p1 && link(model, y, '') && ent(model, w) === p1), p1 = w && people(model); x = p1 && at(p1); return x ? mine(x) : p;
  };
  const sentence = (st, raw) => {
    const { model } = st, q = clean(raw).replace(/[“”]/g, '"').replace(/\b(check|sign|log|hand|give|send) (?!in\b|out\b|back\b)((?:the |a |an |all )?[a-z]+(?: [a-z]+)?) (in|out|back)$/i, '$1 $3 $2'), p0 = q.toLowerCase().replace(/;\s+(?=[a-z])/g, ', '); if (!p0 || p0.length > 170 || /[\n{};=]|\bby default\b|\bas (?:the |a )?default\b/.test(p0)) return null; let m, t; const seen = ask(st, p0); if (seen) return seen;
    // "set the status to approved" is the same as "approve"
    const p = forSelf(model, p0.replace(/^(?:please|the rule is(?: that)?|rule:|make sure(?: that)?) /, '')).replace(/\b(should|must|may|can) (only|just) be\b/, '$1 be $2').replace(/^(?:(?:it )?(?:should|must) be (?:possible|so) that|make sure(?: that)?|i want(?: that)?|we need that|the rule is(?: that)?|rule:|please) /, '').replace(/\b(?:set|change|move|switch|put) (?:the )?(?:status|state|stage)(?: of (?:the |an? )?([a-z ]+?))? (?:to|into) ["'`]?([a-z ]+?)["'`]?$/, (z, e, v) => { const d = DOES.find(([, r]) => r.test(F.camel(v))); return d ? `${/\(\?:([a-z]+)/.exec(String(d[0]))[1]}${e ? ` ${e}` : ''}` : z; });
    if (/^(?:who|what|which|how|why|when|where|is|are|does|do|did)\b/.test(p)) return null;
    // "Everybody may read products but only admins may change them"
    if ((m = /^(.+?),? (?:but|and|while) (?:only|just) (.+)$/.exec(p)) && !/^(?:only|just)\b/.test(m[1])) { const first = new RegExp(`^.+? ${MAY} (?:see|read|view|use) ?(.*)$`).exec(m[1]), second = `only ${m[2]}`; const r2 = first && F.dm.rules(st, first[1] ? second.replace(/ (?:them|it)$/, ` ${first[1]}`) : second); if (r2) return r2; }

    // "Agents may change tickets, users may only see their own"
    if (!/\b(?:if|when|unless)\b/.test(p)) for (const cut of p.matchAll(/;|,? (?:and|but|while|whereas)(?= )|,/g)) {
      const [one1, two1] = [p.slice(0, cut.index), p.slice(cut.index + cut[0].length).trim()], who = z => { const w = new RegExp(`^(?:only |just )?(.+?) (?:${CANT}|${MAY}) .`).exec(z); return !!w && (NOBODY.test(w[1]) || roleOf(model, w[1]) !== null); }; if (!who(one1) || !who(two1)) continue;
      const v1 = new RegExp(`^.+? (?:${CANT}|${MAY})(?: ${NOT}| only| just| also)? (?:look at|work with|[a-z]+)(?: (?:and|or) [a-z]+)* (.+)$`).exec(one1), what = v1 && v1[1].replace(/^(?:the|all|any|every|(?:their|his|her|his or her)(?: own)?) /, ''), full = v1 ? two1.replace(/ (?:them|it|those|these)$/, ` ${what}`).replace(/ (their|his or her|his|her) own$/, (z, w) => ` ${w} own ${what}`) : two1;
      const r1 = sentence(st, one1), r2 = r1 && r1.state && sentence(r1.state, full); if (r2 && r2.state) return { ...r2, text: `${r1.text.split('\n')[0].replace(/(?<=\.) .*$/, '').replace(/:$/, '.')} ${r2.text}` }; }

    // back to the start
    if (/^(?:(?:remove|delete|drop|forget|undo|take away) (?:all )?(?:the |these )?(?:rules|restrictions?|rights|roles|permissions|authori[sz]ations?|access rules|read[- ]only)(?: again)?|(?:everybody|everyone|all users) (?:may|can|should be able to) (?:do|change|write) (?:everything|anything)(?: again)?|make (?:it|the service|everything) (?:writable|editable|changeable|not read[- ]only)(?: again)?)$/.test(p) && st.svc) return reply(st, { ...svcOf(st), need: 'authenticated-user', of: {}, more: [] }, 'The rules are gone. Everybody who is signed in may read and change everything again:', null, []);
    // "Remove the rule for expenses": the other entities keep theirs
    if ((m = /^(?:(?:remove|delete|drop|forget|undo|take away|lift) (?:all )?(?:the |these )?(?:rules?|restrictions?|rights|permissions?|access rules?) (?:for|of|on|about|at) (?:the )?(.+?)(?: again)?|(?:there (?:is|should be) )?no (?:more )?(?:rules?|restrictions?) (?:for|on) (?:the )?(.+?)(?: any ?more)?|(?:everybody|everyone|all users) (?:may|can|should be able to) (?:do (?:everything|anything) with|(?:read|see) and change|change) (?:the |all )?(.+?) again)$/.exec(p)) && (t = ent(model, m[1] || m[2] || m[3]) || (!m[3] && F.dm.fieldAt && (F.dm.fieldAt(model, m[1] || m[2]) || {}).x)) && (!m[3] || (st.svc && st.svc.of[t.e]))) {
      if (!st.svc || !Object.keys(st.svc.of).length) return { text: `There is no rule for a single entity that could go: ${st.svc && st.svc.need === 'any' ? 'everybody' : st.svc && !/^authenticated/.test(st.svc.need) ? `the role \`${st.svc.need}\`` : 'everybody who is signed in'} may read and change everything. Add one in plain words, for example "Only admins may change ${words(t.e)}".` };
      const x = st.svc.of[t.e] ? t : parent(model, t), of = { ...st.svc.of }, r = of[x.e]; if (!r) return { text: `There is no rule for **${x.e}**: ${st.svc.need === 'any' ? 'everybody' : /^authenticated/.test(st.svc.need || 'authenticated-user') ? 'everybody who is signed in' : `the role \`${st.svc.need}\``} may read and change ${words(x.e)}.${Object.keys(of).length ? ` Rules exist for ${bold(Object.keys(of))}.` : ''}` }; if (r) { delete of[x.e]; const left = Object.keys(of), checked = st.chk && st.chk.of && Object.keys(st.chk.of[x.e] || {}).length;
        return reply(st, { ...st.svc, of }, `The rule for **${x.e}** is gone. Everybody who is signed in may read and change ${words(x.e)} again:`, null, [r.acts && r.acts.length ? `The ${r.acts.length > 1 ? 'actions' : 'action'} ${and(r.acts.map(c => `\`${c.n}\``))} went with it.` : '', left.length ? `The rules for ${bold(left)} stay.` : '', checked ? `The checks of its values stay too. Say "Show all checks" to see them.` : '']); } }
    // the whole service
    if ((m = new RegExp(`^only (.+?) ${MAY} (?:use|access|call|open|see|enter) (?:it|the (?:whole |entire |complete )?(?:service|api|app|application))$`).exec(p)) || (m = /^(?:the )?(?:whole |entire )?(?:service|api|app) (?:is |should be |must be )?(?:only|just) for (.+)$/.exec(p)) || (m = /^(?:restrict|limit) (?:the )?(?:access(?: to (?:it|the (?:service|api|app)))?|(?:whole |entire )?(?:service|api|app)) to (.+)$/.exec(p))) {
      const role = roleOf(model, m[1]); if (role) return reply(st, { ...svcOf(st), need: role }, `The whole service is only for the role \`${role}\` now. One line above it is enough:`, null, [REFUSED, 'A rule at an entity comes on top of it: a user must pass both.']); }
    if (/^(?:make (?:it|the (?:service|api|data)) public|(?:it|the (?:service|api)) (?:should be|is) public|(?:everybody|everyone|anybody|anyone) (?:may|can|should be able to) (?:read|see)(?: (?:it|everything|the data|all))? without (?:a )?(?:login|signing in|sign-in|logging in|password)|(?:allow )?(?:read(?:ing)? )?(?:access )?without (?:a )?(?:login|sign-in|signing in|authentication))$/.test(p)) {
      let svc = { ...svcOf(st), need: 'any' }; top(model).forEach(x => { if (isOpen(rule(svc, x)) || isRead(rule(svc, x))) svc = put(svc, x, { pub: true, may: { READ: anyone(), CREATE: [], UPDATE: [], DELETE: [] } }); });
      return reply(st, svc, 'Everybody may read now, without signing in. `any` stands for every visitor. I made the entities read-only at the same time, because a public service that everybody can write to is an open door:', null, ['Think about personal data first: names and e-mail addresses of people do not belong into a public service. Say for example "Hide the email".', 'On SAP BTP the application router asks for a sign-in as well, unless the route in `xs-app.json` has `"authenticationType": "none"`.']); }
    // "Everybody may search the books without a login"
    if ((m = new RegExp(`^(?:everybody|everyone|anybody|anyone|visitors|all users|people|every visitor) ${MAY} (?:see|read|view|search|browse|list|look at) (.+?) (?:(?:even |also )?without (?:a |any |an )?(?:login|signing in|sign-in|logging in|password|account)|(?:even |also )?(?:if|when) (?:they are|he or she is) not (?:signed|logged) in)$`).exec(p)) && (t = targetOf(model, m[1])) && t.xs && !t.f && !t.of) {
      const l = [...new Set(t.xs.map(x => parent(model, x)))]; let svc = { ...svcOf(st), need: 'any' }; l.forEach(x => { svc = put(svc, x, { pub: true, may: { READ: anyone(), CREATE: [], UPDATE: [], DELETE: [] } }); }); const rest = top(model).filter(x => !l.includes(x) && !rule(svc, x).pub);
      return reply(st, svc, `Everybody may read ${bold(l.map(x => x.e))} now, also without signing in. \`any\` at the service lets every visitor in${rest.length ? ', so each other entity says that it wants a sign-in' : ''}:`, null, [`${bold(l.map(x => x.e))} ${l.length > 1 ? 'are' : 'is'} read-only at the same time: a public address that everybody can write to is an open door. Say "Only admins may change ${words(l[0].e)}" to name the people who maintain ${l.length > 1 ? 'them' : 'it'}.`, 'On SAP BTP the application router asks for a sign-in as well, unless the route in `xs-app.json` has `"authenticationType": "none"`.']); }
    // read-only
    if (/^(?:(?:make|set|mark|declare|turn) )?(?:(?:it|this|that|them|everything|all(?: (?:entities|tables|of (?:it|them)))?|the (?:whole |entire |complete )?(?:service|api|model|data|entities)|all entities) )?(?:(?:is|are|should be|must be|to be|as|to) )?(?:all |completely |only )?read[- ]?only(?: (?:service|for (?:everybody|everyone|all(?: users)?|now)))?$/.test(p) || /^(?:nobody|no one|no user) (?:may|can|should) (?:change|write|edit|modify) (?:anything|it|the data|something|data)$|^(?:users|everybody|everyone|all users|they) (?:may|can|should) only (?:read|see)(?: (?:it|the data|everything|data))?$/.test(p)) return readOnly(st, null);
    if ((m = /^(?:make|set|mark|declare) (?:only |just )?(.+?) (?:as |to )?read[- ]?only$/.exec(p)) || (m = /^(?:only )?(.+?) (?:is|are|should be|must be|to be|should stay) read[- ]?only$/.exec(p)) || (m = /^read[- ]?only (?:for |access (?:to|for) )?(.+)$/.exec(p))) {
      const but = /^(?:everything|all(?: (?:entities|tables|of them))?|the (?:rest|others)|the service) (?:except|but|other than|apart from|besides)(?: for)? (.+)$/.exec(m[1]), t = targetOf(model, but ? but[1] : m[1]); if (t && t.xs && !t.f) return readOnly(st, t.xs, !!but);
      if (t && t.f) { const x = t.xs[0], svc = svcOf(st), r = rule(svc, x), now = isKid(model, x) ? put(svc, x, {}) : svc; return reply(st, put(now, x, { lock: [...new Set([...r.lock, t.f.n])] }), `\`${t.f.n}\` in **${x.e}** is read-only now:`, null, ['A value that a client sends for it is ignored, without an error message. SAP Fiori elements shows the field without an input.', `Your own code can still set it, for example an action. Say "Only managers may change the ${words(t.f.n)}", and I write one.`]); } }
    // hidden
    if ((/^(?:exclude|leave out)\b/.test(p) ? / (?:from|in|out of) (?:the )?(?:service|api|app)$/.test(p) : true) && (m = /^(?:hide|exclude|do not (?:show|expose)|don't (?:show|expose)|never (?:show|expose)|leave out|do not send|don't send) (?:the )?(.+?)(?: (?:from|in|out of|to) (?:the )?(?:service|api|app|users|clients?|everybody|everyone))?$/.exec(p)) || (m = /^(?:remove|take|leave|keep) (?:the )?(.+?) (?:from|out of) the (?:service|api)$/.exec(p)) || (m = /^(?:the )?(?:service|api) (?:should|must|may) not (?:show|return|expose|contain|send) (?:the )?(.+)$/.exec(p)) || (m = new RegExp(`^(?:nobody|no one|no user) ${MAY} (?:see|read|view) (?:the )?(.+)$`).exec(p))) {
      const t = targetOf(model, m[1]); if (t && t.f && !t.f.to) return hidden(st, t.xs[0], t.f, ''); if (t && t.xs && !t.others && !t.f && top(model).length > 1) { let svc = svcOf(st); t.xs.forEach(x => { svc = put(svc, x, { gone: true }); }); return reply(st, svc, `${bold(t.xs.map(x => x.e))} ${t.xs.length > 1 ? 'are' : 'is'} not in the service any more:`, null, ['The table stays, only the way through the service is closed.', model.some(y => y.f.some(f => t.xs.some(x => x.e === f.to))) ? `The associations that point to ${t.xs.length > 1 ? 'them' : 'it'} cannot be followed from outside any more. If the app needs one name, take it into the projection: \`{ *, ${link(model, middle(model)) ? `${link(model, middle(model)).n}.name as ${link(model, middle(model)).n}Name` : 'customer.name as customerName'} }\`.` : '']); } }
    // an action without a word about roles
    if (st.form !== 'abap' && st.form !== 'sql' && (m = /^(?:add|write|create|make|i need|we need) (?:an? |the )?(?:(?:custom |bound )?actions? (?:called |named |to |for |that |which )?["'`]?([a-z][a-z ]{1,20}?)["'`]?|["'`]?([a-z]+)["'`]? action)(?: (?:the|an?|to the|for the) ([a-z ]+))?$/.exec(p))) {
      const n = (m[1] || m[2]).replace(/^(?:lets?|allows?) .*$/, 'do').replace(/s$/, z => (/(?:ss|us)$/.test(m[1] || m[2]) ? z : '')), x0 = m[3] && ent(model, m[3]), boss = /^(?:approve|reject|accept|decline)$/.test(n), r = withAct(st, svcOf(st), n, x0, { to: boss ? 'Approver' : '', of: '' }), { x, set, day } = r.c;
      return { ...reply(st, r.svc, `An action belongs to one record of **${x.e}**:`, x, [set || day ? GUARD(set ? set.f : day) : '', set ? `The condition in \`where\` is the important part: only ${a(single(x))} in the status ${either(set.from)} can become \`${set.to}\`, even if two people click at the same moment.` : '', `Call it with \`POST /odata/v4/${nsOf(st.a)}/${x.e}(<ID>)/${cap(nsOf(st.a))}Service.${r.c.n}\`.`], true) }; }

    /* who may do what */
    let role, v;
    const two = s => { const l = / (?:,? ?but(?: they)?(?: (?:may|can|should|must))?|,? ?and) (?:not|never|cannot|can't) (.+)$/.exec(s); return l ? [s.slice(0, l.index), l[1]] : [s, '']; };
    const run = (how, r, body, form) => {
      const [yes, no] = two(` ${body}`.slice(1)); v = verbsAt(model, yes, form); if (!v) return null; if (!no && v.rest && v.verbs.every(z => !z.act && !z.make)) { const s = inState(model, v.rest); if (s) return byState(st, r === 'nobody' ? 'never' : how, r === 'nobody' ? '' : r, [...new Set(v.verbs.flatMap(z => z.ev))], s); } t = targetOf(model, v.rest); if (!t) return null; const ev = [...new Set(v.verbs.filter(z => !z.act).flatMap(z => z.ev))], svc0 = svcOf(st), l = reached(st, t, v.verbs), x = l.includes(middle(model)) ? middle(model) : l[0];
      if (t.others && (how === 'never' || r === 'nobody')) return own(st, t, ev, ''); if (r === 'nobody') { if (v.verbs.some(z => z.act)) return null; if (t.f) return readField(st, t); let svc = svc0; l.forEach(y => { const u = rule(svc, y); svc = put(svc, y, { may: { ...u.may, ...Object.fromEntries(ev.filter(z => z !== 'READ').map(z => [z, []])) } }); }); return reply(st, svc, `Nobody may ${doing(v.verbs)} ${about(model, t)} now:`, x, [isRead(rule(svc, x)) ? '`@readonly` refuses `POST`, `PATCH` and `DELETE` with **405 Method Not Allowed**.' : `What no line of \`@restrict\` names is refused, also for administrators: **403 Forbidden**.`]); }
      if (r === null) return null; if (t.of === 'own') return v.verbs.some(z => z.act) ? only(st, how === 'only' ? r : '', v.verbs, t, r) : own(st, t, ev, r);
      if (t.of === 'team' && !(people(model) && people(model).f.some(f => f.n === 'manager'))) return { text: `The model does not know who leads whom. Say "Add a manager to ${(people(model) || middle(model)).e}" first, then the rule can follow the way from the record to the manager.` };
      if (t.of === 'team' && r) return v.verbs.some(z => z.act) ? only(st, r, v.verbs, t) : team(st, r, ev, t);
      // a role gives a right and never takes one away: "Employees may not delete requests" means that somebody else may
      if (how === 'never' || (how === 'just' && r)) {
        const away = how === 'never' ? (ev.includes('READ') ? [...new Set([...ev, 'UPDATE', 'DELETE'])] : ev) : EVENTS.filter(z => !ev.includes(z) && !(ev.includes('READ') && z === 'READ')); if (!away.length || v.verbs.some(z => z.act) || t.f) return null; const boss = strong(svc0) === r ? 'Admin' : strong(svc0); let svc = svc0; l.forEach(y => { const u = rule(svc, y); svc = put(svc, y, { may: { ...u.may, ...Object.fromEntries(away.map(z => [z, r ? [...u.may[z].filter(g => g.to && g.to !== r), ...(u.may[z].some(g => g.to && g.to !== r) ? [] : [{ to: boss, of: '' }])] : []])) } }); });
        return reply(st, svc, `In CAP a role gives a right, it never takes one away. So the rule is written the other way round: to ${and(away.map(z => SAY[z]))} ${about(model, t)} a user needs the role \`${boss}\`, and everybody else, also ${/^[A-Z]+$/.test(r) ? r : `every ${words(r)}`}, does not have it:`, x, [REFUSED]);
      }
      if (how === 'only') { if (!r) return null; const a = only(st, r, v.verbs, t); return a && no ? again(a, no) : a; }
      // "Employees can create requests but not delete them": what everybody may do needs no line, the rest needs a role
      if (no && r && !v.verbs.some(z => z.act) && l.every(y => ev.every(z => free(rule(svc0, y).may[z])))) { const w = verbsAt(model, no); if (w && !w.verbs.some(z => z.act)) return run('never', r, `${w.verbs.map(z => z.w).join(' and ')} ${v.rest}`); }
      // "Managers can approve", "Everybody may create requests"
      if (v.verbs.some(z => z.act) || t.f) return r ? only(st, r, v.verbs, t) : null; let svc = svc0; if (r && l.every(y => ev.every(z => free(rule(svc0, y).may[z])))) { if (EVENTS.every(z => ev.includes(z))) return only(st, r, [{ w: 'maintain', ev: WRITE }], { ...t }); const a = ev.join() === 'READ' ? null : only(st, r, v.verbs, t); return a && no ? again(a, no) : a; }
      l.forEach(y => { const u = rule(svc, y), may = { ...u.may }; ev.forEach(z => { may[z] = r ? (free(may[z]) && (!EVENTS.every(e => ev.includes(e)) || EVENTS.every(e => free(u.may[e]))) ? may[z] : [...may[z].filter(g => g.to !== r), { to: r, of: t.of }]) : anyone(); }); svc = put(svc, y, { may }); }); const a = reply(st, svc, `${r ? `The role \`${r}\`` : 'Everybody who is signed in'} may ${/^do everything$/.test(doing(v.verbs)) ? `do everything${t.xs ? ` with ${about(model, t)}` : ''}` : `${doing(v.verbs)} ${about(model, t)}`} now${t.of === 'team' ? ', but only for their own team' : ''}:`, x, [REFUSED]); return no ? again(a, no, r) : a;
    };
    const again = (a, no, r) => { const w = verbsAt(model, no); if (!w) return a; const b = F.dm.rules(a.state, `${r ? `${words(r)}s cannot` : 'nobody may'} ${w.verbs.map(z => z.w).join(' and ')} ${(t.xs || []).map(y => words(y.e)).join(' and ') || 'it'}`); return b || a; };
    const whoIs = s => whoIn(model, s);
    // "Orders above 1000 need the approval of a manager"
    if ((m = /^(.+?) (?:needs?|requires?|must have|must get|should have|should get) (?:the |an? )?(?:prior |written |extra )?(approval|release|sign-?off|confirmation|permission|ok|okay) (?:of|by|from) (.+)$/.exec(p)) || (m = /^(.+?) (?:needs?|requires?|must have|must get|should have|should get) (?:the |an? )?(.+?)(?:'s|s') (?:approval|release|sign-?off|confirmation|permission|ok|okay)$/.exec(p))) { role = whoIs(m[3] || m[2]); const r = role && role !== 'nobody' && run('only', role, `approve ${m[1]}`); if (r) return r; }
    if ((m = new RegExp(`^(?:only|just|solely) (.+?) ${MAY} (?:also )?(.+)$`).exec(p)) && (role = whoIs(m[1])) !== null) return run('only', role, m[2]);
    if ((m = new RegExp(`^(.+?) (?:${CANT}|${MAY} ${NOT}) (.+)$`).exec(p)) && (role = whoIs(m[1])) !== null) return run('never', role || 'nobody', m[2]);
    if ((m = new RegExp(`^(.+?) ${MAY} (?:only|just) (.+)$`).exec(p)) && (role = whoIs(m[1])) !== null) return run('just', role, m[2]); if ((m = /^(.+?) (?:only|just) ((?:see|read|view|edit|change)\b.+)$/.exec(p)) && (role = whoIs(m[1])) !== null) return run('just', role, m[2]);
    // "Orders can only be deleted by admins", "The salary should only be visible to HR"
    if ((m = new RegExp(`^(.+?) ${MAY} (?:only )?be (.+?) (?:only |just )?by (.+)$`).exec(p)) && (role = whoIs(m[3])) !== null) { const w = verbsAt(model, m[2].replace(/^only /, ''), true); if (w && !w.rest) return run('only', role, `${w.verbs.map(z => z.w).join(' and ')} ${m[1]}`); }
    if ((m = /^(.+?) (?:is|are|should be|must be|may be|can be) (?:only |just )?(?:visible|readable|shown) (?:only |just )?(?:to|for) (?:only )?(.+)$/.exec(p)) && (role = whoIs(m[2])) !== null && /only|just/.test(p)) return run('only', role, `see ${m[1]}`);
    // "Deleting only for admins", "Restrict the approval to managers"
    if ((m = /^(?:the )?([a-z]+(?:ing|al|ion|es))(?: (?:of )?(?!(?:is|are|should|must|may|can)\b)(.+?))? (?:is |are |should be |must be |may be |can be )?(?:only|just) (?:allowed |possible |permitted )?(?:for|by|to) (.+)$/.exec(p)) || (m = /^(?:restrict|limit|allow) (?:the )?([a-z]+(?:ing|al|ion|es))(?: (?:of |to )?(?:the )?(.+?))? (?:only )?(?:to|for) (?:only )?(.+)$/.exec(p))) { role = whoIs(m[3]); const b = baseOf(model, m[1]); if (role && b) return run('only', role, `${b} ${m[2] || ''}`.trim()); }
    if ((m = /^((?:approve|reject|delete|create|change|edit|read)(?: .+?)?) (?:only|just) (?:for|by) (.+)$/.exec(p)) && (role = whoIs(m[2])) !== null) return run('only', role, m[1]);
    if ((m = new RegExp(`^(.+?) ${MAY} (?:also )?(.+)$`).exec(p)) && (role = whoIs(m[1])) !== null && !/ (?:have|be|contain|belong|has) /.test(` ${m[2]} `)) return run('may', role, m[2]);
    // the verb is unknown
    if ((m = new RegExp(`^(?:only|just|solely) (.+?) ${MAY} ([a-z]+)\\b.*$`).exec(p)) && roleOf(model, m[1]) && p.split(' ').length > 3) { const x = middle(model), act = (DOES.find(([, r]) => x.f.some(f => f.list && f.list.some(q => r.test(q)))) || [])[0], y = top(model).find(z => z !== x) || x; return { text: `That sounds like a rule for the service, but I do not know what "${p.slice(m[0].indexOf(` ${m[2]}`, m[1].length) + 1)}" means in this model. Rules that I can write:\n\n${[act ? `Only managers may ${/\(\?:([a-z]+)/.exec(String(act))[1]} ${words(x.e)}` : `Only managers may change ${words(x.e)}`, `Only admins may delete ${words(y.e)}`, `Everybody may only see their own ${words(x.e)}`, 'Make it read-only'].map(l => `- "${l}"`).join('\n')}` }; }
    // "Add a role auditor"
    if ((m = /^(?:add|create|introduce|we need|i need|define) (?:an? |the )?(?:new )?(?:role (?:called |named |for )?["'`]?([a-z][a-z -]*?)["'`]?|["'`]?([a-z][a-z -]*?)["'`]? role)$/.exec(p)) && (role = roleOf(model, m[1] || m[2]))) { const x = words(middle(model).e), w = one(plain(m[1] || m[2])); return { text: `A role is only a name until it has a right. What may a user with the role \`${role}\` do? For example:\n\n- "Only ${F.plural(w)} may delete ${x}"\n- "Only ${F.plural(w)} may see ${x}"\n- "${cap(F.plural(w))} may only see ${x}"\n\nThen I write the rule into the service.` }; }
    return null;
  };
  const readField = (st, t) => F.dm.rules(st, `make the ${words(t.f.n)} of ${words(t.xs[0].e)} read-only`);

  // "Add authorization": a start that fits most services. Everybody sees their own records, one role does the rest
  F.dm.secure = st => {
    const { model } = st, x = middle(model), f = link(model, x), g = { to: '', of: 'own' }, admin = { to: 'Admin', of: '' }, may = { READ: [g, admin], CREATE: [...anyone(), admin], UPDATE: [admin], DELETE: [admin] }, svc = put(svcOf(st), x, { may }), p = people(model);
    return reply(st, svc, 'Two questions: who may call the service, and which records may they see? A start that fits most applications:', x, [`Everybody who is signed in may create ${words(x.e)}, but reads only their own. ${f || x === mailed(model) ? '`$user` is the ID of the signed-in user, here the e-mail address.' : `\`createdBy\` is the user who created the record.${x.log ? '' : ` The field comes with \`managed\`, so **${x.e}** has it now: \`entity ${x.e} : cuid, managed\` in \`db/schema.cds\`. The sample records have no creator, only new ones do.`}`}`, p ? `Mark personal data in **${p.e}** with \`@PersonalData\`, and decide when it is deleted.` : '', 'Change it in plain words: "Only managers may approve", "Nobody may delete orders", "Hide the email".']);
  };
  Object.assign(F.dm, { serviceOf, handlerOf, targetOf, rights: { svcOf, rule, groups, exposed, whose, rolesOf: roles, usersOf, usersJson, toldOf, matrix, isOpen, isRead, planned, roleOf, whoIn, verbsAt, parent, top, face, signedIn, either } });
})();
