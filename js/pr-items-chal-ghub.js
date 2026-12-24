/* Practice challenges, tracks "Generative AI hub" (G1-G4, area 'models') and "Prompt Registry" (R1-R2, area 'orch') of the
   plan "SAP GenAI developer plan for MyBTP". G1 and G2 build the team resource group hr-genai with its own orchestration
   deployment and a model restriction; G3 moves a running deployment off a model version that retires soon (the start
   hook puts that deployment there); G4 reads capacity units in Costs and Usage. R1 versions a template in Prompt
   Management, R2 keeps one as a file in the Git repository of a CAP project. Checks read the saved AI Launchpad and
   cockpit model, the run events of the launchpad and the learner's typed answers. */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const LPH = p => '#/launchpad/' + p;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#';
  const BOOK_AIC = { t: 'SAP AI book: SAP AI Core and SAP AI Launchpad', url: NOTES + 'sap-ai-sap-ai-core-launchpad' };
  const BOOK_GA = { t: 'SAP BTP book: global account tools (costs and usage)', url: NOTES + 'sap-btp-btp-global-account-tools' };
  const BOOK_REG = { t: 'SAP AI book: Prompt Registry', url: NOTES + 'sap-ai-tutorial-ai-core-genaihub-prompt-registry' };
  const ai = () => (typeof S !== 'undefined' && S && S.ai) || {};
  const byName = (list, name, rg) => (list || []).filter(x => x.name === name && (!rg || x.rg === rg));
  const cfgOf = d => (ai().configs || []).find(c => c.id === d.config);
  const id = key => String(key || '').split('@')[0]; // events carry model keys such as gpt-5-mini@2025-08-07
  const runningOf = c => !!c && (ai().deployments || []).some(d => d.config === c.id && d.status === 'RUNNING');

  /* ---------- typed answers ---------- */
  // 1,234.5 or 1.234,5 or 1234.5 CU: every reading of the separators that makes sense
  const nums = v => { const t = String(v).replace(/[^\d.,-]/g, ''); if (!/\d/.test(t)) return []; const out = [t.replace(/,/g, ''), t.replace(/\./g, '').replace(',', '.')].map(Number).filter(n => !Number.isNaN(n)); return [...new Set(out)]; };
  const near = (v, want, tol) => nums(v).some(n => Math.abs(n - want) <= tol);
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  // the date iso (YYYY-MM-DD) in any usual spelling: 2027-01-14, 14 January 2027, Jan 14, 2027, 14.01.2027
  const isDate = (v, iso) => { const [y, mo, d] = iso.split('-').map(Number); const t = String(v).toLowerCase(); const word = MON.findIndex(x => t.includes(x)) + 1; const n = (t.match(/\d+/g) || []).map(Number);
    if (word) return word === mo && n.includes(d) && (n.includes(y) || n.includes(y % 100));
    return n.length === 3 && n.slice().sort((a, b) => a - b).join() === [d, mo, n.includes(y) ? y : y % 100].sort((a, b) => a - b).join(); };

  /* ---------- G1, G2: the team resource group ---------- */
  const RG = 'hr-genai', ORC = 'hr-orchestration', ALLOW = ['gpt-5-mini', 'gemini-3.5-flash'];
  const ALLOW_OLD = ['gpt-4o-mini', 'gemini-2.5-flash']; // the two models of this challenge until December 2026: a deployment made with them still counts
  const FILTER = '[{"modelName": "gpt-5-mini", "modelVersions": ["2025-08-07"]}, {"modelName": "gemini-3.5-flash", "modelVersions": ["001"]}]';
  const rg = () => (ai().rgs || []).find(r => r.id === RG);
  const orc = () => byName(ai().configs, ORC, RG).filter(c => c.scenario === 'orchestration');
  // the two allowed models of a configuration, or null when its filter is another one
  const allowed = c => { const f = window.LP && LP.modelFilter ? LP.modelFilter({ config: c.id }) : null; return (f && !f.err && f.type === 'allow' && [ALLOW, ALLOW_OLD].find(l => f.list.length === l.length && l.every(n => f.list.some(x => x.modelName === n)))) || null; };
  const allowOnly = c => !!allowed(c);
  const lists = () => orc().filter(c => allowOnly(c) && runningOf(c)).map(allowed);
  const inRg = (x, f) => ['pe-run', 'chat-msg', 'orch-run', 'orch-api'].some(t => x.evs(t).some(e => e.rg === RG && f(e, t)));
  const answered = (e, t) => lists().some(l => l.includes(id(e.model))) && (t === 'pe-run' ? !e.blocked && (!e.code || e.code === 200) : t === 'chat-msg' ? true : !!e.ok);
  const refused = (e, t) => !!e.model && lists().some(l => !l.includes(id(e.model))) && (t === 'pe-run' ? e.code === 400 : t === 'chat-msg' ? true : !e.ok);

  /* ---------- G3: the deployment on a retiring model version ---------- */
  const OLD = 'helpdesk-bot-gpt4o', NEW = 'helpdesk-bot-gpt54', OLDV = '2024-05-13';
  const oldModel = () => (typeof MODELS !== 'undefined' ? MODELS : []).find(x => x.id === 'gpt-4o' && x.version === OLDV) || { retire: '2027-01-14' };
  const bot = () => (ai().deployments || []).find(d => d.prac === 'helpdesk');
  const pinsOld = c => !!c && (c.params || {}).modelName === 'gpt-4o' && (c.params || {}).modelVersion === OLDV;
  // GPT-5.4 is the replacement; until December 2026 this challenge asked for the latest GPT-4o
  const movedOn = c => !!c && c.executable === 'azure-openai' && ['gpt-5.4', 'gpt-4o'].includes((c.params || {}).modelName) && !pinsOld(c);
  function seedBot() {
    const a = ai(); if (!a.configs || !a.deployments) return;
    let c = byName(a.configs, OLD, L.rg).find(pinsOld);
    if (!c) { c = { id: guid(), name: OLD, rg: L.rg, scenario: 'foundation-models', executable: 'azure-openai', version: '0.0.1', params: { modelName: 'gpt-4o', modelVersion: OLDV }, artifacts: {}, created: '2025-02-10T08:12:00Z' }; a.configs.push(c); }
    let d = bot(); if (!d) { d = { id: hexId('d'), rg: L.rg, created: '2025-02-10T08:14:00Z', duration: 'Standard', prac: 'helpdesk' }; a.deployments.push(d); }
    Object.assign(d, { config: c.id, status: 'RUNNING', target: 'RUNNING', lastGood: c.id, err: null, updErr: null, finished: null }); delete d._r; delete d._upd;
    save();
  }

  /* ---------- G4: capacity units of AI-Dev in the last full month ---------- */
  const LAST = 10; // index of the last full month; 11 is the current month (estimate)
  const months = () => (window.Cockpit && Cockpit.costMonths ? Cockpit.costMonths() : []);
  const monthName = () => (months()[LAST] || { long: 'the last full month' }).long;
  const aiLine = () => (window.Cockpit && Cockpit.costLines ? Cockpit.costLines() : []).find(l => l.t === 'aicore' && l.p === 'extended' && l.sa.name === L.aidev);
  const used = () => (aiLine() || { q: [] }).q[LAST] || 0;
  const topModel = () => { const l = aiLine(); if (!l || !Cockpit.aicoreSplit) return ''; const by = {}; Cockpit.aicoreSplit(l, LAST).forEach(x => { by[x.app] = (by[x.app] || 0) + x.q; }); return (Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [''])[0]; };
  // the Usage or Billing tab is open with both filters (they are in the address)
  const usageOf = () => { const l = aiLine(); const [h, q] = location.hash.split('?'); const f = new URLSearchParams(q || ''); return !!l && /\/ga\/usage$/.test(h) && ['usage', 'billing'].includes(f.get('tab')) && f.get('svc') === 'aicore' && f.get('acct') === 'sa:' + l.sa.id; };
  const budget = () => { const l = aiLine(); return !!l && ((S.ga || {}).budgets || []).find(b => b.type === 'Charged Usage' && (b.scopeSa || []).length === 1 && b.scopeSa[0] === l.sa.id && (b.scopePlans || []).length === 1 && b.scopePlans[0] === 'aicore:extended'); };
  const FACTOR = 1.90385; // capacity units per GenAI token in SAP's example (SAP Help, Metering and Pricing for SAP AI Core)
  const EST = { req: 30000, tin: 500, tout: 300, model: 'gpt-5-mini' }; // the output includes the reasoning tokens
  const estCu = () => { const mm = typeof model === 'function' ? model(EST.model) : { inCost: 0, outCost: 0 }; return (EST.req * EST.tin / 1000 * mm.inCost + EST.req * EST.tout / 1000 * mm.outCost) * FACTOR; };

  /* ---------- R1, R2: prompt registry ---------- */
  const REPLY = 'support-reply', RVARS = ['customer', 'issue', 'tone'];
  const head = t => (t.revs || [])[(t.revs || []).length - 1] || t;
  const varsOf = r => (window.LP && LP.vars ? LP.vars((r.messages || []).map(x => x.content).join('\n')) : []);
  const tplV = (x, name, v) => { const l = (ai().templates || []).filter(t => t.name === name && t.version === v); return l.find(t => x.added('tpl').some(o => o.t === t)) || null; };
  const PT = 'leave-answer', PTF = `prompts/${PT}.prompttemplate.ai.sap.yaml`, REPO = 'hr-assistant', APP = 'hr-assistant-prompts';
  const PT_YAML = `name: ${PT}
version: 1.0.0
scenario: hr-assistant
spec:
  template:
    - role: "system"
      content: "You are the HR assistant of Acme. Answer in at most three sentences, only from the policy text."
    - role: "user"
      content: "Policy: {{ ?policy }} Question: {{ ?question }}"
  defaults:
    policy: "Up to 12 paid sick days per year. A medical certificate is needed from the 3rd consecutive day."`;
  const ghKey = u => (window.BAS && BAS.ghKey ? BAS.ghKey(u) : '');
  // the learner's pushed CAP project with the template file
  const pushed = () => Object.keys((typeof S !== 'undefined' && S.gh) || {}).find(k => k.endsWith('/' + REPO) && Object.keys(S.gh[k].files || {}).includes(PTF) && /"@sap\/cds"/.test(S.gh[k].files['package.json'] || ''));
  const apps = () => (ai().apps || []).filter(a => { const k = pushed(); return !!k && ghKey(a.repo) === k; });
  const synced = v => apps().some(a => a.sync && (a.sync.resources || []).some(r => r.kind === 'PromptTemplate' && r.id === PT && r.version === v && r.status === 'Synced'));
  const decl = v => (ai().templates || []).find(t => t.name === PT && t.version === v && t.managedBy === 'declarative');

  PR.chal('chal-gh-rg', { area: 'models', title: 'G1 · A resource group for your team', level: 'Foundational', book: BOOK_AIC, mins: 10, go: LPH('rgs'),
    goal: `The HR team starts its own generative AI project. Give it a separate space in SAP AI Core: the resource group ${m(RG)}, with a label that says which team owns it, and switch SAP AI Launchpad to it.`,
    about: `Configurations, deployments, executions and secrets belong to one resource group and are not visible in another. Usage is reported per resource group too, so each team sees what it consumes. A new resource group starts empty, without an orchestration deployment; G2 adds one.`,
    use: [['Resource group', `${m(RG)} (new)`], ['Label', `key ${m('team')} (SAP AI Core stores it as ${m('ext.ai.sap.com/team')}), value ${m('hr')}`]],
    hints: ['Resource groups are administration: look in SAP AI Core Administration, not in Workspaces. Workspaces only selects one.',
      `SAP AI Launchpad › SAP AI Core Administration › <b>Resource Groups</b> › Add. In the dialog, the + next to Labels adds a label. The switch to another resource group is in <b>Workspaces</b> or in the header.`,
      `Resource Group ID ${code(RG)}; Labels › + › key ${code('team')}, value ${code('hr')}; Create. Wait until the status changes from PROVISIONING to PROVISIONED (a few seconds), then Workspaces › your connection › ${code(RG)}.`],
    steps: [
      { t: `Resource group ${RG}`, d: 'Created and provisioned.', go: LPH('rgs'), ok: () => { const r = rg(); return !!r && r.status === 'PROVISIONED'; } },
      { t: 'A label says who owns it', d: `Label ${code('team')} with the value ${code('hr')}.`, go: LPH('rgs'), ok: () => { const r = rg(); return !!r && (r.labels || []).some(l => l.k === 'ext.ai.sap.com/team' && String(l.v).trim().toLowerCase() === 'hr'); } },
      { t: `SAP AI Launchpad works in ${RG}`, d: 'It is the selected resource group in the header.', go: LPH('workspaces'), ok: () => !!rg() && ai().rg === RG }] });

  PR.chal('chal-gh-orch', { area: 'models', title: 'G2 · Your own orchestration deployment, limited to two models', level: 'Intermediate', book: BOOK_AIC, mins: 20, go: LPH('configs'),
    goal: `Deploy the orchestration service in ${m(RG)} so that the HR team can use exactly two models, ${ALLOW.map(x => m(x)).join(' and ')}. Prove both sides: an allowed model answers, another one is refused.`,
    about: `Needs G1. The resource group ${m('default')} usually has an orchestration deployment already; you create your own for another resource group, or to restrict models. The restriction sits in the configuration: ${code('modelFilterList')} is a JSON list of models and versions, ${code('modelFilterListType')} is ${code('allow')} (only these) or ${code('deny')} (all but these).`,
    use: [['Resource group', `${m(RG)} (from G1)`], ['Configuration', `${m(ORC)}, scenario ${m('orchestration')}, executable ${m('orchestration')}`], ['Allowed models', `${m('gpt-5-mini')} version ${m('2025-08-07')}, ${m('gemini-3.5-flash')} version ${m('001')}`]],
    hints: ['A deployment runs a configuration, and the configuration carries the parameters. Look at the parameters of the orchestration executable.',
      `With ${m(RG)} selected: ML Operations › <b>Configurations</b> › Create, scenario and executable ${code('orchestration')}; the step Input Parameters has the two model filter fields. Then <b>Create Deployment</b> from the configuration. Try it in the Prompt Editor, Chat or Orchestration with different models.`,
      `Name ${code(ORC)}; ${code('modelFilterList')}:${pre(FILTER)}${code('modelFilterListType')}: ${code('allow')}. Create, Create Deployment, wait for Running. In the <b>Prompt Editor</b> select ${code('gpt-5-mini')} and run any prompt (an answer), then select ${code('gpt-5.4')} and run again (an error; Error Details says "Model gpt-5.4 not supported.").`],
    steps: [
      { t: `Configuration ${ORC} with the allow list`, d: `In ${code(RG)}: the two models in modelFilterList, type allow.`, go: LPH('configs'), ok: () => orc().some(allowOnly) },
      { t: 'Its deployment is running', d: 'Status Running, in the same resource group.', go: LPH('deployments'), ok: () => orc().filter(allowOnly).some(runningOf) },
      { t: 'An allowed model answers', d: `A run in ${code(RG)} with gpt-5-mini or gemini-3.5-flash.`, go: LPH('prompt-editor'), ok: x => orc().filter(allowOnly).some(runningOf) && inRg(x, answered) },
      { t: 'Another model is refused', d: `The same prompt with a model that is not on the list, for example gpt-5.4: 400, model not supported.`, go: LPH('prompt-editor'), ok: x => orc().filter(allowOnly).some(runningOf) && inRg(x, refused) }] });

  PR.chal('chal-gh-retire', { area: 'models', title: 'G3 · Replace a model before it retires', level: 'Intermediate', book: BOOK_AIC, mins: 15, go: LPH('deployments'), onStart: seedBot,
    goal: `The help desk bot runs on the deployment of ${m(OLD)} in the resource group ${m(L.rg)}. Its configuration names a fixed GPT-4o version that retires soon. Find out when, then move the bot to GPT-5.4, the model suggested as its replacement. Apps call the deployment by its ID, so the ID must not change.`,
    about: `A deployment that names a model version stops working on that version's retirement date. Two ways out: name a newer version (manual upgrade), or use the version ${code('latest')}, so that SAP AI Core moves the deployment to the newest version of the same model on its own (auto upgrade). Here ${code('latest')} alone would only buy a few months, because the newer GPT-4o versions are deprecated too: the bot needs another model. A configuration cannot be changed once it exists; a deployment can get another configuration. In a real project, test the app with the new model first: GPT-5.4 expects ${code('max_completion_tokens')} where GPT-4o took ${code('max_tokens')}. Starting this challenge puts the bot's configuration and deployment into ${m(L.rg)}.`,
    use: [['Resource group', m(L.rg)], ['Configuration in use', `${m(OLD)} (there when you start)`], ['New configuration', `${m(NEW)}, scenario ${m('foundation-models')}, executable ${m('azure-openai')}, modelName ${m('gpt-5.4')}, modelVersion ${m('latest')}`]],
    hints: ['Read the version in the configuration, then its retirement date in the Model Library. The bot keeps its URL if you update the deployment instead of creating a second one.',
      `ML Operations › <b>Configurations</b> › ${m(OLD)} shows modelVersion. Generative AI Hub › <b>Model Library</b> hides deprecated models: remove the view setting Hide Deprecated, open GPT-4o and choose that version; the section Deprecation has the date and the replacement. Then create the new configuration, open the bot's deployment in <b>Deployments</b> and choose <b>Update</b>.`,
      `Configurations › Create: name ${code(NEW)}, scenario ${code('foundation-models')}, executable ${code('azure-openai')}, ${code('modelName')} = ${code('gpt-5.4')}, ${code('modelVersion')} = ${code('latest')}. Deployments › the one that runs ${m(OLD)} › Update › select ${code(NEW)} › Update. The status goes to Pending and back to Running with the same ID.`],
    steps: [
      { t: 'When does the version in use retire?', d: `Look up the model version in the configuration ${code(OLD)}, then its card in the Model Library, where deprecated models are hidden at first.`, go: LPH('configs'),
        ask: `On which date does the GPT-4o version of ${esc(OLD)} retire?`, askl: 'Retirement date', askph: 'A date', answer: v => isDate(v, oldModel().retire) || (isDate(v, '2027-04-14') ? `That is the date of a newer GPT-4o version. The configuration names version ${OLDV}: choose it on the model's page.` : 'Not that date. Check which version the configuration names, then its retirement date in the Model Library.'),
        why: () => `Version ${OLDV}: from that day on, a deployment that names it stops working.` },
      { t: 'A configuration with the new model', d: `${code(NEW)}: gpt-5.4 with ${code('latest')}, so that later versions of GPT-5.4 come on their own.`, go: LPH('configs'),
        ok: x => x.added('cfg').some(c => c.rg === L.rg && movedOn(c)) },
      { t: 'The bot runs on it, under the same ID', d: 'The deployment was updated, not replaced: Running again with the new configuration.', go: LPH('deployments'),
        ok: () => { const d = bot(); const c = d && cfgOf(d); return !!d && d.status === 'RUNNING' && movedOn(c); } },
      { t: 'Nothing runs on the old version any more', d: `No running deployment in ${code(L.rg)} names version ${code(OLDV)}.`, go: LPH('deployments'),
        ok: () => { const d = bot(); return !!d && !pinsOld(cfgOf(d)) && !(ai().deployments || []).some(y => y.rg === L.rg && y.status === 'RUNNING' && pinsOld(cfgOf(y))); } }] });

  PR.chal('chal-gh-usage', { area: 'models', title: 'G4 · Read what your AI usage costs, and get warned in time', level: 'Foundational', book: BOOK_GA, mins: 20, go: '#/cockpit/ga/usage?tab=usage',
    goal: `Your manager asks what the generative AI hub consumed in the subaccount ${m(L.aidev)} last month, and which model used the most. Find both in the cockpit, then set up a budget that warns before the usage grows by much.`,
    about: `SAP AI Core is metered in capacity units (CU). Each model has token cost factors that turn input and output tokens into GenAI tokens; SAP AI Core converts those into capacity units. The report breaks the total down by application (the model) and by instance (the resource group).`,
    use: [['AI Launchpad connection', null], ['Resource group', null], ['Subaccount', m(L.aidev)], ['Service', `${m('SAP AI Core')}, plan ${m('extended')}, metric Capacity Units`], ['Budget', `${m('AI Core AI-Dev')}, type ${m('Charged Usage')}, threshold ${m('80')} %`]],
    hints: ['The global account collects the usage of all its subaccounts. The tabs of Costs and Usage show it from different sides.',
      `Global account › <b>Costs and Usage</b> › Usage: filter by SAP AI Core, ${m(L.aidev)} and the month. For the models: tab Billing › the row's View Details, or Export. Budgets have their own tab.`,
      `Usage tab: service SAP AI Core, subaccount ${code(L.aidev)}, last full month: the row shows the capacity units. Billing tab, same filters › actions › View Details › Applications: the first row is the biggest. Budgets › Create: name ${code('AI Core AI-Dev')}, type Charged Usage, subaccount ${code(L.aidev)}, service plan ${code('aicore - extended')}, an amount about 20 % above last month, threshold 80.`],
    steps: [
      { t: `SAP AI Core usage of ${L.aidev}`, d: 'Costs and Usage, filtered by the service and the subaccount.', go: '#/cockpit/ga/usage?tab=usage', ok: usageOf },
      { t: 'Capacity units of the last full month', d: 'The current month is only an estimate, so take the month before.', go: '#/cockpit/ga/usage?tab=usage',
        ask: () => `How many capacity units did SAP AI Core use in ${esc(L.aidev)} in ${esc(monthName())}?`, askl: 'Capacity units', askph: 'A number',
        answer: v => { const l = aiLine(); if (near(v, used(), 0.6)) return true; if (l && near(v, l.q[11], 0.6)) return 'That is the estimate of the current month. Set the month filter to the last full month.'; return `Not that number. Filter by SAP AI Core and ${L.aidev}, and pick ${monthName()}.`; } },
      { t: 'The model that used the most', d: 'The breakdown by application, in View Details or in the export.', go: '#/cockpit/ga/usage?tab=billing',
        ask: () => `Which model used the most capacity units in ${esc(L.aidev)} in ${esc(monthName())}?`, askl: 'Model', askph: 'A model name', answer: v => { const t = topModel(); const n = s => String(s).toLowerCase().replace(/^.*--/, '').replace(/[^a-z0-9.]/g, ''); return !!t && n(v) === n(t) || `Not that one. View Details on the SAP AI Core row of ${monthName()} lists the applications by usage.`; } },
      { t: 'A budget that warns at 80 %', d: `Type Charged Usage, only SAP AI Core extended in ${code(L.aidev)}, threshold 80 %, and an amount above last month's usage (at most half more).`, go: '#/cockpit/ga/usage?tab=budgets',
        ok: () => { const b = budget(); return !!b && (b.thresholds || []).map(Number).includes(80) && +b.amount > used() && +b.amount <= used() * 1.5; } },
      { t: 'Estimate a new app before you build it', d: `The help desk bot will get ${EST.req.toLocaleString('en-US')} requests a month with ${EST.tin} input and ${EST.tout} output tokens each (reasoning tokens included, they are billed as output), on ${code(EST.model)}. The cost factors are on the model's page in the Model Library. Take 1 GenAI token = ${FACTOR} capacity units, the factor in SAP's example.`, go: LPH('models'), optional: true,
        ask: 'How many capacity units per month is that?', askl: 'Capacity units per month', askph: 'A number, one decimal',
        answer: v => { const c = estCu(); if (near(v, c, Math.max(0.15, c * 0.03))) return true; if (near(v, c / FACTOR, 0.1)) return 'Those are the GenAI tokens. Convert them into capacity units.'; return 'Not that number. Input: requests × tokens ÷ 1,000 × input factor. Output the same with its factor. Add both, then convert.'; },
        why: () => { const mm = model(EST.model); return `${EST.req * EST.tin / 1000} thousand input tokens × ${mm.inCost} + ${EST.req * EST.tout / 1000} thousand output tokens × ${mm.outCost} = ${(estCu() / FACTOR).toFixed(2)} GenAI tokens, × ${FACTOR} = ${estCu().toFixed(2)} capacity units.`; } }] });

  PR.chal('chal-reg-versions', { area: 'orch', title: 'R1 · A reply template with variables, versions and a fix', level: 'Foundational', book: BOOK_REG, mins: 20, go: LPH('prompt-editor'),
    goal: `Put a support reply prompt into the Prompt Registry as ${m(REPLY)} 1.0.0, with the variables ${RVARS.map(v => code(`{{?${v}}}`)).join(', ')} and a default tone. Then improve it as version 2.0.0 without touching 1.0.0, and fix a detail in 2.0.0 without making a third version.`,
    about: `The registry keeps a template under scenario, name and version. Saving under a new version leaves the old one as it is, so apps that ask for 1.0.0 are safe. Saving again under the same version adds a revision (history); the newest revision is what a call by name and version gets.`,
    use: [['Template', `${m(REPLY)}, scenario ${m('foundation-models')}, versions ${m('1.0.0')} and ${m('2.0.0')}`], ['Variables', RVARS.map(v => code(v)).join(', ')], ['Default', `${code('tone')} = ${m('friendly')}`]],
    hints: ['The version field of the Save dialog decides: a new version, or a new revision of the same one.',
      `Generative AI Hub › <b>Prompt Editor</b>: write the prompt with the three variables, give ${code('tone')} a default value in Variable Definitions, Save. Change the prompt, Save with version ${code('2.0.0')}. The history is in <b>Prompt Management</b>.`,
      `User message: ${code('Write a short reply to {{?customer}} about this issue: {{?issue}}. Tone: {{?tone}}.')} Default for tone: ${code('friendly')}. Save as ${code(REPLY)}, ${code('foundation-models')}, ${code('1.0.0')}. Add a System message ${code('You answer for the Acme support team. At most 80 words. End with the next step.')}, Save as ${code('2.0.0')}. Change 80 to 60 and Save as ${code('2.0.0')} again.`],
    steps: [
      { t: `${REPLY} 1.0.0 with three variables`, d: `customer, issue and tone, with the default ${code('friendly')} for tone.`, go: LPH('prompt-editor'),
        ok: x => { const t = tplV(x, REPLY, '1.0.0'); const r = t && head(t); return !!r && RVARS.every(v => varsOf(r).includes(v)) && /friendly/i.test(String((r.defaults || {}).tone || '')); } },
      { t: 'Version 2.0.0 next to it', d: 'With a system message that sets a word limit. 1.0.0 stays as it was.', go: LPH('prompt-editor'),
        ok: x => { const a = tplV(x, REPLY, '1.0.0'), b = tplV(x, REPLY, '2.0.0'); return !!a && !!b && (head(b).messages || []).some(q => q.role === 'system' && /\b\d+\s+words?\b/i.test(q.content)) && RVARS.every(v => varsOf(head(b)).includes(v)) && !(head(a).messages || []).some(q => q.role === 'system' && /\b\d+\s+words?\b/i.test(q.content)); } },
      { t: 'A fix as a new revision of 2.0.0', d: 'Another word limit, saved under the same version.', go: LPH('prompt-editor'), ok: x => { const b = tplV(x, REPLY, '2.0.0'); return !!b && (b.revs || []).length >= 2 && !tplV(x, REPLY, '3.0.0'); } },
      { t: 'What do the apps get now?', d: `Open ${code(REPLY)} in Prompt Management and compare the versions and their history.`, go: LPH('prompts'),
        ask: `An app calls the template by scenario, name and version 2.0.0. Does it get the first or the newest revision of 2.0.0?`, askl: 'First or newest', askph: 'first or newest', answer: v => /new|last|latest|second|\b2\b|head|fix|60/i.test(v) && !/first/i.test(v) || 'Look at the history: which revision is marked as the current one?',
        why: () => 'A call by name and version always gets the newest revision. An app that must never change asks for the ID of one revision instead.' }] });

  PR.chal('chal-reg-git', { area: 'orch', title: 'R2 · Prompt templates as files in a CAP project', level: 'Intermediate', book: BOOK_REG, mins: 30, go: '#/bas',
    goal: `The HR assistant is a CAP project, and its prompts should be reviewed and versioned like its code. Keep the template ${m(PT)} as a file in the project's ${m('prompts')} folder, push the project to GitHub and let SAP AI Core sync the folder into the Prompt Registry. Then publish version 1.1.0 through Git.`,
    about: `A declarative template is a YAML file whose name ends with ${code('.prompttemplate.ai.sap.yaml')}. An SAP AI Core application watches a path in a Git repository and writes the files into the registry for the whole tenant. Such a template is read-only in SAP AI Launchpad: Git is the only place to change it. Later challenges build the CAP service in the same project. MyBTP keeps the pushed files in your browser; nothing goes to the real GitHub.`,
    use: [['Dev space', `${m('MyDevSpace')} in SAP Business Application Studio`], ['CAP project', `${m('~/projects/' + REPO)} (Node.js)`], ['File', m(PTF)], ['GitHub repository', m(`https://github.com/<your GitHub user>/${REPO}`)], ['Application', `${m(APP)}, path ${m('prompts')}, revision ${m('HEAD')}`], ['Template', `${m(PT)}, scenario ${m('hr-assistant')}, versions ${m('1.0.0')} and ${m('1.1.0')}`]],
    hints: ['Three places: the file in the project (Business Application Studio), the repository and the application (SAP AI Core Administration in SAP AI Launchpad), the result (Prompt Management).',
      `Terminal: ${code(`cds init ${REPO}`)}, create the file, then git init, add, commit, remote add, push. SAP AI Launchpad › SAP AI Core Administration › <b>Git Repositories</b> › Add, then <b>Applications</b> › Create with the path ${code('prompts')}, then Sync.`,
      `The file:${pre(PT_YAML)}Terminal in ${code('~/projects/' + REPO)}: ${code('git init')}, ${code('git add .')}, ${code('git commit -m "HR assistant with prompt template"')}, ${code(`git remote add origin https://github.com/<your GitHub user>/${REPO}.git`)}, ${code('git push -u origin main')}. For 1.1.0 change ${code('version')} and the text in the same file, commit, push, and Sync the application again.`],
    steps: [
      { t: `CAP project ${REPO} with the template file, pushed to GitHub`, d: `The repository has the project (package.json with @sap/cds) and ${code(PTF)}.`, go: '#/bas', ok: () => !!pushed() },
      { t: 'SAP AI Core reads the repository', d: 'The Git repository is onboarded (Completed).', go: LPH('git'), ok: () => { const k = pushed(); return !!k && (ai().gitRepos || []).some(r => r.status === 'COMPLETED' && ghKey(r.url) === k); } },
      { t: 'An application watches the folder prompts', d: `Synced: the resource ${code(PT)} 1.0.0 of kind PromptTemplate.`, go: LPH('apps'), ok: () => apps().some(a => /^\/?prompts\/?$/i.test(String(a.path || ''))) && (synced('1.0.0') || !!decl('1.0.0')) },
      { t: 'Version 1.1.0 came through Git', d: 'Changed in the file, pushed and synced: the registry holds both versions, marked declarative.', go: LPH('prompts'), ok: () => synced('1.1.0') && !!decl('1.0.0') && !!decl('1.1.0') },
      { t: 'It answers a question', d: `Run ${code(PT)} in the Prompt Editor or in Orchestration with a leave question.`, go: LPH('prompts'),
        ok: x => x.did('pe-run', e => e.name === PT && !e.blocked) || x.did('orch-run', e => e.ok && (e.vars || []).includes('question') && /policy/i.test(e.text || '')) }] });
})();
