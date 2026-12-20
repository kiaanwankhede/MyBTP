/* Show me scripts: Document AI path (setup in the cockpit, the basic UI with schemas and templates, generative AI
   extraction, Build Process Automation with Document AI, the REST API). Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { onlyIf } = PR.SH; const L = PR.L;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const sel = (name, v, n) => ({ pick: `${D} ui5-select[name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 600 });
  const closeDlg = { js: async () => { document.querySelectorAll(D).forEach(d => { d.open = false; }); document.querySelectorAll('.info-ov, .ck-ov').forEach(o => o.remove()); await w8(300); } };
  const TECH = 'document-information-extraction'; const RC_ADMIN = 'Document_Information_Extraction_UI_Templates_Admin';
  const saBy = n => (S.subaccounts || []).find(s => s.name === n) || {};
  const H = (n, p) => () => `#/cockpit/sa/${saBy(n).id}/${p}`;
  const has = (n, k, fn) => (saBy(n)[k] || []).some(fn);

  /* ---------- cockpit building blocks ---------- */
  const saNew = (name, sub) => onlyIf(() => !saBy(name).id, [{ go: '#/cockpit/ga/explorer', n: 'The <b>Account Explorer</b> of the global account.' }, { click: { btn: 'Create' }, n: '<b>Create</b>...' }, { click: { menu: 'Subaccount' }, n: '...<b>Subaccount</b>.' },
    f('name', name, `Display name <b>${name}</b>...`), { pick: `${D} ui5-select[name="region"]`, v: L.region, n: `...region ${L.region}...` }, f('subdomain', sub, `...subdomain <b>${sub}</b>.`), ok('Create', 'Create.', 3500)]);
  const openSa = name => [{ go: H(name, 'overview'), n: `The subaccount <b>${name}</b>.` }];
  const ent = (sa, svcName, search, key, plans, why) => onlyIf(() => plans.some(p => !has(sa, 'ents', e => e.svc === key && e.plan === p)), [
    { go: H(sa, 'entitlements'), n: `<b>Entitlements</b> of ${sa}.` },
    { click: () => [...document.querySelectorAll('ui5-button')].find(b => /^(Configure Entitlements|Edit)$/.test(b.textContent.trim()) && b.getBoundingClientRect().width), n: '<b>Edit</b>...' },
    { click: { btn: 'Add Service Plans' }, n: '...<b>Add Service Plans</b>.' }, { type: '#aspq', v: search, n: `Search <b>${search}</b>...` }, { click: { li: svcName, list: '#aspl' }, n: `...<b>${svcName}</b>.` },
    ...plans.map((p, i) => ({ when: () => !has(sa, 'ents', e => e.svc === key && e.plan === p), click: `ui5-checkbox[data-k^="${key}:${p}"]`, n: i ? undefined : why })),
    { click: '#aspok', n: 'Add.' }, { click: { btn: 'Save' }, n: '<b>Save</b>.', after: 900 }]);
  const entView = (sa, n) => [{ go: H(sa, 'entitlements'), n }];
  // New Instance or Subscription; nexts = Next Step clicks before Create (instance 2, subscription 1, Cloud Identity Services 2)
  const create = (sa, svcName, tech, plan, kind, o = {}) => [{ go: H(sa, 'instances'), n: `<b>Instances and Subscriptions</b> of ${sa}.` }, { click: '#isCreate', n: '<b>Create</b>.', after: 700 },
    sel('svc', tech, `Service <b>${svcName}</b>...`), { pause: 400 }, sel('plan', `${plan}|${kind}`, o.planN || `...plan <b>${plan}</b>${kind === 'subscription' ? ' (subscription)' : ''}.`), { pause: 300 },
    ...(kind === 'instance' ? [sel('renv', 'Other', '...runtime environment <b>Other</b>...'), f('name', o.name, `...name <b>${o.name}</b>.`)] : []),
    ok('Next Step', 'Next Step.', 500), ...(o.ptype ? [sel('ptype', o.ptype, 'Service Type <b>PRODUCTIVE</b>.')] : []), ...(kind === 'instance' || o.ptype ? [ok('Next Step', undefined, 500)] : []),
    ok('Create', 'Review, then <b>Create</b>.', 900), closeDlg, { pause: kind === 'subscription' ? 2600 : 2100 }];
  const instRow = n => () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes(n));
  const svcKey = (sa, inst, key) => [{ go: H(sa, 'instances') }, { click: instRow(inst), n: `The row <b>${inst}</b>.`, after: 900 }, { click: '#isDetKey', n: '<b>Create Service Key</b>.', after: 600 },
    f('name', key, `Name <b>${key}</b>.`), ok('Create', 'Create. The key holds url, uaa.clientid and uaa.clientsecret: what an API client needs for a token.', 900)];
  const ias = sa => [...onlyIf(() => !has(sa, 'subs', s => s.svc === 'identity'), create(sa, 'Cloud Identity Services', 'identity', 'default', 'subscription', { ptype: 'PRODUCTIVE', planN: '...plan <b>default</b>: your own tenant, through which the basic UI logs you on.' })),
    { go: H(sa, 'instances'), n: 'Cloud Identity Services is subscribed: the tenant exists.' }];
  const iasMail = [{ at: 'body', n: 'SAP sends an activation e-mail: you set a password and the administration console opens. MyBTP sends no e-mail, so this part is done for you.' }];
  const trust = sa => [{ go: H(sa, 'trust'), n: 'Security › <b>Trust Configuration</b>.' },
    ...onlyIf(() => !has(sa, 'trust', t => t.origin !== 'sap.default'), [{ click: '#trEstablish', n: '<b>Establish Trust</b>.', after: 500 }, { click: `${D} ui5-radio-button`, n: 'Your Cloud Identity Services tenant.', after: 200 },
      ok('Next Step', 'Next Step: name and origin key...', 400), ok('Next Step', '...domain...', 400), ok('Next Step', '...parameters...', 400), ok('Next Step', '...review...', 400), ok('Finish', 'Finish.', 700)]),
    { at: 'table, .is-tbl', n: 'The tenant is a trusted identity provider now.' }];
  const sub = (sa, what) => [...onlyIf(() => !has(sa, 'subs', s => s.svc === TECH), create(sa, 'SAP Document AI', TECH, 'default', 'subscription', { planN: `...plan <b>default</b>: the subscription to the ${what}. It uses the service instance in this subaccount.` })),
    { go: () => H(sa, 'instances')() + '?tab=subs', n: `SAP Document AI under Subscriptions.` }];
  const user = sa => [{ go: H(sa, 'users'), n: 'Security › <b>Users</b>.' },
    ...onlyIf(() => !has(sa, 'users', u => u.email === S.me.email && u.origin !== 'sap.default'), [{ click: { btn: 'Create' }, n: '<b>Create</b>...', after: 500 }, f('email', () => S.me.email, '...your user...'),
      { js: async () => { const s = document.querySelector(`${D} ui5-select[name="idp"]`); const o = s && [...s.querySelectorAll('ui5-option')].find(x => !/Default identity provider/.test(x.textContent)); if (o) { s.querySelectorAll('ui5-option').forEach(x => { x.selected = x === o; }); s.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { selectedOption: o } })); } await w8(300); } },
      { at: `${D} ui5-select[name="idp"]`, n: '...with your Cloud Identity Services tenant as identity provider.' }, ok('Create', 'Create.', 700)]),
    { click: () => [...document.querySelectorAll('ui5-table-row')].filter(r => r.textContent.includes(S.me.email) && !/Default identity provider/.test(r.textContent)).pop(), n: 'Your new user (identity provider: your tenant).', after: 700 },
    ...onlyIf(() => !has(sa, 'users', u => u.origin !== 'sap.default' && (u.rcs || []).includes(RC_ADMIN)), [{ click: { btn: 'Assign Role Collection' }, n: '<b>Assign Role Collection</b>...', after: 600 },
      { js: async () => { const tb = document.querySelector(`${D} ui5-table`); const sl = tb && tb.querySelector('ui5-table-selection-multi'); if (sl) { sl.selected = RC_ADMIN; sl.dispatchEvent(new Event('change', { bubbles: true })); } await w8(400); } },
      { at: `${D} ui5-table`, n: `...<b>${RC_ADMIN}</b>: it may manage schemas and templates.` }, { click: '#arok', n: 'Assign.', after: 600 }])];
  const goApp = sa => [{ go: () => H(sa, 'instances')() + '?tab=subs', n: 'Instances and Subscriptions.' }, { click: `tr[data-row="sub~${TECH}"] a`, n: '<b>Go to Application</b>: the basic UI opens.', after: 1200 }, { go: '#/document-ai/documents', n: 'The basic UI of SAP Document AI, on Document.' }];

  /* ---------- setup tutorials ---------- */
  const DA = L.docai;
  const instPart = (plan, name) => [...onlyIf(() => !has(DA, 'insts', i => i.name === name), create(DA, 'SAP Document AI', TECH, plan, 'instance', { name, planN: `...plan <b>${plan}</b>.` })), { go: H(DA, 'instances'), n: `<b>${name}</b> is there.` }];
  const keyPart = (inst, key) => onlyIf(() => !has(DA, 'insts', i => i.name === inst && (i.keys || []).some(k => k.name === key)), svcKey(DA, inst, key));
  PR.SHOW['cp-aibus-dox-free-service-instance'] = {
    intro: ['A subaccount only for Document AI.', 'Entitlements: the plans the subaccount may use.', 'The service instance.', 'The service key: credentials for the API.'],
    0: [...saNew(DA, L.docaiSub), ...openSa(DA)],
    1: [...ent(DA, 'SAP Document AI', 'Document AI', TECH, ['free', 'default'], '<b>free</b> for the instance and <b>default</b> for the UI subscription.'), ...entView(DA, 'SAP Document AI with free and default.')],
    2: instPart('free', L.daiInst),
    3: keyPart(L.daiInst, L.daiKey) };
  PR.SHOW['cp-aibus-dox-service-instance'] = {
    intro: ['MyBTP has no trial account: use DocAI-Practice.', 'The marketplace shows every service the subaccount is entitled to.', 'A second instance with plan blocks_of_100.', ''],
    0: [...saNew(DA, L.docaiSub), ...openSa(DA)],
    1: [...ent(DA, 'SAP Document AI', 'Document AI', TECH, ['blocks_of_100', 'default'], 'Entitle <b>blocks_of_100</b> first (a trial has it already).'), { go: H(DA, 'marketplace'), n: '<b>Service Marketplace</b>.' }, { go: H(DA, 'marketplace/' + TECH), n: 'The tile <b>SAP Document AI</b>: overview and plans.' }],
    2: instPart('blocks_of_100', 'doc-ai-trial'),
    3: keyPart('doc-ai-trial', 'doc-ai-trial-key') };
  PR.SHOW['cp-aibus-dox-free-ui-sub'] = {
    pre: [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]]],
    intro: ['', 'Cloud Identity Services must be entitled.', 'The basic UI logs you on through your own identity tenant.', '', 'The subaccount trusts the tenant.', 'The basic UI is a subscription.', 'The UI checks your role collection.', ''],
    0: openSa(DA),
    1: [...ent(DA, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Plan <b>default</b> (Application).'), ...entView(DA, 'Cloud Identity Services, plan default.')],
    2: ias(DA), 3: iasMail, 4: trust(DA), 5: sub(DA, 'basic UI'), 6: user(DA), 7: goApp(DA) };
  PR.SHOW['cp-aibus-dox-ui-sub'] = {
    pre: [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]]],
    intro: ['The trial steps in DocAI-Practice.', '', '', '', '', ''],
    0: [...openSa(DA), ...ent(DA, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Entitle Cloud Identity Services first.'), ...ias(DA)], 1: iasMail, 2: trust(DA), 3: sub(DA, 'application'), 4: user(DA), 5: goApp(DA) };
  const AD = L.aidev;
  PR.SHOW['cp-aibus-doc-ai-workspace'] = {
    intro: ['The workspace needs premium_edition or embedded_edition: AI-Dev has doc-ai with premium_edition.', '', '', '', '', '', 'Policies from Cloud Identity Services decide what you may do.', ''],
    0: [...openSa(AD), { go: H(AD, 'instances'), n: 'The instance <b>doc-ai</b>, plan premium_edition.' }],
    1: [...ent(AD, 'Cloud Identity Services', 'Identity', 'identity', ['default'], 'Plan <b>default</b> (Application).'), ...entView(AD, 'Cloud Identity Services is entitled.')],
    2: ias(AD), 3: iasMail, 4: trust(AD), 5: sub(AD, 'workspace'),
    6: [{ go: '#/document-ai/workspace/home', n: 'The workspace.' }, { js: async () => { DAW.policyDlg(); await w8(500); } }, { at: D, n: 'Authorization policies: <b>Admin</b> may do everything.' }, ok('Apply', 'Apply.', 600)],
    7: [...goApp(AD).slice(0, 2), { click: '#daiWsSwitch', n: 'Switch <b>Workspace</b> on.', after: 900 }, { at: 'body', n: 'The workspace of SAP Document AI.' }] };
})();
