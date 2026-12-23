/* Show me scripts: Document AI path (setup in the cockpit, the basic UI with schemas and templates, generative AI
   extraction, Build Process Automation with Document AI, the REST API). Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { onlyIf } = PR.SH; const L = PR.L;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const sel = (name, v, n) => ({ pick: `${D} ui5-select[name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 600 });
  const closeDlg = { js: async () => { document.querySelectorAll(D).forEach(d => { d.open = false; }); document.querySelectorAll('.info-ov, .ck-ov').forEach(o => o.remove()); await w8(300); } };
  const TECH = 'document-information-extraction'; const RC_ADMIN = 'Document_Information_Extraction_UI_Templates_Admin';
  const saBy = n => (S.subaccounts || []).find(s => s.name === n) || {};
  const H = (n, p) => () => `#/cockpit/sa/${saBy(n).id}/${p}`;
  const has = (n, k, fn) => (saBy(n)[k] || []).some(fn);

  /* ---------- cockpit building blocks ---------- */
  const saNew = (name, sub) => onlyIf(() => !saBy(name).id, [{ go: '#/cockpit/ga/explorer', n: 'The <b>Account Explorer</b> of the global account.' }, { click: { btn: 'Create' }, n: '<b>Create</b>...' }, { click: { menu: 'Subaccount' }, n: '...<b>Subaccount</b>.' },
    f('name', name, `Display name <b>${name}</b>...`), { pick: `${D} ui5-select[name="region"]`, v: L.region, n: `...region ${L.region}...` }, f('subdomain', sub, `...subdomain <b>${sub}</b>.`), ok('Create', 'Create.', 3500)]);
  const openSa = name => [{ go: H(name, 'overview'), n: `The subaccount <b>${name}</b>.` }];
  const ent = (sa, svcName, search, key, plans, why) => onlyIf(() => plans.some(p => !has(sa, 'ents', e => e.svc === key && e.plan === p)), [
    { go: H(sa, 'entitlements'), n: `<b>Entitlements</b> of ${sa}.` },
    { click: () => [...document.querySelectorAll('ui5-button')].find(b => /^(Configure Entitlements|Edit)$/.test(b.textContent.trim()) && b.getBoundingClientRect().width), n: '<b>Edit</b>...' },
    { click: { btn: 'Add Service Plans' }, n: '...<b>Add Service Plans</b>.' }, { type: '#aspq', v: search, n: `Search <b>${search}</b>...` }, { click: { li: svcName, list: '#aspl' }, n: `...<b>${svcName}</b>.` },
    ...plans.map((p, i) => ({ when: () => !has(sa, 'ents', e => e.svc === key && e.plan === p), click: `ui5-checkbox[data-k^="${key}:${p}"]`, n: i ? undefined : why })),
    { click: '#aspok', n: 'Add.' }, { click: { btn: 'Save' }, n: '<b>Save</b>.', after: 900 }]);
  const entView = (sa, n) => [{ go: H(sa, 'entitlements'), n }];
  // New Instance or Subscription; nexts = Next Step clicks before Create (instance 2, subscription 1, Cloud Identity Services 2)
  const create = (sa, svcName, tech, plan, kind, o = {}) => [{ go: H(sa, 'instances'), n: `<b>Instances and Subscriptions</b> of ${sa}.` }, { click: '#isCreate', n: '<b>Create</b>.', after: 700 },
    sel('svc', tech, `Service <b>${svcName}</b>...`), { pause: 400 }, sel('plan', `${plan}|${kind}`, o.planN || `...plan <b>${plan}</b>${kind === 'subscription' ? ' (subscription)' : ''}.`), { pause: 300 },
    ...(kind === 'instance' ? [sel('renv', 'Other', '...runtime environment <b>Other</b>...'), f('name', o.name, `...name <b>${o.name}</b>.`)] : []),
    ok('Next Step', 'Next Step.', 500), ...(o.ptype ? [sel('ptype', o.ptype, 'Service Type <b>PRODUCTIVE</b>.')] : []), ...(kind === 'instance' || o.ptype ? [ok('Next Step', undefined, 500)] : []),
    ok('Create', 'Review, then <b>Create</b>.', 900), closeDlg, { pause: kind === 'subscription' ? 2600 : 2100 }];
  const instRow = n => () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes(n));
  const svcKey = (sa, inst, key) => [{ go: H(sa, 'instances') }, { click: instRow(inst), n: `The row <b>${inst}</b>.`, after: 900 }, { click: '#isDetKey', n: '<b>Create Service Key</b>.', after: 600 },
    f('name', key, `Name <b>${key}</b>.`), ok('Create', 'Create. The key holds url, uaa.clientid and uaa.clientsecret: what an API client needs for a token.', 900)];
  const ias = sa => [...onlyIf(() => !has(sa, 'subs', s => s.svc === 'identity'), create(sa, 'Cloud Identity Services', 'identity', 'default', 'subscription', { ptype: 'PRODUCTIVE', planN: '...plan <b>default</b>: your own tenant, through which the basic UI logs you on.' })),
    { go: H(sa, 'instances'), n: 'Cloud Identity Services is subscribed: the tenant exists.' }];
  const iasMail = [{ at: 'body', n: 'SAP sends an activation e-mail: you set a password and the administration console opens. MyBTP sends no e-mail, so this part is done for you.' }];
  const trust = sa => [{ go: H(sa, 'trust'), n: 'Security › <b>Trust Configuration</b>.' },
    ...onlyIf(() => !has(sa, 'trust', t => t.origin !== 'sap.default'), [{ click: '#trEstablish', n: '<b>Establish Trust</b>.', after: 500 }, { click: `${D} ui5-radio-button`, n: 'Your Cloud Identity Services tenant.', after: 200 },
      ok('Next Step', 'Next Step: name and origin key...', 400), ok('Next Step', '...domain...', 400), ok('Next Step', '...parameters...', 400), ok('Next Step', '...review...', 400), ok('Finish', 'Finish.', 700)]),
    { at: 'table, .is-tbl', n: 'The tenant is a trusted identity provider now.' }];
  const sub = (sa, what) => [...onlyIf(() => !has(sa, 'subs', s => s.svc === TECH), create(sa, 'SAP Document AI', TECH, 'default', 'subscription', { planN: `...plan <b>default</b>: the subscription to the ${what}. It uses the service instance in this subaccount.` })),
    { go: () => H(sa, 'instances')() + '?tab=subs', n: `SAP Document AI under Subscriptions.` }];
  const user = sa => [{ go: H(sa, 'users'), n: 'Security › <b>Users</b>.' },
    ...onlyIf(() => !has(sa, 'users', u => u.email === S.me.email && u.origin !== 'sap.default'), [{ click: { btn: 'Create' }, n: '<b>Create</b>...', after: 500 }, f('email', () => S.me.email, '...your user...'),
      { js: async () => { const s = document.querySelector(`${D} ui5-select[name="idp"]`); const o = s && [...s.querySelectorAll('ui5-option')].find(x => !/Default identity provider/.test(x.textContent)); if (o) { s.querySelectorAll('ui5-option').forEach(x => { x.selected = x === o; }); s.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { selectedOption: o } })); } await w8(300); } },
      { at: `${D} ui5-select[name="idp"]`, n: '...with your Cloud Identity Services tenant as identity provider.' }, ok('Create', 'Create.', 700)]),
    { click: () => [...document.querySelectorAll('ui5-table-row')].filter(r => r.textContent.includes(S.me.email) && !/Default identity provider/.test(r.textContent)).pop(), n: 'Your new user (identity provider: your tenant).', after: 700 },
    ...onlyIf(() => !has(sa, 'users', u => u.origin !== 'sap.default' && (u.rcs || []).includes(RC_ADMIN)), [{ click: { btn: 'Assign Role Collection' }, n: '<b>Assign Role Collection</b>...', after: 600 },
      { js: async () => { const tb = document.querySelector(`${D} ui5-table`); const sl = tb && tb.querySelector('ui5-table-selection-multi'); if (sl) { sl.selected = RC_ADMIN; sl.dispatchEvent(new Event('change', { bubbles: true })); } await w8(400); } },
      { at: `${D} ui5-table`, n: `...<b>${RC_ADMIN}</b>: it may manage schemas and templates.` }, { click: '#arok', n: 'Assign.', after: 600 }])];
  const goApp = sa => [{ go: () => H(sa, 'instances')() + '?tab=subs', n: 'Instances and Subscriptions.' }, { click: `tr[data-row="sub~${TECH}"] a`, n: '<b>Go to Application</b>: the basic UI opens.', after: 1200 }, { go: '#/document-ai/documents', n: 'The basic UI of SAP Document AI, on Document.' }];

  /* ---------- setup tutorials ---------- */
  const DA = L.docai;
  const instPart = (plan, name) => [...onlyIf(() => !has(DA, 'insts', i => i.name === name), create(DA, 'SAP Document AI', TECH, plan, 'instance', { name, planN: `...plan <b>${plan}</b>.` })), { go: H(DA, 'instances'), n: `<b>${name}</b> is there.` }];
  const keyPart = (inst, key) => onlyIf(() => !has(DA, 'insts', i => i.name === inst && (i.keys || []).some(k => k.name === key)), svcKey(DA, inst, key));
  PR.SHOW['cp-aibus-dox-free-service-instance'] = {
    intro: ['A subaccount only for Document AI.', 'Entitlements: the plans the subaccount may use.', 'The service instance.', 'The service key: credentials for the API.'],
    0: [...saNew(DA, L.docaiSub), ...openSa(DA)],
    1: [...ent(DA, 'SAP Document AI', 'Document AI', TECH, ['free', 'default'], '<b>free</b> for the instance and <b>default</b> for the UI subscription.'), ...entView(DA, 'SAP Document AI with free and default.')],
    2: instPart('free', L.daiInst),
    3: keyPart(L.daiInst, L.daiKey) };
  PR.SHOW['cp-aibus-dox-service-instance'] = {
    intro: ['MyBTP has no trial account: use DocAI-Practice.', 'The marketplace shows every service the subaccount is entitled to.', 'A second instance with plan blocks_of_100.', ''],
    0: [...saNew(DA, L.docaiSub), ...openSa(DA)],
    1: [...ent(DA, 'SAP Document AI', 'Document AI', TECH, ['blocks_of_100', 'default'], 'Entitle <b>blocks_of_100</b> first (a trial has it already).'), { go: H(DA, 'marketplace'), n: '<b>Service Marketplace</b>.' }, { go: H(DA, 'marketplace/' + TECH), n: 'The tile <b>SAP Document AI</b>: overview and plans.' }],
    2: instPart('blocks_of_100', 'doc-ai-trial'),
    3: keyPart('doc-ai-trial', 'doc-ai-trial-key') };
  PR.SHOW['cp-aibus-dox-free-ui-sub'] = {
    pre: [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]]],
    intro: ['', 'Cloud Identity Services must be entitled.', 'The basic UI logs you on through your own identity tenant.', '', 'The subaccount trusts the tenant.', 'The basic UI is a subscription.', 'The UI checks your role collection.', ''],
    0: openSa(DA),
    1: [...ent(DA, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Plan <b>default</b> (Application).'), ...entView(DA, 'Cloud Identity Services, plan default.')],
    2: ias(DA), 3: iasMail, 4: trust(DA), 5: sub(DA, 'basic UI'), 6: user(DA), 7: goApp(DA) };
  PR.SHOW['cp-aibus-dox-ui-sub'] = {
    pre: [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]]],
    intro: ['The trial steps in DocAI-Practice.', '', '', '', '', ''],
    0: [...openSa(DA), ...ent(DA, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Entitle Cloud Identity Services first.'), ...ias(DA)], 1: iasMail, 2: trust(DA), 3: sub(DA, 'application'), 4: user(DA), 5: goApp(DA) };
  const AD = L.aidev;
  PR.SHOW['cp-aibus-doc-ai-workspace'] = {
    intro: ['The workspace needs premium_edition or embedded_edition: AI-Dev has doc-ai with premium_edition.', '', '', '', '', '', 'Policies from Cloud Identity Services decide what you may do.', ''],
    0: [...openSa(AD), { go: H(AD, 'instances'), n: 'The instance <b>doc-ai</b>, plan premium_edition.' }],
    1: [...ent(AD, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Plan <b>default</b> (Application).'), ...entView(AD, 'Cloud Identity Services is entitled.')],
    2: ias(AD), 3: iasMail, 4: trust(AD),
    5: [{ go: () => H(AD, 'instances')() + '?tab=subs', n: 'AI-Dev has the subscription already: <b>SAP Document AI</b>, plan default. Without it: <b>Create</b>, service SAP Document AI, plan <b>default</b> (Subscriptions).' }], // the sample data of AI-Dev has it

    6: [{ go: '#/document-ai/workspace/home', n: 'The workspace.' }, { js: async () => { DAW.policyDlg(); await w8(500); } }, { at: D, n: 'Authorization policies: <b>Admin</b> may do everything.' }, ok('Apply', 'Apply.', 600)],
    7: [...goApp(AD).slice(0, 2), { click: '#daiWsSwitch', n: 'Switch <b>Workspace</b> on.', after: 900 }, { at: 'body', n: 'The workspace of SAP Document AI.' }] };
  /* ---------- basic UI: documents, schemas, templates ---------- */
  const DOCS = '#/document-ai/documents';
  const doc = n => ((window.DAI && DAI.store().docs) || []).find(d => d.name === n);
  const ready = n => { const d = doc(n); return !!d && /DONE|CONFIRMED/.test(d.status); };
  const fld = (kind, o, n) => [{ click: '#daiAdd-' + kind, n: n && (kind === 'h' ? 'Header Fields › <b>Add</b>...' : 'Line Item Fields › <b>Add</b>...'), after: 500 },
    ...(o.name ? [{ type: '#daiF-name', v: o.name, n: n && `...name <b>${o.name}</b>...` }] : []), ...(o.label ? [{ type: '#daiF-label', v: o.label }] : []),
    ...(o.type ? [{ pick: '#daiF-type', v: o.type, n: n && `...data type ${o.type}...` }] : []), ...(o.setup ? [{ pick: '#daiF-setup', v: o.setup, n: n && `...setup type <b>${o.setup}</b>...` }] : []),
    ...(o.ext ? [{ pick: '#daiF-ext', v: o.ext, n: n && `...default extractor <b>${o.ext}</b>...` }] : []), ...(o.desc ? [{ type: '#daiF-desc', v: o.desc, n: n && `...description "${o.desc}": the LLM reads it as a prompt...` }] : []),
    { click: '#daiFSave', n: n && '...<b>Save</b>.', after: 500 }];
  const fields = (kind, list, first) => list.flatMap((o, i) => fld(kind, o, i === 0 ? first || true : null));
  const schemaNew = (name, docType, n) => [{ go: '#/document-ai/schemas', n: '<b>Schema Configuration</b>.' }, { click: '#daiSchCreate', n: '<b>Create</b>...', after: 500 },
    f('name', name, `...name <b>${name}</b> (no blanks)...`), sel('doc', docType, n || `...document type <b>${docType}</b>.`), ok('Create', 'Create: the schema opens, status DRAFT.', 700)];
  const activate = [{ click: '#daiSchAct', n: '<b>Activate</b>: DRAFT becomes ACTIVE. Only active schemas can be used for uploads.', after: 600 }];
  const dropFiles = names => ({ js: async () => { const dz = document.getElementById('daiDrop'); if (!dz) return; const dt = new DataTransfer(); names.forEach(n => dt.items.add(new File(['%PDF-1.4 ' + n], n, { type: 'application/pdf' }))); dz.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await w8(500); } });
  const upload = (type, schema, files, tpl, n) => [{ go: DOCS + '/upload', n: 'Document › <b>+</b> (Upload Document).' }, { pick: '#daiUpType', v: type, n: `Document type <b>${type}</b>...` }, { pause: 400 },
    { pick: '#daiUpSchema', v: schema, n: `...schema <b>${schema}</b>...` }, { pause: 300 }, ...(tpl ? [{ pick: '#daiUpTpl', v: tpl, n: `...template <b>${tpl}</b>...` }, { pause: 300 }] : []),
    dropFiles(files), { at: '#daiDrop', n: `...drop <b>${files.join(', ')}</b>.` }, { click: '#daiUpConfirm', n: n || '<b>Confirm</b>: PENDING, then DONE.', after: 800 },
    { until: () => files.every(ready) }, { go: DOCS, n: 'DONE.' }];
  const openDoc = name => [{ go: DOCS }, { click: { text: name, sel: '.dai-row' }, n: `Open <b>${name}</b>.`, after: 1200 }];
  const draw = (name, blockKey, field, n) => [{ at: '#daiPage', n: (n || `Drag a box around the text in the preview and assign it to <b>${field}</b>`) + ' (Assign Field, then Apply). MyBTP does it now.' }, { js: async () => { const d = doc(name); const i = d ? d.blocks.findIndex(b => typeof blockKey === 'string' ? b.k === blockKey : blockKey.test(b.t)) : -1; const w = document.querySelector(`.dai-w[data-i="${i}"]`); const pg = document.getElementById('daiPage'); if (!w || !pg) return;
      w.scrollIntoView({ block: 'center' }); await w8(300); const r = w.getBoundingClientRect(); const o = { bubbles: true, button: 0 };
      pg.dispatchEvent(new MouseEvent('mousedown', { ...o, clientX: r.left - 2, clientY: r.top - 2 })); await w8(200); window.dispatchEvent(new MouseEvent('mousemove', { ...o, clientX: r.right + 2, clientY: r.bottom + 2 })); await w8(200);
      window.dispatchEvent(new MouseEvent('mouseup', { ...o, clientX: r.right + 2, clientY: r.bottom + 2 })); await w8(500); } },
    { pick: '#daiAfField', v: field }, { pause: 300 }, { js: async () => { const b = document.getElementById('daiAfApply'); if (b) b.click(); await w8(500); } }, { at: () => document.querySelector(`.dai-rr .dai-vin[id^="daiV-"]`) && [...document.querySelectorAll('.dai-rr')].find(r => r.textContent.includes(field)) || '#daiPage', n: `<b>${field}</b> has the value and its place on the page.` }];
  PR.SH.daiDraw = draw; // also used by the Build Process Automation demos (pr-show-spadox.js)
  const tplNew = (name, docType, schema) => [{ go: '#/document-ai/templates', n: '<b>Template</b>.' }, { click: '#daiTplAdd', n: '<b>+</b>...', after: 500 }, f('name', name, `...name <b>${name}</b>...`),
    { when: () => !!document.querySelector(`${D} ui5-select[name="doc"]`), pick: `${D} ui5-select[name="doc"]`, v: docType }, { pause: 300 }, sel('schema', schema, `...document type ${docType}, schema <b>${schema}</b>.`), ok('Create', 'Create...', 700),
    { click: '#daiTplOk', n: '...OK: the template is DRAFT, without documents.', after: 600 }];
  const addToTpl = name => [{ click: '#daiAddTpl', n: '<b>Add to template</b>...', after: 500 }, { at: D, n: `...<b>${name}</b>...` }, ok('Add', '...Add.', 600)];
  const tplAct = name => [{ go: '#/document-ai/templates' }, { click: { text: name, sel: '.dai-row' }, n: `<b>${name}</b>: it learns the layout of its document.`, after: 600 },
    { js: async () => { for (let i = 0; i < 15; i++) { const b = document.getElementById('daiTplAct'); if (b && !b.disabled && !b.hasAttribute('disabled')) break; await w8(800); render(); } } },
    { click: '#daiTplAct', n: '<b>Activate</b>: DRAFT becomes ACTIVE.', after: 600 }];
  const DPRE = [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]], ['cp-aibus-dox-free-ui-sub', [0, 1, 2, 4, 5, 6, 7]]];

  PR.SHOW['cp-aibus-dox-ui'] = {
    pre: DPRE,
    intro: ['The basic UI of SAP Document AI in DocAI-Practice.', 'A schema says which fields to extract.', 'Machine learning gives each value a confidence.', ''],
    0: upload('Invoice', 'SAP_invoice_schema', ['sample-invoice-3.pdf']),
    1: [{ go: '#/document-ai/schemas', n: '<b>Schema Configuration</b>: the SAP schemas cannot be edited or deleted.' }, { go: '#/document-ai/schemas/sap-inv', n: '<b>SAP_invoice_schema</b>: header fields and line item fields.' }],
    2: [...openDoc('sample-invoice-3.pdf'), { at: '#daiPage', n: 'Preview, header fields and line items; the colors show the confidence.' }, { click: '#daiEdit', n: '<b>Edit</b>.', after: 600 },
      { type: 'ui5-input.dai-vin', v: 'INV-CORRECTED-1', n: 'Correct a value...' }, { click: '#daiSave', n: '...<b>Save</b>.', after: 600 }],
    3: [{ go: DOCS }, { click: () => { const r = [...document.querySelectorAll('.dai-row')].find(x => x.textContent.includes('sample-invoice-3.pdf')); return r && r.querySelector('ui5-checkbox'); }, n: 'Select the document...', after: 300 },
      { click: '#daiDel', n: '...<b>Delete</b>...', after: 400 }, ok('OK', '...OK.', 600)] };

  PR.SHOW['cp-aibus-dox-ui-schema'] = {
    pre: DPRE,
    intro: ['', 'Your own schema for purchase orders.', 'auto uses the default extractor, manual needs a template.', '', ''],
    0: [{ go: '#/document-ai/schemas', n: '<b>Schema Configuration</b>: SAP schemas plus your own.' }],
    1: schemaNew('purchase_order_schema', 'Purchase Order'),
    2: fields('h', [{ name: 'purchaseOrderNumber', setup: 'auto', ext: 'documentNumber' }, { name: 'grossAmount', type: 'number', setup: 'auto', ext: 'grossAmount' }, { name: 'purchaseOrderStatus', setup: 'manual' }, { name: 'supplierName', label: 'Supplier Name', setup: 'manual' }]),
    3: fields('l', [{ name: 'description', setup: 'auto', ext: 'description' }, { name: 'quantity', type: 'number', setup: 'auto', ext: 'quantity' }, { name: 'netAmount', type: 'number', setup: 'auto', ext: 'netAmount' }]),
    4: activate };
  PR.SHOW['cp-aibus-dox-ui-template'] = {
    pre: [...DPRE, ['cp-aibus-dox-ui-schema', [1, 2, 3, 4]]],
    intro: ['A template learns the layout of one sender.', '', '', '', '', ''],
    0: tplNew('purchase_order_template', 'Purchase Order', 'purchase_order_schema'),
    1: upload('Purchase Order', 'purchase_order_schema', ['sample-purchase-order-1.pdf'], null, '<b>Confirm</b> without a template.'),
    2: [...openDoc('sample-purchase-order-1.pdf'), { click: '#daiEdit', n: '<b>Edit</b>.', after: 600 }, ...draw('sample-purchase-order-1.pdf', /Nordlicht/, 'Supplier Name'), { click: '#daiSave', n: '<b>Save</b>.', after: 600 }],
    3: addToTpl('purchase_order_template'),
    4: tplAct('purchase_order_template'),
    5: upload('Purchase Order', 'purchase_order_schema', ['sample-purchase-order-2.pdf'], 'purchase_order_template', '<b>Confirm</b>: the manual fields come from the template layout.') };
  const POA = [{ name: 'shipperNumber' }, { name: 'fullName' }, { name: 'EIN' }, { name: 'state' }, { name: 'fullAddress' }, { name: 'capacity' }, { name: 'date', type: 'date' }].map(o => ({ ...o, setup: 'manual' }));
  PR.SHOW['cp-aibus-dox-ui-schema-custom'] = {
    pre: DPRE,
    intro: ['', 'Custom documents have no default extractors.', 'Every field is manual: a template finds the values.', ''],
    0: [{ go: '#/document-ai/schemas', n: '<b>Schema Configuration</b>.' }],
    1: schemaNew('power_of_attorney_schema', 'Custom', '...document type <b>Custom</b> (OCR engine Document).'),
    2: fields('h', POA),
    3: activate };
  PR.SHOW['cp-aibus-dox-ui-template-custom'] = {
    pre: [...DPRE, ['cp-aibus-dox-ui-schema-custom', [1, 2, 3]]],
    intro: ['', 'Without a template the manual fields stay empty.', 'You show it where each value is.', '', '', ''],
    0: tplNew('power_of_attorney_template', 'Custom', 'power_of_attorney_schema'),
    1: upload('Custom', 'power_of_attorney_schema', ['sample-power-of-attorney-1.pdf'], null, '<b>Confirm</b>: DONE, but the manual fields are empty.'),
    2: [...openDoc('sample-power-of-attorney-1.pdf'), { click: '#daiEdit', n: '<b>Edit</b>.', after: 600 }, ...draw('sample-power-of-attorney-1.pdf', /^\d{2}-\d{7}$/, 'EIN', 'Select the EIN in the preview and assign it to <b>EIN</b>'), { click: '#daiSave', n: '<b>Save</b>.', after: 600 }],
    3: addToTpl('power_of_attorney_template'),
    4: tplAct('power_of_attorney_template'),
    5: upload('Custom', 'power_of_attorney_schema', ['sample-power-of-attorney-2.pdf'], 'power_of_attorney_template', '<b>Confirm</b>: the EIN is found at the same place.') };
  const DN = { h: [{ name: 'deliveryNoteNumber', setup: 'auto' }, { name: 'purchaseOrderNumber', setup: 'auto' }, { name: 'deliveryDate', type: 'date', setup: 'auto' }], l: [{ name: 'materialNumber', setup: 'auto' }, { name: 'quantity', type: 'number', setup: 'auto' }, { name: 'unitOfMeasure', setup: 'auto' }] };
  PR.SHOW['cp-aibus-dox-ui-gen-ai'] = {
    pre: DPRE,
    intro: ['Generative AI extraction: an LLM reads the document.', 'Fields with setup auto and no extractor go to the LLM; name and description are the prompt.', '', '', ''],
    0: schemaNew('delivery_note_schema', 'Custom'),
    1: [...fields('h', DN.h), ...fields('l', DN.l)],
    2: activate,
    3: [...upload('Custom', 'delivery_note_schema', ['sample-delivery-note.pdf']), ...openDoc('sample-delivery-note.pdf'), { at: '#daiPage', n: 'Header fields and line items from the LLM.' }],
    4: [...schemaNew('resume_schema', 'Custom', '...a résumé this time.'), ...fields('h', [{ name: 'firstName', setup: 'auto', desc: 'first name of the applicant' }, { name: 'lastName', setup: 'auto' }, { name: 'degree', setup: 'auto' }, { name: 'employer', setup: 'auto', desc: 'latest employer' }, { name: 'jobTitle', setup: 'auto' }]),
      ...activate, ...upload('Custom', 'resume_schema', ['sample-resume.pdf'])] };
  PR.SHOW['cp-aibus-dox-ui-gen-ai-std'] = {
    pre: DPRE,
    intro: ['Standard documents can mix the pretrained model and the LLM.', 'With an extractor: the pretrained model. Without: the LLM and your description.', '', ''],
    0: schemaNew('invoice_schema', 'Invoice'),
    1: fields('h', [{ name: 'total_amount', type: 'number', setup: 'auto', ext: 'grossAmount' }, { name: 'snNumber', setup: 'auto', desc: 'source number' }, { name: 'contact', setup: 'auto', desc: 'contact information (email address)' }, { name: 'taxName', setup: 'auto', ext: 'taxName' }, { name: 'taxAmount', type: 'number', setup: 'auto', ext: 'taxAmount' }]),
    2: activate,
    3: [...upload('Invoice', 'invoice_schema', ['sample-invoice-genai.pdf']), ...openDoc('sample-invoice-genai.pdf'), { at: '#daiPage', n: 'total_amount from the pretrained model, snNumber and contact from the LLM.' }] };

})();
