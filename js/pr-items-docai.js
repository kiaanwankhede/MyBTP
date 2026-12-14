/* Practice items, phase 2 (part 3): the SAP Document AI tutorials (setup with free tier or trial, the basic UI with machine
   learning, schemas and templates for purchase orders and custom documents, generative AI extraction, and the workspace).
   Each item follows the SAP tutorial of the same slug on developers.sap.com; the steps are short summaries in MyBTP's words,
   checked against the cockpit (entitlements, instances, subscriptions, trust, users) and the Document AI data (S.dai). */
'use strict';
(function () {
  if (!window.PR) return;
  const TECH = 'document-information-extraction';
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const DOC = p => `#/document-ai/${p}`;
  const RC_ADMIN = 'Document_Information_Extraction_UI_Templates_Admin';
  const saOf = x => { const s = x.sas()[0]; return s || null; };
  const L = PR.L; const m = PR.m;
  const goSa = p => x => { const sa = S.subaccounts.find(s => s.name === L.docai) || saOf(x) || S.subaccounts.find(s => s.id === 'sa-ai'); go(sa ? `#/cockpit/sa/${sa.id}/${p}` : '#/cockpit/ga/explorer'); };
  const hasEnt = (sa, svc, plans) => (sa.ents || []).some(e => e.svc === svc && (!plans || plans.includes(e.plan)));
  const entDone = (x, svc, plans) => x.added('ent').some(o => o.e.svc === svc && (!plans || plans.includes(o.e.plan))) || S.subaccounts.some(sa => hasEnt(sa, svc, plans) && x.visited(new RegExp(`^#/cockpit/sa/${sa.id}/entitlements`)));
  const inst = (x, plans) => x.added('inst').find(o => o.i.svc === TECH && (!plans || plans.includes(o.i.plan)));
  const key = x => x.added('key').some(o => o.i.svc === TECH);
  const sub = (x, svc) => x.added('sub').find(o => o.x.svc === svc) || null;
  const subOrHas = (x, svc) => !!sub(x, svc) || S.subaccounts.some(sa => (sa.subs || []).some(s => s.svc === svc) && x.visited(new RegExp(`^#/cockpit/sa/${sa.id}/(instances|marketplace)`)));
  const trusted = x => x.added('trust').some(o => o.t.origin !== 'sap.default') || S.subaccounts.some(sa => (sa.trust || []).some(t => t.origin !== 'sap.default') && x.visited(new RegExp(`^#/cockpit/sa/${sa.id}/trust`)));
  const userWith = (x, rc) => x.added('user').some(o => (o.u.rcs || []).includes(rc)) || S.subaccounts.some(sa => (sa.users || []).some(u => u.idp !== 'Default identity provider' && (u.rcs || []).includes(rc)));
  const inApp = x => x.visited(/^#\/document-ai\/(documents|schemas|templates)/);
  const S_IDP = [
    { t: 'Get a tenant for Cloud Identity Services', d: 'Service Marketplace › <b>Cloud Identity Services</b> › <b>Create</b>, plan default (Application). The basic UI and the workspace log you on through this tenant.', go: goSa('marketplace'), ok: x => subOrHas(x, 'identity') },
    { t: 'Activate your Cloud Identity Services account', d: 'Open the activation e-mail, set a password and continue; the administration console opens. MyBTP sends no e-mail, so just mark this step done.', manual: true },
    { t: 'Establish trust', d: 'Security › <b>Trust Configuration</b> › <b>Establish Trust</b>: choose your Cloud Identity Services tenant, Next three times, Finish.', go: goSa('trust'), ok: trusted },
  ];
  const S_SUB = (what) => ({ t: `Subscribe to the SAP Document AI ${what}`, d: 'Service Marketplace › <b>SAP Document AI</b> › <b>Create</b>, plan <b>default</b> (subscription). It needs a service instance in the same subaccount.', go: goSa('marketplace'), ok: x => subOrHas(x, TECH) });
  const S_USER = { t: 'Create your user and assign the role collection', d: `Security › <b>Users › Create</b>: your user with your Cloud Identity Services tenant as identity provider. Then <b>Assign Role Collection</b>: ${code(RC_ADMIN)} (in a trial ${code(RC_ADMIN + '_trial')}).`, go: goSa('users'), ok: x => userWith(x, RC_ADMIN) };
  const S_APP = { t: 'Go to the application', d: 'Instances and Subscriptions › the SAP Document AI row › <b>Go to Application</b>. The basic UI opens on Document.', go: DOC('documents'), ok: inApp };
  const S_INST = (plans, label, name = L.daiInst, kname = L.daiKey) => [
    { t: 'Check your entitlements', d: `Subaccount › <b>Entitlements</b>: is SAP Document AI there? If not, <b>Edit › Add Service Plans</b>, SAP Document AI, plans ${label} and <b>default (Application)</b>, then Save.`, go: goSa('entitlements'), ok: x => entDone(x, TECH) },
    { t: 'Create the service instance', d: `Service Marketplace › <b>SAP Document AI › Create</b>: plan ${label}, name ${code(name)}, Create, then View Instance.`, go: goSa('marketplace'), ok: x => !!inst(x, plans) },
    { t: 'Create a service key', d: `In the instance row choose <b>…</b> › <b>Create Service Key</b>, name ${code(kname)}. View it: the url, uaa clientid and clientsecret are what API clients use to get a token.`, go: goSa('instances'), ok: key },
  ];
  const S_SA_NEW = { t: `Create and open ${L.docai}`, d: `In the <a href="#/cockpit/ga/explorer">Account Explorer</a> choose <b>Create › Subaccount</b>: display name ${m(L.docai)}, region ${esc(L.region)}, subdomain ${m(L.docaiSub)}. Open it. If it exists from an earlier exercise, just open it.`, go: '#/cockpit/ga/explorer', ok: x => S.subaccounts.some(sa => sa.name === L.docai && x.visited(new RegExp(`^#/cockpit/sa/${sa.id}`))) || x.added('sa').length > 0 && x.visited(/^#\/cockpit\/sa\//) };
  const TRIAL = `MyBTP has no separate trial account: do the trial steps in ${L.docai} too. Plans and role collections are the same without the _trial suffix.`;

  /* ===================== setup ===================== */
  PR.tut('cp-aibus-dox-free-service-instance', {
    about: `Free tier: entitlements, a service instance with plan free and a service key, in a new subaccount ${L.docai}. (AI-Dev already has a premium instance, so it is not used here.)`,
    steps: [S_SA_NEW, ...S_INST(['free', 'blocks_of_100', 'premium_edition', 'embedded_edition'], `${code('free')} (Free Tier)`)],
  });
  PR.tut('cp-aibus-dox-service-instance', {
    about: `Trial: a service instance with plan blocks_of_100 and a service key. ${TRIAL}`,
    use: [['SAP Document AI instance', `${m('doc-ai-trial')}, plan ${m('blocks_of_100')} (a second instance next to ${m(L.daiInst)}; the app keeps using the first one)`], ['Service key', m('doc-ai-trial-key')]],
    steps: [S_SA_NEW,
      { t: 'Find SAP Document AI in the Service Marketplace', d: 'Service Marketplace › search <b>SAP Document AI</b> and open the tile.', go: goSa('marketplace'), ok: x => x.visited(new RegExp(`^#/cockpit/sa/[^/]+/marketplace/${TECH}`)) },
      ...S_INST(['blocks_of_100', 'free', 'premium_edition', 'embedded_edition'], code('blocks_of_100'), 'doc-ai-trial', 'doc-ai-trial-key').slice(1)],
  });
  PR.tut('cp-aibus-dox-free-ui-sub', {
    about: 'Subscribe to the basic UI (free tier): a Cloud Identity Services tenant, trust, the subscription, your user with the admin role collection.',
    steps: [{ t: `Open ${L.docai}`, d: `Open the subaccount ${m(L.docai)}, where the instance ${m(L.daiInst)} is.`, go: goSa('overview'), ok: x => x.visited(/^#\/cockpit\/sa\//) },
      { t: 'Check the Cloud Identity Services entitlement', d: 'Entitlements: Cloud Identity Services with plan default (Application). If it is missing, Edit › Add Service Plans.', go: goSa('entitlements'), ok: x => entDone(x, 'identity') },
      ...S_IDP, S_SUB('basic UI'), S_USER, S_APP],
  });
  PR.tut('cp-aibus-dox-ui-sub', {
    about: `Subscribe to the basic UI (trial). ${TRIAL}`,
    steps: [S_IDP[0], S_IDP[1], S_IDP[2], S_SUB('application'), S_USER, S_APP],
  });
  PR.tut('cp-aibus-doc-ai-workspace', {
    about: 'The workspace needs a service instance with premium_edition or embedded_edition. Do this one in AI-Dev: it already has such an instance (doc-ai) and the subscription.',
    use: [['Subaccount', `${m(L.aidev)}: it has the instance ${m('doc-ai')} with plan ${m('premium_edition')}, which the workspace needs (the free plan of ${L.docai} has no workspace)`], ['SAP Document AI instance', `${m('doc-ai')} (premium_edition, already there)`], ['Service key', null], ['Open the app', `${m(L.aidev)} › Instances and Subscriptions › SAP Document AI › Go to Application`]],
    steps: [{ t: `Open ${L.aidev}`, d: `Open the subaccount ${m(L.aidev)}: its SAP Document AI instance ${m('doc-ai')} has the premium_edition plan.`, go: '#/cockpit/sa/sa-ai/overview', ok: x => x.visited(/^#\/cockpit\/sa\/sa-ai/) },
      { t: 'Check the Cloud Identity Services entitlement', d: 'Entitlements: Cloud Identity Services, plan default (Application) or additional-tenant.', go: goSa('entitlements'), ok: x => entDone(x, 'identity') },
      ...S_IDP, S_SUB('workspace'),
      { t: 'Assign authorization policies', d: 'The workspace uses authorization policies of SAP Cloud Identity Services (Applications › SAP Document AI › Authorization Policies, for example <b>Admin</b>). In MyBTP open the workspace, user menu › <b>Authorization Policies</b>, and apply the policies you want.', go: DOC('workspace/home'),
        ok: x => !!(S.dai && Array.isArray(S.dai.wsPol) && S.dai.wsPol.length) },
      { t: 'Go to the application and switch to the workspace', d: 'Go to Application. If Permission Denied appears, choose the link "here"; in the basic UI switch <b>Workspace</b> on (or replace /ui in the URL with /workspace).', go: DOC('documents'), ok: x => x.visited(/^#\/document-ai\/workspace/) },
    ],
  });

  /* ===================== basic UI: machine learning, schemas, templates ===================== */
  // sample files with the names the extraction recognizes (MyBTP draws the page from the file name)
  const pdf = t => `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R>>endobj\n4 0 obj<</Length ${t.length + 40}>>stream\nBT /F1 12 Tf 72 720 Td (${t}) Tj ET\nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`;
  window.DAI_SAMPLE = name => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([pdf(name)], { type: 'application/pdf' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); if (typeof toast === 'function') toast(`Downloaded ${name}`); };
  const SM = (file, label) => `<a href="#" onclick="DAI_SAMPLE('${file}');return false">${label || file}</a>`;
  const docs = (x, f) => x.added('ddoc').filter(d => { try { return f(d); } catch (e) { return false; } });
  const schs = (x, f) => x.added('dsch').filter(s => { try { return f(s); } catch (e) { return false; } });
  const tpls = (x, f) => x.added('dtpl').filter(t => { try { return f(t); } catch (e) { return false; } });
  const lastV = s => s.versions[s.versions.length - 1] || { header: [], line: [] };
  const fieldsOf = s => [...lastV(s).header, ...lastV(s).line];
  const activeV = s => s.versions.some(v => v.status === 'ACTIVE');
  const done = d => d.status === 'DONE' || d.status === 'CONFIRMED';
  const filled = d => !!d.res && [...(d.res.header || []), ...(d.res.lines || []).flat()].some(f => f.value !== '');
  const S_SCHEMA_OPEN = { t: 'Open Schema Configuration', d: 'In the basic UI choose <b>Schema Configuration</b> on the left. The SAP schemas (invoice, payment advice, purchase order and SAP_OCROnly_schema for custom documents) can be used as they are but not edited; copy one to change it. You need the role collection Document_Information_Extraction_UI_Templates_Admin.', go: DOC('schemas'), ok: x => x.visited(/^#\/document-ai\/schemas/) };
  const S_ACT = (f) => ({ t: 'Activate the schema', d: 'Open the schema and choose <b>Activate</b>: the status goes from DRAFT to ACTIVE. To change it later you deactivate it first.', go: DOC('schemas'), ok: x => schs(x, s => f(s) && activeV(s)).length > 0 });

  PR.tut('cp-aibus-dox-ui', {
    about: 'Upload invoices with an SAP schema, read the machine learning results with their confidence, edit them and delete documents.',
    steps: [
      { t: 'Upload documents with an SAP schema', d: `Document › <b>+</b> (Upload Document): document type <b>Invoice</b>, the proposed SAP schema, then drop files or choose +. Use your own invoices or ${SM('sample-invoice-1.pdf', 'Sample Invoice 1')}, ${SM('sample-invoice-2.pdf', 'Sample Invoice 2')}, ${SM('sample-invoice-3.pdf', 'Sample Invoice 3')}. Confirm: the status goes from PENDING to DONE.`, go: DOC('documents'),
        ok: x => docs(x, d => d.type === 'invoice' && done(d)).length > 0 },
      { t: 'Understand schemas', d: 'A schema lists the header fields and line item fields to extract. Open Schema Configuration and look at SAP_invoice_schema: you can use SAP schemas unchanged but not edit or delete them.', go: DOC('schemas'), ok: x => x.visited(/^#\/document-ai\/schemas\/.+/) },
      { t: 'See and edit the extraction results', d: 'Open a document: page preview, header fields and line items with confidence colors (red up to 50%, orange up to 79%, green from 80%). Choose <b>Edit</b>, change a value or select text in the preview and assign it to a field, add a line item, and <b>Save</b>.', go: DOC('documents'),
        ok: x => x.did('dai-edit', e => e.type === 'invoice') },
      { t: 'Delete documents', d: 'Select one or more documents in the list and choose <b>Delete</b>.', go: DOC('documents'), ok: x => x.did('dai-del', () => true) },
    ],
  });
  const poSch = s => s.doc === 'purchaseOrder' && !s.sap;
  PR.tut('cp-aibus-dox-ui-schema', {
    about: 'Your own schema for purchase orders: standard fields with default extractors (setup type auto) and custom fields (setup type manual) for the header and the line items.',
    steps: [
      S_SCHEMA_OPEN,
      { t: 'Create the schema purchase_order_schema', d: `Choose <b>Create</b>: name ${code('purchase_order_schema')} (no blanks), document type <b>Purchase Order</b>. Open it from the list.`, go: DOC('schemas'), ok: x => schs(x, poSch).length > 0 },
      { t: 'Header fields', d: `<b>Add</b> header fields: ${code('purchaseOrderNumber')} string, auto, extractor documentNumber; ${code('purchaseOrderStatus')} string, manual (a custom field); then the others from the tutorial's table (dates, amounts, supplier and buyer).`, go: DOC('schemas'),
        ok: x => schs(x, s => poSch(s) && lastV(s).header.some(f => f.setup === 'auto' && f.ext) && lastV(s).header.some(f => f.setup === 'manual')).length > 0 },
      { t: 'Line item fields', d: 'Add line item fields such as materialNumber, description, quantity, unitPrice and netAmount (auto with their extractors) and a custom one.', go: DOC('schemas'), ok: x => schs(x, s => poSch(s) && lastV(s).line.length >= 2).length > 0 },
      S_ACT(poSch),
    ],
  });
  const poTpl = t => t.doc === 'purchaseOrder';
  PR.tut('cp-aibus-dox-ui-template', {
    about: `A template teaches Document AI the layout of one sender's purchase orders. Sample files: ${SM('sample-purchase-order-1.pdf', 'Sample Purchase Order 1')} and ${SM('sample-purchase-order-2.pdf', 'Sample Purchase Order 2')}.`,
    steps: [
      { t: 'Create the template', d: `Template › <b>+</b>: name ${code('purchase_order_template')}, document type Purchase Order, schema ${code('purchase_order_schema')}. OK: the template is DRAFT and has no documents yet.`, go: DOC('templates'), ok: x => tpls(x, poTpl).length > 0 },
      { t: 'Upload a purchase order with your schema', d: `Document › +: Purchase Order, schema ${code('purchase_order_schema')}, <b>no template</b>; upload Sample Purchase Order 1 and wait for DONE.`, go: DOC('documents'), ok: x => docs(x, d => d.type === 'purchaseOrder' && !d.tpl && done(d)).length > 0 },
      { t: 'Edit the extraction results', d: 'Open it, <b>Edit</b>, correct the header fields and at least two line items (type values or select them in the preview), <b>Save</b>.', go: DOC('documents'), ok: x => x.did('dai-edit', e => e.type === 'purchaseOrder') },
      { t: 'Add the document to the template', d: `Choose <b>Add to template</b>, select ${code('purchase_order_template')}, Add, OK.`, go: DOC('documents'), ok: x => tpls(x, t => poTpl(t) && (t.docs || []).length > 0).length > 0 },
      { t: 'Activate the template', d: `Template › ${code('purchase_order_template')} › <b>Activate</b>: DRAFT becomes ACTIVE.`, go: DOC('templates'), ok: x => tpls(x, t => poTpl(t) && t.status === 'ACTIVE').length > 0 },
      { t: 'Use the template', d: `Upload Sample Purchase Order 2 with ${code('purchase_order_schema')} <b>and</b> ${code('purchase_order_template')}. The fields come from the template layout.`, go: DOC('documents'), ok: x => docs(x, d => d.type === 'purchaseOrder' && d.tpl && done(d) && filled(d)).length > 0 },
    ],
  });
  const poaSch = s => s.doc === 'custom' && !s.sap && lastV(s).header.some(f => /shipper|ein|fullname/i.test(f.name));
  PR.tut('cp-aibus-dox-ui-schema-custom', {
    about: 'Custom documents (here a power of attorney) have no default extractors: every field is your own. With setup type manual the values come from a template.',
    steps: [
      S_SCHEMA_OPEN,
      { t: 'Create the schema power_of_attorney_schema', d: `<b>Create</b>: name ${code('power_of_attorney_schema')}, document type <b>Custom</b>, OCR engine Document.`, go: DOC('schemas'), ok: x => schs(x, s => s.doc === 'custom' && !s.sap).length > 0 },
      { t: 'Header fields', d: `Add, all with setup type manual: ${code('shipperNumber')}, ${code('fullName')}, ${code('EIN')}, ${code('state')}, ${code('fullAddress')}, ${code('capacity')} (string) and ${code('date')} (date).`, go: DOC('schemas'),
        ok: x => schs(x, s => poaSch(s) && lastV(s).header.length >= 5 && lastV(s).header.every(f => f.setup === 'manual')).length > 0 },
      S_ACT(poaSch),
    ],
  });
  const cusTpl = t => t.doc === 'custom';
  PR.tut('cp-aibus-dox-ui-template-custom', {
    about: `Sample files: ${SM('sample-power-of-attorney-1.pdf', 'Power of Attorney 1')}, ${SM('sample-power-of-attorney-2.pdf', 'Power of Attorney 2')}, ${SM('sample-power-of-attorney-3.pdf', 'Power of Attorney 3')}.`,
    steps: [
      { t: 'Create the template', d: `Template › +: ${code('power_of_attorney_template')}, Custom, schema ${code('power_of_attorney_schema')}.`, go: DOC('templates'), ok: x => tpls(x, cusTpl).length > 0 },
      { t: 'Upload a power of attorney with your schema', d: `Document › +: Custom, ${code('power_of_attorney_schema')}, no template; upload Power of Attorney 1. It is DONE but empty: manual fields need a template.`, go: DOC('documents'), ok: x => docs(x, d => d.type === 'custom' && /attorney/i.test(d.name) && done(d)).length > 0 },
      { t: 'Enter the values', d: '<b>Edit</b> and fill every header field, typing or selecting the text in the preview (for example the EIN). <b>Save</b>.', go: DOC('documents'), ok: x => x.did('dai-edit', e => e.type === 'custom') },
      { t: 'Add it to the template', d: `<b>Add to template</b> › ${code('power_of_attorney_template')} › Add › OK.`, go: DOC('documents'), ok: x => tpls(x, t => cusTpl(t) && (t.docs || []).length > 0).length > 0 },
      { t: 'Activate the template', d: `Template › ${code('power_of_attorney_template')} › <b>Activate</b>.`, go: DOC('templates'), ok: x => tpls(x, t => cusTpl(t) && t.status === 'ACTIVE').length > 0 },
      { t: 'Use the template', d: `Upload Power of Attorney 2 (and 3) with ${code('power_of_attorney_schema')} and ${code('power_of_attorney_template')}: the values are found at the same places.`, go: DOC('documents'), ok: x => docs(x, d => d.type === 'custom' && d.tpl && done(d) && filled(d)).length > 0 },
    ],
  });

  /* ===================== generative AI ===================== */
  const PREM = 'Generative AI extraction needs an instance with plan premium_edition, embedded_edition or free (in a trial: blocks_of_100). The AI-Dev subaccount has premium_edition.';
  const dnSch = s => s.doc === 'custom' && !s.sap && fieldsOf(s).some(f => /deliveryNote/i.test(f.name));
  PR.tut('cp-aibus-dox-ui-gen-ai', {
    about: `Fields with setup type auto and no default extractor are extracted by an LLM; the field name, label and description act as the prompt. ${PREM} Samples: ${SM('sample-delivery-note.pdf', 'delivery note')}, ${SM('sample-resume.pdf', 'résumé')}, ${SM('sample-birth-certificate.pdf', 'birth certificate (Chinese)')}, ${SM('sample-work-contract.pdf', 'work contract (German)')}.`,
    steps: [
      { t: 'Create the schema delivery_note_schema', d: `Schema Configuration › Create: ${code('delivery_note_schema')}, Custom, Document.`, go: DOC('schemas'), ok: x => schs(x, s => s.doc === 'custom' && !s.sap).length > 0 },
      { t: 'Add the data fields (setup type auto)', d: `Header: ${code('deliveryNoteNumber')}, ${code('purchaseOrderNumber')} (string), ${code('deliveryDate')} (date). Line items: ${code('materialNumber')} (string), ${code('quantity')} (number), ${code('unitOfMeasure')} (string). All auto.`, go: DOC('schemas'),
        ok: x => schs(x, s => dnSch(s) && lastV(s).header.length >= 3 && lastV(s).line.length >= 3 && fieldsOf(s).every(f => f.setup === 'auto')).length > 0 },
      S_ACT(dnSch),
      { t: 'Get the extraction results', d: 'Document › +: Custom, delivery_note_schema; upload the delivery note sample and Confirm. Open it when DONE: header fields and line items extracted by the LLM.', go: DOC('documents'),
        ok: x => docs(x, d => d.type === 'custom' && dnSch(DAI.schema(d.schema) || { versions: [{ header: [], line: [] }] }) && done(d) && filled(d)).length > 0 },
      { t: 'Try other custom documents', d: 'Repeat with the résumé (firstName, lastName, degree, employer, jobTitle with descriptions), the birth certificate in Chinese (name, birthDate, motherName, fatherName, registrationNumber) or the work contract in German (companyName, employeeName, limitedContract, salary, startDate).', go: DOC('schemas'),
        ok: x => docs(x, d => d.type === 'custom' && /resume|birth|contract/i.test(d.name) && done(d) && filled(d)).length > 0 },
    ],
  });
  const invSch = s => s.doc === 'invoice' && !s.sap;
  PR.tut('cp-aibus-dox-ui-gen-ai-std', {
    about: `Standard documents can mix both: fields with a default extractor use the pretrained model, fields without one use an LLM (give them a description). ${PREM} Sample: ${SM('sample-invoice-genai.pdf', 'invoice')}.`,
    steps: [
      { t: 'Create the schema invoice_schema', d: `Schema Configuration › Create: ${code('invoice_schema')}, document type Invoice.`, go: DOC('schemas'), ok: x => schs(x, invSch).length > 0 },
      { t: 'Add the data fields', d: `Header: ${code('total_amount')} number, auto, extractor grossAmount; ${code('snNumber')} with description "source number", auto, no extractor; ${code('contact')} "contact information (email address)"; taxName and taxAmount with their extractors. Add the line items from the tutorial too.`, go: DOC('schemas'),
        ok: x => schs(x, s => invSch(s) && lastV(s).header.some(f => f.setup === 'auto' && f.ext) && lastV(s).header.some(f => f.setup === 'auto' && !f.ext && (f.desc || '').trim())).length > 0 },
      S_ACT(invSch),
      { t: 'Get the extraction results', d: 'Document › +: Invoice, invoice_schema, upload the sample and Confirm. Compare the fields from the pretrained model with those from the LLM.', go: DOC('documents'),
        ok: x => docs(x, d => d.type === 'invoice' && invSch(DAI.schema(d.schema) || {}) && done(d) && filled(d)).length > 0 },
    ],
  });
})();
