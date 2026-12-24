/* SAP AI Launchpad: Grounding Management (data repository cards, Create Data Repository, Data Repository Details with documents,
   chunks, metadata and synchronizations, Run Documents Search with filter configurations and Use In Orchestration).
   Sources: SAP Help "Grounding Management" (AI Launchpad) and its screenshots; the document grounding API spec (pipelines,
   statuses, search filters, metadata match modes) in SAP's open-source AI SDK; class screenshots grounding-store-types,
   grounding-pipeline-documents, grounding-run-search and the tutorial screenshots of the SharePoint and S3 dialogs. */
'use strict';
(function () {
  const LP = window.LP; const O = LP.orch; const L = LP.L; const ai = LP.ai; const U = LP.ui;
  const TYPES = ['MSSharePoint', 'S3', 'SFTP', 'WorkZone', 'SDM'];
  const META_ONLY = ['WorkZone', 'SDM']; // the API takes no configuration for these: metadata (with its destination) is required
  const EMBED = 'Text Embedding 3 Large';
  const ST = { NEW: ['New', 'status-inactive', 'none'], CREATING: ['Creating', 'in-progress', 'info'], CREATED: ['Created', 'status-inactive', 'none'], INPROGRESS: ['In Progress', 'in-progress', 'info'],
    FINISHED: ['Completed', 'status-positive', 'ok'], FINISHEDWITHERRORS: ['Completed with errors', 'sys-cancel', 'warnx'], CREATION_FAILED: ['Failed', 'error', 'err'], TIMEOUT: ['Timeout', 'error', 'err'],
    DELETION_INPROGRESS: ['Deleting', 'in-progress', 'info'], DELETION_FAILED: ['Deletion failed', 'error', 'err'], UNKNOWN: ['Unknown', 'question-mark', 'none'] };
  const DST = { INDEXED: ['Added', 'sys-add'], REINDEXED: ['Updated', 'synchronize'], DEINDEXED: ['Deleted', 'sys-minus'], FAILED: ['Failed', 'error'], TO_BE_PROCESSED: ['Processing', 'in-progress'], TO_BE_SCHEDULED: ['Scheduled', 'pending'] };
  const stHtml = s => { const x = ST[s] || ST.UNKNOWN; return `<span class="gr-st ${x[2]}"><ui5-icon name="${x[1]}"></ui5-icon>${x[0]}</span>`; };
  const dstHtml = s => { const x = DST[s] || DST.INDEXED; return `<span class="gr-dst ${s === 'FAILED' ? 'err' : ''}"><ui5-icon name="${x[1]}"></ui5-icon>${x[0]}</span>`; };
  const dt = iso => iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '-';
  const repos = () => LP.inRg(ai().repos);
  const repoById = id => ai().repos.find(r => r.id === id);
  const secrets = () => LP.inRg(ai().genericSecrets).filter(s => s.grounding);
  const G = () => U.gr = U.gr || { doc: {}, tab: 'chunks', cq: '', dq: '', exp: false, hist: false, sync: null };
  // stable id for a document of a repository
  const hid = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  const docId = (r, n) => { const a = hid(r.id + n), b = hid(n + r.id), c = hid(n), d = hid(r.pid + n); return `${a}-${b.slice(0, 4)}-5${b.slice(5, 8)}-${c.slice(0, 4)}-${c.slice(4)}${d.slice(0, 4)}`; };
  const MIME = n => /\.pdf$/.test(n) ? 'application/pdf' : /\.docx$/.test(n) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'text/plain';
  const chunksOf = n => O.DOCS[n] || [`${n}`];
  const docMeta = (r, n, i) => {
    const base = r.store === 'MSSharePoint' ? `https://contoso.sharepoint.com/sites/${r.site || 'hr'}/Shared Documents/` : r.store === 'S3' ? `s3://hcp-grounding-${r.pid.slice(0, 8)}/` : r.store === 'SFTP' ? `sftp://files.example.com/${(r.paths && r.paths[0]) || 'docs'}/` : r.store === 'WorkZone' ? 'workzone://workspaces/knowledge/' : 'sdm://repository/root/';
    const t0 = new Date(r.created).getTime() - (i + 2) * 864e5;
    return [['title', n.replace(/\.[a-z]+$/, '').replace(/[-_]/g, ' ')], ['fileName', n], ['mimeType', MIME(n)], ['size', String(18000 + chunksOf(n).join(' ').length * 37 + i * 1311)], ['source', r.store], ['path', base + n],
      ['webUrl', base + encodeURI(n)], ['createdAt', new Date(t0).toISOString()], ['lastModifiedAt', new Date(t0 + 36e5 * (3 + i)).toISOString()], ['language', 'en'], ['pipelineId', r.pid], ['dataRepositoryId', r.id]]
      .concat((r.metaKV || []).map(m => [m.key, m.values.join(', ')]));
  };
  // a collection of the Vector API holds the chunks it was given, a pipeline repository those of its documents
  const vdocs = r => (r.vdocs || []).map(d => ({ n: AIC.docName(d), id: d.id, st: 'INDEXED', chunks: d.chunks.map(c => c.content), cm: d.chunks.map(c => c.metadata || []), meta: (d.metadata || []).map(m => [m.key, [].concat(m.value).join(', ')]) }));
  const docs = r => r.vector ? vdocs(r) : (r.docs || []).map((n, i) => ({ n, id: docId(r, n), st: (r.dst || {})[n] || 'INDEXED', chunks: (r.dst || {})[n] === 'FAILED' ? [] : chunksOf(n), meta: docMeta(r, n, i) }));

  /* practice documents for new repositories (one set per store type), their chunks join the retrieval texts */
  Object.assign(O.DOCS, {
    'employee-handbook.pdf': ['Working hours: The standard working week is 40 hours, Monday to Friday. Core hours are 10:00 to 16:00; outside them, employees plan their time with their team.', 'Remote work: Employees can work remotely up to three days a week after agreement with their manager. Equipment for the home office is provided by IT.', 'Onboarding: New employees get a buddy for the first 90 days and complete the mandatory security and compliance trainings in the first month.'],
    'benefits-2026.pdf': ['Health insurance: The company pays 80% of the premium for employees and 50% for dependants. Enrolment changes are possible in November.', 'Wellness budget: Every employee gets an annual wellness budget of 500 euros for sports, courses or equipment, reimbursed via the expense tool.', 'Pension plan: The company matches pension contributions up to 4% of the gross salary.'],
    'it-security-policy.pdf': ['Passwords must have at least 14 characters and are changed only when there is a sign of compromise. Multi-factor authentication is mandatory for all accounts.', 'Phishing: Report suspicious emails with the Report Phishing button. Never enter your credentials on a page you reached from an email link.', 'Lost devices must be reported to the IT service desk within one hour so that the device can be wiped remotely.'],
    'expense-rules.docx': ['Travel expenses are submitted within 30 days after the trip. Receipts are needed for every item above 25 euros.', 'Hotels: The maximum rate per night is 150 euros in most cities and 220 euros in London, Paris, New York and Tokyo.', 'Meals during business travel are reimbursed with a daily allowance; client dinners need the approval of the cost centre owner.'],
    'product-catalog.pdf': ['The SmartHome Hub X2 connects up to 120 devices over Zigbee, Thread and Wi-Fi. It needs firmware 4.2 or later for Matter support.', 'The Outdoor Camera C5 records in 2K, has colour night vision and stores 30 days of clips in the cloud plan.', 'Accessories: the solar panel for the C5 keeps the battery charged with three hours of direct sunlight per day.'],
    'warranty-terms.pdf': ['All devices come with a two-year warranty from the date of purchase. Batteries are covered for one year.', 'The warranty does not cover damage from water, drops, or repairs by unauthorised service partners.', 'To claim the warranty, register the device and open a case with the serial number and the proof of purchase.'],
    'returns-faq.txt': ['You can return a product within 30 days of delivery if it is unused and in its original packaging.', 'Refunds are paid to the original payment method within 5 to 7 business days after the return arrives in the warehouse.', 'Damaged on arrival? Send a photo within 48 hours and we ship a replacement at no cost.'],
    'supplier-contract.pdf': ['The supplier delivers within 10 business days of the purchase order. Late deliveries incur a penalty of 0.5% of the order value per day, up to 5%.', 'Payment terms are net 45 days from the invoice date; 2% discount applies for payment within 10 days.', 'Either party can terminate the contract with 90 days notice at the end of a quarter.'],
    'delivery-terms.docx': ['Incoterms: Deliveries are DAP to the buyer warehouse unless the purchase order states otherwise.', 'Goods must be labelled with the purchase order number and packed on EUR pallets no higher than 1.8 metres.', 'Deliveries are accepted Monday to Friday between 07:00 and 15:00.'],
    'sla-overview.txt': ['Priority 1 incidents are answered within 30 minutes and resolved within 4 hours, 24x7.', 'Priority 2 incidents are answered within 2 hours during business hours and resolved within 2 business days.', 'Monthly availability target is 99.9%; service credits apply below 99.5%.'],
    'onboarding-guide.pdf': ['Day one: collect your laptop and badge at the reception, then join the welcome session at 10:00 in the town hall room.', 'Your first week: set up your accounts, meet your buddy, and book the product overview sessions in the learning portal.', 'After 30 days your manager holds a check-in to agree your goals for the probation period.'],
    'team-faq.txt': ['Team meetings are on Tuesdays at 09:30. Notes and decisions are posted in the team workspace the same day.', 'Holiday requests go through the HR portal at least two weeks in advance; the team calendar shows who is away.', 'For access to shared drives, open a request in the IT portal and add your manager as approver.'],
    'quality-manual.pdf': ['The quality management system follows ISO 9001. Every process has an owner who reviews its key figures each quarter.', 'Non-conformities are recorded in the QM system within 24 hours and get a root-cause analysis within 10 days.', 'Internal audits cover every department at least once a year.'],
    'senior-developer-ai-projects.docx': ['Job description: Senior Developer for AI Projects, Walldorf or remote. The position leads the technical design of AI features for our HR applications and guides a team of four developers. It reports to the head of AI engineering.', 'Senior Developer for AI Projects, tasks: Design agents and assistants with Joule Studio and SAP AI Core. Connect them to SAP S/4HANA and SAP SuccessFactors through OData services and MCP servers. Set up evaluations and watch quality, costs and response time. Review the code of the team.', 'Senior Developer for AI Projects, requirements: Six years of software development, two of them with language models. Very good knowledge of Python or Node.js and of the SAP Cloud Application Programming Model. Experience with retrieval-augmented generation and the vector engine of SAP HANA Cloud. Knowledge of data protection and role-based access.', 'Senior Developer for AI Projects, we offer: Thirty days of leave, ten days of training per year and a budget for conferences.'],
    'data-scientist.docx': ['Job description: Data Scientist, Berlin. The position forecasts the demand for 4,000 spare parts and explains the numbers to the planners. It belongs to the supply chain team.', 'Data Scientist, tasks: Prepare sales data from SAP HANA Cloud with SQL and Python. Train and compare forecast models. Measure the forecast error every month. Explain the results to planners without technical words.', 'Data Scientist, requirements: Three years of experience with Python, pandas and scikit-learn. Good knowledge of statistics and time series. Experience with MLflow or SAP AI Core is welcome. Fluent English.'],
    'sap-btp-administrator.docx': ['Job description: SAP BTP Administrator, Vienna. The position runs our global account with twelve subaccounts and is the contact for all development teams.', 'SAP BTP Administrator, tasks: Create subaccounts, entitlements and role collections. Connect on-premise systems with the Cloud Connector. Watch consumption and costs. Renew certificates in time.', 'SAP BTP Administrator, requirements: Three years of experience with SAP BTP or another cloud platform. Knowledge of identity providers and single sign-on. First experience with Terraform is welcome.'],
    'hr-business-partner.docx': ['Job description: HR Business Partner, Munich, part-time possible. The position advises 300 employees and their managers in sales and service.', 'HR Business Partner, tasks: Advise managers on hiring, development and difficult conversations. Run the yearly salary review. Prepare decisions with reports from SAP SuccessFactors. Improve the onboarding of new colleagues.', 'HR Business Partner, requirements: Four years of experience in HR. Good knowledge of employment law. Confident with data and reports. Fluent German and English.'],
    'audit-checklist.docx': ['Check that work instructions are current, approved and available at the workplace.', 'Check calibration labels on measuring equipment; overdue equipment must be blocked.', 'Check that training records exist for every employee who performs a quality-relevant task.'],
  });
  const SETS = { MSSharePoint: ['employee-handbook.pdf', 'benefits-2026.pdf', 'it-security-policy.pdf', 'expense-rules.docx'], S3: ['product-catalog.pdf', 'warranty-terms.pdf', 'returns-faq.txt'],
    SFTP: ['supplier-contract.pdf', 'delivery-terms.docx', 'sla-overview.txt'], WorkZone: ['onboarding-guide.pdf', 'team-faq.txt'], SDM: ['quality-manual.pdf', 'audit-checklist.docx'] };
  // a SharePoint site or folder with job descriptions, as in SAP's tutorial about interview questions
  const JOBS = ['senior-developer-ai-projects.docx', 'data-scientist.docx', 'sap-btp-administrator.docx', 'hr-business-partner.docx']; const setOf = r => (r.store === 'MSSharePoint' && /(?:^|[^a-z])(?:jobs?|jds?)(?:[^a-z]|$)|recruit|career|vacanc|hiring/i.test([r.site || ''].concat(r.paths || []).join(' ')) ? JOBS : SETS[r.store]).slice();

  /* ---------- seed and migration of older saved states ---------- */
  function syncsFor(created, n, endStatus) {
    const out = []; const c = new Date(created);
    for (let i = 0; i < n; i++) { const s = new Date(c.getTime() + i * 864e5); s.setUTCHours(3, 29, 7 + (i % 3), 0); if (s > Date.now()) break;
      out.push({ id: guid(), start: s.toISOString(), end: new Date(s.getTime() + (1 + (i % 4)) * 1000 + (i === 0 ? 12000 : 0)).toISOString(), status: i === n - 1 && endStatus ? endStatus : 'FINISHED' }); }
    return out;
  }
  function seed() {
    const a = ai(); (a.repos || []).forEach(r => { if (r.chunks) Object.entries(r.chunks).forEach(([n, l]) => { O.DOCS[n] = l; }); });
    if (a._grv === 1) return;
    const sec = (name, type, extra) => { if (!a.genericSecrets.some(s => s.name === name)) a.genericSecrets.push(Object.assign({ name, rg: 'grounding', created: new Date(Date.now() - 40 * 864e5).toISOString() }, extra)); const s = a.genericSecrets.find(x => x.name === name); Object.assign(s, { grounding: true, repoType: type, labels: `ext.ai.sap.com/document-grounding: true, ext.ai.sap.com/documentRepositoryType: ${type}` }); };
    sec('hr-policies-s3', 'S3'); sec('it-helpdesk-sharepoint', 'MSSharePoint'); sec('supplier-sftp', 'SFTP'); sec('workzone-grounding', 'WorkZone'); sec('sdm-grounding', 'SDM');
    a.repos.forEach(r => { if (r.pid) return;
      const tag = r.name; r.tag = tag; r.pid = guid(); r.name = `pipeline-${r.pid}-collection`;
      r.store = /share/i.test(r.store) ? 'MSSharePoint' : TYPES.includes(r.store) ? r.store : 'S3';
      r.secret = r.store === 'MSSharePoint' ? 'it-helpdesk-sharepoint' : 'hr-policies-s3'; r.meta = false; r.metaKV = []; r.paths = r.store === 'MSSharePoint' ? ['Shared Documents/IT/Helpdesk'] : []; r.site = r.store === 'MSSharePoint' ? 'it-helpdesk' : '';
      r.embed = EMBED; r.dst = tag === 'it-helpdesk' ? { 'printer-faq.pdf': 'FAILED' } : {};
      r.status = tag === 'it-helpdesk' ? 'FINISHEDWITHERRORS' : /process/i.test(r.status) ? 'INPROGRESS' : 'FINISHED';
      r.syncs = syncsFor(r.created, Math.max(1, Math.ceil((Date.now() - new Date(r.created).getTime()) / 864e5)), r.status === 'FINISHEDWITHERRORS' ? 'FINISHEDWITHERRORS' : null); r.lastSync = (r.syncs[r.syncs.length - 1] || {}).end || r.created; });
    a._grv = 1; save();
  }
  LP.hooks.push(seed);

  /* ---------- pages ---------- */
  const CR = [{ label: 'Generative AI', href: L('models') }];
  LP.pages.grounding = ctx => LP.needRg(() => {
    if (!LP.rgObj().grounding) return `<div class="lp-empty">${illus('tnt/Systems', 'Document Grounding is not enabled for this Resource Group', 'Select a resource group with the document grounding label in Workspaces.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('workspaces')))}">Go to Workspaces</ui5-button>`)}</div>`;
    const p = ctx.parts[1]; if (p === 'search') return searchPage(); if (p) { const r = repoById(p); return r ? details(r) : `<div class="lp-empty">${illus('NoEntries', 'Data repository not found', 'It may have been deleted.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('grounding')))}">Go to Grounding Management</ui5-button>`)}</div>`; } return listPage();
  });

  /* list of data repositories (SAP Help screenshot: cards with name, ID, Source, Duplicate and Delete; Create and Run Search) */
  function listPage() {
    const rows = repos().slice().sort((x, y) => (y.created > x.created ? 1 : -1));
    const card = r => `<div class="lp-tile gr-card" tabindex="0" data-cb="${cb(() => go(L('grounding/' + r.id)))}">
        <div class="t">${esc(r.name)}</div><div class="gr-cid"><span class="lnk" title="${esc(r.id)}">${esc(r.id)}</span><ui5-button design="Transparent" icon="copy" tooltip="Copy ID" class="gr-cpy" data-cb="${cb(() => copy(r.id))}"></ui5-button></div>
        <div class="gr-src"><div class="l">Source:</div><div>${esc(r.store)}</div></div>
        <div class="tacts">${['INPROGRESS', 'NEW', 'CREATING'].includes(r.status) ? `<span class="gr-busy">${stHtml(r.status)}</span>` : ''}<ui5-button design="Transparent" icon="copy" tooltip="Duplicate" data-cb="${cb(() => createDlg(r))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => delRepo(r))}"></ui5-button></div></div>`;
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Grounding Management' }))}<div class="lp-tl"><h1>Grounding Management</h1></div></div>
      <div class="lp-body gr-body">${learn('<b>Grounding Management</b> runs the data pipelines of document grounding. A <b>data repository</b> is created from a document store (SharePoint, Amazon S3, SFTP, SAP Build Work Zone or SAP Document Management) through a <b>generic secret</b> with the grounding label. The pipeline splits each document into <b>chunks</b>, makes <b>embeddings</b> with Text Embedding 3 Large and stores them in a vector collection, then syncs daily. Orchestration\'s grounding module searches these repositories.', 'docs')}${learn('Want to manage the vector store yourself? The <b>SAP HANA Cloud vector engine</b> stores embeddings in <b>REAL_VECTOR</b> columns and searches them with COSINE_SIMILARITY in SQL. Practice it in <a href="#/hana-cloud/instances">SAP HANA Cloud Central</a> › Open › SAP HANA Database Explorer, on the instance <b>hana-genai</b>.', 'docs')}
        <div class="gr-tbar"><h2>Data Repositories (${rows.length})</h2><span class="grow"></span><ui5-button design="Emphasized" class="gr-create" data-cb="${cb(() => createDlg())}">Create</ui5-button><ui5-button class="gr-search" data-cb="${cb(() => go(L('grounding/search')))}">Run Search</ui5-button></div>
        <div class="lp-tiles gr-tiles">${rows.map(card).join('') || `<div class="oc-empty">${illus('NoEntries', 'No data repositories yet', 'Choose Create to build a pipeline from one of your document stores.', `<ui5-button design="Emphasized" data-cb="${cb(() => createDlg())}">Create</ui5-button>`, 'Spot')}</div>`}</div></div>`;
    return { full: true, cls: 'lp-page', html };
  }

  /* Create Data Repository (also Duplicate): fields from the SAP Help and tutorial screenshots; per store type from the pipeline API */
  function createDlg(from) {
    const v = from ? { type: from.store, secret: from.secret, meta: !!from.meta, site: from.site || '', paths: (from.paths || []).slice(), kv: (from.metaKV || []).map(m => ({ key: m.key, values: m.values.join(', ') })) }
      : { type: '', secret: '', meta: false, site: '', paths: [''], kv: [{ key: '', values: '' }] };
    if (!v.paths.length) v.paths = ['']; if (!v.kv.length) v.kv = [{ key: '', values: '' }];
    const { d, close } = dialogShell('Create Data Repository', 'md'); d.classList.add('lp-dlg', 'gr-cdlg');
    const errs = {};
    const valid = () => !!v.type && !!v.secret && (v.type !== 'MSSharePoint' || !!v.site.trim()) && (!v.meta || v.kv.every(k => !k.key.trim() === !k.values.trim()));
    const draw = () => {
      const forced = META_ONLY.includes(v.type); if (forced) v.meta = true;
      const secs = secrets().filter(s => s.repoType === v.type);
      d.innerHTML = `<div class="dlg-content lp-form gr-form">
        <div class="lpf"><ui5-label show-colon required>Embedding Model</ui5-label><div class="gr-desc">Creating a data repository segments data into chunks, generates multidimensional textual embeddings, and stores them in a new vector database.</div>
          <ui5-select disabled accessible-name="Embedding Model"><ui5-option selected>${EMBED}</ui5-option></ui5-select></div><div class="gr-hr"></div>
        <div class="lpf"><ui5-label show-colon required>Document Store Type</ui5-label><ui5-select class="g-type" accessible-name="Document Store Type">${v.type ? '' : '<ui5-option value="" selected>Select an existing Document Store Type</ui5-option>'}${TYPES.map(t => `<ui5-option value="${t}" ${v.type === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select></div>
        <div class="lpf"><span class="gr-lab"><ui5-label show-colon required>Document Grounding Generic Secret</ui5-label><ui5-icon name="information" class="gr-info" tooltip="Only generic secrets with the document grounding label for the selected document store type are listed. Create them in SAP AI Core Administration, Generic Secrets."></ui5-icon></span>
          <ui5-select class="g-sec" ${v.type ? '' : 'disabled'} ${errs.secret ? 'value-state="Negative"' : ''} accessible-name="Document Grounding Generic Secret">${v.secret ? '' : `<ui5-option value="" selected>${v.type && !secs.length ? `No grounding generic secret for ${v.type}` : 'Select an existing Grounding Generic Secret'}</ui5-option>`}${secs.map(s => `<ui5-option value="${esc(s.name)}" ${v.secret === s.name ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('')}</ui5-select></div>
        <div class="lpf"><ui5-label show-colon>Add Document Metadata</ui5-label><div class="gr-desc">Metadata improves search and retrieval by adding context to data chunks.${forced ? ` ${v.type} data repositories always include metadata.` : ''}</div>
          <ui5-switch class="g-meta" ${v.meta ? 'checked' : ''} ${forced ? 'disabled' : ''} accessible-name="Add Document Metadata"></ui5-switch></div>
        ${v.type === 'MSSharePoint' ? `<div class="lpf"><span class="gr-lab"><ui5-label show-colon required>Document Store Name</ui5-label><ui5-icon name="information" class="gr-info" tooltip="The name of the SharePoint site that holds the documents."></ui5-icon></span><ui5-input class="g-site" value="${esc(v.site)}" placeholder="For example, Dev_blr3_document" accessible-name="Document Store Name"></ui5-input></div>` : ''}
        ${['MSSharePoint', 'S3', 'SFTP'].includes(v.type) && !v.meta ? `<div class="lpf"><div class="gr-subh"><ui5-label show-colon>Include Paths (${v.paths.filter(p => p.trim()).length})</ui5-label><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Path" class="g-padd"></ui5-button></div>
          ${v.paths.map((p, i) => `<div class="gr-row"><ui5-input class="g-path" data-i="${i}" value="${esc(p)}" placeholder="${v.type === 'MSSharePoint' ? 'Shared Documents/folder' : 'folder/subfolder'}" accessible-name="Include path ${i + 1}"></ui5-input><ui5-button design="Transparent" icon="delete" tooltip="Remove" class="g-pdel" data-i="${i}" ${v.paths.length < 2 ? 'disabled' : ''}></ui5-button></div>`).join('')}
          <div class="gr-desc">Leave empty to include every folder. Paths are relative to the root of the document store.</div></div>` : ''}
        ${v.meta ? `<div class="lpf"><div class="gr-subh"><ui5-label show-colon>Data Repository Metadata (${v.kv.filter(k => k.key.trim()).length})</ui5-label><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Metadata" class="g-kadd"></ui5-button></div>
          ${v.kv.map((k, i) => `<div class="gr-row kv"><ui5-input class="g-k" data-i="${i}" value="${esc(k.key)}" placeholder="Key" accessible-name="Key ${i + 1}"></ui5-input><ui5-input class="g-v" data-i="${i}" value="${esc(k.values)}" placeholder="Values, comma separated" accessible-name="Values ${i + 1}"></ui5-input><ui5-button design="Transparent" icon="delete" tooltip="Remove" class="g-kdel" data-i="${i}" ${v.kv.length < 2 ? 'disabled' : ''}></ui5-button></div>`).join('')}
          <div class="gr-desc">Metadata is added to every document of this data repository and can be used as a filter in Run Search.</div></div>` : ''}
        </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" ${valid() ? '' : 'disabled'}>Create</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
      const upd = () => { const ok = $('.ok', d); if (ok) ok.disabled = !valid(); };
      $('.g-type', d).addEventListener('change', e => { const t = e.detail.selectedOption.value; if (t !== v.type) { v.type = t; v.secret = ''; v.meta = META_ONLY.includes(t) ? true : false; draw(); } });
      $('.g-sec', d).addEventListener('change', e => { v.secret = e.detail.selectedOption.value; upd(); });
      $('.g-meta', d).addEventListener('change', e => { v.meta = e.target.checked; draw(); });
      const si = $('.g-site', d); if (si) si.addEventListener('input', () => { v.site = si.value; upd(); });
      $$('.g-path', d).forEach(i => i.addEventListener('input', () => { v.paths[+i.dataset.i] = i.value; }));
      $$('.g-pdel', d).forEach(b => b.addEventListener('click', () => { v.paths.splice(+b.dataset.i, 1); draw(); }));
      const pa = $('.g-padd', d); if (pa) pa.addEventListener('click', () => { v.paths.push(''); draw(); });
      $$('.g-k', d).forEach(i => i.addEventListener('input', () => { v.kv[+i.dataset.i].key = i.value; upd(); }));
      $$('.g-v', d).forEach(i => i.addEventListener('input', () => { v.kv[+i.dataset.i].values = i.value; upd(); }));
      $$('.g-kdel', d).forEach(b => b.addEventListener('click', () => { v.kv.splice(+b.dataset.i, 1); draw(); }));
      const ka = $('.g-kadd', d); if (ka) ka.addEventListener('click', () => { v.kv.push({ key: '', values: '' }); draw(); });
      $('.ok', d).addEventListener('click', () => { if (!valid()) return; close(); create(v); });
      $('.no', d).addEventListener('click', close);
    };
    draw();
  }
  // S3: the .txt and .md files in the bucket of the generic secret (below the include paths, if any) become the documents, one chunk
  // per paragraph or "Heading:" line. No bucket or no such file in it: null, and the practice documents of the store type are used.
  function bucketDocs(type, secret, paths, rg) {
    if (type !== 'S3' || !(window.AIC && AIC.os)) return null; const sec = ai().genericSecrets.find(x => x.name === secret && x.rg === rg); if (!sec || !sec.bucket) return null;
    const objs = AIC.os.list(sec.bucket, '').filter(o => /\.(txt|md)$/i.test(o.key)); if (!objs.length) return null;
    const inc = (paths || []).map(x => AIC.os.key(x.trim()).replace(/\/$/, '')).filter(Boolean); const out = {};
    objs.filter(o => !inc.length || inc.some(px => o.key.startsWith(px + '/'))).forEach(o => { const n = o.key.split('/').pop(); const parts = String(o.text || '').split(/\n\s*\n|\n(?=[A-Z][^\n]{0,60}:)/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean); out[n] = parts.length ? parts : [n]; });
    return out;
  }
  function create(v) {
    const pid = guid();
    const r = { id: guid(), pid, name: `pipeline-${pid}-collection`, store: v.type, secret: v.secret, embed: EMBED, meta: v.meta, site: v.site.trim(), paths: v.meta ? [] : v.paths.map(p => p.trim()).filter(Boolean),
      metaKV: v.meta ? v.kv.filter(k => k.key.trim()).map(k => ({ key: k.key.trim(), values: k.values.split(',').map(x => x.trim()).filter(Boolean) })) : [], status: 'NEW', docs: [], dst: {}, syncs: [], rg: ai().rg, created: now(), lastSync: null };
    ai().repos.push(r); commit('Data repository created. The pipeline starts in a moment.');
    start(r);
  }
  const take = (r, own) => { r.chunks = own; Object.assign(O.DOCS, own); };
  // the first run of a pipeline, for the dialog and for the API
  function start(r) { const own = bucketDocs(r.store, r.secret, r.paths, r.rg); if (own) take(r, own); runSync(r, own ? Object.keys(own) : setOf(r), true); }
  // a synchronization: status goes NEW/INPROGRESS → FINISHED, documents are processed one by one
  // timed steps also run on flush(): a Python loop that sleeps blocks the browser's timers, but its API calls flush what is due
  const DUE = [];
  const when = (fn, ms) => { const t = { at: Date.now() + ms, fn, done: false }; DUE.push(t); setTimeout(() => fire(t), ms); };
  const fire = t => { if (t.done) return; t.done = true; DUE.splice(DUE.indexOf(t), 1); t.fn(); };
  const flush = () => DUE.filter(t => !t.done && t.at <= Date.now()).forEach(fire);
  function runSync(r, set, first) {
    const s = { id: guid(), start: now(), end: null, status: 'INPROGRESS' };
    when(() => { if (!repoById(r.id)) return; r.status = 'INPROGRESS'; r.syncs.push(s); if (first) set.forEach(n => { r.docs.push(n); r.dst[n] = 'TO_BE_PROCESSED'; }); save(); if (onPage(r)) render(); }, first ? 1200 : 300);
    when(() => { if (!repoById(r.id)) return;
      const own = first ? null : bucketDocs(r.store, r.secret, r.paths, r.rg);
      if (own) { // the bucket is read again: only new, changed and removed documents are processed
        const old = r.chunks || {}; const diff = Object.keys(own).filter(n => JSON.stringify(old[n]) !== JSON.stringify(own[n])).map(n => ({ n, st: old[n] ? 'REINDEXED' : 'INDEXED' }));
        s.docs = diff.concat(r.docs.filter(n => !own[n]).map(n => ({ n, st: 'DEINDEXED' }))); take(r, own); r.docs = Object.keys(own); r.dst = Object.fromEntries(r.docs.map(n => [n, (diff.find(d => d.n === n) || { st: r.dst[n] || 'INDEXED' }).st]));
      } else { (first ? set : r.docs).forEach(n => { if (r.dst[n] !== 'FAILED') r.dst[n] = first ? 'INDEXED' : 'REINDEXED'; }); s.docs = r.docs.map(n => ({ n, st: r.dst[n] })); }
      s.end = now(); s.status = Object.values(r.dst).includes('FAILED') ? 'FINISHEDWITHERRORS' : 'FINISHED';
      r.status = s.status; r.lastSync = s.end; save(); if (onPage(r)) render(); toast(first ? 'Data repository is ready: all documents were added' : 'Synchronization completed'); }, first ? 4200 : 2600);
  }
  const onPage = r => location.hash.includes('/grounding');
  LP.gr = { SETS, EMBED, TYPES, runSync: (r, set, first) => runSync(r, set, first), start: r => start(r), flush };
  function delRepo(r, back) {
    confirmDlg('Delete Data Repository', `Delete <b>${esc(r.name)}</b>? The pipeline stops and all documents, chunks and embeddings of this data repository are deleted. Orchestration configurations that use it no longer find its content. You can't undo this.`, () => {
      r.status = 'DELETION_INPROGRESS'; save(); render();
      setTimeout(() => { ai().repos = ai().repos.filter(x => x !== r); save(); if (back) go(L('grounding')); else render(); toast('Data repository deleted'); }, 900);
    }, 'Delete', true);
  }

  /* Data Repository Details (SAP Help screenshot + class screenshot grounding-pipeline-documents) */
  function details(r) {
    const g = G(); const all = docs(r); const dq = g.dq.trim().toLowerCase();
    const list = all.filter(x => !dq || x.id.toLowerCase().includes(dq) || x.n.toLowerCase().includes(dq));
    const sel = all.find(x => x.n === g.doc[r.id]) || list[0];
    const head = `<div class="lp-head gr-dhead">${crumbs(CR.concat({ label: 'Grounding Management', href: L('grounding') }, { label: 'Data Repository Details' }))}
      <div class="lp-tl"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" class="gr-back" data-cb="${cb(() => go(L('grounding')))}"></ui5-button><h1 title="${esc(r.name)}">${esc(r.name)}</h1>
        <div class="acts"><ui5-button design="Emphasized" data-cb="${cb(() => { U.gs = null; G().pre = [r.id]; go(L('grounding/search')); })}">Run Search</ui5-button>
        <ui5-button design="Transparent" icon="synchronize" tooltip="Sync" class="gr-sync" ${['INPROGRESS', 'NEW', 'DELETION_INPROGRESS'].includes(r.status) ? 'disabled' : ''} data-cb="${cb(() => { toast('Synchronization started'); runSync(r, null, false); })}"></ui5-button>
        <ui5-button design="Transparent" icon="copy" tooltip="Duplicate" data-cb="${cb(() => createDlg(r))}"></ui5-button>
        <ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => delRepo(r, true))}"></ui5-button>
        <ui5-button design="Transparent" icon="history" tooltip="Synchronizations" class="gr-histb ${g.hist ? 'on' : ''}" data-cb="${cb(() => { g.hist = !g.hist; g.sync = null; render(); })}"></ui5-button></div></div>
      <div class="gr-attrs"><div><div class="l">ID:</div><div>${esc(r.id)}</div></div><div><div class="l">Source:</div><div>${esc(r.store)}</div></div><div><div class="l">Creation:</div><div>${esc(dt(r.created))}</div></div>
        <div><div class="l">Last Synchronization:</div><div>${esc(r.lastSync ? LP.ts(r.lastSync) : '-')}</div></div><div><div class="l">Status:</div><div>${stHtml(r.status)}</div></div>
        ${r.store === 'MSSharePoint' && r.site ? `<div><div class="l">Document Store Name:</div><div>${esc(r.site)}</div></div>` : ''}${(r.paths || []).length ? `<div><div class="l">Include Paths:</div><div>${r.paths.map(esc).join('<br>')}</div></div>` : ''}
        ${(r.metaKV || []).length ? `<div><div class="l">Metadata:</div><div>${r.metaKV.map(m => `${esc(m.key)}: ${esc(m.values.join(', '))}`).join('<br>')}</div></div>` : ''}<div><div class="l">Generic Secret:</div><div>${esc(r.secret || '-')}</div></div></div></div>`;
    const content = `<div class="gr-content"><div class="gr-ctop"><div><h2>Data Repository Content</h2><div class="gr-desc">List of documents converted into chunks and stored in the selected data repository</div></div><span class="grow"></span>
        <ui5-input class="lp-search gr-dq" placeholder="Search" value="${esc(g.dq)}" show-clear-icon accessible-name="Search documents by ID"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      ${docPanes(r, all, list, sel, 'Documents', true)}</div>`;
    const hist = g.hist ? histPanel(r) : '';
    return { full: true, cls: 'lp-page', html: `${head}<div class="lp-body gr-dbody ${g.hist ? 'hist' : ''}"><div class="gr-main">${learn('Each document of the store is split into <b>chunks</b> and stored with its <b>metadata</b>. Pick a document to see its chunks; the expand button shows them in full. <b>Sync</b> runs the pipeline now instead of waiting for the daily run, and the clock button shows past synchronizations.', 'docs')}${content}</div>${hist}</div>`,
      after: () => { wireDocs(r, all); const q = $('.gr-dq'); if (q) { let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { g.dq = q.value; render(); const j = $('.gr-dq'); if (j) j.focus(); }, 300); }); }
        $$('.gr-syncrow').forEach(x => x.addEventListener('click', () => { g.sync = x.dataset.id; render(); })); const sb = $('.gr-sback'); if (sb) sb.addEventListener('click', () => { g.sync = null; render(); });
        const hs = $('.gr-hsort'); if (hs) hs.addEventListener('click', () => { g.hdesc = !g.hdesc; render(); }); } };
  }
  // documents list + Document Details with Chunks and Metadata tabs (used by details and by the search result)
  function docPanes(r, all, list, sel, title, refresh, chunkLimit) {
    const g = G(); const cq = g.cq.trim().toLowerCase();
    const chunks = sel ? (chunkLimit ? sel.hits : sel.chunks) : [];
    const shown = chunks.filter(c => !cq || c.toLowerCase().includes(cq));
    return `<div class="gr-panes"><div class="gr-docs"><div class="gr-ph"><b>${title} (${chunkLimit ? list.length : `${list.length}/${all.length}`})</b><span class="grow"></span>${refresh ? '<ui5-button design="Transparent" icon="refresh" tooltip="Refresh" class="gr-drefresh"></ui5-button>' : ''}</div>
        ${list.map(x => `<div class="gr-doc ${sel && x.n === sel.n ? 'sel' : ''}" data-n="${esc(x.n)}" tabindex="0">${chunkLimit ? '' : `<ui5-icon name="${(DST[x.st] || DST.INDEXED)[1]}" class="${x.st === 'FAILED' ? 'err' : ''}" title="${esc((DST[x.st] || DST.INDEXED)[0])}"></ui5-icon>`}<span>${esc(x.n)}</span><ui5-icon name="slim-arrow-right" class="chev"></ui5-icon></div>`).join('') || '<div class="gr-none">No documents</div>'}</div>
      <div class="gr-dd"><div class="gr-ph"><b>Document Details</b></div>${sel ? `<div class="gr-dattrs"><div><div class="l">Id:</div><div>${esc(sel.id)}</div></div>${chunkLimit ? '' : `<div><div class="l">Status:</div><div>${dstHtml(sel.st)}</div></div>`}</div>
        <ui5-tabcontainer class="gr-tabs" collapsed fixed><ui5-tab text="Chunks (${chunks.length})" data-t="chunks" ${g.tab === 'chunks' ? 'selected' : ''}></ui5-tab><ui5-tab text="Metadata (${sel.meta.length})" data-t="meta" ${g.tab === 'meta' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer>
        ${g.tab === 'chunks' ? `<div class="gr-ch"><b>Chunks</b><span class="grow"></span><ui5-input class="lp-search gr-cq" placeholder="Search" value="${esc(g.cq)}" show-clear-icon accessible-name="Search in chunks"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button icon="${g.exp ? 'collapse-all' : 'expand-all'}" tooltip="${g.exp ? 'Collapse' : 'Expand'}" class="gr-exp"></ui5-button></div>
          <div class="gr-chunks ${g.exp ? 'exp' : ''}">${shown.map(c => `<div class="gr-chunk">${cq ? esc(c).replace(new RegExp(cq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`) : esc(c)}</div>`).join('') || `<div class="gr-none">${sel.st === 'FAILED' ? 'This document could not be processed. Check that it is a supported file (PDF, DOCX or TXT) and not password protected, then sync again.' : 'No chunks match your search.'}</div>`}</div>`
        : `<table class="gr-meta"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${sel.meta.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`}` : '<div class="gr-none">Select a document.</div>'}</div></div>`;
  }
  function wireDocs(r, all) {
    const g = G();
    $$('.gr-doc').forEach(x => x.addEventListener('click', () => { g.doc[r ? r.id : 'search'] = x.dataset.n; g.cq = ''; render(); }));
    const t = $('.gr-tabs'); if (t) t.addEventListener('tab-select', e => { g.tab = e.detail.tab.dataset.t; render(); });
    const ex = $('.gr-exp'); if (ex) ex.addEventListener('click', () => { g.exp = !g.exp; render(); });
    const cq = $('.gr-cq'); if (cq) { let tt; cq.addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(() => { g.cq = cq.value; render(); const j = $('.gr-cq'); if (j) j.focus(); }, 300); }); }
    const rf = $('.gr-drefresh'); if (rf) rf.addEventListener('click', () => { rf.disabled = true; setTimeout(() => { render(); toast('Documents refreshed'); }, 500); });
  }
  function histPanel(r) {
    const g = G(); const list = r.syncs.slice().sort((a, b) => (a.start < b.start ? 1 : -1) * (g.hdesc ? -1 : 1));
    const s = g.sync && r.syncs.find(x => x.id === g.sync);
    if (s) { const dd = s.docs || r.docs.map(n => ({ n, st: r.dst[n] === 'FAILED' ? 'FAILED' : 'INDEXED' }));
      return `<aside class="gr-hist"><div class="gr-hh"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" class="gr-sback"></ui5-button><b>Synchronization Details</b><span class="grow"></span><ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { g.hist = false; g.sync = null; render(); })}"></ui5-button></div>
        <div class="gr-sdet"><div><span class="l">Start Time:</span> ${esc(dt(s.start))}</div><div><span class="l">End Time:</span> ${esc(s.end ? dt(s.end) : '-')}</div><div><span class="l">Status:</span> ${stHtml(s.status)}</div></div>
        <div class="gr-ph"><b>Documents (${dd.length})</b></div>${dd.map(x => `<div class="gr-sdoc"><span>${esc(x.n)}</span>${dstHtml(x.st)}</div>`).join('')}</aside>`; }
    return `<aside class="gr-hist"><div class="gr-hh"><b>Synchronizations (${r.syncs.length})</b><span class="grow"></span><ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { g.hist = false; render(); })}"></ui5-button></div>
      <div class="gr-hrow h"><span class="gr-hsort" tabindex="0">Start Time <ui5-icon name="${g.hdesc ? 'sort-ascending' : 'sort-descending'}"></ui5-icon></span><span>End Time</span></div>
      ${list.map(x => `<div class="gr-hrow gr-syncrow" data-id="${x.id}" tabindex="0"><span class="s"><ui5-icon name="${(ST[x.status] || ST.UNKNOWN)[1]}" class="${(ST[x.status] || ST.UNKNOWN)[2]}" title="${(ST[x.status] || ST.UNKNOWN)[0]}"></ui5-icon><b>${esc(dt(x.start))}</b></span><span>${esc(x.end ? dt(x.end) : 'Running')}</span></div>`).join('')}</aside>`;
  }

  /* Run Documents Search (SAP Help screenshot "Search Configuration" + class screenshot grounding-run-search) */
  const newFilter = (n, pre) => ({ id: String(n), repos: pre || [], unit: 'chunks', max: '10', meta: [] });
  const GS = () => { if (!U.gs) { const g = G(); U.gs = { q: '', filters: [newFilter(1, g.pre || [])], sel: 0, res: null, errs: {} }; g.pre = null; } return U.gs; };
  function searchPage() {
    const s = GS(); const f = s.filters[s.sel]; const all = repos();
    const filterList = `<div class="gr-fl"><div class="gr-ph"><b>Filter Configurations (${s.filters.length})</b><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Filter Configuration" class="gs-fadd"></ui5-button></div>
      ${s.filters.map((x, i) => `<div class="gr-doc gs-f ${i === s.sel ? 'sel' : ''}" data-i="${i}" tabindex="0"><span>${esc(x.id)}</span>${s.errs['f' + i] ? '<ui5-icon name="error" class="err" title="Select at least one data repository"></ui5-icon>' : ''}<ui5-icon name="slim-arrow-right" class="chev"></ui5-icon></div>`).join('')}</div>`;
    const T = [['repository', 'documents', 'Data Repository'], ['document', 'document', 'Document'], ['chunk', 'document-text', 'Chunk']];
    const fdet = f ? `<div class="gr-fd"><div class="gr-ph"><b>Filter Configuration Details</b><span class="grow"></span><ui5-button design="Transparent" icon="delete" tooltip="Delete Filter Configuration" class="gs-fdel" ${s.filters.length < 2 ? 'disabled' : ''}></ui5-button></div>
        <div class="lpf"><ui5-label show-colon required>Selected Data Repositories</ui5-label><ui5-multi-combobox class="gs-repos" placeholder="Select data repositories" ${s.errs['f' + s.sel] ? 'value-state="Negative"' : ''} accessible-name="Selected Data Repositories">${all.map(r => `<ui5-mcb-item text="${esc(r.name)}" data-id="${esc(r.id)}" ${f.repos.includes(r.id) ? 'selected' : ''}></ui5-mcb-item>`).join('')}<ui5-mcb-item text="*" data-id="*" additional-text="All data repositories" ${f.repos.includes('*') ? 'selected' : ''}></ui5-mcb-item>${s.errs['f' + s.sel] ? '<div slot="valueStateMessage">Select at least one data repository</div>' : ''}</ui5-multi-combobox></div>
        <div class="gr-sec"><ui5-label show-colon>Search Parameters</ui5-label></div>
        <div class="gs-max"><span>Maximum number of</span><ui5-segmented-button class="gs-unit" accessible-name="Unit"><ui5-segmented-button-item data-u="chunks" ${f.unit === 'chunks' ? 'selected' : ''}>Chunks</ui5-segmented-button-item><ui5-segmented-button-item data-u="documents" ${f.unit === 'documents' ? 'selected' : ''}>Documents</ui5-segmented-button-item></ui5-segmented-button><span>:</span>
          <ui5-input class="gs-maxv" type="Number" value="${esc(f.max)}" ${s.errs.max ? 'value-state="Negative"' : ''} accessible-name="Maximum number">${s.errs.max ? '<div slot="valueStateMessage">Enter a number from 1 to 100</div>' : ''}</ui5-input></div>
        <div class="gr-sec"><ui5-label show-colon>Metadata Filters</ui5-label><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Add Metadata Filter" class="gs-madd"></ui5-button></div>
        <table class="gs-mt"><thead><tr><th>Key</th><th>values</th><th>Target</th><th>Match Mode</th><th></th></tr></thead><tbody>${f.meta.map((m, i) => `<tr data-i="${i}"><td><ui5-input class="gs-mk" value="${esc(m.key)}" placeholder="Key" accessible-name="Key"></ui5-input></td><td><ui5-input class="gs-mv" value="${esc(m.values)}" placeholder="values" accessible-name="values"></ui5-input></td>
          <td><ui5-segmented-button class="gs-mtgt" accessible-name="Target">${T.map(([k, ic, l]) => `<ui5-segmented-button-item icon="${ic}" tooltip="${l}" data-t="${k}" ${m.target === k ? 'selected' : ''}></ui5-segmented-button-item>`).join('')}</ui5-segmented-button></td>
          <td><ui5-segmented-button class="gs-mmode" accessible-name="Match Mode"><ui5-segmented-button-item data-m="ANY" ${m.mode === 'ANY' ? 'selected' : ''}>Any</ui5-segmented-button-item><ui5-segmented-button-item data-m="ALL" ${m.mode === 'ALL' ? 'selected' : ''}>All</ui5-segmented-button-item></ui5-segmented-button></td>
          <td><ui5-button design="Transparent" icon="delete" tooltip="Delete" class="gs-mdel"></ui5-button></td></tr>`).join('') || '<tr><td colspan="5" class="gr-none">No metadata filters. Use the plus button to narrow the search by data repository, document or chunk metadata.</td></tr>'}</tbody></table></div>` : '';
    const res = s.res ? resultHtml(s) : '';
    const html = `<div class="lp-head">${crumbs(CR.concat({ label: 'Grounding Management', href: L('grounding') }, { label: 'Run Documents Search' }))}<div class="lp-tl"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" data-cb="${cb(() => go(L('grounding')))}"></ui5-button><h1>Run Documents Search</h1></div></div>
      <div class="lp-body gr-sbody">${learn('Run Search calls the <b>retrieval</b> API: your query is embedded and compared with the chunks of the selected data repositories. Each <b>filter configuration</b> is one search, with its own repositories, maximum number of chunks or documents, and <b>metadata filters</b> (key, values, target and match mode Any or All). <b>Use In Orchestration</b> opens a new orchestration workflow with the grounding module set to these repositories.', 'docs')}
        <div class="lp-card gr-scard"><div class="gr-ctop"><h2>Search Configuration</h2><span class="grow"></span><ui5-button design="Emphasized" class="gs-run">Run</ui5-button><ui5-button class="gs-use">Use In Orchestration</ui5-button></div>
        <div class="lpf gs-qf"><ui5-label show-colon required>Query</ui5-label><ui5-input class="gs-q" value="${esc(s.q)}" placeholder="Enter a question or keywords" ${s.errs.q ? 'value-state="Negative"' : ''} accessible-name="Query">${s.errs.q ? '<div slot="valueStateMessage">Enter a query</div>' : ''}</ui5-input></div>
        <div class="gr-sgrid">${filterList}${fdet}</div></div>${res}</div>`;
    return { full: true, cls: 'lp-page', html, after: () => wireSearch(s) };
  }
  function wireSearch(s) {
    const f = s.filters[s.sel]; const keep = () => { const q = $('.gs-q'); if (q) s.q = q.value; };
    $('.gs-q').addEventListener('input', e => { s.q = e.target.value; });
    $('.gs-q').addEventListener('keydown', e => { if (e.key === 'Enter') { keep(); runSearch(s); } });
    $$('.gs-f').forEach(x => x.addEventListener('click', () => { keep(); s.sel = +x.dataset.i; render(); }));
    $('.gs-fadd').addEventListener('click', () => { keep(); const n = Math.max(...s.filters.map(x => +x.id || 0)) + 1; s.filters.push(newFilter(n)); s.sel = s.filters.length - 1; render(); });
    const fd = $('.gs-fdel'); if (fd) fd.addEventListener('click', () => { keep(); s.filters.splice(s.sel, 1); s.sel = Math.max(0, s.sel - 1); s.errs = {}; render(); });
    const mc = $('.gs-repos'); if (mc) mc.addEventListener('selection-change', e => { f.repos = e.detail.items.map(i => i.dataset.id); delete s.errs['f' + s.sel]; });
    const un = $('.gs-unit'); if (un) un.addEventListener('selection-change', e => { f.unit = e.detail.selectedItems[0].dataset.u; });
    const mx = $('.gs-maxv'); if (mx) mx.addEventListener('input', () => { f.max = mx.value; });
    const ma = $('.gs-madd'); if (ma) ma.addEventListener('click', () => { keep(); f.meta.push({ key: '', values: '', target: 'document', mode: 'ANY' }); render(); });
    $$('.gs-mt tr[data-i]').forEach(tr => { const m = f.meta[+tr.dataset.i];
      $('.gs-mk', tr).addEventListener('input', e => { m.key = e.target.value; }); $('.gs-mv', tr).addEventListener('input', e => { m.values = e.target.value; });
      $('.gs-mtgt', tr).addEventListener('selection-change', e => { m.target = e.detail.selectedItems[0].dataset.t; });
      $('.gs-mmode', tr).addEventListener('selection-change', e => { m.mode = e.detail.selectedItems[0].dataset.m; });
      $('.gs-mdel', tr).addEventListener('click', () => { keep(); f.meta.splice(+tr.dataset.i, 1); render(); }); });
    $('.gs-run').addEventListener('click', () => { keep(); runSearch(s); });
    $('.gs-use').addEventListener('click', () => { keep(); const ids = [...new Set([].concat(...s.filters.map(x => x.repos)))]; LP.orchFromGrounding(s.q, ids.includes('*') ? [] : ids); });
    wireDocs(null, []);
    $$('.gs-rf').forEach(x => x.addEventListener('click', () => { s.rsel = +x.dataset.i; G().doc.search = null; render(); }));
  }
  // metadata filter check: repository metadata, document metadata or chunk metadata (chunk keys: index)
  function metaOk(f, r, d, ci) {
    return f.meta.filter(m => m.key.trim()).every(m => {
      const want = m.values.split(',').map(x => x.trim().toLowerCase()).filter(Boolean); const k = m.key.trim();
      const have = m.target === 'repository' ? [].concat(...(r.metaKV || []).filter(x => x.key === k).map(x => x.values)) : m.target === 'document' ? d.meta.filter(x => x[0] === k).map(x => x[1]) : d.cm ? [].concat(...(d.cm[ci] || []).filter(x => x.key === k).map(x => x.value)) : (k === 'index' ? [String(ci)] : []);
      const h = have.map(x => String(x).toLowerCase()); if (!want.length) return h.length > 0;
      return m.mode === 'ALL' ? want.every(w => h.includes(w)) : want.some(w => h.includes(w));
    });
  }
  function runSearch(s) {
    s.errs = {}; if (!s.q.trim()) s.errs.q = 1;
    s.filters.forEach((f, i) => { if (!f.repos.length) s.errs['f' + i] = 1; const n = +f.max; if (!(n >= 1 && n <= 100) && i === s.sel) s.errs.max = 1; });
    if (Object.keys(s.errs).length) { const fi = Object.keys(s.errs).find(k => k[0] === 'f'); if (fi) s.sel = +fi.slice(1); render(); return; }
    s.res = s.filters.map(f => {
      const rs = f.repos.includes('*') ? repos() : f.repos.map(repoById).filter(Boolean);
      const hits = [];
      rs.forEach(r => { const ds = docs(r); O.retrieve(s.q, [r], false, 1000).forEach(x => { const d = ds.find(y => x.d ? y.id === x.d.id : y.n === x.doc); const ci = d ? d.chunks.indexOf(x.text) : -1; if (ci >= 0 && metaOk(f, r, d, ci)) hits.push({ r, d, c: x.text, sc: x.score }); }); });
      hits.sort((a, b) => b.sc - a.sc);
      const n = Math.max(1, Math.min(100, +f.max || 10)); const byDoc = new Map();
      (f.unit === 'chunks' ? hits.slice(0, n) : hits).forEach(h => { const k = h.r.id + '|' + h.d.id; if (!byDoc.has(k)) { if (f.unit === 'documents' && byDoc.size >= n) return; byDoc.set(k, Object.assign({}, h.d, { repo: h.r, hits: [] })); } byDoc.get(k).hits.push(h.c); });
      return { id: f.id, docs: [...byDoc.values()] };
    });
    if (window.PR) PR.emit('gr-search', { api: 'launchpad', rg: ai().rg, q: s.q.slice(0, 200), f: s.filters.map(f => ({ r: f.repos, m: f.meta.filter(m => m.key.trim()).map(m => ({ k: m.key, v: m.values, t: m.target })) })), hits: s.res.flatMap(x => x.docs).slice(0, 6).map(d => ({ d: d.n, r: d.repo.id, c: d.hits.slice(0, 3).map(t => t.slice(0, 120)) })) });
    s.rsel = s.sel; G().doc.search = null; G().tab = 'chunks'; G().cq = ''; render();
    setTimeout(() => { const el = $('.gr-res'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }
  function resultHtml(s) {
    const g = G(); const res = s.res[Math.min(s.rsel || 0, s.res.length - 1)];
    const list = res.docs.map(d => Object.assign({}, d, { n: d.n })); const sel = list.find(d => d.n === g.doc.search) || list[0];
    return `<div class="lp-card gr-res"><div class="gr-ctop"><h2>Search Result</h2>${s.res.length > 1 ? `<span class="grow"></span><span class="muted">Filter Configuration:</span>${s.res.map((x, i) => `<ui5-button design="${i === (s.rsel || 0) ? 'Emphasized' : 'Transparent'}" class="gs-rf" data-i="${i}">${esc(x.id)}</ui5-button>`).join('')}` : ''}</div>
      ${list.length ? docPanes(null, list, list, sel, 'Documents', false, true) : `<div class="oc-empty">${illus('NoSearchResults', 'No matching chunks', 'Try other words, more data repositories, or fewer metadata filters.', '', 'Spot')}</div>`}</div>`;
  }
  LP.grounding = { docs, repos, docId, docMeta };
})();
