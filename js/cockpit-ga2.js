/* BTP Cockpit, global account level, part 2: Resource Providers, Boosters, System Landscape (Systems, Formations,
   Consent Requests). Built from SAP Help (help.sap.com/docs/btp): Managing Resource Providers; Boosters;
   Adding, Registering and Deregistering Systems; Register a System of Type SAP BTP Application; Deregister or Remove
   a System; Merge SAP Systems; Automating Integrations Using Formations; Requesting Consent; Approve or Reject a
   Consent Request. Where SAP Help does not show a value, GUESSES.md lists it. */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const h = p => `${base}/ga/${p}`;
  const SA = id => S.subaccounts.find(s => s.id === id);
  const U = { bq: '', bcat: '', btab: 'overview', sysQ: '', sysType: '', sysDisc: '', fTab: 'all', cTab: 'mine', cSub: 'sys', rpQ: '' };
  const addDays = (d, n) => new Date(new Date(d).getTime() + n * 864e5).toISOString();
  const actBtn = items => `<ui5-button icon="overflow" design="Transparent" tooltip="Actions" data-menu="1" data-cb="${cb(el => showMenu(el, items))}"></ui5-button>`;
  const iconBtn = (icon, tip, fn, dis) => `<ui5-button icon="${icon}" design="Transparent" tooltip="${esc(tip)}" ${dis ? 'disabled' : ''} data-cb="${cb(fn)}"></ui5-button>`;
  const ensureUser = (sa, email, rcs, idp) => { let u = sa.users.find(x => x.email.toLowerCase() === email.toLowerCase()); if (!u) { u = { email, idp: idp || 'Default identity provider', origin: 'sap.default', rcs: [] }; sa.users.push(u); } rcs.forEach(r => { if (!u.rcs.includes(r)) u.rcs.push(r); }); return u; };
  const ensureRc = (sa, name, desc) => { if (!sa.rcs.some(r => r.name === name)) sa.rcs.push({ name, desc: desc || '', roles: [name], builtIn: false }); };

  /* ---------- extra catalog entries the boosters and resource providers need ---------- */
  const addSvc = def => { if (!CATALOG.some(c => c.tech === def.tech)) { CATALOG.push(def); if (S && S.ga && S.ga.quota) def.plans.forEach(p => { const k = `${def.tech}:${p.name}:${p.kind}`; if (!(k in S.ga.quota)) S.ga.quota[k] = p.kind === 'subscription' ? null : 5; }); } };
  const EXTRA = [
    { tech: 'build-code', name: 'SAP Build Code', cat: 'SAP Build', icon: 'BC', desc: 'Generative-AI-based development for full-stack apps (CAP, Fiori, mobile) in SAP Business Application Studio.', plans: [{ name: 'standard', kind: 'subscription', desc: 'SAP Build Code application.' }, { name: 'free', kind: 'subscription', desc: 'Free tier.', free: true }],
      roleCollections: [{ name: 'Build Code Administrator', desc: 'Administer SAP Build Code' }, { name: 'Build Code Developer', desc: 'Develop in SAP Build Code' }] },
    { tech: 'automation-pilot', name: 'SAP Automation Pilot', cat: 'Foundation', icon: 'AP', desc: 'Automate DevOps tasks with commands and catalogs.', plans: [{ name: 'standard', kind: 'subscription', desc: 'Pay per execution time.' }, { name: 'free', kind: 'subscription', desc: 'Free tier.', free: true }],
      roleCollections: [{ name: 'AutomationPilot_Admin', desc: 'Manage catalogs, commands and inputs' }, { name: 'AutomationPilot_User', desc: 'Run commands' }] },
    { tech: 'print', name: 'SAP Print Service', cat: 'Foundation', icon: 'PR', desc: 'Manage print queues and send documents to printers from cloud apps.', plans: [{ name: 'receiver', kind: 'subscription', desc: 'Print Queues app.' }, { name: 'sender', kind: 'instance', desc: 'Send documents to print queues by API.' }],
      roleCollections: [{ name: 'PrintQueueSuperUser', desc: 'Manage print queues and printers' }] },
    { tech: 'postgresql-db', name: 'PostgreSQL on SAP BTP, hyperscaler option', cat: 'Data', icon: 'PG', desc: 'Managed PostgreSQL. With a resource provider it runs in your own hyperscaler account.', plans: [{ name: 'standard', kind: 'instance', desc: 'Managed by SAP.' }] },
  ];

  /* ---------- data upgrade ---------- */
  const TOKEN_TYPES = ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Marketing Cloud', 'SAP Commerce Cloud', 'SAP Cloud for Customer', 'SAP Field Service Management'];
  const SYS_TYPES = ['SAP S/4HANA Cloud', 'SAP S/4HANA (on premise)', 'SAP SuccessFactors', 'SAP Marketing Cloud', 'SAP Commerce Cloud', 'SAP Cloud for Customer', 'SAP Field Service Management', 'SAP Ariba', 'SAP Concur', 'SAP Fieldglass',
    'SAP Integrated Business Planning', 'SAP Signavio', 'SAP Master Data Governance', 'SAP Business Data Cloud', 'SAP Analytics Cloud', 'SAP Build Process Automation', 'SAP Build Work Zone', 'SAP Build Apps', 'SAP Cloud Identity Services', 'Microsoft 365 Copilot for Joule', 'SAP BTP Application', 'Third-Party System'];
  // subscriptions that show up by themselves on the Systems page, discovered from the subaccount
  const SUB_SYS = { 'process-automation': 'SAP Build Process Automation', 'build-workzone-standard': 'SAP Build Work Zone', 'sap-build-apps': 'SAP Build Apps' };
  function ensure2() {
    EXTRA.forEach(addSvc);
    const g = S.ga;
    if (!g.sl2) {
      g.sl2 = true;
      const old = g.systems || [];
      const disc = { 'SF-TEST': 'Auto-Discovered', 'IAS tenant': 'Auto-Discovered' };
      // SAP Build subscriptions are now discovered from their subaccount (syncSubSystems), so the old manual rows go
      g.systems = old.filter(s => !['SAP Build Process Automation', 'SAP Build Work Zone'].includes(s.type)).map(s => ({
        id: guid(), name: s.name, type: s.type, sysId: s.id || guid(), url: s.url || '', discovery: disc[s.name] || 'Manually-Added', status: disc[s.name] ? '' : 'Registered', ns: '', desc: '', created: now(), token: null }));
      const ids = Object.fromEntries(g.systems.map(s => [s.name, s.id]));
      syncSubSystems();
      g.systems.forEach(s => { if (s.derived) ids[s.derived.split(':')[1] === 'process-automation' ? 'Build-Dev' : s.derived.split(':')[1] === 'build-workzone-standard' ? 'Build-Dev Work Zone' : s.name] = s.id; });
      g.formations = (g.formations || []).map(f => ({ id: guid(), name: f.name, type: f.type, sa: f.sa, systems: (f.systems || []).map(n => ids[n]).filter(Boolean), status: 'Ready', created: now(), by: S.me.email }));
      g.consent = [{ id: guid(), dir: 'in', kind: 'system', from: 'Partner global account (partner-ga)', sys: (g.systems.find(s => s.name === 'S4H-DEV') || {}).id, ns: '', url: '', status: 'Pending', at: now(), reason: 'Read sales orders for a joint extension app' }];
    }
    syncSubSystems();
    (g.resourceProviders || []).forEach(r => { if (!r.id) Object.assign(r, { id: guid(), vendor: r.provider === 'AZURE' ? 'Microsoft Azure' : 'Amazon Web Services', created: now(), config: {} }); });
    if (!g.rpQuota) g.rpQuota = {};
  }
  function syncSubSystems() {
    const g = S.ga; const want = [];
    S.subaccounts.forEach(sa => sa.subs.forEach(x => { if (SUB_SYS[x.svc]) want.push({ key: `${sa.id}:${x.svc}`, sa }); }));
    want.forEach(w => { if (!g.systems.some(s => s.derived === w.key)) { const tech = w.key.split(':')[1]; g.systems.push({ id: guid(), name: `${w.sa.subdomain}-${tech}`, type: SUB_SYS[tech], sysId: guid(), url: `https://${w.sa.subdomain}.${tech === 'build-workzone-standard' ? 'launchpad' : 'build'}.cfapps.${w.sa.region}.hana.ondemand.com`, discovery: `Subaccount/${w.sa.name}`, status: '', ns: '', desc: '', created: now(), derived: w.key }); } });
    g.systems = g.systems.filter(s => !s.derived || want.some(w => w.key === s.derived));
    g.systems.forEach(s => { if (s.derived) { const sa = SA(s.derived.split(':')[0]); if (sa) s.discovery = `Subaccount/${sa.name}`; } });
  }
  C.ensure2 = ensure2;
  const SYS = id => S.ga.systems.find(s => s.id === id);
  const FORM = id => S.ga.formations.find(f => f.id === id);
  const formationsOf = sysId => S.ga.formations.filter(f => f.systems.includes(sysId));

  /* ======================= RESOURCE PROVIDERS ======================= */
  const RP_VENDORS = {
    'Amazon Web Services': { svc: 'Amazon Relational Database Service (RDS) - PostgreSQL', fields: [
      ['access_key_id', 'Access Key ID', true, 'The access key of an AWS IAM user that may create RDS instances.'], ['secret_access_key', 'Secret Access Key', true, 'The secret that belongs to the access key.'],
      ['vpc_id', 'VPC ID', true, 'The virtual private cloud where the databases are created, e.g. vpc-0a1b2c3d.'], ['region', 'Region', true, 'The AWS region, e.g. eu-central-1.']],
      sample: { access_key_id: 'AWSACCESSKEY', secret_access_key: 'SECRETKEY', vpc_id: 'vpc-test', region: 'eu-central-1' } },
    'Microsoft Azure': { svc: 'Azure Database for PostgreSQL', fields: [
      ['subscription_id', 'Subscription ID', true, 'The Azure subscription that pays for the databases.'], ['tenant_id', 'Tenant ID', true, 'Your Microsoft Entra ID tenant.'],
      ['client_id', 'Client ID', true, 'The application (client) ID of a service principal.'], ['client_secret', 'Client Secret', true, 'The secret of the service principal.'],
      ['resource_group', 'Resource Group', true, 'Where the databases are created.'], ['region', 'Region', true, 'The Azure region, e.g. westeurope.']],
      sample: { subscription_id: '00000000-0000-0000-0000-000000000000', tenant_id: '00000000-0000-0000-0000-000000000000', client_id: '00000000-0000-0000-0000-000000000000', client_secret: 'SECRET', resource_group: 'btp-postgres', region: 'westeurope' } },
  };
  const rpKey = r => `postgresql-db:${r.tech}:instance`;
  const rpAssigned = r => S.subaccounts.filter(s => s.ents.some(e => e.svc === 'postgresql-db' && e.plan === r.tech));
  C.GA.providers = () => {
    ensure2(); const list = (S.ga.resourceProviders || []).filter(r => !U.rpQ || (r.name + r.tech + r.vendor).toLowerCase().includes(U.rpQ.toLowerCase()));
    return head('Resource Providers', btn('New Provider', () => rpForm(), 'primary')) +
      learn('Connect your global account to <b>your own</b> account at a non-SAP cloud vendor and use resources you already pay for there. Supported today: <b>Amazon Web Services</b> (Amazon RDS for PostgreSQL) and <b>Microsoft Azure</b> (Azure Database for PostgreSQL). After you save a provider, its services are added as entitlements in the global account.', 'docs') +
      `<div class="toolbar">${searchBox(U.rpQ, v => { U.rpQ = v; render(); }, 'Search')}<span class="grow"></span><span class="small muted">${plural(list.length, 'provider')}</span></div>` +
      table([{ h: 'Display Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Technical Name', f: r => `<span class="mono">${esc(r.tech)}</span>` }, { h: 'Provider', f: r => esc(r.vendor) },
        { h: 'Supported Service', f: r => esc(RP_VENDORS[r.vendor].svc) }, { h: 'Description', f: r => esc(r.desc || '') }, { h: 'Created On', f: r => fmtDate(r.created) },
        { h: 'Actions', w: '9rem', f: r => iconBtn('cart-full', 'Manage Entitlements and Quotas', () => { C.UI.saFilterRp = r.tech; go(h('service-assignments') + '?rp=' + encodeURIComponent(r.tech)); }) + iconBtn('edit', 'Edit Resource Provider', () => rpForm(r)) + iconBtn('delete', 'Delete Resource Provider', () => rpDelete(r)) }],
      list, { empty: '<ui5-illustrated-message name="NoData" title-text="No resource providers yet" subtitle-text="Choose New Provider to connect your AWS or Azure account."></ui5-illustrated-message>' });
  };
  function rpForm(r) {
    const cfgFields = vendor => (RP_VENDORS[vendor] || { fields: [] }).fields.map(([k, l, req, hint]) => ({ name: 'c_' + k, label: l, req, hint, type: /secret/.test(k) ? 'password' : 'text', show: v => v.vendor === vendor && v.mode === 'manual', value: r ? r.config[k] || '' : '' }));
    form({ title: r ? 'Edit Resource Provider' : 'New Resource Provider', size: 'wide', submit: r ? 'Save' : 'Create',
      fields: [
        { name: 'vendor', label: 'Provider', type: 'select', req: true, options: Object.keys(RP_VENDORS), value: r ? r.vendor : '', readonlyIf: () => !!r, hint: r ? 'The provider cannot be changed.' : 'Choose the non-SAP cloud vendor.' },
        { name: 'name', label: 'Display Name', req: true, value: r ? r.name : '', hint: 'You can create several providers for the same vendor. Use names that tell them apart.' },
        { name: 'tech', label: 'Technical Name', req: true, value: r ? r.tech : '', readonlyIf: () => !!r, hint: 'Only a-z, 0-9 and _. Developers pass it when creating service instances. It cannot be changed after you save.',
          validate: val => !/^[a-z0-9_]+$/.test(val) ? 'Use only lowercase letters, digits and underscores' : (!r && (S.ga.resourceProviders || []).some(x => x.tech === val)) ? 'This technical name is already used' : '' },
        { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: r ? r.desc : '' },
        { name: 'mode', label: 'Configuration', type: 'radio', req: true, value: 'manual', show: v => !!v.vendor, options: [{ v: 'manual', l: 'Manually enter provider configuration properties' }, { v: 'json', l: 'Add provider configuration properties by JSON file' }] },
        ...cfgFields('Amazon Web Services'), ...cfgFields('Microsoft Azure'),
        { name: 'file', label: 'JSON File', type: 'file', accept: '.json,application/json', show: v => v.vendor && v.mode === 'json', hint: 'The file usually comes from the vendor and must contain all required properties.' },
        { name: 'sample', type: 'html', show: v => v.vendor && v.mode === 'json', html: v => `<div class="field"><ui5-label>Sample JSON</ui5-label><pre class="small">${esc(JSON.stringify(RP_VENDORS[v.vendor].sample, null, 1))}</pre></div>` }],
      onSubmit: v => {
        let config = {};
        if (v.mode === 'json') {
          if (!v.file) return 'Choose a JSON file.';
          try { config = JSON.parse(v.file); } catch (e) { return 'The file is not valid JSON.'; }
          const miss = RP_VENDORS[v.vendor].fields.filter(f => f[2] && !config[f[0]]).map(f => f[0]); if (miss.length) return `The JSON file is missing: ${miss.join(', ')}`;
        } else RP_VENDORS[v.vendor].fields.forEach(([k]) => { config[k] = v['c_' + k]; });
        if (r) { Object.assign(r, { name: v.name, desc: v.desc, config }); commit('Resource provider saved'); return; }
        S.ga.resourceProviders = S.ga.resourceProviders || [];
        const rp = { id: guid(), vendor: v.vendor, name: v.name, tech: v.tech, desc: v.desc, config, created: now() };
        S.ga.resourceProviders.push(rp); S.ga.quota[rpKey(rp)] = 10;
        C.notify(`Resource provider ${rp.name} created`, `${RP_VENDORS[rp.vendor].svc} is now available as an entitlement (service PostgreSQL on SAP BTP, hyperscaler option, plan ${rp.tech}).`, 'Low');
        commit('Resource provider created');
      } });
  }
  function rpDelete(r) {
    const used = rpAssigned(r);
    if (used.length) return infoDlg('Delete Resource Provider', `<ui5-message-strip design="Critical" hide-close-button>You cannot delete <b>${esc(r.name)}</b> while its services are assigned. Remove the entitlements from: ${used.map(s => esc(s.name)).join(', ')}.</ui5-message-strip>`);
    confirmDlg('Delete Resource Provider', `Delete resource provider <b>${esc(r.name)}</b>? Its services are removed from the global account entitlements.`, () => { S.ga.resourceProviders = S.ga.resourceProviders.filter(x => x !== r); delete S.ga.quota[rpKey(r)]; commit('Resource provider deleted'); }, 'Delete', true);
  }
  C.rpPlans = () => (S.ga.resourceProviders || []).map(r => ({ name: r.tech, kind: 'instance', desc: `From resource provider ${r.name} (${r.vendor})`, rp: r }));

  /* ======================= BOOSTERS ======================= */
  const B_CATS = ['Application Development and Automation', 'Artificial Intelligence', 'Integration', 'Data and Analytics', 'Foundation / Cross Services', 'SAP Cloud Solutions and Industry Cloud'];
  const DOC = p => `https://help.sap.com/docs/${p}`;
  const BOOSTERS2 = [
    { id: 'build-code', cat: 'Application Development and Automation', icon: 'source-code', name: 'Get Started with SAP Build Code', cf: true,
      ov: 'Prepares a subaccount for SAP Build Code: subscribes to SAP Build Code and SAP Build Work Zone, standard edition, enables Cloud Foundry with a space, and gives administrators and developers their role collections.',
      feats: ['Generative-AI-based code generation with Joule', 'Full-stack apps with CAP and SAP Fiori elements', 'Ready dev space in SAP Business Application Studio'],
      comps: [['build-code', 'standard', 'subscription'], ['build-workzone-standard', 'standard', 'subscription'], ['sapappstudio', 'build-default', 'subscription'], ['cloudfoundry', 'MEMORY', 'environment', 1]],
      admin: ['Build Code Administrator', 'Launchpad_Admin', 'Business_Application_Studio_Administrator'], dev: ['Build Code Developer', 'Business_Application_Studio_Developer'],
      res: [['SAP Build Code documentation', DOC('build_code')], ['SAP Business Application Studio', DOC('bas')]] },
    { id: 'bas', cat: 'Application Development and Automation', icon: 'developer-settings', name: 'Get started with SAP Business Application Studio',
      ov: 'Subscribes your subaccount to SAP Business Application Studio and assigns the developer role collection, so you can create dev spaces right away.',
      feats: ['Browser-based IDE', 'Dev spaces for CAP, SAP Fiori, mobile and more', 'Git, terminal and deploy tools built in'],
      comps: [['sapappstudio', 'standard-edition', 'subscription']], admin: ['Business_Application_Studio_Administrator'], dev: ['Business_Application_Studio_Developer'],
      res: [['SAP Business Application Studio documentation', DOC('bas')], ['Tutorial: Set Up SAP Business Application Studio', 'https://developers.sap.com/tutorials/appstudio-onboarding.html']] },
    { id: 'abap', cat: 'Application Development and Automation', icon: 'syntax', name: 'Prepare an Account for ABAP Development', cf: true,
      ov: 'Creates an ABAP environment system in Cloud Foundry, a service key for the ABAP Development Tools (ADT) in Eclipse and makes you the ABAP administrator.',
      feats: ['ABAP Cloud development', 'Service key for ABAP Development Tools', 'Administrator user in the ABAP system'],
      comps: [['abap', 'standard', 'instance', 1], ['cloudfoundry', 'MEMORY', 'environment', 1]], admin: ['Subaccount Administrator'], dev: [],
      extra: { title: 'Configure ABAP Environment', fields: [
        { name: 'sid', label: 'ABAP System ID', req: true, placeholder: 'e.g. H01', hint: 'Exactly 3 characters: capital letters A-Z and digits 0-9, starting with a letter.', validate: v => !/^[A-Z][A-Z0-9]{2}$/.test(v || '') ? 'Use 3 capital letters or digits, starting with a letter' : '' },
        { name: 'abapAdmin', label: 'ABAP Administrator E-Mail', req: true, value: () => S.me.email, validate: v => /.+@.+\..+/.test(v) ? '' : 'Enter an e-mail address' },
        { name: 'acu', label: 'ABAP Runtime Size (ACU)', type: 'select', placeholder: false, options: ['1', '2', '4', '8'], value: '1', hint: '1 ABAP compute unit = 16 GB memory.' },
        { name: 'hcu', label: 'Persistence Size (HCU)', type: 'select', placeholder: false, options: ['2', '4', '8', '16'], value: '2', hint: '1 HANA compute unit = 15 GB memory.' }] },
      res: [['ABAP environment documentation', DOC('btp/sap-business-technology-platform/abap-environment')], ['Tutorial: Create an SAP BTP ABAP Environment Trial User', 'https://developers.sap.com/tutorials/abap-environment-trial-onboarding.html']] },
    { id: 'bpa', cat: 'Application Development and Automation', icon: 'process', name: 'Set up account for SAP Build Process Automation',
      ov: 'Subscribes to SAP Build Process Automation and assigns the administrator, developer and participant role collections, so you can open the SAP Build lobby.',
      feats: ['Processes, forms, decisions and automations', 'My Inbox for approvals', 'Control Tower for administration'],
      comps: [['process-automation', 'build-default', 'subscription']], admin: ['ProcessAutomationAdmin', 'ProcessAutomationDeveloper'], dev: ['ProcessAutomationDeveloper', 'ProcessAutomationParticipant'],
      res: [['SAP Build Process Automation documentation', DOC('build-process-automation')], ['Mission: Get Started with SAP Build Process Automation', 'https://discovery-center.cloud.sap/']] },
    { id: 'autopilot', cat: 'Application Development and Automation', icon: 'machine', name: 'Set up an Account for SAP Automation Pilot',
      ov: 'Subscribes to SAP Automation Pilot and gives administrators and users their role collections.',
      feats: ['Ready-made command catalogs for SAP BTP', 'Schedule and trigger commands', 'Inputs for credentials'],
      comps: [['automation-pilot', 'standard', 'subscription']], admin: ['AutomationPilot_Admin'], dev: ['AutomationPilot_User'],
      res: [['SAP Automation Pilot documentation', DOC('automation-pilot')]] },
    { id: 'aicore', cat: 'Artificial Intelligence', icon: 'ai', name: 'Set Up Account for SAP AI Core',
      ov: 'Creates an SAP AI Core service instance with the plan you choose, and a service key. With the key, SAP AI Launchpad, Postman, the SAP AI Core SDK or the SAP Cloud SDK for AI connect to the instance. With plan extended, an orchestration deployment is ready in the default resource group.',
      feats: ['Generative AI hub with plan extended: partner and SAP models, orchestration, grounding', 'Training and serving of your own models (standard and extended)', 'Service key with the AI API URL and OAuth client'],
      comps: [['aicore', 'extended', 'instance', 1]], compsFor: v => [['aicore', v.aiPlan || 'extended', 'instance', 1]],
      sap: { sub: 'Get access to the AI Core API.', svc: 'SAP AI Core', plans: ['extended', 'standard', 'free'], plan: 'extended', ready: 'SAP AI Core' }, cf: true,
      admin: [], dev: [],
      res: [['SAP AI Core documentation', DOC('sap-ai-core')], ['Tutorial: Set up generative AI hub in SAP AI Core', 'https://developers.sap.com/tutorials/ai-core-genaihub-provisioning.html']] },
    { id: 'ai', cat: 'Artificial Intelligence', icon: 'ai', name: 'Set Up Account for SAP AI Launchpad',
      ov: 'Assigns the SAP AI Launchpad entitlement, subscribes to SAP AI Launchpad in your subaccount and assigns the role collections. Connect it afterwards to your SAP AI Core instance with a service key.',
      feats: ['Generative AI hub: model library, chat, prompt editor, orchestration', 'Connection from SAP AI Launchpad to SAP AI Core', 'ML operations'],
      comps: [['ai-launchpad', 'standard', 'subscription']], compsFor: v => [['ai-launchpad', v.aiPlan || 'standard', 'subscription']],
      sap: { sub: 'Get access to SAP AI Launchpad.', svc: 'SAP AI Launchpad', plans: ['standard'], plan: 'standard', ready: 'SAP AI Launchpad' }, cf: true, admin: ['ailaunchpad_genai_administrator', 'ailaunchpad_aicore_admin_editor', 'ailaunchpad_connections_editor'], dev: ['ailaunchpad_genai_experimenter'],
      res: [['SAP AI Core documentation', DOC('sap-ai-core')], ['SAP AI Launchpad documentation', DOC('ai-launchpad')], ['Tutorial: Set up generative AI hub', 'https://developers.sap.com/tutorials/ai-core-generative-ai.html']] },
    { id: 'docai', cat: 'Artificial Intelligence', icon: 'document', name: 'Set Up Account for SAP Document AI',
      ov: 'Subscribes to the SAP Document AI UI, creates a service instance with a service key for the API, and assigns the role collections.',
      feats: ['Extract fields from invoices, purchase orders and more', 'Schema configuration', 'API access with a service key'],
      comps: [['document-information-extraction', 'default', 'subscription'], ['document-information-extraction', 'blocks_of_100', 'instance', 1]], admin: ['Document_Information_Extraction_Admin'], dev: ['Document_Information_Extraction_User'],
      res: [['SAP Document AI documentation', DOC('document-ai')]] },
    { id: 'joule', cat: 'Artificial Intelligence', icon: 'da', name: 'Setting Up Joule',
      ov: 'Subscribes to Joule and SAP Build Work Zone, standard edition, creates a formation of type Integration with Joule with your SAP Cloud Identity Services tenant, and assigns the Joule role collections.',
      feats: ['Joule in SAP Build Work Zone', 'Formation Integration with Joule', 'Role collections for Joule administrators and users'],
      comps: [['joule', 'foundation', 'subscription'], ['build-workzone-standard', 'standard', 'subscription']], admin: ['Joule Administrator', 'Launchpad_Admin'], dev: ['Joule User'],
      pre: () => [['An SAP Cloud Identity Services tenant is available in System Landscape', S.ga.systems.some(s => s.type === 'SAP Cloud Identity Services')]],
      res: [['Joule documentation', DOC('joule')], ['Enabling Joule', DOC('btp/sap-business-technology-platform/enabling-joule')]] },
    { id: 'integration', cat: 'Integration', icon: 'connected', name: 'Enable Integration Suite',
      ov: 'Subscribes to SAP Integration Suite and assigns Integration_Provisioner, so you can activate capabilities such as Cloud Integration and API Management.',
      feats: ['Cloud Integration', 'API Management', 'Event Mesh'],
      comps: [['integrationsuite', 'enterprise_agreement', 'subscription']], admin: ['Integration_Provisioner'], dev: [],
      res: [['SAP Integration Suite documentation', DOC('integration-suite')]] },
    { id: 'hana', cat: 'Data and Analytics', icon: 'database', name: 'Set Up SAP HANA Cloud Administration Tools',
      ov: 'Subscribes to SAP HANA Cloud (plan tools) so you can create and manage SAP HANA Cloud instances in SAP HANA Cloud Central, and assigns the role collections.',
      feats: ['SAP HANA Cloud Central', 'Create SAP HANA databases and data lakes', 'Monitor instances'],
      comps: [['hana-cloud', 'tools', 'subscription']], admin: ['SAP HANA Cloud Administrator'], dev: ['SAP HANA Cloud Viewer'],
      res: [['SAP HANA Cloud documentation', DOC('hana-cloud')]] },
    { id: 'print', cat: 'Foundation / Cross Services', icon: 'print', name: 'Get Started with SAP Print Service',
      ov: 'Subscribes to the Print Queues app, creates a sender instance with a service key and assigns PrintQueueSuperUser.',
      feats: ['Print queues and printers', 'Send documents by API', 'Local print client'],
      comps: [['print', 'receiver', 'subscription'], ['print', 'sender', 'instance', 1]], admin: ['PrintQueueSuperUser'], dev: [],
      res: [['SAP Print Service documentation', DOC('SCP_PRINT_SERVICE')]] },
    { id: 'ariba', cat: 'SAP Cloud Solutions and Industry Cloud', icon: 'cart', name: 'Set Up SAP Ariba Buying',
      ov: 'Connects SAP Ariba Buying with your SAP BTP global account: creates the formation for the SAP Ariba Buying business scenario and the entitlements it needs.',
      feats: ['Formation for SAP Ariba Buying', 'Entitlements for the scenario'], comps: [['ariba-buying', 'standard', 'subscription']], admin: [], dev: [],
      pre: () => [['The global account has an entitlement for SAP Ariba Buying', false, 'This comes with an SAP Ariba contract. This learning global account has none, so the booster stops here, like in a real account without it.'], ['An SAP Ariba system is registered in System Landscape', S.ga.systems.some(s => s.type === 'SAP Ariba' && s.status === 'Registered')]],
      res: [['SAP Ariba Buying documentation', 'https://help.sap.com/docs/ariba']] },
  ];
  const BOOST = id => BOOSTERS2.find(b => b.id === id);
  const entOk = ([t, p, k, q]) => {
    if (!CATALOG.some(c => c.tech === t)) return false; // not in the global account's contract
    const key = `${t}:${p}:${k}`; const quota = C.gaQuota(key);
    return k === 'environment' || quota == null || C.remaining(key) >= (q || 1);
  };
  const prereqs = b => [['You are a global account administrator', true], ...b.comps.map(c => [`Entitlement in the global account: ${svc(c[0]).name}, plan ${c[1]}`, entOk(c)]), ...(b.pre ? b.pre() : [])].map(([t, ok, why]) => ({ t, ok, why }));

  C.GA.boosters = ctx => {
    ensure2();
    const id = ctx.parts[2]; if (id && BOOST(id)) return boosterDetail(BOOST(id));
    const q = U.bq.toLowerCase();
    const list = BOOSTERS2.filter(b => (!U.bcat || b.cat === U.bcat) && (!q || (b.name + b.ov + b.cat).toLowerCase().includes(q)));
    const tile = b => `<div class="tile btile" data-cb="${cb(() => go(h('boosters/' + b.id)))}">
        <div class="row"><span class="icon-box"><ui5-icon name="${b.icon}"></ui5-icon></span><div style="flex:1;min-width:0"><h3 style="margin:0">${esc(b.name)}</h3><div class="small muted">${esc(b.cat)}</div></div></div>
        <p class="meta" style="margin:.75rem 0">${esc(b.ov)}</p>
        <div class="row" style="justify-content:flex-end;gap:.5rem">${btn('Details', () => go(h('boosters/' + b.id)), 'ghost')}${btn('Start', () => startBooster(b), 'primary')}</div></div>`;
    const cats = B_CATS.filter(c => list.some(b => b.cat === c));
    return head('Boosters') +
      learn('<b>Boosters</b> are guided wizards that select, configure and consume services for one technical goal. Each booster checks the prerequisites, sets up a new or existing subaccount, adds users, then does the entitlements, subscriptions, instances and role collections for you. Here they really change this dummy account.', 'docs') +
      `<div class="toolbar">${searchBox(U.bq, v => { U.bq = v; render(); }, 'Search boosters')}
        <ui5-select style="width:20rem" data-chg="${cb(el => { U.bcat = el.value; render(); })}"><ui5-option value="" ${!U.bcat ? 'selected' : ''}>All Categories</ui5-option>${B_CATS.map(c => `<ui5-option value="${esc(c)}" ${U.bcat === c ? 'selected' : ''}>${esc(c)}</ui5-option>`).join('')}</ui5-select>
        <span class="grow"></span><span class="small muted">${plural(list.length, 'booster')}</span></div>` +
      (cats.length ? cats.map(c => `<h2 class="sect">${esc(c)}</h2><div class="cards">${list.filter(b => b.cat === c).map(tile).join('')}</div>`).join('') : '<ui5-illustrated-message name="NoSearchResults" title-text="No boosters found" subtitle-text="Try another search term or category."></ui5-illustrated-message>');
  };
  function boosterDetail(b) {
    const tabsHtml = tabsCb([{ id: 'overview', label: 'Overview' }, { id: 'components', label: 'Components' }, { id: 'resources', label: 'Additional Resources' }], U.btab, t => { U.btab = t; render(); });
    let body;
    if (U.btab === 'components') body = table([{ h: 'Component', f: c => `<b>${esc(svc(c[0]).name)}</b>` }, { h: 'Technical Name', f: c => `<span class="mono">${esc(c[0])}</span>` }, { h: 'Plan', f: c => esc(c[1]) }, { h: 'Type', f: c => c[2] === 'subscription' ? 'Application' : c[2] === 'environment' ? 'Environment' : 'Service' },
      { h: 'Quantity', f: c => c[3] || (c[2] === 'subscription' ? '-' : 1) }], b.comps) + (b.cf ? '<p class="small muted">Also enables the Cloud Foundry environment and creates a space, if the subaccount has none.</p>' : '') +
      `<h3>Role Collections</h3>${table([{ h: 'Role Collection', f: r => esc(r[0]) }, { h: 'Assigned To', f: r => r[1] }], [...b.admin.map(r => [r, 'Administrators']), ...b.dev.map(r => [r, 'Developers'])], { empty: 'No role collections are assigned by this booster.' })}`;
    else if (U.btab === 'resources') body = `<div class="card"><ui5-list separators="Inner">${b.res.map(([t, u]) => `<ui5-li icon="course-book" type="Active" additional-text="↗" data-cb="${cb(() => window.open(u, '_blank', 'noopener'))}">${esc(t)}</ui5-li>`).join('')}<ui5-li icon="course-book" type="Active" additional-text="↗" data-cb="${cb(() => window.open('https://help.sap.com/docs/btp/sap-business-technology-platform/boosters', '_blank', 'noopener'))}">Boosters (SAP BTP documentation)</ui5-li></ui5-list></div>`;
    else body = `<div class="card"><h3>What this booster does</h3><p>${esc(b.ov)}</p><h3>Key Features</h3><ul>${b.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul><h3>Category</h3><p>${esc(b.cat)}</p></div>`;
    return `${crumbs([{ label: 'Boosters', href: h('boosters') }, { label: b.name }])}` + head(esc(b.name), btn('Start', () => startBooster(b), 'primary'), esc(b.sap ? b.sap.sub : b.cat)) + tabsHtml + body;
  }

  /* The booster wizard: Check Prerequisites, scenario, subaccount, users, booster-specific step, review. */
  const providers = () => [...new Set(REGIONS.map(r => r.provider))];
  function startBooster(b) {
    if (b.sap) return sapBooster(b);
    const pre = prereqs(b); const failed = pre.some(p => !p.ok);
    const spacesOf = id => (SA(id) && SA(id).cf ? SA(id).cf.spaces.map(s => s.name) : []);
    const steps = [
      { title: 'Check Prerequisites', fields: [{ name: 'pre', type: 'html', noReview: true, validate: () => failed ? 'Prerequisites failed' : '', html: () => `<p class="small muted" style="margin-top:0">The booster checks whether your account can run it.</p>` +
        table([{ h: 'Prerequisite', f: p => `${esc(p.t)}${p.why ? `<div class="hint">${esc(p.why)}</div>` : ''}` }, { h: 'Status', w: '8rem', f: p => p.ok ? badge('Done', 'ok') : badge('Failed', 'err') }], pre) +
        (failed ? '<ui5-message-strip design="Negative" hide-close-button style="margin-top:.75rem">Some prerequisites failed. Fix them, then start the booster again.</ui5-message-strip>' : '<ui5-message-strip design="Positive" hide-close-button style="margin-top:.75rem">All prerequisites are met.</ui5-message-strip>') }] },
      { title: 'Select Scenario', fields: [{ name: 'scn', label: 'Scenario', type: 'radio', req: true, value: 'new', options: [{ v: 'new', l: 'Create subaccount', d: 'The booster creates a new subaccount and sets it up.' }, { v: 'existing', l: 'Select subaccount', d: 'The booster sets up a subaccount you already have.' }] }] },
      { title: 'Configure Subaccount', fields: [
        { name: 'saName', label: 'Subaccount Name', req: true, show: v => v.scn === 'new', value: b.name.replace(/^(Get Started with|Get started with|Set up an Account for|Set up account for|Set Up Account for|Prepare an Account for|Set Up|Setting Up|Enable)\s+/i, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 30) },
        { name: 'prov', label: 'Provider', type: 'select', req: true, show: v => v.scn === 'new', options: providers(), value: providers()[0] },
        { name: 'region', label: 'Region', type: 'select', req: true, show: v => v.scn === 'new', options: v => REGIONS.filter(r => r.provider === v.prov).map(r => ({ v: r.code, l: r.label })) },
        { name: 'subdomain', label: 'Subdomain', req: true, show: v => v.scn === 'new', hint: 'Unique per region. Letters, digits and hyphens.', validate: (val, v) => !/^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(val || '') ? 'Use letters, digits and hyphens, no hyphen at the start or end' : S.subaccounts.some(s => s.region === v.region && s.subdomain === val) ? 'Already used in this region' : '' },
        { name: 'sa', label: 'Subaccount', type: 'select', req: true, show: v => v.scn === 'existing', options: S.subaccounts.map(s => ({ v: s.id, l: `${s.name} (${region(s.region).label})` })) },
        { name: 'org', label: 'Cloud Foundry Org Name', req: true, show: v => b.cf && (v.scn === 'new' || (v.sa && !SA(v.sa).cf)), value: v => '' },
        { name: 'space', label: 'Space Name', req: true, show: v => b.cf && (v.scn === 'new' || (v.sa && !spacesOf(v.sa).length)), value: 'dev' },
        { name: 'spacePick', label: 'Space', type: 'select', req: true, show: v => b.cf && v.scn === 'existing' && v.sa && spacesOf(v.sa).length, options: v => spacesOf(v.sa) }] },
      { title: 'Add Users', fields: [
        { name: 'idp', label: 'Identity Provider', type: 'select', placeholder: false, options: ['Default identity provider'], value: 'Default identity provider', hint: 'Users come from this identity provider. Add a trust configuration in the subaccount to use your own SAP Cloud Identity Services tenant.' },
        { name: 'admins', label: 'Administrators', type: 'textarea', rows: 2, value: () => S.me.email, hint: 'E-mail addresses, one per line or separated by commas. They get: ' + (b.admin.join(', ') || 'Subaccount Administrator'), validate: val => splitMails(val).some(m => !/.+@.+\..+/.test(m)) ? 'Enter valid e-mail addresses' : '' },
        { name: 'devs', label: 'Developers', type: 'textarea', rows: 2, show: () => b.dev.length || b.cf, hint: 'They get: ' + ([...b.dev, ...(b.cf ? ['Space Developer'] : [])].join(', ')), validate: val => splitMails(val).some(m => !/.+@.+\..+/.test(m)) ? 'Enter valid e-mail addresses' : '' }] },
      ...(b.extra ? [b.extra] : []),
      { title: 'Review', review: true }];
    form({ title: b.name, size: 'xl', submit: 'Finish', steps,
      onChange: (v, n) => {
        if (n === 'prov') v.region = '';
        if ((n === 'region' || n === 'saName') && v.region && v.saName) v.subdomain = `${slug(S.ga.subdomain.replace(/-ga$/, ''))}-${slug(v.saName)}`.slice(0, 50);
        if (b.cf && !v.org && (v.saName || v.sa)) v.org = `${slug(S.ga.name)}_${slug(v.scn === 'new' ? v.saName : (SA(v.sa) || {}).name)}`;
      },
      onSubmit: v => { setTimeout(() => runBooster(b, v), 0); } });
  }
  // the wizard of the SAP AI Core and SAP AI Launchpad boosters, as in SAP's tutorial screenshots: Select Scenario, Configure Subaccount, Review
  function sapBooster(b) {
    const o = b.sap; const spacesOf = id => (SA(id) && SA(id).cf ? SA(id).cf.spaces.map(s => s.name) : []);
    const orgOf = v => v.scn === 'existing' ? (v.sa ? ((SA(v.sa) || {}).cf || {}).org || `${slug(S.ga.name)}_${slug((SA(v.sa) || {}).name || '')}` : '') : (v.saName ? `${slug(S.ga.name)}_${slug(v.saName)}` : '');
    const entTable = v => `<div class="bs-ent"><table class="bs-etab"><thead><tr><th>Service</th><th>Plan</th><th>Required Quota</th></tr></thead><tbody><tr><td><b>${esc(o.svc)}</b><span class="req">*</span></td>
      <td><ui5-select name="aiPlan" class="bs-plan" accessible-name="Plan">${o.plans.map(pl => `<ui5-option value="${pl}" ${(v.aiPlan || o.plan) === pl ? 'selected' : ''}>${pl}</ui5-option>`).join('')}</ui5-select></td><td>1</td></tr></tbody></table>
      <div class="hint">The service plans that are required for running this project and their required quota. The required quota is deducted from the available quota for each service in your global account.</div></div>`;
    const steps = [
      { title: 'Select Scenario', html: `<h3 class="bs-h">Select Scenario</h3><p class="bs-sub"><b>Select subaccount mode for the booster.</b></p><ui5-message-strip design="Information" class="bs-strip">For creating a new subaccount, the logged-in user should be a <b>Global Administrator</b>.</ui5-message-strip>`,
        fields: [{ name: 'scn', label: 'Subaccount Mode', type: 'radio', req: true, value: 'existing', options: [{ v: 'new', l: 'Create Subaccount', d: 'This mode will help you to set up a new Cloud Foundry Subaccount and execute the relevant booster steps.' }, { v: 'existing', l: 'Select Subaccount', d: 'This mode will help you to select an existing Cloud Foundry Subaccount and execute the relevant booster steps.' }] }] },
      { title: 'Configure Subaccount', html: v => `<h3 class="bs-h">Configure Subaccount</h3><p class="bs-sub"><b>Configure your Cloud Foundry Subaccount and Space.</b></p>`,
        fields: [
          { name: 'ents', label: 'Entitlements', type: 'html', html: entTable },
          { name: 'saName', label: 'Subaccount Name', req: true, show: v => v.scn === 'new', value: o.svc.replace(/^SAP /, '').replace(/[^A-Za-z0-9 ]/g, '') },
          { name: 'region', label: 'Region', type: 'select', req: true, show: v => v.scn === 'new', options: REGIONS.map(r => ({ v: r.code, l: r.label })) },
          { name: 'subdomain', label: 'Subdomain', req: true, show: v => v.scn === 'new', hint: 'Unique per region. Letters, digits and hyphens.', validate: (val, v) => !/^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(val || '') ? 'Use letters, digits and hyphens, no hyphen at the start or end' : S.subaccounts.some(s => s.region === v.region && s.subdomain === val) ? 'Already used in this region' : '' },
          { name: 'sa', label: 'Subaccount', type: 'select', req: true, show: v => v.scn === 'existing', hint: 'Select the subaccount for this booster.', options: () => S.subaccounts.map(s => ({ v: s.id, l: s.name })) },
          { name: 'org', label: 'Org', type: 'readonly', req: true, value: orgOf, hint: 'View the organization name.' },
          { name: 'spacePick', label: 'Space', type: 'select', req: true, show: v => v.scn === 'existing' && v.sa && spacesOf(v.sa).length, hint: 'Create a new space or select an existing space.', options: v => spacesOf(v.sa) },
          { name: 'space', label: 'Space', req: true, show: v => !(v.scn === 'existing' && v.sa && spacesOf(v.sa).length), value: 'dev', hint: 'Create a new space or select an existing space.' }] },
      { title: 'Review', review: true }];
    form({ title: b.name, size: 'xl', submit: 'Finish', nextLabel: 'Next', steps, cls: 'bs-wiz', values: { aiPlan: o.plan },
      onChange: (v, n) => { if ((n === 'region' || n === 'saName') && v.region && v.saName) v.subdomain = `${slug(S.ga.subdomain.replace(/-ga$/, ''))}-${slug(v.saName)}`.slice(0, 50); if (n === 'sa') v.spacePick = spacesOf(v.sa)[0] || ''; v.org = orgOf(v); },
      onSubmit: v => { v.org = orgOf(v); v.admins = S.me.email; v.idp = 'Default identity provider'; setTimeout(() => runBooster(b, v), 0); } });
  }
  const splitMails = t => String(t || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  function runBooster(b, v) {
    const work = [];
    let sa = v.scn === 'existing' ? SA(v.sa) : null;
    if (!sa) work.push([`Create subaccount ${v.saName}`, () => { sa = C.newSa({ name: v.saName, desc: `Created by booster ${b.name}`, region: v.region, subdomain: v.subdomain, parent: '', prod: false, beta: false, labels: [] }); }]);
    const spaceName = () => v.spacePick || v.space;
    const comps = b.compsFor ? b.compsFor(v) : b.comps;
    comps.forEach(([t, p, k, q]) => work.push([`Assign entitlement ${svc(t).name} (${p})`, () => { if (!sa.ents.some(e => e.svc === t && e.plan === p && C.entKind(e) === k)) sa.ents.push({ svc: t, plan: p, kind: k, qty: k === 'subscription' ? null : (q || 1) }); else { const e = sa.ents.find(e => e.svc === t && e.plan === p); if (k !== 'subscription' && (e.qty || 0) < (q || 1)) e.qty = q || 1; } }]));
    if (b.cf) {
      work.push(['Enable Cloud Foundry environment', () => { if (!sa.cf) { sa.cf = { org: v.org, orgId: guid(), api: `https://api.cf.${sa.region}.hana.ondemand.com`, memory: 1024, spaces: [] }; if (!sa.ents.some(e => e.svc === 'cloudfoundry' && e.plan === 'standard')) sa.ents.push({ svc: 'cloudfoundry', plan: 'standard', kind: 'environment', qty: 1 }); } }]);
      work.push([`Create space ${v.spacePick || v.space}`, () => { if (!sa.cf.spaces.some(s => s.name === spaceName())) sa.cf.spaces.push({ name: spaceName(), apps: [], members: [{ email: S.me.email, roles: ['Space Manager', 'Space Developer'] }] }); }]);
    }
    comps.filter(c => c[2] === 'subscription').forEach(([t, p]) => work.push([`Subscribe to ${svc(t).name}`, () => { if (!sa.subs.some(x => x.svc === t)) { sa.subs.push({ svc: t, plan: p, status: 'Subscribed', created: now(), url: `https://${sa.subdomain}.${t}.cfapps.${sa.region}.hana.ondemand.com` }); C.addAppRcs(sa, t); } }]));
    comps.filter(c => c[2] === 'instance').forEach(([t, p]) => {
      const name = t === 'abap' ? `abap-${(v.sid || 'h01').toLowerCase()}` : t === 'aicore' ? 'default_aicore' : `${t}-instance`;
      work.push([`Create service instance ${name}`, () => { if (!sa.insts.some(i => i.svc === t && i.plan === p)) sa.insts.push({ id: guid(), name, svc: t, plan: p, env: b.cf ? 'Cloud Foundry' : 'Other', space: b.cf ? spaceName() : '', status: 'Created', created: now(), keys: [], bindings: [], params: t === 'abap' ? { sap_system_name: v.sid, admin_email: v.abapAdmin, size_of_runtime: +v.acu, size_of_persistence: +v.hcu } : undefined }); }]);
      work.push([`Create service key for ${name}`, () => { const i = sa.insts.find(x => x.svc === t && x.plan === p); if (i && !i.keys.length) i.keys.push({ name: `${name}-key`, created: now(), json: C.keyJson(t, sa, i) }); }]);
    });
    if (b.id === 'joule') work.push(['Create formation Integration with Joule', () => { const ias = S.ga.systems.find(s => s.type === 'SAP Cloud Identity Services'); syncSubSystems(); const mine = S.ga.systems.filter(s => s.derived && s.derived.startsWith(sa.id + ':')); S.ga.formations.push({ id: guid(), name: `Joule-${sa.name}`.slice(0, 40), type: 'Integration with Joule', sa: sa.id, systems: [ias && ias.id, ...mine.map(s => s.id)].filter(Boolean), status: 'Ready', created: now(), by: S.me.email }); }]);
    const admins = splitMails(v.admins); const devs = splitMails(v.devs);
    work.push(['Assign role collections to administrators', () => { [...b.admin].forEach(r => ensureRc(sa, r)); admins.forEach(m => ensureUser(sa, m, ['Subaccount Administrator', ...b.admin], v.idp)); }]);
    if (devs.length) work.push(['Assign role collections to developers', () => { b.dev.forEach(r => ensureRc(sa, r)); devs.forEach(m => { ensureUser(sa, m, b.dev, v.idp); if (b.cf) { const sp = sa.cf.spaces.find(s => s.name === spaceName()); if (sp && !sp.members) sp.members = []; if (sp && !sp.members.some(x => x.email === m)) sp.members.push({ email: m, roles: ['Space Developer'] }); } }); }]);
    if (b.cf) work.push(['Add administrators as Cloud Foundry org and space managers', () => { const sp = sa.cf.spaces.find(s => s.name === spaceName()); if (sp) { sp.members = sp.members || []; admins.forEach(m => { const x = sp.members.find(y => y.email === m); if (x) { ['Space Manager', 'Space Developer'].forEach(r => { if (!x.roles.includes(r)) x.roles.push(r); }); } else sp.members.push({ email: m, roles: ['Space Manager', 'Space Developer'] }); }); } }]);
    // progress dialog: each step turns from waiting to done, like the real booster progress
    const { d, close } = dialogShell(b.sap ? 'Progress' : `${b.name}: Progress`, b.sap ? 'md' : 'wide');
    let i = 0;
    const drawSap = () => {
      if (i < work.length) { d.innerHTML = `<div class="dlg-content bs-prog"><div class="bs-prow"><span>${esc(/instance|key/i.test(work[i][0]) ? 'Creating Service Instances' : /Subscribe/.test(work[i][0]) ? 'Creating Subscriptions' : /entitlement/i.test(work[i][0]) ? 'Assigning Entitlements' : /role/i.test(work[i][0]) ? 'Assigning Role Collections' : 'Configuring Subaccount')}</span><span class="bs-proc"><ui5-icon name="synchronize"></ui5-icon>PROCESSING</span></div></div>`; return; }
      d.setAttribute('header-text', 'Success'); d.innerHTML = `<div class="dlg-content bs-ok"><p><b>Booster executed successfully</b></p><p><b>Your subaccount is ready for ${esc(b.sap.ready)}.</b><br><ui5-link class="bs-nav">Navigate to Subaccount</ui5-link></p>
        <p><b>Follow the guide below to learn more about subaccounts in the cockpit</b><br><ui5-link href="https://help.sap.com/docs/btp/sap-business-technology-platform/subaccounts" target="_blank">Subaccounts in SAP BTP cockpit</ui5-link><br><b>Learn how to manage entitlements and quotas in SAP cockpit</b><br><ui5-link href="https://help.sap.com/docs/btp/sap-business-technology-platform/managing-entitlements-and-quotas-using-cockpit" target="_blank">Managing Entitlements and Quotas Using the Cockpit</ui5-link></p></div>
        <div slot="footer" class="dlg-foot">${btn('Close', close, 'ghost')}</div>`;
      $('.bs-nav', d).addEventListener('click', () => { close(); go(C.saH(sa)); });
    };
    const draw = () => { if (b.sap) { drawSap(); return; }
      d.innerHTML = `<div class="dlg-content"><ui5-progress-indicator value="${Math.round(i / work.length * 100)}" ${i === work.length ? 'value-state="Positive"' : ''}></ui5-progress-indicator>
        <ui5-list separators="Inner" style="margin-top:.75rem">${work.map(([t], n) => `<ui5-li icon="${n < i ? 'sys-enter-2' : n === i ? 'pending' : 'circle-task'}" additional-text="${n < i ? 'Done' : n === i ? 'Running' : 'Waiting'}" additional-text-state="${n < i ? 'Positive' : n === i ? 'Information' : 'None'}">${esc(t)}</ui5-li>`).join('')}</ui5-list>
        ${i === work.length ? `<ui5-message-strip design="Positive" hide-close-button style="margin-top:1rem">The booster finished. Subaccount <b>${esc(sa.name)}</b> is set up.</ui5-message-strip>` : ''}</div>
        <div slot="footer" class="dlg-foot">${i === work.length ? btn('Navigate to Subaccount', () => { close(); go(C.saH(sa)); }, 'primary') + btn('Close', close, 'ghost') : btn('Close', close, 'ghost', 'disabled')}</div>`;
    };
    const tick = () => { if (i >= work.length) { save(); C.notify(`Booster finished: ${b.name}`, `Subaccount ${sa.name} is set up.`, 'Low'); render(); draw(); if (window.PR) PR.emit('booster', { id: b.id, sa: sa.id }); return; } work[i][1](); i++; draw(); setTimeout(tick, 450); };
    draw(); setTimeout(tick, 450);
  }

  /* ======================= SYSTEM LANDSCAPE: SYSTEMS ======================= */
  const sysStatus = s => s.status ? badge(s.status, { Registered: 'ok', 'Error while Registering': 'err', Deregistering: 'warn', 'Error while Deregistering': 'err', Removing: 'warn', 'Error while Removing': 'err' }[s.status]) : '<span class="muted">-</span>';
  const sysMenu = s => [
    { label: 'Get Token', icon: 'key', fn: () => getToken(s), disabled: !(TOKEN_TYPES.includes(s.type) && !s.status && s.discovery === 'Manually-Added') },
    { label: 'Edit', icon: 'edit', fn: () => editSystem(s) },
    { label: 'Merge System', icon: 'combine', fn: () => mergeSystem(s), disabled: !(s.discovery !== 'Manually-Added' && !s.status) },
    { label: 'Deregister System', icon: 'disconnected', fn: () => deregister(s), disabled: s.status !== 'Registered' },
    { label: 'Remove System', icon: 'delete', fn: () => removeSystem(s), disabled: s.discovery !== 'Manually-Added' || s.status === 'Registered' || /ing$/.test(s.status) }];
  C.GA.systems = ctx => {
    ensure2();
    const id = ctx.parts[2]; if (id) { const s = SYS(id); return s ? systemDetail(s) : `<ui5-message-strip design="Critical" hide-close-button>That system is no longer in the list. <a href="${h('systems')}">Back to Systems</a></ui5-message-strip>`; }
    const q = U.sysQ.toLowerCase();
    const list = S.ga.systems.filter(s => (!q || (s.name + s.type + s.sysId).toLowerCase().includes(q)) && (!U.sysType || s.type === U.sysType) && (!U.sysDisc || (U.sysDisc === 'sub' ? /^Subaccount\//.test(s.discovery) : s.discovery === U.sysDisc)));
    const types = [...new Set(S.ga.systems.map(s => s.type))].sort();
    return head('Systems', btn('Add System', addSystem, 'primary')) +
      learn('The <b>Systems</b> page is your global account\'s list of SAP systems. Systems linked to your customer ID are <b>auto-discovered</b>; subscriptions such as SAP Build appear from their <b>subaccount</b>; others you <b>add</b> yourself. S/4HANA Cloud, SuccessFactors, Marketing Cloud and Customer Experience systems need a <b>registration token</b> that you paste into the system; until it is used the status is empty. Other types count as registered as soon as they are added.', 'docs') +
      `<div class="toolbar">${searchBox(U.sysQ, v => { U.sysQ = v; render(); }, 'Search by name, type or ID')}
        <ui5-select style="width:16rem" data-chg="${cb(el => { U.sysType = el.value; render(); })}"><ui5-option value="" ${!U.sysType ? 'selected' : ''}>All System Types</ui5-option>${types.map(t => `<ui5-option value="${esc(t)}" ${U.sysType === t ? 'selected' : ''}>${esc(t)}</ui5-option>`).join('')}</ui5-select>
        <ui5-select style="width:14rem" data-chg="${cb(el => { U.sysDisc = el.value; render(); })}">${[['', 'All Discovery Types'], ['Auto-Discovered', 'Auto-Discovered'], ['Manually-Added', 'Manually-Added'], ['sub', 'From Subaccounts']].map(([v, l]) => `<ui5-option value="${v}" ${U.sysDisc === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>
        <span class="grow"></span><span class="small muted">${plural(list.length, 'system')}</span></div>` +
      table([{ h: 'System', f: s => `<a href="${h('systems/' + s.id)}">${esc(s.name)}</a>` }, { h: 'Type', f: s => esc(s.type) }, { h: 'System ID', f: s => `<span class="mono small">${esc(String(s.sysId).slice(0, 18))}${String(s.sysId).length > 18 ? '…' : ''}</span>` },
        { h: 'Discovery', f: s => esc(s.discovery) }, { h: 'Formations', f: s => formationsOf(s.id).map(f => `<a href="${h('formations/' + f.id)}">${esc(f.name)}</a>`).join(', ') || '<span class="muted">-</span>' }, { h: 'Status', f: sysStatus },
        { h: 'Actions', w: '4rem', f: s => actBtn(sysMenu(s)) }], list, { empty: '<ui5-illustrated-message name="NoFilterResults" title-text="No systems" subtitle-text="Change the filters or choose Add System."></ui5-illustrated-message>' });
  };
  function systemDetail(s) {
    const fs = formationsOf(s.id);
    return crumbs([{ label: 'Systems', href: h('systems') }, { label: s.name }]) +
      head(esc(s.name), (TOKEN_TYPES.includes(s.type) && !s.status && s.discovery === 'Manually-Added' ? btn('Get Token', () => getToken(s), 'primary') : '') + btn('Edit', () => editSystem(s)) +
        (s.discovery !== 'Manually-Added' && !s.status ? btn('Merge System', () => mergeSystem(s)) : '') + (s.status === 'Registered' ? btn('Deregister System', () => deregister(s)) : '') +
        (s.discovery === 'Manually-Added' && s.status !== 'Registered' ? btn('Remove System', () => removeSystem(s), 'danger') : ''), esc(s.type)) +
      `<div class="card"><h3>General Information</h3>${kv([['System Name', esc(s.name)], ['System Type', esc(s.type)], ['System ID', `<span class="mono">${esc(s.sysId)}</span>`], ['Discovery', esc(s.discovery)], ['Status', s.status ? esc(s.status) : '-'],
        ['Base URL', s.url ? `<span class="mono">${esc(s.url)}</span>` : '-'], ...(s.ns ? [['System Namespace', `<span class="mono">${esc(s.ns)}</span>`]] : []), ['Description', esc(s.desc || '-')], ['Added On', fmtDate(s.created)]])}</div>` +
      (s.token ? `<div class="card"><h3>Registration Token</h3>${s.status === 'Registered' ? '<p class="small muted">The token was used; the system is registered.</p>' : `<p class="small">Created ${fmtDate(s.token.at)}, valid until ${fmtDate(s.token.until)}.</p><pre class="small" style="white-space:pre-wrap;word-break:break-all">${esc(s.token.value)}</pre>${btn('Copy', () => copy(s.token.value))}`}</div>` : '') +
      `<div class="card"><h3>Formations (${fs.length})</h3>${table([{ h: 'Formation', f: f => `<a href="${h('formations/' + f.id)}">${esc(f.name)}</a>` }, { h: 'Formation Type', f: f => esc(f.type) }, { h: 'Status', f: f => badge(f.status) }], fs, { empty: 'This system is not in any formation.' })}</div>`;
  }
  function addSystem() {
    form({ title: 'Add System', size: 'wide', submit: 'Add',
      steps: [{ title: 'Add System', fields: [
        { name: 'type', label: 'Type', type: 'select', req: true, options: SYS_TYPES },
        { name: 'name', label: 'System Name', req: true, hint: 'Only printable ASCII characters. Tip: put the type in the name, e.g. mysystem-s4hc, so you can tell systems apart in formations.', validate: v => /^[\x20-\x7E]+$/.test(v) ? (S.ga.systems.some(s => s.name.toLowerCase() === v.toLowerCase()) ? 'A system with this name already exists' : '') : 'Use only printable ASCII characters' },
        { name: 'sysId', label: 'System ID', type: 'readonly', show: v => v.type === 'SAP BTP Application', value: () => guid() },
        { name: 'ns', label: 'System Namespace', req: true, show: v => v.type === 'SAP BTP Application', placeholder: 'e.g. sap.acme.leaveapp', hint: 'A unique technical identifier that covers vendor, system and authority namespaces, to avoid ID and name conflicts.', validate: v => /^[a-z][a-z0-9]*(\.[a-z0-9]+)+$/.test(v) ? '' : 'Use dot-separated lowercase parts, e.g. sap.acme.leaveapp' },
        { name: 'url', label: 'Base URL', type: 'url', show: v => v.type && v.type !== 'SAP BTP Application', placeholder: 'https://', validate: v => !v || /^https:\/\//.test(v) ? '' : 'The URL must start with https://' },
        { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'tokNote', type: 'html', show: v => TOKEN_TYPES.includes(v.type), html: '<ui5-message-strip design="Information" hide-close-button>After you add it, choose <b>Get Token</b> and paste the token in the system to finish the registration.</ui5-message-strip>' }] }],
      onSubmit: v => {
        const s = { id: guid(), name: v.name, type: v.type, sysId: v.sysId || guid(), url: v.url, ns: v.ns || '', desc: v.desc, discovery: 'Manually-Added', status: '', created: now(), token: null };
        S.ga.systems.push(s); commit(`System ${s.name} added`);
        if (TOKEN_TYPES.includes(s.type)) setTimeout(() => getToken(s), 50);
      } });
  }
  function getToken(s) {
    if (!s.token || s.status) s.token = { value: btoa(JSON.stringify({ sys: s.sysId, ga: S.ga.id, n: uid() })).replace(/=+$/, '') + '.' + uid() + uid(), at: now(), until: addDays(now(), 7) };
    save();
    const where = { 'SAP S/4HANA Cloud': 'the Maintain Extensions on SAP BTP app of your SAP S/4HANA Cloud tenant', 'SAP SuccessFactors': 'Extension Center in SAP SuccessFactors (Add Integration with SAP BTP)', 'SAP Marketing Cloud': 'the Maintain Extensions on SAP BTP app of SAP Marketing Cloud' }[s.type] || 'the administration of the system';
    const { d, close } = dialogShell('Get Token', 'wide');
    d.innerHTML = `<div class="dlg-content"><p style="margin-top:0">Copy the registration token for <b>${esc(s.name)}</b> and paste it in ${esc(where)}.</p>
      <ui5-textarea readonly rows="4" value="${esc(s.token.value)}" class="mono"></ui5-textarea><div class="hint">Valid until ${fmtDate(s.token.until)}. The system gets the status Registered when the token has been used.</div></div>
      <div slot="footer" class="dlg-foot">${btn('Copy', () => copy(s.token.value), 'primary')}${btn('Close', close, 'ghost')}</div>`;
    // in this dummy the other system "uses" the token a few seconds after you copy it
    const sysId = s.id;
    later(6000, () => { const x = SYS(sysId); if (x && !x.status) { x.status = 'Registered'; C.notify(`System ${x.name} registered`, `The registration token was used. You can include ${x.name} in formations now.`, 'Low'); } });
  }
  function editSystem(s) {
    form({ title: 'Edit System', submit: 'Save', fields: [{ name: 'name', label: 'System Name', req: true, value: s.name }, { name: 'url', label: 'Base URL', type: 'url', value: s.url }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: s.desc },
      { name: 't', label: 'Type', type: 'readonly', value: s.type }], onSubmit: v => { Object.assign(s, { name: v.name, url: v.url, desc: v.desc }); commit('System saved'); } });
  }
  function mergeSystem(s) {
    const targets = S.ga.systems.filter(x => x !== s && x.type === s.type && x.status === 'Registered');
    form({ title: 'Merge System', submit: 'Merge', intro: `Merge the auto-discovered system <b>${esc(s.name)}</b> into a registered system of the same type. Its own properties are added to the target and the duplicate is removed from the list.`,
      fields: [{ name: 't', label: 'Target System', type: 'select', req: true, options: targets.map(x => ({ v: x.id, l: `${x.name} (${x.discovery})` })), hint: targets.length ? '' : `There is no registered ${s.type} system yet. Add and register one first.` }],
      onSubmit: v => { const t = SYS(v.t); t.url = t.url || s.url; t.desc = t.desc || s.desc; t.mergedFrom = (t.mergedFrom || []).concat(s.sysId); S.ga.formations.forEach(f => { if (f.systems.includes(s.id)) { f.systems = f.systems.filter(x => x !== s.id); if (!f.systems.includes(t.id)) f.systems.push(t.id); } }); S.ga.systems = S.ga.systems.filter(x => x !== s); commit(`${s.name} merged into ${t.name}`); if (location.hash.includes(s.id)) go(h('systems/' + t.id)); } });
  }
  function deregister(s) {
    const fs = formationsOf(s.id);
    if (fs.length) return infoDlg('Deregister System', `<ui5-message-strip design="Critical" hide-close-button>Exclude <b>${esc(s.name)}</b> from its formations first: ${fs.map(f => esc(f.name)).join(', ')}.</ui5-message-strip>`);
    confirmDlg('Deregister System', `Deregister <b>${esc(s.name)}</b>? The connection between the system and the global account is disabled. ${s.discovery === 'Manually-Added' ? 'You can remove it from the list afterwards.' : ''}`, () => {
      s.status = 'Deregistering'; commit(`Deregistering ${s.name}…`); later(2500, () => { s.status = ''; s.token = null; });
    }, 'Deregister', true);
  }
  function removeSystem(s) {
    if (formationsOf(s.id).length) return infoDlg('Remove System', '<ui5-message-strip design="Critical" hide-close-button>Exclude the system from all formations first.</ui5-message-strip>');
    confirmDlg('Remove System', `Remove <b>${esc(s.name)}</b> from the system landscape list?`, () => { s.status = 'Removing'; commit(`Removing ${s.name}…`); later(2000, () => { S.ga.systems = S.ga.systems.filter(x => x !== s); if (location.hash.includes(s.id)) go(h('systems')); }); }, 'Remove', true);
  }

  /* ======================= FORMATIONS ======================= */
  const FT = [
    { n: 'Integration with Joule', g: 'Services', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Build Work Zone', 'SAP Cloud Identity Services', 'SAP Build Process Automation', 'SAP Ariba', 'SAP Concur', 'SAP Signavio', 'Microsoft 365 Copilot for Joule', 'SAP Analytics Cloud'], needsSub: 'joule' },
    { n: 'Eventing Between SAP Cloud Systems', g: 'Services', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Cloud for Customer', 'SAP Ariba', 'SAP BTP Application'] },
    { n: 'Master Data Integration', g: 'Services', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Master Data Governance', 'SAP Cloud for Customer'] },
    { n: 'Side-by-Side Extensibility with Kyma', g: 'Extensibility', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Cloud for Customer', 'SAP Commerce Cloud', 'SAP Marketing Cloud', 'SAP Field Service Management'], needs: 'kyma' },
    { n: 'Integration with SAP Build', g: 'Extensibility', types: ['SAP Build Process Automation', 'SAP Build Apps', 'SAP S/4HANA Cloud'] },
    { n: 'Integration Suite', g: 'Extensibility', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Ariba', 'SAP BTP Application'] },
    { n: 'Business Application Studio', g: 'Extensibility', types: ['SAP S/4HANA Cloud', 'SAP S/4HANA (on premise)'] },
    { n: 'SAP Start', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Build Work Zone'] },
    { n: 'SAP Task Center', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors', 'SAP Build Process Automation', 'SAP Ariba', 'SAP Concur', 'SAP Fieldglass'] },
    { n: 'SAP Ariba Buying', g: 'Business Scenarios', types: ['SAP Ariba', 'SAP S/4HANA Cloud'] },
    { n: 'Ariba Central Invoice Management', g: 'Business Scenarios', types: ['SAP Ariba', 'SAP S/4HANA Cloud'] },
    { n: 'Data Ingestion for Industry Cloud', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP BTP Application'] },
    { n: 'Subscription Billing', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP Commerce Cloud', 'SAP Cloud for Customer'] },
    { n: 'Collaboration Manager', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP SuccessFactors'] },
    { n: 'Advanced Financial Closing', g: 'Business Scenarios', types: ['SAP S/4HANA Cloud', 'SAP S/4HANA (on premise)'] }];
  const ftOf = n => FT.find(f => f.n === n) || { n, types: SYS_TYPES };
  const includable = (f, s) => ftOf(f.type || f).types.includes(s.type) && !(TOKEN_TYPES.includes(s.type) && s.discovery === 'Manually-Added' && s.status !== 'Registered');
  C.GA.formations = ctx => {
    ensure2();
    const id = ctx.parts[2]; if (id) { const f = FORM(id); return f ? formationDetail(f) : `<ui5-message-strip design="Critical" hide-close-button>That formation no longer exists. <a href="${h('formations')}">Back to Formations</a></ui5-message-strip>`; }
    const list = S.ga.formations;
    return head('Formations', btn('Create Formation', createFormation, 'primary')) +
      learn('A <b>formation</b> is a logical group of systems plus one subaccount for an integration scenario, for example <b>Integration with Joule</b>. When you include a system, SAP BTP sets up the connection between them automatically; the status goes from <b>Synchronizing</b> to <b>Ready</b>.', 'docs') +
      table([{ h: 'Name', f: f => `<a href="${h('formations/' + f.id)}">${esc(f.name)}</a>` }, { h: 'Formation Type', f: f => esc(f.type) }, { h: 'Subaccount', f: f => esc((SA(f.sa) || {}).name || '-') },
        { h: 'Systems', f: f => f.systems.map(x => SYS(x)).filter(Boolean).map(x => `<ui5-tag design="Set2" color-scheme="10" hide-state-icon>${esc(x.name)}</ui5-tag>`).join(' ') || '<span class="muted">No systems</span>' },
        { h: 'Status', f: f => badge(f.status, f.status === 'Error' ? 'err' : undefined) }, { h: 'Actions', w: '4rem', f: f => actBtn(fMenu(f)) }], list, { empty: '<ui5-illustrated-message name="NoEntries" title-text="No formations yet" subtitle-text="Choose Create Formation."></ui5-illustrated-message>', onRow: f => go(h('formations/' + f.id)) });
  };
  const fMenu = f => [{ label: 'Include System', icon: 'add', fn: () => includeSystems(f) }, { label: 'Resynchronize', icon: 'refresh', fn: () => resync(f), disabled: f.status !== 'Error' }, { label: 'Reset and Resynchronize', icon: 'synchronize', fn: () => resync(f, true) }, null, { label: 'Delete', icon: 'delete', fn: () => deleteFormation(f) }];
  function formationDetail(f) {
    const sys = f.systems.map(SYS).filter(Boolean);
    return crumbs([{ label: 'Formations', href: h('formations') }, { label: f.name }]) +
      head(esc(f.name), btn('Include System', () => includeSystems(f), 'primary') + btn('Reset and Resynchronize', () => resync(f, true)) + btn('Delete', () => deleteFormation(f), 'danger'), esc(f.type)) +
      `<div class="card"><h3>General Information</h3>${kv([['Name', esc(f.name)], ['Formation Type', esc(f.type)], ['Subaccount', (SA(f.sa) ? `<a href="${C.saH(SA(f.sa))}">${esc(SA(f.sa).name)}</a>` : '-')], ['Status', badge(f.status)], ['Created On', fmtDate(f.created)], ['Created By', esc(f.by || '')]])}</div>` +
      `<div class="card"><h3>Included Systems (${sys.length})</h3>${table([{ h: 'System', f: s => `<a href="${h('systems/' + s.id)}">${esc(s.name)}</a>` }, { h: 'Type', f: s => esc(s.type) }, { h: 'Discovery', f: s => esc(s.discovery) }, { h: 'Status', f: () => badge(f.status === 'Synchronizing' ? 'Synchronizing' : 'Ready', f.status === 'Synchronizing' ? 'warn' : 'ok') },
        { h: '', w: '8rem', f: s => btn('Exclude', () => confirmDlg('Exclude System', `Exclude <b>${esc(s.name)}</b> from formation <b>${esc(f.name)}</b>? The integration between them is removed.`, () => { f.systems = f.systems.filter(x => x !== s.id); sync(f); commit(`${s.name} excluded`); }, 'Exclude', true), 'ghost') }], sys, { empty: 'No systems are included yet. Choose Include System.' })}</div>`;
  }
  const sync = f => { f.status = 'Synchronizing'; later(2500, () => { f.status = 'Ready'; }); };
  function resync(f, reset) { if (reset) confirmDlg('Reset and Resynchronize', `Reset all configuration of formation <b>${esc(f.name)}</b> and synchronize it again from the beginning?`, () => { sync(f); commit('Resynchronizing…'); }, 'Reset and Resynchronize'); else { sync(f); commit('Resynchronizing…'); } }
  function deleteFormation(f) {
    if (f.systems.length) return infoDlg('Delete Formation', `<ui5-message-strip design="Critical" hide-close-button>Exclude all systems from <b>${esc(f.name)}</b> first. It still has ${plural(f.systems.length, 'system')}.</ui5-message-strip>`);
    confirmDlg('Delete Formation', `Delete formation <b>${esc(f.name)}</b>?`, () => { S.ga.formations = S.ga.formations.filter(x => x !== f); commit('Formation deleted'); if (location.hash.includes(f.id)) go(h('formations')); }, 'Delete', true);
  }
  function createFormation() {
    const groups = ['Business Scenarios', 'Services', 'Extensibility'];
    form({ title: 'Create Formation', size: 'wide', submit: 'Create', steps: [
      { title: 'Basic Information', fields: [
        { name: 'name', label: 'Name', req: true, validate: v => S.ga.formations.some(f => f.name.toLowerCase() === v.toLowerCase()) ? 'A formation with this name already exists' : '' },
        { name: 'type', label: 'Formation Type', type: 'select', req: true, options: groups.flatMap(g => FT.filter(f => f.g === g).map(f => ({ v: f.n, l: `${f.n}  ·  ${g}` }))) },
        { name: 'sa', label: 'Subaccount', type: 'select', req: true, options: S.subaccounts.map(s => ({ v: s.id, l: `${s.name} (${region(s.region).label})` })) },
        { name: 'warn', type: 'html', html: v => {
          const t = ftOf(v.type); const sa = SA(v.sa); if (!t || !sa) return '';
          if (t.needs === 'kyma' && !sa.kyma) return '<ui5-message-strip design="Critical" hide-close-button>The subaccount is missing a required Kyma environment instance. You must create it later.</ui5-message-strip>';
          if (t.needsSub && !sa.subs.some(x => x.svc === t.needsSub)) return `<ui5-message-strip design="Critical" hide-close-button>The subaccount has no ${esc(svc(t.needsSub).name)} subscription. Subscribe to it so the formation can be used.</ui5-message-strip>`;
          return ''; } }] },
      { title: 'Include Systems', fields: [{ name: 'systems', label: 'Systems', type: 'checks', options: v => S.ga.systems.filter(s => includable(v.type, s)).map(s => ({ v: s.id, l: s.name, d: `${s.type} · ${s.discovery}` })),
        hint: 'Only systems whose type fits the formation type are listed. S/4HANA Cloud, SuccessFactors, Marketing Cloud and Customer Experience systems must be registered first. You can also include systems later.' }] },
      { title: 'Review', review: true }],
    onSubmit: v => { const f = { id: guid(), name: v.name, type: v.type, sa: v.sa, systems: v.systems || [], status: 'Ready', created: now(), by: S.me.email }; S.ga.formations.push(f); if (f.systems.length) sync(f); commit(`Formation ${f.name} created`); } });
  }
  function includeSystems(f) {
    const opts = S.ga.systems.filter(s => !f.systems.includes(s.id) && includable(f, s));
    form({ title: 'Include System', submit: 'Include', fields: [{ name: 'sys', label: 'Systems', type: 'checks', req: true, options: opts.map(s => ({ v: s.id, l: s.name, d: `${s.type} · ${s.discovery}` })), hint: opts.length ? `Only systems that fit ${f.type} are listed.` : `No more systems of a type that fits ${f.type}. Add or register one first.` }],
      onSubmit: v => { f.systems.push(...v.sys); sync(f); commit(`${plural(v.sys.length, 'system')} included`); } });
  }

  /* ======================= CONSENT REQUESTS ======================= */
  C.GA.consent = () => {
    ensure2();
    const mine = S.ga.consent.filter(c => c.dir === 'out'); const inc = S.ga.consent.filter(c => c.dir === 'in' && (U.cSub === 'sys' ? c.kind === 'system' : c.kind === 'type'));
    const sysName = c => c.kind === 'type' ? `System type ${esc(c.ns)}` : c.sys ? esc((SYS(c.sys) || {}).name || c.sysLabel || '-') : c.url ? `<span class="mono small">${esc(c.url)}</span>` : `${esc(c.sysIdent)} <span class="muted small">(${esc(c.ns)})</span>`;
    const body = U.cTab === 'mine'
      ? table([{ h: 'Requested For', f: sysName }, { h: 'Consent Type', f: c => c.kind === 'type' ? 'System Type' : 'System' }, { h: 'Requested From', f: c => esc(c.to || '-') }, { h: 'Status', f: c => badge(c.status, { Pending: 'warn', Approved: 'ok', Rejected: 'err' }[c.status]) }, { h: 'Requested On', f: c => fmtDate(c.at) },
        { h: '', w: '7rem', f: c => c.status === 'Pending' ? btn('Withdraw', () => { S.ga.consent = S.ga.consent.filter(x => x !== c); commit('Consent request withdrawn'); }, 'ghost') : '' }], mine, { empty: 'You have not requested consent yet.' })
      : seg(['For Systems', 'For System Types'], U.cSub === 'sys' ? 'For Systems' : 'For System Types', t => { U.cSub = t === 'For Systems' ? 'sys' : 'type'; render(); }) + '<div style="height:.75rem"></div>' +
        table([{ h: U.cSub === 'sys' ? 'System' : 'System Type', f: sysName }, { h: 'Requested By', f: c => esc(c.from) }, { h: 'Reason', f: c => esc(c.reason || '') }, { h: 'Status', f: c => badge(c.status, { Pending: 'warn', Approved: 'ok', Rejected: 'err' }[c.status]) }, { h: 'Requested On', f: c => fmtDate(c.at) },
          { h: 'Actions', w: '12rem', f: c => c.status === 'Pending' ? btn('Approve', () => { c.status = 'Approved'; c.decided = now(); commit('Consent approved'); }, 'ok') + ' ' + btn('Reject', () => confirmDlg('Reject Consent Request', `Reject the request from <b>${esc(c.from)}</b>?`, () => { c.status = 'Rejected'; c.decided = now(); commit('Consent rejected'); }, 'Reject', true), 'danger') : `<span class="small muted">${esc(c.status)} ${c.decided ? fmtDate(c.decided) : ''}</span>` }], inc, { empty: 'No incoming consent requests.' });
    return head('Consent Requests', btn('Request Consent', requestConsent, 'primary')) +
      learn('Some scenarios need a system or system type that belongs to <b>another</b> global account. You <b>request consent</b> from the owner; they <b>approve or reject</b> it under Incoming Consent Requests. Only approved systems can be used in your formations.', 'docs') +
      tabsCb([{ id: 'mine', label: `My Consent Requests (${mine.length})` }, { id: 'in', label: `Incoming Consent Requests (${S.ga.consent.filter(c => c.dir === 'in' && c.status === 'Pending').length})` }], U.cTab, t => { U.cTab = t; render(); }) + body;
  };
  function requestConsent() {
    form({ title: 'Request Consent', size: 'wide', submit: 'Request', fields: [
      { name: 'kind', label: 'Request Consent For', type: 'radio', req: true, value: 'system', options: [{ v: 'system', l: 'System' }, { v: 'type', l: 'System Type' }] },
      { name: 'by', label: 'Identify the System By', type: 'radio', value: 'url', show: v => v.kind === 'system', options: [{ v: 'url', l: 'System URL' }, { v: 'id', l: 'System ID and Namespace' }] },
      { name: 'url', label: 'System URL', req: true, show: v => v.kind === 'system' && v.by === 'url', placeholder: 'https://my000000.s4hana.cloud.sap', validate: v => /^https:\/\//.test(v) ? '' : 'Enter a URL that starts with https://' },
      { name: 'sysIdent', label: 'System ID', req: true, show: v => v.kind === 'system' && v.by === 'id' },
      { name: 'ns', label: 'Namespace', req: true, show: v => v.kind === 'type' || v.by === 'id', placeholder: 'e.g. sap.s4' },
      { name: 'to', label: 'Global Account of the Owner', req: true, placeholder: 'Display name or subdomain of the other global account' },
      { name: 'reason', label: 'Reason', type: 'textarea', rows: 2 }],
    onSubmit: v => { S.ga.consent.push({ id: guid(), dir: 'out', kind: v.kind, url: v.kind === 'system' && v.by === 'url' ? v.url : '', sysIdent: v.sysIdent, ns: v.ns, to: v.to, reason: v.reason, status: 'Pending', at: now() }); U.cTab = 'mine'; commit('Consent requested'); } });
  }
  Object.assign(C, { startBooster, BOOSTERS2, addSystem, getToken, createFormation, syncSubSystems, SYS_TYPES, FT });
})();
