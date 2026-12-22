/* Practice challenges, track "BTP basics for AI" of the plan "SAP GenAI developer plan for MyBTP" (area 'setup').
   A challenge gives a goal, three hints (a nudge, where to click, the full steps) and outcome checks. These five build
   their own subaccount, AI-Challenge, so the setup tutorials (GenAI-Practice, AI-Dev) never satisfy them; the last one
   adds a destination to Build-Dev, the subaccount with the Cloud Connector. Checks read the saved cockpit model, the
   AI Launchpad state and the 'dest-check' event of the destination's Check Connection. */
'use strict';
(function () {
  if (!window.PR) return;
  const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`;
  const SA = 'AI-Challenge', SUB = 'acme-learning-ai-challenge', INST = 'ai-core-challenge', KEY = 'challenge-key', CONN = 'ai-challenge';
  const BUILD = 'Build-Dev', DEST = 'S4H_CHALLENGE_BP', VHOST = 's4h-virtual', VPORT = '44300', API = '/sap/opu/odata/sap/API_BUSINESS_PARTNER', ACTIONS = 'ChallengeBusinessPartner';
  const RCS = ['ailaunchpad_connections_editor', 'ailaunchpad_allow_all_resourcegroups', 'ailaunchpad_genai_manager'];
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#';
  const BOOK_ACC = { t: 'SAP BTP book: global account, subaccount and your first subscription', url: NOTES + 'sap-btp-btp-account-model-first-subscription' };
  const BOOK_AIC = { t: 'SAP AI book: SAP AI Core and SAP AI Launchpad', url: NOTES + 'sap-ai-sap-ai-core-launchpad' };
  const BOOK_USR = { t: 'SAP BTP book: users, role collections and access', url: NOTES + 'sap-btp-btp-users-role-collections' };
  const BOOK_CON = { t: 'SAP BTP book: inside a subaccount (connectivity)', url: NOTES + 'sap-btp-btp-subaccount-walkthrough' };
  const st = () => (typeof S !== 'undefined' && S) || {};
  const sa = () => (st().subaccounts || []).find(s => s.name === SA);
  const bsa = () => (st().subaccounts || []).find(s => s.name === BUILD);
  const saGo = p => () => { const s = sa(); go(s ? `#/cockpit/sa/${s.id}/${p}` : '#/cockpit/ga/explorer'); };
  const bGo = p => () => { const s = bsa(); go(s ? `#/cockpit/sa/${s.id}/${p}` : '#/cockpit/ga/explorer'); };
  const ent = (svc, plan) => { const s = sa(); return !!s && (s.ents || []).some(e => e.svc === svc && e.plan === plan && !(typeof e.qty === 'number' && e.qty < 1)); };
  const inst = () => { const s = sa(); return s && (s.insts || []).find(i => i.name === INST && i.svc === 'aicore'); };
  const sub = () => { const s = sa(); return s && (s.subs || []).find(x => x.svc === 'ai-launchpad'); };
  const me = () => { const s = sa(); const e = (st().me || {}).email; return s && (s.users || []).find(u => u.email === e && (u.origin || 'sap.default') === 'sap.default'); };
  const conn = () => ((st().ai || {}).connections || []).find(c => c.name === CONN);
  // the connection was made from a key of AI-Challenge: its token URL carries that subdomain (Cockpit.keyJson)
  const connFromKey = () => { const c = conn(); return !!c && String(c.xsuaa || '').includes(`//${SUB}.authentication.`); };
  const dest = () => { const s = bsa(); return s && (s.dests || []).find(d => d.name === DEST); };
  const prop = (d, k) => ((d && d.props) || []).some(p => p.k === k && String(p.v).trim() === 'true');
  const destUrlOk = d => { try { const u = new URL(d.url); return u.hostname === VHOST && u.port === VPORT && u.pathname.replace(/\/$/, '') === API; } catch (e) { return false; } };

  PR.USE_AREA.setup = PR.USE_AREA.setup || [];
  // the setup area names GenAI-Practice and its key; these rows replace them (value null drops a row). A later row with
  // the same label wins, so an item can name its own resource group or key.
  const USE = [['Subaccount', `${m(SA)}, region ${m('Europe (Frankfurt) - AWS')}, subdomain ${m(SUB)} (only for these challenges)`], ['SAP AI Core', null], ['Service key you create', null],
    ['SAP AI Launchpad', null], ['AI Launchpad connection', null], ['Resource group', null]];
  const useWith = extra => { const out = USE.map(r => extra.find(e => e[0] === r[0]) || r); extra.forEach(e => { if (!out.some(r => r[0] === e[0])) out.push(e); }); return out; };

  PR.chal('chal-btp-entitle', { area: 'setup', title: 'B1 · Entitle a subaccount for the generative AI hub', level: 'Foundational', book: BOOK_ACC, mins: 15, go: '#/cockpit/ga/explorer',
    goal: `Create the subaccount ${m(SA)} and give it the two service plans an SAP AI Core project needs: SAP AI Core with the generative AI hub, and the SAP AI Launchpad UI.`,
    about: `The global account ${m('Acme Learning')} has quota left for both. No booster this time: do it by hand, the way an administrator prepares a team's subaccount. The other B challenges build on ${m(SA)}.`,
    use: useWith([['Service plans', `${m('SAP AI Core')} plan ${m('extended')} (quota 1), ${m('SAP AI Launchpad')} plan ${m('standard')}`]]),
    hints: ['Two places in the cockpit: the global account creates subaccounts; a subaccount adds service plans on its own Entitlements page.',
      `Account Explorer › <b>Create › Subaccount</b>: Display Name ${code(SA)}, region Europe (Frankfurt) - AWS, subdomain ${code(SUB)}. Then open it › <b>Entitlements</b> › Configure Entitlements (it reads Edit once plans exist) › Add Service Plans.`,
      `In Add Service Plans select <b>SAP AI Core</b> › ${code('extended')} (the plan with the generative AI hub; ${code('standard')} has none) and <b>SAP AI Launchpad</b> › ${code('standard')}. Add Service Plans, keep the SAP AI Core quota at 1, Save.`],
    steps: [
      { t: `Subaccount ${SA} in Europe (Frankfurt)`, d: `Display name ${code(SA)}, region ${code('eu10')}, subdomain ${code(SUB)}.`, go: '#/cockpit/ga/explorer', ok: () => { const s = sa(); return !!s && s.region === 'eu10' && s.subdomain === SUB; } },
      { t: 'SAP AI Core with the generative AI hub', d: 'The plan that includes the generative AI hub, with a quota of 1.', go: saGo('entitlements'), ok: () => ent('aicore', 'extended') },
      { t: 'SAP AI Launchpad', d: 'The plan for the full launchpad (not free).', go: saGo('entitlements'), ok: () => ent('ai-launchpad', 'standard') }] });

  PR.chal('chal-btp-instance', { area: 'setup', title: 'B2 · An SAP AI Core instance and its service key', level: 'Foundational', book: BOOK_AIC, mins: 10, go: saGo('instances'),
    goal: `In ${m(SA)}, create the SAP AI Core instance ${m(INST)} and a service key ${m(KEY)} for it, so that tools outside BTP can call the AI API.`,
    about: `Needs B1 (the entitlement). SAP AI Core runs outside Cloud Foundry here: the instance is created in the environment ${m('Other')}. The key holds the client ID, client secret, token URL and ${code('serviceurls.AI_API_URL')}; B4 uses it.`,
    use: useWith([['Instance', `${m(INST)}, service SAP AI Core, plan ${m('extended')}, runtime environment ${m('Other')}`], ['Service key', m(KEY)]]),
    hints: ['A service is a marketplace item: create an instance of it, then a key on the instance.',
      `${m(SA)} › Services › <b>Service Marketplace</b> › SAP AI Core › Create. Then Instances and Subscriptions › the instance's menu (…) › <b>Create Service Key</b>.`,
      `Create New Instance: plan ${code('extended')}, runtime environment ${code('Other')}, instance name ${code(INST)}, Create. When it shows Created: … › Create Service Key › name ${code(KEY)} › Create. Open the key to see ${code('AI_API_URL')}.`],
    steps: [
      { t: `Instance ${INST} (plan extended, environment Other)`, d: 'Created and ready (status Created).', go: saGo('instances'), ok: () => { const i = inst(); return !!i && i.plan === 'extended' && i.env === 'Other' && i.status === 'Created'; } },
      { t: `Service key ${KEY}`, d: 'A key on that instance.', go: saGo('instances'), ok: () => { const i = inst(); return !!i && (i.keys || []).some(k => k.name === KEY); } }] });

  PR.chal('chal-btp-launchpad', { area: 'setup', title: 'B3 · SAP AI Launchpad with the right role collections', level: 'Foundational', book: BOOK_USR, mins: 15, go: saGo('instances'),
    goal: `Subscribe ${m(SA)} to SAP AI Launchpad and give yourself just enough access: create connections, see every resource group, and use the generative AI hub (but not administer it). Then open the application.`,
    about: `Needs B1. A subscription alone gives nobody access: the app's role collections must be assigned to users. Your user is ${m('learner@example.com')} in the default identity provider.`,
    use: useWith([['Subscription', `${m('SAP AI Launchpad')}, plan ${m('standard')}`], ['User', `${m('learner@example.com')} (Default identity provider)`]]),
    hints: ['Subscribe first; then look for role collections whose names start with ailaunchpad_ and read their descriptions.',
      `Service Marketplace › SAP AI Launchpad › Create (subscription, plan standard). Then Security › <b>Users</b> › your user › Assign Role Collection. Open the app from Instances and Subscriptions › <b>Go to Application</b>.`,
      `Assign ${RCS.map(code).join(', ')}. (${code('ailaunchpad_genai_administrator')} would also work, but it grants administration as well.)`],
    steps: [
      { t: 'Subscribed to SAP AI Launchpad (standard)', d: 'The subscription shows Subscribed.', go: saGo('instances'), ok: () => { const x = sub(); return !!x && x.plan === 'standard' && x.status === 'Subscribed'; } },
      { t: 'You can create connections', d: 'The role collection for AI API connections.', go: saGo('users'), ok: () => { const u = me(); return !!u && u.rcs.includes(RCS[0]); } },
      { t: 'You see every resource group', d: 'The role collection for all resource groups of the connected instances.', go: saGo('users'), ok: () => { const u = me(); return !!u && u.rcs.includes(RCS[1]); } },
      { t: 'You use the generative AI hub, without administration', d: 'The manager role collection of the generative AI hub.', go: saGo('users'), ok: () => { const u = me(); return !!u && u.rcs.includes(RCS[2]); } },
      { t: 'The application opens from AI-Challenge', d: 'Go to Application opens SAP AI Launchpad (no lock screen).', go: saGo('instances'), ok: () => { const s = sa(); return !!s && (st().ai || {}).sa === s.id; } }] });

  PR.chal('chal-btp-connect', { area: 'setup', title: 'B4 · Connect SAP AI Launchpad to your SAP AI Core', level: 'Foundational', book: BOOK_AIC, mins: 10, go: '#/launchpad/workspaces',
    goal: `In SAP AI Launchpad, add the connection ${m(CONN)} to the instance ${m(INST)} of ${m(SA)}, using its service key, and open the resource group ${m('default')} with it.`,
    about: `Needs B2 and B3. A connection is SAP AI Launchpad's link to one SAP AI Core instance; it needs the AI API URL, the token URL, the client ID and the client secret of a service key. MyBTP has one practice SAP AI Core behind every connection, so the resource groups you see are the shared ones.`,
    use: useWith([['Service key', `${m(KEY)} of ${m(INST)}`], ['Connection', m(CONN)], ['Resource group', m('default')]]),
    hints: ['Workspaces is where connections live; the values come from the key you made in B2.',
      `SAP AI Launchpad › <b>Workspaces</b> › Add. Get the key file from the cockpit: Instances and Subscriptions › ${m(INST)} › Service Keys › ${m(KEY)} › <b>Download</b>; upload it in the dialog.`,
      `Connection Name ${code(CONN)}, Service Key: upload ${code(KEY + '.json')} (it fills AI API URL, authentication URL, client ID and secret), Create. Then click the ${code(CONN)} card and select the resource group ${code('default')}.`],
    steps: [
      { t: `Connection ${CONN}`, d: 'Created in Workspaces.', go: '#/launchpad/workspaces', ok: () => !!conn() },
      { t: 'It uses the key of AI-Challenge', d: `Its authentication URL belongs to ${code(SUB)}: the values came from ${code(KEY)}, not from another subaccount's key.`, go: '#/launchpad/workspaces', ok: connFromKey },
      { t: 'Selected, with the resource group default', d: 'The header shows the connection and the resource group.', go: '#/launchpad/workspaces', ok: () => { const a = st().ai || {}; const c = conn(); return !!c && a.conn === c.id && a.rg === 'default'; } }] });

  PR.chal('chal-btp-dest', { area: 'setup', title: 'B5 · A destination to an S/4HANA API through the Cloud Connector', level: 'Intermediate', book: BOOK_CON, mins: 20, go: bGo('connectors'),
    goal: `Give SAP Build access to the on-premise business partner API: a destination ${m(DEST)} in ${m(BUILD)} that goes through the Cloud Connector, passes Check Connection, and can be used for SAP Build actions. Prove it with an action project ${m(ACTIONS)}.`,
    about: `The Cloud Connector of ${m(BUILD)} (location ID empty) already exposes the S/4HANA system under a virtual host. Read the virtual host, port and the exposed path on the Cloud Connectors page; destinations to on-premise systems use those, never the real host.`,
    use: [['Subaccount', `${m(BUILD)} (it has the Cloud Connector)`], ['Destination', `${m(DEST)}, Basic Authentication with any practice user and password`], ['Action project', `${m(ACTIONS)} in SAP Build (Connectors › Actions)`],
      ['SAP AI Core', null], ['Service key you create', null], ['SAP AI Launchpad', null], ['AI Launchpad connection', null], ['Resource group', null]],
    hints: ['Look at Connectivity › Cloud Connectors first: the destination must name what the Cloud Connector exposes.',
      `${m(BUILD)} › Connectivity › <b>Destinations</b> › Create › From Scratch: type HTTP, proxy type ${code('OnPremise')}, URL ${code(`http://${VHOST}:${VPORT}${API}`)}. Additional properties make SAP Build list it. Then SAP Build › Connectors › Actions › Create.`,
      `Name ${code(DEST)}, Type HTTP, URL as above, Proxy Type OnPremise, Location ID empty, Authentication BasicAuthentication (any user and password). Additional properties ${code('sap.applicationdevelopment.actions.enabled')} = ${code('true')} and ${code('sap.processautomation.enabled')} = ${code('true')}. Save, then <b>Check Connection</b>. In SAP Build: Connectors › Actions › Create › OData Destinations › ${code(DEST)}, name ${code(ACTIONS)}.`],
    steps: [
      { t: `Destination ${DEST} to the virtual host`, d: 'An HTTP destination with the virtual host, port and path that the Cloud Connector exposes, proxy type OnPremise.', go: bGo('destinations'), ok: () => { const d = dest(); return !!d && d.type === 'HTTP' && d.proxy === 'OnPremise' && destUrlOk(d) && !(d.loc || '').trim(); } },
      { t: 'SAP Build can use it', d: 'The two additional properties for SAP Build actions and SAP Build Process Automation are true.', go: bGo('destinations'), ok: () => { const d = dest(); return prop(d, 'sap.applicationdevelopment.actions.enabled') && prop(d, 'sap.processautomation.enabled'); } },
      { t: 'Check Connection passes', d: 'The cockpit reaches the back end through the Cloud Connector (200: OK).', go: bGo('destinations'), ok: x => { const s = bsa(); return !!s && x.did('dest-check', e => e.name === DEST && e.ok && e.sa === s.id); } },
      { t: `Action project ${ACTIONS} on it`, d: 'SAP Build lists the destination and an action project reads from it.', go: '#/build/actions', ok: () => ((st().build || {}).actions || []).some(a => a.name === ACTIONS && a.dest === DEST) }] });
})();
