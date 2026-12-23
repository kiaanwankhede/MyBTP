/* SAP Continuous Integration and Delivery (practice), the part without screens: pipelines and their settings, credentials,
   webhook receivers, branch patterns, timed triggers and builds. A build works on a real copy of the commit: it is cloned
   from the practice GitHub (ghub.js) into a worker (a dev space without a screen), where npm, mbt, the lint check and the
   tests of the project run like in the terminal; the Release stage deploys the archive to the Cloud Foundry space.
   Nothing leaves the browser, so foreign hosts (SonarCloud, container registries, ABAP systems) can't be reached; the log
   says so. State: S.cicd = { sa, t: { [subaccount id]: { creds, repos, jobs, spaces, ev } } }.
   Sources: SAP Help "SAP Continuous Integration and Delivery" (Configure a Cloud Foundry Environment Job, ... in Your
   Repository, Creating Credentials, Add a Repository, Creating Webhooks, Running and Monitoring CI/CD Jobs, Configure a
   Multi-Branch Job, Cron Schedule Syntax, Environment Variables, Enable Build Notifications, Supported Tools). The log lines
   follow the open source project "Piper", which the service is built on (wording partly guessed, see GUESSES.md). */
'use strict';
(function () {
  const CI = window.CICD = {}; const BAS = window.BAS; const FS = BAS.fs; const PROJ = BAS.PROJ;
  const SVC = 'cicd-app'; const C = () => window.Cockpit;

  /* ---------- tenants: one per subscribed subaccount ---------- */
  CI.subs = () => S.subaccounts.filter(sa => sa.subs.some(s => s.svc === SVC && s.status === 'Subscribed'));
  CI.plan = sa => (sa.subs.find(s => s.svc === SVC) || {}).plan || '';
  // Cloud Foundry spaces that may create instances of the service (Settings, Allowed Spaces); '' or the reason why not
  CI.spaceGuid = (sa, sp) => { C().cfEnsure(sa); return sp.id; };
  CI.instError = (sa, name) => { const sp = sa.cf && sa.cf.spaces.find(x => x.name === name); if (!sp) return ''; if (!CI.subs().includes(sa)) return 'The subaccount has no subscription to Continuous Integration & Delivery yet. Create the subscription first.'; const id = CI.spaceGuid(sa, sp); return CI.T(sa).spaces.some(x => x.guid === id) ? '' : `The space ${name} is not allowed to create instances of this service. An administrator adds it in the application: Settings, Allowed Spaces (space GUID ${id}).`; };
  CI.role = sa => C().hasRc(sa, ['CICD Service Administrator']) ? 'admin' : C().hasRc(sa, ['CICD Service Developer']) ? 'dev' : '';
  const st = () => (S.cicd = S.cicd || { sa: '', t: {} });
  CI.sa = () => { const l = CI.subs(); return l.find(s => s.id === st().sa) || l.find(s => CI.role(s)) || l[0] || null; };
  CI.open = sa => { st().sa = sa.id; };
  CI.T = sa => { const t = st().t; const id = typeof sa === 'string' ? sa : sa.id; return (t[id] = t[id] || { creds: [], repos: [], jobs: [], spaces: [], ev: [] }); };
  CI.cred = (sa, name) => CI.T(sa).creds.find(c => c.name === name);
  CI.repo = (sa, id) => CI.T(sa).repos.find(r => r.id === id);
  CI.job = (sa, id) => CI.T(sa).jobs.find(j => j.id === id);

  /* ---------- credentials ---------- */
  // f: [key, label, kind (text, secret, area), hint]
  CI.CT = {
    basic: { t: 'Basic Authentication', f: [['user', 'Username', 'text'], ['password', 'Password', 'secret']] },
    basicIdp: { t: 'Basic Authentication for Custom IdP', f: [['user', 'Username', 'text'], ['password', 'Password', 'secret'], ['origin', 'Origin Key', 'text', 'In the cockpit: Cloud Foundry › Org Members, column Origin']] },
    certIdp: { t: 'Certificate-Based Authentication for Custom IdP', f: [['email', 'Email Address', 'text'], ['host', 'Hostname', 'text', 'Host name of your identity provider, for example mytenant.accounts.ondemand.com'], ['origin', 'Origin Key', 'text', 'In the cockpit: Cloud Foundry › Org Members, column Origin']] },
    key: { t: 'Service Key', f: [['json', 'Service Key', 'area', 'The service key of a service instance, in JSON format']] },
    secret: { t: 'Secret Text', f: [['secret', 'Secret', 'secret']] },
    cc: { t: 'Cloud Connector', f: [['loc', 'Location ID', 'text', 'In the cockpit: Connectivity › Cloud Connectors. Empty for the Cloud Connector without a location ID.']] },
    webhook: { t: 'Webhook Secret', f: [['secret', 'Secret', 'gen']] },
    registry: { t: 'Container Registry Configuration', f: [['json', 'Content', 'area', 'The JSON document that docker login writes: { "auths": { "<registry>": { "auth": "<base64(user:password)>" } } }']] },
    kube: { t: 'Kubernetes Configuration', f: [['yaml', 'Content', 'area', 'A kubeconfig with an access token of a service account. The one from the cockpit only supports interactive sign-on.']] },
  };
  CI.credName = n => !n ? 'Enter a name' : n.length > 253 ? 'Use at most 253 characters' : /[^a-z0-9.-]/.test(n) ? 'Only use lowercase letters, numbers, hyphens, and dots' : !/^[a-z0-9]/.test(n) || !/[a-z0-9]$/.test(n) ? 'Start and end with an alphanumeric character' : /\.\.|\.-|-\./.test(n) ? 'Do not use dots next to each other or next to hyphens' : '';
  CI.credError = (type, k, v) => {
    if (type === 'cc') return ''; if (!v) return 'Enter a value';
    if (k === 'email' && !/^[^\s@]+@[^\s@]+$/.test(v)) return 'Enter an email address';
    if (k === 'json') { let j; try { j = JSON.parse(v); } catch (e) { return `This is not valid JSON: ${e.message}`; } if (type === 'registry' && !(j && j.auths && typeof j.auths === 'object')) return 'The document needs an "auths" object'; if (!j || typeof j !== 'object') return 'Enter a JSON object'; }
    if (k === 'yaml') { try { const y = IS.yaml(v); if (!y || !y.clusters) return 'The document needs "clusters"'; } catch (e) { return `This is not valid YAML: ${e.message}`; } }
    return '';
  };
  CI.newSecret = () => Array.from({ length: 48 }, () => '0123456789abcdef'[Math.random() * 16 | 0]).join('');
  // where a credential is used: [text]
  CI.credUse = (sa, name) => { const T = CI.T(sa); const out = []; T.repos.forEach(r => { if ([r.cred, r.cc, r.hook && r.hook.cred].includes(name)) out.push(`Repository ${r.name}`); }); T.jobs.forEach(j => { if (JSON.stringify([j.st, j.post, j.notif]).includes(JSON.stringify(name))) out.push(`Job ${j.name}`); }); return out; };

  /* ---------- pipelines ---------- */
  // field: { k, t, ty (text, sel, combo, cred, check, list, rows), y (its place in the configuration file), req, def, opts, types, ph, hint, when(c) }
  // stage: { k, t, d, must, sw (switched on and off), y, f, s: [steps], adv (its key for commands, credentials and variables), when }; step: { k, t, y, sw, f }
  const VERS = { mta: [['MBTJ25N24', 'Java 25 Node 24'], ['MBTJ25N22', 'Java 25 Node 22'], ['MBTJ21N24', 'Java 21 Node 24'], ['MBTJ21N22', 'Java 21 Node 22'], ['MBTJ21N20', 'Java 21 Node 20'], ['MBTJ17N24', 'Java 17 Node 24'], ['MBTJ17N22', 'Java 17 Node 22'], ['MBTJ17N20', 'Java 17 Node 20'], ['MBTJ11N20', 'Java 11 Node 20']],
    npm: [['N24', 'Node 24'], ['N22', 'Node 22'], ['N20', 'Node 20']], maven: [['MVNJ25', 'Java 25'], ['MVNJ21', 'Java 21'], ['MVNJ17', 'Java 17'], ['MVNJ11', 'Java 11']] };
  CI.VERS = VERS; const DESC = CI.DESC = { mta: 'mta.yaml', npm: 'package.json', maven: 'pom.xml' };
  const mta = c => c.tool === 'mta', js = c => c.tool !== 'maven', notMta = c => c.tool !== 'mta';
  const TOOL = y => ({ k: 'tool', t: 'Build Tool', ty: 'sel', opts: [['mta', 'mta'], ['npm', 'npm'], ['maven', 'maven']], def: 'mta', y });
  const VER = (y, tool) => ({ k: 'ver', t: 'Build Tool Version', ty: 'sel', opts: c => VERS[tool || c.tool || 'mta'], def: c => VERS[tool || c.tool || 'mta'][0][0], y });
  const CFC = ['basic', 'basicIdp', 'certIdp'];
  const blanks = v => v !== v.trim() ? 'Remove the blanks at the start or at the end' : '';
  const cfDeploy = s => ({ k: 'cfDeploy', t: 'Deploy to Cloud Foundry Space', y: `stages|${s}|cfDeploy`, f: [
    { k: 'app', t: 'Application Name', when: notMta, warn: 'Required if no application name is defined in your manifest file.', y: `stages|${s}|cfDeploy|appName` },
    { k: 'api', t: 'API Endpoint', req: true, ph: 'https://api.cf.eu10.hana.ondemand.com', y: `stages|${s}|cfDeploy|apiEndpoint` }, { k: 'org', t: 'Org Name', req: true, check: blanks, y: `stages|${s}|cfDeploy|org` }, { k: 'space', t: 'Space', req: true, check: blanks, y: `stages|${s}|cfDeploy|space` },
    { k: 'strategy', t: 'Deploy Strategy', ty: 'sel', opts: [['default', 'standard'], ['blue-green', 'blue-green']], def: 'default', when: mta, y: `stages|${s}|cfDeploy|strategy` },
    { k: 'cred', t: 'Credentials', ty: 'cred', types: CFC, req: true, y: `stages|${s}|cfDeploy|credential` }, { k: 'ext', t: 'MTA Extension Descriptors', ty: 'list', ph: '<filename>.mtaext', when: mta, y: `stages|${s}|cfDeploy|mtaExtensionDescriptors` }] });
  const sonarF = (b, n, cc) => [{ k: 'mode', t: 'Mode', ty: 'sel', opts: [['SonarCloud', 'SonarCloud'], ['SonarQube', 'SonarQube']], def: 'SonarCloud', y: `${b}|mode` }, { k: 'cc', t: 'Cloud Connector', ty: 'cred', types: ['cc'], when: (c, v) => v.mode === 'SonarQube', y: cc },
    { k: 'url', t: 'URL', ty: 'combo', opts: (c, v) => v.mode === 'SonarQube' ? [] : ['https://sonarcloud.io', 'https://sonarqube.us'], def: 'https://sonarcloud.io', req: true, y: `${b}|serverUrl` }, { k: 'org', t: 'Organization', req: true, when: (c, v) => v.mode !== 'SonarQube', y: `${b}|organization` }, { k: 'key', t: 'Project Key', req: true, y: `${b}|projectKey` }, { k: 'token', t: 'SonarQube Token Credentials', ty: 'cred', types: ['secret'], req: true, y: `${b}|${n}` }];
  const LINT = (y, sw, on) => ({ k: 'lint', t: 'Lint Check', sw, y: on || y, when: js, hint: 'Your project needs at least one JavaScript or TypeScript file and a lint configuration file.', f: [{ k: 'fail', t: 'Fail on Error', ty: 'check', y: `${y}|failOnError` }] });
  const wdio = (b, on, sw, names = ['npmScript', 'baseUrl', 'credential']) => ({ k: 'wdio', t: 'WebdriverIO Test', sw, y: on, f: [{ k: 'script', t: 'npm Script', req: true, ph: 'wdi5', y: `${b}|${names[0]}` }, ...(sw ? [] : [{ k: 'desc', t: 'Build Descriptor', ph: 'package.json', y: `${b}|buildDescriptor` }]), { k: 'url', t: 'Base URL', req: true, ph: 'https://<app route>', y: `${b}|${names[1]}` }, { k: 'cred', t: 'Credentials', ty: 'cred', types: ['basic'], y: `${b}|${names[2]}` }] });
  const kymaDeploy = s => ({ k: 'kube', t: 'Deploy to Kyma', sw: true, y: `stages|${s}|kubernetesDeploy`, f: [{ k: 'cred', t: 'Kubernetes Configuration Credential', ty: 'cred', types: ['kube'], req: true, y: `stages|${s}|kubeConfigFileCredentialsId` }, { k: 'ns', t: 'Kubernetes Namespace', req: true, y: `stages|${s}|namespace` }, { k: 'rel', t: 'Helm Release Name', req: true, y: `stages|${s}|deploymentName`, check: v => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(v) && !/\.\.|--|\.-|-\./.test(v) ? '' : 'Lowercase letters, numbers, single hyphens and periods; start with a letter or a number' }, { k: 'files', t: 'Helm Value Files', ty: 'list', ph: 'values-dev.yaml', y: `stages|${s}|helmValues` },
    { k: 'vals', t: 'Helm Values', ty: 'rows', y: `stages|${s}|additionalParameters`, dlg: 'Add Helm Values', cols: [{ k: 'path', t: 'Helm Value Path', req: true, ph: 'app.logging.level' }, { k: 'val', t: 'Value', req: true, ph: 'debug' }, { k: 'src', t: 'Source', opts: ['literal', 'file'] }] }] });
  const PIPES = CI.PIPES = {
    cf: { t: 'Cloud Foundry Environment', v: '3.0', file: '.sap_cid/config.yaml', d: 'Builds, tests and deploys SAP Cloud Application Programming Model and SAP Fiori projects to SAP BTP, Cloud Foundry environment.', post: true, stages: [
      { k: 'build', t: 'Build', must: true, d: 'Packages your application into a deployable archive. Mandatory.', adv: 'stages|build', f: [TOOL('stages|build|buildTool'), VER('stages|build|buildToolVersion'), { k: 'desc', t: 'Build Descriptor', ph: c => DESC[c.tool], y: 'stages|build|buildDescriptor' }, { k: 'script', t: 'npm Script', when: c => c.tool === 'npm', hint: 'The build script of your package.json', y: 'stages|build|npmScript' }], s: [LINT('stages|build|npmLint')] },
      { k: 'tests', t: 'Additional Unit Tests', d: 'Runs the tests that you have written.', adv: 'stages|additionalTests', when: js, s: [{ k: 'npm', t: 'npm Script', y: 'stages|additionalTests|npmTests', f: [{ k: 'script', t: 'npm Script', req: true, ph: 'test', y: 'stages|additionalTests|npmTests|npmScript' }, { k: 'desc', t: 'Build Descriptor', ph: 'package.json', y: 'stages|additionalTests|npmTests|buildDescriptor' }] }] },
      { k: 'malware', t: 'Malware Scan', sw: true, d: 'Scans your project files for malware and viruses.', adv: 'stages|malwareScan', when: mta, y: 'stages|malwareScan|scan' },
      { k: 'accept', t: 'Acceptance', d: 'Runs automated end-to-end acceptance tests.', adv: 'stages|acceptance', s: [cfDeploy('acceptance'), wdio('stages|acceptance|webdriverIoTests', 'stages|acceptance|webdriverIoTests')] },
      { k: 'comply', t: 'Compliance', d: 'Runs automated code quality and security checks.', adv: 'stages|compliance', s: [{ k: 'sonar', t: 'SonarQube Scan', y: 'stages|compliance|sonarScan', f: sonarF('stages|compliance|sonarScan', 'tokenCredential', 'stages|compliance|sonarScan|cloudConnectorCredential') }] },
      { k: 'release', t: 'Release', d: 'Releases the changes to the targets that you have defined.', adv: 'stages|release', s: [cfDeploy('release'), { k: 'ctms', t: 'Cloud Transport Management', when: mta, y: 'stages|release|cloudTransportManagement', f: [{ k: 'op', t: 'Transport Operation', ty: 'sel', opts: [['export', 'Export from'], ['upload', 'Upload to']], def: 'upload', y: 'stages|release|cloudTransportManagement|nodeOperation' }, { k: 'node', t: 'Node Name', req: true, y: 'stages|release|cloudTransportManagement|nodeName' }, { k: 'cred', t: 'Service Key', ty: 'cred', types: ['key'], req: true, y: 'stages|release|cloudTransportManagement|credential' }] }] }] },
    abap: { t: 'SAP Fiori for the ABAP Platform', v: '1.0', file: '.pipeline/config.yml', d: 'Builds and tests an SAP Fiori project and uploads it to an ABAP system with CTS+.', fix: { 'general|buildTool': 'npm' }, tool: 'npm', stages: [
      { k: 'build', t: 'Build', must: true, d: 'Packages your application into a deployable archive. Mandatory.', adv: 'service|stages|Build', f: [VER('service|buildToolVersion', 'npm')], s: [LINT('steps|npmExecuteLint', true, 'stages|Build|npmExecuteLint')] },
      { k: 'tests', t: 'Additional Unit Tests', sw: true, d: 'Runs the tests that you have written.', y: 'stages|Additional Unit Tests|npmExecuteScripts', adv: 'service|stages|Additional Unit Tests', f: [{ k: 'script', t: 'npm Script', req: true, ph: 'test', one: true, y: 'steps|npmExecuteScripts|runScripts' }] },
      { k: 'malware', t: 'Malware Scan', sw: true, d: 'Scans your project files for malware and viruses.', y: 'stages|Malware Scan|malwareExecuteScan' },
      { k: 'comply', t: 'Compliance', d: 'Runs automated code quality and security checks.', adv: 'service|stages|Compliance', s: [{ k: 'sonar', t: 'SonarQube Scan', sw: true, y: 'stages|Compliance|sonarExecuteScan', f: sonarF('steps|sonarExecuteScan', 'sonarTokenCredentialsId', 'service|cloudConnectors|sonarExecuteScan|credentialId') }] },
      { k: 'release', t: 'Release', sw: true, d: 'Uploads the application to the ABAP system.', y: 'stages|Release|transportRequestUploadCTS', adv: 'service|stages|Release', f: [{ k: 'cred', t: 'Credentials', ty: 'cred', types: ['basic'], req: true, y: 'steps|transportRequestUploadCTS|uploadCredentialsId' }, { k: 'cc', t: 'Cloud Connector', ty: 'cred', types: ['cc'], req: true, y: 'service|cloudConnectors|transportRequestUploadCTS|credentialId' }, { k: 'url', t: 'ABAP Platform Endpoint', req: true, ph: 'http://<host:port>', y: 'steps|transportRequestUploadCTS|endpoint' }, { k: 'pkg', t: 'ABAP Package', req: true, y: 'steps|transportRequestUploadCTS|abapPackage' }, { k: 'app', t: 'Application Name', req: true, y: 'steps|transportRequestUploadCTS|applicationName' }, { k: 'desc', t: 'Application Description', y: 'steps|transportRequestUploadCTS|applicationDescription' },
        { k: 'trm', t: 'Configuration Mode of Transport Request ID', ty: 'sel', opts: [['editor', 'Job Editor'], ['file', 'File in Source Repository'], ['commit', 'Git Commit Message']], def: 'editor' }, { k: 'tr', t: 'Transport Request ID', req: true, ph: 'AH7K900034', when: (c, v) => v.trm === 'editor' || !v.trm, y: 'steps|transportRequestUploadCTS|transportRequestId' }] }] },
    is: { t: 'SAP Integration Suite Artifacts', v: '1.0', file: '.pipeline/config.yml', d: 'Uploads, deploys and tests integration flows of SAP Integration Suite.', stages: [
      { k: 'general', t: 'General Parameters', cfg: true, f: [{ k: 'flow', t: 'Flow ID', req: true, hint: 'The ID of the integration flow, in the package under Artifacts', y: 'general|integrationFlowId' }, { k: 'api', t: 'Design Time Authentication', ty: 'cred', types: ['key'], req: true, hint: 'Service key of an SAP Process Integration Runtime instance of plan api', y: 'general|cpiApiServiceKeyCredentialsId' }] },
      { k: 'upload', t: 'Upload', sw: true, d: 'Imports the content of the integration flow from your repository to SAP Integration Suite.', y: 'stages|uploadStage|enabled', adv: 'service|stages|uploadStage', f: [{ k: 'pkg', t: 'Package ID', hint: 'Not needed when the integration flow exists on the tenant', y: 'steps|integrationArtifactUpload|packageId' }] },
      { k: 'deploy', t: 'Deploy', sw: true, d: 'Deploys the integration flow.', y: 'stages|deployStage|enabled', adv: 'service|stages|deployStage' },
      { k: 'test', t: 'Integration Test', sw: true, d: 'Sends a message that starts the integration flow.', y: 'stages|integrationTestStage|enabled', adv: 'service|stages|integrationTestStage', f: [{ k: 'ct', t: 'Content Type', ty: 'combo', opts: ['application/json', 'application/xml', 'text/xml', 'text/plain'], y: 'steps|integrationArtifactTriggerIntegrationTest|contentType' }, { k: 'body', t: 'Message Body File Path', ph: 'integrationTest/messageBody', y: 'steps|integrationArtifactTriggerIntegrationTest|messageBodyPath' }, { k: 'rt', t: 'Runtime Authentication', ty: 'cred', types: ['key'], req: true, hint: 'Service key of an SAP Process Integration Runtime instance of plan integration-flow', y: 'steps|integrationArtifactTriggerIntegrationTest|iFlowServiceKeyCredentialsId' }] }] },
    kyma: { t: 'Kyma Runtime', v: '1.0', file: '.pipeline/config.yml', d: 'Builds container images and deploys them with a Helm chart to a Kyma cluster.', stages: [
      { k: 'general', t: 'Connection Details', cfg: true, f: [{ k: 'chart', t: 'Chart Path', req: true, ph: 'chart', y: 'general|chartPath' }, { k: 'imgs', t: 'Container Images', ty: 'rows', req: true, y: 'steps|cnbBuild|multipleImages', dlg: 'Add Container Image', cols: [{ k: 'containerImageName', t: 'Container Image Name', req: true, ph: 'my-org/service-desk-srv' }, { k: 'path', t: 'Project Subdirectory Path', req: true, ph: 'gen/srv' }, { k: 'containerImageTag', t: 'Container Image Tag', ph: 'latest' }, { k: 'tagPath', t: 'Helm Value Tag Path', ph: 'srv.image.tag' }, { k: 'repoPath', t: 'Helm Value Repository Path', ph: 'srv.image.repository' }] }] },
      { k: 'build', t: 'Build', must: true, d: 'Builds the project and its container images. Mandatory.', adv: 'service|stages|Build', f: [TOOL('general|buildTool'), VER('service|buildToolVersion'), { k: 'reg', t: 'Container Registry URL', req: true, ph: 'https://my.registry.url.com', y: 'steps|cnbBuild|containerRegistryUrl' }, { k: 'regc', t: 'Container Registry Credential', ty: 'cred', types: ['registry'], req: true, y: 'steps|cnbBuild|dockerConfigJsonCredentialsId' }], s: [LINT('steps|npmExecuteLint', true, 'stages|Build|npmExecuteLint'), { k: 'helm', t: 'Helm Dependency Update', sw: true, y: 'steps|buildExecute|helmExecute', f: [{ k: 'creds', t: 'Helm Repository Credentials', ty: 'rows', dlg: 'Add Helm Repository Credentials', cols: [{ k: 'name', t: 'Name', req: true }, { k: 'url', t: 'URL', req: true }, { k: 'cred', t: 'Credentials', types: ['basic'], req: true }] }] }] },
      { k: 'tests', t: 'Additional Unit Tests', sw: true, when: js, d: 'Runs the tests that you have written.', y: 'stages|Additional Unit Tests|npmExecuteScripts', adv: 'service|stages|Additional Unit Tests', f: [{ k: 'script', t: 'npm Script', req: true, ph: 'test', one: true, y: 'steps|npmExecuteScripts|runScripts' }] },
      { k: 'accept', t: 'Acceptance', d: 'Runs automated end-to-end acceptance tests.', adv: 'service|stages|Acceptance', s: [kymaDeploy('Acceptance'), wdio('steps|npmExecuteEndToEndTests', 'stages|Acceptance|npmExecuteEndToEndTests', true, ['runScript', 'baseUrl', 'credentialsId'])] },
      { k: 'comply', t: 'Compliance', d: 'Runs automated code quality and security checks.', adv: 'service|stages|Compliance', s: [{ k: 'sonar', t: 'SonarQube Scan', sw: true, y: 'stages|Compliance|sonarExecuteScan', f: sonarF('steps|sonarExecuteScan', 'sonarTokenCredentialsId', 'service|cloudConnectors|sonarExecuteScan|credentialId') }] },
      { k: 'release', t: 'Release', d: 'Releases the changes to the Kyma cluster.', adv: 'service|stages|Release', s: [kymaDeploy('Release')] }] },
    gcts: { t: 'gCTS for ABAP Development', v: '1.0', d: 'Deploys the commits of a gCTS repository to an ABAP system and runs ATC checks and ABAP unit tests.', stages: [
      { k: 'general', t: 'Connection Details', cfg: true, f: [{ k: 'client', t: 'Target ABAP System Client', req: true, ph: '100' }, { k: 'url', t: 'Target ABAP System URL', req: true, ph: 'https://<host>:<port>' }, { k: 'cred', t: 'ABAP System Credential', ty: 'cred', types: ['basic'], req: true }, { k: 'cc', t: 'Cloud Connector', ty: 'cred', types: ['cc'] }, { k: 'repo', t: 'gCTS Repository ID', req: true, hint: 'The identifier in the gCTS app, not the name of the repository in this service' }] },
      { k: 'deploy', t: 'Deploy', must: true, d: 'Deploys the commit to the ABAP system. Mandatory.', f: [{ k: 'back', t: 'Rollback to Previous Commit on Failure', ty: 'check' }] },
      { k: 'atc', t: 'Run ATC Checks', plus: true, d: 'Runs the ABAP Test Cockpit checks.', f: [{ k: 'back', t: 'Rollback to Previous Commit on Failure', ty: 'check' }] }, { k: 'aunit', t: 'Run ABAP Unit Tests', plus: true, d: 'Runs the ABAP unit tests.', f: [{ k: 'back', t: 'Rollback to Previous Commit on Failure', ty: 'check' }] }] },
  };

  /* ---------- the settings of a job ---------- */
  const clone = o => JSON.parse(JSON.stringify(o)); const val = (x, ...a) => typeof x === 'function' ? x(...a) : x;
  const advNew = () => ({ first: '', last: '', creds: [], vars: [] });
  const fill = (f, c, v = {}) => { f.forEach(x => { if (v[x.k] === undefined && x.def !== undefined) v[x.k] = val(x.def, c, v); }); return v; };
  CI.stageNew = (sd, c) => ({ on: !!sd.must || !!sd.cfg, f: fill(sd.f || [], c), s: {}, a: advNew() });
  CI.stepNew = (sp0, c) => fill(sp0.f || [], c);
  CI.ctx = (pipe, stv) => ({ tool: PIPES[pipe].tool || ((stv.build || {}).f || {}).tool || 'mta' });
  CI.stagesNew = pipe => { const c = { tool: PIPES[pipe].tool || 'mta' }; return Object.fromEntries(PIPES[pipe].stages.map(s => [s.k, CI.stageNew(s, c)])); };
  CI.jobNew = () => ({ id: uid('cj'), name: '', desc: '', repo: '', branch: '', pipe: 'cf', on: true, days: 28, max: 10, mode: 'editor', st: CI.stagesNew('cf'), post: { cmd: '', creds: [], vars: [] }, notif: { on: false, cred: '', tag: '' }, timed: [], builds: [], seq: 0, at: now(), changed: Date.now() });
  CI.shown = (x, c, v) => !x.when || !!x.when(c, v || {});
  // is something to do in this stage?
  CI.active = (pipe, sd, v, c) => { if (!CI.shown(sd, c)) return false; if (sd.cfg) return false; if (sd.must) return true; if (sd.sw || sd.plus) return !!v.on; return (sd.s || []).some(p => v.s[p.k] && CI.shown(p, c)) || !!(v.a.first || v.a.last); };
  // errors of a job: { path: text }, path = name | repo | branch | days | max | <stage>.<field> | <stage>.<step>.<field>
  CI.jobErrors = (sa, j) => {
    const T = CI.T(sa); const e = {}; if (!j.name) e.name = 'Enter a job name'; else if (!/^[\w.-]+$/.test(j.name)) e.name = 'Use letters, digits, hyphens, underscores and dots'; else if (T.jobs.some(x => x.id !== j.id && x.name === j.name)) e.name = `A job with the name ${j.name} exists already`;
    if (!CI.repo(sa, j.repo)) e.repo = 'Select a repository'; if (!j.branch) e.branch = 'Enter a branch'; if (!(j.days >= 1 && j.days <= 28)) e.days = 'Choose a value between 1 and 28'; if (!(j.max >= 1 && j.max <= 99)) e.max = 'Choose a value between 1 and 99';
    if (j.notif.on && !CI.cred(sa, j.notif.cred)) e['notif.cred'] = 'Select a service key';
    if (j.mode !== 'editor') return e;
    // additional credentials and variables: { n (name), c (credential) or v (value) }
    const own = (a, p) => ['creds', 'vars'].forEach(k => a[k].forEach((y, i) => { const q = `${p}.${k}.${i}`; if (!y.n) e[`${q}.n`] = 'Enter a name'; else if (/\W/.test(y.n)) e[`${q}.n`] = 'Use only letters, digits, and underscores'; if (k === 'creds' && !CI.cred(sa, y.c)) e[`${q}.c`] = y.c ? `The credential ${y.c} does not exist` : 'Select a credential'; }));
    const c = CI.ctx(j.pipe, j.st); const chk = (f, v, p) => (f || []).forEach(x => { if (!CI.shown(x, c, v)) return; const w = v[x.k]; const none = x.ty === 'rows' || x.ty === 'list' ? !(w || []).length : !String(w === undefined ? '' : w).trim(); if (x.req && none) e[`${p}.${x.k}`] = x.ty === 'cred' ? 'Select a credential' : x.ty === 'rows' ? 'Add at least one entry' : 'Enter a value'; else if (!none && x.ty === 'cred' && !CI.cred(sa, w)) e[`${p}.${x.k}`] = `The credential ${w} does not exist`; else if (!none && x.check && x.check(w)) e[`${p}.${x.k}`] = x.check(w); });
    PIPES[j.pipe].stages.forEach(sd => { if (!CI.shown(sd, c)) return; const v = j.st[sd.k]; if (sd.cfg || sd.must || v.on) chk(sd.f, v.f, sd.k); (sd.s || []).forEach(p => { if (v.s[p.k] && CI.shown(p, c)) chk(p.f, v.s[p.k], `${sd.k}.${p.k}`); }); if (sd.adv && (sd.must || v.on || !(sd.sw || sd.plus))) own(v.a, `${sd.k}.a`); });
    if (PIPES[j.pipe].post && j.post.cmd) own(j.post, 'post'); return e;
  };

  /* ---------- the configuration file ---------- */
  const path = y => y.split('|'); const getP = (o, y) => path(y).reduce((x, k) => x && typeof x === 'object' ? x[k] : undefined, o);
  const setP = (o, y, v) => { const p = path(y); p.slice(0, -1).reduce((x, k) => (x[k] = x[k] && typeof x[k] === 'object' ? x[k] : {}), o)[p[p.length - 1]] = v; };
  const helmSet = l => l.flatMap(x => [x.src === 'file' ? '--set-file' : '--set', `${x.path}=${x.val}`]);
  const helmGet = l => { const out = []; for (let i = 0; i < l.length; i++) if (/^--set(-file|-string)?$/.test(l[i])) { const [p, ...v] = String(l[++i] || '').split('='); out.push({ path: p, val: v.join('='), src: /file/.test(l[i - 1]) ? 'file' : 'literal' }); } return out; };
  const outV = (x, v) => x.k === 'vals' ? helmSet(v) : x.k === 'imgs' ? v.map(r => Object.fromEntries(Object.entries(r).filter(([k, w]) => w && !/^(tagPath|repoPath)$/.test(k)))) : x.one ? [v] : v;
  const ADV = { cf: ['_additional|credentialVariables', '_additional|stringVariables', 'valueSource'], other: ['credentialVariables', 'stringVariables', 'credentialId'] };
  // the settings as the object of the configuration file, and its YAML text
  CI.toObj = j => {
    const P = PIPES[j.pipe]; const o = {}; const c = CI.ctx(j.pipe, j.st); const K = j.pipe === 'cf' ? ADV.cf : ADV.other; Object.entries(P.fix || {}).forEach(([y, v]) => setP(o, y, v));
    const put = (f, v) => (f || []).forEach(x => { const w = v[x.k]; if (!x.y || !CI.shown(x, c, v) || w === undefined || w === '' || (Array.isArray(w) && !w.length)) return; setP(o, x.y, outV(x, w)); });
    P.stages.forEach(sd => {
      if (!CI.shown(sd, c)) return; const v = j.st[sd.k]; const on = sd.cfg || sd.must || v.on; if (sd.sw && sd.y) { if (v.on) setP(o, sd.y, true); else if (j.pipe === 'cf') setP(o, sd.y, false); } if (on) put(sd.f, v.f);
      (sd.s || []).forEach(p => { const w = v.s[p.k]; if (!w || !CI.shown(p, c)) return; if (p.sw) setP(o, p.y, true); put(p.f, w); if (p.k === 'lint' && !p.sw && getP(o, p.y) === undefined) setP(o, p.y, { failOnError: false }); });
      if (!sd.adv) return; if (v.a.first) setP(o, `${sd.adv}|runFirst|command`, v.a.first); if (v.a.last) setP(o, `${sd.adv}|runLast|command`, v.a.last);
      if (v.a.creds.length) setP(o, `${sd.adv}|${K[0]}`, v.a.creds.map(x => ({ name: x.n, [K[2]]: x.c }))); if (v.a.vars.length) setP(o, `${sd.adv}|${K[1]}`, v.a.vars.map(x => ({ name: x.n, value: x.v })));
    });
    if (j.pipe === 'kyma') { const m = {}; ((j.st.general.f.imgs) || []).forEach(r => { if (r.repoPath) m[r.repoPath] = `image.${r.containerImageName}.repository`; if (r.tagPath) m[r.tagPath] = `image.${r.containerImageName}.tag`; }); if (Object.keys(m).length) setP(o, 'steps|kubernetesDeploy|valuesMapping', m); setP(o, 'steps|buildExecute|cnbBuild', true); }
    if (P.post && j.post.cmd) { const y = 'lifeCycle|afterAllStages'; setP(o, `${y}|command`, j.post.cmd); if (j.post.creds.length) setP(o, `${y}|credentialVariables`, j.post.creds.map(x => ({ name: x.n, valueSource: x.c }))); if (j.post.vars.length) setP(o, `${y}|stringVariables`, j.post.vars.map(x => ({ name: x.n, value: x.v }))); }
    return o;
  };
  CI.yaml = j => '---\n' + IS.yamlOut(CI.toObj(j)).replace(/\s*$/, '\n');
  // reads a configuration file: { st, post, unknown: [paths] }
  CI.fromObj = (pipe, o) => {
    const P = PIPES[pipe]; const stv = CI.stagesNew(pipe); const known = new Set(Object.keys(P.fix || {})); const K = pipe === 'cf' ? ADV.cf : ADV.other; const list = v => Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v];
    const tool = getP(o, pipe === 'cf' ? 'stages|build|buildTool' : 'general|buildTool'); const c = { tool: P.tool || (VERS[tool] ? tool : 'mta') };
    const take = (f, v) => (f || []).forEach(x => { if (!x.y) return; known.add(x.y); let w = getP(o, x.y); if (w === undefined || w === null) return; if (x.one) w = list(w)[0]; else if (x.k === 'vals') w = helmGet(list(w)); else if (x.ty === 'list' || x.ty === 'rows') w = list(w); else if (x.ty !== 'check') w = String(w); v[x.k] = w; });
    const adv = (y, a) => { [`${y}|runFirst|command`, `${y}|runLast|command`, `${y}|${K[0]}`, `${y}|${K[1]}`].forEach(z => known.add(z)); a.first = String(getP(o, `${y}|runFirst|command`) || ''); a.last = String(getP(o, `${y}|runLast|command`) || ''); a.creds = list(getP(o, `${y}|${K[0]}`)).map(x => ({ n: x.name, c: x[K[2]] })); a.vars = list(getP(o, `${y}|${K[1]}`)).map(x => ({ n: x.name, v: String(x.value) })); };
    P.stages.forEach(sd => {
      const v = stv[sd.k]; if (sd.sw && sd.y) { known.add(sd.y); v.on = getP(o, sd.y) === true; } take(sd.f, v.f); if (sd.k === 'build') { const x = sd.f.find(y => y.k === 'ver'); if (x && getP(o, x.y) === undefined) v.f.ver = VERS[c.tool][0][0]; }
      (sd.s || []).forEach(p => { const w = getP(o, p.y); if (p.sw) known.add(p.y); if (p.sw ? w === true : w && typeof w === 'object') { v.s[p.k] = CI.stepNew(p, c); } take(p.f, v.s[p.k] || {}); });
      if (sd.adv) adv(sd.adv, v.a);
    });
    const post = { cmd: '', creds: [], vars: [] }; if (P.post) { const y = 'lifeCycle|afterAllStages'; [`${y}|command`, `${y}|credentialVariables`, `${y}|stringVariables`].forEach(z => known.add(z)); post.cmd = String(getP(o, `${y}|command`) || ''); post.creds = list(getP(o, `${y}|credentialVariables`)).map(x => ({ n: x.name, c: x.valueSource })); post.vars = list(getP(o, `${y}|stringVariables`)).map(x => ({ n: x.name, v: String(x.value) })); }
    ['steps|kubernetesDeploy|valuesMapping', 'steps|buildExecute', 'steps|helmExecute', 'steps|artifactPrepareVersion', 'stages|Additional Unit Tests|karmaExecuteTests'].forEach(z => known.add(z));
    const unknown = []; const walk = (x, p) => { const y = p.join('|'); if (known.has(y)) return; const inner = [...known].some(z => z.startsWith(y + '|')); if (!inner) { unknown.push(p.join('.')); return; } if (x && typeof x === 'object' && !Array.isArray(x)) Object.entries(x).forEach(([k, w]) => walk(w, p.concat(k))); };
    Object.entries(o && typeof o === 'object' ? o : {}).forEach(([k, v]) => walk(v, [k])); return { st: stv, post, unknown };
  };

  /* ---------- branch patterns and timed triggers ---------- */
  CI.multi = p => /[*?]/.test(p);
  CI.match = (p, b) => new RegExp('^' + String(p).split(/(\*\*|\*|\?)/).map(x => x === '**' ? '.*' : x === '*' ? '[^/]+' : x === '?' ? '[^/]' : x.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('') + '$').test(b);
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  // a cron pattern: { err } or { next(date) → the next time (UTC) }
  CI.cron = expr => {
    const f = String(expr || '').trim().split(/\s+/); if (f.length !== 5) return { err: 'Enter five fields: minute, hour, day of the month, month, day of the week' };
    const R = [['minute', 0, 59], ['hour', 0, 23], ['day of the month', 1, 31], ['month', 1, 12], ['day of the week', 0, 7]]; const sets = [];
    for (let i = 0; i < 5; i++) {
      const [n, lo, hi] = R[i]; const num = s => { const names = i === 3 ? MON : i === 4 ? DOW : []; const k = names.indexOf(s.toLowerCase()); return k >= 0 ? k + (i === 3 ? 1 : 0) : /^\d+$/.test(s) ? +s : NaN; }; const set = new Set();
      for (const part of f[i].split(',')) {
        const m = /^(\*|[a-z0-9]+(?:-[a-z0-9]+)?)(?:\/(\d+))?$/i.exec(part); if (!m) return { err: `The value ${part} of the field ${n} is not valid` };
        const [a, z] = m[1] === '*' ? [lo, hi === 7 ? 6 : hi] : m[1].split('-').map(num); const end = z === undefined ? (m[2] ? hi : a) : z; if (!(a >= lo && end <= hi && a <= end)) return { err: `The field ${n} takes values from ${lo} to ${hi}` }; if (m[2] !== undefined && +m[2] < 1) return { err: `The step of the field ${n} must be 1 or more` };
        for (let k = a; k <= end; k += +(m[2] || 1)) set.add(i === 4 && k === 7 ? 0 : k);
      }
      sets.push(set);
    }
    const [mi, ho, dom, mo, dow] = sets; const anyD = f[2] === '*', anyW = f[4] === '*'; const day = d => mo.has(d.getUTCMonth() + 1) && (anyD && anyW ? true : anyD ? dow.has(d.getUTCDay()) : anyW ? dom.has(d.getUTCDate()) : dom.has(d.getUTCDate()) || dow.has(d.getUTCDay()));
    const mins = [...mi].sort((a, b) => a - b), hrs = [...ho].sort((a, b) => a - b);
    return { next: from => { const s = new Date(from); s.setUTCSeconds(0, 0); s.setUTCMinutes(s.getUTCMinutes() + 1); for (let k = 0; k < 1500; k++) { const d = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate() + k)); if (!day(d)) continue; for (const h of hrs) for (const m of mins) { const t = d.getTime() + (h * 60 + m) * 6e4; if (t >= s.getTime()) return new Date(t); } } return null; } };
  };

  /* ---------- webhooks ---------- */
  CI.HOOKS = [['github', 'GitHub'], ['gitlab', 'GitLab'], ['azure', 'Azure Repos'], ['bitbucket_server', 'Bitbucket Server'], ['bitbucket_cloud', 'Bitbucket Cloud']];
  CI.payloadUrl = (sa, r) => `https://cicd-service.cfapps.${sa.region}.hana.ondemand.com/v2/${r.hook.type}_events/tenant/${sa.saId || sa.id}/webhook/${r.hook.id}`;
  GH.receivers.push((url, q) => {
    const m = /^https:\/\/cicd-service\.cfapps\.([\w-]+)\.hana\.ondemand\.com(\/.*)?$/.exec(String(url).trim()); if (!m) return null;
    const p = /^\/v2\/(\w+?)_events\/tenant\/([\w-]+)\/webhook\/([\w-]+)\/?$/.exec(m[2] || ''); const sa = p && CI.subs().find(x => (x.saId || x.id) === p[2] && x.region === m[1]); const r = sa && CI.T(sa).repos.find(x => x.hook && x.hook.id === p[3] && x.hook.type === p[1]);
    if (!r) return { status: 404, text: 'Not Found' }; if (!/^application\/json/.test(q.headers['Content-Type'] || '')) return { status: 415, text: 'Unsupported Media Type: the content type of the webhook must be application/json' };
    const c = CI.cred(sa, r.hook.cred); if (!c) return { status: 500, text: 'The webhook credential does not exist' }; if (q.headers['X-Hub-Signature-256'] !== 'sha256=' + GH.hmac(c.v.secret, q.body)) return { status: 401, text: q.headers['X-Hub-Signature-256'] ? 'Unauthorized: the signature does not match the secret of the webhook credential' : 'Unauthorized: the delivery has no signature. Enter the secret in the webhook.' };
    if (q.event === 'ping') return { status: 200, text: 'pong' }; if (q.event !== 'push') return { status: 200, text: `Event ${q.event} ignored` }; if (!r.hook.on) return { status: 200, text: 'The webhook event receiver is switched off: no build' };
    if (GH.key(((q.payload || {}).repository || {}).clone_url) !== GH.key(r.url)) return { status: 200, text: 'The event belongs to another repository: no build' };
    const branch = String((q.payload || {}).ref || '').replace(/^refs\/heads\//, ''); if (!branch || (q.payload || {}).deleted) return { status: 200, text: 'No build' };
    const jobs = CI.T(sa).jobs.filter(j => j.repo === r.id && j.on && CI.match(j.branch, branch)); jobs.forEach(j => CI.trigger(sa, j, { branch, commit: q.payload.after, by: 'webhook' }));
    return { status: 200, text: jobs.length ? `Build started: ${jobs.map(j => `${j.name} #${j.seq}`).join(', ')}` : `No enabled job for branch ${branch}` };
  });

  /* ---------- builds ---------- */
  CI.ST = { waiting: 'Waiting', deferred: 'Deferred', running: 'In Progress', aborted: 'Aborted', error: 'Error', infra: 'Infrastructure Error', timeout: 'Timeout', success: 'Success' };
  CI.done = b => !['waiting', 'deferred', 'running'].includes(b.st);
  CI.trigger = (sa, j, o) => { const b = { id: guid(), n: ++j.seq, branch: o.branch, commit: o.commit || '', by: o.by || 'manual', of: o.of || 0, at: now(), st: 'waiting', ms: 0, stages: [] }; j.builds.unshift(b); save(); setTimeout(pump, 30); if (CI.onBuild) CI.onBuild(j, b, false); return b; };
  const allBuilds = () => Object.entries(st().t).flatMap(([id, T]) => { const sa = S.subaccounts.find(x => x.id === id); return sa ? T.jobs.flatMap(j => j.builds.map(b => ({ sa, j, b }))) : []; });
  let cur = null; // the running build: { b, stop }
  const HB = 'mybtp-cicd'; const beat = () => { try { return +localStorage.getItem(HB) || 0; } catch (e) { return 0; } };
  function pump() {
    if (cur) return; const l = allBuilds().filter(x => x.b.st === 'waiting').sort((a, b) => a.b.at.localeCompare(b.b.at)); if (!l.length) return; const x = l[0];
    cur = { b: x.b, stop: null }; const id = setInterval(() => { try { localStorage.setItem(HB, String(Date.now())); } catch (e) { /* no storage */ } }, 1000);
    run(x.sa, x.j, x.b).catch(e => { console.error(e); x.b.st = 'infra'; x.b.stages.forEach(s => { if (s.st === 'IN PROGRESS') { s.st = 'INFRASTRUCTURE ERROR'; s.log.push(`error internal - ${e.message}`); } }); }).then(() => { clearInterval(id); try { localStorage.removeItem(HB); } catch (e) { /* no storage */ } cur = null; retain(x.j); save(); tell(x.j, x.b, true); pump(); });
  }
  CI.cancel = (j, b) => { if (b.st === 'waiting' || b.st === 'deferred') { b.st = 'aborted'; save(); return; } if (cur && cur.b === b && cur.stop) cur.stop(new Err('abort', 'The build was cancelled')); };
  CI.drop = (j, b) => { if (!CI.done(b)) CI.cancel(j, b); j.builds = j.builds.filter(x => x !== b); save(); };
  // old builds go, and the logs of older ones get shorter (the browser keeps everything)
  function retain(j) { const lim = Date.now() - j.days * 864e5; j.builds = j.builds.filter((b, i) => !CI.done(b) || (i < j.max && Date.parse(b.at) > lim)); j.builds.slice(3).forEach(b => b.stages.forEach(s => { if (s.log.length > 60) s.log = [`... ${s.log.length - 60} older lines are not kept`].concat(s.log.slice(-60)); })); }
  CI.retain = retain;
  // the open page redraws its builds
  let lastTell = 0; const tell = (j, b, end) => { if (!end && Date.now() - lastTell < 250) return; lastTell = Date.now(); if (CI.onBuild) CI.onBuild(j, b, !!end); };
  class Err extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }
  const fail = (m, kind = 'error') => { throw new Err(kind, m); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const LIMIT = 12e4; // a command that runs longer than two minutes counts as a timeout

  // one line of the log; the values of credentials never get there
  const hide = (cx, s) => cx.mask.reduce((x, m) => x.split(m).join('****'), String(s).split(PROJ + '/').join('/workspace/'));
  const log = (cx, lvl, step, text) => { const s = cx.s; if (!s) return; hide(cx, text).split('\n').forEach(l => { s.log.push(`${lvl.padEnd(5)} ${step} - ${l.slice(0, 600)}`); }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400, '... older lines are not kept'); if (lvl === 'error' && cx.step !== step) { cx.step = step; notify(cx, 'build.log', 'ERROR', 'EXCEPTION', `Build step ${step} sends ERROR`, text, { 'cicd:stage': s.t, 'cicd:stepName': step, 'cicd:logLevel': 'error' }); } tell(cx.j, cx.b); };
  // runs a command line in the worker; its output goes to the log
  function sh(cx, step, line, o = {}) {
    if (!o.quiet) log(cx, 'info', step, `running command: ${o.show || line}`); let at = cx.t.lines.length; const flush = () => { const l = cx.t.lines; if (l.length < at) at = 0; while (at < l.length) { const x = l[at++]; if (x.c !== 'cmd') log(cx, x.c === 'err' && !o.soft ? 'error' : 'info', step, x.t); } };
    return new Promise((res, rej) => { const id = setInterval(flush, 150); const to = setTimeout(() => end(() => rej(new Err('timeout', `The command did not end within ${LIMIT / 1000} seconds: ${line}`))), LIMIT); const end = f => { clearInterval(id); clearTimeout(to); cx.off = null; flush(); f(); }; cx.off = e => { if (cx.t.busy) { const s = cx.t.busy.stop; cx.t.busy = null; if (s) try { s(); } catch (x) { /* already ended */ } } end(() => rej(e)); };
      cx.t.busy = null; cx.t.ask = null; BAS.term.sh(cx.sp, cx.t, line, ok => end(() => res(ok !== false))); if (cx.t.ask) { cx.t.ask = null; end(() => rej(new Err('timeout', `The command waits for an input that nobody can give: ${line}`))); } });
  }
  const isPkg = (cx, d) => FS.isFile(cx.sp, d + '/package.json');
  const dirOf = (cx, desc, def, step) => { const f = FS.resolve(cx.root, desc || def); if (!FS.isFile(cx.sp, f)) fail(`could not find the build descriptor ${desc || def} in the repository`); return f.replace(/\/[^/]*$/, ''); };

  /* the worker: the files of the commit in a dev space of its own. Every stage starts with a clean checkout; the archive of
     the Build stage and the folder cloudcitransfer stay */
  function checkout(cx) { const keep = {}; if (cx.sp) Object.entries(cx.sp.fs).forEach(([f, v]) => { if (f.startsWith(cx.root + '/cloudcitransfer/') || (cx.sp.mtar || {})[f]) keep[f] = v; }); const mtar = (cx.sp || {}).mtar || {}; if (cx.sp) stopAll(cx);
    const sp = cx.sp = { id: 'ci:' + cx.b.id.slice(0, 8), name: 'CI/CD worker', ci: true, status: 'RUNNING', fs: {}, dirs: {}, nm: {}, terms: [], cf: {}, git: {}, mtar, ui: { tabs: [], cur: '', side: 'ci', open: {}, panel: '', buf: {} } }; FS.mkdir(sp, PROJ);
    Object.entries(cx.files).forEach(([f, v]) => FS.write(sp, cx.root + '/' + f, v)); Object.entries(keep).forEach(([f, v]) => FS.write(sp, f, v)); FS.mkdir(sp, cx.root + '/cloudcitransfer'); cx.t = { id: 'ci' + uid(), cwd: cx.root, lines: [], busy: null, ask: null, hist: [], env: {}, vars: {} }; sp.terms.push(cx.t); }
  const stopAll = cx => { (BAS.servers ? BAS.servers(cx.sp) : []).forEach(s => BAS.stopServer(cx.sp, s.port)); };
  const uiLink = cx => `https://${cx.sa.subdomain}.cicd.cfapps.${cx.sa.region}.hana.ondemand.com/ui/index.html#/${cx.j.name}/builds/${cx.b.n}`;
  const baseEnv = cx => { const e = { CI: 'true', SAPCID_API_SELF_LINK: `https://cicd-service.cfapps.${cx.sa.region}.hana.ondemand.com/v2/jobs/${cx.j.id}/builds/${cx.b.id}`, SAPCID_BUILD_CONFIG_JSON: JSON.stringify({ pipeline: PIPES[cx.j.pipe].t, branch: cx.b.branch }), SAPCID_BUILD_ID: cx.b.id, SAPCID_BUILD_NUMBER: String(cx.b.n), SAPCID_GIT_HEAD: cx.b.commit, SAPCID_GIT_REFERENCE: cx.b.branch, SAPCID_GIT_URL: cx.repo.url, SAPCID_JOB_NAME: cx.j.name, SAPCID_RESULT: cx.bad ? 'FAILURE' : 'SUCCESS', SAPCID_PIPELINE: PIPES[cx.j.pipe].t, SAPCID_PIPELINE_VERSION: PIPES[cx.j.pipe].v, SAPCID_TARGET_BRANCH: cx.b.branch, SAPCID_UI_SELF_LINK: uiLink(cx) };
    return Object.assign(e, { GIT_URL: cx.repo.url, GIT_BRANCH: cx.b.branch, CLOUDCI_GIT_COMMIT: cx.b.commit, CLOUDCI_PIPELINE_ENV_JSON: e.SAPCID_BUILD_CONFIG_JSON, BUILD_ID: cx.b.id, RESULT: e.SAPCID_RESULT, JOB_NAME: cx.j.name, PIPELINE: e.SAPCID_PIPELINE, PIPELINE_VERSION: e.SAPCID_PIPELINE_VERSION }); };
  function credOf(cx, name, types, what) { const c = name && CI.cred(cx.sa, name); if (!c) fail(name ? `The credential ${name} does not exist in SAP Continuous Integration and Delivery` : `No credential is selected for ${what}`); if (types && !types.includes(c.type)) fail(`The credential ${name} has the type ${CI.CT[c.type].t}; ${what} needs ${types.map(t => CI.CT[t].t).join(' or ')}`); ['password', 'secret'].forEach(k => { const v = c.v[k]; if (v && v.length > 3 && !cx.mask.includes(v)) cx.mask.push(v); }); return c; }
  function envOf(cx, a) {
    const e = baseEnv(cx); a.vars.forEach(x => { e[x.n] = x.v; });
    a.creds.forEach(x => { const c = credOf(cx, x.c, null, 'an additional credential'); const v = c.v; if (c.type === 'basic') { e[x.n + '_user'] = v.user; e[x.n + '_password'] = v.password; } else if (c.type === 'basicIdp') e[x.n] = JSON.stringify({ username: v.user, password: v.password, origin: v.origin }); else if (c.type === 'cc') e[x.n] = 'http://connectivityproxy.internal.cf.' + cx.sa.region + '.hana.ondemand.com:20003'; else if (CI.CT[c.type].f.length === 1) { e[x.n] = v[CI.CT[c.type].f[0][0]]; if (c.type === 'key') { const j = JSON.parse(v.json); ['clientsecret', 'password'].forEach(k => { if (typeof j[k] === 'string' && j[k].length > 3) cx.mask.push(j[k]); }); } } });
    return e;
  }

  // one stage: opt = { k, t, v (its settings), skip, fn }
  async function stage(cx, o) {
    const s = { k: o.k, t: o.t, st: 'IN PROGRESS', at: now(), ms: 0, log: [] }; cx.b.stages.push(s); cx.s = s; cx.step = ''; const t0 = Date.now(); tell(cx.j, cx.b);
    if (o.skip) { await wait(40); s.st = 'SKIPPED'; s.ms = Date.now() - t0; s.log.push(o.skip === true ? 'info  stage - Nothing is configured for this stage' : `info  stage - ${o.skip}`); return; }
    notify(cx, 'build.stage.start', 'INFO', 'NOTIFICATION', `Stage ${o.t} has started`, `Stage ${o.t} has started`, { 'cicd:stage': o.t });
    try {
      const a = (o.v || {}).a || { first: '', last: '', creds: [], vars: [] }; if (cx.files) { checkout(cx); cx.t.env = envOf(cx, a); }
      if (a.first && !(await sh(cx, 'runFirst', a.first))) fail('the additional command at the start of the stage failed'); await o.fn(cx, o.v || {}); if (a.last && !(await sh(cx, 'runLast', a.last))) fail('the additional command at the end of the stage failed'); s.st = 'SUCCESS';
    } catch (e) { const k = e.kind || 'error'; if (!e.kind) console.error(e); log(cx, k === 'abort' ? 'info' : 'error', cx.name || 'stage', e.message); s.st = { abort: 'ABORTED', infra: 'INFRASTRUCTURE ERROR', timeout: 'TIMEOUT' }[k] || 'ERROR'; cx.bad = { kind: k, stage: o.t }; }
    s.ms = Date.now() - t0; cx.name = ''; if (cx.sp) stopAll(cx); if (!cx.bad || cx.bad.kind !== 'abort') notify(cx, 'build.stage.end', s.st === 'SUCCESS' ? 'INFO' : 'ERROR', s.st === 'SUCCESS' ? 'NOTIFICATION' : 'EXCEPTION', `Stage ${o.t} has finished with ${s.st}`, `Stage ${o.t} has finished with ${s.st}`, { 'cicd:stage': o.t }); save(); tell(cx.j, cx.b);
  }
  // events for SAP Alert Notification service; the last ones are kept for the learning notes of the job
  function notify(cx, type, severity, category, subject, body, tags) {
    const n = cx.j.notif; if (!n || !n.on) return; const c = CI.cred(cx.sa, n.cred); let ok = false; try { ok = S.subaccounts.some(sa => sa.insts.some(i => i.svc === 'alert-notification' && (i.keys || []).some(k => k.json && k.json.clientid && JSON.parse(c.v.json).clientid === k.json.clientid))); } catch (e) { ok = false; }
    const T = CI.T(cx.sa); T.ev = [{ at: now(), ok, eventType: type, severity, category, subject, body: hide(cx, body).slice(0, 300), tags: Object.assign({ 'ans:correlationId': cx.b.id, 'ans:sourceEventId': cx.b.id, 'cicd:issuer': 'SAP Continuous Integration and Delivery' }, tags || {}, n.tag ? { 'cicd:custom': n.tag } : {}), resource: { resourceName: cx.j.name, resourceType: PIPES[cx.j.pipe].t, resourceInstance: cx.b.id } }].concat(T.ev || []).slice(0, 40);
  }

  async function run(sa, j, b) {
    const T0 = Date.now(); const P = PIPES[j.pipe]; const cx = { sa, j, b, repo: CI.repo(sa, j.repo) || { url: '' }, mask: [], bad: null, s: null, sp: null }; b.st = 'running'; b.start = now(); b.stages = []; save(); tell(j, b);
    cur.stop = e => { cx.halt = e; if (cx.off) cx.off(e); }; const live = f => async (c, v) => { if (cx.halt) throw cx.halt; await f(c, v); if (cx.halt) throw cx.halt; }; const tick = setInterval(() => { b.ms = Date.now() - T0; tell(j, b); }, 1000);
    notify(cx, 'build.start', 'INFO', 'NOTIFICATION', 'Build has started', 'Build has started'); let cfg = null;
    try {
      await stage(cx, { k: 'init', t: 'Init', fn: live(async () => { await clone0(cx); cfg = settings(cx); }) });
      const c = cfg && CI.ctx(j.pipe, cfg.st); for (const sd of P.stages) { if (sd.cfg) continue; if (cx.bad) { cx.b.stages.push({ k: sd.k, t: sd.t, st: 'SKIPPED', at: now(), ms: 0, log: [`info  stage - Skipped because the stage ${cx.bad.stage} did not succeed`] }); continue; } const v = cfg.st[sd.k]; await stage(cx, { k: sd.k, t: sd.t, v, skip: !CI.active(j.pipe, sd, v, c), fn: live((x, w) => RUN[j.pipe][sd.k](x, w, c, cfg.st)) }); }
      if (P.post && cfg && cfg.post.cmd && !(cx.bad && cx.bad.kind === 'abort')) { const was = cx.bad; await stage(cx, { k: 'post', t: 'Post-Execution', v: { a: { first: '', last: '', creds: cfg.post.creds, vars: cfg.post.vars } }, fn: live(async x => { x.name = 'finalCommand'; if (!(await sh(x, 'finalCommand', cfg.post.cmd))) fail('the final command failed'); }) }); if (was) cx.bad = was; }
    } finally { clearInterval(tick); }
    b.st = !cx.bad ? 'success' : { abort: 'aborted', infra: 'infra', timeout: 'timeout' }[cx.bad.kind] || 'error'; b.ms = Date.now() - T0; b.bad = cx.bad ? cx.bad.stage : '';
    if (b.st !== 'aborted') notify(cx, 'build.end', b.st === 'success' ? 'INFO' : 'ERROR', b.st === 'success' ? 'NOTIFICATION' : 'EXCEPTION', `Build has finished with ${CI.ST[b.st]}${b.bad ? ` in stage ${b.bad}` : ''}`, `Build has finished with ${CI.ST[b.st]}`); save();
    if (window.PR) PR.emit('cicd-build', { job: j.name, n: b.n, branch: b.branch, commit: b.commit, by: b.by, st: b.st, bad: b.bad, pipe: j.pipe, stages: b.stages.map(s => [s.t, s.st]), deployed: b.deployed || null });
  }

  // Init: clone the repository and check out the commit
  async function clone0(cx) {
    const { sa, repo, b } = cx; cx.name = 'gitCheckout'; if (!repo.url) fail('The repository of this job does not exist any more'); const L = (t, l = 'info') => log(cx, l, 'gitCheckout', t); const url = repo.url; L(`Cloning repository ${url}`); await wait(250);
    const c = repo.cred ? credOf(cx, repo.cred, ['basic'], 'cloning a repository') : null; if (c) L(`using credential ${repo.cred} (user ${c.v.user})`); const host = (/^https?:\/\/([^/:]+)/.exec(url) || [])[1] || ''; if (repo.cc) { L(`using Cloud Connector credential ${repo.cc}`); reach(cx, url, repo.cc); fail(`fatal: unable to access '${url}': MyBTP has no Git server in the corporate network`, 'infra'); }
    if (host !== 'github.com') fail(`fatal: unable to access '${url}': Could not resolve host: ${host}\nMyBTP only has the practice copy of GitHub. Use a repository from there.`, 'infra');
    const r = GH.repo(url); const e = GH.readError(r, c && c.v.user, c && c.v.password); if (!c && e) fail(`fatal: could not read Username for 'https://github.com': No such device or address${r && r.priv ? '\nThe repository is private: select a credential with a personal access token.' : ''}`);
    if (e === 'auth') fail(`remote: Invalid username or token. Password authentication is not supported for Git operations.\nfatal: Authentication failed for '${url}'`); if (e === 'expired') fail(`remote: The personal access token has expired.\nfatal: Authentication failed for '${url}'`); if (e) fail(`remote: Repository not found.\nfatal: repository '${url}' not found${e === 'scope' ? '\nThe token has no scope repo, so GitHub hides the private repository.' : ''}`);
    const br = GH.branch(r, b.branch); if (!br) fail(`fatal: couldn't find remote ref refs/heads/${b.branch}`); let cm = br.commits[0]; if (b.commit) { cm = br.commits.find(x => x.id === b.commit); if (!cm) fail(`fatal: reference is not a tree: ${b.commit}`); } const files = cm === br.commits[0] ? br.files : GIT.filesOf(r, cm); if (!files) fail(`MyBTP does not keep the files of commit ${b.commit.slice(0, 7)} any more`, 'infra');
    b.commit = cm.id; b.msg = cm.msg.split('\n')[0].slice(0, 120); cx.commitMsg = cm.msg; cx.files = Object.fromEntries(Object.entries(files).filter(([f]) => !/^node_modules\//.test(f))); cx.root = `${PROJ}/${r.repo}`; L(`${Object.keys(cx.files).length} files received`); L(`Checking out Revision ${cm.id} (refs/remotes/origin/${b.branch})`); L(`Commit message: "${b.msg}"`);
  }
  // the settings of this build: from the job, or from the configuration file of the commit
  function settings(cx) {
    const { j } = cx; const P = PIPES[j.pipe]; if (j.mode === 'editor' || !P.file) return { st: clone(j.st), post: clone(j.post) }; cx.name = 'setupPipelineEnvironment'; const L = (l, t) => log(cx, l, 'setupPipelineEnvironment', t);
    const text = cx.files[P.file]; if (text === undefined) fail(`The configuration file ${P.file} does not exist on branch ${cx.b.branch}. The job reads its stages from the source repository.`); let o; try { o = IS.yaml(text); } catch (e) { fail(`${P.file} is not valid YAML: ${e.message}`); } if (!o || typeof o !== 'object') fail(`${P.file} is empty`);
    L('info', `Reading the stages from ${P.file}`); const r = CI.fromObj(j.pipe, o); r.unknown.forEach(u => L('warn', `${u} is not a parameter of this pipeline and is ignored`));
    const e = CI.jobErrors(cx.sa, Object.assign({}, j, { mode: 'editor', st: r.st, post: r.post })); Object.entries(e).filter(([k]) => /\./.test(k) && !/^notif/.test(k)).forEach(([k, t]) => { const y = yOf(j.pipe, k); fail(`${P.file}: ${y}: ${t}`); }); return r;
  }
  const yOf = (pipe, k) => { const [a, b, c] = k.split('.'); const sd = PIPES[pipe].stages.find(x => x.k === a); if (!sd || b === 'a') return `${sd ? (sd.adv || a).split('|').join('.') : 'lifeCycle.afterAllStages'}, additional credentials and variables`; const f = c ? sd.s.find(x => x.k === b).f.find(x => x.k === c) : sd.f.find(x => x.k === b); return (f.y || k).split('|').join('.'); };

  /* ---------- steps ---------- */
  const npmCi = async (cx, step, dir) => { cx.t.cwd = dir; if (!(await sh(cx, step, 'npm ci'))) fail('failed to install the dependencies: npm ci ended with an error'); };
  async function npmRun(cx, step, desc, script) {
    cx.name = step; const dir = dirOf(cx, desc, 'package.json', step); let pkg; try { pkg = JSON.parse(cx.sp.fs[dir + '/package.json']); } catch (e) { fail(`package.json is not valid JSON: ${e.message}`); } if (!script) fail('no script is configured');
    if (!(pkg.scripts || {})[script]) fail(`could not find any package.json file with script : [${script}]`); await npmCi(cx, step, dir); cx.sp.lastTest = null; const ok = await sh(cx, step, `npm run ${script}`); const n = cx.sp.lastTest; if (n) log(cx, n.fail ? 'error' : 'info', 'testsPublishResults', `${n.tests} tests, ${n.pass} passed, ${n.fail} failed${n.fail ? `: ${n.failed.join('; ')}` : ''}`); if (!ok) { cx.name = step; fail(`failed to run npm script ${script}: exit status 1`); }
  }
  async function build(cx, v, c) {
    const f = v.f; const tool = c.tool; const ver = (VERS[tool].find(x => x[0] === f.ver) || VERS[tool][0]); if (tool === 'maven') { cx.name = 'mavenBuild'; const d = dirOf(cx, f.desc, 'pom.xml'); cx.t.cwd = d; log(cx, 'info', 'mavenBuild', `Build tool: Maven (${ver[1]})`); fail('MyBTP has no Java runtime, so mvn can not run here. Use mta or npm for a Node.js project.', 'infra'); }
    if (tool === 'npm') { cx.name = 'npmExecuteScripts'; log(cx, 'info', 'npmExecuteScripts', `Build tool: npm (${ver[1]})`); const d = dirOf(cx, f.desc, 'package.json'); let pkg = {}; try { pkg = JSON.parse(cx.sp.fs[d + '/package.json']); } catch (e) { fail(`package.json is not valid JSON: ${e.message}`); } if (f.script) await npmRun(cx, 'npmExecuteScripts', f.desc, f.script); else { await npmCi(cx, 'npmExecuteScripts', d); if ((pkg.scripts || {}).build && !(await sh(cx, 'npmExecuteScripts', 'npm run build'))) fail('failed to run npm script build: exit status 1'); } cx.built = { tool, dir: d.slice(cx.root.length) }; }
    else { cx.name = 'mtaBuild'; const d = dirOf(cx, f.desc, 'mta.yaml'); cx.t.cwd = d; let Y; try { Y = IS.yaml(cx.sp.fs[d + '/mta.yaml'] || cx.sp.fs[FS.resolve(cx.root, f.desc || 'mta.yaml')]); } catch (e) { fail(`the build descriptor is not valid YAML: ${e.message}`); } log(cx, 'info', 'mtaBuild', `Build tool: Cloud MTA Build Tool (${ver[1]})`); const id = (Y || {}).ID; log(cx, 'info', 'mtaBuild', `"mta.yaml" file found in project sources: MTA ID ${id}, version ${(Y || {}).version}`);
      if (!(await sh(cx, 'mtaBuild', `mbt build --mtar ${id || 'app'}.mtar --platform CF`))) fail('the MTA build failed: exit status 1'); cx.mtar = Object.keys(cx.sp.mtar).pop(); log(cx, 'info', 'mtaBuild', `MTAR archive created: ${cx.mtar.slice(cx.root.length + 1)}`); cx.built = { tool, dir: '' }; }
    if (v.s.lint) await lint(cx, v.s.lint);
  }
  async function lint(cx, v) {
    cx.name = 'npmExecuteLint'; const L = (l, t) => log(cx, l, 'npmExecuteLint', t); const files = FS.files(cx.sp, cx.root); const src = Object.keys(files).filter(f => /\.[cm]?[jt]s$/.test(f) && !/\/(node_modules|gen|mta_archives)\//.test(f)); if (!src.length) { L('warn', 'the project has no JavaScript or TypeScript file, nothing to check'); return; }
    if (!BAS.lintConfig(files, cx.root)) { L('warn', 'the repository has no lint configuration file (for example eslint.config.mjs)'); if (v.fail) fail('the lint check needs a lint configuration file'); return; } L('info', 'running command: npx eslint . --format stylish'); const l = await BAS.lintFiles(files, cx.root); const e = l.filter(x => x.sev === 'error').length;
    BAS.lintText(l, cx.root).split('\n').forEach(t => { if (t.trim()) L(e ? 'error' : 'warn', t); }); if (!l.length) L('info', `${src.length} files checked, no problems`); if (e && v.fail) fail(`lint execution failed: ${e} ${e === 1 ? 'error' : 'errors'}. Please fix the errors or clear Fail on Error.`); if (e) L('info', 'Fail on Error is not selected: the build goes on');
  }
  async function malware(cx) {
    cx.name = 'malwareExecuteScan'; const what = cx.mtar ? cx.mtar.slice(cx.root.length + 1) : 'the project files'; log(cx, 'info', 'malwareExecuteScan', `Scanning file "${what}" for malware using service "SAP Malware Scanning"`); await wait(300);
    const hit = Object.entries(cx.files).find(([, v]) => String(v).includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')); if (hit) fail(`malware detected in ${hit[0]}: Win.Test.EICAR_HDB-1`); log(cx, 'info', 'malwareExecuteScan', `No malware detected (${Object.keys(cx.files).length} files). Scan engine: ClamAV`);
  }

  /* Cloud Foundry: sign in like cf login, then cf deploy or cf push */
  function cfLogin(cx, v) {
    const L = t => log(cx, 'info', 'cloudFoundryDeploy', t); const cr = credOf(cx, v.cred, CFC, 'the deployment to Cloud Foundry'); const api = String(v.api || '').trim().replace(/\/$/, ''); const user = cr.type === 'certIdp' ? cr.v.email : cr.v.user; const origin = cr.v.origin || 'sap.ids'; L(`Logging in to Cloud Foundry: cf login -a ${api} -o ${v.org} -s ${v.space} -u ${user} -p ****${origin === 'sap.ids' ? '' : ` --origin ${origin}`}`);
    const known = S.subaccounts.filter(s => s.cf && s.cf.api === api); if (!known.length) fail(`Get "${api}": dial tcp: lookup ${api.replace(/^https?:\/\//, '')}: no such host\nFAILED: the API endpoint is wrong. You find it in the cockpit, on the overview page of the subaccount.`); L(`API endpoint: ${api}`); L('Authenticating...'); known.forEach(s => C().cfEnsure && C().cfEnsure(s));
    const mem = s => (s.cf.members || []).concat(s.cf.spaces.flatMap(x => x.members || [])).some(m => m.email.toLowerCase() === user.toLowerCase() && (m.origin || 'sap.ids') === origin); if (!known.some(mem) && !(origin === 'sap.ids' && user.toLowerCase() === S.me.email.toLowerCase())) fail(`Credentials were rejected, please try again.\nFAILED: no org member ${user} with the origin ${origin} exists`); L('OK');
    const sa = known.find(s => s.cf.org === v.org); if (!sa) fail(`Organization '${v.org}' not found.\nFAILED`); const space = sa.cf.spaces.find(s => s.name === v.space); if (!space) fail(`Space '${v.space}' not found.\nFAILED`); L(`Targeted org ${v.org}.`); L(`Targeted space ${v.space}.`);
    const roles = (space.members || []).filter(m => m.email.toLowerCase() === user.toLowerCase() && (m.origin || 'sap.ids') === origin).flatMap(m => m.roles || []); if (!roles.includes('Space Developer')) fail(`You are not authorized to perform the requested action. The user ${user} needs the role Space Developer in space ${v.space}.\nFAILED`); L('Logged in successfully to Cloud Foundry'); return { sa, space, c: { api, user, org: v.org, space: v.space } };
  }
  // an MTA extension descriptor changes parameters and properties of modules and resources
  function withExt(cx, meta, list) {
    if (!list.length) return meta.mta; const Y = IS.yaml(meta.mta); const ids = [Y.ID]; const mix = (a, b) => { Object.entries(b || {}).forEach(([k, v]) => { a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? mix(a[k], v) : v; }); return a; };
    list.forEach(f => { const p = FS.resolve(cx.root, f); if (!FS.isFile(cx.sp, p)) fail(`Error: Could not find the extension descriptor ${f}`); let E; try { E = IS.yaml(cx.sp.fs[p]); } catch (e) { fail(`Error parsing the extension descriptor ${f}: ${e.message}`); } if (!E || !ids.includes(E.extends)) fail(`Error: The extension descriptor ${f} extends "${(E || {}).extends}", but the MTA is "${Y.ID}"`); ids.push(E.ID); Y.parameters = mix(Y.parameters || {}, E.parameters);
      ['modules', 'resources'].forEach(k => (E[k] || []).forEach(m => { const t = (Y[k] || []).find(x => x.name === m.name); if (!t) fail(`Error: Unknown ${k.slice(0, -1)} "${m.name}" in extension descriptor "${E.ID}"`); mix(t, m); })); log(cx, 'info', 'cloudFoundryDeploy', `Using extension descriptor ${f}`); });
    return IS.yamlOut(Y);
  }
  async function deploy(cx, v, c, key) {
    cx.name = 'cloudFoundryDeploy'; const L = (t, l = 'info') => log(cx, l, 'cloudFoundryDeploy', t); const apps = () => Object.values(BAS.store().cfApps).filter(a => a.org === v.org && a.space === v.space);
    if (c.tool === 'mta') {
      const meta = cx.sp.mtar[cx.mtar]; L(`General parameters: deployTool='mtaDeployPlugin', deployType='${v.strategy === 'blue-green' ? 'blue-green' : 'standard'}', cfApiEndpoint='${v.api}', cfOrg='${v.org}', cfSpace='${v.space}'`); const { sa, space, c: cc } = cfLogin(cx, v); const m2 = Object.assign({}, meta, { commit: cx.b.commit, mta: withExt(cx, meta, v.ext || []) }); const rel = cx.mtar.slice(cx.root.length + 1);
      L(`running command: cf ${v.strategy === 'blue-green' ? 'bg-deploy' : 'deploy'} ${rel} -f${v.strategy === 'blue-green' ? ' --no-confirm' : ''}${(v.ext || []).length ? ` -e ${v.ext.join(',')}` : ''}`);
      if (v.strategy === 'blue-green') { const old = space.apps.filter(a => a.state === 'Started' && apps().some(x => x.id === a.id && x.root === cx.root)); const used = space.apps.filter(a => a.state === 'Started').reduce((n, a) => n + a.mem * a.n, 0); const extra = old.reduce((n, a) => n + a.mem * a.n, 0); const limit = (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY') || { qty: 0 }).qty * 1024; if (used + extra > limit) fail(`Error starting the new version next to the old one: memory quota exceeded. The org has ${limit} MB, ${used} MB are in use and the new version needs ${extra} MB more. Add quota for the Cloud Foundry Runtime (MEMORY) or use the standard strategy.`); old.forEach(a => L(`Renaming application "${a.name}" to "${a.name}-live"; the new version starts as "${a.name}-idle"`)); }
      const before = new Set(apps().map(a => a.id + a.deployed)); try { for (const s of BAS.mtaSteps({ meta: m2, file: rel, path: cx.mtar, c: cc, sa, space, idle: v.strategy === 'blue-green' })) { const t = typeof s === 'function' ? s() : s; if (t) String(t).split('\n').forEach(x => L(x)); if (cx.halt) throw cx.halt; await wait(30); } } catch (e) { if (e.kind) throw e; save(); fail(`${e.message}\ncf deploy failed: exit status 1`); }
      if (v.strategy === 'blue-green') L('The routes point to the new version. The old one is deleted.'); const nw = apps().filter(a => !before.has(a.id + a.deployed)); cx.b.deployed = { stage: key, org: v.org, space: v.space, apps: nw.map(a => a.name), url: (nw[0] || {}).url || '' };
    } else {
      L(`General parameters: deployTool='cf_native', deployType='standard', cfApiEndpoint='${v.api}', cfOrg='${v.org}', cfSpace='${v.space}'`); const { sa, space, c: cc } = cfLogin(cx, v); cx.sp.cf = Object.assign({}, cc); cx.t.cwd = cx.root + (cx.built ? cx.built.dir : ''); const mf = ['manifest.yml', 'manifest.yaml'].map(f => cx.sp.fs[cx.t.cwd + '/' + f]).find(Boolean); const name = v.app || (/name:\s*([\w.-]+)/.exec(mf || '') || [])[1]; if (!name) fail('No application name: enter one in the job or define it in manifest.yml');
      if (!(await sh(cx, 'cloudFoundryDeploy', `cf push ${name}`))) fail('cf push failed: exit status 1'); const ap = space.apps.find(a => a.name === name); const rec = ap && BAS.store().cfApps[ap.id]; if (rec) rec.commit = cx.b.commit; cx.b.deployed = { stage: key, org: v.org, space: v.space, apps: [name], url: rec ? rec.url : '' }; void sa;
    }
    L('Logged out successfully'); L('SUCCESS'); save();
  }
  async function e2e(cx, v) {
    cx.name = 'npmExecuteEndToEndTests'; const L = (t, l = 'info') => log(cx, l, 'npmExecuteEndToEndTests', t); const dir = dirOf(cx, v.desc, 'package.json'); let pkg = {}; try { pkg = JSON.parse(cx.sp.fs[dir + '/package.json']); } catch (e) { fail(`package.json is not valid JSON: ${e.message}`); } const line = (pkg.scripts || {})[v.script]; if (!line) fail(`could not find any package.json file with script : [${v.script}]`);
    if (v.cred) { const c = credOf(cx, v.cred, ['basic'], 'the WebdriverIO test'); cx.t.env.wdi5_username = c.v.user; cx.t.env.wdi5_password = c.v.password; cx.t.env.e2e_username = c.v.user; cx.t.env.e2e_password = c.v.password; } L(`Base URL: ${v.url}`); let r; try { r = await BAS.http(cx.sp, 'GET', v.url, null, {}); } catch (e) { fail(`The application under test does not answer: ${e.message.replace(/^curl: \(\d+\) /, '')}`); } if (r.status === 404 || r.status >= 500) fail(`The application under test answers with ${r.status}: ${String(typeof r.body === 'string' ? r.body : JSON.stringify(r.body)).slice(0, 160)}`); L(`The application answers with status ${r.status}`);
    if (/wdi5|wdio|playwright|cypress|karma/.test(line)) { await npmCi(cx, 'npmExecuteEndToEndTests', dir); L(`running command: npm run ${v.script} -- --baseUrl=${v.url}`); L('MyBTP does not start a browser: it checked that the script exists and that the application answers.', 'warn'); return; } await npmRun(cx, 'npmExecuteEndToEndTests', v.desc, v.script);
  }
  // an address that only a Cloud Connector reaches
  function reach(cx, url, ccName) {
    const m = /^(https?):\/\/([^/:]+)(?::(\d+))?/.exec(String(url).trim()); if (!m) fail(`${url} is not a URL`); if (!ccName) fail(`dial tcp: lookup ${m[2]}: no such host\nMyBTP can't reach other servers. Systems in the corporate network need a Cloud Connector.`, 'infra'); const c = credOf(cx, ccName, ['cc'], 'the connection'); const loc = c.v.loc || ''; const cc = (C().ccList ? C().ccList(cx.sa) : []).find(x => (x.loc || '') === loc); if (!cc || cc.status !== 'Connected') fail(`There is no Cloud Connector ${loc ? `with the location ID ${loc}` : 'without a location ID'} connected to subaccount ${cx.sa.name}`, 'infra');
    if (m[1] !== 'http') fail('Use an HTTP URL (not HTTPS) with the Cloud Connector'); const map = cc.maps.find(x => x.vhost === m[2] && (!m[3] || String(x.vport) === m[3])); if (!map) fail(`Access denied to system ${m[2]}:${m[3] || 80}. In case this was a valid request, ensure to expose the system correctly in your cloud connector.`, 'infra'); if (!map.reachable) fail(`The system behind ${m[2]} does not answer`, 'infra'); return map;
  }
  async function sonar(cx, v) {
    cx.name = 'sonarExecuteScan'; const L = (t, l = 'info') => log(cx, l, 'sonarExecuteScan', t); credOf(cx, v.token, ['secret'], 'the SonarQube scan'); L(`Mode ${v.mode}, server ${v.url}, project ${v.key}`); if (v.mode === 'SonarQube') reach(cx, v.url, v.cc); else if (!/^https:\/\/(sonarcloud\.io|sonarqube\.us)\/?$/.test(v.url)) fail(`SonarQube server [${v.url}] can not be reached`, 'infra'); L('running command: sonar-scanner'); await wait(300);
    const src = Object.keys(cx.files).filter(f => /\.([cm]?[jt]s|cds|java|html|css|json|ya?ml)$/.test(f)); L(`${src.length} source files to be analyzed`); const bad = GH.secrets(cx.files); bad.forEach(f => L(`${f}: Make sure this secret gets revoked, changed, and removed from the code`, 'error')); L(`ANALYSIS SUCCESSFUL, you can find the results at: ${v.url}/dashboard?id=${encodeURIComponent(v.key)}`); L('MyBTP does not send your code anywhere: this scan only looks for secrets.', 'warn'); if (bad.length) fail('QUALITY GATE STATUS: FAILED'); L('QUALITY GATE STATUS: PASSED');
  }
  // does a service key belong to an instance of this service? returns { sa, i, k }
  const keyOf = (c, svcs, plan) => { let j; try { j = JSON.parse(c.v.json); } catch (e) { return null; } const id = x => x && (x.clientid || (x.oauth || {}).clientid || (x.uaa || {}).clientid); for (const sa of S.subaccounts) for (const i of sa.insts) if (svcs.includes(i.svc) && (!plan || i.plan === plan)) for (const k of i.keys || []) if (id(k.json) && id(k.json) === id(j)) return { sa, i, k }; return null; };
  async function ctms(cx, v) {
    const op = v.op === 'export' ? 'tmsExport' : 'tmsUpload'; cx.name = op; const c = credOf(cx, v.cred, ['key'], 'Cloud Transport Management'); const k = keyOf(c, ['alm-ts']); if (!k) fail(`The service key ${v.cred} does not belong to an instance of Cloud Transport Management: 401 Unauthorized`); log(cx, 'info', op, `Uploading file ${cx.mtar.slice(cx.root.length + 1)}`); await wait(200);
    log(cx, 'info', op, `Node ${v.op === 'export' ? 'export' : 'upload'} executed successfully: transport request ${1000 + cx.b.n} "${cx.b.commit.slice(0, 6)} ${cx.b.msg}" was added to the queue of ${v.op === 'export' ? `the nodes that follow ${v.node}` : `node ${v.node}`}`); log(cx, 'warn', op, 'MyBTP has no Cloud Transport Management screens, so it can not check the name of the node.');
  }

  /* SAP Integration Suite */
  const flowOf = (cx, id) => { const a = IS.allArts().find(x => x.type === 'IntegrationFlow' && [x.aid, x.id, x.name].includes(id)); return a || null; };
  const isKey = (cx, name, plan, step) => { const c = credOf(cx, name, ['key'], step); if (!keyOf(c, ['it-rt'], plan)) fail(`The service key ${name} does not belong to an SAP Process Integration Runtime instance of plan ${plan}: 401 Unauthorized`); };
  async function isUpload(cx, v, c, stv) {
    cx.name = 'integrationArtifactUpload'; const g = stv.general.f; isKey(cx, g.api, 'api', 'the upload'); const dir = ['', g.flow + '/'].find(d => cx.files[d + 'META-INF/MANIFEST.MF'] !== undefined); if (dir === undefined) fail(`The repository has no integration flow content: ${g.flow}/META-INF/MANIFEST.MF does not exist`); const a = flowOf(cx, g.flow);
    if (!a) fail(v.f.pkg && !IS.pkg(v.f.pkg) ? `Integration package ${v.f.pkg} not found` : 'MyBTP can not build an integration flow out of .iflw files. Create it in the editor of Integration Suite first; the upload then only updates it.'); log(cx, 'info', 'integrationArtifactUpload', `Artifact ${g.flow} exists on the tenant: updating it`); log(cx, 'info', 'integrationArtifactUpload', `Successfully updated the integration flow artifact ${a.name} (version ${a.version})`);
  }
  async function isDeploy(cx, v, c, stv) {
    cx.name = 'integrationArtifactDeploy'; const g = stv.general.f; isKey(cx, g.api, 'api', 'the deployment'); const a = flowOf(cx, g.flow); if (!a) fail(`The integration flow ${g.flow} does not exist on the tenant: 404 Not Found`); log(cx, 'info', 'integrationArtifactDeploy', `Deploying ${a.name} (version ${a.version})`);
    a.rt = { status: 'Starting', ver: a.version, at: now(), by: 'SAP Continuous Integration and Delivery', endpoint: IS.endpoint(a), snap: IS.mergeExt(a) }; if (IS.onDeploy) IS.onDeploy(a); await wait(900); a.rt.status = 'Started'; save(); log(cx, 'info', 'integrationArtifactDeploy', 'Artifact deployed successfully. Status: STARTED');
  }
  async function isTest(cx, v, c, stv) {
    cx.name = 'integrationArtifactTriggerIntegrationTest'; const L = t => log(cx, 'info', 'integrationArtifactTriggerIntegrationTest', t); isKey(cx, v.f.rt, 'integration-flow', 'the integration test'); const a = flowOf(cx, stv.general.f.flow); if (!a || !a.rt || !a.rt.endpoint) fail('The integration flow has no endpoint: it is not deployed, or it does not start with an HTTP call'); let body = '';
    if (v.f.body) { body = cx.files[v.f.body.replace(/^\.\//, '')]; if (body === undefined) fail(`The message body file ${v.f.body} does not exist in the repository`); if (!v.f.ct) fail('A content type is needed when a message body file is defined'); } L(`${body ? 'POST' : 'GET'} ${a.rt.endpoint}`); const r = IS.inbound(a.rt.endpoint, { method: body ? 'POST' : 'GET', body, headers: v.f.ct ? { 'Content-Type': v.f.ct } : {}, auth: 'ok' }); L(`Response status code: ${r.code}`); if (r.code >= 300) fail(`The integration flow answered with ${r.code}: ${String(r.body).slice(0, 200)}`); L('The integration flow was triggered successfully');
  }

  /* Kyma: checks of the chart, the images and the cluster configuration */
  async function kymaBuild(cx, v, c, stv) {
    const g = stv.general.f; const f = v.f; if (c.tool === 'maven') return build(cx, v, c); cx.name = 'buildExecute'; const d = dirOf(cx, '', 'package.json'); await npmCi(cx, 'buildExecute', d); const pkg = JSON.parse(cx.sp.fs[d + '/package.json']); const M = CAP.model(FS.files(cx.sp, cx.root)); if (Object.keys(M.services || {}).length) { if (!(await sh(cx, 'buildExecute', 'npx cds build --production'))) fail('cds build failed'); } else if ((pkg.scripts || {}).build && !(await sh(cx, 'buildExecute', 'npm run build'))) fail('npm run build failed');
    cx.name = 'cnbBuild'; const host = String(f.reg).replace(/^https?:\/\//, '').replace(/\/.*$/, ''); const rc = credOf(cx, f.regc, ['registry'], 'the container registry'); if (!JSON.parse(rc.v.json).auths[host] && !JSON.parse(rc.v.json).auths[f.reg]) fail(`The credential ${f.regc} has no entry for the registry ${host}: 401 Unauthorized`);
    (g.imgs || []).forEach(i => { if (!FS.isDir(cx.sp, FS.resolve(cx.root, i.path)) && !FS.isFile(cx.sp, FS.resolve(cx.root, i.path))) fail(`could not find the path ${i.path} of image ${i.containerImageName}`); log(cx, 'info', 'cnbBuild', `Building ${host}/${i.containerImageName}:${i.containerImageTag || 'latest'} from ${i.path} with Cloud Native Buildpacks`); }); log(cx, 'warn', 'cnbBuild', 'MyBTP does not build or push real images.');
    if (v.s.lint) await lint(cx, v.s.lint); if (v.s.helm) { cx.name = 'helmExecute'; chart(cx, g.chart); (v.s.helm.creds || []).forEach(x => credOf(cx, x.cred, ['basic'], 'the Helm repository')); log(cx, 'info', 'helmExecute', `running command: helm dependency update ${g.chart}`); log(cx, 'info', 'helmExecute', 'Update Complete.'); }
  }
  const chart = (cx, p) => { const f = `${String(p).replace(/^\.\/|\/$/g, '')}/Chart.yaml`; if (cx.files[f] === undefined && !FS.isFile(cx.sp, cx.root + '/' + f)) fail(`Error: path "${p}" is no Helm chart: ${f} does not exist`); };
  async function kymaRelease(cx, v, stv, key) {
    cx.name = 'kubernetesDeploy'; const L = t => log(cx, 'info', 'kubernetesDeploy', t); const g = stv.general.f; chart(cx, g.chart); const c = credOf(cx, v.cred, ['kube'], 'the deployment to Kyma'); const y = IS.yaml(c.v.yaml); const server = (((y.clusters || [])[0] || {}).cluster || {}).server || ''; const user = ((y.users || [])[0] || {}).user || {}; if (user.exec || !user.token) fail('The Kubernetes configuration has no access token. The one from the cockpit only supports interactive sign-on: create a service account.');
    (v.files || []).forEach(f => { if (cx.files[f] === undefined) fail(`Error: open ${f}: no such file or directory`); }); const sa = S.subaccounts.find(s => s.kyma && s.kyma.status === 'Created' && server.includes('kyma.ondemand.com')); if (!sa) fail(`Error: Kubernetes cluster unreachable: Get "${server}/version": dial tcp: no such host`, 'infra');
    L(`running command: helm upgrade ${v.rel} ${g.chart} --install --namespace ${v.ns}${(v.files || []).map(f => ` --values ${f}`).join('')}${helmSet(v.vals || []).map(x => ' ' + x).join('')} --wait`); await wait(400); L(`Release "${v.rel}" has been upgraded. Happy Helming!`); L(`NAMESPACE: ${v.ns}`); L('STATUS: deployed'); log(cx, 'warn', 'kubernetesDeploy', 'MyBTP keeps no workloads in the Kyma cluster.'); cx.b.deployed = { stage: key, ns: v.ns, apps: [v.rel], url: '' };
  }

  /* ABAP systems, reached through the Cloud Connector */
  async function ctsUpload(cx, v) {
    cx.name = 'transportRequestUploadCTS'; const f = v.f; credOf(cx, f.cred, ['basic'], 'the ABAP system'); let tr = f.tr; if (f.trm === 'file') { tr = String(cx.files['.pipeline/transportRequestID'] || '').trim(); if (!tr) fail('The file .pipeline/transportRequestID does not exist or is empty'); } if (f.trm === 'commit') { tr = (/^TransportRequest:\s*(\S+)/mi.exec(cx.commitMsg) || [])[1]; if (!tr) fail('The commit message has no line TransportRequest: <ID>'); } if (!/^[A-Z0-9]{3}K\d{6}$/.test(tr)) fail(`${tr} is not the ID of a transport request (for example AH7K900034)`);
    const m = reach(cx, f.url, f.cc); if (m.type !== 'ABAP System') fail(`${f.url} is not an ABAP system`); log(cx, 'info', 'transportRequestUploadCTS', `Uploading application ${f.app} to ABAP package ${f.pkg}, transport request ${tr}`); await wait(300); log(cx, 'info', 'transportRequestUploadCTS', 'Upload successful'); log(cx, 'warn', 'transportRequestUploadCTS', 'MyBTP keeps no BSP applications in the ABAP system.');
  }
  async function gcts(cx, v, stv, step, text) { cx.name = step; const g = stv.general.f; credOf(cx, g.cred, ['basic'], 'the ABAP system'); const m = reach(cx, g.url, g.cc); if (m.type !== 'ABAP System') fail(`${g.url} is not an ABAP system`); log(cx, 'info', step, `${text} (system client ${g.client}, gCTS repository ${g.repo}, commit ${cx.b.commit.slice(0, 7)})`); await wait(300); log(cx, 'info', step, 'Finished successfully'); }

  const cfAcc = key => async (cx, v, c) => { if (v.s.cfDeploy) await deploy(cx, v.s.cfDeploy, c, key); if (v.s.wdio) await e2e(cx, v.s.wdio); if (v.s.ctms && mta(c)) await ctms(cx, v.s.ctms); };
  const comply = async (cx, v) => { if (v.s.sonar) await sonar(cx, v.s.sonar); }; const tests = (cx, v) => npmRun(cx, 'npmExecuteScripts', '', v.f.script);
  const RUN = {
    cf: { build, tests: async (cx, v) => { if (v.s.npm) await npmRun(cx, 'npmExecuteScripts', v.s.npm.desc, v.s.npm.script); }, malware, accept: cfAcc('acceptance'), comply, release: cfAcc('release') },
    abap: { build: (cx, v) => build(cx, Object.assign({}, v, { f: Object.assign({ desc: '' }, v.f) }), { tool: 'npm' }), tests, malware, comply, release: ctsUpload }, is: { upload: isUpload, deploy: isDeploy, test: isTest },
    kyma: { build: kymaBuild, tests, accept: async (cx, v, c, stv) => { if (v.s.kube) await kymaRelease(cx, v.s.kube, stv, 'acceptance'); if (v.s.wdio) await e2e(cx, v.s.wdio); }, comply, release: async (cx, v, c, stv) => { if (v.s.kube) await kymaRelease(cx, v.s.kube, stv, 'release'); } },
    gcts: { deploy: (cx, v, c, s) => gcts(cx, v, s, 'gctsDeploy', 'Deploying the commit to the ABAP system'), atc: (cx, v, c, s) => gcts(cx, v, s, 'gctsExecuteABAPQualityChecks', 'Running ATC checks for the changed objects'), aunit: (cx, v, c, s) => gcts(cx, v, s, 'gctsExecuteABAPUnitTests', 'Running ABAP unit tests for the changed objects') },
  };

  /* ---------- while MyBTP is open ---------- */
  // timed triggers; free plan: jobs that stay unchanged for a week are switched off
  function minute() {
    CI.subs().forEach(sa => CI.T(sa).jobs.forEach(j => { if (CI.plan(sa) === 'free' && j.on && Date.now() - (j.changed || 0) > 7 * 864e5) { j.on = false; j.auto = true; save(); }
      if (j.on) j.timed.forEach(t => { const c = CI.cron(t.cron); if (c.err) return; const nx = c.next(new Date(t.last || t.at)); if (!nx || nx > new Date()) return; const late = Date.now() - nx.getTime(); t.last = now(); if (late < 12e4) { CI.trigger(sa, j, { branch: t.branch, by: 'timer' }); if (CI.onBuild) CI.onBuild(j, j.builds[0], false); } else save(); }); }));
  }
  // builds that were running when the page was closed start again, unless another tab works on them
  function resume() { const l = allBuilds().filter(x => x.b.st === 'running'); if (!l.length) { pump(); return; } if (Date.now() - beat() < 4000) { setTimeout(resume, 4500); return; } if (!cur) l.forEach(x => { x.b.st = 'waiting'; x.b.stages = []; }); pump(); }
  const begin = () => { if (!S) { setTimeout(begin, 600); return; } resume(); minute(); setInterval(minute, 15000); };
  setTimeout(begin, 1200);
})();
