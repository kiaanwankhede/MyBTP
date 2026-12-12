/* SAP Build Store, rebuilt from the SAP Build Process Automation help (Use the Store, Explore the Store,
   Create Projects from a Template, Update to the Latest Version). Content packages are dummy data. */
'use strict';
(function () {
  const B = () => S.build;
  const H = p => SB.H('store' + (p ? '/' + p : ''));
  const U = SB.ui.store = SB.ui.store || { q: '', f: {}, sort: 'Last Updated', desc: true, tab: 'Overview' };
  const day = n => Date.now() - n * 864e5;
  const fmtD = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const dl = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };

  // type: Business Process | Actions | Task Automation | Live Process; fmt: Ready to use / Template
  const P = (id, name, type, sub, fmt, catalog, product, publisher, lob, industry, paid, version, updated, desc, steps, arts, extra = {}) =>
    Object.assign({ id, name, type, sub, fmt, catalog, product, publisher, lob, industry, paid, version, updated: day(updated), desc, steps, arts }, extra);
  const PKGS = [
    P('sales-order-approval', 'Sales Order Approval', 'Business Process', 'Process', ['Ready to use', 'Template'], 'Business Content', 'SAP S/4HANA Cloud', 'SAP', 'Sales', 'Cross Industry', false, '1.1.0', 6,
      'Routes sales orders above a value threshold to the sales manager for approval, then notifies the customer. Prerequisites: an SAP S/4HANA Cloud system reachable through a BTP destination and the sales order API (API_SALES_ORDER_SRV).',
      ['Sales order is created in SAP S/4HANA Cloud', 'A decision checks the order value against the threshold', 'The sales manager approves or rejects in the My Inbox app', 'The customer gets an e-mail with the result'],
      [['Process', 'Sales Order Approval'], ['Decision', 'Approval Threshold'], ['Form', 'Approval Form'], ['Data Type', 'SalesOrder'], ['Actions', 'Sales Order (A2X)']],
      { news: [['1.1.0', 'The approval threshold moved into a decision table.'], ['1.0.1', 'Fixed the customer e-mail subject.']], deps: ['SAP S/4HANA Cloud Sales Order Actions 1.0.0'] }),
    P('purchase-requisition', 'Purchase Requisition Approval', 'Business Process', 'Process', ['Template'], 'Business Content', 'SAP S/4HANA', 'SAP', 'Sourcing and Procurement', 'Cross Industry', false, '2.0.3', 20,
      'Multi-step approval of purchase requisitions: a decision picks the approvers by cost center and amount, each approver gets a task, and the requisition is released in SAP S/4HANA.',
      ['Requester submits the request form', 'A decision determines the approval levels', 'Approvers act on their tasks in sequence', 'The requisition is released through an action'],
      [['Process', 'Purchase Requisition Approval'], ['Decision', 'Determine Approvers'], ['Form', 'Request Form'], ['Form', 'Approval Form'], ['Data Type', 'Requisition']]),
    P('bp-onboarding', 'Business Partner Onboarding with Data Validation', 'Live Process', 'Workflow', ['Ready to use'], 'Business Content', 'SAP Master Data Governance', 'SAP', 'Finance', 'Cross Industry', false, '1.4.2', 35,
      'Live process content (SAP Workflow Management) that validates new business partner data, checks duplicates and routes the request to the master data specialist. Needs the destination described in "Configure Destination for Live Process Projects".',
      ['Request is raised from the start form', 'Validation rules check the data', 'Master data specialist reviews', 'Business partner is created in the back end'],
      [['Workflow', 'BP Onboarding'], ['Business Rules', 'BP Validation Rules'], ['Visibility Scenarios', 'BP Onboarding Visibility'], ['Files', 'Configuration guide.pdf']]),
    P('invoice-extraction', 'Invoice Processing with Document Information Extraction', 'Task Automation', 'Automation', ['Ready to use', 'Template'], 'Business Content', 'SAP S/4HANA', 'SAP', 'Finance', 'Cross Industry', false, '3.2.0', 12,
      'An unattended automation that picks invoice PDFs from a folder, extracts header and line items with Document Information Extraction, and posts supplier invoices.',
      ['Read PDFs from the input folder', 'Extract fields with Document Information Extraction', 'Post the supplier invoice', 'Move the file to the done folder'],
      [['Automation', 'Process Invoices'], ['Automation', 'Post Invoice'], ['Data Type', 'InvoiceHeader'], ['Files', 'Test invoices.zip']]),
    P('s4-bp-actions', 'SAP S/4HANA Cloud Business Partner Actions', 'Actions', 'Actions', ['Ready to use'], 'Business Content', 'SAP S/4HANA Cloud', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.0.5', 50,
      'Actions that encapsulate the Business Partner (A2X) OData API: read, create and update business partners and their addresses.',
      ['Add the actions project to the lobby', 'Release and publish it to the library', 'Use the actions in processes and Joule skills'],
      [['Action', 'GET /A_BusinessPartner'], ['Action', 'GET /A_BusinessPartner(\'{BusinessPartner}\')'], ['Action', 'POST /A_BusinessPartner'], ['Action', 'PATCH /A_BusinessPartnerAddress']], { ops: ['GET /A_BusinessPartner', "GET /A_BusinessPartner('{BusinessPartner}')", 'POST /A_BusinessPartner', 'PATCH /A_BusinessPartnerAddress'], dest: 'S4HANA_BP' }),
    P('employee-onboarding', 'Employee Onboarding', 'Business Process', 'Process', ['Template'], 'Business Content', 'SAP SuccessFactors', 'SAP', 'Human Resources', 'Cross Industry', false, '1.2.0', 28,
      'Forms and tasks for a new hire: equipment request, IT accounts, buddy assignment and a welcome e-mail.',
      ['HR starts the process with the new hire data', 'IT and facilities get their tasks', 'The manager confirms the buddy', 'A welcome e-mail goes out'], [['Process', 'Employee Onboarding'], ['Form', 'New Hire Form'], ['Document Template', 'Welcome Letter']]),
    P('freight-tracking', 'Freight Order Tracking', 'Business Process', 'Process', ['Ready to use'], 'Business Content', 'SAP S/4HANA', 'Example Partner GmbH', 'Supply Chain', 'Retail', 'Not Entitled', '2.1.0', 9,
      'Partner content: tracks freight orders, raises exceptions when a delivery is late and informs the customer service team.',
      ['Freight order event arrives', 'Delay check', 'Exception task for customer service'], [['Process', 'Track Freight Order'], ['Visibility Scenarios', 'Freight Order Tracking']]),
    P('customer-returns', 'Customer Return Processing', 'Business Process', 'Process', ['Ready to use', 'Template'], 'Business Content', 'SAP S/4HANA Cloud', 'Example Partner GmbH', 'Sales', 'Consumer Products', 'Entitled', '1.0.2', 14,
      'Partner content you are entitled to: inspects returned goods, decides on refund or replacement and creates the credit memo request.',
      ['Return is registered', 'Inspection task', 'Decision: refund or replacement', 'Credit memo request created'], [['Process', 'Customer Return'], ['Decision', 'Refund Rules'], ['Form', 'Inspection Form']]),
    P('sdk-excel', 'Excel SDK', 'Task Automation', 'SDK', ['Ready to use'], 'Automation SDK', 'SAP Build Process Automation', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.42.0', 4,
      'Activities to open, read, write and save Microsoft Excel workbooks in automations (for example Open Excel Instance, Get Values, Set Values, Save Workbook).',
      ['Add the SDK as a dependency of an automation project'], [['Activity', 'Open Excel Instance'], ['Activity', 'Open Workbook'], ['Activity', 'Get Values (Cells)'], ['Activity', 'Set Values (Cells)'], ['Activity', 'Save Workbook'], ['Activity', 'Close Excel Instance']]),
    P('sdk-outlook', 'Outlook SDK', 'Task Automation', 'SDK', ['Ready to use'], 'Automation SDK', 'SAP Build Process Automation', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.38.0', 4,
      'Activities to read, send and move Microsoft Outlook e-mails and attachments.', ['Add the SDK as a dependency of an automation project'], [['Activity', 'Open Outlook Session'], ['Activity', 'Search Mails'], ['Activity', 'Send Mail'], ['Activity', 'Save Attachments']]),
    P('sdk-pdf', 'PDF SDK', 'Task Automation', 'SDK', ['Ready to use'], 'Automation SDK', 'SAP Build Process Automation', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.21.0', 11,
      'Activities to open PDF files and read their text, pages and form fields.', ['Add the SDK as a dependency of an automation project'], [['Activity', 'Open PDF'], ['Activity', 'Get Text'], ['Activity', 'Get Number of Pages'], ['Activity', 'Close PDF']]),
    P('mi-first-process', 'MI: Build Your First Business Process', 'Business Process', 'Process', ['Ready to use'], 'Learning Content', 'SAP Build Process Automation', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.0.0', 60,
      'Learning content linked to the SAP Developer Tutorial mission: a sales order approval with a form, a decision and an approval step. Not for productive use.',
      ['Start form', 'Decision', 'Approval form', 'Notification'], [['Process', 'Order Processing'], ['Form', 'Order Form'], ['Decision', 'Auto Approval']]),
    P('mi-first-automation', 'MI: Build Your First Automation', 'Task Automation', 'Automation', ['Ready to use', 'Template'], 'Learning Content', 'SAP Build Process Automation', 'SAP', 'Cross Line of Business', 'Cross Industry', false, '1.0.1', 45,
      'Learning content: an attended automation that reads an Excel file and fills a web form. Not for productive use.', ['Read Excel', 'Open the web page', 'Fill the form'], [['Automation', 'Fill Orders'], ['Files', 'orders.xlsx']]),
    P('supplier-onboarding', 'Supplier Onboarding', 'Live Process', 'Workflow', ['Ready to use'], 'Business Content', 'SAP Ariba', 'SAP', 'Sourcing and Procurement', 'Cross Industry', false, '1.1.4', 70,
      'Live process content for onboarding suppliers with questionnaires and an approval chain.', ['Supplier fills the questionnaire', 'Buyer reviews', 'Approval chain'], [['Workflow', 'Supplier Onboarding'], ['Business Rules', 'Supplier Risk Rules']]),
  ];
  SB.STORE = PKGS;
  const FILTERS = [['Catalog', 'catalog'], ['Project Type', 'type'], ['Format Type', 'fmt'], ['Product', 'product'], ['Publisher', 'publisher'], ['Line of Business', 'lob'], ['Industry', 'industry'], ['Price', 'price']];
  const price = p => p.paid ? ['Paid', p.paid] : ['Free'];
  const val = (p, k) => k === 'fmt' ? p.fmt : k === 'price' ? price(p) : [p[k]];
  const inLobby = p => B().projects.find(x => x.storeId === p.id) || (p.type === 'Actions' && (B().actions || []).find(x => x.storeId === p.id));
  const cmpV = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  const outdated = p => { const x = inLobby(p); return x && x.storeVersion && cmpV(x.storeVersion, p.version) < 0; };
  const ensure = () => { const so = B().projects.find(x => x.name === 'SalesOrderApproval'); if (so && !so.storeId) { so.storeId = 'sales-order-approval'; so.storeVersion = '1.0.1'; save(); } };

  function list() {
    const q = U.q.toLowerCase();
    let l = PKGS.filter(p => (!q || [p.name, p.desc, p.publisher, p.product, p.lob].some(s => s.toLowerCase().includes(q))) && FILTERS.every(([, k]) => !(U.f[k] || []).length || val(p, k).some(v => U.f[k].includes(v))));
    l = l.sort((a, b) => (U.sort === 'Name' ? a.name.localeCompare(b.name) : a.updated - b.updated) * (U.desc ? -1 : 1));
    const facet = ([t, k]) => { const opts = [...new Set(PKGS.flatMap(p => val(p, k)))].sort(); const sel = U.f[k] || [];
      return `<div class="st-facet"><div class="st-fh">${esc(t)}${sel.length ? ` <ui5-link data-cb="${cb(() => { U.f[k] = []; render(); })}">Clear</ui5-link>` : ''}</div>${opts.map(o => `<ui5-checkbox wrapping-type="Normal" text="${esc(o)} (${PKGS.filter(p => val(p, k).includes(o)).length})" ${sel.includes(o) ? 'checked' : ''} data-chg="${cb(el => { U.f[k] = el.checked ? [...sel, o] : sel.filter(x => x !== o); render(); })}"></ui5-checkbox>`).join('')}</div>`; };
    const tile = p => { const x = inLobby(p);
      return `<div class="st-tile" data-cb="${cb(() => go(H(p.id)))}"><div class="st-th"><span class="st-ic ${p.type.replace(/\W/g, '')}"><ui5-icon name="${ICON[p.type]}"></ui5-icon></span><div><div class="st-tn">${esc(p.name)}</div><div class="small muted">${esc(p.publisher)}</div></div>${outdated(p) ? `<ui5-button class="st-upd" design="Transparent" icon="synchronize" tooltip="Update to ${esc(p.version)}" data-cb="${cb(() => update(p))}"></ui5-button>` : ''}</div>
        <div class="st-td">${esc(p.desc)}</div><div class="st-tags">${p.fmt.map(f => `<span class="st-tag ${f === 'Template' ? 'tp' : 'rd'}">${f}</span>`).join('')}${p.paid ? `<span class="st-tag pd">${p.paid === 'Entitled' ? 'Paid · Entitled' : 'Paid'}</span>` : ''}${x ? '<span class="st-tag in">In Lobby</span>' : ''}</div>
        <div class="st-tf"><span>${esc(p.sub === 'SDK' ? 'Automation SDK' : p.type)}</span><span>v${esc(p.version)}</span></div></div>`; };
    return { full: true, cls: 'ct-page st-page', html: learn('The <b>Store</b> holds prebuilt content from SAP and partners. <b>Ready to use</b> packages are added to the lobby as they are; <b>Template</b> packages create a new project you can change. Filter by catalog (Automation SDK, Business Content, Learning Content), project type, format type, product, publisher, line of business, industry and price. An Update icon shows when a newer version of a package in your lobby exists. Content packages here are dummy data.', 'docs') +
      `<div class="st-wrap"><aside class="st-side"><div class="st-sh"><b>Filters</b>${Object.values(U.f).some(a => a.length) ? `<ui5-link data-cb="${cb(() => { U.f = {}; render(); })}">Clear All</ui5-link>` : ''}</div>${FILTERS.map(facet).join('')}</aside>
      <section class="st-main"><div class="ct-lh"><h2>Store</h2><span class="grow"></span><ui5-input id="stQ" class="ct-search" placeholder="Search" value="${esc(U.q)}" show-clear-icon data-enter="${cb(el => { U.q = el.value; render(); })}" data-chg="${cb(el => { U.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <ui5-button design="Transparent" icon="sort" tooltip="Sort" data-cb="${cb(el => showMenu(el, [['Last Updated', true], ['Last Updated', false], ['Name', false], ['Name', true]].map(([s, d]) => ({ label: `${s} (${s === 'Name' ? (d ? 'Z-A' : 'A-Z') : (d ? 'newest first' : 'oldest first')})`, icon: U.sort === s && U.desc === d ? 'accept' : '', fn: () => { U.sort = s; U.desc = d; render(); } }))))}"></ui5-button></div>
        <div class="small muted" style="margin:.25rem 0 .75rem">Items (${l.length})${(U.f.price || []).includes('Paid') ? ' · Paid packages: Entitled means you bought it, Not Entitled means it can be purchased' : ''}</div>
        <div class="st-grid">${l.map(tile).join('') || illus('NoSearchResults', 'No results found', 'Modify your search or filter preferences.', '', 'Spot')}</div></section></div>` };
  }
  const ICON = { 'Business Process': 'process', Actions: 'action', 'Task Automation': 'it-system', 'Live Process': 'workflow-tasks' };

  function detail(id) {
    const p = PKGS.find(x => x.id === id); if (!p) return { full: true, cls: 'ct-page', html: illus('NoData', 'Package not found', '', `<ui5-button data-cb="${cb(() => go(H()))}">Store</ui5-button>`) };
    const x = inLobby(p); const ready = p.fmt.includes('Ready to use'), tpl = p.fmt.includes('Template'); const locked = p.paid === 'Not Entitled';
    const tabsL = ['Overview', 'Artifacts', 'Documentation', "What's New", 'Versions', 'Dependencies']; const tab = tabsL.includes(U.tab) ? U.tab : 'Overview';
    const acts = locked ? '<ui5-button disabled design="Emphasized">Add</ui5-button>' :
      (x ? `<ui5-button design="Emphasized" data-cb="${cb(() => openIt(p, x))}">Open</ui5-button>${outdated(p) ? `<ui5-button icon="synchronize" data-cb="${cb(() => update(p))}">Update</ui5-button>` : ''}` : '') +
      (!x && ready && tpl ? `<ui5-split-button id="stAdd" design="Emphasized" data-cb="${cb(() => add(p))}">Add</ui5-split-button>` : !x && ready ? `<ui5-button id="stAdd" design="Emphasized" data-cb="${cb(() => add(p))}">Add</ui5-button>` : '') +
      (tpl && (x || !ready) ? `<ui5-button ${!ready && !x ? 'design="Emphasized"' : ''} data-cb="${cb(() => fromTemplate(p))}">Create from Template</ui5-button>` : '');
    const body = {
      Overview: () => `<h3>Description</h3><p>${esc(p.desc)}</p><h3>Key Process Steps</h3><ol>${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <h3>Media</h3><div class="st-media">${p.steps.slice(0, 3).map((s, i) => `<div class="st-shot"><div class="st-shot-bar"></div><div class="st-shot-body"><b>${i + 1}</b> ${esc(s)}</div></div>`).join('')}</div>
        <div class="st-kv">${kv([['Line of Business', esc(p.lob)], ['Industry', esc(p.industry)], ['Product', esc(p.product)]])}</div>`,
      Artifacts: () => table([{ h: 'Type', f: a => esc(a[0]) }, { h: 'Name', f: a => `<b>${esc(a[1])}</b>` }], p.arts),
      Documentation: () => `<p>The configuration guide explains how to set up the package: destinations, roles and environment variables.</p><ui5-button icon="download" data-cb="${cb(() => dl(p.id + '-configuration-guide.txt', `${p.name} ${p.version}\nConfiguration guide (MyBTP dummy)\n\n1. Create the BTP destinations the actions use.\n2. Add the package to the lobby.\n3. Set the environment variables after deployment.\n\nSteps covered:\n${p.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n`, 'text/plain'))}">Configuration Guide</ui5-button>`,
      "What's New": () => table([{ h: 'Version', f: n => esc(n[0]) }, { h: 'Changes', f: n => esc(n[1]) }], p.news || [[p.version, 'Initial version']]),
      Versions: () => table([{ h: 'Version', f: v => `<b>${esc(v[0])}</b>` }, { h: 'Date', f: v => fmtD(v[1]) }, { h: 'Status', f: (v, i) => i ? 'Retired (only the latest version can be added)' : badge('Latest', 'ok') }], [[p.version, p.updated], ...(p.news || []).slice(1).map((n, i) => [n[0], p.updated - (i + 1) * 30 * 864e5])]),
      Dependencies: () => table([{ h: 'Dependent Project', f: d => esc(d) }], p.deps || [], { empty: 'This project has no dependencies.' }),
    };
    return { full: true, cls: 'ct-page st-page', html: `<ui5-breadcrumbs class="crumbs"><ui5-breadcrumbs-item href="${H()}" data-href="${H()}">Store</ui5-breadcrumbs-item><ui5-breadcrumbs-item>${esc(p.name)}</ui5-breadcrumbs-item></ui5-breadcrumbs>
      <div class="ct-ehead st-head"><span class="st-ic big ${p.type.replace(/\W/g, '')}"><ui5-icon name="${ICON[p.type]}"></ui5-icon></span><div><h2 style="margin:0">${esc(p.name)}</h2>
        <div class="ct-emeta"><div><span class="muted">Type:</span><span>${esc(p.type)} · ${esc(p.sub)}</span></div><div><span class="muted">Publisher:</span><span>${esc(p.publisher)}</span></div><div><span class="muted">Version:</span><span>${esc(p.version)}</span></div><div><span class="muted">Catalog:</span><span>${esc(p.catalog)}</span></div><div><span class="muted">Last Modified:</span><span>${fmtD(p.updated)}</span></div></div>
        <div class="st-tags" style="margin-top:.5rem">${p.fmt.map(f => `<span class="st-tag ${f === 'Template' ? 'tp' : 'rd'}">${f}</span>`).join('')}${p.paid ? `<span class="st-tag pd">Paid · ${esc(p.paid)}</span>` : '<span class="st-tag">Free</span>'}${x ? `<span class="st-tag in">In Lobby${x.storeVersion ? ' · ' + esc(x.storeVersion) : ''}</span>` : ''}</div></div>
        <div class="ct-eacts">${acts}</div></div>
      ${locked ? '<ui5-message-strip design="Critical" hide-close-button style="margin:.5rem 0">You are not entitled to this package. Buy it from the SAP Store to add it to your tenant.</ui5-message-strip>' : ''}
      ${tabsCb(tabsL, tab, t => { U.tab = t; render(); }).replace('class="tabs"', 'class="tabs ct-etabs"')}<div class="ct-card st-body">${body[tab]()}</div>`,
      after: () => { const sp = $('#stAdd'); if (sp && sp.tagName === 'UI5-SPLIT-BUTTON') sp.addEventListener('arrow-click', () => showMenu(sp, [{ label: 'Add', icon: 'add', fn: () => add(p) }, { label: 'Create from Template', icon: 'copy', fn: () => fromTemplate(p) }])); } };
  }
  function openIt(p, x) { if (p.type === 'Actions') go('#/build/actions'); else SB.open(x); }
  function add(p, name, desc) {
    if (p.sub === 'SDK') { const l = (B().sdks = B().sdks || []); if (!l.some(s => s.storeId === p.id)) l.push({ storeId: p.id, name: p.name, version: p.version, at: Date.now(), activities: p.arts.map(a => a[1]) }); commit(`${p.name} added. Use it in automation projects as a dependency.`); go('#/build/sdk'); return; }
    if (p.type === 'Actions') { (B().actions = B().actions || []).unshift({ id: uid('act'), name: name || p.name.replace(/\W+/g, ''), dest: p.dest, ops: p.ops.slice(), status: 'Draft', storeId: p.id, storeVersion: p.version, desc: p.desc }); commit('Added to the lobby'); go('#/build/lobby'); return; }
    const t = p.type === 'Task Automation' ? 'Automation' : 'Process';
    const nm = name || p.name.replace(/^MI: /, '').replace(/[^A-Za-z0-9]+/g, ''); if (!name && B().projects.some(x => x.name === nm)) { fromTemplate(p, 'Add'); return; }
    const np = SB.newProject(nm, t, desc || p.desc, { source: name ? 'Template' : 'Store', storeId: name ? undefined : p.id, storeVersion: name ? undefined : p.version, live: p.type === 'Live Process', lob: p.lob, product: p.product });
    if (t === 'Process') np.artifacts = p.arts.filter(a => ['Process', 'Workflow'].includes(a[0])).map(a => ({ id: uid('a'), kind: 'Process', name: a[1], trigger: 'Form', steps: p.steps.slice(1).map(s => ({ id: uid('s'), type: /approv|review|task|inspect/i.test(s) ? 'Approval' : 'Action', name: s, cfg: {} })) }))
      .concat(p.arts.filter(a => !['Process', 'Workflow'].includes(a[0])).map(a => ({ id: uid('a'), kind: a[0], name: a[1] })));
    commit(name ? `Project ${nm} created from the template` : 'Added to the lobby'); go('#/build/lobby');
  }
  function fromTemplate(p, mode) {
    form({ title: p.type === 'Task Automation' ? 'Create Automation' : 'Create Business Process', size: 'sm', intro: mode === 'Add' ? 'A project with this name is already in the lobby. Enter another name.' : `Create a new project from the template <b>${esc(p.name)}</b> ${esc(p.version)}.`,
      values: { name: p.name.replace(/^MI: /, '').replace(/[^A-Za-z0-9]+/g, '') + (mode === 'Add' ? '2' : 'Copy'), desc: p.desc.slice(0, 120) },
      fields: [{ name: 'name', label: 'Project Name', req: true, validate: x => SB.nameErr(x) }, { name: 'desc', label: 'Short Description', type: 'textarea' }], submit: 'Create',
      onSubmit: v => add(p, v.name.trim(), v.desc) });
  }
  function update(p) {
    const x = inLobby(p); if (!x) return;
    confirmDlg('Update to the Latest Version', `Update <b>${esc(x.name)}</b> from ${esc(x.storeVersion)} to <b>${esc(p.version)}</b>? Your changes to the Store artifacts are replaced by the new version.`, () => { x.storeVersion = p.version; x.modified = Date.now(); commit(`${x.name} was updated to version ${p.version}`); }, 'Update');
  }
  SB.pages.store = ctx => { SB.ensure(); ensure(); const id = ctx.parts[1]; return id ? detail(id) : list(); };
})();
