/* SAP Business Application Studio: Guide Center guides with steps and actions (open the Template Wizard, run a command
   in the terminal, insert a snippet into the project, open a tool). Guides for the GenAI developer path:
   create and run a CAP project, call the generative AI hub with the SAP Cloud SDK for AI, deploy to Cloud Foundry.
   Sources: SAP Help BAS "Guide Center"; capire; SAP Cloud SDK for AI docs (Orchestration chat completion, Connecting to
   AI Core with cds bind); SAP AI Core help (orchestration deployment). */
'use strict';
(function () {
  const BAS = window.BAS; const FS = BAS.fs; const PROJ = BAS.PROJ;
  const capProjects = sp => FS.list(sp, PROJ).filter(([n, k]) => k === 'dir' && /@sap\/cds/.test(sp.fs[`${PROJ}/${n}/package.json`] || '')).map(([n]) => n);
  const pickProject = (sp, title, fn) => { const ps = capProjects(sp); if (!ps.length) { toast('Create a CAP project first (step 1 of the first guide)'); return; } if (ps.length === 1) return fn(PROJ + '/' + ps[0]); const t = (sp.terms || []).find(x => x.id === sp.curTerm); const cur = t && BAS.fs.projectOf(sp, t.cwd); const def = cur && ps.includes(cur.split('/').pop()) ? cur.split('/').pop() : ps[0]; form({ title, size: 'sm', fields: [{ name: 'p', label: 'Project', type: 'select', placeholder: false, value: def, options: ps }], submit: 'OK', onSubmit: v => fn(PROJ + '/' + v.p) }); };
  const svcFile = (sp, root) => Object.keys(sp.fs).filter(f => f.startsWith(root + '/srv/') && f.endsWith('.cds')).sort()[0];
  const svcName = (sp, f) => (/service\s+(\w+)/.exec(sp.fs[f] || '') || [])[1];
  const run = (sp, cmd) => pickProject(sp, 'Run in Project', root => BAS.termRun(sp, cmd, root));
  const AI_HANDLER = (svc, fn) => `const cds = require('@sap/cds');
const { OrchestrationClient } = require('@sap-ai-sdk/orchestration');

module.exports = class ${svc} extends cds.ApplicationService {
  init() {
    // Orchestration service of the generative AI hub (SAP AI Core).
    // The client finds the AI Core credentials in the service binding (VCAP_SERVICES "aicore"),
    // locally after "cds bind -2 aicore" and "cds watch --profile hybrid".
    const client = new OrchestrationClient({
      promptTemplating: {
        model: { name: 'gpt-4o-mini', params: { max_tokens: 500, temperature: 0.2 } },
        prompt: {
          template: [
            { role: 'system', content: 'You are a helpful assistant for SAP BTP developers. Answer in at most three sentences.' },
            { role: 'user', content: '{{?question}}' }
          ]
        }
      }
    }, { resourceGroup: 'default' });

    this.on('${fn}', async (req) => {
      const { question } = req.data;
      if (!question) return req.reject(400, 'Please ask a question.');
      const response = await client.chatCompletion({
        placeholderValues: { question }
      });
      console.log('Token usage:', JSON.stringify(response.getTokenUsage()));
      return response.getContent();
    });

    return super.init();
  }
};
`;
  BAS.GUIDES = [
    { id: 'cap', title: 'Create and run a CAP project', desc: 'Generate a CAP project with the Template Wizard, install its dependencies and run it locally.', steps: [
      { t: 'Create the project', d: 'Open the Template Wizard, choose <b>CAP Project</b>, enter a name (for example <code>genai-app</code>) and select <b>Basic Sample</b>. The wizard runs npm install for you.', a: [['Open Template Wizard', sp => BAS.openTab(sp, { k: 'wizard', step: 0 }, 'wizard')]] },
      { t: 'Run the project', d: '<code>cds watch</code> compiles the CDS model, fills an in-memory SQLite database from the CSV files in db/data, serves the services and restarts on every saved change.', a: [['Run cds watch', sp => run(sp, 'cds watch')]] },
      { t: 'Open the service', d: 'When "A service is listening to port 4004" shows, choose <b>Open in a New Tab</b>. The index page lists the service endpoints; select an entity to see its data as OData JSON.', a: [['Open localhost:4004', sp => BAS.preview(sp, 'http://localhost:4004/')]] },
    ] },
    { id: 'genai', title: 'Call the generative AI hub from a CAP service', desc: 'Use the SAP Cloud SDK for AI (@sap-ai-sdk/orchestration) in a CAP function that answers questions.', steps: [
      { t: 'Check the orchestration deployment', d: 'The SDK calls the <b>orchestration</b> deployment of SAP AI Core in resource group <b>default</b>. Check in SAP AI Launchpad › ML Operations › Deployments that one is <b>Running</b>.', a: [['Open SAP AI Launchpad Deployments', () => go('#/launchpad/ml-operations/deployments')]] },
      { t: 'Install the SDK', d: 'Adds <code>@sap-ai-sdk/orchestration</code> to package.json and installs it.', a: [['npm add @sap-ai-sdk/orchestration', sp => run(sp, 'npm add @sap-ai-sdk/orchestration')]] },
      { t: 'Add a function to the service', d: 'Adds <code>function ask(question : String) returns String;</code> to the service definition.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = svcFile(sp, root); if (!f) { toast('The project has no service in srv/*.cds'); return; } let c = sp.fs[f]; if (/function\s+ask\s*\(/.test(c)) { toast('The function ask exists already'); BAS.openFile(sp, f); return; } const i = c.lastIndexOf('}'); c = c.slice(0, i).replace(/\s*$/, '\n') + '  function ask(question : String) returns String;\n' + c.slice(i); FS.write(sp, f, c); save(); BAS.onSave(sp, f); BAS.openFile(sp, f); toast('Snippet inserted'); })]] },
      { t: 'Implement the handler', d: 'Creates the implementation next to the service file (same name, .js). It builds an <b>OrchestrationClient</b> with a prompt template and returns <code>response.getContent()</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = svcFile(sp, root); if (!f) { toast('The project has no service in srv/*.cds'); return; } const js = f.replace(/\.cds$/, '.js'); const svc = svcName(sp, f) || 'Service'; if (FS.isFile(sp, js) && sp.fs[js].trim()) { toast(`${js.split('/').pop()} exists; open it and add the handler yourself`); BAS.openFile(sp, js); return; } FS.write(sp, js, AI_HANDLER(svc, 'ask')); save(); BAS.onSave(sp, js); BAS.openFile(sp, js); toast('Snippet inserted'); })]] },
      { t: 'Bind SAP AI Core for hybrid testing', d: 'Log in to Cloud Foundry (org of the subaccount with SAP AI Core) and bind the instance. <code>cds bind</code> stores only a reference in .cdsrc-private.json; the credentials are read when the app starts.', a: [['Log in to Cloud Foundry', sp => { sp.ui.side = 'cf'; save(); render(); }], ['cds bind -2 aicore', sp => run(sp, 'cds bind -2 aicore')]] },
      { t: 'Run with the binding and test', d: 'Run with the hybrid profile, then call the function, for example <code>GET http://localhost:4004/odata/v4/&lt;service&gt;/ask(question=\'What is SAP BTP\')</code> from the preview or a .http file.', a: [['cds watch --profile hybrid', sp => run(sp, 'cds watch --profile hybrid')], ['Create test.http', sp => pickProject(sp, 'Create test.http', root => { const f = svcFile(sp, root); const M = CAP.model(FS.files(sp, root)); const s = Object.values(M.services)[0]; const p = root + '/test/ask.http'; FS.write(sp, p, `@server = http://localhost:4004\n\n### Ask the generative AI hub\nGET {{server}}${s ? s.path : '/odata/v4/service'}/ask(question='What is SAP BTP')\n\n### The same as POST, if you declare ask as an action\n# POST {{server}}${s ? s.path : ''}/ask\n# Content-Type: application/json\n#\n# { "question": "What is SAP BTP" }\n`); save(); BAS.openFile(sp, p); })]] },
    ] },
    { id: 'deploy', title: 'Deploy a CAP project to Cloud Foundry', desc: 'Add SAP HANA Cloud, XSUAA and an MTA descriptor, build the archive and deploy it.', steps: [
      { t: 'Add deployment configuration', d: '<code>cds add hana,xsuaa,mta</code> adds @cap-js/hana and @sap/xssec, xs-security.json and mta.yaml with an HDI container and an XSUAA instance. Run <code>npm install</code> afterwards.', a: [['cds add hana,xsuaa,mta', sp => run(sp, 'cds add hana,xsuaa,mta && npm install')]] },
      { t: 'Bind SAP AI Core in mta.yaml', d: 'The deployed app needs the AI Core binding too. Add the existing instance as a resource and require it in the srv module:<pre>  - name: aicore\n    type: org.cloudfoundry.existing-service\n    parameters:\n      service-name: aicore</pre>and under the srv module <code>requires: - name: aicore</code>.', a: [['Insert Snippet', sp => pickProject(sp, 'Insert Snippet', root => { const f = root + '/mta.yaml'; if (!FS.isFile(sp, f)) { toast('Run cds add mta first'); return; } let y = sp.fs[f]; if (/service-name:\s*aicore/.test(y)) { toast('aicore is already in mta.yaml'); BAS.openFile(sp, f); return; } y = y.replace(/(\n  - name: [\w-]+-srv[\s\S]*?\n    requires:\n)/, '$1      - name: aicore\n'); y = y.replace(/\nresources:\n/, '\nresources:\n  - name: aicore\n    type: org.cloudfoundry.existing-service\n    parameters:\n      service-name: aicore\n'); FS.write(sp, f, y); save(); BAS.openFile(sp, f); toast('Snippet inserted'); })]] },
      { t: 'Build the MTA archive', d: '<code>mbt build</code> runs npm ci and cds build --production and writes mta_archives/&lt;id&gt;_&lt;version&gt;.mtar.', a: [['mbt build', sp => run(sp, 'mbt build')]] },
      { t: 'Deploy', d: 'Log in and target the space (Cloud Foundry view), then deploy the archive. The MultiApps plugin creates the services and apps; see them in the cockpit under Cloud Foundry › Spaces.', a: [['Log in to Cloud Foundry', sp => { sp.ui.side = 'cf'; save(); render(); }], ['cf deploy', sp => pickProject(sp, 'Deploy', root => { const a = Object.keys(sp.mtar || {}).filter(p => p.startsWith(root + '/') && FS.isFile(sp, p)).pop(); if (!a) { toast('Build the MTA archive first'); return; } BAS.termRun(sp, `cf deploy ${a.replace(root + '/', '')}`, root); })]] },
      { t: 'Call the deployed service', d: 'With XSUAA, the service needs a JWT. Create a service key of the XSUAA instance (<code>cf create-service-key &lt;app&gt;-auth key</code>, <code>cf service-key &lt;app&gt;-auth key</code>), get a token with the client credentials (<code>curl -X POST &lt;url&gt;/oauth/token -u "&lt;clientid&gt;:&lt;clientsecret&gt;" -d grant_type=client_credentials</code>) and send it as <code>Authorization: Bearer &lt;token&gt;</code>.', a: [] },
    ] },
  ];
  BAS.guideView = (sp, tb) => {
    const g = BAS.GUIDES.find(x => x.id === tb.g) || BAS.GUIDES[0]; tb.done = tb.done || {};
    return `<div class="bx-guide"><div class="bx-gl">${BAS.GUIDES.map(x => `<a class="${x === g ? 'on' : ''}" data-cb="${cb(() => { tb.g = x.id; save(); render(); })}">${esc(x.title)}</a>`).join('')}</div>
      <div class="bx-gb"><h1>${esc(g.title)}</h1><p class="muted">${esc(g.desc)}</p>${g.steps.map((s, i) => `<div class="bx-gs ${tb.done[g.id + i] ? 'done' : ''}"><div class="bx-gn">${tb.done[g.id + i] ? '<ui5-icon name="accept"></ui5-icon>' : i + 1}</div><div><h3>${esc(s.t)}</h3><div class="bx-gd">${s.d}</div><div class="bx-ga">${s.a.map(([l, fn]) => `<ui5-button data-cb="${cb(() => { tb.done[g.id + i] = true; save(); fn(sp); })}">${esc(l)}</ui5-button>`).join('')}<ui5-checkbox text="Done" ${tb.done[g.id + i] ? 'checked' : ''} data-cb="${cb(() => { tb.done[g.id + i] = !tb.done[g.id + i]; save(); render(); })}"></ui5-checkbox></div></div></div>`).join('')}</div></div>`;
  };
})();
