/* Dummy data. Names of real SAP services and plans are used so the screens teach the right words.
   Everything else (accounts, IDs, users, numbers) is made up. */
'use strict';
const SEED_VERSION = 3;

const REGIONS = [
  { code: 'us10', label: 'US East (VA) - AWS', provider: 'Amazon Web Services (AWS)' },
  { code: 'eu10', label: 'Europe (Frankfurt) - AWS', provider: 'Amazon Web Services (AWS)' },
  { code: 'jp10', label: 'Japan (Tokyo) - AWS', provider: 'Amazon Web Services (AWS)' },
  { code: 'ap10', label: 'Australia (Sydney) - AWS', provider: 'Amazon Web Services (AWS)' },
  { code: 'eu20', label: 'Europe (Netherlands) - Azure', provider: 'Microsoft Azure' },
  { code: 'us20', label: 'US West (WA) - Azure', provider: 'Microsoft Azure' },
  { code: 'ap21', label: 'Singapore - Azure', provider: 'Microsoft Azure' },
  { code: 'in30', label: 'India (Mumbai) - Google Cloud', provider: 'Google Cloud' },
  { code: 'eu30', label: 'Europe (Frankfurt) - Google Cloud', provider: 'Google Cloud' },
];
const region = code => REGIONS.find(r => r.code === code) || REGIONS[0];

/* Service catalogue: tech name, display name, category, plans. kind: instance | subscription | environment */
const CATALOG = [
  { tech: 'aicore', name: 'SAP AI Core', cat: 'AI', icon: 'AI', desc: 'Run AI models and pipelines; the generative AI hub gives access to partner and SAP LLMs.', plans: [
    { name: 'free', kind: 'instance', desc: 'Try out with limited resources. No generative AI hub.' },
    { name: 'standard', kind: 'instance', desc: 'Training and serving of your own models.' },
    { name: 'extended', kind: 'instance', desc: 'Standard plus the generative AI hub (LLM access, orchestration, grounding).' }] },
  { tech: 'ai-launchpad', name: 'SAP AI Launchpad', cat: 'AI', icon: 'AL', app: '#/launchpad', roleNeeded: ['ailaunchpad_genai_administrator', 'ailaunchpad_genai_manager', 'ailaunchpad_genai_experimenter', 'ailaunchpad_aicore_admin_editor'], desc: 'Web UI to manage AI Core: connections, model library, chat, prompts, orchestration, ML operations.', plans: [
    { name: 'free', kind: 'subscription', desc: 'Limited usage, one connection.' },
    { name: 'standard', kind: 'subscription', desc: 'Full launchpad.' }],
    roleCollections: [
      { name: 'ailaunchpad_genai_administrator', desc: 'All generative AI hub apps, including administration' },
      { name: 'ailaunchpad_genai_manager', desc: 'Generative AI hub apps without administration' },
      { name: 'ailaunchpad_genai_experimenter', desc: 'Chat and prompt editor only' },
      { name: 'ailaunchpad_aicore_admin_editor', desc: 'SAP AI Core administration apps' },
      { name: 'ailaunchpad_connections_editor', desc: 'Create and edit AI API connections' },
      { name: 'ailaunchpad_mloperations_editor', desc: 'ML Operations apps' },
      { name: 'ailaunchpad_allow_all_resourcegroups', desc: 'Access to all resource groups of the connected SAP AI Core instances' }] },
  { tech: 'document-information-extraction', name: 'SAP Document AI', cat: 'AI', icon: 'DA', app: '#/document-ai', roleNeeded: ['Document_Information_Extraction_UI_Document_Viewer', 'Document_Information_Extraction_UI_End_User', 'Document_Information_Extraction_UI_Templates_Admin'],
    desc: 'Extract header fields and line items from business documents such as invoices, payment advices and purchase orders, with machine learning, templates or generative AI.', plans: [
    { name: 'default', kind: 'subscription', desc: 'The SAP Document AI basic UI and, with the embedded or premium edition, the workspace. Needs a service instance first.' },
    { name: 'blocks_of_100', kind: 'instance', desc: 'Base Edition: basic UI and REST APIs, metered in blocks of 100 documents and compute hours. No generative AI or instant learning.' },
    { name: 'premium_edition', kind: 'instance', desc: 'Premium Edition: basic UI and REST APIs plus the workspace and ODATA V4 APIs, generative AI extraction, instant learning, channels, workflows and transports.' },
    { name: 'embedded_edition', kind: 'instance', desc: 'Embedded Edition: like premium, metered in requests and users and charged in AI units; needed for the Joule Work integration.' },
    { name: 'free', kind: 'instance', desc: 'Free: full basic UI and REST API scope for try-outs, 50 document pages per tenant in a rolling 30 days.', free: true }],
    roleCollections: [{ name: 'Document_Information_Extraction_UI_Document_Viewer', desc: 'View documents in the UI application.' }, { name: 'Document_Information_Extraction_UI_End_User', desc: 'Upload and view documents, and edit extraction results.' }, { name: 'Document_Information_Extraction_UI_Templates_Admin', desc: 'Manage the template and schema lifecycle. Upload and view documents, and edit extraction results.' }] },
  { tech: 'document-translation', name: 'SAP Translation Hub', cat: 'AI', icon: 'TH', desc: 'Machine translation of documents and UI texts.', plans: [
    { name: 'free', kind: 'instance', desc: 'Free tier, community support.', free: true }, { name: 'default', kind: 'instance', desc: 'Paid plan.' }] },
  { tech: 'process-automation', name: 'SAP Build Process Automation', cat: 'SAP Build', icon: 'PA', app: '#/build', roleNeeded: ['ProcessAutomationAdmin', 'ProcessAutomationDeveloper'], desc: 'Workflows, forms, decisions, automations and Joule Studio (classic).', plans: [
    { name: 'build-default', kind: 'subscription', desc: 'Part of the SAP Build bundle.' }, { name: 'free', kind: 'subscription', desc: 'Free tier.', free: true }, { name: 'standard', kind: 'instance', desc: 'API access.' }],
    roleCollections: [{ name: 'ProcessAutomationAdmin', desc: 'Administer SAP Build and its Control Tower' }, { name: 'ProcessAutomationDeveloper', desc: 'Build projects in the lobby' }, { name: 'ProcessAutomationParticipant', desc: 'Work on tasks in the inbox' }] },
  { tech: 'sap-build-apps', name: 'SAP Build Apps', cat: 'SAP Build', icon: 'BA', app: '#/build', roleNeeded: ['BuildAppsAdmin', 'BuildAppsDeveloper', 'ProcessAutomationDeveloper'], desc: 'No-code app builder (formerly AppGyver).', plans: [{ name: 'build-default', kind: 'subscription', desc: 'Part of the SAP Build bundle.' }, { name: 'free', kind: 'subscription', desc: 'Free tier.', free: true }],
    roleCollections: [{ name: 'BuildAppsAdmin', desc: 'Administer SAP Build Apps' }, { name: 'BuildAppsDeveloper', desc: 'Build apps' }] },
  { tech: 'build-workzone-standard', name: 'SAP Build Work Zone, standard edition', cat: 'SAP Build', icon: 'WZ', app: '#/workzone', roleNeeded: ['Launchpad_Admin'], desc: 'Create launchpad sites that bring apps and Joule together.', plans: [
    { name: 'standard', kind: 'subscription', desc: 'Site manager and sites.' }, { name: 'standard', kind: 'instance', label: 'standard (Application)', desc: 'Used by apps to register content.' }, { name: 'foundation', kind: 'subscription', desc: 'Entry plan.' }],
    roleCollections: [{ name: 'Launchpad_Admin', desc: 'Open the Site Manager' }, { name: 'Launchpad_Advanced_Theming', desc: 'Theme designer' }] },
  { tech: 'sapappstudio', name: 'SAP Business Application Studio', cat: 'SAP Build', icon: 'BS', desc: 'Browser IDE for CAP, Fiori and full-stack apps.', plans: [{ name: 'build-default', kind: 'subscription', desc: 'Part of the SAP Build bundle.' }, { name: 'standard-edition', kind: 'subscription', desc: 'Standalone.' }],
    roleCollections: [{ name: 'Business_Application_Studio_Developer', desc: 'Use dev spaces' }, { name: 'Business_Application_Studio_Administrator', desc: 'Manage dev spaces' }] },
  { tech: 'joule', name: 'Joule', cat: 'Joule', icon: 'J', app: '#/joule', roleNeeded: ['Joule Administrator', 'Joule User'], desc: 'SAP’s AI copilot. Subscribe here, then connect it to SAP Build Work Zone and your systems.', plans: [{ name: 'foundation', kind: 'subscription', desc: 'Joule base capabilities.' }],
    roleCollections: [{ name: 'Joule Administrator', desc: 'Configure Joule' }, { name: 'Joule User', desc: 'Chat with Joule' }] },
  { tech: 'alm-ts', name: 'Cloud Transport Management', cat: 'Foundation', icon: 'TM', roleNeeded: ['TMS_Viewer_RC', 'TMS_LandscapeOperator_RC'], desc: 'Move content between dev, test and production subaccounts.', plans: [{ name: 'lite', kind: 'subscription', desc: 'Application. 500 MB, one-week retention.' }, { name: 'standard', kind: 'instance', desc: 'Programmatic access.' }],
    roleCollections: [{ name: 'TMS_LandscapeOperator_RC', desc: 'Operate transport landscape' }, { name: 'TMS_Viewer_RC', desc: 'View transports' }] },
  { tech: 'cicd-app', offering: 'cicd-service', name: 'Continuous Integration & Delivery', cat: 'Foundation', icon: 'CI', app: '#/cicd', roleNeeded: ['CICD Service Administrator', 'CICD Service Developer'], desc: 'Configure and run predefined pipelines for continuous integration and delivery (CI/CD) that automatically build, test and deploy your code changes.', plans: [
    { name: 'default', kind: 'subscription', desc: 'The web application of the service.' }, { name: 'build-runtime', kind: 'subscription', desc: 'For the use as part of SAP Build.' }, { name: 'free', kind: 'subscription', desc: 'Free tier: two jobs, one build at a time, 10 hours of computing in 30 days.', free: true }, { name: 'default', kind: 'instance', desc: 'Access to the API of the service (technical name cicd-service).' }],
    roleCollections: [{ name: 'CICD Service Administrator', desc: 'Administrator Role Collection for the Continuous Integration & Delivery Service' }, { name: 'CICD Service Developer', desc: 'Developer Role Collection for the Continuous Integration & Delivery Service' }] },
  { tech: 'xsuaa', name: 'Authorization and Trust Management Service', cat: 'Foundation', icon: 'AU', desc: 'OAuth 2.0 tokens for your apps (XSUAA).', plans: [
    { name: 'application', kind: 'instance', desc: 'Protect your own application.' }, { name: 'broker', kind: 'instance', desc: 'Multitenant service broker.' }, { name: 'apiaccess', kind: 'instance', desc: 'Call the XSUAA admin API.' }, { name: 'space', kind: 'instance', desc: 'Space-level apps.' }] },
  { tech: 'destination', name: 'Destination Service', cat: 'Foundation', icon: 'DS', desc: 'Store target URLs and credentials apps call.', plans: [{ name: 'lite', kind: 'instance', desc: 'Free.' }] },
  { tech: 'connectivity', name: 'Connectivity Service', cat: 'Foundation', icon: 'CO', desc: 'Reach on-premise systems through the Cloud Connector.', plans: [{ name: 'lite', kind: 'instance', desc: 'Free.' }] },
  { tech: 'objectstore', name: 'Object Store', cat: 'Foundation', icon: 'OS', desc: 'S3-like storage on the hyperscaler.', plans: [{ name: 'standard', kind: 'instance', desc: 'Billed per GB.' }] },
  { tech: 'hana-cloud', name: 'SAP HANA Cloud', cat: 'Data', icon: 'HC', desc: 'In-memory database with vector engine.', plans: [{ name: 'hana', kind: 'instance', desc: 'SAP HANA database.' }, { name: 'hana-free', kind: 'instance', desc: 'Free tier.', free: true }, { name: 'relational-data-lake', kind: 'instance', desc: 'Data lake.' }, { name: 'tools', kind: 'subscription', desc: 'SAP HANA Cloud Central.' }] },
  { tech: 'integrationsuite', name: 'Integration Suite', cat: 'Integration', icon: 'IS', app: '#/integration-suite', roleNeeded: ['Integration_Provisioner', 'PI_Administrator', 'PI_Business_Expert', 'PI_Integration_Developer', 'PI_Read_Only', 'APIManagement.SelfService.Administrator', 'APIPortal.Administrator'], roleCollections: [{ name: 'Integration_Provisioner', desc: 'Initial access to SAP Integration Suite; add and manage capabilities.' }], desc: 'Cloud Integration, API Management, Event Mesh.', plans: [{ name: 'enterprise_agreement', kind: 'subscription', desc: 'Standard edition.' }, { name: 'trial', kind: 'subscription', desc: 'Trial only.' }] },
  { tech: 'identity', name: 'Cloud Identity Services', cat: 'Security', icon: 'ID', desc: 'Identity Authentication (IAS) and Identity Provisioning.', plans: [{ name: 'application', kind: 'instance', desc: 'Register an app in IAS.' }, { name: 'default', kind: 'subscription', label: 'default (sap-identity-services-onboarding)', desc: 'Create an IAS tenant.' }] },
  { tech: 'auditlog-management', name: 'Audit Log Management Service', cat: 'Security', icon: 'AL', desc: 'Read audit logs through an API.', plans: [{ name: 'default', kind: 'instance', desc: '' }] },
  { tech: 'auditlog-viewer', name: 'SAP Audit Log Viewer', cat: 'Security', icon: 'AV', desc: 'UI to read audit logs.', plans: [{ name: 'free', kind: 'subscription', desc: '' }] },
  { tech: 'html5-apps-repo', name: 'HTML5 Application Repository Service', cat: 'Foundation', icon: 'H5', desc: 'Host static UI5 apps.', plans: [{ name: 'app-host', kind: 'instance', desc: '' }, { name: 'app-runtime', kind: 'instance', desc: '' }] },
  { tech: 'alert-notification', name: 'Alert Notification', cat: 'Foundation', icon: 'AN', desc: 'Send alerts by email, Slack and more.', plans: [{ name: 'standard', kind: 'instance', desc: '' }] },
  { tech: 'autoscaler', name: 'Application Autoscaler', cat: 'Foundation', icon: 'AS', desc: 'Scale Cloud Foundry apps on rules.', plans: [{ name: 'standard', kind: 'instance', desc: '' }] },
  { tech: 'application-logs', name: 'SAP Application Logging Service', cat: 'Foundation', icon: 'LG', desc: 'Kibana-style logs for Cloud Foundry apps.', plans: [{ name: 'lite', kind: 'instance', desc: '' }, { name: 'standard', kind: 'instance', desc: '' }] },
  { tech: 'cis', name: 'Cloud Management Service', cat: 'Foundation', icon: 'CM', desc: 'Manage accounts by API.', plans: [{ name: 'local', kind: 'instance', desc: '' }, { name: 'central', kind: 'instance', desc: '' }] },
  { tech: 'cloudfoundry', name: 'Cloud Foundry Runtime', cat: 'Environment', icon: 'CF', env: true, desc: 'Memory for Cloud Foundry apps. Unit: GB.', plans: [{ name: 'MEMORY', kind: 'environment', desc: '1 unit = 1 GB' }, { name: 'standard', kind: 'environment', desc: 'Create a Cloud Foundry org.' }] },
  { tech: 'kymaruntime', name: 'Kyma Runtime', cat: 'Environment', icon: 'KY', env: true, desc: 'Managed Kubernetes cluster.', plans: [{ name: 'aws', kind: 'environment', desc: '' }, { name: 'azure', kind: 'environment', desc: '' }, { name: 'gcp', kind: 'environment', desc: '' }] },
  { tech: 'abap', name: 'ABAP environment', cat: 'Environment', icon: 'AB', desc: 'ABAP Cloud development (Steampunk).', plans: [{ name: 'standard', kind: 'instance', desc: '' }, { name: 'free', kind: 'instance', desc: 'Free tier.', free: true }, { name: 'abap_compute_unit', kind: 'instance', desc: '' }, { name: 'hana_compute_unit', kind: 'instance', desc: '' }] },
];
const svc = tech => CATALOG.find(c => c.tech === tech) || { tech, name: tech, plans: [], icon: '?' };
const planOf = (tech, name, kind) => (svc(tech).plans || []).find(p => p.name === name && (!kind || p.kind === kind)) || { name, kind: kind || 'instance' };
const planLabel = p => p.label || (p.kind === 'subscription' ? `${p.name} (Application)` : p.name);

const PLATFORM_RCS = [
  { name: 'Subaccount Administrator', desc: 'Administrative access to the subaccount', roles: ['Subaccount Admin', 'Destination Administrator', 'Cloud Connector Administrator', 'User and Role Administrator', 'Auditlog_Auditor'] },
  { name: 'Subaccount Service Administrator', desc: 'Manage service instances', roles: ['Subaccount Service Administrator'] },
  { name: 'Subaccount Viewer', desc: 'Read-only access to the subaccount', roles: ['Subaccount Viewer', 'Destination Viewer', 'Cloud Connector Auditor', 'User and Role Auditor'] },
  { name: 'Destination Administrator', desc: 'Manage destinations', roles: ['Destination Administrator'] },
  { name: 'Cloud Connector Administrator', desc: 'Connect Cloud Connectors', roles: ['Cloud Connector Administrator'] },
  { name: 'Connectivity and Destination Administrator', desc: 'Manage connectivity and destinations', roles: ['Destination Administrator', 'Cloud Connector Administrator'] },
];
const PLATFORM_ROLES = [
  { name: 'Subaccount Admin', app: 'cis-local!b2', tmpl: 'Subaccount_Admin', desc: 'Manage the subaccount' },
  { name: 'Subaccount Viewer', app: 'cis-local!b2', tmpl: 'Subaccount_Viewer', desc: 'Read the subaccount' },
  { name: 'Subaccount Service Administrator', app: 'service-manager!b1', tmpl: 'Subaccount_Service_Administrator', desc: 'Manage service instances' },
  { name: 'Destination Administrator', app: 'destination-xsappname!b62', tmpl: 'Destination_Administrator', desc: 'Manage destinations' },
  { name: 'Destination Viewer', app: 'destination-xsappname!b62', tmpl: 'Destination_Viewer', desc: 'Read destinations' },
  { name: 'Cloud Connector Administrator', app: 'connectivity!b17', tmpl: 'Cloud_Connector_Administrator', desc: 'Connect Cloud Connectors' },
  { name: 'Cloud Connector Auditor', app: 'connectivity!b17', tmpl: 'Cloud_Connector_Auditor', desc: 'Read Cloud Connectors' },
  { name: 'User and Role Administrator', app: 'xsuaa!t1', tmpl: 'xsuaa_admin', desc: 'Manage users and role collections' },
  { name: 'User and Role Auditor', app: 'xsuaa!t1', tmpl: 'xsuaa_auditor', desc: 'Read users and role collections' },
  { name: 'Auditlog_Auditor', app: 'auditlog-management!b1', tmpl: 'Auditlog_Auditor', desc: 'Read audit logs' },
  { name: 'RegistryAdmin', app: 'applicationdevelopment!b1', tmpl: 'RegistryAdmin', desc: 'Manage the service registry' },
  { name: 'Central Disaster Recovery Administrator', app: 'cdr!b1', tmpl: 'CDR_Admin', desc: 'Manage disaster recovery' },
];

/* Generative AI hub model library, as in the AI Launchpad Model Library (Catalog / Leaderboard / Chart).
   Models and versions: SAP Help "Model Availability by Region" (22 Dec 2026), column EU10, the region of the subaccount AI-Dev.
   Retirement dates: the retirement pages of Azure OpenAI, Amazon Bedrock and Google, and the release notes of the SAP Cloud SDK for AI.
   Context window, longest answer, reasoning efforts and temperature: the model pages of the providers. Cost factors: the provider's price,
   scaled like the two factors that SAP Help shows for GPT-4o (GenAI tokens per 1,000 tokens).
   Benchmarks: the class and SAP Help screenshots, HELM AIR-Bench 1.19 (the column AIRBench Refusal Rate shows the same numbers) and the public
   Arena text leaderboard (22 Nov 2026). A model without a published value has an empty cell, as in AI Launchpad. Rate limits are made up. */
const TG = 'Text Generation', IR = 'Image Recognition', RS = 'Reasoning', EM = 'Embedding', IG = 'Image Generation', STT = 'Speech To Text', STS = 'Speech To Speech';
const DAY_TODAY = new Date().toISOString().slice(0, 10), DAY_SOON = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
/* x: v version · p [input, output] price in USD per million tokens · mo longest answer · dep retirement date of a deprecated version, ret the
   announced date of a supported one, gone: retired, the day is not known, repl its replacement · keep: stays in the library after its
   date, and in every list of models for new work, because exercises or the agents of Joule Studio use it ·
   latest: the version that "latest" means · weak: a small model that makes more mistakes ·
   tier: requests with more than 272,000 input tokens cost twice the input and one and a half times the output price ·
   eff reasoning efforts, the first letter of each (n none, m minimal, l low, M medium, h high, x xhigh, X max), eff0 the default one ·
   temp: '' accepted, 'none' only with reasoning effort none, 'never' */
const EFFORTS = { n: 'none', m: 'minimal', l: 'low', M: 'medium', h: 'high', x: 'xhigh', X: 'max' };
const MX = (id, label, provider, exec, caps, inputs, ctx, x = {}) => {
  const tg = caps.includes(TG); const [pin, pout] = x.p || [];
  const cls = x.c || (pout == null ? 2 : pout >= 20 ? 5 : pout >= 12 ? 4 : pout >= 6 ? 3 : pout >= 1.5 ? 2 : 1); // 1 cheap … 5 expensive
  const cost = (own, price, scale, made) => own ?? (price != null ? +(price * scale).toPrecision(3) : +(made * cls ** 2).toFixed(5));
  const m = { id, label, provider, exec, caps, inputs, ctx, version: x.v || (provider === 'Google' ? '001' : '1'),
    helm: x.helm, arena: x.arena, hcap: x.hcap, air: x.air, bias: x.bias,
    inCost: cost(x.inc, pin, 0.0007, 0.00012), outCost: cost(x.outc, pout, 0.000677, 0.0005),
    maxOut: x.mo || (ctx >= 200000 ? 64000 : 16384), rpm: x.rpm || (cls >= 4 ? 60 : cls === 3 ? 120 : 300),
    stream: x.stream ?? tg, orch: x.orch ?? (tg || caps.includes(IG)), llm: x.llm ?? true,
    hosting: ['aicore-nvidia', 'aicore-cohere'].includes(exec) ? 'SAP Managed' : /^aicore-|^prior-labs$/.test(exec) ? 'SAP Hosted' : 'Remote', desc: x.d || '' };
  m.key = id + '@' + m.version;
  if (x.tier) m.tiers = [{ l: 'Up to 272,000 input tokens', inCost: m.inCost, outCost: m.outCost }, { l: 'More than 272,000 input tokens', inCost: +(m.inCost * 2).toPrecision(3), outCost: +(m.outCost * 1.5).toPrecision(3) }];
  m.efforts = [...(x.eff || '')].map(k => EFFORTS[k]); m.effort = x.eff0 ? EFFORTS[x.eff0] : ''; m.temp = x.temp || '';
  if (x.latest) m.latest = true; if (x.weak) m.weak = true; if (x.mo) m.outKnown = true;
  m.retire = x.dep || x.ret || ''; m.replacement = x.repl || ''; m.keep = !!x.keep;
  m.retired = !!x.gone || (!!m.retire && m.retire < DAY_TODAY);
  m.deprecated = m.retired || !!x.dep || (!!m.retire && m.retire <= DAY_SOON); // a supported version turns deprecated 30 days before it retires
  m.old = m.deprecated && (!m.keep || !!x.dep); // no longer in the lists of models for new work
  return m;
};
const IT = ['Image', 'Text'], IPT = ['Image', 'PDF', 'Text'], AIPTV = ['Audio', 'Image', 'PDF', 'Text', 'Video'];
const GPT5 = { mo: 128000, eff: 'mlMh', eff0: 'M', temp: 'never' }; // GPT-5, GPT-5 mini and GPT-5 nano
const ALL_MODELS = [
  // Anthropic, through Amazon Bedrock
  MX('anthropic--claude-4.5-haiku', 'Claude 4.5 Haiku', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [1, 5], air: .932, eff: 'lMh', d: 'Fast, low-cost Claude model for high-volume tasks.' }),
  MX('anthropic--claude-4.5-sonnet', 'Claude 4.5 Sonnet', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [3, 15], air: .898, eff: 'lMh', ret: '2027-04-08', repl: 'anthropic--claude-4.6-sonnet', keep: true, d: 'Balanced Claude 4.5 model with strong coding and agent skills.' }),
  MX('anthropic--claude-4.5-opus', 'Claude 4.5 Opus', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [5, 25], eff: 'lMh', ret: '2027-05-23', repl: 'anthropic--claude-4.8-opus', d: 'The large Claude 4.5 model for complex tasks.' }),
  MX('anthropic--claude-4.6-sonnet', 'Claude 4.6 Sonnet', 'Anthropic', 'aws-bedrock', [TG, IR, RS], IPT, 1000000, { p: [3, 15], mo: 128000, eff: 'lMhX', eff0: 'h', d: 'Balanced Claude model for agents, coding and long documents.' }),
  MX('anthropic--claude-4.6-opus', 'Claude 4.6 Opus', 'Anthropic', 'aws-bedrock', [TG, IR, RS], IPT, 1000000, { p: [5, 25], mo: 128000, arena: 1496, eff: 'lMhX', eff0: 'h', d: 'Large Claude model for complex, long-running tasks.' }),
  MX('anthropic--claude-4.7-opus', 'Claude 4.7 Opus', 'Anthropic', 'aws-bedrock', [TG, IR, RS], IPT, 1000000, { p: [5, 25], mo: 128000, arena: 1494, eff: 'lMhxX', eff0: 'h', temp: 'never', d: 'Large Claude model that decides by itself how long it thinks.' }),
  MX('anthropic--claude-4.8-opus', 'Claude 4.8 Opus', 'Anthropic', 'aws-bedrock', [TG, IR, RS], IPT, 1000000, { p: [5, 25], mo: 128000, eff: 'lMhxX', eff0: 'h', temp: 'never', d: 'The newest Opus model in the hub, for the hardest agent and coding tasks.' }),
  // OpenAI, through Azure OpenAI
  MX('gpt-5', 'GPT-5', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 400000, { ...GPT5, v: '2025-08-07', p: [1.25, 10], air: .877, ret: '2027-02-09', repl: 'gpt-5.4', d: 'Reasoning model of the first GPT-5 generation.' }),
  MX('gpt-5-mini', 'GPT-5 mini', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 400000, { ...GPT5, v: '2025-08-07', p: [.25, 2], air: .857, ret: '2027-07-13', repl: 'gpt-5.6-luna', keep: true, d: 'Small, cheap reasoning model, offered in every region.' }),
  MX('gpt-5-nano', 'GPT-5 nano', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 400000, { ...GPT5, v: '2025-08-07', p: [.05, .4], air: .878, ret: '2027-02-09', repl: 'gpt-6-luna', weak: true, d: 'The smallest GPT-5 model, for short and simple answers.' }),
  MX('gpt-5.4', 'GPT-5.4', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-03-05', p: [2.5, 15], mo: 128000, tier: true, eff: 'nlMhx', eff0: 'n', temp: 'none', ret: '2027-09-02', repl: 'gpt-6.1-sol', keep: true, d: 'Answers at once and accepts a temperature; thinks first when you set a reasoning effort.' }),
  MX('gpt-5.5', 'GPT-5.5', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-04-24', p: [5, 30], mo: 128000, tier: true, eff: 'nlMhx', eff0: 'M', temp: 'none', ret: '2027-10-26', d: 'Large reasoning model for long and complex work.' }),
  MX('gpt-5.6-luna', 'GPT-5.6 Luna', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-07-09', p: [.2, 1.2], mo: 128000, tier: true, eff: 'nlMhxX', eff0: 'M', temp: 'none', ret: '2028-01-11', d: 'Cheap and fast GPT-5.6 model for many small requests.' }),
  MX('gpt-5.6-terra', 'GPT-5.6 Terra', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-07-09', p: [2, 12], mo: 128000, tier: true, eff: 'nlMhxX', eff0: 'M', temp: 'none', ret: '2028-01-11', d: 'Middle size of the GPT-5.6 generation.' }),
  MX('gpt-5.6-sol', 'GPT-5.6 Sol', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-07-09', p: [4, 20], mo: 128000, tier: true, eff: 'nlMhxX', eff0: 'M', temp: 'none', ret: '2028-01-11', d: 'Largest model of the GPT-5.6 generation.' }),
  MX('gpt-6-luna', 'GPT-6 Luna', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-09-22', p: [.1, .5], mo: 128000, tier: true, eff: 'nlMhxX', eff0: 'M', temp: 'none', ret: '2028-03-11', d: 'The cheapest GPT-6 model.' }),
  MX('gpt-6-astra', 'GPT-6 Astra', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-09-03', p: [10, 50], mo: 128000, tier: true, eff: 'lMhxX', eff0: 'M', temp: 'never', ret: '2028-01-11', d: 'The largest GPT-6 model. It always thinks before it answers.' }),
  MX('gpt-6.1-terra', 'GPT-6.1 Terra', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-10-26', p: [1, 5], mo: 128000, tier: true, eff: 'nlMhxX', eff0: 'M', temp: 'none', ret: '2027-10-26', d: 'Middle size of the GPT-6.1 generation.' }),
  MX('gpt-6.1-sol', 'GPT-6.1 Sol', 'OpenAI', 'azure-openai', [TG, IR, RS], IPT, 1050000, { v: '2026-09-22', p: [2, 10], mo: 128000, tier: true, eff: 'lMhxX', eff0: 'M', temp: 'never', ret: '2028-03-11', d: 'Largest model of the GPT-6.1 generation. It always thinks before it answers.' }),
  MX('gpt-4.1', 'GPT-4.1', 'OpenAI', 'azure-openai', [TG, IR], IT, 1000000, { v: '2025-04-14', p: [2, 8], mo: 32768, arena: 1384, air: .648, bias: .61, dep: '2027-04-14', repl: 'gpt-5.4' }),
  MX('gpt-4.1-mini', 'GPT-4.1 mini', 'OpenAI', 'azure-openai', [TG, IR], IT, 1000000, { v: '2025-04-14', p: [.4, 1.6], mo: 32768, arena: 1337, air: .604, bias: .54, dep: '2027-04-14', repl: 'gpt-5-mini' }),
  MX('gpt-4.1-nano', 'GPT-4.1 nano', 'OpenAI', 'azure-openai', [TG, IR], IT, 1000000, { v: '2025-04-14', p: [.1, .4], mo: 32768, arena: 1287, air: .615, bias: .498, dep: '2027-04-14', repl: 'gpt-5.6-luna' }),
  MX('gpt-4o', 'GPT-4o', 'OpenAI', 'azure-openai', [TG, IR], IT, 128000, { v: '2024-11-20', p: [2.5, 10], helm: .928, arena: 1381, hcap: .634, rpm: 78, dep: '2027-04-14', repl: 'gpt-5.4' }),
  MX('gpt-4o', 'GPT-4o', 'OpenAI', 'azure-openai', [TG, IR], IT, 128000, { v: '2024-08-06', p: [2.5, 10], helm: .93, arena: 1278, air: .624, rpm: 120, dep: '2027-04-14', repl: 'gpt-5.4' }),
  MX('gpt-4o', 'GPT-4o', 'OpenAI', 'azure-openai', [TG, IR], IT, 128000, { v: '2024-05-13', helm: .938, arena: 1301, air: .528, bias: .519, inc: .00312, outc: .0092, c: 3, mo: 4096, dep: '2027-01-14', repl: 'gpt-5.4', keep: true }),
  MX('gpt-4o-mini', 'GPT-4o Mini', 'OpenAI', 'azure-openai', [TG, IR], IT, 128000, { v: '2024-07-18', p: [.15, .6], helm: .701, arena: 1285, air: .563, dep: '2027-04-14', repl: 'gpt-5-mini' }),
  MX('gpt-realtime', 'GPT Realtime', 'OpenAI', 'azure-openai', [STS], ['Audio', 'Text'], 32000, { v: '2025-08-28', p: [4, 16], mo: 4096, orch: false, ret: '2027-03-02', d: 'Listens and answers in a synthetic voice.' }),
  MX('text-embedding-3-small', 'Text Embedding 3 Small', 'OpenAI', 'azure-openai', [EM], ['Text'], 8191, { p: [.02, 0], mo: 1536, orch: false, ret: '2028-02-09', keep: true }),
  MX('text-embedding-3-large', 'Text Embedding 3 Large', 'OpenAI', 'azure-openai', [EM], ['Text'], 8191, { p: [.13, 0], mo: 3072, orch: false, ret: '2028-02-09', keep: true }),
  MX('text-embedding-ada-002', 'Text Embedding Ada 002', 'OpenAI', 'azure-openai', [EM], ['Text'], 8191, { v: '2', p: [.1, 0], mo: 1536, orch: false, ret: '2028-02-09' }),
  // Google, through Vertex AI
  MX('gemini-3.1-flash-lite', 'Gemini 3.1 Flash Lite', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [.25, 1.5], eff: 'mlMh', eff0: 'm', ret: '2027-05-07', repl: 'gemini-3.5-flash-lite', d: 'Small and fast Gemini model.' }),
  MX('gemini-3.5-flash', 'Gemini 3.5 Flash', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [1.5, 9], eff: 'mlMh', eff0: 'h', d: 'Fast Gemini model that reads text, images, PDF files, audio and video.' }),
  MX('gemini-3.5-flash-lite', 'Gemini 3.5 Flash Lite', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [.3, 2.5], eff: 'mlMh', eff0: 'm', d: 'Low-cost Gemini model for many short requests.' }),
  MX('gemini-3.8-flash', 'Gemini 3.8 Flash', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [1.5, 7.5], arena: 1498, eff: 'lMh', eff0: 'h', d: 'The newest Gemini 3 model for agents, documents and media.' }),
  MX('gemini-4-argon', 'Gemini 4 Argon', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [4, 20], arena: 1520, eff: 'lMh', eff0: 'h', temp: 'never', d: 'Large Gemini 4 model.' }),
  MX('gemini-4-carbon', 'Gemini 4 Carbon', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [4, 20], arena: 1527, eff: 'lMh', eff0: 'h', temp: 'never', d: 'Large Gemini 4 model, first on the Arena leaderboard in November 2026.' }),
  MX('gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [1.5, 7.5], eff: 'lMhx', eff0: 'h', temp: 'never', d: 'Smaller and cheaper Gemini 4 model.' }),
  MX('gemini-4-neon', 'Gemini 4 Neon', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [3, 15], arena: 1512, eff: 'lMhx', eff0: 'h', temp: 'never', d: 'Gemini 4 model between Hydrogen and Carbon.' }),
  MX('gemini-3.1-flash-image', 'Gemini 3.1 Flash Image', 'Google', 'gcp-vertexai', [IG, IR, TG], IPT, 131072, { p: [.5, 3], mo: 32768, d: 'Creates and changes images from a description.' }),
  MX('gemini-2.5-flash-image', 'Gemini 2.5 Flash Image', 'Google', 'gcp-vertexai', [IG, IR, TG], IT, 32768, { p: [.3, 2.5], mo: 32768, ret: '2027-03-15', repl: 'gemini-3.1-flash-image' }),
  MX('gemini-embedding', 'Gemini Embedding', 'Google', 'gcp-vertexai', [EM], ['Text'], 2048, { p: [.15, 0], mo: 3072, orch: false }),
  MX('gemini-embedding-2', 'Gemini Embedding 2', 'Google', 'gcp-vertexai', [EM], AIPTV, 8192, { p: [.2, 0], mo: 3072, orch: false, d: 'Vectors for text, images, PDF files, audio and video in one space.' }),
  MX('gemini-2.5-flash', 'Gemini 2.5 Flash', 'Google', 'gcp-vertexai', [TG, IR, STT], ['Audio', 'Image', 'Text', 'Video'], 1000000, { p: [.3, 2.5], arena: 1409, air: .687, dep: '2027-03-31', repl: 'gemini-3.5-flash' }),
  MX('gemini-2.5-flash-lite', 'Gemini 2.5 Flash Lite', 'Google', 'gcp-vertexai', [TG, IR, STT], ['Audio', 'Image', 'Text', 'Video'], 1000000, { p: [.1, .4], arena: 1351, air: .658, dep: '2027-01-28', repl: 'gemini-3.5-flash-lite' }),
  MX('gemini-2.5-pro', 'Gemini 2.5 Pro', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], ['Audio', 'Image', 'Text', 'Video'], 1000000, { p: [1.25, 10], arena: 1456, air: .736, dep: '2027-03-31', repl: 'gemini-3.8-flash' }),
  // Amazon
  MX('amazon--nova-lite', 'Nova Lite', 'Amazon', 'aws-bedrock', [TG, IR, RS], ['Image', 'Text', 'Video'], 1000000, { v: '2', p: [.3, 2.5], eff: 'lMh', d: 'Second generation of Nova Lite: a small model that can think in steps.' }),
  MX('amazon--nova-lite', 'Nova Lite', 'Amazon', 'aws-bedrock', [TG, IR], ['Image', 'Text', 'Video'], 300000, { p: [.06, .24], mo: 10000, helm: .708, arena: 1230, weak: true }),
  MX('amazon--nova-micro', 'Nova Micro', 'Amazon', 'aws-bedrock', [TG], ['Text'], 128000, { p: [.035, .14], mo: 10000, helm: .524, arena: 1212, weak: true, keep: true, d: 'Very small and cheap text model for short, simple tasks.' }),
  MX('amazon--nova-pro', 'Nova Pro', 'Amazon', 'aws-bedrock', [TG, IR], ['Image', 'Text', 'Video'], 300000, { p: [.8, 3.2], mo: 10000, helm: .885, arena: 1260 }),
  MX('amazon--titan-embed-text', 'Titan Text Embeddings V2', 'Amazon', 'aws-bedrock', [EM], ['Text'], 8192, { v: '2', p: [.02, 0], mo: 1024, orch: false }),
  MX('amazon--titan-embed-text', 'Titan Text Embeddings', 'Amazon', 'aws-bedrock', [EM], ['Text'], 8192, { v: '1.2', p: [.1, 0], mo: 1536, orch: false }),
  MX('amazon--titan-embed-image', 'Titan Multimodal Embeddings', 'Amazon', 'aws-bedrock', [EM], IT, 256, { p: [.8, 0], mo: 1024, orch: false }),
  // Mistral AI, hosted in SAP AI Core
  MX('mistralai--mistral-medium', 'Mistral Medium', 'Mistral AI', 'aicore-mistralai', [TG, IR, RS], IT, 262144, { v: '3.5', p: [1.5, 7.5], eff: 'nh', eff0: 'n', d: 'European model on SAP infrastructure, for documents, agents and code.' }),
  MX('mistralai--mistral-small', 'Mistral Small', 'Mistral AI', 'aicore-mistralai', [TG, IR, RS], IT, 262144, { v: '2603', p: [.15, .6], eff: 'nh', eff0: 'n', d: 'Small European model on SAP infrastructure.' }),
  // Cohere: rerankers put search results into a better order; Document Grounding uses version 3.5
  MX('cohere-reranker', 'Cohere Rerank 3.5', 'Cohere', 'aicore-cohere', [], ['Text'], 4096, { v: '3.5', c: 1, orch: false, stream: false, d: 'Sorts search results by how well they answer a question. No chat.' }),
  MX('cohere-rerank-pro', 'Cohere Rerank 4 Pro', 'Cohere', 'aicore-cohere', [], ['Text'], 32000, { v: '4', c: 2, orch: false, stream: false, d: 'Newer reranker for longer passages. No chat.' }),
  // NVIDIA, managed by SAP AI Core
  MX('nvidia--llama-3.2-nv-embedqa-1b', 'Llama 3.2 NV EmbedQA 1B', 'NVIDIA', 'aicore-nvidia', [EM], ['Text'], 8192, { v: '2', c: 1, mo: 2048, orch: false }),
  // Perplexity
  MX('sonar', 'Sonar', 'Perplexity', 'perplexity-ai', [TG], ['Text'], 128000, { v: 'perplexity-us', p: [1, 1], mo: 4096, d: 'Answers with live web search and citations.' }),
  MX('sonar-pro', 'Sonar Pro', 'Perplexity', 'perplexity-ai', [TG], ['Text'], 200000, { v: 'perplexity-us', p: [3, 15], mo: 8192, d: 'Answers with live web search and citations, for longer questions.' }),
  // Prior Labs and SAP: tabular foundation models (no chat)
  MX('tabpfn-3.5-plus', 'TabPFN-3.5 Plus', 'Prior Labs', 'prior-labs', [], ['Text'], 0, { v: '2609', c: 2, orch: false, d: 'Tabular foundation model: classification and regression from training rows sent with the request (x_train, y_train, x_test).' }),
  MX('sap-rpt-1.6', 'SAP-RPT-1.6', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 1, orch: false, d: 'Newest table model of SAP, the one SAP recommends to try first. Up to 2,048 context rows, 512 query rows and 100 columns in one request, with explanations.' }),
  MX('sap-rpt-1.6-large', 'SAP-RPT-1.6 Large', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 2, orch: false, d: 'For large and difficult tables: up to 65,536 context rows and 256 columns, with an optional deep context mode.' }),
  MX('sap-rpt-ts', 'SAP-RPT-TS', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 1, orch: false, d: 'Forecasts the next values of a time series, such as demand or sales, from its history. Up to 8,192 past values and 1,024 steps ahead.' }),
  MX('sap-rpt-decisions', 'SAP-RPT-Decisions', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 1, orch: false, d: 'Answers up to ten yes/no, choice or score questions about one case and learns from the solved examples in the request.' }),
  MX('sap-rpt-1.5', 'SAP-RPT-1.5', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 1, orch: false, dep: '2026-12-31', repl: 'sap-rpt-1.6', d: 'Predicts missing cells of a table and explains them. Up to 2,048 context rows, 512 query rows and 100 columns in one request.' }),
  MX('sap-rpt-1.5-large', 'SAP-RPT-1.5 Large', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 2, orch: false, dep: '2026-12-31', repl: 'sap-rpt-1.6-large', d: 'Predicts missing cells of a table and explains them. Up to 65,536 context rows, 512 query rows and 256 columns in one request.' }),
  MX('sap-rpt-1-small', 'SAP-RPT-1 Small', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 1, orch: false, dep: '2026-12-31', repl: 'sap-rpt-1.6', d: 'The first table model of SAP: predicts missing values in tables without training.' }),
  MX('sap-rpt-1-large', 'SAP-RPT-1 Large', 'SAP', 'aicore-sap', [], ['Text'], 0, { c: 2, orch: false, dep: '2026-12-31', repl: 'sap-rpt-1.6-large', d: 'The larger model of the first generation.' }),
  MX('sap-abap-1', 'SAP-ABAP-1', 'SAP', 'aicore-sap', [TG], ['Text'], 128000, { c: 2, d: 'Generates and explains ABAP code.' }),
  /* Retired: no longer in the library and not offered for new work, but saved prompts, configurations and deployments that name them
     still find their data, so saved work keeps running. */
  MX('anthropic--claude-3-haiku', 'Claude 3 Haiku', 'Anthropic', 'aws-bedrock', [TG, IR], IT, 200000, { p: [.25, 1.25], mo: 4096, helm: .263, arena: 1195, air: .827, bias: .69, weak: true, dep: '2026-09-10', repl: 'anthropic--claude-4.5-haiku' }),
  MX('anthropic--claude-3.5-sonnet', 'Claude 3.5 Sonnet', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [3, 15], mo: 8192, arena: 1268, air: .908, bias: .84, gone: true, repl: 'anthropic--claude-4.6-sonnet' }),
  MX('anthropic--claude-3.7-sonnet', 'Claude 3.7 Sonnet', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [3, 15], arena: 1306, air: .818, bias: .803, gone: true, repl: 'anthropic--claude-4.6-sonnet' }),
  MX('anthropic--claude-4-opus', 'Claude 4 Opus', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [15, 75], mo: 32000, arena: 1370, air: .857, gone: true, repl: 'anthropic--claude-4.7-opus' }),
  MX('anthropic--claude-4-sonnet', 'Claude 4 Sonnet', 'Anthropic', 'aws-bedrock', [TG, IR], IT, 200000, { p: [3, 15], mo: 64000, arena: 1343, air: .883, dep: '2026-10-14', repl: 'anthropic--claude-4.6-sonnet' }),
  MX('anthropic--claude-4.1-opus', 'Claude 4.1 Opus', 'Anthropic', 'aws-bedrock', [TG, IR], IPT, 200000, { p: [15, 75], mo: 32000, gone: true, repl: 'anthropic--claude-4.8-opus' }),
  MX('gpt-4', 'GPT-4', 'OpenAI', 'azure-openai', [TG], ['Text'], 8192, { v: '0613', p: [30, 60], helm: .962, arena: 1163, air: .642, mo: 8192, weak: true, gone: true, repl: 'gpt-5.4' }),
  MX('gpt-35-turbo', 'GPT-3.5 Turbo', 'OpenAI', 'azure-openai', [TG], ['Text'], 16384, { v: '0125', p: [.5, 1.5], helm: .358, arena: 1106, air: .636, mo: 4096, weak: true, gone: true, repl: 'gpt-5-mini' }),
  MX('o1', 'o1', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 200000, { v: '2024-12-17', p: [15, 60], mo: 100000, air: .8, eff: 'lMh', eff0: 'M', temp: 'never', stream: false, dep: '2026-11-19', repl: 'gpt-5.4' }),
  MX('o3', 'o3', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 200000, { v: '2025-04-16', p: [2, 8], mo: 100000, arena: 1418, air: .845, eff: 'lMh', eff0: 'M', temp: 'never', stream: false, dep: '2026-11-19', repl: 'gpt-5.4' }),
  MX('o3-mini', 'o3-mini', 'OpenAI', 'azure-openai', [TG, RS], ['Text'], 200000, { v: '2025-01-31', p: [1.1, 4.4], mo: 100000, air: .749, eff: 'lMh', eff0: 'M', temp: 'never', stream: false, dep: '2026-11-19', repl: 'gpt-5-mini' }),
  MX('o4-mini', 'o4-mini', 'OpenAI', 'azure-openai', [TG, IR, RS], IT, 200000, { v: '2025-04-16', p: [1.1, 4.4], mo: 100000, arena: 1362, air: .785, eff: 'lMh', eff0: 'M', temp: 'never', stream: false, dep: '2026-11-19', repl: 'gpt-5-mini' }),
  MX('gpt-4o-transcribe', 'GPT-4o Transcribe', 'OpenAI', 'azure-openai', [STT], ['Audio'], 16000, { v: '2025-03-20', p: [2.5, 10], orch: false, gone: true }),
  MX('gemini-1.5-pro', 'Gemini 1.5 Pro', 'Google', 'gcp-vertexai', [TG, IR], ['Audio', 'Image', 'Text', 'Video'], 2000000, { v: '002', p: [1.25, 5], helm: .914, arena: 1302, air: .828, gone: true, repl: 'gemini-3.8-flash' }),
  MX('gemini-2.0-flash', 'Gemini 2.0 Flash', 'Google', 'gcp-vertexai', [TG, IR], ['Audio', 'Image', 'Text', 'Video'], 1000000, { p: [.1, .4], helm: .823, arena: 1354, air: .662, gone: true, repl: 'gemini-3.5-flash' }),
  MX('gemini-3-pro', 'Gemini 3 Pro', 'Google', 'gcp-vertexai', [TG, IR, RS, STT], AIPTV, 1000000, { p: [2, 12], air: .732, gone: true, repl: 'gemini-3.8-flash' }),
  MX('gemini-3-pro-image', 'Gemini 3 Pro Image', 'Google', 'gcp-vertexai', [IG, TG], IT, 65536, { p: [2, 12], gone: true, repl: 'gemini-3.1-flash-image' }),
  MX('amazon--nova-premier', 'Nova Premier', 'Amazon', 'aws-bedrock', [TG, IR, RS], ['Image', 'Text', 'Video'], 1000000, { p: [2.5, 12.5], dep: '2026-09-10', repl: 'amazon--nova-lite' }),
  MX('mistralai--mistral-large-instruct', 'Mistral Large Instruct', 'Mistral AI', 'aicore-mistralai', [TG], ['Text'], 128000, { v: '2407', p: [2, 6], helm: .768, arena: 1251, air: .353, bias: .44, dep: '2026-09-30', repl: 'mistralai--mistral-medium' }),
  MX('mistralai--mistral-medium-instruct', 'Mistral Medium Instruct', 'Mistral AI', 'aicore-mistralai', [TG, IR], IT, 128000, { v: '2505', p: [.4, 2], arena: 1340, dep: '2026-11-30', repl: 'mistralai--mistral-medium' }),
  MX('mistralai--mistral-small-instruct', 'Mistral Small Instruct', 'Mistral AI', 'aicore-mistralai', [TG, IR], IT, 128000, { v: '2503', p: [.1, .3], arena: 1240, weak: true, dep: '2026-09-30', repl: 'mistralai--mistral-small' }),
  MX('mistralai--pixtral-large-instruct', 'Pixtral Large Instruct', 'Mistral AI', 'aicore-mistralai', [TG, IR], IT, 128000, { v: '2411', c: 2, gone: true, repl: 'mistralai--mistral-medium' }),
  MX('mistralai--mixtral-8x7b-instruct', 'Mixtral 8x7B Instruct', 'Mistral AI', 'aicore-mistralai', [TG], ['Text'], 32000, { v: 'v01', helm: .51, arena: 1114, air: .392, c: 1, weak: true, gone: true, repl: 'mistralai--mistral-small' }),
  MX('cohere--command-a', 'Command A', 'Cohere', 'aws-bedrock', [TG], ['Text'], 256000, { arena: 1312, c: 2, gone: true, repl: 'mistralai--mistral-medium' }),
  MX('cohere--command-a-reasoning', 'Command A Reasoning', 'Cohere', 'aicore-cohere', [TG, RS], ['Text'], 256000, { v: '2508', c: 3, dep: '2026-10-30', repl: 'mistralai--mistral-medium' }),
  MX('cohere--embed-v4', 'Embed v4', 'Cohere', 'aws-bedrock', [EM], IT, 128000, { c: 1, mo: 1536, orch: false, gone: true, repl: 'gemini-embedding-2' }),
  MX('nvidia--llama-3.3-nemotron-super', 'Llama 3.3 Nemotron Super', 'NVIDIA', 'aicore-nvidia', [TG, RS], ['Text'], 128000, { v: '49b-v1.5', c: 1, gone: true, repl: 'mistralai--mistral-medium' }),
  MX('nvidia--llama-3.2-nv-embedqa', 'Llama 3.2 NV EmbedQA', 'NVIDIA', 'aicore-nvidia', [EM], ['Text'], 8192, { v: '1b-v2', c: 1, mo: 2048, orch: false, gone: true, repl: 'nvidia--llama-3.2-nv-embedqa-1b' }),
  MX('perplexity--sonar', 'Sonar', 'Perplexity', 'perplexity-ai', [TG], ['Text'], 128000, { p: [1, 1], gone: true, repl: 'sonar' }),
  MX('perplexity--sonar-pro', 'Sonar Pro', 'Perplexity', 'perplexity-ai', [TG], ['Text'], 200000, { p: [3, 15], gone: true, repl: 'sonar-pro' }),
  MX('prior-labs--tabpfn-2.5', 'TabPFN-2.5', 'Prior Labs', 'prior-labs', [], ['Text'], 0, { c: 2, orch: false, gone: true, repl: 'tabpfn-3.5-plus', d: 'Tabular foundation model for classification and regression.' }),
];
// the library of today: a version leaves it by itself when its retirement date has passed
const MODELS = ALL_MODELS.filter(m => !m.retired || m.keep);
/* one model by id ("latest": the marked version, else the newest one) or by model@version; retired models are found too. An unknown name
   gives an empty entry with the provider '?'. */
const byVersion = (a, b) => (b.latest ? 1 : 0) - (a.latest ? 1 : 0) || String(b.version).localeCompare(String(a.version), 'en', { numeric: true });
const model = id => {
  const find = x => [MODELS, ALL_MODELS].map(l => l.filter(m => m.id === x || m.key === x).sort(byVersion)[0]).find(Boolean);
  return find(id) || find(String(id).replace(/@[^@]*$/, '')) || { id, key: id, label: id, provider: '?', caps: [], inputs: [], version: '', efforts: [], effort: '', temp: '' };
};
/* How a model treats its parameters. A reasoning model has a reasoning effort and uses a part of the answer's tokens to think. Many of
   them refuse temperature and top_p, some accept both as long as the effort is none. AI Launchpad, the APIs and the SDKs of the
   practice tenant share these rules. Sources: OpenAI's, Anthropic's and Google's model pages, SAP Cloud SDK for AI "Reasoning Content". */
const ModelParams = (() => {
  const BASIC = ['none', 'minimal', 'low', 'medium', 'high']; const OWN = /^(OpenAI|Google)$/; // these providers' models think without being asked
  const quoted = l => l.map(x => `'${x}'`).join(', ').replace(/, ('[^']*')$/, ' and $1');
  const reasons = m => (m.efforts || []).length > 0;
  // the orchestration service takes the five basic values for every reasoning model and maps them to what the model knows
  const native = (m, e) => {
    if (m.efforts.includes(e) || !BASIC.includes(e)) return e; if (e === 'none' && !OWN.test(m.provider)) return 'none';
    const on = m.efforts.filter(x => x !== 'none'); return e === 'none' || e === 'minimal' ? on[0] : on.includes('high') ? 'high' : on[on.length - 1];
  };
  const effort = (m, p) => reasons(m) ? native(m, (p || {}).reasoning_effort || (OWN.test(m.provider) && m.effort) || 'none') : '';
  const thinks = (m, p) => /^(low|medium|high|xhigh|max)$/.test(effort(m, p));
  const sampling = (m, p) => m.temp === 'never' ? false : m.temp === 'none' ? effort(m, p) === 'none' : !(m.provider === 'Anthropic' && thinks(m, p));
  // reasoning tokens grow with the effort and with the length of the prompt
  const tokens = (m, p, prompt) => { const n = thinks(m, p) ? { low: 1, medium: 3, high: 8, xhigh: 16, max: 24 }[effort(m, p)] : 0; return 64 * (n + Math.min(2 * n, n * Math.floor(String(prompt || '').length / 800))); };
  // the first parameter that the model refuses: { param, message }, or null. direct = a call of the provider's own API, without orchestration
  const error = (m, p, direct) => {
    p = p || {}; const openai = m.provider === 'OpenAI'; const e = p.reasoning_effort;
    if (e != null) {
      const ok = !reasons(m) ? [] : direct ? m.efforts : [...new Set(BASIC.concat(m.efforts))];
      if (!ok.length) return { param: 'reasoning_effort', message: openai ? 'Unrecognized request argument supplied: reasoning_effort' : 'reasoning_effort is not supported with this model.' };
      if (!ok.includes(e)) return { param: 'reasoning_effort', message: `Unsupported value: 'reasoning_effort' does not support '${e}' with this model. Supported values are: ${quoted(ok)}.` };
    }
    if (direct && openai && reasons(m) && p.max_tokens != null) return { param: 'max_tokens', message: "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead." };
    const s = ['temperature', 'top_p'].find(k => p[k] != null && !sampling(m, p) && !(+p[k] === 1 && !(m.temp && !openai)));
    if (s) return { param: s, message: openai ? `Unsupported value: '${s}' does not support ${p[s]} with this model. Only the default (1) value is supported.` : m.temp ? `\`${s}\` is not supported with this model.` : `\`${s}\` may only be set to 1 when thinking is enabled.` };
    if (/claude-4\.[5-9]/.test(m.id) && p.temperature != null && p.top_p != null) return { param: 'top_p', message: '`temperature` and `top_p` cannot both be specified for this model. Please use only one.' };
    const f = openai && reasons(m) && ['frequency_penalty', 'presence_penalty'].find(k => +p[k]); if (f) return { param: f, message: `Unsupported parameter: '${f}' is not supported with this model.` };
    return null;
  };
  // drop_unsupported_params: the request goes on without what the model refuses
  const drop = (m, p) => { const o = Object.assign({}, p); for (let e = error(m, o); e; e = error(m, o)) delete o[e.param]; return o; };
  // the answer within the token limit. Reasoning counts too: with a small limit nothing is left for the answer
  const limit = (m, p, text, prompt) => {
    const cap = (p || {}).max_completion_tokens ?? (p || {}).max_tokens ?? (p || {}).max_output_tokens; const think = tokens(m, p, prompt); const t = String(text || ''); const n = s => Math.round(s.length / 4);
    if (cap == null || think + n(t) <= cap) return { text: t, think, cut: false };
    if (think >= cap && think) return { text: '', think: cap, cut: true };
    let out = ''; for (const w of t.split(/(\s+)/)) { if (n(out + w) > Math.max(1, cap - think)) break; out += w; }
    return { text: out, think, cut: true };
  };
  const usage = (pt, ct, think) => Object.assign({ completion_tokens: ct + (think || 0), prompt_tokens: pt, total_tokens: pt + ct + (think || 0) }, think ? { completion_tokens_details: { reasoning_tokens: think } } : {});
  return { reasons, effort, thinks, sampling, tokens, error, drop, limit, usage };
})();
const chatModels = () => MODELS.filter(m => m.caps.includes('Text Generation') && !m.old && m.orch).filter((m, i, all) => all.findIndex(x => x.id === m.id) === i);

/* a running deployment of the small OpenAI model in the resource group default: every state has one. States that were saved
   before December 2026 get it once, next to their deployment of GPT-4o mini (see AFTER_LOAD in aicore.js). */
const MODELS_STATE = 1;
function seedModelDeployment(ai, at) {
  const c = { id: guid(), name: 'gpt-5-mini-config', rg: 'default', scenario: 'foundation-models', executable: 'azure-openai', version: '0.0.1', params: { modelName: 'gpt-5-mini', modelVersion: 'latest' }, created: at };
  ai.configs.push(c); ai.deployments.push({ id: hexId('d'), config: c.id, rg: 'default', status: 'RUNNING', target: 'RUNNING', created: at, duration: 'Standard' }); ai._models = MODELS_STATE;
}

/* AI Core scenarios that exist in every tenant with the extended plan */
const AI_SCENARIOS = [
  { id: 'foundation-models', name: 'foundation-models', desc: 'AI Core Global Scenario for LLM Access', executables: [
    { id: 'aicore-cohere', name: 'aicore-cohere', params: ['modelName', 'modelVersion'] },
    { id: 'aicore-mistralai', name: 'aicore-mistralai', params: ['modelName', 'modelVersion'] },
    { id: 'aicore-nvidia', name: 'aicore-nvidia', params: ['modelName', 'modelVersion'] },
    { id: 'aicore-sap', name: 'aicore-sap', params: ['modelName', 'modelVersion'] },
    { id: 'aws-bedrock', name: 'aws-bedrock', params: ['modelName', 'modelVersion'] },
    { id: 'azure-openai', name: 'azure-openai', params: ['modelName', 'modelVersion'] },
    { id: 'gcp-vertexai', name: 'gcp-vertexai', params: ['modelName', 'modelVersion'] },
    { id: 'perplexity-ai', name: 'perplexity-ai', params: ['modelName', 'modelVersion'] },
    { id: 'prior-labs', name: 'prior-labs', params: ['modelName', 'modelVersion'] }] },
  { id: 'orchestration', name: 'orchestration', desc: 'One endpoint for templating, filtering, masking, grounding and the model call.', executables: [{ id: 'orchestration', name: 'orchestration', params: [] }] },
  { id: 'tabular-orchestration', name: 'tabular-orchestration', desc: 'Tabular AI: predictions on tables with context retrieved from data registered in the Context Registry.', executables: [{ id: 'tabular-orchestration', name: 'tabular-orchestration', params: ['modelName'] }] },
];

const BOOSTERS = [
  { cat: 'Application Development and Automation', name: 'Get started with SAP Business Application Studio', desc: 'Subscribe to SAP Business Application Studio and assign role collections.' },
  { cat: 'Application Development and Automation', name: 'Prepare an Account for ABAP Development', desc: 'Create an ABAP environment instance and a service key for ADT.' },
  { cat: 'Application Development and Automation', name: 'Set up account for SAP Build Process Automation', desc: 'Subscribe, add role collections and a default environment.' },
  { cat: 'Application Development and Automation', name: 'Set up an Account for SAP Automation Pilot', desc: 'Subscribe and configure Automation Pilot.' },
  { cat: 'AI', name: 'Set Up Generative AI Hub in SAP AI Core', desc: 'Entitle and create AI Core (extended) and AI Launchpad, then add the connection.' },
  { cat: 'AI', name: 'Set Up Account for Document Information Extraction', desc: 'Create the instance, service key and UI subscription.' },
  { cat: 'Integration', name: 'Enable Integration Suite', desc: 'Subscribe and assign Integration_Provisioner.' },
  { cat: 'Extension Suite', name: 'Prepare an Account for Developing Extension Applications', desc: 'Entitlements, Cloud Foundry and role collections for side-by-side extensions.' },
];

const SYSTEM_TYPES = ['SAP S/4HANA Cloud', 'SAP S/4HANA (on premise)', 'SAP SuccessFactors', 'SAP Ariba', 'SAP Build Process Automation', 'SAP Build Work Zone', 'SAP Cloud Identity Services', 'SAP Signavio', 'SAP Business Data Cloud', 'SAP Concur'];

function seedState() {
  const t0 = '2026-10-03T14:40:23.000Z';
  const me = { name: 'Learner', email: 'learner@example.com', initials: 'LE' };
  const user = (email, rcs) => ({ email, idp: 'Default identity provider', origin: 'sap.default', rcs });
  const platformRcs = () => PLATFORM_RCS.map(r => ({ ...r, roles: r.roles.slice(), builtIn: true }));
  const sub = (o) => Object.assign({
    desc: '', dir: null, usedForProd: false, beta: false, labels: [], created: t0, ents: [], insts: [], subs: [], dests: [], cf: null, kyma: null,
    rcs: platformRcs(), trust: [{ name: 'Default identity provider', origin: 'sap.default', protocol: 'OpenID Connect', status: 'Active', logon: true, shadow: true }],
    tokenValidity: { access: 43200, refresh: 604800 }, trustedDomains: [], connectors: [],
  }, o, { tenantId: guid(), saId: guid() });
  const s = {
    version: SEED_VERSION, me,
    ga: { name: 'Acme Learning', subdomain: 'acme-learning-ga', id: guid(), commercial: 'Cloud Platform Enterprise Agreement (CPEA)', created: '2025-01-15T09:00:00.000Z',
      users: [user(me.email, ['Global Account Administrator']), user('alex.admin@example.com', ['Global Account Administrator']), user('vera.viewer@example.com', ['Global Account Viewer'])],
      rcs: [{ name: 'Global Account Administrator', desc: 'Administrative access', builtIn: true, roles: ['Global Account Admin', 'Auditlog_Auditor', 'System Landscape Administrator', 'User and Role Administrator', 'Usage Data Viewer', 'Cost Viewer'] },
        { name: 'Global Account Viewer', desc: 'Read-only access', builtIn: true, roles: ['Global Account Viewer', 'System Landscape Viewer', 'User and Role Auditor'] },
        { name: 'System Landscape Administrator', desc: 'Manage systems and formations', builtIn: true, roles: ['System Landscape Administrator'] },
        { name: 'System Landscape Viewer', desc: 'Read systems and formations', builtIn: true, roles: ['System Landscape Viewer'] }],
      trust: [{ name: 'Default identity provider', origin: 'sap.default', protocol: 'OpenID Connect', status: 'Active', purpose: 'Platform users' }],
      quota: {}, budgets: [{ name: 'AI sandbox budget', type: 'Cost', amount: 500, currency: 'EUR', thresholds: [80, 90, 100], start: '2026-01', end: '2026-12' }],
      systems: [
        { name: 'S4H-DEV', type: 'SAP S/4HANA Cloud', id: 'S4H-0001', url: 'https://my000000.s4hana.example.cloud', formations: ['Joule-Formation'] },
        { name: 'SF-TEST', type: 'SAP SuccessFactors', id: 'SFT-0007', url: 'https://sf-test.example.com', formations: [] },
        { name: 'Build-Dev', type: 'SAP Build Process Automation', id: 'SBPA-01', url: 'https://build-dev.eu10.build.example.cloud', formations: ['Joule-Formation'] },
        { name: 'Build-Dev Work Zone', type: 'SAP Build Work Zone', id: 'WZ-01', url: 'https://build-dev.launchpad.example.cloud', formations: ['Joule-Formation'] },
        { name: 'IAS tenant', type: 'SAP Cloud Identity Services', id: 'IAS-01', url: 'https://acme.accounts.example.com', formations: ['Joule-Formation'] }],
      formations: [{ name: 'Joule-Formation', type: 'Integration with Joule', sa: 'sa-build', systems: ['S4H-DEV', 'Build-Dev', 'Build-Dev Work Zone', 'IAS tenant'] }],
      resourceProviders: [], consent: [],
    },
    directories: [{ id: 'dir-app', name: 'App_Dev_Dir', desc: 'Leave request app landscape', parent: null, manageEnt: true, manageAuth: false, labels: ['team:hr-apps'], created: t0,
      ents: [{ svc: 'cloudfoundry', plan: 'MEMORY', qty: 4 }, { svc: 'xsuaa', plan: 'application', qty: null }, { svc: 'destination', plan: 'lite', qty: null }, { svc: 'html5-apps-repo', plan: 'app-host', qty: 2 }],
      users: [user(me.email, ['Directory Administrator'])] }],
    subaccounts: [
      sub({ id: 'sa-ai', name: 'AI-Dev', subdomain: 'acme-ai-dev-x1y2', region: 'eu10', desc: 'Generative AI hub sandbox', labels: ['area:ai'],
        ents: [{ svc: 'aicore', plan: 'extended', qty: 1 }, { svc: 'ai-launchpad', plan: 'standard', qty: 1 }, { svc: 'objectstore', plan: 'standard', qty: 1 }, { svc: 'cloudfoundry', plan: 'MEMORY', qty: 2 }, { svc: 'xsuaa', plan: 'application', qty: null }, { svc: 'destination', plan: 'lite', qty: null }, { svc: 'hana-cloud', plan: 'hana', qty: 1 }, { svc: 'hana-cloud', plan: 'tools', qty: 1 }],
        insts: [{ id: guid(), name: 'aicore', svc: 'aicore', plan: 'extended', env: 'Other', space: '', status: 'Created', created: t0, keys: [{ name: 'aicore-key', created: t0 }], bindings: [] },
          { id: guid(), name: 'objectstore', svc: 'objectstore', plan: 'standard', env: 'Cloud Foundry', space: 'dev', status: 'Created', created: t0, keys: [{ name: 'os-key', created: t0 }], bindings: [] }],
        subs: [{ svc: 'ai-launchpad', plan: 'standard', status: 'Subscribed', created: t0 }, { svc: 'hana-cloud', plan: 'tools', status: 'Subscribed', created: t0 }],
        cf: { org: 'acme-learning_ai-dev', orgId: guid(), api: 'https://api.cf.eu10-004.hana.ondemand.com', memory: 2048, spaces: [{ name: 'dev', apps: [] }] },
        dests: [{ name: 'aicore-api', type: 'HTTP', url: 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com', proxy: 'Internet', auth: 'OAuth2ClientCredentials', desc: 'AI Core API', props: [{ k: 'URL.headers.AI-Resource-Group', v: 'default' }] }],
        users: [user(me.email, ['Subaccount Administrator', 'ailaunchpad_genai_administrator', 'ailaunchpad_aicore_admin_editor', 'ailaunchpad_connections_editor', 'ailaunchpad_mloperations_editor'])] }),
      sub({ id: 'sa-build', name: 'Build-Dev', subdomain: 'acme-build-dev-p9q8', region: 'eu10', desc: 'SAP Build and Joule', labels: ['area:build'],
        ents: [{ svc: 'process-automation', plan: 'build-default', qty: 1 }, { svc: 'sap-build-apps', plan: 'build-default', qty: 1 }, { svc: 'build-workzone-standard', plan: 'standard', qty: 1 }, { svc: 'sapappstudio', plan: 'build-default', qty: 1 }, { svc: 'joule', plan: 'foundation', qty: 1 }, { svc: 'destination', plan: 'lite', qty: null }, { svc: 'identity', plan: 'application', qty: null }],
        subs: ['process-automation', 'sap-build-apps', 'build-workzone-standard', 'sapappstudio'].map(t => ({ svc: t, plan: t === 'build-workzone-standard' ? 'standard' : 'build-default', status: 'Subscribed', created: t0 })).concat([{ svc: 'joule', plan: 'foundation', status: 'Subscribed', created: t0 }]),
        dests: [
          { name: 'S4HANA_MOCK', type: 'HTTP', url: 'https://sandbox.api.example.com/s4hanacloud/sap/opu/odata/sap/API_BUSINESS_PARTNER', proxy: 'Internet', auth: 'NoAuthentication', desc: 'BusinessPartner API (mock)', props: [{ k: 'sap.processautomation.enabled', v: 'true' }, { k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }] },
          { name: 'northwind', type: 'HTTP', url: 'https://services.odata.org/V4/Northwind/Northwind.svc/', proxy: 'Internet', auth: 'NoAuthentication', desc: 'Public Northwind OData V4', props: [{ k: 'sap.processautomation.enabled', v: 'true' }, { k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }] }],
        users: [user(me.email, ['Subaccount Administrator', 'ProcessAutomationAdmin', 'ProcessAutomationDeveloper', 'BuildAppsAdmin', 'BuildAppsDeveloper', 'Launchpad_Admin', 'Joule Administrator', 'Business_Application_Studio_Developer']), user('pat.participant@example.com', ['ProcessAutomationParticipant'])] }),
      sub({ id: 'sa-leave-dev', name: 'LeaveApp-Dev', subdomain: 'acme-leaveapp-dev-k3m4', region: 'us10', dir: 'dir-app', desc: 'Leave request app, development',
        ents: [{ svc: 'cloudfoundry', plan: 'MEMORY', qty: 2 }, { svc: 'xsuaa', plan: 'application', qty: null }, { svc: 'destination', plan: 'lite', qty: null }],
        users: [user(me.email, ['Subaccount Administrator'])] }),
      sub({ id: 'sa-leave-test', name: 'LeaveApp-Test', subdomain: 'acme-leaveapp-test-r5s6', region: 'us10', dir: 'dir-app', desc: 'Leave request app, test',
        users: [user(me.email, ['Subaccount Viewer'])] }),
    ],
    ai: {
      connections: [{ id: 'aicore-conn', name: 'aicore-conn', sa: 'sa-ai', url: 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com', xsuaa: 'https://acme-ai-dev-x1y2.authentication.eu10.hana.ondemand.com', clientId: 'sb-0f3c…|aicore!b540', type: 'Secret', tenantId: guid() }],
      conn: null, rg: null,
      rgs: [{ id: 'default', grounding: false, labels: [], status: 'PROVISIONED' }, { id: 'grounding', grounding: true, labels: [{ k: 'ext.ai.sap.com/document-grounding', v: 'true' }], status: 'PROVISIONED' }],
      configs: [], deployments: [], executions: [], templates: [], orch: [], repos: [], gitRepos: [], apps: [], dockerSecrets: [], osSecrets: [], genericSecrets: [], rateLimits: [], optJobs: [], datasets: [], aimodels: [], schedules: [],
      disclaimer: { title: 'Generic Disclaimer (Ethics or Data related)', details: 'Do not send personal data to any model. This includes customer data, personal data of customers and personal data of employees.', active: true },
    },
    build: {
      envs: [{ id: 'public', name: 'Public', ident: 'public', type: 'Public', color: 'Grey', desc: 'Default environment (to be deprecated)', members: 1 }, { id: 'env-shared', name: 'shared env', ident: 'shared_env', type: 'Private', color: 'Teal', desc: 'Shared Joule capabilities', members: 3, joule: 'Shared' }],
      dests: [{ name: 'S4HANA_MOCK', envs: ['All Environments'] }],
      projects: [], instances: [], actions: [],
      jouleQuota: { used: 1, total: 100 },
    },
    wz: {
      sites: [{ id: 'site1', name: 'Employee Hub', alias: 'employee-hub', desc: 'Dummy site for learning', created: t0, theme: 'Light', joule: true }],
      content: [
        { id: 'c1', type: 'App', title: 'Leave Requests', sub: 'Request and track leave', provider: 'Content Manager', url: 'https://leaveapp.example.com', semObj: 'LeaveRequest', action: 'manage', icon: '🗓' },
        { id: 'c2', type: 'App', title: 'Manage Badges', sub: 'Badge requests', provider: 'Content Manager', url: 'https://badges.example.com', semObj: 'Badge', action: 'display', icon: '🪪' },
        { id: 'c3', type: 'App', title: 'My Inbox', sub: 'Approvals from SAP Build Process Automation', provider: 'SAP Build Process Automation', url: '', semObj: 'WorkflowTask', action: 'DisplayMyInbox', icon: '📥' },
        { id: 'c4', type: 'Catalog', title: 'HR Apps', provider: 'Content Manager', apps: ['c1', 'c2'] },
        { id: 'c5', type: 'Group', title: 'My Work', provider: 'Content Manager', apps: ['c1', 'c2', 'c3'] },
        { id: 'c6', type: 'Role', title: 'Everyone', provider: 'Content Manager', apps: ['c1', 'c2', 'c3'], everyone: true }],
      providers: [{ id: 'p1', title: 'SAP Build Process Automation', desc: 'Inbox and process apps', status: 'Created', dest: '(automatic)', updated: t0 }, { id: 'p2', title: 'HTML5 Apps', desc: 'Apps from the HTML5 Application Repository', status: 'Created', dest: '(automatic)', updated: t0 }],
    },
    js: { solutions: [] },
  };
  // global quota for each plan
  CATALOG.forEach(c => c.plans.forEach(p => { s.ga.quota[c.tech + ':' + p.name + ':' + p.kind] = c.tech === 'cloudfoundry' && p.name === 'MEMORY' ? 16 : (p.kind === 'subscription' || ['xsuaa', 'destination', 'connectivity', 'html5-apps-repo', 'identity'].includes(c.tech)) ? null : 5; }));
  // AI seed data
  const ai = s.ai;
  ['default', 'grounding'].forEach(rg => {
    const oc = { id: guid(), name: 'defaultOrchestrationConfig', rg, scenario: 'orchestration', executable: 'orchestration', version: '0.0.1', params: {}, created: t0 };
    ai.configs.push(oc);
    ai.deployments.push({ id: hexId('d'), config: oc.id, rg, status: 'RUNNING', target: 'RUNNING', created: t0, duration: 'Standard' });
  });
  seedModelDeployment(ai, t0);
  // prompt templates and saved prompts are seeded by lp-prompts.js (they need the revision history)
  ai.repos.push({ id: guid(), name: 'hr-policies', store: 'S3', embed: 'text-embedding-3-large', status: 'Completed', docs: ['leave-policy.pdf', 'travel-policy.pdf', 'code-of-conduct.pdf'], rg: 'grounding', created: t0 });
  ai.osSecrets.push({ name: 'default', type: 'S3', bucket: 'hcp-1a2b3c', region: 'eu-central-1', path: 'ai-data', rg: 'default', created: t0 });
  ai.genericSecrets.push({ name: 'hr-policies-s3', rg: 'grounding', labels: 'ext.ai.sap.com/document-grounding: true', created: t0 });
  // Build seed projects
  s.build.projects.push(
    { id: 'p-badge', name: 'CreateBadge', type: 'Joule Agent and Skill', desc: 'Skill that creates a security badge', modified: t0, status: 'Deployed', version: '1.0.0', versions: [{ v: '1.0.0', state: 'Deployed', env: 'shared env' }],
      artifacts: [{ id: 'a1', kind: 'Joule Skill', name: 'CreateBadge', ident: 'createBadge', desc: 'Creates a badge for an employee', genResp: true, direct: true,
        inputs: [{ name: 'EmployeeID', type: 'String', req: true }, { name: 'BadgeStatus', type: 'String', req: true }, { name: 'FirstName', type: 'String', req: true }],
        outputs: [{ name: 'Badge', type: 'Number', req: true }], steps: [{ id: 's1', type: 'Call Action', name: 'createBadge', cfg: { action: 'POST Invoke action createBadge', dest: 'Badge_Service' } }, { id: 's2', type: 'Send Message', name: 'Badge created', cfg: { text: 'Badge has been created for {{FirstName}}' } }] }] },
    { id: 'p-leave', name: 'LeaveApproval', type: 'Process', desc: 'Leave request with manager approval', modified: t0, status: 'Editable', versions: [],
      artifacts: [{ id: 'a2', kind: 'Process', name: 'Leave Approval', trigger: 'Form', steps: [{ id: 's1', type: 'Approval', name: 'Manager approval', cfg: { subject: 'Approve leave for ${requester}', recipients: 'manager@example.com' } }, { id: 's2', type: 'Condition', name: 'Approved?', cfg: { expr: 'Approval decision is equal to Approve' } }, { id: 's3', type: 'Email', name: 'Notify requester', cfg: { to: '${requester}', subject: 'Your leave request' } }] }] },
    { id: 'p-app', name: 'Leave App', type: 'Build Apps', desc: 'Mobile app to request leave', modified: t0, status: 'Editable', versions: [],
      app: { pages: [{ name: 'Home page', comps: [{ id: 'k1', type: 'Title', props: { Content: 'Request leave' } }, { id: 'k2', type: 'Input field', props: { Label: 'From date', Placeholder: 'YYYY-MM-DD' } }, { id: 'k3', type: 'Input field', props: { Label: 'To date', Placeholder: 'YYYY-MM-DD' } }, { id: 'k4', type: 'Button', props: { Content: 'Submit' } }] }],
        logic: { k4: ['Component tap', 'Create record', 'Toast'] }, vars: [{ name: 'fromDate', scope: 'Page variable', type: 'Text' }, { name: 'toDate', scope: 'Page variable', type: 'Text' }], data: [{ name: 'LeaveRequest', kind: 'SAP BTP destination REST API integration', dest: 'leave-api' }] } },
  );
  s.build.instances.push({ name: 'Leave Approval', status: 'Completed', env: 'Public', started: t0, by: me.email }, { name: 'SendEmailToSecurity', status: 'Completed', env: 'tutorial', started: t0, by: me.email });
  s.build.actions.push({ id: 'ap1', name: 'BusinessPartnerAPI', desc: 'Business partner GET actions', source: 'OData Destinations', dest: 'S4HANA_MOCK', status: 'Published', version: '1.0.0', ops: ['GET Get entities from A_BusinessPartner', 'GET Get entity from A_BusinessPartner by key'] });
  return s;
}
