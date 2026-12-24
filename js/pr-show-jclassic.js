/* Show me scripts: Joule Classic path. Joule Studio, classic edition (Build Your First Joule Skill, the agent and the
   document grounding tutorials), the Joule Studio CodeJam, and the Joule skill and agent challenges S1-S10 and A1-A10.
   Every click is on the MyBTP screens: Control Tower, the BTP cockpit destinations, Connectors › Actions, the SAP Build
   lobby, the Joule skill and agent editors, test mode and the Joule chat. Later tutorials prepare what earlier ones made
   with pre (done quickly without notes in the demo copy). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { onlyIf } = PR.SH; const L = PR.L;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0; };
  const B = () => S.build || {};
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 700 });
  const row = (txt, n, after) => ({ click: () => [...document.querySelectorAll('ui5-table-row')].find(r => vis(r) && r.textContent.includes(txt)), n, after: after || 800 });
  const radio = (sel, n) => ({ click: sel, n, after: 450 });

  // a ui5-tab is clicked in its tab strip, like a user does (the tab element itself has no box)
  const tabEl = (t, scope) => () => { const tb = [...document.querySelectorAll(`${scope || ''} ui5-tab`)].find(x => { const s = x.getAttribute('text') || ''; return s === t || s.startsWith(t + ' ('); }); return (tb && tb.getDomRefInStrip && tb.getDomRefInStrip()) || null; };
  const tab = (t, n, scope, after) => ({ click: tabEl(t, scope), n, after: after || 700 });

  /* ---------- Control Tower ---------- */
  const CT = p => '#/build/control/' + p;
  const env = name => (B().envs || []).find(e => e.name === name);
  const envH = (name, tab) => () => { const e = env(name); return e ? CT(`environments/${e.id}${tab ? '/' + tab : ''}`) : CT('environments'); };
  const ctDest = n => (B().dests || []).find(d => d.name === n);
  // Control Tower › Destinations › Add: one destination for some environments (or all)
  const addCtDest = (name, envs, n) => [{ go: CT('destinations'), n: n || 'Control Tower › <b>Destinations</b>: the BTP destinations that SAP Build may use, and in which environments.' },
    { click: { btn: 'Add' }, n: '<b>Add</b>...', after: 800 },
    radio(`${D} ui5-radio-button[name="adPick"][value="${name}"]`, `...pick <b>${name}</b> (it comes from the BTP cockpit of ${L.build})...`),
    { click: '#adNext', n: 'Next.', after: 600 },
    ...(envs ? [radio(`${D} ui5-radio-button[name="adMode"][value="some"]`, '<b>Specific Environments</b>...'),
      ...envs.map((e, i) => ({ click: `${D} ui5-checkbox.adEnv[data-n="${e}"]`, n: i ? `...and <b>${e}</b>.` : `...<b>${e}</b>...`, after: 450 }))]
      : [radio(`${D} ui5-radio-button[name="adMode"][value="all"]`, '<b>All Environments</b>.')]),
    { click: '#adDo', n: '<b>Add Destination</b>.', after: 800 }];

  /* ---------- BTP cockpit destinations (subaccount Build-Dev) ---------- */
  const DST = '#/cockpit/sa/sa-build/destinations';
  const saDest = n => ((S.subaccounts.find(x => x.id === 'sa-build') || {}).dests || []).find(d => d.name === n);
  const dRow = (name, n) => ({ click: `tr[data-row="${name}"]`, n, after: 900 });
  const dCheck = (n1, n2) => [{ click: '#dsCheck', n: n1 || '<b>Check Connection</b>...', after: 800 }, { at: `${D} .ds-chk`, n: n2 || '...the destination service reaches the system: "200: OK".' }, ok('Close', undefined, 500)];
  const dInput = (k, v, n) => ({ type: `ui5-input[data-k="${k}"]`, v, n });

  /* ---------- Connectors › Actions ---------- */
  const ACT = '#/build/actions';
  const actP = name => (B().actions || []).find(x => x.name === name);
  const actH = name => () => { const x = actP(name); return x ? `${ACT}/${x.id}` : ACT; };
  const BPP = 'API_BUSINESS_PARTNER'; const BDP = 'API_BADGE_SERVICE'; // the two action projects of "Create Action Projects"
  const BP_KEY = "GET /A_BusinessPartner('{BusinessPartner}')"; const BP_LIST = 'GET /A_BusinessPartner';
  const N_KEY = 'Retrieves business partner data by using business partner number'; const N_LIST = 'Retrieves business partner general data';
  const newActProj = (dest, name, desc, n0) => [{ go: ACT, n: n0 || 'SAP Build lobby › Connectors › <b>Actions</b>: an action project wraps API operations as <b>actions</b> that processes and Joule skills can call.' },
    { click: '#acCreate', n: '<b>Create</b>...', after: 800 },
    { click: `${D} .ac-card[data-k="OData"]`, n: '...<b>Live API › OData Destinations</b>...', after: 600 },
    { click: `${D} .ac-card[data-p="${dest}"]`, n: `...the destination <b>${dest}</b>. Only destinations of ${L.build} with the SAP Build properties are listed.`, after: 500 },
    { click: '#srcNext', n: 'Next.', after: 600 },
    { type: '#apName', v: name, n: `Project Name <b>${name}</b>...` }, { type: '#apDesc', v: desc, n: '...and a description.' },
    { click: '#srcCreate', n: '<b>Create</b>: MyBTP reads the service metadata through the destination...', after: 1500 }];
  // the Add Actions dialog: one operation by method and path
  const aaCk = (k, n) => ({ click: () => [...document.querySelectorAll(`${D} .ac-ar ui5-checkbox`)].find(c => c.dataset.k === k), n, after: 400 });
  const aaAll = { js: async () => { const m = document.querySelector('#aaM'); if (!m) return; [...m.querySelectorAll('ui5-mcb-item')].forEach(i => { i.selected = false; }); m.dispatchEvent(new CustomEvent('selection-change', { detail: { items: [] } })); await w8(500); } };
  const acLi = (re, n) => ({ click: () => [...document.querySelectorAll('.ac-li')].find(e => re.test(e.textContent)), n, after: 700 });
  const acTab = (t, n) => tab(t, n, '.ac-right');
  // a field row of the Input or Output tab by its key: its check box, or the row (opens the side panel)
  const acRow = k => [...document.querySelectorAll('.ac-right ui5-table-row')].find(r => { const b = r.querySelector('b'); return b && b.textContent.trim() === k; });
  const acCk = (k, n) => ({ click: () => { const r = acRow(k); return r && r.querySelector('ui5-checkbox.ac-sel'); }, n, after: 450 });
  const acOpen = (k, n) => ({ click: () => acRow(k), n, after: 700 });
  const tIn = (k, v, n) => ({ type: `.tIn[data-k="${k}"]`, v, n });
  const tBody = (k, v, n) => ({ type: `.tBody[data-k="${k}"]`, v, n });
  const tRun = (n, n2) => [{ click: '#tRun', n: n || '<b>Test</b>.', after: 900 }, { at: '#tOut', n: n2 }];
  const relPub = (lob, prod, n) => [{ click: '#acRelease', n: n || '<b>Release</b>...', after: 700 }, { at: `${D} [name="v"]`, n: 'The first version is 1.0.0.' }, ok('Release', '<b>Release</b>.'),
    { click: '#acPublish', n: '<b>Publish</b>: to the library, where processes and Joule skills find the actions...', after: 700 },
    { pick: `${D} [name="lob"]`, v: lob, n: `...Line of Business <b>${lob}</b>...` }, { pick: `${D} [name="prod"]`, v: prod, n: `...and Product <b>${prod}</b>.` }, ok('Publish', '<b>Publish</b>.', 800)];

  // the options (…) of an action project in the Actions list, and the link that opens it
  const projRow = name => [...document.querySelectorAll('ui5-table-row')].find(r => vis(r) && [...r.querySelectorAll('ui5-link')].some(l => l.textContent.trim() === name));
  const rowOpts = name => () => { const r = projRow(name); return r && r.querySelector('ui5-button[tooltip="Options"]'); };
  const rowLink = name => () => { const r = projRow(name); return r && [...r.querySelectorAll('ui5-link')].find(l => l.textContent.trim() === name); };

  /* ---------- Joule projects and the skill editor (Joule Studio, classic edition) ---------- */
  const PJ = name => (B().projects || []).find(p => p.name === name && p.type === 'Joule Agent and Skill');
  const PJH = name => () => { const p = PJ(name); return p ? `#/build/project/${p.id}` : '#/build/lobby'; };
  const newJProj = (name, desc) => [{ go: '#/build/lobby', n: 'The SAP Build lobby.' }, { click: '#sbCreate', n: '<b>Create</b>...', after: 900 },
    { click: '[data-k="obj:Joule Agent and Skill"]', n: '...<b>Joule Agent and Skill</b>: Joule Studio, classic edition...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
    { type: '#cpName', v: name, n: `Project Name <b>${name}</b>...` }, { type: '#cpDesc', v: desc, n: '...and a description.' },
    { click: '#cpNext', n: '<b>Review</b>...', after: 500 }, { click: '#cpNext', n: '...<b>Create</b>: the project opens.', after: 1500 }];
  const newJArt = (kind, name, desc, n) => [{ click: '#paCreate', n: '<b>Create</b>...', after: 400 }, { click: { menu: kind }, n: `...<b>${kind}</b>.`, after: 600 },
    f('name', name, `Name <b>${name}</b>: the identifier fills in.`), { type: `${D} [name="desc"]`, v: desc, n: n || '...a description. Joule reads it to decide when the skill fits a question.' }, ok('Create', '<b>Create</b>: the editor opens.', 1200)];
  const sideTab = (t, n) => ({ click: () => [...document.querySelectorAll('.pe-side .pe-tab')].filter(vis).find(e => e.textContent.trim() === t), n, after: 500 });
  const closeSide = { js: async () => { const b = document.querySelector('.pe-side .pe-sh ui5-button[icon="decline"]'); if (b) { b.click(); await w8(400); } } };
  const saveJ = n => ({ click: '#paSave', n: n || '<b>Save</b>.', after: 800 });
  // the side panel of the trigger: its switches (Allow Joule to generate a response, Allow skill to be started directly)
  const trigSw = i => () => [...document.querySelectorAll('.pe-side .js-sw ui5-switch')].filter(vis)[i || 0];
  const setSw = (i, on) => ({ js: async () => { const sw = trigSw(i)(); if (sw && !!sw.checked !== on) { sw.checked = on; sw.dispatchEvent(new Event('change', { bubbles: true })); await w8(500); } } });
  // Configure Skill Inputs / Outputs: one row each
  const pRow = (i, name, desc, n) => [{ click: '#jpAdd', n: n, after: 400 }, { type: `${D} .pName[data-i="${i}"]`, v: name, n: `Name <b>${name}</b>...` }, { type: `${D} .pDesc[data-i="${i}"]`, v: desc, n: `...description <i>${desc}</i>...` }];
  const pCk = (cls, i, n) => ({ click: `${D} ${cls}[data-i="${i}"]`, n, after: 400 });
  // + in the main flow: the last one is right before End
  const plusEnd = n => ({ click: () => [...document.querySelectorAll('.pe-flow > .pe-list > .pe-plus .pe-plusb')].pop(), n: n || 'The <b>+</b> before End...', after: 600 });
  const tileJ = (t, n) => ({ click: `.pe-tile[data-tile="${t}"]`, n, after: 700 });
  const browseAct = (act, proj, n) => [{ click: '#jsBrowse', n: '<b>Browse All Actions</b>: the published actions of the library...', after: 800 },
    { click: () => { const r = [...document.querySelectorAll(`${D} .js-ali`)].find(e => e.textContent.includes(act) && e.textContent.includes('Project: ' + proj)); return r && r.querySelector('.alAdd'); }, n, after: 1000 }];
  const newDestVar = (ident, desc, n) => [{ click: '#jsNewVar', n: n || '<b>Create Destination Variable</b>...', after: 600 }, f('ident', ident, `...Identifier <b>${ident}</b>...`), f('desc', desc, '...and a description.'), ok('Create', '<b>Create</b>: the step uses it now.', 900)];
  // a field of the side panel by its label, and the skill content menu of its icon (item by group and label)
  const pf = label => () => { const x = [...document.querySelectorAll('.pe-side .pe-f')].filter(vis).find(e => { const l = e.querySelector('ui5-label'); return l && l.textContent.trim() === label; }); return x && x.querySelector('ui5-input'); };
  const cItem = (group, label) => () => { const nm = x => x.replace(/\.$/, ''); let g = false; for (const m of document.querySelectorAll('ui5-menu[open] ui5-menu-item')) { const t = (m.getAttribute('text') || '').trim(); if (m.hasAttribute('disabled')) { g = nm(t) === nm(group); continue; } if (g && t === label) return m; } return null; };
  const bindJ = (input, group, label, n, n2) => {
    const inp = typeof input === 'function' ? input : () => document.querySelector(input); const icon = () => { const i = inp(); return i && i.querySelector('ui5-icon[slot="icon"]'); }; const item = cItem(group, label);
    return [{ at: icon, n: n || 'The icon of the field opens the <b>skill content</b>...' },
      { js: async () => { for (let k = 0; k < 3 && !item(); k++) { const ic = icon(); if (!ic) return; ic.scrollIntoView({ block: 'nearest' }); await w8(150); ic.click(); for (let j = 0; j < 10 && !item(); j++) await w8(150); } } },
      { click: item, n: n2 || `...<b>${label}</b> under ${group}.`, after: 700 }];
  };
  const releaseJ = (name, n) => [{ go: PJH(name), n: n || `The project <b>${name}</b>: all changes are saved.` }, { click: '#paRelease', n: '<b>Release</b>...', after: 700 },
    ok('Release', '...version <b>1.0.0</b>. MyBTP shows the released version right away (SAP: Show project version).', 1300)];
  const deployJ = (vars, n) => [{ click: '#paDeploy', n: n || '<b>Deploy</b>...', after: 700 },
    { click: () => { const e = env(L.env); return e && document.querySelector(`${D} .pa-env[data-id="${e.id}"]`); }, n: `...to the environment <b>${L.env}</b> (a Joule project cannot go to Public)...`, after: 500 },
    { click: '#depGo', n: 'Next: the destination variables of the project.', after: 700 },
    ...vars.map(([k, v], i) => ({ pick: `${D} .depVar[data-k="${k}"]`, v, n: `${i ? '...and' : 'The variable'} <b>${k}</b> gets the destination <b>${v}</b>${i === vars.length - 1 ? '.' : '...'}` })),
    { click: '#depGo', n: '<b>Deploy</b>.', after: 1600 }];
  // Joule on its own page, launched from the Joule tab of the environment
  const launchJ = n => [{ go: envH(L.env, 'joule'), n: n || `Control Tower › Environments › <b>${L.env}</b> › <b>Joule</b>: the deployed project is one of its capabilities.` },
    { click: () => [...document.querySelectorAll('ui5-button')].find(b => vis(b) && b.textContent.trim() === 'Launch'), n: '<b>Launch</b>: Joule opens with the skills of this environment.', after: 1200 },
    { click: '#jNew', n: '<b>New Conversation</b>.', after: 600 }];
  const ask = (q, n) => [{ type: '#jIn', v: q, n: n || 'Ask Joule...' }, { js: async () => { const i = document.querySelector('#jIn'); if (i) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(1500); } } }];
  const lastMsg = sel => () => [...document.querySelectorAll(`#jMsgs ${sel}`)].pop();

  /* ===================== Joule Studio, classic edition: Build Your First Joule Skill ===================== */
  const BADGE_URL = 'https://badges.cfapps.eu10.hana.ondemand.com/service/BadgeRequests';
  PR.SHOW['joulestudio-skill-environment-setup'] = {
    intro: ['A shared environment in Control Tower: Joule skills are deployed there, and Joule users with Execute on it can use them.',
      `Two destinations in the BTP cockpit (subaccount ${L.build}): the business partner system and the badge service.`,
      'SAP Build may only use a BTP destination in the environments that Control Tower lists for it.'],
    0: [{ go: CT('environments'), n: 'SAP Build › Control Tower › <b>Environments</b>: <b>Public</b> (everyone), your <b>Private</b> environment for tests, and one shared environment.' },
      ...onlyIf(() => !env(L.env), [{ click: { btn: 'Create' }, n: '<b>Create</b>...', after: 800 },
        f('name', L.env, `Environment Name <b>${L.env}</b>: the identifier fills in by itself (joule_practice).`),
        f('desc', 'Shared environment for my Joule practice', '...and a description.'), ok('Create', 'Create. You are its first member, with all authorizations.', 900)]),
      row(L.env, `Open <b>${L.env}</b>...`, 900), { at: '.ct-etabs', n: '...its tabs: Projects, Triggers, Variables, API Keys and more.' },
      tab('Joule', 'The <b>Joule</b> tab...', '.ct-etabs', 900), { at: () => [...document.querySelectorAll('.ct-lh h3')].find(h => /Joule Digital Assistant/.test(h.textContent)), n: '...nothing is deployed yet. Later, <b>Launch</b> here opens Joule with the skills of this environment.' }],
    1: [{ go: DST, n: `BTP cockpit › subaccount <b>${L.build}</b> › Connectivity › <b>Destinations</b>.` },
      dRow('S4HANA_MOCK', '<b>S4HANA_MOCK</b> is already there: the practice SAP S/4HANA system with the business partner API. (SAP\'s tutorial creates it from scratch, with three additional properties.)'),
      { at: '.ds-card', n: 'Its URL, its authentication and the additional properties <i>sap.processautomation.enabled</i> and <i>sap.applicationdevelopment.actions.enabled</i> (both true): they make it usable in SAP Build processes and actions. SAP adds <i>sap.build.usage = odata_gen</i> as a third one.' },
      ...dCheck(),
      ...onlyIf(() => !saDest('Badge_Service'), [{ click: '#dsDup', n: '<b>Duplicate</b>: a copy with the same properties...', after: 900 },
        dInput('name', 'Badge_Service', '...named <b>Badge_Service</b>...'), { type: '.ds-edit ui5-textarea', v: 'Badge request service', n: '...a description...' }, dInput('url', BADGE_URL, '...and the URL of the badge service.'),
        { click: '#dsSave', n: '<b>Create</b>.', after: 1000 }]),
      dRow('Badge_Service', 'The new destination <b>Badge_Service</b>.'), ...dCheck('<b>Check Connection</b> for the badge service too...')],
    2: [...onlyIf(() => !ctDest('Badge_Service'), addCtDest('Badge_Service', [L.env, 'Public'])),
      { at: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes('Badge_Service')), n: `<b>Badge_Service</b> may be used in ${L.env} and Public.` },
      { at: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes('S4HANA_MOCK')), n: `<b>S4HANA_MOCK</b>: SAP's tutorial adds it the same way. In MyBTP it is already shared with <b>All Environments</b>, so ${L.env} and Public have it too.` }],
  };

  PR.SHOW['joulestudio-skill-action-create'] = {
    pre: [['joulestudio-skill-environment-setup', [1]]],
    intro: [`An action project on the business partner API of the practice system, through the destination S4HANA_MOCK. You name it ${BPP}, like SAP's tutorial.`,
      'A test call of the read by key, with business partner 1003764.', 'Release freezes version 1.0.0; Publish puts it in the library for Joule skills.',
      `A second action project, ${BDP}, on the badge service (destination Badge_Service), adjusted for Joule.`, 'A test call that really creates a badge.'],
    0: [...newActProj('S4HANA_MOCK', BPP, 'Business partner data from S4HANA_MOCK'),
      { at: `${D} .ac-addl`, n: '...and offers its operations. The Method filter starts with GET.' },
      aaCk(BP_LIST, `<b>GET /A_BusinessPartner</b>: all business partners...`), aaCk(BP_KEY, `...and <b>GET /A_BusinessPartner('{BusinessPartner}')</b>: one business partner by its number.`),
      { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_KEY), `The action <b>${N_KEY}</b> (the read by key). Its <b>Input</b> is the path parameter BusinessPartner.`),
      acTab('Output', 'Its <b>Output</b>...'),
      acCk('BusinessPartnerFullName', '...keep only BusinessPartner, FirstName and LastName: select the other fields...'), acCk('BusinessPartnerCategory'), acCk('CreationDate'),
      { click: { btn: 'Remove' }, n: '...and <b>Remove</b> them. MyBTP saves each change at once (SAP Build has a <b>Save</b> button).', after: 700 },
      acLi(new RegExp(N_LIST), `The same for <b>${N_LIST}</b> (the list)...`), acTab('Output'),
      acCk('BusinessPartnerFullName', '...its fields sit under d › results...'), acCk('BusinessPartnerCategory'), acCk('CreationDate'),
      { click: { btn: 'Remove' }, n: '...<b>Remove</b>.', after: 700 }],
    1: [{ go: actH(BPP), n: `The project <b>${BPP}</b>.` }, acLi(new RegExp(N_KEY), 'The read by key...'), acTab('Test', '...its <b>Test</b> tab.'),
      { at: '#tDest', n: 'Connectivity: the destination <b>S4HANA_MOCK</b> of the project is selected.' }, tIn('BusinessPartner', '1003764', 'BusinessPartner <b>1003764</b>.'),
      ...tRun(undefined, '<b>200: OK</b>: John Doe, with the three fields you kept.'),
      acLi(new RegExp(N_LIST), 'The list action...'), acTab('Test', '...<b>Test</b> without values...'), ...tRun(undefined, '...every business partner.')],
    2: [{ go: actH(BPP), n: `The project <b>${BPP}</b>.` }, ...relPub('Cross Line of Business', 'SAP S/4HANA Cloud'),
      { at: '#acVer', n: 'The project is <b>Published · 1.0.0</b>: Joule skills can add its actions now.' }],
    3: [...newActProj('Badge_Service', BDP, 'Badge requests of the badge service', 'Connectors › <b>Actions</b> again, for the badge service.'),
      aaAll, { at: `${D} .ac-addl`, n: 'The badge service operations: clear the Method filter (GET was preselected) to see all of them. Select five...' },
      aaCk('GET /Badges', '...<b>GET /Badges</b>...'), aaCk("GET /Badges('{ID}')", "...<b>GET /Badges('{ID}')</b>..."), aaCk("PATCH /Badges('{ID}')", '...<b>PATCH</b>...'), aaCk("DELETE /Badges('{ID}')", '...<b>DELETE</b>...'),
      aaCk('POST /createBadge', '...and <b>POST /createBadge</b>, the action that creates a badge request.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(/createBadge/, 'The action <b>Invoke action createBadge</b>...'), acTab('Output', '...<b>Output</b>...'),
      acOpen('badgeId', '...the field <b>badgeId</b>...'), { pick: '#spType', v: 'number', n: '...Type <b>number</b>: the service returns the badge number as a number. (The warning about type changes is expected here.)' },
      acTab('Input', '<b>Input</b>...'), acCk('processInstanceId', '...select <b>processInstanceId</b>: a Joule skill has no process instance...'),
      { click: '#bodyRemove', n: '...<b>Remove</b>.', after: 700 }, ...relPub('Cross Line of Business', 'Non-SAP')],
    4: [{ go: actH(BDP), n: `The project <b>${BDP}</b>.` }, acLi(/createBadge/, '<b>Invoke action createBadge</b>...'), acTab('Test', '...<b>Test</b>.'),
      { at: '#tDest', n: 'The destination <b>Badge_Service</b> is selected.' },
      tBody('status', 'NEW', 'status <b>NEW</b>...'), tBody('lastname', 'Doe', '...lastname <b>Doe</b>...'), tBody('firstname', 'John', '...firstname <b>John</b>...'),
      tBody('communityId', 'john.doe@bestrunsap.com', '...communityId <b>john.doe@bestrunsap.com</b>...'), tBody('businesspartnerId', '1003764', '...businesspartnerId <b>1003764</b>.'),
      ...tRun(undefined, '<b>201: Created</b>: the badge request with its ID and badge number.')],
  };
  const FBP = 'FilterBusinessPartners'; const SWN = 'SearchWithName'; const SWF = 'SearchWithFirstName'; const FN = '${FirstName}';
  PR.SHOW['joulestudio-skill-action-filter'] = {
    pre: [['joulestudio-skill-environment-setup', [0]], ['joulestudio-skill-action-create', [0, 2]]],
    intro: [`A copy of your published project ${BPP}, named ${FBP}.`, `A custom input field FirstName, and a $filter condition that uses it as ${FN}.`, 'A test with Jane, then release and publish the copy.',
      `A Joule project ${SWN} with the skill ${SWF}: one input, one list output, and an answer that Joule generates.`, 'The skill calls the filter action and returns the list it gets.',
      `Release, and deploy to ${L.env} with the destination S4HANA_MOCK.`, 'Joule finds Jane, then all the Johns.'],
    0: [{ go: ACT, n: `Connectors › <b>Actions</b>. Your published project <b>${BPP}</b> stays as it is: the filter goes into a copy.` },
      { click: rowOpts(BPP), n: `The options (…) of <b>${BPP}</b>...`, after: 500 },
      { click: { menu: 'Save As New Project' }, n: '...<b>Save As New Project</b>: an editable copy of the released version. (SAP Build offers it in the Versions list of the project.)', after: 800 },
      f('name', FBP, `Project Name <b>${FBP}</b>...`), { type: `${D} [name="desc"]`, v: 'Business partner data for Joule, with a FirstName input for the filter', n: '...and a description.' },
      ok('Save As New', '<b>Save As New</b>.', 900), { click: rowLink(FBP), n: `Open <b>${FBP}</b>: it starts as an editable copy with both actions.`, after: 900 }],
    1: [{ go: actH(FBP), n: `The copy <b>${FBP}</b>.` }, acLi(new RegExp(N_LIST), `The list action <b>${N_LIST}</b>...`), acTab('Input', '...its <b>Input</b>: the OData query options $top, $skip, $filter and more.'),
      { click: '#prmAdd', n: '<b>Add</b>...', after: 700 }, tab('New Field', '...<b>New Field</b>. (Available Fields lists parameters of the API operation that the action no longer has.)', D, 500),
      { type: `${D} [name="key"]`, v: 'FirstName', n: 'Key <b>FirstName</b>...' }, { at: `${D} [name="in"]`, n: `...Parameter <b>custom</b>: the field is not sent to the API, other values use it as ${FN}...` },
      { type: `${D} [name="label"]`, v: 'FirstName', n: '...and Label <b>FirstName</b>.' }, { click: '#anfAdd', n: '<b>Add</b>.', after: 800 },
      acOpen('$filter', 'Now <b>$filter</b>: its side panel...'), { click: '#spFilter', n: '...choose its <b>Value</b> field: the Condition Editor opens.', after: 900 },
      { pick: `${D} .afCol`, v: 'FirstName', n: 'Column <b>FirstName</b>...' }, { at: `${D} .afCond`, n: '...Condition <b>equal to</b>...' },
      { type: `${D} .afCrit`, v: FN, n: `...Criteria <b>${FN}</b>: the new input field (the list of the field offers it).` },
      { at: '#afPrev', n: `The condition as OData text: <b>(FirstName eq '${FN}')</b>. When the action runs, ${FN} becomes the value of the input.` },
      { click: '#afOk', n: '<b>OK</b>.', after: 900 }, { at: '#spFilter', n: 'The Value of $filter now says <b>Conditions Applied</b>, with the condition below it.' }],
    2: [{ go: actH(FBP), n: `The project <b>${FBP}</b>.` }, acLi(new RegExp(N_LIST), 'The list action...'), acTab('Test', '...its <b>Test</b> tab: FirstName is one of the test inputs.'),
      tIn('FirstName', 'Jane', 'FirstName <b>Jane</b>.'), ...tRun(undefined, 'Only <b>Jane Roe</b> (1003765) comes back: the action sent $filter=(FirstName eq \'Jane\').'),
      ...relPub('Cross Line of Business', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0: Joule skills can call the filter action now.' }],
    3: [...newJProj(SWN, 'Finds employees by first name with a filtered action'),
      ...newJArt('Joule Skill', SWF, 'Find employees with a given first name, for example John or Jane', '...a description: Joule reads it to decide when the skill fits a question, so it names first names.'),
      { click: '.js-trig', n: 'The <b>Trigger</b>: its side panel holds the settings of the skill.', after: 700 }, setSw(0, true),
      { at: trigSw(0), n: '<b>Allow Joule to generate a response</b> is on: Joule writes the answer from the skill outputs, so this skill needs no Send Message step.' },
      sideTab('Parameters', '<b>Parameters</b>...'), { click: '#jsCfg_ins', n: '...<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...pRow(0, 'FirstName', 'First name of employee', '<b>Add Input</b>...'), pCk('.pReq', 0, '...<b>Required</b>.'), { click: '#jpApply', n: '<b>Apply</b>.', after: 700 },
      { click: '#jsCfg_outs', n: '<b>Configure</b> beside Skill Outputs...', after: 700 }, ...pRow(0, 'Employees', 'Employees', '<b>Add Output</b>...'),
      { pick: `${D} .pType[data-i="0"]`, v: 'Any', n: '...Type <b>Any</b>...' }, pCk('.pList', 0, '...and <b>List</b>: a list of records.'), { click: '#jpApply', n: '<b>Apply</b>.', after: 700 },
      closeSide, saveJ()],
    4: [{ go: () => { const p = PJ(SWN); const a = p && p.artifacts.find(x => x.name === SWF); return p && a ? `#/build/project/${p.id}/${a.id}` : PJH(SWN)(); }, n: `The skill <b>${SWF}</b>.` },
      plusEnd(), tileJ('Call Action', '...<b>Call Action</b>...'),
      ...browseAct(N_LIST, FBP, `...<b>${N_LIST}</b> of the project <b>${FBP}</b>: <b>Add</b>.`),
      { at: '#jsDest', n: 'The step needs a <b>destination variable</b>: at deployment it is set to a destination of the environment.' },
      ...newDestVar('S4HANA_MOCK', 'BusinessPartner API'),
      sideTab('Input', '<b>Input</b>: the inputs of the action...'), ...bindJ(pf('FirstName'), 'Skill Inputs', 'FirstName', '...FirstName: its icon opens the skill content...', '...the skill input <b>FirstName</b>.'),
      { at: '#jsIn0', n: 'Its value is now ${Skill Inputs › FirstName}. The query options ($top, $filter, $select) stay empty: the condition of the action does the filtering.' },
      sideTab('Output', '<b>Output</b>: <b>results</b> is the whole list; BusinessPartner, FirstName and LastName are the fields of one record.'),
      closeSide, { click: '.js-end', n: 'The <b>End</b>: the skill outputs get their values here...', after: 700 },
      ...bindJ(pf('Employees'), N_LIST, 'results', '...Employees: its icon...', `...<b>results</b> of the action step, the whole list.`), saveJ()],
    5: [...releaseJ(SWN), ...deployJ([['S4HANA_MOCK', 'S4HANA_MOCK']])],
    6: [...launchJ(), ...ask('I am at the front desk in the reception area. A person claiming to be an employee is here. Can you check if Jane is in the system?', 'Ask about <b>Jane</b>...'),
      { at: lastMsg('.jg-card'), n: 'Joule picked the skill, filled FirstName with Jane and made a card from the one record it got: <b>Jane Roe</b>, 1003765.' },
      ...ask('Thanks, I meant you to check if John is in the system.', 'Now <b>John</b>...'),
      { at: lastMsg('.jg-lc'), n: 'Four Johns this time: a list, with the details of the selected one beside it.' },
      { click: () => { const c = lastMsg('.jg-lc')(); return c && [...c.querySelectorAll('.jg-li')].find(x => x.textContent.trim() === 'John Smith'); }, n: 'Choose <b>John Smith</b>...', after: 600 },
      { at: () => { const c = lastMsg('.jg-lc')(); return c && [...c.querySelectorAll('.jg-det')].find(x => !x.hidden); }, n: '...his details: business partner 1003766.' }],
  };

  const MCB = 'MyCreateBadge'; const CBA = 'Invoke action createBadge';
  const BADGE_APP = 'https://dev-advocates-sap-build-full-66wu1vlc.launchpad.cfapps.us10.hana.ondemand.com/buildapps237846.buildapps237846/index.html';
  const artH = (proj, art) => () => { const p = PJ(proj); const a = p && p.artifacts.find(x => x.name === art); return p && a ? `#/build/project/${p.id}/${a.id}` : PJH(proj)(); };
  const MD = `${D} .muF[data-k="text"]`;
  PR.SHOW['joulestudio-skill-create'] = {
    pre: [['joulestudio-skill-environment-setup', [0, 1, 2]], ['joulestudio-skill-action-create', [0, 2, 3]]],
    intro: [`A Joule project and the skill ${MCB} (MyBTP already has a sample named CreateBadge): three inputs, three outputs, and no generated answer.`,
      `The first action reads the business partner of the employee ID (project ${BPP}, destination variable S4HANA_MOCK).`,
      `The second action creates the badge request (project ${BDP}, destination variable Badge_Service) with the data of the first one.`,
      'A Send Message step: an illustrated message with the badge number and a button that opens the badge system.',
      'The End step gives the three skill outputs their values.', `Release, and deploy to ${L.env} with both destinations.`,
      'Joule creates a badge for employee 1003764; the badge system lists it.'],
    0: [...newJProj(MCB, 'Badge requests for employees, with a Joule skill'),
      ...newJArt('Joule Skill', MCB, "Create a badge for an employee given the employee's ID", '...a description: Joule reads it to decide when the skill fits a question.'),
      { click: '.js-trig', n: 'The <b>Trigger</b>: its side panel...', after: 700 }, setSw(0, false),
      { at: trigSw(0), n: '...turn <b>off</b> Allow Joule to generate a response: this skill answers with its own message.' },
      sideTab('Parameters', '<b>Parameters</b>...'), { click: '#jsCfg_ins', n: '...<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...pRow(0, 'EmployeeID', 'Employee ID', '<b>Add Input</b>...'), pCk('.pReq', 0, '...<b>Required</b>.'),
      ...pRow(1, 'Status', 'Status', '<b>Add Input</b> again...'), ...pRow(2, 'CommunityID', 'Community ID', '...and a third one.'),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 },
      { click: '#jsCfg_outs', n: '<b>Configure</b> beside Skill Outputs...', after: 700 },
      ...pRow(0, 'Badge', 'Badge', '<b>Add Output</b>...'), { pick: `${D} .pType[data-i="0"]`, v: 'Number', n: '...Type <b>Number</b>...' }, pCk('.pReq', 0, '...<b>Required</b>.'),
      ...pRow(1, 'Employee ID', 'Employee ID', 'A second output...'), pCk('.pReq', 1, '...String, <b>Required</b>.'),
      ...pRow(2, 'Employee Name', 'Employee name', 'A third one...'), pCk('.pReq', 2, '...<b>Required</b> too.'),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }, closeSide, saveJ(),
      { click: '.pa-ctab', n: 'The <b>Design Console</b>...', after: 700 },
      { at: '.pa-cons', n: '...shows what is still missing: no activity yet, the End outputs have no values, and a skill without a generated response needs a Send Message step.' },
      { click: '.pa-ctab', n: 'Close the Design Console.', after: 500 }],
    1: [{ go: artH(MCB, MCB), n: `The skill <b>${MCB}</b>.` }, plusEnd('The <b>+</b> between Trigger and End...'), tileJ('Call Action', '...<b>Call Action</b>...'),
      ...browseAct(N_KEY, BPP, `...<b>${N_KEY}</b> of <b>${BPP}</b>: <b>Add</b>.`),
      ...newDestVar('S4HANA_MOCK', 'Business partner API', 'The destination: <b>Create Destination Variable</b>...'),
      sideTab('Input', '<b>Input</b>...'), ...bindJ(pf('BusinessPartner'), 'Skill Inputs', 'EmployeeID', '...BusinessPartner: its icon opens the skill content...', '...the skill input <b>EmployeeID</b>.'),
      sideTab('Output', '<b>Output</b>: BusinessPartner, FirstName and LastName, the fields you kept in the action project.'), closeSide, saveJ()],
    2: [{ go: artH(MCB, MCB), n: `The skill <b>${MCB}</b>.` }, plusEnd('The <b>+</b> between the first action and End...'), tileJ('Call Action', '...<b>Call Action</b>...'),
      ...browseAct(CBA, BDP, `...<b>${CBA}</b> of <b>${BDP}</b>: <b>Add</b>.`),
      ...newDestVar('Badge_Service', 'Badge request service', '<b>Create Destination Variable</b>...'),
      sideTab('Input', '<b>Input</b>: five fields...'),
      ...bindJ(pf('businesspartnerId'), N_KEY, 'BusinessPartner', '...businesspartnerId...', '...<b>BusinessPartner</b> of the first action...'),
      ...bindJ(pf('communityId'), 'Skill Inputs', 'CommunityID', '...communityId...', '...the skill input <b>CommunityID</b>...'),
      ...bindJ(pf('firstname'), N_KEY, 'FirstName', '...firstname...', '...<b>FirstName</b> of the first action...'),
      ...bindJ(pf('lastname'), N_KEY, 'LastName', '...lastname...', '...<b>LastName</b>...'),
      ...bindJ(pf('status'), 'Skill Inputs', 'Status', '...and status...', '...the skill input <b>Status</b>.'),
      sideTab('Output', '<b>Output</b>: the new badge request, with <b>badgeId</b> (a number, as you set it in the action project).'), closeSide, saveJ()],
    3: [{ go: artH(MCB, MCB), n: `The skill <b>${MCB}</b>.` }, plusEnd('The <b>+</b> between the second action and End...'), tileJ('Send Response', '...<b>Send Response</b>...'),
      { click: '.pe-opt[data-opt="Send Message"]', n: '...<b>Send Message</b>.', after: 800 },
      { click: '#jsMsgEd', n: '<b>Open Message Editor</b>.', after: 900 },
      { pick: '#muType', v: 'Illustrated Message', n: 'Message Type <b>Illustrated Message</b>...' },
      { type: `${D} .muF[data-k="title"]`, v: 'Badge Request', n: '...Title <b>Badge Request</b>...' },
      { type: MD, v: 'Badge ', n: '...and the Text, with values of the skill in it...' },
      ...bindJ(MD, CBA, 'badgeId', 'The <b>&lt;&gt;</b> icon of the field opens the data mapping...', '...<b>badgeId</b> of the createBadge action...'),
      { type: MD, v: ' has been created for ', append: true, n: '...more text...' },
      ...bindJ(MD, CBA, 'firstname', '...<b>&lt;&gt;</b> again...', '...and <b>firstname</b>.'),
      { pick: '#muIll', v: 'Add People', n: 'Illustration <b>Add People</b>...' },
      { click: '#muAddBtn', n: '<b>Add Button</b>...', after: 600 },
      { pick: `${D} .muBK[data-i="0"]`, v: 'URL Navigation', n: '...of the kind <b>URL Navigation</b>...' },
      { type: `${D} .muBT[data-i="0"]`, v: 'Go to Badge System', n: '...titled <b>Go to Badge System</b>...' },
      { type: `${D} .muBC[data-i="0"]`, v: BADGE_APP, n: '...with the URL of the badge system from SAP\'s tutorial. (In MyBTP it opens MyBTP\'s Badge System app.)' },
      { at: `${D} .js-chatprev`, n: 'The <b>Preview</b>: the values show as &lt;badgeId&gt; and &lt;firstname&gt; until the skill runs.' },
      { click: '#muSave', n: '<b>Save</b>.', after: 800 }, closeSide, saveJ()],
    4: [{ go: artH(MCB, MCB), n: `The skill <b>${MCB}</b>.` }, { click: '.js-end', n: 'The <b>End</b>: the three outputs...', after: 700 },
      ...bindJ(pf('Badge'), CBA, 'badgeId', '...Badge...', '...<b>badgeId</b> of the createBadge action...'),
      ...bindJ(pf('Employee ID'), CBA, 'businesspartnerId', '...Employee ID...', '...<b>businesspartnerId</b>...'),
      ...bindJ(pf('Employee Name'), CBA, 'firstname', '...Employee Name...', '...and <b>firstname</b>.'),
      closeSide, saveJ('<b>Save</b>: the Design Console has no errors left.')],
    5: [...releaseJ(MCB), ...deployJ([['S4HANA_MOCK', 'S4HANA_MOCK'], ['Badge_Service', 'Badge_Service']])],
    6: [...launchJ(), ...ask('Please create a badge for the employee with the ID 1003764. The badge status is NEW and his community ID is john.doe@bestrunsap.com', 'Ask for a <b>badge</b>...'),
      { at: lastMsg('.js-ill'), n: () => { const b = SB.badges().at(-1); return `Joule ran ${MCB}: it read business partner 1003764, created the badge request and showed your message: badge <b>${b ? b.badgeId : ''}</b> for <b>${b ? b.firstname : ''}</b>.`; } },
      { click: () => { const m = lastMsg('.js-ill')(); return m && m.querySelector('.js-mbtn'); }, n: '<b>Go to Badge System</b>...', after: 1200 },
      { at: '.bdg-row', n: () => { const b = SB.badges().at(-1); return `The badge system lists the requests of the community ID <b>john.doe@bestrunsap.com</b>, newest first: Badge ID <b>${b ? b.badgeId : ''}</b> is yours.`; } },
      { click: '.bdg-row .bdg-dbtn', n: '<b>Details</b>...', after: 700 }, { at: `${D} .bdg-det`, n: '...status NEW, John Doe, business partner 1003764.' }, ok('Close', undefined, 500)],
  };

  /* ---------- a process project for Joule: Run Process ---------- */
  const SPJ = 'InitiateSecurityChecksViaEmail'; const SPP = 'SendEmailToSecurity'; const BSJ = 'BadgeSecurity';
  const PP = name => (B().projects || []).find(p => p.name === name && p.type === 'Process');
  const PPH = name => () => { const p = PP(name); return p ? `#/build/project/${p.id}` : '#/build/lobby'; };
  const PAH = name => () => { const p = PP(name); const a = p && p.artifacts.find(x => x.kind === 'Process'); return p && a ? `#/build/project/${p.id}/${a.id}` : PPH(name)(); };
  // a deployment without destination variables: Deploy right after the environment
  const deployJ0 = (n, n2) => [{ click: '#paDeploy', n: n || '<b>Deploy</b>...', after: 700 },
    { click: () => { const e = env(L.env); return e && document.querySelector(`${D} .pa-env[data-id="${e.id}"]`); }, n: `...to the environment <b>${L.env}</b>...`, after: 500 },
    { click: '#depGo', n: n2 || '...<b>Deploy</b>: the project has no destination variables.', after: 1600 }];
  // the mail body editor: text typed at the end of the body, and value bindings from the tree (a chip adds a space after it)
  const mbType = txt => ({ js: async () => { const b = document.querySelector('#mbBody'); if (!b) return; b.focus(); const sel = getSelection(); sel.selectAllChildren(b); sel.collapseToEnd();
    if (/^[.,;:)]/.test(txt) && /\u00a0$/.test(b.textContent)) document.execCommand('delete');
    for (const ch of txt) { document.execCommand('insertText', false, ch); await w8(18); } b.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true })); } });
  const mbChip = (k, n) => ({ click: `${D} .pe-chip[data-k="Process Inputs › ${k}"]`, n, after: 400 });
  PR.SHOW['joulestudio-skill-process'] = {
    pre: [['joulestudio-skill-environment-setup', [0]]],
    intro: [`A process project ${SPJ} with the process ${SPP} and its four inputs.`, 'An email step that tells security about the badge.',
      `Release, deploy to ${L.env}, then publish the process to the library: only published processes appear in Joule Studio.`,
      `A Joule project and the skill ${BSJ}: four inputs, no generated answer, and a step that runs the process (fire and forget: it passes inputs, it gets no outputs back).`,
      'A message that security has been informed.', `Release, and deploy to ${L.env}.`, 'Joule reports a lost badge; Monitoring shows the process instance.'],
    0: [{ go: '#/build/lobby', n: 'The SAP Build lobby.' }, { click: '#sbCreate', n: '<b>Create</b>...', after: 900 },
      { click: '[data-k="obj:Automated Process"]', n: '...<b>Automated Process</b>...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
      { click: '[data-k="type:Process"]', n: '...<b>Process</b>...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
      { type: '#cpName', v: SPJ, n: `Project Name <b>${SPJ}</b>...` }, { type: '#cpDesc', v: 'When a badge is reported as lost or stolen, contact security via email', n: '...and a description.' },
      { click: '#cpNext', n: '<b>Review</b>...', after: 500 }, { click: '#cpNext', n: '...<b>Create</b>.', after: 1500 },
      { go: PPH(SPJ), n: `The project <b>${SPJ}</b>.` },
      { click: () => [...document.querySelectorAll('.pa-arow ui5-link')].find(l => [SPJ, SPP].includes(l.textContent.trim())), n: 'SAP asks for the process name in a <b>Create Process</b> dialog right after the project. MyBTP already made the process, named like the project: open it.', after: 900 },
      sideTab('General', 'The <b>Process Details</b> panel...'), { type: '#pdName', v: SPP, n: `...Name <b>${SPP}</b>...` }, { type: '.pe-side ui5-textarea', v: 'Report stolen or lost badge to security via email', n: '...and a description.' },
      sideTab('Variables', '<b>Variables</b>...'), { click: '#cfg_inputs', n: '...<b>Configure</b> beside Process Inputs.', after: 700 },
      ...[['EmployeeID', 'Employee ID'], ['BadgeStatus', 'Badge status'], ['FirstName', 'First name'], ['LastName', 'Last name']].flatMap(([nm, ds], i) => [
        { click: '#vAdd', n: i ? undefined : '<b>Add Input</b>, four times...', after: 400 }, { type: `${D} .vName[data-i="${i}"]`, v: nm, n: `Name <b>${nm}</b>...` },
        { type: `${D} .vDesc[data-i="${i}"]`, v: ds, n: `...description <i>${ds}</i>...` }, { click: `${D} .vReq[data-i="${i}"]`, n: '...<b>Required</b>.', after: 300 }]),
      { click: '#vApply', n: '<b>Apply</b>.', after: 700 }, { at: '.pe-side', n: 'The four process inputs: Joule will fill them when it starts the process.' }, saveJ()],
    1: [{ go: PAH(SPJ), n: `The process <b>${SPP}</b>. It has no trigger: Joule starts it.` },
      { click: '.pe-plus[data-drop="main:0"] .pe-plusb', n: 'The <b>+</b> before End...', after: 600 }, tileJ('Email', '...<b>Email</b>.'),
      { type: '#mlTo', v: 'security@example.com', n: 'To: the security team, <b>security@example.com</b>...' }, { type: '#mlSubj', v: 'Lost Badge', n: '...Subject <b>Lost Badge</b>.' },
      { click: '#mlBody', n: '<b>Open Mail Body Editor</b>.', after: 900 },
      { at: `${D} .pe-mtree`, n: 'Value Binding lists the process content: the <b>Process Inputs</b> are open.' },
      mbType('Hello security team, the badge of '), mbChip('FirstName', 'Type the text and choose inputs in the tree where their values belong: <b>FirstName</b>...'), mbChip('LastName', '...<b>LastName</b>...'),
      mbType('(employee ID '), mbChip('EmployeeID', '...<b>EmployeeID</b>...'), mbType(') has the status '), mbChip('BadgeStatus', '...and <b>BadgeStatus</b>.'),
      mbType('. Please block it and contact the employee.'), { at: '#mbBody', n: 'The mail text, with the values as chips.' },
      ok('Apply', '<b>Apply</b>.', 800), closeSide, saveJ()],
    2: [{ go: PPH(SPJ), n: `The project <b>${SPJ}</b>.` }, { click: '#paRelease', n: '<b>Release</b>...', after: 700 }, ok('Release', '...version <b>1.0.0</b>: <b>Release</b>. MyBTP shows the released version right away (SAP: Show project version).', 1300),
      ...deployJ0(),
      { go: '#/build/lobby', n: 'Now publish it: the <b>lobby</b>...' },
      { click: () => { const r = [...document.querySelectorAll('.sb-row')].find(x => { const l = x.querySelector('.sb-pname'); return l && l.textContent.trim() === SPJ; }); return r && [...r.querySelectorAll('ui5-link')].find(l => /Available/.test(l.textContent)); }, n: `...the versions of <b>${SPJ}</b>...`, after: 800 },
      { at: '.sb-vt', n: 'The <b>Versions</b> tab: 1.0.0 is Deployed.' },
      { click: () => { const r = [...document.querySelectorAll('.sb-vrow')].find(x => !x.classList.contains('h') && /Deployed/.test(x.textContent)); return r && r.querySelector('ui5-button[tooltip="More options"]'); }, n: 'Its <b>…</b>...', after: 500 },
      { click: { menu: 'Publish to Library' }, n: '...<b>Publish to Library</b>...', after: 700 }, ok('Publish', '...<b>Publish</b>: Joule Studio lists the process now.', 900)],
    3: [...newJProj(BSJ, 'Contact security when a badge is reported lost or stolen'),
      ...newJArt('Joule Skill', BSJ, 'Contact security when a badge is lost or stolen', '...a description: Joule reads it to decide when the skill fits a question.'),
      { click: '.js-trig', n: 'The <b>Trigger</b>...', after: 700 }, setSw(0, false), { at: trigSw(0), n: '...<b>Allow Joule to generate a response</b> off: the skill sends its own message.' },
      sideTab('Parameters', '<b>Parameters</b>...'), { click: '#jsCfg_ins', n: '...<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...pRow(0, 'Employee ID', 'Employee ID', '<b>Add Input</b>, four times...'), pCk('.pReq', 0, '...<b>Required</b>.'),
      ...pRow(1, 'BadgeStatus', 'Badge status'), pCk('.pReq', 1, '...<b>Required</b>.'), ...pRow(2, 'First Name', 'First name'), pCk('.pReq', 2, '...<b>Required</b>.'),
      ...pRow(3, 'Last Name', 'Last name'), { click: '#jpApply', n: '<b>Apply</b>. (Last Name stays optional.)', after: 700 },
      { at: '#jsCfg_outs', n: 'Skill Outputs: none. A process started from a skill cannot return values.' }, closeSide, saveJ(),
      plusEnd('The <b>+</b> between Trigger and End...'), tileJ('Run Process', '...<b>Run Process</b>...'),
      { click: '#jsBrowseP', n: '...<b>Browse All Processes</b>: the processes of the library...', after: 800 },
      { click: () => { const r = [...document.querySelectorAll(`${D} .js-pli`)].find(e => e.textContent.includes(SPP) && e.textContent.includes('Project: ' + SPJ)); return r && r.querySelector('.plAdd'); }, n: `...<b>${SPP}</b>: <b>Add</b>.`, after: 1000 },
      sideTab('Input', '<b>Input</b>: the four process inputs...'),
      ...bindJ(pf('BadgeStatus'), 'Skill Inputs', 'BadgeStatus', '...BadgeStatus: its icon opens the skill content...', '...the skill input <b>BadgeStatus</b>.'),
      ...bindJ(pf('EmployeeID'), 'Skill Inputs', 'Employee ID', '...EmployeeID...', '...<b>Employee ID</b>...'),
      ...bindJ(pf('FirstName'), 'Skill Inputs', 'First Name', '...FirstName...', '...<b>First Name</b>...'),
      ...bindJ(pf('LastName'), 'Skill Inputs', 'Last Name', '...LastName...', '...and <b>Last Name</b>.'), closeSide, saveJ()],
    4: [{ go: artH(BSJ, BSJ), n: `The skill <b>${BSJ}</b>.` }, plusEnd('The <b>+</b> before End...'), tileJ('Send Response', '...<b>Send Response</b>...'),
      { click: '.pe-opt[data-opt="Send Message"]', n: '...<b>Send Message</b>.', after: 800 }, { click: '#jsMsgEd', n: '<b>Open Message Editor</b>.', after: 900 },
      { pick: '#muType', v: 'Illustrated Message', n: 'Message Type <b>Illustrated Message</b>...' },
      { type: `${D} .muF[data-k="title"]`, v: 'Security has been Informed', n: '...Title <b>Security has been Informed</b>...' },
      { type: MD, v: 'Badge status ', n: '...and the Text...' }, ...bindJ(MD, 'Skill Inputs', 'BadgeStatus', '<b>&lt;&gt;</b>...', '...<b>BadgeStatus</b>...'),
      { type: MD, v: ' for employee ', append: true, n: '...' }, ...bindJ(MD, 'Skill Inputs', 'Employee ID', '<b>&lt;&gt;</b> again...', '...<b>Employee ID</b>...'),
      { type: MD, v: ' has been reported to security', append: true, n: '...has been reported to security.' },
      { at: `${D} .js-chatprev`, n: 'The <b>Preview</b>, with the illustration Before Search.' }, { click: '#muSave', n: '<b>Save</b>.', after: 800 }, closeSide,
      { click: '.js-end', n: 'The <b>End</b>: no skill outputs to map.', after: 700 }, closeSide, saveJ()],
    5: [...releaseJ(BSJ), ...deployJ0()],
    6: [...launchJ(), ...ask('Please report to security that the old badge of John Doe 1003764 has the status LOST', 'Report the <b>lost badge</b>...'),
      { at: lastMsg('.js-ill'), n: `Joule ran ${BSJ}: it read Employee ID 1003764, BadgeStatus LOST, John and Doe from the sentence, started the process and showed your message.` },
      { go: '#/build/monitoring/instances?status=Running,Completed', n: 'SAP Build › Monitoring › <b>Process and Workflow Instances</b>...' },
      { click: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes(SPP)), n: `...the instance of <b>${SPP}</b>, Completed...`, after: 900 },
      { at: '.mon-tl', n: '...its logs: started by Joule, the mail to security@example.com, completed. The <b>Context</b> tab shows the four input values.' }],
  };

  /* ===================== Joule Studio, classic edition: Create an Agent ===================== */
  const MOS = 'MaintenanceOrder_SKILLS'; const MFV = 'Maintenance Fulfillment Validator'; const MDEST = 'maintenance-service';
  const asFile = (name, data) => new File([JSON.stringify(data, null, 2)], name, { type: 'application/octet-stream' });
  const upForm = (name, data) => ({ js: async () => { const u = document.querySelector(`${D} ui5-file-uploader`); if (!u) return; u.dispatchEvent(new CustomEvent('change', { detail: { files: [asFile(name, typeof data === 'function' ? data() : data)] } })); await w8(800); } });
  const dropImp = (name, data) => ({ js: async () => { const z = document.querySelector('#impDrop'); if (!z) return; const dt = new DataTransfer(); dt.items.add(asFile(name, typeof data === 'function' ? data() : data)); z.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await w8(1000); } });
  const agentOn = () => !!(B().agentBuilder || {}).on;
  const EXP = 'Checks maintenance orders against the material stock and recommends what to do, so that the order can be carried out.';
  const INS = 'First ask for the maintenance order ID and wait until you have it. Read the order, its operations and the components each operation needs: material, quantity, unit, plant and storage location. Check the stock of every component, and look at reservations and open purchase orders. If everything is available, say clearly that the order can be carried out. If something is missing, list each material with the required and the available quantity and the reason, and recommend a next step: a purchase requisition, a faster delivery of an open purchase order, or a stock transfer from another plant. End with a short summary.';
  const CTX = 'Write for maintenance planners: clear, friendly and concrete. Name missing materials plainly and always give a next step.';
  const skillCk = i => () => [...document.querySelectorAll(`${D} ui5-checkbox[name="refs"]`)][i];
  PR.SHOW['joulestudio-agent-create'] = {
    intro: [`A destination from a file in the BTP cockpit (subaccount ${L.build}): the maintenance fulfillment service.`, 'Your private environment, and the destination for all environments in Control Tower.',
      `The project ${MOS} with five ready skills, imported from a file.`, `The agent ${MFV}, with the five skills as its tools.`, 'What the agent knows and how it works: expertise, instructions and context.',
      'A test in your private environment, with the timeline of every step.'],
    0: [{ go: DST, n: `BTP cockpit › subaccount <b>${L.build}</b> › Connectivity › <b>Destinations</b>.` }, { click: '#dsCreate', n: '<b>Create</b>...', after: 800 },
      { click: `${D} .ds-opt[data-opt="file"]`, n: '...<b>From File</b>...', after: 400 }, ok('Create', '<b>Create</b>.', 900),
      upForm('sample-maintenance-service.json', () => SB.pbFiles().dest), { at: `${D} ui5-file-uploader`, n: 'The file of the tutorial, <b>sample-maintenance-service.json</b> (the Practice panel has it for download)...' },
      ok('Upload', '...<b>Upload</b>.', 1200), { at: '.ds-edit, .ds-card, #dsSave', n: `The destination <b>${MDEST}</b> with the values of the file: URL, authentication and the SAP Build properties.` },
      { click: '#dsSave', n: '<b>Create</b>.', after: 1000 }, dRow(MDEST, `The new destination <b>${MDEST}</b>.`), ...dCheck(undefined, '...the destination service reaches the maintenance service.')],
    1: [{ go: CT('environments'), n: 'SAP Build › Control Tower › <b>Environments</b>.' },
      { at: () => [...document.querySelectorAll('ui5-button')].find(b => vis(b) && /Private Environment/.test(b.textContent)), n: 'Your <b>Private</b> environment is active already: a safe place to test agents and skills (SAP: <b>Activate Private Environment</b>).' },
      ...onlyIf(() => !ctDest(MDEST), addCtDest(MDEST, null, 'Control Tower › <b>Destinations</b>...')),
      { at: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes(MDEST)), n: `<b>${MDEST}</b> may be used in all environments.` }],
    2: [{ go: '#/build/lobby', n: 'The SAP Build lobby.' }, { click: 'ui5-button[tooltip="Import"]', n: '<b>Import</b>...', after: 800 },
      dropImp('MaintenanceOrder_SKILLS.mtar', () => SB.pbFiles().mtar), { at: `${D} .sb-vt`, n: 'The file of the tutorial, <b>MaintenanceOrder_SKILLS.mtar</b>, is uploaded...' },
      { click: `${D} ui5-radio-button[name="impSel"]`, n: '...select it...', after: 400 }, { click: '#impGo', n: '...<b>Import</b>.', after: 1200 },
      { go: PJH(MOS), n: `The project <b>${MOS}</b>: five Joule skills, each calls one action of the maintenance service.` },
      { go: ACT, n: 'Connectors › Actions: the action project <b>Maintenance Fulfillment Agent API</b> came with it, already published.' }],
    3: [...onlyIf(() => !agentOn(), [{ go: CT('ai-agent-builder-activation'), n: 'Agents need the <b>AI agent builder</b>: Control Tower › AI Agent Builder Activation...' },
        { click: '.ct-sw ui5-switch', n: '...switch it on...', after: 600 }, { click: '#tAcc', n: '...accept the terms...', after: 300 }, { click: '#tOk', n: '...<b>Accept</b>.', after: 800 }]),
      { go: PJH(MOS), n: `The project <b>${MOS}</b>.` },
      ...newJArt('Joule Agent', MFV, 'Agent to check if maintenance orders can proceed based on material stock levels.', '...a description: Joule reads it to decide when the agent fits a request, so it names the business purpose.'),
      { at: '.ja-head', n: 'The agent editor: Expertise and Instructions, Model Settings, MCP Servers, Tools and Agent Output.' },
      { click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Joule Skill' }, n: '...<b>Joule Skill</b>...', after: 700 },
      ...[0, 1, 2, 3, 4].map(i => ({ click: skillCk(i), n: i ? undefined : '...select all five skills...', after: 250 })), ok('Add', '...<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3') || document.querySelector('.ja-body'), n: 'The five skills are the tools of the agent: it picks them by their descriptions.' }, { click: '#jaSave', n: '<b>Save</b>.', after: 800 }],
    4: [{ go: artH(MOS, MFV), n: `The agent <b>${MFV}</b>.` },
      { type: '#ja_expertise', v: EXP, n: '<b>Expertise</b>: what the agent is good at...' }, { type: '#ja_instructions', v: INS, n: '...<b>Instructions</b>: how it works, step by step...' },
      { type: '#ja_context', v: CTX, n: '...and <b>Additional Context</b>: tone and style.' },
      { at: '#jaProv', n: '<b>Model Settings</b>: keep the defaults for now. The planning model picks the tools, the response model writes the answer; pre- and post-processing steps help with planning.' },
      { click: '#jaSave', n: '<b>Save</b>.', after: 800 }],
    5: [{ go: artH(MOS, MFV), n: `The agent <b>${MFV}</b>.` }, { click: '#paTest', n: '<b>Test</b>...', after: 800 },
      { at: `${D} [name="env"]`, n: 'The test parameters: your <b>Private</b> environment...' },
      { pick: `${D} [name="dv_MaintenanceService"]`, v: MDEST, n: `...and for the destination variable MaintenanceService the destination <b>${MDEST}</b>.` }, ok('Continue', '<b>Continue</b>.', 1200),
      { type: '#jtIn', v: 'Hello, I would like to check whether Maintenance Order ID 1 can be fulfilled based on current material availability', n: 'The test chat: ask about <b>maintenance order 1</b>...' },
      { js: async () => { const i = document.querySelector('#jtIn'); if (i) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(1800); } } },
      { at: () => [...document.querySelectorAll('#jtMsgs .jt-a')].pop(), n: 'The agent read the order, its components and the stock, and answered.' },
      { at: '.jt-tlb', n: 'The <b>Timeline</b>: the agent and every skill it called.' },
      { click: () => [...document.querySelectorAll('.jt-ev')].find(e => /Get order components/.test(e.textContent)), n: 'Choose a skill...', after: 700 },
      { at: '.jt-det', n: '...its <b>Details</b>: the inputs and outputs of that call.' }, { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  /* ===================== Joule Studio, classic edition: Document Grounding ===================== */
  const JGP = L.jgProj || 'MaintenanceOrder_GROUNDING'; const JGA = L.jgAgent || 'Maintenance Compliance Agent'; const JGT = L.jgTool || 'Order Validation Documents';
  const JDA = L.jgDa || 'maintenance-guidelines'; const AID = L.jgAiDest || 'aicore-destination'; const OSD = L.jgOsDest || 'S3-object-store'; const OSK = L.jgOsKey || 'joule-docs-key';
  const GP = '/home/user/projects/genai-practice';
  const SAI = p => '#/cockpit/sa/sa-ai/' + p;
  const instRow = n => () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => vis(r) && r.textContent.includes(n));
  // the JSON of a service key in AI-Dev (created on first use, like the cockpit does when you open it)
  const keyOf = (inst, key) => { const sa = S.subaccounts.find(x => x.id === 'sa-ai'); const i = sa && (sa.insts || []).find(x => x.name === inst); const k = i && (i.keys || []).find(x => x.name === key); if (!k) return null; if (!k.json) { k.json = Cockpit.keyJson(i.svc, sa); save(); } return typeof k.json === 'string' ? JSON.parse(k.json) : k.json; };
  const AIK = () => keyOf('aicore', 'aicore-key') || { serviceurls: {} }; const OSJ = () => keyOf('objectstore', OSK) || {};
  // the two destination files of the tutorial with the placeholders replaced by the key values
  const aiFile = () => { const k = AIK(); return { exportTime: '2026-01-13 11:57:12.203683142', destination: { Name: AID, Type: 'HTTP', Description: 'Connection to AI Core', URL: k.serviceurls.AI_API_URL, ProxyType: 'Internet', Authentication: 'OAuth2ClientCredentials', clientId: k.clientid, clientSecret: k.clientsecret, tokenServiceURL: k.url + '/oauth/token', tokenServiceURLType: 'Dedicated', 'sap-joule-studio-document-grounding-ai-core': 'true' } }; };
  const osFile = () => { const k = OSJ(); return { exportTime: '2026-01-13 12:25:12.02764587', destination: { Name: OSD, Type: 'HTTP', Description: 'S3 Object Store', URL: 'https://' + k.host, ProxyType: 'Internet', Authentication: 'OAuth2ClientCredentials', clientId: k.access_key_id, clientSecret: k.secret_access_key, tokenServiceURL: 'https://' + k.host, tokenServiceURLType: 'Dedicated', region: k.region, bucket: k.bucket, username: k.username, type: 'S3', 'sap-joule-studio-document-grounding-object-store': 'true' } }; };
  const fromFile = (name, data, n1, n2) => [{ go: DST, n: `BTP cockpit › subaccount <b>${L.build}</b> › Connectivity › <b>Destinations</b>.` }, { click: '#dsCreate', n: '<b>Create</b>...', after: 800 },
    { click: `${D} .ds-opt[data-opt="file"]`, n: '...<b>From File</b>...', after: 400 }, ok('Create', '<b>Create</b>.', 900),
    upForm(name, data), { at: `${D} ui5-file-uploader`, n: n1 }, ok('Upload', '...<b>Upload</b>.', 1200), { at: '.ds-edit, .ds-card, #dsSave', n: n2 }];
  const keyLink = k => ({ click: () => [...document.querySelectorAll('.mk-mid table.is-tbl a')].find(a => a.textContent.trim() === k), n: `Open the key <b>${k}</b>.`, after: 900 });
  const keysTab = { click: () => [...document.querySelectorAll('.mk-tabs a')].find(a => /Service Keys and Bindings/.test(a.textContent)), n: 'Tab <b>Service Keys and Bindings</b>.', after: 600 };
  const putDocx = { js: async () => { const sp = PR.SH.sp0(); if (!sp) return; for (const fn of ['guidelines1.docx', 'guidelines2.docx']) { const r = await fetch('practice/joule-grounding/' + fn); if (!r.ok) continue; const u = new Uint8Array(await r.arrayBuffer()); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); BAS.fs.write(sp, GP + '/' + fn, BAS.BIN + btoa(b)); } save(); render(); await w8(600); } };
  const lobbyRow = name => [...document.querySelectorAll('.sb-row')].find(r => ((r.querySelector('.sb-pname') || {}).textContent || '').trim() === name);
  const dgOf = () => (B().docAnalyses || []).find(d => d.name === JDA);
  const tSend = (q, n) => [{ type: '#jtIn', v: q, n }, { js: async () => { const i = document.querySelector('#jtIn'); if (i) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(1800); } } }];
  const lastA = () => [...document.querySelectorAll('#jtMsgs .jt-a')].pop();
  const JEXP = 'Helps users understand whether maintenance orders can be executed, and troubleshoot maintenance orders that cannot.';
  const JINS = 'Support users with maintenance orders, based on two internal documents: the guidelines for managing components in maintenance orders, and the business guidelines for checking whether a maintenance order can be executed. Work like an experienced maintenance planner who knows the SAP PM rules, and check the order status, the operations, the availability of the components, common data problems, and special cases that need a person to decide.';
  const JTD = 'Internal guidelines the agent uses to check maintenance orders and guide users: which components belong to which operation, how stock is checked, which order statuses allow execution, and how exceptions are handled (SAP PM good practice).';
  PR.SHOW['joulestudio-document-grounding'] = {
    pre: [['joulestudio-agent-create', [0, 1, 2, 3, 4]]],
    intro: [`A destination to SAP AI Core, from SAP's file with the values of a service key filled in (subaccount ${L.build}).`, 'An object store key, and the two guideline documents copied into its bucket with the AWS CLI.',
      'A destination to the object store, from the second file.', 'Document grounding in Control Tower: AI Core indexes the documents.', `A copy of ${MOS} to work in: ${JGP}.`,
      `The agent ${JGA}: what it knows and how it works.`, `The Documents tool ${JGT}, which searches the indexed documents.`, 'A test: a summary of the policy, with the source documents.', 'A second test: is a partially confirmed order allowed?'],
    0: [{ go: SAI('instances'), n: `First the values for the file. Subaccount <b>AI-Dev</b> › <b>Instances and Subscriptions</b>: the SAP AI Core instance <b>aicore</b>.` },
      { click: instRow('aicore'), n: 'Open <b>aicore</b>...', after: 900 }, keysTab, keyLink('aicore-key'),
      { at: 'ui5-dialog[open]', n: 'The four values for the file: <b>serviceurls.AI_API_URL</b>, <b>clientid</b>, <b>clientsecret</b> and <b>url</b> (the token server).' }, ok('Close', 'Close.', 500),
      { at: 'body', n: 'SAP\'s file <b>spba-aicore-destination.json</b> (in the Practice panel) has placeholders. In a text editor: <b>URL</b> = AI_API_URL, <b>clientId</b> = clientid, <b>clientSecret</b> = clientsecret, <b>tokenServiceURL</b> = url + /oauth/token. MyBTP does this edit for you here.' },
      ...fromFile('spba-aicore-destination.json', aiFile, 'The edited file <b>spba-aicore-destination.json</b>...', `The destination <b>${AID}</b>: OAuth2ClientCredentials, and the additional property <b>sap-joule-studio-document-grounding-ai-core = true</b>. Without it Control Tower does not offer the destination.`),
      { click: '#dsSave', n: '<b>Create</b>.', after: 1000 }, dRow(AID, `The new destination <b>${AID}</b>.`), ...dCheck(undefined, '...a token is fetched and AI Core answers "200: OK". A placeholder left in the file would fail here.'),
      { at: 'body', n: `SAP creates the same destination in the subaccount of Joule too. In MyBTP, Joule Studio and Joule share ${L.build}, so once is enough.` }],
    1: [{ go: SAI('instances'), n: 'Subaccount <b>AI-Dev</b> › <b>Instances and Subscriptions</b>: the SAP Object Store instance <b>objectstore</b>.' },
      { click: instRow('objectstore'), n: 'Open <b>objectstore</b>...', after: 900 },
      ...onlyIf(() => !OSJ().access_key_id, [{ click: '#isDetKey', n: '...<b>Create Service Key</b>...', after: 600 }, f('name', OSK, `...name <b>${OSK}</b>...`), ok('Create', '...<b>Create</b>.', 900)]),
      keysTab, keyLink(OSK),
      { at: 'ui5-dialog[open]', n: 'The key: <b>access_key_id</b> and <b>secret_access_key</b> for the AWS CLI, the <b>bucket</b>, the <b>region</b> and the <b>host</b>. The key reaches only this bucket.' }, ok('Close', 'Close.', 500),
      ...PR.SH.space(), { term: `mkdir -p ${GP}`, cwd: '/home/user/projects' }, { term: `cd ${GP}` }, putDocx,
      { term: 'ls', cwd: GP, n: 'The two documents of the tutorial, <b>guidelines1.docx</b> and <b>guidelines2.docx</b>, are in the folder (dragged into the Explorer).' },
      { term: () => `aws configure set aws_access_key_id ${OSJ().access_key_id}`, n: 'The AWS CLI with the key: the access key...' }, { term: () => `aws configure set aws_secret_access_key ${OSJ().secret_access_key}`, n: '...the secret key...' },
      { term: () => `aws configure set region ${OSJ().region}`, n: '...and the region.' },
      { term: () => `aws s3 cp guidelines1.docx s3://${OSJ().bucket}/maintenance/`, n: 'Copy the first document into the folder <b>maintenance/</b> of the bucket...' },
      { term: () => `aws s3 cp guidelines2.docx s3://${OSJ().bucket}/maintenance/`, n: '...and the second.' },
      { term: () => `aws s3 ls s3://${OSJ().bucket}/maintenance/`, n: 'List the folder.', n2: 'Both documents are in the object store.' }],
    2: [{ at: 'body', n: `The second file, <b>spba-s3-object-store-destination.json</b>, gets the values of <b>${OSK}</b>: URL and tokenServiceURL = https:// + host, clientId = access_key_id, clientSecret = secret_access_key, and region, bucket and username. MyBTP does this edit for you here.` },
      ...fromFile('spba-s3-object-store-destination.json', osFile, 'The edited file <b>spba-s3-object-store-destination.json</b>...', `The destination <b>${OSD}</b>: the additional properties name the bucket and region, and <b>sap-joule-studio-document-grounding-object-store = true</b> lets Control Tower offer it.`),
      { click: '#dsSave', n: '<b>Create</b>.', after: 1000 }, dRow(OSD, `The new destination <b>${OSD}</b>.`), ...dCheck()],
    3: [{ go: CT('document-grounding'), n: 'SAP Build › Control Tower › <b>Document Grounding</b>.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>...', after: 800 },
      f('name', JDA, `...a name, <b>${JDA}</b> (SAP's tutorial calls it the resource group name)...`), { type: `${D} [name="desc"]`, v: 'Maintenance order guidelines', n: '...and a description.' },
      { at: `${D} [name="type"]`, n: '<b>Simple</b> creates the resource group and the pipeline in SAP AI Core for you.' }, ok('Next', 'Next.', 600),
      { pick: `${D} [name="ai"]`, v: AID, n: `The AI Core destination <b>${AID}</b>...` }, ok('Next', '...Next.', 600),
      { pick: `${D} [name="os"]`, v: OSD, n: `...the object store destination <b>${OSD}</b>, for all environments...` }, ok('Next', '...Next...', 600), ok('Add', '...review, and <b>Add</b>.', 1000),
      { at: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes(JDA)), n: 'The status is <b>Pending</b>: AI Core reads and indexes the documents. In SAP this can take a while (refresh the page).' },
      { until: () => { const d = dgOf(); return !!d && /Completed|Error/.test(d.status); } }, { pause: 900 },
      { click: () => { const r = [...document.querySelectorAll('ui5-table-row')].find(x => x.textContent.includes(JDA)); return r && r.querySelector('.ostatus'); }, n: '<b>Completed</b>. Click the status...', after: 700 },
      { at: 'ui5-popover[open]', n: '...for the details: the connection to AI Core, the resource group and the pipeline, and both documents indexed.' },
      { js: async () => { document.querySelectorAll('ui5-popover[open]').forEach(x => { x.open = false; }); await w8(300); } }],
    4: [{ go: '#/build/lobby', n: 'The SAP Build lobby.' },
      { click: () => { const r = lobbyRow(MOS); return r && r.querySelector('ui5-button[tooltip="Expand"]'); }, n: `Expand the project <b>${MOS}</b> from the previous tutorial...`, after: 700 },
      tab('Versions', '...the <b>Versions</b> tab...', '.sb-dtabs'),
      { click: '.sb-vedit ui5-button[tooltip="More options"]', n: '...the <b>…</b> of the <b>Editable</b> version...', after: 500 },
      { click: { menu: 'Save as New Project' }, n: '...<b>Save as New Project</b>.', after: 700 },
      f('name', JGP, `Name <b>${JGP}</b>.`), ok('Save as New', '<b>Save as New</b>.', 1000),
      { click: () => { const r = lobbyRow(JGP); return r && r.querySelector('.sb-pname'); }, n: `Open <b>${JGP}</b>...`, after: 1200 },
      { at: 'body', n: 'A copy: the five skills and the agent of the previous tutorial. The new agent is a separate one, so you see what grounding adds.' }],
    5: [{ go: PJH(JGP), n: `The project <b>${JGP}</b>.` },
      ...newJArt('Joule Agent', JGA, 'Helps users understand, assess, and troubleshoot maintenance policies to ensure correct execution', '...a description: Joule reads it to decide when the agent fits a request.'),
      { type: '#ja_expertise', v: JEXP, n: '<b>Expertise</b>: what the agent is good at...' }, { type: '#ja_instructions', v: JINS, n: '...<b>Instructions</b>: the two documents it works with, and what it checks.' },
      { click: '#jaSave', n: '<b>Save</b>.', after: 800 }],
    6: [{ go: artH(JGP, JGA), n: `The agent <b>${JGA}</b>.` },
      { click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Documents' }, n: '...<b>Documents</b>.', after: 700 },
      f('name', JGT, `Tool name <b>${JGT}</b>...`), { type: `${D} [name="desc"]`, v: JTD, n: '...a description: the agent reads it to decide when to search the documents...' },
      { pick: `${D} [name="da"]`, v: JDA, n: `...and the document grounding <b>${JDA}</b> from Control Tower.` }, ok('Add', '<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3') || document.querySelector('.ja-body'), n: `<b>${JGT}</b> is a tool of the agent now.` }, { click: '#jaSave', n: '<b>Save</b>.', after: 800 }],
    7: [{ go: artH(JGP, JGA), n: `The agent <b>${JGA}</b>.` }, { click: '#paTest', n: '<b>Test</b>...', after: 800 },
      { at: `${D} [name="env"]`, n: 'Your <b>Private</b> environment...' },
      { pick: `${D} [name="dv_MaintenanceService"]`, v: MDEST, opt: true, n: `...and the destination of the previous tutorial, <b>${MDEST}</b>.` }, ok('Continue', '<b>Continue</b>.', 1200),
      ...tSend('Can you give me a short summary of our Maintenance Order Compliance policy, highlighting the main dos and don’ts?', 'Ask for a <b>summary of the policy</b>...'),
      { at: lastA, n: 'The answer quotes the guideline documents and names them (guidelines1.docx, guidelines2.docx). Answers vary from run to run in SAP.' },
      { click: () => [...document.querySelectorAll('.jt-ev')].find(e => e.textContent.includes(JGT)), n: `The timeline: the agent called <b>${JGT}</b>...`, after: 700 },
      { at: '.jt-det', n: '...its details: the document grounding and how many chunks it found.' }],
    8: [...tSend('Is it a policy violation to execute or release a maintenance order that is only partially confirmed? Please explain the conditions when this is allowed or not, referencing the policy.', 'A second question: may a <b>partially confirmed</b> order be executed?'),
      { at: lastA, n: 'The agent answers from the status table of the guidelines: <b>PCNF Partially Confirmed</b> may be executed.' },
      { at: '.jt-tlb', n: 'Expand the timeline nodes to see how Joule handled the request.' }, { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };
  /* ===================== Joule Studio CodeJam: shipments in SAP Business Network Global Track and Trace (GTT) ===================== */
  const CJP = `${L.cjproj || 'Logistics Agent'} 001 LE`; // SAP: "Logistics Agent <your user number> <your initials>"
  const GTR = 'GTTReadService'; const GTW = 'GTTShipment'; const GRQ = 'getReadquery'; const GCS = 'createshipment';
  const TRK = 'Track Shipment'; const DLY = 'Get Delayed Shipments'; const CRS = 'Create Shipment'; const LOG = 'Agent for Logistics';
  const SHIP = '91001001LE';
  const cjArt = art => artH(CJP, art);
  const txt = el => el ? ((el.innerText || '').trim() ? el.innerText : el.textContent).replace(/\s+/g, ' ').trim() : ''; // innerText keeps a space for <br>
  const navIt = h => () => document.querySelector(`#sidenav [data-href="${h}"]`);
  const ctRow = t => () => [...document.querySelectorAll('ui5-table-row')].find(r => vis(r) && r.textContent.includes(t));
  // the formula editor of a field: its icon › Apply a formula; text is typed, skill content is chosen on the left and lands at the cursor
  const fxItem = () => [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => m.getAttribute('text') === 'Apply a formula') || null;
  const fxJ = (input, n, n2) => { const icon = () => { const i = input(); return i && i.querySelector('ui5-icon[slot="icon"]'); };
    return [{ at: icon, n }, { js: async () => { for (let k = 0; k < 3 && !fxItem(); k++) { const ic = icon(); if (!ic) return; ic.scrollIntoView({ block: 'nearest' }); await w8(150); ic.click(); for (let j = 0; j < 10 && !fxItem(); j++) await w8(150); } } },
      { click: fxItem, n: n2 || '...<b>Apply a formula</b>: the Formula Editor opens.', after: 900 }]; };
  const jfType = (v, n, append) => ({ type: '#jfTxt', v, n, append });
  const jfTok = (k, n) => ({ click: `${D} .jfTok[data-k="${k}"]`, n, after: 600 });
  const jfDone = (n1, n2) => [{ click: '#jfTest', n: n1 || '<b>Check Formula</b>...', after: 700 }, { at: `${D} .jf-test`, n: n2 }, { click: '#jfApply', n: '<b>Apply</b>.', after: 800 }];
  const jfRes = () => txt(document.querySelector(`${D} .jf-test .mono`));
  // a variable in a message text area: its link "< > Insert variable" opens the skill content
  const bindL = (k, group, label, n, n2) => { const lk = () => document.querySelector(`${D} ui5-link.muVar[data-k="${k}"]`); const item = cItem(group, label);
    return [{ at: lk, n }, { js: async () => { for (let i = 0; i < 3 && !item(); i++) { const l = lk(); if (!l) return; l.click(); for (let j = 0; j < 10 && !item(); j++) await w8(150); } } },
      { click: item, n: n2 || `...<b>${label}</b> under ${group}.`, after: 700 }]; };
  // test mode of the project: environment and destination variables, then the chat
  const testJ = (vars, n) => [{ click: '#paTest', n: n || '<b>Test</b>: the project runs as it is saved, without a release or deployment...', after: 800 },
    { at: `${D} [name="env"]`, n: 'The test parameters: your <b>Private</b> environment...' },
    ...vars.map(([k, v], i) => ({ pick: `${D} [name="dv_${k}"]`, v, n: `...${i ? 'and ' : ''}for the destination variable <b>${k}</b> the destination <b>${v}</b>${i === vars.length - 1 ? '.' : '...'}` })),
    ok('Continue', '<b>Continue</b>: the test chat opens, with the timeline on the right.', 1200)];
  const yes = n => ({ click: () => { const b = [...document.querySelectorAll('#jtMsgs .js-conf[data-ok]')].filter(vis).pop(); return b && !b.disabled ? b : null; }, n, after: 1800 });
  const jtEv = re => () => [...document.querySelectorAll('.jt-ev')].filter(vis).reverse().find(e => re.test(e.textContent));
  // + of a branch of the condition: If is the first branch, Default the last
  const brPlus = i => () => { const brs = [...document.querySelectorAll('.pe-gw > .pe-brs > .pe-br')]; const br = i < 0 ? brs[brs.length - 1] : brs[i]; return br && [...br.querySelectorAll(':scope > .pe-list > .pe-plus .pe-plusb')].pop(); };
  // the step name in the side panel
  const stepName = (v, n) => ({ type: '#jsName', v, n });

  PR.SHOW['joule-studio-codejam-0-overview'] = {
    intro: ['Joule is SAP\'s AI copilot: it answers in a chat and hands requests to skills and agents.', 'Joule Studio, where skills and agents are built, lives in the SAP Build lobby.', 'What the CodeJam builds, and what the instructors prepared for it.'],
    0: [{ go: '#/joule', n: '<b>Joule</b> on its own page. In SAP it also opens from the Joule icon in the shell bar of SAP applications and Work Zone sites.' },
      { click: '#jNew', n: '<b>New Conversation</b>.', after: 600 },
      ...ask('What can you help me with?', 'Ask Joule what it can do...'),
      { at: lastMsg('.msg.a'), n: 'Joule lists what it can do for you: a few built-in answers and the skills and agents deployed for you. For each request it picks the one that fits, fills its inputs from the conversation and runs it.' }],
    1: [{ go: '#/build', n: 'The <b>SAP Build lobby</b>: the projects of this tenant. Joule Studio projects have the type <b>Joule Agent and Skill</b>.' },
      { at: () => { const r = lobbyRow('CreateBadge'); return r && r.querySelector('.sb-pname'); }, n: '<b>CreateBadge</b> is one: a sample project with a Joule skill.' },
      { at: '#sbCreate', n: 'A <b>skill</b> runs fixed steps (an API call, a message) in the same order every time. An <b>agent</b> gets a goal and instructions, plans, and picks its tools (skills, documents, MCP servers) to reach it. Both start with <b>Create</b>.' }],
    2: [{ go: ACT, n: 'Connectors › <b>Actions</b>. The instructors prepared two action projects for the GTT system (SAP Business Network Global Track and Trace)...' },
      { at: rowLink(GTR), n: `...<b>${GTR}</b> reads shipments (the action ${GRQ})...` },
      { at: rowLink(GTW), n: `...and <b>${GTW}</b> creates or updates one (${GCS}). Both are published, so skills can use them.` },
      { go: CT('destinations'), at: ctRow('gttGetService'), n: 'Control Tower › <b>Destinations</b>: <b>gttGetService</b> and <b>gttwriteservice</b> lead to the GTT system.' },
      { go: CT('document-grounding'), at: ctRow('carrier-rates'), n: 'Control Tower › <b>Document Grounding</b>: <b>carrier-rates</b>, the indexed Carrier Selection Guide with the carrier prices per route.' },
      { at: 'body', n: `You build three skills (${TRK}, ${DLY}, ${CRS}), then an <b>${LOG}</b> that uses them and the guide. A currency subagent joins later, and the project is released, deployed and used from a Work Zone site.` }],
  };

  PR.SHOW['joule-studio-codejam-1-build-lobby'] = {
    intro: ['The SAP Build lobby: the starting point for applications, processes, automations and Joule projects.', 'The areas of SAP Build in the side navigation.', 'The project types that Create offers.', 'A test call of the prepared GTT read action, for the shipment 91001DBW.'],
    0: [{ go: '#/build', n: 'The <b>SAP Build lobby</b>: all SAP Build projects of this tenant, with their type, status and last change.' },
      { at: () => { const r = document.querySelector('.sb-row'); return r && r.querySelector('.sb-pname'); }, n: 'Each row is a project. Expand one to see its artifacts and versions; the name opens it.' }],
    1: [{ go: ACT, at: navIt(ACT), n: 'Connectors › <b>Actions</b>: action projects wrap APIs, so processes and Joule skills can call them.' },
      { go: '#/build/events', at: navIt('#/build/events'), n: 'Connectors › <b>Events</b>: business events of connected systems, which can start processes.' },
      { go: '#/build/store', at: navIt('#/build/store'), n: 'The <b>Store</b>: prebuilt content, such as process packages and connectors, to add to your lobby.' },
      { go: '#/build/monitoring', at: navIt('#/build/monitoring'), n: '<b>Monitoring</b>: running and finished process instances, automation jobs and triggers.' },
      { go: CT('environments'), at: navIt('#/build/control'), n: '<b>Control Tower</b>: environments, destinations, document grounding and the other settings that administrators manage.' }],
    2: [{ go: '#/build', n: 'Back in the lobby...' }, { click: '#sbCreate', n: '...<b>Create</b>: what would you like to build?', after: 900 },
      { at: '[data-k="obj:Application"]', n: '<b>Application</b>: web and mobile apps, with SAP Build Apps or the code-based tools.' },
      { at: '[data-k="obj:Automated Process"]', n: '<b>Automated Process</b>: processes, decisions and desktop automations.' },
      { at: '[data-k="obj:Joule Agent and Skill"]', n: '<b>Joule Agent and Skill</b>: Joule Studio, classic edition. The CodeJam uses this one.' },
      { at: '[data-k="obj:Business Site"]', n: '<b>Business Site</b>: a site in SAP Build Work Zone.' },
      { click: '#cpCancel', n: '<b>Cancel</b>: the project comes in part 3.', after: 600 }],
    3: [{ go: actH(GTR), n: `The action project <b>${GTR}</b>, prepared by the instructors...` }, acLi(/getReadquery/, `...its action <b>${GRQ}</b>: a GET on the shipments, with the OData query options as inputs.`),
      acTab('Test', 'The <b>Test</b> tab...'), { pick: '#tDest', v: 'gttGetService', n: '...the destination <b>gttGetService</b>...' },
      tIn('$filter', "trackingId eq '91001DBW'", "...and in <b>$filter</b> the condition <b>trackingId eq '91001DBW'</b>."),
      ...tRun(undefined, '<b>200</b>: the shipment 91001DBW with its locations, dates, carrier and events. In part 3 a Joule skill makes this call with the number from the chat.')],
  };

  PR.SHOW['joule-studio-codejam-2-private-environment'] = {
    intro: ['Your private environment: a sandbox where only you test skills and agents.', `A shared environment for a team, ${L.env}: the CodeJam deploys to it in part 9.`],
    0: [{ go: CT('environments'), n: 'SAP Build › Control Tower › <b>Environments</b>: <b>Public</b> for everyone, shared environments for teams, and a <b>Private</b> environment for each developer.' },
      { at: () => [...document.querySelectorAll('ui5-button')].find(b => vis(b) && /Private Environment/.test(b.textContent)), n: 'SAP asks you to choose <b>Activate Private Environment</b> once. In MyBTP it is active already: the button reads <b>Private Environment Active</b>.' },
      { at: ctRow('Private'), n: 'Test mode of a Joule project runs in your private environment. Nobody else sees what you deploy there.' }],
    1: [...onlyIf(() => !env(L.env), [{ click: { btn: 'Create' }, n: 'A shared environment: <b>Create</b>...', after: 800 },
        f('name', L.env, `...Environment Name <b>${L.env}</b>: the identifier fills in by itself...`),
        { pick: `${D} [name="color"]`, v: 'Teal', n: '...a color, to tell it apart in lists...' },
        f('desc', 'Shared environment for Sales team', '...and a description.'), ok('Create', '<b>Create</b>: you are its first member, with all authorizations.', 900)]),
      row(L.env, `Open <b>${L.env}</b>...`, 900), { at: '.ct-etabs', n: '...its tabs: Projects, Triggers, Variables, API Keys, Joule and more. Members get authorizations per environment (Administrate, Deploy, Execute...). In part 9 you deploy the logistics project here.' }],
  };

  PR.SHOW['joule-studio-codejam-3-skill-track'] = {
    intro: [`A Joule project, ${CJP}, and its first skill, ${TRK}.`, 'One input: the tracking number, which Joule takes from the conversation.', 'A confirmation before the call, and a status message while it runs.',
      `The read action ${GRQ}, with a destination variable and a formula that filters by the tracking number.`, 'Three outputs, which give Joule the data for its answer.', 'A test in your private environment, in English and in German.'],
    0: [{ go: '#/build/lobby', n: 'The SAP Build lobby.' }, { click: '#sbCreate', n: '<b>Create</b>...', after: 900 },
      { click: '[data-k="obj:Joule Agent and Skill"]', n: '...<b>Joule Agent and Skill</b>...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
      { type: '#cpName', v: CJP, n: `Name <b>${CJP}</b>: SAP's CodeJam adds your user number and initials, because many people share one tenant...` },
      { type: '#cpDesc', v: 'Joule skills for GTT shipment management.', n: '...and a description.' },
      { click: '#cpNext', n: '<b>Review</b>...', after: 500 }, { click: '#cpNext', n: '...<b>Create</b>: the project opens on its Overview.', after: 1500 },
      ...newJArt('Joule Skill', TRK, 'A skill to track shipments in the GTT System.', '...a description: Joule reads it to decide when the skill fits a request.'),
      { at: '.pe-flow', n: 'The skill builder: a flow with a <b>Trigger</b> and an <b>End</b>. The <b>+</b> between them adds steps.' }],
    1: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>.` },
      { click: '.js-trig', n: 'The <b>Trigger</b> opens the side panel with the settings of the skill...', after: 700 },
      sideTab('Parameters', '...<b>Parameters</b>: Skill Inputs come from the conversation, Skill Outputs go back to it, Skill Variables hold values while the skill runs.'),
      { click: '#jsCfg_ins', n: '<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...pRow(0, 'trackingID', 'Tracking Number', '<b>Add Input</b>...'), pCk('.pReq', 0, '...<b>Required</b>: when a request does not name the number, Joule asks for it.'),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }, closeSide, saveJ()],
    2: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>.` },
      plusEnd('The <b>+</b> right after the Trigger...'), tileJ('Send Response', '...<b>Send Response</b>: Send Message, Send Status Update or Confirmation Message...'),
      { click: '.pe-opt[data-opt="Confirmation Message"]', n: '...<b>Confirmation Message</b> (SAP: Send Confirmation Request): the user confirms before the skill goes on.', after: 800 },
      { click: { btn: 'Open Message Editor' }, n: '<b>Open Message Editor</b>.', after: 900 },
      { type: `${D} .muF[data-k="title"]`, v: 'Did you want to track this shipment ID?', n: 'Title <b>Did you want to track this shipment ID?</b>...' },
      ...bindL('text', 'Skill Inputs', 'trackingID', '...the Text: <b>&lt; &gt; Insert variable</b>...', '...the skill input <b>trackingID</b>, so the user sees the number Joule understood.'),
      { type: `${D} .muF[data-k="ok"]`, v: 'Yes', n: 'Confirm button <b>Yes</b>...' }, { type: `${D} .muF[data-k="no"]`, v: 'No', n: '...Cancel button <b>No</b>.' },
      { at: `${D} .js-chatprev`, n: 'The <b>Preview</b>.' }, { click: '#muSave', n: '<b>Save</b>.', after: 800 },
      plusEnd('The <b>+</b> after the confirmation. SAP draws two branches here, Confirm and Cancel; MyBTP keeps one line: the next steps run after <b>Yes</b>, and <b>No</b> ends the skill.'),
      tileJ('Send Response', '...<b>Send Response</b>...'), { click: '.pe-opt[data-opt="Send Status Update"]', n: '...<b>Send Status Update</b>: a short note while the backend call runs.', after: 800 },
      { click: { btn: 'Open Message Editor' }, n: '<b>Open Message Editor</b>.', after: 900 },
      { type: `${D} .muF[data-k="text"]`, v: 'Checking GTT system ...', n: 'Message <b>Checking GTT system ...</b>' }, { click: '#muSave', n: '<b>Save</b>.', after: 800 }, closeSide, saveJ()],
    3: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>.` },
      plusEnd('The <b>+</b> under the status message...'), tileJ('Call Action', '...<b>Call Action</b>...'),
      ...browseAct(GRQ, GTR, `...<b>${GRQ}</b> of the project <b>${GTR}</b>: <b>Add</b>. (Filter by the project name when the list is long.)`),
      { at: '#jsDest', n: `The action is in the flow, and ${GTR} is now a <b>dependency</b> of your project (the cog of the project lists it). General tab: the step needs a <b>destination variable</b>, which each environment sets to a real destination.` },
      ...newDestVar('GetFromGTT', 'Destination to fetch data from the GTT System', '<b>Create Destination Variable</b>...'),
      sideTab('Input', '<b>Input</b>: the OData query options of the action...'),
      ...fxJ(pf('$filter'), '...<b>$filter</b>: its icon...', '...<b>Apply a formula</b>. (Typed straight into the field, the formula would be sent as plain text.)'),
      jfType('=ConcatenateStrings(["trackingId eq ", ', 'The formula of the tutorial joins its parts with a quote character as the separator...'),
      jfTok('Skill Inputs › trackingID', '...where SAP has the placeholder &lt;Tracking ID&gt;, choose <b>trackingID</b> under Skill Inputs...'),
      jfType(', ""], "\'")', '...and close the formula.', true),
      ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>: the filter you tested in part 1, now with the number from the chat.`),
      { at: pf('$filter'), n: '$filter holds the formula now (the fx icon edits it).' }, closeSide, saveJ()],
    4: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>.` },
      { click: '.js-trig', n: 'The <b>Trigger</b>...', after: 700 }, sideTab('Parameters', '...<b>Parameters</b>...'),
      { click: '#jsCfg_outs', n: '...<b>Configure</b> beside Skill Outputs: what the skill gives back to Joule (or to an agent).', after: 700 },
      ...pRow(0, 'gttstatus', 'Status', '<b>Add Output</b>, three times...'), ...pRow(1, 'destinationcity', 'Destination City'), ...pRow(2, 'json', 'JSON'),
      { pick: `${D} .pType[data-i="2"]`, v: 'Any', n: '...Type <b>Any</b> for json, the whole result. The other two are Strings.' },
      { click: '#jpApply', n: '<b>Apply</b>. The End step has an error now: the outputs have no values yet.', after: 700 }, closeSide, saveJ(),
      { click: '.js-end', n: 'The <b>End</b>: each output gets its value...', after: 700 },
      ...bindJ(pf('destinationcity'), GRQ, 'arrivalLocationId', '...destinationcity...', '...<b>arrivalLocationId</b> of the shipment...'),
      ...bindJ(pf('gttstatus'), GRQ, 'eventStatus_code', '...gttstatus...', '...<b>eventStatus_code</b> (SAP: under plannedEvents)...'),
      ...bindJ(pf('json'), GRQ, 'results', '...json...', '...and <b>results</b>, the whole result.'), closeSide, saveJ()],
    5: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>.` }, ...testJ([['GetFromGTT', 'gttGetService']]),
      ...tSend('Track Shipment', 'Enter <b>Track Shipment</b>...'),
      { at: lastA, n: () => `The skill needs a tracking number, so Joule asks: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('91001DBW', 'Answer <b>91001DBW</b>...'),
      { at: lastA, n: 'Your confirmation message, with the number Joule understood.' }, yes('<b>Yes</b>...'),
      { at: lastA, n: 'The status message showed, then the action ran: Joule designed this answer from the outputs gttstatus, destinationcity and json.' },
      { click: jtEv(/Track Shipment/), n: 'The <b>Timeline</b>: the skill node...', after: 700 },
      { at: '.jt-det', n: '...its details: the input it got and the data that came back from GTT.' },
      ...tSend('I want to track the shipment 91001DBW', 'Now in one sentence: <b>I want to track the shipment 91001DBW</b>...'), yes('...<b>Yes</b>...'),
      { at: lastA, n: 'The same shipment. In SAP the layout can differ from run to run, because Joule writes the answer each time.' },
      ...tSend('Ich möchte die Sendung 91001DBW verfolgen.', 'Joule understands other languages too: the same request in German...'), yes('...<b>Yes</b>: the buttons keep the words you gave them...'),
      { at: lastA, n: 'Joule found the number in the German sentence. SAP answers in the language of your browser.' },
      { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  PR.SHOW['joule-studio-codejam-4-skill-delayed'] = {
    pre: [['joule-studio-codejam-3-skill-track', [0, 1, 2, 3, 4]]],
    intro: [`A second skill in ${CJP}: ${DLY}.`, `The same read action, ${GRQ}, with a filter for delayed shipments.`, 'One output: the list of delayed shipments.', 'A test: which shipments are late?'],
    0: [{ go: PJH(CJP), n: `The project <b>${CJP}</b> from part 3, on its Overview.` },
      ...newJArt('Joule Skill', DLY, 'A skill to get all delayed shipments from the GTT system', '...a description: it tells Joule that this skill is about delayed shipments.')],
    1: [{ go: cjArt(DLY), n: `The skill <b>${DLY}</b>. It needs no inputs: it always asks GTT for all delayed shipments.` },
      plusEnd('The <b>+</b> right under the Trigger...'), tileJ('Call Action', '...<b>Call Action</b>...'),
      { click: `.pe-opt[data-opt="${GRQ}"]`, n: `...<b>${GRQ}</b> is under Available Actions now, because you used it before.`, after: 1000 },
      { pick: '#jsDest', v: 'GetFromGTT', n: 'Destination Variable: reuse <b>GetFromGTT</b> from the first skill. Same action, same backend, another filter.' },
      sideTab('Input', '<b>Input</b>...'), ...fxJ(pf('$filter'), '...<b>$filter</b>...', '...<b>Apply a formula</b>.'),
      jfType('=ConcatenateStrings(["delayStatus eq ", true, ""], "")', 'The formula of the tutorial: <b>delayStatus eq true</b>, built from its parts.'),
      ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>: only shipments that GTT marks as delayed.`), closeSide, saveJ()],
    2: [{ go: cjArt(DLY), n: `The skill <b>${DLY}</b>.` },
      { click: '.js-trig', n: 'The <b>Trigger</b>...', after: 700 }, sideTab('Parameters', '...<b>Parameters</b>...'), { click: '#jsCfg_outs', n: '...<b>Configure</b> beside Skill Outputs.', after: 700 },
      ...pRow(0, 'json', 'JSON', '<b>Add Output</b>...'), { pick: `${D} .pType[data-i="0"]`, v: 'Any', n: '...Type <b>Any</b>...' }, pCk('.pReq', 0, '...<b>Required</b>...'), pCk('.pList', 0, '...and <b>List</b>: several shipments.'),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }, closeSide,
      { click: '.js-end', n: 'The <b>End</b>...', after: 700 }, ...bindJ(pf('json'), GRQ, 'results', '...json...', `...<b>results</b> of ${GRQ}: the list of shipments.`), closeSide, saveJ()],
    3: [{ go: cjArt(DLY), n: `The skill <b>${DLY}</b>.` }, ...testJ([['GetFromGTT', 'gttGetService']], '<b>Test</b>: the parameters are filled from your last test...'),
      ...tSend('I would like to find all the delayed shipments', 'Ask for <b>all the delayed shipments</b>...'),
      { at: lastA, n: `Joule chose ${DLY} over ${TRK} by their descriptions, ran it without a question (it has no inputs) and listed the delayed shipments.` },
      { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  const CRD = 'A skill to create shipment or update shipment with ONLY carrier name. During update only carrier is required.';
  const GTT_APP = 'https://store-content-dev.gtt-flp-lbnplatform.cfapps.eu10.hana.ondemand.com/cp.portal/site?sap-language=en#Shipment-track?sap-ui-app-id-hint=com.sap.gtt.app.sts';
  const MT = `${D} .muF[data-k="text"]`;
  // an illustrated message: title, text with skill inputs in it, illustration, and the View Shipment button
  const illMsg = (parts, ill, n0) => [{ click: '#jsMsgEd', n: n0 || '<b>Open Message Editor</b>.', after: 900 },
    { pick: '#muType', v: 'Illustrated Message', n: 'Message Type <b>Illustrated Message</b>...' },
    { type: `${D} .muF[data-k="title"]`, v: 'Success', n: '...Title <b>Success</b>...' },
    ...parts.flatMap(([t, k], i) => [...(t ? [{ type: MT, v: t, append: i > 0, n: i ? '...' : '...and the Text...' }] : []), ...(k ? bindJ(MT, 'Skill Inputs', k, 'The <b>&lt;&gt;</b> icon of the field...', `...the skill input <b>${k}</b>...`) : [])]),
    { pick: '#muIll', v: ill, n: `Illustration <b>${ill}</b>...` },
    { click: '#muAddBtn', n: '<b>Add Button</b>...', after: 600 }, { pick: `${D} .muBK[data-i="0"]`, v: 'URL Navigation', n: '...<b>URL Navigation</b>...' },
    { type: `${D} .muBT[data-i="0"]`, v: 'View Shipment', n: '...titled <b>View Shipment</b>...' }, { type: `${D} .muBC[data-i="0"]`, v: GTT_APP, n: '...with the address of the GTT app of the CodeJam (only the instructors can open it).' },
    { at: `${D} .js-chatprev`, n: 'The <b>Preview</b>: the inputs show as placeholders until the skill runs.' }, { click: '#muSave', n: '<b>Save</b>.', after: 800 }];
  PR.SHOW['joule-studio-codejam-5-skill-create'] = {
    pre: [['joule-studio-codejam-3-skill-track', [0, 1, 2, 3, 4]], ['joule-studio-codejam-4-skill-delayed', [0, 1, 2]]],
    intro: [`A third skill, ${CRS}: five inputs from the chat and one output.`, `The write action ${GCS} with a new destination variable, PostToGTT, and the inputs mapped to its fields.`, 'The End step returns the shipment ID.',
      'A condition: without a carrier the shipment is new, with a carrier it is an update. Each branch sends its own message.', 'A test: create a shipment, track it, then give it a carrier.'],
    0: [{ go: PJH(CJP), n: `The project <b>${CJP}</b>.` },
      ...newJArt('Joule Skill', CRS, CRD, '...a description that also tells Joule how updates work: only the carrier is needed then.'),
      { click: '.js-trig', n: 'The <b>Trigger</b>...', after: 700 }, sideTab('Parameters', '...<b>Parameters</b>...'), { click: '#jsCfg_ins', n: '...<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...pRow(0, 'shipmentid', 'Shipment ID', '<b>Add Input</b>, five times...'), pCk('.pReq', 0, '...<b>Required</b>.'),
      ...pRow(1, 'srclocation', 'Source Location'), pCk('.pReq', 1, '...<b>Required</b>.'), ...pRow(2, 'destlocation', 'Destination Location'), pCk('.pReq', 2, '...<b>Required</b>.'),
      ...pRow(3, 'datetime', 'Pick up Date - Convert this into ISO 8601'), pCk('.pReq', 3, '...<b>Required</b>. The description is an instruction too: Joule turns the date the user writes into ISO 8601.'),
      ...pRow(4, 'carrier', 'Carrier Name'), { click: '#jpApply', n: '<b>Apply</b>. The carrier stays optional. Every input is a String.', after: 700 },
      { click: '#jsCfg_outs', n: '<b>Configure</b> beside Skill Outputs...', after: 700 }, ...pRow(0, 'Created Shipment Id', 'Created Shipment Id', '<b>Add Output</b>...'), pCk('.pReq', 0, '...String, <b>Required</b>.'),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }, closeSide, saveJ()],
    1: [{ go: cjArt(CRS), n: `The skill <b>${CRS}</b>.` }, plusEnd('The <b>+</b> between Trigger and End...'), tileJ('Call Action', '...<b>Call Action</b>...'),
      ...browseAct(GCS, GTW, `...<b>${GCS}</b> of the project <b>${GTW}</b>: <b>Add</b>.`),
      ...newDestVar('PostToGTT', 'Destination to create shipment in the GTT System', 'It writes through another destination: <b>Create Destination Variable</b>...'),
      sideTab('Input', '<b>Input</b>: the fields of the shipment...'),
      ...bindJ(pf('actualBusinessTimestamp'), 'Skill Inputs', 'datetime', '...actualBusinessTimestamp...', '...the skill input <b>datetime</b>...'),
      ...fxJ(pf('altKey'), '...altKey...', '...<b>Apply a formula</b>...'),
      jfType('=ConcatenateStrings(["xri://sap.com/id:LBN#10020007892:EWWCLNT220:FT1_SHIPMENT:", ', 'The alternative key of GTT: a fixed prefix of the CodeJam system...'),
      jfTok('Skill Inputs › shipmentid', '...then the skill input <b>shipmentid</b>...'), jfType('], "")', '...and no separator.', true), ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>`),
      ...bindJ(pf('arrivalLocationId'), 'Skill Inputs', 'destlocation', '...arrivalLocationId...', '...<b>destlocation</b>...'),
      ...bindJ(pf('departureLocationId'), 'Skill Inputs', 'srclocation', '...departureLocationId...', '...<b>srclocation</b>...'),
      { type: pf('plannedArrivalDateTime'), v: '2026-03-31T16:30:00+02:00', n: '...plannedArrivalDateTime: a fixed value, <b>2026-03-31T16:30:00+02:00</b>...' },
      ...bindJ(pf('plannedDepartureDateTime'), 'Skill Inputs', 'datetime', '...plannedDepartureDateTime...', '...<b>datetime</b>...'),
      ...bindJ(pf('serviceAgentLbnId'), 'Skill Inputs', 'carrier', '...serviceAgentLbnId, the carrier...', '...<b>carrier</b>...'),
      ...bindJ(pf('shipmentNo'), 'Skill Inputs', 'shipmentid', '...and shipmentNo...', '...<b>shipmentid</b>.'), closeSide, saveJ()],
    2: [{ go: cjArt(CRS), n: `The skill <b>${CRS}</b>.` }, { click: '.js-end', n: 'The <b>End</b>...', after: 700 },
      ...bindJ(pf('Created Shipment Id'), 'Skill Inputs', 'shipmentid', '...Created Shipment Id...', '...the skill input <b>shipmentid</b>: the ID that was created or updated.'), closeSide, saveJ()],
    3: [{ go: cjArt(CRS), n: `The skill <b>${CRS}</b>.` }, plusEnd('The <b>+</b> after the action...'), tileJ('Check Condition', '...<b>Check Condition</b>.'),
      stepName('Is Carrier ID Empty?', 'Step Name <b>Is Carrier ID Empty?</b>'),
      { click: '.pe-side ui5-link.jsCond', n: '<b>Open Condition Editor</b> for the If branch...', after: 800 },
      { pick: `${D} .cdL[data-i="0"]`, v: 'Skill Inputs › carrier', n: '...the skill input <b>carrier</b>...' },
      { pick: `${D} .cdOp[data-i="0"]`, v: 'is empty', n: '...<b>is empty</b>: no value to compare with.' }, { click: '#cdApply', n: '<b>Apply</b>.', after: 800 }, closeSide,
      { at: '.pe-gw', n: 'Two paths: <b>If</b> runs when the request has no carrier (a new shipment), <b>Default</b> otherwise (an update).' },
      { click: brPlus(0), n: 'The <b>+</b> in the If branch...', after: 600 }, tileJ('Send Response', '...<b>Send Response</b>...'),
      { click: '.pe-opt[data-opt="Send Message"]', n: '...<b>Send Message</b>: your own message instead of the one Joule would write.', after: 800 },
      stepName('Create Shipment Message', 'Step Name <b>Create Shipment Message</b>.'),
      ...illMsg([['Shipment Id ', 'shipmentid'], [' created successfully in GTT']], 'Success High Five'), closeSide,
      { click: brPlus(-1), n: 'The <b>+</b> in the Default branch...', after: 600 }, tileJ('Send Response', '...<b>Send Response</b>...'),
      { click: '.pe-opt[data-opt="Send Message"]', n: '...<b>Send Message</b>.', after: 800 }, stepName('Update Shipment Message', 'Step Name <b>Update Shipment Message</b>.'),
      ...illMsg([['Carrier ', 'carrier'], [' has been updated for Shipment ', 'shipmentid']], 'Success Check Mark'), closeSide, saveJ()],
    4: [{ go: cjArt(CRS), n: `The skill <b>${CRS}</b>.` }, ...testJ([['GetFromGTT', 'gttGetService'], ['PostToGTT', 'gttwriteservice']], '<b>Test</b>: the new variable PostToGTT joins the parameters...'),
      ...tSend('Hello Joule, Could you please assist me in creating a Shipment?', 'Ask Joule to <b>create a shipment</b>...'),
      { at: lastA, n: () => `${CRS} needs its required inputs, so Joule asks: <i>${esc(txt(lastA()))}</i>` },
      ...tSend(`Shipment ID: ${SHIP} Source Location: SFO Destination Location: NYC Pick-up Date and Time: December 15, 2025 5:00:00 PM CET`, `All details in one message, with your own ID <b>${SHIP}</b> (91001, your user number and your initials)...`),
      { at: lastA, n: 'No carrier, so the If branch ran: your <b>Create Shipment Message</b>, with the illustration and the View Shipment button. Joule turned the date into ISO 8601.' },
      ...tSend(`Track the shipment ${SHIP}`, 'Check it with the first skill...'), yes('...<b>Yes</b>...'),
      { at: lastA, n: 'GTT has the new shipment: SFO to NYC, no carrier yet.' },
      ...tSend(`Update the Shipment ID: ${SHIP} with the carrier Fly By Night. All other values remain the same.`, 'Now give it a carrier...'),
      { at: lastA, n: 'A carrier, so the Default branch ran: your <b>Update Shipment Message</b>. Joule took the other values from the conversation, and GTT updated the shipment, because its number exists.' },
      { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  /* ---------- CodeJam 6 to 10: the agent, its test, the currency subagent, release and deployment, Work Zone ---------- */
  const LEXP = 'Creates and updates shipments, looks up tracking details, finds delayed shipments, and offers carrier options based on the company Carrier Selection Guide.';
  const LCAR1 = '2. Suggest Carrier Options: when the user asks for carriers, use the document tool "Carrier Selection Guide" and show all carrier options as a simple table with only the carrier name and the price. Let the user pick a carrier, then ask for the shipment ID and update the shipment with the tool "Create Shipment"; all other values of the shipment stay the same.';
  const LCAR2 = '2. Suggest Carrier Options: when the user asks for carriers, use the document tool "Carrier Selection Guide" and show all carrier options as a simple table with only the carrier name and the price. When the user wants the prices in another currency than USD, use the agent tool "Convert currencies" and show two price columns, one in USD and one in the other currency. Let the user pick a carrier, then ask for the shipment ID and update the shipment with the tool "Create Shipment"; all other values of the shipment stay the same.';
  const LINS = car => ['You handle logistics requests about shipments and carriers. Decide from each request which tool fits, and use it on your own according to these rules.',
    '1. Create Shipment: when the user wants a new shipment or gives shipment details, use the tool "Create Shipment". If required details are missing, list only the required fields as a table with their descriptions and ask for them; do not ask for the carrier. Show the message the tool returns after a create or an update.',
    car,
    '3. Track Shipment: when the user wants tracking information, use the tool "Track Shipment". Show the carrier (serviceAgentLbnId) with the label Carrier, the creation date (creationDateTime) in local time as MMM DD, YYYY HH:MM with the time zone and the label Creation Date, then the source and the destination location.',
    '4. Delayed Shipments: when the user asks for delayed shipments, use the tool "Get Delayed Shipments" right away and show its output as it is.',
    '5. Tool selection: the user can ask for these things in any order, for example track first and create later.'].join('\n');
  const LCTX = 'Be professional, clear and polite. Keep answers short and exact, without vague wording. If something is missing or unclear, ask the user instead of guessing. You support shipment creation, carrier selection and delivery tracking, so work efficiently and reliably. Show carrier options as a table the user can choose from.';
  const CSG = 'Carrier Selection Guide';
  const CSGD = 'Internal guide for choosing the cheapest carrier from the costs in the document: a table of all possible carriers for each source and destination location.';
  const abOn = () => onlyIf(() => !agentOn(), [{ go: CT('ai-agent-builder-activation'), n: 'Agents need the <b>AI agent builder</b> (in the CodeJam the instructors switch it on): Control Tower › AI Agent Builder Activation...' },
    { click: '.ct-sw ui5-switch', n: '...switch it on...', after: 600 }, { click: '#tAcc', n: '...accept the terms...', after: 300 }, { click: '#tOk', n: '...<b>Accept</b>.', after: 800 }]);
  const nodeMore = name => () => { const nd = [...document.querySelectorAll('.pe-node')].find(e => txt(e.querySelector('.pe-nn')) === name); return nd && nd.querySelector('.pe-more'); };
  const swOn = sel => () => { const s = typeof sel === 'function' ? sel() : document.querySelector(sel); return !!s && !!s.checked; };
  const jaSave = n => ({ click: '#jaSave', n: n || '<b>Save</b>.', after: 800 });
  const VARS = [['GetFromGTT', 'gttGetService'], ['PostToGTT', 'gttwriteservice']];
  const CJ_SKILLS = [['joule-studio-codejam-3-skill-track', [0, 1, 2, 3, 4]], ['joule-studio-codejam-4-skill-delayed', [0, 1, 2]], ['joule-studio-codejam-5-skill-create', [0, 1, 2, 3]]];
  const CJ_AGENT = [...CJ_SKILLS, ['joule-studio-codejam-6-agent', [0, 1, 2, 3, 4, 5, 6, 7]]];

  PR.SHOW['joule-studio-codejam-6-agent'] = {
    pre: CJ_SKILLS,
    intro: [`An agent in ${CJP}: ${LOG}.`, 'Expertise, instructions and context: what the agent knows, what it does with which tool, and how it talks.', 'The models: one plans and picks the tools, one writes the answer.',
      'The three skills as tools.', `Document grounding as a tool: the ${CSG} with the carrier prices.`, 'Joule may reformat what the agent answers.', 'The skills may only be called by the agent now.', `${TRK} loses its messages: a confirmation fails when an agent calls the skill.`],
    0: [...abOn(), { go: PJH(CJP), n: `The project <b>${CJP}</b> with its three skills, on the Overview.` },
      ...newJArt('Joule Agent', LOG, 'An agent to create OR update OR track shipments in GTT system, as well as to offer carrier options for shipments', '...a description: Joule reads it to decide when the agent fits a request.'),
      { at: '.ja-head', n: 'The agent builder: Expertise and Instructions, Model Settings, MCP Servers, Tools and Agent Output.' }],
    1: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` },
      { type: '#ja_expertise', v: LEXP, n: '<b>Expertise</b>: the field of knowledge of the agent, which shapes its tone and scope...' },
      { type: '#ja_instructions', v: LINS(LCAR1), n: '...<b>Instructions</b>, the most important part: one rule for each task, with the tool in double quotes. Missing details are asked for as a table, without the carrier...' },
      { type: '#ja_context', v: LCTX, n: '...and <b>Additional Context</b>: the tone, and how to show carrier options.' }, jaSave()],
    2: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` },
      { pick: '#jaProv', v: 'OpenAI', n: '<b>Model Settings</b>: LLM Provider <b>OpenAI</b>...' },
      { pick: '#jaBase', v: 'GPT-54 Auto', n: '...Response model: the CodeJam used GPT-4o, an older model; today <b>GPT-54 Auto</b> (GPT-5.4) takes its place...' }, { pick: '#jaAdv', v: 'GPT-54 Auto', n: '...and the same for the Planning model.' },
      { at: '#jaBk', n: '<b>Enable Backup LLM Provider</b> stays <b>off</b>. The Agent Execution Steps keep their defaults.' }, jaSave()],
    3: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` }, { click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Joule Skill' }, n: '...<b>Joule Skill</b>...', after: 700 },
      ...[0, 1, 2].map(i => ({ click: skillCk(i), n: i ? undefined : '...select all three skills...', after: 250 })), ok('Add', '...<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3'), n: 'The skills are tools of the agent now: it picks them by their descriptions.' }, jaSave()],
    4: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` }, { click: '#jaAddTool', n: '<b>Add Tool</b>...', after: 500 }, { click: { menu: 'Documents' }, n: '...<b>Documents</b>: document grounding.', after: 700 },
      f('name', CSG, `Tool name <b>${CSG}</b>...`), { type: `${D} [name="desc"]`, v: CSGD, n: '...a description: the agent reads it to decide when to search the document...' },
      { pick: `${D} [name="da"]`, v: 'carrier-rates', n: '...and the document analysis <b>carrier-rates</b> (SAP: the resource group of the instructors, such as AI163). AI Core has chunked and indexed the guide from the object store.' },
      ok('Add', '<b>Add</b>.', 700), { at: () => document.querySelector('#ja-3'), n: `Four tools: three skills and the ${CSG}.` }, jaSave()],
    5: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` },
      { at: '#jaInt', n: 'At the bottom, under Agent Output: <b>Allow Joule to interpret the output of the agent</b>. On, Joule may reformat the answer of the agent; off, it shows the answer as it is.' },
      { at: '#jaInt', n: 'A new agent has it <b>on</b> already, as the CodeJam wants: leave it on.' }, jaSave()],
    6: [...[TRK, DLY, CRS].flatMap((sk, i) => [{ go: cjArt(sk), n: i ? `Now <b>${sk}</b>...` : `The skill <b>${sk}</b>...` }, { click: '.js-trig', n: '...its <b>Trigger</b>...', after: 700 }, sideTab('General', i ? undefined : '...<b>General</b>...'),
      { click: trigSw(1), when: swOn(trigSw(1)), n: '...turn off <b>Allow skill to be started directly by a user</b>: Joule only reaches it through the agent, which can work on its output.', after: 500 },
      closeSide, saveJ()])],
    7: [{ go: cjArt(TRK), n: `The skill <b>${TRK}</b>. A skill with a confirmation fails when an agent calls it, so the two messages go.` },
      { click: nodeMore(GRQ), n: `The <b>…</b> of the action ${GRQ}...`, after: 500 }, { click: { menu: 'Move Up' }, n: '...<b>Move Up</b>...', after: 700 },
      { click: nodeMore(GRQ), n: '...once more...', after: 500 }, { click: { menu: 'Move Up' }, n: '...<b>Move Up</b>: the action comes right after the Trigger.', after: 700 },
      { click: nodeMore('Confirmation Message'), n: 'The <b>…</b> of the confirmation...', after: 500 }, { click: { menu: 'Delete' }, n: '...<b>Delete</b>.', after: 700 },
      { click: nodeMore('Send Status Update'), n: 'The same for the status message...', after: 500 }, { click: { menu: 'Delete' }, n: '...<b>Delete</b>.', after: 700 },
      { at: '.pe-flow', n: `Trigger, ${GRQ}, End: the outputs keep their values.` }, saveJ()],
  };

  PR.SHOW['joule-studio-codejam-7-test-agent'] = {
    pre: CJ_AGENT,
    intro: ['Test mode with the agent: a new shipment in a short conversation.', `Carrier suggestions from the ${CSG}.`, 'An update of the carrier.', 'Tracking, and the list of delayed shipments.'],
    0: [{ go: PJH(CJP), n: `The project <b>${CJP}</b>, saved. The skills can only be reached through ${LOG} now.` },
      ...testJ([['PostToGTT', 'gttwriteservice'], ['GetFromGTT', 'gttGetService']]),
      ...tSend('Hello Joule, Could you please assist me in creating a Shipment ?', 'Ask for help with <b>a new shipment</b>...'),
      { at: lastA, n: `The agent picked ${CRS} and asks for all required fields at once: a table with their descriptions, without the carrier, as its instructions say.` },
      ...tSend(`Shipment ID: ${SHIP} Source Location: SFO Destination Location: NYC Pick-up Date and Time: December 15, 2025 5:00:00 PM CET`, `The details, with your own shipment ID <b>${SHIP}</b>...`),
      { at: lastA, n: `The agent ran ${CRS} and shows the message of the skill: the shipment is in GTT.` },
      { click: jtEv(new RegExp(LOG)), n: 'The <b>Timeline</b>: the agent node...', after: 700 }, { at: '.jt-det', n: '...the task it got and what it worked with. The nodes below it are its planning and its tool calls.' }],
    1: [...tSend('Suggest the best carriers from SFO to NYC', 'Ask for <b>carriers from SFO to NYC</b>...'),
      { at: lastA, n: `The agent searched the ${CSG} (document grounding) and shows the carriers with their prices in USD as a table.` }],
    2: [...tSend(`Update the Shipment ID ${SHIP} with the carrier DHL. All other values remain the same`, 'Choose <b>DHL</b> for your shipment...'),
      { at: lastA, n: `The agent called ${CRS} again, with the carrier and the values from the conversation: your update message.` }],
    3: [...tSend(`I want to track the shipment ${SHIP}`, 'Track it...'), { at: lastA, n: 'Tracking data from GTT: the carrier DHL, the creation date, source and destination.' },
      ...tSend('I would like to find all the delayed shipments', '...and list the <b>delayed shipments</b>.'), { at: lastA, n: `The agent called ${DLY} and passed its output on as it is.` },
      { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  const CUR = L.cjCur || 'Agent for Converting Currencies'; const MCPD = L.cjMcp || 'cap-mcp-convert-currency';
  const CEXP = 'Converts an amount from one currency into another, and is preferred over any other way of converting currencies.';
  const CINS = 'When asked to convert currencies, use the tool get_latest_base_currency of the MCP server.';
  const CCTX = 'Show each conversion as a table: the currency codes as column headers and the amounts as row values.';
  PR.SHOW['joule-studio-codejam-8-subagent-mcp'] = {
    pre: CJ_AGENT,
    intro: [`A second agent in ${CJP}: ${CUR}.`, 'Its expertise, instructions and context: convert with the MCP server, and show a table.', `The MCP server of the instructors (destination ${MCPD}) as its tool.`,
      `The currency agent becomes a tool of ${LOG}: a subagent.`, `${LOG} learns when to call it.`, 'A test: carriers with their prices in euros.'],
    0: [{ go: PJH(CJP), n: `The project <b>${CJP}</b>, on its Overview.` },
      ...newJArt('Joule Agent', CUR, 'An agent for converting currencies and show the value of one currency in another currency', '...a description: the logistics agent reads it to decide when to call this one.')],
    1: [{ go: cjArt(CUR), n: `The agent <b>${CUR}</b>.` },
      { type: '#ja_expertise', v: CEXP, n: '<b>Expertise</b>: currency conversion, ahead of any other way to convert...' },
      { type: '#ja_instructions', v: CINS, n: '...<b>Instructions</b>: which tool of the MCP server to use...' },
      { type: '#ja_context', v: CCTX, n: '...and <b>Additional Context</b>: show a table.' }, jaSave()],
    2: [{ go: cjArt(CUR), n: `The agent <b>${CUR}</b>.` }, { click: '#jaAddMcp', n: 'MCP Servers › <b>Add MCP Server</b>...', after: 700 },
      f('name', 'Currency Conversions', 'Name <b>Currency Conversions</b>...'), { type: `${D} [name="desc"]`, v: 'Use this MCP server for converting currencies', n: '...a description for the agent...' },
      { pick: `${D} [name="dest"]`, v: MCPD, n: `...and the destination <b>${MCPD}</b>: a CAP application of the instructors that works as an MCP server.` },
      { at: '#jmcpTools', n: 'The dialog asks the server for its <b>tools</b> at once, so that you can review them: get_latest_base_currency, with its description and its input.' },
      ok('Add Server', '<b>Add Server</b>.', 1000), { at: () => document.querySelector('#ja-2'), n: 'Currency Conversions with its tool <b>get_latest_base_currency</b>, which returns current exchange rates.' }, jaSave()],
    3: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` }, { click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Joule Agent' }, n: '...<b>Joule Agent</b>...', after: 700 },
      { click: () => [...document.querySelectorAll(`${D} ui5-checkbox[name="refs"]`)].find(c => c.getAttribute('text') === CUR), n: `...<b>${CUR}</b>: its description comes along.`, after: 300 }, ok('Add', '<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3'), n: `${CUR} is a tool of ${LOG} now. A subagent can no longer be called on its own.` }, jaSave()],
    4: [{ go: cjArt(LOG), n: `The agent <b>${LOG}</b>.` },
      { type: '#ja_instructions', v: LINS(LCAR2), n: 'In <b>Instructions</b> the rule Suggest Carrier Options gets a new sentence: for prices in another currency, use the agent tool "Convert currencies" and show a USD column next to the converted one. The other rules stay as they are.' }, jaSave()],
    5: [{ go: PJH(CJP), n: `The project <b>${CJP}</b>.` }, ...testJ([['PostToGTT', 'gttwriteservice'], ['GetFromGTT', 'gttGetService']]),
      ...tSend('Suggest the best carriers from SFO to NYC, and show prices in euros', 'Ask for <b>carriers from SFO to NYC, with prices in euros</b>...'),
      { at: lastA, n: 'A table with the price in USD from the guide and the price in EUR, at the rate the MCP server returned today.' },
      { click: jtEv(new RegExp(CUR)), n: `The <b>Timeline</b>: ${LOG} searched the guide, then called <b>${CUR}</b>...`, after: 700 }, { at: '.jt-det', n: '...the subagent got the task with the prices.' },
      { click: jtEv(/get_latest_base_currency|Currency Conversions/), n: '...which called the MCP server...', after: 700 }, { at: '.jt-det', n: '...and got the exchange rates of today.' },
      { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 }],
  };

  PR.SHOW['joule-studio-codejam-9-release-deploy'] = {
    pre: [['joule-studio-codejam-2-private-environment', [1]], ...CJ_AGENT, ['joule-studio-codejam-8-subagent-mcp', [0, 1, 2, 3, 4]]],
    intro: ['A release: version 1.0.0 of the whole project, frozen.', `A deployment of that version to the shared environment ${L.env}, with the two destinations.`, 'Joule of the shared environment, with your agent in it.'],
    0: [...releaseJ(CJP, `The project <b>${CJP}</b>: everything is saved.`)],
    1: [...deployJ(VARS, '<b>Deploy</b> (SAP: Show project version first)...'), { at: 'body', n: () => { const p = PJ(CJP); const v = p && (p.versions || []).slice(-1)[0]; return `Version <b>${v ? v.v : '1.0.0'}</b> is ${v ? esc(v.state) : 'deployed'} in <b>${L.env}</b>.`; } }],
    2: [{ go: envH(L.env), n: `Control Tower › Environments › <b>${L.env}</b> (not the private one)...` },
      { at: '.ct-etabs', n: `...the <b>Projects</b> tab lists ${CJP}.` },
      ...launchJ(`The <b>Joule</b> tab: the Joule Studio projects of this environment.`),
      ...ask(`I want to track the shipment 91001DBW`, 'Try a logistics request...'),
      { at: lastMsg('.msg.a'), n: `Joule of ${L.env} handed it to ${LOG}, which tracked the shipment in GTT.` },
      { go: envH(L.env, 'joule'), at: 'ui5-button[tooltip="Joule Settings"]', n: '<b>Joule Settings</b> decide whether the projects of this environment also reach the production Joule of all its users. The CodeJam leaves that alone: in real life a test environment keeps it off and a production environment turns it on.' }],
  };

  PR.SHOW['joule-studio-codejam-10-wz'] = {
    pre: [['joule-studio-codejam-2-private-environment', [1]], ...CJ_AGENT, ['joule-studio-codejam-9-release-deploy', [0, 1]]],
    intro: ['Your deployed agent in a Work Zone site: open the site, open Joule, ask.'],
    0: [{ go: '#/workzone', n: 'SAP Build Work Zone › <b>Site Directory</b>.' },
      { click: () => { const t = [...document.querySelectorAll('.wz-stile, .wz-site, [data-site]')].find(e => /Employee Hub/.test(e.textContent)); return t && t.querySelector('.wzGo'); }, n: 'The site <b>Employee Hub</b>: <b>Go to site</b>.', after: 1200 },
      { at: '#wzsJoule', n: 'The site has Joule turned on (Site Settings › Joule), so the icon is in the header.' },
      { click: '#wzsJoule', n: 'Open <b>Joule</b>...', after: 900 },
      ...ask('I want to track the shipment 91001DBW', '...and ask <b>I want to track the shipment 91001DBW</b>.'),
      { at: lastMsg('.msg.a'), n: `Joule in the site answered with your deployed ${LOG}: the shipment from GTT. SAP's own page for this part is still a placeholder; this is the closest flow.` }],
  };

  // the helpers, for the challenge demos S1-S10 and A1-A10 (pr-show-jchal.js)
  PR.SH.jc = { D, f, ok, row, tab, w8, vis, CT, env, envH, ctDest, addCtDest, PP, PPH, PAH, mbType, mbChip, ACT, actP, actH, newActProj, aaCk, aaAll, acLi, acTab, acCk, acOpen, tIn, tBody, tRun, relPub,
    PJ, PJH, newJProj, newJArt, sideTab, closeSide, saveJ, trigSw, setSw, pRow, pCk, plusEnd, tileJ, browseAct, newDestVar, pf, cItem, bindJ, releaseJ, deployJ, deployJ0, launchJ, ask, lastMsg,
    artH, agentOn, skillCk, txt, fxJ, jfType, jfTok, jfDone, jfRes, bindL, testJ, yes, jtEv, brPlus, stepName, tSend, lastA, nodeMore, swOn, jaSave };
})();
