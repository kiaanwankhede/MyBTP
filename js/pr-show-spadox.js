/* Show me scripts: SAP Build Process Automation with Document AI (spa-dox-*). The project Invoice Approval with its start form,
   the automation that reads an invoice with a document template, the decision that finds the approver, the approval and
   notification forms, then release, deploy, the form link, My Inbox and monitoring. Every click is on the MyBTP screens.
   Helpers from pr-show-genai.js (PR.SH) and pr-show-docai.js (PR.SH.daiDraw: a box in the Document AI preview). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH || !PR.SH.daiDraw) return;
  const { onlyIf } = PR.SH; const draw = PR.SH.daiDraw; const L = PR.L;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0; };
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 600 });
  const PROC = 'Get Invoice Details'; const FORM = 'Invoice Request Form'; const AUTO = 'Extract Invoice Data'; const TPL = 'ABCSchema'; const TK = 'Document Template';
  const DEC = 'Determine Approver'; const APF = 'Invoice Approval Form'; const NOK = 'Invoice Approval Notification Form'; const NREJ = 'Invoice Reject Notification Form';
  const FILE = 'sample-invoice-abc.pdf'; const PATH = 'C:\\Users\\learner\\Downloads\\' + FILE; const AGENT = 'LAPTOP-7F3KQ2';
  const INV = [['DocumentNumber', 'String'], ['GrossAmount', 'Number'], ['SenderName', 'String']]; const IV = 'InvoiceDetails.';

  /* ---------- reading the project ---------- */
  const proj = () => ((S.build || {}).projects || []).find(p => p.name === L.spaproj && p.type === 'Process');
  const art = (kind, name) => { const p = proj(); return p && (p.artifacts || []).find(a => a.kind === kind && a.name === name); };
  const procA = () => { const p = proj(); return p && (p.artifacts || []).find(a => a.kind === 'Process'); }; // named like the project until you rename it
  const PH = () => { const p = proj(); return p ? `#/build/project/${p.id}` : '#/build/lobby'; };
  const AH = (kind, name) => () => { const p = proj(); const a = kind === 'Process' ? procA() : art(kind, name); return p && a ? `#/build/project/${p.id}/${a.id}` : PH(); };
  const walk = l => (l || []).flatMap(s => [s, ...walk((s.outs || {}).Approve), ...walk((s.outs || {}).Reject)]);
  const stepFor = (type, kind, name) => { const r = art(kind, name); const a = procA(); return r && a ? walk(a.steps).find(s => s.type === type && s.ref === r.id) : null; };
  const fld = (fm, label) => ((fm && fm.fields) || []).find(x => x.label === label);
  const dtOk = (name, want) => { const d = art('Data Type', name); return !!d && want.every(([n, t]) => (d.fields || []).some(x => x.name === n && x.type === t)); };
  const auto = () => art('Automation', AUTO);
  const auStep = n => ((auto() || {}).steps || []).find(s => s.name === n);
  const tplState = () => { const t = art(TK, TPL); return t && SB.pa.doxState ? SB.pa.doxState(t) : null; };
  const annotated = () => { const s = tplState(); return !!s && s.fields.length >= 3 && s.done === s.fields.length; };
  const dec = () => art('Decision', DEC);
  const apStep = () => stepFor('Approval', 'Approval Form', APF);
  const outStep = (branch, name) => { const ap = apStep(); const fm = art('Form', name); return ap && fm ? ((ap.outs || {})[branch] || []).find(s => s.ref === fm.id) : null; };

  /* ---------- building blocks on the SAP Build screens ---------- */
  const save = n => ({ click: '#paSave', n: n || '<b>Save</b>.', after: 700 });
  const node = (name, n) => ({ click: () => [...document.querySelectorAll('.pe-node')].find(e => { const t = e.querySelector('.pe-nn'); return t && t.textContent.trim() === name; }), n, after: 600 });
  const sideTab = (t, n) => ({ click: () => [...document.querySelectorAll('.pe-side .pe-tab')].filter(vis).find(e => e.textContent.trim() === t), n, after: 400 });
  // js actions keep their own test inside onlyIf (onlyIf replaces the when of every action of its group)
  const closeSide = { js: async () => { const b = document.querySelector('.pe-side .pe-sh ui5-button[icon="decline"]'); if (b) { b.click(); await w8(400); } } };
  const setCk = (sel, on) => ({ js: async () => { const c = document.querySelector(sel); if (c && !!c.checked !== on) { c.checked = on; c.dispatchEvent(new Event('change', { bubbles: true })); await w8(250); } } });
  // an input of the side panel by its label
  const pf = label => () => { const x = [...document.querySelectorAll('.pe-side .pe-f')].filter(vis).find(e => { const l = e.querySelector('ui5-label'); return l && l.textContent.trim() === label; }); return x && x.querySelector('ui5-input'); };
  // process content: the T icon of a field lists the content of the earlier steps
  const bind = (input, label, n) => {
    const inp = () => typeof input === 'function' ? input() : document.querySelector(input);
    const icon = () => { const i = inp(); return i && i.querySelector('ui5-icon[slot="icon"]'); };
    const item = () => [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => (m.getAttribute('text') || '').trim() === label);
    return [...(n ? [{ at: icon, n: `${n}: the <b>T</b> icon lists the process content...` }] : []),
      // open the list (again, if it closed at once)
      { js: async () => { for (let k = 0; k < 3 && !item(); k++) { const ic = icon(); if (!ic) return; ic.scrollIntoView({ block: 'nearest' }); await w8(150); ic.click(); for (let j = 0; j < 10 && !item(); j++) await w8(150); } } },
      { click: item, n: n ? `...<b>${label}</b>.` : undefined, after: 600 }];
  };
  const plusAt = (key, n) => ({ click: () => document.querySelector(`.pe-plus[data-drop="${typeof key === 'function' ? key() : key}"] .pe-plusb`), n, after: 500 });
  const tile = (t, n) => ({ click: `.pe-tile[data-tile="${t}"]`, n, after: 500 });
  const opt = (o, n) => ({ click: `.pe-opt[data-opt="${o}"]`, n, after: 600 });
  const overview = n => ({ go: PH, n });
  const create = (menu, name, n) => [overview('The project <b>Overview</b>.'), { click: '#paCreate', n: '<b>Create</b>...', after: 400 }, { click: { menu }, n: `...<b>${menu}</b>.`, after: 600 },
    f('name', name, n || `Name <b>${name}</b>; the identifier fills in.`), ok('Create', 'Create.', 900)];
  const dtNew = (name, fields) => [...create('Data Type', name), ...fields.flatMap(([n, t], i) => [{ click: '#dtNew', n: i ? undefined : '<b>New Field</b>...', after: 500 },
    { type: '#dtName', v: n, n: `...<b>${n}</b>${t === 'String' ? ' (String).' : '...'}` }, ...(t !== 'String' ? [{ pick: '#dtType', v: t, n: `...type <b>${t}</b>.` }] : [])]), save()];
  // the form editor
  const fe = (type, n) => ({ click: `.fe-pi[data-ft="${type}"]`, n, after: 500 });
  const feRow = (i, n) => ({ click: `.fe-row[data-fi="${i}"]`, n, after: 400 });
  const feText = (v, n) => ({ type: '.fe-side ui5-textarea', v, n });
  const feUp = n => [{ click: '.fe-row.sel .fe-more', n, after: 400 }, { click: { menu: 'Move Up' }, after: 500 }];
  const field = (type, label, flag, n) => [fe(type, n || `<b>${type}</b>...`), { type: '#feLabel', v: label, n: `...label <b>${label}</b>...` }, { click: `.fe-side ui5-checkbox[text="${flag}"]`, n: `...<b>${flag}</b>.`, after: 400 }];
  const headline = (text, para, n) => [feRow(0, n || 'A new form has one paragraph...'), feText(para, `...text <i>${para}</i>.`), fe('Headline 1', 'Drag <b>Headline 1</b> in (a click adds it at the end)...'), feText(text, `...text <i>${text}</i>...`), ...feUp('...and move it to the top.')];
  const openForm = name => [node(name, 'Select the step...'), sideTab('General'), { click: '.pe-side .peOpen', n: '...<b>Open Editor</b>.', after: 900 }];
  const fileIn = name => ({ js: async () => { const u = document.querySelector(`${D} ui5-file-uploader`); if (!u) return; u.dispatchEvent(new CustomEvent('change', { detail: { files: [new File(['%PDF-1.4 ' + name], name, { type: 'application/pdf' })] } })); await w8(600); } });
  const tool = (name, n) => ({ click: () => [...document.querySelectorAll('.au-tool')].find(e => e.textContent.trim() === name), n, after: 600 });
  // general and recipients of a form or approval step
  const taskCfg = (name, subj, users, usersN, maps) => [node(name, `The step <b>${name}</b>...`), sideTab('General', '...<b>General</b>.'),
    { type: '#fmSubj', v: subj, n: `Subject <i>${subj}</i>...` }, ...bind('#fmSubj', IV + 'DocumentNumber', '...plus the invoice number'),
    ...onlyIf(() => { const s = walk((procA() || {}).steps).find(x => x.name === name); return !s || !String(s.cfg.users || '').includes(users); }, bind('#fmUsers', users, usersN)),
    sideTab('Inputs', '<b>Inputs</b>: prefill the form fields with process content.'), ...maps.flatMap(([i, l, x]) => bind('#map_map_' + i, x, l)), save()];

  /* ===================== 1. project, process and start form ===================== */
  const formOk = () => { const fm = art('Form', FORM); return !!fm && ['Employee Name', 'File Path', 'Current Date'].every(l => { const x = fld(fm, l); return x && x.req; }); };
  PR.SHOW['spa-dox-create-process'] = {
    intro: [`A Business Process project in SAP Build (subaccount ${L.build}).`, 'The process inside the project.', 'The form that starts the process: whoever fills it in starts an instance.'],
    0: [{ go: '#/build/lobby', n: 'The SAP Build lobby.' },
      ...onlyIf(() => !proj(), [{ click: '#sbCreate', n: '<b>Create</b>...', after: 900 }, { click: '[data-k="obj:Automated Process"]', n: '...<b>Automated Process</b> (SAP: Build an Automated Process)...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
        { click: '[data-k="type:Process"]', n: '...<b>Process</b>, the business process: forms, approvals, decisions and automations in one flow.', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
        { type: '#cpName', v: L.spaproj, n: `Project Name <b>${L.spaproj}</b>...` }, { type: '#cpDesc', v: 'The process to extract information from an invoice and get the needed approvals', n: '...and a short description.' },
        { click: '#cpNext', n: '<b>Review</b>...', after: 500 }, { click: '#cpNext', n: '...<b>Create</b>.', after: 1500 }]),
      overview(`The project <b>${L.spaproj}</b>: the Overview lists its artifacts.`)],
    1: [overview(), { click: () => [...document.querySelectorAll('.pa-arow ui5-link')].find(l => [L.spaproj, PROC].includes(l.textContent.trim())), n: 'SAP asks for the process name in a <b>Create Process</b> dialog right after the project. MyBTP already made the process, named like the project: open it.', after: 900 },
      sideTab('General', 'The <b>Process Details</b> panel...'), { type: '#pdName', v: PROC, n: `...Name <b>${PROC}</b>...` }, { type: '.pe-side ui5-textarea', v: 'Process to approve invoices', n: '...Description <i>Process to approve invoices</i>.' }, save(), { at: '.pe-trig', n: 'The process has no trigger yet.' }],
    2: [{ go: AH('Process'), n: `The process <b>${PROC}</b>.` },
      ...onlyIf(() => !art('Form', FORM), [{ click: '#peAddTrig', n: '<b>Add a Trigger</b>...', after: 400 }, { click: { menu: 'New Form' }, n: '...<b>New Form</b> (SAP: Submit a Form, Blank form).', after: 600 },
        f('name', FORM, `Name <b>${FORM}</b>...`), f('desc', 'Form to start the process', '...description.'), ok('Create', 'Create.', 800), save()]),
      { click: '.pe-trow', n: 'The form trigger...', after: 600 }, { click: '#trOpen', n: '...<b>Open Editor</b>.', after: 900 },
      ...onlyIf(() => !formOk(), [...headline(FORM, 'Please provide the following details to start the process'),
        ...field('Text', 'Employee Name', 'Required', '<b>Text</b>...'), ...field('Text', 'File Path', 'Required'), ...field('Date', 'Current Date', 'Required', '<b>Date</b>...'), save('<b>Save</b> the form.')]),
      { at: '#feRows', n: 'The start form. Its fields become process content that the next steps can use.' }] };

  /* ===================== 2. the automation with a document template ===================== */
  const ioOk = () => { const a = auto(); return !!a && a.io.in.some(i => i.name === 'FilePath') && a.io.out.some(o => o.name === 'InvoiceDetails' && o.type === 'Invoice'); };
  const ioRow = (k, tag) => () => { const rows = [...document.querySelectorAll('.pe-side .pe-row')].filter(r => vis(r) && r.querySelector('ui5-select')); return k === 'in' ? rows[0] && rows[0].querySelector(tag) : rows.length && rows[rows.length - 1].querySelector(tag); };
  const P1 = [['spa-dox-create-process', [0, 1, 2]]];
  PR.SHOW['spa-dox-create-automation'] = {
    pre: P1,
    intro: ['An automation runs on a Desktop Agent: here it reads the invoice.', 'A data type for the invoice data.', 'What goes in and what comes out.', 'The template tells Document AI where the values are.', '', 'Three activities.', '', 'The process hands the path from the start form to the automation.', 'A test run on your Desktop Agent.'],
    0: [{ go: AH('Process'), n: `The process <b>${PROC}</b>.` },
      ...onlyIf(() => !stepFor('Automation', 'Automation', AUTO), [plusAt('main:0', '<b>+</b> after the trigger...'), tile('Automation', '...<b>Automation</b>...'), opt('Blank Automation', '...<b>Blank Automation</b>.'),
        { at: `${D} ui5-select[name="agent"]`, opt: true, n: 'The first automation of a project asks for the minimal Desktop Agent version (Windows): keep the newest.' }, f('name', AUTO, `Name <b>${AUTO}</b>.`), ok('Create', 'Create.', 900), save()]),
      { at: () => [...document.querySelectorAll('.pe-node')].find(e => e.textContent.includes(AUTO)), n: 'The automation is a step of the process.' }],
    1: [...onlyIf(() => !dtOk('Invoice', INV), dtNew('Invoice', INV)), { go: AH('Data Type', 'Invoice'), n: 'The data type <b>Invoice</b>: the shape of the data that the automation returns.' }],
    2: [{ go: AH('Automation', AUTO), n: `The automation editor of <b>${AUTO}</b>.` },
      ...onlyIf(() => !ioOk(), [closeSide, sideTab('Input/Output', 'Automation Details › <b>Input/Output</b>.'),
        { click: { btn: 'Add Input' }, n: '<b>Add Input</b>...', after: 500 }, { type: ioRow('in', 'ui5-input'), v: 'FilePath', n: '...<b>FilePath</b>, type String: the full path of the invoice PDF.' },
        { click: { btn: 'Add Output' }, n: '<b>Add Output</b>...', after: 500 }, { type: ioRow('out', 'ui5-input'), v: 'InvoiceDetails', n: '...<b>InvoiceDetails</b>...' }, { pick: ioRow('out', 'ui5-select'), v: 'Invoice', n: '...of type <b>Invoice</b>.' }, save()]),
      { at: '.pe-side', n: 'FilePath comes in, InvoiceDetails goes out.' }],
    3: [...onlyIf(() => !art(TK, TPL), [overview('The project Overview. (The tutorial has you download the invoice first: MyBTP uploads it for you.)'), { click: '#paCreate', n: '<b>Create</b>...', after: 400 }, { click: { menu: TK }, n: `...<b>${TK}</b>.`, after: 700 },
        { at: `${D} ui5-radio-button[value="new"]`, n: '<b>Create a New Template</b>.' }, ok('Next Step', 'Next Step.', 500),
        f('name', TPL, `Name <b>${TPL}</b>...`), fileIn(FILE), { at: `${D} ui5-file-uploader`, n: `...and the invoice <b>${FILE}</b>.` }, ok('Next Step', 'Next Step.', 500),
        { at: `${D} ui5-radio-button[value="invoice"]`, n: 'Document type <b>Invoice</b>.' }, ok('Next Step', 'Next Step.', 500),
        { at: `${D} ui5-radio-button[value="new"]`, n: 'Schema: <b>New</b>.' }, ok('Next Step', 'Next Step.', 500),
        f('schName', TPL, `Schema name <b>${TPL}</b>.`), ok('Next Step', 'Next Step.', 500),
        ...[['documentNumber'], ['grossAmount', 'number'], ['senderName']].flatMap(([n, t], i) => [{ click: '#dxAdd', n: i ? undefined : 'Header fields: <b>Add</b>...', after: 400 },
          { type: () => [...document.querySelectorAll(`${D} .dxN`)].pop(), v: n, n: `...<b>${n}</b>${t ? '...' : ' (string).'}` }, ...(t ? [{ pick: () => [...document.querySelectorAll(`${D} .dxT`)].pop(), v: t, n: `...type <b>${t}</b>.` }] : [])]),
        ok('Next Step', 'Next Step.', 500), { at: D, n: 'The summary.' }, ok('Add', '<b>Add</b>: SAP Build creates the schema and the template in SAP Document AI and uploads the invoice.', 1200)]),
      { go: AH(TK, TPL), n: `The document template <b>${TPL}</b>. The Document Information Extraction SDK is a dependency of the project now.` }],
    4: [{ go: AH(TK, TPL), n: 'Wait until the invoice is uploaded, then <b>Refresh</b>.' }, { until: () => { try { DAI.tick(); } catch (e) { /* no Document AI */ } const s = tplState(); return !s || !s.doc || s.doc.status !== 'PENDING'; } }, { click: '#dxRefresh', after: 500 },
      ...onlyIf(() => !annotated(), [{ click: '#dxOpen', n: '<b>Open Template Editor</b>: SAP Document AI opens the sample of the template.', after: 1500 }, { click: '#daiEdit', n: '<b>Edit</b>.', after: 700 },
        ...draw(FILE, 'box.no', 'documentNumber', 'Select <b>174221</b> and assign it to <b>documentNumber</b>'), ...draw(FILE, 'sender.name', 'senderName', 'Select <b>ABC Communication</b> under From and assign it to <b>senderName</b>'),
        ...draw(FILE, 'box.total', 'grossAmount', 'Select <b>220.00</b> and assign it to <b>grossAmount</b>'), { click: '#daiSave', n: '<b>Save</b>.', after: 900 },
        { go: AH(TK, TPL), n: 'Back in SAP Build...' }, { click: '#dxRefresh', n: '...<b>Refresh</b>.', after: 600 }]),
      { at: '.dx-hf', n: 'All three fields are <b>Annotated</b>: the template knows where each value sits.' }],
    5: [{ go: AH('Automation', AUTO), n: `The automation editor of <b>${AUTO}</b>.` },
      ...onlyIf(() => !auStep('Extract Data (Template)'), [closeSide, sideTab('Tools', 'Automation Details › <b>Tools</b>.'), { type: '#auQ', v: 'Extract Data', n: 'Search <b>Extract Data</b>: the activities of the Document Information Extraction SDK.' },
        tool('Extract Data (Template)', 'Drag <b>Extract Data (Template)</b> into the flow.'), { click: '#dxAddTpl', n: '<b>Add Document Template</b>...', after: 600 },
        { click: `${D} ui5-radio-button[value="project"]`, n: '...<b>Choose a template from the current project</b>...', after: 400 }, ok('Next Step', 'Next Step...', 500),
        { click: () => [...document.querySelectorAll(`${D} ui5-radio-button[name="pick"]`)].find(r => r.getAttribute('text') === TPL), n: `...<b>${TPL}</b>...`, after: 300 }, ok('Next Step', 'Next Step...', 500), ok('Add', '...<b>Add</b>.', 700),
        { type: pf('documentPath'), v: 'FilePath', n: 'documentPath: the input parameter <b>FilePath</b>. The output variable is <b>extractedData</b>.' }]),
      ...onlyIf(() => !auStep('Create Invoice variable'), [closeSide, { type: '#auQ', v: 'Invoice', n: 'Search <b>Invoice</b>: every data type can be dragged in as a variable.' }, tool('Create Invoice variable', 'Drag the data type <b>Invoice</b> in (Create Invoice variable), value Create Custom Data...'),
        ...[['DocumentNumber', 'documentNumber'], ['GrossAmount', 'grossAmount'], ['SenderName', 'senderName']].map(([k, x]) => ({ type: pf(k), v: 'extractedData.' + x, n: `...${k} = <b>extractedData.${x}</b>...` })),
        { type: pf('Variable'), v: 'myInvoiceData', n: '...output variable <b>myInvoiceData</b>.' }]),
      ...onlyIf(() => !auStep('Log Message'), [closeSide, { type: '#auQ', v: 'Log', n: 'Search <b>Log</b>...' }, tool('Log Message', '...drag <b>Log Message</b> in...'), { type: pf('message'), v: 'myInvoiceData', n: '...message <b>myInvoiceData</b>: the test log shows the data.' }]),
      save(), { at: '.au-flow', n: 'Extract the data, put it into an Invoice variable, log it.' }],
    6: [{ go: AH('Automation', AUTO) }, { click: '#auEnd', n: 'Select <b>End</b>...', after: 500 }, { type: '[id^="auEnd_"]', v: 'myInvoiceData', n: '...output <b>InvoiceDetails</b> = <b>myInvoiceData</b>: the automation hands the invoice to the process.' }, save()],
    7: [{ go: AH('Process'), n: `Back in <b>${PROC}</b>.` }, node(AUTO, 'Select the automation step.'), ...bind('#map_map_0', 'File Path', 'Input <b>FilePath</b>'), save(),
      { at: '#map_map_0', n: `FilePath = <b>${FORM} › File Path</b>: the path typed into the start form.` }],
    8: [{ go: AH('Automation', AUTO), n: `Open <b>${AUTO}</b> again.` }, { click: '#auTest', n: '<b>Test</b>...', after: 600 }, { pick: `${D} ui5-select[name="ag"]`, v: AGENT, n: `...agent <b>${AGENT}</b>, your registered Desktop Agent...` },
      f('in_FilePath', PATH, `...FilePath <b>${PATH}</b>.`), ok('Test', '<b>Test</b>.', 1600), { at: '.pa-consb', n: 'The Test Console: the template read 174221, 220 and ABC Communication, and the log shows the invoice.' }] };

  /* ===================== 3. the decision ===================== */
  const hasIn = () => ((dec() || {}).inputs || []).some(i => i.name === 'Invoice Parameter' && i.type === 'Invoice');
  const hasOut = () => { const d = dec(); return !!d && !!d.out && d.out.name === 'Approver Output'; };
  const ruleOk = () => { const d = dec(); const r = d && (d.rules || [])[0]; return !!r && (r.rows || []).length >= 2 && r.rows.every(x => x.r.every(Boolean)); };
  const ck = k => `${D} ui5-checkbox[value="${k}"]`;
  const cell = (r, c) => () => { const tr = document.querySelectorAll('.de-table tbody tr')[r]; return tr && tr.querySelectorAll('input.de-cell')[c]; };
  const P2 = [...P1, ['spa-dox-create-automation', [0, 1, 2, 3, 4, 5, 6, 7, 8]]];
  PR.SHOW['spa-dox-create-decision'] = {
    pre: P2,
    intro: ['A decision turns inputs into an output with rules.', 'The rule: who approves invoices of which sender.', 'The process gives the decision the invoice from the automation.'],
    0: [{ go: AH('Process'), n: `The process <b>${PROC}</b>.` },
      ...onlyIf(() => !stepFor('Decision', 'Decision', DEC), [plusAt('main:1', `<b>+</b> after <b>${AUTO}</b>...`), tile('Decision', '...<b>Decision</b>...'), opt('New Decision', '...<b>New Decision</b> (SAP: Blank Decision).'),
        f('name', DEC, `Name <b>${DEC}</b>...`), f('desc', 'Decision to determine who could approve the invoice', '...description.'), ok('Create', 'Create.', 900), save()]),
      ...onlyIf(() => !dtOk('Approver', [['eMail', 'String']]), dtNew('Approver', [['eMail', 'String']])),
      { go: AH('Decision', DEC), n: `The decision editor of <b>${DEC}</b>.` },
      ...onlyIf(() => !hasIn(), [sideTab('Inputs/Output', '<b>Inputs/Output</b>.'), { click: '#deIn', n: '<b>Create Input Parameter</b>...', after: 500 }, f('name', 'Invoice Parameter', '...<b>Invoice Parameter</b>...'),
        { pick: `${D} ui5-select[name="type"]`, v: 'Invoice', n: '...of type <b>Invoice</b> (the data type).' }, ok('Create', 'Create.', 600), save()]),
      ...onlyIf(() => !hasOut(), [sideTab('Inputs/Output'), { click: '#deOut', n: '<b>Create Output Parameter</b>...', after: 500 }, f('name', 'Approver Output', '...<b>Approver Output</b>...'),
        { pick: `${D} ui5-select[name="type"]`, v: 'Approver', n: '...of type <b>Approver</b>.' }, ok('Create', 'Create.', 600), save()]),
      { at: '.de-diag', n: 'The decision diagram: the input on the left, the output on the right.' }],
    1: [{ go: AH('Decision', DEC), n: `The decision <b>${DEC}</b>.` },
      ...onlyIf(() => !ruleOk(), [sideTab('Rules', '<b>Rules</b>...'), { click: '#deRule', n: '...<b>Create Rule</b>.', after: 600 }, { at: `${D} ui5-radio-button[value="Decision Table"]`, n: 'Rule type <b>Decision Table</b>...' },
        f('name', 'DT Determine Approver', '...name <b>DT Determine Approver</b>.'), ok('Next', 'Next.', 500),
        setCk(ck('Invoice Parameter.DocumentNumber'), false), setCk(ck('Invoice Parameter.GrossAmount'), false), setCk(ck('Invoice Parameter.SenderName'), true),
        { at: ck('Invoice Parameter.SenderName'), n: 'Condition: only <b>Invoice Parameter.SenderName</b>.' }, ok('Next', 'Next.', 500), { at: ck('Approver Output.eMail'), n: 'Result: <b>Approver Output.eMail</b>.' }, ok('Create', 'Create.', 800),
        { type: cell(0, 0), v: "EXISTSIN['ABC Communication']", n: "Row 1: if the sender is <b>EXISTSIN['ABC Communication']</b>..." }, { type: cell(0, 1), v: () => `'${S.me.email}'`, n: '...the approver is you (in quotes): the task lands in your inbox.' },
        { click: '#deAddRow', n: '<b>Add Row</b>...', after: 500 }, { type: cell(1, 0), v: "EXISTSIN['Telecommunications']", n: "...<b>EXISTSIN['Telecommunications']</b>..." }, { type: cell(1, 1), v: "'jane.doe@example.com'", n: "...<b>'jane.doe@example.com'</b>." }, save()]),
      { at: '.de-table', n: 'The decision table. Test runs it with sample values.' }],
    2: [{ go: AH('Process'), n: `Back in <b>${PROC}</b>.` }, node(DEC, 'Select the decision step.'), ...bind('#map_map_0', 'InvoiceDetails', `Input <b>Invoice Parameter</b> = ${AUTO} › InvoiceDetails`), save(),
      { at: '.pe-side', n: 'The output <b>eMail</b> is process content now: the approval step uses it.' }] };

  /* ===================== 4. approval and notification forms ===================== */
  const roOk = (fm, labels) => !!fm && labels.every(l => { const x = fld(fm, l); return x && x.ro; });
  const P3 = [...P2, ['spa-dox-create-decision', [0, 1, 2]]];
  PR.SHOW['spa-dox-forms'] = {
    pre: P3,
    intro: ['The approver gets a form with the invoice data in My Inbox.', 'The requester learns that the invoice was approved...', '...or rejected.'],
    0: [{ go: AH('Process'), n: `The process <b>${PROC}</b>.` },
      ...onlyIf(() => !apStep(), [plusAt('main:2', `<b>+</b> after <b>${DEC}</b>...`), tile('Approval', '...<b>Approval</b>...'), opt('Blank Approval', '...<b>Blank Approval</b>.'), f('name', APF, `Name <b>${APF}</b>.`), ok('Create', 'Create.', 900), save()]),
      ...onlyIf(() => !roOk(art('Approval Form', APF), ['Company Name', 'Invoice Number', 'Gross Amount', 'Employee Name']), [...openForm(APF), ...headline('Invoice Approval', 'Invoice Details', 'The approval form starts with one paragraph...'),
        ...field('Text', 'Company Name', 'Read Only', 'Text fields, all <b>Read Only</b>: the approver reads them...'), ...field('Text', 'Invoice Number', 'Read Only'), ...field('Number', 'Gross Amount', 'Read Only', '<b>Number</b>...'), ...field('Text', 'Employee Name', 'Read Only'),
        save('<b>Save</b> the form.'), { go: AH('Process'), n: 'Back in the process.' }]),
      ...taskCfg(APF, 'Please approve the invoice', 'eMail', 'Users: the approver from the decision', [[0, 'Company Name', IV + 'SenderName'], [1, 'Invoice Number', IV + 'DocumentNumber'], [2, 'Gross Amount', IV + 'GrossAmount'], [3, 'Employee Name', 'Employee Name']]),
      { at: '.pe-side', n: 'The approver sees the invoice data and chooses Approve or Reject.' }],
    1: [{ go: AH('Process'), n: `The approval step has two paths: <b>Approve</b> and <b>Reject</b>.` },
      ...onlyIf(() => !outStep('Approve', NOK), [plusAt(() => apStep().id + ':0:0', '<b>+</b> on the <b>Approve</b> path...'), tile('Form', '...<b>Form</b>...'), opt('Blank Form', '...<b>Blank Form</b>.'), f('name', NOK, `Name <b>${NOK}</b>.`), ok('Create', 'Create.', 900), save()]),
      ...onlyIf(() => !roOk(art('Form', NOK), ['Invoice Number']), [...openForm(NOK), ...headline('Invoice Approval', 'Your invoice has been approved.'), ...field('Text', 'Invoice Number', 'Read Only', '<b>Text</b>...'), save('<b>Save</b> the form.'), { go: AH('Process'), n: 'Back in the process.' }]),
      ...taskCfg(NOK, 'Approved Invoice:', 'Process Started By', 'Users: whoever started the process', [[0, 'Invoice Number', IV + 'DocumentNumber']])],
    2: [...onlyIf(() => !art('Form', NREJ), [overview('The project Overview.'), { click: () => { const r = [...document.querySelectorAll('.pa-arow')].find(x => { const l = x.querySelector('ui5-link'); return l && l.textContent.trim() === NOK; }); return r && r.querySelector('.pa-more'); }, n: `<b>…</b> of <b>${NOK}</b>...`, after: 400 },
        { click: { menu: 'Duplicate' }, n: '...<b>Duplicate</b>...', after: 600 }, f('name', NREJ, `...name <b>${NREJ}</b>.`), ok('Duplicate', 'Duplicate.', 900)]),
      ...onlyIf(() => !((art('Form', NREJ) || {}).fields || []).some(x => /Rejection/.test(x.text || '')), [{ go: AH('Form', NREJ), n: `The copy <b>${NREJ}</b>.` }, feRow(0, 'Headline 1...'), feText('Invoice Rejection', '...<i>Invoice Rejection</i>.'),
        feRow(1, 'Paragraph...'), feText('Your invoice has been rejected', '...<i>Your invoice has been rejected</i>. Invoice Number stays.'), save('<b>Save</b> the form.')]),
      { go: AH('Process'), n: `Back in <b>${PROC}</b>.` },
      ...onlyIf(() => !outStep('Reject', NREJ), [plusAt(() => apStep().id + ':1:0', '<b>+</b> on the <b>Reject</b> path...'), tile('Form', '...<b>Form</b>...'), opt(NREJ, `...the form <b>${NREJ}</b> under Available Forms.`), save()]),
      ...taskCfg(NREJ, 'Rejected Invoice:', 'Process Started By', 'Users: whoever started the process', [[0, 'Invoice Number', IV + 'DocumentNumber']]),
      { at: '.pe-canvas', n: 'The whole process: start form, automation, decision, approval, and a notification on each path.' }] };

  /* ===================== 5. release, deploy, run, inbox, monitoring ===================== */
  const deployed = () => { const p = proj(); return p && (p.versions || []).find(v => v.state === 'Deployed' && (v.envs || []).includes('Public')); };
  const ffBy = label => () => { const x = [...document.querySelectorAll(`${D} .ff-form .pe-f`)].find(e => { const l = e.querySelector('ui5-label'); return l && l.textContent.trim() === label; }); return x && x.querySelector('.ff'); };
  const task = re => () => [...document.querySelectorAll('.wzs-inbox aside a')].find(a => re.test(a.textContent));
  PR.SHOW['spa-dox-run-process'] = {
    pre: [...P3, ['spa-dox-forms', [0, 1, 2]]],
    intro: ['A release freezes a version of the project.', 'A deployment makes the version run in an environment.', 'The start form link starts an instance.', 'The approval task waits in My Inbox.', 'Monitoring shows every instance and automation job.', ''],
    0: [overview(`The project <b>${L.spaproj}</b>. The Design Console at the bottom must show 0 issues.`),
      ...onlyIf(() => !(proj().versions || []).length, [{ click: '#paRelease', n: '<b>Release</b>...', after: 600 }, ok('Release', '...the first version is <b>1.0.0</b>: <b>Release</b>.', 900)]),
      { at: '#paDeploy', n: 'Released: version 1.0.0.' }],
    1: [overview(), ...onlyIf(() => !deployed(), [{ click: '#paDeploy', n: '<b>Deploy</b>...', after: 600 }, { click: { text: 'Public', sel: '.pa-env' }, n: '...environment <b>Public</b>...', after: 300 }, { click: '#depGo', n: '...<b>Deploy</b>.', after: 1300 }]),
      { at: '.pa-tab, body', n: 'Deployed to <b>Public</b>: the process can be started.' }],
    2: [{ go: AH('Process'), n: 'The process of the deployed version.' }, { click: '.pe-trow', n: `The trigger <b>${FORM}</b>...`, after: 600 }, { at: '#trLink', n: '...its <b>Form Link</b>. Copy it and open it in the browser: MyBTP opens it now.' },
      { go: () => { const v = (document.querySelector('#trLink') || {}).value || ''; return v.includes('#') ? v.slice(v.indexOf('#')) : PH(); } },
      { type: ffBy('Employee Name'), v: () => S.me.name || 'Learner', n: 'Employee Name: your name...' }, { type: ffBy('File Path'), v: PATH, n: `...File Path <b>${PATH}</b>...` }, { type: ffBy('Current Date'), v: () => new Date().toISOString().slice(0, 10), n: '...today.' },
      ok('Submit', '<b>Submit</b>: an instance starts. The automation reads the invoice, the decision picks you as approver.', 1300)],
    3: [{ go: '#/build/lobby', n: 'In the lobby the <b>My Inbox</b> icon (top right)...' }, { go: '#/workzone/site/site1/app/c3', n: '...opens My Inbox.' },
      { click: task(/Please approve the invoice/), n: 'The task <b>Please approve the invoice 174221</b>...', after: 800 }, { at: '.wzs-tf', n: '...with the invoice data that the automation read. You could also Reject, Claim or Show Log.' },
      { click: '#wzsApprove', n: '<b>Approve</b>.', after: 1000 }, { click: task(/Approved Invoice/), n: 'Next comes the notification <b>Approved Invoice: 174221</b>...', after: 800 }, { click: '#wzsSubmit', n: '...<b>Submit</b> it to finish.', after: 1000 },
      { at: '.wzs-inbox', n: 'Both tasks of the invoice are done: the process is completed. (The other tasks in the list are sample data.)' }],
    4: [{ go: '#/build/monitoring', n: 'Lobby › <b>Monitoring</b>.' }, { go: '#/build/monitoring/instances?status=Running,Completed', n: '<b>Process and Workflow Instances</b>, with Completed in the Status filter.' },
      { click: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes(L.spaproj) && /Completed/.test(r.textContent)), n: 'The instance...', after: 900 }, { at: 'body', n: '...its Logs and Context: every step with its data.' },
      { go: '#/build/monitoring/jobs', n: `<b>Automation Jobs</b>: <b>${AUTO}</b> ran Successful on the agent.` }],
    5: [{ go: '#/build/store', n: 'The <b>Store</b>...' }, { type: '#stQ', v: 'Invoice', n: '...search <b>Invoice</b>: SAP\'s sample content can be added as a new project.' }] };
})();
