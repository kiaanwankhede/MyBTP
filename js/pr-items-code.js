/* Practice items, phase 3: the code paths of SAP's AI Core tutorials.
   - Python paths run in a Jupyter notebook of MyBTP's SAP Business Application Studio (bas-nb.js): real Python in the browser
     (Pyodide) with simulated SAP SDKs that call MyBTP's SAP AI Core (aic-api.js) and HANA Cloud (hana-sql.js).
   - Bruno paths run in MyBTP's API Client (apic.js) with SAP's own Bruno collection.
   - JavaScript paths run SAP's TypeScript cells in a Deno notebook, or files with npx tsx, in BAS (bas-js.js).
   Also the tutorial "RAG with HANA vector search" (Python only) and a LangGraph agent challenge.
   The evaluation / prompt optimization code paths stay off until the next batch. */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m;
  Object.assign(L, { devSpace: 'MyDevSpace', pyDir: 'genai-practice', hanaInst: 'hana-genai', hanaUser: 'DBADMIN', hanaPwd: 'Welcome1!', hanaTable: 'GRAPH_DOCU_2503' });
  const HOME = '/home/user'; const DIR = `${HOME}/projects/${L.pyDir}`; const DIRT = `~/projects/${L.pyDir}`;
  const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const pre = s => `<pre>${esc(s)}</pre>`;
  const LPH = p => `#/launchpad/${p}`;
  const NEXT = 'coming in the next batch of phase 3';
  const APIC = '#/api-client';

  /* ---------- sample files: download, then upload into the dev space folder ---------- */
  const CV = `Maria Hoffmann
Senior SAP Developer
Email: maria.hoffmann@example.com | Phone: +49 170 5551234 | Walldorf, Germany
LinkedIn: linkedin.com/in/maria-hoffmann-example

Profile
Senior developer with 9 years of experience in SAP BTP, ABAP and Node.js. Builds CAP applications and generative AI
scenarios with SAP AI Core and the generative AI hub.

Work experience
2021 - today  Senior SAP Developer, Northwind Consulting GmbH, Mannheim
  - Led a team of 5 that built a CAP-based claims app on SAP BTP, used by 1,200 employees.
  - Introduced retrieval augmented generation with SAP HANA Cloud vector engine; cut answer time for support from 2 days to 2 hours.
  - Set up CI/CD with SAP Continuous Integration and Delivery.
2017 - 2021   SAP Developer, Contoso Retail AG, Stuttgart
  - Developed ABAP RESTful applications and Fiori elements apps for purchasing.
  - Migrated 40 custom reports to SAP S/4HANA.

Education
2011 - 2016   M.Sc. Computer Science, University of Heidelberg

Certifications
SAP Certified Associate - SAP Generative AI Developer (C_AIG)
SAP Certified Associate - Back-End Developer - SAP Cloud Application Programming Model

Skills
CAP (Node.js, Java), ABAP Cloud, SAP AI Core, generative AI hub SDK, LangChain, SAP HANA Cloud, Python, Git

Interests
Marathon running, mentoring at a coding club for teenagers, photography
`;
  const SUPPORT = `Betreff: Bestellung 4711-2026 - Lieferung beschädigt und keine Antwort

Sehr geehrtes Support-Team,

ich bin sehr enttäuscht. Meine Bestellung 4711-2026 vom 2. Dezember kam erst nach zwei Wochen an, und das Gerät war beschädigt.
Ich habe Ihnen schon zweimal geschrieben, aber niemand hat geantwortet. Das ist inakzeptabel.

Bitte senden Sie mir sofort ein Ersatzgerät oder erstatten Sie den Kaufpreis von 349,00 EUR.
Sie erreichen mich unter +49 30 12345678 oder per E-Mail an thomas.becker@example.de.

Mit freundlichen Grüßen
Thomas Becker
Becker Haustechnik GmbH, Berlin
`;
  const csvQ = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  function graphCsv() {
    const docs = (window.HC && HC.DOCS) || [];
    const rows = [['ID1', 'ID2', 'L1', 'L2', 'L3', 'FILENAME', 'HEADER1', 'HEADER2', 'TEXT', 'VECTOR_STR']];
    docs.forEach(([h, txt], i) => { const v = EMB.embed(txt, 'text-embedding-3-small', 'DOCUMENT');
      rows.push([Math.floor(i / 3) + 1, i + 1, 'H1', 'H2', '', 'graph-reference.html', h, '', txt, '[' + v.map(x => x.toFixed(6)).join(',') + ']']); });
    return rows.map(r => r.map(csvQ).join(',')).join('\n') + '\n';
  }
  const FILES = { 'cv.txt': () => CV, 'support-request.txt': () => SUPPORT, [`${'GRAPH_DOCU_2503'}.csv`]: graphCsv };
  window.PY_SAMPLE = name => { const f = FILES[name]; if (!f) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f()], { type: /\.csv$/.test(name) ? 'text/csv' : 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); if (typeof toast === 'function') toast(`Downloaded ${name}`); };
  const SM = f => `<a href="#" onclick="PY_SAMPLE('${f}');return false">${f}</a>`;

  /* ---------- state helpers ---------- */
  const spaces = () => { try { return ((S.build || {}).devSpaces || []); } catch (e) { return []; } };
  const mySpace = () => spaces().find(s => s.name === L.devSpace);
  const goSpace = () => { const s = mySpace(); go(s && s.id ? '#/bas/' + s.id : '#/bas/manager'); };
  const files = () => spaces().flatMap(s => Object.keys(s.fs || {}).map(p => [s, p]));
  const hasFile = re => files().some(([, p]) => re.test(p));
  const inDir = name => hasFile(new RegExp(`^${reEsc(DIR)}/${name instanceof RegExp ? name.source : reEsc(name)}$`));
  const fileText = re => { const f = files().find(([, p]) => re.test(p)); return f ? f[0].fs[f[1]] : null; };
  const pkg = n => spaces().some(s => s.py && s.py.pkgs && s.py.pkgs[n]);
  const pyOk = (x, re) => x.did('py-run', e => e.ok && re.test(e.code || ''));
  const viaPy = e => /python/.test(e.via || '');
  const sdkApi = (x, f) => x.did('aicore-api', e => viaPy(e) && e.st < 300 && (!f || f(e)));
  const orchPy = (x, f) => x.did('orch-api', e => viaPy(e) && e.ok !== false && (!f || f(e)));
  const keyIds = () => { try { return AIC.keys().map(k => k.j.clientid); } catch (e) { return []; } };
  const jsonHasKey = t => { try { const j = JSON.parse(t); const id = j.clientid || j.AICORE_CLIENT_ID || (j.credentials || {}).clientid; return !!id && keyIds().includes(id); } catch (e) { return false; } };
  const cfgOk = () => jsonHasKey(fileText(new RegExp(`^${reEsc(HOME)}/\\.aicore/config\\.json$`)) || '');
  const credsOk = () => files().some(([s, p]) => p.startsWith(DIR + '/') && /\.json$/.test(p) && jsonHasKey(s.fs[p]));
  const tokPy = x => x.did('aicore-token', viaPy);
  const runningDeps = f => ((S.ai || {}).deployments || []).filter(d => d.status === 'RUNNING' && (!f || f(d)));
  const cfgOf = d => ((S.ai || {}).configs || []).find(c => c.id === d.config) || {};
  const orchRunning = rg => runningDeps(d => d.rg === rg && cfgOf(d).scenario === 'orchestration').length > 0;
  const embRunning = rg => runningDeps(d => d.rg === rg && /text-embedding-3-small/.test((cfgOf(d).params || {}).modelName || '')).length > 0;
  const hanaHost = () => { try { const i = S.hana.insts.find(x => x.name === L.hanaInst); return HC.host(i); } catch (e) { return 'b7e3c2a1-4f5d-4e6a-9c8b-0a1b2c3d4e5f.hna0.prod-eu10.hanacloud.ondemand.com'; } };

  /* ---------- shared steps ---------- */
  const S_KEY = { t: 'Get your SAP AI Core service key', d: `In the cockpit open ${m(L.genai)} › <b>Instances and Subscriptions</b> › ${m(L.aicoreInst)} and choose <b>View</b> on the key ${m(L.aicoreKey)} (create it if it is not there). You need ${code('clientid')}, ${code('clientsecret')}, ${code('url')} (the token server) and ${code('serviceurls.AI_API_URL')}. <b>Download</b> saves it as ${code(L.aicoreKey + '.json')}.`,
    note: `Without the setup exercises use the key of ${m(L.aicoreInst)} in ${m(L.aidev)}; both reach the same practice SAP AI Core.`,
    go: () => { const sa = S.subaccounts.find(s => s.name === L.genai) || S.subaccounts.find(s => s.name === L.aidev); go(sa ? `#/cockpit/sa/${sa.id}/instances` : '#/cockpit/ga/explorer'); },
    ok: x => keyIds().length > 0 && x.visited(/^#\/cockpit\/sa\/[^/]+\/instances/) };
  const S_SPACE = { t: 'Open the dev space', d: `Open <b>SAP Business Application Studio</b> (MyBTP home, or SAP Build lobby › Dev Spaces) and the dev space ${m(L.devSpace)}. If it is stopped, start it in the Dev Space Manager.`, go: goSpace, ok: x => x.visited(/^#\/bas\/ws-/) };
  const S_NB = nb => ({ t: `Create the notebook ${nb}`, d: `In the Explorer right-click ${code('projects')} › <b>New Folder...</b> ${code(L.pyDir)} (once; later exercises reuse it), then right-click ${code(L.pyDir)} › <b>New File...</b> and name it ${code(nb)}. The notebook opens; the kernel picker on its toolbar selects <b>Python 3.14 (Pyodide)</b> on the first run.`,
    note: '<b>File › New Jupyter Notebook</b> also works: it creates Untitled-1.ipynb, which you rename with right-click › Rename.', go: goSpace, ok: () => inDir(nb) || inDir(/[^/]+\.ipynb/) });
  const S_PIP = (pkgs, extra) => ({ t: 'Install the SDK', d: `In the first cell run ${code('pip install ' + pkgs.join(' '))}${extra || ''}. In a notebook ${code('pip')}, ${code('%pip')} and ${code('!pip')} all work; the terminal (<b>Terminal › New Terminal</b>) has ${code('pip')} too.`,
    go: goSpace, ok: () => pkgs.every(p => pkg(p.replace(/\[.*$/, '').toLowerCase().replace(/_/g, '-'))) });
  const CRED_CODE = `import json, os
with open('creds.json') as f:
    credCF = json.load(f)

def set_environment_vars(credCF):
    os.environ['AICORE_AUTH_URL'] = credCF['url'] + '/oauth/token'
    os.environ['AICORE_CLIENT_ID'] = credCF['clientid']
    os.environ['AICORE_CLIENT_SECRET'] = credCF['clientsecret']
    os.environ['AICORE_BASE_URL'] = credCF['serviceurls']['AI_API_URL'] + '/v2'
    os.environ['AICORE_RESOURCE_GROUP'] = '${L.rg}'`;
  const S_CREDS = { t: 'Put the service key next to the notebook', d: `SAP's code reads the key into ${code('credCF')}. Save ${m(L.aicoreKey)} as ${code(DIRT + '/creds.json')}: right-click ${code(L.pyDir)} › <b>New File...</b> ${code('creds.json')} and paste the key (<b>Copy JSON</b> in the key dialog), or <b>Upload...</b> the downloaded file and rename it. Then add a cell that loads it and defines ${code('set_environment_vars')}, which SAP's tutorial uses without showing:${pre(CRED_CODE)}`,
    go: goSpace, ok: () => credsOk() };
  const CFG_CODE = `{
  "AICORE_AUTH_URL": "<url>/oauth/token",
  "AICORE_CLIENT_ID": "<clientid>",
  "AICORE_CLIENT_SECRET": "<clientsecret>",
  "AICORE_BASE_URL": "<serviceurls.AI_API_URL>/v2",
  "AICORE_RESOURCE_GROUP": "${L.rg}"
}`;
  const S_CFG = { t: 'Save the key as ~/.aicore/config.json', d: `The generative AI hub SDK and ${code('AICoreV2Client.from_env()')} read ${code('~/.aicore/config.json')}. Create it with right-click on the Explorer root (${code('/home/user')}) › <b>New Folder...</b> ${code('.aicore')}, then <b>New File...</b> ${code('config.json')}, with the values of ${m(L.aicoreKey)}:${pre(CFG_CODE)}`,
    note: `Or in a terminal: ${code('mkdir -p ~/.aicore')} and write the file there. If it exists from an earlier exercise, keep it. A different resource group per notebook: set ${code("os.environ['AICORE_RESOURCE_GROUP']")} before you create the client.`,
    go: goSpace, ok: () => cfgOk() };
  const S_UPLOAD = (f, why) => ({ t: `Add ${f} to the folder`, d: `Download ${SM(f)} (${why}). In the Explorer right-click ${code(L.pyDir)} › <b>Upload...</b> and pick the file.`, go: goSpace, ok: () => inDir(f) });

  /* ===================== SAP AI Core setup: Python ===================== */
  const SETUP_CODE = `from ai_core_sdk.ai_core_v2_client import AICoreV2Client

ai_core_client = AICoreV2Client(
    base_url = "<serviceurls.AI_API_URL>" + "/v2",
    auth_url = "<url>" + "/oauth/token",
    client_id = "<clientid>",
    client_secret = "<clientsecret>"
)
response = ai_core_client.repositories.query()
print(response.count)`;
  PR.items['ai-core-setup'].paths.py = { label: 'SAP AI Core SDK (Python, in a BAS notebook)', steps: [
    S_KEY, S_SPACE, S_NB('setup.ipynb'), S_PIP(['ai-core-sdk']),
    { t: 'Connect with AICoreV2Client', d: `Create the client with the four values of the key and send a first call. The client gets an OAuth token with the client credentials, like Postman’s Get New Access Token:${pre(SETUP_CODE)}`, go: goSpace, ok: x => tokPy(x) && sdkApi(x, e => e.p === '/v2/admin/repositories') },
    { t: 'List resource groups and scenarios', d: `Run ${code('ai_core_client.resource_groups.query()')} and ${code(`ai_core_client.scenario.query(resource_group='${L.rg}')`)}. Admin calls need no resource group; AI API calls such as scenarios send the ${code('AI-Resource-Group')} header.`, go: goSpace, ok: x => sdkApi(x, e => e.p === '/v2/admin/resourceGroups') && sdkApi(x, e => e.p === '/v2/lm/scenarios') },
    { t: 'See what the client can do', d: `Run ${code('print(dir(ai_core_client))')}: configuration, deployment, execution, resource_groups, repositories, applications, secrets and more. The AI API client (${code('pip install ai-api-client-sdk')}, ${code('AIAPIV2Client')}) has the ML part only.`, go: goSpace, ok: x => pyOk(x, /dir\(\s*ai_(core|api)_client/) },
    Object.assign({}, S_CFG, { t: 'Keep the key for later exercises (~/.aicore/config.json)' }),
  ] };
  PR.items['ai-core-setup'].use = [['Dev space', `${m(L.devSpace)} in SAP Business Application Studio (Python path)`], ['Folder', m(DIRT)], ['Notebook', m('setup.ipynb')]];

  /* ===================== Orchestration consumption: Python ===================== */
  const PY_USE = nb => [['Dev space', `${m(L.devSpace)} in SAP Business Application Studio (Python path)`], ['Folder', m(DIRT)], ['Notebook', m(nb)], ['Credentials', `${m('creds.json')} in the folder (the key ${m(L.aicoreKey)}), and ${m('~/.aicore/config.json')}`]];
  const MODELS3 = `models = [
    LLM(name="gpt-4o", version="latest", parameters={"max_tokens": 1000, "temperature": 0.6}),
    LLM(name="mistralai--mistral-large-instruct", version="latest", parameters={"max_tokens": 1000, "temperature": 0.6}),
    LLM(name="anthropic--claude-4-sonnet", version="latest", parameters={"max_tokens": 1000, "temperature": 0.6}),
]`;
  const S_DEPLOY_PY = { t: 'Create the configuration and the deployment', d: `With ${code('ai_core_client = create_ai_core_client(credCF)')} create a configuration named ${code('config-new-orchestration')} (scenario and executable ${code('orchestration')}) and a deployment from it, in resource group ${m(L.rg)}. Print both IDs.`,
    note: `This makes a second orchestration deployment next to the seeded one; both work. Delete it in AI Launchpad (Stop, then Delete) when you are done.`,
    go: goSpace, ok: x => sdkApi(x, e => e.m === 'POST' && e.p === '/v2/lm/configurations') && sdkApi(x, e => e.m === 'POST' && e.p === '/v2/lm/deployments') };
  const S_WAIT_PY = { t: 'Wait until the deployment runs', d: `Poll ${code('ai_core_client.deployment.get(deployment.id)')} until ${code('status == Status.RUNNING')} (SAP's ${code('spinner')} cell). Then ${code('ready_deployment.deployment_url')} is the orchestration URL.`, go: goSpace,
    ok: x => sdkApi(x, e => e.m === 'GET' && /^\/v2\/lm\/deployments\/[^/]+$/.test(e.p)) && x.added('dep').some(d => d.status === 'RUNNING') };
  const consumptionPy = v => [
    S_SPACE, S_NB('orchestration.ipynb'), S_PIP(['sap-ai-sdk-gen']), S_CREDS, S_DEPLOY_PY, S_WAIT_PY,
    Object.assign(S_UPLOAD('cv.txt', 'a résumé with a name, an e-mail and a phone number'), { ok: x => inDir('cv.txt') && pyOk(x, /load_text_file\(/) , d: `Download ${SM('cv.txt')} and upload it into ${code(L.pyDir)} (right-click › <b>Upload...</b>). Load it with ${code(`from gen_ai_hub.${v === 2 ? 'orchestration_v2' : 'orchestration'}.utils import load_text_file`)} and ${code('cv_content = load_text_file("cv.txt")')}.` }),
    { t: 'Write the template', d: v === 2
      ? `Build ${code('Template(template=[SystemMessage(content=...), UserMessage(content="Here is a candidate\'s resume: {{ ?candidate_resume }}")], defaults={...})')} from ${code('gen_ai_hub.orchestration_v2.models')}.`
      : `Build ${code('Template(messages=[SystemMessage(...), UserMessage("Here is a candidate\'s resume: {{ ?candidate_resume }}")], defaults=[TemplateValue(...)])')} from ${code('gen_ai_hub.orchestration.models')}.`,
      go: goSpace, ok: x => pyOk(x, /Template\(/) && pyOk(x, /candidate_resume/) },
    { t: v === 2 ? 'Run it with three models' : 'Make one configuration per model and run them', d: v === 2
      ? `Use ${code('LLMModelDetails(name=...)')} in ${code('PromptTemplatingModuleConfig')} and ${code('OrchestrationService(config=config).run(placeholder_values={"candidate_resume": cv_content})')} for three models, for example ${code('gpt-4o')}, ${code('mistralai--mistral-large-instruct')} and ${code('anthropic--claude-4-sonnet')}. The v2 service finds the running orchestration deployment itself.`
      : `Make an ${code('OrchestrationConfig(template=template, llm=model)')} per model, then ${code('OrchestrationService(api_url=ready_deployment.deployment_url, config=config).run(template_values=[TemplateValue(name="candidate_resume", value=cv_content)])')}.${pre(MODELS3)}`,
      note: `SAP's tutorial lists ${code('anthropic--claude-3-sonnet')}, which is retired: MyBTP answers it with a 400 "not available", as SAP AI Core does. Use ${code('anthropic--claude-4-sonnet')}.`,
      go: goSpace, ok: x => new Set(x.evs('orch-api').filter(e => viaPy(e) && e.v === v && (e.vars || []).includes('candidate_resume')).map(e => e.model)).size >= 3 },
    { t: 'Save the answers to model_responses.txt', d: `Write each model's answer with a separator line to ${code('model_responses.txt')} (SAP's last cell) and open the file in the Explorer to compare them.`, go: goSpace, ok: () => inDir('model_responses.txt') },
  ];
  ['ai-core-orchestration-consumption', 'ai-core-orchestration-consumption-v2'].forEach((slug, i) => {
    const it = PR.items[slug]; const v = i + 1;
    it.paths.py = { label: `Python SDK (orchestration ${v === 2 ? 'v2' : 'v1'}, in a BAS notebook)`, steps: consumptionPy(v) };
    it.paths.js = { label: 'JavaScript SDK', disabled: NEXT, steps: [] };
    it.use = PY_USE('orchestration.ipynb');
  });

  /* ===================== Optional modules: Python ===================== */
  const MASK_V1 = `from gen_ai_hub.orchestration.models.data_masking import DataMasking
from gen_ai_hub.orchestration.models.sap_data_privacy_integration import SAPDataPrivacyIntegration, MaskingMethod, ProfileEntity

data_masking = DataMasking(providers=[SAPDataPrivacyIntegration(
    method=MaskingMethod.ANONYMIZATION,
    entities=[ProfileEntity.EMAIL, ProfileEntity.PHONE, ProfileEntity.PERSON, ProfileEntity.ORG, ProfileEntity.LOCATION])])`;
  const optPy = v => [
    S_SPACE, S_NB('sentiment.ipynb'), S_PIP(['sap-ai-sdk-gen']), S_CREDS,
    Object.assign(S_UPLOAD('support-request.txt', 'a German support e-mail with a name, an order number and a phone number'), { ok: x => inDir('support-request.txt') && pyOk(x, /support-request\.txt/) , d: `Download ${SM('support-request.txt')} and upload it into ${code(L.pyDir)} (right-click › <b>Upload...</b>). Load it with ${code('support_request = load_text_file("support-request.txt")')}.` }),
    { t: 'Template: sentiment of the support request', d: `System message: you are a customer support assistant; return positive, neutral or negative with a one-line reason. User message: ${code('Please analyze the sentiment of the following support request: {{ ?support_text }}')}.`, go: goSpace, ok: x => pyOk(x, /support_text/) && pyOk(x, /Template\(/) },
    { t: 'Data masking', d: v === 2
      ? `${code('MaskingModuleConfig(masking_providers=[MaskingProviderConfig(method=MaskingMethod.ANONYMIZATION, entities=[DPIStandardEntity(type=ProfileEntity.EMAIL), ...])])')} for address, e-mail, phone and person.`
      : `Anonymize e-mail, phone, person, organization and location:${pre(MASK_V1)}`, go: goSpace, ok: x => pyOk(x, v === 2 ? /MaskingModuleConfig\(/ : /DataMasking\(/) },
    ...(v === 2 ? [{ t: 'Translation: German in, German out', d: `${code('TranslationModuleConfig(input=SAPDocumentTranslation(config=TranslationConfig(source_language="de-DE", target_language="en-US")), output=...)')} with the output from en-US to de-DE.`, go: goSpace, ok: x => pyOk(x, /TranslationModuleConfig\(/) }] : []),
    { t: 'Input and output content filtering', d: v === 2
      ? `${code('FilteringModuleConfig(input=InputFiltering(filters=[ContentFilter(type=ContentFilterProvider.AZURE, config=AzureContentFilter(hate=AzureThreshold.ALLOW_SAFE, ...)), ContentFilter(type=ContentFilterProvider.LLAMA_GUARD_3_8B, config=LlamaGuard38bFilter(hate=True))]), output=OutputFiltering(...))')}.`
      : `${code('ContentFiltering(input_filtering=InputFiltering(filters=[AzureContentFilter(hate=AzureThreshold.ALLOW_SAFE, violence=..., self_harm=..., sexual=...), LlamaGuard38bFilter(hate=True)]), output_filtering=OutputFiltering(filters=[...]))')}.`,
      go: goSpace, ok: x => pyOk(x, v === 2 ? /FilteringModuleConfig\(/ : /ContentFiltering\(/) },
    { t: 'Run with all modules', d: v === 2
      ? `${code('ModuleConfig(prompt_templating=..., filtering=..., masking=..., translation=...)')}, then ${code('OrchestrationService().run(config=config, placeholder_values={"support_text": support_request})')}. The answer comes back in German; the masked names never reached the model.`
      : `Per model an ${code('OrchestrationConfig(template=..., llm=model, data_masking=data_masking, filtering=content_filter)')}, run with ${code('OrchestrationService(api_url=ready_deployment.deployment_url, ...)')} (the deployment URL from the consumption exercise, or the one in AI Launchpad › ML Operations › Deployments).`,
      note: v === 2 ? '' : `SAP's code has a mix-up: one template uses ${code('{{?input_text}}')} while the run passes ${code('support_text')}. Use ${code('support_text')} in both, or the service answers 400 "Missing value for the template variable(s): input_text".`,
      go: goSpace, ok: x => orchPy(x, e => e.v === v && e.masking && e.filtering && (v === 1 || e.translation) && (e.vars || []).includes('support_text')) },
    ...(v === 1 ? [{ t: 'Save the answers to model_responses.txt', d: `Write the answers per model into ${code('model_responses.txt')}.`, go: goSpace, ok: () => inDir('model_responses.txt') }] : []),
  ];
  ['ai-core-orchestration-consumption-opt', 'ai-core-orchestration-consumption-opt-v2'].forEach((slug, i) => {
    const it = PR.items[slug]; const v = i + 1;
    it.paths.py = { label: `Python SDK (orchestration ${v === 2 ? 'v2' : 'v1'}, in a BAS notebook)`, steps: optPy(v) };
    it.paths.js = { label: 'JavaScript SDK', disabled: NEXT, steps: [] };
    it.use = PY_USE('sentiment.ipynb');
  });

  /* ===================== Grounding: Python ===================== */
  const RG_CODE = `from ai_core_sdk.ai_core_v2_client import AICoreV2Client
from ai_core_sdk.models.resource_group import Label

ai_core_client = AICoreV2Client.from_env()
rg = ai_core_client.resource_groups.create(
    resource_group_id="${L.rgG}",
    labels=[Label(key="ext.ai.sap.com/document-grounding", value="true")])`;
  const SEC_CODE = `import requests
tok = requests.post(AUTH_URL, data={"grant_type": "client_credentials", "client_id": CLIENT_ID, "client_secret": CLIENT_SECRET}).json()["access_token"]
headers = {"Authorization": f"Bearer {tok}", "AI-Resource-Group": "${L.rgG}"}
secret_payload = {"name": "${L.gsec}",
    "data": {"url": "<base64>", "authentication": "Tm9BdXRoZW50aWNhdGlvbg==", "access_key_id": "<base64>", "secret_access_key": "<base64>", "bucket": "<base64>", "region": "<base64>"},
    "labels": [{"key": "ext.ai.sap.com/document-grounding", "value": "true"}, {"key": "ext.ai.sap.com/documentRepositoryType", "value": "S3"}]}
response = requests.post(f"{AI_API_URL}/v2/admin/secrets", headers=headers, json=secret_payload)
print(response.status_code, response.text)`;
  const PIPE_CODE = `import os
os.environ["AICORE_RESOURCE_GROUP"] = "${L.rgG}"
from gen_ai_hub.proxy import get_proxy_client
from gen_ai_hub.document_grounding.client import PipelineAPIClient
from gen_ai_hub.document_grounding.models.pipeline import S3PipelineCreateRequest, CommonConfiguration

pipelines_api_client = PipelineAPIClient(get_proxy_client())
response = pipelines_api_client.create_pipeline(S3PipelineCreateRequest(configuration=CommonConfiguration(destination="${L.gsec}")))
print(response.pipelineId)
print(pipelines_api_client.get_pipeline_status(response.pipelineId))`;
  const gsOk = () => ((S.ai || {}).genericSecrets || []).some(s => s.name === L.gsec && s.rg === L.rgG && s.grounding);
  const repoG = () => ((S.ai || {}).repos || []).some(r => r.rg === L.rgG);
  const rgOk = () => ((S.ai || {}).rgs || []).some(r => r.id === L.rgG && r.grounding);
  const groundPy = v => [
    S_SPACE, S_NB('grounding.ipynb'), S_PIP(['sap-ai-sdk-gen']), Object.assign({}, S_CFG, { t: 'Credentials in ~/.aicore/config.json' }),
    { t: 'Create the grounding resource group', d: `Create ${m(L.rgG)} with the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}:${pre(RG_CODE)}`, note: `If ${L.rgG} exists from an earlier exercise, the call answers 409 "already exists": keep it, as SAP's code does.`,
      go: goSpace, ok: x => rgOk() && (sdkApi(x, e => e.p.startsWith('/v2/admin/resourceGroups')) || x.did('aicore-api', e => viaPy(e) && e.p === '/v2/admin/resourceGroups' && e.st === 409)) },
    { t: 'Deploy orchestration in the grounding resource group', d: `Orchestration runs per resource group. Create a configuration ${code('orchestration-grounding')} (scenario and executable ${code('orchestration')}) and a deployment in ${m(L.rgG)}, with ${code('ai_core_client.configuration.create(..., resource_group="' + L.rgG + '")')} and ${code('deployment.create')}, or in AI Launchpad. Wait for RUNNING.`,
      note: 'If one runs there from an earlier exercise, use it.', go: goSpace, ok: () => orchRunning(L.rgG) },
    { t: 'Create the generic secret for the document store', d: `SAP sends this one with ${code('requests')}: a token from the key, then ${code('POST /v2/admin/secrets')} in ${m(L.rgG)}, named ${m(L.gsec)}:${pre(SEC_CODE)}`, note: 'Values in the data part must be base64. MyBTP keeps no real keys: any base64 text works.',
      go: goSpace, ok: x => gsOk() && x.did('aicore-api', e => viaPy(e) && /^\/v2\/admin\/secrets/.test(e.p)) },
    { t: 'Create the pipeline (data repository)', d: `${pre(PIPE_CODE)}The pipeline reads and embeds the documents. Its status goes from NEW to RUNNING to FINISHED; the data repository ID is in AI Launchpad › Grounding Management or from ${code('RetrievalAPIClient(...).get_data_repositories()')}.`,
      go: goSpace, ok: x => sdkApi(x, e => e.m === 'POST' && /\/document-grounding\/pipelines$/.test(e.p)) },
    { t: 'Ask with grounding', d: v === 2
      ? `Build ${code('GroundingModuleConfig(type=GroundingType.DOCUMENT_GROUNDING_SERVICE.value, config=DocumentGroundingConfig(filters=[DocumentGroundingFilter(id="vector", data_repositories=["*"], data_repository_type=DataRepositoryType.VECTOR.value, search_config=GroundingSearchConfig(max_chunk_count=20))], placeholders=DocumentGroundingPlaceholders(input=["user_query"], output="grounding_response")))')}, add it to ${code('ModuleConfig(prompt_templating=..., grounding=...)')} and run ${code('OrchestrationService(proxy_client=proxy_client, config=config).run(placeholder_values={"user_query": "How long is the warranty on a device?"})')}.`
      : `Build ${code('GroundingModule(type="document_grounding_service", config=DocumentGrounding(input_params=["user_query"], output_param="grounding_response", filters=[DocumentGroundingFilter(id="vector", data_repositories=["*"], search_config=GroundingFilterSearch(max_chunk_count=15), data_repository_type=DataRepositoryType.VECTOR.value)]))')} and run ${code('OrchestrationService(api_url=orchestration_service_url).run(config=config, template_values=[TemplateValue("user_query", "How long is the warranty on a device?")])')}. The URL is the deployment URL in ${m(L.rgG)}.`,
      note: `SAP asks "Is there any complaint?" about its facility e-mails. MyBTP's practice S3 documents are a product catalog, warranty terms and a returns FAQ, so ask about those. ${code('["*"]')} searches every data repository of the group; put your repository ID there to search only that one.`,
      go: goSpace, ok: x => repoG() && orchPy(x, e => e.v === v && e.grounding && e.rg === L.rgG) },
  ];
  PR.items['ai-core-orchestration-grounding'].paths.py = { label: 'Python SDK (in a BAS notebook)', steps: groundPy(1) };
  PR.items['ai-core-orchestration-grounding-v2'].paths.py = { label: 'Python SDK (orchestration v2, in a BAS notebook)', steps: groundPy(2) };
  PR.items['ai-core-orchestration-grounding-v2'].paths.js = { label: 'JavaScript SDK', disabled: NEXT, steps: [] };
  const G_USE = [['Resource group', `${m(L.rgG)} with the label document-grounding = true, and its own orchestration deployment`], ['Generic secret', m(L.gsec)], ['Notebook (Python path)', `${m('grounding.ipynb')} in ${m(DIRT)} of the dev space ${m(L.devSpace)}`], ['API client (Bruno path)', `collection ${m('Grounding')} from SAP's Bruno_config.json, environment filled from ${m(L.aicoreKey)}`]];
  PR.items['ai-core-orchestration-grounding'].use = G_USE;
  PR.items['ai-core-orchestration-grounding-v2'].use = G_USE;

  /* ===================== Grounding: Bruno (API Client) ===================== */
  const BRUNO_URL = 'https://raw.githubusercontent.com/sap-tutorials/Tutorials/master/tutorials/ai-core-orchestration-grounding/img/Bruno_config.json';
  const sent = (x, f) => x.did('apic-send', e => e.status >= 200 && e.status < 300 && f(e));
  const apiCl = (x, f) => x.did('aicore-api', e => e.via === 'api-client' && e.st < 300 && (!f || f(e)));
  const orchCl = (x, f) => x.did('orch-api', e => e.via === 'api-client' && (!f || f(e)));
  const brunoSteps = (opts) => [
    S_KEY,
    { t: 'Import SAP\'s Bruno collection', d: `Download <a href="${BRUNO_URL}" target="_blank" rel="noopener">Bruno_config.json</a> from SAP's tutorial. Open the <b>API Client</b> (MyBTP home › API Client) and choose <b>Collections ⋯ › Import Collection</b>. The folders 01_resource_group to 08_consume_model appear.`,
      note: `If the download does not start, open the link, save the page as Bruno_config.json and import that file. Or choose <b>Collections ⋯ › Add the MyBTP sample: SAP AI Core</b>: the same folders, with the practice names (${L.rgG}, ${L.gsec}) and base64 values already filled in.`, go: APIC, ok: x => x.did('apic-import', e => e.requests > 10) },
    { t: 'Fill the environment from the service key', d: `On the collection choose <b>⋯ › Environments…</b> and pick an environment. Set ${code('resource_group')} to ${m(L.rgG)} (keep ${code('common_endpoint')} = ${code('/v2/lm/document-grounding')}), then <b>Fill from a service key</b> with ${m(L.aicoreKey)} and <b>Save and Activate</b>.`,
      go: APIC, ok: x => x.did('apic-env', e => (e.vars || {}).resource_group === L.rgG && !!(e.vars || {}).client_id) },
    { t: 'Get a token', d: `Send ${code('get_token')}. Its post-response script stores ${code('access_token')} in the environment; the other requests send it as Bearer token.`, go: APIC, ok: x => sent(x, e => /oauth\/token/.test(e.url)) },
    { t: 'Create the grounding resource group', d: `Send ${code('01_resource_group/create')}: its body has ${code('{{resource_group}}')} and the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}. Then ${code('get_by_id')} until the status is PROVISIONED.`, note: `If ${L.rgG} exists from an earlier exercise you get 409 "already exists": use ${code('get_by_id')} to check it.`,
      go: APIC, ok: x => rgOk() && (apiCl(x, e => e.p.startsWith('/v2/admin/resourceGroups')) || x.did('apic-send', e => /resourceGroups/.test(e.url) && e.status === 409)) },
    { t: 'Deploy orchestration in the group', d: `Send ${code('02_deployments/create_configuration')} (name ${code('orchestration-grounding')}, scenario and executable ${code('orchestration')}), copy the returned id into ${code('create_deployment')} and send it. ${code('get_deployment')} shows RUNNING after a few seconds. Then <b>Fill from a service key</b> again (or copy the ${code('deploymentUrl')}) so ${code('orchestration_service_url')} points to it.`,
      note: 'If one runs there already, keep it.', go: APIC, ok: x => orchRunning(L.rgG) && x.did('apic-send', e => /\/v2\/lm\/deployments/.test(e.url)) },
    { t: 'Create the generic secret', d: `Send ${code('03_generic_secret/create')} with the name ${m(L.gsec)}${opts.store === 'sp' ? ' and SharePoint values (url, clientId, clientSecret, tokenServiceURL, user, password, base64)' : ' and the S3 or SharePoint values in base64'}, and the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}.`,
      go: APIC, ok: x => gsOk() && apiCl(x, e => /^\/v2\/admin\/secrets/.test(e.p)) },
    { t: 'Create the pipeline', d: `Send ${code('04_pipeline/create_pipeline')} with ${code('configuration.destination')} = ${code(L.gsec)}${opts.store === 'sp' ? ` and type ${code('MSSharePoint')} with the site name and include paths of the job descriptions` : ''}. Put the returned ${code('pipelineId')} into ${code('get_pipeline_status_by_pipeline_id')} and send it until FINISHED.`,
      go: APIC, ok: x => apiCl(x, e => e.m === 'POST' && /\/document-grounding\/pipelines$/.test(e.p)) && apiCl(x, e => /\/pipelines\/[^/]+\/status$/.test(e.p)) },
    { t: 'Look at the data repositories', d: `Send ${code('07_retrieval/dataRepositories')}. Each pipeline is a data repository; ${code('retrieval_pipeline')} searches it without a model.`, go: APIC, ok: x => apiCl(x, e => /\/retrieval\/dataRepositories/.test(e.p)) },
    ...(opts.compare ? [{ t: 'Ask without grounding', d: `Send ${code('08_consume_model/direct_model_usage')} with your question${opts.q ? ` (${opts.q})` : ''}. The model answers from general knowledge.`, go: APIC, ok: x => orchCl(x, e => !e.grounding) }] : []),
    { t: opts.compare ? 'Ask with grounding and compare' : 'Ask with grounding', d: `Send ${code('05_orchestration/completion')}: its body has the grounding module with ${code('data_repositories: ["*"]')} and ${code('{{?grounding_response}}')} in the template. The answer now uses your documents; ${code('module_results.grounding')} shows the chunks. Change the question to one about the practice documents, for example ${opts.store === 'sp' ? code('How many vacation days do employees get?') : code('How long is the warranty on a device?')}.`,
      go: APIC, ok: x => repoG() && orchCl(x, e => e.grounding && e.rg === L.rgG) },
  ];
  PR.items['ai-core-orchestration-grounding'].paths.bruno = { label: 'Bruno (MyBTP API Client)', steps: brunoSteps({ store: 'any' }) };
  const jd = PR.items['ai-core-orchestration-grounding-jd'];
  jd.paths.bruno = { label: 'Bruno (MyBTP API Client)', steps: brunoSteps({ store: 'sp', compare: true, q: 'for example: generate five interview questions for this job description' }) };
  jd.intro = 'SAP\'s tutorial sends these as Bruno requests: use the Bruno path in MyBTP\'s API Client, or do the same on the AI Launchpad screens.';
  jd.use = G_USE.filter(r => !/Notebook/.test(r[0]));

  /* ===================== JavaScript SDK paths: a Deno (TypeScript) notebook, as in SAP's tutorials ===================== */
  const viaJs = e => e.via === 'js-sdk';
  const jsOk = (x, re) => x.did('js-run', e => e.ok && re.test(e.code || ''));
  const jsApi = (x, f) => x.did('aicore-api', e => viaJs(e) && e.st < 300 && (!f || f(e)));
  const orchJs = (x, f) => x.did('orch-api', e => viaJs(e) && e.ok !== false && (!f || f(e)));
  const installed = pk => spaces().some(sp => pk.every(n => (BAS.installedOf(sp, DIR) || {})[n]));
  const envOk = () => files().some(([sp, p]) => p === DIR + '/.env' && (() => { const m = /^\s*AICORE_SERVICE_KEY\s*=\s*['"]?(\{.*\})['"]?\s*$/m.exec(sp.fs[p]); return !!m && jsonHasKey(m[1]); })());
  const denoNb = nb => files().some(([sp, p]) => p === `${DIR}/${nb}` && (() => { try { return JSON.parse(sp.fs[p]).metadata.kernelspec.name === 'deno'; } catch (e) { return false; } })());
  const S_NPM = pk => ({ t: 'Install the SAP Cloud SDK for AI', d: `In a terminal (<b>Terminal › New Terminal</b>) run ${code('cd ~/projects/' + L.pyDir)}, ${code('npm init -y')} and ${code('npm install ' + pk.join(' '))}. The packages go to ${code('node_modules')} of the folder.`, go: goSpace, ok: () => installed(pk.filter(n => n !== 'dotenv')) });
  const S_ENV = { t: 'Put the service key into .env', d: `Create ${code(DIRT + '/.env')} with one line: ${code("AICORE_SERVICE_KEY='{\"clientid\": \"...\", \"clientsecret\": \"...\", \"url\": \"...\", \"serviceurls\": {\"AI_API_URL\": \"...\"}}'")} with the values of ${m(L.aicoreKey)}. The value must be a single line: remove the line breaks of the key JSON. The SDK reads it from the working directory.`,
    note: 'Files that start with a dot are shown in the Explorer of MyBTP. In the terminal, cat .env shows the file.', go: goSpace, ok: envOk };
  const S_NB_DENO = nb => ({ t: `Create the notebook ${nb} with the Deno kernel`, d: `Right-click ${code(L.pyDir)} › <b>New File...</b> ${code(nb)}. In the kernel picker (top right of the notebook) choose <b>Deno 2.5.6 (TypeScript)</b>: SAP's JavaScript snippets are TypeScript cells with top-level await, written for Deno's Jupyter kernel. Names from one cell stay available in the next ones.`,
    note: `Outside the notebook, the same code runs as a file: ${code('npx tsx file.ts')} in the terminal. Real BAS needs ${code('deno jupyter --install')} once; MyBTP's dev space has it.`, go: goSpace, ok: () => denoNb(nb) });
  const consumptionJs = v => [
    S_SPACE, S_NPM(['@sap-ai-sdk/ai-api', '@sap-ai-sdk/orchestration', 'dotenv']), S_ENV, S_NB_DENO('orchestration-js.ipynb'),
    { t: 'Create the configuration and the deployment', d: `With ${code('ConfigurationApi.configurationCreate({ name: "orchestration-config", executableId: "orchestration", scenarioId: "orchestration" }, { "AI-Resource-Group": "' + L.rg + '" }).execute()')}, then ${code('DeploymentApi.deploymentCreate({ configurationId }, { "AI-Resource-Group": "' + L.rg + '" }).execute()')}. Set ${code("RESOURCE_GROUP = '" + L.rg + "'")}.`,
      note: 'Skip it if you made the deployment in the Python path: the orchestration client finds any running orchestration deployment of the resource group.', go: goSpace,
      ok: x => (jsApi(x, e => e.m === 'POST' && e.p === '/v2/lm/configurations') && jsApi(x, e => e.m === 'POST' && e.p === '/v2/lm/deployments')) || orchJs(x) },
    Object.assign(S_UPLOAD('cv.txt', 'a résumé with a name, an e-mail and a phone number'), { ok: x => inDir('cv.txt') && jsOk(x, /readFile|readTextFile/), d: `Download ${SM('cv.txt')} and upload it into ${code(L.pyDir)}. Read it with ${code("const cvContent = await readFile('cv.txt', 'utf-8')")} (${code("import { readFile } from 'node:fs/promises'")}).` }),
    { t: v === 2 ? 'Summarize the résumé' : 'Summarize it with three models', d: v === 2
      ? `Create an ${code('OrchestrationClient')} with ${code('promptTemplating: { model: { name: "gpt-4o" }, prompt: { template: [...] } }')} and run ${code('chatCompletion({ placeholderValues: { candidate_resume: cvContent } })')}; print ${code('response.getContent()')}.`
      : `Define ${code('models')} and ${code('promptTemplate')} (user message ${code('Candidate Resume:\\n{{ ?candidate_resume }}')}), then SAP's ${code('generateResponsesForModels(cvContent)')}: one ${code('OrchestrationClient')} per model with ${code('{ resourceGroup: RESOURCE_GROUP }')}.`,
      note: `SAP's list has ${code('anthropic--claude-3.5-sonnet')}, which is retired: use ${code('anthropic--claude-4-sonnet')}, or the failed model's response is undefined and the last line fails.`,
      go: goSpace, ok: x => new Set(x.evs('orch-api').filter(e => viaJs(e) && (e.vars || []).includes('candidate_resume')).map(e => e.model)).size >= (v === 2 ? 1 : 3) },
    ...(v === 1 ? [{ t: 'Compare the answers in model_responses_js.txt', d: `${code('writeFile')} stores the answers in ${code('model_responses_js.txt')}; open it in the Explorer.`, go: goSpace, ok: () => inDir('model_responses_js.txt') }] : []),
  ];
  const optJs = v => [
    S_SPACE, S_NPM(['@sap-ai-sdk/orchestration', 'dotenv']), S_ENV, S_NB_DENO('sentiment-js.ipynb'),
    Object.assign(S_UPLOAD('support-request.txt', 'a German support e-mail with a name, an order number and a phone number'), { ok: x => inDir('support-request.txt') && jsOk(x, /support-request\.txt/), d: `Download ${SM('support-request.txt')} and upload it into ${code(L.pyDir)}. Read it with ${code("await Deno.readTextFile('./support-request.txt')")} or ${code("await readFile('support-request.txt', 'utf-8')")}.` }),
    { t: 'Data masking provider', d: `${code("buildDpiMaskingProvider({ method: 'anonymization', entities: ['profile-person', 'profile-email', 'profile-phone', ...] })")} from ${code('@sap-ai-sdk/orchestration')}; custom entities with a regex work too.`, go: goSpace, ok: x => jsOk(x, /buildDpiMaskingProvider\(/) },
    { t: 'Translation German in, German out', d: `${code("buildTranslationConfig('input', { sourceLanguage: 'de-DE', targetLanguage: 'en-US' })")} and the output config from en-US to de-DE.`, go: goSpace, ok: x => jsOk(x, /buildTranslationConfig\(/) },
    { t: 'Content filters', d: `${code("buildAzureContentSafetyFilter('input', { hate: 'ALLOW_SAFE_LOW', ... })")}, the same for output, and optionally ${code("buildLlamaGuard38BFilter('input', ['hate'])")}.`, go: goSpace, ok: x => jsOk(x, /buildAzureContentSafetyFilter\(/) },
    { t: 'Run with all modules', d: `An ${code('OrchestrationClient')} with ${code('promptTemplating')}, ${code('masking: { masking_providers: [maskingProvider] }')}, ${code('filtering: { input: { filters: [...] }, output: { filters: [...] } }')}${v === 2 ? ` and ${code('translation')}` : ''}; run ${code('chatCompletion({ placeholderValues: { support_text: txtContent } })')} and print ${code('getContent()')}.`,
      note: v === 2 ? `SAP's last snippet puts ${code("resourceGroup: 'grounding'")} inside the module configuration, where the SDK ignores it: the resource group goes in the second argument, ${code(`{ resourceGroup: '${L.rg}' }`)}.` : `SAP's template uses ${code('{{?support_text}}')}, but the last snippet sends ${code('input_text')}: use one name in both places. That snippet also calls ${code('models')}, ${code('deploymentConfig')} and ${code('createModelConfig(modelName)')}, which the tutorial never defines. Add a cell before it: ${code(`const models = ['gpt-4o', 'mistralai--mistral-large-instruct']; const deploymentConfig = { resourceGroup: '${L.rg}' }; const createModelConfig = (name: string) => ({ promptTemplating: { model: { name }, prompt: templating }, masking, translation: translationModuleConfig, filtering: filteringModuleConfig }); const support_request = cvContent;`)}`,
      go: goSpace, ok: x => orchJs(x, e => e.masking && e.filtering && (v === 1 || e.translation) && ((e.vars || []).includes('support_text') || (e.vars || []).includes('input_text'))) },
  ];
  const groundJs = () => [
    S_SPACE, S_NPM(['@sap-ai-sdk/ai-api', '@sap-ai-sdk/orchestration', '@sap-ai-sdk/document-grounding', 'dotenv']), S_ENV, S_NB_DENO('grounding-js.ipynb'),
    { t: 'Create the grounding resource group', d: `${code(`ResourceGroupApi.kubesubmitV4ResourcegroupsCreate({ resourceGroupId: '${L.rgG}', labels: [{ key: 'ext.ai.sap.com/document-grounding', value: 'true' }] }).execute()`)}.`, note: `If ${L.rgG} exists, the call fails with 409 "already exists": keep it.`,
      go: goSpace, ok: x => rgOk() && (jsApi(x, e => e.p.startsWith('/v2/admin/resourceGroups')) || x.did('aicore-api', e => viaJs(e) && e.p === '/v2/admin/resourceGroups' && e.st === 409)) },
    { t: 'Deploy orchestration in the grounding resource group', d: `${code('ConfigurationApi.configurationCreate')} (name ${code('orchestration-grounding')}, scenario and executable ${code('orchestration')}) and ${code('DeploymentApi.deploymentCreate')} with ${code(`{ 'AI-Resource-Group': '${L.rgG}' }`)}; wait for RUNNING.`, note: 'If one runs there from an earlier exercise, use it.', go: goSpace, ok: () => orchRunning(L.rgG) },
    { t: 'Create the generic secret', d: `${code('SecretApi.kubesubmitV4GenericSecretsCreate({ name: "' + L.gsec + '", data: {...}, labels: [...] }, { "AI-Resource-Group": "' + L.rgG + '" }).execute()')}, with base64 values and the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}.`,
      note: `SAP's first snippet has no resource group header, so the secret lands at tenant level and the pipeline cannot find it; use the second form (with the header).`, go: goSpace, ok: x => gsOk() && jsApi(x, e => /^\/v2\/admin\/secrets/.test(e.p)) },
    { t: 'Create the pipeline', d: `${code("import { PipelinesApi } from '@sap-ai-sdk/document-grounding'")} (SAP's snippet leaves the import out), then ${code('PipelinesApi.createPipeline({ type: "S3", configuration: { destination: "' + L.gsec + '" } }, { "AI-Resource-Group": "' + L.rgG + '" }).execute()')} and ${code('getPipelineStatus(pipelineId, ...)')} until FINISHED.`,
      go: goSpace, ok: x => jsApi(x, e => e.m === 'POST' && /\/document-grounding\/pipelines$/.test(e.p)) },
    { t: 'Ask with grounding', d: `An ${code('OrchestrationClient')} with ${code("grounding: buildDocumentGroundingConfig({ placeholders: { input: ['groundingRequest'], output: 'groundingOutput' }, filters: [{ id: 'filter1', data_repositories: ['*'], data_repository_type: 'vector' }] })")} and ${code(`{ resourceGroup: '${L.rgG}' }`)}; ask ${code('How long is the warranty on a device?')} with ${code('Context: {{ ?groundingOutput }}')} in the user message.`,
      go: goSpace, ok: x => repoG() && orchJs(x, e => e.grounding && e.rg === L.rgG) },
  ];
  const JS_USE = nb => [['Folder (JavaScript path)', `${m(DIRT)} with ${m('package.json')}, ${m('node_modules')} and ${m('.env')} (AICORE_SERVICE_KEY from ${m(L.aicoreKey)})`], ['Notebook (JavaScript path)', `${m(nb)}, kernel Deno (TypeScript)`]];
  [['ai-core-orchestration-consumption', 1, consumptionJs(1), 'orchestration-js.ipynb'], ['ai-core-orchestration-consumption-v2', 2, consumptionJs(2), 'orchestration-js.ipynb'],
   ['ai-core-orchestration-consumption-opt', 1, optJs(1), 'sentiment-js.ipynb'], ['ai-core-orchestration-consumption-opt-v2', 2, optJs(2), 'sentiment-js.ipynb'], ['ai-core-orchestration-grounding-v2', 2, groundJs(), 'grounding-js.ipynb']].forEach(([slug, v, steps, nb]) => {
    const it = PR.items[slug]; it.paths.js = { label: 'JavaScript SDK (TypeScript in a Deno notebook)', steps }; it.use = (it.use || []).concat(JS_USE(nb));
  });

  /* ===================== Evaluation and prompt optimization code paths: next batch ===================== */
  ['ai-core-genaihub-evaluation', 'ai-core-genaihub-evaluation-comprehensive', 'ai-core-genaihub-evaluation-with-grounding', 'ai-core-genaihub-prompt-optimization'].forEach(slug => {
    const it = PR.items[slug]; if (!it || !it.paths) return; Object.values(it.paths).forEach(p => { if (p.disabled) p.disabled = NEXT; });
  });

  /* ===================== RAG with the HANA Cloud vector engine (Python) ===================== */
  const T = L.hanaTable;
  const hanaPy = (x, f) => x.did('py-hana', e => f(e));
  const CONNECT = () => `from hdbcli import dbapi
cc = dbapi.connect(
    address='${hanaHost()}',
    port='443',
    user='${L.hanaUser}',
    password='${L.hanaPwd}',
    encrypt=True)`;
  PR.tut('ai-core-genai-hana-vector', {
    about: 'Retrieval augmented generation in Python: load text chunks with embeddings from a CSV into a table of the SAP HANA Cloud vector engine, search it with COSINE_SIMILARITY, and send the best chunks with the question to a model of the generative AI hub.',
    learn: ['How to store embeddings in a REAL_VECTOR column with hdbcli', 'How to embed a question with the generative AI hub SDK and search with COSINE_SIMILARITY or L2DISTANCE', 'How to build a RAG prompt with a LangChain PromptTemplate and ChatOpenAI'],
    intro: `SAP's tutorial was written for ${code('text-embedding-ada-002')} and ${code('gpt-4-32k')}, which SAP has retired. MyBTP uses ${code('text-embedding-3-small')} (the CSV's vectors are made with it) and ${code('gpt-4o-mini')}.`,
    use: [['Dev space', `${m(L.devSpace)} in SAP Business Application Studio`], ['Folder and notebook', `${m(DIRT)}, notebook ${m('hana-rag.ipynb')}`],
      ['SAP HANA Cloud', `instance ${m(L.hanaInst)} (subaccount ${esc(L.aidev)}), user ${m(L.hanaUser)}, password ${m(L.hanaPwd)}, port ${m('443')}`], ['Table you create', `${m(T)} in schema ${m(L.hanaUser)} (the seeded ${m('GRAPH_DOCU')} stays as it is)`],
      ['Embedding model', `${m('text-embedding-3-small')}: a deployment in resource group ${m(L.rg)} (scenario foundation-models)`], ['Chat model', `${m('gpt-4o-mini')} (seeded deployment in ${m(L.rg)})`], ['Credentials', m('~/.aicore/config.json') + ' (key ' + m(L.aicoreKey) + ')']],
    steps: [
      S_SPACE, S_NB('hana-rag.ipynb'),
      S_PIP(['generative-ai-hub-sdk[langchain]', 'hdbcli', 'hana-ml'], `, and later ${code('pip install tiktoken')}`),
      S_CFG,
      Object.assign(S_UPLOAD(`${T}.csv`, '16 chunks of the HANA graph reference, each with a 1536-dimension vector'), { ok: x => inDir(`${T}.csv`) && pyOk(x, /csv\.reader/), d: `Download ${SM(T + '.csv')} (16 chunks of the HANA graph reference with their vectors) and upload it into ${code(L.pyDir)}. Read it with ${code('csv.reader')} into a list ${code('data')}; ${code('data[0]')} is the header row.` }),
      { t: `Connect to ${L.hanaInst}`, d: `Connect with hdbcli. The host is the SQL endpoint of ${m(L.hanaInst)} (HANA Cloud Central › the instance › Connections):${pre(CONNECT())}`, note: 'The instance must be running and allow your IP address (in MyBTP: all IP addresses are allowed by default).',
        go: goSpace, ok: x => hanaPy(x, e => e.op === 'connect' && e.inst === L.hanaInst) },
      { t: `Create the table ${T} and insert the rows`, d: `Run ${code(`CREATE TABLE ${T}(ID1 BIGINT, ID2 BIGINT, L1 NVARCHAR(3), L2 NVARCHAR(3), L3 NVARCHAR(3), FILENAME NVARCHAR(100), HEADER1 NVARCHAR(5000), HEADER2 NVARCHAR(5000), TEXT NCLOB, VECTOR_STR REAL_VECTOR)`)}, then ${code(`cursor.executemany('INSERT INTO ${T}(ID1, ID2, L1, L2, L3, FILENAME, HEADER1, HEADER2, TEXT, VECTOR_STR) VALUES (?,?,?,?,?,?,?,?,?,TO_REAL_VECTOR(?))', data[1:])`)}.`,
        note: 'Check it in the SAP HANA Database Explorer: the table is in the catalog of DBADMIN.', go: goSpace,
        ok: x => hanaPy(x, e => e.op === 'exec' && e.ok && new RegExp(`CREATE\\s+(COLUMN\\s+)?TABLE\\s+"?(DBADMIN"?\\."?)?${T}\\b`, 'i').test(e.sql)) && hanaPy(x, e => e.op === 'exec' && e.ok && new RegExp(`INSERT\\s+INTO\\s+"?(DBADMIN"?\\."?)?${T}\\b`, 'i').test(e.sql)) },
      { t: 'Deploy the embedding model', d: `The question must be embedded with the same model as the chunks. In AI Launchpad open <b>ML Operations › Configurations › Create</b> in ${m(L.rg)}: scenario ${m('foundation-models')}, executable ${m('azure-openai')}, modelName ${m('text-embedding-3-small')}, modelVersion ${m('latest')}; then <b>Create Deployment</b> and wait for Running.`,
        note: `Or in Python with ${code('ai_core_client.configuration.create(..., parameter_bindings=[ParameterBinding("modelName", "text-embedding-3-small"), ParameterBinding("modelVersion", "latest")])')}. If one runs from an earlier exercise, use it.`, go: LPH('configs'), ok: () => embRunning(L.rg) },
      { t: 'Embed text with the generative AI hub', d: `Define ${code('get_embedding(input, model="text-embedding-3-small")')} with ${code('embeddings.create(model_name=model, input=input)')} from ${code('gen_ai_hub.proxy.native.openai')} and try it on a sentence. It returns 1536 numbers.`,
        note: `With SAP's default ${code('text-embedding-ada-002')} the SDK answers "No deployment found with: model_name == text-embedding-ada-002".`, go: goSpace, ok: x => sdkApi(x, e => /\/embeddings$/.test(e.p)) },
      { t: 'Search with COSINE_SIMILARITY', d: `Define ${code('run_vector_search(query, metric="COSINE_SIMILARITY", k=4)')}: it embeds the query and runs ${code(`SELECT TOP {k} "ID2", "TEXT" FROM "${T}" ORDER BY "{metric}"("VECTOR_STR", TO_REAL_VECTOR('{qv}')) {sort}`)} (DESC for cosine, ASC for L2DISTANCE). Try a question about shortest paths.`,
        go: goSpace, ok: x => hanaPy(x, e => e.op === 'exec' && e.ok && /COSINE_SIMILARITY|L2DISTANCE/i.test(e.sql) && new RegExp(T, 'i').test(e.sql)) },
      { t: 'Ask the model with the retrieved context', d: `Make a ${code('PromptTemplate')} with ${code('{context}')} and ${code('{query}')} (SAP imports it from ${code('langchain.prompts')}; ${code('langchain_core.prompts')} also works) and ${code("retrieve_and_query_llm(query, k=4)")} with ${code("ChatOpenAI(proxy_model_name='gpt-4o-mini', max_tokens=8000)")}. Run it with ${code('"I want to calculate a shortest path. How do I do that?"')}.`,
        note: `SAP uses ${code('gpt-4-32k')}, which is retired; MyBTP answers "No deployment found with: model_name == gpt-4-32k".`, go: goSpace,
        ok: x => x.did('fm-chat', e => /gpt/.test(e.model || '')) && pyOk(x, /retrieve_and_query_llm\(/) },
    ],
  });

  /* ===================== Challenge: LangGraph agent on the generative AI hub ===================== */
  PR.chal('py-langgraph-agent', { area: 'models', title: 'LangGraph agent with tools on the generative AI hub', level: 'Intermediate',
    goal: `In a notebook, build a ReAct agent with LangGraph whose model is ${code('gpt-4o-mini')} from the generative AI hub. Give it two tools: one that looks up the stock of a material (your own small dict) and one that converts a quantity to pallets (40 pieces each). Ask "How many pallets do I need for the stock of material TG11?" and get an answer that used both tools.`,
    about: `Dev space ${m(L.devSpace)}, folder ${m(DIRT)}, notebook ${m('agent.ipynb')}, credentials ${m('~/.aicore/config.json')}. The model needs the running deployment of ${m('gpt-4o-mini')} in resource group ${m(L.rg)} (seeded). Packages: ${m('sap-ai-sdk-gen[langchain]')} and ${m('langgraph')}.`,
    hints: [
      'A model that can call tools, a list of tools, and an agent loop that calls the model until it stops asking for tools.',
      `${code('from gen_ai_hub.proxy.langchain.openai import ChatOpenAI')}, ${code('from langchain_core.tools import tool')} (decorate two functions with docstrings) and ${code('from langgraph.prebuilt import create_react_agent')}.`,
      `${code('agent = create_react_agent(ChatOpenAI(proxy_model_name="gpt-4o-mini"), [get_stock, to_pallets])')}, then ${code('res = agent.invoke({"messages": [{"role": "user", "content": "..."}]})')} and print ${code('res["messages"]')}: you see the AIMessage with tool_calls, the ToolMessages and the final answer. Add ${code('checkpointer=MemorySaver()')} and a ${code('thread_id')} to ask a follow-up.`,
    ],
    steps: [
      S_SPACE, S_NB('agent.ipynb'), S_PIP(['sap-ai-sdk-gen[langchain]', 'langgraph']), S_CFG,
      { t: 'Two tools', d: `Two functions with ${code('@tool')} and a docstring each: the docstring is what the model reads to choose a tool.`, go: goSpace, ok: x => pyOk(x, /@tool/) },
      { t: 'The model asks for a tool', d: 'Invoke the agent. The first model answer is a tool call, not text.', go: goSpace, ok: x => x.did('fm-chat', e => e.tools > 0 && e.toolCalls) },
      { t: 'The agent answers with the tool results', d: 'The final message uses the stock and the pallet count.', go: goSpace, ok: x => pyOk(x, /create_react_agent\(|StateGraph\(/) && x.did('fm-chat', e => e.tools > 0 && !e.toolCalls) },
    ] });
})();
