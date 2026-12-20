/* "Show me" scripts (pr-show.js) for the BTP Foundations path. One list of actions per practice step; every note is
   MyBTP's own wording, based on SAP's tutorials and the SAP BTP documentation. */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW) return;
  const L = PR.L;
  const saId = name => ((S.subaccounts || []).find(s => s.name === name) || {}).id;
  const SA = p => () => `#/cockpit/sa/${saId(L.genai)}/${p}`;
  const editEnt = { click: () => [...document.querySelectorAll('ui5-button')].find(b => /^(Configure Entitlements|Edit)$/.test(b.textContent.trim()) && b.getBoundingClientRect().width), n: '<b>Edit</b> switches the entitlements table into edit mode. Only in edit mode can you add service plans or change quota. (Older SAP screenshots call this button <b>Configure Entitlements</b>.)' };
  const addPlans = { click: { btn: 'Add Service Plans' }, n: '<b>Add Service Plans</b> opens the catalog of services your <b>global account</b> has bought. A subaccount can only use what the global account owns, and only after you entitle it here.' };
  const ent = (svc, search, key, plan, why) => [
    { go: SA('entitlements'), n: `This is <b>Entitlements</b> of ${L.genai}. An entitlement is the right to use a service plan in this subaccount, plus its quota. Without it, the service does not even show up in the Service Marketplace of the subaccount.` },
    editEnt, addPlans,
    { type: '#aspq', v: search, n: 'The search box filters the catalog on the left. Type part of the service name.' },
    { click: { li: svc, list: '#aspl' }, n: `Select <b>${svc}</b>. The right side then lists its plans.` },
    { click: `ui5-checkbox[data-k^="${key}:${plan}"]`, n: why },
    { click: '#aspok', n: 'Add the checked plan to the table. Nothing is saved yet.' },
    { click: { btn: 'Save' }, n: '<b>Save</b> stores the entitlements. Now the service appears in the marketplace of this subaccount.', after: 900 },
  ];
  const booster = (id, title, why) => [
    { go: `#/cockpit/ga/boosters/${id}`, n: `<b>Boosters</b> are guided setups in the global account. "${title}" does the usual setup steps for you: entitlement, Cloud Foundry, service instance or subscription, role collections. ${why}` },
    { click: { btn: 'Start' }, n: '<b>Start</b> opens the booster wizard.' },
    { at: 'ui5-dialog[open] ui5-radio-button[value="existing"]', n: '<b>Select Subaccount</b>: the booster works in a subaccount that exists. (Create Subaccount would make a new one; you made yours in step 1.)' },
    { click: { btn: 'Next', dlg: true }, n: 'Next: the subaccount details.' },
    { pick: 'ui5-dialog[open] ui5-select[name="sa"]', v: L.genai, n: `Pick <b>${L.genai}</b>. The Org field below shows the Cloud Foundry org the booster creates or uses.` },
    { at: 'ui5-dialog[open] .bs-etab', n: 'The <b>Entitlements</b> table shows which plan the booster assigns and how much quota it takes from the global account.' },
    { click: { btn: 'Next', dlg: true }, n: 'Next: a review of everything.' },
    { click: { btn: 'Finish', dlg: true }, n: '<b>Finish</b> runs the booster. It shows its progress step by step and takes a few seconds.' },
    { until: () => !!document.querySelector('ui5-dialog[open] .bs-nav') },
    { click: 'ui5-dialog[open] .bs-nav', n: 'The booster ran successfully. <b>Navigate to Subaccount</b> opens the subaccount it worked on.', after: 1500 },
  ];
  PR.SHOW['ai-core-launchpad-provisioning'] = {
    intro: ['A subaccount is where services run. It belongs to the global account Acme Learning and lives in one region.',
      'SAP AI Core needs an entitlement before you can create it.', 'The booster creates the SAP AI Core instance.',
      'A service key holds the credentials that tools use to call SAP AI Core.', 'SAP AI Launchpad is a separate service, so it gets its own entitlement.',
      'The second booster subscribes to SAP AI Launchpad.', 'Check the result.'],
    0: [
      { go: '#/cockpit/ga/explorer', n: 'The <b>Account Explorer</b> of the global account lists all directories and subaccounts.' },
      { click: { btn: 'Create' }, n: '<b>Create</b> offers a subaccount or a directory. Directories only group subaccounts; the work happens in subaccounts.' },
      { click: { menu: 'Subaccount' }, n: 'Choose <b>Subaccount</b>.' },
      { type: 'ui5-dialog[open] [name="name"]', v: L.genai, n: '<b>Display Name</b>: any name you like. All GenAI exercises use <b>' + L.genai + '</b>, so later steps find it.' },
      { pick: 'ui5-dialog[open] ui5-select[name="region"]', v: L.region, n: '<b>Region</b>: the data center where the subaccount runs. SAP AI Core and the generative AI hub are not offered in every region; Frankfurt (eu10) has them.' },
      { type: 'ui5-dialog[open] [name="subdomain"]', v: L.genaiSub, n: '<b>Subdomain</b>: must be unique in the region and becomes part of the URLs of the subaccount, for example the token URL in service keys. Lowercase letters, digits and hyphens.' },
      { click: { btn: 'Create', dlg: true }, n: '<b>Create</b> starts provisioning. It takes a few seconds; the tile shows the status.', after: 3500 },
      { at: { text: L.genai, sel: 'a, b, span, ui5-link' }, n: `${L.genai} is there. Next: give it the right to use SAP AI Core.` },
    ],
    1: ent('SAP AI Core', 'AI Core', 'aicore', 'extended', '<b>extended</b> is the plan with the generative AI hub (the large language models, orchestration, grounding). <b>standard</b> covers only training and serving your own models; <b>free</b> is a small try-out without the generative AI hub.'),
    2: booster('aicore', 'Set Up Account for SAP AI Core', 'Here it creates the SAP AI Core instance default_aicore in your subaccount.'),
    3: [
      { go: SA('instances'), n: '<b>Instances and Subscriptions</b> lists everything the subaccount uses: service instances (like SAP AI Core) and subscriptions to SaaS applications.' },
      { at: { text: 'default_aicore', sel: 'table.is-tbl tr' }, n: '<b>default_aicore</b> is the instance the booster created, with the plan extended.' },
      { click: () => { const tr = [...document.querySelectorAll('table.is-tbl tr')].find(r => r.textContent.includes('default_aicore')); return tr && tr.querySelector('.is-act [tooltip="Actions"], .is-act [title="Actions"]'); }, n: 'The <b>…</b> (Actions) menu of the row has the key commands.' },
      { click: { menu: 'Create Service Key' }, n: '<b>Create Service Key</b>: a key is a set of credentials for one client.' },
      { type: 'ui5-dialog[open] [name="name"]', v: L.aicoreKey, n: `Name it <b>${L.aicoreKey}</b>. The AI Launchpad connection, the API console and the Python and JavaScript exercises all use this key.` },
      { click: { btn: 'Create', dlg: true }, n: 'Create the key. Its JSON holds <b>clientid</b>, <b>clientsecret</b>, <b>url</b> (to get an OAuth token) and <b>serviceurls.AI_API_URL</b> (the AI Core API).', after: 900 },
    ],
    4: ent('SAP AI Launchpad', 'Launchpad', 'ai-launchpad', 'standard', '<b>standard</b> is the subscription plan of SAP AI Launchpad, the web UI for SAP AI Core.'),
    5: booster('ai', 'Set Up Account for SAP AI Launchpad', 'Here it subscribes the subaccount to SAP AI Launchpad and assigns its role collections to you.'),
    6: [
      { go: SA('instances'), n: 'Back in <b>Instances and Subscriptions</b>.' },
      { at: { text: 'SAP AI Launchpad', sel: 'table tr, .is-tbl tr, ui5-li, div' }, n: '<b>SAP AI Launchpad</b> is under Subscriptions. Its link opens the application; in the next tutorials you connect it to SAP AI Core with the key ' + L.aicoreKey + '.' },
    ],
  };
})();
