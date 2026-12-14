/* SAP Build Process Automation: the process editor, rebuilt from SAP Build Process Automation help (Create a Business Process,
   Configure Process Variables and Attributes, Start Your Process with form, API, event and scheduled triggers, Add Flow Controls:
   condition, branch, wait for duration, wait for an API call; Add Process Steps: form, approval, automation, action, mail,
   notification, subprocess, decision, script task, placeholder) and the tutorial screenshots of "Create a Process" (Dec 2026). */
'use strict';
(function () {
  const PA = SB.pa; const U = PA.ui; const B = () => S.build; const H = SB.H; const ME = () => S.me.email;

  /* ---------- step types: icon and colour of the node, the smart-menu tiles ---------- */
  const ST = {
    Form: ['form', 'purple'], Approval: ['approvals', 'purple'], Mail: ['email', 'purple'], Notification: ['message-popup', 'purple'],
    Automation: ['action-settings', 'yellow'], Action: ['connected', 'pink'], Subprocess: ['chev', 'teal'], Decision: ['decision', 'teal'],
    'Script Task': ['source-code', 'grey'], Placeholder: ['border', 'grey'], Condition: ['split', 'grey'], Branch: ['org-chart', 'grey'],
    'Wait for Duration': ['fob-watch', 'grey'], 'Wait for an API Call': ['internet-browser', 'grey'],
  };
  const TILES = [['Form', 'form', 'purple'], ['Approval', 'approvals', 'purple'], ['Controls and Events', 'arrow-right', 'grey'], ['Automation', 'action-settings', 'yellow'],
    ['Action', 'connected', 'pink'], ['Email', 'email', 'purple'], ['Notification', 'message-popup', 'purple'], ['Subprocess', 'chev', 'teal'],
    ['Decision', 'decision', 'teal'], ['Variant Template', 'copy', 'teal'], ['Script Task', 'source-code', 'grey'], ['Placeholder', 'border', 'grey']];
  const MC = { POST: 'p', PUT: 'u', PATCH: 'u', DELETE: 'd' };
  const ico = (i, c, cls = '') => `<span class="pa-ki ${c} ${cls}">${i === 'chev' ? PA.CHEV : `<ui5-icon name="${i}"></ui5-icon>`}</span>`;
  const sIco = (s, cls) => { const t = ST[s.type] || ['product', 'grey']; return ico(t[0], t[1], cls); };
  const TYPES = ['String', 'Number', 'Boolean', 'Date', 'DateTime', 'Time', 'Password'];
  const OPS = ['is equal to', 'is not equal to', 'contains', 'does not contain', 'is greater than', 'is greater than or equal to', 'is less than', 'is less than or equal to', 'is empty', 'is not empty', 'is before', 'is after'];

  /* ---------- tree helpers: every flow is a list of steps; gateways hold more lists ---------- */
  const lists = s => s.type === 'Approval' ? [['Approve', s.outs.Approve], ['Reject', s.outs.Reject]] : s.type === 'Condition' ? [...s.branches.map(b => [b.name || 'If', b.steps, b]), ['Default', s.def.steps]] : s.type === 'Branch' ? s.branches.map((b, i) => [b.name || `Branch ${i + 1}`, b.steps, b]) : s.type === 'Action' && s.cfg.catch ? [['Error', s.outs.Error]] : [];
  function walk(list, fn) { (list || []).forEach(s => { fn(s); lists(s).forEach(l => walk(l[1], fn)); }); }
  PA.walk = walk;
  function find(list, id) { for (let i = 0; i < (list || []).length; i++) { const s = list[i]; if (s.id === id) return { s, list, i }; for (const l of lists(s)) { const r = find(l[1], id); if (r) return r; } } return null; }
  const allSteps = a => { const l = []; walk(a.steps, s => l.push(s)); return l; };
  const artOf = (p, id) => p.artifacts.find(x => x.id === id) || PA.arts(p).find(x => x.id === id);

  /* ---------- upgrade old process artifacts ---------- */
  function normStep(p, s) {
    s.type = { Email: 'Mail', 'Wait for Time': 'Wait for Duration', 'Joule Skill': 'Placeholder' }[s.type] || s.type; s.cfg = s.cfg || {};
    if ((s.type === 'Approval' || s.type === 'Form') && !s.ref) { const f = PA.newArt(p, s.type === 'Approval' ? 'Approval Form' : 'Form', `${s.name} form`, '', `Form of step ${s.name}`); if (PA.sampleFields) f.fields = [f.fields[0], ...PA.sampleFields(p.name).slice(1).map(x => Object.assign(x, { ro: s.type === 'Approval' }))]; p.artifacts.push(f); s.ref = f.id; }
    if (s.type === 'Approval' || s.type === 'Form') { s.cfg.users = s.cfg.users ?? s.cfg.recipients ?? ''; s.cfg.groups = s.cfg.groups || ''; s.cfg.prio = s.cfg.prio || 'Medium'; s.cfg.subject = s.cfg.subject || s.name; }
    if (s.type === 'Approval') s.outs = s.outs || { Approve: [], Reject: [] };
    if (s.type === 'Action') s.outs = s.outs || { Error: [] };
    if (s.type === 'Condition' && !s.branches) s.branches = [{ id: uid('b'), name: 'If', groups: [{ mode: 'All', rules: [{ l: '', op: 'is equal to', r: '' }] }], steps: [] }], s.def = { steps: [] };
    if (s.type === 'Branch' && !s.branches) s.branches = [{ id: uid('b'), name: 'Branch 1', steps: [] }, { id: uid('b'), name: 'Branch 2', steps: [] }];
    if (s.type === 'Mail') { s.cfg.body = s.cfg.body || ''; }
    if (s.type === 'Placeholder') s.cfg.ptype = s.cfg.ptype || 'Generic';
    lists(s).forEach(l => l[1].forEach(x => normStep(p, x)));
  }
  PA.normProc = (p, a) => {
    if (a.pv === 2) return;
    a.vars = a.vars || { inputs: (a.inputs || []).map(i => ({ name: i.name, ident: i.name, type: i.type || 'String', req: !!i.req, list: !!i.list, desc: i.desc || '' })), outputs: [], custom: [] };
    a.attrs = a.attrs || []; a.subject = a.subject || a.name; a.bkey = a.bkey || '';
    a.steps = a.steps || []; a.steps.forEach(s => normStep(p, s));
    if (!a.triggers) {
      a.triggers = [];
      if (a.trigger === 'Form') { const f = PA.newArt(p, 'Form', `${a.name} request form`, '', 'Start form of the process', { fields: PA.sampleFields ? PA.sampleFields(p.name) : [] }); p.artifacts.push(f); a.triggers.push({ id: uid('t'), kind: 'Form', name: `${a.name} request form`, ident: PA.identOf(a.name + 'Request'), ref: f.id, desc: '' }); }
      else if (a.trigger === 'API') a.triggers.push({ id: uid('t'), kind: 'API', name: `Start ${a.name}`, ident: PA.identOf('start ' + a.name), desc: '' });
      else if (a.trigger === 'Event') a.triggers.push({ id: uid('t'), kind: 'Event', name: 'Sales order created', ident: 'salesOrderCreated', event: 'sap.s4.beh.salesorder.v1.SalesOrder.Created.v1', proj: 'SalesOrderEvents', desc: '' });
    }
    // an old "Condition" right after an approval asked about the approval decision
    walk(a.steps, s => { if (s.type === 'Condition' && s.cfg.expr && /approv/i.test(s.cfg.expr)) { const ap = allSteps(a).find(x => x.type === 'Approval'); if (ap) s.branches[0].groups[0].rules[0] = { l: `${ap.name} › Decision`, op: 'is equal to', r: 'approve' }; delete s.cfg.expr; } });
    a.pv = 2;
  };
  PA.initArt = (p, a) => {
    if (a.kind === 'Process') { a.triggers = []; a.steps = []; a.vars = { inputs: [], outputs: [], custom: [] }; a.attrs = []; a.subject = a.name; a.bkey = ''; a.pv = 2; }
    if (PA.initOther) PA.initOther(p, a);
  };

  /* ---------- process content: what a value can be bound to ---------- */
  function content(p, a, upTo) {
    const g = []; const add = (group, icon, items) => { if (items.length) g.push({ group, icon, items: items.map(x => Object.assign({ k: `${group} › ${x.l}` }, x)) }); };
    add('Process Inputs', 'chev', a.vars.inputs.map(i => ({ l: i.name, t: i.type })));
    add('Custom Variables', 'chev', a.vars.custom.map(i => ({ l: i.name, t: i.type })));
    a.triggers.filter(t => t.kind === 'Form' && t.ref).forEach(t => { const f = artOf(p, t.ref); if (f) add(t.name, 'form', PA.formFields(f).map(x => ({ l: x.label, t: x.type }))); });
    a.triggers.filter(t => t.kind === 'Event').forEach(t => { const ev = (B().events || []).flatMap(x => x.evs || []).find(e => e.type === t.event); if (ev) add(t.name, 'bell', ev.attrs.map(x => ({ l: x.key, t: 'String' }))); });
    for (const s of allSteps(a)) {
      if (s.id === upTo) break;
      if ((s.type === 'Form' || s.type === 'Approval') && s.ref) { const f = artOf(p, s.ref); if (f) add(s.name, 'form', [...PA.formFields(f).map(x => ({ l: x.label, t: x.type })), ...(s.type === 'Approval' ? [{ l: 'Decision', t: 'String' }, { l: 'Comment', t: 'String' }] : []), { l: 'Processor', t: 'String' }, { l: 'Completed At', t: 'DateTime' }]); }
      if (s.type === 'Decision' && s.ref) { const d = artOf(p, s.ref); if (d && d.out) add(s.name, 'decision', (d.out.fields || [{ name: d.out.name, type: d.out.type }]).map(x => ({ l: x.name, t: x.type }))); }
      if (s.type === 'Automation' && s.ref) { const d = artOf(p, s.ref); if (d) add(s.name, 'action-settings', (d.io || { out: [] }).out.flatMap(x => { const dt = p.artifacts.find(y => y.kind === 'Data Type' && y.name === x.type); const sub = []; const walk = (fs, pre) => (fs || []).forEach(f => { if (f.children && f.children.length) walk(f.children, pre + f.name + '.'); else sub.push({ l: pre + f.name, t: f.type || 'String' }); }); if (dt) walk(dt.fields, x.name + '.'); return [{ l: x.name, t: x.type }, ...sub]; })); }
      if (s.type === 'Action' && s.cfg.act) { const ac = actionOf(s); if (ac) add(s.name, 'connected', [...flat((ac.outputs[ac.out] || { body: [] }).body).map(x => ({ l: x, t: 'String' })), { l: 'Status Code', t: 'Number' }]); }
      if (s.type === 'Subprocess' && s.cfg.proc) { const sp = artOf(p, s.cfg.proc); if (sp && sp.vars) add(s.name, 'chev', sp.vars.outputs.map(x => ({ l: x.name, t: x.type }))); }
    }
    add('Process Metadata', 'chev', [{ l: 'Process Instance ID', t: 'String' }, { l: 'Process Definition ID', t: 'String' }, { l: 'Process Started By', t: 'String' }, { l: 'Process Started At', t: 'DateTime' }]);
    return g;
  }
  PA.content = content;
  const flat = (fields, pre = '') => (fields || []).flatMap(f => f.children && f.children.length ? flat(f.children, pre + f.key + '.') : [pre + f.key]);
  const actionOf = s => { const x = (B().actions || []).find(y => y.id === s.cfg.proj); return x && (x.acts || []).find(y => y.id === s.cfg.act); };
  const actionInputs = ac => [...ac.input.params.filter(x => !x.static).map(x => ({ key: x.key, req: x.req })), ...flat(ac.input.body).map(k => ({ key: k, req: false }))];

  /* binding inputs: a text field whose "T" icon lists the process content; a chosen value is stored as ${Group › Field} */
  function bindMenu(p, a, s, el, set) {
    const g = content(p, a, s && s.id);
    showMenu(el, g.length ? g.flatMap((x, i) => [...(i ? [null] : []), { label: x.group, disabled: true }, ...x.items.map(it => ({ label: '    ' + it.l, icon: x.icon === 'chev' ? 'process' : x.icon, fn: () => set('${' + it.k + '}') }))]) : [{ label: 'No process content yet', disabled: true }]);
  }
  function bindInput(p, a, s, id, val, set, o = {}) {
    return `<ui5-input id="${id}" value="${esc(val || '')}" ${o.ro ? 'readonly' : ''} placeholder="${esc(o.ph || '')}" ${o.err ? 'value-state="Negative"' : ''} data-inp="${cb(el => set(el.value, false))}" data-chg="${cb(el => set(el.value, true))}">${o.ro ? '' : `<ui5-icon slot="icon" name="text" interactive tooltip="Select from process content" data-cb="${cb(el => bindMenu(p, a, s, el, v => { const inp = $('#' + id); const nv = o.append ? (inp.value ? inp.value + ' ' : '') + v : v; set(nv, true); }))}"></ui5-icon>`}${o.err ? `<div slot="valueStateMessage">${esc(o.err)}</div>` : ''}</ui5-input>`;
  }
  const fl = (label, html, o = {}) => `<div class="pe-f"><ui5-label ${o.req ? 'required' : ''} show-colon>${esc(label)}</ui5-label>${o.info ? `<ui5-icon class="pe-info" name="information" tooltip="${esc(o.info)}"></ui5-icon>` : ''}${html}${o.hint ? `<div class="pe-hint">${o.hint}</div>` : ''}</div>`;

  /* ---------- design console checks ---------- */
  PA.check.Process = (p, a) => {
    const out = []; const add = (s, msg) => out.push({ step: s ? s.id : null, where: s ? s.name : 'Process', msg });
    if (!String(a.subject || '').trim()) add(null, 'Subject is required');
    a.triggers.filter(t => t.kind === 'Form' && !artOf(p, t.ref)).forEach(t => out.push({ step: 'trigger:' + t.id, where: t.name, msg: 'The start form was deleted' }));
    walk(a.steps, s => {
      const c = s.cfg;
      if (s.type === 'Form' || s.type === 'Approval') { if (!artOf(p, s.ref)) add(s, 'Select a form'); if (!String(c.subject || '').trim()) add(s, 'Subject is required'); if (!String(c.users || '').trim() && !String(c.groups || '').trim()) add(s, 'Recipients: enter at least one user or group'); }
      if (s.type === 'Mail') { if (!String(c.to || '').trim()) add(s, 'To is required'); if (!String(c.subject || '').trim()) add(s, 'Subject is required'); if (!String(c.body || '').replace(/<[^>]+>/g, '').trim()) add(s, 'Mail Body is empty'); }
      if (s.type === 'Action') { const ac = actionOf(s); if (!ac) add(s, 'The action was not found in the library'); else { if (!c.dest) add(s, 'Destination variable is required'); actionInputs(ac).filter(x => x.req && !String((c.map || {})[x.key] || '').trim()).forEach(x => add(s, `Input "${x.key}" is required`)); } }
      if (s.type === 'Decision' && !artOf(p, s.ref)) add(s, 'Select a decision');
      if (s.type === 'Automation' && !artOf(p, s.ref)) add(s, 'Select an automation');
      if (s.type === 'Subprocess' && !c.proc && !c.wf) add(s, 'Select a process');
      if (s.type === 'Notification') { if (!artOf(p, c.tpl)) add(s, 'Select a notification template'); if (!String(c.users || '').trim() && !String(c.groups || '').trim()) add(s, 'Enter at least one recipient'); }
      if (s.type === 'Placeholder') add(s, 'Replace the placeholder with a step. A process with placeholders cannot be released.');
      if (s.type === 'Condition') s.branches.forEach(b => { if (b.groups.some(g => g.rules.some(r => !r.l || (!/empty/.test(r.op) && String(r.r).trim() === '')))) add(s, `Condition of branch "${b.name}" is incomplete`); });
      if (s.type === 'Wait for Duration' && c.kind !== 'Dynamic' && c.kind !== 'Reference Date' && !(+c.val >= 1 && +c.val <= 999)) add(s, 'Enter a duration between 1 and 999');
    });
    return out;
  };

  /* ---------- the editor ---------- */
  PA.editors.Process = (p, a, ro) => {
    const selId = U.sel[a.id];
    const canvas = `<div class="pe-zoomwrap"><div class="pe-flow" style="transform:scale(${U.zoom / 100})">${trigTile(p, a, ro, selId)}${flow(p, a, a.steps, 'main', ro, selId)}<div class="pe-end"><span class="pa-ki grey"><ui5-icon name="stop"></ui5-icon></span>End</div></div></div>`;
    const ctrls = `<div class="pe-ctrl"><div class="pe-zoom"><ui5-button design="Transparent" icon="add" tooltip="Zoom in" data-cb="${cb(() => { U.zoom = Math.min(200, U.zoom + 10); render(); })}"></ui5-button><ui5-button design="Transparent" class="pe-zpct" data-cb="${cb(el => showMenu(el, [50, 75, 100, 125, 150].map(z => ({ label: z + '%', fn: () => { U.zoom = z; render(); } }))))}">${U.zoom}%</ui5-button><ui5-button design="Transparent" icon="less" tooltip="Zoom out" data-cb="${cb(() => { U.zoom = Math.max(30, U.zoom - 10); render(); })}"></ui5-button></div>
      <ui5-button id="peToggle" icon="${U.panel ? 'navigation-right-arrow' : 'navigation-left-arrow'}" tooltip="${U.panel ? 'Close Process Panel' : 'Open Process Panel'}" data-cb="${cb(() => { U.panel = !U.panel; render(); })}"></ui5-button></div>`;
    const tool = `<div class="pe-tool"><ui5-button design="Transparent" icon="delete" tooltip="Delete" ${ro || !selId || String(selId).startsWith('trigger') ? 'disabled' : ''} data-cb="${cb(() => delStep(p, a, selId))}"></ui5-button><span class="grow"></span>
      <span class="pe-lock">${ro ? 'This version is read-only.' : "Other users won't be able to edit this artifact while you're editing it."}</span><span id="paSaveSlot">${ro ? '' : PA.saveBtn(p, a)}</span></div>`;
    return PA.frame(p, a.id, tool + `<div class="pe-main"><div class="pe-canvas" data-cb="${cb((el, e) => { if (e.target === el || e.target.classList.contains('pe-zoomwrap')) { U.sel[a.id] = null; U.smart = null; render(); } })}">${canvas}${ctrls}</div>${U.panel ? `<div class="pe-side">${side(p, a, ro, selId)}</div>` : ''}</div>`, { cls: 'pe' });
  };

  function trigTile(p, a, ro, selId) {
    const TI = { Form: 'form', API: 'internet-browser', Event: 'bell', Scheduled: 'fob-watch' };
    return `<div class="pe-trig ${String(selId).startsWith('trigger') ? 'sel' : ''}"><span class="pe-ttag">Trigger</span>
      ${a.triggers.length ? a.triggers.map(t => `<div class="pe-trow ${selId === 'trigger:' + t.id ? 'on' : ''} ${t.active === false ? 'off' : ''}" data-cb="${cb(() => { U.sel[a.id] = 'trigger:' + t.id; U.panel = true; render(); })}"><span class="pa-ki green md"><ui5-icon name="${TI[t.kind]}"></ui5-icon></span><span class="pe-tn">${esc(t.name)}</span><span class="pe-tk">${esc(t.kind === 'Event' ? 'Event Trigger' : t.kind === 'Form' ? 'Form Trigger' : t.kind + ' Trigger')}</span></div>`).join('') : '<h3>How do you want to start your process?</h3>'}
      ${ro ? '' : `<div class="pe-addtrig" id="peAddTrig" data-cb="${cb(el => addTrigger(p, a, el))}">Add a Trigger</div>`}</div>`;
  }
  function addTrigger(p, a, el) {
    const forms = p.artifacts.filter(x => x.kind === 'Form');
    showMenu(el, [{ label: 'New Form', icon: 'form', fn: () => PA.createDlg(p, 'Form', f => { a.triggers.push({ id: uid('t'), kind: 'Form', name: f.name, ident: f.ident, ref: f.id, desc: f.desc }); done(p, a, 'Form trigger added. Open the form to add fields.'); }) },
      ...forms.map(f => ({ label: `Form: ${f.name}`, icon: 'form', fn: () => { a.triggers.push({ id: uid('t'), kind: 'Form', name: f.name, ident: f.ident, ref: f.id, desc: f.desc }); done(p, a, 'Form trigger added'); } })), null,
      { label: 'API Trigger', icon: 'internet-browser', fn: () => trigDlg(p, a, 'API') },
      { label: 'Wait for an Event', icon: 'bell', fn: () => eventLib(p, a) },
      { label: 'Scheduled Trigger', icon: 'fob-watch', fn: () => trigDlg(p, a, 'Scheduled') }]);
  }
  function done(p, a, msg) { PA.dirty(p, a); PA.touch(p, a); save(); render(); if (msg) toast(msg); }
  function trigDlg(p, a, kind, extra = {}) {
    form({ title: kind === 'API' ? 'Create an API Trigger' : kind === 'Scheduled' ? 'Create a Scheduled Trigger' : 'Create an Event Trigger', size: 'sm', values: extra.values,
      fields: [{ name: 'name', label: 'Name', req: true, validate: x => x.length > 64 ? 'The trigger name cannot be longer than 64 characters' : '' }, { name: 'ident', label: 'Identifier', req: true },
        ...(kind === 'Event' ? [{ name: 'exec', label: 'Executes', type: 'readonly', value: a.name }, { name: 'obj', label: 'Event Object', type: 'readonly', value: extra.proj }, { name: 'ev', label: 'Event', type: 'readonly', value: extra.event }] : []),
        { name: 'desc', label: 'Description', type: 'textarea', validate: x => x.length > 1024 ? 'The description cannot be longer than 1024 characters' : '' }],
      live: (x, n) => n === 'name' ? { ident: PA.identOf(x.name) } : null, submit: 'Create',
      onSubmit: x => { const t = { id: uid('t'), kind, name: x.name, ident: x.ident, desc: x.desc }; if (kind === 'Event') Object.assign(t, { event: extra.event, proj: extra.proj }); a.triggers.push(t); U.sel[a.id] = 'trigger:' + t.id; done(p, a, kind === 'Scheduled' ? 'Scheduled trigger created. After deployment, activate and configure it in Control Tower.' : 'Trigger created'); } });
  }
  function eventLib(p, a) {
    const evs = (B().events || []).filter(x => x.status === 'Published').flatMap(x => (x.evs || []).map(e => ({ e, x })));
    let pick = null; let q = '';
    const { d, close } = dialogShell('Browse Library', 'wide');
    const draw = () => {
      const l = evs.filter(({ e }) => !q || (e.type + e.desc).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<ui5-input id="elQ" class="pa-wide" placeholder="Search events" value="${esc(q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="pe-lib">${l.map(({ e, x }, i) => `<div class="pe-li ${pick === e ? 'on' : ''}" data-i="${i}">${ico('bell', 'green', 'md')}<div><b>${esc(e.desc)}</b><div class="small mono">${esc(e.type)}</div><div class="small muted">${esc(x.name)}</div></div></div>`).join('') || illus('NoEntries', 'No events', 'Create an event project under Connectors > Events and publish it.', `<ui5-button data-cb="${cb(() => { close(); go(H('events')); })}">Go to Events</ui5-button>`, 'Spot')}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="elAdd" ${pick ? '' : 'disabled'}>Add</ui5-button><ui5-button design="Transparent" id="elX">Cancel</ui5-button></div>`;
      $('#elQ', d).addEventListener('change', e => { q = e.target.value; draw(); });
      $$('.pe-li', d).forEach(el => el.addEventListener('click', () => { pick = l[+el.dataset.i].e; draw(); }));
      $('#elX', d).addEventListener('click', close);
      $('#elAdd', d).addEventListener('click', () => { const x = evs.find(y => y.e === pick).x; close(); PA.addDep(p, { name: x.name, version: (x.versions.at(-1) || {}).v || '1.0.0', type: 'Events', desc: x.desc }); trigDlg(p, a, 'Event', { event: pick.type, proj: x.name, values: { name: pick.desc, ident: PA.identOf(pick.desc) } }); });
    };
    draw();
  }

  /* the flow: nodes with + between them; gateways draw their branches side by side */
  function flow(p, a, list, key, ro, selId) {
    let h = plus(p, a, list, key, 0, ro);
    list.forEach((s, i) => { h += node(p, a, s, ro, selId) + plus(p, a, list, key, i + 1, ro); });
    return `<div class="pe-list">${h}</div>`;
  }
  function node(p, a, s, ro, selId) {
    const iss = PA.check.Process(p, a).filter(x => x.step === s.id);
    const n = `<div class="pe-node ${selId === s.id ? 'sel' : ''} ${s.type === 'Placeholder' ? 'ph' : ''}" data-id="${s.id}" draggable="${ro ? 'false' : 'true'}" data-cb="${cb((el, e) => { if (e.target.closest('.pe-more')) return; U.sel[a.id] = s.id; U.panel = true; U.smart = null; render(); })}">${sIco(s)}<span class="pe-nn">${esc(s.name)}</span>${iss.length ? `<ui5-icon class="pe-nerr" name="error" tooltip="${esc(iss.map(x => x.msg).join('\n'))}"></ui5-icon>` : ''}
      ${ro ? '' : `<ui5-button class="pe-more" design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => nodeMenu(p, a, s, el))}"></ui5-button>`}</div>`;
    const ls = lists(s); if (!ls.length) return n;
    const showDefault = s.type === 'Action';
    const addBr = (s.type === 'Branch' || s.type === 'Condition') && !ro && s.branches.length < 10 ? `<ui5-button class="pe-addbr" design="Transparent" icon="add" tooltip="Add Branch" data-cb="${cb(() => { s.branches.push(s.type === 'Branch' ? { id: uid('b'), name: `Branch ${s.branches.length + 1}`, steps: [] } : { id: uid('b'), name: `If ${s.branches.length + 1}`, groups: [{ mode: 'All', rules: [{ l: '', op: 'is equal to', r: '' }] }], steps: [] }); done(p, a); })}">Add Branch</ui5-button>` : '';
    return `<div class="pe-gw"><div class="pe-gwn">${n}${addBr}</div><div class="pe-brs">${showDefault ? '<div class="pe-br"><span class="pe-bl def">Default</span><div class="pe-bline"></div><span class="pe-bb"></span></div>' : ''}${ls.map(([label, l, b], i) => `<div class="pe-br"><span class="pe-bl ${label === 'Default' ? 'def' : ''}" ${b && !ro ? `data-cb="${cb(() => { U.sel[a.id] = s.id; U.bsel = b.id; U.panel = true; render(); })}"` : ''}>${esc(label)}</span>${flow(p, a, l, `${s.id}:${i}`, ro, selId)}<div class="pe-bline"></div><span class="pe-bb"></span></div>`).join('')}</div><div class="pe-conn"></div></div>`;
  }
  function nodeMenu(p, a, s, el) {
    const ref = s.ref && artOf(p, s.ref);
    showMenu(el, [...(ref ? [{ label: 'Open Editor', icon: 'edit', fn: () => PA.openArt(p, ref) }] : []), ...(s.type === 'Script Task' ? [{ label: 'Open Script Editor', icon: 'source-code', fn: () => scriptDlg(p, a, s) }] : []),
      { label: 'Move Up', icon: 'navigation-up-arrow', fn: () => move(p, a, s, -1) }, { label: 'Move Down', icon: 'navigation-down-arrow', fn: () => move(p, a, s, 1) },
      { label: 'Delete', icon: 'delete', fn: () => delStep(p, a, s.id) }]);
  }
  function move(p, a, s, d) { const f = find(a.steps, s.id); const j = f.i + d; if (j < 0 || j >= f.list.length) { toast(d < 0 ? 'This is the first step of its flow' : 'This is the last step of its flow'); return; } f.list.splice(f.i, 1); f.list.splice(j, 0, s); done(p, a); }
  function delStep(p, a, id) {
    const f = find(a.steps, id); if (!f) return;
    const inner = lists(f.s).reduce((n, l) => n + l[1].length, 0);
    const doIt = () => { f.list.splice(f.i, 1); U.sel[a.id] = null; done(p, a, `${f.s.name} deleted`); };
    if (inner) confirmDlg('Delete Step', `<b>${esc(f.s.name)}</b> contains ${plural(inner, 'step')} in its branches. They are deleted too.`, doIt, 'Delete', true); else doIt();
  }
  function plus(p, a, list, key, idx, ro) {
    if (ro) return '<div class="pe-conn"></div>';
    const open = U.smart && U.smart.aid === a.id && U.smart.key === key && U.smart.idx === idx;
    return `<div class="pe-conn"></div>${open ? smart(p, a, list, idx) : `<div class="pe-plus" data-drop="${esc(key)}:${idx}"><ui5-button design="Transparent" icon="add" class="pe-plusb" tooltip="Add Process Step" data-cb="${cb(() => { U.smart = { aid: a.id, key, idx, sub: null, q: '' }; render(); })}"></ui5-button></div><div class="pe-conn"></div>`}`;
  }

  /* the smart menu: "Choose what happens next" */
  function smart(p, a, list, idx) {
    const sm = U.smart; const close = `<ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { U.smart = null; render(); })}"></ui5-button>`;
    const insert = s => { normStep(p, s); list.splice(idx, 0, s); U.smart = null; U.sel[a.id] = s.id; U.panel = true; done(p, a); };
    PA._insert = insert;
    if (!sm.sub) {
      const l = TILES.filter(t => !sm.q || t[0].toLowerCase().includes(sm.q.toLowerCase()));
      return `<div class="pe-smart" id="peSmart"><div class="pe-smh"><b>Choose what happens next</b><span class="grow"></span>${close}</div>
        <ui5-input id="smQ" class="pa-wide" placeholder="Search" value="${esc(sm.q)}" data-inp="${cb(el => { sm.q = el.value; clearTimeout(PA._sq); PA._sq = setTimeout(() => { render(); const i = $('#smQ'); if (i) i.focus(); }, 200); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="pe-sml">All</div><div class="pe-tiles">${l.map(([t, i, c]) => `<div class="pe-tile" data-tile="${esc(t)}" data-cb="${cb(() => pickTile(p, a, t, insert))}">${ico(i, c, 'lg')}<span>${esc(t)}</span></div>`).join('') || '<div class="muted">No match</div>'}</div></div>`;
    }
    const opts = subOpts(p, a, sm.sub, insert);
    return `<div class="pe-smart" id="peSmart"><div class="pe-smh"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" data-cb="${cb(() => { sm.sub = null; render(); })}"></ui5-button><b>${esc(sm.sub)}</b><span class="grow"></span>${close}</div>
      <div class="pe-opts">${opts.map(o => o.head ? `<div class="pe-sml">${esc(o.head)}</div>` : o.html ? o.html : `<div class="pe-opt" data-opt="${esc(o.l)}" data-cb="${cb(o.fn)}">${ico(o.i[0], o.i[1], 'md')}<div><b>${esc(o.l)}</b>${o.d ? `<div class="small muted">${esc(o.d)}</div>` : ''}</div></div>`).join('')}</div></div>`;
  }
  const mk = (type, name, extra = {}) => Object.assign({ id: uid('s'), type, name, cfg: {} }, extra);
  function pickTile(p, a, t, insert) {
    if (t === 'Email') return insert(mk('Mail', 'Send Mail'));
    if (t === 'Script Task') return insert(mk('Script Task', 'Script Task', { cfg: { code: SAMPLE } }));
    if (t === 'Placeholder') return insert(mk('Placeholder', 'Placeholder', { cfg: { ptype: 'Generic' } }));
    U.smart.sub = t; render();
  }
  function subOpts(p, a, t, insert) {
    const arts = k => p.artifacts.filter(x => x.kind === k && x.active !== false);
    const newArt = (kind, then) => () => PA.createDlg(p, kind, then);
    if (t === 'Form') return [{ l: 'Blank Form', d: 'Create a new form', i: ['add', 'purple'], fn: newArt('Form', f => insert(mk('Form', f.name, { ref: f.id }))) }, { l: 'Generate a Form', d: 'Describe the form; generative AI proposes the fields', i: ['ai', 'purple'], fn: () => genForm(p, f => insert(mk('Form', f.name, { ref: f.id }))) },
      ...(arts('Form').length ? [{ head: 'Available Forms' }] : []), ...arts('Form').map(f => ({ l: f.name, d: f.desc, i: ['form', 'purple'], fn: () => insert(mk('Form', f.name, { ref: f.id })) }))];
    if (t === 'Approval') return [{ l: 'Blank Approval', d: 'Create a new approval form', i: ['add', 'purple'], fn: newArt('Approval Form', f => insert(mk('Approval', f.name, { ref: f.id }))) },
      ...(arts('Approval Form').length ? [{ head: 'Available Approval Forms' }] : []), ...arts('Approval Form').map(f => ({ l: f.name, d: f.desc, i: ['approvals', 'purple'], fn: () => insert(mk('Approval', f.name, { ref: f.id })) }))];
    if (t === 'Controls and Events') return [['Condition', 'split', 'Route the process with If conditions; a Default branch runs when none applies'], ['Branch', 'org-chart', 'Run up to 10 branches in parallel; the process continues when all are done'], ['Wait for Duration', 'fob-watch', 'Pause the process for a time'], ['Wait for an API Call', 'internet-browser', 'Pause until an external system calls an API']]
      .map(([n, i, d]) => ({ l: n, d, i: [i, 'grey'], fn: () => insert(mk(n, n, n === 'Wait for Duration' ? { cfg: { kind: 'Static', val: 1, unit: 'Hours' } } : n === 'Wait for an API Call' ? { cfg: { ident: PA.identOf('wait for ' + a.name) } } : {})) }));
    if (t === 'Automation') return [{ l: 'Blank Automation', d: 'Create an SAP Build automation', i: ['add', 'yellow'], fn: newArt('Automation', f => insert(mk('Automation', f.name, { ref: f.id }))) }, ...(arts('Automation').length ? [{ head: 'Available Automations' }] : []), ...arts('Automation').map(f => ({ l: f.name, d: f.desc, i: ['action-settings', 'yellow'], fn: () => insert(mk('Automation', f.name, { ref: f.id })) }))];
    if (t === 'Decision') return [{ l: 'New Decision', d: 'Create a decision with rules', i: ['add', 'teal'], fn: newArt('Decision', f => insert(mk('Decision', f.name, { ref: f.id }))) }, ...(arts('Decision').length ? [{ head: 'Available Decisions' }] : []), ...arts('Decision').map(f => ({ l: f.name, d: f.desc, i: ['decision', 'teal'], fn: () => insert(mk('Decision', f.name, { ref: f.id })) }))];
    if (t === 'Notification') return [{ l: 'Create a New Notification', d: 'Create a notification template', i: ['add', 'purple'], fn: newArt('Notification Template', f => insert(mk('Notification', f.name, { cfg: { tpl: f.id } }))) }, ...arts('Notification Template').map(f => ({ l: f.name, d: f.desc, i: ['bell', 'purple'], fn: () => insert(mk('Notification', f.name, { cfg: { tpl: f.id } })) }))];
    if (t === 'Subprocess') { const own = arts('Process').filter(x => x.id !== a.id); const deps = B().projects.filter(x => x !== p && x.type === 'Process' && p.deps.other.some(d => d.name === x.name)).flatMap(x => (x.versions.at(-1) || {}).snap || x.artifacts).filter(x => x.kind === 'Process');
      return [...(own.length ? [{ head: 'Processes in this project' }] : []), ...own.map(f => ({ l: f.name, d: f.desc, i: ['chev', 'teal'], fn: () => insert(mk('Subprocess', f.name, { cfg: { proc: f.id } })) })), ...(deps.length ? [{ head: 'From dependent projects' }] : []), ...deps.map(f => ({ l: f.name, d: f.desc, i: ['chev', 'teal'], fn: () => insert(mk('Subprocess', f.name, { cfg: { proc: f.id, ext: true } })) })),
        { head: 'Workflows' }, { l: 'Call a Workflow', d: 'Start a workflow built in SAP Business Application Studio by its definition ID', i: ['workflow-tasks', 'teal'], fn: () => form({ title: 'Call a Workflow', size: 'sm', fields: [{ name: 'wf', label: 'Workflow Definition ID', req: true, placeholder: 'e.g. orderprocessing' }], submit: 'Add', onSubmit: x => insert(mk('Subprocess', x.wf, { cfg: { wf: x.wf } })) }) },
        ...(own.length || deps.length ? [] : [{ html: '<div class="pe-hint">Create another process in this project, or add a released process project as a dependency, to use it as a subprocess.</div>' }])]; }
    if (t === 'Action') { const avail = (B().actions || []).filter(x => x.status === 'Published' && p.deps.other.some(d => d.name === x.name)).flatMap(x => (x.acts || []).map(ac => ({ x, ac })));
      return [{ l: 'Browse All Actions', d: 'Search the library of published actions', i: ['search', 'pink'], fn: () => actionLib(p, a, false, insert) }, { l: 'Browse RFC Actions', d: 'Remote Function Call actions only', i: ['search', 'pink'], fn: () => actionLib(p, a, true, insert) },
        ...(avail.length ? [{ head: 'Available Actions' }] : []), ...avail.map(({ x, ac }) => ({ l: ac.name, d: `${ac.method} ${ac.path} · ${x.name}`, i: ['connected', 'pink'], fn: () => addAction(p, x, ac, insert) }))]; }
    if (t === 'Variant Template') return [{ html: `<div class="pe-empty">${illus('NoEntries', 'No variant templates available', 'Variant templates come with guided processes. Add a guided process package from the Store and add it to this project as a dependency.', `<ui5-button data-cb="${cb(() => go(H('store')))}">Go to Store</ui5-button>`, 'Spot')}</div>` }];
    return [];
  }
  function addAction(p, x, ac, insert) { PA.addDep(p, { name: x.name, version: x.pubV || x.version || '1.0.0', type: 'Actions', desc: x.desc }); insert(mk('Action', ac.name, { cfg: { proj: x.id, act: ac.id, map: {} } })); }
  function actionLib(p, a, rfc, insert) {
    const all = (B().actions || []).filter(x => x.status === 'Published' && (!rfc || x.source === 'RFC' || /rfc/i.test(x.source || ''))).flatMap(x => (x.acts || []).map(ac => ({ x, ac })));
    let q = ''; let pick = null;
    const { d, close } = dialogShell(rfc ? 'Browse RFC Actions' : 'Browse Library', 'wide');
    const draw = () => {
      const l = all.filter(({ x, ac }) => !q || (ac.name + x.name + ac.path).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<ui5-input id="alQ" class="pa-wide" placeholder="Search" value="${esc(q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="pe-lib">${l.map(({ x, ac }, i) => `<div class="pe-li ${pick === ac ? 'on' : ''}" data-i="${i}">${ico('connected', 'pink', 'md')}<div><b>${esc(ac.name)}</b><div class="small"><span class="ac-m ${MC[ac.method] || ''}">${esc(ac.method)}</span> <span class="mono">${esc(ac.path)}</span></div><div class="small muted">${esc(x.name)} ${esc(x.pubV || x.version || '')}</div></div></div>`).join('') || illus('NoEntries', rfc ? 'No RFC actions' : 'No published actions', 'Create an action project under Connectors > Actions, release and publish it.', `<ui5-button data-cb="${cb(() => { close(); go(H('actions')); })}">Go to Actions</ui5-button>`, 'Spot')}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="alAdd" ${pick ? '' : 'disabled'}>Add</ui5-button><ui5-button design="Transparent" id="alX">Cancel</ui5-button></div>`;
      $('#alQ', d).addEventListener('change', e => { q = e.target.value; draw(); });
      $$('.pe-li', d).forEach(el => el.addEventListener('click', () => { pick = l[+el.dataset.i].ac; draw(); }));
      $('#alX', d).addEventListener('click', close);
      $('#alAdd', d).addEventListener('click', () => { const it = all.find(y => y.ac === pick); close(); addAction(p, it.x, it.ac, insert); toast(`Action added. Project ${it.x.name} is now a dependency.`); });
    };
    draw();
  }
  function genForm(p, then) {
    form({ title: 'Generate a Form', size: 'sm', intro: 'Describe what the form should ask for. Generative AI proposes the fields; you can change them in the form editor.', fields: [{ name: 'name', label: 'Name', req: true, value: 'Equipment Request' }, { name: 'text', label: 'Description', type: 'textarea', req: true, value: 'Employee name, department, the item they need, a reason, the expected cost and the date they need it by.' }], submit: 'Generate',
      onSubmit: x => { const f = PA.newArt(p, 'Form', x.name, PA.identOf(x.name), 'Generated form', { fields: PA.fieldsFromText(x.text) }); p.artifacts.push(f); save(); then(f); } });
  }
  /* generate a process from text (Generate button, BPMN import) */
  PA.generate = (p, name, text, bpmn) => {
    const a = PA.newArt(p, 'Process', name, PA.identOf(name), bpmn ? 'Imported from a BPMN file' : 'Generated with generative AI');
    const sents = String(text).split(/[.\n]+/).map(x => x.trim()).filter(Boolean);
    sents.forEach((t, i) => {
      const l = t.toLowerCase();
      if (i === 0 && /form|submit|request/.test(l)) { const f = PA.newArt(p, 'Form', `${name} Request`, '', t, { fields: PA.fieldsFromText(t + ' amount reason') }); p.artifacts.push(f); a.triggers.push({ id: uid('t'), kind: 'Form', name: f.name, ident: f.ident, ref: f.id, desc: t }); return; }
      if (/approv/.test(l)) { const f = PA.newArt(p, 'Approval Form', `Approval ${i}`, '', t, { fields: PA.fieldsFromText('amount reason') }); p.artifacts.push(f); const s = mk('Approval', t.slice(0, 40), { ref: f.id, cfg: { subject: t.slice(0, 60), users: '' } }); normStep(p, s); a.steps.push(s); return; }
      if (/mail|e-mail|notif/.test(l)) { const s = mk('Mail', 'Send Mail', { cfg: { subject: t.slice(0, 60), to: '', body: `<div>${esc(t)}</div>` } }); normStep(p, s); a.steps.push(s); return; }
      const pt = /system|post|service|api|create .* in/.test(l) ? 'Action' : /review|form/.test(l) ? 'Form' : /rule|decid|threshold/.test(l) ? 'Decision' : 'Generic';
      const s = mk('Placeholder', t.slice(0, 40), { cfg: { ptype: pt, desc: t } }); a.steps.push(s);
    });
    return a;
  };

  /* ---------- the side panel ---------- */
  function sideHead(icon, title, menu, closeFn) { return `<div class="pe-sh">${icon}<span class="pe-st">${esc(title)}</span><span class="grow"></span>${menu || ''}<ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(closeFn)}"></ui5-button></div>`; }
  const ptabs = (list, cur, fn) => `<div class="pe-tabs">${list.map(t => `<span class="pe-tab ${t === cur ? 'on' : ''}" data-cb="${cb(() => fn(t))}">${esc(t)}</span>`).join('')}</div>`;
  function side(p, a, ro, selId) {
    const closeP = () => { U.panel = false; render(); };
    if (String(selId || '').startsWith('trigger:')) { const t = a.triggers.find(x => 'trigger:' + x.id === selId); if (t) return trigSide(p, a, t, ro, closeP); }
    const f = selId && find(a.steps, selId);
    if (!f) return procSide(p, a, ro, closeP);
    const s = f.s; const set = (k, v, rr) => { s.cfg[k] = v; PA.dirty(p, a); if (rr) render(); };
    const menu = ro ? '' : `<ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => nodeMenu(p, a, s, el))}"></ui5-button>`;
    const nameF = fl('Step Name', `<ui5-input id="peName" value="${esc(s.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { s.name = el.value; PA.dirty(p, a); const n = $(`.pe-node[data-id="${s.id}"] .pe-nn`); if (n) n.textContent = el.value; })}" data-chg="${cb(() => render())}"></ui5-input>`, { req: true });
    const body = (STEP_SIDE[s.type] || (() => ''))(p, a, s, ro, set, nameF);
    const title = s.type === 'Mail' ? 'Send Mail' : s.type === 'Approval' || s.type === 'Form' ? s.name : s.type;
    return sideHead(sIco(s, 'xl'), title, menu, closeP) + body;
  }
  const iss = (p, a, s, txt) => PA.check.Process(p, a).filter(x => x.step === s.id && (!txt || x.msg.startsWith(txt))).map(x => x.msg)[0];

  function procSide(p, a, ro, closeP) {
    const t = U.ptab;
    let body = '';
    if (t === 'General') body = fl('Name', `<ui5-input id="pdName" value="${esc(a.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { a.name = el.value; PA.dirty(p, a); })}" data-chg="${cb(el => { if (!el.value.trim()) { a.name = PA.saved[a.id] ? JSON.parse(PA.saved[a.id]).name : 'Process'; } render(); })}"></ui5-input>`, { req: true })
      + fl('Description', `<ui5-textarea value="${esc(a.desc || '')}" ${ro ? 'readonly' : ''} rows="3" data-inp="${cb(el => { a.desc = el.value; PA.dirty(p, a); })}"></ui5-textarea>`)
      + fl('Subject', bindInput(p, a, null, 'pdSubj', a.subject, (v, rr) => { a.subject = v; PA.dirty(p, a); if (rr) render(); }, { ro, append: true, err: !String(a.subject || '').trim() && 'Subject is required' }), { req: true })
      + fl('Business Key', bindInput(p, a, null, 'pdBk', a.bkey, (v, rr) => { a.bkey = v; PA.dirty(p, a); if (rr) render(); }, { ro, ph: 'Select item' }), { hint: 'Business Key is used to uniquely identify the process with some business object information like Sales Order ID, Business Partner ID.' });
    if (t === 'Variables') body = [['inputs', 'Process Inputs'], ['outputs', 'Process Outputs'], ['custom', 'Custom Variables']].map(([k, l]) => { const open = (U.vopen || (U.vopen = { inputs: true }))[k];
      return `<div class="pe-sec"><div class="pe-sech"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}" interactive data-cb="${cb(() => { U.vopen[k] = !open; render(); })}"></ui5-icon><b>${l}</b><span class="grow"></span>${ro ? '' : `<ui5-button id="cfg_${k}" data-cb="${cb(() => varsDlg(p, a, k, l))}">Configure</ui5-button>`}</div>
        ${open ? a.vars[k].map(v => `<div class="pe-var"><ui5-icon name="${v.type === 'Number' ? 'number-sign' : v.type === 'Boolean' ? 'complete' : /Date|Time/.test(v.type) ? 'calendar' : 'text'}"></ui5-icon>${esc(v.name)}${v.req ? '<span class="pe-req">*</span>' : ''}${v.list ? ' <span class="small muted">(list)</span>' : ''}</div>`).join('') || `<div class="pe-var muted">No ${l.toLowerCase()} yet</div>` : ''}</div>`; }).join('');
    if (t === 'Attributes') body = `<div class="pe-sec"><div class="pe-sech"><b>Process Attributes (${a.attrs.length})</b><span class="grow"></span>${ro ? '' : `<ui5-button data-cb="${cb(() => attrsDlg(p, a))}">Configure</ui5-button>`}</div>${a.attrs.map(x => `<div class="pe-var"><b>${esc(x.label)}</b><span class="small muted">${esc(x.type)} · ${esc(x.value)}</span></div>`).join('') || '<div class="pe-var muted">Attributes are shown as columns and filters in the process monitor and in SAP Build Lobby process visibility. Up to 25.</div>'}</div>`;
    return sideHead(PA.kicon('Process', 'xl'), 'Process Details', '', closeP) + ptabs(['General', 'Variables', 'Attributes'], t, x => { U.ptab = x; render(); }) + `<div class="pe-sb">${body}</div>`;
  }
  function varsDlg(p, a, k, title) {
    const rows = a.vars[k].map(v => Object.assign({}, v)); const types = [...TYPES, ...p.artifacts.filter(x => x.kind === 'Data Type').map(x => x.name)];
    const { d, close } = dialogShell(`Configure ${title}`, 'xl');
    const draw = () => {
      d.innerHTML = `<p class="small">${k === 'inputs' ? 'Process inputs are passed when the process starts (from an API call, a start form or as a subprocess).' : k === 'outputs' ? 'Process outputs are returned to the caller, for example the parent process of a subprocess.' : 'Custom variables hold values inside the process; set them in script tasks or map them from step outputs.'}</p>
        <div class="pe-vgrid head"><span>Name</span><span>Identifier</span><span>Description</span><span>Type</span><span>Required</span><span>List</span><span></span></div>
        ${rows.map((r, i) => `<div class="pe-vgrid"><ui5-input class="vName" data-i="${i}" value="${esc(r.name)}" ${!r.name.trim() && r._t ? 'value-state="Negative"' : ''}></ui5-input><ui5-input class="vId" data-i="${i}" value="${esc(r.ident || '')}"></ui5-input><ui5-input class="vDesc" data-i="${i}" value="${esc(r.desc || '')}"></ui5-input>
          <ui5-select class="vType" data-i="${i}">${types.map(t => `<ui5-option value="${esc(t)}" ${r.type === t ? 'selected' : ''}>${esc(t)}</ui5-option>`).join('')}</ui5-select><ui5-checkbox class="vReq" data-i="${i}" ${r.req ? 'checked' : ''}></ui5-checkbox><ui5-checkbox class="vList" data-i="${i}" ${r.list ? 'checked' : ''}></ui5-checkbox><ui5-button design="Transparent" icon="delete" class="vDel" data-i="${i}" tooltip="Delete"></ui5-button></div>`).join('') || '<p class="muted">None yet.</p>'}
        <ui5-button id="vAdd" icon="add">${k === 'inputs' ? 'Add Input' : k === 'outputs' ? 'Add Output' : 'Add Variable'}</ui5-button><div id="vErr" class="sb-err"></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="vApply">Apply</ui5-button><ui5-button design="Transparent" id="vX">Cancel</ui5-button></div>`;
      const on = (c, ev, fn) => $$(c, d).forEach(el => el.addEventListener(ev, () => fn(rows[+el.dataset.i], el)));
      on('.vName', 'input', (r, el) => { const auto = !r.ident || r.ident === PA.identOf(r.name); r.name = el.value; if (auto) { r.ident = PA.identOf(el.value); const x = el.parentElement.querySelector('.vId'); if (x) x.value = r.ident; } });
      on('.vId', 'input', (r, el) => { r.ident = el.value; }); on('.vDesc', 'input', (r, el) => { r.desc = el.value; });
      on('.vType', 'change', (r, el) => { r.type = el.selectedOption.value; }); on('.vReq', 'change', (r, el) => { r.req = el.checked; }); on('.vList', 'change', (r, el) => { r.list = el.checked; });
      $$('.vDel', d).forEach(el => el.addEventListener('click', () => { rows.splice(+el.dataset.i, 1); draw(); }));
      $('#vAdd', d).addEventListener('click', () => { rows.push({ name: '', ident: '', desc: '', type: 'String', req: false, list: false }); draw(); });
      $('#vX', d).addEventListener('click', close);
      $('#vApply', d).addEventListener('click', () => {
        rows.forEach(r => { r._t = true; }); const bad = rows.find(r => !r.name.trim()); const ids = rows.map(r => r.ident); const dupe = ids.find((x, i) => ids.indexOf(x) !== i);
        if (bad) { draw(); $('#vErr', d).textContent = 'Enter a name for every row.'; return; } if (dupe) { $('#vErr', d).textContent = `The identifier "${dupe}" is used twice.`; return; }
        a.vars[k] = rows.map(({ _t, ...r }) => r); close(); done(p, a);
      });
    };
    draw();
  }
  function attrsDlg(p, a) {
    form({ title: 'Configure Process Attributes', size: 'wide', intro: 'Attributes add business data (for example the order amount) to the process instance so you can filter and monitor by it. Up to 25 attributes.',
      fields: [{ name: 'list', type: 'html', html: () => `<div id="atRows">${a.attrs.map((x, i) => `<div class="pe-arow"><ui5-input class="atL" data-i="${i}" value="${esc(x.label)}" placeholder="Label"></ui5-input><ui5-select class="atT" data-i="${i}">${['String', 'Number', 'Date'].map(t => `<ui5-option ${x.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select><ui5-select class="atV" data-i="${i}">${content(p, a).flatMap(g => g.items).map(it => `<ui5-option value="${esc(it.k)}" ${x.value === it.k ? 'selected' : ''}>${esc(it.k)}</ui5-option>`).join('')}</ui5-select><ui5-button design="Transparent" icon="delete" class="atD" data-i="${i}"></ui5-button></div>`).join('') || '<p class="muted">No attributes yet.</p>'}</div>
        <ui5-button id="atAdd" icon="add" ${a.attrs.length >= 25 ? 'disabled' : ''} data-cb="${cb(() => { const c = content(p, a).flatMap(g => g.items)[0]; a.attrs.push({ id: uid('at'), label: c ? c.l : 'Attribute', type: 'String', value: c ? c.k : '' }); $$('ui5-dialog').forEach(dd => dd.open = false); done(p, a); attrsDlg(p, a); })}">Add Attribute</ui5-button>` }],
      submit: 'Apply', onSubmit: () => {
        $$('.atL').forEach(el => { a.attrs[+el.dataset.i].label = el.value; }); $$('.atT').forEach(el => { a.attrs[+el.dataset.i].type = el.selectedOption.value; }); $$('.atV').forEach(el => { a.attrs[+el.dataset.i].value = el.selectedOption ? el.selectedOption.value : ''; });
        const del = $$('.atD').filter(el => el._del).map(el => +el.dataset.i); a.attrs = a.attrs.filter((x, i) => !del.includes(i)); done(p, a);
      } });
    setTimeout(() => $$('.atD').forEach(el => el.addEventListener('click', () => { el._del = true; el.closest('.pe-arow').style.opacity = .35; })), 100);
  }

  function trigSide(p, a, t, ro, closeP) {
    const set = (k, v) => { t[k] = v; PA.dirty(p, a); };
    const ICON = { Form: 'form', API: 'internet-browser', Event: 'bell', Scheduled: 'fob-watch' };
    const del = ro ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete trigger" data-cb="${cb(() => confirmDlg('Delete Trigger', `Delete the trigger <b>${esc(t.name)}</b>?`, () => { a.triggers = a.triggers.filter(x => x !== t); U.sel[a.id] = null; done(p, a, 'Trigger deleted'); }, 'Delete', true))}"></ui5-button>`;
    let body = fl('Name', `<ui5-input id="trName" value="${esc(t.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('name', el.value))}" data-chg="${cb(() => render())}"></ui5-input>`, { req: true })
      + fl('Identifier', `<ui5-input value="${esc(t.ident || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('ident', el.value))}"></ui5-input>`)
      + fl('Description', `<ui5-textarea rows="3" value="${esc(t.desc || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('desc', el.value))}"></ui5-textarea>`);
    if (t.kind === 'Form') { const f = artOf(p, t.ref); body += fl('Form', f ? `<div class="pe-ref">${PA.kicon(f.kind, 'md')}<b>${esc(f.name)}</b><span class="grow"></span><ui5-button id="trOpen" data-cb="${cb(() => PA.openArt(p, f))}">Open Editor</ui5-button></div>` : '<ui5-message-strip design="Negative" hide-close-button>The form was deleted.</ui5-message-strip>') + (() => { const v = PA.curVer(p); if (!v || v.state !== 'Deployed' || !PA.formLink) return ''; const url = PA.formLink(p, v, a, t); return fl('Form Link', `<div class="pe-row"><ui5-input id="trLink" readonly value="${esc(url)}" style="flex:1"></ui5-input><ui5-button id="trCopy" design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Form link copied'), () => toast('Copy the link from the field')); })}"></ui5-button></div>`) + `<ui5-link href="${esc(url)}">Open the form link</ui5-link>`; })()
      + '<div class="pe-hint">The fields of the start form become process content: map them in later steps. After deployment the form link appears here (open the deployed version): paste it in a browser to start the process. The Triggers tab of the project overview has Open Form too.</div>'; }
    if (t.kind === 'API') body += `<div class="pe-hint">Define what the caller sends under <b>Process Details › Variables › Process Inputs</b>.</div><ui5-button design="Transparent" icon="navigation-right-arrow" data-cb="${cb(() => { U.sel[a.id] = null; U.ptab = 'Variables'; render(); })}">Open Process Panel</ui5-button>`;
    if (t.kind === 'Event') body += fl('Executes', `<ui5-input readonly value="${esc(a.name)}"></ui5-input>`) + fl('Event Object', `<ui5-input readonly value="${esc(t.proj || '')}"></ui5-input>`) + fl('Event', `<ui5-input readonly value="${esc(t.event || '')}"></ui5-input>`);
    if (t.kind === 'Scheduled') body += '<ui5-message-strip design="Information" hide-close-button>Release and deploy the project, then activate and configure the schedule (start date, repeat pattern, time zone) in Control Tower › Environments › Triggers.</ui5-message-strip>';
    return sideHead(`<span class="pa-ki green xl"><ui5-icon name="${ICON[t.kind]}"></ui5-icon></span>`, t.kind === 'Form' ? 'Form Trigger' : t.kind === 'Event' ? 'Event Trigger' : t.kind + ' Trigger', del, closeP) + `<div class="pe-sb">${body}</div>`;
  }

  /* panels per step type */
  const prioSel = (s, ro, set) => `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('prio', el.selectedOption.value))}">${['Low', 'Medium', 'High', 'Very High'].map(x => `<ui5-option ${s.cfg.prio === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select>`;
  function mapping(p, a, s, ro, targets, store) {
    s.cfg[store] = s.cfg[store] || {};
    return targets.length ? targets.map((t, i) => fl(t.key, bindInput(p, a, s, `map_${store}_${i}`, s.cfg[store][t.key], (v, rr) => { s.cfg[store][t.key] = v; PA.dirty(p, a); if (rr) render(); }, { ro, err: t.req && !String(s.cfg[store][t.key] || '').trim() && 'Required' }), { req: t.req })).join('') : '<div class="pe-hint">There is nothing to map.</div>';
  }
  const refBox = (p, f, label = 'Open Editor') => f ? `<div class="pe-ref">${PA.kicon(f.kind, 'md')}<div><b>${esc(f.name)}</b><div class="small muted">${esc(f.kind)}</div></div><span class="grow"></span><ui5-button class="peOpen" data-cb="${cb(() => PA.openArt(p, f))}">${label}</ui5-button></div>` : '<ui5-message-strip design="Negative" hide-close-button>The artifact was deleted. Delete this step or replace it.</ui5-message-strip>';
  const STEP_SIDE = {
    Form: (p, a, s, ro, set, nameF) => formSide(p, a, s, ro, set, nameF),
    Approval: (p, a, s, ro, set, nameF) => formSide(p, a, s, ro, set, nameF),
    Mail: (p, a, s, ro, set, nameF) => { const empty = !String(s.cfg.body || '').replace(/<[^>]+>/g, '').trim();
      return `<div class="pe-sb">${nameF}</div><div class="pe-sb"><h4>Mail Header</h4>${fl('To', bindInput(p, a, s, 'mlTo', s.cfg.to, (v, rr) => set('to', v, rr), { ro, append: true, err: !String(s.cfg.to || '').trim() && 'To is required' }), { req: true, info: 'Separate several addresses with commas. You can use process content, for example the requester of a form.' })}
        ${fl('Subject', bindInput(p, a, s, 'mlSubj', s.cfg.subject, (v, rr) => set('subject', v, rr), { ro, append: true, err: !String(s.cfg.subject || '').trim() && 'Subject is required' }), { req: true, info: 'The subject line of the mail.' })}
        <div class="pe-sech"><ui5-icon name="${U.mlMore ? 'slim-arrow-down' : 'slim-arrow-right'}" interactive data-cb="${cb(() => { U.mlMore = !U.mlMore; render(); })}"></ui5-icon><span>Additional Options</span></div>
        ${U.mlMore ? fl('CC', bindInput(p, a, s, 'mlCc', s.cfg.cc, (v, rr) => set('cc', v, rr), { ro, append: true })) + fl('BCC', bindInput(p, a, s, 'mlBcc', s.cfg.bcc, (v, rr) => set('bcc', v, rr), { ro, append: true })) + fl('Reply To', bindInput(p, a, s, 'mlRe', s.cfg.reply, (v, rr) => set('reply', v, rr), { ro })) : ''}</div>
        <div class="pe-sb"><h4>Mail Body</h4><ui5-button id="mlBody" class="pa-wide" data-cb="${cb(() => mailDlg(p, a, s, ro))}">Open Mail Body Editor</ui5-button>
        <ui5-message-strip design="${empty ? 'Negative' : 'Positive'}" hide-close-button>${empty ? 'Mail Body is empty' : 'Mail Body has content. Open the editor to view.'}</ui5-message-strip>
        <div class="pe-hint">Mails are sent with the mail server configured in Control Tower › Mail Server (destination sap_process_automation_mail).</div></div>`; },
    Notification: (p, a, s, ro, set, nameF) => { const tpl = artOf(p, s.cfg.tpl); const vars = tpl ? PA.tplVars(tpl) : [];
      return `<div class="pe-sb">${nameF}${fl('Notification Template', `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('tpl', el.selectedOption.value, true))}"><ui5-option value="">Select a template</ui5-option>${p.artifacts.filter(x => x.kind === 'Notification Template').map(x => `<ui5-option value="${x.id}" ${s.cfg.tpl === x.id ? 'selected' : ''}>${esc(x.name)}</ui5-option>`).join('')}</ui5-select>`, { req: true })}${tpl ? refBox(p, tpl) : ''}
        ${vars.length ? `<h4>Review and map the following variables</h4>${mapping(p, a, s, ro, vars.map(v => ({ key: v, req: false })), 'vmap')}` : ''}
        <h4>Recipients</h4>${fl('Users', bindInput(p, a, s, 'nUsers', s.cfg.users, (v, rr) => set('users', v, rr), { ro, append: true, ph: 'e-mail addresses, comma separated' }))}${fl('Groups', bindInput(p, a, s, 'nGroups', s.cfg.groups, (v, rr) => set('groups', v, rr), { ro, append: true }))}</div>`; },
    Decision: (p, a, s, ro, set, nameF) => { const d = artOf(p, s.ref); return `<div class="pe-sb">${nameF}${refBox(p, d)}${d ? `<h4>Inputs</h4>${mapping(p, a, s, ro, (d.inputs || []).map(i => ({ key: i.name, req: true })), 'map')}<h4>Output</h4><div class="pe-hint">${esc(d.out ? `${d.out.name} (${d.out.type}${d.out.list ? ', list' : ''})` : 'The decision has no output yet. Define it in the decision editor.')}</div>` : ''}</div>`; },
    Automation: (p, a, s, ro, set, nameF) => { const d = artOf(p, s.ref); const io = (d && d.io) || { in: [], out: [] };
      return `<div class="pe-sb">${nameF}${refBox(p, d)}${fl('Run On', `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('agent', el.selectedOption.value))}">${['Any available agent', ...(B().agentGroups || []).map(g => 'Agent group: ' + g.name)].map(x => `<ui5-option ${s.cfg.agent === x ? 'selected' : ''}>${esc(x)}</ui5-option>`).join('')}</ui5-select>`, { hint: 'A Desktop Agent registered in an environment where the project is deployed runs the automation (unattended).' })}
        <h4>Inputs</h4>${mapping(p, a, s, ro, io.in.map(i => ({ key: i.name, req: !!i.req })), 'map')}<h4>Outputs</h4>${io.out.map(o => `<div class="pe-var">${esc(o.name)} <span class="small muted">${esc(o.type)}</span></div>`).join('') || '<div class="pe-hint">No outputs.</div>'}</div>`; },
    Action: (p, a, s, ro, set, nameF) => { const ac = actionOf(s); const x = (B().actions || []).find(y => y.id === s.cfg.proj); const tab = U.atab || 'General';
      if (!ac) return `<div class="pe-sb">${nameF}<ui5-message-strip design="Negative" hide-close-button>The action is no longer in the library.</ui5-message-strip></div>`;
      const dv = p.envVars.filter(v => v.type === 'Destination');
      const gen = `${nameF}<div class="pe-ref">${ico('connected', 'pink', 'md')}<div><b>${esc(ac.name)}</b><div class="small"><span class="ac-m ${MC[ac.method] || ''}">${esc(ac.method)}</span> <span class="mono">${esc(ac.path)}</span></div><div class="small muted">${esc(x.name)}</div></div></div>
        ${fl('Destination Variable', `<div class="pe-row"><ui5-select id="acDest" ${ro ? 'disabled' : ''} ${!s.cfg.dest ? 'value-state="Negative"' : ''} data-chg="${cb(el => set('dest', el.selectedOption.value, true))}"><ui5-option value="">Select a variable</ui5-option>${dv.map(v => `<ui5-option value="${esc(v.ident)}" ${s.cfg.dest === v.ident ? 'selected' : ''}>${esc(v.ident)}</ui5-option>`).join('')}</ui5-select>${ro ? '' : `<ui5-button id="acNewVar" data-cb="${cb(() => PA.varDlg(p, v => { s.cfg.dest = v.ident; done(p, a, 'Destination variable created. You choose the real destination when you deploy.'); }))}">Create Variable</ui5-button>`}</div>`, { req: true, hint: 'The variable is set to a destination of the subaccount when the project is deployed.' })}
        <ui5-checkbox text="Run step on behalf of a user" ${s.cfg.behalf ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => set('behalf', el.checked, true))}"></ui5-checkbox>${s.cfg.behalf ? fl('User', bindInput(p, a, s, 'acBeh', s.cfg.behalfUser, (v, rr) => set('behalfUser', v, rr), { ro })) + '<div class="pe-hint">Needed when the destination uses principal propagation: the action runs with this user\'s identity.</div>' : ''}
        <ui5-checkbox text="Add an error handler (catch action errors)" ${s.cfg.catch ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => { s.cfg.catch = el.checked; normStep(p, s); done(p, a); })}"></ui5-checkbox><div class="pe-hint">Adds an Error branch that runs when the call fails (for example HTTP 4xx or 5xx) instead of putting the instance into Erroneous status.</div>`;
      const body = tab === 'General' ? gen : tab === 'Input' ? mapping(p, a, s, ro, actionInputs(ac), 'map') : `${flat((ac.outputs[ac.out] || { body: [] }).body).map(k => `<div class="pe-var">${esc(k)}</div>`).join('') || '<div class="pe-hint">No output body.</div>'}<div class="pe-var">Status Code</div>`;
      return ptabs(['General', 'Input', 'Output'], tab, t2 => { U.atab = t2; render(); }) + `<div class="pe-sb">${body}</div>`; },
    Subprocess: (p, a, s, ro, set, nameF) => { const sp = s.cfg.proc && (artOf(p, s.cfg.proc) || B().projects.flatMap(x => x.artifacts || []).find(y => y.id === s.cfg.proc));
      return `<div class="pe-sb">${nameF}${s.cfg.wf ? fl('Workflow Definition ID', `<ui5-input value="${esc(s.cfg.wf)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('wf', el.value))}"></ui5-input>`) : refBox(p, sp && !s.cfg.ext ? sp : null) }
        ${sp ? `<h4>Inputs</h4>${mapping(p, a, s, ro, (sp.vars || { inputs: [] }).inputs.map(i => ({ key: i.name, req: !!i.req })), 'map')}` : ''}
        <ui5-checkbox text="Run in parallel" ${s.cfg.par ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => set('par', el.checked, true))}"></ui5-checkbox>
        ${s.cfg.par ? fl('Items', bindInput(p, a, s, 'spItems', s.cfg.items, (v, rr) => set('items', v, rr), { ro, ph: 'A list variable' }), { req: true, hint: 'One subprocess instance is started per item of this list.' }) + fl('End Condition (optional)', bindInput(p, a, s, 'spEnd', s.cfg.end, (v, rr) => set('end', v, rr), { ro, ph: 'e.g. ${Decision} is equal to reject' }), { hint: 'When it is true for a finished instance, the remaining instances are canceled.' }) : ''}</div>`; },
    'Script Task': (p, a, s, ro, set, nameF) => `<div class="pe-sb">${nameF}${fl('Description', `<ui5-textarea rows="2" value="${esc(s.cfg.desc || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('desc', el.value))}"></ui5-textarea>`)}<ui5-button id="scOpen" class="pa-wide" data-cb="${cb(() => scriptDlg(p, a, s, ro))}">Open Script Editor</ui5-button><pre class="pe-code">${esc((s.cfg.code || '').split('\n').slice(0, 8).join('\n'))}</pre><div class="pe-hint">A script task runs JavaScript on the process context ($.context) when the process reaches it, for example to transform data for an action.</div></div>`,
    Placeholder: (p, a, s, ro, set, nameF) => `<div class="pe-sb">${nameF}${fl('Step Type', `<ui5-select id="phType" ${ro ? 'disabled' : ''} data-chg="${cb(el => set('ptype', el.selectedOption.value, true))}">${['Action', 'Form', 'Approval', 'Decision', 'Subprocess', 'Mail', 'Generic'].map(x => `<ui5-option ${s.cfg.ptype === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select>`)}
      ${s.cfg.ptype !== 'Generic' && !ro ? `<ui5-button id="phRep" design="Emphasized" data-cb="${cb(() => replacePh(p, a, s))}">Replace With ${esc(s.cfg.ptype)}</ui5-button>` : '<div class="pe-hint">Choose a step type to replace the placeholder.</div>'}
      ${fl('Description', `<ui5-textarea rows="3" value="${esc(s.cfg.desc || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('desc', el.value))}"></ui5-textarea>`)}<ui5-message-strip design="Critical" hide-close-button>You cannot release a process that has a placeholder in it.</ui5-message-strip></div>`,
    Condition: (p, a, s, ro, set, nameF) => `<div class="pe-sb">${nameF}<h4>Branches</h4>${s.branches.map((b, i) => `<div class="pe-bitem ${U.bsel === b.id ? 'on' : ''}"><span class="pe-bl">If</span><b>${esc(b.name)}</b><span class="small muted">${esc(ruleText(b))}</span><span class="grow"></span>${ro ? '' : `<ui5-button class="cdEdit" data-cb="${cb(() => condDlg(p, a, s, b))}">Edit Condition</ui5-button>${s.branches.length > 1 ? `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => confirmDlg('Delete Branch', `Delete branch <b>${esc(b.name)}</b> and its steps?`, () => { s.branches.splice(i, 1); done(p, a); }, 'Delete', true))}"></ui5-button>` : ''}`}</div>`).join('')}
      <div class="pe-bitem"><span class="pe-bl def">Default</span><span class="small muted">Runs when no condition applies</span></div>${ro ? '' : `<ui5-button id="cdAdd" icon="add" ${s.branches.length >= 10 ? 'disabled' : ''} data-cb="${cb(() => { const b = { id: uid('b'), name: `If ${s.branches.length + 1}`, groups: [{ mode: 'All', rules: [{ l: '', op: 'is equal to', r: '' }] }], steps: [] }; s.branches.push(b); done(p, a); condDlg(p, a, s, b); })}">Add Branch</ui5-button><div class="pe-hint">Up to 10 branches. Conditions are checked from top to bottom; the first that applies wins.</div>`}</div>`,
    Branch: (p, a, s, ro, set, nameF) => `<div class="pe-sb">${nameF}<h4>Branches</h4>${s.branches.map((b, i) => `<div class="pe-bitem"><ui5-input value="${esc(b.name)}" ${ro ? 'readonly' : ''} data-inp="${cb(el => { b.name = el.value; PA.dirty(p, a); })}" data-chg="${cb(() => render())}"></ui5-input>${ro || s.branches.length <= 2 ? '' : `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { s.branches.splice(i, 1); done(p, a); })}"></ui5-button>`}</div>`).join('')}
      ${ro ? '' : `<ui5-button icon="add" ${s.branches.length >= 10 ? 'disabled' : ''} data-cb="${cb(() => { s.branches.push({ id: uid('b'), name: `Branch ${s.branches.length + 1}`, steps: [] }); done(p, a); })}">Add Branch</ui5-button>`}<div class="pe-hint">All branches run at the same time. The process continues after the branch when every branch is complete. Up to 10 branches.</div></div>`,
    'Wait for Duration': (p, a, s, ro, set, nameF) => { const k = s.cfg.kind || 'Static'; const units = ['Minutes', 'Hours', 'Days', 'Months', 'Years'];
      return `<div class="pe-sb">${nameF}<h4>Duration</h4><div>${['Static', 'Dynamic', 'Reference Date'].map(x => `<ui5-radio-button name="wdK" text="${x}" ${k === x ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(() => set('kind', x, true))}"></ui5-radio-button>`).join('')}</div>
        ${k === 'Static' ? `<div class="pe-row">${fl('Value', `<ui5-step-input id="wdVal" min="1" max="999" value="${esc(s.cfg.val || 1)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => set('val', +el.value, true))}"></ui5-step-input>`, { req: true })}${fl('Unit', `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('unit', el.selectedOption.value))}">${units.map(u => `<ui5-option ${s.cfg.unit === u ? 'selected' : ''}>${u}</ui5-option>`).join('')}</ui5-select>`)}</div><div class="pe-hint">An integer between 1 and 999. The wait starts when the process reaches this step.</div>`
        : k === 'Dynamic' ? fl('Duration from process content', bindInput(p, a, s, 'wdDyn', s.cfg.dyn, (v, rr) => set('dyn', v, rr), { ro }), { hint: 'A number from a form or variable, in the unit below.' }) + fl('Unit', `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('unit', el.selectedOption.value))}">${units.map(u => `<ui5-option ${s.cfg.unit === u ? 'selected' : ''}>${u}</ui5-option>`).join('')}</ui5-select>`)
        : fl('Reference Date', bindInput(p, a, s, 'wdRef', s.cfg.ref, (v, rr) => set('ref', v, rr), { ro }), { hint: 'The process waits until this date, for example the start date of a leave request.' })}</div>`; },
    'Wait for an API Call': (p, a, s, ro, set, nameF) => `<div class="pe-sb">${nameF}${fl('Identifier', `<ui5-input value="${esc(s.cfg.ident || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('ident', el.value))}"></ui5-input>`, { req: true })}${fl('Description', `<ui5-textarea rows="2" value="${esc(s.cfg.desc || '')}" ${ro ? 'readonly' : ''} data-inp="${cb(el => set('desc', el.value))}"></ui5-textarea>`)}
      <div class="pe-hint">The process pauses here until an external system sends:</div><pre class="pe-code">POST /workflow/rest/v1/messages
{ "definitionId": "${esc(s.cfg.ident || '')}",
  "businessKey": "&lt;business key of the instance&gt;",
  "context": { } }</pre></div>`,
  };
  function formSide(p, a, s, ro, set, nameF) {
    const f = artOf(p, s.ref); const tab = U.ftab || 'General'; const isAp = s.type === 'Approval';
    let body = '';
    if (tab === 'General') body = nameF + refBox(p, f)
      + fl('Subject', bindInput(p, a, s, 'fmSubj', s.cfg.subject, (v, rr) => set('subject', v, rr), { ro, append: true, err: !String(s.cfg.subject || '').trim() && 'Subject is required' }), { req: true, info: 'The subject of the task in My Inbox, for example: Approve sales order ${orderId}.' })
      + fl('Description', bindInput(p, a, s, 'fmDesc', s.cfg.desc, (v, rr) => set('desc', v, rr), { ro, append: true }))
      + fl('Priority', prioSel(s, ro, set))
      + (isAp ? `<div class="pe-row"><ui5-switch ${s.cfg.actions ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(el => set('actions', el.checked))}"></ui5-switch><ui5-label>Enable Actions</ui5-label></div><div class="pe-hint">Shows Approve and Reject directly in SAP Task Center.</div>` : '')
      + `<h4>Recipients</h4>${fl('Users', bindInput(p, a, s, 'fmUsers', s.cfg.users, (v, rr) => set('users', v, rr), { ro, append: true, ph: 'e-mail addresses, comma separated', err: !String(s.cfg.users || '').trim() && !String(s.cfg.groups || '').trim() && 'Enter at least one user or group' }), { info: 'Users get the task in My Inbox. Use process content to pick a user from earlier data, for example the requester.' })}
        ${fl('Groups', bindInput(p, a, s, 'fmGroups', s.cfg.groups, (v, rr) => set('groups', v, rr), { ro, append: true, ph: 'Group names from the identity provider' }))}
        ${fl('Due Date', `<div class="pe-row"><ui5-step-input min="0" max="999" value="${esc(s.cfg.due || 0)}" ${ro ? 'readonly' : ''} data-chg="${cb(el => set('due', +el.value))}"></ui5-step-input><ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('dueU', el.selectedOption.value))}">${['Hours', 'Days'].map(u => `<ui5-option ${(s.cfg.dueU || 'Days') === u ? 'selected' : ''}>${u}</ui5-option>`).join('')}</ui5-select></div>`, { hint: '0 means no due date.' })}
        ${fl('Notification Template', `<ui5-select ${ro ? 'disabled' : ''} data-chg="${cb(el => set('ntpl', el.selectedOption.value))}"><ui5-option value="">Default notification</ui5-option>${p.artifacts.filter(x => x.kind === 'Notification Template').map(x => `<ui5-option value="${x.id}" ${s.cfg.ntpl === x.id ? 'selected' : ''}>${esc(x.name)}</ui5-option>`).join('')}</ui5-select>`)}`;
    if (tab === 'Inputs') body = f ? `<div class="pe-hint">Prefill the form with process content. Mapped fields show the value to the recipient.</div>${mapping(p, a, s, ro, PA.formFields(f).map(x => ({ key: x.label, req: false })), 'map')}` : '';
    if (tab === 'Custom Attributes') body = `<div class="pe-hint">Custom attributes add business data (for example Project ID) to the task. They appear as filters in My Inbox and SAP Task Center.</div>${(s.cfg.cattr || []).map((x, i) => `<div class="pe-row"><ui5-input value="${esc(x.label)}" placeholder="Label" ${ro ? 'readonly' : ''} data-inp="${cb(el => { x.label = el.value; PA.dirty(p, a); })}"></ui5-input>${bindInput(p, a, s, 'ca' + i, x.value, (v, rr) => { x.value = v; PA.dirty(p, a); if (rr) render(); }, { ro })}</div>`).join('')}${ro ? '' : `<ui5-button icon="add" data-cb="${cb(() => { (s.cfg.cattr = s.cfg.cattr || []).push({ label: '', value: '' }); done(p, a); })}">Add Attribute</ui5-button>`}`;
    return ptabs(['General', 'Inputs', 'Custom Attributes'], tab, t => { U.ftab = t; render(); }) + `<div class="pe-sb">${body}</div>`;
  }
  const ruleText = b => b.groups.map(g => g.rules.filter(r => r.l).map(r => `${r.l.split(' › ').pop()} ${r.op} ${r.r}`).join(g.mode === 'All' ? ' and ' : ' or ')).filter(Boolean).join(' AND ') || 'No condition yet';
  function condDlg(p, a, s, b) {
    const work = JSON.parse(JSON.stringify(b)); const items = content(p, a, s.id).flatMap(g => g.items);
    const { d, close } = dialogShell('Condition Editor', 'xl');
    const draw = () => {
      d.innerHTML = `${fl('Branch Label', `<ui5-input id="ceName" value="${esc(work.name)}"></ui5-input>`, { req: true })}
        ${work.groups.map((g, gi) => `${gi ? '<div class="pe-and">AND</div>' : ''}<div class="pe-cgrp"><div class="pe-row">Process if <ui5-select class="ceMode" data-g="${gi}">${['All', 'Any'].map(m => `<ui5-option ${g.mode === m ? 'selected' : ''}>${m}</ui5-option>`).join('')}</ui5-select> of the following conditions are met<span class="grow"></span>${work.groups.length > 1 ? `<ui5-button design="Transparent" icon="delete" class="ceDelG" data-g="${gi}" tooltip="Delete group"></ui5-button>` : ''}</div>
          ${g.rules.map((r, ri) => `<div class="pe-crow"><ui5-select class="ceL" data-g="${gi}" data-r="${ri}" ${!r.l ? 'value-state="Negative"' : ''}><ui5-option value="">Select process content</ui5-option>${items.map(it => `<ui5-option value="${esc(it.k)}" ${r.l === it.k ? 'selected' : ''}>${esc(it.k)}</ui5-option>`).join('')}</ui5-select>
            <ui5-select class="ceOp" data-g="${gi}" data-r="${ri}">${OPS.map(o => `<ui5-option ${r.op === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select>
            <ui5-input class="ceR" data-g="${gi}" data-r="${ri}" value="${esc(r.r)}" placeholder="Value" ${/empty/.test(r.op) ? 'disabled' : ''}></ui5-input><ui5-button design="Transparent" icon="delete" class="ceDel" data-g="${gi}" data-r="${ri}" ${g.rules.length < 2 ? 'disabled' : ''}></ui5-button></div>`).join('')}
          <ui5-button design="Transparent" icon="add" class="ceAdd" data-g="${gi}">Add Condition</ui5-button></div>`).join('')}
        <ui5-button id="ceAddG" icon="add">Add Group</ui5-button><div id="ceErr" class="sb-err"></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="ceApply">Apply</ui5-button><ui5-button design="Transparent" id="ceX">Cancel</ui5-button></div>`;
      const R = el => work.groups[+el.dataset.g].rules[+el.dataset.r];
      $('#ceName', d).addEventListener('input', e => { work.name = e.target.value; });
      $$('.ceMode', d).forEach(el => el.addEventListener('change', () => { work.groups[+el.dataset.g].mode = el.selectedOption.value; }));
      $$('.ceL', d).forEach(el => el.addEventListener('change', () => { R(el).l = el.selectedOption.value; draw(); }));
      $$('.ceOp', d).forEach(el => el.addEventListener('change', () => { R(el).op = el.selectedOption.value; draw(); }));
      $$('.ceR', d).forEach(el => el.addEventListener('input', () => { R(el).r = el.value; }));
      $$('.ceDel', d).forEach(el => el.addEventListener('click', () => { work.groups[+el.dataset.g].rules.splice(+el.dataset.r, 1); draw(); }));
      $$('.ceDelG', d).forEach(el => el.addEventListener('click', () => { work.groups.splice(+el.dataset.g, 1); draw(); }));
      $$('.ceAdd', d).forEach(el => el.addEventListener('click', () => { work.groups[+el.dataset.g].rules.push({ l: '', op: 'is equal to', r: '' }); draw(); }));
      $('#ceAddG', d).addEventListener('click', () => { work.groups.push({ mode: 'Any', rules: [{ l: '', op: 'is equal to', r: '' }] }); draw(); });
      $('#ceX', d).addEventListener('click', close);
      $('#ceApply', d).addEventListener('click', () => { if (!work.name.trim()) { $('#ceErr', d).textContent = 'Enter a branch label.'; return; } Object.assign(b, { name: work.name, groups: work.groups }); close(); done(p, a); });
    };
    draw();
  }
  function replacePh(p, a, s) {
    const f = find(a.steps, s.id); const T = s.cfg.ptype;
    const swap = n => { n.name = n.name || s.name; normStep(p, n); f.list.splice(f.i, 1, n); U.sel[a.id] = n.id; done(p, a, 'Placeholder replaced'); };
    if (T === 'Mail') return swap(mk('Mail', 'Send Mail'));
    const kind = { Form: 'Form', Approval: 'Approval Form', Decision: 'Decision' }[T];
    if (kind) return PA.createDlg(p, kind, x => swap(mk(T === 'Approval' ? 'Approval' : T, x.name, { ref: x.id })));
    if (T === 'Action') return actionLib(p, a, false, n => swap(n));
    if (T === 'Subprocess') { const own = p.artifacts.filter(x => x.kind === 'Process' && x.id !== a.id); if (!own.length) { toast('Create another process in this project first'); return; } return form({ title: 'Replace With Subprocess', size: 'sm', fields: [{ name: 'proc', label: 'Process', type: 'select', req: true, options: own.map(x => ({ v: x.id, l: x.name })) }], submit: 'Replace', onSubmit: x => swap(mk('Subprocess', own.find(o => o.id === x.proc).name, { cfg: { proc: x.proc } })) }); }
  }

  /* mail body editor with value binding */
  const ALLOWED = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'A', 'OL', 'UL', 'LI', 'BR', 'DIV', 'P', 'SPAN', 'BLOCKQUOTE'];
  function clean(html) {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    (function walkN(n) { [...n.children].forEach(c => { if (!ALLOWED.includes(c.tagName)) { c.replaceWith(...c.childNodes); } else { [...c.attributes].forEach(at => { if (!['href', 'class', 'data-k', 'contenteditable'].includes(at.name) || (at.name === 'href' && !/^(https?:|mailto:)/i.test(at.value))) c.removeAttribute(at.name); }); walkN(c); } }); })(doc.body.firstChild);
    return doc.body.firstChild.innerHTML;
  }
  const tok = k => `<span class="pe-tok" contenteditable="false" data-k="${esc(k)}">${PA.CHEV}${esc(k.split(' › ').pop())}<span class="pe-tokx">✕</span></span>`;
  function mailDlg(p, a, s, ro) {
    let q = ''; const { d, close } = dialogShell('Edit Mail Body', 'xl');
    const g = content(p, a, s.id); const open = { [g[0] && g[0].group]: true };
    const tree = () => g.map(x => ({ x, items: x.items.filter(it => !q || it.l.toLowerCase().includes(q.toLowerCase())) })).filter(y => y.items.length).map(({ x, items }) => `<div class="pe-tg"><div class="pe-tgh" data-g="${esc(x.group)}"><ui5-icon name="${open[x.group] || q ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon>${ico(x.icon, x.icon === 'chev' ? 'teal' : 'purple', 'md')}<span>${esc(x.group)}</span></div>${open[x.group] || q ? items.map(it => `<div class="pe-ti"><span class="pe-chip" data-k="${esc(it.k)}" title="Insert">${it.t === 'Number' ? '#' : 'T'} ${esc(it.l)}</span></div>`).join('') : ''}</div>`).join('');
    d.innerHTML = `<div class="pe-mail"><div class="pe-mtree"><h4>Value Binding</h4><ui5-input id="mbQ" class="pa-wide" placeholder="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><div id="mbTree">${tree()}</div></div>
      <div class="pe-medit"><div class="pe-mtool">${[['bold', 'bold-text'], ['italic', 'italic-text'], ['underline', 'underline-text'], ['strikeThrough', 'strikethrough'], ['createLink', 'chain-link'], ['insertOrderedList', 'numbered-text'], ['insertUnorderedList', 'bullet-text'], ['indent', 'indent'], ['outdent', 'outdent']].map(([c, i]) => `<ui5-button design="Transparent" icon="${i}" data-c="${c}" tooltip="${c}" ${ro ? 'disabled' : ''}></ui5-button>`).join('')}</div>
      <div id="mbBody" class="pe-mbody" contenteditable="${ro ? 'false' : 'true'}">${String(s.cfg.body || '').replace(/\$\{([^}]+)\}/g, (m, k) => tok(k))}</div></div></div>
      <div slot="footer" class="dlg-foot">${ro ? '' : '<ui5-button design="Emphasized" id="mbApply">Apply</ui5-button>'}<ui5-button design="Transparent" id="mbX">Cancel</ui5-button></div>`;
    const body = $('#mbBody', d); let range = null;
    body.addEventListener('keyup', () => { const sel = getSelection(); if (sel.rangeCount) range = sel.getRangeAt(0); }); body.addEventListener('mouseup', () => { const sel = getSelection(); if (sel.rangeCount) range = sel.getRangeAt(0); });
    body.addEventListener('click', e => { if (e.target.classList.contains('pe-tokx')) e.target.parentElement.remove(); });
    const bindTree = () => { $$('.pe-tgh', d).forEach(el => el.addEventListener('click', () => { open[el.dataset.g] = !open[el.dataset.g]; $('#mbTree', d).innerHTML = tree(); bindTree(); }));
      $$('.pe-chip', d).forEach(el => el.addEventListener('click', () => { if (ro) return; body.focus(); const sel = getSelection(); if (range) { sel.removeAllRanges(); sel.addRange(range); } document.execCommand('insertHTML', false, tok(el.dataset.k) + '&nbsp;'); })); };
    bindTree();
    $('#mbQ', d).addEventListener('input', e => { q = e.target.value; $('#mbTree', d).innerHTML = tree(); bindTree(); });
    $$('.pe-mtool ui5-button', d).forEach(el => el.addEventListener('click', () => { body.focus(); if (range) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); } if (el.dataset.c === 'createLink') { form({ title: 'Insert Link', size: 'sm', fields: [{ name: 'url', label: 'URL', req: true, value: 'https://', validate: x => /^(https?:|mailto:)/.test(x) ? '' : 'Use http, https or mailto' }], submit: 'Insert', onSubmit: x => { body.focus(); if (range) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); } document.execCommand('createLink', false, x.url); } }); return; } document.execCommand(el.dataset.c); }));
    $('#mbX', d).addEventListener('click', close);
    $('#mbApply', d)?.addEventListener('click', () => { const c = body.cloneNode(true); $$('.pe-tok', c).forEach(t => t.replaceWith('${' + t.dataset.k + '}')); s.cfg.body = clean(c.innerHTML); close(); done(p, a); });
  }

  /* script task editor with a test run */
  const SAMPLE = `/*
 * Script task: runs when the process reaches this step.
 * $.context  - the process context (inputs, form data, step outputs)
 * $.info     - process instance information (workflowInstanceId, workflowDefinitionId, startedBy)
 */
var total = 0;
var items = $.context.items || [];
for (var i = 0; i < items.length; i++) {
  total = total + items[i].price * items[i].quantity;
}
$.context.orderTotal = total;
$.context.needsApproval = total > 1000;`;
  function scriptDlg(p, a, s, ro) {
    const g = content(p, a, s.id);
    let out = ''; const sample = s.cfg.sample || JSON.stringify({ items: [{ price: 450, quantity: 2 }, { price: 120, quantity: 1 }] }, null, 2);
    const { d, close } = dialogShell(`Script Task: ${s.name}`, 'xl');
    const draw = () => {
      d.innerHTML = `<div class="pe-script"><div class="pe-mtree"><h4>Process Data</h4>${g.map(x => `<div class="pe-tgh">${esc(x.group)}</div>${x.items.map(it => `<div class="pe-ti"><span class="pe-chip sc" data-k="${esc('$.context.' + PA.identOf(x.group) + '.' + PA.identOf(it.l))}">${esc(it.l)}</span></div>`).join('')}`).join('')}</div>
        <div class="pe-medit"><ui5-textarea id="scCode" class="mono pe-codeta" rows="16" ${ro ? 'readonly' : ''} value="${esc(s.cfg.code || '')}"></ui5-textarea>
        <div class="pe-row"><b>Test</b><span class="grow"></span><ui5-button id="scTest" icon="play">Run Test</ui5-button></div>
        <div class="pe-row pe-top"><div class="pe-grow"><ui5-label>Sample $.context (JSON)</ui5-label><ui5-textarea id="scIn" class="mono" rows="6" value="${esc(sample)}"></ui5-textarea></div><div class="pe-grow"><ui5-label>Result</ui5-label><pre id="scOut" class="pe-code">${esc(out || 'Run a test to see the context after the script.')}</pre></div></div></div></div>
        <div slot="footer" class="dlg-foot">${ro ? '' : '<ui5-button design="Emphasized" id="scApply">Apply</ui5-button>'}<ui5-button design="Transparent" id="scX">Cancel</ui5-button></div>`;
      $$('.pe-chip.sc', d).forEach(el => el.addEventListener('click', () => { const ta = $('#scCode', d); ta.value = ta.value + '\n' + el.dataset.k; }));
      $('#scTest', d).addEventListener('click', () => {
        const code = $('#scCode', d).value; let ctx;
        try { ctx = JSON.parse($('#scIn', d).value); } catch (e) { out = 'The sample context is not valid JSON: ' + e.message; $('#scOut', d).textContent = out; return; }
        const logs = []; const $ctx = { context: ctx, info: { workflowInstanceId: guid(), workflowDefinitionId: `${p.name}.${a.ident}`.toLowerCase(), startedBy: ME() } };
        try { new Function('$', 'console', '"use strict";\n' + code)($ctx, { log: (...x) => logs.push(x.map(String).join(' ')) }); out = (logs.length ? 'Log:\n' + logs.join('\n') + '\n\n' : '') + 'Context after the script:\n' + JSON.stringify($ctx.context, null, 2); }
        catch (e) { out = `Error: ${e.message}`; }
        s.cfg.sample = $('#scIn', d).value; $('#scOut', d).textContent = out;
      });
      $('#scX', d).addEventListener('click', close);
      $('#scApply', d)?.addEventListener('click', () => { s.cfg.code = $('#scCode', d).value; close(); done(p, a); });
    };
    draw();
  }

  /* drag a node onto a + to move it */
  document.addEventListener('dragstart', e => { const n = e.target.closest && e.target.closest('.pe-node[draggable=true]'); if (n) { e.dataTransfer.setData('text/pe-step', n.dataset.id); e.dataTransfer.effectAllowed = 'move'; } });
  document.addEventListener('dragover', e => { const t = e.target.closest && e.target.closest('.pe-plus'); if (t && [...e.dataTransfer.types].includes('text/pe-step')) { e.preventDefault(); t.classList.add('over'); } });
  document.addEventListener('dragleave', e => { const t = e.target.closest && e.target.closest('.pe-plus'); if (t) t.classList.remove('over'); });
  document.addEventListener('drop', e => {
    const t = e.target.closest && e.target.closest('.pe-plus'); const id = e.dataTransfer.getData('text/pe-step'); if (!t || !id) return; e.preventDefault();
    const [pid, aid] = (location.hash.match(/project\/([^/]+)\/([^/?]+)/) || []).slice(1); const p = PA.P(pid); const a = p && p.artifacts.find(x => x.id === aid); if (!a) return;
    const m = t.dataset.drop.match(/^(.*):(\d+)$/); const key = m[1]; let idx = +m[2];
    const target = key === 'main' ? a.steps : (() => { const [sid, li] = key.split(':'); const f = find(a.steps, sid); return f && lists(f.s)[+li][1]; })();
    const f = find(a.steps, id); if (!f || !target) return;
    if (lists(f.s).some(l => find(l[1], key.split(':')[0]))) { toast("A step can't be moved into its own branches"); return; }
    if (f.list === target && f.i < idx) idx--;
    f.list.splice(f.i, 1); target.splice(idx, 0, f.s); done(p, a, `${f.s.name} moved`);
  });

  /* ---------- running a deployed process from its start form (Triggers tab › Open Form) ---------- */
  PA.runForm = (p, v, a0, t) => {
    const arts = v.snap || p.artifacts; const a = arts.find(x => x.id === a0.id) || a0; const f = arts.find(x => x.id === t.ref);
    if (!f) { toast('The start form is missing'); return; }
    PA.fillForm(f, `${f.name}`, 'Submit', vals => {
      const env = (v.envs || [])[0] || 'Public'; const at = Date.now(); const id = guid();
      const ctx = { startEvent: vals }; const logs = [{ t: 'Workflow Started', at, by: ME() }]; const tasks = [];
      let status = 'Completed';
      for (const s of a.steps) {
        if (s.type === 'Form' || s.type === 'Approval') { const subj = String(s.cfg.subject || s.name).replace(/\$\{([^}]+)\}/g, (m, k) => vals[k.split(' › ').pop()] ?? k.split(' › ').pop()); tasks.push({ id: guid(), subject: subj, status: 'READY', processor: '', users: String(s.cfg.users || '').split(',').map(x => x.trim()).filter(Boolean), groups: String(s.cfg.groups || '').split(',').map(x => x.trim()).filter(Boolean), created: at + 2e3 }); logs.push({ t: `Task "${s.name}" created`, at: at + 2e3 }); status = 'Running'; break; }
        if (s.type === 'Mail') logs.push({ t: `Mail "${s.cfg.subject || s.name}" sent`, at: at + 1e3 });
        else if (s.type === 'Decision') logs.push({ t: `Decision "${s.name}" executed`, at: at + 1e3 });
        else if (s.type === 'Action') logs.push({ t: `Action "${s.name}" called`, at: at + 1e3 });
        else if (s.type === 'Script Task') logs.push({ t: `Script task "${s.name}" executed`, at: at + 1e3 });
        else if (['Automation', 'Wait for Duration', 'Wait for an API Call', 'Condition', 'Branch', 'Subprocess'].includes(s.type)) { logs.push({ t: `${s.type} "${s.name}" started`, at: at + 1e3 }); status = 'Running'; break; }
      }
      if (status === 'Completed') logs.push({ t: 'Workflow Completed', at: at + 3e3 });
      B().instances.unshift({ id, name: a.name, subject: a.subject ? String(a.subject).replace(/\$\{[^}]+\}/g, '').trim() || a.name : a.name, status, env, started: at, by: ME(), project: p.name, version: v.v, def: `${p.name.toLowerCase()}.${a.name.replace(/\W+/g, '').toLowerCase()}`, ctx, logs, tasks, completed: status === 'Completed' ? at + 3e3 : null, root: id, parent: '', kind: 'Process', bk: '' });
      save(); toast(status === 'Running' ? 'Request submitted. The process is running; see Monitoring.' : 'Request submitted. The process completed.');
    });
  };
})();
