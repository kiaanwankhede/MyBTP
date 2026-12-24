/* SAP Build Process Automation: artifact editors, rebuilt from SAP Build Process Automation help (Create a Form, Form Input
   Fields, Form Tables, Create an Approval Form, Create a Decision, Model a Rule in a Decision Table, Model a Text Rule, Operators,
   Create a Data Type, Constraints in Data Types, Create a Notification Template, Create Automations in the Automation Editor,
   Import a File) and the help screenshots of the form, data type and automation editors (Dec 2026). */
'use strict';
(function () {
  const PA = SB.pa; const U = PA.ui; const B = () => S.build; const ME = () => S.me.email;
  const ro_ = p => PA.ro(p);
  const done = (p, a, msg) => { PA.dirty(p, a); PA.touch(p, a); save(); render(); if (msg) toast(msg); };
  /* undo / redo: snapshots of the artifact while it is open */
  const HIST = {};
  const snap = a => { const h = HIST[a.id] = HIST[a.id] || { u: [], r: [] }; h.u.push(JSON.stringify(a)); if (h.u.length > 50) h.u.shift(); h.r = []; };
  const undoRedo = (p, a, dir) => { const h = HIST[a.id]; if (!h) return; const from = dir < 0 ? h.u : h.r; const to = dir < 0 ? h.r : h.u; if (!from.length) return; to.push(JSON.stringify(a)); const o = JSON.parse(from.pop()); Object.keys(a).forEach(k => delete a[k]); Object.assign(a, o); done(p, a); };
  const histBtns = (p, a, ro) => `<ui5-button design="Transparent" icon="undo" tooltip="Undo" ${ro || !(HIST[a.id] || { u: [] }).u.length ? 'disabled' : ''} data-cb="${cb(() => undoRedo(p, a, -1))}"></ui5-button><ui5-button design="Transparent" icon="redo" tooltip="Redo" ${ro || !(HIST[a.id] || { r: [] }).r.length ? 'disabled' : ''} data-cb="${cb(() => undoRedo(p, a, 1))}"></ui5-button>`;
  const toolbar = (p, a, ro, mid) => `<div class="pe-tool">${histBtns(p, a, ro)}${mid || ''}<span class="grow"></span>${ro ? '<span class="pe-lock">This version is read-only.</span>' : ''}<span id="paSaveSlot">${ro ? '' : PA.saveBtn(p, a)}</span></div>`;
  const fl = (label, html, o = {}) => `<div class="pe-f"><ui5-label ${o.req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${html}${o.hint ? `<div class="pe-hint">${o.hint}</div>` : ''}</div>`;
  const inp = (val, fn, o = {}) => `<ui5-input ${o.id ? `id="${o.id}"` : ''} value="${esc(val ?? '')}" ${o.type ? `type="${o.type}"` : ''} placeholder="${esc(o.ph || '')}" ${o.ro ? 'readonly' : ''} data-inp="${cb(el => fn(el.value, false))}" data-chg="${cb(el => fn(el.value, true))}"></ui5-input>`;
  const sel = (val, opts, fn, o = {}) => `<ui5-select ${o.id ? `id="${o.id}"` : ''} ${o.ro ? 'disabled' : ''} data-chg="${cb(el => fn(el.selectedOption.value))}">${opts.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<ui5-option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</ui5-option>`; }).join('')}</ui5-select>`;
  const chk = (text, val, fn, ro) => `<ui5-checkbox text="${esc(text)}" ${val ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => fn(el.checked))}"></ui5-checkbox>`;

  /* ======================= forms and approval forms ======================= */
  const FT = [['Headline 1', 'H₁'], ['Headline 2', 'H₂'], ['Paragraph', 'text-formatting'], ['Text', 'text'], ['Text Area', 'text-align-justified'], ['Dropdown', 'dropdown'], ['Choice', 'circle-task-2'], ['Checkbox', 'complete'], ['Number', 'number-sign'], ['Date', 'calendar'], ['File Upload', 'upload'], ['Table', 'table-view'], ['Link', 'chain-link']];
  const LAYOUT = ['Headline 1', 'Headline 2', 'Paragraph'];
  const DTYPE = { Text: 'String', 'Text Area': 'String', Dropdown: 'String', Choice: 'String', Checkbox: 'Boolean', Number: 'Number', Date: 'Date', 'File Upload': 'String', Table: 'List', Link: 'String' };
  const keyOf = l => PA.identOf(l) || 'field';
  function newField(type) {
    const n = { id: uid('f'), type, label: LAYOUT.includes(type) ? '' : type, text: type === 'Paragraph' ? 'Please enter the following information:' : LAYOUT.includes(type) ? type : '', req: false, ro: false, desc: '' };
    if (type === 'Dropdown' || type === 'Choice') n.opts = ['Option 1', 'Option 2'];
    if (type === 'Number') Object.assign(n, { dec: 0, min: '', max: '' });
    if (type === 'Text') Object.assign(n, { minC: '', maxC: 256, valid: 'None', re: '' });
    if (type === 'Text Area') Object.assign(n, { minC: '', maxC: 1700, valid: 'None', re: '' });
    if (type === 'Date') n.dates = 'All Dates';
    if (type === 'File Upload') n.maxF = 10;
    if (type === 'Table') n.cols = [{ id: uid('c'), name: 'Column 1', type: 'Text' }];
    if (type === 'Link') Object.assign(n, { url: 'https://', ltext: 'More information' });
    n.key = keyOf(n.label || type);
    return n;
  }
  PA.formFields = f => (f.fields || []).filter(x => !LAYOUT.includes(x.type)).map(x => ({ label: x.label || x.type, key: x.key, type: DTYPE[x.type] || 'String', req: x.req }));
  PA.sampleFields = name => { const l = /sales/i.test(name) ? [['Text', 'Order ID', true], ['Text', 'Customer', true], ['Number', 'Net Amount', true]] : /leave/i.test(name) ? [['Text', 'Requester', true], ['Date', 'From Date', true], ['Date', 'To Date', true], ['Text Area', 'Reason', false]] : [['Text', 'Requester', true], ['Text Area', 'Details', false]];
    return [Object.assign(newField('Paragraph'), { text: 'Please enter the following information:' }), ...l.map(([t, lab, r]) => Object.assign(newField(t), { label: lab, key: keyOf(lab), req: r }))]; };
  PA.fieldsFromText = text => { const t = String(text).toLowerCase(); const out = [Object.assign(newField('Paragraph'), { text: 'Please enter the following information:' })];
    const add = (type, label, req = true) => { if (!out.some(x => x.label === label)) out.push(Object.assign(newField(type), { label, key: keyOf(label), req })); };
    if (/name|employee|requester/.test(t)) add('Text', 'Name'); if (/department/.test(t)) add('Dropdown', 'Department'); if (/item|equipment|need/.test(t)) add('Text', 'Item Required');
    if (/reason|why/.test(t)) add('Text Area', 'Reason', false); if (/cost|amount|price/.test(t)) add('Number', 'Amount'); if (/date|by when|deadline/.test(t)) add('Date', 'Needed By');
    if (/location|office/.test(t)) add('Text', 'Office Location'); if (/attach|file|receipt/.test(t)) add('File Upload', 'Attachments', false);
    if (out.length === 1) add('Text', 'Details'); const dd = out.find(x => x.label === 'Department'); if (dd) dd.opts = ['Finance', 'Sales', 'IT', 'HR']; return out; };
  function fieldPreview(x) {
    const lab = `<div class="fe-lab">${esc(x.label || x.type)}${x.req ? ' <span class="pe-req">*</span>' : ''}${x.desc ? ' <ui5-icon name="question-mark" class="fe-q" tooltip="' + esc(x.desc) + '"></ui5-icon>' : ''}</div>`;
    const box = (ph, icon) => `<div class="fe-box"><i>${ph}</i><span class="fe-bi">${icon}</span></div>`;
    switch (x.type) {
      case 'Headline 1': return `<h2 class="fe-h1">${esc(x.text)}</h2>`;
      case 'Headline 2': return `<h3 class="fe-h2">${esc(x.text)}</h3>`;
      case 'Paragraph': return `<p class="fe-p">${esc(x.text)}</p>`;
      case 'Text': return lab + box('Enter Text', 'T');
      case 'Text Area': return lab + `<div class="fe-box ta"><i>Enter Text</i></div>`;
      case 'Dropdown': return lab + box('Select', '<ui5-icon name="slim-arrow-down"></ui5-icon>');
      case 'Choice': return lab + `<div class="fe-ch ${x.vert ? 'v' : ''}">${(x.opts || []).map(o => `<span><ui5-icon name="circle-task"></ui5-icon>${esc(o)}</span>`).join('')}</div>`;
      case 'Checkbox': return `<div class="fe-cb"><span class="fe-cbx"></span>${esc(x.label)}${x.req ? ' <span class="pe-req">*</span>' : ''}</div>`;
      case 'Number': return lab + box('Enter a Value', '#');
      case 'Date': return lab + box('Select a Date', '<ui5-icon name="calendar"></ui5-icon>');
      case 'File Upload': return lab + `<div class="fe-up"><ui5-icon name="upload"></ui5-icon> Drop files here or <ui5-link>browse</ui5-link> <span class="small muted">(max. ${x.maxF || 10} files, 20 MB each)</span></div>`;
      case 'Table': return lab + `<div class="fe-tbl">${(x.cols || []).map(c => `<span>${esc(c.name)}</span>`).join('')}</div><div class="fe-tbl fe-vals">${(x.cols || []).map(() => '<span></span>').join('')}</div>`;
      case 'Link': return lab + `<ui5-link>${esc(x.ltext || x.url)}</ui5-link>`;
      default: return lab;
    }
  }
  PA.editors.Form = PA.editors['Approval Form'] = (p, a, ro) => {
    a.fields = a.fields || []; const isAp = a.kind === 'Approval Form';
    a.buttons = a.buttons || (isAp ? [{ id: 'approve', label: 'Approve', mode: 'Predefined' }, { id: 'reject', label: 'Reject', mode: 'Predefined' }] : [{ id: 'submit', label: 'Submit', mode: 'Predefined' }]);
    const selId = U.fsel && U.fsel[a.id]; const f = a.fields.find(x => x.id === selId); const b = a.buttons.find(x => 'btn:' + x.id === selId);
    const add = (type, at) => { snap(a); const n = newField(type); a.fields.splice(at ?? a.fields.length, 0, n); (U.fsel = U.fsel || {})[a.id] = n.id; done(p, a); };
    PA._feAdd = (type, at) => add(type, at);
    const pal = `<div class="fe-pal">${FT.map(([t, i]) => `<div class="fe-pi" draggable="${ro ? 'false' : 'true'}" data-ft="${esc(t)}" title="${esc(t)}" ${ro ? '' : `data-cb="${cb(() => add(t))}"`}>${i.length < 3 ? `<b>${i}</b>` : `<ui5-icon name="${i}"></ui5-icon>`}</div>`).join('')}</div>`;
    const rows = a.fields.map((x, i) => `<div class="fe-row ${x.id === selId ? 'sel' : ''}" data-fi="${i}" data-cb="${cb((el, e) => { if (e.target.closest('.fe-more')) return; (U.fsel = U.fsel || {})[a.id] = x.id; render(); })}">${fieldPreview(x)}${ro ? '' : `<ui5-button class="fe-more" design="Transparent" icon="overflow" tooltip="Menu" data-cb="${cb(el => showMenu(el, [{ label: 'Move Up', icon: 'navigation-up-arrow', disabled: i === 0, fn: () => { snap(a); a.fields.splice(i - 1, 0, a.fields.splice(i, 1)[0]); done(p, a); } }, { label: 'Move Down', icon: 'navigation-down-arrow', disabled: i === a.fields.length - 1, fn: () => { snap(a); a.fields.splice(i + 1, 0, a.fields.splice(i, 1)[0]); done(p, a); } }, { label: 'Duplicate', icon: 'copy', fn: () => { snap(a); const c = Object.assign(JSON.parse(JSON.stringify(x)), { id: uid('f') }); c.label = c.label ? c.label + ' (copy)' : c.label; c.key = keyOf(c.label || c.type) + '_' + a.fields.length; a.fields.splice(i + 1, 0, c); done(p, a); } }, { label: 'Delete', icon: 'delete', fn: () => { snap(a); a.fields.splice(i, 1); done(p, a); } }]))}"></ui5-button>`}</div>`).join('');
    const btns = `<div class="fe-btns">${a.buttons.map(x => `<ui5-button design="${x.id === 'reject' ? 'Negative' : x.id === 'approve' ? 'Positive' : 'Emphasized'}" class="${selId === 'btn:' + x.id ? 'fe-bsel' : ''}" data-cb="${cb(() => { (U.fsel = U.fsel || {})[a.id] = 'btn:' + x.id; render(); })}">${esc(x.label)}</ui5-button>`).join('')}</div>`;
    const canvas = `<div class="fe-card"><div class="fe-title">${ro ? esc(a.name) : `<input class="fe-tin" value="${esc(a.name)}" data-chg="${cb(el => { if (el.value.trim()) { a.name = el.value.trim(); done(p, a); } })}" aria-label="Form name">`}</div>
      ${a.ui5 ? `<ui5-message-strip design="Information" hide-close-button>SAPUI5 form imported from ${esc(a.ui5)}. Its layout comes from the SAPUI5 application; fields below are the task context.</ui5-message-strip>` : ''}
      <div class="fe-rows" id="feRows">${rows}</div>${ro ? '' : `<div class="fe-drop" data-drop-at="${a.fields.length}" data-cb="${cb(el => showMenu(el, FT.map(([t]) => ({ label: t, fn: () => add(t) }))))}"><ui5-icon name="add"></ui5-icon> Drag any field or click to add here</div>`}${btns}</div>`;
    const side = f ? fieldSide(p, a, f, ro) : b ? btnSide(p, a, b, ro) : formSide(p, a, ro);
    const mid = `<span class="pe-sep"></span><ui5-button design="Transparent" icon="show" data-cb="${cb(() => PA.fillForm(a, `Preview: ${a.name}`, a.buttons[0].label, () => toast('Preview only: nothing was sent'), a.buttons))}">Preview</ui5-button>`;
    return PA.frame(p, a.id, toolbar(p, a, ro, mid) + `<div class="fe-main">${pal}<div class="fe-canvas" data-cb="${cb((el, e) => { if (e.target === el) { (U.fsel = U.fsel || {})[a.id] = null; render(); } })}">${canvas}</div><div class="pe-side fe-side">${side}</div></div>`, { cls: 'fe' });
  };
  function formSide(p, a, ro) {
    return `<div class="pe-sh">${PA.kicon(a.kind, 'xl')}<span class="pe-st">${esc(a.kind)}</span></div><div class="pe-sb">
      ${fl('Name', inp(a.name, (v, rr) => { if (!v.trim()) return; a.name = v; PA.dirty(p, a); if (rr) render(); }, { ro }), { req: true })}${fl('Identifier', `<ui5-input readonly value="${esc(a.ident)}"></ui5-input>`)}
      ${fl('Description', `<ui5-textarea rows="3" ${ro ? 'readonly' : ''} value="${esc(a.desc || '')}" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)}
      <div class="pe-hint">Click a field on the canvas to configure it. Drag fields from the left bar onto the form, or click a field type to add it at the end. ${a.kind === 'Approval Form' ? 'An approval form ends with Approve and Reject; the process continues on the matching branch.' : 'A form can start a process (form trigger) or be a step that a recipient fills in from My Inbox.'}</div>
      <div class="pe-hint">Fields: ${PA.formFields(a).length} input fields, ${(a.fields || []).length - PA.formFields(a).length} layout elements.</div></div>`;
  }
  function btnSide(p, a, b, ro) {
    const set = (k, v, rr) => { snap(a); b[k] = v; PA.dirty(p, a); if (rr) render(); };
    return `<div class="pe-sh"><span class="pa-ki purple xl"><ui5-icon name="action"></ui5-icon></span><span class="pe-st">Button</span></div><div class="pe-sb">
      ${fl('Button Type', sel(b.mode, ['Predefined', 'Custom'], v => { set('mode', v, true); if (v === 'Predefined') { b.label = { approve: 'Approve', reject: 'Reject', submit: 'Submit' }[b.id] || b.label; render(); } }, { ro }))}
      ${b.mode === 'Custom' ? fl('Label', inp(b.label, (v, rr) => { b.label = v; PA.dirty(p, a); if (rr) render(); }, { ro }), { req: true, hint: 'A custom label is only shown in the language you enter it in. Predefined labels are translated.' }) : fl('Label', `<ui5-input readonly value="${esc(b.label)}"></ui5-input>`)}
      <div class="pe-hint">Outcome ID: <span class="mono">${esc(b.id)}</span>. ${a.kind === 'Approval Form' ? 'The process takes the branch with the same name after the approval step.' : ''}</div></div>`;
  }
  function fieldSide(p, a, x, ro) {
    const set = (k, v, rr) => { x[k] = v; PA.dirty(p, a); if (rr) render(); };
    const setS = (k, v) => { snap(a); x[k] = v; done(p, a); };
    const lay = LAYOUT.includes(x.type); let h = '';
    if (lay) h += fl('Text', `<ui5-textarea rows="3" ${ro ? 'readonly' : ''} value="${esc(x.text)}" data-inp="${cb(el => set('text', el.value))}" data-chg="${cb(() => render())}"></ui5-textarea>`);
    else h += fl('Label', inp(x.label, (v, rr) => { const auto = x.key === keyOf(x.label); x.label = v; if (auto) x.key = keyOf(v); PA.dirty(p, a); if (rr) render(); }, { ro, id: 'feLabel' }), { req: true }) + fl('Key', inp(x.key, (v, rr) => set('key', v, rr), { ro }), { hint: 'Used to map the field in the process.' });
    if (x.type === 'Link') h += fl('Link Address', inp(x.url, (v, rr) => set('url', v, rr), { ro, ph: 'https://' }), { req: true, hint: 'HTTPS, HTTP or mailto.' }) + fl('Link Text', inp(x.ltext, (v, rr) => set('ltext', v, rr), { ro }));
    if (!lay) {
      h += '<h4>Configuration</h4>';
      if (x.type !== 'Link') h += chk('Required', x.req, v => setS('req', v), ro) + (x.type !== 'Table' ? chk('Read Only', x.ro, v => setS('ro', v), ro) : '');
      if (x.type === 'Dropdown') h += chk('Multiple Selection', x.multi, v => setS('multi', v), ro);
      if (x.type === 'Choice') h += chk('Vertical Alignment', x.vert, v => setS('vert', v), ro);
      if (x.type === 'Text' || x.type === 'Text Area') h += `<div class="pe-row">${fl('Minimum characters', inp(x.minC, (v, rr) => set('minC', v, rr), { ro, type: 'Number' }))}${fl('Maximum characters', inp(x.maxC, (v, rr) => set('maxC', Math.min(+v || 0, x.type === 'Text' ? 256 : 1700), rr), { ro, type: 'Number' }), { hint: `At most ${x.type === 'Text' ? 256 : 1700}.` })}</div>`;
      if (x.type === 'Number') h += fl('Fixed decimal places', inp(x.dec, (v, rr) => set('dec', v, rr), { ro, type: 'Number' })) + `<div class="pe-row">${fl('Minimum value', inp(x.min, (v, rr) => set('min', v, rr), { ro, type: 'Number' }))}${fl('Maximum value', inp(x.max, (v, rr) => set('max', v, rr), { ro, type: 'Number' }))}</div>`;
      if (x.type === 'Date') h += fl('Allow selection of', sel(x.dates, ['All Dates', 'Only Past Dates', 'Only Future Dates'], v => setS('dates', v), { ro }), { hint: 'Dates are shown in the format of the user\'s location.' });
      if (x.type === 'File Upload') h += fl('Maximum number of files', sel(x.maxF, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v => setS('maxF', +v), { ro }), { hint: 'Needs SAP Document Management Service. Up to 20 MB per file and 10 files per form.' });
      if (x.type === 'Dropdown' || x.type === 'Choice') {
        if (x.type === 'Dropdown') h += fl('Entries', `<div>${['Manual', 'Data Source'].map(m => `<ui5-radio-button name="ddSrc" text="${m === 'Manual' ? 'Enter manually' : 'Use data from an action'}" ${(x.src || 'Manual') === m ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(() => setS('src', m))}"></ui5-radio-button>`).join('')}</div>`);
        if (x.type === 'Dropdown' && x.src === 'Data Source') { const acts = (B().actions || []).filter(y => y.status === 'Published').flatMap(y => (y.acts || []).filter(ac => ac.method === 'GET').map(ac => [y.id + '|' + ac.id, `${ac.name} (${y.name})`]));
          h += fl('Action', sel(x.ds || '', [['', 'Select an action'], ...acts], v => { setS('ds', v); const y = (B().actions || []).find(z => z.id === v.split('|')[0]); if (y) PA.addDep(p, { name: y.name, version: y.pubV || y.version || '1.0.0', type: 'Actions', desc: y.desc }); }, { ro }), { hint: 'A GET action that returns a list. Its project becomes a dependency; the destination is chosen at deployment.' })
            + fl('Value Field', inp(x.dsVal || '', (v, rr) => set('dsVal', v, rr), { ro, ph: 'e.g. BusinessPartner' })) + fl('Text Field', inp(x.dsText || '', (v, rr) => set('dsText', v, rr), { ro, ph: 'e.g. BusinessPartnerFullName' }));
        } else h += `<h4>Options</h4>${(x.opts || []).map((o, i) => `<div class="pe-row"><ui5-input value="${esc(o)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { x.opts[i] = el.value; PA.dirty(p, a); })}" data-chg="${cb(() => render())}"></ui5-input>${ro ? '' : `<ui5-button design="Transparent" icon="delete" ${x.opts.length < 2 ? 'disabled' : ''} data-cb="${cb(() => { snap(a); x.opts.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('')}${ro ? '' : `<ui5-button icon="add" data-cb="${cb(() => { snap(a); x.opts.push(`Option ${x.opts.length + 1}`); done(p, a); })}">Add Option</ui5-button>`}`;
      }
      if (x.type === 'Table') h += `<h4>Columns</h4>${(x.cols || []).map((c, i) => `<div class="pe-row"><ui5-input value="${esc(c.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { c.name = el.value; PA.dirty(p, a); })}" data-chg="${cb(() => render())}"></ui5-input>${sel(c.type, ['Text', 'Number', 'Date', 'Checkbox', 'Dropdown'], v => { snap(a); c.type = v; done(p, a); }, { ro })}${ro ? '' : `<ui5-button design="Transparent" icon="delete" ${x.cols.length < 2 ? 'disabled' : ''} data-cb="${cb(() => { snap(a); x.cols.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('')}${ro ? '' : `<ui5-button icon="add" ${x.cols.length >= 20 ? 'disabled' : ''} data-cb="${cb(() => { snap(a); x.cols.push({ id: uid('c'), name: `Column ${x.cols.length + 1}`, type: 'Text' }); done(p, a); })}">Add table column</ui5-button>`}<div class="pe-hint">The participant adds rows at run time. Map the whole table to a list variable.</div>`;
      if (x.type === 'Text' || x.type === 'Text Area') { const RE = { None: '', Email: '^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$', 'Phone Number': '^\\+?[0-9 ()-]{6,20}$', URL: '^https?://\\S+$', 'Postal Code': '^[A-Za-z0-9 -]{3,10}$', Custom: x.re || '' };
        h += `<h4>Input Validation</h4>${fl('Validation', sel(x.valid || 'None', Object.keys(RE), v => { snap(a); x.valid = v; if (v !== 'Custom') x.re = RE[v]; done(p, a); }, { ro }))}${x.valid && x.valid !== 'None' ? fl('Regular Expression', inp(x.valid === 'Custom' ? x.re : RE[x.valid], (v, rr) => set('re', v, rr), { ro: ro || x.valid !== 'Custom', id: 'feRe' }), { hint: 'Copy a predefined expression and choose Custom to refine it.' }) + fl('Test the validation', `<ui5-input id="feReT" placeholder="Enter a test value" data-inp="${cb(el => { let ok = false; try { ok = new RegExp(x.valid === 'Custom' ? x.re : RE[x.valid]).test(el.value); } catch (e) { ok = false; } el.valueState = el.value ? (ok ? 'Positive' : 'Negative') : 'None'; })}"></ui5-input>`) + fl('Error Message', inp(x.reMsg || '', (v, rr) => set('reMsg', v, rr), { ro, ph: 'Shown when the value does not match' })) : ''}`; }
      h += fl('Description', `<ui5-textarea rows="2" ${ro ? 'readonly' : ''} value="${esc(x.desc || '')}" data-inp="${cb(el => set('desc', el.value))}" data-chg="${cb(() => render())}"></ui5-textarea>`, { hint: 'Shown as a question mark tooltip next to the label.' });
    }
    return `<div class="pe-sh"><span class="pa-ki purple xl">${(FT.find(t => t[0] === x.type) || ['', 'text'])[1].length < 3 ? `<b>${FT.find(t => t[0] === x.type)[1]}</b>` : `<ui5-icon name="${FT.find(t => t[0] === x.type)[1]}"></ui5-icon>`}</span><span class="pe-st">${esc(x.type)}</span><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { snap(a); a.fields = a.fields.filter(y => y !== x); done(p, a); })}"></ui5-button>`}<ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { U.fsel[a.id] = null; render(); })}"></ui5-button></div><div class="pe-sb">${h}</div>`;
  }
  PA.check.Form = PA.check['Approval Form'] = (p, a) => { const o = []; (a.fields || []).forEach(x => {
    if (!LAYOUT.includes(x.type) && !String(x.label || '').trim()) o.push({ where: x.type, msg: 'Label is required' });
    if ((x.type === 'Dropdown' && x.src !== 'Data Source' || x.type === 'Choice') && !(x.opts || []).filter(Boolean).length) o.push({ where: x.label, msg: 'Add at least one option' });
    if (x.type === 'Dropdown' && x.src === 'Data Source' && !x.ds) o.push({ where: x.label, msg: 'Select an action as data source' });
    if (x.type === 'Link' && !/^(https?:|mailto:)/.test(x.url || '')) o.push({ where: x.label, msg: 'Enter a link address of type HTTPS, HTTP or mailto' }); });
    const keys = (a.fields || []).filter(x => !LAYOUT.includes(x.type)).map(x => x.key); keys.forEach((k, i) => { if (keys.indexOf(k) !== i) o.push({ where: k, msg: 'The key is used by more than one field' }); });
    return o; };
  /* fill in a form for real (preview, and the start form of a deployed process) */
  PA.fillForm = (f, title, submit, onSubmit, buttons) => {
    const vals = {}; const { d, close } = dialogShell(title, 'wide'); const today = new Date().toISOString().slice(0, 10);
    const ctl = (x, i) => { const id = 'ff' + i; const ph = `${x.ro ? 'readonly' : ''}`;
      switch (x.type) {
        case 'Headline 1': return `<h2>${esc(x.text)}</h2>`; case 'Headline 2': return `<h3>${esc(x.text)}</h3>`; case 'Paragraph': return `<p>${esc(x.text)}</p>`;
        case 'Text': return `<ui5-input id="${id}" class="ff" data-i="${i}" ${ph} maxlength="${x.maxC || 256}" placeholder="Enter Text"></ui5-input>`;
        case 'Text Area': return `<ui5-textarea id="${id}" class="ff" data-i="${i}" ${ph} maxlength="${x.maxC || 1700}" show-exceeded-text rows="3" placeholder="Enter Text"></ui5-textarea>`;
        case 'Dropdown': { const opts = x.src === 'Data Source' ? ['10100001 Inlandskunde DE 1', '10100002 Domestic US Customer 1', '10100003 Customer FR 3'] : x.opts; return x.multi ? `<ui5-multi-combobox id="${id}" class="ff" data-i="${i}" ${ph}>${opts.map(o => `<ui5-mcb-item text="${esc(o)}"></ui5-mcb-item>`).join('')}</ui5-multi-combobox>` : `<ui5-select id="${id}" class="ff" data-i="${i}" ${x.ro ? 'disabled' : ''}><ui5-option value="">Select</ui5-option>${opts.map(o => `<ui5-option value="${esc(o)}">${esc(o)}</ui5-option>`).join('')}</ui5-select>`; }
        case 'Choice': return `<div class="fe-ch ${x.vert ? 'v' : ''}">${x.opts.map(o => `<ui5-radio-button name="${id}" class="ff" data-i="${i}" value="${esc(o)}" text="${esc(o)}" ${x.ro ? 'disabled' : ''}></ui5-radio-button>`).join('')}</div>`;
        case 'Checkbox': return `<ui5-checkbox id="${id}" class="ff" data-i="${i}" text="${esc(x.label)}" ${x.ro ? 'disabled' : ''}></ui5-checkbox>`;
        case 'Number': return `<ui5-input id="${id}" class="ff" data-i="${i}" type="Number" ${ph} placeholder="Enter a Value"></ui5-input>`;
        case 'Date': return `<ui5-date-picker id="${id}" class="ff" data-i="${i}" format-pattern="yyyy-MM-dd" ${x.dates === 'Only Past Dates' ? `max-date="${today}"` : x.dates === 'Only Future Dates' ? `min-date="${today}"` : ''} ${x.ro ? 'readonly' : ''}></ui5-date-picker>`;
        case 'File Upload': return `<ui5-file-uploader id="${id}" class="ff" data-i="${i}" ${x.maxF > 1 ? 'multiple' : ''}><ui5-button icon="upload">Browse…</ui5-button></ui5-file-uploader>`;
        case 'Table': return `<div class="fe-tbl">${x.cols.map(c => `<span>${esc(c.name)}</span>`).join('')}</div>${[0, 1].map(r => `<div class="fe-tbl fe-vals">${x.cols.map((c, ci) => `<ui5-input class="fft" data-i="${i}" data-r="${r}" data-c="${ci}" ${c.type === 'Number' ? 'type="Number"' : ''}></ui5-input>`).join('')}</div>`).join('')}`;
        case 'Link': return `<ui5-link href="${esc(x.url)}" target="_blank">${esc(x.ltext || x.url)}</ui5-link>`;
      } return ''; };
    const fields = f.fields || [];
    d.innerHTML = `<div class="ff-form">${fields.map((x, i) => `<div class="pe-f">${!LAYOUT.includes(x.type) && x.type !== 'Checkbox' ? `<ui5-label ${x.req ? 'required' : ''} show-colon>${esc(x.label)}</ui5-label>${x.desc ? `<div class="pe-hint">${esc(x.desc)}</div>` : ''}` : ''}${ctl(x, i)}<div class="sb-err ffe" data-i="${i}"></div></div>`).join('') || '<p class="muted">This form has no fields yet.</p>'}</div>
      <div slot="footer" class="dlg-foot">${(buttons || [{ id: 'submit', label: submit }]).map(b2 => `<ui5-button design="${b2.id === 'reject' ? 'Negative' : 'Emphasized'}" class="ffGo" data-o="${esc(b2.id)}">${esc(b2.label)}</ui5-button>`).join('')}<ui5-button design="Transparent" id="ffX">Cancel</ui5-button></div>`;
    $('#ffX', d).addEventListener('click', close);
    $$('.ffGo', d).forEach(btn => btn.addEventListener('click', () => {
      let ok = true; $$('.ffe', d).forEach(e => { e.textContent = ''; });
      fields.forEach((x, i) => { if (LAYOUT.includes(x.type) || x.type === 'Link') return; const el = $(`[data-i="${i}"].ff`, d); let v = '';
        if (x.type === 'Choice') { const r = $$(`ui5-radio-button[data-i="${i}"]`, d).find(y => y.checked); v = r ? r.value : ''; }
        else if (x.type === 'Checkbox') v = !!(el && el.checked);
        else if (x.type === 'Dropdown') v = x.multi ? [...el.querySelectorAll('ui5-mcb-item')].filter(y => y.selected).map(y => y.text).join(', ') : (el.selectedOption ? el.selectedOption.value : '');
        else if (x.type === 'File Upload') v = el && el.files ? [...el.files].map(y => y.name).join(', ') : '';
        else if (x.type === 'Table') v = [0, 1].map(r => Object.fromEntries(x.cols.map((c, ci) => [c.name, ($(`.fft[data-i="${i}"][data-r="${r}"][data-c="${ci}"]`, d) || {}).value || '']))).filter(row => Object.values(row).some(Boolean));
        else v = el ? el.value : '';
        const err = m => { ok = false; $(`.ffe[data-i="${i}"]`, d).textContent = m; };
        if (x.req && (v === '' || v === false || (Array.isArray(v) && !v.length))) return err(`${x.label} is required`);
        if ((x.type === 'Text' || x.type === 'Text Area') && v) { if (x.minC && v.length < +x.minC) return err(`Enter at least ${x.minC} characters`); if (x.valid && x.valid !== 'None' && x.re) { try { if (!new RegExp(x.re).test(v)) return err(x.reMsg || `Enter a valid ${x.valid === 'Custom' ? 'value' : x.valid.toLowerCase()}`); } catch (e) { /* bad custom expression */ } } }
        if (x.type === 'Number' && v !== '') { const n = +v; if (x.min !== '' && x.min != null && n < +x.min) return err(`Enter a value of at least ${x.min}`); if (x.max !== '' && x.max != null && n > +x.max) return err(`Enter a value of at most ${x.max}`); v = n; }
        if (x.type === 'File Upload' && v && v.split(', ').length > (x.maxF || 10)) return err(`At most ${x.maxF} files`);
        vals[x.label] = v; });
      if (!ok) return; close(); onSubmit(vals, btn.dataset.o);
    }));
  };

  /* ======================= decisions ======================= */
  const BASIC = ['String', 'Number', 'Boolean', 'Date', 'Date/Time'];
  const dts = p => p.artifacts.filter(x => x.kind === 'Data Type');
  const dtOfStep = (p, name) => { const m = /^Create (.+) variable$/.exec(name || ''); return m ? dts(p).find(d => d.name === m[1]) : null; };
  const vocab = (p, a) => { const v = []; const add = (par, io) => { const dt = dts(p).find(x => x.name === par.type); if (dt && !par.list) (dt.fields || []).forEach(f2 => v.push({ k: `${par.name}.${f2.name}`, t: f2.type, io })); else v.push({ k: par.name, t: par.type, io, list: par.list }); }; (a.inputs || []).forEach(x => add(x, 'in')); if (a.out) add(a.out, 'out'); return v; };
  PA.check.Decision = (p, a) => { const o = []; if (!a.out) o.push({ where: 'Inputs/Output', msg: 'Define the output parameter' }); if (!(a.inputs || []).length) o.push({ where: 'Inputs/Output', msg: 'Define at least one input parameter' }); if (!(a.rules || []).length) o.push({ where: 'Rules', msg: 'Add at least one rule' });
    (a.rules || []).forEach(r => { if (r.kind === 'Decision Table' && !r.rows.length) o.push({ where: r.name, msg: 'The decision table has no rows' }); if (r.kind === 'Text Rule' && !String(r.text.if || '').trim()) o.push({ where: r.name, msg: 'The If expression is empty' }); }); return o; };
  /* the rule engine: cell expressions like  > 1000 | 'Potsdam' | IN [1..10] | NOTIN (1..5] | != 'X' | 'A','B' | -  */
  const lit = s => { s = String(s).trim(); if (/^'.*'$/.test(s) || /^".*"$/.test(s)) return s.slice(1, -1); if (/^(true|false)$/i.test(s)) return /^true$/i.test(s); if (s !== '' && !isNaN(+s)) return +s; return s; };
  function cellMatch(val, expr, op) {
    let e = String(expr ?? '').trim(); if (e === '' || e === '-') return true;
    if (op && op !== 'Expression' && !/^(=|!=|>=|<=|>|<|IN|NOTIN)\b/i.test(e)) e = `${op} ${e}`;
    let m;
    // EXISTSIN['A','B'] and NOT EXISTSIN[...]: the value is one of the listed ones
    if ((m = e.match(/^(NOT\s*)?EXISTSIN\s*\[(.*)\]$/i))) { const hit = m[2].split(',').map(lit).some(x => String(x) === String(val)); return m[1] ? !hit : hit; }
    if ((m = e.match(/^(NOT\s*IN|NOTIN|IN)\s*([[(])\s*([^.]+?)\s*\.\.\s*(.+?)\s*([\])])$/i))) { const lo = +m[3], hi = +m[4]; const v = +val; const inR = (m[2] === '[' ? v >= lo : v > lo) && (m[5] === ']' ? v <= hi : v < hi); return /NOT/i.test(m[1]) ? !inR : inR; }
    if ((m = e.match(/^(>=|<=|!=|=|>|<)\s*(.+)$/))) { const r = lit(m[2]); const l = typeof r === 'number' ? +val : val; return { '=': l == r, '!=': l != r, '>': l > r, '<': l < r, '>=': l >= r, '<=': l <= r }[m[1]]; } // eslint-disable-line eqeqeq
    if (e.includes(',')) return e.split(',').map(lit).some(x => x == val); // eslint-disable-line eqeqeq
    return lit(e) == val; // eslint-disable-line eqeqeq
  }
  const getV = (ctx, k) => k.split('.').reduce((o, x) => (o == null ? o : o[x]), ctx);
  function textIf(ctx, expr) {
    const ors = String(expr).split(/\s+OR\s+/i);
    return ors.some(part => part.split(/\s+AND\s+/i).every(c => { const m = c.trim().match(/^([\w.]+)\s*(.*)$/); if (!m) return false; let rest = m[2].trim(); const v = getV(ctx, m[1]); if (/^is\s+empty$/i.test(rest)) return v == null || v === ''; if (/^exists$/i.test(rest)) return v != null; return cellMatch(v, rest); }));
  }
  PA.runDecision = (p, a, ctx) => {
    const out = a.out; const res = { [out.name]: out.list ? [] : null }; const trace = [];
    (a.rules || []).filter(r => r.active !== false).forEach(r => {
      if (r.kind === 'Decision Table') {
        const hits = r.rows.filter(row => r.conds.every((c, i) => cellMatch(getV(ctx, c.attr), row.c[i], c.op)));
        const use = r.hit === 'All Match' ? hits : hits.slice(0, 1);
        use.forEach(row => { const obj = {}; r.results.forEach((x, i) => { const key = x.attr.includes('.') ? x.attr.split('.').slice(1).join('.') : null; const v = lit(row.r[i]); if (key) obj[key] = v; else obj._v = v; }); const val = '_v' in obj ? obj._v : obj; if (out.list) res[out.name].push(val); else res[out.name] = typeof val === 'object' && res[out.name] && typeof res[out.name] === 'object' ? Object.assign(res[out.name], val) : val; trace.push(`${r.name}: row ${r.rows.indexOf(row) + 1} matched`); });
        if (!use.length) trace.push(`${r.name}: no row matched`);
      } else if (textIf(ctx, r.text.if)) { const obj = {}; r.text.then.forEach(t => { const key = t.attr.includes('.') ? t.attr.split('.').slice(1).join('.') : null; if (key) obj[key] = lit(t.val); else obj._v = lit(t.val); }); const val = '_v' in obj ? obj._v : obj; if (out.list) res[out.name].push(val); else res[out.name] = val; trace.push(`${r.name}: condition true`); } else trace.push(`${r.name}: condition false`);
    });
    return { res, trace };
  };
  PA.editors.Decision = (p, a, ro) => {
    a.inputs = a.inputs || []; a.rules = a.rules || [];
    const tab = U.dtab || 'General'; const rid = (U.drule || {})[a.id]; const rule = a.rules.find(r => r.id === rid);
    const diagram = `<div class="de-diag"><svg viewBox="0 0 640 ${Math.max(220, 70 * Math.max(a.inputs.length, a.rules.length) + 60)}" class="de-svg">
      ${a.inputs.map((x, i) => `<g class="de-n in" data-cb="${cb(() => { U.dtab = 'Inputs/Output'; render(); })}"><rect x="10" y="${30 + i * 70}" width="150" height="44" rx="8"/><text x="85" y="${57 + i * 70}">${esc(x.name.slice(0, 18))}</text><path d="M160 ${52 + i * 70} C220 ${52 + i * 70} 220 110 270 110" class="de-l"/></g>`).join('')}
      <g class="de-n dec" data-cb="${cb(() => { U.dtab = 'General'; render(); })}"><rect x="270" y="84" width="150" height="52" rx="8"/><text x="345" y="115">${esc(a.name.slice(0, 18))}</text></g>
      ${a.rules.map((r, i) => `<g class="de-n rule ${r.active === false ? 'off' : ''}" data-cb="${cb(() => { (U.drule = U.drule || {})[a.id] = r.id; U.dtab = 'Rules'; render(); })}"><rect x="270" y="${170 + i * 54}" width="150" height="38" rx="6"/><text x="345" y="${194 + i * 54}">${esc(r.name.slice(0, 18))}</text><path d="M345 ${170 + i * 54} L345 136" class="de-l"/></g>`).join('')}
      ${a.out ? `<g class="de-n out" data-cb="${cb(() => { U.dtab = 'Inputs/Output'; render(); })}"><path d="M420 110 L480 110" class="de-l"/><rect x="480" y="88" width="150" height="44" rx="22"/><text x="555" y="115">${esc(a.out.name.slice(0, 18))}</text></g>` : ''}</svg>
      <div class="pe-hint">Decision Diagram: inputs on the left, rules below the decision, the output on the right. Click a part to configure it.</div></div>`;
    const main = rule ? ruleEditor(p, a, rule, ro) : diagram;
    let side = '';
    if (tab === 'General') side = fl('Name', inp(a.name, (v, rr) => { if (!v.trim()) return; a.name = v; PA.dirty(p, a); if (rr) render(); }, { ro }), { req: true }) + fl('Identifier', `<ui5-input readonly value="${esc(a.ident)}"></ui5-input>`) + fl('Description', `<ui5-textarea rows="3" ${ro ? 'readonly' : ''} value="${esc(a.desc || '')}" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)
      + `<div class="pe-hint">A decision is a set of rules that turns its inputs into its output, for example who approves an order of a given amount. Rules run in the order of the Rules tab.</div>`;
    if (tab === 'Inputs/Output') side = `<h4>Input Parameters (${a.inputs.length})</h4>${a.inputs.map((x, i) => `<div class="pe-bitem"><b>${esc(x.name)}</b><span class="small muted">${esc(x.type)}${x.list ? ' list' : ''}</span><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="edit" data-cb="${cb(() => paramDlg(p, a, 'in', x))}"></ui5-button><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { snap(a); a.inputs.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('') || '<div class="pe-hint">No inputs yet.</div>'}
      ${ro ? '' : `<ui5-button id="deIn" icon="add" data-cb="${cb(() => paramDlg(p, a, 'in'))}">Create Input Parameter</ui5-button>`}
      <h4>Output Parameter</h4>${a.out ? `<div class="pe-bitem"><b>${esc(a.out.name)}</b><span class="small muted">${esc(a.out.type)}${a.out.list ? ' list' : ''}${a.out.same ? ' (same as input)' : ''}</span><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="edit" data-cb="${cb(() => paramDlg(p, a, 'out', a.out))}"></ui5-button><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { snap(a); a.out = null; done(p, a); })}"></ui5-button>`}</div>` : ro ? '' : `<ui5-button id="deOut" icon="add" data-cb="${cb(() => paramDlg(p, a, 'out'))}">Create Output Parameter</ui5-button>`}
      <div class="pe-hint">Types: Boolean, Date, Number, String, Date/Time, or a data type of this project. Select List for a collection; a list output lets a decision table use the All Match hit policy.</div>`;
    if (tab === 'Rules') { const list = cat => a.rules.filter(r => (r.cat || 'Orchestrated') === cat);
      const rrow = r => `<div class="pe-bitem ${r.id === rid ? 'on' : ''} ${r.active === false ? 'off' : ''}" data-cb="${cb((el, e) => { if (e.target.closest('ui5-button')) return; (U.drule = U.drule || {})[a.id] = r.id; render(); })}">${r.kind === 'Decision Table' ? '<ui5-icon name="table-view"></ui5-icon>' : '<ui5-icon name="text"></ui5-icon>'}<div><b>${esc(r.name)}</b><div class="small muted">${esc(r.kind)}${r.kind === 'Decision Table' ? ' · ' + esc(r.hit) : ''}${r.active === false ? ' · Deactivated' : ''}</div></div><span class="grow"></span>
        ${ro ? '' : `<ui5-button design="Transparent" icon="overflow" data-cb="${cb(el => showMenu(el, [{ label: 'Edit', fn: () => ruleWizard(p, a, r) }, { label: 'Duplicate', fn: () => { snap(a); const c = Object.assign(JSON.parse(JSON.stringify(r)), { id: uid('r'), name: r.name + '_copy' }); a.rules.splice(a.rules.indexOf(r) + 1, 0, c); done(p, a, 'Rule duplicated'); } }, { label: r.active === false ? 'Activate' : 'Deactivate', fn: () => { snap(a); r.active = r.active === false; done(p, a); } }, { label: 'Move Up', disabled: !a.rules.indexOf(r), fn: () => { snap(a); const i = a.rules.indexOf(r); a.rules.splice(i - 1, 0, a.rules.splice(i, 1)[0]); done(p, a); } }, { label: 'Delete', fn: () => confirmDlg('Delete Rule', `Delete rule <b>${esc(r.name)}</b>?`, () => { snap(a); a.rules = a.rules.filter(x => x !== r); done(p, a); }, 'Delete', true) }]))}"></ui5-button>`}</div>`;
      side = `${ro ? '' : `<ui5-button id="deRule" design="Emphasized" icon="add" ${!a.out || !a.inputs.length ? 'disabled' : ''} data-cb="${cb(() => ruleWizard(p, a))}">Create Rule</ui5-button>${!a.out || !a.inputs.length ? '<div class="pe-hint">Define inputs and the output first.</div>' : ''}`}<h4>Orchestrated Rules</h4>${list('Orchestrated').map(rrow).join('') || '<div class="pe-hint">None</div>'}<h4>Reusable Rules</h4>${list('Reusable').map(rrow).join('') || '<div class="pe-hint">Reusable rules can be called inside other rules.</div>'}`; }
    const mid = `<span class="pe-sep"></span><ui5-button id="deTest" design="Transparent" icon="media-play" ${!a.out ? 'disabled' : ''} data-cb="${cb(() => testDecision(p, a))}">Test</ui5-button>${rule ? `<ui5-button design="Transparent" icon="org-chart" data-cb="${cb(() => { U.drule[a.id] = null; render(); })}">Decision Diagram</ui5-button>` : ''}
      <ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Create an API Trigger', disabled: ro, fn: () => form({ title: 'Create an API Trigger', size: 'sm', intro: 'Execute this decision with an API call in a shared environment.', fields: [{ name: 'name', label: 'Name', req: true, value: a.name + ' API' }, { name: 'ident', label: 'Identifier', req: true, value: a.ident + 'Api' }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: 'Create', onSubmit: x => { a.apiTrigger = { name: x.name, ident: x.ident, desc: x.desc }; done(p, a, 'API trigger created. It is available after deployment.'); } }) },
        { label: 'Update Decision Table Result Behaviour', disabled: ro || a.newBeh, fn: () => confirmDlg('Update Decision Table Result Behaviour', 'With the new behaviour, the results of all rules are appended to a list output, one after the other. <b>Reverting to the old behaviour is not possible</b>; release a version first as a backup.', () => { a.newBeh = true; done(p, a, 'New result behaviour enabled'); }, 'Enable New Behaviour') },
        { label: 'Export Rule as CSV', disabled: !rule || rule.kind !== 'Decision Table', fn: () => exportCsv(rule) }]))}"></ui5-button>`;
    return PA.frame(p, a.id, toolbar(p, a, ro, mid) + `<div class="pe-main"><div class="de-canvas">${main}</div><div class="pe-side"><div class="pe-sh">${PA.kicon('Decision', 'xl')}<span class="pe-st">${esc(a.name)}</span></div><div class="pe-tabs">${['General', 'Inputs/Output', 'Rules'].map(t => `<span class="pe-tab ${t === tab ? 'on' : ''}" data-cb="${cb(() => { U.dtab = t; render(); })}">${t}</span>`).join('')}</div><div class="pe-sb">${side}</div></div></div>`, { cls: 'de' });
  };
  function paramDlg(p, a, io, x) {
    const types = [...BASIC, ...dts(p).map(d => d.name)];
    form({ title: io === 'in' ? (x ? 'Edit Input Parameter' : 'Create Input Parameter') : (x ? 'Edit Output Parameter' : 'Create Output Parameter'), size: 'sm', values: x ? { name: x.name, desc: x.desc, type: x.type, list: x.list, same: x.same } : { type: 'String' },
      fields: [...(io === 'out' && a.inputs.length ? [{ name: 'same', label: 'Same as Input', type: 'switch' }] : []),
        { name: 'name', label: 'Name', req: true, type: 'select', show: v => v.same, options: a.inputs.map(i => i.name) },
        { name: 'name', label: 'Name', req: true, show: v => !v.same, validate: v => dts(p).some(d => d.name === v) ? 'Use a name that is different from the data type names' : !/^[A-Za-z_][\w ]*$/.test(v) ? 'Use letters, digits, spaces and underscores' : io === 'in' && a.inputs.some(i => i !== x && i.name === v) ? 'This name exists' : '' },
        { name: 'desc', label: 'Description' }, { name: 'type', label: 'Type', type: 'select', placeholder: false, show: v => !v.same, options: types },
        { name: 'list', label: 'List', type: 'checkbox', show: v => !v.same, hint: io === 'out' ? 'Select List to model a decision table with All Match hit policy. Not possible with a basic type.' : 'A list input can be used in table cells, for example AVG(Employees, Age).' }],
      submit: x ? 'Save' : 'Create', onSubmit: v => {
        if (io === 'out' && v.list && BASIC.includes(v.type) && !v.same) return 'A list output needs a data type of this project, not a basic type';
        snap(a); const par = v.same ? Object.assign({}, a.inputs.find(i => i.name === v.name), { same: true, desc: v.desc }) : { name: v.name, desc: v.desc, type: v.type, list: !!v.list };
        if (io === 'in') { if (x) Object.assign(x, par); else a.inputs.push(Object.assign({ id: uid('i') }, par)); } else { a.out = par; const dt = dts(p).find(d => d.name === par.type); a.out.fields = dt ? (dt.fields || []).map(f2 => ({ name: f2.name, type: f2.type })) : null; }
        done(p, a);
      } });
  }
  function ruleWizard(p, a, r) {
    const voc = vocab(p, a); const inV = voc.filter(v => v.io === 'in' && !v.list); const outV = voc.filter(v => v.io === 'out');
    const v0 = r ? { kind: r.kind, name: r.name, desc: r.desc, hit: r.hit, cat: r.cat || 'Orchestrated', conds: r.conds ? r.conds.map(c => c.attr) : [], res: r.results ? r.results.map(c => c.attr) : outV.map(x => x.k) } : { kind: 'Decision Table', hit: a.out && a.out.list ? 'All Match' : 'First Match', cat: 'Orchestrated', conds: inV.slice(0, 2).map(x => x.k), res: outV.map(x => x.k) };
    form({ title: r ? 'Edit Rule' : 'Create Rule', size: 'wide', values: v0, steps: [
      { title: 'Rule Details', fields: [{ name: 'kind', label: 'Rule Type', type: 'radio', options: ['Decision Table', 'Text Rule'] }, { name: 'name', label: 'Rule Name', req: true, validate: x => a.rules.some(o => o !== r && o.name === x) ? 'A rule with this name exists' : '' }, { name: 'desc', label: 'Rule Description' },
        { name: 'hit', label: 'Hit Policy', type: 'select', placeholder: false, show: v => v.kind === 'Decision Table', options: ['First Match', 'All Match'], hint: 'First Match returns the first matching row; All Match returns every matching row (needs a list output).' }, { name: 'cat', label: 'Rule Category', type: 'select', placeholder: false, options: ['Orchestrated', 'Reusable'] }] },
      { title: 'Configure Conditions', skip: v => v.kind !== 'Decision Table', fields: [{ name: 'conds', label: 'Vocabulary: choose the condition columns', type: 'checks', req: true, options: inV.map(x => ({ v: x.k, l: `${x.k} (${x.t})` })) }] },
      { title: 'Configure Results', skip: v => v.kind !== 'Decision Table', fields: [{ name: 'res', label: 'Result Vocabulary', type: 'checks', req: true, options: outV.map(x => ({ v: x.k, l: `${x.k} (${x.t})` })) }] }],
      submit: r ? 'Save' : 'Create', onSubmit: v => {
        if (v.kind === 'Decision Table' && v.hit === 'All Match' && !(a.out && a.out.list)) return 'All Match needs an output parameter of type List. Edit the output first.';
        snap(a);
        const t = r || { id: uid('r'), rows: [], text: { if: '', then: outV.map(x => ({ attr: x.k, val: '' })) }, active: true };
        Object.assign(t, { kind: v.kind, name: v.name, desc: v.desc, hit: v.hit || 'First Match', cat: v.cat });
        if (v.kind === 'Decision Table') { const oldC = t.conds || []; const oldR = t.results || [];
          t.conds = v.conds.map(k => oldC.find(c => c.attr === k) || { attr: k, label: k.split('.').pop(), op: 'Expression' }); t.results = v.res.map(k => oldR.find(c => c.attr === k) || { attr: k, label: k.split('.').pop() });
          t.rows = t.rows.map(row => ({ id: row.id, c: t.conds.map(c => row.c[oldC.indexOf(c)] ?? ''), r: t.results.map(c => row.r[oldR.indexOf(c)] ?? '') }));
          if (!t.rows.length) t.rows.push({ id: uid('row'), c: t.conds.map(() => ''), r: t.results.map(() => '') }); }
        if (!r) a.rules.push(t); (U.drule = U.drule || {})[a.id] = t.id; U.dtab = 'Rules'; done(p, a, r ? 'Rule updated' : 'Rule created');
      } });
  }
  function ruleEditor(p, a, r, ro) {
    const hdr = `<div class="de-rh"><h3>${esc(r.name)}</h3><span class="pa-vtag">${esc(r.kind)}</span>${r.kind === 'Decision Table' ? `<span class="pa-vtag">${esc(r.hit)}</span>` : ''}${r.active === false ? '<span class="pa-vtag">Deactivated</span>' : ''}<span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="edit" data-cb="${cb(() => ruleWizard(p, a, r))}">Edit Rule</ui5-button>`}</div>${r.desc ? `<div class="pe-hint">${esc(r.desc)}</div>` : ''}`;
    if (r.kind === 'Text Rule') {
      const outV = vocab(p, a).filter(v => v.io === 'out');
      return hdr + `<div class="de-text"><div class="de-kw">If</div><ui5-textarea id="deIf" rows="3" class="mono" ${ro ? 'readonly' : ''} placeholder="e.g. Request.amount > 1000 AND Request.location = 'Potsdam'" value="${esc(r.text.if)}" data-inp="${cb(el => { r.text.if = el.value; PA.dirty(p, a); })}"></ui5-textarea>
        <div class="pe-hint">Vocabulary: ${vocab(p, a).filter(v => v.io === 'in').map(v => `<span class="mono">${esc(v.k)}</span>`).join(', ')}. Operators: = != &gt; &gt;= &lt; &lt;= IN [a..b] NOTIN (a..b), AND, OR, is empty, exists.</div>
        <div class="de-kw">Then</div>${r.text.then.map((t, i) => `<div class="pe-row"><ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => { t.attr = el.selectedOption.value; PA.dirty(p, a); })}">${outV.map(v => `<ui5-option ${t.attr === v.k ? 'selected' : ''}>${esc(v.k)}</ui5-option>`).join('')}</ui5-select><span>=</span><ui5-input class="mono" value="${esc(t.val)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { t.val = el.value; PA.dirty(p, a); })}"></ui5-input>${ro ? '' : `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { snap(a); r.text.then.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('')}
        ${ro ? '' : `<ui5-button icon="add" data-cb="${cb(() => { snap(a); r.text.then.push({ attr: (outV[0] || {}).k, val: '' }); done(p, a); })}">Add Result</ui5-button>`}</div>`;
    }
    const cols = `${r.conds.map(c => `<th class="de-c">${esc(c.label)}<div class="small">${ro ? esc(c.op) : `<select class="de-op" data-cb="0" data-chg="${cb(el => { snap(a); c.op = el.value; done(p, a); })}">${['Expression', '=', '!=', '>', '>=', '<', '<=', 'IN', 'NOTIN'].map(o => `<option ${c.op === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`}</div></th>`).join('')}${r.results.map(c => `<th class="de-r">${esc(c.label)}</th>`).join('')}`;
    const rows = r.rows.map((row, ri) => `<tr><td class="de-n">${ri + 1}</td>${row.c.map((v, ci) => `<td><input class="de-cell" ${ro ? 'readonly' : ''} value="${esc(v)}" placeholder="-" data-inp="${cb(el => { row.c[ci] = el.value; PA.dirty(p, a); })}"></td>`).join('')}${row.r.map((v, ci) => `<td class="de-rv"><input class="de-cell" ${ro ? 'readonly' : ''} value="${esc(v)}" data-inp="${cb(el => { row.r[ci] = el.value; PA.dirty(p, a); })}"></td>`).join('')}
      <td>${ro ? '' : `<ui5-button design="Transparent" icon="overflow" data-cb="${cb(el => showMenu(el, [{ label: 'Insert Row Above', fn: () => { snap(a); r.rows.splice(ri, 0, { id: uid('row'), c: r.conds.map(() => ''), r: r.results.map(() => '') }); done(p, a); } }, { label: 'Insert Row Below', fn: () => { snap(a); r.rows.splice(ri + 1, 0, { id: uid('row'), c: r.conds.map(() => ''), r: r.results.map(() => '') }); done(p, a); } }, { label: 'Copy Row', fn: () => { snap(a); r.rows.splice(ri + 1, 0, Object.assign(JSON.parse(JSON.stringify(row)), { id: uid('row') })); done(p, a); } }, { label: 'Delete Row', fn: () => { snap(a); r.rows.splice(ri, 1); done(p, a); } }]))}"></ui5-button>`}</td></tr>`).join('');
    return hdr + `<div class="de-tablewrap"><table class="de-table"><thead><tr><th></th>${cols}<th></th></tr><tr class="de-grp"><th></th><th colspan="${r.conds.length}">If</th><th colspan="${r.results.length}">Then</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      ${ro ? '' : `<div class="pe-row"><ui5-button id="deAddRow" icon="add" data-cb="${cb(() => { snap(a); r.rows.push({ id: uid('row'), c: r.conds.map(() => ''), r: r.results.map(() => '') }); done(p, a); })}">Add Row</ui5-button><ui5-button icon="upload" data-cb="${cb(() => importCsv(p, a, r))}">Import</ui5-button><ui5-button icon="download" data-cb="${cb(() => exportCsv(r))}">Export</ui5-button></div>`}
      <div class="pe-hint">Cell examples: <span class="mono">&gt; 1000</span>, <span class="mono">'Potsdam'</span>, <span class="mono">IN [1..10]</span>, <span class="mono">NOTIN (1..10]</span>, <span class="mono">'A','B'</span>; an empty cell or <span class="mono">-</span> matches anything. Text results in quotes, numbers without.</div>`;
  }
  function exportCsv(r) { const q = v => `"${String(v).replace(/"/g, '""')}"`; const csv = [[...r.conds.map(c => c.label), ...r.results.map(c => c.label)].map(q).join(','), ...r.rows.map(row => [...row.c, ...row.r].map(q).join(','))].join('\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); el.download = `${r.name}.csv`; el.click(); toast('Rule exported'); }
  function importCsv(p, a, r) {
    form({ title: 'Import Decision Table', size: 'sm', intro: 'Choose a CSV file with the same columns as the table (first row is the header). Rows replace the existing rows.', fields: [{ name: 'file', label: 'File', type: 'file', req: true, accept: '.csv' }], submit: 'Import',
      onSubmit: v => { const lines = String(v.file).split(/\r?\n/).filter(Boolean); const parse = l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(x => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, r.conds.length + r.results.length);
        const head = parse(lines[0]); if (head.length !== r.conds.length + r.results.length) return `The file has ${head.length} columns; the table has ${r.conds.length + r.results.length}`;
        snap(a); r.rows = lines.slice(1).map(l => { const c = parse(l); return { id: uid('row'), c: c.slice(0, r.conds.length), r: c.slice(r.conds.length) }; }); done(p, a, `${r.rows.length} rows imported`); } });
  }
  function testDecision(p, a) {
    const voc = vocab(p, a).filter(v => v.io === 'in' && !v.list);
    form({ title: `Test: ${a.name}`, size: 'wide', intro: 'Enter values for the inputs and run the decision. Nothing is saved.', fields: voc.map(v => ({ name: v.k, label: `${v.k} (${v.t})`, type: v.t === 'Boolean' ? 'checkbox' : v.t === 'Number' ? 'number' : 'text' })), submit: 'Test',
      onSubmit: vals => { const ctx = {}; voc.forEach(v => { const parts = v.k.split('.'); let o = ctx; parts.slice(0, -1).forEach(k2 => { o = o[k2] = o[k2] || {}; }); o[parts.at(-1)] = v.t === 'Number' ? +vals[v.k] : vals[v.k]; });
        const { res, trace } = PA.runDecision(p, a, ctx); setTimeout(() => infoDlg('Test Result', `<ui5-label>Input</ui5-label><pre class="pe-code">${esc(JSON.stringify(ctx, null, 2))}</pre><ui5-label>Result</ui5-label><pre class="pe-code" id="deRes">${esc(JSON.stringify(res, null, 2))}</pre><ui5-label>Trace</ui5-label><ul>${trace.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, 'wide'), 50); } });
  }

  /* ======================= data types ======================= */
  const DT_TYPES = ['String', 'Number', 'Boolean', 'Date', 'DateTime', 'Time', 'Password', 'Object'];
  const walkF = (l, fn, d = 0, par = null) => (l || []).forEach(f => { fn(f, d, par); walkF(f.children, fn, d + 1, f); });
  PA.check['Data Type'] = (p, a) => { const o = []; if (!(a.fields || []).length) o.push({ where: 'Fields', msg: 'Add at least one field' }); walkF(a.fields, (f, d, par) => { if (!String(f.name || '').trim()) o.push({ where: 'Field', msg: 'Name is required' }); const sib = par ? par.children : a.fields; if (sib.filter(x => x.name === f.name).length > 1) o.push({ where: f.name, msg: 'Field names must be unique on the same level' }); }); return o; };
  PA.editors['Data Type'] = (p, a, ro) => {
    a.fields = a.fields || []; const sid = (U.dsel || {})[a.id]; let cur = null; let parent = null; walkF(a.fields, (f, d, par) => { if (f.id === sid) { cur = f; parent = par; } });
    const types = [...DT_TYPES, ...dts(p).filter(x => x.id !== a.id).map(x => x.name)];
    const add = child => { snap(a); const n = { id: uid('f'), name: child ? 'child' : 'newField', type: 'String', list: false, desc: '', children: [] }; if (child && cur) { cur.children = cur.children || []; cur.children.push(n); cur.type = 'Object'; } else (parent ? parent.children : a.fields).push(n); (U.dsel = U.dsel || {})[a.id] = n.id; done(p, a); };
    let rows = ''; walkF(a.fields, (f, d) => { rows += `<div class="dt-row ${f.id === sid ? 'on' : ''}" data-cb="${cb(() => { (U.dsel = U.dsel || {})[a.id] = f.id; render(); })}"><span style="padding-left:${d * 1.5}rem">${(f.children || []).length ? '<ui5-icon name="slim-arrow-down"></ui5-icon>' : '<span class="dt-sp"></span>'}<b>${esc(f.name)}</b></span><span>${esc(f.type)}${f.list ? ' <span class="pa-vtag">List</span>' : ''}</span><span class="small muted">${esc(f.desc || '')}</span></div>`; });
    const mid = `<span class="pe-sep"></span><ui5-button id="dtNew" design="Transparent" ${ro ? 'disabled' : ''} data-cb="${cb(() => add(false))}">New Field</ui5-button><ui5-button id="dtChild" design="Transparent" ${ro || !cur ? 'disabled' : ''} data-cb="${cb(() => add(true))}">New Child</ui5-button><span class="pe-sep"></span><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${ro || !cur ? 'disabled' : ''} data-cb="${cb(() => { snap(a); const l = parent ? parent.children : a.fields; l.splice(l.indexOf(cur), 1); U.dsel[a.id] = null; done(p, a); })}"></ui5-button>`;
    let side;
    if (cur) { const set = (k, v, rr) => { cur[k] = v; PA.dirty(p, a); if (rr) render(); }; const c = cur.cons = cur.cons || {};
      side = `<div class="pe-sh"><span class="pa-ki teal xl"><ui5-icon name="syntax"></ui5-icon></span><span class="pe-st">Field Properties</span></div><div class="pe-sb">${fl('Name', inp(cur.name, (v, rr) => set('name', v, rr), { ro, id: 'dtName' }), { req: true })}
        ${fl('Type', sel(cur.type, types, v => { snap(a); cur.type = v; if (v !== 'Object') cur.children = []; done(p, a); }, { ro, id: 'dtType' }), { hint: (cur.children || []).length ? 'A field with children is of type object.' : '' })}${chk('List', cur.list, v => { snap(a); cur.list = v; done(p, a); }, ro)}
        ${fl('Description', inp(cur.desc, (v, rr) => set('desc', v, rr), { ro }))}<h4>Constraints</h4>
        ${cur.type === 'String' ? `<div class="pe-row">${fl('Minimum Length', inp(c.minL || '', (v, rr) => { c.minL = v; PA.dirty(p, a); if (rr) render(); }, { ro, type: 'Number' }))}${fl('Maximum Length', inp(c.maxL || '', (v, rr) => { c.maxL = v; PA.dirty(p, a); if (rr) render(); }, { ro, type: 'Number' }))}</div>${fl('Pattern', inp(c.pattern || '', (v, rr) => { c.pattern = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'Regular expression, e.g. ^[A-Z]{2}[0-9]{4}$' }))}${fl('Allowed Values', inp(c.enum || '', (v, rr) => { c.enum = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'Comma separated, e.g. LOW,MEDIUM,HIGH' }))}`
          : cur.type === 'Number' ? `<div class="pe-row">${fl('Minimum', inp(c.min || '', (v, rr) => { c.min = v; PA.dirty(p, a); if (rr) render(); }, { ro, type: 'Number' }))}${fl('Maximum', inp(c.max || '', (v, rr) => { c.max = v; PA.dirty(p, a); if (rr) render(); }, { ro, type: 'Number' }))}</div>` : '<div class="pe-hint">No constraints for this type.</div>'}
        ${chk('Required', c.req, v => { snap(a); c.req = v; done(p, a); }, ro)}</div>`; }
    else side = `<div class="pe-sh">${PA.kicon('Data Type', 'xl')}<span class="pe-st">${esc(a.name)}</span></div><div class="pe-sb">${fl('Identifier', `<ui5-input readonly value="${esc(a.ident)}"></ui5-input>`)}${fl('Description', `<ui5-textarea rows="2" ${ro ? 'readonly' : ''} value="${esc(a.desc || '')}" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)}
      <div class="pe-row"><ui5-switch ${a.strict ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { snap(a); a.strict = el.checked; done(p, a); })}"></ui5-switch><ui5-label>Strict data type</ui5-label></div><div class="pe-hint">A strict data type rejects values with fields that are not defined here and checks the constraints at run time.</div>
      <div class="pe-hint">Use data types for process variables, decision inputs and outputs, and automation parameters. Simple types are String, Number and Boolean; Object fields have children.</div></div>`;
    return PA.frame(p, a.id, toolbar(p, a, ro, mid) + `<div class="pe-main"><div class="dt-canvas"><div class="dt-head"><span>Name</span><span>Type</span><span>Description</span></div>${rows || `<div class="pa-empty">${illus('NoEntries', 'No fields yet', 'Choose New Field to add the first field.', '', 'Spot')}</div>`}</div><div class="pe-side">${side}</div></div>`, { cls: 'dt' });
  };

  /* ======================= notification templates ======================= */
  const TVARS = ['Task Subject', 'Task Description', 'Task Priority', 'Task Due Date', 'Task Link', 'Recipient Name', 'Process Name', 'Process Started By'];
  PA.tplVars = t => [...new Set(Object.values(t.ch || {}).flatMap(c => (String(c.subject) + ' ' + String(c.body)).match(/\{\{([^}]+)\}\}/g) || []).map(x => x.slice(2, -2)).filter(x => !TVARS.includes(x)))];
  PA.check['Notification Template'] = (p, a) => { const c = (a.ch || {}).Email || {}; const o = []; if (!String(c.subject || '').trim()) o.push({ where: 'Email', msg: 'Subject is required' }); if (!String(c.body || '').trim()) o.push({ where: 'Email', msg: 'Body is required' }); return o; };
  PA.editors['Notification Template'] = (p, a, ro) => {
    a.ch = a.ch || { Email: { subject: '{{Task Subject}}', body: 'Hello {{Recipient Name}},\n\nyou have a new task: {{Task Subject}}.\nPriority: {{Task Priority}}. Due: {{Task Due Date}}.\n\nOpen it: {{Task Link}}' }, 'In-App': { subject: '{{Task Subject}}', body: 'New task: {{Task Subject}}' }, Mobile: { subject: 'New task', body: '{{Task Subject}}' } };
    const tab = U.ntab || 'Email'; const c = a.ch[tab];
    const sample = { 'Task Subject': 'Approve sales order 4500017123', 'Task Description': 'Please approve or reject the order.', 'Task Priority': 'High', 'Task Due Date': 'Dec 15, 2026', 'Task Link': 'https://build-dev.example.cloud/inbox/#/task/123', 'Recipient Name': S.me.name || 'Learner', 'Process Name': 'Sales Order Approval', 'Process Started By': ME() };
    const fill = s => esc(String(s || '')).replace(/\{\{([^}]+)\}\}/g, (m, k) => `<span class="nt-v">${esc(sample[k] || '[' + k + ']')}</span>`).replace(/\n/g, '<br>');
    const ins = (k, which) => { snap(a); c[which] = (c[which] || '') + `{{${k}}}`; done(p, a); };
    const side = `<div class="pe-sh">${PA.kicon('Notification Template', 'xl')}<span class="pe-st">${esc(a.name)}</span></div><div class="pe-sb">${fl('Associated Event', sel(a.evt || 'None', ['None', 'Task Created', 'Task Updated', 'Task Completed', 'Task Due Date Approaching', 'Task Overdue'], v => { snap(a); a.evt = v; done(p, a); }, { ro }))}
      ${fl('Description', `<ui5-textarea rows="2" ${ro ? 'readonly' : ''} value="${esc(a.desc || '')}" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)}<h4>Template Preview</h4><div class="nt-prev"><b>${fill(c.subject)}</b><div>${fill(c.body)}</div></div>
      <div class="pe-hint">Use the template in a Notification step, or as the notification of a form or approval step. Variables other than the task variables are mapped in the step.</div></div>`;
    const main = `<div class="pe-tabs">${['Email', 'In-App', 'Mobile'].map(t => `<span class="pe-tab ${t === tab ? 'on' : ''}" data-cb="${cb(() => { U.ntab = t; render(); })}">${t}</span>`).join('')}</div><div class="nt-ed">
      ${fl('Subject', `<div class="pe-row">${inp(c.subject, (v, rr) => { c.subject = v; PA.dirty(p, a); if (rr) render(); }, { ro, id: 'ntSubj' })}${ro ? '' : `<ui5-button icon="add" data-cb="${cb(el => showMenu(el, TVARS.map(k => ({ label: k, fn: () => ins(k, 'subject') }))))}">Insert Variable</ui5-button>`}</div>`, { req: tab === 'Email' })}
      ${fl('Body', `<ui5-textarea id="ntBody" rows="10" ${ro ? 'readonly' : ''} value="${esc(c.body)}" data-inp="${cb(el => { c.body = el.value; PA.dirty(p, a); })}" data-chg="${cb(() => render())}"></ui5-textarea>${ro ? '' : `<div class="pe-row"><ui5-button icon="add" data-cb="${cb(el => showMenu(el, TVARS.map(k => ({ label: k, fn: () => ins(k, 'body') }))))}">Insert Variable</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => form({ title: 'Custom Variable', size: 'sm', fields: [{ name: 'n', label: 'Variable name', req: true, validate: v => /^[\w ]+$/.test(v) ? '' : 'Letters, digits and spaces only' }], submit: 'Insert', onSubmit: v => ins(v.n, 'body') }))}">Custom Variable</ui5-button></div>`}`, { req: tab === 'Email' })}</div>`;
    return PA.frame(p, a.id, toolbar(p, a, ro) + `<div class="pe-main"><div class="nt-canvas">${main}</div><div class="pe-side">${side}</div></div>`, { cls: 'nt' });
  };

  /* ======================= automations ======================= */
  const CTRLS = [['Condition', 'split', 'If / Else if / Else'], ['For Each', 'refresh', 'Repeat for every item of a list'], ['Forever', 'synchronize', 'Repeat until Exit Loop'], ['Exit Loop', 'log', 'Leave the current loop'], ['Try Catch', 'shield', 'Handle errors of the steps inside'], ['Group', 'group-2', 'Group steps to keep the flow tidy'], ['Custom Script', 'source-code', 'JavaScript on the automation data'], ['Throw Error', 'error', 'Stop with a business error']];
  const PARAMS = { 'Log Message': ['message'], 'Wait': ['duration (ms)'], 'Call Web Service': ['url', 'method', 'body'], 'Call Web Service with Destination': ['destination', 'path', 'method'], 'API Access Token': ['destination'], 'Activate Screen': ['screen'], 'Execute Command': ['command'], 'Start Web Page': ['url', 'browser'], 'Get Local Agent Variable': ['name'], 'Get Local Agent Credential': ['name'] };
  const sdkActs = p => { const core = { name: 'Core SDK', activities: Object.keys(PARAMS).filter(k => !(PA.AU_SDK_OF || {})[k]) }; const extra = (B().sdks || []).filter(s => p.deps.sdk.some(d => d.name === s.name)); return [core, ...extra]; };
  // other files add activities: PA.AU_PARAMS (inputs), PA.AU_REQ (required inputs), PA.AU_OUT (default output variable), PA.AU_RUN (what a test run does)
  PA.AU_PARAMS = PARAMS; PA.AU_REQ = {}; PA.AU_OUT = {}; PA.AU_RUN = {}; PA.AU_SDK_OF = {};
  PA.check.Automation = (p, a) => { const o = []; (a.steps || []).forEach(s => (s.req || []).forEach(k => { if (!String((s.params || {})[k] || '').trim()) o.push({ where: s.name, msg: `Input "${k}" is required` }); })); return o; };
  PA.editors.Automation = (p, a, ro) => {
    a.steps = a.steps || []; a.io = a.io || { in: [], out: [] }; a.trigs = a.trigs || [];
    const tab = U.autab || 'Tools'; const sid = (U.ausel || {})[a.id]; const cur = a.steps.find(s => s.id === sid); const view = U.auview || 'Main';
    const addStep = (name, kind, icon) => { snap(a); const dt = dtOfStep(p, name); const keys = dt ? (dt.fields || []).map(f => f.name) : (PARAMS[name] || (kind === 'activity' ? ['input'] : []));
      const params = Object.fromEntries(keys.map(k => [k, ''])); const s = { id: uid('as'), name, kind, icon, params, req: PA.AU_REQ[name] || (PARAMS[name] ? PARAMS[name].slice(0, 1) : []), out: PA.AU_OUT[name] || (dt ? PA.identOf(dt.name) : ''), err: view === 'Error' }; a.steps.push(s); (U.ausel = U.ausel || {})[a.id] = s.id; done(p, a); };
    const list = a.steps.filter(s => !!s.err === (view === 'Error'));
    const flowH = `<div class="au-flow"><div class="au-trig"><ui5-icon name="slim-arrow-right"></ui5-icon>Trigger(s)${a.trigs.length ? ` <span class="small muted">(${a.trigs.length})</span>` : ''}<span class="grow"></span>${ro ? '' : `<ui5-button design="Emphasized" icon="add" tooltip="Add Trigger" data-cb="${cb(el => showMenu(el, [{ label: 'API Trigger', fn: () => { a.trigs.push({ kind: 'API', at: Date.now() }); done(p, a, 'API trigger added. It is created in the environment after deployment.'); } }, { label: 'Scheduled Trigger', fn: () => { a.trigs.push({ kind: 'Scheduled', at: Date.now() }); done(p, a, 'Scheduled trigger added. Configure the schedule in Control Tower after deployment.'); } }, { label: 'Attended (Automation Launcher)', fn: () => { a.trigs.push({ kind: 'Attended', at: Date.now() }); done(p, a, 'The automation can be started by users from the Desktop Agent'); } }]))}"></ui5-button>`}</div>
      <div class="au-line"></div><div class="au-se start">Start</div><div class="au-line"></div>
      ${list.length ? list.map(s => `<div class="au-step ${s.id === sid ? 'sel' : ''}" data-cb="${cb(() => { (U.ausel = U.ausel || {})[a.id] = s.id; render(); })}"><span class="pa-ki ${s.kind === 'control' ? 'grey' : 'yellow'} md"><ui5-icon name="${s.icon || 'activities'}"></ui5-icon></span><span>${esc(s.label || s.name)}</span>${(s.req || []).some(k => !String(s.params[k] || '').trim()) ? '<ui5-icon class="pe-nerr" name="error"></ui5-icon>' : ''}</div><div class="au-line"></div>`).join('')
        : `<div class="au-info"><ui5-icon name="hint"></ui5-icon>Start building your automation by dragging activities from the panel to the flow.</div><div class="au-line"></div>`}
      <div class="au-se end ${sid === '__end' ? 'sel' : ''}" id="auEnd" data-cb="${cb(() => { (U.ausel = U.ausel || {})[a.id] = '__end'; render(); })}">End</div></div>`;
    const tools = () => { const q = (U.auq || '').toLowerCase(); const grp = (name, items) => { const open = (U.auopen = U.auopen || { Activities: true })[name]; const its = items.filter(i => !q || i[0].toLowerCase().includes(q)); return `<div class="au-grp"><div class="au-gh" data-cb="${cb(() => { U.auopen[name] = !open; render(); })}"><ui5-icon name="${open || q ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon>${esc(name)} <span class="small muted">(${its.length})</span></div>${open || q ? its.map(([n, icon, d, kind]) => `<div class="au-tool" draggable="false" title="${esc(d || '')}" ${ro ? '' : `data-cb="${cb(() => addStep(n, kind || 'activity', icon))}"`}><ui5-icon name="${icon}"></ui5-icon>${esc(n)}</div>`).join('') : ''}</div>`; };
      return `<ui5-input id="auQ" class="pa-wide" placeholder="Search..." value="${esc(U.auq || '')}" data-chg="${cb(el => { U.auq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        ${grp('Automations', p.artifacts.filter(x => x.kind === 'Automation' && x.id !== a.id).map(x => [x.name, 'action-settings', 'Run this automation as a sub-automation', 'activity']))}
        ${grp('Activities', sdkActs(p).flatMap(s => s.activities.map(n => [n, 'activities', s.name, 'activity'])))}
        ${grp('Processes', p.artifacts.filter(x => x.kind === 'Process').map(x => ['Start process ' + x.name, 'process', 'Start the process with an API call', 'activity']))}
        ${grp('Data', [['Set Variable', 'edit', 'Give a variable a value', 'control'], ...dts(p).map(x => ['Create ' + x.name + ' variable', 'syntax', 'A variable of this data type', 'control'])])}
        ${grp('Controls', CTRLS.map(([n, i, d]) => [n, i, d, 'control']))}
        <div class="pe-hint">Add more activities with an SDK dependency (project settings, Dependencies, SDK).</div>`; };
    let side = '';
    if (sid === '__end') { a.endMap = a.endMap || {};
      side = `<div class="pe-sh"><span class="pe-st big">End</span><span class="grow"></span><ui5-button design="Transparent" icon="decline" data-cb="${cb(() => { U.ausel[a.id] = null; render(); })}"></ui5-button></div><div class="pe-sb"><h4>Output Parameters</h4>${a.io.out.map(o => fl(`${o.name} (${o.type})`, inp(a.endMap[o.name] || '', (v, rr) => { a.endMap[o.name] = v; PA.dirty(p, a); if (rr) render(); }, { ro, id: 'auEnd_' + PA.identOf(o.name), ph: 'Variable, e.g. myInvoiceData' }))).join('') || '<div class="pe-hint">The automation has no output parameters. Add them in Automation Details › Input/Output.</div>'}
        <div class="pe-hint">Variables you can pass: ${[...a.io.in.map(i => i.name), ...a.steps.filter(s => s.out).map(s => s.out)].map(x => `<span class="mono">${esc(x)}</span>`).join(', ') || 'none yet'}.</div></div>`; }
    else if (cur) side = `<div class="pe-sh"><span class="pa-ki ${cur.kind === 'control' ? 'grey' : 'yellow'} xl"><ui5-icon name="${cur.icon || 'activities'}"></ui5-icon></span><span class="pe-st">${esc(cur.name)}</span><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { snap(a); a.steps = a.steps.filter(x => x !== cur); U.ausel[a.id] = null; done(p, a); })}"></ui5-button>`}<ui5-button design="Transparent" icon="decline" data-cb="${cb(() => { U.ausel[a.id] = null; render(); })}"></ui5-button></div><div class="pe-sb">
      ${PA.auSide && PA.auSide[cur.name] ? PA.auSide[cur.name](p, a, cur, ro) : ''}${dtOfStep(p, cur.name) ? `<div class="pe-hint">Value: <b>Create Custom Data</b>. Map each field to a value or a variable, for example <span class="mono">extractedData.documentNumber</span>.</div>` : ''}${fl('Step Label', inp(cur.label || cur.name, (v, rr) => { cur.label = v; PA.dirty(p, a); if (rr) render(); }, { ro }))}<h4>Input Parameters</h4>${Object.keys(cur.params).map(k => fl(k, inp(cur.params[k], (v, rr) => { cur.params[k] = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'Value or expression, e.g. Step1.output' }), { req: (cur.req || []).includes(k) })).join('') || '<div class="pe-hint">No inputs.</div>'}
      <h4>Output Parameters</h4>${fl('Variable', inp(cur.out || '', (v, rr) => { cur.out = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'e.g. ' + PA.identOf(cur.name) + 'Result' }))}
      ${ro ? '' : `<div class="pe-row"><ui5-button icon="navigation-up-arrow" data-cb="${cb(() => { snap(a); const i = a.steps.indexOf(cur); if (i > 0) a.steps.splice(i - 1, 0, a.steps.splice(i, 1)[0]); done(p, a); })}">Move Up</ui5-button><ui5-button icon="navigation-down-arrow" data-cb="${cb(() => { snap(a); const i = a.steps.indexOf(cur); if (i < a.steps.length - 1) a.steps.splice(i + 1, 0, a.steps.splice(i, 1)[0]); done(p, a); })}">Move Down</ui5-button></div>`}</div>`;
    else {
      const io = k => `<h4>${k === 'in' ? 'Input Parameters' : 'Output Parameters'}</h4>${a.io[k].map((x, i) => `<div class="pe-row"><ui5-input value="${esc(x.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { x.name = el.value; PA.dirty(p, a); })}"></ui5-input>${sel(x.type, ['String', 'Number', 'Boolean', 'Date', ...dts(p).map(d => d.name)], v => { snap(a); x.type = v; done(p, a); }, { ro })}${k === 'in' ? `<ui5-checkbox text="Required" ${x.req ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { x.req = el.checked; PA.dirty(p, a); })}"></ui5-checkbox>` : ''}${ro ? '' : `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { snap(a); a.io[k].splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('') || '<div class="pe-hint">None</div>'}${ro ? '' : `<ui5-button icon="add" data-cb="${cb(() => { snap(a); a.io[k].push({ name: k === 'in' ? 'input' + (a.io.in.length + 1) : 'output' + (a.io.out.length + 1), type: 'String', req: false }); done(p, a); })}">Add ${k === 'in' ? 'Input' : 'Output'}</ui5-button>`}`;
      const body = tab === 'Tools' ? tools() : tab === 'Input/Output' ? io('in') + io('out') + '<div class="pe-hint">Inputs are mapped in the process step that runs the automation; outputs become process content.</div>'
        : fl('Name', inp(a.name, (v, rr) => { if (!v.trim()) return; a.name = v; PA.dirty(p, a); if (rr) render(); }, { ro }), { req: true }) + fl('Identifier', `<ui5-input readonly value="${esc(a.ident)}"></ui5-input>`) + fl('Description', `<ui5-textarea rows="2" ${ro ? 'readonly' : ''} value="${esc(a.desc || '')}" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)
          + chk('Can only be started from another automation', a.subOnly, v => { snap(a); a.subOnly = v; done(p, a); }, ro) + `<div class="pe-hint">Minimal agent version of the project: ${esc((p.agent || {}).ver || '3.28')}. Change it in the project settings.</div>`;
      side = `<div class="pe-sh"><span class="pe-st big">Automation Details</span></div><div class="pe-tabs">${['Tools', 'Input/Output', 'Info'].map(t => `<span class="pe-tab ${t === tab ? 'on' : ''}" data-cb="${cb(() => { U.autab = t; render(); })}">${t}</span>`).join('')}</div><div class="pe-sb">${body}</div>`;
    }
    const mid = `<ui5-button design="Transparent" icon="stethoscope" tooltip="Debug" data-cb="${cb(() => testAuto(p, a, true))}"></ui5-button><ui5-button id="auTest" design="Transparent" icon="media-play" tooltip="Test" data-cb="${cb(() => testAuto(p, a))}"></ui5-button><span class="pe-sep"></span>`;
    const tl = (U.autest || {})[a.id];
    return PA.frame(p, a.id, toolbar(p, a, ro, '') .replace('<div class="pe-tool">', `<div class="pe-tool">${mid}`) + `<div class="pe-main"><div class="au-canvas"><div class="au-seg">${['Main', 'Error'].map(v => `<span class="${v === view ? 'on' : ''}" data-cb="${cb(() => { U.auview = v; render(); })}">${v}</span>`).join('')}</div>${flowH}</div><div class="pe-side">${side}</div></div>`, { cls: 'au', testConsole: tl || [] });
  };
  /* a test or a process run of an automation: steps in order on the automation data (inputs, step outputs), End maps the outputs */
  const pathVal = (vars, k) => String(k).split('.').reduce((o, x) => (o == null ? o : o[x]), vars);
  const evalE = (expr, vars) => { const e = String(expr ?? '').trim(); if (/^'.*'$|^".*"$/.test(e)) return e.slice(1, -1); if (/^[A-Za-z_]\w*(\.\w+)*$/.test(e) && pathVal(vars, e.split('.')[0]) !== undefined) return pathVal(vars, e); if (e !== '' && !isNaN(+e)) return +e; return e; };
  const show = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  PA.evalE = evalE;
  PA.simAuto = (p, a, inputs) => {
    const vars = Object.assign({}, inputs); const log = []; let failed = false; let err = '';
    (a.io.in || []).forEach(i => { if (i.req && (vars[i.name] === undefined || vars[i.name] === '')) { failed = true; err = `Input parameter ${i.name} is mandatory`; log.push({ t: err, err: true }); } });
    for (const st of (a.steps || []).filter(x => !x.err)) {
      if (failed) break; const lab = st.label || st.name;
      const miss = (st.req || []).find(k => !String((st.params || {})[k] || '').trim()); if (miss) { failed = true; err = `${lab}: input "${miss}" is empty`; log.push({ t: err, err: true }); break; }
      const vals = Object.fromEntries(Object.entries(st.params || {}).map(([k, v]) => [k, evalE(v, vars)]));
      const dt = dtOfStep(p, st.name); let out;
      if (dt) { out = {}; (dt.fields || []).forEach(f => { const v = vals[f.name]; out[f.name] = f.type === 'Number' && v !== '' && v != null && !isNaN(+v) ? +v : v ?? ''; }); log.push({ t: `${lab} executed` }); }
      else if (PA.AU_RUN[st.name]) { const r = PA.AU_RUN[st.name](p, st, vals, vars); (r.log || []).forEach(t => log.push({ t })); if (r.err) { failed = true; err = `${lab}: ${r.err}`; log.push({ t: err, err: true }); break; } out = r.value; log.push({ t: `${lab} executed` }); }
      else if (st.name === 'Log Message') { log.push({ t: `${lab} executed: ${show(vals.message)}` }); }
      else log.push({ t: `${lab} executed` });
      if (st.out && out !== undefined) vars[st.out] = out;
    }
    const outs = {}; (a.io.out || []).forEach(o => { const m = (a.endMap || {})[o.name]; if (m) outs[o.name] = evalE(m, vars); });
    return { log, vars, outs, failed, err };
  };
  function testAuto(p, a, debug) {
    if (SB.ctEnsure) SB.ctEnsure(); const ags = (B().agents || []);
    form({ title: debug ? 'Debug Automation' : 'Test Automation', size: 'sm', intro: 'A test runs on a Desktop Agent that is registered to this tenant and connected. The agent goes into test mode.', fields: [{ name: 'ag', label: 'Agent', type: 'select', req: true, options: ags.map(x => ({ v: x.id, l: `${x.machine} (${x.status})` })) }, ...a.io.in.map(x => ({ name: 'in_' + x.name, label: x.name, req: x.req, hint: x.desc || '' }))], submit: debug ? 'Debug' : 'Test',
      onSubmit: v => { const ag = ags.find(x => x.id === v.ag); if (!ag || ag.status === 'Disconnected') return `${ag ? ag.machine : 'The agent'} is disconnected. Start the Desktop Agent on that machine, or pick another agent.`;
        const t0 = Date.now(); const ts = n => new Date(t0 + n * 700).toLocaleTimeString();
        const r = PA.simAuto(p, a, Object.fromEntries(a.io.in.map(x => [x.name, x.type === 'Number' && v['in_' + x.name] !== '' ? +v['in_' + x.name] : v['in_' + x.name]])));
        const log = [{ at: ts(0), t: `Test started on ${ag.machine}${debug ? ' (debug mode: breakpoints on every step)' : ''}` }, ...r.log.map((l, i) => Object.assign({ at: ts(i + 1) }, l))];
        if (!r.failed && Object.keys(r.outs).length) log.push({ at: ts(log.length), t: `Output: ${JSON.stringify(r.outs)}` });
        log.push({ at: ts(log.length), t: r.failed ? 'Test failed' : 'Test finished successfully', err: r.failed });
        (U.autest = U.autest || {})[a.id] = log; U.cons = true; U.ctab = 'test';
        if (B().mon && B().mon.jobs) B().mon.jobs.unshift({ id: guid(), automation: a.name, status: r.failed ? 'Failed' : 'Successful', project: p.name, version: 'Editable', env: 'Test', machine: ag.machine, login: ag.login, trigger: 'Test', updated: Date.now(), duration: (a.steps.length + 1) * 0.7, traces: r.failed, test: true, unattended: false, child: false, error: r.failed ? r.err : undefined });
        if (window.PR) PR.emit('auto-test', { auto: a.name, project: p.name, ok: !r.failed, outs: r.outs, steps: a.steps.map(x => x.name) });
        save(); render(); toast(r.failed ? 'Test failed. See the Test Console.' : 'Test finished'); } });
  }

  /* ======================= files ======================= */
  PA.editors.File = (p, a, ro) => {
    const f = a.file || { name: '-', size: 0, at: a.created };
    const body = `<div class="pa-card pa-pad fi-card">${PA.kicon('File', 'xl')}<div><h3>${esc(a.name)}</h3><div class="pa-form2"><ui5-label show-colon>File</ui5-label><span>${esc(f.name)}</span><ui5-label show-colon>Size</ui5-label><span>${f.size > 1024 ? (f.size / 1024).toFixed(1) + ' KB' : f.size + ' B'}</span><ui5-label show-colon>Uploaded</ui5-label><span>${new Date(f.at || a.created).toLocaleString()}</span><ui5-label show-colon>Identifier</ui5-label><span class="mono">${esc(a.ident)}</span></div>
      <div class="pe-row">${ro ? '' : `<ui5-button icon="upload" data-cb="${cb(() => form({ title: 'Replace File', size: 'sm', fields: [{ name: 'file', label: 'File', type: 'file', req: true }], submit: 'Replace', onSubmit: v => { a.file = { name: v.file__name, size: String(v.file).length, at: Date.now() }; a.content = String(v.file).length < 100000 ? v.file : ''; PA.touch(p, a); commit('File replaced'); } }))}">Replace</ui5-button>`}
      <ui5-button icon="download" ${a.content ? '' : 'disabled'} data-cb="${cb(() => { const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([a.content])); el.download = f.name; el.click(); })}">Download</ui5-button></div>
      <div class="pe-hint">Automations read project files with the file activities (for example an Excel template). Files up to 100 KB are kept in this browser so you can download them again.</div></div></div>`;
    return PA.frame(p, a.id, `<div class="pe-tool"><span class="grow"></span></div><div class="fi-main">${body}</div>`, { cls: 'fi' });
  };


  /* drag a field type from the palette onto the form */
  document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('.fe-pi[draggable=true]'); if (t) { e.dataTransfer.setData('text/fe-type', t.dataset.ft); e.dataTransfer.effectAllowed = 'copy'; } });
  document.addEventListener('dragover', e => { const t = e.target.closest && e.target.closest('.fe-row,.fe-drop'); if (t && [...e.dataTransfer.types].includes('text/fe-type')) { e.preventDefault(); $$('.drop-before,.fe-drop.over').forEach(x => x.classList.remove('drop-before', 'over')); t.classList.add(t.classList.contains('fe-drop') ? 'over' : 'drop-before'); } });
  document.addEventListener('drop', e => { const t = e.target.closest && e.target.closest('.fe-row,.fe-drop'); const type = e.dataTransfer.getData('text/fe-type'); if (!t || !type || !PA._feAdd) return; e.preventDefault(); PA._feAdd(type, t.classList.contains('fe-drop') ? undefined : +t.dataset.fi); });

  /* defaults for new and old artifacts */
  PA.initOther = (p, a) => {
    if (a.kind === 'Form' || a.kind === 'Approval Form') a.fields = a.fields || [Object.assign(newField('Paragraph'), { text: a.kind === 'Form' ? 'Please enter the following information:' : 'Please approve or reject the following request.' })];
    if (a.kind === 'Decision') { a.inputs = a.inputs || []; a.rules = a.rules || []; a.out = a.out || null; a.newBeh = true; }
    if (a.kind === 'Data Type') a.fields = a.fields || [];
    if (a.kind === 'Automation') { a.steps = a.steps || []; a.io = a.io || { in: [], out: [] }; }
  };
  PA.normArt = (p, a) => { if (a.kind !== 'Process') PA.initOther(p, a); };
})();
