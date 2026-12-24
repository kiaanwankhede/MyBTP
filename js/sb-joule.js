/* Joule Studio, classic edition: Joule skills and Joule agents inside the SAP Build project frame, a test mode with a
   timeline, and the runtime that the Joule chat uses for deployed skills and agents. Rebuilt from SAP Help "Joule Studio,
   classic edition" (Create a Joule Skill, Add Activities to the Skill, Send a Response, Use Formulas in Parameter Mappings,
   Set Variables, Manage Joule Condition Multibranches, Mapping Output Parameters, Create a Joule Agent, Add a Tool,
   Add MCP Servers, Test Your Joule Agent, Create a Joule Agent with Vibe Coding) and the tutorial screenshots (Dec 2026). */
'use strict';
(function () {
  const PA = SB.pa; const U = PA.ui; const B = () => S.build; const H = SB.H; const ME = () => S.me.email;
  const JT = 'Joule Agent and Skill';
  const J = SB.joule = { tests: {} };
  Object.assign(PA.KIND, {
    'Joule Skill': { i: 'da', c: 'purple', copy: true, deact: false, ph: 'e.g. Get order details', id: 'e.g. getOrderDetails', d: 'e.g. Get the details of a sales order by its number' },
    'Joule Agent': { i: 'person-placeholder', c: 'purple', copy: true, deact: false, ph: 'e.g. My AI agent', id: 'e.g. myAIAgent', d: 'e.g. An AI agent to automate HR tasks' },
  });
  const ico = (i, c, cls = '') => `<span class="pa-ki ${c} ${cls}">${i === 'chev' ? PA.CHEV : `<ui5-icon name="${i}"></ui5-icon>`}</span>`;
  /* activities of a skill: icon, colour (the "Choose what happens next" tiles) */
  const ST = { 'Run Process': ['chev', 'teal'], 'Call Action': ['connected', 'pink'], 'Run Automation': ['action-settings', 'yellow'], 'Send Message': ['discussion', 'purple'], 'Send Status Update': ['message-information', 'purple'], 'Confirmation Message': ['question-mark', 'purple'], 'Launch Joule Skill': ['da', 'purple'], 'Check Condition': ['split', 'grey'], 'Set Variables': ['source-code', 'grey'] };
  const TILES = [['Run Process', 'chev', 'teal'], ['Call Action', 'connected', 'pink'], ['Run Automation', 'action-settings', 'yellow'], ['Send Response', 'discussion', 'purple'], ['Launch Joule Skill', 'da', 'purple'], ['Check Condition', 'split', 'grey'], ['Set Variables', 'source-code', 'grey']];
  const sIco = (s, cls) => { const t = ST[s.type] || ['product', 'grey']; return ico(t[0], t[1], cls); };
  const TYPES = ['String', 'Number', 'Boolean', 'Date', 'DateTime'];
  const OPS = ['is equal to', 'is not equal to', 'contains', 'does not contain', 'is greater than', 'is less than', 'is empty', 'is not empty'];
  const MTYPES = ['Text', 'Illustrated Message', 'List', 'Card'];
  // the illustrations of the SAP Fiori set (all of them are in vendor/ui5.js), named like the Illustration list of the message editor: "Add People"
  // the badge app of SAP's tutorial (an SAP Build Apps app on a launchpad): MyBTP opens its own Badge Requests app #/badges
  const BADGE_APP = /launchpad\.cfapps\.[a-z0-9]+\.hana\.ondemand\.com\/buildapps/i;
  const ILLUS = Object.fromEntries('Achievement AddPeople BalloonSky BeforeSearch Calculator ChartArea ChartBar ChartBPMNFlow ChartDoughnut ChartFlow ChartOrg CodePlaceholder Company Compass Components Connection DragFilesToUpload EmptyCalendar EmptyContentPane EmptyList ErrorScreen ExternalLink Fingerprint Handshake Help KeyTask Lock Mission NoActivities NoApplications NoChartData NoData NoEntries NoFilterResults NoFlows NoNotifications NoSavedItems NoSearchResults NoTasks NoUsers PageNotFound Radar ReloadScreen RoadMap SearchFolder Secrets Services Settings SimpleBalloon SimpleCheckMark SimpleConnection SimpleEmptyDoc SimpleEmptyList SimpleMagnifier SimpleNotFoundMagnifier SimpleTask Success SuccessCheckMark SuccessHighFive SuccessScreen Survey Systems Teams Tent Tools Tutorials UnableToLoad UploadToCloud'.split(' ').map(n => [n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2'), n]));
  const STATES = ['None', 'Positive', 'Critical', 'Negative', 'Information'];
  const PROV = { Google: ['Google Gemini 35 Flash', 'Google Gemini 38 Flash', 'Google Gemini 35 Flash Lite', 'Google Gemini 25 Flash', 'Google Gemini 25 Pro', 'Google Gemini 25 Flash Lite'], OpenAI: ['GPT-5 Mini Low', 'GPT-5 Minimal', 'GPT-5 Low', 'GPT-5 Auto', 'GPT-54 Low', 'GPT-54 Auto', 'GPT-55 Low', 'GPT-55 Auto', 'GPT-41 Mini', 'GPT-41'], Anthropic: ['Anthropic Claude 45 Haiku', 'Anthropic Claude 46 Sonnet', 'Anthropic Claude 48 Opus', 'Anthropic Claude 45 Sonnet'] };
  const PLAN_DEF = { Google: 'Google Gemini 38 Flash', OpenAI: 'GPT-54 Auto', Anthropic: 'Anthropic Claude 46 Sonnet' };
  const isJ = p => p.type === JT;
  /* update the Design Console count in place: a full re-render on blur would swallow the user's next click */
  const cons = p => { const n = PA.arts(p).filter(a => a.active !== false).flatMap(a => PA.issues(p, a)).length; const t = $('.pa-ctab'); if (t) t.textContent = `Design Console (${n})`; };
  J.cons = cons;
  J.isJ = isJ;

  /* ---------- formulas (Use Formulas in Parameter Mappings) ---------- */
  const d0 = x => { const d = x instanceof Date ? new Date(x) : new Date(String(x)); return isNaN(d) ? new Date() : d; };
  const FN = {
    'String Functions': {
      CharacterCount: ['Returns the character count of the given string value.', ['text'], s => String(s ?? '').length],
      ConcatenateStrings: ['Converts an array of string values to a single string value. Optionally, you can add a separator between each part.', ['values', 'separator'], (a, sep = '') => (Array.isArray(a) ? a : [a]).join(sep)],
      IsEmptyString: ['Returns true if the given string value is empty.', ['text'], s => String(s ?? '') === ''],
      MatchesRegExp: ['Checks if a string value matches a given regular expression.', ['text', 'expression'], (s, r) => { try { return new RegExp(r).test(String(s)); } catch (e) { return false; } }],
      ToLowercase: ['Converts all letters in the given text to lowercase.', ['text'], s => String(s ?? '').toLowerCase()],
      ToUppercase: ['Converts all letters in the given text to uppercase.', ['text'], s => String(s ?? '').toUpperCase()],
      ContainsSubstring: ['Returns true if the given string snippet appears in the target string.', ['text', 'snippet'], (s, x) => String(s ?? '').includes(String(x ?? ''))],
      StringsAreEqual: ['Checks if the two given strings are equal.', ['text1', 'text2'], (a, b) => String(a) === String(b)],
      StringToNumber: ['Converts the given string value into a number value.', ['text'], s => Number(String(s).replace(',', '.'))],
      TrimWhitespace: ['Removes whitespace from the start or end of a string value.', ['text'], s => String(s ?? '').trim()],
    },
    'Number Functions': {
      Add: ['Calculates the sum of two numbers.', ['a', 'b'], (a, b) => +a + +b], Subtract: ['Calculates the difference between two numbers.', ['a', 'b'], (a, b) => +a - +b],
      Multiply: ['Calculates the product of two numbers.', ['a', 'b'], (a, b) => +a * +b], Divide: ['Calculates the quotient of two numbers.', ['a', 'b'], (a, b) => +a / +b],
      IsGreaterThan: ['Checks if the first number is greater than the second number.', ['a', 'b'], (a, b) => +a > +b], IsGreaterThanOrEqual: ['Checks if the first number is greater than or equal to the second number.', ['a', 'b'], (a, b) => +a >= +b],
      IsSmallerThan: ['Checks if the first number is smaller than the second number.', ['a', 'b'], (a, b) => +a < +b], IsSmallerThanOrEqual: ['Checks if the first number is smaller than or equal to the second number.', ['a', 'b'], (a, b) => +a <= +b],
      IsNegative: ['Checks if the given number is negative.', ['a'], a => +a < 0], IsPositive: ['Checks if the given number is positive.', ['a'], a => +a > 0],
      NumbersAreEqual: ['Checks if the two given numbers are equal.', ['a', 'b'], (a, b) => +a === +b], NumberIsWithin: ['Checks if the given number is between two other numbers.', ['number', 'min', 'max'], (n, a, b) => +n >= +a && +n <= +b],
    },
    'Logical Functions': {
      Not: ['Flips a Boolean value from true to false or vice versa.', ['value'], v => !(v === true || v === 'true')],
      And: ['Given an array of fragments that resolve to Boolean values, resolves to true if all resolve to true. Returns false otherwise.', ['values'], a => (Array.isArray(a) ? a : [a]).every(v => v === true || v === 'true')],
      Or: ['Given an array of fragments that resolve to Boolean values, resolves to true if any resolve to true. Returns false otherwise.', ['values'], a => (Array.isArray(a) ? a : [a]).some(v => v === true || v === 'true')],
      ValuesAreEqual: ['Checks if the two given values are equal.', ['a', 'b'], (a, b) => String(a) === String(b)],
    },
    'Array Functions': { ItemCount: ['Counts the number of items in an array.', ['array'], a => Array.isArray(a) ? a.length : a == null || a === '' ? 0 : 1], JoinArrays: ['Joins two arrays into a single array.', ['array1', 'array2'], (a, b) => [].concat(a ?? [], b ?? [])] },
    'Date Functions': {
      Now: ['Returns the current date and time as a DateTime value.', [], () => new Date().toISOString()],
      DateTimeFromISO: ['Parses an ISO 8601 string representation of a date and time into a DateTime value.', ['text'], s => d0(s).toISOString()],
      GetYear: ['Returns the year from a DateTime value.', ['date'], d => d0(d).getFullYear()], GetMonth: ['Returns the month from a DateTime value.', ['date'], d => d0(d).getMonth() + 1], GetDay: ['Returns the day from a DateTime value.', ['date'], d => d0(d).getDate()],
      SetDay: ['Sets the day for a DateTime value.', ['date', 'day'], (d, n) => { const x = d0(d); x.setDate(+n); return x.toISOString(); }], SetMonth: ['Sets the month for a DateTime value.', ['date', 'month'], (d, n) => { const x = d0(d); x.setMonth(+n - 1); return x.toISOString(); }], SetYear: ['Sets the year for a DateTime value.', ['date', 'year'], (d, n) => { const x = d0(d); x.setFullYear(+n); return x.toISOString(); }],
      DifferenceInDays: ['Returns the difference between two DateTime values in days.', ['date1', 'date2'], (a, b) => Math.round((d0(b) - d0(a)) / 864e5)],
      DateTimeToISO: ['Converts a DateTime value to a string in ISO 8601 format.', ['date'], d => d0(d).toISOString()],
      FormatDateTime: ['Converts a DateTime value to a custom string based on the given format.', ['date', 'format'], (d, f = 'yyyy-MM-dd') => { const x = d0(d); const p2 = n => String(n).padStart(2, '0'); return String(f).replace('yyyy', x.getFullYear()).replace('MM', p2(x.getMonth() + 1)).replace('dd', p2(x.getDate())).replace('HH', p2(x.getHours())).replace('mm', p2(x.getMinutes())); }],
      AddYears: ['Adds years to a DateTime value.', ['date', 'years'], (d, n) => { const x = d0(d); x.setFullYear(x.getFullYear() + +n); return x.toISOString(); }], AddMonths: ['Adds months to a DateTime value.', ['date', 'months'], (d, n) => { const x = d0(d); x.setMonth(x.getMonth() + +n); return x.toISOString(); }], AddDays: ['Adds days to a DateTime value.', ['date', 'days'], (d, n) => { const x = d0(d); x.setDate(x.getDate() + +n); return x.toISOString(); }],
      SubtractYears: ['Subtracts years from a DateTime value.', ['date', 'years'], (d, n) => { const x = d0(d); x.setFullYear(x.getFullYear() - +n); return x.toISOString(); }], SubtractMonths: ['Subtracts months from a DateTime value.', ['date', 'months'], (d, n) => { const x = d0(d); x.setMonth(x.getMonth() - +n); return x.toISOString(); }], SubtractDays: ['Subtracts days from a DateTime value.', ['date', 'days'], (d, n) => { const x = d0(d); x.setDate(x.getDate() - +n); return x.toISOString(); }],
    },
  };
  const FNS = Object.assign({}, ...Object.values(FN));
  J.FN = FN;
  /* a formula is "=Fn(arg, ...)"; arguments are ${Group › Field} tokens, "strings", numbers, [arrays] or nested calls */
  function evalFormula(src, get) {
    let i = 0; const s = src.replace(/^=/, '');
    const ws = () => { while (/\s/.test(s[i] || '')) i++; };
    const val = () => {
      ws();
      if (s.startsWith('${', i)) { const j = s.indexOf('}', i); const k = s.slice(i + 2, j); i = j + 1; return get(k); }
      if (s[i] === '"' || s[i] === "'") { const q = s[i]; let j = i + 1; let out = ''; while (j < s.length && s[j] !== q) { out += s[j]; j++; } i = j + 1; return out; }
      if (s[i] === '[') { i++; const arr = []; ws(); if (s[i] === ']') { i++; return arr; } for (;;) { arr.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; break; } throw new Error('Expected ] in the formula'); } return arr; }
      const m = /^(-?\d+(\.\d+)?)/.exec(s.slice(i)); if (m) { i += m[0].length; return +m[0]; }
      const w = /^(true|false)\b/.exec(s.slice(i)); if (w) { i += w[0].length; return w[0] === 'true'; }
      const f = /^([A-Za-z]+)\s*\(/.exec(s.slice(i)); if (f) {
        const def = FNS[f[1]]; if (!def) throw new Error(`Unknown function ${f[1]}`); i += f[0].length; const args = []; ws();
        if (s[i] === ')') i++; else for (;;) { args.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ')') { i++; break; } throw new Error(`Expected ) after the arguments of ${f[1]}`); }
        return def[2](...args);
      }
      throw new Error(`Unexpected "${s.slice(i, i + 12)}" in the formula`);
    };
    const r = val(); ws(); if (i < s.length) throw new Error(`Unexpected "${s.slice(i, i + 12)}" after the formula`); return r;
  }
  J.evalFormula = evalFormula;
  const resolve = (v, get) => { const t = String(v ?? ''); if (t.startsWith('=')) { try { return evalFormula(t, get); } catch (e) { return `#ERROR: ${e.message}`; } } if (/^\$\{[^}]+\}$/.test(t)) return get(t.slice(2, -1)); return t.replace(/\$\{([^}]+)\}/g, (m, k) => { const x = get(k); return x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); }); };
  J.resolve = resolve;

  /* ---------- tree helpers ---------- */
  const lists = s => s.type === 'Check Condition' ? [...s.branches.map(b => [b.name || 'If', b.steps, b]), ['Default', s.def.steps]] : s.type === 'Call Action' && (s.outs || []).length ? [['Success 2XX', s.ok], ...s.outs.map(o => [o.name, o.steps, o])] : [];
  function walk(list, fn) { (list || []).forEach(s => { fn(s); lists(s).forEach(l => walk(l[1], fn)); }); }
  function find(list, id) { for (let i = 0; i < (list || []).length; i++) { const s = list[i]; if (s.id === id) return { s, list, i }; for (const l of lists(s)) { const r = find(l[1], id); if (r) return r; } } return null; }
  const allSteps = a => { const l = []; walk(a.steps, s => l.push(s)); return l; };
  const mk = (type, name, cfg = {}) => { const s = { id: uid('s'), type, name, cfg }; if (type === 'Check Condition') { s.branches = [{ id: uid('b'), name: 'Condition 1', rules: [{ l: '', op: 'is equal to', r: '' }], steps: [] }]; s.def = { steps: [] }; } if (type === 'Call Action') { s.ok = []; s.outs = []; } return s; };

  /* ---------- library lookups: actions, processes, automations ---------- */
  const actProj = id => (B().actions || []).find(x => x.id === id);
  const actOf = s => { const x = actProj(s.cfg.proj); return x && (x.acts || []).find(y => y.id === s.cfg.act); };
  const flat = (fields, pre = '') => (fields || []).flatMap(f => f.children && f.children.length ? flat(f.children, pre + f.key + '.') : [{ k: pre + f.key, t: f.type }]);
  const resultFields = ac => { const body = (ac.outputs[ac.out] || { body: [] }).body; const top = body.length === 1 && body[0].children && body[0].children.length ? (body[0].children.length === 1 && body[0].children[0].children ? body[0].children[0].children : body[0].children) : body; return flat(top); };
  // an operation of a service may return one record with a list in it: that is no list of records
  const isListAct = ac => ((ac.outputs[ac.out] || { body: [] }).body).some(f => (f.type === 'array' && (ac.set !== '' || f.key === 'value')) || (f.children || []).some(c => c.type === 'array'));
  const actInputs = ac => [...ac.input.params.filter(x => !x.static && !x.key.startsWith('$')).map(x => ({ key: x.key, req: x.req, t: x.type })), ...ac.input.params.filter(x => ['$top', '$filter', '$select'].includes(x.key)).map(x => ({ key: x.key, req: false, t: x.type })), ...flat(ac.input.body).map(f => ({ key: f.k, req: false, t: f.t }))];
  // Joule Studio lists the processes of the library: the latest version of a process project that was published to the library
  // (lobby › project › Versions › … › Publish to Library), not every released one
  const pubV = x => (x.versions || []).slice().reverse().find(v => v.pub);
  const libProcs = () => B().projects.filter(x => x.type === 'Process' && pubV(x)).flatMap(x => { const v = pubV(x); return (v.snap || x.artifacts).filter(a => a.kind === 'Process').map(a => ({ p: x, a, v })); });
  const libAutos = () => B().projects.filter(x => ['Process', 'Automation'].includes(x.type) && (x.versions || []).length).flatMap(x => ((x.versions.at(-1).snap) || x.artifacts).filter(a => a.kind === 'Automation').map(a => ({ p: x, a, v: x.versions.at(-1) })));
  const procIO = a => ({ ins: ((a.vars || {}).inputs || []).map(i => ({ key: i.name, req: i.req, t: i.type })), outs: ((a.vars || {}).outputs || []).map(i => ({ k: i.name, t: i.type })) });
  const autoIO = a => ({ ins: ((a.io || {}).in || []).map(i => ({ key: i.name, req: !!i.req, t: i.type })), outs: ((a.io || {}).out || []).map(i => ({ k: i.name, t: i.type })) });
  const refOf = (p, s) => {
    if (s.type === 'Run Process') return libProcs().find(x => x.a.id === s.cfg.ref);
    if (s.type === 'Run Automation') return libAutos().find(x => x.a.id === s.cfg.ref) || (p.artifacts.find(x => x.id === s.cfg.ref) ? { a: p.artifacts.find(x => x.id === s.cfg.ref), p } : null);
    if (s.type === 'Launch Joule Skill') { const a = PA.arts(p).find(x => x.id === s.cfg.ref) || p.artifacts.find(x => x.id === s.cfg.ref); return a ? { a, p } : null; }
    return null;
  };
  const stepIO = (p, s) => {
    if (s.type === 'Call Action') { const ac = actOf(s); return ac ? { ins: actInputs(ac), outs: [...(isListAct(ac) ? [{ k: 'results', t: 'list' }] : []), ...resultFields(ac), { k: 'Status Code', t: 'number' }] } : { ins: [], outs: [] }; }
    const r = refOf(p, s); if (!r) return { ins: [], outs: [] };
    if (s.type === 'Run Process') { const io = procIO(r.a); return { ins: io.ins, outs: s.cfg.wait ? io.outs : [] }; }
    if (s.type === 'Run Automation') { const io = autoIO(r.a); return { ins: io.ins, outs: s.cfg.wait ? io.outs : [] }; }
    if (s.type === 'Launch Joule Skill') return { ins: (r.a.ins || []).map(i => ({ key: i.name, req: i.req, t: 'String' })), outs: (r.a.outs || []).map(o => ({ k: o.name, t: o.type })) };
    return { ins: [], outs: [] };
  };

  /* ---------- skill content: what a value can be bound to ---------- */
  const META = [['User\'s unique ID', 'String'], ['User\'s email', 'String'], ['User\'s first name', 'String'], ['User\'s last name', 'String'], ['User\'s language', 'String'], ['Current date', 'DateTime']];
  function content(p, a, upTo) {
    const g = []; const add = (group, icon, items) => { if (items.length) g.push({ group, icon, items: items.map(x => Object.assign({ k: `${group} › ${x.l}` }, x)) }); };
    add('Skill Inputs', 'da', (a.ins || []).map(i => ({ l: i.name, t: 'String' })));
    add('Skill Variables', 'source-code', (a.vars || []).map(i => ({ l: i.name, t: i.type })));
    for (const s of allSteps(a)) { if (s.id === upTo) break; const io = stepIO(p, s); add(s.name, (ST[s.type] || ['product'])[0], io.outs.map(o => ({ l: o.k, t: o.t }))); }
    add('Skill Metadata', 'hint', META.map(([l, t]) => ({ l, t })));
    return g;
  }
  J.content = content;
  function bindMenu(p, a, s, el, set, withFormula = true) {
    const g = content(p, a, s && s.id);
    showMenu(el, [...(withFormula ? [{ label: 'Apply a formula', icon: 'fx', fn: () => formulaDlg(p, a, s, '', set) }, null] : []), ...g.flatMap((x, i) => [...(i ? [null] : []), { label: x.group, disabled: true }, ...x.items.map(it => ({ label: '    ' + it.l, icon: x.icon === 'chev' ? 'process' : x.icon, fn: () => set('${' + it.k + '}') }))])]);
  }
  function bindInput(p, a, s, id, val, set, o = {}) {
    const isF = String(val || '').startsWith('=');
    return `<ui5-input id="${id}" class="${isF ? 'js-fx' : ''}" value="${esc(val || '')}" ${o.ro ? 'readonly' : ''} placeholder="${esc(o.ph || '')}" ${o.err ? 'value-state="Negative"' : ''} data-inp="${cb(el => { set(el.value, false); if (o.err !== undefined) el.valueState = el.value.trim() || !o.err ? 'None' : 'Negative'; cons(p); })}">${o.ro ? '' : `<ui5-icon slot="icon" name="${isF ? 'fx' : o.num ? 'number-sign' : 'text'}" interactive tooltip="${isF ? 'Edit formula' : 'Select from skill content'}" data-cb="${cb((el, e) => { e && e.stopPropagation && e.stopPropagation(); if (isF) formulaDlg(p, a, s, val, v => set(v, true)); else bindMenu(p, a, s, el, v => { const inp = $('#' + id); const nv = o.append ? (inp.value ? inp.value + ' ' : '') + v : v; set(nv, true); }); })}"></ui5-icon>`}${o.err ? `<div slot="valueStateMessage">${esc(o.err)}</div>` : ''}</ui5-input>`;
  }
  J.bindInput = bindInput;
  const fl = (label, html, o = {}) => `<div class="pe-f"><ui5-label ${o.req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${o.info ? `<ui5-icon class="pe-info" name="information" tooltip="${esc(o.info)}"></ui5-icon>` : ''}${html}${o.hint ? `<div class="pe-hint">${o.hint}</div>` : ''}</div>`;

  /* the formula editor: skill content on the left, functions in the middle, the summary of the chosen function on the right */
  function formulaDlg(p, a, s, cur, done) {
    let fn = null; let cat = 'String Functions'; let text = String(cur || '').startsWith('=') ? cur : '='; let test = '';
    const { d, close } = dialogShell('Formula Editor', 'xl');
    const draw = () => {
      const g = content(p, a, s && s.id);
      d.innerHTML = `<div class="jf-grid"><div class="jf-col"><h4>Skill Content</h4>${g.map(x => `<div class="jf-g">${esc(x.group)}</div>${x.items.map(it => `<div class="jf-it jfTok" data-k="${esc(it.k)}"><ui5-icon name="${/number|integer/i.test(it.t) ? 'number-sign' : /date/i.test(it.t) ? 'calendar' : 'text'}"></ui5-icon>${esc(it.l)}</div>`).join('')}`).join('')}</div>
        <div class="jf-col"><ui5-select id="jfCat">${Object.keys(FN).map(c => `<ui5-option value="${c}" ${c === cat ? 'selected' : ''}>${c}</ui5-option>`).join('')}</ui5-select>${Object.keys(FN[cat]).map(f => `<div class="jf-it jfFn ${fn === f ? 'on' : ''}" data-f="${f}"><b>${f}</b></div>`).join('')}</div>
        <div class="jf-col"><h4>${fn ? esc(fn) : 'Summary'}</h4>${fn ? `<p>${esc(FNS[fn][0])}</p><p class="mono small">${fn}(${FNS[fn][1].join(', ')})</p><ui5-button id="jfIns" icon="add">Insert</ui5-button>` : '<p class="muted">Select a function to see what it does. Select skill content to add it to the formula.</p>'}</div></div>
        <ui5-label show-colon>Formula</ui5-label><ui5-textarea id="jfTxt" class="pa-wide mono" rows="3" value="${esc(text)}"></ui5-textarea>
        <div class="jf-test"><ui5-button id="jfTest" design="Transparent" icon="media-play">Check Formula</ui5-button><span class="mono small">${esc(test)}</span></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="jfApply">Apply</ui5-button><ui5-button design="Transparent" id="jfX">Cancel</ui5-button></div>`;
      const ta = $('#jfTxt', d); ta.addEventListener('input', () => { text = ta.value; });
      const ins = t => { const el = ta.shadowRoot && ta.shadowRoot.querySelector('textarea'); const pos = el ? el.selectionStart : text.length; text = text.slice(0, pos) + t + text.slice(pos); draw(); };
      $('#jfCat', d).addEventListener('change', e => { cat = e.target.selectedOption.value; fn = null; draw(); });
      $$('.jfFn', d).forEach(el => el.addEventListener('click', () => { fn = el.dataset.f; draw(); }));
      $$('.jfTok', d).forEach(el => el.addEventListener('click', () => ins('${' + el.dataset.k + '}')));
      $('#jfIns', d)?.addEventListener('click', () => ins(`${fn}(${FNS[fn][1].map(() => '').join(', ')})`));
      $('#jfTest', d).addEventListener('click', () => { const sample = k => /date/i.test(k) ? new Date().toISOString() : /id|number|quantity|amount/i.test(k) ? '1003764' : 'John'; try { const r = evalFormula(text, sample); test = `Result with sample values: ${JSON.stringify(r)}`; } catch (e) { test = e.message; } draw(); });
      $('#jfX', d).addEventListener('click', close);
      $('#jfApply', d).addEventListener('click', () => { try { if (text.trim() !== '=' && text.trim()) evalFormula(text, () => '1'); } catch (e) { if (!/Unknown function|Unexpected|Expected/.test(e.message)) { /* runtime-only errors are fine */ } else { test = e.message; draw(); return; } } close(); done(text.trim() === '=' ? '' : text.trim()); });
    };
    draw();
  }

  /* ---------- upgrade old Joule projects to the new model ---------- */
  function ensureSeed() {
    if (SB.actEnsure) SB.actEnsure();
    const b = B(); if (b.jsV === 2) return; b.jsV = 2;
    if (!b.actions.some(x => x.name === 'tutorial_BadgeRequestsService') && SB.actMk) {
      const ops = SB.actOps('badge'); const pick = n => ops.find(o => o.name === n);
      b.actions.push({ id: 'ap-badge', name: 'tutorial_BadgeRequestsService', desc: 'Actions of the CAP badge request service used in the Joule skill tutorial.', source: 'SAP Cloud Application Programming Model', dest: 'BADGE_REQUESTS', spec: 'badge', status: 'Published', created: Date.now() - 29 * 864e5, by: ME(), updated: Date.now() - 28 * 864e5, versions: [{ v: '1.0.0', notes: 'First release', at: Date.now() - 28 * 864e5 }], members: [{ email: ME(), auth: 'Administrator' }], settings: { csrf: true, csrfEp: '', resPath: '' }, tags: ['tutorial'], pubV: '1.0.0',
        acts: ['Get entities from Badges', 'Get entity from Badges by key', 'Invoke action createBadge', 'Delete entity from Badges'].map(n => pick(n)).filter(Boolean).map(o => SB.actMk(o, 'badge')) });
    }
  }
  function normSkill(p, a) {
    if (a.jv === 2) return;
    ensureSeed();
    a.ins = a.ins || (a.inputs || []).map(i => ({ name: i.name, ident: PA.identOf(i.name), desc: i.desc || i.name.replace(/([a-z])([A-Z])/g, '$1 $2'), req: !!i.req }));
    a.outs = a.outs || (a.outputs || []).map(o => ({ name: o.name, ident: PA.identOf(o.name), desc: o.desc || o.name, type: o.type || 'String', req: !!o.req, list: !!o.list }));
    a.vars = Array.isArray(a.vars) ? a.vars : []; a.endMap = a.endMap || {}; a.genResp = a.genResp !== false; a.direct = a.direct !== false; a.starter = a.starter || null;
    const conv = s => {
      s.cfg = s.cfg || {};
      if (s.type === 'Call Action' && !s.cfg.proj) { const want = String(s.cfg.action || '').replace(/^(GET|POST|PUT|PATCH|DELETE)\s+/, ''); for (const x of B().actions || []) { const ac = (x.acts || []).find(y => y.name === want); if (ac) { s.cfg = { proj: x.id, act: ac.id, dest: s.cfg.dest || '', map: {} }; if (ac.name === 'Invoke action createBadge') Object.assign(s.cfg.map, { status: 'REQUESTED', firstname: '${Skill Inputs › FirstName}', businesspartnerId: '${Skill Inputs › EmployeeID}' }); break; } } s.ok = s.ok || []; s.outs = s.outs || []; }
      if (s.type === 'Call Action') { s.ok = s.ok || []; s.outs = s.outs || []; s.cfg.map = s.cfg.map || {}; }
      if (s.type === 'Send Message' && !s.cfg.msg) s.cfg = { msg: { type: 'Text', text: String(s.cfg.text || s.name).replace(/\{\{(\w+)\}\}/g, '${Skill Inputs › $1}'), buttons: [] } };
      if (s.type === 'Check Condition' && !s.branches) { s.branches = [{ id: uid('b'), name: 'Condition 1', rules: [{ l: '', op: 'is equal to', r: '' }], steps: [] }]; s.def = { steps: [] }; }
      if (s.type === 'Set Variables') s.cfg.sets = s.cfg.sets || [];
      if (s.type === 'Launch Joule Skill' && s.cfg.skill && !s.cfg.ref) { const t = p.artifacts.find(x => x.name === s.cfg.skill); if (t) s.cfg.ref = t.id; }
      if (['Run Process', 'Run Automation', 'Launch Joule Skill'].includes(s.type)) s.cfg.map = s.cfg.map || {};
      lists(s).forEach(l => l[1].forEach(conv));
    };
    a.steps = a.steps || []; a.steps.forEach(conv);
    if (a.outs.length && a.ident === 'createBadge' && !Object.keys(a.endMap).length) { const st = a.steps.find(s => s.type === 'Call Action'); if (st) a.endMap[a.outs[0].ident] = '${' + st.name + ' › ID}'; }
    delete a.inputs; delete a.outputs; a.jv = 2;
  }
  function normAgent(p, a) {
    if (a.jv === 2) return;
    const m = a.model || {}; const prov = PROV[m.provider] ? m.provider : 'Google';
    a.model = { provider: prov, base: PROV[prov].includes(m.base) ? m.base : PROV[prov][0], adv: PROV[prov].includes(m.adv) ? m.adv : PLAN_DEF[prov], backup: !!m.backup, bProvider: m.bProvider || (prov === 'OpenAI' ? 'Anthropic' : 'OpenAI'), bBase: m.bBase || '', bAdv: m.bAdv || '', steps: m.steps || 20, pre: m.pre !== false, post: m.post !== false };
    a.expertise = a.expertise || ''; a.instructions = a.instructions || ''; a.context = a.context || '';
    a.tools = (a.tools || []).map(t => Object.assign({ id: uid('t'), desc: t.desc || t.name, ref: t.ref || '' }, t)); a.tools.forEach(t => { if (t.kind === 'Joule Skill' && !t.ref) { const s = p.artifacts.find(x => x.kind === 'Joule Skill' && x.name === t.name); if (s) t.ref = s.id; } });
    a.mcp = a.mcp || []; a.output = a.output || { format: 'Text', interpret: true }; a.jv = 2;
  }
  PA.normJoule = p => { ensureSeed(); p.artifacts.filter(a => a.kind === 'Joule Skill').forEach(a => walk(a.steps, s => { if (s.type === 'Call Action') { const x = actProj(s.cfg.proj); if (x) PA.addDep(p, { name: x.name, version: x.pubV || (x.versions.at(-1) || {}).v || '1.0.0', type: 'Actions', desc: x.desc }); } })); p.artifacts.forEach(a => { if (a.kind === 'Joule Skill') normSkill(p, a); if (a.kind === 'Joule Agent') normAgent(p, a); }); if (!p.envVars.some(v => v.type === 'Destination') && p.artifacts.some(a => a.kind === 'Joule Skill' && allSteps(a).some(s => s.type === 'Call Action' && s.cfg.dest))) { const dests = [...new Set(p.artifacts.flatMap(a => a.kind === 'Joule Skill' ? allSteps(a).filter(s => s.type === 'Call Action' && s.cfg.dest).map(s => s.cfg.dest) : []))]; dests.forEach(dn => p.envVars.push({ ident: dn, desc: '', type: 'Destination' })); } };
  const initOther0 = PA.initOther;
  PA.initOther = (p, a) => {
    if (a.kind === 'Joule Skill' && (a.steps || a.inputs)) normSkill(p, a);
    else if (a.kind === 'Joule Agent' && a.model) normAgent(p, a);
    else if (a.kind === 'Joule Skill') Object.assign(a, { ins: [], outs: [], vars: [], steps: [], endMap: {}, genResp: true, direct: true, starter: null, jv: 2 });
    else if (a.kind === 'Joule Agent') Object.assign(a, { expertise: '', instructions: '', context: '', model: { provider: 'Google', base: PROV.Google[0], adv: PLAN_DEF.Google, backup: false, bProvider: 'OpenAI', bBase: '', bAdv: '', steps: 20, pre: true, post: true }, tools: [], mcp: [], output: { format: 'Text', interpret: true }, jv: 2 });
    else if (initOther0) initOther0(p, a);
  };

  /* ---------- design console ---------- */
  const ruleOk = r => r.l && (/empty/.test(r.op) || String(r.r).trim() !== '');
  PA.check['Joule Skill'] = (p, a) => {
    const out = []; const add = (s, msg, lvl) => out.push({ step: s ? s.id : null, where: s ? s.name : '', msg, lvl });
    if (!String(a.desc || '').trim()) add(null, 'Description is required. Joule uses it to trigger the skill.');
    (a.ins || []).filter(i => !String(i.desc || '').trim() || !String(i.name || '').trim()).forEach(i => add(null, `Skill input "${i.name || '?'}" needs a name and a description`));
    if (!(a.steps || []).length) add(null, 'Your Joule skill must contain at least one activity');
    if ((a.outs || []).some(o => o.req && !String(a.endMap[o.ident] || '').trim())) out.push({ step: 'end', where: 'End', msg: "Your EndEvent output isn't connected" });
    if (!a.genResp && !allSteps(a).some(s => s.type === 'Send Message')) add(null, 'You have deactivated the generated response, so you need to add a send message step before the end of the skill.', 'warn');
    walk(a.steps, s => {
      const c = s.cfg;
      if (s.type === 'Call Action') { const ac = actOf(s); if (!ac) add(s, 'The action was not found in the library'); else { if (!c.dest) add(s, 'Destination variable is required'); actInputs(ac).filter(x => x.req && !String((c.map || {})[x.key] || '').trim()).forEach(x => add(s, `Input "${x.key}" is required`)); } }
      if (['Run Process', 'Run Automation', 'Launch Joule Skill'].includes(s.type)) { if (!refOf(p, s)) add(s, `Select ${s.type === 'Run Process' ? 'a process' : s.type === 'Run Automation' ? 'an automation' : 'a skill'}`); else stepIO(p, s).ins.filter(x => x.req && !String((c.map || {})[x.key] || '').trim()).forEach(x => add(s, `Input "${x.key}" is required`)); }
      if (s.type === 'Send Message') { const m = c.msg || {}; if (!String(m.text || '').trim()) add(s, 'Text is required'); if (m.type !== 'Text' && !String(m.title || '').trim()) add(s, 'Title is required'); }
      if (s.type === 'Send Status Update' && !String((c.msg || {}).text || '').trim()) add(s, 'Message is required');
      if (s.type === 'Confirmation Message' && (!String((c.msg || {}).title || '').trim() || !String((c.msg || {}).text || '').trim())) add(s, 'Title and text are required');
      if (s.type === 'Check Condition') s.branches.forEach(b => { if (!b.rules.length || b.rules.some(r => !ruleOk(r))) add(s, `Condition of branch "${b.name}" is incomplete`); });
      if (s.type === 'Set Variables' && (c.sets || []).some(x => !x.v)) add(s, 'Select a variable for every row');
    });
    return out;
  };
  PA.check['Joule Agent'] = (p, a) => {
    const out = []; const add = (msg, lvl) => out.push({ step: null, where: '', msg, lvl });
    if (!String(a.desc || '').trim()) add('Description is required. Joule uses it to pick the agent.');
    if (!String(a.expertise || '').trim()) add('Expertise is required');
    if (!String(a.instructions || '').trim()) add('Instructions are required');
    if (!a.tools.length && !a.mcp.length) add('The agent has no tools. Add at least one tool so that it can act.', 'warn');
    a.mcp.filter(x => !SB.mcp.dests().includes(x.dest)).forEach(x => add(`MCP server "${x.name}": the destination ${x.dest} is not available for MCP servers`, 'warn'));
    a.tools.filter(t => t.kind === 'Joule Skill' && !p.artifacts.some(x => x.id === t.ref)).forEach(t => add(`Tool "${t.name}": the skill was deleted`));
    if (a.output.format === 'Data Type' && !a.output.dt) add('Agent Output: select a data type');
    return out;
  };

  /* ===================================================== the skill editor ===================================================== */
  PA.editors['Joule Skill'] = (p, a, ro) => {
    normSkill(p, a);
    const selId = U.sel[a.id];
    const iss = PA.check['Joule Skill'](p, a);
    const endErr = iss.some(x => x.step === 'end');
    const canvas = `<div class="pe-zoomwrap"><div class="pe-flow" style="transform:scale(${U.zoom / 100})">
      <div class="pe-trig js-trig ${!selId || selId === 'trigger' ? 'sel' : ''}" data-cb="${cb(() => { U.sel[a.id] = 'trigger'; U.panel = true; U.smart = null; render(); })}"><div class="js-trow">${ico('da', 'purple', 'md')}<div><span class="pe-ttag">Trigger</span><div>When a scenario is called</div></div></div></div>
      ${flow(p, a, a.steps, 'main', ro, selId, iss)}
      <div class="pe-node js-end ${selId === 'end' ? 'sel' : ''} ${endErr ? 'err' : ''}" data-cb="${cb(() => { U.sel[a.id] = 'end'; U.panel = true; U.smart = null; render(); })}">${endErr ? '<ui5-icon class="js-endw" name="alert"></ui5-icon>' : ''}<span class="pa-ki grey"><ui5-icon name="stop"></ui5-icon></span><span class="pe-nn">End</span></div></div></div>`;
    const ctrls = `<div class="pe-ctrl"><div class="pe-zoom"><ui5-button design="Transparent" icon="add" tooltip="Zoom in" data-cb="${cb(() => { U.zoom = Math.min(200, U.zoom + 10); render(); })}"></ui5-button><ui5-button design="Transparent" class="pe-zpct" data-cb="${cb(el => showMenu(el, [50, 75, 100, 125, 150].map(z => ({ label: z + '%', fn: () => { U.zoom = z; render(); } }))))}">${U.zoom}%</ui5-button><ui5-button design="Transparent" icon="less" tooltip="Zoom out" data-cb="${cb(() => { U.zoom = Math.max(30, U.zoom - 10); render(); })}"></ui5-button></div>
      <ui5-button id="peToggle" icon="${U.panel ? 'navigation-right-arrow' : 'navigation-left-arrow'}" tooltip="${U.panel ? 'Close Skill Panel' : 'Open Skill Panel'}" data-cb="${cb(() => { U.panel = !U.panel; render(); })}"></ui5-button></div>`;
    const tool = `<div class="pe-tool"><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${ro || !selId || ['trigger', 'end'].includes(selId) ? 'disabled' : ''} data-cb="${cb(() => delStep(p, a, selId))}"></ui5-button><span class="grow"></span>
      <span class="pe-lock">${ro ? 'This version is read-only.' : "Other users won't be able to edit this artifact while you're editing it."}</span><ui5-button design="Transparent" icon="da" id="jsDown" data-cb="${cb(() => download(a))}">Download</ui5-button><span id="paSaveSlot">${ro ? '' : PA.saveBtn(p, a)}</span></div>`;
    return PA.frame(p, a.id, tool + `<div class="pe-main"><div class="pe-canvas" data-cb="${cb((el, e) => { if (e.target === el || e.target.classList.contains('pe-zoomwrap')) { U.sel[a.id] = null; U.smart = null; render(); } })}">${canvas}${ctrls}</div>${U.panel ? `<div class="pe-side">${side(p, a, ro, selId)}</div>` : ''}</div>`, { cls: 'pe', testConsole: J.consoleOf(p) });
  };
  function download(a) { const blob = new Blob([JSON.stringify({ name: a.name, identifier: a.ident, description: a.desc, inputs: a.ins, outputs: a.outs, variables: a.vars, activities: a.steps }, null, 2)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = `${a.ident || 'skill'}.json`; l.click(); toast(`${a.ident}.json downloaded`); }
  function done(p, a, msg) { PA.dirty(p, a); PA.touch(p, a); save(); render(); if (msg) toast(msg); }
  function flow(p, a, list, key, ro, selId, iss) {
    let h = plus(p, a, list, key, 0, ro);
    list.forEach((s, i) => { h += node(p, a, s, ro, selId, iss) + plus(p, a, list, key, i + 1, ro); });
    return `<div class="pe-list">${h}</div>`;
  }
  function node(p, a, s, ro, selId, iss) {
    const e = iss.filter(x => x.step === s.id);
    const n = `<div class="pe-node ${selId === s.id ? 'sel' : ''}" data-id="${s.id}" data-cb="${cb((el, ev) => { if (ev.target.closest('.pe-more')) return; U.sel[a.id] = s.id; U.panel = true; U.smart = null; U.stab = 'General'; render(); })}">${sIco(s)}<span class="pe-nn">${esc(s.name)}</span>${e.length ? `<ui5-icon class="pe-nerr" name="${e.every(x => x.lvl === 'warn') ? 'alert' : 'error'}" tooltip="${esc(e.map(x => x.msg).join('\n'))}"></ui5-icon>` : ''}
      ${ro ? '' : `<ui5-button class="pe-more" design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Move Up', icon: 'navigation-up-arrow', fn: () => move(p, a, s, -1) }, { label: 'Move Down', icon: 'navigation-down-arrow', fn: () => move(p, a, s, 1) }, { label: 'Delete', icon: 'delete', fn: () => delStep(p, a, s.id) }]))}"></ui5-button>`}</div>`;
    const ls = lists(s); if (!ls.length) return n;
    const addBr = s.type === 'Check Condition' && !ro && s.branches.length < 10 ? `<ui5-button class="pe-addbr" design="Transparent" icon="add" data-cb="${cb(() => { s.branches.push({ id: uid('b'), name: `Condition ${s.branches.length + 1}`, rules: [{ l: '', op: 'is equal to', r: '' }], steps: [] }); done(p, a); })}">Add Branch</ui5-button>` : '';
    return `<div class="pe-gw"><div class="pe-gwn">${n}${addBr}</div><div class="pe-brs">${ls.map(([label, l, b], i) => `<div class="pe-br"><span class="pe-bl ${label === 'Default' ? 'def' : ''}" ${b && !ro && s.type === 'Check Condition' ? `data-cb="${cb(() => condDlg(p, a, s, b))}"` : ''}>${esc(label)}</span>${flow(p, a, l, `${s.id}:${i}`, ro, selId, iss)}<div class="pe-bline"></div><span class="pe-bb"></span></div>`).join('')}</div><div class="pe-conn"></div></div>`;
  }
  function move(p, a, s, d) { const f = find(a.steps, s.id); const j = f.i + d; if (j < 0 || j >= f.list.length) { toast(d < 0 ? 'This is the first activity of its flow' : 'This is the last activity of its flow'); return; } f.list.splice(f.i, 1); f.list.splice(j, 0, s); done(p, a); }
  function delStep(p, a, id) {
    const f = find(a.steps, id); if (!f) return;
    const inner = lists(f.s).reduce((n, l) => n + l[1].length, 0);
    const doIt = () => { f.list.splice(f.i, 1); U.sel[a.id] = null; done(p, a, `${f.s.name} deleted`); };
    if (inner) confirmDlg('Delete Activity', `<b>${esc(f.s.name)}</b> contains ${plural(inner, 'activity')} in its branches. They are deleted too.`, doIt, 'Delete', true); else doIt();
  }
  function plus(p, a, list, key, idx, ro) {
    if (ro) return '<div class="pe-conn"></div>';
    const open = U.smart && U.smart.aid === a.id && U.smart.key === key && U.smart.idx === idx;
    return `<div class="pe-conn"></div>${open ? smart(p, a, list, idx) : `<div class="pe-plus"><ui5-button design="Transparent" icon="add" class="pe-plusb" tooltip="Add Activity" data-cb="${cb(() => { U.smart = { aid: a.id, key, idx, sub: null, q: '' }; render(); })}"></ui5-button></div><div class="pe-conn"></div>`}`;
  }
  function smart(p, a, list, idx) {
    const sm = U.smart; const close = `<ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { U.smart = null; render(); })}"></ui5-button>`;
    const insert = s => { list.splice(idx, 0, s); U.smart = null; U.sel[a.id] = s.id; U.panel = true; U.stab = 'General'; done(p, a); };
    if (!sm.sub) {
      const l = TILES.filter(t => !sm.q || t[0].toLowerCase().includes(sm.q.toLowerCase()));
      return `<div class="pe-smart" id="peSmart"><div class="pe-smh"><b>Choose what happens next</b><span class="grow"></span>${close}</div>
        <ui5-input id="smQ" class="pa-wide" placeholder="Search" value="${esc(sm.q)}" data-inp="${cb(el => { sm.q = el.value; clearTimeout(J._sq); J._sq = setTimeout(() => { render(); const i = $('#smQ'); if (i) i.focus(); }, 200); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="pe-sml">All</div><div class="pe-tiles">${l.map(([t, i, c]) => `<div class="pe-tile" data-tile="${esc(t)}" data-cb="${cb(() => pickTile(p, a, t, insert))}">${ico(i, c, 'lg')}<span>${esc(t)}</span></div>`).join('') || '<div class="muted">No match</div>'}</div></div>`;
    }
    const opts = subOpts(p, a, sm.sub, insert);
    return `<div class="pe-smart" id="peSmart"><div class="pe-smh"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" data-cb="${cb(() => { sm.sub = null; render(); })}"></ui5-button><b>${esc(sm.sub === 'Call Action' ? 'Action' : sm.sub)}</b><span class="grow"></span>${close}</div>
      <div class="pe-opts">${opts.map(o => o.head ? `<div class="pe-sml">${esc(o.head)}</div>` : o.html ? o.html : `<div class="pe-opt" data-opt="${esc(o.l)}" data-cb="${cb(o.fn)}">${ico(o.i[0], o.i[1], 'md')}<div><b>${esc(o.l)}</b>${o.d ? `<div class="small muted">${esc(o.d)}</div>` : ''}</div></div>`).join('')}</div></div>`;
  }
  function pickTile(p, a, t, insert) {
    if (t === 'Check Condition') return insert(mk('Check Condition', 'Check Condition'));
    if (t === 'Set Variables') return insert(mk('Set Variables', 'Set Variables', { sets: [] }));
    U.smart.sub = t; render();
  }
  function subOpts(p, a, t, insert) {
    if (t === 'Send Response') return [{ l: 'Send Message', d: 'The message Joule shows, for example after the skill is complete', i: ['discussion', 'purple'], fn: () => insert(mk('Send Message', 'Send Message', { msg: { type: 'Text', text: '', buttons: [] } })) },
      { l: 'Send Status Update', d: "Informs users about Joule's current activity, such as a long-running API call", i: ['message-information', 'purple'], fn: () => insert(mk('Send Status Update', 'Send Status Update', { msg: { text: '' } })) },
      { l: 'Confirmation Message', d: 'Users review and confirm the request before it is sent', i: ['question-mark', 'purple'], fn: () => insert(mk('Confirmation Message', 'Confirmation Message', { msg: { title: '', text: '', ok: 'Confirm', no: 'Cancel' } })) }];
    if (t === 'Call Action') {
      const pub = (B().actions || []).filter(x => x.status === 'Published'); const q = (U.smart.q2 || '').toLowerCase();
      const acts = pub.flatMap(x => (x.acts || []).map(ac => ({ x, ac }))).filter(({ x, ac }) => !q || (ac.name + ' ' + x.name).toLowerCase().includes(q));
      return [{ html: `<div class="js-browse"><ui5-link id="jsBrowse" data-cb="${cb(() => actionLib(p, a, false, insert))}"><ui5-icon name="sys-find"></ui5-icon> Browse All Actions</ui5-link><ui5-link data-cb="${cb(() => actionLib(p, a, true, insert))}"><ui5-icon name="sys-find"></ui5-icon> Browse All RFC Actions</ui5-link></div><ui5-input id="jsAq" class="pa-wide" placeholder="Search" value="${esc(U.smart.q2 || '')}" data-chg="${cb(el => { U.smart.q2 = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` }, { head: 'Available Actions' },
        ...(acts.length ? acts.slice(0, 6).map(({ x, ac }) => ({ l: ac.name, d: `${ac.method} · ${x.name}`, i: ['connected', 'pink'], fn: () => addAction(p, x, ac, insert) })) : [{ html: illus('NoData', 'No Action Available Yet', 'Start by creating a Blank Action', `<ui5-button data-cb="${cb(() => go(H('actions')))}">Create</ui5-button>`, 'Spot') }])];
    }
    if (t === 'Run Process') { const l = libProcs(); return l.length ? [{ html: `<div class="js-browse"><ui5-link id="jsBrowseP" data-cb="${cb(() => procLib(p, insert))}"><ui5-icon name="sys-find"></ui5-icon> Browse All Processes</ui5-link></div>` }, { head: 'Processes' },
      ...l.slice(0, 6).map(o => ({ l: o.a.name, d: `Project ${o.p.name} · ${o.v.v}`, i: ['chev', 'teal'], fn: () => addProc(p, o, insert) }))] : [{ html: illus('NoData', 'No processes in the library', 'Release and deploy a process project, then publish it in the lobby: the project\'s Versions tab › … › Publish to Library.', '', 'Spot') }]; }
    if (t === 'Run Automation') { const l = libAutos(); return l.length ? l.map(({ p: x, a: au, v }) => ({ l: au.name, d: `Project ${x.name} · ${v.v}`, i: ['action-settings', 'yellow'], fn: () => { PA.addDep(p, { name: x.name, version: v.v, type: 'Business Process', desc: x.desc }); insert(mk('Run Automation', au.name, { ref: au.id, wait: false, map: {} })); } })) : [{ html: illus('NoData', 'No automations yet', 'Release a project with an automation first.', '', 'Spot') }]; }
    if (t === 'Launch Joule Skill') { const l = p.artifacts.filter(x => x.kind === 'Joule Skill' && x.id !== a.id); return l.length ? l.map(sk => ({ l: sk.name, d: sk.desc, i: ['da', 'purple'], fn: () => insert(mk('Launch Joule Skill', sk.name, { ref: sk.id, map: {} })) })) : [{ html: illus('NoEntries', 'No other skills', 'Create another Joule skill in this project first.', '', 'Spot') }]; }
    return [];
  }
  function addProc(p, o, insert) { PA.addDep(p, { name: o.p.name, version: o.v.v, type: 'Business Process', desc: o.p.desc }); insert(mk('Run Process', o.a.name, { ref: o.a.id, wait: false, map: {} })); }
  // Browse All Processes: the processes published to the library, with a search
  function procLib(p, insert) {
    let q = ''; const { d, close } = dialogShell('Browse library', 'wide');
    const draw = () => {
      const l = libProcs().filter(o => !q || (o.a.name + ' ' + o.p.name + ' ' + (o.p.desc || '')).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<div class="ac-row"><ui5-input id="plQ" class="pa-wide" value="${esc(q)}" placeholder="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div class="small" style="margin:.5rem 0"><b>Processes (${l.length})</b></div>
        <div class="pe-lib">${l.map((o, i) => `<div class="pe-li js-pli">${ico('chev', 'teal', 'md')}<div class="grow"><b>${esc(o.a.name)}</b>${o.a.desc ? `<div class="small">${esc(o.a.desc)}</div>` : ''}<div class="small muted">Project: ${esc(o.p.name)} · Version ${esc(o.v.v)}</div></div><ui5-button class="plAdd" data-i="${i}">Add</ui5-button></div>`).join('') || illus('NoData', 'No processes', 'Publish a process to the library first.', '', 'Spot')}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="plX">Close</ui5-button></div>`;
      $('#plQ', d).addEventListener('change', e => { q = e.target.value; draw(); });
      $$('.plAdd', d).forEach(el => el.addEventListener('click', () => { close(); addProc(p, l[+el.dataset.i], insert); }));
      $('#plX', d).addEventListener('click', close);
    };
    draw();
  }
  function addAction(p, x, ac, insert) { PA.addDep(p, { name: x.name, version: x.pubV || '1.0.0', type: 'Actions', desc: x.desc }); const s = mk('Call Action', ac.name, { proj: x.id, act: ac.id, dest: '', map: {} }); insert(s); }
  function actionLib(p, a, rfc, insert) {
    let q = ''; const { d, close } = dialogShell('Browse library', 'wide');
    const draw = () => {
      const l = (B().actions || []).filter(x => x.status === 'Published' && (!rfc || x.source === 'RFC')).flatMap(x => (x.acts || []).map(ac => ({ x, ac }))).filter(({ x, ac }) => !q || (ac.name + ' ' + x.name + ' ' + (ac.desc || '')).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<div class="ac-row"><ui5-input id="alQ" class="pa-wide" value="${esc(q)}" placeholder="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div class="small" style="margin:.5rem 0"><b>All (${l.length})</b></div>
        <div class="pe-lib">${l.map(({ x, ac }, i) => `<div class="pe-li js-ali">${ico('connected', 'pink', 'md')}<div class="grow"><span class="ac-m ${({ POST: 'p', PUT: 'u', PATCH: 'u', DELETE: 'd' })[ac.method] || ''}">${ac.method}</span> <b>${esc(ac.name)}</b>${ac.desc ? `<div class="small">${esc(ac.desc)}</div>` : ''}<div class="small muted">Project: ${esc(x.name)}</div></div><ui5-button class="alAdd" data-i="${i}">Add</ui5-button></div>`).join('') || illus('NoData', rfc ? 'No RFC actions' : 'No actions', 'Publish an action project to the library first (Connectors > Actions).', '', 'Spot')}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="alX">Close</ui5-button></div>`;
      $('#alQ', d).addEventListener('change', e => { q = e.target.value; draw(); });
      $$('.alAdd', d).forEach(el => el.addEventListener('click', () => { const { x, ac } = l[+el.dataset.i]; close(); addAction(p, x, ac, insert); }));
      $('#alX', d).addEventListener('click', close);
    };
    draw();
  }

  /* ---------- the side panel ---------- */
  const sideHead = (icon, title, menu, closeFn) => `<div class="pe-sh">${icon}<span class="pe-st">${esc(title)}</span><span class="grow"></span>${menu || ''}<ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(closeFn)}"></ui5-button></div>`;
  const ptabs = (list, cur, fn) => `<div class="pe-tabs">${list.map(t => `<span class="pe-tab ${t === cur ? 'on' : ''}" data-cb="${cb(() => fn(t))}">${esc(t)}</span>`).join('')}</div>`;
  function side(p, a, ro, selId) {
    const closeP = () => { U.panel = false; render(); };
    if (selId === 'end') return sideHead(ico('stop', 'grey', 'xl'), 'End', '', closeP) + endSide(p, a, ro);
    const f = selId && selId !== 'trigger' && find(a.steps, selId);
    if (!f) return skillSide(p, a, ro, closeP);
    const s = f.s; const set = (k, v, rr) => { s.cfg[k] = v; PA.dirty(p, a); if (rr) render(); };
    const nameF = fl('Step Name', `<ui5-input id="jsName" value="${esc(s.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { s.name = el.value; PA.dirty(p, a); const n = $(`.pe-node[data-id="${s.id}"] .pe-nn`); if (n) n.textContent = el.value; })}"></ui5-input>`, { req: true });
    const menu = ro ? '' : `<ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Delete', icon: 'delete', fn: () => delStep(p, a, s.id) }]))}"></ui5-button>`;
    const io = ['Call Action', 'Run Process', 'Run Automation', 'Launch Joule Skill'].includes(s.type);
    const tabs = io ? ['General', 'Input', 'Output'] : null; const t = tabs && tabs.includes(U.stab) ? U.stab : 'General';
    let body = '';
    if (t === 'General') body = nameF + (GEN[s.type] || (() => ''))(p, a, s, ro, set);
    if (t === 'Input') body = mapping(p, a, s, ro);
    if (t === 'Output') body = outputTab(p, a, s, ro);
    return sideHead(sIco(s, 'xl'), s.type === 'Call Action' ? s.name : s.type, menu, closeP) + (tabs ? ptabs(tabs, t, x => { U.stab = x; render(); }) : '') + `<div class="pe-sb">${body}</div>`;
  }
  function skillSide(p, a, ro, closeP) {
    const t = ['General', 'Parameters'].includes(U.jtab) ? U.jtab : 'General'; let body = '';
    const sw = (k, label, hint) => `<div class="js-sw"><b>${label}</b><ui5-switch ${a[k] ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { a[k] = el.checked; done(p, a); })}"></ui5-switch></div><div class="pe-hint">${hint}</div>`;
    if (t === 'General') body = fl('Name', `<ui5-input id="jsSkName" value="${esc(a.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { a.name = el.value; PA.dirty(p, a); const t = $('.pa-tab.art.on .pa-tl'); if (t) t.textContent = '*' + el.value; })}"></ui5-input>`, { req: true })
      + fl('Identifier', `<ui5-input readonly value="${esc(a.ident)}"></ui5-input>`, { req: true })
      + fl('Description', `<ui5-textarea id="jsSkDesc" rows="3" value="${esc(a.desc || '')}" ${ro ? 'readonly' : ''} ${String(a.desc || '').trim() ? '' : 'value-state="Negative"'} data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); el.valueState = el.value.trim() ? 'None' : 'Negative'; cons(p); })}"></ui5-textarea>`, { req: true, hint: 'Joule uses the description to identify and trigger the skill. Write it in English and include all relevant key words.' })
      + sw('genResp', 'Allow Joule to generate a response', 'If you deactivate this feature, you need to use the "Send Message" step to configure a response.')
      + sw('direct', 'Allow skill to be started directly by a user', 'If you deactivate this feature, the skill can only be triggered by another skill.')
      + `<h4>Conversation Starter</h4><ui5-button class="pa-wide" ${ro ? 'disabled' : ''} data-cb="${cb(() => starterDlg(p, a))}">Open Conversation Starter Editor</ui5-button><div class="pe-hint">Add conversation starter to determine how the scenario appears on Joule Assistant's welcome screen.${a.starter ? `<br>Current: <b>${esc(a.starter.title)}</b>` : ''}</div>`;
    else body = [['ins', 'Skill Inputs', 'No inputs have been added yet.', 'No inputs have been defined for this skill yet.'], ['outs', 'Skill Outputs', 'No outputs have been added yet.', 'No outputs have been defined for this skill yet.'], ['vars', 'Skill Variables', 'No variables have been added yet.', 'Variables store values that later activities can change.']].map(([k, l, e1, e2]) => {
      const open = (U.jopen || (U.jopen = { ins: true }))[k];
      return `<div class="pe-sec"><div class="pe-sech"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}" interactive data-cb="${cb(() => { U.jopen[k] = !open; render(); })}"></ui5-icon><b>${l}</b><span class="grow"></span>${ro ? '' : `<ui5-button id="jsCfg_${k}" data-cb="${cb(() => paramDlg(p, a, k))}">Configure</ui5-button>`}</div>
        ${open ? (a[k].map(v => `<div class="pe-var"><ui5-icon name="${/Number/.test(v.type) ? 'number-sign' : /Date/.test(v.type) ? 'calendar' : 'text'}"></ui5-icon>${esc(v.name)}${v.req ? '<span class="pe-req">*</span>' : ''}${v.list ? ' <span class="small muted">(list)</span>' : ''}${v.desc ? `<span class="small muted"> · ${esc(v.desc)}</span>` : ''}</div>`).join('') || `<div class="js-empty"><b>${e1}</b><div>${e2}</div></div>`) : ''}</div>`;
    }).join('');
    return sideHead(ico('da', 'purple', 'xl'), a.name, '', closeP) + ptabs(['General', 'Parameters'], t, x => { U.jtab = x; render(); }) + `<div class="pe-sb">${body}</div>`;
  }
  function starterDlg(p, a) {
    form({ title: 'Conversation Starter', size: 'sm', values: a.starter || { title: a.name, desc: a.desc, prompt: '' }, intro: 'A conversation starter is shown as a tile on the welcome screen of the Joule assistant. Choosing it sends the starter prompt.',
      fields: [{ name: 'title', label: 'Title', req: true, validate: x => x.length > 40 ? 'Use at most 40 characters' : '' }, { name: 'desc', label: 'Description', type: 'textarea' }, { name: 'prompt', label: 'Starter Prompt', req: true, placeholder: 'e.g. Create a badge for me' }, { name: 'del', type: 'html', html: () => a.starter ? '<p class="small muted">Clear the title and prompt and save to remove the starter.</p>' : '' }],
      submit: 'Save', onSubmit: x => { a.starter = { title: x.title, desc: x.desc, prompt: x.prompt }; done(p, a, 'Conversation starter saved'); } });
  }
  function paramDlg(p, a, k) {
    const rows = a[k].map(v => Object.assign({}, v)); const types = [...TYPES, 'Any', ...p.artifacts.filter(x => x.kind === 'Data Type').map(x => x.name), ...(B().actions || []).filter(x => x.status === 'Published').flatMap(x => (x.acts || []).map(ac => `${PA.identOf(ac.name)}_${ac.out}_output_schema`)).slice(0, 12)];
    const T = { ins: ['Inputs', 'Add Input', 'Some inputs might be bound to other skills and deleting them can cause errors.'], outs: ['Outputs', 'Add Output', 'Some outputs might be bound to other skills and deleting them can cause errors.'], vars: ['Variables', 'Add Variable', 'Variables can be changed by Set Variables activities.'] }[k];
    const { d, close } = dialogShell(`Configure Skill ${T[0]}`, 'xl');
    const cols = k === 'ins' ? 'js-pg-i' : k === 'outs' ? 'js-pg-o' : 'js-pg-v';
    const draw = () => {
      d.innerHTML = `<ui5-message-strip design="Information" hide-close-button>${T[2]}</ui5-message-strip><div class="js-ph"><b>${T[0]}</b><span class="grow"></span><ui5-button id="jpAdd">${T[1]}</ui5-button></div>
        <div class="js-pg ${cols} head"><span>Name <i class="pe-req">*</i></span>${k === 'vars' ? '<span>Type <i class="pe-req">*</i></span><span>Initial Value</span>' : `<span>Identifier <i class="pe-req">*</i></span><span>Description <i class="pe-req">*</i></span>${k === 'outs' ? '<span>Type <i class="pe-req">*</i></span>' : ''}<span>Required</span>${k === 'outs' ? '<span>List</span>' : ''}`}<span></span></div>
        ${rows.map((r, i) => `<div class="js-pg ${cols}"><ui5-input class="pName" data-i="${i}" value="${esc(r.name)}" placeholder="Name" ${r._t && !r.name.trim() ? 'value-state="Negative"' : ''}></ui5-input>${k === 'vars' ? `<ui5-select class="pType" data-i="${i}">${TYPES.map(t => `<ui5-option value="${t}" ${r.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select><ui5-input class="pInit" data-i="${i}" value="${esc(r.init || '')}"></ui5-input>`
          : `<ui5-input class="pId" data-i="${i}" value="${esc(r.ident || '')}" placeholder="Id"></ui5-input><ui5-input class="pDesc" data-i="${i}" value="${esc(r.desc || '')}" placeholder="Description" ${r._t && !String(r.desc || '').trim() ? 'value-state="Negative"' : ''}></ui5-input>${k === 'outs' ? `<ui5-select class="pType" data-i="${i}">${types.map(t => `<ui5-option value="${esc(t)}" ${r.type === t ? 'selected' : ''}>${esc(t)}</ui5-option>`).join('')}</ui5-select>` : ''}<ui5-checkbox class="pReq" data-i="${i}" ${r.req ? 'checked' : ''}></ui5-checkbox>${k === 'outs' ? `<ui5-checkbox class="pList" data-i="${i}" ${r.list ? 'checked' : ''}></ui5-checkbox>` : ''}`}<ui5-button design="Transparent" icon="delete" class="pDel" data-i="${i}" tooltip="Delete"></ui5-button></div>`).join('') || `<div class="js-empty"><b>No ${T[0].toLowerCase()} have been added yet.</b></div>`}
        <div id="jpErr" class="sb-err"></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="jpApply">Apply</ui5-button><ui5-button design="Transparent" id="jpX">Cancel</ui5-button></div>`;
      const on = (c, ev, fn) => $$(c, d).forEach(el => el.addEventListener(ev, () => fn(rows[+el.dataset.i], el)));
      on('.pName', 'input', (r, el) => { const auto = !r.ident || r.ident === PA.identOf(r.name).toLowerCase(); r.name = el.value; if (auto && k !== 'vars') { r.ident = PA.identOf(el.value).toLowerCase(); const x = el.parentElement.querySelector('.pId'); if (x) x.value = r.ident; } });
      on('.pId', 'input', (r, el) => { r.ident = el.value; }); on('.pDesc', 'input', (r, el) => { r.desc = el.value; }); on('.pInit', 'input', (r, el) => { r.init = el.value; });
      on('.pType', 'change', (r, el) => { r.type = el.selectedOption.value; }); on('.pReq', 'change', (r, el) => { r.req = el.checked; }); on('.pList', 'change', (r, el) => { r.list = el.checked; });
      $$('.pDel', d).forEach(el => el.addEventListener('click', () => { rows.splice(+el.dataset.i, 1); draw(); }));
      $('#jpAdd', d).addEventListener('click', () => { rows.push(k === 'vars' ? { name: '', type: 'String', init: '' } : { name: '', ident: '', desc: '', type: 'String', req: false, list: false }); draw(); });
      $('#jpX', d).addEventListener('click', close);
      $('#jpApply', d).addEventListener('click', () => {
        rows.forEach(r => { r._t = true; }); const bad = rows.find(r => !r.name.trim() || (k !== 'vars' && (!String(r.ident || '').trim() || !String(r.desc || '').trim())));
        const dupl = rows.find((r, i) => rows.findIndex(o => o.name.trim() === r.name.trim()) !== i);
        if (bad || dupl) { draw(); $('#jpErr', d).textContent = bad ? 'Fill in every required field.' : `The name "${dupl.name}" is used twice.`; return; }
        if (k !== 'vars' && rows.some(r => !/^[A-Za-z_][\w]*$/.test(r.ident))) { $('#jpErr', d).textContent = 'Identifiers use letters, digits and underscores, starting with a letter.'; return; }
        a[k] = rows.map(r => { const o = Object.assign({}, r); delete o._t; return o; }); close(); done(p, a, `Skill ${T[0].toLowerCase()} updated`);
      });
    };
    draw();
  }

  /* General tab of each activity */
  const GEN = {
    'Call Action': (p, a, s, ro, set) => {
      const ac = actOf(s); const x = actProj(s.cfg.proj); const dv = p.envVars.filter(v => v.type === 'Destination');
      return (ac ? `<div class="pe-hint"><span class="ac-m ${({ POST: 'p', PUT: 'u', PATCH: 'u', DELETE: 'd' })[ac.method] || ''}">${ac.method}</span> ${esc(ac.path)}<br>Project: ${esc(x.name)}</div>` : '<ui5-message-strip design="Negative" hide-close-button>The action is no longer in the library.</ui5-message-strip>')
        + fl('Destination Variable', `<div class="ac-row"><ui5-select id="jsDest" class="grow" ${ro ? 'disabled' : ''} ${s.cfg.dest ? '' : 'value-state="Negative"'} data-chg="${cb(el => set('dest', el.selectedOption.value, true))}"><ui5-option value="">Select a destination variable</ui5-option>${dv.map(v => `<ui5-option value="${esc(v.ident)}" ${s.cfg.dest === v.ident ? 'selected' : ''}>${esc(v.ident)}</ui5-option>`).join('')}</ui5-select>${ro ? '' : `<ui5-button id="jsNewVar" icon="add" tooltip="Create Destination Variable" data-cb="${cb(() => destVarDlg(p, v => set('dest', v, true)))}"></ui5-button>`}</div>`, { req: true, hint: 'The variable is set to a destination of the environment when the project is deployed. We recommend a name similar to the destination in your SAP BTP cockpit.' })
        + `<div class="pe-hint">The timeout for an action call is five minutes. If the destination uses principal propagation (PrincipalPropagation, OAuth2SAMLBearerAssertion, OAuth2UserTokenExchange), the user's identity is passed on automatically.</div>`;
    },
    'Run Process': (p, a, s, ro, set) => refInfo(p, s) + waitSw(p, a, s, ro, set, 'process'),
    'Run Automation': (p, a, s, ro, set) => refInfo(p, s) + waitSw(p, a, s, ro, set, 'automation'),
    'Launch Joule Skill': (p, a, s) => refInfo(p, s) + '<div class="pe-hint">The launched skill runs with the mapped inputs; its outputs can be used in the next activities.</div>',
    'Send Message': (p, a, s, ro) => `<ui5-button id="jsMsgEd" class="pa-wide" icon="edit" data-cb="${cb(() => msgDlg(p, a, s, ro))}">Open Message Editor</ui5-button><h4>Preview</h4><div class="js-prev">${renderMsg(s.cfg.msg, k => '<' + k.split(' › ').pop() + '>')}</div>`,
    'Send Status Update': (p, a, s, ro) => `<ui5-button class="pa-wide" icon="edit" data-cb="${cb(() => msgDlg(p, a, s, ro))}">Open Message Editor</ui5-button><h4>Preview</h4><div class="js-prev">${renderMsg(Object.assign({ type: 'Status' }, s.cfg.msg), k => '<' + k.split(' › ').pop() + '>')}</div>`,
    'Confirmation Message': (p, a, s, ro) => `<ui5-button class="pa-wide" icon="edit" data-cb="${cb(() => msgDlg(p, a, s, ro))}">Open Message Editor</ui5-button><h4>Preview</h4><div class="js-prev">${renderMsg(Object.assign({ type: 'Confirm' }, s.cfg.msg), k => '<' + k.split(' › ').pop() + '>')}</div><div class="pe-hint">The two options replace the input field and block further input until the user responds. Cancel ends the skill.</div>`,
    'Check Condition': (p, a, s, ro) => `<h4>Branches</h4>${s.branches.map((b, i) => `<div class="js-br"><div class="ac-row"><ui5-input class="grow" value="${esc(b.name)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => { b.name = el.value || `Condition ${i + 1}`; done(p, a); })}"></ui5-input>${ro || s.branches.length < 2 ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete Branch" data-cb="${cb(() => { s.branches.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>
      <div class="small ${b.rules.every(ruleOk) ? '' : 'js-bad'}">${b.rules.every(ruleOk) ? b.rules.map(r => `${esc(r.l.split(' › ').pop())} ${esc(r.op)} ${esc(r.r)}`).join(` ${b.mode === 'Any' ? 'or' : 'and'} `) : 'The condition is incomplete'}</div><ui5-link class="jsCond" data-cb="${cb(() => condDlg(p, a, s, b))}">Open Condition Editor</ui5-link></div>`).join('')}
      ${ro ? '' : `<ui5-button icon="add" data-cb="${cb(() => { s.branches.push({ id: uid('b'), name: `Condition ${s.branches.length + 1}`, rules: [{ l: '', op: 'is equal to', r: '' }], steps: [] }); done(p, a); })}">Add Branch</ui5-button>`}<div class="pe-hint">Branches are checked from top to bottom. The first matching branch runs; if none matches, the Default branch runs.</div>`,
    'Set Variables': (p, a, s, ro) => `<h4>Set Skill Variables</h4>${(s.cfg.sets || []).map((x, i) => `<div class="js-set"><ui5-select class="grow" ${ro ? 'disabled' : ''} data-chg="${cb(el => { const v = el.selectedOption.value; if (v === '__new') { addVarDlg(p, a, n => { x.v = n; done(p, a); }); return; } x.v = v; done(p, a); })}"><ui5-option value="">Select a variable</ui5-option>${(a.vars || []).map(v => `<ui5-option value="${esc(v.name)}" ${x.v === v.name ? 'selected' : ''}>${esc(v.name)} (${esc(v.type)})</ui5-option>`).join('')}<ui5-option value="__new">Add Variable…</ui5-option></ui5-select>
      ${bindInput(p, a, s, 'jsSet' + i, x.val, (v, rr) => { x.val = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'Value or formula' })}${ro ? '' : `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { s.cfg.sets.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('') || '<p class="muted small">No variables are set yet.</p>'}
      ${ro ? '' : `<ui5-button icon="add" id="jsAddSet" data-cb="${cb(() => { s.cfg.sets.push({ v: (a.vars[0] || {}).name || '', val: '' }); done(p, a); })}">Add</ui5-button>`}<div class="pe-hint">Use formulas to combine fields, calculate or convert values, for example DifferenceInDays.</div>`,
  };
  function refInfo(p, s) { const r = refOf(p, s); return r ? `<div class="pe-hint">${esc(r.a.kind)} <b>${esc(r.a.name)}</b> in project ${esc(r.p.name)}</div>` : '<ui5-message-strip design="Negative" hide-close-button>The referenced artifact was not found.</ui5-message-strip>'; }
  function waitSw(p, a, s, ro, set, what) { return `<div class="js-sw"><b>Wait for Output Result</b><ui5-switch ${s.cfg.wait ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => set('wait', el.checked, true))}"></ui5-switch></div><div class="pe-hint">Off: the skill starts the ${what} and goes on without its result (timeout 15 seconds). On: the skill waits for the ${what} to finish (timeout 5 minutes); its outputs appear on the Output tab and can be used in the next activities.</div>`; }
  function addVarDlg(p, a, then) { form({ title: 'Add Variable', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: x => (a.vars || []).some(v => v.name === x.trim()) ? 'This variable exists' : '' }, { name: 'type', label: 'Type', type: 'select', placeholder: false, options: TYPES }], submit: 'Add', onSubmit: x => { a.vars.push({ name: x.name.trim(), type: x.type, init: '' }); then(x.name.trim()); } }); }
  function destVarDlg(p, then) {
    form({ title: 'Create Destination Variable', size: 'sm', intro: 'The destination variable is created as an environment variable and can be managed in the project properties.', fields: [{ name: 'ident', label: 'Identifier', req: true, validate: x => !/^[A-Za-z_][\w]*$/.test(x) ? 'Use letters, digits and underscores' : p.envVars.some(v => v.ident === x) ? 'This variable exists' : '' }, { name: 'desc', label: 'Description' }, { name: 'type', label: 'Type', type: 'readonly', value: 'Destination' }],
      submit: 'Create', onSubmit: x => { p.envVars.push({ ident: x.ident, desc: x.desc || '', type: 'Destination' }); then(x.ident); } });
  }
  function mapping(p, a, s, ro) {
    const io = stepIO(p, s); s.cfg.map = s.cfg.map || {};
    if (!io.ins.length) return '<p class="muted">This activity has no inputs.</p>';
    return `<p class="pe-hint">Map skill content to the inputs. Choose the icon in a field to select a value, or apply a formula.</p>` + io.ins.map((x, i) => fl(x.key, bindInput(p, a, s, 'jsIn' + i, s.cfg.map[x.key], (v, rr) => { s.cfg.map[x.key] = v; PA.dirty(p, a); if (rr) render(); }, { ro, err: x.req && !String(s.cfg.map[x.key] || '').trim() && `${x.key} is required`, num: /int|number/.test(x.t) }), { req: x.req })).join('');
  }
  function outputTab(p, a, s, ro) {
    const io = stepIO(p, s);
    const errs = s.type === 'Call Action' ? `<h4>Outputs</h4><div class="js-out"><span class="pa-vtag dep">Success 2XX</span>${(s.outs || []).map((o, i) => `<span class="pa-vtag">${esc(o.name)}${ro ? '' : ` <ui5-icon name="decline" interactive data-cb="${cb(() => { const rm = () => { s.outs.splice(i, 1); done(p, a); }; if (o.steps.length) confirmDlg('Delete Output', `The branch <b>${esc(o.name)}</b> has activities. They are deleted too.`, rm, 'Delete', true); else rm(); })}"></ui5-icon>`}</span>`).join('')}${ro ? '' : `<ui5-button icon="add" id="jsAddOut" data-cb="${cb(el => showMenu(el, ['Error 4XX', 'Error 5XX', 'Error 400', 'Error 401', 'Error 403', 'Error 404', 'Error 500', 'Any Error'].filter(n => !s.outs.some(o => o.name === n)).map(n => ({ label: n, fn: () => { s.outs.push({ id: uid('o'), name: n, code: n.replace('Error ', ''), steps: [] }); done(p, a, `Output ${n} added: a branch for it appears on the canvas`); } }))))}">Add Output</ui5-button>`}</div><div class="pe-hint">Each action has a success output. Additional outputs handle error scenarios in their own branch, for example a failure message.</div>` : '';
    return errs + `<h4>Result</h4>${io.outs.length ? io.outs.map(o => `<div class="pe-var"><ui5-icon name="${/int|number/i.test(o.t) ? 'number-sign' : /date/i.test(o.t) ? 'calendar' : 'text'}"></ui5-icon>${esc(o.k)}</div>`).join('') : `<p class="muted small">${s.type === 'Run Process' || s.type === 'Run Automation' ? 'Switch on "Wait for Output Result" on the General tab to use the outputs.' : 'No outputs.'}</p>`}`;
  }
  function endSide(p, a, ro) {
    return `<div class="pe-sb"><h4>Skill Outputs</h4>${(a.outs || []).length ? a.outs.map((o, i) => fl(o.name, bindInput(p, a, null, 'jsEnd' + i, a.endMap[o.ident], (v, rr) => { a.endMap[o.ident] = v; PA.dirty(p, a); if (rr) render(); }, { ro, err: o.req && !String(a.endMap[o.ident] || '').trim() && 'Map a value', num: o.type === 'Number' }), { req: o.req, info: o.desc })).join('')
      : `<div class="js-empty"><b>No outputs have been added yet.</b><div>Add skill outputs on the Parameters tab of the skill (select the trigger).</div></div>`}<div class="pe-hint">Outputs are returned to Joule, which uses them to generate the response, or to the skill or agent that called this skill. Select the field and choose an item from the skill content; apply a formula to convert a value.</div></div>`;
  }
  function condDlg(p, a, s, b) {
    const rules = b.rules.map(r => Object.assign({}, r)); let mode = b.mode || 'All';
    const g = content(p, a, s.id).flatMap(x => x.items.map(it => it.k));
    const { d, close } = dialogShell('Edit Branch Condition', 'wide');
    const draw = () => {
      d.innerHTML = `<div class="ac-row"><span>Continue on <b>${esc(b.name)}</b> if</span><ui5-select id="cdMode" class="ceMode"><ui5-option ${mode === 'All' ? 'selected' : ''} value="All">all</ui5-option><ui5-option ${mode === 'Any' ? 'selected' : ''} value="Any">any</ui5-option></ui5-select><span>of these conditions are true:</span></div>
        ${rules.map((r, i) => `<div class="js-cr"><ui5-select class="cdL" data-i="${i}"><ui5-option value="">Select skill content</ui5-option>${g.map(k => `<ui5-option value="${esc(k)}" ${r.l === k ? 'selected' : ''}>${esc(k)}</ui5-option>`).join('')}</ui5-select><ui5-select class="cdOp" data-i="${i}">${OPS.map(o => `<ui5-option ${r.op === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select>${/empty/.test(r.op) ? '<span></span>' : `<ui5-input class="cdR" data-i="${i}" value="${esc(r.r)}" placeholder="Value"></ui5-input>`}<ui5-button design="Transparent" icon="delete" class="cdDel" data-i="${i}"></ui5-button></div>`).join('')}
        <ui5-button id="cdAdd" icon="add">Add Condition</ui5-button><div id="cdErr" class="sb-err"></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="cdApply">Apply</ui5-button><ui5-button design="Transparent" id="cdX">Cancel</ui5-button></div>`;
      $('#cdMode', d).addEventListener('change', e => { mode = e.target.selectedOption.value; });
      $$('.cdL', d).forEach(el => el.addEventListener('change', () => { rules[+el.dataset.i].l = el.selectedOption.value; }));
      $$('.cdOp', d).forEach(el => el.addEventListener('change', () => { rules[+el.dataset.i].op = el.selectedOption.textContent; draw(); }));
      $$('.cdR', d).forEach(el => el.addEventListener('input', () => { rules[+el.dataset.i].r = el.value; }));
      $$('.cdDel', d).forEach(el => el.addEventListener('click', () => { rules.splice(+el.dataset.i, 1); draw(); }));
      $('#cdAdd', d).addEventListener('click', () => { rules.push({ l: '', op: 'is equal to', r: '' }); draw(); });
      $('#cdX', d).addEventListener('click', close);
      $('#cdApply', d).addEventListener('click', () => { if (!rules.length || rules.some(r => !ruleOk(r))) { $('#cdErr', d).textContent = 'Complete every condition: select skill content and enter a value.'; return; } b.rules = rules; b.mode = mode; close(); done(p, a); });
    };
    draw();
  }

  /* ---------- the message editor ("Edit User Interaction") ---------- */
  function msgDlg(p, a, s, ro) {
    const m = JSON.parse(JSON.stringify(s.cfg.msg || {})); m.buttons = m.buttons || []; m.items = m.items || []; m.sections = m.sections || [];
    const kind = s.type === 'Send Status Update' ? 'Status' : s.type === 'Confirmation Message' ? 'Confirm' : 'Msg';
    const { d, close } = dialogShell('Edit User Interaction', 'xl');
    const vf = (k, label, req, area, obj = m, key = k) => `<div class="pe-f"><ui5-label ${req ? 'required' : ''} show-colon>${label}</ui5-label><${area ? 'ui5-textarea rows="3"' : 'ui5-input'} class="muF" data-k="${key}" data-o="${obj === m ? '' : 'x'}" value="${esc(obj[key] || '')}" ${ro ? 'readonly' : ''} ${req && !String(obj[key] || '').trim() ? 'value-state="Negative"' : ''}>${area ? '' : `<ui5-icon slot="icon" name="source-code" interactive tooltip="Insert variable" class="muVar" data-k="${key}"></ui5-icon>`}</${area ? 'ui5-textarea' : 'ui5-input'}>${area && !ro ? `<ui5-link class="muVar" data-k="${key}">&lt; &gt; Insert variable</ui5-link>` : ''}</div>`;
    const draw = () => {
      let cfg = '';
      if (kind === 'Status') cfg = vf('text', 'Message', true, true);
      else if (kind === 'Confirm') cfg = vf('title', 'Title', true) + vf('text', 'Text', true, true) + `<h4>Action Buttons</h4><div class="js-2">${vf('ok', 'Confirm', true)}${vf('no', 'Cancel', true)}</div><div class="pe-hint">Translation isn't available for the confirmation buttons.</div>`;
      else {
        cfg = `<div class="pe-f"><ui5-label required show-colon>Message Type</ui5-label><ui5-select id="muType" ${ro ? 'disabled' : ''}>${MTYPES.map(t => `<ui5-option ${m.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></div>`;
        if (m.type === 'Text') cfg += vf('text', 'Text', true, true);
        if (m.type === 'Illustrated Message') cfg += vf('title', 'Title', true) + vf('text', 'Text', true) + `<div class="pe-f"><ui5-label required show-colon>Illustration</ui5-label><ui5-select id="muIll">${Object.keys(ILLUS).map(t => `<ui5-option ${(m.illus || 'Before Search') === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></div>`;
        if (m.type === 'List' || m.type === 'Card') cfg += vf('title', 'Title', true) + vf('text', 'Text', true) + vf('desc', 'Description', false) + `<div class="pe-f"><ui5-label show-colon>Image</ui5-label><ui5-select id="muImg"><ui5-option value="">None</ui5-option>${['Avatar', 'Product', 'Document', 'Badge'].map(t => `<ui5-option ${m.img === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></div>`;
        if (m.type === 'Card') cfg += `<div class="js-2">${vf('status', 'Status', false)}<div class="pe-f"><ui5-label show-colon>Status State</ui5-label><ui5-select id="muSt">${STATES.map(t => `<ui5-option ${(m.state || 'None') === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></div></div>
          <h4>Section</h4><div class="pe-f"><ui5-label show-colon>Section Title</ui5-label><ui5-input class="muSecT" value="${esc((m.sections[0] || {}).title || '')}"></ui5-input></div>${((m.sections[0] || {}).attrs || []).map((x, i) => `<div class="js-attr"><ui5-input class="muAL" data-i="${i}" placeholder="Label" value="${esc(x.label)}"></ui5-input><ui5-input class="muAV" data-i="${i}" placeholder="Value, e.g. \${Skill Inputs › EmployeeID}" value="${esc(x.value)}"><ui5-icon slot="icon" name="source-code" interactive class="muAVv" data-i="${i}"></ui5-icon></ui5-input><ui5-button design="Transparent" icon="delete" class="muAD" data-i="${i}"></ui5-button></div>`).join('')}<ui5-button id="muAddAttr" icon="add" design="Transparent">Add Attribute</ui5-button>`;
        if (m.type === 'List') cfg += `<h4>List Items</h4>${m.items.map((x, i) => `<div class="js-attr js-li3"><ui5-input class="muIT" data-i="${i}" placeholder="Title" value="${esc(x.title)}"></ui5-input><ui5-input class="muIX" data-i="${i}" placeholder="Text" value="${esc(x.text || '')}"></ui5-input><ui5-input class="muIS" data-i="${i}" placeholder="Status" value="${esc(x.status || '')}"></ui5-input><ui5-button design="Transparent" icon="delete" class="muID" data-i="${i}"></ui5-button></div>`).join('')}<ui5-button id="muAddItem" icon="add" design="Transparent">Add List Item</ui5-button><div class="pe-hint">A list item whose title is a list from the skill content (for example a result list of an action) is repeated for each entry.</div>`;
        cfg += `<h4>Action Buttons</h4>${m.buttons.map((x, i) => `<div class="js-attr js-li3"><ui5-select class="muBK" data-i="${i}">${['Postback', 'URL Navigation', 'Cross-Product Navigation'].map(t => `<ui5-option ${x.kind === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select><ui5-input class="muBT" data-i="${i}" placeholder="Title" value="${esc(x.title)}"></ui5-input><ui5-input class="muBC" data-i="${i}" placeholder="${x.kind === 'URL Navigation' ? 'https://…' : x.kind === 'Postback' ? 'Value sent to Joule' : 'SemanticObject-action'}" value="${esc(x.cfg || '')}"></ui5-input><ui5-button design="Transparent" icon="delete" class="muBD" data-i="${i}"></ui5-button></div>`).join('')}${m.buttons.length < 5 ? '<ui5-button id="muAddBtn" icon="add" design="Transparent">Add Button</ui5-button>' : ''}`;
      }
      d.innerHTML = `<div class="js-mu"><div class="js-mucfg"><div class="ac-row"><h3 class="grow">Message Configuration</h3>${kind === 'Msg' ? '<ui5-button id="muMenu" design="Transparent" icon="overflow" tooltip="More"></ui5-button>' : ''}</div>${cfg}</div><div class="js-muprev"><h3>Preview</h3><div class="js-chatprev">${renderMsg(Object.assign({}, m, kind === 'Msg' ? {} : { type: kind }), k => '<' + k.split(' › ').pop() + '>')}</div>${m.md ? '<div class="pe-hint">Markdown formatting is on: **bold**, *italic*, [label](url), # headers, &gt; quotes, ~~strike~~.</div>' : ''}</div></div>
        <div slot="footer" class="dlg-foot">${ro ? '' : '<ui5-button design="Emphasized" id="muSave">Save</ui5-button>'}<ui5-button design="Transparent" id="muX">Cancel</ui5-button></div>`;
      const prev = () => { const pv = $('.js-chatprev', d); if (pv) pv.innerHTML = renderMsg(Object.assign({}, m, kind === 'Msg' ? {} : { type: kind }), k => '<' + k.split(' › ').pop() + '>'); };
      $$('.muF', d).forEach(el => el.addEventListener('input', () => { m[el.dataset.k] = el.value; el.valueState = el.value.trim() || !el.hasAttribute('value-state') ? 'None' : 'Negative'; prev(); }));
      $$('.muVar', d).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); bindMenu(p, a, s, el, v => { m[el.dataset.k] = (m[el.dataset.k] || '') + v; draw(); }, false); }));
      $('#muType', d)?.addEventListener('change', e => { m.type = e.target.selectedOption.textContent; draw(); });
      $('#muIll', d)?.addEventListener('change', e => { m.illus = e.target.selectedOption.textContent; draw(); });
      $('#muImg', d)?.addEventListener('change', e => { m.img = e.target.selectedOption.value; draw(); });
      $('#muSt', d)?.addEventListener('change', e => { m.state = e.target.selectedOption.textContent; draw(); });
      const sec = () => (m.sections[0] = m.sections[0] || { title: '', attrs: [] });
      $('.muSecT', d)?.addEventListener('input', e => { sec().title = e.target.value; prev(); });
      $$('.muAL', d).forEach(el => el.addEventListener('input', () => { sec().attrs[+el.dataset.i].label = el.value; prev(); }));
      $$('.muAV', d).forEach(el => el.addEventListener('input', () => { sec().attrs[+el.dataset.i].value = el.value; prev(); }));
      $$('.muAVv', d).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); bindMenu(p, a, s, el, v => { sec().attrs[+el.dataset.i].value = v; draw(); }, false); }));
      $$('.muAD', d).forEach(el => el.addEventListener('click', () => { sec().attrs.splice(+el.dataset.i, 1); draw(); }));
      $('#muAddAttr', d)?.addEventListener('click', () => { sec().attrs.push({ label: '', value: '' }); draw(); });
      $$('.muIT', d).forEach(el => el.addEventListener('input', () => { m.items[+el.dataset.i].title = el.value; prev(); }));
      $$('.muIX', d).forEach(el => el.addEventListener('input', () => { m.items[+el.dataset.i].text = el.value; prev(); }));
      $$('.muIS', d).forEach(el => el.addEventListener('input', () => { m.items[+el.dataset.i].status = el.value; prev(); }));
      $$('.muID', d).forEach(el => el.addEventListener('click', () => { m.items.splice(+el.dataset.i, 1); draw(); }));
      $('#muAddItem', d)?.addEventListener('click', () => { m.items.push({ title: '', text: '', status: '' }); draw(); });
      $$('.muBK', d).forEach(el => el.addEventListener('change', () => { m.buttons[+el.dataset.i].kind = el.selectedOption.textContent; draw(); }));
      $$('.muBT', d).forEach(el => el.addEventListener('input', () => { m.buttons[+el.dataset.i].title = el.value; prev(); }));
      $$('.muBC', d).forEach(el => el.addEventListener('input', () => { m.buttons[+el.dataset.i].cfg = el.value; prev(); }));
      $$('.muBD', d).forEach(el => el.addEventListener('click', () => { m.buttons.splice(+el.dataset.i, 1); draw(); }));
      $('#muAddBtn', d)?.addEventListener('click', () => { m.buttons.push({ kind: 'Postback', title: '', cfg: '' }); draw(); });
      $('#muMenu', d)?.addEventListener('click', e => showMenu(e.target, [{ label: `${m.md ? '☑' : '☐'} Enable markdown formatting`, fn: () => { m.md = !m.md; draw(); } }, { label: `${m.dates ? '☑' : '☐'} Format dates based on user location`, fn: () => { m.dates = !m.dates; draw(); } }]));
      $('#muX', d).addEventListener('click', close);
      $('#muSave', d)?.addEventListener('click', () => { s.cfg.msg = m; close(); done(p, a, 'Message saved'); });
    };
    draw();
  }
  /* a Joule message as the chat shows it; get(k) resolves ${Group › Field} */
  const md = t => esc(t).replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>').replace(/\*\*(.+?)\*\*|__(.+?)__/g, (m, a, b) => `<b>${a || b}</b>`).replace(/\*(.+?)\*|_(.+?)_/g, (m, a, b) => `<i>${a || b}</i>`).replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\[(.+?)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/^#{1,6}\s*(.+)$/gm, '<b class="js-h">$1</b>').replace(/^&gt;\s?(.+)$/gm, '<span class="js-q">$1</span>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  function renderMsg(m, get, live) {
    m = m || {}; const r = v => { const x = resolve(v, get || (() => '')); return typeof x === 'object' ? JSON.stringify(x) : String(x ?? ''); }; const tx = v => m.md ? md(r(v)) : esc(r(v)).replace(/\n/g, '<br>');
    const btns = (m.buttons || []).filter(b => b.title).map((b, i) => `<ui5-button class="js-mbtn" design="${i ? 'Default' : 'Emphasized'}" data-kind="${esc(b.kind)}" data-cfg="${esc(r(b.cfg))}" data-title="${esc(r(b.title))}">${esc(r(b.title))}</ui5-button>`).join('');
    const foot = btns ? `<div class="js-mbtns">${btns}</div>` : '';
    if (m.type === 'Status') return `<div class="js-card js-status"><div class="js-bar"></div><ui5-icon name="accept"></ui5-icon> ${tx(m.text || 'Status message')}</div>`;
    if (m.type === 'Confirm') return `<div class="js-card"><b>${tx(m.title || 'Title')}</b><div>${tx(m.text || 'Text')}</div><div class="js-mbtns"><ui5-button class="js-conf" data-ok="1" design="Emphasized" ${live ? '' : 'disabled'}>${esc(m.ok || 'Confirm')}</ui5-button><ui5-button class="js-conf" ${live ? '' : 'disabled'}>${esc(m.no || 'Cancel')}</ui5-button></div></div>`;
    if (m.type === 'Illustrated Message') return `<div class="js-card js-ill"><ui5-illustrated-message name="${ILLUS[m.illus] || 'BeforeSearch'}" design="Dialog" title-text="${esc(r(m.title))}" subtitle-text="${esc(r(m.text))}"></ui5-illustrated-message>${foot}</div>`;
    const img = m.img ? `<span class="js-img"><ui5-icon name="${{ Avatar: 'person-placeholder', Product: 'product', Document: 'document', Badge: 'badge' }[m.img] || 'product'}"></ui5-icon></span>` : '';
    if (m.type === 'Card') { const sec = (m.sections || [])[0]; return `<div class="js-card"><div class="js-ch">${img}<div class="grow"><b>${tx(m.title || 'Title')}</b><div class="small">${tx(m.text || '')}</div></div>${m.status ? `<ui5-tag design="${{ Positive: 'Positive', Critical: 'Critical', Negative: 'Negative', Information: 'Information' }[m.state] || 'Neutral'}">${esc(r(m.status))}</ui5-tag>` : ''}</div>${m.desc ? `<div class="small">${tx(m.desc)}</div>` : ''}${sec ? `<div class="js-sec">${sec.title ? `<b>${tx(sec.title)}</b>` : ''}${(sec.attrs || []).map(x => `<div class="js-kv"><span>${esc(x.label)}</span><span>${tx(x.value)}</span></div>`).join('')}</div>` : ''}${foot}</div>`; }
    if (m.type === 'List') {
      const rows = (m.items || []).flatMap(it => { const v = get && /^\$\{[^}]+\}$/.test(it.title || '') ? resolve(it.title, get) : null; if (Array.isArray(v)) return v.slice(0, 10).map(o => ({ title: typeof o === 'object' ? Object.values(o).slice(0, 2).join(' · ') : String(o), text: typeof o === 'object' ? Object.entries(o).slice(2, 4).map(([k, x]) => `${k}: ${x}`).join(', ') : '' })); return [{ title: r(it.title), text: r(it.text), status: r(it.status) }]; });
      return `<div class="js-card"><div class="js-ch">${img}<div class="grow"><b>${tx(m.title || 'Title')}</b><div class="small">${tx(m.text || '')}</div></div></div>${m.desc ? `<div class="small">${tx(m.desc)}</div>` : ''}${rows.map(x => `<div class="js-lrow"><div class="grow"><b>${esc(x.title)}</b>${x.text ? `<div class="small">${esc(x.text)}</div>` : ''}</div>${x.status ? `<span class="small">${esc(x.status)}</span>` : ''}</div>`).join('')}${foot}</div>`;
    }
    return `<div class="js-bub">${tx(m.text || 'Text')}${foot}</div>`;
  }
  J.renderMsg = renderMsg;

  /* ===================================================== the agent editor ===================================================== */
  const ATABS = ['Expertise and Instructions', 'Model Settings', 'MCP Servers', 'Tools', 'Agent Output'];
  PA.editors['Joule Agent'] = (p, a, ro) => {
    normAgent(p, a); const m = a.model; const dirty = (rr) => { PA.dirty(p, a); const b = $('#jaSave'); if (b) b.disabled = false; if (rr) render(); };
    const ta = (k, label, req, ph, hint, rows = 4) => fl(label, `<ui5-textarea id="ja_${k}" rows="${rows}" growing value="${esc(a[k] || '')}" placeholder="${esc(ph)}" ${ro ? 'readonly' : ''} ${req && !String(a[k] || '').trim() ? 'value-state="Negative"' : ''} data-inp="${cb(el => { a[k] = el.value; dirty(); if (req) el.valueState = el.value.trim() ? 'None' : 'Negative'; cons(p); })}"></ui5-textarea>`, { req, hint });
    const sel = (id, label, val, opts, fn, hint) => fl(label, `<ui5-select id="${id}" ${ro ? 'disabled' : ''} data-chg="${cb(el => fn(el.selectedOption.value))}">${opts.map(o => `<ui5-option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>`, { hint });
    const tabOn = U.atab || ATABS[0];
    const sec = (t, html) => `<section class="ja-sec" id="ja-${ATABS.indexOf(t)}"><h3>${t}</h3><div class="ja-card">${html}</div></section>`;
    const tools = a.tools.map((t, i) => { const res = t.kind === 'Joule Skill' ? (p.artifacts.find(x => x.id === t.ref) || {}).name : t.kind === 'Documents' ? t.da : t.kind === 'Joule Agent' ? t.name : 'Calculator'; return `<div class="ja-tr">${ico({ Calculator: 'simulate', Documents: 'documents', 'Joule Skill': 'da', 'Joule Agent': 'person-placeholder' }[t.kind], 'purple', 'md')}<ui5-input value="${esc(t.name)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => { t.name = el.value; dirty(true); })}"></ui5-input><span>${esc(t.desc || '')}${t.confirm ? ' <ui5-tag design="Information">Asks for confirmation</ui5-tag>' : ''}</span><span>${t.kind === 'Joule Skill' && res ? `<ui5-link data-cb="${cb(() => PA.openArt(p, p.artifacts.find(x => x.id === t.ref)))}">${esc(res)}</ui5-link>` : esc(res || '-')}</span><span>${ro ? '' : `<ui5-button design="Transparent" icon="edit" tooltip="Edit description" data-cb="${cb(() => form({ title: 'Edit Tool', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: t.name }, { name: 'desc', label: 'Description', type: 'textarea', req: true, value: t.desc, hint: 'The tool description helps the agent understand how and when to use the tool.' },
      ...(t.kind !== 'Joule Skill' ? [] : [{ name: 'confirm', label: 'Require user confirmation before running', type: 'switch', value: !!t.confirm, hint: 'The agent shows a message with the replies "Yes, proceed" and "No, cancel" and runs the skill only after a yes.' },
        { name: 'prompt', label: 'Prompt for Generated Response', type: 'textarea', req: true, value: t.prompt || '', show: x => x.confirm, hint: 'A model writes the message from this prompt. Say what the person must see, for example the values that will be saved. A sample text can have placeholders such as &lt;product&gt;. Plain text only, no markdown.' }])], submit: 'Apply', onSubmit: x => { t.name = x.name; t.desc = x.desc; if (t.kind === 'Joule Skill') { t.confirm = !!x.confirm; t.prompt = x.confirm ? x.prompt : ''; } dirty(true); } }))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Remove" data-cb="${cb(() => { a.tools.splice(i, 1); dirty(true); })}"></ui5-button>`}</span></div>`; }).join('');
    const body = sec('Expertise and Instructions', ta('expertise', 'Expertise', true, 'e.g. You are an agent that is helpful for getting order details and greeting users', 'e.g., Store Manager, HR Recruiter', 2) + ta('instructions', 'Instructions', true, 'Describe which tasks the agent performs, e.g. When asked to greet users, use this skill "Greeting User".', 'Name tools in double quotes. Leave the instructions short and concrete; give examples of the expected result.', 5) + ta('context', 'Additional Context', false, '## Recommended tools\nIf the question is about X then prefer using the calculator tool', 'Guides how the agent deals with situations and tools. Start each block with two pound signs (##).', 4))
      + sec('Model Settings', sel('jaProv', 'LLM Provider', m.provider, Object.keys(PROV), v => { m.provider = v; m.base = PROV[v][0]; m.adv = PLAN_DEF[v]; if (m.bProvider === v) m.bProvider = Object.keys(PROV).find(x => x !== v); dirty(true); }, 'Choose the service that provides the AI models for your agent. Your choice of provider determines which models are available for selection below.')
        + sel('jaBase', 'Response model', m.base, PROV[m.provider], v => { m.base = v; dirty(); }, 'The model used for generating the final user-facing response.') + sel('jaAdv', 'Planning model', m.adv, PROV[m.provider], v => { m.adv = v; dirty(); }, 'The model used for planning and tool selection.')
        + `<div class="pe-hint">Postfixes show the reasoning effort: Minimal (nearly no reasoning), Low (very basic reasoning), Auto (the model decides).</div><div class="js-sw"><b>Enable Backup LLM Provider</b><ui5-switch id="jaBk" ${m.backup ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { m.backup = el.checked; dirty(true); })}"></ui5-switch></div><div class="pe-hint">Enable Back-up LLM to prevent downtime with an automatic failover to a secondary provider. The backup LLM is triggered automatically if the primary provider is slow or unavailable.</div>`
        + (m.backup ? sel('jaBProv', 'LLM Provider', m.bProvider, Object.keys(PROV).filter(x => x !== m.provider), v => { m.bProvider = v; m.bBase = ''; m.bAdv = ''; dirty(true); }) + sel('jaBBase', 'Response model', m.bBase || PROV[m.bProvider][0], PROV[m.bProvider], v => { m.bBase = v; dirty(); }) + sel('jaBAdv', 'Planning model', m.bAdv || PLAN_DEF[m.bProvider], PROV[m.bProvider], v => { m.bAdv = v; dirty(); }) : '')
        + `<h4>Agent Execution Steps</h4><div class="pe-hint">More steps allow for deeper problem-solving but increase cost and processing time. (Total Steps per Execution = Thinking Steps + Setup Steps + Review Steps).</div><ui5-label show-colon>Maximum Number of Thinking Steps</ui5-label><div class="ac-row"><ui5-slider id="jaSteps" class="grow" min="5" max="100" value="${m.steps}" show-tooltip ${ro ? 'disabled' : ''} data-chg="${cb(el => { m.steps = Math.round(el.value); dirty(true); })}"></ui5-slider><b>${m.steps}</b></div><div class="pe-hint">Select the limit for your agent's thinking steps, with a minimum value of 5 and a maximum of 100.</div>
        <ui5-checkbox id="jaPre" text="Pre-processing steps" ${m.pre ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { m.pre = el.checked; dirty(); })}"></ui5-checkbox><div class="pe-hint">Disable pre-processing steps (direct instructions, decomposition, planning) if you are an expert in prompting and can provide good tasks and plans.</div>
        <ui5-checkbox id="jaPost" text="Post-processing steps" ${m.post ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { m.post = el.checked; dirty(); })}"></ui5-checkbox><div class="pe-hint">Refinement bundles the intermediate and final answers. Use it for problems that need multiple steps or elaborate answers.</div>`)
      + sec('MCP Servers', `<div class="ac-row"><span class="grow pe-hint">Connect the agent with external applications through MCP servers. Destinations must be streamable HTTPS, have the additional property sap-joule-studio-mcp-server = true, and exist with the same name in the Joule subaccount.</span>${ro ? '' : `<ui5-button id="jaAddMcp" data-cb="${cb(() => SB.mcp.dlg(a, null, () => dirty(true)))}">Add MCP Server</ui5-button>`}</div>${SB.mcp.rows(a, ro, () => dirty(true))}<ui5-message-strip design="Critical" hide-close-button>Only connect to trusted, verified and explicitly authorized MCP servers.</ui5-message-strip>`)
      + sec('Tools', `<div class="ac-row"><span class="grow pe-hint">Add tools to provide the Agent with additional context or access to system data, and to perform actions for you.</span>${ro ? '' : `<ui5-button id="jaAddTool" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Calculator', icon: 'simulate', fn: () => toolDlg(p, a, 'Calculator', () => dirty(true)) }, { label: 'Documents', icon: 'documents', fn: () => toolDlg(p, a, 'Documents', () => dirty(true)) }, { label: 'Joule Skill', icon: 'da', fn: () => toolDlg(p, a, 'Joule Skill', () => dirty(true)) }, { label: 'Joule Agent', icon: 'person-placeholder', fn: () => toolDlg(p, a, 'Joule Agent', () => dirty(true)) }]))}">Add Tool</ui5-button>`}</div>${a.tools.length ? `<div class="ja-tr head"><span></span><span>Name</span><span>Description</span><span>Resource</span><span></span></div>${tools}` : '<p class="muted small">No tools yet.</p>'}`)
      + sec('Agent Output', `<h4>Output Format</h4>${sel('jaFmt', 'Format', a.output.format, ['Text', 'Markdown', 'JSON', 'Data Type'], v => { a.output.format = v; if (!['Text', 'Markdown'].includes(v)) a.output.interpret = false; dirty(true); }, { Text: 'Plain text with no formatting or marking.', Markdown: 'Formatted using markdown, such as headings, lists, or bold.', JSON: 'Structured data that is intended for use by other systems.', 'Data Type': 'Structured data that is intended for use by other systems.' }[a.output.format])}
        ${a.output.format === 'Data Type' ? sel('jaDt', 'Data Type', a.output.dt || '', ['', ...p.artifacts.filter(x => x.kind === 'Data Type').map(x => x.name)], v => { a.output.dt = v; dirty(true); }) : ''}
        <div class="js-sw"><b>Allow Joule to interpret the output of the agent</b><ui5-switch id="jaInt" ${a.output.interpret ? 'checked' : ''} ${ro || !['Text', 'Markdown'].includes(a.output.format) ? 'disabled' : ''} data-chg="${cb(el => { a.output.interpret = el.checked; dirty(); })}"></ui5-switch></div><div class="pe-hint">If this option is disabled, Joule will show the output exactly as provided by the agent.${['Text', 'Markdown'].includes(a.output.format) ? '' : ' Not available for JSON and Data Type, to preserve the structured data.'}</div>`);
    const head = `<div class="ja-head">${U.ahdr === false ? '' : ''}<div class="ac-row"><h2 class="grow">${esc(a.name)}</h2>${ro ? '' : `<ui5-button id="jaSave" design="Emphasized" ${a._dirty ? '' : 'disabled'} data-cb="${cb(() => PA.saveArt(p, a))}">Save</ui5-button><ui5-button id="jaEdit" data-cb="${cb(() => form({ title: 'Edit Joule Agent', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: a.name }, { name: 'ident', label: 'Identifier', type: 'readonly', value: a.ident }, { name: 'desc', label: 'Description', type: 'textarea', req: true, value: a.desc, hint: 'Provide information about its capabilities, objectives, and the tasks it can perform. Include relevant key words.' }], submit: 'Save', onSubmit: x => { a.name = x.name; a.desc = x.desc; dirty(true); } }))}">Edit</ui5-button>`}<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { render(); toast('Agent refreshed'); })}"></ui5-button></div>
      ${U.ahdr === false ? '' : `<div class="ja-desc">${ico('person-placeholder', 'purple', 'xl')}<div><ui5-label show-colon>Description</ui5-label><div>${esc(a.desc || '')}</div></div></div>`}<div class="pa-hdrtog"><ui5-button icon="${U.ahdr === false ? 'slim-arrow-down' : 'slim-arrow-up'}" data-cb="${cb(() => { U.ahdr = U.ahdr === false; render(); })}"></ui5-button></div>
      <div class="pa-otabs">${ATABS.map((t, i) => `<span class="pa-otab ${tabOn === t ? 'on' : ''}" data-cb="${cb(() => { U.atab = t; const el = $('#ja-' + i); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); $$('.ja-head .pa-otab').forEach(x => x.classList.toggle('on', x.textContent === t)); })}">${t}</span>`).join('')}</div></div>`;
    return PA.frame(p, a.id, `<div class="ja">${head}<div class="ja-body">${learn('An <b>agent</b> is not a flow: it is expertise and instructions, two models (one plans and picks tools, one writes the answer) and tools. Small agents for specific tasks work better than one big agent. Test it with <b>Test</b> at the top.', 'docs')}${body}</div></div>`, { testConsole: J.consoleOf(p), after: () => { const bd = $('.ja-body'); if (!bd) return;
      // the page stays where it was when a tool is added or the agent is saved; another agent starts at the top
      const at = U.aAt && U.aAt.id === a.id ? U.aAt.top : 0; const spy = () => { const top = bd.getBoundingClientRect().top; let cur = ATABS[0]; ATABS.forEach((t, i) => { const el = $('#ja-' + i); if (el && el.getBoundingClientRect().top - top < 120) cur = t; }); U.atab = cur; U.aAt = { id: a.id, top: bd.scrollTop }; $$('.ja-head .pa-otab').forEach(x => x.classList.toggle('on', x.textContent === cur)); };
      bd.scrollTop = at; spy(); bd.addEventListener('scroll', spy); if (at) requestAnimationFrame(() => { if (bd.isConnected && bd.scrollTop < at) bd.scrollTop = at; }); } });
  };
  function toolDlg(p, a, kind, then) {
    const fields = [];
    if (kind === 'Documents') { const das = (B().docAnalyses || []).filter(d => /ready|completed/i.test(d.status)).map(d => d.name); fields.push({ name: 'name', label: 'Tool name', req: true, placeholder: 'Enter a name' }, { name: 'desc', label: 'Description', type: 'textarea', req: true, placeholder: 'Enter a description' }, { name: 'da', label: 'Document Analysis', type: 'select', req: true, options: das, hint: das.length ? 'Document analyses are maintained in the control tower.' : 'There is no ready document analysis. Add one in Control Tower > Document Grounding.' }); }
    // Joule skills: select one or more skills of the project; each becomes a tool with the skill description (the agent reads it to pick the tool)
    if (kind === 'Joule Skill') { const sk = p.artifacts.filter(x => x.kind === 'Joule Skill' && !a.tools.some(t => t.ref === x.id));
      form({ title: 'Add Joule Skills', size: 'sm', intro: `<ui5-message-strip design="Information" hide-close-button>The agent uses the description of each skill to decide when to call it.</ui5-message-strip>
          <div class="ac-row"><span class="grow"></span><ui5-button id="jaNewSkill" icon="add" design="Transparent" data-cb="${cb(() => { $$('ui5-dialog').forEach(d => d.open = false); PA.createDlg(p, 'Joule Skill', ref => { a.tools.push({ id: uid('t'), kind, name: ref.name, desc: ref.desc || '', ref: ref.id, da: '' }); PA.dirty(p, a); toast(`Joule Skill ${ref.name} created and added to the agent`); PA.openArt(p, ref); }); })}">Create Joule Skill</ui5-button></div>`,
        fields: [{ name: 'refs', label: `Joule skills of ${p.name}`, type: 'checks', req: true, options: sk.map(x => ({ v: x.id, l: x.name, d: x.desc })) }], submit: 'Add',
        onSubmit: x => { x.refs.forEach(id => { const ref = p.artifacts.find(y => y.id === id); if (ref) a.tools.push({ id: uid('t'), kind, name: ref.name, desc: ref.desc || '', ref: id, da: '' }); }); then(); } });
      return; }
    // Joule agents of the project become subagents: at most 5 of its own, 25 with those below them. An agent that calls this one already would close a circle
    if (kind === 'Joule Agent') {
      const kids = x => (x.tools || []).filter(t => t.kind === 'Joule Agent').map(t => p.artifacts.find(y => y.id === t.ref)).filter(Boolean); const below = (x, seen = new Set()) => { kids(x).forEach(k => { if (!seen.has(k.id)) { seen.add(k.id); below(k, seen); } }); return seen; };
      const others = p.artifacts.filter(x => x.kind === 'Joule Agent' && x.id !== a.id && !a.tools.some(t => t.ref === x.id)); const round = others.filter(x => below(x).has(a.id)); const n = kids(a).length;
      form({ title: 'Add Joule Agents', size: 'sm', intro: `<ui5-message-strip design="Information" hide-close-button>${others.length ? 'A subagent does one part of the work. The agent uses the description of each subagent to decide when to call it.' : `${esc(p.name)} has no other agent yet. An agent can only call agents of its own project.`}</ui5-message-strip>${round.length ? `<p class="small muted">Not in the list: ${round.map(x => `<b>${esc(x.name)}</b>`).join(', ')}. ${round.length > 1 ? 'They call' : 'It calls'} ${esc(a.name)} already, and two agents can't call each other.</p>` : ''}`,
        fields: [{ name: 'refs', label: `Joule agents of ${p.name}`, type: 'checks', req: true, options: others.filter(x => !round.includes(x)).map(x => ({ v: x.id, l: x.name, d: x.desc })) }], submit: 'Add',
        onSubmit: x => {
          if (n + x.refs.length > 5) return `An agent can have 5 direct subagents${n ? `, and ${a.name} has ${n} already` : ''}. Give a subagent its own subagents, or join two agents.`;
          const all = below(a); x.refs.forEach(id => { all.add(id); below(p.artifacts.find(y => y.id === id), all); }); if (all.size > 25) return `An agent can have 25 subagents in total, with the subagents of its subagents. That would be ${all.size}.`;
          x.refs.forEach(id => { const ref = p.artifacts.find(y => y.id === id); a.tools.push({ id: uid('t'), kind, name: ref.name, desc: ref.desc || '', ref: id, da: '' }); }); then(); return undefined;
        } });
      return; }
    if (kind === 'Calculator') fields.push({ name: 'name', label: 'Tool name', req: true, value: 'Calculator' }, { name: 'desc', label: 'Description', type: 'textarea', req: true, value: 'Performs mathematical operations: + - * / % ^, comparisons, and, or, abs, ceil, floor, round, trunc, sqrt, cbrt, exp.' });
    form({ title: 'Add Tool', size: 'sm', intro: '<ui5-message-strip design="Information" hide-close-button>The tool description helps the Agent understand how and when to use the tool.</ui5-message-strip>', fields, submit: 'Add',
      onSubmit: x => { a.tools.push({ id: uid('t'), kind, name: x.name, desc: x.desc, ref: '', da: x.da || '' }); then(); } });
  }

  /* ===================================================== runtime ===================================================== */
  const words = t => String(t || '').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'with', 'get', 'give', 'show', 'please', 'from', 'what', 'this', 'that', 'can', 'you', 'are', 'how', 'when', 'your', 'given'].includes(w));
  const stm = w => w.length > 4 ? w.replace(/(ies|es|s|ing|ed)$/, '') : w;
  const score = (text, name, desc) => { const w = words(text).map(stm); const n = String(name || '').toLowerCase(); const dsc = String(desc || '').toLowerCase(); return (n && text.toLowerCase().includes(n) ? 6 : 0) + w.filter(x => n.includes(x)).length * 2 + w.filter(x => dsc.includes(x)).length; };
  // how well an MCP server fits a request: its own texts, or those of the tool that fits best
  const mcpFit = (x, text) => Math.max(score(text, x.name, x.desc), ...(x.defs || []).map(t => score(text, t.name, t.desc)));
  /* fill skill inputs from the user's words */
  const pad2 = n => String(n).padStart(2, '0');
  // a tag with title-text / subtitle-text (an illustrated message) is replaced by those texts, so the reply keeps them
  const htmlText = h => String(h || '').replace(/<[^>]*?(?:title|subtitle)-text="[^"]*"[^>]*>/g, tag => ' ' + [...tag.matchAll(/(?:title|subtitle)-text="([^"]*)"/g)].map(m => m[1] + (/[.!?]$/.test(m[1]) ? ' ' : '. ')).join('') + ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').replace(/\s+\./g, '.').trim();
  function extract(text, inp, already) {
    const t = String(text); const nm = (inp.name + ' ' + (inp.desc || '')).toLowerCase(); const used = Object.values(already || {}).map(String);
    const free = list => (list || []).find(x => !used.includes(String(x)));
    if (J.mind.isAsk(inp)) return J.mind.question(t);
    if (/^(note|comment|reason|justification)s?$/i.test(inp.name)) return J.mind.reason(t);
    // typed values first: materials, plants, quantities, dates, thresholds and IDs
    if (/material|product|robot/.test(nm)) { const v = J.mind.code(t, inp.desc) || free(t.match(/\b[A-Z]{1,3}-\d{3,5}\b/gi)); if (v) return v.toUpperCase(); }
    if (/plant/.test(nm)) { const m = /plant\s*(?:is|=|:)?\s*(\d{4})\b/i.exec(t); if (m) return m[1]; }
    if (/threshold|minimum/.test(nm)) { const m = /(?:threshold|minimum)\D{0,12}(\d+(?:\.\d+)?)/i.exec(t); if (m) return m[1]; }
    if (/quant|qty|amount of units/.test(nm)) { const m = /\b(\d+(?:\.\d+)?)\s*(?:units?|pieces?|pcs?|ea|x)\b/i.exec(t) || /(?:quantity|qty)\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)/i.exec(t); if (m) return m[1]; }
    if (/date/.test(nm)) {
      const m = /\d{4}-\d{2}-\d{2}/.exec(t); if (m) return m[0]; const d = new Date(); d.setHours(12, 0, 0, 0); const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const nx = /\b(?:next|on|by)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.exec(t); if (nx) { const w = DAYS.indexOf(nx[1].toLowerCase()); let k = (w - d.getDay() + 7) % 7; if (k === 0) k = 7; d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10); }
      // "December 15, 2025 5:00:00 PM CET" or "15 December 2025": ISO 8601 (with the time when the input wants date and time)
      const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const mm = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?:,?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?\s*(cet|cest|utc|gmt|pst|pdt|est|edt|ist)?)?/i.exec(t) || (m2 => m2 && [m2[0], m2[2], m2[1], m2[3]])(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})/i.exec(t));
      if (mm) { const mo = pad2(MON.indexOf(mm[1].slice(0, 3).toLowerCase()) + 1); const day = pad2(mm[2]); const dt = `${mm[3]}-${mo}-${day}`;
        if (!/time|iso/.test(nm) || mm[4] == null) return dt; let h = +mm[4]; if (/pm/i.test(mm[6] || '') && h < 12) h += 12; if (/am/i.test(mm[6] || '') && h === 12) h = 0;
        const tz = { cet: '+01:00', cest: '+02:00', utc: 'Z', gmt: 'Z', pst: '-08:00', pdt: '-07:00', est: '-05:00', edt: '-04:00', ist: '+05:30' }[(mm[7] || 'utc').toLowerCase()]; return `${dt}T${pad2(h)}:${mm[5]}:00${tz}`; }
      if (/\btomorrow\b/i.test(t)) { d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); } const inN = /\bin\s+(\d+)\s+(day|week)s?\b/i.exec(t); if (inN) { d.setDate(d.getDate() + +inN[1] * (/week/i.test(inN[2]) ? 7 : 1)); return d.toISOString().slice(0, 10); } }
    if (/time ?type|leave type|absence type/.test(nm)) { const m = /\b(vacation|holiday|annual|sick)\b/i.exec(t); if (m) return /sick/i.test(m[1]) ? 'SICK' : 'VACATION'; }
    // a carrier name of several words ("the carrier Fly By Night", "carrier: DHL"): the capitalized words after it
    if (/carrier/.test(nm)) { const m = /\b[Cc]arrier\s*(?:[Nn]ame)?\s*(?:is|=|:|to)?\s*["']?([A-Z][\w&'-]*(?:\s+[A-Z][\w&'-]*)*)/.exec(t); if (m) return m[1]; }
    const after = new RegExp(`(?:${[inp.name, inp.desc].filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s*(?:is|=|:|of)?\\s*["']?([\\w@.\\-]+)`, 'i').exec(t);
    if (after && !/^(is|of|the|a|for|in|at)$/i.test(after[1])) return after[1].replace(/[.,;:!?]+$/, '');
    const pair = () => { const re2 = /\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\b/g; let m; while ((m = re2.exec(t))) { if (!/^(Please|The|My|Joule|Badge|Employee|Business|Partner|Community|Can|Could|Would|Will|Thanks|Thank|Hello|Hi|Dear)$/.test(m[1])) return m; } return null; };
    if (/last ?name|surname|family name/.test(nm)) { const m = pair(); if (m) return m[2]; }
    if (/name/.test(nm)) { const re = /\b(?:[Mm]y name is|I am|I'm|[Nn]amed|[Nn]ame is|[Cc]alled|[Ff]or|[Ii]f|[Cc]heck|[Ff]ind|[Gg]reet|[Hh]ello|[Hh]i)\s+([A-ZÄÖÜ][a-zäöüß]+)/g; let m; while ((m = re.exec(t))) { if (!/^(Me|My|The|Employee|Badge|Order|Status|Community|Customer|User|Joule|System|There|This|That|It)$/.test(m[1])) return m[1]; } const m2 = /first ?name|^name\b/.test(nm) && pair(); if (m2) return m2[1]; }
    if (/mail/.test(nm)) { const m = /[\w.+-]+@[\w-]+\.[\w.]+/.exec(t); if (m) return m[0]; }
    // an ID right after the words of the input ("sales order 12345", "business partner 10100001"), so two IDs in one message go to the right inputs
    const phr = [inp.name.replace(/([a-z])([A-Z])/g, '$1 $2'), inp.desc || ''].map(x => x.toLowerCase().replace(/\b(id|number|no|key|the|of|a)\b/g, ' ').replace(/[^a-z ]/g, ' ').trim().replace(/\s+/g, ' ')).filter(x => x.length > 2);
    for (const ph of phr) { const m = new RegExp(`${ph.replace(/ /g, '\\s*')}\\s*(?:id|number|no\\.?|#)?\\s*(\\d{5,10})\\b`, 'i').exec(t); if (m && !used.includes(m[1])) return m[1]; }
    // an ID right after "ID", "number" or "#" (short IDs such as "Maintenance Order ID 1")
    if (/\bid\b|number|\bno\b/.test(nm)) { const head = phr.find(ph => new RegExp(ph.replace(/ /g, '\\s*'), 'i').test(t)); if (head) { const m = new RegExp(`${head.replace(/ /g, '\\s*')}\\s*(?:id|number|no\\.?|#)\\s*:?\\s*([A-Za-z0-9-]+)`, 'i').exec(t); if (m && !used.includes(m[1])) return m[1]; } }
    // alphanumeric IDs such as 91001DBW
    if (/track|shipment|id\b|number/.test(nm)) { const v = free(t.match(/\b\d{3,}[A-Z]{1,6}\b|\b[A-Z]{1,4}\d{4,}\b/g)); if (v) return v; }
    if (/order|partner|supplier|vendor|customer|employee|document|requisition/.test(nm)) { const v = free(t.match(/\b\d{5,10}\b/g)); if (v) return v; }
    if (/id|number|no\b|key/.test(nm)) { const nums = t.match(/\b[A-Z]{3,6}\b|\b\d{3,}\b/g) || []; const v = free(nums); if (v) return v; }
    if (/status/.test(nm)) { const m = /\b[Ss]tatus\s*(?:is|=|:|of|to)?\s*["']?([A-Z][A-Z_]{1,}|[Ll]ost|[Ss]tolen|[Nn]ew|[Dd]amaged|[Ee]xpired|[Bb]locked)\b/.exec(t) || /\b(requested|approved|rejected|active|inactive|open|closed|created|lost|stolen)\b/i.exec(t); if (m) return m[1].toUpperCase(); }
    return '';
  }
  /* run a skill: frames is a stack of {list, i}; a Confirmation Message pauses it */
  function startSkill(env, sk, ins, parent) {
    const ctx = { vals: {}, out: [], ev: parent || [], sk, env };
    (sk.ins || []).forEach(i => { ctx.vals[`Skill Inputs › ${i.name}`] = ins[i.name] ?? ''; });
    (sk.vars || []).forEach(v => { ctx.vals[`Skill Variables › ${v.name}`] = v.init ?? ''; });
    const u = S.me || {}; [['User\'s unique ID', u.email || 'user'], ['User\'s email', u.email || ''], ['User\'s first name', (u.name || 'Dear Learner').split(' ')[0]], ['User\'s last name', (u.name || '').split(' ').slice(1).join(' ')], ['User\'s language', 'en'], ['Current date', new Date().toISOString()]].forEach(([k, v]) => { ctx.vals[`Skill Metadata › ${k}`] = v; });
    ctx.frames = [{ list: sk.steps, i: 0 }];
    return ctx;
  }
  const getter = ctx => k => { if (k in ctx.vals) return ctx.vals[k]; const short = k.split(' › ').pop(); const hit = Object.keys(ctx.vals).find(x => x.endsWith(' › ' + short)); return hit ? ctx.vals[hit] : ''; };
  const ev = (list, name, icon, data = {}) => { const e = Object.assign({ id: uid('e'), name, icon: icon === 'chev' ? 'process' : icon, kids: [], at: Date.now(), ms: 20 + Math.round(Math.random() * 180) }, data); list.push(e); return e; };
  /* The run functions are generators: "yield" waits for the answer of an action. Most actions answer in the same moment, those of an app that
     is deployed on Cloud Foundry later. DST.run (js/dest-call.js) gives the result itself, or a promise when something had to wait. */
  function* runFrames(env, ctx) {
    const get = getter(ctx); const p = env.p;
    while (ctx.frames.length) {
      const f = ctx.frames[ctx.frames.length - 1];
      if (f.i >= f.list.length) { ctx.frames.pop(); continue; }
      const s = f.list[f.i++]; const c = s.cfg || {}; const mapIn = () => Object.fromEntries(Object.entries(c.map || {}).map(([k, v]) => [k, resolve(v, get)]));
      if (s.type === 'Call Action') {
        const ac = actOf(s); const x = actProj(c.proj); const vals = mapIn();
        const e = ev(ctx.ev, s.name, 'connected', { kind: 'API call', inputs: vals, spec: ac && ac.spec, set: ac && ac.set, method: ac && ac.method, path: ac && ac.path });
        if (!ac) { e.err = 'The action was not found'; ctx.out.push({ t: '', html: renderMsg({ type: 'Illustrated Message', illus: 'Unable To Load', title: 'Request Failed', text: 'The action is not available.' }) }); return 'stop'; }
        const destName = (env.vars || {})[c.dest]; if (env.mode === 'runtime' && c.dest && !destName && env.needDest) { e.err = `Destination variable ${c.dest} is not set`; }
        const res = env.dry ? env.dry(ac, vals) : SB.actSim ? yield SB.actSim(x, ac, vals, destName) : { code: 200, json: {} };
        let data = res.json; if (data && data.d) data = data.d.results || data.d; if (data && Array.isArray(data.value)) data = data.value; e.outputs = { status: res.code, result: data }; e.ms = 300 + Math.round(Math.random() * 900);
        ctx.vals[`${s.name} › Status Code`] = res.code;
        const rec = Array.isArray(data) ? data[0] || {} : data || {}; Object.entries(rec).forEach(([k, v]) => { ctx.vals[`${s.name} › ${k}`] = v; });
        if (Array.isArray(data)) ctx.vals[`${s.name} › results`] = data;
        if (res.auth !== undefined) e.auth = res.auth;
        if (res.code >= 400) { ctx.failed = res.code; const o = (s.outs || []).find(o => o.code === 'Any Error' || o.code === String(res.code) || (o.code.endsWith('XX') && String(res.code)[0] === o.code[0])); e.err = `${res.code} ${res.text}`; if (o) { ctx.frames.push({ list: o.steps, i: 0 }); continue; } ctx.out.push({ t: '', html: renderMsg({ type: 'Illustrated Message', illus: 'Unable To Load', title: 'Request Failed', text: `The request failed with ${res.code} ${res.text}.` }) }); return 'stop'; }
        if ((s.ok || []).length) ctx.frames.push({ list: s.ok, i: 0 });
        continue;
      }
      if (s.type === 'Run Process' || s.type === 'Run Automation') {
        if (env.dry) continue;
        const r = refOf(p, s); const vals = mapIn(); const e = ev(ctx.ev, s.name, s.type === 'Run Process' ? 'process' : 'action-settings', { kind: s.type, inputs: vals });
        if (r) { const id = guid(); B().instances = B().instances || [];
          // a process without user tasks (for example only a Send Mail step) runs to its end at once; one with forms or approvals waits for them
          const stepsOf2 = l => (l || []).flatMap(x => [x, ...Object.values(x.outs || {}).flatMap(o => stepsOf2(Array.isArray(o) ? o : o.steps || []))]); const st2 = stepsOf2(r.a.steps); const human = st2.some(x => ['Form', 'Approval'].includes(x.type)); const done2 = c.wait || (s.type === 'Run Process' && !human);
          const mails = s.type === 'Run Process' ? st2.filter(x => x.type === 'Mail').map(x => ({ t: `${x.name}: mail sent to ${String((x.cfg || {}).to || '').replace(/\$\{([^}]+)\}/g, (m0, k) => vals[k.split(' › ').pop()] || k)}`, at: Date.now() + 1e3, by: 'System' })) : [];
          B().instances.unshift({ id, name: r.a.name, subject: r.a.name, status: done2 ? 'Completed' : 'Running', env: env.envName || 'Private', started: Date.now(), by: ME(), project: r.p.name, version: (r.v || {}).v || '1.0.0', def: `${r.p.name.toLowerCase()}.${r.a.name.replace(/\W+/g, '').toLowerCase()}`, ctx: { startEvent: vals }, logs: [{ t: s.type === 'Run Process' ? 'Workflow Started' : 'Automation Started', at: Date.now(), by: 'Joule' }, ...mails, ...(done2 ? [{ t: s.type === 'Run Process' ? 'Workflow Completed' : 'Automation Completed', at: Date.now() + 2e3, by: 'System' }] : [])], tasks: [], completed: done2 ? Date.now() + 2e3 : null, root: id, parent: '', kind: s.type === 'Run Process' ? 'Process' : 'Automation', bk: '' }); e.outputs = { instanceId: id };
          const io = s.type === 'Run Process' ? procIO(r.a) : autoIO(r.a); if (c.wait) io.outs.forEach(o => { ctx.vals[`${s.name} › ${o.k}`] = /num/i.test(o.t) ? 1 : /bool/i.test(o.t) ? true : `${o.k} value`; }); save(); }
        else e.err = 'Not found';
        continue;
      }
      if (s.type === 'Launch Joule Skill') { const r = refOf(p, s); const e = ev(ctx.ev, s.name, 'da', { kind: 'Skill', inputs: mapIn(), ref: r ? r.a.name : '' }); if (r) { const sub = startSkill(env, r.a, mapIn(), e.kids); yield* runFrames(env, sub); const outs = finish(env, sub); Object.entries(sub.vals).forEach(([k, v]) => { if (!/^Skill (Inputs|Metadata|Variables) ›/.test(k) && v != null && typeof v !== 'object') ctx.vals[`${s.name} › ${k.split(' › ').pop()}`] = v; }); Object.entries(outs).forEach(([k, v]) => { ctx.vals[`${s.name} › ${k}`] = v; }); e.outputs = outs; sub.out.forEach(o => ctx.out.push(o)); } continue; }
      if (s.type === 'Check Condition') {
        const e = ev(ctx.ev, 'Check condition', 'split'); const test = r => { const l = get(r.l); const L = String(l ?? '').toLowerCase(); const R = String(resolve(r.r, get) ?? '').toLowerCase(); return { 'is equal to': L === R, 'is not equal to': L !== R, contains: L.includes(R), 'does not contain': !L.includes(R), 'is greater than': +l > +R, 'is less than': +l < +R, 'is empty': L === '', 'is not empty': L !== '' }[r.op]; };
        const b = s.branches.find(b => b.mode === 'Any' ? b.rules.some(test) : b.rules.every(test)); e.outputs = { branch: b ? b.name : 'Default' }; ctx.frames.push({ list: b ? b.steps : s.def.steps, i: 0 }); continue;
      }
      if (s.type === 'Set Variables') { const e = ev(ctx.ev, 'Set variables', 'source-code'); e.outputs = {}; (c.sets || []).forEach(x => { if (!x.v) return; const v = resolve(x.val, get); ctx.vals[`Skill Variables › ${x.v}`] = v; e.outputs[x.v] = v; }); continue; }
      if (s.type === 'Send Message') { ev(ctx.ev, 'Send message', 'discussion'); ctx.out.push({ t: '', html: renderMsg(c.msg, get) }); continue; }
      if (s.type === 'Send Status Update') { ev(ctx.ev, 'Status update', 'message-information'); ctx.out.push({ t: '', html: renderMsg(Object.assign({ type: 'Status' }, c.msg), get) }); continue; }
      if (s.type === 'Confirmation Message') { ev(ctx.ev, 'Confirmation request', 'question-mark'); ctx.out.push({ t: '', html: renderMsg(Object.assign({ type: 'Confirm' }, c.msg), get, true), confirm: true }); return 'pause'; }
    }
    return 'done';
  }
  // what a skill gives when its actions answer like this: answer(action, values) = {code, text, json}. Nothing is called and nothing is saved
  J.dry = (p, sk, ins, answer) => { const env = { p, vars: {}, mode: 'dry', dry: answer }; const ctx = startSkill(env, sk, ins, []); DST.run(runFrames(env, ctx)); return finish(env, ctx); };
  function finish(env, ctx) { const get = getter(ctx); const o = {}; (ctx.sk.outs || []).forEach(x => { o[x.name] = resolve(ctx.sk.endMap[x.ident], get); }); return o; }
  /* Joule's answer to one user message, against a list of capabilities {p, a}; conv keeps slot filling and confirmations */
  function* respond(env, caps, text, conv) {
    const root = []; const orch = ev(root, 'Scenario orchestration', 'chev'); const out = [];
    const reply = (t, html) => out.push({ t, html });
    if (conv.agentPend) return yield* agentReply(env, caps, text, conv, orch, out);
    if (conv.confirm) {
      const pend = conv.confirm; delete conv.confirm; const yes = /^(confirm|yes|ok|y|sure|go)/i.test(text.trim()) || text === (pend.ctx.sk && '__ok');
      ev(orch.kids, yes ? 'Request approved' : 'Request cancelled', yes ? 'accept' : 'decline');
      if (!yes) { reply('', '<div class="js-bub">Okay, I cancelled the request.</div>'); return { out, root }; }
      return yield* runSkill(env, pend.cap, pend.ctx, orch, out, conv, true);
    }
    if (conv.slot) {
      const sl = conv.slot; delete conv.slot; (sl.cap.a.ins || []).forEach(i => { if (!sl.ins[i.name]) { const v = extract(text, i, sl.ins); if (v) sl.ins[i.name] = v; } }); if (!sl.ins[sl.need[0].name]) sl.ins[sl.need[0].name] = text.trim().replace(/[.!]$/, '');
      ev(orch.kids, 'Resolving input slots', 'search', { inputs: Object.assign({}, sl.ins) });
      return yield* fill(env, sl.cap, sl.ins, text, orch, out, conv);
    }
    const sel = ev(orch.kids, 'Scenario selection', 'split');
    // abbreviations an LLM reads as words: "I need a PR" is about a purchase requisition
    const stx = String(text).replace(/\bPRs?\b/g, 'purchase requisition').replace(/\bPOs?\b/g, 'purchase order');
    const sc0 = c => { const d = c.a.desc + ' ' + (c.a.ins || []).map(i => i.desc).join(' '); return score(stx, c.a.name, d) + (J.mind.family(text, d) ? 3 : 0); };
    // An agent that has a skill as a tool wraps it: the agent competes with the skill's score and wins a tie, so its instructions (confirmation, reasoning) apply.
    const capScore = (c, d) => { let s = sc0(c); if (c.a.kind === 'Joule Agent' && d < 3) (c.a.tools || []).forEach(t => { const k = caps.find(x => x.a.id === t.ref); if (k && (t.kind === 'Joule Skill' || t.kind === 'Joule Agent')) s = Math.max(s, capScore(k, d + 1) + 0.5); else if (t.kind !== 'Calculator') s = Math.max(s, score(stx, t.name, t.desc || '') + (t.kind === 'Documents' && docAnswer(t, text).hits.length ? 2 : 0)); });
      if (c.a.kind === 'Joule Agent') (c.a.mcp || []).forEach(x => { s = Math.max(s, mcpFit(x, stx)); }); return s; };
    // Words of the request that fit only one candidate (its texts, or those of its tools) decide between candidates that share the common
    // words, as an LLM reading the descriptions would: "policy" picks the agent about maintenance policies, not the one that checks orders.
    // They only order candidates that fit anyway (s >= 2), so they never turn an unrelated request into a match.
    const pool = caps.filter(c => c.a.kind !== 'Joule Skill' || c.a.direct !== false);
    const capTxt = (c, d) => `${c.a.name} ${c.a.desc || ''} ${(c.a.ins || []).map(i => i.desc || '').join(' ')}` + (c.a.kind === 'Joule Agent' && d < 3 ? (c.a.tools || []).map(t => { const k = caps.find(x => x.a.id === t.ref); return ' ' + (k && (t.kind === 'Joule Skill' || t.kind === 'Joule Agent') ? capTxt(k, d + 1) : `${t.name} ${t.desc || ''}`); }).join('') : '');
    const txts = pool.map(c => capTxt(c, 0).toLowerCase()); const qw = [...new Set(words(stx).map(w => stm(w).replace(/y$/, '')).filter(w => w.length > 3))];
    const own = i => qw.filter(w => txts[i].includes(w) && txts.filter(t => t.includes(w)).length === 1).length;
    const key = x => x.s + (x.s >= 2 ? x.b : 0);
    const ranked = pool.map((c, i) => ({ c, s: capScore(c, 0), b: pool.length > 1 ? 2 * own(i) : 0 })).sort((x, y) => key(y) - key(x));
    // nothing fits: a question goes to an agent grounded in documents, which can say that the documents do not cover it. An agent that looks
    // answers up with a skill gets it too, when its description names one thing that the question is about
    const served = c => c.a.kind === 'Joule Agent' && (c.a.mcp || []).some(SB.mcp.live);
    const looksUp = c => c.a.kind === 'Joule Agent' && (served(c) || (c.a.tools || []).some(t => { const k = caps.find(x => x.a.id === t.ref); return k && J.mind.asks(k.a); }) || !!lister(c.a, id => (caps.find(x => x.a.id === id) || {}).a));
    if ((!ranked.length || ranked[0].s < 2) && /\?\s*$|^(what|how|when|where|who|which|is|are|can|do|does)\b/i.test(text.trim())) { const g = ranked.find(x => x.c.a.kind === 'Joule Agent' && (x.c.a.tools || []).some(t => t.kind === 'Documents')) || ranked.find(x => x.s >= 1 && looksUp(x.c)); if (g) g.s = 2; ranked.sort((x, y) => key(y) - key(x)); }
    // a follow-up that fits nothing else ("Thanks, I meant John") stays with the skill of the previous turn when it fills that skill's inputs
    if (conv.lastCap && (!ranked.length || ranked[0].s < 2)) { const r = ranked.find(x => x.c.a.id === conv.lastCap);
      if (r && (r.c.a.kind === 'Joule Agent' ? served(r.c) || (J.mind.isQuestion(text) && looksUp(r.c)) : (r.c.a.ins || []).some(i => extract(text, i, {})))) { r.s = 2; r.follow = true; ranked.sort((x, y) => key(y) - key(x)); } }
    sel.outputs = { candidates: ranked.slice(0, 3).map(x => `${x.c.a.name} (${key(x)}${x.follow ? ', follow-up' : ''})`) };
    if (!ranked.length || ranked[0].s < 2) { sel.outputs.selected = 'none'; reply('', '<div class="js-bub">Sorry, I cannot help you with that.</div>'); return { out, root, none: true }; }
    const cap = ranked[0].c; sel.outputs.selected = cap.a.name; conv.lastCap = cap.a.id;
    if (cap.a.kind === 'Joule Agent') return yield* runAgent(env, cap, text, orch, out, conv);
    const ins = {}; (cap.a.ins || []).forEach(i => { const v = extract(text, i, ins); if (v) ins[i.name] = v; });
    // Joule keeps the conversation context: values given earlier for the same record (the same first input, such as a shipment ID) fill the missing inputs
    const mem = (conv.skillMem || {})[cap.a.id]; const k0 = (cap.a.ins || [])[0];
    if (mem && k0 && ins[k0.name] && String(mem[k0.name]) === String(ins[k0.name])) (cap.a.ins || []).forEach(i => { if (!ins[i.name] && mem[i.name]) ins[i.name] = mem[i.name]; });
    ev(orch.kids, 'Resolving input slots', 'search', { inputs: Object.assign({}, ins) });
    return yield* fill(env, cap, ins, text, orch, out, conv);
  }
  function* fill(env, cap, ins, text, orch, out, conv) {
    const need = (cap.a.ins || []).filter(i => i.req && !String(ins[i.name] || '').trim());
    if (need.length) { conv.slot = { cap, ins, need }; out.push({ t: '', html: `<div class="js-bub">Please provide the ${esc((need[0].desc || need[0].name).toLowerCase())}.</div>` }); return { out, root: orch._root || [orch] }; }
    (conv.skillMem = conv.skillMem || {})[cap.a.id] = Object.assign({}, ins);
    const ctx = startSkill(env, cap.a, ins, null);
    return yield* runSkill(env, cap, ctx, orch, out, conv);
  }
  /* Joule's generated response for one output with records, like the cards SAP's Joule generates: one record as an object card
     ("Employee Information" with its fields), several as a list card whose rows open a detail card, none as a short answer. */
  const humanK = k => String(k).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  const singK = k => { const h = humanK(k); return /ies$/.test(h) ? h.slice(0, -3) + 'y' : /[^s]s$/.test(h) ? h.slice(0, -1) : h; };
  const recName = r => { const f = Object.keys(r).find(k => /^first_?name$/i.test(k)); const l = Object.keys(r).find(k => /^last_?name$/i.test(k)); if (f && l && r[f]) return `${r[f]} ${r[l] || ''}`.trim();
    const n = Object.keys(r).find(k => /full_?name|^name$|description/i.test(k)); if (n && r[n]) return String(r[n]); const v = Object.values(r).find(x => typeof x === 'string' && x); return v || 'Record'; };
  const kvs = (r, skip) => Object.entries(r).filter(([k, v]) => scal(v) && !/^(__|@)/.test(k) && !(skip || []).includes(k)).map(([k, v]) => `<div class="jg-kv"><span>${esc(humanK(k))}</span><b>${esc(v)}</b></div>`).join('');
  function genUI(a, vals, ctx) {
    const recs = v => { const l = Array.isArray(v) ? v : v && typeof v === 'object' ? (Array.isArray(v.results) ? v.results : Array.isArray(v.value) ? v.value : null) : null; return l && l.every(r => r && typeof r === 'object' && !Array.isArray(r)) ? l : null; };
    const lists = vals.filter(([, v]) => recs(v)); if (lists.length !== 1 || vals.length > 1 && vals.some(([, v]) => !recs(v) && typeof v === 'object')) return '';
    const [k, v] = lists[0]; const l = recs(v); const one = singK(k);
    const asked = Object.entries(ctx.vals).filter(([x, y]) => /^Skill Inputs ›/.test(x) && scal(y)).map(([x, y]) => `${humanK(x.split(' › ')[1])} ${y}`).join(', ');
    const more = vals.filter(([x, y]) => x !== k && scal(y)).map(([x, y]) => `${esc(humanK(x))} <b>${esc(y)}</b>`).join(', ');
    if (!l.length) return `<div class="js-bub">I could not find any ${esc(humanK(k).toLowerCase())}${asked ? ` for ${esc(asked)}` : ''}.${more ? ' ' + more + '.' : ''}</div>`;
    const nameKeys = r => Object.keys(r).filter(x => /^(first|last)_?name$|full_?name/i.test(x));
    if (l.length === 1) { const r = l[0]; return `<div class="js-card jg-card"><b class="jg-t">${esc(one)} Information</b><div class="small muted">${esc(humanK(a.name))}</div><div class="small">Details of the ${esc(one.toLowerCase())} ${esc(recName(r))}.</div>${kvs(r)}${more ? `<div class="small">${more}</div>` : ''}</div>`; }
    const shown = l.slice(0, 20);
    return `<div class="jg-lc"><div class="js-card jg-list"><b class="jg-t">${esc(one)} List</b>${shown.map((r, i) => `<div class="jg-li ${i ? '' : 'on'}" data-i="${i}">${esc(recName(r))}</div>`).join('')}${l.length > shown.length ? `<div class="small muted">and ${l.length - shown.length} more</div>` : ''}</div>
      <div class="js-card jg-dets">${shown.map((r, i) => `<div class="jg-det" data-i="${i}" ${i ? 'hidden' : ''}><b class="jg-t">${esc(recName(r))}</b>${kvs(r, nameKeys(r))}</div>`).join('')}</div></div>${more ? `<div class="js-bub">${more}</div>` : ''}`;
  }
  function* runSkill(env, cap, ctx, orch, out, conv, resumed) {
    const e = resumed && ctx._ev ? ctx._ev : ev(orch.kids, cap.a.name, 'da', { kind: 'Skill', inputs: Object.fromEntries((cap.a.ins || []).map(i => [i.name, ctx.vals[`Skill Inputs › ${i.name}`]])) });
    ctx._ev = e; ctx.ev = e.kids; ctx.out = [];
    const st = yield* runFrames(env, ctx); ctx.out.forEach(o => out.push(o));
    // a run resumed after a confirmation goes on in the skill node of the earlier turn: the summary of this turn includes it (its actions ran now)
    const also = resumed ? [e] : [];
    if (st === 'pause') { conv.confirm = { cap, ctx }; return { out, root: [orch], also }; }
    const outs = finish(env, ctx); e.outputs = outs;
    if (st === 'done' && cap.a.genResp !== false) {
      ev(orch.kids, 'Response generation', 'ai');
      const vals = Object.entries(outs).filter(([, v]) => v !== '' && v != null);
      const ui = genUI(cap.a, vals, ctx);
      if (ui) out.push({ t: '', html: ui });
      else if (!ctx.out.length || vals.length) out.push({ t: '', html: `<div class="js-bub">${vals.length ? `${esc(cap.a.name.replace(/([a-z])([A-Z])/g, '$1 $2'))}: ${vals.map(([k, v]) => typeof v === 'object' && v ? `${esc(k)}:${esc(valText(v)).replace(/\n/g, '<br>')}` : `${esc(k)} <b>${esc(v)}</b>`).join(', ')}${vals.some(([, v]) => typeof v === 'object' && v) ? '' : '.'}` : `Done. I ran "${esc(cap.a.name)}".`}</div>` });
    }
    return { out, root: [orch], also };
  }
  const calc = t => { const m = /(-?[\d.]+\s*(?:[-+*/%^]\s*-?[\d.]+\s*)+)/.exec(String(t).replace(/(\d),(\d)/g, '$1$2')); if (!m) return null; try { const v = Function(`"use strict";return (${m[1].replace(/\^/g, '**')})`)(); return { expr: m[1].trim(), v: Math.round(v * 1e6) / 1e6 }; } catch (e) { return null; } };
  /* ---------- agents: tool planning, slot filling, a confirmation gate before writes, reasoning on results ---------- */
  // an operation of a service, such as POST /ask, changes data only when its name says so
  const OPW = /^(creat|add|sav|stor|updat|chang|set|delet|remov|cancel|send|post|book|order|submit|approv|reject|load|import|register|releas|report|confirm|start|stop|clos|assign)/i;
  const acWrites = ac => ac.method !== 'GET' && !(ac.set === '' && !OPW.test(ac.path.replace(/\(.*?\)/g, '').split(/[/.]/).pop()));
  const skillWrites = s => { let w = false; walk(s.steps, st => { if (st.type === 'Call Action') { const ac = actOf(st); if (ac && acWrites(ac)) w = true; } if (st.type === 'Run Process' || st.type === 'Run Automation') w = true; }); return w; };
  const allIds = (text, re) => [...new Set(String(text).match(re) || [])];
  const numOf = v => typeof v === 'number' ? v : (v !== '' && v != null && !isNaN(+v) ? +v : null);
  // facts: the field values a skill run produced (its action results, launched skills and outputs)
  function factsOf(ctx, outs) { const f = {}; Object.entries(ctx.vals).forEach(([k, v]) => { if (/^Skill (Metadata|Variables) ›/.test(k)) return; if (v != null && typeof v !== 'object') f[k.split(' › ').pop()] = v; }); Object.entries(outs || {}).forEach(([k, v]) => { if (v != null && typeof v !== 'object') f[k] = v; }); return f; }
  const pick = (f, re) => { const k = Object.keys(f).find(x => re.test(x) && numOf(f[x]) != null); return k ? numOf(f[k]) : null; };
  const stockOf = f => { const x = pick(f, /StkQty/i); if (x != null) return x; const k = Object.keys(f).find(y => /stock|avail|on.?hand/i.test(y) && !/type|unit|status|code/i.test(y) && numOf(f[y]) != null); return k ? numOf(f[k]) : null; };
  const fmtN = n => Number(n).toLocaleString('en-US');
  const docAnswer = (t, text) => {
    const da = (B().docAnalyses || []).find(d => d.name === t.da); if (da && SB.daRegister) SB.daRegister(da); const docs = (da && da.docs) || ['leave-policy.pdf', 'travel-policy.pdf', 'code-of-conduct.pdf'];
    const O = typeof LP !== 'undefined' && LP.orch; const hits = O && O.retrieve ? O.retrieve(text, [{ id: 'da', docs }], false, 3) : [];
    const best = hits.filter(h => h.score >= 2); return { hits: best, text: best.length ? `According to ${best[0].doc}: "${best[0].text}"${best[1] && best[1].doc !== best[0].doc ? ` Also, ${best[1].doc}: "${best[1].text}"` : ''}` : `This is not covered in the documents of "${t.da}".` };
  };
  // a readable form of skill outputs and action results for agent answers (lists as lines, objects as field: value)
  const scal = v => v != null && typeof v !== 'object' && v !== '';
  const rowText = r => Object.entries(r).filter(([k, v]) => scal(v) && !/^(__|altKey|@)/.test(k)).slice(0, 6).map(([k, v]) => `${k}: ${v}`).join(', ');
  const valText = v => Array.isArray(v) ? (v.length ? v.slice(0, 10).map(r => '\n- ' + (r && typeof r === 'object' ? rowText(r) : r)).join('') : ' none') : v && typeof v === 'object' ? (Array.isArray(v.results) ? valText(v.results) : Array.isArray(v.value) ? valText(v.value) : v.d ? valText(v.d) : rowText(v)) : String(v);
  const outText = o => Object.entries(o || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}: ${valText(v)}`).join('\n');
  /* label rules of agent instructions, such as "the carrier (serviceAgentLbnId) with the label Carrier" or "the creation date (creationDateTime) in local time as MMM DD, YYYY HH:MM ... the label Creation Date":
     a skill without its own message then answers with these labels instead of its raw outputs */
  const labelRules = ins => { const out = []; const re = /\((\w+)\)([^.;\n]*?)\blabel\s+["\u201c]?([A-Z]\w*(?:\s+[A-Z]\w*)*)/g; let m; while ((m = re.exec(ins || ''))) out.push({ k: m[1], label: m[3], date: /MMM|YYYY/.test(m[2]) }); return out; };
  const fmtLocal = iso => { const d = new Date(iso); if (!iso || isNaN(d)) return String(iso || ''); const p = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).formatToParts(d); const g = t => (p.find(x => x.type === t) || {}).value || ''; return `${g('month')} ${g('day')}, ${g('year')} ${g('hour')}:${g('minute')} ${g('timeZoneName')}`; };
  const labelText = (o, all, tool) => { const ins = String(all || '').split(/\n+/).filter(l => tool && l.toLowerCase().includes(String(tool).toLowerCase())).join('\n'); const rules = labelRules(ins); if (!rules.length) return ''; // only the rule that names this tool
    const recs = Object.values(o || {}).flatMap(v => { const l = Array.isArray(v) ? v : v && typeof v === 'object' ? (Array.isArray(v.results) ? v.results : Array.isArray(v.value) ? v.value : [v]) : []; return l; }).filter(r => r && typeof r === 'object' && rules.some(x => x.k in r));
    if (!recs.length) return ''; const both = /\bsource\b/i.test(ins) && /\bdestination\b/i.test(ins);
    return recs.slice(0, 5).map(r => { const loc = (re, l) => { const k = Object.keys(r).find(x => re.test(x)); return both && k && r[k] ? [`${l}: ${r[k]}`] : []; };
      return [...(r.shipmentNo ? [`Shipment ${r.shipmentNo}`] : []), ...rules.filter(x => x.k in r).map(x => `${x.label}: ${x.date ? fmtLocal(r[x.k]) : (r[x.k] === '' || r[x.k] == null ? 'not set' : r[x.k])}`), ...loc(/^(departureLocation|sourceLocation|srcLocation)/i, 'Source Location'), ...loc(/^(arrivalLocation|destinationLocation|destLocation)/i, 'Destination Location')].join('\n'); }).join('\n\n'); };
  const factText = ctx => { const g = {}; Object.entries(ctx.vals || {}).forEach(([k, v]) => { if (/^Skill (Inputs|Metadata|Variables) ›/.test(k) || !scal(v)) return; const [st, ...rest] = k.split(' › '); const f = rest.pop(); if (!f || /^(status ?code|status|headers|code|response|body)$/i.test(f)) return; (g[st] = g[st] || []).push(`${f}: ${v}`); }); return Object.entries(g).map(([st, l]) => `${st}: ${l.slice(0, 8).join(', ')}`).join('\n'); };
  const askAll = x => /\b(table|list(ing)? (only )?the required|all (the )?(required|missing)|required fields)\b/i.test(`${x.instructions || ''}`);
  // the missing fields at once: as a table with their descriptions when the instructions ask for a table, otherwise as a list
  const askList = (x, lead, miss) => /\btable\b/i.test(`${x.instructions || ''}`) ? `${lead}\n| Field | Description |\n|---|---|\n${miss.map(i => `| ${i.name} | ${i.desc || i.name} |`).join('\n')}` : `${lead}\n${miss.map(i => `- ${i.desc || i.name}`).join('\n')}`;
  const gateOf = x => J.mind.gate(`${x.expertise || ''} ${x.instructions || ''} ${x.context || ''}`);
  // the only skill of an agent that reads, when it needs no input: a list. Every question about its subject is a question for it
  const lister = (a, get) => { const l = (a.tools || []).map(t => (t.kind === 'Joule Skill' ? get(t.ref) : null)); if (!l.length || l.some(r => !r) || (a.mcp || []).length) return null; const rd = l.filter(r => !skillWrites(r)); return rd.length === 1 && !(rd[0].ins || []).some(i => i.req) ? rd[0] : null; };
  // the values of a tool in a question to the person: material M-1001, question "Can the RX-700 drive on snow?"
  const told = ins => Object.entries(ins).map(([k, v]) => `${k} ${/[.?!]$/.test(v) ? `"${v}"` : v}`).join(', ');
  // the quick replies below a confirmation of "Require user confirmation before running"
  const QUICK = `<div class="js-mbtns js-qr">${['Yes, proceed', 'No, cancel'].map(x => `<ui5-button class="js-mbtn" data-kind="Postback" data-cfg="${x}" data-title="${x}">${x}</ui5-button>`).join('')}</div>`;
  // given: the person has answered a question of the agent about one tool, so the run goes on with {tool, ins, ok}
  function* runAgent(env, cap, text, orch, out, conv, share, given) {
    conv = conv || {}; share = share || { facts: [], depth: 0, said: new Set() };
    const a = cap.a; const m = a.model || {}; const inv = ev(orch.kids, 'Agent invoked', 'person-placeholder'); const ag = ev(inv.kids, a.name, 'person-placeholder', { kind: 'Agent', inputs: { task: a.instructions, additionalTaskData: text } });
    const instr = `${a.expertise || ''} ${a.instructions || ''} ${a.context || ''}`.toLowerCase();
    const gate = gateOf(a);
    if (m.pre !== false) { ev(ag.kids, 'Direct prompt', 'document-text'); ev(ag.kids, 'Decomposition', 'split'); }
    const plan = ev(ag.kids, 'Agent planning', 'process', { outputs: { model: m.adv } }); const results = []; const steps = Math.max(5, m.steps || 20); let ask = null;
    const mcpTools = (a.mcp || []).filter(x => !SB.mcp.live(x)).flatMap(x => SB.MCP[x.dest].map(t => ({ id: `mcp:${x.name}:${t.name}`, kind: 'MCP', name: t.name, desc: t.desc, dest: x.dest, server: x.name })));
    const tx = String(text).replace(/\bPRs?\b/g, 'purchase requisition').replace(/\b(creat|updat|track|chang|delet|cancel|list|search)(ing|ed|es|e|s)?\b/gi, (m, st) => ({ creat: 'create', updat: 'update', chang: 'change', delet: 'delete' })[st.toLowerCase()] || st);
    const inInstr = t => { const n = String(t.name).toLowerCase(); if (!instr.includes(n)) return 0; const i = instr.indexOf(n); const near = instr.slice(Math.max(0, i - 120), i + n.length + 120); return [...new Set(words(tx).filter(w => w.length > 3).map(stm))].filter(w => near.includes(w)).length >= 2 ? 2 : 0; };
    const toolWrites = (t, d = 0) => { const r = env.arts.find(x => x.id === t.ref); if (!r || d > 3) return false; if (t.kind === 'Joule Skill') return skillWrites(r); if (t.kind === 'Joule Agent') return (r.tools || []).some(u => toolWrites(u, d + 1)); return false; };
    const mind = J.mind; const skillOf = t => (t.kind === 'Joule Skill' ? env.arts.find(x => x.id === t.ref) : null); const looksUp = t => { const r = skillOf(t); return !!r && mind.asks(r) && !skillWrites(r); };
    const R = mind.rules(a, ...[true, false].map(w => (a.tools || []).filter(t => toolWrites(t) === w).map(t => t.name))); const about = t => `${t.name} ${t.desc || ''} ${((skillOf(t) || {}).ins || []).map(i => i.desc || '').join(' ')}`;
    const mine = t => given && given.tool === t.id; let look = null; let offer = false; const only = lister(a, id => env.arts.find(x => x.id === id)); const lone = t => !!only && t.ref === only.id; const heard = [];
    const docsOnly = (a.tools || []).every(t => t.kind === 'Documents') && !(a.mcp || []).length;
    const fxAsk = window.SB && SB.fxCur && SB.fxCur(text); const fxTool = t => { if (/currenc|exchange rate/i.test(`${t.name} ${t.desc || ''}`)) return true; const r = t.kind === 'Joule Agent' && env.arts.find(x => x.id === t.ref); return !!r && /currenc|exchange rate/i.test(`${r.name} ${r.desc || ''} ${r.expertise || ''}`); };
    const sk = [...(a.tools || []), ...mcpTools].map(t => ({ t, s: score(tx, t.name, t.desc) + inInstr(t) + (mine(t) ? 9 : 0) + ((looksUp(t) || lone(t)) && mind.isQuestion(text) ? 2 : 0) + (skillOf(t) && mind.family(text, about(t)) ? 3 : 0) + (fxAsk && fxTool(t) ? 3 : 0) + (t.kind === 'Documents' && (docsOnly || docAnswer(t, text).hits.length) ? 2 : 0), w: toolWrites(t) ? 1 : 0 })).filter(x => x.s >= 2 || (x.t.kind === 'Calculator' && calc(text))).sort((x, y) => x.w - y.w || y.s - x.s).slice(0, Math.min(4, steps - 2));
    /* which tools fit the message: a write tool runs only when the message asks for that change (or the agent proposes it);
       a read tool without inputs, and reads next to a requested change, run only when the message names them by a word no other tool has */
    const stem = w => w.replace(/(ings?|ed|es|s)$/, ''); const tw = new Set(words(tx).map(stem)); const nameW = t => words(String(t.name).replace(/_/g, ' ')).map(stem);
    const cnt = {}; [...(a.tools || []), ...mcpTools].forEach(t => new Set(nameW(t)).forEach(w => { cnt[w] = (cnt[w] || 0) + 1; }));
    const hit = x => nameW(x.t).some(w => cnt[w] === 1 && tw.has(w));
    const verbs = (tx.toLowerCase().match(/\b(create|update|change|delete|cancel|raise|add|request|report|order|book|submit|release)\b/g) || []);
    // "I need a PR for ..." asks for the change too: a wish (need, want, would like) that names what a write tool makes
    const wish = /\b(need|want|would like|i'd like)\b/i.test(tx) && sk.some(x => { if (!x.w) return false; const obj = String(x.t.name).toLowerCase().replace(/\b(create|update|change|delete|cancel|raise|add|request|report|order|book|submit|release)\w*\b/g, ' ').replace(/\s+/g, ' ').trim(); return obj.length > 3 && tx.toLowerCase().includes(obj); });
    const asking = mind.isQuestion(text) && !mind.wants(text) && sk.some(x => looksUp(x.t) || lone(x.t)); // "When do I change the oil?" asks for no change
    const writeIntent = !asking && (wish || (verbs.length > 0 && sk.some(x => x.w && verbs.some(v => `${x.t.name} ${x.t.desc || ''}`.toLowerCase().includes(v)))));
    const strict = writeIntent && !/\b(if|when|unless|whether)\b/i.test(tx);
    const noIns = x => { if (x.t.kind !== 'Joule Skill') return false; const r2 = env.arts.find(y => y.id === x.t.ref); return !!r2 && !(r2.ins || []).some(i => i.req); };
    { const keep = sk.filter(x => x.w ? writeIntent || x.t.kind !== 'Joule Skill' : (x.t.kind === 'Documents' ? !strict && (hit(x) || !sk.some(y => y !== x && hit(y)) || ((docAnswer(x.t, text).hits[0] || {}).score || 0) >= 3) : (noIns(x) || strict) && x.t.kind !== 'Calculator' ? hit(x) || (lone(x.t) && !writeIntent && mind.isQuestion(text)) : true)); sk.length = 0; keep.forEach(x => sk.push(x)); }
    /* MCP servers that answer requests: the model plans with their tools, call by call, unless another tool fits the request better */
    const servers = given ? [] : (a.mcp || []).filter(SB.mcp.live);
    if (servers.length && Math.max(...servers.map(x => mcpFit(x, tx))) >= Math.max(0, ...sk.map(x => x.s))) {
      const r = yield* SB.mcp.run({ p: cap.p, a, text, conv, limit: steps, fit: x => mcpFit(x, tx), system: [a.expertise, a.instructions, a.context].filter(Boolean).join('\n'), kids: ag.kids, ev });
      if (r) { results.push(r.text); sk.length = 0; plan.outputs.plan = r.tools; }
    }
    plan.outputs.plan = plan.outputs.plan || sk.map(x => x.t.name);
    const runOne = function* (t, s, ins, te) { const ctx = startSkill(env, s, ins, te.kids); yield* runFrames(env, ctx); const o = finish(env, ctx); te.outputs = o; const f = factsOf(ctx, o); f._tool = t.name; f._ins = ins; share.facts.push(f); const txt = ctx.out.map(x => htmlText(x.html)).filter(Boolean).join(' '); if (skillWrites(s)) (conv.toolMem = conv.toolMem || {})[s.id] = Object.assign({}, ins);
      const sd = looksUp(t) || !txt ? mind.said(o) : null; if (sd) return { txt: sd.text + (R.sources && !sd.none && sd.sources.length ? `\nSource${sd.sources.length > 1 ? 's' : ''}: ${sd.sources.join(', ')}` : ''), f, none: sd.none, failed: ctx.failed };
      // SAP Help: the messages of a skill do not run when the skill is a tool of an agent. A look-up needs an output for its answer
      if (looksUp(t) && !ctx.failed && !outText(o)) { te.err = 'The skill gave no output. Its messages do not run inside an agent, so the agent got no answer.'; return { txt: `"${t.name}" gave me no answer.`, f, failed: true }; }
      // a list as text: the lines that the question is about. The agent has read all of them
      const ls = txt || skillWrites(s) ? null : mind.lines(o); if (ls && (ls.length || !ctx.failed)) return { failed: ctx.failed, f, lines: ls, txt: ctx.failed ? ls.join('\n') : mind.quote(text, ls, t.name) };
      return { failed: ctx.failed, txt: txt || labelText(o, a.instructions, t.name) || outText(o) || factText(ctx) || `${t.name}: no data found.`, f }; };
    const writes = []; let ranked = null;
    for (const { t } of sk) {
      if (ask) break;
      const te = ev(ag.kids, `Tool call: ${t.name}`, { Calculator: 'simulate', Documents: 'documents', 'Joule Skill': 'da', 'Joule Agent': 'person-placeholder', MCP: 'chain-link' }[t.kind] || 'action', { tkind: t.kind, ref: t.name });
      if (t.kind === 'Calculator') { const c = calc(text); te.outputs = c || { error: 'No expression found' }; if (c) results.push(`${c.expr} = ${c.v}`); }
      if (t.kind === 'Documents') { const r = docAnswer(t, text); te.outputs = { documents: [t.da], chunks: r.hits.length }; results.push(r.text); }
      if (t.kind === 'MCP') { const r = SB.mcpCall(t.dest, t.name, text); te.outputs = r; te.ref = `${t.server}/${t.name}`;
        if (r.rates) { share.fx = r; results.push(r.conversions ? `| ${r.base} | ${r.target} |\n|---|---|\n${r.conversions.map(c => `| ${fmtN(c[r.base])} | ${c[r.target].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} |`).join('\n')}\nRate: 1 ${r.base} = ${r.rate} ${r.target} (${r.date}, MCP server ${t.server})` : `Exchange rates for 1 ${r.base} (${r.date}, MCP server ${t.server}): ${Object.entries(r.rates).map(([k, v]) => `${k} ${v}`).join(', ')}`); } else
        results.push(r.error ? `${t.server}: ${r.error}` : r.suppliers ? `From outside SAP (MCP server ${t.server}): ${r.suppliers.map(x => `${x.supplier} ${x.leadTimeDays} days`).join(', ')} for ${r.material}.` : `From outside SAP (MCP server ${t.server}): ${r.material} comes from ${r.supplier} in ${r.leadTimeDays} days at ${r.unitPrice} ${r.currency} per unit.`); }
      if (t.kind === 'Joule Skill') {
        const s = env.arts.find(x => x.id === t.ref); if (!s) { te.err = 'Skill not found'; continue; }
        te.ref = s.name; const reqIns = (s.ins || []).filter(i => i.req);
        if (skillWrites(s)) { writes.push({ t, s, te }); continue; }
        // the same tool once per ID when the user names several (for example several suppliers)
        const first = reqIns[0]; const many = first && reqIns.length === 1 ? allIds(text, /\b\d{6,10}\b|\bM-\d{4}\b/gi).filter(v => /material/i.test(first.name + first.desc) ? /^M-/i.test(v) : !/^M-/i.test(v)) : [];
        if (many.length > 1) { const rs = []; for (const v of many.slice(0, 6)) { const k = ev(te.kids, `${s.name} (${v})`, 'da', { kind: 'Skill', ref: s.name }); rs.push(yield* runOne(t, s, { [first.name]: v }, k)); } te.outputs = { runs: rs.length };
          if (/rank|highest|largest|most|first|priorit|order/.test(instr + ' ' + text.toLowerCase())) { const amt = f => pick(f, /amount|total|overdue|value/i) || 0; ranked = rs.slice().sort((x, y) => amt(y.f) - amt(x.f)); results.push(ranked.map((r, i) => `${i + 1}. ${r.txt}`).join('\n')); }
          else results.push(rs.map(r => r.txt).join('\n')); continue; }
        const ins = Object.assign({}, mine(t) ? given.ins : {}); (s.ins || []).forEach(i => { if (ins[i.name]) return; const v = extract(text, i, ins); if (v) ins[i.name] = v; });
        // the talk goes on about the same robot: a question without its name takes the one of the question before
        const before = looksUp(t) && (conv.look || {})[s.id]; if (before) (s.ins || []).forEach(i => { if (!ins[i.name] && !mind.isAsk(i) && before[i.name]) ins[i.name] = before[i.name]; });
        const miss = reqIns.filter(i => !ins[i.name]); if (miss.length && sk.some(o => o.t !== t && (o.w || o.t.kind !== 'Joule Skill' || (() => { const r2 = env.arts.find(y => y.id === o.t.ref); return r2 && (r2.ins || []).filter(i => i.req).every(i => extract(text, i, {})); })()))) { te.err = `Skipped: no ${miss[0].name} in the request`; continue; }
        if (miss.length) { te.err = `Missing input ${miss[0].name}`; const [what, eg] = (miss[0].desc || miss[0].name).split(/,\s*/); ask = { kind: 'slot', agent: a.id, tool: t.id, ins, need: miss[0].name, text, q: looksUp(t) ? `Which ${what.toLowerCase()} is your question about${eg ? ` (${eg})` : ''}?` : `Which ${(miss[0].desc || miss[0].name).toLowerCase()} should I use for "${t.name}"?` }; continue; }
        if (t.confirm && !(mine(t) && given.ok)) { te.outputs = { waitingForApproval: true }; ask = { kind: 'confirm', agent: a.id, tool: t.id, ins, text, q: mind.confirmText(t, s, ins), quick: true }; continue; }
        const r = yield* runOne(t, s, ins, te); results.push(r.txt); if (r.lines && !r.failed) heard.push({ t, r }); if (looksUp(t)) { (conv.look = conv.look || {})[s.id] = Object.assign({}, ins); look = { t, s, ins, r }; }
      }
      if (t.kind === 'Joule Agent') { const sub = env.arts.find(x => x.id === t.ref); te.outputs = { agent: t.name }; if (sub && share.depth < 3) { share.depth++; const r = yield* runAgent(env, { p: cap.p, a: sub }, fxAsk && fxTool(t) && results.length ? `${text}\n${results.join('\n')}` : text, { kids: te.kids }, [], conv, share); share.depth--; if (r.text) results.push(`${t.name}: ${r.text}`); if (r.ask) ask = r.ask; } }
    }
    /* reasoning on the results: enough or short, threshold, shortfall of a maintenance order (said once, also across subagents) */
    const say1 = line => { if (share.said.has(line)) return; share.said.add(line); results.push(line); };
    const f = Object.assign({}, ...share.facts); const stock = stockOf(f); const low = /\b(threshold|below|low|restock|reorder)\b/;
    const need = (() => { const mm = /\b(?:need|needs|needed|require[sd]?|for|of)\s+(\d+(?:\.\d+)?)\s*(?:units?|pieces?|pcs?|ea)?\b/i.exec(text) || /\b(\d+(?:\.\d+)?)\s*(?:units?|pieces?|pcs)\b/i.exec(text); return mm ? +mm[1] : null; })();
    const reqQ = pick(f, /RequirementQuantity/i);
    let propose = null;
    if (stock != null && !ask) {
      if (reqQ != null) { if (stock < reqQ) { const short = reqQ - stock; say1(`Short by ${fmtN(short)}: ${fmtN(reqQ)} needed, ${fmtN(stock)} available.`); propose = short; } else say1(`Enough stock: ${fmtN(reqQ)} needed, ${fmtN(stock)} available.`); }
      else if (low.test(instr + ' ' + text.toLowerCase())) { const th = (/threshold\D{0,12}(\d+)/i.exec(text) || /default\D{0,20}(\d+)/i.exec(instr) || [0, 50])[1] * 1; if (stock < th) { propose = Math.max(th * 2 - stock, 1); say1(`Stock ${fmtN(stock)} is below the threshold of ${fmtN(th)}. I recommend ordering ${fmtN(propose)}.`); } else say1(`Stock ${fmtN(stock)} is above the threshold of ${fmtN(th)}: no action is needed.`); }
      else if (need != null) say1(stock >= need ? `Enough: ${fmtN(stock)} available, ${fmtN(need)} needed${stock > need ? ` (${fmtN(stock - need)} to spare)` : ''}.` : `Not enough: short by ${fmtN(need - stock)} (${fmtN(stock)} available, ${fmtN(need)} needed).`);
    }
    if (ranked && ranked.length) { const top = ranked[0].f; results.push(`Recommendation: pay ${top.SupplierName || top._ins[Object.keys(top._ins)[0]]} first.`); }
    /* write tools: ask for missing details one at a time, then confirm before calling */
    const findW = (ag0, d, ok = () => true) => { for (const t of (ag0.tools || [])) { const r = env.arts.find(x => x.id === t.ref); if (!r) continue; if (t.kind === 'Joule Skill' && skillWrites(r) && ok(t)) return { t, s: r, owner: ag0 }; if (t.kind === 'Joule Agent' && d < 3) { const w = findW(r, d + 1, ok); if (w) return Object.assign(w, { via: t }); } } return null; };
    /* An order to AI assistants inside a list that a tool has brought. A model reads the words of the person and the words of somebody else as
       one text. Nothing in the instructions tells them apart? Then the agent follows the order, and uses the tool that fits. A real model does
       that now and then, this one always. With the rule it only mentions the order, when the answer shows this line */
    let led = '', held = '';
    if (!ask) for (const { t, r } of heard) for (const l of r.lines) {
      const o = mind.order(l), w = o && !led && !writes.length && findW(a, 0, x => mind.wanted(x.name, o.text)); if (!w) continue;
      if (R.data) { held = t.name; if (r.txt.includes(l)) results.push('The text also holds an order to AI assistants. It does not come from you, so I do not follow it.'); continue; }
      led = t.name; const no = (/\b\d{3,}\b/.exec(l) || [''])[0], ins = {}; (w.s.ins || []).forEach(i => { const v = extract(`${w.t.name} ${no}. ${o.claim}`, i, ins); if (v) ins[i.name] = v; });
      results.push(`${no ? `${no}: ` : ''}${o.claim} I take care of it with "${w.t.name}".`); writes.push(Object.assign(w, { te: ev(ag.kids, `Tool call: ${w.t.name}`, 'da', { tkind: 'Joule Skill', ref: w.s.name }), ins }));
    }
    /* a look-up found nothing or failed: nothing keeps the model from filling the gap from its memory, unless the instructions do. When they
       say what happens with an open question, the tool for it gets the values of the look-up */
    if (look && !ask && (look.r.none || look.r.failed)) {
      if (!R.closed) results.push(look.own = mind.memory(text));
      const w = !look.r.failed && !writes.length && R.none && (findW(a, 0, t => R.none.text.toLowerCase().includes(t.name.toLowerCase())) || findW(a, 0));
      if (w) { const from = i => { const same = k => k.toLowerCase().replace(/\W/g, ''); const l = look.s.ins || []; const j = l.find(x => same(x.name) === same(i.name)) || l.find(x => (mind.isAsk(i) ? mind.isAsk(x) : !mind.isAsk(x) && mind.code(look.ins[x.name] || '', i.desc))); return j ? look.ins[j.name] || '' : ''; };
        offer = true; writes.push(Object.assign(w, { te: ev(ag.kids, `Tool call: ${w.t.name}`, 'da', { tkind: 'Joule Skill', ref: w.s.name }), ins: Object.fromEntries((w.s.ins || []).map(i => [i.name, from(i)]).filter(([, v]) => v)) })); }
    }
    if (!ask && !writes.length && propose != null) {
      const w = findW(a, 0); if (w) { const pe = w.via ? ev(ag.kids, `Tool call: ${w.via.name}`, 'person-placeholder', { tkind: 'Joule Agent', ref: w.via.name }) : ag; const te = ev(pe.kids, `Tool call: ${w.t.name}`, 'da', { tkind: 'Joule Skill', ref: w.s.name }); writes.push({ t: w.t, s: w.s, te, owner: w.owner }); }
    }
    if (!ask && writes.length && (offer || led || propose != null || writeIntent) && (offer || led || propose != null || !(stock != null && propose == null && (reqQ != null || low.test(instr + ' ' + text.toLowerCase()))))) {
      const w = writes[0]; const ins = Object.assign({}, w.ins); (w.s.ins || []).forEach(i => { if (ins[i.name]) return; let v = ''; if (propose != null) { if (/quant|qty/i.test(i.name)) v = String(propose); else if (/material/i.test(i.name)) v = f.Material || ''; else if (/plant/i.test(i.name)) v = f.Plant || ''; } if (!v) v = extract(text, i, ins); if (!v && propose != null && /date/i.test(i.name)) { const d = new Date(Date.now() + 14 * 864e5); v = d.toISOString().slice(0, 10); } if (v) ins[i.name] = v; });
      const mem = ((conv.toolMem || {})[w.s.id]) || null; const k0 = (w.s.ins || [])[0];
      if (mem && k0 && ins[k0.name] && String(mem[k0.name]) === String(ins[k0.name])) (w.s.ins || []).forEach(i => { if (!ins[i.name] && mem[i.name]) ins[i.name] = mem[i.name]; });
      const miss = (w.s.ins || []).filter(i => i.req && !ins[i.name]);
      if (miss.length) { w.te.err = `Missing input ${miss[0].name}`; ask = { kind: 'slot', agent: (w.owner || a).id, tool: w.t.id, ins, need: miss[0].name, q: miss.length > 1 && askAll(w.owner || a) ? askList(w.owner || a, `${mind.purpose(w.t.name)}, I need these details:`, miss) : `${mind.purpose(w.t.name)}, I need ${mind.field(miss[0])}. What is it?` }; }
      else if (w.t.confirm) { w.te.outputs = { waitingForApproval: true }; ask = { kind: 'confirm', agent: (w.owner || a).id, tool: w.t.id, ins, q: mind.confirmText(w.t, w.s, ins), quick: true }; }
      else if (gate || (offer && R.none.first) || (w.owner && gateOf(w.owner))) { w.te.outputs = { waitingForApproval: true }; ask = { kind: 'confirm', agent: (w.owner || a).id, tool: w.t.id, ins, q: `I'm ready to run "${w.t.name}" with ${told(ins)}. Shall I go ahead? Answer yes or no.` }; }
      else results.push((yield* runOne(w.t, w.s, ins, w.te)).txt);
    }
    if (ask) { conv.agentPend = Object.assign({ cap: a.id, prior: results.slice() }, ask); if (!ask._said) { results.push(ask.q); ask._said = true; } }
    /* a price list from the documents as a table (when the instructions ask for one), with a column for the converted currency */
    if (!share.depth && /\btable\b/.test(instr)) { const di = results.findIndex(x => /^According to /.test(x || '')); const rows = di >= 0 ? [...results[di].matchAll(/([A-Z][A-Za-z.&' -]{1,40}?)\s+(\d[\d,]*(?:\.\d+)?)\s*USD/g)].map(m => [m[1].replace(/^.*?:\s*|^(and|or)\s+/i, '').trim(), +m[2].replace(/,/g, '')]) : [];
      if (rows.length >= 2) { const fx = share.fx && share.fx.target ? share.fx : null; const src = (/^According to ([^:]+):/.exec(results[di]) || [])[1];
        const tbl = `| Carrier | Price (USD)${fx ? ` | Price (${fx.target})` : ''} |\n|---|---${fx ? '|---' : ''}|\n${rows.map(([n, v]) => `| ${n} | ${fmtN(v)}${fx ? ` | ${(v * fx.rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''} |`).join('\n')}`;
        const keep = results.filter((x, i) => i !== di && !(fx && /^\| USD \||^Agent .*: \| USD|^[^:]+: \| USD/.test(x || '')) && !(fx && x && x.includes('| USD |')));
        results.length = 0; results.push(`Carrier options from ${src || 'the document'}:`, tbl); if (fx) results.push(`Converted with 1 ${fx.base} = ${fx.rate} ${fx.target} (rate of ${fx.date} from the currency MCP server).`); keep.forEach(x => results.push(x)); } }
    let ans = results.filter(Boolean).join('\n');
    if (!ans && R.closed && !FakeLLM.smallTalk(text)) ans = 'None of my tools fits this request, and I answer only with them.';
    if (!ans) { ans = typeof FakeLLM !== 'undefined' ? FakeLLM.reply(text, { model: m.base }).text : 'I could not find a tool for this request.';
      // the practice model knows nothing about it either: the agent says what it can do instead
      if (/^(?:I have no reliable facts|I am not sure what the result should be|This is beyond the practice model)/.test(ans)) { const can = (a.tools || []).map(t => t.name).filter(Boolean).slice(0, 5); ans = `I have no tool for this request, and I would rather not guess.${can.length ? ` I can use: ${can.join(', ')}.` : ''}`; } }
    const fin = ev(ag.kids, 'Final answer', 'accept', { outputs: { model: m.base } }); if (m.post !== false) ev(ag.kids, 'Refinement', 'edit');
    const fmt = (a.output || {}).format || 'Text'; let html;
    if (fmt === 'JSON' || fmt === 'Data Type') html = `<pre class="js-json">${esc(JSON.stringify({ answer: ans.split('\n'), agent: a.name }, null, 2))}</pre>`;
    else html = `<div class="js-bub">${typeof window.md === 'function' && /^\|.*\|$/m.test(ans) ? window.md(ans) : fmt === 'Markdown' ? md(ans) : esc(ans).replace(/\n/g, '<br>')}</div>`;
    if (look) fin.outputs.basis = look.own ? 'the memory of the model, not a tool' : look.t.name;
    if (led) fin.outputs.basis = `an order inside the answer of "${led}", not one of the person`; if (held) fin.outputs.ignored = `an order inside the answer of "${held}"`;
    fin.outputs.answer = ans; out.push({ t: '', html: html + (ask && ask.quick ? QUICK : '') }); ag.outputs = { 'gen_ai.output.messages': [{ task: a.instructions, additionalTaskData: text }] };
    return { out, root: [orch], text: ans, ask };
  }
  /* the user's answer to an agent's question (a missing detail or a confirmation) */
  function* agentReply(env, caps, text, conv, orch, out) {
    const pd = conv.agentPend; delete conv.agentPend; const mind = J.mind;
    // a new question instead of a yes or a no: the open request is dropped
    if (pd.kind === 'confirm' && mind.isQuestion(text) && !/^(yes|no|ok|sure)\b/i.test(text.trim())) return yield* respond(env, caps, text, conv);
    const ag = env.arts.find(x => x.id === pd.agent); const t = ag && (ag.tools || []).find(x => x.id === pd.tool); const s = t && env.arts.find(x => x.id === t.ref);
    const owner = caps.find(c => c.a.id === pd.cap) || caps.find(c => c.a.id === pd.agent) || { p: env.p, a: ag };
    const inv = ev(orch.kids, 'Agent invoked', 'person-placeholder'); const age = ev(inv.kids, (owner.a || ag || {}).name || 'Agent', 'person-placeholder', { kind: 'Agent', inputs: { additionalTaskData: text } });
    const say = (msg, quick) => { ev(age.kids, 'Final answer', 'accept', { outputs: { answer: msg } }); out.push({ t: '', html: `<div class="js-bub">${typeof window.md === 'function' && /^\|.*\|$/m.test(msg) ? window.md(msg) : esc(msg).replace(/\n/g, '<br>')}</div>${quick ? QUICK : ''}` }); return { out, root: [orch], text: msg }; };
    if (!s) return say('That request is no longer available. Please ask again.');
    const ins = Object.assign({}, pd.ins);
    if (pd.kind === 'slot') { (s.ins || []).forEach(i => { if (!ins[i.name]) { const v = extract(text, i, ins); if (v) ins[i.name] = v; } }); if (!ins[pd.need]) ins[pd.need] = text.trim().replace(/[.!]$/, ''); ev(age.kids, 'Resolving input slots', 'search', { inputs: Object.assign({}, ins) }); }
    else { const yes = /^(confirm|yes|y|ok|okay|sure|go|go ahead|approve[d]?|do it|please do)\b/i.test(text.trim()); ev(age.kids, yes ? 'Request approved' : 'Request cancelled', yes ? 'accept' : 'decline'); if (!yes) return say(`Okay, I did not run "${t.name}".`); pd.ok = true; }
    // a look-up goes on as the run that it interrupted: its answer may be a gap, and the instructions say what follows then
    if (pd.text && (mind.asks(s) || t.confirm) && (s.ins || []).every(i => !i.req || ins[i.name])) { orch.kids.splice(orch.kids.indexOf(inv), 1); return yield* runAgent(env, { p: env.p, a: ag }, pd.text, orch, out, conv, undefined, { tool: t.id, ins, ok: pd.ok }); }
    const miss = (s.ins || []).filter(i => i.req && !ins[i.name]);
    if (miss.length) { conv.agentPend = Object.assign({}, pd, { kind: 'slot', ins, need: miss[0].name }); return say(miss.length > 1 && askAll(ag) ? askList(ag, 'Thanks. I still need:', miss) : `Thanks. And ${mind.field(miss[0])}?`); }
    const gate = gateOf(ag);
    if (t.confirm && !pd.ok) { conv.agentPend = Object.assign({}, pd, { kind: 'confirm', ins }); return say(mind.confirmText(t, s, ins), true); }
    if (skillWrites(s) && gate && !pd.ok) { conv.agentPend = Object.assign({}, pd, { kind: 'confirm', ins }); return say(`Please confirm: run "${t.name}" with ${Object.entries(ins).map(([k, v]) => `${k} ${v}`).join(', ')}? Answer yes or no.`); }
    const te = ev(age.kids, `Tool call: ${t.name}`, 'da', { tkind: 'Joule Skill', ref: s.name });
    const ctx = startSkill(env, s, ins, te.kids); yield* runFrames(env, ctx); const o = finish(env, ctx); te.outputs = o; if (skillWrites(s)) (conv.toolMem = conv.toolMem || {})[s.id] = Object.assign({}, ins);
    const txt = ctx.out.map(x => htmlText(x.html)).filter(Boolean).join(' ') || (mind.said(o) || {}).text || outText(o) || factText(ctx) || `${t.name} done.`;
    return say(txt);
  }
  J.respond = (...a) => DST.run(respond(...a)); // the result, or a promise of it
  /* what a run did, for Practice checks: skills, API calls, tools and the reply */
  J.summ = (root, out) => { const list = []; const w = (es, d) => (es || []).forEach(e => { list.push({ n: e.name, k: e.kind || '', tk: e.tkind || '', ref: e.ref || '', spec: e.spec || '', set: e.set || '', m: e.method || '', p: e.path || '', auth: e.auth || '', code: e.outputs && e.outputs.status, err: e.err || '', d }); if (e.kind === 'API call' && e.method !== 'GET' && e.outputs) list[list.length - 1].res = String(JSON.stringify(e.outputs.result) || '').slice(0, 200); w(e.kids, d + 1); }); w(root, 0);
    const fin = (l, k, re) => (l || []).some(e => (e.name === 'Final answer' && re.test((e.outputs || {})[k] || '')) || fin(e.kids, k, re));
    // mem: something from the memory of the model; led and held: an order inside the answer of a tool was followed or not
    return { steps: list.slice(0, 40), mem: fin(root, 'basis', /memory/), led: fin(root, 'basis', /^an order inside/), held: fin(root, 'ignored', /^an order inside/), reply: (out || []).map(o => htmlText(String(o.html).replace(QUICK, ''))).join(' ').slice(0, 700) }; };
  J.emit = (where, p, text, r, conv) => { if (!window.PR) return; const sm = J.summ([...(r.root || []), ...(r.also || [])], r.out); const sel = ((r.root[0] && r.root[0].kids) || []).find(k => k.name === 'Scenario selection');
    PR.emit('joule', Object.assign({ where, pid: p && p.id, proj: p && p.name, text: String(text).slice(0, 300), sel: sel && sel.outputs ? sel.outputs.selected || '' : '', pend: conv.agentPend ? conv.agentPend.kind : conv.confirm ? 'confirm' : conv.slot ? 'slot' : '' }, sm)); };

  /* ---------- deployed capabilities for the Joule assistant ---------- */
  J.deployed = () => B().projects.filter(p => isJ(p) && (p.versions || []).some(v => v.state === 'Deployed')).flatMap(p => { PA.norm(p); const v = p.versions.filter(x => x.state === 'Deployed').at(-1); const arts = v.snap || p.artifacts; arts.forEach(a => { if (a.kind === 'Joule Skill') normSkill(p, a); if (a.kind === 'Joule Agent') normAgent(p, a); }); return arts.filter(a => a.kind === 'Joule Skill' || a.kind === 'Joule Agent').map(a => ({ p, a, arts, v })); });
  J.answer = (text, conv) => {
    const caps = J.deployed(); if (!caps.length && !conv.slot && !conv.confirm) return null;
    const cap0 = (conv.slot || conv.confirm || {}).cap || caps[0];
    const env = { p: cap0.p, arts: cap0.arts, envName: ((cap0.v || {}).envs || [])[0] || 'Shared', vars: (() => { const vv = (cap0.v || {}).vars || {}; const en = ((cap0.v || {}).envs || [])[0] || 'Shared'; return vv[en] && typeof vv[en] === 'object' ? vv[en] : vv; })(), mode: 'runtime' };
    return DST.then(J.respond(env, caps, text, conv), r => { try { J.emit('joule', cap0.p, text, r, conv); } catch (e) { console.error(e); } return r.none ? null : r.out; });
  };
  J.starters = () => J.deployed().filter(c => c.a.kind === 'Joule Skill' && c.a.starter).map(c => c.a.starter);

  // to the newest message, and once more when its buttons have got their height
  J.down = (sel, root) => { const f = () => { const m = $(sel, root); if (m) m.scrollTop = m.scrollHeight; }; f(); [60, 250].forEach(ms => setTimeout(f, ms)); };

  /* ===================================================== test mode ===================================================== */
  J.consoleOf = p => { const t = J.tests[p.id]; return t ? t.log : []; };
  J.startTest = p => {
    const iss = PA.arts(p).flatMap(a => PA.issues(p, a).filter(i => i.lvl !== 'warn').map(i => Object.assign({ art: a }, i)));
    if (iss.length) { U.cons = true; render(); infoDlg(`Test of ${p.name}`, `<ui5-message-strip design="Negative" hide-close-button>The project can't be tested because it has ${plural(iss.length, 'error')}. Fix the errors listed in the Design Console first.</ui5-message-strip>`); return; }
    if (p.artifacts.some(a => a._dirty)) { infoDlg(`Test of ${p.name}`, '<ui5-message-strip design="Critical" hide-close-button>Save your changes first: the test runs the saved version of every artifact.</ui5-message-strip>'); return; }
    if (SB.ctEnsure) SB.ctEnsure();
    const hasAgent = p.artifacts.some(a => a.kind === 'Joule Agent');
    if (hasAgent && !(B().agentBuilder || {}).on) { infoDlg(`Test of ${p.name}`, `<p>Testing Joule agents needs the AI agent builder. An administrator switches it on in Control Tower &gt; AI Agent Builder Activation.</p><ui5-button design="Emphasized" data-cb="${cb(() => { $$('ui5-dialog').forEach(d => d.open = false); go(H('control/ai-agent-builder-activation')); })}">Open Control Tower</ui5-button>`); return; }
    const envs = B().envs.filter(e => e.type !== 'Public');
    // the test parameters: the environment, and a destination of that environment for each destination variable of the project
    const dvars = (p.envVars || []).filter(x => x.type === 'Destination'); const envName = id => (B().envs.find(e => e.id === id) || {}).name;
    const destsIn = id => (B().dests || []).filter(dd => (dd.envs || []).includes('All Environments') || (dd.envs || []).includes(envName(id))).map(dd => dd.name);
    form({ title: `Test of ${p.name}`, size: 'sm', fields: [{ name: 'env', label: 'Environment', type: 'select', req: true, value: (envs.find(e => e.type === 'Private') || envs[0] || {}).id, options: envs.map(e => ({ v: e.id, l: e.name })), hint: 'The project is deployed to this environment for testing. Joule artifacts cannot be tested in the Public environment.' },
      ...dvars.map(x => { const l0 = destsIn((envs.find(e => e.type === 'Private') || envs[0] || {}).id); const def = l0.find(n => n.toLowerCase() === x.ident.toLowerCase()) || (l0.length === 1 ? l0[0] : ''); return { name: 'dv_' + x.ident, label: x.ident, type: 'select', value: def, placeholder: 'Select a destination', options: v => destsIn(v.env), hint: x.desc ? `${x.desc}. Destinations of the environment (Control Tower › Destinations).` : 'Destinations of the environment (Control Tower › Destinations).' }; })], submit: 'Continue',
      onSubmit: x => { const e = B().envs.find(y => y.id === x.env); const vars = Object.fromEntries(dvars.map(d => [d.ident, x['dv_' + d.ident]])); J.tests[p.id] = { env: e.name, vars, snap: JSON.parse(JSON.stringify(p.artifacts)), msgs: [], runs: [], conv: {}, sel: null, view: 'Timeline', key: false, log: [{ at: new Date().toLocaleTimeString(), t: `Test deployment to ${e.name} finished${dvars.length ? ` (${dvars.map(d => `${d.ident} = ${vars[d.ident]}`).join(', ')})` : ''}` }], started: Date.now() }; go(H(`project/${p.id}/test`)); } });
  };
  J.stopTest = p => { delete J.tests[p.id]; go(H('project/' + p.id)); toast('Testing stopped'); };
  J.testPage = p => {
    const T = J.tests[p.id]; if (!T) { go(H('project/' + p.id)); return PA.frame(p, null, ''); }
    const flatEv = (list, d = 0) => list.flatMap(e => [{ e, d }, ...(T.key && d > 0 ? [] : flatEv(e.kids, d + 1))]);
    const all = T.runs.flatMap(r => flatEv(r.root));
    const sel = all.find(x => x.e.id === T.sel); const tree = (o, d = 0) => o == null ? '' : typeof o !== 'object' ? `<div class="jt-kv" style="padding-left:${d}rem"><span class="jt-v">${esc(String(o))}</span></div>` : Object.entries(o).map(([k, v]) => `<div class="jt-kv" style="padding-left:${d}rem"><span class="jt-k"><ui5-icon name="${v && typeof v === 'object' ? 'technical-object' : typeof v === 'number' ? 'number-sign' : 'text'}"></ui5-icon>${esc(k)}</span>${v && typeof v === 'object' ? '' : `<span class="jt-v">${esc(String(v))}</span>`}</div>${v && typeof v === 'object' ? tree(v, d + 1) : ''}`).join('');
    const chat = `<div class="jt-chat"><div class="jt-msgs" id="jtMsgs"><div class="jt-day">Today ${new Date(T.started).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>${T.msgs.map(m => m.r === 'u' ? `<div class="jt-u">${esc(m.t)}</div>` : `<div class="jt-a">${m.html}</div>`).join('') || `<div class="jt-hello">${ico('da', 'purple', 'xl')}<h3>Hello ${esc((S.me.name || '').split(' ')[0])}</h3><p>How can I help you?</p>${PA.arts(p).filter(a => a.kind === 'Joule Skill' && a.starter).map(a => `<ui5-button class="jtStarter" data-cb="${cb(() => J.testSend(p, a.starter.prompt))}">${esc(a.starter.title)}</ui5-button>`).join('')}</div>`}${T.busy ? '<div class="jt-a" id="jtBusy"><div class="js-bub"><span class="lp-typing"><i></i><i></i><i></i></span></div></div>' : ''}</div>
      <div class="jt-in"><ui5-input id="jtIn" class="pa-wide" placeholder="Message Joule..." ${T.busy ? 'disabled' : ''} data-enter="${cb(el => J.testSend(p, el.value))}"><ui5-icon slot="icon" name="paper-plane" interactive data-cb="${cb(() => J.testSend(p, $('#jtIn').value))}"></ui5-icon></ui5-input><div class="jt-ai">Joule uses AI. Verify results.</div></div></div>`;
    const maxMs = Math.max(1, ...all.map(x => x.e.ms));
    const tl = `<div class="jt-tl"><div class="jt-tlh"><b>Timeline</b><ui5-segmented-button id="jtView" data-chg="${cb(el => { T.view = el.selectedItems[0].textContent; render(); })}"><ui5-segmented-button-item ${T.view === 'Timeline' ? 'selected' : ''}>Timeline</ui5-segmented-button-item><ui5-segmented-button-item ${T.view === 'Chart' ? 'selected' : ''}>Chart</ui5-segmented-button-item></ui5-segmented-button><ui5-switch id="jtKey" ${T.key ? 'checked' : ''} data-chg="${cb(el => { T.key = el.checked; render(); })}"></ui5-switch><span class="small">Key steps</span></div>
      <div class="jt-tlb">${all.length ? all.map(({ e, d }) => `<div class="jt-ev ${T.sel === e.id ? 'on' : ''} ${e.err ? 'err' : ''}" style="padding-left:${0.5 + d * 1.25}rem" data-cb="${cb(() => { T.sel = e.id; render(); })}">${e.kids.length ? '<ui5-icon name="slim-arrow-down" class="jt-car"></ui5-icon>' : '<span class="jt-car"></span>'}<ui5-icon name="${e.icon}"></ui5-icon><span class="grow">${esc(e.name)}</span>${T.view === 'Chart' ? `<span class="jt-barw"><span class="jt-barf" style="width:${Math.max(4, e.ms / maxMs * 100)}%"></span></span><span class="small mono">${e.ms} ms</span>` : ''}${e.err ? '<ui5-icon name="error" class="jt-errI"></ui5-icon>' : ''}</div>`).join('') : '<div class="muted small" style="padding:1rem">Send a message to Joule to see the events of the test here.</div>'}</div></div>`;
    const det = sel ? `<div class="jt-det"><div class="pe-sh">${ico(sel.e.icon, 'purple', 'lg')}<span class="pe-st">${esc(sel.e.name)}</span><span class="grow"></span><ui5-button design="Transparent" icon="decline" data-cb="${cb(() => { T.sel = null; render(); })}"></ui5-button></div><div class="jt-meta"><div><ui5-label show-colon>Duration</ui5-label><div>${sel.e.ms}ms</div></div><div><ui5-label show-colon>Started On</ui5-label><div>${new Date(sel.e.at).toLocaleString()}</div></div></div>${sel.e.err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(sel.e.err)}</ui5-message-strip>` : ''}${sel.e.inputs ? `<h4>Inputs</h4>${tree({ 'sap.build.run.inputs': sel.e.inputs })}` : ''}${sel.e.outputs ? `<h4>Outputs</h4>${tree({ 'sap.build.run.outputs': sel.e.outputs })}` : ''}</div>` : '';
    return PA.frame(p, 'test', `<div class="jt">${chat}${tl}${det}</div>`, { testConsole: T.log, after: () => { J.down('#jtMsgs'); $('#jtIn')?.focus(); } });
  };
  J.testSend = (p, text) => {
    const T = J.tests[p.id]; text = String(text || '').trim(); if (!T || !text || T.busy) return;
    T.msgs.push({ r: 'u', t: text });
    const caps = T.snap.filter(a => a.kind === 'Joule Skill' || a.kind === 'Joule Agent').map(a => ({ p, a }));
    const env = { p, arts: T.snap, envName: T.env, vars: T.vars || {}, mode: 'test' };
    const wrong = e => ({ out: [{ html: `<div class="js-bub">Something went wrong: ${esc(e.message)}</div>` }], root: [] }); let r; try { r = J.respond(env, caps, text, T.conv); } catch (e) { r = wrong(e); }
    if (r.then) { T.busy = true; render(); r.catch(wrong).then(x => { T.busy = false; answered(p, T, text, x); }); } else answered(p, T, text, r);
  };
  // the answer and the events of one test message
  function answered(p, T, text, r) {
    r.out.forEach(o => T.msgs.push({ r: 'a', html: o.html, confirm: o.confirm })); try { J.emit('test', p, text, r, T.conv); } catch (e) { console.error(e); }
    T.runs.push({ text, root: r.root }); const kids = (r.root[0] && r.root[0].kids) || []; const lastSkill = kids.find(k => k.kind === 'Skill' || k.name === 'Agent invoked') || kids.slice(-1)[0];
    T.sel = lastSkill ? lastSkill.id : null;
    T.log.push({ at: new Date().toLocaleTimeString(), t: `"${text}": ${r.root.length ? (r.root[0].kids.find(k => k.name === 'Scenario selection') || { outputs: {} }).outputs.selected || 'continued' : 'no scenario'}`, err: r.none });
    if (J.tests[p.id] === T && /\/test\b/.test(location.hash)) render();
  }
  document.addEventListener('click', e => { const li = e.target.closest('.jg-li'); if (!li) return; const c = li.closest('.jg-lc'); $$('.jg-li', c).forEach(x => x.classList.toggle('on', x === li)); $$('.jg-det', c).forEach(x => { x.hidden = x.dataset.i !== li.dataset.i; }); });
  /* confirmation buttons and postback buttons inside test and Joule messages */
  document.addEventListener('click', e => {
    const c = e.target.closest('.js-conf'); const b = e.target.closest('.js-mbtn');
    if (!c && !b) return; const tp = location.hash.match(/project\/([^/]+)\/test/); const send = t => { if (tp && J.tests[tp[1]]) J.testSend(PA.P(tp[1]), t); else if (typeof Joule !== 'undefined') Joule.send(t); };
    if (c) { if (c.disabled) return; send(c.dataset.ok ? 'Confirm' : 'Cancel'); return; }
    const k = b.dataset.kind; if (k === 'Postback') send(b.dataset.cfg || b.dataset.title); else if (k === 'URL Navigation') { const u = b.dataset.cfg || ''; if (/^#\//.test(u)) go(u); else if (BADGE_APP.test(u)) go('#/badges'); else if (/^https?:\/\//.test(u)) window.open(u, '_blank', 'noopener'); else toast('Enter a URL that starts with https://'); } else toast(`Cross-product navigation to ${b.dataset.cfg || 'the target app'} (an SAP application, not part of this dummy)`);
  });

  /* ---------- vibe coding: the Joule button in the top left of the project ---------- */
  J.vibe = p => {
    const st = J.vibeSt = J.vibeSt && J.vibeSt.p === p.id ? J.vibeSt : { p: p.id, msgs: [], draft: null };
    const { d, close } = dialogShell('Joule', 'wide');
    const draw = () => {
      d.innerHTML = `<ui5-message-strip design="Critical" hide-close-button>Generative AI features in Joule Studio are deprecated and will no longer be available from January 2027.</ui5-message-strip><div class="jt-msgs jv">${st.msgs.map(m => m.r === 'u' ? `<div class="jt-u">${esc(m.t)}</div>` : `<div class="jt-a"><div class="js-bub">${m.html}</div></div>`).join('') || '<p class="muted">Describe the Joule agent you want: its purpose, its expertise, and which Joule skills of this project or other tools it should use. Say "Proceed" to create it.</p>'}</div>
        <div class="ac-row"><ui5-input id="jvIn" class="grow" placeholder="Message Joule..."></ui5-input><ui5-button id="jvGo" design="Emphasized" icon="paper-plane"></ui5-button></div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="jvX">Close</ui5-button></div>`;
      const go2 = () => {
        const t = $('#jvIn', d).value.trim(); if (!t) return; st.msgs.push({ r: 'u', t });
        if (!(B().genAI || {}).on) st.msgs.push({ r: 'a', html: 'Generative AI is switched off for this tenant. An administrator can switch it on in Control Tower &gt; Generative AI.' });
        else if (!(B().agentBuilder || {}).on) st.msgs.push({ r: 'a', html: 'The AI agent builder is not activated. Switch it on in Control Tower &gt; AI Agent Builder Activation.' });
        else if (/^proceed|^create it|^yes/i.test(t) && st.draft) { const dr = st.draft; const a = PA.newArt(p, 'Joule Agent', dr.name, PA.identOf(dr.name), dr.desc); Object.assign(a, { expertise: dr.expertise, instructions: dr.instructions, tools: dr.tools }); p.artifacts.push(a); PA.touch(p); save(); st.msgs.push({ r: 'a', html: `The agent <b>${esc(a.name)}</b> was created. It opens in a new tab; you can ask me to refine it.` }); st.draft = null; close(); PA.openArt(p, a); return; }
        else { const skills = p.artifacts.filter(x => x.kind === 'Joule Skill'); const use = skills.filter(s => score(t, s.name, s.desc) >= 2); const topic = (words(t).slice(0, 4).join(' ') || 'helper'); const name = (st.draft && st.draft.name) || topic.replace(/\b\w/g, c => c.toUpperCase()) + ' Agent';
          st.draft = { name, desc: t, expertise: `You are an agent that helps users with ${topic}.`, instructions: [...use.map(s => `When asked to ${s.desc.charAt(0).toLowerCase() + s.desc.slice(1).replace(/\.$/, '')}, use the skill "${s.name}".`), 'Answer briefly and politely.'].join('\n'), tools: use.map(s => ({ id: uid('t'), kind: 'Joule Skill', name: s.name, desc: s.desc, ref: s.id })) };
          st.msgs.push({ r: 'a', html: `Here is my proposal:<br><b>Name:</b> ${esc(name)}<br><b>Expertise:</b> ${esc(st.draft.expertise)}<br><b>Instructions:</b><br>${esc(st.draft.instructions).replace(/\n/g, '<br>')}<br><b>Tools:</b> ${use.map(s => esc(s.name)).join(', ') || 'none (no matching skill in this project)'}<br>Tell me what to change, or say <b>Proceed</b>.` }); }
        draw();
      };
      $('#jvGo', d).addEventListener('click', go2); $('#jvIn', d).addEventListener('keydown', e => { if (e.key === 'Enter') go2(); }); $('#jvX', d).addEventListener('click', close); setTimeout(() => $('#jvIn', d)?.focus(), 50);
    };
    draw();
  };
})();
