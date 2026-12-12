/* SAP Build Apps, App Editor (dummy). Rebuilt from SAP Help "SAP Build Apps: Application Development"
   (help.sap.com/docs/build-apps/service-guide) and its screenshots.
   Route: #/build-apps/<projectId>/<section>   sections: ui (default), vars, data, nav, auth, theme, preview, build
   This file: data model, formula engine, component catalog, header, UI canvas, properties, tree, binding and formula editors.
   ba-logic.js: logic canvas, flow functions and the preview runtime. ba-data.js: variables, integrations, settings, publish. */
'use strict';
(function () {
  const BA = window.BA = { ui: {}, undo: {}, dirty: {} };
  const base = '#/build-apps';
  const H = (p, s) => `${base}/${p.id}${s ? '/' + s : ''}`; BA.H = H;
  const PR = id => ((S.build && S.build.projects) || []).find(x => x.id === id && x.type === 'Build Apps');
  BA.P = PR;
  const U = p => (BA.ui[p.id] = BA.ui[p.id] || { page: p.app.pages[0].id, sel: null, tab: 'PROPERTIES', lib: 'CORE', vp: 'Fullscreen', zoom: '100%', logic: false, node: null, flib: 'Core', adv: false, varKind: 'app', varSel: null });
  BA.U = U;

  /* ---------- component catalog (CORE tab) ---------- */
  const SV = {
    Container: '<rect x="3" y="7" width="18" height="10" stroke-dasharray="2 1.5"/>',
    Title: '<path d="M4 7h10M4 7v0" stroke-width="2.4"/><path d="M4 11h16M4 14h16M4 17h12"/>',
    Text: '<path d="M4 7h16M4 10h16M4 13h16M4 16h11"/>',
    Button: '<rect x="3" y="8" width="18" height="8" rx="3"/><path d="M8 12h8" stroke-width="2"/>',
    'Input field': '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M7 10v4"/>',
    'Dropdown field': '<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M6 12h6M15 11l1.5 1.5L18 11"/>',
    'Checkbox field': '<rect x="6" y="6" width="12" height="12"/><path d="M9 12l2 2 4-5"/>',
    'Slider field': '<path d="M3 12h18"/><circle cx="9" cy="12" r="2.2" fill="#fff"/>',
    'Password field': '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M7 11l2 2M9 11l-2 2M11 11l2 2M13 11l-2 2M15 11l2 2M17 11l-2 2"/>',
    'Search bar': '<rect x="3" y="8" width="18" height="8" rx="2"/><circle cx="8" cy="12" r="1.8"/><path d="M9.3 13.3l1.5 1.5"/>',
    'Multi-line text field': '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M6 9h12M6 12h12M6 15h7"/>',
    Toggle: '<rect x="5" y="8" width="14" height="8" rx="4"/><circle cx="15" cy="12" r="2.4" fill="#32363a"/>',
    'List item': '<circle cx="6" cy="12" r="2"/><path d="M10 10h10M10 14h7"/>',
    'Basic list item': '<path d="M4 9h16M4 13h11M4 18h16" />',
    'Large image list item': '<rect x="3" y="7" width="7" height="10"/><path d="M12 9h9M12 12h7M12 15h5"/>',
    Image: '<rect x="3" y="5" width="18" height="14"/><path d="M5 17l5-6 4 4 2-2 3 4"/><circle cx="16" cy="9" r="1.5"/>',
    Icon: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
    Row: '<rect x="3" y="7" width="8" height="10" stroke-dasharray="2 1.5"/><rect x="13" y="7" width="8" height="10" stroke-dasharray="2 1.5"/>',
    Card: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 13h12M6 16h8"/>',
    'Scroll view': '<rect x="3" y="4" width="15" height="16"/><path d="M21 6v12" stroke-width="2.4"/>',
    Spinner: '<path d="M12 4a8 8 0 1 0 8 8" />',
    'Date picker': '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 9h16M8 3v4M16 3v4M8 13h2M12 13h2M8 16h2"/>',
    'Signature field': '<path d="M3 17c3-1 4-9 6-9s0 8 2 8 3-5 5-5 2 4 5 3"/><path d="M3 20h18"/>',
    'Video player': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9v6l5-3z"/>',
    'Rating': '<path d="M5 9l1 2 2 .3-1.5 1.4.4 2.2L5 14l-1.9.9.4-2.2L2 11.3 4 11z"/><path d="M12 9l1 2 2 .3-1.5 1.4.4 2.2L12 14l-1.9.9.4-2.2L9 11.3l2-.3z"/><path d="M19 9l1 2 2 .3-1.5 1.4.4 2.2L19 14l-1.9.9.4-2.2-1.5-1.4 2-.3z"/>',
    'Pie chart': '<circle cx="12" cy="12" r="8"/><path d="M12 4v8h8"/>',
    'Bar chart': '<path d="M5 19V11M10 19V6M15 19v-9M20 19v-5M3 19h18"/>',
    Component: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 12h8M8 15h5"/>'
  };
  BA.svg = (t, s = 34) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="#32363a" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${SV[t] || SV.Component}</svg>`;
  const GROUPS = [
    ['ESSENTIALS', ['Container', 'Title', 'Text', 'Button', 'Input field', 'Dropdown field']],
    ['INPUTS', ['Checkbox field', 'Slider field', 'Password field', 'Search bar', 'Multi-line text field', 'Toggle']],
    ['LISTS', ['List item', 'Basic list item', 'Large image list item']],
    ['MEDIA', ['Image', 'Icon']],
    ['LAYOUT', ['Row', 'Card', 'Scroll view']],
    ['OTHER', ['Spinner']]
  ];
  BA.GROUPS = GROUPS;
  /* property definitions: [key, label, kind, default, options] */
  const PD = {
    Container: [], Row: [], Card: [], 'Scroll view': [['height', 'Scroll area height', 'number', 240]],
    Title: [['Content', 'Content', 'text', 'Headline'], ['level', 'Headline level', 'select', 'Headline 1', ['Headline 1', 'Headline 2', 'Headline 3', 'Headline 4', 'Headline 5', 'Headline 6']]],
    Text: [['Content', 'Content', 'text', 'Lorem ipsum dolor sit amet, consetetur sadipscing elitr.']],
    Button: [['Label', 'Label', 'text', 'Button'], ['Disabled', 'Disabled', 'bool', false]],
    'Input field': [['Value', 'Value', 'text', ''], ['Label', 'Label', 'text', 'Input field'], ['Placeholder', 'Placeholder text', 'text', 'Text'], ['Disabled', 'Disabled', 'bool', false]],
    'Password field': [['Value', 'Value', 'text', ''], ['Label', 'Label', 'text', 'Password'], ['Placeholder', 'Placeholder text', 'text', 'Password']],
    'Multi-line text field': [['Value', 'Value', 'text', ''], ['Label', 'Label', 'text', 'Text area'], ['Placeholder', 'Placeholder text', 'text', 'Text'], ['Rows', 'Number of rows', 'number', 3]],
    'Search bar': [['Value', 'Value', 'text', ''], ['Placeholder', 'Placeholder text', 'text', 'Search']],
    'Dropdown field': [['Label', 'Label', 'text', 'Dropdown field'], ['Options', 'Option list', 'list', 'Option 1, Option 2, Option 3'], ['Selected', 'Selected value', 'text', ''], ['Placeholder', 'Placeholder text', 'text', 'Select option']],
    'Checkbox field': [['Label', 'Label', 'text', 'Checkbox'], ['Value', 'Value', 'bool', false]],
    Toggle: [['Label', 'Label', 'text', 'Toggle'], ['Value', 'Value', 'bool', false]],
    'Slider field': [['Value', 'Value', 'number', 50], ['Min', 'Minimum value', 'number', 0], ['Max', 'Maximum value', 'number', 100], ['Step', 'Step', 'number', 1]],
    'List item': [['Title', 'Title label', 'text', 'Title label'], ['Desc', 'Description label', 'text', 'Description label'], ['Icon', 'Icon', 'icon', 'employee']],
    'Basic list item': [['Primary', 'Primary label', 'text', 'Primary label'], ['Secondary', 'Secondary label', 'text', 'Secondary label']],
    'Large image list item': [['Title', 'Title label', 'text', 'Title label'], ['Desc', 'Description label', 'text', 'Description label'], ['Image', 'Image source', 'url', '']],
    Image: [['Source', 'Image source', 'url', ''], ['Resize', 'Resize mode', 'select', 'Contain', ['Contain', 'Cover', 'Stretch', 'Center']]],
    Icon: [['Icon', 'Icon', 'icon', 'favorite'], ['Size', 'Icon size', 'number', 24]],
    Spinner: [],
    'Date picker': [['Label', 'Label', 'text', 'Date'], ['Value', 'Value', 'text', '']],
    'Signature field': [['Label', 'Label', 'text', 'Signature'], ['Value', 'Value', 'text', '']],
    'Video player': [['Source', 'Video source', 'url', 'https://example.com/video.mp4'], ['Autoplay', 'Autoplay', 'bool', false]],
    Rating: [['Value', 'Value', 'number', 3], ['Max', 'Maximum rating', 'number', 5]],
    'Pie chart': [['Data', 'Chart data', 'list', '30, 50, 20'], ['Labels', 'Labels', 'list', 'A, B, C']],
    'Bar chart': [['Data', 'Chart data', 'list', '4, 7, 3, 9'], ['Labels', 'Labels', 'list', 'Q1, Q2, Q3, Q4']]
  };
  BA.PD = PD;
  const CONT = ['Container', 'Row', 'Card', 'Scroll view'];
  BA.isCont = t => CONT.includes(t);
  const INPUTS = ['Input field', 'Password field', 'Multi-line text field', 'Search bar', 'Dropdown field', 'Checkbox field', 'Toggle', 'Slider field', 'Date picker', 'Signature field', 'Rating'];
  BA.INPUTS = INPUTS;
  /* style classes per component (STYLE tab) */
  const SC = { Button: ['Primary button', 'Secondary button', 'Plain button', 'Negative button', 'Positive button'], Title: ['Headline', 'Page title', 'Card title'], Text: ['Text', 'Small text', 'Caption', 'Error text'], Container: ['Layout container', 'Card container', 'Section'], 'Input field': ['Input field', 'Underlined input field'] };
  BA.SC = SC;
  /* marketplace (guessed list of public components) */
  BA.MARKET = [
    { t: 'Date picker', by: 'SAP', d: 'A field that opens a calendar to pick a date.', cat: 'Inputs' },
    { t: 'Signature field', by: 'SAP', d: 'Lets the user draw a signature with a finger or mouse.', cat: 'Inputs' },
    { t: 'Rating', by: 'Community', d: 'Star rating input, for example for feedback forms.', cat: 'Inputs' },
    { t: 'Video player', by: 'SAP', d: 'Plays a video from a URL.', cat: 'Media' },
    { t: 'Pie chart', by: 'SAP', d: 'Pie chart from a list of numbers.', cat: 'Charts' },
    { t: 'Bar chart', by: 'SAP', d: 'Bar chart from a list of numbers.', cat: 'Charts' }
  ];
  BA.FMARKET = [
    { t: 'Generate UUID', d: 'Returns a new random UUID.' }, { t: 'Open URL', d: 'Opens a URL in the browser or an app.' },
    { t: 'Vibrate', d: 'Vibrates the device.' }, { t: 'Copy to clipboard', d: 'Copies a text to the clipboard.' },
    { t: 'Share', d: 'Opens the native share dialog.' }, { t: 'Pick image from library', d: 'Lets the user choose a photo.' }
  ];

  /* ---------- data model ---------- */
  let seq = 0;
  BA.id = () => 'c' + Date.now().toString(36) + (++seq).toString(36);
  function mk(type, nm, props) { const n = { id: BA.id(), type, name: nm, props: {}, style: {}, layout: {} }; (PD[type] || []).forEach(([k, , , d]) => { n.props[k] = d; }); Object.assign(n.props, props || {}); if (CONT.includes(type)) n.kids = []; return n; }
  BA.mk = mk;
  BA.nextName = (pg, type) => { let i = 1; const all = BA.flat(pg.comps); while (all.some(c => c.name === `${type} ${i}`)) i++; return `${type} ${i}`; };
  BA.flat = (list, out = []) => { (list || []).forEach(c => { out.push(c); if (c.kids) BA.flat(c.kids, out); }); return out; };
  BA.find = (pg, id) => BA.flat(pg.comps).find(c => c.id === id);
  BA.parentList = (list, id) => { for (const c of list) { if (c.id === id) return list; if (c.kids) { const r = BA.parentList(c.kids, id); if (r) return r; } } return null; };
  BA.page = (p, id) => p.app.pages.find(x => x.id === id);

  function norm(p) {
    const a = p.app = p.app || {};
    if (a.v === 2) return a;
    const oldLogic = a.logic || {}; const oldVars = a.vars || [];
    const pages = (a.pages || [{ name: 'Home page', comps: [] }]).map((pg, i) => {
      const np = { id: 'Page' + (i + 1), name: pg.name || 'Page ' + (i + 1), desc: i ? '' : 'The default home page', spinner: false, params: [], vars: [], dvars: [], logic: {}, comps: [] };
      const box = mk('Container', 'Container 1');
      (pg.comps || []).forEach(c => {
        const t = { Headline: 'Title', Paragraph: 'Text', Checkbox: 'Checkbox field', Switch: 'Toggle', Slider: 'Slider field', 'Text area': 'Multi-line text field' }[c.type] || c.type;
        if (!PD[t]) return;
        const n = mk(t, BA.nextName({ comps: [box] }, t)); n.id = c.id || n.id;
        const pr = c.props || {};
        if (pr.Content) { if (t === 'Button') n.props.Label = pr.Content; else n.props.Content = pr.Content; }
        ['Label', 'Placeholder', 'Value', 'Options', 'Source', 'Icon'].forEach(k => { if (pr[k] !== undefined) n.props[k] = pr[k]; });
        if (pr['Primary label']) n.props.Primary = pr['Primary label']; if (pr['Secondary label']) n.props.Secondary = pr['Secondary label'];
        box.kids.push(n);
        const ch = oldLogic[c.id];
        if (Array.isArray(ch) && ch.length) np.logic[n.id] = BA.chain(ch);
      });
      np.comps = [box];
      if (i === 0) oldVars.filter(v => v.scope !== 'App variable').forEach(v => np.vars.push({ name: v.name, type: v.type || 'Text', init: '' }));
      return np;
    });
    a.pages = pages;
    a.appVars = oldVars.filter(v => v.scope === 'App variable').map(v => ({ name: v.name, type: v.type || 'Text', init: '' }));
    a.tvars = []; a.global = { logic: {} };
    a.data = (a.data || []).map(d => d.kind && d.id ? d : BA.resFromOld(d));
    a.nav = { mode: 'builtin', show: true, items: [] };
    a.auth = a.auth ? 'btp' : 'btp';
    a.theme = { vars: Object.assign({}, BA.THEME_DEF, a.theme && a.theme.primary ? { primaryColor: a.theme.primary } : {}), palettes: {}, fonts: [] };
    a.releases = a.releases || []; a.builds = (a.builds || []).filter(b => b && b.id); a.byme = []; a.installed = []; a.finstalled = []; a.history = []; a.store = {};
    delete a.logic; delete a.vars;
    a.v = 2;
    return a;
  }
  BA.norm = norm;
  BA.resFromOld = d => ({ id: d.name || 'Resource', kind: /device/i.test(d.kind) ? 'device' : /cloud/i.test(d.kind) ? 'vcf' : /odata/i.test(d.kind) ? 'odata' : 'rest', name: d.name, desc: '', dest: d.dest || '', url: '', fields: [{ name: 'id', type: 'Text', key: true }, { name: 'fromDate', type: 'Text' }, { name: 'toDate', type: 'Text' }, { name: 'status', type: 'Text' }], entities: null, cfg: { csrf: false, params: [], headers: [] } });
  /* a straight chain of flow functions from the old editor */
  BA.chain = names => { const g = { nodes: [], links: [] }; names.forEach((f, i) => { const n = { id: 'n' + i, fn: i === 0 && /tap|mounted|change/i.test(f) ? (f === 'Input field change' ? 'Component onChange' : f) : f, x: 40 + i * 290, y: 50, p: {} }; if (n.fn === 'Toast') n.p.msg = 'Done!'; g.nodes.push(n); if (i) g.links.push({ f: 'n' + (i - 1), o: 0, t: n.id }); }); return g; };

  /* ---------- undo / save ---------- */
  BA.M = (p, fn, rr = true) => {
    const st = BA.undo[p.id] = BA.undo[p.id] || { u: [], r: [] };
    st.u.push(JSON.stringify(p.app)); if (st.u.length > 60) st.u.shift(); st.r = [];
    fn(); BA.dirty[p.id] = true; p.modified = Date.now(); save(); if (rr) render();
  };
  BA.snapOnce = (p, el) => { if (el._snap) return; el._snap = 1; const st = BA.undo[p.id] = BA.undo[p.id] || { u: [], r: [] }; st.u.push(JSON.stringify(p.app)); st.r = []; BA.dirty[p.id] = true; };
  function undo(p, redo) {
    const st = BA.undo[p.id]; if (!st) return; const from = redo ? st.r : st.u; if (!from.length) return;
    (redo ? st.u : st.r).push(JSON.stringify(p.app)); p.app = JSON.parse(from.pop()); BA.dirty[p.id] = true; save(); render();
  }
  function saveApp(p) {
    const a = p.app; a.history = a.history || [];
    a.history.unshift({ t: Date.now(), by: S.me.email, size: JSON.stringify(a.pages).length, json: JSON.stringify(Object.assign({}, a, { history: [] })) });
    a.history = a.history.slice(0, 15); BA.dirty[p.id] = false; p.modified = Date.now(); commit('Your app has been saved');
  }

  /* ---------- formula engine ---------- */
  const FN = {}; const FCAT = {};
  function def(cat, name, sig, desc, f, ex) { FN[name] = f; (FCAT[cat] = FCAT[cat] || []).push({ name, sig, desc, ex }); }
  const str = x => x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x);
  def('Text', 'UPPERCASE', 'UPPERCASE(text)', 'Converts the text to upper case.', s => str(s).toUpperCase(), 'UPPERCASE("hello")');
  def('Text', 'LOWERCASE', 'LOWERCASE(text)', 'Converts the text to lower case.', s => str(s).toLowerCase(), 'LOWERCASE("HELLO")');
  def('Text', 'CONCAT', 'CONCAT(text1, text2, ...)', 'Joins texts together.', (...a) => a.map(str).join(''), 'CONCAT("foo", "bar")');
  def('Text', 'LENGTH', 'LENGTH(text)', 'Number of characters in a text.', s => str(s).length, 'LENGTH("hello")');
  def('Text', 'SUBSTRING', 'SUBSTRING(text, start, end)', 'Part of a text.', (s, a, b) => str(s).substring(a, b), 'SUBSTRING("hello", 1, 3)');
  def('Text', 'TRIM', 'TRIM(text)', 'Removes spaces from both ends.', s => str(s).trim(), 'TRIM("  hi  ")');
  def('Text', 'CONTAINS', 'CONTAINS(text, search)', 'True if the text contains the search text.', (s, q) => str(s).includes(str(q)), 'CONTAINS("foo bar", "bar")');
  def('Text', 'REPLACE_ALL', 'REPLACE_ALL(text, search, replacement)', 'Replaces every occurrence.', (s, a, b) => str(s).split(str(a)).join(str(b)), 'REPLACE_ALL("a-b-c", "-", "/")');
  def('Text', 'REPLACE_ONE_REGEX', 'REPLACE_ONE_REGEX(text, regex, replacement)', 'Replaces the first match of a regular expression.', (s, r, b) => str(s).replace(new RegExp(r), b), 'REPLACE_ONE_REGEX("foo bar", "[a-zA-Z]+", "xxxx")');
  def('Text', 'SPLIT', 'SPLIT(text, separator)', 'Splits a text into a list.', (s, sep) => str(s).split(str(sep)), 'SPLIT("a,b,c", ",")');
  def('Text', 'IS_EMPTY', 'IS_EMPTY(value)', 'True for empty text, empty list or null.', v => v == null || v === '' || (Array.isArray(v) && !v.length), 'IS_EMPTY("")');
  def('Text', 'ENCODE_FOR_URL', 'ENCODE_FOR_URL(text)', 'Encodes a text for a URL.', s => encodeURIComponent(str(s)), 'ENCODE_FOR_URL("a b")');
  def('Logic', 'IF', 'IF(condition, then, else)', 'Returns the second value if the condition is true, otherwise the third.', (c, a, b) => c ? a : b, 'IF(5 > 3, "yes", "no")');
  def('Logic', 'AND', 'AND(a, b, ...)', 'True if all values are true.', (...a) => a.every(Boolean), 'AND(true, false)');
  def('Logic', 'OR', 'OR(a, b, ...)', 'True if any value is true.', (...a) => a.some(Boolean), 'OR(true, false)');
  def('Logic', 'NOT', 'NOT(value)', 'Negates a true/false value.', v => !v, 'NOT(true)');
  def('Logic', 'IS_NULLY', 'IS_NULLY(value)', 'True if the value is null or undefined.', v => v == null, 'IS_NULLY(null)');
  def('Math', 'ROUND', 'ROUND(number, decimals)', 'Rounds a number.', (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d, 'ROUND(3.14159, 2)');
  def('Math', 'ABS', 'ABS(number)', 'Absolute value.', n => Math.abs(n), 'ABS(-4)');
  def('Math', 'RANDOM', 'RANDOM()', 'Random number between 0 and 1.', () => Math.random(), 'RANDOM()');
  def('Math', 'MAX', 'MAX(a, b, ...)', 'Largest number.', (...a) => Math.max(...a.flat()), 'MAX(1, 5, 3)');
  def('Math', 'MIN', 'MIN(a, b, ...)', 'Smallest number.', (...a) => Math.min(...a.flat()), 'MIN(1, 5, 3)');
  def('Math', 'NUMBER', 'NUMBER(text)', 'Converts a text to a number.', s => Number(s), 'NUMBER("42")');
  def('Math', 'FORMAT_LOCALIZED_DECIMAL', 'FORMAT_LOCALIZED_DECIMAL(number, locale, decimals)', 'Formats a number with the locale’s separators.', (n, l, d = 2) => Number(n).toLocaleString(l || 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), 'FORMAT_LOCALIZED_DECIMAL(1234.5, "de-DE", 2)');
  def('List', 'COUNT', 'COUNT(list)', 'Number of items in a list.', l => (l || []).length, 'COUNT([1, 2, 3])');
  def('List', 'SUM', 'SUM(list)', 'Sum of the numbers in a list.', l => (l || []).reduce((s, x) => s + Number(x || 0), 0), 'SUM([1, 2, 3])');
  def('List', 'AVERAGE', 'AVERAGE(list)', 'Average of the numbers in a list.', l => (l || []).reduce((s, x) => s + Number(x || 0), 0) / ((l || []).length || 1), 'AVERAGE([2, 4])');
  def('List', 'MAP', 'MAP(list, formula)', 'Applies a formula to each item (item is available as item).', (l, f) => (l || []).map(it => typeof f === 'function' ? f(it) : it), 'MAP([1, 2], item * 2)');
  def('List', 'SELECT', 'SELECT(list, condition)', 'Keeps the items for which the condition is true.', (l, f) => (l || []).filter(it => typeof f === 'function' ? f(it) : f), 'SELECT([1, 2, 3], item > 1)');
  def('List', 'PLUCK', 'PLUCK(list, key)', 'Picks one property from every object in a list.', (l, k) => (l || []).map(o => o && o[k]), 'PLUCK([{"a": 1}, {"a": 2}], "a")');
  def('List', 'JOIN', 'JOIN(list, separator)', 'Joins list items into a text.', (l, s = ', ') => (l || []).map(str).join(s), 'JOIN(["a", "b"], ", ")');
  def('List', 'FIRST', 'FIRST(list)', 'First item of a list.', l => (l || [])[0], 'FIRST([7, 8])');
  def('List', 'LAST', 'LAST(list)', 'Last item of a list.', l => (l || [])[(l || []).length - 1], 'LAST([7, 8])');
  def('List', 'SORT_BY_KEY', 'SORT_BY_KEY(list, key, order)', 'Sorts objects by one property.', (l, k, o = 'asc') => [...(l || [])].sort((a, b) => (a[k] > b[k] ? 1 : -1) * (o === 'desc' ? -1 : 1)), 'SORT_BY_KEY([{"n": 2}, {"n": 1}], "n")');
  def('Date', 'NOW', 'NOW()', 'The current date and time (ISO text).', () => new Date().toISOString(), 'NOW()');
  def('Date', 'TODAY', 'TODAY()', 'Today’s date (YYYY-MM-DD).', () => new Date().toISOString().slice(0, 10), 'TODAY()');
  def('Date', 'FORMAT_DATETIME_LOCAL', 'FORMAT_DATETIME_LOCAL(date, format)', 'Formats a date (formats LL, L, LT, YYYY-MM-DD).', (d, f) => { const x = new Date(d || Date.now()); return f === 'LT' ? x.toLocaleTimeString() : f === 'YYYY-MM-DD' ? x.toISOString().slice(0, 10) : x.toLocaleDateString(); }, 'FORMAT_DATETIME_LOCAL(NOW(), "LL")');
  def('Date', 'ADD_DURATION', 'ADD_DURATION(date, amount, unit)', 'Adds days, hours or minutes to a date.', (d, n, u = 'days') => new Date(new Date(d).getTime() + n * ({ days: 864e5, hours: 36e5, minutes: 6e4 }[u] || 864e5)).toISOString(), 'ADD_DURATION(NOW(), 2, "days")');
  def('Object', 'KEYS', 'KEYS(object)', 'List of the object’s keys.', o => Object.keys(o || {}), 'KEYS({"a": 1})');
  def('Object', 'LOOKUP', 'LOOKUP(object, key)', 'Value of one key.', (o, k) => (o || {})[k], 'LOOKUP({"a": 1}, "a")');
  def('Object', 'SET_KEY', 'SET_KEY(object, key, value)', 'Returns a copy of the object with one key set.', (o, k, v) => Object.assign({}, o, { [k]: v }), 'SET_KEY({}, "a", 1)');
  def('Object', 'ENCODE_JSON', 'ENCODE_JSON(value)', 'Converts a value to JSON text.', v => JSON.stringify(v), 'ENCODE_JSON({"a": 1})');
  def('Color', 'RGB', 'RGB(r, g, b)', 'A color from red, green and blue values.', (r, g, b) => `rgb(${r},${g},${b})`, 'RGB(0, 112, 242)');
  def('Color', 'LIGHTEN', 'LIGHTEN(color, amount)', 'Makes a color lighter (approximate in this dummy).', (c) => c, 'LIGHTEN("#0070f2", 0.2)');
  def('Device', 'IS_WEB', 'IS_WEB()', 'True when the app runs in a browser.', () => true, 'IS_WEB()');
  def('Device', 'IS_IOS', 'IS_IOS()', 'True on iOS.', () => false, 'IS_IOS()');
  def('Device', 'IS_ANDROID', 'IS_ANDROID()', 'True on Android.', () => false, 'IS_ANDROID()');
  BA.FN = FN; BA.FCAT = FCAT;
  /* MAP and SELECT get "item" as a lambda argument: rewrite their second argument into a function */
  function toJs(src) {
    const parts = String(src).split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/);
    let js = parts.map((s, i) => i % 2 ? s : s
      .replace(/\b([A-Z][A-Z0-9_]*)\s*\(/g, (m, n) => FN[n] ? `F.${n}(` : `F.__unknown("${n}")(`)
      .replace(/(?<![.\w$])(appVars|pageVars|data|params|repeated|systemVars|translationVars|outputs|item|current|self)\b/g, 'V.$1')
      .replace(/<>/g, '!=')).join('');
    js = js.replace(/F\.(MAP|SELECT)\(([^,]+),/g, (m, n, a) => `F.${n}(${a}, (it) => (V.item = it, 0) ||`);
    return js;
  }
  BA.evalF = (src, V) => {
    if (src === undefined || src === null || String(src).trim() === '') return { ok: true, v: '' };
    try {
      const F = Object.assign({ __unknown: n => () => { throw new Error('Unknown function ' + n); } }, FN);
      // eslint-disable-next-line no-new-func
      const v = new Function('F', 'V', `"use strict"; return (${toJs(src)});`)(F, V || {});
      return { ok: true, v };
    } catch (e) { return { ok: false, err: e.message }; }
  };
  BA.typeOf = v => v === null || v === undefined ? 'null' : Array.isArray(v) ? 'list' : typeof v === 'boolean' ? 'true/false' : typeof v === 'number' ? 'number' : typeof v === 'object' ? 'object' : 'text';
  /* a binding: plain value (static) or {t, v}. Turn it into a formula */
  BA.bf = b => !b || typeof b !== 'object' ? null : b.t === 'formula' ? b.v : b.t === 'appVar' ? `appVars.${b.v}` : b.t === 'pageVar' ? `pageVars.${b.v}` : b.t === 'dataVar' ? `data.${b.v}` : b.t === 'param' ? `params.${b.v}` : b.t === 'tr' ? `translationVars.${b.v}` : b.t === 'repeat' ? `repeated.current${b.v ? '.' + b.v : ''}` : b.t === 'output' ? `outputs["${b.n}"]${b.v ? '.' + b.v : ''}` : null;
  BA.val = (b, V) => { const f = BA.bf(b); if (f === null) return b; const r = BA.evalF(f, V); return r.ok ? r.v : ''; };
  BA.blabel = b => !b || typeof b !== 'object' ? '' : b.t === 'formula' ? 'Formula' : b.t === 'appVar' ? 'App variable' : b.t === 'pageVar' ? 'Page variable' : b.t === 'dataVar' ? 'Data variable' : b.t === 'param' ? 'Page parameter' : b.t === 'tr' ? 'Translation' : b.t === 'repeat' ? 'Data item in repeat' : b.t === 'output' ? 'Output value of another node' : '';
  /* the variable environment in the editor: initial values and sample data */
  BA.designEnv = (p, pg) => {
    const a = p.app; const V = { appVars: {}, pageVars: {}, data: {}, params: {}, systemVars: { currentPage: pg.name, language: 'en' }, translationVars: {} };
    a.appVars.forEach(v => { V.appVars[v.name] = BA.initVal(v); });
    pg.vars.forEach(v => { V.pageVars[v.name] = BA.initVal(v); });
    pg.params.forEach(v => { V.params[v.name] = v.init || ''; });
    (a.tvars || []).forEach(t => { V.translationVars[t.name] = t.en || ''; });
    pg.dvars.forEach(d => { const recs = BA.records(p, d.res); V.data[d.name] = d.kind === 'Collection of data records' ? recs : d.kind === 'Single data record' ? recs[0] || {} : {}; });
    return V;
  };
  BA.initVal = v => v.type === 'Number' ? Number(v.init || 0) : v.type === 'True/false' ? v.init === true || v.init === 'true' : v.type === 'List' ? (() => { try { return JSON.parse(v.init || '[]'); } catch (e) { return []; } })() : v.type === 'Object' ? (() => { try { return JSON.parse(v.init || '{}'); } catch (e) { return {}; } })() : (v.init || '');

  /* ---------- component rendering (editor and preview) ---------- */
  const PRIM = p => (p.app.theme && p.app.theme.vars && p.app.theme.vars.primaryColor) || '#0070f2';
  BA.compHtml = (p, c, R) => {
    // R: { mode: 'edit'|'run', V, sel, key(c) }
    if (R.mode === 'run' && c.props.Visible !== undefined && BA.val(c.props.Visible, R.V) === false) return '';
    const rep = c.repeat && BA.bf(c.repeat);
    if (rep) {
      const list = BA.val(c.repeat, R.V); const arr = Array.isArray(list) ? list : [];
      const items = R.mode === 'edit' ? arr.slice(0, 1) : arr;
      if (!items.length) return R.mode === 'edit' ? one(p, c, Object.assign({}, R, { V: Object.assign({}, R.V, { repeated: { current: {} } }) })) : '';
      return items.map((it, i) => one(p, c, Object.assign({}, R, { V: Object.assign({}, R.V, { repeated: { current: it, index: i } }), ri: i }))).join('');
    }
    return one(p, c, R);
  };
  function one(p, c, R) {
    const V = R.V; const ed = R.mode === 'edit'; const key = c.id + (R.ri !== undefined ? ':' + R.ri : '');
    const pr = k => { if (R.local && (k === 'Value' || k === 'Selected') && R.local[key] !== undefined && !(c.props[k] && typeof c.props[k] === 'object')) return R.local[key]; const v = BA.val(c.props[k], V); return v === undefined || v === null ? '' : v; };
    const st = c.style || {}; const ly = c.layout || {};
    const css = [st.color && `color:${st.color}`, st.bg && `background:${st.bg}`, st.size && `font-size:${st.size}px`, st.weight && `font-weight:${st.weight}`, st.align && `text-align:${st.align}`, st.radius && `border-radius:${st.radius}px`,
      ly.width === 'Fixed' && ly.w ? `width:${ly.w}px` : ly.width === 'Percentage' && ly.w ? `width:${ly.w}%` : '', ly.height === 'Fixed' && ly.h ? `height:${ly.h}px` : '',
      ['top', 'right', 'bottom', 'left'].map(s => ly['m' + s] ? `margin-${s}:${ly['m' + s]}px` : '').join(';'), ['top', 'right', 'bottom', 'left'].map(s => ly['p' + s] ? `padding-${s}:${ly['p' + s]}px` : '').join(';')].filter(Boolean).join(';');
    const run = !ed ? `data-rk="${esc(key)}"` : '';
    const cls = `ba-c ba-c-${slug(c.type)} ${ed && R.sel === c.id ? 'sel' : ''} ${ed && R.hover === c.id ? 'hov' : ''}`;
    const wrap = inner => `<div class="${cls}" data-cid="${c.id}" ${run} style="${css}">${inner}${ed && R.sel === c.id ? `<div class="ba-seltag"><span>${esc(c.name)}</span><a class="ba-dup" title="Duplicate">${ico('copy')}</a><a class="ba-del" title="Delete">${ico('decline')}</a></div>` : ''}</div>`;
    const lab = l => l !== '' ? `<div class="ba-flab">${esc(l)}</div>` : '';
    const bc = st.cls || '';
    switch (c.type) {
      case 'Container': case 'Card': case 'Scroll view': {
        const kids = (c.kids || []).map(k => BA.compHtml(p, k, R)).join('');
        const dir = ly.dir === 'Horizontal' ? 'row' : 'column';
        const empty = ed && !(c.kids || []).length ? '<div class="ba-empty">Drop components here</div>' : '';
        return wrap(`<div class="ba-kids" style="flex-direction:${dir};${ly.align ? `align-items:${{ Left: 'flex-start', Center: 'center', Right: 'flex-end', Stretch: 'stretch' }[ly.align]}` : ''};${c.type === 'Scroll view' ? `max-height:${pr('height') || 240}px;overflow:auto` : ''}">${kids}${empty}</div>`);
      }
      case 'Row': return wrap(`<div class="ba-kids" style="flex-direction:row">${(c.kids || []).map(k => BA.compHtml(p, k, R)).join('')}${ed && !(c.kids || []).length ? '<div class="ba-empty">Row: drop components side by side</div>' : ''}</div>`);
      case 'Title': { const lv = Number(String(pr('level')).replace(/\D/g, '')) || 1; return wrap(`<div class="ba-title l${lv}">${esc(pr('Content'))}</div>`); }
      case 'Text': return wrap(`<div class="ba-text ${slug(bc)}">${esc(pr('Content'))}</div>`);
      case 'Button': { const k = bc || 'Primary button'; const bg = k === 'Primary button' ? PRIM(p) : ''; return wrap(`<button class="ba-btn ${slug(k)}" style="${bg ? `background:${bg};border-color:${bg}` : ''}" ${pr('Disabled') === true ? 'disabled' : ''} ${run ? `data-rk="${esc(key)}"` : ''}>${esc(pr('Label'))}</button>`); }
      case 'Input field': case 'Password field': case 'Search bar':
        return wrap(`${lab(pr('Label'))}<div class="ba-inp ${c.type === 'Search bar' ? 'search' : ''}">${c.type === 'Search bar' ? ico('search') : ''}<input ${ed ? 'tabindex="-1" readonly' : ''} type="${c.type === 'Password field' ? 'password' : 'text'}" placeholder="${esc(pr('Placeholder'))}" value="${esc(pr('Value'))}" data-ri="${esc(key)}" ${pr('Disabled') === true ? 'disabled' : ''}></div>`);
      case 'Multi-line text field': return wrap(`${lab(pr('Label'))}<textarea class="ba-ta" rows="${pr('Rows') || 3}" ${ed ? 'tabindex="-1" readonly' : ''} placeholder="${esc(pr('Placeholder'))}" data-ri="${esc(key)}">${esc(pr('Value'))}</textarea>`);
      case 'Date picker': return wrap(`${lab(pr('Label'))}<div class="ba-inp"><input type="date" ${ed ? 'tabindex="-1" readonly' : ''} value="${esc(pr('Value'))}" data-ri="${esc(key)}"></div>`);
      case 'Dropdown field': {
        const o = pr('Options'); const opts = Array.isArray(o) ? o.map(x => typeof x === 'object' ? { l: x.label ?? x.name ?? x.value, v: x.value ?? x.label ?? x.name } : { l: x, v: x }) : String(o).split(',').map(s => ({ l: s.trim(), v: s.trim() })).filter(x => x.l);
        return wrap(`${lab(pr('Label'))}<select class="ba-sel" ${ed ? 'tabindex="-1" disabled' : ''} data-ri="${esc(key)}"><option value="">${esc(pr('Placeholder'))}</option>${opts.map(x => `<option value="${esc(x.v)}" ${String(pr('Selected')) === String(x.v) ? 'selected' : ''}>${esc(x.l)}</option>`).join('')}</select>`);
      }
      case 'Checkbox field': return wrap(`<label class="ba-chk"><input type="checkbox" ${ed ? 'tabindex="-1" onclick="return false"' : ''} ${pr('Value') === true ? 'checked' : ''} data-ri="${esc(key)}"><span>${esc(pr('Label'))}</span></label>`);
      case 'Toggle': return wrap(`<label class="ba-tog"><input type="checkbox" ${ed ? 'tabindex="-1" onclick="return false"' : ''} ${pr('Value') === true ? 'checked' : ''} data-ri="${esc(key)}"><i></i><span>${esc(pr('Label'))}</span></label>`);
      case 'Slider field': return wrap(`<input class="ba-slider" type="range" min="${pr('Min')}" max="${pr('Max')}" step="${pr('Step') || 1}" value="${pr('Value')}" ${ed ? 'tabindex="-1" disabled' : ''} data-ri="${esc(key)}">`);
      case 'Rating': { const v = Number(pr('Value')) || 0; return wrap(`<div class="ba-rating">${Array.from({ length: Number(pr('Max')) || 5 }, (x, i) => `<span data-ri="${esc(key)}" data-star="${i + 1}" class="${i < v ? 'on' : ''}">★</span>`).join('')}</div>`); }
      case 'Signature field': return wrap(`${lab(pr('Label'))}<div class="ba-sig" data-ri="${esc(key)}">${pr('Value') ? '<i>Signed</i>' : 'Sign here'}</div>`);
      case 'List item': return wrap(`<div class="ba-li">${pr('Icon') ? `<ui5-icon name="${esc(pr('Icon'))}"></ui5-icon>` : ''}<div><b>${esc(pr('Title'))}</b><div>${esc(pr('Desc'))}</div></div><ui5-icon class="chev" name="slim-arrow-right"></ui5-icon></div>`);
      case 'Basic list item': return wrap(`<div class="ba-li basic"><div><b>${esc(pr('Primary'))}</b><div>${esc(pr('Secondary'))}</div></div></div>`);
      case 'Large image list item': return wrap(`<div class="ba-li large"><div class="ba-limg" style="${pr('Image') ? `background-image:url('${esc(pr('Image'))}')` : ''}">${pr('Image') ? '' : ico('image-viewer')}</div><div><b>${esc(pr('Title'))}</b><div>${esc(pr('Desc'))}</div></div></div>`);
      case 'Image': return wrap(pr('Source') ? `<img class="ba-img" src="${esc(pr('Source'))}" style="object-fit:${{ Contain: 'contain', Cover: 'cover', Stretch: 'fill', Center: 'none' }[pr('Resize')] || 'contain'}" alt="">` : `<div class="ba-img ph">${BA.svg('Image', 48)}</div>`);
      case 'Icon': return wrap(`<ui5-icon name="${esc(pr('Icon') || 'favorite')}" style="width:${pr('Size') || 24}px;height:${pr('Size') || 24}px;color:${st.color || PRIM(p)}"></ui5-icon>`);
      case 'Spinner': return wrap('<div class="ba-spin"></div>');
      case 'Video player': return wrap(`<div class="ba-video">${ico('media-play')}<span>${esc(pr('Source'))}</span></div>`);
      case 'Pie chart': case 'Bar chart': {
        const d = String(pr('Data')).split(',').map(Number).filter(n => !isNaN(n)); const l = String(pr('Labels')).split(',').map(s => s.trim()); const mx = Math.max(1, ...d);
        if (c.type === 'Bar chart') return wrap(`<div class="ba-bars">${d.map((n, i) => `<div><i style="height:${Math.round(n / mx * 100)}%"></i><span>${esc(l[i] || '')}</span></div>`).join('')}</div>`);
        const tot = d.reduce((s, n) => s + n, 0) || 1; let acc = 0; const cols = ['#0070f2', '#c87b00', '#1e8c45', '#a93e00', '#7858ff'];
        return wrap(`<div class="ba-pie" style="background:conic-gradient(${d.map((n, i) => { const s = acc; acc += n / tot * 360; return `${cols[i % 5]} ${s}deg ${acc}deg`; }).join(',')})"></div><div class="ba-pleg">${l.map((x, i) => `<span><i style="background:${cols[i % 5]}"></i>${esc(x)}</span>`).join('')}</div>`);
      }
      default: {
        const bm = (p.app.byme || []).find(x => x.name === c.type);
        if (bm) return wrap((bm.tpl.kids || []).map(k => BA.compHtml(p, k, Object.assign({}, R, { sel: null }))).join(''));
        return wrap(esc(c.type));
      }
    }
  }
  const ico = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`;
  BA.ico = ico;

  /* ---------- header (two toolbars) ---------- */
  const SECTIONS = [['ui', 'User Interface', 'display'], ['vars', 'Variables', 'syntax'], ['data', 'Integrations', 'database']];
  function header(p, sec) {
    const st = BA.undo[p.id] || { u: [], r: [] }; const settings = ['nav', 'auth', 'theme'].includes(sec);
    return `<div class="ba-h1"><img src="img/logo.svg" alt="" class="ba-logo"><b class="ba-bld">Build</b><span class="ba-sub">Apps</span><span class="ba-bar">|</span><span class="ba-sub">App Editor</span>
      <ui5-tag design="Critical" hide-state-icon class="ba-dummy">DUMMY · for learning</ui5-tag><span class="grow"></span>
      <a class="ba-tl" id="baPreview" data-cb="${cb(() => BA.previewDlg(p))}">${ico('play')}Preview</a>
      <a class="ba-tl" id="baPublish" data-cb="${cb(el => showMenu(el, [{ label: 'Create a Release Version', icon: 'tag', fn: () => BA.releaseDlg(p) }, { label: 'Build and Deploy', icon: 'upload-to-cloud', fn: () => go(H(p, 'build')) }]))}">${ico('upload')}Publish</a>
      <ui5-button design="Transparent" icon="feedback" tooltip="Feedback" data-cb="${cb(() => BA.feedback())}"></ui5-button>
      <ui5-button design="Transparent" icon="sys-help" tooltip="Help" data-cb="${cb(el => BA.helpMenu(el))}"></ui5-button>
      <ui5-button design="Transparent" icon="lightbulb" tooltip="Show or hide the blue learning notes" data-cb="${cb(() => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); })}"></ui5-button>
      <ui5-avatar size="XS" initials="${esc(S.me.initials)}" color-scheme="Accent6" data-cb="${cb(el => showMenu(el, [{ label: S.me.email, icon: 'employee', fn: () => {} }, null, { label: 'Back to the SAP Build lobby', icon: 'home', fn: () => go('#/build/lobby') }]))}"></ui5-avatar></div>
      <div class="ba-h2"><a class="ba-appn" title="Back to the SAP Build lobby" href="#/build/lobby"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 19L11 5h2l7 14h-3.2L12 9.6 7.2 19z" fill="#1d2d3e"/></svg><span>${esc(p.name)}</span></a>
      <span class="grow"></span>
      ${SECTIONS.map(([k, l, i]) => `<a class="ba-nt ${sec === k || (k === 'ui' && sec === 'ui') ? 'on' : ''}" id="baNav-${k}" href="${H(p, k === 'ui' ? '' : k)}">${ico(i)}${l}</a>`).join('')}
      <a class="ba-nt ${settings ? 'on' : ''}" id="baNav-settings" data-cb="${cb(el => showMenu(el, [{ label: 'Navigation', icon: 'map', fn: () => go(H(p, 'nav')) }, { label: 'Authentication', icon: 'shield', fn: () => go(H(p, 'auth')) }, { label: 'Theme', icon: 'palette', fn: () => go(H(p, 'theme')) }, { label: 'Help', icon: 'sys-help', fn: () => BA.helpDlg() }]))}">${ico('settings')}App Settings<ui5-icon name="navigation-down-arrow" class="dd"></ui5-icon></a>
      <span class="grow"></span>
      <ui5-avatar size="XS" initials="${esc(S.me.initials)}" color-scheme="Accent10" tooltip="Active users: only you are editing this app"></ui5-avatar>
      <ui5-button design="Transparent" icon="undo" tooltip="Undo" ${st.u.length ? '' : 'disabled'} id="baUndo" data-cb="${cb(() => undo(p))}"></ui5-button>
      <ui5-button design="Transparent" icon="redo" tooltip="Redo" ${st.r.length ? '' : 'disabled'} id="baRedo" data-cb="${cb(() => undo(p, true))}"></ui5-button>
      <ui5-button design="Transparent" icon="history" tooltip="Version history" data-cb="${cb(() => BA.historyDlg(p))}"></ui5-button>
      <ui5-button design="Emphasized" icon="save" id="baSave" ${BA.dirty[p.id] ? '' : 'disabled'} data-cb="${cb(() => saveApp(p))}">Save</ui5-button></div>`;
  }
  BA.historyDlg = p => {
    const h = p.app.history || [];
    const { d, close } = dialogShell('Version history', 'wide');
    d.innerHTML = `<div class="ba-dlg">${h.length ? `<p class="small muted">Every Save keeps a copy (the last 15). Restoring replaces the current app; you can undo it.</p><table class="ba-tbl"><tr><th>Saved</th><th>By</th><th></th></tr>${h.map((x, i) => `<tr><td>${new Date(x.t).toLocaleString()}</td><td>${esc(x.by)}</td><td><ui5-button design="Transparent" data-cb="${cb(() => { close(); BA.M(p, () => { const keep = p.app.history; p.app = JSON.parse(x.json); p.app.history = keep; }); toast('Version restored'); })}">Restore</ui5-button></td></tr>`).join('')}</table>` : '<p>No saved versions yet. Choose Save to keep one.</p>'}</div><ui5-button slot="footer" design="Emphasized" data-cb="${cb(close)}">Close</ui5-button>`;
  };
  BA.helpMenu = el => showMenu(el, [{ label: 'SAP Build Apps documentation', icon: 'course-book', fn: () => window.open('https://help.sap.com/docs/build-apps/service-guide/introduction', '_blank') }, { label: 'Tutorials (developers.sap.com)', icon: 'education', fn: () => window.open('https://developers.sap.com/tutorial-navigator.html?tag=software-product%3Asap-build%2Fsap-build-apps', '_blank') }, { label: 'SAP Community', icon: 'discussion', fn: () => window.open('https://community.sap.com/t5/c-khhcw49343/SAP+Build+Apps/pd-p/73555000100800002091', '_blank') }]);
  BA.helpDlg = () => infoDlg('Help', `<p>The Help section links to resources about SAP Build Apps:</p><ul><li><a href="https://help.sap.com/docs/build-apps/service-guide/introduction" target="_blank">SAP Build Apps documentation</a></li><li><a href="https://developers.sap.com/tutorial-navigator.html?tag=software-product%3Asap-build%2Fsap-build-apps" target="_blank">Tutorials and missions</a></li><li><a href="https://community.sap.com/t5/c-khhcw49343/SAP+Build+Apps/pd-p/73555000100800002091" target="_blank">SAP Build Apps community</a></li></ul><p class="small muted">In MyBTP the blue learning notes explain each area too (light bulb in the header).</p>`);
  BA.feedback = () => form({ title: 'Feedback', size: 'sm', fields: [{ name: 'r', label: 'How satisfied are you with SAP Build Apps?', type: 'radio', value: '4', options: ['5', '4', '3', '2', '1'].map(v => ({ v, l: '★'.repeat(+v) })) }, { name: 't', label: 'Tell us more', type: 'textarea' }], submit: 'Send', onSubmit: () => toast('Thank you for your feedback (kept in this browser only).') });

  /* ---------- UI canvas section ---------- */
  const VP = { Fullscreen: 0, 'Mobile portrait': 375, 'Mobile landscape': 667, Tablet: 768, Desktop: 1280 };
  const ZOOM = ['50%', '75%', '100%', '125%', '150%'];
  function uiSection(p) {
    const u = U(p); const a = p.app; const glob = u.page === 'global';
    let pg = glob ? null : BA.page(p, u.page); if (!glob && !pg) { pg = a.pages[0]; u.page = pg.id; }
    const bar = `<div class="ba-tb"><div class="ba-box ba-pagesel" id="baPageSel" data-cb="${cb(el => pageMenu(p, el))}"><span>${glob ? 'Global canvas' : esc(pg.name)}</span><ui5-icon name="slim-arrow-down"></ui5-icon></div><span class="grow"></span>
      <div class="ba-box"><select id="baVp" data-chg="${cb(el => { u.vp = el.value; repaint(p); })}">${Object.keys(VP).map(k => `<option ${u.vp === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="ba-box"><select id="baZoom" data-chg="${cb(el => { u.zoom = el.value; repaint(p); })}">${ZOOM.map(k => `<option ${u.zoom === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>`;
    const tgt = glob ? 'GLOBAL CANVAS' : (u.sel && BA.find(pg, u.sel) ? BA.find(pg, u.sel).name : pg.name).toUpperCase();
    const lb = `<div class="ba-logicbar ${u.logic ? 'open' : ''}"><span class="grow"></span><a id="baAddLogic" data-cb="${cb(() => { u.logic = !u.logic; u.node = null; render(); })}">${u.logic ? 'Close logic canvas' : 'Add logic to'} <b>${esc(tgt)}</b> ${ico(u.logic ? 'navigation-down-arrow' : 'navigation-up-arrow', 'circ')}</a></div>`;
    const centre = glob ? `<div class="ba-cv ba-glob" id="baCv"><div class="ba-globtxt"><h3>Global canvas</h3><p>The global canvas exists in the context of the whole app. Add app-wide logic here, for example on <b>Application loaded</b>, and use app variables everywhere.</p>${learn('Use the global canvas for logic that does not belong to one page: loading settings when the app starts, reacting to the app coming back to the foreground, or receiving events from other pages.', 'help')}</div></div>`
      : `<div class="ba-cv" id="baCv">${canvasHtml(p, pg)}</div>`;
    const lower = u.logic ? BA.logicArea(p, glob ? null : pg) : '';
    const right = u.logic && u.node ? BA.nodeProps(p, glob ? null : pg) : glob ? `<div class="ba-props"><div class="ba-ph"><b>Global canvas</b><span>Page</span></div><div class="ba-card"><p class="small">Select <b>Add logic to GLOBAL CANVAS</b> below to see the app-wide events.</p></div></div>` : propsPanel(p, pg);
    return `${bar}<div class="ba-main ${u.logic ? 'withlogic' : ''}"><div class="ba-left">${libHtml(p)}</div><div class="ba-centre">${centre}${lb}${lower}</div>${right}</div>`;
  }
  function pageMenu(p, el) {
    const u = U(p);
    showMenu(el, [...p.app.pages.map(pg => ({ label: pg.name, icon: pg.id === u.page ? 'accept' : 'document', fn: () => { u.page = pg.id; u.sel = null; u.node = null; render(); } })), null,
      { label: 'Global canvas', icon: 'world', fn: () => { u.page = 'global'; u.sel = null; u.node = null; render(); } }, null,
      { label: 'Add new page', icon: 'add', fn: () => form({ title: 'Add new page', size: 'sm', fields: [{ name: 'n', label: 'Page name', req: true, value: 'New page' }], submit: 'Add', onSubmit: v => { if (p.app.pages.some(x => x.name === v.n)) return 'A page with this name already exists'; BA.M(p, () => { const pg = BA.newPage(p, v.n); u.page = pg.id; u.sel = null; }); } }) },
      { label: 'Generate pages using AI', icon: 'ai', fn: () => BA.genPagesDlg(p) },
      { label: 'Manage pages', icon: 'action-settings', fn: () => managePages(p) }]);
  }
  BA.newPage = (p, name, comps) => { let i = p.app.pages.length + 1; while (p.app.pages.some(x => x.id === 'Page' + i)) i++; const pg = { id: 'Page' + i, name, desc: '', spinner: false, params: [], vars: [], dvars: [], logic: {}, comps: comps || [] }; p.app.pages.push(pg); return pg; };
  function managePages(p) {
    const { d, close } = dialogShell('Pages', 'wide');
    const draw = () => { d.innerHTML = `<div class="ba-dlg"><p class="small muted">The first page is the initial page unless the navigation says otherwise. Delete a page only if no logic opens it.</p><table class="ba-tbl"><tr><th>Page name</th><th>ID</th><th>Components</th><th></th></tr>${p.app.pages.map((pg, i) => `<tr><td>${esc(pg.name)}${i === 0 ? ' <ui5-tag>Initial page</ui5-tag>' : ''}</td><td class="mono">page.${pg.id}</td><td>${BA.flat(pg.comps).length}</td><td><ui5-button design="Transparent" icon="copy" tooltip="Duplicate" data-cb="${cb(() => { BA.M(p, () => { const c = JSON.parse(JSON.stringify(pg)); const n = BA.newPage(p, pg.name + ' copy'); Object.assign(n, c, { id: n.id, name: pg.name + ' copy' }); }, false); draw(); })}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${p.app.pages.length < 2 ? 'disabled' : ''} data-cb="${cb(() => { BA.M(p, () => { p.app.pages = p.app.pages.filter(x => x !== pg); U(p).page = p.app.pages[0].id; }, false); draw(); })}"></ui5-button></td></tr>`).join('')}</table></div><ui5-button slot="footer" design="Emphasized" data-cb="${cb(() => { close(); render(); })}">Close</ui5-button>`; };
    draw();
  }
  function libHtml(p) {
    const u = U(p); const a = p.app;
    let body = '';
    if (u.lib === 'CORE') body = GROUPS.map(([g, l]) => `<div class="ba-grp">${g}</div><div class="ba-tiles">${l.map(t => tile(t)).join('')}</div>`).join('');
    else if (u.lib === 'BY ME') body = a.byme.length ? `<div class="ba-tiles">${a.byme.map(x => tile(x.name)).join('')}</div>` : '<div class="ba-libempty">Components you make with <b>Convert to new component</b> appear here.</div>';
    else body = a.installed.length ? `<div class="ba-tiles">${a.installed.map(t => tile(t)).join('')}</div>` : '<div class="ba-libempty">Components you install from the marketplace appear here.</div>';
    return `<div class="ba-libtabs">${['CORE', 'BY ME', 'INSTALLED'].map(t => `<a class="${u.lib === t ? 'on' : ''}" data-cb="${cb(() => { u.lib = t; render(); })}">${t}</a>`).join('')}</div>
      <a class="ba-mkt" id="baMarket" data-cb="${cb(() => BA.marketDlg(p))}">${ico('cart')}MARKETPLACE</a>
      <div class="ba-lib ${u.logic ? 'half' : ''}">${body}</div>`;
  }
  const tile = t => `<div class="ba-tile" draggable="true" data-add="${esc(t)}" title="Click to add, or drag onto the canvas">${BA.svg(t)}<span>${esc(t)}</span></div>`;
  function canvasHtml(p, pg) {
    const u = U(p); const w = VP[u.vp]; const z = parseInt(u.zoom, 10) / 100;
    const R = { mode: 'edit', V: BA.designEnv(p, pg), sel: u.sel };
    const pageSel = !u.sel;
    return `<div class="ba-pagewrap" style="${w ? `width:${w}px;` : ''}transform:scale(${z});transform-origin:top center"><div class="ba-pg ${pageSel ? 'sel' : ''}" id="baPage" data-cid="">${pg.comps.map(c => BA.compHtml(p, c, R)).join('') || '<div class="ba-empty big">Drag components here from the left</div>'}</div></div>`;
  }
  function repaint(p) {
    const u = U(p); const pg = BA.page(p, u.page); const cv = $('#baCv'); if (!cv || !pg) return;
    cv.innerHTML = canvasHtml(p, pg); const tr = $('#baTree'); if (tr) tr.innerHTML = treeHtml(p, pg);
  }
  BA.repaint = repaint;

  /* ---------- properties panel ---------- */
  function propsPanel(p, pg) {
    const u = U(p); const c = u.sel && BA.find(pg, u.sel);
    const tabs = `<div class="ba-ptabs">${['PROPERTIES', 'STYLE', 'LAYOUT'].map(t => `<a class="${u.tab === t ? 'on' : ''}" data-cb="${cb(() => { u.tab = t; render(); })}">${t}</a>`).join('')}</div>`;
    let body;
    if (!c) body = u.tab === 'PROPERTIES' ? pageProps(p, pg) : u.tab === 'STYLE' ? pageStyle(p, pg) : `<div class="ba-card"><div class="ba-pl">Layout direction</div><div class="small muted">The page layout is always vertical: components stack from the top.</div></div>`;
    else body = u.tab === 'PROPERTIES' ? compProps(p, pg, c) : u.tab === 'STYLE' ? compStyle(p, pg, c) : compLayout(p, pg, c);
    return `<div class="ba-props"><div class="ba-ph"><b>${esc(c ? c.name : pg.name)}</b><span>${esc(c ? c.type : 'Page')}</span></div>${tabs}<div class="ba-pscroll">${body}</div>
      <div class="ba-treeh">TREE</div><div class="ba-tree" id="baTree">${treeHtml(p, pg)}</div></div>`;
  }
  const card = (label, inner, info) => `<div class="ba-card"><div class="ba-pl">${esc(label)}${info ? ` <ui5-icon name="hint" class="ba-info" title="${esc(info)}"></ui5-icon>` : ''}</div>${inner}</div>`;
  function pageProps(p, pg) {
    return card('Page name', `<input class="ba-pin" id="baPgName" value="${esc(pg.name)}" data-inp="${cb(el => { BA.snapOnce(p, el); pg.name = el.value; save(); })}" data-chg="${cb(() => { const t = $('.ba-ph b'); if (t) t.textContent = pg.name; $('#baPageSel span') && ($('#baPageSel span').textContent = pg.name); })}">`, 'Shown in the page selector and, by default, in the navigation bar.') +
      card('Short description', `<input class="ba-pin" value="${esc(pg.desc)}" data-inp="${cb(el => { BA.snapOnce(p, el); pg.desc = el.value; save(); })}">`) +
      card('ID', `<div class="ba-ro mono">page.${esc(pg.id)}</div>`, 'Internal ID; it is also the index in the URL of the web app.') +
      card('Show spinner on page load', `<label class="ba-sw"><input type="checkbox" ${pg.spinner ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { pg.spinner = el.checked; }))}"><i></i></label>`, 'Shows a spinner instead of the page until the Hide spinner flow function runs.') +
      `<div class="ba-card ba-adv"><a data-cb="${cb(() => { U(p).adv = !U(p).adv; render(); })}">${ico(U(p).adv ? 'navigation-down-arrow' : 'navigation-right-arrow')} ADVANCED PROPERTIES</a>${U(p).adv ? `<div class="ba-pl" style="margin-top:.75rem">Page parameters</div><div class="small">${pg.params.length ? pg.params.map(x => esc(x.name)).join(', ') : 'None'} · <a href="${H(p, 'vars')}" data-cb="${cb(() => { U(p).varKind = 'param'; go(H(p, 'vars')); })}">Edit in Variables</a></div><div class="ba-pl" style="margin-top:.75rem">Status bar</div><select class="ba-psel" data-chg="${cb(el => BA.M(p, () => { pg.statusBar = el.value; }, false))}">${['Default', 'Light content', 'Dark content', 'Hidden'].map(x => `<option ${pg.statusBar === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}</div>`;
  }
  function pageStyle(p, pg) {
    const th = p.app.theme.vars;
    return card('Padding', `<div class="ba-ro mono">$paddingPageHor ${esc(th.paddingPageHor)} · $paddingPageVer ${esc(th.paddingPageVer)}</div><div class="small muted">Change it in App Settings › Theme › Theme variables.</div>`) +
      card('Background color', `<div class="ba-colrow"><input type="color" value="${esc(pg.bg || th.backgroundColor)}" data-chg="${cb(el => BA.M(p, () => { pg.bg = el.value; }))}"><span class="mono">${esc(pg.bg || '$backgroundColor')}</span></div>`);
  }
  function bindIcon(b) { const t = b && typeof b === 'object' ? b.t : 'static'; return { static: 'text', formula: 'syntax', appVar: 'globe', pageVar: 'document', dataVar: 'database', param: 'chain-link', tr: 'translate', repeat: 'synchronize', output: 'process' }[t] || 'text'; }
  BA.bindIcon = bindIcon;
  function propRow(p, pg, c, [k, label, kind, , opts]) {
    const b = c.props[k]; const bound = b && typeof b === 'object';
    const btn = `<a class="ba-bind" id="baBind-${slug(k)}" title="Edit binding" data-cb="${cb(() => BA.bindDlg(p, pg, { title: `${c.name}: ${label}`, type: kind === 'bool' ? 'true/false' : kind === 'number' ? 'number' : kind === 'list' ? 'list' : 'text', get: () => c.props[k], set: v => { c.props[k] = v; }, two: BA.INPUTS.includes(c.type) && /Value|Selected/.test(k) }))}"><ui5-icon name="${bindIcon(b)}"></ui5-icon></a>`;
    let inp;
    if (bound) inp = `<div class="ba-bval" data-cb="${cb(el => el.previousElementSibling.click())}"><span>${esc(BA.blabel(b))}</span><code>${esc(BA.bf(b))}</code></div>`;
    else if (kind === 'bool') inp = `<label class="ba-sw"><input type="checkbox" ${b === true ? 'checked' : ''} data-chg="${cb(el => BA.M(p, () => { c.props[k] = el.checked; }))}"><i></i></label>`;
    else if (kind === 'select') inp = `<select class="ba-psel" data-chg="${cb(el => BA.M(p, () => { c.props[k] = el.value; }))}">${opts.map(o => `<option ${b === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    else if (kind === 'icon') inp = `<div class="ba-icsel" data-cb="${cb(() => BA.iconDlg(v => BA.M(p, () => { c.props[k] = v; })))}"><ui5-icon name="${esc(b || 'favorite')}"></ui5-icon><span>${esc(b)}</span><ui5-icon name="slim-arrow-down"></ui5-icon></div>`;
    else inp = `<input class="ba-pin" data-k="${esc(k)}" ${kind === 'number' ? 'type="number"' : ''} placeholder="${kind === 'url' ? 'Choose image URL' : ''}" value="${esc(b ?? '')}" data-inp="${cb(el => { BA.snapOnce(p, el); c.props[k] = kind === 'number' ? Number(el.value) : el.value; save(); repaint(p); })}">`;
    return card(label, `<div class="ba-prow">${btn}${inp}</div>`);
  }
  function compProps(p, pg, c) {
    const defs = PD[c.type] || [];
    const rows = defs.map(d => propRow(p, pg, c, d)).join('');
    const rep = `<div class="ba-card"><div class="ba-pl">Repeat with <ui5-icon name="hint" class="ba-info" title="Repeats the component once for each item of a list; the item is available as repeated.current"></ui5-icon></div><div class="ba-prow"><a class="ba-bind" id="baRepeat" data-cb="${cb(() => BA.bindDlg(p, pg, { title: `${c.name}: Repeat with`, type: 'list', get: () => c.repeat, set: v => { c.repeat = v && typeof v === 'object' ? v : null; }, list: true }))}"><ui5-icon name="synchronize"></ui5-icon></a><div class="ba-bval" data-cb="${cb(() => $('#baRepeat').click())}">${c.repeat ? `<span>${esc(BA.blabel(c.repeat))}</span><code>${esc(BA.bf(c.repeat))}</code>` : '<span class="muted">Not repeated</span>'}</div></div></div>`;
    const adv = `<div class="ba-card ba-adv"><a data-cb="${cb(() => { U(p).adv = !U(p).adv; render(); })}">${ico(U(p).adv ? 'navigation-down-arrow' : 'navigation-right-arrow')} ADVANCED PROPERTIES</a>${U(p).adv ? propRow(p, pg, c, ['Visible', 'Visible', 'bool', true]) + propRow(p, pg, c, ['A11y', 'Accessibility label', 'text', '']) : ''}</div>`;
    const tools = `<div class="ba-card ba-tools"><ui5-button design="Transparent" icon="delete" tooltip="Remove component" id="baRemove" data-cb="${cb(() => BA.removeComp(p, pg, c))}"></ui5-button><ui5-button design="Transparent" icon="inspection" tooltip="Show this component in the tree" data-cb="${cb(() => { const el = $(`#baTree [data-tid="${c.id}"]`); if (el) el.scrollIntoView({ block: 'center' }); })}"></ui5-button></div>`;
    const conv = BA.isCont(c.type) ? `<div class="ba-card"><a class="ba-conv" id="baConvert" data-cb="${cb(() => BA.convertDlg(p, pg, c))}">${ico('add')} CONVERT TO NEW COMPONENT</a></div>` : '';
    return rows + rep + adv + tools + conv;
  }
  function compStyle(p, pg, c) {
    const st = c.style = c.style || {}; const cls = SC[c.type] || ['Default'];
    const set = (k, v) => BA.M(p, () => { if (v === '' || v === null) delete st[k]; else st[k] = v; });
    return card('Style classes', `<select class="ba-psel" id="baStyleCls" data-chg="${cb(el => set('cls', el.value))}">${cls.map(o => `<option ${st.cls === o ? 'selected' : ''}>${o}</option>`).join('')}</select><div class="small muted">Style classes are reusable style sets. Edit theme-wide defaults in App Settings › Theme.</div>`) +
      card('Text color', `<div class="ba-colrow"><input type="color" value="${esc(st.color || '#1d2d3e')}" data-chg="${cb(el => set('color', el.value))}"><span class="mono">${esc(st.color || 'Theme default')}</span>${st.color ? `<a data-cb="${cb(() => set('color', ''))}">Reset</a>` : ''}</div>`) +
      card('Background color', `<div class="ba-colrow"><input type="color" value="${esc(st.bg || '#ffffff')}" data-chg="${cb(el => set('bg', el.value))}"><span class="mono">${esc(st.bg || 'Transparent')}</span>${st.bg ? `<a data-cb="${cb(() => set('bg', ''))}">Reset</a>` : ''}</div>`) +
      card('Font size', `<input class="ba-pin" type="number" placeholder="Theme default" value="${esc(st.size || '')}" data-chg="${cb(el => set('size', el.value))}">`) +
      card('Font weight', `<select class="ba-psel" data-chg="${cb(el => set('weight', el.value))}">${['', '300', '400', '600', '700', '900'].map(o => `<option value="${o}" ${String(st.weight || '') === o ? 'selected' : ''}>${o || 'Theme default'}</option>`).join('')}</select>`) +
      card('Text alignment', `<select class="ba-psel" data-chg="${cb(el => set('align', el.value))}">${['', 'left', 'center', 'right'].map(o => `<option value="${o}" ${(st.align || '') === o ? 'selected' : ''}>${o || 'Theme default'}</option>`).join('')}</select>`) +
      card('Border radius', `<input class="ba-pin" type="number" placeholder="0" value="${esc(st.radius || '')}" data-chg="${cb(el => set('radius', el.value))}">`);
  }
  function compLayout(p, pg, c) {
    const ly = c.layout = c.layout || {}; const set = (k, v) => BA.M(p, () => { if (v === '') delete ly[k]; else ly[k] = v; });
    const box = pre => `<div class="ba-box4">${['top', 'right', 'bottom', 'left'].map(s => `<label>${s}<input type="number" value="${esc(ly[pre + s] || '')}" placeholder="0" data-chg="${cb(el => set(pre + s, el.value))}"></label>`).join('')}</div>`;
    return card('Width', `<select class="ba-psel" id="baWidth" data-chg="${cb(el => set('width', el.value))}">${['Auto', 'Fixed', 'Percentage', 'Fit content'].map(o => `<option ${(ly.width || 'Auto') === o ? 'selected' : ''}>${o}</option>`).join('')}</select>${['Fixed', 'Percentage'].includes(ly.width) ? `<input class="ba-pin" type="number" value="${esc(ly.w || '')}" placeholder="${ly.width === 'Fixed' ? 'px' : '%'}" data-chg="${cb(el => set('w', el.value))}">` : ''}`) +
      card('Height', `<select class="ba-psel" data-chg="${cb(el => set('height', el.value))}">${['Auto', 'Fixed'].map(o => `<option ${(ly.height || 'Auto') === o ? 'selected' : ''}>${o}</option>`).join('')}</select>${ly.height === 'Fixed' ? `<input class="ba-pin" type="number" value="${esc(ly.h || '')}" placeholder="px" data-chg="${cb(el => set('h', el.value))}">` : ''}`) +
      (BA.isCont(c.type) ? card('Layout direction', `<select class="ba-psel" data-chg="${cb(el => set('dir', el.value))}">${['Vertical', 'Horizontal'].map(o => `<option ${(ly.dir || 'Vertical') === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`) + card('Alignment', `<select class="ba-psel" data-chg="${cb(el => set('align', el.value))}">${['Stretch', 'Left', 'Center', 'Right'].map(o => `<option ${(ly.align || 'Stretch') === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`) : '') +
      card('Margin', box('m')) + card('Padding', box('p'));
  }
  function treeHtml(p, pg) {
    const u = U(p);
    const row = (c, d) => `<div class="ba-tr ${u.sel === c.id ? 'on' : ''}" data-tid="${c.id}" style="padding-left:${1 + d * 1}rem" data-cb="${cb(() => { u.sel = c.id; render(); })}">${c.kids ? ico('navigation-down-arrow', 'tri') : '<span class="ba-dot"></span>'}${esc(c.name)}${c.repeat ? ' <span class="ba-rep">⟳</span>' : ''}</div>${(c.kids || []).map(k => row(k, d + 1)).join('')}`;
    return `<div class="ba-tr ba-trroot ${u.sel ? '' : 'on'}" data-cb="${cb(() => { u.sel = null; render(); })}">PAGE LAYOUT</div>${pg.comps.map(c => row(c, 0)).join('')}`;
  }
  BA.removeComp = (p, pg, c) => BA.M(p, () => { const l = BA.parentList(pg.comps, c.id); if (l) l.splice(l.indexOf(c), 1); delete pg.logic[c.id]; U(p).sel = null; U(p).node = null; });
  BA.dupComp = (p, pg, c) => BA.M(p, () => { const l = BA.parentList(pg.comps, c.id); const cp = JSON.parse(JSON.stringify(c)); const re = n => { n.id = BA.id(); n.name = BA.nextName(pg, n.type); (n.kids || []).forEach(re); }; re(cp); l.splice(l.indexOf(c) + 1, 0, cp); if (pg.logic[c.id]) pg.logic[cp.id] = JSON.parse(JSON.stringify(pg.logic[c.id])); U(p).sel = cp.id; });
  /* add a component: into the selected container, after the selected component, or at the end of the page */
  BA.addComp = (p, pg, type, target, before) => BA.M(p, () => {
    const n = mk(type, BA.nextName(pg, type));
    const bm = (p.app.byme || []).find(x => x.name === type);
    if (bm) { n.kids = JSON.parse(JSON.stringify(bm.tpl.kids || [])); const re = k => { k.id = BA.id(); (k.kids || []).forEach(re); }; n.kids.forEach(re); n.byme = true; }
    let list = pg.comps; let idx = list.length;
    const t = target !== undefined ? target : U(p).sel;
    const tc = t && BA.find(pg, t);
    if (tc && tc.kids && !before) { list = tc.kids; idx = list.length; } else if (tc) { list = BA.parentList(pg.comps, tc.id); idx = list.indexOf(tc) + (before ? 0 : 1); }
    list.splice(idx, 0, n); U(p).sel = n.id; U(p).tab = 'PROPERTIES';
  });
  BA.convertDlg = (p, pg, c) => form({ title: 'Convert to new component', size: 'sm', fields: [{ name: 'n', label: 'Component name', req: true, value: 'My ' + c.name.replace(/ \d+$/, '').toLowerCase() }, { name: 'd', label: 'Description', type: 'textarea' }], submit: 'Convert', onSubmit: v => {
    if (PD[v.n] || p.app.byme.some(x => x.name === v.n)) return 'This name is already used by a component';
    BA.M(p, () => { p.app.byme.push({ name: v.n, desc: v.d, tpl: JSON.parse(JSON.stringify(c)) }); c.type = v.n; c.byme = true; U(p).lib = 'BY ME'; });
    toast(`"${v.n}" is now a reusable component under BY ME`);
  } });
  BA.marketDlg = (p, flow) => {
    const list = flow ? BA.FMARKET : BA.MARKET; const inst = flow ? p.app.finstalled : p.app.installed;
    const { d, close } = dialogShell(flow ? 'Logic marketplace' : 'Component marketplace', 'xl');
    let q = '';
    const draw = () => { d.innerHTML = `<div class="ba-dlg"><div class="ba-mkhead"><input class="ba-pin" placeholder="Search the marketplace" value="${esc(q)}" data-inp="${cb(el => { q = el.value; const s = el.selectionStart; draw(); const n = d.querySelector('.ba-mkhead input'); n.focus(); n.setSelectionRange(s, s); })}"></div>
      <div class="ba-mkgrid">${list.filter(x => !q || x.t.toLowerCase().includes(q.toLowerCase())).map(x => `<div class="ba-mk">${flow ? `<ui5-icon name="process"></ui5-icon>` : BA.svg(x.t, 40)}<b>${esc(x.t)}</b><span class="small muted">${esc(x.by || 'SAP')}${x.cat ? ' · ' + esc(x.cat) : ''}</span><p class="small">${esc(x.d)}</p>${inst.includes(x.t) ? `<ui5-button design="Transparent" icon="accept" disabled>Installed</ui5-button>` : `<ui5-button design="Emphasized" data-mk="${esc(x.t)}" data-cb="${cb(() => { BA.M(p, () => inst.push(x.t), false); toast(`${x.t} installed`); draw(); })}">Install</ui5-button>`}</div>`).join('')}</div>
      <p class="small muted">The real marketplace has many more community and SAP items; this list is a sample.</p></div><ui5-button slot="footer" design="Emphasized" data-cb="${cb(() => { close(); if (!flow) U(p).lib = 'INSTALLED'; render(); })}">Close</ui5-button>`; };
    draw();
  };
  BA.iconDlg = done => {
    const L = ['favorite', 'employee', 'home', 'cart', 'product', 'calendar', 'map', 'phone', 'email', 'camera', 'settings', 'search', 'add', 'delete', 'edit', 'accept', 'decline', 'alert', 'message-information', 'discussion', 'group', 'world', 'shipping-status', 'money-bills', 'bar-chart', 'document', 'attachment', 'location', 'bell', 'heart'];
    const { d, close } = dialogShell('Select icon', 'sm');
    d.innerHTML = `<div class="ba-icgrid">${L.map(n => `<a data-cb="${cb(() => { close(); done(n); })}" title="${n}"><ui5-icon name="${n}"></ui5-icon><span>${n}</span></a>`).join('')}</div><ui5-button slot="footer" data-cb="${cb(close)}">Cancel</ui5-button>`;
  };

  /* ---------- binding editor and formula editor ---------- */
  BA.bindDlg = (p, pg, o) => {
    // o: { title, type, get, set, list, two, node }
    const ov = document.createElement('div'); ov.className = 'ba-bindov'; document.body.appendChild(ov);
    let cur = o.get(); let step = cur && typeof cur === 'object' ? cur.t : null;
    const close = () => ov.remove();
    const V = pg ? BA.designEnv(p, pg) : BA.designEnv(p, { name: 'Global', vars: [], params: [], dvars: [] });
    const TYPES = [['static', o.type === 'true/false' ? 'Static true/false' : o.type === 'number' ? 'Static number' : 'Static text', 'text'], ['formula', 'Formula', 'syntax'], ['appVar', 'App variable', 'globe'], ['pageVar', 'Page variable', 'document'], ['dataVar', 'Data variable', 'database'], ['param', 'Page parameter', 'chain-link'], ['tr', 'Translation', 'translate'], ['repeat', 'Data item in repeat', 'synchronize']]
      .concat(o.node ? [['output', 'Output value of another node', 'process']] : []).filter(t => !(o.list && ['static', 'tr'].includes(t[0])));
    const names = { appVar: p.app.appVars.map(v => v.name), pageVar: pg ? pg.vars.map(v => v.name) : [], dataVar: pg ? pg.dvars.map(v => v.name) : [], param: pg ? pg.params.map(v => v.name) : [], tr: (p.app.tvars || []).map(v => v.name) };
    const draw = () => {
      let body = '';
      if (!step) body = `<div class="ba-btypes">${TYPES.map(([k, l, i]) => `<a class="ba-btype" data-bt="${k}" data-cb="${cb(() => { step = k; draw(); })}">${ico(i)}<b>${l}</b><span>${{ static: 'A fixed value typed here.', formula: 'A dynamic formula, for example combining variables.', appVar: 'Bind to a variable that exists on every page.', pageVar: 'Bind to a variable of this page.', dataVar: 'Bind to a data variable of this page.', param: 'A value passed in when the page was opened.', tr: 'Text in the user’s language.', repeat: 'A field of the item when the component is repeated.', output: 'The output of an earlier flow function.' }[k]}</span></a>`).join('')}</div>`;
      else if (step === 'static') body = `<div class="ba-bfield"><label>Value</label>${o.type === 'true/false' ? `<select id="baBVal" class="ba-psel"><option ${cur === true ? 'selected' : ''} value="true">True</option><option ${cur === true ? '' : 'selected'} value="false">False</option></select>` : `<input id="baBVal" class="ba-pin big" value="${esc(cur && typeof cur === 'object' ? '' : cur ?? '')}">`}</div>`;
      else if (step === 'formula') body = `<p class="small">Formula functions let you define a dynamic formula to use for the binding value.</p><div class="ba-bfield"><label>Formula</label><div class="ba-fbox" id="baFormulaBox" data-cb="${cb(() => BA.formulaDlg(p, pg, cur && cur.t === 'formula' ? cur.v : (BA.bf(cur) || (typeof cur === 'string' ? JSON.stringify(cur) : '')), v => { cur = { t: 'formula', v }; draw(); }, o.type))}"><code>${esc(cur && cur.t === 'formula' ? cur.v : 'Select to open the formula editor')}</code><ui5-icon name="slim-arrow-down"></ui5-icon></div></div>${cur && cur.t === 'formula' ? `<div class="ba-bfield"><label>Set preview value</label><div class="ba-ro">${esc(BA.typeOf(BA.val(cur, V)) === 'text' ? BA.val(cur, V) : JSON.stringify(BA.val(cur, V)))}</div></div>` : ''}`;
      else if (step === 'repeat') body = `<div class="ba-bfield"><label>Field of repeated.current</label><input id="baBVal" class="ba-pin big" placeholder="for example ProductName" value="${esc(cur && cur.t === 'repeat' ? cur.v : '')}"><div class="small muted">Only works inside a component whose Repeat with is set (or its children).</div></div>`;
      else if (step === 'output') body = `<div class="ba-bfield"><label>Node</label><select id="baBNode" class="ba-psel">${(o.nodes || []).map(n => `<option value="${esc(n.id)}" ${cur && cur.n === n.id ? 'selected' : ''}>${esc(n.fn)} (${esc(n.id)})</option>`).join('')}</select><label>Output property</label><input id="baBVal" class="ba-pin" value="${esc(cur && cur.t === 'output' ? cur.v : 'records')}"></div>`;
      else {
        const l = names[step] || [];
        body = l.length ? `<div class="ba-bfield"><label>${esc(TYPES.find(t => t[0] === step)[1])}</label><div class="ba-blist">${l.map(n => `<a class="${cur && cur.t === step && cur.v === n ? 'on' : ''}" data-cb="${cb(() => { cur = { t: step, v: n }; draw(); })}">${ico(TYPES.find(t => t[0] === step)[2])}${esc(n)}</a>`).join('')}</div>${o.two ? '<p class="small muted">For input components this is a two-way binding: when the user types, the variable changes too.</p>' : ''}</div>`
          : `<div class="ba-bnone">There are no ${esc(TYPES.find(t => t[0] === step)[1].toLowerCase())}s yet. <a href="${H(p, step === 'tr' ? 'vars' : 'vars')}" data-cb="${cb(() => { close(); U(p).varKind = { appVar: 'app', pageVar: 'page', dataVar: 'data', param: 'param', tr: 'tr' }[step]; go(H(p, 'vars')); })}">Add one in Variables</a>.</div>`;
      }
      ov.innerHTML = `<div class="ba-bind-in"><a class="ba-back" data-cb="${cb(() => { if (step && !(o.list && false)) { step = null; draw(); } else close(); })}">${ico('slim-arrow-left')} BACK</a>
        <div class="ba-bhead"><div class="small">Edit binding for</div><h2>${esc(o.title)}</h2><div class="small muted">${esc(o.type)}</div></div>
        <div class="ba-bcrumb">${step ? `<a data-cb="${cb(() => { step = null; draw(); })}">Select binding type</a> / <span>${esc(TYPES.find(t => t[0] === step)?.[1] || '')}</span>` : '<span>Select binding type</span>'}</div>
        ${body}
        <div class="ba-bfoot">${o.list || (cur && typeof cur === 'object') ? `<ui5-button design="Transparent" id="baBRemove" data-cb="${cb(() => { BA.M(p, () => o.set(o.list ? null : (o.type === 'true/false' ? false : '')), true); close(); })}">Remove binding</ui5-button>` : ''}<span class="grow"></span><ui5-button data-cb="${cb(close)}">Cancel</ui5-button><ui5-button design="Emphasized" id="baBSave" data-cb="${cb(() => {
          let v = cur;
          if (step === 'static') { const el = ov.querySelector('#baBVal'); v = o.type === 'true/false' ? el.value === 'true' : o.type === 'number' ? Number(el.value) : el.value; }
          if (step === 'repeat') v = { t: 'repeat', v: ov.querySelector('#baBVal').value.trim() };
          if (step === 'output') v = { t: 'output', n: ov.querySelector('#baBNode').value, v: ov.querySelector('#baBVal').value.trim() };
          if (!step || (step !== 'static' && (!v || typeof v !== 'object' || v.t !== step))) { toast('Choose a value first'); return; }
          BA.M(p, () => o.set(v)); close();
        })}">Save</ui5-button></div></div>`;
    };
    draw();
  };
  BA.formulaDlg = (p, pg, src, done, want) => {
    const ov = document.createElement('div'); ov.className = 'ba-bindov ba-fov'; document.body.appendChild(ov);
    const V = pg ? BA.designEnv(p, pg) : BA.designEnv(p, { name: 'Global', vars: [], params: [], dvars: [] });
    let f = src || ''; let q = ''; let cat = null; let fsel = null;
    const vars = [['App variables', Object.keys(V.appVars).map(k => 'appVars.' + k)], ['Data variables', Object.keys(V.data).map(k => 'data.' + k)], ['Page parameters', Object.keys(V.params).map(k => 'params.' + k)], ['Page variables', Object.keys(V.pageVars).map(k => 'pageVars.' + k)], ['System', ['systemVars.currentPage', 'systemVars.language']], ['Translation variables', Object.keys(V.translationVars).map(k => 'translationVars.' + k)]];
    const res = () => { const r = BA.evalF(f, V); return r; };
    const paintRes = () => { const r = res(); const el = ov.querySelector('#baFRes'); if (!el) return; const t = r.ok ? BA.typeOf(r.v) : null; el.innerHTML = `<h4>Possible results</h4><div class="ba-fval">${r.ok ? esc(t === 'text' ? r.v : JSON.stringify(r.v)) || '<i>empty text</i>' : '–'}</div><h4>Validation</h4>${r.ok ? `<div class="ba-fok">${ico('accept')} Expression result type: ${t}${want && want !== t && !(want === 'text' && t === 'number') ? ` <span class="ba-fwarn">(the property expects ${esc(want)})</span>` : ''}</div>` : `<div class="ba-ferr">${ico('error')} ${esc(r.err)}</div>`}`; };
    const ins = t => { const ta = ov.querySelector('#baFTa'); const s = ta.selectionStart ?? f.length; f = f.slice(0, s) + t + f.slice(ta.selectionEnd ?? s); ta.value = f; ta.focus(); ta.setSelectionRange(s + t.length, s + t.length); paintRes(); };
    const left = () => {
      if (fsel) { const x = Object.values(FCAT).flat().find(z => z.name === fsel); return `<a class="ba-back" data-cb="${cb(() => { fsel = null; paintLeft(); })}">${ico('slim-arrow-left')} ${esc(cat || 'Functions')}</a><h3 class="mono">${esc(x.name)}</h3><p>${esc(x.desc)}</p><div class="mono small">${esc(x.sig)}</div><h4>Example</h4><div class="mono small">${esc(x.ex)}</div><div class="small">= ${esc(JSON.stringify(BA.evalF(x.ex, V).v))}</div><ui5-button design="Emphasized" data-cb="${cb(() => ins(x.sig.replace(/\(.*\)/, '(')))}">Insert</ui5-button>`; }
      if (cat) return `<a class="ba-back" data-cb="${cb(() => { cat = null; paintLeft(); })}">${ico('slim-arrow-left')} Functions</a><div class="ba-flist">${FCAT[cat].map(x => `<a data-cb="${cb(() => { fsel = x.name; paintLeft(); })}"><b class="mono">${esc(x.name)}</b><span>${esc(x.desc)}</span></a>`).join('')}</div>`;
      const qq = q.toLowerCase();
      if (qq) return `<div class="ba-flist">${vars.flatMap(([, l]) => l).filter(v => v.toLowerCase().includes(qq)).map(v => `<a data-cb="${cb(() => ins(v))}"><b class="mono">${esc(v)}</b></a>`).join('')}${Object.values(FCAT).flat().filter(x => x.name.toLowerCase().includes(qq)).map(x => `<a data-cb="${cb(() => { fsel = x.name; paintLeft(); })}"><b class="mono">${esc(x.name)}</b><span>${esc(x.desc)}</span></a>`).join('')}</div>`;
      return `<h3>Variables</h3>${vars.map(([g, l]) => `<details class="ba-fv"><summary>${esc(g)} <span class="muted">${l.length}</span></summary>${l.map(v => `<a class="mono" data-cb="${cb(() => ins(v))}">${esc(v)}</a>`).join('') || '<span class="muted small">None</span>'}</details>`).join('')}<h3>Functions</h3>${Object.keys(FCAT).map(c => `<a class="ba-fcat" data-cb="${cb(() => { cat = c; paintLeft(); })}">${esc(c)} <span class="muted">${FCAT[c].length}</span>${ico('slim-arrow-right')}</a>`).join('')}`;
    };
    const paintLeft = () => { const el = ov.querySelector('#baFLeft'); if (el) el.innerHTML = left(); };
    ov.innerHTML = `<div class="ba-fed"><div class="ba-fhead"><b>Formula editor</b><span class="grow"></span><ui5-button data-cb="${cb(() => ov.remove())}">Cancel</ui5-button><ui5-button design="Emphasized" id="baFSave" data-cb="${cb(() => { ov.remove(); done(f); })}">Save</ui5-button></div>
      <textarea id="baFTa" class="ba-fta" spellcheck="false" data-inp="${cb(el => { f = el.value; paintRes(); })}">${esc(f)}</textarea>
      <div class="ba-fcols"><div class="ba-fleft"><div class="ba-fsearch">${ico('search')}<input placeholder="Search..." data-inp="${cb(el => { q = el.value; cat = null; fsel = null; paintLeft(); })}"></div><div id="baFLeft"></div></div><div class="ba-fright" id="baFRes"></div></div></div>`;
    paintLeft(); paintRes(); setTimeout(() => ov.querySelector('#baFTa').focus(), 30);
  };

  /* ---------- canvas events (click, drag and drop) ---------- */
  function wire(p) {
    const u = U(p); const pg = BA.page(p, u.page); const main = $('.ba-main'); if (!main || !pg) return;
    main.addEventListener('click', e => {
      const add = e.target.closest('[data-add]'); if (add) { BA.addComp(p, pg, add.dataset.add); return; }
      const cv = e.target.closest('#baCv'); if (!cv) return;
      if (e.target.closest('.ba-dup')) { const c = BA.find(pg, u.sel); if (c) BA.dupComp(p, pg, c); return; }
      if (e.target.closest('.ba-del')) { const c = BA.find(pg, u.sel); if (c) BA.removeComp(p, pg, c); return; }
      const el = e.target.closest('[data-cid]'); const id = el ? el.dataset.cid : '';
      if ((id || null) !== u.sel) { u.sel = id || null; u.node = null; render(); }
    });
    let dragType = null; let dragId = null;
    main.addEventListener('dragstart', e => { const t = e.target.closest('[data-add]'); if (t) { dragType = t.dataset.add; e.dataTransfer.setData('text/plain', dragType); } const c = e.target.closest('.ba-c'); if (!t && c) { dragId = c.dataset.cid; e.dataTransfer.setData('text/plain', dragId); } });
    main.addEventListener('dragover', e => { if (!e.target.closest('#baCv')) return; e.preventDefault(); $$('.ba-dropline').forEach(x => x.classList.remove('ba-dropline')); const c = e.target.closest('.ba-c'); if (c) c.classList.add('ba-dropline'); });
    main.addEventListener('drop', e => {
      if (!e.target.closest('#baCv')) return; e.preventDefault();
      const c = e.target.closest('.ba-c'); const tid = c ? c.dataset.cid : null; const tc = tid && BA.find(pg, tid);
      const before = tc && !tc.kids && (e.offsetY < (c.offsetHeight / 2));
      if (dragType) BA.addComp(p, pg, dragType, tid || null, before);
      else if (dragId && dragId !== tid) {
        BA.M(p, () => { const src = BA.find(pg, dragId); if (!src || (tc && BA.flat([src]).includes(tc))) return; const from = BA.parentList(pg.comps, dragId); from.splice(from.indexOf(src), 1); let list = pg.comps; let idx = list.length; if (tc && tc.kids) { list = tc.kids; idx = list.length; } else if (tc) { list = BA.parentList(pg.comps, tc.id); idx = list.indexOf(tc) + (before ? 0 : 1); } list.splice(idx, 0, src); u.sel = src.id; });
      }
      dragType = null; dragId = null;
    });
    $$('#baCv .ba-c').forEach(x => x.setAttribute('draggable', 'true'));
  }
  document.addEventListener('keydown', e => {
    if (!location.hash.startsWith('#/build-apps/') || e.target.closest('input,textarea,select,ui5-input,ui5-textarea,.ba-bindov')) return;
    const p = PR(location.hash.split('/')[2]); if (!p) return; const u = U(p);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(p, e.shiftKey); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveApp(p); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const pg = BA.page(p, u.page);
      if (u.logic && u.node) { BA.delNode(p, pg); return; }
      if (pg && u.sel) { const c = BA.find(pg, u.sel); if (c) BA.removeComp(p, pg, c); }
    }
  });

  /* ---------- route ---------- */
  function page(ctx) {
    const [id, sec = 'ui'] = ctx.parts;
    const p = PR(id);
    if (!p) return { full: true, html: illus('NoData', 'App not found', 'It may have been deleted from the SAP Build lobby.', `<ui5-button data-cb="${cb(() => go('#/build/lobby'))}">Go to the Lobby</ui5-button>`, 'Scene') };
    norm(p); BA.ensureData && BA.ensureData(p);
    if (sec === 'preview') return BA.previewPage(p, ctx);
    let body; let after = null;
    if (sec === 'ui') { body = uiSection(p); after = () => { wire(p); BA.wireLogic && BA.wireLogic(p); }; }
    else if (sec === 'vars') body = BA.varsSection(p);
    else if (sec === 'data') { const r = BA.dataSection(p, ctx); body = r.html; after = r.after; }
    else if (sec === 'nav') body = BA.navSection(p);
    else if (sec === 'auth') body = BA.authSection(p);
    else if (sec === 'theme') body = BA.themeSection(p);
    else if (sec === 'build') body = BA.buildSection(p);
    else body = illus('NoData', 'Unknown section', '', '', 'Scene');
    return { full: true, cls: 'ba-page', title: `${p.name} · SAP Build Apps`, html: `<div class="ba ba-s-${sec}">${header(p, sec)}<div class="ba-body">${body}</div></div>`, after };
  }
  Products['build-apps'] = { title: 'SAP Build Apps', shell: 'ba', homeHash: '#/build/lobby', page };

  /* the SAP Build lobby opens Build Apps projects in the App Editor */
  const redirect = id => ({ full: true, html: '', after: () => location.replace(`${base}/${id}`) });
  const prevProject = SB.pages.project;
  SB.pages.project = ctx => { const p = PR(ctx.parts[1]); if (p) return redirect(p.id); return prevProject ? prevProject(ctx) : null; };
  SB.pages.preview = ctx => { const p = PR(ctx.parts[1]); return p ? { full: true, html: '', after: () => location.replace(`${base}/${p.id}/preview`) } : null; };
})();
