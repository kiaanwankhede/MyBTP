/* SAP Build lobby, rebuilt from SAP Build help (Using the Lobby, Create a Project, Manage Existing Projects, Import Project,
   Clone Repositories, Add Projects From Dev Space) and the lobby screenshots in the tutorials (Dec 2026).
   Screens not rebuilt yet still come from build.js (OLD). */
'use strict';
const SB = window.SB = { pages: {}, ui: { view: 'All Projects', q: '', filterBar: false, f: {}, open: null, otab: 'General', sort: { by: 'modified', desc: true }, quick: true } };
(function () {
  const OLD = Products.build;
  const H = p => `#/build/${p}`; SB.H = H;
  const B = () => S.build;
  const U = SB.ui;
  const ME = () => S.me.email;

  /* ---------- project types: what the wizard offers and how the lobby shows them ---------- */
  // tool: where the project opens; icon/color: the round project icon in the lobby
  const TYPES = {
    'Process': { tool: 'SAP Build Process Automation', icon: 'process', c: 'pa', d: 'Build a business process to automate a workflow.', use: 'Automating sales orders, invoice management, approval flows.', skills: 'Business process knowledge' },
    'Automation': { tool: 'SAP Build Process Automation', icon: 'process', c: 'pa', d: 'Automate repetitive tasks across applications.', use: 'Copying data between applications, reading files and e-mails, filling forms in desktop and web applications.', skills: 'Basic knowledge of the applications to automate' },
    'Joule Agent and Skill': { tool: 'Joule Studio, classic edition', icon: 'ai', c: 'js' },
    'Full-Stack Node.JS': { tool: 'SAP Business Application Studio', icon: 'source-code', c: 'bas', d: 'Build a full-stack application with the SAP Cloud Application Programming Model and Node.js.', use: 'Business services with a data model, OData APIs and an SAP Fiori elements UI.', skills: 'JavaScript, CDS', cat: 'Full-Stack' },
    'Full-Stack Java': { tool: 'SAP Business Application Studio', icon: 'source-code', c: 'bas', d: 'Build a full-stack application with the SAP Cloud Application Programming Model and Java.', use: 'Business services with a data model, OData APIs and an SAP Fiori elements UI.', skills: 'Java, Spring Boot, CDS', cat: 'Full-Stack' },
    'Full-Stack ABAP': { tool: 'SAP Business Application Studio', icon: 'source-code', c: 'bas', d: 'Build a RAP business object and service in an ABAP system.', use: 'Extensions in SAP BTP, ABAP environment or SAP S/4HANA Cloud Public Edition.', skills: 'ABAP, ABAP RESTful Application Programming Model', cat: 'Full-Stack' },
    'SAP Fiori application': { tool: 'SAP Business Application Studio', icon: 'sap-ui5', c: 'bas', d: 'Generate an SAP Fiori elements or freestyle SAPUI5 application for an OData service.', use: 'List reports, object pages, worklists and analytical apps on top of existing services.', skills: 'SAPUI5, OData', cat: 'Frontend' },
    'Web & Mobile Application': { tool: 'SAP Build Apps', icon: 'iphone', c: 'apps', d: 'Create web and mobile apps with a drag-and-drop editor.', use: 'Simple business apps, forms and mobile apps for iOS and Android.', skills: 'No coding needed', cat: 'Frontend' },
    'SAP HANA Cloud Intelligent Data Applications': { tool: 'SAP Business Application Studio', icon: 'database', c: 'bas', d: 'Build data applications that run directly in SAP HANA Cloud.', use: 'Tables, calculation views, procedures, graph, spatial and JSON documents.', skills: 'SQL, SQLScript, CDS', cat: 'Backend' },
    'Application Backend': { tool: 'SAP Build Apps', icon: 'database', c: 'apps', d: 'Create a data model and functions that a SAP Build Apps app can use.', use: 'Storing app data and running server-side logic without code.', skills: 'No coding needed', cat: 'Backend' },
    'Mobile Application': { tool: 'SAP Business Application Studio', icon: 'iphone-2', c: 'bas', d: 'Build a metadata-based app with the Mobile Development Kit for iOS, Android and web.', use: 'Offline-capable mobile apps for field work.', skills: 'MDK metadata, JavaScript rules', cat: 'Mobile' },
  };
  const CATS = { 'Full-Stack': 'Applications that involve both frontend and backend development.', Frontend: 'Develop interactive web user interfaces.', Backend: 'Server-side application development.', Mobile: 'Develop and manage mobile applications.' };
  const SITE_TYPES = { 'Admin Console': 'Access and manage company settings and configurations.', 'Manage Workspaces and Workpages': 'Manage settings and features of your workspace and access its work pages.', 'Business Content Management': 'Manage business content such as apps, groups, and roles.' };
  SB.TYPES = TYPES;
  const typeOf = p => p.type === 'Build Apps' ? 'Web & Mobile Application' : p.type;
  const T = p => TYPES[typeOf(p)] || { icon: 'product', c: 'pa' };
  const GEM = '<svg viewBox="0 0 24 24" class="sb-gem"><path d="M7 5h10l4 5-9 10L3 10z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 10.5 12 14l2.5-3.5" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  SB.GEM = GEM;
  SB.icon = (p, big) => `<span class="sb-picon ${T(p).c} ${big ? 'big' : ''}">${T(p).c === 'js' ? GEM : `<ui5-icon name="${T(p).icon}"></ui5-icon>`}</span>`;

  /* ---------- data: upgrade the old seed once ---------- */
  function ensure() {
    const b = B(); if (b.lobbyV === 2) return;
    const old = Date.now() - 20 * 864e5;
    b.projects.forEach(p => {
      p.created = p.created || p.modified || old; p.createdBy = p.createdBy || ME(); p.source = p.source || 'Created';
      p.members = p.members && p.members.length ? p.members : [{ email: ME(), auth: 'Administrator' }];
      (p.versions || []).forEach(v => { v.created = v.created || p.modified || old; v.by = v.by || ME(); v.notes = v.notes || 'First release'; });
    });
    const day = n => Date.now() - n * 864e5;
    const add = (p) => { if (!b.projects.some(x => x.name === p.name)) b.projects.push(Object.assign({ createdBy: ME(), source: 'Created', members: [{ email: ME(), auth: 'Administrator' }], versions: [], artifacts: [] }, p)); };
    add({ id: 'p-sales', name: 'SalesOrderApproval', type: 'Process', desc: 'Approve sales orders above a threshold, then notify the customer', created: day(41), modified: day(9), status: 'Deployed', source: 'Store', lob: 'Sales', product: 'SAP S/4HANA Cloud',
      members: [{ email: ME(), auth: 'Administrator' }, { email: 'alex.admin@example.com', auth: 'Developer' }, { email: 'vera.viewer@example.com', auth: 'Viewer' }],
      versions: [{ v: '1.0.0', state: 'Released', created: day(30), by: ME(), notes: 'First release' }, { v: '1.0.1', state: 'Deployed', env: 'Public', created: day(9), by: 'alex.admin@example.com', notes: 'Threshold moved to a decision', pub: true }],
      artifacts: [{ id: 'a-so', kind: 'Process', name: 'Sales Order Approval', trigger: 'Form', steps: [{ id: 's1', type: 'Approval', name: 'Sales manager approval', cfg: { subject: 'Approve sales order ${orderId}', recipients: 'sales.manager@example.com' } }] }] });
    add({ id: 'p-inv', name: 'InvoiceExtraction', type: 'Automation', desc: 'Read invoice PDFs from a folder and post them', created: day(15), modified: day(3), status: 'Editable', artifacts: [] });
    add({ id: 'p-risk', name: 'risk-management', type: 'Full-Stack Node.JS', desc: 'CAP service for risks and mitigations with a Fiori elements UI', created: day(12), modified: day(2), status: 'Editable', devSpace: 'MyDevSpace', artifacts: [] });
    b.devSpaces = b.devSpaces || [{ name: 'MyDevSpace', kind: 'Full-Stack Cloud Application', status: 'RUNNING', projects: ['risk-management', 'bookshop', 'incidents-app'] }, { name: 'FioriSpace', kind: 'SAP Fiori', status: 'STOPPED', projects: ['manage-products'] }];
    b.nodes = b.nodes || [{ name: 'BUILD_DEV', tag: 'SAP_Build', desc: 'Development tenant' }, { name: 'BUILD_QA', tag: 'SAP_Build', desc: 'Test tenant' }];
    b.transports = b.transports || [];
    b.recentTypes = b.recentTypes || [];
    b.lobbyV = 2; save();
  }

  /* ---------- helpers ---------- */
  const fmtD = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const who = e => e === ME() ? 'Me' : e;
  const latest = p => (p.versions || []).slice(-1)[0];
  const myAuth = p => ((p.members || []).find(m => m.email === ME()) || {}).auth;
  SB.open = p => {
    const t = typeOf(p);
    if (['Full-Stack Node.JS', 'Full-Stack Java', 'Full-Stack ABAP', 'SAP Fiori application', 'SAP HANA Cloud Intelligent Data Applications', 'Mobile Application'].includes(t)) { go(H('bas/' + p.id)); return; }
    go(H('project/' + p.id));
  };
  function views() {
    return {
      'All Projects': () => true,
      'My Projects': p => p.createdBy === ME(),
      'Projects to Work On': p => ['Administrator', 'Developer'].includes(myAuth(p)),
      'Projects to Deploy': p => (p.versions || []).some(v => v.state === 'Released') && !(p.versions || []).some(v => v.state === 'Deployed' && v === latest(p)),
    };
  }
  function statusOf(p) { const l = latest(p); return !l ? 'Editable' : l.state === 'Deployed' ? 'Deployed' : 'Released'; }
  function list() {
    const q = U.q.trim().toLowerCase(); const f = U.f;
    let l = B().projects.filter(views()[U.view] || (() => true)).filter(p => !q || [p.name, p.desc, typeOf(p), ...(p.versions || []).map(v => v.v)].some(x => String(x || '').toLowerCase().includes(q)));
    if (f.types && f.types.length) l = l.filter(p => f.types.includes(typeOf(p)));
    if (f.status && f.status.length) l = l.filter(p => f.status.includes(statusOf(p)));
    if (f.by) l = l.filter(p => p.createdBy.toLowerCase().includes(f.by.toLowerCase()) || (f.by.toLowerCase() === 'me' && p.createdBy === ME()));
    if (f.member) l = l.filter(p => (p.members || []).some(m => m.email.toLowerCase().includes(f.member.toLowerCase())));
    if (f.system) l = l.filter(p => (T(p).tool || '').includes(f.system));
    const k = U.sort.by; const dir = U.sort.desc ? -1 : 1;
    return l.slice().sort((a, b) => { const x = k === 'name' ? a.name.toLowerCase() : k === 'type' ? typeOf(a) : a[k] || 0; const y = k === 'name' ? b.name.toLowerCase() : k === 'type' ? typeOf(b) : b[k] || 0; return x < y ? -dir : x > y ? dir : 0; });
  }

  /* ---------- Quick Start ---------- */
  const QUICK = [
    { tag: 'Learning', t: 'Access our SAP Build Learning Journeys', img: 'doc', fn: () => window.open('https://learning.sap.com/learning-journeys?search=SAP%20Build', '_blank') },
    { tag: 'Learning', t: 'Discover Process Editor with Enhanced Layout', img: 'flow', fn: () => window.open('https://help.sap.com/docs/build-process-automation/sap-build-process-automation/create-process', '_blank') },
    { tag: 'Template', t: 'Create a Change and Innovation Approval Process', img: 'pie', fn: () => fromTemplate('ChangeAndInnovationApproval', 'Process', 'Approve change and innovation requests in two steps') },
    { tag: 'Template', t: 'Create a sample leave request process', img: 'flow', fn: () => fromTemplate('LeaveRequestApproval', 'Process', 'Sample leave request with manager approval') },
    { tag: 'Template', t: 'Create a sample E-commerce Application', img: 'cart', fn: () => fromTemplate('ECommerceApp', 'Web & Mobile Application', 'Sample shop with a product list and a cart') },
  ];
  const QIMG = {
    doc: '<svg viewBox="0 0 64 64"><path d="M14 12h26l10 10v30H14z" fill="#fff4e0" stroke="#f08a00" stroke-width="2.5" transform="rotate(-8 32 32)"/><path d="M22 30h18M22 37h16M22 44h12" stroke="#f08a00" stroke-width="3" stroke-linecap="round" transform="rotate(-8 32 32)"/><path d="M44 8l3-4M50 12l4-2" stroke="#f08a00" stroke-width="2.5" stroke-linecap="round"/></svg>',
    flow: '<svg viewBox="0 0 64 64"><rect x="8" y="6" width="48" height="52" rx="6" fill="#eef0f3"/><path d="M20 16h24M32 16v32M20 48h24M22 32h20" stroke="#5b738b" stroke-width="3.5" stroke-linecap="round"/><path d="M14 32h10" stroke="#0faa9b" stroke-width="4" stroke-linecap="round"/><path d="M40 32h10" stroke="#f08a00" stroke-width="4" stroke-linecap="round"/></svg>',
    pie: '<svg viewBox="0 0 64 64"><path d="M30 34V12a22 22 0 0 0-20 14z" fill="#e5e8ec"/><path d="M34 30V6a22 22 0 0 1 20 22z" fill="#6c32f0"/><path d="M30 38H8a22 22 0 0 0 22 22z" fill="#9aa5b1"/><path d="M34 38v22a22 22 0 0 0 22-22z" fill="#5b738b"/><path d="M52 6l4-4" stroke="#f08a00" stroke-width="2.5"/></svg>',
    cart: '<svg viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="34" rx="4" fill="#d6ebff"/><path d="M18 20h4l4 14h16l4-10H24" fill="none" stroke="#0064d9" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="39" r="2.5" fill="#0064d9"/><circle cx="40" cy="39" r="2.5" fill="#0064d9"/><path d="M14 50h36" stroke="#9aa5b1" stroke-width="3" stroke-linecap="round"/></svg>',
  };
  function quickStart() {
    const at = Math.min(U.qs || 0, QUICK.length - 3);
    return `<h2 class="sb-qs-h">Quick Start</h2><div class="sb-qs">${at > 0 ? `<ui5-button class="sb-qs-nav l" icon="slim-arrow-left" tooltip="Previous" data-cb="${cb(() => { U.qs = at - 1; render(); })}"></ui5-button>` : ''}
      ${QUICK.slice(at, at + 3).map(q => `<div class="sb-qcard" role="button" tabindex="0" data-cb="${cb(q.fn)}"><div class="sb-qimg">${QIMG[q.img]}</div><div><span class="sb-qtag">${q.tag}</span><div class="sb-qt">${esc(q.t)}</div></div></div>`).join('')}
      ${at + 3 < QUICK.length ? `<ui5-button class="sb-qs-nav r" icon="slim-arrow-right" tooltip="Next" data-cb="${cb(() => { U.qs = at + 1; render(); })}"></ui5-button>` : ''}</div>`;
  }
  function fromTemplate(name, type, desc) {
    let n = name; let i = 1; while (B().projects.some(p => p.name === n)) n = name + '_' + (i++);
    createWizard({ obj: type === 'Process' ? 'Automated Process' : 'Application', cat: TYPES[type].cat, type, name: n, desc, startAt: 'name', template: true });
  }

  /* ---------- the lobby ---------- */
  SB.pages.lobby = () => {
    ensure();
    const rows = list();
    const hero = `<div class="sb-hero ${U.quick ? 'qs' : ''}"><div class="sb-hero-top"><div><h1>Welcome to SAP Build</h1><p>Create apps, automate processes, and build business sites using productivity or no-code tools.</p></div>
      <div class="sb-env"><span>${esc((B().tenant || {}).type || 'Development')}</span><ui5-icon name="hint" interactive tooltip="About this tenant" data-cb="${cb(el => tenantPop(el))}"></ui5-icon>
      <ui5-button design="Default" icon="${U.quick ? 'hide' : 'show'}" data-cb="${cb(() => { U.quick = !U.quick; render(); })}" tooltip="${U.quick ? 'Hide Quick Start' : 'Show Quick Start'}">${U.quick ? 'Hide' : 'Show'}</ui5-button></div></div>
      ${U.quick ? quickStart() : ''}</div>`;
    const bar = `<div class="sb-bar"><ui5-button design="Transparent" class="sb-variant" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, Object.keys(views()).map(v => ({ label: v, icon: v === U.view ? 'accept' : '', fn: () => { U.view = v; U.open = null; render(); } }))))}">${esc(U.view)}</ui5-button>
      <div class="sb-search"><ui5-input id="sbQ" placeholder="Search by Project name and description" value="${esc(U.q)}" show-clear-icon data-enter="${cb(el => { U.q = el.value; render(); })}" data-chg="${cb(el => { U.q = el.value; render(); })}"></ui5-input><ui5-button icon="search" tooltip="Search" data-cb="${cb(() => { U.q = $('#sbQ').value; render(); })}"></ui5-button></div>
      <span class="grow"></span><ui5-button icon="refresh" tooltip="Refresh" data-cb="${cb(() => { render(); toast('Projects refreshed'); })}"></ui5-button>
      <ui5-link data-cb="${cb(() => { U.filterBar = !U.filterBar; render(); })}">${U.filterBar ? 'Hide Filter Bar' : 'Show Filter Bar'}</ui5-link></div>` + (U.filterBar ? filterBar() : '');
    const acts = `<ui5-split-button id="sbCreate" design="Emphasized">Create</ui5-split-button>
      <ui5-button design="Transparent" icon="download-from-cloud" tooltip="Import" data-cb="${cb(() => importDlg())}"></ui5-button>
      <ui5-button design="Transparent" icon="sort" tooltip="Sort" data-cb="${cb(() => sortDlg())}"></ui5-button>`;
    const tableHtml = `<div class="sb-tcard"><div class="sb-th"><h3>Items (${rows.length})</h3><span class="grow"></span>${acts}</div>
      <div class="sb-grid sb-ghead"><span></span><span>Name</span><span>Type</span><span>Versions</span><span>Members</span><span>Options</span><span></span></div>
      ${rows.length ? rows.map(row).join('') : `<div class="sb-empty">${illus('NoSearchResults', B().projects.length ? 'No projects found' : 'No projects yet', B().projects.length ? 'Try changing your search or filters.' : 'Choose Create to start your first project.', '', 'Spot')}</div>`}</div>`;
    return { full: true, cls: 'sb-lobby', html: hero + `<div class="sb-barwrap">${bar}</div><div class="sb-tarea">${learn('The <b>lobby</b> lists every project in this SAP Build tenant. <b>Create</b> asks what you want to build (Application, Automated Process, Joule Agent and Skill, Business Site) and opens the right tool. Open a project row (arrow at the end) for its <b>General</b> details, released <b>Versions</b> (export, save as new project, transport) and <b>Members</b>.', 'docs')}${tableHtml}</div>`,
      after: () => {
        const sp = $('#sbCreate'); if (!sp) return;
        sp.addEventListener('click', () => createWizard());
        sp.addEventListener('arrow-click', () => showMenu(sp, [{ label: 'Clone from Git', icon: 'download', fn: cloneDlg }, { label: 'Add from Dev Space', icon: 'add-folder', fn: devSpaceDlg },
          ...(B().recentTypes.length ? [null, ...B().recentTypes.map(t => ({ label: t, icon: (TYPES[t] || {}).icon, fn: () => createWizard({ type: t, obj: objOf(t), cat: (TYPES[t] || {}).cat, startAt: 'name' }) }))] : [])]));
      } };
  };
  const objOf = t => ['Process', 'Automation'].includes(t) ? 'Automated Process' : t === 'Joule Agent and Skill' ? 'Joule Agent and Skill' : 'Application';
  function tenantPop(el) {
    const pop = document.createElement('ui5-popover'); pop.headerText = 'Tenant'; pop.innerHTML = `<div style="padding:.75rem 1rem;max-width:20rem" class="small">${esc((B().tenant || {}).desc || '')}${(B().tenant || {}).desc ? '<br><br>' : ''}This SAP Build tenant is marked as a <b>${esc((B().tenant || {}).type || 'Development')}</b> tenant${(B().tenant || {}).name ? ` (${esc(B().tenant.name)})` : ''}. Build and test projects here, then transport released versions to your test and production tenants.<br><br>Subaccount: Build-Dev<br>Region: Europe (Frankfurt)</div>`;
    pop.addEventListener('close', () => pop.remove()); document.body.appendChild(pop); pop.opener = el; pop.open = true;
  }
  function filterBar() {
    const f = U.f; const typesUsed = [...new Set(B().projects.map(typeOf))];
    const mcb = (k, opts) => `<ui5-multi-combobox data-chg="${cb(el => { U.f[k] = [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text); render(); })}">${opts.map(o => `<ui5-mcb-item text="${esc(o)}" ${(f[k] || []).includes(o) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>`;
    const inp = (k, ph) => `<ui5-input value="${esc(f[k] || '')}" placeholder="${esc(ph)}" show-clear-icon data-chg="${cb(el => { U.f[k] = el.value; render(); })}"></ui5-input>`;
    return `<div class="sb-fbar"><div><ui5-label>Project Type:</ui5-label>${mcb('types', typesUsed)}</div><div><ui5-label>Status:</ui5-label>${mcb('status', ['Editable', 'Released', 'Deployed'])}</div>
      <div><ui5-label>Created By:</ui5-label>${inp('by', 'E-mail or "me"')}</div><div><ui5-label>Members:</ui5-label>${inp('member', 'E-mail')}</div>
      <div><ui5-label>System:</ui5-label><ui5-select data-chg="${cb(el => { U.f.system = el.selectedOption.value; render(); })}">${['', 'SAP Build Process Automation', 'SAP Build Apps', 'SAP Business Application Studio', 'Joule Studio'].map(s => `<ui5-option value="${s}" ${(f.system || '') === s ? 'selected' : ''}>${s || 'All'}</ui5-option>`).join('')}</ui5-select></div>
      <div class="sb-fgo"><ui5-button design="Transparent" data-cb="${cb(() => { U.f = {}; render(); })}">Clear</ui5-button></div></div>`;
  }
  function row(p) {
    const vs = p.versions || []; const l = latest(p); const open = U.open === p.id;
    const mem = (p.members || []).length;
    return `<div class="sb-row ${open ? 'open' : ''}"><div class="sb-grid">${SB.icon(p)}
      <div><ui5-link class="sb-pname" data-cb="${cb(() => SB.open(p))}">${esc(p.name)}</ui5-link><div class="sb-pdesc">${esc(p.desc || '')}</div></div>
      <div>${esc(typeOf(p))}</div>
      <div>${vs.length ? `<ui5-link data-cb="${cb(() => { U.open = p.id; U.otab = 'Versions'; render(); })}">${vs.length} Available</ui5-link><div class="sb-latest">Latest: ${esc(l.v)}</div>` : ''}</div>
      <div><ui5-link data-cb="${cb(() => { U.open = p.id; U.otab = 'Members'; render(); })}">${mem === 1 && p.members[0].email === ME() ? 'Me' : mem + ' members'}</ui5-link></div>
      <div><ui5-button design="Transparent" icon="overflow" tooltip="More Options" data-cb="${cb(el => showMenu(el, projectMenu(p)))}"></ui5-button></div>
      <div><ui5-button design="Transparent" icon="${open ? 'slim-arrow-down' : 'slim-arrow-right'}" tooltip="${open ? 'Collapse' : 'Expand'}" data-cb="${cb(() => { U.open = open ? null : p.id; if (!open) U.otab = 'General'; render(); })}"></ui5-button></div></div>
      ${open ? details(p) : ''}</div>`;
  }
  function projectMenu(p) {
    const admin = myAuth(p) === 'Administrator'; const dev = admin || myAuth(p) === 'Developer';
    return [{ label: 'Open', icon: 'action', fn: () => SB.open(p) }, { label: 'Rename Project', icon: 'edit', disabled: !dev, fn: () => renameDlg(p) },
      { label: 'Manage Members', icon: 'group', disabled: !admin, fn: () => membersDlg(p) }, null, { label: 'Delete', icon: 'delete', disabled: !admin, fn: () => deleteDlg(p) }];
  }

  /* ---------- the unfolded row: General, Versions, Members ---------- */
  const LOB = ['Asset Management', 'Finance', 'Human Resources', 'Manufacturing', 'Marketing', 'Procurement', 'R&D / Engineering', 'Sales', 'Service', 'Supply Chain'];
  const PRODUCTS = ['SAP S/4HANA Cloud', 'SAP S/4HANA', 'SAP SuccessFactors', 'SAP Ariba', 'SAP Concur', 'SAP Fieldglass', 'SAP Customer Experience', 'SAP Business Technology Platform', 'Non-SAP'];
  function details(p) {
    const tabsH = ['General', 'Versions', 'Members'].map(t => `<ui5-tab text="${t}${t === 'Versions' ? ` (${(p.versions || []).length + 1})` : t === 'Members' ? ` (${(p.members || []).length})` : ''}" ${U.otab === t ? 'selected' : ''} data-cb="${cb(() => { U.otab = t; render(); })}"></ui5-tab>`).join('');
    let body = '';
    if (U.otab === 'General') {
      const sel = (k, opts) => `<ui5-select class="sb-gsel" data-chg="${cb(el => { p[k] = el.selectedOption.value; save(); toast('Project updated'); })}"><ui5-option value="">Select</ui5-option>${opts.map(o => `<ui5-option value="${esc(o)}" ${p[k] === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>`;
      body = `<div class="sb-gen"><div><ui5-label>Description:</ui5-label><div>${esc(p.desc || '-')}</div></div><div><ui5-label>Project Type:</ui5-label><div>${esc(typeOf(p))}</div></div>
        <div><ui5-label>Created On:</ui5-label><div>${fmtD(p.created)}</div></div><div><ui5-label>Created By:</ui5-label><div>${esc(who(p.createdBy))}</div></div>
        <div><ui5-label>Source:</ui5-label><div>${esc(p.source || 'Created')}</div></div><div><ui5-label>Line of Business:</ui5-label>${sel('lob', LOB)}</div><div><ui5-label>Product:</ui5-label>${sel('product', PRODUCTS)}</div></div>`;
    } else if (U.otab === 'Versions') {
      const vs = (p.versions || []).slice().reverse();
      // SAP lists the editable state first: its ⋯ offers Save As New Project and Export of what you are working on
      const edRow = `<div class="sb-vrow sb-vedit"><span><b>Editable</b></span><span>${badge('Editable', '')}</span><span></span><span>${fmtD(p.modified || p.created)}</span><span>${esc(who(p.createdBy))}</span><span><ui5-button design="Transparent" icon="overflow" tooltip="More options" data-cb="${cb(el => showMenu(el, [{ label: 'Save as New Project', icon: 'save', fn: () => saveAsDlg(p, null) }, { label: 'Export', icon: 'download', fn: () => exportProject(p, null) }]))}"></ui5-button></span></div>`;
      body = `<div class="sb-vt"><div class="sb-vrow h"><span>Version</span><span>Status</span><span>Release Notes</span><span>Created On</span><span>Created By</span><span></span></div>${edRow}${vs.map(v => `<div class="sb-vrow"><span><b>${esc(v.v)}</b></span><span>${badge(v.state === 'Deployed' ? 'Deployed' : 'Released', v.state === 'Deployed' ? 'ok' : 'info')}${v.env ? `<div class="sb-latest">${esc(v.env)}</div>` : ''}</span><span>${esc(v.notes || '')}</span><span>${fmtD(v.created)}</span><span>${esc(who(v.by))}</span>
        <span><ui5-button design="Transparent" icon="overflow" tooltip="More options" data-cb="${cb(el => showMenu(el, [...(['Process', 'Automation'].includes(p.type) ? [{ label: v.pub ? 'Published to Library' : 'Publish to Library', icon: 'upload-to-cloud', disabled: v.state !== 'Deployed' || !!v.pub, fn: () => form({ title: 'Publish to Library', size: 'sm', intro: `Publish version <b>${esc(v.v)}</b> of ${esc(p.name)} so that it can be used in other projects, for example in a Joule skill (Run Process).`, fields: [], submit: 'Publish', onSubmit: () => { v.pub = true; p.pubV = v.v; commit(`${p.name} ${v.v} published to the library`); } }) }] : []), { label: 'Save as New Project', icon: 'save', fn: () => saveAsDlg(p, v) }, { label: 'Export', icon: 'download', fn: () => exportProject(p, v) }, { label: 'Transport', icon: 'shipping-status', fn: () => transportDlg(p, v) }, null, { label: 'Delete', icon: 'delete', disabled: v.state === 'Deployed', fn: () => confirmDlg('Delete Version', `Delete version ${esc(v.v)} of ${esc(p.name)}? This can't be undone.`, () => { p.versions = p.versions.filter(x => x !== v); commit(`Version ${v.v} deleted`); }, 'Delete', true) }]))}"></ui5-button></span></div>`).join('')}</div>${vs.length ? '' : '<div class="sb-none">No released versions yet. Open the project and choose <b>Release</b> to create one.</div>'}`;
    } else {
      body = `<div class="sb-mem">${(p.members || []).map(m => `<div class="sb-mrow"><ui5-avatar size="XS" initials="${esc(m.email.slice(0, 2).toUpperCase())}" color-scheme="Accent${(m.email.length % 9) + 1}"></ui5-avatar><span>${esc(m.email)}${m.email === ME() ? ' (Me)' : ''}</span><span class="muted">${esc(m.auth)}</span></div>`).join('')}
        <ui5-button design="Transparent" icon="group" ${myAuth(p) === 'Administrator' ? '' : 'disabled'} data-cb="${cb(() => membersDlg(p))}">Manage Members</ui5-button></div>`;
    }
    return `<div class="sb-det"><ui5-tabcontainer class="tabs sb-dtabs" collapsed fixed>${tabsH}</ui5-tabcontainer><div class="sb-dbody">${body}</div></div>`;
  }

  /* ---------- dialogs: rename, delete, members, save as, export, import, transport, sort ---------- */
  const NAME_RE = /^[A-Za-z][A-Za-z0-9 _-]*$/;
  function nameErr(n, except) {
    n = String(n || '').trim();
    if (!n) return 'Enter a project name';
    if (n.length > 64) return 'The name can have up to 64 characters';
    if (!NAME_RE.test(n)) return 'Start with a letter; use only letters, numbers, spaces, hyphens (-) and underscores (_)';
    if (B().projects.some(p => p !== except && p.name.toLowerCase() === n.toLowerCase())) return 'A project with this name already exists';
    return '';
  }
  SB.nameErr = nameErr;
  function renameDlg(p) {
    form({ title: 'Rename Project', size: 'sm', values: { name: p.name, desc: p.desc || '' }, fields: [{ name: 'name', label: 'Name', req: true, validate: v => nameErr(v, p) }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: 'Save',
      onSubmit: v => { p.name = v.name.trim(); p.desc = v.desc; p.modified = Date.now(); commit('Project renamed'); } });
  }
  function deleteDlg(p) {
    confirmDlg('Delete Project', `Are you sure you want to delete the project <b>${esc(p.name)}</b>? The project and all its versions are deleted for every member${['SAP Business Application Studio'].includes(T(p).tool) ? ', and its folder is removed from the dev space' : ''}. You can't undo this.`, () => { B().projects = B().projects.filter(x => x !== p); if (U.open === p.id) U.open = null; commit('Project deleted'); }, 'Delete', true);
  }
  function membersDlg(p) {
    const work = (p.members || []).map(m => Object.assign({}, m)); let err = '';
    const dir = [...new Set([...(S.ga && S.ga.users || []).map(u => u.email || u.id || u.name), 'alex.admin@example.com', 'vera.viewer@example.com', 'dev.one@example.com', 'process.owner@example.com'])].filter(Boolean);
    const { d, close } = dialogShell('Manage Members', 'wide');
    const draw = () => {
      d.innerHTML = `<div class="sb-mdlg"><div class="sb-madd"><div><ui5-label required show-colon>Share with</ui5-label><ui5-input id="mWho" placeholder="Enter e-mail address" show-suggestions ${err ? `value-state="Negative"` : ''}>${dir.filter(e => !work.some(m => m.email === e)).map(e => `<ui5-suggestion-item text="${esc(e)}"></ui5-suggestion-item>`).join('')}${err ? `<div slot="valueStateMessage">${esc(err)}</div>` : ''}</ui5-input></div>
        <div><ui5-label show-colon>Authorization</ui5-label><ui5-select id="mAuth">${['Viewer', 'Developer', 'Administrator'].map(a => `<ui5-option ${a === 'Developer' ? 'selected' : ''}>${a}</ui5-option>`).join('')}</ui5-select></div><ui5-button id="mAdd" design="Emphasized">Add</ui5-button></div>
        <div class="sb-vt"><div class="sb-vrow h m"><span>Member</span><span>Authorization</span><span></span></div>${work.map((m, i) => `<div class="sb-vrow m"><span>${esc(m.email)}${m.email === p.createdBy ? ' <span class="muted">(Creator)</span>' : ''}</span><span><ui5-select data-i="${i}" class="mSel" ${m.email === p.createdBy ? 'disabled' : ''}>${['Viewer', 'Developer', 'Administrator'].map(a => `<ui5-option ${a === m.auth ? 'selected' : ''}>${a}</ui5-option>`).join('')}</ui5-select></span><span>${m.email === p.createdBy ? '' : `<ui5-button design="Transparent" icon="decline" tooltip="Remove" class="mDel" data-i="${i}"></ui5-button>`}</span></div>`).join('')}</div>
        <p class="small muted">Viewer: view and deploy. Developer: also change, release and publish. Administrator: also manage members. Viewer isn't available for Business Application projects.</p></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="mSave">Save</ui5-button><ui5-button design="Transparent" id="mCancel">Cancel</ui5-button></div>`;
      $('#mAdd', d).addEventListener('click', () => {
        const e = $('#mWho', d).value.trim();
        err = !e ? 'Enter an e-mail address' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? 'Enter a valid e-mail address' : work.some(m => m.email === e) ? 'This user is already a member' : (T(p).tool === 'SAP Business Application Studio' && $('#mAuth', d).value === 'Viewer') ? 'Viewer is not available for Business Application projects' : '';
        if (!err) work.push({ email: e, auth: $('#mAuth', d).value }); draw();
      });
      $$('.mSel', d).forEach(s => s.addEventListener('change', () => { work[+s.dataset.i].auth = s.value; }));
      $$('.mDel', d).forEach(b => b.addEventListener('click', () => { work.splice(+b.dataset.i, 1); draw(); }));
      $('#mSave', d).addEventListener('click', () => { p.members = work; close(); commit('Members saved'); });
      $('#mCancel', d).addEventListener('click', close);
    };
    draw();
  }
  function saveAsDlg(p, v) {
    form({ title: 'Save as New Project', size: 'sm', intro: v ? `Creates an editable copy of version ${esc(v.v)} of ${esc(p.name)}.` : `Creates a copy of the editable version of ${esc(p.name)}.`, values: { name: p.name + '_copy', desc: p.desc || '' }, fields: [{ name: 'name', label: 'Project Name', req: true, validate: x => nameErr(x) }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: 'Save as New',
      onSubmit: x => { const c = JSON.parse(JSON.stringify(p)); Object.assign(c, { id: uid('p'), name: x.name.trim(), desc: x.desc, created: Date.now(), modified: Date.now(), createdBy: ME(), versions: [], status: 'Editable', source: v ? `${p.name} ${v.v}` : `${p.name} (Editable)`, members: [{ email: ME(), auth: 'Administrator' }] }); B().projects.unshift(c); commit(`Project ${c.name} created`); } });
  }
  function exportProject(p, v) {
    const ver = v ? v.v : ((p.versions || []).at(-1) || { v: '1.0.0' }).v; const fn = v ? `${p.name}_${v.v}.mtar` : `${p.name}.mtar`;
    const data = { format: 'mybtp-build-project', exported: new Date().toISOString(), version: ver, project: Object.assign(JSON.parse(JSON.stringify(p)), { versions: [] }) };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/octet-stream' })); a.download = fn; document.body.appendChild(a); a.click(); a.remove();
    toast(`Exported ${fn}`);
  }
  function importDlg() {
    const files = [];
    const { d, close } = dialogShell('Import', 'xl');
    const draw = () => {
      d.innerHTML = `<div class="sb-imp"><div class="sb-drop" id="impDrop"><svg viewBox="0 0 80 56" width="80"><path d="M14 18l10-12 8 12z" fill="#7fbdff"/><path d="M44 10l16-6 4 18-16 4z" fill="#9fd0ff"/><path d="M40 52V28m-8 8 8-8 8 8" stroke="#0064d9" stroke-width="4" fill="none" stroke-linecap="round"/></svg>
        <h3>Drag and Drop to Upload</h3><div class="muted">or</div><ui5-button id="impBrowse">Browse Files</ui5-button><div class="small muted">File Types Allowed: .mtar, .zip (Max: 400MB)</div><input type="file" id="impFile" accept=".mtar,.zip" multiple hidden></div>
        <div class="sb-impl"><b>Select only one project to import:</b><span class="grow"></span></div>
        <div class="sb-vt"><div class="sb-vrow h i"><span></span><span>Name</span><span>Version</span><span>Release Notes</span><span>Project Type</span><span>Source</span><span></span></div>
        ${files.length ? files.map((f, i) => `<div class="sb-vrow i ${f.sel ? 'sel' : ''}" data-i="${i}"><span><ui5-radio-button name="impSel" ${f.sel ? 'checked' : ''} ${f.err ? 'disabled' : ''} data-i="${i}"></ui5-radio-button></span><span>${esc(f.name)}${f.err ? `<div class="sb-err">${esc(f.err)}</div>` : ''}</span><span>${esc(f.version || '')}</span><span>${esc(f.notes || '')}</span><span>${esc(f.type || '')}</span><span>Uploaded</span><span><ui5-button design="Transparent" icon="decline" class="impX" data-i="${i}" tooltip="Remove"></ui5-button></span></div>`).join('') : '<div class="sb-none">No files uploaded. Export a released version from the lobby to get a .mtar file you can import here.</div>'}</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="impGo" ${files.some(f => f.sel) ? '' : 'disabled'}>Import</ui5-button><ui5-button design="Transparent" id="impClose">Close</ui5-button></div>`;
      const inp = $('#impFile', d);
      $('#impBrowse', d).addEventListener('click', () => inp.click());
      inp.addEventListener('change', () => readFiles([...inp.files]));
      const drop = $('#impDrop', d); drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); }); drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); readFiles([...e.dataTransfer.files]); });
      $$('ui5-radio-button', d).forEach(r => r.addEventListener('change', () => { files.forEach((f, i) => { f.sel = i === +r.dataset.i; }); draw(); }));
      $$('.impX', d).forEach(b => b.addEventListener('click', () => { files.splice(+b.dataset.i, 1); draw(); }));
      $('#impClose', d).addEventListener('click', close);
      $('#impGo', d).addEventListener('click', () => {
        const f = files.find(x => x.sel); if (!f) return;
        const p = f.data.project; let n = p.name; let i = 1; while (B().projects.some(x => x.name === n)) n = p.name + '_' + (i++);
        B().projects.unshift(Object.assign(p, { id: uid('p'), name: n, created: Date.now(), modified: Date.now(), createdBy: ME(), source: 'Imported', versions: [], members: [{ email: ME(), auth: 'Administrator' }] }));
        B().actions = B().actions || []; (f.data.actions || []).forEach(ac => { if (!B().actions.some(y => y.id === ac.id || y.name === ac.name)) B().actions.push(JSON.parse(JSON.stringify(ac))); });
        close(); commit(`Project ${n} imported`);
      });
    };
    const readFiles = list => {
      list.forEach(file => {
        const ent = { name: file.name, sel: false };
        if (!/\.(mtar|zip)$/i.test(file.name)) { ent.err = 'File type not allowed. Use .mtar or .zip.'; files.push(ent); draw(); return; }
        if (file.size > 400 * 1024 * 1024) { ent.err = 'The file is larger than 400 MB.'; files.push(ent); draw(); return; }
        const r = new FileReader(); r.onload = () => {
          try { const data = JSON.parse(r.result); if (data.format !== 'mybtp-build-project') throw new Error(); Object.assign(ent, { data, name: data.project.name, version: data.version, notes: '', type: typeOf(data.project) }); }
          catch (e) { ent.err = 'This file is not a project exported from SAP Build.'; }
          files.push(ent); if (files.filter(f => !f.err).length === 1) files.forEach(f => { f.sel = !f.err; }); draw();
        }; r.readAsText(file);
      });
    };
    draw();
  }
  function transportDlg(p, v) {
    form({ title: `Transport ${p.name}`, size: '', intro: `Version ${esc(v.v)}. Release notes: ${esc(v.notes || '-')}`, fields: [
      { name: 'node', label: 'Source Node', type: 'select', req: true, options: B().nodes.map(n => ({ v: n.name, l: `${n.name} (${n.desc})` })) },
      { name: 'desc', label: 'Transport Description', req: true, value: `${p.name} ${v.v}` }], submit: 'Transport',
    onSubmit: x => { const id = 'TR-' + (1000 + B().transports.length + 1); B().transports.push({ id, project: p.name, version: v.v, node: x.node, desc: x.desc, at: Date.now(), status: 'Initial' }); commit(`Transport request ${id} created on ${x.node}. Import it in SAP Cloud Transport Management.`); } });
  }
  function sortDlg() {
    form({ title: 'Sort', size: 'sm', values: { by: U.sort.by, dir: U.sort.desc ? 'desc' : 'asc' }, fields: [
      { name: 'by', label: 'Sort By', type: 'radio', options: [{ v: 'name', l: 'Name' }, { v: 'type', l: 'Type' }, { v: 'created', l: 'Created On' }, { v: 'modified', l: 'Last Modified' }] },
      { name: 'dir', label: 'Sort Order', type: 'radio', options: [{ v: 'asc', l: 'Ascending' }, { v: 'desc', l: 'Descending' }] }], submit: 'OK',
    onSubmit: x => { U.sort = { by: x.by, desc: x.dir === 'desc' }; render(); } });
  }
  function cloneDlg() {
    form({ title: 'Clone from Git', size: 'wide', fields: [
      { name: 'type', label: 'Application', type: 'select', req: true, value: 'Full-Stack Node.JS', options: ['Full-Stack Node.JS', 'Full-Stack Java', 'SAP Fiori application', 'Mobile Application'] },
      { name: 'url', label: 'Clone from Git', req: true, placeholder: 'https://github.com/<org>/<repository>.git', validate: x => /^https:\/\/\S+\.git$/.test(x.trim()) ? '' : 'Enter a Git repository URL that starts with https:// and ends with .git' },
      { name: 'name', label: 'Project Name', req: true, live: true, validate: x => nameErr(x) }, { name: 'desc', label: 'Description', type: 'textarea' },
      { name: 'space', label: 'Dev Space', type: 'select', req: true, value: B().devSpaces[0].name, options: B().devSpaces.map(s => s.name) }], submit: 'Create',
    live: (v, n) => n === 'url' && !v.name ? { name: (v.url.split('/').pop() || '').replace(/\.git$/, '') } : {},
    onSubmit: x => { const p = newProject(x.name, x.type, x.desc, { source: 'Git', git: x.url, devSpace: x.space }); commit(`Project ${p.name} cloned into dev space ${x.space}`); } });
  }
  function devSpaceDlg() {
    let step = 1; let space = B().devSpaces[0].name; let path = '/home/user/projects'; let found = null; const picked = new Set();
    const { d, close } = dialogShell('Add from Dev Space', 'wide');
    const draw = () => {
      const sp = B().devSpaces.find(s => s.name === space);
      d.innerHTML = `<div class="sb-ds">${step === 1 ? `<ui5-label required show-colon>Dev Space</ui5-label><ui5-select id="dsSel">${B().devSpaces.map(s => `<ui5-option value="${esc(s.name)}" ${s.name === space ? 'selected' : ''}>${esc(s.name)} (${esc(s.kind)}, ${esc(s.status)})</ui5-option>`).join('')}</ui5-select>`
        : `<ui5-label required show-colon>Location path</ui5-label><div class="row"><ui5-input id="dsPath" value="${esc(path)}" style="flex:1"></ui5-input><ui5-button id="dsGo">Go</ui5-button></div>
          ${found === null ? '' : found.length ? `<div class="sb-vt">${found.map(n => { const exists = B().projects.some(p => p.name === n); return `<div class="sb-vrow d"><ui5-checkbox data-n="${esc(n)}" ${picked.has(n) ? 'checked' : ''} ${exists ? 'disabled' : ''}></ui5-checkbox><span>${esc(n)}</span><span class="muted">${exists ? 'Already in the lobby' : path + '/' + esc(n)}</span></div>`; }).join('')}</div>` : `<div class="sb-none">No projects found in ${esc(path)} of ${esc(space)}.</div>`}`}</div>
        <div slot="footer" class="dlg-foot">${step === 2 ? '<ui5-button design="Transparent" id="dsPrev">Previous</ui5-button><ui5-button design="Emphasized" id="dsAdd" ' + (picked.size ? '' : 'disabled') + '>Add</ui5-button>' : '<ui5-button design="Emphasized" id="dsNext">Next</ui5-button>'}<ui5-button design="Transparent" id="dsCancel">Cancel</ui5-button></div>`;
      $('#dsCancel', d).addEventListener('click', close);
      $('#dsSel', d)?.addEventListener('change', e => { space = e.target.value; });
      $('#dsNext', d)?.addEventListener('click', () => { step = 2; found = null; draw(); });
      $('#dsPrev', d)?.addEventListener('click', () => { step = 1; draw(); });
      $('#dsGo', d)?.addEventListener('click', () => { path = $('#dsPath', d).value.trim().replace(/\/$/, ''); found = path === '/home/user/projects' ? sp.projects : []; draw(); });
      $$('ui5-checkbox', d).forEach(c => c.addEventListener('change', () => { c.checked ? picked.add(c.dataset.n) : picked.delete(c.dataset.n); draw(); }));
      $('#dsAdd', d)?.addEventListener('click', () => { picked.forEach(n => newProject(n, sp.kind === 'SAP Fiori' ? 'SAP Fiori application' : 'Full-Stack Node.JS', '', { source: 'Dev Space', devSpace: space })); close(); commit(`${picked.size} project${picked.size > 1 ? 's' : ''} added from ${space}`); });
    };
    draw();
  }
  function newProject(name, type, desc, extra = {}) {
    const p = Object.assign({ id: uid('p'), name: name.trim(), type: type === 'Web & Mobile Application' ? 'Build Apps' : type, desc, created: Date.now(), modified: Date.now(), createdBy: ME(), source: 'Created', status: 'Editable', versions: [], artifacts: [], members: [{ email: ME(), auth: 'Administrator' }] }, extra);
    if (p.type === 'Build Apps') p.app = { pages: [{ name: 'Home page', comps: [{ id: uid('k'), type: 'Title', props: { Content: 'Hello world!' } }, { id: uid('k'), type: 'Text', props: { Content: 'Edit me on the canvas.' } }] }], logic: {}, vars: [], data: [] };
    if (p.type === 'Process') p.artifacts.push({ id: uid('a'), kind: 'Process', name: p.name, trigger: null, steps: [] });
    B().projects.unshift(p);
    B().recentTypes = [type, ...B().recentTypes.filter(t => t !== type)].slice(0, 3);
    return p;
  }
  SB.newProject = newProject;

  /* ---------- Create Project wizard ---------- */
  const ILL = {
    'Application': '<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#9fd3ff"/><path d="M0 70c40-14 80 6 160-10v30H0z" fill="#1b6fe0"/><path d="M0 76c50-10 90 6 160-6v20H0z" fill="#0a4fb4"/><path d="M62 64l34-26-8 30-10-8z" fill="#fff"/><path d="M78 60l18-22-8 30z" fill="#dbe9ff"/><path d="M96 38l-4-22" stroke="#7a3b12" stroke-width="7" stroke-linecap="round"/><path d="M88 6c6 6 10 10 8 14" stroke="#7a3b12" stroke-width="14" stroke-linecap="round"/></svg>',
    'Automated Process': '<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#9fd3ff"/><path d="M0 72c50-12 100 8 160-6v24H0z" fill="#1b6fe0"/><rect x="40" y="46" width="64" height="22" rx="11" fill="#0a3c8a"/><circle cx="84" cy="57" r="5" fill="#fff"/><circle cx="96" cy="57" r="5" fill="#ff5b5b"/><path d="M60 42c4-10 12-18 24-24 10-6 22-10 34-18" stroke="#f3b38c" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="58" cy="44" r="6" fill="#f3b38c"/></svg>',
    'Joule Agent and Skill': '<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#9fd3ff"/><path d="M0 74c40-8 100 6 160-6v22H0z" fill="#1b6fe0"/><path d="M64 34h32l8 10-24 26-24-26z" fill="#1a5ad7"/><path d="M64 34h32l8 10H56z" fill="#ffd54a"/><path d="M72 44l8 26 8-26z" fill="#3d8bff"/><path d="M52 32l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#fff6b0"/><path d="M40 78c14-10 34-8 48-6 14 2 24 0 32-6" stroke="#f3b38c" stroke-width="9" fill="none" stroke-linecap="round"/></svg>',
    'Business Site': '<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#9fd3ff"/><path d="M0 70c50-12 100 6 160-8v28H0z" fill="#1b6fe0"/><rect x="54" y="14" width="50" height="66" rx="6" fill="#fff" stroke="#1b4f9c" stroke-width="3"/><rect x="62" y="24" width="18" height="7" rx="3.5" fill="#c33"/><rect x="82" y="24" width="14" height="7" rx="3.5" fill="#9fd3ff"/><path d="M62 40h34M62 48h28M62 56h32" stroke="#cfe3fb" stroke-width="4" stroke-linecap="round"/><path d="M100 52c8 4 10 14 6 26" stroke="#4a2410" stroke-width="10" stroke-linecap="round" fill="none"/></svg>',
  };
  const OBJ = [
    { v: 'Application', d: 'Use development tools to create and extend business applications and services.' },
    { v: 'Automated Process', d: 'Use SAP Build to automate processes and tasks with drag-and-drop simplicity.' },
    { v: 'Joule Agent and Skill', d: 'Use Joule Studio, classic edition to create and deploy Joule agents and skills with drag-and-drop simplicity.' },
    { v: 'Business Site', d: 'Create and customize business sites with an easy no-code experience.' },
  ];
  const LEARN = { 'Application': 'https://help.sap.com/docs/build-service/build-service-guide/applications', 'Automated Process': 'https://help.sap.com/docs/build-process-automation', 'Joule Agent and Skill': 'https://help.sap.com/docs/joule-studio-classic', 'Business Site': 'https://help.sap.com/docs/build-work-zone-standard-edition' };
  function createWizard(pre = {}) {
    const v = Object.assign({ obj: '', cat: '', type: '', name: '', desc: '', space: 'new', spaceName: '' }, pre);
    let errs = {};
    const stepsFor = () => v.obj === 'Application' ? ['Objective', 'Category', 'Type', 'Name', 'Summary'] : v.obj === 'Automated Process' ? ['Objective', 'Type', 'Name', 'Summary'] : v.obj === 'Business Site' ? ['Objective', 'Type'] : v.obj === 'Joule Agent and Skill' ? ['Objective', 'Name', 'Summary'] : ['Objective'];
    let at = pre.startAt === 'name' ? stepsFor().indexOf('Name') : 0; let reached = at;
    const { d, close } = dialogShell('Create Project', 'xl'); d.classList.add('sb-cp'); d.removeAttribute('header-text'); d.setAttribute('initial-focus', 'cpTitle');
    const needsSpace = () => (TYPES[v.type] || {}).tool === 'SAP Business Application Studio' && v.type !== 'Full-Stack ABAP';
    const card = (sel, title, desc, ill, fn, extra = '') => `<div class="sb-ocard ${sel ? 'sel' : ''}" role="radio" aria-checked="${sel}" tabindex="0" data-k="${esc(fn)}">${ill ? `<div class="sb-oill">${ill}</div>` : ''}<div class="sb-ot">${esc(title)}</div><div class="sb-od">${esc(desc)}</div>${extra}</div>`;
    const tcard = (sel, title, desc, icon, key) => `<div class="sb-tc ${sel ? 'sel' : ''}" role="radio" aria-checked="${sel}" tabindex="0" data-k="${esc(key)}"><span class="sb-tic"><ui5-icon name="${icon}"></ui5-icon></span><div><div class="sb-ot">${esc(title)}</div><div class="sb-od">${esc(desc)}</div></div></div>`;
    const side = (title, x) => `<div class="sb-tside"><b>${esc(title)}:</b><div>${esc(x.d)}</div>${x.use ? `<b>Use for:</b><div>${esc(x.use)}</div>` : ''}${x.skills ? `<b>Skills needed:</b><div>${esc(x.skills)}</div>` : ''}${x.tool ? `<b>Tool:</b><div>${esc(x.tool)}</div>` : ''}<ui5-link href="${LEARN[v.obj] || '#'}" target="_blank">Learn more</ui5-link></div>`;
    const stepHtml = name => {
      const n = stepsFor().indexOf(name) + 1;
      if (name === 'Objective') return `<h3>${n}. Objective</h3><p>What would you like to build?</p><div class="sb-ocards">${OBJ.map(o => card(v.obj === o.v, o.v, o.d, ILL[o.v], 'obj:' + o.v, `<ui5-link class="sb-olearn" href="${LEARN[o.v]}" target="_blank">Learn more</ui5-link>`)).join('')}</div>`;
      if (name === 'Category') return `<h3>${n}. Category</h3><p>Choose the application category that best fits your scenario.</p><div class="sb-tlayout"><div class="sb-tcards">${Object.entries(CATS).map(([c, dsc]) => tcard(v.cat === c, c, dsc, { 'Full-Stack': 'source-code', Frontend: 'sap-ui5', Backend: 'database', Mobile: 'iphone' }[c], 'cat:' + c)).join('')}</div>${v.cat ? side(v.cat, { d: CATS[v.cat], tool: v.cat === 'Frontend' ? 'SAP Business Application Studio or SAP Build Apps' : v.cat === 'Backend' ? 'SAP Business Application Studio or SAP Build Apps' : 'SAP Business Application Studio' }) : ''}</div>`;
      if (name === 'Type') {
        const opts = v.obj === 'Business Site' ? Object.entries(SITE_TYPES).map(([k, dsc]) => [k, { d: dsc, tool: 'SAP Build Work Zone', icon: 'world' }]) : Object.entries(TYPES).filter(([k, t]) => v.obj === 'Automated Process' ? ['Process', 'Automation'].includes(k) : t.cat === v.cat);
        return `<h3>${n}. Type</h3><p>Select the development configuration for your scenario.</p><div class="sb-tlayout"><div class="sb-tcards">${opts.map(([k, t]) => tcard(v.type === k, k, t.d, t.icon, 'type:' + k)).join('')}</div>${v.type && opts.find(o => o[0] === v.type) ? side(v.type, opts.find(o => o[0] === v.type)[1]) : ''}</div>`;
      }
      if (name === 'Name') {
        const e = k => errs[k] ? `value-state="Negative"><div slot="valueStateMessage">${esc(errs[k])}</div` : '';
        return `<h3>${n}. Name</h3><p>Give your project a name.</p><div class="sb-nform"><ui5-label required show-colon for="cpName">Name</ui5-label><ui5-input id="cpName" value="${esc(v.name)}" maxlength="64" ${e('name')}></ui5-input>
          <ui5-label show-colon for="cpDesc">Description</ui5-label><ui5-textarea id="cpDesc" rows="2" value="${esc(v.desc)}" maxlength="255"></ui5-textarea>
          ${needsSpace() ? `<ui5-label required show-colon>Dev Space</ui5-label><div class="sb-space"><ui5-radio-button name="cpSpace" text="New Dev Space" value="new" ${v.space === 'new' ? 'checked' : ''}></ui5-radio-button><ui5-radio-button name="cpSpace" text="Existing" value="old" ${v.space === 'old' ? 'checked' : ''}></ui5-radio-button></div>
            ${v.space === 'new' ? `<ui5-input id="cpSpaceName" placeholder="Dev space name" value="${esc(v.spaceName)}" ${e('spaceName')}></ui5-input>` : `<ui5-select id="cpSpaceSel">${B().devSpaces.map(s => `<ui5-option ${s.name === v.spaceName ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('')}</ui5-select>`}` : ''}
          ${v.type === 'Full-Stack ABAP' ? `<ui5-label required show-colon>System</ui5-label><ui5-select id="cpSys"><ui5-option>ABAP_TRIAL (SAP BTP, ABAP environment)</ui5-option><ui5-option>S4H_PUBLIC (SAP S/4HANA Cloud Public Edition)</ui5-option></ui5-select>` : ''}</div>`;
      }
      const sec = (t, rows, step) => `<div class="sb-sum"><div class="sb-sumh"><h4>${t}</h4></div>${rows.map(([k, x], i) => `<div class="sb-sumr"><span>${esc(k)}:</span><span>${esc(x || '-')}</span>${i === 0 ? `<ui5-link data-step="${step}">Edit</ui5-link>` : '<span></span>'}</div>`).join('')}</div>`;
      const st = stepsFor(); let k = 0;
      return `<h3>${st.length}. Summary</h3><p>Take a moment to review what has been selected in the previous steps</p>` +
        sec(`${++k}. Objective`, [['Objective', v.obj]], 'Objective') + (st.includes('Category') ? sec(`${++k}. Category`, [['Category', v.cat]], 'Category') : '') + (st.includes('Type') ? sec(`${++k}. Type`, [['Type', v.type]], 'Type') : '') +
        sec(`${++k}. Name`, [['Project Name', v.name], ['Description', v.desc], ...(needsSpace() ? [['Dev Space', v.space === 'new' ? `${v.spaceName} (new)` : v.spaceName]] : [])], 'Name');
    };
    const read = () => {
      if ($('#cpName', d)) { v.name = $('#cpName', d).value; v.desc = $('#cpDesc', d).value; }
      if ($('#cpSpaceName', d)) v.spaceName = $('#cpSpaceName', d).value;
      if ($('#cpSpaceSel', d)) v.spaceName = $('#cpSpaceSel', d).value;
    };
    const valid = name => {
      if (name === 'Objective') return !!v.obj; if (name === 'Category') return !!v.cat; if (name === 'Type') return !!v.type;
      if (name === 'Name') { errs = {}; const ne = nameErr(v.name); if (ne) errs.name = ne; if (needsSpace() && v.space === 'new') { if (!v.spaceName.trim()) errs.spaceName = 'Enter a dev space name'; else if (B().devSpaces.some(s => s.name === v.spaceName.trim())) errs.spaceName = 'A dev space with this name exists'; } return !Object.keys(errs).length; }
      return true;
    };
    const finish = () => {
      if (v.obj === 'Business Site') { close(); toast(`Opening the Site Manager: ${v.type}`); go(v.type === 'Business Content Management' ? '#/workzone/content' : v.type === 'Admin Console' ? '#/workzone/settings' : '#/workzone'); return; }
      const type = v.obj === 'Joule Agent and Skill' ? 'Joule Agent and Skill' : v.type;
      const extra = {}; if (needsSpace()) { extra.devSpace = v.spaceName.trim(); if (v.space === 'new') B().devSpaces.push({ name: extra.devSpace, kind: TYPES[type].cat === 'Frontend' ? 'SAP Fiori' : 'Full-Stack Cloud Application', status: 'RUNNING', projects: [] }); }
      if (v.template) extra.source = 'Quick Start template';
      const p = newProject(v.name, type, v.desc, extra);
      if (needsSpace()) { const sp = B().devSpaces.find(s => s.name === extra.devSpace); if (sp && !sp.projects.includes(p.name)) sp.projects.push(p.name); }
      close(); save(); toast(`Project ${p.name} created`); SB.open(p);
    };
    const draw = () => {
      const st = stepsFor(); if (at >= st.length) at = st.length - 1;
      const name = st[at]; const last = at === st.length - 1;
      const nextLabel = !v.obj ? 'Next' : v.obj === 'Business Site' && name === 'Type' ? 'Next' : last ? 'Create' : st[at + 1] === 'Summary' ? 'Review' : 'Next';
      const can = name === 'Name' ? true : valid(name);
      d.innerHTML = `<div class="sb-cphead"><h2 id="cpTitle" tabindex="-1">Create Project</h2><div class="sb-steps">${st.map((s, i) => `<div class="sb-step ${i === at ? 'cur' : ''} ${i <= reached ? 'done' : ''}" data-i="${i}"><span class="sb-sn">${i + 1}</span><span class="sb-sl">${s}</span></div>${i < st.length - 1 ? `<span class="sb-sline ${i < reached ? 'on' : ''}"></span>` : ''}`).join('')}</div></div>
        <div class="sb-cpbody"><div class="sb-cpcard">${stepHtml(name)}</div></div>
        <div slot="footer" class="dlg-foot sb-cpfoot">${at > 0 ? '<ui5-button design="Transparent" id="cpPrev">Previous</ui5-button>' : ''}<ui5-button design="Emphasized" id="cpNext" ${can ? '' : 'disabled'}>${nextLabel}</ui5-button><ui5-button design="Transparent" id="cpCancel">Cancel</ui5-button></div>`;
      $$('[data-k]', d).forEach(el => { const pick = () => { const [k, val] = el.dataset.k.split(/:(.*)/); if (v[k] !== val) { v[k] = val; if (k === 'obj') { v.cat = ''; v.type = ''; reached = at; } if (k === 'cat') { v.type = ''; reached = at; } } draw(); };
        el.addEventListener('click', e => { if (e.target.closest('ui5-link')) return; pick(); }); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }); });
      $$('.sb-step', d).forEach(el => el.addEventListener('click', () => { const i = +el.dataset.i; if (i <= reached) { read(); at = i; draw(); } }));
      $$('ui5-link[data-step]', d).forEach(el => el.addEventListener('click', () => { at = stepsFor().indexOf(el.dataset.step); draw(); }));
      $$('ui5-radio-button[name=cpSpace]', d).forEach(r => r.addEventListener('change', () => { read(); v.space = r.value; v.spaceName = v.space === 'old' ? B().devSpaces[0].name : ''; draw(); }));
      ['#cpName', '#cpSpaceName'].forEach(s => $(s, d)?.addEventListener('input', e => { e.target.removeAttribute('value-state'); }));
      $('#cpName', d)?.addEventListener('keydown', e => { if (e.key === 'Enter') $('#cpNext', d).click(); });
      $('#cpCancel', d).addEventListener('click', close);
      $('#cpPrev', d)?.addEventListener('click', () => { read(); at--; draw(); });
      $('#cpNext', d).addEventListener('click', () => {
        read(); if (!valid(name)) { draw(); return; }
        if (last) { finish(); return; }
        at++; reached = Math.max(reached, at); draw();
      });
      if (name === 'Name') setTimeout(() => $('#cpName', d)?.focus(), 50);
    };
    draw();
  }
  SB.createWizard = createWizard;

  /* ---------- the product ---------- */
  Products.build = Object.assign({}, OLD, {
    shell: 'build',
    // editors (project, action and event projects) use the whole width, like the real tools
    sub: ctx => { if (ctx.parts[0] !== 'project') return ''; const t = ((B().projects || []).find(x => x.id === ctx.parts[1]) || {}).type; return ['Process', 'Automation'].includes(t) ? 'Process Automation' : t === 'Joule Agent and Skill' ? 'Joule Studio, classic edition' : ''; },
    nav: ctx => ctx && (ctx.parts[0] === 'project' || ((ctx.parts[0] === 'actions' || ctx.parts[0] === 'events') && ctx.parts[1])) ? null : [{ label: 'Lobby', icon: 'home', href: H('lobby'), match: H('lobby') },
      { label: 'Connectors', icon: 'connected', open: true, children: [{ label: 'Actions', href: H('actions') }, { label: 'Events', href: H('events') }, { label: 'Automation SDK', href: H('sdk') }] },
      { label: 'Store', icon: 'retail-store', href: H('store') }, { label: 'Monitoring', icon: 'trend-up', href: H('monitoring') }, { label: 'Control Tower', icon: 'wrench', href: H('control') }],
    shellItems: () => [{ icon: 'inbox', text: 'My Inbox', fn: () => go('#/workzone/site/site1/app/c3') }, { icon: 'download', text: 'Download Desktop Agent', fn: () => infoDlg('Desktop Agent', '<p>The SAP Build Process Automation Desktop Agent runs automations on a Windows PC. Download it from the SAP Software Center (Desktop Agent 3), install it, then register it to this tenant from its system tray icon. Registered agents appear in <a href="#/build/control">Control Tower → Agents</a>.</p>') },
      { icon: 'feedback', text: 'Feedback', fn: () => form({ title: 'Give Feedback', size: 'sm', fields: [{ name: 'rate', label: 'How would you rate SAP Build?', type: 'radio', value: '4', options: [{ v: '5', l: 'Excellent' }, { v: '4', l: 'Good' }, { v: '3', l: 'Average' }, { v: '2', l: 'Poor' }, { v: '1', l: 'Very poor' }] }, { name: 'text', label: 'Tell us more', type: 'textarea' }], submit: 'Send', onSubmit: () => toast('Thank you for your feedback') }) },
      { icon: 'headset', text: 'Support', fn: el => showMenu(el, [{ label: 'SAP Build Community', icon: 'discussion', fn: () => window.open('https://community.sap.com/t5/c-khhcw49343/SAP+Build/pd-p/73555000100800001291', '_blank') }, { label: 'Report an Incident', icon: 'message-error', fn: () => window.open('https://me.sap.com/servicessupport/cases', '_blank') }, { label: 'Component: BC-BTP-BLD', icon: 'hint', fn: () => toast('Support component for SAP Build lobby: BC-BTP-BLD') }]) },
      { icon: 'sys-help', text: 'Help', fn: el => showMenu(el, [{ label: 'SAP Build documentation', icon: 'course-book', fn: () => window.open('https://help.sap.com/docs/build-service', '_blank') }, { label: "What's New", icon: 'marketing-campaign', fn: () => window.open('https://help.sap.com/whats-new/', '_blank') }, { label: 'Tutorials', icon: 'learning-assistant', fn: () => window.open('https://developers.sap.com/tutorial-navigator.html?tag=software-product%3Asap-build', '_blank') }]) }],
    page(ctx) {
      ensure();
      const p = ctx.parts[0] || 'lobby';
      const sa = Cockpit.SA('sa-build');
      if (!(sa && Cockpit.hasRc(sa, ['ProcessAutomationAdmin', 'ProcessAutomationDeveloper']))) return OLD.page(ctx);
      if (SB.pages[p]) { const r = SB.pages[p](ctx); if (r) return r; }
      return OLD.page(ctx);
    },
  });
  SB.ensure = ensure;
})();
